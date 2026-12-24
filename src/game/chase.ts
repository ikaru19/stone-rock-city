import type { Traffic } from '../traffic'
import type { DriveInput } from './rides'
import { handling } from './rides'
import type { Place, Ride, XZ } from './types'
import { clamp, lerp } from '../util'

/* ------------------------------------------------------------------ *
 *  CHASE: how somebody drives who wants to catch somebody.            *
 *  Streets knows the town, Track is the line to drive, Trail is the   *
 *  way the player took, Wheel has the hands on the bars. Everything   *
 *  moves through Rides.drive, so a pursuer has the same tyres, the    *
 *  same brakes and the same trouble in an alley as the player.        *
 * ------------------------------------------------------------------ */
type Net = Traffic['net']; type Lane = Net['lanes'][number]
const { sin, cos, atan2, hypot, min, max, abs, sqrt, floor, round, PI } = Math, TAU = PI * 2, G = 9.81
const max0 = (x: number) => max(.2, x)
export const wrap = (a: number) => a - TAU * round(a / TAU)

/** Half width, half length, tightest bend, how much sideways pull (in g) they dare to plan with, and what a full turn of the bars really gives. */
export type Size = { car: boolean; hw: number; hl: number; tight: number; side: number; bite: number }
let bike: Size | null = null; const sizes = new WeakMap<object, Size>()
export function sizeOf(r: Ride): Size {
  if (!r.car) return (bike ??= { car: false, hw: .35, hl: .93, tight: handling(r).tight, side: 1.3, bite: handling(r).bite }); const s = r.car.m.spec; let q = sizes.get(s); if (!q) sizes.set(s, (q = { car: true, hw: s.W / 2, hl: s.L / 2, tight: handling(r).tight, side: 1.15, bite: handling(r).bite })); return q
}

/* ================= the town as drivers know it ================= */
/** One piece of road in one direction. */
export type Edge = { i: number; road: string; a: number; b: number; x: Float32Array; z: Float32Array; len: number; ds: number; car: boolean; /** an alley */ narrow: boolean; ring: boolean; w: number; /** 1 is a normal street; against a one-way road costs more */ toll: number; /** the same piece the other way, or -1 */ twin: number; outs: Turn[] }
export type Turn = { to: number; x: Float32Array; z: Float32Array; len: number; car: boolean; /** radians, left is positive */ bend: number }
/** A point on an edge, s metres along; d is how far away it was from the point asked for. */
export type Loc = { e: number; s: number; d: number }
export const loc = (): Loc => ({ e: -1, s: 0, d: 0 })
const CELL = 16, slot = (i: number, j: number) => (i + 4096) * 8192 + j + 4096, P0: XZ = { x: 0, z: 0 }
/** Extra metres for turning round in the road. */
const ROUND = 16

export class Streets {
  edges: Edge[] = []; nodes: XZ[] = []
  /** Extra metres per edge, set by the caller before `route`. */ extra: Float32Array
  /** The last route: the edges after the first one. */ chain: number[] = []; first = -1; private last = loc()
  private grid = new Map<number, number[]>(); private cost: Float64Array; private from: Int32Array; private heap: Int32Array; private key: Float64Array; private hn = 0

  constructor(net: Net, private place: Place) {
    const id = new Map<object, number>(), node = (n: { x: number; z: number }) => { let i = id.get(n); if (i === undefined) { id.set(n, (i = this.nodes.length)); this.nodes.push({ x: n.x, z: n.z }) } return i }
    // one line per piece and direction: of the three on the wide one-way road the middle one will do
    const pick = new Map<string, Lane>(), rank = (l: Lane) => (l.car ? 2 : 0) + (l.idx === 1 ? 1 : 0)
    for (const l of net.lanes) { const k = `${l.road.id} ${l.dir} ${node(l.from)} ${node(l.to)}`, o = pick.get(k); if (!o || rank(l) > rank(o)) pick.set(k, l) }
    const of = new Map<Edge, { l: Lane; rev: boolean }>(), add = (l: Lane, rev: boolean) => {
      const x = Float32Array.from(l.x), z = Float32Array.from(l.z); if (rev) { x.reverse(); z.reverse() }
      const e: Edge = { i: this.edges.length, road: l.road.id, a: node(rev ? l.to : l.from), b: node(rev ? l.from : l.to), x, z, len: l.len, ds: l.ds, car: l.car, narrow: l.road.kind === 'lane', ring: l.ring, w: l.road.w, toll: rev ? (l.ring ? 2.6 : 1.6) : l.road.kind === 'lane' ? 1.2 : 1, twin: -1, outs: [] }; this.edges.push(e); of.set(e, { l, rev }); return e
    }
    for (const l of pick.values()) { const e = add(l, false); if (l.road.oneway) { const b = add(l, true); e.twin = b.i; b.twin = e.i } else { const by = (i: number, j: number) => hypot(this.nodes[i].x - this.nodes[j].x, this.nodes[i].z - this.nodes[j].z) < 16 /* the two sides meet a roundabout at different points */, o = this.edges.find(q => q !== e && q.road === e.road && q.twin < 0 && by(q.a, e.b) && by(q.b, e.a)); if (o) { e.twin = o.i; o.twin = e.i } } }
    const E = this.edges, start = new Map<number, Edge[]>(); for (const e of E) { const l = start.get(e.a); l ? l.push(e) : start.set(e.a, [e]) }
    for (const p of E) for (const q of start.get(p.b) ?? []) {
      const n = p.x.length - 1, ta = atan2(p.x[n] - p.x[n - 1], p.z[n] - p.z[n - 1]), tb = atan2(q.x[1] - q.x[0], q.z[1] - q.z[0]), bend = wrap(tb - ta), A = of.get(p)!, B = of.get(q)!
      // the way over the junction that traffic uses, forwards or backwards, or else a bend of our own
      const c = A.rev === B.rev ? (A.rev ? B.l.outs.find(o => o.b === A.l) : A.l.outs.find(o => o.b === B.l)) : undefined; if (q.i === p.twin && !c) continue; if (!c && abs(bend) > 2.5) continue
      let x: Float32Array, z: Float32Array; if (c) { x = Float32Array.from(c.x); z = Float32Array.from(c.z); if (A.rev) { x.reverse(); z.reverse() } } else [x, z] = this.bend(p.x[n], p.z[n], ta, q.x[0], q.z[0], tb)
      let len = 0, car = p.car && q.car; for (let i = 1; i < x.length; i++) len += hypot(x[i] - x[i - 1], z[i] - z[i - 1]); if (!c && car) for (let i = 0; i < x.length && car; i++) { P0.x = x[i]; P0.z = z[i]; if (place.collide(P0, .9)) car = false }
      p.outs.push({ to: q.i, x, z, len, car, bend })
    }
    for (const e of E) for (let k = 0; k < e.x.length; k += 4) { const s = slot(floor(e.x[k] / CELL), floor(e.z[k] / CELL)), l = this.grid.get(s), v = e.i * 2048 + k; l ? l.push(v) : this.grid.set(s, [v]) }
    this.extra = new Float32Array(E.length); this.cost = new Float64Array(E.length); this.from = new Int32Array(E.length); this.heap = new Int32Array(E.length * 8 + 16); this.key = new Float64Array(E.length * 8 + 16)
  }
  /** Straight to the corner, round it, straight on. */
  private bend(ax: number, az: number, a: number, bx: number, bz: number, b: number): [Float32Array, Float32Array] {
    const dx = bx - ax, dz = bz - az, d = hypot(dx, dz), sa = sin(a), ca = cos(a), sb = sin(b), cb = cos(b), D = sa * cb - ca * sb, t = (dx * cb - dz * sb) / D, u = (sa * dz - ca * dx) / D, cross = abs(D) > .15 && t > 0 && u < 0 && t < d * 2 && -u < d * 2, k = d * .4
    const x1 = cross ? ax + sa * t * .75 : ax + sa * k, z1 = cross ? az + ca * t * .75 : az + ca * k, x2 = cross ? bx + sb * u * .75 : bx - sb * k, z2 = cross ? bz + cb * u * .75 : bz - cb * k, n = max(3, round(d)), x = new Float32Array(n + 1), z = new Float32Array(n + 1)
    for (let i = 0; i <= n; i++) { const v = i / n, w = 1 - v, c0 = w * w * w, c1 = 3 * w * w * v, c2 = 3 * w * v * v, c3 = v * v * v; x[i] = ax * c0 + x1 * c1 + x2 * c2 + bx * c3; z[i] = az * c0 + z1 * c1 + z2 * c2 + bz * c3 } return [x, z]
  }
  /** The closest street. With a heading, the side that leads that way. */
  locate(x: number, z: number, car: boolean, a: number | null, out: Loc, far = 80): boolean {
    const ci = floor(x / CELL), cj = floor(z / CELL), sa = a === null ? 0 : sin(a), ca = a === null ? 0 : cos(a); let best = far, be = -1, bk = 0
    for (let r = 0; r * CELL < best + CELL; r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j += r && abs(i - ci) < r ? 2 * r : 1) {
      const l = this.grid.get(slot(i, j)); if (l) for (const v of l) { const e = this.edges[floor(v / 2048)], k = v % 2048; if (car && !e.car) continue; let d = hypot(e.x[k] - x, e.z[k] - z); if (a !== null) { const q = min(k, e.x.length - 2); if ((e.x[q + 1] - e.x[q]) * sa + (e.z[q + 1] - e.z[q]) * ca < 0) d += 7 } else if (e.toll > 1.5) d += .5; if (d < best) { best = d; be = e.i; bk = k } }
    }
    if (be < 0) return false; const e = this.edges[be]; let d2 = 1e18, s = 0
    for (let k = max(0, bk - 4); k < min(e.x.length - 1, bk + 4); k++) { const dx = e.x[k + 1] - e.x[k], dz = e.z[k + 1] - e.z[k], t = clamp(((x - e.x[k]) * dx + (z - e.z[k]) * dz) / (dx * dx + dz * dz || 1)), q = (x - e.x[k] - dx * t) ** 2 + (z - e.z[k] - dz * t) ** 2; if (q < d2) { d2 = q; s = (k + t) * e.ds } }
    out.e = be; out.s = s; out.d = sqrt(d2); return true
  }
  at(l: Loc, out: XZ & { a: number }) { const e = this.edges[l.e], f = clamp(l.s / e.ds, 0, e.x.length - 1.001), k = floor(f), t = f - k; out.x = lerp(e.x[k], e.x[k + 1], t); out.z = lerp(e.z[k], e.z[k + 1], t); out.a = atan2(e.x[k + 1] - e.x[k], e.z[k + 1] - e.z[k]); return out }
  /** The same place on the other side of the road. */
  flip(l: Loc, out: Loc) { const e = this.edges[l.e]; if (e.twin < 0) return false; const o = this.edges[e.twin]; out.d = l.d; out.s = clamp(1 - l.s / e.len) * o.len; out.e = o.i; return true }

  private push(e: number, k: number) { if (this.hn >= this.heap.length) return; let i = this.hn++; while (i) { const p = (i - 1) >> 1; if (this.key[p] <= k) break; this.heap[i] = this.heap[p]; this.key[i] = this.key[p]; i = p } this.heap[i] = e; this.key[i] = k }
  private pop() { const e = this.heap[0], n = --this.hn, l = this.heap[n], k = this.key[n]; let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && this.key[q + 1] < this.key[q]) q++; if (this.key[q] >= k) break; this.heap[i] = this.heap[q]; this.key[i] = this.key[q]; i = q } this.heap[i] = l; this.key[i] = k; return e }
  private twin = loc(); private goal2 = loc()
  /** Shortest way in metres of ordinary street, or Infinity. The way itself is kept for `lay`. */
  route(from: Loc, to: Loc, car: boolean): number {
    const E = this.edges, C = this.cost, F = this.from, X = this.extra, two = this.flip(from, this.twin), other = this.flip(to, this.goal2), T = this.twin, U = this.goal2; C.fill(Infinity); this.hn = 0; this.chain.length = 0; let best = Infinity, end = -1, side = 0
    const goal = (e: number, k: number) => { if (e === to.e && k + to.s < best) { best = k + to.s; end = e; side = 0 } if (other && e === U.e && k + U.s < best) { best = k + U.s; end = e; side = 1 } }
    const out = (e: number, k: number, by: number) => { for (const t of E[e].outs) { if (car && !t.car) continue; const n = E[t.to], c = k + t.len + 2 + abs(t.bend) * 4 + X[t.to]; if (c < C[t.to] && c < best) { C[t.to] = c; F[t.to] = by; this.push(t.to, c); goal(t.to, c + (n.toll - 1) * n.len * .5) } } }
    // on the same piece of road already?
    for (const [l, k, by] of [[from, 0, -1], [T, ROUND, -2]] as const) { if (by === -2 && !two) continue; if (l.e === to.e && to.s >= l.s - 2 && k + to.s - l.s < best) { best = k + max(0, to.s - l.s); end = by; side = 0 } if (other && l.e === U.e && U.s >= l.s - 2 && k + U.s - l.s < best) { best = k + max(0, U.s - l.s); end = by; side = 1 } }
    out(from.e, (E[from.e].len - from.s) * E[from.e].toll, -1); if (two) out(T.e, ROUND + (E[T.e].len - T.s) * E[T.e].toll, -2)
    while (this.hn && this.key[0] < best) { const k = this.key[0], e = this.pop(); if (k > C[e]) continue; out(e, k + E[e].len * E[e].toll, e) }
    if (end === -1 && best === Infinity) return Infinity
    let e = end; while (e >= 0) { this.chain.push(e); e = F[e] } this.chain.reverse(); this.first = e === -2 ? T.e : from.e; const g = side ? U : to; this.last.e = g.e; this.last.s = g.s; return best
  }
  /** Writes the last route into a track, starting at `from`. `keep`: goes on from what is in there already. */
  lay(T: Track, from: Loc, most = 260, keep = false) {
    const E = this.edges, twin = this.first !== from.e; if (twin) this.flip(from, this.twin); let e = E[this.first], s = twin ? this.twin.s : from.s, L = 0; if (!keep) T.clear(true)
    for (let q = 0; ; q++) {
      const stop = q === this.chain.length, k1 = stop ? min(e.x.length - 1, round(this.last.s / e.ds)) : e.x.length - 1; for (let k = min(k1, floor(s / e.ds) + (q ? 0 : 1)); k <= k1; k++) T.add(e.x[k], e.z[k]); L += max(0, (stop ? this.last.s : e.len) - s)
      if (stop) return; if (L > most) { T.end = false; return } const n = this.chain[q], t = e.outs.find(o => o.to === n); if (!t) return; for (let k = 1; k < t.x.length - 1; k++) T.add(t.x[k], t.z[k]); e = E[n]; s = 0
    }
  }
  /** A way without a goal, for `lay`: on along the road for some metres. Returns how far it goes. */
  wander(from: Loc, metres: number, car: boolean, choose: (o: Turn[], e: Edge) => Turn | null) {
    let e = this.edges[from.e], d = e.len - from.s; this.first = from.e; this.chain.length = 0; while (d < metres) { const t = choose(e.outs, e); if (!t || (car && !t.car)) break; e = this.edges[t.to]; this.chain.push(e.i); d += t.len + e.len } this.last.e = e.i; this.last.s = e.len; return d
  }
  /** Goes on along the road for some metres; `choose` picks the turn at each junction. Returns the metres that were left when the road ended. */
  onward(l: Loc, metres: number, car: boolean, choose: (o: Turn[], e: Edge) => Turn | null) {
    let e = this.edges[l.e]; metres += l.s; for (let i = 0; i < 24 && metres > e.len; i++) { const t = choose(e.outs, e); if (!t || (car && !t.car)) { l.e = e.i; l.s = e.len; return metres - e.len } metres -= e.len + t.len; e = this.edges[t.to]; if (metres < 0) metres = 0 } l.e = e.i; l.s = min(metres, e.len); return 0
  }
}
/** Straight on: what most people do when they are in a hurry. */
export const straight = (o: Turn[]) => { let b: Turn | null = null; for (const t of o) if (!b || abs(t.bend) < abs(b.bend)) b = t; return b }

/* ================= a line to drive ================= */
const LONG = 420
export class Track {
  x = new Float32Array(LONG); z = new Float32Array(LONG); /** top speed at each point, with braking already allowed for */ cap = new Float32Array(LONG); n = 0; i = 0
  /** checked against walls and parked cars when it was made */ sure = false; /** the last point is where we want to be, not only as far as we can see */ end = true
  clear(sure: boolean) { this.n = this.i = 0; this.sure = sure; this.end = true }
  add(x: number, z: number) { const n = this.n; if (n >= LONG) { this.end = false; return } if (n && (x - this.x[n - 1]) ** 2 + (z - this.z[n - 1]) ** 2 < .5) return; this.x[n] = x; this.z[n] = z; this.n++ }
  /** A straight line. */
  line(ax: number, az: number, bx: number, bz: number) { const d = hypot(bx - ax, bz - az), n = max(1, round(d / 1.2)); for (let i = 0; i <= n; i++) this.add(lerp(ax, bx, i / n), lerp(az, bz, i / n)) }
  /** Works out how fast each bend can be taken. `nerve`: share of what the tyres would hold. */
  finish(s: Size, wet: number, nerve = .55, brake = 4.2) {
    const n = this.n, X = this.x, Z = this.z, C = this.cap, g = G * s.side * (1 - .36 * wet) * nerve; for (let i = 0; i < n; i++) { const a = max(0, i - 2), b = min(n - 1, i + 2); if (i - a < 1 || b - i < 1) { C[i] = 40; continue } const ux = X[i] - X[a], uz = Z[i] - Z[a], vx = X[b] - X[i], vz = Z[b] - Z[i], lu = hypot(ux, uz), lv = hypot(vx, vz), k = (2 * abs(atan2(ux * vz - uz * vx, ux * vx + uz * vz))) / (lu + lv); C[i] = clamp(sqrt(max(0, 1 / max(k, 1e-3) - s.tight * .8) * g), 2.4, 40) }
    for (let i = n - 2; i >= 0; i--) C[i] = min(C[i], sqrt(C[i + 1] ** 2 + 2 * brake * hypot(X[i + 1] - X[i], Z[i + 1] - Z[i]))); return this
  }
  /** Metres left from where we are. */
  left() { let d = 0; for (let i = this.i; i < this.n - 1; i++) d += hypot(this.x[i + 1] - this.x[i], this.z[i + 1] - this.z[i]); return d }
}

/* ================= the way the player took ================= */
export class Trail {
  static N = 256; x = new Float32Array(Trail.N); z = new Float32Array(Trail.N); /** a car fits through here */ wide = new Uint8Array(Trail.N); /** crumbs dropped so far */ n = 0
  drop(x: number, z: number, place: Place, apart: number) { const N = Trail.N, k = (this.n - 1 + N) % N; if (this.n) { const d = hypot(x - this.x[k], z - this.z[k]); if (d < apart) return; if (d > 14) this.n = 0 } const j = this.n % N; this.x[j] = x; this.z[j] = z; P0.x = x; P0.z = z; place.collide(P0, .98); this.wide[j] = hypot(P0.x - x, P0.z - z) < .3 ? 1 : 0; this.n++ }
  get from() { return max(0, this.n - Trail.N + 2) }
  /** The last crumb lies where a car could be: a street, not an alley. */
  get open() { return this.n > 0 && this.wide[(this.n - 1) % Trail.N] === 1 }
  /** The crumb to pick the trail up at: close by, and rather a fresh one. -1 when all are further than `far`. */
  pick(x: number, z: number, upto: number, far: number) { let b = -1, bd = far; for (let i = min(this.n, upto) - 1; i >= this.from; i--) { const k = i % Trail.N, d = hypot(this.x[k] - x, this.z[k] - z) + (upto - i) * .03; if (d < bd) { bd = d; b = i } } return b }
  /** First crumb from i on where a car gets stuck, or `upto`. */
  tight(i: number, upto: number) { let bad = 0; for (; i < upto; i++) if (!this.wide[i % Trail.N]) { if (++bad > 1) return i - 1 } else bad = 0; return upto }
}

/* ================= what is in the way ================= */
/** Vehicles and people around one driver, as rounded bars. Filled a few times a second, moved on in between. */
export class Things {
  static N = 56; n = 0; x = new Float32Array(Things.N); z = new Float32Array(Things.N); s = new Float32Array(Things.N); c = new Float32Array(Things.N); v = new Float32Array(Things.N); hw = new Float32Array(Things.N); /** half length of the bar without its round ends */ hl = new Float32Array(Things.N); /** 1 a person, 2 stands still */ kind = new Uint8Array(Things.N); /** 1: Rides already keeps us apart */ held = new Uint8Array(Things.N)
  add(x: number, z: number, a: number, v: number, hw: number, hl: number, kind = 0, held = 0) { const i = this.n; if (i >= Things.N) return; this.x[i] = x; this.z[i] = z; this.s[i] = sin(a); this.c[i] = cos(a); this.v[i] = v; this.hw[i] = hw; this.hl[i] = max(0, hl - hw); this.kind[i] = kind; this.held[i] = held; this.n++ }
  ride(r: Ride, held = 0) { const s = sizeOf(r); this.add(r.x, r.z, r.heading, r.speed, s.hw, s.hl, abs(r.speed) < .3 ? 2 : 0, held) }
  move(dt: number) { for (let i = 0; i < this.n; i++) { this.x[i] += this.s[i] * this.v[i] * dt; this.z[i] += this.c[i] * this.v[i] * dt } }
  /** Which one is closer than r to a point, t seconds from now? -1 for none. */
  hit(x: number, z: number, r: number, t: number) {
    for (let i = 0; i < this.n; i++) { const s = this.s[i], c = this.c[i], q = this.v[i] * t, dx = x - this.x[i] - s * q, dz = z - this.z[i] - c * q, f = clamp(dx * s + dz * c, -this.hl[i], this.hl[i]), k = this.kind[i], R = r + this.hw[i] + (k === 1 ? .4 : k ? .06 : .28), ex = dx - s * f, ez = dz - c * f; if (ex * ex + ez * ez < R * R) return i } return -1
  }
}

/* ================= hands on the bars ================= */
const SIDES = [0, 1, -1, 2, -2, 3, -3, 4.1, -4.1], Q: XZ = { x: 0, z: 0 }
/** `work`: a few short pulls forwards and back, as in a narrow street */
export type Mode = 'go' | 'work'
export class Wheel {
  readonly inp: DriveInput = { f: 0, s: 0, brake: false }; mode: Mode = 'go'
  /** metres to the left of the line, now and wanted */ side = 0; aim = 0
  /** metres until something is in the way */ gap = 99; /** speed of that something along our way */ gapV = 0; /** which one, or -1 for a wall */ what = -1
  /** seconds without getting anywhere */ stuck = 0; /** this way does not work: bring another line */ lost = false; /** worst `stuck` so far, for checks */ worst = 0
  private lookT = 0; private t = 0; private run = 0; private still = 0; private pulls = 0; private bar = 0; private foot = 0; private go = 1; private ax = 0; private az = 0; private tries = 0; private calmT = 0; /** like `stuck`, but starts again with every change of mind */ private jam = 0
  constructor(private place: Place) {}
  reset(r: Ride) { this.mode = 'go'; this.side = this.aim = this.stuck = this.jam = this.t = this.run = this.still = this.pulls = this.foot = this.tries = this.calmT = this.lookT = 0; this.gap = 99; this.lost = false; this.ax = r.x; this.az = r.z }
  halt() { this.inp.f = 0; this.inp.s = 0; this.inp.brake = true; this.stuck = 0; return this.inp }

  /** `want`: the speed the driver has in mind. `wild`: pavements are fine too. Fills `inp` for Rides.drive. */
  steer(r: Ride, T: Track, near: Things, want: number, wet: number, wild: boolean, dt: number) {
    const S = sizeOf(r), I = this.inp, v = r.speed, w = abs(v), sn = sin(r.heading), cs = cos(r.heading); I.brake = false; if (T.n < 2) return this.halt()
    // where are we on the line
    let i = T.i, d2 = (T.x[i] - r.x) ** 2 + (T.z[i] - r.z) ** 2; for (let k = i + 1; k < min(T.n, i + 9); k++) { const q = (T.x[k] - r.x) ** 2 + (T.z[k] - r.z) ** 2; if (q <= d2) { d2 = q; i = k } } T.i = i; if (d2 > 144) this.lost = true
    if ((this.lookT -= dt) <= 0) { this.lookT = .13; this.look(r, S, T, near, w, wild) }
    this.side += clamp(this.aim - this.side, -1, 1) * min(1, dt * (1 + w * .28)); const L = clamp(2 + w * .42, 3, 13); let j = i, run = -sqrt(d2) * .5; while (j < T.n - 1 && run < L) { run += hypot(T.x[j + 1] - T.x[j], T.z[j + 1] - T.z[j]); j++ }
    const a = max(0, j - 1), tx = T.x[a + 1] - T.x[a], tz = T.z[a + 1] - T.z[a], tl = hypot(tx, tz) || 1, gx = T.x[j] + (tz / tl) * this.side - r.x, gz = T.z[j] - (tx / tl) * this.side - r.z, ld = max(1.2, hypot(gx, gz)), al = wrap(atan2(gx, gz) - r.heading)
    // how fast: the line, whatever is in front, and where we want to stop
    let to = min(want, T.cap[min(T.n - 1, i + 1)] * (this.side > 1.5 || this.side < -1.5 ? .85 : 1)); if (T.end && j >= T.n - 1) to = min(to, sqrt(7 * max(0, ld - (S.car ? 1.6 : .8))))
    if (this.gap < 90) { const free = this.gap - S.hl - (S.car ? 1.1 : .7); to = min(to, free <= 0 ? max(0, this.gapV - 1) : sqrt(this.gapV * this.gapV + 9 * free)) }
    // no headway although we would like to
    if (hypot(r.x - this.ax, r.z - this.az) > .7) { this.ax = r.x; this.az = r.z; this.stuck = this.jam = 0; if ((this.calmT += dt) > .5) this.tries = 0 } else if (want > 1.5 && !(T.end && ld < 3)) { this.stuck += dt; this.jam += dt; this.calmT = 0; if (this.stuck > this.worst) this.worst = this.stuck } else this.stuck = this.jam = 0
    if (this.mode === 'go') { if (abs(al) > 1.9 && ld > 2.2 && w > 4.5) { I.f = -.7; I.s = al > 0 ? -1 : 1; I.brake = w > 6; return I } if ((abs(al) > 1.9 && ld > 2.2) || this.jam > .7 + this.tries * .2) { this.jam = 0; this.mode = 'work'; this.pulls = 0; this.t = 0; this.go = 0; if (++this.tries > 3) { this.lost = true; this.tries = 1 } } }
    if (this.mode === 'work') {
      this.t -= dt; this.run -= w * dt; this.still = w < .25 ? this.still + dt : 0; const tight = S.car ? .55 : .4
      if (this.go && abs(al) < tight && this.go > 0 && w > .5) this.mode = 'go' // facing the right way and rolling
      else {
        if (this.foot > 0) { this.foot -= dt; if (abs(al) < tight) this.foot = 0; else { I.f = 0; I.brake = w > .6; I.s = al > 0 ? -1 : 1; return I } } // walk the scooter round
        if (this.t <= 0 || this.run <= 0 || this.still > .4) { if (w > 1.2 && this.run <= 0) { I.f = 0; I.s = this.bar; I.brake = true; return I } if (this.pulls++ > 7) { this.lost = true; this.pulls = 0 } if (!this.pull(r, S, near, gx, gz, this.still > .4)) { this.mode = 'go'; this.jam = 0 } }
        if (this.mode === 'work') { I.s = this.bar; I.f = w > (S.car ? 3.2 : 2.3) ? 0 : this.go * .9; I.brake = v * this.go < -.4; return I } }
      this.jam = 0 }
    // pure pursuit: the bend that leads through the point ahead, in terms of what the bars can do at this speed
    const bend = 1 / (S.tight + (w * w) / (S.bite * (1 - .36 * wet))), k = (2 * sin(clamp(al, -1.5, 1.5))) / min(ld, L); I.s = clamp((-k / bend) * 1.08, -1, 1); to = min(to, (S.car ? 4.6 : 4.2) / max(.05, abs(al) - .12) + (abs(al) > .8 ? -2 : 0)); if (d2 > 3 + this.side * this.side) to = min(to, 8.5)
    const e = to - v; if (to < .15 && w < 1) { I.f = 0; I.brake = true } else I.f = e > 0 ? clamp(e * .7 + .12) : e > -.7 ? 0 : clamp(e * .35, -1, 0); return I
  }
  /** Tries short arcs in the head, forwards and back, and takes the one that leaves us facing the right way. False: simply drive on. */
  private pull(r: Ride, S: Size, near: Things, gx: number, gz: number, failed: boolean) {
    const back = S.hl * .62, K = S.car ? .92 / S.tight : .5, h0 = this.place.h(r.x, r.z), old = this.go, bar = this.bar, base = this.touch(r.x, r.z, r.heading, S, near, 0) + .05; let best = -1e9; const rx = r.x - sin(r.heading) * back, rz = r.z - cos(r.heading) * back
    for (const go of [1, -1]) for (const b of [-1, -.4, 0, .4, 1]) {
      let a = r.heading, x = rx, z = rz, L = 0; const most = S.car ? 5 : go > 0 ? 6 : 1.4; for (; L < most; L += .5) { const a1 = a - b * K * .5 * go, x1 = x + sin(a1) * .5 * go, z1 = z + cos(a1) * .5 * go, cx = x1 + sin(a1) * back, cz = z1 + cos(a1) * back; if (this.touch(cx, cz, a1, S, near, L * .4) > base || abs(this.place.h(cx, cz) - h0) > 1.2) break; a = a1; x = x1; z = z1 }
      const cx = x + sin(a) * back - r.x, cz = z + cos(a) * back - r.z, e = abs(wrap(atan2(gx - cx, gz - cz) - a)); let k = min(L, 3) * .32 - e * (go > 0 ? 1.25 : 1) - (go < 0 ? (S.car ? .25 : 1.1) : 0); if (L < .6) k -= 3; if (failed && go === old) k -= b === bar ? 3 : 1.2; if (go > 0 && this.pulls < 2 && this.gap < S.hl + 1.6 && b === 0) k -= 1; if (k > best) { best = k; this.go = go; this.bar = b; this.run = max0(L - .35) } }
    if (best < -3.4 && !S.car && this.pulls % 3 === 1) { this.foot = 1.6; this.run = .4; this.go = 0 } else if (best < -3.4) { this.go = failed && old ? -old : this.pulls % 2 ? 1 : -1; this.bar = [1, 0, -1][this.pulls % 3]; this.run = 1.6 } this.t = .5 + this.run * .75; this.still = 0; return true
  }
  /** How deep a vehicle standing there would be in something: three circles along its length. */
  private touch(x: number, z: number, a: number, S: Size, near: Things, t: number) { let q = 0; const f = S.hl - S.hw, n = sin(a), c = cos(a), R = S.hw * .94; for (let i = -1; i <= 1; i++) { const px = x + n * f * i, pz = z + c * f * i; Q.x = px; Q.z = pz; if (this.place.collide(Q, R)) q = max(q, hypot(Q.x - px, Q.z - pz)); if (near.n && near.hit(px, pz, R - .2, t) >= 0) q = max(q, .4) } return q }

  /** Looks along the line, and beside it when something is in the way. */
  private look(r: Ride, S: Size, T: Track, near: Things, w: number, wild: boolean) {
    const reach = clamp(5 + w * 1.75, 8, 34); let g = this.free(r, S, T, near, w, reach, 0, wild); let best = g >= reach ? 1e3 : g - abs(this.aim) * .15, bo = 0, bg = g, bv = this.hitV, bw = this.hitW
    if (g < reach) for (let q = 1; q < SIDES.length; q++) { const o = SIDES[q]; g = this.free(r, S, T, near, w, reach, o, wild); const k = min(g, reach) - abs(o) * .6 - abs(o - this.aim) * .7; if (k > best + .4) { best = k; bo = o; bg = g; bv = this.hitV; bw = this.hitW } }
    this.aim = bo; this.gap = bg < reach ? bg : 99; this.gapV = bv; this.what = bg < reach ? bw : -1
  }
  private hitV = 0; private hitW = -1
  /** Metres we can drive at a sideways shift before we touch something. */
  private free(r: Ride, S: Size, T: Track, near: Things, w: number, reach: number, o: number, wild: boolean) {
    const P = this.place, half = S.hw + .04, slide = 2.5 + w * .75; let d = -hypot(T.x[T.i] - r.x, T.z[T.i] - r.z) * .3, last = S.hl * .5; this.hitV = 0; this.hitW = -1
    for (let j = T.i; j < T.n - 1; j++) {
      const dx = T.x[j + 1] - T.x[j], dz = T.z[j + 1] - T.z[j], l = hypot(dx, dz) || 1; d += l; if (d < last) continue; if (d > reach) return reach; last = d + (w > 8 ? 1.6 : 1.1)
      const q = lerp(this.side, o, clamp(d / slide)), x = T.x[j + 1] + (dz / l) * q, z = T.z[j + 1] - (dx / l) * q, k = near.hit(x, z, half, min(2.2, d / max(w, 4))); if (k >= 0) { this.hitW = k; this.hitV = max(0, ((near.s[k] * dx + near.c[k] * dz) / l) * near.v[k]); return d }
      if (abs(q) > .3 || !T.sure) { Q.x = x; Q.z = z; if (P.collide(Q, half)) return d; if (S.car && abs(q) > .3) { const e = P.road(x, z).d; if (e > (wild ? 2.6 : -.2)) return d } }
    } return reach
  }
}

/** Nothing solid within r of the straight line between two points? */
export function corridor(place: Place, ax: number, az: number, bx: number, bz: number, r: number) { const d = hypot(bx - ax, bz - az), n = Math.ceil(d / max(.5, r)); for (let i = 1; i < n; i++) { Q.x = lerp(ax, bx, i / n); Q.z = lerp(az, bz, i / n); if (place.collide(Q, r)) return false } return true }
/** Can somebody see from a to b? Something thinner than a step is only a pole. */
export function sight(place: Place, ax: number, az: number, bx: number, bz: number) { const d = hypot(bx - ax, bz - az), n = floor((d - 1.2) / .7); let run = 0; for (let i = 1; i <= n; i++) { const k = (.6 + i * .7) / d; Q.x = lerp(ax, bx, k); Q.z = lerp(az, bz, k); if (place.collide(Q, .06)) { if (++run > 1) return false } else run = 0 } return true }
/** Where does this passage come out? Feels its way along the walls until it reaches a street a car can use. */
export function wayOut(place: Place, streets: Streets, x: number, z: number, a: number, out: Loc, far = 80) {
  for (let d = 0; d < far; d += 1.5) { let ok = false; for (const t of [0, .3, -.3, .65, -.65, 1.1, -1.1]) { Q.x = x + sin(a + t) * 1.5; Q.z = z + cos(a + t) * 1.5; if (!place.collide(Q, .33)) { a += t; ok = true; break } } if (!ok) break; x += sin(a) * 1.5; z += cos(a) * 1.5; if (d > 4 && place.road(x, z).d < .3 && streets.locate(x, z, true, null, out, 7)) return true } return streets.locate(x, z, true, null, out, 120)
}
