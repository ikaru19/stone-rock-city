import json,glob,math,time,sys
from lipatan import *
from rute import R,telusur,XY,PJ,KX,KZ,lon0,lat0
def patokan():
    A=[]; ids={}
    for f in sorted(glob.glob(PJ+'docs/peta-besar/patokan/*.json')):
        for p in json.load(open(f)).get('places') or []:
            if not p.get('lon'): continue
            p['x']=(p['lon']-lon0)*KX; p['z']=-(p['lat']-lat0)*KZ; p['kec']=f.split('/')[-1][:-5]
            if p['id'] in ids: continue
            ids[p['id']]=1; A.append(p)
    return A
P=patokan()
RUAS=[]
for f in sorted(glob.glob(PJ+'docs/peta-besar/patokan/*.json')):
    for r in json.load(open(f)).get('roads') or []:
        try: a,b=[((float(q[0])-lon0)*KX,-(float(q[1])-lat0)*KZ) for q in (r['from'],r['to'])]
        except Exception: continue
        RUAS.append((a,b,'sign' in str(r.get('keep'))))
for q in R: telusur(q)
C=75; CX=int((X1-X0)/C)+1; CZ=int((Z1-Z0)/C)+1
def lin(t,x):
    if x>=t[0][0]: return t[0][1]
    for (a,b),(c,d) in zip(t,t[1:]):
        if x>=c: return d+(b-d)*(x-c)/(a-c)
    return t[-1][1]
# how much the north is shortened, by real z (going north)
UT=[(-1900,1),(-2300,.8),(-3400,.72),(-4900,.72),(-5750,.72),(-6300,.42),(-7000,.42),(-7700,.42),(-8300,.36),(-12500,.36),(-14500,.4),(-16500,.4)]
UX=[(-1900,1),(-3500,.95),(-5900,.85),(-7000,.55),(-9000,.42),(-16500,.42)]
PUNCAK={5:.98,4:.88,3:.76,2:.62,1:.5}; ISI=.45
def medan(puncak=PUNCAK,isi=ISI):
    s=[0.]*(CX*CZ); w=[0.]*(CX*CZ)
    def cap(x,z,r,v,b):
        i0=max(0,int((x-r-X0)/C)); i1=min(CX-1,int((x+r-X0)/C)+1); j0=max(0,int((z-r-Z0)/C)); j1=min(CZ-1,int((z+r-Z0)/C)+1)
        for j in range(j0,j1+1):
            for i in range(i0,i1+1):
                d=math.hypot(X0+i*C-x,Z0+j*C-z)/r
                if d<1:
                    k=j*CX+i; q=1-sm(.45,1,d); s[k]=max(s[k],v*q); w[k]=max(w[k],b*q)
    for q in R:
        n=q['n']; b={'main':6,'street':2.5}[q['kind']]; o=0
        for a,c in zip(n,n[1:]):
            A,B=XY[a],XY[c]; L=math.dist(A,B); m=int(L/60)+1
            for i in range(m): cap(A[0]+(B[0]-A[0])*i/m,A[1]+(B[1]-A[1])*i/m,190,0,b)
    for a,b,k in RUAS:
        L=math.dist(a,b); m=int(L/60)+1
        for i in range(m+1): cap(a[0]+(b[0]-a[0])*i/m,a[1]+(b[1]-a[1])*i/m,210,.82 if k else 0,4 if k else 0)
    for p in P:
        g=p.get('ground') or [30,30]; r=min(300,max(g)/2)+130; cap(p['x'],p['z'],r,puncak[p['importance']],3+2*p['importance'])
    return s,w
def ukuran_dari(s,w,isi=ISI):
    def f(x,z):
        i=min(CX-1,max(0,int(round((x-X0)/C)))); j=min(CZ-1,max(0,int(round((z-Z0)/C)))); k=j*CX+i; v=max(isi,s[k]); fz=lin(UT,z); fx=lin(UX,z)
        isiz=isi*(fz if z>-6000 else fz*.55)
        return max(isi*fx,s[k]*fx),max(isiz,s[k]*fz),.45+w[k]
    return f
# real place -> wanted place in the game, pull
TARIK=[((-1700,-541),(-1370,-390),9),((-4288,-2011),(-3480,-1460),12),((-3750,0),(-2900,-20),6),((1978,1800),(1450,1250),9),((5285,3746),(3730,2690),14),((6143,4404),(4310,3150),12),((7218,2863),(4740,2110),9),
 ((121,-910),(-30,-630),9),((130,-2060),(-5,-1430),9),((329,-3922),(65,-1980),9),((420,-4758),(100,-2340),7),((441,-5113),(110,-2520),9),((-200,-5700),(-300,-2870),5),((252,-6659),(40,-3080),9),
 ((170,-7650),(10,-3380),9),((-430,-8557),(-190,-3470),5),((-3,-9650),(-30,-3550),8),((250,-10700),(90,-3990),8),((560,-11000),(220,-4090),6),((140,-12240),(40,-4330),8),((592,-12839),(200,-4400),7),((980,-13500),(350,-4460),7),((520,-14000),(150,-4520),7),((419,-14982),(130,-4760),12),
 ((1373,4095),(1000,2740),9),((3751,4255),(2670,2950),9),((4459,5496),(3090,3680),7),((5332,277),(3700,310),9),((-1595,-1302),(-1270,-980),5),((-1346,-3488),(-930,-1880),5),((-3231,-1753),(-2660,-1250),4)]
if __name__=='__main__':
    t=time.time(); s,w=medan(); L=buat(ukuran_dari(s,w),TARIK); print('detik',round(time.time()-t,1)); print(periksa(L))
    for q in R:
        g=[L(*XY[n]) for n in q['n']]; G1=sum(math.dist(a,b) for a,b in zip(g,g[1:])); print(f"{q['id']:20s} asli {q['panjang']:6.0f} kita {G1:6.0f} {G1/q['panjang']:.2f}  {tuple(map(round,g[0]))} {tuple(map(round,g[-1]))}")
