import assert from "node:assert/strict";
import { test } from "node:test";
import { createDspClient } from "../src/dsp.ts";
import { batchFeed, fixtureApiKey, serve } from "./fixture.ts";

const base = {
  apiKey: fixtureApiKey,
  pageSize: 1,
  timeoutMs: 500,
  wait: async () => {},
  onError: () => {},
};

test("API memakai Bearer dan melanjutkan halaman dari cursor", async (t) => {
  const cursors: string[] = [];
  const server = await serve(batchFeed([{ id: "a" }, { id: "b" }], cursors));
  t.after(server.close);
  const client = createDspClient({ ...base, primaryUrl: server.url });
  assert.deepEqual(await client.page(""), { items: [{ id: "a" }], nextCursor: "1" });
  assert.deepEqual(await client.page("1"), { items: [{ id: "b" }], nextCursor: "2" });
  assert.deepEqual(await client.page("2"), { items: [], nextCursor: "2" });
  assert.deepEqual(cursors, ["", "1", "2"]);
  const unauthorized = createDspClient({ ...base, primaryUrl: server.url, apiKey: "wrong" });
  await assert.rejects(unauthorized.page(""), { message: "HTTP_401" });
});

test("primary yang gagal dicoba ulang sebelum mirror, lalu breaker memberi waktu pulih", async (t) => {
  let now = 0;
  let requests = 0;
  let available = false;
  const primary = await serve((_req, res) => {
    requests++;
    if (available) res.end('{"items":[1],"nextCursor":"1"}');
    else res.writeHead(503).end();
  });
  const mirror = await serve(batchFeed([2]));
  t.after(primary.close);
  t.after(mirror.close);
  const client = createDspClient({ ...base, primaryUrl: primary.url, mirrorUrl: mirror.url, now: () => now });
  assert.deepEqual((await client.page("")).items, [2]);
  assert.equal(requests, 4);
  assert.deepEqual((await client.page("")).items, [2]);
  assert.equal(requests, 5);
  available = true;
  assert.deepEqual((await client.page("")).items, [2]);
  assert.equal(requests, 5);
  now = 61_000;
  assert.deepEqual((await client.page("")).items, [1]);
  assert.equal(requests, 6);
});

test("respons rusak dan cursor yang tidak maju dicatat sebagai kegagalan API", async (t) => {
  let attempts = 0;
  const problems: Array<{ reason: string; raw?: string }> = [];
  const server = await serve((_request, response) => {
    attempts++;
    response.end(attempts === 1 ? "<bad-json>" : '{"items":[1],"nextCursor":"abc"}');
  });
  t.after(server.close);
  const client = createDspClient({
    ...base, primaryUrl: server.url, onError: ({ reason, raw }) => problems.push({ reason, raw }),
  });
  await assert.rejects(client.page("abc"), { message: "DspUnavailable" });
  assert.equal(attempts, 4);
  assert.deepEqual(problems.slice(0, 2), [
    { reason: "InvalidJson", raw: "<bad-json>" },
    { reason: "InvalidCursor", raw: '{"items":[1],"nextCursor":"abc"}' },
  ]);
});
