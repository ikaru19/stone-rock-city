"""Lists what OpenStreetMap really has around the square: named places, frontage per side, invented infill."""
import json,math
d=json.load(open('data/raw/osm.json'))['elements']
LAT,LON=-7.8712,112.5268;KX=111320*math.cos(math.radians(LAT));KZ=110574
P=lambda g:((g['lon']-LON)*KX,-(g['lat']-LAT)*KZ)
print('== named or typed places within 330 m')
for e in d:
    t=e.get('tags',{})
    if 'highway' in t: continue
    if e['type']=='node': c=P(e)
    elif 'geometry' in e: q=[P(g) for g in e['geometry']]; c=(sum(a for a,_ in q)/len(q),sum(b for _,b in q)/len(q))
    else: continue
    if math.hypot(c[0]+40,c[1]+20)<330 and (t.get('name') or t.get('amenity') or t.get('shop')):
        print(e['type'][0],e['id'],[round(v) for v in c],{k:v for k,v in t.items() if k in('name','amenity','shop','building','religion','denomination','tourism','leisure','brand','operator','landuse')})
S=[(44,-49.2),(28.1,-49.7),(.5,-50.6),(-20.9,-51.8),(-50.3,-53.2),(-71.8,-59.2),(-119.5,-73.1),(-276.7,-119.1),(-298.5,-124)]
print('== street length',round(sum(math.dist(S[i],S[i+1]) for i in range(len(S)-1))))
for e in d:
    if e['type']=='way' and e.get('tags',{}).get('leisure')=='park' and 'Alun' in e['tags'].get('name',''): print('square',[tuple(round(v) for v in P(g)) for g in e['geometry']])
