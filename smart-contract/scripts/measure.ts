// Uji kelayakan: gas dan latensi submitBatch untuk 240 baris pada berbagai ukuran batch.
// Pemakaian: NET=local|besu LS=1,5,20,60,120,240 POLICY=carry|designated npx hardhat run scripts/measure.ts
import { network } from "hardhat";
import { CARRY, DESIGNATED, ROLE, ZERO, dspAccount, id, signBatch, sortShares, type Line } from "../test/lib.js";
import type { Hex } from "viem";

const NET = process.env.NET ?? "local";
const LS = (process.env.LS ?? "1,5,20,60,120,240").split(",").map(Number);
const POLICY = process.env.POLICY === "designated" ? DESIGNATED : CARRY;

const { viem } = await network.connect({ network: NET });
const POLL = Number(process.env.POLL ?? 4000);
const pub = await viem.getPublicClient({ pollingInterval: POLL });
const wallets = await viem.getWalletClients();
const [admin, oracle, label, ...rec] = wallets;
const chainId = await pub.getChainId();
const DSP = id("DSP01");
const WORKS = ["IDA012600001", "IDA012600002", "IDA012600003", "IDA012600004", "IDA012600005"].map(id);
const BPS3 = [3334, 3333, 3333];
const BPS6 = [1667, 1667, 1667, 1667, 1666, 1666];
const start = Number((await pub.getBlock()).timestamp / 3600n) - 100;

async function send(p: Promise<Hex>) {
  const rc = await pub.waitForTransactionReceipt({ hash: await p, pollingInterval: POLL });
  if (rc.status !== "success") throw new Error(`tx gagal ${rc.transactionHash}`);
  return rc;
}

async function setup() {
  const c = await viem.deployContract("RoyaltyDistribution", [admin.account.address, oracle.account.address]);
  const A = { account: admin.account };
  await send(c.write.registerParticipant([label.account.address, ROLE.LABEL, "Label", ""], A));
  for (const [i, w] of rec.slice(0, 6).entries()) {
    await send(c.write.registerParticipant([w.account.address, ROLE.ARTIST, `R${i}`, ""], A));
  }
  await send(c.write.registerDsp([DSP, "Mock DSP", dspAccount.address, 3n, 1_000_000], A));
  await send(c.write.fundPool([DSP, 10n ** 15n], A));
  for (const [i, w] of WORKS.entries()) {
    const six = i >= 3;
    const rs = rec.slice(0, six ? 6 : 3);
    const shares = sortShares(rs.map((r) => r.account.address as Hex), six ? BPS6 : BPS3);
    await send(c.write.createWork([w, `ISRC${i}`, "", `Karya ${i}`], { account: label.account }));
    await send(c.write.proposeSplitRule(
      [w, shares, start, POLICY, POLICY === DESIGNATED ? (rs[0].account.address as Hex) : ZERO],
      { account: label.account },
    ));
    for (const r of rs) await send(c.write.approveSplitRule([w, 1], { account: r.account }));
  }
  return c;
}

const lines: Line[] = [];
let seed = 12345n;
for (let h = 0; h < 48; h++) {
  for (const w of WORKS) {
    seed = (seed * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n;
    lines.push({ workId: w, period: start + h, playCount: (seed % 5000n) + 1n });
  }
}

console.log(`# net=${NET} chainId=${chainId} policy=${POLICY === CARRY ? "CARRY_FORWARD" : "DESIGNATED_ACCOUNT"} lines=${lines.length}`);
console.log("L,tx,totalGas,gasPerLine,maxTxGas,maxCalldataBytes,avgLatencyMs,maxLatencyMs,wallSeconds");
for (const L of LS) {
  const c = await setup();
  let total = 0n, maxGas = 0n, maxBytes = 0, txs = 0, latSum = 0, latMax = 0;
  const t0 = Date.now();
  for (let i = 0; i < lines.length; i += L) {
    const chunk = lines.slice(i, i + L);
    const batchId = id(`B${L}-${i}`);
    const sig = await signBatch(chainId, c.address, batchId, DSP, chunk);
    const t = Date.now();
    const rc = await send(c.write.submitBatch([{ batchId, dspId: DSP, lines: chunk }, sig], { account: oracle.account }));
    const lat = Date.now() - t;
    latSum += lat; latMax = Math.max(latMax, lat);
    const tx = await pub.getTransaction({ hash: rc.transactionHash });
    maxBytes = Math.max(maxBytes, (tx.input.length - 2) / 2);
    total += rc.gasUsed; if (rc.gasUsed > maxGas) maxGas = rc.gasUsed; txs++;
  }
  console.log([L, txs, total, total / BigInt(lines.length), maxGas, maxBytes, Math.round(latSum / txs), latMax, ((Date.now() - t0) / 1000).toFixed(1)].join(","));
}
