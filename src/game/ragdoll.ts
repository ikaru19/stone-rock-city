import * as THREE from 'three'
import type { Person } from '../people'
import type { Space } from '../player'
import { V3, clamp, lerp, smooth, v3 } from '../util'
import { GRAVITY, type Env, type Touch } from './physics'
import type { Place, XZ } from './types'

/* ------------------------------------------------------------------ *
 *  A FALLING PERSON: 15 heavy points at fixed distances, joints that  *
 *  only bend the way joints bend, and muscles that let go slowly.     *
 *  It reads bone order and rest pose only, so any body will do.       *
 *                                                                     *
 *  Host, each frame: person.update(dt) for whoever `holds` does not   *
 *  name, then ragdolls.update(dt, player) once.                       *
 * ------------------------------------------------------------------ */

/** The world as falling things see it (the same `Env` that physics.ts takes). `place` is what the arena or the town hands to every module; with `space`, steps, kerbs and drawn walls count too, and `land` is then the bare height of the land. */
export function groundOf(place: Pick<Place, 'h' | 'collide'>, space?: Pick<Space, 'floor' | 'push' | 'ray'>, land: (x: number, z: number) => number = place.h): Env {
  if (!space) return { ground: (x, z) => place.h(x, z), wall: (p, _y, r) => place.collide(p, r) }
  const o = v3(), d = v3() // Space.push looks .43 above the feet it is given, so the ball's own height is what counts
  return { ground: (x, z, top) => { const n = land(x, z), g = space.floor(x, z, top); return g > n - .6 ? g : n }, wall: (p, y, r) => { const a = place.collide(p, r); return space.push(p, y - .43, r) || a }, ray: (x, y, z, dx, dy, dz, max) => space.ray(o.set(x, y, z), d.set(dx, dy, dz), max) }
}
/** A solid box with round edges that moves: part of a vehicle. h = half size, r = how round. */
export type Box = { x: number; y: number; z: number; q: THREE.Quaternion; hx: number; hy: number; hz: number; r: number; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number; /** which vehicle it belongs to */ tag?: object }
type XYZ = { x: number; y: number; z: number }
export type Fall = {
  /** how the whole body moves at that moment, m/s */ v: XYZ
  /** how it turns, radians per second */ spin?: XYZ
  /** an extra shove at one place: a point in the scene, and the change of speed there */ at?: XYZ; push?: XYZ
  /** seconds on the ground before getting up. Infinity: stays down. Default 1.2 */ down?: number
  /** 1 tries to catch itself, 0 is out cold and goes limp at once. Default 1 */ tone?: number
  /** the vehicle they were on: they start astride it, so it lets go of them before it can touch them */ off?: object
}

/** Same order as `Person.bones`. */
const enum J { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR, ToL, ToR, FiL, FiR }
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 13, 16, 7, 10], BONES = 21
/** The points. Pairs are left, right. */
const enum P { Head, Neck, ShL, ShR, Waist, HpL, HpR, ElL, ElR, HaL, HaR, KnL, KnR, AnL, AnR }
const N = 15, BONE = [J.Head, J.Neck, J.ShL, J.ShR, J.Spine, J.HpL, J.HpR, J.ElL, J.ElR, J.HaL, J.HaR, J.KnL, J.KnR, J.AnL, J.AnR]
const KG = [5, 8, 8, 8, 12, 9, 9, 2.6, 2.6, 1.6, 1.6, 5.5, 5.5, 3.2, 3.2], RAD = [.1, .085, .08, .08, .11, .105, .105, .05, .05, .045, .045, .06, .06, .07, .07], MASS = KG.reduce((a, b) => a + b)
const LINK = [P.HpL, P.HpR, P.HpL, P.Waist, P.HpR, P.Waist, P.Waist, P.Neck, P.Waist, P.ShL, P.Waist, P.ShR, P.ShL, P.ShR, P.ShL, P.Neck, P.ShR, P.Neck, P.Neck, P.Head, P.ShL, P.ElL, P.ElL, P.HaL, P.ShR, P.ElR, P.ElR, P.HaR, P.HpL, P.KnL, P.KnL, P.AnL, P.HpR, P.KnR, P.KnR, P.AnR]
/** Parts that must not sink into each other: point, point, distance. */
const APART = [P.KnL, P.KnR, .13, P.AnL, P.AnR, .12, P.KnL, P.AnR, .12, P.KnR, P.AnL, .12, P.HaL, P.Waist, .17, P.HaR, P.Waist, .17, P.ElL, P.Waist, .19, P.ElR, P.Waist, .19, P.HaL, P.Head, .16, P.HaR, P.Head, .16, P.HaL, P.HaR, .09, P.HaL, P.Neck, .16, P.HaR, P.Neck, .16, P.KnL, P.Neck, .3, P.KnR, P.Neck, .3, P.KnL, P.Head, .22, P.KnR, P.Head, .22, P.HaL, P.HpL, .12, P.HaR, P.HpR, .12]
/** The point each one hangs on. */ const ON = [P.Neck, P.Waist, P.Neck, P.Neck, -1, P.Waist, P.Waist, P.ShL, P.ShR, P.ElL, P.ElR, P.HpL, P.HpR, P.KnL, P.KnR], OUTWARD = [P.Neck, P.Head, P.ShL, P.ShR, P.HpL, P.HpR, P.ElL, P.ElR, P.HaL, P.HaR, P.KnL, P.KnR, P.AnL, P.AnR]
const DT = 1 / 60, SUB = 5, H = DT / SUB, G = GRAVITY, FAST = 15, MOVING = 6, REACH = 60
/** The four limbs: upper joint, middle, end, side, and whether it is a leg. */
const LIMB = [[P.ShL, P.ElL, P.HaL, 1, 0], [P.ShR, P.ElR, P.HaR, -1, 0], [P.HpL, P.KnL, P.AnL, 1, 1], [P.HpR, P.KnR, P.AnR, -1, 1]] as const, LB = [J.ShL, J.ShR, J.HpL, J.HpR]

/* ---- work space, shared by all, nothing is made while running ---- */
const A3 = v3(), B3 = v3(), C3 = v3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QC = new THREE.Quaternion(), M4 = new THREE.Matrix4(), PT: XZ = { x: 0, z: 0 }, Y3 = v3(0, 1, 0)
/** Pelvis and chest as three axes each: left, up, front. */ const FP = new Float64Array(9), FC = new Float64Array(9), S3 = new Float64Array(3), KEEP = new Float64Array(N * 3), MIX = new Float64Array(N * 3), FM = new Float64Array(12)
const mkQ = (n: number) => Array.from({ length: n }, () => new THREE.Quaternion()), DQ = mkQ(BONES), WQ = mkQ(BONES)
const basis = (q: THREE.Quaternion, f: Float64Array) => { const e = M4.elements; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) e[i * 4 + k] = f[i * 3 + k]; e[3] = e[7] = e[11] = e[12] = e[13] = e[14] = 0; e[15] = 1; return q.setFromRotationMatrix(M4) }

/** Left axis from a to b (points), up towards u from the middle of a and b (or from `o`). */
function axes(x: Float64Array, l: number, r: number, u: number, o: number, f: Float64Array) {
  l *= 3; r *= 3; u *= 3; let ax = x[l] - x[r], ay = x[l + 1] - x[r + 1], az = x[l + 2] - x[r + 2], n = Math.hypot(ax, ay, az) || 1; ax /= n; ay /= n; az /= n
  let bx: number, by: number, bz: number; if (o < 0) { bx = x[u] - (x[l] + x[r]) / 2; by = x[u + 1] - (x[l + 1] + x[r + 1]) / 2; bz = x[u + 2] - (x[l + 2] + x[r + 2]) / 2 } else { o *= 3; bx = x[u] - x[o]; by = x[u + 1] - x[o + 1]; bz = x[u + 2] - x[o + 2] }
  const d = ax * bx + ay * by + az * bz; bx -= ax * d; by -= ay * d; bz -= az * d; n = Math.hypot(bx, by, bz) || 1; bx /= n; by /= n; bz /= n
  f[0] = ax; f[1] = ay; f[2] = az; f[3] = bx; f[4] = by; f[5] = bz; f[6] = ay * bz - az * by; f[7] = az * bx - ax * bz; f[8] = ax * by - ay * bx
}
/** Where the front of a limb points when it is swung the short way from hanging down to direction b. */
function swing(f: Float64Array, bx: number, by: number, bz: number) { const ax = -f[3], ay = -f[4], az = -f[5], k = (bx * f[6] + by * f[7] + bz * f[8]) / Math.max(.08, 1 + ax * bx + ay * by + az * bz); S3[0] = f[6] - (ax + bx) * k; S3[1] = f[7] - (ay + by) * k; S3[2] = f[8] - (az + bz) * k }

/** Rest pose of a body: joints in body units, and how each bone sits in the frame we work out from the points. */
type Rest = { p: V3[]; q: THREE.Quaternion[]; k: THREE.Quaternion[]; x: Float64Array; len: Float64Array; hip: V3; /** pelvis and chest axes */ fp: THREE.Quaternion; fc: THREE.Quaternion }
type Shape = { p: THREE.Quaternion; c: THREE.Quaternion; h: number[]; d: Float64Array; y: V3 }
const rests = new WeakMap<object, Rest>()
function restOf(p: Person): Rest {
  let s: THREE.Skeleton | null = null; p.g.traverse(o => { if (!s && (o as THREE.SkinnedMesh).isSkinnedMesh) s = (o as THREE.SkinnedMesh).skeleton }); const key = (s ?? p.bones) as object; let r = rests.get(key); if (r) return r
  const P3: V3[] = [], Q: THREE.Quaternion[] = []; for (let i = 0; i < BONES; i++) { const inv = (s as THREE.Skeleton | null)?.boneInverses[i], a = v3(), q = new THREE.Quaternion(); if (inv) new THREE.Matrix4().copy(inv).invert().decompose(a, q, v3()); else { a.copy(p.bones[i].position); if (i) a.add(P3[PARENT[i]]) } P3.push(a); Q.push(q) }
  const x = new Float64Array(N * 3); BONE.forEach((b, i) => { x[i * 3] = P3[b].x; x[i * 3 + 1] = P3[b].y + (i ? 0 : .095); x[i * 3 + 2] = P3[b].z }); const D = mkQ(BONES), F = Float64Array.from({ length: 12 }, (_, i) => +(i % 3 === 2)); frames(x, F, D)
  r = { p: P3, q: Q, k: D.map((d, i) => d.clone().invert().multiply(Q[i])), x, len: new Float64Array(LINK.length / 2), hip: v3(), fp: D[0].clone(), fc: D[2].clone() }; for (let i = 0; i < LINK.length; i += 2) r.len[i / 2] = dist(x, LINK[i], LINK[i + 1])
  r.hip.set(P3[0].x - (x[15] + x[18]) / 2, P3[0].y - (x[16] + x[19]) / 2, P3[0].z - (x[17] + x[20]) / 2).applyQuaternion(D[0].clone().invert()); rests.set(key, r); return r
}
const dist = (x: Float64Array, a: number, b: number) => Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2])
/** Turning of all big bones from the points. F: front of upper arms and thighs, so a stretched limb keeps its twist. */
function frames(x: Float64Array, F: Float64Array, D: THREE.Quaternion[]) {
  axes(x, P.HpL, P.HpR, P.Waist, -1, FP); axes(x, P.ShL, P.ShR, P.Neck, P.Waist, FC); basis(D[0], FP); basis(D[2], FC); D[1].copy(D[2])
  A3.set(x[0] - x[3], x[1] - x[4], x[2] - x[5]).normalize(); B3.set(FC[3], FC[4], FC[5]); D[4].copy(D[2]).premultiply(QA.setFromUnitVectors(B3, A3)); D[3].copy(D[2]).slerp(D[4], .5)
  for (let l = 0; l < 4; l++) {
    const [a, b, c] = LIMB[l], h = LB[l], f = S9; Y1.set(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]).normalize(); Z1.set(F[l * 3], F[l * 3 + 1], F[l * 3 + 2]); X1.crossVectors(Y1, Z1).normalize(); Z1.crossVectors(X1, Y1); set9(f, X1, Y1, Z1); basis(D[h], f)
    Y1.set(x[b * 3] - x[c * 3], x[b * 3 + 1] - x[c * 3 + 1], x[b * 3 + 2] - x[c * 3 + 2]).normalize(); X1.addScaledVector(Y1, -X1.dot(Y1)).normalize(); Z1.crossVectors(X1, Y1); set9(f, X1, Y1, Z1); basis(D[h + 1], f); D[h + 2].copy(D[h + 1])
  }
}
const S9 = new Float64Array(9), X1 = v3(), Y1 = v3(), Z1 = v3(), set9 = (f: Float64Array, a: V3, b: V3, c: V3) => { f[0] = a.x; f[1] = a.y; f[2] = a.z; f[3] = b.x; f[4] = b.y; f[5] = b.z; f[6] = c.x; f[7] = c.y; f[8] = c.z }

/* ------------------------------------------------------------------ *
 *  GETTING UP: a few rows of numbers, one way from the belly (and     *
 *  from the side), one from the back. Degrees and body units, seen    *
 *  from where the hips lay; z forward, x to the left.                 *
 * ------------------------------------------------------------------ */
const enum U { t, hy, hz, ap, ac, ah, roll, LH, RH = LH + 3, LF = RH + 3, RF = LF + 3, fl = RF + 3, fr, n }
const BELLY = [ // time, hip height, hip z, pelvis, chest and head tipped forward, roll left over | left hand | right hand | left foot | right foot | soles flat
  [0, .11, 0, 90, 90, 76, 1, .3, .06, .46, -.3, .06, .46, .1, .09, -.79, -.1, .09, -.79, 0, 0],
  [.5, .13, 0, 87, 64, 34, .35, .27, .05, .42, -.27, .05, .44, .11, .1, -.74, -.12, .1, -.7, 0, 0],
  [1, .44, -.07, 78, 72, 40, 0, .21, .05, .4, -.23, .05, .42, .11, .1, -.47, -.12, .1, -.45, 0, 0],
  [1.45, .47, -.03, 56, 52, 20, 0, .22, .05, .42, -.15, .4, .3, .11, .11, -.5, -.13, .085, .22, 0, 1],
  [1.85, .6, .07, 40, 38, 8, 0, .22, .42, .4, -.15, .5, .32, .11, .12, -.3, -.13, .085, .22, .1, 1],
  [2.2, .82, .16, 16, 17, 2, 0, .24, .74, .3, -.24, .74, .3, .11, .14, .02, -.12, .085, .22, .7, 1],
  [2.6, .9, .2, 0, 1, 0, 0, .22, .87, .2, -.22, .87, .22, .1, .085, .19, -.11, .085, .22, 1, 1]]
const BACK = [
  [0, .11, 0, -90, -88, -72, 1, .3, .05, -.02, -.3, .05, -.02, .12, .085, .78, -.12, .085, .78, 0, 0],
  [.45, .11, .01, -78, -58, -22, .4, .34, .05, -.24, -.34, .05, -.24, .14, .085, .46, -.13, .085, .52, 1, 1],
  [.95, .12, .04, -26, -8, 10, 0, .26, .32, .36, -.32, .05, -.2, .15, .085, .36, -.14, .085, .4, 1, 1],
  [1.4, .28, .14, 34, 46, 8, 0, .2, .22, .56, -.28, .06, .1, .14, .085, .3, -.14, .085, .32, 1, 1],
  [1.75, .5, .23, 50, 52, 14, 0, .18, .44, .52, -.19, .44, .5, .13, .085, .3, -.13, .085, .32, 1, 1],
  [2.1, .78, .28, 24, 24, 4, 0, .23, .7, .42, -.23, .7, .42, .12, .085, .3, -.12, .085, .32, 1, 1],
  [2.5, .9, .31, 0, 1, 0, 0, .22, .87, .31, -.22, .87, .32, .1, .085, .3, -.11, .085, .32, 1, 1]]
type Clip = { k: number[][]; m: number[][]; T: number; z: number }
const bake = (k: number[][]): Clip => { const sl = (i: number, e: number) => (k[i + 1][e] - k[i][e]) / (k[i + 1][0] - k[i][0]); return { k, T: k[k.length - 1][0], z: k[k.length - 1][U.hz], m: k.map((r, i) => r.map((_, e) => { if (!i || i === k.length - 1) return 0; const a = sl(i - 1, e), b = sl(i, e); return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.min(Math.abs(a), Math.abs(b))) })) } }
const CLIP = [bake(BELLY), bake(BACK)], ROW = new Float64Array(U.n), RAD1 = Math.PI / 180
function row(c: Clip, t: number) { let i = 0; while (i < c.k.length - 2 && c.k[i + 1][0] <= t) i++; const a = c.k[i], b = c.k[i + 1], d = b[0] - a[0], u = clamp((t - a[0]) / d), u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h3 = u3 - u2; for (let e = 1; e < U.n; e++) ROW[e] = h0 * a[e] + h1 * d * c.m[i][e] + (1 - h0) * b[e] + h3 * d * c.m[i + 1][e] }

const mkShape = (): Shape => ({ p: new THREE.Quaternion(), c: new THREE.Quaternion(), h: [0, 1, 0], d: new Float64Array(24), y: v3() }), SH = mkShape()
export type Phase = 'fall' | 'lie' | 'rise' | 'blend'
export class Ragdoll {
  phase: Phase = 'fall'; /** seconds in this phase */ t = 0; /** hardest knock this frame, m/s */ thud = 0; /** knock that the picture has not reached yet */ due = 0; /** which points touch the ground (bits), and the walls */ on = 0; private off: object | null = null; private soft = false; /** seconds since it began, whatever it lies on */ private whole = 0; private about: readonly Box[] = []; private was = 0; private sub = 0; /** from which part of the step on */ private from = new Float32Array(N * 2); /** speed of the whole body */ vx = 0; vy = 0; vz = 0
  /** points: now, one step ago, and when the last good step ended */ x = new Float64Array(N * 3); private a = new Float64Array(N * 3); private o = new Float64Array(N * 3); private v = new Float64Array(N * 3); private F = new Float64Array(12); private Fa = new Float64Array(12)
  private rest: Rest; private s: number; private len = new Float64Array(LINK.length / 2); private len0 = new Float64Array(LINK.length / 2); private k0 = mkQ(BONES); private kn = mkQ(BONES); private l0 = mkQ(4); private sh0 = [v3(), v3()]; private hip0 = v3(); private hold = new Float64Array(24)
  private gy = new Float64Array(N); /** where that height was read */ private gx = new Float64Array(N); private gz = new Float64Array(N); private wall = new Uint8Array(N); private plane = new Float64Array(N * 3); private energy = 1e9; private shift = new Float64Array(N * 3); private hit = new Uint8Array(N); private age = 0; private down: number; private tone: number; private T = 1; private grounded = 0; /** seconds left of lying on top of a vehicle */ private aboard = 0; private ride = 0; private still = 0; private side: number
  private clip: Clip = CLIP[0]; private ox = 0; private oy = 0; private oz = 0; private head = 0; private roll = 0; private flat = [0, 0]; private sx = 0; private sz = 0; private sy = 0; /** the ground it stands up from, right now */ private yo = 0; private bq = mkQ(BONES); private bh = v3(); private bs = [v3(), v3()]; done = false
  constructor(public p: Person, scene: THREE.Object3D, private g: Env, f: Fall) {
    if (p.g.parent !== scene) scene.attach(p.g); p.sit = 0; p.g.visible = true; p.g.updateWorldMatrix(true, true); const r = (this.rest = restOf(p)), s = (this.s = p.g.scale.x), B = p.bones, x = this.x
    BONE.forEach((b, i) => { const e = B[b].matrixWorld.elements; x[i * 3] = e[12]; x[i * 3 + 1] = e[13]; x[i * 3 + 2] = e[14]; if (!i) { const n = (.095 * s) / (Math.hypot(e[4], e[5], e[6]) || 1); x[0] += e[4] * n; x[1] += e[5] * n; x[2] += e[6] * n } })
    this.off = f.off ?? null; this.side = p.look.seed & 1 ? 1 : -1; this.down = f.down ?? 1.2; this.tone = clamp(f.tone ?? 1); this.T = lerp(.4, 1, this.tone)
    // how every bone really sits now, against what the points alone would say: that rest is kept and fades out, so the first picture is exactly the last one
    for (let i = 0; i < BONES; i++) B[i].getWorldQuaternion(WQ[i]); LB.forEach((b, l) => { A3.set(0, 0, 1).applyQuaternion(QA.copy(r.q[b]).invert()).applyQuaternion(WQ[b]); this.F[l * 3] = A3.x; this.F[l * 3 + 1] = A3.y; this.F[l * 3 + 2] = A3.z })
    frames(x, this.F, DQ); for (let i = 0; i < 17; i++) this.k0[i].copy(DQ[i]).invert().multiply(WQ[i]); for (let i = 0; i < 4; i++) this.l0[i].copy(B[J.ToL + i].quaternion); this.sh0[0].copy(B[J.ShL].position); this.sh0[1].copy(B[J.ShR].position)
    B[0].getWorldPosition(A3); this.hip0.set(A3.x - (x[15] + x[18]) / 2, A3.y - (x[16] + x[19]) / 2, A3.z - (x[17] + x[20]) / 2).applyQuaternion(QA.copy(DQ[0]).invert())
    for (let i = 0; i < LINK.length; i += 2) this.len0[i / 2] = dist(x, LINK[i], LINK[i + 1]); this.aims(this.hold)
    // speed of every point: the body as a whole, its turning, and the shove, strongest where it lands
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < N; i++) { cx += x[i * 3] * KG[i]; cy += x[i * 3 + 1] * KG[i]; cz += x[i * 3 + 2] * KG[i] } cx /= MASS; cy /= MASS; cz /= MASS; const w = f.spin
    for (let i = 0; i < N; i++) { const rx = x[i * 3] - cx, ry = x[i * 3 + 1] - cy, rz = x[i * 3 + 2] - cz; let X = f.v.x, Y = f.v.y, Z = f.v.z; if (w) { X += w.y * rz - w.z * ry; Y += w.z * rx - w.x * rz; Z += w.x * ry - w.y * rx } if (f.push && f.at) { const d = Math.hypot(x[i * 3] - f.at.x, x[i * 3 + 1] - f.at.y, x[i * 3 + 2] - f.at.z), k = Math.exp(-(d * d) / .12); X += f.push.x * k; Y += f.push.y * k; Z += f.push.z * k } this.v[i * 3] = X; this.v[i * 3 + 1] = Y; this.v[i * 3 + 2] = Z }
    this.shift.set(x); this.untangle(); for (let i = 0; i < N * 3; i++) this.shift[i] -= x[i]; this.a.set(x); this.Fa.set(this.F); for (let i = 0; i < N; i++) this.gy[i] = g.ground(x[i * 3], x[i * 3 + 2], x[i * 3 + 1] + .15)
  }
  /** Lying still: costs nothing. */
  get asleep() { return this.phase === 'lie' }
  /** Something heavy runs into somebody who lies there or is getting up: loose again. */
  again() { if (this.phase !== 'lie' && this.phase !== 'rise') return; this.phase = 'fall'; this.t = 0; this.age = 1; this.grounded = .6; this.T = .05; this.still = 0; this.energy = 1e9; this.v.fill(0); this.a.set(this.x); this.Fa.set(this.F); for (let i = 0; i < N; i++) this.gx[i] = NaN }
  /** Calls f for every point that rests on the ground or leans on a wall, at its place in the picture; `k` = how far that is between the last two steps. The object is reused. */
  touching(f: (t: Touch) => void, k: number) {
    if (this.phase !== 'fall') return; const x = this.x, a = this.a, e = MARK, W = this.plane; for (let i = 0; i < N; i++) for (let w = 0; w < 2; w++) { if (!(this.on & (1 << (i + w * N))) || this.from[i + w * N] > k) continue; const q = i * 3, r = RAD[i] * this.s; e.nx = w ? W[q] : 0; e.ny = w ? 0 : 1; e.nz = w ? W[q + 1] : 0; e.push = KG[i] * G; e.x = a[q] + (x[q] - a[q]) * k - e.nx * r; e.y = w ? a[q + 1] + (x[q + 1] - a[q + 1]) * k : this.gy[i]; e.z = a[q + 2] + (x[q + 2] - a[q + 2]) * k - e.nz * r; f(e) }
  }
  /** Middle of the hips. */
  get at(): XYZ { const x = this.x; return { x: (x[15] + x[18]) / 2, y: (x[16] + x[19]) / 2, z: (x[17] + x[20]) / 2 } }
  /** Between the shoulders. Together with `at` (the hips) this is what pushes loose things aside. */
  get chest(): XYZ { const x = this.x; return { x: (x[6] + x[9]) / 2, y: (x[7] + x[10]) / 2, z: (x[8] + x[11]) / 2 } }
  /** Gets up now, or in `sec` seconds. */
  wake(sec = 0) { this.down = this.phase === 'lie' ? this.t + sec : sec }

  /** A hand may already be inside a wall when it starts: every joint is put on the same side as the body. The body itself goes to the side where the feet or the vehicle are, for a thin wall never lets go of what starts in the middle of it. */
  private untangle() {
    const x = this.x, w = P.Waist * 3, y = x[w + 1], r = RAD[P.Waist] * this.s, X = x[w], Z = x[w + 2], free = (a: number, b: number) => { PT.x = a; PT.z = b; return !this.wallAt(PT, y, r) }
    if (!free(X, Z)) { const m = this.p.g.matrixWorld.elements, o = this.off as { x?: number; z?: number } | null; let fx = NaN, fz = NaN; if (free(m[12], m[14])) { fx = m[12]; fz = m[14] } else if (o && Number.isFinite(o.x) && free(o.x!, o.z!)) { fx = o.x!; fz = o.z! } else for (let d = .1; d < 1.3 && fx !== fx; d += .1) for (let a = 0; a < 8; a++) if (free(X + Math.sin(a * .785) * d, Z + Math.cos(a * .785) * d)) { fx = X + Math.sin(a * .785) * d; fz = Z + Math.cos(a * .785) * d; break } if (fx === fx && Math.hypot(fx - X, fz - Z) < 1.6) this.walk(fx, fz, P.Waist, false) }
    for (const i of OUTWARD) this.walk(x[ON[i] * 3], x[ON[i] * 3 + 2], i, false) }
  /** Takes a point from (fx, fz) to where it wants to be in short steps, so nothing slips through a thin wall. */
  private walk(fx: number, fz: number, i: number, slow: boolean) {
    const x = this.x, q = i * 3, r = RAD[i] * this.s, tx = x[q], tz = x[q + 2], L = Math.hypot(tx - fx, tz - fz), n = clamp(Math.ceil(L / (r * .8)), 1, 12); let hit = false; PT.x = fx; PT.z = fz; for (let k = 1; k <= n; k++) { PT.x += (tx - fx) / n; PT.z += (tz - fz) / n; if (this.wallAt(PT, x[q + 1], r)) hit = true } if (!hit) return
    const dx = PT.x - tx, dz = PT.z - tz, d = Math.hypot(dx, dz); x[q] = PT.x; x[q + 2] = PT.z; if (!slow || d < 1e-5) return; const v = this.v, nx = dx / d, nz = dz / d, vn = v[q] * nx + v[q + 2] * nz; if (vn < 0) { const tx2 = v[q] - vn * nx, tz2 = v[q + 2] - vn * nz, k = Math.max(0, 1 - (.4 * -vn) / (Math.hypot(tx2, tz2) + 1e-6)); v[q] = tx2 * k - vn * .1 * nx; v[q + 2] = tz2 * k - vn * .1 * nz; v[q + 1] *= .97 }
  }
  /** Direction of every limb part inside the pelvis or the chest: left, up, front. */
  private aims(o: Float64Array, x: Float64Array = this.x) { axes(x, P.HpL, P.HpR, P.Waist, -1, FP); axes(x, P.ShL, P.ShR, P.Neck, P.Waist, FC); for (let l = 0; l < 4; l++) { const L = LIMB[l], f = L[4] ? FP : FC; for (let e = 0; e < 2; e++) { const a = L[e] * 3, b = L[e + 1] * 3, X = x[b] - x[a], Y = x[b + 1] - x[a + 1], Z = x[b + 2] - x[a + 2], n = Math.hypot(X, Y, Z) || 1; for (let c = 0; c < 3; c++) o[l * 6 + e * 3 + c] = (X * f[c * 3] + Y * f[c * 3 + 1] + Z * f[c * 3 + 2]) / n } } }

  /* ---------------- one step of 1/60 s ---------------- */
  step(boxes: readonly Box[]) {
    this.t += DT; this.age += DT; if (this.phase === 'lie') { this.a.set(this.x); this.Fa.set(this.F); if (this.t >= this.down) this.stand(); return } if (this.phase === 'rise') { this.climb(); return } if (this.phase === 'blend') { if (this.t >= .34) this.done = true; return }
    const x = this.x, a = this.a, o = this.o, v = this.v, g = this.g, s = this.s; a.set(x); this.Fa.set(this.F); let touch = 0; this.thud = 0; this.about = boxes; this.was = this.on; this.on = 0
    // muscles: hold the pose for a moment, then try to catch the fall, then let go once the ground is there
    if (this.grounded > 0 || this.tone < .5) this.T += (.05 - this.T) * (1 - Math.exp(-DT / (this.tone < .5 ? .16 : .4))); const T = this.T, w = lerp(1.5, 17, T) * H, pull = w * w, kd = 1 - Math.exp(-(1.1 + 13 * T + 9 * smooth(.2, 1.4, this.grounded)) * H), e = smooth(0, .5, this.age); this.want(smooth(.04, .26, this.age), smooth(0, .5, this.grounded))
    for (let i = 0; i < this.len.length; i++) this.len[i] = lerp(this.len0[i], this.rest.len[i] * s, e)
    let pushed = false; for (let i = 0; i < N; i++) { const q = i * 3, tx = x[q] + v[q] * DT, tz = x[q + 2] + v[q + 2] * DT; this.hit[i] = 0; if (this.grounded < .6 || !(Math.hypot(tx - this.gx[i], tz - this.gz[i]) < .03)) { this.gy[i] = g.ground(tx, tz, x[q + 1] + .15 * s); this.gx[i] = tx; this.gz[i] = tz } this.ahead(i, x[q], x[q + 2], tx, tz) }
    const drag = .05 + 1.5 * smooth(.4, 1, this.grounded) + 9 * smooth(1.2, 2.6, this.grounded), kv = Math.exp(-drag * H)
    // nobody comes to rest kneeling with the hips in the air: they tip over to one side
    const high = Math.min(x[P.HpL * 3 + 1] - this.gy[P.HpL], x[P.HpR * 3 + 1] - this.gy[P.HpR]) / s; if (this.grounded > .25 && high > .2) { axes(x, P.HpL, P.HpR, P.Waist, -1, FP); const n = Math.hypot(FP[0], FP[2]), k = (6 * smooth(.2, .32, high) * DT * this.side) / (n || 1); if (n > .3) { for (const i of HIPS) { v[i * 3] += FP[0] * k; v[i * 3 + 2] += FP[2] * k } for (const i of KNEES) { v[i * 3] -= FP[0] * k * 1.8; v[i * 3 + 2] -= FP[2] * k * 1.8 } } }
    if (this.off && this.age > .05) { let astride = false; for (const b of boxes) if (b.tag === this.off && this.within(b)) astride = true; if (!astride || this.age > .7) { this.off = astride ? this.off : null; this.soft = astride } }
    for (let n = 0; n < SUB; n++) {
      this.sub = n / SUB; for (let i = 0; i < N; i++) { const q = i * 3; v[q + 1] -= G * H; const sp = Math.hypot(v[q], v[q + 1], v[q + 2]), k = sp > FAST ? FAST / sp : 1; for (let c = 0; c < 3; c++) { o[q + c] = x[q + c]; x[q + c] += (v[q + c] *= k) * H } }
      this.links(2); this.inside(pull); this.links(1)
      for (let i = 0; i < N; i++) { // ground
        const q = i * 3, d = this.gy[i] + RAD[i] * s - x[q + 1]; if (this.wall[i]) this.lean(i); if (d <= 0) continue; const up = clamp(o[q + 1] - x[q + 1], 0, d), more = Math.min(d - up, .012); x[q + 1] += up + more; o[q + 1] += more; this.hit[i] |= 1; const dx = x[q] - o[q], dz = x[q + 2] - o[q + 2], L = Math.hypot(dx, dz), f = (i >= P.HaL ? .8 : .68) * up, k = L > f ? f / L : 1; x[q] -= dx * k; x[q + 2] -= dz * k
      }
      for (const b of boxes) if (!this.off || b.tag !== this.off) this.against(b, n * H, .03); else if (this.soft) this.against(b, n * H, .004)
      if (boxes.length) for (let i = 0; i < N; i++) { const q = i * 3, d = this.gy[i] + RAD[i] * s - .015 - x[q + 1]; if (d > 0) { x[q + 1] += d; o[q + 1] += d } } // whatever lies on top, the ground has the last word
      for (let i = 0; i < N; i++) { // back to speeds; being lifted out of something never throws it
        const q = i * 3, was = v[q + 1]; v[q] = (x[q] - o[q]) / H; let vy = (x[q + 1] - o[q + 1]) / H; v[q + 2] = (x[q + 2] - o[q + 2]) / H; if (this.hit[i] & 1) { if (was < -.6) this.thud = Math.max(this.thud, -was * (KG[i] > 4 ? 1 : .4)); vy = Math.min(vy, Math.max(was, -was * .12)) } v[q + 1] = vy; if (this.hit[i] & 2) pushed = true; this.hit[i] = 0
        if (x[q + 1] < this.gy[i] + RAD[i] * s + .02) { touch |= 1 << i; this.meet(i) }
      }
      this.calm(kd, kv)
    }
    this.budget(pushed ? 1e9 : 12 * T); for (let i = 0; i < N; i++) this.walk(a[i * 3], a[i * 3 + 2], i, true); this.turnFronts()
    const trunk = touch & 0b1111111; if (trunk) this.grounded += DT; let e2 = 0; for (let i = 0; i < N * 3; i++) e2 += (x[i] - a[i]) ** 2 * KG[(i / 3) | 0]; if (!Number.isFinite(e2)) { x.set(a); v.fill(0); this.F.set(this.Fa); e2 = 0; this.age = 99 }
    if (this.aboard <= 0) this.ride = 0; else { this.ride += DT; this.aboard -= DT; this.age = Math.min(this.age, 4) } const slow = Math.sqrt(e2 / MASS) / DT; this.still = this.aboard <= 0 && !(high > .3 && this.age < 5) && slow < .16 + .1 * smooth(1.5, 3, this.grounded) + .5 * smooth(3, 5, this.age) && touch ? this.still + DT : 0; this.whole += DT; if (this.still > .3 || (this.age > 7 && touch) || this.age > 12 || (this.whole > 14 && slow < 1)) { v.fill(0); this.vx = this.vy = this.vz = 0; this.still = 0; this.phase = 'lie'; this.t = 0 }
  }
  /** What moves and what is lifted, together, may only shrink: muscles add a little, a vehicle may add what it likes. */
  private budget(more: number) { const x = this.x, v = this.v; let k = 0, h = 0; for (let i = 0; i < N; i++) { const q = i * 3; k += .5 * KG[i] * (v[q] * v[q] + v[q + 1] * v[q + 1] + v[q + 2] * v[q + 2]); h += KG[i] * G * x[q + 1] } const max = this.energy + more; if (k + h > max) { const f = Math.sqrt(clamp((max - h) / (k || 1))); for (let i = 0; i < N * 3; i++) v[i] *= f; this.energy = Math.max(h, max) } else this.energy = k + h }
  /** Is any joint still inside this box? */
  private within(b: Box) { const x = this.x; QB.copy(b.q).invert(); for (let i = 0; i < N; i++) { const q = i * 3, r = RAD[i] * this.s; A3.set(x[q] - b.x, x[q + 1] - b.y, x[q + 2] - b.z).applyQuaternion(QB); if (Math.abs(A3.x) < b.hx + r && Math.abs(A3.y) < b.hy + r && Math.abs(A3.z) < b.hz + r) return true } return false }
  /** Is a wall in the way of this point during the next step? Then it is a plane it can lean on. */
  private ahead(i: number, x: number, z: number, tx: number, tz: number) {
    const r = RAD[i] * this.s, n = clamp(Math.ceil(Math.hypot(tx - x, tz - z) / (r * .8)), 1, 8), y = this.x[i * 3 + 1], W = this.plane, q = i * 3; let hit = false; PT.x = x; PT.z = z; for (let k = 1; k <= n; k++) { PT.x += (tx - x) / n; PT.z += (tz - z) / n; if (this.wallAt(PT, y, r)) hit = true } this.wall[i] = 0; if (!hit) return
    const dx = PT.x - tx, dz = PT.z - tz, d = Math.hypot(dx, dz); if (d < 1e-6) return; W[q] = dx / d; W[q + 1] = dz / d; W[q + 2] = (PT.x * dx + PT.z * dz) / d; this.wall[i] = 1
  }
  private meet(b: number) { const m = 1 << b; if (this.on & m) return; this.on |= m; this.from[b] = this.was & m ? 0 : this.sub }
  private lean(i: number) {
    const x = this.x, o = this.o, W = this.plane, q = i * 3, nx = W[q], nz = W[q + 1], d = W[q + 2] - x[q] * nx - x[q + 2] * nz; if (d <= 0) return; this.meet(N + i); const go = clamp((o[q] - x[q]) * nx + (o[q + 2] - x[q + 2]) * nz, 0, d), more = Math.min(d - go, .004), k = go + more; if (go > .6 * H) this.thud = Math.max(this.thud, (go / H) * (KG[i] > 4 ? 1 : .4)); x[q] += nx * k; x[q + 2] += nz * k; o[q] += nx * more; o[q + 2] += nz * more
    const tx = x[q] - o[q], ty = x[q + 1] - o[q + 1], tz = x[q + 2] - o[q + 2], t = -tx * nz + tz * nx, L = Math.hypot(t, ty), f = L > .4 * go ? (.4 * go) / L : 1; x[q] += nz * t * f; x[q + 2] -= nx * t * f; x[q + 1] -= ty * f
  }
  private wallAt(p: XZ, y: number, r: number) { return this.g.wall ? this.g.wall(p, y, r) : false }
  private links(n: number) { const x = this.x, L = this.len; for (; n > 0; n--) for (let i = 0; i < LINK.length; i += 2) { const a = LINK[i] * 3, b = LINK[i + 1] * 3, wa = 1 / KG[LINK[i]], wb = 1 / KG[LINK[i + 1]], dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d = Math.hypot(dx, dy, dz) || 1e-6, k = (L[i / 2] - d) / d / (wa + wb); x[a] += dx * k * wa; x[a + 1] += dy * k * wa; x[a + 2] += dz * k * wa; x[b] -= dx * k * wb; x[b + 1] -= dy * k * wb; x[b + 2] -= dz * k * wb } }

  private aim = new Float64Array(24)
  /** Where the limbs want to be: g = from the pose at the start to catching the fall, l = then to lying loose. */
  private want(g: number, l: number) {
    axes(this.x, P.ShL, P.ShR, P.Neck, P.Waist, FC); let X = this.vx * .13, Y = this.vy * .06 - .75, Z = this.vz * .13; const n = Math.hypot(X, Y, Z) || 1; X /= n; Y /= n; Z /= n; const gx = X * FC[0] + Y * FC[1] + Z * FC[2], gy = X * FC[3] + Y * FC[4] + Z * FC[5], gz = X * FC[6] + Y * FC[7] + Z * FC[8]
    for (let q = 0; q < 2; q++) { // arms go to where the ground comes from, in front of the face; knees come up a little, never both the same
      const s = q ? -1 : 1, u = s === this.side ? 1 : .72; this.mix(g, l, q * 6, s * .38 + gx * .75 * u, -.25 + gy * .55, .5 * u + Math.max(-.7, gz * .8), s * .55, -.8, .12); this.mix(g, l, q * 6 + 3, gx * .7 - s * .2, gy * .5 + .22, .75 + Math.max(-.6, gz * .6), s * .25, -.8, .42); this.mix(g, l, 12 + q * 6, s * .2, -.85, .62 * u, s * .2, -.96, .14 * u); this.mix(g, l, 15 + q * 6, s * .06, -.75, -.62 * u, s * .06, -.97, -.24 * u)
    }
  }
  private mix(g: number, l: number, i: number, x: number, y: number, z: number, lx: number, ly: number, lz: number) { const h = this.hold, A = this.aim, a = lerp(lerp(h[i], x, g), lx, l), b = lerp(lerp(h[i + 1], y, g), ly, l), c = lerp(lerp(h[i + 2], z, g), lz, l), n = Math.hypot(a, b, c) || 1; A[i] = a / n; A[i + 1] = b / n; A[i + 2] = c / n }
  /** Joint limits, muscles and parts that touch: all of it inside the body, so the body as a whole must neither speed up nor start to turn by it. */
  private inside(pull: number) {
    const x = this.x, o = this.o, L = this.len, s = this.s; KEEP.set(x); OUT.fill(0); easy = SOFT * (1 - smooth(1, 2, this.grounded)); axes(x, P.HpL, P.HpR, P.Waist, -1, FP); axes(x, P.ShL, P.ShR, P.Neck, P.Waist, FC); let k = pull * 2
    { // back: bends forward far, backwards little
      const X = FC[3], Y = FC[4], Z = FC[5], l = X * FP[0] + Y * FP[1] + Z * FP[2], u = X * FP[3] + Y * FP[4] + Z * FP[5], f = X * FP[6] + Y * FP[7] + Z * FP[8], m = dist(x, P.Neck, P.Waist); for (const i of TOP) { this.pull(i, FP, -l * k * m, 0, (.12 - f) * k * m); this.stop(i, P.Waist * 3, FP, (clamp(l, -.45, .45) - l) * m, (Math.max(u, .5) - u) * m, (clamp(f, -.32, .8) - f) * m) }
      { const a = clamp(l, -.45, .45), b = Math.max(u, .5), c = clamp(f, -.32, .8); if (a !== l || b !== u || c !== f) { const n = Math.hypot(a, b, c), wx = (a * FP[0] + b * FP[3] + c * FP[6]) / n, wy = (a * FP[1] + b * FP[4] + c * FP[7]) / n, wz = (a * FP[2] + b * FP[5] + c * FP[8]) / n; this.roll3(TOPS, Y * wz - Z * wy, Z * wx - X * wz, X * wy - Y * wx, .5); this.roll3(LEGS, Z * wy - Y * wz, X * wz - Z * wx, Y * wx - X * wy, .5) } }
      const tw = Math.atan2(FC[0] * FP[6] + FC[1] * FP[7] + FC[2] * FP[8], FC[0] * FP[0] + FC[1] * FP[1] + FC[2] * FP[2]), t = (clamp(tw, -.55, .55) - tw) * .16; this.pull(P.ShL * 3, FC, 0, 0, -tw * k * .16); this.pull(P.ShR * 3, FC, 0, 0, tw * k * .16); if (t) { this.stop(P.ShL * 3, P.Neck * 3, FC, 0, 0, t); this.stop(P.ShR * 3, P.Neck * 3, FC, 0, 0, -t); this.stop(P.HpL * 3, P.Waist * 3, FP, 0, 0, -t * .6); this.stop(P.HpR * 3, P.Waist * 3, FP, 0, 0, t * .6); const e = tw - clamp(tw, -.55, .55); this.roll3(TOPS, X * e, Y * e, Z * e, .5); this.roll3(LEGS, -X * e, -Y * e, -Z * e, .5) }
    }
    { const n = L[9], X = (x[0] - x[3]) / n, Y = (x[1] - x[4]) / n, Z = (x[2] - x[5]) / n, l = X * FC[0] + Y * FC[1] + Z * FC[2], u = X * FC[3] + Y * FC[4] + Z * FC[5], f = X * FC[6] + Y * FC[7] + Z * FC[8]; k = pull * 3 + .01; this.pull(0, FC, -l * k * n, 0, (.3 - f) * k * n); this.stop(0, P.Neck * 3, FC, (clamp(l, -.55, .55) - l) * n, (Math.max(u, .6) - u) * n, (clamp(f, -.4, .7) - f) * n) }
    for (let q = 0; q < 4; q++) {
      const M = LIMB[q], sd = M[3], leg = M[4], f = leg ? FP : FC, A = M[0] * 3, B = M[1] * 3, C = M[2] * 3, l1 = L[10 + q * 2], l2 = L[11 + q * 2], W = this.aim, i = q * 6; let X = (x[B] - x[A]) / l1, Y = (x[B + 1] - x[A + 1]) / l1, Z = (x[B + 2] - x[A + 2]) / l1, out = (X * f[0] + Y * f[1] + Z * f[2]) * sd, up = X * f[3] + Y * f[4] + Z * f[5], fr = X * f[6] + Y * f[7] + Z * f[8]
      let o1: number, u1: number, f1: number; if (leg) { o1 = clamp(out, -.24, .72); f1 = Math.max(fr, up < 0 ? -.3 : .2); u1 = Math.min(up, .4) } else { o1 = Math.max(out, fr > .2 ? -.5 : -.12); f1 = Math.max(fr, -.68); u1 = Math.min(up, .95) }
      this.pull(B, f, (W[i] - out * sd) * pull * l1, (W[i + 1] - up) * pull * l1, (W[i + 2] - fr) * pull * l1); this.stop(B, A, f, (o1 - out) * sd * l1, (u1 - up) * l1, (f1 - fr) * l1)
      // elbow and knee: hinges, seen from the limb they hang on
      const n = Math.hypot(X, Y, Z) || 1; X /= n; Y /= n; Z /= n; swing(f, X, Y, Z); const x2 = (x[C] - x[B]) / l2, y2 = (x[C + 1] - x[B + 1]) / l2, z2 = (x[C + 2] - x[B + 2]) / l2; HF[0] = X; HF[1] = Y; HF[2] = Z; HF[3] = Y * S3[2] - Z * S3[1]; HF[4] = Z * S3[0] - X * S3[2]; HF[5] = X * S3[1] - Y * S3[0]; HF[6] = S3[0]; HF[7] = S3[1]; HF[8] = S3[2]
      const al = x2 * X + y2 * Y + z2 * Z, sw = x2 * HF[3] + y2 * HF[4] + z2 * HF[5], fw = x2 * HF[6] + y2 * HF[7] + z2 * HF[8]; k = pull * 1.2 * l2; this.pull(C, ID, (W[i + 3] * f[0] + W[i + 4] * f[3] + W[i + 5] * f[6] - x2) * k, (W[i + 3] * f[1] + W[i + 4] * f[4] + W[i + 5] * f[7] - y2) * k, (W[i + 3] * f[2] + W[i + 4] * f[5] + W[i + 5] * f[8] - z2) * k)
      this.stop(C, B, HF, (Math.max(al, -.78) - al) * l2, ((leg ? clamp(sw, -.3, .3) : clamp(sw, -.85, .85)) - sw) * l2, ((leg ? Math.min(fw, .03) : Math.max(fw, -.12)) - fw) * l2)
    }
    for (let i = 0; i < APART.length; i += 3) { const a = APART[i] * 3, b = APART[i + 1] * 3, m = APART[i + 2] * s, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= m * m || d2 < 1e-8) continue; const d = Math.sqrt(d2), wa = 1 / KG[APART[i]], wb = 1 / KG[APART[i + 1]], in1 = -((dx - o[a] + o[b]) * dx + (dy - o[a + 1] + o[b + 1]) * dy + (dz - o[a + 2] + o[b + 2]) * dz) / d, go = clamp(in1, 0, m - d), rest = Math.min((m - d - go) * .3, easy), k1 = go / d / (wa + wb), k2 = rest / d / (wa + wb); for (let c = 0; c < 3; c++) { const D = c ? (c > 1 ? dz : dy) : dx; x[a + c] += D * k1 * wa; x[b + c] -= D * k1 * wb; OUT[a + c] += D * k2 * wa; OUT[b + c] -= D * k2 * wb } }
    this.balance(x, KEEP); KEEP.set(x); for (let i = 0; i < N * 3; i++) x[i] += OUT[i]; this.balance(x, KEEP); for (let i = 0; i < N * 3; i++) o[i] += x[i] - KEEP[i]
  }
  /** A muscle: moves point i a little along the axes f, and that is meant to give it speed. */
  private pull(i: number, f: Float64Array, a: number, b: number, c: number) { const x = this.x; x[i] += a * f[0] + b * f[3] + c * f[6]; x[i + 1] += a * f[1] + b * f[4] + c * f[7]; x[i + 2] += a * f[2] + b * f[5] + c * f[8] }
  /** The end of a joint's range: takes away the speed that goes further against it, and slides the rest back without giving any. j is the joint that point i hangs on. */
  private stop(i: number, j: number, f: Float64Array, a: number, b: number, c: number) {
    if (!a && !b && !c) return; const x = this.x, o = this.o; let X = a * f[0] + b * f[3] + c * f[6], Y = a * f[1] + b * f[4] + c * f[7], Z = a * f[2] + b * f[5] + c * f[8]; const rx = x[i] - x[j], ry = x[i + 1] - x[j + 1], rz = x[i + 2] - x[j + 2], t = (X * rx + Y * ry + Z * rz) / (rx * rx + ry * ry + rz * rz || 1); X -= t * rx; Y -= t * ry; Z -= t * rz; const d = Math.hypot(X, Y, Z); if (d < 1e-6) return
    const go = clamp(-((rx - o[i] + o[j]) * X + (ry - o[i + 1] + o[j + 1]) * Y + (rz - o[i + 2] + o[j + 2]) * Z) / d, 0, d) / d, k = Math.min((1 - go) * .3, easy / d); x[i] += X * go; x[i + 1] += Y * go; x[i + 2] += Z * go; OUT[i] += X * k; OUT[i + 1] += Y * k; OUT[i + 2] += Z * k
  }
  /** Turns the upper or the lower half as one piece around the waist, limbs and all, so nothing gets bent instead. (a, b, c) = axis times angle. */
  private roll3(set: readonly number[], a: number, b: number, c: number, share: number) { const x = this.x, w = P.Waist * 3, d = Math.hypot(a, b, c); if (d < 1e-4) return; const k = Math.min(share * .3, .035 / d); a *= k; b *= k; c *= k; for (const i of set) { const q = i * 3, X = x[q] - x[w], Y = x[q + 1] - x[w + 1], Z = x[q + 2] - x[w + 2]; OUT[q] += b * Z - c * Y; OUT[q + 1] += c * X - a * Z; OUT[q + 2] += a * Y - b * X } }
  /** Takes the whole-body share out of the change x - was: middle and turning stay as they were. */
  private balance(x: Float64Array, was: Float64Array) {
    let cx = 0, cy = 0, cz = 0, px = 0, py = 0, pz = 0; for (let i = 0; i < N; i++) { const q = i * 3, m = KG[i]; cx += x[q] * m; cy += x[q + 1] * m; cz += x[q + 2] * m; px += (x[q] - was[q]) * m; py += (x[q + 1] - was[q + 1]) * m; pz += (x[q + 2] - was[q + 2]) * m } cx /= MASS; cy /= MASS; cz /= MASS; px /= MASS; py /= MASS; pz /= MASS
    let lx = 0, ly = 0, lz = 0; I6.fill(0); for (let i = 0; i < N; i++) { const q = i * 3, m = KG[i], X = x[q] - cx, Y = x[q + 1] - cy, Z = x[q + 2] - cz, dx = x[q] - was[q] - px, dy = x[q + 1] - was[q + 1] - py, dz = x[q + 2] - was[q + 2] - pz; lx += m * (Y * dz - Z * dy); ly += m * (Z * dx - X * dz); lz += m * (X * dy - Y * dx); inert(m, X, Y, Z) }
    solve(lx, ly, lz); const wx = W3[0], wy = W3[1], wz = W3[2]; for (let i = 0; i < N; i++) { const q = i * 3, X = x[q] - cx, Y = x[q + 1] - cy, Z = x[q + 2] - cz; x[q] -= px + wy * Z - wz * Y; x[q + 1] -= py + wz * X - wx * Z; x[q + 2] -= pz + wx * Y - wy * X }
  }
  /** Limbs lose their own wobble, the body as a whole keeps moving and turning. */
  private calm(kd: number, all: number) {
    const x = this.x, v = this.v; let cx = 0, cy = 0, cz = 0, px = 0, py = 0, pz = 0; for (let i = 0; i < N; i++) { const q = i * 3, m = KG[i]; cx += x[q] * m; cy += x[q + 1] * m; cz += x[q + 2] * m; px += v[q] * m; py += v[q + 1] * m; pz += v[q + 2] * m } cx /= MASS; cy /= MASS; cz /= MASS; px /= MASS; py /= MASS; pz /= MASS
    let lx = 0, ly = 0, lz = 0; I6.fill(0); for (let i = 0; i < N; i++) { const q = i * 3, m = KG[i], X = x[q] - cx, Y = x[q + 1] - cy, Z = x[q + 2] - cz; lx += m * (Y * v[q + 2] - Z * v[q + 1]); ly += m * (Z * v[q] - X * v[q + 2]); lz += m * (X * v[q + 1] - Y * v[q]); inert(m, X, Y, Z) }
    solve(lx, ly, lz); const wx = W3[0], wy = W3[1], wz = W3[2]; for (let i = 0; i < N; i++) { const q = i * 3, X = x[q] - cx, Y = x[q + 1] - cy, Z = x[q + 2] - cz; v[q] = (v[q] + (px + wy * Z - wz * Y - v[q]) * kd) * all; v[q + 1] = (v[q + 1] + (py + wz * X - wx * Z - v[q + 1]) * kd) * all; v[q + 2] = (v[q + 2] + (pz + wx * Y - wy * X - v[q + 2]) * kd) * all } this.vx = px; this.vy = py; this.vz = pz
  }
  /** Against a vehicle, which may be moving. It never takes anybody along faster than it goes itself. */
  private against(b: Box, ahead: number, out: number) {
    const x = this.x, o = this.o, R = b.hx + b.hy + b.hz + .3, bx = b.x + b.vx * ahead, by = b.y + b.vy * ahead, bz = b.z + b.vz * ahead; if (Math.abs(x[P.Waist * 3] - bx) > R + 1 || Math.abs(x[P.Waist * 3 + 2] - bz) > R + 1) return; QA.copy(b.q); QB.copy(b.q).invert(); const w = P.Waist * 3, low = x[w + 1] - this.gy[P.Waist] < .5 * this.s, side = A3.set(x[w] - bx, x[w + 1] - by, x[w + 2] - bz).applyQuaternion(QB).x < 0 ? -1 : 1; C3.set(side, 0, 0).applyQuaternion(QA)
    for (let i = 0; i < N; i++) {
      const q = i * 3, rr = RAD[i] * this.s + b.r; A3.set(x[q] - bx, x[q + 1] - by, x[q + 2] - bz).applyQuaternion(QB); const cx = b.hx - b.r, cy = b.hy - b.r, cz = b.hz - b.r, ex = Math.abs(A3.x) - cx, ey = Math.abs(A3.y) - cy, ez = Math.abs(A3.z) - cz; if (ex > rr || ey > rr || ez > rr) continue; let pen: number
      if (ex > 0 || ey > 0 || ez > 0) { B3.set(ex > 0 ? Math.sign(A3.x) * ex : 0, ey > 0 ? Math.sign(A3.y) * ey : 0, ez > 0 ? Math.sign(A3.z) * ez : 0); const d = B3.length(); if (d >= rr) continue; pen = rr - d; B3.divideScalar(d || 1) } else if (ey > ex && ey > ez && A3.y > 0) { B3.set(0, 1, 0); pen = rr - ey } else if (ex > ez) { B3.set(Math.sign(A3.x) || 1, 0, 0); pen = rr - ex } else { B3.set(0, 0, Math.sign(A3.z) || 1); pen = rr - ez }
      if (low && Math.abs(B3.z) > .5) { B3.y = 0; B3.x = side * Math.abs(B3.z); B3.normalize() } // somebody on the road slides out to the side instead of being pushed along
      B3.applyQuaternion(QA); const rx = x[q] - bx, ry = x[q + 1] - by, rz = x[q + 2] - bz, ux = (b.vx + b.wy * rz - b.wz * ry) * H, uy = (b.vy + b.wz * rx - b.wx * rz) * H, uz = (b.vz + b.wx * ry - b.wy * rx) * H, un = ux * B3.x + uy * B3.y + uz * B3.z, vn = (x[q] - o[q]) * B3.x + (x[q + 1] - o[q + 1]) * B3.y + (x[q + 2] - o[q + 2]) * B3.z; if (vn < un - .6 * H) this.thud = Math.max(this.thud, ((un - vn) / H) * (KG[i] > 4 ? 1 : .4))
      const go = Math.min(pen, Math.max(0, un - vn) + .004); x[q] += B3.x * go; x[q + 1] += B3.y * go; x[q + 2] += B3.z * go; const keep = pen - go; if (keep > 0) { const k = Math.min(keep, out); x[q] += B3.x * k; x[q + 1] += B3.y * k; x[q + 2] += B3.z * k; o[q] += B3.x * k; o[q + 1] += B3.y * k; o[q + 2] += B3.z * k } // the rest of the way out without gaining speed
      let tx = x[q] - o[q] - ux, ty = x[q + 1] - o[q + 1] - uy, tz = x[q + 2] - o[q + 2] - uz; const n = tx * B3.x + ty * B3.y + tz * B3.z; tx -= n * B3.x; ty -= n * B3.y; tz -= n * B3.z; const top = b.y - this.gy[P.Waist] > .4 && ((B3.y > .5 && !(low && this.grounded > .8)) || (!low && this.age > .4)), mu = top ? .1 : .35; if (top) { this.aboard = .3; const off = (7 + 9 * Math.min(2, this.ride)) * H * H; x[q] += C3.x * off; x[q + 2] += C3.z * off } /* nobody stays lying on a bonnet or a roof */ const t = Math.hypot(tx, ty, tz), k = t > mu * go ? (mu * go) / t : 1; x[q] -= tx * k; x[q + 1] -= ty * k; x[q + 2] -= tz * k; this.hit[i] |= 2
    }
  }
  /** The front of each limb follows the way its hinge bends, slowly, so a stretched arm does not spin. */
  private turnFronts() {
    const x = this.x, F = this.F; axes(x, P.HpL, P.HpR, P.Waist, -1, FP); axes(x, P.ShL, P.ShR, P.Neck, P.Waist, FC); for (let l = 0; l < 4; l++) {
      const [a, b, c, , leg] = LIMB[l]; A3.set(x[b * 3] - x[a * 3], x[b * 3 + 1] - x[a * 3 + 1], x[b * 3 + 2] - x[a * 3 + 2]).normalize(); swing(leg ? FP : FC, A3.x, A3.y, A3.z); B3.set(x[c * 3] - x[b * 3], x[c * 3 + 1] - x[b * 3 + 1], x[c * 3 + 2] - x[b * 3 + 2]).normalize(); B3.addScaledVector(A3, -B3.dot(A3)).multiplyScalar(leg ? -.5 : .5)
      C3.set(F[l * 3], F[l * 3 + 1], F[l * 3 + 2]); C3.x += S3[0] * .07; C3.y += S3[1] * .07; C3.z += S3[2] * .07; C3.add(B3).addScaledVector(A3, -C3.dot(A3)).normalize(); F[l * 3] = C3.x; F[l * 3 + 1] = C3.y; F[l * 3 + 2] = C3.z
    }
  }

  /* ---------------- getting up ---------------- */
  private stand() {
    const x = this.x; this.shape(x, this.lay); for (let q = 0; q < 4; q++) for (let e = 0; e < 2; e++) { const a = LIMB[q][e] * 3, b = LIMB[q][e + 1] * 3, n = Math.hypot(x[b] - x[a], x[b + 1] - x[a + 1], x[b + 2] - x[a + 2]) || 1; for (let c = 0; c < 3; c++) this.aim[q * 6 + e * 3 + c] = (x[b + c] - x[a + c]) / n } const back = FC[7] > .3, X = x[3] - (x[15] + x[18]) / 2, Z = x[5] - (x[17] + x[20]) / 2; this.clip = CLIP[back ? 1 : 0]; this.head = Math.hypot(X, Z) > .12 ? Math.atan2(X, Z) + (back ? Math.PI : 0) : Math.atan2(FC[6], FC[8]); this.roll = back ? Math.atan2(-FC[1], FC[7]) : Math.atan2(FC[1], -FC[7])
    this.ox = (x[15] + x[18]) / 2; this.oz = (x[17] + x[20]) / 2; this.oy = this.g.ground(this.ox, this.oz, (x[16] + x[19]) / 2 + .1); this.yo = this.oy; this.phase = 'rise'; this.t = 0; this.still = 0
    // room to stand on level ground: otherwise the whole movement drifts there. Nobody gets up on top of a narrow wall or half over an edge: then it is the nearest place beside it
    const z = this.clip.z * this.s, px = this.ox + Math.sin(this.head) * z, pz = this.oz + Math.cos(this.head) * z; this.sx = this.sz = this.sy = 0
    for (let n = 0; n < 82; n++) { // the same height first, then any
      const e = n % 41, r = e ? .25 * (1 + ((e - 1) >> 3)) : 0, q = ((e - 1) & 7) * (Math.PI / 4) + this.head, X = px + Math.sin(q) * r, Z = pz + Math.cos(q) * r, g = this.g.ground(X, Z, this.oy + .5), dy = g - this.oy; if (Math.abs(dy) > (n < 41 ? .22 : 1.6)) continue
      PT.x = X; PT.z = Z; for (let i = 0; i < 4; i++) if (!this.wallAt(PT, g + .5, .3)) break; if (Math.hypot(PT.x - X, PT.z - Z) > (e ? .1 : .4)) continue; let level = true; for (let i = 0; i < 4 && level; i++) level = Math.abs(this.g.ground(PT.x + (i & 1 ? .2 : -.2), PT.z + (i & 2 ? .2 : -.2), g + .4) - g) < .22; if (!level) continue; if (n < 81 && this.about.some(b => { A3.set(PT.x - b.x, 0, PT.z - b.z).applyQuaternion(QB.copy(b.q).invert()); return Math.abs(A3.x) < b.hx + .24 && Math.abs(A3.y) < b.hy + .24 && Math.abs(A3.z) < b.hz + .24 })) continue // not inside a vehicle
      this.sx = PT.x - px; this.sz = PT.z - pz; this.sy = Math.abs(dy) < .22 ? 0 : dy; break
    }
  }
  private climb() {
    const x = this.x, c = this.clip, R = this.rest.x, k = (this.s * R[P.HpL * 3 + 1]) / .905, t = this.t, sn = Math.sin(this.head), cs = Math.cos(this.head), go = smooth(.3, c.T * .8, t), s = this.s; let ox = this.ox + this.sx * go, oz = this.oz + this.sz * go; const oy = this.oy + this.sy * smooth(c.T * .3, c.T * .85, t); this.yo = oy; this.a.set(x); this.Fa.set(this.F); row(c, t); const W = ROW
    { const h = W[U.hz] * k, px = (PT.x = ox + h * sn), pz = (PT.z = oz + h * cs); if (this.wallAt(PT, oy + W[U.hy] * k + .1, .14 * s)) { const dx = PT.x - px, dz = PT.z - pz; ox += dx; oz += dz; this.ox += dx; this.oz += dz } } // the movement would lead through a wall: all of it moves over
    const floor = (X: number, Z: number) => this.g.ground(X, Z, oy + .5 * s) - oy, roll = this.roll * W[U.roll]
    // trunk from the hips up
    const turn = (o: number, a: number, b: number, tip: number) => { const X = (R[b * 3] - R[a * 3]) * s, Y = (R[b * 3 + 1] - R[a * 3 + 1]) * s, Z = (R[b * 3 + 2] - R[a * 3 + 2]) * s, cr = Math.cos(roll), sr = Math.sin(roll), x1 = X * cr + Z * sr, z1 = Z * cr - X * sr, ct = Math.cos(tip * RAD1), st = Math.sin(tip * RAD1), y2 = Y * ct - z1 * st, z2 = Y * st + z1 * ct; MIX[b * 3] = MIX[o * 3] + x1 * cs + z2 * sn; MIX[b * 3 + 1] = MIX[o * 3 + 1] + y2; MIX[b * 3 + 2] = MIX[o * 3 + 2] - x1 * sn + z2 * cs }
    const put = (i: number, X: number, Y: number, Z: number) => { const wx = ox + (X * cs + Z * sn) * k, wz = oz + (-X * sn + Z * cs) * k; MIX[i * 3] = wx; MIX[i * 3 + 2] = wz; const f = i - P.HaL; if (f >= 0) this.under[f] += (clamp(floor(wx, wz), -.12, .4) - this.under[f]) * (t < .05 ? 1 : .16); MIX[i * 3 + 1] = oy + (f < 0 ? 0 : this.under[f] * smooth(.9, .1, Y)) + Y * k }
    for (let q = 0; q < 2; q++) { const e = q * 3; put(P.HaL + q, W[U.LH + e], W[U.LH + e + 1], W[U.LH + e + 2]); put(P.AnL + q, W[U.LF + e], W[U.LF + e + 1], W[U.LF + e + 2]) }
    const feet = (MIX[P.AnL * 3 + 1] + MIX[P.AnR * 3 + 1] - (W[U.LF + 1] + W[U.RF + 1]) * k) / 2 - oy, hw = (R[P.HpL * 3] - R[P.HpR * 3]) / 2; put(P.HpL, 0, 0, W[U.hz]); MIX[P.HpL * 3 + 1] = oy + feet + W[U.hy] * k; const mx = MIX[P.HpL * 3], my = MIX[P.HpL * 3 + 1], mz = MIX[P.HpL * 3 + 2]
    // from the middle of the hips to each hip joint and the waist
    { const cr = Math.cos(roll) * hw * s, sr = -Math.sin(roll) * hw * s, ct = Math.cos(W[U.ap] * RAD1), st = Math.sin(W[U.ap] * RAD1); for (const [i, e] of [[P.HpL, 1], [P.HpR, -1]] as const) { const x1 = cr * e, z1 = sr * e, y2 = -z1 * st, z2 = z1 * ct; MIX[i * 3] = mx + x1 * cs + z2 * sn; MIX[i * 3 + 1] = my + y2; MIX[i * 3 + 2] = mz - x1 * sn + z2 * cs } }
    turn(P.HpL, P.HpL, P.Waist, W[U.ap]); turn(P.Waist, P.Waist, P.Neck, W[U.ac]); turn(P.Waist, P.Waist, P.ShL, W[U.ac]); turn(P.Waist, P.Waist, P.ShR, W[U.ac]); turn(P.Neck, P.Neck, P.Head, W[U.ah])
    const back = c === CLIP[1]; for (let l = 0; l < 4; l++) { // elbows out and back, knees forward
      const [a, b, e, sd, leg] = LIMB[l], l1 = this.len[10 + l * 2], l2 = this.len[11 + l * 2]; A3.set(MIX[e * 3] - MIX[a * 3], MIX[e * 3 + 1] - MIX[a * 3 + 1], MIX[e * 3 + 2] - MIX[a * 3 + 2]); const d = clamp(A3.length(), .08, (l1 + l2) * .998); A3.normalize(); if (leg) { const low = smooth(.85, .45, W[U.hy]), y = back ? 1.2 * low : lerp(-.9 * low - smooth(.35, .15, W[U.hy]), .7 * low, smooth(-.2, .1, W[U.LF + (l - 2) * 3 + 2] - W[U.hz])), z = .9; B3.set(sd * .12 * cs + z * sn, y, -sd * .12 * sn + z * cs) } else B3.set((sd * .9) * cs - .7 * sn, .1, (-sd * .9) * sn - .7 * cs)
      B3.addScaledVector(A3, -B3.dot(A3)).normalize(); const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), want = oy + .06 * s - MIX[a * 3 + 1] - A3.y * m
      if (h * B3.y < want) { C3.crossVectors(A3, B3); const R2 = Math.hypot(B3.y, C3.y) * h, f = Math.atan2(C3.y, B3.y), g = Math.acos(clamp(want / (R2 || 1), -1, 1)), out = (q: number) => (Math.cos(q) * (B3.x * cs - B3.z * sn) + Math.sin(q) * (C3.x * cs - C3.z * sn)) * sd, q = out(f + g) > out(f - g) ? f + g : f - g; B3.multiplyScalar(Math.cos(q)).addScaledVector(C3, Math.sin(q)) } // no knee or elbow in the ground: it opens outwards
      for (let c3 = 0; c3 < 3; c3++) { const A = c3 ? (c3 > 1 ? A3.z : A3.y) : A3.x, B = c3 ? (c3 > 1 ? B3.z : B3.y) : B3.x; MIX[b * 3 + c3] = MIX[a * 3 + c3] + A * m + B * h; MIX[e * 3 + c3] = MIX[a * 3 + c3] + A * d }
    }
    x.set(MIX); this.flat[0] = W[U.fl]; this.flat[1] = W[U.fr]; this.leaveLying(smooth(0, .75, t))
    this.turnFronts(); if (t >= c.T - .12) this.finish()
  }
  private lay: Shape = mkShape(); private tip = mkQ(4); private seen = false; /** ground under hands and feet while rising, follows steps softly */ private under = new Float64Array(6)
  /** A pose as turns and directions, which can be mixed without any limb changing its length. */
  private shape(x: Float64Array, o: Shape) { this.aims(o.d, x); basis(o.p, FP); basis(o.c, FC); const n = dist(x, 0, 1) || 1; for (let c = 0; c < 3; c++) o.h[c] = ((x[0] - x[3]) * FC[c * 3] + (x[1] - x[4]) * FC[c * 3 + 1] + (x[2] - x[5]) * FC[c * 3 + 2]) / n; o.y.set((x[15] + x[18]) / 2, (x[16] + x[19]) / 2, (x[17] + x[20]) / 2) }
  /** One point at its rest distance from another one, turned by q. */
  private hang(i: number, o: number, q: THREE.Quaternion) { const x = this.x, R = this.rest.x; A3.set(R[i * 3] - R[o * 3], R[i * 3 + 1] - R[o * 3 + 1], R[i * 3 + 2] - R[o * 3 + 2]).multiplyScalar(this.s).applyQuaternion(q); x[i * 3] = x[o * 3] + A3.x; x[i * 3 + 1] = x[o * 3 + 1] + A3.y; x[i * 3 + 2] = x[o * 3 + 2] + A3.z }
  /** The next joint of a limb in direction (X, Y, Z) of the axes f: turns there at a limited speed, and along the ground instead of into it. n = its slot in `aim`, which holds the last direction in the world. */
  private point(i: number, o: number, f: Float64Array, X: number, Y: number, Z: number, l: number, n: number) {
    const x = this.x, W = this.aim; let a = X * f[0] + Y * f[3] + Z * f[6], b = X * f[1] + Y * f[4] + Z * f[7], c = X * f[2] + Y * f[5] + Z * f[8], L = Math.hypot(a, b, c) || 1; a /= L; b /= L; c /= L
    if (n >= 0) { const px = W[n], py = W[n + 1], pz = W[n + 2], k = Math.min(1, .15 / (Math.hypot(a - px, b - py, c - pz) || 1)); a = px + (a - px) * k; b = py + (b - py) * k; c = pz + (c - pz) * k; L = Math.hypot(a, b, c) || 1; a /= L; b /= L; c /= L
      const O = o * 3, y = x[O + 1], low = Math.min(clamp((this.g.ground(x[O] + a * l, x[O + 2] + c * l, y + .1) + RAD[i] * this.s * .85 - y) / l, -1, .95), py + .13); if (b < low) { const was = Math.atan2(px, pz); let d = Math.atan2(a, c) - was; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); const q = was + clamp(d, -.2, .2), h = Math.sqrt(1 - low * low); a = Math.sin(q) * h; c = Math.cos(q) * h; b = low } W[n] = a; W[n + 1] = b; W[n + 2] = c }
    x[i * 3] = x[o * 3] + a * l; x[i * 3 + 1] = x[o * 3 + 1] + b * l; x[i * 3 + 2] = x[o * 3 + 2] + c * l
  }
  /** From how the body really lies into the movement, over the ground and not through it. */
  private leaveLying(u: number) {
    const a = this.lay, b = SH, x = this.x, R = this.rest.x, s = this.s, L = this.len, m = (p: number, q: number) => p + (q - p) * u; this.shape(x, b); b.y.lerpVectors(a.y, b.y, u); QB.copy(a.p).slerp(b.p, u).multiply(QC.copy(this.rest.fp).invert()); const w = ((R[P.HpL * 3] - R[P.HpR * 3]) / 2) * s; for (const e of [1, -1]) { A3.set(w * e, 0, 0).applyQuaternion(QB); const i = (e > 0 ? P.HpL : P.HpR) * 3; x[i] = b.y.x + A3.x; x[i + 1] = b.y.y + A3.y; x[i + 2] = b.y.z + A3.z }
    this.hang(P.Waist, P.HpL, QB); QB.copy(a.c).slerp(b.c, u).multiply(QC.copy(this.rest.fc).invert()); this.hang(P.Neck, P.Waist, QB); this.hang(P.ShL, P.Waist, QB); this.hang(P.ShR, P.Waist, QB); let up = 0; for (let i = P.Neck; i <= P.HpR; i++) up = Math.max(up, this.g.ground(x[i * 3], x[i * 3 + 2], x[i * 3 + 1] + .25) + RAD[i] * s * .85 - x[i * 3 + 1]); for (let i = P.Neck; i <= P.HpR; i++) x[i * 3 + 1] += up; axes(x, P.HpL, P.HpR, P.Waist, -1, FP); axes(x, P.ShL, P.ShR, P.Neck, P.Waist, FC)
    this.point(P.Head, P.Neck, FC, m(a.h[0], b.h[0]), m(a.h[1], b.h[1]), m(a.h[2], b.h[2]), L[9], -1); for (let q = 0; q < 4; q++) { const M = LIMB[q], f = M[4] ? FP : FC; for (let e = 0; e < 2; e++) { const i = q * 6 + e * 3; this.point(M[e + 1], M[e], f, m(a.d[i], b.d[i]), m(a.d[i + 1], b.d[i + 1]), m(a.d[i + 2], b.d[i + 2]) + (M[4] && e ? -2 : 2) * u * (1 - u), L[10 + q * 2 + e], i) } }
  }
  private keep() { const B = this.p.bones; for (let i = 0; i < BONES; i++) this.bq[i].copy(B[i].quaternion); this.bh.copy(B[0].position); this.bs[0].copy(B[J.ShL].position); this.bs[1].copy(B[J.ShR].position) }
  /** On both feet: Person takes over, and the last pose fades out over a third of a second. */
  private finish() {
    const z = this.clip.z * this.s, p = this.p; this.a.set(this.x); this.Fa.set(this.F); this.draw(1); this.phase = 'blend'; this.t = 0; this.keep()
    QC.copy(p.g.quaternion); C3.copy(p.g.position); const X = this.ox + this.sx + Math.sin(this.head) * z, Z = this.oz + this.sz + Math.cos(this.head) * z, y = this.g.ground(X, Z, this.oy + .5); p.g.position.set(X, y, Z); p.heading = this.head; p.speed = 0; p.g.rotation.set(0, this.head, 0); p.reset()
    // the same pose, written for the new place of the person
    QA.copy(p.g.quaternion).invert(); this.bh.multiplyScalar(this.s).applyQuaternion(QC).add(C3).sub(p.g.position).applyQuaternion(QA).divideScalar(this.s); this.bq[0].premultiply(QA.multiply(QC))
  }

  /* ---------------- drawing ---------------- */
  /** Writes the bones; k = how far between the last two steps. */
  draw(k: number) {
    const p = this.p, B = p.bones, s = this.s; if (this.phase === 'blend') { const u = smooth(0, .34, this.t + (k - 1) * DT); for (let i = 0; i < BONES; i++) B[i].quaternion.copy(QA.copy(this.bq[i]).slerp(B[i].quaternion, u)); B[0].position.lerpVectors(this.bh, B[0].position, u); for (let i = 0; i < 2; i++) { const b = B[i ? J.ShR : J.ShL]; b.position.lerpVectors(this.bs[i], b.position, u) } return }
    const e = this.phase === 'fall' ? smooth(.05, .6, this.age) : 1, rise = this.phase === 'rise', r = this.rest; for (let i = 0; i < N * 3; i++) MIX[i] = this.a[i] + (this.x[i] - this.a[i]) * k + this.shift[i] * (1 - e); for (let i = 0; i < 12; i++) FM[i] = this.Fa[i] + (this.F[i] - this.Fa[i]) * k; frames(MIX, FM, DQ)
    for (let i = 0; i < 17; i++) WQ[i].copy(DQ[i]).multiply(QA.copy(this.k0[i]).slerp(r.k[i], e))
    // hands and feet do not point into the ground; soles stay flat while they carry
    for (let l = 0; l < 4; l++) { const [, , c, , leg] = LIMB[l], b = LB[l] + 2, tip = leg ? J.ToL + l - 2 : J.FiL + l, q = WQ[b]; A3.copy(B[tip].position).applyQuaternion(q); if (leg && rise) { const f = this.flat[l - 2]; if (f > 0) { QB.copy(DY(this.head)).multiply(r.q[b]); q.slerp(QB, f); A3.copy(B[tip].position).applyQuaternion(q) } } const L = A3.length() * (leg ? 1.05 : 1.9) || 1, low = lerp(-1, clamp((this.gy2(c) + (leg ? .02 : .035) - MIX[c * 3 + 1]) / (L * s), -1, .9), smooth(0, .2, this.age)); A3.normalize(); if (A3.y < low) { B3.set(A3.x + DQ[0].x * 1e-3, 0, A3.z + 1e-3); if (!leg) { const w = .5 * smooth(.7, .1, Math.hypot(A3.x, A3.z)), n = Math.hypot(FC[3], FC[5]) + .2; B3.x += (FC[3] / n) * w; B3.z += (FC[5] / n) * w } B3.normalize().multiplyScalar(Math.sqrt(1 - low * low)); B3.y = low; q.premultiply(QB.setFromUnitVectors(A3, B3)) }
      QB.copy(DQ[b]).invert().multiply(q); const sm = this.tip[l]; if (!this.seen) sm.copy(QB); else sm.slerp(QB, .3); q.copy(DQ[b]).multiply(sm) } this.seen = true
    const x = MIX, G0 = p.g, mx = (x[15] + x[18]) / 2, my = (x[16] + x[19]) / 2, mz = (x[17] + x[20]) / 2; C3.copy(this.hip0).lerp(A3.copy(r.hip).multiplyScalar(s), e).applyQuaternion(DQ[0]); C3.x += mx; C3.y += my; C3.z += mz; 
    G0.position.set(mx, Math.max(my - .93 * s, this.phase === 'fall' ? -1e9 : this.yo), mz); if (this.phase !== 'rise') G0.position.y = Math.max(my - .93 * s, this.gy[P.Waist]); QC.copy(G0.quaternion).invert(); B[0].position.copy(C3).sub(G0.position).applyQuaternion(QC).divideScalar(s)
    B[0].quaternion.copy(QC).multiply(WQ[0]); for (let i = 1; i < 17; i++) B[i].quaternion.copy(QA.copy(WQ[PARENT[i]]).invert()).multiply(WQ[i]); for (let i = 0; i < 4; i++) B[J.ToL + i].quaternion.copy(this.l0[i]).slerp(REL[i], e); for (let i = 0; i < 2; i++) B[i ? J.ShR : J.ShL].position.copy(this.sh0[i]).lerp(A3.subVectors(r.p[i ? J.ShR : J.ShL], r.p[J.Chest]), e)
  }
  private gy2(i: number) { return this.phase === 'rise' ? this.yo : this.gy[i] }
}
let easy = 0
const MARK: Touch = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, push: 0 }
/** Corrections that must not turn into speed, and how much of them at most in one small step. */ const OUT = new Float64Array(N * 3), SOFT = .003, HF = new Float64Array(9), ID = Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1)
const TOP = [P.Neck * 3, P.ShL * 3, P.ShR * 3], TOPS = [P.Head, P.Neck, P.ShL, P.ShR, P.ElL, P.ElR, P.HaL, P.HaR], HIPS = [P.HpL, P.HpR, P.Waist], KNEES = [P.KnL, P.KnR], LEGS = [P.HpL, P.HpR, P.KnL, P.KnR, P.AnL, P.AnR], I6 = new Float64Array(6), W3 = new Float64Array(3), QY = new THREE.Quaternion(), DY = (a: number) => QY.setFromAxisAngle(Y3, a)
/** Toes flat, fingers half closed. */ const REL = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), -.6), new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), .6)]
const inert = (m: number, X: number, Y: number, Z: number) => { I6[0] += m * (Y * Y + Z * Z); I6[1] -= m * X * Y; I6[2] -= m * X * Z; I6[3] += m * (X * X + Z * Z); I6[4] -= m * Y * Z; I6[5] += m * (X * X + Y * Y) }
function solve(x: number, y: number, z: number) { const [a, b, c, d, e, f] = I6, A = d * f - e * e, B = c * e - b * f, C = b * e - c * d, D = a * A + b * B + c * C; if (Math.abs(D) < 1e-9) { W3.fill(0); return } W3[0] = (A * x + B * y + C * z) / D; W3[1] = (B * x + (a * f - c * c) * y + (b * c - a * e) * z) / D; W3[2] = (C * x + (b * c - a * e) * y + (a * d - b * b) * z) / D }

/** Does this box touch the trunk or the head? */
function reach(b: Box, x: Float64Array) { QB.copy(b.q).invert(); for (const i of [P.Neck, P.Waist, P.HpL, P.Head, P.KnL, P.KnR]) { A3.set(x[i * 3] - b.x, x[i * 3 + 1] - b.y, x[i * 3 + 2] - b.z).applyQuaternion(QB); if (Math.abs(A3.x) < b.hx + .15 && Math.abs(A3.y) < b.hy + .2 && Math.abs(A3.z) < b.hz + .15) return true } return false }

/* ------------------------------------------------------------------ *
 *  ALL OF THEM                                                        *
 * ------------------------------------------------------------------ */
export class Ragdolls {
  list: Ragdoll[] = []; /** Vehicles they can fall against; `Crash.boxes` is made for this. */ boxes: readonly Box[] = []
  /** A body meets something: k from 0 to 1, for a dull thump, in the frame whose picture shows it. */ onThud: ((r: Ragdoll, k: number) => void) | null = null
  private of = new Map<Person, Ragdoll>(); private acc = 0; private near: Box[] = []
  constructor(private scene: THREE.Object3D, private ground: Env) {}
  /** Starts a fall from the pose the bones have right now. Null when six are already moving (play the drawn fall then), or for a child, who is never knocked over. */
  start(p: Person, f: Fall): Ragdoll | null {
    if (p.look.kid) return null; const old = this.of.get(p); if (!old && this.list.reduce((n, r) => n + +!r.asleep, 0) >= MOVING) return null; if (old) this.drop(old); const r = new Ragdoll(p, this.scene, this.ground, f); this.list.push(r); this.of.set(p, r); return r
  }
  get(p: Person) { return this.of.get(p) ?? null }
  /** True while the body belongs to the fall: do not move or update this person. False again for the last third of a second, when both are mixed. */
  holds(p: Person) { const r = this.of.get(p); return !!r && r.phase !== 'blend' }
  /** Lets go at once, for example when the person is taken out of the scene. */
  stop(p: Person) { const r = this.of.get(p); if (r) { this.drop(r); p.reset() } }
  /** Lets go of everybody, for a new start. */
  clear() { for (let i = this.list.length - 1; i >= 0; i--) this.stop(this.list[i].p); this.acc = 0 }
  /** Every point where a falling body touches the world right now. */
  touching(f: (t: Touch) => void) { for (const r of this.list) r.touching(f, this.acc / DT) }
  private thump(r: Ragdoll) { if (r.due > 1.4) this.onThud?.(r, clamp((r.due - 1) / 8)); r.due = 0 }
  private drop(r: Ragdoll) { this.of.delete(r.p); this.list.splice(this.list.indexOf(r), 1) }
  update(dt: number, player?: XZ) {
    this.acc = Math.min(this.acc + dt, DT * 4); let n = 0; while (this.acc >= DT) { this.acc -= DT; n++ } for (let q = this.list.length - 1; q >= 0; q--) {
      const r = this.list[q], w = r.x, far = player && Math.hypot(w[12] - player.x, w[14] - player.z) > REACH + 15; let k = 0; if (far && r.phase !== 'lie') { this.stop(r.p); r.p.g.position.set(w[12], this.ground.ground(w[12], w[14], w[13] + .2), w[14]); continue } // nobody sees it
      this.near.length = 0; if (r.phase !== 'blend') for (const b of this.boxes) if (Math.abs(b.x - w[12]) < 6 && Math.abs(b.z - w[14]) < 6) { if (r.phase === 'fall') this.near.push(b); else if (Math.hypot(b.vx, b.vz) > .6 && reach(b, w)) { r.again(); this.near.push(b) } }
      if (n) this.thump(r); for (let i = 0; i < n; i++) { r.step(this.near); if (r.phase === 'fall') k = Math.max(k, r.thud) } if (r.done) { this.drop(r); continue } r.draw(this.acc / DT); r.due = Math.max(r.due, k); if (n > 1 || this.acc > DT * .5) this.thump(r)
    }
  }
}
