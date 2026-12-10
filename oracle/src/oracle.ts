import { batchItemSchema, checkLines, idSchema, verifiedDigest, type BatchItem } from "./batch.ts";
import type { RoyaltyChain } from "./chain.ts";
import type { DspClient } from "./dsp.ts";
import type { PageEntry, QueueBatch, Store, TerminalState } from "./store.ts";

interface OracleOptions {
  dsp: DspClient;
  dspId: string;
  pageSize: number;
  chain: RoyaltyChain;
  store: Store;
  log: (event: string, fields?: Record<string, unknown>) => void;
  now?: () => number;
}

export function createOracle({ dsp, dspId, pageSize, chain, store, log, now = Date.now }: OracleOptions) {
  async function validate(raw: unknown, currentPeriod: number): Promise<PageEntry> {
    const payload = JSON.stringify(raw);
    const parsed = batchItemSchema.safeParse(raw);
    if (!parsed.success) {
      const partial = idSchema.safeParse((raw as Partial<BatchItem> | null)?.batch?.batchId);
      return { batchId: partial.success ? partial.data : null, payload, reason: "InvalidItem" };
    }

    const { batch } = parsed.data;
    const entry = { batchId: batch.batchId, payload };
    if (batch.dspId !== dspId) return { ...entry, reason: "UnexpectedDsp" };
    const problem = checkLines(batch, currentPeriod);
    if (problem) return { ...entry, reason: problem };

    const registered = await chain.readDsp(batch.dspId);
    if (!registered) return { ...entry, reason: "UnknownDsp" };
    if (batch.lines.some(({ playCount }) => playCount > registered.maxPlaysPerLine)) {
      return { ...entry, reason: "ImplausibleCount" };
    }

    const digest = await verifiedDigest(chain.domain, parsed.data, registered.signer);
    return digest ? { ...entry, digest } : { ...entry, reason: "BadSignature" };
  }

  async function pullPages() {
    let cursor = store.cursor();
    const seen = new Set([cursor]);
    for (let count = 0; count < 10; count++) {
      const page = await dsp.page(cursor);
      if (page.items.length === 0) return;
      if (seen.has(page.nextCursor)) throw new Error("CursorCycle");
      const currentPeriod = Math.floor(now() / 3_600_000);
      const entries: PageEntry[] = [];
      for (const raw of page.items) entries.push(await validate(raw, currentPeriod));

      const outcomes = store.savePage(cursor, page.nextCursor, entries);
      for (const outcome of outcomes) log("batch_ingested", outcome);
      if (page.items.length < pageSize) return;
      cursor = page.nextCursor;
      seen.add(cursor);
    }
  }

  type Receipt = NonNullable<Awaited<ReturnType<RoyaltyChain["receipt"]>>>;

  function finish(batch: QueueBatch, state: TerminalState, reason?: string, receipt?: Receipt) {
    store.finish(batch, state, reason, receipt);
    log("batch_result", {
      batchId: batch.batchId,
      state,
      reason,
      transactionHash: receipt?.hash,
      blockNumber: receipt?.blockNumber.toString(),
      gasUsed: receipt?.gasUsed.toString(),
    });
  }

  async function finishIfRecorded(batch: QueueBatch, receipt?: Receipt) {
    const onChain = await chain.settledDigest(batch.batchId);
    if (!onChain) return false;
    if (onChain === batch.digest) finish(batch, "DUPLICATE", "DuplicateBatch", receipt);
    else finish(batch, "QUARANTINED", "BatchIdConflict", receipt);
    return true;
  }

  async function prepare(batch: QueueBatch, item: BatchItem) {
    if (await finishIfRecorded(batch)) return;

    const error = await chain.simulate(item);
    if (error) {
      // Oracle lain mungkin menyelesaikan batch di antara pembacaan record dan simulasi.
      if (error === "DuplicateBatch" && await finishIfRecorded(batch)) return;
      finish(batch, "QUARANTINED", error);
      return;
    }

    const signed = await chain.sign(item);
    if (store.saveSigned(batch, signed)) {
      log("transaction_prepared", { batchId: batch.batchId, transactionHash: signed.hash });
    }
  }

  async function settle(batch: QueueBatch, item: BatchItem) {
    const { hash, raw, nonce } = batch;
    if (!hash || !raw || nonce === null) throw new Error("InvalidStoredTransaction");

    let receipt = await chain.receipt(hash);
    if (!receipt && !await chain.knowsTransaction(hash)) {
      if (nonce < await chain.confirmedNonce()) {
        if (!await finishIfRecorded(batch)) {
          store.resetSigned(batch);
          log("nonce_consumed", { batchId: batch.batchId, transactionHash: hash });
        }
        return true;
      }
      const sentHash = await chain.send(raw);
      if (sentHash !== hash) throw new Error("TransactionHashMismatch");
      log("transaction_sent", { batchId: batch.batchId, transactionHash: hash });
    }
    receipt ??= await chain.waitReceipt(hash);
    if (!receipt) return false;

    if (receipt.success) finish(batch, "SETTLED", undefined, receipt);
    else if (!await finishIfRecorded(batch, receipt)) {
      finish(batch, "QUARANTINED", await chain.simulate(item) ?? "TransactionReverted", receipt);
    }
    return true;
  }

  return {
    async runCycle(signal?: AbortSignal) {
      let fetched = true;
      try {
        if (!signal?.aborted) await pullPages();
      } catch (error) {
        fetched = false;
        log("poll_failed", { reason: error instanceof Error ? error.name : "UnknownError" });
      }

      try {
        for (let step = 0; step < 200 && !signal?.aborted; step++) {
          const head = store.head();
          if (!head) break;
          const item = batchItemSchema.parse(JSON.parse(head.payload));
          if (head.state === "PENDING") await prepare(head, item);
          else if (!await settle(head, item)) break;
        }
      } catch (error) {
        log("queue_retry", { reason: error instanceof Error ? error.name : "UnknownError" });
        return false;
      }
      return fetched;
    },
  };
}
