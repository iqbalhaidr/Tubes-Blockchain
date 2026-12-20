"""Menyambung semua klip video di satu folder menjadi video-final.mp4.

Pemakaian: uv run --with imageio-ffmpeg tools/gabung_video.py <folder>
Klip adalah berkas video yang namanya diawali angka. Urutannya mengikuti nama:
1-julius.mp4, 2-luqman.mp4, 3a-iqbal.mp4, 3b-iqbal.mp4, 4-luqman.mp4.
"""
import pathlib
import re
import subprocess
import sys

import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
EKSTENSI = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}
BATAS_DETIK = 25 * 60


def mmss(detik):
    return f"{int(detik) // 60:02d}:{int(detik) % 60:02d}"


def urutan(p):
    angka, sisa = re.match(r"(\d+)(.*)", p.name).groups()
    return int(angka), sisa.lower()


def periksa(p):
    info = subprocess.run([FFMPEG, "-hide_banner", "-i", str(p)], capture_output=True, text=True, errors="replace").stderr
    durasi = re.search(r"Duration: (\d+):(\d+):([\d.]+)", info)
    if not durasi or "Video:" not in info:
        sys.exit(f"{p.name}: bukan video yang bisa dibaca. Unduh ulang atau ekspor ke MP4.")
    if "Audio:" not in info:
        sys.exit(f"{p.name}: tidak ada suara. Periksa mikrofon, lalu rekam ulang.")
    jam, menit, detik = durasi.groups()
    return int(jam) * 3600 + int(menit) * 60 + float(detik)


if len(sys.argv) != 2:
    sys.exit(__doc__)
folder = pathlib.Path(sys.argv[1]).expanduser()
if not folder.is_dir():
    sys.exit(f"Folder tidak ditemukan: {folder}")
klip = sorted((p for p in folder.iterdir() if p.suffix.lower() in EKSTENSI and p.name[0] in "0123456789"), key=urutan)
if not klip:
    sys.exit(f"Tidak ada klip berawalan angka di {folder}")

print("Urutan klip:")
total = 0.0
for p in klip:
    durasi = periksa(p)
    print(f"  {mmss(total)}  {p.name}  ({mmss(durasi)})")
    total += durasi
print(f"Total {mmss(total)}")
if total > BATAS_DETIK:
    print("PERINGATAN: melebihi batas 25 menit.")

# Samakan ukuran gambar, frame rate, dan volume supaya klip dari laptop berbeda bisa disambung.
bagian = []
for i in range(len(klip)):
    bagian.append(
        f"[{i}:v:0]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,"
        f"setsar=1,fps=30:start_time=0,format=yuv420p[v{i}];"
        f"[{i}:a:0]aresample=async=1:first_pts=0,loudnorm=I=-16:TP=-1.5,"
        f"aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a{i}];"
    )
sambung = "".join(f"[v{i}][a{i}]" for i in range(len(klip)))
filter_ = "".join(bagian) + f"{sambung}concat=n={len(klip)}:v=1:a=1[v][a]"

hasil = folder / "video-final.mp4"
perintah = [FFMPEG, "-hide_banner", "-loglevel", "error", "-stats", "-y"]
for p in klip:
    perintah += ["-i", str(p)]
perintah += ["-filter_complex", filter_, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast",
             "-crf", "21", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(hasil)]
if subprocess.run(perintah).returncode:
    sys.exit("Penggabungan gagal. Lihat pesan di atas.")
print(f"Selesai: {hasil} ({mmss(periksa(hasil))})")
