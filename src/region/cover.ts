import type { Square } from './square.ts'
import { SQUARE } from './land.ts'
import { clamp } from './line.ts'
/* ------------------------------------------------------------------ *
 *  COVER: where people have built, metre by metre, around one square. *
 *  Tells the ground how high it may be there, and trees, poles and    *
 *  verges where they have no business.                                *
 * ------------------------------------------------------------------ */
/** Metres around the square that are looked at too. */
export const RIM = 40, SIDE = SQUARE + RIM * 2
export const NONE = 0, PLOT = 1, ALLEY = 2, FIELD = 3
export class Cover {
  /** what lies on every square metre */ who = new Uint8Array(SIDE * SIDE); /** the ground may not be higher than this */ cap = new Float32Array(SIDE * SIDE).fill(1e9); any = false; private x0: number; private z0: number
  constructor(X0: number, Z0: number, squares: Square[]) {
    this.x0 = X0 - RIM; this.z0 = Z0 - RIM; const near = (p: number[][], ix = 0, iz = 1) => p.some(q => q[ix] > this.x0 - 30 && q[ix] < this.x0 + SIDE + 30 && q[iz] > this.z0 - 30 && q[iz] < this.z0 + SIDE + 30)
    // the yards are drawn at y and the alleys at their own height: the land stays a hand below both
    for (const s of squares) { for (const f of s.land) if (near(f.p)) this.area(f.p, FIELD, 1e9); for (const q of s.plots) if (near(q.p)) this.area(q.p, PLOT, q.y - .14) }
    for (const s of squares) for (const a of s.alleys) if (near(a.p, 0, 2)) for (let i = 0; i < a.p.length - 1; i++) { const A = a.p[i], B = a.p[i + 1], L = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, w = a.w / 2 + .45; for (let x = Math.floor(Math.min(A[0], B[0]) - w); x <= Math.max(A[0], B[0]) + w; x++) for (let z = Math.floor(Math.min(A[2], B[2]) - w); z <= Math.max(A[2], B[2]) + w; z++) { const X = x + .5, Z = z + .5, t = clamp(((X - A[0]) * (B[0] - A[0]) + (Z - A[2]) * (B[2] - A[2])) / (L * L)), d = Math.hypot(X - A[0] - (B[0] - A[0]) * t, Z - A[2] - (B[2] - A[2]) * t); if (d < w + .5) this.put(x, z, ALLEY, A[1] + (B[1] - A[1]) * t - .08) } }
  }
  private put(x: number, z: number, who: number, y: number) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return; const k = j * SIDE + i; this.any = true; if (who === ALLEY || !this.who[k] || this.who[k] === FIELD) this.who[k] = who; if (y < this.cap[k]) this.cap[k] = y }
  /** All metres that touch the shape: inside it, or its edge passes through. */
  private area(p: [number, number][], who: number, y: number) {
    let z0 = 1e9, z1 = -1e9; for (const q of p) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]) } const n = p.length; for (let z = Math.floor(z0); z <= z1; z++) { if (z < this.z0 || z >= this.z0 + SIDE) continue; const xs: number[] = []; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; if (a[1] > z + .5 !== b[1] > z + .5) xs.push(a[0] + ((z + .5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.floor(xs[i]); x <= xs[i + 1]; x++) this.put(x, z, who, y) }
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s <= L; s += .6) this.put(Math.floor(a[0] + ((b[0] - a[0]) * s) / (L || 1)), Math.floor(a[1] + ((b[1] - a[1]) * s) / (L || 1)), who, y) }
  }
  at(x: number, z: number) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? NONE : this.who[j * SIDE + i] }
  /** Anything of the village within m metres? */
  near(x: number, z: number, m: number) { if (!this.any) return NONE; for (let a = -m; a <= m; a += 1) for (let b = -m; b <= m; b += 1) { const w = this.at(x + a, z + b); if (w) return w } return NONE }
  /** Highest the ground may be at a corner of a net with cells of `r` metres, so that no face of it comes through a yard. */
  low(x: number, z: number, r: number) { if (!this.any) return 1e9; const i0 = Math.max(0, Math.floor(x - r - this.x0)), i1 = Math.min(SIDE - 1, Math.floor(x + r - this.x0)), j0 = Math.max(0, Math.floor(z - r - this.z0)), j1 = Math.min(SIDE - 1, Math.floor(z + r - this.z0)); let y = 1e9; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = this.cap[j * SIDE + i]; if (c < y) y = c } return y }
}
