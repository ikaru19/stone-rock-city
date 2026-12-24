import * as THREE from 'three'
import { V3, clamp, lerp, smooth, v3 } from '../util'
import { Frame, J, Mould, W4, XY, pair } from './mould'
import { Brush, tone } from './brush'
import { F, brick, octo, swatch } from './body'
import { Body, girth } from './mix'

/* ------------------------------------------------------------------ *
 *  THINGS TO CARRY. Each hangs on its own helper bone, so it can be   *
 *  put away when the hand is needed, and still is part of one skin    *
 *  and one drawing. Built in the rest pose: arms straight down.       *
 * ------------------------------------------------------------------ */
/** The bone of thing number i, behind the 21 of the skeleton. */
export const held = (i: number): W4 => [21 + i, 1]
/** Middle of the closed hand in the rest pose. Things gripped like a stick run along z here, thumb side forward. */
export const grip = (B: Body, s: number): V3 => v3(s * (B.ax - .024), .868 - .062, -.02)
type Ring = [y: number, r: number, rz?: number, dx?: number, dz?: number]
/** Round pot, basket, cup: rings from the bottom to the rim, then back down inside. u = which part of the frame it uses. */
export function pot(m: Mould, w: W4 | ((p: V3) => W4), c: V3, rings: Ring[], f: Frame, u: [number, number] = [0, 1], o: { n?: number; round?: number; crease?: number; bottom?: boolean; lid?: boolean; dark?: number; sq?: number } = {}) {
  const n = o.n ?? 8, X = (t: number) => lerp(f.x0, f.x1, lerp(u[0], u[1], t)), Y = (i: number) => lerp(f.y0, f.y1, i / Math.max(1, rings.length - 1))
  m.loft(rings.map(([y, r, rz = r, dx = 0, dz = 0]) => octo(n, c.x + dx, c.y + y, c.z + dz, r, rz, rz, o.sq ?? .74)), { uv: (i, j) => f.at(X(j / n), Y(i)), w: typeof w === 'function' ? w : () => w, a: o.bottom === false ? undefined : f.at(X(.5), f.y0), b: o.lid ? f.at(X(.5), f.y1) : undefined, crease: o.crease ?? 40, round: o.round ?? .6, ao: i => (o.dark !== undefined && i >= o.dark ? .5 : 1) })
}
/** Straight bar between two points. */
export function bar(m: Mould, w: W4 | ((p: V3) => W4), a: V3, b: V3, r: number, uv: XY | ((i: number, j: number) => XY), n = 4, r2 = r) {
  const d = v3().subVectors(b, a).normalize(), s = Math.abs(d.y) > .9 ? v3(1, 0, 0) : v3(0, 1, 0), p = v3().crossVectors(d, s).normalize(), q = v3().crossVectors(d, p); const ring = (c: V3, k: number) => Array.from({ length: n }, (_, j) => { const t = ((j + .5) / n) * Math.PI * 2; return c.clone().addScaledVector(p, Math.cos(t) * k).addScaledVector(q, Math.sin(t) * k) })
  const U = typeof uv === 'function' ? uv : () => uv; m.loft([ring(a, r), ring(b, r2)], { uv: U, w: typeof w === 'function' ? w : () => w, a: U(0, 0), b: U(1, 0), crease: n > 5 ? 60 : 30, round: .5 })
}
/** Eight-sided lump: fruit, flower, onion. */
export function gem(m: Mould, w: W4, c: V3, r: number, uv: XY, squash = 1) { m.part(70, .7); const P = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, squash, 0], [0, -squash, 0]].map(([x, y, z], i) => m.v(v3(c.x + x * r, c.y + y * r, c.z + z * r), w, i === 5 ? .7 : i === 4 ? 1.08 : 1)); for (let i = 0; i < 4; i++) { m.face([P[i], P[(i + 1) % 4], P[4]], [uv, uv, uv], c); m.face([P[i], P[(i + 1) % 4], P[5]], [uv, uv, uv], c) } }
/** Pointed leaf, seen from both sides. */
export function leafy(m: Mould, w: W4, a: V3, tip: V3, wide: number, uv: XY) { m.part(30, .3); const d = v3().subVectors(tip, a), s = v3().crossVectors(d, v3(.3, .2, 1)).normalize().multiplyScalar(wide), mid = a.clone().addScaledVector(d, .45), i = [a, mid.clone().add(s), tip, mid.clone().sub(s)].map(p => m.v(p, w)); m.face([i[0], i[1], i[2], i[3]], [uv, uv, uv, uv], mid.clone().add(v3(0, 0, -1))) }

/** Woven basket on the back with two straps, filled to the rim. */
export function backBasket(m: Mould, B: Body, i: number, f: Frame, fruit: [XY, XY, XY]) {
  const w = held(i), [, , b, z] = girth(B, 1.25), Z = z - b - .175, c = v3(0, .98, Z); pot(m, w, c, [[0, .125, .115], [.16, .15, .14], [.34, .175, .158], [.44, .19, .168], [.455, .184, .162], [.42, .165, .145]], f, [0, 1], { n: 8, dark: 5, round: .75, crease: 60 })
  for (const [x, y, q, r, k] of [[-.09, .43, -.05, .05, 0], [.02, .44, -.08, .052, 1], [.1, .43, -.02, .05, 0], [-.04, .445, .05, .05, 2], [.07, .435, .07, .048, 0], [0, .485, -.01, .05, 1]]) gem(m, w, v3(x, .98 + y, Z + q), r, fruit[k], .92); for (const s of [1, -1]) strap(m, B, s, w, swatch(6))
}
/** A point on the front of the body, e = this far above the skin. Same cross-section as the clothes. */
export const onFront = (B: Body, y: number, x: number, e: number): V3 => { const [X, f, , z] = girth(B, y), u = Math.min(1, Math.abs(x) / (X + .02)), k = u < .24 ? lerp(.975, 1, u / .24) : u < .61 ? lerp(1, .9, (u - .24) / .37) : u < .93 ? lerp(.9, .48, (u - .61) / .32) : lerp(.48, -.1, (u - .93) / .07); return v3(x, y, z + (f + e) * k) }
/** The same on the back. */
export const onBack = (B: Body, y: number, x: number, e: number): V3 => { const [X, , b, z] = girth(B, y), u = Math.min(1, Math.abs(x) / (X + .02)), k = u < .4 ? lerp(.95, 1, u / .4) : u < .8 ? lerp(1, .76, (u - .4) / .4) : lerp(.76, .1, (u - .8) / .2); return v3(x, y, z - (b + e) * k) }
/** Shoulder strap from the chest over the shoulder to the back. */
export function strap(m: Mould, B: Body, s: number, w: W4, uv: XY | (() => XY), wide = .019, low = 1.1) {
  const U = typeof uv === 'function' ? uv : () => uv, x = B.ax * .56, P: V3[] = [v3(girth(B, low)[0] + .022, low - .03, -.012)]; for (const y of [low, 1.25, 1.36]) P.push(onFront(B, y, x * (y < 1.2 ? 1.25 : 1), .037)); P.push(v3(x, 1.452, .02), v3(x, 1.462, -.05)); { const [, , b, z] = girth(B, 1.34); P.push(v3(x, 1.36, z - b - .03)) }
  m.loft(P.map(p => [v3(s * (p.x - wide), p.y, p.z), v3(s * (p.x + wide), p.y - .004, p.z - .004)]), { uv: U, w: p => (p.y > 1.4 ? [w[0], 1] : [w[0], 1]), open: true, round: .5 })
}
/** Bag on the back: a soft box with a front pocket. big = square carrier of a courier. */
export function backpack(m: Mould, B: Body, i: number, f: Frame, o: { w?: number; h?: number; d?: number; y?: number; big?: boolean; strap?: number }) {
  const w = held(i), [, , b, z] = girth(B, 1.28), W = o.w ?? .14, H = o.h ?? .36, D = o.d ?? .13, y0 = o.y ?? 1.03, Z = z - b - .012 - D / 2, soft = o.big ? .97 : .86, R: Ring[] = [[0, W * soft, D * .42], [H * .06, W, D * .5], [H * .5, W * 1.02, D * (o.big ? .5 : .56)], [H * .92, W * (o.big ? 1 : .92), D * .48], [H, W * (o.big ? .97 : .7), D * (o.big ? .47 : .3)]]
  m.loft(R.map(([y, r, rz = r]) => octo(8, 0, y0 + y, Z, r, rz, rz, o.big ? .97 : .86, 4)), { uv: (e, j) => f.at(lerp(f.x1, f.x0, [0, .03, .1, .2, .5, .8, .9, .97, 1][j]), lerp(f.y0, f.y1, o.big ? R[e][0] / H : e / 4)), w: () => w, a: f.at(f.x1 * .5, f.y0), b: f.at(f.x1 * .5, f.y1), crease: o.big ? 30 : 46, round: o.big ? .2 : .6 }); for (const s of [1, -1]) strap(m, B, s, w, swatch(o.strap ?? 6), .02)
}
/** Six strings, one mistake for each song. Held across the body by a strap. */
export function guitar(m: Mould, B: Body, i: number, f: Frame) {
  const w = held(i), [, a, , z] = girth(B, 1.1), Z = z + a + .05, dir = v3(.93, .36, 0).normalize(), up = v3(-dir.y, dir.x, 0), c = v3(-.08, 1.07, Z), P = (u: number, v: number, d: number) => c.clone().addScaledVector(dir, u).addScaledVector(up, v).add(v3(0, 0, d - u * .06)), half: XY[] = [[-.2, 0], [-.185, .1], [-.11, .15], [-.03, .128], [.035, .092], [.1, .108], [.165, .088], [.19, .03]], line = [...half, ...half.slice(1).reverse().map(([u, v]): XY => [u, -v])]
  const U = (u: number, v: number) => f.at(30 + u * 140, 9 + v * 58); m.loft([.034, -.034].map(d => line.map(([u, v]) => P(u, v, d))), { uv: (e, j) => { const [u, v] = line[(j + line.length) % line.length]; return f.at(64 + (j / line.length) * 34, e ? 1 : 4 + 0 * (u + v)) }, w: () => w, round: .4, crease: 50 })
  for (const d of [.034, -.034]) { m.part(30, .2); const o = m.v(P(0, 0, d), w), q = line.map(([u, v]) => m.v(P(u, v, d), w)); line.forEach((p, j) => { const n = (j + 1) % line.length; m.face([o, q[j], q[n]], d > 0 ? [U(0, 0), U(...p), U(...line[n])] : [f.at(70, 2), f.at(80, 2), f.at(75, 3)], P(0, 0, 0)) }) }
  const box = (u0: number, u1: number, v: number, d0: number, d1: number, uv: XY) => m.loft([u0, u1].map(u => [P(u, -v, d0), P(u, v, d0), P(u, v, d1), P(u, -v, d1)]), { uv: () => uv, w: () => w, a: uv, b: uv, round: .1, crease: 30 }); box(.15, .5, .017, .022, .046, swatch(7)()); box(.5, .6, .026, .016, .032, swatch(5)())
  const st: V3[] = [P(-.19, .02, 0), v3(-.17, 1.2, z + a + .02), v3(-.05, 1.36, z + a * .8 + .027), v3(.08, 1.466, .015), v3(.1, 1.456, -.1), v3(.066, 1.39, z - girth(B, 1.39)[2] - .045), v3(.005, 1.3, z - girth(B, 1.3)[2] - .044), v3(-.07, 1.215, z - girth(B, 1.215)[2] * .98 - .044), v3(-.14, 1.14, z - girth(B, 1.14)[2] * .84 - .044), v3(-girth(B, 1.08)[0] - .03, 1.06, .0), v3(-.2, 1.02, z + a * .7)]; m.loft(st.map((p, e) => [p.clone().add(v3(-.015, .011, 0)), p.clone().add(v3(.015, -.011, e < 3 ? .002 : 0))]), { uv: swatch(6), w: () => w, open: true, round: .4 })
}
/** Walking stick with a bent handle, from the hand to the ground. */
export function cane(m: Mould, B: Body, i: number, len: number, uv: XY, uv2: XY) { const g = grip(B, -1), w = held(i); bar(m, w, v3(g.x, g.y - len, g.z), v3(g.x, g.y + .01, g.z), .0105, uv, 5, .013); bar(m, w, v3(g.x, g.y + .004, g.z - .03), v3(g.x, g.y + .02, g.z + .075), .014, uv2, 5); bar(m, w, v3(g.x, g.y - len - .004, g.z), v3(g.x, g.y - len + .03, g.z), .014, swatch(7)(), 5) }
/** Shovel over the right shoulder. */
export function shovel(m: Mould, i: number, wood: XY, iron: XY) {
  const w = held(i), a = v3(-.175, 1.12, .27), d = v3(.05, .42, -.72).normalize(), P = (t: number, x = 0, y = 0) => a.clone().addScaledVector(d, t).add(v3(x, 0, 0)).addScaledVector(v3(0, d.z, -d.y), -y); bar(m, w, P(-.1), P(.92), .0145, wood, 5); bar(m, w, P(-.1, -.05), P(-.1, .05), .012, wood, 5)
  m.loft([[.9, .02, .0], [.94, .085, .012], [1.06, .095, .022], [1.16, .075, .016], [1.2, .01, .004]].map(([t, x, y]) => [P(t, -x, -y), P(t, 0, y), P(t, x, -y)]), { uv: () => iron, w: () => w, open: true, crease: 30, round: .3 })
}
/** Carton held in front of the belly with both hands, or wherever `c` says. */
export function carton(m: Mould, i: number, c: V3, h: V3, f: Frame, rot = new THREE.Euler()) { brick(m, c, h, held(i), { rot, taper: 0, uv: (s, x, y) => (s === 5 || s === 4 ? f.at(50 + x * 48, y * 18) : f.at(1 + x * 48, y * 18)) }) }
/** Things that hang down from a fist. `upright` keeps them so. */
export function toolbox(m: Mould, B: Body, i: number, f: Frame) { const g = grip(B, -1), w = held(i), c = v3(g.x - .012, g.y - .165, g.z); brick(m, c, v3(.085, .075, .19), w, { taper: 0, uv: (s, x, y) => f.at(s < 2 ? x * 30 : 32 + (s === 3 ? 1 - x : x) * 66, y * 18) }); for (const s of [1, -1]) bar(m, w, c.clone().add(v3(0, .07, s * .09)), c.clone().add(v3(0, .16, s * .07)), .008, swatch(7)()); bar(m, w, c.clone().add(v3(0, .162, -.075)), c.clone().add(v3(0, .162, .075)), .0125, swatch(7)()) }
export function shopping(m: Mould, B: Body, i: number, f: Frame, leek: [XY, XY]) {
  const g = grip(B, -1), w = held(i), c = v3(g.x - .02, g.y - .43, g.z), ring = (y: number, a: number, b: number) => octo(7, c.x, c.y + y, c.z, a, b, b, .86); m.loft([ring(0, .05, .09), ring(.03, .08, .13), ring(.17, .085, .14), ring(.26, .05, .11), ring(.32, .022, .07)], { uv: (e, j) => f.at(j * 7, e * 4.4), w: () => w, a: f.at(20, 0), crease: 34, round: .3, ao: e => [.8, 1, 1, .95, .85][e] })
  for (const s of [1, -1]) bar(m, w, c.clone().add(v3(0, .31, s * .06)), v3(g.x, g.y - .008, g.z + s * .012), .006, f.at(20, 12)); for (const [x, z, h] of [[-.015, .05, .5], [.02, .075, .46], [0, -.045, .44]]) { const a = c.clone().add(v3(x, .2, z)), t = c.clone().add(v3(x * 2.4, h - .06, z * 1.5)); bar(m, w, a, t, .011, leek[0], 5); for (const d of [-1, 1]) leafy(m, w, t, t.clone().add(v3(x * 2, .13, d * .05 + z * .5)), .014, leek[1]) }
}
/** Wide market basket on the left hip, held by the arm and a carrying cloth. */
export function hipBasket(m: Mould, B: Body, i: number, f: Frame, stuff: [XY, XY, XY, XY]) {
  const w = held(i), hip = girth(B, .98), c = v3(hip[0] + .15, .92, .07); pot(m, w, c, [[0, .1], [.08, .165], [.16, .19], [.175, .186], [.13, .165]], f, [0, 1], { n: 10, dark: 4, round: .75, crease: 60 })
  for (const [x, y, z, r, k] of [[-.05, .16, .07, .05, 0], [.06, .165, .06, .048, 0], [.02, .17, -.03, .05, 1], [-.07, .165, -.05, .046, 1], [.09, .16, -.05, .044, 0]]) gem(m, w, c.clone().add(v3(x, y, z)), r, stuff[k]); for (const [x, z, a, l] of [[-.02, .02, 1, .2], [.04, -.09, 2, .22], [-.1, .02, 3.4, .18], [.1, .0, .2, .19]]) { const o = c.clone().add(v3(x, .16, z)); leafy(m, w, o, o.clone().add(v3(Math.cos(a) * .07, l, Math.sin(a) * .09)), .034, stuff[2]); leafy(m, w, o, o.clone().add(v3(Math.cos(a + 1.6) * .09, l * .8, Math.sin(a + 1.6) * .08)), .03, stuff[3]) }
}
/** A cloth over one shoulder and under the other arm, knotted round what it carries. s = the hip it goes to. */
export function sling(m: Mould, B: Body, s: number, f: Frame, w: W4 | ((p: V3) => W4), wide = .05, /** higher above the skin: over a jacket */ lift = 0) {
  const F0 = (y: number, x: number) => onFront(B, y, x, .034 + lift), K = (y: number, x: number) => onBack(B, y, x, .036 + lift), X = girth(B, 1.02)[0] + lift
  const P = [v3(s * (X + .035), 1.02, .02), F0(1.075, s * X * .8), F0(1.14, s * X * .42), F0(1.22, s * .03), F0(1.32, -s * .06), v3(-s * B.ax * .62, 1.462 + lift, .035 + lift), v3(-s * B.ax * .64, 1.478 + lift, -.055), K(1.41, -s * .1), K(1.31, -s * .06), K(1.22, s * .03), K(1.14, s * X * .42), K(1.075, s * X * .8), v3(s * (X + .035), 1.02, -.02)], T = P.map((p, i) => v3().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize())
  m.loft(P.map((p, i) => { const n = v3(p.x * .6, i > 4 && i < 7 ? 1 : 0, p.z).normalize(), d = v3().crossVectors(T[i], n).normalize(); return [-1, 0, 1].map(j => { const q = p.clone().addScaledVector(d, j * wide * (i > 4 && i < 7 ? .8 : 1)).addScaledVector(n, j ? 0 : .006); /* both edges lie on the body too, not only the middle */ if (j && (i > 0 && i < 5 || i > 6 && i < 12)) q.z = i < 5 ? Math.max(q.z, onFront(B, q.y, q.x, .03 + lift).z) : Math.min(q.z, onBack(B, q.y, q.x, .032 + lift).z); return q }) }), { uv: (i, j) => f.at(lerp(f.x0, f.x1, j / 2), lerp(f.y0, f.y1, i / 12)), w: typeof w === 'function' ? w : () => w, open: true, round: .5, crease: 40 })
}
/** What the trunk does at this height: for cloth that belongs to the body and not to a hand. */
export const trunkAt = (p: V3): W4 => (p.y > 1.4 ? [J.Chest, 1] : pair(J.Spine, J.Chest, smooth(1.12, 1.29, p.y)))
/** Bamboo fan: a square of weaving on a stick, for the charcoal. */
export function fan(m: Mould, B: Body, i: number, f: Frame) { const g = grip(B, -1), w = held(i); bar(m, w, v3(g.x, g.y, g.z - .05), v3(g.x, g.y, g.z + .36), .008, swatch(5)()); const c = v3(g.x + .006, g.y, g.z + .22); m.loft([-.13, 0, .13].map(z => [-.13, 0, .13].map(y => v3(c.x + (Math.abs(z) + Math.abs(y)) * .05, c.y + y, c.z + z))), { uv: (e, j) => f.at(j * 9, e * 9), w: () => w, open: true, round: .4 }) }
export function cup(m: Mould, B: Body, i: number, f: Frame, s = -1) { const g = grip(B, s), w = held(i), R = (z: number, r: number) => octo(7, 0, 0, 0, r, r, r, .74).map(p => v3(g.x + s * -.012 + p.x, g.y + p.z, g.z + z)); m.loft([R(-.055, .026), R(.05, .036), R(.056, .038), R(.066, .034), R(.07, .012)], { uv: (e, j) => f.at(j * 14, [0, 10, 12, 15, 18][e]), w: () => w, a: f.at(50, 0), b: f.at(50, 18), round: .5, crease: 40 }); bar(m, w, v3(g.x - s * .012, g.y, g.z + .06), v3(g.x - s * .004, g.y + .012, g.z + .125), .0045, swatch(6)()) }
/** Keeps a thing on helper bone x straight up, whatever the arm does. chain = bones from the hips to its parent. tilt leans it back or forward, radians. */
const QU = new THREE.Quaternion(), QE = new THREE.Quaternion(), EE = new THREE.Euler()
export const ARM_R = [J.Hips, J.Spine, J.Chest, J.ShR, J.ElR, J.HaR], ARM_L = [J.Hips, J.Spine, J.Chest, J.ShL, J.ElL, J.HaL]
export function upright(b: THREE.Bone[], x: THREE.Bone, chain: number[], tilt = 0, side = 0, yaw = 0) {
  QU.identity(); for (const i of chain) QU.multiply(b[i].quaternion); const h = b[J.Hips].quaternion, lying = smooth(.95, 1.35, 2 * Math.acos(Math.min(1, Math.abs(h.w)))); if (lying > .98) { x.quaternion.identity(); return }
  // it turns with the body, but does not lean with it
  QU.invert(); x.quaternion.copy(QU).multiply(QE.setFromEuler(EE.set(tilt, yaw + 2 * Math.atan2(h.y, h.w), side))); if (lying) x.quaternion.slerp(QE.identity(), lying)
}

/* ---- paint for them ---- */
/** Weaving: over and under, light and dark. */
export function weave(b: Brush, f: Frame, c: string, o: { x0?: number; x1?: number; step?: number; band?: string; high?: number } = {}) {
  const T = (t: number) => tone(c, t), x0 = o.x0 ?? f.x0, x1 = o.x1 ?? f.x1, H = f.y1 - f.y0, W = x1 - x0, nx = o.step ?? 26, ny = Math.max(6, Math.round(nx * .34)); b.on(f, c, () => { b.box(x0, f.y0, x1, f.y1, c); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + (j % 2) * .5) * (W / nx), y = f.y0 + j * (H / ny); b.box(x, y + H / ny * .1, x + (W / nx) * .62, y + (H / ny) * .82, T((i * 5 + j * 3) % 4 ? .24 : .05), .8); b.box(x, y, x + (W / nx) * .62, y + (H / ny) * .14, T(-.6), .6) }
  if (o.band) b.box(x0, f.y0 + H * (o.high ?? .55), x1, f.y0 + H * ((o.high ?? .55) + .12), o.band, .95); b.fade(x0, f.y0, x1, f.y0 + H * .5, T(-.55), .5, 0) })
}
export { F, swatch }
