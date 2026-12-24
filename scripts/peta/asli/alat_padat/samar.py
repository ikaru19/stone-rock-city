"""No real name is readable in the game (the user, 24 Dec 2026: "samarkan aja semua"). The list is samaran.json; what is missing there is in TAMBAH and goes into it with  python3 scripts/peta/asli/alat_padat/samar.py scripts/peta/asli/samaran.json"""
import json,re,sys,glob,os
from jaringan import PJ
ROM='satu|dua|tiga|empat|lima|enam|tujuh|[ivx]+|\\d+[a-z]?'
core=lambda n:re.sub(r'\s+',' ',re.sub(r'\b('+ROM+r')\b','',re.sub(r'^(jalan|jl\.?|gang|gg\.?|undakan|lorong|kampung|dusun|desa|kali|sungai|gunung)\s+(raya\s+)?','',n.strip().lower()))).strip(' .-')
TAMBAH={'jalan':{'Hasanudin':'Ayam Jantan','Mohammad Hatta':'Koperasi','Raya Bumiaji - Cangar':'Raya Banyu Umeb','Raya Sumberbrantas':'Raya Sumber Berantas','Brigadir Jenderal Abdul Manan Wijaya':'Raya Kandang Lor','Raya Mulyoagung':'Raya Kota Besar','Alternatif Batu - Malang':'Lewat Sini Saja','Mojowarno':'Mojok Warna','Pronoyudo':'Pranata','Wongso':'Wong Sabar','Indragiri':'Indra Keenam','Mustari':'Mustajab','Minsuarso':'Minta Suara','Tawang Argo':'Tawang Tawar','Anjasmoro':'Moro-Moro','Gelombang Cinta':'Gelombang Asmara','Dokter Soetomo':'Dokter Jaga','Maruwan':'Raya Bulu Tangkis','Arumdalu':'Sumuk','Martorejo':'Wetan Deso','Coban Talun':'Grojogan','Kartika':'Lintang'},
 'wilayah':{'Toyomerto':'Banyu Merto','Junggo':'Nunggu','Kungkuk':'Kungkum','Brau':'Prau'},
 'jalan_umum':{'Mawar':'Mawar Layu','Melati':'Mlathi Wangi','Anggrek':'Anggrek Plastik','Kenanga':'Kenang-Kenangan','Flamboyan':'Flam Boyongan','Teratai':'Teratur','Seruni':'Seru Sekali','Kamboja':'Kembang Boja','Arjuno':'Kemul','Welirang':'Kemul Lor','Kawi':'Angop','Batok':'Batok Klapa','Argopuro':'Argo Pura-Pura','Lahor':'Lahap','Lesti':'Lestari Terus','Merpati':'Merpati Pos','Cendrawasih':'Cendera Mata','Kutilang':'Ketinggalan','Manyar':'Mayar','Nangka':'Nangkring','Apel':'Apel Pagi','Jeruk':'Jeruk Makan Jeruk','Salak':'Galak','Mangga':'Monggo','Palem':'Palem Pinggir','Anggur':'Nganggur','Rambutan':'Rambut Gondrong','Leci':'Lecek','Apokat':'Alpa','Alpukat':'Alpa','Asoka':'Asal Suka','Aster':'Astaga','Puring':'Piring','Sakura':'Saku Kiri','Basket':'Keranjang','Karate':'Karet','Dahlia':'Dah Lama','Kemuning':'Kuning','Albatros':'Manuk Gedhe','Hercules':'Montor Mabur','Mustang':'Jaran','Dakota':'Dhakon','Kartini':'Habis Gelap','Rajawali':'Raja Wae','Merak':'Mekrok','Cemara':'Cemberut','Pinus':'Pinjam Dulu','Melon':'Melongo','Durian':'Duren Siji','Manggis':'Manggut-Manggut','Lily':'Lali','Tulip':'Tulis','Wijaya':'Wibawa','Bougenville':'Bunga Vila','Stadion':'Lapangan','Gajayana':'Gajah Mbayar'}}
def muat():
    for f in (PJ+'scripts/peta/asli/samaran.json',):
        S=json.load(open(f))
    for k,v in TAMBAH.items(): S.setdefault(k,{}); S[k].update({a:b for a,b in v.items() if a not in S[k]})
    return S
S=muat(); ASLI=set()
for f in glob.glob(PJ+'data/asli/*.json')+glob.glob(PJ+'data/asli/utara/*.json'):
    try: E=json.load(open(f))['elements']
    except Exception: continue
    for e in E:
        t=e.get('tags',{}); n=t.get('name')
        if n and ('highway' in t or 'place' in t or 'waterway' in t or t.get('natural') in ('peak','volcano')): ASLI.add(core(n))
ASLI.discard('')
LARANG=re.compile(r'\b('+'|'.join(re.escape(v) for w in S['kata_terlarang'] for v in (w,w.upper()))+r')\b')
def boleh(n): return core(n) not in ASLI and not LARANG.search(n)
_G=sorted({**S['jalan'],**S['alam'],**{k:v for k,v in S['wilayah'].items() if k!='Batu'}}.items(),key=lambda e:-len(e[0]))
def ganti(t):
    for a,b in _G: t=re.sub(r'\b'+re.escape(a)+r'\b',b,t)
    return t
def tempat(n):
    """a landmark's name without notes and without real names"""
    t=re.split(r' ?[(,]',str(n))[0]; t=re.sub(r' and its .*$','',t); t=re.sub(r'Masjid and madrasah','Masjid',t); t=re.sub(r' with .*$','',t).replace(' and ',' dan ').strip(); return ganti(t)
# our name of every road with a name of its own; the real or local name stays in asli.sebutan
NAMA={'sudirman':'Gerilya','trunojoyo':'Truna Jaya','payung':'Mantol','pujon':'Raya Kandang Lor','brantas':'Berantas','kembang':'Kembang','punten':'Raya Nuwun Sewu','tulungrejo':'Raya Njaluk Tulung','cangar':'Raya Banyu Umeb','sumberbrantas':'Raya Sumber Berantas','suropati':'Untung Terus','hasanudin':'Ayam Jantan','gani-bawah':'Gending Bawah','sultan-agung':'Sultan','jempol-kulon':'Sultan','jempol-lor':'Sultan','gani-atas':'Gending Atas','agus-salim':'Agustusan','agus-salim-ngisor':'Agustusan Ngisor','diponegoro':'Pangeran','imam-bonjol':'Lima Ribuan','pattimura-atas':'Seribuan Atas','pattimura':'Seribuan','dewi-sartika':'Bu Guru','soekarno':'Raya Oleh-Oleh','kota-besar':'Raya Kota Besar','hatta':'Koperasi','wukir':'Ukir','alternatif':'Lewat Sini Saja','mojowarno':'Mojok Warna','oro-oro-ombo':'Raya Jembar','tlekung':'Raya Mlengkung','hasanudin-kidul':'Ayam Jantan Kidul','junrejo':'Raya Ijo Rejo','junrejo-kidul':'Ijo Rejo Kidul','locari':'Areng Sate','dadaprejo':'Pranata','lingkar-kulon':'Lingkar Kulon','lingkar-kidul':'Lingkar Kidul','punggung':'Srebet','pandanrejo':'Raya Pandan Wangi','giripurno':'Raya Purna Tugas','selecta':'Raya Seleksi','kungkuk':'Kungkum','gunungsari':'Gunung Sore','wongso':'Wong Sabar','sumberejo':'Raya Sumber Kabar','indragiri':'Indra Keenam',
 'brau':'Prau','gelombang':'Gelombang Asmara','sumbergondo':'Raya Sumber Wangi','bulukerto':'Raya Bulu Tangkis','imam-bonjol-atas':'Lima Ribuan Atas','kartika':'Lintang','soetomo':'Dokter Jaga','katesan':'Raya Mojok Rejo','tawang-argo':'Tawang Tawar','panderman-wetan':'Caping Wetan','anjasmoro':'Moro-Moro','mustari':'Mustajab'}
def nama_jalan(q):
    """gives a road our name and keeps the known one"""
    if q['id'] in NAMA:
        q['sebutan']=q['nama']; q['nama']='Jalan '+NAMA[q['id']]
    return q
if __name__=='__main__':
    # adds what is missing, line by line, and leaves the rest of the file as it is
    f=sys.argv[1]; t=open(f).read(); J=json.loads(t); n=0; q=lambda v:json.dumps(v,ensure_ascii=False)
    for k,v in TAMBAH.items():
        baru=[(a,b) for a,b in v.items() if a not in J.get(k,{})]; n+=len(baru)
        if not baru: continue
        isi=',\n'.join(f'    {q(a)}: {q(b)}' for a,b in baru)
        if k in J: m=re.search(r'"'+k+r'": \{.*?(\n  \})',t,re.S); t=t[:m.start(1)]+',\n'+isi+t[m.start(1):]
        else: m=re.search(r'\n  "kata_terlarang"',t); t=t[:m.start()]+'\n  "catatan_jalan_umum": "Nama bunga, buah, burung, gunung untuk jalan kecil. Hanya untuk nama jalan, jangan dipakai mengganti kata di nama tempat: Kebon Apel tetap Kebon Apel.",\n  "'+k+'": {\n'+isi+'\n  },'+t[m.start():]
    json.loads(t); open(f,'w').write(t); print('ditambah',n)
