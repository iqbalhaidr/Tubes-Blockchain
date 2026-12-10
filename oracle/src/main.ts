import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { getAddress, isAddress, type Abi, type Hex } from "viem";
import { z } from "zod";
import { idSchema } from "./batch.ts";
import { createRoyaltyChain } from "./chain.ts";
import { createDspClient } from "./dsp.ts";
import { createOracle } from "./oracle.ts";
import { openStore } from "./store.ts";

const httpUrl = z.string().url().refine((value) => /^https?:\/\//i.test(value));
const optional = (value: unknown) => value === "" ? undefined : value;
const configSchema = z.object({
  BESU_RPC_URL: httpUrl.default("http://127.0.0.1:18545"),
  CHAIN_ID: z.coerce.number().int().positive().default(40350),
  ROYALTY_CONTRACT_ADDRESS: z.string().refine((value) => isAddress(value)).transform((value) => getAddress(value)),
  ORACLE_PRIVATE_KEY: z.string().regex(/^0x[0-9a-fA-F]{64}$/).transform((value) => value as Hex),
  ORACLE_DB_PATH: z.string().min(1).default("./data/oracle.sqlite"),
  DSP_BASE_URL: httpUrl,
  DSP_MIRROR_URL: z.preprocess(optional, httpUrl.optional()),
  DSP_API_KEY: z.string().min(1).regex(/^[\x21-\x7e]+$/),
  DSP_ID: idSchema.default("DSP01"),
  DSP_PAGE_SIZE: z.coerce.number().int().min(1).max(50).default(10),
  DSP_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  POLL_INTERVAL_MS: z.coerce.number().int().min(100).default(60_000),
  RECEIPT_TIMEOUT_MS: z.coerce.number().int().min(500).default(12_000),
});

const artifactUrl = new URL(
  "../../smart-contract/artifacts/contracts/RoyaltyDistribution.sol/RoyaltyDistribution.json",
  import.meta.url,
);

function log(event: string, fields: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), event, ...fields }));
}

async function main() {
  const parsed = configSchema.safeParse(process.env);
  if (!parsed.success) {
    log("invalid_configuration", { fields: parsed.error.issues.map(({ path }) => path.join(".")) });
    process.exitCode = 1;
    return;
  }
  const config = parsed.data;
  const artifact = JSON.parse(readFileSync(artifactUrl, "utf8")) as { abi: Abi };
  const chain = createRoyaltyChain({
    chainId: config.CHAIN_ID,
    contractAddress: config.ROYALTY_CONTRACT_ADDRESS,
    privateKey: config.ORACLE_PRIVATE_KEY,
    rpcUrl: config.BESU_RPC_URL,
    receiptTimeoutMs: config.RECEIPT_TIMEOUT_MS,
    abi: artifact.abi,
  });
  const genesisHash = await chain.check();
  const scope = [
    config.CHAIN_ID, genesisHash, config.ROYALTY_CONTRACT_ADDRESS, chain.accountAddress, config.DSP_ID,
  ].join("/");
  const store = openStore(config.ORACLE_DB_PATH, scope);
  const stop = new AbortController();
  const stopOracle = () => stop.abort();
  process.once("SIGINT", stopOracle);
  process.once("SIGTERM", stopOracle);
  try {
    const dsp = createDspClient({
      primaryUrl: config.DSP_BASE_URL,
      mirrorUrl: config.DSP_MIRROR_URL,
      apiKey: config.DSP_API_KEY,
      pageSize: config.DSP_PAGE_SIZE,
      timeoutMs: config.DSP_TIMEOUT_MS,
      onError({ raw, ...details }) {
        if (raw !== undefined) store.quarantineResponse(details.source, details.reason, raw);
        log("dsp_error", details);
      },
    });
    const oracle = createOracle({ dsp, chain, store, log, dspId: config.DSP_ID, pageSize: config.DSP_PAGE_SIZE });
    log("oracle_started", {
      account: chain.accountAddress,
      chainId: config.CHAIN_ID,
      contract: config.ROYALTY_CONTRACT_ADDRESS,
      cursor: store.cursor(),
    });
    const once = process.argv.includes("--once");
    do {
      const start = Date.now();
      const healthy = await oracle.runCycle(stop.signal);
      if (once) {
        if (!healthy) process.exitCode = 1;
        break;
      }
      if (!stop.signal.aborted) {
        await delay(Math.max(0, config.POLL_INTERVAL_MS - (Date.now() - start)), undefined, { signal: stop.signal })
          .catch((error: Error) => {
            if (error.name !== "AbortError") throw error;
          });
      }
    } while (!stop.signal.aborted);
  } finally {
    process.removeListener("SIGINT", stopOracle);
    process.removeListener("SIGTERM", stopOracle);
    store.close();
  }
}

main().catch((error: unknown) => {
  // Pesan transport dapat memuat URL RPC dengan kredensial.
  const reason = error instanceof Error && [
    "UnexpectedChainId", "ContractNotFound", "MissingOracleRole", "DatabaseScopeMismatch",
  ].includes(error.message)
    ? error.message
    : error instanceof Error && "code" in error && error.code === "ENOENT"
      ? "ContractArtifactMissing"
      : error instanceof Error ? error.name : "UnknownError";
  log("oracle_start_failed", { reason });
  process.exitCode = 1;
});
