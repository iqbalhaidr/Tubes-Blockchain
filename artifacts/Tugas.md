Orang A
Komponen: Frontend Web
Penjelasan: Buat katalog dan pemutar audio tanpa login. Integrasikan MetaMask dan pengecekan jaringan Besu. Buat halaman admin, pendaftaran karya, pengajuan dan persetujuan bagi hasil, serta dasbor saldo dan riwayat royalti. Tampilkan status dan hash transaksi.

Orang B
Komponen: Backend Pemutaran
Penjelasan: Hubungkan file audio ke workId dan sajikan audio melalui sesi yang divalidasi server. Catat satu pemutaran per sesi yang memenuhi syarat. Rekap pemutaran per karya dan periode, lalu sediakan batch bertanda tangan melalui API untuk oracle.

Orang C
Komponen: Oracle dan Integrasi Blockchain
Penjelasan: Tarik dan validasi batch, kirim ke smart contract yang sudah ada, tangani retry, dan catat hasil transaksi. Siapkan ABI serta konfigurasi Besu untuk integrasi. Uji alur sampai kredit muncul di dasbor dan tulis panduan menjalankan aplikasi serta langkah deployment.