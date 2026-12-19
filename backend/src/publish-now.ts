// Untuk demo: terbitkan rekap satu karya tanpa menunggu jam berjalan ditutup.
//
//   npm run backend:publish -- IDA012600001
import { openStore } from "./store.ts";

const workId = process.argv[2];
if (!workId) {
  console.error("Gunakan npm run backend:publish -- <workId>");
  process.exit(1);
}
const store = openStore(process.env.BACKEND_DB_PATH || "./data/backend.sqlite");
const batches = store.publishNow(workId, Date.now());
store.close();

for (const { period, playCount } of batches) {
  console.log(`Batch terbit: ${workId}, periode ${period}, ${playCount} pemutaran.`);
}
if (batches.length === 0) {
  console.log("Tidak ada batch baru. Belum ada pemutaran tercatat, atau jam ini sudah pernah diterbitkan untuk karya tersebut.");
}
