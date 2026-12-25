import { motor } from '../kendaraan/daftar'
import * as THREE from 'three'
import type { Person } from '../people'
import type { Mover, Traffic } from '../traffic'
import { Rng, clamp } from '../util'
import { cabinOf, limp } from './cabin'
import { strike, type PoseName } from './poses'
import type { Damage, Knock } from './crash'
import type { DriveInput, Rides } from './rides'
import type { Roads } from './town'
import type { Actor, Bus, Drivers, People, Place, Ride, XZ } from './types'

/* ------------------------------------------------------------------ *
 *  AFTERMATH: vehicles of the traffic that were knocked out of their  *
 *  lane. crash.ts throws them about; this decides what whoever sits   *
 *  in them does next: a fright, a horn, a few words, and then back    *
 *  into the lane with real driving. A wreck stays, blinks, and is     *
 *  only cleared away where nobody sees it.                            *
 *                                                                     *
 *  Host, each frame: update(dt, player) after the traffic has moved   *
 *  and before rides.update.                                           *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, atan2, min, max, PI } = Math, wrap = (a: number) => a - PI * 2 * Math.round(a / (PI * 2))
/** Somebody at the wheel of a car: seen through the glass by cabin.ts, here only the fact counts. */
const WHEEL = { look: { seed: 0, kid: false, height: 1 }, g: new THREE.Group(), bones: [], sit: 1, heading: 0, speed: 0 } as unknown as Person
type Step = 'hit' | 'wait' | 'back' | 'wreck' | 'down' | 'walk' | 'board' | 'out' | /** nobody steers it any more */ 'slump' | /** it stands, left behind */ 'gone'
type Case = {
  m: Mover; r: Ride; step: Step; /** seconds in this step, and since the first knock */ t: number; age: number; still: number; wait: number; /** 0 meek .. 1 hot-headed */ mood: number; /** the player did it */ mine: boolean; said: number; honk: number
  /** out of the car and cross: who, what they are doing, for how long, and in which pose */ act: Actor | null; leg: 'go' | 'rant' | 'home'; lt: number; pose: PoseName | ''; told: boolean; side: number; slow: number
  /** came off so many times; what stands in the way, for checks */ falls: number; why: string
  way: { x: number; z: number; a: number; off: number; s: number; lane: unknown }; look: number; rev: number; fwd: number; stuck: number; tries: number; kept: boolean; /** the rider, on foot */ man: Person | null; mx: number; mz: number; held: boolean
}
const SAY = {
  hot: ['Woi! Matamu di mana?!', 'Ganti rugi! Ganti!', 'Heh! Turun kamu!', 'Penyok, kan! Penyok!', 'Kamu kira ini bom-bom car?!', 'SIM-mu nembak, ya?!'],
  mild: ['Aduh! Baru lunas ini!', 'Lho, lho, lho... Mas!', 'Astaga. Ini mobil mertua.', 'Pelan-pelan, Mas!', 'Yah... bempernya.', 'Sabar, sabar. Orang sabar disayang bengkel.'],
  meek: ['Ampun, Mas! Saya jalan!', 'Nggak apa-apa, Mas! Nggak apa-apa!', 'Saya nggak lihat apa-apa!'],
  out: ['Turun! Turun sini!', 'Ini mobil baru dicuci, tahu!', 'Bempernya siapa yang bayar?!', 'Jangan pura-pura main HP!', 'Saya foto pelatmu, ya!', 'Kamu tahu saya siapa?! Saya juga lupa!'],
  go: ['Awas kalau ketemu lagi!', 'Sudah, sudah. Tensi saya naik.', 'Untung saya sabar!'], gone: ['MOBILKU! Hei! Mobilku!', 'Lho! Kok malah dibawa?!'],
  bike: ['Aduh, sikilku!', 'Motorku, Mas! Motorku!', 'Untung pakai helm.', 'Lecet semua ini, Mas!'],
}
export type AfterHost = {
  /** this person runs for their life */ flee?(a: Actor, x: number, z: number): void
  rides: Rides; place: Place; people: People; bus: Bus; /** does crash.ts move it right now */ held(r: Ride): boolean; damage(r: Ride): Readonly<Damage>; /** whole again */ mend(g: THREE.Object3D): void; mine(): Ride | null
  /** somebody uses the horn there */ horn?(x: number, z: number): void; /** the tick of hazard lights, 0 to 1 */ tick?(k: number): void; /** the player walks */ afoot(): boolean; /** for somebody on foot: walls and standing vehicles */ foot: Place; /** goes for the player now */ provoke?(a: Actor): boolean; /** nobody would see it vanish there */ hid(x: number, z: number): boolean; /** the player keeps it now */ taken?(r: Ride): void
}

/** Hazard lights: four amber lamps on every wreck that still has somebody waiting in it. One draw call, none without wrecks. */
export class Hazards {
  private mesh: THREE.InstancedMesh; private m = new THREE.Matrix4(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private t = 0
  constructor(scene: THREE.Object3D) { const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.35, .12) }); this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat, 24); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'lampu-hazard'; scene.add(this.mesh) }
  /** True on the frame they light up: that is the tick you hear. `of`: what is broken there, a dead lamp stays dark. */
  update(dt: number, rides: readonly Ride[], of?: (r: Ride) => Readonly<Damage>) {
    const was = this.t; this.t = (this.t + dt) % .74; const on = this.t < .38; let n = 0; if (on) for (const r of rides) { const c = r.car; if (n > 20) continue; if (!c) { r.g.updateMatrix(); const [, ly, lz] = motor(r.jenis ?? 'capung').lampu.belakang; for (const x of [.13, -.13]) this.mesh.setMatrixAt(n++, this.m.compose(this.p.set(x, ly + .065, lz + .105).applyMatrix4(r.g.matrix), this.q.setFromRotationMatrix(r.g.matrix), this.s.set(.04, .028, .016))); continue } const L = c.m.lampAt, D = of?.(r).lamps; r.g.updateMatrix(); for (const [a, k] of [[L.head, .02], [L.tail, -.02]] as const) for (const x of [1, -1]) { if (D?.[(a === L.head ? 0 : 2) + (x > 0 ? 0 : 1)]) continue; this.p.set(a.x * x * 1.02, a.y, a.z + k).applyMatrix4(r.g.matrix); this.mesh.setMatrixAt(n++, this.m.compose(this.p, this.q.setFromRotationMatrix(r.g.matrix), this.s.set(.075, .05, .03))) } }
    this.mesh.visible = n > 0; this.mesh.count = n; if (n) this.mesh.instanceMatrix.needsUpdate = true; return on && was > this.t && n > 0
  }
}

export class Aftermath implements Drivers {
  /** Cars with somebody at the wheel, in the traffic and out of it, for the cabins. */ readonly cars: Mover['car'][] = []
  readonly cases: Case[] = []; /** for checks */ stats = { knocked: 0, back: 0, wrecks: 0, cleared: 0, gaveUp: 0, slumped: 0, fled: 0 }
  private of = new Map<Ride, Case>(); private rng = new Rng(404); private P: XZ = { x: 0, z: 0 }; private io: DriveInput = { f: 0, s: 0, brake: false }; private sayT = 0; private honkT = 0
  private hazards: Hazards; private blinks: Ride[] = []
  constructor(scene: THREE.Object3D, private roads: Roads, private traffic: Traffic, private h: AfterHost) { traffic.onFresh = m => { h.mend(m.g); if (m.car) limp.cars.delete(m.car) }; this.hazards = new Hazards(scene) }

  /* ---------------- as Drivers: for the police, the neighbours and whoever wants to take a vehicle ---------------- */
  near(x: number, z: number, r: number) {
    const o = this.roads.near(x, z, r); for (const c of this.cases) if (c.r.driver && !c.held) { const q = c.r, s = sin(q.heading), k = cos(q.heading), dx = x - q.x, dz = z - q.z, w = q.car ? q.car.m.spec.W / 2 : .36, l = q.car ? q.car.m.spec.L / 2 : .95; if (hypot(max(0, abs(dx * k - dz * s) - w), max(0, abs(dx * s + dz * k) - l)) < r) o.push(q) } return o
  }
  hold(r: Ride, on: boolean, rush = 0) { const c = this.of.get(r); if (!c) { this.roads.hold(r, on, rush); return } c.kept = on; if (!on && rush) { c.wait = 0; c.m.rush = rush } }
  detach(r: Ride) { const c = this.of.get(r); if (!c) { this.roads.detach(r); return } this.close(c); this.traffic.lost(c.m); const p = c.m.rider; if (p) { p.g.removeFromParent(); p.g.traverse(o => (o as THREE.SkinnedMesh).skeleton?.dispose()) } r.driver = null }
  update0() { this.roads.update(); this.cars.length = 0; for (const c of this.roads.cars) this.cars.push(c); for (const c of this.cases) if (c.m.car && c.r.driver) this.cars.push(c.m.car) }

  /* ---------------- shots: gunfire.ts ---------------- */
  private frights: { m: Mover; t: number; stuck: number; x: number; z: number; far: number }[] = []
  manned(r: Ride) { return !!r.driver || !!this.traffic.moverOf(r.g) }
  /** Off at full speed, whatever they were doing. */
  bolt(r: Ride, sec: number) {
    const c = this.of.get(r), m = c?.m ?? this.traffic.moverOf(r.g); if (!m || c?.step === 'slump' || c?.step === 'gone') return; m.rush = max(m.rush ?? 0, sec); m.pause = 0; if (c) { c.told = true; c.mine = false; c.wait = min(c.wait, c.t + .2); c.honk = 0 }
  }
  /** Everybody at the wheel who hears it steps on it. Whoever is boxed in close by leaves the car and runs. */
  scare(x: number, z: number) {
    const q = this.rng; for (const m of [...this.traffic.movers, ...this.cases.map(c => c.m)]) { const d = hypot(m.g.position.x - x, m.g.position.z - z); if (d > 85) continue; const f = this.frights.find(e => e.m === m); if (f) { f.x = x; f.z = z; f.far = max(f.far, 6); continue } this.frights.push({ m, t: q.range(.12, .5) + d * .006, stuck: 0, x, z, far: q.range(9, 15) }) }
  }
  private fright(dt: number) {
    for (let i = this.frights.length - 1; i >= 0; i--) {
      const f = this.frights[i], m = f.m, r = this.rideOf(m); if (f.t > 0) { if ((f.t -= dt) > 0) continue; m.rush = max(m.rush ?? 0, f.far); m.pause = 0; if (r) this.bolt(r, f.far); const d = hypot(m.g.position.x - this.P.x, m.g.position.z - this.P.z); if (d < 40 && this.honkT <= 0 && this.rng.chance(.4)) { this.honkT = .5; this.h.horn?.(m.g.position.x, m.g.position.z) } }
      if ((f.far -= dt) < 0) { this.frights.splice(i, 1); continue } if (!m.car) continue; const v = r ? abs(r.speed) : m.v, d = hypot(m.g.position.x - f.x, m.g.position.z - f.z); f.stuck = v < .6 && d < 20 ? f.stuck + dt : 0; if (f.stuck > 1.6 && this.leave(m)) this.frights.splice(i, 1)
    }
  }
  private rideOf(m: Mover) { for (const c of this.cases) if (c.m === m) return c.r; return null }
  /** Out of the car and away, passengers too. */
  private leave(m: Mover) {
    const cab = cabinOf(m.car!), c0 = this.cases.find(c => c.m === m); if (!cab?.driver || limp.cars.has(m.car!) || (c0 && (c0.step === 'out' || c0.step === 'gone' || c0.step === 'slump')) || m.kept) return false; const r = c0?.r ?? this.roads.near(m.g.position.x, m.g.position.z, 1).find(q => q.g === m.g); if (!r || r === this.h.mine() || (!c0 && !this.knocked(r))) return false; const c = this.of.get(r)!, s = cab.spots().pulled
    PT.x = s.x; PT.z = s.z; if (this.h.place.collide(PT, .25) && hypot(PT.x - s.x, PT.z - s.z) > .3) return false; const look = cab.leave(); if (!look) return false; cab.door(1); this.h.rides.unseat(r); r.on = true; this.go(c, 'gone'); c.told = true; this.stats.fled++; const a = this.h.people.add(look, { x: PT.x, z: PT.z, a: r.heading - PI / 2 }); this.h.flee?.(a, this.P.x, this.P.z); this.bail(c); return true
  }
  /** Nobody can steer it any more: the foot stays where it was, the head is on the horn, and it goes where it likes until something stops it. */
  slump(r: Ride) {
    if (!r.car) return false; if (!this.of.has(r)) { const v = r.speed, a = r.heading; if (!this.knocked(r)) return false; this.h.rides.lend(r); this.h.rides.regain(r, { x: r.x, z: r.z, heading: a, speed: v, vx: sin(a) * v, vz: cos(a) * v, om: 0, lean: 0, wob: 0, lying: false, still: false }) } if (!r.driver) return false; const c = this.of.get(r)!, q = this.rng; if (c.step === 'out' || c.step === 'gone') return false; this.go(c, 'slump'); c.side = (q.chance(.5) ? 1 : -1) * q.range(.12, .42); c.fwd = abs(r.speed) > 2 ? q.range(.5, 1.5) : 0; c.honk = .25; c.still = 0; c.told = false; c.mine = false; this.stats.slumped++; return true
  }
  /** The passengers, on the side of the pavement where there is room. */
  private bail(c: Case) {
    const r = c.r, cab = cabinOf(r.car!); if (!cab) return; const s = sin(r.heading), k = cos(r.heading), w = r.car!.m.spec.W / 2 + .5; cab.bail().forEach((look, i) => {
      for (const e of [1, -1]) { const X = w * e, Z = .2 - i * .75; PT.x = r.x + X * k + Z * s; PT.z = r.z - X * s + Z * k; const x = PT.x, z = PT.z; if (this.h.place.collide(PT, .25) && hypot(PT.x - x, PT.z - z) > .4) continue; const a = this.h.people.add(look, { x: PT.x, z: PT.z, a: r.heading + e * PI / 2 }); if (this.h.flee) this.h.flee(a, this.P.x, this.P.z); else this.h.people.give(a); return } })
  }

  /* ---------------- what crash.ts reports ---------------- */
  /** It is hit: out of its lane, with whoever drives it still in or on it. */
  knocked(r: Ride) {
    const m = this.traffic.moverOf(r.g); if (!m) return false; const v = m.v, R = this.roads as unknown as { of: Map<Mover, Ride>; back: Map<Ride, Mover> }; R.of.delete(m); R.back.delete(r); this.traffic.drop(m); r.driver = m.rider ?? WHEEL; r.speed = v; this.h.rides.adopt(r); this.stats.knocked++
    const q = this.rng, c: Case = { m, r, step: 'hit', t: 0, age: 0, still: 0, wait: q.range(2, 5.6), mood: clamp(q.range(-.1, 1.1)), falls: 0, why: '', act: null, leg: 'go', lt: 0, pose: '', told: false, side: 0, slow: 0, mine: false, said: 0, honk: q.range(.25, .7), way: { x: 0, z: 0, a: 0, off: 0, s: 0, lane: null }, look: 0, rev: 0, fwd: 0, stuck: 0, tries: 0, kept: !!m.kept, man: null, mx: 0, mz: 0, held: true }; this.cases.push(c); this.of.set(r, c); this.gawk(r.x, r.z); return true
  }
  /** Every knock: who did it, and a second one starts the fright anew. */
  knock(k: Knock) {
    const me = this.h.mine(); for (const [r, o] of [[k.ride, k.other], [k.other, k.ride]] as const) { const c = r && this.of.get(r); if (!c) continue; if (me && o === me) c.mine = true; if (k.dv > 1 && (c.step === 'wait' || c.step === 'back' || c.step === 'wreck')) { if (c.step !== 'wreck') this.go(c, 'hit'); c.still = 0; c.honk = this.rng.range(.2, .6) } }
    if (k.dv > 4) this.gawk(k.x, k.z)
  }
  /** The rider who was thrown off is on their feet again. True: they go back to their scooter. */
  up(p: Person, r: Ride) { const c = this.of.get(r); if (!c || c.m.rider !== p || r.driver) return false; c.man = p; c.falls++; c.mx = p.g.position.x; c.mz = p.g.position.z; p.sit = 0; this.go(c, 'walk'); this.say(c, SAY.bike, p); return true }
  /** Passers-by stop and look. */
  gawk(x: number, z: number) { for (const a of this.h.people.near(x, z, 17)) { if (a.by || a.p.sit) continue; const w = (a as Actor & { w?: { hold: number; face: number | null; legs: { cross?: unknown }[]; role: string } | null }).w; if (!w || w.role === 'sit' || w.legs[0]?.cross || w.hold > .5) continue; w.hold = this.rng.range(1.6, 4.5); w.face = atan2(x - a.x, z - a.z) } }

  /* ---------------- every frame ---------------- */
  update(dt: number, P: XZ) {
    this.P.x = P.x; this.P.z = P.z; this.sayT -= dt; this.honkT -= dt; this.fright(dt); const mine = this.h.mine(); for (let i = this.cases.length - 1; i >= 0; i--) {
      const c = this.cases[i], r = c.r; c.t += dt; c.age += dt; c.held = this.h.held(r); if (r === mine || !this.h.rides.all.includes(r)) { this.close(c); this.traffic.lost(c.m); if (r === mine) this.h.taken?.(r); continue }
      const d = hypot(r.x - P.x, r.z - P.z); if (!c.held && d > (c.step === 'back' ? 150 : 95) && this.h.hid(r.x, r.z)) { this.clear(c); continue } this.one(c, dt, d) }
    for (const c of this.cases) { const L = this.lumps(c.r), on = !c.held && (c.step === 'wreck' || c.step === 'down' || c.step === 'gone'); if (L.length && !!L[0].wreck !== on) for (const q of L) q.wreck = on }
    this.blinks.length = 0; for (const c of this.cases) if (c.r.car && c.r.driver && (c.step === 'wreck' || (c.step === 'wait' && c.mood < .8)) && hypot(c.r.x - P.x, c.r.z - P.z) < 110) this.blinks.push(c.r); if (this.hazards.update(dt, this.blinks, q => this.h.damage(q))) { let d = 1e9; for (const r of this.blinks) d = min(d, hypot(r.x - P.x, r.z - P.z)); if (d < 14) this.h.tick?.(1 - d / 14) }
    this.update0()
  }
  private go(c: Case, s: Step) { c.step = s; c.t = 0 }
  private one(c: Case, dt: number, d: number) {
    const r = c.r, io = this.io, R = this.h.rides; io.f = io.s = 0; io.brake = true
    if (c.step === 'out') { this.rant(c, dt); return }
    if (c.step === 'slump') {
      const v = abs(r.speed); io.brake = c.t > 7; io.f = c.t < c.fwd && v < 9 ? .5 : 0; io.s = c.side * min(1, c.t * 1.4); R.drive(r, io, dt); if (c.t < 4.2 && (c.honk -= dt) < 0) { c.honk = .3; if (d < 70) this.h.horn?.(r.x, r.z) }
      c.still = !c.held && v < .35 ? c.still + dt : 0; if (c.still > .4 || c.t > 12) { this.go(c, 'gone'); c.told = false } return }
    if (c.step === 'gone') { if (r.driver) R.drive(r, io, dt); if (!c.told && c.t > .5) { c.told = true; this.bail(c) } return }
    if (!r.driver) { if (c.step === 'walk') this.walk(c, dt, d); else if (c.step !== 'down' && c.step !== 'wreck') this.go(c, 'down'); else if (c.step === 'down' && c.t > 14 && !c.man) this.go(c, 'wreck'); return }
    if (c.honk > 0 && c.mine && r.car && (c.honk -= dt) <= 0 && c.mood > .25 && this.honkT <= 0 && d < 45) { this.honkT = 1.2; this.h.horn?.(r.x, r.z) }
    if (c.step === 'hit') { io.brake = c.age > .55 || !c.held; R.drive(r, io, dt); c.still = !c.held && abs(r.speed) < .35 ? c.still + dt : 0; if (c.still < .3) return; const D = this.h.damage(r); if (r.car && (D.smoke > .3 || max(D.front, D.back) > .93)) { this.stats.wrecks++; this.go(c, 'wreck'); this.say(c, SAY.mild); return } this.go(c, 'wait'); if (c.said < 2) this.say(c, c.mood > .62 ? SAY.hot : c.mood < .22 && c.mine ? SAY.meek : SAY.mild); if (c.mood < .22 && c.mine) { c.wait = min(c.wait, 1); c.m.rush = 6 } else if (this.cross(c)) c.wait = min(c.wait, 1.5); return }
    if (c.step === 'wreck') { R.drive(r, io, dt); return }
    if (c.step === 'wait') { R.drive(r, io, dt); if (c.t > c.wait && !c.kept && !c.told && this.cross(c)) { c.told = true; if (d < 15 && this.climb(c)) return } if (c.t > c.wait && !c.kept && !(c.t < c.wait + 6 && d < 3.2 && !c.m.rush /* scared: off, whoever stands beside it */)) { this.go(c, 'back'); c.look = c.rev = c.stuck = 0; c.fwd = 0 } return }
    if (c.step === 'board') { R.drive(r, io, dt); if (c.t > 1) { this.go(c, 'wait'); c.wait = .6 } return }
    if (c.kept) { R.drive(r, io, dt); return } this.home(c, dt); R.drive(r, io, dt)
  }
  /** Steers for a point on the lane a little way ahead, backs up when that is behind or something is in front, and slips into the traffic as soon as it runs along it. */
  private home(c: Case, dt: number) {
    const r = c.r, m = c.m, io = this.io, T = this.traffic, W = c.way, v = r.speed, zf = r.car ? r.car.m.spec.zf : motor(r.jenis ?? 'capung').roda.zf, s = sin(r.heading), k = cos(r.heading); io.brake = false
    if ((c.look -= dt) <= 0) { c.look = .12; if (!T.way(m, r.x + s * zf, r.z + k * zf, r.heading, clamp(3.4 + abs(v) * .7, r.car ? 5.4 : 3.6, 8), W)) { io.brake = true; if (c.t > 4) { this.go(c, 'wreck'); this.stats.gaveUp++ } return } if (c.rev <= 0 && v > .4 && T.rejoin(m, r.x, r.z, r.heading, v, W.lane)) { this.back(c); return } }
    const e = wrap(atan2(W.x - r.x, W.z - r.z) - r.heading), rush = m.rush ? 1.5 : 1, turn = c.tries % 3 === 2 && abs(v) < 2.5 ? 0 : 1 /* wedged: turning only swings the tail back into whatever is there, so now and then they pull straight away first */
    if (c.rev > 0) { c.rev -= dt; const b = this.blocked(c, -1, 1.3); io.f = b ? 1 : -.75; io.s = clamp(e * 2, -1, 1) * turn; if (b || c.rev <= 0) { c.rev = 0; c.fwd = 1.4; c.stuck = 0 } return }
    c.fwd -= dt; const b = this.blocked(c, 1, 1.4 + abs(v) * .75), want = b ? 0 : (abs(e) > .9 ? 2.3 : 4.4) * rush; io.s = clamp(-e * 1.9, -1, 1) * turn; io.f = v < want - .3 ? .7 : v > want + .4 ? -.7 : .12; if (!want && abs(v) < .4) { io.f = 0; io.brake = true }
    c.stuck = abs(v) < .35 ? c.stuck + dt : max(0, c.stuck - dt * .7); if (c.stuck > (b === 2 ? 3.5 : 1.1) || (abs(e) > 1.75 && c.fwd <= 0 && c.t > .3)) { c.stuck = 0; c.rev = this.rng.range(1.1, 1.9); if (++c.tries > 14) { this.stats.gaveUp++; this.go(c, 'wreck') } }
  }
  /** 0 free, 1 something that stays there, 2 somebody who will move on. */
  private blocked(c: Case, dir: 1 | -1, reach: number): 0 | 1 | 2 {
    const r = c.r, s = sin(r.heading) * dir, k = cos(r.heading) * dir, hw = r.car ? r.car.m.spec.W / 2 : .36, hl = r.car ? r.car.m.spec.L / 2 : .95, hit = (x: number, z: number, q: number, wide: number) => { const dx = x - r.x, dz = z - r.z, f = dx * s + dz * k; return f > 0 && f - hl - q < reach && abs(dx * k - dz * s) < hw + q + wide && !!(c.why = `${x.toFixed(0)},${z.toFixed(0)}`) }
    if (hit(this.P.x, this.P.z, .4, .35)) return 2; for (const a of this.h.people.near(r.x, r.z, hl + reach + 1)) if (hit(a.x, a.z, .3, .3)) return 2
    for (const o of this.traffic.movers) if (abs(o.fx - r.x) < 13 && abs(o.fz - r.z) < 13) for (let i = 0; i < 3; i++) { const a = o.front - o.half - ((o.front + o.back - o.half * 2) * i) / 2; if (hit(o.fx + sin(o.heading) * a, o.fz + cos(o.heading) * a, o.half, .15)) return 2 }
    this.out.length = 0; for (const o of this.h.rides.bodies(r.x, r.z, hl + reach + 1, this.out)) { let own = false; for (const q of this.lumps(r)) if (q === o) own = true; if (!own && hit(o.x, o.z, o.r, .12)) return 1 } return 0
  }
  private out: (XZ & { r: number })[] = []
  /** The circles that stand for this vehicle in the way of others. */
  private lumps(r: Ride) { return (this.h.rides as unknown as { of: Map<Ride, { lumps: (XZ & { wreck?: boolean })[] }> }).of.get(r)?.lumps ?? [] }
  /** Into the lane: from here on it is ordinary traffic again. */
  private back(c: Case) { const w = this.h.rides.release(c.r), m = c.m; this.close(c); if (m.rider) { m.wheels = w as THREE.Mesh[]; m.detail = [m.rider.g]; for (const o of m.detail) o.visible = true } m.far = false; c.r.driver = null; this.stats.back++ }
  private close(c: Case) { if (c.act) { const a = c.act, mine = c.r === this.h.mine(); strike(a.p, '', 0); if (a.by === 'sopir') this.h.people.give(a); if (mine && !a.by) { this.sayT = 0; this.say(c, SAY.gone, a.p); this.h.provoke?.(a) } c.act = null } const i = this.cases.indexOf(c); if (i >= 0) this.cases.splice(i, 1); this.of.delete(c.r); if (c.man && !c.r.driver) this.free(c) }
  /** The rider has nothing to ride any more and walks on as a passer-by. */
  private free(c: Case) { const p = c.man!; c.man = null; const n = this.h.people.add(p.look, { x: c.mx, z: c.mz, a: p.heading }); p.g.removeFromParent(); this.h.people.give(n) }
  /** Far away and out of sight: whole again, and back among those that can be sent on their way. */
  private clear(c: Case) { if (c.r.car) limp.cars.delete(c.r.car); const m = c.m, w = this.h.rides.release(c.r); if (c.man) { c.man = null } if (c.act) { if (c.act.by === 'sopir') this.h.people.give(c.act); c.act = null } const i = this.cases.indexOf(c); this.cases.splice(i, 1); this.of.delete(c.r); if (m.rider) { const p = m.rider; m.wheels = w as THREE.Mesh[]; m.detail = [p.g]; if (c.r.driver !== p) { this.traffic.lost(m); m.g.removeFromParent(); p.g.removeFromParent(); this.stats.cleared++; return } } this.h.mend(m.g); this.traffic.shelve(m); this.stats.cleared++ }

  /* ---------------- on foot, back to the scooter ---------------- */
  private walk(c: Case, dt: number, d: number) {
    const p = c.man!, r = c.r; if (c.held) { p.speed = 0; this.draw(c, dt); return } const D = this.h.damage(r), dx = r.x - c.mx, dz = r.z - c.mz, L = hypot(dx, dz); if (L > 30 || D.front > .97 || c.t > 25) { this.go(c, 'wreck'); this.free(c); return }
    const s = sin(r.heading), k = cos(r.heading), side = -dx * k + dz * s > 0 ? 1 : -1, tx = r.x + k * side * .55 - c.mx, tz = r.z - s * side * .55 - c.mz, q = hypot(tx, tz); if (c.t < .5) { p.speed = 0; this.draw(c, dt); return }
    if (q < .24 || L < (r.car ? 0 : 1.05)) { if (c.falls > 1) { this.go(c, 'wreck'); this.free(c); return } /* twice is enough, they walk */ p.g.visible = true; if (this.h.rides.mount(r, p, false)) { c.man = null; this.go(c, 'board') } return }
    const v = min(1.7, q * 3), a = atan2(tx, tz); p.heading += wrap(a - p.heading) * min(1, dt * 7); PT.x = c.mx + (tx / q) * v * dt; PT.z = c.mz + (tz / q) * v * dt; this.h.place.collide(PT, .22); c.mx = PT.x; c.mz = PT.z; p.speed = v; void d; this.draw(c, dt)
  }
  private draw(c: Case, dt: number) { const p = c.man!, g = p.g; const y = this.h.place.h(c.mx, c.mz); g.position.set(c.mx, abs(g.position.y - y) > .5 ? y : g.position.y + (y - g.position.y) * min(1, dt * 14), c.mz); g.rotation.set(0, p.heading, 0); g.visible = hypot(c.mx - this.P.x, c.mz - this.P.z) < 90; p.update(dt) }

  /* ---------------- out of the car, to have a word ---------------- */
  private cross(c: Case) { return c.mine && !!c.r.car && c.mood > .6 }
  private door(c: Case) { return cabinOf(c.r.car!)?.spots().pulled ?? null }
  /** Out on the driver's side, when there is room to stand and the player is still about. */
  private climb(c: Case) {
    const r = c.r, cab = cabinOf(r.car!), at = this.door(c); if (!cab?.driver || !at) return false; PT.x = at.x; PT.z = at.z; if (this.h.place.collide(PT, .25) && hypot(PT.x - at.x, PT.z - at.z) > .12) return false; for (const a of this.h.people.near(at.x, at.z, 1.2)) if (a.p.look.kid) return false
    const look = cab.leave(); if (!look) return false; const P = this.h.people, a = P.add(look, { x: at.x, z: at.z, a: r.heading - PI / 2 }); if (!P.take(a, 'sopir')) return false; cab.door(1); a.brave = c.mood; this.h.rides.unseat(r); c.act = a; c.leg = 'go'; c.lt = c.slow = 0; c.pose = ''; this.go(c, 'out'); return true
  }
  /** Where to have it out: right in front of the player, or beside the window they sit at. Never on the side where a wall is. */
  private window() {
    const q = this.h.mine(), W = this.at; W.x = this.P.x; W.z = this.P.z; if (!q) return W; const s = sin(q.heading), k = cos(q.heading), l = q.car ? q.car.m.spec.W / 2 + .62 : .95; for (const e of [-1, 1]) { W.x = q.x + k * l * e + s * .3; W.z = q.z - s * l * e + k * .3; PT.x = W.x; PT.z = W.z; if (!this.h.place.collide(PT, .24)) break } return W
  }
  private at: XZ = { x: 0, z: 0 }
  private stride(c: Case, a: Actor, x: number, z: number, v: number, dt: number) {
    const dx = x - a.x, dz = z - a.z, L = hypot(dx, dz), p = a.p; if (L < .05) { a.v = 0; return L } const to = atan2(dx, dz) + c.side; p.heading += wrap(to - p.heading) * min(1, dt * 8); const s = min(v, L * 3), x0 = a.x, z0 = a.z; PT.x = a.x + sin(to) * s * dt; PT.z = a.z + cos(to) * s * dt; this.h.foot.collide(PT, .24); a.x = PT.x; a.z = PT.z; const w = hypot(a.x - x0, a.z - z0) / dt; a.v = w
    if (c.side) { if ((c.slow -= dt) < 0) c.side = c.slow = 0 } else { c.slow = w < s * .35 ? c.slow + dt : max(0, c.slow - dt); if (c.slow > .4) { c.side = this.rng.chance(.5) ? 1.25 : -1.25; c.slow = .9 } } // round the car that is in the way
    return L
  }
  private rant(c: Case, dt: number) {
    const a = c.act!, r = c.r, P = this.P, R = this.h.people; c.lt += dt; if (c.t > .8 && c.t - dt <= .8) cabinOf(r.car!)?.door(0)
    if (a.by !== 'sopir') { if (a.by === null && c.t < 60 && hypot(a.x - r.x, a.z - r.z) < 26 && R.take(a, 'sopir')) { c.leg = 'home'; c.lt = 0; c.told = true } else if (a.by === null || c.t > 75) { c.act = null; this.go(c, 'wreck') } return } // in a fight, or lying down
    const me = hypot(a.x - P.x, a.z - P.z), foot = this.h.afoot(); if (c.leg === 'go') { c.pose = ''; const W = this.window(), q = foot ? 1.35 : .5; if (me > 17 || hypot(P.x - r.x, P.z - r.z) > 20) { c.leg = 'home'; c.lt = 0; this.say(c, SAY.go, a.p) } else if (hypot(a.x - W.x, a.z - W.z) < q || c.lt > 9) { c.leg = 'rant'; c.lt = 0 } else this.stride(c, a, W.x, W.z, 1.9, dt); return }
    if (c.leg === 'rant') {
      a.v = 0; a.p.heading += wrap(atan2(P.x - a.x, P.z - a.z) - a.p.heading) * min(1, dt * 7); const n = Math.floor(c.lt / 2.3); c.pose = c.lt % 2.3 > 1.9 ? '' : n % 2 ? 'point' : 'shout'; if (Math.floor((c.lt - dt) / 2.3) !== n || c.lt === dt) { this.sayT = min(this.sayT, 0); this.say(c, SAY.out, a.p) }
      if (foot && c.mood > .88 && c.lt > 1.6 && this.h.provoke?.(a)) { c.pose = ''; return } if (c.lt > 5 + c.mood * 3 || me > 6) { c.leg = 'home'; c.lt = 0; c.pose = ''; this.sayT = 0; this.say(c, SAY.go, a.p) } return }
    const at = this.door(c); c.pose = ''; if (!at) { this.h.people.give(a); c.act = null; this.go(c, 'wreck'); return } const L = this.stride(c, a, at.x, at.z, 1.6, dt); if (L < .45 || (L < 1.6 && c.lt > 6)) { c.act = null; strike(a.p, '', 0); R.remove(a); cabinOf(r.car!)?.close(); r.driver = WHEEL; r.on = true; this.go(c, 'board') } else if (c.lt > 25) { c.act = null; R.give(a); this.go(c, 'wreck') }
  }
  /** After the people have been drawn: whoever is having their say. */
  gesture(dt: number) { for (const c of this.cases) if (c.act?.by === 'sopir' && c.act.p.g.visible) strike(c.act.p, c.pose, dt) }
  /** Somebody else needs them: they were run over, or hit. */
  lose(a: Actor) { if (this.cases.some(c => c.act === a)) this.h.people.give(a) }

  /** Not what was said just now. */
  private fresh(list: string[]) { let t = this.rng.pick(list); for (let i = 0; i < 6 && this.last.includes(t); i++) t = this.rng.pick(list); this.last.push(t); if (this.last.length > 4) this.last.shift(); return t } private last: string[] = []
  private say(c: Case, list: string[], who?: Person) {
    c.said++; const r = c.r, p = who ?? (r.car ? cabinOf(r.car)?.driver : r.driver); if (!p || this.sayT > 0 || hypot(r.x - this.P.x, r.z - this.P.z) > 26) return; this.sayT = 1.6; this.h.bus.emit({ t: 'shout', text: this.fresh(list), who: c.act?.p === p ? c.act : { p, x: r.x, z: r.z, v: 0, by: 'sopir', brave: c.mood } })
  }
}
const PT: XZ = { x: 0, z: 0 }
