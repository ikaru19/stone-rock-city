"""No real name of the town is readable in the game (the user, 24 Dec 2026: "samarkan aja semua").
python3 scripts/peta/asli/cek_nama.py [public/peta folder] [src folder]   exit code 1 when one is found.
1. No street, alley, kampung or place of ours has exactly the name of a real street (any class), village, river or summit.
2. No forbidden word of samaran.json stands in the map files or in a text of the code (comments do not count)."""
import json,glob,re,sys,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'); D=sys.argv[1] if len(sys.argv)>1 else os.path.join(R,'public/peta'); C=sys.argv[2] if len(sys.argv)>2 else os.path.join(R,'src')
NUM=re.compile(r'\b(satu|dua|tiga|empat|lima|enam|tujuh|[ivx]+|\d+[a-z]?)\b',re.I)
core=lambda n:re.sub(r'\s+',' ',NUM.sub('',re.sub(r'^(jalan|jl\.?|gang|gg\.?|undakan|lorong|kampung|dusun|desa|kali|sungai|gunung)\s+(raya\s+)?','',n.strip().lower()))).strip(' .-')
real={}
for f in glob.glob(os.path.join(R,'data/asli/*.json')):
    for e in json.load(open(f))['elements']:
        t=e.get('tags',{}); n=t.get('name')
        if n and ('highway' in t or 'place' in t or 'waterway' in t or t.get('natural') in('peak','volcano')): real.setdefault(core(n),n)
real={k:v for k,v in real.items() if k and not re.match(r'blok\b',k)} # Blok A, Blok B: every housing estate has them
ours=[(m[1],'layout.ts') for m in re.finditer(r"name: '([^']+)'",open(os.path.join(C,'layout.ts')).read())]
ours+=[(r['name'],'jalan.json') for r in json.load(open(os.path.join(D,'jalan.json')))['roads']]+[(n,'gang.json') for n in json.load(open(os.path.join(D,'gang.json')))['names']]
N=json.load(open(os.path.join(D,'nama.json'))); ours+=[(q[k],'nama.json') for l in N.values() for q in l for k in('name','spoken') if q.get(k)]
for f in glob.glob(os.path.join(C,'**/*.ts'),recursive=True): ours+=[(re.sub(r'\s{2,}.*','',m[0]),os.path.basename(f)) for m in re.finditer(r"\b(GANG|LORONG|JALAN|JL\.|KAMPUNG|DUSUN|UNDAKAN) [A-Z][A-Z ]+",open(f).read())] # gates and boards in capitals
P=os.path.join(R,'docs/peta-besar/peta.json')
if os.path.exists(P):
    p=json.load(open(P)); ours+=[(q['name'],'peta.json') for k in('roads','districts','places','landmarks') for q in p.get(k,[]) if isinstance(q,dict) and q.get('name')]
same={}
for n,f in ours:
    if core(n) in real: same.setdefault((core(n),f),[real[core(n)],set()])[1].add(n)
W=json.load(open(os.path.join(R,'scripts/peta/asli/samaran.json')))['kata_terlarang']; rx=re.compile(r'\b('+'|'.join(re.escape(v) for w in W for v in(w,w.upper()))+r')\b'); ORANG=re.compile(r'(Bu|Pak|Mas|Mbak|Mbah|Cak|Ning|Haji) $')
words={}
def scan(f,s):
    for m in rx.finditer(s):
        if not ORANG.search(s[max(0,m.start()-6):m.start()]): words.setdefault((m[1],os.path.relpath(f,R)),s[max(0,m.start()-30):m.end()+20].replace('\n',' '))
for f in glob.glob(os.path.join(D,'*.json')): scan(f,open(f).read())
for f in glob.glob(os.path.join(C,'**/*.ts'),recursive=True)+[os.path.join(R,'index.html')]: scan(f,re.sub(r'(?<![:\'"`\w])//[^\n]*','',re.sub(r'/\*.*?\*/','',open(f).read(),flags=re.S)))
print(len(real),'nama asli,',len(ours),'nama kita,',len(same),'nama sama persis,',len(words),'kata terlarang')
for (c,f),(r,l) in sorted(same.items()): print(f'  sama   {f:<11} {sorted(l)[0]} ({len(l)}x)  =  {r}')
for (w,f),s in sorted(words.items())[:40]: print(f'  kata   {f}: {w}  …{s}…')
sys.exit(1 if same or words else 0)
