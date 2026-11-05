# [README] Jawaban v2 (Private Ethereum): Deskripsi Aplikasi

Pengganti bagian "Deskripsi Aplikasi" pada `README.md` di root repository, yang saat ini masih menyebut Hyperledger Fabric. `README.md` belum saya ubah. Salin teks di bawah garis ini.

---

## Deskripsi Aplikasi
Sistem distribusi royalti musik berbasis private Ethereum (Hyperledger Besu dengan konsensus QBFT) untuk konsorsium distributor, record label, publisher, dan LMK/MRO. Layanan oracle menarik data pemutaran dari API Digital Service Provider (DSP), lalu mengirimkannya ke smart contract yang memverifikasi tanda tangan DSP, menghitung royalti, dan mengkreditkannya ke saldo setiap penerima (artis, komposer, label, publisher, distributor, dan LMK) sesuai aturan bagi hasil yang berlaku.

Fokus utama aplikasi adalah ketepatan pembayaran ketika data pemutaran terkirim berulang atau terlambat:

- **Tidak ada pembayaran ganda.** Batch dengan ID yang sama, atau data pemakaian yang sama dengan ID baru, ditolak oleh smart contract.
- **Aturan bagi hasil berversi.** Batch yang terlambat dihitung dengan versi aturan yang berlaku pada periode pemutarannya. Versi baru aktif setelah disetujui seluruh penerima dan tidak dapat berlaku surut.
- **Perhitungan integer yang dapat diaudit.** Bagi hasil memakai basis points berjumlah 10.000, dan kebijakan sisa pembulatan tersimpan pada setiap versi aturan.
- **Oracle yang tahan gagal.** Kegagalan API DSP ditangani dengan retry dan fallback, dan data yang dikirim diverifikasi lewat tanda tangan DSP.
- **Web DApp per peran.** Pengguna terhubung lewat MetaMask untuk mengirim transaksi, melihat status transaksi dan hasil query, serta menelusuri saldo, riwayat batch, dan jejak audit.

Proyek ini adalah Tugas Besar IF4035 Blockchain. DSP disimulasikan dengan mock API, dan saldo memakai unit simulasi, bukan uang nyata.
