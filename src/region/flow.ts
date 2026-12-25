import { clamp, lerp } from '../util'
import { Around, type Town } from './around'
/* ------------------------------------------------------------------ *
 *  FLOW: how many vehicles belong on which piece of lane right now.    *
 *  By road, by what stands beside it, by the hour, and by what the     *
 *  player can come across in the next moments: the faster he goes the  *
 *  further ahead. traffic.ts sends vehicles where some are missing     *
 *  and fetches them where there are too many, always unseen.           *
 * ------------------------------------------------------------------ */
type Lane = { x: number[]; z: number[]; tx: number[]; tz: number[]; ds: number; len: number; vmax: number; road: { id: string; kind: string; oneway?: boolean }; ring: boolean; car: boolean }
export type Bit = { l: Lane; s0: number; s1: number; x: number; z: number; /** vehicles per metre at the busiest hour */ k: number; /** shops and homes near by */ shops: number; homes: number; sure: boolean; /** 0..1: how likely the player is to come across it */ rel: number; want: number; /** put here when everything was set up at once */ got: number; /** nobody could be sent here a moment ago: not before this time again */ no: number }
/** All pieces of one lane that lie in reach. */
type Sum = { want: number; have: number; seen: number }
const hyp = Math.hypot, CELL = 125, BIT = 60
/** Vehicles per metre of lane: open country, and a street full of shops. Two lanes of 100 m are what one sees ahead. */
const RATE: Record<string, [number, number]> = { main: [.031, .096], street: [.0112, .042], hill: [.011, .042], lane: [.0045, .0075] }
/** The day of the road: the market before dawn, school and work, a slow noon, the way home, food in the evening, and after eleven the last ones. */
const DAY: [number, number][] = [[0, .16], [3, .1], [4.3, .24], [5.5, .5], [6.5, .95], [8, 1], [9.5, .95], [12, .95], [14, .86], [15.5, .95], [17, 1], [18.5, 1], [20, .92], [21.3, .84], [22.3, .5], [23.2, .3], [24, .16]]
export const hourly = (h: number) => { h = ((h % 24) + 24) % 24; let i = 1; while (i < DAY.length - 1 && DAY[i][0] < h) i++; const [a, p] = DAY[i - 1], [b, q] = DAY[i]; return lerp(p, q, clamp((h - a) / (b - a))) }
const O = { shops: 0, homes: 0, sure: true }
export class Flow {
  private cells = new Map<number, Bit[]>(); private of = new Map<Lane, Bit[]>(); private sums = new Map<Lane, Sum>(); private lx = 1e9; private lz = 1e9; private lt = -9; private around: Around
  /** everything in reach */ bits: Bit[] = []; /** vehicles that belong in reach, and those that are there */ total = 0; there = 0; /** the road he is on */ road = ''; /** 0..1: he will meet nobody on it for a while */ thirst = 0; /** share of those on it before him that he really sees: between walls and round bends it takes more of them */ sight = 1; /** about how many of them he sees */ shown = 2; /** 0..1: fewer while they only stand in line */ ease = 1
  constructor(lanes: Lane[], town: Town, private hour: () => number) {
    this.around = new Around(town); for (const l of lanes) this.join(l)
  }
  /** One more lane, whenever it is there. */
  join(l: Lane) { const n = Math.max(1, Math.round(l.len / BIT)), own: Bit[] = []; for (let k = 0; k < n; k++) { const s0 = (l.len * k) / n, s1 = (l.len * (k + 1)) / n, i = Math.min(l.x.length - 1, Math.round((s0 + s1) / 2 / l.ds)), b: Bit = { l, s0, s1, x: l.x[i], z: l.z[i], k: 0, shops: 0, homes: 0, sure: false, rel: 0, want: 0, got: 0, no: 0 }, c = this.key(b.x, b.z), o = this.cells.get(c); own.push(b); o ? o.push(b) : this.cells.set(c, [b]) } this.of.set(l, own) }
  /** How many shops and homes stand near this place. */
  round(x: number, z: number) { return this.around.at(x, z, O) }
  private key(x: number, z: number) { return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL) }
  private judge(b: Bit) {
    const q = this.around.at(b.x, b.z, O), r = RATE[b.l.road.kind] ?? RATE.street, a = clamp(q.shops / 11 * .85 + Math.min(1, q.homes / 14) * .1); b.shops = q.shops; b.homes = q.homes; b.sure = q.sure; if (q.shops > 3 && !b.l.ring) b.l.vmax = Math.min(b.l.vmax, 7.2) /* people look for a place, others step out: nobody hurries past shops */; b.k = lerp(r[0], r[1], a) * (b.l.road.oneway ? (b.l.car ? .9 : .7) : 1) /* side by side with others that go the same way */
  }
  /** Does a lane run closer than r to this place? */
  near(x: number, z: number, r: number) { const a = Math.floor(x / CELL), c = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = c - 1; j <= c + 1; j++) for (const b of this.cells.get(i * 4096 + j) ?? []) { if (Math.abs(b.x - x) > BIT || Math.abs(b.z - z) > BIT) continue; const l = b.l, e = Math.min(l.x.length - 1, Math.ceil(b.s1 / l.ds)); for (let k = Math.floor(b.s0 / l.ds); k <= e; k++) if (hyp(l.x[k] - x, l.z[k] - z) < r) return true } return false }
  /** Which piece of its lane something is on. */
  bitAt(l: unknown, s: number) { const B = this.of.get(l as Lane); return B && B[clamp(Math.floor((s / (l as Lane).len) * B.length), 0, B.length - 1)] }
  /** What lies in reach of the player, who moves with (vx, vz). */
  look(t: number, x: number, z: number, vx: number, vz: number) {
    if (hyp(x - this.lx, z - this.lz) < 12 && t - this.lt < .6 && t >= this.lt) return; this.lx = x; this.lz = z; this.lt = t; for (const b of this.bits) b.rel = b.want = 0; this.bits.length = 0; this.sums.clear(); this.total = 0
    const v = hyp(vx, vz), lead = v > 2.5 ? clamp(v * 8, 0, 200) : 0, ux = v > .1 ? vx / v : 0, uz = v > .1 ? vz / v : 0, R = 440, day = hourly(this.hour()) * this.ease, cx = x + ux * lead * .5, cz = z + uz * lead * .5, far = R + lead * .5, n = Math.ceil((far + 40) / CELL), on = (this.road = this.under(x, z)), i0 = Math.floor(cx / CELL), j0 = Math.floor(cz / CELL)
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) for (const b of this.cells.get(i * 4096 + j) ?? []) {
      const dx = b.x - x, dz = b.z - z, f = dx * ux + dz * uz, e = clamp(f, 0, lead), d = hyp(dx - ux * e, dz - uz * e); if (d > R) continue; b.rel = (d < 150 ? 1 : d < 280 ? lerp(1, .42, (d - 150) / 130) : lerp(.42, .12, (d - 280) / (R - 280))) * (lead > 40 && f < -25 ? .4 : 1) * (!on || b.l.road.id === on || (f > 0 && Math.abs(dx * uz - dz * ux) < 22 + f * .1) /* the same street goes on under another name */ || d < 45 ? 1 : b.sure && b.shops + b.homes < 4 ? .55 : d < 90 ? .7 : .34) /* round the corner: he sees them only when they come out, except over open fields */ * (b.l.road.kind === 'lane' && b.l.road.id !== on ? (d < 60 ? .8 : d < 130 ? .4 : .1) : 1) /* and into an alley only from its mouth */; if (!b.sure) this.judge(b)
      b.got = 0; b.want = b.l.ring ? 0 : b.k * (b.s1 - b.s0) * day * b.rel; if (on && b.l.road.id === on) { if (this.shown < 1.4) b.want *= clamp(.75 / this.sight, 1, 2.6); if (this.thirst && f > 100) b.want += this.thirst * .4 } this.bits.push(b); this.total += b.want; let s = this.sums.get(b.l); if (!s) this.sums.set(b.l, (s = { want: 0, have: 0, seen: 0 })); s.want += b.want
    }
  }
  /** The road he is on. */
  private under(x: number, z: number) { let d = 34, id = ''; const a = Math.floor(x / CELL), c = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = c - 1; j <= c + 1; j++) for (const b of this.cells.get(i * 4096 + j) ?? []) if (hyp(b.x - x, b.z - z) < d) { d = hyp(b.x - x, b.z - z); id = b.l.road.id } return id }
  /** When there are not enough to go round, those far away are missed first. */
  thin(most: number) {
    if (this.total <= most) return; let near = 0; for (const b of this.bits) if (b.rel > .75) near += b.want; const k = Math.min(1, (most * .8) / Math.max(near, .01)), f = Math.min(1, (most - near * k) / Math.max(this.total - near, .01)); for (const s of this.sums.values()) s.want = 0; this.total = 0; for (const b of this.bits) { b.want *= b.rel > .75 ? k : f; this.sums.get(b.l)!.want += b.want; this.total += b.want }
  }
  /** Where they all are. */
  count(M: readonly { path: unknown; s: number }[], laneOf: (m: never) => unknown) { this.there = 0; for (const s of this.sums.values()) s.have = 0; for (const m of M) { const s = this.sums.get(laneOf(m as never) as Lane); if (s) { s.have++; this.there++ } } }
  add(l: unknown, n: number) { const s = this.sums.get(l as Lane); if (s) { s.have += n; this.there += n } }
  /** How many are missing on this lane; negative: too many. */
  need(l: unknown) { const s = this.sums.get(l as Lane); return s ? s.want - s.have : -9 }
  /** Pieces where somebody is missing, and how badly. */
  gaps(o: { b: Bit; w: number }[], t: number, /** everything is set up at once: each piece gets its own */ all = false) { o.length = 0; let sum = 0; for (const b of this.bits) { if (b.want <= 0 || b.no > t) continue; const s = this.sums.get(b.l)!, n = s.want - s.have; if (n < (all ? -.3 : .15)) continue; const w = all ? Math.max(.01, b.want - b.got) * (.3 + b.rel) : (b.want / s.want) * Math.min(9, n + .4) * (n > .5 ? 2 : 1) * (.4 + .6 * b.rel); o.push({ b, w }); sum += w } return sum }
  /** How much a lane draws those who can choose at a junction: busy roads more, and most of all those that have too few. */
  pull(l: Lane) { const B = this.of.get(l), b = B?.[B.length >> 1]; if (!b) return .1; if (!b.k) this.judge(b); const s = this.sums.get(l); return b.k * (l.road.kind === 'lane' ? .5 : 1) * (s ? clamp((s.want + .4) / (s.have + .4), .25, 6) : 1) }
}
