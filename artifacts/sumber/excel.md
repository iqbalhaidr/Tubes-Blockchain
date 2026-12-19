# Tugas Besar IF4035 Blockchain: Isi Kolom Excel

**Kelompok 5**

13523030 - Julius Arthur
13523044 - Muhammad Luqman Hakim
13523111 - Muhammad Iqbal Haidar

## Area

Digital Rights Management (DRM)

## Short Description

Sistem distribusi royalti musik pada Digital Service Provider (DSP) yang beroperasi pada jaringan blockchain privat milik konsorsium distributor, record label, publisher, dan LMK/MRO. Oracle menarik data pemutaran bertanda tangan dari DSP, lalu smart contract yang menyimpan aturan bagi hasil membagi royalti secara otomatis kepada seluruh pihak terkait (distributor, publisher, record label, LMK/MRO, artis, dan komposer). Sistem memastikan pembagian tetap tepat walaupun data pemutaran terkirim berulang atau terlambat, dan seluruh perhitungannya dapat diaudit anggota konsorsium.

## Title

Implementasi Sistem Distribusi Royalti Musik pada Platform Streaming Digital Menggunakan Smart Contract Berbasis Private Blockchain dan Integrasi Oracle untuk Verifikasi Data Pemutaran

## Reference Papers

[Folder Google Drive referensi](https://drive.google.com/drive/folders/1-GpU0HegepG1ZshLYUfmQVSrdbEDch_3?usp=sharing)

1. Ciriello, R. F., Torbensen, A. C. G., Hansen, M. R. P., & Müller-Bloch, C. (2023). Blockchain-based digital rights management systems: Design principles for the music industry. *Electronic Markets, 33*(1), Artikel 5.
2. Kapsoulis, N., Psychas, A., Palaiokrassas, G., Marinakis, A., Litke, A., Varvarigou, T., Bouchlis, C., Raouzaiou, A., Calvo, G., & Escudero Subirana, J. (2020). Consortium blockchain smart contracts for musical rights governance in a collective management organizations (CMOs) use case. *Future Internet, 12*(8), 134.
3. Arenal, A., Armuña, C., Ramos, S., Feijoo, C., & Aguado, J. M. (2024). Digital transformation, blockchain, and the music industry: A review from the perspective of performers' collective management organizations. *Telecommunications Policy, 48*(8), 102817.

## Analisis Masalah

Proses distribusi royalti dalam industri musik saat ini melibatkan rantai perantara yang panjang dan terpusat. Aliran dana bermula dari biaya langganan atau pendapatan iklan yang dibayarkan pelanggan kepada DSP seperti Spotify atau Apple Music. Secara periodik, DSP mengakumulasi data pemutaran (play-count), lalu mengirimkan dana agregat beserta laporan penggunaannya kepada distributor, record label, publisher, dan lembaga manajemen kolektif. Setelah perantara memproses data dan mengambil potongan biaya administrasi, sisa dana barulah didistribusikan kepada kreator, seperti pencipta lagu dan musisi.

Model proses bisnis ini memiliki tiga masalah utama:

1. **Distribusi yang lambat.** Rekonsiliasi data pemutaran dengan kontrak bagi hasil masih banyak dilakukan secara manual pada basis data yang terisolasi di setiap pihak, sehingga kreator menunggu berbulan-bulan untuk menerima haknya.
2. **Kurangnya transparansi.** Kreator berada di ujung rantai distribusi dan tidak memiliki akses untuk memverifikasi data dari DSP maupun perhitungan potongan dari perantara.
3. **Data pemakaian yang tidak andal.** Laporan pemutaran dapat terkirim berulang atau tiba setelah aturan bagi hasil berubah. Tanpa pengaman, royalti dapat dibayar dua kali atau dihitung dengan aturan yang keliru.

Solusi yang sudah ada belum menjawab masalah ketiga. Ciriello dkk. [1] merumuskan prinsip desain tanpa membangun kontraknya. Kapsoulis dkk. [2] membangun sistem pada jaringan konsorsium untuk konflik klaim hak, bukan untuk pembayaran. Arenal dkk. [3] menunjukkan bahwa sebagian besar proyek blockchain LMK masih berupa riset atau pilot, dengan tata kelola dan kualitas data sebagai hambatan utama.

## Problem Statement

Data pemutaran dari DSP dapat terkirim berulang atau terlambat, sedangkan aturan bagi hasil dapat berubah dari waktu ke waktu. Bagaimana desain dan implementasi sistem distribusi royalti musik berbasis private blockchain yang membagi royalti secara transparan dan konsisten dengan versi aturan bagi hasil yang berlaku, tanpa pembayaran ganda?

- **RQ1:** Apakah batch ID dan versi aturan menghasilkan pembagian yang tepat tanpa pembayaran ganda?
- **RQ2:** Bagaimana batching memengaruhi latensi dan overhead settlement?

## Blockchain Use Case

| Masalah | Properti blockchain yang menjawab | Penerapan pada sistem |
|---|---|---|
| Rekonsiliasi manual di basis data terpisah | Buku besar bersama | Seluruh anggota konsorsium membaca data karya, aturan, dan settlement yang sama |
| Perhitungan potongan tidak dapat diperiksa kreator | Eksekusi smart contract yang sama di setiap validator | Pembagian royalti dihitung kontrak, dan hasilnya disetujui minimal tiga dari empat validator |
| Laporan dan pembayaran dapat diubah sepihak | Catatan yang sulit diubah dan tanda tangan digital | Data pemakaian ditandatangani DSP, sedangkan setiap kredit tercatat sebagai event |
| Data berulang atau terlambat | State bersama yang diperiksa sebelum transaksi berlaku | Kontrak menolak batch dan data pemakaian yang pernah diproses, lalu memilih versi aturan dari periode pemutaran |
| Perubahan bagi hasil tanpa kesepakatan | Persetujuan lewat transaksi bertanda tangan | Aturan baru aktif hanya setelah disetujui seluruh penerima |

## Functional & Non Functional

**Tabel 1. Kebutuhan Fungsional**

| Kode | Deskripsi |
|---|---|
| F-01 | Mendaftarkan entitas pengguna (Kreator, Label, Publisher, Distributor, LMK) dan mengikatnya dengan wallet address di dalam jaringan konsorsium. |
| F-02 | Mendaftarkan karya musik dan aturan bagi hasilnya pada smart contract, dengan persetujuan seluruh penerima. |
| F-03 | Melakukan request ke server DSP untuk mengambil data play-count karya musik pada periode tertentu. |
| F-04 | Membungkus data dari DSP menjadi transaksi blockchain dan mengirimkannya ke smart contract. |
| F-05 | Menghitung konversi play-count menjadi nominal royalti dan mendistribusikan saldo simulasi ke akun masing-masing pihak sesuai persentase. |
| F-06 | Menyediakan dashboard bagi pengguna untuk melihat riwayat aliran dana, jumlah play-count yang tercatat, dan mutasi saldo mereka. |
| F-07 | Menolak batch dan data pemakaian yang sudah pernah diselesaikan. |
| F-08 | Menyimpan versi aturan bagi hasil dan menerapkan versi yang berlaku pada periode pemutaran. |
| F-09 | Memvalidasi jumlah bagi hasil sebesar 10.000 basis points dan menerapkan kebijakan sisa pembulatan yang tersimpan. |

**Tabel 2. Kebutuhan Non-Fungsional**

| Kode | Deskripsi |
|---|---|
| NF-01 | Arsitektur private blockchain dengan mekanisme access control, sehingga data kontrak hanya bisa dibaca dan divalidasi oleh node yang tergabung dalam konsorsium. |
| NF-02 | Node blockchain dan Oracle mendukung kontainerisasi untuk mempermudah konfigurasi dan deployment. Frontend dan backend dijalankan sebagai proses Node.js. |
| NF-03 | Oracle memiliki mekanisme otomatis untuk menarik data dari DSP, serta memiliki penanganan error jika API DSP bermasalah. |
| NF-04 | Log perhitungan dan pendistribusian royalti bersifat immutable dan dapat dilacak jejak auditnya oleh seluruh anggota konsorsium. |
| NF-05 | Waktu yang diperlukan untuk distribusi royalti dari hulu sampai hilir tidak lebih dari satu hari. |

## Blockchain Platform Selection and Justification

Platform yang dipilih adalah private Ethereum konsorsium (permissioned), dijalankan dengan client Hyperledger Besu dan konsensus QBFT. Jaringan privat dipilih karena anggota konsorsium sudah saling dikenal dan data komersialnya tidak perlu dibuka ke publik. Setiap organisasi (distributor, record label, publisher, LMK) mengoperasikan satu node validator. Blok final setelah ditandatangani minimal tiga dari empat validator, sehingga satu organisasi tidak dapat mengubah catatan royalti sendiri (NF-04) dan jaringan tetap berjalan saat satu organisasi gagal.

Kontrol akses (F-01, NF-01) diterapkan pada dua lapis. Daftar izin (allowlist) menentukan node yang boleh bergabung, sedangkan peran pada smart contract menentukan siapa yang boleh mendaftarkan DSP, mengajukan aturan, atau mengirim batch. Identitas pengguna adalah wallet address.

Ethereum dipilih karena Solidity menyediakan aritmetika integer yang diperiksa dan verifikasi tanda tangan EIP-712, sehingga perhitungan royalti dan keaslian data DSP diperiksa oleh semua validator. Gas juga menjadi ukuran overhead yang deterministik untuk RQ2. Besu dipilih karena mendukung QBFT untuk jaringan privat, sedangkan Geth versi terbaru tidak lagi mendukung konsensus Clique. Konsekuensinya, seluruh node konsorsium dapat membaca semua data kontrak, termasuk persentase bagi hasil. Hal ini sengaja diterima agar audit oleh seluruh anggota terpenuhi.

## Technology Stack

| Komponen | Teknologi | Justifikasi |
|---|---|---|
| Private chain | Hyperledger Besu 26.11.0, QBFT, Docker Compose | Konsensus dengan finalitas instan untuk jaringan privat, dan empat validator dapat dijalankan pada satu mesin. |
| Smart Contract | Solidity 0.8.38, OpenZeppelin 5.6.1, Hardhat 3 | Standar industri untuk menulis, mengamankan, menguji, dan men-deploy smart contract berbasis EVM. |
| Frontend | React 19, Vite, TypeScript, wagmi, viem, Tailwind CSS, Recharts | Membuat UI interaktif, dengan wagmi untuk koneksi wallet dan status transaksi. Data blockchain dibaca langsung lewat JSON-RPC. |
| Backend pemutaran (DSP) | Node.js, TypeScript, SQLite, viem | Menyajikan audio, menghitung pemutaran di sisi server, dan menandatangani batch EIP-712. |
| Oracle | Node.js, TypeScript, SQLite, viem, zod | Mengambil dan memvalidasi data off-chain, menyimpan antrean, lalu mengirimkannya ke blockchain. |
| Wallet | MetaMask | Wallet digital standar untuk Ethereum. Kunci privat tetap dipegang pengguna. |
| Pengujian | Hardhat Test, Node.js test runner, Slither, Python 3 | Tes otomatis, analisis statis, dan kalkulator independen untuk memeriksa hasil kontrak. |

## System Architecture

![Arsitektur sistem](../diagrams/fig1-arsitektur-final.png)

![Sequence diagram settlement](../diagrams/fig2-settlement-final.png)

Sistem terdiri atas lima komponen: Web DApp, backend pemutaran yang berperan sebagai DSP, layanan Oracle, jaringan private Ethereum (Besu dan QBFT), dan wallet MetaMask. Proses dimulai saat anggota konsorsium mendaftarkan karya dan aturan bagi hasil (split sheet) melalui Web DApp, lalu seluruh penerima menyetujuinya. Pendengar memutar lagu dari katalog, dan backend mencatat pemutaran yang memenuhi syarat, merekapnya per karya dan jam, lalu menandatanganinya sebagai batch. Oracle menarik batch secara berkala, memverifikasinya, dan mengirimkannya ke smart contract. Kontrak memeriksa ulang tanda tangan, menolak data berulang, memilih versi aturan, dan membagi royalti ke saldo masing-masing pihak. Seluruh pihak memantau saldo serta riwayat transaksi melalui Web DApp.

## Smart Contract: Properties, Method, dan Events

Seluruh logika berada pada satu kontrak `RoyaltyDistribution`, yang memakai `AccessControl` dan `EIP712` dari OpenZeppelin.

| Property | Keterangan |
|---|---|
| `participants` | Mengikat wallet address ke peran (Artist, Composer, Label, Publisher, Distributor, LMK). |
| `dsps` | Alamat penanda tangan batch, tarif per pemutaran, batas kewajaran per baris, dan saldo simulasi DSP yang didebit saat settlement. |
| `works` | Karya musik, pendaftarnya, versi aturan terakhir, dan periode terbesar yang sudah diselesaikan. |
| `_rules` | Aturan bagi hasil, bersifat append-only: perubahan selalu berupa versi baru. Memuat waktu mulai berlaku dan kebijakan residu. |
| `approvals` | Persetujuan per karya, versi, dan penerima. |
| `batches` | Bukti settlement dan kunci deduplikasi tingkat batch. |
| `usage` | Pemakaian per karya, DSP, dan periode. Sekaligus kunci deduplikasi tingkat baris. |
| `balances` | Saldo simulasi penerima. |

| Method | Pemanggil | Keterangan |
|---|---|---|
| `registerParticipant(account, role, displayName, externalId)` | Admin | Mengikat wallet address ke peran. |
| `registerDsp(dspId, name, signer, ratePerPlay, maxPlaysPerLine)` | Admin | Mendaftarkan DSP beserta alamat penanda tangan, tarif, dan batas kewajaran. |
| `fundPool(dspId, amount)` | Admin | Menambah saldo simulasi DSP. |
| `createWork(workId, isrc, iswc, title)` | Label, Publisher, Distributor | Mendaftarkan karya. |
| `proposeSplitRule(workId, shares, effectiveFrom, residualPolicy, residualAccount)` | Pendaftar karya | Membuat aturan bagi hasil versi baru berstatus `PROPOSED`. |
| `approveSplitRule(workId, version)` | Penerima | Mencatat persetujuan. Aturan menjadi `ACTIVE` setelah semua penerima setuju. |
| `submitBatch(batch, signature)` | Oracle | Memverifikasi, mendeduplikasi, menghitung, dan mengkredit secara atomik. |
| `grantRole`, `revokeRole` | Admin | Mengatur akun oracle dan admin. |
| `getSplitRule`, `resolveRule`, `residualOf`, `usageKey`, `hashBatch` | Siapa pun di jaringan | Membaca aturan, residu, dan bantuan verifikasi. |

| Event | Keterangan |
|---|---|
| `ParticipantRegistered`, `DspRegistered`, `PoolFunded`, `WorkCreated` | Pendaftaran partisipan, DSP, pengisian pool, dan karya. |
| `SplitRuleProposed`, `SplitRuleApproved`, `SplitRuleActivated` | Pengajuan, persetujuan, dan aktivasi aturan bagi hasil. |
| `UsageSettled` | Jumlah pemutaran, nilai bruto, dan versi aturan untuk satu karya dan periode. |
| `RoyaltyCredited` | Kredit untuk satu penerima. Menjadi sumber riwayat saldo. |
| `BatchSettled` | Ringkasan batch beserta digest data yang ditandatangani DSP. |

**Keamanan (OWASP Smart Contract Top 10:2026)**

| Risiko | Penerapan |
|---|---|
| SC01 Access Control | Peran Admin dan Oracle, pemeriksaan peran pendaftar karya dan penerima aturan. |
| SC02 Business Logic | Deduplikasi dua tingkat, aturan tidak berlaku surut, dan aktivasi dengan persetujuan semua penerima. |
| SC03 Price Oracle Manipulation | Kontrak memverifikasi tanda tangan DSP dan membatasi jumlah pemutaran per baris. |
| SC05 Input Validation | Validasi jumlah baris, penerima, basis points, periode, dan alamat. |
| SC07, SC09 Arithmetic dan Overflow | Perhitungan integer, residu tercatat, dan pemeriksaan bawaan Solidity 0.8. |
| SC04, SC06, SC08, SC10 | Tidak berlaku: tidak ada pinjaman, panggilan ke kontrak lain, transfer koin, maupun proxy. |

## Oracle & Off-Chain Integration

**Tugas oracle.** Oracle menarik batch data pemutaran dari API DSP setiap 60 detik, memvalidasi format dan tanda tangannya, menyimpannya ke antrean, lalu memanggil `submitBatch`. Oracle hanya mengantar data. Perhitungan royalti seluruhnya dilakukan kontrak.

**Data yang digunakan.** Jumlah pemutaran setiap karya per jam pada satu DSP. `period` adalah jumlah jam sejak Unix epoch (UTC).

| Endpoint backend | Pemakai | Fungsi |
|---|---|---|
| `GET /v1/batches?after={cursor}&limit={n}` | Oracle | Mengambil batch bertanda tangan setelah kursor. Memerlukan API key. |
| `GET /v1/tracks` | Web DApp | Katalog lagu. |
| `POST /v1/playback/sessions` | Web DApp | Membuat sesi pemutaran bertoken. |
| `GET /v1/playback/sessions/{sessionId}/audio` | Web DApp | Menyajikan audio untuk sesi tersebut. |

```json
{
  "items": [{
    "batch": {
      "batchId": "DSP01-IDA012600001-499360",
      "dspId": "DSP01",
      "lines": [{ "workId": "IDA012600001", "period": 499360, "playCount": 1 }]
    },
    "signature": "0x<ECDSA, 65 byte>"
  }],
  "nextCursor": "1"
}
```

| Kegagalan | Penanganan |
|---|---|
| API mengembalikan 5xx, timeout, atau JSON rusak | Retry sampai 3 kali dengan exponential backoff, lalu beralih ke URL cadangan jika tersedia. |
| API gagal 5 kali berturut-turut | Circuit breaker menghentikan permintaan selama 60 detik. |
| Batch tidak valid atau akan ditolak kontrak | Masuk karantina beserta alasannya, tanpa mengirim transaksi. |
| Batch pernah diproses | Dicatat `DUPLICATE` dan tidak dibayar lagi. |
| Oracle mati setelah mengirim transaksi | Hash transaksi sudah tersimpan, sehingga statusnya diperiksa saat oracle hidup kembali. |

**Mitigasi oracle manipulation.** Batch ditandatangani DSP dengan EIP-712 dan diperiksa ulang oleh kontrak, sehingga oracle yang disusupi tidak dapat mengubah angka. Tanda tangan terikat pada chain ID dan alamat kontrak agar tidak dapat dipakai di tempat lain. Hanya akun dengan peran Oracle yang dapat mengirim batch, dan jumlah pemutaran per baris dibatasi. Risiko yang tersisa adalah DSP yang sejak awal melaporkan angka keliru tetapi wajar.

## Implementation & Evaluation

**Deployment.** Sistem dijalankan pada satu mesin dengan urutan berikut:

1. Membuat genesis, kunci validator, dan allowlist, lalu menjalankan empat validator Besu dengan Docker Compose.
2. Men-deploy kontrak `RoyaltyDistribution` dengan Hardhat Ignition.
3. Menjalankan backend pemutaran, Oracle, dan Web DApp.
4. Mendaftarkan partisipan, DSP, karya, dan aturan bagi hasil melalui Web DApp.

**RQ1, ketepatan settlement.** Pengujian memakai 5 karya (masing-masing 3 atau 6 penerima) dan 100 batch sintetis berisi 500 baris, termasuk nilai kecil yang memicu pembulatan. Saldo kontrak dibandingkan dengan kalkulator integer independen dan kontrak tanpa deduplikasi.

| Skenario di jaringan Besu | Batch dikirim | Diterima | Selisih saldo (unit) |
|---|---|---|---|
| Normal, dengan 10 batch terlambat | 100 | 100 | 0 |
| Urutan acak | 100 | 100 | 0 |
| Pengiriman ulang dengan ID sama | 100 | 0 | 0 |
| Pengiriman ulang dengan ID baru | 20 | 0 | 0 |
| 10 pasang pengiriman bersamaan | 20 | 10 | 0 |
| Pembanding tanpa deduplikasi | 220 | 220 | 1.052.759 |

Pembagian selalu tepat dan tidak ada pembayaran ganda. Tanpa deduplikasi, pembayaran berlebih mencapai 117,5% dari nilai seharusnya.

**RQ2, pengaruh batching.** Sebanyak 240 baris diselesaikan dengan ukuran batch berbeda pada waktu blok 2 detik. Waktu tunggu dihitung untuk laju 5 baris per jam.

| Baris per batch | Transaksi | Gas per baris | Latensi per transaksi (s) | Waktu tunggu baris pertama (jam) |
|---|---|---|---|---|
| 1 | 240 | 220.933 | 2,00 | 0 |
| 5 | 48 | 101.265 | 2,00 | 0,8 |
| 20 | 12 | 60.714 | 2,00 | 3,8 |
| 60 | 4 | 51.716 | 2,01 | 11,8 |
| 120 | 2 | 49.486 | 2,04 | 23,8 |
| 240 | 1 | 48.405 | 2,17 | 47,8 |

Batching menurunkan gas per baris sampai 78%, tetapi manfaatnya kecil di atas 60 baris. Latensi transaksi mengikuti waktu blok, sedangkan waktu tunggu terus bertambah.

**Verifikasi kebutuhan lain**

| Aspek | Hasil |
|---|---|
| Gangguan API (F-03, NF-03) | 5xx acak, JSON rusak, perpindahan ke URL cadangan, dan API mati 60 detik: seluruh 20 batch pada tiap skenario terselesaikan. |
| Validator mati | Satu validator mati: sistem tetap berjalan. Dua validator mati: blok berhenti tanpa perubahan saldo, lalu pulih setelah validator hidup. |
| Akses jaringan (NF-01) | Node di luar allowlist tidak mendapat peer dan tidak menerima blok. |
| Jejak audit (NF-04) | Log event dari keempat validator identik. |
| Waktu distribusi (NF-05) | Batch terbit setiap jam, sehingga royalti terkredit sekitar satu jam setelah pemutaran, jauh di bawah satu hari. |
| Keamanan | 20 tes kontrak dan integrasi serta 12 tes oracle dan backend lolos, dengan cakupan baris kontrak 97,6%. Slither: 0 temuan tingkat tinggi. |
| Alur lengkap (F-01 sampai F-06) | Satu pemutaran bertarif 100 unit dengan aturan 60/40 menghasilkan kredit 60 dan 40 unit di Web DApp. |

Keterbatasan: seluruh validator berjalan pada satu mesin, dataset evaluasi bersifat sintetis, dan hanya ada satu DSP.

## Team Contribution

| NIM | Nama | Tanggung jawab utama | Bersama |
|---|---|---|---|
| 13523030 | Julius Arthur | Frontend: Web DApp dan integrasi MetaMask | Analisis, desain, laporan, User Guide, video |
| 13523044 | Muhammad Luqman Hakim | Oracle dan integrasi blockchain | Analisis, desain, laporan, User Guide, video |
| 13523111 | Muhammad Iqbal Haidar | Backend pemutaran | Analisis, desain, laporan, User Guide, video |
