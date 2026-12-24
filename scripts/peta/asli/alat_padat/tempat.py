"""Landmarks: each on its own side of its own road, in the real order, with free ground."""
from susun import *
from atur_tempat import ATUR,BARU,DUA_SISI,TUKAR,NAMA_LAIN
import re
KOTA={'bianglala':(-14,-8),'masjid-agung':(-28,-90),'ketan-antre':(-43,47),'klenteng':(-216.2,-79.9),'bank-arga':(-280.5,-20),'plaza-lawas':(33,-92),'rs-sabar':(-184,72)}
PENTING=3
def lebar(r): return r['w']/2+r.get('walk',1)
def cari_jalan(K,p,semua=True):
    """nearest road in the real world, the one named in the list first"""
    txt=p.get('road') or ''; b=(1e9,)
    for r in K.road:
        if not semua and not r.get('utama'): continue
        rp=r['r']
        if '_rb' not in r: xs=[q[0] for q in rp]; zs=[q[1] for q in rp]; r['_rb']=(min(xs),min(zs),max(xs),max(zs))
        B=r['_rb']; ex=max(B[0]-p['x'],0,p['x']-B[2]); ez=max(B[1]-p['z'],0,p['z']-B[3])
        if math.hypot(ex,ez)>b[0]+260: continue
        d,s,o=dekat_garis(rp,(p['x'],p['z'])); nm=[re.sub(r'^(Jalan|Jl\.?) (Insinyur|Doktorandus|Drs\.|KH\.|Jendral|Raya)? ?','',a) for a in r['asli'] if a not in('-','?')]
        v=d-(170 if any(a and a in txt for a in nm) and 45<s<pan(rp)[-1]-45 else 0)
        if v<b[0]: b=(v,d,s,o,r)
    return b[1:]
def tepat(r,s):
    """metres along the real line -> index on both lines"""
    if '_rs' not in r: r['_rs']=pan(r['r']); r['_ps']=pan(r['p'])
    S=r['_rs']; i=0
    lo,hi=0,len(S)-1
    while hi-lo>1:
        m=(lo+hi)//2
        if S[m]<=s: lo=m
        else: hi=m
    u=(s-S[lo])/((S[hi]-S[lo]) or 1); return r['_ps'][lo]+(r['_ps'][hi]-r['_ps'][lo])*max(0,min(1,u))
def kotak(r,s,sisi,mundur,w,d):
    """plot of w along the road and d deep, `mundur` behind the edge of the road; sisi +1 = right of the line"""
    P,S=r['p'],r['_ps']; q=di(P,S,s); h=min(30,max(10,w/3)); a=di(P,S,max(0,s-h)); b=di(P,S,min(S[-1],s+h)); L=math.dist(a,b) or 1; tx,tz=(b[0]-a[0])/L,(b[1]-a[1])/L; nx,nz=-tz*sisi,tx*sisi
    o=lebar(r)+mundur+d/2
    return dict(x=q[0]+nx*o,z=q[1]+nz*o,w=w,d=d,a=math.atan2(-nx,-nz),R=math.hypot(w,d)/2)
def pojok(T,g=0):
    c,si=math.cos(T['a']),math.sin(T['a']); W2,D2=T['w']/2+g,T['d']/2+g
    return [(T['x']+u*c+v*si,T['z']-u*si+v*c) for u,v in ((-W2,-D2),(W2,-D2),(W2,D2),(-W2,D2))]
def titik(T,g=0,st=9):
    c,si=math.cos(T['a']),math.sin(T['a']); W2,D2=T['w']/2+g,T['d']/2+g; nu=max(1,math.ceil(2*W2/st)); nv=max(1,math.ceil(2*D2/st))
    return [(T['x']+u*c+v*si,T['z']-u*si+v*c) for i in range(nu+1) for j in range(nv+1) for u,v in ((-W2+2*W2*i/nu,-D2+2*D2*j/nv),)]
def di_dalam(q,T,g=0):
    c,si=math.cos(T['a']),math.sin(T['a']); dx,dz=q[0]-T['x'],q[1]-T['z']; return abs(dx*c-dz*si)<T['w']/2+g and abs(dx*si+dz*c)<T['d']/2+g
def bebas(K,T,r,g=4):
    for p in pojok(T):
        if abs(p[0])>4980 or abs(p[1])>4980: return False
    Q=titik(T)
    for q in Q:
        if dikota(q): return False
        if K.kena(q,g): return False
    for o in K.tapak:
        if math.hypot(o['x']-T['x'],o['z']-T['z'])<o['R']+T['R']:
            K2=type('X',(),{'tapak':[T]})()
            if any(Kecil.kena(K2,q,g) for q in titik(o)): return False
    for o in K.pita:
        if math.hypot(o['x']-T['x'],o['z']-T['z'])<o['R']+T['R'] and any(di_dalam(q,o) for q in Q) or math.hypot(o['x']-T['x'],o['z']-T['z'])<o['R']+T['R'] and any(di_dalam(q,T) for q in titik(o)): return False
    W_={x['id']:lebar(x) for x in K.road}
    for q in Q:
        d,e=K.occ.dekat(q,17)
        if e and d<W_.get(e[2],6)+(1 if T['d']>12 else .2): return False
    return True
def tambahan():
    """places that are not in the lists that shape the warp: ours, and the "small" and "extra" ones of the landmark team"""
    ada={p['id'] for p in P}
    for q in BARU:
        if q['id'] not in ada: P.append(q)
    for f in sorted(glob.glob(PJ+'docs/peta-besar/patokan/*.json')):
        J=json.load(open(f))
        for q in (J.get('small') or [])+(J.get('extra') or []):
            if not(isinstance(q,dict) and q.get('lon') and q.get('ground') and q.get('id')) or any(p['id']==q['id'] for p in P): continue
            q['x']=(q['lon']-lon0)*KX; q['z']=-(q['lat']-lat0)*KZ; q['kec']=f.split('/')[-1][:-5]; q['tambahan']=True; q['name']=NAMA_LAIN.get(q['id'],q['name']); P.append(q)
def letak(K,p,A):
    """road and metre in the game of a place set by hand"""
    r=next(x for x in K.road if x['id']==A['jalan']); tepat(r,0)
    if A.get('deret'): return r,sum(A['deret'])/2
    if 'game' in A: s=A['game']
    elif A.get('simpang'):
        o=next(x for x in K.road if x['id']==A['simpang']); s=min((dekat_garis(r['p'],q) for q in (o['p'] if len(o['p'])<3 else (o['p'][0],o['p'][-1])) ),key=lambda e:e[0])
        if s[0]>6: s=min((dekat_garis(r['p'],q) for q in o['p']),key=lambda e:e[0]) # the other road runs through
        s=s[1]
    elif 'asli' in A: s=tepat(r,A['asli'])
    else: s=tepat(r,dekat_garis(r['r'],A.get('titik') or (p['x'],p['z']))[1])
    return r,max(0,min(r['_ps'][-1],s+A.get('geser',0)))
def ke_asli(r,s):
    S=r['_ps']; i=next((i for i in range(len(S)-1) if S[i+1]>=s),len(S)-2); return r['_rs'][i]+(r['_rs'][i+1]-r['_rs'][i])*max(0,min(1,(s-S[i])/((S[i+1]-S[i]) or 1)))
def arah_jalan(r,s): a=di(r['p'],r['_ps'],max(0,s-6)); b=di(r['p'],r['_ps'],min(r['_ps'][-1],s+6)); return math.atan2(b[0]-a[0],b[1]-a[1])
def deret(K,H,p,r,a,b,sisi,d,mundur=2,bagian=None,sela=()):
    """a row along the road from metre a to b; its pieces are cut out later (tulis.py), later plots keep off it"""
    tepat(r,0); a=max(0,a); b=min(r['_ps'][-1],b); s=(a+b)/2; q=di(r['p'],r['_ps'],s); ar=arah_jalan(r,s)
    if sisi in(1,-1): T=kotak(r,s,sisi,mundur,b-a,d); q=(T['x'],T['z']); ar=T['a']
    H.append(dict(id=p['id'],p=p,x=q[0],z=q[1],w=b-a,d=d,a=ar,status='deret',jalan=r['id'],s=s,sr=dekat_garis(r['r'],(p['x'],p['z']))[1],sisi=sisi,deret=[a,b],mundur=mundur,bagian=bagian or [(a,b,1)],sela=list(sela)))
    for sd in ((1,-1) if sisi==2 else (sisi,)):
        t=a+6
        while t<b:
            if not any(sd==e[2] and abs(t-e[0])<e[1]/2 for e in sela): K.pita.append(dict(kotak(r,t,sd,mundur,12,d),id=p['id']))
            t+=12
def tetap(K,H,log=print):
    """the places of atur_tempat.py first"""
    K.pita=[]
    for i,A in ATUR.items():
        p=next((p for p in P if p['id']==i),None)
        if not p: log('tidak ada di daftar:',i); continue
        base=dict(id=i,p=p,tetap=True)
        if A.get('pulau'): H.append(dict(base,x=0,z=0,w=A['w'],d=A['d'],a=0,status='di jalan',jalan=A['jalan'],s=0,sisi=0,pulau=A['pulau'])); continue
        if A.get('simpul'):
            r=next(x for x in K.road if x['id']==A['simpul'][0]); tepat(r,0); e=A['simpul'][1]; q=r['p'][e]; s=0 if e==0 else r['_ps'][-1]; H.append(dict(base,x=q[0],z=q[1],w=A['w'],d=A['d'],a=arah_jalan(r,s),status='di jalan',jalan=r['id'],s=s,sisi=0)); continue
        r,s=letak(K,p,A)
        if p in BARU: q=di(r['r'],r['_rs'],ke_asli(r,s)); u=di(r['r'],r['_rs'],ke_asli(r,s)+8); l=math.dist(q,u) or 1; o=A['sisi']*(r['w']/2+p['ground'][1]/2+3) if A['sisi'] in(1,-1) else 0; p['x']=q[0]-(u[1]-q[1])/l*o; p['z']=q[1]+(u[0]-q[0])/l*o # its real place, for the heights
        if A.get('deret') or A.get('panjang'): deret(K,H,p,r,*(A.get('deret') or (s-A['panjang']/2,s+A['panjang']/2)),A['sisi'],A['d'],A.get('mundur',2),A.get('bagian'),A.get('sela',())); H[-1]['tetap']=True; continue
        w,d=A.get('w',p['ground'][0]),A.get('d',p['ground'][1])
        if A['sisi']==0: q=di(r['p'],r['_ps'],s); H.append(dict(base,x=q[0],z=q[1],w=w,d=d,a=arah_jalan(r,s),status='di jalan',jalan=r['id'],s=s,sisi=0)); continue
        # as near to the road as the bend allows, turned a little when that helps
        T=None; best=99
        for m in range(26):
            for da in range(-12,13,3):
                if m+abs(da)*.35>=best: continue
                V=kotak(r,s,A['sisi'],A.get('mundur',2)+m,w,d); V['a']+=math.radians(da)
                if bebas(K,V,r,1): T=V; best=m+abs(da)*.35
        if not T: T=kotak(r,s,A['sisi'],A.get('mundur',2),w,d); log('tempat dengan tangan bertabrakan:',i,round(T['x']),round(T['z']))
        elif best>6: log('tempat dengan tangan mundur',i,round(best,1),'m')
        K.tapak.append(T); H.append(dict(base,**T,status='pas',jalan=r['id'],s=s,sr=dekat_garis(r['r'],(p['x'],p['z']))[1] if not A.get('simpang') else None,sisi=A['sisi']))
def paling(w): return .8 if w<70 else .55
def lintang(p):
    """stands on, over or in the middle of the road"""
    s=str(p.get('side')); return any(k in s for k in ('on the road','in the road','across the road','middle strip')) or 'not on the main road' in s and str(p.get('front')).startswith('across the road')
def bagi(K):
    """neighbours along the same side of a road share the length there is: the bigger one gives way, down to 55 percent"""
    G=collections.defaultdict(list)
    for p in P:
        if p['importance']<PENTING or p['id'] in KOTA or p['id'] in ATUR or p['id'] in DUA_SISI: continue
        g=p.get('ground') or [30,30]
        if min(g)<=0: continue
        if g[1]/g[0]>=3 and g[1]>60: g=[g[1],g[0]]
        txt=str(p.get('side'))
        if lintang(p): continue
        d,s,o,r=cari_jalan(K,p)
        if d-g[1]/2>130 or g[1]<=16 and g[0]>=100: continue
        G[(r['id'],o>0)].append([tepat(r,s),min(300,g[0]),min(300,g[0]),p])
    for L_ in G.values():
        L_.sort(key=lambda e:e[0])
        for _ in range(60):
            ch=False
            for a,b in zip(L_,L_[1:]):
                if a[1]/2+b[1]/2+8>max(b[0]-a[0],0)+6:
                    ia,ib=a[3]['importance'],b[3]['importance']; k=(a if ia<ib else b) if ia!=ib and min(a,b,key=lambda e:e[3]['importance'])[1]>30 else a if a[1]>=b[1] else b
                    if k[1]>paling(k[2])*k[2]: k[1]*=.94; ch=True
                    else:
                        k=b if k is a else a
                        if k[1]>paling(k[2])*k[2] and k[1]>45: k[1]*=.94; ch=True
            if not ch: break
        for s,w,w0,p in L_: p['pas']=w/w0
def taruh(K,H,lewat,dari,sampai,log=print):
    Pk=sorted([p for p in P if sampai<=p['importance']<=dari],key=lambda p:(-p['importance'],max(p.get('ground') or [1])>16,-max(p.get('ground') or [1])))
    ada={}
    for p in Pk:
        if p['id'] in ATUR: continue
        g=g0=p.get('ground') or [30,30]
        if min(g)>0 and g[1]/g[0]>=3 and g[1]>60: g=[g[1],g[0]]
        p['ground']=g; G2=K.L(p['x'],p['z']); base=dict(id=p['id'],p=p)
        if p['id'] in KOTA: H.append(dict(base,x=KOTA[p['id']][0],z=KOTA[p['id']][1],w=g[0],d=g[1],a=0,status='kota lama',jalan=None)); continue
        dup=next((h for h in H if h['p']['name'].split(' (')[0]==p['name'].split(' (')[0] and h['id']!=p['id']),None)
        if dup: continue
        d,s,o,r=cari_jalan(K,p); s2=tepat(r,s); side=1 if o>0 else -1; Lr=r['_ps'][-1]/r['_rs'][-1]
        # local shortening of the road here
        s0,s1=tepat(r,max(0,s-150)),tepat(r,min(r['_rs'][-1],s+150)); lokal=(s1-s0)/max(1,min(r['_rs'][-1],s+150)-max(0,s-150))
        dijalan=lintang(p)
        if dikota(G2) and not dijalan: H.append(dict(base,x=G2[0],z=G2[1],w=g[0],d=g[1],a=0,status='di dalam kota lama, belum punya tanah',jalan=None)); continue
        if p['id'] in DUA_SISI:
            m_=max(g); hw=min(330,m_*(1 if m_<=100 else lokal))/2; deret(K,H,p,r,s2-hw,s2+hw,2,DUA_SISI[p['id']],1.5); continue
        if dijalan or min(g)<=0:
            g=[g0[1],g0[0]] if p['id'] in TUKAR else g0
            q=di(r['p'],r['_ps'],s2); a=di(r['p'],r['_ps'],max(0,s2-6)); b=di(r['p'],r['_ps'],min(r['_ps'][-1],s2+6)); H.append(dict(base,x=q[0],z=q[1],w=g[0],d=g[1] if max(g)<=60 else round(g[1]*lokal),a=math.atan2(b[0]-a[0],b[1]-a[1]),status='di jalan',jalan=r['id'],s=s2,sisi=0)); continue
        if g[1]<=16 and g[0]>=100:
            hw=min(330,g[0]*lokal)/2; deret(K,H,p,r,s2-hw,s2+hw,side,g[1]); continue
        depan=d-g[1]/2; inner=depan>130 or d>330
        if inner and p['importance']<3: lewat.append(p['id']); continue
        if inner:
            H.append(dict(base,dalam=True,x=G2[0],z=G2[1],w=g[0],d=g[1],status='dalam',jalan=r['id'])); continue
        big=max(g)>130; mundur=max(2.5 if g[1]>12 else .8,min(26,(depan-lebar(r))*.6)); best=None
        for f in (1,.88,.76,.64)+(() if max(g)<70 else (.52,.42,.34)):
            for f2 in ((1,.7) if big else (1,)):
                f0=p.get('pas',1); w,dd=g[0]*f*f0,g[1]*f*f2*(f0+1)/2
                if w>300: w=300*f
                if dd>260: dd=260*f*f2
                for sh in (0,12,-12,25,-25,40,-40,60,-60,85,-85,115,-115,150,-150,190,-190,240,-240):
                    if not 0<=s2+sh<=r['_ps'][-1]: continue
                    if min(w,dd)<2.5: continue
                    if abs(sh)>150 and max(g)>90: continue
                    c=abs(sh)/90+(1-f)*2.4+(1-f2)*1.2
                    if best and c>=best[0]: continue
                    # the order along the road stays
                    if any(h.get('jalan')==r['id'] and h.get('sr') is not None and h['sisi']==side and (h['sr']-s)*(h['s']-(s2+sh))<0 and abs(h['sr']-s)>12 for h in H): continue
                    for m in (mundur,2.5 if g[1]>12 else .8,20):
                        T=kotak(r,s2+sh,side,m,w,dd)
                        if bebas(K,T,r): best=(c,T,sh,f*f2*f0); break
        if not best: 
            lewat.append(p['id']); H.append(dict(base,x=G2[0],z=G2[1],w=g[0],d=g[1],a=0,status='tidak muat',jalan=r['id'])); continue
        T=best[1]; K.tapak.append(T); H.append(dict(base,**T,status='pas' if best[3]>.99 else f'dikecilkan {best[3]:.2f}',jalan=r['id'],s=s2+best[2],sr=s,sisi=side,geser=best[2]))
    return H
def balik(L,q,g):
    """game point -> real point, starting from the guess g"""
    x,z=g
    for _ in range(30):
        a=L(x,z); ex,ez=q[0]-a[0],q[1]-a[1]
        if abs(ex)+abs(ez)<.05: break
        b=L(x+2,z); c=L(x,z+2); A,B,C,D_=(b[0]-a[0])/2,(c[0]-a[0])/2,(b[1]-a[1])/2,(c[1]-a[1])/2; k=A*D_-B*C or 1e-6; x+=max(-60,min(60,(ex*D_-ez*B)/k)); z+=max(-60,min(60,(ez*A-ex*C)/k))
    return x,z
def jalan_sendiri(K,p,C=5):
    """a drive of its own round the plots of others, to the nearest road: shortest way on a net of 5 m"""
    g=K.P(dekat(p['x'],p['z'],rank=7)); s=(round(g[0]/C),round(g[1]/C)); pt=lambda n:(n[0]*C,n[1]*C); blok=lambda n:K.kena(pt(n),6) or any(di_dalam(pt(n),o,3) for o in K.pita if abs(o['x']-pt(n)[0])<40 and abs(o['z']-pt(n)[1])<40)
    if blok(s): s=min(((i,j) for i in range(s[0]-30,s[0]+31) for j in range(s[1]-30,s[1]+31) if not blok((i,j))),key=lambda n:math.dist(pt(n),g),default=None)
    if not s: return None
    Q=[(0,s)]; Pv={s:None}; D0={s:0}; akhir=None
    while Q:
        d,n=heapq.heappop(Q)
        if d>D0[n]: continue
        if d>900: break
        e=K.occ.dekat(pt(n),9)[1]
        if e and d>30: akhir=n; break
        for a,b in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
            m=(n[0]+a,n[1]+b); nd=d+math.hypot(a,b)*C
            if nd<D0.get(m,1e9) and not blok(m): D0[m]=nd; Pv[m]=n; heapq.heappush(Q,(nd,m))
    if not akhir: return None
    G_=[]; n=akhir
    while n: G_.append(pt(n)); n=Pv[n]
    o=next(x for x in K.road if x['id']==e[2]); q=di(o['p'],pan(o['p']),dekat_garis(o['p'],G_[0])[1]); G_=[q]+[G_[i] for i in sederhana(G_,3.5)][1:]; S=pan(G_); n=max(3,round(S[-1]/6)); L_=halus(rata(G_,S[-1]/n),{0:q},9,S[-1]/n,awal=4,maks=6); rr=[]; x=(p['x'],p['z'])
    for v in L_: x=balik(K.L,v,x); rr.append(x)
    sisip(o,q); r=dict(id='a-'+p['id'],nama=None,asliNama=None,kind='street',w=5,walk=.6,arah='dua',asli=('-',),akses=p['id'],p=L_,r=rr,ways=[],sendiri=True); K.road.append(r); K.occ.tambah(L_,r['id']); K.mulut.append((q,r['id'])); return r
def lewat_tapak(K,u,v):
    a,b=K.P(u),K.P(v); n=int(math.dist(a,b)/6)+1; return any(K.kena((a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)) for i in range(1,n+1))
def dalam(K,H,log=print):
    """places away from the big road: the real way to them is kept, and the plot lies at its end"""
    al=set(K.net)
    for h in H:
        if h.get('status')!='dalam': continue
        p=h['p']; n0=dekat(p['x'],p['z'],rank=7)
        for hindar in (True,False): # a public lane never crosses somebody's plot when there is a way round
            D0={n0:0}; Pv={}; Q=[(0,n0)]; done=set(); goal=None
            while Q:
                d,u=heapq.heappop(Q)
                if u in done: continue
                done.add(u)
                if u in K.net: goal=u; break
                if d>9000: break
                for v,LL,w,ok in ADJ[u]:
                    rk=RANK[W[w]['h']]
                    if rk>8 or hindar and v not in K.net and lewat_tapak(K,u,v): continue
                    nd=d+LL*(1+max(0,rk-4)*.35)
                    if nd<D0.get(v,1e18): D0[v]=nd; Pv[v]=(u,w); heapq.heappush(Q,(nd,v))
            if goal is not None: break
        akses=None
        if not hindar: goal=None; akses=jalan_sendiri(K,p); log('jalan masuk sendiri, memutar tapak orang:',h['id'],bool(akses))
        if goal is not None and goal!=n0:
            ns=[goal]; ws=[]
            while ns[-1]!=n0: u,w=Pv[ns[-1]]; ws.append(w); ns.append(u)
            kls=[W[w]['h'] for w in ws]; jelek=sum(k in('path','footway') for k in kls)>len(kls)/2
            if K.panjang(ns)>25:
                inf=dict(id='a-'+p['id'],nama=None,asliNama=next((W[w]['t'].get('name') for w in ws if W[w]['t'].get('name')),None),kind='hill',w=4.5,walk=.4,arah='dua',asli=('-',),akses=p['id'],kampung=None)
                K.terima(ns,ws,inf); akses=K.road[-1]
        for r in ([akses] if akses else [])+sorted([x for x in K.road if x is not akses and dekat_garis(x['r'],(p['x'],p['z']))[0]<260],key=lambda x:dekat_garis(x['r'],(p['x'],p['z']))[0])[:3]:
          if '_ps' not in r: tepat(r,0)
          d,s,o=dekat_garis(r['r'],(p['x'],p['z'])); s2=tepat(r,s); side=1 if o>0 else -1; g=p.get('ground') or [30,30]; best=None
          if min(g)<=0: g=[max(6,g[0]),max(6,g[1])]
          for f in (1,.88,.76,.64,.52,.42,.34):
              w,dd=min(300,g[0])*f,min(260,g[1])*f
              for sd in (side,-side):
                  for sh in (0,-15,15,-30,30,-50,50,-80,80,-120,120,-170,170):
                      if not 0<=s2+sh<=r['_ps'][-1]: continue
                      c=abs(sh)/100+(1-f)*2.4+(sd!=side)*.5
                      if best and c>=best[0]: continue
                      for m in (2,8,20):
                          T=kotak(r,s2+sh,sd,m,w,dd)
                          if bebas(K,T,r): best=(c,T,sh,f,sd); break
          if best: break
        if best: T=best[1]; K.tapak.append(T); h.update(T,status='pas' if best[3]>.99 else f'dikecilkan {best[3]:.2f}',jalan=r['id'],s=s2+best[2],sr=s,sisi=best[4],geser=best[2])
        else: h.update(status='tidak muat',a=0)

def rapikan(K,H,log=print):
    """after the last change of the streets: a plot that a street now touches moves a little, or gives some ground"""
    K.occ=Peta2(); [K.occ.tambah(r['p'],r['id'],4) for r in K.road]; W_={r['id']:lebar(r) for r in K.road}
    def bersih(T): return not any(e and d<W_[e[2]]+.2 for d,e in (K.occ.dekat(q,12) for q in titik(T)))
    for h in H:
        T=next((o for o in K.tapak if h['status'].startswith(('pas','dikecilkan')) and abs(o['x']-h['x'])+abs(o['z']-h['z'])<.01),None)
        if not T or bersih(T): continue
        K.tapak.remove(T); r=next((o for o in K.road if o['id']==h['jalan']),None); best=None; c,s=math.cos(T['a']),math.sin(T['a'])
        for f in (1,.92,.84,.74,.62):
            for v in (0,2,4,7,11,16,22):
                for u in (0,4,-4,8,-8,14,-14,20,-20,28,-28):
                    k=(1-f)*40+v+abs(u)*.5
                    if best and k>=best[0]: continue
                    V=dict(T,w=T['w']*f,d=T['d']*f,x=T['x']+u*c-(v-T['d']*(1-f)/2)*s,z=T['z']-u*s-(v-T['d']*(1-f)/2)*c); V['R']=math.hypot(V['w'],V['d'])/2
                    if bersih(V) and bebas(K,V,r,.5): best=(k,V,f)
        if not best: K.tapak.append(T); log('tapak masih kena jalan:',h['id']); continue
        V=best[1]; K.tapak.append(V); h.update({k:V[k] for k in('x','z','w','d','R')}); log('tapak digeser dari jalan:',h['id'],round(best[0],1))
        if best[2]<1: h['status']='dikecilkan %.2f'%(best[2]*(float(h['status'].split()[1]) if 'dikecilkan' in h['status'] else 1))
        if h.get('s') is not None and r: h['s']=dekat_garis(r['p'],(V['x'],V['z']))[1]
