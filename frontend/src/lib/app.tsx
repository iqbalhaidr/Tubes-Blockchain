import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { createPublicClient, http, type PublicClient } from "viem";
import { createConfig, injected, WagmiProvider } from "wagmi";
import { besuChain, type AppConfig } from "../config";
import { LogStore } from "./logStore";

type AppContextValue = {
  config: AppConfig;
  chain: ReturnType<typeof besuChain>;
  client: PublicClient;
  logs: LogStore;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ config, children }: { config: AppConfig; children: ReactNode }) {
  const value = useMemo(() => {
    const chain = besuChain(config);
    // Pembacaan memakai RPC Besu secara langsung sehingga katalog dan dasbor tetap jalan tanpa wallet.
    const client = createPublicClient({
      chain,
      transport: http(config.rpcUrl, { batch: true }),
      pollingInterval: 1_000,
    }) as PublicClient;
    const logs = new LogStore(client, config.contractAddress, config.fromBlock);
    const wagmi = createConfig({
      chains: [chain],
      // Hanya MetaMask, sesuai spesifikasi. Transaksi ditandatangani di wallet pengguna.
      connectors: [injected({ target: "metaMask" })],
      multiInjectedProviderDiscovery: false,
      transports: { [chain.id]: http(config.rpcUrl) },
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 2_000 } },
    });
    return { app: { config, chain, client, logs }, wagmi, queryClient };
  }, [config]);

  useEffect(() => {
    value.app.logs.start();
    return () => value.app.logs.stop();
  }, [value]);

  return (
    <AppContext.Provider value={value.app}>
      <WagmiProvider config={value.wagmi}>
        <QueryClientProvider client={value.queryClient}>{children}</QueryClientProvider>
      </WagmiProvider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp dipakai di luar AppProviders");
  return value;
}

/** Event kontrak yang sudah dibaca dari Besu, diperbarui setiap beberapa detik. */
export function useChainLogs() {
  const { logs } = useApp();
  return useSyncExternalStore(logs.subscribe, logs.getSnapshot);
}
