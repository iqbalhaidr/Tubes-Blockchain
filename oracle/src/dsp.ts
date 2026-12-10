import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";

const maxResponseBytes = 2 * 1024 * 1024;
const pageSchema = z.object({
  items: z.array(z.unknown()),
  nextCursor: z.string().max(512),
});

interface Source {
  url: string;
  failures: number;
  blockedUntil: number;
}

interface DspOptions {
  primaryUrl: string;
  mirrorUrl?: string;
  apiKey: string;
  pageSize: number;
  timeoutMs: number;
  onError: (details: { source: string; reason: string; raw?: string }) => void;
  wait?: (ms: number) => Promise<unknown>;
  now?: () => number;
}

class PageError extends Error {
  readonly retryable: boolean;
  readonly raw?: string;

  constructor(reason: string, retryable: boolean, raw?: string) {
    super(reason);
    this.retryable = retryable;
    this.raw = raw;
  }
}

async function readBody(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "";
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      size += value.byteLength;
      if (size > maxResponseBytes) throw new PageError("ResponseTooLarge", true);
      body += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    if (error instanceof TypeError && "code" in error && error.code === "ERR_ENCODING_INVALID_ENCODED_DATA") {
      throw new PageError("InvalidEncoding", true);
    }
    throw error;
  } finally {
    reader.releaseLock();
  }
}

async function readPage(url: string, after: string, options: DspOptions) {
  const endpoint = new URL("/v1/batches", url);
  endpoint.searchParams.set("after", after);
  endpoint.searchParams.set("limit", String(options.pageSize));
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json", Authorization: `Bearer ${options.apiKey}` },
    signal: AbortSignal.timeout(options.timeoutMs),
    redirect: "error",
  });
  if (!response.ok) {
    await response.body?.cancel();
    const { status } = response;
    throw new PageError(`HTTP_${status}`, status === 408 || status === 429 || status >= 500);
  }

  const raw = await readBody(response);
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new PageError("InvalidJson", true, raw);
  }

  const result = pageSchema.safeParse(json);
  if (!result.success || result.data.items.length > options.pageSize) {
    throw new PageError("InvalidPage", true, raw);
  }
  const page = result.data;
  if ((page.items.length === 0) !== (page.nextCursor === after) || (page.items.length > 0 && !page.nextCursor)) {
    throw new PageError("InvalidCursor", true, raw);
  }
  return page;
}

export function createDspClient(options: DspOptions) {
  const wait = options.wait ?? delay;
  const now = options.now ?? Date.now;
  const sources = [
    { url: options.primaryUrl, name: "primary", failures: 0, blockedUntil: 0 },
    ...(options.mirrorUrl ? [{ url: options.mirrorUrl, name: "mirror", failures: 0, blockedUntil: 0 }] : []),
  ];

  function recordFailure(source: Source) {
    source.failures += 1;
    if (source.failures >= 5) source.blockedUntil = now() + 60_000;
  }

  return {
    async page(after: string) {
      for (const source of sources) {
        if (source.blockedUntil > now()) continue;
        for (let attempt = 0; attempt <= 3; attempt++) {
          try {
            const page = await readPage(source.url, after, options);
            source.failures = 0;
            source.blockedUntil = 0;
            return page;
          } catch (error) {
            const failure = error instanceof PageError
              ? error
              : new PageError(error instanceof Error && error.name === "TimeoutError" ? "Timeout" : "NetworkError", true);

            options.onError({ source: source.name, reason: failure.message, raw: failure.raw });
            if (!failure.retryable) throw failure;

            recordFailure(source);
            if (source.blockedUntil > now() || attempt === 3) break;
            await wait(1000 * 2 ** attempt + Math.floor(Math.random() * 250));
          }
        }
      }
      throw new Error("DspUnavailable");
    },
  };
}

export type DspClient = ReturnType<typeof createDspClient>;
