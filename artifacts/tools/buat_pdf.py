"""Membuat tiga PDF final: Excel dan User Guide dari sumber/, paper dari paper/paper.tex (template IEEE).

Pemakaian: uv run --with markdown tools/buat_pdf.py [excel] [paper] [user-guide]
Excel dan User Guide memerlukan google-chrome. Paper memerlukan tectonic di PATH atau di variabel TECTONIC.
"""
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "sumber"
NAMES = {"excel": "[Excel]", "paper": "[Paper]", "user-guide": "[User Guide]"}
CSS = """
@page { size: A4; margin: 18mm 17mm 18mm 17mm; @bottom-center { content: counter(page); font: 9pt Arial, sans-serif; color: #555; } }
body { font: 10pt/1.45 Arial, "Liberation Sans", sans-serif; color: #111; }
h1 { font-size: 18pt; line-height: 1.2; margin: 0 0 10pt; }
h2 { font-size: 13.5pt; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1px solid #bbb; }
h3 { font-size: 11pt; margin: 13pt 0 5pt; }
h1, h2, h3 { break-after: avoid; }
p, ul, ol { margin: 0 0 7pt; } li { margin-bottom: 2pt; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0 10pt; font-size: 9pt; }
th, td { border: 1px solid #bbb; padding: 4pt 6pt; text-align: left; vertical-align: top; }
th { background: #eef0f4; } tr { break-inside: avoid; } thead { display: table-header-group; }
code { font: 8.5pt "DejaVu Sans Mono", monospace; background: #f3f3f3; padding: 0 2pt; overflow-wrap: break-word; }
li code { white-space: nowrap; } td:first-child { min-width: 14mm; } td code { white-space: normal; }
p:has(> strong:only-child) { break-after: avoid; }
pre { background: #f3f3f3; padding: 7pt 9pt; white-space: pre-wrap; break-inside: avoid; margin: 0 0 9pt; } pre code { padding: 0; }
img { display: block; max-width: 100%; max-height: 102mm; margin: 6pt auto 10pt; border: 1px solid #ccc; } p:has(> img) { break-inside: avoid; }
blockquote { margin: 0 0 9pt; padding: 6pt 10pt; border-left: 3px solid #c77700; background: #fff7e8; } blockquote p { margin: 0; }
a { color: #1a4fa0; }
"""
CSS_USER_GUIDE = """
body { counter-reset: gambar; }
h1 { margin-bottom: 4pt; } h1 + p { font-size: 12pt; font-weight: bold; } h1 + p + p { color: #444; }
figure { margin: 6pt 0 11pt; break-inside: avoid; text-align: center; } figure img { margin: 0 auto 4pt; max-height: 74mm; }
figcaption { font-size: 9pt; color: #444; } figcaption::before { counter-increment: gambar; content: "Gambar " counter(gambar) ". "; font-weight: bold; }
p:has(+ pre, + table, + ol, + figure) { break-after: avoid; } p, li { orphans: 3; widows: 3; } li, table { break-inside: avoid; }
"""


def gambar(match):
    """Gambar menjadi figure bernomor. Judul "atas-bawah" pada Markdown menentukan baris piksel yang ditampilkan."""
    alt, src, crop = match.groups()
    top, bottom = crop.split("-") if crop else (0, 0)
    style = f" style='object-view-box: inset({top}px 0 calc(100% - {bottom}px) 0)'" if crop else ""
    return f"<figure><img src='{src}' alt='{alt}'{style}><figcaption>{alt}</figcaption></figure>"


def html_pdf(name, target):
    import markdown
    body = markdown.markdown((SRC / f"{name}.md").read_text(), extensions=["tables", "fenced_code", "sane_lists", "nl2br"])
    css = CSS
    if name == "user-guide":
        css += CSS_USER_GUIDE
        body = re.sub(r'<p><img alt="([^"]*)" src="([^"]*)"(?: title="([^"]*)")? /></p>', gambar, body)
    title = target.stem
    with tempfile.NamedTemporaryFile("w", suffix=".html", dir=SRC, delete=False) as f:
        f.write(f"<!doctype html><html lang='id'><meta charset='utf-8'><title>{title}</title><style>{css}</style><body>{body}")
    try:
        subprocess.run(["google-chrome", "--headless", "--disable-gpu", "--no-pdf-header-footer", "--generate-pdf-document-outline", f"--print-to-pdf={target}",
                        pathlib.Path(f.name).as_uri()], check=True, stderr=subprocess.DEVNULL)
    finally:
        os.unlink(f.name)


def paper_pdf(target):
    with tempfile.TemporaryDirectory() as out:
        subprocess.run([os.environ.get("TECTONIC", "tectonic"), "-o", out, "paper.tex"], check=True, cwd=ROOT / "paper")
        shutil.copyfile(pathlib.Path(out) / "paper.pdf", target)


for name in sys.argv[1:] or NAMES:
    target = ROOT / f"{NAMES[name]} Laporan - Tugas Besar IF4035 Blockchain - Kel. 5.pdf"
    paper_pdf(target) if name == "paper" else html_pdf(name, target)
    print("selesai:", target.name)
