// MOCK backend pemutaran untuk mengembangkan frontend tanpa backend asli (bagian B).
// Hanya mengimplementasikan GET /v1/tracks, POST /v1/playback/sessions, dan
// GET /v1/playback/sessions/{id}/audio dari docs/openapi.json. Audio berupa nada WAV sintetis.
// Tidak membuat batch untuk oracle dan tidak dipakai untuk demo akhir.
//
//   node scripts/mock-playback.mjs [port]
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? process.env.PORT ?? 8080);
const tracks = [
  { workId: "IDA012600001", title: "Senja di Ganesha", artist: "Kelompok Lima", hz: 440 },
  { workId: "IDA012600002", title: "Blok Demi Blok", artist: "Para Validator", hz: 523.25 },
  { workId: "IDA012600003", title: "Konsensus", artist: "QBFT Quartet", hz: 659.25 },
];
const sessions = new Map();
const SESSION_TTL_MS = 10 * 60_000;
const QUALIFY_SECONDS = 10;

function tone(hz, seconds = 20, rate = 8000) {
  const samples = seconds * rate;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) {
    const envelope = Math.min(1, i / 800, (samples - i) / 800);
    buffer.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * i) / rate) * 8000 * envelope), 44 + i * 2);
  }
  return buffer;
}
const audio = new Map(tracks.map((t) => [t.workId, tone(t.hz)]));

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  if (req.method === "GET" && url.pathname === "/v1/tracks") {
    return json(res, 200, { items: tracks.map(({ workId, title, artist }) => ({ workId, title, artist })) });
  }
  if (req.method === "POST" && url.pathname === "/v1/playback/sessions") {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      let workId;
      try {
        workId = JSON.parse(raw).workId;
      } catch {
        return json(res, 400, { error: "bad_request", message: "Body harus JSON" });
      }
      if (!audio.has(workId)) return json(res, 404, { error: "not_found", message: "Karya tidak ada" });
      const sessionId = randomBytes(12).toString("hex");
      const token = randomBytes(16).toString("hex");
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      sessions.set(sessionId, { workId, token, expiresAt, startedAt: undefined, counted: false });
      json(res, 201, {
        sessionId,
        streamUrl: `/v1/playback/sessions/${sessionId}/audio?token=${token}`,
        expiresAt: expiresAt.toISOString(),
      });
    });
    return;
  }
  const match = url.pathname.match(/^\/v1\/playback\/sessions\/([^/]+)\/audio$/);
  if (req.method === "GET" && match) {
    const session = sessions.get(match[1]);
    if (!session) return json(res, 404, { error: "not_found", message: "Sesi tidak ada" });
    if (session.token !== url.searchParams.get("token") || Date.now() > session.expiresAt.getTime()) {
      return json(res, 401, { error: "unauthorized", message: "Token tidak valid atau kedaluwarsa" });
    }
    session.startedAt ??= Date.now();
    const body = audio.get(session.workId);
    res.writeHead(200, {
      "Content-Type": "audio/wav",
      "Content-Length": body.length,
      "Cache-Control": "private, no-store",
    });
    res.end(body);
    res.on("finish", () => {
      // Penyederhanaan mock: dihitung setelah seluruh berkas terkirim dan ambang waktu tercapai.
      setTimeout(() => {
        if (!session.counted) {
          session.counted = true;
          console.log(`[mock] 1 pemutaran tercatat: ${session.workId} (sesi ${match[1].slice(0, 8)})`);
        }
      }, QUALIFY_SECONDS * 1000);
    });
    return;
  }
  json(res, 404, { error: "not_found", message: "Endpoint tidak ada" });
}).listen(port, "127.0.0.1", () => {
  console.log(`Mock backend pemutaran di http://127.0.0.1:${port} (hanya untuk pengembangan frontend)`);
});
