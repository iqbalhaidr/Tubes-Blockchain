# [Excel] Jawaban v2 (Private Ethereum): Technology Stack, Smart Contract, Implementation & Evaluation

Kelompok 5, draf 6 November 2026. Menggantikan `[Excel] Jawaban - Technology Stack, Smart Contract, Implementation & Evaluation.md` (versi Hyperledger Fabric). Dasar penulisan: spesifikasi IF4035, isi Excel terbaru, dan usulan Pak Hari pada kolom diskusi.

Seluruh isi adalah **rencana**. Implementasi final belum ada, jadi angka pada bagian yang disalin adalah target atau hasil hitungan desain, bukan hasil evaluasi. Bagian "Catatan untuk tim" di akhir dokumen tidak untuk disalin ke Excel.

---

## Blockchain Platform Selection and Justification

*Menggantikan paragraf Hyperledger Fabric yang ada di Excel.*

Platform yang dipilih adalah private Ethereum berjenis konsorsium (permissioned), dijalankan dengan client Hyperledger Besu dan konsensus QBFT. Anggota konsorsium sudah saling dikenal dan data komersial tidak perlu dibuka ke publik, sehingga blockchain publik tidak diperlukan. Setiap organisasi (distributor, record label, publisher, LMK) mengoperasikan satu node validator. Blok baru final setelah ditandatangani minimal tiga dari empat validator, sehingga satu organisasi tidak dapat mengubah catatan royalti sendiri (NF-04) dan jaringan tetap berjalan saat satu organisasi gagal. Kontrol akses (F-01, NF-01) diterapkan pada dua lapis: daftar izin (allowlist) menentukan node yang boleh bergabung, dan peran pada smart contract menentukan siapa yang boleh mendaftarkan DSP, mengajukan aturan, atau mengirim batch. Identitas pengguna adalah wallet address, sesuai F-01.

Ethereum dipilih karena Solidity menyediakan aritmetika integer yang diperiksa dan verifikasi tanda tangan EIP-712, sehingga perhitungan royalti dan keaslian data DSP diperiksa oleh semua validator. Ekosistemnya juga sesuai syarat tugas: Hardhat untuk pengembangan dan pengujian, MetaMask sebagai wallet, dan OpenZeppelin untuk kontrol akses. Gas menjadi ukuran overhead yang deterministik untuk menjawab RQ2, walaupun koin jaringan ini tidak bernilai uang. Besu dipilih karena QBFT adalah konsensus yang direkomendasikan Besu untuk jaringan privat, sedangkan Geth versi terbaru hanya berjalan bersama consensus client atau sebagai satu node pada mode pengembangan. Konsekuensinya, seluruh node konsorsium dapat membaca semua data kontrak, termasuk persentase bagi hasil. Hal ini sengaja diterima agar audit oleh seluruh anggota (NF-04) terpenuhi.

---

## Technology Stack (Frontend, Backend, Smart Contract, Oracle)

Semua komponen berjalan sebagai kontainer (NF-02). Versi yang ditulis adalah versi rilis stabil per 6 November 2026 dan dikunci lewat `package-lock.json` serta tag image Docker saat implementasi.

| Komponen | Teknologi dan library | Alasan pemilihan |
|---|---|---|
| **Private chain** | Hyperledger Besu 26.11.0 (image `hyperledger/besu`), konsensus QBFT, 4 validator (Distributor, Label, Publisher, LMK), chain ID 40350, *allowlist* node | QBFT adalah konsensus yang direkomendasikan Besu untuk jaringan privat, dengan finalitas instan tanpa *fork*. Empat validator adalah jumlah minimum untuk toleransi kegagalan Bizantin. Besu berjalan di Docker tanpa perlu memasang Java. |
| **Smart contract** | Solidity 0.8.38 (`evmVersion: cancun`, `viaIR: true`, optimizer aktif), OpenZeppelin Contracts 5.6.1 (`AccessControl`, `EIP712`, `ECDSA`), Hardhat 3 (`hardhat-toolbox-viem`, Ignition) | Solidity 0.8 memeriksa *overflow* secara otomatis. OpenZeppelin menyediakan kontrol akses dan verifikasi tanda tangan yang sudah teruji, termasuk penolakan tanda tangan *malleable*. Hardhat memenuhi syarat "Konfigurasi Hardhat/Truffle" pada spesifikasi. |
| **Backend** | Tidak ada server aplikasi tersendiri. Fungsi backend dijalankan node Besu (JSON-RPC) dan layanan Oracle. | DApp membaca langsung dari node (`eth_call`, `eth_getLogs`), dan transaksi ditandatangani MetaMask. Menambah server hanya menambah komponen tanpa kebutuhan fungsional baru. |
| **Frontend** | React 19, Vite, TypeScript, wagmi 3, viem 2, TanStack Query, Tailwind CSS, Recharts | wagmi menangani koneksi wallet, status transaksi, dan pembacaan kontrak, dengan tipe yang diturunkan dari ABI. Aplikasi web satu halaman sudah cukup untuk alur per peran, status transaksi, dan hasil query. |
| **Wallet** | MetaMask, lewat konektor wagmi | Sesuai spesifikasi ("Metamask untuk Ethereum"). Kunci privat tetap berada di MetaMask. WalletConnect tidak diperlukan karena targetnya web. |
| **Oracle** | Node.js 24 LTS, TypeScript, `croner` (penjadwalan), `fetch` bawaan, `cockatiel` (retry, backoff, circuit breaker), `zod` (validasi skema), `viem` (verifikasi EIP-712 dan transaksi), `better-sqlite3` (antrean persisten), `pino` | Memenuhi NF-03: penarikan otomatis dan penanganan kegagalan API. Antrean persisten menjaga batch tetap aman saat oracle *restart*. `viem` dipakai bersama frontend dan pengujian. |
| **Mock DSP** | Fastify, dataset sintetis ber-*seed*, tanda tangan EIP-712 lewat `viem`, *fault injection* | Sesuai usulan Pak Hari. Pengiriman ulang, keterlambatan, dan kegagalan API harus bisa dikendalikan dan diulang untuk evaluasi. |
| **Pengujian dan evaluasi** | Hardhat Test (`node:test` + viem) dengan cakupan kode, Slither, kalkulator integer independen (Python 3), *harness* TypeScript berbasis viem, Playwright (E2E), `npm audit` | Hardhat menjalankan tes cepat tanpa jaringan penuh. Python memakai implementasi terpisah dari kontrak, sehingga layak menjadi pembanding independen. Slither adalah penganalisis statis Solidity yang umum dipakai. |
| **Deployment** | Docker Compose, `besu operator generate-blockchain-config`, Hardhat Ignition, Makefile | Satu perintah membangun jaringan, men-*deploy* kontrak, dan mengisi data awal (bonus Deployment Otomatis). |

Struktur repository mengikuti empat folder wajib:

```text
frontend/                     Web DApp
smart-contract/contracts/     RoyaltyDistribution.sol, varian pembanding
smart-contract/ignition/      Modul deployment
smart-contract/test/          Tes Hardhat
smart-contract/hardhat.config.ts
smart-contract/network/       Genesis, docker-compose Besu, allowlist
oracle/service/               Layanan oracle
oracle/mock-dsp/              Mock DSP API
docs/                         OpenAPI, diagram, bukti evaluasi
```

---

## Smart Contract: Properties, Method, dan Events

Semua logika berada dalam satu kontrak `RoyaltyDistribution` (Solidity), mewarisi `AccessControl` dan `EIP712` dari OpenZeppelin. Setiap karya disimpan sebagai data di dalam kontrak, bukan kontrak terpisah, karena satu instance lebih murah di-*deploy*, lebih mudah diaudit, dan membuat kunci deduplikasi berlaku bersama. Saldo adalah pencatatan internal (saldo simulasi), jadi tidak ada transfer token dan tidak ada penarikan.

### Properties

**Konstanta dan enum**

| Nama | Nilai |
|---|---|
| `BPS_TOTAL` | 10.000 |
| `MAX_RECIPIENTS` | 16 penerima per aturan |
| `MAX_LINES_PER_BATCH` | 240 baris per batch (nilai `L` terbesar pada E2) |
| `DEFAULT_ADMIN_ROLE`, `ORACLE_ROLE` | Peran OpenZeppelin `AccessControl` untuk admin konsorsium dan akun oracle |
| `Role` | `NONE`, `ARTIST`, `COMPOSER`, `LABEL`, `PUBLISHER`, `DISTRIBUTOR`, `LMK` |
| `RuleStatus` | `NONE`, `PROPOSED`, `ACTIVE` |
| `ResidualPolicy` | `CARRY_FORWARD` (bawaan), `DESIGNATED_ACCOUNT` |

**Penyimpanan (state variables)**

| Property | Isi | Keterangan |
|---|---|---|
| `participants`: `mapping(address => Participant)` | `role`, `registeredAt`, `displayName`, `externalId` | Mengikat *wallet address* ke peran (F-01). `externalId` bersifat opsional (IPI/ISNI). |
| `dsps`: `mapping(bytes32 => Dsp)` | `signer`, `ratePerPlay`, `maxPlaysPerLine`, `deposited`, `remaining`, `name` | Alamat penanda tangan batch, tarif per pemutaran, batas kewajaran per baris, dan saldo simulasi DSP yang didebit saat settlement. |
| `works`: `mapping(bytes32 => Work)` | `registrant`, `latestVersion`, `maxSettledPeriod`, `isrc`, `iswc`, `title` | Karya musik. `maxSettledPeriod` mencegah aturan berlaku surut. |
| `_rules`: `mapping(bytes32 => mapping(uint32 => SplitRule))` | `effectiveFrom`, `status`, `residualPolicy`, `residualAccount`, `approvalCount`, `cumGross`, `proposedAt`, `activatedAt`, `shares[{account, bps}]` | Aturan bagi hasil, bersifat *append-only*: perubahan selalu berupa versi baru. `cumGross` adalah akumulasi bruto untuk perhitungan residu. |
| `approvals`: `mapping(bytes32 => mapping(uint32 => mapping(address => bool)))` | `true` jika sudah setuju | Persetujuan per karya, versi, dan penerima. |
| `batches`: `mapping(bytes32 => BatchRecord)` | `dspId`, `digest`, `oracle`, `settledAt`, `lineCount`, `totalGross`, `totalPlays` | Bukti settlement dan kunci deduplikasi tingkat batch. |
| `usage`: `mapping(bytes32 => UsageRecord)` | `gross`, `playCount`, `ruleVersion` | Kuncinya `keccak256(abi.encode(workId, dspId, period))`. Sekaligus deduplikasi tingkat baris. Dimuat dalam satu slot agar hemat gas. |
| `balances`: `mapping(address => uint256)` | Saldo | Saldo simulasi penerima. Mutasinya dibaca dari event `RoyaltyCredited`. |

**Tipe data penting**

- `workId`, `dspId`, dan `batchId` bertipe `bytes32`, berisi teks ASCII rata kiri (maksimal 32 karakter), sehingga tetap terbaca pada log.
- `period` bertipe `uint32`, yaitu jumlah jam sejak Unix epoch (UTC). Contoh: 5 November 2026 pukul 09.00 UTC adalah 498297. Format ini mudah dibandingkan dengan `block.timestamp`, sehingga periode di masa depan bisa ditolak.
- `playCount` dan `ratePerPlay` bertipe `uint64`, sedangkan akumulasi memakai `uint128` dan `uint256`. viem membaca nilai ini sebagai `bigint`, jadi frontend tidak kehilangan presisi.
- Struct masukan `submitBatch`: `UsageBatch { batchId, dspId, UsageLine[] lines }` dan `UsageLine { workId, period, playCount }`.

### Method

**Transaksi (mengubah state)**

| Method | Pemanggil | Fungsi dan validasi utama | Event | Kebutuhan |
|---|---|---|---|---|
| `registerParticipant(account, role, displayName, externalId)` | ADMIN | Mengikat alamat ke peran. Menolak alamat nol, peran `NONE`, atau alamat yang sudah terdaftar. | `ParticipantRegistered` | F-01 |
| `registerDsp(dspId, name, signer, ratePerPlay, maxPlaysPerLine)` | ADMIN | Mendaftarkan DSP beserta alamat penanda tangan, tarif, dan batas kewajaran. | `DspRegistered` | F-03, F-04 |
| `fundPool(dspId, amount)` | ADMIN | Menambah saldo simulasi DSP. | `PoolFunded` | F-05 |
| `createWork(workId, isrc, iswc, title)` | `LABEL`, `PUBLISHER`, `DISTRIBUTOR` | Mendaftarkan karya. Pemanggil menjadi `registrant`. | `WorkCreated` | F-02 |
| `proposeSplitRule(workId, shares, effectiveFrom, residualPolicy, residualAccount)` | `registrant` karya | Membuat versi baru berstatus `PROPOSED`. Menolak jika jumlah bps bukan 10.000, ada bps 0, akun belum terdaftar, penerima lebih dari 16, `shares` tidak urut naik menurut alamat (sekaligus menolak akun ganda), atau `effectiveFrom` tidak lebih besar dari versi terakhir dan `maxSettledPeriod`. | `SplitRuleProposed` | F-02 |
| `approveSplitRule(workId, version)` | Penerima pada versi itu | Mencatat persetujuan. Setelah semua penerima setuju dan `effectiveFrom` masih lebih besar dari `maxSettledPeriod`, status menjadi `ACTIVE`. | `SplitRuleApproved`, `SplitRuleActivated` | F-02 |
| `submitBatch(batch, signature)` | `ORACLE_ROLE` | Memverifikasi, mendeduplikasi, menghitung, dan mengkredit secara atomik (lihat alur di bawah). | `UsageSettled`, `RoyaltyCredited`, `BatchSettled` | F-04, F-05, NF-04 |
| `grantRole`, `revokeRole` (OpenZeppelin) | ADMIN | Mengganti akun oracle atau admin. | `RoleGranted`, `RoleRevoked` | NF-01 |

**Query (hanya baca)**

| Method | Fungsi | Kebutuhan |
|---|---|---|
| `participants(account)`, `dsps(dspId)`, `works(workId)` | Membaca data | F-01, F-06 |
| `getSplitRule(workId, version)`, `resolveRule(workId, period)` | Membaca aturan dan versi yang berlaku untuk suatu periode | F-02, F-06 |
| `residualOf(workId, version)` | Residu yang sedang terbawa pada `CARRY_FORWARD` | F-05, NF-04 |
| `batches(batchId)`, `usage(key)`, `usageKey(workId, dspId, period)`, `hashBatch(batch)` | Status batch, status baris, dan bantuan verifikasi | F-06, NF-04 |
| `balances(account)` | Saldo | F-06 |

Daftar dan riwayat tidak disimpan sebagai array di kontrak karena mahal. DApp membacanya lewat `eth_getLogs`: daftar batch dari `BatchSettled`, pemakaian per karya dari `UsageSettled`, dan mutasi saldo dari `RoyaltyCredited`.

Fungsi internal yang tidak diekspos: `_verifySignature`, `_settleLine`, `_allocate`, `_credit`, `_validateRuleInput`, `_assertNewBatch`, dan `_assertNewUsage`. Dua fungsi terakhir bersifat `virtual` agar varian pembanding tanpa deduplikasi bisa dibuat tanpa menyalin logika.

### Events

| Event | Payload (`indexed` dicetak miring) |
|---|---|
| `ParticipantRegistered` | *`account`*, `role` |
| `DspRegistered` | *`dspId`*, `signer`, `ratePerPlay`, `maxPlaysPerLine` |
| `PoolFunded` | *`dspId`*, `amount`, `remaining` |
| `WorkCreated` | *`workId`*, *`registrant`* |
| `SplitRuleProposed` | *`workId`*, *`version`*, `effectiveFrom`, `residualPolicy`, `shares` |
| `SplitRuleApproved` | *`workId`*, *`version`*, *`account`*, `approvalCount` |
| `SplitRuleActivated` | *`workId`*, *`version`*, `effectiveFrom` |
| `UsageSettled` | *`batchId`*, *`workId`*, *`dspId`*, `period`, `playCount`, `gross`, `ruleVersion` |
| `RoyaltyCredited` | *`account`*, *`workId`*, *`batchId`*, `period`, `ruleVersion`, `amount` |
| `BatchSettled` | *`batchId`*, *`dspId`*, `digest`, `lineCount`, `totalPlays`, `totalGross` |

Tidak ada event `BatchRejected`, karena *revert* membatalkan seluruh event pada transaksi itu. Penolakan dicatat oracle pada log operasional dan tetap bisa ditelusuri dari *receipt* berstatus gagal.

### Alur `submitBatch`

1. Memeriksa pemanggil memiliki `ORACLE_ROLE` (`AccessControlUnauthorizedAccount`).
2. Memeriksa jumlah baris 1 sampai 240 (`InvalidBatch`, `BatchTooLarge`).
3. Mengambil `Dsp`, menghitung ulang *digest* EIP-712 dari isi batch, dan membandingkan alamat hasil pemulihan tanda tangan dengan `signer` (`UnknownId`, `BadSignature`).
4. **Deduplikasi batch:** menolak jika `batches[batchId]` sudah ada (`DuplicateBatch`).
5. Untuk setiap baris:
   - memastikan `playCount > 0` dan `period` tidak berada di masa depan (`InvalidLine`), serta `playCount ≤ maxPlaysPerLine` (`ImplausibleCount`);
   - **deduplikasi baris:** menolak jika `usage[key]` sudah ada di state atau muncul dua kali dalam batch yang sama (`DuplicateUsage`);
   - **memilih versi:** versi `ACTIVE` dengan `effectiveFrom` terbesar yang tidak melebihi `period` (`NoActiveRule`);
   - menghitung `G = playCount × ratePerPlay`;
   - menulis `usage`, memperbarui `maxSettledPeriod`, membagi `G` menurut kebijakan residu, mengkredit `balances`, dan memancarkan `UsageSettled` serta `RoyaltyCredited`.
6. Memastikan total bruto tidak melebihi `dsp.remaining`, lalu mendebitnya (`PoolInsufficient`).
7. Menulis `batches[batchId]` dan memancarkan `BatchSettled`.

Kegagalan pada langkah mana pun membatalkan seluruh batch. Batch yang datang terlambat tetap diproses dengan versi yang berlaku pada periode pemutarannya, bukan versi yang aktif saat batch tiba.

Deduplikasi dua tingkat diperlukan karena `batchId` saja tidak cukup: data yang sama bisa dikirim ulang dengan `batchId` baru, dan hanya kunci `usage` yang bisa menangkapnya.

### Kebijakan residu pembulatan

Kebijakan disimpan pada setiap versi aturan. Seluruh perhitungan memakai integer dengan pembulatan ke bawah.

| Kebijakan | Cara kerja | Sifat |
|---|---|---|
| `CARRY_FORWARD` (bawaan) | Kontrak menyimpan akumulasi bruto `C`. Hak kumulatif penerima adalah `⌊C × bps / 10.000⌋`, dan kredit untuk tambahan `G` adalah selisih hak pada `C + G` dan pada `C`. | Residu `C − Σhak` selalu 0 sampai `n−1` unit dan terbawa ke batch berikutnya. Deviasi tiap penerima dari bagian idealnya kurang dari 1 unit. Hasil akhir tidak bergantung pada urutan batch. |
| `DESIGNATED_ACCOUNT` | Setiap baris dibagi `⌊G × bps / 10.000⌋`, lalu residu baris diberikan ke `residualAccount`. | Tidak ada residu tersisa, tetapi akun yang ditunjuk mendapat kelebihan yang terakumulasi pada nilai kecil. |

Contoh dengan bobot 5.000/3.000/2.000:

| Langkah | Bruto | `CARRY_FORWARD` | `DESIGNATED_ACCOUNT` (akun pertama) |
|---|---|---|---|
| Batch 1 | `G = 7` | Bayar 3/2/1, residu 1 | Bayar 4/2/1 |
| Batch 2 | `G = 3`, akumulasi 10 | Total 5/3/2, residu 0 | Total 7/2/1 |

Perbedaannya makin besar pada nilai kecil. Untuk 1.000 baris `G = 1` dengan bobot 3.334/3.333/3.333, `DESIGNATED_ACCOUNT` memberikan seluruh 1.000 unit ke satu akun, sedangkan `CARRY_FORWARD` memberikan 333/333/333 dengan residu 1.

### Perilaku EVM yang memengaruhi desain

| Perilaku EVM | Konsekuensi pada kontrak |
|---|---|
| Transaksi dieksekusi berurutan dan nilai yang ditulis langsung terbaca pada transaksi yang sama | Kredit bisa langsung ditulis per baris. Dari dua pengiriman bersamaan, yang kedua pasti melihat batch pertama dan ditolak. |
| *Revert* membatalkan perubahan dan event, tetapi transaksi tetap masuk blok dengan status gagal dan gas terpakai | Tidak ada event penolakan. Oracle menyimulasikan transaksi lebih dulu (`eth_call`) agar penolakan yang sudah pasti tidak dikirim. |
| Menulis slot kosong berbiaya sekitar 22.100 gas, sedangkan menulis ulang slot yang sudah disentuh pada transaksi yang sama hanya 100 gas | Batching menurunkan gas per baris karena saldo dan akumulasi yang sama ditulis berulang. `UsageRecord` dimuat dalam satu slot. |
| Event jauh lebih murah daripada *storage*, tetapi tidak bisa dibaca kontrak | Riwayat disimpan sebagai event. Hanya data yang dibutuhkan keputusan on-chain yang masuk *storage*. |
| Solidity 0.8 membatalkan transaksi saat *overflow*, kecuali pada konversi tipe eksplisit | `uint64 × uint64` selalu muat di `uint128`, dan penjumlahan akumulasi diperiksa sebelum dikonversi. Tidak ada blok `unchecked`. |
| `block.timestamp` ditentukan validator pengusul blok | Hanya dipakai untuk metadata dan penolakan periode masa depan pada resolusi per jam. |
| Akun memiliki *nonce* berurutan | Oracle mengirim satu per satu dan menunggu *receipt*, agar tidak ada *nonce* yang tertinggal. |
| Kode kontrak dibatasi 24.576 byte | Kontrak dijaga tetap di bawah batas. Pada prototipe ukurannya sekitar 12,5 KB. |

### Tinjauan OWASP Smart Contract Top 10:2026

| Risiko | Penerapan pada sistem | Pengujian |
|---|---|---|
| SC01 Access Control | `AccessControl` untuk ADMIN dan ORACLE, pemeriksaan `Role`, `registrant`, dan penerima aturan. Risiko sisa: ADMIN dipegang satu akun LMK. | Pemanggilan oleh peran yang salah harus ditolak |
| SC02 Business Logic | Deduplikasi dua tingkat, versi menurut periode, aturan tidak berlaku surut, aktivasi perlu persetujuan semua penerima, invarian konservasi nilai. | Skenario replay, versi berubah, batch terlambat |
| SC03 Price Oracle Manipulation | Tidak ada harga pasar. Risikonya adalah data pemutaran: tanda tangan DSP mencegah oracle mengubah angka, domain EIP-712 mencegah pemakaian ulang di kontrak atau jaringan lain, dan `maxPlaysPerLine` membatasi nilai keliru. | Batch diubah, tanda tangan salah, nilai melebihi batas |
| SC04 Flash Loan | Tidak berlaku: tidak ada pinjaman atau likuiditas. | - |
| SC05 Input Validation | Validasi jumlah baris, penerima, bps, periode, alamat nol, dan batas pemutaran. | Kasus batas |
| SC06 Unchecked External Calls | Tidak berlaku: kontrak tidak memanggil kontrak lain. | Slither |
| SC07 Arithmetic Errors | Hanya integer, perkalian sebelum pembagian, pembulatan terdefinisi, kebijakan residu tersimpan. | Perbandingan dengan kalkulator independen |
| SC08 Reentrancy | Tidak berlaku selama tidak ada panggilan eksternal atau transfer koin. Jika bonus token ditambahkan, wajib memakai pola *checks-effects-interactions*. | Slither |
| SC09 Integer Overflow/Underflow | Pemeriksaan bawaan Solidity 0.8, tanpa `unchecked`, konversi tipe dibatasi. | Nilai maksimum `uint64` |
| SC10 Proxy & Upgradeability | Tidak ada pola *proxy*. Perbaikan berarti men-*deploy* kontrak baru dan memigrasikan data, ditulis sebagai keterbatasan. | Peninjauan kode |

---

## System Architecture

*Pada paragraf yang sudah ada di Excel, ganti "jaringan private blockchain (Hyperledger Fabric)" menjadi "jaringan private blockchain (private Ethereum dengan Besu dan QBFT)". Isi lain tetap.*

Diagram pengganti: `artifacts/diagrams/fig1-arsitektur-ethereum.png` (arsitektur, sudah memuat wallet) dan `artifacts/diagrams/fig2-settlement-ethereum.png` (sequence).

---

## Implementation & Evaluation

### Rencana deployment

Sistem dijalankan pada satu host Linux dengan Docker Engine.

| Lapisan | Kontainer | Jumlah |
|---|---|---|
| Blockchain | Validator Besu untuk Distributor, Label, Publisher, LMK | 4 |
| Off-chain | Web DApp, Oracle, Mock DSP | 3 |

Totalnya 7 kontainer.

Urutan deployment:

1. **Genesis:** `besu operator generate-blockchain-config` membuat kunci keempat validator dan `genesis.json` (chain ID 40350, fork Cancun, batas gas blok 100 juta, saldo koin untuk akun demo).
2. **Jaringan:** Docker Compose menjalankan empat validator dengan *allowlist*. Keberhasilan diperiksa lewat `qbft_getValidatorsByBlockNumber`.
3. **Kontrak:** Hardhat Ignition men-*deploy* `RoyaltyDistribution` dengan alamat admin LMK dan oracle.
4. **Data awal:** `registerParticipant`, `registerDsp`, `fundPool`, lima karya, dan aturan bagi hasilnya.
5. **Layanan off-chain:** Mock DSP, Oracle, dan Web DApp lewat Docker Compose.
6. **Uji asap:** satu batch berjalan dari API sampai saldo dan event tampil di dasbor.

Seluruh langkah digabung menjadi satu perintah `make up` (sekaligus memenuhi bonus Deployment Otomatis).

### Rencana evaluasi

Evaluasi menjawab dua pertanyaan penelitian usulan Pak Hari, lalu memverifikasi kebutuhan sistem.

- **RQ1:** Apakah batch ID dan versi aturan menghasilkan pembagian yang tepat tanpa pembayaran ganda?
- **RQ2:** Bagaimana batching memengaruhi latensi dan *overhead* settlement?

**E1. Ketepatan settlement (RQ1)**

Data: 5 karya (3 karya dengan 3 penerima, 2 karya dengan 6 penerima), 100 batch sintetis ber-*seed*, sekitar 30 di antaranya bernilai kecil (`G < 10`) untuk memicu pembulatan. Bobot sengaja dipilih yang tidak habis dibagi, misalnya 3.334/3.333/3.333 dan 1.667/1.667/1.667/1.667/1.666/1.666. Skenario dijalankan di Hardhat untuk iterasi cepat, lalu diulang di jaringan Besu.

| Skenario | Perlakuan | Hasil yang diharapkan |
|---|---|---|
| S1 Normal | 100 batch sekali kirim, lalu diulang dengan urutan acak | Saldo identik dengan kalkulator independen dan tidak bergantung urutan |
| S2 Pengiriman ulang | 100 batch dengan `batchId` sama, 20 batch isi sama dengan `batchId` baru, 10 pasang pengiriman bersamaan | Semua ditolak. Pengiriman bersamaan hanya menghasilkan satu transaksi berstatus sukses |
| S3 Aturan salah | Jumlah bps 9.999 dan 10.001, bps 0, akun ganda, akun belum terdaftar | Ditolak saat pengajuan dengan error yang benar |
| S4 Versi berubah | v1 ke v2 di tengah pengujian, batch terlambat untuk periode lama, aturan yang berlaku surut, periode sebelum aturan pertama | Periode lama memakai v1, periode baru memakai v2, aturan berlaku surut ditolak |
| S5 Kasus batas | 10 kasus pada tabel berikut | Sesuai tabel |

| No | Kasus batas | Hasil yang diharapkan |
|---|---|---|
| 1 | `playCount = 0` | Ditolak `InvalidLine` |
| 2 | `G = 1` pada aturan 3 penerima | Bayar 0/0/0, residu 1 tercatat (`CARRY_FORWARD`) |
| 3 | `playCount` tepat sama dengan `maxPlaysPerLine` | Diterima |
| 4 | `playCount` melebihi `maxPlaysPerLine` | Ditolak `ImplausibleCount` |
| 5 | `period` berada di masa depan | Ditolak `InvalidLine` |
| 6 | Satu baris valid dan satu baris tidak valid dalam satu batch | Seluruh batch ditolak, state tidak berubah |
| 7 | Baris ganda dalam satu batch | Ditolak `DuplicateUsage` |
| 8 | Dua baris karya sama beda periode dalam satu batch | Kredit terakumulasi benar, tidak ada yang tertimpa |
| 9 | Isi batch berubah satu angka | Ditolak `BadSignature` |
| 10 | Saldo pool tidak cukup | Ditolak `PoolInsufficient` |

Pembanding:

- **Kalkulator integer independen** (Python) menghitung *expected payout* dari dataset yang sama. Sebaiknya ditulis anggota yang tidak menulis kontrak.
- **Varian kontrak tanpa deduplikasi** (`RoyaltyDistributionNoDedup`) menerima aliran replay yang sama, untuk menunjukkan besarnya pembayaran ganda jika dedup tidak ada.
- **Perbandingan kebijakan residu:** `CARRY_FORWARD` dan `DESIGNATED_ACCOUNT` pada data yang sama.

| Metrik | Kriteria keberhasilan |
|---|---|
| Kecocokan saldo per penerima terhadap kalkulator independen | 100% |
| Total *overpayment* | 0 unit (varian tanpa dedup diharapkan lebih dari 0) |
| Tingkat penerimaan replay | 0% |
| Konservasi nilai: Σ kredit + Σ residu = Σ bruto = debit pool | Tepat sama |
| Baris yang memakai versi aturan yang benar | 100% |
| Deviasi per penerima pada `CARRY_FORWARD` | Kurang dari 1 unit |
| Input tidak valid ditolak dengan error yang benar dan state tidak berubah | 100% |

**E2. Pengaruh batching (RQ2)**

Beban tetap 240 baris (5 karya × 48 periode per jam), dipecah menjadi ukuran batch berbeda. Setiap ukuran mewakili interval settlement nyata pada laju 5 baris per jam. Oracle mengirim serial dan menunggu *receipt*.

| Ukuran batch `L` | 1 | 5 | 20 | 60 | 120 | 240 |
|---|---|---|---|---|---|---|
| Jumlah transaksi | 240 | 48 | 12 | 4 | 2 | 1 |
| Setara interval settlement | per baris | 1 jam | 4 jam | 12 jam | 24 jam | 48 jam |
| Waktu tunggu baris pertama sampai batch penuh | 0 | 0,8 jam | 3,8 jam | 11,8 jam | 23,8 jam | 47,8 jam |

Faktor kedua adalah waktu blok (`blockperiodseconds`): 2 detik dan 1 detik. Baris pada tabel di atas adalah hitungan desain, bukan hasil pengukuran. Gas bersifat deterministik sehingga cukup diukur sekali per kombinasi, sedangkan latensi diulang 5 kali.

| Metrik | Cara ukur |
|---|---|
| Gas per baris | `gasUsed` pada *receipt* dibagi jumlah baris |
| Jumlah transaksi dan ukuran *calldata* | Dari data transaksi |
| Latensi per batch (rata-rata, p95) | Waktu dari pengiriman `submitBatch` sampai *receipt* diterima |
| Waktu sampai saldo terkredit per baris | Waktu tunggu pengumpulan batch + latensi per batch |
| Throughput | Baris selesai per detik |
| Pertumbuhan data rantai per baris | Selisih ukuran blok sebelum dan sesudah pengujian |

Hasil yang dilaporkan adalah kurva *trade-off*, bukan lulus atau gagal. Hipotesisnya: batch besar menurunkan gas per baris, tetapi menambah waktu tunggu. Pada laju ini, `L = 240` diperkirakan melanggar NF-05 (maksimal 1 hari) dan `L = 120` berada tepat di batasnya.

**E3. Kegagalan oracle dan off-chain**

| Skenario | Hasil yang diharapkan |
|---|---|
| API DSP mengembalikan 5xx acak 30% | Berhasil setelah *retry*, tidak ada batch hilang atau dibayar ganda |
| API DSP mati 10 menit | Tidak ada transaksi selama mati, semua batch selesai setelah pulih, waktu pemulihan dicatat |
| API lambat melewati *timeout*, URL utama gagal | Beralih ke URL cadangan |
| JSON rusak atau skema salah | Masuk karantina, tidak ada transaksi |
| Oracle mati setelah mengirim sebelum menerima *receipt* | Setelah *restart*, status batch diperiksa dan batch dikirim ulang jika perlu; `DuplicateBatch` dicatat sebagai selesai |
| Satu validator mati | Blok tetap dibuat (3 dari 4) |
| Dua validator mati | Blok berhenti, transaksi menunggu, tidak ada perubahan sebagian, dan berjalan lagi setelah validator hidup |

**E4. Keamanan**

Uji negatif mengikuti tabel OWASP di atas: pemanggilan oleh peran yang salah, batch dan tanda tangan yang dimanipulasi, tanda tangan dari kontrak atau jaringan lain, nilai maksimum, serta batch melebihi batas. Ditambah analisis statis Slither dan `npm audit`. Kriteria: semua uji negatif gagal dengan benar, dan tidak ada temuan tingkat tinggi yang tersisa.

**E5. Fungsional dan end-to-end**

| Kebutuhan | Cara verifikasi |
|---|---|
| F-01 | Admin mendaftarkan alamat tiap peran, pengguna terhubung lewat MetaMask, dan perannya tampil di dasbor |
| F-02 | Pengajuan dan persetujuan aturan lewat frontend sampai `ACTIVE` |
| F-03, NF-03 | Oracle menarik batch otomatis sesuai jadwal, plus skenario E3 |
| F-04, F-05 | `BatchSettled` terbit, saldo cocok dengan kalkulator independen |
| F-06 | Playwright: dasbor menampilkan status transaksi, play-count, dan mutasi saldo |
| NF-01 | Node di luar *allowlist* tidak bisa terhubung dan tidak menerima blok, dan port RPC tidak terbuka di luar jaringan konsorsium |
| NF-02 | `make up` berhasil dari lingkungan bersih |
| NF-04 | `eth_getLogs` dari setiap validator menghasilkan data identik |
| NF-05 | Waktu sampai saldo terkredit pada interval yang dipilih tidak lebih dari 24 jam (dari E2) |

Keterbatasan evaluasi yang perlu disebut di paper: satu host (tanpa latensi jaringan nyata), data sintetis, dan DSP disimulasikan.

---

## Catatan untuk tim (jangan disalin ke Excel)

**Hasil uji kelayakan (6 November 2026)**

Saya menjalankan prototipe kontrak sekali pakai pada 4 validator Besu di satu laptop, untuk memastikan desain ini benar-benar jalan. Prototipe ini bukan implementasi final, dan angkanya **bukan hasil evaluasi**, jadi jangan dikutip sebagai hasil di paper. Kode dan data mentahnya ada di `tools/prototype-feasibility/`, dan ringkasan semua pengujiannya ada di `REVISI - Pindah ke Private Ethereum.md`.

| Ukuran batch `L` | 1 | 5 | 20 | 60 | 120 | 240 |
|---|---|---|---|---|---|---|
| Gas per baris, `CARRY_FORWARD` | 220.932 | 101.265 | 60.714 | 51.716 | 49.486 | 48.405 |
| Gas per baris, `DESIGNATED_ACCOUNT` | 223.945 | 104.278 | 63.727 | 54.729 | 52.499 | 51.418 |
| Gas transaksi terbesar, `CARRY_FORWARD` (juta) | 0,29 | 0,61 | 1,31 | 3,18 | 5,99 | 11,62 |

Angka di atas diukur di Hardhat, lalu `L` = 5, 60, dan 240 diulang di Besu dengan hasil per baris yang sama. Pola ini sesuai hipotesis E2, dan penurunannya sudah kecil setelah `L = 60`.

**Perlu keputusan atau konfirmasi**

1. **Kabari Pak Hari atau asisten soal perubahan platform.** Spesifikasi membolehkan platform apa pun, jadi Besu seharusnya aman. Namun, proposal lama menyebut Fabric, dan tautan Private Ethereum pada spesifikasi mengarah ke Geth.
2. **Asumsi saya yang bisa diubah:** `ADMIN` dipegang LMK dan `ORACLE` dijalankan Distributor, tarif tetap per DSP, serta satu pengiriman per kombinasi karya, DSP, dan periode. Koreksi data DSP setelah settlement belum didukung.
3. **Bonus.** Deployment Otomatis tetap realistis. Optimasi gas kini relevan, misalnya menggabungkan event `RoyaltyCredited` per batch. Token ERC-20 juga bisa, tetapi menambah panggilan eksternal sehingga SC06 dan SC08 menjadi berlaku.

**Isi Excel yang perlu disesuaikan (belum saya ubah)**

4. **F-02** menulis "membuat smart contract baru untuk suatu karya". Desain ini memakai satu kontrak, jadi usulannya: "Mendaftarkan karya musik dan aturan bagi hasilnya pada smart contract."
5. **NF-02** menyebut backend, padahal server aplikasi tidak ada lagi. Usulannya: "node blockchain, Oracle, Mock DSP, dan frontend".
6. **Kolom Blockchain Use Case** ada pada spesifikasi, tetapi belum ada di draf Excel.
7. **Kebutuhan fungsional** belum memuat masukan Pak Hari. Usulan tambahan:
   - F-07: menolak batch dan baris pemakaian yang sudah pernah diselesaikan.
   - F-08: menyimpan versi aturan dan menerapkan versi yang berlaku pada periode pemutaran.
   - F-09: memvalidasi jumlah bps 10.000 dan menerapkan kebijakan residu yang tersimpan.
8. **Short Description** memakai kata "instan", sedangkan NF-05 mematok satu hari. Sebaiknya kata itu diganti setelah ada hasil ukur.

**Di luar permintaan kali ini**

9. Kolom **Oracle & Off-Chain Integration** dan **Team Contribution** belum diisi. Endpoint, JSON, dan mitigasi oracle sudah tersedia di bagian Methodology pada dokumen Paper v2 dan bisa diturunkan ke kolom Oracle.

**Catatan implementasi (jebakan yang muncul saat prototipe dijalankan)**

10. **`viaIR: true` wajib.** Tanpa itu, `submitBatch` gagal dikompilasi dengan error `Stack too deep`.
11. **Profil build Hardhat 3.** `ignition deploy` memakai profil `production`, bukan pengaturan yang dipakai tes. Tulis `viaIR` dan `evmVersion` pada `solidity.profiles.default` dan `solidity.profiles.production`.
12. **Ignition menunggu 5 konfirmasi secara bawaan.** Karena blok kosong dibuat tiap 60 detik, deployment tampak macet. Atur `ignition: { requiredConfirmations: 1 }`. Untuk `make up`, set `HARDHAT_IGNITION_CONFIRM_DEPLOYMENT=true` agar tidak ada pertanyaan interaktif, dan jangan pakai `--reset` karena fitur itu bertanya lagi.
13. **Polling viem bawaannya 4 detik.** Tanpa diatur, latensi terukur sekitar 4 detik, padahal waktu sebenarnya sekitar 2 detik pada blok 2 detik. Pakai `pollingInterval: 200` pada oracle dan *harness* E2.
14. **Samakan `evmVersion` Hardhat dengan fork pada genesis (`cancunTime: 0`).** Fork Osaka menambah batas gas per transaksi 16.777.216. `L = 240` masih muat, tetapi tidak ada manfaatnya bagi sistem ini.
15. **Opsi Besu yang diperlukan:** `--profile=enterprise`, `--rpc-max-logs-range=0` (bawaannya hanya 5.000 blok), `--rpc-http-cors-origins`, `--revert-reason-enabled`, dan `--permissions-nodes-config-file-enabled`. Data validator sebaiknya memakai *bind mount* ke folder host, karena *named volume* pada percobaan saya gagal dengan "Data directory is not writable".
16. **Koin untuk gas.** `eth_maxPriorityFeePerGas` mengembalikan 1 wei, jadi akun tetap perlu sedikit koin. Isi akun demo lewat `alloc` pada genesis, dan akun baru lewat transfer dari admin.
17. **MetaMask belum saya uji.** Metode RPC yang dibutuhkan sudah merespons dan CORS sudah benar, tetapi alur di browser belum dicoba. Jika rantai di-*reset*, riwayat akun di MetaMask kemungkinan perlu dihapus agar *nonce* tidak salah.
18. **E2E.** Mengotomatiskan ekstensi MetaMask di Playwright rumit. Pakai konektor `mock` dari wagmi untuk tes otomatis, lalu uji MetaMask secara manual untuk video demo.
19. **Dua validator mati.** Pada percobaan, blok berhenti seperti seharusnya dan pulih sekitar 68 detik setelah validator hidup lagi, karena *timeout* ronde QBFT berlipat ganda. Beri waktu tunggu yang cukup pada skenario E3.
20. **Durasi E2.** Dari latensi terukur, settlement 240 baris untuk semua `L` memerlukan sekitar 15 menit per ulangan (kedua waktu blok), sehingga 5 ulangan sekitar 77 menit. Penyiapan kontrak menambah sekitar 1 jam jika dikirim serial, dan jauh lebih singkat jika dikirim paralel dari beberapa akun.
21. **Slither** perlu dijalankan langsung pada berkas kontrak dengan `--solc-remaps '@openzeppelin/=node_modules/@openzeppelin/'` dan `--solc-args '--via-ir --optimize --evm-version cancun'`. Hasil pada prototipe: 0 High, 9 Medium, 4 Low. Sudah saya periksa dan semuanya tidak berbahaya untuk desain ini (variabel lokal bernilai awal nol, nilai ketiga `tryRecover` yang sengaja diabaikan, dan heuristik `timestamp`).
22. **Kebutuhan mesin.** Hardhat 3 memerlukan Node 22.13 atau lebih baru. Keempat validator dengan `-Xmx512m` memakai sekitar 1,3 GB memori saat diuji. Docker Compose sudah cukup, Java tidak perlu dipasang.
