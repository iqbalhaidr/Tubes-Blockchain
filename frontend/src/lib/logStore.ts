import type { Address, Hex, PublicClient } from "viem";
import { royaltyAbi } from "../contract/abi";

/**
 * Besu membatasi rentang eth_getLogs (bawaan --rpc-max-logs-range = 5000 blok),
 * jadi riwayat dibaca per potongan dan dilanjutkan dari blok terakhir pada setiap polling.
 */
const MAX_RANGE = 5_000n;

export type ChainEvent = {
  eventName: string;
  args: Record<string, unknown>;
  blockNumber: bigint;
  transactionHash: Hex;
  logIndex: number;
};

export type LogSnapshot = {
  events: readonly ChainEvent[];
  syncedBlock: bigint | null;
  loading: boolean;
  error: string | null;
  version: number;
};

export class LogStore {
  private snapshot: LogSnapshot = { events: [], syncedBlock: null, loading: true, error: null, version: 0 };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private running: Promise<void> | undefined;
  private nextBlock: bigint;
  private readonly client: PublicClient;
  private readonly address: Address;

  constructor(client: PublicClient, address: Address, fromBlock: bigint) {
    this.client = client;
    this.address = address;
    this.nextBlock = fromBlock;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.snapshot;

  start(intervalMs = 4_000) {
    if (this.timer) return;
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), intervalMs);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Ambil event baru sejak blok terakhir. Pemanggilan bersamaan digabung menjadi satu. */
  refresh() {
    this.running ??= this.sync().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async sync() {
    try {
      const latest = await this.client.getBlockNumber({ cacheTime: 0 });
      const fresh: ChainEvent[] = [];
      while (this.nextBlock <= latest) {
        const toBlock = this.nextBlock + MAX_RANGE - 1n < latest ? this.nextBlock + MAX_RANGE - 1n : latest;
        const logs = await this.client.getContractEvents({
          address: this.address,
          abi: royaltyAbi,
          fromBlock: this.nextBlock,
          toBlock,
        });
        for (const log of logs) {
          fresh.push({
            eventName: log.eventName,
            args: log.args as Record<string, unknown>,
            blockNumber: log.blockNumber,
            transactionHash: log.transactionHash,
            logIndex: log.logIndex,
          });
        }
        this.nextBlock = toBlock + 1n;
      }
      const changed = fresh.length > 0 || this.snapshot.loading || this.snapshot.error !== null
        || this.snapshot.syncedBlock !== latest;
      if (changed) {
        this.snapshot = {
          events: fresh.length ? [...this.snapshot.events, ...fresh] : this.snapshot.events,
          syncedBlock: latest,
          loading: false,
          error: null,
          version: this.snapshot.version + (fresh.length ? 1 : 0),
        };
        this.emit();
      }
    } catch (error) {
      this.snapshot = {
        ...this.snapshot,
        loading: false,
        error: error instanceof Error ? error.message.split("\n")[0] : String(error),
      };
      this.emit();
    }
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }
}
