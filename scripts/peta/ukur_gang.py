"""Measures the pattern of the alleys, ours and the real ones, in exactly the same way. python3 scripts/peta/ukur_gang.py [district ...] [--dir public/peta]
Real: data/raw/osm.json, 2.15 x 2.06 km round the real square. Ours: the finished squares and jalan.json. Read-only."""
import json, math, glob, sys, collections, os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'); A=sys.argv[1:]; DIR=os.path.join(R,'public/peta')
if '--dir' in A: i=A.index('--dir'); DIR=A[i+1]; A=A[:i]+A[i+2:]
hyp=math.hypot
def seg(px,pz,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]; L=dx*dx+dz*dz or 1; t=max(0,min(1,((px-a[0])*dx+(pz-a[1])*dz)/L)); return hyp(a[0]+dx*t-px,a[1]+dz*t-pz),t
def cross(a,b,c,d):
    r=(b[0]-a[0],b[1]-a[1]); s=(d[0]-c[0],d[1]-c[1]); D=r[0]*s[1]-r[1]*s[0]
    if abs(D)<1e-9: return None
    t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/D; u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/D; return (t,u) if -1e-6<=t<=1+1e-6 and -1e-6<=u<=1+1e-6 else None
class Line:
    def __init__(s,name,p,half,big,where=''):
        s.name,s.p,s.half,s.big,s.where=name,p,half,big,where; s.S=[0]
        for a,b in zip(p,p[1:]): s.S.append(s.S[-1]+hyp(b[0]-a[0],b[1]-a[1]))
        s.L=s.S[-1]; s.at=[]
def study(lines,pad):
    H=collections.defaultdict(list); C=24
    for n,l in enumerate(lines):
        for i,(a,b) in enumerate(zip(l.p,l.p[1:])):
            for X in range(int((min(a[0],b[0])-8)//C),int((max(a[0],b[0])+8)//C)+1):
                for Z in range(int((min(a[1],b[1])-8)//C),int((max(a[1],b[1])+8)//C)+1): H[X,Z].append((n,i))
    small=[l for l in lines if not l.big]; mouths=collections.defaultdict(list); ang=[]; dead=set(); events=[]  # (point, line, s, end?)
    for n,l in enumerate(lines):
        if l.big: continue
        for e,(x,z) in enumerate((l.p[0],l.p[-1])):
            best=None
            for m,i in H[int(x//C),int(z//C)]:
                if m==n: continue
                o=lines[m]; d,t=seg(x,z,o.p[i],o.p[i+1]); d-=o.half
                if d<pad and (best is None or d<best[0]-.01): best=(d,m,i,t)
            if best is None: dead.add((n,e)); continue
            _,m,i,t=best; o=lines[m]; s=o.S[i]+(o.S[i+1]-o.S[i])*t; l.at.append(0 if e==0 else l.L); a,b=o.p[i],o.p[i+1]; P=(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t); events.append((P,n,m)); o.at.append(s)
            q=l.p[1] if e==0 else l.p[-2]; v=(q[0]-x,q[1]-z); d=(b[0]-a[0],b[1]-a[1]); c=d[0]*v[1]-d[1]*v[0]; g=abs(math.degrees(math.atan2(abs(c),d[0]*v[0]+d[1]*v[1])))
            if o.big and 2<s<o.L-2: mouths[m,1 if c>0 else -1].append(s); ang.append(g)
    done=set()
    for k,L in list(H.items()):
        for u in range(len(L)):
            for w in range(u):
                (m,i),(n,j)=L[u],L[w]
                if m==n or (lines[m].big and lines[n].big) or (min((m,i),(n,j)),max((m,i),(n,j))) in done: continue
                done.add((min((m,i),(n,j)),max((m,i),(n,j)))); c=cross(lines[m].p[i],lines[m].p[i+1],lines[n].p[j],lines[n].p[j+1])
                if not c: continue
                sm=lines[m].S[i]+(lines[m].S[i+1]-lines[m].S[i])*c[0]; sn=lines[n].S[j]+(lines[n].S[j+1]-lines[n].S[j])*c[1]
                if 2.5<sm<lines[m].L-2.5 and 2.5<sn<lines[n].L-2.5: lines[m].at.append(sm); lines[n].at.append(sn)
    piece=[];pd=[];bend=[];nodes=[]
    for n,l in enumerate(lines):
        if l.big: continue
        for a,b in zip(l.p,l.p[1:]): pass
        cut=sorted(l.at+[0,l.L]); K=[cut[0]]
        for c in cut[1:]:
            if c-K[-1]>3: K.append(c)
        K[-1]=l.L if l.L-K[-1]<3 else K[-1]
        pt=lambda s:next(((a[0]+(b[0]-a[0])*(s-s0)/((s1-s0) or 1),a[1]+(b[1]-a[1])*(s-s0)/((s1-s0) or 1)) for a,b,s0,s1 in zip(l.p,l.p[1:],l.S,l.S[1:]) if s<=s1+1e-6),l.p[-1])
        for a,b in zip(K,K[1:]):
            d=((n,0) in dead and a<3) or ((n,1) in dead and b>l.L-3); piece.append(b-a); (pd.append(b-a) if d else None); u,v=pt(a),pt(b); D=hyp(u[0]-v[0],u[1]-v[1]); (bend.append((b-a)/D) if D>20 else None)
        for k in K:
            if (k<3 and (n,0) in dead) or (k>l.L-3 and (n,1) in dead): continue
            nodes.append((pt(k),2 if 3<k<l.L-3 else 1,n))
    for n,l in enumerate(lines):
        if l.big:
            for s in l.at:
                for a,b,s0,s1 in zip(l.p,l.p[1:],l.S,l.S[1:]):
                    if s0<=s<=s1: t=(s-s0)/((s1-s0) or 1); nodes.append(((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t),2,n)); break
    G=collections.defaultdict(list); groups=[]
    for p,arms,n in nodes:
        k=(int(p[0]//8),int(p[1]//8)); hit=None
        for X in (-1,0,1):
            for Z in (-1,0,1):
                for g in G[k[0]+X,k[1]+Z]:
                    if hyp(g['p'][0]-p[0],g['p'][1]-p[1])<max(5.5 if lines[n].big else 4,g['r']): hit=g; break
                if hit: break
            if hit: break
        if hit: hit['a'][n]=max(hit['a'].get(n,0),arms)
        else: g={'p':p,'a':{n:arms},'r':6 if lines[n].big else 4}; G[k].append(g); groups.append(g)
    deg=collections.Counter(min(5,sum(g['a'].values())) for g in groups); gap=[]
    for v in mouths.values(): v.sort(); gap+=[b-a for a,b in zip(v,v[1:]) if 3<b-a<400]
    # how much it looks like squared paper: 1 = every way in a 300 m tile runs along two directions at right angles
    T=collections.defaultdict(lambda:[0,0,0]); busy=set()
    for l in small:
        for a,b in zip(l.p,l.p[1:]):
            L=hyp(b[0]-a[0],b[1]-a[1]); t=T[int(a[0]//300),int(a[1]//300)]; h=4*math.atan2(b[1]-a[1],b[0]-a[0]); t[0]+=L*math.cos(h); t[1]+=L*math.sin(h); t[2]+=L; k=max(1,int(L//25))
            for i in range(k+1): busy.add((int((a[0]+(b[0]-a[0])*i/k)//100),int((a[1]+(b[1]-a[1])*i/k)//100)))
    grid=sum(hyp(t[0],t[1]) for t in T.values())/max(1,sum(t[2] for t in T.values())); km=sum(l.L for l in small)/1000; ha=max(1,len(busy)); J=deg[3]+deg[4]+deg[5]
    f=lambda v,t:round(sorted(v)[int(t*(len(v)-1))]) if v else 0; q=lambda v:f'{f(v,.1):>4}{f(v,.25):>5}{f(v,.5):>5}{f(v,.75):>5}{f(v,.9):>5}'
    return dict(mulut=q(gap),simpang=q([p for p in piece if p>4]),buntu=q(pd),porsi=round(100*len(pd)/max(1,len(piece))),tiga=round(100*deg[3]/max(1,J)),sudut=q(ang),kelok=round(sorted(bend)[int(.9*(len(bend)-1))],2) if bend else 0,kisi=round(grid,2),rapat=round(km/ha*100,1),titik=round(J/ha*100),km=round(km,1))
def real():
    el=json.load(open(R+'/data/raw/osm.json'))['elements']; KX=111320*math.cos(math.radians(-7.8712)); KZ=110574; P=lambda g:((g['lon']-112.5268)*KX,-(g['lat']+7.8712)*KZ); BIG={'primary','secondary','tertiary','primary_link','secondary_link'}; SM={'residential','living_street','service','unclassified','pedestrian','path','footway','steps','track'}; NAMED=('Jalan Bromo','Jalan Semeru','Jalan Brantas','Jalan Sudiro','Jalan Kartini','Jalan Munif'); inb=lambda p:-1050<p[0]<1100 and -1000<p[1]<1060; o=[]
    for e in el:
        t=e.get('tags',{})
        if e['type']!='way' or 'geometry' not in e or t.get('highway') not in BIG|SM: continue
        p=[P(g) for g in e['geometry']]; p=[a for i,a in enumerate(p) if not i or hyp(a[0]-p[i-1][0],a[1]-p[i-1][1])>.05]
        run=[]
        for a in p+[None]:
            if a and inb(a): run.append(a)
            else:
                if len(run)>1: o.append(Line(t.get('name',''),run,0,t['highway'] in BIG or t.get('name') in NAMED))
                run=[]
    return o
def ours(only=None):
    o=[]; part=collections.defaultdict(list); J=json.load(open(DIR+'/jalan.json'))
    for f in glob.glob(DIR+'/*_*.json'):
        d=json.load(open(f))
        for a in d['alleys']: part[a['id']].append((a['name'],[(q[0],q[2]) for q in a['p']],a['w'],d['district']))
    for v in part.values():
        L=[list(x[1]) for x in v]; ch=True
        while ch and len(L)>1:
            ch=False
            for i in range(len(L)):
                for j in range(len(L)):
                    if i!=j and hyp(L[i][-1][0]-L[j][0][0],L[i][-1][1]-L[j][0][1])<.3: L[i]+=L[j][1:]; L.pop(j); ch=True; break
                if ch: break
        for p in L: o.append(Line(v[0][0],p,v[0][2]/2,False,v[0][3]))
    if only: keep=[l for l in o if l.where in only]; o=keep
    box=[min(q[0] for l in o for q in l.p)-60,min(q[1] for l in o for q in l.p)-60,max(q[0] for l in o for q in l.p)+60,max(q[1] for l in o for q in l.p)+60]
    for r in J['roads']:
        p=[(q[0],q[2]) for q in r['p']]
        if any(box[0]<x<box[2] and box[1]<z<box[3] for x,z in p): o.append(Line(r['name'],p,r['w']/2+r.get('walk',0),True))
    return o
if __name__=='__main__':
    ds=A or sorted({json.load(open(f))['district'] for f in glob.glob(DIR+'/*_*.json')}); rows=[('BATU ASLI',study(real(),.6))]
    if not A: rows.append(('SEMUA KITA',study(ours(),1.6)))
    for d in ds:
        try: rows.append((d,study(ours({d}),1.6)))
        except ValueError: pass
    print('10 25 50 75 90 persen'); print(f"{'':16}{'jarak mulut (m)':^26}{'antar simpang (m)':^26}{'gang buntu (m)':^26}{'sudut':^26} buntu% tiga% kelok kisi km/km2 simpang/km2  km")
    for n,s in rows: print(f"{n[:15]:16}{s['mulut']:26}{s['simpang']:26}{s['buntu']:26}{s['sudut']:26}{s['porsi']:>6}{s['tiga']:>6}{s['kelok']:>6}{s['kisi']:>5}{s['rapat']:>7}{s['titik']:>9}{s['km']:>8}")
