# Backend Pemutaran

Backend ini berperan sebagai DSP. Tugasnya menyajikan audio lewat sesi yang divalidasi server, mencatat pemutaran, merekapnya per karya dan jam, lalu menyediakan batch bertanda tangan EIP-712 untuk oracle. API mengikuti [OpenAPI](../docs/openapi.json).

Teknologi: Node.js (`node:http`, `node:sqlite`), TypeScript, viem, dan zod. Format batch dan tanda tangan memakai ulang `oracle/src/batch.ts` agar selalu sama dengan oracle.

## Menjalankan

Jalankan setelah kontrak di-deploy. Salin `backend/.env.example` ke `backend/.env`, lalu isi:

| Variabel | Nilai |
|---|---|
| `ROYALTY_CONTRACT_ADDRESS` | Alamat kontrak, sama dengan `oracle/.env` |
| `DSP_PRIVATE_KEY` | Kunci penanda tangan batch. Untuk demo: `node smart-contract/network/demo-accounts.mjs 11 --key` |
| `DSP_API_KEY` | Teks acak bebas, sama dengan `oracle/.env` |

```sh
npm run backend:start        # http://127.0.0.1:8080
```

Log `backend_started` menampilkan alamat `signer`. Admin mendaftarkan alamat itu di form **Daftarkan DSP**.

## Cara kerja

1. `POST /v1/playback/sessions` membuat sesi untuk satu `workId` (berlaku 10 menit, maksimal 60 sesi per menit per alamat IP).
2. `GET .../audio?token=...` mengirim MP3 sesuai laju putar, dengan cadangan 5 detik. Pemutaran dihitung saat durasi audio terkirim **dan** waktu sejak pengiriman dimulai mencapai `PLAY_THRESHOLD_SECONDS` (bawaan 10). Koneksi yang diputus sebelum itu tidak dihitung, dan satu sesi dihitung paling banyak sekali.
3. Setiap 30 detik, pemutaran pada jam UTC yang sudah ditutup direkap menjadi batch. Setiap pasangan karya dan jam terbit tepat satu kali, sesuai kunci deduplikasi kontrak.
4. Oracle mengambil batch lewat `GET /v1/batches` dengan API key.

Satu batch berisi satu karya pada satu jam (`DSP01-IDA012600001-499360`). Kontrak menolak seluruh batch jika satu barisnya bermasalah, jadi dengan cara ini karya yang belum punya aturan aktif tidak ikut menggagalkan karya lain. Konsekuensinya, gas per baris lebih tinggi daripada batch besar.

## Demo tanpa menunggu pergantian jam

```sh
npm run backend:publish -- IDA012600001
```

Perintah ini menerbitkan rekap karya tersebut untuk jam yang sedang berjalan. Perhatikan dua hal:

- Putar lagu secukupnya dulu. Pemutaran karya yang sama pada sisa jam itu tidak bisa dilaporkan lagi karena kontrak hanya menerima satu laporan per karya per jam.
- Daftarkan karya dan aktifkan aturan bagi hasilnya sebelum batch terbit. Jika belum, oracle mengkarantina batch dengan alasan `NoActiveRule`.

Dengan tarif 1 unit, satu pemutaran terlalu kecil untuk dibagi 60/40. Daftarkan DSP dengan tarif 100 agar satu pemutaran menghasilkan 60 dan 40 unit.

## Menambah lagu

Taruh MP3 di `backend/audio/`, lalu tambahkan `workId`, judul, artis, path, dan durasinya ke `backend/catalog.json`. Durasi minimal adalah ambang pemutaran ditambah 5 detik. Tiga lagu bawaan adalah melodi sintetis buatan sendiri, jadi bebas dipakai.

## Pengujian

```sh
npm test --workspace backend
```

## Batasan

- Server hanya mengetahui audio yang dikirim, bukan apakah audio benar-benar didengar. Jeda di pemutar tidak menghentikan pengiriman.
- Simpan `backend/data/` selama memakai chain yang sama. Saat membuat jaringan demo baru, hapus `backend/data/` dan `oracle/data/`.
