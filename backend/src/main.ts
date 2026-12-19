import { createServer } from "node:http";
import { getAddress, isAddress, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { z } from "zod";
import { idSchema } from "../../oracle/src/batch.ts";
import { loadCatalog } from "./catalog.ts";
import { createBackend } from "./server.ts";
import { openStore } from "./store.ts";

const PUBLISH_INTERVAL_MS = 30_000;
const configSchema = z.object({
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(8080),
  CHAIN_ID: z.coerce.number().int().positive().default(40350),
  ROYALTY_CONTRACT_ADDRESS: z.string().refine((value) => isAddress(value)).transform((value) => getAddress(value)),
  DSP_PRIVATE_KEY: z.string().regex(/^0x[0-9a-fA-F]{64}$/).transform((value) => value as Hex),
  DSP_API_KEY: z.string().min(1).regex(/^[\x21-\x7e]+$/),
  DSP_ID: idSchema.default("DSP01"),
  PLAY_THRESHOLD_SECONDS: z.coerce.number().positive().default(10),
  BACKEND_DB_PATH: z.string().min(1).default("./data/backend.sqlite"),
});

function log(event: string, fields: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), event, ...fields }));
}

const parsed = configSchema.safeParse(process.env);
if (!parsed.success) {
  log("invalid_configuration", { fields: parsed.error.issues.map(({ path }) => path.join(".")) });
  process.exit(1);
}
const config = parsed.data;
const account = privateKeyToAccount(config.DSP_PRIVATE_KEY);
const tracks = loadCatalog(new URL("../catalog.json", import.meta.url));
const store = openStore(config.BACKEND_DB_PATH);
const server = createServer(createBackend({
  store,
  tracks,
  account,
  domain: { chainId: config.CHAIN_ID, verifyingContract: config.ROYALTY_CONTRACT_ADDRESS },
  dspId: config.DSP_ID,
  apiKey: config.DSP_API_KEY,
  playThresholdSeconds: config.PLAY_THRESHOLD_SECONDS,
  log,
}));

function publish() {
  for (const batch of store.publishClosedHours(Date.now())) log("batch_published", batch);
}
publish();
const timer = setInterval(publish, PUBLISH_INTERVAL_MS);

server.listen(config.PORT, config.HOST, () => log("backend_started", {
  url: `http://${config.HOST}:${config.PORT}`,
  dspId: config.DSP_ID,
  signer: account.address,
  contract: config.ROYALTY_CONTRACT_ADDRESS,
  tracks: tracks.size,
}));

function stop() {
  clearInterval(timer);
  server.close(() => store.close());
  server.closeAllConnections();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
