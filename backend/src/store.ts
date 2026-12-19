import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type Session = { id: string; workId: string; token: string; expiresAt: number };
export type PublishedBatch = { seq: number; workId: string; period: number; playCount: number };

/** Periode adalah jam UTC sejak epoch, sama dengan kontrak. */
export const periodOf = (ms: number) => Math.floor(ms / 3_600_000);

export function openStore(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  // play_period terisi sekali saat sesi memenuhi syarat, jadi satu sesi paling banyak satu pemutaran.
  // UNIQUE (work_id, period) mengikuti kunci deduplikasi kontrak: satu karya per jam hanya dilaporkan sekali.
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL,
      token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      play_period INTEGER
    );
    CREATE TABLE IF NOT EXISTS batches (
      seq INTEGER PRIMARY KEY,
      work_id TEXT NOT NULL,
      period INTEGER NOT NULL,
      play_count INTEGER NOT NULL,
      UNIQUE (work_id, period)
    );
  `);

  const columns = "seq, work_id AS workId, period, play_count AS playCount";
  const publish = (where: string) => db.prepare(`
    INSERT OR IGNORE INTO batches (work_id, period, play_count)
    SELECT work_id, play_period, COUNT(*) FROM sessions
    WHERE ${where}
    GROUP BY work_id, play_period ORDER BY play_period, work_id
    RETURNING ${columns}
  `);
  const publishClosed = publish("play_period < ?");
  const publishWork = publish("play_period <= ? AND work_id = ?");

  return {
    createSession({ id, workId, token, expiresAt }: Session) {
      db.prepare("INSERT INTO sessions (id, work_id, token, expires_at) VALUES (?, ?, ?, ?)")
        .run(id, workId, token, expiresAt);
    },
    session(id: string) {
      return db.prepare("SELECT id, work_id AS workId, token, expires_at AS expiresAt FROM sessions WHERE id = ?")
        .get(id) as Session | undefined;
    },
    /** Mengembalikan false jika sesi sudah pernah dihitung. */
    recordPlay(sessionId: string, now: number) {
      return db.prepare("UPDATE sessions SET play_period = ? WHERE id = ? AND play_period IS NULL")
        .run(periodOf(now), sessionId).changes === 1;
    },
    /** Alur reguler: rekap semua jam yang sudah ditutup. */
    publishClosedHours: (now: number) => publishClosed.all(periodOf(now)) as PublishedBatch[],
    /** Alur demo: tutup jam berjalan lebih awal untuk satu karya. */
    publishNow: (workId: string, now: number) => publishWork.all(periodOf(now), workId) as PublishedBatch[],
    batchesAfter(seq: number, limit: number) {
      return db.prepare(`SELECT ${columns} FROM batches WHERE seq > ? ORDER BY seq LIMIT ?`)
        .all(seq, limit) as PublishedBatch[];
    },
    lastSeq: () => db.prepare("SELECT COALESCE(MAX(seq), 0) AS seq FROM batches").get()!.seq as number,
    close: () => db.close(),
  };
}

export type Store = ReturnType<typeof openStore>;
