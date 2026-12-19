import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { getAddress, keccak256, toHex, type Address, type Hex } from "viem";
import { royaltyAbi } from "../contract/abi";
import {
  DEFAULT_ADMIN_ROLE,
  decodeId,
  type Dsp,
  type Participant,
  type SplitRule,
  type Work,
} from "../contract/model";
import { useApp, useChainLogs } from "../lib/app";

/**
 * Kunci query memuat versi event agar data dibaca ulang setelah transaksi. Selama dibaca ulang,
 * data lama untuk subjek yang sama (key[1]) tetap ditampilkan supaya formulir tidak hilang sesaat.
 */
const keepSameSubject = <T,>(previous: T | undefined, prevQuery?: { queryKey: readonly unknown[] }, subject?: unknown) =>
  prevQuery && prevQuery.queryKey[1] === subject ? previous : undefined;

export const ORACLE_ROLE = keccak256(toHex("ORACLE_ROLE"));

function useReader() {
  const { client, config } = useApp();
  const address = config.contractAddress;
  return useMemo(() => ({
    participant: async (account: Address): Promise<Participant> => {
      const [role, registeredAt, displayName, externalId] = await client.readContract({
        address, abi: royaltyAbi, functionName: "participants", args: [account],
      });
      return { role, registeredAt, displayName, externalId };
    },
    hasRole: (role: Hex, account: Address) =>
      client.readContract({ address, abi: royaltyAbi, functionName: "hasRole", args: [role, account] }),
    balance: (account: Address) =>
      client.readContract({ address, abi: royaltyAbi, functionName: "balances", args: [account] }),
    dsp: async (dspId: Hex): Promise<Dsp> => {
      const [signer, ratePerPlay, maxPlaysPerLine, deposited, remaining, name] = await client.readContract({
        address, abi: royaltyAbi, functionName: "dsps", args: [dspId],
      });
      return { signer, ratePerPlay, maxPlaysPerLine, deposited, remaining, name };
    },
    work: async (workId: Hex): Promise<Work> => {
      const [registrant, latestVersion, maxSettledPeriod, isrc, iswc, title] = await client.readContract({
        address, abi: royaltyAbi, functionName: "works", args: [workId],
      });
      return { registrant, latestVersion, maxSettledPeriod, isrc, iswc, title };
    },
    rule: async (workId: Hex, version: number): Promise<SplitRule> => {
      const [effectiveFrom, status, policy, residualAccount, approvalCount, cumGross, shares] =
        await client.readContract({
          address, abi: royaltyAbi, functionName: "getSplitRule", args: [workId, version],
        });
      return { version, effectiveFrom, status, policy, residualAccount, approvalCount, cumGross, shares };
    },
    approved: (workId: Hex, version: number, account: Address) =>
      client.readContract({ address, abi: royaltyAbi, functionName: "approvals", args: [workId, version, account] }),
    residual: (workId: Hex, version: number) =>
      client.readContract({ address, abi: royaltyAbi, functionName: "residualOf", args: [workId, version] }),
  }), [client, address]);
}

/** Peran on-chain dari akun yang sedang terhubung (atau akun lain). */
export function useAccountRoles(account: Address | undefined) {
  const reader = useReader();
  const { version } = useChainLogs();
  return useQuery({
    queryKey: ["roles", account, version],
    placeholderData: (prev, prevQuery) => keepSameSubject(prev, prevQuery, account),
    enabled: Boolean(account),
    queryFn: async () => {
      const [participant, isAdmin, isOracle] = await Promise.all([
        reader.participant(account!),
        reader.hasRole(DEFAULT_ADMIN_ROLE, account!),
        reader.hasRole(ORACLE_ROLE, account!),
      ]);
      return { participant, isAdmin, isOracle };
    },
  });
}

export type ParticipantEntry = Participant & { account: Address };

/** Semua partisipan dari event ParticipantRegistered. */
export function useParticipants() {
  const reader = useReader();
  const { events, version } = useChainLogs();
  const accounts = useMemo(() => {
    const seen = new Set<Address>();
    for (const e of events) if (e.eventName === "ParticipantRegistered") seen.add(getAddress(e.args.account as Address));
    return [...seen];
  }, [events]);
  const query = useQuery({
    queryKey: ["participants", accounts.length, version],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const list = await Promise.all(accounts.map(async (account) => ({ account, ...(await reader.participant(account)) })));
      return list;
    },
  });
  const byAddress = useMemo(() => {
    const map = new Map<string, ParticipantEntry>();
    for (const p of query.data ?? []) map.set(p.account.toLowerCase(), p);
    return map;
  }, [query.data]);
  return { ...query, list: query.data ?? [], byAddress };
}

export type DspEntry = Dsp & { dspId: Hex; label: string };

export function useDsps() {
  const reader = useReader();
  const { events, version } = useChainLogs();
  const ids = useMemo(() => {
    const seen = new Set<Hex>();
    for (const e of events) if (e.eventName === "DspRegistered") seen.add(e.args.dspId as Hex);
    return [...seen];
  }, [events]);
  const query = useQuery({
    queryKey: ["dsps", ids.length, version],
    placeholderData: (prev) => prev,
    queryFn: () => Promise.all(ids.map(async (dspId) => ({ dspId, label: decodeId(dspId), ...(await reader.dsp(dspId)) }))),
  });
  return { ...query, list: query.data ?? [] };
}

export type WorkEntry = Work & {
  workId: Hex;
  label: string;
  rules: SplitRule[];
  /** Persetujuan akun terhubung per versi aturan. */
  myApprovals: Record<number, boolean>;
  /** Residu carry-forward per versi aturan. */
  residuals: Record<number, bigint>;
};

/** Semua karya (dari WorkCreated) beserta seluruh versi aturan bagi hasilnya. */
export function useWorks(account?: Address) {
  const reader = useReader();
  const { events, version } = useChainLogs();
  const ids = useMemo(() => {
    const seen = new Set<Hex>();
    for (const e of events) if (e.eventName === "WorkCreated") seen.add(e.args.workId as Hex);
    return [...seen];
  }, [events]);
  const query = useQuery({
    queryKey: ["works", ids.length, version, account],
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[3] === account ? prev : undefined),
    queryFn: () => Promise.all(ids.map(async (workId): Promise<WorkEntry> => {
      const work = await reader.work(workId);
      const versions = Array.from({ length: work.latestVersion }, (_, i) => i + 1);
      const rules = await Promise.all(versions.map((v) => reader.rule(workId, v)));
      const myApprovals: Record<number, boolean> = {};
      const residuals: Record<number, bigint> = {};
      await Promise.all(rules.map(async (rule) => {
        residuals[rule.version] = await reader.residual(workId, rule.version);
        if (account && rule.shares.some((s) => s.account.toLowerCase() === account.toLowerCase())) {
          myApprovals[rule.version] = await reader.approved(workId, rule.version, account);
        }
      }));
      return { workId, label: decodeId(workId), ...work, rules, myApprovals, residuals };
    })),
  });
  const byId = useMemo(() => {
    const map = new Map<string, WorkEntry>();
    for (const w of query.data ?? []) map.set(w.workId.toLowerCase(), w);
    return map;
  }, [query.data]);
  return { ...query, list: query.data ?? [], byId };
}

export function useBalance(account: Address | undefined) {
  const reader = useReader();
  const { version } = useChainLogs();
  return useQuery({
    queryKey: ["balance", account, version],
    placeholderData: (prev, prevQuery) => keepSameSubject(prev, prevQuery, account),
    enabled: Boolean(account),
    queryFn: () => reader.balance(account!),
  });
}
