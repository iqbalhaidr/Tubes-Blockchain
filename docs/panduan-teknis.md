# Panduan Teknis

Rincian cara kerja dan integrasi antarkomponen. Cara menjalankan aplikasi ada di [README](../README.md), dan skema lengkap API ada di [openapi.json](openapi.json).

## Alur data

1. Frontend meminta sesi pemutaran ke backend, lalu memutar audio dari URL yang diberikan.
2. Backend menghitung pemutaran yang memenuhi syarat dan merekapnya menjadi batch bertanda tangan.
3. Oracle mengambil batch dari backend, memeriksanya, lalu mengirimkannya ke kontrak.
4. Kontrak memeriksa ulang tanda tangan dan membagi royalti ke saldo penerima.
5. Frontend membaca saldo dan riwayat langsung dari RPC Besu. Transaksi pengguna ditandatangani di MetaMask.

## Backend

| Endpoint | Pengguna | Fungsi |
|---|---|---|
| `GET /v1/tracks` | Frontend | Daftar lagu |
| `POST /v1/playback/sessions` | Frontend | Membuat sesi pemutaran untuk satu karya |
| `GET /v1/playback/sessions/{id}/audio` | Frontend | Mengirim audio sesi tersebut |
| `GET /v1/batches` | Oracle | Mengambil batch, dengan API key |

- Sesi berlaku 10 menit, paling banyak 60 sesi per menit untuk setiap alamat IP.
- Pemutaran dihitung setelah server mengirim audio sesuai laju putar selama 10 detik. Satu sesi dihitung paling banyak sekali. Server hanya mengetahui audio yang dikirim, bukan apakah audio itu benar-benar didengar.
- Setelah jam UTC ditutup, pemutaran direkap menjadi satu batch untuk setiap karya dan jam. Dengan begitu, karya yang belum memiliki aturan aktif tidak menggagalkan karya lain.
- Untuk menambah lagu, taruh MP3 di `backend/audio/` dan daftarkan di `backend/catalog.json`. Durasinya minimal 15 detik. Tiga lagu bawaan adalah melodi sintetis buatan sendiri.

## Format batch

Batch ditandatangani dengan EIP-712. ID berupa teks ASCII dienkode menjadi `bytes32` dengan padding nol di kanan, dan `period` adalah jumlah jam sejak Unix epoch (UTC).

```text
Domain      name = RoyaltyDistribution, version = 1, chainId = 40350, verifyingContract = alamat kontrak
UsageBatch  bytes32 batchId, bytes32 dspId, UsageLine[] lines
UsageLine   bytes32 workId, uint32 period, uint64 playCount
```

Kontrak menolak `batchId` yang sama, dan juga menolak kombinasi karya, DSP, dan jam yang sudah pernah dibayar. Implementasi tanda tangannya ada di [oracle/src/batch.ts](../oracle/src/batch.ts).

## Oracle

Oracle menyimpan kursor, antrean, dan hasil di `oracle/data/oracle.sqlite`, sehingga dapat melanjutkan pekerjaan setelah dihentikan. Jalankan hanya satu proses untuk setiap akun oracle. Perintah `npm run oracle:once` menjalankan satu siklus saja.

| Status | Arti |
|---|---|
| `PENDING` | Lolos pemeriksaan awal dan menunggu dikirim |
| `SENT` | Transaksi sudah ditandatangani, menunggu masuk blok |
| `SETTLED` | Royalti sudah dibagikan |
| `DUPLICATE` | Batch sudah pernah diproses, tidak dibayar lagi |
| `QUARANTINED` | Batch ditolak. Alasannya tercatat di log |

Jika backend tidak dapat dihubungi, oracle mencoba ulang, lalu beralih ke `DSP_MIRROR_URL` bila diisi. Setelah lima kegagalan berturut-turut, alamat tersebut diberi jeda 60 detik. Kursor hanya maju setelah data tersimpan, jadi gangguan tidak membuat batch terlewat.

## Evaluasi

Skrip untuk evaluasi di laporan ada di `smart-contract/evaluation/`. Jalankan dari folder `smart-contract/` dengan jaringan Besu yang hidup. Skrip keempat mematikan dan menyalakan validator, jadi pakai jaringan uji.

```sh
NET=besu OUT=hasil.json npx hardhat run evaluation/evaluate.ts       # ketepatan, replay, gangguan API
python3 evaluation/expected_payout.py hasil.json                     # pemeriksaan independen
NET=besu POLL=200 REPS=5 npx hardhat run evaluation/measure.ts       # gas dan latensi per ukuran batch
NET_DIR=$PWD/../.besu npx hardhat run evaluation/besu-check.ts --network besu   # kegagalan validator
```
