import { useMemo, useState, type FormEvent } from "react";
import { getAddress, isAddress, type Address, type Hex } from "viem";
import { RequireWallet, useMyRoles } from "../components/Wallet";
import {
  AddressLabel, Badge, Button, Card, Empty, Field, Input, Notice, PageHeader, Select, Table, Td, TxHash, TxStatusView,
} from "../components/ui";
import { DEFAULT_ADMIN_ROLE, decodeId, encodeId, isValidId, Role, roleLabels } from "../contract/model";
import { ORACLE_ROLE, useDsps, useParticipants } from "../hooks/useContractData";
import { useChainLogs } from "../lib/app";
import { formatDateTime, formatUnits } from "../lib/format";
import { useTxAction } from "../lib/tx";

export function AdminPage() {
  const me = useMyRoles();
  return (
    <>
      <PageHeader
        title="Administrasi Konsorsium"
        description="Admin (DEFAULT_ADMIN_ROLE) mengikat wallet ke peran, mendaftarkan DSP beserta signer batch, mengisi pool saldo simulasi, dan mengatur akun oracle."
      />
      <RequireWallet need="mengelola konsorsium">
        {!me.loading && !me.isAdmin && (
          <div className="mb-6">
            <Notice tone="amber">Akun ini bukan admin. Formulir dinonaktifkan; data di bawah tetap dapat diaudit.</Notice>
          </div>
        )}
        {me.isAdmin && (
          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            <RegisterParticipantForm />
            <RegisterDspForm />
            <FundPoolForm />
            <OracleRoleForm />
          </div>
        )}
      </RequireWallet>
      <div className="grid gap-6">
        <ParticipantsTable />
        <DspTable />
        <RoleTable />
      </div>
    </>
  );
}

function RegisterParticipantForm() {
  const { run, entry, busy } = useTxAction();
  const [account, setAccount] = useState("");
  const [role, setRole] = useState<number>(Role.ARTIST);
  const [displayName, setDisplayName] = useState("");
  const [externalId, setExternalId] = useState("");
  const valid = isAddress(account) && displayName.trim().length > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const result = await run("Daftarkan partisipan", "registerParticipant", [
      getAddress(account), role, displayName.trim(), externalId.trim(),
    ]);
    if (result.status === "success") {
      setAccount("");
      setDisplayName("");
      setExternalId("");
    }
  };

  return (
    <Card title="Daftarkan partisipan" subtitle="registerParticipant(account, role, displayName, externalId)">
      <form className="space-y-3" onSubmit={submit}>
        <Field label="Alamat wallet">
          <Input value={account} onChange={(e) => setAccount(e.target.value.trim())} placeholder="0x…" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Peran">
            <Select value={role} onChange={(e) => setRole(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
            </Select>
          </Field>
          <Field label="Nama tampilan">
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="mis. Raisa" />
          </Field>
        </div>
        <Field label="ID eksternal (opsional)" hint="IPI, ISNI, atau nomor anggota LMK.">
          <Input value={externalId} onChange={(e) => setExternalId(e.target.value)} />
        </Field>
        <Button type="submit" disabled={!valid || busy}>Kirim transaksi</Button>
        <TxStatusView entry={entry} />
      </form>
    </Card>
  );
}

function RegisterDspForm() {
  const { run, entry, busy } = useTxAction();
  const [dspId, setDspId] = useState("DSP01");
  const [name, setName] = useState("");
  const [signer, setSigner] = useState("");
  const [rate, setRate] = useState("1");
  const [maxPlays, setMaxPlays] = useState("1000000");
  const valid = isValidId(dspId) && isAddress(signer) && /^[1-9]\d*$/.test(rate) && /^[1-9]\d*$/.test(maxPlays)
    && Number(maxPlays) <= 0xffff_ffff;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await run("Daftarkan DSP", "registerDsp", [
      encodeId(dspId), name.trim(), getAddress(signer), BigInt(rate), Number(maxPlays),
    ]);
  };

  return (
    <Card title="Daftarkan DSP" subtitle="registerDsp(dspId, name, signer, ratePerPlay, maxPlaysPerLine)">
      <form className="space-y-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ID DSP" hint="ASCII, maks. 32 karakter. Harus sama dengan DSP_ID oracle.">
            <Input value={dspId} onChange={(e) => setDspId(e.target.value)} />
          </Field>
          <Field label="Nama DSP">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Layanan Streaming Demo" />
          </Field>
        </div>
        <Field label="Alamat signer batch" hint="Alamat publik kunci yang menandatangani batch EIP-712 di backend.">
          <Input value={signer} onChange={(e) => setSigner(e.target.value.trim())} placeholder="0x…" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tarif per pemutaran (unit)">
            <Input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="numeric" />
          </Field>
          <Field label="Batas pemutaran per baris">
            <Input value={maxPlays} onChange={(e) => setMaxPlays(e.target.value)} inputMode="numeric" />
          </Field>
        </div>
        <Button type="submit" disabled={!valid || busy}>Kirim transaksi</Button>
        <TxStatusView entry={entry} />
      </form>
    </Card>
  );
}

function FundPoolForm() {
  const { run, entry, busy } = useTxAction();
  const dsps = useDsps();
  const [dspId, setDspId] = useState<Hex | "">("");
  const [amount, setAmount] = useState("1000000");
  const selected = dspId || dsps.list[0]?.dspId;
  const valid = Boolean(selected) && /^[1-9]\d*$/.test(amount) && BigInt(amount) < 2n ** 128n;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await run("Isi pool DSP", "fundPool", [selected, BigInt(amount)]);
  };

  return (
    <Card title="Isi pool DSP" subtitle="fundPool(dspId, amount) · saldo simulasi yang didebit saat settlement">
      <form className="space-y-3" onSubmit={submit}>
        {dsps.list.length === 0 ? <Empty>Belum ada DSP terdaftar.</Empty> : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="DSP">
                <Select value={selected} onChange={(e) => setDspId(e.target.value as Hex)}>
                  {dsps.list.map((d) => <option key={d.dspId} value={d.dspId}>{d.label} · {d.name}</option>)}
                </Select>
              </Field>
              <Field label="Jumlah (unit)">
                <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" />
              </Field>
            </div>
            <Button type="submit" disabled={!valid || busy}>Kirim transaksi</Button>
          </>
        )}
        <TxStatusView entry={entry} />
      </form>
    </Card>
  );
}

function OracleRoleForm() {
  const { run, entry, busy } = useTxAction();
  const [account, setAccount] = useState("");
  const valid = isAddress(account);
  return (
    <Card title="Akun oracle" subtitle="grantRole / revokeRole(ORACLE_ROLE, account)">
      <div className="space-y-3">
        <Field label="Alamat akun oracle" hint="Hanya akun dengan ORACLE_ROLE yang boleh memanggil submitBatch.">
          <Input value={account} onChange={(e) => setAccount(e.target.value.trim())} placeholder="0x…" />
        </Field>
        <div className="flex gap-2">
          <Button disabled={!valid || busy} onClick={() => void run("Beri ORACLE_ROLE", "grantRole", [ORACLE_ROLE, getAddress(account)])}>
            Beri peran
          </Button>
          <Button variant="danger" disabled={!valid || busy} onClick={() => void run("Cabut ORACLE_ROLE", "revokeRole", [ORACLE_ROLE, getAddress(account)])}>
            Cabut peran
          </Button>
        </div>
        <TxStatusView entry={entry} />
      </div>
    </Card>
  );
}

function ParticipantsTable() {
  const { list, isLoading } = useParticipants();
  const { events } = useChainLogs();
  const txOf = useMemo(() => {
    const map = new Map<string, Hex>();
    for (const e of events) if (e.eventName === "ParticipantRegistered") map.set(String(e.args.account).toLowerCase(), e.transactionHash);
    return map;
  }, [events]);
  return (
    <Card title="Partisipan terdaftar" subtitle={`${list.length} akun · dari event ParticipantRegistered`}>
      {list.length === 0 ? <Empty>{isLoading ? "Memuat…" : "Belum ada partisipan."}</Empty> : (
        <Table head={["Nama", "Peran", "Alamat", "ID eksternal", "Terdaftar", "Transaksi"]}>
          {list.map((p) => (
            <tr key={p.account}>
              <Td className="font-medium">{p.displayName || "–"}</Td>
              <Td><Badge tone="indigo">{roleLabels[p.role]}</Badge></Td>
              <Td><AddressLabel address={p.account} /></Td>
              <Td>{p.externalId || "–"}</Td>
              <Td>{formatDateTime(p.registeredAt)}</Td>
              <Td>{txOf.get(p.account.toLowerCase()) && <TxHash hash={txOf.get(p.account.toLowerCase())!} />}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function DspTable() {
  const { list, isLoading } = useDsps();
  return (
    <Card title="DSP terdaftar" subtitle="Pool berkurang setiap kali batch diselesaikan (totalGross).">
      {list.length === 0 ? <Empty>{isLoading ? "Memuat…" : "Belum ada DSP."}</Empty> : (
        <Table head={["ID", "Nama", "Signer", "Tarif/putar", "Batas/baris", "Total deposit", "Sisa pool"]}>
          {list.map((d) => (
            <tr key={d.dspId}>
              <Td className="font-mono">{d.label}</Td>
              <Td>{d.name || "–"}</Td>
              <Td><AddressLabel address={d.signer} /></Td>
              <Td>{formatUnits(d.ratePerPlay)}</Td>
              <Td>{formatUnits(d.maxPlaysPerLine)}</Td>
              <Td>{formatUnits(d.deposited)}</Td>
              <Td className="font-semibold">{formatUnits(d.remaining)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

/** Pemegang peran admin dan oracle, direkonstruksi dari RoleGranted/RoleRevoked. */
function RoleTable() {
  const { events } = useChainLogs();
  const rows = useMemo(() => {
    const holders = new Map<string, { role: Hex; account: Address; tx: Hex }>();
    for (const e of events) {
      if (e.eventName !== "RoleGranted" && e.eventName !== "RoleRevoked") continue;
      const role = e.args.role as Hex;
      const account = e.args.account as Address;
      const key = `${role}:${account}`.toLowerCase();
      if (e.eventName === "RoleGranted") holders.set(key, { role, account, tx: e.transactionHash });
      else holders.delete(key);
    }
    return [...holders.values()];
  }, [events]);
  const roleName = (role: Hex) =>
    role === DEFAULT_ADMIN_ROLE ? "DEFAULT_ADMIN_ROLE" : role === ORACLE_ROLE ? "ORACLE_ROLE" : decodeId(role);
  return (
    <Card title="Peran kontrak" subtitle="AccessControl OpenZeppelin">
      {rows.length === 0 ? <Empty>Belum ada data peran.</Empty> : (
        <Table head={["Peran", "Akun", "Transaksi pemberian"]}>
          {rows.map((r) => (
            <tr key={`${r.role}${r.account}`}>
              <Td><Badge tone={r.role === DEFAULT_ADMIN_ROLE ? "amber" : "sky"}>{roleName(r.role)}</Badge></Td>
              <Td><AddressLabel address={r.account} /></Td>
              <Td><TxHash hash={r.tx} /></Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
