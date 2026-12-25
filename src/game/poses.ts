import * as THREE from 'three'
import { Person } from '../people'
import { motor } from '../kendaraan/daftar'
import { support } from './fightposes'
import { Rng, V3, clamp, lerp, smooth, v3 } from '../util'

/* ------------------------------------------------------------------ *
 *  Extra movements on top of Person. Call after person.update(dt).    *
 *  All lengths are body units: 1 = one metre on a 1.72 m adult.       *
 *  x points outwards from the middle on both sides, y up, z forward.  *
 * ------------------------------------------------------------------ */
export type PoseName =
  | 'vault' | 'ride' | 'drive' | 'passenger' | 'mount' | 'dismount' | 'pull' | 'pulled'
  | 'stumble' | 'fall' | 'getUp' | 'handsUp' | 'point' | 'shout' | 'scared' | 'chase' | 'grab' | 'shove' | 'shoved' | 'struggle' | 'crouchWork'
  | 'lean' | 'serve' | 'wipe' | 'stir' | 'count' | 'phone' | 'yawn' | 'shutter'
  | 'look' | 'order' | 'payCash' | 'payPhone' | 'takeBag' | 'carryBag' | 'carryPlate' | 'carryGlass' | 'eat' | 'drink' | 'sitTalk'
export type PoseOpts = { /** 1 = normal pace */ speed?: number; /** swap left and right */ mirror?: boolean; /** a point in the scene; kept by reference, so it may move */ target?: V3 | null }
export type Prop = 'phone' | 'cash' | 'cloth' | 'spoon' | 'plate' | 'glass' | 'bag' | 'spatula' | 'parcel'
/** What a seated driver needs to know about the car, in the space the person sits in. */
export type Seat = { /** middle of the steering wheel, or null for a passenger */ wheel: V3 | null; r: number; /** how far the top of the wheel leans away, radians */ tilt: number; turn: number; /** floor under the heels, and how far ahead the pedals are */ floor: number; pedal: number; /** degrees */ recline: number
  /** -1 brake .. 1 gas */ gas: number; /** where the head points, degrees, left is positive */ yaw: number; pitch: number; phone: number; sing: number; tap: number; /** feet this much further to the left, metres (the wheel arch takes some room) */ side: number; /** leaning to the side in bends, degrees */ sway: number }

/** Where to stand so that mount, dismount, pull and pulled start or end without a jump. Distances in metres. */
export const STAND = {
  /** beside a scooter: to its left, level with the seat */ scooter: .52,
  /** pulling somebody out: sideways from the body of the car, ahead of the seat, and turned from the car's heading (towards the car) */ puller: { side: .44, ahead: -.46, turn: 58 * Math.PI / 180 },
  /** the person pulled out ends up here, facing away from the car */ pulled: { side: .95, ahead: .0, turn: -Math.PI / 2 },
}
/** Height for g.position.y so that somebody with sit = 1 rests on a seat whose top is at `top`. */
export const seatLift = (height: number, top: number) => top - .815 * height

const enum J { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR, ToL, ToR, FiL, FiR }
const THIGH = .41, SHIN = .41, SOLE = .085, UPPER = .28, FORE = .253, LEGS = THIGH + SHIN, D = Math.PI / 180, N = 21
const OFF = { spine: v3(0, .13, -.012), chest: v3(0, .175, -.01), neck: v3(0, .217, -.002), head: v3(0, .073, .03), knee: v3(0, -THIGH, 0), ankle: v3(0, -SHIN, 0) }, HIP = v3(.09, -.025, 0), /** where hips, back, chest, neck and head are in the body at rest */ REST5 = [v3(0, .93, 0), v3(0, 1.06, -.012), v3(0, 1.235, -.022), v3(0, 1.452, -.024), v3(0, 1.525, .006)], /** ends or begins on the ground */ LIES = new Set<PoseName>(['fall', 'getUp', 'pulled']), QS = new THREE.Quaternion(), QI = new THREE.Quaternion(), UPQ = v3(), MOUTH = v3(0, .022, .112)

/* ---- channels: one number each, so a whole pose is one row in a table ---- */
const TR = ['px', 'py', 'pz', 'hp', 'hy', 'hr', 'sp', 'sr', 'cp', 'cy', 'cr', 'np', 'ny', 'nr'] as const
/** v = how much of Person's own arm is replaced. a o t e w = angles as in people.ts, g = grip, u = shoulder up (cm). i = hand goes to a place: x y z, c = measured from the chest, m = at the mouth, q = at the target, f = where the fingers point, b = where the palm looks, r = keep that direction, p = elbow out (degrees). */
const AR = ['v', 'a', 'o', 't', 'e', 'w', 'g', 'u', 'i', 'x', 'y', 'z', 'c', 'm', 'q', 'fx', 'fy', 'fz', 'bx', 'by', 'bz', 'r', 'p'] as const
/** Feet: X Y Z = where the flat sole stands, P = toes up (degrees), W = toes out, S = knee out. */
const LG = ['X', 'Y', 'Z', 'P', 'W', 'S'] as const
type T1 = typeof TR[number]; type A1 = typeof AR[number]; type L1 = typeof LG[number]
type Spec = Partial<Record<T1 | A1 | L1 | `${A1 | L1}${'L' | 'R'}`, number>>
const AL = TR.length, ARR = AL + AR.length, LL = ARR + AR.length, LR = LL + LG.length, NC = LR + LG.length
const at = (n: string): number[] => { const i = (TR as readonly string[]).indexOf(n); if (i >= 0) return [i]; const s = n.slice(-1), two = n.length > 1 && (s === 'L' || s === 'R'), b = two ? n.slice(0, -1) : n, a = (AR as readonly string[]).indexOf(b), l = (LG as readonly string[]).indexOf(b), o = a >= 0 ? [AL + a, ARR + a] : [LL + l, LR + l]; return two ? [o[s === 'L' ? 0 : 1]] : o }
const A = Object.fromEntries(AR.map((n, i) => [n, i])) as Record<A1, number>, G = Object.fromEntries(LG.map((n, i) => [n, i])) as Record<L1, number>, C = Object.fromEntries(TR.map((n, i) => [n, i])) as Record<T1, number>
/** For movements that are worked out elsewhere (vault.ts): the channel numbers, and who fills them in for whom. */
export const CHAN = { C, A, G, AL, ARR, LL, LR }, moves = new WeakMap<Person, (c: Float32Array, dt: number) => void>()
const BASE = new Float32Array(NC); for (const [k, v] of Object.entries({ a: -3, o: 7.5, t: 8, e: 14, g: 26, x: .2, y: 1.1, z: .25, fz: 1, by: -1, r: 1, p: 20, X: .1, W: 6 })) for (const i of at(k)) BASE[i] = v

type Say = (t: number, T: number) => number
const WEIGHT = new Set([A.v, A.i, A.c, A.m, A.q, A.u])
export type Clip = {
  k: [number, Spec][]; /** starts again at the end */ loop?: boolean; /** trunk is set outright instead of added to what Person does */ own?: boolean; /** feet are placed by the clip */ feet?: boolean
  /** how much of Person's own head movement stays */ calm?: number; /** blend in, seconds */ in?: number; /** object in the left / right hand, with the seconds it is there */ L?: [Prop, number, number]; R?: [Prop, number, number]
  /** how far the mouth is open */ say?: Say; /** hands work on a surface: heights move with it */ top?: number; fn?: (p: Poser, c: Float32Array, t: number, dt: number) => void
}
type Baked = Clip & { T: number; t: Float32Array; v: Float32Array; m: Float32Array; n: number }
/** Values between keys follow a smooth curve that never overshoots; keys inherit whatever they leave out. */
function bake(c: Clip): Baked {
  const n = c.k.length, t = Float32Array.from(c.k, k => k[0]), v = new Float32Array(n * NC), m = new Float32Array(n * NC), set = new Uint8Array(NC), arm = [-1, -1]
  c.k.forEach(([, s], i) => {
    if (i) v.copyWithin(i * NC, (i - 1) * NC, i * NC); else v.set(BASE)
    for (const [k, q] of Object.entries(s)) for (const e of at(k)) { v[i * NC + e] = q!; if (e >= AL && e < LL) { const d = e < ARR ? 0 : 1, n = e - (d ? ARR : AL); if (n !== A.v && n !== A.u && arm[d] < 0) arm[d] = i } if (!set[e]) { set[e] = 1; if (e >= AL && e < LL && !WEIGHT.has((e - AL) % AR.length)) for (let b = 0; b < i; b++) v[b * NC + e] = q! } }
  })
  // an arm belongs to the clip from the moment it is first mentioned, unless the clip says otherwise
  for (const [d, o, l] of [[0, AL, 'L'], [1, ARR, 'R']] as const) if (arm[d] >= 0) for (let i = arm[d]; i < n && !('v' in c.k[i][1]) && !(`v${l}` in c.k[i][1]); i++) v[i * NC + o] = 1
  if (c.loop) v.copyWithin((n - 1) * NC, 0, NC)
  const slope = (i: number, e: number) => (v[(i + 1) * NC + e] - v[i * NC + e]) / Math.max(1e-4, t[i + 1] - t[i])
  for (let i = 0; i < n; i++) for (let e = 0; e < NC; e++) { const a = i ? slope(i - 1, e) : c.loop ? slope(n - 2, e) : 0, b = i < n - 1 ? slope(i, e) : c.loop ? slope(0, e) : 0; m[i * NC + e] = a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.min(Math.abs(a), Math.abs(b))) }
  return { ...c, T: t[n - 1], t, v, m, n }
}
/** The head leads, the trunk follows, arms and then hands come last: no part starts or stops with the others. */
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i), LATE = new Set(['w', 'g', 'fx', 'fy', 'fz', 'bx', 'by', 'bz'].flatMap(at))
const GROUPS: [number, number[]][] = [[.05, [C.np, C.ny, C.nr]], [0, range(0, AL).filter(i => i < C.np)], [-.035, range(AL, LL).filter(i => !LATE.has(i))], [-.06, [...LATE]], [0, range(LL, NC)]]
function read(b: Baked, t: number, o: Float32Array) {
  for (const [lead, list] of GROUPS) {
    let q = t + lead; if (b.loop) { q %= b.T; if (q < 0) q += b.T } else q = clamp(q, 0, b.T); let i = 0; while (i < b.n - 2 && b.t[i + 1] <= q) i++
    const h = b.t[i + 1] - b.t[i] || 1, u = clamp((q - b.t[i]) / h), u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, c = (u3 - 2 * u2 + u) * h, d = 3 * u2 - 2 * u3, f = (u3 - u2) * h, P = i * NC, Q = P + NC
    for (const e of list) o[e] = a * b.v[P + e] + c * b.m[P + e] + d * b.v[Q + e] + f * b.m[Q + e]
  }
}
/** Hand at a place: x, y, z, where the fingers point, where the palm looks. */
const hand = (s: 'L' | 'R' | '', x: number, y: number, z: number, f?: [number, number, number], b?: [number, number, number], o: Spec = {}): Spec => { const q: Record<string, number> = { i: 1, x, y, z }; if (f) Object.assign(q, { fx: f[0], fy: f[1], fz: f[2] }); if (b) Object.assign(q, { bx: b[0], by: b[1], bz: b[2] }); return { ...Object.fromEntries(Object.entries(q).map(([k, v]) => [k + s, v])), ...o } }
/** Slow wandering number between -1 and 1. */
const drift = (t: number, s: number) => Math.sin(t * .83 + s) * .5 + Math.sin(t * 1.37 + s * 2.3) * .3 + Math.sin(t * 2.21 + s * 4.1) * .2
const hump = (t: number, a: number, b: number, e = .12) => smooth(a, a + e, t) * smooth(b, b - e, t)
const TOP = .92

/* ------------------------------------------------------------------ *
 *  The movements. Seconds, degrees, body units.                       *
 * ------------------------------------------------------------------ */
const CLIPS: Record<PoseName, Clip> = {
  vault: { own: true, feet: true, in: .09, k: [[0, { v: 1 }], [9, {}]], fn: (p, c, _t, dt) => moves.get(p.p)?.(c, dt) },
  /* ---- vehicles ---- */
  ride: { own: true, feet: true, in: .25, k: [[0, { v: 1, i: 1 }], [1, {}]], fn: (p, c, _t, dt) => p.riding(c, dt) },
  drive: { own: true, feet: true, in: .25, k: [[0, { v: 1, i: 1 }], [1, {}]], fn: (p, c, _t, dt) => p.driving(c, dt) },
  passenger: { own: true, feet: true, in: .25, k: [[0, { v: 1, i: 1 }], [1, {}]], fn: (p, c, _t, dt) => p.driving(c, dt) },
  mount: { own: true, feet: true, in: .22, k: [[0, {}], [1.55, {}]], fn: (p, c, t) => p.mounting(c, t / 1.55) },
  dismount: { own: true, feet: true, in: .12, k: [[0, {}], [1.35, {}]], fn: (p, c, t) => p.mounting(c, 1 - t / 1.35) },

  /* ---- trouble ---- */
  pull: { feet: true, in: .16, calm: .2, k: [
    [0, { X: .12, Z: 0, ZR: -.04, ...hand('', .13, 1.15, .28, [0, .1, 1], [-.5, -.8, 0]), g: 20 }],
    [.3, { pz: .12, py: -.06, hp: 10, sp: 13, cp: 8, np: -18, z: .5, y: 1.2, q: .9, g: 10, ZL: .24, PR: -16 }],
    [.42, { q: 1, g: 84, py: -.08, sp: 15 }],
    [.58, { pz: .14, py: -.11, u: 1, ny: 6 }], // take hold, sink into the legs
    [.84, { pz: .0, py: -.13, hp: -2, sp: -4, cp: -2, np: 2, cy: -8, q: .95, ZL: .22, PR: 0, ZR: -.06 }],
    [1.04, { pz: -.14, py: -.13, hp: -7, sp: -8, cy: -20, hy: -14, YR: .06, ZR: -.24, XR: .2, q: .75 }],
    [1.24, { pz: -.18, py: -.1, hy: -32, cy: -30, sp: 3, cp: 2, ny: -10, q: .2, x: .16, y: 1.12, z: .4, g: 60, YR: 0, ZR: -.4, XR: .24, WR: 36, ZL: .14, PL: 6 }], // turn and throw to the side
    [1.42, { pz: -.16, hy: -28, cy: -38, sp: 12, cp: 6, np: 0, q: 0, x: .24, y: 1.1, z: .42, g: 8, PL: 0 }],
    [1.8, { pz: -.12, py: -.05, hy: -18, cy: -14, ny: -16, sp: 7, cp: 4, i: .3, v: .7, g: 24 }], [2.0, { YL: .05, ZL: .04 }],
    [2.4, { pz: 0, py: 0, hy: 0, cy: 0, hp: 0, sp: 2, cp: 1, ny: 0, i: 0, v: 0, X: .11, Y: 0, Z: 0, W: 8 }]] },
  pulled: { own: true, feet: true, in: .1, k: [[0, {}], [2.15, {}]], fn: (p, c, t) => p.dragged(c, t), say: t => hump(t, .3, 1.5) * .7 },
  stumble: { feet: true, in: .07, calm: .5, k: [
    [0, { a: -3, o: 14, e: 20 }],
    [.13, { pz: .08, py: -.05, hp: 12, sp: 12, cp: 8, np: -14, aL: 50, oL: 40, aR: -20, oR: 52, e: 34, g: 8, u: 2, ZL: .02, PL: -30, ZR: 0 }],
    [.3, { pz: .17, py: -.13, hp: 20, sp: 20, cp: 12, np: -26, hr: 5, cy: 14, aL: 74, oL: 46, aR: 14, oR: 78, eL: 20, eR: 26, YL: .1, ZL: .22, PL: 6 }],
    [.43, { pz: .22, py: -.2, hp: 22, sp: 22, YL: 0, ZL: .38, PL: 0, PR: -40, hr: -4, cy: -4, oL: 66, aR: 52, oR: 50 }],
    [.62, { pz: .22, py: -.17, hp: 14, sp: 16, YR: .09, ZR: .18, PR: -14, hr: -5, cy: -16, sr: -5, aL: 26, oL: 58, aR: 62, oR: 44 }],
    [.78, { pz: .17, py: -.1, hp: 6, sp: 10, cp: 6, np: -10, YR: 0, ZR: .2, PR: 0, XR: .15, cy: -4, aL: 14, oL: 34, aR: 30, oR: 30 }],
    [1.02, { pz: .1, py: -.04, hp: 0, sp: 4, cp: 4, np: 4, YL: .05, ZL: .12, PL: -14, hr: 0, sr: 0, cy: 0, aL: 4, oL: 18, aR: 10, oR: 16, e: 22, g: 24, u: 0 }],
    [1.2, { YL: 0, ZL: .02, PL: 0, pz: .05, YR: .035, ZR: .08 }], [1.45, { pz: 0, py: 0, sp: 0, cp: 0, np: 0, v: 0, Y: 0, Z: 0, X: .1 }]] },
  fall: { own: true, feet: true, in: .08, say: t => hump(t, .1, .75), k: [
    [0, { sp: 2, cp: 3, a: 0, o: 12, e: 20, W: 8, i: 0, ...hand('', .2, .6, .5, [.1, 0, 1], [0, -1, 0], { i: 0 }) }],
    [.14, { pz: .06, py: -.03, hp: 14, sp: 10, cp: 6, np: -10, aL: 40, aR: 66, o: 34, e: 34, g: 6, u: 2.5, YR: .08, ZR: -.12, PR: -34 }],
    [.34, { pz: .2, py: -.24, hp: 38, sp: 16, cp: 8, np: -30, a: 88, o: 26, e: 26, ZR: -.3, YR: .1, PR: -58, ZL: -.05, PL: -46, YL: 0, S: 6 }],
    [.52, { pz: .24, py: -.55, hp: 56, sp: 12, cp: 4, np: -36, i: 1, x: .23, y: .13, z: .84, u: 1, ZR: -.58, YR: .01, PR: -78, ZL: -.5, YL: .01, PL: -76 }], // knees and hands take it
    [.68, { pz: .26, py: -.76, hp: 78, sp: 6, cp: 0, np: -40, x: .27, y: .07, z: .74, p: 70, u: 3, YR: .06, ZR: -.73, PR: -84, ZL: -.69, PL: -84, YL: .03 }],
    [.82, { pz: .27, py: -.815, hp: 86, sp: -4, cp: -6, np: -26, y: .078, z: .72, fy: .1, YR: .03, ZR: -.74, YL: .03, ZL: -.72 }],
    [1.05, { py: -.805, hp: 87, sp: -2, cp: -4, np: -14, ny: 26, z: .7, g: 20, hr: 3 }],
    [1.5, { np: -8, ny: 34, z: .69, XL: .16, XR: .12 }]], fn: (_p, c, t) => { const h = smooth(1.2, 1.7, t); c[C.cp] += Math.sin(t * 3.2) * 1.4 * h; c[C.np] += Math.sin(t * 1.1) * 3 * h } },
  getUp: { own: true, feet: true, in: .18, k: [
    [0, { pz: .27, py: -.805, hp: 87, sp: -2, cp: -4, np: -10, ny: 22, ...hand('', .27, .078, .69, [.1, .1, 1], [0, -1, 0]), p: 70, g: 14, u: 3, Z: -.73, Y: .03, P: -84, X: .14 }],
    [.3, { np: -34, ny: 4, sp: -6, x: .25, z: .66 }],
    [.72, { py: -.6, pz: .17, hp: 68, sp: -2, cp: 2, np: -46, ny: 0, z: .66, x: .22, u: 1, p: 40, Z: -.71 }], // push up, then the knees come under
    [1.1, { py: -.46, pz: -.02, hp: 62, sp: 12, cp: 8, np: -46, z: .55, ZL: -.5, ZR: -.58, PL: -74, PR: -76, X: .12 }],
    [1.42, { py: -.45, pz: -.08, hp: 42, sp: 16, cp: 10, np: -32, yR: .14, zR: .44, xR: .2, ZL: -.02, YL: .1, XL: .14, PL: -10, SL: 10, ...hand('L', .13, .56, .26, [-.2, -.3, 1], [0, -1, 0]) }],
    [1.62, { ZL: .14, YL: 0, PL: 0, py: -.44, hp: 30, yL: .53, zL: .27, iR: .1, aR: 26, oR: 20, eR: 30, gR: 26 }],
    [1.95, { py: -.27, pz: .06, hp: 34, sp: 14, cp: 8, np: -26, yL: .63, zL: .3, iR: 0, aR: 20, oR: 24, eR: 24, vR: 1, ZR: -.42, PR: -56 }],
    [2.25, { py: -.12, pz: .07, hp: 20, sp: 12, cp: 6, np: -12, iL: .3, aL: 6, oL: 14, eL: 26, YR: .05, ZR: -.06, PR: -20 }],
    [2.5, { py: -.03, pz: .05, hp: 6, sp: 8, cp: 6, np: 6, i: 0, a: 4, o: 10, e: 20, YR: 0, ZR: .03, PR: 0, u: 0 }],
    [2.95, { py: 0, pz: 0, hp: 1, sp: 2, cp: 3, np: -3, a: -3, o: 7.5, e: 14, g: 26, Z: 0, X: .1, S: 0 }]] },
  handsUp: { in: .1, calm: .35, say: t => hump(t, .1, .5) * .35, k: [
    [0, { ...hand('', .25, 1.02, .22, [0, .4, 1], [-.3, -1, .1]), p: 25, g: 30 }],
    [.13, { sp: -5, cp: -5, np: -2, pz: -.035, py: -.03, u: 3, y: 1.14, z: .27, fy: 1, fz: .4, by: -.2, bz: 1, g: 10 }],
    [.42, { x: .37, y: 1.66, z: .1, fx: .12, fz: .05, by: 0, bx: 0, p: 66, g: 5, u: 2.6 }], [.58, { x: .355, y: 1.61, z: .13, sp: -1, cp: -2, py: -.045 }], [.85, { y: 1.625, yR: 1.605, xR: .37 }]],
    fn: (p, c, t) => { const n = Math.sin(t * 47 + p.seed) * .0025 + Math.sin(t * 31) * .002; for (const o of [AL, ARR]) { c[o + A.y] += n + drift(t, p.seed + o) * .012; c[o + A.x] += drift(t * .8, o) * .01 } c[C.ny] += drift(t * .7, p.seed) * 14; c[C.py] += Math.sin(t * 2.6) * .003 } },
  point: { loop: true, in: .16, calm: .15, k: [ // z = how far the arm is stretched, 0..1
    [0, { ...hand('R', 0, 0, .75, [0, 0, 1], [-.4, -.9, 0]), gR: 10, uR: 1, cy: 4, sp: 3 }], [.12, { zR: .45, cy: -8, sp: -2, cp: -2, uR: 2 }], [.25, { zR: 1, cy: 12, sp: 8, cp: 4, np: -8, uR: 2.4 }], [.42, { zR: .93 }], [.62, { zR: .97 }], [.76, { zR: .62, cy: 0, sp: 3 }], [.9, { zR: 1, cy: 11, sp: 9 }], [1.5, { zR: .95, cy: 8, sp: 5, cp: 2 }], [2.3, { zR: .8, cy: 5 }], [2.6, {}]],
    fn: (p, c) => { const T = p.aim(0, 1.3, 3), a = Math.atan2(T.x, T.z) / D, y = clamp(a, -75, 75), e = c[ARR + A.z], dx = T.x + .16, dy = clamp(T.y - 1.38, -1.2, 1.2), L = Math.hypot(dx, dy, T.z) || 1, l = .16 + .36 * e; c[C.hy] += y * .12; c[C.cy] += y * .42; c[C.ny] += y * .42; c[ARR + A.x] = .16 - (dx / L) * l; c[ARR + A.y] = 1.38 + (dy / L) * l + .02; c[ARR + A.z] = (T.z / L) * l; c[ARR + A.fx] = -dx / L; c[ARR + A.fy] = dy / L; c[ARR + A.fz] = T.z / L } },
  shout: { loop: true, in: .2, calm: .3, say: t => hump(t, .3, .72, .06) * .9 + hump(t, .8, 1.45, .08), k: [
    [0, { ...hand('L', .135, .235, .18, [-.12, 1, .12], [-.75, 0, .4]), cL: 1, gL: 24, pL: 26, vR: 1, aR: -6, oR: 14, eR: 26, gR: 50 }],
    [.24, { sp: -3, cp: -8, np: -7, pz: -.02, u: 1.6, eR: 34 }], [.4, { sp: 7, cp: 9, np: -20, pz: .03, u: .4, aR: -20, eR: 20, gR: 66 }], [.74, { sp: 5, cp: 4, np: -12 }], [.86, { sp: 9, cp: 11, np: -23, pz: .035, aR: -24 }], [1.4, { sp: 6, cp: 7, np: -16, aR: -12, eR: 26 }], [1.75, { sp: 1, cp: 2, np: -4, pz: 0 }], [2.3, {}]] },
  scared: { loop: true, in: .22, calm: .2, k: [[0, { v: .9, g: 10, u: 2.6 }], [2.7, {}]], say: (t, T) => .25 + .3 * smooth(-.2, .5, Math.sin((t / T) * 12)), fn: (p, c, t) => p.panic(c, t) },
  chase: { loop: true, in: .22, calm: .1, k: [[0, { v: 1, i: 1 }], [2.4, {}]], fn: (p, c, t) => p.hunting(c, t) },
  grab: { in: .1, calm: .15, k: [
    [0, { ...hand('', .13, 1.18, .26, [0, .1, 1], [-.75, -.6, 0]), g: 18 }], [.1, { pz: -.03, sp: -3, z: .2, u: 1.5 }], [.27, { pz: .1, py: -.05, hp: 6, sp: 13, cp: 7, np: -14, z: .5, y: 1.22, q: .95, g: 6 }], [.36, { q: 1, g: 82 }], [.58, { pz: -.02, py: -.06, hp: -2, sp: 0, cp: 2, np: -4, z: .33, q: .72 }], [.85, { q: .8, z: .36 }]],
    fn: (_p, c, t) => { const h = smooth(.7, 1.1, t), s = Math.sin(t * 7.3) + .6 * Math.sin(t * 11.9 + 1); c[C.pz] += s * .012 * h; c[C.cy] += Math.sin(t * 5.1) * 5 * h; c[C.sp] += s * 1.6 * h } },
  shove: { feet: true, in: .08, calm: .15, k: [ // hands are placed from the chest
    [0, { ...hand('', .16, -.06, .24, [0, .6, .8], [0, -.4, 1]), c: 1, g: 20 }],
    [.17, { pz: -.07, py: -.04, sp: -7, cp: -4, np: 6, x: .17, y: .02, z: .17, fy: 1, fz: .2, by: 0, bz: 1, u: 1.6, g: 8, YL: .05, ZL: .04, PR: 0 }],
    [.31, { pz: .13, py: -.06, hp: 7, sp: 9, cp: 5, np: -13, x: .11, y: .09, z: .46, u: .4, YL: 0, ZL: .27, PL: 0, PR: -26 }],
    [.42, { pz: .17, sp: 12, z: .52 }], [.6, { pz: .13, sp: 9, cp: 4, np: -9, z: .4, y: -.02, g: 18 }],
    [.82, { pz: .04, py: -.02, hp: 2, sp: 4, cp: 2, np: -2, i: .3, v: .7, YL: .05, ZL: .12, PR: -6, PL: -12 }], [1.12, { pz: 0, py: 0, hp: 0, sp: 0, cp: 0, np: 0, i: 0, v: 0, Y: 0, Z: 0, P: 0 }]] },
  shoved: { feet: true, in: .05, calm: .3, say: t => hump(t, .02, .45, .06) * .6, k: [
    [0, {}], [.09, { pz: -.05, sp: -10, cp: -12, np: 20, hp: -4, v: 1, a: 38, o: 24, e: 24, g: 10, u: 2 }],
    [.24, { pz: -.17, py: -.05, hp: -10, sp: -8, cp: -6, np: 14, a: 52, o: 52, e: 22, YR: .07, ZR: -.2, PR: -20, PL: 12 }], [.36, { pz: -.24, py: -.1, YR: 0, ZR: -.36, PR: 0, PL: 16, cy: -10, aL: 20, oL: 70, aR: 58, oR: 50 }],
    [.54, { pz: -.27, py: -.11, hp: 2, sp: 8, cp: 4, np: -2, YL: .07, ZL: -.18, PL: -8, cy: 6, a: 20, o: 44 }], [.68, { YL: 0, ZL: -.24, PL: 0, pz: -.23, sp: 13, cp: 7, np: -8 }],
    [.95, { pz: -.14, py: -.04, sp: 8, a: 6, o: 20, YR: .045, ZR: -.14 }], [1.1, { YR: 0, ZR: -.02, pz: -.07 }], [1.25, { YL: .04, ZL: -.09 }], [1.45, { pz: 0, py: 0, hp: 0, sp: 0, cp: 0, np: 0, cy: 0, v: 0, Y: 0, Z: 0 }]] },
  struggle: { loop: true, in: .14, calm: .2, say: (t, T) => .3 + .5 * hump(t % (T / 2), .1, .5), k: [
    [0, { ...hand('', .2, 1.16, .28, [-.3, .2, 1], [-.8, -.4, 0]), g: 80, py: -.05, sp: 4 }],
    [.2, { px: .05, cy: 20, hy: 10, hr: 4, sr: 7, sp: 10, np: -4, ny: -16, xL: .26, zL: .1, yL: 1.05, xR: .08, zR: .4, yR: 1.24, u: 1 }], [.36, { px: .055, cy: 15, sp: 13, zR: .36 }],
    [.62, { px: -.04, cy: -20, hy: -8, hr: -3, sr: -7, sp: -2, np: 4, ny: 14, xL: .1, zL: .42, yL: 1.2, xR: .27, zR: .12, yR: 1.04 }], [.74, { px: -.05, cy: -24, sp: -5 }],
    [.98, { px: .02, pz: -.06, py: -.09, cy: 6, sp: 17, cp: 8, xL: .2, zL: .22, xR: .2, zR: .3, y: 1.0, ny: 0 }], [1.32, {}]] },
  crouchWork: { own: true, feet: true, in: .34, loop: true, k: [
    [0, { py: -.47, pz: -.06, hp: 14, sp: 18, cp: 10, np: -8, X: .13, ZL: .24, ZR: -.32, YR: .012, PR: -74, SL: 10, SR: 8, W: 8, ...hand('', .09, .66, .42, [-.2, .25, 1], [-.75, -.5, 0]), g: 46, p: 24 }],
    [.35, { yR: .7, zR: .44, gR: 62 }], [.62, { yR: .67, xR: .07, zR: .43 }], [.95, { yR: .71, zR: .445, sp: 21, np: -4 }], [1.3, { yL: .62, xL: .1, gL: 30, yR: .68 }], [1.7, { yL: .68, zL: .44, gL: 58, sr: 3 }], [2.2, { xR: .11, yR: .64, zR: .4, gR: 30 }], [2.6, { yR: .7, zR: .44, gR: 60, sr: 0 }],
    [3.0, { sp: 16, np: -10 }], [3.35, { sp: 9, cp: 5, np: -16, ny: 52, cy: 14, zR: .4, zL: .4 }], [3.9, { ny: 58 }], [4.25, { ny: -38, cy: -10 }], [4.7, { ny: -44 }], [5.1, { ny: 0, cy: 0, np: -6, sp: 18, cp: 10 }], [5.6, {}]],
    fn: (p, c) => { if (!p.target) return; const T = p.aim(0, .7, .5), y = clamp(T.y, .38, 1.02) - .7, z = clamp(T.z - .52, -.12, .14); for (const o of [AL, ARR]) { c[o + A.y] += y; c[o + A.z] += z } c[C.sp] -= y * 26; c[C.np] -= y * 20 } },

  /* ---- shop work ---- */
  lean: { loop: true, in: .5, calm: .9, top: TOP, k: [
    [0, { pz: -.13, py: -.012, hp: 9, sp: 9, cp: 5, np: -16, hr: 2.4, sr: -2, ...hand('', .27, TOP + .045, .3, [.35, -.12, 1], [0, -1, 0]), p: 34, g: 8, u: 1.6 }],
    [1.8, { hr: 3, px: .012 }], [2.4, { gR: 22 }], [2.55, { gR: 6 }], [2.7, { gR: 22 }], [2.85, { gR: 7 }], [4.2, { hr: -2.6, sr: 2, px: -.014, cy: -5, ny: 12 }], [6.2, { cy: -3, ny: 4, uL: 2 }], [7.4, { hr: 0, sr: 0, sp: 11, cp: 7, np: -22, cy: 0, ny: 0 }], [8.6, { sp: 9, uL: 1.6 }], [9.6, {}]] },
  serve: { in: .22, calm: .4, top: TOP, R: ['parcel', .52, 1.78], k: [
    [0, { ...hand('', .2, 1.02, .24, [-.1, 0, 1], [-.9, -.4, 0]), g: 26 }], [.34, { cy: -26, hy: -8, sp: 9, cp: 5, ny: -14, np: 12, xR: .36, yR: 1.0, zR: .27, gR: 12, xL: .1, yL: 1.03, zL: .3 }], [.5, { yR: .985, gR: 60 }], [.62, { sp: 8, yR: 1.03 }],
    [1.0, { cy: 0, hy: 0, sp: 0, cp: 0, ny: 0, np: 2, xR: .05, yR: 1.13, zR: .27, xL: .055, yL: 1.075, zL: .19, bxR: -.3, byR: 1, bxL: -.2, byL: 1, gL: 26 }], [1.38, { pz: .04, sp: 9, cp: 7, np: 4, zR: .5, yR: 1.12, zL: .33, yL: 1.09 }], [1.72, { sp: 11, np: 8, gR: 50 }], [1.86, { gR: 8, sp: 9 }], [2.15, { pz: 0, sp: 1, cp: 0, np: -2, zR: .28, yR: 1.05, xR: .16, zL: .2, xL: .16, i: .6, v: .9 }], [2.5, { sp: 0, np: 0, v: 0, i: 0 }]] },
  wipe: { loop: true, in: .32, calm: .45, top: TOP, R: ['cloth', 0, 99], k: [
    [0, { pz: -.05, hp: 6, sp: 12, cp: 8, np: 6, ...hand('L', .3, TOP + .045, .27, [.3, -.1, 1], [0, -1, 0]), gL: 14, pL: 30, ...hand('R', .34, TOP + .04, .33, [-.25, -.05, 1], [0, -1, 0]), gR: 10, pR: 30 }],
    [.3, { xR: .2, zR: .46, sp: 15, cy: -3, px: .006 }], [.55, { xR: -.02, zR: .44, cy: 8, sp: 14 }], [.78, { xR: .02, zR: .32, sp: 11, cy: 5 }], [1.06, { xR: .24, zR: .31, cy: -4 }], [1.28, { xR: .3, zR: .42, sp: 14 }], [1.5, { xR: .1, zR: .5, sp: 17, cy: 2 }], [1.75, { xR: -.03, zR: .4, cy: 9 }], [2.1, { xR: .14, zR: .3, sp: 11, cy: 0 }], [2.35, {}]] },
  stir: { loop: true, in: .3, calm: .3, top: TOP, R: ['spatula', 0, 99], k: [
    [0, { pz: -.02, sp: 5, cp: 5, np: 15, ...hand('L', .23, TOP + .13, .3, [-.35, -.05, 1], [-.6, -.8, 0]), gL: 84, pL: 40, ...hand('R', .13, TOP + .2, .33, [-.2, -.55, 1], [-.9, -.3, 0]), gR: 84, pR: 42 }], [4.4, {}]],
    fn: (_p, c, t) => { // quick circles, then a toss of the pan
      const h = 1 - hump(t, 3.0, 4.0, .2), a = t * 9.4 + Math.sin(t * 2.1) * .6; c[ARR + A.x] += Math.cos(a) * .04 * h; c[ARR + A.z] += Math.sin(a) * .045 * h; c[ARR + A.y] += Math.sin(a * 2 + 1) * .012 * h + (1 - h) * .05; c[C.cy] += Math.cos(a) * 1.4 * h; c[C.sp] += Math.sin(a) * .7 * h
      for (const s of [3.15, 3.52]) { const u = clamp((t - s) / .34), k = Math.sin(u * Math.PI), f = Math.sin(u * Math.PI * 2); c[AL + A.z] += f * .055; c[AL + A.y] += k * .05; c[AL + A.fy] += f * .35; c[C.pz] += f * .012; c[C.sp] -= k * 2.5; c[C.np] -= k * 5 } } },
  count: { loop: true, in: .3, calm: .2, L: ['cash', 0, 99], k: [
    [0, { sp: 2, cp: 5, np: 21, ...hand('L', .055, 1.115, .25, [-.62, .22, .75], [-.35, .85, -.4]), gL: 36, pL: 12, ...hand('R', .05, 1.135, .275, [-.75, .1, .65], [-.35, -.85, .2]), gR: 30, pR: 16 }], [5.4, {}]],
    fn: (_p, c, t) => { const h = smooth(0, .25, t) * smooth(3.95, 3.75, t), q = (t * 2.5) % 1, k = Math.sin(smooth(0, .75, q) * Math.PI) * h; c[ARR + A.x] += k * .05; c[ARR + A.y] += k * .018; c[ARR + A.g] += k * 26; c[AL + A.g] -= k * 5; c[C.nr] += Math.sin(t * 1.3) * 2; const e = hump(t, 4.0, 5.1, .2), n = Math.abs(Math.sin((t - 4.1) * 8)) * e; c[C.np] -= e * 15; c[C.ny] += e * 9; c[AL + A.y] -= n * .025 - e * .02; c[ARR + A.y] -= e * .01 } },
  phone: { loop: true, in: .35, calm: .1, R: ['phone', 0, 99], k: [
    [0, { sp: 1, cp: 6, np: 21, ...hand('R', .06, 1.13, .235, [-.28, .72, .62], [-.12, .62, -.78]), gR: 30, pR: 8, ...hand('L', .06, 1.06, .16, [-.8, .1, .5], [-.1, .5, -.8]), gL: 24, pL: 10 }], [1.1, { np: 22, nr: 2 }], [1.35, { yR: 1.138, gR: 34 }], [1.55, { yR: 1.13, gR: 30 }], [2.7, { cp: 7, nr: -2 }], [3.0, { yR: 1.137 }], [3.2, { yR: 1.13 }], [4.6, { nr: 1 }], [4.95, { np: -2, ny: 18, cp: 3 }], [5.9, { np: -3, ny: 24 }], [6.3, { np: 20, ny: 0, cp: 6, nr: 0 }], [7.6, {}]],
    fn: (_p, c, t) => { c[ARR + A.g] += Math.max(0, Math.sin(t * 4.1)) ** 6 * 7; c[ARR + A.x] += Math.sin(t * .9) * .004 } },
  yawn: { in: .35, calm: .25, say: t => smooth(.5, 1.5, t) * smooth(2.75, 2.35, t) * 1.05, k: [
    [0, {}], [.55, { cp: -3, np: -5, vR: .8, ...hand('R', .16, 1.3, .22, [-.3, .8, .3], [-.3, .1, -.9]), uL: 1, vL: .6, aL: -6, oL: 18, eL: 20 }], [1.25, { sp: -5, cp: -9, np: -17, u: 3, mR: 1, vR: 1, gR: 14, fxR: -.75, fyR: .62, fzR: .1, bxR: -.1, byR: .1, bzR: -1, pR: 38, vL: 1, aL: -22, oL: 34, eL: 12, gL: 58, py: .006 }], [2.15, { sp: -6, cp: -11, np: -20, nr: 6, u: 3.6, aL: -30, oL: 42, eL: 5 }], [2.6, { sp: 2, cp: 3, np: 4, nr: 0, u: .5, aL: -8, oL: 14, eL: 20, gL: 26 }], [2.95, { mR: 0, yR: 1.05, zR: .2, vR: .6, vL: .3 }], [3.4, { sp: 0, cp: 0, np: 0, u: 0, v: 0, iR: 0 }]] },
  shutter: { feet: true, in: .3, calm: .1, k: [
    [0, { ...hand('', .22, 1.25, .26, [0, .8, .5], [0, 0, 1]), g: 14, np: -14 }], [.45, { py: .012, sp: -4, cp: -6, np: -30, x: .23, y: 1.9, z: .23, fy: 1, fz: .15, g: 10, P: -14 }], [.66, { y: 1.93, g: 82, P: -18 }], [.84, { y: 1.9, py: -.02, P: 0, sp: 0 }], // it sticks, then comes
    [1.0, { y: 1.8, py: -.05, sp: 4, cp: 2, np: -16, u: -1 }], [1.32, { y: 1.3, z: .29, py: -.08, sp: 10, cp: 6, np: 0, fy: .2, fz: 1, by: -1, bz: .3, p: 40 }], [1.62, { y: .82, z: .32, py: -.2, pz: -.1, hp: 20, sp: 18, cp: 10, np: -4 }], [1.95, { y: .28, z: .33, py: -.42, pz: -.17, hp: 38, sp: 22, cp: 12, np: -22, S: 12, X: .15, PL: -6, PR: -14 }], [2.12, { y: .2, py: -.44 }], [2.3, { y: .235, py: -.42, g: 30 }],
    [2.75, { py: -.1, pz: -.05, hp: 12, sp: 10, cp: 6, np: -4, y: .8, z: .3, P: 0, S: 0, g: 16 }], [3.05, { py: 0, pz: 0, hp: 0, sp: 2, cp: 3, np: 6, x: .05, y: 1.06, z: .27, fx: -.2, fy: .2, bx: -1, by: 0, bz: 0, p: 20, X: .11 }], [3.2, { yL: 1.1, yR: 1.02 }], [3.32, { yL: 1.02, yR: 1.1 }], [3.45, { yL: 1.1, yR: 1.02 }], [3.7, { v: .5, i: .4 }], [4.0, { v: 0, i: 0, sp: 0, cp: 0, np: 0 }]] },

  /* ---- customers ---- */
  look: { loop: true, in: .4, calm: .3, k: [
    [0, { sp: 5, cp: 4, np: 8, ...hand('L', .05, 1.05, .16, [-.9, .1, .3], [0, .5, -.8]), gL: 34, ...hand('R', .07, 1.27, .17, [-.25, 1, .2], [-.3, .15, -.9]), gR: 46, pR: 6 }], [.8, { ny: 20, np: 11, cy: 6 }], [1.7, { ny: 26, np: 13 }], [2.3, { ny: -16, np: 12, cy: -6, sp: 9 }], [3.1, { ny: -20, np: 15, sp: 11 }],
    [3.6, { ...hand('R', .16, 1.08, .44, [-.05, -.1, 1], [-.5, -.8, 0]), gR: 12, sp: 13, cp: 7, ny: -8, np: 10 }], [3.85, { gR: 50, zR: .47 }], [4.35, { yR: 1.2, zR: .3, xR: .08, bxR: -.2, byR: .7, bzR: -.6, sp: 5, np: 16, ny: 0 }], [5.1, { yR: 1.21, nr: 5 }], [5.5, { yR: 1.08, xR: .15, zR: .45, byR: -.8, bzR: 0, sp: 12, nr: 0 }], [5.7, { gR: 12 }], [6.3, { ...hand('R', .07, 1.27, .17, [-.25, 1, .2], [-.3, .15, -.9]), gR: 46, sp: 5, np: 8 }], [7, {}]] },
  order: { loop: true, in: .3, calm: .35, say: (t, T) => (t < T * .72 ? .35 * Math.max(0, Math.sin(t * 11) + Math.sin(t * 7.3) * .6) : 0), k: [
    [0, { sp: 3, cp: 2, ...hand('R', .14, 1.14, .3, [-.1, .35, 1], [-.6, -.4, 0]), gR: 26 }], [.3, { ...hand('R', .1, 1.3, .46, [-.1, .25, 1], [-.5, -.8, 0]), gR: 8, sp: 6, np: -8, ny: 6 }], [.55, { yR: 1.27, zR: .42 }], [.75, { yR: 1.32, zR: .47, xR: .02, ny: 10 }], [1.25, { yR: 1.2, zR: .36, xR: .1, np: 0, ny: 0, bxR: -.7, byR: .7 }], [1.6, { yR: 1.23, sp: 3, gR: 20 }], [1.85, { yR: 1.16 }], [2.15, { yR: 1.2, np: 7 }], [2.4, { np: -2 }], [2.65, { np: 6 }], [3.1, { np: 0 }], [3.5, {}]] },
  payCash: { in: .22, calm: .3, R: ['cash', .62, 1.92], k: [
    [0, {}], [.34, { vR: 1, aR: -30, oR: 26, tR: 20, eR: 66, wR: 6, gR: 20, cy: -12, sr: -3, uR: 1.5, np: 10, ny: -18, hy: -5 }], [.6, { aR: -26, eR: 60, gR: 62, np: 12, cy: -14 }], [.95, { ...hand('R', .1, 1.12, .27, [-.15, .2, 1], [-.6, -.7, 0]), cy: 0, hy: 0, sr: 0, uR: 0, ny: 0, np: 12, gR: 58, ...hand('L', .06, 1.08, .2, [-.8, .1, .5], [0, .6, -.6]), gL: 26 }],
    [1.32, { pz: .035, sp: 8, cp: 6, np: 2, zR: .5, yR: 1.14, xR: .08, xL: -.02, yL: 1.09, zL: .3 }], [1.74, { sp: 10, cp: 7, np: 6 }], [1.9, { gR: 12 }], [2.2, { pz: 0, sp: 2, cp: 1, np: 0, zR: .28, yR: 1.05, xR: .16, zL: .2, xL: .16, i: .6, v: .8 }], [2.6, { sp: 0, cp: 0, v: 0, i: 0 }]] },
  payPhone: { in: .22, calm: .25, R: ['phone', .5, 3.0], k: [
    [0, {}], [.3, { vR: 1, aR: -14, oR: 20, tR: 14, eR: 46, gR: 24, cy: -8, np: 10, ny: -14, uR: 1 }], [.5, { aR: -10, eR: 40, gR: 40 }], [.9, { ...hand('R', .07, 1.15, .24, [-.25, .72, .62], [-.12, .62, -.78]), gR: 30, np: 20, cy: 0, ny: 0, uR: 0, ...hand('L', .05, 1.17, .3, [-.7, .5, .3], [-.2, .2, -.9]), gL: 40 }],
    [1.05, { xL: .07, yL: 1.185 }], [1.17, { xL: .045, yL: 1.17 }], [1.32, { xL: .07, yL: 1.19 }], [1.44, { xL: .045, yL: 1.175 }], // two taps
    [1.86, { ...hand('R', .1, 1.33, .47, [-.05, .9, .3], [0, .1, 1]), gR: 26, np: -4, sp: 6, cp: 3, yL: 1.05, zL: .16, vL: .5 }], [2.3, { zR: .49, sp: 7 }], [2.5, { np: 5, vL: 0, iL: 0 }], [2.72, { np: -3 }], [3.0, { yR: 1.08, zR: .24, xR: .15, sp: 1, cp: 0, np: 4, bxR: -.6, bzR: .2 }], [3.35, { vR: 0, iR: 0, sp: 0, np: 0 }]] },
  takeBag: { in: .2, calm: .35, R: ['bag', .52, 99], k: [
    [0, {}], [.4, { pz: .04, sp: 8, cp: 6, np: 3, vL: .9, ...hand('R', .06, 1.12, .48, [-.1, -.15, 1], [-.3, -.95, 0]), gR: 10, ...hand('L', .07, 1.1, .36, [-.3, .1, 1], [-.3, .9, 0]), gL: 16 }], [.55, { gR: 86, sp: 9 }], [.72, { yR: 1.06, sp: 10, sr: -2 }], [1.05, { pz: 0, sp: 3, cp: 2, np: 6, zR: .3, yR: .98, xR: .16, vL: .4, zL: .2, xL: .18 }],
    [1.45, { iR: 0, vR: 1, aR: 2, oR: 11, eR: 9, tR: 4, sp: 0, cp: 0, np: 0, sr: -2.5, uR: -1, vL: 0, iL: 0 }], [1.62, { eR: 5, uR: -1.4 }], [1.9, { eR: 8, sr: -2, uR: -.9 }]] },
  carryBag: { in: .25, calm: 1, R: ['bag', 0, 99], k: [[0, { vR: .85, aR: 0, oR: 11, eR: 8, tR: 4, gR: 86, sr: -2, uR: -1 }], [1, {}]], fn: (p, c) => { c[ARR + A.a] += Math.sin(p.p.phase * 6.283) * 7 * smooth(.2, 1.2, p.v) } },
  carryPlate: { in: .28, calm: .8, R: ['plate', 0, 99], k: [[0, { ...hand('R', .17, 1.08, .33, [-.25, .06, 1], [0, 1, 0]), gR: 16, pR: 12, sp: -1, cp: -1, uR: .4 }], [1, {}]], fn: (p, c) => { const b = Math.cos(p.p.phase * 12.57) * .006 * smooth(.2, 1.2, p.v); c[ARR + A.y] += b } },
  carryGlass: { in: .28, calm: .85, R: ['glass', 0, 99], k: [[0, { ...hand('R', .15, 1.1, .31, [-.3, .05, 1], [-1, .1, 0]), gR: 62, pR: 10 }], [1, {}]], fn: (p, c) => { c[ARR + A.y] += Math.cos(p.p.phase * 12.57) * .006 * smooth(.2, 1.2, p.v) } },
  eat: { loop: true, in: .35, calm: .2, L: ['plate', 0, 99], R: ['spoon', 0, 99], say: t => hump(t, .92, 1.3, .1) * .6 + (t > 1.4 && t < 3.2 ? Math.max(0, Math.sin(t * 9)) * .1 : 0), k: [
    [0, { sp: -4, cp: -2, np: 20, ...hand('L', .1, 1.085, .28, [-.45, .02, .9], [0, 1, 0]), gL: 20, pL: 10, ...hand('R', .05, 1.225, .235, [-.4, -.5, .6], [-.6, 0, -.4]), gR: 58, pR: 30 }],
    [.24, { xR: .02, zR: .265, yR: 1.21, fyR: -.6 }], [.42, { yR: 1.215, xR: .045, zR: .245, cy: 2, fyR: -.45 }], [.6, { yR: 1.26 }], [.95, { mR: 1, sp: 0, cp: 1, np: 10, fxR: -.82, fyR: .1, fzR: -.34, bxR: .2, byR: -.35, bzR: -.8, pR: 62 }], [1.14, { np: 12 }], [1.5, { mR: 0, yR: 1.24, zR: .24, xR: .1, sp: -4, cp: -2, np: 12, fxR: -.4, fyR: -.4, fzR: .7, bxR: -.6, byR: 0, bzR: -.4, pR: 30 }], [2.0, { np: 0, ny: 14 }], [2.8, { ny: 20, np: 0, yR: 1.23 }], [3.3, { ny: 0, np: 20 }], [3.7, {}]],
    fn: (p, c) => { if (p.target) { const T = p.aim(0, 1.12, .34), y = clamp(T.y - 1.12, -.25, .2), z = clamp(T.z - .34, -.05, .2), m = 1 - c[ARR + A.m]; c[AL + A.x] += .1; c[AL + A.y] = T.y + .035; c[AL + A.z] = clamp(T.z - .04, .2, .42); c[AL + A.by] = -1; c[AL + A.fx] = -.2; c[ARR + A.y] += y * m; c[ARR + A.z] += z * m; c[C.sp] += clamp(-y * 40, -4, 10) + z * 25 } } },
  drink: { in: .3, calm: .2, R: ['glass', 0, 99], say: t => hump(t, .72, 1.7) * .18, k: [
    [0, { ...hand('R', .14, 1.1, .32, [-.4, .05, 1], [-1, .1, 0]), gR: 62, pR: 12, np: 4 }], [.35, { yR: 1.2, zR: .27, np: 6 }], [.72, { mR: 1, pR: 40, np: 2, cp: 1, fxR: -.8, fyR: .12, fzR: .5 }], [1.1, { np: -13, cp: -4, sp: -2, pR: 52, fyR: .42 }], [1.6, { np: -17, cp: -5 }], [1.95, { np: 0, cp: 0, sp: 0, fyR: .1, pR: 36 }], [2.3, { mR: 0, yR: 1.16, zR: .3, xR: .13, fxR: -.4, fzR: 1, pR: 12, np: 3 }], [2.7, { yR: 1.1, zR: .32, np: 0 }]] },
  sitTalk: { loop: true, in: .4, calm: .6, say: (t, T) => (t < T * .62 ? .4 * Math.max(0, Math.sin(t * 10.3) * .6 + Math.sin(t * 6.1) * .7) : hump(t, 5.0, 6.1, .2) * .7), k: [
    [0, { sp: 2, cp: 0, ...hand('R', .16, 1.12, .3, [-.2, .3, 1], [-.5, .7, 0]), gR: 14, ...hand('L', .13, 1.085, .3, [-.25, -.1, 1], [0, -1, 0]), gL: 30 }], [.5, { xR: .24, yR: 1.2, zR: .33, bxR: 0, byR: 1, cy: -5, nr: 3 }], [.85, { xR: .15, yR: 1.13, gR: 26 }], [1.2, { xR: .2, yR: 1.24, zR: .36, gR: 8, cy: 3, np: -5 }], [1.6, { yR: 1.17, sp: 5 }], [2.1, { xL: .16, yL: 1.18, zL: .34, byL: .8, gL: 12, xR: .22, yR: 1.18, sp: 7, cp: 3, nr: -3 }], [2.6, { yL: 1.24, yR: 1.24, u: 2, np: -4 }], [3.0, { yL: 1.17, yR: 1.17, u: 0 }],
    [3.6, { ...hand('L', .13, 1.085, .3, [-.25, -.1, 1], [0, -1, 0]), ...hand('R', .13, 1.085, .3, [-.25, -.1, 1], [0, -1, 0]), g: 30, sp: 1, cp: 0, np: 0, nr: 0, cy: 0 }], [4.7, { np: 4 }], [5.05, { sp: -6, cp: -7, np: -12, u: 1.5 }], [5.3, { sp: -3, cp: -4, np: -6 }], [5.5, { sp: -7, cp: -7, np: -13 }], [5.75, { sp: 2, yR: 1.16, zR: .26 }], [5.95, { sp: 6, cp: 5, np: 4, yR: 1.085, zR: .32, u: 0 }], [6.6, { sp: 2, np: 0 }], [7.4, {}]] },
}
/** Movements that only one module needs (penadah.ts). Call it before anybody strikes them. */
export const morePoses = (more: Record<string, Clip>) => void Object.assign(CLIPS, more)
const baked = new Map<PoseName, Baked>(), get = (n: PoseName) => { let b = baked.get(n); if (!b) baked.set(n, (b = bake(CLIPS[n]))); return b }
export const POSES = Object.keys(CLIPS) as PoseName[]
/** Length in seconds at normal pace; Infinity for the ones that go on until you change them. */
export const poseTime = (n: PoseName) => (CLIPS[n].loop || ENDLESS.has(n) ? Infinity : get(n).T)
const ENDLESS = new Set<PoseName>(['ride', 'drive', 'passenger', 'carryBag', 'carryPlate', 'carryGlass'])

/* ------------------------------------------------------------------ *
 *  Small things in the hand, and an open mouth. Shared by everybody.  *
 * ------------------------------------------------------------------ */
type Part = [THREE.BufferGeometry, string]
const prop = new Map<Prop, THREE.BufferGeometry>()
export const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide })
function fuse(parts: Part[]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color(); for (const [g0, k] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; c.set(k); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b) }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o
}
const bx = (x: number, y: number, z: number, px = 0, py = 0, pz = 0) => new THREE.BoxGeometry(x, y, z).translate(px, py, pz), cy = (a: number, b: number, h: number, y = 0, n = 10, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open).translate(0, y, 0)
const lathe = (p: [number, number][], n = 14) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n)
/** Drawn around the middle of the palm: y runs from the fingers to the wrist, the palm looks along +x, z is the thumb side. Level ones stand upright on their own. */
const MAKE: Record<Prop, () => Part[]> = {
  phone: () => [[bx(.008, .145, .07, .006, -.035, .004), '#17191d'], [bx(.002, .13, .062, .011, -.035, .004), '#8fc3dd']],
  cash: () => [[bx(.003, .066, .14, .006, -.05, .012).rotateX(.5), '#c98a5a'], [bx(.003, .064, .138, .01, -.054, .016).rotateX(.42), '#8fb6a0'], [bx(.002, .04, .04, .012, -.054, .016).rotateX(.42), '#e9e2cf']],
  cloth: () => [[bx(.014, .16, .13, .014, -.045, 0), '#d8604a'], [bx(.017, .02, .132, .014, -.075, 0), '#f0e8d6'], [bx(.017, .02, .132, .014, -.01, 0), '#f0e8d6']],
  spoon: () => ([[bx(.012, .004, .15, 0, 0, .07), '#c9ced2'], [new THREE.SphereGeometry(.018, 8, 5).scale(.85, .4, 1.25).translate(0, -.002, .158), '#d7dbde']] as Part[]).map(([g, k]) => [g.rotateX(1.3).translate(.016, -.03, .004), k]),
  plate: () => [[lathe([[0, .004], [.07, .004], [.105, .022], [.112, .022], [.075, -.004], [0, -.004]]), '#e9e6dc'], [new THREE.SphereGeometry(.052, 10, 5, 0, 7, 0, 1.5).scale(1, .55, 1).translate(-.012, .004, 0), '#f4efe0'], [bx(.045, .016, .03, .05, .014, .012), '#8a5426'], [bx(.03, .012, .04, .03, .013, -.045), '#4f8a3c']],
  glass: () => [[lathe([[0, -.06], [.028, -.06], [.034, .05], [.031, .05], [.026, -.052]], 10), '#cfdedd'], [cy(.03, .026, .08, -.014, 10), '#b5692c']],
  bag: () => [[lathe([[0, -.42], [.07, -.415], [.1, -.36], [.105, -.25], [.08, -.15], [.03, -.07], [.012, -.02], [.014, .01]], 8), '#e8e7e0'], [bx(.08, .1, .07, 0, -.35, 0), '#c98a4a']],
  spatula: () => ([[bx(.012, .016, .26, .0, 0, .1), '#6b4a30'], [bx(.004, .075, .09, 0, 0, .27), '#aeb4b8']] as Part[]).map(([g, k]) => [g.rotateX(1.05).translate(.02, -.02, 0), k]),
  parcel: () => [[bx(.05, .1, .13, .03, -.05, .01), '#b98a52'], [bx(.053, .012, .133, .03, -.05, .01), '#c9432f']],
}
export const geoOf = (p: Prop) => { let g = prop.get(p); if (!g) prop.set(p, (g = fuse(MAKE[p]()))); return g }
const LEVEL = new Set<Prop>(['plate', 'glass', 'bag'])
let mouthG: THREE.BufferGeometry | null = null; const mouthM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 })
/** The small things that people get only while playing (an open mouth, something in the hand): for drawing them once while the town is loading. */
export const smallThings = () => [new THREE.Mesh(mouthGeo(), mouthM), new THREE.Mesh(geoOf('plate'), propMat)]
const mouthGeo = () => mouthG ??= fuse([[new THREE.SphereGeometry(1, 12, 8).scale(.019, .017, .0062), '#2a0b0a'], [new THREE.SphereGeometry(1, 8, 4, 0, 7, 0, 1.15).scale(.0145, .0145, .0068), '#d9d2c4']])

/* ------------------------------------------------------------------ *
 *  Everything below works on one body, without making new objects.    *
 * ------------------------------------------------------------------ */
type State = { q: THREE.Quaternion[]; h: V3; sh: [V3, V3]; an: [V3, V3]; fq: [THREE.Quaternion, THREE.Quaternion]; kx: [V3, V3] }
const mkState = (): State => ({ q: Array.from({ length: N }, () => new THREE.Quaternion()), h: v3(0, .93, 0), sh: [v3(), v3()], an: [v3(), v3()], fq: [new THREE.Quaternion(), new THREE.Quaternion()], kx: [v3(1), v3(1)] })
const c = new Float32Array(NC), eu = new THREE.Euler(), M = new THREE.Matrix4(), I = new THREE.Quaternion(), UP = v3(0, 1, 0)
const Q = () => new THREE.Quaternion(), [q0, q1, q2, q3, qSh, qEl, qHa, fSh, fEl, fHa, qF, qB, qT] = Array.from({ length: 13 }, Q), [Hq, Sq, Cq, Nq, Kq] = Array.from({ length: 5 }, Q)
const V = () => v3(), [a0, a1, a2, a3, S0, W0, E0, dir, pole, X, Y, Z, F, B0, cp, np, hp, sp, An, tb, T0] = Array.from({ length: 21 }, V), ROLL = { f: 0, u: 0 }, [R1, R2, R3] = Array.from({ length: 3 }, () => new THREE.Matrix4())
const rot = (q: THREE.Quaternion, x: number, y: number, z: number, o: THREE.EulerOrder = 'YZX') => q.setFromEuler(eu.set(x * D, y * D, z * D, o)), ease = (t: number) => t * t * (3 - 2 * t)
/** Turn that lays the y axis along `y`, with `x` as close as possible. */
const frame = (q: THREE.Quaternion, x: V3, y: V3) => { X.copy(x).addScaledVector(y, -x.dot(y)).normalize(); Z.crossVectors(X, y); return q.setFromRotationMatrix(M.makeBasis(X, y, Z)) }
/** Ankle place for a pitched foot: rolls over the heel or over the ball, as in people.ts. */
const roll = (deg: number) => { const a = deg * D, k = Math.cos(a), s = Math.sin(a); if (deg >= 0) { ROLL.f = -.07 + .07 * k - SOLE * s; ROLL.u = .07 * s + SOLE * k } else { ROLL.f = .108 - .108 * k - .057 * s; ROLL.u = SOLE - .057 - .108 * s + .057 * k } }
const LEFT = [J.ShL, J.ElL, J.HaL, J.FiL], RIGHT = [J.ShR, J.ElR, J.HaR, J.FiR], LEGL = [J.HpL, J.KnL, J.AnL, J.ToL], LEGR = [J.HpR, J.KnR, J.AnR, J.ToR]

export class Poser {
  name: PoseName | null = null; target: V3 | null = null; t = 0; v = 0; seed: number
  /** For 'ride': speed in m/s (null = measured from how far the vehicle moved), and how far the scooter leans, radians. */
  move: number | null = null; tilt = 0; /** the motorbike it sits on, see kendaraan/motor.ts */ jenis = 'capung'
  /** For 'drive' and 'passenger'; the cabin fills this in. */
  seat: Seat = { wheel: null, r: .185, tilt: .45, turn: 0, floor: 0, pedal: .8, recline: 18, gas: 0, yaw: 0, pitch: 0, phone: 0, sing: 0, tap: 0, side: 0, sway: 0 }
  /** The host draws plates, glasses and bags itself. */ bare = false
  /** For checking: how far a hand was from the place it had to reach. */
  probe = { reach: 0 }
  private clip: Baked | null = null; private root = new THREE.Matrix4(); private known = false; private fresh = false; private rate = 1; private flip = false; private w = 1; private len = .3; private held = false; private over = false
  private base = mkState(); private from = mkState(); private out = mkState(); private wide: number; private pace: number; private amp: number; private r: Rng
  private hold: [THREE.Mesh | null, THREE.Mesh | null] = [null, null]; private mouth: THREE.Mesh | null = null; private open = 0; private acc = 0; private lx = NaN; private lz = 0
  private down = 0; private yaw = 0; private grip = [{ a: 78, t: 1, s: 78 }, { a: -78, t: 1, s: -78 }]; private step = [0, 1, 0, 1]
  constructor(public p: Person) {
    const k = p.look, r = (this.r = new Rng(k.seed * 13 + 5)), old = clamp((k.age - .68) / .3); this.seed = r.range(0, 60); this.wide = Math.abs(p.bones[J.ShL].position.x); this.pace = r.range(.92, 1.1) * lerp(1, .86, old) * (k.kid ? 1.08 : 1); this.amp = r.range(.86, 1.14) * lerp(1, .85, old)
  }
  /** True once a movement that ends has ended. Holding poses (hands up, lying down) are done when they are reached. Never true for loops. */
  get done() { return this.over }
  get active() { return !!this.clip || this.w < 1 }
  /** Start a movement; null gives the body back to Person. */
  set(name: PoseName | null, o: PoseOpts = {}) {
    this.target = o.target ?? null; if (name && name === this.name && this.clip && (this.clip.loop || ENDLESS.has(name))) { this.rate = o.speed ?? 1; return }
    if (this.active && this.known) this.write() // Person has put its own pose back meanwhile: go on from what was seen last
    this.capture(this.from); this.fresh = this.known; const was = this.name; this.name = name; this.clip = name ? get(name) : null; this.rate = o.speed ?? 1; this.flip = !!o.mirror; this.t = 0; this.over = false; this.held = !!name && ENDLESS.has(name)
    this.len = this.clip?.in ?? .32; if (was === 'fall' && name === 'getUp') this.len = .25; this.w = 0; if (this.clip?.loop) this.t = 0; for (let s = 0; s < 2; s++) if (this.hold[s]) this.hold[s]!.visible = false
  }
  /** Skip the blend: they were sitting (or lying) there all along. */
  snap() { this.w = 1; this.fresh = this.known = false; this.v = 0; this.lx = NaN; this.acc = .07; this.update(0) }
  /** Read the pose the bones have right now. */
  private capture(s: State) {
    const B = this.p.bones; for (let i = 0; i < N; i++) s.q[i].copy(B[i].quaternion); s.h.copy(B[J.Hips].position); s.sh[0].copy(B[J.ShL].position); s.sh[1].copy(B[J.ShR].position); this.legsOf(s)
  }
  private legsOf(s: State) {
    for (let e = 0; e < 2; e++) { const [h, k, a] = e ? LEGR : LEGL; q0.copy(s.q[0]); a0.set(e ? -HIP.x : HIP.x, HIP.y, HIP.z).applyQuaternion(q0).add(s.h); q0.multiply(s.q[h]); s.kx[e].set(1, 0, 0).applyQuaternion(q0); a0.add(a1.copy(OFF.knee).applyQuaternion(q0)); q0.multiply(s.q[k]); a0.add(a1.copy(OFF.ankle).applyQuaternion(q0)); s.an[e].copy(a0); s.fq[e].copy(q0).multiply(s.q[a]) }
  }
  /** The target in body space, or the given place when there is none. */
  aim(x: number, y: number, z: number) {
    if (!this.target) return tb.set(x, y, z); const g = this.p.g, par = g.parent; tb.copy(this.target); if (par && par.type !== 'Scene') par.worldToLocal(tb)
    tb.sub(g.position).applyQuaternion(q0.copy(g.quaternion).invert()).divideScalar(g.scale.x || 1); if (this.flip) tb.x *= -1; return tb
  }

  /** The person may be put somewhere else at the moment a movement starts (next to a scooter, on its seat): then the old pose is carried over to the new place, so nothing jumps. */
  private place() {
    const g = this.p.g, par = g.parent; R1.compose(g.position, g.quaternion, g.scale); if (par && par.type !== 'Scene') { par.updateWorldMatrix(true, false); R1.premultiply(par.matrixWorld) }
    if (this.fresh) { this.fresh = false; const a = R1.elements, b = this.root.elements, d = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]), turn = a[8] * b[8] + a[10] * b[10]; if ((d > .28 && d < 3) || (d < 3 && turn < .9 * Math.hypot(a[8], a[10]) * Math.hypot(b[8], b[10]))) { const f = this.from; R2.copy(R1).invert().multiply(this.root); q0.setFromRotationMatrix(R3.extractRotation(R2)); f.h.applyMatrix4(R2); f.q[0].premultiply(q0); for (let e = 0; e < 2; e++) { f.an[e].applyMatrix4(R2); f.fq[e].premultiply(q0); f.kx[e].applyQuaternion(q0) } } }
    this.root.copy(R1); this.known = true
  }

  update(dt: number) {
    const p = this.p, B = p.bones, b = this.base, o = this.out; this.place(); if (!this.clip && this.w >= 1) { this.extras(dt, false); return }
    // Person skips frames for people far away: then the bones still hold what was written here last time
    const far = this.away(), P = p.g.parent && p.g.parent.type !== 'Scene' ? p.g.parent.position : p.g.position; if (dt > 0) { const d = Number.isNaN(this.lx) ? 0 : Math.hypot(P.x - this.lx, P.z - this.lz) / dt; this.v = lerp(this.v, d > 40 ? 0 : d, 1 - Math.exp(-dt * 9)); this.lx = P.x; this.lz = P.z }
    let same = true; for (let i = 0; i < N && same; i++) same = B[i].quaternion.equals(o.q[i]); if (!same) this.capture(b)
    this.acc += dt; if (far > 45 && this.acc < .07 && this.w >= 1) { if (!same) this.write(); return } dt = Math.min(this.acc, .12); this.acc = 0

    const k = this.clip, own = k?.own ? 1 : 0; let calm = 1
    if (k) {
      const sway = k.loop ? 1 + .16 * drift(this.t * .6, this.seed) : 1; this.t += dt * this.rate * this.pace * sway; if (!k.loop && !this.held && this.t >= k.T) this.over = true; const t = this.t
      read(k, t, c); k.fn?.(this, c, k.loop ? t % k.T : t, dt); calm = k.calm ?? 1; if (k.top) this.surface(c, k.top); if (this.flip) this.swap(c); if (!own) for (let i = 0; i < AL; i++) if (i > 2) c[i] *= this.amp
      if (own) { const br = Math.sin(this.p.phase + this.t * 1.6 + this.seed); c[C.cp] += br * .8; c[C.np] -= br * .5 }
    }
    if (this.w < 1) this.w = Math.min(1, this.w + dt / this.len); const mix = this.w < 1 ? ease(this.w) : 1, fr = this.from

    // trunk
    const add = (q: THREE.Quaternion, i: number, x: number, y: number, z: number, keep = 1) => { rot(q, x, y, z); if (!own) { if (keep < 1) q1.copy(I).slerp(b.q[i], keep); else q1.copy(b.q[i]); q.multiply(q1) } if (mix < 1) { q1.copy(fr.q[i]); q1.slerp(q, mix); q.copy(q1) } o.q[i].copy(q); return q }
    if (k) {
      add(Hq, J.Hips, c[C.hp], c[C.hy], c[C.hr]); if (own) o.h.set(0, .93, 0); else o.h.copy(b.h); o.h.x += c[C.px]; o.h.y += c[C.py]; o.h.z += c[C.pz]; if (mix < 1) o.h.lerpVectors(fr.h, o.h, mix)
      add(Sq, J.Spine, c[C.sp], c[C.cy] * .4, c[C.sr]); add(Cq, J.Chest, c[C.cp], c[C.cy] * .6, c[C.cr]); add(Nq, J.Neck, c[C.np] * .45, c[C.ny] * .4, c[C.nr] * .4, calm); add(Kq, J.Head, c[C.np] * .55, c[C.ny] * .6, c[C.nr] * .6, calm)
    } else { for (const [q, i] of TRUNK) { q.copy(fr.q[i]).slerp(b.q[i], mix); o.q[i].copy(q) } o.h.lerpVectors(fr.h, b.h, mix) }
    // where chest and head are now, seen from the feet
    q0.copy(Hq); sp.copy(OFF.spine).applyQuaternion(q0).add(o.h); q0.multiply(Sq); cp.copy(OFF.chest).applyQuaternion(q0).add(sp); QS.copy(q0); Cq.premultiply(q0); np.copy(OFF.neck).applyQuaternion(Cq).add(cp); Nq.premultiply(Cq); hp.copy(OFF.head).applyQuaternion(Nq).add(np); Kq.premultiply(Nq)
    if (k && this.name && LIES.has(this.name) && !p.sit) { const up = -this.under(); if (up > 0) for (const v of [o.h, sp, cp, np, hp]) v.y += up } // a broad back or a jacket lies on the road, not in it

    this.probe.reach = 0; for (let s = 0; s < 2; s++) this.arm(s, k ? c : null, mix)
    for (let s = 0; s < 2; s++) this.leg(s, k, mix)
    this.write(); this.extras(dt, true)
  }
  /** The lowest point of trunk and head above the feet, from the skin they wear now. */
  private under() {
    const S = support(this.p, REST5); let m = 9; for (let t = 0; t < 4; t++) { const a = S[t], q = t === 0 ? Hq : t === 1 ? QS : t === 2 ? Cq : Kq, y = t === 0 ? this.out.h.y : t === 1 ? sp.y : t === 2 ? cp.y : hp.y; UPQ.set(0, 1, 0).applyQuaternion(QI.copy(q).invert()); for (let i = 0; i < a.length; i += 3) m = Math.min(m, y + a[i] * UPQ.x + a[i + 1] * UPQ.y + a[i + 2] * UPQ.z) } return m
  }
  /** Distance to the viewer. */
  private away() { const eye = Person.eye, g = this.p.g, P = g.parent && g.parent.type !== 'Scene' ? g.parent.position : g.position; return eye ? Math.hypot(P.x - eye.x, P.z - eye.z) : 0 }
  private write() {
    const B = this.p.bones, o = this.out; for (let i = 0; i < N; i++) B[i].quaternion.copy(o.q[i]); B[J.Hips].position.copy(o.h); B[J.ShL].position.copy(o.sh[0]); B[J.ShR].position.copy(o.sh[1])
  }
  /** Counter height: the hands go up and down with the surface, the back bends for the rest. */
  private surface(c: Float32Array, top: number) { if (!this.target) return; const T = this.aim(0, top, .45), y = clamp(T.y - top, -.26, .16), z = clamp(T.z - .45, -.12, .12); for (const o of [AL, ARR]) { c[o + A.y] += y; c[o + A.z] += z } c[C.sp] -= y * 34; c[C.py] += Math.min(0, y) * .12 }
  private swap(c: Float32Array) { for (const [a, b, n] of [[AL, ARR, AR.length], [LL, LR, LG.length]]) for (let i = 0; i < n; i++) { const t = c[a + i]; c[a + i] = c[b + i]; c[b + i] = t } for (const i of [C.px, C.hy, C.hr, C.sr, C.cy, C.cr, C.ny, C.nr]) c[i] *= -1 }

  private arm(e: number, ch: Float32Array | null, mix: number) {
    const s = e ? -1 : 1, bones = e ? RIGHT : LEFT, [sh, el, ha, fi] = bones, b = this.base, o = this.out, f = this.from, O = e ? ARR : AL, v = ch ? clamp(ch[O]) : 0; o.sh[e].copy(b.sh[e])
    if (v > 0 && ch) {
      const a = ch[O + A.a], up = clamp(ch[O + A.t], -40, 34), i = clamp(ch[O + A.i]); let lift = ch[O + A.u] * .01, fwd = clamp(a, -60, 90) * .00028 * (1 - i)
      if (i < 1) { fSh.setFromEuler(eu.set(-a * D, -s * up * D, s * ch[O + A.o] * D, 'ZXY')); fEl.setFromEuler(eu.set(-ch[O + A.e] * D, -s * (ch[O + A.t] - up) * D, 0, 'YXZ')) } const w = ch[O + A.w]; fHa.setFromEuler(eu.set(-w * .4 * D, 0, -s * w * D, 'XYZ'))
      if (i > 0) {
        // the place to reach: on the body, on the chest, at the mouth or at the target
        const cc = ch[O + A.c], m = ch[O + A.m], q = ch[O + A.q]; W0.set(s * ch[O + A.x], ch[O + A.y], ch[O + A.z]); if (cc > 0) W0.lerp(a0.copy(W0).applyQuaternion(Cq).add(cp), cc)
        S0.set(s * this.wide, .165, 0).applyQuaternion(Cq).add(cp); F.set(s * ch[O + A.fx], ch[O + A.fy], ch[O + A.fz]).normalize(); B0.set(s * ch[O + A.bx], ch[O + A.by], ch[O + A.bz]); if (cc > .5) { F.applyQuaternion(Cq); B0.applyQuaternion(Cq) }
        if (m > 0) { a0.copy(MOUTH).applyQuaternion(Kq).add(hp); a0.addScaledVector(F, -MEAL[this.clip?.R?.[0] ?? 'none'][0]); a1.set(0, 0, 1).applyQuaternion(Kq); a0.addScaledVector(a1, MEAL[this.clip?.R?.[0] ?? 'none'][1]); a0.y += MEAL[this.clip?.R?.[0] ?? 'none'][2]; W0.lerp(a0, m) }
        if (q > 0) { T0.copy(this.aim(0, 1.25, .5)); if (this.flip) T0.x *= -1; T0.x += s * .1; dir.subVectors(T0, S0).normalize(); T0.addScaledVector(dir, -.085); W0.lerp(T0, q) }
        // shoulders help when the hand goes high or far
        lift += smooth(1.45, 1.95, W0.y) * .025; fwd += smooth(.38, .55, W0.distanceTo(S0)) * .02
        S0.set(s * this.wide, .165 + lift, fwd).applyQuaternion(Cq).add(cp); dir.subVectors(W0, S0); let L = dir.length(); const max = (UPPER + FORE) * .997; if (L > max) { this.probe.reach = Math.max(this.probe.reach, (L - max) * i * v); L = max } if (L < .14) L = .14; dir.normalize(); W0.copy(S0).addScaledVector(dir, L)
        const pd = ch[O + A.p] * D; pole.set(s * Math.sin(pd), -Math.cos(pd), -.3).applyQuaternion(Cq); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < .02) { pole.set(s * .4, 0, -1).applyQuaternion(Cq); pole.addScaledVector(dir, -pole.dot(dir)) } pole.normalize()
        const ca = clamp((UPPER * UPPER + L * L - FORE * FORE) / (2 * UPPER * L), -1, 1), sa = Math.sqrt(1 - ca * ca); E0.copy(S0).addScaledVector(dir, UPPER * ca).addScaledVector(pole, UPPER * sa); a2.crossVectors(dir, pole).normalize() // the hinge of the elbow
        frame(qSh, a2, Y.subVectors(S0, E0).normalize()); frame(qEl, a2, Y.subVectors(E0, W0).normalize())
        const r = clamp(ch[O + A.r]); if (r > 0) { // half of the turn of the hand happens in the forearm
          Y.copy(F).negate(); a3.copy(B0).multiplyScalar(-s); frame(q2, a3, Y); q3.copy(qEl).invert().multiply(q2); if (q3.w < 0) q3.set(-q3.x, -q3.y, -q3.z, -q3.w); const tw = clamp(2 * Math.atan2(q3.y, q3.w), -2, 2) * .56 * r; qEl.multiply(q3.setFromAxisAngle(UP, tw))
          qHa.copy(qEl).invert().multiply(q2); if (qHa.w < 0) qHa.set(-qHa.x, -qHa.y, -qHa.z, -qHa.w); const an = 2 * Math.acos(clamp(qHa.w, -1, 1)); if (an > 1.3) qHa.copy(q3.copy(I).slerp(qHa, 1.3 / an)); if (r < 1) { q3.copy(fHa).slerp(qHa, r); qHa.copy(q3) }
        } else qHa.copy(fHa)
        q3.copy(qSh); qSh.premultiply(q2.copy(Cq).invert()); qEl.premultiply(q3.invert())
        if (i < 1) { q3.copy(fSh).slerp(qSh, i); qSh.copy(q3); q3.copy(fEl).slerp(qEl, i); qEl.copy(q3); q3.copy(fHa).slerp(qHa, i); qHa.copy(q3) }
      } else { qSh.copy(fSh); qEl.copy(fEl); qHa.copy(fHa) }
      o.q[sh].copy(b.q[sh]).slerp(qSh, v); o.q[el].copy(b.q[el]).slerp(qEl, v); o.q[ha].copy(b.q[ha]).slerp(qHa, v); o.q[fi].copy(b.q[fi]).slerp(q0.setFromEuler(eu.set(0, 0, -s * ch[O + A.g] * D, 'XYZ')), v); a0.set(s * this.wide, .165 + lift, fwd); o.sh[e].lerp(a0, v)
    } else { for (const j of bones) o.q[j].copy(b.q[j]); if (ch) o.sh[e].y += ch[O + A.u] * .01 }
    if (mix < 1) { for (const j of bones) { q0.copy(f.q[j]).slerp(o.q[j], mix); o.q[j].copy(q0) } o.sh[e].lerpVectors(f.sh[e], o.sh[e], mix) }
  }

  private leg(e: number, k: Baked | null, mix: number) {
    const s = e ? -1 : 1, O = e ? LR : LL, [hj, kj, aj, tj] = e ? LEGR : LEGL, b = this.base, o = this.out, f = this.from; let toe = 0, splay = 0
    if (k?.feet) { const P = c[O + G.P], yw = s * c[O + G.W] * D; roll(P); An.set(s * c[O + G.X] + Math.sin(yw) * ROLL.f, c[O + G.Y] + ROLL.u, c[O + G.Z] + Math.cos(yw) * ROLL.f); qF.setFromEuler(eu.set(-P * D, yw, 0, 'YXZ')); dir.set(Math.cos(yw * .6 + s * .04), 0, -Math.sin(yw * .6 + s * .04)).applyQuaternion(Hq); splay = s * c[O + G.S] * D; toe = c[O + G.Y] < .06 && P < 0 ? Math.min(58, -P * .8) : 0 }
    else { An.copy(b.an[e]); qF.copy(b.fq[e]); dir.copy(b.kx[e]); q0.copy(b.q[tj]); toe = -2 * Math.atan2(q0.x, q0.w) / D }
    if (mix < 1) { // feet do not glide to a new place: they step, one after the other
      const d = Math.hypot(An.x - f.an[e].x, An.z - f.an[e].z) + Math.abs(An.y - f.an[e].y) * .5, both = d > .05 && Math.hypot(o.an[1 - e].x - f.an[1 - e].x, o.an[1 - e].z - f.an[1 - e].z) > .05, u = !k?.own && both ? ease(clamp(e ? this.w * 1.7 - .7 : this.w * 1.7)) : mix
      An.lerpVectors(f.an[e], An, u); An.y += Math.min(.09, d * .35) * Math.sin(Math.PI * u); q0.copy(f.fq[e]).slerp(qF, u); qF.copy(q0); dir.lerpVectors(f.kx[e], dir, u); q0.copy(f.q[tj]); toe = lerp(-2 * Math.atan2(q0.x, q0.w) / D, toe, u)
    }
    a0.set(s * HIP.x, HIP.y, HIP.z).applyQuaternion(Hq).add(o.h); a1.subVectors(An, a0); let L = a1.length(); const max = LEGS * .9992; if (L > max) L = max; if (L < .2) L = .2; a1.normalize(); o.an[e].copy(a0).addScaledVector(a1, L)
    dir.addScaledVector(a1, -dir.dot(a1)).normalize(); if (splay) dir.applyQuaternion(q0.setFromAxisAngle(a1, -splay)); const ca = clamp((THIGH * THIGH + L * L - SHIN * SHIN) / (2 * THIGH * L), -1, 1), sa = Math.sqrt(1 - ca * ca); a2.crossVectors(a1, dir) // a2: where the knee goes
    a3.copy(a0).addScaledVector(a1, THIGH * ca); const low = .058 - a3.y, fall = THIGH * sa * a2.y
    if (k?.own && !this.p.sit && fall < low && fall < -.01) { const f = clamp(low / fall, -1, 1); q0.setFromAxisAngle(a1, -s * Math.acos(f)); dir.applyQuaternion(q0); a2.applyQuaternion(q0) } // a knee never sinks into the ground: it opens outwards instead
    a3.addScaledVector(a2, THIGH * sa); frame(q1, dir, Y.subVectors(a0, a3).normalize()); frame(q2, dir, Y.subVectors(a3, o.an[e]).normalize())
    o.q[hj].copy(q0.copy(Hq).invert()).multiply(q1); o.q[kj].copy(q1.invert()).multiply(q2); o.q[aj].copy(q2.invert()).multiply(qF); o.q[tj].setFromEuler(eu.set(-toe * D, 0, 0, 'XYZ')); o.fq[e].copy(qF); o.kx[e].copy(dir)
  }

  /* ---- movements that depend on more than time ---- */
  /** Hands on the grips, feet on the board; a foot goes down when the scooter stops. */
  riding(c: Float32Array, dt: number) {
    const M = motor(this.jenis), g = this.p.g, k = g.scale.y || 1, on = !!g.parent && g.parent.type !== 'Scene', gy = on ? g.position.y : M.duduk.y - .93 * k, gz = on ? g.position.z : M.duduk.z, v = Math.abs(this.move ?? this.v), t = this.t, lean = this.tilt / D
    this.down = clamp(this.down + (v < .7 ? dt * 2.6 : v > 1.3 || this.down < 1 ? -dt * 2.4 : 0)); const d = this.down, fast = smooth(6, 13, v), shake = smooth(1, 9, v) * (Math.sin(t * 23) + Math.sin(t * 37 + 1)) * .0016
    c[C.py] = (M.duduk.y - .03 + .1 * k - gy) / k - .93 + shake; c[C.pz] = .02 - fast * .02; c[C.px] = d * .028; c[C.hp] = 2 + fast * 4; const bow = (M.duduk.tunduk ?? 0) / D; c[C.hp] += bow * .35; c[C.sp] = 9 + fast * 7 + bow * .4; c[C.cp] = 7 + fast * 3 + bow * .25; c[C.hr] = -lean * .15 - d * 2; c[C.sr] = -lean * .3 + d * 3; c[C.nr] = -lean * .45
    const q = this.gaze(dt, clamp(-lean * 2.1, -40, 40) + (d > .5 ? drift(t * .9, this.seed) * 46 : drift(t * .6, this.seed) * 12)); c[C.ny] = q * .8; c[C.cy] = q * .12; c[C.np] = -14 - fast * 7 - bow * .85
    for (const o of [AL, ARR]) { c[o] = 1; c[o + A.i] = 1; c[o + A.x] = (M.setang.tangan[0] + .012) / k; c[o + A.y] = (M.setang.tangan[1] + .034 - gy) / k; c[o + A.z] = (M.setang.tangan[2] - .078 - gz) / k; c[o + A.fx] = .1; c[o + A.fy] = -.3; c[o + A.fz] = 1; c[o + A.bx] = -.12; c[o + A.by] = -1; c[o + A.bz] = -.2; c[o + A.g] = 66; c[o + A.p] = 34 + fast * 12; c[o + A.r] = 1 }
    if (this.r && d > .9 && drift(t * .35, this.seed * 3) > .62) { c[ARR + A.g] = 40; c[ARR + A.fy] = -.1 } // fingers loosen while waiting
    const [bx, by, bz] = M.kaki.pijak, [fx, fz] = M.kaki.turun, board = (by + .001 - gy) / k, ground = -gy / k; for (const o of [LL, LR]) { c[o + G.X] = bx / k; c[o + G.Y] = board; c[o + G.Z] = (bz - .06 - gz) / k; c[o + G.P] = 0; c[o + G.W] = 5; c[o + G.S] = 3 }
    const out = smooth(0, .55, d), low = smooth(.3, 1, d); c[LL + G.X] = lerp(bx, fx + .01, out) / k; c[LL + G.Y] = lerp(board, ground, low) + Math.sin(Math.PI * d) * .03; c[LL + G.Z] = lerp(bz - .06, fz + .1, out) / k - gz / k; c[LL + G.P] = -8 * low; c[LL + G.W] = 5 + 14 * low; c[LL + G.S] = 10 * out
  }
  private gaze(dt: number, to: number) { this.yaw = lerp(this.yaw, to, 1 - Math.exp(-dt * 5)); return this.yaw }
  /** In a car: hands go round with the wheel and take a new hold when they come too far. */
  driving(c: Float32Array, dt: number) {
    const s = this.seat, k = this.p.g.scale.y || 1, g = this.p.g.position, t = this.t, R = s.recline, beat = s.sing * Math.sin(t * 6.6), q = this.gaze(dt, s.yaw + drift(t * .5, this.seed) * 5)
    c[C.hp] = -R; c[C.sr] = s.sway * .6; c[C.sp] = 3 + s.phone * 5 - s.gas * 1.6; c[C.cp] = 7 + s.phone * 6 + Math.max(0, beat) * 1.5; c[C.np] = R - 11 + s.pitch + s.phone * 17 + beat * 4.5 - s.sing * 3; c[C.nr] = drift(t * .8, 3) * 2 - s.sway * .7 + s.sing * Math.sin(t * 3.3) * 6; c[C.cr] = s.sing * Math.sin(t * 3.3) * -2 + s.sway * .4; c[C.cy] = q * .16; c[C.ny] = q * .84; c[C.px] = 0; c[C.py] = 0
    for (const [i, o] of [[0, LL], [1, LR]]) { c[o + G.X] = i ? .1 - s.side : .13 + s.side; c[o + G.Y] = (s.floor - g.y) / k; c[o + G.Z] = s.pedal / k - (i ? 0 : .1); c[o + G.P] = i && s.wheel ? 24 - s.gas * 12 : 14; c[o + G.W] = 6; c[o + G.S] = i ? 4 : 9 }
    if (!s.wheel) { for (const o of [AL, ARR]) { c[o] = 1; c[o + A.i] = 1; c[o + A.x] = .12; c[o + A.y] = 1.075; c[o + A.z] = .27; c[o + A.fx] = -.3; c[o + A.fy] = 0; c[o + A.fz] = 1; c[o + A.bx] = 0; c[o + A.by] = -1; c[o + A.g] = 26; c[o + A.p] = 22; c[o + A.r] = 1 } }
    else for (let e = 0; e < 2; e++) {
      const o = e ? ARR : AL, sd = e ? -1 : 1, h = this.grip[e], home = sd * 78, turn = s.turn / D; let a = h.a + turn; if (h.t >= 1 && Math.abs(a - home) > 52) { h.t = 0; h.s = a } if (h.t < 1) { h.t = Math.min(1, h.t + dt / .3); h.a = home - turn; a = lerp(h.s, home, ease(h.t)) }
      const free = Math.sin(Math.PI * clamp(h.t)), th = a * D, sn = Math.sin(th), cs = Math.cos(th), ct = Math.cos(s.tilt), st = Math.sin(s.tilt), rr = s.r + .028 + free * .03, off = .062 + free * .05 // off: from the rim towards the driver
      const wx = s.wheel.x + rr * sn, wy = s.wheel.y + rr * cs * ct + off * st, wz = s.wheel.z + rr * cs * st - off * ct; c[o] = 1; c[o + A.i] = 1; c[o + A.r] = 1
      c[o + A.x] = (sd * (wx - g.x)) / k; c[o + A.y] = (wy - g.y) / k; c[o + A.z] = (wz - g.z) / k; c[o + A.fx] = -.25; c[o + A.fy] = .35; c[o + A.fz] = 1; c[o + A.bx] = -sd * sn; c[o + A.by] = -cs * ct - .25; c[o + A.bz] = -cs * st; c[o + A.g] = 68 - free * 40 - s.tap * Math.max(0, Math.sin(t * 13.2 + e)) * 22; c[o + A.p] = 24
    }
    if (s.phone > 0) { const u = ease(s.phone), m = (n: A1, v: number) => { c[AL + A[n]] = lerp(c[AL + A[n]], v, u) }; m('x', .02); m('y', 1.17); m('z', .33); m('fx', -.25); m('fy', .75); m('fz', .6); m('bx', -.1); m('by', .6); m('bz', -.8); m('g', 30); m('p', 14) }
  }
  /** 0 = standing on the left of the scooter, 1 = sitting on it with the left foot still down. */
  mounting(c: Float32Array, u: number) {
    const M = motor(this.jenis), g = this.p.g, k = g.scale.y || 1, on = !!g.parent && g.parent.type !== 'Scene', gy = on ? g.position.y : M.duduk.y - .93 * k, gz = on ? g.position.z : M.duduk.z; u = clamp(u); this.down = 1; const T = this.t; this.riding(c, 0); this.t = T
    const G0 = -gy / k, side = STAND.scooter / k, w = (a: number, b: number) => smooth(a, b, u), hip = w(.3, .86), sit = w(.62, .97), over = w(.3, .74)
    // the weight goes to the left leg, the body leans over the bars, the right leg comes through the step
    const px = c[C.px], py = c[C.py], stand = G0, dip = Math.sin(Math.PI * w(.12, .9)); c[C.px] = lerp(side, px, hip) + Math.sin(Math.PI * w(.0, .55)) * .03; c[C.py] = lerp(stand, py, sit) - dip * .05 + Math.sin(Math.PI * over) * .045; c[C.pz] = lerp(.02, c[C.pz], sit)
    c[C.hp] = lerp(1, c[C.hp], sit) + dip * 11; c[C.sp] = lerp(2, c[C.sp], sit) + dip * 9; c[C.cp] = lerp(3, c[C.cp], sit) + dip * 3; c[C.np] = lerp(-3, c[C.np], sit) - dip * 4 + Math.sin(Math.PI * w(.05, .7)) * 12; c[C.hr] += -Math.sin(Math.PI * over) * 13; c[C.sr] += Math.sin(Math.PI * over) * 9; c[C.hy] = -Math.sin(Math.PI * w(.1, .8)) * 10; c[C.ny] = -Math.sin(Math.PI * w(0, .6)) * 14; c[C.cy] = 0
    c[AL + A.i] = w(.03, .26); c[ARR + A.i] = w(.3, .56); for (const o of [AL, ARR]) { const i = c[o + A.i]; c[o + A.a] = -3 + dip * 16; c[o + A.o] = 9 + (1 - i) * dip * 14; c[o + A.e] = 16 + dip * 16; c[o + A.t] = 8; c[o + A.w] = 2; if (i < .5) c[o + A.g] = 26 } // left grip first, the right one as soon as it is in reach
    c[LL + G.X] = side - .1; c[LL + G.Y] = G0; c[LL + G.Z] = lerp(0, c[LL + G.Z], .4); c[LL + G.P] = -18 * w(.62, .95); c[LL + G.W] = 8; const lx = c[LL + G.X], lz = c[LL + G.Z], rx = .27 / k, q = Math.sin(Math.PI * over) // the left foot never leaves its spot
    const [bx, by, bz] = M.kaki.pijak, [fx, fz] = M.kaki.turun; c[LL + G.X] = lerp(lx, (fx + .01) / k, w(.86, 1)); c[LL + G.Z] = lerp(lz, (fz + .1 - gz) / k, w(.86, 1)); c[LL + G.Y] = G0 + Math.sin(Math.PI * w(.86, 1)) * .035
    const board = (by + .001 - gy) / k; c[LR + G.X] = lerp(-(side + .1), -.0, w(.3, .5)); c[LR + G.X] = lerp(c[LR + G.X], bx / k, w(.5, .76)); c[LR + G.Y] = lerp(G0, board, w(.3, .72)) + q * .16; c[LR + G.Z] = lerp(0, (bz - .02 - gz) / k, w(.28, .6)); c[LR + G.Z] = lerp(c[LR + G.Z], (bz - .06 - gz) / k, w(.6, .8)); c[LR + G.P] = -34 * Math.sin(Math.PI * w(.24, .62)); c[LR + G.W] = 5; void rx
  }
  /** Out of the seat, over the sill, and down on the road. The person's place is where they end up, facing away from the car; the target is the seat, hip height. */
  dragged(c: Float32Array, t: number) {
    const f = get('fall'), S = this.aim(-.1, .62, -1.4), sx = S.x, sy = S.y, sz = S.z, u = smooth(.56, 1.2, t), late = clamp((t - 1.16) / 1.0), seat = 1 - u
    if (late > 0) read(f, .3 + late * 1.2, c); else { c.set(BASE); c[AL] = c[ARR] = 1 }
    const jerk = hump(t, .34, .66, .1), k = 1 - smooth(0, .24, late), air = Math.sin(Math.PI * u), put = (i: number, v: number) => { c[i] = lerp(c[i], v, k) }; if (k <= 0) return
    // the car's nose is on their left: they come out sideways and are turned round by the pull
    const turn = 90 * (1 - smooth(.5, 1.02, t)); put(C.px, sx * seat); put(C.py, lerp(-.2, sy - .93, seat) + air * .05); put(C.pz, lerp(.14, sz, seat) + jerk * .05); put(C.hy, turn); put(C.hp, lerp(34, -14, seat)); put(C.hr, -(jerk * 12 + air * 10) * (turn / 90)); put(C.sp, lerp(18, 4, seat) + air * 12); put(C.cp, 8); put(C.np, lerp(-26, 8, seat) - jerk * 10); put(C.sr, -jerk * 14); put(C.cr, 0); put(C.cy, -jerk * 22); put(C.ny, -jerk * 34 - air * 6); put(C.nr, jerk * 12)
    for (const [o, s] of [[AL, 1], [ARR, -1]]) { put(o + A.i, 0); put(o + A.a, 48 + u * 40 + (s < 0 ? jerk * 24 : -air * 20)); put(o + A.o, 14 + air * (s > 0 ? 4 : 34)); put(o + A.e, lerp(48, 26, u) + jerk * 20); put(o + A.g, 14); put(o + A.u, 2.5 * smooth(.2, .5, t)); put(o + A.t, 10) }
    // legs come out one after the other, the right one first
    for (const [o, s] of [[LL, 1], [LR, -1]]) { const w = smooth(s < 0 ? .54 : .74, s < 0 ? .98 : 1.2, t), a = Math.sin(Math.PI * w), fx = lerp(sx * s + .52 * s, s < 0 ? .13 : .13, w), fy = lerp(Math.max(0, sy - .4), 0, smooth(.45, 1, w)) + a * .12, fz = lerp(sz - .1 * s, s < 0 ? .08 : -.14, w); put(o + G.X, fx); put(o + G.Y, fy); put(o + G.Z, fz); put(o + G.P, lerp(10, -16, w)); put(o + G.W, 6 + s * 80 * (1 - w)); put(o + G.S, a * 10) }
  }
  /** Running away: hands up high, shoulders tight, quick looks back. Standing still: folded up and shaking. */
  panic(c: Float32Array, t: number) {
    const ph = this.p.phase * 6.283, m = smooth(.6, 2.2, this.v), side = Math.sin(this.seed + Math.floor(this.t / 2.7) * 2.4) > 0 ? 1 : -1, back = hump(t, 1.2, 1.95, .24) * m, sh = Math.sin(t * 43) * .5 + Math.sin(t * 29) * .5
    for (const [o, s] of [[AL, 1], [ARR, -1]]) { const q = Math.sin(ph + (s > 0 ? Math.PI : 0)); c[o + A.a] = lerp(58 + sh * 1.5, 66 + q * 34, m); c[o + A.o] = lerp(6, 30 - q * 8, m); c[o + A.t] = lerp(30, 6, m); c[o + A.e] = lerp(128, 98 - q * 20, m); c[o + A.w] = -14; c[o + A.g] = lerp(46, 8, m) }
    c[C.py] = lerp(-.075, 0, m); c[C.sp] = lerp(15, -3, m) + sh * .3 * (1 - m); c[C.cp] = lerp(13, -4, m); c[C.np] = lerp(4, -3, m) - back * 3; c[C.cy] = side * back * 24 + sh * .6 * (1 - m); c[C.ny] = side * back * 58 + (1 - m) * drift(t * 1.6, this.seed) * 30
  }
  /** Chasing: bent forward, one hand after the other reaches for the person in front. */
  hunting(c: Float32Array, t: number) {
    const T = this.aim(0, 1.3, 3), d = Math.hypot(T.x, T.z), ph = this.p.phase * 6.283, close = smooth(2.1, 1.0, d) * (this.target ? 1 : 0), y = clamp((Math.atan2(T.x, T.z) / D) * .5, -26, 26)
    c[C.sp] = 7 + close * 6; c[C.cp] = 4; c[C.np] = -9 - close * 4; c[C.hp] = 3; c[C.ny] = y * .6; c[C.cy] = y * .5
    for (const [o, s] of [[AL, 1], [ARR, -1]]) { const turn = smooth(-.35, .35, Math.sin((t / 2.4) * 6.283) * s), r = Math.max(turn, close), q = Math.sin(ph + (s > 0 ? Math.PI : 0)); c[o + A.i] = 1; c[o + A.x] = lerp(.2, .1, r); c[o + A.y] = lerp(1.1 + q * .1, 1.36 + q * .035, r); c[o + A.z] = lerp(.12 + q * .2, .47 + q * .05, r); c[o + A.fx] = -.1; c[o + A.fy] = lerp(.3, .25, r); c[o + A.fz] = 1; c[o + A.bx] = lerp(-1, -.35, r); c[o + A.by] = lerp(0, -.75, r); c[o + A.bz] = r * .5; c[o + A.g] = lerp(56, 14 + 26 * Math.max(0, Math.sin(ph * 2)), r); c[o + A.p] = lerp(12, 30, r); c[o + A.q] = close * .9; c[C.cy] += s * r * -7 * (1 - close) }
  }

  /* ---- things in the hand, mouth ---- */
  private extras(dt: number, on: boolean) {
    const k = this.clip, far = this.away(), t = k?.loop ? this.t % k.T : this.t
    for (let s = 0; s < 2; s++) {
      const d = this.flip ? (s ? k?.L : k?.R) : s ? k?.R : k?.L; let show = on && !!d && far < 35 && t >= d[1] && t <= d[2] && !(this.name === 'eat' && this.target && d[0] === 'plate') && !(this.bare && LEVEL.has(d[0])), what = d?.[0]; if ((this.name === 'drive' || this.name === 'passenger') && !s && this.seat.phone > .35) { show = far < 35; what = 'phone' }
      let m = this.hold[s]; if (!show || !what) { if (m) m.visible = false; continue }
      if (!m) { m = this.hold[s] = new THREE.Mesh(geoOf(what), propMat); m.userData.role = 'none'; this.p.bones[s ? J.HaR : J.HaL].add(m) } m.geometry = geoOf(what); m.visible = true; const sd = s ? 1 : -1
      if (LEVEL.has(what)) { // plates and glasses stay level, bags hang down
        qB.copy(this.out.q[0]).multiply(this.out.q[1]).multiply(this.out.q[2]).multiply(this.out.q[s ? J.ShR : J.ShL]).multiply(this.out.q[s ? J.ElR : J.ElL]).multiply(this.out.q[s ? J.HaR : J.HaL]).invert(); m.quaternion.copy(qB); if (what === 'glass' && this.name === 'drink') m.quaternion.multiply(qT.setFromAxisAngle(a0.set(1, 0, -sd * .4).normalize(), -.95 * hump(t, .7, 1.75, .35)))
        if (what === 'bag') { m.quaternion.multiply(qT.setFromAxisAngle(a0.set(1, 0, 0), Math.sin(this.p.phase * 6.283) * .14 * smooth(.2, 1.2, this.v) + Math.sin(this.t * 5) * .12 * Math.max(0, 1 - this.t / 2))) ; m.position.set(sd * .026, -.1, 0) }
        else if (what === 'plate') { m.position.set(sd * .024, -.075, .01).add(a0.set(0, .012, 0).applyQuaternion(qB)) } else m.position.set(sd * .042, -.075, .006)
        m.scale.setScalar(1)
      } else { m.position.set(sd * .018, -.06, 0); m.quaternion.identity(); m.scale.set(sd, 1, 1) }
    }
    const want = on && k && far < 16 ? (this.seat.sing && this.name === 'drive' ? this.seat.sing * Math.max(0, Math.sin(this.t * 6.6) * .6 + Math.sin(this.t * 4.1) * .5) * .8 : k.say?.(t, k.T) ?? 0) : 0; this.open = lerp(this.open, clamp(want, 0, 1.1), 1 - Math.exp(-dt * 24))
    if (this.open > .06) { if (!this.mouth) { this.mouth = new THREE.Mesh(mouthGeo(), mouthM); this.mouth.position.copy(MOUTH); this.mouth.rotation.x = .16; this.mouth.userData.role = 'none'; this.p.bones[J.Head].add(this.mouth) } this.mouth.visible = true; this.mouth.scale.set(lerp(.75, .95, this.open), this.open, 1) } else if (this.mouth) this.mouth.visible = false
  }
  /** Take the hands' things and the mouth off again, for example before the person is thrown away. */
  dispose() { for (const m of [...this.hold, this.mouth]) m?.removeFromParent(); this.hold = [null, null]; this.mouth = null; this.clip = null; this.w = 1; this.name = null }
}
const TRUNK: [THREE.Quaternion, number][] = [[Hq, J.Hips], [Sq, J.Spine], [Cq, J.Chest], [Nq, J.Neck], [Kq, J.Head]]
/** Something at the lips: how far the wrist stays behind the mouth along the fingers, in front of the face, and above. */
const MEAL: Record<string, [number, number, number]> = { none: [.1, .035, -.015], spoon: [.235, 0, -.012], glass: [.08, .05, -.055] }

const posers = new WeakMap<Person, Poser>()
/** One line for hosts that only know a name: call it right after person.update(dt), every frame, with '' when nothing special happens. */
export function strike(p: Person, name: PoseName | 'browse' | '' | null, dt: number, o?: PoseOpts & { /** plates, glasses and bags are drawn by the host */ bare?: boolean }): Poser | null {
  let q = posers.get(p); if (!q) { if (!name) return null; posers.set(p, (q = new Poser(p))) }
  const n = name === 'browse' ? 'look' : name || null, on = q.name === 'carryBag' && n === 'takeBag'; if (n && o?.bare !== undefined) q.bare = o.bare
  if (n !== q.name && !on) q.set(n, o); else if (n === 'takeBag' && !on && q.done) q.set('carryBag', o); if (n && o && 'target' in o) q.target = o.target ?? null; if (q.active) q.update(dt); return q
}
