# PROGRESS Tugas Besar IF4035 Blockchain, Kelompok 5

Terakhir diperbarui pada 20 Desember 2026 (timeline W14). Baca berkas ini bersama `artifacts/CLAUDE.md` di awal setiap sesi.

**Platform pindah dari Hyperledger Fabric ke private Ethereum (Besu + QBFT) pada 6 November 2026, atas keputusan pengguna.** Berkas tanpa "v2" adalah arsip versi Fabric. Daftar yang harus diganti ada di `REVISI - Pindah ke Private Ethereum.md`.

## Status

| No | Item | Status | Lokasi |
|---|---|---|---|
| 1 | [Excel] Technology Stack | Draf v2 selesai | `[Excel] Jawaban v2 (Private Ethereum) - Technology Stack, Smart Contract, Implementation & Evaluation.md` |
| 2 | [Excel] Smart Contract (properties, method, events) | Draf v2 selesai | berkas yang sama |
| 3 | [Excel] Implementation & Evaluation | Draf v2 selesai (rencana, belum ada hasil evaluasi) | berkas yang sama |
| - | [Excel] Blockchain Platform Selection | Paragraf pengganti tersedia | berkas yang sama |
| 4 | [Paper] Introduction | Draf v2 selesai | `[Paper] Jawaban v2 (Private Ethereum) - Introduction, Related Works, Methodology, References.md` |
| 5 | [Paper] Methodology / System Design | Draf v2 selesai, 2 gambar, 2 tabel, 1 listing | berkas yang sama |
| 6 | [Paper] Related Works | Draf v2 selesai, 1 tabel | berkas yang sama |
| 7 | [Paper] References | Selesai, 21 entri (16 akademik) | berkas yang sama |
| 8 | README bagian Deskripsi Aplikasi | Teks v2 tersedia. Pengguna sudah menyalin paragraf pertamanya ke `README.md` (commit `0c01167`, 6 November 2026). Daftar poin fokus belum disalin. | `[README] Jawaban v2 (Private Ethereum) - Deskripsi Aplikasi.md` |
| 9 | [Excel] Oracle & Off-Chain Integration | Draf v3 selesai (rancangan, Oracle dan Mock DSP belum dijalankan) | `[Excel] Jawaban v3 (Private Ethereum) - Oracle & Off-Chain Integration.md` |
| 10 | Implementasi bagian C | Oracle, struktur proyek, OpenAPI, dan panduan integrasi tersedia. Integrasi diuji dengan API DSP fixture pada Hardhat dan Besu. | `oracle/`, `smart-contract/`, `docs/`, `frontend/README.md` |
| 11 | Implementasi bagian A | Frontend selesai (commit `c8b0b64`) | `frontend/` |
| 12 | Implementasi bagian B | Backend pemutaran selesai, seluruh sistem sudah dicoba di Besu lewat browser | `backend/` |
| 13 | README | Lengkap (backend, cara demo, pengujian, evaluasi). Tautan video belum diisi | `README.md` |
| 14 | Evaluasi E1 sampai E5 | Selesai di Besu, semua skenario cocok | `evaluasi/` (baca `evaluasi/README.md`) |
| 15 | [Paper] naskah lengkap | Draf v3 selesai, semua bagian, 6 halaman IEEE termasuk referensi | `[Paper] Jawaban v3 (Final) - Naskah Lengkap.md`, `paper-v3/paper.pdf` |
| 16 | [User Guide] | Draf v1 selesai dengan 8 tangkapan layar | `[User Guide] Jawaban v1 - Panduan Pengguna.md`, `screenshots/` |
| 17 | [Video] naskah | Draf v1 selesai, perkiraan 15 menit | `[Video] Jawaban v1 - Naskah Presentasi dan Demo.md` |

Pendukung:

- `diagrams/fig1-arsitektur-ethereum.*`, `diagrams/fig2-settlement-ethereum.*`: gambar paper baru (PNG dan SVG), dibuat oleh `tools/figs_ethereum.py`.
- `tools/prototype-feasibility/` menyimpan arsip hasil mentah uji kelayakan. Kontrak, konfigurasi, dan tes dipindahkan ke `smart-contract/` di root repository.
- `tools/rounding_check.py`: pemeriksaan sifat kebijakan residu, tidak bergantung platform.
- Versi Fabric (`[Excel] Jawaban - ...`, `[Paper] Jawaban - ...`, `diagrams/fig1-arsitektur.*`, `diagrams/fig2-settlement.*`, `tools/figs.py`) dibiarkan sebagai arsip.

- `diagrams/fig1-arsitektur-final.*`, `fig2-settlement-final.*`, `fig3-batching.png`: gambar paper v3, dibuat oleh `tools/figs_final.py` dan `tools/fig_batching.py`. `tools/paper_to_ieee.py` mengubah naskah menjadi LaTeX IEEE untuk memeriksa jumlah halaman.

Pekerjaan yang masih terbuka: uji manual dengan ekstensi MetaMask asli, rekam video dan isi tautannya di `README.md`, pindahkan dokumen ke Google Docs, dan perbarui Excel (hasil evaluasi, serta Mock DSP menjadi backend pemutaran). Bonus tidak dikerjakan atas keputusan pengguna. Commit dilakukan pengguna sendiri.

Preferensi pengguna: revisi dokumen ditulis di berkas baru, jadi berkas lama jangan ditimpa.

## Keputusan desain yang dipakai

Pegangan agar semua dokumen tetap konsisten. Jika ada yang berubah, ubah di Excel, Paper, dan README sekaligus.

- **Platform:** private Ethereum, Hyperledger Besu 26.11.0, QBFT, 4 validator (Distributor, Label, Publisher, LMK), chain ID 40350, fork Cancun, batas gas blok 100 juta, *allowlist* node.
- **Smart contract:** Solidity 0.8.38 (`viaIR`, `evmVersion: cancun`), OpenZeppelin 5.6.1, satu kontrak `RoyaltyDistribution` untuk semua karya. Saldo simulasi, tanpa penarikan.
- **Pengembangan:** Hardhat 3 (`hardhat-toolbox-viem`, Ignition). Wallet MetaMask lewat wagmi. Backend pemutaran menjadi sumber data DSP. Frontend memakai RPC Besu untuk riwayat dan transaksi kontrak.
- **Pertanyaan penelitian:** RQ1 dan RQ2 usulan Pak Hari (di Excel masih berstatus bisa berubah).
- **Deduplikasi dua tingkat:** `batchId`, ditambah kunci `usage` dari `keccak256(workId, dspId, period)`. Ini tambahan dari usulan Pak Hari, karena `batchId` saja tidak menangkap data sama dengan ID baru.
- **Versi aturan:** *append-only*, dipilih dari periode pemutaran (bukan waktu batch tiba), aktif setelah disetujui semua penerima, tidak bisa berlaku surut.
- **Periode:** `uint32`, jam sejak Unix epoch UTC. Periode masa depan ditolak.
- **Residu:** `CARRY_FORWARD` (bawaan) dan `DESIGNATED_ACCOUNT` (pembanding). Kontrak cukup menyimpan `cumGross`.
- **Oracle:** pola *pull* terjadwal (60 s) ke `GET /v1/batches?after={cursor}&limit={n}` dengan API key. Tanda tangan EIP-712 DSP diverifikasi di oracle dan di kontrak terhadap `signer` on-chain. Kursor dan antrean SQLite disimpan dalam satu transaksi database, simulasi `eth_call` sebelum kirim, lalu kirim serial. `DuplicateBatch` dicatat selesai, penolakan lain masuk karantina. Retry 3 kali + circuit breaker (5 gagal, 60 s) + URL cadangan (*mirror*, berupa *listener* kedua Mock DSP sehingga tetap 7 kontainer). Ukuran batch ditentukan DSP, bukan oracle. Rincian di Excel v3.
- **Evaluasi:** E1 (RQ1, 100 batch), E2 (RQ2, 240 baris, `L` = 1/5/20/60/120/240, waktu blok 2 s dan 1 s, gas per baris), E3 (kegagalan oracle dan validator), E4 (keamanan, Slither), E5 (fungsional).
- **Asumsi yang bisa diubah:** `ADMIN` dari LMK, `ORACLE` dari Distributor, tarif tetap per DSP, koreksi data setelah settlement belum didukung.

## Menunggu keputusan tim

Rincian ada pada "Catatan untuk tim" di dokumen Excel v2, Excel v3, dan pada `REVISI - Pindah ke Private Ethereum.md`.

1. **Salin isi v2 dan v3** ke Excel, Google Docs, dan `README.md`. Pada 13 November 2026 pengguna menilai isi v2 sudah cukup, tetapi sebagian belum disalin ke Excel, Paper, dan README.
2. **Sampaikan perubahan platform ke Pak Hari atau asisten.** Spesifikasi membolehkan platform apa pun, jadi Besu seharusnya aman, tetapi proposal lama menyebut Fabric dan tautan Private Ethereum pada spesifikasi mengarah ke Geth.
3. **Isi Excel yang masih perlu dikoreksi:** F-02, NF-02, kolom Blockchain Use Case, F-07 sampai F-09, kata "instan" pada Short Description.
4. **`signer` DSP belum bisa diganti atau dinonaktifkan** di kontrak. Tambah method (misalnya `setDspSigner`), yang ikut mengubah kolom Smart Contract, atau tulis sebagai keterbatasan (catatan 4 Excel v3).

## Risiko jadwal

Menurut timeline, private chain dan contract skeleton seharusnya selesai pada W6, logika bisnis pada W7, Smart Contract v1 pada W8, dan Oracle MVP pada W9 (minggu ini). Per 13 November 2026, repository masih berisi `README.md`, `LICENSE`, `artifacts/`, dan empat folder kode yang kosong. Prototipe uji kelayakan bisa menjadi titik awal, tetapi harus ditinjau ulang dan ditulis tim sendiri.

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
- Metadata referensi dari Crossref dan OpenAlex. Rincian mana yang sudah dibaca penuh ada di catatan dokumen Paper v2.

**Uji kelayakan prototipe (6 November 2026, satu laptop, bukan hasil evaluasi)**

Rincian ada di `REVISI - Pindah ke Private Ethereum.md`, dan data mentah di `tools/prototype-feasibility/results/`. Kontainer dan image Besu sudah dihapus setelah pengujian.

- Empat validator Besu + QBFT berjalan di Docker, sekitar 300 MB memori per node.
- 15 tes kontrak lolos, termasuk semua contoh angka residu pada dokumen. Ukuran kontrak 12,5 KB.
- Gas per baris `CARRY_FORWARD`: 220.932 (`L=1`), 101.265 (`L=5`), 60.714 (`L=20`), 51.716 (`L=60`), 49.486 (`L=120`), 48.405 (`L=240`). Hardhat dan Besu memberi angka per baris yang sama.
- Latensi per transaksi sekitar 2 s (blok 2 s) dan 1 s (blok 1 s), dengan `pollingInterval` 200 ms.
- Pengiriman bersamaan: satu sukses, satu gagal, saldo naik sekali. Log identik di empat validator.
- Satu validator mati: tetap jalan. Dua validator mati: blok berhenti, lalu pulih sekitar 68 s setelah hidup lagi. Node di luar *allowlist*: 0 peer.
- Slither: 0 High. Ignition: berhasil setelah pengaturan pada catatan Excel v2.
- Belum diuji: MetaMask di browser, frontend asli, layanan Oracle dan Mock DSP asli, Playwright, serta jaringan di beberapa mesin.

## Langkah berikutnya

1. Tim menyalin isi v2 dan v3, lalu mengabarkan perubahan platform ke Pak Hari atau asisten.
2. Coba alur demo dengan ekstensi MetaMask asli, lalu rekam video.
3. Pindahkan Paper v3 dan User Guide v1 ke Google Docs, lalu samakan Excel dengan hasil evaluasi.

## Log sesi

**19 Desember 2026.** Mengerjakan bagian B di `backend/`: katalog `workId` ke MP3, sesi audio bertoken, satu pemutaran per sesi, rekap per karya dan jam UTC, serta API batch EIP-712. Satu batch berisi satu karya per jam agar karya tanpa aturan aktif tidak menggagalkan karya lain (gas per baris lebih tinggi, setara `L=1` di E2). `package-lock.json` disinkronkan karena commit frontend tidak menyertakannya, sehingga `npm ci` gagal. Pemeriksaan tipe dan semua tes lulus, dan empat tes integrasi oracle lulus di Besu. Alur penuh dicoba di Chrome dengan provider MetaMask tiruan: 1 pemutaran bertarif 100 mengkreditkan 60/40, lalu 3 pemutaran karya kedua mengkreditkan 210/90 setelah backend sempat dimatikan dan oracle pulih sendiri. Ekstensi MetaMask asli belum diuji. Tidak ada commit.

**10 Desember 2026.** Mengerjakan bagian C. Oracle mengambil data lewat API DSP, memverifikasi EIP-712, menyimpan kursor dan antrean di SQLite, serta merekonsiliasi pengiriman dari hash transaksi yang tersimpan. Menggunakan ulang kontrak dan tes dari prototipe di struktur repositori sesuai spesifikasi. Menambahkan OpenAPI, skema manifest deployment, dan panduan integrasi. Pemeriksaan tipe lulus. `npm test` meluluskan 24 tes, dan empat tes integrasi yang sama lulus saat diarahkan ke jaringan Besu lokal empat validator. Uji CLI dengan kontrak yang dipasang melalui Ignition dan alamat hasil ekspor mengkreditkan 60 unit ke artis dan 40 unit ke label dari API HTTP fixture. Event kontrak diuji sebagai data yang dibutuhkan dasbor.

**5 November 2026.** Membaca spesifikasi, timeline, draf Excel, Paper, User Guide, dan tiga paper referensi. Menulis item 1 sampai 8 untuk Hyperledger Fabric. Menambah referensi baru setelah memverifikasi metadata. Membuat dua gambar. Tidak ada kode implementasi dan tidak ada commit.

**6 November 2026.** Pengguna memutuskan pindah ke private Ethereum dengan syarat "umum/gampang/feasible" dan revisi di berkas baru. Memeriksa status Geth, Besu, Hardhat, dan alat lain. Menjalankan prototipe sekali pakai di scratchpad untuk menguji desain, lalu menulis Excel v2, Paper v2, README v2, gambar baru, dan daftar revisi. Berkas versi Fabric dan `README.md` tidak diubah. Tidak ada commit.

**13 November 2026.** Pengguna meminta hanya kolom Oracle & Off-Chain Integration, ditulis sebagai berkas baru (v3); kolom lain dianggap sudah cukup seperti v2. Membaca ulang PDF Excel (kolom Oracle masih "Lorem ipsum"), spesifikasi bagian 6, timeline W9 dan W10, Excel v2, Paper v2 bagian F, dan kode EIP-712 pada prototipe. Mengecek halaman scsfg.io "Oracle manipulation" dan contoh oracle Costa (Medium menolak akses, jadi dibaca dari versi DEV Community). Menulis `[Excel] Jawaban v3 (Private Ethereum) - Oracle & Off-Chain Integration.md`. Mencatat bahwa pengguna sudah menyalin paragraf pertama README v2 dan meng-commit `artifacts/` (commit `0c01167`). Tidak ada kode, tidak ada commit, dan berkas lain tidak diubah.

### 20 Desember 2026

- Evaluasi akhir di Besu: 500 baris cocok dengan kalkulator Python (selisih 0), 120 pengiriman ulang ditolak, varian tanpa deduplikasi lebih bayar 1.052.759 unit (117,5%). Gas per baris turun 78% dari L=1 ke L=240.
- Paper v3, User Guide v1, dan naskah video v1 ditulis. Alur deployment dan demo dijalankan sekali penuh pada jaringan baru. Antarmuka diuji dengan penyedia wallet tiruan, bukan ekstensi MetaMask.
- Dependensi `ws`, `tmp`, dan `zod` dinaikkan karena `npm audit`. Sisa temuan berasal dari `zod` versi lama milik Hardhat.
- Tes akhir lolos: kontrak 20, oracle 6, backend 6, typecheck, dan build frontend. Jaringan dan data uji sudah dihapus, berkas `.env` lokal dibiarkan.
