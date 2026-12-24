import * as THREE from 'three'
import { V3, clamp, lerp, smooth, v3 } from '../util'
import { Frame, J, Mould, W4, XY, pair } from './mould'
import { Brush, tone } from './brush'
import { F, Row, brick, gap, octo, skirtW, swatch, trunk, trunkW } from './body'
import { Body, girth } from './mix'
import { EXT } from './dress'
import { bar, gem, grip, held, onBack, onFront, pot, strap } from './gear'

/* ------------------------------------------------------------------ *
 *  PARTS FOR VISITORS, POWER AND UNIFORMS: coats, belts, boards,      *
 *  badges, and the tools of each job.                                 *
 * ------------------------------------------------------------------ */
export const rowAt = (B: Body, y: number, e: number): Row => { const [x, f, b, z] = girth(B, y); return [y, x + e, f + e, b + e, z] }
/** One flat colour of the last corner of the sheet, as a frame: for rings that need no drawing. */
export const chip = (i: number) => { const [a, b, c, d] = F.sw.r, w = (c - a) / 8, h = (d - b) / 3, x = a + (i % 8) * w, y = d - ((i >> 3) + 1) * h; return new Frame([x + 4, y + 4, x + w - 4, y + h - 4], -58, 58, 0, 200) }
/** Belt round the waist: colour i of the small parts, buckle k. `bits` = things on it: where round the body (0 front, 1 back), size, colour. */
export function belt(m: Mould, B: Body, i: number, o: { y?: number; h?: number; e?: number; k?: number; bits?: [side: number, at: number, w: number, h: number, d: number, col: number][] } = {}) {
  const y = o.y ?? .985, h = o.h ?? .02, e = o.e ?? .02; trunk(m, [rowAt(B, y - h, e), rowAt(B, y + h, e)], { f: chip(i), up: [40, 160], round: .5 }); if (o.k !== undefined) { const p = onFront(B, y, 0, e + .006); brick(m, p, v3(.026, h * 1.1, .007), [J.Hips, 1], { uv: swatch(o.k) }) }
  for (const [s, at, w, q, d, col] of o.bits ?? []) { const [, X, f, b, z] = rowAt(B, y, e), a = at * Math.PI, n = v3(s * Math.sin(a), 0, Math.cos(a)), p = v3(n.x * X, y - q * .45, z + (n.z > 0 ? n.z * f : n.z * b)); brick(m, p.addScaledVector(n, d * .6), v3(w, q, d), at > .7 ? [J.Hips, 1] : [J.Hips, .8, s > 0 ? J.HpL : J.HpR, .2], { rot: new THREE.Euler(0, Math.atan2(n.x, n.z), 0), uv: swatch(col), taper: .12 }) }
}
/** Below the waist a long coat hangs on the six panels of a skirt (`extra` starts with SKIRT, `hang` calls hangSkirt). `open` = half the gap in front. */
export const TAIL = new Frame(EXT.r, -58, 58, 50, 92)
export function tails(m: Mould, B: Body, o: { from?: number; to: number; ease: number; flare?: number; open?: [number, number][]; f?: Frame; n?: number }) {
  const from = o.from ?? .9, n = o.n ?? 3, hip = rowAt(B, .87, o.ease), rows = Array.from({ length: n + 1 }, (_, i): Row => { const y = lerp(o.to, from, i / n); if (y > .87) return rowAt(B, y, o.ease); const k = (o.flare ?? .03) * smooth(.9, o.to, y); return [y, hip[1] + k, hip[2] + k, hip[3] + k, 0] })
  trunk(m, rows, { f: o.f ?? TAIL, from: 0, to: o.open ? 6 : 7, w: skirtW, up: rows.map(r => r[0] * 100), round: .6, crease: 40, ao: i => (i ? 1 : .86), mod(p, i, j, s) { if (o.open && j === 6) p.x = s * gap(o.open, p.y); if (o.open && j === 5) p.x = s * Math.max(Math.abs(p.x), gap(o.open, p.y) + .03) } })
}
/** A jacket nobody needs, tied round the waist: the back of it, a knot and two sleeves. Needs SKIRT bones too. */
export function tiedJacket(m: Mould, B: Body, to: number, f: Frame, knot: number) {
  const E = .054, hip = rowAt(B, .87, E), R = [to, lerp(to, .9, .5), .93, .985].map((y, i): Row => (y < .87 ? [y, hip[1] + .012 - i * .004, hip[2], hip[3] + .02 - i * .006, 0] : rowAt(B, y, E))); trunk(m, R, { f, from: 0, to: 4, w: p => (p.y < .97 ? skirtW(p) : trunkW(p)), up: R.map(r => r[0] * 100), round: .6, crease: 46, ao: i => (i ? 1 : .8) })
  const a = rowAt(B, .96, E), c = rowAt(B, .995, E - .004); trunk(m, [a, c], { f: chip(knot), from: 4, to: 7, up: [40, 160] }); const p = onFront(B, .975, 0, E + .008); brick(m, p, v3(.036, .026, .018), [J.Hips, 1], { uv: swatch(knot), rot: new THREE.Euler(0, 0, .2) })
  for (const s of [1, -1]) m.loft([[.02, .97, .022], [.05, .86, .032], [.062, .73, .026]].map(([x, y, w], i) => [-1, 1].map(k => v3(s * x + k * w, y, p.z + .012 - i * .002))), { uv: swatch(knot), w: q => skirtW(v3(q.x, q.y, .2)), open: true, round: .4 })
}
/** Stiff boards on the shoulders. */
export function boards(m: Mould, B: Body, i: number, e = .014) { for (const s of [1, -1]) brick(m, v3(s * B.ax * .62, 1.4495 + e, -.014), v3(.046, .0065, .026), [J.Chest, .85, s > 0 ? J.ShL : J.ShR, .15], { rot: new THREE.Euler(0, 0, -s * .5), uv: swatch(i) }) }
/** Card on a ribbon round the neck. The front of the card is drawn on `f`. */
export function lanyard(m: Mould, B: Body, cord: number, f: Frame, y = 1.17, e = .024, big = 1) {
  const w = (p: V3): W4 => pair(J.Spine, J.Chest, smooth(1.12, 1.29, p.y)); for (const s of [1, -1]) m.loft([v3(s * .066, 1.462, .02), onFront(B, 1.37, s * .05, e), onFront(B, y + .04, s * .008, e)].map(p => [-.0065, .0065].map(d => v3(p.x + d, p.y, p.z))), { uv: swatch(cord), w, open: true, round: .3 }); const c = onFront(B, y, 0, e + .008); brick(m, c, v3(.031 * big, .041 * big, .005), w(c), { uv: (i, x, v) => (i === 0 ? f.at(lerp(f.x0, f.x1, x), lerp(f.y0, f.y1, v)) : f.at(f.x0, f.y0)), taper: 0 })
}
/** Radio on the chest with a short aerial. s = which side. */
export function radio(m: Mould, B: Body, s: number, col: number, y = 1.33, e = .028) { const p = onFront(B, y, s * B.ax * .6, e); brick(m, p, v3(.02, .036, .015), [J.Chest, 1], { uv: swatch(col), rot: new THREE.Euler(-.12, s * .3, 0) }); bar(m, [J.Chest, 1], p.clone().add(v3(s * .012, .03, 0)), p.clone().add(v3(s * .014, .11, -.004)), .005, swatch(col)(), 3) }
/** Flat bag closed with two strings: what every group gets for free. */
export function stringBag(m: Mould, B: Body, i: number, f: Frame, cord: number) {
  const w = held(i), R = [[1.0, .1, .02], [1.05, .15, .06], [1.2, .155, .065], [1.33, .12, .04], [1.365, .05, .014]].map(([y, r, d]) => { const p = onBack(B, y, 0, .03); return [v3(-r, y, p.z + .012), v3(-r * .6, y, p.z - d), v3(r * .6, y, p.z - d), v3(r, y, p.z + .012)] }); m.loft(R, { uv: (a, b) => f.at(lerp(f.x1, f.x0, b / 3), lerp(f.y0, f.y1, a / 4)), w: () => w, open: true, crease: 50, round: .7 }); for (const s of [1, -1]) strap(m, B, s, w, swatch(cord), .007)
}
/** Small flag on a stick, held up. `upright` keeps it so. */
export function pennant(m: Mould, B: Body, i: number, s: number, f: Frame, wood: number) { const g = grip(B, s), w = held(i); bar(m, w, v3(g.x, g.y - .1, g.z), v3(g.x, g.y + .78, g.z), .008, swatch(wood)(), 4); m.loft([[.0, 0], [.17, .016], [.36, -.008]].map(([z, x], k) => [v3(g.x + x, g.y + .77 - k * .02, g.z - z), v3(g.x + x, g.y + .52 - k * .015, g.z - z)]), { uv: (a, b) => f.at(lerp(f.x0, f.x1, a / 2), b ? f.y0 : f.y1), w: () => w, open: true, round: .4 }) }
/** A balloon in the shape of the town: an apple. */
export function balloon(m: Mould, B: Body, i: number, s: number, f: Frame, cord: number, leaf: number) {
  const g = grip(B, s), w = held(i), c = v3(g.x, g.y + .66, g.z); bar(m, w, v3(g.x, g.y - .06, g.z), v3(g.x, g.y + .67, g.z), .0032, swatch(cord)(), 3); pot(m, w, c, [[0, .02], [.045, .098], [.15, .15], [.255, .132], [.3, .07], [.282, .02]], f, [0, 1], { n: 8, round: .85, crease: 70, lid: true, sq: .72 }); bar(m, w, c.clone().add(v3(0, .28, 0)), c.clone().add(v3(.012, .345, 0)), .007, swatch(cord)(), 3); m.part(30, .3)
  const u = swatch(leaf)(), P = [[.012, .33, 0], [.05, .355, .02], [.105, .34, 0], [.05, .32, -.02]].map(([x, y, z]) => m.v(c.clone().add(v3(x, y, z)), w)); m.face(P, [u, u, u, u], c)
}
/** Pole for walking up hills. */
export function hikePole(m: Mould, B: Body, i: number, len: number, metal: number, handle: number) { const g = grip(B, -1), w = held(i); bar(m, w, v3(g.x, g.y - len, g.z), v3(g.x, g.y - .05, g.z), .006, swatch(metal)(), 4, .009); bar(m, w, v3(g.x, g.y - .06, g.z), v3(g.x, g.y + .07, g.z), .014, swatch(handle)(), 5, .017); bar(m, w, v3(g.x, g.y - len + .07, g.z), v3(g.x, g.y - len + .078, g.z), .034, swatch(handle)(), 6) }
/** Rolled mat across the top of a backpack. */
export function matRoll(m: Mould, i: number, c: V3, half: number, r: number, f: Frame) { const w = held(i), ring = (x: number) => Array.from({ length: 8 }, (_, j) => { const a = (j / 8) * Math.PI * 2; return v3(c.x + x, c.y + Math.cos(a) * r, c.z + Math.sin(a) * r) }); m.loft([ring(-half), ring(half)], { uv: (a, b) => f.at(lerp(f.x0, f.x1, a), lerp(f.y0, f.y1, b / 8)), w: () => w, a: f.at(f.x0, f.y0), b: f.at(f.x1, f.y0), round: .7, crease: 60 }) }
/** A round soft animal, won at the night market. */
export function plush(m: Mould, i: number, c: V3, f: Frame, ear: number, horn: number) {
  const w = held(i); pot(m, w, c, [[-.13, .07, .06], [-.09, .125, .105], [.02, .14, .12], [.11, .1, .09], [.145, .03, .03]], f, [0, 1], { n: 8, round: .85, crease: 70, lid: true, sq: .74 }); for (const s of [1, -1]) { gem(m, w, c.clone().add(v3(s * .13, .075, 0)), .038, swatch(ear)(), .6); gem(m, w, c.clone().add(v3(s * .055, .145, 0)), .02, swatch(horn)(), 1.5) }
}
/** Small stiff handbag that belongs to somebody else. */
export function handbag(m: Mould, B: Body, i: number, s: number, f: Frame, metal: number) { const g = grip(B, s), w = held(i), c = v3(g.x, g.y - .2, g.z); brick(m, c, v3(.032, .062, .092), w, { taper: 0, uv: (k, x, y) => f.at(k < 2 ? lerp(0, 20, x) : lerp(20, 100, k === 3 ? 1 - x : x), lerp(f.y0, f.y1, y)) }); for (const d of [1, -1]) m.loft([v3(g.x, c.y + .06, g.z + d * .07), v3(g.x, g.y - .06, g.z + d * .045), v3(g.x, g.y - .006, g.z)].map(p => [v3(p.x - .005, p.y, p.z), v3(p.x + .005, p.y, p.z)]), { uv: swatch(metal), w: () => w, open: true }) }
/** Thin case, folder or purse clamped under the left arm. */
export function underArm(m: Mould, B: Body, i: number, h: V3, f: Frame, o: { y?: number; z?: number; x?: number } = {}) { brick(m, v3(o.x ?? B.ax + .012, o.y ?? 1.06, o.z ?? .12), h, held(i), { taper: 0, rot: new THREE.Euler(-.12, .1, 0), uv: (k, x, y) => (k === 3 || k === 2 ? f.at(lerp(f.x0, f.x1, k === 3 ? 1 - x : x), lerp(f.y0, f.y1, y)) : f.at(f.x0 + .5, lerp(f.y0, f.y1, y))) }) }
/** Loud-hailer: it points where the fingers point. */
export function megaphone(m: Mould, B: Body, i: number, f: Frame, dark: number) {
  const g = grip(B, -1), w = held(i), ring = (t: number, r: number) => octo(7, 0, 0, 0, r, r, r, .74).map(p => v3(g.x + p.x, g.y - t, g.z + .085 + p.z)); m.loft([ring(-.12, .036), ring(.06, .046), ring(.19, .1), ring(.205, .104), ring(.1, .04)], { uv: (a, b) => f.at(lerp(f.x0, f.x1, b / 7), lerp(f.y0, f.y1, [0, .5, .9, 1, .2][a])), w: () => w, a: f.at(f.x0, f.y0), b: swatch(dark)(), round: .6, crease: 40, ao: a => (a === 4 ? .4 : 1) }); bar(m, w, v3(g.x, g.y + .008, g.z - .03), v3(g.x, g.y - .008, g.z + .05), .014, swatch(dark)(), 4)
}
/** Round mirror on a long stick, for looking under cars. */
export function carMirror(m: Mould, B: Body, i: number, len: number, dark: number, glass: number) { const g = grip(B, -1), w = held(i), y = g.y - len; bar(m, w, v3(g.x, y + .02, g.z), v3(g.x, g.y + .1, g.z), .0095, swatch(dark)(), 4); const R = (r: number, d: number) => octo(8, g.x, y + d, g.z + .06, r, r, r, .72); m.loft([R(.125, -.012), R(.132, .006), R(.116, .01)], { uv: swatch(dark), w: () => w, b: swatch(glass)(), round: .3, crease: 40 }) }
/** Light ladder lying on the right shoulder; the arm goes up to steady it. */
export function ladder(m: Mould, i: number, x: number, y: number, rail: number, rung: number, half = .8, back = 0) { const w = held(i), at = (z: number, h: number) => v3(x - h * .34, y + h * .94 + z * .1, z - back); for (const h of [0, .27]) bar(m, w, at(-half, h), at(half, h), .0165, swatch(rail)(), 4); for (let k = 0; k < 5; k++) { const z = lerp(-half + .14, half - .14, k / 4); bar(m, w, at(z, 0), at(z, .27), .0115, swatch(rung)(), 3) } }
/** Level tray on one hand with a bowl, a bottle and a cup. */
export function tray(m: Mould, B: Body, i: number, s: number, f: Frame, white: number, amber: number, cap: number) {
  const g = grip(B, s), w = held(i), c = v3(g.x - s * .05, g.y + .05, g.z + .09), R = (y: number, k: number) => octo(8, c.x, c.y + y, c.z, .17 * k, .12 * k, .12 * k, .9); m.loft([R(-.008, .92), R(.012, 1), R(.0, .93)], { uv: (a, b) => (a === 1 ? f.at(50, 6) : f.at(50 + Math.sin(b / 8 * 6.283) * 44, 9 + Math.cos(b / 8 * 6.283) * 8)), w: () => w, a: f.at(4, 2), b: f.at(50, 9), round: .3, crease: 40 })
  bar(m, w, c.clone().add(v3(s * .07, .0, -.03)), c.clone().add(v3(s * .07, .1, -.03)), .024, swatch(amber)(), 6); bar(m, w, c.clone().add(v3(s * .07, .1, -.03)), c.clone().add(v3(s * .07, .125, -.03)), .015, swatch(cap)(), 5); bar(m, w, c.clone().add(v3(-s * .06, 0, .03)), c.clone().add(v3(-s * .06, .05, .03)), .034, swatch(white)(), 6, .046)
}
/** Bamboo drum with a slit, hanging from the left hand, and the stick for the right one. */
export function slitDrum(m: Mould, B: Body, i: number, f: Frame, cord: number) { const g = grip(B, 1), w = held(i), c = v3(g.x, g.y - .1, g.z + .03); pot(m, w, c, [[-.2, .044], [-.19, .05], [.0, .047], [.19, .05], [.2, .044]], f, [0, 1], { n: 7, round: .6, crease: 40, lid: true }); bar(m, w, c.clone().add(v3(0, .19, 0)), c.clone().add(v3(0, .26, -.02)), .006, swatch(cord)(), 3) }
export function drumStick(m: Mould, B: Body, i: number, wood: number) { const g = grip(B, -1); bar(m, held(i), v3(g.x, g.y, g.z - .05), v3(g.x, g.y, g.z + .22), .01, swatch(wood)(), 5, .015) }
/** Rolled posters under the arm. */
export function rolls(m: Mould, B: Body, i: number, f: Frame) { const w = held(i); for (const [x, y, z, l, k] of [[.0, 0, 0, .3, 0], [.028, .055, .03, .27, 1], [.05, -.012, -.03, .28, 2]]) { const c = v3(B.ax + .0 + x, 1.05 + y, .12 + z), R = (d: number) => Array.from({ length: 6 }, (_, j) => { const a = (j / 6) * Math.PI * 2; return v3(c.x + Math.cos(a) * .031, c.y + Math.sin(a) * .031, c.z + d) }); m.loft([R(-l), R(l)], { uv: (a, b) => f.at(k * 33 + a * 30 + 1, b * 3), w: () => w, a: f.at(k * 33 + 1, 1), b: f.at(k * 33 + 31, 1), round: .6, crease: 60 }) } }
/** Soft case on the left hip with a strap across the body. */
export function hipCase(m: Mould, B: Body, i: number, s: number, h: V3, f: Frame) { const X = girth(B, .92)[0], c = v3(s * (X + h.x + .012), .9, -.03); brick(m, c, h, held(i), { taper: 0, uv: (k, x, y) => (k === 2 || k === 3 ? f.at(lerp(30, 100, k === 2 ? 1 - x : x), lerp(f.y0, f.y1, y)) : f.at(lerp(0, 28, x), lerp(f.y0, f.y1, y))) }) }

/** Strap of that case: up the front, over the shoulder on the same side, down the back. The name on the back stays free. */
export function caseStrap(m: Mould, B: Body, s: number, col: number, e = .034) {
  const X = girth(B, .98)[0], x = B.ax * .6, P = [v3(X + .07, 1.0, .09), onFront(B, 1.14, X * .8, e), onFront(B, 1.3, x * 1.05, e), v3(x, 1.462 + e * .2, .03), v3(x, 1.474 + e * .2, -.05), onBack(B, 1.3, x * 1.05, e), onBack(B, 1.14, X * .8, e), v3(X + .07, 1.0, -.15)]
  m.loft(P.map(p => [v3(s * (p.x - .016), p.y, p.z), v3(s * (p.x + .016), p.y - .004, p.z)]), { uv: swatch(col), w: p => (p.y < 1.05 ? [J.Hips, .7, J.Spine, .3] : pair(J.Spine, J.Chest, smooth(1.12, 1.29, p.y))), open: true, round: .4 })
}

/* ---- paint ---- */
/** Pale band that throws back every light, with its two seams. */
export const shine = (b: Brush, x0: number, y: number, x1: number, h: number, c = '#f3f2e6', edge = '#c9ccc0') => { b.box(x0, y, x1, y + h, c); b.box(x0, y + h * .42, x1, y + h * .58, edge, .55); b.seam([x0, y, x1, y], '#4a4a46', .35, .55); b.seam([x0, y + h, x1, y + h], '#4a4a46', .35, .4) }
/** Name written across the back, where the sheet has its seam. */
/** Print on the back. Long lines get smaller, so nothing disappears round the ribs. */
export const backText = (b: Brush, s: string, y: number, h: number, c: string, max = 41) => { b.c.font = `900 ${h}px "Trebuchet MS",Verdana,sans-serif`; const k = Math.min(1, max / Math.max(1, b.c.measureText(s).width)); for (const x of [-58, 58]) b.text(s, x, y, h * k, c) }
/** Jacket front: two edges, lapels, one or two buttons. */
export function lapels(b: Brush, c: string, o: { low?: number; wide?: number; edge?: string } = {}) {
  const T = (t: number) => tone(c, t), lo = o.low ?? 108, w = o.wide ?? 11; for (const s of [1, -1]) { b.poly([s * 5, lo, s * 7, 122, s * 6, 146, s * (w + 7), 150, s * (w + 8), 138, s * (w + 3), 136, s * (w + 5.4), 132, s * 8.6, lo + 1], o.edge ?? T(.1)); b.seam([s * 7, lo, s * (w + 5), 132, s * (w + 3), 136, s * (w + 8), 138, s * (w + 7), 150], T(-.62), .6, .85); b.fade(s * 5, lo, s * 9, 150, T(-.4), .4, 0, true) }
}
/** Name badge or medal bar on the chest. */
export const badge = (b: Brush, x: number, y: number, w: number, c: string, ink: string) => { b.box(x - w / 2, y - 1.8, x + w / 2, y + 1.8, c); for (let i = 0; i < 3; i++) b.box(x - w / 2 + 1.4 + i * (w - 2) / 3, y - .6, x - w / 2 + (w - 2) / 3 + i * (w - 2) / 3, y + .6, ink, .85) }
/** Diagonal line on the body from one shoulder to the other hip, as painted on the shirt under a strap: keeps the sheet dark beneath it. */
export const under = (b: Brush, c: string, s = 1) => b.haze([-s * 22, 150, 0, 126, s * 28, 102], 5, tone(c, -.6), .5)

