import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { privateKeyToAccount } from "viem/accounts";
import { batchItemSchema, verifiedDigest } from "../../oracle/src/batch.ts";
import { createDspClient } from "../../oracle/src/dsp.ts";
import { serve, temporaryQueue } from "../../oracle/test/fixture.ts";
import { loadCatalog, type Track } from "../src/catalog.ts";
import { createBackend } from "../src/server.ts";
import { openStore, periodOf } from "../src/store.ts";

const HOUR = 3_600_000;
const account = privateKeyToAccount(`0x${"11".repeat(32)}`);
const domain = { chainId: 40350, verifyingContract: `0x${"22".repeat(20)}` } as const;
const apiKey = "test-key";
const track = (workId: string): Track =>
  ({ workId, title: workId, artist: "Artis", durationSeconds: 6, audio: Buffer.alloc(6_000, 1) });

async function backend(t: TestContext) {
  const { path, cleanup } = temporaryQueue();
  const store = openStore(path);
  const server = await serve(createBackend({
    store, account, domain, apiKey, dspId: "DSP01", playThresholdSeconds: 0.5, log: () => {},
    tracks: new Map(["LAGU-A", "LAGU-B"].map((id) => [id, track(id)])),
  }));
  t.after(async () => { await server.close(); store.close(); cleanup(); });

  const play = (workId: string, count: number, at: number) => {
    for (let i = 0; i < count; i++) {
      const id = `${workId}-${at}-${i}`;
      store.createSession({ id, workId, token: "t", expiresAt: at });
      assert.equal(store.recordPlay(id, at), true);
    }
  };
  const createSession = (body: unknown) => fetch(`${server.url}/v1/playback/sessions`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const batches = (query = "", key = apiKey) =>
    fetch(`${server.url}/v1/batches${query}`, { headers: { Authorization: `Bearer ${key}` } });
  return { store, url: server.url, play, createSession, batches };
}

test("katalog bawaan terhubung ke berkas MP3 dan path tidak bocor lewat API", async (t) => {
  for (const { audio } of loadCatalog(new URL("../catalog.json", import.meta.url)).values()) {
    assert.ok(audio.length > 100_000);
    assert.equal(audio[0], 0xff);
  }
  const { url } = await backend(t);
  const { items } = await (await fetch(`${url}/v1/tracks`)).json();
  assert.deepEqual(items[0], { workId: "LAGU-A", title: "LAGU-A", artist: "Artis" });
});

test("satu sesi menghasilkan paling banyak satu pemutaran", async (t) => {
  const { url, store, createSession } = await backend(t);
  const response = await createSession({ workId: "LAGU-A" });
  assert.equal(response.status, 201);
  const { streamUrl, expiresAt } = await response.json();
  assert.ok(Date.parse(expiresAt) > Date.now());

  for (let i = 0; i < 2; i++) {
    const audio = await fetch(url + streamUrl);
    assert.equal(audio.headers.get("content-type"), "audio/mpeg");
    assert.equal(audio.headers.get("cache-control"), "private, no-store");
    assert.equal((await audio.arrayBuffer()).byteLength, 6_000);
  }
  assert.deepEqual(store.publishNow("LAGU-A", Date.now()).map(({ playCount }) => playCount), [1]);
});

test("stream yang diputus sebelum ambang tidak dihitung", async (t) => {
  const { url, store, createSession } = await backend(t);
  const { streamUrl } = await (await createSession({ workId: "LAGU-A" })).json();
  const abort = new AbortController();
  await fetch(url + streamUrl, { signal: abort.signal });
  abort.abort();
  await delay(1_000);
  assert.deepEqual(store.publishNow("LAGU-A", Date.now()), []);
});

test("sesi, token, dan karya divalidasi server", async (t) => {
  const { url, store, createSession } = await backend(t);
  assert.equal((await createSession({ workId: "TIDAK-ADA" })).status, 404);
  assert.equal((await createSession({ workId: "LAGU-A", playCount: 99 })).status, 400);
  const { sessionId } = await (await createSession({ workId: "LAGU-A" })).json();
  assert.equal((await fetch(`${url}/v1/playback/sessions/${sessionId}/audio?token=salah`)).status, 401);
  assert.equal((await fetch(`${url}/v1/playback/sessions/tidak-ada/audio?token=x`)).status, 404);
  store.createSession({ id: "lama", workId: "LAGU-A", token: "t", expiresAt: Date.now() - 1 });
  assert.equal((await fetch(`${url}/v1/playback/sessions/lama/audio?token=t`)).status, 401);

  let last = 0;
  for (let i = 0; i < 60; i++) last = (await createSession({ workId: "LAGU-A" })).status;
  assert.equal(last, 429);
});

test("rekap per karya dan jam hanya mencakup jam tertutup dan terbit sekali", async (t) => {
  const { store, play } = await backend(t);
  const now = Date.now();
  const period = periodOf(now);
  play("LAGU-A", 3, now - HOUR);
  play("LAGU-B", 2, now - HOUR);
  play("LAGU-A", 1, now);

  const summary = (rows: ReturnType<typeof store.publishClosedHours>) =>
    rows.map(({ workId, period, playCount }) => [workId, period, playCount]);
  assert.deepEqual(summary(store.publishClosedHours(now)), [["LAGU-A", period - 1, 3], ["LAGU-B", period - 1, 2]]);
  assert.deepEqual(store.publishClosedHours(now), []);
  assert.deepEqual(summary(store.publishNow("LAGU-A", now)), [["LAGU-A", period, 1]]);
  play("LAGU-A", 1, now + 1);
  assert.deepEqual(store.publishClosedHours(now + HOUR), []);
});

test("klien oracle membaca semua halaman dan tanda tangan EIP-712 sah", async (t) => {
  const { url, store, play, batches } = await backend(t);
  play("LAGU-A", 3, Date.now() - 2 * HOUR);
  play("LAGU-A", 1, Date.now() - HOUR);
  play("LAGU-B", 2, Date.now() - HOUR);
  store.publishClosedHours(Date.now());

  const client = createDspClient({ primaryUrl: url, apiKey, pageSize: 2, timeoutMs: 1_000, onError: () => {} });
  const first = await client.page("");
  const second = await client.page(first.nextCursor);
  assert.deepEqual([first.items.length, second.items.length], [2, 1]);
  assert.deepEqual(await client.page(second.nextCursor), { items: [], nextCursor: second.nextCursor });
  assert.deepEqual(await client.page(""), first);

  const items = [...first.items, ...second.items].map((item) => batchItemSchema.parse(item));
  assert.equal(new Set(items.map(({ batch }) => batch.batchId)).size, 3);
  for (const item of items) assert.ok(await verifiedDigest(domain, item, account.address));

  assert.equal((await batches("", "salah")).status, 401);
  for (const query of ["?limit=0", "?limit=51", "?after=abc", "?after=999"]) {
    assert.equal((await batches(query)).status, 400, query);
  }
});
