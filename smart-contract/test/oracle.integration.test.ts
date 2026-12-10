import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { network } from "hardhat";
import { custom, parseEventLogs, zeroAddress, type Hash, type Hex } from "viem";
import { encodeId, type BatchItem } from "../../oracle/src/batch.ts";
import { createRoyaltyChain, type RoyaltyChain } from "../../oracle/src/chain.ts";
import { createDspClient } from "../../oracle/src/dsp.ts";
import { createOracle } from "../../oracle/src/oracle.ts";
import { openStore, type Store } from "../../oracle/src/store.ts";
import { batchFeed, fixtureApiKey, serve, temporaryQueue } from "../../oracle/test/fixture.ts";
import { demoKeys } from "../network/demo-accounts.mjs";
import { CARRY, ROLE, dspAccount, signBatch, sortShares } from "./lib.ts";

const selectedNetwork = process.env.ORACLE_TEST_NETWORK === "besu" ? "besu" : "local";
const connection = await network.connect({ network: selectedNetwork });
const { viem, provider } = connection;
const client = await viem.getPublicClient({ pollingInterval: 500 });
const [admin, oracleWallet, label, artist] = await viem.getWalletClients();
const dspId = "DSP01";
const workId = "IDA012600001";
const dspKey = encodeId(dspId);
const workKey = encodeId(workId);
const chainId = await client.getChainId();

describe(`oracle dengan kontrak RoyaltyDistribution pada ${selectedNetwork}`, () => {
  const deploy = () => viem.deployContract("RoyaltyDistribution", [admin.account.address, oracleWallet.account.address]);
  let contract: Awaited<ReturnType<typeof deploy>>;
  let period: number;

  function chainFor(privateKey: Hex = demoKeys[1], expectedChainId = chainId) {
    return createRoyaltyChain({
      abi: contract.abi,
      chainId: expectedChainId,
      contractAddress: contract.address,
      privateKey,
      rpcUrl: process.env.BESU_URL ?? "http://127.0.0.1:18545",
      transport: selectedNetwork === "local" ? custom(provider, { retryCount: 0 }) : undefined,
      receiptTimeoutMs: 15_000,
    });
  }

  async function mined(tx: Promise<Hash>) {
    const receipt = await client.waitForTransactionReceipt({ hash: await tx, timeout: 20_000 });
    assert.equal(receipt.status, "success");
    return receipt;
  }

  before(async () => {
    contract = await deploy();
    period = Number((await client.getBlock()).timestamp / 3_600n) - 10;
    const adminAccount = { account: admin.account };
    await mined(contract.write.registerParticipant([label.account.address, ROLE.LABEL, "Label", ""], adminAccount));
    await mined(contract.write.registerParticipant([artist.account.address, ROLE.ARTIST, "Artis", ""], adminAccount));
    await mined(contract.write.registerDsp([dspKey, "DSP Fixture", dspAccount.address, 1n, 10_000], adminAccount));
    await mined(contract.write.fundPool([dspKey, 1_000_000n], adminAccount));
    await mined(contract.write.createWork([workKey, workId, "", "Senja"], { account: label.account }));

    for (const [index, [start, artistBps, labelBps]] of [
      [period, 6_000, 4_000],
      [period + 3, 2_500, 7_500],
    ].entries()) {
      const shares = sortShares([artist.account.address, label.account.address], [artistBps, labelBps]);
      await mined(contract.write.proposeSplitRule([workKey, shares, start, CARRY, zeroAddress], { account: label.account }));
      await mined(contract.write.approveSplitRule([workKey, index + 1], { account: artist.account }));
      await mined(contract.write.approveSplitRule([workKey, index + 1], { account: label.account }));
    }
  });
  after(() => connection.close());

  async function item(batchId: string, start: number, playCount = 100): Promise<BatchItem> {
    // Helper tanda tangan lama memverifikasi bahwa bentuk pesan oracle tetap kompatibel dengan prototipe.
    const signature = await signBatch(chainId, contract.address, encodeId(batchId), dspKey, [
      { workId: workKey, period: start, playCount: BigInt(playCount) },
    ]);
    return { batch: { batchId, dspId, lines: [{ workId, period: start, playCount }] }, signature };
  }

  it("HTTP → antrean → Besu/EVM → saldo dan event yang dipakai frontend", async (t) => {
    const chain = chainFor();
    await chain.check();
    const first = await item("FIRST", period);
    const wrong = await item("TAMPERED", period + 2);
    wrong.batch.lines[0].playCount += 1;
    const requestedCursors: string[] = [];
    const server = await serve(batchFeed([
      first, first,
      { batch: { batchId: "BROKEN" } },
      wrong,
      await item("USAGE-REPLAY", period),
      await item("NEW-RULE", period + 3),
      await item("LATE-OLD-RULE", period + 1),
    ], requestedCursors));
    t.after(server.close);

    const { path, cleanup } = temporaryQueue();
    const store = openStore(path, "e2e");
    t.after(() => { store.close(); cleanup(); });
    const logs: Array<Record<string, unknown>> = [];
    const dsp = createDspClient({
      primaryUrl: server.url, apiKey: fixtureApiKey, pageSize: 3, timeoutMs: 1_000, onError: () => {},
    });
    const service = createOracle({
      dsp, dspId, pageSize: 3, chain, store, log: (event, fields) => logs.push({ event, ...fields }),
    });

    assert.equal(await service.runCycle(), true);
    assert.equal(store.cursor(), "7");
    assert.equal(store.head(), undefined);
    assert.deepEqual(requestedCursors, ["", "3", "6"]);
    assert.equal(await contract.read.balances([artist.account.address]), 145n);
    assert.equal(await contract.read.balances([label.account.address]), 155n);
    const results = logs.filter(({ event }) => event === "batch_result");
    const receipts = results.filter(({ state }) => state === "SETTLED");
    assert.equal(receipts.length, 3);
    assert.ok(logs.some(({ reason }) => reason === "InvalidItem"));
    assert.ok(logs.some(({ reason }) => reason === "BadSignature"));
    assert.ok(logs.some(({ reason }) => reason === "DuplicateBatch"));
    assert.ok(results.some(({ reason }) => reason === "DuplicateUsage"));

    const receipt = await client.getTransactionReceipt({ hash: receipts[0].transactionHash as Hash });
    assert.equal(receipt.status, "success");
    const events = parseEventLogs({ abi: contract.abi, logs: receipt.logs });
    const credit = events.find((event) => event.eventName === "RoyaltyCredited"
      && event.args.account.toLowerCase() === artist.account.address.toLowerCase());
    assert.ok(credit?.eventName === "RoyaltyCredited");
    assert.equal(credit.args.amount, 60n);
    assert.ok(events.some(({ eventName }) => eventName === "BatchSettled"));
    assert.ok(events.some(({ eventName }) => eventName === "UsageSettled"));
    const usageKey = await contract.read.usageKey([workKey, dspKey, period + 1]);
    assert.equal((await contract.read.usage([usageKey]))[2], 1);
  });

  for (const accepted of [false, true]) {
    it(`restart memulihkan transaksi saat RPC gagal ${accepted ? "sesudah" : "sebelum"} node menerima kiriman`, async (t) => {
      const chain = chainFor();
      const start = period + (accepted ? 5 : 4);
      const signedBatch = await item(`RESTART-${start}`, start);
      const cursors: string[] = [];
      const server = await serve(batchFeed([signedBatch], cursors));
      t.after(server.close);

      const { path, cleanup } = temporaryQueue();
      let store: Store | undefined = openStore(path, "restart");
      t.after(() => { store?.close(); cleanup(); });
      const before = await contract.read.balances([artist.account.address]);
      const dsp = createDspClient({
        primaryUrl: server.url, apiKey: fixtureApiKey, pageSize: 10, timeoutMs: 1_000, onError: () => {},
      });

      let originalRaw: Hex | undefined;
      const interrupted = createOracle({
        dsp, dspId, pageSize: 10, store,
        chain: {
          ...chain,
          async send(raw) {
            originalRaw = raw;
            assert.equal(store!.head()?.raw, raw);
            if (accepted) await chain.send(raw);
            throw new Error("Simulasi koneksi RPC putus");
          },
        },
        log: () => {},
      });
      assert.equal(await interrupted.runCycle(), false);
      const sent = store.head();
      assert.ok(sent?.hash);
      assert.equal(sent.state, "SENT");
      assert.equal(store.cursor(), "1");
      store.close();
      store = undefined;

      if (accepted) await mined(Promise.resolve(sent.hash));
      store = openStore(path, "restart");
      let sends = 0;
      let signs = 0;
      const recovered: RoyaltyChain = {
        ...chain,
        async send(raw) {
          sends++;
          assert.equal(raw, originalRaw);
          return chain.send(raw);
        },
        async sign(batch) {
          signs++;
          return chain.sign(batch);
        },
      };
      const service = createOracle({ dsp, dspId, pageSize: 10, store, chain: recovered, log: () => {} });
      assert.equal(await service.runCycle(), true);
      assert.equal(store.head(), undefined);
      assert.equal(await contract.read.balances([artist.account.address]), before + 25n);
      assert.equal(await service.runCycle(), true);
      assert.equal(await contract.read.balances([artist.account.address]), before + 25n);
      assert.equal(signs, 0);
      assert.equal(sends, accepted ? 0 : 1);
      assert.deepEqual(cursors, ["", "1", "1"]);
    });
  }

  it("menolak chain ID dan akun tanpa ORACLE_ROLE saat startup", async () => {
    await assert.rejects(chainFor(demoKeys[1], chainId + 1).check(), /UnexpectedChainId/);
    await assert.rejects(chainFor(demoKeys[2]).check(), /MissingOracleRole/);
  });
});
