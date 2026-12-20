# User Guide

Implementasi Sistem Distribusi Royalti Musik pada Platform Streaming Digital Menggunakan Smart Contract Berbasis Private Blockchain dan Integrasi Oracle untuk Verifikasi Data Pemutaran

Tugas Besar IF4035 Blockchain, Kelompok 5
Julius Arthur (13523030), Muhammad Luqman Hakim (13523044), Muhammad Iqbal Haidar (13523111)

## 1. Gambaran Singkat

Aplikasi ini membagi royalti musik secara otomatis berdasarkan data pemutaran. Saat pendengar memutar lagu di aplikasi web, backend mencatat pemutarannya dan merekapnya per karya dan jam. Oracle memeriksa rekap itu, lalu mengirimkannya ke smart contract di jaringan privat Hyperledger Besu. Kontrak kemudian membagi royalti ke saldo setiap penerima sesuai aturan bagi hasil yang telah mereka setujui. Saldo tersebut adalah unit simulasi, bukan uang nyata.

| Peran | Yang dilakukan | MetaMask | Panduan |
|---|---|---|---|
| Admin konsorsium (LMK) | Mendaftarkan partisipan dan DSP, mengisi pool, mengatur akun oracle | Ya | 5.1 |
| Label, Publisher, Distributor | Mendaftarkan karya, mengajukan aturan bagi hasil | Ya | 5.2 |
| Penerima royalti (misalnya Artis) | Menyetujui aturan, memantau saldo | Ya | 5.3 |
| Pendengar | Memutar lagu | Tidak | 5.4 |
| Auditor (seluruh anggota) | Menelusuri settlement dan log transaksi | Tidak | 5.5 |
| Operator | Menjalankan jaringan, backend, dan oracle | Tidak | 2, 3, 5.6 |

DSP (*digital service provider*) adalah layanan streaming yang melaporkan pemutaran dan membayar royalti. Pada aplikasi ini, perannya dijalankan oleh backend. Untuk mencoba seluruh sistem di satu komputer, ikuti bagian 2 sampai 4, lalu jalankan skenario di bagian 6.

## 2. Proses Instalasi

### 2.1 Kebutuhan sistem

| Kebutuhan | Keterangan |
|---|---|
| Sistem operasi | Linux, macOS, atau Windows dengan WSL 2. Panduan ini diuji di Linux |
| Node.js | Versi 24.15 atau lebih baru, beserta npm |
| Docker | Dengan Docker Compose, untuk empat validator Besu |
| Browser | Chrome, Edge, Brave, atau Firefox dengan ekstensi MetaMask |
| Memori | Minimal 8 GB disarankan. Empat validator memakai sekitar 1,3 GB |
| Port kosong | 18545–18548 (Besu), 8080 (backend), 5173 (frontend) |

### 2.2 Memasang aplikasi

Unduh kode sumber dan pasang dependensinya. Jika kode sumber diterima sebagai arsip, ekstrak lalu masuk ke foldernya sebagai pengganti dua perintah pertama.

```sh
git clone https://github.com/iqbalhaidr/Tubes-Blockchain.git
cd Tubes-Blockchain
npm ci
```

Semua perintah berikutnya juga dijalankan dari folder utama ini.

### 2.3 Menjalankan jaringan privat

Pastikan Docker sudah berjalan. Perintah pertama membuat kunci dan konfigurasi untuk empat validator, perintah kedua menjalankannya, dan perintah ketiga menampilkan statusnya.

```sh
npm run besu:generate
docker compose -f .besu/compose.yml up -d
docker compose -f .besu/compose.yml ps
```

Ulangi perintah ketiga sampai keempat layanan (`distributor`, `label`, `publisher`, `lmk`) berstatus *healthy*, biasanya kurang dari satu menit.

## 3. Deployment

Urutannya adalah smart contract, backend, oracle, lalu frontend, karena komponen yang belakangan memerlukan alamat kontrak. Backend, oracle, dan frontend masing-masing berjalan di terminal tersendiri dan dibiarkan terbuka.

### 3.1 Smart contract

```sh
npm run contract:deploy     # jawab y saat diminta konfirmasi
npm run contract:export
```

Perintah kedua menampilkan alamat kontrak dan menyimpannya untuk frontend. Catat alamat itu karena backend dan oracle juga memerlukannya.

### 3.2 Backend pemutaran

Salin contoh konfigurasinya:

```sh
cp backend/.env.example backend/.env
```

Buka `backend/.env` dan isi tiga nilai berikut. Nilai lainnya dapat dibiarkan.

| Variabel | Isi |
|---|---|
| `ROYALTY_CONTRACT_ADDRESS` | Alamat kontrak dari bagian 3.1 |
| `DSP_PRIVATE_KEY` | Hasil `node smart-contract/network/demo-accounts.mjs 11 --key` |
| `DSP_API_KEY` | Teks acak bebas, misalnya `demo-rahasia-123` |

Jalankan backend:

```sh
npm run backend:start
```

Catat alamat `signer` pada baris log `backend_started`. Admin memerlukannya saat mendaftarkan DSP (bagian 5.1).

### 3.3 Oracle

Salin contoh konfigurasinya:

```sh
cp oracle/.env.example oracle/.env
```

Buka `oracle/.env` dan isi nilai berikut:

| Variabel | Isi |
|---|---|
| `ROYALTY_CONTRACT_ADDRESS` | Alamat kontrak dari bagian 3.1 |
| `ORACLE_PRIVATE_KEY` | Hasil `node smart-contract/network/demo-accounts.mjs 1 --key` |
| `DSP_API_KEY` | Sama persis dengan `backend/.env` |
| `POLL_INTERVAL_MS` | `2000` untuk demo, agar data diperiksa setiap 2 detik. Bawaannya 60 detik |

Jalankan oracle:

```sh
npm run oracle:start
```

Log `oracle_started` menandakan oracle terhubung ke jaringan dan memiliki izin mengirim batch.

### 3.4 Frontend

Salin konfigurasinya, sinkronkan alamat dan ABI kontrak, lalu jalankan aplikasinya. Nilai di `frontend/.env` tidak perlu diubah.

```sh
cp frontend/.env.example frontend/.env
npm run frontend:sync
npm run frontend:dev
```

Buka `http://127.0.0.1:5173`. Indikator hijau "Besu · blok #…" di kiri atas menandakan aplikasi terhubung ke jaringan.

## 4. Menyiapkan MetaMask

Setiap peran diwakili satu akun. Skrip `demo-accounts.mjs` menyediakan 12 akun demo (indeks 0 sampai 11), dan panduan ini memakai lima di antaranya:

| Indeks | Peran pada panduan ini | Impor ke MetaMask |
|---|---|---|
| 0 | Admin | Ya |
| 1 | Oracle | Jangan, karena dipakai oleh layanan oracle |
| 2 | Artis | Ya |
| 4 | Label | Ya |
| 11 | Penanda tangan batch milik backend | Tidak perlu |

1. Ambil kunci akun demo. Contoh untuk admin: `node smart-contract/network/demo-accounts.mjs 0 --key`.
2. Di MetaMask, buka menu akun, pilih **Add wallet**, lalu **Import an account**. Tempel kunci privat dan klik **Import**. Jangan pilih *Add account*, karena pilihan itu membuat akun baru.
3. Ulangi untuk akun artis (indeks 2) dan label (indeks 4).
4. Di aplikasi, klik **Hubungkan MetaMask**, lalu klik **Connect** di MetaMask.
5. MetaMask menawarkan penambahan jaringan *Besu Konsorsium Royalti*. Klik **Confirm**. Jika tawaran itu tertutup, klik **Tambah / ganti ke jaringan Besu** di aplikasi.
6. Pada transaksi pertama, MetaMask dapat meminta **Connect** sekali lagi untuk jaringan yang baru ditambahkan. Setujui, lalu konfirmasi transaksinya.

Untuk berganti peran, ganti akun aktif di MetaMask, lalu klik **Connect** di bagian bawah MetaMask jika akun itu berstatus *Not connected*. Peran akun tampil di kanan atas aplikasi.

> **Peringatan.** Kunci demo bersifat publik dan hanya untuk jaringan lokal. Jangan pernah mengirim aset nyata ke akun tersebut.

## 5. Penggunaan untuk Setiap Peran

Kecuali bagian 5.4 sampai 5.6, setiap langkah dilakukan dengan akun MetaMask yang sesuai perannya. Setiap kali mengirim transaksi, aplikasi menampilkan tahapannya: simulasi, menunggu MetaMask, menunggu blok, lalu berhasil atau gagal, lengkap dengan hash transaksi. Jika data tidak memenuhi syarat kontrak, pesan kesalahan muncul sebelum MetaMask terbuka.

### 5.1 Admin konsorsium

Admin menyiapkan data dasar sebelum royalti dapat dibagikan. Buka halaman **Admin** (Gambar 1) dengan akun indeks 0, lalu klik **Kirim transaksi** pada setiap formulir yang sudah diisi.

1. **Daftarkan partisipan.** Isi alamat wallet, pilih peran, dan isi nama tampilan. Pada contoh ini daftarkan artis (indeks 2) dan label (indeks 4). Alamat akun didapat dengan `node smart-contract/network/demo-accounts.mjs <indeks>`. Setiap alamat hanya dapat didaftarkan sekali, jadi pastikan perannya benar.
2. **Daftarkan DSP.** Isi ID `DSP01`, nama, alamat `signer` dari log backend, tarif `100`, dan batas pemutaran per baris (misalnya `1000000`). ID, signer, dan tarif tidak dapat diubah setelah terdaftar, jadi periksa dulu sebelum mengirim.
3. **Isi pool DSP.** Pilih DSP dan jumlah unit, misalnya `1000000`. Pool berkurang setiap kali royalti dibagikan.
4. **Akun oracle** (opsional). Beri atau cabut izin akun oracle. Akun indeks 1 sudah memiliki izin sejak deployment.

![Halaman Admin setelah partisipan, DSP, dan pool didaftarkan](../screenshots/02-admin.png)

### 5.2 Label, Publisher, atau Distributor

**Mendaftarkan karya.** Buka halaman **Karya** (Gambar 2), pilih lagu dari katalog, lalu klik **Kirim transaksi**. `workId` terisi otomatis dan harus sama dengan katalog agar pemutarannya dapat dibayar.

![Mendaftarkan karya dari katalog](../screenshots/03-karya.png "0-660")

**Mengajukan aturan bagi hasil.** Akun yang mendaftarkan karya juga yang mengajukan aturannya. Buka halaman **Bagi Hasil** (Gambar 3):

1. Pilih karya dan waktu mulai berlaku. Untuk karya baru, bawaannya adalah jam sekarang.
2. Pilih penerima dan persentasenya. Totalnya harus 100%, dengan maksimal 16 penerima. Contoh: artis 60%, label 40%.
3. Pilih kebijakan sisa pembulatan. Pilihan bawaan membawa sisa ke pembagian berikutnya. Pilihan lain memberikan sisa kepada satu akun.
4. Klik **Ajukan aturan** dan setujui di MetaMask.

![Mengajukan aturan 60% untuk artis dan 40% untuk label](../screenshots/04-bagi-hasil.png "430-980")

Aturan belum berlaku sampai semua penerima menyetujuinya. Aturan yang sudah diajukan tidak dapat diubah atau ditarik. Untuk mengubah pembagian, ajukan versi baru dengan waktu mulai yang lebih akhir, sedangkan versi lama tetap dipakai untuk pemutaran sebelum waktu itu. Karena itu, periksa waktu mulainya sebelum mengirim.

### 5.3 Penerima royalti (Artis, Komposer, Label, dan lainnya)

**Menyetujui aturan.** Buka halaman **Bagi Hasil**. Pada kartu *Menunggu persetujuan Anda*, periksa persentasenya, lalu klik **Setujui aturan**. Aturan menjadi *Aktif* setelah penerima terakhir menyetujui (Gambar 4). Label yang mengajukan aturan juga harus menyetujuinya jika ikut menjadi penerima.

![Aturan aktif setelah disetujui kedua penerima](../screenshots/05-aturan-aktif.png "585-985")

**Memantau royalti.** Halaman **Royalti Saya** (Gambar 5) menampilkan saldo, grafik pertumbuhan, royalti per karya, dan riwayat setiap kredit. Klik hash transaksi untuk melihat buktinya di blockchain.

![Dasbor royalti artis setelah satu pemutaran](../screenshots/06-royalti.png "380-1110")

### 5.4 Pendengar

1. Buka halaman **Katalog** (Gambar 6). Tidak perlu login maupun MetaMask.
2. Klik **Putar** pada lagu yang diinginkan.
3. Pemutaran dihitung setelah lagu diputar minimal 10 detik. Satu kali menekan Putar dihitung paling banyak satu pemutaran.

![Katalog dengan lagu yang sedang diputar](../screenshots/01-katalog.png)

### 5.5 Auditor

Halaman **Audit Settlement** (Gambar 7) menampilkan setiap batch dari oracle. Klik **Rincian** pada satu baris untuk melihat jumlah pemutaran, versi aturan yang dipakai, dan pembagian per penerima. Halaman ini dapat dibuka tanpa wallet.

![Daftar batch yang sudah diselesaikan](../screenshots/07-audit.png "130-594")

Klik hash transaksi untuk membuka **Detail Transaksi**, yang berisi status, nomor blok, gas, data yang dikirim, dan log event dari blockchain (Gambar 8). Pada contoh ini, dua event `RoyaltyCredited` menunjukkan kredit 60 unit untuk artis dan 40 unit untuk label.

![Log event dari transaksi settlement](../screenshots/08-transaksi.png "590-1229")

### 5.6 Operator backend dan oracle

Setelah semua layanan berjalan, operator cukup memantau log. Batch terbit otomatis setelah jam pemutarannya berakhir. Untuk demo, rekap dapat diterbitkan langsung tanpa menunggu pergantian jam:

```sh
npm run backend:publish -- IDA012600001
```

Perintah ini hanya dapat dipakai sekali per karya per jam, karena kontrak hanya menerima satu laporan untuk setiap karya dan jam. Pemutaran karya yang sama pada sisa jam itu tidak ikut dibayar, jadi putar lagu secukupnya lebih dulu. Pastikan juga aturannya sudah aktif, karena batch yang ditolak tidak dikirim ulang.

Pantau hasilnya pada baris `batch_result` di log oracle:

| Status | Arti |
|---|---|
| `SETTLED` | Royalti sudah dibagikan. Log memuat hash transaksi |
| `DUPLICATE` | Batch sudah pernah diproses, tidak dibayar lagi |
| `QUARANTINED` | Batch ditolak dan tidak dibayar. Alasannya ada di `reason`, lihat bagian 8 |

## 6. Skenario Lengkap dari Awal sampai Akhir

Skenario ini menghubungkan semua peran di atas dan dapat dipakai untuk memastikan sistem berjalan dengan benar.

| No. | Peran | Halaman | Langkah |
|---|---|---|---|
| 1 | Admin | Admin | Daftarkan artis, label, dan DSP bertarif 100, lalu isi pool 1.000.000 unit |
| 2 | Label | Karya | Daftarkan "Senja di Ganesha" (`IDA012600001`) |
| 3 | Label | Bagi Hasil | Ajukan aturan artis 60%, label 40%, mulai jam sekarang |
| 4 | Artis dan label | Bagi Hasil | Setujui aturan sampai statusnya *Aktif* |
| 5 | Pendengar | Katalog | Putar "Senja di Ganesha" satu kali, minimal 10 detik |
| 6 | Operator | Terminal | Jalankan `npm run backend:publish -- IDA012600001` |
| 7 | Artis dan label | Royalti Saya | Periksa saldo: artis 60 unit, label 40 unit |
| 8 | Auditor | Audit Settlement | Buka rincian batch dan log transaksinya |

Saldo berubah beberapa detik setelah langkah 6. Jika lagu diputar lebih dari sekali, saldonya menjadi kelipatan angka tersebut.

## 7. Menghentikan dan Mengulang

**Menghentikan.** Tekan `Ctrl+C` di terminal backend, oracle, dan frontend, lalu hentikan jaringan. Data tetap tersimpan.

```sh
docker compose -f .besu/compose.yml stop
```

**Melanjutkan.** Jalankan `docker compose -f .besu/compose.yml up -d`, lalu nyalakan lagi backend, oracle, dan frontend.

**Mengulang dari awal.** Hentikan semua layanan, lalu hapus jaringan beserta datanya. Seluruh transaksi dan saldo akan hilang.

```sh
docker compose -f .besu/compose.yml down
rm -rf .besu smart-contract/ignition/deployments oracle/data backend/data
```

Setelah itu, ulangi dari bagian 2.3, perbarui alamat kontrak di `backend/.env` dan `oracle/.env`, dan hapus data aktivitas setiap akun di MetaMask (**Settings → Developer tools → Delete activity and nonce data**) agar nomor transaksi (*nonce*) kembali sesuai.

## 8. Masalah yang Sering Muncul

Istilah seperti `BadSignature` pada tabel ini adalah isi `reason` di log oracle.

| Gejala | Penyebab dan solusi |
|---|---|
| "RPC Besu tidak terjangkau" | Jaringan belum hidup. Periksa `docker compose -f .besu/compose.yml ps` |
| "Kontrak tidak ditemukan di RPC" | Alamat kontrak lama. Ulangi `contract:export` dan `frontend:sync` |
| Peran di kanan atas tidak berubah setelah ganti akun | Akun itu belum terhubung. Klik **Connect** di bagian bawah MetaMask |
| Katalog tidak dapat dimuat | Backend belum berjalan, atau `PLAYBACK_API_URL` salah |
| `HTTP_401` | `DSP_API_KEY` di backend dan oracle berbeda |
| `UnknownDsp` | DSP belum didaftarkan Admin, atau ID-nya bukan `DSP01` |
| `NoActiveRule` | Karya belum terdaftar atau aturannya belum aktif. Aktifkan aturannya, lalu putar lagi pada jam berikutnya |
| `BadSignature` | Samakan `DSP_PRIVATE_KEY` di `backend/.env` dengan `signer` yang didaftarkan, dan periksa alamat kontraknya |
| `PoolInsufficient` | Pool DSP habis. Admin perlu mengisinya sebelum batch berikutnya |
| `DatabaseScopeMismatch` | Database milik jaringan lama. Hapus `oracle/data/` |
| Transaksi MetaMask tertahan setelah jaringan diulang | Di MetaMask, buka **Settings → Developer tools → Delete activity and nonce data** |
| `backend:publish` menampilkan "Tidak ada batch baru" | Belum ada pemutaran yang memenuhi 10 detik, atau karya sudah diterbitkan pada jam ini |
