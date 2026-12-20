import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { network } from "hardhat";
import { getAddress, type Hex } from "viem";
import { CARRY, DESIGNATED, ROLE, ZERO, dspAccount, id, signBatch, sortShares, type Line } from "../evaluation/lib.js";

const { viem, networkHelpers } = await network.create("local");
const pub = await viem.getPublicClient();
const wallets = await viem.getWalletClients();
const [admin, oracle, label, a1, a2, a3, outsider] = wallets;
const DSP = id("DSP01");
const WORK = id("IDA012600001");
const chainId = await pub.getChainId();

const lastPeriod = async () => {
  const b = await pub.getBlock();
  return Number(b.timestamp / 3600n);
};

async function deploy(name = "RoyaltyDistribution") {
  const c = await viem.deployContract(name, [admin.account.address, oracle.account.address]);
  for (const [w, role] of [[label, ROLE.LABEL], [a1, ROLE.ARTIST], [a2, ROLE.COMPOSER], [a3, ROLE.PUBLISHER]] as const) {
    await c.write.registerParticipant([w.account.address, role, "x", ""], { account: admin.account });
  }
  await c.write.registerDsp([DSP, "Mock DSP", dspAccount.address, 1n, 1_000_000], { account: admin.account });
  await c.write.fundPool([DSP, 10n ** 12n], { account: admin.account });
  await c.write.createWork([WORK, "IDA012600001", "", "Lagu"], { account: label.account });
  return c;
}

async function activate(c: any, bps: number[], effectiveFrom: number, policy = CARRY, residual: Hex = ZERO, version = 1) {
  const accts = [a1, a2, a3].map((w) => w.account.address as Hex);
  await c.write.proposeSplitRule([WORK, sortShares(accts, bps), effectiveFrom, policy, residual], { account: label.account });
  for (const w of [a1, a2, a3]) await c.write.approveSplitRule([WORK, version], { account: w.account });
}

async function submit(c: any, batchName: string, lines: Line[]) {
  const batchId = id(batchName);
  const sig = await signBatch(chainId, c.address, batchId, DSP, lines);
  return c.write.submitBatch([{ batchId, dspId: DSP, lines }, sig], { account: oracle.account });
}

const bal = async (c: any) => Promise.all([a1, a2, a3].map((w) => c.read.balances([w.account.address]) as Promise<bigint>));
// Bobot diberikan berurutan a1,a2,a3 pada sortShares memakai indeks yang sama, jadi saldo dibaca per akun.

describe("RoyaltyDistribution", () => {
  let P: number;
  before(async () => { P = (await lastPeriod()) - 100; });

  it("CARRY_FORWARD 5000/3000/2000: G=7 lalu G=3 sesuai contoh dokumen", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P);
    await submit(c, "B1", [{ workId: WORK, period: P, playCount: 7n }]);
    assert.deepEqual(await bal(c), [3n, 2n, 1n]);
    assert.equal(await c.read.residualOf([WORK, 1]), 1n);
    await submit(c, "B2", [{ workId: WORK, period: P + 1, playCount: 3n }]);
    assert.deepEqual(await bal(c), [5n, 3n, 2n]);
    assert.equal(await c.read.residualOf([WORK, 1]), 0n);
  });

  it("DESIGNATED_ACCOUNT 5000/3000/2000: 4/2/1 lalu 7/2/1", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P, DESIGNATED, a1.account.address);
    await submit(c, "B1", [{ workId: WORK, period: P, playCount: 7n }]);
    assert.deepEqual(await bal(c), [4n, 2n, 1n]);
    await submit(c, "B2", [{ workId: WORK, period: P + 1, playCount: 3n }]);
    assert.deepEqual(await bal(c), [7n, 2n, 1n]);
  });

  it("1000 baris G=1, 3334/3333/3333: CARRY 333/333/333 residu 1, DESIGNATED 1000/0/0", async () => {
    const start = P - 2000;
    const lines: Line[] = Array.from({ length: 1000 }, (_, i) => ({ workId: WORK, period: start + i, playCount: 1n }));
    const chunks = (ls: Line[]) => Array.from({ length: Math.ceil(ls.length / 240) }, (_, i) => ls.slice(i * 240, (i + 1) * 240));
    const c1 = await deploy();
    await activate(c1, [3334, 3333, 3333], start);
    for (const [i, ch] of chunks(lines).entries()) await submit(c1, `B${i}`, ch);
    assert.deepEqual(await bal(c1), [333n, 333n, 333n]);
    assert.equal(await c1.read.residualOf([WORK, 1]), 1n);
    const c2 = await deploy();
    await activate(c2, [3334, 3333, 3333], start, DESIGNATED, a1.account.address);
    for (const [i, ch] of chunks(lines).entries()) await submit(c2, `B${i}`, ch);
    assert.deepEqual(await bal(c2), [1000n, 0n, 0n]);
  });

  it("Hasil akhir CARRY_FORWARD tidak bergantung pada urutan batch", async () => {
    const plays = [7n, 3n, 11n, 1n, 2n, 13n, 5n];
    const run = async (order: number[]) => {
      const c = await deploy();
      await activate(c, [3334, 3333, 3333], P);
      for (const i of order) await submit(c, `B${i}`, [{ workId: WORK, period: P + i, playCount: plays[i] }]);
      return bal(c);
    };
    assert.deepEqual(await run([0, 1, 2, 3, 4, 5, 6]), await run([6, 2, 4, 0, 5, 1, 3]));
  });

  it("Dua oracle mengirim batch sama berurutan: tepat satu berhasil", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P);
    await c.write.grantRole([await c.read.ORACLE_ROLE(), label.account.address], { account: admin.account });
    const lines: Line[] = [{ workId: WORK, period: P, playCount: 10n }];
    const batchId = id("B");
    const sig = await signBatch(chainId, c.address, batchId, DSP, lines);
    const before = await bal(c);
    const h1 = await c.write.submitBatch([{ batchId, dspId: DSP, lines }, sig], { account: oracle.account, gas: 1_000_000n });
    const rc1 = await pub.waitForTransactionReceipt({ hash: h1 });
    assert.equal(rc1.status, "success");
    await assert.rejects(c.write.submitBatch([{ batchId, dspId: DSP, lines }, sig], { account: label.account, gas: 1_000_000n }));
    const after = await bal(c);
    assert.equal(after[0] - before[0], 5n);
  });

  it("Replay ID sama, ID baru isi sama, dan baris ganda dalam satu batch ditolak", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P);
    const l: Line = { workId: WORK, period: P, playCount: 10n };
    await submit(c, "B1", [l]);
    const before = await bal(c);
    await viem.assertions.revertWithCustomError(submit(c, "B1", [l]), c, "DuplicateBatch");
    await viem.assertions.revertWithCustomError(submit(c, "B2", [l]), c, "DuplicateUsage");
    const m: Line = { workId: WORK, period: P + 1, playCount: 10n };
    await viem.assertions.revertWithCustomError(submit(c, "B3", [m, m]), c, "DuplicateUsage");
    assert.deepEqual(await bal(c), before);
  });

  it("Pembanding tanpa dedup membayar ganda pada replay yang sama", async () => {
    const c = await deploy("RoyaltyDistributionNoDedup");
    await activate(c, [5000, 3000, 2000], P);
    const l: Line = { workId: WORK, period: P, playCount: 10n };
    await submit(c, "B1", [l]);
    await submit(c, "B1", [l]);
    assert.deepEqual(await bal(c), [10n, 6n, 4n]);
  });

  it("Batch terlambat memakai versi periode pemutarannya; aturan berlaku surut ditolak", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P);
    await activate(c, [1000, 1000, 8000], P + 10, CARRY, ZERO, 2);
    await submit(c, "new", [{ workId: WORK, period: P + 10, playCount: 100n }]);
    assert.deepEqual(await bal(c), [10n, 10n, 80n]);
    await submit(c, "late", [{ workId: WORK, period: P + 5, playCount: 100n }]);
    assert.deepEqual(await bal(c), [60n, 40n, 100n]);
    const accts = [a1, a2, a3].map((w) => w.account.address as Hex);
    await viem.assertions.revertWithCustomError(
      c.write.proposeSplitRule([WORK, sortShares(accts, [4000, 3000, 3000]), P + 5, CARRY, ZERO], { account: label.account }),
      c, "RetroactiveRule",
    );
  });

  it("Aktivasi ditolak jika periode sudah terlewati sebelum semua penerima setuju", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P);
    const accts = [a1, a2, a3].map((w) => w.account.address as Hex);
    await c.write.proposeSplitRule([WORK, sortShares(accts, [4000, 3000, 3000]), P + 5, CARRY, ZERO], { account: label.account });
    await c.write.approveSplitRule([WORK, 2], { account: a1.account });
    await c.write.approveSplitRule([WORK, 2], { account: a2.account });
    await submit(c, "B", [{ workId: WORK, period: P + 7, playCount: 10n }]);
    await viem.assertions.revertWithCustomError(c.write.approveSplitRule([WORK, 2], { account: a3.account }), c, "RetroactiveRule");
  });

  it("Validasi aturan: 9999, 10001, bps 0, akun ganda, akun belum terdaftar", async () => {
    const c = await deploy();
    const accts = [a1, a2, a3].map((w) => w.account.address as Hex);
    for (const bps of [[5000, 3000, 1999], [5000, 3000, 2001], [10000, 0, 0]]) {
      await viem.assertions.revertWithCustomError(
        c.write.proposeSplitRule([WORK, sortShares(accts, bps), P, CARRY, ZERO], { account: label.account }), c, "InvalidShares");
    }
    const a = a1.account.address;
    await viem.assertions.revertWithCustomError(
      c.write.proposeSplitRule([WORK, [{ account: a, bps: 5000 }, { account: a, bps: 5000 }], P, CARRY, ZERO], { account: label.account }), c, "InvalidShares");
    await viem.assertions.revertWithCustomError(
      c.write.proposeSplitRule([WORK, [{ account: outsider.account.address, bps: 10000 }], P, CARRY, ZERO], { account: label.account }), c, "NotRegistered");
  });

  it("Kasus batas: plays 0, plays=maks, plays>maks, periode depan, atomik, tanda tangan, pool", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P);
    await viem.assertions.revertWithCustomError(submit(c, "a", [{ workId: WORK, period: P, playCount: 0n }]), c, "InvalidLine");
    await submit(c, "b", [{ workId: WORK, period: P, playCount: 1_000_000n }]);
    await viem.assertions.revertWithCustomError(submit(c, "c", [{ workId: WORK, period: P + 1, playCount: 1_000_001n }]), c, "ImplausibleCount");
    const future = (await lastPeriod()) + 2;
    await viem.assertions.revertWithCustomError(submit(c, "d", [{ workId: WORK, period: future, playCount: 5n }]), c, "InvalidLine");
    const before = await bal(c);
    await viem.assertions.revertWithCustomError(
      submit(c, "e", [{ workId: WORK, period: P + 2, playCount: 5n }, { workId: WORK, period: P + 3, playCount: 0n }]), c, "InvalidLine");
    assert.deepEqual(await bal(c), before);
    assert.equal((await c.read.usage([await c.read.usageKey([WORK, DSP, P + 2])]))[2], 0);

    const lines: Line[] = [{ workId: WORK, period: P + 4, playCount: 5n }];
    const batchId = id("f");
    const sig = await signBatch(chainId, c.address, batchId, DSP, lines);
    await viem.assertions.revertWithCustomError(
      c.write.submitBatch([{ batchId, dspId: DSP, lines: [{ ...lines[0], playCount: 6n }] }, sig], { account: oracle.account }), c, "BadSignature");

    const c2 = await deploy();
    await activate(c2, [5000, 3000, 2000], P);
    await c2.write.registerDsp([id("POOR"), "x", dspAccount.address, 1n, 1_000_000], { account: admin.account });
    const poorLines: Line[] = [{ workId: WORK, period: P, playCount: 5n }];
    const poorSig = await signBatch(chainId, c2.address, id("g"), id("POOR"), poorLines);
    await viem.assertions.revertWithCustomError(
      c2.write.submitBatch([{ batchId: id("g"), dspId: id("POOR"), lines: poorLines }, poorSig], { account: oracle.account }), c2, "PoolInsufficient");
  });

  it("Kasus batas lain: G=1 residu 1, dua baris karya sama, nilai maksimum tidak wrap", async () => {
    const c = await deploy();
    await activate(c, [3334, 3333, 3333], P);
    await submit(c, "g1", [{ workId: WORK, period: P, playCount: 1n }]);
    assert.deepEqual(await bal(c), [0n, 0n, 0n]);
    assert.equal(await c.read.residualOf([WORK, 1]), 1n);
    await submit(c, "two", [{ workId: WORK, period: P + 1, playCount: 100n }, { workId: WORK, period: P + 2, playCount: 100n }]);
    assert.deepEqual(await bal(c), [67n, 66n, 66n]);

    const MAX64 = 2n ** 64n - 1n;
    const MAX32 = 2 ** 32 - 1;
    await c.write.registerDsp([id("BIG"), "x", dspAccount.address, MAX64, MAX32], { account: admin.account });
    const lines: Line[] = [{ workId: WORK, period: P + 3, playCount: BigInt(MAX32) }];
    const sig = await signBatch(chainId, c.address, id("big"), id("BIG"), lines);
    await viem.assertions.revertWithCustomError(
      c.write.submitBatch([{ batchId: id("big"), dspId: id("BIG"), lines }, sig], { account: oracle.account }), c, "PoolInsufficient");
  });

  it("Tanda tangan untuk kontrak lain, jaringan lain, dan bentuk malleable ditolak", async () => {
    const c1 = await deploy();
    const c2 = await deploy();
    await activate(c2, [5000, 3000, 2000], P);
    const lines: Line[] = [{ workId: WORK, period: P, playCount: 5n }];
    const batchId = id("x");
    const forC1 = await signBatch(chainId, c1.address, batchId, DSP, lines);
    await viem.assertions.revertWithCustomError(
      c2.write.submitBatch([{ batchId, dspId: DSP, lines }, forC1], { account: oracle.account }), c2, "BadSignature");
    const otherChain = await signBatch(chainId + 1, c2.address, batchId, DSP, lines);
    await viem.assertions.revertWithCustomError(
      c2.write.submitBatch([{ batchId, dspId: DSP, lines }, otherChain], { account: oracle.account }), c2, "BadSignature");

    const good = await signBatch(chainId, c2.address, batchId, DSP, lines);
    const n = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
    const r = good.slice(2, 66);
    const sVal = BigInt("0x" + good.slice(66, 130));
    const v = parseInt(good.slice(130, 132), 16);
    const highS = (n - sVal).toString(16).padStart(64, "0");
    const malleable = `0x${r}${highS}${(v === 27 ? 28 : 27).toString(16)}` as Hex;
    await viem.assertions.revertWithCustomError(
      c2.write.submitBatch([{ batchId, dspId: DSP, lines }, malleable], { account: oracle.account }), c2, "BadSignature");
    await c2.write.submitBatch([{ batchId, dspId: DSP, lines }, good], { account: oracle.account });
  });

  it("Peran salah ditolak dan event terbit lengkap", async () => {
    const c = await deploy();
    await activate(c, [5000, 3000, 2000], P);
    await viem.assertions.revertWithCustomError(
      c.write.registerDsp([id("X"), "x", dspAccount.address, 1n, 1], { account: outsider.account }), c, "AccessControlUnauthorizedAccount");
    await viem.assertions.revertWithCustomError(
      c.write.createWork([id("W2"), "", "", ""], { account: a1.account }), c, "Forbidden");
    const lines: Line[] = [{ workId: WORK, period: P, playCount: 10n }];
    const sig = await signBatch(chainId, c.address, id("b"), DSP, lines);
    await viem.assertions.revertWithCustomError(
      c.write.submitBatch([{ batchId: id("b"), dspId: DSP, lines }, sig], { account: label.account }), c, "AccessControlUnauthorizedAccount");
    const hash = await c.write.submitBatch([{ batchId: id("b"), dspId: DSP, lines }, sig], { account: oracle.account });
    const rc = await pub.waitForTransactionReceipt({ hash });
    assert.equal(rc.logs.length, 1 + 3 + 1);
    const ev = await c.getEvents.RoyaltyCredited({ account: getAddress(a1.account.address) }, { fromBlock: 0n });
    assert.equal(ev.length, 1);
    assert.equal(ev[0].args.amount, 5n);
  });

  it("Masukan dan akses yang tidak sah ditolak di setiap method", async () => {
    const c = await deploy();
    const asAdmin = { account: admin.account };
    const asLabel = { account: label.account };
    const rejects = (tx: Promise<unknown>, error: string) => viem.assertions.revertWithCustomError(tx as any, c, error as any);
    const [x1, x2, x3] = [a1, a2, a3].map((w) => w.account.address as Hex);
    const shares = sortShares([x1, x2, x3], [5000, 3000, 2000]);

    await rejects(c.write.registerParticipant([ZERO, ROLE.ARTIST, "x", ""], asAdmin), "InvalidInput");
    await rejects(c.write.registerParticipant([outsider.account.address, 0, "x", ""], asAdmin), "InvalidInput");
    await rejects(c.write.registerParticipant([x1, ROLE.ARTIST, "x", ""], asAdmin), "AlreadyRegistered");
    await rejects(c.write.registerParticipant([outsider.account.address, ROLE.ARTIST, "x", ""], asLabel), "AccessControlUnauthorizedAccount");
    await rejects(c.write.registerDsp([DSP, "x", dspAccount.address, 1n, 1], asAdmin), "AlreadyExists");
    await rejects(c.write.registerDsp([id("D2"), "x", dspAccount.address, 0n, 1], asAdmin), "InvalidInput");
    await rejects(c.write.fundPool([id("D2"), 1n], asAdmin), "UnknownId");
    await rejects(c.write.fundPool([DSP, 0n], asAdmin), "InvalidInput");
    await rejects(c.write.fundPool([DSP, 1n], asLabel), "AccessControlUnauthorizedAccount");
    await rejects(c.write.createWork([WORK, "", "", ""], asLabel), "AlreadyExists");
    await rejects(c.write.createWork([id(""), "", "", ""], asLabel), "InvalidInput");

    const propose = (work: Hex, list: typeof shares, policy: number, residual: Hex, account = label.account) =>
      c.write.proposeSplitRule([work, list, P, policy, residual], { account });
    await rejects(propose(id("W2"), shares, CARRY, ZERO), "UnknownId");
    await rejects(propose(WORK, shares, CARRY, ZERO, a1.account), "Forbidden");
    await rejects(propose(WORK, [], CARRY, ZERO), "InvalidShares");
    await rejects(propose(WORK, shares, CARRY, x1), "InvalidInput");
    await rejects(propose(WORK, shares, DESIGNATED, outsider.account.address), "NotRegistered");

    await rejects(c.write.approveSplitRule([WORK, 1], { account: a1.account }), "RuleNotProposed");
    await propose(WORK, shares, CARRY, ZERO);
    await rejects(c.write.approveSplitRule([WORK, 1], asLabel), "Forbidden");
    await c.write.approveSplitRule([WORK, 1], { account: a1.account });
    await rejects(c.write.approveSplitRule([WORK, 1], { account: a1.account }), "AlreadyApproved");

    const line: Line = { workId: WORK, period: P, playCount: 1n };
    await rejects(submit(c, "belum-aktif", [line]), "NoActiveRule");
    await rejects(submit(c, "kosong", []), "InvalidBatch");
    await rejects(submit(c, "besar", Array.from({ length: 241 }, () => line)), "BatchTooLarge");
    const signature = await signBatch(chainId, c.address, id("b"), id("D2"), [line]);
    await rejects(c.write.submitBatch([{ batchId: id("b"), dspId: id("D2"), lines: [line] }, signature], { account: oracle.account }), "UnknownId");
  });
});
