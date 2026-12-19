// Evaluasi E3: perilaku jaringan Besu saat pengiriman bersamaan, replay, dan kegagalan validator.
// Skrip ini mematikan dan menghidupkan validator, jadi jalankan hanya pada jaringan uji.
import { execSync } from "node:child_process";
import { network } from "hardhat";
import { CARRY, ROLE, ZERO, dspAccount, id, signBatch, sortShares, type Line } from "../test/lib.js";
import type { Hex } from "viem";

const NET_DIR = process.env.NET_DIR!;
const { viem } = await network.create("besu");
const pub = await viem.getPublicClient({ pollingInterval: 200 });
const [admin, oracle, label, r1, r2, r3, oracle2] = await viem.getWalletClients();
const chainId = await pub.getChainId();
const DSP = id("DSP01");
const WORK = id("IDA012600001");
const start = Number((await pub.getBlock()).timestamp / 3600n) - 100;

const wait = (hash: Hex, timeout = 60_000) => pub.waitForTransactionReceipt({ hash, pollingInterval: 200, timeout });
const send = async (p: Promise<Hex>) => {
  const rc = await wait(await p);
  if (rc.status !== "success") throw new Error("tx gagal");
  return rc;
};
const dc = (cmd: string) => execSync(`docker compose ${cmd}`, { cwd: NET_DIR, stdio: "pipe" }).toString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const c = await viem.deployContract("RoyaltyDistribution", [admin.account.address, oracle.account.address]);
const A = { account: admin.account };
await send(c.write.grantRole([await c.read.ORACLE_ROLE(), oracle2.account.address], A));
await send(c.write.registerParticipant([label.account.address, ROLE.LABEL, "Label", ""], A));
for (const r of [r1, r2, r3]) await send(c.write.registerParticipant([r.account.address, ROLE.ARTIST, "R", ""], A));
await send(c.write.registerDsp([DSP, "Mock DSP", dspAccount.address, 3n, 1_000_000], A));
await send(c.write.fundPool([DSP, 10n ** 15n], A));
await send(c.write.createWork([WORK, "ISRC", "", "Karya"], { account: label.account }));
await send(c.write.proposeSplitRule(
  [WORK, sortShares([r1, r2, r3].map((r) => r.account.address as Hex), [3334, 3333, 3333]), start, CARRY, ZERO],
  { account: label.account },
));
for (const r of [r1, r2, r3]) await send(c.write.approveSplitRule([WORK, 1], { account: r.account }));

const mk = async (name: string, period: number) => {
  const lines: Line[] = [{ workId: WORK, period, playCount: 100n }];
  const batchId = id(name);
  return { batch: { batchId, dspId: DSP, lines }, sig: await signBatch(chainId, c.address, batchId, DSP, lines) };
};

// 1. Dua oracle mengirim batch yang sama secara bersamaan.
{
  const { batch, sig } = await mk("concurrent", start);
  const before = await c.read.balances([r1.account.address]);
  const [h1, h2] = await Promise.all([
    c.write.submitBatch([batch, sig], { account: oracle.account, gas: 500_000n }),
    c.write.submitBatch([batch, sig], { account: oracle2.account, gas: 500_000n }),
  ]);
  const [a, b] = await Promise.all([wait(h1), wait(h2)]);
  const after = await c.read.balances([r1.account.address]);
  console.log(`1. bersamaan: status=${a.status}/${b.status} blok=${a.blockNumber}/${b.blockNumber} gas=${a.gasUsed}/${b.gasUsed} kenaikan saldo r1=${after - before}`);
  const failed = a.status === "reverted" ? a : b;
  const raw: any = await pub.request({ method: "eth_getTransactionReceipt", params: [failed.transactionHash] } as any);
  console.log(`   receipt gagal: logs=${failed.logs.length} revertReason=${raw.revertReason}`);
}

// 2. Dekode custom error lewat simulasi seperti yang dilakukan oracle.
{
  const { batch, sig } = await mk("concurrent", start);
  try {
    await c.simulate.submitBatch([batch, sig], { account: oracle.account });
    console.log("2. simulasi replay: TIDAK DITOLAK");
  } catch (e: any) {
    const walk = e.walk?.((x: any) => x.data?.errorName);
    console.log(`2. simulasi replay ditolak: errorName=${walk?.data?.errorName ?? "tidak terbaca"} args=${walk?.data?.args}`);
  }
  const nw = await mk("new-id-same-data", start);
  try {
    await c.simulate.submitBatch([nw.batch, nw.sig], { account: oracle.account });
    console.log("   simulasi ID baru isi sama: TIDAK DITOLAK");
  } catch (e: any) {
    const walk = e.walk?.((x: any) => x.data?.errorName);
    console.log(`   simulasi ID baru isi sama ditolak: errorName=${walk?.data?.errorName}`);
  }
}

// 3. Riwayat lewat log dari blok 0, dibandingkan antar-validator.
{
  const ev = await c.getEvents.RoyaltyCredited({ account: r1.account.address }, { fromBlock: 0n, toBlock: "latest" });
  const body = { jsonrpc: "2.0", id: 1, method: "eth_getLogs", params: [{ fromBlock: "0x0", toBlock: "latest", address: c.address }] };
  const counts: number[] = [];
  const hashes: string[] = [];
  for (const port of [18545, 18546, 18547, 18548]) {
    const res = await fetch(`http://127.0.0.1:${port}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j: any = await res.json();
    counts.push(j.result.length);
    hashes.push(JSON.stringify(j.result));
  }
  console.log(`3. getLogs dari blok 0: event r1=${ev.length}, jumlah log per validator=${counts.join("/")}, identik=${new Set(hashes).size === 1}`);
}

// 4. Satu validator mati: rantai tetap jalan.
{
  dc("stop label");
  await sleep(3000);
  const { batch, sig } = await mk("one-down", start + 1);
  const t = Date.now();
  const h = await c.write.submitBatch([batch, sig], { account: oracle.account, gas: 500_000n });
  const rc = await wait(h, 120_000);
  console.log(`4. 1 validator mati: status=${rc.status} latensi=${Date.now() - t} ms`);
}

// 5. Dua validator mati: blok berhenti, tidak ada perubahan sebagian, lalu pulih.
{
  dc("stop publisher");
  await sleep(3000);
  const h0 = await pub.getBlockNumber();
  const { batch, sig } = await mk("two-down", start + 2);
  const before = await c.read.balances([r1.account.address]);
  const h = await c.write.submitBatch([batch, sig], { account: oracle.account, gas: 500_000n });
  await sleep(30_000);
  const h1 = await pub.getBlockNumber();
  const mid = await c.read.balances([r1.account.address]);
  console.log(`5. 2 validator mati: blok ${h0} -> ${h1} selama 30 s, saldo berubah=${mid !== before}`);
  const t = Date.now();
  dc("start label publisher");
  const rc = await wait(h, 300_000);
  console.log(`   setelah dua validator hidup lagi: status=${rc.status}, tx masuk blok setelah ${Date.now() - t} ms`);
}
process.exit(0);
