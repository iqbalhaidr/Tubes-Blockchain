import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";
import { keccak256, stringToHex } from "viem";

// Kunci buang-pakai khusus uji kelayakan lokal. Dipakai juga pada alloc genesis.
export const demoKeys = Array.from({ length: 12 }, (_, i) =>
  keccak256(stringToHex(`royalty-feasibility-${i}`)),
);

export default defineConfig({
  plugins: [hardhatToolboxViem],
  solidity: {
    // Ignition memakai profil "production" secara bawaan, jadi pengaturannya harus sama dengan profil tes.
    profiles: {
      default: {
        version: "0.8.38",
        settings: { evmVersion: "cancun", viaIR: true, optimizer: { enabled: true, runs: 200 } },
      },
      production: {
        version: "0.8.38",
        settings: { evmVersion: "cancun", viaIR: true, optimizer: { enabled: true, runs: 200 } },
      },
    },
  },
  // QBFT final saat transaksi masuk blok, jadi satu konfirmasi sudah cukup.
  ignition: { requiredConfirmations: 1 },
  networks: {
    local: {
      type: "edr-simulated",
      chainType: "l1",
      hardfork: "cancun",
      blockGasLimit: 100_000_000n,
    },
    besu: {
      type: "http",
      chainType: "l1",
      url: process.env.BESU_URL ?? "http://127.0.0.1:18545",
      chainId: 40350,
      accounts: demoKeys,
    },
  },
});
