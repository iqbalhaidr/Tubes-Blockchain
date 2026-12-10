import {
  BaseError,
  ContractFunctionRevertedError,
  TransactionNotFoundError,
  TransactionReceiptNotFoundError,
  WaitForTransactionReceiptTimeoutError,
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeFunctionData,
  http,
  isAddressEqual,
  keccak256,
  zeroAddress,
  type Abi,
  type Address,
  type Hash,
  type Hex,
  type Transport,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { encodeId, usageTypedData, type BatchDomain, type BatchItem } from "./batch.ts";
import type { SignedTransaction } from "./store.ts";

interface Receipt {
  hash: Hash;
  success: boolean;
  blockNumber: bigint;
  gasUsed: bigint;
}

export interface RoyaltyChain {
  domain: BatchDomain;
  readDsp(dspId: string): Promise<{ signer: Address; maxPlaysPerLine: number } | undefined>;
  settledDigest(batchId: string): Promise<Hex | undefined>;
  simulate(item: BatchItem): Promise<string | undefined>;
  sign(item: BatchItem): Promise<SignedTransaction>;
  send(raw: Hex): Promise<Hash>;
  receipt(hash: Hash): Promise<Receipt | undefined>;
  waitReceipt(hash: Hash): Promise<Receipt | undefined>;
  knowsTransaction(hash: Hash): Promise<boolean>;
  confirmedNonce(): Promise<number>;
}

interface ChainOptions {
  chainId: number;
  rpcUrl: string;
  contractAddress: Address;
  privateKey: Hex;
  abi: Abi;
  transport?: Transport;
  receiptTimeoutMs: number;
}

export function createRoyaltyChain(options: ChainOptions) {
  const { abi, chainId, contractAddress, rpcUrl } = options;
  const account = privateKeyToAccount(options.privateKey);
  const chain = defineChain({
    id: chainId,
    name: "Royalty Private Ethereum",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  });
  // Untuk pengiriman, kalau hasil RPC ambigu, antrean akan merekonsiliasi hash sebelum kirim ulang.
  const transport = options.transport ?? http(rpcUrl, { timeout: 5_000, retryCount: 0 });
  const client = createPublicClient({ chain, transport, pollingInterval: 500 });
  const wallet = createWalletClient({ account, chain, transport });
  const domain = { chainId, verifyingContract: contractAddress };
  const contract = { abi, address: contractAddress } as const;
  const argsFor = (item: BatchItem) => [usageTypedData(domain, item.batch).message, item.signature] as const;

  function toReceipt(receipt: { transactionHash: Hash; status: string; blockNumber: bigint; gasUsed: bigint }) {
    return {
      hash: receipt.transactionHash,
      success: receipt.status === "success",
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed,
    };
  }

  return {
    domain,
    accountAddress: account.address,
    async check() {
      if (await client.getChainId() !== chainId) throw new Error("UnexpectedChainId");
      if (!await client.getCode({ address: contractAddress })) throw new Error("ContractNotFound");
      const role = await client.readContract({ ...contract, functionName: "ORACLE_ROLE" });
      if (!await client.readContract({ ...contract, functionName: "hasRole", args: [role, account.address] })) {
        throw new Error("MissingOracleRole");
      }
      return (await client.getBlock({ blockNumber: 0n })).hash;
    },
    async readDsp(dspId: string) {
      const [signer, , maxPlaysPerLine] = await client.readContract({
        ...contract, functionName: "dsps", args: [encodeId(dspId)],
      }) as readonly [Address, bigint, number, bigint, bigint, string];
      if (!isAddressEqual(signer, zeroAddress)) return { signer, maxPlaysPerLine };
    },
    async settledDigest(batchId: string) {
      const [, digest, , settledAt] = await client.readContract({
        ...contract, functionName: "batches", args: [encodeId(batchId)],
      }) as readonly [Hex, Hex, Address, bigint, number, bigint, bigint];
      if (settledAt !== 0n) return digest;
    },
    async simulate(item: BatchItem) {
      try {
        await client.simulateContract({
          ...contract, account, functionName: "submitBatch", args: argsFor(item),
        });
      } catch (error) {
        const revert = error instanceof BaseError && error.walk(
          (cause) => cause instanceof ContractFunctionRevertedError,
        );
        if (revert instanceof ContractFunctionRevertedError) return revert.data?.errorName ?? "ContractReverted";
        throw error;
      }
    },
    async sign(item: BatchItem) {
      const data = encodeFunctionData({ abi, functionName: "submitBatch", args: argsFor(item) });
      const request = await wallet.prepareTransactionRequest({ to: contractAddress, data });
      const raw = await wallet.signTransaction(request);
      return { raw, hash: keccak256(raw), nonce: request.nonce };
    },
    send: (serializedTransaction: Hex) => client.sendRawTransaction({ serializedTransaction }),
    async receipt(hash: Hash) {
      try {
        return toReceipt(await client.getTransactionReceipt({ hash }));
      } catch (error) {
        if (!(error instanceof TransactionReceiptNotFoundError)) throw error;
      }
    },
    async waitReceipt(hash: Hash) {
      try {
        return toReceipt(await client.waitForTransactionReceipt({
          hash, timeout: options.receiptTimeoutMs, checkReplacement: false,
        }));
      } catch (error) {
        if (!(error instanceof WaitForTransactionReceiptTimeoutError)) throw error;
      }
    },
    async knowsTransaction(hash: Hash) {
      try {
        await client.getTransaction({ hash });
        return true;
      } catch (error) {
        if (error instanceof TransactionNotFoundError) return false;
        throw error;
      }
    },
    confirmedNonce: () => client.getTransactionCount({ address: account.address, blockTag: "latest" }),
  } satisfies RoyaltyChain & { accountAddress: Address; check(): Promise<Hash | null> };
}
