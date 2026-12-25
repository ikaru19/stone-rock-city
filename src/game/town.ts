import * as THREE from 'three'
import { Rng, clamp, lerp } from '../util'
import { Look, Person } from '../people'
import { Actor as Cast, CAST, CastLook } from '../cast'
import { Crowd, Mover, Traffic, Walker } from '../traffic'
import { SCOOTER } from '../vehicles'
import { poseTime, strike } from './poses'
import { LANDING, aloft } from './vault'
import type { Actor, Drivers, People, Place, Ride, Spot, XZ } from './types'
const { hypot, abs, exp, sin, cos, max } = Math

/* ================================================================== *
 *  1. TOWNSFOLK: the walkers of traffic.ts as `People`. Whoever a     *
 *     module takes leaves the crowd and is drawn here; given back,    *
 *     they walk to the nearest pavement and are passers-by again.     *
 * ================================================================== */
type Man = Actor & { w: Walker | null; /** steered by somebody else right now, so the crowd does not have them */ out: boolean; /** came for a module; leaves the town when nobody looks */ guest: boolean; /** the module that made them owns them for good, whatever happens to them in between */ kept: boolean; /** their place on a mat or a bench, kept for them */ seat?: { x: number; z: number; y: number; a: number; face: number | null }; /** where the crowd lost them */ home: Spot
  /** run into by a vehicle: seconds until back on their feet, and did they fall */ down: number; hard: boolean }
/** 0 runs, 1 steps in: the type sets the middle, and everybody is a little different. */
const nerve = (p: Person) => { const r = new Rng(p.look.seed * 7 + 3), k = 'kind' in p.look ? CAST[(p.look as CastLook).kind].brave : r.range(-.05, 1); return clamp(k + r.range(-.28, .28)) }
export class Townsfolk implements People {
  readonly all: Man[] = []; private ours: Man[] = []; private turn = 0; private P: XZ = { x: 0, z: 0 }
  /** Every child in town, for whoever drives. Same list every time, filled by `tally`. */ readonly kids: Actor[] = []; /** children who stand somewhere for another module */ also: readonly Actor[] = []
  /** `most`: how many people the crowd was made for; it cannot draw more. */
  constructor(private crowd: Crowd, private scene: THREE.Object3D, private most: number) { for (const w of crowd.walkers) this.all.push(this.man(w.p, w, false)); while (crowd.walkers.length > most && this.thin()); }
  private man(p: Person, w: Walker | null, guest: boolean): Man { return { p, x: w?.x ?? 0, z: w?.z ?? 0, v: 0, by: null, brave: nerve(p), w, out: false, guest, kept: false, home: { x: 0, z: 0, a: 0 }, down: 0, hard: false } }
  /** People on mats and benches are part of the picture, until something bad happens (`near` with `all`). */
  private stuck(m: Man) { return m.w?.role === 'sit' }
  /** Where everybody is, once a frame before anybody drives. */
  tally() { this.kids.length = 0; for (const m of this.all) { const w = m.w; if (w && !m.out && w.p !== m.p) { m.p = w.p; m.brave = nerve(w.p) } if (!m.out && w) { if (w.gone) continue; m.x = w.x; m.z = w.z; m.v = w.v } if (m.p.look.kid && m.x < 8000) this.kids.push(m) } this.kids.push(...this.also) }
  near(x: number, z: number, r: number, all = false) {
    const o: Actor[] = []; for (const m of this.all) { const w = m.w; if (!m.out && w) { if (w.gone) continue; m.x = w.x; m.z = w.z; m.v = w.v } if (abs(m.x - x) < r && abs(m.z - z) < r && (all || !this.stuck(m)) && hypot(m.x - x, m.z - z) < r) o.push(m) } return o
  }
  take(a: Actor, by: string) { const m = a as Man; if ((a.by && a.by !== by && !(a.by === LANDING && by === 'jatuh')) || m.down > 0) return false; if (!m.out) this.pull(m); if (by === 'life' && m.guest && !m.w) m.kept = true; a.by = by; return true }
  private leave(w: Walker) { for (const l of [this.crowd.walkers, (this.crowd as unknown as { rest: Walker[] }).rest]) { const i = l.indexOf(w); if (i >= 0) l.splice(i, 1) } this.crowd.onRoad(w, false) }
  private pull(m: Man) {
    const w = m.w!; if (w.role === 'sit') m.seat = { x: w.x, z: w.z, y: w.y, a: m.p.heading, face: w.face }; if (w.p !== m.p) { m.p = w.p; m.brave = nerve(w.p) } this.leave(w); if (w.role === 'rest') { const sat = m.p.sit; this.crowd.calm?.leave(w); w.role = 'street'; m.p.sit = sat /* whoever takes them lets them get up */ } w.gone = false; w.away = true; m.out = true; m.x = w.x; m.z = w.z; m.v = w.v; m.home.x = w.x; m.home.z = w.z; m.home.a = m.p.heading; m.p.lookYaw = null; (m.p as Cast).frozen = false; this.ours.push(m)
  }
  give(a: Actor) {
    const m = a as Man; if (m.out && aloft.has(m.p)) { a.by = LANDING /* half way over a fence: vault.ts gives them back */; return } a.by = null; if (!m.out) return; this.ours.splice(this.ours.indexOf(m), 1); m.out = false; m.p.lookYaw = null
    const w = (m.w ??= { p: m.p, x: m.x, z: m.z, vx: 0, vz: 0, pace: 1.2, v: 0, role: 'street', way: null, s: 0, dir: 1, lat: 0, side: .3, legs: [], after: null, t: 0, hold: 0, face: null, far: false, back: 0, hurry: 0, y: m.p.g.position.y, stuck: 0 }), same = !m.guest && hypot(m.x - m.home.x, m.z - m.home.z) < .6
    w.x = m.x; w.z = m.z; if (!m.seat) w.y = m.p.g.position.y; w.v = w.vx = w.vz = w.stuck = 0; w.far = !m.p.g.visible; w.away = false; if ((!same || (w.role === 'street' && !w.way && !w.legs.length)) && !w.lead) this.join(w); if (same && m.seat) { w.role = 'sit'; w.y = m.seat.y; w.face = m.seat.face; m.p.heading = m.seat.a } this.crowd.walkers.push(w); this.crowd.onRoad(w, true); if (this.crowd.walkers.length > this.most) this.thin()
  }
  /** One too many: the passer-by furthest away goes home. Shopkeepers and regular customers stay in town. */
  private thin() { let f: Man | null = null, d = -1; for (const m of this.all) if (!m.out && !m.kept && m.w && m.w.role !== 'sit' && m.w.role !== 'rest' && !m.w.party && !m.w.lead) { const q = hypot(m.w.x - this.P.x, m.w.z - this.P.z); if (q > d) { d = q; f = m } } if (f) this.remove(f); return !!f }
  /** All is quiet and nobody looks: back on the mat they ran away from. */
  private reseat(m: Man) { const w = m.w!, s = m.seat!; this.crowd.onRoad(w, false); w.role = 'sit'; w.x = s.x; w.z = s.z; w.y = s.y; w.face = s.face; w.v = w.vx = w.vz = w.hold = w.t = w.stuck = w.hurry = 0; w.way = null; w.legs = []; w.after = null; m.p.heading = s.a; m.p.lookYaw = null }
  /** From wherever they are to the closest walking line, and on along it. */
  private join(w: Walker) {
    const L = [...this.crowd.ways, ...(this.crowd.here ?? [])]; let best: typeof L[number] | null = null, at = 0, d = 1e9
    for (const y of L) for (let i = 1; i < y.p.length - 1; i++) { const q = y.p[i], e = abs(q[0] - w.x) + abs(q[1] - w.z); if (e < d) { d = e; best = y; at = i } }
    w.role = 'street'; w.hold = w.t = 0; w.face = null; w.way = null; w.legs = []; w.after = null; if (!best) return; const y = best, [x, z] = y.p[at]
    w.legs = [{ x, z }]; w.after = () => { w.way = y; w.s = at * y.ds; w.lat = 0; w.dir = at < 3 ? 1 : at > y.p.length - 4 ? -1 : w.p.look.seed % 2 ? 1 : -1 }
  }
  add(look: Look, at: Spot): Actor { const p = new Cast(look), m = this.man(p, null, true); m.x = at.x; m.z = at.z; m.out = true; p.heading = at.a; p.g.position.set(at.x, Person.ground?.(at.x, at.z, 0) ?? 0, at.z); p.g.rotation.y = at.a; this.scene.add(p.g); this.all.push(m); this.ours.push(m); return m }
  remove(a: Actor) { const m = a as Man; for (const l of [this.all, this.ours]) { const i = l.indexOf(m); if (i >= 0) l.splice(i, 1) } if (m.w) this.leave(m.w); gone(a.p) }
  /** Somebody was run into: they stagger, or sit down on the road for a moment and get up again. Until crash.ts and ragdoll.ts are joined. */
  bump(a: Actor, v: number) { const m = a as Man; if (m.down > 0 || a.p.sit || a.p.look.kid || (a.by && a.by !== 'heat')) return; if (!m.out) this.pull(m); m.by ??= 'jatuh'; m.v = 0; m.hard = v > 5; m.down = m.hard ? poseTime('fall') + .5 + poseTime('getUp') : poseTime('stumble') }
  lies(a: Actor) { const m = a as Man; return m.down > 0 && m.hard }
  /** Everybody the crowd does not draw. After all modules have moved them. */
  draw(dt: number, P: XZ) {
    this.P.x = P.x; this.P.z = P.z
    const A = this.all; if (A.length) { const m = A[this.turn = (this.turn + 1) % A.length]; if (m.guest && !m.kept && !m.out && hypot(m.x - P.x, m.z - P.z) > 75 && hypot(m.w!.x - P.x, m.w!.z - P.z) > 75) this.remove(m); else if (m.seat && m.w && !m.out && !m.by && m.w.role !== 'sit' && hypot(m.w.x - P.x, m.w.z - P.z) > 45 && hypot(m.seat.x - P.x, m.seat.z - P.z) > 60) this.reseat(m) }
    for (let i = this.ours.length - 1; i >= 0; i--) {
      const m = this.ours[i]; if (m.by === 'life' || m.by === 'jack' || (m.by === 'jatuh' && m.down <= 0) /* crash.ts has them */) continue; const p = m.p, g = p.g, w = m.w; if (w) { w.x = m.x; w.z = m.z } const d = hypot(m.x - P.x, m.z - P.z); if (!(g.visible = d < 90)) g.position.set(m.x, g.position.y, m.z); else {
        const y = Person.ground!(m.x, m.z, g.position.y); g.position.set(m.x, abs(g.position.y - y) > .6 ? y : lerp(g.position.y, y, 1 - exp(-dt * 14)), m.z); g.rotation.y = p.heading; p.speed = m.v; p.update(dt) }
      if (m.down > 0) { m.down = max(0, m.down - dt); m.v = 0; strike(p, !m.down ? '' : !m.hard ? 'stumble' : m.down > poseTime('getUp') ? 'fall' : 'getUp', dt); if (!m.down && m.by === 'jatuh') this.give(m) }
    }
  }
  /** Circles of those who stand on the road, for drivers. */
  onRoad(into: { x: number; z: number; r: number }[], road: Place['road'], P: XZ) { for (const m of this.ours) if (hypot(m.x - P.x, m.z - P.z) < 70 && road(m.x, m.z).d < .6) into.push({ x: m.x, z: m.z, r: .3 }) }
}
/** Out of the picture, and the part of a person that nobody else shares is given back to the graphics card. */
function gone(p: Person) { p.g.removeFromParent(); if (p instanceof Cast && p.kind) p.dispose(); else p.g.traverse(o => (o as THREE.SkinnedMesh).skeleton?.dispose()) }

/* ================================================================== *
 *  2. ROADS: the vehicles of traffic.ts as `Drivers`.                 *
 * ================================================================== */
/** The same names as in rides.ts. */
const CALLED: Record<string, string> = { angkot: 'Angkot', mpv: 'Arisan', hatch: 'Kutilang', sedan: 'Pejabat', pickup: 'Juragan' }
export class Roads implements Drivers {
  /** Cars with somebody at the wheel, for the cabins. */ readonly cars: Mover['car'][] = []
  private of = new Map<Mover, Ride>(); private back = new Map<Ride, Mover>(); private ids = 50000
  constructor(private traffic: Traffic) {}
  private ride(m: Mover): Ride {
    let q = this.of.get(m); if (!q) { const id = this.ids++; q = { id, kind: m.car ? 'car' : 'scooter', name: m.car ? CALLED[m.name] ?? 'Mobil' : m.tint % 2 ? 'Belalang 125' : 'Capung 110', g: m.g, car: m.car, x: 0, z: 0, heading: 0, speed: 0, lean: 0, owner: 'someone', hard: .1 + ((id * 37) % 85) / 100, on: true, driver: m.rider ?? null }; this.of.set(m, q); this.back.set(q, m) }
    const zf = m.car ? m.car.m.spec.zf : SCOOTER.zf; q.x = m.fx - sin(m.heading) * zf; q.z = m.fz - cos(m.heading) * zf; q.heading = m.heading; q.speed = m.v; q.lean = m.lean; return q
  }
  /** After the traffic has moved: whoever holds on to a vehicle sees where it is now. */
  update() { for (const m of this.of.keys()) this.ride(m); this.cars.length = 0; for (const m of this.traffic.movers) if (m.car) this.cars.push(m.car) }
  /** Vehicles whose body is within r metres. */
  near(x: number, z: number, r: number) { const o: Ride[] = []; for (const m of this.traffic.movers) { const dx = x - m.fx, dz = z - m.fz; if (abs(dx) > r + 7 || abs(dz) > r + 7) continue; const s = sin(m.heading), c = cos(m.heading), f = dx * s + dz * c; if (hypot(max(0, abs(dx * c - dz * s) - m.half), max(0, f - m.front, -m.back - f)) < r) o.push(this.ride(m)) } return o }
  /** Stop and wait, or drive on; rush = seconds of hurrying away. */
  hold(r: Ride, on: boolean, rush = 0) { const m = this.back.get(r); if (m) { m.kept = on; m.rush = rush; m.block = m.jam = m.wait = 0 } }
  /** The player has it now: out of the traffic, with all its parts showing and nobody on it. Traffic.limit sends another one out of sight. */
  detach(r: Ride) {
    const T = this.traffic, m = this.back.get(r); if (!m) return; this.ride(m); this.back.delete(r); this.of.delete(m); const i = T.movers.indexOf(m), k = m.path.q.indexOf(m); if (i >= 0) T.movers.splice(i, 1); if (k >= 0) m.path.q.splice(k, 1); for (const n of T.net.nodes) n.held.delete(m)
    for (const o of m.detail) o.visible = true; if (m.rider) gone(m.rider); r.driver = null
  }
}
