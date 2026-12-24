"""Raw material for the drivable template (the user, 24 Dec 2026: "gapapa dibikin template dulu sambil gua ngerasain jalan di dalem nya").
Real streets, water and heights, moved to game metres with lipat.py. python3 scripts/peta/asli/templat_data.py <output folder>"""
import json,math,sys,os,array
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,'../../..'); os.chdir(R); sys.path.insert(0,H); OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
from PIL import Image
import glob; lon0,lat0=112.5258,-7.8712; KX=111320*math.cos(math.radians(lat0)); KZ=110574
xz=lambda p:((p['lon']-lon0)*KX,-(p['lat']-lat0)*KZ)
from lipat import satu,X,PS,S
seen=set(); W=[]; memo={}
def g(n,p):
    if n not in memo: a=satu(*xz(p)); memo[n]=(round(a[0],2),round(a[1],2))
    return memo[n]
KEEP={'trunk','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','track','service'}
water=[]; land=[]
for f in sorted(glob.glob('data/asli/*.json')):
    for e in json.load(open(f))['elements']:
        t=e.get('tags',{}); 
        if e['type']!='way' or e['id'] in seen or 'geometry' not in e: continue
        if t.get('highway') in KEEP and not(t['highway']=='service' and not t.get('name')):
            seen.add(e['id']); q=[g(n,p) for n,p in zip(e['nodes'],e['geometry'])]
            if any(abs(a)<5050 and abs(b)<5050 for a,b in q): W.append({'h':t['highway'],'name':t.get('name',''),'one':1 if t.get('oneway')=='yes' or t.get('junction')=='roundabout' else -1 if t.get('oneway')=='-1' else 0,'round':t.get('junction')=='roundabout','bridge':'bridge' in t,'n':e['nodes'],'q':q})
        elif t.get('waterway') in('river','stream','canal'): seen.add(e['id']); water.append({'k':t['waterway'],'name':t.get('name',''),'q':[tuple(round(v,1) for v in satu(*xz(p))) for p in e['geometry']]})
        elif t.get('landuse') or t.get('natural') in('wood','water'): seen.add(e['id']); land.append({'u':t.get('landuse') or t['natural'],'q':[tuple(round(v,1) for v in satu(*xz(p))) for p in e['geometry']]})
json.dump({'ways':W,'water':water,'land':land,'lipat':{'P':PS,'X':X,'S':S}},open(OUT+'/mentah.json','w'))
T={}
def tile(Z,i,j):
    if (Z,i,j) not in T:
        try: T[Z,i,j]=Image.open(f'data/raw/dem_{Z}_{i}_{j}.png').convert('RGB').load()
        except Exception: T[Z,i,j]=None
    return T[Z,i,j]
def h(x,z,Z):
    n=2**Z*256; u=(lon0+x/KX+180)/360*n-.5; v=(1-math.asinh(math.tan(math.radians(lat0-z/KZ)))/math.pi)/2*n-.5; i,j=int(u),int(v); a,b=u-i,v-j; o=0
    for di,dj,w in((0,0,(1-a)*(1-b)),(1,0,a*(1-b)),(0,1,(1-a)*b),(1,1,a*b)):
        t=tile(Z,(i+di)//256,(j+dj)//256)
        if t is None: return None
        r,gg,bb=t[(i+di)%256,(j+dj)%256]; o+=w*(r*256+gg+bb/256-32768)
    return o
def grid(half,step,zs,name):
    n=int(2*half/step)+1; o=array.array('f'); miss=0
    for j in range(n):
        for i in range(n):
            v=None
            for Z in zs:
                v=h(i*step-half,j*step-half,Z)
                if v is not None: break
            if v is None: v=0; miss+=1
            o.append(v)
    open(f'{OUT}/{name}','wb').write(o.tobytes()); print(name,n,'x',n,'tanpa data',miss)
grid(7200,24,(13,11),'dekat.f32'); grid(17000,100,(11,),'jauh.f32')
import collections; L=collections.Counter()
for w in W: L[w['h']]+=sum(math.dist(a,b) for a,b in zip(w['q'],w['q'][1:]))
print({k:round(v/1000,1) for k,v in L.items()}); print('air',collections.Counter((w['k'],w['name']) for w in water).most_common(12)); print('lahan',collections.Counter(w['u'] for w in land).most_common(14))
