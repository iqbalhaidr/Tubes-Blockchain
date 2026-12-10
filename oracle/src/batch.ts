import {
  hashTypedData,
  isAddressEqual,
  recoverTypedDataAddress,
  stringToHex,
  type Address,
  type Hex,
} from "viem";
import { z } from "zod";

const uint32Max = 0xffff_ffff;
const maxCanonicalS = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n;
export const maxLinesPerBatch = 240;
export const idSchema = z.string().min(1).max(32).regex(/^[\x20-\x7e]+$/);

const lineSchema = z.object({
  workId: idSchema,
  period: z.number().int().min(1).max(uint32Max),
  playCount: z.number().int().min(1).max(uint32Max),
});

export const batchItemSchema = z.object({
  batch: z.object({
    batchId: idSchema,
    dspId: idSchema,
    lines: z.array(lineSchema).min(1).max(maxLinesPerBatch),
  }),
  signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/).transform((value) => value as Hex),
});

export type BatchItem = z.infer<typeof batchItemSchema>;
export type BatchDomain = { chainId: number; verifyingContract: Address };

export function encodeId(value: string) {
  return stringToHex(value, { size: 32 });
}

export function usageTypedData(domain: BatchDomain, batch: BatchItem["batch"]) {
  return {
    domain: { name: "RoyaltyDistribution", version: "1", ...domain },
    primaryType: "UsageBatch",
    types: {
      UsageBatch: [
        { name: "batchId", type: "bytes32" },
        { name: "dspId", type: "bytes32" },
        { name: "lines", type: "UsageLine[]" },
      ],
      UsageLine: [
        { name: "workId", type: "bytes32" },
        { name: "period", type: "uint32" },
        { name: "playCount", type: "uint64" },
      ],
    },
    message: {
      batchId: encodeId(batch.batchId),
      dspId: encodeId(batch.dspId),
      lines: batch.lines.map(({ workId, period, playCount }) => ({
        workId: encodeId(workId),
        period,
        playCount: BigInt(playCount),
      })),
    },
  } as const;
}

export function checkLines(batch: BatchItem["batch"], currentPeriod: number) {
  const seen = new Set<string>();
  for (const { workId, period } of batch.lines) {
    if (period > currentPeriod) return "FuturePeriod";
    // ':' boleh ada di workId. Period selalu integer di bagian pertama.
    const key = `${period}:${workId}`;
    if (seen.has(key)) return "DuplicateUsageInBatch";
    seen.add(key);
  }
}

export async function verifiedDigest(domain: BatchDomain, item: BatchItem, signer: Address) {
  const v = item.signature.slice(-2).toLowerCase();
  const s = BigInt(`0x${item.signature.slice(66, 130)}`);
  if ((v !== "1b" && v !== "1c") || s === 0n || s > maxCanonicalS) return;

  const typedData = usageTypedData(domain, item.batch);
  try {
    const recovered = await recoverTypedDataAddress({ ...typedData, signature: item.signature });
    if (isAddressEqual(recovered, signer)) return hashTypedData(typedData);
  } catch {
    // Baris valid secara skema masih bisa berisi tanda tangan ECDSA yang tidak bisa dipulihkan.
  }
}
