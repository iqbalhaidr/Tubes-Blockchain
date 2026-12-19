# Tugas Besar IF4035 Blockchain

## Deskripsi Aplikasi
Sistem distribusi royalti musik berbasis private Ethereum (Hyperledger Besu dengan konsensus QBFT) untuk konsorsium distributor, record label, publisher, dan LMK/MRO. Backend pemutaran berperan sebagai Digital Service Provider (DSP): pendengar memutar lagu dari katalog, lalu backend mencatat dan merekap pemutarannya. Layanan oracle menarik rekap bertanda tangan itu dari API DSP, lalu mengirimkannya ke smart contract yang memverifikasi tanda tangan DSP, menghitung royalti, dan mengkreditkannya ke saldo setiap penerima (artis, komposer, label, publisher, distributor, dan LMK) sesuai aturan bagi hasil yang berlaku.

## System Requirements

- Node.js 24.15+ dan npm untuk Hardhat, oracle, backend, frontend, dan pengujian.
- Docker dengan Compose untuk jaringan lokal Besu. Empat validator memakai port loopback 18545–18548 dan chain ID 40350. Keempatnya memakai sekitar 1,3 GB memori.
- Browser dengan ekstensi MetaMask.
- Python 3 hanya untuk memeriksa hasil evaluasi.

## Run

Urutannya: private chain, smart contract, backend pemutaran, oracle, lalu frontend. Semua perintah dijalankan dari root repository.

```sh
npm ci
```

### Menjalankan Private Chain

```sh
npm run besu:generate
docker compose -f .besu/compose.yml up -d
docker compose -f .besu/compose.yml ps
```

Tunggu empat validator hidup. RPC distributor berada di `http://127.0.0.1:18545`. Jaringan ini memakai kunci demo untuk uji lokal.

### Deployment Smart Contract

```sh
npm run contract:deploy
npm run contract:export
```

Jawab `y` saat diminta konfirmasi. Ignition menyimpan alamat kontrak. Perintah ekspor membuat `smart-contract/deployment.local.json` berisi chain ID, alamat, ABI, dan URL RPC yang bisa dibagikan ke frontend. Salin alamat kontrak ke konfigurasi backend dan oracle.

### Menjalankan Backend Pemutaran

Salin [backend/.env.example](backend/.env.example) ke `backend/.env`, lalu isi `ROYALTY_CONTRACT_ADDRESS`, `DSP_PRIVATE_KEY`, dan `DSP_API_KEY` (teks acak bebas). Untuk demo, kunci penanda tangan bisa diambil dari akun demo indeks 11:

```sh
node smart-contract/network/demo-accounts.mjs 11 --key
npm run backend:start
```

Log `backend_started` menampilkan alamat `signer` yang perlu didaftarkan admin di halaman Admin. [Panduan backend](backend/README.md)

### Deployment Integrasi Oracle

Salin [oracle/.env.example](oracle/.env.example) ke `oracle/.env`. Isi `ROYALTY_CONTRACT_ADDRESS`, `ORACLE_PRIVATE_KEY` dari akun berperan oracle di chain (demo: indeks 1), dan `DSP_API_KEY` yang sama dengan backend. Alamat backend, alamat RPC dan chain ID sudah memiliki nilai bawaan untuk Besu lokal.

```sh
npm run contract:build
npm run oracle:start
```

Gunakan `npm run oracle:once` untuk satu siklus polling, dan periksa log `batch_result` untuk hash transaksi serta hasil settlement. [Panduan integrasi dan verifikasi lokal](docs/integrasi.md)

#### Menjalankan oracle dengan Docker Compose

Setelah Besu berjalan dan kontrak sudah di-deploy, jalankan `npm run contract:build` untuk menyiapkan ABI. Isi `oracle/.env` seperti di atas. Untuk backend yang berjalan di host Docker Desktop, setel `DSP_BASE_URL=http://host.docker.internal:8080` dan pastikan backend menerima koneksi dari Docker. Jika memakai mirror di host, setel `DSP_MIRROR_URL` dengan hostname yang sama. Di Linux, isi `HOST=172.28.77.1` di `backend/.env` dan `DSP_BASE_URL=http://172.28.77.1:8080` di `oracle/.env`.

```sh
docker compose -f .besu/compose.yml -f compose.oracle.yml up -d oracle
docker compose -f .besu/compose.yml -f compose.oracle.yml logs -f oracle
```

Gunakan kedua file Compose dalam urutan tersebut. Oracle memakai image resmi Node.js, menginstal dependensi saat kontainer mulai, dan menyimpan antrean SQLite pada volume `oracle-data`. Compose mengarahkan RPC ke validator `distributor`. Untuk menghentikan oracle sambil mempertahankan jaringan dan antrean:

```sh
docker compose -f .besu/compose.yml -f compose.oracle.yml stop oracle
```

### Menjalankan Frontend

Setelah kontrak di-deploy dan diekspor, salin manifest ke frontend. Perintah ini juga menyelaraskan ABI bertipe.

```sh
npm run frontend:sync
```

Salin [frontend/.env.example](frontend/.env.example) ke `frontend/.env`.

```sh
npm run frontend:dev
```

Buka `http://127.0.0.1:5173`, hubungkan MetaMask, lalu setujui penambahan jaringan Besu. Jika tawaran itu tertutup, pilih **Tambah / ganti ke jaringan Besu**. Gunakan `npm run frontend:build` dan `npm run frontend:preview` untuk build produksi. [Panduan frontend](frontend/README.md)

## Demo

<!-- TODO: ganti dengan tautan video final. -->
Video demonstrasi: _tautan menyusul_

1. **Admin** mendaftarkan artis, label, dan DSP (tarif 100 unit), lalu mengisi pool.
2. **Label** mendaftarkan karya `IDA012600001` dan mengajukan aturan bagi hasil 60/40. Artis dan label menyetujuinya.
3. **Pendengar** memutar lagu di katalog selama minimal 10 detik, tanpa login.
4. Batch terbit otomatis setelah jam UTC ditutup. Untuk demo, terbitkan langsung dengan `npm run backend:publish -- IDA012600001`.
5. Oracle mengirim batch ke kontrak. Satu pemutaran menghasilkan 60 unit untuk artis dan 40 unit untuk label, dan log transaksinya tampil di halaman Audit Settlement.

Untuk memulai jaringan demo baru, matikan semua layanan, jalankan `docker compose -f .besu/compose.yml down`, hapus `.besu/`, `smart-contract/ignition/deployments/`, `oracle/data/`, dan `backend/data/`, lalu ulangi langkah di atas dengan alamat kontrak yang baru.

## Pengujian dan Evaluasi

```sh
npm run typecheck
npm test
```

`npm test` mencakup kontrak, oracle, backend, dan alur dari API DSP sampai kredit di blockchain. Skrip evaluasi berikut memerlukan jaringan Besu yang hidup dan dijalankan dari `smart-contract/`.

```sh
NET=besu OUT=hasil.json npx hardhat run scripts/evaluate.ts       # ketepatan, replay, gangguan API
python3 scripts/expected_payout.py hasil.json                     # pemeriksaan independen
NET=besu POLL=200 REPS=5 npx hardhat run scripts/measure.ts       # gas dan latensi per ukuran batch
NET_DIR=$PWD/../.besu npx hardhat run scripts/besu-check.ts --network besu   # kegagalan validator
```

Hasil mentah yang dipakai di laporan ada di `artifacts/evaluasi/`.

## Dokumentasi Integrasi

- **Frontend dan backend pemutaran** memakai [OpenAPI](docs/openapi.json) untuk katalog dan sesi audio.
- **Backend pemutaran dan oracle** memakai [OpenAPI](docs/openapi.json) untuk pagination dan batch EIP-712.
- **Frontend dan blockchain** memakai manifest [skema deployment](docs/deployment.schema.json) dan ABI kontrak. [Panduan frontend](frontend/README.md)

## Struktur Repository

| Direktori | Isi |
|---|---|
| `frontend/` | Web DApp React + Vite + wagmi: katalog dan pemutar, MetaMask, admin, karya, bagi hasil, dasbor royalti, audit settlement |
| `smart-contract/` | Solidity, Hardhat, Ignition, konfigurasi Besu, dan tes kontrak serta integrasi |
| `backend/` | Backend pemutaran (DSP): katalog, sesi audio, pencatatan pemutaran, dan API batch bertanda tangan |
| `oracle/` | Layanan polling, validasi, antrean SQLite, dan relay transaksi |
| `docs/` | OpenAPI, skema deployment, dan panduan integrasi |
| `artifacts/` | Dokumen tugas besar dan data hasil evaluasi |

## Contributors
### Kelompok 5

| Nama | NIM |
|------|-----|
| Julius Arthur | 13523030 | 
| Muhammad Luqman Hakim | 13523044 | 
| Muhammad Iqbal Haidar | 13523111 | 
