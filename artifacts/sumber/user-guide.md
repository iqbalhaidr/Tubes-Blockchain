# User Guide: Sistem Distribusi Royalti Musik

Kelompok 5, IF4035 Blockchain. Panduan ini menjelaskan cara memasang, men-*deploy*, dan memakai aplikasi untuk setiap peran.

## 1. Gambaran Singkat

Pendengar memutar lagu di aplikasi web. Backend mencatat pemutaran dan merekapnya per karya dan jam. Oracle mengirim rekap tersebut ke smart contract di jaringan privat Besu, lalu kontrak membagi royalti ke saldo setiap penerima sesuai aturan bagi hasil yang telah disetujui.

| Peran | Yang dilakukan | Perlu MetaMask |
|---|---|---|
| Pendengar | Memutar lagu | Tidak |
| Admin konsorsium (dipegang LMK) | Mendaftarkan partisipan dan DSP, mengisi pool, mengatur akun oracle | Ya |
| Label, Publisher, Distributor | Mendaftarkan karya, mengajukan aturan bagi hasil | Ya |
| Penerima royalti (Artis, Komposer, dan lainnya) | Menyetujui aturan, memantau saldo | Ya |
| Auditor (seluruh anggota) | Menelusuri settlement dan log transaksi | Tidak |
| Operator | Menjalankan jaringan, backend, dan oracle | Tidak |

Saldo pada aplikasi adalah unit simulasi, bukan uang nyata.

## 2. Proses Instalasi

### 2.1 Kebutuhan sistem

| Kebutuhan | Keterangan |
|---|---|
| Sistem operasi | Linux, macOS, atau Windows dengan Docker Desktop |
| Node.js | Versi 24.15 atau lebih baru, beserta npm |
| Docker | Dengan Docker Compose, untuk empat validator Besu |
| Browser | Chrome, Edge, Brave, atau Firefox dengan ekstensi MetaMask |
| Memori | Minimal 8 GB disarankan. Empat validator memakai sekitar 1,3 GB |
| Port kosong | 18545–18548 (Besu), 8080 (backend), 5173 (frontend) |

### 2.2 Memasang aplikasi

Semua perintah dijalankan dari folder utama repository.

```sh
git clone https://github.com/iqbalhaidr/Tubes-Blockchain.git
cd Tubes-Blockchain
npm ci
```

### 2.3 Menjalankan jaringan privat

```sh
npm run besu:generate
docker compose -f .besu/compose.yml up -d
docker compose -f .besu/compose.yml ps
```

Tunggu sampai keempat layanan (`distributor`, `label`, `publisher`, `lmk`) berstatus *healthy*, biasanya kurang dari satu menit.

## 3. Deployment

### 3.1 Smart contract

```sh
npm run contract:deploy     # jawab y saat diminta konfirmasi
npm run contract:export
```

Catat alamat kontrak yang ditampilkan. Alamat ini dipakai di dua langkah berikutnya.

### 3.2 Backend pemutaran

1. Salin `backend/.env.example` menjadi `backend/.env`.
2. Isi tiga nilai berikut:

| Variabel | Isi |
|---|---|
| `ROYALTY_CONTRACT_ADDRESS` | Alamat kontrak dari langkah 3.1 |
| `DSP_PRIVATE_KEY` | Hasil `node smart-contract/network/demo-accounts.mjs 11 --key` |
| `DSP_API_KEY` | Teks acak bebas, misalnya `demo-rahasia-123` |

3. Jalankan di terminal tersendiri:

```sh
npm run backend:start
```

Catat alamat `signer` pada baris log `backend_started`. Admin memerlukannya di bagian 5.1.

### 3.3 Oracle

1. Salin `oracle/.env.example` menjadi `oracle/.env`.
2. Isi tiga nilai berikut:

| Variabel | Isi |
|---|---|
| `ROYALTY_CONTRACT_ADDRESS` | Alamat kontrak dari langkah 3.1 |
| `ORACLE_PRIVATE_KEY` | Hasil `node smart-contract/network/demo-accounts.mjs 1 --key` |
| `DSP_API_KEY` | Sama persis dengan `backend/.env` |

3. Untuk demo, ubah `POLL_INTERVAL_MS` menjadi `2000` agar oracle memeriksa data setiap 2 detik. Nilai bawaannya 60 detik.
4. Jalankan di terminal tersendiri:

```sh
npm run oracle:start
```

Log `oracle_started` menandakan oracle terhubung ke jaringan dan memiliki izin mengirim batch.

### 3.4 Frontend

Salin `frontend/.env.example` menjadi `frontend/.env`, lalu jalankan di terminal tersendiri:

```sh
npm run frontend:sync
npm run frontend:dev
```

Buka `http://127.0.0.1:5173`. Indikator hijau "Besu · blok #…" di kiri atas menandakan aplikasi terhubung ke jaringan.

## 4. Menyiapkan MetaMask

1. Ambil kunci akun demo. Contoh untuk admin: `node smart-contract/network/demo-accounts.mjs 0 --key`.
2. Di MetaMask, buka menu akun, pilih **Add wallet**, lalu **Import an account**. Tempel kunci privat dan klik **Import**. Jangan pilih *Add account*, karena pilihan itu membuat akun baru.
3. Ulangi untuk akun lain yang diperlukan.
4. Di aplikasi, klik **Hubungkan MetaMask**, lalu klik **Connect** di MetaMask.
5. MetaMask menawarkan penambahan jaringan *Besu Konsorsium Royalti*. Klik **Confirm**. Jika tawaran itu tertutup, klik **Tambah / ganti ke jaringan Besu** di aplikasi.
6. Pada transaksi pertama, MetaMask dapat meminta **Connect** sekali lagi untuk jaringan yang baru ditambahkan. Setujui, lalu konfirmasi transaksinya.

| Indeks | Peran pada contoh panduan ini |
|---|---|
| 0 | Admin |
| 1 | Oracle (jangan dipakai di browser) |
| 2 | Artis |
| 4 | Label |
| 11 | Penanda tangan batch milik backend (tidak perlu diimpor) |

Untuk berganti peran, ganti akun aktif di MetaMask, lalu klik **Connect** di bagian bawah MetaMask jika akun itu berstatus *Not connected*. Peran akun tampil di kanan atas aplikasi.

> **Peringatan.** Kunci demo bersifat publik dan hanya untuk jaringan lokal. Jangan pernah mengirim aset nyata ke akun tersebut.

## 5. Penggunaan untuk Setiap Peran

Setiap kali mengirim transaksi, aplikasi menampilkan tahapannya: simulasi, menunggu MetaMask, menunggu blok, lalu berhasil atau gagal, lengkap dengan hash transaksi. Jika data tidak memenuhi syarat kontrak, pesan kesalahan muncul sebelum MetaMask terbuka.

### 5.1 Admin konsorsium

Buka halaman **Admin** dengan akun indeks 0.

1. **Daftarkan partisipan.** Isi alamat wallet, pilih peran, dan isi nama tampilan. Pada contoh ini daftarkan artis (indeks 2) dan label (indeks 4). Alamat akun didapat dengan `node smart-contract/network/demo-accounts.mjs <indeks>`.
2. **Daftarkan DSP.** Isi ID `DSP01`, nama, alamat `signer` dari log backend, tarif `100`, dan batas pemutaran per baris. ID, signer, dan tarif tidak dapat diubah setelah terdaftar, jadi periksa dulu sebelum mengirim.
3. **Isi pool DSP.** Pilih DSP dan jumlah unit. Pool berkurang setiap kali royalti dibagikan.
4. **Akun oracle** (opsional). Beri atau cabut izin akun oracle. Akun indeks 1 sudah memiliki izin sejak deployment.

![Halaman Admin](../screenshots/02-admin.png)

### 5.2 Label, Publisher, atau Distributor

**Mendaftarkan karya.** Buka halaman **Karya**, pilih lagu dari katalog, lalu klik **Kirim transaksi**. `workId` terisi otomatis dan harus sama dengan katalog agar pemutarannya dapat dibayar.

![Halaman Karya](../screenshots/03-karya.png)

**Mengajukan aturan bagi hasil.** Buka halaman **Bagi Hasil**:

1. Pilih karya dan waktu mulai berlaku. Bawaannya adalah jam sekarang.
2. Pilih penerima dan persentasenya. Totalnya harus 100%, dengan maksimal 16 penerima. Contoh: artis 60%, label 40%.
3. Pilih kebijakan sisa pembulatan. Pilihan bawaan membawa sisa ke pembagian berikutnya. Pilihan lain memberikan sisa kepada satu akun.
4. Klik **Ajukan aturan** dan setujui di MetaMask.

Aturan belum berlaku sampai semua penerima menyetujuinya. Untuk mengubah pembagian, ajukan versi baru. Versi lama tetap dipakai untuk pemutaran sebelum versi baru berlaku.

![Mengajukan aturan bagi hasil](../screenshots/04-bagi-hasil.png)

### 5.3 Penerima royalti (Artis, Komposer, Label, dan lainnya)

**Menyetujui aturan.** Buka halaman **Bagi Hasil**. Pada kartu *Menunggu persetujuan Anda*, periksa persentasenya, lalu klik **Setujui aturan**. Aturan menjadi *Aktif* setelah penerima terakhir menyetujui. Jika label juga menjadi penerima, label perlu menyetujui pula.

![Aturan yang sudah aktif](../screenshots/05-aturan-aktif.png)

**Memantau royalti.** Halaman **Royalti Saya** menampilkan saldo, grafik pertumbuhan, royalti per karya, dan riwayat setiap kredit. Klik hash transaksi untuk melihat buktinya di blockchain.

![Dasbor royalti artis](../screenshots/06-royalti.png)

### 5.4 Pendengar

1. Buka halaman **Katalog**. Tidak perlu login maupun MetaMask.
2. Klik **Putar** pada lagu yang diinginkan.
3. Pemutaran dihitung setelah lagu diputar minimal 10 detik. Satu kali menekan Putar dihitung paling banyak satu pemutaran.

![Katalog dan pemutar](../screenshots/01-katalog.png)

### 5.5 Auditor

Halaman **Audit Settlement** menampilkan setiap batch dari oracle. Klik **Rincian** pada satu baris untuk melihat jumlah pemutaran, versi aturan yang dipakai, dan pembagian per penerima. Halaman ini dapat dibuka tanpa wallet.

![Audit settlement](../screenshots/07-audit.png)

Klik hash transaksi untuk membuka **Detail Transaksi**, yang berisi status, nomor blok, gas, data yang dikirim, dan log event dari blockchain.

![Detail transaksi dan log event](../screenshots/08-transaksi.png)

### 5.6 Operator backend dan oracle

Batch terbit otomatis setiap kali jam UTC berganti. Untuk demo, terbitkan langsung:

```sh
npm run backend:publish -- IDA012600001
```

Perintah ini hanya dapat dipakai sekali per karya per jam, karena kontrak hanya menerima satu laporan untuk setiap karya dan jam. Pastikan aturan karya sudah aktif sebelum batch terbit.

Pantau hasilnya pada baris `batch_result` di log oracle:

| Status | Arti |
|---|---|
| `SETTLED` | Royalti sudah dibagikan. Log memuat hash transaksi |
| `DUPLICATE` | Batch sudah pernah diproses, tidak dibayar lagi |
| `QUARANTINED` | Batch ditolak. Lihat kolom `reason` |

## 6. Skenario Lengkap dari Awal sampai Akhir

1. Admin mendaftarkan artis, label, dan DSP bertarif 100, lalu mengisi pool 1.000.000 unit.
2. Label mendaftarkan `IDA012600001` dan mengajukan aturan artis 60%, label 40%.
3. Artis dan label menyetujui aturan sampai statusnya *Aktif*.
4. Pendengar memutar "Senja di Ganesha" minimal 10 detik.
5. Operator menjalankan `npm run backend:publish -- IDA012600001`.
6. Dalam beberapa detik, saldo artis menjadi 60 unit dan label 40 unit.

## 7. Menghentikan dan Mengulang

Tekan `Ctrl+C` di terminal backend, oracle, dan frontend, lalu hentikan jaringan. Data tetap tersimpan.

```sh
docker compose -f .besu/compose.yml stop
```

Jalankan lagi dengan `docker compose -f .besu/compose.yml up -d`, lalu nyalakan ketiga layanan.

Untuk memulai dari jaringan kosong, hentikan semua layanan, kemudian:

```sh
docker compose -f .besu/compose.yml down
rm -rf .besu smart-contract/ignition/deployments oracle/data backend/data
```

Ulangi dari bagian 2.3, perbarui alamat kontrak di `backend/.env` dan `oracle/.env`, dan hapus data aktivitas setiap akun di MetaMask (**Settings → Developer tools → Delete activity and nonce data**) agar nomor transaksi (*nonce*) kembali sesuai.

## 8. Masalah yang Sering Muncul

| Gejala | Penyebab dan solusi |
|---|---|
| "RPC Besu tidak terjangkau" | Jaringan belum hidup. Periksa `docker compose -f .besu/compose.yml ps` |
| "Kontrak tidak ditemukan di RPC" | Alamat kontrak lama. Ulangi `contract:export` dan `frontend:sync` |
| Peran di kanan atas tidak berubah setelah ganti akun | Akun itu belum terhubung. Klik **Connect** di bagian bawah MetaMask |
| Katalog tidak dapat dimuat | Backend belum berjalan, atau `PLAYBACK_API_URL` salah |
| Log oracle `HTTP_401` | `DSP_API_KEY` di backend dan oracle berbeda |
| `QUARANTINED` dengan alasan `NoActiveRule` | Karya belum terdaftar atau aturannya belum aktif. Batch itu tidak dikirim ulang, jadi aktifkan aturan sebelum jam pemutaran berikutnya |
| `QUARANTINED` dengan alasan `BadSignature` | Alamat `signer` yang didaftarkan, atau alamat kontrak di `backend/.env`, tidak sesuai |
| `QUARANTINED` dengan alasan `PoolInsufficient` | Pool DSP habis. Admin perlu mengisinya sebelum batch berikutnya |
| `DatabaseScopeMismatch` saat oracle dimulai | Database milik jaringan lama. Hapus `oracle/data/` |
| Transaksi MetaMask tertahan setelah jaringan diulang | Di MetaMask, buka **Settings → Developer tools → Delete activity and nonce data** |
| `backend:publish` menampilkan "Tidak ada batch baru" | Belum ada pemutaran yang memenuhi 10 detik, atau karya sudah diterbitkan pada jam ini |
