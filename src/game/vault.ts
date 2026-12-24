import type { Person } from '../people'
import type { Car, Model } from '../vehicles'
import type { Actor, Bus, People, Ride } from './types'
import { V3, clamp, lerp, smooth, v3 } from '../util'
import { CHAN, moves, strike } from './poses'

/* ------------------------------------------------------------------ *
 *  VAULT: over a fence, onto a table, up a wall.                      *
 *  Finder looks at what is really drawn ahead and says what a healthy *
 *  person would do there. Vault then moves one body along that plan:  *
 *  a hand on the top, legs over, knees that take the landing.         *
 *  Lengths in metres, heights above the feet at the start, angles in  *
 *  degrees, s = metres along the way, side = metres to the left.      *
 * ------------------------------------------------------------------ */
type XZ = { x: number; z: number }
export type Shape = { tall(x: number, z: number, r: number, from: number): number; floor(x: number, z: number, top: number): number; ray(o: V3, d: V3, max: number): number; push(p: XZ, y: number, r: number, low?: number): boolean }
/** Pushes a round body out of obstacles that are higher than `over`. */
export type Walls = (p: XZ, r: number, over: number) => boolean
/** STEP: feet get this high without help. HOP: over it in one go, on one hand. TOP: as high as anybody can climb. */
/** PERCH: standing on a seat or a wall, its back or railing comes a little higher than a step without pushing you off. */
export const PERCH = .58, STEP = .46, HOP = 1.15, TOP = 2.1
export type Plan = {
  on: boolean; /** pulled up with both hands instead of swung over on one */ climb: boolean; x: number; y: number; z: number; /** heading */ a: number
  /** near and far edge, and the landing */ s0: number; s1: number; end: number
  /** height of the thing, height of the landing, both seen from the feet */ h: number; to: number; /** the ground right in front of it, where you take off: lower or higher than the feet on a slope */ dip: number; /** the ground on the way there, in quarters */ way: number[]
  /** where the hands go: along, up */ handL: [number, number]; handR: [number, number]
}
/** Nobody is held up longer than this, seconds. */
const LONG = 1.38
const { sin, cos, hypot, abs, max, min, PI, atan2, ceil } = Math, UP = v3(0, 1, 0), o = v3(), P: XZ = { x: 0, z: 0 }, Q: XZ = { x: 0, z: 0 }, D = PI / 180
/** Bonnet, roof and boot of cars that stand still: somewhere to climb onto. Heights are read once from the shape of each kind of car. */
export class Tops {
  private maps = new Map<Model, { n: number; m: number; y: Float32Array }>(); private cars: Car[] = []; private n = 0
  /** `list`: vehicles near a spot. */
  constructor(private list: (x: number, z: number, r: number, into: Ride[]) => void) {}
  private rides: Ride[] = []
  /** Once per step, around the player. */
  gather(x: number, z: number) { this.rides.length = 0; this.list(x, z, 6, this.rides); this.n = 0; for (const r of this.rides) if (r.car && abs(r.speed) < .4 && r.car.g.visible) this.cars[this.n++] = r.car }
  get any() { return this.n > 0 }
  warm(models: Iterable<Model>) { for (const m of models) this.map(m) }
  private map(k: Model) {
    let q = this.maps.get(k); if (q) return q; const n = ceil(k.spec.W / GRID) + 1, m = ceil(k.spec.L / GRID) + 1, y = new Float32Array(n * m).fill(-9); q = { n, m, y }; this.maps.set(k, q)
    for (const g of [k.paint, k.trim, k.glass]) { const a = g.attributes.position, I = g.index, c = I ? I.count : a.count; for (let i = 0; i < c; i += 3) { const [p, r, s] = [0, 1, 2].map(e => (I ? I.getX(i + e) : i + e)), ax = a.getX(p), az = a.getZ(p), bx = a.getX(r) - ax, bz = a.getZ(r) - az, ex = a.getX(s) - ax, ez = a.getZ(s) - az, d = bx * ez - ex * bz; if (abs(d) < 1e-7) continue; const w = ((n - 1) * GRID) / 2, l = ((m - 1) * GRID) / 2, i0 = max(0, ceil((min(ax, ax + bx, ax + ex) + w) / GRID)), i1 = min(n - 1, (max(ax, ax + bx, ax + ex) + w) / GRID), j0 = max(0, ceil((min(az, az + bz, az + ez) + l) / GRID)), j1 = min(m - 1, (max(az, az + bz, az + ez) + l) / GRID)
      for (let u = i0; u <= i1; u++) for (let v = j0; v <= j1; v++) { const x = u * GRID - w - ax, z = v * GRID - l - az, e = (x * ez - ex * z) / d, f = (bx * z - x * bz) / d; if (e < -.001 || f < -.001 || e + f > 1.001) continue; const h = a.getY(p) + (a.getY(r) - a.getY(p)) * e + (a.getY(s) - a.getY(p)) * f; if (h > y[u * m + v]) y[u * m + v] = h } } }
    return q
  }
  /** Top of a car on this spot, or -Infinity. */
  at(x: number, z: number) {
    let best = -Infinity; for (let i = 0; i < this.n; i++) { const c = this.cars[i], e = c.g.matrixWorld.elements, dx = x - e[12], dz = z - e[14], s = c.m.spec; if (abs(dx) > s.L || abs(dz) > s.L) continue; const lx = dx * e[0] + dz * e[2], lz = dx * e[8] + dz * e[10], q = this.map(c.m), u = Math.round(lx / GRID + (q.n - 1) / 2), v = Math.round(lz / GRID + (q.m - 1) / 2); if (u < 0 || v < 0 || u >= q.n || v >= q.m) continue; const h = q.y[u * q.m + v]; if (h < 0) continue; best = max(best, e[13] + e[1] * lx + e[5] * h + e[9] * lz) } return best
  }
  tall(x: number, z: number, r: number) { if (!this.n) return -Infinity; let y = this.at(x, z); for (let i = 0; i < 4; i++) y = max(y, this.at(x + (i < 2 ? r : -r), z + (i % 2 ? r : -r))); return y }
}
const GRID = .1
const DS = .06, NS = 72, T = new Float32Array(NS), F = new Float32Array(NS)

export class Finder {
  /** Vehicles and people at a landing: true when there is no room. */ taken: ((x: number, z: number, r: number, y: number) => boolean) | null = null
  /** Cars that stand about, when there are any. */ cars: Tops | null = null
  /** Round things near by that came after the town was drawn. Those with a `top` (parked scooters) can be crossed. */ loose: readonly { x: number; z: number; r: number; top?: number }[] = []
  private tall(x: number, z: number, r: number, from: number) { const y = this.space.tall(x, z, r, from), c = this.cars ? this.cars.tall(x, z, r) : -Infinity; let t = c > from + STEP ? max(y, c) : y; for (const q of this.loose) if (q.top !== undefined && q.top > t && q.top > from + STEP && hypot(q.x - x, q.z - z) < q.r + r * .5) t = q.top; return t }
  constructor(private space: Shape, private ground: (x: number, z: number, near: number) => number, private walls: Walls) {}
  /** Room for somebody standing with the feet at y? */
  room(x: number, z: number, y: number, r = .25) {
    Q.x = x; Q.z = z; this.walls(Q, .26, y + (r < .2 ? PERCH : STEP)); if (hypot(Q.x - x, Q.z - z) > .035) return false; this.space.push(Q, y, r); if (hypot(Q.x - x, Q.z - z) > .035) return false
    return this.space.ray(o.set(x, y + .32, z), UP, 1.5) > 1.42 && !this.taken?.(x, z, .3, y) && !(this.cars && this.cars.tall(x, z, .2) > y + STEP)
  }
  /** A gap between walls where one fits in but does not get out again? */
  private pocket(x: number, z: number, y: number, a: number) {
    for (let k = 0; k < 8; k++) { const w = a + (k * PI) / 4, u = x + sin(w) * .42, v = z + cos(w) * .42, g = this.ground(u, v, y); if (g > y - 1.5 && this.room(u, v, g)) return false } const s = [T.slice(), F.slice()], p = this.look(x, y, z, a + PI, .7, 0, TOP, true, true); T.set(s[0]); F.set(s[1]); return !p
  }
  /** Does something hold the legs of a person here, although what is drawn right on this spot is low (a seat with a back)? */
  private held(x: number, z: number, y: number) { Q.x = x; Q.z = z; return this.walls(Q, .1, y + STEP) }
  /** Metres until something higher than a step, or -1. T and F are filled up to there. */
  private meet(x: number, y: number, z: number, a: number, far: number, r = .1) {
    const sn = sin(a), cs = cos(a); const g0 = y; let g = y; for (let i = 0, s = 0; s <= far; i++, s = i * DS) { const px = x + sn * s, pz = z + cs * s; g = this.ground(px, pz, g); if (this.tall(px, pz, r, g) > g + STEP + .004 || this.held(px, pz, g0)) return s } return -1
  }
  /** What is there to get over or onto, going from x, z (feet at y) towards a, at speed v? null: nothing, or nothing a person could manage. */
  look(x: number, y: number, z: number, a: number, reach: number, v = 0, most = TOP, turned = false, back = false): Plan | null {
    const g0 = min(y, this.ground(x, z, y)), hit = this.meet(x, g0, z, a, reach); if (hit < 0) return null
    if (!turned) { // take it a little more squarely than you came
      const sn = sin(a), cs = cos(a), w = .22, l = this.meet(x + cs * w, g0, z - sn * w, a, reach + .9), r = this.meet(x - cs * w, g0, z + sn * w, a, reach + .9); if (l >= 0 && r >= 0) { const t = atan2(r - l, w * 2); if (abs(t) > 65 * D) return null; if (abs(t) > 28 * D) { const b = a + Math.sign(t) * (abs(t) - 24 * D), p = this.look(x, y, z, b, reach / cos(24 * D) + .1, v, most, true); if (p) return p } } }
    const sn = sin(a), cs = cos(a), at = (s: number, side = 0) => { P.x = x + sn * s + cs * side; P.z = z + cs * s - sn * side; return P }
    // the shape of it: heights along the way until there is room for a body behind it
    let g = g0, h = -1e9, first = -1, last = -1, n = 0; for (; n < NS; n++) { const s = max(0, hit - .06) + n * DS, q = at(s); g = this.ground(q.x, q.z, g); const t = this.tall(q.x, q.z, .12, g), u = t > g + STEP || this.held(q.x, q.z, g0); T[n] = max(t, g); F[n] = g; if (u) { if (first < 0) first = n; last = n } else if (first >= 0 && (n - last) * DS > .46) break }
    if (first < 0) return null; const base = max(0, hit - .06), s0 = base + first * DS + .1, s1 = max(s0 + .02, base + last * DS - .1); for (let i = first; i <= last; i++) { const q = at(base + i * DS); h = max(h, T[i], (base + i * DS - s0 < 1.4) ? this.tall(q.x, q.z, .2, F[i]) : -1e9) }
    const open = (to: number, top: number) => { for (let s = .1; s < to; s += .22) { const q = at(s); Q.x = q.x; Q.z = q.z; this.walls(Q, .16, top + .06); if (hypot(Q.x - q.x, Q.z - q.z) > .04) return false } return true }
    const hand = (side: number, top: number): [number, number] => { let best = -1e9, bs = (s0 + s1) / 2; const e = min(s1, s0 + .4) + .1; for (let s = s0 - .12; s <= e; s += .035) { const q = at(s, side), t = this.tall(q.x, q.z, .035, F[first]); if (t < top + .06 && t > best + .05) { best = t; bs = s } } return best > top - .5 ? [min(bs + .035, max(bs, s1)), best - y] : [(s0 + min(s1, s0 + .2)) / 2, top - y] }
    const thick = s1 - s0; let free = n < NS && open(s1 + .3, h); if (n < NS) for (let k = h + .08; !free && k < h + .5; k += .08) if (open(s1 + .3, k)) { h = k; free = true } /* right beside a post that is a little higher than the rail */ const near = at(max(0, s0 - .3)), foot = clamp(this.ground(near.x, near.z, y), y - .6, y + STEP), dip = foot - y, up = h - foot, way = [0, .25, .5, .75, 1].map(f => { const q = at(max(0, s0 - .3) * f); return f ? (f < 1 ? clamp(this.ground(q.x, q.z, y) - y, -.6, STEP) : dip) : 0 })
    if (free && up <= most && up > -.2 && thick < (up > HOP ? .95 : 1.35)) for (const e of [up > HOP ? .62 : clamp(.34 + v * .23, .62, 1.75), .95, .62, .5, .38, .78]) { const s = s1 + e, q = at(s), lx = q.x, lz = q.z, gy = this.ground(lx, lz, F[n - 1]); if (e > 1) { const m = at(s1 + e * .55); if (!this.room(m.x, m.z, this.ground(m.x, m.z, F[n - 1]))) continue } if (gy < y - 3.2 || !this.room(lx, lz, gy) || (!back && this.pocket(lx, lz, gy, a))) continue; return { on: false, climb: up > HOP, x, y, z, a, s0, s1, end: s, h: h - y, to: gy - y, dip, way, handL: hand(.24, h), handR: hand(-.24, h) } }
    // a raised floor behind a railing (a terrace, the deck of the big wheel): over the railing, onto the floor
    for (const e of [1, .75, 1.3]) {
      const q = at(s0 + e), px = q.x, pz = q.z, fy = this.ground(px, pz, y + most - STEP); if (fy < foot + .15 || fy > foot + 1.5 || !this.room(px, pz, fy)) continue; let i0 = -1, i1 = -1, top = fy; for (let i = 0; i * DS < e + .1; i++) { const c = at(s0 - .1 + i * DS), k = this.tall(c.x, c.z, .12, fy - .1); if (k > fy + STEP || this.held(c.x, c.z, fy)) { if (i0 < 0) i0 = i; i1 = i; top = max(top, k) } } if (i0 < 0) break
      const b = s0 + i1 * DS - .2, end = b + .5; if (top <= fy + .1 || i1 * DS > .85) continue; for (let i = 0; i < 6 && !open(end, top); i++) top += .08; if (top > foot + most || !open(end, top)) continue; const c = at(end); if (!this.room(c.x, c.z, fy)) continue; return { on: false, climb: top - foot > HOP, x, y, z, a, s0, s1: max(b, s0 + .02), end, h: top - y, to: fy - y, dip, way, handL: hand(.24, top), handR: hand(-.24, top) }
    }
    // no way down on the other side: is the top itself a place to stand?
    for (const e of [.42, .3, .56]) { const s = s0 + e, q = at(s), px = q.x, pz = q.z, fy = this.ground(px, pz, y + most - STEP); if (fy < foot + .15 || fy > foot + most || !this.room(px, pz, fy, .15)) continue; let lip = fy; for (let t = s0 - .04; t < s; t += .08) { const c = at(t); lip = max(lip, this.tall(c.x, c.z, .1, g0)) } if (lip > fy + .4 || lip > foot + most || !open(s, max(lip, fy + PERCH - .06))) continue; return { on: true, climb: lip - foot > HOP, x, y, z, a, s0, s1, end: s, h: lip - y, to: fy - y, dip, way, handL: hand(.22, lip), handR: hand(-.22, lip) } }
    return null
  }
}

/** A line through points that never overshoots. */
class Line {
  private t: number[]; private v: number[]; private m: number[]
  constructor(...k: [number, number][]) {
    this.t = []; this.v = []; for (const [t, v] of k) { this.t.push(this.t.length ? max(t, this.t[this.t.length - 1] + 1e-3) : t); this.v.push(v) } const n = k.length, d = (i: number) => (this.v[i + 1] - this.v[i]) / (this.t[i + 1] - this.t[i])
    this.m = k.map((_, i) => { const a = i ? d(i - 1) : d(0), b = i < n - 1 ? d(i) : d(n - 2); return a * b <= 0 || !i || i === n - 1 ? (i && i < n - 1 ? 0 : a) : Math.sign(a) * min(abs(a + b) / 2, 3 * min(abs(a), abs(b))) })
  }
  at(q: number) { const { t, v, m } = this, n = t.length; if (q <= t[0]) return v[0]; if (q >= t[n - 1]) return v[n - 1]; let i = 0; while (t[i + 1] < q) i++; const h = t[i + 1] - t[i], u = (q - t[i]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * v[i + 1] + (u3 - u2) * h * m[i + 1] }
}
type Limb = { s: Line; y: Line; side: Line; /** foot: toes up, degrees. hand: how much it holds on, 0..1 */ k: Line }

/** One body on its way over something. */
export class Vault {
  x = 0; y = 0; z = 0; t = 0; len = 1; speed = 0; done = false; /** ends on one foot and runs on */ run = false; /** the hand has just taken hold: for the sound */ slap = false
  private root: Line; private rise: Line; private hip: Line; private lat: Line; private lean: Line; private roll: Line; private turn: Line; private bend: Line; private head: Line; private spread: Line; private hl: Limb; private hr: Limb; private fl: Limb; private fr: Limb; private arm: Line; private grab: number; private c: number; private sn: number; private cs: number
  /** `v`: speed on arrival. `slow`: 1 for the player, more for people who are less good at it. */
  constructor(readonly me: Person, readonly plan: Plan, v: number, private slow = 1) {
    const p = plan, k = (this.c = me.g.scale.y || 1), H = p.h, L = p.to, E = p.end, B = p.dip, N = H - B /* how high it is from where you take off */, part = (f: number) => B + N * f, S = max(.05, p.s0 - .3), G = (s: number) => { const q = clamp(s / S) * 4, i = min(3, Math.floor(q)); return lerp(p.way[i], p.way[i + 1], q - i) } /* ground at s, on the way to it */; this.sn = sin(p.a); this.cs = cos(p.a); this.x = p.x; this.y = p.y; this.z = p.z; const l = (...a: [number, number][]) => new Line(...a), one = (x: number) => l([0, x], [1, x]), up = .93 * k
    const HL = p.handL, HR = p.handR
    if (!p.on && !p.climb) { // one hand on the top, both legs past it on the right
      const fast = max(v, 2.5), over = v > 3 ? v * .88 : 2.35, tA = max(.17 + max(0, N - .55) * .16, (p.s0 - .16) / fast) * slow, drop = max(0, H + .3 * k - L - .72 * k), tB = tA + ((p.s1 - p.s0 + .3) / over + .04) * slow, tE = tB + max((E - p.s1 - .1) / over, Math.sqrt((2 * drop) / 11) * .92, .16), tX = (tA + tB) / 2, high = smooth(.5, .95, N), mid = (p.s0 + p.s1) / 2
      this.len = tE; this.run = true; this.grab = tA * .72; const top = max(H + .31 * k, up + B + .05)
      this.root = l([0, 0], [tA, p.s0 - .16], [tB, p.s1 + .14], [tE, E]); this.rise = l([0, 0], [tA * .33, G(S * .33)], [tA * .67, G(S * .67)], [tA, B], [tX, B + max(0, N - .1) * .4 + max(0, L - B) * .3], [tE, L])
      this.hip = l([0, up - .04], [tA * .3, up + G(S * .3) - .08], [tA, lerp(up + B, top, .8)], [tX, top], [tB, top - .05], [tE, L + .8 * k]); this.lat = l([0, 0], [tX, -.13 * high], [tE, 0])
      this.lean = l([0, 9], [tA, lerp(16, 26, high)], [tX, lerp(14, 34, high)], [tB, lerp(9, 18, high)], [tE, 13]); this.roll = l([0, 0], [tA, -11 * high], [tX, -25 * high], [tB, -15 * high], [tE, 0]); this.turn = l([0, 0], [tX, 10 * high], [tE, 0]); this.bend = l([0, 9], [tX, lerp(10, 16, high)], [tE, 15]); this.head = l([0, -8], [tX, -30 * high - 8], [tE, -14])
      const hold = smooth(.5, .68, N); this.hl = { s: one(HL[0]), y: one(HL[1]), side: one(.24), k: l([0, 0], [this.grab, hold], [tB - .01, hold], [tB + .13, 0]) }; this.hr = { s: one(0), y: one(0), side: one(0), k: one(0) }; this.arm = l([0, .2], [tX, 1], [tE, .35])
      this.fr = { s: l([0, .05], [tA * .28, .05], [tA, p.s0 - .02], [tX, mid + .32], [tB, p.s1 + .52], [tE - .05, E + .1], [tE, E + .1]), y: l([0, 0], [tA * .28, G(.05) + .02], [tA * .92, H + .1], [tX, H + .13], [tB, lerp(L, H, .62)], [tE - .04, L], [tE, L]), side: l([0, -.1], [tA, -.2 - .1 * high], [tX, -.2 - .16 * high], [tB, -.14], [tE, -.09]), k: l([0, 0], [tA * .5, -30], [tX, 5], [tB, 10], [tE, 0]) }
      this.fl = { s: l([0, -.12], [tA * .55, .12], [tA, p.s0 - .3], [tX, mid - .16], [tB, p.s1 + .1], [tE, E - .22]), y: l([0, 0], [tA * .5, G(.12)], [tA, part(.72)], [tX, H + .12], [tB, H + .1], [tE, L + .3]), side: l([0, .1], [tA, .02], [tX, -.02 - .1 * high], [tB, -.04], [tE, .08]), k: l([0, 0], [tA * .6, -44], [tX, -30], [tB, -14], [tE, -34]) }
    } else if (!p.on) { // up on both hands, legs over the edge, down on the other side
      const tJ = .1 * slow, tG = (.24 + min(.1, max(0, p.s0 - .5) * .12)) * slow, tP = tG + lerp(.2, .36, smooth(1.15, 2.1, N)) * slow, tO = tP + (.2 + (p.s1 - p.s0) * .18) * slow, fall = max(.05, H + .3 * k - L - .68 * k), tE = tO + min(.5, Math.sqrt((2 * fall) / 11)), mid = (p.s0 + p.s1) / 2, wall = p.s0 - .05, hang = max(up + B, H - .9 * k)
      this.len = tE; this.grab = tG; this.root = l([0, 0], [tG, p.s0 - .3], [tP, p.s0 - .16], [tO, mid + .16], [tE, E]); this.rise = l([0, 0], [tG * .4, G(S * .4)], [tG * .75, G(S * .75)], [tG, B], [tP, part(.42)], [tO, B + lerp(N, max(0, L - B), .35) * .8], [tE, L])
      this.hip = l([0, up - .03], [tJ, up + G((S * tJ) / tG) - .13], [tG, hang], [tP, H + .14 * k], [tO, H + .3 * k], [tE, L + .7 * k]); this.lat = l([0, 0], [tP, -.04], [tO, -.1], [tE, 0]); this.lean = l([0, 8], [tG, 3], [tP, 50], [tO, 30], [tE, 24]); this.roll = l([0, 0], [tG, 0], [tP, -12], [tO, -24], [tE, 0]); this.turn = l([0, 0], [tP, 4], [tO, 14], [tE, 0]); this.bend = l([0, 8], [tG, 2], [tP, 14], [tO, 14], [tE, 20]); this.head = l([0, 6], [tG, 18], [tP, -34], [tO, -26], [tE, -14])
      this.hl = { s: one(HL[0]), y: one(HL[1]), side: one(.22), k: l([0, 0], [tG, 1], [tO + .02, 1], [tO + .15, 0]) }; this.hr = { s: one(HR[0]), y: one(HR[1]), side: one(-.2), k: l([0, 0], [tG, 1], [tP, 1], [tP + .1, 0]) }; this.arm = l([0, .3], [tP, .6], [tO, 1], [tE, .5])
      this.fr = { s: l([0, .02], [tG * .75, .06], [tG + .06, wall - .04], [tP - .05, wall], [tP + .1, p.s0 - .02], [tO, p.s1 + .3], [tE - .03, E + .06], [tE, E + .06]), y: l([0, 0], [tG * .7, G(.06)], [tG + .06, part(.36)], [tP - .05, part(.5)], [tP + .1, H + .1], [tO, H + .1], [tE - .03, L], [tE, L]), side: l([0, -.1], [tP, -.16], [tO, -.3], [tE, -.12]), k: l([0, 0], [tG * .8, -30], [tG + .08, 48], [tP - .05, 30], [tO, 0], [tE, 0]) }
      this.fl = { s: l([0, -.05], [tG * .9, .02], [tP, wall - .06], [tO - .05, mid - .05], [tO + .06, p.s1 + .12], [tE - .02, E - .1], [tE, E - .1]), y: l([0, 0], [tG * .85, G(.02)], [tP, part(.52)], [tO - .05, H + .09], [tO + .06, H + .06], [tE - .02, L], [tE, L]), side: l([0, .1], [tP, .06], [tO, -.06], [tE, .11]), k: l([0, 0], [tG, -36], [tP, 16], [tO, -16], [tE, 0]) }
    } else { // up onto it
      const c = p.climb, q = smooth(.5, 1, N), tA = max((c ? .24 : .14) * slow, (p.s0 - .3) / max(v, 2.4)), tU = tA + (c ? lerp(.3, .44, smooth(1.15, 2.1, N)) : lerp(.16, .26, q)) * slow, tE = tU + (c ? .34 : .26) * slow, hang = max(up + B, H - .9 * k), wall = p.s0 - .05
      this.len = tE; this.grab = tA; this.root = l([0, 0], [tA, p.s0 - .28], [tU, p.s0 + (c ? .02 : .06)], [tE, E]); this.rise = l([0, 0], [tA * .4, G(S * .4)], [tA * .75, G(S * .75)], [tA, B], [tU, lerp(B, L, .6)], [tE, L])
      this.hip = l([0, up - .04], [tA * .5, up + G(S * .5) - .1], [tA, c ? hang : up + B - .02], [tU, L + (c ? .42 : .6) * k], [tE, L + .88 * k]); this.lat = one(0); this.lean = l([0, 8], [tA, c ? 4 : 18 * q + 8], [tU, c ? 46 : 30 * q + 14], [tE, 5]); this.roll = l([0, 0], [tU, c ? -8 : 0], [tE, 0]); this.turn = one(0); this.bend = l([0, 8], [tA, c ? 2 : 14 * q + 6], [tU, 22 * q + 6], [tE, 4]); this.head = l([0, -4], [tA, c ? 16 : -14], [tU, -34], [tE, -4])
      const hold = c ? 1 : smooth(.6, .78, N); this.hl = { s: one(HL[0]), y: one(HL[1]), side: one(.2), k: l([0, 0], [tA, hold], [tU + .02, hold], [tU + .14, 0]) }; this.hr = { s: one(HR[0]), y: one(HR[1]), side: one(-.2), k: l([0, 0], [tA, hold], [tU - .02, hold], [tU + .1, 0]) }; this.arm = l([0, .3], [tU, .6], [tE, .25])
      this.fr = { s: l([0, .02], [tA * .6, .04], [tA + .06, c ? wall - .03 : p.s0 - .1], [tU - .04, c ? p.s0 + .1 : p.s0 + .2], [tU + .04, E + .04], [tE, E + .04]), y: l([0, 0], [tA * .5, G(.04)], [tA + .06, c ? part(.42) : part(.7)], [tU - .06, H + .1], [tU + .04, L], [tE, L]), side: l([0, -.1], [tU, -.15], [tE, -.11]), k: l([0, 0], [tA * .8, -26], [tA + .06, c ? 44 : 6], [tU, 0], [tE, 0]) }
      this.fl = { s: l([0, -.06], [tA + .02, .04], [tU, c ? wall : p.s0 - .12], [lerp(tU, tE, .5), p.s0 + .16], [tE - .02, E - .04], [tE, E - .04]), y: l([0, 0], [tA * .8, G(.03)], [tA, G(.04)], [tU, c ? part(.6) : part(.45)], [lerp(tU, tE, .5), L + .14], [tE - .02, L], [tE, L]), side: l([0, .1], [tE, .1]), k: l([0, 0], [tA, -20], [tU, c ? 30 : -46], [tE - .06, -8], [tE, 0]) }
    }
    { const c = p.climb ? .5 * this.len : 1; this.spread = p.climb ? l([0, 8], [this.grab, 30], [c, 44], [this.len, 8]) : one(8) } // knees go outwards past the wall, not into it
    moves.set(me, (c, _dt) => this.pose(c)); this.place(0)
  }
  private place(dt: number) { const p = this.plan, s = this.root.at(this.t), x = p.x + this.sn * s, z = p.z + this.cs * s; if (dt > 1e-3) this.speed = hypot(x - this.x, z - this.z) / dt; this.x = x; this.z = z; this.y = p.y + this.rise.at(this.t) }
  step(dt: number) { const was = this.t; this.t = min(this.len, this.t + dt * max(1, this.len / (LONG * this.slow))); this.slap = was < this.grab && this.t >= this.grab && this.hl.k.at(this.t) > .5; this.place(this.t - was > dt * .5 ? this.t - was : 0); if (this.t >= this.len) { this.done = true; this.y = this.plan.y + this.plan.to } return this }
  /** Let go in the middle of it (hit by something). */
  stop() { this.done = true; moves.delete(this.me) }

  private pose(c: Float32Array) {
    const { C, A, G, AL, ARR, LL, LR } = CHAN, t = this.t, k = this.c, r = this.root.at(t), y = this.rise.at(t), lean = this.lean.at(t), bend = this.bend.at(t), roll = this.roll.at(t)
    c[C.px] = this.lat.at(t) / k; c[C.py] = (this.hip.at(t) - y) / k - .93; c[C.pz] = 0; c[C.hp] = lean; c[C.hy] = this.turn.at(t); c[C.hr] = roll; c[C.sp] = bend * .55; c[C.cp] = bend * .45; c[C.sr] = -roll * .32; c[C.cr] = -roll * .1; c[C.cy] = -c[C.hy] * .8; c[C.np] = this.head.at(t); c[C.ny] = 0; c[C.nr] = -roll * .4
    const w = this.arm.at(t)
    for (const [b, h, s] of [[AL, this.hl, 1], [ARR, this.hr, -1]] as const) { const i = h.k.at(t); c[b] = 1; c[b + A.i] = i; c[b + A.r] = 1; c[b + A.x] = (s * h.side.at(t)) / k; c[b + A.y] = (h.y.at(t) - y) / k + .055; c[b + A.z] = (h.s.at(t) - r) / k - .075; c[b + A.fx] = -.12; c[b + A.fy] = -.28; c[b + A.fz] = 1; c[b + A.bx] = 0; c[b + A.by] = -1; c[b + A.bz] = -.28; c[b + A.p] = 40; c[b + A.g] = lerp(24, 44, i); c[b + A.u] = i * 1.5; c[b + A.a] = lerp(12, s < 0 ? -14 : 26, w); c[b + A.o] = lerp(14, s < 0 ? 62 : 34, w); c[b + A.t] = 8; c[b + A.e] = lerp(48, 36, w) }
    for (const [b, f, s] of [[LL, this.fl, 1], [LR, this.fr, -1]] as const) { c[b + G.X] = (s * f.side.at(t)) / k; c[b + G.Y] = (f.y.at(t) - y) / k; c[b + G.Z] = (f.s.at(t) - r) / k; c[b + G.P] = f.k.at(t); c[b + G.W] = 5; c[b + G.S] = this.spread.at(t) }
  }
}

/** Who is on the way over something right now: town.ts keeps them until they stand again. */
export const aloft = new WeakSet<Person>()
/** `by` of somebody whose host has let go in the middle of it. */
export const LANDING = 'lompat'
/** Long skirts and old knees go round by the gate. */
const ROUND = new Set(['ibu', 'nenek', 'kakek', 'sarung', 'pasar']), SKIRTS = new Set(['sma', 'pasangan'])
type Hop = { a: Actor; by: string | null; v: Vault | null; /** next look along the line */ t: number; /** go straight at the fence */ go: boolean; since: number; /** next try */ s: number; miss: number }
/** Neighbours and officers who are after you cross low fences too, slower than you do. Children never do, and whoever only strolls keeps to the gates. */
export class Hops {
  /** How much longer than you they take. */ slow = 1.35
  /** crossed so far, for tests */ count = 0
  private on: Hop[] = []; private fade: { p: Person; t: number }[] = []; private of = new WeakMap<Actor, Hop>(); private t = 0; private free = true
  constructor(private find: Finder, private walls: Walls, private ground: (x: number, z: number, near: number) => number, private ready: (x: number, z: number) => boolean, private give: (a: Actor) => void) {}
  private fit(a: Actor) { const l = a.p.look as Actor['p']['look'] & { kind?: string; age?: number }, k = l.kind ?? ''; return !l.kid && !l.sarong && !((l.age ?? 0) > 60) && !ROUND.has(k) && !(l.female && SKIRTS.has(k)) }
  /** Is a low fence all that is in the way to that point? Then the host walks them straight at it, and here they go over when they get there. */
  over(a: Actor, x: number, z: number) {
    let q = this.of.get(a); if (!q) this.of.set(a, (q = { a, by: null, v: null, t: 0, go: false, since: 0, s: 0, miss: this.fit(a) ? 0 : -1 })); if (q.v) return true; if (q.miss < 0) return false
    if (this.t >= q.t && this.free) { this.free = false; const was = q.go; q.go = this.line(a, x, z); q.t = this.t + (q.go ? .5 : this.shut ? 1.4 : .35); if (q.go && !was) { q.since = this.t; q.miss = 0 } } if (!q.go) return false
    if (this.t - q.since > 5) { q.go = false; q.t = this.t + 5; return false } if (this.t < q.s || a.v < .8) return true
    const w = atan2(x - a.x, z - a.z), e = abs(atan2(sin(w - a.p.heading), cos(w - a.p.heading))), reach = .6 + a.v * .2, sn = sin(w), cs = cos(w); if (e > .7) return true; let hit = false; for (let s = .3; s <= reach && !hit; s += .15) { P.x = a.x + sn * s; P.z = a.z + cs * s; hit = this.walls(P, .2, -1e9) } if (!hit) return true
    q.s = this.t + .12; const y = this.ground(a.x, a.z, a.p.g.position.y), p = this.good(this.find.look(a.x, y, a.z, w, reach + .1, a.v, HOP + .08)); if (!p) { if (++q.miss > 2) { q.go = false; q.miss = 0; q.t = this.t + 4 } return q.go }
    const b = a.p; q.v = new Vault(b, p, min(a.v, 3.6), this.slow); q.by = a.by; aloft.add(b); this.on.push(q); b.air = b.leap = true; b.rise = 4; b.vy = 0; b.toLand = 9; b.lookYaw = null; b.do('', 1, .1); return true
  }
  private good(p: Plan | null) { return p && !p.on && p.to > -1.5 && p.to < .6 ? p : null }
  /** the last line had a fence on it that nobody gets over */ private shut = false; private looked = 0
  /** Nothing in the way that is higher than a fence, but a fence there is, with room to land behind it. */
  private line(a: Actor, x: number, z: number) {
    const d = hypot(x - a.x, z - a.z), far = min(d - .3, 11); if (d < 1 || !this.ready(a.x, a.z)) return false; const sn = (x - a.x) / d, cs = (z - a.z) / d; let g = a.p.g.position.y, hit = -1, gy = g; this.shut = false
    for (let s = .3; s < far; s += .3) { const px = a.x + sn * s, pz = a.z + cs * s; P.x = px; P.z = pz; if (!this.walls(P, .27, -1e9)) { g = this.ground(px, pz, g); continue } if (!this.ready(px, pz)) return false; P.x = px; P.z = pz; if (this.walls(P, .27, g + HOP + .05)) return false; if (hit < 0) { hit = s; gy = g } }
    if (hit < 0) return false; if (this.t < this.looked) return false; this.looked = this.t + .1 /* a look is dear: ten a second for all of them together */; const s = max(0, hit - .5); this.shut = !this.good(this.find.look(a.x + sn * s, gy, a.z + cs * s, atan2(sn, cs), 1.2, 3.2, HOP + .08)); return !this.shut
  }
  /** After all hosts have moved their people. */
  update(dt: number) {
    this.t += dt; this.free = true; for (let i = this.on.length - 1; i >= 0; i--) {
      const q = this.on[i], v = q.v!, a = q.a, p = a.p, down = ((a as { down?: number }).down ?? 0) > 0, lost = down || (a.by !== q.by && a.by !== LANDING); if (!lost) { v.step(dt); a.x = v.x; a.z = v.z; a.v = v.speed; const e = v.plan.a - p.heading; p.heading += atan2(sin(e), cos(e)) * (1 - Math.exp(-dt * 14)); if (!v.done) continue }
      v.stop(); this.on.splice(i, 1); q.v = null; q.go = false; q.t = this.t + .3; aloft.delete(p); p.air = false; this.fade.push({ p, t: .4 }); if (lost) continue; this.count++; const k = clamp((v.plan.h - v.plan.to) / 1.6, .15, 1); p.mirror = true; p.touch(true, k * .7); p.do('landRun', .6 + k * .4, .07); a.v = min(v.speed, 2.2); if (a.by === LANDING) { a.by = null; this.give(a) }
    }
  }
  /** After town.ts has drawn them. */
  draw(dt: number) { for (const q of this.on) { q.a.p.g.position.y = q.v!.y; strike(q.a.p, 'vault', dt) } for (let i = this.fade.length - 1; i >= 0; i--) { const f = this.fade[i]; if (!aloft.has(f.p) && (f.t -= dt) > 0) strike(f.p, '', dt); else this.fade.splice(i, 1) } }
}

const SAYS = {
  air: ['Mas, itu kolam, bukan jalan pintas!', 'Yang bersihin kolam itu saya, lho.', 'Heh, keluar dari air! Nanti masuk angin!', 'Koinnya jangan diambil, Mas. Itu doa orang.', 'Kalau mau mandi, di rumah, Mas.', 'Sepatunya basah, Mas. Puas?'],
  bunga: ['Bunganya baru disiram, Mas!', 'Ada jalan setapak, kenapa lewat situ?', 'Itu tanaman, Mas, bukan keset.', 'Taman ini dirawat pakai iuran, lho!', 'Pelan-pelan, itu saya yang tanam.'],
}
/** Somebody always has something to say about feet in the fountain or in the flowers. No harm done, no police. */
export class Manners {
  private quiet = 0; private t = { air: 0, bunga: 0 }; private n = { air: 0, bunga: 0 }
  constructor(private people: People, private bus: Bus) {}
  update(dt: number, me: { x: number; z: number; wet: number; green: number }) {
    this.quiet -= dt; for (const k of ['air', 'bunga'] as const) { const on = k === 'air' ? me.wet > .04 : me.green > .12; this.t[k] = on ? this.t[k] + dt : 0; if (this.t[k] < .7 || this.quiet > 0) continue
      let who: Actor | null = null, d = 15; for (const a of this.people.near(me.x, me.z, 15)) { const e = hypot(a.x - me.x, a.z - me.z), l = a.p.look; if (e < d && !l.kid && !a.p.sit && (a.by === null || a.by === 'life') && sin(a.p.heading) * (me.x - a.x) + cos(a.p.heading) * (me.z - a.z) > -e * .4) { d = e; who = a } } this.quiet = who ? 22 : 1.5; if (who) this.bus.emit({ t: 'shout', who, text: SAYS[k][this.n[k]++ % SAYS[k].length] }) }
  }
}
