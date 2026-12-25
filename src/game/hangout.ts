import * as THREE from 'three'
import { castAs, isOut } from '../cast'
import { SCOOTER, SPECS } from '../vehicles'
import { Rng, clamp } from '../util'
import type { CastLook, Actor as Body, Kind } from '../cast'
import type { Crowd, Walker } from '../traffic'
import type { Actor, Bus, People, Place, Ride, XZ } from './types'
const { hypot, abs, sin, cos, atan2, PI } = Math

/* ================================================================== *
 *  HANGING OUT. Some people do not only walk by: bikers sit on their  *
 *  parked bikes at night, the skena stands in front of the coffee     *
 *  stall, punks sit against a wall, a big man looks at his arms in a  *
 *  car window. They stay ordinary passers-by of traffic.ts, so the    *
 *  police, a fight or a car can take any of them away at any moment.  *
 *  Where they stand comes from what is there now, never from a list   *
 *  of places. Whoever sits, sat down while nobody looked.             *
 * ================================================================== */
type Way = NonNullable<Walker['way']>
/** What is needed of class Crowd in traffic.ts. */
type Street = { walkers: Walker[]; ways: Way[]; here: Way[] | null; free(x: number, z: number, r: number): boolean; hid(q: Walker): boolean; dress(q: Walker, look: CastLook): void; onRoad(q: Walker, here: boolean): void }
type How = 'stand' | 'floor' | 'saddle'
type Room = XZ & { a: number; how: How; ride?: Ride; /** one of its own habits (air) that suits this place */ habit?: number; /** asleep */ nap?: boolean }
type Stay = Room & { q: Walker | null; p: Walker['p'] | null; came: boolean; next: number; /** how the bike leaned when they sat down */ tilt?: number }
type Group = XZ & { kind: Kind; at: Stay[]; left: number; /** still on their way */ due: number; club: number; car?: Ride; cx: number; cz: number }
export type HangHost = {
  scene: THREE.Object3D; crowd: Crowd; folk: People; bus: Bus; place: Place; rides: { all: Ride[]; block(p: XZ, r: number): unknown }
  /** open shops: what they sell, where the customer and where the keeper stands */ shops(): readonly { trade: string; open: boolean; serve: XZ; keeper: XZ }[]
  /** not in the picture right now */ hid(x: number, z: number): boolean; /** nobody hangs about in front of a mosque or a hospital */ calm(x: number, z: number): boolean; /** their sort of neighbourhood */ suits(kind: Kind, x: number, z: number): boolean; /** counts them as being about */ count(k: CastLook): CastLook
}
/** When they get together, and how many. */
type Taste = { hours: [number, number][]; n: [number, number]; find(h: Hangouts, x: number, z: number, w: Way, i: number): Find | null }
type Find = { x: number; z: number; rooms: Room[]; car?: Ride }
const within = (H: [number, number][], h: number) => H.some(([a, b]) => (a < b ? h >= a && h < b : h >= a || h < b))
const MAX = 2, FAR = 210, M_PER = 1.05

export class Hangouts {
  readonly groups: Group[] = []; private r = new Rng(6120); private t = 0; private hour = 12; private P = { x: 0, z: 0 }; private S: Street; private cool = new WeakMap<object, number>(); private clock = 0; private last = ''; private look: { p: Walker['p']; t: number } | null = null
  /** The pose with hands on the handlebar belongs to whoever sits in something that is not the scene itself. */ private saddles = new THREE.Group()
  /** for tests */ stats = { formed: 0, joined: 0, left: 0, said: 0 }
  constructor(private h: HangHost) { this.S = h.crowd as unknown as Street; h.scene.add(this.saddles); h.bus.on(e => { if (e.t === 'shout' && e.soft && e.who.by === null) this.turn(e.who, this.P) }) }

  /* ---- once a frame ---- */
  update(dt: number, me: XZ, hour: number) {
    this.clock += dt; this.hour = hour; this.P.x = me.x; this.P.z = me.z; if (this.look && (this.look.t -= dt) <= 0) { this.look.p.lookYaw = null; this.look = null }
    for (const g of this.groups) for (const s of g.at) if (s.q && s.came && s.habit !== undefined && s.how === 'stand' && (s.next -= dt) <= 0) { s.next = this.r.range(5, 11); if (hypot(s.q.x - me.x, s.q.z - me.z) < 45) (s.p as Body).habit = s.habit }
    if ((this.t -= dt) > 0) return; this.t = .5; for (let i = this.groups.length; i-- > 0;) this.keep(this.groups[i], i); if (this.groups.length < MAX) this.form(); this.visit()
  }
  /** Who still stands here, and is it time to go? */
  private keep(g: Group, i: number) {
    const far = hypot(g.x - this.P.x, g.z - this.P.z) > FAR; g.left -= .5; const over = far || g.left < 0 || !isOut(g.kind, this.hour) || !within(TASTE[g.kind]!.hours, this.hour); let n = g.due
    if (g.car && (g.car.driver || hypot(g.car.x - g.cx, g.car.z - g.cz) > .5)) g.left = Math.min(g.left, 0)
    for (const s of g.at) { const q = s.q; if (!q) continue
      if (q.away || q.gone || q.p !== s.p) { const swapped = q.p !== s.p; if (q.hold > 6) q.hold = 1 /* when they come back nobody waits here */; this.off(s); if (swapped && !over && hypot(g.x - this.P.x, g.z - this.P.z) < 112) g.due++; continue } // the street needed them for something else
      const fell = !!s.ride && abs(s.ride.lean - (s.tilt ?? s.ride.lean)) > .3; if (s.ride && (fell || s.ride.driver || hypot(s.ride.x - s.x, s.ride.z - s.z) > 1)) { this.up(s); q.hold = 2.4; q.x += cos(s.a) * .75; q.z -= sin(s.a) * .75; q.face = atan2(s.ride.x - q.x, s.ride.z - q.z); this.say(this.actor(q), fell ? ['Motorku! Baru dicuci!', 'Roboh satu, roboh semua...'] : ['Lho! Itu lagi kududuki, Mas!', 'Heh, orangnya belum turun!']); this.off(s); continue }
      if (over && s.how === 'stand') { if (s.came && q.hold > 6) q.hold = far ? 0 : this.r.range(.2, 5); this.off(s); this.stats.left++; continue }
      if (over && (far || this.unseen(q.x, q.z, 9))) { this.up(s); q.hold = this.r.range(.2, 4); this.off(s); this.stats.left++; continue } n++ }
    if (over) { g.due = 0; if (!g.at.some(s => s.q)) this.groups.splice(i, 1) } else if (g.due > 0) this.fill(g); else if (!n) this.groups.splice(i, 1)
  }
  private off(s: Stay) { if (s.p) { (s.p as Body).lids = 0; if (s.p.g.parent === this.saddles) this.h.scene.add(s.p.g); this.cool.set(s.p, this.clock + 60) } s.q = s.p = null; s.came = false }
  /** Back on their feet, as a passer-by who stands beside the way. */
  private up(s: Stay) { const q = s.q!; q.role = 'street'; q.p.sit = 0; (q.p as Body).lids = 0; if (q.p.g.parent === this.saddles) this.h.scene.add(q.p.g); q.face = s.a; (q.p as Body & { reset?(): void }).reset?.(); this.home(q) }
  private unseen(x: number, z: number, near = 24) { const d = hypot(x - this.P.x, z - this.P.z); return d > 84 || (d > near && this.h.hid(x, z)) }
  /** The way home from here: the nearest line people walk along. */
  private home(q: Walker) {
    let best: Way | null = null, at = 0, d = 1e9; for (const y of this.S.here ?? this.S.ways) for (let i = 1; i < y.p.length - 1; i += 2) { const e = abs(y.p[i][0] - q.x) + abs(y.p[i][1] - q.z); if (e < d) { d = e; best = y; at = i } } if (!best) return
    const y = best, dir = this.r.chance(.5) ? 1 : -1; q.way = null; q.legs = [{ x: y.p[at][0], z: y.p[at][1] }]; q.after = () => { q.way = y; q.s = at * y.ds; q.lat = 0; q.dir = dir as 1 | -1; q.face = null }
  }

  /* ---- a new group, where nobody can see it begin ---- */
  private form() {
    const L = this.S.here ?? this.S.ways; if (!L.length) return; const r = this.r, n0 = (k: Kind) => this.groups.filter(g => g.kind === k).length, out = (Object.keys(TASTE) as Kind[]).filter(k => isOut(k, this.hour) && within(TASTE[k]!.hours, this.hour) && n0(k) < 2), few = Math.min(...out.map(n0)), kinds = out.filter(k => n0(k) === few || r.chance(.06)); if (!kinds.length) return
    const kind = r.pick(kinds), T = TASTE[kind]!; let f: Find | null = null; for (let i = 0; i < 10 && !f; i++) { const w = r.pick(L), k = r.int(1, w.p.length - 2), [x, z] = w.p[k], d = hypot(x - this.P.x, z - this.P.z); if (d > 112 || !this.unseen(x, z)) continue; f = T.find(this, x, z, w, k); if (f && (hypot(f.x - this.P.x, f.z - this.P.z) > 116 || this.groups.some(g => hypot(g.x - f!.x, g.z - f!.z) < 14) || f.rooms.some(p => !this.unseen(p.x, p.z)))) f = null } if (!f) return
    const n = Math.min(r.int(T.n[0], T.n[1]), f.rooms.length); if (n < T.n[0]) return
    const g: Group = { kind, x: f.x, z: f.z, at: f.rooms.map(p => ({ ...p, q: null, p: null, came: false, next: r.range(1, 6) })), left: r.range(150, 420), due: n, club: r.int(0, 2), car: f.car, cx: f.car?.x ?? 0, cz: f.car?.z ?? 0 }; this.groups.push(g); this.stats.formed++
  }
  /** One more arrives, one at a time, as long as neither they nor the place are in the picture. */
  private fill(g: Group) {
    const i = g.at.findIndex(s => !s.q); if (i < 0) { g.due = 0; return } const s = g.at[i]; if (!g.at.every(p => this.unseen(p.x, p.z))) return; const q = this.S.walkers.find(q => this.spare(q) && this.S.hid(q)); if (!q) return
    this.S.dress(q, this.h.count(castAs(g.kind, g.club * 4 + (g.at.length + g.due) % 4, this.r.int(1, 1e6), this.r.next()))); this.settle(s, q); g.due--
  }
  private spare(q: Walker) { return q.role === 'street' && !q.party && !q.lead && !q.away && !q.gone && !q.p.look.kid && !this.groups.some(g => g.at.some(s => s.q === q)) }
  /** There they are: standing, on the ground, or on the bike. */
  private settle(s: Stay, q: Walker) {
    s.q = q; s.p = q.p; s.came = true; s.next = this.r.range(1, 7); q.x = s.x; q.z = s.z; q.v = q.vx = q.vz = q.stuck = 0; q.p.heading = s.a; q.face = s.a; this.S.onRoad(q, false); if (s.how === 'stand') { this.home(q); q.hold = 1e4; return }
    q.role = 'sit'; q.way = null; q.legs = []; q.after = null; if (s.how === 'floor') { q.face = 1; q.y = this.h.place.h(s.x, s.z) + .02; (q.p as Body).lids = s.nap ? 1 : 0; return }
    const r = s.ride!; s.tilt = r.lean; q.face = 0; q.y = this.h.place.h(r.x, r.z) + SCOOTER.seat - .48 * q.p.look.height; this.saddles.add(q.p.g)
  }

  /* ---- somebody of the same kind comes past: that is reason enough ---- */
  private visit() {
    const W = this.S.walkers, q = W[this.r.int(0, W.length - 1)]; if (!q || !('kind' in q.p.look)) return; const kind = (q.p.look as CastLook).kind, T = TASTE[kind]; if (!T || !this.spare(q) || !q.way || q.legs.length || q.hold > 0 || (this.cool.get(q.p) ?? 0) > this.clock || !within(T.hours, this.hour)) return
    let g = this.groups.find(g => g.kind === kind && g.left > 20 && hypot(g.x - q.x, g.z - q.z) < 16 && g.at.some(s => !s.q && s.how === 'stand')); this.cool.set(q.p, this.clock + 25)
    if (!g && T.n[0] < 2) { const y = q.way, f = T.find(this, q.x, q.z, y, clamp(Math.round(q.s / y.ds), 1, y.p.length - 2)); if (f && hypot(f.x - q.x, f.z - q.z) < 11 && !this.groups.some(o => hypot(o.x - f.x, o.z - f.z) < 8)) { g = { kind, x: f.x, z: f.z, at: f.rooms.map(p => ({ ...p, q: null, p: null, came: false, next: this.r.range(.6, 1.4) })), left: this.r.range(12, 26), due: 0, club: 0, car: f.car, cx: f.car?.x ?? 0, cz: f.car?.z ?? 0 }; if (!g.at.some(s => s.how === 'stand')) return; this.groups.push(g) } }
    const s = g?.at.find(s => !s.q && s.how === 'stand'); if (!g || !s) return; const way = q.way, S = q.s, lat = q.lat, dir = q.dir, back = { x: q.x, z: q.z }; s.q = q; s.p = q.p; s.came = false; this.stats.joined++
    q.legs = [{ x: s.x, z: s.z }]; q.after = () => { const on = s.q === q; s.came = on; q.hold = on ? 1e4 : .5; q.face = s.a; q.legs = [back]; q.after = () => { q.way = way; q.s = S; q.lat = lat; q.dir = dir; q.face = null } }
  }

  /* ---- a word with the player ---- */
  private actor(q: Walker): Actor | null { return this.h.folk.near(q.x, q.z, .5, true).find(a => a.p === q.p) ?? null }
  private say(who: Actor | null, L: readonly string[]) { if (!who || !L.length) return false; const f = L.filter(l => l !== this.last), s = this.r.pick(f.length ? f : L as string[]); this.last = s; this.stats.said++; this.h.bus.emit({ t: 'shout', who, text: s }); return true }
  /** Whoever has just said something to the player (ucapan.ts) stops for a moment and looks at him. */
  private turn(a: Actor, me: XZ) { if (this.look) this.look.p.lookYaw = null; a.p.lookYaw = atan2(me.x - a.x, me.z - a.z); this.look = { p: a.p, t: 3 }; const q = this.S.walkers.find(w => w.p === a.p); if (q && q.role !== 'sit' && q.hold < 2.6 && !q.party && !q.lead) { q.hold = 2.6; q.face = atan2(me.x - a.x, me.z - a.z) } }
  /** Is this person here with the others? */
  has(a: Actor) { return this.groups.some(g => g.at.some(s => s.p === a.p)) }
  /** Somebody sits on this one, so it is nobody's to borrow. */
  on(r: Ride) { return this.groups.some(g => g.at.some(s => s.ride === r && !!s.q)) }
  /** Those who sit where people walk: nobody goes through them. */
  solids(x: number, z: number, r: number, into: { x: number; z: number; r: number; soft?: boolean }[]) { for (const g of this.groups) if (abs(g.x - x) < r + 6 && abs(g.z - z) < r + 6) for (const s of g.at) if (s.q && s.how === 'floor' && hypot(s.x - x, s.z - z) < r) into.push({ x: s.x, z: s.z, r: .32 }) }

  /* ---- places ---- */
  /** Room for one: off the road, nothing in the way, no vehicle, nobody's door. */
  ok(x: number, z: number, r = .3, road = .2) { const E = this.h, q = { x, z }; return this.S.free(x, z, r) && E.place.road(x, z).d > road && !E.rides.block(q, r) && !E.calm(x, z) }
  /** At least this far from every counter, so nobody stands in a queue by mistake. */
  private clearOf(x: number, z: number, d: number) { return !this.h.shops().some(s => hypot(s.serve.x - x, s.serve.z - z) < d) }
  /** A row of parked bikes: two sit on them, the others stand in front and look at them. */
  bikes(x: number, z: number): Find | null {
    const L = this.h.rides.all.filter(r => r.kind === 'scooter' && !r.driver && r.speed === 0 && !r.dinas && hypot(r.x - x, r.z - z) < 22); let row: Ride[] = []; for (const a of L) { const n = L.filter(b => hypot(a.x - b.x, a.z - b.z) < 1.9); if (n.length > row.length) row = n } if (row.length < 3) return null
    const c = { x: 0, z: 0 }; for (const r of row) { c.x += r.x / row.length; c.z += r.z / row.length } const A = row[0].heading, fx = sin(A), fz = cos(A), rooms: Room[] = []; if (this.h.calm(c.x, c.z)) return null; row.sort((a, b) => (a.x - b.x) * fz - (a.z - b.z) * fx)
    for (const r of [row[0], row[row.length - 1]]) rooms.push({ x: r.x - sin(r.heading) * .3 + cos(r.heading) * sin(-r.lean) * .8, z: r.z - cos(r.heading) * .3 - sin(r.heading) * sin(-r.lean) * .8, a: r.heading, how: 'saddle', ride: r })
    let best: Room[] = []; for (const e of [1, -1]) { const o: Room[] = []; for (const [u, v] of [[-.55, 1.62], [.6, 1.7], [0, 2.5], [-1.3, 2.2], [1.35, 2.3]]) { const X = c.x + fx * v * e + fz * u, Z = c.z + fz * v * e - fx * u; if (this.ok(X, Z, .28, .3) && !o.some(p => hypot(p.x - X, p.z - Z) < .75)) o.push({ x: X, z: Z, a: 0, how: 'stand', habit: o.length % 2 ? 2 : 0 }) } if (o.length > best.length) best = o } if (!best.length) return null
    const m = { x: c.x * .5 + best.reduce((s, p) => s + p.x, 0) / best.length * .5, z: c.z * .5 + best.reduce((s, p) => s + p.z, 0) / best.length * .5 }; for (const p of best) p.a = atan2(m.x - p.x, m.z - p.z); return { x: c.x, z: c.z, rooms: [rooms[0], best[0], ...best.slice(1, 2), rooms[1], ...best.slice(2)] }
  }
  /** Beside the counter of a stall, in a half circle that everybody has to walk round. */
  stall(x: number, z: number, trades: string[]): Find | null {
    const s = this.h.shops().filter(s => s.open && trades.includes(s.trade) && hypot(s.serve.x - x, s.serve.z - z) < 26).sort((a, b) => hypot(a.serve.x - x, a.serve.z - z) - hypot(b.serve.x - x, b.serve.z - z))[0]; if (!s) return null; const l = hypot(s.serve.x - s.keeper.x, s.serve.z - s.keeper.z) || 1, ox = (s.serve.x - s.keeper.x) / l, oz = (s.serve.z - s.keeper.z) / l
    for (const e of this.r.chance(.5) ? [1, -1] : [-1, 1]) for (const [out, side] of [[.7, 3.3], [1.4, 3.6], [.2, 4.2]]) { const X = s.serve.x + ox * out + oz * side * e, Z = s.serve.z + oz * out - ox * side * e, f = this.ring(X, Z, 1.25); if (f) return f } return null
  }
  /** A few people who talk: a place in the middle and rooms round it. */
  private ring(X: number, Z: number, clear = 1.4): Find | null { const o: Room[] = [], a0 = this.r.range(0, 6); for (let i = 0; i < 5; i++) { const a = a0 + i * PI * .4, x = X + sin(a) * .78, z = Z + cos(a) * .78; if (this.ok(x, z, .26, .25) && this.clearOf(x, z, clear)) o.push({ x, z, a: a + PI, how: 'stand', habit: i % 2 ? 1 : 2 }) } return o.length > 1 ? { x: X, z: Z, rooms: o } : null }
  /** The side of a pavement where a wall begins: back to it, legs on the warm stones. */
  wall(x: number, z: number, w: Way, i: number, how: 'floor' | 'stand'): Find | null {
    const a = w.p[Math.max(0, i - 1)], b = w.p[Math.min(w.p.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, S = this.S; if (w.lane || w.w < 1.2) return null
    for (const e of [1, -1]) { const nx = -tz * e, nz = tx * e; if (this.h.place.road(x + nx, z + nz).d < this.h.place.road(x, z).d) continue; const at = (u: number): Room | null => { const X = x + tx * u, Z = z + tz * u; for (let d = 0; d < 2.6; d += .12) if (!S.free(X + nx * (d + .42), Z + nz * (d + .42), .1)) { if (how === 'stand') d -= 1.5; const p = { x: X + nx * d, z: Z + nz * d }; return this.ok(p.x, p.z, .26, .35) && this.clearOf(p.x, p.z, 3) && !S.free(p.x + nx * (how === 'stand' ? 2.1 : .5) + tx * .35, p.z + nz * (how === 'stand' ? 2.1 : .5) + tz * .35, .1) ? { ...p, a: atan2(-nx, -nz) + (how === 'stand' ? PI : 0), how, habit: how === 'stand' ? 0 : undefined } : null } return null }
      let o = [0, M_PER, -M_PER, M_PER * 2].map(at).filter((p): p is Room => !!p); if (how === 'floor') { /* on even ground, and close enough to share a cigarette that nobody has */ const H = this.h.place; o = o.filter(p => [.42, -.42].every(u => abs(H.h(p.x + tx * u, p.z + tz * u) - H.h(p.x, p.z)) < .07) && abs(H.h(p.x - nx * .5, p.z - nz * .5) - H.h(p.x, p.z)) < .07); o = o.filter(p => o.some(q => q !== p && hypot(q.x - p.x, q.z - p.z) < 1.35)) } if (o.length) return { x: o[0].x, z: o[0].z, rooms: o } } return null
  }
  /** Beside a parked car: a window is a mirror with a radio. */
  car(x: number, z: number, max: number, n: number, names?: string[]): Find | null {
    const L = this.h.rides.all.filter(r => r.kind === 'car' && r.car && !r.driver && r.speed === 0 && !r.dinas && (!names || names.includes(this.model(r))) && hypot(r.x - x, r.z - z) < max).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)); for (const r of L.slice(0, 3)) { const W = r.car!.m.spec.W / 2, s = sin(r.heading), c = cos(r.heading); for (const e of [1, -1]) { const at = (f: number, d: number, how: number): Room | null => { const X = r.x + s * f + c * (W + d) * e, Z = r.z + c * f - s * (W + d) * e; return this.ok(X, Z, .24, .12) ? { x: X, z: Z, a: atan2(-c * e, s * e), how: 'stand', habit: how } : null }, o = [at(.35, .72, n > 1 ? 1 : 2), ...(n > 1 ? [at(1.5, .95, 0), at(-.9, .85, 2), at(2.4, 1.7, 1)] : [at(-.95, 1.0, 0)])].filter((p): p is Room => !!p); if (o.length && o[0].habit === (n > 1 ? 1 : 2)) { for (const p of o.slice(1)) p.a = atan2(o[0].x - p.x + (n > 1 ? -c * e * .8 : 0), o[0].z - p.z + (n > 1 ? s * e * .8 : 0)); return { x: r.x, z: r.z, rooms: o, car: r } } } } return null
  }
  private model(r: Ride) { return Object.keys(SPECS).find(k => SPECS[k] === r.car!.m.spec) ?? '' }
  suits(kind: Kind, x: number, z: number) { return this.h.suits(kind, x, z) }
  /** Too hot to walk, too early for music. */ get noon() { return this.hour > 12 && this.hour < 15.5 }
}
const TASTE: Partial<Record<Kind, Taste>> = {
  anakmotor: { hours: [[18, 2]], n: [3, 4], find: (h, x, z) => h.bikes(x, z) },
  skena: { hours: [[10, 1]], n: [2, 3], find: (h, x, z, w, i) => h.stall(x, z, ['kopi', 'es', 'susu', 'roti']) ?? h.wall(x, z, w, i, 'stand') },
  punk: { hours: [[11, 2]], n: [2, 3], find: (h, x, z, w, i) => { const f = h.wall(x, z, w, i, 'floor'); if (f && h.noon) for (const [i, p] of f.rooms.entries()) p.nap = i % 3 !== 1; return f } },
  gym: { hours: [[6, 22]], n: [1, 1], find: (h, x, z) => h.car(x, z, 14, 1) },
  offroad: { hours: [[5, 22]], n: [2, 3], find: (h, x, z) => (h.suits('offroad', x, z) ? h.car(x, z, 24, 3, ['jip', 'pickup', 'juragan']) : null) ?? h.stall(x, z, ['bengkel']) },
}
