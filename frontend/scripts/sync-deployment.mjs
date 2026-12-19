// Menyalin manifest deployment kontrak ke frontend dan menyelaraskan ABI bertipe.
//
//   node scripts/sync-deployment.mjs [path/manifest.json]
//
// Sumber bawaan adalah smart-contract/deployment.local.json hasil `npm run contract:export`.
// Hasilnya:
//   - public/deployment.json   chainId, rpcUrl, dan alamat kontrak yang dibaca aplikasi saat start
//   - src/contract/abi.ts      ABI `as const` agar pemanggilan kontrak bertipe (ditulis ulang bila berbeda)
// Jika manifest belum ada, ABI tetap disinkronkan dari artifact Hardhat (`npm run contract:build`).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../../", import.meta.url);
const manifestPath = process.argv[2]
  ? pathToFileURL(resolve(process.argv[2]))
  : new URL("smart-contract/deployment.local.json", root);
const artifactPath = new URL(
  "smart-contract/artifacts/contracts/RoyaltyDistribution.sol/RoyaltyDistribution.json", root,
);
const publicPath = new URL("../public/deployment.json", import.meta.url);
const abiPath = new URL("../src/contract/abi.ts", import.meta.url);

let abi;
if (existsSync(manifestPath)) {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (manifest.chainId !== 40350) throw new Error(`Chain ID manifest ${manifest.chainId}, seharusnya 40350`);
  if (!/^0x[0-9a-fA-F]{40}$/.test(manifest.address ?? "")) throw new Error("Alamat kontrak pada manifest tidak valid");
  if (!Array.isArray(manifest.abi) || manifest.abi.length === 0) throw new Error("Manifest tidak memuat ABI");
  abi = manifest.abi;
  const runtime = { chainId: manifest.chainId, address: manifest.address };
  if (manifest.rpcUrl) runtime.rpcUrl = manifest.rpcUrl;
  mkdirSync(new URL(".", publicPath), { recursive: true });
  writeFileSync(publicPath, JSON.stringify(runtime, null, 2) + "\n");
  console.log(`Kontrak ${manifest.address} ditulis ke frontend/public/deployment.json.`);
} else if (existsSync(artifactPath)) {
  abi = JSON.parse(readFileSync(artifactPath, "utf8")).abi;
  console.warn(`Manifest ${fileURLToPath(manifestPath)} belum ada. Jalankan npm run contract:export setelah deploy.`);
  console.warn("Hanya ABI yang disinkronkan dari artifact Hardhat.");
} else {
  console.error("Manifest dan artifact kontrak belum ada. Jalankan npm run contract:build lalu deploy dan export.");
  process.exit(1);
}

const source = [
  "// Dibuat oleh scripts/sync-deployment.mjs dari ABI RoyaltyDistribution. Jangan diubah manual.",
  `export const royaltyAbi = ${JSON.stringify(abi, null, 2)} as const;`,
  "",
].join("\n");
const current = existsSync(abiPath) ? readFileSync(abiPath, "utf8") : "";
if (current.replaceAll("\r\n", "\n") !== source) {
  writeFileSync(abiPath, source);
  console.log("ABI frontend diperbarui: src/contract/abi.ts.");
} else {
  console.log("ABI frontend sudah sesuai dengan kontrak.");
}
