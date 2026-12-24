"""Names of the small streets: a pun on the real flower, bird or mountain, else a theme per sub-district, else Gang <street> I, II, III counted from the square. Never a real name (samar.py)."""
from samar import S as SAMAR,boleh
import re,math,collections
GANTI={**SAMAR['jalan'],**SAMAR['jalan_umum']}
TEMA={'batu':'Kenari Jalak Kutilang Perkutut Cucakrowo Kepodang Prenjak Tekukur Gelatik Murai Podang Trocok Sriti Emprit Derkuku Bangau Kuntul Branjangan Ciblek Beo Cendet Gemak Puter Blekok Alap Manyar Srigunting Kacer Cocak Pelatuk'.split(),
'bumiaji':'Apel Manalagi Stroberi Wortel Kentang Kubis Seledri Brokoli Tomat Lobak Terong Buncis Sawi Bayam Selada Labu Jagung Ketela Timun Kapri Bawang Prei Pakcoy Lombok Jahe Kunir Kencur Laos Sere Pandan Kemangi Daunjeruk Markisa Arbei Murbei'.split(),
'junrejo':'Cobek Layah Ulekan Gerabah Kendi Gentong Kuali Tungku Tampah Bakul Kukusan Irus Siwur Lumpang Alu Lesung Tempe Tahu Kedelai Oncom Ragi Bongkrek Kecambah Kripik Gapit Opak Rengginang Lempeng Jenang Wajik Klepon Cenil Lupis Gethuk Tiwul Gatot'.split()}
ROM=lambda n:''.join(['','X','XX','XXX','XL','L','LX','LXX','LXXX','XC'][n//10%10])+['','I','II','III','IV','V','VI','VII','VIII','IX'][n%10]
def pendek(n): return re.sub(r'^(Jalan Raya|Jalan|Gang) ','',n)
def namai(road,kec):
    """road: every road with p, id; those without a name get one. kec(road) -> batu, bumiaji, junrejo"""
    pakai=collections.Counter(r['nama'] for r in road if r['nama']); tema={k:iter(v) for k,v in TEMA.items()}
    ends=collections.defaultdict(list)
    for r in road:
        for i,q in enumerate(r['p']): ends[(round(q[0],1),round(q[1],1))].append(r)
    D=lambda r:min(math.hypot(*q) for q in r['p'])
    L=lambda r:sum(math.dist(a,b) for a,b in zip(r['p'],r['p'][1:]))
    todo=sorted([r for r in road if not r['nama']],key=D); R0={'main':0,'street':1,'hill':2,'farm':3,'lane':3,'path':4}
    # longer streets have a name of their own
    for r in todo:
        a=(r.get('asliNama') or ''); w=re.sub(r'^(Jalan|Jl\.|Gang) ','',a).split(' ')[0]
        if L(r)<150 and w not in GANTI: continue
        if w in GANTI and 'Gang' not in a[4:]:
            n='Jalan '+GANTI[w]
            if pakai[n]==0 and boleh(n): r['nama']=n; pakai[n]+=1; continue
        if L(r)>=210:
            w=next((v for v in tema[kec(r)] if boleh('Jalan '+v)),None)
            if w and pakai['Jalan '+w]==0: r['nama']='Jalan '+w; pakai['Jalan '+w]+=1
    # the others are numbered after the street they leave
    no=collections.Counter(); left=[r for r in todo if not r['nama']]
    for _ in range(12):
        rest=[]
        for r in left:
            c=[]
            for q in (r['p'][0],r['p'][-1]):
                for o in ends[(round(q[0],1),round(q[1],1))]:
                    if o is not r and o['nama']: c.append((('Gang' in o['nama']),R0.get(o['kind'],3),D(o),o))
            if not c: rest.append(r); continue
            o=min(c,key=lambda e:e[:3])[3]; b=re.sub(r' [IVXL]+$','',pendek(o['nama']))
            while True:
                no[b]+=1; n=f'Gang {b} {ROM(no[b])}'
                if pakai[n]==0: break
            r['nama']=n; pakai[n]+=1
        if len(rest)==len(left): break
        left=rest
    for i,r in enumerate(left): r['nama']=f'Gang Sepi {ROM(i+1)}'
