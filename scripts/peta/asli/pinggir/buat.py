#!/usr/bin/env python3
"""Turns isi.txt (what stands where, in metres of the researched stretches) into docs/peta-besar/patokan/pinggir.json
(per road of peta.json, in real metres along titikAsli). Run it again after isi.txt or the roads of peta.json have changed.
python3 scripts/peta/asli/pinggir/buat.py [peta.json] [out] [isi.txt]"""
import json,math,shlex,sys,collections,os
HERE=os.path.dirname(os.path.abspath(__file__)); P=os.path.join(HERE,'../../../../docs/peta-besar/'); peta=json.load(open(sys.argv[1] if len(sys.argv)>1 else P+'peta.json')); out=sys.argv[2] if len(sys.argv)>2 else P+'patokan/pinggir.json'
D={n:json.load(open(P+'patokan/'+n+'.json'))['roads'] for n in('batu','bumiaji','junrejo')}
lon0,lat0=112.5258,-7.8712; KX=111320*math.cos(math.radians(lat0)); KZ=110574; xz=lambda q:((q[0]-lon0)*KX,-(q[1]-lat0)*KZ)
VAR={'pohon':'jenis','median':'isi','ladang':'isi','halte':'buah','tembok':'jenis','pagar':'jenis','rel':'jenis','selokan':'jenis','lampu':'jenis','gapura':'jenis','pagar-tanaman':'jenis','kerb':'warna'}
R={}
for r in peta['roads']:
    t=r.get('titikAsli')
    if not t or r['w']<5 or r['id'][0]=='a' and r['id'][:2]=='a-' : continue
    s=[0]
    for a,b in zip(t,t[1:]): s.append(s[-1]+math.dist(a,b))
    R[r['id']]=(t,s,r)
def project(q,id):
    t,s,_=R[id]; best=(1e9,0)
    for i in range(len(t)-1):
        a,b=t[i],t[i+1]; dx,dz=b[0]-a[0],b[1]-a[1]; L=dx*dx+dz*dz or 1; u=max(0,min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/L)); d=math.hypot(q[0]-a[0]-dx*u,q[1]-a[1]-dz*u)
        if d<best[0]: best=(d,s[i]+u*math.sqrt(L))
    return best
big=[k for k,(t,s,r) in R.items() if s[-1]>200 and r['w']>=5.5 or k in('puhan','k1')]
SKIP={('batu',9),('batu',17),('batu',18),('batu',63),('batu',64)} # inside the old town, without a road of its own on the folded map, or (batu 9) now the grass triangle of the thumb: see jempol-kulon in isi.txt
def over(q,id,L):
    """metre on the road; beyond its end when the road goes on in reality"""
    d,m=project(q,id); E=R[id][1][-1]
    if d>45 and m<1: return d,-d
    if d>45 and m>E-1: return d,E+d
    return d,m
def legs(a,b):
    """the stretch a-b as pieces of roads: [(id, m0, m1)], and how far the worse end is from the line"""
    c=sorted((max(project(a,k)[0],project(b,k)[0]),k) for k in big)
    if c[0][0]<70: k=c[0][1]; return [(k,project(a,k)[1],project(b,k)[1])],c[0][0]
    ka=min(big,key=lambda k:project(a,k)[0]); kb=min(big,key=lambda k:project(b,k)[0]); da,ma=project(a,ka); db,mb=project(b,kb)
    if ka!=kb and max(da,db)<70:
        best=None # through the end that both have in common
        for ea in(0,R[ka][1][-1]):
            d,m=project(R[ka][0][0 if ea==0 else -1],kb)
            if best is None or d<best[0]: best=(d,ea,m)
        for eb in(0,R[kb][1][-1]):
            d,m=project(R[kb][0][0 if eb==0 else -1],ka)
            if d<best[0]: best=(d,m,eb)
        if best[0]<60: return [(ka,ma,best[1]),(kb,best[2],mb)],max(da,db,best[0])
    k=ka if da<db else kb; return [(k,over(a,k,0)[1],over(b,k,0)[1])],min(da,db)
J=collections.defaultdict(list); far=[]; used=set()
for n,line in enumerate(open(sys.argv[3] if len(sys.argv)>3 else os.path.join(HERE,'isi.txt')),1):
    line=line.strip()
    if not line or line[0]=='#': continue
    head,side,body=[q.strip() for q in line.split('|')]; dist,i=head.split(); own=dist=='jalan'; w=shlex.split(body)
    if own: L=R[i][1][-1]
    else:
        st=D[dist][int(i)]; used.add((dist,int(i))); a0=st['fromMetre']; L=st.get('toMetre',a0+st['metres'])-a0
        if (dist,int(i)) in SKIP: continue
    k,_,v=w[0].partition(':'); f0,f1=0,L; e={'k':k}; o={}
    if v: o[VAR[k]]=v
    for q in w[1:]:
        if q=='trotoar': e['trotoar']=True; continue
        if '=' not in q: f0,f1=[float(x) for x in q.split('-')]; continue
        a,b=q.split('=',1)
        try: b=float(b); b=int(b) if b==int(b) else b
        except ValueError: pass
        (e if a in('d','masuk','lebar','landmark') else o)[a]=b
    if f1>L+1: print('baris',n,'lebih panjang dari ruas',f1,L)
    p,d=([(i,0,L)],0) if own else legs(xz(st['from']),xz(st['to'])); tot=sum(abs(b-a) for _,a,b in p) or 1
    if d>70: far.append((head,round(d),[q[0] for q in p]))
    at=0
    for id,m0,m1 in p:
        E=R[id][1][-1]; l=abs(m1-m0)/tot; g0,g1=(f0/L-at)/l if l else 0,(f1/L-at)/l if l else 0; at+=l; g0c,g1c=max(0,g0),min(1,g1)
        if g1c<g0c or (g1c-g0c)*abs(m1-m0)<(0 if side=='X' else 3): continue
        rev=m1<m0; x0,x1=m0+(m1-m0)*g0c,m0+(m1-m0)*g1c; s={'L':'kiri','R':'kanan','B':'dua','T':'tengah','X':'lintang'}[side]
        if max(x0,x1)<=0 or min(x0,x1)>=E: continue
        x0,x1=max(0,min(E,x0)),max(0,min(E,x1))
        if rev: x0,x1=x1,x0; s={'kiri':'kanan','kanan':'kiri'}.get(s,s)
        J[id].append({'k':k,'sisi':s,'dari':round(x0),'sampai':round(x1),**{q:e[q] for q in e if q!='k'},**({'o':o} if o else {}),'dariRuas':'rekaan' if own else f'{dist} {i}'})
for n in D:
    m=[i for i in range(len(D[n])) if (n,i) not in used]
    if m: print('ruas tanpa isi',n,m)
for id in J: J[id].sort(key=lambda q:(q['dari'],q['sisi']))
J=dict(sorted(J.items(),key=lambda q:-R[q[0]][1][-1]))
doc={'tentang':'Apa yang berdiri di pinggir jalan besar, dari meter ke meter. Dibaca src/region/pinggir-rencana.ts (rencanaPinggir). Dibuat dari patokan/{batu,bumiaji,junrejo}.json bagian roads oleh scripts/peta/asli/pinggir/buat.py dari isi.txt di sebelahnya: ubah isi.txt, lalu jalankan. dariRuas = distrik dan nomor urut di bagian roads; rekaan = disusun sendiri menurut watak jalan sebelahnya.',
 'ukuran':'dari dan sampai = meter ASLI di sepanjang titikAsli jalan itu di peta.json; rencanaPinggir melipatnya ke meter peta. sisi dilihat searah pts. d = kedalaman tanah yang diminta, masuk = jarak dari trotoar, trotoar = berdiri di trotoar, lebar = lebar tapak dalam meter peta. landmark = ruas ini sudah menjadi landmark itu, jangan dibuatkan tapak.',
 'jenis':'lihat docs/peta-besar/patokan/selesai-jalan.md','tanpaPohon':['brantas'],'jalan':{}}
for id,l in J.items(): doc['jalan'][id]={'nama':R[id][2]['name'],'panjangAsli':round(R[id][1][-1]),'ruas':l}
s=json.dumps(doc,ensure_ascii=False,indent=1); import re
s=re.sub(r'\{\n\s+"k": (.*?)\n\s+\}(?=[,\n])',lambda m:'{ "k": '+re.sub(r'\s*\n\s*',' ',m[1])+' }',s,flags=re.S); open(out,'w').write(s+'\n'); json.loads(s)
c=collections.Counter(q['k'] for l in J.values() for q in l); print(len(J),'jalan,',sum(c.values()),'ruas',dict(c)); print('jauh dari jalan peta:',far); print({k:len(v) for k,v in J.items()})
