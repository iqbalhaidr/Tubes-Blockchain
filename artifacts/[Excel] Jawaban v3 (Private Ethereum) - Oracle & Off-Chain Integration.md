# [Excel] Jawaban v3 (Private Ethereum): Oracle & Off-Chain Integration

Kelompok 5, draf 13 November 2026 (timeline W9). Berkas ini hanya berisi kolom **Oracle & Off-Chain Integration**. Kolom lain tetap mengikuti `[Excel] Jawaban v2 (Private Ethereum) - Technology Stack, Smart Contract, Implementation & Evaluation.md`, dan isinya konsisten dengan subbagian Methodology F pada Paper v2.

Seluruh isi adalah **rancangan**. Oracle dan Mock DSP belum diimplementasikan, jadi angka seperti interval *polling*, *timeout*, dan jumlah *retry* adalah nilai awal yang masih bisa disetel. Bagian "Catatan untuk tim" di akhir dokumen tidak untuk disalin ke Excel.

---

## Oracle & Off-Chain Integration

### Peran oracle

Smart contract tidak dapat memanggil API di luar blockchain, padahal royalti dihitung dari data pemutaran milik DSP. Oracle menjembatani keduanya. Layanan Node.js yang dijalankan Distributor ini menarik laporan pemakaian dari API DSP, memeriksanya, lalu mengirimkannya ke kontrak `RoyaltyDistribution` lewat `submitBatch`.

Oracle hanya mengantar data. Setiap batch ditandatangani DSP dan tanda tangannya diperiksa ulang oleh kontrak, sehingga oracle tidak perlu dipercaya untuk kebenaran data, cukup untuk ketersediaannya. Perhitungan nominal, pemilihan versi aturan, dan pencatatan saldo seluruhnya dilakukan kontrak. Tarif per pemutaran (`ratePerPlay`) juga ditetapkan ADMIN di kontrak lewat `registerDsp`, sehingga satu-satunya angka yang dibawa oracle adalah `playCount` yang sudah ditandatangani DSP.

Polanya adalah oracle *inbound* berbasis *pull* terjadwal: oracle menarik data dari API, lalu mendorongnya ke kontrak. Contoh oracle pada spesifikasi (Costa) memakai pola *request-response*. Kontrak memancarkan event `NewRequest`, beberapa oracle tepercaya mengambil nilai dari URL, dan nilai diterima setelah minimal 2 dari 3 oracle melaporkan angka yang sama. Pola itu tidak dipakai karena dua alasan:

1. Laporan pemakaian diterbitkan DSP secara berkala, bukan atas permintaan kontrak, sehingga transaksi permintaan hanya menambah biaya.
2. Semua oracle akan membaca API DSP yang sama, sehingga kuorum hanya melindungi dari oracle yang curang atau bermasalah. Perlindungan itu sudah diberikan tanda tangan DSP dengan satu transaksi saja.

### Tugas oracle

| No | Tugas | Kebutuhan |
|---|---|---|
| 1 | Menarik batch data pemutaran bertanda tangan dari API DSP secara terjadwal | F-03, NF-03 |
| 2 | Memvalidasi skema, batas nilai, dan tanda tangan DSP sebelum data dikirim ke blockchain | NF-03 |
| 3 | Mengubah JSON menjadi struct `UsageBatch`, lalu memanggil `submitBatch(batch, signature)` dari akun ber-`ORACLE_ROLE` | F-04 |
| 4 | Menjaga agar tidak ada batch yang hilang: antrean persisten, kursor, pengiriman serial, dan pemeriksaan ulang setelah *restart* | F-04, NF-03 |
| 5 | Menangani kegagalan API dan jaringan dengan *retry*, *circuit breaker*, dan URL cadangan | NF-03 |
| 6 | Mencatat status setiap batch (selesai, duplikat, karantina). Penolakan yang tertangkap simulasi tidak pernah menjadi transaksi, jadi log oracle adalah satu-satunya catatannya | NF-04 |

### Data yang digunakan

**Dari DSP (off-chain).** Laporan pemakaian berupa batch: jumlah pemutaran setiap karya per jam pada satu DSP, ditandatangani kunci DSP.

| Field JSON | Validasi oleh oracle | Tipe di kontrak | Keterangan |
|---|---|---|---|
| `batch.batchId` | ASCII cetak, 1–32 karakter | `bytes32` | ID unik dari DSP, kunci deduplikasi tingkat batch |
| `batch.dspId` | ASCII cetak, 1–32 karakter, sudah terdaftar di kontrak | `bytes32` | Identitas DSP |
| `batch.lines` | 1–240 baris, tanpa pasangan `workId` dan `period` yang ganda | `UsageLine[]` | 240 adalah `MAX_LINES_PER_BATCH` |
| `lines[].workId` | ASCII cetak, 1–32 karakter | `bytes32` | ID karya yang didaftarkan lewat `createWork`. Data uji memakai ISRC |
| `lines[].period` | Integer, dari 1 sampai jam berjalan (UTC) | `uint32` | Jam sejak Unix epoch. Contoh: 498297 adalah 5 November 2026 pukul 09.00 UTC |
| `lines[].playCount` | Integer, dari 1 sampai `maxPlaysPerLine` | `uint64` | Jumlah pemutaran |
| `signature` | Hex 65 byte (`0x` diikuti 130 digit) | `bytes` | Tanda tangan ECDSA EIP-712 dari kunci DSP |
| `nextCursor` | String | Tidak dikirim | Posisi baca terakhir, disimpan oracle di SQLite |

String diubah menjadi `bytes32` sebagai ASCII rata kiri dengan sisa byte bernilai nol, sama seperti yang dilakukan DSP saat menandatangani. Data uji dibangkitkan Mock DSP dengan *seed* tetap: 5 karya, 100 batch untuk E1, dan 240 baris untuk E2.

**Dari kontrak (on-chain).** Oracle juga membaca data dari kontrak:

| Data | Kegunaan |
|---|---|
| `dsps(dspId)`: `signer`, `maxPlaysPerLine` | Verifikasi tanda tangan dan batas nilai sebelum mengirim. Alamat `signer` diambil dari kontrak, bukan dari API |
| `batches(batchId)` | Memeriksa apakah batch sudah selesai, terutama setelah *restart* |
| Simulasi `submitBatch` lewat `eth_call` | Mengetahui penolakan sebelum transaksi dikirim |
| `eth_chainId`, `hasRole(ORACLE_ROLE, akun oracle)` | Pemeriksaan saat oracle mulai berjalan |

Asumsinya, DSP melaporkan memakai `workId` yang sama dengan yang terdaftar di kontrak, dan laporannya dianggap otoritatif. Pencocokan metadata antarsistem berada di luar cakupan.

### Cara oracle memperoleh data

**Endpoint**

| Layanan | Endpoint | Pemakai | Fungsi |
|---|---|---|---|
| Mock DSP | `GET /v1/batches?after={cursor}&limit={n}` | Oracle | Batch bertanda tangan setelah kursor, urut sesuai waktu terbit. `after` kosong berarti dari awal, `limit` 1–50 (bawaan 10). Wajib header `Authorization: Bearer <API key>` |
| Mock DSP | `GET /health` | Docker, oracle | Status layanan |
| Mock DSP | `POST /admin/scenario`, `POST /admin/faults` | *Harness* evaluasi, hanya aktif pada mode uji | Memuat dataset ber-*seed* (E1 sampai E3) dan mengatur *fault injection*: 5xx acak, API mati, respons lambat, dan JSON rusak |
| Oracle | `GET /health`, `GET /status` | Docker, admin | Kesehatan layanan dan ringkasan: kursor, isi antrean per status, dan batch karantina terakhir |

Kursor mengikuti urutan terbit, bukan periode pemutaran. Batch terlambat untuk periode lama tetap terambil karena terbit setelah kursor terakhir.

URL cadangan menunjuk *mirror* API DSP yang menyajikan batch bertanda tangan yang sama. Pada Mock DSP, *mirror* ini disimulasikan sebagai *listener* kedua dengan data dan kunci yang sama, sehingga jumlah kontainer tetap 7. *Mirror* tidak perlu dipercaya karena datanya tetap diverifikasi dengan kunci DSP.

**Respons berhasil (HTTP 200)**

```json
{
  "items": [
    {
      "batch": {
        "batchId": "DSP01-2026110509-0007",
        "dspId": "DSP01",
        "lines": [
          { "workId": "IDA012600001", "period": 498297, "playCount": 1284 },
          { "workId": "IDA012600002", "period": 498297, "playCount": 7 }
        ]
      },
      "signature": "0x<ECDSA, 65 byte>"
    }
  ],
  "nextCursor": "00000008"
}
```

Jika tidak ada data baru, `items` kosong dan `nextCursor` sama dengan kursor yang dikirim.

**Respons gagal (HTTP 4xx dan 5xx)**

```json
{ "error": "UNAVAILABLE", "message": "Layanan sementara tidak tersedia" }
```

Kode `error` yang dipakai: `INVALID_PARAMETER` (400, termasuk kursor yang tidak dikenal), `UNAUTHORIZED` (401), `INTERNAL` (500), dan `UNAVAILABLE` (503).

**Tanda tangan EIP-712**

```text
Domain     : name "RoyaltyDistribution", version "1", chainId 40350,
             verifyingContract = alamat kontrak RoyaltyDistribution
UsageBatch : bytes32 batchId, bytes32 dspId, UsageLine[] lines
UsageLine  : bytes32 workId, uint32 period, uint64 playCount
```

Tanda tangan dibuat atas struct bertipe, bukan atas teks JSON. Perbedaan spasi atau urutan kunci JSON tidak membatalkan tanda tangan, tetapi perubahan satu angka pasti membatalkannya. Kontrak menghitung *digest* yang sama dengan fungsi `hashBatch`.

**Alur kerja**

1. **Mulai.** Oracle memastikan `eth_chainId` bernilai 40350 dan akunnya memiliki `ORACLE_ROLE`, lalu membaca data DSP dari kontrak. Batch berstatus `SENT` dari sesi sebelumnya diperiksa lewat *hash* transaksinya: yang sudah masuk blok dicatat `SETTLED`, yang masih menunggu ditunggu, dan yang hilang dikirim ulang.
2. **Menarik data.** Setiap 60 detik (`croner`), oracle memanggil `GET /v1/batches` dengan kursor terakhir. Jika halaman penuh, halaman berikutnya langsung diambil.
3. **Memvalidasi.** Amplop respons dan setiap item diperiksa dengan `zod`, string diubah ke `bytes32`, lalu alamat hasil pemulihan tanda tangan dibandingkan dengan `signer` dari kontrak. Item yang tidak valid masuk karantina, sedangkan item lain tetap diproses.
4. **Menyimpan.** Batch valid masuk antrean SQLite berstatus `PENDING` (unik per `batchId`). Kursor baru disimpan dalam transaksi database yang sama. Jika oracle mati sebelum langkah ini selesai, halaman yang sama akan diambil lagi.
5. **Menyimulasikan.** Batch tertua disimulasikan dengan `eth_call`. Penolakan `DuplicateBatch` berarti batch sudah pernah diselesaikan, jadi dicatat `DUPLICATE` dan dianggap selesai. Penolakan lain dicatat `QUARANTINED` beserta nama error-nya.
6. **Mengirim.** Jika simulasi lolos, oracle mengirim `submitBatch` (status `SENT`, beserta *hash* transaksi) dan menunggu *receipt* sebelum mengirim batch berikutnya, agar *nonce* tetap berurutan. QBFT memiliki finalitas instan, jadi satu *receipt* sudah final.
7. **Mencatat.** *Receipt* sukses mengubah status menjadi `SETTLED` beserta nomor blok dan gas. Hasilnya tampil di Web DApp melalui event `BatchSettled`, `UsageSettled`, dan `RoyaltyCredited`.

Batch karantina dapat diantrekan ulang setelah penyebabnya diperbaiki, misalnya setelah `fundPool` atau setelah aturan bagi hasil aktif.

Ukuran batch ditentukan DSP saat menandatangani. Oracle tidak boleh memecah atau menggabungkan batch karena tanda tangannya akan batal, sehingga pada E2 Mock DSP-lah yang diatur untuk menghasilkan batch berukuran `L`. Di luar waktu pengumpulan batch oleh DSP, oracle hanya menambah satu interval *polling*, waktu antre, dan waktu blok, jauh di bawah batas satu hari pada NF-05.

### Penanganan kegagalan

| Kegagalan | Deteksi | Penanganan |
|---|---|---|
| API DSP mengembalikan 5xx atau koneksi gagal | Kode HTTP, galat jaringan | *Retry* sampai 3 kali dengan *exponential backoff* (sekitar 1, 2, lalu 4 detik, ditambah *jitter*), lalu beralih ke URL cadangan |
| API lambat | *Timeout* 5 detik per permintaan | Dihitung gagal, lalu ditangani seperti baris di atas |
| API mati lama | 5 kegagalan berturut-turut | *Circuit breaker* terbuka selama 60 detik agar API tidak dibanjiri permintaan, lalu mencoba satu permintaan uji. Selama terbuka, oracle langsung memakai URL cadangan |
| JSON rusak atau amplop tidak sesuai skema | `zod` | Respons mentah disimpan ke karantina dan diperlakukan sebagai kegagalan API. Kursor tidak maju |
| Item tidak valid (skema, batas nilai, atau tanda tangan) | `zod`, verifikasi EIP-712 | Item masuk karantina, item lain tetap diproses |
| HTTP 400 atau 401 | Kode HTTP | Tidak di-*retry* karena menandakan kesalahan konfigurasi. Peringatan dicatat |
| Kontrak akan menolak batch | Simulasi `eth_call` | `DuplicateBatch` dicatat selesai, penolakan lain masuk karantina. Penolakan yang sudah pasti tidak pernah dikirim sebagai transaksi |
| Node RPC tidak terjangkau atau blok berhenti (dua validator mati) | Galat RPC, *timeout* menunggu *receipt* | Batch tetap di antrean, dan tidak ada transaksi baru sampai status transaksi sebelumnya jelas |
| Oracle mati setelah mengirim, sebelum *receipt* diterima | Status `SENT` di SQLite | Diperiksa saat oracle mulai lagi (alur langkah 1). Jika batch ternyata sudah tercatat, pengiriman ulang ditolak `DuplicateBatch` dan batch dicatat selesai |

Jika URL utama dan cadangan sama-sama gagal, siklus itu berakhir tanpa transaksi dan kursor tidak maju, lalu siklus berikutnya mencoba lagi. Kegagalan API tidak pernah menghasilkan transaksi, sedangkan batch yang sudah tersimpan di antrean tetap dikirim. Semua kejadian dicatat sebagai log JSON (`pino`) dan menjadi bukti evaluasi E3.

### Mitigasi oracle manipulation

Halaman *oracle manipulation* yang dirujuk spesifikasi (scsfg.io) membahas empat risiko: manipulasi harga *spot* (misalnya dengan *flash loan*), kegagalan infrastruktur *off-chain*, kepercayaan pada oracle terpusat termasuk kunci yang bocor, dan serangan ekonomi pada jaringan oracle terdesentralisasi. Penerapannya pada sistem ini sebagai berikut.

| Ancaman | Mitigasi | Risiko sisa |
|---|---|---|
| Oracle disusupi lalu mengubah angka | Kontrak memverifikasi tanda tangan DSP atas seluruh isi batch. Oracle hanya membawa `playCount`, sedangkan nominal dihitung kontrak dari `ratePerPlay` | - |
| Pihak lain mengirim batch langsung ke kontrak | Hanya akun ber-`ORACLE_ROLE` yang dapat memanggil `submitBatch`, dan port RPC hanya terbuka di jaringan konsorsium | - |
| API palsu atau penyadapan antara DSP dan oracle | Tanda tangan diverifikasi terhadap `signer` yang terdaftar di kontrak, bukan alamat dari API. Akses API memakai API key, dan lingkungan nyata memakai HTTPS | Data bisa ditahan, ditangani seperti API mati |
| Batch lama dikirim ulang, dengan ID sama atau ID baru | Deduplikasi `batchId` dan kunci `usage` | - |
| Tanda tangan dipakai di kontrak atau jaringan lain | Domain EIP-712 memuat `chainId` 40350 dan alamat kontrak | - |
| Angka tidak wajar akibat gangguan pada sumber, seperti kasus kurs sKRW di Synthetix yang dilaporkan sekitar 1.000 kali lipat | `maxPlaysPerLine` per DSP, validasi skema, dan karantina | Angka keliru di bawah batas tetap diterima. DSP yang salah melapor berada di luar cakupan |
| Oracle menahan atau menunda batch | Keterlambatan terlihat oleh semua anggota dari event `BatchSettled` terakhir. ADMIN dapat memberi `ORACLE_ROLE` kepada oracle cadangan milik organisasi lain, dan pengiriman ganda tetap aman karena deduplikasi | Tertunda sampai oracle cadangan aktif |
| Kunci akun oracle bocor | Kunci disimpan sebagai *secret* kontainer, bukan di repository. ADMIN dapat mencabut peran dengan `revokeRole` | Penyerang hanya dapat merelai batch sah atau mengirim transaksi yang gagal |
| Kunci DSP bocor | Kerugian dibatasi `maxPlaysPerLine` per baris dan saldo *pool* DSP. Periode yang sudah dibayar tidak dapat diklaim lagi | Kontrak belum dapat mengganti atau menonaktifkan `signer` DSP |
| Manipulasi harga *spot* atau *flash loan* | Tidak berlaku: tidak ada harga pasar, tarif ditetapkan di kontrak | - |
| *Freeloading* dan *mirroring* antar-oracle | Tidak berlaku: tidak ada jaringan oracle berinsentif | - |

Median beberapa oracle, yang disarankan halaman tersebut untuk *price feed*, tidak diterapkan karena DSP adalah satu-satunya sumber data. Validasi silang dengan sumber pemantauan independen dan *multisig* untuk peran ADMIN menjadi pekerjaan lanjutan. Kode oracle sendiri mengikuti praktik dasar *secure coding* yang juga disarankan halaman tersebut: semua masukan divalidasi, kunci dan API key disimpan sebagai *secret*, akun oracle hanya memegang `ORACLE_ROLE`, dan dependensi diperiksa dengan `npm audit` pada E4.

### Integrasi off-chain lainnya

| Komponen | Terhubung ke | Cara |
|---|---|---|
| Mock DSP | Oracle | REST API JSON dengan API key, batch bertanda tangan EIP-712 |
| Oracle | Node Besu milik Distributor | JSON-RPC: `eth_call`, `eth_sendRawTransaction`, `eth_getTransactionReceipt` |
| Web DApp | Node Besu, MetaMask | Membaca lewat `eth_call` dan `eth_getLogs`, transaksi ditandatangani MetaMask. Hasil kerja oracle tampil dari event `BatchSettled`, `UsageSettled`, dan `RoyaltyCredited` |
| *Harness* evaluasi | Mock DSP, oracle, node Besu | Endpoint admin Mock DSP, log oracle, dan *receipt* transaksi |

Tanda tangan DSP ikut tersimpan pada *calldata* transaksi, dan *digest*-nya tercatat pada event `BatchSettled`. Dengan begitu, setiap anggota konsorsium dapat memverifikasi ulang asal data kapan saja (NF-04).

Rujukan: spesifikasi IF4035 bagian 6; scsfg.io, "Oracle manipulation"; P. Costa, "Implementing a Blockchain Oracle on Ethereum"; EIP-712.

---

## Catatan untuk tim (jangan disalin ke Excel)

1. **Status.** Isi di atas masih rancangan. Prototipe 6 November hanya menguji kontrak dan jaringan Besu, sedangkan Oracle dan Mock DSP belum pernah dijalankan. Angka 60 detik, 5 detik, 3 kali *retry*, dan *breaker* 5 kegagalan selama 60 detik adalah nilai awal.
2. **Konsistensi.** Tidak ada yang bertentangan dengan Excel v2 maupun Paper v2 bagian F. Yang baru: alasan memakai pola *pull* alih-alih *request-response*, API key, endpoint `/status`, *mirror* sebagai *listener* kedua, serta dua ancaman tambahan (oracle menahan batch dan kunci DSP bocor). Paper tidak wajib diubah. Jika ingin, alasan pola dan risiko kunci DSP masing-masing cukup ditambahkan satu kalimat di bagian F.
3. **Asumsi yang bisa diubah.** Oracle dijalankan Distributor dan terhubung ke node Distributor, hanya ada satu DSP (`DSP01`), dan *polling* dilakukan setiap 60 detik.
4. **Perlu keputusan.** Desain kontrak di Excel v2 belum punya cara mengganti atau menonaktifkan `signer` DSP. Jika celah ini ingin ditutup, perlu method baru (misalnya `setDspSigner` oleh ADMIN), dan kolom Smart Contract ikut berubah. Jika tidak, cukup ditulis sebagai keterbatasan.
5. **Sumber.** Halaman scsfg.io dan artikel Costa saya cek pada 13 November 2026. Medium menolak akses saya (HTTP 403), jadi artikel Costa saya baca dari versi yang sama di DEV Community (`minQuorum = 2`, `totalOracleCount = 3`). Paper v2 belum mengutip Costa, dan itu tidak wajib.
6. **Catatan implementasi untuk W9 dan W10.**
   - Pakai `stringToHex(s, { size: 32 })` dari viem untuk `bytes32` di DSP dan oracle, seperti pada `tools/prototype-feasibility/test/lib.ts`. Fungsi tanda tangan di berkas itu bisa dipakai ulang untuk Mock DSP.
   - Mock DSP perlu alamat kontrak hasil deploy untuk domain EIP-712. Teruskan alamat itu dari keluaran Ignition pada `make up`. Setelah kontrak di-*deploy* ulang, tanda tangan lama otomatis tidak berlaku.
   - Pakai `simulateContract` lalu `writeContract`, dan `waitForTransactionReceipt` dengan `pollingInterval: 200` (catatan 13 Excel v2).
   - Aktifkan opsi `protect: true` pada `croner` agar siklus tidak tumpang tindih saat antrean panjang, misalnya pada E2 dengan `L = 1`.
   - Node yang dipakai oracle perlu `--revert-reason-enabled` agar nama error terbaca dari *receipt* yang gagal (catatan 15 Excel v2). Akun oracle juga perlu koin untuk gas lewat `alloc` di genesis (catatan 16 Excel v2).
   - Simpan API key dan kunci oracle di `.env` yang tidak di-*commit*.
