"""Pemeriksaan sifat kebijakan residu (bukan evaluasi sistem)."""
import itertools, random
T=10000
def designated(lines,b,idx=0):
    p=[0]*len(b)
    for g in lines:
        s=[g*x//T for x in b]; r=g-sum(s); s[idx]+=r
        p=[a+c for a,c in zip(p,s)]
    return p
def carry(lines,b):
    c=0; paid=[0]*len(b)
    for g in lines:
        c+=g
        t=[c*x//T for x in b]
        assert all(ti>=pi for ti,pi in zip(t,paid))
        paid=t
    return paid,c-sum(paid),c
rng=random.Random(20261105)
rules=[[5000,3000,2000],[3334,3333,3333],[2500,2500,2000,1500,1000,500],[1667,1667,1667,1667,1666,1666],[9999,1],[1,1,9998]]
checks=0
for _ in range(200000):
    b=rng.choice(rules); n=rng.randint(1,12)
    lines=[rng.choice([1,2,3,5,7,9,11,rng.randint(1,10**6)]) for _ in range(n)]
    p,d,c=carry(lines,b)
    assert sum(p)+d==c
    assert 0<=d<=len(b)-1
    # deviasi terhadap ideal < 1 unit
    assert all(0<=c*x/T-pi<1 for x,pi in zip(b,p))
    # tidak bergantung urutan
    sh=lines[:]; rng.shuffle(sh)
    assert carry(sh,b)[0]==p
    assert designated(sh,b)==designated(lines,b)
    assert sum(designated(lines,b))==c
    checks+=1
print("sifat lolos untuk",checks,"kasus acak")
print("contoh G=7 lalu G=3, bps 5000/3000/2000")
print(" floor per baris G=7:",[7*x//T for x in [5000,3000,2000]])
print(" DESIGNATED (akun 1):",designated([7],[5000,3000,2000]),designated([7,3],[5000,3000,2000]))
print(" CARRY:",carry([7],[5000,3000,2000]),carry([7,3],[5000,3000,2000]))
b=[3334,3333,3333]; L=[1]*1000
print("drift 1000 baris G=1 bps 3334/3333/3333: ideal",[1000*x/T for x in b]," DESIGNATED",designated(L,b)," CARRY",carry(L,b))
b=[1667,1667,1667,1667,1666,1666]; L=[1]*1000
print("drift 1000 baris G=1 6 penerima: ideal",[1000*x/T for x in b]," DESIGNATED",designated(L,b)," CARRY",carry(L,b))
# overflow: bound intermediate
print("2^64-1 * 10000 butuh bit:", ((2**64-1)*10000).bit_length())
# anggaran waktu RQ2
tot=240
for bt,lab in ((2.0,'2s'),(0.5,'500ms')):
    s=sum((tot/L)*bt for L in (1,5,20,60,120,240)); print("estimasi serial BatchTimeout",lab,"per rep (s):",round(s))
print("baris per jam=5; penundaan pengumpulan maksimum per L (jam):",{L:round((L-1)/5,1) for L in (1,5,20,60,120,240)})
