# Revisi: Pindah dari Hyperledger Fabric ke Private Ethereum

Kelompok 5, 6 November 2026. Dokumen ini berisi daftar bagian yang harus diganti. Berkas versi Fabric tidak diubah dan tetap ada sebagai arsip.

| Berkas baru | Menggantikan |
|---|---|
| `[Excel] Jawaban v2 (Private Ethereum) - Technology Stack, Smart Contract, Implementation & Evaluation.md` | `[Excel] Jawaban - ...md` |
| `[Paper] Jawaban v2 (Private Ethereum) - Introduction, Related Works, Methodology, References.md` | `[Paper] Jawaban - ...md` |
| `[README] Jawaban v2 (Private Ethereum) - Deskripsi Aplikasi.md` | Bagian Deskripsi Aplikasi pada `README.md` |
| `diagrams/fig1-arsitektur-ethereum.{png,svg}`, `diagrams/fig2-settlement-ethereum.{png,svg}` | `diagrams/fig1-arsitektur.*`, `diagrams/fig2-settlement.*` |

## Stack yang dipilih

**Hyperledger Besu + QBFT, 4 validator di Docker Compose. Pengembangan memakai Hardhat, wallet memakai MetaMask.**

| Opsi | Kondisi per 6 November 2026 | Keputusan |
|---|---|---|
| Besu + QBFT | Aktif (26.11.0, rilis 2 November 2026). QBFT adalah konsensus yang direkomendasikan Besu untuk jaringan privat, dan ada panduan resminya. Sudah saya jalankan di mesin ini. | **Dipilih** |
| Geth (tautan pada spesifikasi) | Sejak v1.14 tidak bisa lagi menjadi penanda tangan Clique. Jaringan privat multi-node harus berpasangan dengan consensus client, sedangkan `--dev` hanya satu node. | Tidak cocok untuk konsorsium 4 organisasi |
| Hardhat node | Simulator satu proses, sangat cepat | Hanya untuk pengembangan dan tes |
| `@consensys/besu-dev-quickstart` | Aktif, tetapi jaringannya memuat komponen lain dan menyarankan memori Docker 6 GB | Dipakai sebagai rujukan konfigurasi saja |
| GoQuorum, Polygon Edge (opsi pada spesifikasi) | Repository sudah diarsipkan | Tidak dipakai |
| Truffle, Ganache | Repository sudah diarsipkan | Memakai Hardhat |

## Yang harus diganti

### Excel di Teams

| Kolom | Yang diganti | Sumber |
|---|---|---|
| Blockchain Platform Selection and Justification | **Seluruh paragraf.** Isi lama (MSP, CA, Channels, PDC) tidak berlaku lagi. Salah rujuk NF-05 ikut hilang. | Excel v2, bagian pertama |
| Technology Stack | Isi kolom, termasuk baris Backend yang kini "tidak ada server aplikasi" | Excel v2 |
| System Architecture | Satu frasa "(Hyperledger Fabric)" pada paragraf, gambar arsitektur, dan sequence diagram | Excel v2 dan `diagrams/` |
| Smart Contract: Properties & Method | Isi kolom, ditulis ulang untuk Solidity | Excel v2 |
| Implementation & Evaluation | Isi kolom. Skenario E1 tetap, sedangkan deployment dan metrik E2 sampai E5 berubah. | Excel v2 |
| Functional | F-02: ganti "Membuat smart contract baru untuk suatu karya musik" menjadi "Mendaftarkan karya musik dan aturan bagi hasilnya pada smart contract", karena satu kontrak dipakai untuk semua karya | Saran saya |
| Non-Functional | NF-02: hapus "backend", lalu sebut Mock DSP | Saran saya |

### Paper

| Bagian | Yang diganti |
|---|---|
| Introduction | Hanya kontribusi 1 dan 4 |
| Related Works | B (satu kalimat tambahan), C (akhir kalimat Cherdakov), D (ditulis ulang), baris "Karya ini" pada Tabel I |
| Methodology | A sampai G, kecuali rumus pada E. Gambar 1, Gambar 2, Tabel II, Tabel III, dan listing JSON semuanya baru. |
| References | **Dihapus:** Thakkar, Chacko, Androulaki, dokumen *read-write set*, Sharma, RFC 8032. **Ditambah:** Fan (Besu), iBatch, dokumen Besu, Yellow Paper, Slither, EIP-712. Penomoran berubah sejak [14]. Total tetap 21. |

### README

Bagian Deskripsi Aplikasi. **`README.md` di repo belum saya ubah**, karena revisi diminta di berkas baru. Isinya masih menyebut Hyperledger Fabric dan wallet X.509 sampai teks barunya disalin.

### Struktur repository saat implementasi

- `frontend/gateway/` tidak diperlukan lagi.
- `smart-contract/chaincode/` diganti `smart-contract/contracts/`, ditambah `hardhat.config.ts`. Ini memenuhi syarat "Konfigurasi Hardhat/Truffle".
- Fablo diganti `smart-contract/network/` berisi genesis dan Docker Compose Besu.

## Yang tidak berubah

- Problem statement, RQ1, dan RQ2 usulan Pak Hari.
- Deduplikasi dua tingkat, versi aturan menurut periode pemutaran, basis points 10.000, dua kebijakan residu beserta contoh angkanya.
- Skenario S1 sampai S5, kalkulator Python independen, dan kontrak pembanding tanpa dedup.
- Tugas oracle, endpoint Mock DSP, retry, circuit breaker, URL cadangan, dan antrean persisten.
- Saldo simulasi tanpa penarikan.
- Analisis Masalah, Short Description, dan Reference Papers di Excel.

## Perubahan desain karena platform berbeda

| Aspek | Fabric | Ethereum |
|---|---|---|
| Smart contract | Chaincode Go `royalty-cc` | Solidity `RoyaltyDistribution` |
| Identitas | X.509, MSP, CA; pengguna mendaftar sendiri | *Wallet address*; admin LMK yang mendaftarkan |
| Peran | Atribut sertifikat yang dicocokkan dengan MSP | OpenZeppelin `AccessControl` dan enum `Role` |
| Wallet | Dibuat sendiri di browser (*offline signing*) | MetaMask |
| Backend | Gateway API | Tidak ada, DApp langsung ke JSON-RPC |
| Konsensus | Endorsement `MAJORITY`, Raft 3 node | QBFT, 3 dari 4 validator |
| Kontainer | Sekitar 24 | 7 |
| Tanda tangan DSP | Ed25519 atas *byte* payload JSON | ECDSA EIP-712 atas struct batch |
| Format `period` | `YYYYMMDDHH` | Jam sejak Unix epoch. Periode masa depan kini bisa ditolak, sehingga satu baris keliru tidak bisa memblokir pembaruan aturan karya itu. |
| Riwayat saldo | `GetHistoryForKey` | Event `RoyaltyCredited` lewat `eth_getLogs` |
| Event | Satu per transaksi | Banyak per transaksi |
| Akumulasi kredit | Di memori karena tanpa *read-your-writes* | Langsung ditulis |
| Residu | `Accrual.paid[]` disimpan | Cukup menyimpan `cumGross`, sisanya dihitung |
| Batas baris per batch | 500 | 240 |
| Overhead RQ2 | Definisi sendiri (penulisan *key-value*, ukuran *ledger*) | Gas per baris |
| Faktor kedua E2 | `BatchTimeout` 2 s dan 500 ms | `blockperiodseconds` 2 s dan 1 s |
| Kasus batas nomor 5 | *Overflow* `uint64` | Periode masa depan. *Overflow* pindah ke E4. |
| Konflik MVCC | Metrik E2 | Dihapus, karena EVM mengeksekusi transaksi berurutan |

## Konsekuensi baru yang perlu diketahui

1. **ADMIN kini satu akun LMK.** Pada Fabric, pemetaan peran dilindungi persetujuan *lifecycle* antarorganisasi. Di sini, akun admin bisa mendaftarkan DSP palsu atau mengganti oracle. Saya menuliskannya sebagai keterbatasan di paper. *Multisig* bisa menjadi pekerjaan lanjutan.
2. **Perbaikan kontrak berarti deploy ulang.** Tidak ada pola *proxy*, sehingga data lama harus dimigrasi. Ini sengaja dipilih agar lebih sederhana dan menghindari risiko SC10.
3. **Transaksi yang ditolak tetap masuk blok.** Berbeda dengan Fabric, transaksi gagal tercatat dengan status gagal dan memakai gas. Karena koin tidak bernilai, dampaknya hanya pada skenario pengiriman bersamaan di E1.
4. **Membaca data dibatasi di tingkat jaringan.** Siapa pun yang bisa menjangkau port RPC bisa membaca seluruh data, jadi NF-01 dipenuhi lewat *allowlist* node dan port RPC yang tidak dibuka keluar.
5. **Bonus bertambah.** Optimasi gas dan token OpenZeppelin kini relevan, selain Deployment Otomatis.

## Bukti stack ini berjalan

Saya menjalankan prototipe kontrak sekali pakai pada 4 validator Besu di mesin ini. Prototipe ini tidak masuk repo, bukan implementasi final, dan angkanya **bukan hasil evaluasi**. Kontainer dan image sudah dihapus setelah selesai. Kode dan data mentahnya ada di `tools/prototype-feasibility/`.

| Yang diuji | Hasil |
|---|---|
| Jaringan 4 validator QBFT | Berjalan dengan panduan resmi. Tiap node terhubung ke 3 node lain, memakai sekitar 300 MB memori, dan data tiap node sekitar 75 MB setelah sekitar 370 blok |
| Logika kontrak | 15 tes lolos, cakupan baris 85,5%, ukuran kontrak 12,5 KB dari batas 24,6 KB |
| Contoh angka di dokumen | Residu 3/2/1 lalu 5/3/2, 4/2/1 lalu 7/2/1, 333/333/333 residu 1, dan 1000/0/0 semuanya cocok |
| Replay dan versi aturan | ID sama, ID baru dengan isi sama, baris ganda, dan aturan berlaku surut semuanya ditolak. Batch terlambat memakai versi periodenya. Kontrak tanpa dedup membayar ganda |
| Tanda tangan | Isi diubah, tanda tangan untuk kontrak lain, untuk jaringan lain, dan bentuk *malleable* semuanya ditolak |
| Gas per baris | 220.932 pada `L = 1`, turun menjadi 48.405 pada `L = 240`. Transaksi terbesar 11,6 juta gas, jauh di bawah batas blok 100 juta |
| Hardhat dan Besu | Gas per baris sama. Total berbeda kurang dari 0,001% karena isi tanda tangan berubah |
| Latensi per transaksi | Sekitar 2,0 s pada blok 2 s dan sekitar 1,0 s pada blok 1 s. Satu kali `L = 240`: 2,4 s dan 1,7 s |
| Pengiriman bersamaan | Dua oracle dalam blok yang sama: satu sukses, satu gagal tanpa event, saldo naik sekali |
| Dekode error | Simulasi membaca `DuplicateBatch` dan `DuplicateUsage` dengan benar |
| Audit | `eth_getLogs` dari keempat validator menghasilkan data identik |
| Satu validator mati | Transaksi tetap masuk blok |
| Dua validator mati | Blok berhenti selama 30 s pengamatan dan saldo tidak berubah. Sekitar 68 s setelah validator hidup lagi, transaksi yang tertunda masuk blok |
| Node di luar *allowlist* | 0 peer dan tetap di blok 0 |
| Hardhat Ignition | Deployment ke Besu selesai sekitar 4 detik, setelah pengaturan pada catatan Excel v2 |
| Slither | 0 High, 9 Medium, 4 Low. Sudah diperiksa, tidak ada yang berbahaya untuk desain ini |
| RPC untuk MetaMask | `eth_chainId`, `eth_gasPrice`, `eth_maxPriorityFeePerGas`, `eth_feeHistory`, dan CORS merespons dengan benar |

**Belum diuji:** MetaMask di browser, frontend asli, layanan Oracle dan Mock DSP asli, Playwright, jaringan di beberapa mesin, serta satu putaran E1 dan E2 lengkap.
