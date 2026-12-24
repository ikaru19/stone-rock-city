import type { Solids } from './build'
import type { Homes } from './homes'
type XZ = { x: number; z: number }
const C = 10, M = 27
/**
 * Everything that stands in one square and holds: rails, posts, trunks, walls and houses. Every single one has a lower and an upper edge, taken from what is drawn.
 * Feet, vehicles, the camera and whoever looks for something to climb over ask here.
 */
export class Holds {
  private at = new Int32Array(M * M + 1); private list: Int32Array; n: number
  constructor(public s: Solids, private x0: number, private z0: number) {
    this.n = s.at.length - 1; const box = this.box, count = (f: (k: number, i: number) => void) => { for (let i = 0; i < this.n; i++) { box(i); for (let a = this.i(B[0] - x0); a <= this.i(B[2] - x0); a++) for (let b = this.i(B[1] - z0); b <= this.i(B[3] - z0); b++) f(a * M + b, i) } }
    count(k => this.at[k + 1]++); for (let i = 0; i < M * M; i++) this.at[i + 1] += this.at[i]; this.list = new Int32Array(this.at[M * M]); const f = this.at.slice(); count((k, i) => { this.list[f[k]++] = i })
  }
  private i = (v: number) => Math.max(0, Math.min(M - 1, Math.floor(v / C)))
  private box = (i: number) => { const { at, p, r } = this.s; B[0] = B[1] = 1e9; B[2] = B[3] = -1e9; for (let k = at[i]; k < at[i + 1]; k++) { const x = p[k * 2], z = p[k * 2 + 1]; if (x - r[i] < B[0]) B[0] = x - r[i]; if (x + r[i] > B[2]) B[2] = x + r[i]; if (z - r[i] < B[1]) B[1] = z - r[i]; if (z + r[i] > B[3]) B[3] = z + r[i] } }
  /** Calls f for everything near a rectangle; f gives true to stop. Something may come twice. */
  near(x0: number, z0: number, x1: number, z1: number, f: (i: number) => boolean | void) { for (let a = this.i(x0 - this.x0); a <= this.i(x1 - this.x0); a++) for (let b = this.i(z0 - this.z0); b <= this.i(z1 - this.z0); b++) { const k = a * M + b; for (let q = this.at[k]; q < this.at[k + 1]; q++) if (f(this.list[q])) return } }
  /** Where the outline of thing i is closest: distance (negative inside) and the direction away from it. */
  gap(i: number, x: number, z: number, o: { d: number; nx: number; nz: number }) {
    const { at, p, r } = this.s, a = at[i], n = at[i + 1] - a; if (n === 1) { const dx = x - p[a * 2], dz = z - p[a * 2 + 1], d = Math.hypot(dx, dz) || 1e-4; o.d = d - r[i]; o.nx = dx / d; o.nz = dz / d; return o }
    let best = 1e9, bx = 0, bz = 0, inn = false; for (let k = 0, j = n - 1; k < n; j = k++) { const ax = p[(a + j) * 2], az = p[(a + j) * 2 + 1], cx = p[(a + k) * 2], cz = p[(a + k) * 2 + 1], dx = cx - ax, dz = cz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez; if (d < best) { best = d; bx = ex; bz = ez } if (cz > z !== az > z && x < ((ax - cx) * (z - cz)) / (az - cz) + cx) inn = !inn }
    const d = Math.sqrt(best) || 1e-4, s = inn ? -1 : 1; o.d = d * s; o.nx = (bx / d) * s; o.nz = (bz / d) * s; return o
  }
  /** Where a ray first meets thing i, or `max`. */
  ray(i: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) {
    const { at, p, r, y } = this.s, a = at[i], n = at[i + 1] - a, y0 = y[i * 2], y1 = y[i * 2 + 1]; let t0 = 0, t1 = max
    if (n === 1) { const ex = ox - p[a * 2], ez = oz - p[a * 2 + 1], A = dx * dx + dz * dz, b = ex * dx + ez * dz, c = ex * ex + ez * ez - r[i] * r[i]; if (A < 1e-9) return max; const D = b * b - A * c; if (D < 0) return max; const q = Math.sqrt(D); t0 = (-b - q) / A; t1 = (-b + q) / A }
    else for (let k = 0, area = this.turn(i), j = n - 1; k < n; j = k++) { const ax = p[(a + j) * 2], az = p[(a + j) * 2 + 1], nx = (p[(a + k) * 2 + 1] - az) * area, nz = -(p[(a + k) * 2] - ax) * area, h = (ox - ax) * nx + (oz - az) * nz, v = dx * nx + dz * nz; if (Math.abs(v) < 1e-9) { if (h > 0) return max; continue } const t = -h / v; if (v < 0) { if (t > t0) t0 = t } else if (t < t1) t1 = t; if (t0 > t1) return max }
    if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return max } else { const a0 = (y0 - oy) / dy, a1 = (y1 - oy) / dy; t0 = Math.max(t0, Math.min(a0, a1)); t1 = Math.min(t1, Math.max(a0, a1)) } return t0 <= t1 && t1 > 0 && t0 < max ? Math.max(0, t0) : max
  }
  private turn(i: number) { const { at, p } = this.s; let s = 0; for (let k = at[i], j = at[i + 1] - 1; k < at[i + 1]; j = k++) s += p[j * 2] * p[k * 2 + 1] - p[k * 2] * p[j * 2 + 1]; return s > 0 ? 1 : -1 }
}
const B = [0, 0, 0, 0]
/** What the whole area answers: the squares that are loaded, asked together. */
export class Held {
  /** the villages */ homes: Homes | null = null; /** what stands by itself, see ends.ts */ more: { holds: Holds; box: [number, number, number, number] }[] = []; private on: Holds[] = []; private o = { d: 0, nx: 0, nz: 0 }
  constructor(private at: (x: number, z: number) => Holds | null, private ground: (x: number, z: number) => number) {}
  /** The squares a rectangle touches: at most four. */
  private pick(x0: number, z0: number, x1: number, z1: number) { const o = this.on; o.length = 0; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const h = this.at(x, z); if (h && !o.includes(h)) o.push(h) } for (const m of this.more) if (x1 > m.box[0] && x0 < m.box[2] && z1 > m.box[1] && z0 < m.box[3]) o.push(m.holds); return o }
  /** Pushes a round body out. `over`: feet up to this height get over things. Without it (vehicles) everything holds that is higher than a kerb. */
  collide(p: XZ, r: number, over?: number) {
    let hit = false; const R = r + (over === undefined ? .1 : 0); for (const h of this.pick(p.x - R, p.z - R, p.x + R, p.z + R)) { let y = NaN; h.near(p.x - R, p.z - R, p.x + R, p.z + R, i => { const g = h.gap(i, p.x, p.z, this.o); if (g.d >= R) return; const y0 = h.s.y[i * 2], y1 = h.s.y[i * 2 + 1]; if (over !== undefined && y1 <= over) return; if (y !== y) y = this.ground(p.x, p.z); if (y1 <= y + .13 || y0 >= Math.max(y, over ?? -1e9) + 1.9) return; p.x += g.nx * (R - g.d); p.z += g.nz * (R - g.d); hit = true }) }
    if (this.homes?.all.size) { const h = over === undefined ? Math.max(this.ground(p.x, p.z), this.homes.yard(p.x, p.z)) : this.ground(p.x, p.z), y = Math.max(h, this.homes.floor(p.x, p.z, h + .7)), feet = over === undefined ? y + .3 : over < -1e7 ? y + .45 : over; hit = this.homes.collide(p, r, feet, Math.max(y, feet - .45) + 1.75) || hit } return hit
  }
  /** Ground of a plot, -Infinity where there is none. */
  yard(x: number, z: number) { return this.homes?.all.size ? this.homes.yard(x, z) : -Infinity }
  /** Only for wheels: the edge of a filled-up yard. */
  rim(p: XZ, r: number) { return this.homes?.all.size ? this.homes.rim(p, r, this.ground) : false }
  /** The same for a body on foot: only what stands between step and chest height. */
  push(p: XZ, y: number, r: number, low: number) { let hit = false; for (const h of this.pick(p.x - r, p.z - r, p.x + r, p.z + r)) h.near(p.x - r, p.z - r, p.x + r, p.z + r, i => { if (h.s.y[i * 2 + 1] <= y + low || h.s.y[i * 2] >= y + 1.7) return; const g = h.gap(i, p.x, p.z, this.o); if (g.d >= r) return; p.x += g.nx * (r - g.d); p.z += g.nz * (r - g.d); hit = true }); if (this.homes?.all.size) hit = this.homes.collide(p, r, y + low, y + 1.7) || hit; return hit }
  floor(x: number, z: number, top: number) { let best = -Infinity; for (const h of this.pick(x, z, x, z)) h.near(x, z, x, z, i => { const y = h.s.y[i * 2 + 1]; if (y <= top && y > best && h.gap(i, x, z, this.o).d < .02) best = y }); return this.homes?.all.size ? Math.max(best, this.homes.floor(x, z, top)) : best }
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) { let best = max; const n = Math.max(1, Math.ceil(max / 9)); for (let k = 0; k < n; k++) { const a = (max * k) / n, b = (max * (k + 1)) / n; if (a > best) break; const x0 = Math.min(ox + dx * a, ox + dx * b), x1 = Math.max(ox + dx * a, ox + dx * b), z0 = Math.min(oz + dz * a, oz + dz * b), z1 = Math.max(oz + dz * a, oz + dz * b); for (const h of this.pick(x0, z0, x1, z1)) h.near(x0, z0, x1, z1, i => { const t = h.ray(i, ox, oy, oz, dx, dy, dz, best); if (t < best) best = t }) } return this.homes?.all.size ? this.homes.ray(ox, oy, oz, dx, dy, dz, best) : best }
  /** Top of what stands over a little square, seen from the ground at `from`. */
  tall(x: number, z: number, r: number, from: number) { let top = -Infinity; for (const h of this.pick(x - r, z - r, x + r, z + r)) h.near(x - r, z - r, x + r, z + r, i => { const y0 = h.s.y[i * 2], y1 = h.s.y[i * 2 + 1]; if (y1 > top && y1 > from + .05 && y0 < Math.max(from, top) + .95 && h.gap(i, x, z, this.o).d < r) top = y1 }); return this.homes?.all.size ? Math.max(top, this.homes.tall(x, z, r, Math.max(from, top))) : top }
}
