# PROGRESS Tugas Besar IF4035 Blockchain, Kelompok 5

Terakhir diperbarui pada 20 Desember 2026 (timeline W14). Baca berkas ini bersama `artifacts/CLAUDE.md` di awal setiap sesi.

## Peta dokumen

Setiap dokumen hanya punya satu PDF final di `artifacts/`. Untuk merevisi, ubah teksnya di `sumber/` (Excel, User Guide) atau `paper/paper.tex` (paper), lalu buat ulang PDF-nya dengan `uv run --with markdown tools/buat_pdf.py` (paper memerlukan `tectonic`). Jangan membuat versi baru. Versi lama ada di riwayat git (commit `fa17927` dan sebelumnya).

| Kebutuhan | Berkas | Status |
|---|---|---|
| Cara menjalankan, menguji, dan mengevaluasi aplikasi | `README.md` di root (menjalankan), `docs/panduan-teknis.md` (evaluasi) | Final, tautan video sudah diisi |
| Integrasi antarkomponen dan API | `docs/panduan-teknis.md`, `docs/openapi.json` | Final |
| Paper | `[Paper] Laporan - ... .pdf`, sumber `paper/` (template IEEE resmi, bisa diunggah ke Overleaf) | Final, isi 6 halaman, referensi berlanjut ke halaman 7 |
| User Guide | `[User Guide] Laporan - ... .pdf`, sumber `sumber/user-guide.md` | Final, 10 halaman, gambar di `screenshots/` |
| Naskah video | `[Video] Naskah.md` | Lengkap, 4 klip yang direkam terpisah, perkiraan 16 menit, belum direkam |
| Penggabung klip video | `tools/gabung_video.py` | Sudah diuji dengan klip tiruan |
| Isi kolom Excel | `[Excel] Laporan - ... .pdf`, sumber `sumber/excel.md` | Final, sesuai implementasi dan hasil evaluasi |
| Slide video | `[Video] Slide Presentasi.pptx` | Lengkap, 17 slide, urutan dan catatan pembicara mengikuti naskah |
| Data evaluasi | `evaluasi/` (baca `evaluasi/README.md`) | Selesai |
| Gambar | `diagrams/` untuk Excel dan slide, `paper/gambar/` untuk paper (opsi `--paper` dan keluaran `.pdf`). Dibuat oleh `tools/figs_final.py` dan `tools/fig_batching.py` | Selesai |
| Pembagian tugas | `Tugas.md` | Ketiga bagian selesai: A di `frontend/`, B di `backend/`, C di `oracle/` dan `smart-contract/` |

Arsip lama Excel, Paper, dan User Guide milik tim ada di Google Drive. `tools/rounding_check.py` memeriksa sifat kebijakan residu.

**Masih terbuka:** lihat `TODO.md`. Bonus tidak dikerjakan atas keputusan pengguna. Commit dilakukan pengguna sendiri.

## Mengapa private Ethereum

Rancangan awal memakai Hyperledger Fabric, lalu pindah ke Besu + QBFT pada 6 November 2026 atas keputusan pengguna.

- Geth tidak cocok: sejak v1.14 tidak bisa menjadi penanda tangan Clique, dan `--dev` hanya satu node. GoQuorum, Polygon Edge, Truffle, dan Ganache sudah diarsipkan.
- ADMIN menjadi satu akun LMK, sehingga menjadi titik kepercayaan (ditulis sebagai keterbatasan di paper).
- Tidak ada pola *proxy*, jadi perbaikan kontrak berarti deploy ulang.
- Transaksi yang ditolak tetap masuk blok dan memakai gas.
- Pembacaan data dibatasi di tingkat jaringan lewat *allowlist* dan port RPC yang tidak dibuka keluar.

## Keputusan desain yang dipakai

Pegangan agar semua dokumen tetap konsisten. Jika ada yang berubah, ubah di Excel, Paper, dan README sekaligus.

- **Platform:** private Ethereum, Hyperledger Besu 26.11.0, QBFT, 4 validator (Distributor, Label, Publisher, LMK), chain ID 40350, fork Cancun, batas gas blok 100 juta, *allowlist* node.
- **Smart contract:** Solidity 0.8.38 (`viaIR`, `evmVersion: cancun`), OpenZeppelin 5.6.1, satu kontrak `RoyaltyDistribution` untuk semua karya. Saldo simulasi, tanpa penarikan.
- **Pengembangan:** Hardhat 3 (`hardhat-toolbox-viem`, Ignition). Wallet MetaMask lewat wagmi. Backend pemutaran menjadi sumber data DSP. Frontend memakai RPC Besu untuk riwayat dan transaksi kontrak.
- **Pertanyaan penelitian:** RQ1 dan RQ2 usulan Pak Hari (sudah menjadi Problem Statement final di Excel).
- **Deduplikasi dua tingkat:** `batchId`, ditambah kunci `usage` dari `keccak256(workId, dspId, period)`. Ini tambahan dari usulan Pak Hari, karena `batchId` saja tidak menangkap data sama dengan ID baru.
- **Versi aturan:** *append-only*, dipilih dari periode pemutaran (bukan waktu batch tiba), aktif setelah disetujui semua penerima, tidak bisa berlaku surut.
- **Periode:** `uint32`, jam sejak Unix epoch UTC. Periode masa depan ditolak.
- **Residu:** `CARRY_FORWARD` (bawaan) dan `DESIGNATED_ACCOUNT` (pembanding). Kontrak cukup menyimpan `cumGross`.
- **Oracle:** pola *pull* terjadwal (60 s) ke `GET /v1/batches?after={cursor}&limit={n}` dengan API key. Tanda tangan EIP-712 DSP diverifikasi di oracle dan di kontrak terhadap `signer` on-chain. Kursor dan antrean SQLite disimpan dalam satu transaksi database, simulasi `eth_call` sebelum kirim, lalu kirim serial. `DuplicateBatch` dicatat selesai, penolakan lain masuk karantina. Retry 3 kali + circuit breaker (5 gagal, 60 s) + URL cadangan (*mirror*). Ukuran batch ditentukan DSP, bukan oracle.
- **Evaluasi:** E1 (RQ1, 100 batch), E2 (RQ2, 240 baris, `L` = 1/5/20/60/120/240, waktu blok 2 s dan 1 s, gas per baris), E3 (kegagalan oracle dan validator), E4 (keamanan, Slither), E5 (fungsional).
- **Asumsi yang bisa diubah:** `ADMIN` dari LMK, `ORACLE` dari Distributor, tarif tetap per DSP, koreksi data setelah settlement belum didukung.

## Menunggu keputusan tim

1. Sampaikan perubahan platform ke Pak Hari atau asisten jika belum. Spesifikasi membolehkan platform apa pun, tetapi proposal lama menyebut Fabric.
2. Periksa bagian Team Contribution di Excel. Isinya disusun dari riwayat commit dan `Tugas.md`.

## Hasil verifikasi fakta

Dicek langsung pada 5 dan 6 November 2026.

**Platform dan versi**

- Besu 26.11.0 (2 November 2026), repository pindah ke `besu-eth/besu`, dokumen ke `docs.besu-eth.org`, image `hyperledger/besu:26.11.0` memuat Java 25 (GitHub, Docker Hub, `--version`).
- QBFT direkomendasikan Besu untuk jaringan privat, minimal 4 validator, perlu minimal 2/3 validator aktif, finalitas instan. Besu tidak lagi mendukung Clique (dokumen Besu).
- Geth terbaru v1.17.10. Catatan rilis v1.14.0: "With Clique mining removed, Geth v1.14.0 cannot be a Clique signer any more", dan v1.16.0 menghapus RPC Clique. `--dev` adalah jaringan satu node (dokumen Geth).
- GoQuorum, `quorum-dev-quickstart`, Polygon Edge, Truffle, dan Ganache sudah diarsipkan (GitHub API).
- Hardhat 3.21.2 perlu Node 22.13 atau lebih baru; Solidity 0.8.38; npm `@openzeppelin/contracts` `latest` = 5.6.1 (5.7.0 hanya bertanda `dev`); viem 2.57.16; wagmi 3.7.11; Slither 0.11.6.
- Chain ID 40350 tidak terdaftar di `chainid.network`; 1337 dan 31337 sudah dipakai jaringan lain.
- EIP-7825 membatasi gas per transaksi 16.777.216 sejak Osaka; dihindari dengan fork Cancun. Default `--rpc-max-logs-range` adalah 5000 blok.
- Jadwal gas (`Gsset` 20000, `Gcoldsload` 2100, `Gwarmaccess` 100) dari Yellow Paper versi Shanghai.
- OWASP Smart Contract Top 10 edisi 2026 adalah yang ditautkan spesifikasi (`scs.owasp.org/sctop10`).
- Metadata referensi dari Crossref dan OpenAlex. Referensi yang baru diperiksa sampai abstrak: [5], [7], [11] sampai [15], dan [21]. Untuk [6] hanya judul dan kata kuncinya yang bisa diperiksa.

## Log sesi

Nama berkas versi lama (v1, v2, v3, REVISI) di log ini sudah digabung atau dihapus pada 20 Desember 2026.

**19 Desember 2026.** Mengerjakan bagian B di `backend/`: katalog `workId` ke MP3, sesi audio bertoken, satu pemutaran per sesi, rekap per karya dan jam UTC, serta API batch EIP-712. Satu batch berisi satu karya per jam agar karya tanpa aturan aktif tidak menggagalkan karya lain (gas per baris lebih tinggi, setara `L=1` di E2). `package-lock.json` disinkronkan karena commit frontend tidak menyertakannya, sehingga `npm ci` gagal. Pemeriksaan tipe dan semua tes lulus, dan empat tes integrasi oracle lulus di Besu. Alur penuh dicoba di Chrome dengan provider MetaMask tiruan: 1 pemutaran bertarif 100 mengkreditkan 60/40, lalu 3 pemutaran karya kedua mengkreditkan 210/90 setelah backend sempat dimatikan dan oracle pulih sendiri. Ekstensi MetaMask asli belum diuji. Tidak ada commit.

**10 Desember 2026.** Mengerjakan bagian C. Oracle mengambil data lewat API DSP, memverifikasi EIP-712, menyimpan kursor dan antrean di SQLite, serta merekonsiliasi pengiriman dari hash transaksi yang tersimpan. Menggunakan ulang kontrak dan tes dari prototipe di struktur repositori sesuai spesifikasi. Menambahkan OpenAPI, skema manifest deployment, dan panduan integrasi. Pemeriksaan tipe lulus. `npm test` meluluskan 24 tes, dan empat tes integrasi yang sama lulus saat diarahkan ke jaringan Besu lokal empat validator. Uji CLI dengan kontrak yang dipasang melalui Ignition dan alamat hasil ekspor mengkreditkan 60 unit ke artis dan 40 unit ke label dari API HTTP fixture. Event kontrak diuji sebagai data yang dibutuhkan dasbor.

**5 November 2026.** Membaca spesifikasi, timeline, draf Excel, Paper, User Guide, dan tiga paper referensi. Menulis item 1 sampai 8 untuk Hyperledger Fabric. Menambah referensi baru setelah memverifikasi metadata. Membuat dua gambar. Tidak ada kode implementasi dan tidak ada commit.

**6 November 2026.** Pengguna memutuskan pindah ke private Ethereum dengan syarat "umum/gampang/feasible" dan revisi di berkas baru. Memeriksa status Geth, Besu, Hardhat, dan alat lain. Menjalankan prototipe sekali pakai di scratchpad untuk menguji desain, lalu menulis Excel v2, Paper v2, README v2, gambar baru, dan daftar revisi. Berkas versi Fabric dan `README.md` tidak diubah. Tidak ada commit.

**13 November 2026.** Pengguna meminta hanya kolom Oracle & Off-Chain Integration, ditulis sebagai berkas baru (v3); kolom lain dianggap sudah cukup seperti v2. Membaca ulang PDF Excel (kolom Oracle masih "Lorem ipsum"), spesifikasi bagian 6, timeline W9 dan W10, Excel v2, Paper v2 bagian F, dan kode EIP-712 pada prototipe. Mengecek halaman scsfg.io "Oracle manipulation" dan contoh oracle Costa (Medium menolak akses, jadi dibaca dari versi DEV Community). Menulis `[Excel] Jawaban v3 (Private Ethereum) - Oracle & Off-Chain Integration.md`. Mencatat bahwa pengguna sudah menyalin paragraf pertama README v2 dan meng-commit `artifacts/` (commit `0c01167`). Tidak ada kode, tidak ada commit, dan berkas lain tidak diubah.

**20 Desember 2026.**

- Evaluasi akhir di Besu: 500 baris cocok dengan kalkulator Python (selisih 0), 120 pengiriman ulang ditolak, varian tanpa deduplikasi lebih bayar 1.052.759 unit (117,5%). Gas per baris turun 78% dari L=1 ke L=240.
- Paper v3, User Guide v1, dan naskah video v1 ditulis. Alur deployment dan demo dijalankan sekali penuh pada jaringan baru. Antarmuka diuji dengan penyedia wallet tiruan, bukan ekstensi MetaMask.
- Dependensi `ws`, `tmp`, dan `zod` dinaikkan karena `npm audit`. Sisa temuan berasal dari `zod` versi lama milik Hardhat.
- Tes akhir lolos: kontrak 20, oracle 6, backend 6, typecheck, dan build frontend. Jaringan dan data uji sudah dihapus, berkas `.env` lokal dibiarkan.
- Dokumen dirapikan menjadi satu berkas per deliverable atas permintaan pengguna. Excel v2 dan v3 digabung, sedangkan versi Fabric, draf lama, gambar lama, dan prototipe dihapus.
- Tiga PDF laporan diganti versi final atas permintaan pengguna. Excel disusun ulang: kolom Blockchain Use Case, Events, Oracle, dan Evaluation diisi, F-02 dan NF-02 dikoreksi, F-07 sampai F-09 ditambahkan.

**20 Desember 2026 (audit spesifikasi wajib).**

- Clone baru diuji mengikuti README dan User Guide pada jaringan Besu empat validator yang baru. Skenario lengkap dijalankan dengan ekstensi MetaMask 13.61.1 asli di Chromium 161: artis 60, label 40, dan pengiriman ulang berstatus `DUPLICATE`.
- Bug diperbaiki di `frontend/src/lib/tx.tsx`: transaksi pertama gagal (error 4100) setelah jaringan Besu ditambahkan lewat aplikasi, karena MetaMask memberi izin akun per jaringan. Aplikasi sekarang meminta izin sekali lagi lalu mengulang transaksi.
- `smart-contract/test/lib.ts` dipindah ke `scripts/lib.ts` karena ikut terhitung sebagai tes. Jumlah tes kontrak dan integrasi yang benar 19, bukan 20. Paper dan Excel dikoreksi.
- Langkah MetaMask di User Guide, README, dan naskah disesuaikan dengan tampilan aslinya. `docs/integrasi.md` disamakan ke tarif 100. Ketiga PDF dibuat ulang (paper tetap 6 halaman).
- `scripts/evaluate.ts` dijalankan ulang di Besu. Hasil pemeriksaan Python identik dengan `evaluasi/e1-e3-pemeriksaan-python.csv`. E2, kegagalan validator, dan Slither tidak diulang.
- Batasan yang belum diperbaiki: jika aturan diajukan dengan waktu mulai yang terlalu jauh di depan, aturan berikutnya tidak bisa mulai lebih awal dari itu, walaupun aturan pertama belum disetujui. Periksa tanggal sebelum mengajukan aturan.
- Tidak ada commit.


**20 Desember 2026 (video direkam terpisah).**

- Tim tidak bisa merekam bersama, jadi naskah disusun ulang menjadi empat klip tanpa dialog: Julius (slide 1–7), Luqman (8–10), Iqbal (11–12 dan demo), Luqman (13–17). Demo dipegang Iqbal atas permintaannya, karena beban tugas lain kedua anggota. Hanya Iqbal yang menjalankan aplikasi.
- Slide oracle dipindah ke depan slide smart contract, dan slide backend ke tepat sebelum demo, supaya slide setiap orang berurutan. Isi slide tidak berubah. Catatan pembicara disamakan dengan naskah.
- `tools/gabung_video.py` menyambung klip serta menyamakan resolusi, frame rate, dan volume. Diuji dengan lima klip tiruan berformat berbeda, belum dengan rekaman Zoom asli.
- Tidak ada commit.
- Lingkungan demo disiapkan di laptop Iqbal: jaringan Besu baru (empat validator *healthy*), kontrak di-deploy di `0x7624947941d2146eBdbe89a8c5A6512A61dA139B`, manifest frontend disinkronkan, dan ketiga layanan lolos uji hidup. Belum ada partisipan, karya, atau pemutaran di jaringan ini.
- Klip 3 (demo) selesai direkam Iqbal. Semua layanan dan jaringan Besu dihentikan. Data jaringan masih disimpan di `.besu/`, `oracle/data/`, dan `backend/data/` sampai video final jadi.

**20 Desember 2026 (finalisasi paper ke template IEEE).**

- Paper dipindah dari Markdown ke `paper/paper.tex` dengan `IEEEtran.cls` dari `conference-latex-template.zip` dan `references.bib` bergaya `IEEEtran`. `sumber/paper.md` dan `tools/paper_to_ieee.py` dihapus, versi lamanya ada di riwayat git.
- Judul disamakan dengan judul Excel, dan blok penulis memakai afiliasi serta email std.stei atas permintaan pengguna.
- Kalimat ditulis ulang agar lebih mengalir. Ditambahkan tabel mitigasi OWASP, persamaan dan contoh sisa pembulatan, tangkapan layar halaman audit, dan analisis kapasitas `L=1`. Kolom calldata dan rincian yang tidak dibahas dihapus. Nomor tabel hasil menjadi IV dan V, gambar batching menjadi 4.
- Koreksi: dua temuan Slither `incorrect-equality` sebelumnya tidak disebut.
- Klaim dan angka dicocokkan dengan kode dan `evaluasi/`. `npm test` dijalankan ulang: 31 tes lolos. Evaluasi di Besu tidak diulang. Ke-16 DOI ditemukan di OpenAlex.
- PDF dikompilasi dengan tectonic 0.15. Belum dicoba di Overleaf.
- Tidak ada commit.

**20 Desember 2026 (finalisasi User Guide).**

- `sumber/user-guide.md` dirapikan: judul dan identitas kelompok, kolom rujukan bagian per peran, pengantar tiap bagian, tabel akun demo sebelum langkah impor, dan skenario lengkap dalam bentuk tabel per peran. Nomor bagian tidak berubah, jadi rujukan dari TODO dan naskah tetap benar.
- Ditambahkan: aturan yang sudah diajukan tidak bisa ditarik, satu alamat hanya bisa didaftarkan sekali, alasan `UnknownDsp`, dan akibat menerbitkan rekap di tengah jam. Windows ditulis lewat WSL 2, dan panduan menyebut pengujian hanya di Linux.
- `tools/buat_pdf.py`: gambar User Guide bernomor dan bisa dipotong lewat judul Markdown (`"atas-bawah"` dalam piksel), tabel tidak terbelah antarhalaman. CSS-nya terpisah, dan teks PDF Excel sudah dibandingkan serta tidak berubah.
- Isi dicocokkan dengan kode frontend, backend, oracle, dan kontrak. Langkahnya tidak dijalankan ulang di sesi ini (terakhir diuji dari clone baru pada audit 20 Desember), supaya data jaringan demo tidak tersentuh.
- Tidak ada commit.

**20 Desember 2026 (finalisasi README dan LICENSE).**

- `README.md` ditulis ulang supaya ringkas: deskripsi dengan diagram alur, demo, kebutuhan sistem, enam langkah menjalankan, pengujian, struktur, kontributor, lisensi. Keenam butir lampiran spesifikasi README tercakup, kecuali tautan video yang masih menunggu.
- Oracle lewat Docker Compose dan skrip evaluasi dipindah ke `docs/integrasi.md`. Rujukan di `evaluasi/README.md` ikut disesuaikan.
- `LICENSE` (MIT) diisi tahun 2026 dan nama ketiga anggota.
- README menautkan PDF laporan dan User Guide di `docs/`. Keduanya salinan dari `artifacts/`, jadi salin ulang jika PDF berubah.
- Typecheck, 31 tes, dan build frontend lolos. Tautan relatif dan nama skrip npm di README sudah dicek. Oracle lewat Docker dan skrip evaluasi tidak dijalankan ulang.
- Tidak ada commit.

**20 Desember 2026 (pembersihan codebase).**

- Dihapus: `compose.oracle.yml` (alternatif `npm run oracle:start`), `frontend/scripts/mock-playback.mjs` beserta skrip npm-nya (backend asli sudah ada), `docs/deployment.schema.json` (tidak dirujuk kode), `backend/README.md`, `frontend/README.md`, dan dua tipe TypeScript yang tidak terpakai. Semuanya masih ada di riwayat git.
- `docs/integrasi.md` ditulis ulang menjadi `docs/panduan-teknis.md`, memuat informasi penting dari kedua README yang dihapus.
- Skrip evaluasi dipindah dari `smart-contract/scripts/` ke `smart-contract/evaluation/`. `genesis-alloc.mjs` menjadi `network/genesis.mjs`.
- README tidak lagi merujuk `artifacts/`, jadi folder itu bisa dihapus tanpa merusak tautan. Catatan sesi lama di berkas ini masih memakai nama berkas lama.
- Diuji di salinan bersih tanpa `artifacts/`: `npm ci`, typecheck, 31 tes, dan build frontend lolos. `measure.ts` berjalan di jaringan Hardhat. `evaluate.ts` dan `besu-check.ts` memerlukan Besu dan tidak dijalankan sampai selesai.
- Tidak ada commit.

**20 Desember 2026 (uji penuh setelah pembersihan).**

- README diikuti dari salinan bersih tanpa `artifacts/` pada jaringan Besu baru (empat validator). Hanya nama proyek Docker dan subnet yang diganti, supaya kontainer dan data demo tidak tersentuh. Keduanya sudah dicek dan tidak berubah.
- Skenario User Guide bagian 6 dijalankan lewat antarmuka web di Chrome dengan dompet tiruan: artis 60, label 40, tanpa galat browser. Pengiriman ulang berstatus `DUPLICATE`. Ekstensi MetaMask asli tidak diuji ulang (terakhir pada audit 20 Desember).
- Keempat skrip di `smart-contract/evaluation/` berjalan di Besu. Hasil Python identik dengan `evaluasi/e1-e3-pemeriksaan-python.csv`, dan gas per baris untuk L = 20, 120, 240 sama dengan laporan.
- User Guide bagian 7 diuji: data bertahan setelah jaringan dihentikan dan dilanjutkan, dan mengulang dari awal berhasil.
- Memakai Node.js 24.11, sedikit di bawah syarat 24.15 (npm hanya memberi peringatan).
- Tidak ada perbaikan kode yang diperlukan. Tidak ada commit.

**20 Desember 2026 (commit akhir).** Tautan video (https://youtu.be/RXP23wdU2Hc) dipasang di README. Perubahan sesi ini di-commit atas permintaan pengguna. `artifacts/` belum dihapus dan akan dihapus pengguna sendiri.
