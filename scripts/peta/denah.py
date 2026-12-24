#!/usr/bin/env python3
"""Plans from above of the finished squares: python3 scripts/peta/denah.py x0 z0 x1 z1 pixels_per_metre out.png [folder]
Only for looking (needs Pillow). It reads the files the game reads, nothing else."""
import json, sys, os, math
from PIL import Image, ImageDraw, ImageFont
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
X0, Z0, X1, Z1, k = map(float, sys.argv[1:6]); out = sys.argv[6]; src = sys.argv[7] if len(sys.argv) > 7 else os.path.join(root, 'public/peta')
S = 2 if (X1 - X0) * k < 1500 else 1; K = k * S
W, H = int((X1 - X0) * K), int((Z1 - Z0) * K)
im = Image.new('RGB', (W, H), '#86a96b'); g = ImageDraw.Draw(im)
P = lambda a: [((x - X0) * K, (z - Z0) * K) for x, z in a]
def line(p, w, c): g.line(P(p), fill=c, width=max(1, round(w * K)), joint='curve')
J = json.load(open(os.path.join(root, 'public/peta/jalan.json')))
seen = lambda p, m=40: any(X0 - m < q[0] < X1 + m and Z0 - m < q[-1] < Z1 + m for q in p)
for r in J['river']: line([(q[0], q[2]) for q in r['p']], (r['w'][0] + r['w'][1]) / 2, '#4f9fc0')
for r in J['roads']:
    if seen(r['p'], 300): line([(q[0], q[2]) for q in r['p']], r['w'] + 2 * r['walk'], '#cfc8ba')
for r in J['roads']:
    if seen(r['p'], 300): line([(q[0], q[2]) for q in r['p']], r['w'], '#7c7c80')
sq = []
for f in os.listdir(src):
    if f[0] in '-0123456789' and f.endswith('.json'):
        a, b = f[:-5].split('_')
        if X0 - 400 < int(a) * 250 < X1 + 150 and Z0 - 400 < int(b) * 250 < Z1 + 150: sq.append(json.load(open(os.path.join(src, f))))
USE = dict(rumah='#efe3c8', toko='#f3cfa0', warung='#ffd45c', vila='#e4ecd0', bengkel='#c9c4bd', kos='#e9d2dc', kandang='#d9c08e', bibit='#b9d59a', proyek='#d8b48a', kavling='#d7d28a', halaman='#d3ccb4', khusus='#cfc2e6', lapangan='#9fd08a', makam='#8fae86', perumahan='#ece8e0', parkir='#b9b9b6', kolam='#7fb8cc')
USE.update({'kebun-sayur': '#a8cc6c', 'kebun-bunga': '#dba6c8', 'kebun-apel': '#93bf66', 'tepi-sungai': '#79a878', 'pabrik-kecil': '#c5b7a5', 'jagung': '#c9cf5f', 'sawah': '#9bd07b', 'hutan': '#4e7a4a'})
ROOF = dict(kampung='#b9603f', kali='#a8583f', tumbuh='#8e9aa3', ruko='#6f7f92', warung='#d08a2a', kos='#a06a86', vila='#7f5648', perumahan='#96443a', tempe='#8c5a3a', kandang='#8d7b52', bengkel='#7c8288', langgar='#2f8f6a', balai='#5a4a8a', lumbung='#8a6a3a'); ROOF.update({'joglo-desa': '#94482f', 'pos-ronda': '#3f6fb0', 'bibit': '#7fae5a'})
for s in sq:
    for l in s['land']: g.polygon(P(l['p']), fill=USE.get(l['use'], '#ff00ff'))
for s in sq:
    for a in s['alleys']: line([(q[0], q[2]) for q in a['p']], a['w'] + (.3 if a.get('got') else 0), '#8f8a80' if a['w'] >= 3.2 else '#b7ada0' if a['kind'] != 'stairs' else '#b26ac0')
def rect(h, grow=0):
    c, n = math.cos(h['a']), math.sin(h['a']); w, d = h['w'] / 2 + grow, h['d'] / 2 + grow
    return [(h['x'] + u * c + v * n, h['z'] - u * n + v * c) for u, v in ((-w, -d), (w, -d), (w, d), (-w, d))]
for s in sq:
    for p in s['plots']:
        g.polygon(P(p['p']), fill=USE.get(p['use'], '#ff00ff'))
        n = len(p['p'])
        if K > 1.6:
            for i in range(n):
                h = p['wall'][i] if p.get('wall') else 0
                g.line(P([p['p'][i], p['p'][(i + 1) % n]]), fill='#d9cdb2' if h == 0 else '#4a3324' if h > 1.2 else '#a5764a', width=1 if h == 0 else max(1, round(.14 * K)))
    for p in s['plots']:
        h = p.get('home')
        if h:
            q = rect(h); g.polygon(P(q), fill=ROOF.get(h['type'], '#ff00ff'))
            if K > 2.4:
                f = (h['x'] + math.sin(h['a']) * h['d'] / 2, h['z'] + math.cos(h['a']) * h['d'] / 2); d = p['door']; g.line(P([f, d]), fill='#fff6d8', width=max(1, round(.25 * K)))
                if h['floors'] > 1: g.line(P([q[0], q[2]]), fill='#ffffff55', width=1)
C = {'pohon-buah': ('#3f8a3a', 1.7), 'pisang': ('#6cbf3f', 1.1), 'bambu': ('#4f9a3f', 2), 'kelapa': ('#5aa04a', 1.8), 'jeruk': ('#e08a2a', 1), 'apel': ('#c0463a', 1), 'pohon-besar': ('#2f6a2f', 8), 'kamboja': ('#e9d9e0', 1.1), 'lampu-gang': ('#ffe14a', .35), 'sumur': ('#3a6a8a', .6), 'resapan': ('#204060', .4)}
for s in sq:
    for t in s['things']:
        c, r = C.get(t['k'], ('#5a3a8a', .5)); x, z = P([(t['x'], t['z'])])[0]; r = max(1, r * K)
        if K > 1.6 or r > 2: g.ellipse([x - r, z - r, x + r, z + r], fill=c)
if S > 1: im = im.resize((W // S, H // S), Image.LANCZOS)
if k >= 1:
    g = ImageDraw.Draw(im); f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 11 if k < 4 else 12)
    for s in sq:
        for p in s['plots']:
            if p.get('name'): c = p['p'][0]; g.text(((c[0] - X0) * k, (c[1] - Z0) * k), p['name'], font=f, fill='#201040', stroke_width=2, stroke_fill='#ffffff')
im.save(out); print(out, im.size, len(sq), 'squares')
