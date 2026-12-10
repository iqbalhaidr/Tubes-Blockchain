# Integrasi frontend

Untuk membaca data Besu, jalankan deployment sesuai [README utama](../README.md) lalu ambil `smart-contract/deployment.local.json` dari perintah `npm run contract:export`. Manifest mengikuti [skema deployment](../docs/deployment.schema.json).

| Bagian web | Data yang dipakai |
|---|---|
| Katalog dan pemutar | [OpenAPI](../docs/openapi.json) mendefinisikan `GET /v1/tracks` dan `POST /v1/playback/sessions`. Gunakan `streamUrl` dari sesi sebagai sumber audio. |
| Akun MetaMask | Gunakan chain ID `40350` dan RPC dari manifest atau konfigurasi frontend. Baca `participants(wallet)` dan `hasRole(DEFAULT_ADMIN_ROLE, wallet)` untuk menampilkan menu. |
| Royalti Saya | Baca `balances(wallet)` dan filter event `RoyaltyCredited` berdasarkan `account`. Gunakan hash transaksi dari log. |
| Detail kredit | Cocokkan `batchId`, `workId`, dan `period` dengan `UsageSettled` untuk jumlah pemutaran dan versi aturan. Gunakan `BatchSettled` untuk DSP dan jumlah baris. |

Data jumlah bermain dan saldo yang dibaca dari ABI dapat bertipe `bigint`. Simpan presisinya saat memformat nilai. Periode kontrak adalah jam UTC sejak epoch. Konversi ke waktu lokal untuk tampilan jika diperlukan. Backend pemutaran dan frontend memakai `workId` ASCII yang sama seperti di kontrak.
