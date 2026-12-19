import { useState } from "react";
import { PlayerProvider } from "./components/Player";
import { Badge, Button, Spinner, TxHash } from "./components/ui";
import { NetworkGuard, NetworkIndicator, useMyRoles, WalletButton } from "./components/Wallet";
import { WORK_REGISTRANT_ROLES } from "./contract/model";
import { formatDateTime } from "./lib/format";
import { href, useHashPath } from "./lib/router";
import { TxProvider, useTx } from "./lib/tx";
import { AdminPage } from "./pages/AdminPage";
import { AuditPage } from "./pages/AuditPage";
import { CatalogPage } from "./pages/CatalogPage";
import { RoyaltyPage } from "./pages/RoyaltyPage";
import { SplitsPage } from "./pages/SplitsPage";
import { TxPage } from "./pages/TxPage";
import { WorksPage } from "./pages/WorksPage";

export function App() {
  return (
    <TxProvider>
      <PlayerProvider>
        <Shell />
      </PlayerProvider>
    </TxProvider>
  );
}

function Shell() {
  const fullPath = useHashPath();
  const [path, search = ""] = fullPath.split("?");
  const query = new URLSearchParams(search);
  const me = useMyRoles();
  const [showTx, setShowTx] = useState(false);

  const nav = [
    { to: "/", label: "Katalog" },
    { to: "/royalti", label: "Royalti Saya" },
    { to: "/karya", label: "Karya", highlight: WORK_REGISTRANT_ROLES.includes(me.role) },
    { to: "/bagi-hasil", label: "Bagi Hasil" },
    { to: "/audit", label: "Audit Settlement" },
    { to: "/admin", label: "Admin", highlight: me.isAdmin },
  ];

  let page;
  if (path.startsWith("/tx/")) page = <TxPage hash={path.slice(4)} />;
  else if (path === "/royalti") page = <RoyaltyPage query={query} />;
  else if (path === "/karya") page = <WorksPage />;
  else if (path === "/bagi-hasil") page = <SplitsPage query={query} />;
  else if (path === "/audit") page = <AuditPage />;
  else if (path === "/admin") page = <AdminPage />;
  else page = <CatalogPage />;

  return (
    <div className="min-h-screen bg-slate-50 pb-28 text-slate-800">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <a href={href("/")} className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">♪</span>
            <span>
              <span className="block text-sm font-semibold leading-tight text-slate-900">Royalti Musik</span>
              <NetworkIndicator />
            </span>
          </a>
          <div className="flex items-center gap-2">
            <TxToggle open={showTx} onToggle={() => setShowTx(!showTx)} />
            <WalletButton />
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {nav.map((item) => {
            const active = item.to === "/" ? path === "/" : path.startsWith(item.to);
            return (
              <a
                key={item.to}
                href={href(item.to)}
                className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                  active ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
                {item.highlight && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-indigo-500 align-middle" />}
              </a>
            );
          })}
        </nav>
      </header>
      {showTx && <TxPanel onClose={() => setShowTx(false)} />}
      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-4"><NetworkGuard /></div>
        {page}
      </main>
    </div>
  );
}

function TxToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { entries } = useTx();
  const pending = entries.filter((e) => ["simulating", "signing", "pending"].includes(e.status)).length;
  return (
    <Button variant={open ? "secondary" : "ghost"} onClick={onToggle}>
      {pending > 0 && <Spinner />}
      Transaksi {entries.length > 0 && <Badge tone={pending ? "sky" : "slate"}>{entries.length}</Badge>}
    </Button>
  );
}

const statusTone = { simulating: "sky", signing: "sky", pending: "sky", success: "green", reverted: "red", error: "red" } as const;
const statusLabel = {
  simulating: "simulasi", signing: "menunggu MetaMask", pending: "menunggu blok", success: "sukses", reverted: "reverted", error: "gagal",
} as const;

/** Riwayat transaksi yang dikirim dari browser ini selama sesi berjalan. */
function TxPanel({ onClose }: { onClose: () => void }) {
  const { entries, clear } = useTx();
  return (
    <div className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto max-w-6xl px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Transaksi sesi ini</p>
          <div className="flex gap-1">
            <Button variant="ghost" onClick={clear} disabled={entries.length === 0}>Bersihkan</Button>
            <Button variant="ghost" onClick={onClose}>Tutup</Button>
          </div>
        </div>
        {entries.length === 0 ? <p className="text-sm text-slate-500">Belum ada transaksi.</p> : (
          <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-sm">
            {entries.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <Badge tone={statusTone[e.status]}>{statusLabel[e.status]}</Badge>
                <span className="font-medium">{e.label}</span>
                <span className="font-mono text-xs text-slate-500">{e.functionName}</span>
                {e.hash && <TxHash hash={e.hash} />}
                {e.blockNumber !== undefined && <span className="text-xs text-slate-500">blok #{e.blockNumber.toString()}</span>}
                <span className="text-xs text-slate-400">{formatDateTime(e.createdAt)}</span>
                {e.error && <span className="w-full text-xs text-rose-700">{e.error}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
