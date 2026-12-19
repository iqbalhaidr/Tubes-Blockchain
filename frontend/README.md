# Frontend Web DApp

Aplikasi web untuk sistem distribusi royalti musik. Pendengar bisa memutar lagu tanpa login. Anggota konsorsium (admin, label, publisher, distributor, artis, komposer, LMK) memakai MetaMask untuk mendaftarkan partisipan dan karya, mengajukan serta menyetujui aturan bagi hasil, lalu memantau saldo dan riwayat royalti yang dikreditkan smart contract `RoyaltyDistribution` di jaringan privat Besu.

## Teknologi

Sesuai kolom *Technology Stack* pada laporan:

| Bagian | Library |
|---|---|
| UI dan build | React 19, Vite 8, TypeScript, Tailwind CSS 4 |
| Wallet dan transaksi | wagmi 3 (konektor `injected` untuk MetaMask), viem 2 |
| Data dan cache | TanStack Query 5 |
| Grafik dasbor | Recharts 3 |

Aplikasi tidak memakai server aplikasi sendiri. Data blockchain dibaca langsung dari RPC Besu (`eth_call`, `eth_getLogs`), dan transaksi ditandatangani di MetaMask. Katalog serta audio diambil dari backend pemutaran sesuai [OpenAPI](../docs/openapi.json).

## Fitur per halaman

| Halaman | Route | Pengguna | Isi |
|---|---|---|---|
| Katalog | `#/` | Siapa saja, tanpa login | Daftar lagu dari `GET /v1/tracks` dan pemutar audio. Setiap kali Play ditekan, frontend membuat sesi melalui `POST /v1/playback/sessions` lalu memutar `streamUrl` dari server. Kartu lagu juga menampilkan status on-chain: sudah terdaftar atau belum, ada aturan aktif atau tidak, dan jumlah pemutaran yang sudah diselesaikan. |
| Royalti Saya | `#/royalti` | Semua partisipan | Saldo `balances(account)`, total kredit dari event (dicocokkan dengan saldo), grafik pertumbuhan saldo dan royalti per karya, serta riwayat `RoyaltyCredited`. Setiap baris dicocokkan dengan `UsageSettled` untuk menampilkan jumlah pemutaran, bruto, DSP, dan versi aturan. Alamat lain juga bisa diaudit (`#/royalti?account=0x…`). |
| Karya | `#/karya` | Label, Publisher, Distributor | `createWork`. `workId` dapat diambil dari katalog backend agar sama dengan batch oracle. Halaman ini juga berisi tabel semua karya on-chain. |
| Bagi Hasil | `#/bagi-hasil` | Registrant karya dan penerima | `proposeSplitRule` dengan editor penerima dan persentase, serta `approveSplitRule` untuk aturan yang menunggu persetujuan akun Anda. Riwayat versi aturan menampilkan status, persetujuan per penerima, kebijakan residu, `cumGross`, dan `residualOf`. |
| Audit Settlement | `#/audit` | Semua anggota | Daftar `BatchSettled` dari oracle beserta rinciannya (`UsageSettled` dan `RoyaltyCredited`), digest EIP-712, dan hash transaksi. |
| Admin | `#/admin` | `DEFAULT_ADMIN_ROLE` | `registerParticipant`, `registerDsp`, `fundPool`, serta `grantRole`/`revokeRole` untuk `ORACLE_ROLE`. Halaman ini juga berisi tabel partisipan, DSP beserta sisa pool, dan pemegang peran. |
| Detail Transaksi | `#/tx/<hash>` | Siapa saja | Pengganti block explorer: status receipt, blok, waktu, pengirim, gas, fungsi beserta argumen yang sudah didekode, dan semua log event. ID `bytes32` ditampilkan sebagai teks. |

Elemen yang ada di semua halaman:

- **Indikator jaringan** di header menunjukkan apakah RPC terjangkau, chain ID-nya 40350, kontrak tersedia di alamat yang dipakai, dan nomor blok terakhir.
- **Pemeriksaan jaringan MetaMask.** Jika wallet berada di chain lain, muncul tombol *Tambah / ganti ke jaringan Besu* (`wallet_switchEthereumChain`, dengan `wallet_addEthereumChain` jika jaringan belum ada).
- **Badge peran** akun terhubung dibaca dari `participants(wallet)` dan `hasRole(...)`.
- **Status transaksi** pada setiap formulir: *simulasi → menunggu MetaMask → menunggu blok → berhasil/gagal*, lengkap dengan hash, nomor blok, dan gas. Tombol **Transaksi** di header menampilkan riwayat transaksi selama sesi ini.

## Kecocokan dengan smart contract dan komponen lain

- **ABI.** `src/contract/abi.ts` dibuat oleh `scripts/sync-deployment.mjs` dari ABI kontrak yang dikompilasi, jadi pemanggilan kontrak memiliki tipe yang sesuai. Jangan mengubah berkas ini secara manual. Jalankan `npm run frontend:sync` setiap kali kontrak berubah.
- **ID teks.** `workId`, `dspId`, dan `batchId` dienkode ke `bytes32` dengan padding nol di kanan (`stringToHex(id, { size: 32 })`), sama seperti `encodeId` milik oracle.
- **Periode.** Periode memakai jam UTC sejak epoch (`Math.floor(ms / 3_600_000)`). Formulir menerima jam lokal dan menampilkan padanan UTC-nya.
- **Validasi aturan mengikuti `_validateRuleInput`.** Total harus 10.000 bps, setiap bagian lebih dari 0, tidak ada akun ganda, maksimal 16 penerima, dan semua penerima sudah terdaftar. Penerima diurutkan naik menurut alamat sebelum dikirim. `effectiveFrom` harus lebih besar dari `maxSettledPeriod` dan `effectiveFrom` versi terakhir (batas `RetroactiveRule`).
- **Simulasi sebelum tanda tangan.** Setiap transaksi disimulasikan dengan `eth_call`. Custom error kontrak (`AlreadyRegistered`, `InvalidShares`, `RetroactiveRule`, `Forbidden`, dan lainnya) ditampilkan dalam bahasa Indonesia sebelum MetaMask dibuka.
- **Event.** Event dibaca dalam potongan 5.000 blok, sesuai batas bawaan `--rpc-max-logs-range` Besu, lalu dilanjutkan dari blok terakhir setiap 4 detik. Semua daftar (partisipan, DSP, karya, batch, kredit) dibangun dari event karena kontrak tidak menyimpan array.
- **Nilai `bigint`.** Saldo, bruto, dan jumlah pemutaran tetap bertipe `bigint` sampai diformat, jadi presisinya tidak hilang.

## Struktur

```text
frontend/
  index.html, vite.config.ts, tsconfig.json, .env.example
  public/deployment.json        dibuat oleh sync (alamat, chainId, rpcUrl); tidak di-commit
  scripts/
    sync-deployment.mjs         salin manifest deployment + bangkitkan src/contract/abi.ts
    mock-playback.mjs           mock backend pemutaran khusus pengembangan
  src/
    main.tsx, App.tsx           memuat konfigurasi, layout, navigasi, panel transaksi
    config.ts                   konfigurasi runtime dan definisi chain Besu
    contract/abi.ts             ABI bertipe (hasil generate)
    contract/model.ts           enum Role/RuleStatus/ResidualPolicy, encode ID, periode
    lib/app.tsx                 provider wagmi, TanStack Query, public client, store event
    lib/logStore.ts             pembaca eth_getLogs bertahap
    lib/tx.tsx                  simulasi → MetaMask → receipt, status, dan riwayat transaksi
    lib/errors.ts               pesan error kontrak
    lib/playback.ts             klien API katalog dan sesi pemutaran
    hooks/useContractData.ts    partisipan, peran, DSP, karya + aturan, saldo
    hooks/useSettlements.ts     batch, usage, dan kredit dari event
    components/                 Wallet (koneksi, jaringan), Player, komponen UI
    pages/                      Catalog, Royalty, Works, Splits, Audit, Admin, Tx
```

## Menjalankan

Prasyarat: Node.js dan npm sesuai [README utama](../README.md), MetaMask di browser, serta Besu dan kontrak yang sudah di-deploy.

```sh
# dari root repository
npm ci
npm run besu:generate
docker compose -f .besu/compose.yml up -d
npm run contract:deploy
npm run contract:export       # menulis smart-contract/deployment.local.json
npm run frontend:sync         # menulis frontend/public/deployment.json dan memeriksa ABI
```

Salin `frontend/.env.example` ke `frontend/.env`, lalu isi `PLAYBACK_API_URL` dengan alamat backend pemutaran (bawaan `http://127.0.0.1:8080`). Kemudian jalankan:

```sh
npm run frontend:dev          # http://127.0.0.1:5173
```

Untuk build produksi:

```sh
npm run frontend:build        # hasil di frontend/dist
npm run frontend:preview      # http://127.0.0.1:4173
```

Saat `dev` dan `preview`, Vite meneruskan permintaan `/v1/*` ke `PLAYBACK_API_URL`, jadi backend tidak perlu mengatur CORS dan `streamUrl` relatif tetap berfungsi. Jika `dist/` disajikan dengan server lain, arahkan `/v1` ke backend di server tersebut, atau isi `VITE_PLAYBACK_API_URL` dan izinkan CORS di backend.

Variabel opsional di `frontend/.env`:

| Variabel | Fungsi |
|---|---|
| `VITE_RPC_URL` | Mengganti `rpcUrl` dari manifest |
| `VITE_CONTRACT_ADDRESS` | Mengganti alamat kontrak dari manifest |
| `VITE_FROM_BLOCK` | Blok awal pembacaan event. Isi dengan blok deployment agar riwayat lebih cepat dimuat. |
| `VITE_PLAYBACK_API_URL` | Origin backend jika tidak memakai proxy Vite |

### Mock backend pemutaran

Jika backend pemutaran belum siap, gunakan mock untuk mencoba katalog dan pemutar:

```sh
npm run frontend:mock         # http://127.0.0.1:8080
```

Mock hanya mengimplementasikan endpoint katalog dan sesi, dengan audio WAV sintetis. Mock tidak menerbitkan batch untuk oracle, jadi tidak dipakai untuk demo akhir.

## Menyiapkan MetaMask

1. Buka aplikasi, klik **Hubungkan MetaMask**, lalu setujui penambahan jaringan chain ID `40350` dengan RPC dari manifest (bawaan `http://127.0.0.1:18545`). Jika tawaran itu tertutup, pakai tombol **Tambah / ganti ke jaringan Besu**. Pada transaksi pertama, MetaMask dapat meminta izin akun sekali lagi karena izinnya berlaku per jaringan.
2. Impor kunci demo untuk setiap peran yang ingin dicoba. Ambil kuncinya dengan `node smart-contract/network/demo-accounts.mjs <indeks> --key`. Indeks `0` adalah admin dan indeks `1` adalah oracle (jangan dipakai di browser saat oracle berjalan, karena nonce bisa bentrok). Indeks `2` sampai `11` bebas dipakai untuk artis, label, dan peran lain. Kunci-kunci ini hanya untuk chain lokal.
3. Jika jaringan Besu di-reset, buka MetaMask, pilih **Settings → Developer tools → Delete activity and nonce data** agar nonce akun kembali sesuai.

## Skenario demo

Contoh berikut memakai aturan 60/40 dan tarif 100 unit agar satu pemutaran sudah cukup untuk dibagi.

1. **Admin (indeks 0), halaman Admin.** Daftarkan artis (indeks 2) dan label (indeks 4). Daftarkan DSP `DSP01` dengan alamat signer milik backend, tarif `100`, lalu isi pool.
2. **Label, halaman Karya.** Pilih lagu dari katalog (mis. `IDA012600001`) dan kirim `createWork`.
3. **Label, halaman Bagi Hasil.** Ajukan aturan: artis 60%, label 40%, berlaku mulai jam sekarang atau lebih awal (selama belum ada periode yang diselesaikan).
4. **Artis lalu label, halaman Bagi Hasil.** Setujui aturan sampai statusnya *Aktif*.
5. **Pendengar, halaman Katalog.** Putar lagu minimal 10 detik, lalu jalankan `npm run backend:publish -- IDA012600001` agar tidak perlu menunggu pergantian jam. Backend menerbitkan batch bertanda tangan, lalu oracle mengirimkannya ke kontrak.
6. **Artis atau label, halaman Royalti Saya.** Saldo bertambah (60 dan 40 untuk satu pemutaran). Klik hash untuk melihat log `RoyaltyCredited`, `UsageSettled`, dan `BatchSettled`. Batch yang sama juga tampil di **Audit Settlement**.

## Pemeriksaan

```sh
npm run typecheck --workspace frontend
npm run frontend:build
```

## Catatan dan batasan

- MetaMask perlu mengakses RPC Besu dari browser. Compose Besu sudah memakai `--rpc-http-cors-origins=all` dan `--host-allowlist=*` untuk demo lokal.
- Riwayat transaksi di panel **Transaksi** hanya disimpan selama halaman terbuka. Riwayat permanen dibaca dari event on-chain.
- Daftar on-chain dibaca ulang dari blok awal setiap kali halaman dimuat. Untuk chain yang panjang, isi `VITE_FROM_BLOCK` dengan blok deployment.
