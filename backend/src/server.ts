import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import type { PrivateKeyAccount } from "viem/accounts";
import { z } from "zod";
import { idSchema, usageTypedData, type BatchDomain } from "../../oracle/src/batch.ts";
import type { Track } from "./catalog.ts";
import type { PublishedBatch, Store } from "./store.ts";

const SESSION_TTL_MS = 10 * 60_000;
const SESSIONS_PER_MINUTE = 60;
/** Audio dikirim sesuai laju putar, ditambah cadangan ini agar pemutar tidak tersendat. */
export const BUFFER_SECONDS = 5;

export type BackendOptions = {
  store: Store;
  tracks: Map<string, Track>;
  account: PrivateKeyAccount;
  domain: BatchDomain;
  dspId: string;
  apiKey: string;
  playThresholdSeconds: number;
  log: (event: string, fields?: Record<string, unknown>) => void;
};

class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const invalid = (message: string) => new HttpError(400, "INVALID_PARAMETER", message);
const unauthorized = (message: string) => new HttpError(401, "UNAUTHORIZED", message);
const notFound = (message: string) => new HttpError(404, "NOT_FOUND", message);

const sessionBody = z.object({ workId: idSchema }).strict();
const limitParameter = z.coerce.number().int().min(1).max(50);

function sameSecret(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1024) throw invalid("Body terlalu besar");
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw invalid("Body harus JSON");
  }
}

export function createBackend(options: BackendOptions) {
  const { store, tracks, account, domain, dspId, apiKey, playThresholdSeconds, log } = options;
  const requests = new Map<string, { count: number; resetAt: number }>();

  for (const { workId, durationSeconds } of tracks.values()) {
    if (durationSeconds < playThresholdSeconds + BUFFER_SECONDS) throw new Error(`Audio ${workId} terlalu pendek`);
    idSchema.parse(batchId(workId, 0xffff_ffff));
  }

  /** Unik karena satu karya per jam hanya terbit sekali. */
  function batchId(workId: string, period: number) {
    return `${dspId}-${workId}-${period}`;
  }

  /** Tanda tangan viem deterministik, jadi batch yang sama selalu menghasilkan respons yang sama. */
  async function signedBatch({ workId, period, playCount }: PublishedBatch) {
    const batch = { batchId: batchId(workId, period), dspId, lines: [{ workId, period, playCount }] };
    return { batch, signature: await account.signTypedData(usageTypedData(domain, batch)) };
  }

  async function listBatches(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (!sameSecret(req.headers.authorization ?? "", `Bearer ${apiKey}`)) throw unauthorized("API key tidak valid");

    const after = url.searchParams.get("after") ?? "";
    if (!/^\d{0,15}$/.test(after) || Number(after) > store.lastSeq()) throw invalid("Cursor tidak dikenal");
    const limit = limitParameter.safeParse(url.searchParams.get("limit") ?? 10);
    if (!limit.success) throw invalid("limit harus 1 sampai 50");

    const rows = store.batchesAfter(Number(after), limit.data);
    json(res, 200, {
      items: await Promise.all(rows.map(signedBatch)),
      nextCursor: rows.length ? String(rows.at(-1)!.seq) : after,
    });
  }

  function checkRate(address: string) {
    const now = Date.now();
    const entry = requests.get(address);
    if (!entry || now >= entry.resetAt) requests.set(address, { count: 1, resetAt: now + 60_000 });
    else if (++entry.count > SESSIONS_PER_MINUTE) {
      throw new HttpError(429, "RATE_LIMITED", "Batas pembuatan sesi tercapai");
    }
  }

  async function createSession(req: IncomingMessage, res: ServerResponse) {
    checkRate(req.socket.remoteAddress ?? "");
    const body = sessionBody.safeParse(await readJson(req));
    if (!body.success) throw invalid("workId tidak valid");
    const { workId } = body.data;
    if (!tracks.has(workId)) throw notFound("Karya tidak ada di katalog");

    const id = randomBytes(12).toString("hex");
    const token = randomBytes(24).toString("hex");
    const expiresAt = Date.now() + SESSION_TTL_MS;
    store.createSession({ id, workId, token, expiresAt });
    json(res, 201, {
      sessionId: id,
      streamUrl: `/v1/playback/sessions/${id}/audio?token=${token}`,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  }

  /**
   * Mengirim audio sesuai laju putar. Pemutaran dihitung saat durasi audio terkirim dan waktu sejak
   * pengiriman dimulai sama-sama mencapai ambang. Klien yang memutus koneksi lebih awal tidak dihitung.
   */
  async function streamAudio(res: ServerResponse, sessionId: string, token: string) {
    const session = store.session(sessionId);
    const track = session && tracks.get(session.workId);
    if (!track) throw notFound("Sesi tidak ada");
    if (!sameSecret(token, session.token)) throw unauthorized("Token tidak valid");
    if (Date.now() >= session.expiresAt) throw unauthorized("Sesi kedaluwarsa");

    const { audio, durationSeconds, workId } = track;
    res.writeHead(200, {
      "Content-Type": "audio/mpeg",
      "Content-Length": audio.length,
      "Cache-Control": "private, no-store",
    });
    const closed = new AbortController();
    res.once("close", () => closed.abort());
    const { signal } = closed;

    const bytesPerSecond = audio.length / durationSeconds;
    const startedAt = performance.now();
    let sent = 0;
    let checked = false;
    try {
      while (sent < audio.length) {
        const elapsed = (performance.now() - startedAt) / 1000;
        const target = Math.min(audio.length, Math.ceil((elapsed + BUFFER_SECONDS) * bytesPerSecond));
        if (!res.write(audio.subarray(sent, target))) await once(res, "drain", { signal });
        sent = target;
        if (!checked && elapsed >= playThresholdSeconds && sent / bytesPerSecond >= playThresholdSeconds) {
          checked = true;
          if (store.recordPlay(sessionId, Date.now())) log("play_recorded", { workId, sessionId });
        }
        if (sent < audio.length) await delay(250, undefined, { signal });
      }
      res.end();
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  async function route(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://backend");
    const endpoint = `${req.method} ${url.pathname}`;
    if (endpoint === "GET /health") return json(res, 200, { status: "ok" });
    if (endpoint === "GET /v1/batches") return listBatches(req, res, url);
    if (endpoint === "GET /v1/tracks") {
      return json(res, 200, {
        items: [...tracks.values()].map(({ workId, title, artist }) => ({ workId, title, artist })),
      });
    }
    if (endpoint === "POST /v1/playback/sessions") return createSession(req, res);
    const audio = endpoint.match(/^GET \/v1\/playback\/sessions\/([^/]+)\/audio$/);
    if (audio) return streamAudio(res, audio[1], url.searchParams.get("token") ?? "");
    throw notFound("Endpoint tidak ada");
  }

  return (req: IncomingMessage, res: ServerResponse) => {
    route(req, res).catch((error: unknown) => {
      if (error instanceof HttpError) return json(res, error.status, { error: error.code, message: error.message });
      log("request_failed", { reason: error instanceof Error ? error.message : "UnknownError" });
      if (res.headersSent) res.destroy();
      else json(res, 500, { error: "INTERNAL", message: "Backend bermasalah" });
    });
  };
}
