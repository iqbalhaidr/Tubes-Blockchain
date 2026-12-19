import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Address, Hex } from "viem";
import { RequireWallet, useMyRoles } from "../components/Wallet";
import {
  AddressLabel, Badge, Button, Card, Empty, Field, Input, Notice, PageHeader, Select, Table, Td, TxStatusView,
} from "../components/ui";
import {
  BPS_TOTAL, currentPeriod, dateToPeriod, MAX_RECIPIENTS, periodToDate, ResidualPolicy, residualPolicyLabels,
  roleLabels, ruleFloor, RuleStatus, ruleStatusLabels, sortShares, ZERO_ADDRESS,
} from "../contract/model";
import { useParticipants, useWorks, type WorkEntry } from "../hooks/useContractData";
import { useChainLogs } from "../lib/app";
import { formatBps, formatPeriod, formatPeriodUtc, formatUnits, toDateTimeLocal } from "../lib/format";
import { useTxAction } from "../lib/tx";

export function SplitsPage({ query }: { query: URLSearchParams }) {
  const me = useMyRoles();
  const works = useWorks(me.address);
  const [selected, setSelected] = useState<string>(query.get("work") ?? "");
  useEffect(() => {
    const w = query.get("work");
    if (w) setSelected(w);
  }, [query]);

  const myWorks = works.list.filter((w) => me.address && w.registrant.toLowerCase() === me.address.toLowerCase());
  const pending = works.list.flatMap((w) => w.rules
    .filter((r) => r.status === RuleStatus.PROPOSED && w.myApprovals[r.version] === false)
    .map((r) => ({ work: w, rule: r })));

  const detail = works.list.find((w) => w.label === selected) ?? works.list[0];

  return (
    <>
      <PageHeader
        title="Aturan Bagi Hasil"
        description="Registrant karya mengajukan versi aturan (split sheet) dalam basis poin. Versi menjadi aktif setelah seluruh penerima menyetujui, berlaku mulai periode tertentu, dan tidak dapat berlaku surut."
      />
      <RequireWallet need="mengajukan atau menyetujui aturan">
        <div className="mb-6 grid gap-6">
          <PendingApprovals pending={pending} />
          {myWorks.length > 0
            ? <ProposeForm works={myWorks} />
            : !me.loading && (
              <Notice tone="sky">
                Akun ini bukan registrant karya mana pun, jadi tidak dapat mengajukan aturan. Daftarkan karya di halaman Karya
                dengan akun Label, Publisher, atau Distributor.
              </Notice>
            )}
        </div>
      </RequireWallet>

      <Card
        title="Riwayat versi aturan"
        subtitle="Append-only: setiap perubahan adalah versi baru. Settlement memakai versi aktif terbaru yang effectiveFrom ≤ periode pemutaran."
        actions={works.list.length > 0 && (
          <Select value={detail?.label ?? ""} onChange={(e) => setSelected(e.target.value)} className="w-64">
            {works.list.map((w) => <option key={w.workId} value={w.label}>{w.label} · {w.title}</option>)}
          </Select>
        )}
      >
        {!detail ? <Empty>{works.isLoading ? "Memuat…" : "Belum ada karya."}</Empty> : <RuleHistory work={detail} />}
      </Card>
    </>
  );
}

/** Status transaksi disimpan di tingkat kartu karena baris hilang setelah persetujuan tercatat. */
function PendingApprovals({ pending }: { pending: { work: WorkEntry; rule: { version: number } }[] }) {
  const { run, entry, busy } = useTxAction();
  return (
    <Card title="Menunggu persetujuan Anda" subtitle="approveSplitRule(workId, version)">
      <div className="space-y-4">
        {pending.length === 0 ? <Empty>Tidak ada aturan yang menunggu persetujuan akun ini.</Empty> : pending.map(({ work, rule }) => (
          <ApproveRow
            key={`${work.workId}-${rule.version}`}
            work={work}
            version={rule.version}
            busy={busy}
            onApprove={() => void run(`Setujui ${work.label} v${rule.version}`, "approveSplitRule", [work.workId, rule.version])}
          />
        ))}
        <TxStatusView entry={entry} />
      </div>
    </Card>
  );
}

function ApproveRow({ work, version, busy, onApprove }: {
  work: WorkEntry; version: number; busy: boolean; onApprove: () => void;
}) {
  const rule = work.rules.find((r) => r.version === version)!;
  const activates = rule.approvalCount + 1 === rule.shares.length;
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{work.title} <span className="font-mono text-xs text-slate-500">{work.label}</span> · versi {version}</p>
          <p className="text-xs text-slate-500">
            Berlaku mulai {formatPeriod(rule.effectiveFrom)} · disetujui {rule.approvalCount}/{rule.shares.length}
            {activates && " · persetujuan Anda akan mengaktifkan aturan ini"}
          </p>
        </div>
        <Button disabled={busy} onClick={onApprove}>Setujui aturan</Button>
      </div>
      <SharesList shares={rule.shares} />
    </div>
  );
}

function SharesList({ shares }: { shares: readonly { account: Address; bps: number }[] }) {
  return (
    <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
      {shares.map((s) => (
        <li key={s.account} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
          <AddressLabel address={s.account} showRole />
          <span className="font-semibold tabular-nums">{formatBps(s.bps)}</span>
        </li>
      ))}
    </ul>
  );
}

type Row = { account: Address | ""; percent: string };

function ProposeForm({ works }: { works: WorkEntry[] }) {
  const participants = useParticipants();
  const { run, entry, busy } = useTxAction();
  const [workId, setWorkId] = useState<Hex>(works[0].workId);
  const [rows, setRows] = useState<Row[]>([{ account: "", percent: "60" }, { account: "", percent: "40" }]);
  const [policy, setPolicy] = useState<number>(ResidualPolicy.CARRY_FORWARD);
  const [residual, setResidual] = useState<Address | "">("");
  const work = works.find((w) => w.workId === workId) ?? works[0];
  const floor = ruleFloor(work, work.rules[work.rules.length - 1]);
  const defaultPeriod = Math.max(floor + 1, currentPeriod());
  const [start, setStart] = useState(() => toDateTimeLocal(periodToDate(defaultPeriod)));
  useEffect(() => setStart(toDateTimeLocal(periodToDate(Math.max(floor + 1, currentPeriod())))), [workId, floor]);

  const period = start ? dateToPeriod(new Date(start)) : 0;
  const shares = rows.map((r) => ({ account: r.account, bps: Math.round(Number(r.percent.replace(",", ".")) * 100) }));
  const total = shares.reduce((s, r) => s + (Number.isFinite(r.bps) ? r.bps : 0), 0);
  const problems = useMemo(() => {
    const list: string[] = [];
    const accounts = shares.map((s) => s.account.toLowerCase());
    if (shares.some((s) => !s.account)) list.push("Pilih akun untuk setiap penerima.");
    if (new Set(accounts).size !== accounts.length) list.push("Satu akun hanya boleh muncul sekali.");
    if (shares.some((s) => !Number.isInteger(s.bps) || s.bps <= 0)) list.push("Setiap bagian harus lebih dari 0% (kelipatan 0,01%).");
    if (total !== BPS_TOTAL) list.push(`Total harus 100% (sekarang ${formatBps(total)}).`);
    if (shares.length > MAX_RECIPIENTS) list.push(`Maksimal ${MAX_RECIPIENTS} penerima.`);
    if (!period || period <= floor) list.push(`Periode mulai harus setelah ${floor ? formatPeriod(floor) : "periode 0"}.`);
    if (policy === ResidualPolicy.DESIGNATED_ACCOUNT && !residual) list.push("Pilih akun penerima sisa pembulatan.");
    return list;
  }, [shares, total, period, floor, policy, residual]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const sorted = sortShares(shares.map((s) => ({ account: s.account as Address, bps: s.bps })));
    await run(`Ajukan aturan ${work.label}`, "proposeSplitRule", [
      work.workId, sorted, period, policy,
      policy === ResidualPolicy.DESIGNATED_ACCOUNT ? (residual as Address) : ZERO_ADDRESS,
    ]);
  };

  const options = participants.list;
  return (
    <Card title="Ajukan aturan bagi hasil" subtitle="proposeSplitRule(workId, shares, effectiveFrom, residualPolicy, residualAccount)">
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Karya (Anda registrant-nya)">
            <Select value={workId} onChange={(e) => setWorkId(e.target.value as Hex)}>
              {works.map((w) => <option key={w.workId} value={w.workId}>{w.label} · {w.title} (versi terakhir {w.latestVersion})</option>)}
            </Select>
          </Field>
          <Field
            label="Berlaku mulai (jam lokal, dibulatkan ke jam)"
            hint={period ? <>Periode kontrak {period} = {formatPeriodUtc(period)}. Batas bawah: setelah periode {floor}.</> : undefined}
          >
            <Input type="datetime-local" step={3600} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Penerima dan persentase</p>
          <div className="space-y-2">
            {rows.map((row, i) => (
              <div key={i} className="flex gap-2">
                <Select
                  value={row.account}
                  onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, account: e.target.value as Address } : r)))}
                >
                  <option value="">— pilih partisipan —</option>
                  {options.map((p) => (
                    <option key={p.account} value={p.account}>
                      {p.displayName || p.account} · {roleLabels[p.role]} · {p.account.slice(0, 8)}…
                    </option>
                  ))}
                </Select>
                <div className="relative w-36 shrink-0">
                  <Input
                    value={row.percent}
                    inputMode="decimal"
                    onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, percent: e.target.value } : r)))}
                    className="pr-7 text-right"
                  />
                  <span className="pointer-events-none absolute right-3 top-2 text-sm text-slate-400">%</span>
                </div>
                <Button variant="ghost" disabled={rows.length <= 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</Button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <Button variant="ghost" disabled={rows.length >= MAX_RECIPIENTS} onClick={() => setRows([...rows, { account: "", percent: "0" }])}>
              + Tambah penerima
            </Button>
            <span className={total === BPS_TOTAL ? "text-emerald-700" : "text-rose-700"}>
              Total {formatBps(total)} ({total.toLocaleString("id-ID")} bps)
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Kebijakan sisa pembulatan">
            <Select value={policy} onChange={(e) => setPolicy(Number(e.target.value))}>
              <option value={ResidualPolicy.CARRY_FORWARD}>{residualPolicyLabels[0]}</option>
              <option value={ResidualPolicy.DESIGNATED_ACCOUNT}>{residualPolicyLabels[1]}</option>
            </Select>
          </Field>
          {policy === ResidualPolicy.DESIGNATED_ACCOUNT && (
            <Field label="Akun penerima sisa">
              <Select value={residual} onChange={(e) => setResidual(e.target.value as Address)}>
                <option value="">— pilih partisipan —</option>
                {options.map((p) => <option key={p.account} value={p.account}>{p.displayName || p.account} · {roleLabels[p.role]}</option>)}
              </Select>
            </Field>
          )}
        </div>

        {problems.length > 0 && (
          <ul className="list-inside list-disc text-xs text-rose-700">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        )}
        <p className="text-xs text-slate-500">
          Penerima diurutkan otomatis menurut alamat sebelum dikirim, sesuai syarat kontrak. Aturan aktif setelah
          seluruh {rows.length} penerima menyetujui.
        </p>
        <Button type="submit" disabled={problems.length > 0 || busy}>Ajukan aturan</Button>
        <TxStatusView entry={entry} />
      </form>
    </Card>
  );
}

function RuleHistory({ work }: { work: WorkEntry }) {
  if (work.rules.length === 0) return <Empty>Karya {work.label} belum memiliki aturan bagi hasil.</Empty>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {work.title} · registrant <AddressLabel address={work.registrant} /> · periode terakhir diselesaikan:{" "}
        {work.maxSettledPeriod ? formatPeriod(work.maxSettledPeriod) : "belum ada"}
      </p>
      {[...work.rules].reverse().map((rule) => (
        <div key={rule.version} className="rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Versi {rule.version}</span>
            <Badge tone={rule.status === RuleStatus.ACTIVE ? "green" : "amber"}>{ruleStatusLabels[rule.status]}</Badge>
            <span className="text-xs text-slate-500">
              berlaku mulai {formatPeriod(rule.effectiveFrom)} ({formatPeriodUtc(rule.effectiveFrom)}) · persetujuan {rule.approvalCount}/{rule.shares.length}
            </span>
          </div>
          <Table head={["Penerima", "Bagian", "Status persetujuan"]}>
            {rule.shares.map((s) => (
              <tr key={s.account}>
                <Td><AddressLabel address={s.account} showRole /></Td>
                <Td className="tabular-nums">{formatBps(s.bps)} <span className="text-xs text-slate-400">({s.bps} bps)</span></Td>
                <Td>
                  {rule.status === RuleStatus.ACTIVE ? <Badge tone="green">Disetujui</Badge> : <ApprovalBadge work={work} version={rule.version} account={s.account} />}
                </Td>
              </tr>
            ))}
          </Table>
          <p className="mt-2 text-xs text-slate-500">
            {residualPolicyLabels[rule.policy]}
            {rule.policy === ResidualPolicy.DESIGNATED_ACCOUNT && <> → <AddressLabel address={rule.residualAccount} /></>}
            {" · "}akumulasi bruto {formatUnits(rule.cumGross)} unit
            {rule.policy === ResidualPolicy.CARRY_FORWARD && <> · sisa terbawa {formatUnits(work.residuals[rule.version] ?? 0n)} unit</>}
          </p>
        </div>
      ))}
    </div>
  );
}

function ApprovalBadge({ work, version, account }: { work: WorkEntry; version: number; account: Address }) {
  const approvals = useApprovalEvents(work.workId, version);
  return approvals.has(account.toLowerCase()) ? <Badge tone="green">Disetujui</Badge> : <Badge>Belum</Badge>;
}

function useApprovalEvents(workId: Hex, version: number) {
  const { events } = useChainLogs();
  return useMemo(() => {
    const set = new Set<string>();
    for (const e of events) {
      if (e.eventName === "SplitRuleApproved" && (e.args.workId as Hex).toLowerCase() === workId.toLowerCase()
        && Number(e.args.version) === version) set.add(String(e.args.account).toLowerCase());
    }
    return set;
  }, [events, workId, version]);
}
