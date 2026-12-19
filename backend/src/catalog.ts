import { readFileSync } from "node:fs";
import { z } from "zod";
import { idSchema } from "../../oracle/src/batch.ts";

const catalogSchema = z.array(z.object({
  workId: idSchema,
  title: z.string().min(1),
  artist: z.string().min(1),
  file: z.string().min(1),
  durationSeconds: z.number().positive(),
})).min(1);

export type Track = { workId: string; title: string; artist: string; durationSeconds: number; audio: Buffer };

/** Memetakan workId ke berkas audio. Path berkas relatif terhadap catalog.json dan tidak pernah dikirim ke klien. */
export function loadCatalog(url: URL): Map<string, Track> {
  const entries = catalogSchema.parse(JSON.parse(readFileSync(url, "utf8")));
  const tracks = new Map(entries.map(({ file, ...track }) =>
    [track.workId, { ...track, audio: readFileSync(new URL(file, url)) }]));
  if (tracks.size !== entries.length) throw new Error("workId ganda di katalog");
  return tracks;
}
