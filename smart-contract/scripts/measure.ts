// Evaluasi E2: gas dan latensi submitBatch untuk 240 baris (5 karya x 48 jam) pada berbagai ukuran batch.
//   NET=local|besu LS=1,5,20,60,120,240 REPS=5 POLICY=carry|designated npx hardhat run scripts/measure.ts
import { id, signBatch, type Line } from "../test/lib.js";
import { DSP, NET, WORK_IDS, chainId, generator, oracle, pub, setup } from "./setup.js";

const LS = (process.env.LS ?? "1,5,20,60,120,240").split(",").map(Number);
const REPS = Number(process.env.REPS ?? 1);
const designated = process.env.POLICY === "designated";
const start = Number((await pub.getBlock()).timestamp / 3600n) - 100;
const random = generator();
const lines: Line[] = [];
for (let h = 0; h < 48; h++) {
  for (const work of WORK_IDS) lines.push({ workId: id(work), period: start + h, playCount: BigInt(random(5000) + 1) });
}

console.log(`# net=${NET} chainId=${chainId} policy=${designated ? "DESIGNATED_ACCOUNT" : "CARRY_FORWARD"} lines=${lines.length} reps=${REPS}`);
console.log("L,samples,txPerRun,gasPerLine,maxTxGas,calldataBytesPerLine,blockBytesPerLine,avgLatencyMs,p95LatencyMs,maxLatencyMs,avgRunSeconds");
for (const L of LS) {
  const latencies: number[] = [];
  let gas = 0n, maxGas = 0n, calldata = 0, blockBytes = 0n, seconds = 0;
  for (let rep = 0; rep < REPS; rep++) {
    const { c } = await setup(start, { designated });
    const emptySize = (await pub.getBlock({ blockNumber: 0n })).size;
    const startedAt = performance.now();
    for (let i = 0; i < lines.length; i += L) {
      const chunk = lines.slice(i, i + L);
      const batchId = id(`B${L}-${i}`);
      const signature = await signBatch(chainId, c.address, batchId, DSP, chunk);
      const sentAt = performance.now();
      const hash = await c.write.submitBatch([{ batchId, dspId: DSP, lines: chunk }, signature], { account: oracle.account });
      const receipt = await pub.waitForTransactionReceipt({ hash, timeout: 60_000 });
      latencies.push(performance.now() - sentAt);
      if (receipt.status !== "success") throw new Error(`Batch gagal: ${hash}`);
      if (rep > 0) continue; // Gas dan ukuran data deterministik, cukup diukur sekali.
      gas += receipt.gasUsed;
      if (receipt.gasUsed > maxGas) maxGas = receipt.gasUsed;
      calldata += ((await pub.getTransaction({ hash })).input.length - 2) / 2;
      blockBytes += (await pub.getBlock({ blockNumber: receipt.blockNumber })).size - emptySize;
    }
    seconds += (performance.now() - startedAt) / 1000;
  }
  latencies.sort((a, b) => a - b);
  const n = lines.length;
  console.log([
    L, latencies.length, Math.ceil(n / L), gas / BigInt(n), maxGas, Math.round(calldata / n), Math.round(Number(blockBytes) / n),
    Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length),
    Math.round(latencies[Math.ceil(latencies.length * 0.95) - 1]), Math.round(latencies.at(-1)!), (seconds / REPS).toFixed(1),
  ].join(","));
}
process.exit(0);
