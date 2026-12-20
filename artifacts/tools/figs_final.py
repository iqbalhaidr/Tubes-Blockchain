"""Membuat Gambar 1 dan Gambar 2 versi final (backend pemutaran menggantikan Mock DSP).

Pemakaian: python3 figs_final.py <folder-output> [--paper]
Hasilnya berkas SVG. Dengan --paper, label memakai Times yang lebih besar (mendekati 8 pt di satu kolom IEEE)
dan hasilnya juga dicetak ke PDF vektor lewat google-chrome.
"""
import html
import os
import subprocess
import sys
import tempfile

OUT = sys.argv[1]
PAPER = "--paper" in sys.argv
FONT = '"Times New Roman", "Liberation Serif", serif' if PAPER else 'Arial, Helvetica, "Liberation Sans", sans-serif'
SCALE = 1.2 if PAPER else 1


def esc(s):
    return html.escape(s, quote=False)


def save(name, svg, w, h):
    open(f"{OUT}/{name}.svg", "w").write(svg)
    if not PAPER:
        return
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False) as f:
        f.write(f"<style>@page{{size:{w}px {h}px;margin:0}}body{{margin:0}}svg{{display:block}}</style>{svg}")
    subprocess.run(["google-chrome", "--headless", "--disable-gpu", "--no-pdf-header-footer",
                    f"--print-to-pdf={OUT}/{name}.pdf", "file://" + f.name], check=True, stderr=subprocess.DEVNULL)
    os.unlink(f.name)
    os.unlink(f"{OUT}/{name}.svg")


def head(w, h):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family='{FONT}'>
<defs>
<marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#000"/></marker>
<marker id="x" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1 L9 9 M9 1 L1 9" stroke="#000" stroke-width="1.8" fill="none"/></marker>
</defs>
<rect width="{w}" height="{h}" fill="#fff"/>
'''


def T(x, y, s, size=12, weight='normal', anchor='start', halo=False):
    h = ' paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round"' if halo and not PAPER else ''
    if halo and PAPER:  # Kotak putih, karena stroke membuat teks tercetak ganda di PDF.
        w = len(s) * size * SCALE * 0.43
        left = {"start": x, "middle": x - w / 2, "end": x - w}[anchor]
        return f'<rect x="{left:g}" y="{y - size * SCALE * 0.8:g}" width="{w:g}" height="{size * SCALE:g}" fill="#fff"/>\n' + T(x, y, s, size, weight, anchor)
    return f'<text x="{x}" y="{y}" font-size="{size * SCALE:g}" font-weight="{weight}" text-anchor="{anchor}" fill="#000"{h}>{esc(s)}</text>\n'


def panel(x, y, w, h, title):
    r = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="#fafafa" stroke="#555" stroke-width="1" stroke-dasharray="5 3"/>\n'
    return r + (T(x + 8, y + 15, title, 12, 'bold') if title else '')


def box(x, y, w, h, title, sub=None):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="#e9e9e9" stroke="#000" stroke-width="1"/>\n'
    if sub:
        s += T(x + w / 2, y + h / 2 - 3, title, 12.5, 'bold', 'middle') + T(x + w / 2, y + h / 2 + 12, sub, 11.5, 'normal', 'middle')
    else:
        s += T(x + w / 2, y + h / 2 + 4, title, 12.5, 'bold', 'middle')
    return s


def line(pts, both=False, dash=False, end='a', noend=False):
    d = ' '.join(f'{x},{y}' for x, y in pts)
    st = ' marker-start="url(#a)"' if both else ''
    da = ' stroke-dasharray="5 3"' if dash else ''
    en = '' if noend else f' marker-end="url(#{end})"'
    return f'<polyline points="{d}" fill="none" stroke="#000" stroke-width="1.2"{da}{st}{en}/>\n'


# ---------- Gambar 1
W, H = 470, 372
s = head(W, H)
s += panel(6, 6, 222, 132, 'Sisi pengguna') + panel(242, 6, 222, 132, 'Off-chain')
s += box(16, 28, 202, 38, 'Web DApp (React, wagmi)', 'transaksi, status, query, dasbor')
s += box(16, 92, 202, 38, 'MetaMask', 'kunci privat pengguna')
s += line([(117, 66), (117, 92)], both=True) + T(124, 83, 'minta tanda tangan', 11)
s += box(252, 28, 202, 38, 'Backend Pemutaran (DSP)', 'audio, rekap, batch EIP-712')
s += box(252, 92, 202, 38, 'Layanan Oracle', 'validasi, retry, antrean serial')
s += line([(353, 66), (353, 92)], both=True) + T(360, 83, 'poll REST', 11)
s += line([(218, 47), (252, 47)], both=True) + T(235, 41, 'audio', 10.5, anchor='middle', halo=True)

s += panel(6, 188, 458, 178, '') + T(235, 205, 'Private Ethereum: Besu, QBFT', 12, 'bold', 'middle')
xs = [16, 128, 240, 352]
for x, n in zip(xs, ['LMK', 'Label', 'Publisher', 'Distributor']):
    s += box(x, 214, 102, 38, n, 'validator')

s += line([(67, 138), (67, 214)], both=True) + T(74, 160, 'JSON-RPC:', 11) + T(74, 174, 'query, transaksi', 11)
s += line([(403, 138), (403, 214)]) + T(396, 160, 'submitBatch', 11, anchor='end') + T(396, 174, '(JSON-RPC)', 11, anchor='end')

s += line([(67, 252), (67, 266), (403, 266), (403, 252)], noend=True)
s += line([(179, 252), (179, 266)], noend=True) + line([(291, 252), (291, 266)], noend=True)
s += T(235, 279, 'konsensus QBFT: blok final jika 3 dari 4 menandatangani', 11, anchor='middle', halo=True)

s += box(16, 304, 216, 50, 'Kontrak RoyaltyDistribution', 'aturan, dedup, settlement')
s += box(290, 304, 164, 50, 'Blok dan log event', 'audit, riwayat saldo')
s += line([(124, 284), (124, 304)]) + T(131, 298, 'eksekusi EVM', 11)
s += line([(232, 329), (290, 329)]) + T(261, 323, 'event', 11, anchor='middle')
s += '</svg>\n'
save('fig1-arsitektur-final', s, W, H)

# ---------- Gambar 2
W, H = 470, 470
HW = 40 if PAPER else 36
XD, XO, XF, XA = 46, 168, 322, 424
s = head(W, H)
for x, n in ((XD, 'Backend'), (XO, 'Oracle'), (XF, 'Besu'), (XA, 'Web DApp')):
    s += f'<line x1="{x}" y1="34" x2="{x}" y2="{H-6}" stroke="#777" stroke-width="1"/>\n'
    s += f'<rect x="{x-HW}" y="8" width="{2*HW}" height="26" rx="3" fill="#e9e9e9" stroke="#000"/>\n' + T(x, 25, n, 12, 'bold', 'middle')


def msg(y, x1, x2, label, dash=False, end='a'):
    return line([(x1, y), (x2, y)], dash=dash, end=end) + T((x1 + x2) / 2, y - 5, label, 11.5, anchor='middle', halo=True)


def note(y, cx, w, a, b=None):
    h = 32 if b else 20
    r = f'<rect x="{cx-w/2}" y="{y}" width="{w}" height="{h}" fill="#fff" stroke="#000" stroke-width="0.8"/>\n'
    r += T(cx, y + 13, a, 11, anchor='middle')
    if b:
        r += T(cx, y + 26, b, 11, anchor='middle')
    return r


def frame(x, y, w, h, tag):
    r = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" stroke="#333" stroke-width="0.9"/>\n'
    tw = 7 + 6.1 * len(tag)
    r += f'<path d="M{x} {y} h{tw} v12 l-5 5 h-{tw-5} z" fill="#e9e9e9" stroke="#333" stroke-width="0.9"/>\n' + T(x + 4, y + 12.5, tag, 10.5, 'bold')
    return r


def elsediv(x, y, w, tag):
    return f'<line x1="{x}" y1="{y}" x2="{x+w}" y2="{y}" stroke="#333" stroke-width="0.9" stroke-dasharray="4 3"/>\n' + T(x + 5, y + 13, tag, 10.5, 'bold', halo=True)


s += msg(56, XO, XD, 'GET /v1/batches')
s += frame(8, 66, 454, 396, 'alt: API gagal')
s += msg(100, XD, XO, '5xx / timeout', dash=True, end='x')
s += note(108, XO, 176, 'retry + backoff, URL cadangan,', 'tidak ada transaksi')
s += elsediv(8, 150, 454, 'else: API berhasil')
s += msg(182, XD, XO, 'batch + signature', dash=True)
s += note(190, XO, 176, 'validasi skema + EIP-712,', 'masuk antrean serial')
s += msg(244, XO, XF, 'submitBatch(batch, sig)')
s += note(252, XF, 178, 'cek peran, signature, batchId,', 'usageKey, versi per periode')
s += frame(100, 294, 362, 160, 'alt: data baru')
s += note(300, XF, 178, 'kredit saldo, blok final', '(3 dari 4 validator)')
s += msg(356, XF, XO, 'receipt status 1', dash=True)
s += msg(378, XF, XA, 'event BatchSettled', dash=True)
s += elsediv(100, 396, 362, 'else: data berulang')
s += msg(430, XF, XO, 'revert Duplicate*', dash=True)
s += T(XO + 8, 447, 'dicatat, saldo tetap' if PAPER else 'selesai/karantina, state tetap', 11, halo=True)
s += '</svg>\n'
save('fig2-settlement-final', s, W, H)
print('ok')
