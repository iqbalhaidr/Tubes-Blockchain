// Representasi data kontrak RoyaltyDistribution di sisi frontend.
// Nilai enum dan aturan validasi mengikuti smart-contract/contracts/RoyaltyDistribution.sol.
import { hexToString, isHex, stringToHex, type Address, type Hex } from "viem";

export const DEFAULT_ADMIN_ROLE: Hex = "0x0000000000000000000000000000000000000000000000000000000000000000";
export const BPS_TOTAL = 10_000;
export const MAX_RECIPIENTS = 16;
export const ZERO_ADDRESS: Address = "0x0000000000000000000000000000000000000000";

export const Role = { NONE: 0, ARTIST: 1, COMPOSER: 2, LABEL: 3, PUBLISHER: 4, DISTRIBUTOR: 5, LMK: 6 } as const;
export type RoleValue = (typeof Role)[keyof typeof Role];
export const roleLabels: Record<number, string> = {
  0: "Belum terdaftar",
  1: "Artis",
  2: "Komposer",
  3: "Label",
  4: "Publisher",
  5: "Distributor",
  6: "LMK",
};
/** Peran yang boleh memanggil createWork. */
export const WORK_REGISTRANT_ROLES: readonly number[] = [Role.LABEL, Role.PUBLISHER, Role.DISTRIBUTOR];

export const RuleStatus = { NONE: 0, PROPOSED: 1, ACTIVE: 2 } as const;
export const ruleStatusLabels: Record<number, string> = { 0: "Tidak ada", 1: "Menunggu persetujuan", 2: "Aktif" };

export const ResidualPolicy = { CARRY_FORWARD: 0, DESIGNATED_ACCOUNT: 1 } as const;
export const residualPolicyLabels: Record<number, string> = {
  0: "Carry forward (sisa pembulatan dibawa ke settlement berikutnya)",
  1: "Designated account (sisa pembulatan ke akun tertentu)",
};

// ---------- ID teks <-> bytes32 ----------
export const ID_PATTERN = /^[\x20-\x7e]{1,32}$/;

export function isValidId(value: string) {
  return ID_PATTERN.test(value);
}

/** Mengenkode ID ASCII ke bytes32 dengan padding nol di kanan, sama seperti oracle dan backend. */
export function encodeId(value: string): Hex {
  if (!isValidId(value)) throw new Error("ID harus 1–32 karakter ASCII cetak");
  return stringToHex(value, { size: 32 });
}

export function decodeId(value: Hex): string {
  if (!isHex(value)) return String(value);
  try {
    return hexToString(value, { size: 32 }).replace(/\0+$/, "");
  } catch {
    return value;
  }
}

// ---------- periode (jam UTC sejak epoch) ----------
export const HOUR_MS = 3_600_000;

export function currentPeriod(now = Date.now()) {
  return Math.floor(now / HOUR_MS);
}

export function periodToDate(period: number | bigint) {
  return new Date(Number(period) * HOUR_MS);
}

export function dateToPeriod(date: Date) {
  return Math.floor(date.getTime() / HOUR_MS);
}

// ---------- struktur hasil baca kontrak ----------
export type Participant = { role: number; registeredAt: bigint; displayName: string; externalId: string };
export type Dsp = {
  signer: Address;
  ratePerPlay: bigint;
  maxPlaysPerLine: number;
  deposited: bigint;
  remaining: bigint;
  name: string;
};
export type Work = {
  registrant: Address;
  latestVersion: number;
  maxSettledPeriod: number;
  isrc: string;
  iswc: string;
  title: string;
};
export type Share = { account: Address; bps: number };
export type SplitRule = {
  version: number;
  effectiveFrom: number;
  status: number;
  policy: number;
  residualAccount: Address;
  approvalCount: number;
  cumGross: bigint;
  shares: readonly Share[];
};

/** Urutkan penerima naik menurut alamat, sesuai syarat _validateRuleInput. */
export function sortShares<T extends { account: Address }>(shares: readonly T[]) {
  return [...shares].sort((a, b) => {
    const x = BigInt(a.account);
    const y = BigInt(b.account);
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

/**
 * Batas bawah effectiveFrom untuk versi baru. Kontrak menolak effectiveFrom <= nilai ini
 * (RetroactiveRule): maksimum dari periode yang sudah diselesaikan dan effectiveFrom versi terakhir.
 */
export function ruleFloor(work: Work, latestRule?: SplitRule) {
  let floor = work.maxSettledPeriod;
  if (latestRule && latestRule.effectiveFrom > floor) floor = latestRule.effectiveFrom;
  return floor;
}
