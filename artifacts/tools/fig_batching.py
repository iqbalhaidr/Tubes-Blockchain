"""Membuat grafik batching dari hasil E2. Pemakaian: python3 fig_batching.py <hasil.csv>... <keluaran.png|.pdf>

Keluaran PDF (dipakai paper) memakai Times 8 pt sesuai panduan template IEEE.
"""
import csv
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

lines = [l for f in sys.argv[1:-1] for l in open(f) if l.strip() and not l.startswith("#")]
header = lines[0]
rows = sorted(csv.DictReader([header] + [l for l in lines if l != header]), key=lambda r: int(r["L"]))
L = [int(r["L"]) for r in rows]
gas = [int(r["gasPerLine"]) / 1000 for r in rows]
wait = [(l - 1) / 5 for l in L]  # Laju lima baris per jam.
PAPER = sys.argv[-1].endswith(".pdf")
SMALL, SIZE = (8, 8) if PAPER else (6.5, 7)
INK, MUTED, BLUE = "#0b0b0b", "#52514e", "#2a78d6"
plt.rcParams.update({"font.family": ["Times New Roman", "Liberation Serif"] if PAPER else ["Liberation Sans", "Arial", "DejaVu Sans"], "font.size": SIZE, "pdf.fonttype": 42, "text.color": INK, "axes.edgecolor": "#c3c2b7",
                     "xtick.color": MUTED, "ytick.color": MUTED, "axes.linewidth": .6})
fig, axes = plt.subplots(1, 2, figsize=(3.5, 1.75), dpi=600, layout="constrained")
x = range(len(L))
for ax, values, title, fmt in ((axes[0], gas, "Gas per baris (ribu)", "{:.0f}"), (axes[1], wait, "Waktu tunggu (jam)" if PAPER else "Waktu tunggu baris pertama (jam)", "{:.1f}")):
    bars = ax.bar(x, values, width=.68, color=BLUE)
    ax.bar_label(bars, [fmt.format(v).replace(".", ",") for v in values], padding=3, fontsize=SMALL, color=INK)
    ax.set_xticks(list(x), L)
    ax.set_xlabel("Ukuran batch L (baris)", color=MUTED)
    ax.set_title(title, fontsize=SIZE, loc="left", color=INK)
    ax.set_yticks([])
    ax.spines[["top", "right", "left"]].set_visible(False)
    ax.tick_params(length=0)
    ax.set_ylim(0, max(values) * 1.15)
axes[1].axhline(24, color=MUTED, lw=.8, ls=(0, (4, 2)))
axes[1].text(-.4, 25, "batas satu hari", fontsize=SMALL, color=MUTED, va="bottom")
fig.savefig(sys.argv[-1])
