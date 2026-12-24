/**
 * Lines without three.js, so that the tools in scripts/peta can use the very same curves as the game. smoothLine and pointOn are the ones of src/util.ts.
 */
export type P2 = [number, number]
export type P3 = [number, number, number]
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
/** The same number for the same place, between 0 and 1. */
export const hash = (x: number, z: number, k = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
/** Soft random hills between -1 and 1. */
export const noise = (x: number, z: number, k = 0) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, k), hash(i + 1, j, k), a), lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b) * 2 - 1 }
export const inPoly = (p: readonly (readonly number[])[], x: number, z: number) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r }
/** Smooth line through all given points (Catmull-Rom), with a point about every `step` metres. */
export function smoothLine(p: P2[], step: number): P2[] {
  const o: P2[] = [], at = (i: number): P2 => i < 0 ? [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]] : i >= p.length ? [2 * p[p.length - 1][0] - p[p.length - 2][0], 2 * p[p.length - 1][1] - p[p.length - 2][1]] : p[i]
  for (let i = 0; i < p.length - 1; i++) {
    const a = at(i - 1), b = p[i], c = p[i + 1], d = at(i + 2), n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)), T = (u: P2, v: P2) => Math.sqrt(Math.hypot(v[0] - u[0], v[1] - u[1])) || 1e-3, t1 = T(a, b), t2 = t1 + T(b, c), t3 = t2 + T(c, d)
    const mix = (u: P2, v: P2, s0: number, s1: number, t: number): P2 => { const w = (t - s0) / (s1 - s0); return [u[0] + (v[0] - u[0]) * w, u[1] + (v[1] - u[1]) * w] }
    for (let q = 0; q < n; q++) { const t = t1 + ((t2 - t1) * q) / n, A = mix(a, b, 0, t1, t), B = mix(b, c, t1, t2, t), D = mix(c, d, t2, t3, t); o.push(mix(mix(A, B, 0, t2, t), mix(B, D, t1, t3, t), t1, t2, t)) }
  }
  o.push(p[p.length - 1]); return o
}
export const lengths = (p: readonly (readonly number[])[], k = 1) => { const s = new Float64Array(p.length); for (let i = 1; i < p.length; i++) s[i] = s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][k] - p[i - 1][k]); return s }
