/* The real heights, brought to the places of our map. No three.js, no page: tanah.mjs, lahan.mjs and the checks use it.
 *   nyata(x, z)   real metres above the sea at a real place (metres from the real square), roofs and trees averaged out
 *   balik(x, z)   which real place lies at this place of the game: lipatan.json read backwards; beyond its edge it goes on without a fold
 *   dasar(x, z)   height of the land in the game before anybody built a road
 * A height is made smaller by as much as its distance from the square was made smaller. So every mountain stands exactly as high above the horizon as in the real town when you look from the square,
 * and roads that were shortened climb about as steeply as the real ones. Data: open height tiles in data/raw (terrarium, zoom 13 around the town, zoom 11 all around). */
import { existsSync, readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { clamp, lerp, smooth } from '../../../src/region/line.ts'
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const LAT = -7.8712, LON = 112.5258, KX = 111320 * Math.cos(LAT * Math.PI / 180), KZ = 110574, H = Math.hypot
export const dariBujur = (lon, lat) => [(lon - LON) * KX, -(lat - LAT) * KZ]

/* ---------- the tiles ---------- */
const png = f => {
  const b = readFileSync(f), id = []; let o = 8, W = 0, HH = 0, B = 3; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), q = b.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { W = q.readUInt32BE(0); HH = q.readUInt32BE(4); B = q[9] === 6 ? 4 : 3 } if (t === 'IDAT') id.push(q); o += 12 + n }
  const r = inflateSync(Buffer.concat(id)), S = W * B, out = new Uint8Array(S * HH); for (let y = 0; y < HH; y++) { const f = r[y * (S + 1)]; for (let x = 0; x < S; x++) { const v = r[y * (S + 1) + 1 + x], a = x >= B ? out[y * S + x - B] : 0, u = y ? out[(y - 1) * S + x] : 0, c = x >= B && y ? out[(y - 1) * S + x - B] : 0; let p = 0; if (f === 1) p = a; else if (f === 2) p = u; else if (f === 3) p = (a + u) >> 1; else if (f === 4) { const e = a + u - c, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? u : c } out[y * S + x] = (v + p) & 255 } }
  const h = new Float32Array(W * HH); for (let i = 0; i < h.length; i++) h[i] = out[i * B] * 256 + out[i * B + 1] + out[i * B + 2] / 256 - 32768; return h
}
const T = new Map(), tile = (z, x, y) => { const k = `${z}_${x}_${y}`; if (!T.has(k)) { const f = join(ROOT, `data/raw/dem_${k}.png`); T.set(k, existsSync(f) ? png(f) : null) } return T.get(k) }, px = (z, i, j) => { const t = tile(z, i >> 8, j >> 8); return t ? t[(j & 255) * 256 + (i & 255)] : NaN }
const elev = (z, x, s) => { const lat = LAT - s / KZ, lon = LON + x / KX, n = 2 ** z * 256, fx = (lon + 180) / 360 * n - .5, fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n - .5, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j; return (px(z, i, j) * (1 - u) + px(z, i + 1, j) * u) * (1 - v) + (px(z, i, j + 1) * (1 - u) + px(z, i + 1, j + 1) * u) * v }
/** A sheet of heights with even steps, softened a few times: roofs and tree tops go, ridges and valleys stay. */
const lembar = (z, x0, z0, x1, z1, s, soft) => { const w = Math.round((x1 - x0) / s) + 1, h = Math.round((z1 - z0) / s) + 1; let g = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[j * w + i] = elev(z, x0 + i * s, z0 + j * s); for (let k = 0; k < soft; k++) { const o = g.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const q = j * w + i; g[q] = (o[q] * 4 + (o[q - 1] + o[q + 1] + o[q - w] + o[q + w]) * 2 + o[q - w - 1] + o[q - w + 1] + o[q + w - 1] + o[q + w + 1]) / 16 } } return { x0, z0, x1, z1, s, w, h, g } }
const baca = (L, x, z) => { const u = clamp((x - L.x0) / L.s, 0, L.w - 1.001), v = clamp((z - L.z0) / L.s, 0, L.h - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * L.w + i, g = L.g; return lerp(lerp(g[k], g[k + 1], a), lerp(g[k + L.w], g[k + L.w + 1], a), b) }
const DEKAT = lembar(13, -7600, -8000, 6760, 6280, 24, 4), JAUH = lembar(11, -21900, -30000, 21900, 21900, 75, 1)
export const nyata = (x, z) => { const e = Math.min(x - DEKAT.x0, DEKAT.x1 - x, z - DEKAT.z0, DEKAT.z1 - z); return e <= 0 ? baca(JAUH, x, z) : e >= 400 ? baca(DEKAT, x, z) : lerp(baca(JAUH, x, z), baca(DEKAT, x, z), smooth(0, 400, e)) }
export const REF = nyata(0, 0)

/* ---------- lipatan.json backwards ---------- */
const F = JSON.parse(readFileSync(join(ROOT, 'docs/peta-besar/lipatan.json'), 'utf8'))
/** Real place -> place in the game. */
export const lipat = (x, z) => { const u = clamp((x - F.x0) / F.G, 0, F.nx - 1.0001), v = clamp((z - F.z0) / F.G, 0, F.nz - 1.0001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * F.nx + i, f = A => lerp(lerp(A[k], A[k + 1], a), lerp(A[k + F.nx], A[k + F.nx + 1], a), b); return [f(F.x), f(F.z)] }
/** North of the last road the net of pairs runs back over itself: from here on it is not used. */
const UTARA = -15000
const jala = (half, s) => { const n = Math.round((2 * half) / s) + 1, U = new Float32Array(n * n).fill(NaN), V = new Float32Array(n * n).fill(NaN), tri = (a, b, c) => { const [x0, z0] = a.g, dx1 = b.g[0] - x0, dz1 = b.g[1] - z0, dx2 = c.g[0] - x0, dz2 = c.g[1] - z0, D = dx1 * dz2 - dx2 * dz1; if (Math.abs(D) < 1e-6) return; const i0 = Math.max(0, Math.ceil((Math.min(a.g[0], b.g[0], c.g[0]) + half) / s)), i1 = Math.min(n - 1, Math.floor((Math.max(a.g[0], b.g[0], c.g[0]) + half) / s)), j0 = Math.max(0, Math.ceil((Math.min(a.g[1], b.g[1], c.g[1]) + half) / s)), j1 = Math.min(n - 1, Math.floor((Math.max(a.g[1], b.g[1], c.g[1]) + half) / s)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = i * s - half - x0, pz = j * s - half - z0, p = (px * dz2 - pz * dx2) / D, q = (pz * dx1 - px * dz1) / D; if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue; const k = j * n + i; U[k] = a.r[0] + (b.r[0] - a.r[0]) * p + (c.r[0] - a.r[0]) * q; V[k] = a.r[1] + (b.r[1] - a.r[1]) * p + (c.r[1] - a.r[1]) * q } }
  const at = (i, j) => ({ g: [F.x[j * F.nx + i], F.z[j * F.nx + i]], r: [F.x0 + i * F.G, F.z0 + j * F.G] }); for (let j = Math.ceil((UTARA - F.z0) / F.G); j < F.nz - 1; j++) for (let i = 0; i < F.nx - 1; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); tri(a, b, c); tri(a, c, d) } return { half, s, n, U, V } }
/** Beyond the pairs: the real country goes on softly to these places at the outer edge. */
const TEPI = 10200, LUAR = jala(TEPI, 100), KE_UTARA = [[-10200, -29000], [-5400, -18500], [-4213, -14000], [-3150, -7500], [-1980, -3900], [-1170, -2100], [0, 0], [10200, 17500]], v0 = z => { let i = 0; while (i < KE_UTARA.length - 2 && z > KE_UTARA[i + 1][0]) i++; const [a, b] = KE_UTARA[i], [c, d] = KE_UTARA[i + 1]; return lerp(b, d, (z - a) / (c - a)) }; {
  const { n, U, V } = LUAR, fix = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) if (U[k] === U[k]) fix[k] = 1; else { const x = (k % n) * 100 - TEPI, z = Math.floor(k / n) * 100 - TEPI, q = Math.abs(x), t = smooth(-1500, -4200, z); U[k] = Math.sign(x) * lerp(1.67 * q, q < 2120 ? 4.1 * q : 8700 + (q - 2120) * 1.65, t); V[k] = v0(z); if (Math.max(Math.abs(x), Math.abs(z)) >= TEPI - 1) fix[k] = 1 }
  for (let it = 0; it < 900; it++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (fix[k]) continue; U[k] += ((U[k - 1] + U[k + 1] + U[k - n] + U[k + n]) / 4 - U[k]) * 1.8; V[k] += ((V[k - 1] + V[k + 1] + V[k - n] + V[k + n]) / 4 - V[k]) * 1.8 }
}
const bil = (L, A, x, z) => { const u = clamp((x + L.half) / L.s, 0, L.n - 1.001), v = clamp((z + L.half) / L.s, 0, L.n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * L.n + i; return lerp(lerp(A[k], A[k + 1], a), lerp(A[k + L.n], A[k + L.n + 1], a), b) }
const DALAM = jala(5100, 25); {
  const { n, U, V } = DALAM, fix = new Uint8Array(n * n), todo = []; for (let k = 0; k < n * n; k++) { if (U[k] === U[k]) { fix[k] = 1; continue } const i = k % n, j = (k - i) / n; U[k] = bil(LUAR, LUAR.U, i * 25 - 5100, j * 25 - 5100); V[k] = bil(LUAR, LUAR.V, i * 25 - 5100, j * 25 - 5100); if (i && j && i < n - 1 && j < n - 1) todo.push(k) }
  for (let it = 0; it < 300; it++) for (const k of todo) { U[k] += ((U[k - 1] + U[k + 1] + U[k - n] + U[k + n]) / 4 - U[k]) * 1.7; V[k] += ((V[k - 1] + V[k + 1] + V[k - n] + V[k + n]) / 4 - V[k]) * 1.7 }
}
export const balik = (x, z) => { const L = Math.max(Math.abs(x), Math.abs(z)) < 5080 ? DALAM : LUAR; return [bil(L, L.U, x, z), bil(L, L.V, x, z)] }
/** How much smaller heights are here: distance to the square in the game by the real distance. */
export const kecil = (x, z, X, Z) => (H(x, z) + 90) / (H(X, Z) + 150)
export const dasar = (x, z) => { const [X, Z] = balik(x, z); return (nyata(X, Z) - REF) * kecil(x, z, X, Z) }
export const PUNCAK = { Panderman: [112.4965, -7.9037, 2045], Butak: [112.4517, -7.9225, 2868], Arjuno: [112.5895, -7.7646, 3339], Welirang: [112.5802, -7.7325, 3156], Banyak: [112.4968, -7.8565, 1340] }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0, lo = 1e9; for (let z = -9900; z <= 9900; z += 150) for (let x = -9900; x <= 9900; x += 150) { const a = balik(x, z), b = balik(x + 100, z), c = balik(x, z + 100), J = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 1e4; if (J <= .05) bad++; lo = Math.min(lo, J) } console.log('square', REF.toFixed(0), 'm above the sea; folded places', bad, 'smallest area', lo.toFixed(2)); let e = 0; for (let z = -14000; z < 6500; z += 700) for (let x = -5000; x < 7000; x += 700) { const g = lipat(x, z), q = balik(...g); e = Math.max(e, H(q[0] - x, q[1] - z)) } console.log('there and back differs at most', e.toFixed(0), 'm')
  for (const [n, [lon, lat, h]] of Object.entries(PUNCAK)) { const [X, Z] = dariBujur(lon, lat); let b = [1e9]; for (let z = -9900; z <= 9900; z += 50) for (let x = -9900; x <= 9900; x += 50) { const q = balik(x, z), d = H(q[0] - X, q[1] - Z); if (d < b[0]) b = [d, x, z] } console.log(n.padEnd(10), 'real', X | 0, Z | 0, h, 'data', nyata(X, Z) | 0, '-> game', b[1], b[2], 'height', dasar(b[1], b[2]) | 0, 'angle real', (Math.atan2(h - REF, H(X, Z)) * 57.3).toFixed(1), 'ours', (Math.atan2(dasar(b[1], b[2]), H(b[1], b[2])) * 57.3).toFixed(1), 'compass real', ((Math.atan2(X, -Z) * 57.3 + 360) % 360) | 0, 'ours', ((Math.atan2(b[1], -b[2]) * 57.3 + 360) % 360) | 0) }
}
