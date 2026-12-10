import { keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

// Kunci tetap dari prototipe. Hanya untuk chain lokal yang dapat dibuang.
export const demoKeys = Array.from({ length: 12 }, (_, index) =>
  keccak256(stringToHex(`royalty-feasibility-${index}`)),
);
export const demoAccounts = demoKeys.map((key) => privateKeyToAccount(key).address);

if (import.meta.main) {
  const index = Number(process.argv[2]);
  if (!Number.isInteger(index) || !demoAccounts[index]) {
    console.error("Gunakan node smart-contract/network/demo-accounts.mjs <indeks 0–11> [--key]");
    process.exitCode = 1;
  } else {
    console.log(process.argv.includes("--key") ? demoKeys[index] : demoAccounts[index]);
  }
}
