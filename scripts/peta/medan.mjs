/* The neighbourhoods of wilayah.mjs as fields: medan(no) gives f(x, z) = metres to the border of that neighbourhood, positive inside, and lain(x, z) = metres to the ground of any other one.
 * A street beside it belongs to it up to its far side, so along a street the border is the street itself. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { ROOT } from './dunia.mjs'
export const WIL = JSON.parse(readFileSync(join(ROOT, 'docs/peta-besar/wilayah.json'), 'utf8')), PETAK = gunzipSync(readFileSync(join(ROOT, 'docs/peta-besar/wilayah.bin')))
const { S, X0, Z0, NX, NZ } = WIL, INF = 1e12
export const punyaSiapa = (x, z) => { const i = Math.floor((x - X0) / S), j = Math.floor((z - Z0) / S); return i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : PETAK[j * NX + i] }
/** Squared distance to the nearest cell with v = 0, in cells (Felzenszwalb). */
function edt(f, w, h) { const n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), one = (get, set, m) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < m; q++) g[q] = get(q); for (let q = 1; q < m; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r) } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; const r = v[k]; set(q, (q - r) * (q - r) + g[r]) } }
  for (let i = 0; i < w; i++) one(q => f[q * w + i], (q, e) => (f[q * w + i] = e), h); for (let j = 0; j < h; j++) one(q => f[j * w + q], (q, e) => (f[j * w + q] = e), w); return f }
export function medan(D, no) {
  const zn = WIL.zona.find(q => q.no === no), M = 20, i0 = Math.floor((zn.b[0] - X0) / S) - M, j0 = Math.floor((zn.b[1] - Z0) / S) - M, w = Math.ceil((zn.b[2] - X0) / S) + M - i0, h = Math.ceil((zn.b[3] - Z0) / S) + M - j0, inn = new Uint8Array(w * h), oth = new Uint8Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = i + i0, b = j + j0, v = a < 0 || b < 0 || a >= NX || b >= NZ ? 0 : PETAK[b * NX + a]; if (v === no) inn[j * w + i] = 1; else if (v) oth[j * w + i] = 1 }
  // the streets round it: walk on from its cells over road land, up to 16 m
  let st = []; for (let k = 0; k < w * h; k++) if (inn[k]) st.push(k); const jalan = new Map(), isRoad = k => { let v = jalan.get(k); if (v === undefined) { const x = X0 + (i0 + (k % w) + .5) * S, z = Z0 + (j0 + Math.floor(k / w) + .5) * S; jalan.set(k, (v = D.road(x, z).d < .9 || D.old(x, z) < 0)) } return v }
  for (let n = 0; n < 7; n++) { const nx = []; for (const k of st) for (const m of [k - 1, k + 1, k - w, k + w]) if (m >= 0 && m < w * h && !inn[m] && !oth[m] && isRoad(m)) { inn[m] = 1; nx.push(m) } st = nx }
  const f = new Float64Array(w * h), g = new Float64Array(w * h), o = new Float64Array(w * h), q = new Float64Array(w * h); for (let k = 0; k < w * h; k++) { f[k] = inn[k] ? INF : 0; g[k] = inn[k] ? 0 : INF; o[k] = oth[k] ? 0 : INF; q[k] = oth[k] ? INF : 0 } edt(f, w, h); edt(g, w, h); edt(o, w, h); edt(q, w, h)
  let F = new Float32Array(w * h), O = new Float32Array(w * h); for (let k = 0; k < w * h; k++) { F[k] = Math.max(-60, Math.min(90, (inn[k] ? Math.sqrt(f[k]) - .5 : .5 - Math.sqrt(g[k])) * S)); O[k] = Math.max(-60, Math.min(90, (oth[k] ? .5 - Math.sqrt(q[k]) : Math.sqrt(o[k]) - .5) * S)) }
  // steps of the cells smoothed away, the same on both sides of a border
  const halus = A => { for (let n = 0; n < 2; n++) { const B = A.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; B[k] = (4 * A[k] + 2 * (A[k - 1] + A[k + 1] + A[k - w] + A[k + w]) + A[k - w - 1] + A[k - w + 1] + A[k + w - 1] + A[k + w + 1]) / 16 } A = B } return A }; F = halus(F); O = halus(O)
  const baca = (A, luar) => (x, z) => { const u = (x - X0) / S - i0 - .5, v = (z - Z0) / S - j0 - .5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return luar; const a = u - i, b = v - j, k = j * w + i; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + w] * (1 - a) + A[k + w + 1] * a) * b }
  return { f: baca(F, -40), lain: baca(O, 60), b: zn.b }
}
