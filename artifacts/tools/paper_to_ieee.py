"""Mengubah naskah paper Markdown menjadi LaTeX IEEEtran dua kolom.

Pemakaian: python3 paper_to_ieee.py paper.md keluaran.tex
Kompilasi: tectonic keluaran.tex (gambar dicari relatif terhadap folder keluaran)
"""
import re
import sys

src = open(sys.argv[1]).read().split("\n## Catatan untuk tim")[0]
UNI = {"×": r"$\times$", "∈": r"$\in$", "≥": r"$\geq$", "≤": r"$\leq$", "−": "$-$", "±": r"$\pm$", "⌊": r"$\lfloor$", "⌋": r"$\rfloor$",
       "Σ": r"$\Sigma$", "ᵢ": r"$_i$", "→": r"$\to$", "–": "--", "·": r"$\cdot$", "≈": r"$\approx$", "’": "'"}


def inline(s):
    codes = []
    s = re.sub(r"`([^`]+)`", lambda m: codes.append(m[1]) or f"\x00{len(codes)-1}\x00", s)
    s = s.replace("\\", r"\textbackslash ")
    s = re.sub(r"([&%$#_{}])", r"\\\1", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"\\textbf{\1}", s)
    s = re.sub(r"\*(.+?)\*", r"\\textit{\1}", s)
    s = re.sub(r'"([^"]*)"', r"``\1''", s)
    for a, b in UNI.items():
        s = s.replace(a, b)
    s = re.sub(r"https?://\S+", lambda m: r"\url{" + m[0].replace(r"\_", "_").rstrip(".") + "}", s)

    def code(m):
        c = re.sub(r"([&%$#_{}])", r"\\\1", codes[int(m[1])])
        return r"\texttt{" + re.sub(r"(?<=[a-z/?])(?=[A-Z/?])|(?<=\\&)", r"\\allowbreak ", c) + "}"
    return re.sub("\x00(\\d+)\x00", code, s)


lines = src.split("\n")
title, i = lines[0][2:], 1
author = [l for l in lines[1:lines.index("## Abstract")] if l.strip()]
out = [r"\documentclass[conference]{IEEEtran}", r"\usepackage{graphicx,url,amsmath,amssymb,tabularx,booktabs,array}",
       r"\usepackage{fontspec}\setmainfont{texgyretermes}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]", r"\hyphenation{peng-i-ri-man pem-ba-yar-an settle-ment block-chain pem-ban-ding peng-um-pul-an}",
       r"\renewcommand{\abstractname}{Abstract}", r"\sloppy", r"\begin{document}", r"\title{" + inline(title) + "}",
       r"\author{\IEEEauthorblockN{" + inline(author[0]) + r"}\IEEEauthorblockA{" + inline(author[1]) + "}}", r"\maketitle"]
i = lines.index("## Abstract")
caption, number, refs = None, 0, False
while i < len(lines):
    l = lines[i]
    if l == "## Abstract":
        out.append(r"\begin{abstract}")
    elif l.startswith("**Keywords:**"):
        out += [r"\end{abstract}", r"\begin{IEEEkeywords}", inline(l[13:].strip()), r"\end{IEEEkeywords}"]
    elif l == "## References":
        refs = True
        out.append(r"\begin{thebibliography}{00}\footnotesize")
    elif refs and (m := re.match(r"\[(\d+)\] (.*)", l)):
        out.append(rf"\bibitem{{r{m[1]}}} " + inline(m[2]))
    elif l.startswith("## "):
        out.append(r"\section{" + inline(l[3:]) + "}")
    elif l.startswith("### "):
        out.append(r"\subsection{" + inline(re.sub(r"^[A-Z]\. ", "", l[4:])) + "}")
    elif m := re.match(r"\*\*Tabel [IVX]+\. (.+)\*\*$", l):
        caption = m[1]
    elif l.startswith("|"):
        rows = []
        while i < len(lines) and lines[i].startswith("|"):
            rows.append([c.strip() for c in lines[i].strip("|").split("|")])
            i += 1
        head, body = rows[0], rows[2:]
        n, wide = len(head), len(head) > 6
        numeric = [all(re.fullmatch(r"[\d.,–-]+%?", r[c]) for r in body) for c in range(n)]
        spec = "".join("r" if numeric[c] else r">{\raggedright\arraybackslash}X" for c in range(n))
        env = "table*" if wide else "table"
        out += [rf"\begin{{{env}}}[t]", rf"\caption{{{inline(caption or '')}}}", r"\centering\footnotesize\setlength{\tabcolsep}{3pt}",
                rf"\begin{{tabularx}}{{{r'\textwidth' if wide else r'\columnwidth'}}}{{{spec}}}", r"\toprule",
                " & ".join(r"\textbf{" + inline(h) + "}" for h in head) + r" \\", r"\midrule"]
        out += [" & ".join(inline(c) for c in r) + r" \\" for r in body]
        out += [r"\bottomrule", r"\end{tabularx}", rf"\end{{{env}}}", ""]
        continue
    elif m := re.match(r"!\[Gambar \d+\. (.+)\]\((.+)\)", l):
        number += 1
        width = r"0.86\columnwidth" if number == 2 else r"\columnwidth"
        out += [r"\begin{figure}[t]", r"\centering", rf"\includegraphics[width={width}]{{{m[2]}}}", rf"\caption{{{inline(m[1])}}}", r"\end{figure}"]
    elif l.startswith("```"):
        block = []
        i += 1
        while not lines[i].startswith("```"):
            block.append(lines[i])
            i += 1
        out += [r"{\footnotesize\begin{verbatim}"] + block + [r"\end{verbatim}}"]
    elif l != "---":
        out.append(inline(l))
    i += 1
out += [r"\end{thebibliography}", r"\end{document}"]
open(sys.argv[2], "w").write("\n".join(out))
