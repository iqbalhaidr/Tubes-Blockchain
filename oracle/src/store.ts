import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Hash, Hex } from "viem";

export type State = "PENDING" | "SENT" | "SETTLED" | "DUPLICATE" | "QUARANTINED";
export type TerminalState = Exclude<State, "PENDING" | "SENT">;
export type SignedTransaction = { hash: Hash; raw: Hex; nonce: number };

export interface PageEntry {
  batchId: string | null;
  payload: string;
  digest?: Hex;
  reason?: string;
}

export interface QueueBatch {
  id: number;
  batchId: string;
  payload: string;
  digest: Hex;
  state: "PENDING" | "SENT";
  hash: Hash | null;
  raw: Hex | null;
  nonce: number | null;
}

export function openStore(path: string, scope: string) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;

      CREATE TABLE IF NOT EXISTS feed (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        scope TEXT NOT NULL,
        cursor TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS batch_queue (
        id INTEGER PRIMARY KEY,
        batch_id TEXT,
        unique_batch_id TEXT UNIQUE,
        payload TEXT NOT NULL,
        digest TEXT,
        state TEXT NOT NULL CHECK (state IN ('PENDING', 'SENT', 'SETTLED', 'DUPLICATE', 'QUARANTINED')),
        reason TEXT,
        tx_hash TEXT,
        raw_tx TEXT,
        nonce INTEGER,
        block_number TEXT,
        gas_used TEXT,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS batch_queue_state ON batch_queue(state, id);
    `);

    db.prepare("INSERT OR IGNORE INTO feed (id, scope, cursor) VALUES (1, ?, '')").run(scope);
    if (db.prepare("SELECT scope FROM feed WHERE id = 1").get()?.scope !== scope) {
      throw new Error("DatabaseScopeMismatch");
    }
  } catch (error) {
    db.close();
    throw error;
  }

  const getCursor = () => db.prepare("SELECT cursor FROM feed WHERE id = 1").get()!.cursor as string;
  const insert = db.prepare(`
    INSERT INTO batch_queue (batch_id, unique_batch_id, payload, digest, state, reason)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const find = db.prepare("SELECT digest FROM batch_queue WHERE unique_batch_id = ?");
  const head = db.prepare(`
    SELECT id, batch_id AS batchId, payload, digest, state, tx_hash AS hash, raw_tx AS raw, nonce
    FROM batch_queue WHERE state IN ('PENDING', 'SENT')
    ORDER BY state = 'SENT' DESC, id LIMIT 1
  `);

  return {
    cursor: getCursor,
    savePage(previous: string, next: string, entries: PageEntry[]) {
      db.exec("BEGIN IMMEDIATE");
      try {
        if (getCursor() !== previous) throw new Error("CursorChanged");
        const outcomes = entries.map(({ batchId, payload, digest, reason }) => {
          if (!digest) {
            insert.run(batchId, null, payload, null, "QUARANTINED", reason ?? "InvalidBatch");
            return { batchId, state: "QUARANTINED", reason };
          }

          if (!batchId) throw new Error("MissingBatchId");
          const existing = find.get(batchId);
          if (existing) {
            const sameBatch = existing.digest === digest;
            const state = sameBatch ? "DUPLICATE" : "QUARANTINED";
            const reason = sameBatch ? "DuplicateBatch" : "BatchIdConflict";
            insert.run(batchId, null, payload, digest, state, reason);
            return { batchId, state, reason };
          }

          insert.run(batchId, batchId, payload, digest, "PENDING", null);
          return { batchId, state: "PENDING" };
        });
        db.prepare("UPDATE feed SET cursor = ? WHERE id = 1").run(next);
        db.exec("COMMIT");
        return outcomes;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    quarantineResponse(source: string, reason: string, raw: string) {
      insert.run(null, null, raw, null, "QUARANTINED", `DSP_${source}:${reason}`);
    },
    head() {
      return head.get() as QueueBatch | undefined;
    },
    saveSigned(batch: QueueBatch, tx: SignedTransaction) {
      const result = db.prepare(`
        UPDATE batch_queue SET state = 'SENT', tx_hash = ?, raw_tx = ?, nonce = ?,
          reason = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND state = 'PENDING'
          AND NOT EXISTS (SELECT 1 FROM batch_queue WHERE state = 'SENT')
      `).run(tx.hash, tx.raw, tx.nonce, batch.id);
      return result.changes === 1;
    },
    resetSigned(batch: QueueBatch) {
      db.prepare(`
        UPDATE batch_queue SET state = 'PENDING', tx_hash = NULL, raw_tx = NULL,
          nonce = NULL, reason = 'NonceConsumed', updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND state = 'SENT' AND tx_hash = ?
      `).run(batch.id, batch.hash);
    },
    finish(
      batch: QueueBatch,
      state: TerminalState,
      reason?: string,
      receipt?: { hash: Hash; blockNumber: bigint; gasUsed: bigint },
    ) {
      db.prepare(`
        UPDATE batch_queue SET state = ?, reason = ?, tx_hash = ?, block_number = ?, gas_used = ?,
          raw_tx = NULL, nonce = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND state = ? AND tx_hash IS ?
      `).run(
        state,
        reason ?? null,
        receipt?.hash ?? null,
        receipt?.blockNumber.toString() ?? null,
        receipt?.gasUsed.toString() ?? null,
        batch.id,
        batch.state,
        batch.hash,
      );
    },
    close: () => db.close(),
  };
}

export type Store = ReturnType<typeof openStore>;
