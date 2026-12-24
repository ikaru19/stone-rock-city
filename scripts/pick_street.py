import json,math
d=json.load(open('data/raw/osm.json'))['elements']
LAT,LON=-7.8712,112.5268
def P(g): return ((g['lon']-LON)*111320*math.cos(math.radians(LAT)), -(g['lat']-LAT)*110574)
B=[]
for e in d:
    if e['type']=='way' and 'building' in e.get('tags',{}):
        p=[P(g) for g in e['geometry']]; B.append((sum(a for a,_ in p)/len(p),sum(b for _,b in p)/len(p)))
res=[]
for e in d:
    t=e.get('tags',{})
    if e['type']=='way' and t.get('highway') in('primary','secondary','tertiary','residential') and t.get('name'):
        p=[P(g) for g in e['geometry']]
        L=sum(math.dist(p[i],p[i+1]) for i in range(len(p)-1))
        if L<80: continue
        for f in [i/ max(1,int(L//50)) for i in range(int(L//50)+1)]:
            s=f*L
            for i in range(len(p)-1):
                q=math.dist(p[i],p[i+1])
                if s<=q or i==len(p)-2:
                    u=min(1,s/q); c=(p[i][0]+u*(p[i+1][0]-p[i][0]),p[i][1]+u*(p[i+1][1]-p[i][1])); break
                s-=q
            n=sum(math.dist(c,b)<50 for b in B)
            res.append((n,t['name'],t['highway'],round(math.hypot(*c)),round(c[0]),round(c[1]),round(LAT-c[1]/110574,5),round(LON+c[0]/(111320*math.cos(math.radians(LAT))),5)))
res.sort(reverse=True)
print(*[r for r in res if r[3]<450][:30],sep='\n')
