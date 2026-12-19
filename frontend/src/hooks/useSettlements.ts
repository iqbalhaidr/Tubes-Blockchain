import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Address, Hex } from "viem";
import { useApp, useChainLogs } from "../lib/app";

type Located = { transactionHash: Hex; blockNumber: bigint; logIndex: number };

export type BatchRow = Located & {
  batchId: Hex; dspId: Hex; digest: Hex; lineCount: number; totalPlays: bigint; totalGross: bigint;
};
export type UsageRow = Located & {
  batchId: Hex; workId: Hex; dspId: Hex; period: number; playCount: bigint; gross: bigint; ruleVersion: number;
};
export type CreditRow = Located & {
  account: Address; workId: Hex; batchId: Hex; period: number; ruleVersion: number; amount: bigint;
};

/** Data settlement dari event BatchSettled, UsageSettled, dan RoyaltyCredited. */
export function useSettlements() {
  const { events, loading, error, syncedBlock } = useChainLogs();
  return useMemo(() => {
    const batches: BatchRow[] = [];
    const usage: UsageRow[] = [];
    const credits: CreditRow[] = [];
    for (const e of events) {
      const loc = { transactionHash: e.transactionHash, blockNumber: e.blockNumber, logIndex: e.logIndex };
      const a = e.args;
      if (e.eventName === "BatchSettled") {
        batches.push({
          ...loc, batchId: a.batchId as Hex, dspId: a.dspId as Hex, digest: a.digest as Hex,
          lineCount: Number(a.lineCount), totalPlays: a.totalPlays as bigint, totalGross: a.totalGross as bigint,
        });
      } else if (e.eventName === "UsageSettled") {
        usage.push({
          ...loc, batchId: a.batchId as Hex, workId: a.workId as Hex, dspId: a.dspId as Hex,
          period: Number(a.period), playCount: a.playCount as bigint, gross: a.gross as bigint,
          ruleVersion: Number(a.ruleVersion),
        });
      } else if (e.eventName === "RoyaltyCredited") {
        credits.push({
          ...loc, account: a.account as Address, workId: a.workId as Hex, batchId: a.batchId as Hex,
          period: Number(a.period), ruleVersion: Number(a.ruleVersion), amount: a.amount as bigint,
        });
      }
    }
    const usageKey = (batchId: Hex, workId: Hex) => `${batchId}:${workId}`.toLowerCase();
    const usageByBatchWork = new Map(usage.map((u) => [usageKey(u.batchId, u.workId), u]));
    return { batches, usage, credits, usageByBatchWork, usageKey, loading, error, syncedBlock };
  }, [events, loading, error, syncedBlock]);
}

/** Timestamp blok (detik) untuk daftar nomor blok; di-cache per blok oleh TanStack Query. */
export function useBlockTimes(blocks: readonly bigint[]) {
  const { client } = useApp();
  const unique = useMemo(() => [...new Set(blocks.map(String))].sort(), [blocks]);
  const query = useQuery({
    queryKey: ["block-times", unique.join(",")],
    enabled: unique.length > 0,
    staleTime: Infinity,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const entries = await Promise.all(unique.map(async (n) => {
        const block = await client.getBlock({ blockNumber: BigInt(n) });
        return [n, block.timestamp] as const;
      }));
      return new Map(entries);
    },
  });
  return query.data ?? new Map<string, bigint>();
}
