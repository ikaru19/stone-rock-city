/* JOLTS IN THE ROADS TAKEN OUT (docs/peta-besar/kenal/uji-2.md, "Hentakan"): node scripts/peta/halus.mjs [public/peta]. Run it after tanah.mjs and before gabung.mjs; running it twice changes nothing.
 * TINGGI: points of a road that lay in a hole or on a hump because a side street met them there. BELOK: steep bends drawn with too few points: on the inside every corner was a step. */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const DIR = process.argv[2] ?? new URL('../../public/peta', import.meta.url).pathname, F = join(DIR, 'jalan.json'), J = JSON.parse(readFileSync(F, 'utf8')), r2 = v => Math.round(v * 100) / 100, by = id => J.roads.find(r => r.id === id)
const TINGGI = [['oro-oro-ombo', 357.9, 1096, 17.23], ['oro-oro-ombo', 360.9, 1103.2, 17.17], ['oro-oro-ombo', 362.1, 1108, 17.15], ['k92', 360.9, 1103.2, 17.17], ['k92', 368.6, 1100.6, 16.38], ['k92', 376.4, 1098.1, 15.4]]
const BELOK = [['payung', -2509.5, -502.6, -2543.9, -473.8], ['payung', -2546.7, -469.2, -2549.1, -439.6], ['payung', -2531.7, -401, -2542.1, -365.5]]
let n = 0; for (const [id, x, z, y] of TINGGI) { const q = by(id)?.p.find(q => Math.hypot(q[0] - x, q[2] - z) < .2); if (!q) console.log('!! no point', id, x, z); else if (q[1] !== y) { q[1] = y; n++ } }
for (const [id, x0, z0, x1, z1] of BELOK) { const r = by(id), p = r.p, at = (x, z) => p.findIndex(q => Math.hypot(q[0] - x, q[2] - z) < .2), a = at(x0, z0), b = at(x1, z1); if (a < 1 || b < 0) { console.log('!! no bend', id); continue } if ((b - a) > Math.hypot(x1 - x0, z1 - z0) / 3) continue
  const o = []; for (let i = a; i < b; i++) { const [A, B, C, D] = [p[i - 1], p[i], p[i + 1], p[i + 2]], m = Math.max(1, Math.round(Math.hypot(C[0] - B[0], C[2] - B[2]) / 1.6)); for (let k = 0; k < m; k++) { const t = k / m; o.push([0, 1, 2].map(e => r2(B[e] + .5 * t * (C[e] - A[e] + t * (2 * A[e] - 5 * B[e] + 4 * C[e] - D[e] + t * (3 * (B[e] - C[e]) + D[e] - A[e])))))) } } p.splice(a, b - a, ...o); n += o.length }
if (n) writeFileSync(F, JSON.stringify(J)); console.log('points set or added', n)
