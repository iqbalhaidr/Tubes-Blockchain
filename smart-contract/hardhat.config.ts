import { createRequire } from "node:module";
import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";
import { demoKeys } from "./network/demo-accounts.mjs";

const require = createRequire(import.meta.url);
const compiler = {
  version: "0.8.38",
  path: require.resolve("solc/soljson.js"),
  settings: { evmVersion: "cancun", viaIR: true, optimizer: { enabled: true, runs: 200 } },
};
const besuUrl = process.env.BESU_URL ?? "http://127.0.0.1:18545";
const localBesu = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(besuUrl).hostname);
const deployer = process.env.BESU_DEPLOYER_KEY;

export default defineConfig({
  plugins: [hardhatToolboxViem],
  solidity: {
    // Ignition memakai profil "production" secara bawaan, jadi pengaturannya harus sama dengan profil tes.
    profiles: { default: compiler, production: compiler },
  },
  // QBFT final saat transaksi masuk blok, jadi satu konfirmasi sudah cukup.
  ignition: { requiredConfirmations: 1 },
  networks: {
    local: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 40350,
      hardfork: "cancun",
      blockGasLimit: 100_000_000n,
      accounts: demoKeys.map((privateKey) => ({ privateKey, balance: 1_000_000n * 10n ** 18n })),
    },
    besu: {
      type: "http",
      chainType: "l1",
      url: besuUrl,
      chainId: 40350,
      accounts: deployer ? [deployer] : localBesu ? demoKeys : [],
    },
  },
});
