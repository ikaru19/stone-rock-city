"""Turns raw OpenStreetMap + elevation tiles into public/map.json.
Local space: metres, x = east, z = south, origin = the town square."""
import json, math, os
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW=os.path.join(ROOT,'data/raw')
LAT,LON=-7.8712,112.5268
KX=111320*math.cos(math.radians(LAT)); KZ=110574
els=json.load(open(os.path.join(RAW,'osm.json')))['elements']
def P(g): return [round((g['lon']-LON)*KX,2), round(-(g['lat']-LAT)*KZ,2)]

_cache={}
def tile(z,x,y):
    k=(z,x,y)
    if k not in _cache:
        f=os.path.join(RAW,f'dem_{z}_{x}_{y}.png')
        _cache[k]=Image.open(f).convert('RGB').load() if os.path.exists(f) else None
    return _cache[k]
def px(z,ix,iy):
    t=tile(z,ix//256,iy//256)
    if t is None: return None
    r,g,b=t[ix%256,iy%256]; return r*256+g+b/256-32768
def elev(z,x,zz):
    lat=LAT-zz/KZ; lon=LON+x/KX; n=2**z*256
    fx=(lon+180)/360*n-.5; fy=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n-.5
    ix,iy=math.floor(fx),math.floor(fy); u,v=fx-ix,fy-iy
    q=[px(z,ix+a,iy+b) for b in(0,1) for a in(0,1)]
    if None in q: return None
    return (q[0]*(1-u)+q[1]*u)*(1-v)+(q[2]*(1-u)+q[3]*u)*v
# satellite heights include roofs, so blur them to get a believable ground
def ground(x,z,s=55):
    t=w=0
    for i in range(-3,4):
        for j in range(-3,4):
            k=math.exp(-(i*i+j*j)/4.5); e=elev(13,x+i*s*.67,z+j*s*.67); t+=k*e; w+=k
    return t/w
H0=ground(0,0)
R,STEP=1200,25; N=2*R//STEP+1
grid=[round(ground(-R+i*STEP,-R+j*STEP)-H0,2) for j in range(N) for i in range(N)]
AN,RN=220,44; radii=[1050*(19000/1050)**(i/(RN-1)) for i in range(RN)]
far=[]
for r in radii:
    for a in range(AN):
        x,z=r*math.cos(a/AN*2*math.pi),r*math.sin(a/AN*2*math.pi)
        e=ground(x,z) if r<2300 else elev(11,x,z)
        far.append(round((e if e is not None else H0)-H0,1))

W={'primary':10,'secondary':9,'tertiary':7,'residential':5,'living_street':3,'pedestrian':4,'service':3.2,'footway':1.6,'path':1.4,'primary_link':7,'secondary_link':7,'track':2.5}
roads=[];blds=[];areas=[]
for e in els:
    t=e.get('tags',{})
    if e['type']!='way' or 'geometry' not in e: continue
    p=[P(g) for g in e['geometry']]
    if not any(abs(x)<1150 and abs(z)<1150 for x,z in p): continue
    if 'building' in t and len(p)>3:
        if p[0]==p[-1]: p=p[:-1]
        A=sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))/2
        if abs(A)<6: continue
        if A<0: p=p[::-1]
        blds.append({'id':e['id'],'k':t['building'],'l':int(t['building:levels']) if t.get('building:levels','').isdigit() else 0,'p':p})
    elif t.get('highway') in W:
        roads.append({'n':t.get('name',''),'c':t['highway'],'w':W[t['highway']],'o':t.get('oneway')=='yes','p':p})
    else:
        k=t.get('leisure') or t.get('landuse') or t.get('natural') or t.get('waterway')
        if k: areas.append({'k':k,'n':t.get('name',''),'p':p})
os.makedirs(os.path.join(ROOT,'public'),exist_ok=True)
json.dump({'elev0':round(H0,1),'grid':{'r':R,'step':STEP,'n':N,'h':grid},'far':{'an':AN,'radii':[round(r) for r in radii],'h':far},'roads':roads,'buildings':blds,'areas':areas},open(os.path.join(ROOT,'public/map.json'),'w'),separators=(',',':'))
print('elev',H0,'roads',len(roads),'buildings',len(blds),'areas',len(areas),'size',os.path.getsize(os.path.join(ROOT,'public/map.json'))//1024,'KB')
print('ground range',min(grid),max(grid),'far max',max(far))
# facade distances along the sample street
C=[(28.1,-49.7),(.5,-50.6),(-20.9,-51.8),(-50.3,-53.2),(-71.8,-59.2),(-119.5,-73.1),(-200,-96.6)]
def seg(p,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dz);u=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L/L
    return (abs(((p[0]-a[0])*dz-(p[1]-a[1])*dx)/L),(1 if ((p[0]-a[0])*dz-(p[1]-a[1])*dx)>0 else -1)) if 0<=u<=1 else None
for b in blds:
    m=None
    for q in b['p']:
        for i in range(len(C)-1):
            s=seg(q,C[i],C[i+1])
            if s and (m is None or s[0]<m[0]): m=s
    if m and m[0]<16:
        xs=[q[0] for q in b['p']];zs=[q[1] for q in b['p']]
        print('N' if m[1]<0 else 'S',round(m[0],1),'x',round(min(xs)),round(max(xs)),'z',round(min(zs)),round(max(zs)),'pts',len(b['p']))
