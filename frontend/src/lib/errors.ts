import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

const messages: Record<string, string> = {
  AccessControlUnauthorizedAccount: "Akun tidak memiliki peran yang dibutuhkan (mis. admin atau oracle).",
  AccessControlBadConfirmation: "Konfirmasi peran tidak sesuai.",
  InvalidInput: "Masukan tidak valid (alamat nol, nilai nol, atau peran kosong).",
  AlreadyRegistered: "Alamat ini sudah terdaftar sebagai partisipan.",
  NotRegistered: "Salah satu akun belum terdaftar sebagai partisipan.",
  Forbidden: "Akun Anda tidak berhak melakukan aksi ini.",
  AlreadyExists: "ID sudah dipakai.",
  UnknownId: "ID tidak dikenal oleh kontrak.",
  InvalidShares: "Pembagian tidak valid: total harus 100% (10.000 bps), tiap bagian > 0, tanpa akun ganda, maks. 16 penerima.",
  RetroactiveRule: "Aturan tidak boleh berlaku surut. Pilih periode mulai setelah periode yang sudah diselesaikan dan setelah versi terakhir.",
  RuleNotProposed: "Versi aturan ini tidak sedang menunggu persetujuan.",
  AlreadyApproved: "Anda sudah menyetujui versi ini.",
  InvalidBatch: "Batch kosong.",
  BatchTooLarge: "Batch melebihi batas baris.",
  BadSignature: "Tanda tangan DSP tidak valid.",
  DuplicateBatch: "Batch ini sudah diselesaikan.",
  InvalidLine: "Baris pemakaian tidak valid.",
  ImplausibleCount: "Jumlah pemutaran melebihi batas kewajaran DSP.",
  DuplicateUsage: "Pemakaian karya pada periode ini sudah diselesaikan.",
  NoActiveRule: "Belum ada aturan bagi hasil aktif untuk periode tersebut.",
  PoolInsufficient: "Saldo pool DSP tidak mencukupi.",
};

/** Ubah error viem/MetaMask menjadi pesan singkat berbahasa Indonesia. */
export function describeError(error: unknown): string {
  if (error instanceof BaseError) {
    const rejected = error.walk((e) => e instanceof UserRejectedRequestError);
    if (rejected) return "Transaksi dibatalkan di MetaMask.";
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName;
      if (name) {
        const args = reverted.data?.args?.length ? ` (${reverted.data.args.map(String).join(", ")})` : "";
        return `${messages[name] ?? "Kontrak menolak transaksi."} [${name}${args}]`;
      }
      if (reverted.reason) return `Kontrak menolak transaksi: ${reverted.reason}`;
    }
    return error.shortMessage || error.message;
  }
  if (error instanceof Error) return error.message;
  return String(error);
}
