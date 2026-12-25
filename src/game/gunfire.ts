import * as THREE from 'three'
import type { Actor, Drivers, Ride, XZ } from './types'
import type { Rides } from './rides'
import { isChild } from './combat'
import { cabinOf, limp, seatOf } from './cabin'
import { motor } from '../kendaraan/daftar'
import { Rng } from '../util'

/* ------------------------------------------------------------------ *
 *  GUNFIRE: people in cars and on scooters when somebody shoots.      *
 *  A round meets glass, metal or whoever sits there. Below the        *
 *  windows the metal holds; children are never hit: a round that      *
 *  would reach one ends in the bodywork.                              *
 * ------------------------------------------------------------------ */
export type Aim = { t: number; ride: Ride | null; who: 'driver' | 'passenger' | 'body'; /** which passenger */ n: number; zone: 'chest' | 'leg' | 'arm' }
export type GunHost = {
  rides: Rides
  drivers: Drivers & { /** somebody is at the wheel: cars in the traffic have no person of their own until you look closely */ manned(r: Ride): boolean; /** a driver who can no longer drive */ slump(r: Ride): boolean; /** off at full speed */ bolt(r: Ride, sec: number): void; /** everybody at the wheel within earshot */ scare(x: number, z: number): void }
  /** knocks somebody off a scooter, who then stays down for so many seconds */ tip(r: Ride, side: 1 | -1, sec: number): boolean
  /** a police vehicle: they do not run */ police(r: Ride): boolean; /** the crew of a police car gets out */ alight(r: Ride): void
  shot(a: Actor, zone: 'chest' | 'leg' | 'arm', dx: number, dz: number): void
  /** a crime somebody may have seen */ crime(at: XZ, ride: Ride): void
  sound(n: 'bodi' | 'badan', k: number, at: XZ): void
}
const { sin, cos, abs, hypot, min, max, atan2, PI } = Math, wrap = (a: number) => { a = (a + PI) % (PI * 2); return a < 0 ? a + PI : a - PI }
const I = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3()
/** How far along the ray a box starts; 1e9: past it, or standing inside it. */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
  let a = -1e9, b = 1e9; for (const [p, v, l, h] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) { if (abs(v) < 1e-7) { if (p < l || p > h) return 1e9; continue } const s = (l - p) / v, e = (h - p) / v; a = max(a, min(s, e)); b = min(b, max(s, e)) }
  return a > b || a < 0 ? 1e9 : a
}

export class Gunfire {
  private near: Ride[] = []; private manned = new Set<Ride>(); private rng = new Rng(717); private hit: Aim = { t: 0, ride: null, who: 'body', n: 0, zone: 'chest' }; private pulled: { a: Actor; t: number }[] = []
  stats = { drivers: 0, riders: 0, passengers: 0, body: 0 }
  constructor(private h: GunHost) {}
  /** Every so often while the sights are up: which vehicles are worth a look. */
  look(eye: THREE.Vector3, dir: THREE.Vector3, far: number) {
    const L = this.near, a = atan2(dir.x, dir.z); L.length = 0; this.manned.clear(); const add = (r: Ride) => { const x = r.g.position.x - eye.x, z = r.g.position.z - eye.z, q = hypot(x, z); if (q < far && (q < 6 || abs(wrap(atan2(x, z) - a)) < .75) && !L.includes(r)) { L.push(r); if (this.h.drivers.manned(r)) this.manned.add(r) } }
    for (const r of this.h.drivers.near(eye.x, eye.z, far)) add(r); for (const r of this.h.rides.all) add(r)
  }
  /** The first vehicle on the way of a round. Between `from` and `far` metres. */
  trace(O: THREE.Vector3, D: THREE.Vector3, from: number, far: number): Aim | null {
    const h = this.hit; h.ride = null; h.t = far; for (const r of this.near) {
      const g = r.g; if (!g.parent || !g.visible) continue; g.updateMatrix(); I.copy(g.matrix).invert(); o.copy(O).applyMatrix4(I); d.copy(D).transformDirection(I); if (r.car) this.car(r, from); else this.bike(r, from)
    } return h.ride ? h : null
  }
  /** Somebody who sits with their hips at (x, y, z). Returns how far along the ray, or 1e9. */
  private sitter(x: number, y: number, z: number, size: number, low: number): number {
    const q = d.x * d.x + d.z * d.z; if (q < 1e-6) return 1e9; const k = ((x - o.x) * d.x + (z - o.z) * d.z) / q; if (k <= 0) return 1e9; const off = hypot(o.x + d.x * k - x, o.z + d.z * k - z), Y = o.y + d.y * k; if (off > .31 * size || Y < y + low || Y > y + .95 * size) return 1e9
    this.off = off / size; this.up = Y - y; return k
  }
  private off = 0; private up = 0
  private put(r: Ride, t: number, who: Aim['who'], zone: Aim['zone'], n = 0) { const h = this.hit; h.ride = r; h.t = t; h.who = who; h.zone = zone; h.n = n }
  private car(r: Ride, from: number) {
    const s = r.car!.m.spec, h = this.hit, hw = s.W / 2, L = s.L / 2, metal = box(-hw, hw, s.sill - .1, s.belt, -L, L), door = box(-hw, hw, s.sill - .1, s.belt - .13, -L, L), glass = box(-hw + .1, hw - .1, s.belt, s.H, (s.g[0] + s.g[2]) / 2, (s.g[1] + s.g[3]) / 2)
    const load = s.box ? box(-hw, hw, ...s.box) : 1e9; if (s.bed && glass > 1e8 && metal > 1e8 && load > 1e8) return; const cab = cabinOf(r.car!); let t = 1e9, n = -1, zone: Aim['zone'] = 'chest'
    if (this.manned.has(r) || cab?.driver) { const p = seatOf(r.car!), k = this.sitter(p.x, p.y, p.z, 1, -.1); if (k < min(door, 1e8)) { t = k; zone = this.off > .2 ? 'arm' : 'chest' } }
    if (cab) { const off = cab.driver ? 1 : 0; for (let i = off; i < cab.people.length; i++) { const p = cab.people[i]; if (isChild(p.look) || limp.people.has(p)) continue; const q = p.g.position, k = this.sitter(q.x, q.y + .93 * p.look.height, q.z, p.look.height, -.1); if (k < min(t, door)) { t = k; n = i; zone = this.off > .2 ? 'arm' : 'chest' } } }
    if (t < 1e8) { if (t > from && t < h.t) this.put(r, t, n < 0 ? 'driver' : 'passenger', zone, n); return }
    const b = min(metal, glass, load); if (b > from && b < h.t) this.put(r, b, 'body', 'chest')
  }
  private bike(r: Ride, from: number) {
    const h = this.hit, p = r.driver; if (p && !isChild(p.look)) { const D = motor(r.jenis ?? 'capung').duduk, k = this.sitter(0, D.y, D.z, p.look.height, -.4); if (k > from && k < h.t) { this.put(r, k, 'driver', this.up < .04 ? 'leg' : this.off > .2 ? 'arm' : 'chest'); return } }
    const b = box(-.22, .22, .12, .74, -.85, .95); if (b > from && b < h.t) this.put(r, b, 'body', 'chest')
  }

  /** A round got there. (dx, dz): which way it flew. */
  struck(a: Aim, dx: number, dz: number, at: XZ) {
    const r = a.ride!, H = this.h, S = this.stats, q = this.rng
    if (a.who === 'body') { S.body++; H.sound('bodi', .5, at); if (!H.drivers.manned(r)) return; if (!H.police(r)) H.drivers.bolt(r, q.range(12, 18)); else if (r.car) H.alight(r); return }
    H.sound('badan', .8, at); H.crime(at, r); if (r.car && H.police(r)) { H.alight(r); return }
    if (a.who === 'passenger') { S.passengers++; const p = cabinOf(r.car!)?.people[a.n]; if (p && a.zone === 'chest') limp.people.add(p); H.drivers.bolt(r, q.range(14, 20)); return }
    if (a.zone === 'arm' && !H.police(r)) { H.drivers.bolt(r, q.range(14, 20)); return }
    if (r.car) { S.drivers++; limp.cars.add(r.car); if (!H.drivers.slump(r)) limp.cars.delete(r.car); return }
    S.riders++; H.tip(r, dx * cos(r.heading) - dz * sin(r.heading) > 0 ? 1 : -1, a.zone === 'chest' ? q.range(30, 50) : q.range(7, 11))
  }
  /** The sights rest on somebody at the wheel. They do not wait for what comes next. */
  threaten(a: Aim) { if (a.who !== 'body' && a.ride && !this.h.police(a.ride)) this.h.drivers.bolt(a.ride, 8) }
  /** Pulled out of a car after a round at the wheel: they do not stand up. */
  hauled(a: Actor, r?: Ride) { if (r?.car && limp.cars.delete(r.car)) this.pulled.push({ a, t: 0 }) }
  update(dt: number) { for (let i = this.pulled.length - 1; i >= 0; i--) { const p = this.pulled[i]; p.t += dt; if (p.a.by === 'jack' && p.t < 6) continue; this.pulled.splice(i, 1); this.h.shot(p.a, 'chest', sin(p.a.p.heading), cos(p.a.p.heading)) } }
}
