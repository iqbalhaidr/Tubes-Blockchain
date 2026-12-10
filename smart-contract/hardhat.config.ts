import { createRequire } from "node:module";
import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";
import type { HardhatPlugin } from "hardhat/types/plugins";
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

const openZeppelinDiagnostics: HardhatPlugin = {
  id: "royalty-openzeppelin-diagnostics",
  hookHandlers: {
    solidity: async () => ({
      default: async () => ({
        getCompilationJobErrors(context, job, output, next) {
          // solc 0.8.38 reserves this identifier in a future release. Scope the suppression to the pinned dependency.
          const errors = output.errors?.filter((diagnostic) => !(
            diagnostic.severity === "warning"
            && diagnostic.errorCode === "6335"
            && diagnostic.sourceLocation?.file === "npm/@openzeppelin/contracts@5.6.1/utils/cryptography/ECDSA.sol"
            && diagnostic.message.startsWith('"error" will be promoted to keyword')
          ));
          return next(context, job, { ...output, errors });
        },
      }),
    }),
  },
};

export default defineConfig({
  plugins: [hardhatToolboxViem, openZeppelinDiagnostics],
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
