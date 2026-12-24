import json,math
d=json.load(open('data/raw/osm.json'))['elements']
LAT,LON=-7.8712,112.5268
def P(g): return (round((g['lon']-LON)*111320*math.cos(math.radians(LAT)),1), round(-(g['lat']-LAT)*110574,1))
for e in d:
    t=e.get('tags',{})
    if e['type']=='way' and 'highway' in t:
        p=[P(g) for g in e['geometry']]
        if any(-160<x<160 and -160<y<160 for x,y in p) and t['highway'] in('primary','secondary','tertiary','residential','pedestrian','living_street'):
            print(e['id'],t['highway'],t.get('name'),'oneway' if t.get('oneway')=='yes' else '',p[:14])
