import assert from "node:assert/strict";
import { test } from "node:test";
import { zeroAddress } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { batchItemSchema, checkLines, encodeId, usageTypedData, verifiedDigest } from "../src/batch.ts";

const domain = { chainId: 40350, verifyingContract: zeroAddress };
const batch = {
  batchId: "B1",
  dspId: "DSP01",
  lines: [{ workId: "IDA012600001", period: 495_000, playCount: 10 }],
};

test("ID ASCII dipadatkan ke bytes32 dan angka JSON divalidasi", async () => {
  const signer = privateKeyToAccount(generatePrivateKey());
  const signature = await signer.signTypedData(usageTypedData(domain, batch));
  const item = { batch, signature };
  assert.equal(encodeId("B1"), "0x4231" + "00".repeat(30));
  assert.equal(batchItemSchema.safeParse(item).success, true);
  assert.equal(batchItemSchema.safeParse({ ...item, batch: { ...batch, batchId: "é" } }).success, false);
  assert.equal(batchItemSchema.safeParse({
    ...item, batch: { ...batch, lines: [{ ...batch.lines[0], playCount: Number.MAX_SAFE_INTEGER }] },
  }).success, false);
  assert.equal(checkLines({ ...batch, lines: [...batch.lines, ...batch.lines] }, 495_000), "DuplicateUsageInBatch");
  assert.equal(checkLines(batch, 494_999), "FuturePeriod");
});

test("signature hanya berlaku untuk data, signer, dan domain EIP-712 yang sama", async () => {
  const signer = privateKeyToAccount(generatePrivateKey());
  const signature = await signer.signTypedData(usageTypedData(domain, batch));
  const item = { batch, signature };
  assert.match((await verifiedDigest(domain, item, signer.address)) ?? "", /^0x[0-9a-f]{64}$/);
  assert.equal(await verifiedDigest({ ...domain, chainId: 1 }, item, signer.address), undefined);
  assert.equal(await verifiedDigest(domain, item, zeroAddress), undefined);
  const altered = { ...batch, lines: [{ ...batch.lines[0], playCount: 11 }] };
  assert.equal(await verifiedDigest(domain, { batch: altered, signature }, signer.address), undefined);
  assert.equal(await verifiedDigest(domain, { batch, signature: `0x${"ff".repeat(64)}1b` }, signer.address), undefined);
});
