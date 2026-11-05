import sys, html
OUT=sys.argv[1]
FONT='Arial, Helvetica, "Liberation Sans", sans-serif'
def esc(s): return html.escape(s, quote=False)
HEAD=lambda w,h: f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family='{FONT}'>
<defs>
<marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#000"/></marker>
<marker id="x" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1 L9 9 M9 1 L1 9" stroke="#000" stroke-width="1.8" fill="none"/></marker>
</defs>
<rect width="{w}" height="{h}" fill="#fff"/>
'''
def T(x,y,s,size=12,weight='normal',anchor='start',halo=False):
    h=' paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round"' if halo else ''
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="#000"{h}>{esc(s)}</text>\n'
def panel(x,y,w,h,title):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="#fafafa" stroke="#555" stroke-width="1" stroke-dasharray="5 3"/>\n'+T(x+8,y+15,title,12,'bold')
def box(x,y,w,h,title,sub=None):
    s=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="#e9e9e9" stroke="#000" stroke-width="1"/>\n'
    if sub:
        s+=T(x+w/2,y+h/2-3,title,12.5,'bold','middle')+T(x+w/2,y+h/2+12,sub,11.5,'normal','middle')
    else:
        s+=T(x+w/2,y+h/2+4,title,12.5,'bold','middle')
    return s
def line(pts,both=False,dash=False,end='a'):
    d=' '.join(f'{x},{y}' for x,y in pts)
    st=f' marker-start="url(#a)"' if both else ''
    da=' stroke-dasharray="5 3"' if dash else ''
    return f'<polyline points="{d}" fill="none" stroke="#000" stroke-width="1.2"{da}{st} marker-end="url(#{end})"/>\n'
# ---------- Fig 1
W,H=470,402
s=HEAD(W,H)
s+=panel(6,6,222,132,'Sisi pengguna')+panel(242,6,222,132,'Off-chain')
s+=box(16,28,202,38,'Web DApp (React)','transaksi, status, query, dasbor')
s+=box(16,92,202,38,'Wallet X.509','kunci privat di browser')
s+=line([(117,66),(117,92)],both=True)+T(124,83,'tanda tangan digest',11)
s+=box(252,28,202,38,'Mock DSP API','batch bertanda tangan Ed25519')
s+=box(252,92,202,38,'Layanan Oracle','validasi, retry, antrean serial')
s+=line([(353,66),(353,92)],both=True)+T(360,83,'poll REST',11)
s+=box(16,168,202,40,'Gateway API (Fastify)','offline signing, event via SSE')
s+=line([(117,138),(117,168)],both=True)+T(124,157,'HTTPS',11)
s+=panel(6,240,458,156,'')+T(456,255,'Fabric privat, kanal royalty-channel',12,'bold','end')
s+=box(16,264,216,46,'Peer + CouchDB + CA','Distributor, Label, Publisher, LMK')
s+=box(280,264,174,46,'Chaincode royalty-cc','aturan, dedup, settlement')
s+=box(16,346,216,42,'Ordering service','3 node Raft')
s+=box(280,346,174,42,'Ledger + world state','audit, riwayat saldo')
s+=line([(232,287),(280,287)],both=True)+T(256,281,'simulasi',11,anchor='middle')
s+=line([(84,310),(84,346)])+T(90,332,'transaksi',11)
s+=line([(168,346),(168,310)])+T(174,332,'blok',11)
s+=line([(232,310),(280,346)])+T(262,322,'commit',11)
s+=line([(117,208),(117,264)],both=True)+T(124,228,'gRPC',11)
s+=line([(353,138),(353,224),(200,224),(200,264)])+T(360,186,'SubmitBatch',11)+T(360,200,'(gRPC)',11)
s+='</svg>\n'
open(OUT+'/fig1-arsitektur.svg','w').write(s)
# ---------- Fig 2
W,H=470,470
XD,XO,XF,XA=46,168,322,424
s=HEAD(W,H)
for x,n in ((XD,'Mock DSP'),(XO,'Oracle'),(XF,'Fabric'),(XA,'Web DApp')):
    s+=f'<line x1="{x}" y1="34" x2="{x}" y2="{H-6}" stroke="#777" stroke-width="1"/>\n'
    s+=f'<rect x="{x-36}" y="8" width="72" height="26" rx="3" fill="#e9e9e9" stroke="#000"/>\n'+T(x,25,n,12,'bold','middle')
def msg(y,x1,x2,label,dash=False,end='a'):
    return line([(x1,y),(x2,y)],dash=dash,end=end)+T((x1+x2)/2,y-5,label,11.5,anchor='middle',halo=True)
def note(y,cx,w,a,b=None):
    h=32 if b else 20
    r=f'<rect x="{cx-w/2}" y="{y}" width="{w}" height="{h}" fill="#fff" stroke="#000" stroke-width="0.8"/>\n'
    r+=T(cx,y+13,a,11,anchor='middle')
    if b: r+=T(cx,y+26,b,11,anchor='middle')
    return r
def frame(x,y,w,h,tag):
    r=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" stroke="#333" stroke-width="0.9"/>\n'
    tw=7+6.1*len(tag)
    r+=f'<path d="M{x} {y} h{tw} v12 l-5 5 h-{tw-5} z" fill="#e9e9e9" stroke="#333" stroke-width="0.9"/>\n'+T(x+4,y+12.5,tag,10.5,'bold')
    return r
def elsediv(x,y,w,tag):
    return f'<line x1="{x}" y1="{y}" x2="{x+w}" y2="{y}" stroke="#333" stroke-width="0.9" stroke-dasharray="4 3"/>\n'+T(x+5,y+13,tag,10.5,'bold',halo=True)
s+=msg(56,XO,XD,'GET /v1/batches')
s+=frame(8,66,454,396,'alt: API gagal')
s+=msg(100,XD,XO,'5xx / timeout',dash=True,end='x')
s+=note(108,XO,176,'retry + backoff, URL cadangan,','tidak ada transaksi')
s+=elsediv(8,150,454,'else: API berhasil')
s+=msg(182,XD,XO,'payload + signature',dash=True)
s+=note(190,XO,176,'validasi skema + Ed25519,','masuk antrean serial')
s+=msg(244,XO,XF,'SubmitBatch(payload, signature)')
s+=note(252,XF,178,'cek peran, signature, batch~,','usage~, versi per periode')
s+=frame(100,294,362,160,'alt: data baru')
s+=msg(328,XF,XO,'endorsement 3 dari 4 org',dash=True)
s+=msg(348,XO,XF,'transaksi ke orderer')
s+=msg(368,XF,XO,'status commit VALID',dash=True)
s+=msg(388,XF,XA,'event BatchSettled',dash=True)
s+=elsediv(100,396,362,'else: data berulang')
s+=msg(430,XF,XO,'ERR_DUPLICATE_*',dash=True)
s+=T(XO+8,447,'selesai/karantina, state tetap',11,halo=True)
s+='</svg>\n'
open(OUT+'/fig2-settlement.svg','w').write(s)
print('ok')
