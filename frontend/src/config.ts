import { defineChain, getAddress, type Address } from "viem";

export const CHAIN_ID = 40350;

export type AppConfig = {
  chainId: number;
  rpcUrl: string;
  contractAddress: Address;
  fromBlock: bigint;
  playbackApiUrl: string;
};

type RuntimeManifest = { chainId?: number; rpcUrl?: string; address?: string };

/**
 * Konfigurasi dibaca saat aplikasi dimulai agar alamat kontrak bisa diganti tanpa build ulang.
 * Urutan prioritas: variabel VITE_* lalu public/deployment.json dari `npm run frontend:sync`.
 */
export async function loadConfig(): Promise<AppConfig> {
  let manifest: RuntimeManifest = {};
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}deployment.json`, { cache: "no-store" });
    if (response.ok) manifest = await response.json();
  } catch {
    // Manifest opsional jika semua nilai tersedia lewat variabel lingkungan.
  }

  const address = import.meta.env.VITE_CONTRACT_ADDRESS || manifest.address;
  if (!address) {
    throw new Error(
      "Alamat kontrak belum diketahui. Jalankan npm run contract:export lalu npm run frontend:sync, "
      + "atau isi VITE_CONTRACT_ADDRESS di frontend/.env.",
    );
  }
  if (manifest.chainId !== undefined && manifest.chainId !== CHAIN_ID) {
    throw new Error(`Manifest deployment memakai chain ID ${manifest.chainId}, sedangkan aplikasi memerlukan ${CHAIN_ID}.`);
  }

  return {
    chainId: CHAIN_ID,
    rpcUrl: import.meta.env.VITE_RPC_URL || manifest.rpcUrl || "http://127.0.0.1:18545",
    contractAddress: getAddress(address),
    fromBlock: BigInt(import.meta.env.VITE_FROM_BLOCK || 0),
    playbackApiUrl: (import.meta.env.VITE_PLAYBACK_API_URL || "").replace(/\/$/, ""),
  };
}

export function besuChain(config: AppConfig) {
  return defineChain({
    id: config.chainId,
    name: "Besu Konsorsium Royalti",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [config.rpcUrl] } },
  });
}
