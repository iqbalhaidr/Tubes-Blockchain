# Prototipe uji kelayakan

Kode sekali pakai untuk memastikan stack private Ethereum (Besu, QBFT, Hardhat 3) dan desain kontrak benar-benar berjalan. **Bukan implementasi final**, belum diaudit, dan angkanya bukan hasil evaluasi. Boleh dijadikan rujukan, tetapi tim sebaiknya menulis dan meninjau sendiri kode finalnya.

Kunci pada `hardhat.config.ts` dan `scripts/genesis-alloc.mjs` diturunkan dari teks tetap, jadi hanya aman untuk uji lokal. Jangan dipakai di jaringan lain.

## Menjalankan

```bash
npm ci --ignore-scripts
npx hardhat test nodejs --coverage --gas-stats
NET=local npx hardhat run scripts/measure.ts

# Jaringan Besu
BLOCK_PERIOD=2 node scripts/genesis-alloc.mjs > /tmp/qbft.json
python3 network/generate.py /tmp/besu-net /tmp/qbft.json
(cd /tmp/besu-net && docker compose up -d)
NET=besu LS=240,60,5 POLL=200 npx hardhat run scripts/measure.ts
NET_DIR=/tmp/besu-net npx hardhat run scripts/besu-check.ts --network besu
HARDHAT_IGNITION_CONFIRM_DEPLOYMENT=true npx hardhat ignition deploy ignition/modules/Royalty.ts --network besu
(cd /tmp/besu-net && docker compose down)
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
