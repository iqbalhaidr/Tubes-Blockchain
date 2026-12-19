import { useQuery } from "@tanstack/react-query";
import { decodeEventLog, decodeFunctionData, isHash, type Hex } from "viem";
import { AddressLabel, Badge, Card, Empty, Notice, PageHeader, Table, Td } from "../components/ui";
import { royaltyAbi } from "../contract/abi";
import { decodeId } from "../contract/model";
import { useApp } from "../lib/app";
import { formatDateTime } from "../lib/format";

/** Format argumen event/fungsi: bytes32 berisi ID ASCII ditampilkan sebagai teks. */
function show(value: unknown): string {
  if (typeof value === "bigint") return value.toLocaleString("id-ID");
  if (typeof value === "string" && /^0x[0-9a-fA-F]{64}$/.test(value)) {
    const text = decodeId(value as Hex);
    return text && /^[\x20-\x7e]+$/.test(text) && text !== value ? `${text}  (${value})` : value;
  }
  if (Array.isArray(value)) return `[${value.map(show).join(", ")}]`;
  if (value && typeof value === "object") {
    return `{ ${Object.entries(value).map(([k, v]) => `${k}: ${show(v)}`).join(", ")} }`;
  }
  return String(value);
}

/** Detail transaksi dan log event dari Besu (pengganti block explorer). */
export function TxPage({ hash }: { hash: string }) {
  const { client, config } = useApp();
  const tx = useQuery({
    queryKey: ["tx", hash],
    enabled: isHash(hash),
    queryFn: async () => {
      const [transaction, receipt] = await Promise.all([
        client.getTransaction({ hash: hash as Hex }),
        client.getTransactionReceipt({ hash: hash as Hex }),
      ]);
      const block = await client.getBlock({ blockNumber: receipt.blockNumber });
      return { transaction, receipt, block };
    },
  });

  if (!isHash(hash)) return <Notice tone="red">Hash transaksi tidak valid.</Notice>;

  const call = (() => {
    if (!tx.data || tx.data.transaction.to?.toLowerCase() !== config.contractAddress.toLowerCase()) return undefined;
    try {
      return decodeFunctionData({ abi: royaltyAbi, data: tx.data.transaction.input });
    } catch {
      return undefined;
    }
  })();

  return (
    <>
      <PageHeader title="Detail Transaksi" description={<span className="break-all font-mono">{hash}</span>} />
      {tx.isLoading && <p className="text-sm text-slate-500">Memuat dari Besu…</p>}
      {tx.isError && <Notice tone="red">Transaksi tidak ditemukan atau belum masuk blok.</Notice>}
      {tx.data && (
        <div className="space-y-6">
          <Card title="Ringkasan">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
              <dt className="text-slate-500">Status</dt>
              <dd>{tx.data.receipt.status === "success" ? <Badge tone="green">Sukses</Badge> : <Badge tone="red">Gagal (reverted)</Badge>}</dd>
              <dt className="text-slate-500">Blok</dt>
              <dd>#{tx.data.receipt.blockNumber.toString()} · {formatDateTime(tx.data.block.timestamp)}</dd>
              <dt className="text-slate-500">Dari</dt>
              <dd><AddressLabel address={tx.data.transaction.from} showRole /></dd>
              <dt className="text-slate-500">Ke</dt>
              <dd>{tx.data.transaction.to ? <AddressLabel address={tx.data.transaction.to} /> : "Pembuatan kontrak"}</dd>
              <dt className="text-slate-500">Gas terpakai</dt>
              <dd>{tx.data.receipt.gasUsed.toLocaleString("id-ID")}</dd>
              <dt className="text-slate-500">Fungsi</dt>
              <dd className="font-mono text-xs">{call ? call.functionName : tx.data.transaction.to ? "–" : "constructor"}</dd>
            </dl>
            {call?.args && (
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                {call.args.map((a, i) => `${i}: ${show(a)}`).join("\n")}
              </pre>
            )}
          </Card>
          <Card title="Log event" subtitle={`${tx.data.receipt.logs.length} log di receipt`}>
            {tx.data.receipt.logs.length === 0 ? <Empty>Tidak ada log.</Empty> : (
              <Table head={["#", "Event", "Argumen"]}>
                {tx.data.receipt.logs.map((log) => {
                  let decoded: { eventName: string; args: unknown } | undefined;
                  try {
                    decoded = decodeEventLog({ abi: royaltyAbi, data: log.data, topics: log.topics }) as typeof decoded;
                  } catch {
                    decoded = undefined;
                  }
                  return (
                    <tr key={log.logIndex}>
                      <Td>{log.logIndex}</Td>
                      <Td className="font-medium">{decoded?.eventName ?? "Tidak dikenal"}</Td>
                      <Td>
                        <pre className="whitespace-pre-wrap break-all font-mono text-xs">
                          {decoded?.args && typeof decoded.args === "object"
                            ? Object.entries(decoded.args as Record<string, unknown>).map(([k, v]) => `${k}: ${show(v)}`).join("\n")
                            : log.topics.join("\n")}
                        </pre>
                      </Td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
