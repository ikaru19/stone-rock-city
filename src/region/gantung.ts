import { C, Fr, MID, NEAR, type Pen, type V } from './pen.ts'
import type { Ctx } from './house-parts.ts'
/* ------------------------------------------------------------------ *
 *  LAMPS HANG ON SOMETHING. A design only says where its light is.    *
 *  When the design is finished, every lamp looks around: does it      *
 *  touch a pole, wall or ceiling? If not, it gets a rod up to the     *
 *  ceiling, an arm to the nearest wall or beam, or a post.            *
 * ------------------------------------------------------------------ */
/** Lamps nobody could hold, for tests: x, y, z. */
export const lepas: number[][] = []
/** Remembers where the drawing of a place starts. */
export function mulaiLampu(c: Ctx) { c.hang = []; const l = c.pen.lists; return [l[0].n, l[1].n] }
/** Nearest point of a triangle. */
function dekat(p: V, a: V, b: V, c: V): V {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a; const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, ab, d1 / (d1 - d3 || 1)); const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, ac, d2 / (d2 - d6 || 1)); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6) || 1))
  const k = 1 / (va + vb + vc || 1); return add(add(a, ab, vb * k), ac, vc * k)
}
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a: V, b: V, k: number): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const NONE: never[] = [], FARTHEST = 1.7, CEILING = 9
/** Gives every lamp of a place a holder. `from`: what mulaiLampu gave. */
export function gantungLampu(c: Ctx, from: number[], base: (x: number, z: number) => number) {
  const H = c.hang ?? []; c.hang = undefined; if (!H.length) return; const k: Pen = c.pen, n = H.length / 5, at = Array.from({ length: n }, (_, i) => ({ p: [H[i * 5], H[i * 5 + 1], H[i * 5 + 2]] as V, v0: H[i * 5 + 3], v1: H[i * 5 + 4], up: Infinity, d: Infinity, q: null as V | null }))
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const l of at) { x0 = Math.min(x0, l.p[0]); x1 = Math.max(x1, l.p[0]); z0 = Math.min(z0, l.p[2]); z1 = Math.max(z1, l.p[2]) } const M = FARTHEST, G = 4, grid = new Map<number, typeof at>(), gk = (i: number, j: number) => i * 8192 + j; for (const l of at) for (let i = Math.floor((l.p[0] - M) / G); i <= Math.floor((l.p[0] + M) / G); i++) for (let j = Math.floor((l.p[2] - M) / G); j <= Math.floor((l.p[2] + M) / G); j++) { const e = grid.get(gk(i, j)); if (e) e.push(l); else grid.set(gk(i, j), [l]) }
  /** Lamps near a box on the ground; a large box asks all. */ const close = (a0: number, a1: number, b0: number, b1: number) => { const i0 = Math.floor(a0 / G), i1 = Math.floor(a1 / G), j0 = Math.floor(b0 / G), j1 = Math.floor(b1 / G); if (i0 === i1 && j0 === j1) return grid.get(gk(i0, j0)) ?? NONE; if ((i1 - i0 + 1) * (j1 - j0 + 1) > 12) return at; const o = new Set<(typeof at)[number]>(); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const l of grid.get(gk(i, j)) ?? NONE) o.add(l); return o }
  for (let li = 0; li < 2; li++) { const L = k.lists[li]; for (let i = from[li]; i < L.n; i += 3) {
    const a = L.a[i], A = k.where(a), B = k.where(L.a[i + 1]), D = k.where(L.a[i + 2]), tx0 = Math.min(A[0], B[0], D[0]), tx1 = Math.max(A[0], B[0], D[0]), tz0 = Math.min(A[2], B[2], D[2]), tz1 = Math.max(A[2], B[2], D[2]); if (tx1 < x0 - M || tx0 > x1 + M || tz1 < z0 - M || tz0 > z1 + M) continue; const ty0 = Math.min(A[1], B[1], D[1]), ty1 = Math.max(A[1], B[1], D[1])
    for (const l of close(tx0, tx1, tz0, tz1)) { const [x, y, z] = l.p; if (a >= l.v0 && a < l.v1 || tx1 < x - M || tx0 > x + M || tz1 < z - M || tz0 > z + M) continue
      // straight above?
      if (ty1 > y && x >= tx0 && x <= tx1 && z >= tz0 && z <= tz1) { const e = (B[0] - A[0]) * (D[2] - A[2]) - (D[0] - A[0]) * (B[2] - A[2]); if (Math.abs(e) > 1e-7) { const s = ((x - A[0]) * (D[2] - A[2]) - (D[0] - A[0]) * (z - A[2])) / e, t = ((B[0] - A[0]) * (z - A[2]) - (x - A[0]) * (B[2] - A[2])) / e; if (s >= -.001 && t >= -.001 && s + t <= 1.001) { const Y = A[1] + s * (B[1] - A[1]) + t * (D[1] - A[1]); if (Y > y - .03 && Y < l.up) l.up = Y } } }
      if (ty1 < y - M || ty0 > y + M) continue; const q = dekat(l.p, A, B, D), e = Math.hypot(q[0] - x, q[1] - y, q[2] - z); if (e < l.d) { l.d = e; l.q = q } } } }
  const rod = at.filter(l => l.d > .13 && l.up - l.p[1] > .13); if (!rod.length) return; const iron = C('#4d5450'); k.start(); const f = new Fr(0, 0, 0, 1, 0)
  for (const l of rod) { const [x, y, z] = l.p, h = l.up - y, top: V = [x, y - .02, z], g = y - base(x, z), near = l.q && l.d < FARTHEST
    k.seen(h > 3 || !near ? NEAR | MID : NEAR, () => { if (h < CEILING && (h < 3.2 || !near || l.d > .7)) k.tube(f, top, [x, l.up + .02, z], .014, .014, 3, 'metal', iron); else if (near) { const q = l.q!, m: V = [x, Math.max(y, q[1]) + .06, z]; if (q[1] < y - .12 && Math.hypot(q[0] - x, q[2] - z) > .12) { const e: V = [q[0], m[1], q[2]]; k.tube(f, q, e, .02, .02, 3, 'metal', iron); k.tube(f, e, m, .018, .018, 3, 'metal', iron); k.tube(f, m, top, .018, .018, 3, 'metal', iron) } else k.tube(f, top, q, .018, .018, 3, 'metal', iron) } else if (g > .4 && g < 7) { k.tube(f, [x + .02, y - g, z + .02], [x + .02, y, z + .02], .035, .025, 4, 'metal', iron); c.solid.round(x, z, .05, y - g, y) } else lepas.push([x, y, z]) })
  } k.end()
}
