"""peta-padat.png (the condensed map with names) and peta-padat-banding.png (real beside condensed)"""
import json,sys,math,collections
from PIL import Image,ImageDraw,ImageFont
from jaringan import W,XY,RANK,PJ
from garis import pan,di,rata
from periksa_tempat import kota_lama,pita
A=sys.argv[1] if len(sys.argv)>1 else 'peta.json'; O=sys.argv[2] if len(sys.argv)>2 else '.'
A=A if A.endswith('.json') else 'peta.json'; M=json.load(open(A)); BYJ={r['id']:r for r in M['roads']}; FB='/System/Library/Fonts/Supplemental/Arial Bold.ttf'; FR='/System/Library/Fonts/Supplemental/Arial.ttf'; f=lambda n,s:ImageFont.truetype(n,s)
TOWN=((-381.25,-84.375,-306.25,159.375),(-306.25,-125,187.5,146.875),(-237.5,-212.5,187.5,-125),(187.5,-59.375,331.25,18.75),(187.5,81.25,331.25,146.875))
import re
def lama():
    """the old streets as they will be: with the changes of peta.json (kotaLamaUbah)"""
    return [(n,k,p) for i,n,k,w,o,p in kota_lama(M)]
# real names in brackets: only in this picture for the user, never in the game
_S=json.load(open(PJ+'scripts/peta/asli/samaran.json')); ASLI_J={}
for _a,_b in _S['jalan'].items(): ASLI_J.setdefault(_b,_a)
ASLI_J.update({'Berantas':'Brantas','Ahad Pagi':'Ahmad Yani','Biola':'WR Supratman','Gerilya':'Panglima Sudirman','Agustusan':'Agus Salim','Sudi Mampir Kidul':'Sudiro selatan'})
RUJUKAN={'apel-tumpuk':'lereng apel di atas Junggo','balai-nduwur':'balai desa Tulungrejo','bank-arga':'bank pojok','banyu-umeb':'pemandian Cangar','bianglala':'alun-alun','brambang':'ladang brambang Torongrejo','bukit-ngalamun':'paralayang Gunung Banyak','cerobong-dele':'kampung tempe Beji','gapura-oyot':'gapura akar','gapura-separo':'batas kota Dadaprejo','gapura-sewa':'gapura Pattimura','gudang-pucuk':'gudang sayur Sumber Brantas','gumuk-endhog':'Gunung Wukir','halte-nangka':'halte bentuk buah','hotel-palem':'hotel tua berpalem Punten','jagad-antri':'kebun binatang besar Oro-Oro Ombo','jembatan-kembar':'jembatan Cangar','jembatan-krayon':'jembatan pelangi Pandanrejo','jembatan-muter':'jembatan penyeberangan','kala-wingi':'taman dinosaurus','kantong-kuning':'lapak apel Tulungrejo','kembang-sakdalan':'kios bunga Sidomulyo','kripik-gudang':'toko oleh-oleh paling besar','kubah-kembar-papat':'masjid pertigaan Selecta','lampu-kesepian':'lampu merah Punten','lapak-kelip':'lapak malam lihat lampu kota','limo-dalan':'Proliman Junrejo','lorong-seragam':'pohon besar Junggo','lorong-wit':'lorong pohon Dadaprejo','mak-tratap':'jurang Giripurno','mantol-siji':'Payung 1','mantol-loro':'Payung 2','mantol-telu':'Payung 3','masjid-agung':'masjid besar alun-alun','masjid-menara-kembar':'masjid kubah hijau Pendem','mawar-sewu':'kebun mawar Gunungsari','menara-taman':'menara listrik Sultan Agung','menara-taman-2':'menara listrik kedua','museum-ngetem':'museum mobil tua','ora-prei':'pasar malam Oro-Oro Ombo','papan-disponsori':'Panderman di ujung jalan','pasar-wetan':'Pasar Besar','pertelon-kremasi':'pertigaan krematorium','pertelon-trabasan':'ujung atas Klemuk','plataran-cemara':'halaman depan Selecta','sayur-miring':'ladang Sumber Brantas','simpang-patih':'Simpang Patih','simpang-telu':'pertigaan Pendem','stupa-emas':'vihara Ngandat','taman-patungan':'Selecta','tikungan-mudhun':'belokan ke Selecta','tikungan-pitu':'tikungan di atas Junggo','tugu-jempol':'apel raksasa','tugu-wortel':'gerbang Sumber Brantas','tuk-kricik':'sumber Kali Brantas','vila-pak':'mulut Songgoriti','watu-ngadeg':'tebing batu jalan Selecta','wit-gedhe':'pohon besar Beji'}
def teks(im,taken,xy,t,font,fill,halo,ang=0,force=False,pad=1,coba=((0,0),),garis=None,kotak=False,jalan=None,sub=None):
    """text that keeps off other texts, and off the roads when `jalan` (a mask) is given; sub = (text, font, colour) behind it"""
    l,tp,r,b=font.getbbox(t); sw=sub[1].getlength(sub[0])+5 if sub else 0; w,h=int(r-l+8+sw),b-tp+8; T=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(T); st=3 if font.size>12 else 2; d.text((4-l,4-tp),t,font=font,fill=fill,stroke_width=st,stroke_fill=halo)
    if sub: d.text((4+r-l+5,4-tp+font.getmetrics()[0]-sub[1].getmetrics()[0]),sub[0],font=sub[1],fill=sub[2],stroke_width=2,stroke_fill=halo)
    if ang: T=T.rotate(ang,expand=True,resample=Image.BICUBIC)
    for dx,dy in coba:
        x=int(xy[0]+dx*(T.width/2+5)-T.width/2); y=int(xy[1]+dy*(T.height/2+5)-T.height/2); B=(x-pad,y-pad,x+T.width+pad,y+T.height+pad)
        if B[0]<0 or B[1]<0 or B[2]>im.width or B[3]>im.height: continue
        if kotak:
            m=math.radians(ang); nk=max(2,int(w/12)); hh=h/2-3; bs=[]; kena=False
            for i in range(nk+1):
                o=(i/nk-.5)*(w-h); cx=xy[0]+math.cos(m)*o; cy=xy[1]-math.sin(m)*o; bs.append((cx-hh,cy-hh,cx+hh,cy+hh))
                if jalan: kena=kena or any(0<=cx+math.sin(m)*v<im.width and 0<=cy+math.cos(m)*v<im.height and jalan.getpixel((int(cx+math.sin(m)*v),int(cy+math.cos(m)*v))) for v in (-hh+1,-hh/2,0,hh/2,hh-1))
            if kena or any(b[0]<c and b[2]>a and b[1]<e and b[3]>b_ for b in bs for a,b_,c,e in taken): continue
            im.paste(T,(x,y),T); taken+=bs; return True
        if force or not any(B[0]<c and B[2]>a and B[1]<e and B[3]>b_ for a,b_,c,e in taken):
            if jalan and any(jalan.getpixel((min(im.width-1,int(B[0]+(B[2]-B[0])*i/16)),min(im.height-1,int(B[1]+(B[3]-B[1])*j/4)))) for i in range(17) for j in range(1,4)): continue
            if garis and max(abs(dx),abs(dy))>1.3: ImageDraw.Draw(im).line([xy,(x+T.width/2,y+T.height/2)],fill=garis,width=1)
            im.paste(T,(x,y),T); taken.append(B); return True
    return False
def di_tepi(im,taken,jalan,p,k,P,t,F,fill,of,sub=None,bag=(0,1),jarak=(1,1.35,1.8),halo='#fbf8ee'):
    """a road name beside its road, never on it: the straightest free place first"""
    S=pan(p); a0,b0=S[-1]*bag[0],S[-1]*bag[1]; pj=(F.getlength(t)+(sub[1].getlength(sub[0])+5 if sub else 0))/k; c=[]
    if pj>S[-1]*1.15: pj=S[-1]*1.15
    n=max(3,int((b0-a0)/12))
    for i in range(n+1):
        s=a0+(b0-a0)*i/n; u,v=s-pj/2,s+pj/2
        if u<-pj*.12 or v>S[-1]+pj*.12: continue
        a,b,m=di(p,S,max(0,u)),di(p,S,min(S[-1],v)),di(p,S,s); L=math.dist(a,b) or 1; beng=max(abs((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/L for q in (di(p,S,u+(v-u)*j/8) for j in range(1,8)))
        if beng*k>11: continue # not where the road turns away from its name
        c.append((beng*k+abs(s-(a0+b0)/2)/(b0-a0+1)*7,s,a,b,m))
    for g,s,a,b,m in sorted(c)[:60]:
        an=-math.degrees(math.atan2(b[1]-a[1],b[0]-a[0])); an=(an+90)%180-90; r=math.radians(an); q=P(((a[0]+b[0])/2,(a[1]+b[1])/2)); mm=P(m); nx,ny=math.sin(r),math.cos(r); o0=(mm[0]-q[0])*nx+(mm[1]-q[1])*ny
        for j in jarak:
            for sg in (-1,1):
                off=sg*of*j+(o0 if o0*sg>0 else 0)
                if teks(im,taken,(q[0]+nx*off,q[1]+ny*off),t,F,fill,halo,an or .01,kotak=True,jalan=jalan,sub=sub): return True
    return False
ST={'main':(6.5,'#fff','#b3392b'),'street':(2.6,'#fff','#8d8577'),'hill':(2.6,'#f6e7c8','#8d8577'),'farm':(1.6,'#d8c9a3','#d8c9a3'),'lane':(1.4,'#c9a7d8','#c9a7d8'),'path':(1,'#aaa','#aaa')}
def alas(X0,Z0,k,W_,H,s,lebar=1,asli=False):
    """the map without words, and a mask of the roads that names must keep off"""
    im=Image.new('RGB',(W_*s,H*s),'#e9eedb'); d=ImageDraw.Draw(im); P=lambda p:((p[0]-X0)*k*s,(p[1]-Z0)*k*s); mk=Image.new('1',(W_,H),0); dm=ImageDraw.Draw(mk); Pm=lambda p:((p[0]-X0)*k,(p[1]-Z0)*k)
    for v in M['sungai']: d.line([P(p) for p in v['p']],fill='#7fb6d6',width=round((5 if v['name']=='Kali Berantas' else 2)*s*lebar),joint='curve')
    for b in TOWN: d.rectangle([P(b[:2]),P(b[2:])],fill='#f6efcf')
    for l in M['landmarks']:
        if l['status']=='deret':
            for T in pita(BYJ[l['jalanId']],l): c,si=math.cos(T['a']),math.sin(T['a']); d.polygon([P((T['x']+u*c+v*si,T['z']-u*si+v*c)) for u,v in ((-T['w']/2,-T['d']/2),(T['w']/2,-T['d']/2),(T['w']/2,T['d']/2),(-T['w']/2,T['d']/2))],fill='#d9a94a')
        if l['status'].startswith(('pas','dikecilkan')):
            c,si=math.cos(l['a']),math.sin(l['a']); d.polygon([P((l['x']+u*c+v*si,l['z']-u*si+v*c)) for u,v in ((-l['w']/2,-l['d']/2),(l['w']/2,-l['d']/2),(l['w']/2,l['d']/2),(-l['w']/2,l['d']/2))],fill='#f3d9a0' if l['importance']>=4 else '#f2e6c4',outline='#b08a3a')
    rr=[(r['pts'],r['kind'],r['utama'],r['w']) for r in M['roads']]+[(p,kd,kd!='lane',w) for _,_,kd,w,_,p in kota_lama(M)]
    for lap in (0,1):
        for p,kd,u,wa in sorted(rr,key=lambda e:(e[1]=='main',e[2])):
            w,c,o=ST[kd]; w=4.2 if u and kd=='street' else w; o='#c98a2b' if u and kd=='street' else o; w=max(w*lebar,wa*k) if not asli else wa*k
            if lap==0:
                d.line([P(q) for q in p],fill=o,width=round((w+1.6)*s),joint='curve')
                if kd=='main' or u: dm.line([Pm(q) for q in p],fill=1,width=max(4,round(w+3)))
            else: d.line([P(q) for q in p],fill='#e8604c' if kd=='main' else '#f6c667' if u and kd=='street' else c,width=round(w*s),joint='curve')
    for g in M['pulau']: d.polygon([P(q) for q in g['rumput']],fill='#7da65a')
    for b in M['bundaran']: x,y=P((b['x'],b['z'])); r=max(4,b['r']*k)*s; d.ellipse([x-r,y-r,x+r,y+r],fill='#7da65a',outline='#fff')
    return im.resize((W_,H),Image.LANCZOS),mk
WR={5:'#c2183c',4:'#d9632b',3:'#8a6d2f'}; WT={5:'#8c0f2a',4:'#7a3410',3:'#574312'}
SEKITAR=[(1,0),(-1,0),(0,1),(0,-1),(1,.9),(-1,.9),(1,-.9),(-1,-.9)]+[(a*(1+.12*abs(b)),b) for b in (1.9,-1.9,2.9,-2.9,3.9,-3.9,4.9,-4.9,6,-6,7.2,-7.2,8.5,-8.5,10,-10,12,-12,14,-14) for a in (1,-1,0)]+[(a,b) for a in (2.6,-2.6,3.4,-3.4) for b in (0,2,-2,4,-4,7,-7,10,-10)]
nama_l=lambda l:re.sub(r' \(.*','',l['ourName']).split(', ')[0]
def bulat(l,P): x,y=P((l['x'],l['z'])); z={5:6,4:5,3:4}[l['importance']]; return (x-z,y-z,x+z,y+z)
def titik_(im,taken,L,P):
    for l in L: o=bulat(l,P); ImageDraw.Draw(im).ellipse(o,fill=WR[l['importance']],outline='#fff'); taken.append(o)
def tempat(im,taken,mk,L,P,F5,F4,F3,Fs):
    no=[]
    for l in L:
        o=bulat(l,P)
        if o in taken: taken.remove(o)
        i=l['importance']; ref=RUJUKAN.get(l['id']); xy=P((l['x'],l['z'])); a=dict(font={5:F5,4:F4,3:F3}[i],fill=WT[i],halo='#fffdf4',pad=0,garis='#8a6d2f',coba=SEKITAR,sub=(f'({ref})',Fs,'#8a5a5a') if ref else None)
        if not teks(im,taken,xy,nama_l(l),jalan=mk,**a) and not teks(im,taken,xy,nama_l(l),**a): no.append(l['id'])
        taken.append(o)
    return no
def pusat(W_=1180,X0=-470,Z0=-345,X1=430,Z1=262):
    """the old centre enlarged, with the name of every street and alley"""
    k=W_/(X1-X0); H=int((Z1-Z0)*k); im,mk=alas(X0,Z0,k,W_,H,3,lebar=1.4,asli=True); P=lambda p:((p[0]-X0)*k,(p[1]-Z0)*k); d=ImageDraw.Draw(im); taken=[]; tak=[]; KL=kota_lama(M)
    for i,n,kd,w,satu,p in KL+[(r['id'],r['name'],r['kind'],r['w'],True,r['pts']) for r in M['roads'] if r['arah']=='satu']:
        if not satu: continue
        S=pan(p); t=22
        while t<S[-1]-10:
            a,b=di(p,S,t-6),di(p,S,t+6); x,y=P(b); x0,y0=P(a); u=math.atan2(y-y0,x-x0); d.line([(x0,y0),(x,y)],fill='#fff',width=3); d.polygon([(x+7*math.cos(u),y+7*math.sin(u)),(x+6*math.cos(u+2.3),y+6*math.sin(u+2.3)),(x+6*math.cos(u-2.3),y+6*math.sin(u-2.3))],fill='#fff'); t+=62
    sq=[(-52,-40),(26,-38),(40,-30),(49,-17),(61,15),(64,23),(62,27),(57,29),(-52,30),(-57,29),(-60,25),(-61,-23),(-55,-39)]; d.polygon([P(q) for q in sq],fill='#a9cf8a',outline='#6d9a52')
    x,y=P((71,-52)); r=9*k; d.ellipse([x-r,y-r,x+r,y+r],fill='#7da65a',outline='#fff'); taken.append((x-r,y-r,x+r,y+r))
    L=sorted([l for l in M['landmarks'] if l['importance']>=3 and X0<l['x']<X1 and Z0<l['z']<Z1],key=lambda l:-l['importance']); titik_(im,taken,L,P)
    teks(im,taken,P((0,14)),'ALUN-ALUN',f(FB,17),'#2f5a1e','#dff0cf',force=True)
    for i,n,kd,w,satu,p in sorted(KL,key=lambda e:({'main':0,'street':1}.get(e[2],2),-pan(e[5])[-1])):
        if kd=='lane': continue
        s=n.replace('Jalan ',''); r=ASLI_J.get(s); ok=False
        if i in('bu','kb'): continue # named on the piece next to it
        for a,b in ((19,14),(16,12),(14,11)):
            if di_tepi(im,taken,mk,p,k,P,'Jl. '+s,f(FB,a),'#7c1d12' if kd=='main' else '#6b4a10',w*k/2+a*.75,sub=(f'({r})',f(FR,b),'#7c1d12') if r else None): ok=True; break
        if not ok: ok=teks(im,taken,P(di(p,pan(p),pan(p)[-1]/2)),'Jl. '+s,f(FB,15),'#7c1d12','#fbf8ee',jalan=mk,garis='#7c1d12',coba=SEKITAR,sub=(f'({r})',f(FR,12),'#7c1d12') if r else None)
        if not ok: tak.append(n)
    for r in M['roads']: # the new streets that leave the centre
        p=[q for q in r['pts'] if X0<q[0]<X1 and Z0<q[1]<Z1]
        if len(p)<2 or pan(p)[-1]<70 or r['name'].startswith('Gang') and pan(p)[-1]<60: continue
        s=r['asli'].get('sebutan') if r['utama'] else 'Sudiro selatan' if r['id']=='sudi-kidul' else None; di_tepi(im,taken,mk,p,k,P,r['name'].replace('Jalan ','Jl. '),f(FB if r['utama'] else FR,14 if r['utama'] else 12),'#7c1d12' if r['utama'] else '#4f4a40',r['w']*k/2+10,sub=(f"({re.sub('^Jalan (Raya )?','',s)})",f(FR,12),'#7c1d12') if s else None)
    gang=[(i,n,p) for i,n,kd,w,satu,p in KL if kd=='lane']
    for g in list(gang):
        if di_tepi(im,taken,mk,g[2],k,P,g[1],f(FR,12),'#6d3f86',10) or di_tepi(im,taken,mk,g[2],k,P,g[1],f(FR,10),'#6d3f86',9): gang.remove(g)
    no=tempat(im,taken,mk,L,P,f(FB,16),f(FB,14),f(FR,13),f(FR,12))
    for i,n,p in gang:
        if not teks(im,taken,P(di(p,pan(p),pan(p)[-1]/2)),n,f(FR,12),'#6d3f86','#fbf8ee',garis='#6d3f86',coba=SEKITAR): tak.append(n)
    B=Image.new('RGB',(W_+12,H+50),'#7c1d12'); B.paste(im,(6,44)); d=ImageDraw.Draw(B); d.text((14,9),'Pusat kota, Jungkat (aslinya Sisir), diperbesar. Panah putih: satu arah. Ungu: gang.',font=f(FB,22),fill='#fff'); print('nama di kotak pusat yang tidak muat:',tak,no); return B,(X0,Z0,X1,Z1),{l['id'] for l in L}
def peta(fn,X0=-3750,Z0=-4960,X1=5000,Z1=3950,WD=3200,SS=2):
    k=WD/(X1-X0); H=int(WD*(Z1-Z0)/(X1-X0)); im,mk=alas(X0,Z0,k,WD,H,SS,lebar=1.25); d=ImageDraw.Draw(im); P=lambda p:((p[0]-X0)*k,(p[1]-Z0)*k)
    I,kb,di_i=pusat(); ix,iy=WD-I.width-24,24; im.paste(I,(ix,iy)); d.rectangle([P(kb[:2]),P(kb[2:])],outline='#7c1d12',width=3); a,b=P((kb[2],kb[1])); taken=[(ix-6,iy-6,ix+I.width+6,iy+I.height+6),(20,20,860,190)]
    d.line([(a,b),(ix,iy+I.height)],fill='#7c1d12',width=2)
    L=sorted([l for l in M['landmarks'] if l['importance']>=3 and l['id'] not in di_i],key=lambda l:-l['importance']); titik_(im,taken,L,P); tak=[]
    def tampil():
        for c in M['districts']: # districts large, the real village small below
            n=len(taken); q=P((c['x'],c['z']))
            if kb[0]<c['x']<kb[2] and kb[1]<c['z']<kb[3]: continue
            if teks(im,taken,q,c['name'].upper(),f(FB,26),'#3c5a8f','#f4f6ea',coba=((0,0),(0,1.4),(0,-1.4),(.8,0),(-.8,0),(0,2.6),(0,-2.6),(1.1,1.2),(-1.1,1.2),(1.1,-1.2),(-1.1,-1.2),(1.5,0),(-1.5,0),(1.5,2),(-1.5,2),(1.5,-2),(-1.5,-2)),jalan=mk):
                B=taken[n]; teks(im,taken,((B[0]+B[2])/2,B[3]),'('+c['asli'].split(',')[0]+')',f(FR,15),'#3c5a8f','#f4f6ea',coba=((0,.55),(0,.9),(0,1.3)))
    for r in [r for r in M['roads'] if r['utama'] and not r['id'].startswith('jempol')]+[None]+[r for r in M['roads'] if not r['utama'] and not r['name'].startswith('Gang') and r['panjang']>300]:
        if r is None: tampil(); continue
        big=r['utama']; nm=r['name'].replace('Jalan ','Jl. '); s=r['asli'].get('sebutan'); s=f"({re.sub('^Jalan (Raya )?','',s)})" if s else None; n=max(1,round(r['panjang']/1700)) if big else 1; ada=0
        for i in range(n):
            for a,b in ((18,14),(16,13),(14,12)) if big else ((14,12),(12,11)):
                w=6.5*1.25 if r['kind']=='main' else 5 if big else 3.5
                if di_tepi(im,taken,mk,r['pts'],k,P,nm,f(FB if big else FR,a),'#7c1d12' if big else '#4f4a40',max(w,r['w']*k)/2+a*.72,sub=(s,f(FR,b),'#7c1d12') if s and big else None,bag=(i/n,(i+1)/n)): ada+=1; break
        if big and s and not ada: # too short or too winding for both names
            for a in (16,14):
                if di_tepi(im,taken,mk,r['pts'],k,P,nm,f(FB,a),'#7c1d12',max(w,r['w']*k)/2+a*.72): ada=1; break
        if big and not ada:
            S=pan(r['pts'])
            if not teks(im,taken,P(di(r['pts'],S,S[-1]/2)),nm,f(FB,15),'#7c1d12','#fbf8ee',garis='#7c1d12',coba=SEKITAR,sub=(s,f(FR,12),'#7c1d12') if s else None,jalan=mk): tak.append(nm)
    for u in M['ujung']: x,y=P((u['x'],u['z'])); teks(im,taken,(x,y),'ujung '+u['arah'],f(FB,18),'#fff','#222',coba=((0,1.4),(0,-1.4),(1,0),(-1,0),(0,0)))
    no=tempat(im,taken,mk,L,P,f(FB,17),f(FB,14),f(FR,14),f(FR,13))
    n3=sum(l['importance']>=3 for l in M['landmarks']); d.rectangle([24,24,850,184],fill='#fffdf4',outline='#998'); d.text((42,34),'Steenberg: peta Batu yang dipadatkan',font=f(FB,32),fill='#222'); d.text((42,78),'Kuning muda: kota lama. Merah: jalan besar. Kuning: jalan sedang. Tua: deretan kios atau pohon.',font=f(FR,18),fill='#333'); d.text((42,104),f"{len(M['roads'])} jalan, {sum(r['panjang'] for r in M['roads'])/1000:.0f} km, {n3} patokan. Dalam kurung: nama atau tempat aslinya, hanya di gambar ini.",font=f(FR,18),fill='#333'); d.text((42,130),'Data jalan: OpenStreetMap contributors, ODbL.',font=f(FR,16),fill='#555'); d.line([(42,166),(42+1000*k,166)],fill='#222',width=5); d.text((54+1000*k,154),'1 km',font=f(FB,20),fill='#222')
    im.save(fn,optimize=True); print(fn,im.size,'nama yang tidak muat di gambar:',len(no),no,'jalan:',tak)
WARNA=['#e6194b','#1f77b4','#3cb44b','#f58231','#911eb4','#00a5a5','#d4a300','#8c564b','#e377c2','#5b8c00','#0047ab','#c71585','#ff6f61','#2e8b57','#6a5acd','#b8860b','#008080','#a0522d','#dc143c','#4682b4','#9acd32','#7b3f00','#ff8c00','#556b2f']
def banding(fn):
    import rute as RT
    for q in RT.R: RT.telusur(q)
    RA={q['id']:[XY[n] for n in q['n']] for q in RT.R}; ut=[r for r in M['roads'] if r['utama']]; H=2300; col={r['id']:WARNA[i%len(WARNA)] for i,r in enumerate(ut)}
    k1=2100/(5700+15150); w1=int((7450+5350)*k1); k2=2100/(3950+4960); w2=int((5000+3750)*k2); im=Image.new('RGB',(w1+w2+520,H),'#f7f6ee'); d=ImageDraw.Draw(im); oy=130
    d.rectangle([20,oy,20+w1,oy+2100],fill='#e9eedb'); d.rectangle([60+w1,oy,60+w1+w2,oy+2100],fill='#e9eedb')
    P1=lambda p:(20+(p[0]+5350)*k1,oy+(p[1]+15150)*k1); P2=lambda p:(60+w1+(p[0]+3750)*k2,oy+(p[1]+4960)*k2)
    for w in W.values():
        if RANK[w['h']]<=5 and any(-5350<p[0]<7450 and -15150<p[1]<5700 for p in w['p']): 
            q=[P1(p) for p in w['p']]
            if all(20<=x<=20+w1 and oy<=y<=oy+2100 for x,y in q): d.line(q,fill='#b9b4a4',width=1)
    for r in M['roads']:
        if not r['utama']: d.line([P2(p) for p in r['pts']],fill='#b9b4a4',width=2)
    for n,kd,p in lama(): d.line([P2(q) for q in p],fill='#777',width=4 if kd=='main' else 1)
    for r in ut:
        d.line([P1(p) for p in RA[r['id']]],fill=col[r['id']],width=5,joint='curve'); d.line([P2(p) for p in r['pts']],fill=col[r['id']],width=8 if r['kind']=='main' else 5,joint='curve')
    for l in M['landmarks']:
        if l['importance']==5:
            for q in (P1(l['asli']),P2((l['x'],l['z']))): d.ellipse([q[0]-4,q[1]-4,q[0]+4,q[1]+4],fill='#222',outline='#fff')
    d.text((24,20),'Batu yang asli',font=f(FB,40),fill='#222'); d.text((24,72),'19 km dari pusat ke ujung utara',font=f(FR,24),fill='#444'); d.text((64+w1,20),'Steenberg, dipadatkan',font=f(FB,40),fill='#222'); d.text((64+w1,72),'warna jalan sama di dua peta, titik hitam = patokan utama',font=f(FR,24),fill='#444')
    for x,k in ((40,k1),(80+w1,k2)): d.line([(x,oy+2070),(x+1000*k,oy+2070)],fill='#222',width=6); d.text((x+1000*k+8,oy+2054),'1 km',font=f(FB,22),fill='#222')
    x=80+w1+w2; y=oy; d.text((x,y-40),'asli > kita (m)',font=f(FB,20),fill='#222')
    for r in ut: d.line([(x,y+12),(x+34,y+12)],fill=col[r['id']],width=8); d.text((x+44,y),f"{r['name'].replace('Jalan ','')}",font=f(FB,17),fill='#222'); d.text((x+44,y+20),f"{re.sub('^Jalan (Raya )?','',r['asli'].get('sebutan') or r['name'])}: {r['asli']['panjang']} > {r['panjang']}",font=f(FR,16),fill='#555'); y+=45
    im.save(fn); print(fn,im.size)
if __name__=='__main__': peta(O+'/peta-padat.png'); banding(O+'/peta-padat-banding.png')
