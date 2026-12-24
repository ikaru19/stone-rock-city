import * as THREE from 'three'
import { V3, clamp, lerp, smooth, v3 } from '../util'
import { D, Frame, J, Mould, W4, XY, pair } from './mould'
import { Brush } from './brush'

/* ------------------------------------------------------------------ *
 *  3. PARTS EVERYBODY HAS                                             *
 * ------------------------------------------------------------------ */
/** One sheet plan for all six, so painters and shapes always agree. */
export const F = {
  face: new Frame([2, 2, 254, 212], -14.6, 14.6, -2.6, 21.8), hair: new Frame([260, 2, 372, 98], 0, 12, 0, 5), neck: new Frame([378, 2, 438, 50], -10, 10, 0, 12), ear: new Frame([444, 2, 474, 50], -3.4, 1.4, 7.6, 14.4),
  back: new Frame([260, 104, 304, 184], -5.6, 6.6, -21, 1), palm: new Frame([310, 104, 354, 184], -5.6, 6.6, -21, 1), shoe: new Frame([360, 104, 470, 150], -10, 22, 0, 13), x1: new Frame([360, 156, 470, 212], 0, 100, 0, 50), x2: new Frame([480, 2, 510, 212], 0, 10, 0, 70),
  torso: new Frame([2, 218, 278, 404], -58, 58, 76, 154), arm: new Frame([284, 218, 366, 404], -17, 17, 84, 148), leg: new Frame([372, 218, 510, 452], -27, 27, 2, 94),
  low: new Frame([2, 410, 278, 510], 0, 100, 0, 36), sq: new Frame([284, 410, 366, 510], 0, 30, 0, 36), sw: new Frame([372, 458, 510, 510], 0, 80, 0, 30),
}
/** Flat colours for small things (buckles, rings, laces): 8 x 3 patches in the last corner. */
export const swatch = (i: number) => (): XY => F.sw.at((i % 8) * 10 + 5, (i >> 3) * 10 + 5)
export const swatches = (b: Brush, cols: string[]) => b.on(F.sw, cols[0], () => cols.forEach((c, i) => b.box((i % 8) * 10, (i >> 3) * 10, (i % 8) * 10 + 10, (i >> 3) * 10 + 10, c)))

/* ---- head: every corner has a name, so shapes can be bent and the painter knows where the eyes are ---- */
export type HeadShape = { wide?: number; long?: number; jaw?: number; chinW?: number; chinZ?: number; chinY?: number; cheek?: number; bone?: number; brow?: number; noseW?: number; noseZ?: number; noseY?: number; eye?: number; tilt?: number; mouth?: number; lips?: number; hollow?: number; smile?: number; z?: number; /** width of the skull above the ears */ skull?: number; /** size of the whole face around the eyes */ eyes?: number; /** double chin */ chin2?: number }
export type P3 = [number, number, number]
export const HEAD: Record<string, P3> = {
  c00: [0, 3.4, -1], c0: [0, .9, 3.8], c1: [0, 0, 8.2], c2: [0, 1.6, 9.8], c3: [0, 3.2, 9.35], c4: [0, 4.3, 10.2], c5: [0, 5.1, 9.8], c6: [0, 6, 10.5], c7: [0, 7.2, 10.2], c8: [0, 7.7, 12.3], c9: [0, 8.8, 13], c10: [0, 11.2, 11.8], c11: [0, 13, 10.4], c12: [0, 14.9, 11], c13: [0, 17.7, 10.7], c14: [0, 20.8, 9.1],
  a1: [2.4, .2, 7.7], a2: [2.2, 1.7, 9.05], a3: [5.1, 1.5, 4.7], a4: [7.1, 3.9, .8], a5: [7.7, 8, -.4], m1: [4.6, 3.8, 8], m2: [2.8, 5.1, 9], m3: [1.5, 4.2, 9.8], m4: [1.1, 6.15, 10.3], m5: [1.9, 3.1, 9.05], n1: [3.1, 7.2, 9.2], n2: [1.6, 7.4, 10.2], n3: [2, 8.3, 10.3], n4: [1, 8.5, 12.3], n5: [1.6, 10.2, 10], n6: [.75, 11.2, 11.3], n7: [.95, 13, 10],
  e0: [3.35, 12.4, 9.8], e1: [1.5, 12.2, 9.1], e2: [2.6, 13.35, 9.6], e3: [4.15, 13.4, 9.2], e4: [5.4, 12.55, 8.1], e5: [4.2, 11.5, 9], e6: [2.6, 11.4, 9.4], b1: [1.35, 14.9, 10.7], b2: [3.6, 15.35, 10.3], b3: [6.1, 14.45, 8.4],
  k1: [3.3, 9.9, 9.7], k2: [5.7, 10.3, 8.5], k3: [7.4, 11, 5.5], k4: [5.6, 6.9, 7.5], k5: [7.2, 7.3, 3.8], t1: [6.9, 14, 6.1], t2: [8, 12.5, 1], t3: [7.1, 17.6, 4.7], f1: [4.1, 17.7, 9.6], h1: [3.8, 20.6, 8], h2: [6.5, 19.7, 4.7], h3: [8, 15.6, 1.4],
}
export const POLY = 'c0 c1 a1 a3|c0 a3 c00|a3 a4 c00|c1 c2 a2 a1|a1 a2 m1 a3|a3 m1 k4|a3 k4 k5|a3 k5 a4|k5 a5 a4|k5 k3 t2 a5|c2 c3 m5 a2|a2 m5 m1|c3 c4 m3 m5|m5 m3 m2 m1|c4 c5 m2 m3|c5 c6 m4 m2|c6 c7 n2 m4|m4 n2 n1 m2|m2 n1 k4 m1|c7 c8 n2|c8 n4 n2|n4 n3 n2|c8 c9 n4|c9 c10 n6 n4|n4 n6 n5 n3|n3 n5 k1 n1|n2 n3 n1|c10 c11 n7 n6|n6 n7 e1 n5|n5 e1 e6 k1|k1 e6 e5 k2|k2 e5 e4|k2 e4 k3|n1 k1 k2 k4|k4 k2 k3 k5|e0 e1 e2|e0 e2 e3|e0 e3 e4|e0 e4 e5|e0 e5 e6|e0 e6 e1|c11 c12 b1 n7|n7 b1 e2 e1|b1 b2 e3 e2|b2 b3 e4 e3|b3 t1 k3 e4|k3 t1 h3 t2|c12 c13 f1 b1|b1 f1 b2|b2 f1 b3|b3 f1 t3 t1|c13 c14 h1 f1|f1 h1 h2 t3|t3 h2 h3|t1 t3 h3'.split('|').map(s => s.split(' '))
export const CHIN_Y = 1.488, EAR_Z = .02
/** Flat map of the head: straight from the front, then unrolled along the cheek. */
export const flat = ([x, y, z]: P3): XY => { const a = Math.abs(x); return [Math.sign(x) * (a + Math.max(0, 8.8 - z) * .68 * smooth(1.5, 5, a)), y - Math.max(0, 7.8 - z) * .75 * smooth(3.6, .4, y)] }
export type Marks = Record<string, P3>
export function shapeHead(o: HeadShape): Marks {
  const L: Marks = {}, { wide = 1, long = 1, jaw = 1, chinW = 1, chinZ = 0, chinY = 0, cheek = 0, bone = 0, brow = 0, noseW = 1, noseZ = 0, noseY = 0, eye = 1, tilt = 0, mouth = 1, lips = 1, hollow = 0, smile = 0, z = 0, skull = 1, eyes = 1, chin2 = 0 } = o
  for (const [k, [x0, y0, z0]] of Object.entries(HEAD)) {
    let x = x0, y = y0, q = z0
    if (/^(t1|t2|t3|h2|h3)$/.test(k)) x *= skull; if (/^(e|b)[0-6]$/.test(k)) { x = 1.5 + (x - 1.5) * eyes; y = 12.4 + (y - 12.4) * eyes } if (k === 'c0' || k === 'c00') { y -= chin2 * (k === 'c0' ? 1.4 : .6); q += k === 'c0' ? chin2 : 0 }
    if (/^(a3|a4|a5|k5)$/.test(k)) x *= k === 'a5' ? lerp(1, jaw, .4) : k === 'k5' ? lerp(1, jaw, .6) : jaw; if (/^(a1|a2)$/.test(k)) x *= chinW; if (/^(c1|c2|a1|a2)$/.test(k)) { q += chinZ; y += chinY }
    if (/^(m1|k4)$/.test(k)) { const e = k === 'm1' ? .45 : 1; x += (cheek * .8 - hollow * .7) * e; q += (cheek * .5 - hollow * .5) * e } if (k === 'k5') x += cheek * .6 - hollow * .5; if (/^(k2|k3)$/.test(k)) { x += bone * .5; q += bone * .45 } if (k === 'k1') q += bone * .2 + cheek * .3
    if (/^(b1|b2|b3|c12)$/.test(k)) q += brow * (k === 'b3' ? .7 : 1); if (/^(n2|n3|n4)$/.test(k)) x *= noseW; if (/^(n5|n6)$/.test(k)) x *= lerp(1, noseW, .5); if (/^(c8|c9|n4)$/.test(k)) { q += noseZ; y += noseY } if (/^(c10|n6)$/.test(k)) q += noseZ * .45
    if (/^e[2-6]$/.test(k) && k !== 'e4') y = 12.4 + (y - 12.4) * eye; if (k === 'e4') y += tilt; if (k === 'b3') y += tilt * .8; if (/^(m2|m3)$/.test(k)) x *= mouth; if (/^(c4|c6|m3|m4)$/.test(k)) q += (lips - 1) * .6
    if (smile) { if (k === 'm2') { y += smile * .5; x += smile * .25; q -= smile * .1 } if (k === 'k1') { y += smile * .25; q += smile * .25 } if (k === 'n1') { x += smile * .25; q += smile * .15 } if (/^e[56]$/.test(k)) y += smile * .1 }
    L[k] = [x * wide, y * long, q + z]
  }
  return L
}
export const HEADW: W4 = [J.Head, 1], hp3 = ([x, y, z]: P3, s = 1) => v3(s * x * .01, CHIN_Y + y * .01, EAR_Z + z * .01)
/** Same drawing, other bones: k = 1 shorter and fuller, k = -1 longer and leaner. */
export const vary = (L: Marks, k: number): Marks => Object.fromEntries(Object.entries(L).map(([n, [x, y, z]]) => [n, [x * (/^(a3|a4|a5|k5|m1|k4)$/.test(n) ? 1 + .065 * k : /^(k2|k3)$/.test(n) ? 1 + .02 * k : 1), y > 14 ? y : 14 + (y - 14) * (1 - .045 * k), z + (/^(c8|c9|n4)$/.test(n) ? -.3 * k : /^(c1|c2|a1|a2)$/.test(n) ? -.2 * k : 0)] as P3]))
export function head(m: Mould, L: Marks, ear = 1, fat = 0) {
  const B = fat ? vary(L, fat) : L; m.part(56, .82); const mid = v3(0, CHIN_Y + .125, EAR_Z + .012), id = new Map<string, number>(), dark: Record<string, number> = { c0: .84, c00: .78, a3: .97, c7: .86, n2: .9, e1: .82, e2: .9, e3: .92, n7: .92, m5: .95, c3: .93 }
  const at = (k: string, s: number) => { const c = k[0] === 'c', q = c ? k : k + s; let i = id.get(q); if (i === undefined) id.set(q, (i = m.v(hp3(B[k], c ? 1 : s), k === 'c00' || k === 'c0' ? pair(J.Neck, J.Head, .7) : k === 'e0' || k === 'e2' || k === 'e3' ? [m.lidBone, 1] : HEADW, (dark[k] ?? 1) * 1.06))); return i }
  for (const s of [1, -1]) for (const p of POLY) m.face(p.map(k => at(k, s)), p.map(k => { const [x, y, z] = L[k]; return F.face.at(...flat([s * x, y, z])) }), mid)
  // a blink pulls the upper edge of the eye, with its lash line, down over the painted eye: one small bone squeezes it flat
  m.lid.copy(hp3([0, (B.e5[1] + B.e6[1]) / 2 + .3, (B.e5[2] + B.e6[2]) / 2 - .05]))
  if (!ear) return; const w = L.t2[0] - 8
  for (const s of [1, -1]) {
    m.part(30, .4); const f0: P3 = [7.9 + w, 12.9, .7], f1: P3 = [7.7 + w, 8.5, .3], r0: P3 = [9.2 + w, 13.9, -1.5], r1: P3 = [9.5 + w, 11.4, -2.4], r2: P3 = [8.4 + w, 8.3, -.7], b0: P3 = [7.8 + w, 12.8, -2], b1: P3 = [7.6 + w, 9, -1.4], V = (p: P3, a = 1) => m.v(hp3(p, s), HEADW, a), U = (p: P3) => F.ear.at(p[2], p[1]), i = [V(f0), V(r0), V(r1), V(r2), V(f1)], j = [V(b0, .8), V(b1, .8)]
    m.face(i, [f0, r0, r1, r2, f1].map(U), v3(s * .03, CHIN_Y + .11, EAR_Z - .06)); m.face([i[1], j[0], j[1], i[3], i[2]], [r0, b0, b1, r2, r1].map(U), v3(0, CHIN_Y + .11, EAR_Z + .08))
  }
}
/** Hair, hoods and hats: rows of seven points from the back centre round to the forehead, mirrored. */
export const crown = (rows: P3[][], open = false) => rows.map(r => (open ? [...r.slice(1).reverse().map(p => hp3(p, -1)), ...r.map(p => hp3(p, 1))] : [...r.map(p => hp3(p, 1)), ...r.slice(1, -1).reverse().map(p => hp3(p, -1))]))
export function cap(m: Mould, rows: P3[][], o: { f?: Frame; pole?: boolean; ao?: (i: number) => number; w?: (p: V3) => W4; crease?: number; round?: number; open?: boolean; /** uneven hair: j counts from the back round the left side */ mod?: (p: V3, i: number, j: number) => void } = {}) {
  const f = o.f ?? F.hair, R = crown(rows, o.open); if (o.mod) R.forEach((r, i) => r.forEach((p, j) => o.mod!(p, i, j))); const n = R.length - 1, w = o.w ?? (() => HEADW), y = (i: number) => f.y0 + (f.y1 - f.y0) * (i / (n + (o.pole ? .8 : 0)))
  m.loft(R, { uv: (i, j) => f.at(f.x0 + (f.x1 - f.x0) * (j / (R[0].length - (o.open ? 1 : 0))), y(i)), w, ao: o.ao, open: o.open, b: o.pole ? f.at((f.x0 + f.x1) / 2, f.y1) : undefined, dome: v3(0, .011, -.009), crease: o.crease ?? 42, round: o.round ?? .5 })
}
export const octo = (n: number, x: number, y: number, z: number, rx: number, rf: number, rb: number, sq = .78, turn = 0): V3[] => Array.from({ length: n }, (_, j) => { const a = ((j + turn) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 + (sq / .7071 - 1) * Math.abs(Math.sin(2 * a)); return v3(x + s * rx * k, y, z - c * (c > 0 ? rb : rf) * k) })
export function neck(m: Mould, r: number, o: { r1?: number; back?: number; slope?: number } = {}) {
  const r1 = o.r1 ?? r * .96, w = o.slope ?? 1.5, rows = [[1.415, r * w, -.034], [1.455, r * lerp(1.06, w, .3), -.022], [1.5, r, -.006], [1.545, r1, .006], [1.598, r1 * .94, .012]]; m.loft(rows.map(([y, q, z], i) => octo(8, 0, y, z, q, Math.min(q, r * 1.12) * .95, i < 2 ? r * .9 : q * (1 + (o.back ?? .08)))), { uv: (i, j) => F.neck.at(10 - (j / 8) * 20, [0, 3, 6, 9, 12][i]), w: p => pair(J.Neck, J.Head, smooth(1.46, 1.55, p.y)), ao: i => [.86, .94, .98, .84, .66][i], round: .85, crease: 60 })
}
/** Four square fingers, a thumb and a broad palm. z0 = where the arm hangs, H = size. */
export function hand(m: Mould, s: number, ax: number, H: number, o: { ring?: number; watch?: number; fist?: number } = {}) {
  const z0 = -.02, ha = s > 0 ? J.HaL : J.HaR, fi = s > 0 ? J.FiL : J.FiR, el = s > 0 ? J.ElL : J.ElR, Y = (y: number) => .867 + y * H, hw = (p: V3): W4 => p.y > .868 ? pair(el, ha, smooth(.9, .855, p.y)) : pair(ha, fi, smooth(.803, .778, p.y)), uv = (p: V3): XY => { const out = (p.x * s - ax) * 100, z = ((p.z - z0) / H) * 100, y = ((p.y - .867) / H) * 100; return (out > -.15 ? F.back : F.palm).at(z, y) }
  const P = (x: number, y: number, z: number) => v3(s * (ax + x * H), Y(y), z0 + z * H), box = (c: P3, dx: number, dz: number) => [P(c[0] - dx, c[1], c[2] - dz), P(c[0] + dx, c[1], c[2] - dz * .9), P(c[0] + dx, c[1], c[2] + dz * .9), P(c[0] - dx, c[1], c[2] + dz)]
  // palm: thin at the wrist, broad at the knuckles, a raised heel of the thumb
  const palm: [number, number, number, number, number][] = [[.024, .019, .027, 0, 0], [-.012, .018, .032, 0, .002], [-.045, .0175, .043, .001, .004], [-.082, .0145, .044, .003, .004]]
  m.loft(palm.map(([y, x, z, ox, oz]) => [[-1, -.55], [-.35, -1], [.75, -.85], [1.05, 0], [.75, .85], [-.35, 1], [-1, .55]].map(([a, b]) => P(ox + a * x, y, oz + b * z))), { uv: (i, j, p) => uv(p), w: hw, b: F.palm.at(0, -8), crease: 40, round: .6 })
  // the hand hangs relaxed: the forefinger nearly straight, every next one a little more bent
  ;[[.0345, .073, .0108, .75, -.072], [.0122, .082, .0112, .95, -.0765], [-.0102, .076, .0106, 1.25, -.0745], [-.0312, .06, .0094, 1.6, -.068]].forEach(([z, L, r, bend, y]) => { const c = bend * (o.fist ?? 1); m.loft([box([.003, y, z], r * .95, r), box([.0025 - .003 * c, y - L * .46, z * .975], r * .92, r * .92), box([-.014 * c, y - L * (.84 - .03 * c), z * .93], r * .8, r * .82), box([-.0265 * c, y - L * (1.05 - .06 * c), z * .9], r * .46, r * .56)], { uv: (i, j, p) => uv(p), w: () => [fi, 1], b: F.back.at(z * 100, -7.4 - L * 100), crease: 35, round: .45, ao: (i, j) => (j === 0 || j === 3 ? .88 : 1) }) })
  m.loft([box([-.006, -.012, .026], .0135, .012), box([-.014, -.04, .05], .0135, .013), box([-.021, -.07, .0605], .0115, .0115), box([-.0245, -.095, .058], .007, .008)], { uv: (i, j, p) => uv(p), w: () => [ha, 1], b: F.back.at(5.8, -9.5), crease: 35, round: .4 })
  if (o.ring !== undefined) { const c = P(.0015, -.098, .0125), a = .0145 * H; m.loft([.0062, -.0062].map(d => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => v3(c.x + x * a, c.y + d, c.z + z * a))), { uv: swatch(6), w: () => [fi, 1], round: .2 }); const g = v3(c.x + s * a, c.y, c.z); m.loft([[0, .0125], [.007, .0105]].map(([d, r]) => octo(6, 0, 0, 0, r, r, r, .75).map(q => v3(g.x + s * d, g.y + q.x, g.z + q.z))), { uv: swatch(o.ring), w: () => [fi, 1], b: swatch(o.ring + 1)(), round: .1 }) }
  if (o.watch !== undefined) { const y = .895; m.loft([.013, .013, -.013, -.013].map((d, i) => octo(8, s * ax, y + d, z0, i % 3 ? .036 : .029, i % 3 ? .038 : .03, i % 3 ? .038 : .03)), { uv: swatch(o.watch), w: () => pair(el, ha, .5), round: .3 }); m.loft([[.035, .017], [.044, .015]].map(([d, r]) => octo(6, 0, 0, 0, r, r, r, .72).map(q => v3(s * (ax + d), y + q.x, z0 + q.z))), { uv: swatch(o.watch), w: () => pair(el, ha, .5), b: swatch(o.watch + 1)(), round: .1 }) }
}
/* ---- arms and legs: rows of [height, half width, front, back, outward shift, forward shift] ---- */
export type Row = number[]
export const armW = (s: number, ax: number) => { const sh = s > 0 ? J.ShL : J.ShR, el = s > 0 ? J.ElL : J.ElR, ha = s > 0 ? J.HaL : J.HaR; return (p: V3): W4 => p.y > 1.27 ? pair(J.Chest, sh, smooth(ax - .1, ax - .012, Math.abs(p.x)) * smooth(1.475, 1.33, p.y)) : p.y > .98 ? pair(sh, el, smooth(1.165, 1.075, p.y)) : pair(el, ha, smooth(.9, .86, p.y)) }
/** Round the arm: inside of the arm at both edges of the sheet, outside in the middle, front on the left. */
export function arm(m: Mould, s: number, ax: number, rows: Row[], o: { f?: Frame; inner?: XY; crease?: number; round?: number; n?: number; ao?: (i: number) => number; sq?: number } = {}) {
  const n = o.n ?? 8, f = o.f ?? F.arm; m.loft(rows.map(([y, x, a, b, dx = 0, dz = 0]) => octo(n, 0, y, 0, 1, 1, 1, o.sq ?? .74).map(q => v3(s * (ax + dx + q.z * x), y, -.022 + dz + q.x * (q.x > 0 ? a : b)))), { uv: (i, j, p) => f.at(lerp(f.x0, f.x1, j / n), p.y * 100), w: armW(s, ax), b: o.inner, crease: o.crease ?? 50, round: o.round ?? .7, ao: (i, j) => (o.ao ? o.ao(i) : 1) * (j === 0 ? .78 : j === 1 || j === n - 1 ? .9 : 1) })
}
export const legW = (s: number) => { const hp = s > 0 ? J.HpL : J.HpR, kn = hp + 1, an = hp + 2; return (p: V3): W4 => { if (p.y > .74) { const t = smooth(.97, .8, p.y); return [J.Hips, 1 - t, hp, t] } return p.y > .25 ? pair(hp, kn, smooth(.565, .425, p.y)) : pair(kn, an, smooth(.13, .04, p.y) * .45) } }
/** Round the leg: front in the middle of the sheet, outside on the left half, inside on the right half. */
export function leg(m: Mould, s: number, rows: Row[], o: { f?: Frame; inner?: XY; crease?: number; round?: number; ao?: (i: number) => number; w?: (p: V3) => W4 } = {}) {
  const f = o.f ?? F.leg; m.loft(rows.map(([y, x, a, b, dx = 0, dz = 0]) => octo(8, 0, y, dz, x, a, b, .75).map(q => v3(s * (.09 + dx + q.x), y, q.z))), { uv: (i, j, p) => f.at(lerp(f.x0, f.x1, j / 8), p.y * 100), w: o.w ?? legW(s), b: o.inner, crease: o.crease ?? 58, round: o.round ?? .8, ao: (i, j) => (o.ao ? o.ao(i) : 1) * (j === 6 ? .84 : j === 5 || j === 7 ? .93 : 1) })
}
/** Shoes and feet from the side: stations of [z, half width, height], ruler in centimetres along the foot and up the side. */
export function shoe(m: Mould, s: number, st: Row[], sole: number, o: { lip?: number; foot?: boolean } = {}) {
  const an = s > 0 ? J.AnL : J.AnR, to = s > 0 ? J.ToL : J.ToR, lip = o.lip ?? .003, w = (p: V3): W4 => pair(an, to, smooth(.09, .128, p.z)), rows = st.map(([z, x, h, dx = 0, lift = 0]) => { const c = s * (.09 + dx), q = [[-x * .96, lift], [-x - lip, sole + lift], [-x, sole + lift + .001], [-x * .93, lerp(sole, h, .55)], [-x * .5, h * .98]]; return [...q.map(([a, y]) => v3(c + a, y, z)), ...q.reverse().map(([a, y]) => v3(c - a, y, z))] }), hs = [0, sole * 100, sole * 100 + .1]
  m.loft(rows, { uv: (i, j, p) => { const k = j > 9 ? 0 : j > 4 ? 9 - j : j; return F.shoe.at(p.z * 100, k < 3 ? hs[k] : k === 3 ? p.y * 100 : p.y * 100 + 3.2) }, w, a: F.shoe.at(st[0][0] * 100, st[0][2] * 60), b: F.shoe.at(st[st.length - 1][0] * 100, 2), crease: 35, round: .5, ao: (i, j) => (j === 0 || j === 9 ? .5 : j === 2 || j === 7 ? .8 : 1) })
}
/* ---- trunk: rows of [height, half width, front, back, forward shift] through a fixed cross-section ---- */
export const HALF: XY[] = [[0, -.95], [.4, -1], [.8, -.76], [1, -.1], [.93, .48], [.61, .9], [.24, 1], [0, .975]], AROUND = [58, 49.7, 40.5, 30.3, 21.8, 12.6, 5, 0]
export const trunkW = (p: V3): W4 => { if (p.y < 1.1) { const t = smooth(.97, 1.1, p.y), l = smooth(.97, .8, p.y) * .95, q = smooth(-.07, .07, p.x); return [J.Hips, (1 - t) * (1 - l), J.Spine, t, J.HpL, (1 - t) * l * q, J.HpR, (1 - t) * l * (1 - q)] } return p.y < 1.36 ? pair(J.Spine, J.Chest, smooth(1.12, 1.29, p.y)) : pair(J.Chest, J.Neck, smooth(1.44, 1.52, p.y) * .8) }
/** Height on the sheet: straight up the body, then along the slope of the shoulders. */
export const rise = (rows: Row[]) => { let v = rows[0][0] * 100; return rows.map((r, i) => (i ? (v += r[0] > 1.35 ? Math.max((r[0] - rows[i - 1][0]) * 100, Math.hypot((r[0] - rows[i - 1][0]) * 100, (rows[i - 1][1] - r[1]) * 62)) : (r[0] - rows[i - 1][0]) * 100) : v)) }
export type TrunkO = { f?: Frame; mod?: (p: V3, i: number, j: number, s: number) => void; ao?: (i: number, j: number) => number; w?: (p: V3) => W4; crease?: number; round?: number; from?: number; to?: number; a?: XY; b?: XY; up?: number[]; half?: XY[] }
export function trunk(m: Mould, rows: Row[], o: TrunkO = {}) {
  const f = o.f ?? F.torso, h = o.half ?? HALF, up = o.up ?? rise(rows), from = o.from ?? 0, to = o.to ?? 7, full = from === 0 && to === 7, js = Array.from({ length: to - from + 1 }, (_, i) => from + i), rev = [...js].reverse()
  // which corner of the cross-section, on which side: all the way round, the front only, or everything but the front
  const path: [number, number][] = full ? [...js.map(j => [j, 1] as [number, number]), ...rev.slice(1, -1).map(j => [j, -1] as [number, number])] : to === 7 ? [...js.map(j => [j, 1] as [number, number]), ...rev.slice(1).map(j => [j, -1] as [number, number])] : [...rev.map(j => [j, 1] as [number, number]), ...js.slice(1).map(j => [j, -1] as [number, number])]
  const R = rows.map(([y, x, a, b, z = 0], i) => path.map(([j, s]) => { const [u, k] = h[j], p = v3(s * u * x, y, z + k * (k > 0 ? a : b)); o.mod?.(p, i, j, s); return p }))
  // the back seam: a shell passes it in the middle of a row, so each half keeps its own edge of the sheet
  const U = (j: number) => (j >= path.length ? -58 : path[j][1] * AROUND[path[j][0]])
  if (full || to === 7) { m.loft(R, { uv: (i, j) => f.at(U(j), up[i]), w: o.w ?? trunkW, open: !full, ao: o.ao && ((i, j) => o.ao!(i, path[j][0])), a: o.a, b: o.b, crease: o.crease, round: o.round ?? .55 }); return }
  const mid = rev.length - 1; for (const s of [1, -1]) m.loft(R.map(r => (s > 0 ? r.slice(0, mid + 1) : r.slice(mid))), { uv: (i, j) => f.at(s > 0 ? U(j) : j === 0 ? -58 : U(j + mid), up[i]), w: o.w ?? trunkW, open: true, ao: o.ao && ((i, j) => o.ao!(i, path[s > 0 ? j : j + mid][0])), crease: o.crease, round: o.round ?? .55 })
}
/** Small box, straight or tilted: buckles, pouches, pockets, phones. */
export function brick(m: Mould, c: V3, half: V3, w: W4, o: { rot?: THREE.Euler; uv?: (f: number, x: number, y: number) => XY; taper?: number; round?: number }) {
  m.part(30, o.round ?? .15); const q = new THREE.Quaternion().setFromEuler(o.rot ?? new THREE.Euler()), P: [number, number, number][] = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], id = P.map(([x, y, z]) => { const t = z > 0 ? 1 - (o.taper ?? .08) : 1; return m.v(v3(x * half.x * t, y * half.y * t, z * half.z).applyQuaternion(q).add(c), w, y < 0 ? .85 : 1) }), uv = o.uv ?? swatch(0)
  ;[[4, 5, 6, 7], [0, 1, 2, 3], [0, 4, 7, 3], [1, 5, 6, 2], [0, 1, 5, 4], [3, 2, 6, 7]].forEach((f, i) => m.face(f.map(k => id[k]), [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => uv(i, x, y)), c))
}

export const pelvis = new Frame(F.low.r, -58, 58, 72, 100)
export const seatW = (p: V3): W4 => { const t = smooth(.93, .78, p.y) * .75, l = smooth(-.05, .05, p.x); return [J.Hips, 1 - t, J.HpL, t * l, J.HpR, t * (1 - l)] }
/** Seat of the trousers. Only its top rows are given: below them a narrow wedge fills the space between the legs. */
export function seat(m: Mould, top: Row[], fat = 0, f = pelvis) {
  const g = 1 + fat * .06, rows = ([[.728, .016, .03, .04], [.77, .05, .05, .076], [.84, .125, .084, .118], ...top] as Row[]).map(([y, x, a, b, z = 0]) => [y, x * g, a * g, b * g, z])
  trunk(m, rows, { f, w: seatW, a: f.at(0, 73), up: rows.map(r => r[0] * 100), ao: i => [.78, .88, .96, 1, 1, 1][i] ?? 1, round: .7, crease: 55 })
}
/** Collar as an open strip: half columns from the back to the front, each with its rows of points. */
export function collar(m: Mould, cols: P3[][], f: Frame, w: (p: V3) => W4 = () => pair(J.Chest, J.Neck, .4), round = .4) {
  const n = cols[0].length, half = (s: number) => cols.map(c => c.map(([x, y, z]) => v3(s * x, y, z))), all = [...half(1).reverse(), ...half(-1).slice(1)], rows = Array.from({ length: n }, (_, i) => all.map(c => c[i]))
  m.loft(rows, { uv: (i, j) => f.at(lerp(f.x0, f.x1, j / (all.length - 1)), lerp(f.y1, f.y0, i / (n - 1))), w, open: true, crease: 30, round })
  // the vote for "outside" fails on folded cloth, so both sides are drawn (the material is double sided)
}
export const gap = (o: [number, number][], y: number) => { let i = 0; while (i < o.length - 2 && o[i + 1][0] < y) i++; return lerp(o[i][1], o[i + 1][1], clamp((y - o[i][0]) / (o[i + 1][0] - o[i][0]))) }
export const grow = (rows: Row[], fat: number, belly = 0): Row[] => rows.map(([y, x, a, b, ...r]) => { const t = smooth(1.42, 1.3, y), w = smooth(.9, 1.02, y) * smooth(1.28, 1.12, y); return [y, x * (1 + fat * .07 * t), a * (1 + fat * .08 * t) + belly * w, b * (1 + fat * .06 * t), ...r] })
export const thick = (rows: Row[], k: number): Row[] => rows.map(([y, x, a, b, ...r]) => [y, x * k, a * k, b * k, ...r])

export const FOOT: Row[] = [[-.078, .024, .066], [-.052, .034, .086], [0, .035, .088], [.062, .038, .07], [.122, .045, .046], [.168, .041, .036], [.19, .024, .026]]
/** One round of a hat or hood in head centimetres: seven points from the back to the front. */
export const hoop = (y: number, rx: number, rf: number, rb: number, z = 0, front = 0): P3[] => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI, c = Math.cos(a); return [Math.sin(a) * rx * (i === 2 || i === 4 ? 1.03 : 1), y + (c < 0 ? -c * front : 0), z - c * (c > 0 ? rb : rf)] as P3 })
/**
 * Skirts and long shirts hang on six panels (left, middle, right, in front and behind). The front goes with whichever thigh is
 * furthest forward, the back with the one furthest behind and up over a lifted calf, so a leg never comes through.
 */
export const PANEL = 21, SKIRT: [number, number, number, number][] = [1, -1].flatMap(() => [.09, 0, -.09].map(x => [J.Hips, x, .905, 0] as [number, number, number, number]))
export const skirtW = (p: V3): W4 => { const t = smooth(.98, .77, p.y), f = smooth(-.07, .05, p.z), c = smooth(.115, .015, Math.abs(p.x)), side = p.x > 0 ? 0 : 2; return f > 0 && f < 1 ? [J.Hips, 1 - t, PANEL + side, t * f, PANEL + 3 + side, t * (1 - f)] : [J.Hips, 1 - t, PANEL + (f ? 0 : 3) + side, t * (1 - c), PANEL + (f ? 1 : 4), t * c] }
export const TV = v3(), TQ = new THREE.Quaternion(), LEGS = [[0, 0, 0], [0, 0, 0]]
export function hangSkirt(b: THREE.Bone[], x: THREE.Bone[]) {
  for (let i = 0; i < 2; i++) { const h = b[i ? J.HpR : J.HpL], o = LEGS[i]; TV.set(0, -1, 0).applyQuaternion(h.quaternion); o[0] = Math.atan2(TV.z, -TV.y); o[1] = Math.asin(clamp(TV.x, -1, 1)); o[2] = 2 * Math.acos(Math.min(1, Math.abs(b[(i ? J.HpR : J.HpL) + 1].quaternion.w))) }
  const [L, R] = LEGS, hi = Math.max(L[0], R[0]), lo = Math.min(L[0], R[0]), kick = (o: number[]) => clamp((o[2] - o[0] - .75) * .55, 0, .6), kL = kick(L), kR = kick(R), mid = (L[1] + R[1]) / 2
  const set = (i: number, a: number, z: number) => x[i].rotation.set(-a, 0, z)
  set(0, Math.max(L[0], lerp(lo, hi, .4)), L[1]); set(1, lerp(lo, hi, .95), mid); set(2, Math.max(R[0], lerp(lo, hi, .4)), R[1]); set(3, Math.min(L[0], lerp(hi, lo, .4)) - kL, L[1]); set(4, lerp(hi, lo, .95) - Math.max(kL, kR) * .8, mid); set(5, Math.min(R[0], lerp(hi, lo, .4)) - kR, R[1])
}
/** A bag on the shoulder hangs straight down whatever the body does, and swings a little behind the steps. Her phone is away as long as the game puts something else in that hand. */
export function hangBag(b: THREE.Bone[], x: THREE.Bone[], swing: number) { x[1].scale.setScalar(b[J.HaR].children.some(o => !(o as THREE.Bone).isBone && o.visible) ? .001 : 1); const lying = smooth(.95, 1.35, 2 * Math.acos(Math.min(1, Math.abs(b[J.Hips].quaternion.w)))); TQ.copy(b[J.Hips].quaternion).multiply(b[J.Spine].quaternion).multiply(b[J.Chest].quaternion).invert(); x[0].quaternion.identity().slerp(TQ, .9 * (1 - lying)).multiply(QS.setFromEuler(ES.set(swing, 0, Math.abs(swing) * .5))) }
export const QS = new THREE.Quaternion(), ES = new THREE.Euler()

/** A head cloth goes with the neck above and with the shoulders below. */
export const drapeAt = (p: V3): W4 => (p.y > 1.45 ? pair(J.Neck, J.Head, smooth(1.45, 1.54, p.y) * .7) : Math.abs(p.x) > .11 && p.y > 1.3 ? [J.Chest, .7, p.x > 0 ? J.ShL : J.ShR, .3] : pair(J.Spine, J.Chest, smooth(1.1, 1.29, p.y)))
