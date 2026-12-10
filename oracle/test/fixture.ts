import { once } from "node:events";
import { mkdtempSync, rmSync, rmdirSync } from "node:fs";
import { createServer, type RequestListener } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const fixtureApiKey = "fixture-api-key";

export function temporaryQueue() {
  const directory = mkdtempSync(join(tmpdir(), "royalty-oracle-test-"));
  const path = join(directory, "queue.sqlite");
  return {
    path,
    cleanup() {
      for (const filename of [path, `${path}-shm`, `${path}-wal`]) rmSync(filename, { force: true });
      rmdirSync(directory);
    },
  };
}

export async function serve(handler: RequestListener) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Fixture tidak mendapat port");

  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    }),
  };
}

export function batchFeed(items: unknown[], requestedCursors: string[] = []): RequestListener {
  return (request, response) => {
    const url = new URL(request.url ?? "/", "http://fixture");
    const after = url.searchParams.get("after");
    const limit = Number(url.searchParams.get("limit"));
    if (request.method !== "GET" || url.pathname !== "/v1/batches") {
      response.writeHead(404).end();
      return;
    }
    if (request.headers.authorization !== `Bearer ${fixtureApiKey}`) {
      response.writeHead(401).end();
      return;
    }
    if (after === null || !/^[0-9]*$/.test(after) || Number(after) > items.length || limit < 1 || limit > 50) {
      response.writeHead(400).end();
      return;
    }

    requestedCursors.push(after);
    const page = items.slice(Number(after), Number(after) + limit);
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({
      items: page,
      nextCursor: page.length ? String(Number(after) + page.length) : after,
    }));
  };
}
