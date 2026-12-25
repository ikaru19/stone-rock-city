// Rides every road of a map by script: node scripts/peta/asli/uji_tanah.mjs [map folder]. Holes, jumps, roads under the ground or in the water, slopes, and how much of the real ups and downs is left.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { muat } from '../muat.mjs'
import { ROOT, REF, nyata, dasar, balik, PUNCAK, dariBujur, lipat } from './bumi.mjs'
import { middle, oldTown, HALF } from '../../../src/region/land.ts'
import { clamp, lerp } from '../../../src/region/line.ts'
const dir = process.argv[2] ?? join(ROOT, 'public/peta'), L = muat(pathToFileURL(resolve(dir) + '/')), H = Math.hypot, plan = JSON.parse(readFileSync(join(ROOT, 'docs/peta-besar/peta.json'), 'utf8')), P = new Map(plan.roads.map(r => [r.id, r])), LIMIT = { main: .1, street: .13, hill: .18, lane: .15, farm: .16, path: .52 }, STEEP = { payung: .12, cangar: .13, sumberbrantas: .13, 'lingkar-kidul': .12, 'gani-atas': .11, 'lingkar-kulon': .15, punggung: .15, kungkuk: .15 }
const at = (r, s) => { let i = 0, j = r.p.length - 1; while (j - i > 1) { const m = (i + j) >> 1; r.s[m] > s ? (j = m) : (i = m) } const a = r.p[i], b = r.p[j], t = clamp((s - r.s[i]) / (r.s[j] - r.s[i] || 1)), l = H(b[0] - a[0], b[2] - a[2]) || 1; return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), z: lerp(a[2], b[2], t), dx: (b[0] - a[0]) / l, dz: (b[2] - a[2]) / l } }
const bad = { lubang: [], lompat: [], tenggelam: [], air: [], curam: [], miring: [], patah: [], beda: [] }, add = (k, r, s, v, q) => bad[k].push([r.id, Math.round(s), +v.toFixed(2), Math.round(q.x), Math.round(q.z)]); let metres = 0
const table = []
for (const r of L.roads) {
  const lim = STEEP[r.id] ?? LIMIT[r.kind], lanes = r.oneway ? [-r.hw / 2, r.hw / 2] : [-r.hw / 2, r.hw / 2]; let up = 0, down = 0, slopes = []
  for (const o of lanes) { let py = null, ps = 0, pg = null; for (let s = 0; s <= r.len; s += 1) { const q = at(r, s), k = o + Math.sign(o) * middle(r, s), x = q.x - q.dz * k, z = q.z + q.dx * k, y = L.h(x, z); metres++; if (!Number.isFinite(y)) { add('lubang', r, s, 0, q); continue }
    const town = oldTown(x, z) > .02, near = r.p.length && (s < 26 || s > r.len - 26)
    if (Math.abs(y - q.y) > .8 && !town && !near) add('beda', r, s, y - q.y, q); const base = L.base(x, z); void base
    const w = L.water(x, z); if (w.d < 0 && y < w.y + .8) add('air', r, s, y - w.y, q)
    if (py !== null) { const d = y - py; if (Math.abs(d) > .32) add('lompat', r, s, d, q); if (o === lanes[0] && !town) { d > 0 ? (up += d) : (down -= d) } }
    if (s % 8 === 0) { if (pg !== null) { const g = (y - pg) / 8; if (Math.abs(g) > lim + .035 && !town) add('curam', r, s, g * 100, q); if (o === lanes[0]) slopes.push(g) } pg = y }
    py = y; ps = s } void ps }
  // cross fall, from one lane to the other
  for (let s = 4; s < r.len - 4; s += 4) { const q = at(r, s), m = middle(r, s), w = r.hw + m, a = L.h(q.x - q.dz * w * .9, q.z + q.dx * w * .9), b = L.h(q.x + q.dz * w * .9, q.z - q.dx * w * .9), c = Math.abs(a - b) / (1.8 * w); if (c > .09 && oldTown(q.x, q.z) < .02 && s > 24 && s < r.len - 24) add('miring', r, s, c * 100, q) }
  // crests and dips a vehicle would leave the ground on: change of slope over 12 m
  for (let s = 12; s < r.len - 12; s += 3) { const a = at(r, s - 12).y, b = at(r, s).y, c = at(r, s + 12).y, d = Math.abs(a - 2 * b + c) / 12; if (d > (r.utama ? .11 : .16) && oldTown(at(r, s).x, at(r, s).z) < .02) add('patah', r, s, d * 100, at(r, s)) }
  // against the real thing
  const q = P.get(r.id); if (r.kind === 'main' || q?.utama) { const A = q.titikAsli, e = A.map(p => nyata(p[0], p[1])), S = [0]; for (let i = 1; i < A.length; i++) S.push(S[i - 1] + H(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const T = S[S.length - 1], hr = t => { const s = t * T; let i = 0; while (i < S.length - 2 && S[i + 1] < s) i++; return lerp(e[i], e[i + 1], clamp((s - S[i]) / (S[i + 1] - S[i] || 1))) }
    const n = Math.max(2, Math.round(r.len / 60)), a = [], b = []; for (let i = 0; i < n; i++) { a.push((hr((i + 1) / n) - hr(i / n)) / (T / n)); b.push((at(r, r.len * (i + 1) / n).y - at(r, r.len * i / n).y) / (r.len / n)) } const ma = a.reduce((p, v) => p + v, 0) / n, mb = b.reduce((p, v) => p + v, 0) / n; let sab = 0, sa = 0, sb = 0; a.forEach((v, i) => { sab += (v - ma) * (b[i] - mb); sa += (v - ma) ** 2; sb += (b[i] - mb) ** 2 }); const srt = v => v.map(Math.abs).sort((p, q) => q - p), pc = v => (v * 100).toFixed(1).padStart(5)
    table.push([r.id.padEnd(18), String(r.len | 0).padStart(5), pc(ma), pc(mb), pc(srt(a)[0]), pc(srt(b)[0]), (sab / Math.sqrt(sa * sb || 1)).toFixed(2), (up | 0) + '/' + (down | 0)].join(' ')) }
}
console.log('road                  m  mean real/ours  steepest 60 m real/ours  alike  up/down'); for (const t of table) console.log(t)
console.log('ridden', metres, 'metres;', Object.entries(bad).map(([k, v]) => `${k} ${v.length}`).join(', '))
for (const [k, v] of Object.entries(bad)) { const by = {}; for (const e of v.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]))) (by[e[0]] ??= []).push(e); if (v.length) console.log(k, Object.keys(by).length, 'roads:', Object.values(by).slice(0, 14).map(l => `${l[0][0]} x${l.length} s${l[0][1]} ${l[0][2]} (${l[0][3]},${l[0][4]})`).join(' | ')) }
// the south from the square: nothing invented may stand there
{ const eye = L.h(0, 0) + 1.6, worst = []; for (let a = 140; a <= 220; a += 4) { let m = -9, d0 = 0; for (let d = 60; d < 4900; d += 12) { const x = Math.sin(a * Math.PI / 180) * d, z = -Math.cos(a * Math.PI / 180) * d; if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20) break; const e = Math.atan2(L.h(x, z) - eye, d) * 180 / Math.PI; if (e > m) { m = e; d0 = d } } worst.push(`${a}:${m.toFixed(1)}@${d0}`) } console.log('skyline from the square, compass: degrees above the horizon @ metres', worst.join('  ')) }
{ for (const [n, [lon, lat]] of Object.entries(PUNCAK)) { const [X, Z] = dariBujur(lon, lat), [x, z] = lipat(X, Z); console.log('  ', n, 'real', (Math.atan2(nyata(X, Z) - REF, H(X, Z)) * 180 / Math.PI).toFixed(1), 'ours', (Math.atan2((Math.max(Math.abs(x), Math.abs(z)) < HALF ? L.h(x, z) : dasar(x, z)) - L.h(0, 0), H(x, z)) * 180 / Math.PI).toFixed(1)) } } void balik
