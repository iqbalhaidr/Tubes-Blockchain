# Tugas Besar IF4035 Blockchain

## Deskripsi Aplikasi
Sistem distribusi royalti musik berbasis private Ethereum (Hyperledger Besu dengan konsensus QBFT) untuk konsorsium distributor, record label, publisher, dan LMK/MRO. Layanan oracle menarik data pemutaran dari API Digital Service Provider (DSP), lalu mengirimkannya ke smart contract yang memverifikasi tanda tangan DSP, menghitung royalti, dan mengkreditkannya ke saldo setiap penerima (artis, komposer, label, publisher, distributor, dan LMK) sesuai aturan bagi hasil yang berlaku.

## System Requirements

- Node.js 24.15+ dan npm untuk Hardhat, oracle, dan pengujian.
- Docker dengan Compose untuk jaringan lokal Besu. Empat validator memakai port loopback 18545–18548 dan chain ID 40350.

## Run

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

Ignition menyimpan alamat kontrak. Perintah ekspor membuat `smart-contract/deployment.local.json` berisi chain ID, alamat, ABI, dan URL RPC yang bisa dibagikan ke frontend. Salin alamat kontrak ke konfigurasi oracle.

### Deployment Integrasi Oracle

Salin [oracle/.env.example](oracle/.env.example) ke `oracle/.env`. Isi `ROYALTY_CONTRACT_ADDRESS`, `ORACLE_PRIVATE_KEY` dari akun berperan oracle di chain, `DSP_BASE_URL`, dan `DSP_API_KEY`. Alamat RPC dan chain ID sudah memiliki nilai bawaan untuk Besu lokal.

```sh
npm run contract:build
npm run oracle:start
```

Gunakan `npm run oracle:once` untuk satu siklus polling, dan periksa log `batch_result` untuk hash transaksi serta hasil settlement. [Panduan integrasi dan verifikasi lokal](docs/integrasi.md)

#### Menjalankan oracle dengan Docker Compose

Setelah Besu berjalan dan kontrak sudah di-deploy, jalankan `npm run contract:build` untuk menyiapkan ABI. Isi `oracle/.env` seperti di atas. Untuk backend yang berjalan di host Docker Desktop, setel `DSP_BASE_URL=http://host.docker.internal:8080` dan pastikan backend menerima koneksi dari Docker. Jika memakai mirror di host, setel `DSP_MIRROR_URL` dengan hostname yang sama.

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

Salin [frontend/.env.example](frontend/.env.example) ke `frontend/.env` dan isi `PLAYBACK_API_URL` dengan alamat backend pemutaran.

```sh
npm run frontend:dev
```

Buka `http://127.0.0.1:5173`, hubungkan MetaMask, lalu pilih **Tambah / ganti ke jaringan Besu**. Gunakan `npm run frontend:build` dan `npm run frontend:preview` untuk build produksi. Jika backend belum siap, `npm run frontend:mock` menjalankan mock katalog dan audio. [Panduan frontend](frontend/README.md)

## Demo

Jalankan `npm test` untuk melihat pengujian alur dari API DSP fixture ke kredit dan event blockchain. Jalankan `npm run typecheck` untuk memeriksa tipe kode oracle dan frontend.

- **Frontend dan backend pemutaran** memakai [OpenAPI](docs/openapi.json) untuk katalog dan sesi audio.
- **Backend pemutaran dan oracle** memakai [OpenAPI](docs/openapi.json) untuk pagination dan batch EIP-712.
- **Frontend dan blockchain** memakai manifest [skema deployment](docs/deployment.schema.json) dan ABI kontrak. [Panduan frontend](frontend/README.md)

## Struktur Repository

| Direktori | Isi |
|---|---|
| `frontend/` | Web DApp React + Vite + wagmi: katalog dan pemutar, MetaMask, admin, karya, bagi hasil, dasbor royalti, audit settlement |
| `smart-contract/` | Solidity, Hardhat, Ignition, konfigurasi Besu, dan tes kontrak serta integrasi |
| `oracle/` | Layanan polling, validasi, antrean SQLite, dan relay transaksi |
| `docs/` | OpenAPI, skema deployment, dan panduan integrasi |
| `artifacts/` | Dokumen tugas besar dan arsip hasil uji kelayakan |

## Contributors
### Kelompok 5

| Nama | NIM |
|------|-----|
| Julius Arthur | 13523030 | 
| Muhammad Luqman Hakim | 13523044 | 
| Muhammad Iqbal Haidar | 13523111 | 
