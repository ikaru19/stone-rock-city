"""Checks peta.json against the real network, reading only the file and the open map: python3 cek_padat.py peta.json"""
import json,sys,math,collections
from jaringan import W,XY
from garis import pan,rata,di,dekat_garis,Peta2
from tulis import waktu
M=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'peta.json')); R=M['roads']; BY={r['id']:r for r in R}; D=math.dist
rute=[r for r in R if r['utama']]
# ---- real line of every main road again from the open map: the ways of the road, projected
import rute as RT
for q in RT.R: RT.telusur(q)
ASLI={q['id']:[XY[n] for n in q['n']] for q in RT.R}
# ---- junctions: shared corners
at=collections.defaultdict(set)
for r in R:
    for i,p in enumerate(r['pts']): at[tuple(p)].add(r['id'])
def simpang(r):
    S=pan(r['pts']); o=[]
    for i,p in enumerate(r['pts']):
        for b in at[tuple(p)]:
            if b!=r['id']: o.append((S[i],b,i))
    return o
gant=[]; 
for r in R:
    for e,k in ((r['pts'][0],0),(r['pts'][-1],-1)):
        if len(at[tuple(e)])<2:
            d=min((dekat_garis(o['pts'],e)[0],o['id']) for o in R if o is not r) if True else 0
            if d[0]<14: gant.append((r['id'],k,round(d[0],1),d[1]))
print('ujung yang hampir menempel tapi tidak tersambung:',len(gant),gant[:12])
# ---- connected?
adj=collections.defaultdict(set)
for v in at.values():
    for a in v: adj[a]|=v
for k in M['kotaLama']: adj['KOTA'].add(k['jalanId']); adj[k['jalanId']].add('KOTA')
seen={'KOTA'}; st=['KOTA']
while st:
    a=st.pop()
    for b in adj[a]:
        if b not in seen: seen.add(b); st.append(b)
print('jalan yang tidak tersambung ke kota:',[r['id'] for r in R if r['id'] not in seen])
# ---- order of junctions
def sisi(r,b,i):
    q=BY[b]['pts']; p=r['pts']; j=[k for k,x in enumerate(q) if tuple(x)==tuple(p[i])]
    a=p[max(0,i-1)]; c=p[min(len(p)-1,i+1)]; s=set()
    for k in j:
        for n in (k-1,k+1):
            if 0<=n<len(q):
                v=(c[0]-a[0])*(q[n][1]-p[i][1])-(c[1]-a[1])*(q[n][0]-p[i][0]); s.add('kanan' if v>0 else 'kiri')
    return s
tot=bad=sb=0; lines=[]
for r in rute:
    A=ASLI[r['id']]; o=[]
    for s,b,i in simpang(r):
        # where that same corner is in the real world, measured along the real road
        rp=r['titikAsli'][i]; q=BY[b]; k=min((k for k,x in enumerate(q['pts']) if tuple(x)==tuple(r['pts'][i])),default=None); rb=q['titikAsli'][k] if k is not None else rp
        d,sr,_=dekat_garis(A,rb); 
        # side in the real world
        n=k+1 if k==0 else k-1 if k==len(q['pts'])-1 else None; sd=None
        if n is not None and len(q['pts'])>2:
            m=q['titikAsli'][min(len(q['pts'])-1,2)] if k==0 else q['titikAsli'][max(0,len(q['pts'])-3)]; _,ss,so=dekat_garis(A,m)
            if 5<ss<pan(A)[-1]-5 and abs(so)>12: sd='kanan' if so>0 else 'kiri'
        o.append((s,sr,b,sd,sisi(r,b,i),d))
    o.sort(); tot+=len(o)
    for x,y in zip(o,o[1:]):
        if y[1]<x[1]-14 and y[0]-x[0]>1: bad+=1; lines.append(('urutan',r['id'],x[2],y[2],round(x[1]),round(y[1])))
    for x in o:
        if x[3] and x[3] not in x[4]: sb+=1; lines.append(('sisi',r['id'],x[2],x[3],x[4],round(x[1])))
print('simpang di jalan besar',tot,'urutan salah',bad,'sisi salah',sb); [print('  ',l) for l in lines[:20]]
# ---- table
LM=collections.Counter(l['jalanId'] for l in M['landmarks'] if l['importance']>=3); T=[]
print(f"{'jalan':26s} asli m  kita m  bagi   asli dtk kita dtk  simpang patokan/km")
sa=sk=0; lk=0
for r in rute:
    A=ASLI[r['id']]; a=pan(A)[-1]; k=pan(r['pts'])[-1]; ta=waktu(A); tk=waktu(r['pts']); sa+=a; sk+=k; lk+=LM[r['id']]; T.append((r['name'],a,k,ta,tk)); print(f"{r['name'][:26]:26s} {a:6.0f} {k:6.0f}  {k/a:.2f}  {ta:7.0f} {tk:7.0f}   {len({b for _,b,_ in simpang(r)}):4d}   {LM[r['id']]:3d} {LM[r['id']]/k*1000:5.1f}")
print(f"{'semua':26s} {sa:6.0f} {sk:6.0f}  {sk/sa:.2f}   patokan/km {lk/sk*1000:.1f}")
# ---- straight stretches
def lurus(p,maks=400,tol=7):
    q=rata(p,10); o=[]; i=0
    while i<len(q)-41:
        j=i+40
        def ok(j):
            a,b=q[i],q[j]; L=D(a,b); return all(abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/L<tol for c in q[i:j+1:3])
        if ok(j):
            while j<len(q)-1 and ok(j+1): j+=1
            o.append((i*10,j*10,q[i],q[j])); i=j
        else: i+=2
    return o
print('lurus lebih dari 400 m (penyimpangan di bawah 7 m):')
for r in R:
    for a,b,p,q in lurus(r['pts']):
        near=sorted((D((l['x'],l['z']),q),l['ourName'],l['importance']) for l in M['landmarks'])[:1]; near2=sorted((D((l['x'],l['z']),p),l['ourName'],l['importance']) for l in M['landmarks'])[:1]
        print(f"  {r['name']}: {a}-{b} m ({b-a} m), di ujung: {near2[0][1]} {near2[0][0]:.0f} m / {near[0][1]} {near[0][0]:.0f} m")
# ---- too close
P=Peta2(); 
for r in R: P.tambah([tuple(x) for x in r['pts']],r['id'],6)
ends={r['id']:(r['pts'][0],r['pts'][-1]) for r in R}; close=collections.Counter(); ex={}
for r in R:
    q=rata([tuple(x) for x in r['pts']],8); lw=r['w']/2+r['walk']; J=[tuple(p) for p in r['pts'] if len(at[tuple(p)])>1]
    for c in q:
        if any(D(c,j)<26 for j in J): continue
        d,e=P.dekat(c,20,{r['id']})
        if e and d<lw+BY[e[2]]['w']/2+BY[e[2]]['walk']+1: k=tuple(sorted((r['id'],e[2]))); close[k]+=1; ex[k]=(round(c[0]),round(c[1]),round(d,1))
print('pasangan jalan yang terlalu rapat:',len(close),[(k,n,ex[k]) for k,n in close.most_common(14)])
# ---- a road too close to itself (tight loops)
self_=[]
for r in R:
    q=rata([tuple(x) for x in r['pts']],6); w=r['w']+2*r['walk']+1
    for i in range(0,len(q),2):
        for j in range(i+10,min(len(q),i+60),2):
            if D(q[i],q[j])<w: self_.append((r['id'],round(q[i][0]),round(q[i][1]),round(D(q[i],q[j]),1))); break
        else: continue
        break
print('jalan yang menempel dirinya sendiri:',len(self_),self_[:12])
# ---- crossings without a junction
from tulis import silang
G=collections.defaultdict(list)
for r in R:
    for a,b in zip(r['pts'],r['pts'][1:]):
        for i in range(int(min(a[0],b[0])//60),int(max(a[0],b[0])//60)+1):
            for j in range(int(min(a[1],b[1])//60),int(max(a[1],b[1])//60)+1): G[(i,j)].append((r['id'],a,b))
X=set()
for c in G.values():
    for i,(u,a,b) in enumerate(c):
        for v,e,f in c[i+1:]:
            if u==v or tuple(a) in(tuple(e),tuple(f)) or tuple(b) in(tuple(e),tuple(f)): continue
            t=silang(a,b,e,f)
            if t: X.add((u,v,round(a[0]+(b[0]-a[0])*t[0]),round(a[1]+(b[1]-a[1])*t[0])))
print('jalan bersilang tanpa simpang:',len(X),list(X)[:12])
# ---- angle and bends
sud=[]; taj=[]
for r in R:
    for e,n in ((0,1),(-1,-2)):
        q=tuple(r['pts'][e])
        for b in at[q]:
            if b==r['id']: continue
            o=BY[b]['pts']; k=[i for i,x in enumerate(o) if tuple(x)==q][0]
            if 0<k<len(o)-1:
                pr=[tuple(x) for x in r['pts']]; S=pan(pr); w=di(pr,S,18) if e==0 else di(pr,S,S[-1]-18); po=[tuple(x) for x in o]; So=pan(po); u=di(po,So,So[k]-12); v=di(po,So,So[k]+12); a1=math.atan2(w[1]-q[1],w[0]-q[0]); a2=math.atan2(v[1]-u[1],v[0]-u[0]); t=abs(math.degrees((a1-a2+math.pi)%(2*math.pi)-math.pi)); t=min(t,180-t)
                if t<32: sud.append((round(t),r['id'],b,round(q[0]),round(q[1])))
print('simpang terlalu miring (<32 derajat):',len(sud),sorted(sud)[:12])
# ---- bends: radius on the curve the game draws (centripetal Catmull-Rom through pts)
def kurva(p,step=6):
    o=[]; n=len(p); at=lambda i:(2*p[0][0]-p[1][0],2*p[0][1]-p[1][1]) if i<0 else (2*p[-1][0]-p[-2][0],2*p[-1][1]-p[-2][1]) if i>=n else p[i]
    for i in range(n-1):
        a,b,c,d=at(i-1),p[i],p[i+1],at(i+2); m=max(1,round(D(b,c)/step)); T=lambda u,v:math.sqrt(D(u,v)) or 1e-3; t1=T(a,b); t2=t1+T(b,c); t3=t2+T(c,d)
        mix=lambda u,v,s0,s1,t:(u[0]+(v[0]-u[0])*(t-s0)/(s1-s0),u[1]+(v[1]-u[1])*(t-s0)/(s1-s0))
        for q in range(m):
            t=t1+(t2-t1)*q/m; A,B,C=mix(a,b,0,t1,t),mix(b,c,t1,t2,t),mix(c,d,t2,t3,t); o.append(mix(mix(A,B,0,t2,t),mix(B,C,t1,t3,t),t1,t2,t))
    return o+[tuple(p[-1])]
def jari(p):
    q=rata(kurva(p),5); b=(999,0,0)
    for i in range(2,len(q)-2):
        a,m,c=q[i-2],q[i],q[i+2]; ar=abs((m[0]-a[0])*(c[1]-a[1])-(m[1]-a[1])*(c[0]-a[0]))*2; R_=D(a,m)*D(m,c)*D(a,c)/ar if ar>1e-6 else 999
        if R_<b[0]: b=(round(R_,1),round(m[0]),round(m[1]))
    return b
jr=sorted((jari(r['pts']),r['id'],r['w']) for r in R if len(r['pts'])>2)
print('belokan paling tajam, jalan besar:',[(i,)+j for j,i,w in jr if BY[i]['utama']][:12]); print('belokan paling tajam, jalan kecil:',[(i,)+j for j,i,w in jr if not BY[i]['utama']][:8],'di bawah 5 m:',sum(j[0]<5 for j,i,w in jr))
k=collections.Counter(c['blok'] if c['blok']<9 else 9 for d in M['districts'] for c in d['kampung']); print('blok per kampung:',dict(sorted(k.items())))
st=collections.Counter(l['status'].split()[0] for l in M['landmarks'] if l['importance']>=3); print('patokan penting >= 3:',sum(st.values()),dict(st),'dikecilkan di bawah 0,6:',[(l['id'],l['status']) for l in M['landmarks'] if l['importance']>=3 and 'dikecilkan' in l['status'] and float(l['status'].split()[1])<.6])
xs=[p[0] for r in R for p in r['pts']]; zs=[p[1] for r in R for p in r['pts']]; print('batas',min(xs),max(xs),min(zs),max(zs),'km jalan',round(sum(pan(r['pts'])[-1] for r in R)/1000,1),collections.Counter(r['kind'] for r in R),'jembatan',len(M['jembatan']),collections.Counter(j['sungai'] for j in M['jembatan']))
nm=collections.Counter(r['name'] for r in R); print('nama ganda',[n for n,c in nm.items() if c>1])
# ---- from the square to the ends
RU={'barat (Pujon)':['sudirman','trunojoyo','payung','pujon'],'utara (Cangar)':['brantas','kembang','punten','tulungrejo','cangar','sumberbrantas'],'tenggara (kota besar)':['diponegoro','pattimura-atas','pattimura','soekarno','kota-besar'],'selatan (Junrejo)':['agus-salim','agus-salim-ngisor','oro-oro-ombo','tlekung','hasanudin-kidul','junrejo-kidul']}
for n,l in RU.items(): print(f"{n}: {sum(pan(BY[i]['pts'])[-1] for i in l)/1000:.1f} km, {sum(waktu(BY[i]['pts']) for i in l)/60:.1f} menit (asli {sum(pan(ASLI[i])[-1] for i in l)/1000:.1f} km, {sum(waktu(ASLI[i]) for i in l)/60:.1f} menit)")

# ---- names: the user wants every real name disguised
from samar import boleh,core,ASLI,LARANG
N=[('jalan',r['name']) for r in R]+[('kawasan',c['name']) for c in M['districts']]+[('kampung',k['nama']) for c in M['districts'] for k in c['kampung']]+[('patokan',l['ourName']) for l in M['landmarks']]+[('sungai',v['name']) for v in M['sungai']]+[('bundaran',b['name']) for b in M['bundaran']]
bad=sorted({(k,n) for k,n in N if not boleh(n)}); print('nama asli yang masih terbaca:',len(bad),'dari',len(N),bad[:30])
# ---- places, sides, empty stretches, one-way streets and the drives through the old centre
from periksa_tempat import tempat,arus
tempat(M); arus(M)
