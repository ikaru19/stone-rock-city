import json,collections
d=json.load(open('data/raw/osm.json'))['elements']
print('elements',len(d))
for k in ['highway','building','landuse','natural','leisure','waterway','amenity','shop','building:levels']:
    print(k,collections.Counter(e['tags'][k] for e in d if k in e.get('tags',{})).most_common(12))
for e in d:
    t=e.get('tags',{})
    if t.get('highway') in('primary','secondary','tertiary','trunk') or (t.get('leisure') and t.get('name')):
        b=e.get('bounds'); print(t.get('highway') or t.get('leisure'),t.get('name'),t.get('width'),t.get('lanes'),b and [round(v,5) for v in b.values()])
