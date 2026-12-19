import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import type { Address } from "viem";
import { roleLabels } from "../contract/model";
import { useParticipants } from "../hooks/useContractData";
import { shortHex } from "../lib/format";
import { href } from "../lib/router";
import type { TxEntry } from "../lib/tx";

export function Card({ title, subtitle, actions, children, className = "" }: {
  title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
      {description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p>}
    </div>
  );
}

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  const styles = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-500 disabled:bg-indigo-300",
    secondary: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:text-slate-400",
    ghost: "text-indigo-700 hover:bg-indigo-50 disabled:text-slate-400",
    danger: "bg-rose-600 text-white hover:bg-rose-500 disabled:bg-rose-300",
  }[variant];
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed ${styles} ${className}`}
      {...props}
    />
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function Badge({ tone = "slate", children }: { tone?: "slate" | "green" | "amber" | "red" | "indigo" | "sky"; children: ReactNode }) {
  const styles = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-100 text-emerald-800",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-rose-100 text-rose-800",
    indigo: "bg-indigo-100 text-indigo-800",
    sky: "bg-sky-100 text-sky-800",
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${styles}`}>{children}</span>;
}

export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title="Salin"
      className="text-xs text-slate-400 hover:text-slate-700"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
    >
      {copied ? "✓" : "⧉"}
    </button>
  );
}

/** Hash transaksi dengan tautan ke halaman detail transaksi. */
export function TxHash({ hash, full = false }: { hash: string; full?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs">
      <a className="text-indigo-700 hover:underline" href={href(`/tx/${hash}`)}>{full ? hash : shortHex(hash, 8, 6)}</a>
      <CopyButton value={hash} />
    </span>
  );
}

/** Alamat beserta nama partisipan on-chain jika terdaftar. */
export function AddressLabel({ address, showRole = false }: { address: Address | string; showRole?: boolean }) {
  const { byAddress } = useParticipants();
  const p = byAddress.get(address.toLowerCase());
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {p?.displayName && <span className="font-medium text-slate-800">{p.displayName}</span>}
      {showRole && p && <Badge tone="indigo">{roleLabels[p.role]}</Badge>}
      <span className="font-mono text-xs text-slate-500" title={address}>{shortHex(address)}</span>
      <CopyButton value={address} />
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</p>;
}

export function Notice({ tone = "amber", children }: { tone?: "amber" | "red" | "sky" | "green"; children: ReactNode }) {
  const styles = {
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    red: "border-rose-200 bg-rose-50 text-rose-900",
    sky: "border-sky-200 bg-sky-50 text-sky-900",
    green: "border-emerald-200 bg-emerald-50 text-emerald-900",
  }[tone];
  return <div className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

const statusText: Record<TxEntry["status"], string> = {
  simulating: "Memeriksa transaksi (simulasi)…",
  signing: "Menunggu konfirmasi di MetaMask…",
  pending: "Terkirim, menunggu masuk blok…",
  success: "Berhasil masuk blok",
  reverted: "Gagal di blok (reverted)",
  error: "Gagal",
};

export function TxStatusView({ entry }: { entry?: TxEntry }) {
  if (!entry) return null;
  const tone = entry.status === "success" ? "green" : entry.status === "error" || entry.status === "reverted" ? "red" : "sky";
  return (
    <Notice tone={tone}>
      <div className="flex flex-wrap items-center gap-2">
        {["simulating", "signing", "pending"].includes(entry.status) && <Spinner />}
        <span className="font-medium">{entry.label}:</span>
        <span>{statusText[entry.status]}</span>
      </div>
      {entry.hash && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span>Hash: <TxHash hash={entry.hash} /></span>
          {entry.blockNumber !== undefined && <span>Blok #{entry.blockNumber.toString()}</span>}
          {entry.gasUsed !== undefined && <span>Gas {entry.gasUsed.toLocaleString("id-ID")}</span>}
        </div>
      )}
      {entry.error && <p className="mt-1 text-xs">{entry.error}</p>}
    </Notice>
  );
}

export function Spinner() {
  return <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
          <tr>{head.map((h, i) => <th key={i} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <td className={`px-3 py-2 align-top ${className}`}>{children}</td>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
