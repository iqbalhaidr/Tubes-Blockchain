import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { RequireWallet, useMyRoles } from "../components/Wallet";
import {
  AddressLabel, Badge, Button, Card, Empty, Field, Input, Notice, PageHeader, Select, Table, Td, TxStatusView,
} from "../components/ui";
import { encodeId, isValidId, roleLabels, RuleStatus, WORK_REGISTRANT_ROLES } from "../contract/model";
import { useWorks } from "../hooks/useContractData";
import { formatPeriod } from "../lib/format";
import { usePlaybackApi } from "../lib/playback";
import { href } from "../lib/router";
import { useTxAction } from "../lib/tx";

export function WorksPage() {
  const me = useMyRoles();
  const canRegister = WORK_REGISTRANT_ROLES.includes(me.role);
  return (
    <>
      <PageHeader
        title="Pendaftaran Karya"
        description="Label, publisher, atau distributor mendaftarkan karya on-chain. workId harus sama dengan ID di katalog backend dan batch oracle."
      />
      <RequireWallet need="mendaftarkan karya">
        {!me.loading && !canRegister && (
          <div className="mb-6">
            <Notice tone="amber">
              Peran akun ini: <b>{roleLabels[me.role]}</b>. Hanya Label, Publisher, atau Distributor yang dapat mendaftarkan karya.
            </Notice>
          </div>
        )}
        {canRegister && <div className="mb-6"><CreateWorkForm /></div>}
      </RequireWallet>
      <WorksTable />
    </>
  );
}

function CreateWorkForm() {
  const api = usePlaybackApi();
  const tracks = useQuery({ queryKey: ["tracks"], queryFn: api.listTracks, retry: 0 });
  const works = useWorks();
  const { run, entry, busy } = useTxAction();
  const [workId, setWorkId] = useState("");
  const [title, setTitle] = useState("");
  const [isrc, setIsrc] = useState("");
  const [iswc, setIswc] = useState("");
  const exists = isValidId(workId) && works.byId.has(encodeId(workId).toLowerCase());
  const valid = isValidId(workId) && title.trim().length > 0 && !exists;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const result = await run("Daftarkan karya", "createWork", [encodeId(workId), isrc.trim(), iswc.trim(), title.trim()]);
    if (result.status === "success") {
      setWorkId("");
      setTitle("");
      setIsrc("");
      setIswc("");
    }
  };

  const unregistered = (tracks.data ?? []).filter((t) => isValidId(t.workId) && !works.byId.has(encodeId(t.workId).toLowerCase()));

  return (
    <Card title="Daftarkan karya baru" subtitle="createWork(workId, isrc, iswc, title) · pemanggil menjadi registrant karya">
      <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
        {unregistered.length > 0 && (
          <div className="md:col-span-2">
            <Field label="Ambil dari katalog backend (opsional)">
              <Select
                value=""
                onChange={(e) => {
                  const t = unregistered.find((x) => x.workId === e.target.value);
                  if (t) {
                    setWorkId(t.workId);
                    setTitle(t.title);
                  }
                }}
              >
                <option value="">— pilih lagu yang belum terdaftar —</option>
                {unregistered.map((t) => <option key={t.workId} value={t.workId}>{t.workId} · {t.title} — {t.artist}</option>)}
              </Select>
            </Field>
          </div>
        )}
        <Field label="workId" hint={exists ? <span className="text-rose-700">workId sudah terdaftar.</span> : "ASCII, maks. 32 karakter, mis. IDA012600001."}>
          <Input value={workId} onChange={(e) => setWorkId(e.target.value)} />
        </Field>
        <Field label="Judul">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="ISRC (opsional)" hint="Kode rekaman, mis. IDA012600001.">
          <Input value={isrc} onChange={(e) => setIsrc(e.target.value)} />
        </Field>
        <Field label="ISWC (opsional)" hint="Kode komposisi, mis. T-123.456.789-0.">
          <Input value={iswc} onChange={(e) => setIswc(e.target.value)} />
        </Field>
        <div className="md:col-span-2 space-y-3">
          <Button type="submit" disabled={!valid || busy}>Kirim transaksi</Button>
          <TxStatusView entry={entry} />
        </div>
      </form>
    </Card>
  );
}

function WorksTable() {
  const { list, isLoading } = useWorks();
  return (
    <Card title="Karya on-chain" subtitle={`${list.length} karya · dari event WorkCreated`}>
      {list.length === 0 ? <Empty>{isLoading ? "Memuat…" : "Belum ada karya terdaftar."}</Empty> : (
        <Table head={["workId", "Judul", "ISRC / ISWC", "Registrant", "Aturan", "Periode terakhir diselesaikan", ""]}>
          {list.map((w) => {
            const active = [...w.rules].reverse().find((r) => r.status === RuleStatus.ACTIVE);
            const pending = w.rules.filter((r) => r.status === RuleStatus.PROPOSED).length;
            return (
              <tr key={w.workId}>
                <Td className="font-mono">{w.label}</Td>
                <Td className="font-medium">{w.title}</Td>
                <Td className="text-xs">{w.isrc || "–"}<br />{w.iswc || "–"}</Td>
                <Td><AddressLabel address={w.registrant} /></Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {active ? <Badge tone="green">v{active.version} aktif</Badge> : <Badge tone="amber">Belum aktif</Badge>}
                    {pending > 0 && <Badge tone="sky">{pending} menunggu</Badge>}
                  </div>
                </Td>
                <Td>{w.maxSettledPeriod ? formatPeriod(w.maxSettledPeriod) : "–"}</Td>
                <Td><a className="text-sm text-indigo-700 hover:underline" href={href(`/bagi-hasil?work=${w.label}`)}>Bagi hasil →</a></Td>
              </tr>
            );
          })}
        </Table>
      )}
    </Card>
  );
}
