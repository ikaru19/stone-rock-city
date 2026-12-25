import * as THREE from 'three'
import type { Person } from '../people'
import type { Player } from '../player'
import type { Model } from '../vehicles'
import { angka, jenisKendaraan, motor } from '../kendaraan/daftar'
import { rebah } from '../kendaraan/badan-motor'
import type { Car } from '../vehicles'
import { DINAS, deret } from '../dinas-data'
import { Rng, V3, clamp, lerp, smooth, v3 } from '../util'
import { GRAVITY, type Env, type Touch } from './physics'
import { strike } from './poses'
import { Props, wheelsOf, type Noise, type Walker, type Wheels } from './props'
import { Ragdolls, type Box, type Fall } from './ragdoll'
import { Bits, Dents } from './dents'
import { SPILL, type DriveInput, type WallHit } from './rides'
import type { Actor, Bus, Drivers, People, Ride, Spot, XZ } from './types'

/* ------------------------------------------------------------------ *
 *  VEHICLES AS HEAVY BODIES. Driving stays with rides.ts (or with the *
 *  traffic). This watches, takes a vehicle over just before a hard    *
 *  hit or when the ground drops away, and gives it back once it rolls *
 *  on its wheels again.                                               *
 *                                                                     *
 *  Host, each frame: drive every ride that `holds` does not name,     *
 *  then crash.update(dt, now) once.                                   *
 * ------------------------------------------------------------------ */
export type Side = 'front' | 'back' | 'left' | 'right'
/** 0 = like new, 1 = as bad as it gets. */
export type Damage = Record<Side, number> & { /** broken lamps: front left, front right, back left, back right */ lamps: [boolean, boolean, boolean, boolean]; smoke: number }
export type Knock = {
  what: 'car' | 'scooter' | 'wall' | 'ground' | 'person'; ride: Ride; other: Ride | null; who: Actor | null; x: number; y: number; z: number
  /** change of speed, m/s */ dv: number; /** 0..1 for the sound */ loud: number; /** 0..1 for the camera, less the further away the player is */ shake: number
  /** done by the player to somebody else: pass on as { t: 'crime', what: 'hit' } */ crime: boolean; side: Side
}
/** Somebody leaves the ground: start a fall with v and spin. `who` is null for a rider. */
export type Throw = { person: Person; who: Actor | null; ride: Ride; how: 'bars' | 'low' | 'hit'; v: V3; spin: V3; /** 0..1 */ hard: number }
/** How a vehicle goes back to whoever drives it. */
export type Back = { x: number; z: number; heading: number; vx: number; vz: number; om: number; speed: number; lean: number; /** stands or lies still */ still: boolean; lying: boolean; /** handlebar wobble left over, 0..1 */ wob: number; /** how hard its last bang was, m/s, when that was only just now */ hit?: number }
export type Hands = {
  /** From now on only this module moves r. A parked one has to become a full model in the scene here. */ take?(r: Ride): void
  back?(r: Ride, s: Back): void; knock?(k: Knock): void; thrown?(t: Throw): void
  /** A slow touch: move this person a little. */ push?(who: Actor, dx: number, dz: number): void
  /** It is falling over in the driving model and looks after itself. */ tips?(r: Ride): boolean
  /** Asked before somebody is thrown. false: this one cannot fall now, so they are only pushed aside. */ can?(who: Actor): boolean
}
export type CrashNow = {
  player: XZ; /** what the player rides */ mine: Ride | null; rides: Iterable<Ride>; people: readonly Actor[]
  /** Vehicles that follow a lane by themselves. They keep to it whatever happens, until one of `rides` runs into them; on foot they only touch the player. */ traffic?: Iterable<Ride>
  /** Children far and wide. Left out: those among `people`. */ kids?: readonly Actor[]
}

/* ---- kinds ---- */
type Kind = {
  /** which motorbike */ jenis: string; car: boolean; kg: number; hw: number; hl: number; R: number; wheels: [number, number][]; /** height and place of the middle of weight */ cy: number; cz: number; I: [number, number, number]; rad: number
  /** same circles as in rides.ts, so a place that is free here is free there */ balls: [number, number, number][]
  /** what can touch the ground and other vehicles: x, y, z, radius; the first four are the lowest corners */ pts: [number, number, number, number][]
  /** y, z, half sizes */ boxes: [number, number, number, number, number][]
  /** springs: turns per second squared, how far they are pressed in at rest, and how far they still can */ w2: number; sag: number; room: number; zf: number; zr: number; hard: number
  /** how much hitting it takes, 1 is the saloon; engine beside that of the saloon or of a scooter: pull and power */ strong: number; push: number; power: number
}
/** how much of the missing push a contact between two vehicles gives in each pass, see `small` */ const SHARE = [.12, .16, .22, .3, .45, .7, 1, 1]
const G = GRAVITY, DT = 1 / 60, REACH = 60, STAND = -.1, TOP = 25, TAU = Math.PI * 2, ROUND = .14
const RIDER = 70
const kinds = new Map<unknown, Kind>()
function carKind(o: Model): Kind {
  let k = kinds.get(o.id); if (k) return k; const s = o.spec, A = angka(o.id), kg = A.berat, hw = s.W / 2, hl = s.L / 2, c = .36, m = hl - hw - .1, r = .13, cy = s.H * .31, w2 = 118, [g0, g1, g2, g3] = s.g, z0 = (g0 + g2) / 2, z1 = (g1 + g3) / 2, pts: Kind['pts'] = []
  for (const x of [1, -1]) for (const z of [1, -1]) pts.push([x * (hw - r), s.sill + r + .02, z * (hl - r - .06), r]); for (const x of [1, -1]) { for (const z of [1, -1]) pts.push([x * (hw - r), s.belt - r, z * (hl - r), r]); pts.push([x * (hw * .84 - r), s.H - r, g2 + .15, r], [x * (hw * .84 - r), s.H - r, g3 - .1, r], [x * (hw - r), .55, 0, r]) } for (const z of [1, -1]) pts.push([0, .55, z * (hl - r), r])
  k = { jenis: o.id, car: true, kg, hw, hl, R: s.R, zf: s.zf, zr: s.zr, wheels: [s.zf, s.zr].flatMap(z => [1, -1].map(x => [x * (hw - .135), z] as [number, number])), cy, cz: (s.zf + s.zr) / 2, I: [(kg * (s.H * s.H + s.L * s.L)) / 12, (kg * (s.L * s.L + s.W * s.W) * .85) / 12, (kg * (s.W * s.W + s.H * s.H)) / 12], rad: Math.hypot(hl, hw), pts, w2, sag: G / w2, room: .1, hard: 3.8, strong: A.kuat, push: A.tarik / 5.4, power: A.tenaga / 88,
    balls: [...[1, -1].flatMap(x => [1, -1].map(z => [x * (hw - c), z * (hl - c), c] as [number, number, number])), ...deret(m, hw - .02, 1.55).map(z => [0, z, hw - .02] as [number, number, number])],
    boxes: [[(s.belt + .1) / 2, 0, hw, (s.belt - .1) / 2, hl], [(s.belt - .1 + s.H) / 2, (z0 + z1) / 2, hw * .86, (s.H - s.belt + .1) / 2, (z1 - z0) / 2]] }
  if (s.box) { const [y0, y1, a, b] = s.box; k.boxes.push([(y0 + y1) / 2, (a + b) / 2, hw * .96, (y1 - y0) / 2, (b - a) / 2]); for (const x of [1, -1]) for (const z of [a + r, b - r]) pts.push([x * (hw - r), y1 - r, z, r]) }
  kinds.set(o.id, k); return k
}
/** Any motorbike: today's scooter, with the axles, bars and weight of this one. */
function bikeKind(key: string, jenis: string): Kind {
  const id = key + '|' + jenis; let k = kinds.get(id); if (k) return k; const A = angka(key), d = motor(jenis), { R, zf, zr } = d.roda, q = A.berat / 110, f = zf - .64, r = zr + .58, [gx, gy, gz] = d.setang.tangan, x = gx - .29, y = gy - 1.035, z = gz - .225, e = d.duduk.y - .82
  k = { ...BIKE, jenis, kg: A.berat, R, zf, zr, hl: BIKE.hl + (f - r) / 2, wheels: [[0, zf], [0, zr]], I: BIKE.I.map(v => v * q) as Kind['I'], strong: A.kuat, push: A.tarik / 7, power: A.tenaga / 50, balls: [[0, .6 + f, .3], [0, 0, .34], [0, -.62 + r, .3]],
    pts: BIKE.pts.map(([a, b, c, w], i): [number, number, number, number] => (i < 2 ? [a, b, c + f, w] : i < 4 ? [a, b, c + r, w] : i < 6 ? [a + Math.sign(a) * x, b + y, c + z, w] : i === 12 ? [a, b + y, c + z, w] : i === 13 ? [a, b + e, c, w] : i === 14 ? [a, b, c + f, w] : [a, b, c, w])) }
  kinds.set(id, k); return k
}
const BIKE: Kind = {
  jenis: 'capung', car: false, kg: 110, hw: .35, hl: .93, R: .27, zf: .64, zr: -.58, wheels: [[0, .64], [0, -.58]], cy: .5, cz: -.05, I: [36, 34, 11], rad: 1, w2: 170, sag: G / 170, room: .05, hard: 3, strong: 1, push: 1, power: 1,
  balls: [[0, .6, .3], [0, 0, .34], [0, -.62, .3]], boxes: [[.52, -.02, .2, .44, .9]],
  pts: [[.05, .1, .82, .04], [-.05, .1, .82, .04], [.05, .1, -.76, .04], [-.05, .1, -.76, .04], [.31, 1.0, .22, .04], [-.31, 1.0, .22, .04], [.13, .3, .1, .04], [-.13, .3, .1, .04], [.13, .6, -.62, .05], [-.13, .6, -.62, .05], [.15, .62, .43, .04], [-.15, .62, .43, .04], [0, 1.06, .32, .05], [0, .8, -.72, .05], [0, .5, .8, .06]],
}
const spin = (a: number) => a - TAU * Math.round(a / TAU), RIGHT = 1.35, SETTLE = .28

/** What a vehicle has been through stays with it, whoever drives it. */
const harmed = new WeakMap<object, Damage>()
/** One vehicle as this module sees it. Read only for others. */
export class Wreck {
  k: Kind; mode: 'parked' | 'driven' | 'free' | 'right' | 'lay' = 'parked'
  /** middle of weight, its speed, and turning in the world */ x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; wx = 0; wy = 0; wz = 0; q = new THREE.Quaternion(); /** axes in the world: left, up, forward */ m = new Float64Array(9); kg: number; im = 0; ii = new Float64Array(6)
  damage: Damage
  /** in the air because of the road, not because of a hit */ fly = false; /** upright enough to use the circles against walls */ flat = true; /** seconds since it was taken over, and since the last hard touch */ t = 0; touch = 9; wob = 0
  /** what the driver wants meanwhile */ f = 0; s = 0; brake = false; ax = 0; ay = 0; az = 0; aq = new THREE.Quaternion(); /** the last place that had the ground below it */ lx = NaN; ly = 0; lz = 0; dx = 0; dy = 0; dz = 0; dq = new THREE.Quaternion(); seen = false; far = 0
  cap = TOP; /** the last dent: when, where and how hard */ hurt = { t: -9, side: 'front' as Side, dv: 0 }; still = 0; /** seconds with the pedal down and no way out */ pin = 0; loose = 0; cool = 0; /** seconds since it touched another vehicle; how fast it turned when this step began */ crowd = 9; wy0 = 0; sx = 0; sz = 0; sa = 0; comp: Float64Array; gy: Float64Array; /** per wheel: lever arm, how hard it stands, push sideways, push lengthways */ tyre: Float64Array; nx = 0; ny = 1; nz = 0; nw = 0; st = 0; near = false; /** slid by overlaps in this small step */ mx = 0; my = 0; mz = 0; yf = 0; yr = 0; pitch = 0; turn = 0; ground = false
  /** pushes of this step: sum, strongest and where */ jx = 0; jy = 0; jz = 0; best = 0; /** part of the step that had passed by then, and the pose of that moment */ when = 0; hp = v3(); hq = new THREE.Quaternion(); px = 0; py = 0; pz = 0; what: Knock['what'] = 'wall'; other: Wreck | null = null; pre = 0; scrape = 0
  /** moving from one place to another without physics */ from = v3(); fq = new THREE.Quaternion(); to = v3(); tq = new THREE.Quaternion(); lean = 0
  /** small difference to the picture of the next owner, fading out */ ease = 0; op = v3(); oq = new THREE.Quaternion(); fresh = false; /** what we last drew */ wp = v3(); /** given back at rest how often within a few seconds: then it is left alone until `calm` */ again = 0; rested = -9; calm = 0; /** where the picture has it, when people are looked at */ shown = v3(); care = { max: 99, side: 0 }; seed: number
  constructor(public r: Ride) { let d = harmed.get(r.g); if (!d) harmed.set(r.g, (d = { front: 0, back: 0, left: 0, right: 0, lamps: [false, false, false, false], smoke: 0 })); this.damage = d; const q = jenisKendaraan(r); this.k = r.car ? carKind(r.car.m) : bikeKind(r.dinas ?? q, q); this.kg = this.k.kg + (r.muat ?? 0); this.comp = new Float64Array(this.k.wheels.length); this.gy = new Float64Array(this.k.wheels.length); this.tyre = new Float64Array(this.k.wheels.length * 6); this.seed = r.id }
  /** follows a lane by itself, see `CrashNow.traffic` */ lane = false; /** until when the traffic can run into it although nobody moves it right now */ wild = 0
  get held() { return this.mode !== 'parked' && this.mode !== 'driven' }
  /** 1 upright, 0 on its side, -1 on the roof */ get up() { return this.m[4] }
  get speed() { return Math.hypot(this.vx, this.vz) }
}

/* ---- work space ---- */
class Contact { a!: Wreck; b: Wreck | null = null; what: Knock['what'] = 'wall'; nx = 0; ny = 0; nz = 0; ax = 0; ay = 0; az = 0; bx = 0; by = 0; bz = 0; d = 0; m = 0; j = 0; tx = 0; ty = 0; tz = 0; mu = 0; go = 0; vn = 0; quiet = false }
const POOL = Array.from({ length: 220 }, () => new Contact()), PT: XZ = { x: 0, z: 0 }, A3 = v3(), B3 = v3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), EU = new THREE.Euler(), W3 = v3()
/** Turns a sideways push at a lever arm into turning. */
function hit(b: Wreck, jx: number, jy: number, jz: number, rx: number, ry: number, rz: number) { if (!b.im) return; b.vx += jx * b.im; b.vy += jy * b.im; b.vz += jz * b.im; const tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx, I = b.ii; b.wx += I[0] * tx + I[1] * ty + I[2] * tz; b.wy += I[1] * tx + I[3] * ty + I[4] * tz; b.wz += I[2] * tx + I[4] * ty + I[5] * tz }
/** How easily that point gives way in direction n. */
function gives(b: Wreck, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number) { if (!b.im) return 0; const x = ry * nz - rz * ny, y = rz * nx - rx * nz, z = rx * ny - ry * nx, I = b.ii; return b.im + x * (I[0] * x + I[1] * y + I[2] * z) + y * (I[1] * x + I[3] * y + I[4] * z) + z * (I[2] * x + I[4] * y + I[5] * z) }
function axes(b: Wreck) {
  const { x, y, z, w } = b.q, m = b.m; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + w * z); m[2] = 2 * (x * z - w * y); m[3] = 2 * (x * y - w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + w * x); m[6] = 2 * (x * z + w * y); m[7] = 2 * (y * z - w * x); m[8] = 1 - 2 * (x * x + y * y)
  const I = b.ii; if (!b.im) { I.fill(0); return } const k = b.kg / b.k.kg, a = 1 / (b.k.I[0] * k), c = 1 / (b.k.I[1] * k), e = 1 / (b.k.I[2] * k); I[0] = a * m[0] * m[0] + c * m[3] * m[3] + e * m[6] * m[6]; I[1] = a * m[0] * m[1] + c * m[3] * m[4] + e * m[6] * m[7]; I[2] = a * m[0] * m[2] + c * m[3] * m[5] + e * m[6] * m[8]; I[3] = a * m[1] * m[1] + c * m[4] * m[4] + e * m[7] * m[7]; I[4] = a * m[1] * m[2] + c * m[4] * m[5] + e * m[7] * m[8]; I[5] = a * m[2] * m[2] + c * m[5] * m[5] + e * m[8] * m[8]
}
/** Lever arm of a point of the model, from the middle of weight. */
const arm = (b: Wreck, x: number, y: number, z: number, o: V3) => { const m = b.m; y -= b.k.cy; z -= b.k.cz; return o.set(m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z) }

/** How a vehicle has to behave near children: `max` = speed limit, `side` = steer past, right is positive. They are never touched by anything here. */
export function careful(x: number, z: number, vx: number, vz: number, hw: number, hl: number, kids: readonly XZ[], o = { max: 99, side: 0 }) {
  o.max = 99; o.side = 0; const v = Math.hypot(vx, vz); if (v < .2) return o; const ux = vx / v, uz = vz / v; for (const k of kids) {
    const rx = k.x - x, rz = k.z - z, s = rx * ux + rz * uz, l = rx * uz - rz * ux, off = Math.abs(l) - hw; if (s < -hl || s > 46 || off > 1.5) continue // l: to the left
    const d = Math.max(0, s - hl - 1.1); o.max = Math.min(o.max, Math.sqrt(2 * 8 * d) + (off > .8 ? 2.5 : off > .25 ? 1.2 : 0)); /* beside them it creeps past, `spare` keeps the distance */ o.side = clamp(o.side + (l > 0 ? 1 : -1) * smooth(1.5, .2, off) * smooth(46, 14, s), -1, 1)
  } return o
}

export class Crash {
  /** For sound and camera, this frame, 0 to 1, about the vehicle the player is on; same meaning as `Rides.fx`. */ fx = { hit: 0, bump: 0, scrape: 0, shake: 0 }
  /** Vehicles as solid boxes, for `Ragdolls.boxes`. */ boxes: Box[] = []
  /** For checking: how many are held, points that touch now (the same ones `touching` gives), how often something had to be put right by hand. */ stats = { held: 0, contacts: 0, fixes: 0 }; wet = 0
  /** Sparks: place, direction, how many. `Sparks` draws them. */ onSpark: ((x: number, y: number, z: number, vx: number, vz: number, n: number) => void) | null = null
  private of = new Map<Ride, Wreck>(); private list: Wreck[] = []; private free: Wreck[] = []; private acc = 0; private cs: Contact[] = POOL; private n = 0; private kids: XZ[] = []; private down = new Map<Person, number>(); private clock = 0; private pool: Box[] = []; private player: XZ = { x: 0, z: 0 }; private mine: Ride | null = null; private probe = 0; private asking = false; private dt = 0
  constructor(private env: Env, private hands: Hands = {}) {}

  /* ---------------- for the host ---------------- */
  /** True while this module moves r: do not drive it. */
  holds(r: Ride) { return this.of.get(r)?.held ?? false }
  get(r: Ride): Wreck | null { return this.of.get(r) ?? null }
  /** Everything within reach of the player, as this module sees it. */
  get near(): readonly Wreck[] { return this.list }
  damage(r: Ride): Readonly<Damage> { return this.look(r).damage }
  mend(r: Ride | THREE.Object3D) { const d = harmed.get('g' in r ? r.g : r); if (!d) return; d.front = d.back = d.left = d.right = d.smoke = 0; d.lamps.fill(false) }
  /** What the driver does while the vehicle slides or flies. */
  steer(r: Ride, i: { f: number; s: number; brake: boolean }) { const b = this.of.get(r); if (b) { b.f = i.f; b.s = i.s; b.brake = i.brake } }
  /** Speed limit and side step because of children nearby; for whoever drives r. */
  care(r: Ride): { max: number; side: number } { return this.look(r).care }
  /** Metres between a vehicle that stands there and the nearest child. 9: nobody near. */
  private gap(k: Kind, x: number, z: number, a: number) { let g = 9; const s = Math.sin(a), c = Math.cos(a); for (const q of this.kids) { const X = q.x - x, Z = q.z - z; if (X * X + Z * Z < 36) g = Math.min(g, Math.hypot(Math.max(0, Math.abs(X * c - Z * s) - k.hw), Math.max(0, Math.abs(X * s + Z * c) - k.hl))) } return g }
  /** It stood at (x, z, a) and was moved or turned, by whatever: true when that brings it within arm's length of a child. Then the move is taken back. */
  spare(r: Ride, x: number, z: number, a: number) { if (!this.kids.length) return false; const k = this.look(r).k, g = this.gap(k, r.x, r.z, r.heading); return g < .35 && g < this.gap(k, x, z, a) - 1e-4 }
  /** Take it over right now, with a push on top of how it moves (m/s, and turning in rad/s). For example a low-side: `slide`. */
  take(r: Ride, dvx = 0, dvy = 0, dvz = 0, om = 0) { const b = this.look(r); this.seize(b); b.vx += dvx; b.vy += dvy; b.vz += dvz; b.wy += om; b.cap = Math.max(b.cap, Math.min(TOP, b.speed)); return b }
  /** The scooter goes out from under the rider: side 1 falls to the left. */
  slide(r: Ride, side: 1 | -1) { const b = this.look(r); if (b.k.car) return; this.seize(b); this.unseat(b, 'low', side, b.speed) }
  /** Forget a vehicle that leaves the game or is put somewhere else by hand. If it is held it is given back first, standing. */
  forget(r: Ride) { const b = this.of.get(r); if (!b) return; if (b.held) { b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.mode = 'parked'; this.foot(b, b.to); b.lean = b.k.car ? 0 : Math.abs(b.m[1]) < .45 ? STAND : b.m[1] < 0 ? -rebah(b.k.jenis, -1)[0] : rebah(b.k.jenis, 1)[0]; this.finish(b) } this.of.delete(r); for (const a of [this.list, this.free]) { const i = a.indexOf(b); if (i >= 0) a.splice(i, 1) } }

  /** Forgets everything, for a new start. */
  clear() { for (const r of [...this.of.keys()]) this.forget(r); this.acc = this.clock = this.steps = this.ns = this.probe = 0; this.late.length = this.boxes.length = 0; this.down.clear(); this.stats.held = this.stats.contacts = this.stats.fixes = 0 }
  /** After everybody has driven. */
  update(dt: number, now: CrashNow) {
    if (dt <= 0) return; dt = Math.min(dt, .1); this.clock += dt; this.player = now.player; this.mine = now.mine; const fx = this.fx, P = now.player; fx.hit = fx.bump = fx.scrape = fx.shake = 0; this.list.length = 0; this.kids.length = 0; for (const a of now.kids ?? now.people) if (a.p.look.kid) this.kids.push(a) /* drawn or not: whoever is on the list is there */
    this.gather(now.rides, false); if (now.traffic) this.gather(now.traffic, true)
    for (const b of this.list) if (!b.held) this.watch(b, dt)
    this.acc = Math.min(this.acc + dt, DT * 5); while (this.acc >= DT) { this.acc -= DT; this.step() }
    const k = this.acc / DT; if (now.people.length) this.persons(now.people, k, dt); for (const b of this.list) if (b.ease > 0) this.blend(b, dt); for (const b of this.free) this.draw(b, k, dt); for (let i = this.free.length - 1; i >= 0; i--) this.finish(this.free[i]); this.solids(); this.stats.held = this.free.length; if (!this.free.length) this.stats.contacts = 0; if (this.late.length) this.tell(this.steps - 1 + k + 1e-6)
  }

  private gather(all: Iterable<Ride>, lane: boolean) { const P = this.player; for (const r of all) { const g = r.g.position, d = Math.hypot(g.x - P.x, g.z - P.z); let b = this.of.get(r); if (d > REACH && !b?.held) { if (b) { b.seen = false; b.far = d; const v = r.driver && !lane ? r.speed : 0; careful(g.x, g.z, Math.sin(r.heading) * v, Math.cos(r.heading) * v, b.k.hw, b.k.hl, this.kids, b.care) } continue } /* too far for crashes, never too far for children */ b ??= this.look(r); b.lane = lane; if (r === this.mine || b.held) b.wild = this.clock + 25; b.far = d; this.list.push(b) } }

  /* ---------------- watching those who drive themselves ---------------- */
  private look(r: Ride) { let b = this.of.get(r); if (!b) this.of.set(r, (b = new Wreck(r))); return b }
  /** Where it is drawn is where it is. */
  private read(b: Wreck) { const g = b.r.g; b.q.copy(g.quaternion).normalize(); axes(b); arm(b, 0, 0, 0, A3); b.x = g.position.x - A3.x; b.y = g.position.y - A3.y; b.z = g.position.z - A3.z }
  private watch(b: Wreck, dt: number) {
    if (this.hands.tips?.(b.r)) { this.read(b); b.seen = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.mode = 'parked'; b.yf = NaN; return }
    const ox = b.x, oz = b.z, oy = b.y, op = b.pitch, ot = b.turn, m = b.m, was = b.seen; this.read(b); b.pitch = -Math.asin(clamp(m[7], -1, 1)); b.turn = Math.atan2(m[6], m[8]); b.seen = true; const d = Math.hypot(b.x - ox, b.z - oz); if (!was || dt <= 0 || d > 30 * dt + .05) { // put somewhere else, not driven there
      b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.mode = 'parked'; b.yf = NaN; return }
    b.vx = (b.x - ox) / dt; b.vy = clamp((b.y - oy) / dt, -9, 9); b.vz = (b.z - oz) / dt; const wp = clamp((b.pitch - op) / dt, -3, 3), wa = clamp(spin(b.turn - ot) / dt, -5, 5); b.wx = m[0] * wp; b.wy = m[1] * wp + wa; b.wz = m[2] * wp; const v = b.speed, real = Math.abs(b.r.speed); if (v > real + 6) { // only the picture is catching up with a corrected place
      b.vx *= real / v; b.vz *= real / v; b.mode = real > .25 ? 'driven' : 'parked'; b.cap = clamp(real, .1, TOP); b.yf = NaN; return }
    b.mode = v > .25 || Math.abs(wa) > .1 ? 'driven' : 'parked'; b.cap = clamp(v, .1, TOP); if (b.lane) { b.yf = NaN; if (v > 1.2) this.soon(b, v); return } careful(b.x, b.z, b.vx, b.vz, b.k.hw, b.k.hl, this.kids, b.care); if (v > b.care.max + .4 || (b.care.max < .2 && v > .05)) { this.seize(b); return }
    if (v < .2) { b.yf = NaN; if (b.r === this.mine && b.up > .8) for (const o of this.list) if (o !== b && Math.abs(o.x - b.x) < 4 && Math.abs(o.z - b.z) < 4 && Math.abs(o.y - b.y) < 1 && this.within(b, o)) { this.seize(b); break } return } if (b.calm > this.clock) b.yf = NaN; else if (this.lifts(b, dt, v)) return; this.soon(b, v)
  }
  /** Does the road drop away faster than it can fall? */
  private lifts(b: Wreck, dt: number, v: number) {
    const k = b.k, e = this.env; arm(b, 0, 0, k.zf, A3); const fx = b.x + A3.x, fy = b.y + A3.y, fz = b.z + A3.z; arm(b, 0, 0, k.zr, A3); const ry = b.y + A3.y, rx = b.x + A3.x, rz = b.z + A3.z, vf = (fy - b.yf) / dt, vr = (ry - b.yr) / dt; b.yf = fy; b.yr = ry; if (v < 5.5 || Number.isNaN(vf)) return false
    const T = .16, down = .5 * G * T * T, ahead = (x: number, y: number, z: number, w: number) => y + w * T - down - e.ground(x + b.vx * T, z + b.vz * T, y + 1); if (fy - e.ground(fx, fz, fy + .5) < .05 || ahead(fx, fy, fz, vf) < .12 || ahead(rx, ry, rz, vr) < .02) return false
    this.seize(b); b.fly = true; b.vy = clamp((vf * -k.zr + vr * k.zf) / (k.zf - k.zr), -8, 8)
    const wp = b.wx * b.m[0] + b.wy * b.m[1] + b.wz * b.m[2], over = wp - clamp(wp, -.7, .7); b.wx -= b.m[0] * over; b.wy -= b.m[1] * over; b.wz -= b.m[2] * over; return true // the front wheel has only just left the edge: no somersault out of that
  }
  /** Will it run into another vehicle or a ledge within the next few frames? Then it is ours. Walls are the driving model's own work: it stays in the hands of the driver there. */
  private soon(b: Wreck, v: number) {
    const T = .05, k = b.k, s = Math.sin(b.turn), c = Math.cos(b.turn); let take = false; const y = b.y, gx = b.x - s * k.cz, gz = b.z - c * k.cz
    if (v > k.hard && b.calm <= this.clock && !b.lane) { const f = b.vx * s + b.vz * c > 0 ? 1 : -1, e = (f > 0 ? k.zf : -k.zr) + k.R, X = gx + s * e * f + b.vx * T, Z = gz + c * e * f + b.vz * T, foot = y - k.cy; if (this.env.ground(X, Z, foot + 1.2) - foot > .4 && this.env.ground(X - s * f * .5, Z - c * f * .5, foot + 1.2) - foot < .3) take = true } // a ledge
    if (!take) for (const o of this.list) { if (o === b || (b.lane && (o.lane || !(o.held || o.wild > this.clock))) || Math.abs(o.x - b.x) > 7 || Math.abs(o.z - b.z) > 7) continue; this.probe = 0; this.asking = true; b.x += b.vx * T; b.z += b.vz * T; o.x += o.vx * T; o.z += o.vz * T; this.pair(b, o); b.x -= b.vx * T; b.z -= b.vz * T; o.x -= o.vx * T; o.z -= o.vz * T; this.asking = false; if (this.probe < (b.lane ? -.9 : -.22)) { take = true; break } }
    if (take) this.seize(b); return take
  }
  /** From now on it is a free body. */
  private seize(b: Wreck) {
    if (b.held) return; const mode = b.mode; if (!b.seen) { this.read(b); b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.seen = true } b.mode = 'free'; b.lx = NaN; const x = b.r.x, z = b.r.z; b.sx = x; b.sz = z; b.sa = Math.atan2(b.m[6], b.m[8]); this.hands.take?.(b.r); b.kg = b.k.kg + (b.r.muat ?? 0) + (b.k.car || !b.r.driver ? 0 : RIDER); b.im = 1 / b.kg; axes(b); b.t = 0; b.touch = b.crowd = 9; b.fly = false; b.flat = b.up > .7; b.still = b.pin = b.loose = 0; b.wob = 0; b.f = b.s = 0; b.brake = false; b.cap = Math.max(b.cap, b.speed); b.comp.fill(b.k.sag); b.tyre.fill(0); b.nw = b.k.wheels.length; b.nx = b.nz = 0; b.ny = 1; b.ax = b.x; b.ay = b.y; b.az = b.z; b.aq.copy(b.q); if (mode === 'parked') b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; this.free.push(b)
  }

  /* ---------------- one step of 1/60 s ---------------- */
  private step() {
    let fast = 0; for (const b of this.free) { b.ax = b.x; b.ay = b.y; b.az = b.z; b.aq.copy(b.q); b.t += DT; b.touch += DT; b.crowd += DT; b.wy0 = b.wy; b.cool -= DT; b.loose = Math.max(0, b.loose - DT); b.jx = b.jy = b.jz = b.best = b.scrape = 0; b.pre = b.speed; b.cap += 3 * DT; b.other = null; b.ground = false; fast = Math.max(fast, Math.hypot(b.vx, b.vy, b.vz)); if (b.mode === 'free') this.around(b) }
    const n = clamp(Math.ceil((fast * DT) / .11), 4, 8), h = DT / n; this.ns = 0; for (let i = 0; i < n; i++) { this.small(h, i / n); this.mark(i / n) } this.stats.contacts = this.ns; this.steps++
    for (let i = this.free.length - 1; i >= 0; i--) { const b = this.free[i]; if (b.mode === 'free') { this.along(b); this.judge(b); this.state(b) } else if (b.mode === 'driven') { b.x += b.vx * DT; b.z += b.vz * DT } /* its driver has it back, but only after this picture: at 30 pictures a second there is one more step until then */ else this.carry(b) }
  }
  /** Pushing against the side of another vehicle with the pedal down: the nose comes round and it slides past, as it does along a wall (rides.ts, `bounce`). Straight on it stays where it is. */
  private along(b: Wreck) {
    if (!b.best || !b.other || !b.f || !b.r.driver || b.speed > 4 || b.nw < 2 || b.up < .8) return; const J = Math.hypot(b.jx, b.jz), L = Math.hypot(b.m[6], b.m[8]) || 1, d = b.f > 0 ? 1 : -1; if (J < 1e-6) return
    const nx = b.jx / J, nz = b.jz / J, X = (b.m[6] / L) * d, Z = (b.m[8] / L) * d, into = -(X * nx + Z * nz); if (into < .04 || into > .94) return; const side = Z * nx - X * nz, w = Math.sign(side) * clamp(Math.asin(into) * 2.6 + .35, .4, 1.7); if (b.wy * w < w * w) b.wy += (w - b.wy) * .3
  }
  /** Is a wall within reach during this step? Saves most of the looking up. */
  private around(b: Wreck) {
    b.near = false; const k = b.k, v = b.speed * DT + .12, w = this.env.wall; if (w) for (const [x, z, r] of k.balls) { arm(b, x, k.cy, z, A3); PT.x = b.x + A3.x; PT.z = b.z + A3.z; if (w(PT, b.y, r + v)) { b.near = true; break } } if (!b.near && b.up < .7) b.near = true
    if (this.kids.length) { const c = careful(b.x, b.z, b.vx, b.vz, k.hw, k.hl, this.kids, b.care), s = b.speed; if (c.max < s) { const q = c.max / s; b.vx *= q; b.vz *= q } if (c.side && s > .5) { const a = (c.side * 7 * DT) / s, X = b.vx, Z = b.vz; b.vx -= Z * a; b.vz += X * a } const h = Math.atan2(b.m[6], b.m[8]), g = this.gap(k, b.x + b.vx * DT, b.z + b.vz * DT, h + b.wy * DT); if (g < .35 && g < this.gap(k, b.x, b.z, h) - 1e-4) b.vx = b.vz = b.wy = 0 }
  }
  private small(h: number, when: number) {
    this.n = 0; this.dt = h; const F = this.free; for (const b of F) if (b.mode === 'free') this.rolling(b, h); for (let i = 0; i < F.length; i++) if (F[i].mode === 'free') { const b = F[i]; if (b.near) this.walls(b); this.floors(b); this.cushion(b); for (const o of this.list) if (o !== b && (o.mode !== 'free' || o.seed < b.seed) && Math.abs(o.x - b.x) < 5.5 && Math.abs(o.z - b.z) < 5.5) this.pair(b, o) }
    const C = this.cs, N = this.n; for (let e = 0; e < 8; e++) { for (const b of F) if (b.mode === 'free' && b.nw) this.tyres(b, e & 1); for (let i = 0; i < N; i++) this.solve(C[e & 1 ? N - 1 - i : i], SHARE[e]) } // to and fro, and between two vehicles in small portions first: otherwise whoever is first in the list takes the whole blow and only the other one spins
    for (let i = 0; i < N; i++) this.note(C[i], when); for (const b of F) if (b.mode === 'free') { const v = b.speed; if (v > b.cap) { b.vx *= b.cap / v; b.vz *= b.cap / v } b.vy = clamp(b.vy, -TOP, 12); const w = Math.hypot(b.wx, b.wy, b.wz), lim = b.k.car ? 5.5 : 9; if (w > lim) { const q = lim / w; b.wx *= q; b.wy *= q; b.wz *= q } b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; const q = b.q, X = (b.wx * h) / 2, Y = (b.wy * h) / 2, Z = (b.wz * h) / 2, { x, y, z, w: W } = q; q.set(x + X * W + Y * z - Z * y, y + Y * W + Z * x - X * z, z + Z * W + X * y - Y * x, W - X * x - Y * y - Z * z).normalize(); axes(b) }
    for (const b of F) b.mx = b.my = b.mz = 0; for (let i = 0; i < N; i++) this.apart(C[i], h)
  }

  /* ---- wheels ---- */
  /** Gravity, springs, balance. Each wheel: is there ground under it, and how far is it pressed in? */
  private rolling(b: Wreck, h: number) {
    const k = b.k, m = b.m, W = k.wheels, rider = !k.car && !!b.r.driver; b.vy -= G * h; const tired = b.t > 2.5 && b.speed < .8 && !(rider || (b.r.driver && b.f)) ? Math.exp(-Math.min(6, (b.t - 2.5) * 2) * h) : 1, air = Math.exp(-(b.nw ? .3 : .12) * h) * tired; b.vx *= tired; b.vz *= tired; b.wx *= air; b.wy *= air; b.wz *= air; const T = b.tyre; T.fill(0); b.nw = 0; const up = m[4]
    if (up > .3) {
      let ledge = 0; const { vx: px, vy: py, vz: pz, wx: qx, wy: qy, wz: qz } = b, K = (b.kg / W.length) * k.w2, C = 2 * Math.sqrt(k.w2) * (b.kg / W.length); for (let i = 0; i < W.length; i++) {
        arm(b, W[i][0], 0, W[i][1], A3); const x = b.x + A3.x, y = b.y + A3.y, z = b.z + A3.z, g = this.env.ground(x, z, y + .5); b.gy[i] = g; if (g - y > .32) { ledge++; b.comp[i] = k.sag; this.ledge(b, A3.x, A3.y, A3.z, g, y); continue } const s = k.sag - (y - g) * up; if (s <= 0) { b.comp[i] = 0; continue }
        const { nx, ny, nz } = b, vn = (px + qy * A3.z - qz * A3.y) * nx + (py + qz * A3.x - qx * A3.z) * ny + (pz + qx * A3.y - qy * A3.x) * nz; b.comp[i] = s; b.nw++; const j = clamp((K * Math.min(s, k.sag + k.room) - vn * C * (vn < 0 ? .34 : .62)) * h, 0, b.kg * 1.6 * h * k.w2 * .2)
        hit(b, nx * j, ny * j, nz * j, A3.x, A3.y, A3.z); T[i * 6] = A3.x; T[i * 6 + 1] = A3.y; T[i * 6 + 2] = A3.z; T[i * 6 + 3] = j; if (s > k.sag + k.room) { const c = this.add(b, null, 'ground', nx, ny, nz, A3.x, A3.y, A3.z, 0, 0, 0, s - k.sag - k.room, 0, 0); if (c) { c.quiet = c.vn > -2.5; T[i * 6 + 3] = Math.max(j, -c.vn * (b.kg / W.length) * .5) } }
      }
      if (!ledge) { // slope under the wheels
        const f = Math.hypot(m[6], m[8]) || 1, sx = m[6] / f, sz = m[8] / f, wb = k.zf - k.zr; let along: number, across = 0; if (k.car) { along = (b.gy[0] + b.gy[1] - b.gy[2] - b.gy[3]) / 2 / wb; across = (b.gy[0] + b.gy[2] - b.gy[1] - b.gy[3]) / 2 / (2 * W[0][0]) } else { along = (b.gy[0] - b.gy[1]) / wb }
        along = clamp(along, -.6, .6); across = clamp(across, -.6, .6); const gx = sx * along + sz * across, gz = sz * along - sx * across, n = Math.hypot(gx, 1, gz), e = .35; b.nx += (-gx / n - b.nx) * e; b.ny += (1 / n - b.ny) * e; b.nz += (-gz / n - b.nz) * e; const L = Math.hypot(b.nx, b.ny, b.nz); b.nx /= L; b.ny /= L; b.nz /= L }
    }
    if (b.nw > 1 && b.f && b.r.driver && up > .7) { const f = Math.hypot(m[6], m[8]) || 1, X = m[6] / f, Z = m[8] / f, vf = b.vx * X + b.vz * Z, a = (b.f > 0 ? Math.min((k.car ? 4.6 : 4) * k.push, (60 * k.power) / Math.max(1, vf)) * (b.r.muat ? k.kg / b.kg : 1) * (vf < -.5 ? 1.4 : 1) : vf > .3 ? 0 : vf > -3 ? -2.8 : 0) * Math.abs(b.f) * (b.brake ? 0 : 1) * (1 - .6 * smooth(.2, .8, b.loose)) * lerp(1, .7, this.wet); b.vx += X * a * h; b.vz += Z * a * h }
    // a driver steers against a spin, once the shock is over
    if (b.nw > 1 && b.r.driver && up > .7) { const f = Math.hypot(m[6], m[8]) || 1, vf = (b.vx * m[6] + b.vz * m[8]) / f; b.wy += ((vf * Math.tan(b.st)) / (k.zf - k.zr) - b.wy) * (1 - Math.exp(-5 * h)) * (1 - smooth(.1, .5, b.loose)) }
    // somebody holding the bars keeps it upright; in the air everything turns slowly towards where it flies
    if (rider || (b.fly && !b.nw)) { const v = Math.hypot(b.vx, b.vz) || 1, wz = b.wx * m[6] + b.wy * m[7] + b.wz * m[8], wx = b.wx * m[0] + b.wy * m[1] + b.wz * m[2], roll = (rider ? (-80 * m[1] - 17 * wz) * (1 + 1.2 * smooth(6, 2, v)) : -2 * m[1] - 1.2 * wz) * h, tip = b.nw ? 0 : ((rider ? 14 : 3) * (m[7] - clamp((b.vy / v) * .4, -.1, .3)) - (rider ? 4.5 : 1.5) * wx) * h; b.wx += m[6] * roll + m[0] * tip; b.wy += m[7] * roll + m[1] * tip; b.wz += m[8] * roll + m[2] * tip }
  }
  /** A step too high for the wheel: pushes back flat, away from the high side. */
  private ledge(b: Wreck, rx: number, ry: number, rz: number, g: number, y: number) {
    const x = b.x + rx, z = b.z + rz, q = .3; let nx = 0, nz = 0; for (const [a, c] of FOUR) { const d = g - this.env.ground(x + a * q, z + c * q, y + 1); if (d > .15) { nx += a * d; nz += c * d } } let L = Math.hypot(nx, nz); if (L < 1e-3) { const c = this.add(b, null, 'ground', 0, 1, 0, rx, ry, rz, 0, 0, 0, Math.min(g - y, .06), .5, 0); if (c) c.quiet = true; return } nx /= L; nz /= L; L = .02; while (L < .3 && g - this.env.ground(x + nx * L, z + nz * L, y + 1) < .15) L += .04; this.add(b, null, 'wall', nx, 0, nz, rx, 0, rz, 0, 0, 0, L, .4, .05)
  }
  /** Grip: sideways almost none may slip, lengthways only when braking. Never more than the wheel is pressed down. */
  private tyres(b: Wreck, back: number) {
    const T = b.tyre, k = b.k, m = b.m, W = k.wheels, wet = lerp(1, .62, this.wet), mine = b.r === this.mine, driver = !!b.r.driver, stop = !driver ? (k.car ? .84 : 1) /* in gear, not nailed down */ : b.brake ? 1 : mine ? (b.f < 0 ? .8 : !b.f && k.car && b.hurt.dv > 3.5 && this.clock - b.hurt.t > .5 && this.clock - b.hurt.t < 1.6 ? .4 : .06) /* after the push, not during it: otherwise it creeps up to the other one again */ : .55, low = k.car ? .55 : driver ? .15 : .6, grip = .92 * wet * (1 - (driver ? .5 : .15) * smooth(0, .5, b.loose)) * (k.car || driver ? 1 : .6)
    for (let n = 0; n < W.length; n++) {
      const i = back ? W.length - 1 - n : n, o = i * 6, N = T[o + 3]; if (N <= 0) continue; const rx = T[o], ry = T[o + 1] * low, rz = T[o + 2], front = k.car ? i < 2 : i < 1, a = front ? b.st : 0, ca = Math.cos(a), sa = Math.sin(a); let fx = m[6] * ca + m[0] * sa, fy = m[7] * ca + m[1] * sa, fz = m[8] * ca + m[2] * sa; const d = fx * b.nx + fy * b.ny + fz * b.nz; fx -= d * b.nx; fy -= d * b.ny; fz -= d * b.nz; const L = Math.hypot(fx, fy, fz) || 1; fx /= L; fy /= L; fz /= L
      const sx = b.ny * fz - b.nz * fy, sy = b.nz * fx - b.nx * fz, sz = b.nx * fy - b.ny * fx, vx = b.vx + b.wy * rz - b.wz * ry, vy = b.vy + b.wz * rx - b.wx * rz, vz = b.vz + b.wx * ry - b.wy * rx, max = grip * N, slow = stop * .85 * max
      let j = clamp(T[o + 4] - (vx * sx + vy * sy + vz * sz) / gives(b, rx, ry, rz, sx, sy, sz), -max, max); let e = j - T[o + 4]; T[o + 4] = j; hit(b, sx * e, sy * e, sz * e, rx, ry, rz)
      j = clamp(T[o + 5] - (vx * fx + vy * fy + vz * fz) / gives(b, rx, ry, rz, fx, fy, fz), -slow, slow); e = j - T[o + 5]; T[o + 5] = j; hit(b, fx * e, fy * e, fz * e, rx, ry, rz)
    }
  }

  /* ---- touching ---- */
  private add(a: Wreck, b: Wreck | null, what: Knock['what'], nx: number, ny: number, nz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, d: number, mu: number, e: number): Contact | null {
    let vx = a.vx + a.wy * az - a.wz * ay, vy = a.vy + a.wz * ax - a.wx * az, vz = a.vz + a.wx * ay - a.wy * ax; if (b) { vx -= b.vx + b.wy * bz - b.wz * by; vy -= b.vy + b.wz * bx - b.wx * bz; vz -= b.vz + b.wx * by - b.wy * bx } const vn = vx * nx + vy * ny + vz * nz; if (this.asking) { this.probe = Math.min(this.probe, vn); return null }
    if (this.n >= this.cs.length) return null; if (vn < -4 && what !== 'ground' && what !== 'person') { const low = .26 * smooth(4, 15, -vn); if (a.k.car && a.up > .7) ay -= low * Math.abs(nx * a.m[6] + nz * a.m[8]); if (b?.k.car && b.up > .7) by -= low * Math.abs(nx * b.m[6] + nz * b.m[8]) } // a hard stop from the front or the back: the nose goes down and the tail comes up
    const m = gives(a, ax, ay, az, nx, ny, nz) + (b ? gives(b, bx, by, bz, nx, ny, nz) : 0); if (m <= 0) return null
    const c = this.cs[this.n++]; c.a = a; c.b = b; c.what = what; c.nx = nx; c.ny = ny; c.nz = nz; c.ax = ax; c.ay = ay; c.az = az; c.bx = bx; c.by = by; c.bz = bz; c.d = d; c.m = 1 / m; c.j = c.tx = c.ty = c.tz = 0; c.mu = mu; c.vn = vn; c.go = vn < -1 ? -vn * (what === 'ground' || what === 'person' ? e * lerp(1.2, .5, smooth(3, 14, -vn)) : b ? lerp(.13, .4, smooth(11, 22, -vn)) : .22) : 0; /* metal that folds hardly springs back, but two that meet head on are thrown apart */ c.quiet = false; return c
  }
  private walls(b: Wreck) {
    const w = this.env.wall; if (!w) return; const k = b.k; b.flat = (k.car || !!b.r.driver) && b.up > (b.flat ? .7 : .85); if (b.flat) for (const [x, z, r] of k.balls) { arm(b, x, k.cy, z, A3); const X = b.x + A3.x, Z = b.z + A3.z; PT.x = X; PT.z = Z; if (!w(PT, b.y, r)) continue; const dx = PT.x - X, dz = PT.z - Z, d = Math.hypot(dx, dz); if (d < 1e-5) continue; const nx = dx / d, nz = dz / d; this.add(b, null, 'wall', nx, 0, nz, A3.x - nx * r, k.car ? -.07 : -.2, A3.z - nz * r, 0, 0, 0, d, .3, .1) }
    else for (const [x, y, z, r] of k.pts) { arm(b, x, y, z, A3); const X = b.x + A3.x, Y = b.y + A3.y, Z = b.z + A3.z; PT.x = X; PT.z = Z; if (!w(PT, Y, r + .02)) continue; const dx = PT.x - X, dz = PT.z - Z, d = Math.hypot(dx, dz); if (d < 1e-5) continue; this.add(b, null, 'wall', dx / d, 0, dz / d, A3.x, A3.y, A3.z, 0, 0, 0, d, .35, .1) }
  }
  /** Body on the ground. Upright only the lowest corners can get there. */
  private floors(b: Wreck) {
    const k = b.k, all = b.up < .93, n = all ? k.pts.length : 4; if (!all && !k.car) return; for (let i = 0; i < n; i++) {
      const p = k.pts[i]; arm(b, p[0], p[1], p[2], A3); const x = b.x + A3.x, y = b.y + A3.y, z = b.z + A3.z, low = y - p[3], g = this.env.ground(x, z, y + .3), d = g - low; if (d <= 0) continue; if (d > .45) { this.ledge(b, A3.x, A3.y, A3.z, g, low); continue } const c = this.add(b, null, 'ground', b.nx * .5, 1, b.nz * .5, A3.x, A3.y - p[3], A3.z, 0, 0, 0, d, k.car ? .42 : .46, k.car ? .06 : .12); if (!c) return; const L = Math.hypot(c.nx, 1, c.nz); c.nx /= L; c.ny /= L; c.nz /= L; c.quiet = c.vn > -1.6; b.ground = true
    }
  }
  /** Children stand in a cushion that only vehicles feel. */
  private cushion(b: Wreck) { for (const p of this.kids) { const dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue; const s = Math.hypot(b.m[6], b.m[8]) || 1, sx = b.m[6] / s, sz = b.m[8] / s, f = dx * sx + dz * sz, l = dx * sz - dz * sx, cf = clamp(f, -b.k.hl, b.k.hl), cl = clamp(l, -b.k.hw, b.k.hw), X = cf * sx + cl * sz, Z = cf * sz - cl * sx, ex = X - dx, ez = Z - dz, d = Math.hypot(ex, ez); if (d > .7 || d < 1e-4) continue; const c = this.add(b, null, 'person', ex / d, 0, ez / d, X, 0, Z, 0, 0, 0, .7 - d, 0, 0); if (c) c.quiet = true } }

  /** Are the two really inside each other, not merely touching? Seen from above, each is a line with a round edge. Contacts have no sensible direction in there and would hold both for ever. */
  private within(a: Wreck, b: Wreck) {
    const A = Math.hypot(a.m[6], a.m[8]) || 1, B = Math.hypot(b.m[6], b.m[8]) || 1, ux = a.m[6] / A, uz = a.m[8] / A, vx = b.m[6] / B, vz = b.m[8] / B, la = Math.max(0, a.k.hl - a.k.hw), lb = Math.max(0, b.k.hl - b.k.hw), dx = a.x - b.x, dz = a.z - b.z, c = ux * vz - uz * vx, lim = (a.k.hw + b.k.hw) * .5
    if (Math.abs(c) > .05 && Math.abs((dz * vx - dx * vz) / c) < la && Math.abs((dz * ux - dx * uz) / c) < lb) return true
    const off = (x: number, z: number, tx: number, tz: number, l: number) => { const t = clamp(x * tx + z * tz, -l, l); return Math.hypot(x - tx * t, z - tz * t) }; for (const e of [1, -1]) if (off(dx + ux * la * e, dz + uz * la * e, vx, vz, lb) < lim || off(vx * lb * e - dx, vz * lb * e - dz, ux, uz, la) < lim) return true
    return false
  }
  /** Out of each other again, at a walking pace, sideways if they lie exactly on top of one another. */
  private part(a: Wreck, b: Wreck) {
    let x = a.x - b.x, z = a.z - b.z, L = Math.hypot(x, z); if (L < .15) { x = b.m[0]; z = b.m[2]; L = Math.hypot(x, z) || 1 } x /= L; z /= L; for (const [q, e] of [[a, 1], [b, -1]] as const) if (q.mode === 'free' && q.im) { const v = 1.5 * this.dt * e; q.x += x * v; q.z += z * v; const back = (q.vx * x + q.vz * z) * e; if (back < 0) { q.vx -= x * back * e; q.vz -= z * back * e } q.touch = 0 }
  }
  /** Two vehicles: the round points of each against the round-edged boxes of the other. */
  private pair(a: Wreck, b: Wreck) { const R = a.k.rad + b.k.rad + .3, dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > R * R || Math.abs(a.y - b.y) > 2.6) return; const flat = a.up > .8 && b.up > .8, n = this.n; if (flat && a.speed < 4 && b.speed < 4 && Math.abs(a.y - b.y) < 1 && this.within(a, b)) { if (!this.asking) this.part(a, b); return } this.against(a, b, flat); this.against(b, a, flat); if (this.asking || this.n === n) return; let vn = 0; for (let i = n; i < this.n; i++) vn = Math.min(vn, this.cs[i].vn); if (this.join(a, b, vn) || this.join(b, a, vn)) { this.n = n; return } // it only joins in the next small step
    if (a.k.car !== b.k.car) { const q = a.k.car ? b : a, c = a.k.car ? a : b, v = c.speed; if (!q.r.driver && q.mode === 'free' && v > 2.5) { const s = Math.hypot(c.m[0], c.m[2]) || 1, X = c.m[0] / s, Z = c.m[2] / s, l = (q.x - c.x) * X + (q.z - c.z) * Z, k = (l > 0 ? 1 : -1) * (5 + v * 1.3) * this.dt; q.vx += X * k; q.vz += Z * k; q.wy += k * .25 } } // a scooter lying in front of a car is swept aside, not pushed along for a whole street
    if (vn < -.5) { a.cap = Math.max(a.cap, Math.min(TOP, b.cap)); b.cap = Math.max(b.cap, Math.min(TOP, a.cap)) } }
  private join(q: Wreck, o: Wreck, vn: number) { if (q.held || vn >= (q.mode === 'parked' ? -.35 : -1.4)) return false; this.seize(q); q.cap = Math.max(q.cap, Math.min(TOP, o.cap)); return true }
  private against(a: Wreck, b: Wreck, flat: boolean) {
    const m = b.m, bx = b.x, by = b.y, bz = b.z, k = b.k; for (const p of a.k.pts) {
      arm(a, p[0], p[1], p[2], A3); const X = a.x + A3.x, Y = a.y + A3.y, Z = a.z + A3.z, rx = X - bx, ry = Y - by, rz = Z - bz, x = rx * m[0] + ry * m[1] + rz * m[2], y = rx * m[3] + ry * m[4] + rz * m[5] + k.cy, z = rx * m[6] + ry * m[7] + rz * m[8] + k.cz, rr = p[3] + ROUND
      for (const q of k.boxes) {
        const ly = y - q[0], lz = z - q[1], cx = q[2] - ROUND, cy = q[3] - ROUND, cz = q[4] - ROUND, ex = Math.abs(x) - cx, ey = Math.abs(ly) - cy, ez = Math.abs(lz) - cz; if (ex > rr || ey > rr || ez > rr) continue; let n0 = 0, n1 = 0, n2 = 0, d: number
        if (ex > 0 || ey > 0 || ez > 0) { n0 = ex > 0 ? Math.sign(x) * ex : 0; n1 = ey > 0 ? Math.sign(ly) * ey : 0; n2 = ez > 0 ? Math.sign(lz) * ez : 0; const L = Math.hypot(n0, n1, n2); if (L >= rr) continue; n0 /= L; n1 /= L; n2 /= L; d = rr - L } else if (ex > ez) { n0 = Math.sign(x) || 1; d = rr - ex } else { n2 = Math.sign(lz) || 1; d = rr - ez }
        let nx = m[0] * n0 + m[3] * n1 + m[6] * n2, ny = m[1] * n0 + m[4] * n1 + m[7] * n2, nz = m[2] * n0 + m[5] * n1 + m[8] * n2; if (flat) { const L = Math.hypot(nx, nz); if (L < .35) continue; nx /= L; nz /= L; ny = 0 }
        const w = p[3] - d / 2, ax = A3.x - nx * w, ay = A3.y - ny * w, az = A3.z - nz * w, c = this.add(a, b, b.k.car ? 'car' : 'scooter', nx, ny, nz, ax, flat ? clamp(ay, -.12, .12) : ay, az, a.x + ax - bx, flat ? clamp(a.y + ay - by, -.12, .12) : a.y + ay - by, a.z + az - bz, d, .32, .1); if (!c && !this.asking) return; break
      }
    }
  }
  private solve(c: Contact, share: number) {
    const { a, b, nx, ny, nz, ax, ay, az, bx, by, bz } = c; let vx = a.vx + a.wy * az - a.wz * ay, vy = a.vy + a.wz * ax - a.wx * az, vz = a.vz + a.wx * ay - a.wy * ax; if (b) { vx -= b.vx + b.wy * bz - b.wz * by; vy -= b.vy + b.wz * bx - b.wx * bz; vz -= b.vz + b.wx * by - b.wy * bx }
    const vn = vx * nx + vy * ny + vz * nz, was = c.j; c.j = Math.max(0, was + (c.go - vn) * c.m * (b ? share : 1)); const e = c.j - was; let jx = nx * e, jy = ny * e, jz = nz * e
    if (c.mu) { const x = vx - vn * nx, y = vy - vn * ny, z = vz - vn * nz, v = Math.hypot(x, y, z); if (v > 1e-4) { const k = 1 / (gives(a, ax, ay, az, x / v, y / v, z / v) + (b ? gives(b, bx, by, bz, x / v, y / v, z / v) : 0)); let tx = c.tx - x * k, ty = c.ty - y * k, tz = c.tz - z * k; const L = Math.hypot(tx, ty, tz), max = c.mu * c.j; if (L > max) { const q = max / L; tx *= q; ty *= q; tz *= q } jx += tx - c.tx; jy += ty - c.ty; jz += tz - c.tz; c.tx = tx; c.ty = ty; c.tz = tz } }
    if (!jx && !jy && !jz) return; hit(a, jx, jy, jz, ax, ay, az); if (b) hit(b, -jx, -jy, -jz, bx, by, bz)
  }
  /** Overlaps are slid apart without giving any speed, at 3 m/s at most. What another contact has already moved counts. */
  private apart(c: Contact, h: number) {
    const { a, b, nx, ny, nz } = c, was = a.mx * nx + a.my * ny + a.mz * nz - (b ? b.mx * nx + b.my * ny + b.mz * nz : 0), go = Math.min((c.d - .004) * .22, 3 * h) - was; if (go <= 0) return; const L = go * c.m; for (let e = 0; e < 2; e++) { const q = e ? b : a; if (!q || !q.im) continue; const s = e ? -1 : 1, rx = e ? c.bx : c.ax, ry = e ? c.by : c.ay, rz = e ? c.bz : c.az, jx = nx * L * s, jy = ny * L * s, jz = nz * L * s; q.x += jx * q.im; q.y += jy * q.im; q.z += jz * q.im; q.mx += jx * q.im; q.my += jy * q.im; q.mz += jz * q.im; const tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx, I = q.ii, X = (I[0] * tx + I[1] * ty + I[2] * tz) / 2, Y = (I[1] * tx + I[3] * ty + I[4] * tz) / 2, Z = (I[2] * tx + I[4] * ty + I[5] * tz) / 2, { x, y, z, w } = q.q; q.q.set(x + X * w + Y * z - Z * y, y + Y * w + Z * x - X * z, z + Z * w + X * y - Y * x, w - X * x - Y * y - Z * z).normalize() }
  }

  /* ---------------- what a hit means ---------------- */
  /** Adds one contact to the bill of both sides. */
  private note(c: Contact, when: number) {
    if (c.j <= 0) return; const { a, b } = c, slip = Math.hypot(c.tx, c.ty, c.tz) > 0 ? Math.hypot(a.vx - (b?.vx ?? 0), a.vz - (b?.vz ?? 0)) : 0; if (c.what !== 'person' && slip > 1.5) { a.scrape = Math.max(a.scrape, clamp(slip / 14)); if (this.onSpark && (c.what !== 'ground' || !a.k.car || a.up < .5) && slip > 2.5 && ((this.n * 7 + ((a.x * 31) | 0) + ((this.clock * 60) | 0)) & 3) === 0) this.onSpark(a.x + c.ax, a.y + c.ay, a.z + c.az, a.vx, a.vz, slip > 8 ? 2 : 1) }
    if (c.quiet) return; if (c.what !== 'ground') a.touch = 0; if (b) b.touch = a.crowd = b.crowd = 0; for (let e = 0; e < 2; e++) { const q = e ? b : a; if (!q || q.mode !== 'free') continue; const s = e ? -1 : 1; q.jx += (c.nx * c.j + c.tx) * s; q.jy += (c.ny * c.j + c.ty) * s; q.jz += (c.nz * c.j + c.tz) * s; if (c.j > q.best) { q.best = c.j; q.when = when; q.hp.set(q.x, q.y, q.z); q.hq.copy(q.q); q.px = a.x + c.ax; q.py = a.y + c.ay; q.pz = a.z + c.az; q.what = e ? (a.k.car ? 'car' : 'scooter') : c.what; q.other = e ? a : b } }
  }
  private judge(b: Wreck) {
    if (!b.best) return; const flat = Math.hypot(b.jx, b.jz) / b.kg, dv = Math.hypot(flat, b.jy / b.kg); if (b.what !== 'ground') { b.fly = false; if (dv > 1.5) b.loose = Math.max(b.loose, clamp(dv / 9) * .9); if (b.k.car && b.other && dv > 1.2) b.wy = clamp(b.wy + (b.wy - b.wy0) * .7, -4.6, 4.6) /* off the middle means round it goes */ } if (dv < .7) return
    const m = b.m, X = b.px - b.x, Y = b.py - b.y, Z = b.pz - b.z, lx = X * m[0] + Y * m[1] + Z * m[2], lz = X * m[6] + Y * m[7] + Z * m[8] + b.k.cz, side: Side = Math.abs(lz) / b.k.hl > Math.abs(lx) / b.k.hw ? (lz > 0 ? 'front' : 'back') : lx > 0 ? 'left' : 'right'
    if (b.what !== 'ground' || dv > 5) this.harm(b, side, lx, Y + b.k.cy, lz, b.k.car && b.other && !b.other.k.car ? Math.max(dv, ((dv * b.kg) / b.other.kg) * .3) : dv) // a scooter does not move a car much, but the door remembers it
    if (b.cool <= 0 || dv > 4) { b.cool = .16; this.report(b, b.what, b.other?.r ?? null, null, dv, side, b.px, b.py, b.pz) }
    if (!b.k.car && b.r.driver && flat > 2) { const v = b.pre, back = v > .5 ? -(b.jx * b.m[6] + b.jz * b.m[8]) / b.kg : 0, s = b.jx * m[0] + b.jz * m[2] > 0 ? -1 : 1; if (flat > SPILL * .9) this.unseat(b, back > flat * .7 ? 'bars' : 'low', s as 1 | -1, v); else if (flat - Math.abs(back) > 3) this.unseat(b, 'low', s as 1 | -1, v); else b.wob = Math.max(b.wob, clamp((flat - 1) / 4)) }
  }
  /** A dent. Below a jogging speed (2 m/s of change, more for something strong) nothing gives. lx, ly, lz: where, in the space of the model. */
  private harm(b: Wreck, side: Side, lx: number, ly: number, lz: number, dv: number) {
    dv /= b.k.strong; if (dv < 2) return; const D = b.damage, H = b.hurt, same = this.clock - H.t < .3 && H.side === side; H.t = this.clock; H.side = side; if (same) { if (dv < H.dv + .8) return; const was = H.dv; H.dv = dv; dv = 1.7 + (dv - was) } else H.dv = dv // one bang is one dent, however many frames it lasts
    D[side] = Math.min(1, D[side] + Math.pow(clamp((dv - 1.7) / 14), 1.1)); if (dv > 3.6 && (side === 'front' || side === 'back')) { const o = side === 'front' ? 0 : 2; if (dv > 8 || lx > -.3 * b.k.hw) D.lamps[o] = true; if (dv > 8 || lx < .3 * b.k.hw) D.lamps[o + 1] = true } D.smoke = b.k.car ? smooth(.62, 1, Math.max(D.front, (D.front + D.back + D.left + D.right) / 2.6)) : 0; this.onHarm?.(b, side, lx, ly, lz, dv)
  }
  /** For the picture: a dent at a place of the model. */ onHarm: ((b: Wreck, side: Side, lx: number, ly: number, lz: number, dv: number) => void) | null = null
  /** The driving model ran into a wall (rides.ts, `onWall`). It keeps the vehicle; dents, lamps, noise and shake are the same as for one that is held here. */
  bang(w: WallHit) {
    const b = this.look(w.ride); if (!b.held) this.read(b); const m = b.m, X = w.x - b.x, Z = w.z - b.z, lx = X * m[0] + Z * m[2], lz = X * m[6] + Z * m[8] + b.k.cz, side: Side = Math.abs(lz) / b.k.hl > Math.abs(lx) / b.k.hw ? (lz > 0 ? 'front' : 'back') : lx > 0 ? 'left' : 'right', dv = w.into * (w.angle < 30 ? .8 : 1.15), y = b.y - b.k.cy + (b.k.car ? .55 : .5)
    this.harm(b, side, lx, y - b.y + b.k.cy, lz, dv); this.report(b, 'wall', null, null, dv, side, w.x, y, w.z, true); if (this.onSpark && w.along > 4) this.onSpark(w.x, y, w.z, w.vx, w.vz, w.into > 4 ? 3 : 2)
  }
  /** Straight into a wall, too fast to stay on: the scooter comes back at (vx, vz), the rider goes on the way they were going. */
  over(w: WallHit) { const b = this.look(w.ride); if (b.k.car || !w.ride.driver) return; const v = Math.hypot(w.into, w.along); this.seize(b); this.unseat(b, 'bars', b.seed & 1 ? 1 : -1, v); b.vx = w.vx; b.vz = w.vz; b.wy += (b.seed & 1 ? 1 : -1) * Math.min(3, w.into * .2); b.touch = 0 }
  /** Knocks that the picture has not reached yet: it runs up to one step behind the sums. */ private late: { at: number; k: Knock }[] = []; private steps = 0
  private tell(seen: number) { const L = this.late; let m = 0; for (const e of L) if (e.at > seen) L[m++] = e; else this.hands.knock?.(e.k); L.length = m }
  /** Where they touched during the last step, and from which part of it on. */ private spots = Array.from({ length: 64 }, () => ({ a: null as Wreck | null, b: null as Wreck | null, ax: 0, ay: 0, az: 0, nx: 0, ny: 0, nz: 0, push: 0, at: 0 })); private ns = 0
  private mark(at: number) {
    const L = this.spots; for (let i = 0; i < this.n; i++) { const c = this.cs[i]; if (c.j <= 0) continue; let e = 0; for (; e < this.ns; e++) { const s = L[e]; if (s.a === c.a && s.b === c.b && Math.abs(s.ax - c.ax) + Math.abs(s.ay - c.ay) + Math.abs(s.az - c.az) < .25) break } if (e === L.length) return; const s = L[e]; if (e === this.ns) { this.ns++; s.a = c.a; s.b = c.b; s.at = at; s.push = 0 } s.ax = c.ax; s.ay = c.ay; s.az = c.az; s.nx = c.nx; s.ny = c.ny; s.nz = c.nz; s.push += c.j / DT }
  }
  /** Calls f for every point where a held vehicle touches something, as soon as the picture has got there. The object is reused. */
  touching(f: (t: Touch) => void) {
    if (!this.stats.contacts) return; const k = this.acc / DT; for (let i = 0; i < this.ns; i++) { const c = this.spots[i], e = MARK; if (c.at > k) continue; const p = this.mid(c.a!, k, A3); e.x = p.x + c.ax; e.y = p.y + c.ay; e.z = p.z + c.az; e.nx = c.nx; e.ny = c.ny; e.nz = c.nz; e.push = c.push; f(e) }
  }
  private report(b: Wreck, what: Knock['what'], other: Ride | null, who: Actor | null, dv: number, side: Side, x: number, y: number, z: number, now = false) {
    const mine = b.r === this.mine, d = Math.hypot(x - this.player.x, z - this.player.z), heavy = b.k.car ? 1 : .7, loud = clamp((dv * heavy - .5) / 9), shake = clamp((dv - .8) / 9) * (mine ? 1 : smooth(22, 3, d) * .5); this.fx.shake = Math.max(this.fx.shake, shake); if (mine) { if (what === 'ground') this.fx.bump = Math.max(this.fx.bump, clamp(dv / 6)); else this.fx.hit = Math.max(this.fx.hit, clamp((dv - .8) / 9)) }
    if (this.hands.knock) this.late.push({ at: who || now ? 0 : this.steps - 1 + b.when, k: { what, ride: b.r, other, who, x, y, z, dv, loud, shake, side, crime: mine && !!(who || (other && other.owner === 'someone')) && dv > 1.2 } })
  }
  /** Rider and scooter part ways. */
  private unseat(b: Wreck, how: 'bars' | 'low', side: 1 | -1, v: number) {
    const p = b.r.driver; if (!p) return; const m = b.m, f = Math.hypot(m[6], m[8]) || 1, X = m[6] / f, Z = m[8] / f, w = Math.min(v, 14), keep = how === 'bars' ? .86 : .92, up = how === 'bars' ? 1.7 + w * .13 : .5, dir = how === 'bars' ? 1 : .96, V = v3(X * w * keep * dir + Z * side * (how === 'low' ? 1.1 : 0), up, Z * w * keep * dir - X * side * (how === 'low' ? 1.1 : 0))
    if (how === 'low') { V.x = lerp(V.x, b.vx, .5); V.z = lerp(V.z, b.vz, .5) } const S = how === 'bars' ? v3(Z, 0, -X).multiplyScalar(1.6 + w * .16) : v3(X, 0, Z).multiplyScalar(-side * 2.4)
    b.kg = b.k.kg; b.im = 1 / b.kg; b.lean = side; const push = how === 'low' ? 2.6 : .9; b.wx -= m[6] * side * push; b.wz -= m[8] * side * push; b.wob = 0; this.hands.thrown?.({ person: p, who: null, ride: b.r, how, v: V, spin: S, hard: clamp((v - 2) / 13) }); if (b.r.driver === p) b.r.driver = null; axes(b)
  }

  /* ---------------- people on foot ---------------- */
  private persons(all: readonly Actor[], seen: number, dt: number) {
    for (const b of this.list) if (b.held) this.mid(b, seen, b.shown); else b.shown.set(b.x, b.y, b.z)
    if (this.down.size) for (const [p, t] of this.down) if (t < this.clock) this.down.delete(p); for (const a of all) {
      const p = a.p; if (p.look.kid || p.sit || this.down.has(p) || !p.g.visible) continue; for (const b of this.list) {
        const k = b.k, dx = a.x - b.shown.x, dz = a.z - b.shown.z; if (Math.abs(dx) > 3.2 || Math.abs(dz) > 3.2 || (b.lane && a.by !== 'player') || b.mode === 'parked' || b.mode === 'right' || b.mode === 'lay') continue; if (p === b.r.driver || Math.abs(p.g.position.y - (b.y - k.cy)) > 1.2) continue; const s = Math.hypot(b.m[6], b.m[8]) || 1, sx = b.m[6] / s, sz = b.m[8] / s, flat = b.up > .6, H = flat ? k.hw : k.car ? .85 : .55, f = dx * sx + dz * sz + (flat ? k.cz : 0), l = dx * sz - dz * sx, cf = clamp(f, -k.hl, k.hl), cl = clamp(l, -H, H); let ex = f - cf, el = l - cl, d = Math.hypot(ex, el); if (d > .24) continue
        if (d < 1e-3) { const inF = k.hl - Math.abs(f), inL = H - Math.abs(l); if (inF < inL) { ex = Math.sign(f) || 1; el = 0; d = -inF } else { ex = 0; el = Math.sign(l) || 1; d = -inL } } else { ex /= d; el /= d } const nx = ex * sx + el * sz, nz = ex * sz - el * sx, rx = cf * sx + cl * sz, rz = cf * sz - cl * sx, ux = b.vx + b.wy * rz, uz = b.vz - b.wy * rx, vn = ux * nx + uz * nz
        if (vn < 2.4 || this.hands.can?.(a) === false) { if (vn > -.2) { const out = Math.min(.245 - d, (Math.max(0, vn) + 3) * dt + .01); this.hands.push?.(a, nx * out, nz * out) } continue }
        // carried along by the hit, lifted by a low bonnet, pushed flat by a tall front
        const share = b.kg / (b.kg + 70), v = vn * lerp(.8, 1.05, share), low = k.car ? smooth(1.1, .75, SPECS_hood(b)) : .4, lift = clamp(vn * lerp(.1, .24, low), .5, 4.6), tx = ux - vn * nx, tz = uz - vn * nz, V = v3(nx * v + tx * .4, lift, nz * v + tz * .4), L = V.length(); if (L > 15) V.multiplyScalar(15 / L); this.down.set(p, this.clock + 4)
        if (b.mode === 'free') { b.vx -= (nx * vn * 70) / (b.kg + 70); b.vz -= (nz * vn * 70) / (b.kg + 70) } this.hands.thrown?.({ person: p, who: a, ride: b.r, how: 'hit', v: V, spin: v3(-nz, 0, nx).multiplyScalar(Math.min(7, vn * lerp(.1, .5, low))), hard: clamp((vn - 2) / 13) })
        this.report(b, 'person', null, a, Math.max(1.3, (vn * 70) / b.kg + vn * .12), Math.abs(f) / k.hl > Math.abs(l) / k.hw ? (f > 0 ? 'front' : 'back') : l > 0 ? 'left' : 'right', a.x, b.y, a.z); if (!k.car && vn > 7.5) { this.seize(b); this.unseat(b, 'low', l > 0 ? -1 : 1, b.speed) } break /* slower than that the rider wobbles on, see `knock` in Matter */
      }
    }
  }

  /* ---------------- coming to an end ---------------- */
  private state(b: Wreck) {
    const k = b.k, m = b.m, up = m[4], v = b.speed, w = Math.hypot(b.wx, b.wy, b.wz), driver = !!b.r.driver; b.st += ((driver ? -b.s * lerp(.5, .12, clamp(v / 20)) : 0) - b.st) * .15; if (!Number.isFinite(b.x + b.y + b.z + v + w + b.q.x)) { this.quiet(b); return } if (b.nw && b.fly && b.t > .1) b.fly = b.t < .25
    const g = this.env.ground(b.x, b.z, b.y + .6); if (b.y < g - .35 || (b.t > 14 && !(driver && b.f)) || v > 45) { this.quiet(b); return } if (b.y > g) { b.lx = b.x; b.ly = b.y; b.lz = b.z } if (this.calm(b, v)) return
    if (k.car) {
      if (up < .6 || (v < .4 && up < .93)) { b.still = v < .8 && w < .8 ? b.still + DT : Math.max(0, b.still - DT); if (b.still > 1.3) this.start(b, 'right', 0); return }
    } else if (driver && Math.abs(m[1]) > (v < 3 ? .97 : .8) /* leaning on what stands beside it at walking pace: a foot is enough */) { this.unseat(b, 'low', m[1] < 0 ? 1 : -1, v); return }
    // hung up on a kerb, or nose to nose with something heavy: the pedal is down and nothing moves. Then they get it back and can steer out of it
    const kid = driver && b.f > 0 && this.waits(b); b.pin = driver && !kid && Math.abs(b.f) > .1 && v < .35 ? b.pin + DT : 0; if (b.pin > (b.crowd < .14 ? 1.2 : .6)) { this.start(b, 'lay', k.car || Math.abs(m[1]) < .45 ? 0 : m[1] < 0 ? -1 : 1); return }
    const lax = b.t > 5 ? 3 : 1; b.still = v < .16 * lax && w < .3 * lax && Math.abs(b.vy) < .3 ? b.still + DT : 0; if (driver && (kid || (Math.abs(b.f) > .1 && up > .8 && b.t < 30))) return; if (b.still > (k.car ? .25 : .3)) this.start(b, 'lay', k.car || Math.abs(m[1]) < .45 ? 0 : m[1] < 0 ? -1 : 1)
  }
  /** A child stands right in front: it does not move on, however hard somebody pushes the pedal. Backwards is free. */
  private waits(b: Wreck) { const f = Math.hypot(b.m[6], b.m[8]) || 1, X = b.m[6] / f, Z = b.m[8] / f; for (const p of this.kids) { const dx = p.x - b.x, dz = p.z - b.z, a = dx * X + dz * Z; if (a > 0 && a < b.k.hl + 1.4 && Math.abs(dx * Z - dz * X) < b.k.hw + .8) return true } return false }
  /** Rolling again as if nothing had happened? Then it goes back to its driver. */
  private calm(b: Wreck, v: number) {
    const k = b.k, m = b.m; if (!b.r.driver || b.nw < k.wheels.length || b.t < .12 || b.crowd < .14 || b.loose > .15) return false; const s = Math.hypot(m[6], m[8]) || 1, vf = (b.vx * m[6] + b.vz * m[8]) / s, vl = (b.vx * m[8] - b.vz * m[6]) / s, dot = m[3] * b.nx + m[4] * b.ny + m[5] * b.nz, wr = Math.abs(b.wx * m[6] + b.wy * m[7] + b.wz * m[8]), wp = Math.abs(b.wx * m[0] + b.wy * m[1] + b.wz * m[2]); if (Math.abs(b.vx * b.nx + b.vy * b.ny + b.vz * b.nz) > .4) return false; let press = 0; for (const c of b.comp) press = Math.max(press, Math.abs(c - k.sag)); if (dot < (k.car ? .985 : .9) || wr > .8 || wp > .8 || press > .05 || Math.abs(vl) > Math.max(1.4, .1 * v) || Math.abs(b.wy) > .5 + (Math.abs(vf) * .5) / 2.5) return false
    b.mode = 'driven'; return true
  }
  /** Wheels or side down on the ground, exactly the way the driving model will draw it. side 0 stands, 1 lies on its left, -1 on its right. */
  private rest(b: Wreck, side: number, p: V3, q: THREE.Quaternion) {
    const k = b.k, e = this.env, a = Math.atan2(b.m[6], b.m[8]), s = Math.sin(a), c = Math.cos(a), x = p.x, z = p.z, top = Math.min(b.y + .8, e.ground(x, z, b.y + .1) + (k.car ? .8 : .5)), /* not the top of the wall next to it */ h = (l: number, f: number) => e.ground(x + s * f + c * l, z + c * f - s * l, top), w = k.hw - .14, f = k.car ? (h(w, k.zf) + h(-w, k.zf)) / 2 : h(0, k.zf), r = k.car ? (h(w, k.zr) + h(-w, k.zr)) / 2 : h(0, k.zr), tilt = k.car ? Math.atan2((h(w, k.zf) + h(w, k.zr) - h(-w, k.zf) - h(-w, k.zr)) / 2, w * 2) : side ? side * rebah(k.jenis, side)[0] : STAND
    p.y = lerp(r, f, -k.zr / (k.zf - k.zr)) + (k.car ? 0 : rebah(k.jenis, tilt)[1] * smooth(.3, rebah(k.jenis, tilt)[0], Math.abs(tilt))); q.setFromEuler(EU.set(-Math.atan2(f - r, k.zf - k.zr), a, tilt, 'YXZ')); return tilt
  }
  /** Origin of the model: between the wheels, on the ground. */
  private foot(b: Wreck, o: V3) { arm(b, 0, 0, 0, o); o.x += b.x; o.y += b.y; o.z += b.z; return o }
  /** Moves it gently to a proper resting place: set back on its wheels, or just the last centimetre. */
  private start(b: Wreck, mode: 'right' | 'lay', side: number) {
    this.foot(b, b.from); b.fq.copy(b.q); b.to.copy(b.from); if (mode === 'right') { b.to.x = b.x; b.to.z = b.z } const y0 = this.env.ground(b.to.x, b.to.z, b.y + .1); if (!this.room(b, b.to) || !this.way(b.from.x, b.from.z, b.to.x, b.to.z, y0)) { b.to.copy(b.from); if (this.way(b.from.x, b.from.z, b.sx, b.sz, y0)) { b.to.set(b.sx, 0, b.sz); this.room(b, b.to) } } this.level(b, b.to); b.lean = this.rest(b, side, b.to, b.tq); b.mode = mode; b.t = 0; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.st = 0; b.im = 0; axes(b)
  }
  /** Finds the nearest place where the circles of the driving model are free. */
  private room(b: Wreck, p: V3) {
    const w = this.env.wall; if (!w) return true; const k = b.k, a = Math.atan2(b.m[6], b.m[8]), s = Math.sin(a), c = Math.cos(a); for (let n = 0; n < 24; n++) { let dx = 0, dz = 0; for (const [x, z, r] of k.balls) { const X = p.x + c * x + s * z, Z = p.z - s * x + c * z; PT.x = X; PT.z = Z; if (w(PT, b.y, r + .01)) { const ex = PT.x - X, ez = PT.z - Z; if (Math.abs(ex) > Math.abs(dx)) dx = ex; if (Math.abs(ez) > Math.abs(dz)) dz = ez } } if (Math.hypot(dx, dz) < .012) return true; p.x += dx; p.z += dz } return false
  }
  /** Can something slide from one place to the other, or is there a wall in between? */
  private way(x0: number, z0: number, x1: number, z1: number, y: number) { const w = this.env.wall, n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .15); if (w) for (let i = 1; i < n; i++) { PT.x = x0 + ((x1 - x0) * i) / n; PT.z = z0 + ((z1 - z0) * i) / n; if (w(PT, y + .5, .1)) return false } return true }
  /** Half over a ledge or hung up on one? Then the nearest place beside it, downhill first. */
  private level(b: Wreck, p: V3) {
    const k = b.k, e = this.env, a = Math.atan2(b.m[6], b.m[8]), s = Math.sin(a), c = Math.cos(a), base = e.ground(p.x, p.z, b.y + .1), top = base + 1.6, /* whoever drives it next sees the ledge above a wheel too */ w = k.car ? k.hw - .14 : 0, H = (x: number, z: number, l: number, f: number) => e.ground(x + s * f + c * l, z + c * f - s * l, top)
    const even = (x: number, z: number) => { const g = H(x, z, 0, 0), fl = H(x, z, w, k.zf), fr = H(x, z, -w, k.zf), rl = H(x, z, w, k.zr), rr = H(x, z, -w, k.zr), mean = (fl + fr + rl + rr) / 4, steep = Math.abs(fl + fr - rl - rr) / 2 / (k.zf - k.zr), side = w ? Math.max(Math.abs(fl - fr), Math.abs(rl - rr)) / (2 * w) : 0; return steep < .6 && side < .45 && Math.abs(g - mean) < .25 }
    if (even(p.x, p.z)) return; const free = (x: number, z: number) => { const E = e.wall, y = H(x, z, 0, 0); if (y > base + .3 || !this.way(p.x, p.z, x, z, base)) return false; if (E) for (const [l, f, r] of k.balls) { PT.x = x + c * l + s * f; PT.z = z - s * l + c * f; const X = PT.x, Z = PT.z; if (E(PT, y + .5, r) && Math.hypot(PT.x - X, PT.z - Z) > .012) return false } return true }
    let gx = e.ground(p.x - .6, p.z, top) - e.ground(p.x + .6, p.z, top), gz = e.ground(p.x, p.z - .6, top) - e.ground(p.x, p.z + .6, top); const down = Math.hypot(gx, gz) > .01 ? Math.atan2(gx, gz) : a
    for (let d = .2; d < 3.1; d += .2) for (let i = 0; i < 8; i++) { const q = down + (i & 1 ? 1 : -1) * ((i + 1) >> 1) * (Math.PI / 4), x = p.x + Math.sin(q) * d, z = p.z + Math.cos(q) * d; if (even(x, z) && free(x, z)) { p.x = x; p.z = z; return } }
  }
  /** Something went wrong: set it down properly, nobody needs to know. */
  private quiet(b: Wreck) { this.stats.fixes++; if (!Number.isFinite(b.x + b.y + b.z + b.q.x)) { b.x = b.ax; b.y = b.ay; b.z = b.az; b.q.copy(b.aq); if (!Number.isFinite(b.x + b.y + b.z + b.q.x)) { b.x = b.sx; b.z = b.sz; b.y = this.env.ground(b.sx, b.sz, 1e4) + b.k.cy; b.q.setFromAxisAngle(W3.set(0, 1, 0), b.sa) } axes(b) }
    if (b.y < this.env.ground(b.x, b.z, b.y + .6) && Math.hypot(b.x - b.lx, b.y - b.ly, b.z - b.lz) < 1.5) { b.x = b.lx; b.y = b.ly; b.z = b.lz } // went into a ledge: back to where it still was above it, not up onto it
    const g = this.env.ground(b.x, b.z, b.y + .6); const y = b.y; if (y < g) b.y = g + b.k.cy; const up = b.y - y; this.start(b, 'right', 0); b.y = y; b.from.y -= up }
  private carry(b: Wreck) {
    const T = (b.mode === 'right' ? RIGHT : SETTLE) + b.from.distanceTo(b.to) * .6, u = Math.min(1, b.t / T), e = smooth(0, 1, u); A3.lerpVectors(b.from, b.to, e); if (b.mode === 'right') { A3.y = lerp(b.from.y, b.to.y, smooth(0, .8, u)) + Math.sin(Math.PI * u) * b.k.hw * .35 } b.q.slerpQuaternions(b.fq, b.tq, e); axes(b); arm(b, 0, 0, 0, B3); b.x = A3.x - B3.x; b.y = A3.y - B3.y; b.z = A3.z - B3.z; for (let i = 0; i < b.comp.length; i++) b.comp[i] += (b.k.sag - b.comp[i]) * .12; if (u >= 1) b.mode = 'parked'
  }

  /* ---------------- drawing and giving back ---------------- */
  /** Where the picture has it, k of the way from the last step to this one. It goes by way of the hardest touch: halfway between before and after a blow there would still be daylight between the two. */
  private mid(b: Wreck, k: number, o: V3, q?: THREE.Quaternion) { const w = b.best > 0 ? b.when : 0, u = k < w ? k / w : w < 1 ? (k - w) / (1 - w) : 1; if (k < w) { o.set(b.ax, b.ay, b.az).lerp(b.hp, u); q?.slerpQuaternions(b.aq, b.hq, u) } else { if (w) o.copy(b.hp); else o.set(b.ax, b.ay, b.az); o.x += (b.x - o.x) * u; o.y += (b.y - o.y) * u; o.z += (b.z - o.z) * u; q?.slerpQuaternions(w ? b.hq : b.aq, b.q, u) } return o }
  private draw(b: Wreck, k: number, dt: number) {
    const g = b.r.g; this.mid(b, k, g.position, g.quaternion); const c = b.k; g.position.add(A3.set(0, -c.cy, -c.cz).applyQuaternion(g.quaternion)); const r = b.r, m = b.m, s = Math.hypot(m[6], m[8]) || 1; r.x = g.position.x; r.z = g.position.z; if (b.ease > 0) { const e = smooth(0, 1, b.ease); g.position.addScaledVector(b.op, e); g.quaternion.premultiply(QA.identity().slerp(b.oq, e)) } r.heading = Math.atan2(m[6], m[8]); r.speed = (b.vx * m[6] + b.vz * m[8]) / s; if (!c.car) r.lean = Math.asin(clamp(m[1], -1, 1))
    const car = r.car; if (!car) return; car.heading = r.heading; car.speed = r.speed; const q = Math.exp(-dt * 8); for (const o of car.g.children) if ((o as THREE.Mesh).isMesh) { o.rotation.x *= q; o.rotation.z *= q; o.position.y *= q } for (let i = 0; i < car.wheels.length; i++) { const p = car.wheels[i].parent!; p.position.y = c.R + clamp(b.comp[i] - c.sag, -c.sag, .06); if (b.comp[i] > 0 && b.t < 20 && !b.brake && (b.r.driver || i < 2)) car.wheels[i].rotation.x += (r.speed * dt) / c.R } for (const p of car.steer) p.rotation.y = b.st
  }
  private finish(b: Wreck) {
    if (b.held) return; this.free.splice(this.free.indexOf(b), 1); const r = b.r, still = b.mode === 'parked', p = this.foot(b, W3); if (!still && !this.room(b, B3.copy(p))) { /* tight, the driving model frees itself */ } const s: Back = { x: still ? b.to.x : p.x, z: still ? b.to.z : p.z, heading: Math.atan2(b.m[6], b.m[8]), vx: b.vx, vz: b.vz, om: still ? 0 : b.wy, speed: still ? 0 : r.speed, lean: b.k.car ? 0 : still ? b.lean : r.lean, still, lying: still && !b.k.car && Math.abs(b.lean) > .6, wob: b.wob, hit: this.clock - b.hurt.t < 1.5 ? b.hurt.dv : 0 }; if (still) { r.speed = b.vx = b.vz = 0; b.again = this.clock - b.rested < 2.5 ? b.again + 1 : 0; b.rested = this.clock; if (b.again > 2) { b.calm = this.clock + 5; b.again = 0; this.stats.fixes++ } }
    r.x = s.x; r.z = s.z; r.heading = s.heading; b.im = 0; axes(b); b.ease = still ? 0 : 1; b.fresh = !still; b.dx = r.g.position.x; b.dy = r.g.position.y; b.dz = r.g.position.z; b.dq.copy(r.g.quaternion); b.seen = !still; b.yf = NaN; this.hands.back?.(r, s)
  }
  /** The driving model draws again. What is left of the difference to our last picture fades out in a third of a second. */
  private blend(b: Wreck, dt: number) {
    const g = b.r.g; if (b.fresh) { b.fresh = false; b.op.set(b.dx + b.vx * dt - g.position.x, b.dy + b.vy * dt - g.position.y, b.dz + b.vz * dt - g.position.z); if (b.op.length() > 1.2) b.op.set(0, 0, 0); b.oq.copy(b.dq).multiply(QA.copy(g.quaternion).invert()) } b.ease = Math.max(0, b.ease - dt / .35); if (b.held) return; if (b.wp.equals(g.position)) { b.ease = 0; return } const e = smooth(0, 1, b.ease); g.position.addScaledVector(b.op, e); g.quaternion.premultiply(QA.identity().slerp(b.oq, e)); const car = b.r.car; if (car) for (let i = 0; i < car.wheels.length; i++) { const p = car.wheels[i].parent!.position; p.y = lerp(b.k.R, p.y, e) } b.wp.copy(g.position)
  }
  /** Everything that people can fall against. */
  private solids() {
    const B = this.boxes; B.length = 0; let n = 0; for (const b of this.list) if (b.far < 45) for (const q of b.k.boxes) { let o = this.pool[n]; if (!o) this.pool.push((o = { x: 0, y: 0, z: 0, q: new THREE.Quaternion(), hx: 0, hy: 0, hz: 0, r: ROUND, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 })); n++; arm(b, 0, q[0], q[1], A3); o.x = b.x + A3.x; o.y = b.y + A3.y; o.z = b.z + A3.z; o.q.copy(b.q); o.hx = q[2]; o.hy = q[3]; o.hz = q[4]; o.vx = b.vx + b.wy * A3.z - b.wz * A3.y; o.vy = b.vy; o.vz = b.vz + b.wx * A3.y - b.wy * A3.x; o.wx = b.wx; o.wy = b.wy; o.wz = b.wz; o.tag = b.r; B.push(o) }
  }
}
const MARK: Touch = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, push: 0 }, FOUR = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]] as const, SPECS_hood = (b: Wreck) => b.r.car?.m.spec.hood ?? .6

/* ------------------------------------------------------------------ *
 *  WHAT IT LOOKS LIKE: sparks, smoke, dents, dark lamps and bits.     *
 * ------------------------------------------------------------------ */
const M = 180
export class CrashFx {
  private pos = new Float32Array(M * 3); private look = new Float32Array(M * 3); private vel = new Float32Array(M * 3); private life = new Float32Array(M); private span = new Float32Array(M); private kind = new Uint8Array(M); private next = 0; private rng = new Rng(515); private puff = new Map<Wreck, number>(); readonly dents = new Dents(); readonly bits: Bits; private bent = 0; private pts: THREE.Points; private busy = false
  constructor(scene: THREE.Object3D, private crash: Crash, ground: Env['ground']) {
    const last = new THREE.Object3D(); last.name = 'penyok'; last.updateMatrixWorld = () => this.dents.wear(); scene.add(last) // three.js comes by here right before it draws
    this.bits = new Bits(scene, ground); crash.onHarm = (b, side, lx, ly, lz, dv) => {
      const c = b.r.car, n = Math.min(14, Math.round((dv - 2.2) * 1.5)); if (n > 0 && b.far < 70) { arm(b, lx, ly - b.k.cy, lz - b.k.cz, A3); this.bits.burst(c ? n : n >> 1, b.x + A3.x, b.y + A3.y, b.z + A3.z, b.vx, b.vz, side === 'back' ? ['#8e1a16', '#c9c6bd', '#202225'] : ['#e9ecec', '#d98a2b', '#202225']) }
      if (c && this.bent < 3) { this.bent++; this.dents.hit(c, side, lx, ly, lz, dv) } // more in one frame would be felt
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 3)); this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 look;varying vec3 k;void main(){k=look;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(160.,look.x*700./max(.5,-p.z));}',
      fragmentShader: 'varying vec3 k;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||k.y<=0.)discard;if(k.z>.5)gl_FragColor=vec4(vec3(1.9,1.1,.4),k.y*(1.-d));else gl_FragColor=vec4(vec3(.2),k.y*(1.-d*d)*.5);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    this.pts.frustumCulled = false; this.pts.visible = false; this.pts.name = 'crash-fx'; scene.add(this.pts); crash.onSpark = (x, y, z, vx, vz, n) => { const r = this.rng; for (; n > 0; n--) this.add(1, x, y + .02, z, vx * r.range(.3, .8) + r.range(-1.4, 1.4), r.range(.6, 2.6), vz * r.range(.3, .8) + r.range(-1.4, 1.4), r.range(.18, .5)) }
  }
  private add(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number) { const i = this.next; this.next = (i + 1) % M; this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz; this.life[i] = this.span[i] = life; this.kind[i] = kind; this.busy = true }
  /** Once a frame, after `crash.update`. */
  update(dt: number) {
    this.bent = 0; this.bits.update(dt); const r = this.rng; for (const b of this.crash.near) { const c = b.r.car; if (!c) continue; const D = b.damage
      if (D.smoke > .04) { const t = (this.puff.get(b) ?? 0) - dt * (2 + 9 * D.smoke); if (t < 0) { arm(b, r.range(-.4, .4), c.m.spec.belt + .05, b.k.hl - .55, A3); this.add(0, b.x + A3.x, b.y + A3.y, b.z + A3.z, b.vx * .3 + r.range(-.2, .2), r.range(.7, 1.2), b.vz * .3 + r.range(-.2, .2), r.range(1.4, 2.4)) } this.puff.set(b, t < 0 ? t + 1 : t) }
      for (let i = 0; i < 4; i++) if (D.lamps[i] && !this.dents.dark(c, i)) this.dents.lamp(c, i, true) }
    this.dents.each(c => { const d = harmed.get(c.g); if (!d || d.front + d.back + d.left + d.right <= 0) this.dents.mend(c) }) // mended
    for (const b of this.puff.keys()) if (this.crash.get(b.r) !== b) this.puff.delete(b)
    if (!this.busy) return; this.busy = false; for (let i = 0; i < M; i++) { if (this.life[i] <= 0) { this.look[i * 3 + 1] = 0; continue } this.busy = true; this.life[i] -= dt; const u = clamp(this.life[i] / this.span[i]), spark = this.kind[i], q = i * 3; if (spark) this.vel[q + 1] -= 9 * dt; else this.vel[q] *= 1 - dt * .6; this.pos[q] += this.vel[q] * dt; this.pos[q + 1] += this.vel[q + 1] * dt; this.pos[q + 2] += this.vel[q + 2] * dt; this.look[q] = spark ? .035 : .25 + (1 - u) * .8; this.look[q + 1] = spark ? u : u * smooth(1, .85, u); this.look[q + 2] = spark }
    this.pts.visible = this.busy; const g = this.pts.geometry; g.attributes.position.needsUpdate = g.attributes.look.needsUpdate = true
  }
}

/* ------------------------------------------------------------------ *
 *  MATTER: crashes, falls and loose things joined to a game. The yard *
 *  of physics.html, the arena and the town all use this one.          *
 *                                                                     *
 *  Host, each frame:                                                  *
 *    first  if (matter.begin()) nobody else moves the player          *
 *    last   matter.update(dt, wet), after rides.update and after the  *
 *           people have been drawn                                    *
 *  Whoever is falling is `by` 'jatuh': do not move or pose them.      *
 * ------------------------------------------------------------------ */
/** The three extra noises next to those of the loose things: metal on metal, metal on a wall or the road, a body. */
export const BANGS = { bodi: { puff: [[640, .7, .19, .34], [3600, 1, .1, .1]], tone: [150, 48, .17, .3, 'triangle'] }, tembok: { puff: [[380, .7, .13, .26]], tone: [105, 40, .13, .26, 'triangle'] }, badan: { puff: [[300, .8, .08, .22]], tone: [92, 44, .1, .2, 'sine'] },
  /* smash.ts: a sheet of tin, glass that cracks, glass that falls, a door that lands on the road, a dry hinge */ seng: { puff: [[820, .8, .14, .3], [2500, 1.6, .1, .13]], tone: [205, 88, .24, .3, 'triangle'] }, retak: { puff: [[6100, 1.7, .05, .24], [3100, 2, .04, .15]], tone: [1750, 900, .04, .06, 'square'] }, kaca: { puff: [[5200, .7, .26, .32], [7600, 1.6, .36, .17], [2300, 1, .08, .22]], tone: [2900, 1500, .13, .07, 'triangle'] }, copot: { puff: [[1700, .7, .32, .34], [480, .8, .17, .32]], tone: [390, 150, .4, .26, 'triangle'] }, engsel: { puff: [[1500, 4, .12, .1]], tone: [510, 760, .15, .05, 'sawtooth'] } } as const satisfies Record<string, { puff: readonly (readonly [number, number, number, number])[]; tone: readonly [number, number, number, number, OscillatorType] }>
export type Bang = Noise | keyof typeof BANGS
/** What is asked of rides.ts. */
export type Lender = {
  readonly all: Ride[]; /** tipping over by itself */ tipping?(r: Ride): boolean; adopt(r: Ride): Ride; forget(r: Ride): void; dismount(r: Ride, force?: boolean): Spot | null; drive(r: Ride, i: DriveInput, dt: number): void
  /** hand it over, and take it back exactly as it is */ lend(r: Ride): void; regain(r: Ride, s: Back): void; /** the rider is gone without getting off */ unseat(r: Ride): void; /** a small knock from outside, m/s and rad/s */ jolt(r: Ride, dx: number, dz: number, turn?: number): void
  /** Everybody who drives passes through here. */ guide: ((r: Ride, i: DriveInput) => DriveInput) | null
  /** Called first when somebody puts a vehicle elsewhere or takes it out of the game. */ gone: ((r: Ride) => void) | null
  /** Every bang against a wall, and sliding along one: the driving model does the moving itself. */ onWall?: ((w: WallHit) => boolean) | null; onRub?: ((r: Ride, x: number, z: number, v: number) => void) | null; /** vehicles no longer push each other over there */ apartFrom?: boolean
  /** Asked after every move of a driven vehicle, with where it was: true = take it back, a child is too close. */ spare?: ((r: Ride, x: number, z: number, a: number) => boolean) | null
}
export type Stage = {
  scene: THREE.Object3D; ground: Env; /** the same with the walls of the driving model, when they differ */ road?: Env
  rides: Lender; people: People; drivers?: Drivers | null; hero: Player; bus?: Bus | null
  /** what the player drives */ mine(): Ride | null; /** the player was thrown off it */ off(r: Ride): void
  /** May the player fall right now? */ can?(): boolean
  /** Everybody lets go of this person, because they are about to fall. */ free?(a: Actor): void
  /** Somebody without an Actor (a policeman off the bike, a rider out of the traffic) is on their feet again. true: you have taken care of them. Otherwise they walk on as a passer-by. */ up?(p: Person, r: Ride): boolean
  /** A vehicle out of the traffic is one of `rides` now. */ stray?(r: Ride): void
  /** Somebody else looks after vehicles that are knocked out of the traffic: they hand it to `rides` themselves, with its driver. True when they did (aftermath.ts). */ knocked?(r: Ride): boolean
  /** All children about, always up to date. Left out: those among `people`. */ kids?(): readonly Actor[]
  sound?(n: Bang, k: number): void; shake?(k: number): void; /** the player got hurt: 0 to 1, and everything from one 'fall' together is never more than 1 */ hurt?(k: number, how: 'car' | 'scooter' | 'fall'): void
  /** the middle of what counts, and where one listens from; the player when left out */ eye?: XZ; /** every single hit, for checking */ seen?(x: number, y: number, z: number, k: number, who: 'benda' | 'mobil' | 'orang'): void; knock?(k: Knock): void
}
/** Things that are worth a kick when they lie on the ground. */
const FLAT = new Set(['pintu', 'sepeda'])
const ME = 'jatuh', HALT: DriveInput = { f: 0, s: 0, brake: true }, FAR = 60, KIDS = 160, NOBODY: Ride[] = []
export class Matter {
  readonly props: Props; readonly dolls: Ragdolls; readonly crash: Crash; readonly fx: CrashFx
  /** The player lies on the ground, or is on the way there. */ floored = false
  /** The hardest hit of this frame on what the player drives, 0 to 1, for a camera or a sound of your own. */ hit = 0
  private fallen = new Map<Person, { a: Actor | null; r: Ride | null; /** seconds before it is looked at */ t: number }>(); private strays = new Set<Ride>(); private self: Actor; private eye: XZ = { x: 0, z: 0 }; private t = 0; private worst = 0; /** how much of a fall counts: off a scooter it depends on how fast it went, a slow tumble only costs some skin */ private toll = 1; private rub = 0
  private near: Ride[] = []; private walkers: Actor[] = []; private kids: Actor[] = []; private kidT = 0; private foot: Walker[] = []; private wheels: Wheels[] = []; private feet = new WeakMap<object, Walker>(); private posts0: XZ[] = []; private io: DriveInput = { f: 0, s: 0, brake: false }; private now: CrashNow

  constructor(private s: Stage) {
    this.self = { p: s.hero.me, x: 0, z: 0, v: 0, by: 'player', brave: 1 }; this.now = { player: this.eye, mine: null, rides: this.near, people: this.walkers, traffic: NOBODY, kids: this.kids }; this.props = new Props(s.scene, s.ground); this.dolls = new Ragdolls(s.scene, s.ground); const { props, dolls } = this
    this.crash = new Crash(s.road ?? s.ground, {
      take: r => { const R = s.rides; if (!R.all.includes(r) && !s.knocked?.(r)) { const p = r.driver; s.drivers?.detach(r); r.driver = p; R.adopt(r); this.strays.add(r); s.stray?.(r) } R.lend(r) },
      back: (r, b) => s.rides.regain(r, b), tips: r => s.rides.tipping?.(r) ?? false, push: (a, x, z) => { const o = a === this.self ? s.hero : a; o.x += x; o.z += z },
      can: a => { if (a === this.self) return !this.floored && s.hero.state !== 'door' && s.can?.() !== false; if (s.people.take(a, ME)) return true; s.free?.(a); return s.people.take(a, ME) },
      thrown: t => { if (!t.who) { s.rides.unseat(t.ride); if (t.person === s.hero.me) this.toll = .05 + .9 * t.hard * t.hard } else if (t.who === this.self) { this.toll = 1; s.hurt?.(t.hard, t.ride.kind) } this.fall(t.person, { v: t.v, spin: t.spin, tone: 1 - t.hard * .6, down: .5 + t.hard * 2, off: t.who ? undefined : t.ride }, t.who, t.ride) }, knock: k => this.knock(k),
    }); this.fx = new CrashFx(s.scene, this.crash, s.ground.ground); this.fx.dents.eye = this.eye; s.rides.guide = (r, i) => this.guide(r, i); s.rides.spare = (r, x, z, a) => this.crash.spare(r, x, z, a); s.rides.gone = r => { this.crash.forget(r); this.strays.delete(r) }; s.rides.apartFrom = true
    s.rides.onWall = w => { this.crash.bang(w); if (w.into < SPILL || w.angle < 57 || w.ride.car || !w.ride.driver) return false; this.crash.over(w); return true }
    s.rides.onRub = (r, x, z, v) => { if ((this.rub = (this.rub + 1) % 3) === 0) this.crash.onSpark?.(x, r.g.position.y + (r.car ? .5 : .4), z, Math.sin(r.heading) * v, Math.cos(r.heading) * v, 1) }
    dolls.onThud = (r, k) => { const a = r.at; this.sound('badan', k, a); if (k > .12) s.seen?.(a.x, a.y, a.z, k, 'orang'); if (r.p === s.hero.me && k > this.worst) { s.hurt?.((k - this.worst) * this.toll, 'fall'); this.worst = k } }
    props.onKnock = e => { this.sound(e.noise, e.k, e); if (e.k > .1) s.seen?.(e.x, e.y, e.z, e.k, 'benda') }
    props.onTrip = (who, k) => { const H = s.hero, a = H.me.heading; if (who !== H.me || this.floored || s.mine() || k <= .15) return; if (k > .6 && s.can?.() !== false) this.fall(H.me, { v: { x: Math.sin(a) * H.speed * .8, y: .6, z: Math.cos(a) * H.speed * .8 }, spin: { x: Math.cos(a) * 2.2, y: 0, z: -Math.sin(a) * 2.2 }, down: .3 }); else H.speed *= 1 - .6 * Math.min(1, k) }
    props.onPush = (who, dx, dz, turn) => { const H = s.hero, r = who as Ride, k = Math.min(1, 6 / Math.hypot(dx, dz)); dx *= k; dz *= k; turn = clamp(turn, -3, 3); if (who === H.me) H.speed = Math.max(0, H.speed + dx * Math.sin(H.me.heading) + dz * Math.cos(H.me.heading)); else if (this.near.includes(r) && r.driver && !this.crash.holds(r)) s.rides.jolt(r, dx, dz, turn) }
  }

  /* ---------------- each frame ---------------- */
  /** Before anybody moves. true: the player lies down, leave them alone. */
  begin(): boolean {
    this.fx.dents.lift()
    for (const [p, f] of this.fallen) if (f.t <= 0 && !this.dolls.holds(p)) { this.fallen.delete(p); this.rise(p, f.a, f.r) }
    if (!this.floored) return false; const H = this.s.hero, g = H.me.g.position; if (this.dolls.holds(H.me)) return true; this.floored = false; H.put(g.x, g.z, H.me.heading, g.y); return false
  }
  /** After everybody has moved and been drawn. `wet`: 0 dry, 1 pouring. */
  update(dt: number, wet = 0) {
    if (dt <= 0) return; const s = this.s, H = s.hero, me = H.me, { crash, dolls, now, near, walkers, foot, wheels, eye } = this, mine = (now.mine = s.mine()); const at = s.eye ?? mine ?? H; eye.x = at.x; eye.z = at.z; this.halt(dt)
    near.length = walkers.length = foot.length = wheels.length = 0; for (const r of s.rides.all) if ((Math.abs(r.x - eye.x) < FAR && Math.abs(r.z - eye.z) < FAR) || crash.holds(r)) near.push(r); const lane = (now.traffic = s.drivers?.near(eye.x, eye.z, FAR) ?? NOBODY)
    if (!mine && !this.floored && H.state !== 'door') { this.self.x = H.x; this.self.z = H.z; walkers.push(this.self) } if (!mine) this.step(me, false)
    if (s.kids) now.kids = s.kids(); else if ((this.kidT -= dt) < 0) { this.kidT = .4; this.kids.length = 0; for (const a of s.people.near(eye.x, eye.z, KIDS)) if (a.p.look.kid) this.kids.push(a) } for (const a of s.people.near(eye.x, eye.z, 45)) { if (a.p === me || !a.p.g.visible || this.fallen.has(a.p)) continue; walkers.push(a); if (!a.p.sit) this.step(a.p, true) } for (const p of this.fallen.keys()) this.step(p, false)
    crash.wet = wet; crash.update(dt, now); dolls.boxes = crash.boxes; dolls.update(dt, eye); for (const r of near) wheels.push(wheelsOf(r)); for (const r of lane) if (!crash.holds(r)) wheels.push(wheelsOf(r)); this.props.update(dt, eye, foot, wheels); this.fx.update(dt)
    for (const [p, f] of this.fallen) { f.t -= dt; if (f.a) { f.a.x = p.g.position.x; f.a.z = p.g.position.z; f.a.v = 0 } } if (this.floored) { const g = me.g.position; H.x = g.x; H.z = g.z; H.y = g.y; H.speed = me.speed = 0 } if ((this.hit = crash.fx.hit) > 0 && mine) s.hurt?.(this.hit, mine.kind)
  }
  /** Somebody on foot, the way props.ts wants them. Whoever is falling pushes with the hips and the chest. */
  private step(p: Person, up: boolean) {
    const d = !up && this.dolls.holds(p) ? this.dolls.get(p)! : null, g = d ? d.at : p.g.position, w = this.walker(p); w.x = g.x; w.y = g.y; w.z = g.z; w.a = p.heading; w.kid = !!p.look.kid; w.low = !!d; this.foot.push(w); if (!d) return; const c = this.walker(d), q = d.chest; c.x = q.x; c.y = q.y; c.z = q.z; c.low = true; this.foot.push(c)
  }
  private walker(o: object) { let w = this.feet.get(o); if (!w) this.feet.set(o, (w = { tag: o, x: 0, z: 0, y: 0, a: 0 })); return w }

  /* ---------------- falling and getting up ---------------- */
  /** Somebody goes down, from the pose they are in now. `a` when they are one of `People`, `r` when they come off a vehicle. False: they stay on their feet, because six are falling already. */
  /** Shot off a scooter: it goes over, and they stay where they fall for so many seconds. */
  tip(r: Ride, side: 1 | -1, sec: number) { const p = r.driver; if (!p || r.car || p === this.s.hero.me) return false; this.stay.set(p, sec); this.crash.slide(r, side); this.stay.delete(p); return r.driver !== p }
  private stay = new Map<Person, number>()
  fall(p: Person, f: Fall, a: Actor | null = null, r: Ride | null = null): boolean {
    const long = this.stay.get(p); if (long !== undefined) f.down = long
    const { hero: H, scene } = this.s; if (p.look.kid) return false; if (p === H.me) { if (r && this.s.mine() === r) this.s.off(r); H.hidden = false; this.floored = true; this.worst = 0; if (!r) this.toll = 1 } else this.fallen.set(p, { a, r, t: 0 }); strike(p, null, 0); if (this.dolls.start(p, f)) return true
    scene.attach(p.g); p.sit = 0; p.g.rotation.set(0, p.heading, 0); p.g.position.y = this.s.ground.ground(p.g.position.x, p.g.position.z, p.g.position.y + .6); return false
  }
  private rise(p: Person, a: Actor | null, r: Ride | null) {
    const { x, z } = p.g.position, P = this.s.people; if (a) { a.x = x; a.z = z; a.v = 0; P.give(a); return } if (r && this.s.up?.(p, r)) return; const n = P.add(p.look, { x, z, a: p.heading }), lid = p.bones[4].getObjectByName('lid'); if (lid) n.p.bones[4].add(lid); this.dolls.stop(p); p.g.removeFromParent(); P.give(n)
  }
  /** True from the push until they stand again: nobody else moves or poses them. */
  falling(p: Person) { return this.fallen.has(p) || (this.floored && p === this.s.hero.me) }
  /** Everything about the player stops: carried off to somewhere else, a new game. */
  calm() { if (!this.floored) return; this.floored = false; this.dolls.stop(this.s.hero.me) }
  /** Everybody up, every vehicle handed back, nothing left lying about. */
  clear() { this.calm(); this.crash.clear(); this.dolls.clear(); for (const [p, f] of this.fallen) this.rise(p, f.a, f.r); this.fallen.clear(); this.strays.clear(); this.kids.length = this.kidT = 0; this.props.clear(); this.hit = this.t = 0 }

  /* ---------------- driving ---------------- */
  /** Slower near children and round them; and crash.ts has to know what the driver wants. */
  private guide(r: Ride, i: DriveInput) { const c = this.crash.care(r), o = this.io; o.f = i.f; o.s = i.s; o.brake = i.brake; this.crash.steer(r, o); if (r.speed > c.max) o.f = -1; const over = Math.abs(r.speed) - c.max - .4; if (over > 0 && !this.crash.holds(r)) { const k = -Math.sign(r.speed) * over; this.s.rides.jolt(r, Math.sin(r.heading) * k, Math.cos(r.heading) * k) } o.s = clamp(o.s + c.side, -1, 1); return o }
  /** Hit in the traffic: they brake, get off and walk on. What is left behind is cleared away where nobody sees it. */
  private halt(dt: number) {
    const R = this.s.rides, mine = this.s.mine(); for (const r of this.strays) { if (r === mine) { this.strays.delete(r); continue } if (!r.driver || this.crash.holds(r)) continue; if (Math.abs(r.speed) > .5) { R.drive(r, HALT, dt); continue } const p = r.driver; if (R.dismount(r, true)) this.fallen.set(p, { a: null, r, t: .5 }) }
    if ((this.t += dt) < 1) return; this.t = 0; for (const r of this.strays) if (!r.driver && !this.crash.holds(r) && Math.hypot(r.x - this.eye.x, r.z - this.eye.z) > (this.strays.size > 6 ? 45 : 90)) R.forget(r)
  }

  /* ---------------- noise, blows and shots ---------------- */
  private sound(n: Bang, k: number, at: XZ) { this.s.sound?.(n, k * clamp(1.15 - Math.hypot(at.x - this.eye.x, at.z - this.eye.z) / 40)) }
  private knock(k: Knock) {
    if (k.what === 'person' && !k.ride.car && k.ride.driver && !this.crash.holds(k.ride)) { const v = k.ride.speed, a = k.ride.heading; this.s.rides.jolt(k.ride, -Math.sin(a) * v * .35, -Math.cos(a) * v * .35, k.side === 'left' ? -.9 : .9) }
    if (k.what === 'person') this.sound('badan', k.loud * 1.4, k); else this.sound(k.what === 'wall' || k.what === 'ground' ? 'tembok' : 'bodi', k.loud * (k.what === 'ground' ? .6 : 1), k); if (k.what === 'wall' && k.dv > 3) this.sound('bodi', k.loud * .8, k)
    if (k.shake > .04) this.s.shake?.(k.shake); this.s.seen?.(k.x, k.y, k.z, clamp(k.dv / 8), 'mobil'); this.s.knock?.(k); if (k.crime) this.s.bus?.emit({ t: 'crime', what: 'hit', x: k.x, z: k.z, ride: k.who ? k.ride : k.other ?? k.ride, victim: k.who ?? undefined })
  }
  /** Loose things worth a blow, for `Help.posts` of combat.ts. The list is used again. */
  posts(x: number, z: number, r: number, /** also what lies flat: a door, a bicycle */ low = false): readonly XZ[] { const L = this.posts0, g = this.s.ground.ground(x, z, this.s.hero.y + 1); L.length = 0; for (const t of this.props.things) if (Math.abs(t.x - x) < r && Math.abs(t.z - z) < r && Math.hypot(t.x - x, t.z - z) < r && (t.info.H > .45 && !(FLAT.has(t.kind) && t.body && t.body.up < .7) || (t.body && t.body.y > g + .4) || (low && FLAT.has(t.kind)))) L.push(t); return L }
  /** A blow that met no person, from `Combat.onHit`: at (x, z), `shock` as given there. */
  blow(who: XZ, x: number, z: number, shock: number) { const y = this.s.ground.ground(who.x, who.z, this.s.hero.y + 1.4), dx = x - who.x, dz = z - who.z, L = Math.hypot(dx, dz) || 1, far = L + .5; for (const [h, d] of [[1.15, -.5], [.7, -.25], [.6, -.5 / L]]) { const n = Math.hypot(1, d); if (this.props.strike(who.x, y + h, who.z, dx / L / n, d / n, dz / L / n, far, 8 + shock * 30, who) < far) return true } return false }
  /** A bullet on its way, from `Pistol.onBullet`. true: a loose thing stopped it. */
  shot(from: V3, to: V3, dir: V3) { const L = from.distanceTo(to); return this.props.strike(from.x, from.y, from.z, dir.x, dir.y, dir.z, L, 6, this.s.hero.me) < L - .02 }
}
