import { privateKeyToAccount } from "viem/accounts";
import { keccak256, stringToHex, type Hex } from "viem";

export const id = (s: string): Hex => stringToHex(s, { size: 32 });
export const dspKey: Hex = keccak256(stringToHex("royalty-feasibility-dsp"));
export const dspAccount = privateKeyToAccount(dspKey);

export type Line = { workId: Hex; period: number; playCount: bigint };

export async function signBatch(chainId: number, verifyingContract: Hex, batchId: Hex, dspId: Hex, lines: Line[]) {
  return dspAccount.signTypedData({
    domain: { name: "RoyaltyDistribution", version: "1", chainId, verifyingContract },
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
    message: { batchId, dspId, lines },
  });
}

export const ROLE = { ARTIST: 1, COMPOSER: 2, LABEL: 3, PUBLISHER: 4, DISTRIBUTOR: 5, LMK: 6 } as const;
export const CARRY = 0;
export const DESIGNATED = 1;
export const ZERO = "0x0000000000000000000000000000000000000000" as const;

export function sortShares(accounts: Hex[], bps: number[]) {
  return accounts
    .map((account, i) => ({ account, bps: bps[i] }))
    .sort((a, b) => (a.account.toLowerCase() < b.account.toLowerCase() ? -1 : 1));
}
