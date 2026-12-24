import json,math,glob
lon0,lat0=112.5258,-7.8712; KX=111320*math.cos(math.radians(lat0)); KZ=110574
xz=lambda p:((p['lon']-lon0)*KX,-(p['lat']-lat0)*KZ)
def jalan():
    W={}
    for f in sorted(glob.glob('data/t*.json'))+['data/1.json','data/3.json']:
        for e in json.load(open(f))['elements']:
            if e['type']=='way' and e['id'] not in W: W[e['id']]={'id':e['id'],'n':e['nodes'],'p':[xz(q) for q in e['geometry']],'t':e['tags'],'h':e['tags']['highway']}
    return list(W.values())
