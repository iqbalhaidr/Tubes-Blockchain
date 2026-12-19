import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { usePlayer } from "../components/Player";
import { Badge, Button, Card, Empty, Input, Notice, PageHeader, Spinner } from "../components/ui";
import { encodeId, isValidId, RuleStatus } from "../contract/model";
import { useWorks } from "../hooks/useContractData";
import { useSettlements } from "../hooks/useSettlements";
import { formatUnits } from "../lib/format";
import { usePlaybackApi } from "../lib/playback";

/** Katalog publik dan pemutar audio. Tidak memerlukan login maupun wallet. */
export function CatalogPage() {
  const api = usePlaybackApi();
  const player = usePlayer();
  const [search, setSearch] = useState("");
  const tracks = useQuery({ queryKey: ["tracks"], queryFn: api.listTracks, refetchInterval: 30_000 });
  const works = useWorks();
  const { usage } = useSettlements();

  const settledPlays = useMemo(() => {
    const map = new Map<string, bigint>();
    for (const u of usage) map.set(u.workId.toLowerCase(), (map.get(u.workId.toLowerCase()) ?? 0n) + u.playCount);
    return map;
  }, [usage]);

  const items = (tracks.data ?? []).filter((t) => {
    const q = search.trim().toLowerCase();
    return !q || `${t.title} ${t.artist} ${t.workId}`.toLowerCase().includes(q);
  });

  return (
    <>
      <PageHeader
        title="Katalog Musik"
        description="Dengarkan lagu tanpa login. Setiap sesi pemutaran yang memenuhi syarat dicatat backend sebagai satu pemutaran, lalu oracle mengirim rekapnya ke smart contract untuk dibagikan sebagai royalti."
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          placeholder="Cari judul, artis, atau workId…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <Button variant="secondary" onClick={() => void tracks.refetch()} disabled={tracks.isFetching}>
          {tracks.isFetching && <Spinner />} Muat ulang
        </Button>
      </div>

      {tracks.isLoading && <p className="text-sm text-slate-500"><Spinner /> Memuat katalog…</p>}
      {tracks.isError && (
        <Notice tone="red">
          Katalog tidak dapat dimuat: {(tracks.error as Error).message} Pastikan backend pemutaran berjalan
          dan <code>PLAYBACK_API_URL</code> pada <code>frontend/.env</code> benar.
        </Notice>
      )}
      {tracks.isSuccess && items.length === 0 && <Empty>Tidak ada lagu yang cocok.</Empty>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((track) => {
          const key = isValidId(track.workId) ? encodeId(track.workId).toLowerCase() : "";
          const work = works.byId.get(key);
          const active = work?.rules.some((r) => r.status === RuleStatus.ACTIVE);
          const isCurrent = player.track?.workId === track.workId;
          return (
            <Card key={track.workId} className={isCurrent ? "ring-2 ring-indigo-400" : ""}>
              <div className="flex items-start gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-2xl text-white">♪</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">{track.title}</p>
                  <p className="truncate text-sm text-slate-600">{track.artist}</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-400">{track.workId}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {work ? <Badge tone="green">Terdaftar on-chain</Badge> : <Badge>Belum terdaftar on-chain</Badge>}
                {work && (active ? <Badge tone="indigo">Aturan bagi hasil aktif</Badge> : <Badge tone="amber">Belum ada aturan aktif</Badge>)}
                {settledPlays.get(key) !== undefined && (
                  <Badge tone="sky">{formatUnits(settledPlays.get(key))} pemutaran diselesaikan</Badge>
                )}
              </div>
              <Button
                className="mt-4 w-full"
                variant={isCurrent && player.state === "playing" ? "secondary" : "primary"}
                onClick={() => (isCurrent ? player.toggle() : player.play(track))}
              >
                {isCurrent && player.state === "loading" ? <Spinner /> : null}
                {isCurrent && player.state === "playing" ? "❚❚ Jeda" : "▶ Putar"}
              </Button>
            </Card>
          );
        })}
      </div>
    </>
  );
}
