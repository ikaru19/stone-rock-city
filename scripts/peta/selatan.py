#!/usr/bin/env python3
"""Opens the view to the south: the ridge between the square and the lowland becomes low, rolling land, so that the
big city can stand on the horizon (src/skyline.ts). User, 24 Dec 2026. Gunung Caping in the south-west stays as it is.
Run once after scripts/build_map.py: python3 scripts/peta/selatan.py, then tanah.mjs, warna.py and tulis.mjs."""
import json, math, os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/terrain.json'); d = json.load(open(p)); f = d['far']
if f.get('selatan'): raise SystemExit('Selatan sudah dibuka, tidak ada yang diubah.')
def sm(a, b, v): t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t)
an, R, h = f['an'], f['radii'], f['h']; n = 0
for j, r in enumerate(R):
    for i in range(an):
        a = i / an * 360                                   # 0 = east, 90 = south, 135 = Gunung Caping
        if not 60 < a < 126: continue
        start = 2250 + 60 * min(12, max(0, 80 - a))         # the plots near Sukoresik (a < 70) keep their ground
        w = sm(66, 75, a) * (1 - sm(101, 123, a)) * sm(start, start + 750, r)
        low = 44 - 150 * sm(2300, 5200, r) - 170 * sm(5000, 10000, r); k = j * an + i
        if w <= 0 or h[k] <= low: continue
        v = h[k] + (low + .1 * (h[k] - low) - h[k]) * w; n += abs(v - h[k]) > 1; h[k] = round(v, 1)
f['selatan'] = 1; json.dump(d, open(p, 'w'), separators=(',', ':')); print('titik diturunkan', n)
