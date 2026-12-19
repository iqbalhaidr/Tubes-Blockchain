import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { roleLabels } from "../contract/model";
import { useAccountRoles } from "../hooks/useContractData";
import { useApp, useChainLogs } from "../lib/app";
import { describeError } from "../lib/errors";
import { shortHex } from "../lib/format";
import { Badge, Button, CopyButton, Notice, Spinner } from "./ui";

/** Status RPC Besu: chain ID, keberadaan kontrak, dan blok terakhir. */
export function useNetworkHealth() {
  const { client, config } = useApp();
  return useQuery({
    queryKey: ["network-health", config.rpcUrl, config.contractAddress],
    refetchInterval: 10_000,
    retry: 0,
    queryFn: async () => {
      const [chainId, code] = await Promise.all([
        client.getChainId(),
        client.getCode({ address: config.contractAddress }),
      ]);
      return { chainId, hasContract: Boolean(code && code !== "0x") };
    },
  });
}

export function NetworkIndicator() {
  const { config } = useApp();
  const health = useNetworkHealth();
  const { syncedBlock } = useChainLogs();
  let tone: "green" | "amber" | "red" = "green";
  let text = `Besu · blok #${syncedBlock?.toString() ?? "…"}`;
  if (health.isError) {
    tone = "red";
    text = "RPC Besu tidak terjangkau";
  } else if (health.data && health.data.chainId !== config.chainId) {
    tone = "red";
    text = `Chain ID RPC ${health.data.chainId} ≠ ${config.chainId}`;
  } else if (health.data && !health.data.hasContract) {
    tone = "red";
    text = "Kontrak tidak ditemukan di RPC";
  } else if (!health.data) {
    tone = "amber";
    text = "Menghubungi RPC…";
  }
  const dot = { green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-rose-500" }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600" title={`${config.rpcUrl} · kontrak ${config.contractAddress}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {text}
    </span>
  );
}

export function WalletButton() {
  const { address, status, chainId } = useConnection();
  const connectors = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const { config } = useApp();
  const roles = useAccountRoles(address);

  if (status === "connected" && address) {
    const role = roles.data?.participant.role ?? 0;
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {chainId === config.chainId && roles.data && (
          <>
            {roles.data.isAdmin && <Badge tone="amber">Admin</Badge>}
            {roles.data.isOracle && <Badge tone="sky">Oracle</Badge>}
            <Badge tone={role ? "indigo" : "slate"}>{roleLabels[role]}</Badge>
          </>
        )}
        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-xs text-slate-700">
          {roles.data?.participant.displayName && (
            <span className="font-sans font-medium">{roles.data.participant.displayName} ·</span>
          )}
          {shortHex(address)}
          <CopyButton value={address} />
        </span>
        <Button variant="secondary" onClick={() => disconnect.mutate({})}>Putuskan</Button>
      </div>
    );
  }

  const metaMask = connectors[0];
  const hasProvider = typeof window !== "undefined" && "ethereum" in window;
  if (!hasProvider) {
    return (
      <a className="text-sm font-medium text-indigo-700 hover:underline" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
        Pasang MetaMask
      </a>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={() => connect.mutate({ connector: metaMask, chainId: config.chainId })} disabled={status === "connecting" || connect.isPending}>
        {(status === "connecting" || connect.isPending) && <Spinner />}
        Hubungkan MetaMask
      </Button>
      {connect.error && <span className="max-w-xs text-right text-xs text-rose-700">{describeError(connect.error)}</span>}
    </div>
  );
}

/** Peringatan jika MetaMask tidak berada di jaringan Besu, dengan tombol tambah/ganti jaringan. */
export function NetworkGuard() {
  const { status, chainId } = useConnection();
  const { config } = useApp();
  const switchChain = useSwitchChain();
  if (status !== "connected" || chainId === config.chainId) return null;
  return (
    <Notice tone="amber">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>
          MetaMask terhubung ke chain ID <b>{chainId}</b>. Aplikasi ini memerlukan jaringan privat Besu
          (chain ID <b>{config.chainId}</b>, RPC <code>{config.rpcUrl}</code>).
        </span>
        <Button onClick={() => switchChain.mutate({ chainId: config.chainId })} disabled={switchChain.isPending}>
          {switchChain.isPending && <Spinner />}
          Tambah / ganti ke jaringan Besu
        </Button>
      </div>
      {switchChain.error && <p className="mt-1 text-xs">{describeError(switchChain.error)}</p>}
    </Notice>
  );
}

/** Ringkasan peran akun terhubung; dipakai halaman yang butuh peran tertentu. */
export function useMyRoles() {
  const { address, chainId, status } = useConnection();
  const { config } = useApp();
  const onChain = status === "connected" && chainId === config.chainId;
  const roles = useAccountRoles(onChain ? address : undefined);
  return {
    address: onChain ? address : undefined,
    connected: status === "connected",
    onChain,
    loading: roles.isLoading,
    role: roles.data?.participant.role ?? 0,
    participant: roles.data?.participant,
    isAdmin: roles.data?.isAdmin ?? false,
    isOracle: roles.data?.isOracle ?? false,
  };
}

export function RequireWallet({ children, need }: { children: ReactNode; need?: string }) {
  const me = useMyRoles();
  if (!me.connected) return <Notice tone="sky">Hubungkan MetaMask untuk {need ?? "melakukan transaksi"}.</Notice>;
  if (!me.onChain) return <Notice tone="amber">Ganti jaringan MetaMask ke Besu terlebih dahulu.</Notice>;
  return <>{children}</>;
}
