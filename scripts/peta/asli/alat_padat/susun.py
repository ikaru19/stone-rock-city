"""peta.json: the condensed road map. python3 scripts/peta/asli/padat.py"""
from kecil import *
import re,json,time
T0=time.time(); log=lambda *a:print(f'{time.time()-T0:5.1f}',*a)
def dekat2(K,p):
    """the nearest real node, one that lies on a road we have if there is one within 26 m"""
    b=min(((math.dist(XY[n],p),n) for n in K.net),default=(99,None)); return b[1] if b[0]<26 else dekat(*p,rank=6)
def lokal(K):
    al=set(K.U['ALIAS'])
    for q in LOKAL:
        ns=[dekat2(K,p) for p in q['pts']]; N=[]; WS=[]; ok=True
        for a,b in zip(ns,ns[1:]):
            n,w=jalur(a,b,q['asli'],q['rank'],not q['arahbebas'],al-{a,b})
            if n is None: n,w=jalur(a,b,q['asli'],q['rank'],False)
            if n is None: ok=False; log('lokal putus',q['id'],XY[a],XY[b]); break
            N+=n if not N else n[1:]; WS+=w
        if not ok: continue
        # no way goes back on itself
        i=0
        while i<len(N):
            k=max(x for x in range(len(N)) if N[x]==N[i])
            if k>i: del N[i:k]; del WS[i:k]
            i+=1
        if q.get('awal'): K.pos[N[0]]=q['awal']; K.net.add(N[0])
        if q.get('tarik'):
            S=[0.]
            for a,b in zip(N,N[1:]): S.append(S[-1]+math.dist(XY[a],XY[b]))
            T=[]
            for rp,g in q['tarik']:
                i=min(range(len(N)),key=lambda i:math.dist(XY[N[i]],rp)); c=K.P(N[i]); T.append((S[i],(0,0) if g is None else (g[0]-c[0],g[1]-c[1])))
            for i,n in enumerate(N):
                if n in K.net: continue
                for (a,u),(b,v) in zip(T,T[1:]):
                    if a<=S[i]<=b: t=(S[i]-a)/((b-a) or 1); t=t*t*(3-2*t); c=K.P(n); K.pos[n]=(c[0]+u[0]+(v[0]-u[0])*t,c[1]+u[1]+(v[1]-u[1])*t); break
        potong(K,q,N,WS)
def potong(K,q,N,WS):
    """only the parts that are not on a road we already have"""
    i=0; k=0
    while i<len(N)-1:
        if N[i] in K.net and N[i+1] in K.net: i+=1; continue
        j=i+1
        while j<len(N)-1 and N[j] not in K.net: j+=1
        ns=N[i:j+1]; ws=WS[i:j]; L=K.panjang(ns)
        if L>40: 
            k+=1; K.terima(ns,ws,dict(q,id=q['id']+('' if k==1 else f'-{k}')))
        i=j
def sisip(r,q):
    """the point becomes a corner of the road, so that both share it exactly"""
    d,s,_=dekat_garis(r['p'],q); S=pan(r['p']); i=next(i for i in range(len(S)) if S[i]>=s-1e-6)
    if math.dist(r['p'][i],q)<1e-6: return
    if i==0: i=1
    u=(s-S[i-1])/((S[i]-S[i-1]) or 1); a,b=r['r'][i-1],r['r'][i]; r['p'].insert(i,q); r['r'].insert(i,(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u))
def tangan(K):
    for id,nama,kind,w,g,rp,ke in TANGAN:
        if ke:
            r=next((x for x in K.road if x['id']==ke),None)
            if r: d,sx,_=dekat_garis(r['p'],g[-1]); q=di(r['p'],pan(r['p']),sx); d2,sr,_=dekat_garis(r['r'],rp[-1]); g=g+[q]; rp=rp+[di(r['r'],pan(r['r']),sr)]; K.mulut.append((q,id)); sisip(r,q)
        S=pan(g); n=max(2,round(S[-1]/6)); p=[di(g,S,S[-1]*i/n) for i in range(n+1)]; rs=[]; k=0
        for i in range(n+1):
            t=S[-1]*i/n
            while k<len(S)-2 and S[k+1]<t: k+=1
            u=max(0,min(1,(t-S[k])/((S[k+1]-S[k]) or 1))); rs.append((rp[k][0]+(rp[k+1][0]-rp[k][0])*u,rp[k][1]+(rp[k+1][1]-rp[k][1])*u))
        pin={0:g[0],n:g[-1]}
        for a in g: pin[min(range(n+1),key=lambda i:math.dist(p[i],a))]=a
        q=halus(p,pin,7,S[-1]/n,awal=2,maks=8); K.road.append(dict(id=id,nama=nama,kind=kind,w=w,walk=0,arah='dua',asli=('-',),p=q,r=rs,ways=[],tangan=True)); K.occ.tambah(q,id)
def kampung(K):
    """where people live: tops of the density of the real small streets"""
    g=collections.defaultdict(float)
    for ch,ws in K.E:
        if W[ws[0]]['h'] in('service','track'): continue
        for a,b in zip(ch,ch[1:]): A,B=XY[a],XY[b]; g[(int((A[0]+B[0])/2//80),int((A[1]+B[1])/2//80))]+=math.dist(A,B)
    s={}
    for (i,j),v in g.items():
        for a in range(-3,4):
            for b in range(-3,4):
                d=math.hypot(a,b)
                if d<=3.2: s[(i+a,j+b)]=s.get((i+a,j+b),0)+v*(1-d/4)
    C=[]
    for (i,j),v in sorted(s.items(),key=lambda e:-e[1]):
        if v<1000: break
        p=(i*80+40,j*80+40); q=K.L(*p)
        if dikota(q): continue
        if all(math.dist(q,c['g'])>(270 if math.hypot(*q)<1150 else 400) for c in C): C.append(dict(r=p,g=q,v=v,blok=0,buntu=0,jalan=[]))
    return C
def pilih(K,S,KP,maks=8,cukup=4):
    kc={}
    def kp(p):
        k=(int(p[0]//20),int(p[1]//20))
        if k not in kc: b=min(KP,key=lambda c:math.dist(c['g'],p)); kc[k]=b if math.dist(b['g'],p)<340 else None
        return kc[k]
    def nilai(ns,ws):
        h=[W[w]['h'] for w in ws]; return K.panjang(ns)*(.35 if (h.count('service')+h.count('track'))*3>len(h) else 1.6 if h.count('unclassified')*2>len(h) else 1)*(1.25 if W[ws[0]]['t'].get('name') else 1)
    S=sorted(S,key=lambda q:-nilai(*q)); n0=len(K.road); no=0; gagal=set()
    def info(ns,ws,c):
        nonlocal no; no+=1; nm=collections.Counter(W[w]['t'].get('name') for w in ws).most_common(1)[0][0]
        ow=sum(W[w]['t'].get('oneway')=='yes' for w in ws)*2>len(ws)
        return dict(id=f'k{no}',nama=None,asliNama=nm,kind='street',w=5,walk=.8,arah='satu' if ow else 'dua',asli=(nm or '-',),kampung=c)
    def muat(q,dm,b=False):
        k=(q[0],q[-1],len(q),b)
        if (k,dm) in gagal: return False
        if K.muat(q,dm,buntu=b): gagal.add((k,dm)); return False
        return True
    def telinga(dm,mk):
        tot=0
        while True:
            n=0
            for ns,ws in S:
                ix=[i for i,v in enumerate(ns) if v in K.net]
                for a,b in zip(ix,ix[1:]):
                    if (ns[a],ns[a+1]) in K.sisi: continue
                    q=ns[a:b+1]; c=kp(K.P(q[len(q)//2]))
                    if not c or c['blok']>=mk or not muat(q,dm): continue
                    c['blok']+=1; f=info(q,ws[a:b],c); K.terima(q,ws[a:b],f); c['jalan'].append(f['id']); n+=1
            tot+=n
            if not n: return tot
    # over several streets: the best way round between two places we already have
    GE=collections.defaultdict(list)
    for ch,ws in K.E: GE[ch[0]].append((ch[-1],ch,ws)); GE[ch[-1]].append((ch[0],ch[::-1],ws[::-1]))
    def putar(c,dm,lim=420,jauh=330):
        st=[n for n in GE if n in K.net and math.dist(K.P(n),c['g'])<jauh]
        # crossings of small streets in the middle of a chain count too
        st+= [ch[i] for ch,ws in K.E for i in (0,) if False]
        best=[]
        for a in st:
            D0={a:0}; Pv={}; Q=[(0,a)]; done=set()
            while Q:
                d,u=heapq.heappop(Q)
                if u in done: continue
                done.add(u)
                if u!=a and u in K.net:
                    if d>75: best.append((d,a,u,dict(Pv)))
                    continue
                if d>lim: break
                for v,ch,ws in GE[u]:
                    if v in done or any(x in K.net for x in ch[1:-1]): continue
                    nd=d+K.panjang(ch)+12
                    if nd<D0.get(v,1e9): D0[v]=nd; Pv[v]=(u,ch,ws); heapq.heappush(Q,(nd,v))
        best.sort(key=lambda b:abs(b[0]-230)); n=0
        for d,a,u,Pv in best[:120]:
            if a>u: continue
            ns=[u]; ws=[]; x=u
            while x!=a: y,ch,wx=Pv[x]; ns+=ch[::-1][1:]; ws+=wx[::-1]; x=y
            if any(v in K.net for v in ns[1:-1]) or not muat(ns,dm): continue
            c2=kp(K.P(ns[len(ns)//2])) or c; c2['blok']+=1; f=info(ns,ws,c2); K.terima(ns,ws,f); c2['jalan'].append(f['id']); return True
        return False
    def cabang(dm,lim):
        tot=0; done=collections.Counter()
        for ns,ws in S:
            ix=[i for i,v in enumerate(ns) if v in K.net]
            if not ix: continue
            for q,w in ((ns[ix[-1]:],ws[ix[-1]:]),(ns[:ix[0]+1][::-1],ws[:ix[0]][::-1])):
                if len(q)<2: continue
                c=kp(K.P(q[0]))
                if not c or c['blok']>=cukup+2 or done[id(c)]>=lim or c['buntu']>=6: continue
                L=0; ends=[]
                for i in range(1,len(q)):
                    L+=math.dist(K.P(q[i-1]),K.P(q[i]))
                    if L>260: break
                    if q[i] in K.J and L>45: ends.append(i)
                for end in ends[::-1][:4]:
                    r=q[:end+1]; c=kp(K.P(r[len(r)//2]))
                    if not c or not muat(r,dm,True): continue
                    f=info(r,w[:end],c); f['ujungBuntu']=True; K.terima(r,w[:end],f); c['jalan'].append(f['id']); c['buntu']+=1; done[id(c)]+=1; tot+=1; break
        return tot
    for dm in (62,50,42):
        a=telinga(dm,6); e=0
        for c in KP:
            while c['blok']<cukup and putar(c,dm): e+=1
        b=cabang(dm,1); a2=telinga(dm,6)
        for c in KP:
            while c['blok']<cukup and putar(c,dm): e+=1
        log('jarak',dm,'lurus',a+a2,'berputar',e,'cabang',b)
    b=cabang(42,2); a=telinga(42,maks); e=0; K.jarakMulut=24
    for dm in (38,32):
        for c in KP:
            while c['blok']<cukup and putar(c,dm): e+=1
    # kampungs that stay thin join their neighbour, or look further away
    for c in sorted(KP,key=lambda c:c['blok']):
        if c['blok']>=3: continue
        while c['blok']<3 and putar(c,32,650,390): e+=1
    for c in sorted(KP,key=lambda c:c['blok']):
        if c['blok']>=3: continue
        o=[x for x in KP if x is not c and not x.get('hapus') and math.dist(x['g'],c['g'])<560 and x['blok']+c['blok']<=8]
        if o:
            x=min(o,key=lambda x:(x['blok']<3 and x['blok']+c['blok']<3,math.dist(x['g'],c['g']))); t=x['blok']+c['blok']; wv=x['blok']/(t or 1)
            if t: x['g']=(x['g'][0]*wv+c['g'][0]*(1-wv),x['g'][1]*wv+c['g'][1]*(1-wv))
            x['blok']=t; x['jalan']+=c['jalan']; c['hapus']=True; c['ke']=x
    for r in K.road:
        while r.get('kampung') and r['kampung'].get('ke'): r['kampung']=r['kampung']['ke']
    KP[:]=[c for c in KP if not c.get('hapus')]
    log('terakhir',a,e,b,'kampung',len(KP))
    pangkas(K); return K.road[n0:]
def pangkas(K):
    """loose ends: cut back to the last crossing, short dead ends stay"""
    while True:
        deg=collections.Counter()
        for r in K.road:
            if r.get('n') and not r.get('utama'):
                for n in r['n']: deg[n]+=1
                deg[r['n'][0]]+=0
        ch=False
        for r in list(K.road):
            if not r.get('ujungBuntu'): continue
            n=r['n']; last=max((i for i in range(len(n)) if i==0 or deg[n[i]]>1 or n[i] in K.U['ALIAS']),default=0)
            if last==len(n)-1: r['ujungBuntu']=False; continue
            L=pan(r['p']); full=L[-1]; f=[K.P(x) for x in n]; Ls=pan(f); base=L[-1]*Ls[last]/(Ls[-1] or 1); tail=full-base
            if tail<=95 and tail>=38: continue
            cut=base+(80 if tail>95 else 0)
            if cut<38: K.road.remove(r); K.occ.buang(r['id']); ch=True; continue
            k=max(i for i in range(len(L)) if L[i]<=cut+.01); r['p']=r['p'][:k+1]; r['r']=r['r'][:k+1]; r['n']=[x for x,l in zip(n,Ls) if l*full/(Ls[-1] or 1)<=cut+1]; r['ujungBuntu']='pendek' if tail>95 else False; ch=ch or tail<=95
            if tail>95: r['ujungBuntu']=None
        if not ch: break
