# Distribusi Royalti Musik yang Idempoten pada Private Ethereum dengan Oracle Bertanda Tangan

Julius Arthur (13523030), Muhammad Luqman Hakim (13523044), Muhammad Iqbal Haidar (13523111)

Program Studi Teknik Informatika, Institut Teknologi Bandung, Bandung, Indonesia

## Abstract

Distribusi royalti musik bergantung pada laporan pemutaran dari luar blockchain yang dapat terkirim berulang atau terlambat, sedangkan aturan bagi hasil dapat berubah. Penelitian ini merancang dan mengimplementasikan dApp distribusi royalti pada *private* Ethereum (Hyperledger Besu, QBFT) dengan empat validator. *Smart contract* menolak data berulang melalui *batch ID* dan kunci pemakaian, memilih versi aturan dari periode pemutaran, dan menyimpan residu pembulatan. Oracle menarik batch bertanda tangan EIP-712 dari backend pemutaran serta menangani kegagalan API. Pada 100 batch sintetis (500 baris), saldo seluruh penerima cocok dengan perhitungan integer independen, dan 120 pengiriman ulang ditolak seluruhnya. Kontrak pembanding tanpa deduplikasi membayar berlebih 117,5% dari nilai bruto. Penggabungan 240 baris dalam satu transaksi menurunkan gas per baris sebesar 78% dibandingkan satu baris per transaksi, tetapi manfaatnya sudah kecil di atas 60 baris, sedangkan waktu tunggu pengumpulan terus bertambah. Hasil ini menunjukkan bahwa pengiriman *at-least-once* dapat dibuat berdampak tepat satu kali pada saldo tanpa mempercayai oracle untuk kebenaran data.

**Keywords:** blockchain, dApps, oracle, royalti musik, smart contract

## Introduction

Layanan *streaming* kini menyumbang sekitar tiga perempat pendapatan musik rekaman [1]. Namun, distribusi royalti masih melewati rantai yang panjang. *Digital Service Provider* (DSP) mengakumulasi data pemutaran, lalu mengirim laporan dan dana agregat kepada distributor, *record label*, *publisher*, dan lembaga manajemen kolektif (LMK) sebelum dana sampai ke kreator. Setiap pihak merekonsiliasi laporan dengan basis data dan kontraknya masing-masing, sehingga pembayaran tertunda, sebagian salah alokasi, dan kreator sulit memverifikasi perhitungannya [1], [2]. Royalti yang tidak teralokasi diperkirakan melebihi satu miliar dolar AS per tahun [2]. Di Indonesia, pengelolaan royalti telah diatur melalui UU No. 28 Tahun 2014 dan PP No. 56 Tahun 2021, tetapi pelacakannya masih banyak bergantung pada pelaporan manual [3].

Upaya membangun basis data hak global secara terpusat berulang kali gagal karena persoalan tata kelola, pendanaan, dan insentif [1], [2], [4]. Blockchain diusulkan sebagai alternatif karena menyediakan buku besar bersama, jejak audit yang sulit diubah, dan eksekusi aturan yang sama bagi semua pihak [2], [4]. Model *permissioned* sesuai karena anggotanya dikenal dan data komersial tidak perlu dibuka ke publik [4]. Penelitian ini tidak mengklaim menyelesaikan masalah metadata dan tata kelola yang menjadi hambatan utama adopsi [1]. Fokusnya adalah ketepatan penyelesaian pembayaran (*settlement*) setelah aturan disepakati dan data pemakaian diterima.

Aspek tersebut belum banyak diuji, padahal data pemakaian dikirim melalui saluran yang tidak andal. *Batch* dapat terkirim berulang akibat *retry*, atau tiba setelah aturan bagi hasil berubah. Tanpa pengaman, pengiriman ulang menyebabkan pembayaran ganda, data terlambat dihitung dengan versi aturan yang keliru, dan pembulatan integer meninggalkan sisa yang tidak tercatat. Literatur yang ada lebih banyak membahas prinsip desain [2], registrasi dan konflik klaim hak [4], atau pembayaran di jaringan publik [5], [6].

Penelitian ini menjawab dua pertanyaan. RQ1: apakah *batch ID* dan versi aturan menghasilkan pembagian yang tepat tanpa pembayaran ganda? RQ2: bagaimana *batching* memengaruhi latensi dan *overhead* settlement? Kontribusinya adalah: (1) *smart contract* Solidity yang idempoten melalui *batch ID* dan kunci pemakaian, dengan versi aturan yang ditentukan dari periode pemutaran; (2) kebijakan residu pembulatan yang tersimpan dan dapat diaudit; (3) oracle yang memverifikasi tanda tangan DSP dan menangani kegagalan API; dan (4) implementasi *end-to-end* beserta evaluasinya di jaringan Besu empat validator.

## Related Works

### A. Kajian Desain dan Adopsi

Ciriello dkk. [2] merumuskan prinsip desain DRM terdesentralisasi: metadata pada buku besar bersama, validasi metadata melalui konsensus pada blockchain *permissioned*, dan pembayaran royalti otomatis melalui *smart contract*. Prinsip ini dievaluasi secara konseptual oleh pakar dan belum diimplementasikan; penulisnya menyebut perancangan *smart contract* royalti sebagai agenda riset tersendiri. Arenal dkk. [1] memetakan proyek blockchain LMK periode 2017–2022 dan menyurvei sepuluh eksekutif LMK. Sebagian besar proyek masih berupa riset atau pilot, dan responden menilai tata kelola serta kualitas data sebagai hambatan utama. Temuan ini membatasi klaim kami: sistem menjaga ketepatan perhitungan atas data yang masuk, bukan kebenaran data itu sendiri.

### B. Sistem Hak Musik

Kapsoulis dkk. [4] membangun aplikasi *end-to-end* di Quorum (IBFT) pada jaringan Alastria untuk mendeteksi konflik klaim hak. Dari sisi platform, karya tersebut paling dekat dengan penelitian ini karena sama-sama memakai Ethereum *permissioned* dengan konsensus keluarga BFT. Pemrosesan 10.000 klaim memerlukan sekitar 10 jam (±3,7 detik per klaim), dan interaksi dengan sumber data eksternal masih menjadi rencana lanjutan. Xiao dkk. [7] memadukan Fabric dan *edge computing* untuk penyimpanan bukti hak cipta berbasis sidik audio. Keduanya menangani registrasi hak, bukan pembayaran berbasis pemakaian.

### C. Pembayaran Royalti Otomatis

BMCProtector [5] memakai Ethereum untuk pengelolaan hak cipta dan pembayaran royalti otomatis, disertai enkripsi, *watermarking*, dan mekanisme *versioning* untuk mengoreksi data kontrak. Halgamuge dan Guruge [6] memanfaatkan *smart contract* di blockchain publik untuk skema imbalan yang menekan unduhan ilegal. Karya terdekat dari sisi komponen adalah Cherdakov dkk. [8]: kontrak di Polygon mengambil jumlah pemutaran melalui Chainlink dan mendukung perubahan persentase, tetapi evaluasinya berfokus pada konsumsi gas dan tidak membahas pengiriman ulang atau data terlambat. DeRo [9] mengusulkan blockchain *permissioned* PBFT dengan verifikasi multi-sumber dan *batch processing*, tetapi masih berupa arsitektur konseptual. Choi dkk. [10] membuat prototipe Fabric yang membuktikan konsistensi penerapan aturan settlement secara privat dengan *zero-knowledge proof*; data sintetisnya secara eksplisit belum mencakup anomali seperti pemutaran duplikat.

### D. Oracle dan Kinerja Private Ethereum

Literatur oracle menegaskan bahwa kontrak bergantung pada oracle untuk data eksternal, dan oracle dapat memberikan data yang keliru atau berbahaya [11], [12]; dampak masalah ini mengecil jika sistemnya lebih tepercaya [13]. Pada sisi platform, Fan dkk. [14] menunjukkan bahwa parameter blockchain seperti waktu blok dan ukuran blok paling menentukan kinerja Hyperledger Besu, dengan eksekusi transaksi dan pembaruan *state* sebagai penghambat utama. iBatch [15] menunjukkan bahwa penggabungan pemanggilan kontrak dapat menekan gas per pemanggilan dengan imbalan waktu tunda, tetapi konteksnya adalah *relay* pada Ethereum publik. Kami memakai temuan ini untuk memilih faktor evaluasi, yaitu ukuran batch dan waktu blok pada beban settlement.

### E. Posisi Penelitian Ini

Tabel I merangkum perbandingan. Sejauh penelusuran kami, belum ada karya yang menggabungkan deduplikasi batch, pemilihan versi aturan berdasarkan periode pemutaran, dan kebijakan residu yang tersimpan, lalu mengujinya terhadap perhitungan independen pada platform *permissioned*.

**Tabel I. Perbandingan dengan karya terkait**

| Karya | Platform | Fokus | Data pemakaian | Replay dan data terlambat | Versi aturan dan residu | Evaluasi |
|---|---|---|---|---|---|---|
| Kapsoulis dkk. [4] | Quorum, IBFT | Konflik klaim hak | Tanpa oracle | Tidak dibahas | Deteksi *max split*, tanpa residu | 100–10.000 klaim |
| Cherdakov dkk. [8] | Polygon | Distribusi royalti | Chainlink | Tidak dibahas | Persentase dapat diubah, tanpa versi per periode | Konsumsi gas |
| Shah dkk. (DeRo) [9] | *Permissioned*, PBFT | Alokasi royalti | Laporan platform, multi-sumber | Tidak dibahas | Tidak dibahas | Analisis kualitatif |
| Choi dkk. [10] | Fabric, ZKP | Verifikasi settlement privat | Log dalam *Merkle tree* | Duplikat belum diuji | Konsistensi aturan dibuktikan | Waktu verifikasi, ukuran bukti |
| Karya ini | Besu, QBFT | Ketepatan settlement | Oracle, batch bertanda tangan DSP | Ditolak dua tingkat, versi per periode | Versi *append-only*, residu tersimpan | 100 batch, dua pembanding, gas dan latensi |

## Methodology / System Design

### A. Model Sistem dan Asumsi

Sistem dioperasikan konsorsium empat organisasi: distributor, *record label*, *publisher*, dan LMK. Kreator memakai *wallet* sendiri. Peran DSP dijalankan backend pemutaran yang kami bangun, sehingga data pemakaian berasal dari lagu yang benar-benar diputar di aplikasi. Laporan DSP diperlakukan sebagai sumber otoritatif, sedangkan saluran pengirimannya dianggap tidak andal: batch dapat berulang, terlambat, atau gagal, dan oracle dapat gagal atau disusupi. DSP yang sejak awal melaporkan angka keliru berada di luar cakupan. Nominal memakai saldo simulasi, bukan uang nyata.

### B. Arsitektur Sistem

Gambar 1 menunjukkan komponen sistem. Setiap organisasi mengoperasikan satu validator Hyperledger Besu dengan konsensus QBFT. QBFT memerlukan sedikitnya empat validator agar toleran terhadap kegagalan Bizantin, memerlukan minimal dua pertiga validator aktif untuk membuat blok, dan memiliki finalitas instan [16]. Hanya *node* pada *allowlist* yang dapat bergabung, dan seluruh data settlement dapat dibaca semua anggota. Gas tetap dihitung EVM [17] walaupun koin jaringan ini tidak bernilai uang, sehingga menjadi ukuran *overhead* yang deterministik.

![Gambar 1. Arsitektur sistem](diagrams/fig1-arsitektur-final.png)

### C. Frontend dan Integrasi Wallet

Web DApp (React, wagmi) menyediakan katalog dan pemutar audio tanpa login, pendaftaran partisipan dan karya, pengajuan dan persetujuan aturan, serta dasbor saldo dan audit settlement. MetaMask menyimpan kunci privat dan menandatangani transaksi, sedangkan *wallet address* menjadi identitas pengguna. Data blockchain dibaca langsung dari *node* melalui `eth_call` dan `eth_getLogs`. Setiap transaksi disimulasikan sebelum ditandatangani, lalu statusnya ditampilkan sampai *receipt* diterima.

### D. Backend Pemutaran

Backend memetakan setiap berkas audio ke `workId` dan menyajikannya melalui sesi bertoken. Audio dikirim sesuai laju putar, dan satu sesi dihitung paling banyak satu pemutaran setelah durasi audio yang dikirim dan waktu pengirimannya mencapai 10 detik. Frontend tidak dapat mengirim angka pemutaran. Pemutaran direkap per karya dan jam UTC, kemudian jam yang sudah ditutup diterbitkan sebagai batch bertanda tangan. Setiap pasangan karya dan jam hanya terbit sekali.

### E. Smart Contract

Kontrak `RoyaltyDistribution` memakai satu instance untuk semua karya. Tabel II merangkum *method* utamanya. Aturan bagi hasil bersifat *append-only*: perubahan berarti versi baru dengan `effectiveFrom`, yang aktif setelah disetujui seluruh penerima. Versi baru tidak dapat berlaku surut karena `effectiveFrom` harus lebih besar dari periode terbesar yang sudah diselesaikan. Dengan demikian, batch terlambat selalu dihitung dengan versi yang berlaku pada periode pemutarannya.

**Tabel II. Method utama kontrak**

| Method | Pemanggil | Event |
|---|---|---|
| `registerParticipant` | ADMIN | `ParticipantRegistered` |
| `registerDsp`, `fundPool` | ADMIN | `DspRegistered`, `PoolFunded` |
| `createWork` | Label, Publisher, Distributor | `WorkCreated` |
| `proposeSplitRule` | Pendaftar karya | `SplitRuleProposed` |
| `approveSplitRule` | Penerima | `SplitRuleApproved`, `SplitRuleActivated` |
| `submitBatch` | ORACLE | `UsageSettled`, `RoyaltyCredited`, `BatchSettled` |

`submitBatch` berjalan atomik: (1) memeriksa peran ORACLE; (2) memverifikasi tanda tangan DSP atas isi batch; (3) menolak `batchId` yang sudah ada; (4) untuk tiap baris, menolak kunci (`workId`, `dspId`, `period`) yang sudah ada, periode masa depan, atau jumlah pemutaran di luar batas; (5) memilih versi aturan dari `period`; (6) menghitung bruto G = `playCount` × `ratePerPlay` dan membaginya; (7) mendebit *pool* DSP, mengkredit saldo, dan memancarkan event. Langkah (4) menutup celah yang tidak terdeteksi `batchId`, yaitu data yang sama dikirim ulang dengan ID baru. Transaksi dieksekusi berurutan dalam blok, sehingga dari dua pengiriman bersamaan hanya yang pertama berhasil.

### F. Aturan Pembagian dan Residu

Setiap aturan berisi n penerima dengan bobot bᵢ dalam *basis points*, dengan Σbᵢ = 10.000. Seluruh perhitungan memakai integer. Kebijakan `DESIGNATED_ACCOUNT` membagi tiap baris menjadi ⌊G·bᵢ/10.000⌋ dan memberikan residunya kepada akun yang ditunjuk. Kebijakan bawaan `CARRY_FORWARD` memakai akumulasi bruto C per versi aturan: hak kumulatif penerima adalah Pᵢ(C) = ⌊C·bᵢ/10.000⌋, dan pembayaran untuk tambahan G adalah Pᵢ(C + G) − Pᵢ(C). Residu C − ΣPᵢ selalu berada antara 0 dan n − 1, deviasi tiap penerima per versi aturan kurang dari satu unit, dan hasil akhirnya tidak bergantung pada urutan kedatangan batch.

### G. Oracle dan Integrasi Off-chain

Oracle (Node.js) melakukan *polling* berkala ke `GET /v1/batches?after={cursor}&limit={n}` dengan API key dan menerima struktur JSON berikut.

```text
{ "items": [{
    "batch": {
      "batchId": "DSP01-IDA012600001-499360",
      "dspId": "DSP01",
      "lines": [{ "workId": "IDA012600001",
                  "period": 499360,
                  "playCount": 1 }] },
    "signature": "0x<ECDSA, 65 byte>" }],
  "nextCursor": "1" }
```

`period` adalah jumlah jam sejak *Unix epoch* (UTC). Tanda tangan mengikuti EIP-712 [20] dengan *domain* yang memuat `chainId` dan alamat kontrak, sehingga tidak dapat dipakai ulang di jaringan atau kontrak lain. Oracle memvalidasi skema dan tanda tangan, menyimpan batch dan kursor ke SQLite dalam satu transaksi database, menyimulasikan panggilan, lalu mengirim `submitBatch` satu per satu. Kegagalan API ditangani dengan tiga kali *retry* ber-*exponential backoff*, *circuit breaker* 60 detik setelah lima kegagalan, dan URL cadangan. Batch dapat terkirim lebih dari sekali, misalnya setelah oracle *crash*, tetapi kontrak memastikan efeknya tetap satu kali (Gambar 2).

![Gambar 2. Alur settlement: pengiriman at-least-once dengan kontrak idempoten](diagrams/fig2-settlement-final.png)

Risiko manipulasi oracle [21] ditangani berlapis. Oracle yang disusupi tidak dapat mengubah angka karena kontrak memverifikasi tanda tangan DSP, akun tanpa peran ORACLE tidak dapat mengirim batch, dan nilai yang tidak wajar dibatasi `maxPlaysPerLine`. Median multi-oracle yang lazim pada *price feed* [21] tidak diterapkan karena DSP adalah satu-satunya sumber data.

## Implementation and Evaluation

### A. Implementasi dan Lingkungan Uji

Kontrak ditulis dengan Solidity 0.8.38 dan OpenZeppelin 5.6.1, dikompilasi untuk EVM Cancun dengan optimisasi dan `viaIR`, lalu dipasang melalui Hardhat Ignition. Backend dan oracle memakai Node.js, TypeScript, dan SQLite. Pengujian dilakukan pada satu laptop (Intel Core Ultra 7 155H, RAM 15 GB) yang menjalankan empat validator Besu 26.11.0 dalam Docker dengan waktu blok 2 detik. Seluruh alur juga dicoba melalui antarmuka web di Chrome: satu pemutaran bertarif 100 unit dengan aturan 60/40 menghasilkan kredit 60 dan 40 unit beserta event-nya. Pada uji otomatis ini MetaMask digantikan penyedia *wallet* tiruan yang menandatangani dengan kunci akun uji.

### B. Ketepatan Settlement (RQ1)

Dataset berisi 100 batch ber-*seed* untuk 5 karya (500 baris). Tiga karya memiliki 3 penerima dan dua karya memiliki 6 penerima, dengan bobot yang tidak habis dibagi. Tiga puluh batch berisi nilai di bawah 10 unit untuk memicu pembulatan, dan dua karya berganti aturan mulai jam ke-50. Sepuluh batch untuk aturan lama sengaja dikirim setelah aturan baru dipakai. Saldo kontrak dibandingkan dengan kalkulator Python yang hanya membaca dataset dan aturan, serta dengan varian kontrak tanpa deduplikasi. Pengiriman ulang dikirim sebagai transaksi nyata tanpa simulasi oracle agar kontrak sendiri yang diuji.

**Tabel III. Hasil uji ketepatan di Besu**

| Skenario | Dikirim | Diterima | Selisih saldo (unit) |
|---|---|---|---|
| Normal, dengan 10 batch terlambat | 100 | 100 | 0 |
| Urutan acak | 100 | 100 | 0 |
| Pengiriman ulang, ID sama | 100 | 0 | 0 |
| Pengiriman ulang, ID baru | 20 | 0 | 0 |
| 10 pasang pengiriman bersamaan | 20 | 10 | 0 |
| Tanpa deduplikasi, aliran yang sama | 220 | 220 | 1.052.759 |

Tabel III menunjukkan bahwa saldo selalu sama dengan perhitungan independen dan tidak bergantung pada urutan. Seluruh 500 baris memakai versi aturan yang benar, termasuk batch terlambat. Total kredit 895.818 unit ditambah residu 13 unit tepat sama dengan bruto 895.831 unit yang didebit dari *pool*. Kesepuluh pasang pengiriman bersamaan masuk ke blok yang sama, dan tepat satu transaksi dari setiap pasang berhasil. Tanpa deduplikasi, aliran pengiriman ulang yang sama menyebabkan kelebihan bayar 1.052.759 unit, atau 117,5% dari nilai yang seharusnya. Pada kebijakan residu, deviasi saldo terbesar terhadap bagian ideal, dijumlahkan dari tujuh versi aturan, adalah 3,4 unit untuk `CARRY_FORWARD` dan 815,2 unit untuk `DESIGNATED_ACCOUNT`, yang memang mengalihkan seluruh residu ke satu akun. Jawaban RQ1 adalah ya, untuk seluruh skenario yang diuji.

### C. Pengaruh Batching (RQ2)

Beban tetap 240 baris (5 karya × 48 jam) diselesaikan dengan ukuran batch L yang berbeda. Gas bersifat deterministik sehingga diukur sekali. Latensi dihitung dari pengiriman transaksi sampai *receipt* diterima, dengan lima ulangan untuk L ≥ 5 dan satu ulangan berisi 240 transaksi untuk L = 1. Waktu tunggu adalah hasil perhitungan untuk baris pertama pada laju lima baris per jam.

**Tabel IV. Pengaruh ukuran batch pada 240 baris di Besu**

| L | Transaksi | Gas per baris | Calldata per baris (byte) | Latensi, blok 2 s (s) | Latensi, blok 1 s (s) | Total, blok 2 s (s) |
|---|---|---|---|---|---|---|
| 1 | 240 | 220.933 | 420 | 2,00 | 1,00 | 479,8 |
| 5 | 48 | 101.265 | 161 | 2,00 | 1,00 | 96,0 |
| 20 | 12 | 60.714 | 112 | 2,00 | 1,00 | 24,0 |
| 60 | 4 | 51.716 | 101 | 2,01 | 1,02 | 8,1 |
| 120 | 2 | 49.486 | 99 | 2,04 | 1,03 | 4,1 |
| 240 | 1 | 48.405 | 97 | 2,17 | 1,09 | 2,2 |

![Gambar 3. Gas per baris terukur dan waktu tunggu baris pertama menurut ukuran batch](diagrams/fig3-batching.png)

Tabel IV dan Gambar 3 menunjukkan tiga hal. Pertama, gas per baris turun 78% dari L = 1 ke L = 240 karena biaya tetap transaksi, verifikasi tanda tangan, dan pencatatan batch ditanggung bersama. Penurunan terbesar terjadi sampai L = 20, sedangkan dari L = 60 ke L = 240 penurunannya tinggal 6%. Kedua, latensi per transaksi hampir seluruhnya ditentukan waktu blok, dan hanya naik sekitar 0,2 detik pada transaksi terbesar (11,6 juta gas). Karena oracle mengirim secara serial, manfaat utamanya terlihat pada waktu total, yaitu dari 479,8 menjadi 2,2 detik. Ketiga, batch besar menunda baris pertama. Pada laju lima baris per jam, L = 60 menunggu 11,8 jam, L = 120 hampir satu hari, dan L = 240 hampir dua hari. Jadi, untuk beban ini, L antara 20 dan 60 memberi sebagian besar penghematan dengan penundaan di bawah setengah hari.

### D. Kegagalan dan Keamanan

Oracle diuji dengan 20 batch pada setiap skenario gangguan. Saat API acak mengembalikan galat 5xx, mengirim JSON rusak, atau alamat utamanya mati sehingga URL cadangan dipakai, seluruh batch tetap terselesaikan dan saldonya cocok. Saat API mati 60 detik, tidak ada transaksi yang terkirim selama gangguan, dan batch pertama terselesaikan pada detik ke-71,8. Di sisi jaringan, satu validator mati tidak menghentikan settlement (latensi 4,7 detik). Dengan dua validator mati, jaringan berhenti membuat blok tanpa mengubah saldo, lalu transaksi yang tertunda masuk blok 67,8 detik setelah validator dihidupkan. Log event pada keempat validator identik.

Ke-20 tes kontrak dan integrasi serta 12 tes oracle dan backend lolos, dengan cakupan baris kontrak 97,6%. Tes mencakup akses oleh peran yang salah, masukan tidak valid, tanda tangan dari kontrak atau jaringan lain, dan nilai maksimum, mengikuti OWASP Smart Contract Top 10 [18]. Analisis Slither 0.11.6 [19] menghasilkan 0 temuan tingkat tinggi, 9 menengah, dan 4 rendah. Setelah ditinjau, temuan tersebut tidak dapat dieksploitasi pada desain ini: variabel lokal yang memang bernilai awal nol, nilai balik yang sengaja diabaikan, dan pembandingan waktu blok berskala jam. Kontrak tidak melakukan panggilan eksternal dan tidak memakai *proxy*, sehingga risiko *reentrancy* dan *upgradeability* tidak berlaku.

## Discussion

Hasil RQ1 menunjukkan bahwa idempotensi sebaiknya ditempatkan di kontrak, bukan di oracle. Oracle tetap boleh mengirim ulang kapan pun statusnya tidak pasti, yang menyederhanakan pemulihan setelah *crash*. Deduplikasi dua tingkat juga terbukti perlu: 20 pengiriman ulang dengan ID baru lolos dari pemeriksaan `batchId` dan baru ditolak oleh kunci pemakaian.

Hasil RQ2 memperlihatkan bahwa biaya batching bukan pada latensi blockchain, melainkan pada waktu menunggu data terkumpul. Implementasi backend kami memilih satu karya per batch (L = 1), yaitu titik dengan gas per baris tertinggi. Alasannya, `submitBatch` bersifat atomik: satu karya tanpa aturan aktif akan menggagalkan seluruh batch. Pilihan ini mengutamakan isolasi kegagalan dan dapat diterima karena gas pada jaringan privat tidak bernilai uang dan satu transaksi hanya memakai sekitar 0,3% batas gas blok. Pada volume tinggi, pilihan tersebut perlu ditinjau karena pengiriman serial membatasi laju menjadi satu transaksi per blok.

Tantangan teknis utama adalah perbedaan antara kegagalan sebelum dan sesudah transaksi dikirim. Kami mengatasinya dengan menyimpan transaksi bertanda tangan beserta *hash*-nya sebelum disiarkan, sehingga oracle dapat memeriksa *receipt* atau menyiarkan ulang transaksi yang sama setelah *restart*. Tantangan lain adalah mencegah penghitungan pemutaran palsu tanpa login. Pengiriman audio sesuai laju putar membuat satu pemutaran memerlukan koneksi nyata selama minimal 10 detik, tetapi tidak membuktikan bahwa audio didengarkan.

Penelitian ini memiliki beberapa keterbatasan. Semua validator berjalan pada satu mesin, sehingga latensi jaringan antarorganisasi tidak terukur. Data evaluasi bersifat sintetis dan hanya ada satu DSP. Kontrak tidak dapat mendeteksi DSP yang melaporkan angka keliru tetapi wajar, dan belum mendukung koreksi data setelah settlement maupun penggantian kunci DSP. Peran ADMIN dipegang satu akun sehingga masih menjadi titik kepercayaan. Saldo juga belum terhubung dengan pembayaran nyata, dan kontrak belum diaudit pihak ketiga.

## Conclusion and Future Work

Penelitian ini membangun dApp distribusi royalti musik pada *private* Ethereum yang menghubungkan pemutaran lagu, oracle, dan *smart contract* secara *end-to-end*. Untuk RQ1, kombinasi *batch ID*, kunci pemakaian, dan versi aturan per periode menghasilkan saldo yang tepat sama dengan perhitungan independen tanpa pembayaran ganda, termasuk saat batch terlambat, berulang, atau dikirim bersamaan. Untuk RQ2, batching menurunkan gas per baris hingga 78%, dengan manfaat yang mengecil di atas 60 baris, sementara latensi transaksi tetap mengikuti waktu blok dan waktu pengumpulan data menjadi penundaan utama.

Pengembangan selanjutnya meliputi ukuran batch adaptif yang hanya menggabungkan karya dengan aturan aktif, *multisig* untuk peran ADMIN, mekanisme koreksi dan penggantian kunci DSP, validasi silang dengan sumber pemantauan independen, serta pengujian pada beberapa mesin dengan data pemakaian nyata.

## References

[1] A. Arenal, C. Armuña, S. Ramos, C. Feijoo, and J. M. Aguado, "Digital transformation, blockchain, and the music industry: A review from the perspective of performers' collective management organizations," *Telecommun. Policy*, vol. 48, no. 8, Art. no. 102817, Sep. 2024, doi: 10.1016/j.telpol.2024.102817.

[2] R. F. Ciriello, A. C. G. Torbensen, M. R. P. Hansen, and C. Müller-Bloch, "Blockchain-based digital rights management systems: Design principles for the music industry," *Electron. Markets*, vol. 33, no. 1, Art. no. 5, 2023, doi: 10.1007/s12525-023-00628-5.

[3] A. T. Marseda, E. Rosidah, and A. Lany, "Blockchain-based data bank for music royalty protection in Indonesia," *Res. Horizon*, vol. 5, no. 3, pp. 921–932, Jun. 2025, doi: 10.54518/rh.5.3.2025.660.

[4] N. Kapsoulis *et al.*, "Consortium blockchain smart contracts for musical rights governance in a collective management organizations (CMOs) use case," *Future Internet*, vol. 12, no. 8, Art. no. 134, Aug. 2020, doi: 10.3390/fi12080134.

[5] S. Zhao and D. O'Mahony, "BMCProtector: A blockchain and smart contract based application for music copyright protection," in *Proc. Int. Conf. Blockchain Technol. Appl. (ICBTA)*, Xi'an, China, Dec. 2018, pp. 1–5, doi: 10.1145/3301403.3301404.

[6] M. N. Halgamuge and D. Guruge, "Fair rewarding mechanism in music industry using smart contracts on public-permissionless blockchain," *Multimedia Tools Appl.*, vol. 81, no. 2, pp. 1523–1544, Jan. 2022, doi: 10.1007/s11042-021-11078-6.

[7] J. Xiao *et al.*, "MBE: A music copyright depository framework incorporating blockchain and edge computing," *Comput. Syst. Sci. Eng.*, vol. 47, no. 3, pp. 2815–2834, 2023, doi: 10.32604/csse.2023.039716.

[8] M. Cherdakov, A. Kudashkin, Y. Madhwal, and Y. Yanovich, "Web3 based digital rights management in the music industry," in *Proc. 6th Int. Conf. Blockchain Technol. Appl. (ICBTA)*, Xi'an, China, Dec. 2023, pp. 24–29, doi: 10.1145/3651655.3651667.

[9] S. Shah, A. Garala, and N. Gupta, "DeRo: Can blockchain build trust in the creator economy's royalty systems?," *Int. J. Eng. Comput. Sci.*, vol. 15, no. 4, pp. 28388–28395, Apr. 2026, doi: 10.18535/ijecs/v15i03.5463.

[10] C.-J. Choi, S.-I. Jang, I.-H. Jo, and D.-M. Shin, "A privacy-preserving integrity verification system for music royalty settlements using a zero-knowledge secret sharing scheme," *J. Softw. Forensics*, vol. 22, no. 3, pp. 61–74, Sep. 2026, doi: 10.29056/jsf.2026.09.06.

[11] H. Al-Breiki, M. H. U. Rehman, K. Salah, and D. Svetinovic, "Trustworthy blockchain oracles: Review, comparison, and open research challenges," *IEEE Access*, vol. 8, pp. 85675–85685, 2020, doi: 10.1109/ACCESS.2020.2992698.

[12] J. Heiss, J. Eberhardt, and S. Tai, "From oracles to trustworthy data on-chaining systems," in *Proc. IEEE Int. Conf. Blockchain (Blockchain)*, Atlanta, GA, USA, Jul. 2019, pp. 496–503, doi: 10.1109/Blockchain.2019.00075.

[13] G. Caldarelli, "Understanding the blockchain oracle problem: A call for action," *Information*, vol. 11, no. 11, Art. no. 509, Oct. 2020, doi: 10.3390/info11110509.

[14] C. Fan, C. Lin, H. Khazaei, and P. Musilek, "Performance analysis of Hyperledger Besu in private blockchain," in *Proc. IEEE Int. Conf. Decentralized Appl. Infrastructures (DAPPS)*, Newark, CA, USA, Aug. 2022, pp. 64–73, doi: 10.1109/DAPPS55202.2022.00016.

[15] Y. Wang *et al.*, "iBatch: Saving Ethereum fees via secure and cost-effective batching of smart-contract invocations," in *Proc. 29th ACM Joint Eur. Softw. Eng. Conf. Symp. Found. Softw. Eng. (ESEC/FSE)*, Athens, Greece, Aug. 2021, pp. 566–577, doi: 10.1145/3468264.3468568.

[16] Besu, "Proof of authority consensus," *Besu Documentation*. Accessed: Nov. 6, 2026. [Online]. Available: https://docs.besu-eth.org/private-networks/concepts/poa

[17] G. Wood, "Ethereum: A secure decentralised generalised transaction ledger," Ethereum Yellow Paper, Shanghai version efc5f9a, Feb. 2025. [Online]. Available: https://ethereum.github.io/yellowpaper/paper.pdf

[18] OWASP Foundation, "OWASP Smart Contract Top 10: 2026." Accessed: Nov. 5, 2026. [Online]. Available: https://scs.owasp.org/sctop10/

[19] J. Feist, G. Grieco, and A. Groce, "Slither: A static analysis framework for smart contracts," in *Proc. IEEE/ACM 2nd Int. Workshop Emerg. Trends Softw. Eng. Blockchain (WETSEB)*, Montreal, QC, Canada, May 2019, pp. 8–15, doi: 10.1109/WETSEB.2019.00008.

[20] R. Bloemen, L. Logvinov, and J. Evans, "EIP-712: Typed structured data hashing and signing," Ethereum Improvement Proposals, no. 712, Sep. 2017. [Online]. Available: https://eips.ethereum.org/EIPS/eip-712

[21] "Oracle manipulation," *Smart Contract Security Field Guide*. Accessed: Nov. 5, 2026. [Online]. Available: https://scsfg.io/hackers/oracle-manipulation/

---

## Catatan untuk tim

Bagian ini tidak ikut disalin ke paper.

- Berkas ini adalah sumber utama paper. `[Paper] Pratinjau IEEE.pdf` hanya hasil cetaknya untuk memeriksa tata letak, dibuat dengan `tools/paper_to_ieee.py` lalu `tectonic`. Buat ulang jika naskah berubah.
- Angka pada Tabel III, Tabel IV, dan Gambar 3 berasal dari `artifacts/evaluasi/`. Jika evaluasi dijalankan ulang, gas tetap sama, sedangkan latensi dapat sedikit bergeser.
- Uji antarmuka memakai penyedia *wallet* tiruan. Setelah tim mencoba dengan ekstensi MetaMask asli, kalimat terakhir bagian Implementasi A boleh diperbarui.
- Referensi [5], [6], [7], [11]–[15], dan [19] baru dibaca sampai tingkat abstrak. Periksa lagi sebelum dikumpulkan. [6] hanya dari potongan abstrak karena berbayar.
- [3], [9], dan [10] terbit di jurnal yang kurang dikenal, tetapi paling dekat dengan topik atau konteks Indonesia. Angka dari [3] sengaja tidak dikutip karena bersumber sekunder.
