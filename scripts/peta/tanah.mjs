// Makes the land of the big map out of docs/peta-besar/rencana.json: node scripts/peta/tanah.mjs [output folder]
// Writes jalan.json (roads with heights), tanah.bin (heights), guna.bin (use of the ground), and raw pictures for gambar.py.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { smoothLine, clamp, lerp, smooth, noise, hash, lengths, inPoly } from '../../src/region/line.ts'
import { Land, HALF, STEP, N, UNIT, USES, USTEP, UN, oldTown } from '../../src/region/land.ts'
import { height as town, ROADS, BLOCKS } from '../../src/layout.ts'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), OUT = process.argv[2] ?? join(ROOT, 'public/peta'); mkdirSync(OUT, { recursive: true })
const plan = JSON.parse(readFileSync(join(ROOT, 'docs/peta-besar/rencana.json'), 'utf8')), far = JSON.parse(readFileSync(join(ROOT, 'public/terrain.json'), 'utf8')).far
const H = Math.hypot, T0 = Date.now(), log = (...a) => console.log(...a)

/* ---------- what each road is ---------- */
const WIDE = { main: [10, 2], street: [5.5, 1], hill: [5, .6], lane: [2, 0], farm: [2.5, 0], path: [1.2, 0] }, SPECIAL = { 'Jalan Jejer': 24, 'Jalan Raya Oleh-Oleh': 13, 'Jalan Nduwur': 6.5, 'Jalan Lingkar Kidul': 12, 'Jalan Raya Kota Besar': 14, 'Jalan Lingkar Ngisor': 12, 'Jalan Mantol': 8.5, 'Jalan Pucuk Adem': 6.5, 'Jembatan Goyang': 1.8, Trabasan: 4.5 }
const SLOPE = { main: .1, street: .13, hill: .18, lane: .15, farm: .15, path: .52 }
/** Built-up areas, from the outlines in the plan: only here are there kerbs and pavements. */
const DENSE = [[-420, -560, 820, 150], [-1500, -420, -420, 480], [560, -340, 1340, 580], [-200, 560, 1030, 960]]
const CENTRES = { 'Alun-Alun': [0, -60, 480], Bantaran: [150, -470, 420], 'Balai Kota': [-960, 20, 620], 'Pasar Wetan': [950, 150, 430], Jejer: [420, 760, 560], Kedelai: [1900, 1250, 900], 'Gerbang Ngisor': [3500, 2600, 1000], 'Sawah Jembar': [2300, 700, 800], 'Wetan Kali': [2000, -550, 1300], Kenikir: [300, -1400, 900], Nduwur: [100, -2800, 800], 'Pucuk Adem': [100, -4050, 700], 'Jembar Kidul': [300, 1650, 800], Sukoresik: [1700, 2900, 900], Sumuk: [-2250, -370, 380], 'Tanjakan Mantol': [-3100, -60, 900], Sledren: [-1700, -1200, 1000], Puhan: [-1450, 900, 700] }
const districtOf = (x, z) => { let best = 'Alas', b = 1.45; for (const [n, [cx, cz, r]] of Object.entries(CENTRES)) { const d = H(x - cx, z - cz) / r; if (d < b) { b = d; best = n } } return best }
/** What people call a road, where that differs from the sign. */
const SPOKEN = { 'Jalan Raya Utara': 'Jalan Lama', 'Jalan Raya Oleh-Oleh': 'Tanjakan Dele', 'Jalan Mantol': 'Jurang Mantol', 'Jalan Lingkar Kidul': 'Jalan Anyar', 'Jalan Lingkar Ngisor': 'Lingkar Ngisor', 'Jalan Raya Barat': 'Jalan Balai Kota', 'Jalan Nduwur': 'Munggah Nduwur', 'Jalan Kembang': 'Kembang Sakdalan', Trabasan: 'Trabasan' }

/* ---------- the lines ---------- */
const oldEnd = new Map(), key = p => p[0] + '|' + p[1]
for (const r of ROADS) { const p = r.pts; oldEnd.set(key(p[0]), p[1]); oldEnd.set(key(p[p.length - 1]), p[p.length - 2]) }
oldEnd.set('-62|-210', [-63, -180])
const use = new Map(); plan.roads.forEach((r, i) => r.pts.forEach((p, k) => { const q = use.get(key(p)) ?? []; q.push([i, k]); use.set(key(p), q) }))
const lines = plan.roads.map(r => {
  // the first points of a road that goes on from the old town follow the direction it already has
  const p = r.pts, a = oldEnd.get(key(p[0])), pin = new Set(), at = []; let q = a ? [a, ...p] : p, l = smoothLine(q, 6); if (a) { let k = l.findIndex(e => H(e[0] - p[0][0], e[1] - p[0][1]) < 1e-6); l = l.slice(k) }
  p.forEach((e, k) => { const j = l.findIndex(v => H(v[0] - e[0], v[1] - e[1]) < 1e-6); at.push(j); if (use.get(key(e)).length > 1 || k === 0 || k === p.length - 1) pin.add(j) }); return { r, p: l.map(e => [...e]), at, pin, old: !!a, id: '' }
})
// bends are eased a little; junctions move along with the roads that pass through them, and only the ends at the old town stay where they are
const knots = [...use].filter(([, u]) => u.length > 1 || plan.roads[u[0][0]].pts.length - 1 === u[0][1] || u[0][1] === 0).map(([k, u]) => ({ at: u.map(([i, j]) => [i, lines[i].at[j]]), fixed: oldEnd.has(k) || u.length === 1 }))
for (let it = 0; it < 46; it++) {
  for (const l of lines) { const p = l.p, o = p.map(e => [...e]); for (let i = 1; i < p.length - 1; i++) if (!l.pin.has(i)) for (const c of [0, 1]) p[i][c] = o[i][c] + .5 * ((o[i - 1][c] + o[i + 1][c]) / 2 - o[i][c]) }
  for (const k of knots) { if (k.fixed) continue; let x = 0, z = 0, n = 0; const [i0, j0] = k.at[0], P = lines[i0].p[j0]; for (const [i, j] of k.at) { const p = lines[i].p; if (j > 0 && j < p.length - 1) { x += (p[j - 1][0] + p[j + 1][0]) / 2 - P[0]; z += (p[j - 1][1] + p[j + 1][1]) / 2 - P[1]; n++ } } if (!n) continue; const X = P[0] + (x / n) * .5, Z = P[1] + (z / n) * .5; for (const [i, j] of k.at) lines[i].p[j] = [X, Z] }
}
// a side road meets the through road squarely enough: the last stretch may not run along it
const ids = new Map(); for (const l of lines) { let id = l.r.name.toLowerCase().replace(/^(jalan|gang|jalur) /, m => ({ jalan: '', gang: 'g-', jalur: 'j-' })[m.trim()]).replace(/[^a-z0-9]+/g, '-'); if (ids.has(id)) id += '-2'; ids.set(id, 1); l.id = id; l.s = lengths(l.p) }
log('lines', lines.length, 'km', (lines.reduce((s, l) => s + l.s[l.s.length - 1], 0) / 1000).toFixed(1), 'knots', knots.length)

/* ---------- the distant shape we start from ---------- */
const farH = (x, z) => { const { an, radii, h } = far, r = Math.max(radii[0], H(x, z)), a = ((Math.atan2(z, x) / 6.283185307 + 1) % 1) * an, i = Math.floor(a) % an, t = a - Math.floor(a); let j = 0; while (j < radii.length - 2 && radii[j + 1] < r) j++; const w = clamp((r - radii[j]) / (radii[j + 1] - radii[j])), at = q => lerp(h[q * an + i], h[q * an + ((i + 1) % an)], t); return lerp(at(j), at(j + 1), w) }
const M = 201, S1 = 50; let D = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = i * S1 - HALF, z = j * S1 - HALF, r = H(x, z); D[j * M + i] = r > 1050 ? farH(x, z) : lerp(0, farH(x, z), smooth(200, 1050, r)) }
{ const b = D.slice(); for (let it = 0; it < 5; it++) { const o = D.slice(); for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const k = j * M + i; D[k] = (o[k] * 4 + (o[k - 1] + o[k + 1] + o[k - M] + o[k + M]) * 2 + o[k - M - 1] + o[k - M + 1] + o[k + M - 1] + o[k + M + 1]) / 16 } } for (let k = 0; k < D.length; k++) { const x = (k % M) * S1 - HALF, z = Math.floor(k / M) * S1 - HALF; D[k] = lerp(D[k], b[k], smooth(3600, 5000, Math.max(Math.abs(x), Math.abs(z)))) } }
const dist = (x, z) => { const u = clamp((x + HALF) / S1, 0, M - 1.001), v = clamp((z + HALF) / S1, 0, M - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return lerp(lerp(D[j * M + i], D[j * M + i + 1], a), lerp(D[(j + 1) * M + i], D[(j + 1) * M + i + 1], a), b) }

/* ---------- the river falls all the way ---------- */
const RIVER = [[-860, -4280, 300], [-960, -3900, 262], [-900, -3330, 200], [-780, -2700, 142], [-820, -2120, 86], [-640, -1550, 52], [-540, -1100, 18], [-430, -780, -11], [-240, -640, -22], [112, -560, -25], [420, -505, -28], [745, -530, -31], [1250, -400, -38], [1700, -180, -47], [2100, 130, -61], [2440, 440, -76], [2900, 850, -98], [3300, 1250, -114], [3700, 1700, -132], [4000, 2150, -148], [4170, 2420, -160], [4420, 2915, -178], [4650, 3500, -190], [5000, 3900, -199]]
const SIDE = [[3500, -1400, 25], [3440, -900, -18], [3400, -460, -58], [3400, -130, -84], [3420, 160, -92], [3450, 500, -99], [3390, 900, -107], [3300, 1250, -114]]
const stream = (q, w, name) => { const p = smoothLine(q.map(e => [e[0], e[1]]), 9), s = lengths(p), at = q.map(e => { const i = p.findIndex(v => H(v[0] - e[0], v[1] - e[1]) < 1e-6); return s[i] }); return { name, w, p: p.map((e, i) => { let k = 0; while (k < q.length - 2 && at[k + 1] < s[i]) k++; const wob = 7 * noise(s[i] / 70, 1, 5) * smooth(0, 60, Math.min(s[i], s[s.length - 1] - s[i])); const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = H(b[0] - a[0], b[1] - a[1]) || 1; return [e[0] - (b[1] - a[1]) / L * wob, lerp(q[k][2], q[k + 1][2], (s[i] - at[k]) / (at[k + 1] - at[k])), e[1] + (b[0] - a[0]) / L * wob] }) } }
const river = [stream(RIVER, [2.2, 13], 'Kali Kricik'), stream(SIDE, [2, 4.5], 'Kali Mak Tratap')]

/* ---------- heights of the roads: fixed at the corners of the plan, eased in between ---------- */
const FIX = [[-1400, -60, 32], [1000, 560, -16], [960, -10, -13], [900, 170, -17], [930, 90, -16], [1090, 220, -20], [1200, 680, -20], [0, 860, 45], [-200, 900, 45], [330, 720, 22], [150, 770, 34], [700, 690, -1], [3950, 2720, -170], [3130, 2080, -126], [2850, 1850, -108], [2000, 1180, -66], [1450, 820, -35], [2700, 2400, -120], [3400, -130, -78], [3000, -200, -46], [3900, -120, -52], [112, -582, -17], [170, -900, 14], [0, -1950, 95], [60, -1850, 88], [-1900, -110, 60], [-2010, -230, 55], [-2450, -270, 52], [-3750, -700, 262], [-5000, -560, 228], [-2750, -1150, 230], [-1800, 1600, 225], [-200, -3650, 265], [60, -3960, 282], [20, -4120, 290], [420, -4620, 315], [620, -5000, 365], [-3100, 3200, 1100], [2440, 440, -68], [2380, 600, -62], [4420, 2915, -168], [5000, 3050, -186], [5000, 4420, -190], [200, -2580, 172], [120, -2420, 155], [180, -2260, 134], [60, -2120, 114], [120, -2760, 188], [-40, -2900, 207], [-160, -3080, 225], [-120, -3280, 245], [-240, -640, -15], [-820, -2120, 94], [-1000, -2150, 104], [2610, 1310, -30], [2700, 1250, -78], [5000, 100, -70], [4500, 40, -60], [1650, 2740, -42], [560, 2200, 30], [-380, 1350, 62], [1500, 3150, -4], [1420, 3350, 16], [1760, 3720, 74], [-899, -3329, 208], [-1520, -3480, 262], [3600, 3400, -150], [2720, 2920, -112], [1300, -1560, 58], [2100, -380, -22], [1900, -1350, 34], [-1480, -1040, 118], [-1040, -480, 62], [960, -1180, 30], [2700, -260, -40], [2050, 1560, -72], [2280, 1400, -82], [-1230, 620, 74], [2000, 560, -52], [-2060, -20, 71], [-2420, 40, 96], [-2720, 120, 132], [-2930, 210, 154], [-3060, -240, 190], [-3260, 170, 216], [-3410, -300, 240], [-1650, -40, 46], [-1520, 1250, 170], [-2510, -430, 58], [-1890, 400, 80], [-2420, -1010, 205], [745, -530, -18], [900, -690, 2], [4170, 2420, -153]]
const nodes = [], node = new Map(), pt = lines.map(() => []); lines.forEach((l, i) => l.p.forEach((p, j) => { const pinned = l.pin.has(j), k = pinned ? p[0].toFixed(2) + '|' + p[1].toFixed(2) : null; let n = k !== null ? node.get(k) : undefined; if (n === undefined) { n = nodes.length; nodes.push({ x: p[0], z: p[1], fix: null, nb: [] }); if (k !== null) node.set(k, n) } pt[i][j] = n }))
lines.forEach((l, i) => l.p.forEach((p, j) => { if (j) { const a = pt[i][j - 1], b = pt[i][j], L = Math.max(.5, l.s[j] - l.s[j - 1]), m = SLOPE[l.r.kind]; nodes[a].nb.push([b, L, m]); nodes[b].nb.push([a, L, m]) } }))
// the fixed heights go to the nearest corner of a road of the plan
for (const [x, z, y] of FIX) { let best = 1e9, n = null; lines.forEach((l, i) => l.p.forEach((p, j) => { const d = H(p[0] - x, p[1] - z); if (d < best) { best = d; n = nodes[pt[i][j]] } })); if (best > 45) log('anchor far from a road', x, z, best | 0); else n.fix = y }
lines.forEach((l, i) => l.p.forEach((p, j) => { const n = nodes[pt[i][j]]; const T = oldTown(p[0], p[1]); if (T >= 1 || (l.old && l.s[j] < 24)) n.fix = town(p[0], p[1]) + .1 }))
const base = Float64Array.from(nodes, n => dist(n.x, n.z)), Y = Float64Array.from(nodes, n => n.fix ?? NaN)
// between the fixed corners a road climbs evenly; only where they are far apart it follows the shape of the country (after about 900 m)
{ const todo = nodes.map((_, i) => i).filter(i => nodes[i].fix !== null); for (let q = 0; q < todo.length; q++) for (const [b] of nodes[todo[q]].nb) if (Number.isNaN(Y[b])) { Y[b] = Y[todo[q]]; todo.push(b) } }
{ // solved with conjugate gradients
  const n = nodes.length, id = new Int32Array(n).fill(-1), free = []; nodes.forEach((q, i) => { if (q.fix === null) { id[i] = free.length; free.push(i) } }); const m = free.length, at = new Int32Array(m + 1), nb = [], wt = [], dg = new Float64Array(m), rhs = new Float64Array(m), x = new Float64Array(m)
  free.forEach((i, u) => { let L0 = 0; for (const [b, L] of nodes[i].nb) { dg[u] += 1 / L; L0 += L / 2; if (id[b] < 0) rhs[u] += Y[b] / L; else { nb.push(id[b]); wt.push(1 / L) } } const k = L0 / (900 * 900); dg[u] += k; rhs[u] += k * base[i]; x[u] = Y[i]; at[u + 1] = nb.length }); const NB = Int32Array.from(nb), WT = Float64Array.from(wt), mul = (v, o) => { for (let u = 0; u < m; u++) { let s = dg[u] * v[u]; for (let q = at[u]; q < at[u + 1]; q++) s -= WT[q] * v[NB[q]]; o[u] = s } }
  const r = new Float64Array(m), z = new Float64Array(m), d = new Float64Array(m), A = new Float64Array(m); mul(x, A); let rz = 0; for (let u = 0; u < m; u++) { r[u] = rhs[u] - A[u]; z[u] = r[u] / dg[u]; d[u] = z[u]; rz += r[u] * z[u] } let it = 0; for (; it < 6000 && rz > 1e-7; it++) { mul(d, A); let q = 0; for (let u = 0; u < m; u++) q += d[u] * A[u]; const al = rz / q; let nz = 0; for (let u = 0; u < m; u++) { x[u] += al * d[u]; r[u] -= al * A[u]; z[u] = r[u] / dg[u]; nz += r[u] * z[u] } const be = nz / rz; rz = nz; for (let u = 0; u < m; u++) d[u] = z[u] + be * d[u] } free.forEach((i, u) => { Y[i] = x[u] }); log('heights solved in', it, 'steps') }
// keep clear of the river: a road never dips into it, and crosses it at least 4.5 m above the water
const RV = river.flatMap(v => v.p.slice(1).map((b, i) => [v.p[i], b])), nearRiver = (x, z) => { let d = 1e9, y = 0; for (const [a, b] of RV) { const dx = b[0] - a[0], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)), e = H(x - a[0] - dx * t, z - a[2] - dz * t); if (e < d) { d = e; y = lerp(a[1], b[1], t) } } return { d, y } }
const low = Float64Array.from(nodes, n => { const v = nearRiver(n.x, n.z); return v.d < 40 ? v.y + lerp(5.2, 2.5, smooth(12, 40, v.d)) : -1e9 })
{ const n = nodes.length, EA = [], EB = [], EL = [], town1 = Uint8Array.from(nodes, q => (q.fix !== null && (oldTown(q.x, q.z) > 0 || q.nb.length < 2) ? 1 : 0)), old = Uint8Array.from(nodes, q => (q.fix !== null && oldTown(q.x, q.z) > 0 ? 1 : 0)), fix = Float64Array.from(nodes, q => q.fix ?? NaN); nodes.forEach((q, i) => { for (const [b, L, m] of q.nb) if (b > i) { EA.push(i); EB.push(b); EL.push(L, L * m * .985) } }); const A = Int32Array.from(EA), B = Int32Array.from(EB), LL = Float64Array.from(EL), s = new Float64Array(n), w = new Float64Array(n), E = A.length
  // round off the profile: crests and dips get a radius, then the slopes are brought back under their limit
  for (let round = 0; round < 60; round++) {
    for (let it = 0; it < 8; it++) { s.fill(0); w.fill(0); for (let e = 0; e < E; e++) { const L = 1 / LL[e * 2]; s[A[e]] += Y[B[e]] * L; w[A[e]] += L; s[B[e]] += Y[A[e]] * L; w[B[e]] += L } for (let i = 0; i < n; i++) { if (town1[i]) { Y[i] = fix[i]; continue } if (nodes[i].nb.length < 2) continue; if (fix[i] === fix[i]) { if (round > 3) Y[i] += (lerp(s[i] / w[i], fix[i], .12) - Y[i]) * .3 } else Y[i] += (s[i] / w[i] - Y[i]) * .5 } }
    for (let it = 0; it < (round > 57 ? 1500 : 60); it++) { let bad = 0; for (let e = 0; e < E; e++) { const a = A[e], b = B[e], d = Y[b] - Y[a], lim = LL[e * 2 + 1]; if (d > lim || d < -lim) { bad++; const g = d > 0 ? (d - lim) / 2 : (d + lim) / 2; if (!old[a]) Y[a] += old[b] ? 2 * g : g; if (!old[b]) Y[b] -= old[a] ? 2 * g : g } } for (let i = 0; i < n; i++) if (Y[i] < low[i]) Y[i] = low[i]; if (!bad) break }
  }
}
const P3 = lines.map((l, i) => l.p.map((p, j) => [+p[0].toFixed(2), +Y[pt[i][j]].toFixed(3), +p[1].toFixed(2)]))
{ const worst = lines.map((l, i) => { let m = 0; for (let j = 1; j < l.p.length; j++) m = Math.max(m, Math.abs(Y[pt[i][j]] - Y[pt[i][j - 1]]) / (l.s[j] - l.s[j - 1])); return [l.r.name, l.r.kind, +(m * 100).toFixed(1)] }); log('steepest', worst.filter(w => w[2] > SLOPE[w[1]] * 100 + .6).map(w => w.join(' ')).join(' | ') || 'all within their limits') }
for (const [x, z, y] of FIX) { let best = 1e9, Q = 0; nodes.forEach((n, i) => { const d = H(n.x - x, n.z - z); if (d < best) { best = d; Q = Y[i] } }); if (Math.abs(Q - y) > 6 && best < 45) log('  height differs from the plan at', x, z, 'plan', y, 'got', Q.toFixed(1)) }

/* ---------- the ground between the roads ---------- */
const G = new Float32Array(N * N), lock = new Uint8Array(N * N), cor = new Float32Array(N * N), gi = v => Math.round((v + HALF) / STEP), xy = k => [(k % N) * STEP - HALF, Math.floor(k / N) * STEP - HALF]
for (let k = 0; k < N * N; k++) { const [x, z] = xy(k); G[k] = dist(x, z); if (oldTown(x, z) > .4) { lock[k] = 2; cor[k] = town(x, z) + .2 - G[k] } else if (Math.max(Math.abs(x), Math.abs(z)) >= HALF - 1) lock[k] = 1 }
{ const sum = new Map(); const put = (x, z, y, w = 1) => { const i = gi(x), j = gi(z); if (i < 0 || j < 0 || i >= N || j >= N) return; const k = j * N + i; if (lock[k] === 2) return; const o = sum.get(k) ?? [0, 0]; o[0] += y * w; o[1] += w; sum.set(k, o) }
  for (const v of river) for (const p of v.p) for (const e of [0, 1]) put(p[0] + e * 9, p[2] + e * 9, p[1] + 5.5, .5)
  lines.forEach((l, i) => P3[i].forEach(p => { if (nearRiver(p[0], p[2]).d > 26) put(p[0], p[2], p[1], 3) })); for (const [k, [s, w]] of sum) { lock[k] = 1; cor[k] = s / w - G[k] } }
for (const s of [16, 8, 4, 2, 1]) { // coarse to fine
  const at = []; for (let j = 0; j < N; j += s) for (let i = 0; i < N; i += s) at.push(j * N + i)
  if (s < 16) for (let j = 0; j < N; j += s) for (let i = 0; i < N; i += s) { const k = j * N + i; if (lock[k] || (i % (2 * s) === 0 && j % (2 * s) === 0)) continue; const i0 = i - (i % (2 * s)), j0 = j - (j % (2 * s)), i1 = Math.min(N - 1, i0 + 2 * s), j1 = Math.min(N - 1, j0 + 2 * s); cor[k] = (cor[j0 * N + i0] + cor[j0 * N + i1] + cor[j1 * N + i0] + cor[j1 * N + i1]) / 4 }
  // on a coarse net a point is fixed when anything near it is
  const hold = new Uint8Array(N * N); if (s > 1) { const sum = new Map(); for (let k = 0; k < N * N; k++) if (lock[k]) { const i = k % N, j = (k - i) / N, q = Math.min(N - 1, Math.round(j / s) * s) * N + Math.min(N - 1, Math.round(i / s) * s), o = sum.get(q) ?? [0, 0]; o[0] += cor[k]; o[1]++; sum.set(q, o) } for (const [q, [a, b]] of sum) { hold[q] = 1; if (!lock[q]) cor[q] = a / b } } else hold.set(lock)
  for (let it = 0; it < (s > 2 ? 500 : 160); it++) for (const k of at) { if (hold[k]) continue; const i = k % N, j = (k - i) / N; if (!i || !j || i === N - 1 || j === N - 1) continue; const a = cor[j * N + i - Math.min(s, i)], b = cor[j * N + Math.min(N - 1, i + s)], c = cor[(j - Math.min(s, j)) * N + i], d = cor[Math.min(N - 1, j + s) * N + i]; cor[k] += ((a + b + c + d) / 4 - cor[k]) * 1.75 }
}
for (let k = 0; k < N * N; k++) G[k] += cor[k]
// how far is it to the next road, for every point of the sheet
const away = new Float32Array(N * N).fill(1e9), farm = new Float32Array(N * N).fill(1e9); { const run = (A, seed) => { for (const p of seed) { const i = gi(p[0]), j = gi(p[2]); if (i >= 0 && j >= 0 && i < N && j < N) A[j * N + i] = 0 } const a = STEP, b = STEP * 1.4142; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (i) A[k] = Math.min(A[k], A[k - 1] + a); if (j) A[k] = Math.min(A[k], A[k - N] + a, i ? A[k - N - 1] + b : 1e9, i < N - 1 ? A[k - N + 1] + b : 1e9) } for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (i < N - 1) A[k] = Math.min(A[k], A[k + 1] + a); if (j < N - 1) A[k] = Math.min(A[k], A[k + N] + a, i ? A[k + N - 1] + b : 1e9, i < N - 1 ? A[k + N + 1] + b : 1e9) } }; run(away, P3.flat()); run(farm, P3.filter((_, i) => lines[i].r.kind !== 'path' && lines[i].r.name !== 'Jalur Caping').flat()) }
const riv = new Float32Array(N * N).fill(1e9); for (const v of river) for (const p of v.p) for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const a = gi(p[0]) + i, b = gi(p[2]) + j; if (a >= 0 && b >= 0 && a < N && b < N) { const [x, z] = [a * STEP - HALF, b * STEP - HALF]; riv[b * N + a] = Math.min(riv[b * N + a], H(x - p[0], z - p[2])) } }
// ridges and gullies away from the roads; one round hill with a kapok tree in the plain
const ridge = (x, z) => { let s = 0, a = 1, f = 1 / 900; for (let o = 0; o < 4; o++) { const c = Math.cos(o * 1.1 + .4), q = Math.sin(o * 1.1 + .4), n = 1 - Math.abs(noise((x * c + z * q) * f, (z * c - x * q) * f, 40 + o)); s += (n * n - .45) * a; a *= .5; f *= 2.05 } return s }
for (let k = 0; k < N * N; k++) { const [x, z] = xy(k), d = Math.min(away[k], riv[k] * 1.3), hi = smooth(60, 420, G[k]), T = oldTown(x, z), rim = smooth(5000, 4500, Math.max(Math.abs(x), Math.abs(z))); G[k] += (1 - T) * rim * (smooth(70, 650, d) * lerp(9, 78, hi) * ridge(x, z) + smooth(30, 160, d) * lerp(.8, 5, hi) * noise(x / 95, z / 95, 50)); const e = H(x - 2610, z - 1310); if (e < 95) G[k] = Math.max(G[k], lerp(-31, G[k], smooth(9, 92, e))) }
// one light smoothing where nothing is fixed
{ const o = G.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (lock[k] !== 2) G[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - N] + o[k + N]) / 8 } }
const grid = new Int16Array(N * N); for (let k = 0; k < N * N; k++) grid[k] = Math.round(clamp(G[k] / UNIT, -32000, 32000))

/* ---------- bridges, kerbs, round islands ---------- */
const rounds = [{ x: 1000, z: 560, r: 10, road: 9, name: 'Tugu Jempol' }, { x: 2700, z: 2400, r: 8, road: 8, name: 'Limo Dalan' }].map(m => { let b = 1e9, q = null; nodes.forEach((n, i) => { const d = H(n.x - m.x, n.z - m.z); if (d < b) { b = d; q = [n.x, n.z, Y[i]] } }); return { ...m, x: +q[0].toFixed(2), y: +q[2].toFixed(3), z: +q[1].toFixed(2) } })
const roads = lines.map((l, i) => { const [w0, walk0] = WIDE[l.r.kind], w = SPECIAL[l.r.name] ?? w0, p = P3[i], s = lengths(p, 2), dense = []; let on = -1
  p.forEach((q, j) => { const d = ['main', 'street'].includes(l.r.kind) && DENSE.some(b => q[0] > b[0] && q[0] < b[2] && q[2] > b[1] && q[2] < b[3]); if (d && on < 0) on = s[j]; if ((!d || j === p.length - 1) && on >= 0) { if (s[j] - on > 20) dense.push([+on.toFixed(1), +s[j].toFixed(1)]); on = -1 } })
  const mid = p[Math.floor(p.length / 2)]; return { id: l.id, name: l.r.name, ...(SPOKEN[l.r.name] ? { spoken: SPOKEN[l.r.name] } : {}), kind: l.r.kind, w, walk: walk0, district: districtOf(mid[0], mid[2]), p, ...(l.r.name === 'Jalan Jejer' ? { mid: 8 } : {}), ...(dense.length ? { dense } : {}) } })
const kn = knots.filter(k => k.at.length > 1).map(k => { const [i, j] = k.at[0], p = P3[i][j]; return { x: p[0], y: p[1], z: p[2], r: [...new Set(k.at.map(a => lines[a[0]].id))] } })
let land = new Land({ roads, rounds, river, knots: kn }, grid, new Uint8Array(UN * UN), town); const spans = []
roads.forEach((r, i) => { const R = land.roads[i], cut = []; for (let s = 0; s < R.len; s += 2) { let j = 0; while (j < r.p.length - 2 && R.s[j + 1] < s) j++; const t = (s - R.s[j]) / (R.s[j + 1] - R.s[j]), x = lerp(r.p[j][0], r.p[j + 1][0], t), z = lerp(r.p[j][2], r.p[j + 1][2], t); if (land.water(x, z).d < 0) cut.push(s) } if (!cut.length) return
  // from the water outwards until the bank is almost as high as the road
  const y = s => { let j = 0; while (j < r.p.length - 2 && R.s[j + 1] < s) j++; const t = clamp((s - R.s[j]) / (R.s[j + 1] - R.s[j])), x = lerp(r.p[j][0], r.p[j + 1][0], t), z = lerp(r.p[j][2], r.p[j + 1][2], t), v = land.water(x, z), bank = v.y + .15 + (v.d - 1.5) * lerp(.95, .34, smooth(3, 26, v.d)); return [lerp(r.p[j][1], r.p[j + 1][1], t) - bank, x, z] }
  const groups = [[cut[0]]]; for (let q = 1; q < cut.length; q++) (cut[q] - cut[q - 1] > 40 ? groups[groups.push([]) - 1] : groups[groups.length - 1]).push(cut[q]); r.bridge = groups.map(g => { let a = g[0], b = g[g.length - 1]; while (a > 0 && y(a)[0] > .9 && g[0] - a < 34) a -= 1; while (b < R.len && y(b)[0] > .9 && b - g[g.length - 1] < 34) b += 1; a = Math.max(0, a); b = Math.min(R.len, b); const m = y((a + b) / 2); spans.push(`${r.name} ${(b - a).toFixed(0)} m, ${m[0].toFixed(1)} m high at (${m[1] | 0}, ${m[2] | 0})`); return [+a.toFixed(1), +b.toFixed(1)] }) })
log('bridges', spans.length, spans.join(' | '))
land = new Land({ roads, rounds, river, knots: kn }, grid, new Uint8Array(UN * UN), town)

/* ---------- what the land is used for ---------- */
const U = Object.fromEntries(USES.map((u, i) => [u, i])), guna = new Uint8Array(UN * UN), count = {}, pick = (A, x, z) => { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return lerp(lerp(A[j * N + i], A[j * N + i + 1], a), lerp(A[(j + 1) * N + i], A[(j + 1) * N + i + 1], a), b) }
/** Built-up depth beside a road, by district: here the plots will stand. */
const DEPTH = { 'Alun-Alun': 95, Bantaran: 70, 'Balai Kota': 90, 'Pasar Wetan': 95, Jejer: 85, Kedelai: 65, 'Gerbang Ngisor': 75, 'Sawah Jembar': 26, 'Wetan Kali': 42, Kenikir: 42, Nduwur: 42, 'Pucuk Adem': 34, 'Jembar Kidul': 42, Sukoresik: 38, Sumuk: 45, 'Tanjakan Mantol': 0, Sledren: 34, Puhan: 26, Alas: 0 }
const homes = new Float32Array(N * N).fill(1e9); { const seed = []; roads.forEach((r, i) => { if (['farm', 'path'].includes(r.kind) || ['Trabasan', 'Jalan Punggung', 'Jalan Mantol'].includes(r.name)) return; r.p.forEach(p => seed.push(p)) }); for (const p of seed) { const i = gi(p[0]), j = gi(p[2]); if (i >= 0 && j >= 0 && i < N && j < N) homes[j * N + i] = 0 } const A = homes, a = STEP, b = STEP * 1.4142; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (i) A[k] = Math.min(A[k], A[k - 1] + a); if (j) A[k] = Math.min(A[k], A[k - N] + a, i ? A[k - N - 1] + b : 1e9, i < N - 1 ? A[k - N + 1] + b : 1e9) } for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (i < N - 1) A[k] = Math.min(A[k], A[k + 1] + a); if (j < N - 1) A[k] = Math.min(A[k], A[k + N] + a, i ? A[k + N - 1] + b : 1e9, i < N - 1 ? A[k + N + 1] + b : 1e9) } }
for (let j = 0; j < UN; j++) for (let i = 0; i < UN; i++) {
  const x = (i + .5) * USTEP - HALF, z = (j + .5) * USTEP - HALF, y = pick(G, x, z), e = 14, sl = H(pick(G, x + e, z) - pick(G, x - e, z), pick(G, x, z + e) - pick(G, x, z - e)) / (2 * e), rd = pick(farm, x, z), hm = pick(homes, x, z), rv = pick(riv, x, z), D = districtOf(x, z), n = noise(x / 210, z / 210, 60) + .4 * noise(x / 70, z / 70, 61), B = 96, X = x + noise(x * .011, z * .011, 7) * 16, Z = z + noise(x * .011, z * .011, 8) * 16, q = hash(Math.floor(X / B), Math.floor(Z / B), 62); let u
  const reach = (D === 'Alas' ? 90 : 235) + 70 * n, dep = DEPTH[D] * (1 + .35 * n)
  if (rv < 17 + 7 * n) u = rv < 12 || n > 0 ? 'tepi-sungai' : 'bambu'
  else if (hm < dep && sl < .34 && D !== 'Alas') u = 'permukiman'
  else if (rd > reach || sl > .42 || y > 395) u = y > 60 || sl > .3 ? (noise(x / 420, z / 420, 63) > -.15 && y > 40 ? 'pinus' : 'hutan') : rd > reach + 60 ? 'hutan' : 'bambu'
  else if (y < -24) u = sl > .2 ? 'bambu' : q < .72 ? 'sawah' : q < .86 ? 'jagung' : 'kebun-sayur' // the warm plain in the south-east
  else if (y < 62) u = sl > .3 ? 'bambu' : q < .3 ? 'sawah' : q < .55 ? 'jagung' : q < .82 ? 'kebun-sayur' : 'kebun-apel'
  else if (D === 'Kenikir') u = q < .34 ? 'kebun-bunga' : q < .68 ? 'kebun-sayur' : q < .9 ? 'kebun-apel' : 'jagung'
  else if (y < 205) u = q < .42 ? 'kebun-apel' : q < .8 ? 'kebun-sayur' : q < .9 ? 'jagung' : 'pinus'
  else u = D === 'Puhan' ? (q < .6 ? 'padang' : 'kebun-sayur') : q < .72 ? 'kebun-sayur' : q < .9 ? 'teh' : 'pinus'
  // the old estate road runs through the tea, the look-out and the dairy hamlet lie in grass
  if (u !== 'permukiman' && u !== 'tepi-sungai' && u !== 'pinus' && x > 180 && x < 900 && z < -2700 && z > -3560) u = 'teh'; if (H(x + 2760, z + 1155) < 120 && u !== 'permukiman') u = 'padang'; if (H(x - 2610, z - 1310) < 92) u = 'padang'; if (H(x + 3100, z - 3200) < 190) u = 'batu'
  if (oldTown(x, z) > .5) { const b = BLOCKS.find(e => inPoly(e.p, x, z)); u = b?.use === 'kebun' ? 'kebun-apel' : b?.use === 'sawah' ? 'sawah' : z > 160 ? 'kebun-apel' : 'permukiman' } guna[j * UN + i] = U[u]; count[u] = (count[u] ?? 0) + 1
}
log('use in km2', Object.entries(count).map(([k, v]) => `${k} ${(v * 25 / 1e6).toFixed(2)}`).join(', '))

writeFileSync(join(OUT, 'jalan.json'), JSON.stringify({ roads, rounds, river: river.map(v => ({ ...v, p: v.p.map(p => [+p[0].toFixed(2), +p[1].toFixed(2), +p[2].toFixed(2)]) })), knots: kn }))
const deltas = new Int16Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; deltas[k] = grid[k] - (i ? grid[k - 1] : j ? grid[k - N] : 0) } // differences pack much smaller
writeFileSync(join(OUT, 'tanah.bin'), gzipSync(Buffer.from(deltas.buffer), { level: 9 })); writeFileSync(join(OUT, 'guna.bin'), gzipSync(Buffer.from(guna.buffer), { level: 9 }))
log('done in', ((Date.now() - T0) / 1000).toFixed(1), 's')
// the distant colours, one dot per five metres; gambar.py packs them
{ const { dot, fall, verge } = await import('../../src/region/paint.ts'); land.use = guna; const sl = fall(land), o = { c: [0, 0, 0], pat: 0, a: 0, use: 'hutan' }, P = Buffer.alloc(UN * UN * 3); let k = 0; for (let j = 0; j < UN; j++) for (let i = 0; i < UN; i++) { const x = (i + .5) * USTEP - HALF, z = (j + .5) * USTEP - HALF; dot(land, sl, x, z, false, o); if (land.road(x, z).d < 6) verge(land, x, z, o); for (let q = 0; q < 3; q++) P[k++] = clamp(Math.round(o.c[q]), 0, 255) } writeFileSync(process.env.WARNA ?? join(OUT, 'warna.raw'), P); log('colours painted', ((Date.now() - T0) / 1000).toFixed(1), 's') }
