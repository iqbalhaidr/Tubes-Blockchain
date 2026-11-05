# [Excel] Jawaban: Technology Stack, Smart Contract, Implementation & Evaluation

Kelompok 5, draf 5 November 2026. Dasar penulisan: spesifikasi IF4035, isi Excel terbaru, dan usulan Pak Hari pada kolom diskusi.

Seluruh isi adalah **rencana**. Belum ada kode maupun hasil uji, jadi angka yang muncul di sini adalah target atau hasil hitungan desain, bukan hasil pengukuran. Bagian "Catatan untuk tim" di akhir dokumen tidak untuk disalin ke Excel.

---

## Technology Stack (Frontend, Backend, Smart Contract, Oracle)

Stack mengikuti keputusan platform Hyperledger Fabric pada kolom sebelumnya. Semua komponen berjalan sebagai kontainer (NF-02). Versi yang ditulis adalah versi rilis per 5 November 2026 dan dikunci lewat `go.sum` serta `package-lock.json` saat implementasi.

| Komponen | Teknologi dan library | Alasan pemilihan |
|---|---|---|
| **Private chain** | Hyperledger Fabric 2.5.16 (LTS), Fabric CA 1.5, ordering Raft 3 node, CouchDB 3.4 per peer, satu channel `royalty-channel`, empat organisasi (Distributor, Label, Publisher, LMK) | Cabang 2.5 sesuai rujukan spesifikasi. MSP dan CA memenuhi F-01 dan NF-01. CouchDB mendukung query dasbor (F-06). Fabric 2.5.15 ke atas juga diperlukan agar kompatibel dengan Docker Engine 29. |
| **Smart contract** | Chaincode Go dengan `fabric-contract-api-go/v2` v2.2.2, `fabric-chaincode-go/v2`, pustaka standar `math/bits` dan `crypto/ed25519`; pengujian dengan `go test` dan `testify` | Perhitungan royalti harus integer dan deterministik. Go menyediakan `uint64` dengan perkalian 128-bit, urutan field JSON yang stabil, dan verifikasi Ed25519 tanpa dependensi tambahan. |
| **Backend** (Gateway API) | Node.js 24 LTS, TypeScript, Fastify 5, `@hyperledger/fabric-gateway` 1.13, `@grpc/grpc-js`, `fabric-ca-client`, `zod`, `pino`, Server-Sent Events | Peer berkomunikasi lewat gRPC yang tidak bisa diakses langsung dari browser. Fabric Gateway mendukung alur *offline signing*, sehingga backend bisa meneruskan transaksi tanpa memegang kunci privat pengguna. SSE meneruskan event chaincode ke dasbor secara langsung. |
| **Frontend** | React 19, Vite, TypeScript, TanStack Query, Tailwind CSS, Recharts | Aplikasi web satu halaman sudah cukup untuk alur per peran, status transaksi, dan hasil query sesuai syarat wajib frontend. Tidak perlu *server-side rendering* karena data berasal dari Gateway API. |
| **Wallet** | Identitas X.509 di browser: `@peculiar/x509` (CSR), `@noble/curves` (ECDSA P-256 *low-S*, format DER), IndexedDB + WebCrypto (kunci terenkripsi passphrase) | Spesifikasi meminta wallet sesuai platform, sedangkan MetaMask dan WalletConnect khusus Ethereum. Di Fabric, wallet adalah sertifikat dan kunci privat. Tanda tangan harus *low-S* karena verifikasi Fabric menolak nilai S yang tinggi. |
| **Oracle** | Node.js 24 LTS, TypeScript, `croner` (penjadwalan), `fetch` bawaan, `cockatiel` (retry, backoff, circuit breaker), `zod` (validasi skema), `node:crypto` (Ed25519), `better-sqlite3` (antrean persisten), `@hyperledger/fabric-gateway`, `pino` | Memenuhi NF-03: penarikan otomatis dan penanganan kegagalan API. Antrean persisten menjaga batch tetap aman saat oracle *restart*. Bahasanya sama dengan backend agar kode klien Fabric bisa dipakai bersama. |
| **Mock DSP** | Fastify, dataset sintetis ber-*seed*, tanda tangan Ed25519, *fault injection* | Sesuai usulan Pak Hari. Pengiriman ulang, keterlambatan, dan kegagalan API harus bisa dikendalikan dan diulang untuk evaluasi. |
| **Pengujian dan evaluasi** | Kalkulator integer independen (Python 3), *harness* TypeScript berbasis Fabric Gateway, Playwright (E2E), `gosec`, `govulncheck`, `golangci-lint`, `npm audit` | Python memakai implementasi terpisah dari chaincode, sehingga layak menjadi pembanding independen. *Harness* sendiri dipakai karena metrik RQ2 (waktu tunggu batch, pertumbuhan ledger per baris) tidak tersedia pada alat benchmark umum. |
| **Deployment** | Docker Compose, Fablo 2.6 (`fablo-config.json`), Makefile | Fablo membangun jaringan multi-organisasi dari satu berkas konfigurasi; `test-network` bawaan Fabric hanya berisi dua organisasi. |

Struktur repository mengikuti empat folder wajib:

```text
frontend/app/                 Web DApp
frontend/gateway/             Gateway API (backend for frontend)
smart-contract/chaincode/     Chaincode royalty-cc (Go)
smart-contract/network/       fablo-config.json, konfigurasi jaringan
oracle/service/               Layanan oracle
oracle/mock-dsp/              Mock DSP API
docs/                         OpenAPI, diagram, bukti evaluasi
```

---

## Smart Contract: Properties, Method, dan Events

Semua logika berada dalam satu chaincode `royalty-cc` (kontrak `RoyaltyContract`) di channel `royalty-channel`. Setiap karya direpresentasikan sebagai aset `Work` dan `SplitRule`, bukan chaincode terpisah, karena deploy chaincode baru pada Fabric memerlukan persetujuan antar-organisasi melalui *chaincode lifecycle*. Kebijakan endorsement adalah `MAJORITY` (3 dari 4 organisasi).

### Properties

**Konstanta dan enum**

| Nama | Nilai |
|---|---|
| `BPS_TOTAL` | 10.000 |
| `MAX_RECIPIENTS` | 16 penerima per aturan |
| `MAX_LINES_PER_BATCH` | 500 baris per batch |
| `Role` | `ADMIN`, `ORACLE`, `ARTIST`, `COMPOSER`, `LABEL`, `PUBLISHER`, `DISTRIBUTOR`, `LMK` |
| `RuleStatus` | `PROPOSED`, `ACTIVE` |
| `ResidualPolicy` | `CARRY_FORWARD` (bawaan), `DESIGNATED_ACCOUNT` |

Peran dibaca dari atribut sertifikat `royalty.role` dan harus cocok dengan MSP penerbitnya: `ADMIN` dari `LmkMSP`, `ORACLE` dari `DistributorMSP`, `LABEL` dari `LabelMSP`, `PUBLISHER` dari `PublisherMSP`, `DISTRIBUTOR` dari `DistributorMSP`, `LMK` dari `LmkMSP`, sedangkan `ARTIST` dan `COMPOSER` dari MSP anggota mana pun. Pemetaan ini ditulis di chaincode, sehingga mengubahnya memerlukan persetujuan *lifecycle* dan satu organisasi tidak bisa menerbitkan peran `ORACLE` atau `ADMIN` sendiri.

**Aset pada world state**

| Aset dan kunci | Field | Keterangan |
|---|---|---|
| `Participant` `participant~accountId` | `accountId`, `mspId`, `role`, `displayName`, `externalId`, `registeredAt` | `accountId` = hex SHA-256 dari `mspId` dan ID klien X.509. Inilah padanan *wallet address* pada F-01. `externalId` bersifat opsional (IPI/ISNI). |
| `Dsp` `dsp~dspId` | `dspId`, `name`, `publicKey`, `ratePerPlay`, `maxPlaysPerLine` | Kunci publik Ed25519 untuk verifikasi batch, tarif per pemutaran, dan batas kewajaran per baris. |
| `Pool` `pool~dspId` | `deposited`, `remaining` | Saldo simulasi DSP yang didebit saat settlement. |
| `Work` `work~workId` | `workId`, `isrc`, `iswc`, `title`, `registrant`, `latestVersion`, `maxSettledPeriod` | Karya musik. `maxSettledPeriod` mencegah aturan berlaku surut. |
| `SplitRule` `rule~workId~version` | `version`, `effectiveFrom`, `shares[{accountId, bps}]`, `residualPolicy`, `residualAccount`, `status`, `approvals[]`, `proposedBy`, `proposedAt`, `activatedAt` | Aturan bagi hasil. Bersifat *append-only*: perubahan selalu berupa versi baru. `shares` diurutkan menurut `accountId`. |
| `Accrual` `accrual~workId~version` | `cumGross`, `paid[]` | Akumulasi bruto dan pembayaran per penerima untuk satu versi aturan, dasar perhitungan residu. |
| `Batch` `batch~batchId` | `batchId`, `dspId`, `periodFrom`, `periodTo`, `contentHash`, `signature`, `lineCount`, `totalPlays`, `totalGross`, `credits[{accountId, amount}]`, `oracle`, `txId`, `settledAt` | Bukti settlement dan kunci deduplikasi tingkat batch. |
| `Usage` `usage~workId~dspId~period` | `batchId`, `playCount`, `gross`, `ruleVersion` | Pemakaian per baris dan versi aturan yang dipakai. Sekaligus kunci deduplikasi tingkat baris. |
| `Balance` `balance~accountId` | `amount` | Saldo simulasi penerima. Mutasinya dibaca lewat `GetHistoryForKey`. |

`period` berformat `YYYYMMDDHH` (UTC). Semua nominal disimpan sebagai `uint64` dan diserialisasi sebagai string desimal di JSON, karena angka JSON di atas 2^53 kehilangan presisi saat dibaca JavaScript.

### Method

**Transaksi (mengubah state)**

| Method | Pemanggil | Fungsi dan validasi utama | Event | Kebutuhan |
|---|---|---|---|---|
| `RegisterParticipant(displayName, externalId)` | Identitas beratribut `royalty.role` | Mengikat identitas pemanggil ke `accountId` dan membuat saldo 0. Menolak jika atribut tidak ada, pasangan peran dan MSP tidak sah, atau sudah terdaftar. | `ParticipantRegistered` | F-01 |
| `RegisterDsp(dspId, name, publicKey, ratePerPlay, maxPlaysPerLine)` | `ADMIN` | Mendaftarkan DSP beserta kunci publik, tarif, dan batas kewajaran, serta membuat `Pool` kosong. | `DspRegistered` | F-03, F-04 |
| `FundPool(dspId, amount)` | `ADMIN` | Menambah saldo simulasi DSP. | `PoolFunded` | F-05 |
| `CreateWork(workId, isrc, iswc, title)` | `LABEL`, `PUBLISHER`, `DISTRIBUTOR` | Mendaftarkan karya. Pemanggil menjadi `registrant`. | `WorkCreated` | F-02 |
| `ProposeSplitRule(workId, shares, effectiveFrom, residualPolicy, residualAccount)` | `registrant` karya | Membuat versi baru berstatus `PROPOSED`. Menolak jika jumlah bps bukan 10.000, ada bps 0, akun ganda atau belum terdaftar, penerima lebih dari 16, atau `effectiveFrom` tidak lebih besar dari versi terakhir dan `maxSettledPeriod`. | `SplitRuleProposed` | F-02 |
| `ApproveSplitRule(workId, version)` | Penerima pada versi itu | Mencatat persetujuan. Setelah semua penerima setuju dan `effectiveFrom` masih lebih besar dari `maxSettledPeriod`, status menjadi `ACTIVE` dan `Accrual` dibuat. | `SplitRuleApproved` atau `SplitRuleActivated` | F-02 |
| `SubmitBatch(payload, signature)` | `ORACLE` | Memverifikasi, mendeduplikasi, menghitung, dan mengkredit secara atomik (lihat alur di bawah). | `BatchSettled` | F-04, F-05, NF-04 |

**Query (hanya baca, terbuka untuk semua anggota konsorsium)**

| Method | Fungsi | Kebutuhan |
|---|---|---|
| `GetParticipant(accountId)`, `GetDsp(dspId)`, `GetPool(dspId)`, `GetWork(workId)` | Membaca aset | F-01, F-06 |
| `GetSplitRule(workId, version)`, `ResolveRule(workId, period)` | Membaca aturan dan versi yang berlaku untuk suatu periode | F-02, F-06 |
| `GetBatch(batchId)`, `ListBatches(pageSize, bookmark)` | Riwayat settlement dan kredit per akun | F-06, NF-04 |
| `ListUsageByWork(workId, pageSize, bookmark)` | Play-count tercatat dan versi aturan yang dipakai | F-06 |
| `GetBalance(accountId)`, `GetBalanceHistory(accountId)` | Saldo dan mutasinya beserta `txId` | F-06, NF-04 |

Fungsi internal yang tidak diekspos: `requireRole`, `accountIdOf`, `resolveRule`, `computeShares` (fungsi murni agar mudah diuji), `verifySignature`, dan `parseBatch`.

### Events

Fabric hanya mengizinkan **satu event per transaksi**, sehingga `BatchSettled` memuat ringkasan seluruh batch.

| Event | Payload |
|---|---|
| `ParticipantRegistered` | `accountId`, `mspId`, `role` |
| `DspRegistered` | `dspId`, `ratePerPlay`, `maxPlaysPerLine` |
| `PoolFunded` | `dspId`, `amount`, `remaining` |
| `WorkCreated` | `workId`, `registrant` |
| `SplitRuleProposed` | `workId`, `version`, `effectiveFrom`, `shares`, `residualPolicy` |
| `SplitRuleApproved` | `workId`, `version`, `accountId`, `approvalCount` |
| `SplitRuleActivated` | `workId`, `version`, `effectiveFrom` |
| `BatchSettled` | `batchId`, `dspId`, `contentHash`, `lineCount`, `totalPlays`, `totalGross`, `ruleVersions[]`, `credits[]` |

Sengaja tidak ada event `BatchRejected`. Penolakan terjadi saat simulasi, sehingga transaksinya tidak masuk blok dan event-nya tidak pernah terbit. Penolakan dicatat oracle pada log operasional dan ditampilkan di dasbor.

### Alur `SubmitBatch`

1. Memeriksa pemanggil berperan `ORACLE` dari MSP yang sah (`ERR_FORBIDDEN`).
2. Mem-parsing `payload` dan memvalidasi skema, format periode, serta jumlah baris 1 sampai 500 (`ERR_INVALID_BATCH`, `ERR_BATCH_TOO_LARGE`).
3. Mengambil `Dsp` dan memverifikasi tanda tangan Ed25519 atas byte `payload` apa adanya (`ERR_BAD_SIGNATURE`).
4. **Deduplikasi batch:** menolak jika `batch~batchId` sudah ada (`ERR_DUPLICATE_BATCH`).
5. Untuk setiap baris:
   - memastikan `0 < playCount ≤ maxPlaysPerLine` (`ERR_INVALID_LINE`, `ERR_IMPLAUSIBLE_COUNT`);
   - **deduplikasi baris:** menolak jika `usage~workId~dspId~period` sudah ada di ledger atau muncul dua kali dalam batch yang sama (`ERR_DUPLICATE_USAGE`);
   - **memilih versi:** versi `ACTIVE` dengan `effectiveFrom` terbesar yang tidak melebihi `period` (`ERR_NO_ACTIVE_RULE`);
   - menghitung `G = playCount × ratePerPlay` dengan pemeriksaan *overflow* (`ERR_OVERFLOW`);
   - membagi `G` menurut kebijakan residu dan mengakumulasikannya di memori.
6. Memastikan total bruto tidak melebihi `pool.remaining` (`ERR_POOL_INSUFFICIENT`).
7. Menulis `Usage`, `Accrual`, `Work`, `Balance`, `Pool`, dan `Batch` dengan urutan kunci yang deterministik.
8. Memancarkan `BatchSettled`.

Kegagalan pada langkah mana pun membatalkan seluruh batch. Batch yang datang terlambat tetap diproses dengan versi yang berlaku pada periode pemutarannya, bukan versi yang aktif saat batch tiba.

Deduplikasi dua tingkat diperlukan karena `batchId` saja tidak cukup: data yang sama bisa dikirim ulang dengan `batchId` baru, dan hanya kunci `Usage` yang bisa menangkapnya.

### Kebijakan residu pembulatan

Kebijakan disimpan pada setiap versi aturan. Seluruh perhitungan memakai integer dengan pembulatan ke bawah.

| Kebijakan | Cara kerja | Sifat |
|---|---|---|
| `CARRY_FORWARD` (bawaan) | `Accrual` menyimpan akumulasi bruto `C`. Hak kumulatif penerima adalah `⌊C × bps / 10.000⌋`, dan yang dibayar pada batch ini adalah selisihnya dengan `paid[]`. | Residu `C − Σpaid` selalu 0 sampai `n−1` unit dan terbawa ke batch berikutnya. Deviasi tiap penerima dari bagian idealnya kurang dari 1 unit. Hasil akhir tidak bergantung pada urutan batch. |
| `DESIGNATED_ACCOUNT` | Setiap baris dibagi `⌊G × bps / 10.000⌋`, lalu residu baris diberikan ke `residualAccount`. | Tidak ada residu tersisa, tetapi akun yang ditunjuk mendapat kelebihan yang terakumulasi pada nilai kecil. |

Contoh dengan bobot 5.000/3.000/2.000:

| Langkah | Bruto | `CARRY_FORWARD` | `DESIGNATED_ACCOUNT` (akun pertama) |
|---|---|---|---|
| Batch 1 | `G = 7` | Bayar 3/2/1, residu 1 | Bayar 4/2/1 |
| Batch 2 | `G = 3`, akumulasi 10 | Total 5/3/2, residu 0 | Total 7/2/1 |

Perbedaannya makin besar pada nilai kecil. Untuk 1.000 baris `G = 1` dengan bobot 3.334/3.333/3.333, `DESIGNATED_ACCOUNT` memberikan seluruh 1.000 unit ke satu akun, sedangkan `CARRY_FORWARD` memberikan 333/333/333 dengan residu 1. Sifat pada tabel di atas sudah diperiksa dengan simulasi 200.000 kasus acak, terpisah dari sistem.

### Perilaku Fabric yang memengaruhi desain

| Perilaku Fabric | Konsekuensi pada chaincode |
|---|---|
| *Read-your-writes* tidak didukung: `GetState` mengembalikan nilai ter-*commit* walaupun kunci sudah ditulis pada transaksi yang sama | Kredit dan akumulasi dijumlahkan di memori, lalu ditulis sekali. Jika dibaca dari state per baris, kredit kedua menimpa yang pertama. |
| Validasi MVCC membatalkan transaksi yang kunci bacanya berubah | Kunci `batch~` dan `usage~` masuk *read set*, sehingga dari dua pengiriman bersamaan hanya satu yang valid. |
| `balance~` dan `pool~` adalah kunci yang sering diakses bersamaan | Oracle mengirim batch secara serial dan menunggu status *commit*. Konflik MVCC dihitung sebagai metrik dan dicoba ulang. |
| Rich query (`GetQueryResult`) dan `GetHistoryForKey` tidak dieksekusi ulang saat validasi | Keduanya hanya dipakai pada query. Settlement hanya memakai `GetState`. |
| Hasil simulasi harus identik di setiap endorser | Dilarang memakai `time.Now`, nilai acak, atau hasil yang bergantung pada urutan iterasi map. Waktu diambil dari `GetTxTimestamp`, yang berasal dari klien, sehingga tidak dipakai untuk keputusan bisnis. |
| `uint64` pada Go melakukan *wrap* tanpa error | Perkalian dan penjumlahan diperiksa eksplisit. Perhitungan bps memakai perantara 128-bit (`bits.Mul64`, `bits.Div64`). |

### Tinjauan OWASP Smart Contract Top 10:2026

| Risiko | Penerapan pada sistem | Pengujian |
|---|---|---|
| SC01 Access Control | Peran dari atribut sertifikat dan dicocokkan dengan MSP. Pemeriksaan `registrant` dan penerima pada aturan. Tugas `ADMIN` dan `ORACLE` dipisah. | Pemanggilan oleh peran dan MSP yang salah harus ditolak |
| SC02 Business Logic | Deduplikasi dua tingkat, versi menurut periode, aturan tidak berlaku surut, aktivasi perlu persetujuan semua penerima, invarian konservasi nilai. | Skenario replay, versi berubah, batch terlambat |
| SC03 Price Oracle Manipulation | Tidak ada harga pasar. Risikonya adalah data pemutaran: tanda tangan DSP mencegah oracle mengubah angka, dan `maxPlaysPerLine` membatasi nilai yang keliru. | Payload diubah, tanda tangan salah, nilai melebihi batas |
| SC04 Flash Loan | Tidak berlaku: tidak ada pinjaman atau likuiditas. | - |
| SC05 Input Validation | Validasi skema, format periode, panjang kunci, jumlah baris, dan jumlah penerima. | Kasus batas |
| SC06 Unchecked External Calls | Tidak berlaku: tidak ada panggilan eksternal maupun antar-chaincode. | - |
| SC07 Arithmetic Errors | Hanya integer, pembulatan terdefinisi, kebijakan residu tersimpan. | Perbandingan dengan kalkulator independen |
| SC08 Reentrancy | Tidak berlaku dalam bentuk klasik: tidak ada *callback*, dan write set diterapkan atomik saat *commit*. | - |
| SC09 Integer Overflow/Underflow | Perkalian dan penjumlahan diperiksa eksplisit. Debit pool diperiksa sebelum pengurangan. | Nilai mendekati 2^64 |
| SC10 Proxy & Upgradeability | Tidak ada pola proxy. Pembaruan chaincode melewati *lifecycle* dengan persetujuan mayoritas organisasi. | Peninjauan konfigurasi `LifecycleEndorsement` |

---

## Implementation & Evaluation

### Rencana deployment

Sistem dijalankan pada satu host Linux dengan Docker Engine 29 atau lebih baru.

| Lapisan | Kontainer | Jumlah |
|---|---|---|
| Organisasi | Peer, CouchDB, dan chaincode untuk Distributor, Label, Publisher, LMK | 4 + 4 + 4 |
| Certificate Authority | Fabric CA untuk empat organisasi dan organisasi orderer | 5 |
| Ordering | Orderer Raft | 3 |
| Off-chain | Gateway API, Web DApp, Oracle, Mock DSP | 4 |

Totalnya sekitar 24 kontainer. Kebutuhan memori diperkirakan 16 GB dan akan dipastikan saat jaringan pertama kali dijalankan.

Urutan deployment:

1. **Jaringan:** Fablo membuat material kripto, channel `royalty-channel`, serta menjalankan peer, orderer, CA, dan CouchDB.
2. **Chaincode:** `royalty-cc` melewati tahap *package, install, approve, commit* dengan kebijakan endorsement `MAJORITY`.
3. **Identitas:** registrar tiap organisasi mendaftarkan pengguna, oracle, dan admin dengan atribut `royalty.role`.
4. **Data awal:** `RegisterDsp`, `FundPool`, `RegisterParticipant`, lima karya, dan aturan bagi hasilnya.
5. **Layanan off-chain:** Mock DSP, Oracle, Gateway API, dan Web DApp lewat Docker Compose.
6. **Uji asap:** satu batch berjalan dari API sampai saldo dan event tampil di dasbor.

Seluruh langkah digabung menjadi satu perintah `make up` (sekaligus memenuhi bonus Deployment Otomatis).

### Rencana evaluasi

Evaluasi menjawab dua pertanyaan penelitian usulan Pak Hari, lalu memverifikasi kebutuhan sistem.

- **RQ1:** Apakah batch ID dan versi aturan menghasilkan pembagian yang tepat tanpa pembayaran ganda?
- **RQ2:** Bagaimana batching memengaruhi latensi dan *overhead* settlement?

**E1. Ketepatan settlement (RQ1)**

Data: 5 karya (3 karya dengan 3 penerima, 2 karya dengan 6 penerima), 100 batch sintetis ber-*seed*, sekitar 30 di antaranya bernilai kecil (`G < 10`) untuk memicu pembulatan. Bobot sengaja dipilih yang tidak habis dibagi, misalnya 3.334/3.333/3.333 dan 1.667/1.667/1.667/1.667/1.666/1.666.

| Skenario | Perlakuan | Hasil yang diharapkan |
|---|---|---|
| S1 Normal | 100 batch sekali kirim, lalu diulang dengan urutan acak | Saldo identik dengan kalkulator independen dan tidak bergantung urutan |
| S2 Pengiriman ulang | 100 batch dengan `batchId` sama, 20 batch isi sama dengan `batchId` baru, 10 pasang pengiriman bersamaan | Semua ditolak. Pengiriman bersamaan hanya menghasilkan satu transaksi `VALID` |
| S3 Aturan salah | Jumlah bps 9.999 dan 10.001, bps 0, akun ganda, akun belum terdaftar | Ditolak saat pengajuan dengan kode error yang benar |
| S4 Versi berubah | v1 ke v2 di tengah pengujian, batch terlambat untuk periode lama, aturan yang berlaku surut, periode sebelum aturan pertama | Periode lama memakai v1, periode baru memakai v2, aturan berlaku surut ditolak |
| S5 Kasus batas | 10 kasus pada tabel berikut | Sesuai tabel |

| No | Kasus batas | Hasil yang diharapkan |
|---|---|---|
| 1 | `playCount = 0` | Ditolak `ERR_INVALID_LINE` |
| 2 | `G = 1` pada aturan 3 penerima | Bayar 0/0/0, residu 1 tercatat (`CARRY_FORWARD`) |
| 3 | `playCount` tepat sama dengan `maxPlaysPerLine` | Diterima |
| 4 | `playCount` melebihi `maxPlaysPerLine` | Ditolak `ERR_IMPLAUSIBLE_COUNT` |
| 5 | `playCount × ratePerPlay` melebihi 2^64 − 1 | Ditolak `ERR_OVERFLOW` |
| 6 | Satu baris valid dan satu baris tidak valid dalam satu batch | Seluruh batch ditolak, state tidak berubah |
| 7 | Baris ganda dalam satu batch | Ditolak `ERR_DUPLICATE_USAGE` |
| 8 | Dua baris karya sama beda periode dalam satu batch | Kredit terakumulasi benar, tidak ada yang tertimpa |
| 9 | Payload berubah satu byte | Ditolak `ERR_BAD_SIGNATURE` |
| 10 | Saldo pool tidak cukup | Ditolak `ERR_POOL_INSUFFICIENT` |

Pembanding:

- **Kalkulator integer independen** (Python) menghitung *expected payout* dari dataset yang sama. Sebaiknya ditulis anggota yang tidak menulis chaincode.
- **Varian chaincode tanpa deduplikasi** (`royalty-cc-nodedup`) menerima aliran replay yang sama, untuk menunjukkan besarnya pembayaran ganda jika dedup tidak ada.
- **Perbandingan kebijakan residu:** `CARRY_FORWARD` dan `DESIGNATED_ACCOUNT` pada data yang sama.

| Metrik | Kriteria keberhasilan |
|---|---|
| Kecocokan saldo per penerima terhadap kalkulator independen | 100% |
| Total *overpayment* | 0 unit (varian tanpa dedup diharapkan lebih dari 0) |
| Tingkat penerimaan replay | 0% |
| Konservasi nilai: Σ kredit + Σ residu = Σ bruto = debit pool | Tepat sama |
| Baris yang memakai versi aturan yang benar | 100% |
| Deviasi per penerima pada `CARRY_FORWARD` | Kurang dari 1 unit |
| Input tidak valid ditolak dengan kode yang benar dan state tidak berubah | 100% |

**E2. Pengaruh batching (RQ2)**

Beban tetap 240 baris (5 karya × 48 periode per jam), dipecah menjadi ukuran batch berbeda. Setiap ukuran mewakili interval settlement nyata pada laju 5 baris per jam. Oracle mengirim serial, endorsement `MAJORITY`, CouchDB aktif.

| Ukuran batch `L` | 1 | 5 | 20 | 60 | 120 | 240 |
|---|---|---|---|---|---|---|
| Jumlah transaksi | 240 | 48 | 12 | 4 | 2 | 1 |
| Setara interval settlement | per baris | 1 jam | 4 jam | 12 jam | 24 jam | 48 jam |
| Waktu tunggu baris pertama sampai batch penuh | 0 | 0,8 jam | 3,8 jam | 11,8 jam | 23,8 jam | 47,8 jam |

Faktor kedua adalah `BatchTimeout` orderer: 2 detik (bawaan) dan 500 milidetik. Setiap kombinasi diulang 5 kali, dengan estimasi total sekitar 64 menit. Baris pada tabel di atas adalah hitungan desain, bukan hasil pengukuran.

Karena Fabric tidak memiliki gas, *overhead* didefinisikan secara eksplisit:

| Metrik | Cara ukur |
|---|---|
| Latensi commit per batch (rata-rata, p95) | Waktu dari `SubmitBatch` sampai status `VALID` |
| Waktu sampai saldo terkredit per baris | Waktu tunggu pengumpulan batch + latensi commit |
| Throughput | Baris selesai per detik |
| Pertumbuhan ledger per baris | Selisih ukuran blok sebelum dan sesudah pengujian |
| Jumlah penulisan *key-value* per baris | Dari *read-write set*. Perkiraan per batch: `L` + 2×(karya) + (akun) + 2 |
| Tingkat konflik MVCC | Transaksi tidak valid dibagi total transaksi |

Hasil yang dilaporkan adalah kurva *trade-off*, bukan lulus atau gagal. Hipotesisnya: batch besar menurunkan *overhead* per baris, tetapi menambah waktu tunggu. Pada laju ini, `L = 240` diperkirakan melanggar NF-05 (maksimal 1 hari) dan `L = 120` berada tepat di batasnya.

**E3. Kegagalan oracle dan off-chain**

| Skenario | Hasil yang diharapkan |
|---|---|
| API DSP mengembalikan 5xx acak 30% | Berhasil setelah *retry*, tidak ada batch hilang atau dibayar ganda |
| API DSP mati 10 menit | Tidak ada transaksi selama mati, semua batch selesai setelah pulih, waktu pemulihan dicatat |
| API lambat melewati *timeout*, URL utama gagal | Beralih ke URL cadangan |
| JSON rusak atau skema salah | Masuk karantina, tidak ada transaksi |
| Oracle mati setelah submit sebelum menerima status | Setelah *restart*, batch dikirim ulang, `ERR_DUPLICATE_BATCH` dicatat sebagai selesai |
| Satu organisasi mati | Endorsement tetap terpenuhi (3 dari 4) |
| Dua organisasi mati | Endorsement gagal, oracle mencoba ulang, tidak ada perubahan sebagian |

**E4. Keamanan**

Uji negatif mengikuti tabel OWASP di atas: pemanggilan oleh peran atau MSP yang salah, identitas di luar konsorsium, payload dan tanda tangan yang dimanipulasi, nilai *overflow*, serta batch melebihi batas. Ditambah analisis statis `gosec`, `govulncheck`, dan `npm audit`. Kriteria: semua uji negatif gagal dengan benar, tidak ada temuan tingkat tinggi yang tersisa, dan tidak ada ketidakcocokan hasil antar-endorser selama pengujian.

**E5. Fungsional dan end-to-end**

| Kebutuhan | Cara verifikasi |
|---|---|
| F-01 | Registrasi tiap peran lewat wallet, `accountId` tampil di dasbor |
| F-02 | Pengajuan dan persetujuan aturan lewat frontend sampai `ACTIVE` |
| F-03, NF-03 | Oracle menarik batch otomatis sesuai jadwal, plus skenario E3 |
| F-04, F-05 | `BatchSettled` terbit, saldo cocok dengan kalkulator independen |
| F-06 | Playwright: dasbor menampilkan status transaksi, play-count, dan mutasi saldo |
| NF-01 | Identitas di luar konsorsium ditolak saat membaca maupun menulis |
| NF-02 | `make up` berhasil dari lingkungan bersih |
| NF-04 | `GetBalanceHistory` dan data blok dapat ditelusuri dari setiap organisasi dan cocok satu sama lain |
| NF-05 | Waktu sampai saldo terkredit pada interval yang dipilih tidak lebih dari 24 jam (dari E2) |

Keterbatasan evaluasi yang perlu disebut di paper: satu host (tanpa latensi jaringan nyata), data sintetis, dan DSP disimulasikan.

---

## Catatan untuk tim (jangan disalin ke Excel)

**Perlu keputusan atau konfirmasi**

1. **Hardhat/Truffle dan MetaMask.** Spesifikasi mewajibkan "Konfigurasi Hardhat/Truffle", dan W6 mengulanginya, padahal Hyperledger Fabric yang juga direkomendasikan spesifikasi tidak memakai keduanya. Padanan yang diusulkan adalah `smart-contract/network/fablo-config.json`. Wallet juga berbeda: yang dipakai identitas X.509, bukan MetaMask. Sebaiknya dikonfirmasi ke Pak Hari atau asisten sekarang, karena jika jawabannya wajib, keputusan platform harus ditinjau ulang.
2. **Bonus.** Bonus token (OpenZeppelin) dan optimasi gas bersifat khusus EVM. Bonus yang realistis pada Fabric adalah Deployment Otomatis dan sisi keamanan pada poin 9.
3. **Asumsi saya yang bisa diubah:** `ADMIN` dari LMK dan `ORACLE` dari Distributor, tarif tetap per DSP, serta satu pengiriman per kombinasi karya, DSP, dan periode. Koreksi data DSP setelah settlement belum didukung.

**Isi Excel yang perlu disesuaikan (belum saya ubah)**

4. **Salah rujuk.** Paragraf Blockchain Platform Selection menulis "dapat diaudit secara global (NF-05)". Seharusnya NF-04, karena NF-05 adalah batas waktu satu hari.
5. **Private Data Collections.** Paragraf yang sama menyebut PDC menjaga kerahasiaan persentase bagi hasil. Desain ini menaruh bps di channel, karena settlement harus membacanya saat simulasi dan NF-04 meminta audit oleh seluruh anggota. PDC tetap bisa dipakai untuk data sensitif lain seperti dokumen kontrak atau identitas legal, dengan hash di channel.
6. **F-02** menulis "membuat smart contract baru untuk suatu karya". Di Fabric, yang dibuat adalah aset aturan di dalam satu chaincode.
7. **Kolom Blockchain Use Case** ada pada spesifikasi, tetapi belum ada di draf Excel.
8. **Diagram arsitektur** belum memuat wallet dan backend, padahal W6 meminta wallet ada di diagram dan NF-02 menyebut backend. Diagram pengganti tersedia di `artifacts/diagrams/fig1-arsitektur.png`.
9. **Kebutuhan fungsional** belum memuat masukan Pak Hari. Usulan tambahan:
   - F-07: menolak batch dan baris pemakaian yang sudah pernah diselesaikan.
   - F-08: menyimpan versi aturan dan menerapkan versi yang berlaku pada periode pemutaran.
   - F-09: memvalidasi jumlah bps 10.000 dan menerapkan kebijakan residu yang tersimpan.
10. **Short Description** memakai kata "instan", sedangkan NF-05 mematok satu hari. Sebaiknya kata itu diganti setelah ada hasil ukur.

**Di luar permintaan kali ini**

11. Kolom **Oracle & Off-Chain Integration** dan **Team Contribution** belum diisi. Endpoint, JSON, dan mitigasi oracle sudah tersedia di bagian Methodology pada dokumen Paper dan bisa diturunkan ke kolom Oracle.

**Catatan implementasi (hasil pengecekan rilis per 5 November 2026)**

12. **Kunci versi `fabric-contract-api-go` di v2.2.2.** Versi v2.2.3 ke atas mensyaratkan Go 1.26.7, sedangkan image `fabric-ccenv` 2.5.16 dibangun dengan Go 1.26.4, sehingga build chaincode di dalam peer bisa gagal. Tulis `go 1.25` pada `go.mod` chaincode. Alternatifnya adalah *chaincode as a service*.
13. **Hyperledger Explorer sudah diarsipkan** (repository `hyperledger-labs/blockchain-explorer`) dan pada Fablo hanya tersedia untuk Fabric v2. Bukti "log di blockchain" untuk video sebaiknya berasal dari halaman audit sendiri, dengan data dari `qscc` dan event blok. Explorer cukup sebagai pelengkap.
14. **Wallet di browser.** Satu transaksi memerlukan tiga tanda tangan (proposal, transaksi, permintaan status), yang bisa dibuat otomatis setelah satu kali konfirmasi pengguna. Sebelum konfirmasi, proposal sebaiknya di-*decode* di browser, karena tanpa itu wallet menandatangani *digest* yang isinya disusun Gateway API.
15. **Jika *offline signing* tidak terkejar,** alternatifnya adalah wallet yang disimpan di backend. Ini jauh lebih mudah, tetapi backend bisa bertindak atas nama pengguna, jadi harus ditulis sebagai keterbatasan di paper.
16. **Mesin lokal:** Node 24 dan Docker 29 sudah tersedia, Go belum terpasang.
