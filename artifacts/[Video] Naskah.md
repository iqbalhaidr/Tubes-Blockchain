# [Video] Naskah Presentasi dan Demo

Perkiraan durasi 15 menit, dihitung dari jumlah kata dengan kecepatan bicara santai ditambah waktu transaksi di demo. Batas spesifikasi 25 menit, jadi tidak perlu terburu-buru. Pembagian pembicara mengikuti komponen yang dikerjakan: **Julius** (frontend), **Iqbal** (backend pemutaran), **Luqman** (oracle dan blockchain). Kalimat boleh diganti dengan gaya bicara sendiri, asal angka dan istilahnya tetap. Teks dalam kurung siku adalah arahan layar dan tidak dibacakan.

| Bagian | Waktu | Durasi | Pembicara |
|---|---|---|---|
| 1. Pembuka | 00:00 | 0:35 | Bergantian |
| 2. Masalah dan Riset | 00:35 | 1:20 | Julius |
| 3. Use Case dan Pertanyaan Penelitian | 01:55 | 0:45 | Julius |
| 4. Desain Sistem | 02:40 | 2:05 | Luqman, Iqbal |
| 5. Keputusan Penting | 04:45 | 1:30 | Luqman, Iqbal |
| 6. Demo | 06:15 | 6:15 | Semua |
| 7. Evaluasi | 12:30 | 1:50 | Iqbal |
| 8. Kesimpulan | 14:20 | 0:40 | Bergantian |

---

## Persiapan Sebelum Rekaman

- [ ] Mulai dari jaringan kosong (User Guide bagian 7), lalu jalankan Besu, backend, oracle, dan frontend.
- [ ] Setel `POLL_INTERVAL_MS=2000` di `oracle/.env`.
- [ ] Buat tiga profil browser bermetaMask: Admin (indeks 0), Label (indeks 4), Artis (indeks 2). Dengan begitu tidak perlu berganti akun saat merekam.
- [ ] Di setiap profil, hubungkan MetaMask dan tutup iklan atau pop-up-nya sebelum merekam. Untuk profil Admin, putuskan lagi agar proses menghubungkan terlihat di video.
- [ ] Siapkan jendela keempat tanpa wallet untuk pendengar. Pakai Google Chrome, dan pastikan suara lagu langsung terdengar.
- [ ] Atur terminal agar log backend dan log oracle terlihat berdampingan, dengan huruf besar.
- [ ] Salin alamat artis, label, dan `signer` ke catatan agar tinggal ditempel.
- [ ] **Jangan mulai demo pada menit ke-55 sampai ke-59.** Jika jam berganti di tengah demo, batch terbit otomatis sebelum perintah manual dijalankan.
- [ ] Gladi resik sekali sampai selesai, lalu ulangi dari jaringan kosong untuk rekaman. `backend:publish` hanya bisa sekali per karya per jam.
- [ ] Jangan tampilkan isi berkas `.env` atau kunci privat di layar.

---

## 1. Pembuka (00:00–00:35)

[Slide judul: judul proyek, nama, NIM, Kelompok 5]

**Julius:** Halo, kami Kelompok 5 IF4035 Blockchain. Saya Julius Arthur, saya mengerjakan frontend.

**Iqbal:** Saya Muhammad Iqbal Haidar, saya mengerjakan backend pemutaran.

**Luqman:** Saya Muhammad Luqman Hakim, saya mengerjakan oracle dan integrasi blockchain.

**Julius:** Kami membangun sistem distribusi royalti musik di jaringan privat Ethereum. Saat sebuah lagu diputar, royaltinya dihitung oleh smart contract dan dibagikan ke semua pihak yang berhak, sesuai aturan yang sudah mereka setujui.

## 2. Masalah dan Riset (00:35–01:55)

[Slide: rantai DSP → distributor → label/publisher/LMK → artis, dengan ikon basis data terpisah di setiap pihak]

**Julius:** Saat kita memutar lagu di layanan streaming, uangnya tidak langsung sampai ke artis. Layanan streaming, yang kami sebut DSP, mengumpulkan data pemutaran, lalu mengirim laporan dan dana ke distributor, label, publisher, dan lembaga manajemen kolektif. Setiap pihak mencocokkan laporan itu dengan basis data dan kontraknya sendiri.

Akibatnya ada tiga. Pembayaran tertunda, sebagian royalti salah alokasi, dan artis sulit memeriksa perhitungannya. Ciriello dan rekan memperkirakan royalti yang tidak teralokasi lebih dari satu miliar dolar per tahun.

[Slide: tabel singkat karya terkait: Ciriello, Arenal, Kapsoulis, Cherdakov]

Kami lalu mempelajari penelitian yang sudah ada. Ciriello dan rekan merumuskan prinsip desain, tetapi belum membangun kontraknya. Kapsoulis dan rekan membangun sistem di jaringan konsorsium, tetapi untuk konflik klaim hak, bukan pembayaran. Cherdakov dan rekan sudah mengambil jumlah pemutaran lewat oracle, tetapi tidak membahas data yang terkirim berulang atau terlambat.

[Slide: dua contoh. "Batch terkirim dua kali → dibayar dua kali" dan "Laporan terlambat → memakai aturan yang salah"]

Di situlah celahnya. Data pemutaran datang dari luar blockchain, lewat jaringan yang bisa gagal. Kalau laporan dikirim ulang, royalti bisa dibayar dua kali. Kalau laporan terlambat dan aturannya sudah berubah, pembagiannya bisa memakai aturan yang salah. Inilah problem statement kami.

## 3. Use Case dan Pertanyaan Penelitian (01:55–02:40)

[Slide: kenapa blockchain: buku besar bersama, aturan dijalankan bersama, jejak audit]

**Julius:** Kenapa blockchain? Karena para pihak ini saling berkepentingan dan tidak ada satu pihak yang disepakati untuk memegang datanya. Di blockchain, perhitungan dijalankan dan diperiksa bersama, dan riwayatnya tidak bisa diubah sepihak. Kami memilih jaringan privat karena anggotanya sudah dikenal dan data komersialnya tidak perlu dibuka ke publik.

[Slide: RQ1 dan RQ2]

Ada dua pertanyaan yang kami jawab. Pertama, apakah batch ID dan versi aturan menghasilkan pembagian yang tepat tanpa pembayaran ganda? Kedua, bagaimana penggabungan data, atau batching, memengaruhi latensi dan biaya komputasinya?

Selanjutnya Luqman akan menjelaskan desainnya.

## 4. Desain Sistem (02:40–04:45)

[Slide: Gambar 1, arsitektur sistem]

**Luqman:** Ini arsitektur sistem kami. Di bawah ada jaringan Hyperledger Besu dengan empat validator, masing-masing milik distributor, label, publisher, dan LMK. Konsensusnya QBFT, jadi setiap blok langsung final setelah disetujui tiga dari empat validator. Satu organisasi yang mati tidak menghentikan jaringan, dan satu organisasi tidak bisa mengubah hasil sendirian.

Di atasnya ada tiga komponen: web DApp yang terhubung ke MetaMask, backend pemutaran yang berperan sebagai DSP, dan oracle.

[Slide: tabel method utama kontrak, sorot `submitBatch`]

Smart contract kami, RoyaltyDistribution, menangani pendaftaran karya, aturan bagi hasil, dan settlement. Fungsi utamanya adalah submitBatch. Fungsi ini memeriksa peran pengirim, tanda tangan DSP, apakah batch pernah diproses, lalu memilih aturan yang berlaku pada jam pemutaran. Setelah itu saldo dikreditkan dan event diterbitkan. Kalau satu pemeriksaan gagal, seluruh transaksi dibatalkan.

[Slide: alur pemutaran: Putar → sesi bertoken → 10 detik → rekap per jam → batch bertanda tangan]

**Iqbal:** Data pemutarannya berasal dari backend. Saat pendengar menekan Putar, backend membuat sesi dengan token. Audio dikirim sesuai laju putar, dan pemutaran baru dihitung setelah sepuluh detik. Satu sesi dihitung paling banyak satu kali. Jadi browser tidak bisa mengirim angka pemutaran sendiri, karena yang menghitung adalah server.

Pemutaran lalu direkap per karya dan per jam, kemudian ditandatangani dengan standar EIP-712. Tanda tangan ini mencakup seluruh isi batch, ID jaringan, dan alamat kontrak.

[Slide: Gambar 2, alur settlement]

**Luqman:** Oracle menarik batch itu lewat API, memeriksa format dan tanda tangannya, menyimpannya ke antrean, lalu mengirimkannya ke kontrak. Kalau API gagal, oracle mencoba ulang dengan jeda yang makin panjang, dan bisa beralih ke alamat cadangan.

Yang penting, oracle tidak perlu dipercaya untuk kebenaran data. Kalau oracle diretas dan mengubah satu angka saja, tanda tangan DSP menjadi tidak cocok dan kontrak menolaknya. Ini cara kami menangani risiko oracle manipulation.

## 5. Keputusan Penting (04:45–06:15)

[Slide: "Empat keputusan desain"]

**Luqman:** Ada empat keputusan yang paling memengaruhi sistem ini.

Pertama, platform. Rancangan awal kami memakai Hyperledger Fabric, lalu kami pindah ke private Ethereum. Alasannya, ekosistem Solidity, OpenZeppelin, dan MetaMask lebih cocok dengan kebutuhan wallet, dan gas memberi ukuran biaya komputasi yang pasti.

Kedua, deduplikasi dua tingkat. Batch ID saja tidak cukup, karena data yang sama bisa dikirim lagi dengan ID baru. Jadi kontrak juga mencatat kombinasi karya, DSP, dan jam.

Ketiga, versi aturan dipilih dari jam pemutaran, bukan dari waktu laporan tiba. Aturan baru tidak bisa berlaku surut dan harus disetujui semua penerima.

**Iqbal:** Keempat, sisa pembulatan. Kontrak hanya mengenal bilangan bulat. Kalau satu unit dibagi tiga orang, masing-masing mendapat nol, dan satu unit itu tidak boleh hilang. Kontrak kami membawanya ke pembagian berikutnya, sehingga selisih setiap penerima kurang dari satu unit untuk setiap versi aturan.

Satu keputusan lagi di backend: satu batch berisi satu karya untuk satu jam. Kontrak menolak seluruh batch kalau satu barisnya bermasalah. Dengan cara ini, karya yang aturannya belum aktif tidak menggagalkan karya lain. Biayanya, gas per baris lebih tinggi, dan itu akan terlihat di bagian evaluasi.

Sekarang kita lihat sistemnya berjalan.

## 6. Demo (06:15–12:30)

### 6a. Jaringan dan pendaftaran (06:15–08:15)

[Terminal: `docker compose -f .besu/compose.yml ps`, empat validator *healthy*]

**Luqman:** Ini empat validator Besu kami yang sedang berjalan. Di sebelahnya ada log backend dan log oracle.

[Browser Admin, halaman Admin. Klik Hubungkan MetaMask, klik Connect, lalu Confirm saat MetaMask menawarkan jaringan Besu]

**Julius:** Saya masuk sebagai admin. Aplikasi langsung meminta MetaMask menambahkan jaringan Besu kami, jadi saya setujui.

[Daftarkan partisipan artis, setujui di MetaMask. Tunjukkan status simulasi → menunggu MetaMask → menunggu blok → berhasil. Ulangi untuk label]

Saya daftarkan artis. Setiap transaksi disimulasikan dulu, ditandatangani di MetaMask, lalu menunggu blok. Ini hash transaksi dan nomor bloknya. Label saya daftarkan dengan cara yang sama.

[Daftarkan DSP01 dengan alamat signer dan tarif 100, lalu isi pool 1.000.000. Percepat bagian mengetik saat penyuntingan]

Lalu saya daftarkan DSP beserta alamat penanda tangannya, tarif seratus unit per pemutaran, dan saya isi saldo pool-nya.

### 6b. Karya dan aturan bagi hasil (08:15–09:45)

[Browser Label, halaman Karya. Pilih IDA012600001 dari katalog, kirim]

**Julius:** Sekarang saya sebagai label. Saya daftarkan lagu "Senja di Ganesha" langsung dari katalog.

[Halaman Bagi Hasil. Artis 60, label 40. Ajukan, lalu klik Setujui aturan]

Saya ajukan aturan enam puluh persen untuk artis dan empat puluh persen untuk label. Label juga penerima, jadi saya setujui. Statusnya satu dari dua persetujuan, artinya belum aktif.

[Browser Artis, halaman Bagi Hasil, klik Setujui aturan]

Sekarang dari sisi artis. Artis memeriksa persentasenya dan menyetujui. Aturannya aktif.

### 6c. Pemutaran dan settlement (09:45–11:15)

[Jendela tanpa wallet, halaman Katalog. Klik Putar pada Senja di Ganesha. Biarkan suara lagu terdengar beberapa detik]

**Iqbal:** Saya sebagai pendengar. Tidak perlu login atau wallet. Saya putar lagunya.

[Tunjuk log backend. Tunggu baris `play_recorded`]

Setelah sepuluh detik, backend mencatat satu pemutaran. Ini log-nya, play recorded.

[Terminal: `npm run backend:publish -- IDA012600001`]

Normalnya batch terbit saat jam berganti. Untuk demo, saya terbitkan sekarang.

[Tunjuk log oracle: `batch_ingested`, `transaction_sent`, `batch_result` dengan `SETTLED`]

**Luqman:** Oracle langsung mengambil batch itu, memeriksa tanda tangannya, lalu mengirim transaksi. Statusnya settled, dan ini hash transaksinya.

### 6d. Hasil dan log blockchain (11:15–12:30)

[Browser Artis, halaman Royalti Saya]

**Julius:** Di dasbor artis, saldonya enam puluh unit. Di akun label, empat puluh unit. Totalnya seratus, sesuai tarif.

[Klik hash transaksi. Halaman Detail Transaksi, gulir ke Log event]

Ini log di blockchain. Ada dua event RoyaltyCredited untuk artis dan label, UsageSettled dengan jumlah pemutaran dan versi aturan, dan BatchSettled.

[Terminal. Hentikan oracle dengan Ctrl+C. Jalankan ulang dengan database baru: `ORACLE_DB_PATH=./data/demo-ulang.sqlite npm run oracle:once`]

**Luqman:** Terakhir, kita coba kirim ulang. Saya jalankan oracle dengan database kosong, jadi ia menarik batch yang sama dari awal. Hasilnya duplicate. Kontrak mengenali batch itu, dan saldo artis tetap enam puluh.

[Muat ulang halaman Royalti Saya, saldo tetap 60]

## 7. Evaluasi (12:30–14:20)

[Slide: Tabel III, hasil uji ketepatan]

**Iqbal:** Untuk pertanyaan pertama, kami menjalankan seratus batch berisi lima ratus baris di jaringan Besu. Sepuluh batch sengaja dikirim terlambat, setelah aturannya berubah. Saldonya kami bandingkan dengan kalkulator Python yang terpisah dari kontrak. Hasilnya sama persis, selisihnya nol.

Lalu kami kirim ulang seratus batch dengan ID yang sama dan dua puluh dengan ID baru. Semuanya ditolak. Sepuluh pasang batch yang dikirim bersamaan juga hanya diterima sekali. Sebagai pembanding, kontrak tanpa deduplikasi membayar berlebih seratus tujuh belas persen.

[Slide: Gambar 3, gas per baris dan waktu tunggu]

Untuk pertanyaan kedua, kami menyelesaikan dua ratus empat puluh baris dengan ukuran batch yang berbeda. Gas per baris turun tujuh puluh delapan persen, dari sekitar 221 ribu menjadi 48 ribu. Tetapi setelah enam puluh baris, penghematannya tinggal sedikit.

Latensi transaksinya hampir tidak berubah, sekitar dua detik, karena mengikuti waktu blok. Yang bertambah adalah waktu menunggu data terkumpul, dari di bawah satu jam sampai hampir dua hari. Untuk beban ini, ukuran yang masuk akal adalah dua puluh sampai enam puluh baris.

[Slide: kegagalan dan keamanan]

Kami juga menguji kegagalan. Saat API mati selama satu menit, oracle menunggu, lalu menyelesaikan semua batch setelah API hidup. Satu validator mati tidak menghentikan sistem. Kalau dua validator mati, jaringan berhenti membuat blok tanpa mengubah saldo, lalu pulih sendiri setelah validator hidup lagi.

Dari sisi keamanan, kami mengikuti OWASP Smart Contract Top 10. Analisis Slither tidak menemukan masalah tingkat tinggi, dan tes kontrak mencakup sembilan puluh tujuh persen baris kode.

## 8. Kesimpulan (14:20–15:00)

[Slide: jawaban RQ1 dan RQ2, keterbatasan, pengembangan selanjutnya]

**Luqman:** Kesimpulannya, pengiriman data yang bisa berulang dan terlambat tetap menghasilkan pembayaran yang tepat satu kali, karena pengamannya ada di smart contract, bukan di oracle.

**Iqbal:** Sistem ini masih punya keterbatasan. Semua validator berjalan di satu laptop, datanya sintetis, dan kontrak tidak bisa mengetahui kalau DSP sendiri melaporkan angka yang salah.

**Julius:** Ke depan, kami ingin menambahkan multisig untuk admin, ukuran batch yang menyesuaikan, dan pengujian dengan data nyata. Terima kasih sudah menonton.

[Slide penutup: tautan repository]

---

## Catatan untuk Tim

- Setiap orang sebaiknya bisa menjelaskan bagiannya tanpa membaca, karena video dipakai untuk menilai pemahaman dan partisipasi.
- Jika durasi ternyata terlalu panjang, pangkas dulu bagian 2 dan pengetikan formulir di 6a.
- **Rencana cadangan demo.** Jika batch masuk karantina (`NoActiveRule`) karena langkahnya terlewat, aktifkan aturan untuk lagu kedua, `IDA012600002`, lalu ulangi 6c dengan lagu itu.
- Setelah video diunggah, ganti "_tautan menyusul_" di `README.md` dengan tautannya dan pastikan bisa dibuka tanpa meminta akses.
