// Makes the land of the big map out of docs/peta-besar/peta.json (the real streets, condensed): node scripts/peta/tanah.mjs [output folder]      about half a minute
// Writes jalan.json (roads with heights), tanah.bin (heights), guna.bin (use of the ground), nama.json (districts and places), terrain.json (the mountains around) and warna.raw, which warna.py packs.
// Heights are the real ones, read through lipatan.json backwards (asli/bumi.mjs). The use of the ground is the real one as far as anybody has mapped it (asli/lahan.mjs).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { smoothLine, clamp, lerp, smooth, noise, lengths } from '../../src/region/line.ts'
import { Land, HALF, STEP, N, UNIT, USES, USTEP, UN, oldTown } from '../../src/region/land.ts'
import { height as town, ROADS } from '../../src/layout.ts'
import { ROOT, REF, dasar, nyata } from './asli/bumi.mjs'
import { lahan } from './asli/lahan.mjs'
import { nama } from './asli/nama_peta.mjs'
const OUT = process.argv[2] ?? join(ROOT, 'public/peta'); mkdirSync(OUT, { recursive: true })
const plan = JSON.parse(readFileSync(join(ROOT, 'docs/peta-besar/peta.json'), 'utf8')), H = Math.hypot, T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1).padStart(5), ...a), r2 = v => Math.round(v * 100) / 100

/* ---------- what each road is ---------- */
/** Steepest slope. The real roads stay below it nearly everywhere; the real serpentines and the road to the pass may do more (docs/peta-besar/ELEVASI.md). */
const SLOPE = { main: .1, street: .13, hill: .18, lane: .15, farm: .16, path: .52 }, STEEP = { payung: .12, cangar: .13, sumberbrantas: .13, 'lingkar-kidul': .12, 'gani-atas': .11, 'lingkar-kulon': .15, punggung: .15, kungkuk: .15 }
/** Streets of the town and of the big villages with a kerb and a pavement: from and to, as a part of the road. */
const TROTOAR = { sudirman: [0, 1], brantas: [0, 1], 'agus-salim': [0, 1], 'agus-salim-ngisor': [0, 1], diponegoro: [0, 1], 'imam-bonjol': [0, 1], 'pattimura-atas': [0, 1], pattimura: [0, 1], 'dewi-sartika': [0, 1], 'sultan-agung': [0, 1], 'jempol-kulon': [0, 1], 'jempol-lor': [0, 1], suropati: [0, .75], hasanudin: [0, 1], 'gani-bawah': [0, 1], trunojoyo: [0, .35], kembang: [0, .3], 'oro-oro-ombo': [0, .42] }
/** What people call a road, where that differs from the sign. */
const SPOKEN = { soekarno: 'Tanjakan Dele', payung: 'Jurang Mantol', 'lingkar-kidul': 'Jalan Anyar', kembang: 'Kembang Sakdalan', tulungrejo: 'Munggah Nduwur' }

/** Bridges with a face of their own: the narrow one on ropes, and the steel ones. */
const LOOK = { 'kali-karet': 'goyang', alternatif: 'rangka', sumberbrantas: 'rangka', pandanrejo: 'rangka' }

/* ---------- the lines ---------- */
const key = p => p[0] + '|' + p[1], oldEnd = new Set(ROADS.flatMap(r => [key(r.pts[0]), key(r.pts[r.pts.length - 1])])); for (const k of plan.kotaLama) oldEnd.add(k.x + '|' + k.z)
const use = new Map(); for (const r of plan.roads) for (const k of new Set(r.pts.map(key))) use.set(k, (use.get(k) ?? 0) + 1)
const lines = plan.roads.map(r => {
  const q = [], a = []; r.pts.forEach((p, i) => { const l = q[q.length - 1]; if (l && H(p[0] - l[0], p[1] - l[1]) < .6) { if ((use.get(key(p)) > 1 || i === r.pts.length - 1) && !(use.get(key(l)) > 1)) { q.pop(); a.pop() } else return } q.push(p); a.push(r.titikAsli[i]) })
  const G = r.utama ? 6 : 8, p = smoothLine(q, G), at = [0]; for (let i = 1; i < q.length; i++) at.push(at[i - 1] + Math.max(1, Math.round(H(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) / G)))
  const real = []; for (let i = 0; i < q.length - 1; i++) for (let k = at[i]; k < at[i + 1]; k++) { const t = (k - at[i]) / (at[i + 1] - at[i]); real.push([lerp(a[i][0], a[i + 1][0], t), lerp(a[i][1], a[i + 1][1], t)]) } real.push(a[a.length - 1])
  const pin = new Map(); q.forEach((e, i) => { if (use.get(key(e)) > 1 || i === 0 || i === q.length - 1) pin.set(at[i], key(e)) }); return { r, id: r.id, p, real, pin, s: lengths(p) }
}).filter(l => l.p.length > 1 && l.s[l.s.length - 1] > 3)
log('roads', lines.length, 'km', (lines.reduce((s, l) => s + l.s[l.s.length - 1], 0) / 1000).toFixed(1), 'heights from', REF.toFixed(0), 'm above the sea')

/* ---------- heights of the roads ---------- */
const nodes = [], node = new Map(), pt = lines.map(l => l.p.map((p, j) => { const k = l.pin.get(j); let n = k !== undefined ? node.get(k) : undefined; if (n === undefined) { n = nodes.length; const T = oldTown(p[0], p[1]); nodes.push({ x: p[0], z: p[1], fix: T >= 1 || (k !== undefined && oldEnd.has(k)) ? town(p[0], p[1]) + .12 : null, deg: 0 }); if (k !== undefined) node.set(k, n) } return n }))
const EA = [], EB = [], EL = [], EM = [], EG = []; lines.forEach((l, i) => { const m = STEEP[l.id] ?? SLOPE[l.r.kind], e = l.real.map(q => nyata(q[0], q[1])); for (let j = 1; j < l.p.length; j++) { const L = Math.max(.5, l.s[j] - l.s[j - 1]), R = H(l.real[j][0] - l.real[j - 1][0], l.real[j][1] - l.real[j - 1][1]); EA.push(pt[i][j - 1]); EB.push(pt[i][j]); EL.push(L); EM.push(L * m * .98); /* the slope of the real street at this very place */ EG.push(R > 1 ? clamp(((e[j] - e[j - 1]) * L) / R, -L * m, L * m) : 0); nodes[pt[i][j]].deg++; nodes[pt[i][j - 1]].deg++ } })
// a side street begins almost level; the ground round a roundabout is flat; and where two roads lie side by side without meeting, they lie at the same height
{ let e = 0, flat = 0, tie = 0; lines.forEach((l, i) => { const near = []; for (const [j] of l.pin) if (nodes[pt[i][j]].deg > 2 && (!l.r.utama || !j || j === l.p.length - 1)) near.push(l.s[j]); for (let j = 1; j < l.p.length; j++, e++) { const m = (l.s[j] + l.s[j - 1]) / 2, p = l.p[j]; if (near.some(s => Math.abs(s - m) < 11)) { EM[e] = Math.min(EM[e], EL[e] * .08); EG[e] = clamp(EG[e], -EM[e], EM[e]) } for (const r of plan.bundaran) if (H(p[0] - r.x, p[1] - r.z) < r.r + r.road + 6) { EM[e] = EL[e] * .012; EG[e] = 0; flat++ } } })
  const cell = new Map(), ck = (x, z) => Math.floor(x / 9) * 8192 + Math.floor(z / 9), all = []; lines.forEach((l, i) => l.p.forEach((p, j) => all.push([i, j, p, pt[i][j]]))); for (const q of all) { const k = ck(q[2][0], q[2][1]), c = cell.get(k); c ? c.push(q) : cell.set(k, [q]) }
  const seen = new Set(); for (const q of all) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cell.get(ck(q[2][0] + a * 9, q[2][1] + b * 9)) ?? []) { if (o[3] <= q[3]) continue; const d = H(o[2][0] - q[2][0], o[2][1] - q[2][1]); if (d > (lines[q[0]].r.w + lines[o[0]].r.w) / 2 + 2.6 || (o[0] === q[0] && Math.abs(lines[o[0]].s[o[1]] - lines[o[0]].s[q[1]]) < 24)) continue; const k = q[3] * 1e6 + o[3]; if (seen.has(k)) continue; seen.add(k); if (o[0] !== q[0] && d > 4 && [...lines[q[0]].pin].some(([j, v]) => Math.abs(lines[q[0]].s[j] - lines[q[0]].s[q[1]]) < 16 && [...lines[o[0]].pin.values()].includes(v))) continue /* beside the junction they share they part by themselves */; EA.push(q[3]); EB.push(o[3]); EL.push(Math.max(1.5, d)); EM.push(.16); EG.push(0); tie++ }
  log('levelled round a roundabout', flat, 'pieces; tied side by side', tie, 'pairs') }
const E = EA.length, n = nodes.length, base = Float64Array.from(nodes, q => dasar(q.x, q.z)), FIX = Uint8Array.from(nodes, q => (q.fix !== null ? 1 : 0))
/** Every road climbs and falls like the real one; where a circle of roads does not close, the difference is shared out. Over a kilometre or so the heights follow the country. `low`: not below this. */
function solve(low) {
  const Y = Float64Array.from(nodes, (q, i) => q.fix ?? base[i]), dg = new Float64Array(n), rhs = new Float64Array(n); for (let e = 0; e < E; e++) { const a = EA[e], b = EB[e], w = 1 / EL[e], k = EL[e] / 2 / (650 * 650); dg[a] += w + k; dg[b] += w + k; rhs[a] += k * base[a] - EG[e] * w; rhs[b] += k * base[b] + EG[e] * w }
  const mul = (v, o) => { for (let i = 0; i < n; i++) o[i] = FIX[i] ? v[i] : dg[i] * v[i]; for (let e = 0; e < E; e++) { const a = EA[e], b = EB[e], w = 1 / EL[e]; if (!FIX[a]) o[a] -= w * v[b]; if (!FIX[b]) o[b] -= w * v[a] } }
  { // conjugate gradients; the fixed heights go to the other side first
    const x = Y, A = new Float64Array(n), r = new Float64Array(n), z = new Float64Array(n), d = new Float64Array(n); mul(x, A); let rz = 0; for (let i = 0; i < n; i++) { if (FIX[i]) continue; r[i] = rhs[i] - A[i]; z[i] = r[i] / dg[i]; d[i] = z[i]; rz += r[i] * z[i] } let it = 0; for (; it < 9000 && rz > 1e-8; it++) { mul(d, A); let q = 0; for (let i = 0; i < n; i++) if (!FIX[i]) q += d[i] * A[i]; const al = rz / q; let nz = 0; for (let i = 0; i < n; i++) { if (FIX[i]) continue; x[i] += al * d[i]; r[i] -= al * A[i]; z[i] = r[i] / dg[i]; nz += r[i] * z[i] } const be = nz / rz; rz = nz; for (let i = 0; i < n; i++) if (!FIX[i]) d[i] = z[i] + be * d[i] } log('heights solved in', it, 'steps') }
  // crests and dips get a radius, then the slopes are brought back under their limit; what is lost of the real shape is taken back a little every time
  const want = Y.slice(), s = new Float64Array(n), w = new Float64Array(n), R = 26; for (let i = 0; i < n; i++) if (want[i] < low[i]) want[i] = low[i]
  for (let round = 0; round < R; round++) {
    for (let it = 0; it < 4; it++) { s.fill(0); w.fill(0); for (let e = 0; e < E; e++) { const k = 1 / EL[e]; s[EA[e]] += Y[EB[e]] * k; w[EA[e]] += k; s[EB[e]] += Y[EA[e]] * k; w[EB[e]] += k } for (let i = 0; i < n; i++) if (!FIX[i] && w[i]) Y[i] += (lerp(s[i] / w[i], want[i], nodes[i].deg < 2 ? 1 : .12) - Y[i]) * .5 }
    let bad = 0; for (let it = 0; it < (round === R - 1 ? 4000 : 80); it++) { bad = 0; for (let e = 0; e < E; e++) { const a = EA[e], b = EB[e], d = Y[b] - Y[a], m = EM[e]; if (d > m || d < -m) { const g = (d > 0 ? d - m : d + m) / 2; if (Math.abs(g) > .002) bad++; if (!FIX[a]) Y[a] += FIX[b] ? 2 * g : g; if (!FIX[b]) Y[b] -= FIX[a] ? 2 * g : g } } for (let i = 0; i < n; i++) if (Y[i] < low[i] && !FIX[i]) Y[i] = low[i]; if (!bad) break } if (round === R - 1 && bad) log('  slopes still over their limit:', bad)
  }
  return Y
}

/* ---------- the ground between the roads ---------- */
const xy = k => [(k % N) * STEP - HALF, Math.floor(k / N) * STEP - HALF], D = new Float32Array(N * N), O = new Float32Array(N * N); for (let k = 0; k < N * N; k++) { const [x, z] = xy(k); D[k] = dasar(x, z); O[k] = oldTown(x, z) }
/** The country with the roads in it: the difference between a road and the land under it spreads out softly to its neighbours. */
function sheet(Y) {
  const G = new Float32Array(N * N), lock = new Uint8Array(N * N), cor = new Float32Array(N * N), sum = new Float32Array(N * N), wt = new Float32Array(N * N)
  for (let k = 0; k < N * N; k++) { const i = k % N, j = (k - i) / N; if (O[k] > .4) { const [x, z] = xy(k); lock[k] = 2; cor[k] = town(x, z) + .2 - D[k] } else if (!i || !j || i === N - 1 || j === N - 1) lock[k] = 1 }
  lines.forEach((l, i) => { const big = l.r.utama ? 3 : 1; l.p.forEach((p, j) => { const u = Math.round((p[0] + HALF) / STEP), v = Math.round((p[1] + HALF) / STEP), k = v * N + u; if (u < 1 || v < 1 || u > N - 2 || v > N - 2 || lock[k] === 2) return; sum[k] += (Y[pt[i][j]] - dasar(p[0], p[1])) * big; wt[k] += big }) }); for (let k = 0; k < N * N; k++) if (wt[k]) { lock[k] = 1; cor[k] = sum[k] / wt[k] }
  for (const s of [16, 8, 4, 2, 1]) { // coarse to fine
    if (s < 16) for (let j = 0; j < N; j += s) for (let i = 0; i < N; i += s) { const k = j * N + i; if (lock[k] || (i % (2 * s) === 0 && j % (2 * s) === 0)) continue; const i0 = i - (i % (2 * s)), j0 = j - (j % (2 * s)), i1 = Math.min(N - 1, i0 + 2 * s), j1 = Math.min(N - 1, j0 + 2 * s); cor[k] = (cor[j0 * N + i0] + cor[j0 * N + i1] + cor[j1 * N + i0] + cor[j1 * N + i1]) / 4 }
    const hold = new Uint8Array(N * N), at = []; if (s > 1) { const a = new Float32Array(N * N), b = new Float32Array(N * N); for (let k = 0; k < N * N; k++) if (lock[k]) { const i = k % N, j = (k - i) / N, q = Math.min(N - 1, Math.round(j / s) * s) * N + Math.min(N - 1, Math.round(i / s) * s); a[q] += cor[k]; b[q]++ } for (let q = 0; q < N * N; q++) if (b[q]) { hold[q] = 1; if (!lock[q]) cor[q] = a[q] / b[q] } } else hold.set(lock)
    for (let j = s; j < N - 1; j += s) for (let i = s; i < N - 1; i += s) if (!hold[j * N + i]) at.push(j * N + i)
    /* far from every road the country is as it is: the difference dies away there */ const die = 1 / (1 + (s * STEP / 420) ** 2)
    for (let it = 0; it < (s > 2 ? 400 : 120); it++) for (const k of at) { const S = s * N; cor[k] += (((cor[k - s] + cor[k + s] + cor[Math.max(k % N, k - S)] + cor[k + S < N * N ? k + S : k]) / 4) * die - cor[k]) * 1.7 }
  }
  for (let k = 0; k < N * N; k++) G[k] = D[k] + cor[k]; return G
}
const read = (A, x, z) => { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i; return lerp(lerp(A[k], A[k + 1], a), lerp(A[k + N], A[k + N + 1], a), b) }

/* ---------- rivers: they lie in their real valleys and fall all the way ---------- */
const none = new Float64Array(n).fill(-1e9), first = sheet(solve(none)); log('first land')
const river = plan.sungai.map(v => { const q = v.p.filter((e, i) => !i || H(e[0] - v.p[i - 1][0], e[1] - v.p[i - 1][1]) > 3), p = smoothLine(q, 8), big = v.name === 'Kali Berantas', deep = big ? 4.2 : 1.7, half = v.w[1] / 2 + 3, g = p.map((e, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = H(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; let y = 1e9; for (const o of [-1, 0, 1]) y = Math.min(y, read(first, e[0] + nx * half * o, e[1] + nz * half * o)); return y - deep }); return { name: v.name, big, w: v.w, p, g, s: lengths(p) } }).filter(v => v.p.length > 3)
for (const v of river) if (v.g.slice(0, 6).reduce((a, b) => a + b, 0) < v.g.slice(-6).reduce((a, b) => a + b, 0)) { v.p.reverse(); v.g.reverse(); v.s = lengths(v.p) }
river.sort((a, b) => (b.big ? 1 : 0) - (a.big ? 1 : 0)); const done = [], wet = (x, z) => { let d = 1e9, y = 0; for (const v of done) for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i]; if (Math.abs(a[0] - x) > 60 || Math.abs(a[1] - z) > 60) continue; const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), e = H(x - a[0] - dx * t, z - a[1] - dz * t) - lerp(v.w[0], v.w[1], v.s[i] / v.s[v.s.length - 1]) / 2; if (e < d) { d = e; y = lerp(v.y[i - 1], v.y[i], t) } } return { d, y } }
for (const v of river) {
  let low = 1e9; v.y = v.g.map(g => (low = Math.min(low - .015, g))); const L = v.s[v.s.length - 1], e = v.p[v.p.length - 1], m = wet(e[0], e[1]) // it ends in a larger one: the last stretch goes down to it like steps
  if (m.d < 22) { for (let i = v.p.length - 1; i >= 0; i--) v.y[i] = Math.min(v.y[i], m.y + .05 + (L - v.s[i]) * .16); for (let i = 0; i < v.p.length; i++) v.y[i] = Math.max(v.y[i], m.y + .02) } done.push(v)
}
const RS = river.flatMap(v => v.p.slice(1).map((b, i) => [v.p[i], b, v.y[i], v.y[i + 1], lerp(v.w[0], v.w[1], v.s[i] / v.s[v.s.length - 1]) / 2, v.big])), RC = new Map(), rk = (x, z) => Math.floor(x / 60) * 4096 + Math.floor(z / 60); for (const q of RS) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = rk(q[0][0] + a * 60, q[0][1] + b * 60), l = RC.get(k); l ? l.push(q) : RC.set(k, [q]) }
const nearRiver = (x, z) => { let o = null, d = 1e9, y = 0; for (const q of RC.get(rk(x, z)) ?? []) { const [a, b] = q, dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), e = H(x - a[0] - dx * t, z - a[1] - dz * t) - q[4]; if (e < d) { d = e; o = q; y = lerp(q[2], q[3], t) } } return { d, y, big: o?.[5] ?? false } }
// a road stays clear of the water and crosses it with room below the deck
const Y = solve(Float64Array.from(nodes, q => { const v = nearRiver(q.x, q.z); return v.big ? (v.d < 34 ? v.y + lerp(5, 2.4, smooth(6, 34, v.d)) : -1e9) : v.d < 14 ? v.y + lerp(2.1, 1.2, smooth(2, 14, v.d)) : -1e9 })), P3 = lines.map((l, i) => l.p.map((p, j) => (l.pin.has(j) ? [r2(p[0]), +Y[pt[i][j]].toFixed(2), r2(p[1])] : [+p[0].toFixed(1), +Y[pt[i][j]].toFixed(2), +p[1].toFixed(1)])))
{ const worst = lines.map((l, i) => { let m = 0, at = 0; for (let j = 1; j < l.p.length; j++) { const g = Math.abs(P3[i][j][1] - P3[i][j - 1][1]) / Math.max(.5, l.s[j] - l.s[j - 1]); if (g > m) { m = g; at = j } } return [l.id, l.r.kind, +(m * 100).toFixed(1), P3[i][at].map(Math.round).join(',')] }); log('steepest', worst.filter(w => w[2] > (STEEP[w[0]] ?? SLOPE[w[1]]) * 100 + .6).map(w => w.join(' ')).join(' | ') || 'all within their limits') }
const G = sheet(Y); log('second land')

/* ---------- small unevenness where nobody built, then the sheet ---------- */
const away = new Float32Array(N * N).fill(1e9); { for (const l of P3) for (const p of l) { const i = Math.round((p[0] + HALF) / STEP), j = Math.round((p[2] + HALF) / STEP); if (i >= 0 && j >= 0 && i < N && j < N) away[j * N + i] = 0 } const a = STEP, b = STEP * 1.4142, A = away; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (i) A[k] = Math.min(A[k], A[k - 1] + a); if (j) A[k] = Math.min(A[k], A[k - N] + a, i ? A[k - N - 1] + b : 1e9, i < N - 1 ? A[k - N + 1] + b : 1e9) } for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (i < N - 1) A[k] = Math.min(A[k], A[k + 1] + a); if (j < N - 1) A[k] = Math.min(A[k], A[k + N] + a, i ? A[k + N - 1] + b : 1e9, i < N - 1 ? A[k + N + 1] + b : 1e9) } }
// where the fold squeezes a mountain, its flank would stand up like a wall: earth slides down until nothing is steeper than about 47 degrees. Beside the roads nothing moves
{ const lim = STEP * 1.02, hold = new Uint8Array(N * N); for (let k = 0; k < N * N; k++) if (away[k] < 19 || O[k] > 0) hold[k] = 1; for (const v of river) for (const p of v.p) { const i = Math.round((p[0] + HALF) / STEP), j = Math.round((p[1] + HALF) / STEP); if (i >= 0 && j >= 0 && i < N && j < N) hold[j * N + i] = 1 }
  let moved = 0; for (let it = 0; it < 260; it++) { moved = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; for (const q of [i < N - 1 ? k + 1 : -1, j < N - 1 ? k + N : -1]) { if (q < 0) continue; const d = G[k] - G[q], e = Math.abs(d) - lim; if (e <= .05 || (hold[k] && hold[q])) continue; const m = Math.sign(d) * e * (hold[k] || hold[q] ? .8 : .45); if (!hold[k]) G[k] -= m; if (!hold[q]) G[q] += m; moved++ } } if (!moved) break } log('steep flanks still moving', moved) }
for (let k = 0; k < N * N; k++) { const [x, z] = xy(k), d = away[k]; if (d < 40 || O[k] > 0) continue; const hi = smooth(120, 520, G[k]); G[k] += smooth(40, 220, d) * (lerp(.5, 5, hi) * noise(x / 95, z / 95, 50) + lerp(0, 9, hi) * noise(x / 260, z / 260, 51)) }
const grid = new Int16Array(N * N); for (let k = 0; k < N * N; k++) grid[k] = Math.round(clamp(G[k] / UNIT, -32000, 32000))

/* ---------- strips in the middle, pavements, one way, islands, bridges ---------- */
const rounds = plan.bundaran.map(m => { let b = 1e9, y = 0; nodes.forEach((q, i) => { const d = H(q.x - m.x, q.z - m.z); if (d < b) { b = d; y = Y[i] } }); return { x: m.x, y: +y.toFixed(3), z: m.z, r: m.r, road: m.road, name: m.name } })
const lens = new Map(lines.map(l => [l.id, l.s[l.s.length - 1]])), sOf = (l, k) => { for (const [j, q] of l.pin) if (q === k) return l.s[j]; return -1 }, meet = new Map(); lines.forEach(l => { for (const k of new Set(l.pin.values())) { const m = meet.get(k); m ? m.push(l) : meet.set(k, [l]) } })
const roads = lines.map((l, i) => {
  const r = l.r, L = lens.get(l.id), f = L / Math.max(1, r.panjang), wide = r.id === 'sultan-agung' /* its 24 metres are both carriageways and the garden */, mids = (r.tengah ?? []).map(([a, b, m]) => [r2(a * f), r2(Math.min(L, b * f)), m]), w = wide ? r.w - mids[0][2] : r.id === 'lingkar-kidul' ? 8 : r.w, o = { id: r.id, name: r.name, ...(SPOKEN[r.id] ? { spoken: SPOKEN[r.id] } : {}), kind: r.kind, w, walk: r.walk, district: r.kawasan, ...(r.arah === 'satu' ? { oneway: true } : {}), ...(LOOK[r.id] ? { look: LOOK[r.id] } : {}), p: P3[i] }
  if (TROTOAR[r.id]) o.dense = [TROTOAR[r.id].map(t => r2(t * L))]; if (r.kampung) o.kampung = r.kampung
  if (mids.length) { // gaps in the strip: at big streets, at the ends, and somewhere to turn round every two hundred metres
    const at = []; for (const [k, m] of meet) if (m.includes(l) && m.length > 1) at.push([sOf(l, k), Math.max(...m.filter(q => q !== l).map(q => (q.r.utama ? 9 : q.r.w)))]); at.sort((a, b) => a[0] - b[0]); const open = []; let last = -1e9; for (const [s, k] of at) { if (!mids.some(m => s > m[0] - 5 && s < m[1] + 5)) continue; if (k >= 6.5 || s - last > 170) { open.push(r2(s)); last = s } } o.mids = mids; o.open = open }
  return o
})
const kn = [...meet].filter(([, m]) => m.length > 1).map(([k, m]) => { const l = m[0], j = [...l.pin].find(e => e[1] === k)[0], p = P3[lines.indexOf(l)][j]; return { x: p[0], y: p[1], z: p[2], r: m.map(q => q.id) } })
const rivers = river.map(v => ({ name: v.name, w: v.w, p: v.p.map((p, i) => [r2(p[0]), r2(v.y[i]), r2(p[1])]) })), islands = plan.pulau.map(m => ({ /* build.ts puts its old rough thumb on an island called 'Tugu Jempol'; here the monument is a landmark with a plot of its own */ name: 'Pulau ' + m.name.replace(/^Tugu /, ''), x: m.x, z: m.z, p: m.rumput })), signs = plan.rambu.map(s => ({ k: 'masuk', x: s.x, z: s.z, a: s.muka, r: s.jalanId })), turns = plan.belok.map(b => ({ x: b.di[0], z: b.di[1], from: b.dari, to: b.boleh }))
const data = { roads, rounds, islands, signs, turns, river: rivers, knots: kn }, empty = new Uint8Array(UN * UN); let land = new Land(data, grid, empty, town); const spans = [], long = []
roads.forEach((r, i) => { const R = land.roads[i], cut = []; let j0 = 0; const P = s => { while (j0 > 0 && R.s[j0] > s) j0--; while (j0 < r.p.length - 2 && R.s[j0 + 1] < s) j0++; const t = clamp((s - R.s[j0]) / (R.s[j0 + 1] - R.s[j0] || 1)); return [0, 1, 2].map(c => lerp(r.p[j0][c], r.p[j0 + 1][c], t)) }; for (let s = 0; s < R.len; s += 1.5) { const p = P(s); if (oldTown(p[0], p[2]) < 1 && land.water(p[0], p[2]).d < 0) cut.push(s) } if (!cut.length) return
  // from the water outwards until the bank is almost as high as the road
  const y = s => { const p = P(s), v = land.water(p[0], p[2]), bank = v.y + .15 + (v.d - 1.5) * lerp(.95, .34, smooth(3, 26, v.d)); return [p[1] - bank, p[0], p[2]] }, g = [[cut[0], cut[0]]]; for (const c of cut) c - g[g.length - 1][1] > 26 ? g.push([c, c]) : (g[g.length - 1][1] = c)
  r.bridge = g.map(([a0, b0]) => { let a = a0, b = b0; while (a > 0 && y(a)[0] > .9 && a0 - a < 30) a--; while (b < R.len && y(b)[0] > .9 && b - b0 < 30) b++; a = Math.max(0, a - 1); b = Math.min(R.len, b + 1); const m = y((a + b) / 2); spans.push(r.id); if (b - a > 46) long.push(`${r.id} ${(b - a) | 0} m at (${m[1] | 0}, ${m[2] | 0})`); return [+a.toFixed(1), +b.toFixed(1)] }) })
log('bridges', spans.length, 'very long ones:', long.join(' | ') || 'none'); land = new Land(data, grid, empty, town)

/* ---------- what the land is used for ---------- */
const { guna, count } = lahan({ land, plan, away: (x, z) => read(away, x, z) }); log('use in km2', Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v * USTEP * USTEP / 1e6).toFixed(2)}`).join(', ')); void USES

/* ---------- the files ---------- */
writeFileSync(join(OUT, 'jalan.json'), JSON.stringify(data)); writeFileSync(join(OUT, 'nama.json'), JSON.stringify(nama(plan)))
const deltas = new Int16Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; deltas[k] = grid[k] - (i ? grid[k - 1] : j ? grid[k - N] : 0) } // differences pack much smaller
writeFileSync(join(OUT, 'tanah.bin'), gzipSync(Buffer.from(deltas.buffer), { level: 9 })); writeFileSync(join(OUT, 'guna.bin'), gzipSync(Buffer.from(guna.buffer), { level: 9 }))
{ const t = JSON.parse(readFileSync(join(ROOT, 'public/terrain.json'), 'utf8')), F = t.far; F.h = F.radii.flatMap(r => Array.from({ length: F.an }, (_, i) => { const a = (i / F.an) * Math.PI * 2; return +dasar(Math.cos(a) * r, Math.sin(a) * r).toFixed(1) })); writeFileSync(join(OUT, 'terrain.json'), JSON.stringify(t)) }
// the distant colours, one dot per five metres
{ const { dot, fall, verge } = await import('../../src/region/paint.ts'); land.use = guna; const sl = fall(land), o = { c: [0, 0, 0], pat: 0, a: 0, use: 'hutan' }, P = Buffer.alloc(UN * UN * 3); let k = 0; for (let j = 0; j < UN; j++) for (let i = 0; i < UN; i++) { const x = (i + .5) * USTEP - HALF, z = (j + .5) * USTEP - HALF; dot(land, sl, x, z, false, o); if (land.road(x, z).d < 6) verge(land, x, z, o); for (let q = 0; q < 3; q++) P[k++] = clamp(Math.round(o.c[q]), 0, 255) } writeFileSync(process.env.WARNA ?? join(OUT, 'warna.raw'), P); log('colours painted') }
