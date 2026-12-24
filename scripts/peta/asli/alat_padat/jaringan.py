"""The real network: nodes, edges, and the main roads as one line each."""
import json,math,glob,heapq,collections,os
lon0,lat0=112.5258,-7.8712; KX=111320*math.cos(math.radians(lat0)); KZ=110574
PJ=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../..','')
def muat():
    W={}
    for f in sorted(glob.glob(PJ+'data/asli/[t13]*.json'))+sorted(glob.glob(PJ+'data/asli/utara/u[1235].json')):
        try: E=json.load(open(f))['elements']
        except Exception: continue
        for e in E:
            if e['type']=='way' and 'highway' in e.get('tags',{}) and e['id'] not in W: W[e['id']]={'id':e['id'],'n':e['nodes'],'p':[((q['lon']-lon0)*KX,-(q['lat']-lat0)*KZ) for q in e['geometry']],'t':e['tags'],'h':e['tags']['highway']}
    return W
W=muat(); XY={}; ADJ=collections.defaultdict(list)
for w in W.values():
    for n,p in zip(w['n'],w['p']): XY[n]=p
    o=w['t'].get('oneway','no')
    if w['t'].get('junction')=='roundabout': o='yes'
    for a,b in zip(w['n'],w['n'][1:]):
        L=math.dist(XY[a],XY[b]); ADJ[a].append((b,L,w['id'],1)); ADJ[b].append((a,L,w['id'],0 if o=='yes' else 1))
RANK={'primary':0,'primary_link':1,'secondary':1,'secondary_link':2,'tertiary':2,'tertiary_link':3,'unclassified':3,'residential':4,'living_street':5,'service':6,'track':6,'path':8,'footway':10,'steps':10}
NODES=None
def dekat(x,z,maks=99,rank=99):
    b=None
    for n,p in XY.items():
        d=(p[0]-x)**2+(p[1]-z)**2
        if (b is None or d<b[0]) and any(RANK[W[w]['h']]<=rank for _,_,w,_ in ADJ[n]): b=(d,n)
    return b[1] if b else None
def jalur(a,b,nama=None,rank=4,arah=True,hindar=()):
    """cheapest way from node a to b; streets called `nama` or of class <= rank are cheap; arah = obey one-way"""
    D={a:0}; P={}; H=[(0,a)]; done=set()
    while H:
        d,u=heapq.heappop(H)
        if u in done: continue
        done.add(u)
        if u==b: break
        for v,L,w,ok in ADJ[u]:
            if arah and not ok or v in hindar: continue
            t=W[w]; c=1 if (nama and t['t'].get('name','-') in nama and RANK[t['h']]<=rank) else 3+RANK[t['h']]*(1.2 if RANK[t['h']]<=rank else 5)
            nd=d+L*c
            if nd<D.get(v,1e18): D[v]=nd; P[v]=(u,w); heapq.heappush(H,(nd,v))
    if b not in D: return None,None
    n=[b]; ws=[]
    while n[-1]!=a: u,w=P[n[-1]]; ws.append(w); n.append(u)
    return n[::-1],ws[::-1]
