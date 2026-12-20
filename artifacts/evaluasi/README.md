# Hasil Evaluasi (19–20 Desember 2026)

Data mentah untuk bagian Evaluation di paper. Cara menjalankan ulang ada di `docs/panduan-teknis.md`, bagian "Evaluasi".

| Berkas | Isi | Dipakai di paper |
|---|---|---|
| `e1-e3-besu.json` | Dataset, aturan, dan saldo kontrak per skenario, dari `evaluation/evaluate.ts` | Tabel IV, bagian IV-D |
| `e1-e3-pemeriksaan-python.csv` | Pembandingan saldo dengan kalkulator independen `evaluation/expected_payout.py` | Tabel IV |
| `e2-besu-blok2s.csv`, `e2-besu-blok1s.csv` | Gas dan latensi per ukuran batch di Besu | Tabel V, Gambar 4 |
| `e2-gas-hardhat-*.csv` | Gas di jaringan Hardhat untuk kedua kebijakan residu. Latensinya bukan latensi Besu | Pembanding |
| `e3-validator-besu.txt` | Pengiriman bersamaan, log antar-validator, dan validator mati | Bagian IV-D |
| `slither-ringkasan.txt` | Daftar temuan Slither | Bagian IV-D |

Cakupan tes kontrak: 97,59% baris dan 98,14% *statement*. Slither 0.11.6: 0 tinggi, 9 menengah, 4 rendah.
