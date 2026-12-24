"""Everything together, called by ../padat.py: buatpeta(folder) -> peta.json and lipatan.json"""
from susun import *
from tempat import *
from nama_gang import namai
from kawasan import KAW
from atur_tempat import KOTA_UBAH,BELOK,PANDANGAN,BENTUK
from samar import tempat as nama_tempat
import sys,pickle,os
B1=lambda q:[round(q[0],1),round(q[1],1)]
def waktu(p,vmaks=60/3.6,lat=4.2,gas=2.6,rem=4.5):
    """seconds on a motorbike along p: 60 km/h at most, slower in bends (4.2 m/s2 sideways), honest throttle and brakes, standing start"""
    q=rata(p,6); n=len(q); ds=pan(q)[-1]/(n-1); v=[vmaks]*n; v[0]=2
    for i in range(3,n-3):
        a,b,c=q[i-3],q[i],q[i+3]; A,B,C=math.dist(a,b),math.dist(b,c),math.dist(a,c); K_=abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*2/((A*B*C) or 1e-9); v[i]=min(vmaks,math.sqrt(lat/max(K_,1e-5)))
    for i in range(1,n): v[i]=min(v[i],math.sqrt(v[i-1]**2+2*gas*ds))
    for i in range(n-2,-1,-1): v[i]=min(v[i],math.sqrt(v[i+1]**2+2*rem*ds))
    return sum(2*ds/(a+b) for a,b in zip(v,v[1:]))
def sungai(L,road):
    E=[]
    for f in (PJ+'data/asli/5.json',PJ+'data/asli/utara/u6.json'):
        if os.path.exists(f):
            for e in json.load(open(f))['elements']:
                if e['type']=='way' and e.get('tags',{}).get('waterway') in('river','stream') and e['id'] not in [x['id'] for x in E]: E.append(e)
    # join the pieces that follow each other
    seg=[dict(n=e['nodes'],p=[((q['lon']-lon0)*KX,-(q['lat']-lat0)*KZ) for q in e['geometry']],nm=e['tags'].get('name'),k=e['tags']['waterway']) for e in E]
    ch=True
    while ch:
        ch=False; st=collections.defaultdict(list)
        for s in seg: st[s['n'][0]].append(s)
        for s in seg:
            c=[t for t in st[s['n'][-1]] if t is not s and (t['nm']==s['nm'] or not t['nm'] or not s['nm'])]
            if c:
                t=c[0]; s['n']=s['n']+t['n'][1:]; s['p']=s['p']+t['p'][1:]; s['nm']=s['nm'] or t['nm']; s['k']='river' if 'river' in(s['k'],t['k']) else 'stream'; seg.remove(t); ch=True; break
    out=[]
    for s in seg:
        L0=pan(s['p'])[-1]; br=s['nm'] and 'Brantas' in s['nm']
        run=[]; runs=[run]
        for q in s['p']:
            g=L(*q)
            if abs(g[0])<4990 and abs(g[1])<4990 and -5200<q[0]<7400 and -15100<q[1]<5700: run.append(g)
            elif run: run=[]; runs.append(run)
        for r in runs:
            if len(r)<2 or pan(r)[-1]<(150 if br else 420): continue
            q=halus(rata(r,9),{},8,9,awal=4,maks=20); I=sederhana(q,1.2); out.append(dict(name='Kali Berantas' if br else (s['nm'] and 'Kali Cilik') or 'Selokan Gedhe',asli=s['nm'] or '-',w=[2.2,11] if br else [1,3.5],p=[B1(q[i]) for i in I]))
    return out
def silang(a,b,c,d):
    r=(b[0]-a[0],b[1]-a[1]); s=(d[0]-c[0],d[1]-c[1]); k=r[0]*s[1]-r[1]*s[0]
    if abs(k)<1e-9: return None
    t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/k; u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/k
    return (t,u) if 0<=t<=1 and 0<=u<=1 else None
def sambung(K):
    """an end that almost touches a road is brought onto it"""
    share=collections.Counter(tuple(B1(q)) for r in K.road for q in r['p'])
    for r in K.road:
        for e in (0,-1):
            q=r['p'][e]
            if share[tuple(B1(q))]>1 or r.get('ujung') and e==-1: continue
            b=min((dekat_garis(o['p'],q)[0],i) for i,o in enumerate(K.road) if o is not r)
            if b[0]<16:
                o=K.road[b[1]]; c=di(o['p'],pan(o['p']),dekat_garis(o['p'],q)[1]); sisip(o,c); r['p'][e]=c; share[tuple(B1(c))]+=2; log('disambung',r['id'],o['id'],round(b[0],1))
def siku(K):
    """a small road meets the road it joins at 45 degrees or more"""
    at=collections.defaultdict(list)
    for r in K.road:
        for i,q in enumerate(r['p']): at[tuple(B1(q))].append((r,i))
    for r in K.road:
        if r.get('utama'): continue
        for e in (0,1):
            p=r['p'] if e==0 else r['p'][::-1]; q=p[0]; S=pan(p)
            if S[-1]<60: continue
            for o,i in at[tuple(B1(q))]:
                if o is r or not 0<i<len(o['p'])-1: continue
                a,b=o['p'][i-1],o['p'][i+1]; w=di(p,S,20); t0=math.atan2(b[1]-a[1],b[0]-a[0]); t=(math.atan2(w[1]-q[1],w[0]-q[0])-t0+math.pi)%(2*math.pi)-math.pi; s_=1 if t>0 else -1; u=abs(t); fw=u<math.pi/2; m=u if fw else math.pi-u
                if m>math.radians(40): break
                z=math.radians(58); z=z if fw else math.pi-z; dr=(math.cos(t0+s_*z),math.sin(t0+s_*z)); k=next(x for x in range(len(S)) if S[x]>=min(38,S[-1]*.6)); E=p[k]; C=(q[0]+dr[0]*16,q[1]+dr[1]*16)
                fixd=any(len(at[tuple(B1(p[x]))])>1 for x in range(1,k))
                if fixd: break
                for x in range(1,k): v=S[x]/S[k]; p[x]=((1-v)**2*q[0]+2*v*(1-v)*C[0]+v*v*E[0],(1-v)**2*q[1]+2*v*(1-v)*C[1]+v*v*E[1])
                r['p']=p if e==0 else p[::-1]; break
def gabung(K):
    """pieces of one street that touch end to end are one road again"""
    n=0
    for r in list(K.road):
        if r not in K.road or r.get('utama') or r.get('tangan'): continue
        for k in range(2,6):
            o=next((o for o in K.road if o['id']==f"{r['id']}-{k}"),None)
            if not o: continue
            if math.dist(r['p'][-1],o['p'][0])>.05: continue
            a,b,c=r['p'][-2],r['p'][-1],o['p'][1]; t=abs((math.atan2(c[1]-b[1],c[0]-b[0])-math.atan2(b[1]-a[1],b[0]-a[0])+math.pi)%(2*math.pi)-math.pi)
            if t>math.radians(40): continue
            r['p']=list(r['p'])+list(o['p'][1:]); r['r']=list(r['r'])+list(o['r'][1:]); r['ways']=list(dict.fromkeys(list(r['ways'])+list(o['ways']))); r['setara']=r.get('setara',[])+[o['id']]; K.road.remove(o); n+=1
    log('potongan disatukan',n); return {o:r['id'] for r in K.road for o in r.get('setara',[])}
def buatpeta(out):
    s,w=medan(); L=buat(ukuran_dari(s,w),TARIK,log); lo,hi,bad=periksa(L); log('luas terkecil',lo,'terbesar',hi,'terlipat',bad)
    json.dump(dict(tentang='Jala pasangan titik: titik asli (x0 + i*G, z0 + j*G) -> titik game (x, z). Di dekat pusat kota dipakai pasangan PUSAT di lipatan.py.',x0=X0,z0=Z0,G=G,nx=NX,nz=NZ,x=[round(v,1) for v in L.X],z=[round(v,1) for v in L.Z]),open(out+'/lipatan.json','w'))
    U=utama(L,log); K=Kecil(L,U,log); lokal(K); tangan(K); H=[]; lw=[]; tambahan(); tetap(K,H,log); bagi(K)
    for a,b in ((5,5),(4,3)): taruh(K,H,lw,a,b); dalam(K,H,log)
    K.graf(); S=K.goresan(); KP=kampung(K); pilih(K,S,KP); taruh(K,H,lw,2,1); dalam(K,H,log)
    # access roads: a track stays a track
    for r in K.road:
        if r.get('akses') and r['ways']:
            k=collections.Counter(W[x]['h'] for x in r['ways']).most_common(1)[0][0]; r['kind'],r['w'],r['walk']=('farm',3,0) if k in('track','path','footway') else ('street',5,.6)
        if r.get('kampung') is not None and r['kind']=='street':
            k=collections.Counter(W[x]['h'] for x in r['ways']).most_common(1)[0][0]
            if k=='track': r['kind'],r['w'],r['walk']='farm',3,0
        if r['arah']=='satu' and not r.get('utama') and r.get('n'):
            v=0
            for a,b in zip(r['n'],r['n'][1:]):
                for x in r['ways']:
                    n=W[x]['n']
                    for i in range(len(n)-1):
                        if n[i]==a and n[i+1]==b: v+=1
                        elif n[i]==b and n[i+1]==a: v-=1
            if v<0: r['p']=r['p'][::-1]; r['r']=r['r'][::-1]; r['n']=r['n'][::-1]; r['balik']=True
    sambung(K); siku(K); satu=gabung(K)
    # nothing that hangs in the air
    at=collections.defaultdict(list)
    for r in K.road:
        for q in r['p']: at[tuple(B1(q))].append(r)
    ok={id(r) for r in K.road if r['id'] in ('sudirman','suropati','brantas','diponegoro','agus-salim','panderman-wetan')}; st=[r for r in K.road if id(r) in ok]
    while st:
        r=st.pop()
        for q in r['p']:
            for o in at[tuple(B1(q))]:
                if id(o) not in ok: ok.add(id(o)); st.append(o)
    for r in [r for r in K.road if id(r) not in ok and not r.get('tangan')]: log('dibuang, tidak tersambung:',r['id']); K.road.remove(r)
    for h in H:
        if h.get('jalan') in satu: h['jalan']=satu[h['jalan']]
    rapikan(K,H,log)
    # districts
    kg=[(k,L(*k[3])) for k in KAW]
    def kawas(q): return min(kg,key=lambda e:math.dist(e[1],q)*(1.25 if e[0][0]=='Jungkat' else 1))[0]
    mid=lambda r:r['p'][len(r['p'])//2]
    for r in K.road: r['kaw']=kawas(mid(r))
    namai(K.road,lambda r:r['kaw'][2])
    ganda=collections.Counter()
    for r in K.road: # one name, one road
        if r.get('bagian'): continue # a side of the same street
        ganda[r['nama']]+=1
        if ganda[r['nama']]>1: r['nama']+=' '+{2:'Dua',3:'Tiga',4:'Empat'}.get(ganda[r['nama']],str(ganda[r['nama']]))
    # kampung names
    cnt=collections.Counter()
    for c in sorted(KP,key=lambda c:math.hypot(*c['g'])):
        k=kawas(c['g']); g0=dict((a[0],b) for a,b in kg)[k[0]]; dx,dz=c['g'][0]-g0[0],c['g'][1]-g0[1]; cnt[k[0]]+=1
        arah='' if math.hypot(dx,dz)<150 else (' Wetan' if dx>0 else ' Kulon') if abs(dx)>abs(dz) else (' Kidul' if dz>0 else ' Lor'); nm='Kampung '+k[0]+(arah if not k[0].endswith((' Lor',' Kidul',' Wetan',' Kulon',' Ngisor')) else arah and arah.replace(' Lor',' Nduwur').replace(' Kidul',' Mburi').replace(' Wetan',' Pinggir').replace(' Kulon',' Njero'))
        if any(o.get('nama')==nm for o in KP): nm+=' '+next(x for x in ('Nduwur','Ngisor','Tengah','Pinggir','Anyar','Lawas','Pojok','Liya') if not any(o.get('nama')==nm+' '+x for o in KP))
        c['nama']=nm; c['kaw']=k[0]
    # points that several roads share must stay corners
    share=collections.Counter()
    for r in K.road:
        for e in (r['p'][0],r['p'][-1]): share[tuple(B1(e))]+=1
    semua_=collections.Counter(t for r in K.road for t in {tuple(B1(q)) for q in r['p']})
    for t,c in semua_.items():
        if c>1: share[t]+=1
    roads=[]; F=lambda r:'Asli: '+', '.join(sorted({W[x]['t'].get('name','jalan tanpa nama')+' ('+W[x]['h']+')' for x in r['ways']})[:4]) if r['ways'] else 'Jalan masuk milik '+nama_tempat(next(q['name'] for q in P if q['id']==r['akses']))+', memutar tapak tetangganya' if r.get('sendiri') else 'Mulut gang dari kota lama, dibuat dengan tangan'
    order={'main':0,'street':1,'hill':2,'farm':3,'lane':4,'path':5}
    for r in sorted(K.road,key=lambda r:(0 if r.get('utama') else 1 if not r.get('kampung') else 2,order[r['kind']])):
        p=r['p']; must=[i for i,q in enumerate(p) if share.get(tuple(B1(q)),0)]; I=sederhana(p,.5 if r.get('utama') else .8,must); LL=pan(p)[-1]; AL=pan(r['r'])[-1]; e=dict(id=r['id'],name=r['nama'],kind=r['kind'],w=r['w'],walk=r['walk'],arah=r['arah'],why=F(r),kawasan=r['kaw'][0],panjang=round(LL),asli=dict(nama=sorted({W[x]['t'].get('name','-') for x in r['ways']}),kelas=collections.Counter(W[x]['h'] for x in r['ways']).most_common(1)[0][0] if r['ways'] else 'tangan',osm=r['ways'],panjang=round(AL)),utama=bool(r.get('utama')))
        if r.get('kampung'): e['kampung']=r['kampung']['nama']
        if r.get('sebutan') and r['sebutan']!=r['nama']: e['asli']['sebutan']=r['sebutan']
        if r.get('ujung'): e['ujung']=r['ujung']
        if r.get('akses'): e['menuju']=r['akses']
        if r.get('kembar'): e['kembar']=True
        if r.get('ujungBuntu') is None and 'ujungBuntu' in r or r.get('ujungBuntu')=='pendek': e['buntu']=True
        if r.get('tengah'):
            e['tengah']=[]
            for a,b,m in r['tengah']:
                _,sa,_=dekat_garis(r['r'],a); _,sb,_=dekat_garis(r['r'],b); sa,sb=sorted((tepat2(r,sa),tepat2(r,sb))); e['tengah'].append([round(sa),round(sb),m])
        e['pts']=[B1(p[i]) for i in I]; e['titikAsli']=[[round(r['r'][i][0]),round(r['r'][i][1])] for i in I]; roads.append(e)
    # landmarks
    barisan(K,H); segi=segitiga(roads)
    lm=[]; byid={r['id']:r for r in roads}
    for h in H:
        if h.get('pulau')=='jempol': h['x'],h['z']=segi['x'],segi['z']; h['s']=dekat_garis(byid[h['jalan']]['pts'],(h['x'],h['z']))[1]; h['a']=math.atan2(416-384,1312-1065) # looks down the road that comes up from the market
    for h in H:
        if h.get('jalan') in satu:
            h['jalan']=satu[h['jalan']]; r=byid[h['jalan']]; h['s']=dekat_garis(r['pts'],(h['x'],h['z']))[1]
    for h in sorted(H,key=lambda h:(-h['p']['importance'],h['id'])):
        p=h['p']; j=p.get('joke') or ''; lm.append(dict(id=h['id'],ourName=nama_tempat(p['name']),inspiredBy=p.get('inspiredBy',''),ourDesign=' '.join(x for x in (p.get('shape'),p.get('colours'),j) if x),x=round(h['x'],1),z=round(h['z'],1),a=round(h.get('a',0),3),w=round(h['w'],1),d=round(h['d'],1),importance=p['importance'],status=h['status'],jalan=byid[h['jalan']]['name'] if h.get('jalan') in byid else None,jalanId=h.get('jalan'),meter=round(h['s']) if h.get('s') is not None else None,sisi='tengah' if h.get('tetap') and h.get('sisi')==0 else {1:'kanan',-1:'kiri',0:'di jalan',2:'dua sisi'}.get(h.get('sisi')),geser=h.get('geser',0),**({'deret':[round(v) for v in h['deret']],'mundur':h['mundur'],'barisan':h['barisan']} if h.get('deret') else {}),**({'bentuk':p.get('bentuk') or BENTUK[h['id']]} if p.get('bentuk') or h['id'] in BENTUK else {}),**({'pulau':h['pulau']} if h.get('pulau') else {}),mau=p.get('ground'),asli=[round(p['x']),round(p['z'])],kecamatan=p['kec'],seenFrom=p.get('seenFrom',''),use=p.get('play','')))
    def lembar(c): return dict(nama=c['nama'],kawasan=c['kaw'],x=round(c['g'][0]),z=round(c['g'][1]),r=340,blok=c['blok'],jalan=len(c['jalan']))
    dis=[]
    for (k,g) in kg:
        ro=[r for r in roads if r['kawasan']==k[0]]; q=[a for r in ro if not r['utama'] for a in r['pts']]+[tuple(map(round,g))]; dis.append(dict(name=k[0],mood=k[4],size=f"{sum(r['panjang'] for r in ro)/1000:.1f} km jalan, {sum(c['blok'] for c in KP if c['kaw']==k[0])} blok",density='',contents=[l['ourName'] for l in lm if kawas((l['x'],l['z']))[0]==k[0]],asli=k[1],kecamatan=k[2],x=round(g[0]),z=round(g[1]),kampung=[lembar(c) for c in KP if c['kaw']==k[0]]))
    sg=sungai(L,roads); jb=[]
    for r in roads:
        S=0
        for a,b in zip(r['pts'],r['pts'][1:]):
            l=math.dist(a,b)
            for v in sg:
                for c,d in zip(v['p'],v['p'][1:]):
                    if max(a[0],b[0])<min(c[0],d[0]) or min(a[0],b[0])>max(c[0],d[0]) or max(a[1],b[1])<min(c[1],d[1]) or min(a[1],b[1])>max(c[1],d[1]): continue
                    t=silang(a,b,c,d)
                    if t: jb.append(dict(jalan=r['name'],jalanId=r['id'],meter=round(S+t[0]*l),x=round(a[0]+(b[0]-a[0])*t[0],1),z=round(a[1]+(b[1]-a[1])*t[0],1),sungai=v['name']))
            S+=l
    ld=U['pos'][min(U['at'][('hasanudin-kidul',len(BY['hasanudin-kidul']['n'])-1)])]
    peta=dict(tentang='Jaringan jalan Batu yang asli, dipadatkan (docs/peta-besar/PETA-PADAT.md). Dibuat scripts/peta/asli/padat.py, jangan diubah dengan tangan.',satuan='meter, x timur, z selatan, titik nol alun-alun',sumber='OpenStreetMap contributors, ODbL',
      isi=dict(titikAsli='titik asli dari tiap pts, meter dari alun-alun asli: untuk membaca tinggi dari data ketinggian',arah='satu = satu arah, searah pts; dua = dua arah',tengah='[dari meter, sampai meter, lebar taman atau pembatas di tengah]',w='lebar aspal; walk = trotoar atau bahu tiap sisi',landmarks='x,z tengah tapak; w sejajar jalan, d ke dalam, a = arah muka (sin a, cos a); mau = ukuran yang diminta tim patokan; status pas, dikecilkan, di jalan, deret (berjajar dari meter deret[0] sampai deret[1], ikut belokan; barisan = potongan yang benar-benar kosong per sisi, sudah terbuka di mulut jalan dan gerbang, rapat 1 = penuh, 0,4 = jarang; d = dalam tiap sisi, mulai mundur meter di belakang trotoar), kota lama, di dalam kota lama; meter = letak di jalannya; sisi kanan atau kiri menurut arah pts, tengah = di taman tengah atau pulau; bentuk = pakai bentuk patokan dengan nama itu',pulau='pulau rumput di simpang tanpa bundaran: rumput = garis tepi rumput, x,z,r = titik paling lapang',rambu='rambu di mulut jalan satu arah',kotaLamaUbah='yang harus diubah di src/layout.ts supaya jalan baru tersambung',belok='belokan yang boleh di simpang kota lama, yang tidak disebut bebas',pandangan='garis pandang yang harus tetap kosong',kosong='ruas jalan besar yang masih lebih dari 300 m tanpa patokan: isi dengan benda pinggir jalan (tim pinggir)'),
      districts=dis,landmarks=lm,smallAnchors=[],roads=roads,rules=['PETA-PADAT.md menang atas semua aturan lama tentang letak.'],questions=['Limo Dalan: tugunya di tengah simpang (jadi harus dikelilingi) atau di pojok? Di peta terbuka tidak ada bundaran. Sekarang tugu dan simpang di satu titik, pulau kecil 4 m di tengah.'],bundaran=[dict(name='Limo Dalan',x=round(ld[0],1),z=round(ld[1],1),r=4,road=7,patokan='limo-dalan',yakin=False)],pulau=[segi],rambu=rambu(roads),kotaLamaUbah=KOTA_UBAH,belok=BELOK,pandangan=[dict(v,sampai=list(v['sampai'])) for v in PANDANGAN],
      sungai=sg,jembatan=jb,ujung=[dict(jalan=r['name'],jalanId=r['id'],arah=r['ujung'],x=r['pts'][-1][0],z=r['pts'][-1][1]) for r in roads if r.get('ujung')],
      kotaLama=[dict(jalanId=a,jalanLama=b,x=x,z=z) for a,b,(x,z) in (('sudirman','gr',(-380,-72)),('suropati','sp',(-380,150)),('brantas','bu',(-222,-210)),('diponegoro','sp',(320,104)),('agus-salim','as',(84,128)),('panderman-wetan','pd',(320,-30)),('gang-kelud','asr',(92,-210)),('gang-kancil','g6',(-150,-210)),('undakan-satus','g8',(-62,-210)),('gang-welut','g7',(15,-210)),('sudi-kidul','kb',(-70,147.5)))],tidakDipasang=sorted(set(lw)))
    # a small one-way street that is cut off by the thinning out becomes two-way
    import periksa_tempat as PT
    for _ in range(12):
        a,b=PT.terkunci(peta); x=[r for r in roads if r['id'] in a+b and r['arah']=='satu' and not r['utama']]
        if not x: break
        for r in x: r['arah']='dua'; log('satu arah jadi dua arah, supaya bisa keluar masuk:',r['id'],r['name'])
    peta['rambu']=rambu(roads); peta['kosong']=[dict(jalanId=i,dari=x,sampai=y) for i,x,y,_ in PT.kosong(peta)]
    t=json.dumps(peta,ensure_ascii=False)
    json.dump(peta,open(out+'/peta.json','w'),ensure_ascii=False,separators=(',',':')); log('peta.json',len(t)//1024,'KB, jalan',len(roads),'patokan',len(lm)); return peta
def barisan(K,H):
    """the pieces of every row that are really free: open at the mouths of side roads, at the plots of others and where the road comes back in a hairpin"""
    kotak_=[(min(q[0] for q in o['p'])-12,min(q[1] for q in o['p'])-12,max(q[0] for q in o['p'])+12,max(q[1] for q in o['p'])+12,o) for o in K.road]; terisi=[]
    for h in sorted((h for h in H if h['status']=='deret'),key=lambda h:(not h.get('tetap'),-h['p']['importance'])):
        r=next(o for o in K.road if o['id']==h['jalan']); r.pop('_ps',None); r.pop('_rs',None); tepat(r,0); out=[]; baru=[]; step=3; d=h['d']; mu=h['mundur']
        for sd in ((1,-1) if h['sisi']==2 else (h['sisi'],)):
            for a,b,rapat in h['bagian']:
                a=max(a,h['deret'][0]); b=min(b,h['deret'][1]); n=max(1,round((b-a)/step)); run=None
                for i in range(n+1):
                    t=a+(b-a)*(i+.5)/n; ok=i<n
                    if ok:
                        T=kotak(r,t,sd,mu,step,d); Q=[q for q in titik(T)]
                        ok=not any(abs(t-e[0])<e[1]/2 and sd==e[2] for e in h['sela']) and not any(di_dalam(q,o,.5) for o in K.tapak if math.hypot(o['x']-T['x'],o['z']-T['z'])<o['R']+d for q in Q) and not any(di_dalam(q,o) for o in terisi if math.hypot(o['x']-T['x'],o['z']-T['z'])<o['R']+d for q in Q)
                        for x0,z0,x1,z1,o in kotak_:
                            if not ok: break
                            for q in Q:
                                if x0<q[0]<x1 and z0<q[1]<z1 and dekat_garis(o['p'],q)[0]<lebar(o)+(min(.6,mu*.6) if o is r else 1.4): ok=False; break
                    if ok and run is None: run=a+(b-a)*i/n
                    if not ok and run is not None:
                        e=a+(b-a)*i/n
                        if e-run>=6: out.append(dict(sisi='kanan' if sd>0 else 'kiri',dari=round(run,1),sampai=round(e,1),rapat=rapat)); baru+=[kotak(r,run+3+6*k,sd,mu,6,d) for k in range(int((e-run)/6))]
                        run=None
        terisi+=baru; h['barisan']=out
def rambu(roads):
    """no-entry boards at the end of every one-way street that comes out on another road"""
    at=collections.defaultdict(list); o=[]
    for r in roads:
        for q in r['pts']: at[tuple(q)].append(r)
    for r in roads:
        if r['arah']!='satu': continue
        q=r['pts'][-1]; x=[b for b in at[tuple(q)] if b is not r and not(b['arah']=='satu' and b['pts'][0]==q and len(at[tuple(q)])==2)]
        if not x: continue
        b=min(x,key=lambda b:(not b['utama'],b['arah']=='satu')); S=pan(r['pts']); p=di(r['pts'],S,S[-1]-b['w']/2-b['walk']-1.5); o.append(dict(jenis='dilarang masuk',jalanId=r['id'],jalan=r['name'],diId=b['id'],di=b['name'],meter=round(dekat_garis(b['pts'],q)[1]),x=round(p[0],1),z=round(p[1],1),muka=round(math.atan2(q[0]-p[0],q[1]-p[1]),3)))
    return o
def segitiga(roads):
    """the grass triangle with the thumb: outline of the grass, its widest point, and what each side is for"""
    B={r['id']:r for r in roads}; ku,lo,im=(B[i] for i in ('jempol-kulon','jempol-lor','imam-bonjol')); E=lo['pts'][-1]; k=im['pts'].index(E); G=[(ku,ku['pts']),(lo,lo['pts']),(im,im['pts'][:k+1])]; P_=ku['pts']+lo['pts'][1:]+im['pts'][:k+1][::-1][1:]
    def dalam_(q):
        o=False
        for (x0,z0),(x1,z1) in zip(P_,P_[1:]+P_[:1]):
            if (z0>q[1])!=(z1>q[1]) and q[0]<(x1-x0)*(q[1]-z0)/(z1-z0)+x0: o=not o
        return o
    bebas_=lambda q:min(dekat_garis(p,q)[0]-r['w']/2-r['walk'] for r,p in G) if dalam_(q) else -1
    xs=[q[0] for q in P_]; zs=[q[1] for q in P_]; q=max(((x/2,z/2) for x in range(int(min(xs))*2,int(max(xs))*2) for z in range(int(min(zs))*2,int(max(zs))*2)),key=bebas_); r=bebas_(q); T=[]
    for i in range(48):
        u=(math.cos(i*math.pi/24),math.sin(i*math.pi/24)); t=0
        while bebas_((q[0]+u[0]*(t+.5),q[1]+u[1]*(t+.5)))>0: t+=.5
        T.append(B1((q[0]+u[0]*t,q[1]+u[1]*t)))
    return dict(id='jempol',name='Tugu Jempol',bentuk='segitiga',x=round(q[0],1),z=round(q[1],1),r=round(r,1),rumput=T,sisi=['jempol-kulon','jempol-lor','imam-bonjol'],kembar=dict(jalanId='sultan-agung',ujung=0,kiri='jempol-kulon',kanan='jempol-lor'),catatan='Bukan bundaran. Tiga sisi satu arah: dari Agustusan Ngisor belok kiri ke Jalan Sultan (jempol-kulon) atau kanan ke Lima Ribuan; dari Jalan Sultan arah timur lewat sisi utara (jempol-lor), di situ Jalan Agustusan masuk dari kiri. Di ujung barat boleh putar balik dari jempol-kulon ke jempol-lor. Lajur selatan jalan kembar menyambung ke jempol-kulon, lajur utara ke jempol-lor.')
def tepat2(r,s):
    S=pan(r['r']); Q=pan(r['p']); i=next((i for i in range(len(S)-1) if S[i+1]>=s),len(S)-2); u=(s-S[i])/((S[i+1]-S[i]) or 1); return Q[i]+(Q[i+1]-Q[i])*max(0,min(1,u))
if __name__=='__main__': buatpeta(sys.argv[1] if len(sys.argv)>1 else '.')
