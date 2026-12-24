"""Small roads: the real ones, thinned out. Strokes (streets that run on) are taken longest first, only when they keep clear of what is there already, and each kampung gets 3 to 8 blocks."""
from utama import *
import collections
from jaringan import dekat,jalur,heapq
# local roads that must be there (they reach a place, or link two parts of the town): id, name, kind, width, traffic, real places, real names
LOKAL=[]
def l(id,nama,kind,w,arah,pts,asli=(),rank=4,arahbebas=True): LOKAL.append(dict(id=id,nama=nama,kind=kind,w=w,walk={'street':1,'hill':.6}.get(kind,0),arah=arah,pts=pts,asli=asli or ('?',),rank=rank,arahbebas=arahbebas))
l('sumuk','Jalan Sumuk','street',5.5,'satu',[(-3227,-995),(-2336,-765)],('Jalan Arumdalu',),4,False)
l('sumuk-mlebu','Jalan Sumuk Mlebu','street',5.5,'satu',[(-2580,-712),(-2780,-795),(-2950,-600),(-3230,-665),(-3450,-500),(-3620,-395),(-3700,-415),(-3580,-590),(-3450,-780),(-3227,-995)],(),6)
LOKAL[-1]['tarik']=[((-2578,-707),None),((-2610,-764),(-2030,-608)),((-2741,-790),(-2134,-630)),((-2950,-600),None)] # room for the petrol station between the lane and the main road
l('trabasan','Trabasan','hill',5,'dua',[(-3227,-995),(-3650,-1800),(-4288,-2011)],('Jalan Rajek Wesi',))
l('brau','Jalan Brau','hill',5,'dua',[(-1293,-3260),(-2240,-3565),(-3300,-3200),(-2700,-2350),(-2700,-2900),(-1240,-2900)],('-',))
l('puhan','Jalan Puhan','hill',5,'dua',[(-1729,212),(-2600,700),(-2768,1624)],('Jalan Cempaka',))
l('gelombang','Jalan Gelombang','street',5.5,'dua',[(-1877,226),(-1256,1158),(-1094,1387)],('Jalan Gelombang Cinta',))
l('sumbergondo','Jalan Raya Sumbergondo','street',6,'dua',[(340,-4014),(760,-6000),(919,-6631),(390,-6600)],('Jalan Raya Sumbergondo','-'))
l('grojogan','Jalan Grojogan','street',5,'dua',[(167,-7463),(-900,-7750)],('Jalan Coban Talun',))
l('bulukerto','Jalan Raya Bulu','street',5.5,'dua',[(280,-3020),(910,-3461),(1170,-2200)],('Jalan Maruwan','-'))
l('bumiaji','Jalan Punden','street',5.5,'dua',[(1170,-2200),(1676,-1736),(1528,-725)],())
l('kali-karet','Jalan Lembah','street',5.5,'dua',[(1528,-725),(1762,77),(1750,690)],())
l('imam-bonjol-atas','Jalan Imam Bonjol Atas','street',6,'dua',[(384,1065),(-585,1057)],('Jalan Imam Bonjol Atas',))
l('kartika','Jalan Kartika','street',6,'dua',[(-211,1132),(-241,1370),(-298,1433),(-314,1517)],('Jalan Kartika',),6) # runs south along the body museum and the oldest park, down to its car park
LOKAL[-1]['tarik']=[((-211,1132),None),((-241,1370),(-198,935)),((-298,1433),(-206,1112)),((-314,1517),(-222,1186))]
l('martorejo','Jalan Wetan Deso','street',5.5,'dua',[(6020,4327),(4795,4142),(4279,4014)],('Jalan Martorejo',))
l('soetomo','Jalan Dokter Sutomo','street',5.5,'dua',[(3751,4255),(4923,4358)],('Jalan Dokter Soetomo',))
l('katesan','Jalan Mojorejo','street',6,'dua',[(2987,4128),(3257,3307),(3581,3248)],('Jalan A.P III Katjoeng Permadi','Jalan Trunojoyo'))
l('gunung-resik','Jalan Resik','street',5,'dua',[(1421,4995),(1062,5424)],())
l('tawang-argo','Jalan Tawang Argo','street',5.5,'dua',[(60,-625),(200,-680),(355,-650),(350,-590)],('Jalan Tawang Argo','-'))
l('panderman-wetan','Jalan Panderman Wetan','street',6,'dua',[(340,-28),(522,-28),(525,60),(1120,12)],('Jalan Panderman','Jalan Sutan Hasan Halim'))
LOKAL[-1]['awal']=(320,-30)
l('anjasmoro','Jalan Anjasmoro','street',5.5,'dua',[(350,-590),(345,-400),(345,-300),(350,-102),(495,-90),(522,-28)],())
l('mustari','Jalan Mustari','street',5.5,'dua',[(-536,468),(-156,541),(60,570),(246,597)],('Jalan Mustari','Jalan Utomo Rejo'))
l('sudi-kidul','Jalan Sudi Mampir Kidul','street',5.5,'dua',[(57,235),(57,310),(57,415)],()) # the real street south of the square, from the mouth where the invented hill road was
LOKAL[-1]['awal']=(-70,147.5)
l('minta-suara','Jalan Minta Suara','street',5,'dua',[(-145,413),(205,415)],('Jalan Minsuarso','-'))
l('pangeran-cilik','Jalan Pangeran Cilik','street',5,'dua',[(-142,348),(57,308),(213,306)],())
l('sela','Jalan Sela','street',5,'dua',[(-142,348),(-145,413),(-156,541),(-187,885)],())
# the mouths of the alleys that leave the old town to the north: game points by hand, with the real street beside them
TANGAN=[('gang-kelud','Gang Kagok','lane',2.6,[(92,-210),(86,-232),(66,-256),(42,-284),(34,-330)],[(243,-395),(240,-450),(236,-500),(210,-540),(206,-620)],'tawang-argo'),
 ('gang-kancil','Gang Kancil','lane',2.6,[(-150,-210),(-149,-232),(-128,-262),(-90,-284),(-54,-287),(-14,-280),(14,-281),(42,-284)],[(-30,-400),(0,-430),(48,-440),(95,-450),(130,-510),(160,-508),(190,-505),(210,-540)],None),
 ('undakan-satus','Undakan Satus','lane',2.6,[(-62,-210),(-60,-240),(-54,-287)],[(42,-385),(42,-430),(130,-510)],None),
 ('gang-welut','Gang Welut','lane',2.6,[(15,-210),(12,-240),(14,-281)],[(130,-395),(160,-450),(190,-505)],None)]
from samar import nama_jalan
for q in LOKAL: nama_jalan(q)
BATAS=lambda p:-4500<p[0]<7400 and -15000<p[1]<5650 and not(p[0]>5450 and p[1]<3150 and p[1]>-6000) and not(p[0]>4550 and p[1]<100) and not(p[0]<-3350 and p[1]<-2030) and not(p[0]>4700 and p[1]>5000 and p[0]<5400) and not(p[1]>5050 and p[0]>5600) and not(p[1]>5000 and 1700<p[0]<4200) and not(p[0]<-4350 and p[1]>-1900)
OKH={'unclassified','residential','living_street','service','track'}
def garis_real(ns): return [XY[n] for n in ns]
class Kecil:
    def __init__(s,L,U,log=print):
        s.L=L; s.U=U; s.log=log; s.road=[]; s.occ=Peta2(); s.pos={}; s.net=set(); s.kakek={}; s.tapak=[]; s.sisi=set(); s.jarakMulut=36
        # places of the real nodes on the main roads
        for n,(id,i) in U['ALIAS'].items():
            ch,k=U['S0'][(id,i)]; s.pos[n]=U['OUT'][ch][1][k]; s.kakek[n]=id
        for q in R:
            ch,k0=U['S0'][(q['id'],0)]; _,k1=U['S0'][(q['id'],len(q['n'])-1)]; a,b=min(k0,k1),max(k0,k1); ch,p,rs,near,ds=U['OUT'][ch]
            pts=p[a:b+1]; s.road.append(dict(q,p=pts,r=rs[a:b+1],utama=True,ways=q['ways'])); s.occ.tambah(pts,q['id'])
            q['garis']=pts
        s.net=set(s.pos); s.mulut=[]  # mouths on roads
        for j in U['J']: s.mulut.append((U['pos'][min(j)],'simpang'))
        s.tepi=[(LAMA[k][-1]) for k in LAMA]
    def P(s,n):
        if n not in s.pos: s.pos[n]=s.L(*XY[n])
        return s.pos[n]
    # ---- the graph of small ways
    def graf(s):
        s.adj=collections.defaultdict(list)
        for w in W.values():
            if w['h'] not in OKH: continue
            for a,b in zip(w['n'],w['n'][1:]):
                if a in s.U['ALIAS'] and b in s.U['ALIAS']: continue
                if not(BATAS(XY[a]) and BATAS(XY[b])): continue
                if dikota(s.P(a)) or dikota(s.P(b)): continue
                s.adj[a].append((b,w['id'])); s.adj[b].append((a,w['id']))
        J={n for n,e in s.adj.items() if len(e)!=2 or n in s.U['ALIAS']}; s.J=J; seen=set(); E=[]
        for a in J:
            for b,w in s.adj[a]:
                if (a,b) in seen: continue
                ch=[a,b]; ws=[w]; seen.add((a,b))
                while ch[-1] not in J:
                    nx=[(c,v) for c,v in s.adj[ch[-1]] if c!=ch[-2]]
                    if not nx: break
                    ch.append(nx[0][0]); ws.append(nx[0][1])
                    if len(ch)>4000: break
                seen.add((ch[-1],ch[-2])); E.append((ch,ws))
        s.E=E; s.log('potongan jalan kecil',len(E))
    def goresan(s):
        """streets that run on through a crossing become one stroke"""
        ends=collections.defaultdict(list)
        for i,(ch,ws) in enumerate(s.E): ends[ch[0]].append((i,0)); ends[ch[-1]].append((i,1))
        mate={}
        def arah(i,e):
            ch=s.E[i][0]; q=ch if e==0 else ch[::-1]; a=XY[q[0]]; k=1
            while k<len(q)-1 and math.dist(a,XY[q[k]])<18: k+=1
            b=XY[q[k]]; return math.atan2(b[1]-a[1],b[0]-a[0])
        nm=lambda i,e:W[s.E[i][1][0 if e==0 else -1]]['t'].get('name')
        for n,L in ends.items():
            if n in s.U['ALIAS']: continue
            c=[]
            for x in range(len(L)):
                for y in range(x+1,len(L)):
                    if L[x][0]==L[y][0]: continue
                    t=abs((arah(*L[x])-arah(*L[y])+math.pi)%(2*math.pi)-math.pi); t=math.degrees(math.pi-t); same=nm(*L[x]) and nm(*L[x])==nm(*L[y])
                    if t<(75 if same else 38): c.append((t-(30 if same else 0),L[x],L[y]))
            for t,a,b in sorted(c):
                if a not in mate and b not in mate: mate[a]=b; mate[b]=a
        used=set(); S=[]
        for i in range(len(s.E)):
            if i in used: continue
            # walk back to the start
            cur=(i,0); vis={i}
            while cur in mate and mate[cur][0] not in vis: j,e=mate[cur]; vis.add(j); cur=(j,1-e)
            nodes=[]; ws=[]; c=cur; 
            while True:
                j,e=c; used.add(j); ch,w=s.E[j]; ch=ch if e==0 else ch[::-1]; w=w if e==0 else w[::-1]; nodes+=ch if not nodes else ch[1:]; ws+=w; o=(j,1-e)
                if o in mate and mate[o][0] not in used: c=mate[o]
                else: break
            S.append((nodes,ws))
        return S
    def panjang(s,ns): return sum(math.dist(s.P(a),s.P(b)) for a,b in zip(ns,ns[1:]))
    # ---- is there room for it?
    def muat(s,ns,dmin,buntu=False,paksa=False):
        p=[s.P(n) for n in ns]; L=pan(p)[-1]
        if L<34: return 'pendek'
        if math.dist(p[0],p[-1])<20 and L<150: return 'pendek'
        for e in ((0,) if buntu else (0,-1)):
            if ns[e] in s.U['ALIAS']:
                d,_=s.dekat_mulut(p[e],ns[e])
                if d<s.jarakMulut: return 'mulut'
        S=rata(p,8); s0=pan(S); m=min(dmin*1.05,L*.42)
        for q,t in zip(S,s0):
            if s.kena(q): return 'tapak'
            if t<m or (not buntu and t>L-m): 
                continue
            if s.occ.dekat(q,min(dmin,max(24,t*.8))  )[1]: return 'rapat'
            if s.occ.dekat(q,20)[1]: return 'rapat'
        return None
    def dekat_mulut(s,p,n):
        b=(99,None)
        for q,t in s.mulut:
            d=math.dist(p,q)
            if d<b[0] and t!=n: b=(d,t)
        return b
    def kena(s,q,g=6):
        for T in s.tapak:
            dx,dz=q[0]-T['x'],q[1]-T['z']
            if abs(dx)+abs(dz)>T['R']*1.5: continue
            c,si=math.cos(T['a']),math.sin(T['a'])
            # a = facing (sin a, cos a); u along the front, v outwards
            u=dx*c-dz*si; v=dx*si+dz*c
            if abs(u)<T['w']/2+g and abs(v)<T['d']/2+g: return True
        return False
    def terima(s,ns,ws,info):
        g=[s.P(n) for n in ns]; rp=[XY[n] for n in ns]; sl=pan(g); n=max(2,round(sl[-1]/6)); ds=sl[-1]/n; p=[di(g,sl,ds*i) for i in range(n+1)]; k=0; rs=[]; pin={0:g[0],n:g[-1]}
        for i in range(n+1):
            while k<len(sl)-2 and sl[k+1]<ds*i: k+=1
            u=max(0,min(1,(ds*i-sl[k])/((sl[k+1]-sl[k]) or 1))); rs.append((rp[k][0]+(rp[k+1][0]-rp[k][0])*u,rp[k][1]+(rp[k+1][1]-rp[k][1])*u))
        for v in range(1,len(ns)-1):
            if ns[v] in s.net: pin[min(n-1,max(1,round(sl[v]/ds)))]=g[v]
        q=halus(p,pin,9 if info['kind']!='hill' else 11,ds,awal=5,maks=16)
        for v,nn in enumerate(ns): s.pos[nn]=q[min(n,round(sl[v]/ds))] if nn not in s.net else s.pos[nn]
        s.road.append(dict(info,p=q,r=rs,ways=list(dict.fromkeys(ws)),n=ns)); s.occ.tambah(q,info['id'])
        for nn in ns:
            if nn not in s.net: s.net.add(nn); s.kakek[nn]=info['id']
        for e in (0,-1): s.mulut.append((s.pos[ns[e]],ns[e]))
        for i,a in enumerate(ns): 
            if i: s.sisi.add((a,ns[i-1])); s.sisi.add((ns[i-1],a))
        return q
def dikota(p):
    for a,b,c,d in ((-381.25,-84.375,-306.25,159.375),(-306.25,-125,187.5,146.875),(-237.5,-212.5,187.5,-125),(187.5,-59.375,331.25,18.75),(187.5,81.25,331.25,146.875)):
        if a-4<p[0]<c+4 and b-4<p[1]<d+4: return True
    return False
