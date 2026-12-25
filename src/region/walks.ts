import { SQUARE as HEART } from '../layout'
import type { Walker } from '../traffic'
import type { P2 } from '../util'
import { SQUARE, inTown, middle } from './land'
import type { Region, RegionRoad } from './region'
import type { Square } from './square.ts'
/* ------------------------------------------------------------------ *
 *  WALKS: footpaths outside the old town, from the alleys of the      *
 *  kampung and the verges of the roads round the player. The people   *
 *  are those of traffic.ts: when the player leaves the old town they  *
 *  are somebody else, out here.                                       *
 * ------------------------------------------------------------------ */
type Way = { p: P2[]; len: number; ds: number; w: number; loop: boolean; lane: boolean; offs: number[]; open: Uint8Array; ports: Port[]; pull: number[] }
type Port = { s: number; to: Way; ts: number; a: P2; b: P2; road: boolean }
/** What is needed of class Crowd in traffic.ts. */
type People = { walkers: Walker[]; here: Way[] | null; room: number; free(x: number, z: number, r: number): boolean }
type Tile = { ways: Way[]; box: number[][]; job: Generator<void> | null; metres: number }
/** Squares whose edge is closer than this have footpaths. The crowd places people 84 to 150 m away. */
const NEAR = 165, OUT = 330, SHOPS = new Set(['toko', 'warung', 'pasar', 'kos', 'bengkel', 'musala', 'masjid', 'sekolah', 'khusus'])
const hyp = Math.hypot
export class Walks {
  private tiles = new Map<string, Tile>(); private t = 0; private plaza = { x: HEART.north.x, z: HEART.north.z + 4 }; private lent = new Map<Walker, Walker['role']>(); /** for tests */ stats = { ways: 0, metres: 0, longest: 0 }
  private ends = -1
  constructor(private R: Region, private C: People, private E: { paths: P2[][]; version: number; has(x: number, z: number): boolean }) {}
  update(dt: number, x: number, z: number) {
    const out = !inTown(x, z), t0 = performance.now(); if ((this.t -= dt) <= 0) {
      this.t = .4; const i = Math.floor(x / SQUARE), j = Math.floor(z / SQUARE); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const k = a + '_' + b, h = this.R.homes?.all.get(k); if (h?.view && !this.tiles.has(k) && this.gap(a, b, x, z) < NEAR) { const T: Tile = { ways: [], box: [], job: null, metres: 0 }; T.job = this.lay(T, h.sq, a, b); this.tiles.set(k, T) } }
      for (const [k, T] of this.tiles) { if (k === 'ends') continue; const [a, b] = k.split('_').map(Number); if (this.gap(a, b, x, z) > OUT || !this.R.homes?.all.get(k)?.view) { T.job = null; this.tiles.delete(k) } }
      if (this.ends !== this.E.version) { this.ends = this.E.version; const T: Tile = { ways: [], box: [], job: null, metres: 0 }; T.job = this.queue(T); this.tiles.set('ends', T) } const near: Way[] = []; let m = 0; for (const T of this.tiles.values()) if (!T.job) T.ways.forEach((w, q) => { const o = T.box[q], d = hyp(Math.max(o[0] - x, 0, x - o[2]), Math.max(o[1] - z, 0, z - o[3])); if (d < 150) { near.push(w); m += w.len } })
      this.C.here = out ? near : null; this.C.room = out ? Math.round(m / 22) : 1e9; this.stats.ways = near.length; this.stats.metres = m; this.lend(out, x, z)
    }
    for (const T of this.tiles.values()) if (T.job) { while (performance.now() - t0 < 1.2) if (T.job.next().done) { T.job = null; break } break } this.stats.longest = Math.max(this.stats.longest, performance.now() - t0)
  }
  private gap(a: number, b: number, x: number, z: number) { return hyp(Math.max(a * SQUARE - x, 0, x - (a + 1) * SQUARE), Math.max(b * SQUARE - z, 0, z - (b + 1) * SQUARE)) }
  /** Visitors of the square come along when it is far behind, and go back there before anybody can see it again. */
  private lend(out: boolean, x: number, z: number) {
    const far = hyp(this.plaza.x - x, this.plaza.z - z); if (out && far > 260) { for (const q of this.C.walkers) if ((q.role === 'plaza' || q.role === 'square') && !q.party && !q.lead && !q.away && !q.busy /* pembeli.ts */ && !this.lent.has(q)) { this.lent.set(q, q.role); q.role = 'street'; q.way = null; q.legs = []; q.after = null; q.hold = 0 } return }
    if (!this.lent.size || out || far < 100) return; for (const [q, role] of this.lent) { if (q.away || hyp(q.x - x, q.z - z) < 90) continue; this.lent.delete(q); q.role = role; q.way = null; q.legs = []; q.after = null; q.hold = 0; q.x = this.plaza.x; q.z = this.plaza.z }
  }
  private *way(T: Tile, line: P2[], w: number, lane: boolean, pull: (x: number, z: number) => number): Generator<void> {
    const C = this.C; let n = 0
      const p = even(line, 1); if (p.length < 4) return; const N = p.length, len = p.reduce((s, q, i) => s + (i ? hyp(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), m = Math.max(.02, w / 2 - .3), offs = w > 1.5 ? [-m, -m / 2, 0, m / 2, m] : w > .9 ? [-m, 0, m] : [0], open = new Uint8Array(N * offs.length), pulls: number[] = [], box = [1e9, 1e9, -1e9, -1e9]
      for (let i = 0; i < N; i++) { const q = p[i], u = p[Math.max(0, i - 1)], v = p[Math.min(N - 1, i + 1)], l = hyp(v[0] - u[0], v[1] - u[1]) || 1; box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[1]); for (let j = 0; j < offs.length; j++) open[i * offs.length + j] = C.free(q[0] - ((v[1] - u[1]) / l) * offs[j], q[1] + ((v[0] - u[0]) / l) * offs[j], .28) ? 1 : 0; pulls.push(i % 4 ? pulls[i - 1] : pull(q[0], q[1])); if (++n % 6 === 0) yield }
      T.ways.push({ p, len, ds: len / (N - 1), w, loop: false, lane, offs, open, ports: [], pull: pulls }); T.box.push(box); T.metres += len
  }
  /** Beside the queues at the ends of the roads. */
  private *queue(T: Tile): Generator<void> { for (const l of this.E.paths) { yield* this.way(T, l, 1.2, false, () => 1.3); T.metres = 0 } }
  private *lay(T: Tile, sq: Square, a: number, b: number): Generator<void> {
    const R = this.R, x0 = a * SQUARE, z0 = b * SQUARE, spots: { x: number; z: number; k: number }[] = []; for (const q of sq.plots) if (q.home) spots.push({ x: q.home.x, z: q.home.z, k: SHOPS.has(q.use) ? .55 : .1 })
    const pull = (x: number, z: number) => { let k = 0; for (const o of spots) if (Math.abs(o.x - x) < 24 && Math.abs(o.z - z) < 24) k += o.k * (1 - Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) / 24); return .12 + Math.min(k, 2.4) }
    const add = (line: P2[], w: number, lane: boolean) => this.way(T, line, w, lane, pull)
    for (const l of sq.alleys) yield* add(l.p.map(q => [q[0], q[2]] as P2), Math.max(.9, l.w - .3), true)
    // beside the road where people live along it
    for (const r of R.roads as unknown as RegionRoad[]) { for (const run of within(r.p, x0, z0)) { if (r.kind === 'lane') { yield* add(run, r.w - .4, true); continue } const md = r.src.md, strip = md && run.map(q => md[r.p.findIndex(e => e[0] === q[0] && e[1] === q[1])]) /* a strip in the middle moves the pavements outwards */; for (const side of [1, -1]) { const line = shift(run, side * (r.w / 2 + Math.max(r.walk, .7) / 2 + .15), strip); if (line.some(q => pull(q[0], q[1]) > .4)) yield* add(line, Math.max(.7, r.walk - .3), false) } } yield }
    // where ends meet: on along the alley, out onto the road, over the road to the other side
    const all = [...this.tiles.values()].filter(q => q === T || !q.job).flatMap(q => q.ways.map((w, i) => ({ w, o: q.box[i] }))), find = (q: P2, not: Way, max: number) => { let best: { w: Way; s: number; d: number } | null = null; for (const { w, o } of all) { if (w === not || q[0] < o[0] - max || q[0] > o[2] + max || q[1] < o[1] - max || q[1] > o[3] + max) continue; for (let i = 0; i < w.p.length; i++) { const d = hyp(w.p[i][0] - q[0], w.p[i][1] - q[1]); if (d < max && (!best || d < best.d)) best = { w, s: i * w.ds, d } } } return best }
    const join = (x: Way, xs: number, y: Way, ys: number, road: boolean) => { const A = x.p[Math.round(xs / x.ds)], B = y.p[Math.round(ys / y.ds)]; if (!A || !B || x.ports.some(o => o.to === y && Math.abs(o.s - xs) < 1.5)) return; x.ports.push({ s: xs, to: y, ts: ys, a: A, b: B, road }); y.ports.push({ s: ys, to: x, ts: xs, a: B, b: A, road }) }
    for (const w of [...T.ways]) { for (const e of [0, 1]) { const q = w.p[e ? w.p.length - 1 : 0], f = find(q, w, w.lane ? 6 : 3.5); if (f) { join(w, e ? w.len : 0, f.w, f.s, false); if (w.lane && !f.w.lane) { const c = f.w.p[Math.round(f.s / f.w.ds)], q0 = R.land.road(c[0], c[1]), r = q0.r, dx = q[0] - c[0], dz = q[1] - c[1], l = hyp(dx, dz) || 1; if (r) { const over = r.w + 1.2 + 2 * middle(r, q0.s), o: P2 = [c[0] - (dx / l) * over, c[1] - (dz / l) * over], g = find(o, f.w, 2.5); if (g && !g.w.lane) join(f.w, f.s, g.w, g.s, true) } } } yield } }
  }
}
/** Points every metre or so. */
function even(p: P2[], step: number): P2[] { const o: P2[] = []; let left = 0; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = hyp(bx - ax, bz - az); if (l < 1e-6) continue; let s = left; for (; s < l; s += step) o.push([ax + ((bx - ax) * s) / l, az + ((bz - az) * s) / l]); left = s - l } const e = p[p.length - 1]; if (o.length && hyp(o[o.length - 1][0] - e[0], o[o.length - 1][1] - e[1]) > .3) o.push(e); return o }
function shift(p: P2[], o0: number, more?: ArrayLike<number> | null): P2[] { return p.map((q, i) => { const o = more ? o0 + Math.sign(o0) * more[i] : o0, a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - ((b[1] - a[1]) / l) * o, q[1] + ((b[0] - a[0]) / l) * o] as P2 }) }
/** The pieces of a line inside one square. */
function within(p: P2[], x0: number, z0: number): P2[][] { const out: P2[][] = []; let run: P2[] = []; const end = () => { if (run.length > 1) out.push(run); run = [] }; for (const q of p) { if (q[0] >= x0 && q[0] < x0 + SQUARE && q[1] >= z0 && q[1] < z0 + SQUARE) run.push([q[0], q[1]]); else { if (run.length) run.push([q[0], q[1]]); end() } } end(); return out }
/** What kind of neighbourhood this is, for casting.ts: names of parts of the old town that have the same sort of people. */
export function kindOf(R: Region, x: number, z: number, ends?: { has(x: number, z: number): boolean }): string | null {
  if (inTown(x, z)) return null; if (ends?.has(x, z)) return 'as'; const h = R.homes?.all.get(Math.floor(x / SQUARE) + '_' + Math.floor(z / SQUARE)); if (!h) return 'sawah'; let homes = 0, shops = 0, fields = 0; for (const q of h.sq.plots) { if (Math.abs(q.p[0][0] - x) > 32 || Math.abs(q.p[0][1] - z) > 32) continue; if (SHOPS.has(q.use)) shops++; else if (q.home) homes++; else fields++ }
  if (shops > 3 && shops > homes * .35) return 'ruko'; if (homes > 7) return 'kampung'; return homes + shops > 1 ? (fields ? 'kb' : 'rumah') : 'sawah'
}
