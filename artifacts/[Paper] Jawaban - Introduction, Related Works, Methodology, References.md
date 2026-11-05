# [Paper] Jawaban: Introduction, Related Works, Methodology, References

Kelompok 5, draf 5 November 2026. Urutan bagian mengikuti struktur paper IEEE pada spesifikasi. Istilah asing dicetak miring pada kemunculan pertama di tiap bagian.

Belum ada implementasi, jadi tidak ada hasil uji yang diklaim di sini. Bagian Abstract, Implementation and Evaluation, Discussion, dan Conclusion belum termasuk. "Catatan untuk tim" di akhir dokumen tidak untuk disalin.

---

## Introduction

Layanan *streaming* kini menyumbang sekitar tiga perempat pendapatan musik rekaman, dan pada paruh pertama 2023 lebih dari 120.000 lagu diunggah ke platform setiap hari [1]. Namun, distribusi royalti masih melewati rantai yang panjang. *Digital Service Provider* (DSP) mengakumulasi data pemutaran, lalu mengirim laporan dan dana agregat kepada distributor, *record label*, *publisher*, dan lembaga manajemen kolektif (LMK) sebelum dana sampai ke kreator. Setiap pihak merekonsiliasi laporan tersebut dengan basis data dan kontrak bagi hasilnya masing-masing, sehingga pembayaran tertunda, sebagian salah alokasi, dan kreator sulit memverifikasi perhitungannya [1], [2]. Royalti yang tidak teralokasi diperkirakan melebihi satu miliar dolar AS per tahun [2]. Di Indonesia, pengelolaan royalti telah diatur melalui UU No. 28 Tahun 2014 dan PP No. 56 Tahun 2021, tetapi pelacakannya masih banyak bergantung pada pelaporan manual [3].

Upaya membangun basis data hak global secara terpusat berulang kali gagal karena persoalan tata kelola, pendanaan, dan insentif antarpihak [1], [2], [4]. Blockchain diusulkan sebagai alternatif karena menyediakan buku besar bersama, jejak audit yang sulit diubah, dan eksekusi aturan yang sama bagi semua pihak tanpa bergantung pada satu perantara [2], [4]. Model *permissioned* sesuai untuk konteks ini karena anggotanya dikenal dan data komersial tidak perlu dibuka ke publik [4]. Meski demikian, survei terhadap eksekutif LMK menunjukkan bahwa proyek blockchain di sektor ini masih berupa riset atau pilot, dengan kualitas metadata dan tata kelola sebagai hambatan utama [1]. Karena itu, penelitian ini tidak mengklaim menyelesaikan masalah metadata. Fokusnya adalah ketepatan penyelesaian pembayaran (*settlement*) setelah aturan bagi hasil disepakati dan data pemakaian diterima.

Aspek tersebut belum banyak diuji, padahal data pemakaian berasal dari luar blockchain dan dikirim melalui saluran yang tidak andal. *Batch* dapat terkirim berulang akibat *retry*, atau tiba setelah aturan bagi hasil berubah. Tanpa pengaman, pengiriman ulang menyebabkan pembayaran ganda, data terlambat dapat dihitung dengan versi aturan yang keliru, dan pembulatan integer pada nilai kecil dapat meninggalkan sisa yang tidak tercatat. Literatur yang ada lebih banyak membahas prinsip desain [2], registrasi dan konflik klaim hak [4], atau pembayaran di jaringan publik [5], [6]. Masalah yang diangkat adalah: data pemutaran dapat terkirim berulang atau terlambat, sedangkan pembagian royalti harus konsisten dengan versi aturan bagi hasil dan tidak boleh dibayar dua kali.

Penelitian ini menjawab dua pertanyaan. RQ1: apakah *batch ID* dan versi aturan menghasilkan pembagian yang tepat tanpa pembayaran ganda? RQ2: bagaimana *batching* memengaruhi latensi dan *overhead* settlement?

Kontribusi penelitian ini adalah: (1) rancangan *chaincode* Hyperledger Fabric yang idempoten melalui pemeriksaan *batch ID* dan kunci pemakaian, dengan versi aturan yang ditentukan dari periode pemutaran; (2) aturan bagi hasil dalam *basis points* berjumlah 10.000 dengan kebijakan residu pembulatan yang tersimpan dan dapat diaudit; (3) oracle yang memverifikasi tanda tangan DSP dan menangani kegagalan API, sehingga pengiriman *at-least-once* tetap berdampak tepat satu kali pada saldo; dan (4) evaluasi terhadap 100 batch sintetis dengan pembanding perhitungan integer independen dan kontrak tanpa deduplikasi, serta pengukuran pengaruh ukuran batch pada platform tanpa biaya gas.

---

## Related Works

### A. Kajian Desain dan Adopsi

Ciriello dkk. [2] merumuskan prinsip desain DRM terdesentralisasi: metadata pada buku besar bersama, validasi metadata melalui konsensus pada blockchain *permissioned*, dan pembayaran royalti otomatis melalui *smart contract*. Prinsip ini dievaluasi secara konseptual oleh pakar dan belum diimplementasikan; penulisnya menyebut perancangan *smart contract* royalti sebagai agenda riset tersendiri. Arenal dkk. [1] memetakan proyek blockchain LMK periode 2017–2022 dan menyurvei sepuluh eksekutif LMK. Sebagian besar proyek masih berupa riset atau pilot, dan responden menilai tata kelola serta kualitas data sebagai hambatan utama. Temuan ini membatasi klaim kami: sistem menjaga ketepatan perhitungan atas data yang masuk, bukan kebenaran data itu sendiri.

### B. Sistem Hak Musik

Kapsoulis dkk. [4] membangun aplikasi *end-to-end* di Quorum (IBFT) pada jaringan Alastria untuk mendeteksi konflik klaim hak. Pemrosesan 10.000 klaim memerlukan sekitar 10 jam (±3,7 detik per klaim), dan interaksi dengan sumber data eksternal masih menjadi rencana lanjutan. Xiao dkk. [7] memadukan Fabric dan *edge computing* untuk penyimpanan bukti hak cipta berbasis sidik audio. Keduanya menangani registrasi hak, bukan pembayaran berbasis pemakaian.

### C. Pembayaran Royalti Otomatis

BMCProtector [5] memakai Ethereum untuk pengelolaan hak cipta dan pembayaran royalti otomatis, disertai enkripsi, *watermarking*, dan mekanisme *versioning* untuk mengoreksi data kontrak. Halgamuge dan Guruge [6] memanfaatkan *smart contract* di blockchain publik untuk skema imbalan yang menekan unduhan ilegal. Karya terdekat dari sisi komponen adalah Cherdakov dkk. [8]: kontrak di Polygon mengambil jumlah pemutaran melalui Chainlink dan mendukung perubahan persentase, tetapi evaluasinya berfokus pada konsumsi gas. DeRo [9] mengusulkan blockchain *permissioned* PBFT dengan verifikasi multi-sumber dan *batch processing*, tetapi masih berupa arsitektur konseptual. Choi dkk. [10] membuat prototipe Fabric yang membuktikan konsistensi penerapan aturan settlement secara privat dengan *zero-knowledge proof*; data sintetisnya secara eksplisit belum mencakup anomali seperti pemutaran duplikat.

### D. Oracle dan Konkurensi Fabric

Literatur oracle menegaskan bahwa kontrak bergantung pada oracle untuk data eksternal, dan oracle dapat memberikan data yang keliru atau berbahaya [11], [12]; dampak masalah ini mengecil jika sistemnya lebih tepercaya [13]. Pada sisi platform, Thakkar dkk. [14] dan Chacko dkk. [15] menunjukkan pengaruh ukuran blok, kebijakan *endorsement*, dan konflik MVCC terhadap kinerja serta kegagalan transaksi Fabric. Kami memakai temuan ini untuk merancang antrean serial dan mengukur ukuran batch pada beban settlement.

### E. Posisi Penelitian Ini

Tabel I merangkum perbandingan. Sejauh penelusuran kami, belum ada karya yang menggabungkan deduplikasi batch, pemilihan versi aturan berdasarkan periode pemutaran, dan kebijakan residu yang tersimpan, lalu mengujinya terhadap perhitungan independen pada platform *permissioned*.

**Tabel I. Perbandingan dengan karya terkait**

| Karya | Platform | Fokus | Data pemakaian | Replay dan data terlambat | Versi aturan dan residu | Evaluasi |
|---|---|---|---|---|---|---|
| Kapsoulis dkk. [4] | Quorum, IBFT | Konflik klaim hak | Tanpa oracle | Tidak dibahas | Deteksi *max split*, tanpa residu | 100–10.000 klaim |
| Cherdakov dkk. [8] | Polygon | Distribusi royalti | Chainlink | Tidak dibahas | Persentase dapat diubah, tanpa versi per periode | Konsumsi gas |
| Shah dkk. (DeRo) [9] | *Permissioned*, PBFT | Alokasi royalti | Laporan platform, multi-sumber | Tidak dibahas | Tidak dibahas | Analisis kualitatif |
| Choi dkk. [10] | Fabric, ZKP | Verifikasi settlement privat | Log dalam *Merkle tree* | Duplikat belum diuji | Konsistensi aturan dibuktikan | Waktu verifikasi, ukuran bukti |
| Karya ini | Fabric 2.5, Raft | Ketepatan settlement | Oracle, batch bertanda tangan DSP | Batch ID dan kunci pemakaian, versi per periode | Total 10.000 bps, versi *append-only*, residu tersimpan | 100 batch dengan dua pembanding, ukuran batch |

---

## Methodology / System Design

### A. Model Sistem dan Asumsi

Sistem dioperasikan konsorsium empat organisasi: distributor, *record label*, *publisher*, dan LMK. Kreator (artis dan komposer) menjadi klien di bawah salah satu organisasi. DSP berada di luar jaringan dan diwakili *mock* API agar pengiriman ulang dan kegagalan dapat dikendalikan. Laporan DSP diperlakukan sebagai sumber otoritatif, sedangkan saluran pengirimannya dianggap tidak andal: batch dapat berulang, terlambat, atau gagal, dan layanan oracle dapat gagal atau disusupi. DSP yang sejak awal melaporkan angka keliru berada di luar cakupan. Nominal memakai saldo simulasi, bukan uang nyata.

### B. Arsitektur Sistem

Gambar 1 menunjukkan komponen sistem. Hyperledger Fabric 2.5 dipilih karena identitas anggota dikelola *Membership Service Provider* (MSP) dan *Certificate Authority* (CA), transaksi mengikuti pola *execute-order-validate* [16], dan tidak ada biaya gas per transaksi. Setiap organisasi mengoperasikan satu *peer* dengan CouchDB serta satu CA. *Ordering service* memakai tiga node Raft. Seluruh data settlement berada dalam satu kanal agar dapat diaudit semua anggota. Kebijakan *endorsement* MAJORITY mewajibkan tiga dari empat organisasi mengeksekusi *chaincode* dengan hasil identik sebelum transaksi diurutkan, sehingga satu organisasi tidak dapat mengubah hasil perhitungan sendiri.

![Gambar 1. Arsitektur sistem](diagrams/fig1-arsitektur.png)

**Gambar 1. Arsitektur sistem.**

### C. Frontend dan Integrasi Wallet

Web DApp (React) menyediakan alur per peran: registrasi, pembuatan karya, pengajuan dan persetujuan aturan, serta dasbor saldo, riwayat batch, dan jejak audit. *Peer* berkomunikasi lewat gRPC yang tidak dapat diakses langsung dari browser, sehingga Gateway API menjembatani keduanya. Karena MetaMask khusus Ethereum, wallet pada sistem ini berupa identitas X.509. Pasangan kunci P-256 dibuat di browser, *certificate signing request* dikirim ke Fabric CA, dan kunci privat tidak pernah meninggalkan browser. Gateway API memakai alur *offline signing*: ia menyusun proposal, transaksi, dan permintaan status, sedangkan wallet menandatangani *digest*-nya dengan ECDSA *low-S* yang disyaratkan verifikasi Fabric. Frontend menampilkan status setiap tahap (*endorse*, *order*, *commit*) beserta kode validasinya, dan menerima event *chaincode* melalui *Server-Sent Events*.

### D. Smart Contract

*Chaincode* Go `royalty-cc` menyimpan aset pada Tabel II dan menyediakan *method* pada Tabel III. Aturan bagi hasil bersifat *append-only*: perubahan berarti menambah versi baru dengan `effectiveFrom`, dan versi aktif hanya setelah disetujui seluruh penerima. Versi baru tidak dapat berlaku surut karena `effectiveFrom` harus lebih besar dari periode terbesar yang sudah diselesaikan. Dengan demikian, batch terlambat selalu dihitung dengan versi yang berlaku pada periode pemutarannya, bukan versi yang aktif saat batch tiba.

**Tabel II. Aset pada world state**

| Aset | Field utama | Fungsi |
|---|---|---|
| Participant | `accountId`, `mspId`, `role` | Mengikat identitas X.509 ke akun |
| Dsp, Pool | `publicKey`, `ratePerPlay`, `maxPlaysPerLine`, `remaining` | Sumber data dan saldo simulasi |
| Work | `workId`, `latestVersion`, `maxSettledPeriod` | Karya musik |
| SplitRule | `version`, `effectiveFrom`, `shares[]`, `residualPolicy`, `status` | Aturan bagi hasil per versi |
| Accrual | `cumGross`, `paid[]` | Akumulasi per versi untuk residu |
| Batch | `batchId`, `contentHash`, `credits[]`, `txId` | Bukti settlement, deduplikasi batch |
| Usage | `workId`, `dspId`, `period`, `playCount`, `ruleVersion` | Deduplikasi baris, versi yang dipakai |
| Balance | `amount` | Saldo; mutasi lewat `GetHistoryForKey` |

**Tabel III. Method utama chaincode**

| Method | Pemanggil | Event |
|---|---|---|
| `RegisterParticipant` | Identitas beratribut peran | `ParticipantRegistered` |
| `RegisterDsp`, `FundPool` | ADMIN | `DspRegistered`, `PoolFunded` |
| `CreateWork` | Label, Publisher, Distributor | `WorkCreated` |
| `ProposeSplitRule` | Pendaftar karya | `SplitRuleProposed` |
| `ApproveSplitRule` | Penerima pada aturan | `SplitRuleApproved`, `SplitRuleActivated` |
| `SubmitBatch` | ORACLE | `BatchSettled` |
| `GetBalance`, `GetBalanceHistory`, `GetBatch`, `ResolveRule` | Anggota konsorsium | - |

`SubmitBatch(payload, signature)` berjalan atomik dengan langkah: (1) memeriksa peran ORACLE; (2) memvalidasi skema dan memverifikasi tanda tangan DSP atas *byte* payload; (3) menolak jika `batchId` sudah ada; (4) untuk tiap baris, menolak jika kunci (`workId`, `dspId`, `period`) sudah ada atau `playCount` di luar batas; (5) memilih versi aturan dari `period`; (6) menghitung bruto G = `playCount` × `ratePerPlay` dengan pemeriksaan *overflow* dan membaginya sesuai kebijakan residu; (7) mendebit *pool* DSP, mengkredit saldo, mencatat batch beserta versi yang dipakai, dan memancarkan event `BatchSettled`. Kunci pemakaian pada langkah (4) menutup celah yang tidak terdeteksi `batchId`, yaitu data yang sama dikirim ulang dengan ID baru.

Tiga perilaku Fabric memengaruhi rancangan ini. Pertama, Fabric tidak mendukung *read-your-writes* [17], sehingga kredit setiap baris diakumulasi di memori sebelum ditulis; jika tidak, kredit kedua untuk akun yang sama menimpa yang pertama. Kedua, kunci batch dan pemakaian masuk *read set*, sehingga dari dua pengiriman bersamaan yang sama-sama lolos simulasi hanya satu yang valid saat validasi MVCC [17]. Ketiga, kunci saldo dan *pool* sering diakses bersamaan dan rawan konflik MVCC [15], [18], sehingga oracle mengirim batch secara serial dan menunggu status *commit*. Penolakan terjadi saat simulasi, sehingga tidak tercatat di *ledger*; oracle mencatatnya pada log operasional. Tinjauan keamanan mengikuti OWASP Smart Contract Top 10 [19].

### E. Aturan Pembagian dan Residu

Setiap aturan berisi n penerima dengan bobot bᵢ dalam *basis points*, dengan Σbᵢ = 10.000. Seluruh perhitungan memakai integer. Kebijakan `DESIGNATED_ACCOUNT` membagi per baris menjadi pᵢ = ⌊G·bᵢ/10.000⌋ dan memberikan residu G − Σpᵢ kepada akun yang ditunjuk. Kebijakan bawaan `CARRY_FORWARD` menghitung dari akumulasi bruto C per versi aturan: hak kumulatif setiap penerima adalah Pᵢ = ⌊C·bᵢ/10.000⌋, dan pembayaran batch adalah selisih Pᵢ dengan yang sudah dibayar. Residu D = C − ΣPᵢ selalu berada pada rentang 0 ≤ D ≤ n − 1 dan terbawa ke batch berikutnya, deviasi tiap penerima terhadap bagian idealnya kurang dari satu unit, dan hasil akhirnya tidak bergantung pada urutan kedatangan batch. Perbedaannya nyata pada nilai kecil: untuk 1.000 baris G = 1 dengan bobot 3.334/3.333/3.333, `DESIGNATED_ACCOUNT` memberikan seluruh 1.000 unit kepada akun yang ditunjuk, sedangkan `CARRY_FORWARD` memberikan 333/333/333 dengan residu 1.

### F. Oracle dan Integrasi Off-chain

Oracle (Node.js) melakukan *polling* berkala ke `GET /v1/batches?after={cursor}&limit={n}` dan menerima struktur JSON berikut. Tanda tangan Ed25519 [20] mencakup *string* `payload` apa adanya, sehingga tidak perlu kanonikalisasi JSON antara TypeScript dan Go.

```text
{ "items": [{
    "batchId": "DSP01-2026110509-0007",
    "payload": "<JSON batch sebagai string>",
    "signature": "<Ed25519, base64>" }],
  "nextCursor": "00000008" }

// isi payload
{ "schema": "royalty.playback.v1",
  "batchId": "DSP01-2026110509-0007",
  "dspId": "DSP01",
  "periodFrom": "2026110509",
  "periodTo": "2026110509",
  "lines": [{ "workId": "IDA012600001",
              "period": "2026110509",
              "playCount": 1284 }] }
```

Oracle memvalidasi skema dan tanda tangan, menyimpan batch ke antrean persisten (SQLite), lalu memanggil `SubmitBatch`. Kegagalan API ditangani dengan *retry* ber-*exponential backoff*, *circuit breaker*, dan URL cadangan; selama API gagal tidak ada transaksi yang dikirim dan kursor tidak maju. Batch dapat terkirim lebih dari sekali, misalnya setelah oracle *crash* atau saat status *commit* tidak diketahui, tetapi *chaincode* memastikan efeknya pada saldo tetap satu kali (Gambar 2). `ERR_DUPLICATE_BATCH` dicatat sebagai selesai, sedangkan penolakan lain masuk karantina untuk ditinjau.

![Gambar 2. Alur settlement](diagrams/fig2-settlement.png)

**Gambar 2. Alur settlement: pengiriman *at-least-once* dengan *chaincode* idempoten.**

Risiko manipulasi oracle [21] ditangani berlapis. Oracle yang disusupi tidak dapat mengubah angka karena *chaincode* memverifikasi tanda tangan DSP dan peran ORACLE hanya sah bila berasal dari MSP yang ditetapkan. Nilai keliru akibat kegagalan infrastruktur dibatasi `maxPlaysPerLine`. Median multi-oracle yang lazim pada *price feed* [21] tidak diterapkan karena DSP adalah satu-satunya sumber data, sehingga oracle tambahan hanya mencerminkan bacaan yang sama. Validasi silang dengan sumber pemantauan independen menjadi pekerjaan lanjutan.

### G. Rancangan Evaluasi

RQ1 diuji dengan 5 karya (tiga karya dengan 3 penerima dan dua karya dengan 6 penerima) dan 100 batch sintetis ber-*seed*, termasuk nilai kecil yang memicu pembulatan. Skenarionya adalah pengiriman normal, pengiriman ulang (ID sama, ID baru dengan isi sama, dan bersamaan), aturan salah, perubahan versi dengan batch terlambat, serta sepuluh kasus batas. Pembandingnya adalah perhitungan integer independen (Python) dan varian *chaincode* tanpa deduplikasi. Metriknya adalah kecocokan saldo per penerima, *overpayment*, tingkat penerimaan replay, dan konservasi nilai (Σ kredit + residu = Σ G).

RQ2 diuji dengan 240 baris (5 karya × 48 periode per jam) yang diselesaikan dengan ukuran batch L ∈ {1, 5, 20, 60, 120, 240} dan BatchTimeout ∈ {2 s, 500 ms}, masing-masing lima kali. Karena Fabric tidak memiliki gas, *overhead* didefinisikan sebagai jumlah transaksi, pertumbuhan *ledger*, dan jumlah penulisan *key-value* per baris. Latensi mencakup waktu tunggu pengumpulan batch dan latensi *commit*. Pada laju 5 baris per jam, L = 240 berarti baris pertama menunggu sekitar 48 jam sebelum batch penuh, sehingga melanggar kebutuhan distribusi maksimal satu hari.

---

## References

[1] A. Arenal, C. Armuña, S. Ramos, C. Feijoo, and J. M. Aguado, "Digital transformation, blockchain, and the music industry: A review from the perspective of performers' collective management organizations," *Telecommun. Policy*, vol. 48, no. 8, Art. no. 102817, Sep. 2024, doi: 10.1016/j.telpol.2024.102817.

[2] R. F. Ciriello, A. C. G. Torbensen, M. R. P. Hansen, and C. Müller-Bloch, "Blockchain-based digital rights management systems: Design principles for the music industry," *Electron. Markets*, vol. 33, no. 1, Art. no. 5, 2023, doi: 10.1007/s12525-023-00628-5.

[3] A. T. Marseda, E. Rosidah, and A. Lany, "Blockchain-based data bank for music royalty protection in Indonesia," *Res. Horizon*, vol. 5, no. 3, pp. 921–932, Jun. 2025, doi: 10.54518/rh.5.3.2025.660.

[4] N. Kapsoulis *et al.*, "Consortium blockchain smart contracts for musical rights governance in a collective management organizations (CMOs) use case," *Future Internet*, vol. 12, no. 8, Art. no. 134, Aug. 2020, doi: 10.3390/fi12080134.

[5] S. Zhao and D. O'Mahony, "BMCProtector: A blockchain and smart contract based application for music copyright protection," in *Proc. Int. Conf. Blockchain Technol. Appl. (ICBTA)*, Xi'an, China, Dec. 2018, pp. 1–5, doi: 10.1145/3301403.3301404.

[6] M. N. Halgamuge and D. Guruge, "Fair rewarding mechanism in music industry using smart contracts on public-permissionless blockchain," *Multimedia Tools Appl.*, vol. 81, no. 2, pp. 1523–1544, Jan. 2022, doi: 10.1007/s11042-021-11078-6.

[7] J. Xiao *et al.*, "MBE: A music copyright depository framework incorporating blockchain and edge computing," *Comput. Syst. Sci. Eng.*, vol. 47, no. 3, pp. 2815–2834, 2023, doi: 10.32604/csse.2023.039716.

[8] M. Cherdakov, A. Kudashkin, Y. Madhwal, and Y. Yanovich, "Web3 based digital rights management in the music industry," in *Proc. 6th Int. Conf. Blockchain Technol. Appl. (ICBTA)*, Xi'an, China, Dec. 2023, pp. 24–29, doi: 10.1145/3651655.3651667.

[9] S. Shah, A. Garala, and N. Gupta, "DeRo: Can blockchain build trust in the creator economy's royalty systems?," *Int. J. Eng. Comput. Sci.*, vol. 15, no. 4, pp. 28388–28395, Apr. 2026, doi: 10.18535/ijecs/v15i03.5463.

[10] C.-J. Choi, S.-I. Jang, I.-H. Jo, and D.-M. Shin, "A privacy-preserving integrity verification system for music royalty settlements using a zero-knowledge secret sharing scheme," *J. Softw. Forensics*, vol. 22, no. 3, pp. 61–74, Sep. 2026, doi: 10.29056/jsf.2026.09.06.

[11] H. Al-Breiki, M. H. U. Rehman, K. Salah, and D. Svetinovic, "Trustworthy blockchain oracles: Review, comparison, and open research challenges," *IEEE Access*, vol. 8, pp. 85675–85685, 2020, doi: 10.1109/ACCESS.2020.2992698.

[12] J. Heiss, J. Eberhardt, and S. Tai, "From oracles to trustworthy data on-chaining systems," in *Proc. IEEE Int. Conf. Blockchain (Blockchain)*, Atlanta, GA, USA, Jul. 2019, pp. 496–503, doi: 10.1109/Blockchain.2019.00075.

[13] G. Caldarelli, "Understanding the blockchain oracle problem: A call for action," *Information*, vol. 11, no. 11, Art. no. 509, Oct. 2020, doi: 10.3390/info11110509.

[14] P. Thakkar, S. Nathan, and B. Viswanathan, "Performance benchmarking and optimizing Hyperledger Fabric blockchain platform," in *Proc. IEEE 26th Int. Symp. Model., Anal., Simul. Comput. Telecommun. Syst. (MASCOTS)*, Milwaukee, WI, USA, Sep. 2018, pp. 264–276, doi: 10.1109/MASCOTS.2018.00034.

[15] J. A. Chacko, R. Mayer, and H.-A. Jacobsen, "Why do my blockchain transactions fail? A study of Hyperledger Fabric," in *Proc. Int. Conf. Manage. Data (SIGMOD)*, Jun. 2021, pp. 221–234, doi: 10.1145/3448016.3452823.

[16] E. Androulaki *et al.*, "Hyperledger Fabric: A distributed operating system for permissioned blockchains," in *Proc. 13th EuroSys Conf.*, Porto, Portugal, Apr. 2018, pp. 1–15, doi: 10.1145/3190508.3190538.

[17] Hyperledger Fabric, "Read-write set semantics," *Hyperledger Fabric Documentation*, release 2.5. Accessed: Nov. 5, 2026. [Online]. Available: https://hyperledger-fabric.readthedocs.io/en/release-2.5/readwrite.html

[18] A. Sharma, F. M. Schuhknecht, D. Agrawal, and J. Dittrich, "Blurring the lines between blockchains and database systems: The case of Hyperledger Fabric," in *Proc. Int. Conf. Manage. Data (SIGMOD)*, Amsterdam, The Netherlands, Jun. 2019, pp. 105–122, doi: 10.1145/3299869.3319883.

[19] OWASP Foundation, "OWASP Smart Contract Top 10: 2026." Accessed: Nov. 5, 2026. [Online]. Available: https://scs.owasp.org/sctop10/

[20] S. Josefsson and I. Liusvaara, "Edwards-curve digital signature algorithm (EdDSA)," RFC 8032, Jan. 2017, doi: 10.17487/RFC8032.

[21] "Oracle manipulation," *Smart Contract Security Field Guide*. Accessed: Nov. 5, 2026. [Online]. Available: https://scsfg.io/hackers/oracle-manipulation/

---

## Catatan untuk tim (jangan disalin ke paper)

- **Status klaim.** Semua pernyataan tentang sistem adalah rancangan. Saat implementasi selesai (timeline W7 sampai W11), Methodology harus disesuaikan dengan yang benar-benar dibangun, dan kontribusi nomor 4 serta baris "Karya ini" pada Tabel I diperbarui dengan hasil nyata.
- **RQ dan problem statement** memakai usulan Pak Hari yang di Excel masih berstatus "bisa berubah". Jika berubah, Introduction dan subbagian G ikut berubah.
- **Referensi.** 17 dari 21 referensi adalah akademik, di atas syarat minimal 5. Metadata setiap entri sudah dicek ke Crossref atau OpenAlex, kecuali [17], [19], dan [21] yang merupakan laman web.
- **Yang sudah dan belum dibaca penuh.** Saya membaca [1], [2], [4], dan [8] hampir utuh, serta bagian relevan [3], [9], [10], dan [15]. Referensi [5], [6], [7], [11], [12], [13], [14], [16], dan [18] baru dibaca sampai abstrak atau potongannya. [6] hanya dari potongan abstrak karena *paywall*, jadi baca teks penuhnya sebelum final, setidaknya untuk memastikan kalimat tentang [5] dan [6].
- **Mutu sumber.** [3], [9], dan [10] terbit di jurnal yang kurang dikenal, tetapi paling dekat dengan topik atau konteks Indonesia. Angka dari [3] sengaja tidak dikutip karena bersumber sekunder.
- **Gambar** ada di `artifacts/diagrams/` dalam PNG dan SVG yang bisa diedit, dan dirancang untuk lebar satu kolom IEEE (3,5 inci), dengan tinggi sekitar 3,0 dan 3,5 inci. Teks gambar sekitar 6 pt pada ukuran itu, jadi perbesar ke lebar dua kolom jika dianggap terlalu kecil.
- **Batas halaman.** Perkiraan untuk bagian ini sekitar 3 dari 6 halaman, menyisakan sekitar 3 halaman untuk Abstract, Implementation and Evaluation, Discussion, dan Conclusion. Angka ini perlu dicek setelah masuk template IEEE. Jika kelebihan, kandidat pemotongan pertama adalah Tabel III, karena Excel sudah memuat rincian yang sama.
