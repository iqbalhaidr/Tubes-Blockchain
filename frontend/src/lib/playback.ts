// Klien API backend pemutaran (docs/openapi.json, tag Catalog dan Playback).
import { useMemo } from "react";
import { useApp } from "./app";

export type Track = { workId: string; title: string; artist: string };
export type PlaybackSession = { sessionId: string; streamUrl: string; expiresAt: string };

export class PlaybackApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(base: string, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch {
    throw new PlaybackApiError(0, "Backend pemutaran tidak dapat dihubungi.");
  }
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const body = await response.json() as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // Respons error tanpa JSON.
    }
    const known: Record<number, string> = {
      400: "Permintaan tidak valid",
      401: "Sesi tidak sah atau kedaluwarsa",
      404: "Karya tidak ditemukan di katalog",
      429: "Terlalu banyak permintaan, coba lagi sebentar",
    };
    throw new PlaybackApiError(response.status, `${known[response.status] ?? "Backend pemutaran bermasalah"} (${message}).`);
  }
  return response.json() as Promise<T>;
}

export function usePlaybackApi() {
  const { config } = useApp();
  const base = config.playbackApiUrl;
  return useMemo(() => ({
    listTracks: async () => (await request<{ items: Track[] }>(base, "/v1/tracks")).items,
    createSession: (workId: string) =>
      request<PlaybackSession>(base, "/v1/playback/sessions", { method: "POST", body: JSON.stringify({ workId }) }),
    /** streamUrl boleh relatif terhadap origin backend. */
    resolveStreamUrl: (streamUrl: string) => new URL(streamUrl, base || window.location.origin).toString(),
  }), [base]);
}
