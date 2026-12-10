# Prototipe uji kelayakan

Kode sekali pakai untuk memastikan stack private Ethereum (Besu, QBFT, Hardhat 3) dan desain kontrak benar-benar berjalan. **Bukan implementasi final**, belum diaudit, dan angkanya bukan hasil evaluasi. Boleh dijadikan rujukan, tetapi tim sebaiknya menulis dan meninjau sendiri kode finalnya.

Kunci pada `hardhat.config.ts` dan `scripts/genesis-alloc.mjs` diturunkan dari teks tetap, jadi hanya aman untuk uji lokal. Jangan dipakai di jaringan lain.

## Menjalankan ulang

Kode kontrak, konfigurasi Hardhat, skrip pengukuran, dan tes sudah dipindahkan ke `smart-contract/`. Panduan Besu dan oracle ada di [README root](../../../README.md). Data pada `results/` berasal dari uji kelayakan awal.

```bash
npm ci
npm test
cd smart-contract
NET=local npx hardhat run scripts/measure.ts

# Setelah jaringan Besu lokal hidup
NET=besu LS=240,60,5 POLL=200 npx hardhat run scripts/measure.ts
NET_DIR=../.besu npx hardhat run scripts/besu-check.ts --network besu
```

`besu-check.ts` mematikan dan menghidupkan validator, jadi jalankan pada jaringan uji saja.

## Isi `results/`

| Berkas | Isi |
|---|---|
| `hardhat-carry-forward.csv`, `hardhat-designated-account.csv` | Gas untuk semua `L` di simulator Hardhat |
| `besu-blok2s-polling4000ms.csv` | Besu, blok 2 s, polling viem bawaan. Latensinya terbaca sekitar 4 s karena polling |
| `besu-blok2s-polling200ms.csv`, `besu-blok1s-polling200ms.csv` | Besu, polling 200 ms |
| `qbftConfigFile-contoh.json` | Konfigurasi genesis yang dipakai pada percobaan blok 1 s |
| `slither-ringkasan.txt` | Temuan Slither |

Pengujian dilakukan satu kali pada 6 November 2026, di satu laptop (22 CPU logis, RAM 15 GB, Docker 29.8.1, Node 24.11).
