# Panduan integrasi oracle

## Backend pemutaran dan oracle

Backend (`backend/`, [panduan](../backend/README.md)) berperan sebagai DSP. Gunakan `workId` yang sama pada katalog, pendaftaran karya, dan laporan pemutaran. Backend menghitung satu pemutaran per sesi yang memenuhi syarat, mengagregasi per karya dan jam UTC, lalu menerbitkan batch. Untuk alur reguler, gunakan jam yang sudah ditutup agar total per karya dan jam sudah lengkap sebelum batch diterbitkan. Kunci deduplikasi kontrak mencakup DSP, karya, dan jam.

Untuk demo pemutaran langsung, backend dapat menutup agregasi lagu demo lebih awal setelah pemutaran contoh sudah tercatat dan menerbitkan **satu** batch untuk jam yang sedang berjalan. Ulangi demo pada karya atau periode yang belum diselesaikan.

| Konfigurasi | Nilai untuk demo |
|---|---|
| `DSP_ID` | `DSP01` pada oracle dan data yang dikirim backend |
| RPC Besu | `http://127.0.0.1:18545` |
| Chain ID | `40350` |
| Akun penanda tangan DSP | Daftarkan alamat publiknya dengan `registerDsp`. Kunci privat hanya dipakai backend. |
| API key | Sepakati nilai yang sama untuk backend dan `DSP_API_KEY` di oracle. |
| ID karya demo | Contoh `IDA012600001`. Petakan ke berkas audio yang diizinkan. |

Backend menyediakan [GET /v1/batches](openapi.json). Oracle mengirim header `Authorization: Bearer <API key>`, parameter `limit`, dan `after` mulai dari string kosong. Kursor maju sesuai urutan terbit, termasuk jika periode pemutaran lebih lama daripada batch sebelumnya. Batch yang telah diterbitkan harus tersedia melalui kursor yang sama. Jika ada mirror, gunakan arsip batch dan ruang kursor yang sama.

### Tanda tangan batch

Gunakan `usageTypedData({ chainId, verifyingContract }, batch)` dari [oracle/src/batch.ts](../oracle/src/batch.ts) atau implementasi yang menghasilkan pesan berikut. `verifyingContract` adalah alamat hasil deployment. Semua ID teks ASCII dienkode menjadi `bytes32` dengan padding nol di kanan.

```text
Domain      name = RoyaltyDistribution, version = 1, chainId = 40350, verifyingContract = alamat kontrak
PrimaryType UsageBatch
UsageBatch  bytes32 batchId, bytes32 dspId, UsageLine[] lines
UsageLine   bytes32 workId, uint32 period, uint64 playCount
```

`period` dihitung dengan `Math.floor(timestampMs / 3_600_000)`. `playCount` berupa integer di JSON, lalu dikonversi ke `bigint` untuk field `uint64` EIP-712. Nilainya tunduk pada `maxPlaysPerLine` dari kontrak. Tanda tangan berupa hex ECDSA 65 byte. Ubah atau bagi data menjadi beberapa batch **sebelum** menandatangani.

```ts
const domain = { chainId: 40350, verifyingContract: contractAddress };
const batch = {
  batchId: "DSP01-001",
  dspId: "DSP01",
  lines: [{ workId: "IDA012600001", period: closedHour, playCount: 100 }],
};
const signature = await dspAccount.signTypedData(usageTypedData(domain, batch));
const item = { batch, signature };
```

## Menyiapkan uji lokal

1. Gunakan perintah di [README](../README.md) untuk menyalakan Besu dan deploy kontrak. Kunci demo sudah didanai di genesis. Indeks `0` berperan sebagai admin dan indeks `1` sebagai oracle.
2. Jalankan `node smart-contract/network/demo-accounts.mjs 1 --key` secara lokal untuk mengisi `ORACLE_PRIVATE_KEY` di `oracle/.env`. Untuk alamat publik suatu akun, jalankan perintah dengan indeksnya tanpa flag `--key`. Kunci demo ini untuk chain uji lokal.
3. Daftarkan DSP dan signer-nya lewat `registerDsp`, isi pool melalui `fundPool`, dan aktifkan aturan karya dengan persetujuan seluruh penerima. Untuk demo, gunakan tarif 100 unit dan aturan 60/40.
4. Jalankan backend pemutaran dengan `npm run backend:start`, lalu mulai oracle dengan `npm run oracle:start`. Setel `POLL_INTERVAL_MS=2000` di `oracle/.env` jika perlu siklus lebih cepat saat demo.
5. Putar satu lagu minimal 10 detik, lalu terbitkan batch-nya dengan `npm run backend:publish -- IDA012600001`. Cari log `batch_result` dengan `state=SETTLED` dan `transactionHash`. Pada UI atau RPC, saldo awal nol akan menjadi 60 dan 40 unit simulasi. Untuk memeriksa deduplikasi, jalankan `npm run oracle:once` dengan `ORACLE_DB_PATH` ke berkas baru. Batch yang sama akan berstatus `DUPLICATE`.

Oracle menyimpan kursor, payload, status, dan receipt di `oracle/data/oracle.sqlite` secara bawaan. Jalankan satu proses oracle untuk akun pengirim dan database yang sama. Jika koneksi terputus, jalankan ulang dengan konfigurasi dan database semula agar oracle bisa memeriksa receipt atau mengirim kembali transaksi bertanda tangan yang sama. Gunakan file database baru saat memulai jaringan demo baru.

### Hasil pemrosesan

| Status | Arti |
|---|---|
| `PENDING` | Batch lolos pemeriksaan awal, sudah tersimpan, dan menunggu simulasi. |
| `SENT` | Transaksi sudah ditandatangani dan hash disimpan. Oracle menyiarkan transaksi atau mencari receipt dari hash tersebut. |
| `SETTLED` | Receipt sukses. Log memuat hash, nomor blok, dan gas yang dipakai. |
| `DUPLICATE` | Batch dengan ID dan isi yang sama sudah ada di antrean atau di kontrak. |
| `QUARANTINED` | Item tidak valid, ID bentrok dengan isi lain, atau kontrak menolak batch. Log memuat alasan seperti `BadSignature`, `DuplicateUsage`, atau `PoolInsufficient`. |

Untuk HTTP 5xx, timeout, dan respons yang rusak, oracle mencoba ulang dan bisa beralih ke `DSP_MIRROR_URL`. Setelah lima kegagalan berurutan, endpoint diberi jeda 60 detik. Error konfigurasi HTTP 400/401 dicatat agar operator dapat memperbaiki kursor atau kredensial. Kursor tetap di halaman terakhir yang berhasil disimpan jika satu halaman gagal.

## Pengujian

```sh
npm run typecheck
npm test
```

Tes integrasi memakai server HTTP fixture dan kontrak Solidity yang sama pada Hardhat. Tes menyiapkan DSP, pool, karya, dan dua versi aturan, lalu mengecek settlement, event dasbor, batch terlambat, deduplikasi, dan restart ketika respons RPC hilang sebelum atau sesudah node menerima transaksi.

Tes integrasi yang sama bisa diarahkan ke Besu lokal yang sudah berjalan. Gunakan **chain demo** dengan akun yang dibuat oleh `besu:generate`. Tes akan memasang kontrak uji baru dan mengirim transaksi fixture. Dari PowerShell:

```powershell
$env:ORACLE_TEST_NETWORK = "besu"
npm test --workspace smart-contract -- test/oracle.integration.test.ts
Remove-Item Env:ORACLE_TEST_NETWORK
```

Pada shell POSIX gunakan `ORACLE_TEST_NETWORK=besu npm test --workspace smart-contract -- test/oracle.integration.test.ts`.
