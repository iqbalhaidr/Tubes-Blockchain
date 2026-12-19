# Hasil Evaluasi (19–20 Desember 2026)

Data mentah untuk bagian Evaluation di paper. Cara menjalankan ulang ada di `README.md` utama, bagian "Pengujian dan Evaluasi".

| Berkas | Isi | Dipakai di paper |
|---|---|---|
| `e1-e3-besu.json` | Dataset, aturan, dan saldo kontrak per skenario, dari `scripts/evaluate.ts` | Tabel III, bagian IV-D |
| `e1-e3-pemeriksaan-python.csv` | Pembandingan saldo dengan kalkulator independen `scripts/expected_payout.py` | Tabel III |
| `e2-besu-blok2s.csv`, `e2-besu-blok1s.csv` | Gas dan latensi per ukuran batch di Besu | Tabel IV, Gambar 3 |
| `e2-gas-hardhat-*.csv` | Gas di jaringan Hardhat untuk kedua kebijakan residu. Latensinya bukan latensi Besu | Pembanding |
| `e3-validator-besu.txt` | Pengiriman bersamaan, log antar-validator, dan validator mati | Bagian IV-D |
| `slither-ringkasan.txt` | Daftar temuan Slither | Bagian IV-D |

Cakupan tes kontrak: 97,59% baris dan 98,14% *statement*. Slither 0.11.6: 0 tinggi, 9 menengah, 4 rendah.
