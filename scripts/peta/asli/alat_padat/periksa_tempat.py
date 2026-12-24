"""Checks the places and the way through town, reading only peta.json, the open map and src/layout.ts (called by periksa.py):
plots on top of each other, streets through plots, the wrong side of the road, far from the road, stretches with nothing to remember, one-way streets that lock a road in or out."""
import json,math,collections,re,heapq
from jaringan import PJ
from garis import pan,rata,di,dekat_garis
D=math.dist; PUSAT=(0,-51); BERAT={'main':1,'street':1.6,'hill':2.2} # how much a driver dislikes a small street
def kotak(l): return dict(id=l['id'],x=l['x'],z=l['z'],a=l['a'],w=l['w'],d=l['d'],R=math.hypot(l['w'],l['d'])/2)
def dalam(q,T,g=0):
    c,s=math.cos(T['a']),math.sin(T['a']); dx,dz=q[0]-T['x'],q[1]-T['z']; return abs(dx*c-dz*s)<T['w']/2+g and abs(dx*s+dz*c)<T['d']/2+g
def isi(T,n=9):
    c,s=math.cos(T['a']),math.sin(T['a']); return [(T['x']+u*c+v*s,T['z']-u*s+v*c) for i in range(n) for j in range(n) for u,v in ((T['w']*(i/(n-1)-.5)*.98,T['d']*(j/(n-1)-.5)*.98),)]
def pita(r,l):
    """boxes of 6 m along every piece of a row"""
    S=pan(r['pts']); o=[]
    for b in l['barisan']:
        n=max(1,int((b['sampai']-b['dari'])/6)); s=1 if b['sisi']=='kanan' else -1
        for i in range(n):
            t=b['dari']+(b['sampai']-b['dari'])*(i+.5)/n; p,q,m=di(r['pts'],S,max(0,t-6)),di(r['pts'],S,min(S[-1],t+6)),di(r['pts'],S,t); L=D(p,q) or 1; nx,nz=-(q[1]-p[1])/L*s,(q[0]-p[0])/L*s; k=r['w']/2+r['walk']+l['mundur']+l['d']/2; o.append(dict(id=l['id'],x=m[0]+nx*k,z=m[1]+nz*k,a=math.atan2(-nx,-nz),w=(b['sampai']-b['dari'])/n,d=l['d'],R=math.hypot(6,l['d'])/2))
    return o
def tempat(M):
    R=M['roads']; BY={r['id']:r for r in R}; LM=M['landmarks']; T=[kotak(l) for l in LM if l['status'].startswith(('pas','dikecilkan'))]; IMP={l['id']:l['importance'] for l in LM}; B=[b for l in LM if l['status']=='deret' for b in pita(BY[l['jalanId']],l)]
    tp=[]
    for i,a in enumerate(T+B):
        for b in (T+B)[max(i+1,0):]:
            if a['id']==b['id'] or math.hypot(a['x']-b['x'],a['z']-b['z'])>a['R']+b['R']: continue
            k=sum(dalam(q,b,-.3) for q in isi(a,7))+sum(dalam(q,a,-.3) for q in isi(b,7))
            if k: tp.append((a['id'],b['id'],k))
    c=collections.Counter()
    for a,b,k in tp: c[(a,b)]+=k
    print('tapak yang bertumpuk:',len(c),dict(c))
    tb=collections.Counter()
    for r in R:
        S=rata([tuple(q) for q in r['pts']],3); g=r['w']/2+r['walk']-.4
        for t in T+B:
            for q in S:
                if abs(q[0]-t['x'])+abs(q[1]-t['z'])<t['R']*1.5+g*1.5 and dalam(q,t,g): tb[(r['id'],t['id'])]+=3
    print('jalan menembus tapak (meter):',len(tb),dict(tb))
    # side and distance against the real place
    sisi=[]; jauh=[]
    for l in LM:
        if l['status'] in('deret',) or not l['status'].startswith(('pas','dikecilkan')) or not l.get('jalanId'): continue
        r=BY[l['jalanId']]; a=dekat_garis(r['titikAsli'],l['asli']); b=dekat_garis(r['pts'],(l['x'],l['z']))
        if abs(a[2])>14 and (a[2]>0)!=(b[2]>0) and 10<a[1]<pan(r['titikAsli'])[-1]-10: sisi.append((l['id'],l['importance'],r['id'],'asli kanan' if a[2]>0 else 'asli kiri',round(a[2]),'kita',round(b[2])))
        # the big road it belongs to in the real town
        if l['importance']>=4:
            u=min((dekat_garis(x['titikAsli'],l['asli'])[0],x['id']) for x in R if x['utama']); 
            if u[0]-min(l.get('mau') or [30,30])/2<60:
                x=BY[u[1]]; e=min(dekat_garis(x['pts'],q)[0] for q in isi(kotak(l),7)); 
                if e-x['w']/2-x['walk']>32: jauh.append((l['id'],l['importance'],u[1],'depan',round(e),'m dari jalan, asli',round(u[0]-min(l.get('mau') or [30,30])/2)))
    print('sisi yang tertukar:',len(sisi),sisi); print('di jalan besar aslinya, di kita jauh dari jalan:',len(jauh),jauh)
    ganda=collections.defaultdict(list)
    for l in LM:
        if l['status'] in('di jalan',): ganda[l['ourName']].append((l['x'],l['z']))
    for b in M['bundaran']+M.get('pulau',[]): ganda[b['name']].append((b['x'],b['z']))
    print('satu tempat di dua titik:',[(n,v) for n,v in ganda.items() if max(D(a,b) for a in v for b in v)>3])
    kos=kosong(M); print('jalan besar tanpa patokan lebih dari 300 m:',len(kos),kos)
def kosong(M):
    """nothing to remember for a long stretch: road, from, to, metres"""
    kos=[]; R=M['roads']; LM=M['landmarks']
    for r in R:
        if not r['utama'] or r['panjang']<200: continue
        S=pan(r['pts']); X=[(-60,-60),(S[-1]+60,S[-1]+60)]
        for l in LM:
            if l['importance']<2: continue
            if l.get('jalanId')==r['id'] and l['status']=='deret': X+=[(b['dari'],b['sampai']) for b in l['barisan']]; continue
            d,s,_=dekat_garis(r['pts'],(l['x'],l['z'])); h=l['w']/2 if l.get('jalanId')==r['id'] else 0
            if d-max(l['w'],l['d'])/2<45: X.append((s-h,s+h))
        X.sort(); e=X[0][1]
        for a,b in X[1:]:
            if a-e>300: kos.append((r['id'],round(max(0,e)),round(min(a,S[-1])),round(a-e)))
            e=max(e,b)
    return sorted(kos,key=lambda k:-k[3])
def kota_lama(M):
    """the old streets of src/layout.ts with the changes that peta.json asks for: id, pts, one-way, kind"""
    t=open(PJ+'src/layout.ts').read(); U={u['id']:u for u in M['kotaLamaUbah']}; o=[]
    for m in re.finditer(r"\{ id: '(\w+)', name: '([^']+)', kind: '(\w+)', w: ([\d.]+), walk: [\d.]+, oneway: (true|false).*?pts: (\[\[.*?\]\])",t):
        if m[1] in U: o+=[(j['id'],j['name'],j['kind'],j['w'],j['oneway'],j['pts']) for j in U[m[1]]['jadi']]
        else: o.append((m[1],m[2],m[3],float(m[4]),m[5]=='true',json.loads(m[6])))
    return o
def jaring(M,lama=None):
    """directed streets as a graph: node -> [(node, metres, name)]. A turn that is not allowed at the bank corner has a node of its own."""
    G=collections.defaultdict(list); L=lama or kota_lama(M); T=[]
    def garis(id,nm,pts,satu,k=1):
        for a,b in zip(pts,pts[1:]):
            a,b=tuple(a),tuple(b); l=D(a,b)*k; G[a].append((b,l,nm,id))
            if not satu: G[b].append((a,l,nm,id))
    P={i:[tuple(q) for q in p] for i,_,_,_,_,p in L}
    # an old street that ends on another one: the corner is put into that one
    for i in P:
        for e in (P[i][0],P[i][-1]):
            for j in P:
                if j==i or e in P[j]: continue
                d,s,_=dekat_garis(P[j],e)
                if d<2.5: S=pan(P[j]); k=next(k for k in range(len(S)) if S[k]>=s-1e-6); P[j].insert(max(1,k),e) if 0<k else None
    for i,nm,kd,_,satu,_ in L: garis(i,nm,P[i],satu,BERAT.get(kd,3))
    # the roundabout by the square joins its four mouths; ends that lie within 3 m are one point
    mulut=[(57,-52),(72,-37),(72,-67),(85,-52)]; ND=list(G)+[b for v in list(G.values()) for b,_,_,_ in v]; ND=list(dict.fromkeys(ND)); c=(71,-52)
    masuk=[n for n in ND if 12<D(n,c)<16.5]
    for n in masuk: G[n].append((c,14,'bundaran','b')); G[c].append((n,14,'bundaran','b'))
    for r in M['roads']: garis(r['id'],r['name'],r['pts'],r['arah']=='satu',BERAT.get(r['kind'],3) if not r['utama'] else 1)
    for k in M['kotaLama']:
        q=(k['x'],k['z']); n=min(ND,key=lambda n:D(n,q)); BYr=next(r for r in M['roads'] if r['id']==k['jalanId']); m=min((tuple(p) for p in (BYr['pts'][0],BYr['pts'][-1])),key=lambda p:D(p,q))
        if n!=m: G[n].append((m,D(n,m),'sambungan','s')); G[m].append((n,D(n,m),'sambungan','s'))
    return G
def jalur(G,a,b,larang=(),hanya=None):
    """shortest way that obeys one-way streets and the turns; a, b are nodes. State = (node, street we came on)"""
    Q=[(0,a,'',None)]; V={}; 
    while Q:
        d,n,j,pr=heapq.heappop(Q)
        if (n,j) in V: continue
        V[(n,j)]=pr
        if n==b:
            o=[]; k=(n,j)
            while k: o.append(k); k=V[k]
            return d,o[::-1]
        for m,l,nm,id in G[n]:
            if hanya and id not in hanya and id!='s': continue
            if any(tuple(x['di'])==n and x['dari']==j and id!=j and id not in x['boleh'] for x in larang): continue
            if (m,id) not in V: heapq.heappush(Q,(d+l,m,id,(n,j)))
    return None,None
def terkunci(M):
    G=jaring(M); B=collections.defaultdict(list)
    for n,v in G.items():
        for m,*_ in v: B[m].append((n,))
    def capai(g,s):
        o={s}; st=[s]
        while st:
            for m,*_ in g[st.pop()]:
                if m not in o: o.add(m); st.append(m)
        return o
    ke=capai(G,PUSAT); dari=capai(B,PUSAT); mid=lambda r:tuple(r['pts'][len(r['pts'])//2]); X=[r for r in M['roads'] if r['kind']!='path']
    return [r['id'] for r in X if mid(r) not in ke],[r['id'] for r in X if mid(r) not in dari]
def arus(M):
    G=jaring(M); pusat=PUSAT; keluar,terkurung=terkunci(M)
    print('tidak bisa didatangi dari alun-alun (satu arah):',keluar,'tidak bisa pulang ke alun-alun:',terkurung)
    BY={r['id']:r for r in M['roads']}; u=lambda i,k:tuple(BY[i]['pts'][k]); N=lambda o:' > '.join(dict.fromkeys(next((r['name'] for r in M['roads'] if r['id']==i),LN.get(i,i)) for _,i in o if i and i!='s')); LN={i:n for i,n,*_ in kota_lama(M)}; LN['b']='bundaran alun-alun'
    for nm,a,b in (('Oleh-oleh ke jalan bunga',u('soekarno',-1),u('kembang',-1)),('Tanjakan Mantol ke alun-alun',u('payung',-1),pusat),('alun-alun ke Tanjakan Mantol',pusat,u('payung',-1)),('alun-alun ke Raya Jembar',pusat,u('oro-oro-ombo',-1)),('Raya Jembar ke alun-alun',u('oro-oro-ombo',-1),pusat)):
        d,o=jalur(G,a,b,M['belok']); print(f'  {nm}:','TIDAK ADA JALAN' if d is None else f'{N(o)}')
    d,o=jalur(G,u('soekarno',-1),u('kembang',-1),M['belok'],{'soekarno','pattimura','dewi-sartika','agus-salim-ngisor','jempol-kulon','sultan-agung','gani-bawah','suropati','sp','ay','br','bu','brantas','kembang'}); print('  rute uji user (jalan kembar, Gending Bawah, Untung Terus, Ahad Pagi, bank, Berantas):','PUTUS' if d is None else f'tersambung, {d/1000:.1f} km, {N(o)}')
if __name__=='__main__':
    import sys; M=json.load(open(sys.argv[1])); tempat(M); arus(M)
