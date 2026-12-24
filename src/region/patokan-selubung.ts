import { C, type Col, FAR, type Fr, MID, NEAR, type Skin, type V, clamp, lerp } from './pen.ts'
import type { Ctx } from './house-parts.ts'
/* ------------------------------------------------------------------ *
 *  Skins stretched over rings. Imports nothing but the pen, so that   *
 *  every district can use it without going round in a circle.         *
 * ------------------------------------------------------------------ */
const EVER = NEAR | MID | FAR
const TAU = 6.283185
/** Row of numbers between rows of numbers: t runs 0..1 over all rows. */
export const baris = (P: readonly (readonly number[])[], t: number): number[] => { const q = clamp(t) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(q)); return P[i].map((a, j) => lerp(a, P[i + 1][j], q - i)) }
/** One skin over rings: `cincin(t, a)` gives a place for share t of the length and angle a, turning to the left when one looks against the length. Fewer faces from further away. */
export function selubung(c: Ctx, f: Fr, cincin: (t: number, a: number) => V, m: number, n: number, s: Skin, col: (t: number, a: number) => Col, to = EVER, thin = true) {
  if (thin && to & ~NEAR) { if (to & NEAR) selubung(c, f, cincin, m, n, s, col, NEAR, false); if (to & MID) selubung(c, f, cincin, Math.max(2, Math.ceil(m * .6)), Math.max(5, Math.ceil(n * .6)), s, col, MID, false); if (to & FAR) selubung(c, f, cincin, Math.min(m, 4), 5, s, col, FAR, false); return }
  const P: V[][] = []; for (let j = 0; j <= m; j++) P.push(Array.from({ length: n + 1 }, (_, i) => cincin(j / m, (i / n) * TAU))); const same = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < .004
  c.pen.seen(to, () => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j][i], b = P[j][i + 1], e = P[j + 1][i + 1], g = P[j + 1][i], q = col((j + .5) / m, ((i + .5) / n) * TAU); if (same(a, b)) c.pen.tri(f, a, e, g, s, q); else if (same(e, g)) c.pen.tri(f, a, b, e, s, q); else c.pen.quad(f, a, b, e, g, s, q) } })
}
/** Body that goes up: rows of [y, u, d, ru, rd]. */
export const tegak = (c: Ctx, f: Fr, P: readonly (readonly number[])[], n: number, s: Skin, col: Col | ((t: number, a: number) => Col), to = EVER, lobe = 0) => selubung(c, f, (t, a) => { const [y, u, d, ru, rd] = baris(P, t), q = 1 + lobe * Math.cos(5 * a); return [u + Math.cos(a) * ru * q, y, d - Math.sin(a) * rd * q] }, P.length - 1, n, s, typeof col === 'function' ? col : () => col, to)
/** Body that goes towards the viewer: rows of [d, u, y, ru, ry]. */
export const rebah = (c: Ctx, f: Fr, P: readonly (readonly number[])[], n: number, s: Skin, col: Col | ((t: number, a: number) => Col), to = EVER) => selubung(c, f, (t, a) => { const [d, u, y, ru, ry] = baris(P, t); return [u + Math.cos(a) * ru, y + Math.sin(a) * ry, d] }, P.length - 1, n, s, typeof col === 'function' ? col : () => col, to)
