// What the ground is used for, one letter per five metres. The mapped fields, orchards and forests of the real country come first (data/asli, OpenStreetMap, ODbL), read through the fold backwards; where nobody mapped anything, the crops the district is known for.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { clamp, hash, inPoly, lerp, noise, smooth } from '../../../src/region/line.ts'
import { HALF, STEP, N, USES, USTEP, UN, oldTown } from '../../../src/region/land.ts'
import { ROOT, balik, dariBujur } from './bumi.mjs'
const H = Math.hypot
/* ---------- the real country, one dot per twenty metres ---------- */
const X0 = -9000, Z0 = -17600, G = 20, NX = 900, NZ = 1300, KIND = { orchard: 1, farmland: 2, farmyard: 2, wood: 3, forest: 3, scrub: 4, residential: 5, commercial: 5, cemetery: 6, recreation_ground: 7, grass: 8, meadow: 8, greenery: 8 }, ORDER = [3, 4, 8, 2, 1, 5, 7, 6]
const asli = () => { const seen = new Set(), all = [], dirs = [join(ROOT, 'data/asli'), join(ROOT, 'data/asli/utara')]; for (const d of dirs) for (const f of readdirSync(d)) if (f.endsWith('.json')) for (const e of JSON.parse(readFileSync(join(d, f), 'utf8')).elements) { if (e.type !== 'way' || !e.geometry || seen.has(e.id)) continue; const k = KIND[e.tags?.landuse] ?? KIND[e.tags?.natural]; if (!k) continue; seen.add(e.id); all.push([k, e.geometry.map(p => dariBujur(p.lon, p.lat))]) }
  const M = new Uint8Array(NX * NZ); all.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])); for (const [k, q] of all) { const xs = q.map(p => p[0]), i0 = Math.max(0, Math.floor((Math.min(...xs) - X0) / G)), i1 = Math.min(NX - 1, Math.ceil((Math.max(...xs) - X0) / G)), zs = q.map(p => p[1]), j0 = Math.max(0, Math.floor((Math.min(...zs) - Z0) / G)), j1 = Math.min(NZ - 1, Math.ceil((Math.max(...zs) - Z0) / G)); for (let j = j0; j <= j1; j++) { const z = Z0 + (j + .5) * G, cut = []; for (let a = 0, b = q.length - 1; a < q.length; b = a++) if (q[a][1] > z !== q[b][1] > z) cut.push(q[a][0] + ((z - q[a][1]) / (q[b][1] - q[a][1])) * (q[b][0] - q[a][0])); cut.sort((a, b) => a - b); for (let c = 0; c + 1 < cut.length; c += 2) for (let i = Math.max(i0, Math.ceil((cut[c] - X0) / G - .5)); i <= i1 && X0 + (i + .5) * G < cut[c + 1]; i++) M[j * NX + i] = k } } return M }
/* ---------- what each district grows: [sawah, jagung, kebun-sayur, kebun-apel, kebun-bunga, bawang] ---------- */
const MIX = { 'Jungkat Lor': [2, 1, 3, 1, 2, 0], Penginepan: [1, 2, 4, 3, 0, 0], 'Songgo Rejeki': [4, 2, 3, 1, 0, 0], Sumuk: [2, 2, 4, 1, 0, 0], 'Tanjakan Mantol': [0, 3, 3, 0, 0, 0], 'Banyu Merto': [0, 3, 5, 1, 0, 0], 'Temu Mas': [3, 2, 2, 0, 0, 0], 'Temu Mas Wetan': [6, 2, 2, 0, 0, 0], 'Sumber Kabar': [0, 1, 8, 1, 1, 0], 'Sido Kembang': [1, 0, 1, 0, 8, 0], 'Gunung Sore': [0, 0, 2, 1, 7, 0], 'Oro-Oro Jembar': [3, 3, 3, 1, 0, 0], 'Jembar Kulon': [1, 2, 3, 5, 0, 0], Mbejo: [5, 3, 2, 0, 0, 0], 'Mojok Rejo': [6, 2, 2, 0, 0, 0], Dhelikan: [8, 1, 1, 0, 0, 0], 'Dadar Rejo': [7, 2, 1, 0, 0, 0], 'Terong Rejo': [2, 1, 1, 0, 0, 7], 'Ijo Rejo': [6, 3, 1, 0, 0, 0], Mlengkung: [2, 4, 3, 0, 0, 0], 'Pandan Wangi': [2, 2, 5, 1, 1, 1], 'Purna Tugas': [3, 5, 2, 0, 0, 0], 'Bumi Adem': [2, 2, 3, 3, 1, 0], 'Bulu Tangkis': [0, 2, 4, 4, 0, 0], 'Nuwun Sewu Ngisor': [0, 1, 3, 4, 2, 0], 'Nuwun Sewu': [0, 0, 2, 7, 1, 0], 'Sumber Wangi': [0, 1, 3, 5, 1, 0], Kungkum: [0, 0, 2, 8, 0, 0], 'Njaluk Tulung': [0, 0, 3, 7, 0, 0], Nunggu: [0, 0, 8, 2, 0, 0], 'Tikungan Apel': [0, 0, 3, 7, 0, 0], 'Sumber Berantas': [0, 0, 10, 0, 0, 0], 'Banyu Umeb': [0, 0, 4, 0, 0, 0], Prau: [0, 2, 3, 1, 0, 0], 'Bukit Ngalamun': [0, 2, 3, 1, 0, 0] }, CROP = ['sawah', 'jagung', 'kebun-sayur', 'kebun-apel', 'kebun-bunga', 'bawang'], REST = [2, 2, 3, 1, 0, 0]
/** Field landmarks bring their own crop. */
const OWN = { 'apel-tumpuk': 'kebun-apel', 'petik-wis': 'kebun-apel', 'apel-terakhir': 'kebun-apel', 'mawar-sewu': 'kebun-bunga', 'kembang-sakdalan': 'kebun-bunga', 'gapura-mawar': 'kebun-bunga', 'omah-krisan': 'kebun-bunga', 'kembang-biru': 'kebun-bunga', 'sayur-miring': 'kebun-sayur', 'juragan-kol': 'kebun-sayur', 'ladang-lanjaran': 'kebun-sayur', 'ladang-sawi': 'kebun-sayur', stroberi: 'kebun-sayur', 'kebun-gelombang': 'kebun-sayur', brambang: 'bawang', 'gumuk-endhog': 'bawang', 'sawah-melati': 'sawah', 'sawah-pendem': 'sawah', 'sawah-wukir': 'sawah', 'jagung-nanjak': 'jagung', 'jagung-gantung': 'jagung', 'plataran-cemara': 'pinus', 'taman-hutan': 'pinus', 'alas-mantol': 'hutan', 'bukit-ngalamun': 'padang', 'sapi-ngelamun': 'padang', 'watu-ngadeg': 'batu', 'lapangan-dadaprejo': 'lapangan', 'stadion-embun': 'lapangan' }

/** Distance to the nearest of the points, over the sheet of heights. */
const spread = seeds => { const A = new Float32Array(N * N).fill(1e9), a = STEP, b = STEP * 1.4142; for (const [x, z, o] of seeds) { const i = Math.round((x + HALF) / STEP), j = Math.round((z + HALF) / STEP); if (i >= 0 && j >= 0 && i < N && j < N) A[j * N + i] = Math.min(A[j * N + i], o) } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (i) A[k] = Math.min(A[k], A[k - 1] + a); if (j) A[k] = Math.min(A[k], A[k - N] + a, i ? A[k - N - 1] + b : 1e9, i < N - 1 ? A[k - N + 1] + b : 1e9) } for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (i < N - 1) A[k] = Math.min(A[k], A[k + 1] + a); if (j < N - 1) A[k] = Math.min(A[k], A[k + N] + a, i ? A[k + N - 1] + b : 1e9, i < N - 1 ? A[k + N + 1] + b : 1e9) } return A }
/** Room for the houses beside a road, metres from its middle: kampung lanes a row on either side, streets a deep plot. */
const DEPTH = r => r.kampung || /^k\d/.test(r.id) ? 30 : r.utama ? 46 : r.kind === 'street' ? 38 : r.kind === 'lane' ? 24 : 0
/** Roads without houses along them, whatever is mapped there. */
const EMPTY = { payung: [0, .93], cangar: [.12, .62], 'lingkar-kidul': [.1, .85], pujon: [0, .6], sumberbrantas: [.55, 1], tikungan: [0, 1] }
export function lahan({ land, plan, away }) {
  const M = asli(), U = Object.fromEntries(USES.map((u, i) => [u, i])), guna = new Uint8Array(UN * UN), count = {}, read = (A, x, z) => { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i; return lerp(lerp(A[k], A[k + 1], a), lerp(A[k + N], A[k + N + 1], a), b) }
  const DMAX = 46, seeds = [], wet = []; land.roads.forEach(r => { const d = DEPTH(plan.roads.find(q => q.id === r.id)); if (!d) return; const e = EMPTY[r.id]; r.p.forEach((p, i) => { const t = r.s[i] / r.len; if (e && t > e[0] && t < e[1]) return; seeds.push([p[0], p[2], DMAX - d]) }) }); const homes = spread(seeds)
  for (const v of land.river) for (const p of v.p) wet.push([p[0], p[2], 0]); const river = spread(wet)
  const D = plan.districts.map(d => ({ ...d, m: MIX[d.name] ?? REST })), areas = plan.landmarks.filter(l => OWN[l.id]).map(l => ({ x: l.x, z: l.z, s: Math.sin(l.a), c: Math.cos(l.a), w: l.w / 2, d: l.d / 2, u: OWN[l.id] }))
  for (let j = 0; j < UN; j++) for (let i = 0; i < UN; i++) {
    const x = (i + .5) * USTEP - HALF, z = (j + .5) * USTEP - HALF, k = j * UN + i, e = 14, y = land.base(x, z), sl = H(land.base(x + e, z) - land.base(x - e, z), land.base(x, z + e) - land.base(x, z - e)) / (2 * e), n = noise(x / 210, z / 210, 60) + .4 * noise(x / 70, z / 70, 61); let u = ''
    if (oldTown(x, z) > .5) { guna[k] = U.permukiman; count.permukiman = (count.permukiman ?? 0) + 1; continue }
    // the real use, a little frayed at the edges
    const [X, Z] = balik(x + noise(x / 40, z / 40, 64) * 9, z + noise(x / 40, z / 40, 65) * 9), a = Math.floor((X - X0) / G), b = Math.floor((Z - Z0) / G), m = a >= 0 && b >= 0 && a < NX && b < NZ ? M[b * NX + a] : 3
    const hm = read(homes, x, z) - DMAX, rv = read(river, x, z), B = 74, wx = x + noise(x * .011, z * .011, 7) * 16, wz = z + noise(x * .011, z * .011, 8) * 16, q = hash(Math.floor(wx / B), Math.floor(wz / B), 62)
    if (rv < 15 + 6 * n) u = rv < 11 || n > 0 ? 'tepi-sungai' : 'bambu'
    else if (hm < 0 && sl < .42) u = 'permukiman'
    else { for (const l of areas) { const dx = x - l.x, dz = z - l.z; if (Math.abs(dx * l.c - dz * l.s) < l.w && Math.abs(dx * l.s + dz * l.c) < l.d) { u = l.u; break } } }
    if (!u) {
      const wild = sl > .5 || (m === 3 && away(x, z) > 22) || (m !== 1 && m !== 2 && away(x, z) > 240 + 90 * n)
      if (wild) u = y > 60 && noise(x / 420, z / 420, 63) > -.1 ? 'pinus' : 'hutan'
      else if (m === 5 && sl < .42) u = 'permukiman'; else if (m === 6) u = 'halaman'; else if (m === 7) u = 'lapangan'; else if (m === 8) u = 'padang'
      else if (sl > .4) u = 'bambu'
      else if (m === 1) u = 'kebun-apel'
      else if (m === 4 && q < .45) u = sl > .2 ? 'bambu' : 'padang'
      else { let best = null, bd = 1e9; for (const d of D) { const f = H(x - d.x, z - d.z) + noise(x / 160, z / 160, 66) * 60; if (f < bd) { bd = f; best = d } } const mix = best.m.map((v, c) => v * (CROP[c] === 'sawah' ? 1 - smooth(.13, .26, sl) : CROP[c] === 'bawang' ? 1 - smooth(.2, .34, sl) : 1)), sum = mix.reduce((p, v) => p + v, 0) || 1; let t = q * sum, c = 0; while (c < 5 && (t -= mix[c]) > 0) c++; u = mix[c] ? CROP[c] : 'kebun-sayur' }
    }
    guna[k] = U[u]; count[u] = (count[u] ?? 0) + 1
  }
  return { guna, count }
}
