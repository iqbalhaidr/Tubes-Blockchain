import assert from "node:assert/strict";
import { test } from "node:test";
import { keccak256 } from "viem";
import { openStore, type Store } from "../src/store.ts";
import { temporaryQueue } from "./fixture.ts";

test("payload dan cursor dikomit bersama dan hash transaksi tetap ada setelah reopen", () => {
  const { path, cleanup } = temporaryQueue();
  let store: Store | undefined = openStore(path, "test-scope");
  try {
    const digest = keccak256("0x01");
    const valid = { batchId: "B1", payload: "{}", digest };
    assert.throws(() => store!.savePage("", "1", [valid, { ...valid, batchId: null }]), /MissingBatchId/);
    assert.equal(store.cursor(), "");
    assert.equal(store.head(), undefined);

    const outcomes = store.savePage("", "2", [
      { batchId: "B1", payload: "{}", reason: "InvalidItem" },
      valid,
      valid,
      { ...valid, digest: keccak256("0x02") },
    ]);
    assert.deepEqual(outcomes.map(({ state, reason }) => [state, reason]), [
      ["QUARANTINED", "InvalidItem"], ["PENDING", undefined],
      ["DUPLICATE", "DuplicateBatch"], ["QUARANTINED", "BatchIdConflict"],
    ]);
    assert.throws(() => store!.savePage("", "1", []), /CursorChanged/);
    const signed = { raw: "0x01" as const, hash: digest, nonce: 0 };
    const pending = store.head()!;
    assert.equal(store.saveSigned(pending, signed), true);
    assert.equal(store.saveSigned(pending, signed), false);
    store.close();
    store = undefined;

    assert.throws(() => openStore(path, "another-chain"), /DatabaseScopeMismatch/);
    store = openStore(path, "test-scope");
    assert.equal(store.cursor(), "2");
    const sent = store.head()!;
    assert.equal(sent.state, "SENT");
    assert.equal(sent.nonce, 0);
    assert.equal(sent.hash, digest);
    assert.equal(sent.raw, signed.raw);
    store.finish(sent, "SETTLED", undefined, { hash: digest, blockNumber: 1n, gasUsed: 30n });
    assert.equal(store.head(), undefined);
  } finally {
    store?.close();
    cleanup();
  }
});
