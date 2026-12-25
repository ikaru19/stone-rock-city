import { polos, rupa } from '../kendaraan/buat'
import * as THREE from 'three'
import type { Unseen } from '../engine/unseen'
import type { Fleet, Parked } from '../engine/fleet'
import type { Ride, Spot } from '../game/types'
import { Car, SCOOTER, type Model } from '../vehicles'
import { ParkPlan, type Stand, type Tile, share } from './parkplan'
import type { Region } from './region'
/* ------------------------------------------------------------------ *
 *  PARKING: everything that stands parked round the player, by the     *
 *  plan of parkplan.ts and by the hour. Far away it is only drawn;     *
 *  close by each one is a vehicle like all others, to be ridden,       *
 *  pushed over or robbed. Comes and goes unseen.                       *
 * ------------------------------------------------------------------ */
type Rides = { all: Ride[]; riding: Ride | null; exact?: ((x: number, z: number) => number) | null; parkScooters(at: Spot[], seed: number, jenis?: undefined, look?: { jenis: string; paint: string }): void; forget(r: Ride): void }
type Way = { p: [number, number][]; offs: number[]; open: Uint8Array }
export type ParkingNeeds = {
  world: ConstructorParameters<typeof ParkPlan>[0] & { region: Region | null }; net: ConstructorParameters<typeof ParkPlan>[1]; rides: Rides; fleet: Fleet; eyes: Unseen; models: Record<string, Model>
  /** places of the vehicles that are always there */ homes: Map<Ride, Spot>; /** makes a car that stands somewhere */ stand(model: string, paint: string, at: Spot, body?: Model): Ride; /** takes a vehicle out of the game */ scrap(r: Ride): void; /** the player left with it: somebody else looks after it now */ stray(r: Ride): void; /** has it been in a crash? */ hurt(r: Ride): boolean
  /** footpaths and what stands on them */ crowd?: { parks?: ((x: number, z: number, r: number) => boolean) | null; avoid?(L: readonly { x: number; z: number; r: number }[]): boolean }
}
type One = { s: Stand; ghost: Parked | null; r: Ride | null; /** nobody parks here before this time */ off: number; /** the ground was exact when it was set down */ fine: boolean; /** known since */ sejak: number }
/** Metres: drawn up to here; real vehicles nearer than NEAR, drawn ones again beyond BACK; `EDGE`: things that come and go beyond it are too small to notice. */
const REACH = 400, EDGE = 330, NEAR = 45, BACK = 55, hyp = Math.hypot
export class Parking {
  plan: ParkPlan; private tiles: Tile[] = []; private on = new Map<Tile, One[]>(); private queue: Tile[] = []; private job: { t: Tile; g: Generator<void> } | null = null; private loose: Ride[] = []; private close = new Set<One>(); private t = 0; private pick = 0; private clock = 0; private turn = 0; private late = 6; private dummy = new Map<string, Car>()
  /** for tests */ stats = { drawn: 0, real: 0, planned: 0, longest: 0 }
  constructor(private n: ParkingNeeds) { this.plan = new ParkPlan(n.world, n.net, [...n.homes].map(([r, h]) => ({ x: h.x, z: h.z, a: h.a, car: !!r.car }))); if (n.crowd) n.crowd.parks = (x, z, r) => this.plan.at(x, z, r) }
  /** The player was put here a moment ago, and not everything stands in its place yet. */ get busy() { return this.late > 0 && (this.late > 5.7 || this.queue.length > 0 || !!this.job) }
  /** Everything that is parked now, for tests. */ get ones() { return [...this.on.values()].flat() }
  update(dt: number, x: number, z: number, hour: number) {
    const t0 = performance.now(), E = this.n.eyes, F = this.n.fleet; this.clock += dt; if (E.cut) { this.late = 6; this.pick = this.t = 0 } this.late -= dt; if (this.late > 0 && !this.busy) this.late = 0; const fresh = this.late > 0 // the player has just been put here: whatever is set up now was always there
    if ((this.pick -= dt) <= 0) this.choose(x, z); this.work(t0 + (fresh ? 9 : .4)); if ((this.t -= dt) > 0) return; this.t = .1; this.turn++; let looks = 5; const D = (o: { x: number; z: number }) => hyp(o.x - x, o.z - z), hid = (o: { x: number; z: number }, car: boolean) => { if (!E.lately(o.x, o.z)) return true; if (looks <= 0) return false; looks--; return E.covered(o.x, o.z, car ? 2.4 : 1.1, car ? 1.5 : 1.1) }
    let i = 0; for (const L of this.on.values()) for (const o of L) {
      const s = o.s, d = D(s); if (o.r) continue; if (!o.ghost) { if ((++i + this.turn) % 4 && !fresh) continue; if (d > REACH || this.clock < o.off || s.u >= share(s.who, hour) || !(fresh || d > EDGE || (s.tetap && this.clock - o.sejak < 4) /* comes with the building it belongs to */ || (d > 20 && hid(s, !!s.car)))) continue; this.set(o, d) }
      else if (d > REACH + 30) this.lift(o); else if (d < NEAR) this.wake(o); else if ((++i + this.turn) % 8 === 0) { if (s.u > share(s.who, hour) + .04 && (d > EDGE || hid(s, !!s.car))) this.lift(o); else if (!o.fine && d < 200) this.settle(o) }
    }
    for (const o of this.close) { const r = o.r!, s = o.s, far = D(r); if (r.driver || r === this.n.rides.riding) { this.left(o, 900); this.n.stray(r) } else if (hyp(r.x - s.x, r.z - s.z) > .3) { this.left(o, 400); this.loose.push(r) } else if (far > BACK) { if (this.n.hurt(r)) { this.left(o, 400); this.loose.push(r); continue } this.close.delete(o); o.r = null; this.hush(() => { if (o.ghost) o.ghost.on = true; this.n.scrap(r) }) } }
    for (let k = this.loose.length; k-- > 0;) { const r = this.loose[k]; if (r.driver || r === this.n.rides.riding) { this.loose.splice(k, 1); this.n.stray(r) } else if (!this.n.rides.all.includes(r)) this.loose.splice(k, 1); else if (D(r) > EDGE || (D(r) > 130 && hid(r, !!r.car))) { this.loose.splice(k, 1); this.n.scrap(r) } }
    this.stats.real = this.close.size; this.stats.drawn = F.parked.length; this.stats.longest = Math.max(this.stats.longest, performance.now() - t0)
  }
  /** What is in reach is planned, nearest first; what is far behind is let go. */
  private choose(x: number, z: number) {
    this.pick = .5; const T = this.plan.tiles(x, z, REACH + 20, this.tiles), q: [number, Tile][] = []; for (const t of T) { if (this.on.has(t)) continue; if (t.stands) this.on.set(t, t.stands.map(s => ({ s, ghost: null, r: null, off: 0, fine: false, sejak: this.clock }))); else if (t !== this.job?.t && t.ready()) q.push([hyp(t.x - x, t.z - z) - t.r, t]) } this.queue = q.sort((a, b) => a[0] - b[0]).map(e => e[1])
    for (const [t, L] of this.on) if (hyp(t.x - x, t.z - z) - t.r > REACH + 60 && L.every(o => !o.r)) { for (const o of L) if (o.ghost) this.lift(o); this.on.delete(t) }
  }
  private work(until: number) {
    do { if (!this.job) { const t = this.queue.shift(); if (!t) return; this.job = { t, g: t.job() } } if (this.job.g.next().done) { const t = this.job.t; this.job = null; t.stands = this.plan.found.filter(s => s.tetap || (this.n.crowd?.avoid?.(ParkPlan.circles([s])) ?? true)); this.stats.planned += t.stands.length; this.on.set(t, t.stands.map(s => ({ s, ghost: null, r: null, off: 0, fine: false, sejak: this.clock }))) } } while (performance.now() < until)
  }
  /** It is not in its place any more: the drawn one goes too, and nobody parks here for so many seconds. */
  private left(o: One, secs: number) { this.close.delete(o); o.r = null; if (o.ghost) this.lift(o); o.off = this.clock + secs }
  /** Changes that nobody can see need no new shadows. */
  private hush(f: () => void) { const F = this.n.fleet; F.quiet = true; f(); F.quiet = false }
  private h = (x: number, z: number) => (this.n.rides.exact ?? this.n.world.h)(x, z)
  private mat(s: Stand, m: THREE.Matrix4) {
    if (s.car) { let c = this.dummy.get(s.car); if (!c) this.dummy.set(s.car, (c = new Car(this.n.models[s.car], '#ffffff'))); c.heading = s.a; c.pose(s.x, s.z, this.h, 0); c.g.updateMatrix(); return m.copy(c.g.matrix) }
    const S = Math.sin(s.a), C = Math.cos(s.a), f = this.h(s.x + S * SCOOTER.zf, s.z + C * SCOOTER.zf), b = this.h(s.x + S * SCOOTER.zr, s.z + C * SCOOTER.zr), k = SCOOTER.zf / (SCOOTER.zf - SCOOTER.zr); return m.makeRotationFromEuler(new THREE.Euler(-Math.atan2(f - b, SCOOTER.zf - SCOOTER.zr), s.a, -.1, 'YXZ')).setPosition(s.x, f + (b - f) * k, s.z)
  }
  private set(o: One, d: number) { const s = o.s, F = this.n.fleet, go = () => { const p = (o.ghost = s.car ? F.parkCar(rupa(s.car, s.paint, s.u), polos(s.car, s.paint)) : F.park(s.x, 0, s.z, s.a, s.paint, s.jenis)); o.fine = d < 200; this.mat(s, p.m); p.x = s.x; p.y = p.m.elements[13]; p.z = s.z }; if (d > 75) this.hush(go); else go() }
  private lift(o: One) { const p = o.ghost!; o.ghost = null; this.hush(() => this.n.fleet.unpark(p)) }
  /** The ground is there in full now: stands exactly on it, or was never there if a tree has come up in the same place. */
  private settle(o: One) { const s = o.s, p = o.ghost!; o.fine = true; if (!s.tetap && !this.plan.clear(s.x, s.z, s.a, !!s.car, s.who === 'jalan' || s.who === 'depan' || s.who === 'warung' || s.who === 'rumah', true)) { if (this.n.world.collide({ x: s.x, z: s.z }, .3)) { this.lift(o); o.off = 1e9 } return } this.mat(s, p.m); p.y = p.m.elements[13] }
  /** Close enough to touch: a vehicle of its own, exactly in the place of the drawn one. */
  private wake(o: One) { const s = o.s, R = this.n.rides; if (!o.fine) this.settle(o); if (!o.ghost) return; this.hush(() => { if (s.car) o.r = this.n.stand(s.car, s.paint, s, rupa(s.car, s.paint, s.u)); else { R.parkScooters([s], 0, undefined, { jenis: s.jenis, paint: s.paint }); o.r = R.all[R.all.length - 1] } o.ghost!.on = false }); this.close.add(o) }
}
