import { periodToDate } from "../contract/model";

const integer = new Intl.NumberFormat("id-ID");

/** Format bigint tanpa kehilangan presisi (Intl menerima bigint). */
export function formatUnits(value: bigint | number | undefined) {
  if (value === undefined) return "–";
  return integer.format(value);
}

export function shortHex(value: string | undefined, head = 6, tail = 4) {
  if (!value) return "–";
  if (value.length <= head + tail + 2) return value;
  return `${value.slice(0, head + 2)}…${value.slice(-tail)}`;
}

const dateTime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });
const utcHour = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});

export function formatDateTime(date: Date | number | bigint | undefined) {
  if (date === undefined) return "–";
  const value = typeof date === "bigint" ? new Date(Number(date) * 1000) : date;
  return dateTime.format(value);
}

/** Periode kontrak (jam UTC) ditampilkan dalam waktu lokal, dengan UTC sebagai keterangan. */
export function formatPeriod(period: number | bigint) {
  const date = periodToDate(period);
  return `${dateTime.format(date)}`;
}

export function formatPeriodUtc(period: number | bigint) {
  return `${utcHour.format(periodToDate(period))} UTC`;
}

export function formatBps(bps: number) {
  return `${(bps / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
}

/** Nilai input <input type="datetime-local"> untuk tanggal tertentu (waktu lokal). */
export function toDateTimeLocal(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
