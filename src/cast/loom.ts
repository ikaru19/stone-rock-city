import { Rng } from '../util'
import { Brush, Cloth, Sheet } from './brush'
import { GLOW, J, Mould, SHEET, Skin, pack } from './mould'
import { mixed } from './mix'
import { CAST, Kind, noOf } from './kinds'
import type { Extra, Paints, Recipe } from './types'

/* ------------------------------------------------------------------ *
 *  THE LOOM: makes one person out of its recipe: skin, painted sheet  *
 *  and the cheap version for far away. Plain numbers in, plain        *
 *  numbers out, so it runs in a worker as well as on the page.        *
 * ------------------------------------------------------------------ */
export type Made = { skin: Skin; far: Skin; /** place of the eyelids in the rest pose */ lid: [number, number, number]; image: ImageBitmap; px: number; /** milliseconds */ shape: number; paint: number }
/** Variant + BARE = the same person without the hat, and with hair that lies flat: for under a helmet. */
export const BARE = 100
const FLAT = new Set(['cepak', 'sisir', 'klimis', 'belah', 'botak', 'gondrong', 'hijab', 'bergo', 'kuncir', 'panjang', 'bob', 'kepang', 'gundul'])
export const paintsOf = (kind: Kind, v: number): Paints => { const q = mixed(CAST[kind], noOf(kind), v % BARE); if (v >= BARE && !FLAT.has(q.mane)) q.mane = q.mane.endsWith('Jilbab') || q.mane === 'kerudung' ? 'hijab' : q.female ? 'kuncir' : 'cepak'; return q }
/** Helper bones of one person. */
export const extraOf = (c: Recipe, q: Paints): Extra => (typeof c.extra === 'function' ? c.extra(q) : c.extra ?? [])
/** Folds are modelled once for everybody who wears the same clothes. Only the last few are kept. */
const FOLDS = new Map<string, Cloth>()
function folds(kind: Kind, q: Paints, k: number) {
  const c = CAST[kind], id = `${kind}|${c.drape?.(q) ?? ''}|${k}`; let cl = FOLDS.get(id); if (cl) FOLDS.delete(id); else { cl = new Cloth(new Rng(noOf(kind) * 3 + 8), k); c.folds(cl, q) }
  FOLDS.set(id, cl); if (FOLDS.size > 6) FOLDS.delete(FOLDS.keys().next().value!); return cl
}
export function make(kind: Kind, v: number, px: number): Made {
  const c = CAST[kind], no = noOf(kind), q = paintsOf(kind, v), t0 = performance.now(), m = new Mould(); m.lidBone = 21 + extraOf(c, q).length; c.shape(m, q, q.fat); const skin = m.done(), t1 = performance.now()
  const k = px / SHEET, cv: Sheet = new OffscreenCanvas(px, px), b = new Brush(cv, new Rng(v * 17 + no * 5 + 2), k); b.c.fillStyle = '#777'; b.c.fillRect(0, 0, SHEET, SHEET); c.paint(b, q, folds(kind, q, k))
  const far = coarse(skin, cv); return { skin, far, lid: [m.lid.x, m.lid.y, m.lid.z], image: cv.transferToImageBitmap(), px, shape: t1 - t0, paint: performance.now() - t1 }
}
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 })
/**
 * The same person for more than 40 m, where 4 cm are less than one pixel: corners that lie close together become one, and the
 * painting becomes one colour for each corner. No texture. Outline, colours and shading stay, so the change does not show.
 */
export function coarse(s: Skin, sheet: Sheet, cell = .08): Skin {
  const n = s.pos.length / 3, S = 64, small = new OffscreenCanvas(S, S), x = small.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(sheet, 0, 0, S, S); const px = x.getImageData(0, 0, S, S).data
  const keys = new Map<string, number>(), of = new Int32Array(n), P: number[] = [], W: number[][] = [], C: number[] = [], N: number[] = [], A: number[] = [], M: number[] = []
  for (let i = 0; i < n; i++) {
    let big = 0; for (let e = 1; e < 4; e++) if (s.sw[i * 4 + e] > s.sw[i * 4 + big]) big = e; const bone = s.si[i * 4 + big], X = s.pos[i * 3], Y = s.pos[i * 3 + 1], Z = s.pos[i * 3 + 2]
    // left and right never melt together, nor do limbs and trunk; along an arm or a leg little happens, round it a corner more matters
    const limb = bone >= J.ShL && bone <= J.HaL || bone === J.FiL ? 1 : bone >= J.ShR && bone <= J.HaR || bone === J.FiR ? 2 : bone >= J.HpL && bone <= J.AnL || bone === J.ToL ? 3 : bone >= J.HpR && bone <= J.AnR || bone === J.ToR ? 4 : bone > J.FiR ? bone : 0, foot = limb > 2 && limb < 5 && Y < .12
    const g = bone === J.Head ? cell * .7 : foot ? cell * .9 : limb && limb < 5 ? cell * .62 : cell, gy = limb && limb < 5 && !foot ? cell * 1.6 : g, key = `${limb}|${Math.round(X / g)}|${Math.round(Y / gy)}|${Math.round(Z / g)}`
    let c = keys.get(key); if (c === undefined) { keys.set(key, (c = M.length)); P.push(0, 0, 0); C.push(0, 0, 0); N.push(0, 0, 0); A.push(0); M.push(0); W.push([]) } of[i] = c; P[c * 3] += X; P[c * 3 + 1] += Y; P[c * 3 + 2] += Z; M[c]++; for (let e = 0; e < 4; e++) { const w = s.sw[i * 4 + e]; if (w) W[c][s.si[i * 4 + e]] = (W[c][s.si[i * 4 + e]] ?? 0) + w }
  }
  const idx: number[] = [], seen = new Set<string>(), u = s.uv!, a = [0, 0, 0], b = [0, 0, 0], /** poles, sticks, rungs: too thin for the cells */ bars = new Map<string, [number, number, number]>(), gap = (i: number, j: number) => Math.hypot(s.pos[i * 3] - s.pos[j * 3], s.pos[i * 3 + 1] - s.pos[j * 3 + 1], s.pos[i * 3 + 2] - s.pos[j * 3 + 2])
  for (let t = 0; t < s.idx.length; t += 3) {
    const v = [s.idx[t], s.idx[t + 1], s.idx[t + 2]]; for (let e = 0; e < 3; e++) { a[e] = s.pos[v[1] * 3 + e] - s.pos[v[0] * 3 + e]; b[e] = s.pos[v[2] * 3 + e] - s.pos[v[0] * 3 + e] }
    const nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0], area = Math.hypot(nx, ny, nz) + 1e-9
    // the paint in the middle and near the three corners, so a stripe counts for as much as it covers
    const paint = [0, 0, 0]; for (let k = 0; k < 4; k++) { const g = [0, 1, 2].map(e => (k === 3 ? 1 / 3 : e === k ? .7 : .15)), U = (u[v[0] * 2] * g[0] + u[v[1] * 2] * g[1] + u[v[2] * 2] * g[2]) / 65535, V = (u[v[0] * 2 + 1] * g[0] + u[v[1] * 2 + 1] * g[1] + u[v[2] * 2 + 1] * g[2]) / 65535, o = (Math.min(S - 1, V * S | 0) * S + Math.min(S - 1, U * S | 0)) * 4; for (let e = 0; e < 3; e++) paint[e] += LINEAR[px[o + e]] / 4 }
    for (const i of v) { const c = of[i]; A[c] += area; N[c * 3] += nx; N[c * 3 + 1] += ny; N[c * 3 + 2] += nz; for (let e = 0; e < 3; e++) C[c * 3 + e] += area * paint[e] * (s.col[i * 4 + e] / 255) * GLOW }
    const [p, q, r] = [of[v[0]], of[v[1]], of[v[2]]]; if (p === q || q === r || p === r) { if (s.si[v[0] * 4] > J.FiR && !(p === q && q === r)) { const [i, j, k] = p === q ? [v[0], v[1], v[2]] : q === r ? [v[1], v[2], v[0]] : [v[0], v[2], v[1]], c = of[i], d = of[k]; if (gap(i, k) > .2 && gap(i, j) < .03) bars.set(c < d ? `${c},${d}` : `${d},${c}`, [c, d, Math.max(.004, gap(i, j) * .6)]) } continue } const id = [p, q, r].sort((x, y) => x - y).join(); if (seen.has(id)) continue; seen.add(id); idx.push(p, q, r)
  }
  const si: number[] = [], sw: number[] = []
  for (let c = 0; c < M.length; c++) {
    const l = Math.hypot(N[c * 3], N[c * 3 + 1], N[c * 3 + 2]) || 1; if (l < 1e-6) N[c * 3 + 1] = 1; for (let e = 0; e < 3; e++) { P[c * 3 + e] /= M[c]; N[c * 3 + e] /= l; C[c * 3 + e] /= A[c] || 1 }
    const w = Object.entries(W[c]).map(([i, v]) => [+i, v]).sort((x, y) => y[1] - x[1]).slice(0, 4); for (let e = 0; e < 4; e++) { si.push(w[e]?.[0] ?? 0); sw.push(w[e]?.[1] ?? 0) }
  }
  for (const [p, r, h] of bars.values()) { // two crossed strips, so it is there from every side
    const d = [0, 1, 2].map(e => P[r * 3 + e] - P[p * 3 + e]), l = Math.hypot(...d) || 1, f = Math.abs(d[1]) > .8 * l ? [.7, 0, .7] : [0, 1, 0], x = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]].map(e => e / l), y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]].map(e => e / l)
    for (const w of [x, y]) { const at = P.length / 3, m = Math.hypot(...w) || 1; for (const [c, k] of [[p, 1], [p, -1], [r, 1], [r, -1]]) { for (let e = 0; e < 3; e++) { P.push(P[c * 3 + e] + w[e] / m * h * k); N.push(N[c * 3 + e]); C.push(C[c * 3 + e]) } for (let e = 0; e < 4; e++) { si.push(si[c * 4 + e]); sw.push(sw[c * 4 + e]) } } idx.push(at, at + 1, at + 2, at + 2, at + 1, at + 3) }
  }
  return pack(P, N, null, C, si, sw, idx, true)
}
