import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PlaybackApiError, usePlaybackApi, type Track } from "../lib/playback";
import { Button, Spinner } from "./ui";

type PlayerState = "idle" | "loading" | "playing" | "paused" | "ended" | "error";

type PlayerValue = {
  track?: Track;
  state: PlayerState;
  error?: string;
  sessionId?: string;
  play: (track: Track) => void;
  toggle: () => void;
};

const PlayerContext = createContext<PlayerValue | null>(null);

/**
 * Pemutar global. Setiap Play baru membuat sesi di backend; backend yang memutuskan apakah sesi
 * memenuhi syarat dihitung sebagai satu pemutaran. URL stream tidak dicetak ke console.
 */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const api = usePlaybackApi();
  const audio = useRef<HTMLAudioElement>(null);
  const [track, setTrack] = useState<Track>();
  const [state, setState] = useState<PlayerState>("idle");
  const [error, setError] = useState<string>();
  const [session, setSession] = useState<{ id: string; expiresAt: number }>();
  const [progress, setProgress] = useState({ current: 0, duration: 0 });

  const start = useCallback(async (next: Track) => {
    const element = audio.current;
    if (!element) return;
    element.pause();
    setTrack(next);
    setState("loading");
    setError(undefined);
    setProgress({ current: 0, duration: 0 });
    try {
      const created = await api.createSession(next.workId);
      setSession({ id: created.sessionId, expiresAt: Date.parse(created.expiresAt) });
      element.src = api.resolveStreamUrl(created.streamUrl);
      await element.play();
    } catch (e) {
      setState("error");
      if (e instanceof PlaybackApiError) setError(e.message);
      else if (e instanceof DOMException && e.name === "NotAllowedError") setError("Browser memblokir autoplay. Tekan Putar lagi.");
      else setError("Audio tidak dapat diputar.");
    }
  }, [api]);

  const toggle = useCallback(() => {
    const element = audio.current;
    if (!element || !track) return;
    const expired = !session || Date.now() >= session.expiresAt;
    if (state === "playing") element.pause();
    else if (state === "ended" || state === "error" || expired) void start(track);
    else void element.play().catch(() => void start(track));
  }, [state, track, session, start]);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const onPlay = () => setState("playing");
    const onPause = () => setState((s) => (s === "ended" ? s : "paused"));
    const onEnded = () => setState("ended");
    const onError = () => {
      if (!element.getAttribute("src")) return;
      setState("error");
      setError("Stream ditolak atau terputus. Sesi mungkin sudah kedaluwarsa.");
    };
    const onTime = () => setProgress({ current: element.currentTime, duration: element.duration || 0 });
    element.addEventListener("playing", onPlay);
    element.addEventListener("pause", onPause);
    element.addEventListener("ended", onEnded);
    element.addEventListener("error", onError);
    element.addEventListener("timeupdate", onTime);
    element.addEventListener("loadedmetadata", onTime);
    return () => {
      element.removeEventListener("playing", onPlay);
      element.removeEventListener("pause", onPause);
      element.removeEventListener("ended", onEnded);
      element.removeEventListener("error", onError);
      element.removeEventListener("timeupdate", onTime);
      element.removeEventListener("loadedmetadata", onTime);
    };
  }, []);

  const value = useMemo<PlayerValue>(() => ({
    track, state, error, sessionId: session?.id, play: (t) => void start(t), toggle,
  }), [track, state, error, session, start, toggle]);

  const pct = progress.duration ? Math.min(100, (progress.current / progress.duration) * 100) : 0;
  const time = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio ref={audio} preload="none" />
      {track && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 shadow-lg backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Button onClick={toggle} className="w-24" disabled={state === "loading"}>
              {state === "loading" ? <Spinner /> : state === "playing" ? "❚❚ Jeda" : state === "ended" ? "↻ Ulang" : "▶ Putar"}
            </Button>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-sm font-medium text-slate-900">
                  {track.title} <span className="font-normal text-slate-500">· {track.artist}</span>
                </p>
                <span className="shrink-0 text-xs tabular-nums text-slate-500">{time(progress.current)} / {time(progress.duration)}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-indigo-500 transition-[width]" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 truncate text-xs text-slate-500">
                {error
                  ? <span className="text-rose-700">{error}</span>
                  : <>workId <code>{track.workId}</code>{session && <> · sesi <code>{session.id.slice(0, 12)}</code></>}</>}
              </p>
            </div>
          </div>
        </div>
      )}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("usePlayer dipakai di luar PlayerProvider");
  return value;
}
