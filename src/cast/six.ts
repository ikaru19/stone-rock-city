import * as THREE from 'three'
import { V3, clamp, lerp, smooth, v3 } from '../util'
import { Frame, J, Mould, W4, pair } from './mould'
import { Brush, LIT, TAU, blend, fan, bodyFolds, flesh, legFolds, rgb, sleeveFolds, tone } from './brush'
import { CHIN_Y, EAR_Z, armW, F, FOOT, HEADW, HeadShape, PANEL, P3, Row, SKIRT, arm, brick, cap, collar, drapeAt, gap, grow, hand, hangBag, hangSkirt, head, hoop, hp3, flat, leg, neck, octo, seat, shapeHead, shoe, skirtW, swatch, swatches, thick, trunk, trunkW } from './body'
import { paintArm, paintFace, paintHair, paintSandal, paintSeat, paintShoe, paintSkin, paintTop, paintTrousers, rooster, seatFolds } from './paint'
import { AIR } from './air'
import { alike } from './mix'
import type { Paints, Recipe } from './types'

/* ------------------------------------------------------------------ *
 *  THE FIRST SIX, shaped and painted by hand. Everything else in the  *
 *  cast is measured against them.                                     *
 * ------------------------------------------------------------------ */
const jawaraHead: HeadShape = { wide: 1.15, long: .97, jaw: 1.08, skull: .97, chinW: 1.45, chinZ: .5, chin2: .5, cheek: .45, bone: .6, brow: .85, noseW: 1.38, noseZ: .4, noseY: -.3, eye: .86, mouth: 1.16, tilt: -.25 }
const jawaraMarks = (q: Paints) => { const L = shapeHead(alike(jawaraHead, q)); L.c14 = [0, 19.6, 9.4]; L.h1 = [4, 20.6, 7.6]; L.h2 = [7.4, 20, 4.2]; return L }
export const jawara: Recipe = {
  label: 'Jagoan lama', note: 'Sudah lama tidak perlu mengangkat suara.', female: false, age: .84, height: [.965, 1.0], ax: .222, head: 'side', outfit: 'jacket',
  group: 'Dunia hitam', hours: [[9, 24]], places: ['terminal', 'pasar', 'kafe', 'jalan'], brave: .95, keeps: [], share: .05, air: AIR.jawara,
  paints: [{ skin: '#b57b52', hair: '#625c57', a: '#643a24', b: '#2a2a30', c: '#56687f', d: '#c39443', shoe: '#4a2e1f', print: 0, cut: 0 }],
  more: { skin: ['#b57b52', '#a36c46', '#c08860', '#93603e'], hair: ['#625c57', '#8b8782', '#3a3532', '#aaa6a0'], a: ['#643a24', '#3b3634', '#7a5330', '#552a24'], b: ['#2a2a30', '#6d2b26', '#d8d0be', '#3d4a3c'], c: ['#56687f', '#3c4250', '#6f6a5c'], d: ['#c39443', '#a9aeb2'], shoe: ['#4a2e1f', '#26221f'], prints: 2, cuts: 2 },
  style: { stride: .93, arms: .85, sway: 1.7, stoop: 2, wide: .046, bounce: .75, toe: 15, crouch: .004 },
  shape(m, q, fat) {
    const ax = this.ax, L = jawaraMarks(q); head(m, L, 1, fat); neck(m, .073, { back: .2, slope: 1.75 })
    // combed straight back from a widow's peak, thin over the temples, heavy at the nape
    cap(m, [
      [[0, 4.6, -6.8], [5.8, 5, -5.2], [8.9, 10, -2.6], [9.1, 15.2, 1.4], [8.1, 19.9, 3.7], [4.3, 20.7, 7.3], [0, 19.4, 9.2]],
      [[0, 4.4, -8.6], [6.4, 4.8, -7], [9.8, 9.8, -4], [9.8, 15.6, .2], [8.3, 21.4, 3.1], [4.4, 22.8, 6.8], [0, 21.9, 9]],
      [[0, 10.4, -12], [7, 10.8, -10], [10.2, 14, -5.8], [9.9, 18.4, -2.2], [8, 23.4, 1], [4.3, 25.6, 3.8], [0, 25.8, 5]],
      [[0, 17, -12.2], [5.4, 17.2, -10.6], [8.6, 18, -7], [8.3, 21.4, -4.2], [6.2, 24.8, -2], [3.2, 26.4, -.4], [0, 26.8, .2]],
      [[0, 21.4, -9.4], [2.8, 21.6, -8.8], [4.6, 22.6, -7], [4.6, 23.8, -5.6], [3.2, 25, -4.6], [1.5, 25.6, -4], [0, 25.8, -3.8]]], { pole: true, crease: 52, round: .6 })
    // moustache with a real edge, it carries the face from far away
    if (q.cut === 0) { m.part(30, .2); const tw = 1.15; for (const s of [1, -1]) { const pt = ([x, y, z]: P3) => m.v(hp3([x * tw, y * .97, z], s), HEADW), U = (p: P3) => F.face.at(...flat([s * p[0] * tw, p[1] * .97, p[2]])), A: P3[] = [[0, 7.2, 10.8], [2.5, 7, 10.2], [4.6, 5.2, 8.5], [4.5, 3.8, 8.3], [2.8, 5, 10], [0, 5.4, 11.2]], M: P3[] = [[0, 6.4, 12.1], [2.6, 6, 11.3]], i = A.map(pt), j = M.map(pt), from = v3(0, CHIN_Y + .06, EAR_Z + .05); m.face([i[0], i[1], j[1], j[0]], [A[0], A[1], M[1], M[0]].map(U), from); m.face([j[0], j[1], i[4], i[5]], [M[0], M[1], A[4], A[5]].map(U), from); m.face([i[1], i[2], j[1]], [A[1], A[2], M[1]].map(U), from); m.face([j[1], i[2], i[3], i[4]], [M[1], A[2], A[3], A[4]].map(U), from) } }
    // shirt over a proud belly, open leather jacket around it
    const shirt = new Frame(F.sq.r, -13.5, 13.5, 92, 150), belly = .012 + fat * .014, open: [number, number][] = [[.79, .13], [.95, .108], [1.08, .098], [1.2, .076], [1.34, .056], [1.46, .05]]
    trunk(m, grow([[.945, .17, .132, .12], [1.0, .182, .152, .12], [1.07, .188, .164, .12], [1.16, .19, .158, .12], [1.26, .19, .144, .12, .002], [1.35, .18, .122, .12, -.004], [1.42, .13, .09, .1, -.012], [1.462, .084, .062, .08, -.012]], fat, belly), { f: shirt, from: 5, to: 7, up: [94.5, 100, 107, 116, 126, 135, 143, 149], round: .7, ao: i => [.7, .85, 1, 1, 1, .95, .8, .6][i] })
    trunk(m, grow([[.79, .216, .162, .17], [.85, .224, .168, .178], [.905, .206, .154, .16], [1.01, .206, .162, .14], [1.11, .218, .164, .148, -.002], [1.21, .232, .158, .16, -.006], [1.305, .238, .148, .166, -.01], [1.378, .232, .126, .154, -.016], [1.428, .198, .098, .13, -.022], [1.47, .115, .07, .098, -.024]], fat, belly), {
      from: 0, to: 6, crease: 34, round: .55, ao: (i, j) => (j === 3 && i > 3 && i < 8 ? .72 : i === 0 ? .8 : 1),
      mod(p, i, j, s) { if (j === 6) { p.x = s * gap(open, p.y) * (1 + fat * .08); p.z += .004 } if (j === 5 && p.y < 1.4) p.x = s * Math.max(Math.abs(p.x), gap(open, p.y) + .034); if (i === 2 && j < 3) p.z += .004 } })
    collar(m, [[[0, 1.458, -.108], [0, 1.516, -.1], [0, 1.44, -.186]], [[.058, 1.456, -.096], [.054, 1.514, -.088], [.104, 1.436, -.168]], [[.096, 1.446, -.04], [.09, 1.502, -.036], [.17, 1.432, -.06]], [[.088, 1.43, .034], [.079, 1.484, .038], [.168, 1.392, .066]], [[.054, 1.404, .09], [.045, 1.448, .098], [.13, 1.316, .137]]], F.x1)
    seat(m, [[.905, .18, .12, .142], [.935, .186, .134, .142], [.972, .18, .14, .132]], fat); brick(m, v3(0, .948, .142 + fat * .008), v3(.033, .023, .008), [J.Hips, 1], { uv: (f, x, y) => F.x2.at(f ? 5 : x * 10, f ? 30 : 30 + y * 14) })
    const sleeve = thick([[1.44, .02, .03, .03, -.085], [1.428, .058, .066, .07, -.042], [1.392, .082, .088, .094, -.016], [1.33, .087, .096, .096, -.003], [1.25, .08, .09, .086, .002], [1.175, .07, .074, .078, .002], [1.13, .066, .06, .09, .002], [1.085, .07, .076, .072, .002], [1.0, .069, .076, .066, .002], [.915, .061, .064, .061], [.893, .066, .069, .066], [.856, .061, .064, .061], [.862, .038, .04, .038]], 1 + fat * .05)
    const jeans = thick([[.9, .08, .1, .112, .004], [.82, .106, .124, .134, .006], [.755, .107, .121, .127, .004], [.68, .101, .112, .108, .003], [.6, .091, .1, .092, .002], [.535, .084, .098, .08, 0, .004], [.49, .081, .092, .078], [.44, .076, .078, .08, 0, -.002], [.34, .074, .071, .09, .001, -.005], [.2, .07, .07, .078, 0, -.004], [.115, .074, .084, .076], [.07, .07, .082, .071], [.026, .082, .106, .08, 0, .008]], 1 + fat * .04)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { inner: swatch(1)() }); hand(m, s, ax, 1.24, s < 0 ? { ring: 2 } : { watch: 4 }); leg(m, s, jeans, { ao: i => (i > 9 ? .85 : i === 0 ? .8 : 1) }); shoe(m, s, [[-.092, .032, .078], [-.062, .047, .104], [0, .049, .108], [.07, .054, .09], [.145, .059, .07], [.198, .049, .055], [.222, .026, .038]], .028, { lip: .005 }) }
  },
  folds(c) {
    // leather bends in fewer, fatter folds than cotton
    c.on(F.torso, () => { bodyFolds(c, { w: 101, loose: 1.15, squeeze: 1 }); c.ridge([-58, 92.4, -29, 92, 0, 92.4, 29, 92, 58, 92.4], 3.4, .9, .3, 0, 0); c.both(s => c.ridge([s * 9.4, 92, s * 10, 118, s * 9, 146], 2.2, .5, .5, .1, .1)) }, { slack: .55, grain: .07 }); c.on(F.arm, () => sleeveFolds(c, { cuff: 91, loose: 1.2 }), { slack: .5, grain: .07 }); c.on(F.leg, () => legFolds(c, { loose: 1, pile: 1.15 }), { slack: .45 }); seatFolds(c)
    c.on(F.sq, () => { c.both(s => { c.bump(15 + s * 6, 25, 9, 7, .5); c.ridge([15 + s * 14, 22, 15 + s * 6, 17, 15 - s * 2, 18], 3, .7); c.ridge([15 + s * 14, 12, 15 + s * 4, 8.4, 15 - s * 5, 9.6], 3, .8) }) }, { slack: .5 })
  },
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), shine = blend(A, '#e8b27c', .6)
    paintFace(b, jawaraMarks(q), { skin: q.skin, hair: q.hair, brow: tone(q.hair, -.45), browW: 1.35, browIn: .12, browY: -.1, arch: .05, grey: .5, open: .44, lip: blend(q.skin, '#7c3a30', .5), age: .9, stubble: .34, tache: q.cut ? 'thin' : 'walrus', goatee: q.cut ? .9 : 0, burn: 4, bags: .9, lash: .46, mole: true, gaunt: .2 }); paintSkin(b, q.skin); paintHair(b, q.hair, .36)
    // old leather: rubbed to ochre on every edge, cracked where it bends
    const rub = (p: number[], w = .8, a = .6) => { b.haze(p, w * 1.6, shine, a * .7); b.mark(p, w * .6, tone(shine, .35), a * .8, .25, .25) }
    paintTop(b, A, cl, { k: 1.1, light: .22, under: () => { b.wash(10, -58, 90, 58, 154, [blend(A, '#b06a3c', .6), T(-.35)], 11, .4); b.dabs(26, -58, 84, 58, 154, [shine, T(-.5)], 5, .5, .22, .7) }, over: () => {
      for (const s of [1, -1]) {
        b.box(s * 4.6, 84, s * 8, 150, T(-.4), .8); b.seam([s * 5.8, 84, s * 5.8, 146], tone(q.d, -.4), 1.1, 1); b.seam([s * 5.8, 84, s * 5.8, 146], tone(q.d, .5), .9, 1, .9); b.seam([s * 8.4, 84, s * 8.6, 118, s * 8.2, 150], T(-.7), .5, .8); rub([s * 9.2, 92, s * 9.4, 112, s * 8.8, 142], .8, .6)
        b.mark([s * 22, 127, s * 12, 131.5], 2, T(-.82), .95, .06, .06); b.seam([s * 21.4, 127.4, s * 12.4, 131.4], q.d, .6, 1, .7); rub([s * 22.4, 129, s * 12, 133.4], .9, .6); b.mark([s * 25, 105, s * 17.5, 95], 2.2, T(-.82), .95, .06, .06); rub([s * 26.4, 106, s * 19, 96], 1, .7)
        b.seam([s * 32, 138.4, s * 46, 136.4, s * 58, 137], T(-.65), .7, .8); rub([s * 34, 139.8, s * 46, 137.9, s * 57, 138.4], 1, .7); b.seam([s * 47, 136, s * 45, 112, s * 46.5, 92], T(-.6), .5, .6)
      }
      b.fade(-58, 93, 58, 89, T(-.7), 0, .55); b.box(-58, 76, 58, 89, T(-.2), .55); rub([-54, 91.4, -30, 91.2, -10, 91.5], .8, .55); rub([10, 91.5, 34, 91.2, 54, 91.5], .8, .55); rub([-58, 81.6, 0, 81.6, 58, 81.6], 1.4, .7); for (const s of [1, -1]) { b.box(s * 33, 84, s * 40, 88, T(-.5), .8); b.oval(s * 38.6, 86, 1, 1.1, q.d); b.oval(s * 38.4, 86.3, .45, .5, tone(q.d, .6)) }
    } })
    paintArm(b, A, cl, { k: 1.1, under: () => { b.wash(5, -14, 90, 14, 148, [blend(A, '#b06a3c', .6), T(-.35)], 8, .4); b.dabs(10, -14, 86, 14, 146, [shine, T(-.5)], 4, .5, .22, .7) }, over: () => { b.soft(8.6, 113, 4.4, 5.4, shine, .6); b.box(-17, 84, 17, 90, T(-.25), .7); b.seam([-17, 90.2, 0, 90.2, 17, 90.2], T(-.7), .7, .8); rub([-12, 91.6, 0, 91.4, 12, 91.6], .8, .55); rub([-13, 85.8, 0, 85.8, 13, 85.8], 1, .75); b.seam([2.4, 85, 2.4, 95], q.d, .7, .95, .8); rub([-7, 139, 0, 141, 7, 139], 1, .6) } })
    b.on(F.x1, T(-.06), () => { b.wash(8, 0, 0, 100, 50, [T(.25), T(-.3)], 20, .4); b.fade(0, 0, 100, 24, T(.45), .55, 0); b.fade(0, 50, 100, 26, T(-.75), .85, 0); b.haze([2, 4, 50, 5, 98, 4], 5, shine, .8); b.mark([2, 3, 50, 4, 98, 3], 2.4, tone(shine, .3), .85, .05, .05); b.seam([2, 9, 50, 10, 98, 9], T(-.65), 1.2, .7) })
    const shirt = new Frame(F.sq.r, -13.5, 13.5, 92, 150), S = (t: number) => tone(q.b, t); b.on(shirt, S(.06), () => {
      b.wash(6, -13, 92, 13, 148, [S(.2), S(-.25)], 8, .4); if (q.print < 1) rooster(b, .3, 121, 1.6, rgb(q.b)[1] > 140 ? '#33292a' : blend('#e8d6ae', q.b, .1), blend('#cf4a30', q.b, .08)); else { b.text('STEENBERG', 0, 127, 3.4, rgb(q.b)[1] > 140 ? '#33292a' : blend('#e8d6ae', q.b, .15)); b.box(-8.6, 123.6, 8.6, 124.4, blend('#c2432c', q.b, .1)) }
      b.dabs(14, -9, 114, 9, 132, [q.b], 4, .7, .4, .5); b.drape(cl, 1.1, S(.06), 1.3); for (const s of [1, -1]) b.fade(s * 13.5, 92, s * 6, 150, '#0b0a10', .8, 0, true); b.fade(-14, 92, 14, 100, S(-.7), .8, 0); b.poly([-7, 150, -5, 145.4, 0, 143.6, 5, 145.4, 7, 150], S(-.4)); b.seam([-7, 149, -5, 145, 0, 143.2, 5, 145, 7, 149], S(.3), .5, .8)
    })
    paintTrousers(b, q.c, cl, { denim: true, wear: .85, dust: .4 }); const Q = (t: number) => tone(q.c, t)
    paintSeat(b, q.c, cl, { wear: .85, denim: true, over: () => { for (const s of [1, -1]) { b.stitch([s * 13, 93, s * 19, 88.6, s * 26, 87.6], .5, '#c98f4c'); b.poly([s * 38, 90.4, s * 51, 90.4, s * 50.4, 80, s * 44.5, 77.6, s * 38.6, 80], Q(.12), .8); b.seam([s * 38, 90.4, s * 51, 90.4, s * 50.4, 80, s * 44.5, 77.6, s * 38.6, 80, s * 38, 90.4], '#c98f4c', .45, .85) } b.box(-58, 92.6, 58, 97.4, '#3a2317'); b.fade(-58, 97.4, 58, 95, '#8a5c3a', .7, 0); b.seam([-58, 93.2, 58, 93.2], '#c9a36a', .3, .7, .8); b.fade(-58, 92.6, 58, 90.2, '#0d0b12', .65, 0); for (const x of [-46, -26, -13, 13, 26, 46]) b.box(x - .9, 91.8, x + .9, 98.2, Q(-.1)) } })
    paintShoe(b, q.shoe, '#2b2320', { hs: 2.8, boot: true, dust: .4, toe: tone(q.shoe, .1) })
    b.on(F.x2, tone(q.d, -.1), () => { b.box(0, 30, 10, 44, tone(q.d, -.35)); b.box(.6, 30.8, 9.4, 43.2, q.d); b.box(1.6, 32.2, 8.4, 41.8, tone(q.d, -.55)); b.oval(5, 37, 2.6, 3.6, tone(q.d, .35)); b.oval(5, 37, 1.4, 2, '#7d2a22'); b.box(.6, 42, 9.4, 43.2, tone(q.d, .6)) })
    swatches(b, ['#808080', '#120d0c', '#2f6b4c', '#6fc79a', '#8f979c', '#e9e4d2', '#b9bcc0', '#1a1412'])
  },
}


const bapakHead: HeadShape = { wide: 1.11, long: .95, jaw: 1.17, skull: .95, chinW: 1.25, chinZ: -.2, chinY: .3, chin2: 1.1, cheek: 1.7, bone: .1, brow: .1, noseW: 1.34, noseZ: -.1, noseY: -.1, eyes: .98, eye: .95, mouth: 1.16, lips: 1.15, smile: .8 }
const bapakMarks = (q: Paints) => { const L = shapeHead(alike(bapakHead, q)); L.c14 = [0, 21.4, 7.9]; L.h1 = [4.4, 21.8, 6.4]; L.h2 = [7, 19.6, 3.8]; return L }
export const bapak: Recipe = {
  label: 'Bapak-bapak', note: 'Sebentar lagi berangkat, katanya, satu jam yang lalu.', female: false, age: .62, height: [.93, .98], ax: .177, head: 'short', outfit: 'polo',
  group: 'Pendatang', hours: [[7, 21]], places: ['alun-alun', 'wisata', 'kafe', 'pasar', 'jalan'], brave: .45, keeps: ['kelontong', 'pulsa', 'kopi', 'oleh'], share: .08, air: AIR.bapak,
  paints: [{ skin: '#c18a60', hair: '#2b2421', a: '#23958f', b: '#f2e6c6', c: '#a48c63', d: '#e0a030', shoe: '#6b4027', print: 0, cut: 0 }],
  more: { skin: ['#c18a60', '#b0774e', '#cd9a70', '#996643'], hair: ['#25201d', '#4a4542', '#7d7873'], a: ['#1f8f8c', '#c9502f', '#3c5fa3', '#d9a02c', '#7a2f4c', '#e8e2d2'], b: ['#f2e6c6', '#26324a', '#e8d9a8'], c: ['#a48c63', '#4b4a4d', '#5f6b52', '#3a4256'], d: ['#e0a030', '#c94f33', '#2c4a7a'], shoe: ['#6b4027', '#2e2723'], prints: 3, cuts: 2 },
  style: { stride: .9, arms: 1.05, sway: 1.5, stoop: -3, wide: .034, bounce: .9, toe: 19, crouch: 0 },
  shape(m, q, fat) {
    const ax = this.ax, L = bapakMarks(q); head(m, L, 1, fat); neck(m, .062, { r1: .066, back: .16, slope: 1.6 })
    if (q.cut === 1) { cap(m, [[[0, 4, -7.4], [6, 4.8, -6], [8.4, 10.6, -3], [8.7, 15.6, 1], [7, 18, 5], [4, 18.6, 8.4], [0, 18.8, 9.6]], [[0, 4, -9], [6.6, 4.8, -7.4], [9.2, 10.4, -4], [9.2, 15, .8], [7.4, 18.6, 5], [4.2, 19, 8.6], [0, 19.2, 9.8]], [[0, 16, -11], [6, 16, -9.4], [9, 16.6, -4.6], [8.8, 17, 0], [7.4, 18.4, 4], [4, 19, 7.4], [0, 19.2, 8.6]]], { crease: 34, round: .5 }); cap(m, [hoop(16.4, 9.6, 11, 11.6, .2, 2.4), hoop(24.6, 9.2, 10.6, 11.2, .2, .4), hoop(25, 8.6, 10, 10.6, .2, .3)], { f: new Frame(F.x2.r, 0, 10, 0, 10), pole: true, crease: 30, round: .4 }) }
    else cap(m, [ // neat side parting, a little less of it every year
      [[0, 5, -6.8], [5.6, 5.4, -5.4], [8.3, 10.6, -2.6], [8.5, 15, 1.2], [7.7, 19.4, 3.4], [4.6, 21.7, 6], [0, 21.2, 7.8]],
      [[0, 4.8, -8.3], [6.2, 5.2, -6.8], [9.1, 10.2, -3.6], [9, 14.9, .5], [8, 20.6, 2.8], [4.8, 23.2, 5.4], [0, 23.2, 7.4]],
      [[0, 10.6, -10.8], [6.4, 11, -9], [9.2, 14.6, -4.8], [8.5, 19.2, -1.6], [6.7, 22.9, .6], [3.7, 24.8, 2.4], [0, 25.1, 3.4]],
      [[0, 17.4, -9.8], [4.2, 17.8, -8.6], [6.4, 19.8, -5.8], [5.9, 22.4, -3.6], [4.1, 24.4, -2.2], [2.1, 25.4, -1.4], [0, 25.7, -1.2]]], { pole: true, crease: 34, round: .5, mod(p, i, j) { if (i > 0 && i < 3) { if (j >= 6 && j <= 8) { p.y += [0, .013, .008][i]; p.z += [0, .004, .002][i] } if (j === 4 || j === 5) p.y -= .003 } } })
    const belly = .012 + fat * .02, k = 1 + fat * .04; trunk(m, grow([[.935, .17, .146, .126], [.972, .196, .194, .132], [1.035, .212, .232, .132, .002], [1.105, .21, .236, .13, .002], [1.175, .194, .206, .128], [1.25, .18, .166, .128, -.002], [1.325, .176, .136, .128, -.006], [1.388, .164, .11, .122, -.012], [1.43, .138, .088, .108, -.018], [1.472, .094, .069, .088, -.02]], fat, belly), { round: .75, crease: 50, ao: (i, j) => (i === 0 ? .7 : j === 3 && i > 4 && i < 8 ? .76 : 1) })
    collar(m, [[[0, 1.468, -.09], [0, 1.514, -.082], [0, 1.468, -.126]], [[.048, 1.467, -.08], [.046, 1.512, -.072], [.076, 1.464, -.114]], [[.078, 1.462, -.03], [.073, 1.506, -.028], [.116, 1.456, -.038]], [[.072, 1.452, .03], [.064, 1.49, .034], [.112, 1.434, .058]], [[.026, 1.430, .072], [.022, 1.456, .08], [.074, 1.376, .126]]], F.x1)
    seat(m, [[.895, .164, .112, .13], [.925, .17, .134, .134], [.96, .168, .15, .13]], fat)
    // belt things: phone pouch on the left, keys on the right, watch, buckle
    brick(m, v3(.176 * k, .905, .068), v3(.042, .058, .02), [J.Hips, 1], { rot: new THREE.Euler(0, 1.05, 0), uv: (f, x, y) => F.x2.at(f ? 1 + x * 3 : x * 10, f ? 4 + y * 12 : 16 + y * 22) }); brick(m, v3(0, .938, .15), v3(.024, .016, .007), [J.Hips, 1], { uv: swatch(2) }); brick(m, v3(-.17 * k, .885, .052), v3(.012, .034, .005), [J.Hips, 1], { rot: new THREE.Euler(0, -1.1, .2), uv: swatch(3) }); brick(m, v3(-.172 * k, .878, .068), v3(.01, .028, .005), [J.Hips, 1], { rot: new THREE.Euler(0, -1.0, -.25), uv: swatch(2) })
    const sleeve = thick([[1.438, .02, .03, .03, -.07], [1.421, .052, .058, .062, -.034], [1.38, .071, .075, .08, -.014], [1.31, .074, .08, .08, -.002], [1.24, .074, .08, .078, .003], [1.165, .078, .085, .082, .006], [1.172, .052, .054, .054]], k), fore = thick([[1.21, .05, .052, .052], [1.14, .047, .046, .054], [1.09, .047, .05, .048], [1.02, .045, .048, .044], [.94, .036, .038, .036], [.865, .028, .033, .032]], k)
    const chino = thick([[.9, .074, .098, .112, .002], [.82, .092, .112, .124, .002], [.75, .09, .108, .114, 0], [.66, .083, .096, .096], [.56, .075, .087, .078, 0, .003], [.49, .072, .083, .071], [.42, .069, .07, .075, 0, -.002], [.3, .066, .064, .08, 0, -.004], [.16, .064, .065, .073, 0, -.002], [.085, .064, .071, .067], [.05, .069, .083, .071, 0, .004], [.058, .048, .052, .048]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 6 ? .3 : 1) }); arm(m, s, ax, fore); hand(m, s, ax, 1.12, s > 0 ? { watch: 4 } : {}); leg(m, s, chino, { ao: i => (i === 11 ? .3 : 1) }); shoe(m, s, FOOT, .02, { lip: .006 }) }
  },
  folds(c) {
    c.on(F.torso, () => { bodyFolds(c, { w: 97, loose: .85, squeeze: .55, chest: 1 }); c.bump(0, 109, 27, 17, 2); c.both(s => { fan(c, s * 30, 106, [[s * 15, 111], [s * 14, 102]], 3.2, .6) }) }, { slack: .55 }); c.on(F.arm, () => sleeveFolds(c, { cuff: 116, loose: .9 })); c.on(F.leg, () => legFolds(c, { loose: .8, knee: .75, pile: 1.2, pull: 1.1, drop: .7 }), { slack: .35 }); seatFolds(c)
  },
  paint(b, q, cl) {
    const c = q.a; paintFace(b, bapakMarks(q), { skin: q.skin, hair: q.hair, brow: tone(q.hair, -.1), browW: 1.05, browY: .5, browIn: .25, arch: .3, open: .8, lip: blend(q.skin, '#8a4034', .5), age: .5, smile: .95, stubble: .1, blush: .12, tache: q.cut === 1 ? '' : 'thin', burn: 2.4, bags: .8, lash: .38, soft: .85 }); paintSkin(b, q.skin); paintHair(b, q.hair, .46)
    // a polo from somebody's big reunion, worn with pride ever since
    paintTop(b, c, cl, { belly: 105, under: () => { if (q.print === 0) { b.box(-58, 116, 58, 126, q.b); b.box(-58, 112.6, 58, 114.6, q.d); b.box(-58, 127.4, 58, 128.6, q.d) } else if (q.print === 1) for (let y = 80; y < 150; y += 7) b.box(-58, y, 58, y + 2.6, q.b, .9); else for (const s of [1, -1]) b.poly([s * 22, 76, s * 26, 154, s * 40, 154, s * 40, 76], q.b) }, over: () => {
      b.box(-3, 128, 3, 150, tone(c, -.16)); b.stitch([-3, 150, -3, 128, 3, 128, 3, 150], .4, undefined, 0); for (const y of [131, 137, 143]) { b.oval(0, y, .85, .85, '#efe8d4'); b.oval(.15, y - .25, .5, .4, tone(c, -.6), .6) }
      b.oval(12.4, 132, 2.7, 2.9, q.d); b.poly([10.6, 131, 12.4, 134, 14.2, 131], q.print === 1 ? '#5a2a20' : c); for (const x of [58, -58]) { b.text('REUNI AKBAR', x, 133.5, 4, q.print ? q.d : q.b); b.text("ANGKATAN '94", x, q.print ? 128 : 121, 4.2, q.print ? q.d : tone(c, -.4)) } } })
    paintArm(b, c, cl, { hem: 116, skin: q.skin, strong: .35, under: () => { if (q.print !== 2) { b.box(-17, 118.6, 17, 122, q.b); b.box(-17, 123, 17, 124, q.d) } } }); b.on(F.x1, tone(c, -.1), () => { b.dabs(10, 0, 0, 100, 50, [tone(c, .2), tone(c, -.3)], 20, 6, .3, .2); b.fade(0, 50, 100, 26, tone(c, -.7), .8, 0); b.seam([0, 3, 100, 3], q.d, 2, .8); b.seam([0, 7, 100, 7], tone(c, -.5), .8, .7) })
    paintTrousers(b, q.c, cl, { wear: .28, crease: true, dust: .12 }); const Q = (t: number) => tone(q.c, t); paintSeat(b, q.c, cl, { wear: .28, over: () => { b.fade(-30, 95, 30, 88, Q(-.6), .6, 0); for (const s of [1, -1]) { b.stitch([s * 15, 93, s * 22, 84], .5); b.mark([s * 40, 88, s * 51, 88], .8, Q(-.6), .8, .05, .05) } b.box(-58, 92.8, 58, 97.2, '#2d211b'); b.fade(-58, 97.2, 58, 95, '#7a5a44', .6, 0); for (const x of [-44, -22, 22, 44]) b.box(x - .8, 92, x + .8, 98, Q(-.1)) } })
    paintSandal(b, q.skin, q.shoe, '#2a211c', 2, { dust: .25 }); b.on(F.x2, '#2a2a2e', () => { b.box(0, 14, 10, 40, '#2a2a2e'); b.soft(4, 34, 5, 5, '#6a6a72', .5); b.seam([.8, 15, .8, 37, 9.2, 37, 9.2, 15, .8, 15], '#8d8d92', .35, .9, .9); b.poly([0, 40, 10, 40, 9.4, 27, 5, 24.4, .6, 27], '#3a3a40'); b.seam([.6, 27, 5, 24.4, 9.4, 27], '#0e0e12', .5, .9); b.oval(5, 26.6, .9, 1, q.d); if (q.cut === 1) { b.box(0, 0, 10, 10, '#1b1b20'); b.fade(0, 10, 10, 3, '#4b4b58', .7, 0); b.dabs(14, 0, 0, 10, 10, ['#34343c', '#0e0e12'], 4, .9, .5, 1.5) } })
    swatches(b, ['#808080', '#120d0c', '#c3b27a', '#7d8286', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const warungHead: HeadShape = { wide: 1.1, long: .93, jaw: .96, skull: .96, chinW: .95, chinZ: -.25, chinY: .1, cheek: 1.9, bone: .35, brow: -.6, noseW: 1.04, noseZ: -.8, noseY: .1, eyes: 1.06, eye: 1.08, tilt: .15, mouth: 1.12, lips: 1.3, smile: 1.1 }
const bib = new Frame(F.sq.r, -22, 22, 56, 130), hem = new Frame(F.low.r, -58, 58, 46, 100), drape = new Frame(F.x1.r, -58, 58, 116, 156)
export const warung: Recipe = {
  label: 'Ibu warung', note: 'Ingat pesananmu, dan utangmu.', female: true, age: .56, height: [.9, .95], ax: .174, head: 'hijab', outfit: 'gamis',
  group: 'Pasar dan toko', hours: [[4.5, 21]], places: ['toko', 'pasar', 'jalan'], brave: .6, keeps: ['nasi', 'kopi', 'gorengan', 'jahe', 'roti', 'kelontong', 'susu'], share: .05, air: AIR.warung,
  paints: [{ skin: '#c78f66', hair: '#1a1412', a: '#94457a', b: '#e5ac44', c: '#39424f', d: '#3d8a63', shoe: '#c9452f', print: 0, cut: 0 }],
  more: { skin: ['#c78f66', '#b37c54', '#d39f77', '#a26d48'], hair: ['#1a1412'], a: ['#8a3f6d', '#2f6f86', '#b5533a', '#4d6a3c', '#5a4a8a'], b: ['#e2a63a', '#e9d9c0', '#3f7f7a', '#d0607a', '#33405c'], c: ['#39424f', '#4a3a34', '#2d2d33'], d: ['#3d8a63', '#c9402f', '#2f62a0', '#d98a2c'], shoe: ['#c9452f', '#2f74a8', '#3a3a3e'], prints: 3, cuts: 2 },
  style: { stride: .92, arms: .95, sway: 1.55, stoop: 2, wide: .014, bounce: .95, toe: 8, crouch: 0 }, extra: SKIRT, hang: hangSkirt,
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(alike(warungHead, q)), k = 1 + fat * .05; head(m, L, 0, fat * .4); neck(m, .058)
    // hood: from the edge round the face back over the head, then a soft cape over the shoulders
    cap(m, [
      [[0, .3, 8.9], [4.5, 1.8, 7.3], [7.7, 6.2, 5], [8.5, 11.8, 4.5], [6.9, 16.9, 5.8], [3.6, 19.7, 8.4], [0, 20.5, 9.3]],
      [[0, -.6, 9.3], [5, 1, 7.8], [8.6, 5.8, 5.3], [9.5, 12, 4.7], [7.8, 17.9, 5.9], [4.1, 21, 8.6], [0, 22, 9.6]],
      [[0, -2.4, 5], [6, -1.4, 3.6], [9.8, 5, .6], [10.7, 12.2, 0], [9.2, 19.6, 1], [5.2, 24.4, 3.2], [0, 25.8, 4]],
      [[0, -2.6, -6], [6, -2, -6.4], [9.8, 5, -6.6], [10.4, 12, -6.6], [8.8, 19, -6.2], [4.8, 23.6, -5], [0, 24.9, -4.6]],
      [[0, 2, -11.4], [4.4, 3, -11.2], [7.6, 7, -11], [8, 12, -11], [6.5, 16.8, -10.6], [3.5, 19.9, -10], [0, 20.9, -9.8]]], { pole: true, crease: 50, round: .75, w: p => (p.y < 1.5 ? pair(J.Neck, J.Head, .8) : HEADW), ao: i => [.86, 1, 1, 1, 1][i] })
    trunk(m, ([[1.2, .23, .194, .168, .004], [1.262, .235, .186, .164], [1.335, .228, .164, .152, -.006], [1.398, .202, .134, .13, -.012], [1.442, .142, .116, .112, -.012], [1.486, .1, .102, .096, -.004], [1.525, .088, .094, .092, .004]] as Row[]).map(([y, x, ...r]) => [y, x * k, ...r]), { f: drape, w: drapeAt, round: .72, crease: 46, ao: (i, j) => (i === 0 ? .92 : i > 4 ? .8 : 1), mod(p, i, j) { const f = i === 0 ? 1 : i === 1 ? .55 : i === 2 ? .2 : 0; p.y += f * (j === 7 ? -.075 : j === 6 ? -.062 : j === 5 ? -.03 : j === 3 ? .012 : j < 2 ? -.045 : 0); if (i === 0 && j % 2) p.z += .006 } })
    // tunic: bodice, then a wide skirt to the knee
    trunk(m, grow([[.95, .188, .15, .152], [1.01, .178, .148, .132], [1.08, .176, .15, .126, .002], [1.16, .18, .158, .126, .004], [1.23, .182, .16, .128, .002], [1.3, .172, .14, .124, -.004], [1.37, .16, .108, .114, -.012], [1.42, .12, .08, .094, -.018]], fat, .006 + fat * .014), { round: .75, crease: 50, ao: (i, j) => (j === 3 && i > 3 && i < 7 ? .76 : 1) })
    trunk(m, ([[.47, .23, .178, .19], [.6, .224, .172, .192, -.002], [.72, .222, .168, .194, -.004], [.83, .218, .164, .19, -.004], [.91, .206, .158, .176], [.962, .188, .15, .152]] as Row[]).map(([y, x, a, c, z = 0]) => [y, x * k, a * k, c * k, z]), { f: hem, w: skirtW, round: .75, crease: 50, ao: i => [.85, 1, 1, 1, 1, 1][i], mod(p, i, j) { if (i < 3) { const f = [1, .7, .35][i], w = [0, .012, -.008, .01, -.01, .012, -.008, .006][j]; p.z += w * f * Math.sign(p.z || 1); p.x += w * f * Math.sign(p.x) * .8 } } })
    // at work: apron with bib, waistband and a deep pocket, tied at the back. On the street she leaves it at the stall
    if (q.cut === 0) {
      trunk(m, ([[.58, .232, .184, 0], [.72, .23, .182, 0, -.004], [.83, .226, .178, 0, -.004], [.93, .208, .17, 0], [.995, .186, .16, 0], [1.02, .184, .16, 0], [1.09, .184, .162, 0, .002], [1.15, .186, .162, 0, .004], [1.19, .18, .158, 0, .002]] as Row[]).map(([y, x, a, c, z = 0]) => [y, x * k + .006, a * k + .008 + fat * .006, c, z]), { f: bib, from: 4, to: 7, up: [58, 72, 83, 93, 99.5, 102, 109, 115, 119], w: p => (p.y < .985 ? skirtW(p) : trunkW(p)), round: .7, crease: 46, mod(p, i, j) { if (i > 5 && j === 4) p.x *= .8 } })
      trunk(m, [[.985, .192 * k, .16 * k, .15 * k], [1.03, .19 * k, .162 * k, .146 * k]], { f: new Frame(F.sq.r, -400, 400, 101, 104), from: 0, to: 4, up: [102, 103] })
      for (const s of [1, -1]) { brick(m, v3(s * .038, 1.012, -.158 * k), v3(.032, .018, .01), [J.Spine, 1], { rot: new THREE.Euler(0, 0, s * .35), uv: swatch(2) }); brick(m, v3(s * .024, .93, -.178 * k), v3(.012, .07, .004), [J.Hips, .55, PANEL + 4, .45], { rot: new THREE.Euler(.1, 0, s * .16), uv: swatch(2) }) }
    }
    // the cloth on her shoulder goes everywhere she goes
    if (q.cut === 0) { const P = [[1.15, .206, .012], [1.26, .2, .01], [1.35, .178, .006], [1.425, .125, 0], [1.452, .04, -.002], [1.43, -.06, 0], [1.35, -.142, .006], [1.24, -.178, .01], [1.15, -.186, .012]]; m.loft(P.map(([y, z, o]) => [-.166, -.13, -.092].map((x, j) => v3(x + o * (j - 1), y + (j === 0 ? -.03 : j === 1 ? -.008 : .012) * smooth(1.3, 1.45, y), z + (j === 1 ? .008 * Math.sign(z) : 0)))), { uv: (i, j) => F.x2.at(j * 5, i * 8), w: p => pair(J.Chest, J.ShR, p.y > 1.38 ? .28 : .15), open: true, crease: 40, round: .5 }) }
    const sleeve = thick([[1.418, .02, .03, .03, -.07], [1.402, .05, .056, .062, -.036], [1.364, .068, .072, .078, -.016], [1.3, .071, .076, .078, -.004], [1.2, .067, .07, .072, .002], [1.13, .065, .062, .076, .002], [1.09, .067, .068, .07, .003], [1.06, .065, .067, .067, .003], [1.03, .07, .072, .07, .004], [1.037, .046, .048, .046]], k), fore = thick([[1.08, .051, .055, .053], [1.01, .053, .058, .052, .002], [.95, .046, .05, .046, .001], [.9, .034, .038, .036], [.865, .03, .035, .034]], k)
    const wide = thick([[.62, .088, .095, .094], [.5, .086, .09, .088], [.36, .085, .086, .088], [.2, .086, .088, .09], [.075, .09, .096, .094], [.083, .055, .06, .06]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 9 ? .3 : 1) }); arm(m, s, ax, fore); hand(m, s, ax, 1.12); if (s < 0) for (const y of [.885, .897]) m.loft([.0035, -.0035].map(d => octo(8, s * ax, y + d, -.022, .039, .042, .042)), { uv: swatch(3), w: armW(s, ax), round: .3 }); leg(m, s, wide, { ao: i => (i === 5 ? .3 : 1) }); shoe(m, s, FOOT.map(([z, x, h]) => [z * .94, x * .95, h]), .02, { lip: .007 }) }
  },
  folds(c) {
    c.on(F.torso, () => bodyFolds(c, { w: 103, loose: .9 })); c.on(F.arm, () => { sleeveFolds(c, { cuff: 104 }); for (const [y, k] of [[110.6, 1], [106.8, 1.2]]) c.ridge([-18, y, -6, y - 1.2, 6, y + .6, 18, y - .4], 2.6, k, .45, 0, 0) }); c.on(F.leg, () => legFolds(c, { loose: .8, drop: 1.6, knee: .5, pile: .8 }))
    // skirt: pipes that start small at the waist and open towards the hem
    c.on(F.low, () => { for (const x of [-56, -48, -40, -31, -22, -13, -4, 5, 14, 23, 32, 41, 49]) { const X = (x + 58) / 1.16, l = c.r.range(-1, 1); c.ridge([X, 34, X + l, 18, X + l * 1.8 + c.r.range(-1, 1), -2], 4.6, c.r.range(.8, 1.35), .8, .5, 0) } }, { slack: .5 }); c.on(F.sq, () => { fan(c, 1, 23, [[13, 26], [12, 17]], 2.6, .55); fan(c, 29, 23, [[18, 27], [19, 16]], 2.6, .55); c.ridge([4, 12, 5, 5, 4, -1], 3, .7, .8, .4, 0); c.ridge([25, 13, 24.6, 6, 26, -1], 3, .7, .8, .4, 0) }, { slack: .5 })
    // scarf: bows hanging from the shoulders, falls down the back
    c.on(F.x1, () => { const X = (x: number) => (x + 58) / 1.16, Y = (y: number) => (y - 116) * 1.25, R = (p: number[], w: number, k: number, cut = .55, a = .2, z = .2) => c.ridge(p.map((v, i) => (i % 2 ? Y(v) : X(v))), w, k, cut, a, z); R([-19, 149, -8, 141, 1, 139, 10, 141.6, 20, 149], 6, 1.5, .8); R([-26, 146, -9, 133, 4, 130.4, 16, 135, 27, 144], 7, 1.5, .8); R([-13, 137, -7, 126, -6, 116], 5, 1.1, .8, .4, 0); R([17, 135, 13, 125, 14, 116], 5, 1.1, .8, .4, 0); R([3, 129, 5, 122, 4, 116], 4.4, .9, .8, .4, 0); c.both(s => { for (const [a, d] of [[36, 33], [44, 43], [51, 52], [57, 60]]) R([s * a, 148, s * (a + d) / 2, 134, s * d, 116], 4.6, 1.6, .8, .3, 0) }) }, { slack: .8 })
    c.on(F.hair, () => { for (const [x, d] of [[.7, .4], [1.7, .7], [2.7, .9], [3.7, 1.2], [8.3, -1.2], [9.3, -.9], [10.3, -.7], [11.3, -.4]]) c.ridge([x, .9, x + d * .4, 2.2, x + d, 4], .42, .16, .8, .15, .5) }, { slack: .05 })
  },
  paint(b, q, cl) {
    const c = q.a, H = (t: number) => tone(q.b, t), leaf = tone(q.d, .25), petal = blend('#f4c9a0', c, .12); paintFace(b, shapeHead(alike(warungHead, q)), { skin: q.skin, hair: q.hair, brow: '#33201a', browW: .6, browY: .5, arch: .15, browIn: .3, open: 1, lash: .5, liner: .8, iris: '#4a2a17', lip: '#c2453f', age: .3, smile: .75, blush: .32, frame: 'hood', mole: true, bags: .2, soft: .38 }); paintSkin(b, q.skin, { neck: H(-.4) })
    /** Hand-cut flowers and leaves, one of our own prints. */
    const bloom = (x: number, y: number, k: number) => { if (q.print === 0) { for (let i = 0; i < 5; i++) { const a = i * 1.257 + x; b.oval(x + Math.cos(a) * k, y + Math.sin(a) * k, k * .72, k * .5, petal, .95, a) } b.oval(x, y, k * .5, k * .5, q.b); b.mark([x + k * 1.4, y - k, x + k * 2.6, y - k * 1.9], k * .8, leaf, .9, .4, .4) } else if (q.print === 1) { b.poly([x, y + k * 1.7, x + k, y, x, y - k * 1.7, x - k, y], petal, .9); b.oval(x, y, k * .4, k * .6, c) } else { b.mark([x - k * 1.6, y - k, x, y + k * .5, x + k * 1.6, y - k], k * .6, petal, .85); b.oval(x, y + k * 1.3, k * .35, k * .35, q.b) } }
    const field = (x0: number, y0: number, x1: number, y1: number) => { let i = 0; for (let y = y0; y < y1; y += 8.5, i++) for (let x = x0 + (i % 2) * 5; x < x1; x += 10) bloom(x + b.r.range(-1.2, 1.2), y + b.r.range(-1.2, 1.2), b.r.range(1.2, 1.7)) }
    paintTop(b, c, cl, { under: () => field(-58, 78, 58, 152) }); paintArm(b, c, cl, { hem: 103.5, skin: q.skin, strong: 1, under: () => field(-17, 100, 17, 148) })
    b.on(hem, c, () => { const T = (t: number) => tone(c, t); b.wash(8, -58, 46, 58, 98, [T(.2), T(-.2), blend(c, '#ffb070', .2)], 14, .35); field(-58, 47, 58, 98); b.fade(-58, 100, 58, 86, T(-.5), .5, 0); b.drape(cl, 1, c); b.box(-58, 46, 58, 49, T(-.3), .6); b.box(-58, 49, 58, 50.6, q.b, .9); b.seam([-58, 48.8, 58, 48.8], T(-.7), .5, .5) })
    // scarf: soft folds falling from under the chin
    b.on(F.hair, q.b, () => { b.wash(8, 0, 0, 12, 5, [H(.3), H(-.15)], 1.6, .4); b.fade(0, 1.4, 12, 3, H(.5), 0, .3); b.drape(cl, .65, blend(q.b, '#ff9a4a', .25)); b.fade(0, 0, 12, .8, H(-.5), .75, 0); b.seam([0, .95, 12, .95], H(-.5), .12, .5); b.seam([0, 1.07, 12, 1.07], H(.5), .12, .5) })
    b.on(drape, q.b, () => { b.wash(8, -58, 116, 58, 154, [H(.3), H(-.18), blend(q.b, '#d9703a', .3)], 12, .35); b.fade(-58, 134, 58, 150, H(.5), 0, .3); b.drape(cl, .52, blend(q.b, '#ff9a4a', .25), 1.5); b.fade(-58, 156, 58, 147, H(-.6), .8, 0); b.box(-58, 116, 58, 119, H(-.2), .5); b.seam([-58, 119.4, 58, 119.4], H(.5), .5, .7); b.oval(0, 143, 1.2, 1.3, '#f6efdc'); b.oval(0, 143, .6, .65, q.d) })
    const A = q.d, P = (t: number) => tone(A, t); b.on(bib, A, () => { b.wash(8, -22, 56, 22, 130, [P(.25), P(-.2)], 10, .4); for (let x = -21; x < 22; x += 5.2) b.box(x, 56, x + 1.5, 130, P(.42), .55); b.fade(-22, 130, 22, 114, P(-.6), .55, 0); b.soft(0, 88, 14, 9, P(.4), .35); b.box(-13, 66, 13, 84, P(-.1)); for (let y = 68; y < 84; y += 5.2) b.box(-13, y, 13, y + 1.5, P(.42), .55); b.fade(-13, 84, 13, 79, P(-.7), .6, 0); b.stitch([-13, 84, -13, 66, 13, 66, 13, 84], .6, '#f2ead6'); b.stitch([0, 84, 0, 66], .5); b.box(-13, 83, 13, 85, '#f2ead6', .9); b.box(-22, 100.5, 22, 104.5, P(-.25)); b.drape(cl, 1, A); for (const [x, y, r] of [[-7, 90, 2.2], [9, 108, 1.4], [5, 73, 1.8], [-15, 70, 1.2]]) b.soft(x, y, r * 1.6, r, '#5a3418', .55); b.stitch([-21, 58.4, 21, 58.4], .6, '#f2ead6') })
    paintTrousers(b, q.c, cl, { wear: .15, dust: .2 }); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.45), 2, { thong: true, dust: .25 }); b.on(F.x2, '#efe6d2', () => { for (let x = 0; x < 10; x += 2.6) b.box(x, 0, x + .9, 70, '#c9402f', .8); for (let y = 0; y < 70; y += 6) b.box(0, y, 10, y + 2, '#c9402f', .5); b.fade(0, 0, 10, 14, '#6a4a34', .4, 0); b.fade(0, 70, 10, 52, '#6a4a34', .4, 0); b.haze([3, 4, 3.6, 30, 3, 62], 1.6, '#6a4a44', .5); b.haze([7, 8, 6.6, 34, 7.2, 60], 1.4, '#6a4a44', .45) })
    swatches(b, ['#808080', '#120d0c', P(-.05), '#e0b04a', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const wisataHead: HeadShape = { wide: 1.03, long: .93, jaw: .8, skull: 1.01, chinW: .8, chinZ: 0, chinY: .2, cheek: 1, bone: .3, brow: -.9, noseW: .84, noseZ: -1.1, noseY: .5, eyes: 1.12, eye: 1.16, tilt: .22, mouth: .9, lips: 1.25, smile: .35 }
/** Down jacket: every row of stitches pulls the cloth in, every chamber swells out again. */
const puff = (rows: Row[], out: number): Row[] => rows.flatMap((r, i) => { if (i === rows.length - 1) return [r]; const n = rows[i + 1], m = r.map((v, e) => (v + (n[e] ?? 0)) / 2); return [r, [m[0] - .004, m[1] + out, m[2] + out, m[3] + out, ...m.slice(4)]] })
const [gx0, gy0, gx1, gy1] = F.x1.r, roll = new Frame([gx0, gy0, gx0 + 62, gy1], 0, 100, 0, 50), gadget = new Frame([gx0 + 66, gy0, gx1, gy1], 0, 40, 0, 26)
/** Where the stitches of the jacket run. */
const DOWN = [87.2, 97, 107.2, 117.5, 128, 140], DOWN_ARM = [89, 99.5, 111.5, 123, 133, 140]
export const wisata: Recipe = {
  label: 'Turis healing', note: 'Pulang dua hari lagi, lelahnya ikut pulang.', female: true, age: .22, height: [.92, .98], ax: .163, head: 'long', outfit: 'jacket',
  group: 'Pendatang', hours: [[8, 22.5]], places: ['alun-alun', 'wisata', 'kafe', 'lereng', 'jalan'], brave: .2, keeps: [], share: .08, air: AIR.wisata,
  paints: [{ skin: '#dcab84', hair: '#3a2219', a: '#f0a99a', b: '#f4ead4', c: '#8fa7b8', d: '#5d8f86', shoe: '#f6f3ea', print: 0, cut: 0 }],
  more: { skin: ['#dcab84', '#c9956c', '#e5bb97', '#b27e57'], hair: ['#3a2219', '#17110f', '#5b3520', '#7a4a2a'], a: ['#f0b3a6', '#a9c4a0', '#b7a6d8', '#f1d58a', '#8fbcd6', '#e9e2d2'], b: ['#f4ead4', '#d9cdb8', '#c9d6c4'], c: ['#8fa7b8', '#2e3138', '#d8cbb0', '#5a6f86'], d: ['#5d8f86', '#c8664a', '#6d5a9a'], shoe: ['#f6f3ea', '#e9dcc8', '#dfe6ea'], prints: 3, cuts: 2 },
  style: { stride: .96, arms: .9, sway: 1.35, stoop: 2, wide: -.012, bounce: 1.15, toe: 4, crouch: 0 }, extra: [[J.Chest, .12, 1.45, -.02], [J.HaR, -.163, .8, .02]], hang: hangBag,
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(alike(wisataHead, q)), k = 1 + fat * .05; head(m, L, q.cut === 0 ? 0 : .5, fat); neck(m, .047)
    // hair to the shoulders: a curtain behind, two locks in front
    const nape = (p: V3): W4 => (p.y > CHIN_Y + .04 ? HEADW : pair(J.Head, J.Chest, smooth(CHIN_Y + .04, CHIN_Y - .08, p.y))); if (q.cut === 0) {
      cap(m, [
        [[0, -15.2, -20.4], [5.8, -14, -19.8], [11, -9.4, -16.8], [13.6, -4.4, -6], [12.8, -4.6, 3.2], [10.4, -8.4, 9.4], [8, -9.4, 10.8]],
        [[0, -4.4, -16.4], [6.9, -4.2, -15.6], [11.8, -3, -10.4], [12.4, -.8, -1.8], [11.6, -.4, 3.4], [10, -.8, 7.6], [8.2, -.6, 8]],
        [[0, 5, -13.2], [6.6, 5, -11.8], [10.2, 5.6, -6.6], [10.4, 7, -.4], [9.8, 7.6, 3.6], [8.8, 8, 6], [7.8, 8.2, 5.8]],
        [[0, 14, -12], [6.2, 14, -10.4], [9.4, 14.4, -5.4], [9.5, 15, 0], [8.8, 15.4, 3.8], [7.4, 16, 6.8], [6.4, 16.2, 7]],
        [[0, 20, -10], [5.4, 20, -8.8], [8.4, 20, -4.4], [8.6, 20, 0], [7.6, 20, 4], [5, 20.4, 7.8], [3.2, 20.6, 8.6]]], { open: true, crease: 46, round: .65, w: nape, ao: i => [.85, 1, 1, .9, .7][i] })
      const f = new Frame(F.x2.r, 0, 12, 0, 40); cap(m, [hoop(14.6, 13.4, 15.6, 14.6, .4, 1.2), hoop(15.6, 13.2, 15.4, 14.4, .4, 1.2), hoop(19.2, 9.6, 11, 11.4, .2, .4), hoop(20.2, 9.4, 10.8, 11.2, .2, .4), hoop(26, 8.4, 9.6, 10, 0), hoop(27, 7.2, 8.2, 8.6, 0)], { f, pole: true, crease: 34, round: .5, ao: i => [.7, 1, .92, 1, 1, 1][i] })
    } else {
      cap(m, [
        [[0, 3.6, -7.4], [5.6, 4.4, -5.8], [7.9, 10.6, -2.6], [8.3, 14.6, 1.6], [7.2, 17.8, 4.8], [4, 19.2, 7.9], [0, 19, 9.1]], [[0, 3.6, -9], [6.2, 4.4, -7.4], [8.8, 10.2, -3.8], [8.9, 14.4, 1], [7.7, 19.4, 4.6], [4.3, 21.4, 7.9], [0, 21.2, 9.4]],
        [[0, 10, -11.6], [6.2, 10.6, -9.4], [9.2, 14.6, -5], [8.9, 19, -1.4], [7.2, 23.4, 1.6], [4, 25.4, 4.6], [0, 25, 5.4]], [[0, 18, -11.4], [4.6, 18.4, -9.8], [7.2, 20, -6], [6.8, 22.8, -3.2], [4.8, 25.2, -1], [2.4, 26.4, .6], [0, 26.4, .8]]], { pole: true, crease: 36, round: .5 })
      cap(m, [hoop(23, 2, 2, 2, -8.6), hoop(25, 5, 4.6, 5, -8.8), hoop(28.4, 5.4, 5, 5.2, -9), hoop(31, 3, 2.8, 3, -9)], { pole: true, crease: 40, round: .5 })
    }
    const coat = puff([[.872, .187, .136, .148], [.97, .187, .143, .149], [1.072, .188, .15, .147], [1.175, .192, .152, .149, -.001], [1.28, .189, .141, .148, -.006], [1.37, .166, .112, .128, -.014], [1.432, .118, .084, .1, -.018]], .013)
    trunk(m, grow([[.866, .16, .115, .125], ...coat], fat, .004 + fat * .008), { round: .8, crease: 40, up: [87.2, ...coat.map(r => r[0] * 100 + (r[0] > 1.37 ? 3 : 0))], ao: (i, j) => (i === 0 ? .45 : (i % 2 ? .84 : 1.03) * (j === 3 && i > 4 && i < 11 ? .8 : 1)) })
    // stand-up collar, soft like a pillow
    m.loft([[1.436, .094, .076, .086], [1.462, .112, .094, .104], [1.5, .11, .096, .1], [1.516, .094, .084, .086], [1.49, .074, .07, .068]].map(([y, x, a, c], i) => octo(10, 0, y, -.012, x * k, a, c, .74).map((p, j) => { if (j === 5 && i > 1) p.y -= .03; return p })), { uv: (i, j) => roll.at(j * 10, i * 12.5), w: () => pair(J.Chest, J.Neck, .5), round: .7, crease: 45, ao: i => [.8, 1, 1, .95, .5][i] })
    seat(m, [[.905, .166, .108, .136], [.935, .164, .112, .134]], fat)
    const sleeve = thick(puff([[1.4, .05, .056, .064, -.032], [1.33, .07, .076, .08, -.008], [1.23, .07, .073, .078, .002], [1.115, .067, .068, .073, .003], [.995, .06, .066, .062, .003], [.89, .046, .049, .047]], .0125), k), jeans = thick([[.9, .074, .1, .112, .002], [.82, .09, .114, .124, .002], [.75, .09, .108, .116], [.65, .084, .098, .1], [.54, .078, .088, .082], [.47, .077, .082, .078], [.35, .08, .078, .084], [.2, .084, .084, .088], [.105, .088, .092, .092], [.112, .055, .06, .06]], k)
    for (const s of [1, -1]) {
      arm(m, s, ax, [[1.424, .02, .03, .03, -.07], ...sleeve, [.862, .042, .044, .042], [.868, .028, .03, .028]], { round: .8, crease: 40, ao: i => (i === 13 ? .3 : i === 0 || i % 2 ? .86 : 1.03) }); hand(m, s, ax, 1.02); leg(m, s, jeans, { ao: i => (i === 9 ? .3 : 1) })
      shoe(m, s, [[-.092, .032, .088, 0, .008], [-.064, .046, .112], [0, .047, .118], [.066, .05, .098], [.132, .054, .074], [.182, .047, .062, 0, .004], [.206, .026, .046, 0, .012]].map(([z, x, h, d = 0, l = 0]) => [z * .95, x * .95, h, d, l]), .036, { lip: .006 })
    }
    // cotton bag on the left shoulder, phone in the right hand
    const w: W4 = [PANEL, 1], bx = .232 * k, sack = (y: number, a: number, c: number) => [v3(bx - a, y, -c), v3(bx + a * .8, y, -c * .9), v3(bx + a, y, 0), v3(bx + a * .8, y, c * .9), v3(bx - a, y, c)]; const tote = new Frame(F.sq.r, 0, 30, 0, 36)
    m.loft([sack(.7, .02, .15), sack(.72, .036, .165), sack(.88, .034, .165), sack(1.01, .018, .158), sack(1.0, .008, .148)].map(r => r.map(p => p.add(v3(0, 0, -.03)))), { uv: (i, j) => tote.at([30, 27, 15, 3, 0][j] ?? 1, [0, 3, 20, 34, 36][i]), w: () => w, round: .4, crease: 34, a: tote.at(15, 1), ao: i => [.7, .9, 1, 1, .5][i] })
    for (const z of [.055, -.1]) m.loft([[1.0, bx], [1.16, .222 * k], [1.32, .19 * k], [1.425, .13 * k], [1.456, .112 * k]].map(([y, x], i) => { const zz = lerp(z, -.02 + Math.sign(z) * .012, smooth(0, 4, i)) + Math.sign(z) * [0, .05, .066, .04, 0][i]; return [v3(x, y, zz - .013), v3(x + .006, y + .004, zz), v3(x, y, zz + .013)] }), { uv: (i, j) => tote.at(1 + j * .8, 4 + i * 5), w: p => pair(PANEL, J.Chest, smooth(1.2, 1.42, p.y)), open: true, round: .4 })
    brick(m, v3(-ax + .03, .775, .034), v3(.0055, .078, .037), [PANEL + 1, 1], { rot: new THREE.Euler(1.98, 1.09, .9), uv: (f, x, y) => gadget.at(f === 3 ? 1 + x * 18 : f === 2 ? 21 + x * 18 : 20, f === 2 || f === 3 ? 1 + y * 24 : 25) })
  },
  folds(c) {
    const pucker = (ys: number[], x0: number, x1: number) => { for (const y of ys) for (let x = x0 + c.r.range(0, 4); x < x1; x += c.r.range(4, 9)) { c.ridge([x, y + .3, x + c.r.range(-1, 1), y + c.r.range(3, 5)], 1.6, .4, .8, .1, .6); c.ridge([x + 2, y - .3, x + 2 + c.r.range(-1, 1), y - c.r.range(2, 4)], 1.5, .35, .8, .1, .6) } }
    c.on(F.torso, () => { c.quilt(DOWN, 2.3); pucker(DOWN.slice(1), -58, 58); c.both(s => { c.bump(s * 30, 128, 6, 26, -1.1); fan(c, s * 30, 129, [[s * 14, 125], [s * 46, 126]], 3, .8) }) }, { slack: .5, crisp: .45 }); c.on(F.arm, () => { c.quilt(DOWN_ARM, 2.1); pucker(DOWN_ARM.slice(1), -17, 17); fan(c, -13, 112, [[2, 118], [3, 107]], 2.8, .9) }, { slack: .5, crisp: .45 }); c.on(F.leg, () => legFolds(c, { loose: .9, drop: 1.4, knee: .8, pile: 1.2 })); seatFolds(c); c.on(F.sq, () => { fan(c, 1, 33, [[8, 20], [13, 25]], 2.6, .4, -.5); fan(c, 29, 33, [[22, 20], [17, 25]], 2.6, .4, -.5); c.ridge([2, 5, 14, 3, 28, 5.4], 3, .5) }, { slack: .4 })
  },
  paint(b, q, cl) {
    const c = q.a, T = (t: number) => tone(c, t); paintFace(b, shapeHead(alike(wisataHead, q)), { skin: q.skin, hair: q.hair, brow: blend(q.hair, q.skin, .12), browW: .55, browY: .55, arch: .1, browIn: .3, open: 1.02, iris: '#5c3520', lash: .5, liner: .7, lip: '#d4605a', blush: .36, smile: .25, soft: .42, frame: q.cut === 0 ? 'hood' : undefined }); paintSkin(b, q.skin, { nail: '#d9665c', neck: T(-.5) }); paintHair(b, q.hair, .3, 60)
    // chambers: lit on top, dark in the seam, puckered along the thread
    const thread = (x0: number, x1: number, ys: number[]) => { for (const y of ys) { b.seam([x0, y, x1, y], T(-.5), .7, .7); b.seam([x0, y + .9, x1, y + .9], T(.7), .5, .5) } }, warm = blend(c, '#ff8f6a', .35)
    b.on(F.torso, c, () => { b.wash(12, -58, 80, 58, 154, [T(.3), warm, blend(c, '#a87ac0', .25)], 14, .35); b.fade(-58, 154, 58, 134, LIT, .3, 0); b.fade(-58, 104, 58, 80, T(-.45), 0, .4); b.drape(cl, 1, c, 1.2); thread(-58, 58, DOWN); for (const s of [1, -1]) { b.soft(s * 30, 122, 6, 24, T(-.65), .5); b.mark([s * 22, 105, s * 17, 94], 2, T(-.75), .9, .06, .06); b.haze([s * 23.4, 105.6, s * 18.4, 94.6], 1, T(.7), .7) } b.box(-1.9, 76, 1.9, 154, T(-.25)); b.seam([0, 76, 0, 154], '#f6f0e0', 1.2, 1, .9); b.seam([2.1, 76, 2.1, 154], T(-.65), .5, .7); b.seam([-2.1, 76, -2.1, 154], T(-.65), .5, .7); b.poly([-1.1, 141, 1.1, 141, .9, 135, -.9, 135], q.d); b.box(-58, 87.4, 58, 89.6, T(-.45), .8); b.box(9, 128.6, 15.5, 132.4, q.d); b.mark([10, 129.8, 11.8, 131.6, 14.6, 129.6], .6, '#f6f0e0', .95) })
    b.on(F.arm, c, () => { b.wash(6, -17, 88, 17, 148, [T(.3), warm], 9, .35); b.soft(0, 141, 12, 9, LIT, .35); b.drape(cl, 1, c, 1.2); thread(-17, 17, DOWN_ARM); for (const s of [1, -1]) b.fade(s * 17, 0, s * 10, 148, T(-.65), .55, 0, true); b.box(-17, 82, 17, 88.2, T(-.3)); for (let x = -16; x < 17; x += 1.8) b.seam([x, 82, x, 88], T(-.6), .5, .5) })
    b.on(roll, c, () => { b.fade(0, 0, 100, 25, T(-.35), .5, 0); b.fade(0, 40, 100, 20, T(.5), .5, 0); b.seam([0, 12.5, 100, 12.5], T(-.45), 1.6, .7); for (let x = 4; x < 100; x += 11) b.haze([x, 13, x + 1, 24], 2.4, T(-.4), .5); b.box(47, 0, 53, 50, T(-.2)); b.seam([50, 0, 50, 40], '#f6f0e0', 2, 1, 1.4) })
    b.on(gadget, '#20222a', () => { b.box(2, 2, 18, 24, '#dfeff4'); b.box(2, 13, 18, 24, '#79b8d6'); b.poly([2, 13, 7, 20, 11, 15, 14, 18, 18, 13], '#4d8a63'); b.oval(14, 21, 1.4, 1.2, '#ffe08a'); b.box(4, 8, 16, 9.4, '#93a5ad'); b.box(4, 5, 12, 6.2, '#c0594a'); b.box(20, 0, 40, 26, q.d); b.oval(24.4, 21.6, 1.7, 1.5, '#101216'); b.oval(24.4, 17.4, 1.7, 1.5, '#101216'); b.oval(31, 9, 4.4, 4, '#f6f0e0'); b.oval(29.6, 10, .8, .8, '#20222a'); b.oval(32.4, 10, .8, .8, '#20222a'); b.mark([28.6, 7.6, 31, 6.4, 33.4, 7.6], .7, '#20222a') })
    paintTrousers(b, q.c, cl, { denim: true, wear: .55 }); paintSeat(b, q.c, cl, { wear: .55, denim: true })
    paintShoe(b, q.shoe, '#fbf8f0', { hs: 3.6, laces: '#e4ddcc', band: q.d, toe: tone(q.shoe, -.08) })
    b.on(F.sq, q.b, () => { const B = (t: number) => tone(q.b, t); b.dabs(16, 0, 0, 30, 36, [B(.3), B(-.12)], 10, 3, .25, 1.5); b.fade(0, 0, 30, 8, B(-.4), .5, 0); b.fade(0, 36, 30, 29, B(-.3), .4, 0); b.stitch([0, 32, 30, 32], .4, q.d); const x = 15; b.oval(x, 22, 4.6, 4.6, blend('#f0a35a', q.b, .1)); b.poly([x - 9, 16, x - 3.4, 23, x - .6, 19.6, x + 3, 24.4, x + 9.4, 16], q.d); b.poly([x - 3.4, 23, x - 1.8, 21.2, x - 3.6, 20.6, x - 4.8, 21.3], q.b); b.text('butuh libur', x, 13, 3.6, tone(q.d, -.3)); b.text('dari liburan', x, 9.2, 3.6, tone(q.d, -.3)); b.drape(cl, .9) })
    b.on(F.x2, q.b, () => { const B = (t: number) => tone(q.b, t); b.dabs(16, 0, 0, 10, 70, [B(.25), B(-.16)], 12, 1.6, .25, .1); for (let y = 6; y < 22; y += 4.4) b.seam([0, y, 10, y], B(-.35), .5, .6); b.box(0, 27, 10, 36, q.d, .95); b.fade(0, 37, 10, 30, B(-.6), .5, 0); b.fade(0, 58, 10, 40, B(.4), .4, 0) })
    swatches(b, ['#808080', '#120d0c', q.d, '#e0b04a', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const ojolHead: HeadShape = { wide: 1.05, long: .99, jaw: 1, skull: 1, chinW: 1.12, chinZ: .4, cheek: .1, bone: 1, brow: .45, noseW: 1.2, noseZ: .2, eyes: 1.02, eye: .98, tilt: .05, mouth: 1.1, lips: 1.1, hollow: .3, smile: .3 }
/**
 * SIPUT, the ride company of Steenberg ("pelan asal sampai"): a snail shell with a road for a spiral. Plum, cream and lagoon blue.
 */
function siput(b: Brush, x: number, y: number, k: number, ink: string, road: string, glow: string) {
  const p = (q: number[]) => q.map((v, i) => (i % 2 ? y : x) + v * k); b.poly(p([-5.6, -3, 5, -3, 7, -1.6, 7.4, .8, 6.4, 2.8, 6.8, 4.6, 6, 4.8, 5.2, 3, 4.4, 1, 3.4, -1.2, -5.6, -1.6]), ink); b.oval(x - .6 * k, y + .9 * k, 4.3 * k, 4.2 * k, glow)
  const q: number[] = []; for (let i = 0; i <= 15; i++) { const a = i * .62 + 5.4, r = lerp(3.5, .5, i / 15); q.push(-.6 + Math.cos(a) * r, .9 + Math.sin(a) * r) } b.mark(p(q), 1.05 * k, ink, 1, 0, .1); b.seam(p(q), road, .28 * k, 1, .5 * k); for (const [u, l] of [[1.8, 3.4], [.4, 4.6], [-1, 3.2]]) b.mark(p([-6 - l, u, -5.6, u]), .6 * k, ink, 1, .4, .05)
}
const [hx0, hy0, hx1, hy1] = F.hair.r, slim = new Frame([hx0, hy0, hx0 + 50, hy1], -58, 58, 72, 100), shell = new Frame([hx0 + 54, hy0, hx1, hy0 + 58], -5.4, 5.4, -5.4, 5.4), glass = new Frame(F.sq.r, 0, 10, 0, 20)
export const ojol: Recipe = {
  label: 'Abang Siput', note: 'Pelan asal sampai. Biasanya hujan duluan.', female: false, age: .46, height: [.95, 1.0], ax: .19, head: 'short', outfit: 'jacket',
  group: 'Jalanan', hours: [[5.5, 24]], places: ['jalan', 'terminal', 'alun-alun', 'toko'], brave: .65, keeps: [], share: .05, headScale: 1.09, air: AIR.ojol,
  paints: [{ skin: '#b07850', hair: '#1a1512', a: '#7c2558', b: '#f3e7cb', c: '#30343d', d: '#37b3b4', shoe: '#3b3d45', print: 0, cut: 0 }],
  // the uniform stays the same for everybody: only the rider, trousers and shoes change
  more: { skin: ['#b07850', '#9e6942', '#bf885d', '#8d5c3b'], hair: ['#1a1512', '#4d4743'], a: ['#7c2558'], b: ['#f3e7cb'], c: ['#30343d', '#4a5a70', '#5d5444', '#23242a'], d: ['#37b3b4'], shoe: ['#3b3d45', '#7a4b30', '#c9c4b6'], prints: 1, cuts: 2 },
  style: { stride: 1, arms: 1, sway: 1.15, stoop: 5, wide: .02, bounce: 1, toe: 12, crouch: .003 },
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(alike(ojolHead, q)), k = 1 + fat * .05, lid = new Frame(F.low.r, 0, 12, 0, 5); head(m, L, 0, fat * .6); neck(m, .062)
    // open helmet: dark lining, round shell, visor pushed up, strap under the chin
    cap(m, [
      [[0, 4.6, -9], [6.4, 4.8, -7.6], [8.2, 4.4, -2.4], [8.5, 5.2, 3], [8.6, 11.6, 4.8], [7.2, 17.4, 7], [0, 19.4, 10.6]].map(p => p as P3),
      [[0, 3.6, -11.6], [7.6, 3.8, -9.8], [10.4, 3.4, -3], [10.6, 4.2, 4], [10.3, 11.4, 6.2], [8.4, 18.6, 8.8], [0, 20.6, 12.4]],
      [[0, 7.6, -13.4], [8.6, 8, -10.8], [12, 9, -3.6], [12.2, 12, 1.6], [11, 18.8, 4.4], [7.4, 24, 8.2], [0, 24.8, 10.8]],
      [[0, 16.6, -13.4], [7.8, 17, -10.8], [11.4, 18, -4.4], [11, 21.4, -.4], [9.2, 25.4, 2.2], [5.4, 28, 4.8], [0, 28.6, 5.8]],
      [[0, 24, -9.8], [4.8, 24.4, -8.2], [7.4, 25.6, -4.4], [7, 27.6, -2], [5.4, 29.4, -.4], [2.8, 30.4, .8], [0, 30.6, 1.2]]], { f: lid, pole: true, crease: 46, round: .8, ao: i => [.45, .9, 1, 1, 1][i] })
    if (q.cut === 0) { const P: P3[][] = [[[11.6, 20.8, 4.6], [8.6, 22.8, 10.6], [0, 24.2, 14]], [[11.3, 25, 2.8], [8, 27.8, 8.2], [0, 29.4, 11]], [[9.8, 28, 0], [6.6, 30.8, 4.4], [0, 32.2, 6.6]]]; m.loft(P.map(r => [...r.map(p => hp3(p, 1)), ...r.slice(0, 2).reverse().map(p => hp3(p, -1))]), { uv: (i, j) => glass.at(j * 2.5, i * 10), w: () => HEADW, open: true, round: .8, crease: 60 }); for (const s of [1, -1]) brick(m, hp3([12, 20.4, .6], s), v3(.005, .014, .014), HEADW, { uv: swatch(2) }) }
    for (const s of [1, -1]) m.loft([[10.6, 5], [12.3, 4.5], [12.9, 3]].map(([x, q]) => octo(10, 0, 0, 0, q, q, q, .7071).map(p => hp3([x - (p.x < 0 ? .5 : 0) * (p.x / 5), 10.6 + p.x, -3.2 + p.z], s))), { uv: (i, j) => { const a = (j / 10) * TAU, q = [5, 4.5, 3][i]; return shell.at(Math.cos(a) * q * -s, Math.sin(a) * q) }, w: () => HEADW, b: shell.at(0, 0), round: .5, crease: 40, ao: i => [.6, 1, 1][i] })
    m.loft([[8.8, 5, .5], [7.6, 1.6, 2.6], [4, -1, 6.2], [0, -1.6, 7.6], [-4, -1, 6.2], [-7.6, 1.6, 2.6], [-8.8, 5, .5]].map(([x, y, z]) => [hp3([x, y, z - .9]), hp3([x, y, z + .9])]), { uv: swatch(1), w: () => HEADW, open: true, round: .5 })
    trunk(m, grow([[.845, .16, .12, .13], [.84, .188, .14, .152], [.885, .186, .139, .15], [.93, .175, .135, .142], [1.03, .184, .15, .134], [1.12, .188, .15, .132, .002], [1.21, .194, .146, .14], [1.3, .198, .136, .146, -.006], [1.375, .186, .112, .134, -.012], [1.422, .148, .086, .11, -.018], [1.46, .094, .066, .086, -.02]], fat, .008 + fat * .014), { round: .62, crease: 44, up: [84, 84.4, 88.5, 93, 103, 112, 121, 130, 137.6, 143.4, 149], ao: (i, j) => (i === 0 ? .4 : j === 3 && i > 5 && i < 9 ? .74 : 1) })
    m.loft([[1.442, .088, .072, .084], [1.5, .078, .074, .074], [1.506, .068, .064, .064], [1.46, .066, .06, .062]].map(([y, x, a, c], i) => octo(10, 0, y, -.014, x * k, a, c, .74).map((p, j) => { if (j === 5 && (i === 1 || i === 2)) p.y -= .026; return p })), { uv: (i, j) => F.x1.at(j * 10, i * 16), w: () => pair(J.Chest, J.Neck, .5), round: .55, crease: 40, ao: i => [.8, 1, .9, .5][i] })
    seat(m, [[.905, .17, .114, .134], [.935, .172, .122, .134], [.972, .16, .12, .124]], fat, slim)
    const sleeve = thick([[1.43, .02, .03, .03, -.075], [1.414, .054, .062, .066, -.036], [1.378, .076, .08, .084, -.014], [1.32, .08, .086, .086, -.002], [1.24, .073, .08, .078, .003], [1.165, .066, .068, .072, .002], [1.12, .064, .057, .078, .002], [1.075, .066, .068, .067, .002], [.99, .062, .065, .061, .002], [.915, .051, .053, .051], [.89, .053, .056, .053], [.852, .049, .052, .049], [.858, .033, .036, .034]], k), pants = thick([[.9, .076, .1, .112, .002], [.82, .096, .114, .124, .002], [.75, .096, .11, .116], [.66, .09, .1, .1, .001], [.545, .078, .09, .08], [.49, .076, .082, .076], [.43, .073, .074, .078], [.32, .071, .068, .08], [.18, .067, .068, .074], [.1, .068, .074, .07], [.052, .074, .09, .074, 0, .004], [.06, .05, .056, .05]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 12 ? .3 : 1) }); hand(m, s, ax, 1.12); leg(m, s, pants, { ao: i => (i === 11 ? .3 : 1) }); shoe(m, s, [[-.088, .03, .078], [-.06, .043, .1], [0, .044, .106], [.066, .049, .088], [.134, .052, .064], [.184, .045, .052, 0, .003], [.206, .024, .038, 0, .01]], .028, { lip: .005 }) }
    // bag on a belt: change, rain cover, a snack for the traffic light; the belt itself is painted
    const w: W4 = [J.Hips, .5, J.Spine, .5]; brick(m, v3(.1 * k, .925, .158 * k + fat * .01), v3(.078, .048, .034), w, { rot: new THREE.Euler(0, .42, -.05), taper: .16, uv: (f, x, y) => F.x2.at(f ? 5 : x * 10, f ? 33 : 34 + y * 32) })
  },
  folds(c) { c.on(F.torso, () => bodyFolds(c, { w: 104, loose: .95, squeeze: 1.1 })); c.on(F.arm, () => sleeveFolds(c, { cuff: 90, loose: .95 })); c.on(F.leg, () => legFolds(c, { loose: 1, pile: 1.1, knee: 1.1 })); seatFolds(c, slim) },
  paint(b, q, cl) {
    const c = q.a, T = (t: number) => tone(c, t), ink = tone(c, -.45); paintFace(b, shapeHead(alike(ojolHead, q)), { skin: q.skin, hair: q.hair, brow: '#1b1411', browW: 1.1, browY: .3, browIn: .15, arch: .1, open: .8, lip: blend(q.skin, '#84392f', .5), age: .42, stubble: .14, smile: .7, tache: 'thin', goatee: .7, bags: .8, lash: .4, frame: 'hood', gaunt: .1, soft: .8 }); paintSkin(b, q.skin, { neck: '#20131c', glove: '#2b2c33' })
    paintTop(b, c, cl, {
      k: .95, under: () => {
        // cream yoke with a slanted edge, a thin lagoon line, reflective tape round the body
        b.poly([-58, 154, -58, 128, -30, 122, -14, 130, 0, 127, 14, 130, 30, 122, 58, 128, 58, 154], q.b); b.seam([-58, 126.4, -30, 120.4, -14, 128.4, 0, 125.4, 14, 128.4, 30, 120.4, 58, 126.4], q.d, 2, 1); b.box(-58, 96, 58, 100.4, '#dfe3dc'); b.box(-58, 95, 58, 96, ink); b.box(-58, 100.4, 58, 101.4, ink)
      }, over: () => {
        b.seam([0, 76, 0, 154], ink, 2.2, .9); b.seam([0, 76, 0, 154], '#cfd4cf', .8, 1, .8); siput(b, 13.6, 133.6, .56, c, q.b, q.d); b.box(-18.6, 131, -8, 136, ink); b.text(['BUDI', 'AGUS', 'YONO', 'RIAN', 'EKO', 'DIMAS', 'HERI', 'SLAMET', 'ANDIK', 'WAWAN', 'TOPAN', 'NUR'][q.v % 12], -13.3, 133.5, 3.8, q.b)
        for (const x of [58, -58]) { siput(b, x + .8, 117, 1.55, q.b, c, q.d); b.text('SIPUT', x, 106.6, 7.4, q.b); b.text('pelan asal sampai', x, 134.6, 3.5, c) }
        for (const s of [1, -1]) { b.mark([s * 24, 111, s * 16, 103], 1.4, ink, .95, .06, .06); b.mark([s * 25, 111.8, s * 17, 103.8], .5, T(.5), .7) } b.box(-58, 76, 58, 88.4, T(-.25), .8); for (let x = -57; x < 58; x += 1.9) b.seam([x, 82, x, 88], T(-.6), .5, .5); b.stitch([-58, 88.6, 58, 88.6], .6); b.box(-58, 90.2, 58, 94, '#23242b'); b.seam([-58, 93.6, 58, 93.6], '#565968', .5, .9); b.fade(-58, 90.2, 58, 88, T(-.8), .8, 0)
      } })
    paintArm(b, c, cl, { cuff: T(-.25), cuffAt: 89.5, under: () => { b.poly([-17, 148, -17, 134, 0, 128, 17, 134, 17, 148], q.b); b.seam([-17, 132.6, 0, 126.6, 17, 132.6], q.d, 1.8, 1); b.poly([-2.6, 128, 2.6, 128, 2.2, 89, -2.2, 89], q.b); b.seam([3.2, 128, 2.8, 89], q.d, .8, 1); b.box(-17, 119, 17, 122, '#dfe3dc') } }); b.on(F.x1, q.b, () => { b.fade(0, 0, 100, 30, tone(q.b, -.4), .4, 0); b.box(0, 14, 100, 18, q.d); b.box(47, 0, 53, 50, ink); b.seam([50, 0, 50, 30], '#cfd4cf', 1.4, 1, 1.2) })
    // helmet: plum shell, cream stripe over the top, the mark on both sides, road scratches
    const lid = new Frame(F.low.r, 0, 12, 0, 5), road = tone(q.b, -.1); b.on(lid, c, () => {
      b.wash(9, 0, 0, 12, 5, [T(.22), T(-.2)], 1.8, .4); b.box(5.1, 0, 6.9, 5, q.b); b.box(4.94, 0, 5.1, 5, q.d); b.box(6.9, 0, 7.06, 5, q.d); b.box(-.2, 1, .6, 5, q.b); b.box(11.4, 1, 12.2, 5, q.b); b.box(.6, 1, .72, 5, q.d); b.box(11.28, 1, 11.4, 5, q.d); b.fade(0, 2.2, 12, 4.4, T(.6), 0, .4); b.box(0, 0, 12, .55, '#17131a'); b.box(0, .8, 12, .98, q.b)
      for (let i = 0; i < 16; i++) { const x = b.r.range(0, 12), y = b.r.range(1.2, 4); b.mark([x, y, x + b.r.range(.1, .5), y + b.r.range(-.1, .2)], .035, T(.7), .55) } b.fade(0, 1, 12, 1.9, T(-.6), .5, 0) })
    // the mark of the company as an ear cup: a snail shell with a road for a spiral
    b.on(shell, q.d, () => { b.wash(5, -5, -5, 5, 5, [tone(q.d, .3), tone(q.d, -.25)], 3, .5); const w: number[] = []; for (let i = 0; i <= 24; i++) { const a = i * .5 + 2.2, k = lerp(3.9, .3, i / 24); w.push(Math.cos(a) * k, Math.sin(a) * k) } b.mark(w, 1.1, c, 1, 0, .15); b.seam(w, road, .2, .9, .5); for (let i = 0; i < 40; i++) { const a = i * .16, k = 5; b.oval(Math.cos(a) * k, Math.sin(a) * k, .62, .62, q.b) } b.soft(-1.4, 2.4, 2.4, 1.6, '#ffffff', .35) })
    paintTrousers(b, q.c, cl, { wear: .5, dust: .5, denim: true }); paintSeat(b, q.c, cl, { wear: .5, denim: true }, slim); paintShoe(b, q.shoe, '#d9d4c6', { hs: 2.8, laces: '#d9d4c6', dust: .5, toe: tone(q.shoe, .15) })
    b.on(glass, '#27313d', () => { b.fade(0, 4, 10, 20, '#5f8ea6', 0, .6); b.poly([1.2, 3, 2.4, 3, 4.2, 18, 2.6, 18], '#d9eef2', .45); b.poly([6.9, 3, 7.3, 3, 8.6, 18, 7.9, 18], '#d9eef2', .3); b.box(0, 0, 10, 1.6, '#14171c'); b.seam([0, 2, 10, 2], '#8fb4c2', .3, .6) })
    b.on(F.x2, '#2b2d36', () => { b.box(0, 30, 10, 70, '#2b2d36'); b.wash(5, 0, 32, 10, 68, ['#4a4d5c', '#17181d'], 5, .6); b.box(0, 52, 10, 66, '#363945'); b.seam([0, 52, 10, 52], '#0f1014', .7, .9); b.seam([.6, 58, 9.4, 58], '#b9bdc4', .8, .9, .7); b.box(8.2, 55.6, 8.9, 58, q.d); b.box(1.4, 38, 4, 46, c); b.box(1.7, 41, 3.7, 43, q.b); b.fade(0, 34, 10, 42, '#000000', .5, 0) }); swatches(b, ['#808080', '#17131a', '#2a2730', '#e0b04a', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const anakHead: HeadShape = { wide: .99, long: 1.03, jaw: .86, skull: .98, chinW: .9, chinZ: .35, cheek: -.1, bone: .9, brow: .25, noseW: 1.12, noseZ: .35, noseY: -.1, eyes: 1.08, eye: 1.04, mouth: 1, lips: 1.2, hollow: .8 }
export const tongkrong: Recipe = {
  label: 'Anak tongkrongan', note: 'Otw. Dari tadi juga otw.', female: false, age: .16, height: [.97, 1.03], ax: .166, head: 'side', outfit: 'jacket',
  group: 'Warga', hours: [[15, 2]], places: ['kafe', 'alun-alun', 'jalan', 'taman'], brave: .7, keeps: ['pulsa', 'kopi', 'es'], share: .07, air: AIR.tongkrong,
  paints: [{ skin: '#bd865d', hair: '#15110f', a: '#dc6a34', b: '#efe3c4', c: '#3a4058', d: '#2f62a8', shoe: '#2c62b0', print: 0, cut: 0 }],
  more: { skin: ['#bd865d', '#a8724b', '#cd9a71', '#94623f'], hair: ['#15110f', '#3a2418', '#7a4a22'], a: ['#d2612f', '#3b3e48', '#4f7f6c', '#c9b48a', '#6a4a86', '#2f6f9f'], b: ['#efe3c4', '#1f2128', '#f0c24a'], c: ['#2c2f38', '#5b6a4c', '#6b6252', '#34486a'], d: ['#2b4f8c', '#c23f2c', '#1f2128'], shoe: ['#2c62b0', '#2f8a50', '#c23f2c', '#2a2a2e'], prints: 3, cuts: 2 },
  style: { stride: .97, arms: .7, sway: 1.35, stoop: 15, wide: .004, bounce: 1.2, toe: 9, crouch: .008 },
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(alike(anakHead, q)), k = 1 + fat * .05; head(m, L, 1, fat); neck(m, .047, { back: .04, slope: 1.35 })
    if (q.cut === 0) {
      cap(m, [
        [[0, 4.4, -6.6], [5.4, 5.4, -5.6], [8.2, 10.4, -2.8], [8.2, 13.4, 1.4], [7.2, 19, 4.4], [4.2, 20.8, 7.8], [0, 20.6, 9.2]],
        [[0, 3.4, -8.8], [6.4, 4.6, -7.4], [9.6, 9.4, -3.8], [9.7, 13, 1.4], [8.6, 19.6, 5], [5, 21.8, 8.8], [0, 21.4, 10.6]],
        [[0, 11.4, -12], [7, 12.4, -9.8], [10.6, 16.4, -5], [10.6, 19.4, -.4], [9.6, 23.4, 3.6], [5.6, 25.8, 7.4], [0, 26.2, 8.8]],
        [[0, 19.4, -12.4], [6.2, 20.2, -10], [9.8, 22.6, -5.6], [9.2, 25.4, -1.8], [7.4, 27.8, 1], [4, 29.4, 3.4], [0, 29.8, 4]],
        [[0, 25, -8.8], [3, 25.4, -7.8], [5.2, 26.8, -5.4], [5, 28.2, -3.4], [3.6, 29.4, -1.8], [1.8, 30.2, -.8], [0, 30.4, -.6]]], { pole: true, crease: 26, round: .3, mod(p, i, j) { const u = Math.sin(j * 2.6 + i * 1.9), v = Math.sin(j * 4.1 + i * 2.3); if (i === 1) p.y -= .008 * Math.max(0, u); if (i > 1) { p.x += .006 * v; p.y += .009 * u; p.z += .005 * v } } })
      // fringe in heavy locks, all blown to the same side
      const tuft = (a: P3, b2: P3, tip: P3, top: P3, u: number) => { m.part(26, .15); const p = (q: P3) => m.v(hp3(q), HEADW), i = [p(a), p(b2), p(tip), p(top)], U = [F.hair.at(u, 2.2), F.hair.at(u + .8, 2.2), F.hair.at(u + .4, .7), F.hair.at(u + .4, 3)], c = hp3([lerp(a[0], b2[0], .5), a[1], a[2] - 5]); m.face([i[0], i[1], i[3]], [U[0], U[1], U[3]], c); m.face([i[0], i[2], i[3]], [U[0], U[2], U[3]], c); m.face([i[1], i[2], i[3]], [U[1], U[2], U[3]], c); m.face([i[0], i[1], i[2]], [U[0], U[1], U[2]], hp3([0, 24, 12])) }
      tuft([-8.8, 20.6, 3], [-4, 22, 8.6], [-9.2, 13.2, 6.6], [-7, 25.4, 6.4], 4); tuft([-5.6, 21.8, 8], [.2, 22.6, 10.4], [-6, 14.2, 11], [-3, 26.4, 8.6], 5); tuft([-1.8, 22.2, 10.4], [4.2, 22, 9.6], [-1.9, 16.2, 12.2], [1, 26.6, 9], 6); tuft([2.2, 22, 10], [7.8, 21, 5.8], [2.4, 17.6, 11.8], [4.8, 26, 7.4], 7); tuft([6, 21.4, 7.6], [9.4, 18.4, 1.6], [7.4, 14.2, 7.2], [8.4, 24, 4], 8)
    } else {
      cap(m, [[[0, 5, -7.4], [5.4, 6, -6.2], [7.6, 11, -2.8], [7.85, 15.4, 1.2], [6.6, 18, 4.8], [3.8, 18.6, 8.2], [0, 18.8, 9.6]], [[0, 5, -8.6], [6, 6, -7.2], [8.4, 11, -3.6], [8.4, 15.2, .8], [7.2, 18.4, 5], [4.2, 19, 8.8], [0, 19.2, 10.2]], [[0, 14, -10.8], [6, 14.4, -9], [8.8, 15.4, -4.4], [8.6, 16.6, .4], [7, 19, 4.4], [4, 19.6, 7.6], [0, 19.8, 9]]], { crease: 30, round: .35 })
      cap(m, [hoop(14.6, 9.4, 10.6, 11.6, .2, 3.2), hoop(18.6, 9.7, 11, 11.8, .2, 2.4), hoop(19, 9.1, 10.3, 11.2, .2, 2.4), hoop(25, 7.6, 8.6, 9.4, -.6, .6), hoop(28.6, 4, 4.4, 5, -1.6)], { f: new Frame(F.x2.r, 0, 10, 0, 10), pole: true, crease: 34, round: .55 })
    }
    // hoodie two sizes too big, hood asleep on the back, one deep pocket
    trunk(m, grow([[.81, .16, .118, .124], [.802, .19, .136, .148], [.858, .186, .132, .146], [.93, .19, .141, .147], [1.02, .178, .132, .132], [1.11, .172, .125, .13], [1.2, .171, .123, .136, -.002], [1.29, .172, .116, .139, -.006], [1.365, .166, .102, .13, -.012], [1.412, .13, .08, .106, -.018], [1.45, .084, .062, .084, -.02]], fat), { round: .68, crease: 46, up: [80, 80.6, 86.2, 93, 102, 111, 120, 129, 136.6, 142, 147.6], ao: (i, j) => (i === 0 ? .4 : j === 3 && i > 5 && i < 9 ? .74 : 1) })
    const hood: P3[][] = [[[0, 1.436, -.082], [0, 1.5, -.074], [0, 1.52, -.12], [0, 1.45, -.196], [0, 1.352, -.178]], [[.058, 1.434, -.072], [.06, 1.502, -.062], [.082, 1.518, -.106], [.098, 1.442, -.176], [.08, 1.358, -.166]], [[.082, 1.43, -.03], [.088, 1.492, -.024], [.128, 1.498, -.05], [.146, 1.43, -.106], [.12, 1.376, -.132]], [[.074, 1.42, .03], [.08, 1.466, .036], [.112, 1.462, .034], [.136, 1.42, -.004], [.13, 1.39, -.05]], [[.02, 1.4, .07], [.03, 1.424, .086], [.052, 1.416, .1], [.086, 1.4, .076], [.1, 1.386, .03]]]
    collar(m, hood, F.x1, p => pair(J.Chest, J.Neck, p.z > -.1 ? .35 : .12), .6); const wt = trunkW
    m.part(34, .3); { const P: P3[] = [[-.105, .905, .134], [0, .9, .153], [.105, .905, .134], [.12, .955, .128], [.075, 1.045, .136], [0, 1.05, .147], [-.075, 1.045, .136], [-.12, .955, .128]], i = P.map(([x, y, z]) => { const p = v3(x, y, z); return m.v(p, wt(p)) }), O: P3[] = [[-.112, .9, .118], [0, .894, .136], [.112, .9, .118], [.128, .955, .11], [.08, 1.052, .12], [0, 1.057, .13], [-.08, 1.052, .12], [-.128, .955, .11]], o = O.map(([x, y, z]) => { const p = v3(x, y, z); return m.v(p, wt(p), .7) }), U = (p: P3) => F.torso.at(p[0] * 100, p[1] * 100); m.face(i, P.map(U), v3(0, 1, 0)); for (let e = 0; e < 8; e++) { const n = (e + 1) % 8; m.face([o[e], o[n], i[n], i[e]], [O[e], O[n], P[n], P[e]].map(U), v3(0, .97, .05)) } }
    for (const s of [1, -1]) m.loft([[1.414, .09], [1.33, .128], [1.262, .138], [1.256, .134]].map(([y, z], i) => octo(4, s * (.03 + i * .004), y, z, .0055, .0055, .0055, .7071)), { uv: swatch(3), w: trunkW, round: .3 })
    seat(m, [[.905, .162, .108, .122], [.935, .165, .112, .124], [.972, .15, .11, .115]], fat)
    const sleeve = thick([[1.42, .02, .03, .03, -.07], [1.404, .052, .058, .064, -.036], [1.366, .067, .071, .077, -.016], [1.29, .068, .072, .076, -.004], [1.2, .063, .067, .07, .002], [1.13, .061, .055, .075, .002], [1.08, .064, .067, .067, .003], [.99, .064, .07, .062, .003], [.925, .059, .065, .057, .002], [.895, .046, .05, .046], [.848, .043, .047, .043], [.854, .029, .032, .03]], k)
    const short = thick([[.9, .07, .096, .106, 0], [.8, .088, .106, .116, 0], [.7, .1, .11, .116, .004], [.58, .102, .108, .108, .004], [.47, .104, .112, .11, .006], [.445, .104, .112, .11, .006], [.46, .06, .064, .064]], k), shin = thick([[.56, .051, .055, .051], [.505, .05, .058, .046], [.45, .046, .049, .05], [.37, .047, .043, .06], [.27, .039, .037, .05], [.16, .031, .032, .036], [.09, .032, .036, .038], [.055, .034, .046, .04]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 11 ? .3 : 1) }); hand(m, s, ax, 1.06); leg(m, s, short, { ao: i => (i === 6 ? .3 : 1) }); leg(m, s, shin, { f: F.leg }); shoe(m, s, FOOT, .022, { lip: .008 }) }
  },
  folds(c) {
    c.on(F.torso, () => { bodyFolds(c, { w: 94, loose: 1.3, squeeze: 1.1 }); c.both(s => c.ridge([s * 12, 105, s * 9, 99, s * 12, 92], 2.6, .5, .8)) }); c.on(F.arm, () => { sleeveFolds(c, { cuff: 90, loose: 1.3 }); c.ridge([-14, 94.6, -2, 92.8, 12, 94], 2.8, 1.1, .5, .2, .2) })
    // wide shorts, then bare shins on the same strip
    c.on(F.leg, () => { fan(c, 15, 79, [[-6, 84], [-9, 72], [-2, 60]], 3.8, .9, 1.6); fan(c, 15, 77, [[33, 74], [28, 62]], 3.6, .8, 1.4); c.ridge([-12, 72, -9, 58, -11, 44], 4.4, .9, .8, .3, 0); c.ridge([4, 66, 6, 55, 4, 44], 4.4, .9, .8, .4, 0); c.ridge([20, 66, 23, 54, 21, 44], 4.4, .9, .8, .3, 0); c.bump(0, 40, 6, 4, .5); c.ridge([.5, 37, .8, 24, .4, 12], 3.4, .5, .8, .2, .3); c.bump(27, 31, 9, 12, .8) }, { slack: .3 }); seatFolds(c)
    c.on(F.x1, () => { for (const x of [14, 30, 50, 70, 86]) c.ridge([x, 34, x + (50 - x) * .14, 18, x + (50 - x) * .24, 2], 6, 1.8, .8, .2, .2); c.ridge([4, 30, 30, 25, 50, 24, 70, 25, 96, 30], 6, 1.6) }, { slack: 1 })
  },
  paint(b, q, cl) {
    const c = q.a, T = (t: number) => tone(c, t); paintFace(b, shapeHead(alike(anakHead, q)), { skin: q.skin, hair: q.hair, brow: tone(q.hair, -.2), browW: 1, browIn: .3, browY: .1, open: .78, lip: blend(q.skin, '#93443a', .5), tache: 'fuzz', lash: .44, bags: .3, burn: 2.2, soft: .85, gaunt: .5 }); paintSkin(b, q.skin); paintHair(b, q.hair, .26); if (q.cut === 0) { b.c.save(); b.on(new Frame(F.hair.r, 0, 12, 0, 5), 'rgba(0,0,0,0)', () => { b.fade(3.6, .4, 9.2, 1.7, '#b8793a', .85, 0) }); b.c.restore() }
    paintTop(b, c, cl, { over: () => {
      b.box(-58, 76, 58, 87, T(-.14), .8); for (let x = -57; x < 58; x += 1.8) b.seam([x, 80, x, 86.6], T(-.5), .5, .5); b.stitch([-58, 87.4, 58, 87.4], .6); b.stitch([-10.5, 90.5, 10.5, 90.5], .5); b.stitch([-12, 95.5, -7.5, 104.5, 7.5, 104.5, 12, 95.5], .6, tone(c, .5)); b.fade(-12, 90, 12, 97, T(-.5), .4, 0); for (const s of [1, -1]) b.mark([s * 12, 95.5, s * 7.6, 104], 1.2, T(-.75), .9, .05, .05)
      // front and back prints
      if (q.print === 0) { b.text('GANG', 0, 124, 8.6, q.b); b.text('BUNTU', 0, 115.4, 8.6, q.b); b.dabs(26, -14, 110, 14, 129, [c], 5, .7, .55, .4) } else if (q.print === 1) { b.oval(0, 120, 8, 8, q.b); b.mark([-4, 122, -2.6, 122], 1.6, c); b.mark([2.6, 122, 4, 122], 1.6, c); b.mark([-4, 116.6, 0, 116.2, 4, 117], 1, c) } else for (let i = 0; i < 4; i++) b.box(-15 + i * 1.4, 111 + i * 4.6, 15 - i * 2.4, 113.6 + i * 4.6, i % 2 ? q.d : q.b)
      for (const x of [58, -58]) { b.oval(x, 119, 11.6, 11.6, q.b); b.oval(x, 119, 9.8, 9.8, q.d); b.poly([x - 9, 115, x - 3, 124, x, 120.4, x + 4, 126, x + 9, 115], q.b); b.poly([x - 1.7, 109.8, x + 1.7, 109.8, x + .5, 119, x - .3, 119], T(-.1)); b.text('SAMPAI PAGI', x, 103.6, 5, q.b) } b.dabs(40, -58, 104, -46, 131, [c], 6, .6, .4, .4); b.dabs(40, 46, 104, 58, 131, [c], 6, .6, .4, .4) } })
    paintArm(b, c, cl, { cuff: T(-.16), cuffAt: 89.5 })
    b.on(F.x1, T(-.03), () => { b.dabs(16, 0, 0, 100, 50, [T(.2), T(-.25)], 18, 6, .3, .3); b.fade(0, 50, 100, 30, T(-.75), .9, 0); b.fade(0, 0, 100, 16, T(-.4), .5, 0); b.fade(0, 14, 100, 30, T(.4), .4, 0); b.drape(cl, 1); b.stitch([2, 33, 50, 34, 98, 33], 1.2) })
    // wide shorts, thin shins, one old football scar
    const Q = (t: number) => tone(q.c, t), S = (t: number) => flesh(q.skin, t); b.on(F.leg, q.c, () => {
      b.dabs(22, -27, 44, 27, 94, [Q(.18), Q(-.2)], 14, 4, .2, 1.5); for (const s of [1, -1]) b.fade(s * 27, 0, s * 15, 94, Q(-.55), .6, 0, true); b.fade(-27, 94, 27, 76, Q(-.5), .5, 0); b.soft(0, 66, 9, 14, Q(.4), .5); b.box(-17, 44, -11, 94, q.b, .9); b.box(-15.4, 44, -12.6, 94, q.d, .9); b.drape(cl, 1, q.c, 1.2); b.stitch([-27, 47.6, 27, 47.6], .5); b.box(-27, 43.4, 27, 45.4, Q(-.35))
      b.box(-27, 0, 27, 44, q.skin); b.dabs(14, -26, 4, 26, 45, [S(.15), S(-.15)], 10, 3, .2, 1.5); for (const s of [1, -1]) b.fade(s * 27, 0, s * 13, 45, S(-.55), .6, 0, true); b.fade(-27, 44, 27, 37, S(-.75), .85, 0); b.haze([-1.5, 38, -1, 24, -.4, 12], 3, S(.42), .8); b.haze([4.4, 38, 5.4, 24, 4, 12], 3, S(-.45), .6); b.haze([-9, 36, -10, 26, -7, 14], 3, S(-.4), .4); b.soft(0, 41, 5, 2.6, S(.35), .6); b.mark([2, 30, 5, 28], .7, S(.5), .7); for (let i = 0; i < 26; i++) { const x = b.r.range(-20, 20), y = b.r.range(12, 36); b.mark([x, y, x + .4, y - 1.6], .22, S(-.7), .35) } b.fade(-27, 3, 27, 9, S(-.3), .4, 0) })
    paintSeat(b, q.c, cl); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2.2, { slide: true, dust: .3 })
    b.on(F.x2, tone(q.d, -.1), () => { for (let x = 0; x < 10; x += .8) b.seam([x, 0, x, 70], tone(q.d, -.5), .3, .7); b.fade(0, 0, 10, 14, tone(q.d, .5), .4, 0) }); swatches(b, ['#808080', '#120d0c', q.b, tone(q.b, -.05), '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}
export const SIX = { jawara, bapak, warung, wisata, ojol, tongkrong }
