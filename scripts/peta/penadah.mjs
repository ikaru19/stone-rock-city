// A YARD FOR THE FENCE (Cak Karat), beside Jalan Berantas or the road that goes on from it: node scripts/peta/penadah.mjs [public/peta]
// Level ground, no alley and no landmark in it, a car can drive in, as few homes as possible give way. Writes the place with "penadah": true into nama.json and takes what stood there out of the squares.
// Run it after gabung.mjs and before jauh.mjs. Running it twice changes nothing.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { muat } from './muat.mjs'
import * as G from './geo.mjs'
import { middle } from '../../src/region/land.ts'
const SINI = dirname(fileURLToPath(import.meta.url)), PETA = process.argv[2] ?? join(SINI, '../../public/peta'), Q = 250, W = 21, T = 17.5, JALAN = [['brantas', 60, 425], ['kembang', 8, 60]]
const L = muat(), N = join(PETA, 'nama.json'), J = JSON.parse(readFileSync(N, 'utf8')), buka = new Map(), kotak = (a, b) => { const k = a + '_' + b; if (!buka.has(k)) { const f = join(PETA, k + '.json'); buka.set(k, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null) } return buka.get(k) }
const dekat = (x, z) => { const o = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const s = kotak(Math.floor(x / Q) + i, Math.floor(z / Q) + j); if (s) o.push(s) } return o }
const persegi = (c, m) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c.x + Math.cos(c.a) * u * (W / 2 + m) + Math.sin(c.a) * v * (T / 2 + m), c.z - Math.sin(c.a) * u * (W / 2 + m) + Math.cos(c.a) * v * (T / 2 + m)])
const kena = (p, q) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .8)); for (let k = 0; k < n; k++) if (G.inPoly(q, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) return true } return q.some(e => G.inPoly(p, e[0], e[1])) }
let best = null
for (const [id, s0, s1] of JALAN) { const r = L.roads.find(q => q.id === id); if (!r) continue; const p = r.p.map(q => [q[0], q[2]]); for (let s = s0; s < Math.min(s1, r.len - 14); s += 2) for (const e of [1, -1]) {
  const c = G.pointOn(p, s), o = r.w / 2 + middle(r, s) + r.walk + .5 + T / 2, x = c.x + c.tz * e * o, z = c.z - c.tx * e * o, a = Math.atan2(-c.tz * e, c.tx * e), q = persegi({ x, z, a }, .8), H = []; let baik = true
  for (let u = 0; u <= 1; u += .25) for (let v = 0; v <= 1; v += .25) { const X = (q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[3][0] * (1 - u) + q[2][0] * u) * v, Z = (q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[3][1] * (1 - u) + q[2][1] * u) * v; H.push(L.h(X, Z)); if (L.road(X, Z).d < .2 || L.water(X, Z).d < 2) baik = false } const beda = Math.max(...H) - Math.min(...H); if (!baik || beda > 1.4) continue
  let harga = beda * 3, rumah = 0; for (const t of dekat(x, z)) { for (const g of t.alleys) if (kena(g.p.map(v => [v[0], v[2]]).concat(g.p.map(v => [v[0] + .01, v[2]]).reverse()), q)) harga = 1e9; for (const k of t.plots) if (kena(k.p, q)) { if (/^s-/.test(k.id) || k.parkirDinas) harga = 1e9; else { harga += k.home ? 2 : .5; rumah += k.home ? 1 : 0 } } }
  if (harga < 1e8 && (!best || harga < best.harga)) best = { x: +x.toFixed(1), z: +z.toFixed(1), a: +a.toFixed(3), harga, rumah, beda, id, s } } }
if (!best) { console.log('penadah: tidak ada tempat'); process.exit(1) }
const q = persegi(best, .8), depan = persegi(best, 3.2); let keluar = 0, benda = 0, pinggir = 0
for (const t of dekat(best.x, best.z)) { const n0 = t.plots.length, sisa = t.plots.filter(p => kena(p.p, q)); t.plots = t.plots.filter(p => !sisa.includes(p)); keluar += n0 - t.plots.length; t.land = t.land.filter(l => !kena(l.p, q)); const n1 = t.things.length; t.things = t.things.filter(b => !G.inPoly(depan, b.x, b.z)); benda += n1 - t.things.length; const n2 = (t.pinggir ?? []).length; if (t.pinggir) t.pinggir = t.pinggir.filter(u => u.k === 'kabel' || !u.p.some(v => G.inPoly(depan, v[0], v[2]))); pinggir += n2 - (t.pinggir ?? []).length }
J.places = J.places.filter(p => !p.penadah); J.places.push({ name: 'Lapak Cak Karat', x: best.x, z: best.z, r: 12, penadah: true, a: best.a, w: W, d: T }); writeFileSync(N, JSON.stringify(J))
for (const [k, s] of buka) if (s) writeFileSync(join(PETA, k + '.json'), JSON.stringify(s))
console.log('penadah', JSON.stringify(best), 'kavling keluar', keluar, 'benda', benda, 'pinggir', pinggir)
