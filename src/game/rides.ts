import * as THREE from 'three'
import type { Person } from '../people'
import { SCOOTER, SPECS, Shell, doorOf, scooterGeo, scooterWheel, vmat } from '../vehicles'
import type { Car, Model } from '../vehicles'
import { DINAS, deret } from '../dinas-data'
import { Fleet } from '../engine/fleet'
import type { Parked } from '../engine/fleet'
import { Marks } from './marks'
import { Rng, V3, clamp, lerp, smooth, v3 } from '../util'
import type { Actor, Bus, Now, Place, Ride, Spot, XZ } from './types'
import type { Qte } from './qte'
import type { Back } from './crash'

/**
 * Every parked car and scooter, and how they drive.
 * Host, each frame: `drive(ride, input, dt, bodies)` for whoever is riding, then `update(dt, now)` once for all the rest.
 */
export type DriveInput = { /** forward and back, -1 to 1 */ f: number; /** right is positive */ s: number; /** hand brake, slides the back wheel */ brake: boolean }
export type Solid = XZ & { r: number; /** how high it is, for whoever wants to go over it on foot */ top?: number }
/** Height of a parked scooter over each of its circles: handlebar, saddle, tail. */
const SADDLE = [1.06, .92, .86]
/** Something that moves and that we can bump into. `soft` is a person: slows us down, does not stop us dead. */
export type Bump = Solid & { soft?: boolean; who?: Actor }
/** Camera wishes in metres and degrees: distance behind the vehicle, height of the point to look at, how far that point runs ahead of the vehicle, extra field of view, and a little roll in bends (radians). `yaw`: the way to look, as a heading: with the nose, a little into the bend and into a slide, and back over the shoulder only after reversing for a while. `pull`: how closely it follows that, 1/s. `hill`: the slope ahead, so the road down a hill stays in the picture. */
export type View = { dist: number; height: number; ahead: number; fov: number; roll: number; yaw: number; pull: number; hill: number }

/** A bang against something that does not give way. `into` and `along`: speed into it and along it (m/s) just before; `angle` in degrees, 0 = along it, 90 = straight on. */
export type WallHit = { ride: Ride; x: number; z: number; /** points away from the wall */ nx: number; nz: number; into: number; along: number; angle: number; /** how it moves on after it, m/s */ vx: number; vz: number }

const G = 9.81, TAU = Math.PI * 2, ONE = v3(1, 1, 1), NONE: readonly Bump[] = [], STAND = -.1, LIE = 1.22
const spin = (a: number) => a - TAU * Math.round(a / TAU), ease = (k: number, dt: number) => 1 - Math.exp(-k * dt), toward = (x: number, to: number, d: number) => x + clamp(to - x, -d, d)
/** A value on a spring: w how quick, z how damped (1 = no overshoot). */
class Spring {
  x = 0; v = 0
  to(t: number, w: number, z: number, dt: number) { let n = Math.max(1, Math.ceil(dt / .017)); const h = dt / n; for (; n > 0; n--) { this.v += ((t - this.x) * w * w - 2 * z * w * this.v) * h; this.x += this.v * h } }
  set(x: number) { this.x = x; this.v = 0 }
}
/** One axle on the ground. y follows the road, flies for a moment over a crest and comes down again. */
class Axle {
  y = 0; h = 0; v = 0
  set(h: number) { this.y = this.h = h; this.v = 0 }
  get air() { return this.y - this.h > .09 }
  /** `run`: height change the slope alone explains. Returns the step it met (a kerb) and leaves the landing speed in `down`. */
  down = 0
  roll(h: number, run: number, dt: number) {
    const step = h - this.h - run; this.h = h; this.down = 0
    if (h >= this.y - .004) { this.y = Math.max(lerp(this.y, h, ease(26, dt)), h - .07); this.v = clamp(run / dt, -6, 4) + clamp(step, 0, .2) * 3 }
    else { this.v -= 14 * dt; this.y += this.v * dt; if (this.y <= h) { this.down = Math.max(0, -this.v + run / dt); this.y = h; this.v = clamp(run / dt, -6, 4) } }
    return step
  }
}

/* ------------------------------------------------------------------ *
 *  KINDS: size, weight and power. Everything is per kilogram, so the  *
 *  numbers read as accelerations.                                     *
 * ------------------------------------------------------------------ */
type Kind = {
  zf: number; zr: number; R: number; hw: number; hl: number; kg: number; /** how hard it is to spin round */ I: number
  /** circles that must stay out of walls, in vehicle space */ balls: Solid[]; /** coarser circles for when it stands parked: distance along, radius */ lumps: [number, number][]
  top: number; push: number; power: number; roll: number; air: number; stop: number; hand: number; back: number; /** tightest bend */ tight: number; /** the most the tyres can pull sideways, in g */ grip: number
  /** what a full turn of the bars asks for, m/s2 sideways */ bite: number; /** how closely the way follows the nose, 1/s */ hold: number; /** seconds from key to bend standing still, and what every m/s adds */ wait: number; heavy: number
  /** how far the tail may hang out (radians) before the bars lose their say: rolling, and with the back wheel locked */ loose: number; wide: number; /** how quickly it comes round on the hand brake, rad/s */ swing: number
}
const drag = (top: number, power: number, roll: number) => (power / top - roll) / (top * top)
const BIKE: Kind = {
  zf: SCOOTER.zf, zr: SCOOTER.zr, R: SCOOTER.R, hw: .35, hl: .93, kg: 180, I: .45, balls: [{ x: 0, z: .6, r: .3 }, { x: 0, z: 0, r: .34 }, { x: 0, z: -.62, r: .3 }], lumps: [[.56, .28], [0, .3], [-.56, .28]] /* close enough together that nobody can stand between them */,
  top: 20.9, push: 7, power: 50, roll: .25, air: drag(20.9, 50, .25), stop: 8.4, hand: 4.6, back: .95, tight: 1.5, grip: 1.85,
  bite: 16.6, hold: 24, wait: .1, heavy: .0135, loose: .16, wide: 1.5, swing: 2.7,
}
/** Our own names; nothing here is a real make. Top speed (m/s), pull, power, weight, how hard to start. */
const CARS: Record<string, [string, number, number, number, number, number]> = {
  hatch: ['Kutilang', 30.6, 5.3, 80, 950, .4], mpv: ['Arisan', 30.3, 4.9, 76, 1250, .5], sedan: ['Pejabat', 31.4, 5.4, 88, 1250, .75], angkot: ['Angkot', 26.5, 3.9, 56, 1100, .2], pickup: ['Juragan', 28.5, 4.4, 66, 1200, .3],
}
/** What each is like to steer: bite, grip, hold, wait, swing. The hatchback is eager, the saloon calm, the pickup has a light tail and the angkot is a box on wheels. */
const FEEL: Record<string, [number, number, number, number, number]> = { hatch: [15.2, 1.5, 11, .17, 2.5], mpv: [13.6, 1.4, 10.5, .21, 2.2], sedan: [14.6, 1.5, 11.5, .2, 2.2], angkot: [13, 1.32, 10, .22, 2.2], pickup: [14, 1.3, 9, .19, 2.6] }
for (const k in DINAS) { CARS[k] = DINAS[k].ride; FEEL[k] = DINAS[k].feel }
const kinds = new Map<unknown, Kind>()
function carKind(s: Model['spec']): Kind {
  let k = kinds.get(s); if (k) return k; const name = Object.keys(SPECS).find(n => SPECS[n] === s) ?? 'mpv', F = FEEL[name] ?? FEEL.mpv, [, top, push, power, kg] = CARS[name], hw = s.W / 2, hl = s.L / 2, c = .36, m = hl - hw - .1, wb = s.zf - s.zr
  k = { zf: s.zf, zr: s.zr, R: s.R, hw, hl, kg, I: (s.L * s.L + s.W * s.W) / 12, lumps: deret(hl - hw, hw, 1.65).map((z): [number, number] => [z, hw]), top, push, power, roll: .18, air: drag(top, power, .18), stop: 8.6, hand: 5.4, back: 5.5, tight: wb / .78, grip: F[1], bite: F[0], hold: F[2], wait: F[3], heavy: .0085, loose: .15, wide: 1.6, swing: F[4],
    balls: [...[1, -1].flatMap(x => [1, -1].map(z => ({ x: x * (hw - c), z: z * (hl - c), r: c }))), ...deret(m, hw - .02, 1.55).map(z => ({ x: 0, z, r: hw - .02 }))] }
  kinds.set(s, k); return k
}
/** For whoever plans a way for a vehicle: the tightest bend in metres, and the sideways pull a full turn of the bars asks for in m/s2. */
export const handling = (r: Ride): Readonly<{ tight: number; bite: number }> => (r.car ? carKind(r.car.m.spec) : BIKE)

/* ------------------------------------------------------------------ *
 *  THE SCOOTER YOU SIT ON: body, handlebar, fork and stand move apart *
 * ------------------------------------------------------------------ */
const RAKE = -.432, HEAD = v3(0, .66, .46), TURN = new THREE.Matrix4().compose(HEAD, new THREE.Quaternion().setFromEuler(new THREE.Euler(RAKE, 0, 0)), ONE), UNTURN = TURN.clone().invert()
const HUB = v3(0, SCOOTER.R, SCOOTER.zf).applyMatrix4(UNTURN), FOOT = v3(.13, .24, -.2), DOWN = v3(.07, -.21, .12), UP = new THREE.Quaternion().setFromUnitVectors(DOWN.clone().normalize(), v3(.03, -.03, -1).normalize()), FLAT = new THREE.Quaternion()
type Parts = { frame: THREE.BufferGeometry; bars: THREE.BufferGeometry | null; fork: THREE.BufferGeometry | null }
type Kit = { frame: THREE.Group; bars: THREE.Object3D; fork: THREE.Object3D; front: THREE.Object3D; rear: THREE.Object3D; stand: THREE.Object3D }
function pick(g: THREE.BufferGeometry, tris: number[], M?: THREE.Matrix4) {
  if (!tris.length) return null; const id = new Map<number, number>(), src: number[] = [], ix = tris.map(v => { let n = id.get(v); if (n === undefined) { id.set(v, (n = src.length)); src.push(v) } return n }), o = new THREE.BufferGeometry()
  for (const k of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[k] as THREE.BufferAttribute; if (!a) continue; const s = a.itemSize, d = new Float32Array(src.length * s); src.forEach((v, q) => { for (let e = 0; e < s; e++) d[q * s + e] = a.array[v * s + e] }); o.setAttribute(k, new THREE.BufferAttribute(d, s)) }
  o.setIndex(ix); if (M) o.applyMatrix4(M); return o
}
const cuts = new WeakMap<THREE.BufferGeometry, Parts>()
/** Every piece of the scooter is a closed solid of its own, so bars, fork and folded stand can be told apart by where they are. */
function takeApart(g: THREE.BufferGeometry): Parts {
  const old = cuts.get(g); if (old) return old; const P = g.attributes.position, I = g.index!, up = Array.from({ length: P.count }, (_, i) => i), top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, at = new Map<string, number>()
  for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`, o = at.get(k); if (o === undefined) at.set(k, i); else up[top(i)] = top(o) }
  for (let t = 0; t < I.count; t += 3) { const a = top(I.getX(t)); up[top(I.getX(t + 1))] = a; up[top(I.getX(t + 2))] = a }
  const box = new Map<number, THREE.Box3>(), p = v3(), c = v3(); for (let i = 0; i < P.count; i++) { const r = top(i); let b = box.get(r); if (!b) box.set(r, (b = new THREE.Box3())); b.expandByPoint(p.fromBufferAttribute(P, i)) }
  const kind = new Map<number, number>(); for (const [r, b] of box) { b.getCenter(c); kind.set(r, b.min.y > .86 && c.z > .1 ? 1 : c.z > .5 && b.max.y < .72 ? 2 : b.max.y < .28 && b.min.y > .15 && c.z < -.1 && c.z > -.5 && c.x > .05 ? 3 : 0) }
  const t: number[][] = [[], [], [], []]; for (let i = 0; i < I.count; i++) t[kind.get(top(I.getX(i)))!].push(I.getX(i))
  const o = { frame: pick(g, t[0])!, bars: pick(g, t[1], UNTURN), fork: pick(g, t[2], UNTURN) }; cuts.set(g, o); return o
}
const bodies = new Map<string, THREE.BufferGeometry>(), bodyOf = (c: string, sport: boolean) => { const k = c + sport; let g = bodies.get(k); if (!g) { const [a, b] = plain(sport), p = takeApart(a), q = takeApart(b); g = tint(a, b, c); bodies.set(k, g); cuts.set(g, { frame: tint(p.frame, q.frame, c), bars: p.bars && tint(p.bars, q.bars!, c), fork: p.fork && tint(p.fork, q.fork!, c) }) } return g }
/** The body in black and in white: every other paint lies exactly between the two, and mixing it takes a tenth of the time that building it takes. */
const plains = new Map<boolean, [THREE.BufferGeometry, THREE.BufferGeometry]>(), plain = (sport: boolean) => { let p = plains.get(sport); if (!p) { plains.set(sport, (p = [scooterGeo('#000000', sport, false), scooterGeo('#ffffff', sport, false)])); p.forEach(takeApart) } return p }
function tint(a: THREE.BufferGeometry, b: THREE.BufferGeometry, c: string) { const g = new THREE.BufferGeometry(), A = a.attributes.color, B = b.attributes.color, s = A.itemSize, P = A.array, Q = B.array, d = new Float32Array(P.length), k = new THREE.Color(c).toArray(); for (let i = 0; i < d.length; i++) d[i] = i % s > 2 ? P[i] : P[i] + (Q[i] - P[i]) * k[i % s]; for (const n of Object.keys(a.attributes)) g.setAttribute(n, n === 'color' ? new THREE.BufferAttribute(d, s) : a.attributes[n]); g.setIndex(a.index); return g }
let wheelGeo: THREE.BufferGeometry | null = null, standGeo: THREE.BufferGeometry | null = null
const solidMesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o }
function assemble(g: THREE.Object3D, body: THREE.BufferGeometry, mat: THREE.Material, wheels: THREE.Object3D[] = []): Kit {
  const p = takeApart(body), frame = new THREE.Group(), hub = (o: THREE.Object3D, geo: THREE.BufferGeometry | null) => { const a = new THREE.Group(), t = new THREE.Group(); a.position.copy(HEAD); a.rotation.x = RAKE; a.add(t); o.add(a); if (geo) t.add(solidMesh(geo, mat)); return t }
  wheelGeo ??= scooterWheel(); if (!standGeo) { const s = new Shell(); s.part(40); s.tube(v3(), DOWN, .013, .012, 'trim', new THREE.Color('#26282a'), 5); s.part(30); s.block(DOWN.clone(), v3(1, 0, 0), v3(0, 1, 0), .05, .012, .05, 'trim', new THREE.Color('#26282a')); standGeo = s.build(1, 1, 1).trim!.geo() }
  if (p.frame) frame.add(solidMesh(p.frame, mat)); g.add(frame); const bars = hub(frame, p.bars), fork = hub(g, p.fork), front = wheels[0] ?? solidMesh(wheelGeo, vmat.trim), rear = wheels[1] ?? solidMesh(wheelGeo, vmat.trim), stand = solidMesh(standGeo, mat)
  fork.add(front); front.position.copy(HUB); g.add(rear); rear.position.set(0, SCOOTER.R, SCOOTER.zr); stand.position.copy(FOOT); frame.add(stand); return { frame, bars, fork, front, rear, stand }
}

/* ------------------------------------------------------------------ *
 *  RIDER: hands follow the bars, feet come down when it stops         *
 * ------------------------------------------------------------------ */
const enum B { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR }
const P1 = v3(), P2 = v3(), P3 = v3(), AX = v3(), AY = v3(), AZ = v3(), FW = v3(), RT = v3(), POLE = v3(), DIR = v3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QT = new THREE.Quaternion(), QF = new THREE.Quaternion(), MB = new THREE.Matrix4(), EU = new THREE.Euler(), T3 = v3(), F3 = v3()
const grip = (s: number) => v3(s * SCOOTER.grip[0], SCOOTER.grip[1] + .035, SCOOTER.grip[2] - .075).applyMatrix4(UNTURN)
const LEGS = [[B.HpL, 1], [B.HpR, -1]] as const, ARMS = [[B.ShL, 1, grip(1)], [B.ShR, -1, grip(-1)]] as const
/** Limbs hang along their own -y. Turns one to point along d with its front towards f, all in world space; w mixes with the pose it already has. */
function aim(b: THREE.Object3D, d: V3, f: V3, w: number) { AY.copy(d).negate().normalize(); AX.crossVectors(AY, f).normalize(); AZ.crossVectors(AX, AY); Q1.setFromRotationMatrix(MB.makeBasis(AX, AY, AZ)); b.parent!.getWorldQuaternion(Q2).invert().multiply(Q1); b.quaternion.slerp(Q2, w) }
/** Shoulder, elbow, wrist (or hip, knee, ankle): bends the middle one towards `pole` so the last one lands on T. */
function reach(a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D, T: V3, pole: V3, front: V3, k: number, w: number) {
  a.getWorldPosition(P1); const la = b.position.length() * k, lb = c.position.length() * k; DIR.subVectors(T, P1); const d = clamp(DIR.length(), .05, (la + lb) * .995), t = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - t * t)); DIR.normalize(); pole.addScaledVector(DIR, -pole.dot(DIR)).normalize()
  P2.copy(P1).addScaledVector(DIR, t).addScaledVector(pole, h); P3.copy(P1).addScaledVector(DIR, d).sub(P2); aim(a, P2.sub(P1), front, w); aim(b, P3, front, w)
}

type Mind = {
  r: Ride; k: Kind; vx: number; vz: number; om: number; /** the part of om that is our own steering; the rest came from outside, a knock */ own: number; /** seconds of reversing */ aft: number; turn: number; thr: number; hill: number; st: number; lock: number; side: number; rev: number; wob: number; clock: number; f: Axle; b: Axle; lean: Spring; dip: Spring; roll: Spring; heave: Spring; tilt: number
  /** last place where it touched nothing */ sx: number; sz: number; sa: number; /** the drawn vehicle catches up with a corrected place */ ox: number; oz: number; oa: number
  /** no headway: seconds going forward, seconds going back */ no: [number, number]; px: number; pz: number; /** seconds of bumping around in one small pocket */ trap: number; bang: [number, number]; qx: number; qz: number
  /** being driven, or just let go of */ awake: boolean; settle: number; /** knocked and still sliding or falling */ loose: boolean; tip: number; fell: boolean; fixed: boolean
  /** started once, so no mini game any more */ open: boolean; moved: boolean; lumps: Solid[]; walls: Solid[]; mat: THREE.Matrix4; /** its place in the picture while it stands parked */ slot: Parked | null; kit: Kit | null; paint: string; sport: boolean; body: THREE.Object3D[]; /** strapped to a scooter: a box, baskets, a sign */ dress: THREE.Object3D | null
  /** turning that a knock gave it, on top of what the driver steers; how much the tyres slide after one (0..1); its speed at the end of the last frame; seconds since it touched a wall, and since the last bang */ kw: number; slick: number; ux: number; uz: number; wallT: number; bangT: number; /** seconds that the engine still coughs after a hard knock: off the pedal it stops by itself, and does not roll into whoever it has just hit once more */ daze: number
  on: number; onLen: number; from: THREE.Quaternion[]; fp: V3; fq: THREE.Quaternion; foot: number; foot2: number; walk: number; acc: number; stand: number
}
/** Weight without a rider. */
const heft = (m: Mind) => m.r.car ? m.k.kg : 110
const LINES = ['Aspalnya menang.', 'Jatuh. Gengsi ikut lecet.', 'Motornya rebahan duluan.', 'Untung nggak ada yang ngerekam. Kayaknya.']
const ONES = ['#8f2620', '#232528', '#34557f', '#e4e2da', '#6f7a78', '#1b1c1f', '#e4e2da', '#a5641f', '#232528', '#3f6b58', '#8f2620', '#b9a24a']
/** Straight into a wall faster than this (m/s) and the rider comes off. */
export const SPILL = 9
const WALL = {} as WallHit, PT: XZ = { x: 0, z: 0 }, HIT = { x: 0, z: 0, d: 0 }
let ids = 1
/** Scooters that were taken apart once and went back to the traffic. */
const kits = new WeakMap<THREE.Object3D, { kit: Kit; paint: string; sport: boolean; dress: THREE.Object3D | null }>()

export class Rides {
  all: Ride[] = []; /** what the player sits on or in */ riding: Ride | null = null; rain = 0
  /** For sounds and shakes, this frame only, 0 to 1. */ fx = { hit: 0, bump: 0, skid: 0, throttle: 0, scrape: 0 }
  /** What the camera should do for the vehicle the player is on. */ view: View = { dist: 4.6, height: 1.35, ahead: 0, fov: 0, roll: 0, yaw: 0, pull: 3, hill: 0 }
  /** The player came off after a hard knock: put the person at `at`. Without this nobody falls, the scooter only wobbles. */ onSpill: ((at: Spot, hard: number) => void) | null = null
  /** Everybody who drives passes through here: crash.ts slows them near children and has to know what they want. */ guide: ((r: Ride, i: DriveInput) => DriveInput) | null = null
  /** The exact height of the ground, also far from the player: whatever comes to rest stays there and is not put right later. */ exact: ((x: number, z: number) => number) | null = null
  /** Called first when a vehicle is put elsewhere or leaves the game. */ gone: ((r: Ride) => void) | null = null
  /** Every bang against a wall, once: for noise, dents and shakes. true = the rider came off and somebody else has the vehicle now. */ onWall: ((w: WallHit) => boolean) | null = null
  /** Sliding along a wall: where, and how fast. */ onRub: ((r: Ride, x: number, z: number, v: number) => void) | null = null
  /** Vehicles touching vehicles is somebody else's work (crash.ts): here they no longer feel each other. */ apartFrom = false
  /** Asked after every move, with where it was: true = take it back, a child is too close. */ spare: ((r: Ride, x: number, z: number, a: number) => boolean) | null = null
  private list: Mind[] = []; private of = new Map<Ride, Mind>(); private near: Mind[] = []; private bare: Mind[] = []; private slack: Mind[] = []; private out: Solid[] = []; private knock = 0; private knockQ = 90; private knockN: XZ = { x: 0, z: 0 }; private touched = false; /** the rider came off in this very step */ private off0 = false; private quiet = 0
  /** black stripes behind the player's tyres */ private marks: Marks; /** draws everything that stands parked, and all cars */ private fleet: Fleet; private shadeT = 0
  private off: { p: Person; t: number; q: THREE.Quaternion[]; from: V3; to: V3; last: V3 } | null = null
  /** `solids`: the town's own list of round obstacles, if it has one. Parked scooters are entered there, and struck out the moment they move. */
  constructor(private scene: THREE.Object3D, private place: Place, private bus: Bus, private solids: (XZ & { r: number; top?: number | 'gambar' })[] | null = null) { this.fleet = Fleet.of(scene); this.marks = new Marks(scene); plain(false); plain(true) }

  /* ---------------- what there is ---------------- */
  private mind(r: Ride, k: Kind): Mind {
    const m: Mind = { r, k, vx: 0, vz: 0, om: 0, own: 0, aft: 0, turn: 0, thr: 0, hill: 0, st: 0, lock: 0, side: 1, rev: 0, wob: 0, clock: 0, f: new Axle(), b: new Axle(), lean: new Spring(), dip: new Spring(), roll: new Spring(), heave: new Spring(), tilt: 0, sx: r.x, sz: r.z, sa: r.heading, ox: 0, oz: 0, oa: 0, no: [0, 0], px: r.x, pz: r.z, trap: 0, bang: [0, 0], qx: r.x, qz: r.z, awake: false, settle: 0, loose: false, tip: 0, fell: false, fixed: false, open: r.owner === 'player', moved: false, lumps: k.lumps.map(l => ({ x: 0, z: 0, r: l[1] })), walls: [], mat: new THREE.Matrix4(), slot: null, kit: null, paint: '#8f2620', sport: false, body: [], dress: null, kw: 0, slick: 0, ux: 0, uz: 0, wallT: 9, bangT: 9, daze: 0, on: 1, onLen: .5, from: [], fp: v3(), fq: new THREE.Quaternion(), foot: 1, foot2: 0, walk: 0, acc: 0, stand: 1 }
    this.all.push(r); this.list.push(m); this.of.set(r, m); return m
  }
  /** A car that stands somewhere. Its place is read from `car.g` and `car.heading`. */
  addCar(car: Car, o: { name?: string; owner?: Ride['owner']; hard?: number } = {}): Ride {
    const key = Object.keys(SPECS).find(n => SPECS[n] === car.m.spec) ?? 'mpv', c = CARS[key], owner = o.owner ?? 'someone', r: Ride = { id: ids++, kind: 'car', name: o.name ?? c[0], g: car.g, car, x: car.g.position.x, z: car.g.position.z, heading: car.heading, speed: 0, lean: 0, owner, hard: o.hard ?? (owner === 'player' ? 0 : c[5]), on: false, driver: null }
    if (DINAS[key]) r.dinas = key; this.carMind(r); if (!((car.g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).map || car.m.skin) this.fleet.addCar(car); return r // with something painted on it, it keeps drawing itself, unless the paint belongs to the model
  }
  private carMind(r: Ride) { const c = r.car!, m = this.mind(r, carKind(c.m.spec)); m.body = c.g.children.filter(o => (o as THREE.Mesh).isMesh); m.open = r.owner === 'player'; this.rest(m); return m }
  /** All of them stand on their side stand and are drawn in a handful of calls. Each one can be taken. */
  parkScooters(spots: Spot[], seed: number, look?: { sport: boolean; paint: string }) {
    const q = new Rng(seed); for (const s of spots) {
      const sport = look?.sport ?? q.chance(.42), paint = look?.paint ?? q.pick(ONES), g = new THREE.Group(), r: Ride = { id: ids++, kind: 'scooter', name: sport ? 'Belalang 125' : 'Capung 110', g, x: s.x, z: s.z, heading: s.a, speed: 0, lean: STAND, owner: 'someone', hard: clamp((sport ? .4 : .15) + q.range(0, .35)), on: false, driver: null }
      const m = this.mind(r, BIKE); m.paint = paint; m.sport = sport; m.lean.set(STAND); this.rest(m)
    }
  }
  /** One scooter of a certain kind, see dinas-motor.ts. `dress` is what is strapped to it: it goes wherever the scooter goes, and falls over with it. */
  addScooter(s: Spot, o: { name: string; paint: string; sport?: boolean; hard?: number; dress?: THREE.Object3D; dinas?: string }): Ride {
    const r: Ride = { id: ids++, kind: 'scooter', name: o.name, g: new THREE.Group(), x: s.x, z: s.z, heading: s.a, speed: 0, lean: STAND, owner: 'someone', hard: o.hard ?? .3, on: false, driver: null, dinas: o.dinas }, m = this.mind(r, BIKE); m.paint = o.paint; m.sport = !!o.sport; m.dress = o.dress ?? null; m.lean.set(STAND); this.rest(m); return r
  }
  /** Takes over a vehicle that somebody else was driving, engine running. Give it once `Drivers.detach` has let go. */
  adopt(r: Ride): Ride {
    if (this.of.has(r)) return r; if (r.car) { const m = this.carMind(r); m.open = m.moved = true; this.launch(m); return r } this.fleet.drop(r.g); const had = kits.get(r.g); if (had) { const m = this.mind(r, BIKE); m.kit = had.kit; m.paint = had.paint; m.sport = had.sport; m.dress = had.dress; if (r.driver) m.kit.frame.add(r.driver.g); m.lean.set(r.lean); m.open = m.moved = true; m.stand = 0; this.launch(m); return r }
    const m = this.mind(r, BIKE), body = r.g.children.find(o => { const g = (o as THREE.Mesh).geometry; if (!g) return false; g.computeBoundingBox(); return g.boundingBox!.max.z - g.boundingBox!.min.z > 1.2 }) as THREE.Mesh | undefined, at = (z: number) => r.g.children.find(o => o !== body && !(o as THREE.Mesh).isMesh && Math.abs(o.position.y - SCOOTER.R) < .02 && Math.abs(o.position.z - z) < .02), w = [at(SCOOTER.zf), at(SCOOTER.zr)]
    if (body) { // read the paint back from the body, so it can stand among the others later
      const c = body.geometry.attributes.color as THREE.BufferAttribute; m.paint = `#${new THREE.Color().fromBufferAttribute(c, 0).getHexString()}`; const red = new THREE.Color('#b5402f'); for (let i = 0; i < c.count && !m.sport; i++) m.sport = Math.abs(c.getX(i) - red.r) + Math.abs(c.getY(i) - red.g) + Math.abs(c.getZ(i) - red.b) < .01
      body.removeFromParent(); for (const o of w) o?.removeFromParent(); m.kit = assemble(r.g, body.geometry, body.material as THREE.Material, w[0] && w[1] ? (w as THREE.Object3D[]) : []); if (r.driver) m.kit.frame.add(r.driver.g)
    }
    m.lean.set(r.lean); m.open = m.moved = true; m.stand = 0; this.launch(m); return r
  }
  /** The other way round from `adopt`: whoever steered it before draws it again from now on. It stays in the picture, just as it stands. The two wheels of a scooter come back. */
  release(r: Ride): THREE.Object3D[] {
    const m = this.of.get(r); if (!m) return []; this.gone?.(r); if (!m.awake) this.wake(m); this.unwall(m); for (const a of [this.list, this.near, this.bare, this.slack]) { const i = a.indexOf(m); if (i >= 0) a.splice(i, 1) } this.lent.delete(m); this.all.splice(this.all.indexOf(r), 1); this.of.delete(r); if (m.slot) this.fleet.unpark(m.slot); if (this.riding === r) this.riding = null
    for (const o of m.body) { o.rotation.set(0, 0, 0); o.position.y = 0 } if (r.car) for (const w of r.car.wheels) w.parent!.position.y = m.k.R; const t = m.kit; if (!t) return []; t.frame.rotation.x = t.frame.position.y = t.bars.rotation.y = t.fork.rotation.y = 0; t.stand.quaternion.copy(FLAT); kits.set(r.g, { kit: t, paint: m.paint, sport: m.sport, dress: m.dress }); return [t.front, t.rear]
  }
  private launch(m: Mind) { const r = m.r; this.wake(m); m.vx = m.ux = Math.sin(r.heading) * r.speed; m.vz = m.uz = Math.cos(r.heading) * r.speed; m.settle = 1 }
  /** Takes a vehicle out of the game, for example when it drives off and leaves the map. */
  forget(r: Ride) { const m = this.of.get(r); if (!m) return; this.gone?.(r); this.unwall(m); for (const a of [this.list, this.near, this.bare, this.slack]) { const i = a.indexOf(m); if (i >= 0) a.splice(i, 1) } this.all.splice(this.all.indexOf(r), 1); this.of.delete(r); r.g.removeFromParent(); m.dress?.removeFromParent(); if (m.slot) this.fleet.unpark(m.slot); this.fleet.drop(r.g); if (this.riding === r) this.riding = null }

  /** Sets a vehicle down somewhere else, standing still. */
  put(r: Ride, at: Spot) {
    const m = this.of.get(r); if (!m) return; this.gone?.(r); const i = this.slack.indexOf(m); if (i >= 0) this.slack.splice(i, 1); this.unwall(m); r.x = at.x; r.z = at.z; r.heading = at.a; m.moved = true; m.fell = false; m.tip = m.settle = m.acc = m.st = m.hill = m.turn = m.thr = m.clock = 0; m.side = 1; m.dip.set(0); m.roll.set(0); m.heave.set(0)
    if (!r.car) { m.lean.set(r.driver ? 0 : STAND); r.lean = m.lean.x; m.stand = r.driver ? 0 : 1 } if (r.driver) this.wake(m); else this.rest(m)
  }

  /** Closest vehicle whose body is within `r` metres. Not the one you are on. `face`: the way you look, which decides between two that stand side by side. */
  nearest(x: number, z: number, r: number, face?: number): Ride | null {
    let best: Ride | null = null, top = 1e9; for (const m of this.list) { const q = m.r, dx = x - q.x, dz = z - q.z; if (q === this.riding || Math.abs(dx) > r + 3 || Math.abs(dz) > r + 3) continue; const s = Math.sin(q.heading), c = Math.cos(q.heading), f = dx * s + dz * c, l = dx * c - dz * s, d = Math.hypot(Math.max(0, Math.abs(l) - m.k.hw), Math.max(0, Math.abs(f) - m.k.hl)); if (d >= r) continue; const w = d + (face === undefined ? 0 : Math.abs(spin(Math.atan2(q.x - x, q.z - z) - face)) * .6); if (w < top) { top = w; best = q } } return best
  }
  /** Things standing where nobody planned them, for drivers. Same objects every time: read, do not keep. */
  obstacles(): Solid[] { const o = this.out; o.length = 0; for (const m of this.list) if (m.moved && m.r !== this.riding) for (const c of m.lumps) o.push(c); return o }
  /** Adds the circles of every vehicle close to a point to `into`: what a person on foot bumps into. */
  bodies(x: number, z: number, r: number, into: Solid[]) { for (const m of this.list) if (m.r !== this.riding && Math.abs(m.r.x - x) < r + 2.5 && Math.abs(m.r.z - z) < r + 2.5) for (const c of m.lumps) into.push(c); return into }
  /** Pushes somebody on foot out of every vehicle that is not in the town's own list of obstacles: cars, and scooters that were moved. Yours only while it stands. */
  block = (p: XZ, r: number) => {
    let hit = false; for (const m of this.list) { const q = m.r, dx = p.x - q.x, dz = p.z - q.z; if (dx > 3.4 || dx < -3.4 || dz > 3.4 || dz < -3.4 || (q === this.riding && Math.abs(q.speed) > 1) || (m.walls.length && m.walls[0].r > 0)) continue
      for (const c of m.lumps) if (this.apart(p.x, p.z, r, c)) { p.x += HIT.x * HIT.d; p.z += HIT.z * HIT.d; hit = true } } return hit
  }
  /** Still needs the mini game? */
  locked(r: Ride) { return r.owner !== 'player' && !this.of.get(r)?.open }
  /** Line for the hint at the bottom of the screen. */
  prompt(r: Ride) { return this.locked(r) ? `E "pinjam" ${r.name}` : `E naik ${r.name}` }
  /** The whole taking step: mini game when needed, then the crime or the alarm is reported. True when you may get on. */
  /** Set by smash.ts: a door or a front window is gone, so there is no lock left to pick. Taking it is still stealing. */ ajar: ((r: Ride) => boolean) | null = null
  async unlock(r: Ride, game: Pick<Qte, 'start'>) {
    if (!this.locked(r)) return true; if (this.ajar?.(r)) { this.stolen(r); return true } const end = await game.start({ hard: r.hard, label: r.name }); if (end === 'ok') { this.stolen(r); return true }
    if (end === 'fail') this.bus.emit({ t: 'crime', what: 'alarm', x: r.x, z: r.z, ride: r }); return false
  }
  private stolen(r: Ride) { const m = this.of.get(r); if (!m || !this.locked(r)) return; m.open = true; this.bus.emit({ t: 'crime', what: 'steal', x: r.x, z: r.z, ride: r }) }

  /* ---------------- standing still ---------------- */
  /** Did a wheel get onto something in this step that is too high to climb? Creeping or turning on the spot it would end up on top. */
  private climbs(m: Mind, x: number, z: number, a: number) { const r = m.r, k = m.k, h = this.place.h, w = r.car ? k.hw - .14 : 0, s = Math.sin(r.heading), c = Math.cos(r.heading), S = Math.sin(a), C = Math.cos(a), most = .36 + .5 * Math.hypot(r.x - x, r.z - z); for (const f of [k.zf, k.zr]) for (let e = w ? -1 : 0; e <= 1; e += 2) if (h(r.x + s * f + c * w * e, r.z + c * f - s * w * e) - h(x + S * f + C * w * e, z + C * f - S * w * e) > most) return true; return false }
  private hs(m: Mind, h = this.place.h) { const r = m.r, s = Math.sin(r.heading), c = Math.cos(r.heading), k = m.k; if (r.kind === 'scooter') { m.f.set(h(r.x + s * k.zf, r.z + c * k.zf)); m.b.set(h(r.x + s * k.zr, r.z + c * k.zr)); return } const w = k.hw - .14, a = h(r.x + s * k.zf + c * w, r.z + c * k.zf - s * w), b = h(r.x + s * k.zf - c * w, r.z + c * k.zf + s * w), d = h(r.x + s * k.zr + c * w, r.z + c * k.zr - s * w), e = h(r.x + s * k.zr - c * w, r.z + c * k.zr + s * w); m.f.set((a + b) / 2); m.b.set((d + e) / 2); m.tilt = Math.atan2((a + d - b - e) / 2, w * 2) }
  private circles(m: Mind) { const r = m.r, s = Math.sin(r.heading), c = Math.cos(r.heading), o = r.car ? 0 : -.35 * Math.sin(r.lean); for (let i = 0; i < m.lumps.length; i++) { const f = m.k.lumps[i][0]; m.lumps[i].x = r.x + s * f + c * o; m.lumps[i].z = r.z + c * f - s * o } }
  /** Comes to rest where it is: exact height, circles for others, and back into the pile. */
  private rest(m: Mind) {
    const r = m.r; r.speed = m.vx = m.vz = m.om = m.ox = m.oz = m.oa = m.wob = m.dip.x = m.roll.x = m.heave.x = 0; m.awake = m.loose = false; if (r.kind === 'scooter') r.lean = m.lean.x; this.hs(m, this.exact ?? this.place.h); this.circles(m); if (r.kind === 'scooter') m.lumps.forEach((l, i) => (l.top = (this.exact ?? this.place.h)(l.x, l.z) + (m.tip ? .6 : SADDLE[i]))); this.show(m, 0); r.g.updateMatrix(); m.mat.copy(r.g.matrix)
    if (r.kind === 'scooter') { r.g.removeFromParent(); this.wall(m); this.stow(m) }
  }
  /** Back among the ones that are drawn together. */
  private stow(m: Mind) { const r = m.r, p = r.g.position, s = (m.slot ??= this.fleet.park(p.x, p.y, p.z, r.heading, m.paint, m.sport)); s.x = p.x; s.y = p.y; s.z = p.z; s.a = r.heading; s.m = m.mat; s.on = true; this.fleet.changed(); if (m.dress) { m.mat.decompose(m.dress.position, m.dress.quaternion, m.dress.scale); this.scene.add(m.dress) } }
  private wall(m: Mind) { if (!this.solids || m.r.kind === 'car') return; if (m.walls.length && Math.hypot(m.walls[0].x - m.lumps[0].x, m.walls[0].z - m.lumps[0].z) < .01) { m.walls.forEach((w, i) => (w.r = m.lumps[i].r)); return } const k = `${Math.round(m.lumps[0].x * 50)}_${Math.round(m.lumps[0].z * 50)}_${Math.round(m.lumps[2].x * 50)}`, old = this.stood.get(k); if (old && old[0].r < 0) { old.forEach((w, i) => { w.r = m.lumps[i].r; w.top = m.lumps[i].top }); m.walls = old; return } m.walls = m.lumps.map(l => ({ ...l })); this.stood.set(k, m.walls); this.solids.push(...m.walls) }
  /** Obstacles of places where a scooter has stood before: used again, so the town's list does not grow for ever. */ private stood = new Map<string, Solid[]>()
  private unwall(m: Mind) { for (const w of m.walls) w.r = -99 }
  /** From the pile to a vehicle of its own. */
  private wake(m: Mind) {
    const r = m.r; this.unwall(m); if (m.slot?.on) { m.slot.on = false; this.fleet.changed() } if (r.kind === 'scooter' && !m.kit) m.kit = assemble(r.g, bodyOf(m.paint, m.sport), vmat.bike); if (m.dress) { m.kit!.frame.add(m.dress); m.dress.position.set(0, 0, 0); m.dress.quaternion.identity() } r.g.visible = true; if (!r.g.parent) this.scene.add(r.g); m.awake = true; m.settle = 0; m.loose = false; const i = this.slack.indexOf(m); if (i >= 0) this.slack.splice(i, 1)
    this.around(m); this.hs(m); m.vx = m.vz = m.om = m.own = m.turn = m.thr = m.wob = m.lock = m.rev = m.kw = m.slick = m.ux = m.uz = 0; m.wallT = m.bangT = 9; m.no[0] = m.no[1] = m.trap = m.bang[0] = m.bang[1] = 0; m.px = m.qx = r.x; m.pz = m.qz = r.z; if (!this.clear(m)) this.free(m); m.sx = r.x; m.sz = r.z; m.sa = r.heading
  }

  /* ---------------- getting on and off ---------------- */
  /** Seats somebody. On a scooter the person's group moves onto it and it stands up from its stand by itself. In a car the person is only hidden: showing who sits inside is the work of cabin.ts. */
  mount(r: Ride, p: Person, player = true) {
    const m = this.of.get(r); if (!m || this.lent.has(m) || (r.driver && r.driver !== p) || (player && this.riding && this.riding !== r)) return false; if (this.off?.p === p) this.off = null; this.stolen(r); this.wake(m); m.moved = true; m.tip = 0; m.fell = false; r.driver = p; r.on = true; m.foot = 1; m.foot2 = 0; if (player) this.riding = r
    if (!m.kit) { m.on = 1; if (p.g.parent === this.scene) p.g.visible = false; if (player) this.lookAt(m, 1); return true }
    m.on = 0; m.from = p.bones.map(b => b.quaternion.clone()); const home = m.kit.frame; r.g.updateMatrixWorld(true); p.g.updateWorldMatrix(true, false); home.worldToLocal(p.g.getWorldPosition(m.fp)); p.g.getWorldQuaternion(m.fq).premultiply(home.getWorldQuaternion(Q1).invert()); m.onLen = .42 + Math.min(.3, m.fp.length() * .12); home.add(p.g); p.sit = 1; p.g.visible = true; p.g.quaternion.copy(m.fq); p.g.position.copy(m.fp)
    if (player) this.lookAt(m, 1); return true
  }
  /** Room for a person right there? */
  private open(x: number, z: number, y: number, not: Mind) { PT.x = x; PT.z = z; if (this.place.collide(PT, .3) && Math.hypot(PT.x - x, PT.z - z) > .06) return false; if (Math.abs(this.place.h(x, z) - y) > .6) return false; for (const m of this.list) if (m !== not && Math.abs(m.r.x - x) < 3 && Math.abs(m.r.z - z) < 3) for (const c of m.lumps) if (Math.hypot(c.x - x, c.z - z) < c.r + .28) return false; return true }
  private beside(m: Mind): Spot {
    const r = m.r, s = Math.sin(r.heading), c = Math.cos(r.heading), o = m.k.hw + (r.car ? .52 : .3), y = m.b.y, a = r.car ? -1 : 1, z0 = r.car ? doorOf(r.car) : -.1 // kerb side first on a scooter, driver's door (right) in a car
    for (const [l, f] of [[a * o, z0], [-a * o, z0], [a * o, z0 - .8], [-a * o, z0 - .8], [0, -m.k.hl - .5], [0, m.k.hl + .5], [a * (o + .7), z0], [-a * (o + .7), z0]]) { const x = r.x + c * l + s * f, z = r.z - s * l + c * f; if (this.open(x, z, y, m)) return { x, z, a: r.heading } }
    PT.x = r.x + c * a * o; PT.z = r.z - s * a * o; this.place.collide(PT, .3); return { x: PT.x, z: PT.z, a: r.heading }
  }
  /** Gets the rider off and returns where to stand, or null while still rolling. `force` works at any speed. For cars the host may use its own door animation with this place. */
  dismount(r = this.riding, force = false): Spot | null {
    const m = r && this.of.get(r); if (!r || !m || !r.driver || (!force && (Math.abs(r.speed) > (r.car ? 3 : 2.2) || m.on < 1))) return null
    const at = this.beside(m); this.let(m, at); if (!force) { m.vx *= .2; m.vz *= .2 } return at
  }
  private let(m: Mind, at: Spot) {
    const r = m.r, p = r.driver!; r.driver = null; r.on = false; m.settle = 1; if (this.riding === r) this.riding = null; if (r.car) { if (p.g.parent === this.scene) p.g.visible = true; return }
    this.off = { p, t: 0, q: p.bones.map(b => b.quaternion.clone()), from: p.g.getWorldPosition(v3()), to: v3(at.x, this.place.h(at.x, at.z), at.z), last: v3(NaN, 0, 0) }
    this.scene.add(p.g); p.sit = 0; p.g.position.copy(this.off.to); p.g.rotation.set(0, at.a, 0); p.heading = at.a; p.speed = 0; p.reset()
  }

  /* ---------------- lent to crash.ts ---------------- */
  private lent = new Set<Mind>()
  /** Somebody else moves it for a while: it becomes a full model, and nothing here touches it until `regain`. */
  lend(r: Ride) { const m = this.of.get(r); if (!m || this.lent.has(m)) return; const { x, z, heading } = r; if (!m.awake) this.wake(m); r.x = x; r.z = z; r.heading = heading; m.settle = m.tip = m.ox = m.oz = m.oa = 0; m.fell = m.loose = false; m.moved = true; this.lent.add(m) }
  /** Back again, moving or at rest exactly as it is now. */
  regain(r: Ride, s: Back) {
    const m = this.of.get(r); if (!m || !this.lent.delete(m)) return; r.x = m.sx = m.px = m.qx = s.x; r.z = m.sz = m.pz = m.qz = s.z; r.heading = m.sa = s.heading; r.speed = s.speed; m.lean.set(s.lean); r.lean = s.lean; m.acc = m.lock = m.trap = 0; m.dip.set(0); m.roll.set(0); m.heave.set(0); this.hs(m); m.tip = s.lying ? Math.sign(s.lean) * LIE : 0; m.fell = s.lying; m.stand = r.driver || s.lying ? 0 : 1
    if (s.still && !r.driver) { this.rest(m); return } m.vx = m.ux = s.vx; m.vz = m.uz = s.vz; m.om = s.om; m.own = m.kw = m.slick = 0; m.wob = Math.max(m.wob, s.wob); m.settle = r.driver ? 0 : 1; if (r.car && (s.hit ?? 0) > 3.5) m.daze = 1.6
  }
  /** The rider is gone, thrown off: no gliding to the ground, the fall takes over the person as they are. */
  unseat(r: Ride) { const m = this.of.get(r); r.driver = null; r.on = false; if (m) m.on = 1; if (this.riding === r) this.riding = null }
  /** Speed lost by hitting loose things: m/s along x and z, rad/s of turning. */
  jolt(r: Ride, dx: number, dz: number, turn = 0) { const m = this.of.get(r); if (!m || !(m.awake || m.loose)) return; m.vx += dx; m.vz += dz; m.om += turn }
  /** Pushed out of several things at once it would jump over metres in one frame: at most 3 m/s on top of its own speed. */
  private tame(m: Mind, x: number, z: number, a: number, v: number, dt: number) { const r = m.r, dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz), most = (Math.max(v, Math.hypot(m.vx, m.vz)) + 3) * dt + .01, da = r.heading - a, turn = (Math.abs(m.om) + Math.abs(m.kw) + 2) * dt + .01; if (d > most) { r.x = x + (dx * most) / d; r.z = z + (dz * most) / d } if (Math.abs(da) > turn) r.heading = a + Math.sign(da) * turn }
  /* ---------------- driving ---------------- */
  drive(r: Ride, i: DriveInput, dt: number, others: readonly Bump[] = NONE) {
    const m = this.of.get(r); if (!m || dt <= 0) return; if (this.guide) i = this.guide(r, i); if (this.lent.has(m)) return; dt = Math.min(dt, .05); if (!m.awake) this.wake(m); m.settle = 0; m.clock += dt; const fx = this.fx, mine = r === this.riding; if (mine) fx.hit = fx.bump = fx.skid = fx.scrape = 0
    const k = m.k, bike = !r.car, wet = this.rain, mu = lerp(1, .62, wet), busy = m.on < 1, f = busy ? 0 : clamp(i.f, -1, 1), s = busy ? 0 : clamp(i.s, -1, 1), hand = busy || i.brake, sn = Math.sin(r.heading), cs = Math.cos(r.heading), h = this.place.h, fly = m.f.air && m.b.air
    let vf = m.vx * sn + m.vz * cs, vl = m.vx * cs - m.vz * sn; const v0 = vf, v = Math.abs(vf), u = clamp(v / 20)
    // along the road: engine, slope, rolling, brakes
    m.hill += (clamp((h(r.x + sn * 1.5, r.z + cs * 1.5) - h(r.x - sn * 1.5, r.z - cs * 1.5)) / 3, -.45, .45) - m.hill) * ease(9, dt); m.thr = toward(m.thr, Math.max(0, f), 9 * dt)
    const down = -G * m.hill / Math.hypot(1, m.hill), pull = f > 0 && vf > -.15 ? m.thr * Math.min(k.push, k.power / Math.max(v, 1)) * (1 - smooth(k.top, k.top * 1.1, v)) : 0
    const stop = Math.min(k.stop * 1.1, (f < 0 && vf > .25 ? -f * k.stop : 0) + (hand ? k.hand * (f > 0 ? lerp(bike ? .52 : .35, .8, smooth(3, 9, v)) /* the engine turns the locked wheel: a donut */ : 1) : 0) + (f > 0 && vf <= -.15 ? k.stop : 0)) * mu
    if (!fly) {
      vf += (pull + down) * dt; vf = toward(vf, 0, (k.roll + k.air * v * v + (f > 0 ? 0 : .6 * smooth(0, 4, v) + (m.daze > 0 ? 3.4 : 0)) + stop) * dt); m.daze -= dt
      if (f < 0 && vf <= .25) { m.rev += dt; if (m.rev > .2) vf = Math.max(vf - (bike ? 1.8 : 3.4) * dt, Math.min(vf, k.back * f)) } else m.rev = 0
      if (!f && Math.abs(vf) < .35 || f > 0 && vf < 0 && vf > -.15 && pull < 1) vf = 0 // a foot on the ground, or the clutch
    }
    // hand brake: the back wheel stops turning and lets go sideways
    const go = Math.hypot(vf, vl), lock = hand && !busy && go > (f > 0 ? .8 : 2.2) && !fly ? 1 : 0; if (lock && m.lock < .05) m.side = Math.abs(m.turn) > .08 ? Math.sign(m.turn) : Math.abs(vl) > .15 ? Math.sign(vl) : -m.side; m.lock += (lock - m.lock) * ease(lock ? 16 : 8, dt)
    // the bars: one curve from the key to the full bend and nothing after it that waits again. Quick at walking pace, slower with speed
    const left = s - m.turn, back = Math.abs(s) < Math.abs(m.turn) || s * m.turn < 0; m.turn = toward(m.turn, s, ((Math.abs(left) + .5) * (back ? 1.3 : 1) * dt) / (k.wait + k.heavy * v))
    // the bend you can take gets wider with the square of the speed. When the tail hangs out too far the front has nothing left to pull with
    const slip = Math.atan2(vl, Math.max(v, .6)), out = slip * Math.sign(m.turn || m.side), bend = 1 / (k.tight + (v * v) / (k.bite * lerp(1, .64, wet))), full = bend * vf, free = 1 - m.lock
    let om = -m.turn * full * (bike ? 1 : 1 + .14 * clamp(-m.acc / 8) * smooth(4, 10, v)) * (1 - .85 * free * smooth(k.loose, k.loose + .5, out))
    if (m.lock > .01) { // sliding: the nose comes round about the front wheel, the way goes on. Steering the other way brings it back
      const t = Math.abs(m.turn) > .08 ? m.turn : m.side * (bike ? .3 : .08), wide = Math.atan2(vl * Math.sign(t), vf); om = lerp(om, -t * k.swing * lerp(1, 1.15, wet) * Math.max(smooth(1, 6, go), .8 * m.thr * smooth(.5, 1.2, go)) * (1 - smooth(k.wide, k.wide + .9, wide)), m.lock) }
    // a tail that hangs out wants to go back behind the nose, less so with the engine pulling
    om += slip * free * smooth(.1, .35, Math.abs(slip)) * smooth(1, 5, go) * (bike ? 3.2 : 2.4) * (1 - .55 * m.thr)
    if (bike) {
      if (go < .6 && !f && s !== 0 && !busy) om -= s * 1.15 // walks it round
      // it leans with the bars, not before and not after them; at walking pace it sways a little
      const lead = m.turn + clamp(left, -.3, .3), a = lead * bend * v * v + m.lock * m.turn * 5, want = Math.sign(a) * .88 * (1 - Math.exp(-Math.abs(a) / 10)), rest = -.045 * m.foot * (1 - m.foot2) + Math.sin(m.clock * 5.1) * .016 * smooth(.4, 1.2, v) * smooth(4.5, 2, v)
      m.lean.to(want + rest, busy ? 7 : lerp(20, 14, u), .8, dt); const w = m.wob * Math.sin(m.clock * 13.5); om += w * .9 * smooth(0, 5, v); r.lean = m.lean.x + w * .13; m.wob *= Math.exp(-dt * 2.6)
      m.st += (clamp(m.turn * lerp(.52, .13, smooth(0, 9, v)) - slip * .8 * smooth(1, 4, go), -.62, .62) + w * .1 - m.st) * ease(22, dt)
    } else m.st += (clamp(m.turn * Math.max(Math.atan(bend * (k.zf - k.zr)), .16) - slip * .9 * smooth(1, 4, go), -.62, .62) - m.st) * ease(18, dt)
    // what a knock put in lives on next to the steering and dies down by itself; steering against it helps
    let kick = m.om - m.own; if (!fly) { kick *= Math.exp(-dt * (kick * om < 0 ? 11 : bike ? 6 : 3)); m.own = om } else m.own = m.om - kick; m.om = clamp(m.own + kick, -4.5, 4.5); m.own = m.om - kick
    // tyres: the way follows the nose with a little give, and past what they can hold it slides. With the gas on, what slides sideways goes forward again
    if (!fly && vl) {
      const nose = bike ? 0 : clamp(-m.acc / 8) * smooth(4, 10, v) /* braking takes the weight off the back wheels */, most = G * mu * k.grip * (1 - .3 * nose) * (1 - m.lock * (bike ? .66 : .7)) * (1 - (bike ? .2 : .14) * wet * m.thr * smooth(3, 8, v)), x = (k.hold * Math.abs(vl)) / most, d = vl * (1 - Math.exp((-k.hold * dt) / Math.sqrt(1 + x * x))); vl -= d; if (m.thr > 0 && vf > 0) vf += Math.abs(d) * Math.abs(Math.sin(slip)) * .6 * m.thr * free }
    const skid = clamp(m.lock * Math.max(smooth(1.5, 7, go), .75 * m.thr * smooth(.6, 1.6, go)) + smooth(.17, .5, Math.abs(slip)) * smooth(3, 7, go)); m.vx = sn * vf + cs * vl; m.vz = cs * vf - sn * vl
    // move in small steps and get pushed out of whatever we touch
    this.loose(m, dt); this.around(m); this.knock = 0; this.touched = this.off0 = false; const d = vf < 0 ? -1 : 1
    if (v > .05) { const e = (d > 0 ? k.zf + k.R * .9 : k.zr - k.R * .9) + vf * dt, X = r.x + sn * e, Z = r.z + cs * e, y = h(X, Z); if (y - (d > 0 ? m.f : m.b).h > (bike ? .32 : .36)) { let nx = 0, nz = 0; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, g = y - h(X + Math.sin(a) * .35, Z + Math.cos(a) * .35); if (g > .15) { nx += Math.sin(a); nz += Math.cos(a) } } const l = Math.hypot(nx, nz); if (l < .1 || (nx * sn + nz * cs) * d > 0) { nx = -sn * d; nz = -cs * d } else { nx /= l; nz /= l } this.bounce(m, sn * e, cs * e, nx, nz, 0); if (this.off0) return; this.touched = true } } // too high to climb
    const x0 = r.x, z0 = r.z, a0 = r.heading, n = clamp(Math.ceil(Math.max(Math.hypot(m.vx, m.vz), (Math.abs(m.om) + Math.abs(m.kw)) * k.hl) * dt / .14), 1, 14), q = dt / n; for (let j = 0; j < n; j++) { r.x += m.vx * q; r.z += m.vz * q; r.heading += (m.om + m.kw) * q; for (let e = 0; e < 3; e++) { const any = this.press(m, others); if (this.off0) return; this.tame(m, x0, z0, a0, v, dt); if (!any) break } }
    if (this.climbs(m, x0, z0, a0) || this.spare?.(r, x0, z0, a0)) { r.x = x0; r.z = z0; r.heading = a0; m.vx = m.vz = m.om = m.kw = 0 }
    if (this.touched && !this.clear(m) && !this.relax(m)) { const x = r.x, z = r.z, a = r.heading; r.x = m.sx; r.z = m.sz; r.heading = m.sa; m.ox += x - r.x; m.oz += z - r.z; m.oa += spin(a - r.heading); m.vx *= -.15; m.vz *= -.15; m.om = m.kw = 0 } else { m.sx = r.x; m.sz = r.z; m.sa = r.heading }
    this.headway(m, f, dt); r.heading = spin(r.heading)
    // wheels on the ground
    const S = Math.sin(r.heading), C = Math.cos(r.heading), run = m.hill * vf * dt; let a: number, b: number; if (bike) { a = m.f.roll(h(r.x + S * k.zf, r.z + C * k.zf), run, dt); b = m.b.roll(h(r.x + S * k.zr, r.z + C * k.zr), run, dt) } else {
      const w = k.hw - .14, fl = h(r.x + S * k.zf + C * w, r.z + C * k.zf - S * w), fr = h(r.x + S * k.zf - C * w, r.z + C * k.zf + S * w), bl = h(r.x + S * k.zr + C * w, r.z + C * k.zr - S * w), br = h(r.x + S * k.zr - C * w, r.z + C * k.zr + S * w); a = m.f.roll((fl + fr) / 2, run, dt); b = m.b.roll((bl + br) / 2, run, dt); m.tilt += (Math.atan2((fl + bl - fr - br) / 2, w * 2) - m.tilt) * ease(16, dt) }
    vf = m.vx * S + m.vz * C; const kerb = Math.max(a, b), drop = Math.max(m.f.down, m.b.down); let jolt = drop > 1.2 ? (drop - 1.2) / 5 : 0
    if (kerb > .045 && v > .8) { jolt = Math.max(jolt, clamp(kerb / .16) * smooth(.5, 7, v)); const l = 1 - clamp(kerb * (bike ? 1.1 : .5), 0, .22); m.vx *= l; m.vz *= l; m.dip.v += (a > b ? -1 : 1) * clamp(kerb / .15) * (bike ? .9 : .35); if (bike && v > 7) m.wob = Math.min(1, m.wob + kerb * 2.2) }
    if (jolt) { m.heave.v -= jolt * .5; if (drop > 5.5 && bike) m.wob = Math.max(m.wob, .6) } vf = m.vx * S + m.vz * C; r.speed = vf; m.ux = m.vx; m.uz = m.vz; this.circles(m)
    // the body leans on its springs
    const acc = clamp((vf - v0) / dt, -14, 9); m.acc += (acc - m.acc) * ease(12, dt); m.dip.to(-m.acc * (bike ? .0075 : .0045), bike ? 11 : 9, bike ? .42 : .5, dt); m.heave.to(0, 15, .4, dt); if (!bike) m.roll.to(clamp(m.own * vf, -14, 14) * .0052, 7.5, .42, dt)
    m.stand = toward(m.stand, 0, dt * 4); this.show(m, dt); if (r.driver) this.pose(m, r.driver, dt)
    if (mine) { fx.throttle = m.thr; fx.skid = Math.max(fx.skid, skid); fx.bump = Math.max(fx.bump, clamp(jolt)); fx.hit = clamp((this.knock - .8) / 9); this.lookAt(m, ease(3.2, dt), dt) }
    if (bike && this.knock > 2.2) { if (mine && this.knock > SPILL && this.knockQ > 57 && this.onSpill && r.driver) this.spill(m) }
  }
  /** Off you go. The rider lands on two unhappy feet, the scooter lies down. */
  private spill(m: Mind) {
    const r = m.r, hard = clamp((this.knock - 7) / 8, .15, 1), at = this.beside(m), n = this.knockN, x = r.x + n.x * .5 - n.z * m.side * .7, z = r.z + n.z * .5 + n.x * m.side * .7; if (this.open(x, z, m.b.y, m)) { at.x = x; at.z = z } this.let(m, at); this.off = null; m.settle = 0; m.lean.x = r.lean; this.topple(m, r.lean > 0 ? 1 : -1)
    this.bus.emit({ t: 'note', text: LINES[r.id % LINES.length] }); this.onSpill!(at, hard)
  }
  /** Vehicles we might reach this frame. They leave the town's fixed obstacles, because we can shove them. */
  private around(m: Mind) { const r = m.r; this.near.length = 0; for (const q of this.list) if (q !== m && Math.abs(q.r.x - r.x) < 7 && Math.abs(q.r.z - r.z) < 7) { this.near.push(q); q.fixed = q.r.driver !== null || this.lent.has(q); if (q.walls.length && q.walls[0].r > 0) { this.unwall(q); this.bare.push(q) } } }
  private press(m: Mind, others: readonly Bump[]) {
    const r = m.r; let any = false; for (const b of m.k.balls) {
      const s = Math.sin(r.heading), c = Math.cos(r.heading); let ox = b.x * c + b.z * s, oz = -b.x * s + b.z * c, x = r.x + ox, z = r.z + oz; PT.x = x; PT.z = z
      if (this.place.collide(PT, b.r)) { const dx = PT.x - x, dz = PT.z - z, d = Math.hypot(dx, dz); if (d > 1e-4) { this.bounce(m, ox, oz, dx / d, dz / d, d); any = this.touched = true; x = r.x + ox; z = r.z + oz } }
      if (!this.apartFrom) for (const q of this.near) { const L = q.r.car ? 3.2 : 1.6; if (Math.abs(q.r.x - x) > L || Math.abs(q.r.z - z) > L) continue; for (const l of q.lumps) if (this.apart(x, z, b.r, l)) { this.touch(m, ox, oz, HIT.x, HIT.z, HIT.d, q); any = this.touched = true; x = r.x + ox; z = r.z + oz } }
      for (const o of others) if (this.apart(x, z, b.r, o)) { if (o.soft) this.brush(m, o); else { this.bounce(m, ox, oz, HIT.x, HIT.z, HIT.d); any = this.touched = true } x = r.x + ox; z = r.z + oz }
    } return any
  }
  private apart(x: number, z: number, r: number, o: Solid) { const dx = x - o.x, dz = z - o.z, R = r + o.r, d2 = dx * dx + dz * dz; if (d2 >= R * R || d2 < 1e-8) return false; const d = Math.sqrt(d2); HIT.x = dx / d; HIT.z = dz / d; HIT.d = R - d; return true }
  /** Against a person: a scooter slows down and slides past, a car moves them out of its way unless they stand against a wall. Nobody is run over. */
  private brush(m: Mind, o: Bump) {
    const v = Math.hypot(m.vx, m.vz), r = m.r, n = m.vx * HIT.x + m.vz * HIT.z, kid = !!o.who?.p.look.kid, a = r.car && o.who && !o.who.p.sit && !kid ? o.who : null; let free = false
    if (a) { // off to the nearer side of the car, so nobody is carried along in front of it
      const c = Math.cos(r.heading), s = Math.sin(r.heading), d = HIT.d, f = -(HIT.x * s + HIT.z * c) * d, l = ((a.x - r.x) * c < (a.z - r.z) * s ? -1 : 1) * Math.max(Math.abs(HIT.x * c - HIT.z * s), Math.min(1, v / 3)) * d, px = s * f + c * l, pz = c * f - s * l
      PT.x = a.x + px; PT.z = a.z + pz; this.place.collide(PT, .22); if ((free = (PT.x - a.x) * px + (PT.z - a.z) * pz > (px * px + pz * pz) * .6)) { o.x = a.x = PT.x; o.z = a.z = PT.z; m.vx *= .985; m.vz *= .985 }
    }
    if (!free) { r.x += HIT.x * HIT.d; r.z += HIT.z * HIT.d; if (n < 0) { m.vx -= HIT.x * n; m.vz -= HIT.z * n } m.vx *= .9; m.vz *= .9 }
    if (v > 2.6 && !kid && this.quiet <= 0 && r === this.riding) { this.quiet = 1.6; this.knock = Math.max(this.knock, 1.8); this.bus.emit({ t: 'crime', what: 'hit', x: o.x, z: o.z, ride: r, victim: o.who }) }
  }
  /** Just after a knock the tyres slide: only a part of what they, the engine and the brakes did this frame counts. */
  private loose(m: Mind, dt: number) { m.wallT += dt; m.bangT += dt; m.kw *= Math.exp(-dt * 5); if (Math.abs(m.kw) < .02) m.kw = 0; if (m.slick < .02) { m.slick = 0; return } const k = 1 - m.slick * .9; m.vx = m.ux + (m.vx - m.ux) * k; m.vz = m.uz + (m.vz - m.uz) * k; m.slick *= Math.exp(-dt * 5) }
  /** Against something that does not give way. A shallow touch slides along it and hardly slows down; a steeper one throws the vehicle off and turns its nose away, over a few frames and never at once; straight on it comes back. n: away from the wall, o: lever arm. */
  private bounce(m: Mind, ox: number, oz: number, nx: number, nz: number, pen: number) {
    const r = m.r; r.x += nx * pen; r.z += nz * pen; const un = m.vx * nx + m.vz * nz, tx = -nz, tz = nx, ut = m.vx * tx + m.vz * tz, v = Math.hypot(un, ut), into = -un, yaw = m.om + m.kw, was = m.wallT; m.wallT = 0
    if ((yaw * oz) * nx - (yaw * ox) * nz < -.1) { m.om *= .6; m.kw *= .6 } // the tail swings against it
    if (into <= .02) return; const q = Math.atan2(into, Math.abs(ut)), D = 57.2958, steep = smooth(26, 48, q * D), e = into < .7 ? 0 : (lerp(.13, .22, smooth(18, 45, q * D)) + (r.car ? .105 : .07) * smooth(62, 80, q * D)) * lerp(1.1, .85, smooth(4, 14, into)), jt = Math.min(Math.abs(ut), lerp(.07, lerp(.3, .13, smooth(48, 66, q * D)), steep) * (1 + e) * into) * Math.sign(ut)
    m.vx += nx * into * (1 + e) - tx * jt; m.vz += nz * into * (1 + e) - tz * jt; if (into > this.knock) { this.knock = into; this.knockQ = q * D; this.knockN.x = nx; this.knockN.z = nz }
    // the nose comes round: a little past parallel for a graze, well away from the wall for a steeper one, and hardly at all when it was straight on
    const sn = Math.sin(r.heading), cs = Math.cos(r.heading), d = m.vx * sn + m.vz * cs < -.3 && into < 1 ? -1 : (ut * (tx * sn + tz * cs) - into * (nx * sn + nz * cs)) < 0 ? -1 : 1, qa = Math.asin(clamp(-d * (sn * nx + cs * nz), -1, 1)), side = d * (cs * nx - sn * nz)
    if (qa > 0 && Math.abs(side) > .05) { const turn = (qa + .07) * lerp(1, .62, steep) * lerp(1, .15, smooth(58, 82, qa * D)), rate = clamp(turn * lerp(1.5, 5, smooth(1, 6, v)), .7, 5) * smooth(.12, 1.1, v) /* pressed against it with the throttle open, it stands still and does not tremble */, to = Math.sign(side) * rate; if (to * m.kw < rate * Math.abs(m.kw) || Math.abs(m.kw) < rate) m.kw = to; if (m.om * to < 0) m.om *= .5 }
    if (into < .9 || (was < .1 && m.bangT < .15)) { if (Math.abs(ut) > 2.5) { this.fx.scrape = Math.max(this.fx.scrape, r === this.riding ? clamp(Math.abs(ut) / 14) : 0); this.onRub?.(r, r.x + ox - nx * .3, r.z + oz - nz * .3, Math.abs(ut)) } if (into < .9) return } m.slick = Math.max(m.slick, smooth(.8, 5, into) * lerp(.55, 1, steep)); if (was < .1 && m.bangT < .15) return; m.bangT = 0
    if (r.car) { const f = -(nx * sn + nz * cs), l = nx * cs - nz * sn; m.dip.v += f * clamp(into * .19, 0, 2.2); m.roll.v += l * clamp(into * .16, 0, 1.6); m.heave.v -= clamp(into * .02, 0, .25) } else { m.wob = clamp(m.wob + smooth(.8, 8, into) * .9); m.lean.v += (nx * cs - nz * sn) * clamp(into * .22, 0, 1.6) }
    if (this.onWall?.(Object.assign(WALL, { ride: r, x: r.x + ox - nx * .3, z: r.z + oz - nz * .3, nx, nz, into, along: Math.abs(ut), angle: q * D, vx: m.vx, vz: m.vz }))) this.off0 = true
  }
  /** One touching point. o: lever arm, n: away from the obstacle, q: another vehicle that gives way by its weight. */
  private touch(m: Mind, ox: number, oz: number, nx: number, nz: number, pen: number, q: Mind | null) {
    const r = m.r, I = m.k.I, wa = 1 / m.k.kg, wb = q && !q.fixed ? 1 / heft(q) : 0, rn = nx * oz - nz * ox, ea = wa * (1 + (rn * rn) / I); let L = pen / (ea + wb)
    if (wb && q && pen > 0 && !this.shove(q, -nx * L * wb, -nz * L * wb)) L = pen / ea; r.x += nx * L * wa; r.z += nz * L * wa; r.heading += (rn / I) * L * wa
    const ux = q ? q.vx : 0, uz = q ? q.vz : 0, vn = (m.vx + m.om * oz - ux) * nx + (m.vz - m.om * ox - uz) * nz; if (vn >= 0) return; const j = (-1.12 * vn) / (ea + wb), tx = -nz, tz = nx, rt = tx * oz - tz * ox, vt = (m.vx + m.om * oz) * tx + (m.vz - m.om * ox) * tz, jt = clamp(-vt / (wa * (1 + (rt * rt) / I)), -.28 * j, .28 * j)
    m.vx += (nx * j + tx * jt) * wa; m.vz += (nz * j + tz * jt) * wa; m.om += ((rn * j + rt * jt) / I) * wa; if (j * wa > this.knock) { this.knock = j * wa; this.knockQ = 90; this.knockN.x = nx; this.knockN.z = nz }
    if (q && wb) { q.vx -= nx * j * wb; q.vz -= nz * j * wb; this.loosen(q); const hit = j * wb; if (!q.r.car && !q.tip && hit > 1.3) this.topple(q, (-nx * Math.cos(q.r.heading) + nz * Math.sin(q.r.heading)) > 0 ? -1 : 1); if (hit > 1.6 && this.quiet <= 0 && r === this.riding && q.r.owner === 'someone') { this.quiet = 3; this.bus.emit({ t: 'crime', what: 'hit', x: q.r.x, z: q.r.z, ride: q.r }) } }
  }
  /** Moves a parked vehicle a little, unless there is a wall behind it. */
  private shove(q: Mind, dx: number, dz: number) {
    const all = Math.hypot(dx, dz) || 1, k = Math.min(1, .08 / all), d = all * k, y = this.place.h(q.r.x, q.r.z), no = () => { q.r.x -= dx; q.r.z -= dz; this.circles(q); q.fixed = true; q.vx = q.vz = 0; return false }; dx *= k; dz *= k; q.r.x += dx; q.r.z += dz; this.circles(q)
    for (const l of q.lumps) { PT.x = l.x; PT.z = l.z; if (this.place.collide(PT, l.r) && Math.hypot(PT.x - l.x, PT.z - l.z) > d * .4 + .002) return no() } if (this.place.h(q.r.x, q.r.z) - y > .36) return no(); this.loosen(q); return true
  }
  /** A scooter was hit by its neighbour, or lands on the road. */ onFall: ((r: Ride, k: number, how: 'kena' | 'jatuh') => void) | null = null
  /** A kick or a fist against a parked scooter: over it goes, to `side` (1 = its right), and takes the row along. Below 1 it only rocks on its stand. One that lies there already slides on. */
  tumble(r: Ride, side: 1 | -1, k: number, px = 0, pz = 0) {
    const m = this.of.get(r); if (!m || r.car || r.driver || this.lent.has(m) || (m.awake && !m.settle)) return false; if (m.walls.length && m.walls[0].r > 0) { this.unwall(m); this.bare.push(m) } if (m.tip) { m.vx += px * k * 1.5; m.vz += pz * k * 1.5; this.loosen(m); return true }
    if (k < 1) { m.lean.v += side * 4.4 * k; m.oa += side * .06 * k; this.loosen(m); return true } /* two good swings, the bars and the wheel with it */ m.vx += px * .5; m.vz += pz * .5; this.topple(m, side, .9 + .7 * (k - 1)); return true
  }
  /** A blow rocks the body on its springs, wheels where they are: rad/s of pitch (nose up) and roll (to its right), m/s down. */
  rock(r: Ride, dip: number, roll: number, down = 0) { const m = this.of.get(r); if (!m || !r.car) return; const f = Math.min(1, Math.sqrt(1550 / m.k.kg)) /* a lorry hardly notices */; m.dip.v = clamp(m.dip.v + dip * f, -1.2, 1.2); m.roll.v = clamp(m.roll.v + roll * f, -1.2, 1.2); m.heave.v -= down * f; if (!m.awake && !this.lent.has(m)) this.bob.add(m) }
  private bob = new Set<Mind>()
  private sway(dt: number) { for (const m of this.bob) { if (m.awake || this.lent.has(m)) { this.bob.delete(m); continue } let e = 0; for (const [s, w, z] of [[m.dip, 13, .2], [m.roll, 11, .17], [m.heave, 15, .25]] as const) { s.to(0, w, z, dt); e = Math.max(e, Math.abs(s.x), Math.abs(s.v) * .1) } if (e < .0012) { m.dip.set(0); m.roll.set(0); m.heave.set(0); this.bob.delete(m) } for (const o of m.body) { o.rotation.set(m.dip.x, 0, m.roll.x); o.position.y = m.heave.x } } }
  private loosen(q: Mind) { q.moved = true; if (!q.loose && !q.awake) { q.loose = true; this.slack.push(q) } }
  /** Tipping over by itself, in this file: crash.ts leaves it alone until it lies there. */
  tipping(r: Ride) { const m = this.of.get(r); return !!m && m.loose && !r.car && (m.tip !== 0 || m.lean.v !== 0) }
  /** How far over: flat on the road, or against a wall that stands in the way. */
  private far(m: Mind, side: number) { const r = m.r, x = Math.cos(r.heading) * -side, z = Math.sin(r.heading) * side; if (this.list.some(q => q !== m && !q.r.car && Math.hypot(q.r.x - r.x - x * .8, q.r.z - r.z - z * .8) < .6)) return LIE; for (const d of [.45, .65, .85, 1.02]) { PT.x = r.x + x * d; PT.z = r.z + z * d; const X = PT.x, Z = PT.z; if (this.place.collide(PT, .05) && Math.hypot(PT.x - X, PT.z - Z) > .01) return clamp(Math.asin(clamp(d - .12)), .3, LIE) } return LIE }
  private topple(q: Mind, side: number, v = .9) { q.tip = side * this.far(q, side); q.lean.v = side * v; this.loosen(q); if (q.awake) { q.awake = false; q.loose = true; if (!this.slack.includes(q)) this.slack.push(q) } }

  /** Touching nothing (a finger's width is fine)? */
  private clear(m: Mind) { const r = m.r, s = Math.sin(r.heading), c = Math.cos(r.heading); for (const b of m.k.balls) { const x = r.x + b.x * c + b.z * s, z = r.z - b.x * s + b.z * c; PT.x = x; PT.z = z; if (this.place.collide(PT, b.r - .02) && Math.hypot(PT.x - x, PT.z - z) > .012) return false } return true }
  private relax(m: Mind) { const r = m.r, X = r.x, Z = r.z; for (let e = 0; e < 10; e++) { const s = Math.sin(r.heading), c = Math.cos(r.heading); let dx = 0, dz = 0; for (const b of m.k.balls) { const x = r.x + b.x * c + b.z * s, z = r.z - b.x * s + b.z * c; PT.x = x; PT.z = z; this.place.collide(PT, b.r); const ex = PT.x - x, ez = PT.z - z; if (Math.abs(ex) > Math.abs(dx)) dx = ex; if (Math.abs(ez) > Math.abs(dz)) dz = ez } r.x += dx; r.z += dz; if (this.clear(m)) { const d = Math.hypot(X - r.x, Z - r.z); if (d > .12 && Math.hypot(r.x - m.sx, r.z - m.sz) > d) { m.ox += X - r.x; m.oz += Z - r.z } return true } } r.x = X; r.z = Z; return false }
  /** Wedged so that neither forward nor back works, or bumping around in a pocket for seconds: find the closest pose with a way out and slide there. */
  private headway(m: Mind, f: number, dt: number) {
    const r = m.r; if (Math.hypot(r.x - m.px, r.z - m.pz) > .35) { m.px = r.x; m.pz = r.z; m.no[0] = m.no[1] = 0 } else if (this.touched && Math.abs(f) > .2) m.no[f > 0 ? 0 : 1] += dt
    if (Math.hypot(r.x - m.qx, r.z - m.qz) > 2.6) { m.qx = r.x; m.qz = r.z; m.trap = m.bang[0] = m.bang[1] = 0 } else if (Math.abs(f) > .2) { m.trap += dt; if (this.touched) m.bang[f > 0 ? 0 : 1] += dt }
    if (m.no[0] > .7 && m.no[1] > .9) { m.no[0] = m.no[1] = 0; this.free(m) } else if (m.trap > 6 && m.bang[0] > .3 && m.bang[1] > .3) { m.trap = m.bang[0] = m.bang[1] = 0; this.free(m, 2) }
  }
  /** No wall between two places: what is stuck never gets out on the far side of it. */
  private past(x: number, z: number, X: number, Z: number) { const n = Math.ceil(Math.hypot(X - x, Z - z) / .2); let out = false; for (let i = 1; i < n; i++) { PT.x = x + ((X - x) * i) / n; PT.z = z + ((Z - z) * i) / n; if (!this.place.collide(PT, .06)) out = true; else if (out) return false } return true }
  private free(m: Mind, far = 0) {
    const r = m.r, x = r.x, z = r.z, a = r.heading, D = m.k.hl * 1.1 + far, n = Math.ceil(D / .6), ok = (X: number, Z: number, A: number, way: boolean) => {
      r.heading = A; r.x = X; r.z = Z; if (!this.clear(m)) return false; if (!way) return true
      for (const e of [1, -1]) { let go = true; for (let i = 1; i <= n && go; i++) { r.x = X + Math.sin(A) * D * e * i / n; r.z = Z + Math.cos(A) * D * e * i / n; go = this.clear(m) } if (go) { r.x = X; r.z = Z; return true } } return false
    }
    const y = this.place.h(x, z); for (const way of [true, false]) for (let d = far ? 2.6 : 0; d < 6 + far * 2; d += d < 1 ? .25 : .6) for (let i = 0; i < (d ? 10 : 1); i++) { const e = a + (i / 10) * TAU, X = x + Math.sin(e) * d, Z = z + Math.cos(e) * d; if (d > .5 && (Math.abs(this.place.h(X, Z) - y) > .8 || !this.past(x, z, X, Z))) continue; for (const t of [0, .4, -.4, .8, -.8, 1.3, -1.3]) if (ok(X, Z, a + t, way)) { m.ox += x - X; m.oz += z - Z; m.oa += -t; m.sx = X; m.sz = Z; m.sa = a + t; m.vx = m.vz = m.om = 0; return } }
    r.x = x; r.z = z; r.heading = a
  }
  private lookAt(m: Mind, k: number, dt = 0) {
    const V = this.view, r = m.r, k0 = m.k, v = Math.abs(r.speed), bike = !r.car, q = smooth(3, bike ? 20 : 28, v), go = Math.hypot(m.vx, m.vz), way = go > 1.5 && r.speed > -.5 ? spin(Math.atan2(m.vx, m.vz) - r.heading) : 0
    if (dt) { const s = Math.sin(r.heading), c = Math.cos(r.heading), z = m.k.zr, k = m.b.air || m.f.air ? 0 : this.fx.skid * (1 - this.rain * .75), w = bike ? 0 : m.k.hw - .16, h = this.place.h; for (let i = 0; i < (bike ? 1 : 2); i++) { const e = i ? -w : w; this.marks.slide(i, r.x + s * z + c * e, r.z + c * z - s * e, k, bike ? .045 : .08, h) } }
    m.aft = r.speed < -1.2 ? m.aft + dt : r.speed > .3 || !go ? 0 : m.aft; V.yaw = r.heading + (m.aft > 1.1 ? Math.PI : clamp(way * .5, -.7, .7) + clamp(m.own * .1, -.16, .16)); V.pull = (bike ? 3.9 : 3.3) * smooth(.1, 1.8, go + Math.abs(m.own) * 1.3); V.hill += (m.hill - V.hill) * ease(2.5, dt); const big = bike ? 0 : Math.max(0, k0.hl - 2.25) /* a lorry needs more room in the picture */; V.dist += ((bike ? 4.2 + q * 1.2 : 6.2 + q * 1.5) + big * 2.4 - V.dist) * k; V.height += ((bike ? 1.3 : 1.4) + big * .8 - V.height) * k; V.ahead += (clamp(m.r.speed * .15, -.6, bike ? 2.8 : 3.4) - V.ahead) * k; V.fov += (q * 8 - V.fov) * k; V.roll += ((bike ? -m.lean.x * .1 : m.roll.x * -.35) - V.roll) * Math.min(1, k * 2)
  }

  /* ---------------- drawing ---------------- */
  private show(m: Mind, dt: number) {
    const r = m.r, k = m.k, g = r.g, wb = k.zf - k.zr, q = Math.exp(-dt * 9), roll = (r.speed * dt) / k.R; m.ox *= q; m.oz *= q; m.oa *= q
    g.position.set(r.x + m.ox, lerp(m.b.y, m.f.y, -k.zr / wb) + (r.car ? 0 : .07 * smooth(.3, LIE, Math.abs(r.lean))), r.z + m.oz); g.rotation.set(-Math.atan2(m.f.y - m.b.y, wb), r.heading + m.oa, r.car ? m.tilt : r.lean, 'YXZ')
    if (r.car) { const c = r.car; c.heading = r.heading; c.speed = r.speed; c.st = -m.st; for (const o of m.body) { o.rotation.set(m.dip.x, 0, m.roll.x); o.position.y = m.heave.x } for (let i = 0; i < c.wheels.length; i++) if (i < 2 || m.lock < .5) c.wheels[i].rotation.x += roll; for (const s of c.steer) s.rotation.y = -m.st; return }
    const t = m.kit; if (!t) return; t.frame.rotation.x = m.dip.x; t.frame.position.y = m.heave.x; t.bars.rotation.y = t.fork.rotation.y = -m.st; t.front.rotation.x += roll; if (m.lock < .5) t.rear.rotation.x += roll; t.stand.quaternion.slerpQuaternions(UP, FLAT, smooth(0, 1, m.stand))
  }
  private pose(m: Mind, p: Person, dt: number) {
    const t = m.kit; if (!t) return; const r = m.r, b = p.bones, H = p.look.height, v = r.speed, w = Math.abs(v); p.sit = 1; p.update(dt); p.g.visible = true
    // back and head: tuck in at speed, stay upright in slow bends, look where you are going
    const tuck = smooth(9, 19, w) * .2, l = m.lean.x, slow = smooth(9, 3, w); b[B.Spine].rotation.x += tuck - clamp(m.acc, -7, 5) * .012; b[B.Chest].rotation.x += tuck * .5; b[B.Neck].rotation.x -= tuck * .7; b[B.Head].rotation.x -= tuck * .6 - Math.max(0, m.dip.x) * .8
    b[B.Hips].rotation.z = -l * .12; b[B.Spine].rotation.z = -l * lerp(.05, .5, slow); b[B.Chest].rotation.z = -l * lerp(0, .25, slow); b[B.Head].rotation.z = -l * .4; b[B.Head].rotation.y = -m.turn * .5 + (m.aft > .3 ? .9 : 0); b[B.Neck].rotation.y = -m.turn * .18 + (m.aft > .3 ? .35 : 0)
    p.g.position.set(0, SCOOTER.seat - .93 * H, -.3 + clamp(m.acc, -7, 5) * -.004); p.g.rotation.set(0, 0, 0)
    // feet: left one down when stopped, both when pushing
    const push = v < -.15 || (w < .5 && Math.abs(m.turn) > .3); m.foot += ((w < lerp(1.7, .8, clamp(m.thr * 2)) ? 1 : 0) - m.foot) * ease(w < 1.7 ? 9 : 14, dt); m.foot2 += ((push || m.wob > .55 && w < 3 ? 1 : 0) - m.foot2) * ease(9, dt); m.walk += (Math.abs(v) + Math.abs(m.om) * .5) * dt * 2.1 * (v < 0 ? -1 : 1)
    r.g.updateMatrixWorld(true); const sn = Math.sin(r.heading), cs = Math.cos(r.heading); FW.set(sn, 0, cs); RT.set(cs, 0, -sn); t.frame.getWorldQuaternion(QF)
    for (const [h, s] of LEGS) { // from the footboard to the road and back
      const dab = m.lock * smooth(.25, .7, -s * m.turn) * smooth(2.5, 5, w), f = Math.max(s > 0 ? m.foot : m.foot * m.foot2, dab), a = m.walk * Math.PI + (s > 0 ? 0 : Math.PI), go = m.foot2, lx = s * (.29 + .2 * dab), lz = -.1 + Math.cos(a) * .15 * go + .34 * dab; T3.set(s * .1, .335 + .088 * H, .12); t.frame.localToWorld(T3)
      if (f > .005) { P3.set(r.x + cs * lx + sn * lz + m.ox, lerp(m.b.y, m.f.y, .45) + .088 * H + Math.max(0, Math.sin(a)) * .06 * go, r.z - sn * lx + cs * lz + m.oz); T3.lerp(P3, f); T3.addScaledVector(RT, s * .1 * Math.sin(Math.PI * f)) }
      POLE.set(s * lerp(.16, .35, f), .3 * (1 - f), 1).applyQuaternion(QF); F3.set(s * .1, 0, 1).applyQuaternion(QF); reach(b[h], b[h + 1], b[h + 2], T3, POLE, F3, H, 1)
      QT.setFromEuler(EU.set(0, s * .1, 0)).premultiply(QF); Q1.setFromEuler(EU.set(0, r.heading + s * .22, 0)); QT.slerp(Q1, f); b[h + 2].parent!.getWorldQuaternion(Q2).invert().multiply(QT); b[h + 2].quaternion.copy(Q2)
    }
    // hands: the wrist sits a little above and behind the grip, and goes with the bars
    for (const [h, s, g] of ARMS) { T3.copy(g); t.bars.localToWorld(T3); POLE.set(s * .55, -1, -.25).applyQuaternion(QF); F3.set(0, 0, 1).applyQuaternion(QF); reach(b[h], b[h + 1], b[h + 2], T3, POLE, F3, H, 1); F3.set(0, 1, .3).applyQuaternion(QF); T3.set(-s * .05, -.35, 1).applyQuaternion(QF); aim(b[h + 2], T3, F3, 1) }
    if (m.on < 1) { // climbing on: from however the person stood to the seat
      m.on = Math.min(1, m.on + dt / m.onLen); const e = smooth(0, 1, m.on), arc = Math.sin(Math.PI * e); b.forEach((o, i) => { QT.copy(o.quaternion); o.quaternion.copy(m.from[i]).slerp(QT, e) }); const far = m.fp.x > 0 ? B.HpR : B.HpL; b[far].rotation.x -= arc * .7; b[far + 1].rotation.x += arc * .5
      T3.copy(p.g.position); p.g.position.lerpVectors(m.fp, T3, e); p.g.position.y += arc * .1; p.g.quaternion.slerpQuaternions(m.fq, FLAT, e)
    }
  }

  /* ---------------- everybody else, once a frame ---------------- */
  /** Call after `drive` and after the person on foot was updated. */
  update(dt: number, n: Pick<Now, 'rain'> & { player: XZ }) {
    this.prepare(dt); this.rain = n.rain; this.quiet -= dt; if (dt > 0) { dt = Math.min(dt, .05); this.fall(dt); if (this.bob.size) this.sway(dt); this.step(dt); for (const m of this.list) if (m.awake && m.settle && !this.lent.has(m)) this.park(m, dt)
      for (const m of this.lent) { const r = m.r, t = m.kit, q = Math.exp(-dt * 9); m.lean.x = r.lean; this.hs(m); this.circles(m); if (t) { m.dip.x = t.frame.rotation.x *= q; m.heave.x = t.frame.position.y *= q; m.st *= q; t.bars.rotation.y = t.fork.rotation.y = -m.st; t.front.rotation.x += (r.speed * dt) / m.k.R; t.stand.quaternion.slerpQuaternions(UP, FLAT, smooth(0, 1, m.stand)); if (r.driver) this.pose(m, r.driver, dt) } if (r === this.riding) this.lookAt(m, ease(3.2, dt), dt) } }
    if (this.lent.size) for (const m of this.lent) this.around(m)
    for (let i = this.bare.length - 1; i >= 0; i--) { const m = this.bare[i], by = (q: Ride) => Math.abs(m.r.x - q.x) < 9 && Math.abs(m.r.z - q.z) < 9; let busy = !!this.riding?.driver && by(this.riding); if (!busy) for (const q of this.lent) if (q !== m && by(q.r)) { busy = true; break } if (busy) continue; if (!m.awake && !m.loose) this.wall(m); this.bare.splice(i, 1) }
    if (this.slack.length && (this.shadeT -= dt) < 0) { this.shadeT = .3; this.fleet.changed() } // their shadows follow while they slide
  }
  private made = 0; private wait = 0
  /** The full model of every paint, one every third of a second from the start. Made only when they are hit, a row of eight scooters costs 40 to 60 ms in a single frame. */
  private prepare(dt: number) { if ((this.wait -= dt) > 0) return; this.wait = .3; while (this.made < this.list.length) { const m = this.list[this.made++]; if (m.r.kind !== 'scooter' || bodies.has(m.paint + m.sport)) continue; takeApart(bodyOf(m.paint, m.sport)); return } }
  /** Nobody on it: rolls out, gets its stand down, then goes back into the pile. */
  private park(m: Mind, dt: number) {
    const r = m.r; m.settle -= dt * 1.7; const sn = Math.sin(r.heading), cs = Math.cos(r.heading), v = Math.hypot(m.vx, m.vz), l = v ? Math.max(0, v - 7 * dt) / v : 0; m.vx *= l; m.vz *= l
    if (v > .02) { const x = r.x, z = r.z, a = r.heading; this.around(m); r.x += m.vx * dt; r.z += m.vz * dt; this.press(m, NONE); if (this.spare?.(r, x, z, a)) { r.x = x; r.z = z; r.heading = a; m.vx = m.vz = 0 } else if (this.clear(m)) { m.sx = r.x; m.sz = r.z; m.sa = r.heading } else { r.x = m.sx; r.z = m.sz; r.heading = m.sa; m.vx = m.vz = 0 } this.hs(m) }
    r.speed = m.vx * sn + m.vz * cs; m.st *= Math.exp(-dt * 7); m.turn = m.thr = m.lock = 0; m.stand = toward(m.stand, 1, dt * 4); m.dip.to(0, 11, .5, dt); m.roll.to(0, 7, .6, dt); m.heave.to(0, 15, .5, dt); if (!r.car) { m.lean.to(STAND, 9, .8, dt); r.lean = m.lean.x } this.circles(m); this.show(m, dt); if (m.settle <= 0 && v < .05) { m.st = 0; m.stand = 1; if (!r.car) m.lean.set(STAND); m.settle = 0; this.rest(m) }
  }
  /** Knocked vehicles slide, tip over and take the next one in the row with them. */
  private fall(dt: number) {
    for (let i = this.slack.length - 1; i >= 0; i--) {
      const m = this.slack[i], r = m.r, v = Math.hypot(m.vx, m.vz), l = v ? Math.max(0, v - (m.tip ? 5 : 7.5) * dt) / v : 0; m.vx *= l; m.vz *= l
      if (v > .03) { const x = r.x, z = r.z, y = this.place.h(x, z); r.x += m.vx * dt; r.z += m.vz * dt; this.circles(m); if (v > .3 && !this.apartFrom) this.pass(m); for (const c of m.lumps) { PT.x = c.x; PT.z = c.z; if (this.place.collide(PT, c.r)) { const dx = PT.x - c.x, dz = PT.z - c.z; if (Math.hypot(dx, dz) > .3) { r.x = x; r.z = z; m.vx = m.vz = 0; break } r.x += dx; r.z += dz; m.vx *= .5; m.vz *= .5 } } if (this.place.h(r.x, r.z) - y > .36 || this.spare?.(r, x, z, r.heading)) { r.x = x; r.z = z; m.vx = m.vz = 0 } this.circles(m) }
      if (m.tip) { const s = Math.sign(m.tip), was = Math.abs(m.lean.x); m.lean.v += s * (1.5 + Math.sin(Math.min(1.2, was)) * 11) * dt; m.lean.x += m.lean.v * dt; const now = m.lean.x * s; if (!m.fell) m.fell = this.domino(m, s, Math.abs(m.lean.x - STAND)) || now > .6; if (now > Math.abs(m.tip)) { if (Math.abs(m.lean.v) > 1) this.onFall?.(r, clamp(Math.abs(m.lean.v) / 5), 'jatuh'); m.lean.x = m.tip; m.lean.v *= -.22; if (Math.abs(m.lean.v) < .5) m.lean.v = 0 } r.lean = m.lean.x } else if (m.lean.v && !r.car) { m.lean.to(STAND, 9, .16, dt); m.st = (m.lean.x - STAND) * 1.5; if (Math.abs(m.lean.v) < .05 && Math.abs(m.lean.x - STAND) < .01) { m.lean.set(STAND); m.st = 0 } r.lean = m.lean.x }
      this.hs(m); this.show(m, dt); r.g.updateMatrix(); m.mat.copy(r.g.matrix); if (m.slot) { m.slot.x = r.x; m.slot.y = r.g.position.y; m.slot.z = r.z } if (m.dress?.parent === this.scene) m.mat.decompose(m.dress.position, m.dress.quaternion, m.dress.scale); if (v < .05 && (!m.tip ? !m.lean.v || r.car : m.lean.x === m.tip && !m.lean.v)) { this.slack.splice(i, 1); m.lean.v = 0; this.rest(m) }
    }
  }
  /** A sliding vehicle hands its swing on to the next one. */
  private pass(m: Mind) {
    const r = m.r; for (const q of this.list) { if (q === m || Math.abs(q.r.x - r.x) > 4 || Math.abs(q.r.z - r.z) > 4) continue; for (const c of m.lumps) for (const l of q.lumps) if (this.apart(c.x, c.z, c.r, l)) {
      const nx = HIT.x, nz = HIT.z, n = (m.vx - q.vx) * nx + (m.vz - q.vz) * nz, wa = 1 / heft(m), wb = q.awake || q.r.driver ? 0 : 1 / heft(q); if (n >= 0) continue; r.x += nx * HIT.d; r.z += nz * HIT.d; this.circles(m); const j = (-1.1 * n) / (wa + wb); m.vx += nx * j * wa; m.vz += nz * j * wa
      if (wb) { q.vx -= nx * j * wb; q.vz -= nz * j * wb; this.loosen(q); if (!q.r.car && !q.tip && j * wb > .9) this.topple(q, -nx * Math.cos(q.r.heading) + nz * Math.sin(q.r.heading) > 0 ? -1 : 1) } } }
  }
  /** True once the next one has been hit. That is as soon as the handlebars meet: the closer they stand, the sooner. `now`: how far it has tipped from where it stood. */
  private domino(m: Mind, side: number, now: number) {
    const r = m.r, x = r.x + Math.cos(r.heading) * side * -.8, z = r.z + Math.sin(r.heading) * side * .8; for (const q of this.list) { if (q === m || q.r.car || q.tip || q.awake || Math.abs(q.r.x - x) > .5 || Math.abs(q.r.z - z) > .5) continue; const a = Math.cos(q.r.heading - r.heading); if (Math.abs(a) < .7) continue; if (now < clamp(Math.abs((q.r.x - r.x) * Math.cos(r.heading) - (q.r.z - r.z) * Math.sin(r.heading)) - .6, .12, .45)) return false; m.tip = side * .92; if (q.walls.length && q.walls[0].r > 0) { this.unwall(q); this.bare.push(q) } this.topple(q, side * Math.sign(a), clamp(Math.abs(m.lean.v) * .8, .9, 3)); this.onFall?.(q.r, clamp(Math.abs(m.lean.v) / 4), 'kena'); return true } return false
  }
  /** The person who just got off glides from the seat to the ground instead of jumping there. */
  private step(dt: number) {
    const o = this.off; if (!o) return; o.t += dt / .34; if (o.t >= 1 || o.p.sit) { this.off = null; if (!o.p.sit && o.last.equals(o.p.g.position)) o.p.g.position.copy(o.to); return } const e = smooth(0, 1, o.t), P = o.p.g.position; if (!o.last.equals(P)) o.to.copy(P)
    P.lerpVectors(o.from, o.to, e); P.y = lerp(o.from.y, o.to.y, e) + Math.sin(Math.PI * e) * .06; o.last.copy(P); o.p.bones.forEach((b, i) => { QT.copy(b.quaternion); b.quaternion.copy(o.q[i]).slerp(QT, e) })
  }
}
