# TODO: Sisa Langkah sampai Pengumpulan

Deadline 24 Desember 2026 (tentatif). Centang `[x]` jika selesai. Pembagian nama hanya usulan.

## 1. Simpan pekerjaan terakhir (Iqbal)

- [ ] Commit dan push semua perubahan di `artifacts/`.
- [ ] Minta Julius dan Luqman melakukan `git pull`.

## 2. Coba aplikasi dengan MetaMask asli (semua, paling penting)

Alur ini sudah lolos uji otomatis dengan ekstensi MetaMask 13.61.1 asli (audit 20 Desember 2026, lihat `PROGRESS.md`). Tim tetap perlu mencobanya sendiri di browser yang dipakai merekam.

- [ ] Ikuti User Guide bagian 2 dan 3 sampai halaman katalog terbuka.
- [ ] Impor akun indeks 0 (Admin), 2 (Artis), dan 4 (Label) ke MetaMask (bagian 4).
- [x] Pastikan tombol **Tambah / ganti ke jaringan Besu** berfungsi.
- [ ] Jalankan skenario di bagian 6. Hasil yang benar: saldo artis 60 dan label 40.
- [x] Cocokkan nama menu MetaMask di User Guide bagian 4 dan 7 dengan tampilan aslinya.
- [x] Perbarui kalimat terakhir bagian Implementation and Evaluation A di `sumber/paper.md`, lalu buat ulang PDF.
- [ ] Coba pemasangan dari clone baru di laptop anggota lain, supaya terbukti bisa dijalankan orang lain.

## 3. Periksa dokumen

**Paper**
- [ ] Tentukan judul. Judul paper berbeda dengan judul di Excel yang sudah diajukan. Tanyakan ke dosen atau asisten jika ragu.
- [ ] Ketiga anggota membaca seluruh paper.
- [ ] Buka sumber [5], [6], [7], [11] sampai [15], dan [19], lalu pastikan kalimat yang mengutipnya sesuai. Referensi ini baru dibaca sampai abstraknya.
- [ ] Cocokkan format dengan template IEEE resmi (nama, afiliasi, email penulis jika diminta).

**Excel**
- [ ] Periksa Team Contribution, NF-02, dan Problem Statement bersama tim.
- [ ] Salin isi PDF Excel ke berkas Excel di Teams.
- [ ] Pastikan perubahan platform dari Hyperledger Fabric ke private Ethereum sudah diketahui Pak Hari atau asisten.

**User Guide**
- [ ] Satu anggota yang tidak menulisnya mencoba mengikuti semua langkah, lalu mencatat bagian yang membingungkan.

Cara merevisi PDF: ubah teks di `sumber/`, lalu jalankan `uv run --with markdown tools/buat_pdf.py` dari folder `artifacts/`. Paper memerlukan `tectonic`.

## 4. Video (semua)

Naskah ada di `[Video] Naskah.md`, perkiraan 15 menit, batas 25 menit.

- [x] Slide: `[Video] Slide Presentasi.pptx`, 17 slide, narasi ada di catatan pembicara.
- [ ] Periksa tampilan slide di PowerPoint atau Google Slides.
- [ ] Kerjakan daftar "Persiapan Sebelum Rekaman" di naskah.
- [ ] Gladi resik sekali, lalu ulang dari jaringan kosong (User Guide bagian 7).
- [ ] Rekam presentasi dan demo. Ketiga anggota harus berbicara. Jangan mulai demo pada menit ke-55 sampai ke-59.
- [ ] Pastikan terlihat: interaksi pengguna, hasil transaksi, dan log blockchain.
- [ ] Pastikan kunci privat dan isi `.env` tidak tampil di layar.
- [ ] Unggah, lalu buka tautannya dari jendela penyamaran untuk memastikan tidak perlu izin.
- [ ] Ganti "_tautan menyusul_" di `README.md` dengan tautan video, lalu hapus komentar `TODO` di dekatnya.

## 5. Pengumpulan

- [ ] Jalankan `npm ci`, `npm run typecheck`, `npm test`, dan `npm run frontend:build` sekali lagi. Semuanya harus lolos.
- [ ] Kumpulkan empat deliverable: codebase, paper PDF, video, dan User Guide PDF.
- [ ] Ubah repository menjadi public **setelah** pengumpulan, sesuai spesifikasi. Sebelum itu, putuskan apakah `artifacts/` (naskah, catatan, PDF referensi) boleh ikut terlihat publik.
- [ ] Opsional: pendaftaran hak cipta, jika tim tertarik.
