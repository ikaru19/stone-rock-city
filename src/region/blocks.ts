import { type Box, Fr, type P2, inPoly } from './pen.ts'
/**
 * What holds, carries or falls over in one square. Every entry comes from the same numbers as its picture, and nothing gets in without a foot and a top.
 * One entry takes 9 numbers: x, z, heading, half width, half depth, foot, top at the front, top at the back (ramps, stairs), flags.
 */
export const STRIDE = 9
/** ROUND: half width is the radius. FLOOR: carries feet and wheels and holds only who would have to step higher than he can (terrace, step, ramp, dike). SNAP: breaks when a vehicle hits it. FLY: is knocked away by a vehicle. */
export const ROUND = 1, FLOOR = 2, SNAP = 4, FLY = 8
export type React = 'hold' | 'snap' | 'fly'
export type Hit = { x: number; z: number; /** direction out of the thing */ nx: number; nz: number; depth: number; foot: number; top: number; react: React }

/** Collects them while a square is drawn. */
export class Solids {
  a: number[] = []; flat: { p: P2[]; y: number; /** the ground of a whole plot, and where its way in is */ yard?: P2 }[] = []
  /** A box in the space of a wall or thing; heights measured from f. `back`: other height at the far side (d0). */
  box(f: Fr, b: Box, flags = 0, back = b[3]) { const u = (b[0] + b[1]) / 2, d = (b[4] + b[5]) / 2; this.a.push(f.x(u, d), f.z(u, d), f.a, Math.abs(b[1] - b[0]) / 2, Math.abs(b[5] - b[4]) / 2, f.oy + b[2], f.oy + b[3], f.oy + back, flags) }
  round(x: number, z: number, r: number, foot: number, top: number, flags = 0) { this.a.push(x, z, 0, r, r, foot, top, top, flags | ROUND) }
  /** Level ground: yards, field walls, paved places. */
  ground(p: P2[], y: number, yard?: P2) { this.flat.push(yard ? { p, y, yard } : { p, y }) }
  get data() { return Float32Array.from(this.a) }
}

/** wheels climb the edge of a yard up to this height, and more at the way in */
const RIM = .55, GATE = 1
const CELL = 8, key = (x: number, z: number) => (x + 4096) * 8192 + z + 4096
/** The same as a table for the game: ask where somebody stands, what holds him and how high it is. */
export class Blocks {
  private grid = new Map<number, number[]>(); private low = new Map<number, number[]>(); n: number; private s: Float32Array; private flat: { p: P2[]; y: number; yard?: P2 }[]
  constructor(s: Float32Array, flat: { p: P2[]; y: number; yard?: P2 }[]) {
    this.s = s; this.flat = flat; this.n = s.length / STRIDE; const put = (g: Map<number, number[]>, x0: number, x1: number, z0: number, z1: number, i: number) => { for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) { const k = key(x, z), l = g.get(k); l ? l.push(i) : g.set(k, [i]) } }
    for (let i = 0; i < this.n; i++) { const o = i * STRIDE, c = Math.abs(Math.cos(s[o + 2])), q = Math.abs(Math.sin(s[o + 2])), w = (s[o + 8] & ROUND ? s[o + 3] : s[o + 3] * c + s[o + 4] * q) + 1.4, d = (s[o + 8] & ROUND ? s[o + 3] : s[o + 3] * q + s[o + 4] * c) + 1.4; put(this.grid, s[o] - w, s[o] + w, s[o + 1] - d, s[o + 1] + d, i) }
    flat.forEach((f, i) => { const X = f.p.map(q => q[0]), Z = f.p.map(q => q[1]); put(this.low, Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), i) })
  }
  /** Top of entry i on this spot, or -Infinity when the spot is not on it. `r` makes it wider. */
  private top(i: number, x: number, z: number, r = 0) {
    const s = this.s, o = i * STRIDE, X = x - s[o], Z = z - s[o + 1]; if (s[o + 8] & ROUND) return X * X + Z * Z <= (s[o + 3] + r) ** 2 ? s[o + 6] : -Infinity
    const c = Math.cos(s[o + 2]), q = Math.sin(s[o + 2]), u = X * c - Z * q, d = X * q + Z * c; if (Math.abs(u) > s[o + 3] + r || Math.abs(d) > s[o + 4] + r) return -Infinity
    const t = Math.min(1, Math.max(0, (d + s[o + 4]) / (2 * s[o + 4] || 1))); return s[o + 7] + (s[o + 6] - s[o + 7]) * t
  }
  /** Height of a floor, ramp or stair at the spot nearest to somebody beside it. */
  private edge(i: number, x: number, z: number) { const s = this.s, o = i * STRIDE, h = s[o + 4], d = Math.min(h, Math.max(-h, (x - s[o]) * Math.sin(s[o + 2]) + (z - s[o + 1]) * Math.cos(s[o + 2]))); return s[o + 7] + (s[o + 6] - s[o + 7]) * ((d + h) / (2 * h || 1)) }
  /** Highest surface at or below `top` that carries somebody here, or -Infinity: yard, terrace, stairs, field wall, bench, low wall. */
  floor(x: number, z: number, top = Infinity) {
    let y = -Infinity; const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); for (const i of this.low.get(k) ?? []) { const f = this.flat[i]; if (f.y > y && f.y <= top && inPoly(f.p, x, z)) y = f.y }
    for (const i of this.grid.get(k) ?? []) { const t = this.top(i, x, z, .02); if (t > y && t <= top) y = t } return y
  }
  /** Ground of the plot here, however high the owner filled it up; -Infinity: no plot. */
  yard(x: number, z: number) { let y = -Infinity; for (const i of this.low.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) { const f = this.flat[i]; if (f.yard && f.y > y && inPoly(f.p, x, z)) y = f.y } return y }
  /** The edge of a filled-up yard is a wall to wheels, from below and from above. `next`: how high it is beside the yard, not higher than `top`. */
  rim(p: { x: number; z: number }, r: number, next: (x: number, z: number, top: number) => number) {
    let hit = false; const x0 = Math.floor((p.x - r) / CELL), x1 = Math.floor((p.x + r) / CELL), z0 = Math.floor((p.z - r) / CELL), z1 = Math.floor((p.z + r) / CELL)
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) for (const i of this.low.get(key(cx, cz)) ?? []) { const f = this.flat[i], n = f.p.length; if (!f.yard) continue
      for (let e = 0; e < n; e++) { const a = f.p[e], b = f.p[(e + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1))), X = a[0] + dx * t, Z = a[1] + dz * t, ex = p.x - X, ez = p.z - Z, d = Math.hypot(ex, ez); if (d >= r || d < 1e-5) continue
        const s = inPoly(f.p, p.x, p.z) ? -1 : 1, ox = X + (ex / d) * s * .4, oz = Z + (ez / d) * s * .4; if (f.y - next(ox, oz, f.y + .1) < (Math.hypot(X - f.yard[0], Z - f.yard[1]) < 4 ? GATE : RIM)) continue; p.x += (ex / d) * (r - d); p.z += (ez / d) * (r - d); hit = true } }
    return hit
  }
  /** How high is what stands here (floors do not count)? -Infinity: nothing. */
  tall(x: number, z: number, r = 0) { let y = -Infinity; for (const i of this.grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (!(this.s[i * STRIDE + 8] & FLOOR)) y = Math.max(y, this.top(i, x, z, r)); return y }
  /** Pushes a round body out. `over`: feet get over everything up to this height; without it everything holds. `under`: whatever starts above this height is overhead. */
  collide(p: { x: number; z: number }, r: number, over = -Infinity, under = Infinity, hit?: (h: Hit) => void) {
    const s = this.s; let any = false; for (const i of this.grid.get(key(Math.floor(p.x / CELL), Math.floor(p.z / CELL))) ?? []) {
      const o = i * STRIDE, F = s[o + 8]; if (s[o + 5] >= under || (F & FLOOR ? over === -Infinity || this.edge(i, p.x, p.z) <= over + .01 : s[o + 6] <= over)) continue; const X = p.x - s[o], Z = p.z - s[o + 1]; let nx: number, nz: number, depth: number
      if (F & ROUND) { const d = Math.hypot(X, Z), m = r + s[o + 3]; if (d >= m) continue; nx = d > 1e-4 ? X / d : 1; nz = d > 1e-4 ? Z / d : 0; depth = m - d }
      else {
        const c = Math.cos(s[o + 2]), q = Math.sin(s[o + 2]), u = X * c - Z * q, d = X * q + Z * c, w = s[o + 3], h = s[o + 4], au = Math.abs(u) - w, ad = Math.abs(d) - h; if (au >= r || ad >= r) continue; let U = 0, D = 0
        if (au > 0 && ad > 0) { const L = Math.hypot(au, ad); if (L >= r) continue; U = (au / L) * Math.sign(u); D = (ad / L) * Math.sign(d); depth = r - L } else if (au > ad) { U = Math.sign(u) || 1; depth = r - au } else { D = Math.sign(d) || 1; depth = r - ad }
        nx = U * c + D * q; nz = -U * q + D * c
      }
      p.x += nx * depth; p.z += nz * depth; any = true; hit?.({ x: p.x - nx * r, z: p.z - nz * r, nx, nz, depth, foot: s[o + 5], top: s[o + 6], react: F & SNAP ? 'snap' : F & FLY ? 'fly' : 'hold' })
    } return any
  }
}
