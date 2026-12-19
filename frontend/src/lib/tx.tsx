import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  BaseError, UnauthorizedProviderError,
  type ContractFunctionArgs, type ContractFunctionName, type EIP1193Provider, type Hex,
} from "viem";
import { useConnection, useWriteContract } from "wagmi";
import { royaltyAbi } from "../contract/abi";
import { useApp } from "./app";
import { describeError } from "./errors";

export type TxStatus = "simulating" | "signing" | "pending" | "success" | "reverted" | "error";

export type TxEntry = {
  id: number;
  label: string;
  functionName: string;
  status: TxStatus;
  hash?: Hex;
  blockNumber?: bigint;
  gasUsed?: bigint;
  error?: string;
  createdAt: Date;
};

type WriteName = ContractFunctionName<typeof royaltyAbi, "nonpayable">;
type WriteArgs<N extends WriteName> = ContractFunctionArgs<typeof royaltyAbi, "nonpayable", N>;

type TxContextValue = {
  entries: TxEntry[];
  send: <N extends WriteName>(label: string, functionName: N, args: WriteArgs<N>) => Promise<TxEntry>;
  clear: () => void;
};

const TxContext = createContext<TxContextValue | null>(null);
let nextId = 1;

export function TxProvider({ children }: { children: ReactNode }) {
  const { client, config, logs, chain } = useApp();
  const { address, chainId, connector } = useConnection();
  const { mutateAsync: writeContract } = useWriteContract();
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState<TxEntry[]>([]);

  const update = useCallback((id: number, patch: Partial<TxEntry>) => {
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);

  const send = useCallback(async <N extends WriteName>(label: string, functionName: N, args: WriteArgs<N>) => {
    const entry: TxEntry = { id: nextId++, label, functionName, status: "simulating", createdAt: new Date() };
    setEntries((list) => [entry, ...list].slice(0, 30));
    let current = entry;
    const set = (patch: Partial<TxEntry>) => {
      current = { ...current, ...patch };
      update(entry.id, patch);
    };

    try {
      if (!address) throw new Error("Hubungkan MetaMask terlebih dahulu.");
      if (chainId !== config.chainId) throw new Error(`MetaMask belum berada di jaringan Besu (chain ID ${config.chainId}).`);
      const request = {
        address: config.contractAddress,
        abi: royaltyAbi,
        functionName,
        args,
        account: address,
      } as never;
      // Simulasi lewat eth_call agar alasan penolakan kontrak terbaca sebelum meminta tanda tangan.
      await client.simulateContract(request);
      const gas = await client.estimateContractGas(request);
      set({ status: "signing" });
      const submit = () => writeContract({
        ...(request as object),
        chainId: chain.id,
        gas: (gas * 12n) / 10n,
      } as never);
      const hash = await submit().catch(async (error: unknown) => {
        // MetaMask memberi izin akun per jaringan. Jaringan Besu yang baru ditambahkan lewat aplikasi belum
        // mendapat izin itu (error 4100), jadi minta izin akun sekali lagi lalu ulangi transaksinya.
        const unauthorized = error instanceof BaseError && error.walk((e) => e instanceof UnauthorizedProviderError);
        if (!unauthorized || !connector) throw error;
        const provider = await connector.getProvider() as EIP1193Provider;
        await provider.request({ method: "wallet_requestPermissions", params: [{ eth_accounts: {} }] });
        return submit();
      });
      set({ status: "pending", hash });
      const receipt = await client.waitForTransactionReceipt({ hash, pollingInterval: 1_000 });
      set({
        status: receipt.status === "success" ? "success" : "reverted",
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed,
        error: receipt.status === "success" ? undefined : "Transaksi masuk blok tetapi gagal (reverted).",
      });
      await logs.refresh();
      await queryClient.invalidateQueries();
    } catch (error) {
      set({ status: "error", error: describeError(error) });
    }
    return current;
  }, [address, chainId, connector, config, client, chain.id, writeContract, logs, queryClient, update]);

  const value = useMemo(() => ({ entries, send, clear: () => setEntries([]) }), [entries, send]);
  return <TxContext.Provider value={value}>{children}</TxContext.Provider>;
}

export function useTx() {
  const value = useContext(TxContext);
  if (!value) throw new Error("useTx dipakai di luar TxProvider");
  return value;
}

/** Status transaksi terakhir dari satu formulir. */
export function useTxAction() {
  const { send, entries } = useTx();
  const [id, setId] = useState<number>();
  const entry = entries.find((e) => e.id === id);
  const run = useCallback(async <N extends WriteName>(label: string, functionName: N, args: WriteArgs<N>) => {
    const p = send(label, functionName, args);
    // send membuat entri secara sinkron sebelum await pertama, jadi id-nya adalah nextId - 1.
    setId(nextId - 1);
    return p;
  }, [send]);
  const busy = entry ? ["simulating", "signing", "pending"].includes(entry.status) : false;
  return { run, entry, busy };
}
