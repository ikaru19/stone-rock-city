import * as THREE from 'three'
import { V3, clamp, lerp, smooth, v3 } from '../util'
import { Frame, J, Mould, W4, XY, pair } from './mould'
import { Brush, Cloth, LIT, bodyFolds, blend, fan, legFolds, sleeveFolds, tone } from './brush'
import { F, FOOT, P3, PANEL, Row, SKIRT, arm, brick, collar, gap, hand, leg, octo, rise, seat, shoe, skirtW, swatch, swatches, trunk, trunkW } from './body'
import { paintArm, paintSandal, paintSeat, paintShoe, paintTop, paintTrousers, seatFolds } from './paint'
import { Body, girth } from './mix'
import type { Extra } from './types'

/* ------------------------------------------------------------------ *
 *  CLOTHES THAT FIT EVERY BUILD: a garment is the body plus some air. *
 *  Places on the sheet are the same for everybody:                    *
 *    F.torso, F.arm, F.leg, F.shoe   shirt, sleeve, trousers, shoe    *
 *    SEAT or HEM                     seat of the trousers, or a skirt *
 *    EXT, F.sq, F.x2                 whatever the type carries        *
 * ------------------------------------------------------------------ */
const low = F.low.r
export const SEAT = new Frame([low[0], low[1], low[2], low[1] + 46], -58, 58, 72, 100), EXT = new Frame([low[0], low[1] + 52, low[2], low[3]], 0, 100, 0, 18), HEM = new Frame(low, -58, 58, 6, 100), INNER = new Frame(F.sq.r, -22, 22, 88, 150)
const at = (B: Body, y: number, e: number): Row => { const [x, f, b, z] = girth(B, y); return [y, x + e, f + e, b + e, z] }

export type TopO = { /** height of the hem */ hem: number; /** air between body and cloth */ ease: number; /** how much more at the hem */ flare?: number; up?: number; /** caught at the waist */ belt?: number; f?: Frame }
const topRows = (B: Body, o: TopO): Row[] => {
  const e = (y: number) => o.ease * (y > 1.4 ? .55 : 1) + (o.flare ?? 0) * smooth(1.14, o.hem, y) - (o.belt ?? 0) * smooth(.09, .02, Math.abs(y - 1.02)), ys = [o.hem, ...[.86, .93, 1.01, 1.09, 1.17, 1.245, 1.32].filter(y => y > o.hem + .035), 1.38, 1.428, 1.466]
  return [[...at(B, o.hem + .008, e(o.hem) - .022)], ...ys.map(y => at(B, y, e(y)))]
}
/** Shirt, blouse, sweater: closed all the way round. */
export function top(m: Mould, B: Body, o: TopO) { const R = topRows(B, o), u = rise(R.slice(1)); trunk(m, R, { f: o.f, round: .68, crease: 46, up: [u[0] + .5, ...u], ao: (i, j) => (i === 0 ? .4 : j === 3 && i > R.length - 6 && i < R.length - 1 ? .75 : 1) }) }
/** Open jacket, vest or shirt. `open` = half the gap at each height. The shirt below only needs its front. */
export function shell(m: Mould, B: Body, o: TopO & { open: [number, number][] }) {
  const R = topRows(B, o).slice(1), n = R.length; trunk(m, R, { f: o.f, from: 0, to: 6, crease: 34, round: .55, up: rise(R), ao: (i, j) => (j === 3 && i > n - 6 && i < n - 1 ? .74 : i === 0 ? .85 : 1), mod(p, i, j, s) { if (j === 6) { p.x = s * gap(o.open, p.y); p.z += .004 } if (j === 5 && p.y < 1.42) p.x = s * Math.max(Math.abs(p.x), gap(o.open, p.y) + .03) } })
}
export function inner(m: Mould, B: Body, hem: number, ease = .002) { const R = topRows(B, { hem, ease }).slice(1); trunk(m, R, { f: INNER, from: 4, to: 7, up: R.map(r => r[0] * 100), round: .7, ao: i => (i === 0 ? .75 : 1) }) }

/* ---- sleeves and hands ---- */
const BARE: XY[] = [[1.245, .052], [1.165, .0485], [1.12, .0465], [1.07, .0485], [1.0, .045], [.935, .036], [.862, .0305]]
const bare = (y: number) => { let i = 0; while (i < BARE.length - 2 && BARE[i + 1][0] > y) i++; return lerp(BARE[i][1], BARE[i + 1][1], clamp((BARE[i][0] - y) / (BARE[i][0] - BARE[i + 1][0]))) }
const tube = (y: number, r: number): Row => [y, r, r * (y > 1.1 && y < 1.14 ? .93 : 1.04), r * (y > 1.1 && y < 1.15 ? 1.17 : 1.06), .002]
export type SleeveO = { /** where it ends: 1.17 short, 1.05 rolled up, .87 long */ to: number; ease: number; /** narrow cuff, or turned up */ end?: 'rib' | 'roll' | 'open'; glove?: boolean; ring?: number; watch?: number; fist?: [number, number]; /** the other arm is bare */ only?: 1 | -1 }
export function sleeves(m: Mould, B: Body, o: SleeveO) {
  const k = B.arm, e = o.ease, cap: Row[] = [[1.438, .02, .03, .03, -.07], [1.42, (.046 + e * .7) * k, (.052 + e * .7) * k, (.056 + e * .7) * k, -.034], [1.38, (.061 + e * .9) * k, (.066 + e * .9) * k, (.071 + e * .9) * k, -.014], [1.312, (.06 + e) * k, (.067 + e) * k, (.069 + e) * k, -.002]], r = (y: number, a: number) => tube(y, (bare(y) + a) * k)
  for (const s of o.only ? [o.only] : [1, -1]) {
    const ys = [1.245, 1.165, 1.12, 1.07, .95].filter(y => y > o.to + .03), end: Row[] = o.end === 'rib' ? [r(o.to + .035, e * 1.05), r(o.to + .02, .008), r(o.to, .008), r(o.to + .004, -.004)] : o.end === 'roll' ? [r(o.to + .03, e * .8), r(o.to + .034, e + .007), r(o.to, e + .008), r(o.to + .005, .001)] : [r(o.to, e + (o.to > 1.1 ? .006 : 0)), r(o.to + .006, Math.min(.002, e - .01))], rows = [...cap, ...ys.map(y => r(y, e)), ...end]
    arm(m, s, B.ax, rows, { ao: i => (i === rows.length - 1 ? .3 : 1) }); if (o.to > .9) { const from = o.to + .04, fore = [r(from, -.001), ...BARE.filter(([y]) => y < from - .02).map(([y]) => r(y, 0))]; arm(m, s, B.ax, fore) }
    hand(m, s, B.ax, B.hand, { ring: s < 0 ? o.ring : undefined, watch: s > 0 ? o.watch : undefined, fist: o.fist?.[s > 0 ? 0 : 1] })
  }
}
/** Arms without any sleeve, from the shoulder down. */
export function bareArms(m: Mould, B: Body, o: { watch?: number; /** one arm, on its own piece of the sheet */ only?: 1 | -1; f?: Frame } = {}) { const k = B.arm; for (const s of o.only ? [o.only] : [1, -1]) { arm(m, s, B.ax, [[1.43, .02, .03, .03, -.06], [1.414, .045 * k, .05 * k, .054 * k, -.028], [1.372, .058 * k, .062 * k, .067 * k, -.01], [1.31, .058 * k, .063 * k, .064 * k, 0], ...BARE.map(([y, r]) => tube(y, r * k))], { f: o.f }); hand(m, s, B.ax, B.hand, { watch: s > 0 ? o.watch : undefined }) } }

/* ---- legs ---- */
const LEG: Row[] = [[.9, .074, .098, .11, .002], [.82, .094, .112, .122, .002], [.75, .094, .108, .114], [.66, .087, .098, .098, .001], [.55, .076, .088, .079], [.49, .073, .08, .074], [.42, .07, .07, .079], [.18, .065, .066, .073], [.1, .066, .072, .069], [.052, .07, .086, .071, 0, .004]]
const SHIN: Row[] = [[.56, .051, .055, .051], [.505, .05, .058, .046], [.45, .046, .049, .05], [.37, .047, .043, .06], [.27, .039, .037, .05], [.16, .031, .032, .036], [.09, .032, .036, .038], [.055, .034, .046, .04]]
const legAt = (R: Row[], y: number): Row => { let i = 0; while (i < R.length - 2 && R[i + 1][0] > y) i++; const t = clamp((R[i][0] - y) / (R[i][0] - R[i + 1][0])); return [y, ...[1, 2, 3, 4, 5].map(k => lerp(R[i][k] ?? 0, R[i + 1][k] ?? 0, t))] }
export type LegO = { /** height of the hem: .05 long, .3 rolled up, .46 shorts */ to?: number; /** wider (or tighter, below 0) towards the hem */ loose?: number; roll?: boolean; /** gathered at the ankle */ rib?: boolean; /** nothing below the hem: boots cover it */ stop?: boolean }
export function legs(m: Mould, B: Body, o: LegO = {}) {
  const k = B.leg, to = o.to ?? .05, L = o.loose ?? 0, g = (r: Row, a = 0): Row => { const w = k * (1 + L * smooth(.78, .4, r[0])) + a; return [r[0], r[1] * w, r[2] * w, r[3] * w, r[4], r[5]] }, body = LEG.filter(r => r[0] > to + .035), h = legAt(LEG, to)
  const rows: Row[] = [...body.map(r => g(r)), ...(o.roll ? [g([to + .05, ...h.slice(1)]), g([to + .055, ...h.slice(1)], .1), g(h, .1)] : o.rib ? [g([to + .03, ...h.slice(1)], .05), [to + .012, .05 * k, .056 * k, .054 * k], [to - .012, .046 * k, .054 * k, .05 * k]] : [g(h)]), [to + (o.rib ? -.008 : .008), ...h.slice(1).map((v, i) => (i < 3 ? v * .66 : v))]]
  for (const s of [1, -1]) { leg(m, s, rows, { ao: i => (i === rows.length - 1 ? .3 : i === 0 ? .85 : 1) }); if (to > .14 && !o.stop) leg(m, s, [legAt(SHIN, Math.min(.56, to + .05)), ...SHIN.filter(r => r[0] < to - .02)].map((r): Row => [r[0], r[1] * k, r[2] * k, r[3] * k, r[4] ?? 0, r[5] ?? 0])) }
}
/** high = where the waist is; 0 = a long shirt hides it, so there is none. */
export function trouserSeat(m: Mould, B: Body, e = 0, high = .972) { const r = (y: number, a: number): Row => at(B, y, a + e); seat(m, high ? [r(.9, -.012), r(.935, -.01), r(high, -.012)] : [r(.92, -.011)], 0, SEAT) }
export type ShoeName = 'sandal' | 'jepit' | 'sneaker' | 'boot' | 'karet' | 'flat'
const SHOES: Record<'sneaker' | 'boot' | 'flat', Row[]> = {
  sneaker: [[-.09, .031, .08, 0, .004], [-.062, .044, .104], [0, .045, .11], [.066, .049, .092], [.134, .052, .068], [.184, .045, .055, 0, .003], [.206, .025, .04, 0, .01]], boot: [[-.092, .032, .078], [-.062, .047, .104], [0, .049, .108], [.07, .054, .09], [.145, .059, .07], [.198, .049, .055], [.222, .026, .038]], flat: [[-.076, .026, .058], [-.052, .034, .072], [0, .035, .07], [.062, .038, .052], [.122, .044, .04], [.168, .039, .034], [.19, .022, .026]],
}
/** f = where the shaft of rubber boots is painted, if a collar needs the usual place. */
export function shoes(m: Mould, kind: ShoeName, B: Body, size = 1, f = BOOT) {
  const z = (B.female ? .95 : 1) * size; for (const s of [1, -1]) {
    if (kind === 'sandal' || kind === 'jepit') shoe(m, s, FOOT.map(([a, x, h]) => [a * z, x * z, h]), .02, { lip: .006 }); else if (kind === 'karet') { shoe(m, s, SHOES.boot.map(([a, x, h, d = 0, l = 0]) => [a * z, x * 1.04 * z, h, d, l]), .026, { lip: .006 }); leg(m, s, [[.335, .07, .072, .078], [.34, .064, .066, .072], [.335, .072, .074, .08], [.24, .066, .064, .074], [.13, .055, .06, .066], [.07, .052, .068, .068]].map((r): Row => [r[0], r[1] * B.leg, r[2] * B.leg, r[3] * B.leg]), { f, ao: i => (i < 2 ? .5 : 1) }) }
    else shoe(m, s, SHOES[kind].map(([a, x, h, d = 0, l = 0]) => [a * z, x * z, h, d, l]), kind === 'flat' ? .014 : .028, { lip: .005 })
  }
}
export const BOOT = new Frame(F.x1.r, -27, 27, 4, 36)

/* ---- skirts and sarongs: six panels above the knee, six below ---- */
export const LONG: Extra = [...SKIRT, ...[1, -1].flatMap(() => [.09, 0, -.09].map((x): [number, number, number, number] => [J.Hips, x, .5, 0]))]
export const longW = (p: V3): W4 => { const t = smooth(.57, .43, p.y); if (t <= 0) return skirtW(p); const w = skirtW(new THREE.Vector3(p.x, Math.min(p.y, .7), p.z)), o: W4 = []; for (let i = 0; i < w.length; i += 2) if (w[i] !== J.Hips && w[i + 1] > 0) { if (t < 1) o.push(w[i], w[i + 1] * (1 - t)); o.push(w[i] + 6, w[i + 1] * t) } return o }
export type SkirtO = { /** top edge, hem */ from?: number; to: number; ease?: number; flare?: number; /** waviness of the hem */ wave?: number; /** air at the waist: more than the shirt has if the shirt is tucked in */ waist?: number; f?: Frame; w?: (p: V3) => W4 }
export function skirt(m: Mould, B: Body, o: SkirtO) {
  const from = o.from ?? .985, e = o.ease ?? .014, n = Math.max(3, Math.round((from - o.to) / .16)), hip = at(B, .87, 0), rows: Row[] = Array.from({ length: n + 1 }, (_, i) => { const y = lerp(o.to, from, i / n); if (y > .9) return at(B, y, o.waist ?? e * .6); const f = (o.flare ?? .02) * smooth(.9, o.to, y); return [y, hip[1] + e + f, hip[2] + e + f, hip[3] + e + f * .8, 0] }), k = o.wave ?? .01
  trunk(m, [[rows[0][0] + .01, rows[0][1] - .02, rows[0][2] - .02, rows[0][3] - .02, 0], ...rows], { f: o.f ?? HEM, w: o.w ?? longW, round: .7, crease: 50, up: [rows[0][0] * 100 + .6, ...rows.map(r => r[0] * 100)], ao: i => (i === 0 ? .4 : i === 1 ? .9 : 1), mod(p, i, j) { const c = i < 2 ? 1 : i === 2 ? .7 : i === 3 ? .4 : 0; if (c) { const w = [0, 1.2, -.8, 1, -1, 1.2, -.8, .6][j] * k * c; p.z += w * Math.sign(p.z || 1); p.x += w * Math.sign(p.x) * .8 } } })
}
const LG = [[0, 0, 0, 0], [0, 0, 0, 0]], TV = v3()
/** Cloth to the ankles: the upper panels go with the thighs, the lower ones hang from the knee and only give way to a shin or a heel. */
export function hangLong(b: THREE.Bone[], x: THREE.Bone[]) {
  for (let i = 0; i < 2; i++) { const h = b[i ? J.HpR : J.HpL], o = LG[i]; TV.set(0, -1, 0).applyQuaternion(h.quaternion); o[0] = Math.atan2(TV.z, -TV.y); o[1] = Math.asin(clamp(TV.x, -1, 1)); o[2] = 2 * Math.acos(Math.min(1, Math.abs(b[(i ? J.HpR : J.HpL) + 1].quaternion.w))); o[3] = Math.sin(o[0]) + Math.sin(o[0] - o[2]) }
  const [L, R] = LG, hi = Math.max(L[0], R[0]), lo = Math.min(L[0], R[0]), mid = (L[1] + R[1]) / 2, far = Math.max(L[3], R[3]), near = Math.min(L[3], R[3])
  const set = (i: number, a: number, z: number, reach: number, front: boolean) => { x[i].rotation.set(-a, 0, z); const need = Math.asin(clamp(reach - Math.sin(a), -.95, .95)), d = front ? Math.max(need, -.12) : Math.min(need, .1); const l = x[i + 6]; l.position.set(x[i].position.x + Math.sin(z) * .405, x[i].position.y - Math.cos(a) * .405, x[i].position.z + Math.sin(a) * .405); l.rotation.set(-d, 0, z * .6) }
  set(0, Math.max(L[0], lerp(lo, hi, .5)), L[1], Math.max(L[3], lerp(near, far, .4)), true); set(1, lerp(lo, hi, .95), mid, far, true); set(2, Math.max(R[0], lerp(lo, hi, .5)), R[1], Math.max(R[3], lerp(near, far, .4)), true)
  set(3, Math.min(L[0], lerp(hi, lo, .5)), L[1], Math.min(L[3], lerp(far, near, .4)), false); set(4, lerp(hi, lo, .95), mid, near, false); set(5, Math.min(R[0], lerp(hi, lo, .5)), R[1], Math.min(R[3], lerp(far, near, .4)), false)
}
/** Apron on the front of the body: with a bib, or only from the waist. */
export function apron(m: Mould, B: Body, o: { to: number; top: number; f: Frame; ease?: number; tie?: number }) {
  const e = o.ease ?? .024, ys = [o.to, lerp(o.to, .9, .5), .87, .95, ...(o.top > 1.06 ? [1.01, 1.09, o.top - .04, o.top] : [o.top])], hip = at(B, .87, e), R = ys.map((y): Row => (y < .87 ? [y, hip[1] + .004, hip[2] + .006, 0, 0] : at(B, y, e))); trunk(m, R, { f: o.f, from: 4, to: 7, up: ys.map(y => y * 100), w: p => (p.y < .985 ? skirtW(p) : trunkW(p)), round: .7, crease: 46, mod(p, i, j) { if (o.top > 1.06 && i > 5 && j === 4) p.x *= .8 } })
  if (o.tie !== undefined) { const a = at(B, 1.0, e - .006), c = at(B, 1.035, e - .006); trunk(m, [a, c], { f: new Frame(o.f.r, -900, 900, 99, 104), from: 0, to: 4, up: [101, 102] }); for (const s of [1, -1]) { brick(m, v3(s * .036, 1.016, -a[3] - .006), v3(.03, .016, .009), [J.Spine, 1], { rot: new THREE.Euler(0, 0, s * .35), uv: swatch(o.tie) }); { const u = swatch(o.tie)(), z = -a[3] - .014; m.part(30, .3); m.face([v3(s * .004, 1.006, z), v3(s * .026, 1.0, z), v3(s * .044, .885, z - .012), v3(s * .02, .88, z - .012)].map(p => m.v(p, [J.Hips, 1])), [u, u, u, u], v3(0, .95, 0)) } } }
}

/* ---- necks ---- */
/** Folded shirt collar. */
export function shirtCollar(m: Mould, B: Body, open = 1, f = F.x1) {
  const k = girth(B, 1.465)[0] / .088, q = (x: number, y: number, z: number): P3 => [x * k, y, z * lerp(1, k, .6)]; collar(m, [[q(0, 1.466, -.09), q(0, 1.512, -.082), q(0, 1.464, -.124)], [q(.048, 1.465, -.08), q(.046, 1.51, -.072), q(.076, 1.46, -.112)], [q(.076, 1.46, -.03), q(.072, 1.504, -.028), q(.114, 1.452, -.038)], [q(.07, 1.45, .03), q(.062, 1.488, .034), q(.11, 1.43, .056)], [q(.026 * open, 1.428, .07), q(.022 * open, 1.454, .078), q(.072 + (open - 1) * .02, 1.376, .116)]], f)
}
/** Edge of a T-shirt or sweater round the neck. */
export function neckBand(m: Mould, B: Body, h = .016, col = 3) { const [x, f, b, z] = girth(B, 1.46); m.loft([[1.452, 1.04], [1.456 + h, .93], [1.454 + h, .84]].map(([y, k]) => octo(10, 0, y, z, x * k, f * k, b * k, .74).map((p, j) => { if (j > 3 && j < 7) p.y -= j === 5 ? .022 : .012; return p })), { uv: swatch(col), w: () => pair(J.Chest, J.Neck, .4), round: .5, crease: 40 }) }
/** Stand-up collar with a zip. */
export function standCollar(m: Mould, B: Body, h = .05, f = F.x1) { const k = girth(B, 1.465)[0] / .088; m.loft([[1.442, .09, .074, .086], [1.45 + h, .08, .076, .076], [1.456 + h, .07, .066, .066], [1.46, .066, .06, .062]].map(([y, x, a, c], i) => octo(10, 0, y, -.014, x * k, a * k, c * k, .74).map((p, j) => { if (j === 5 && (i === 1 || i === 2)) p.y -= h * .45; return p })), { uv: (i, j) => f.at(f.x0 + (f.x1 - f.x0) * j / 10, f.y0 + (f.y1 - f.y0) * i / 3), w: () => pair(J.Chest, J.Neck, .5), round: .55, crease: 40, ao: i => [.8, 1, .9, .5][i] }) }
/** Hood asleep on the back. */
export function hoodDown(m: Mould, B: Body, f = F.x1) { const k = girth(B, 1.465)[0] / .086, c: P3[][] = [[[0, 1.436, -.082], [0, 1.5, -.074], [0, 1.52, -.12], [0, 1.45, -.196], [0, 1.352, -.178]], [[.058, 1.434, -.072], [.06, 1.502, -.062], [.082, 1.518, -.106], [.098, 1.442, -.176], [.08, 1.358, -.166]], [[.082, 1.43, -.03], [.088, 1.492, -.024], [.128, 1.498, -.05], [.146, 1.43, -.106], [.12, 1.376, -.132]], [[.074, 1.42, .03], [.08, 1.466, .036], [.112, 1.462, .034], [.136, 1.42, -.004], [.13, 1.39, -.05]], [[.02, 1.4, .07], [.03, 1.424, .086], [.052, 1.416, .1], [.086, 1.4, .076], [.1, 1.386, .03]]]; collar(m, c.map(r => r.map(([x, y, z]): P3 => [x * k, y, z * lerp(1, k, .5)])), f, p => pair(J.Chest, J.Neck, p.z > -.1 ? .35 : .12), .6) }
/** Towel or scarf hanging round the neck: a flat band with two ends down the chest. */
export function neckCloth(m: Mould, B: Body, o: { l?: number; r?: number; w?: number; out?: number; f?: Frame; /** wider round a thick neck */ loop?: number } = {}) {
  const w = o.w ?? .045, f = o.f ?? new Frame(F.x2.r, 0, 10, 0, 70), e = o.out ?? .03, K = o.loop ?? 1, U = (K - 1) * .1, front = (y: number, x: number): V3 => { const [X, a, , z] = girth(B, y), t = clamp(x / X, 0, .95); return v3(x, y, z + (a + e) * Math.sqrt(1 - t * t * .8)) }
  const P: [V3, number][] = [...[o.l ?? 1.12, 1.2, 1.29, 1.37].map((y): [V3, number] => [front(y, lerp(.09, .075, smooth(1.1, 1.4, y))), 1]), [v3(.086 * K, 1.45 + U, .045 * K), 1], [v3(.075 * K, 1.492 + U, -.05), .6], [v3(0, 1.5 + U * .5, -.105 * K), .3], [v3(-.075 * K, 1.492 + U, -.05), .6], [v3(-.086 * K, 1.45 + U, .045 * K), 1], ...[1.37, 1.29, 1.2, o.r ?? 1.16].map((y): [V3, number] => [front(y, -lerp(.09, .075, smooth(1.1, 1.4, y))), 1])]
  m.loft(P.map(([p, k], i) => { const back = p.z < 0 && Math.abs(p.x) < .08 * K; return [-1, 0, 1].map(j => back ? v3(p.x * (1 + j * .1), p.y - j * w * .7, p.z - (j ? 0 : .012) - j * .01) : v3(p.x + j * w * k * (i < 6 ? 1 : -1), p.y - Math.abs(j) * .004, p.z + (j ? 0 : .008))) }), { uv: (i, j) => f.at(j * 5, (i / 12) * 70), w: p => (p.y > 1.44 ? pair(J.Chest, J.Neck, .4) : pair(J.Spine, J.Chest, smooth(1.12, 1.29, p.y))), open: true, crease: 40, round: .5 })
}

/* ------------------------------------------------------------------ *
 *  FOLDS AND PAINT for these clothes                                  *
 * ------------------------------------------------------------------ */
export type FoldO = { w?: number; loose?: number; squeeze?: number; chest?: number; cuff?: number; leg?: 'long' | 'short' | 'none'; pile?: number; knee?: number; skirt?: 'pipe' | 'wrap'; hem?: number }
export function foldAll(c: Cloth, o: FoldO = {}) {
  const k = o.loose ?? 1; c.on(F.torso, () => bodyFolds(c, { w: o.w ?? 102, loose: k, squeeze: o.squeeze, chest: o.chest }), { slack: .45 + .15 * k }); c.on(F.arm, () => sleeveFolds(c, { cuff: o.cuff ?? 90, loose: k }))
  if (o.skirt) c.on(HEM, () => {
    if (o.skirt === 'pipe') for (const x of [-56, -48, -40, -31, -22, -13, -4, 5, 14, 23, 32, 41, 49]) { const l = c.r.range(-1, 1); c.ridge([x, 96, x + l, 60, x + l * 1.8, 4], 4.6, c.r.range(.9, 1.4), .8, .4, 0) }
    // wrapped round: everything pulls towards the knot, one deep pleat falls from it
    else { c.ridge([5, 98, 7, 60, 6, 4], 4, 1.6, .35, .1, 0); c.ridge([-3, 97, -4, 62, -2, 4], 3.4, 1, .6, .2, 0); for (const [u, v] of [[-14, 84], [-22, 70], [-30, 50], [18, 82], [28, 66], [34, 44]]) c.ridge([2, 97, lerp(2, u, .5), lerp(97, v, .5) - 2, u, v], 3.4, .8, .55, .1, .6); for (const s of [1, -1]) for (const [a, d] of [[46, 40], [54, 52]]) c.ridge([s * a, 94, s * (a - 3), 60, s * d, 6], 4.4, .7, .8, .3, 0); for (const y of [20, 34]) c.ridge([-40, y, -14, y - 3, 8, y + 2], 4, .5, .6, .3, .3) } }, { slack: .6 })
  else { seatFolds(c, SEAT); if (o.leg !== 'none') c.on(F.leg, () => { legFolds(c, { loose: k, pile: o.pile ?? 1.05, knee: o.knee ?? .95 }); if (o.leg === 'short') { c.ridge([-12, 72, -9, 58, -11, 46], 4.4, .8, .8, .3, 0); c.ridge([20, 66, 23, 54, 21, 46], 4.4, .8, .8, .3, 0) } }, { slack: .4 }) }
}
/** Bare lower leg below the hem of shorts or rolled-up trousers. Call inside `over` of paintTrousers. */
export function paintShin(b: Brush, skin: string, hem: number, S: (t: number) => string, o: { hair?: number; sock?: [string, number] } = {}) {
  b.box(-27, 0, 27, hem, skin); b.dabs(14, -26, 4, 26, hem, [S(.15), S(-.15)], 10, 3, .2, 1.5); for (const s of [1, -1]) b.fade(s * 27, 0, s * 13, hem, S(-.55), .6, 0, true); b.fade(-27, hem, 27, hem - 7, S(-.75), .85, 0); b.haze([-1.5, hem - 6, -1, 24, -.4, 12], 3, S(.42), .8); b.haze([4.4, hem - 6, 5.4, 24, 4, 12], 3, S(-.45), .6); b.haze([-9, hem - 8, -10, 22, -7, 12], 3, S(-.4), .4); if (hem > 40) b.soft(0, 41, 5, 2.6, S(.35), .6)
  for (let i = 0; i < 26 * (o.hair ?? 0); i++) { const x = b.r.range(-20, 20), y = b.r.range(12, hem - 6); b.mark([x, y, x + .4, y - 1.6], .22, S(-.7), .35) } b.fade(-27, 3, 27, 9, S(-.3), .4, 0); if (o.sock) { const [c, y] = o.sock; b.box(-27, 0, 27, y, c); for (let x = -26; x < 27; x += 1.6) b.seam([x, 0, x, y], tone(c, -.4), .5, .4); b.fade(-27, y, 27, y - 3, tone(c, .4), .5, 0) }
}
export { bodyFolds, fan, legFolds, sleeveFolds, paintArm, paintSandal, paintSeat, paintShoe, paintTop, paintTrousers, seatFolds, swatches }

/* ---- prints of our own. x0, y0 .. x1, y1 = the area ---- */
type Area = [number, number, number, number]
/** Five-petal flowers with a leaf. */
export function flowers(b: Brush, [x0, y0, x1, y1]: Area, petal: string, heart: string, leaf: string, step = 9, k = 1.4) { let i = 0; for (let y = y0; y < y1; y += step * .85, i++) for (let x = x0 + (i % 2) * step * .5; x < x1; x += step) { const u = x + b.r.range(-1, 1), v = y + b.r.range(-1, 1), r = k * b.r.range(.85, 1.2); b.mark([u + r * 1.3, v - r, u + r * 2.5, v - r * 1.8], r * .8, leaf, .9, .4, .4); for (let n = 0; n < 5; n++) { const a = n * 1.257 + x; b.oval(u + Math.cos(a) * r, v + Math.sin(a) * r, r * .74, r * .52, petal, .95, a) } b.oval(u, v, r * .5, r * .5, heart) } }
/** Woven checks: wide pale bands, thin bright threads. */
export function checks(b: Brush, [x0, y0, x1, y1]: Area, c1: string, c2: string, step = 9, a = .5) { for (let x = x0; x < x1; x += step) { b.box(x, y0, x + step * .42, y1, c1, a); b.box(x + step * .68, y0, x + step * .76, y1, c2, a + .25) } for (let y = y0; y < y1; y += step) { b.box(x0, y, x1, y + step * .42, c1, a); b.box(x0, y + step * .68, x1, y + step * .76, c2, a + .25) } }
/** Apples, leaves and mist in rows: the cloth people here wear to weddings and meetings. */
export function batik(b: Brush, [x0, y0, x1, y1]: Area, c1: string, c2: string, step = 11) {
  let i = 0; for (let y = y0; y < y1 + step; y += step * .8, i++) for (let x = x0 + (i % 2) * step * .5; x < x1 + step; x += step) {
    b.mark([x - step * .5, y - step * .34, x - step * .2, y - step * .2, x, y - step * .36, x + step * .2, y - step * .2, x + step * .5, y - step * .34], .5, c2, .7, .1, .1); b.oval(x - 1, y, 1.7, 2, c1, .95); b.oval(x + 1, y, 1.7, 2, c1, .95); b.mark([x, y + 1.6, x + .5, y + 3.4], .5, c2, 1); b.mark([x + .5, y + 2.6, x + 2.8, y + 3.6], 1.2, c2, .95, .4, .4); for (const s of [-.9, .9]) b.oval(x + s, y - .2, .34, .5, c2, .9) } }
/** Fine uneven stripes of hand-woven cloth. */
export function lurik(b: Brush, [x0, y0, x1, y1]: Area, cols: string[]) { let i = 0; for (let x = x0; x < x1; x += [1.5, .8, 2.2, 1.1][i % 4] + .7, i++) b.box(x, y0, x + [.7, .35, 1, .4][i % 4], y1, cols[i % cols.length], .75) }
/** Dust and work: earth from below, old spots. */
export function grime(b: Brush, [x0, y0, x1, y1]: Area, c: string, n = 10, a = .5) { for (let i = 0; i < n; i++) { const r = b.r.range(1.4, 4.5); b.soft(b.r.range(x0, x1), b.r.range(y0, y1), r * 1.5, r, c, a * b.r.range(.5, 1.1), b.r.range(-1, 1)) } }
export { LIT, blend }

/* ---- a skirt leaves the place of the trousers free: two pieces for things to carry and one for the calves ---- */
const lg = F.leg.r
export const AX = new Frame([lg[0], lg[1], lg[2], lg[1] + 88], 0, 100, 0, 50), BX = new Frame([lg[0], lg[1] + 92, lg[2], lg[1] + 176], 0, 100, 0, 50), CALF = new Frame([lg[0], lg[1] + 180, lg[2], lg[3]], -27, 27, 4, 50)
/** Lower legs under a skirt. from = where they start, a little above the hem. */
export function calves(m: Mould, B: Body, from: number) { for (const s of [1, -1]) leg(m, s, [legAt(SHIN, from), ...SHIN.filter(r => r[0] < from - .03)].map((r): Row => [r[0], r[1] * B.leg, r[2] * B.leg, r[3] * B.leg, r[4] ?? 0, r[5] ?? 0]), { f: CALF }) }

/* ---- small sewn things ---- */
export function buttons(b: Brush, c: string, y0: number, y1: number, n: number, col: string, x = 0) { b.box(x - 1.7, y0 - 4, x + 1.7, y1 + 5, tone(c, .08), .5); b.seam([x - 1.9, y0 - 6, x - 1.9, y1 + 5], tone(c, -.5), .4, .7); b.seam([x + 1.9, y0 - 6, x + 1.9, y1 + 5], tone(c, -.35), .35, .5); for (let i = 0; i < n; i++) { const y = lerp(y0, y1, i / Math.max(1, n - 1)); b.oval(x, y - .2, .75, .75, tone(c, -.6), .7); b.oval(x, y, .62, .62, col) } }
export function pocket(b: Brush, c: string, x: number, y: number, w: number, h: number, flap = false) { b.box(x - w / 2, y - h, x + w / 2, y, tone(c, .07), .6); b.seam([x - w / 2, y, x - w / 2, y - h + 1, x - w / 2 + 1, y - h, x + w / 2 - 1, y - h, x + w / 2, y - h + 1, x + w / 2, y], tone(c, -.5), .4, .75); b.fade(x - w / 2, y - h - 1.6, x + w / 2, y - h, tone(c, -.6), 0, .4); if (flap) { b.box(x - w / 2 - .3, y - 2.4, x + w / 2 + .3, y + .6, tone(c, .12)); b.seam([x - w / 2, y - 2.5, x + w / 2, y - 2.5], tone(c, -.6), .45, .8) } else b.seam([x - w / 2, y, x + w / 2, y], tone(c, -.55), .5, .8) }
/** The shirt that shows between the edges of an open one. */
export function paintInner(b: Brush, c: string, cl: Cloth, o: { rib?: boolean; skin?: string; over?: () => void } = {}) {
  const T = (t: number) => tone(c, t); b.on(INNER, c, () => { b.wash(8, -22, 88, 22, 150, [T(.2), T(-.2)], 9, .35); if (o.rib) for (let x = -21; x < 22; x += 1.5) b.seam([x, 88, x, 150], T(-.3), .4, .4); for (const [x, y, u, v] of [[-13, 112, 2, 104], [12, 124, -3, 117], [-10, 98, 6, 95]]) { b.haze([x, y, (x + u) / 2, (y + v) / 2 - 1, u, v], 2.6, T(-.55), .5); b.haze([x, y + 2, (x + u) / 2, (y + v) / 2 + 1, u, v + 2], 2, T(.5), .4) } o.over?.()
    if (o.skin) { b.poly([-9.4, 152, -8.4, 142, -5, 136.4, 0, 134.6, 5, 136.4, 8.4, 142, 9.4, 152], o.skin); b.soft(0, 143, 6, 4, tone(o.skin, .3), .35); b.seam([-9, 150, -8.2, 142, -5, 136, 0, 134.2, 5, 136, 8.2, 142, 9, 150], T(-.4), .8, .8) } else b.fade(-22, 150, 22, 141, T(-.6), .7, 0); for (const s of [1, -1]) b.fade(s * 22, 88, s * 9, 150, T(-.75), .75, 0, true); b.fade(-22, 88, 22, 94, T(-.7), .6, 0) })
  void cl
}
/** Collar, stand or hood: light on the fold, dark towards the neck. */
export function paintCollar(b: Brush, c: string, o: { edge?: string; rib?: boolean; f?: Frame } = {}) { const T = (t: number) => tone(c, t), f = o.f ?? F.x1, X = f.x1, H = f.y1; b.on(f, c, () => { b.wash(6, 0, 0, X, H, [T(.24), T(-.26)], 18, .4); if (o.rib) for (let x = 0; x < X; x += 1.7) b.seam([x, 0, x, H], T(-.45), .6, .5); b.fade(0, 0, X, H * .4, T(.4), .5, 0); b.fade(0, H, X, H * .5, T(-.72), .85, 0); if (o.edge) b.box(0, 0, X, H * .13, o.edge); b.seam([0, H * .15, X, H * .15], T(-.55), .9, .6) }) }
/** A towel or a scarf: x 0..10 across, y 0..70 along. */
export function paintNeckCloth(b: Brush, c: string, o: { bands?: string; knit?: boolean; f?: Frame } = {}) { const T = (t: number) => tone(c, t), f = o.f ?? new Frame(F.x2.r, 0, 10, 0, 70); b.on(f, c, () => { b.wash(8, 0, 0, 10, 70, [T(.3), T(-.25)], 5, .4); if (o.knit) for (let x = 0; x < 10; x += .9) b.seam([x, 0, x, 70], T(-.5), .3, .5); else b.dabs(50, 0, 0, 10, 70, [T(.35), T(-.3)], 2, .5, .25); b.haze([5, 0, 5, 70], 1.6, T(.4), .4); if (o.bands) for (const y of [2.4, 4.6, 65, 67.2]) b.box(0, y, 10, y + 1.3, o.bands); b.fade(0, 26, 10, 34, T(-.5), 0, .5); b.fade(0, 44, 10, 36, T(-.5), 0, .5); for (const x of [0, 10]) b.fade(x, 0, 5, 70, T(-.4), .35, 0, true) }) }
/** Colours of all the small parts. Numbers 0..7 are the same for everybody; `more` goes on from 8. */
export const smalls = (b: Brush, o: { band?: string; tie?: string; claw?: string; strap?: string; ring?: string; cloth?: string }, more: string[] = []) => swatches(b, ['#808080', '#120d0c', o.cloth ?? '#c9c4b8', o.band ?? '#c9c4b8', o.tie ?? '#8f979c', o.claw ?? '#e9e4d2', o.strap ?? '#3a3532', '#1a1412', ...more])
