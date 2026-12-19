import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getAddress, isAddress, type Address } from "viem";
import { useMyRoles } from "../components/Wallet";
import {
  AddressLabel, Badge, Button, Card, Empty, Input, Notice, PageHeader, Stat, Table, Td, TxHash,
} from "../components/ui";
import { decodeId, roleLabels } from "../contract/model";
import { useBalance, useParticipants, useWorks } from "../hooks/useContractData";
import { useBlockTimes, useSettlements } from "../hooks/useSettlements";
import { formatDateTime, formatPeriod, formatUnits } from "../lib/format";

const COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#ef4444"];

/** Dasbor saldo dan riwayat royalti satu akun (F-06). Akun lain dapat diaudit lewat kolom alamat. */
export function RoyaltyPage({ query }: { query: URLSearchParams }) {
  const me = useMyRoles();
  const [input, setInput] = useState(query.get("account") ?? "");
  const [viewed, setViewed] = useState<Address | undefined>(() => {
    const a = query.get("account");
    return a && isAddress(a) ? getAddress(a) : undefined;
  });
  const account = viewed ?? me.address;

  return (
    <>
      <PageHeader
        title="Dasbor Royalti"
        description="Saldo dibaca dari balances(account). Riwayat dibentuk dari event RoyaltyCredited dan dicocokkan dengan UsageSettled untuk jumlah pemutaran serta versi aturan."
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Input
          className="max-w-md font-mono"
          placeholder="Alamat lain untuk diaudit (0x…)"
          value={input}
          onChange={(e) => setInput(e.target.value.trim())}
        />
        <Button variant="secondary" disabled={!isAddress(input)} onClick={() => setViewed(getAddress(input))}>Lihat</Button>
        {viewed && (
          <Button variant="ghost" onClick={() => { setViewed(undefined); setInput(""); }}>Kembali ke akun saya</Button>
        )}
      </div>
      {account ? <Dashboard account={account} /> : (
        <Notice tone="sky">Hubungkan MetaMask di jaringan Besu, atau masukkan alamat untuk melihat saldo dan riwayat royaltinya.</Notice>
      )}
    </>
  );
}

function Dashboard({ account }: { account: Address }) {
  const balance = useBalance(account);
  const participants = useParticipants();
  const works = useWorks();
  const { credits, usageByBatchWork, usageKey, loading, error } = useSettlements();
  const participant = participants.byAddress.get(account.toLowerCase());

  const mine = useMemo(
    () => credits.filter((c) => c.account.toLowerCase() === account.toLowerCase())
      .sort((a, b) => (a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1)),
    [credits, account],
  );
  const total = mine.reduce((s, c) => s + c.amount, 0n);
  const titleOf = (workId: string) => works.byId.get(workId.toLowerCase())?.title ?? decodeId(workId as `0x${string}`);

  const blockTimes = useBlockTimes(mine.slice(-100).map((c) => c.blockNumber));

  const byWork = useMemo(() => {
    const map = new Map<string, { name: string; amount: bigint; plays: bigint }>();
    for (const c of mine) {
      const key = c.workId.toLowerCase();
      const u = usageByBatchWork.get(usageKey(c.batchId, c.workId));
      const row = map.get(key) ?? { name: titleOf(c.workId), amount: 0n, plays: 0n };
      row.amount += c.amount;
      row.plays += u?.playCount ?? 0n;
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => (a.amount < b.amount ? 1 : -1));
  }, [mine, usageByBatchWork, works.byId]);

  const cumulative = useMemo(() => {
    let running = 0n;
    return mine.map((c, i) => {
      running += c.amount;
      return { index: i + 1, label: `#${c.blockNumber}`, saldo: Number(running), kredit: Number(c.amount) };
    });
  }, [mine]);

  const playsTotal = byWork.reduce((s, w) => s + w.plays, 0n);

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">Akun:</span>
          <AddressLabel address={account} />
          {participant ? <Badge tone="indigo">{roleLabels[participant.role]}</Badge> : <Badge>Belum terdaftar</Badge>}
        </div>
      </Card>
      {error && <Notice tone="red">Gagal membaca event dari Besu: {error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Saldo on-chain" value={formatUnits(balance.data)} hint="balances(account) · unit simulasi" />
        <Stat label="Total kredit dari event" value={formatUnits(total)} hint={balance.data !== undefined && balance.data === total ? "Cocok dengan saldo ✓" : "Menyinkronkan…"} />
        <Stat label="Jumlah mutasi" value={formatUnits(mine.length)} hint="event RoyaltyCredited" />
        <Stat label="Pemutaran terkait" value={formatUnits(playsTotal)} hint={`${byWork.length} karya`} />
      </div>

      {mine.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Pertumbuhan saldo" subtitle="Akumulasi kredit per mutasi">
            <div className="h-64">
              <ResponsiveContainer>
                <LineChart data={cumulative} margin={{ left: 8, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => Number(v).toLocaleString("id-ID")} />
                  <Legend />
                  <Line isAnimationActive={false} type="stepAfter" dataKey="saldo" name="Saldo" stroke="#4f46e5" strokeWidth={2} dot={false} />
                  <Line isAnimationActive={false} type="monotone" dataKey="kredit" name="Kredit" stroke="#10b981" strokeWidth={1} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Royalti per karya">
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={byWork.map((w) => ({ name: w.name, royalti: Number(w.amount) }))} margin={{ left: 8, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => Number(v).toLocaleString("id-ID")} />
                  <Bar dataKey="royalti" name="Royalti" isAnimationActive={false}>
                    {byWork.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      <Card title="Riwayat royalti" subtitle="Terbaru di atas. Klik hash untuk melihat log transaksi settlement.">
        {mine.length === 0 ? <Empty>{loading ? "Membaca event…" : "Belum ada royalti yang dikreditkan ke akun ini."}</Empty> : (
          <Table head={["Waktu blok", "Periode pemutaran", "Karya", "Batch / DSP", "Pemutaran", "Bruto baris", "Versi aturan", "Kredit", "Transaksi"]}>
            {[...mine].reverse().map((c) => {
              const u = usageByBatchWork.get(usageKey(c.batchId, c.workId));
              const ts = blockTimes.get(c.blockNumber.toString());
              return (
                <tr key={`${c.transactionHash}-${c.logIndex}`}>
                  <Td className="whitespace-nowrap text-xs">{ts ? formatDateTime(ts) : `#${c.blockNumber}`}</Td>
                  <Td className="whitespace-nowrap text-xs">{formatPeriod(c.period)}</Td>
                  <Td>
                    <span className="font-medium">{titleOf(c.workId)}</span>
                    <span className="block font-mono text-xs text-slate-400">{decodeId(c.workId)}</span>
                  </Td>
                  <Td className="font-mono text-xs">{decodeId(c.batchId)}<br /><span className="text-slate-400">{u ? decodeId(u.dspId) : ""}</span></Td>
                  <Td className="tabular-nums">{u ? formatUnits(u.playCount) : "–"}</Td>
                  <Td className="tabular-nums">{u ? formatUnits(u.gross) : "–"}</Td>
                  <Td>v{c.ruleVersion}</Td>
                  <Td className="font-semibold tabular-nums text-emerald-700">+{formatUnits(c.amount)}</Td>
                  <Td><TxHash hash={c.transactionHash} /></Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
