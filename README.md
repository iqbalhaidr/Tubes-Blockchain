# Sistem Distribusi Royalti Musik

Tugas Besar IF4035 Blockchain, Kelompok 5.

Aplikasi web yang membagi royalti musik secara otomatis berdasarkan data pemutaran. Sistem berjalan di private blockchain (Hyperledger Besu, konsensus QBFT) milik konsorsium distributor, label, publisher, dan LMK.

```mermaid
flowchart LR
    A[Pendengar memutar lagu] --> B[Backend mencatat dan<br/>menandatangani rekap]
    B --> C[Oracle memeriksa rekap]
    C --> D[Smart contract membagi royalti<br/>sesuai aturan bagi hasil]
    D --> E[Saldo artis, label,<br/>dan penerima lain]
```

Backend berperan sebagai layanan streaming (DSP). Aturan bagi hasil baru berlaku setelah disetujui semua penerimanya, dan setiap pembagian dapat diaudit dari log blockchain. Saldo berupa unit simulasi, bukan uang nyata.

## Demo

[Tonton video presentasi dan demo di YouTube](https://youtu.be/RXP23wdU2Hc)

Cara memakai aplikasi untuk setiap peran, lengkap dengan gambar, ada di [User Guide](docs/User%20Guide%20-%20Tugas%20Besar%20IF4035%20Blockchain%20-%20Kel.%205.pdf).

## Kebutuhan Sistem

- Node.js 24.15 atau lebih baru, beserta npm
- Docker dengan Docker Compose, untuk empat validator Besu
- Browser dengan ekstensi MetaMask
- Port: 18545–18548 (Besu), 8080 (backend), dan 5173 (frontend)

## Menjalankan Aplikasi

Jalankan semua perintah dari folder utama repository. Backend, oracle, dan frontend masing-masing memerlukan terminal sendiri.

### 1. Pasang dependensi

```sh
npm ci
```

### 2. Jalankan private chain

```sh
npm run besu:generate
docker compose -f .besu/compose.yml up -d
docker compose -f .besu/compose.yml ps
```

Ulangi perintah terakhir sampai keempat validator berstatus *healthy*.

### 3. Deploy smart contract

```sh
npm run contract:deploy  
npm run contract:export
```

Catat alamat kontrak yang ditampilkan untuk dua langkah berikutnya.

### 4. Jalankan backend

```sh
cp backend/.env.example backend/.env
```

Isi `backend/.env`:

| Variabel | Nilai |
|---|---|
| `ROYALTY_CONTRACT_ADDRESS` | Alamat kontrak dari langkah 3 |
| `DSP_PRIVATE_KEY` | Hasil `node smart-contract/network/demo-accounts.mjs 11 --key` |
| `DSP_API_KEY` | Teks acak bebas |

```sh
npm run backend:start
```

Catat alamat `signer` di log. Admin memerlukannya untuk mendaftarkan DSP.

### 5. Deploy dan hubungkan oracle

```sh
cp oracle/.env.example oracle/.env
```

Isi `oracle/.env`:

| Variabel | Nilai |
|---|---|
| `ROYALTY_CONTRACT_ADDRESS` | Alamat kontrak dari langkah 3 |
| `ORACLE_PRIVATE_KEY` | Hasil `node smart-contract/network/demo-accounts.mjs 1 --key` |
| `DSP_API_KEY` | Sama dengan `backend/.env` |
| `POLL_INTERVAL_MS` | `2000` untuk demo (bawaan 60 detik) |

```sh
npm run oracle:start
```

Log `oracle_started` menandakan oracle sudah terhubung ke kontrak dan siap mengambil rekap dari backend.

### 6. Jalankan frontend

```sh
cp frontend/.env.example frontend/.env
npm run frontend:sync
npm run frontend:dev
```

Buka `http://127.0.0.1:5173`. Selanjutnya, ikuti User Guide bagian 4 untuk menyiapkan MetaMask dan bagian 6 untuk skenario demo. Cara menghentikan dan mengulang dari awal ada di bagian 7.

> Kunci akun demo bersifat publik dan hanya untuk jaringan lokal. Jangan mengirim aset nyata ke akun tersebut.

## Pengujian

```sh
npm run typecheck
npm test
```

Pengujian ini tidak memerlukan jaringan Besu.

## Struktur Repository

| Folder | Isi |
|---|---|
| `frontend/` | Aplikasi web (React, wagmi) |
| `smart-contract/` | Kontrak Solidity, konfigurasi Hardhat dan Besu, tes, serta skrip evaluasi |
| `oracle/` | Layanan yang memeriksa dan mengirim rekap ke kontrak |
| `backend/` | Katalog, pemutaran, dan rekap bertanda tangan |
| `docs/` | [Laporan](docs/Laporan%20-%20Tugas%20Besar%20IF4035%20Blockchain%20-%20Kel.%205.pdf), User Guide, [panduan teknis](docs/panduan-teknis.md), dan [spesifikasi API](docs/openapi.json) |

## Kontributor

| Nama | NIM |
|---|---|
| Julius Arthur | 13523030 |
| Muhammad Luqman Hakim | 13523044 |
| Muhammad Iqbal Haidar | 13523111 |
