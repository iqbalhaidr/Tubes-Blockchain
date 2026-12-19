// Evaluasi E1 (RQ1) dan E3 bagian oracle. Hasil mentah ditulis ke JSON, lalu saldo yang diharapkan
// dihitung terpisah oleh expected_payout.py tanpa memakai kode kontrak.
// Perlu jaringan Besu karena simulator Hardhat tidak mencatat transaksi yang gagal sebagai receipt.
//   NET=besu OUT=hasil.json npx hardhat run scripts/evaluate.ts
import { readFileSync, writeFileSync } from "node:fs";
import { custom, type Hex } from "viem";
import { createRoyaltyChain } from "../../oracle/src/chain.ts";
import { createDspClient } from "../../oracle/src/dsp.ts";
import { createOracle } from "../../oracle/src/oracle.ts";
import { openStore } from "../../oracle/src/store.ts";
import { batchFeed, fixtureApiKey, serve, temporaryQueue } from "../../oracle/test/fixture.ts";
import { demoKeys } from "../network/demo-accounts.mjs";
import { id, signBatch } from "../test/lib.js";
import {
  DSP, NET, WORK_IDS, chainId, generator, oracle, oracle2, provider, pub, recipients, sendAll, setup, type Rule,
} from "./setup.js";

type Batch = { batchId: string; lines: { workId: string; period: number; playCount: number }[] };
const start = Number((await pub.getBlock()).timestamp / 3600n) - 200;
const random = generator(20261219n);

// 100 batch x 5 karya. 30 batch bernilai kecil (G < 10) untuk memicu pembulatan.
const batches: Batch[] = Array.from({ length: 100 }, (_, i) => ({
  batchId: `E1-${i}`,
  lines: WORK_IDS.map((workId) => ({ workId, period: start + i, playCount: random(i % 10 < 3 ? 9 : 5000) + 1 })),
}));
// Dua karya berganti aturan mulai jam ke-50.
const extra: Rule[] = [
  { work: WORK_IDS[0], version: 2, effectiveFrom: start + 50, bps: [2500, 2500, 5000] },
  { work: WORK_IDS[3], version: 2, effectiveFrom: start + 50, bps: [2500, 2500, 2000, 1500, 1000, 500] },
];
const runs: Record<string, unknown>[] = [];
const summary: Record<string, unknown> = {};
let rules: Rule[] = [];

const onChainLines = (batch: Batch) => batch.lines.map((l) => ({ workId: id(l.workId), period: l.period, playCount: BigInt(l.playCount) }));
const sign = (c: any, batch: Batch) => signBatch(chainId, c.address, id(batch.batchId), DSP, onChainLines(batch));
async function submitCall(c: any, batch: Batch) {
  return {
    address: c.address as Hex, abi: c.abi, functionName: "submitBatch",
    args: [{ batchId: id(batch.batchId), dspId: DSP, lines: onChainLines(batch) }, await sign(c, batch)] as const,
  };
}
const calls = (c: any, list: Batch[]) => Promise.all(list.map((batch) => submitCall(c, batch)));
const count = (receipts: { status: string }[]) => receipts.filter(({ status }) => status === "success").length;

async function record(name: string, c: any, accepted: Batch[], policy = "CARRY_FORWARD") {
  const residuals: Record<string, string> = {};
  for (const { work, version } of rules) residuals[`${work}/${version}`] = String(await c.read.residualOf([id(work), version]));
  const usage = [];
  for (const batch of accepted) {
    for (const { workId, period } of batch.lines) {
      const [, , ruleVersion] = await c.read.usage([await c.read.usageKey([id(workId), DSP, period])]);
      usage.push({ workId, period, ruleVersion: Number(ruleVersion) });
    }
  }
  runs.push({
    name, policy, accepted: accepted.map(({ batchId }) => batchId), usage, residuals,
    balances: await Promise.all(recipients.map(async (r) => String(await c.read.balances([r.account.address])))),
    debited: String(10n ** 12n - (await c.read.dsps([DSP]))[4]),
  });
  console.log(`${name}: selesai`);
}

// S1 dan S4: batch jam 40-49 (aturan v1) sengaja tiba setelah jam 50-99 (aturan v2).
const late = [...batches.slice(0, 40), ...batches.slice(50), ...batches.slice(40, 50)];
const main = await setup(start, { extra });
rules = main.rules;
summary.normalAccepted = count(await sendAll(oracle, await calls(main.c, late)));
await record("S1-terlambat", main.c, late);

const shuffled = [...batches];
for (let i = shuffled.length - 1; i > 0; i--) {
  const j = random(i + 1);
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}
const other = await setup(start, { extra });
await sendAll(oracle, await calls(other.c, shuffled));
await record("S1-acak", other.c, shuffled);

// S2: replay dikirim sebagai transaksi nyata, melewati simulasi oracle, sehingga kontrak sendiri yang menolak.
const renamed = batches.slice(0, 20).map((batch, i) => ({ ...batch, batchId: `E1-NEW-${i}` }));
summary.replaySameId = { sent: 100, accepted: count(await sendAll(oracle, await calls(main.c, batches), false)) };
summary.replayNewId = { sent: 20, accepted: count(await sendAll(oracle, await calls(main.c, renamed), false)) };
const pairs: Batch[] = Array.from({ length: 10 }, (_, i) => ({
  batchId: `E1-PAIR-${i}`, lines: [{ workId: WORK_IDS[i % 5], period: start + 100 + i, playCount: random(5000) + 1 }],
}));
const pairCalls = await calls(main.c, pairs);
const [left, right] = await Promise.all([sendAll(oracle, pairCalls, false), sendAll(oracle2, pairCalls, false)]);
summary.concurrentPairs = {
  pairs: 10, accepted: count([...left, ...right]),
  exactlyOne: left.filter((r, i) => (r.status === "success") !== (right[i].status === "success")).length,
  sameBlock: left.filter((r, i) => r.blockNumber === right[i].blockNumber).length,
};
await record("S2-setelah-replay", main.c, [...late, ...pairs]);

const noDedup = await setup(start, { extra, contract: "RoyaltyDistributionNoDedup" });
summary.noDedup = { sent: 220, accepted: count(await sendAll(oracle, await calls(noDedup.c, [...late, ...batches, ...renamed]), false)) };
await record("Pembanding-tanpa-dedup", noDedup.c, late);

const designated = await setup(start, { extra, designated: true });
await sendAll(oracle, await calls(designated.c, late));
await record("Kebijakan-designated", designated.c, late, "DESIGNATED_ACCOUNT");

// E3: layanan oracle asli menarik 20 batch dari API HTTP yang diberi gangguan.
const { abi } = JSON.parse(readFileSync(new URL("../artifacts/contracts/RoyaltyDistribution.sol/RoyaltyDistribution.json", import.meta.url), "utf8"));
async function oracleScenario(name: string, mode: "errors" | "outage" | "mirror" | "broken") {
  const { c } = await setup(start, { extra });
  const list = batches.slice(0, 20);
  const items = await Promise.all(list.map(async (batch) => ({ batch: { ...batch, dspId: "DSP01" }, signature: await sign(c, batch) })));
  const feed = batchFeed(items);
  const begin = performance.now();
  const OUTAGE_MS = 60_000;
  const down = () => mode === "mirror" || (mode === "outage" && performance.now() - begin < OUTAGE_MS);
  let failures = 0, requests = 0;
  const primary = await serve((req, res) => {
    requests++;
    if (down()) { failures++; res.destroy(); return; }
    if (mode === "errors" && random(10) < 3) { failures++; res.writeHead(503).end("{}"); return; }
    if (mode === "broken" && requests <= 2) { failures++; res.writeHead(200).end("<html>bukan json"); return; }
    feed(req, res);
  });
  const mirror = await serve(feed);
  const queue = temporaryQueue();
  const store = openStore(queue.path, name);
  const events: { at: number; event: string; state?: unknown }[] = [];
  const log = (event: string, fields: Record<string, unknown> = {}) => { events.push({ at: performance.now() - begin, event, state: fields.state }); };
  const service = createOracle({
    dspId: "DSP01", pageSize: 5, store, log,
    dsp: createDspClient({
      primaryUrl: primary.url, mirrorUrl: mode === "mirror" ? mirror.url : undefined,
      apiKey: fixtureApiKey, pageSize: 5, timeoutMs: 5_000, onError: () => log("dsp_error"),
    }),
    chain: createRoyaltyChain({
      abi, chainId, contractAddress: c.address, privateKey: demoKeys[1], receiptTimeoutMs: 15_000,
      rpcUrl: process.env.BESU_URL ?? "http://127.0.0.1:18545",
      transport: NET === "local" ? custom(provider, { retryCount: 0 }) : undefined,
    }),
  });
  const settled = () => events.filter(({ event, state }) => event === "batch_result" && state === "SETTLED");
  while (settled().length < list.length && performance.now() - begin < 300_000) {
    await service.runCycle();
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  const results = settled();
  summary[name] = {
    settled: results.length, requests, failures,
    sentDuringOutage: events.filter(({ event, at }) => event === "transaction_sent" && at < OUTAGE_MS).length,
    firstSettledSeconds: +(results[0].at / 1000).toFixed(1), allSettledSeconds: +(results.at(-1)!.at / 1000).toFixed(1),
  };
  store.close(); queue.cleanup();
  await Promise.all([primary.close(), mirror.close()]);
  await record(name, c, list);
}
await oracleScenario("E3-5xx-acak-30persen", "errors");
await oracleScenario("E3-json-rusak", "broken");
await oracleScenario("E3-url-cadangan", "mirror");
await oracleScenario("E3-api-mati-60-detik", "outage");

const out = process.env.OUT ?? "evaluation.json";
writeFileSync(out, JSON.stringify({ net: NET, start, rules, batches: [...batches, ...pairs], runs, summary }, null, 1));
console.log(JSON.stringify(summary, null, 2));
process.exit(0);
