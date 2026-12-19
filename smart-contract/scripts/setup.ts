// Penyiapan bersama untuk skrip evaluasi: kontrak, partisipan, DSP, pool, lima karya, dan aturannya.
import { network } from "hardhat";
import type { Hex } from "viem";
import { CARRY, DESIGNATED, ROLE, ZERO, dspAccount, id, sortShares } from "../test/lib.js";

const POLL = Number(process.env.POLL ?? 200);
export const NET = process.env.NET ?? "local";
export const { viem, provider } = await network.create(NET);
export const pub = await viem.getPublicClient({ pollingInterval: POLL });
export const [admin, oracle, label, ...others] = await viem.getWalletClients();
export const oracle2 = others[8];
export const recipients = others.slice(0, 6);
export const chainId = await pub.getChainId();
export const DSP = id("DSP01");
export const WORK_IDS = ["IDA012600001", "IDA012600002", "IDA012600003", "IDA012600004", "IDA012600005"];
export const V1_3 = [3334, 3333, 3333];
export const V1_6 = [1667, 1667, 1667, 1667, 1666, 1666];
export type Rule = { work: string; version: number; effectiveFrom: number; bps: number[] };
type Wallet = typeof admin;
type Call = { address: Hex; abi: any; functionName: string; args: readonly unknown[]; gas?: bigint };

/** Mengirim beberapa transaksi dari satu akun dengan nonce berurutan, lalu menunggu semua receipt. */
export async function sendAll(wallet: Wallet, calls: Call[], mustSucceed = true) {
  const nonce = await pub.getTransactionCount({ address: wallet.account.address });
  const hashes: Hex[] = [];
  for (const [i, call] of calls.entries()) {
    hashes.push(await wallet.writeContract({ gas: 1_500_000n, ...call, nonce: nonce + i, account: wallet.account } as any));
  }
  const receipts = await Promise.all(hashes.map((hash) =>
    pub.waitForTransactionReceipt({ hash, pollingInterval: POLL, timeout: 300_000 })));
  if (mustSucceed && receipts.some(({ status }) => status !== "success")) throw new Error("Transaksi penyiapan gagal");
  return receipts;
}

/** Aturan v1 berlaku dari `start`. Versi tambahan diajukan sebelum ada settlement. */
export async function setup(start: number, options: { contract?: string; designated?: boolean; extra?: Rule[] } = {}) {
  const c: any = await viem.deployContract((options.contract ?? "RoyaltyDistribution") as "RoyaltyDistribution",
    [admin.account.address, oracle.account.address]);
  const call = (functionName: string, args: readonly unknown[]): Call => ({ address: c.address, abi: c.abi, functionName, args });
  await sendAll(admin, [
    call("registerParticipant", [label.account.address, ROLE.LABEL, "Label", ""]),
    ...recipients.map((r, i) => call("registerParticipant", [r.account.address, ROLE.ARTIST, `R${i}`, ""])),
    call("registerDsp", [DSP, "DSP Evaluasi", dspAccount.address, 1n, 1_000_000]),
    call("fundPool", [DSP, 10n ** 12n]),
    call("grantRole", [await c.read.ORACLE_ROLE(), oracle2.account.address]),
  ]);
  const rules: Rule[] = [
    ...WORK_IDS.map((work, i) => ({ work, version: 1, effectiveFrom: start, bps: i >= 3 ? V1_6 : V1_3 })),
    ...(options.extra ?? []),
  ];
  const policy = options.designated ? DESIGNATED : CARRY;
  await sendAll(label, [
    ...WORK_IDS.map((work) => call("createWork", [id(work), work, "", `Karya ${work}`])),
    ...rules.map(({ work, effectiveFrom, bps }) => call("proposeSplitRule", [
      id(work),
      sortShares(recipients.slice(0, bps.length).map((r) => r.account.address as Hex), bps),
      effectiveFrom, policy, options.designated ? recipients[0].account.address : ZERO,
    ])),
  ]);
  await Promise.all(recipients.map((r, i) => sendAll(r,
    rules.filter(({ bps }) => i < bps.length).map(({ work, version }) => call("approveSplitRule", [id(work), version])))));
  return { c, rules };
}

export function generator(seed = 12345n) {
  return (max: number) => {
    seed = (seed * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n;
    return Number((seed >> 16n) % BigInt(max));
  };
}
