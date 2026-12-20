# [Video] Naskah Presentasi dan Demo

Video direkam sendiri-sendiri, lalu disambung. Tidak ada dialog antarpembicara dan tidak perlu penyuntingan. Setiap orang cukup membaca bagian **Cara Merekam** dan klipnya sendiri.

| Klip | Nama berkas | Pembicara | Isi | Slide | Durasi |
|---|---|---|---|---|---|
| 1 | `1-julius.mp4` | Julius | Pembuka, masalah, riset, pertanyaan penelitian, arsitektur, frontend | 1–7 | 3:30 |
| 2 | `2-luqman.mp4` | Luqman | Oracle, smart contract, keputusan desain | 8–10 | 2:15 |
| 3 | `3-iqbal.mp4` | Iqbal | Backend pemutaran dan demo aplikasi | 11–12, lalu layar aplikasi | 7:30 |
| 4 | `4-luqman.mp4` | Luqman | Evaluasi dan kesimpulan | 13–17 | 2:30 |

Total sekitar 16 menit, batas spesifikasi 25 menit. Hanya Iqbal yang perlu menjalankan aplikasi. Julius dan Luqman cukup membuka slide.

Kalimat boleh diganti dengan gaya bicara sendiri, asal angka dan istilahnya tetap. Teks dalam kurung siku adalah arahan layar dan tidak dibacakan.

---

## Cara Merekam (semua orang)

Pakai Zoom di laptop, sendirian di dalam rapat. Akun gratis cukup, dengan batas 40 menit per rapat.

**Atur sekali saja.** Buka Zoom, **Settings → Recording**, lalu centang dua pilihan ini supaya wajah terlihat tanpa menutupi slide. Nama menunya bisa sedikit berbeda di setiap versi.

- *Record video during screen sharing*
- *Place video next to the shared screen in the recording*

**Setiap merekam:**

1. Mulai rapat baru, lalu nyalakan mikrofon dan kamera.
2. Klik **Share Screen** dan pilih seluruh layar (*Desktop* atau *Screen*), bukan satu jendela.
3. Buka slide pertama klipmu dalam mode layar penuh. Baca naskah dari HP, karena seluruh layar laptop ikut terekam.
4. Klik **Record on this computer**, tunggu dua detik, lalu mulai bicara.
5. Setelah selesai, diam dua detik, lalu klik **Stop Recording**. Akhiri rapat agar Zoom membuat berkas MP4.
6. Tonton sebentar. Pastikan suara jelas dan slide terbaca.
7. Ganti nama berkas sesuai tabel di atas, lalu unggah ke folder Google Drive kelompok.

**Kalau salah bicara,** ulangi saja kalimatnya dan lanjutkan. Kalau perlu berhenti sejenak, pakai **Pause Recording**, lalu **Resume**. Hasilnya tetap satu berkas.

**Kalau ingin merekam dalam beberapa potong,** berhentilah di pergantian slide, lalu beri huruf pada nama berkas: `1a-julius.mp4`, `1b-julius.mp4`. Urutan video mengikuti urutan nama berkas.

## Cara Menggabungkan (Iqbal)

1. Unduh semua klip ke satu folder, misalnya `~/Videos/tubes`. Di folder itu, hanya klip yang dipakai yang boleh berawalan angka.
2. Dari folder `artifacts/`, jalankan:

   ```sh
   uv run --with imageio-ffmpeg tools/gabung_video.py ~/Videos/tubes
   ```

3. Hasilnya `video-final.mp4` di folder yang sama. Skrip menyamakan resolusi dan volume suara, lalu menampilkan waktu mulai setiap klip untuk deskripsi YouTube.
4. Tonton sekali sampai selesai, lalu unggah ke YouTube sebagai *Unlisted*.
5. Ganti "_tautan menyusul_" di `README.md` dengan tautannya. Buka tautan itu dari jendela penyamaran untuk memastikan tidak perlu izin.

Tanpa skrip, klip juga bisa diseret berurutan ke CapCut atau Clipchamp, lalu diekspor.

---

## Klip 1: Julius (slide 1–7)

[Slide 1: judul]

Halo, kami Kelompok 5 IF4035 Blockchain. Saya Julius Arthur, dan saya mengerjakan frontend. Anggota lainnya adalah Muhammad Luqman Hakim, yang mengerjakan oracle dan integrasi blockchain, dan Muhammad Iqbal Haidar, yang mengerjakan backend pemutaran.

Kami membangun sistem distribusi royalti musik di jaringan privat Ethereum. Saat sebuah lagu diputar, royaltinya dihitung oleh smart contract dan dibagikan ke semua pihak yang berhak, sesuai aturan yang sudah mereka setujui.

[Slide 2: rantai royalti]

Saat kita memutar lagu di layanan streaming, uangnya tidak langsung sampai ke artis. Layanan streaming, yang kami sebut DSP, mengumpulkan data pemutaran, lalu mengirim laporan dan dana ke distributor, label, publisher, dan lembaga manajemen kolektif, atau LMK. Setiap pihak mencocokkan laporan itu dengan basis data dan kontraknya sendiri.

Akibatnya ada tiga. Pembayaran tertunda, sebagian royalti salah alokasi, dan artis sulit memeriksa perhitungannya. Ciriello dan rekan memperkirakan royalti yang tidak teralokasi lebih dari satu miliar dolar per tahun.

[Slide 3: penelitian yang sudah ada]

Kami lalu mempelajari penelitian yang sudah ada. Ciriello dan rekan merumuskan prinsip desain, tetapi belum membangun kontraknya. Kapsoulis dan rekan membangun sistem di jaringan konsorsium, tetapi untuk konflik klaim hak, bukan pembayaran. Cherdakov dan rekan sudah mengambil jumlah pemutaran lewat oracle, tetapi tidak membahas data yang terkirim berulang atau terlambat.

[Slide 4: data berulang atau terlambat]

Di situlah celahnya. Data pemutaran datang dari luar blockchain, lewat jaringan yang bisa gagal. Kalau laporan dikirim ulang, royalti bisa dibayar dua kali. Kalau laporan terlambat dan aturannya sudah berubah, pembagiannya bisa memakai aturan yang salah. Inilah problem statement kami.

[Slide 5: mengapa blockchain privat]

Kenapa blockchain? Karena para pihak ini saling berkepentingan dan tidak ada satu pihak yang disepakati untuk memegang datanya. Di blockchain, perhitungan dijalankan dan diperiksa bersama, dan riwayatnya tidak bisa diubah sepihak. Kami memilih jaringan privat karena anggotanya sudah dikenal dan data komersialnya tidak perlu dibuka ke publik.

[Slide 6: dua pertanyaan penelitian]

Ada dua pertanyaan yang kami jawab. Pertama, apakah batch ID dan versi aturan menghasilkan pembagian yang tepat tanpa pembayaran ganda? Kedua, bagaimana penggabungan data, atau batching, memengaruhi latensi dan biaya komputasinya?

[Slide 7: arsitektur sistem]

Ini arsitektur sistem kami. Di bawah ada jaringan Hyperledger Besu dengan empat validator, masing-masing milik distributor, label, publisher, dan LMK. Konsensusnya QBFT, jadi setiap blok langsung final setelah disetujui tiga dari empat validator. Satu organisasi yang mati tidak menghentikan jaringan, dan satu organisasi tidak bisa mengubah hasil sendirian.

Di atasnya ada tiga komponen: web DApp yang terhubung ke MetaMask, backend pemutaran yang berperan sebagai DSP, dan oracle.

Bagian saya adalah web DApp-nya. Pendengar bisa memutar lagu tanpa login. Admin, label, dan artis masuk dengan MetaMask, lalu tampilannya mengikuti peran akun mereka di kontrak. Setiap transaksi disimulasikan dulu, jadi pesan kesalahan muncul sebelum pengguna menandatangani. Saldo dan riwayat royalti dibaca langsung dari blockchain, bukan dari basis data kami.

Selanjutnya, Luqman akan menjelaskan bagaimana data pemutaran sampai ke blockchain.

---

## Klip 2: Luqman (slide 8–10)

[Slide 8: alur settlement melalui oracle]

Halo, saya Muhammad Luqman Hakim. Saya mengerjakan oracle dan integrasi blockchain.

Backend merekap pemutaran menjadi batch yang ditandatangani DSP. Oracle menarik batch itu lewat API, memeriksa format dan tanda tangannya, menyimpannya ke antrean, lalu mengirimkannya ke kontrak. Kalau API gagal, oracle mencoba ulang dengan jeda yang makin panjang, dan bisa beralih ke alamat cadangan.

Yang penting, oracle tidak perlu dipercaya untuk kebenaran data. Kalau oracle diretas dan mengubah satu angka saja, tanda tangan DSP menjadi tidak cocok dan kontrak menolaknya. Ini cara kami menangani risiko oracle manipulation.

[Slide 9: smart contract RoyaltyDistribution]

Smart contract kami, RoyaltyDistribution, menangani pendaftaran karya, aturan bagi hasil, dan settlement. Fungsi utamanya adalah submitBatch. Fungsi ini memeriksa peran pengirim, tanda tangan DSP, apakah batch pernah diproses, lalu memilih aturan yang berlaku pada jam pemutaran. Setelah itu saldo dikreditkan dan event diterbitkan. Kalau satu pemeriksaan gagal, seluruh transaksi dibatalkan.

[Slide 10: empat keputusan desain]

Ada empat keputusan yang paling memengaruhi sistem ini.

Pertama, platform. Rancangan awal kami memakai Hyperledger Fabric, lalu kami pindah ke private Ethereum. Alasannya, ekosistem Solidity, OpenZeppelin, dan MetaMask lebih cocok dengan kebutuhan wallet, dan gas memberi ukuran biaya komputasi yang pasti.

Kedua, deduplikasi dua tingkat. Batch ID saja tidak cukup, karena data yang sama bisa dikirim lagi dengan ID baru. Jadi kontrak juga mencatat kombinasi karya, DSP, dan jam.

Ketiga, versi aturan dipilih dari jam pemutaran, bukan dari waktu laporan tiba. Aturan baru tidak bisa berlaku surut dan harus disetujui semua penerima.

Keempat, sisa pembulatan. Kontrak hanya mengenal bilangan bulat. Kalau satu unit dibagi tiga orang, masing-masing mendapat nol, dan satu unit itu tidak boleh hilang. Kontrak kami membawanya ke pembagian berikutnya, sehingga selisih setiap penerima kurang dari satu unit untuk setiap versi aturan.

Sekarang Iqbal akan menjelaskan backend pemutaran dan menunjukkan sistemnya berjalan.

---

## Klip 3: Iqbal (slide 11–12 dan demo)

### Persiapan

- [ ] Jalankan aplikasi mengikuti User Guide bagian 2 dan 3. Jika pernah dijalankan, mulai dari jaringan kosong (User Guide bagian 7).
- [ ] Setel `POLL_INTERVAL_MS=2000` di `oracle/.env`.
- [ ] Buat tiga profil browser ber-MetaMask: Admin (indeks 0), Label (indeks 4), Artis (indeks 2). Dengan begitu tidak perlu berganti akun saat merekam.
- [ ] Hubungkan MetaMask di setiap profil dan tutup pop-up-nya. Khusus profil Admin, putuskan lagi agar proses menghubungkan terlihat di video.
- [ ] Siapkan jendela keempat tanpa wallet untuk pendengar.
- [ ] Atur terminal agar log backend dan log oracle berdampingan, dengan huruf besar. Siapkan satu terminal lagi untuk mengetik perintah.
- [ ] Salin alamat artis, label, dan `signer` ke catatan agar tinggal ditempel. Jangan tampilkan isi `.env` atau kunci privat.
- [ ] Di Zoom, bagikan seluruh layar supaya pop-up MetaMask ikut terekam, dan aktifkan **Share sound** supaya lagu terdengar. Coba rekam 20 detik dulu. Jika suara lagu tidak masuk, putar lewat speaker agar tertangkap mikrofon.
- [ ] Gladi resik sekali sampai selesai, lalu ulangi dari jaringan kosong untuk rekaman.

Pakai **Pause Recording** saat mengetik formulir panjang atau berpindah jendela. Demo boleh direkam per bagian (`3a-iqbal.mp4` sampai `3d-iqbal.mp4`, dengan slide 11 ikut di 3a), karena data di jaringan tetap tersimpan di antara rekaman.

**Jangan mulai 3c pada menit ke-55 sampai ke-59.** Jika jam berganti sebelum perintah manual dijalankan, batch terbit otomatis.

### 3a. Backend, jaringan, dan pendaftaran

[Slide 11: dari pemutaran menjadi batch]

Halo, saya Muhammad Iqbal Haidar. Saya mengerjakan backend pemutaran, yang berperan sebagai DSP.

Saat pendengar menekan Putar, backend membuat sesi dengan token. Audio dikirim sesuai laju putar, dan pemutaran baru dihitung setelah sepuluh detik. Satu sesi dihitung paling banyak satu kali. Jadi browser tidak bisa mengirim angka pemutaran sendiri, karena yang menghitung adalah server.

Pemutaran lalu direkap per karya dan per jam, kemudian ditandatangani dengan standar EIP-712. Tanda tangan ini mencakup seluruh isi batch, ID jaringan, dan alamat kontrak.

Satu batch sengaja kami isi dengan satu karya untuk satu jam. Kontrak menolak seluruh batch kalau satu barisnya bermasalah, jadi dengan cara ini karya yang aturannya belum aktif tidak menggagalkan karya lain. Biayanya, gas per baris lebih tinggi. Angkanya akan terlihat di bagian evaluasi.

[Slide 12: Demo]

Sekarang saya tunjukkan sistemnya berjalan, dari pendaftaran sampai royalti diterima.

[Terminal: `docker compose -f .besu/compose.yml ps`, empat validator *healthy*]

Ini empat validator Besu yang sedang berjalan. Di sebelahnya ada log backend dan log oracle.

[Browser Admin, halaman Admin. Klik Hubungkan MetaMask, klik Connect, lalu Confirm saat MetaMask menawarkan jaringan Besu]

Saya masuk sebagai admin. Aplikasi langsung meminta MetaMask menambahkan jaringan Besu kami, jadi saya setujui.

[Daftarkan partisipan artis, setujui di MetaMask. Tunjukkan status simulasi → menunggu MetaMask → menunggu blok → berhasil. Ulangi untuk label]

Saya daftarkan artis. Setiap transaksi disimulasikan dulu, ditandatangani di MetaMask, lalu menunggu blok. Ini hash transaksi dan nomor bloknya. Label saya daftarkan dengan cara yang sama.

[Daftarkan DSP01 dengan alamat signer dan tarif 100, lalu isi pool 1.000.000]

Lalu saya daftarkan DSP beserta alamat penanda tangannya, tarif seratus unit per pemutaran, dan saya isi saldo pool-nya.

### 3b. Karya dan aturan bagi hasil

[Browser Label, halaman Karya. Pilih IDA012600001 dari katalog, kirim]

Sekarang saya sebagai label. Saya daftarkan lagu "Senja di Ganesha" langsung dari katalog.

[Halaman Bagi Hasil. Artis 60, label 40. Ajukan, lalu klik Setujui aturan]

Saya ajukan aturan enam puluh persen untuk artis dan empat puluh persen untuk label. Label juga penerima, jadi saya setujui. Statusnya satu dari dua persetujuan, artinya belum aktif.

[Browser Artis, halaman Bagi Hasil, klik Setujui aturan]

Sekarang dari sisi artis. Artis memeriksa persentasenya dan menyetujui. Aturannya aktif.

### 3c. Pemutaran dan settlement

[Jendela tanpa wallet, halaman Katalog. Klik Putar pada Senja di Ganesha. Biarkan suara lagu terdengar beberapa detik]

Sekarang saya sebagai pendengar. Tidak perlu login atau wallet. Saya putar lagunya.

[Tunjuk log backend. Tunggu baris `play_recorded`]

Setelah sepuluh detik, backend mencatat satu pemutaran. Ini log-nya, play recorded.

[Terminal: `npm run backend:publish -- IDA012600001`]

Normalnya batch terbit saat jam berganti. Untuk demo, saya terbitkan sekarang.

[Tunjuk log oracle: `batch_ingested`, `transaction_sent`, `batch_result` dengan `SETTLED`]

Oracle langsung mengambil batch itu, memeriksa tanda tangannya, lalu mengirim transaksi. Statusnya settled, dan ini hash transaksinya.

### 3d. Hasil dan log blockchain

[Browser Artis, halaman Royalti Saya. Lalu browser Label, halaman yang sama]

Di dasbor artis, saldonya enam puluh unit. Di akun label, empat puluh unit. Totalnya seratus, sesuai tarif.

[Klik hash transaksi. Halaman Detail Transaksi, gulir ke Log event]

Ini log di blockchain. Ada dua event RoyaltyCredited untuk artis dan label, UsageSettled dengan jumlah pemutaran dan versi aturan, dan BatchSettled.

[Terminal. Hentikan oracle dengan Ctrl+C. Jalankan ulang dengan database baru: `ORACLE_DB_PATH=./data/demo-ulang.sqlite npm run oracle:once`]

Terakhir, kita coba kirim ulang. Saya jalankan oracle dengan database kosong, jadi ia menarik batch yang sama dari awal. Hasilnya duplicate. Kontrak mengenali batch itu.

[Muat ulang halaman Royalti Saya di browser Artis]

Saldo artis tetap enam puluh, jadi tidak ada pembayaran ganda. Selanjutnya, Luqman akan menjelaskan hasil evaluasinya.

### Kalau ada yang gagal

| Kejadian | Yang dilakukan |
|---|---|
| Salah bicara | Ulangi kalimatnya, lalu lanjutkan. Transaksi tidak perlu diulang |
| Batch masuk karantina (`NoActiveRule`) | Daftarkan `IDA012600002`, aktifkan aturan 60/40 untuk lagu itu, lalu ulangi 3c dengan lagu tersebut |
| 3c harus direkam ulang setelah `SETTLED` | Ulangi dari jaringan kosong. `backend:publish` hanya bisa sekali per karya per jam, dan pemutaran tambahan mengubah saldo 60/40 |
| 3d harus direkam ulang | Ganti nama database, misalnya `demo-ulang-2.sqlite`. Database lama tidak kosong lagi, jadi hasil `DUPLICATE` tidak muncul |

---

## Klip 4: Luqman (slide 13–17)

Bisa direkam langsung setelah klip 2, tetapi sebagai berkas terpisah.

[Slide 13: hasil RQ1]

Saya Luqman, melanjutkan ke evaluasi. Untuk pertanyaan pertama, kami menjalankan seratus batch berisi lima ratus baris di jaringan Besu. Sepuluh batch sengaja dikirim terlambat, setelah aturannya berubah. Saldonya kami bandingkan dengan kalkulator Python yang terpisah dari kontrak. Hasilnya sama persis, selisihnya nol.

Lalu kami kirim ulang seratus batch dengan ID yang sama dan dua puluh dengan ID baru. Semuanya ditolak. Sepuluh pasang batch yang dikirim bersamaan juga hanya diterima sekali. Sebagai pembanding, kontrak tanpa deduplikasi membayar berlebih seratus tujuh belas persen.

[Slide 14: hasil RQ2]

Untuk pertanyaan kedua, kami menyelesaikan dua ratus empat puluh baris dengan ukuran batch yang berbeda. Gas per baris turun tujuh puluh delapan persen, dari sekitar 221 ribu menjadi 48 ribu. Tetapi setelah enam puluh baris, penghematannya tinggal sedikit.

Latensi transaksinya hampir tidak berubah, sekitar dua detik, karena mengikuti waktu blok. Yang bertambah adalah waktu menunggu data terkumpul, dari di bawah satu jam sampai hampir dua hari. Untuk beban ini, ukuran yang masuk akal adalah dua puluh sampai enam puluh baris.

[Slide 15: uji kegagalan dan keamanan]

Kami juga menguji kegagalan. Saat API mati selama satu menit, oracle menunggu, lalu menyelesaikan semua batch setelah API hidup. Satu validator mati tidak menghentikan sistem. Kalau dua validator mati, jaringan berhenti membuat blok tanpa mengubah saldo, lalu pulih sendiri setelah validator hidup lagi.

Dari sisi keamanan, kami mengikuti OWASP Smart Contract Top 10. Analisis Slither tidak menemukan masalah tingkat tinggi, dan tes kontrak mencakup sembilan puluh tujuh persen baris kode.

[Slide 16: kesimpulan]

Kesimpulannya, pengiriman data yang bisa berulang dan terlambat tetap menghasilkan pembayaran yang tepat satu kali, karena pengamannya ada di smart contract, bukan di oracle.

Sistem ini masih punya keterbatasan. Semua validator berjalan di satu laptop, datanya sintetis, dan kontrak tidak bisa mengetahui kalau DSP sendiri melaporkan angka yang salah.

Ke depan, kami ingin menambahkan multisig untuk admin, ukuran batch yang menyesuaikan, dan pengujian dengan data nyata.

[Slide 17: terima kasih]

Sekian dari Kelompok 5. Terima kasih sudah menonton.

---

## Catatan untuk Tim

- Setiap orang sebaiknya bisa menjelaskan bagiannya tanpa membaca, karena video dipakai untuk menilai pemahaman dan partisipasi.
- Setiap klip berdiri sendiri, jadi boleh direkam dalam urutan apa pun.
