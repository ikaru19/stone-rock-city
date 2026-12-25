import type { P2 } from '../util'
import { SQUARE, inTown, middle } from './land'
import type { Region, RegionRoad } from './region'
import type { Square } from './square.ts'
/* ------------------------------------------------------------------ *
 *  WALKS: footpaths outside the old town, from the alleys of the      *
 *  kampung and the verges of the roads round the player and ahead of  *
 *  them. The people are those of traffic.ts; ramai.ts sends them.     *
 * ------------------------------------------------------------------ */
type Way = { p: P2[]; len: number; ds: number; w: number; loop: boolean; lane: boolean; offs: number[]; open: Uint8Array; ports: Port[]; pull: number[]; shop?: number[]; tar?: number[] }
type Port = { s: number; to: Way; ts: number; a: P2; b: P2; road: boolean }
/** What is needed of class Crowd in traffic.ts. */
type People = { here: Way[] | null; free(x: number, z: number, r: number): boolean; settle(y: Way): void }
type Tile = { ways: Way[]; box: number[][]; job: Generator<void> | null; metres: number }
/** Squares whose edge is closer than this, now or in ten seconds, have footpaths. */
const NEAR = 215, OUT = 420, SOON = 11, SHOPS = new Set(['toko', 'warung', 'pasar', 'kos', 'bengkel', 'musala', 'masjid', 'sekolah', 'khusus'])
const hyp = Math.hypot
/** What there is to go out for: everything together, and the shops alone. */
type Draw = { all: number; shop: number }
export class Walks {
  private tiles = new Map<string, Tile>(); private t = 0; private px = NaN; private pz = 0; private vx = 0; private vz = 0; /** counts up when the paths change */ version = 0; /** for tests */ stats = { ways: 0, metres: 0, longest: 0, wait: 0 }
  private ends = -1; /** the roads that come through each square: there are hundreds, and a square needs a handful of them */ private roads: Map<string, RegionRoad[]> | null = null
  private through(a: number, b: number) { if (!this.roads) { this.roads = new Map(); for (const r of this.R.roads as unknown as RegionRoad[]) for (const k of new Set(r.p.map(q => Math.floor(q[0] / SQUARE) + '_' + Math.floor(q[1] / SQUARE)))) { const o = this.roads.get(k); o ? o.push(r) : this.roads.set(k, [r]) } } return this.roads.get(a + '_' + b) ?? [] }
  /** A verge or pavement stops at the edge of a wider road: beyond it people cross, they do not stroll on over the middle. */
  private short(line: P2[], w: number) { let i = 0, j = line.length; const on = (q: P2) => { const o = this.R.land.road(q[0], q[1]); return !!o.r && o.d < .1 && o.r.w > w + .5 }; while (i < j && on(line[i])) i++; while (j > i && on(line[j - 1])) j--; return i || j < line.length ? line.slice(i, j) : line }
  constructor(private R: Region, private C: People, private E: { paths: P2[][]; version: number; has(x: number, z: number): boolean }) {}
  /** `hurry`: the picture is covered, so it may take more of a frame. */
  update(dt: number, x: number, z: number, hurry = false) {
    const t0 = performance.now(); if (dt > 0) { const l = hyp(x - this.px, z - this.pz), k = l < 40 ? 1 - Math.exp(-dt * 2) : 1; this.vx += ((l < 40 ? (x - this.px) / dt : 0) - this.vx) * k; this.vz += ((l < 40 ? (z - this.pz) / dt : 0) - this.vz) * k; this.px = x; this.pz = z } const X = x + this.vx * SOON, Z = z + this.vz * SOON, near = (a: number, b: number) => Math.min(this.gap(a, b, x, z), this.gap(a, b, X, Z), this.gap(a, b, (x + X) / 2, (z + Z) / 2))
    if ((this.t -= dt) <= 0) {
      this.t = .4; if (this.R.homes) for (const [k, h] of this.R.homes.all) if (h.view && !this.tiles.has(k) && near(h.ix, h.iz) < NEAR) { const T: Tile = { ways: [], box: [], job: null, metres: 0 }; T.job = this.lay(T, h.sq, h.ix, h.iz); this.tiles.set(k, T) }
      // squares without a single home still have their roads
      const i = Math.floor((x + X) / 2 / SQUARE), j = Math.floor((z + Z) / 2 / SQUARE); for (let a = i - 2; a <= i + 2; a++) for (let b = j - 2; b <= j + 2; b++) { const k = a + '_' + b; if (this.tiles.has(k) || this.R.homes?.all.has(k) || near(a, b) >= NEAR || !this.R.ready((a + .5) * SQUARE, (b + .5) * SQUARE)) continue; const T: Tile = { ways: [], box: [], job: null, metres: 0 }; T.job = this.lay(T, { plots: [], alleys: [] }, a, b); this.tiles.set(k, T) }
      for (const [k, T] of this.tiles) { if (k === 'ends') continue; const [a, b] = k.split('_').map(Number); const h = this.R.homes?.all.get(k); if (near(a, b) > OUT || (h && !h.view)) { T.job = null; this.tiles.delete(k); this.version++ } }
      if (this.ends !== this.E.version) { this.ends = this.E.version; const T: Tile = { ways: [], box: [], job: null, metres: 0 }; T.job = this.queue(T); this.tiles.set('ends', T); this.version++ }
    }
    let job: Tile | null = null, best = 1e9, wait = 0; for (const [k, T] of this.tiles) if (T.job) { wait++; const [a, b] = k.split('_').map(Number), d = k === 'ends' ? 0 : near(a, b) + this.gap(a, b, x, z) * .3; if (d < best) { best = d; job = T } } this.stats.wait = wait // the one the player reaches first
    if (job) while (performance.now() - t0 < (hurry ? 9 : best < 60 ? 1.2 : .6) /* the next square is far off: no hurry */) if (job.job!.next().done) { job.job = null; this.version++; break }
    if (this.told !== this.version) { this.told = this.version; const L: Way[] = []; let m = 0; for (const T of this.tiles.values()) if (!T.job) { L.push(...T.ways); m += T.metres } this.C.here = L; this.stats.ways = L.length; this.stats.metres = m } this.stats.longest = Math.max(this.stats.longest, performance.now() - t0)
  }
  private told = -1;
  /** The finished ones by square, for rest.ts. */
  *done(): Iterable<[string, readonly Way[]]> { for (const [k, T] of this.tiles) if (!T.job && k !== 'ends') yield [k, T.ways] }
  private gap(a: number, b: number, x: number, z: number) { return hyp(Math.max(a * SQUARE - x, 0, x - (a + 1) * SQUARE), Math.max(b * SQUARE - z, 0, z - (b + 1) * SQUARE)) }
  private *way(T: Tile, line: P2[], w: number, lane: boolean, pull: (x: number, z: number) => Draw): Generator<void> {
    const C = this.C; let n = 0
      const p = even(line, 1); if (p.length < 4) return; const N = p.length, len = p.reduce((s, q, i) => s + (i ? hyp(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), m = Math.max(.02, w / 2 - .3), offs = w > 1.5 ? [-m, -m / 2, 0, m / 2, m] : w > .9 ? [-m, 0, m] : [0], open = new Uint8Array(N * offs.length), pulls: number[] = [], shops: number[] = [], tar: number[] | undefined = lane ? undefined : [], box = [1e9, 1e9, -1e9, -1e9]
      for (let i = 0; i < N; i++) { const q = p[i], u = p[Math.max(0, i - 1)], v = p[Math.min(N - 1, i + 1)], l = hyp(v[0] - u[0], v[1] - u[1]) || 1; box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[1]); for (let j = 0; j < offs.length; j++) open[i * offs.length + j] = C.free(q[0] - ((v[1] - u[1]) / l) * offs[j], q[1] + ((v[0] - u[0]) / l) * offs[j], .28) ? 1 : 0; { const d = i % 4 ? null : pull(q[0], q[1]); pulls.push(d ? d.all : pulls[i - 1]); shops.push(d ? d.shop : shops[i - 1]) } tar?.push(this.R.land.road(q[0], q[1]).d); if (++n % 6 === 0) yield }
      T.ways.push({ p, len, ds: len / (N - 1), w, loop: false, lane, offs, open, ports: [], pull: pulls, shop: shops, tar }); T.box.push(box); T.metres += len
  }
  /** Beside the queues at the ends of the roads. */
  private *queue(T: Tile): Generator<void> { for (const l of this.E.paths) { yield* this.way(T, l, 1.2, false, () => ({ all: 1.3, shop: .9 })); T.metres = 0 } }
  private *lay(T: Tile, sq: Pick<Square, 'plots' | 'alleys'>, a: number, b: number): Generator<void> {
    const R = this.R, x0 = a * SQUARE, z0 = b * SQUARE, spots: { x: number; z: number; shop: boolean }[] = []; for (const q of sq.plots) if (q.home) spots.push({ x: q.home.x, z: q.home.z, shop: SHOPS.has(q.use) })
    const pull = (x: number, z: number): Draw => { let k = 0, s = 0; for (const o of spots) { const d = Math.max(Math.abs(o.x - x), Math.abs(o.z - z)); if (d < 24) { if (o.shop) s += .55 * (1 - d / 24); else k += .1 * (1 - d / 24) } } s = Math.min(s, 2.4); return { shop: s, all: .12 + s + Math.min(k, 1.2) } }
    const add = (line: P2[], w: number, lane: boolean) => this.way(T, line, w, lane, pull)
    for (const l of sq.alleys) yield* add(l.p.map(q => [q[0], q[2]] as P2), Math.max(.9, l.w - .3), true)
    // beside the road where people live along it
    for (const r of this.through(a, b)) { for (const run of within(r.p, x0, z0)) { if (r.kind === 'lane') { yield* add(run, r.w - .4, true); continue } const md = r.src.md, strip = md && run.map(q => md[r.p.findIndex(e => e[0] === q[0] && e[1] === q[1])]) /* a strip in the middle moves the pavements outwards */; for (const side of [1, -1]) { const line = this.short(r.walk > .9 ? even(shift(run, side * (r.w / 2 + r.walk / 2 + .15), strip), 2) : verge(run, r.w, side, (x, z, q) => this.C.free(x, z, q)), r.w); yield; if (line.length < 2) continue; if (side > 0 || line.some(q => pull(q[0], q[1]).all > .22)) yield* add(line, r.walk > .9 ? r.walk - .3 : .7, false) } } yield }
    // where ends meet: on along the alley, out onto the road, over the road to the other side
    const all = [...this.tiles.values()].filter(q => q === T || !q.job).flatMap(q => q.ways.map((w, i) => ({ w, o: q.box[i] }))), find = (q: P2, not: Way, max: number) => { let best: { w: Way; s: number; d: number } | null = null; for (const { w, o } of all) { if (w === not || q[0] < o[0] - max || q[0] > o[2] + max || q[1] < o[1] - max || q[1] > o[3] + max) continue; for (let i = 0; i < w.p.length; i++) { const d = hyp(w.p[i][0] - q[0], w.p[i][1] - q[1]); if (d < max && (!best || d < best.d)) best = { w, s: i * w.ds, d } } } return best }
    const join = (x: Way, xs: number, y: Way, ys: number, road: boolean) => { const A = x.p[Math.round(xs / x.ds)], B = y.p[Math.round(ys / y.ds)]; if (!A || !B || x.ports.some(o => o.to === y && Math.abs(o.s - xs) < 1.5)) return; x.ports.push({ s: xs, to: y, ts: ys, a: A, b: B, road }); y.ports.push({ s: ys, to: x, ts: xs, a: B, b: A, road }) }
    for (const w of [...T.ways]) { for (const e of [0, 1]) { const q = w.p[e ? w.p.length - 1 : 0], f = find(q, w, w.lane ? 6 : 3.5); if (f) { join(w, e ? w.len : 0, f.w, f.s, false); if (w.lane && !f.w.lane) { const c = f.w.p[Math.round(f.s / f.w.ds)], q0 = R.land.road(c[0], c[1]), r = q0.r, dx = q[0] - c[0], dz = q[1] - c[1], l = hyp(dx, dz) || 1; if (r) { const over = r.w + 1.2 + 2 * middle(r, q0.s), o: P2 = [c[0] - (dx / l) * over, c[1] - (dz / l) * over], g = find(o, f.w, 2.5); if (g && !g.w.lane) join(f.w, f.s, g.w, g.s, true) } } } yield } }
    for (const w of T.ways) { this.C.settle(w); yield }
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
/** Beside a road without a pavement: on the verge where there is one, else close along the edge of the asphalt, as people do between two stone walls. */
export function verge(p: P2[], w: number, side: number, free: (x: number, z: number, r: number) => boolean): P2[] {
  const q = even(p, 2), n = q.length, T = [w / 2 + .7, w / 2 + .35, w / 2, w / 2 - .35], got = q.map((c, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -((b[1] - a[1]) / l) * side, nz = ((b[0] - a[0]) / l) * side; return { nx, nz, o: T.find(o => free(c[0] + nx * o, c[1] + nz * o, .3)) ?? w / 2 - .45 } })
  const low = got.map((_, i) => Math.min(...got.slice(Math.max(0, i - 1), i + 2).map(g => g.o))); return q.map((c, i) => { const L = low.slice(Math.max(0, i - 1), i + 2), o = Math.min(low[i], L.reduce((s, v) => s + v, 0) / L.length); return [c[0] + got[i].nx * o, c[1] + got[i].nz * o] as P2 })
}
