import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, getAddress, http, zeroAddress } from "viem";

const chainId = 40350;
const rpcUrl = process.env.BESU_URL ?? "http://127.0.0.1:18545";
const deploymentId = process.argv[2] ?? `chain-${chainId}`;
if (!/^[a-zA-Z0-9_-]+$/.test(deploymentId)) throw new Error("Deployment ID tidak valid");

const artifact = JSON.parse(readFileSync(new URL(
  "../artifacts/contracts/RoyaltyDistribution.sol/RoyaltyDistribution.json", import.meta.url,
), "utf8"));
const addresses = JSON.parse(readFileSync(new URL(
  `../ignition/deployments/${deploymentId}/deployed_addresses.json`, import.meta.url,
), "utf8"));
const address = getAddress(addresses["Royalty#RoyaltyDistribution"]);

const client = createPublicClient({ transport: http(rpcUrl, { retryCount: 0 }) });
if (await client.getChainId() !== chainId) throw new Error("Chain ID Besu tidak sesuai");
if (address === zeroAddress || !await client.getCode({ address })) {
  throw new Error("Kontrak dari deployment Ignition tidak ditemukan di RPC");
}

// RPC bisa mengandung kredensial. Ekspor URL publik hanya jika diminta, atau pakai alamat demo lokal.
const frontendRpc = process.env.FRONTEND_RPC_URL ?? (process.env.BESU_URL ? undefined : rpcUrl);
if (frontendRpc) {
  const url = new URL(frontendRpc);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("FRONTEND_RPC_URL harus berupa URL HTTP(S) tanpa kredensial, query, atau fragment");
  }
}
const configuration = { chainId, rpcUrl: frontendRpc, address, abi: artifact.abi };
writeFileSync(new URL("../deployment.local.json", import.meta.url), JSON.stringify(configuration, null, 2) + "\n");
console.log(`Deployment ${address} tersedia di smart-contract/deployment.local.json.`);
