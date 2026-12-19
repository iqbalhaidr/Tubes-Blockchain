import { Fragment, useMemo, useState } from "react";
import { AddressLabel, Badge, Button, Card, Empty, Notice, PageHeader, Stat, Table, Td, TxHash } from "../components/ui";
import { decodeId } from "../contract/model";
import { useWorks } from "../hooks/useContractData";
import { useBlockTimes, useSettlements } from "../hooks/useSettlements";
import { useChainLogs } from "../lib/app";
import { formatDateTime, formatPeriod, formatUnits, shortHex } from "../lib/format";

/** Jejak audit settlement yang dikirim oracle: BatchSettled → UsageSettled → RoyaltyCredited. */
export function AuditPage() {
  const { batches, usage, credits, loading, error, syncedBlock } = useSettlements();
  const { events } = useChainLogs();
  const works = useWorks();
  const [open, setOpen] = useState<string>();
  const blockTimes = useBlockTimes(batches.slice(-100).map((b) => b.blockNumber));
  const totals = useMemo(() => ({
    plays: batches.reduce((s, b) => s + b.totalPlays, 0n),
    gross: batches.reduce((s, b) => s + b.totalGross, 0n),
  }), [batches]);

  return (
    <>
      <PageHeader
        title="Audit Settlement"
        description="Seluruh anggota konsorsium dapat menelusuri batch yang dikirim oracle, baris pemakaian per karya dan periode, serta pembagian royalti yang dihasilkan kontrak."
      />
      {error && <div className="mb-4"><Notice tone="red">Gagal membaca event dari Besu: {error}</Notice></div>}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Batch diselesaikan" value={formatUnits(batches.length)} />
        <Stat label="Total pemutaran" value={formatUnits(totals.plays)} />
        <Stat label="Total bruto dibagikan" value={formatUnits(totals.gross)} hint="unit simulasi" />
        <Stat label="Event dibaca" value={formatUnits(events.length)} hint={`hingga blok #${syncedBlock?.toString() ?? "…"}`} />
      </div>
      <Card title="Batch dari oracle" subtitle="Event BatchSettled. Buka baris untuk melihat UsageSettled dan RoyaltyCredited di batch tersebut.">
        {batches.length === 0 ? <Empty>{loading ? "Membaca event…" : "Belum ada batch yang diselesaikan oracle."}</Empty> : (
          <Table head={["Waktu blok", "Batch", "DSP", "Baris", "Pemutaran", "Bruto", "Digest EIP-712", "Transaksi", ""]}>
            {[...batches].reverse().map((b) => {
              const key = b.batchId.toLowerCase();
              const ts = blockTimes.get(b.blockNumber.toString());
              const lines = usage.filter((u) => u.batchId.toLowerCase() === key);
              const batchCredits = credits.filter((c) => c.batchId.toLowerCase() === key);
              return (
                <Fragment key={b.batchId}>
                  <tr>
                    <Td className="whitespace-nowrap text-xs">{ts ? formatDateTime(ts) : `#${b.blockNumber}`}</Td>
                    <Td className="font-mono text-xs">{decodeId(b.batchId)}</Td>
                    <Td className="font-mono text-xs">{decodeId(b.dspId)}</Td>
                    <Td>{b.lineCount}</Td>
                    <Td className="tabular-nums">{formatUnits(b.totalPlays)}</Td>
                    <Td className="tabular-nums">{formatUnits(b.totalGross)}</Td>
                    <Td className="font-mono text-xs" >{shortHex(b.digest, 8, 6)}</Td>
                    <Td><TxHash hash={b.transactionHash} /></Td>
                    <Td>
                      <Button variant="ghost" onClick={() => setOpen(open === key ? undefined : key)}>
                        {open === key ? "Tutup" : "Rincian"}
                      </Button>
                    </Td>
                  </tr>
                  {open === key && (
                    <tr>
                      <td colSpan={9} className="bg-slate-50 px-3 py-3">
                        <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Baris pemakaian</p>
                        <Table head={["Karya", "Periode", "Pemutaran", "Bruto", "Versi aturan"]}>
                          {lines.map((u) => (
                            <tr key={u.logIndex}>
                              <Td>{works.byId.get(u.workId.toLowerCase())?.title ?? ""} <span className="font-mono text-xs text-slate-500">{decodeId(u.workId)}</span></Td>
                              <Td className="text-xs">{formatPeriod(u.period)}</Td>
                              <Td>{formatUnits(u.playCount)}</Td>
                              <Td>{formatUnits(u.gross)}</Td>
                              <Td><Badge>v{u.ruleVersion}</Badge></Td>
                            </tr>
                          ))}
                        </Table>
                        <p className="mb-1 mt-3 text-xs font-semibold uppercase text-slate-500">Kredit royalti</p>
                        <Table head={["Penerima", "Karya", "Jumlah"]}>
                          {batchCredits.map((c) => (
                            <tr key={c.logIndex}>
                              <Td><AddressLabel address={c.account} showRole /></Td>
                              <Td className="font-mono text-xs">{decodeId(c.workId)}</Td>
                              <Td className="font-semibold text-emerald-700">+{formatUnits(c.amount)}</Td>
                            </tr>
                          ))}
                        </Table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </Table>
        )}
      </Card>
    </>
  );
}
