import * as THREE from 'three'
import { Rng, clamp, lerp, smooth, v3, V3 } from './util'

/* ------------------------------------------------------------------ *
 *  1. SKELETON. Rest pose of a 1.72 m adult facing +z, limbs hanging  *
 *     straight down so every joint angle below reads as a real angle. *
 * ------------------------------------------------------------------ */
const enum J { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR, ToL, ToR, FiL, FiR }
const THIGH = .41, SHIN = .41, SOLE = .085, HIP_Y = .905, HIP_X = .09, UPPER = .28, FORE = .253, LEGS = THIGH + SHIN
const TOE = v3(0, -.057, .108) // toe joint seen from the ankle
const HEEL_Z = -.07, TOE_TIP = .085
type Joint = [string, number, number, number, number]
function rig(k: Look): Joint[] {
  const w = shoulder(k), e = 1.4 - UPPER, h = e - FORE
  return [
    ['hips', -1, 0, .93, 0], ['spine', 0, 0, 1.06, -.012], ['chest', 1, 0, 1.235, -.022], ['neck', 2, 0, 1.452, -.024], ['head', 3, 0, 1.525, .006],
    ['shL', 2, w, 1.4, -.022], ['elL', 5, w, e, -.022], ['haL', 6, w, h, -.022], ['shR', 2, -w, 1.4, -.022], ['elR', 8, -w, e, -.022], ['haR', 9, -w, h, -.022],
    ['hipL', 0, HIP_X, HIP_Y, 0], ['knL', 11, HIP_X, HIP_Y - THIGH, 0], ['anL', 12, HIP_X, SOLE, 0], ['hipR', 0, -HIP_X, HIP_Y, 0], ['knR', 14, -HIP_X, HIP_Y - THIGH, 0], ['anR', 15, -HIP_X, SOLE, 0],
    ['toL', 13, HIP_X, SOLE + TOE.y, TOE.z], ['toR', 16, -HIP_X, SOLE + TOE.y, TOE.z], ['fiL', 7, w, .782, -.018], ['fiR', 10, -w, .782, -.018]]
}

export type Outfit = 'tee' | 'shirt' | 'batik' | 'jacket' | 'polo' | 'uniform' | 'vest' | 'gamis'
export type Carry = 'none' | 'pocket' | 'behind' | 'bag' | 'phone'
export type Look = {
  seed: number; female: boolean; age: number; skin: string; hair: string; top: string; bottom: string; head: 'short' | 'side' | 'bun' | 'hijab' | 'peci' | 'cap' | 'beanie' | 'long'; hijab: string; pattern: number; jacket: boolean; sarong: boolean; shorts: boolean; build: number; height: number; moustache: boolean; glasses: boolean
  outfit?: Outfit; inner?: string; sandals?: boolean; shoe?: string; kid?: boolean; carry?: Carry; fine?: boolean
}
const shoulder = (k: Look) => (k.female ? .158 : .182) * lerp(.9, 1.1, clamp((k.build - .85) / .4)) * (k.kid ? .9 : 1)

/** Sarongs and the long school skirt: shorter steps. */
const wrapped = (k: Look) => k.sarong || (k.outfit === 'uniform' && k.female)

/* ------------------------------------------------------------------ *
 *  2. MOTION TABLES. Our own keys: [part of the cycle 0..1, value].   *
 *     0 = the heel of that leg touches the ground. Degrees or metres. *
 * ------------------------------------------------------------------ */
type Key = [number, number]
const N = 128
/** Periodic keyed curve, eased with limited tangents so it never overshoots a key, baked to a small table. */
function curve(keys: Key[]) {
  const n = keys.length, t = new Float32Array(N + 1), at = (i: number) => keys[((i % n) + n) % n], X = (i: number) => at(i)[0] + Math.floor(i / n)
  const slope = (i: number) => { const a = (at(i)[1] - at(i - 1)[1]) / (X(i) - X(i - 1)), b = (at(i + 1)[1] - at(i)[1]) / (X(i + 1) - X(i)); if (a * b <= 0) return 0; const m = (a + b) / 2; return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(a), Math.abs(b))) }
  for (let s = 0; s <= N; s++) { const p = s / N; let i = -1; while (X(i + 1) <= p) i++; const h = X(i + 1) - X(i), u = (p - X(i)) / h, u2 = u * u, u3 = u2 * u; t[s] = (2 * u3 - 3 * u2 + 1) * at(i)[1] + (u3 - 2 * u2 + u) * h * slope(i) + (3 * u2 - 2 * u3) * at(i + 1)[1] + (u3 - u2) * h * slope(i + 1) }
  return t
}
const read = (t: Float32Array, p: number) => { const q = (p - Math.floor(p)) * N, i = q | 0; return t[i] + (t[i + 1] - t[i]) * (q - i) }
/** Same shape on every step (keys cover half a cycle). */
const both = (k: Key[]) => curve([...k, ...k.map(([p, v]): Key => [p + .5, v])])
/** Mirrored on the other step (keys cover half a cycle). */
const flip = (k: Key[]) => curve([...k, ...k.map(([p, v]): Key => [p + .5, -v])])
const WALK = {
  duty: .6, front: .42, wide: .06,
  //           contact     loading      passing      heel rise    toe-off      knee drive   mid swing    reach
  hip: curve([[0, 25], [.12, 20], [.30, 3], [.48, -13], [.60, -4], [.70, 15], [.82, 29], [.93, 28]]),
  knee: curve([[0, 3], [.12, 17], [.30, 8], [.46, 6], [.60, 40], [.70, 60], [.82, 34], [.94, 4]]),
  foot: curve([[0, 22], [.09, 1], [.12, 0], [.34, 0], [.46, -13], [.60, -52], [.68, -46], [.79, -8], [.90, 14], [.97, 22]]),
  clear: curve([[0, 0], [.60, 0], [.70, .02], [.80, .024], [.90, .03], [.97, .012]]),
  bob: both([[0, -.026], [.07, -.038], [.29, -.004], [.40, -.01]]), sway: flip([[0, .002], [.12, .013], [.27, .024], [.42, .012]]),
  drop: flip([[0, 0], [.10, 3.4], [.22, 4.4], [.40, 1.2]]), yaw: flip([[0, -8], [.14, -5], [.32, 2.5], [.44, 7]]), chest: flip([[0, 15], [.10, 14], [.32, -2], [.44, -13]]), tilt: flip([[0, -.5], [.12, -4], [.26, -4.6], [.42, -1]]), nod: both([[0, .5], [.10, 2.2], [.30, -.6]]),
  arm: curve([[0, -19], [.07, -21], [.30, -3], [.50, 19], [.58, 22], [.80, 3]]), elbow: curve([[0, 11], [.18, 8], [.48, 22], [.60, 27], [.82, 18]]), out: curve([[0, 9], [.30, 8], [.56, 5]]), turn: curve([[0, -2], [.55, 6]]), wrist: curve([[.05, -6], [.6, 8]]), grip: curve([[0, 26], [.5, 30]]), shrug: curve([[0, 0], [.55, .5]]),
  lean: [1.5, 1.5, 2.5, -4],
}
type Gait = typeof WALK
const JOG: Gait = {
  duty: .335, front: .4, wide: .042,
  hip: curve([[0, 32], [.13, 22], [.335, -23], [.45, -16], [.62, 18], [.80, 46], [.91, 42]]),
  knee: curve([[0, 20], [.14, 42], [.335, 20], [.48, 78], [.62, 102], [.80, 72], [.92, 26]]),
  foot: curve([[0, 9], [.05, 0], [.17, 0], [.26, -24], [.335, -56], [.44, -62], [.62, -40], [.80, -6], [.92, 9]]),
  clear: curve([[0, 0], [.335, 0], [.45, .05], [.62, .10], [.80, .10], [.93, .05]]),
  bob: both([[0, -.052], [.13, -.10], [.30, -.05], [.42, -.018]]), sway: flip([[0, .003], [.14, .015], [.34, .008]]),
  drop: flip([[0, 0], [.12, 4.6], [.26, 3], [.42, -1]]), yaw: flip([[0, -10], [.16, -4], [.34, 8], [.44, 11]]), chest: flip([[0, 25], [.10, 22], [.30, -8], [.42, -24]]), tilt: flip([[0, 0], [.14, -4.5], [.34, -1]]), nod: both([[0, 0], [.14, 3.4], [.34, -1.4]]),
  arm: curve([[0, -39], [.06, -42], [.28, -14], [.50, 13], [.57, 16], [.80, -13]]), elbow: curve([[0, 86], [.20, 78], [.50, 98], [.60, 100], [.82, 90]]), out: curve([[0, 15], [.55, 9]]), turn: curve([[0, 4], [.55, 22]]), wrist: curve([[0, 2], [.5, 6]]), grip: curve([[0, 58], [.5, 62]]), shrug: curve([[0, .5], [.55, 1.2]]),
  lean: [5, 6, 5, -12],
}
const SPRINT: Gait = {
  duty: .245, front: .42, wide: .03,
  hip: curve([[0, 36], [.10, 20], [.245, -25], [.36, -20], [.52, 16], [.70, 60], [.80, 66], [.92, 48]]),
  knee: curve([[0, 20], [.10, 36], [.245, 14], [.38, 84], [.52, 122], [.70, 106], [.82, 62], [.93, 22]]),
  foot: curve([[0, 2], [.05, -4], [.12, -10], [.245, -60], [.36, -68], [.52, -44], [.72, -8], [.90, 5]]),
  clear: curve([[0, 0], [.245, 0], [.36, .08], [.55, .18], [.75, .18], [.92, .06]]),
  bob: both([[0, -.07], [.10, -.105], [.26, -.055], [.38, -.028]]), sway: flip([[0, .002], [.12, .01], [.3, .004]]),
  drop: flip([[0, 0], [.10, 4.5], [.24, 3], [.40, -2]]), yaw: flip([[0, -13], [.14, -4], [.28, 10], [.42, 14]]), chest: flip([[0, 32], [.08, 28], [.26, -10], [.42, -31]]), tilt: flip([[0, 0], [.12, -4], [.32, 0]]), nod: both([[0, 0], [.12, 2.6], [.32, -1.2]]),
  arm: curve([[0, -47], [.05, -50], [.26, -10], [.48, 44], [.55, 48], [.78, -6]]), elbow: curve([[0, 86], [.14, 70], [.28, 80], [.52, 110], [.62, 108], [.82, 96]]), out: curve([[0, 17], [.52, 9]]), turn: curve([[0, 2], [.52, 15]]), wrist: curve([[0, -4], [.5, 8]]), grip: curve([[0, 50], [.5, 56]]), shrug: curve([[0, 1], [.55, 1.6]]),
  lean: [11, 10, 5, -19],
}
/** Length of a full cycle (two steps) for a speed, both in body units. */
const STRIDE: Key[] = [[0, .55], [.6, .95], [1.1, 1.24], [1.7, 1.47], [2.4, 1.86], [3.4, 2.44], [4.6, 2.98], [6.2, 3.52], [8, 3.8]]
const strideAt = (v: number) => { let i = 0; while (i < STRIDE.length - 2 && STRIDE[i + 1][0] < v) i++; return lerp(STRIDE[i][1], STRIDE[i + 1][1], clamp((v - STRIDE[i][0]) / (STRIDE[i + 1][0] - STRIDE[i][0]))) }

/** Whole-body pose. a = arm forward, o = arm out, t = arm turned in, e = elbow, w = wrist, g = grip, u = shoulder up (cm); h, k, f = hip, knee, foot of a leg in the air. */
const CH = ['px', 'py', 'pz', 'hp', 'hy', 'hr', 'sp', 'sr', 'cp', 'cy', 'cr', 'np', 'ny', 'nr', 'aL', 'oL', 'tL', 'eL', 'wL', 'gL', 'uL', 'aR', 'oR', 'tR', 'eR', 'wR', 'gR', 'uR', 'hL', 'kL', 'fL', 'hR', 'kR', 'fR'] as const
type Ch = typeof CH[number]
type Pose = Record<Ch, number>
const ZERO = Object.fromEntries(CH.map(c => [c, 0])) as Pose
/** Short names without L/R set both sides. */
const pose = (p: Partial<Pose> & Partial<Record<'a' | 'o' | 't' | 'e' | 'w' | 'g' | 'u' | 'h' | 'k' | 'f', number>>): Pose => { const z = { ...ZERO }; for (const n of ['a', 'o', 't', 'e', 'w', 'g', 'u', 'h', 'k', 'f'] as const) if (p[n] !== undefined) z[`${n}L`] = z[`${n}R`] = p[n]!; for (const c of CH) if (p[c] !== undefined) z[c] = p[c]!; return z }
const mixInto = (o: Pose, a: Pose, b: Pose, t: number) => { for (const c of CH) o[c] = a[c] + (b[c] - a[c]) * t; return o }
type Clip = [number, Pose][]
const ease = (t: number) => t * t * (3 - 2 * t)
const play = (c: Clip, t: number, out: Pose) => { let i = 0; while (i < c.length - 2 && c[i + 1][0] <= t) i++; const [a, A] = c[i], [b, B] = c[i + 1]; return mixInto(out, A, B, ease(clamp((t - a) / (b - a)))) }

const STAND = pose({ py: 0, hp: 1, sp: 1, cp: 2.5, np: -3, a: -3, o: 7.5, t: 8, e: 14, g: 26, w: 2 })
/** Before a jump the arms load back and the knees sink. Seconds. */
const CROUCH: Clip = [[0, STAND], [.12, pose({ py: -.2, pz: -.045, hp: 20, sp: 13, cp: 9, np: -22, a: -52, o: 14, e: 22, g: 44, u: -1 })]]
const CROUCH_RUN: Clip = [[0, STAND], [.075, pose({ py: -.13, pz: -.02, hp: 9, sp: 8, cp: 6, np: -14, a: -40, o: 18, e: 58, g: 56 })]]
/** In the air the key axis is vertical speed: 1 = just left the ground, 0 = highest point, -1 = falling as fast as it rose. */
const AIR: Clip = [
  [-1.9, pose({ hp: 4, sp: 3, cp: 2, np: 6, a: 26, o: 64, e: 32, g: 16, u: 2.5, hL: 26, kL: 30, fL: 4, hR: 14, kR: 28, fR: -4 })],
  [-1, pose({ hp: 6, sp: 5, cp: 3, np: 2, a: 30, o: 44, t: 4, e: 36, g: 20, u: 1.6, hL: 25, kL: 30, fL: 2, hR: 18, kR: 28, fR: -4 })],
  [-.25, pose({ hp: 12, sp: 9, cp: 5, np: -5, a: 50, o: 30, t: 8, e: 50, g: 26, u: 2, hL: 50, kL: 74, fL: -14, hR: 40, kR: 70, fR: -20 })],
  [.2, pose({ hp: 9, sp: 6, cp: 1, np: -5, a: 72, o: 24, t: 10, e: 52, g: 30, u: 3, hL: 40, kL: 72, fL: -32, hR: 30, kR: 64, fR: -36 })],
  [.72, pose({ hp: 2, sp: -1, cp: -4, np: 0, a: 78, o: 18, t: 9, e: 40, g: 32, u: 3.4, hL: 6, kL: 24, fL: -56, hR: 1, kR: 22, fR: -58 })],
  [1, pose({ py: .015, hp: -1, sp: -4, cp: -6, np: 3, a: 62, o: 15, t: 8, e: 34, g: 34, u: 3, hL: -4, kL: 12, fL: -56, hR: -6, kR: 12, fR: -58 })]]
/** Running jump: one knee drives, the other leg trails, arms opposite. Written for the left knee in front. */
const LEAP: Clip = [
  [-1.9, pose({ hp: 6, sp: 5, cp: 3, np: 2, aL: 10, oL: 58, eL: 40, aR: 36, oR: 52, eR: 44, g: 18, u: 2, hL: 34, kL: 22, fL: 6, hR: 4, kR: 48, fR: -26 })],
  [-1, pose({ hp: 8, sp: 6, cp: 4, np: -4, cy: 4, aL: -14, oL: 40, eL: 48, aR: 34, oR: 34, eR: 56, g: 26, u: 1.5, hL: 35, kL: 18, fL: 8, hR: -8, kR: 56, fR: -34 })],
  [-.1, pose({ hp: 9, sp: 7, cp: 4, np: -9, cy: 12, aL: -38, oL: 30, eL: 58, aR: 54, oR: 18, tR: 18, eR: 66, g: 40, u: 2, hL: 62, kL: 58, fL: -4, hR: -20, kR: 70, fR: -48 })],
  [1, pose({ py: .01, hp: 5, sp: 3, cp: 0, np: -6, hy: 8, cy: 18, aL: -52, oL: 22, eL: 64, aR: 62, oR: 12, tR: 22, eR: 84, g: 52, uL: 1, uR: 3, hL: 58, kL: 84, fL: -14, hR: -27, kR: 14, fR: -62 })]]
/** Landing: 0 = touch down, 1 = fully absorbed, 2 = standing again. Depth is scaled by how hard it was. */
const ABSORB: Clip = [
  [0, pose({ py: -.03, hp: 6, sp: 5, cp: 3, a: 26, o: 38, t: 4, e: 34, g: 22, u: 1 })],
  [1, pose({ py: -.27, pz: -.05, hp: 27, sp: 17, cp: 10, np: -26, a: -4, o: 27, t: 6, e: 26, g: 24, u: -2 })],
  [1.16, pose({ py: -.25, pz: -.045, hp: 25, sp: 17, cp: 11, np: -24, a: 2, o: 20, t: 8, e: 28, g: 26, u: -1.6 })],
  [2, STAND]]
/** After a high fall: down on the haunches with a hand out, sway, push up through one knee. Seconds. */
const STAGGER: Clip = [
  [0, ABSORB[0][1]],
  [.1, pose({ py: -.36, pz: -.06, hp: 36, sp: 24, cp: 14, np: -20, a: 30, o: 30, e: 20, g: 18, w: -20 })],
  [.24, pose({ py: -.44, pz: -.03, hp: 44, sp: 28, cp: 18, np: -14, hr: 4, aL: 40, oL: 26, eL: 34, aR: 52, oR: 20, eR: 8, gR: 6, wR: -50, gL: 20 })],
  [.5, pose({ py: -.4, pz: .02, hp: 42, sp: 26, cp: 16, np: 4, hr: -5, sr: -4, aL: 28, oL: 30, eL: 46, aR: 44, oR: 22, eR: 18, gR: 10, wR: -30, gL: 24 })],
  [.86, pose({ py: -.24, hp: 30, sp: 20, cp: 14, np: -4, hr: 5, sr: 4, aL: 30, oL: 8, tL: 18, eL: 28, wL: -20, aR: 4, oR: 26, eR: 34, g: 24 })],
  [1.15, pose({ py: -.09, hp: 12, sp: 11, cp: 9, np: 6, hr: -2, aL: 14, oL: 10, eL: 26, aR: -4, oR: 16, eR: 26, g: 26 })],
  [1.5, STAND]]
/** Door side of a car: reach, dip under the roof line, sit. Written for a door on the person's left hand (nose of the car ahead). */
const BOARD: Clip = [
  [0, STAND],
  [.22, pose({ py: -.03, hp: 5, sp: 5, cp: 4, np: 8, cy: 16, ny: 24, aL: 46, oL: 34, eL: 24, gL: 50, aR: -8, oR: 12, eR: 22 })],
  [.42, pose({ py: -.06, hp: 8, sp: 7, cp: 5, np: 6, cy: 10, ny: 20, aL: 30, oL: 40, eL: 50, gL: 58, aR: 24, oR: 16, eR: 40 })],
  [.78, pose({ py: -.33, pz: -.05, hp: 26, hr: -10, sp: 28, sr: -8, cp: 14, np: -6, aL: 52, oL: 14, eL: 52, gL: 50, aR: 40, oR: 26, eR: 44 })],
  [.98, pose({ py: -.44, pz: -.12, hp: 6, hr: -5, sp: 16, sr: -4, cp: 8, np: -6, aL: 50, oL: 10, eL: 60, gL: 56, aR: 46, oR: 10, eR: 56 })]]

/* ------------------------------------------------------------------ *
 *  3. THE PERSON: tables in, joint angles out.                        *
 * ------------------------------------------------------------------ */
/** on = planted; x, y, z, yaw = planted spot in the world; st = progress of a small standing step (-1 = none); a = ankle now, body space; e.. = fading leftover of the previous rule. */
type Foot = { s: number; on: boolean; x: number; y: number; z: number; yaw: number; slope: number; st: number; sd: number; sx: number; sy: number; sz: number; sp: number; syaw: number; a: V3; av: V3; pv: number; pitch: number; toe: number; fy: number; e: V3; ep: number; ey: number; et: number; ed: number; raw: boolean; gy: number; gt: number; free: boolean; ph: number; du: number }
const mkFoot = (s: number): Foot => ({ s, on: true, x: 0, y: 0, z: 0, yaw: 0, slope: 0, st: -1, sd: .3, sx: 0, sy: 0, sz: 0, sp: 0, syaw: 0, a: v3(s * .1, SOLE, 0), av: v3(), pv: 0, pitch: 0, toe: 0, fy: 0, e: v3(), ep: 0, ey: 0, et: 1, ed: 1, raw: false, gy: 0, gt: 0, free: false, ph: 0, du: .6 })
type Style = { stride: number; arms: number; sway: number; stoop: number; wide: number; bounce: number; toe: number; crouch: number; carry: Carry }
const D = Math.PI / 180, wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI }, frac = (x: number) => x - Math.floor(x)
/** Where the ankle is when the foot is pitched: rolls over the heel (toes up) or over the ball (heel up). Forward and up, from the ground point under the flat ankle. */
const roll = (deg: number, o: { f: number; u: number }) => { const a = deg * D, c = Math.cos(a), s = Math.sin(a); if (deg >= 0) { const f = -HEEL_Z, u = SOLE; o.f = HEEL_Z + f * c - u * s; o.u = f * s + u * c } else { const f = -TOE.z, u = -TOE.y; o.f = TOE.z + f * c - u * s; o.u = SOLE + TOE.y + f * s + u * c } return o }
/** Lowest point of the sole for an ankle height, a foot pitch and a toe bend. */
const soleLow = (y: number, pitch: number, toe: number) => { const c = Math.cos(pitch * D), s = Math.sin(pitch * D), t = (pitch + toe) * D, jy = y + TOE.z * s + TOE.y * c; return Math.min(y + HEEL_Z * s - SOLE * c, jy - .028, jy + TOE_TIP * Math.sin(t) - .028 * Math.cos(t)) }
/** Damped spring in small steps: [value, speed]. */
const spring = (x: number, v: number, to: number, w: number, z: number, dt: number): [number, number] => { let n = Math.max(1, Math.ceil(dt / .017)); const h = dt / n; for (; n > 0; n--) { v += ((to - x) * w * w - 2 * z * w * v) * h; x += v * h } return [x, v] }
const M4 = new THREE.Matrix4(), X = v3(), Y = v3(), Z = v3(), dv = v3(), H0 = v3(), T0 = v3(), T1 = v3(), T2 = v3(), T3 = v3(), qH = new THREE.Quaternion(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qF = new THREE.Quaternion(), eu = new THREE.Euler(), O = { f: 0, u: 0 }

/**
 * The bones of a walking, running, standing person; cast.ts puts the body and the clothes on them. Move `g.position`, set `heading` and `g.rotation.y`, then call `update(dt)`:
 * the steps follow the distance really covered, so feet stay where they are planted. `sit = 1` is the scooter pose.
 */
export class Person {
  /** Set once by the game: ground height for foot placement, and the camera, so far people cost less. */
  static ground: ((x: number, z: number, near: number) => number) | null = null
  static eye: V3 | null = null
  g = new THREE.Group(); bones: THREE.Bone[] = []; phase = 0; heading = 0; speed = 0; sit = 0
  /** Extra controls used by the player; walkers can ignore them. */
  air = false; vy = 0; rise = 4.5; leap = false; mirror = false; toLand = 9; lookYaw: number | null = null; lookPitch = 0; onStep: ((foot: number, hard: number) => void) | null = null
  /** For checking: lowest sole point above the body's ground height, and how far a planted leg is too short. */
  probe = { low: 0, short: 0, planted: [true, true] }
  private rest: V3[] = []; private seatAt = NaN; private seatY = 0; private t: number; private f = [mkFoot(1), mkFoot(-1)]; private style: Style
  private c: Pose = { ...STAND }; private q: Pose = { ...STAND }; private w: Pose = { ...STAND }; private last: Pose = { ...STAND }; private off: Pose = { ...ZERO }; private offT = 1; private offD = .2; private pend = false
  private act = ''; private actT = 0; private actK = 1
  private lx = NaN; private ly = 0; private lz = 0; private lh = 0; private v = 0; private dirX = 0; private dirZ = 1; private om = 0; private accel = 0; private yo = 0; private vis = 0; private moving = false; private still = 0; private acc = 0; private near = true
  private lean = [0, 0]; private bank = [0, 0]; private jolt = [0, 0]
  private gz = { y: 0, v: 0, want: 0, next: 1, p: 0 }; private hipSide = 1; private shift = 1; private nextShift = 3; private fid = ''; private fidT = 0; private nextFid = 9
  constructor(public look: Look) {
    const k = look, r = new Rng(k.seed * 7 + 1), old = clamp((k.age - .68) / .3), big = clamp((k.build - 1.02) / .22); this.t = r.range(0, 40); this.phase = r.next(); this.hipSide = this.shift = r.chance(.5) ? 1 : -1; this.nextShift = r.range(1, 6)
    this.style = {
      stride: (wrapped(k) ? .82 : k.outfit === 'gamis' && k.pattern % 2 ? .86 : 1) * lerp(1, .84, old) * r.range(.94, 1.05), arms: lerp(1, .6, old) * r.range(.75, 1.25) * (k.sarong ? .8 : 1), sway: (k.female ? 1.35 : 1) * lerp(1, 1.5, big) * r.range(.8, 1.25),
      stoop: old * r.range(4, 13) + (k.female ? 0 : r.range(-1, 3)), wide: big * .03 + old * .012 + (k.female ? -.014 : 0), bounce: (k.kid ? 1.5 : 1) * lerp(1, .7, old) * r.range(.85, 1.2), toe: r.range(3, 11) + old * 5 + big * 5, crouch: old * .022, carry: k.carry ?? 'none' }
    rig(k).forEach(([n, p, x, y, z], _, all) => { const b = new THREE.Bone(); b.name = n; if (p < 0) b.position.set(x, y, z); else { b.position.set(x - all[p][2], y - all[p][3], z - all[p][4]); this.bones[p].add(b) } this.bones.push(b); this.rest.push(b.position.clone()) })
    this.g.add(this.bones[0]); this.g.updateMatrixWorld(true)
    this.bones[J.Head].scale.setScalar(k.kid ? 1.27 : 1.06); this.g.scale.setScalar(k.height)
  }
  get acting() { return this.act }
  /** Start a one-off action ('' = none). The old pose fades out over `blend` seconds while the new one plays. */
  do(name: '' | 'crouch' | 'crouchRun' | 'land' | 'landRun' | 'stagger' | 'board' | 'leave', k = 1, blend = .08) { this.act = name; this.actT = 0; this.actK = k; this.offD = blend; this.pend = true }
  /** Forget planted feet, for example after being moved by code. */
  reset() { this.lx = NaN }
  private ground(x: number, z: number) { const b = this.g.position.y; return this.near && Person.ground ? Person.ground(x, z, b) : b }

  update(dt: number, talk = false) {
    if (this.sit) { this.seated(dt); return }
    const P = this.g.position, k = this.look.height; if (Number.isNaN(this.lx) || Math.hypot(P.x - this.lx, P.z - this.lz) > 1.6) { this.lx = P.x; this.lz = P.z; this.ly = P.y; this.lh = this.g.rotation.y; this.v = 0; this.yo = 0; this.vis = 0; for (const f of this.f) { const sp = this.standAt(f); this.plantAt(f, sp[0], sp[1], sp[2]); f.et = 1; f.raw = false } }
    // people far away move in bigger time steps
    const eye = Person.eye, far = eye ? Math.hypot(P.x - eye.x, P.z - eye.z) : 0; this.near = far < 38; this.acc += dt; if (far > 70 && this.acc < (far > 130 ? .1 : .05)) return
    dt = clamp(this.acc, 1e-4, .12); this.acc = 0; this.t += dt; const hd = this.g.rotation.y, sn = Math.sin(hd), cs = Math.cos(hd)

    // 1. what really happened since the last frame: distance, speed, turning, slope
    const mx = P.x - this.lx, mz = P.z - this.lz, dist = Math.hypot(mx, mz); this.lx = P.x; this.lz = P.z
    const v0 = this.v; this.v = lerp(this.v, dist / dt, 1 - Math.exp(-dt * 22)); this.accel = lerp(this.accel, clamp((this.v - v0) / dt, -14, 14), 1 - Math.exp(-dt * 10)); this.om = lerp(this.om, wrap(hd - this.lh) / dt, 1 - Math.exp(-dt * 10)); this.lh = hd
    if (dist > 1e-4) { const t = 1 - Math.exp(-dt * 12); this.dirX = lerp(this.dirX, (mx * cs - mz * sn) / dist, t); this.dirZ = lerp(this.dirZ, (mx * sn + mz * cs) / dist, t); const L = Math.hypot(this.dirX, this.dirZ) || 1; this.dirX /= L; this.dirZ /= L }
    // kerbs and steps move the body smoothly; the feet find the real height themselves
    const dy = P.y - this.ly; this.ly = P.y; if (!this.air) { this.yo -= dy; if (Math.abs(this.yo) > .7) this.yo = 0 } this.yo *= Math.exp(-dt * (this.air ? 20 : 11))
    const v = this.v / k, S = this.style, ground = !this.air, mv = smooth(.12, .8, v), jog = smooth(2.1, 2.9, v), spr = smooth(4.3, 5.9, v), mix = (f: (g: Gait) => number) => { const a = jog < 1 ? f(WALK) : 0, b = jog > 0 ? f(JOG) : 0, c = lerp(a, b, jog); return spr > 0 ? lerp(c, f(SPRINT), spr) : c }
    const was = this.moving; this.moving = ground && (v > .28 || (was && v > .12)); const stride = strideAt(v) * lerp(S.stride, 1, jog) * (1 - .2 * smooth(.5, 3, Math.abs(this.om)) * (1 - jog)), duty = mix(g => g.duty), amp = clamp((duty * stride) / mix(g => g.duty * (g === WALK ? 1.47 : g === JOG ? 2.44 : 3.52)), .25, 1.1)
    if (this.moving && !was && !this.skipStart) { // first step: swing the foot that is further back, or the unloaded one
      const [a, b] = this.f, i = a.st >= 0 || b.st >= 0 ? (a.st >= 0 ? 0 : 1) : Math.abs(a.a.z - b.a.z) > .05 ? (a.a.z < b.a.z ? 0 : 1) : this.hipSide > 0 ? 1 : 0; this.phase = Math.floor(this.phase) + 1 + duty + (i ? .5 : 0) - .02
    } this.skipStart = false
    if (this.moving) this.phase += (dist / k / stride) * (this.dirZ < -.5 ? -1 : 1); const p = this.phase; this.still = this.moving ? 0 : this.still + dt

    // 2. base pose: standing, blended with the three gaits
    const q = this.q, w = this.w, G = (f: Exclude<keyof Gait, 'duty' | 'front' | 'wide' | 'lean'>, ph: number) => mix(g => read(g[f], ph)), Ln = (i: number) => mix(g => g.lean[i]); this.idle(dt, talk)
    if (mv > 0) {
      const A = lerp(amp, 1, .25), b = S.bounce, arm = lerp(A * S.arms, 1, jog)
      w.py = G('bob', p) * lerp(.4, 1, amp) * b - S.crouch; w.px = G('sway', p) * S.sway; w.pz = 0; w.hp = Ln(0) + S.stoop * .15; w.hy = G('yaw', p) * A; w.hr = G('drop', p) * S.sway * lerp(.6, 1, amp); w.sp = Ln(1) + S.stoop * .5; w.sr = -w.hr * .6
      w.cp = Ln(2) + G('nod', p) * b + S.stoop * .5; w.cy = G('chest', p) * A * lerp(.6, 1, S.arms); w.cr = G('tilt', p) * .7; w.np = Ln(3) - S.stoop * .9 - G('nod', p) * .7; w.ny = -(w.hy + w.cy) * .92; w.nr = -(w.hr + w.sr + w.cr) * .8
      for (const [L, o] of [['L', 0], ['R', .5]] as const) { const ph = p + o; w[`a${L}`] = lerp(-2, G('arm', ph), arm); w[`o${L}`] = G('out', ph) + S.wide * 60; w[`t${L}`] = G('turn', ph); w[`e${L}`] = lerp(13, G('elbow', ph), lerp(arm, 1, .3)); w[`w${L}`] = G('wrist', ph); w[`g${L}`] = G('grip', ph); w[`u${L}`] = G('shrug', ph) }
      this.holding(w, jog, p); mixInto(w, q, w, mv)
    } else Object.assign(w, q)

    // 3. actions on top: jump, landing, stagger, car door
    this.actions(dt, w)

    // 4. weight: the body tips with speed changes, banks into turns and settles after impacts
    this.lean = spring(this.lean[0], this.lean[1], ground ? clamp(this.accel * 1.05, -13, 11) : 0, 13, .62, dt); this.bank = spring(this.bank[0], this.bank[1], ground ? clamp(-this.om * this.v * .95, -15, 15) : 0, 11, .75, dt); this.jolt = spring(this.jolt[0], this.jolt[1], 0, 19, .45, dt)
    const L = this.lean[0], bk = this.bank[0], jo = this.jolt[0]
    w.hp += L * .55; w.sp += L * .4; w.cp += L * .15 + jo * 40; w.np += -L * .6 + jo * 60; w.py -= Math.max(0, -L) * .0045; w.hr += bk * .55; w.sr += bk * .35; w.nr -= bk * .65; w.uL += jo * 30; w.uR += jo * 30; w.cy += clamp(this.om * 2.2, -9, 9); w.ny += clamp(this.om * 5, -22, 22)
    this.gaze(dt, w, mv)

    // 5. hide the switch between actions: the leftover of the old pose fades out
    if (this.pend) { this.pend = false; this.offT = 0; for (const c of CH) this.off[c] = this.last[c] - w[c] } if (this.offT < 1) { const e = 1 - ease(this.offT); this.offT = Math.min(1, this.offT + dt / this.offD); for (const c of CH) w[c] += this.off[c] * e } Object.assign(this.last, w)

    // 6. hips first, then feet, then the rest of the body
    H0.set(w.px + (ground ? Math.sin(-bk * .55 * D) * .5 : 0), this.rest[0].y + w.py + this.yo / k, w.pz + Math.sin(L * .55 * D) * .3); qH.setFromEuler(eu.set(w.hp * D, w.hy * D, w.hr * D, 'YZX'))
    this.feet(dt, w, duty, stride, amp, G, mix(g => g.front), lerp(mix(g => g.wide), .1, S.wide * 6), S.toe * lerp(1, .5, jog))
    let need = 0; for (const f of this.f) { const j = this.hipJoint(f, T0), hx = f.a.x - j.x, hz = f.a.z - j.z, R = LEGS * .9965, on = f.on || f.st > .7 ? 1 : this.moving ? smooth(.8, .99, f.gt) : 0; if (on && ground) need = Math.max(need, (j.y - (f.a.y + Math.sqrt(Math.max(.02, R * R - hx * hx - hz * hz)))) * on) }
    this.vis = lerp(this.vis, need, 1 - Math.exp(-dt * (need > this.vis ? 60 : 26))); H0.y -= clamp(Math.max(this.vis, need * .85), 0, .42)
    const B = this.bones; B[J.Hips].position.copy(H0); B[J.Hips].quaternion.copy(qH); this.probe.low = 9; this.probe.short = 0; this.f.forEach((f, i) => { this.leg(f, i); this.probe.planted[i] = f.on })
    const rot = (i: number, x: number, y: number, z: number) => B[i].rotation.set(x * D, y * D, z * D, 'YZX'); rot(J.Spine, w.sp, w.cy * .4, w.sr); rot(J.Chest, w.cp, w.cy * .6, w.cr); rot(J.Neck, w.np * .45, w.ny * .4, w.nr * .4); rot(J.Head, w.np * .55, w.ny * .6, w.nr * .6)
    for (const [s, n, sh, el, ha, fi] of [[1, 'L', J.ShL, J.ElL, J.HaL, J.FiL], [-1, 'R', J.ShR, J.ElR, J.HaR, J.FiR]] as const) { const R = this.rest[sh], a = w[`a${n}`]; B[sh].position.set(R.x, R.y + w[`u${n}`] * .01, R.z + clamp(a, -60, 90) * .00028); const tw = w[`t${n}`], up = clamp(tw, -40, 34); B[sh].rotation.set(-a * D, -s * up * D, s * w[`o${n}`] * D, 'ZXY'); B[el].rotation.set(-w[`e${n}`] * D, -s * (tw - up) * D, 0, 'YXZ'); B[ha].rotation.set(-w[`w${n}`] * .4 * D, 0, -s * w[`w${n}`] * D); B[fi].rotation.set(0, 0, -s * w[`g${n}`] * D) }
  }
  private skipStart = false

  /** Arms of people with something to hold, or a habit. */
  private holding(w: Pose, jog: number, p: number) {
    const c = this.style.carry; if (c === 'none' || jog > .5) return
    if (c === 'pocket') for (const [L, o] of [['L', 0], ['R', .5]] as const) { w[`a${L}`] = -12 + Math.sin((p + o) * 6.28) * 2; w[`o${L}`] = 16; w[`t${L}`] = 30; w[`e${L}`] = 42; w[`g${L}`] = 30; w[`u${L}`] = .8 }
    if (c === 'behind') { w.aL = -20; w.oL = w.oR = 15; w.tL = 118; w.eL = 58; w.aR = -18; w.tR = 124; w.eR = 66; w.gL = w.gR = 40 }
    if (c === 'bag') { w.aR *= .35; w.oR = 9; w.eR = 9 + (w.eR - 13) * .3; w.gR = 74; w.uR = -.8 }
    if (c === 'phone') { w.aR = 26 + Math.sin(p * 12.57) * 1.2; w.oR = 6; w.tR = 34; w.eR = 104; w.gR = 34; w.np += 15; w.aL *= .7 }
  }
  /** Standing: weight on one leg, slow swaps, breathing, small habits, talking hands. */
  private idle(dt: number, talk: boolean) {
    const q = this.q, t = this.t, S = this.style, br = Math.sin(t * 1.55), fem = this.look.female; Object.assign(q, STAND); if ((this.nextShift -= dt) < 0) { this.hipSide *= -1; this.nextShift = talk ? 2 + Math.random() * 3 : 3.5 + Math.random() * 5 } this.shift = lerp(this.shift, this.hipSide, 1 - Math.exp(-dt * 2.6))
    const h = this.shift, a = smooth(.1, .9, Math.abs(h)) * Math.sign(h)
    q.px = a * .036 * (fem ? 1.15 : 1); q.py = .003 - (1 - Math.abs(a)) * .004 - S.crouch + br * .0015; q.hr = a * (fem ? 5 : 3.8); q.hy = -a * 4; q.sr = -a * 4.6; q.cr = -a * 1.6; q.nr = a * 1.4; q.sp = 1.5 + S.stoop * .5; q.cp = 3 + br * .9 + S.stoop * .5; q.np = -3.5 - br * .5 - S.stoop * .8
    q.uL = br * .35 - a * .5; q.uR = br * .35 + a * .5; q.aL = -3 + a * 2 + br * .4; q.aR = -3 - a * 2 + br * .4; q.oL = q.oR = 7.5 + S.wide * 60 + br * .3; q.eL = 15 + a * 3; q.eR = 15 - a * 3; this.holding(q, 0, 0)
    if (talk) {
      const say = smooth(-.25, .25, Math.sin(t * .42) + Math.sin(t * .17) * .6), b = Math.sin(t * 3.1) * .6 + Math.sin(t * 4.7 + 1) * .4
      if (S.carry === 'none' || S.carry === 'bag') { q.aL = lerp(q.aL, 26 + b * 9, say); q.oL = lerp(q.oL, 12 + b * 5, say); q.eL = lerp(q.eL, 82 + Math.sin(t * 2.3) * 20, say); q.tL = lerp(q.tL, 12 + b * 14, say); q.gL = lerp(q.gL, 10, say) }
      if (S.carry === 'none') { q.aR = lerp(q.aR, 18 - b * 8, say * .7); q.eR = lerp(q.eR, 74 + Math.sin(t * 2.7 + 2) * 18, say * .7); q.tR = lerp(q.tR, 18, say) }
      q.np += lerp(Math.max(0, Math.sin(t * 2.2)) * 5, b * 3, say); q.nr += Math.sin(t * 1.3) * 3; q.cp += say * 2; return
    }
    if (this.still < 1 || this.act || S.carry !== 'none') { this.fid = ''; return }
    if (!this.fid) { if ((this.nextFid -= dt) < 0) { this.fid = Math.random() < .5 ? 'watch' : 'roll'; this.fidT = 0; this.nextFid = 9 + Math.random() * 14 } return }
    this.fidT += dt; const T = this.fidT, len = this.fid === 'watch' ? 2.6 : 1.9, e = smooth(0, .45, T) * smooth(len, len - .5, T)
    if (this.fid === 'watch') { q.aL = lerp(q.aL, 34, e); q.oL = lerp(q.oL, 10, e); q.tL = lerp(q.tL, 62, e); q.eL = lerp(q.eL, 96, e); q.np += 16 * e; q.ny += 14 * e; q.cp += 3 * e }
    else { const s = Math.sin(T * 6) * e; q.uL += s * 2.2 + e; q.uR += s * 2.2 + e; q.nr += Math.sin(T * 3.3) * 11 * e; q.cp -= 4 * e; q.aL -= 8 * e; q.aR -= 8 * e }
    if (T > len) this.fid = ''
  }
  private actions(dt: number, w: Pose) {
    const a = this.act, c = this.c
    if (this.air) { play(this.leap ? LEAP : AIR, clamp(this.vy / this.rise, -1.9, 1), c); if (this.leap && this.mirror) this.swap(c); Object.assign(w, c); return }
    if (!a) return; const T = this.actT; this.actT += dt; const add = (clip: Clip, t: number, k: number) => { play(clip, t, c); for (const n of CH) w[n] += (c[n] - STAND[n]) * k }
    if (a === 'crouch') Object.assign(w, play(CROUCH, T, c))
    else if (a === 'crouchRun') add(CROUCH_RUN, T, .9)
    else if (a === 'land') { const t = T < .1 ? Math.sqrt(T / .1) : 1 + (T - .1) / lerp(.28, .46, this.actK); play(ABSORB, Math.min(2, t), c); const e = smooth(2, 1.5, t) * (1 - smooth(.6, 1.6, this.v) * .5); for (const n of CH) w[n] = lerp(w[n], STAND[n] + (c[n] - STAND[n]) * this.actK, e); if (t >= 2) this.act = '' }
    else if (a === 'landRun') { const t = T < .08 ? T / .08 : 1 + (T - .08) / .3; add(ABSORB, Math.min(2, t), .42 * this.actK); if (t >= 2) this.act = '' }
    else if (a === 'stagger') { Object.assign(w, play(STAGGER, T, c)); w.py *= lerp(.8, 1, this.actK); if (T > 1.5) this.act = '' }
    else if (a === 'board' || a === 'leave') { play(BOARD, a === 'board' ? T : .98 - T * 1.15, c); if (this.mirror) this.swap(c); Object.assign(w, c); if (a === 'leave' && T > .84) this.act = '' }
  }
  private swap(c: Pose) { for (const n of ['a', 'o', 't', 'e', 'w', 'g', 'u', 'h', 'k', 'f'] as const) { const t = c[`${n}L`]; c[`${n}L`] = c[`${n}R`]; c[`${n}R`] = t } for (const n of ['px', 'hy', 'hr', 'sr', 'cy', 'cr', 'ny', 'nr'] as const) c[n] *= -1 }
  /** Head and chest follow what the person is interested in. */
  private gaze(dt: number, w: Pose, mv: number) {
    const L = this.gz; if (this.lookYaw !== null) { const a = wrap(this.lookYaw - this.g.rotation.y) / D; L.want = Math.abs(a) > 125 ? 0 : clamp(a, -62, 62) * lerp(1, .55, mv); L.p = lerp(L.p, clamp(this.lookPitch / D, -25, 25) * .6, 1 - Math.exp(-dt * 6)) } else if ((L.next -= dt) < 0) { L.want = Math.random() < .4 ? 0 : (Math.random() * 2 - 1) * lerp(52, 26, mv); L.next = 1.4 + Math.random() * 3.6 }
    ;[L.y, L.v] = spring(L.y, L.v, L.want, 7.5, .95, dt); const fade = this.act === 'stagger' || this.act === 'crouch' || this.style.carry === 'phone' ? .15 : 1; w.ny += L.y * .78 * fade; w.cy += L.y * .2 * fade * (1 - mv * .6); w.np += L.p * fade; w.nr -= L.y * .05 * fade
  }

  /* ---- feet ---- */
  private hipJoint(f: Foot, out: V3) { return out.copy(this.rest[f.s > 0 ? J.HpL : J.HpR]).applyQuaternion(qH).add(H0) }
  private toWorld(x: number, z: number): [number, number] { const k = this.look.height, h = this.g.rotation.y, s = Math.sin(h), c = Math.cos(h); return [this.g.position.x + (x * c + z * s) * k, this.g.position.z + (-x * s + z * c) * k] }
  private toLocal(f: Foot, out: V3) { const k = this.look.height, h = this.g.rotation.y, s = Math.sin(h), c = Math.cos(h), dx = (f.x - this.g.position.x) / k, dz = (f.z - this.g.position.z) / k; return out.set(dx * c - dz * s, (f.y - this.g.position.y) / k, dx * s + dz * c) }
  /** Plant a foot at a body-space spot; reads the ground under heel and ball. */
  private plantAt(f: Foot, x: number, z: number, yaw: number) { const [wx, wz] = this.toWorld(x, z), k = this.look.height, h = this.g.rotation.y + yaw, s = Math.sin(h) * k, c = Math.cos(h) * k, ya = this.ground(wx + s * .1, wz + c * .1), yb = this.ground(wx - s * .055, wz - c * .055), d = ya - yb; f.x = wx; f.z = wz; f.yaw = h; f.slope = Math.abs(d) < .05 ? Math.atan2(d, .155 * k) / D : 0; f.y = f.slope ? lerp(yb, ya, .055 / .155) : Math.max(ya, yb); f.on = true; f.st = -1 }
  private standAt(f: Foot): [number, number, number] { const free = f.s * this.shift < 0 ? Math.abs(this.shift) : 0, S = this.style; return [f.s * (.098 + S.wide + free * .022), free * .045 - .012 - (1 - free) * .012, f.s * (S.toe + 2 + free * 9) * D] }
  /** Keep the current ankle place and fade to the new rule over `d` seconds, so nothing ever jumps. */
  private fade(f: Foot, d: number) { f.raw = true; f.et = 0; f.ed = d; f.e.copy(f.a).add(f.av); f.ep = f.pitch + f.pv; f.ey = f.fy }
  private lift(f: Foot) { f.on = false; f.st = 0; f.sx = f.a.x; f.sy = f.a.y; f.sz = f.a.z; f.sp = f.pitch; f.syaw = f.fy }
  /** How badly a standing foot wants to step. */
  private want(f: Foot) { const [sx, sz, sy] = this.standAt(f); this.toLocal(f, dv); const er = Math.hypot(dv.x - sx, dv.z - sz), ea = Math.abs(wrap(f.yaw - this.g.rotation.y - sy)); return { er, go: Math.max(er / (this.still > .5 ? .11 : .17), ea / .55) } }
  private feet(dt: number, w: Pose, duty: number, stride: number, amp: number, G: (f: 'hip' | 'knee' | 'foot' | 'clear', p: number) => number, front: number, wide: number, toeOut: number) {
    const k = this.look.height, base = this.g.position.y, back = this.dirZ < -.5 ? -1 : 1, t = T1, j = T2
    const land = (f: Foot, rem: number): [number, number] => { const a = duty * stride * front + rem * stride; return [f.s * (wide + this.style.wide) + this.dirX * a, this.dirZ * a] }
    this.f.forEach((f, i) => {
      const ph = frac(this.phase + (i ? .5 : 0)); let pitch = 0, yaw = 0, toe = 0, fresh = 0, lift = 0, gnd = -99; this.hipJoint(f, j)
      if (this.air) { // legs follow the pose table
        if (f.on || f.st >= 0) { f.on = false; f.st = -1; fresh = .13 } const L = i ? 'R' : 'L', a = w[`h${L}`] * D, b = a - w[`k${L}`] * D; t.set(lerp(j.x, f.s * .11, .5), j.y - THIGH * Math.cos(a) - SHIN * Math.cos(b), j.z + THIGH * Math.sin(a) + SHIN * Math.sin(b)); pitch = w[`f${L}`]; yaw = f.s * toeOut * D; toe = pitch < -20 ? (-20 - pitch) * .6 : 0; f.gt = 0
      } else if (this.moving) {
        if (ph >= duty) f.free = false; const wrapped = ph < f.ph - .5 || ph < .1 || back < 0, want = ph < duty && !f.free && (f.on || wrapped); f.ph = ph; if (f.st >= 0) { f.st = -1; f.on = false; f.gy = 0; fresh = .1 }
        if (want && !f.on) { const L = land(f, -ph); this.plantAt(f, L[0], L[1], f.s * toeOut * D * .8); fresh = .05; this.onStep?.(i, 0) } else if (!want && f.on) { f.on = false; f.du = Math.min(ph, duty); f.gy = (f.y - base) / k; fresh = Math.min(.24, ((1 - duty) * stride * .6 * k) / Math.max(.3, this.v)) }
        if (f.on) pitch = G('foot', ph) * lerp(.55, 1, amp) + f.slope * smooth(0, .1, ph) * smooth(duty, duty * .7, ph)
        else { // swing: joint-angle table, bent so that it ends exactly on the next planted spot
          const u = clamp((ph - f.du) / (1 - f.du)), qh = duty + (1 - duty) * u, a = lerp(6, G('hip', qh), lerp(amp, 1, .15)) * D, b = a - lerp(8, G('knee', qh), lerp(amp, 1, .3)) * D, [lx, lz] = land(f, 1 - ph), e1 = smooth(.42, 1, u); f.gt = u; pitch = G('foot', qh) * lerp(.6, 1, amp); roll(pitch, O)
          const [wx, wz] = this.toWorld(...land(f, 0)), G1 = (this.ground(wx, wz) - base) / k; gnd = lerp(f.gy, G1, G1 > f.gy + .03 ? smooth(.02, .45, u) : smooth(.55, 1, u))
          t.set(lerp(j.x * .8, lx, smooth(.1, .8, u)), lerp(j.y - THIGH * Math.cos(a) - SHIN * Math.cos(b), gnd + O.u, e1), lerp(j.z + (THIGH * Math.sin(a) + SHIN * Math.sin(b)) * back, lz + O.f, e1)); lift = G('clear', qh) * lerp(.7, 1, amp); yaw = f.s * toeOut * D * lerp(.5, .8, u) }
      } else { // standing: feet stay planted; when the body has moved or turned too far, take a small step
        const [sx, sz, sy] = this.standAt(f), o = this.f[1 - i]; if (!f.on && f.st < 0) { this.lift(f); f.sd = .24 }
        else if (f.on && o.on && !(this.act === 'land' || this.act === 'crouch' || (this.act === 'stagger' && this.actT < .4))) { const m = this.want(f); if (m.go > 1 && m.go >= this.want(o).go) { this.lift(f); f.sd = clamp(.24 + m.er * .35, .22, .4) } }
        if (f.st >= 0) {
          f.st = Math.min(1, f.st + dt / f.sd); const u = f.st, e = smooth(.08, .92, u), over = clamp(this.om * .06, -.25, .25), [wx, wz] = this.toWorld(sx, sz), gy = (this.ground(wx, wz) - base) / k; pitch = lerp(f.sp, 0, smooth(0, .5, u)) - 24 * Math.sin(Math.PI * clamp(u * 1.5)) * (1 - u) + 9 * smooth(.6, .85, u) * smooth(1, .9, u); roll(pitch, O)
          t.set(lerp(f.sx, sx, e), lerp(f.sy, gy + O.u, e) + Math.sin(Math.PI * u) * (.045 + Math.hypot(sx - f.sx, sz - f.sz) * .16), lerp(f.sz, sz + O.f, e)); yaw = lerp(f.syaw, sy + over, e); gnd = Math.min(gy, f.sy - SOLE); if (u >= 1) { this.plantAt(f, sx, sz, sy + over); fresh = .05; this.onStep?.(i, -.6) } }
        if (f.on) pitch = f.slope + (this.act === 'crouch' ? -Math.min(1, this.actT / .12) * 14 : this.act === 'stagger' ? -26 * smooth(.05, .2, this.actT) * smooth(1.2, .8, this.actT) : 0)
      }
      if (f.on) { // the heel lifts by itself when the leg would be too short, by just as much as needed
        this.toLocal(f, t); yaw = wrap(f.yaw - this.g.rotation.y); const sy = Math.sin(yaw), cy = Math.cos(yaw), short = (p: number) => { roll(p, O); const az = t.z + cy * O.f; return az < j.z && Math.hypot(t.x + sy * O.f - j.x, az - j.z, j.y - .03 - t.y - O.u) > LEGS * .994 }
        if (short(pitch)) { let a = pitch, b = -66; if (short(b)) { a = b; if (this.moving) f.free = true } else for (let n = 0; n < 9; n++) { const m = (a + b) / 2; short(m) ? (a = m) : (b = m) } pitch = b < a ? b : a }
        roll(pitch, O); toe = Math.max(0, f.slope - pitch); gnd = t.y; t.x += sy * O.f; t.z += cy * O.f; t.y += O.u
      } else if (!this.air) toe = pitch < 0 ? -pitch * smooth(.55, .1, this.moving ? f.gt : f.st) : 0
      if (fresh) this.fade(f, fresh); let q = 0; if (f.raw) { f.raw = false; f.e.sub(t); f.ep -= pitch; f.ey = wrap(f.ey - yaw); q = 1 } else if (f.et < 1) { f.et = Math.min(1, f.et + dt / f.ed); q = 1 - ease(f.et) }
      f.av.copy(f.a).negate(); f.pv = -f.pitch; f.a.copy(t).addScaledVector(f.e, q); f.pitch = pitch + f.ep * q; f.fy = yaw + f.ey * q; f.toe = clamp(toe, 0, 62)
      // never let any part of the sole go under the ground it is over
      if (gnd > -50) { const low = soleLow(f.a.y, f.pitch, f.toe) - gnd, min = f.on ? 0 : lift; if (low < min) f.a.y += min - low } f.av.add(f.a); f.pv += f.pitch
    })
  }
  /** Two-bone leg: hip and ankle are known, the knee bends forward in the plane of the leg. */
  private leg(f: Foot, i: number) {
    const [hp, kn, an, to] = i ? [J.HpR, J.KnR, J.AnR, J.ToR] : [J.HpL, J.KnL, J.AnL, J.ToL], B = this.bones, j = this.hipJoint(f, T0), d = dv.subVectors(f.a, j); let L = d.length(); const max = LEGS * .9994; if (L > max) { if (f.on) this.probe.short = Math.max(this.probe.short, L - max); L = max } else if (L < .2) L = .2; d.normalize()
    const kneeYaw = f.fy * .55 + f.s * .05, ca = clamp((THIGH * THIGH + L * L - SHIN * SHIN) / (2 * THIGH * L), -1, 1), sa = Math.sqrt(1 - ca * ca); X.set(Math.cos(kneeYaw), 0, -Math.sin(kneeYaw)); X.addScaledVector(d, -X.dot(d)).normalize(); Z.crossVectors(T3.copy(d).negate(), X).negate() // Z points where the knee goes
    const knee = T1.copy(j).addScaledVector(d, THIGH * ca).addScaledVector(Z, THIGH * sa), foot = T2.copy(j).addScaledVector(d, L), set = (q: THREE.Quaternion, a: V3, b: V3) => { Y.subVectors(a, b).normalize(); Z.crossVectors(X, Y); return q.setFromRotationMatrix(M4.makeBasis(X, Y, Z)) }
    set(qA, j, knee); set(qB, knee, foot); B[hp].quaternion.copy(qF.copy(qH).invert().multiply(qA)); B[kn].quaternion.copy(qF.copy(qA).invert().multiply(qB)); qF.setFromEuler(eu.set(-f.pitch * D, f.fy, 0, 'YXZ')); B[an].quaternion.copy(qB.invert().multiply(qF)); B[to].rotation.set(-f.toe * D, 0, 0)
    this.probe.low = Math.min(this.probe.low, soleLow(foot.y, f.pitch, f.toe))
  }
  /** Touch down after a jump. `run`: one foot lands and the stride goes on; otherwise both feet plant. */
  touch(run: boolean, k: number) {
    this.air = false; this.jolt[1] = -lerp(.25, .9, k)
    if (run) { const i = this.mirror ? 1 : 0, o = this.f[1 - i]; this.phase = Math.floor(this.phase) + 1 + (i ? .5 : 0) + .01; this.moving = this.skipStart = true; for (const f of this.f) { f.on = false; f.st = -1; f.gy = 0; f.gt = .2 } this.fade(o, .16) }
    else for (const f of this.f) { this.fade(f, .05); this.plantAt(f, clamp(f.a.x, -.2, .2), clamp(f.a.z, -.14, .26), f.s * 10 * D) }
    this.onStep?.(0, .5 + k)
  }
  /** `sit = 1`. Part of a scooter: seat, bars and footboard fit the scooter in vehicles.ts (person placed at 0, .82 - .93 * height, -.3). Placed straight into the scene: sitting on a bench or a step, hands on the lap. */
  private seated(dt: number) {
    this.t += dt; const B = this.bones, t = this.t, rot = (i: number, x: number, y = 0, z = 0) => B[i].rotation.set(x, y, z, 'YZX'), n = Math.sin(t * 1.4) * .012, ride = !this.g.parent || this.g.parent.type !== 'Scene'; B[0].position.copy(this.rest[0])
    if (ride) { rot(J.Hips, .06); rot(J.Spine, .1 + n); rot(J.Chest, .07); rot(J.Neck, -.06); rot(J.Head, -.1, Math.sin(t * .31) * .16) }
    else { if ((this.gz.next -= dt) < 0) { this.gz.want = Math.random() < .35 ? 0 : Math.random() * 1.7 - .85; this.gz.next = 1.5 + Math.random() * 4 } [this.gz.y, this.gz.v] = spring(this.gz.y, this.gz.v, this.gz.want, 6, .95, dt); const y = this.gz.y, s = this.hipSide; rot(J.Hips, -.1); rot(J.Spine, .2 + n, y * .1, s * .03); rot(J.Chest, .16 + n, y * .18); rot(J.Neck, -.08, y * .3); rot(J.Head, -.1 + Math.sin(t * .23) * .06, y * .42) }
    // on a seat the thighs tilt until the soles rest on the ground, whatever the height of the bench
    let T = 1.54; if (!ride && Person.ground) { const g = this.g, k = g.scale.y, a = g.rotation.y, key = g.position.x + g.position.y * 7 + g.position.z * 31; if (key !== this.seatAt) { this.seatAt = key; this.seatY = Person.ground(g.position.x + Math.sin(a) * .5 * k, g.position.z + Math.cos(a) * .5 * k, g.position.y + .4) } const hip = this.rest[0].y + this.rest[J.HpL].y, thigh = this.rest[J.HpL + 1].length(), shin = this.rest[J.HpL + 2].length(); T = Math.acos(clamp((hip - (this.seatY - g.position.y) / k - .088 - shin) / thigh, -.42, .55)) }
    for (const [h, s, to] of [[J.HpL, 1, J.ToL], [J.HpR, -1, J.ToR]]) { const a = !ride && s === this.hipSide ? .16 : 0; rot(h, ride ? -1.42 : .1 - T, 0, s * (ride ? .12 : .1)); rot(h + 1, ride ? 1.5 : T - .02 - a); rot(h + 2, ride ? -.14 : .02 + a * .6, s * .1); rot(to, 0) }
    for (const [a, s, fi] of [[J.ShL, 1, J.FiL], [J.ShR, -1, J.FiR]]) { B[a].position.copy(this.rest[a]); if (ride) { B[a].rotation.set(-.92, -s * .25, s * .2, 'ZXY'); rot(a + 1, -.5); rot(a + 2, .1, 0, -s * .1); rot(fi, 0, 0, -s * 1.15) } else { B[a].rotation.set(-.42 + n, -s * .3, s * .14, 'ZXY'); rot(a + 1, -.98 - (s === this.hipSide ? .12 : 0)); rot(a + 2, .3, 0, -s * .15); rot(fi, 0, 0, -s * .35) } }
  }
}
