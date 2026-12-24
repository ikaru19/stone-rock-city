import * as THREE from 'three'
import { clamp, lerp, smooth, v3 } from '../util'
import { Frame, J, pair } from './mould'
import { Brush, Cloth, TAU, blend, rgb, tone } from './brush'
import { F, SKIRT, brick, hangSkirt, octo, swatch } from './body'
import { flick, limb } from './air'
import { bodyOf, girth } from './mix'
import { headOf, paintHeadOf } from './manes'
import { ARM_L, ARM_R, bar, backBasket, fan, gem, grip, held, hipBasket, leafy, pot, sling, trunkAt, upright, weave } from './gear'
import { AX, BOOT, CALF, EXT, HEM, LONG, SEAT, apron, batik, buttons, calves, checks, flowers, foldAll, grime, hangLong, legs, lurik, neckBand, paintArm, paintCollar, paintSandal, paintSeat, paintShin, paintShoe, paintTop, paintTrousers, pocket, shirtCollar, shoes, skirt, sleeves, smalls, top, trouserSeat } from './dress'
import type { Recipe } from './types'

/* ================================================================== *
 *  PASAR DAN TOKO: people who sell something                          *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }
/** Long skirt or sarong cloth on HEM: x 0 = front, y in centimetres above the ground. */
export function paintSkirt(b: Brush, c: string, cl: Cloth, o: { under?: () => void; over?: () => void; hem?: number; k?: number } = {}) { const T = (t: number) => tone(c, t), h = o.hem ?? 8; b.on(HEM, c, () => { b.wash(12, -58, 6, 58, 100, [T(.2), T(-.2), blend(c, '#ffb070', .16), blend(c, '#5a6aa8', .16)], 16, .3); o.under?.(); b.dabs(40, -58, 6, 58, 100, [T(.2), T(-.22)], 16, 2.4, .13, 1.55); b.drape(cl, o.k ?? 1, c); b.fade(-58, 100, 58, 84, T(-.55), .5, 0); b.fade(-58, 40, 58, 6, T(-.5), 0, .35); for (const s of [1, -1]) b.fade(s * 36, 6, s * 26, 100, T(-.6), 0, .3, true); b.seam([-58, h + 3, 58, h + 3], T(-.5), .6, .7); b.box(-58, 6, 58, h, T(-.35), .6); o.over?.() }) }
/** Bare calves below a skirt. */
export function paintCalves(b: Brush, skin: string, hem: number, sock?: [string, number]) { b.on(CALF, skin, () => paintShin(b, skin, hem, t => tone(skin, t), { sock })) }

/** Market woman: basket on the hip, a sash that has carried two children and four hundredweight of carrots. */
export const pasar: Recipe = {
  label: 'Ibu pasar', note: 'Harga pas. Pas untuk siapa, itu soal lain.', female: true, age: .62, height: [.88, .94], ax: .168, head: 'bun', outfit: 'gamis',
  group: 'Pasar dan toko', hours: [[3, 15]], places: ['pasar', 'jalan', 'kampung'], brave: .4, keeps: ['buah', 'kelontong', 'gorengan'], share: .05,
  mix: { women: 1, years: ['dewasa', 'tua', 'dewasa'], builds: ['gempal', 'sedang', 'gempal', 'ringkih'], men: ['ikat'], ladies: ['ikat', 'bergo', 'ikat', 'sanggul', 'caping'], sets: [['#d9653f', '#f0d9a0', '#5a3a2c', '#3f8f86', '#6b4630'], ['#7ca84a', '#e8c0a0', '#6b2f3e', '#e8b23a', '#3a3230'], ['#c8486e', '#f2e2c4', '#3c4a5a', '#e59a3a', '#7a4a30'], ['#3f8fa8', '#f0cf8a', '#6a4a2c', '#d8553c', '#5a3626'], ['#e2a63c', '#d6e4d0', '#4a3a5c', '#b8405a', '#43362e'], ['#8a62ae', '#f2dcae', '#5c4630', '#5fa86a', '#6e4632']], prints: 3, cuts: 2, first: { build: 'gempal', years: 'dewasa', face: 'matang', mane: 'ikat', skin: '#a56c46', print: 0 } },
  style: { stride: .86, arms: .95, sway: 1.75, stoop: 1, wide: .026, bounce: .9, toe: 13, crouch: 0 }, extra: q => { const h = girth(bodyOf(q), .98); return [...LONG, [J.Hips, h[0] + .04, .98, .05]] }, gear: [{ name: 'bakul', bones: [12], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .82, ease: .014, flare: .014 }); sleeves(m, B, { to: q.cut ? 1.04 : 1.13, ease: .016, end: q.cut ? 'roll' : 'open', watch: 6 }); neckBand(m, B, .008); skirt(m, B, { to: .17, ease: .012, flare: .012 }); calves(m, B, .26); shoes(m, 'jepit', B)
    apron(m, B, { to: .48, top: .985, f: APRON, tie: 9, ease: .046 }); sling(m, B, 1, SASH, trunkAt); hipBasket(m, B, 12, BASKET, [swatch(10)(), swatch(11)(), swatch(12)(), swatch(13)()])
  },
  folds: c => foldAll(c, { w: 101, loose: 1, skirt: 'wrap', cuff: 104 }),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'caping' ? '#cfae68' : q.d, hat2: q.b, weave: q.mane === 'caping' ? 'anyam' : (['bunga', 'kotak', 'polos'] as const)[q.print] })
    paintTop(b, q.a, cl, { belly: 104, under: () => (q.print === 0 ? flowers(b, [-58, 78, 58, 154], q.b, q.d, tone(q.a, -.45), 9, 1.3) : q.print === 1 ? lurik(b, [-58, 76, 58, 154], [tone(q.a, -.35), q.b, tone(q.a, .4)]) : undefined), over: () => { buttons(b, q.a, 92, 138, 5, q.b); b.seam([-58, 85, 58, 85], tone(q.a, -.5), .5, .7) } })
    paintArm(b, q.a, cl, { hem: q.cut ? 104 : 113, skin: q.skin, under: () => (q.print === 0 ? flowers(b, [-17, 100, 17, 148], q.b, q.d, tone(q.a, -.45), 8, 1.2) : q.print === 1 ? lurik(b, [-17, 100, 17, 148], [tone(q.a, -.35), q.b, tone(q.a, .4)]) : undefined) })
    paintSkirt(b, q.c, cl, { hem: 18, under: () => batik(b, [-58, 8, 58, 100], tone(q.c, .42), tone(q.c, .75), 11) }); paintCalves(b, q.skin, 26); const pale = tone(q.b, .35)
    b.on(APRON, pale, () => { checks(b, [-22, 46, 22, 104], q.d, tone(q.d, -.3), 6, .4); b.fade(-22, 98, 22, 88, tone(q.d, -.6), .4, 0); for (const x of [-12, -3, 9]) b.haze([x, 96, x + 1, 74, x - 1, 50], 2.6, tone(pale, -.5), .45); b.box(-13, 66, 11, 82, pale, .5); b.seam([-13, 82, -13, 66, 11, 66, 11, 82], tone(pale, -.55), .5, .8); b.box(-13, 81, 11, 83, q.d); b.box(-22, 48, 22, 49.6, q.d); for (const x of [-8, -4]) b.box(x, 81, x + 3, 86, x < -5 ? '#d9b8a0' : '#a9c7b4'); for (const s of [1, -1]) b.fade(s * 22, 46, s * 14, 104, tone(pale, -.6), .5, 0, true); grime(b, [-18, 50, 18, 78], '#8a7350', 5, .35) })
    b.on(SASH, q.d, () => { for (let y = 0; y < 100; y += 6) { b.box(0, y, 10, y + 2.2, tone(q.d, -.35), .7); b.box(0, y + 3.4, 10, y + 4, q.b, .8) } b.haze([3, 0, 4, 50, 3, 100], 1.4, tone(q.d, -.6), .5); b.haze([6.5, 0, 6, 50, 7, 100], 1.2, tone(q.d, .5), .5); b.box(0, 0, .8, 100, q.b); b.box(9.2, 0, 10, 100, q.b) }); weave(b, BASKET, '#c79a55', { band: tone(q.d, -.1), step: 30 })
    paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { thong: true, dust: .4 }); smalls(b, { band: tone(q.a, -.2), strap: '#c9a24e', tie: q.d }, ['#7a3d2a', q.d, '#e8783a', '#d8402f', '#5f9e45', '#8fbf5a'])
  },
  hang(b, x, swing) { hangLong(b, x); x[12].rotation.set(swing * .4, 0, -Math.abs(swing) * .4) },
  air: {
    base(q, t, k, h) { q.hr *= 1.5; q.sr *= 1.3; q.sr -= 3 * h.L; limb(q, 'L', [-13, 42, 11, 62, 7, 34], h.L); limb(q, 'R', [-15, 46, 66, 92, -11, 52], k) },
    walk(w, p, k, h) { w.hr *= 1 + .5 * k; w.sr -= 4 * k * h.L; limb(w, 'L', [-13, 42, 11, 62, 7, 34], k * h.L); w.oR += 12 * k; w.eR += 8 * k; w.aR *= 1 + .15 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.hr *= 1 + .5 * k; limb(w, 'L', [-10 + r * 3, 42, 14, 64, 7, 44], k * h.L); w.oR += 20 * k; w.np += 2 * k; w.cr -= 3 * k },
    habits: [
      // "Dua ribu? Dua ribu itu cuma lihat."
      { len: 3.4, play(q, t, e) { const s = flick(t % 1.1, .3, .7); limb(q, 'R', [46, 50, -20, 84 - s * 26, 10 + s * 24, 8], e); q.np -= 6 * e; q.nr += (7 - s * 8) * e; q.hp += 2 * e } },
      { len: 3.2, play(q, t, e) { limb(q, 'R', [42, 23, 19, 133, -9, 10], e); q.ny += Math.sin(t * 2) * 30 * e; q.np -= 9 * e; q.sp -= 3 * e } },
      { len: 3, play(q, t, e) { const s = Math.sin(t * 7); limb(q, 'R', [20 + s * 4, 14, 52, 76 - s * 5, 10, 24], e); q.np += 14 * e; q.ny += 18 * e; q.cp += 3 * e } }], wait: [1.4, 4],
  },
}
const [sx0, sy0, sx1, sy1] = F.sq.r, [tx0, ty0, tx1, ty1] = F.x2.r
const APRON = new Frame([sx0, sy0, sx1, sy1], -22, 22, 46, 104), BASKET = new Frame(AX.r, 0, 100, 0, 18), SASH = new Frame([tx0, ty0, tx1, ty1], 0, 10, 0, 100)

/** Meatball seller. You hear him before you see him: ting, ting, ting. */
export const bakso: Recipe = {
  label: 'Penjual bakso', note: 'Kuah boleh tambah. Pentol, lain cerita.', female: false, age: .5, height: [.93, .99], ax: .183, head: 'cap', outfit: 'tee',
  group: 'Pasar dan toko', hours: [[10, 22]], places: ['alun-alun', 'jalan', 'kampung', 'sekolah', 'wisata'], brave: .4, keeps: ['bakso', 'nasi', 'gorengan'], share: .045,
  mix: { women: .16, years: ['dewasa', 'muda', 'tua'], builds: ['sedang', 'gempal', 'kurus', 'tegap'], men: ['peci', 'topi', 'cepak', 'ember', 'sisir'], ladies: ['bergo', 'ikat'], sets: [['#b8402f', '#e9e2cf', '#4a4f5a', '#e8b23a', '#3a4a5a'], ['#e2b13c', '#3f6f5a', '#4e4438', '#c04a34', '#6b3a2a'], ['#4a7fae', '#f0e4c4', '#3a3d44', '#e07a3a', '#2f2b2a'], ['#6aa05a', '#8a3f30', '#5a5046', '#f0d9a0', '#3a3230'], ['#7a4a8a', '#eadfc6', '#3f4a50', '#e3b04a', '#5e4030'], ['#e08a5a', '#34566a', '#484d44', '#f1e7d0', '#33302f']], prints: 3, cuts: 2, tache: .5, first: { build: 'sedang', years: 'dewasa', face: 'lebar', mane: 'peci', female: false, skin: '#ae744a', tache: 'thin', print: 1 } },
  style: { stride: .95, arms: .95, sway: 1.2, stoop: 3, wide: .02, bounce: 1, toe: 13, crouch: 0 }, extra: [...SKIRT, [J.HaL, .159, .806, -.02], [J.HaR, -.159, .806, -.02]], gear: [{ name: 'mangkuk', bones: [6], hand: 'L' }, { name: 'sendok', bones: [7], hand: 'R' }], hang(b, x, swing) { hangSkirt(b, x); upright(b, x[6], ARM_L, 0, swing * .1); upright(b, x[7], ARM_R, -.9, .5, .7) },
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .85, ease: .014 }); neckBand(m, B); sleeves(m, B, { to: 1.14, ease: .016, end: 'open' }); trouserSeat(m, B, 0, 0); legs(m, B, { to: q.cut ? .26 : .05, roll: !!q.cut }); shoes(m, 'jepit', B); apron(m, B, { to: .4, top: 1.0, f: FRONT, tie: 2, ease: B.fat > 0 ? .038 : .026 })
    // towel over one shoulder
    const X = B.ax * .62, P = [[1.22, .1], [1.34, .1], [1.44, .045], [1.462, -.03], [1.4, -.11], [1.27, -.13], [1.16, -.125]].map(([y, z]) => { const [, f, bk, z0] = girth(B, y); return v3(-X, y, y > 1.41 ? z : z > 0 ? z0 + f * .92 + .03 : z0 - bk * .95 - .03) }); m.loft(P.map((p, i) => [-1, 0, 1].map(j => v3(p.x + j * .05, p.y - (j ? .004 : 0), p.z + (j ? 0 : i < 3 ? .008 : -.008)))), { uv: (i, j) => TOWL.at(j * 5, i * 11.6), w: p => trunkAt(p), open: true, round: .5, crease: 40 })
    // bowl with a rooster, steam not included
    const c = v3(.155, .846, -.012), w = held(6); pot(m, w, c, [[-.008, .033], [.035, .07], [.066, .083], [.06, .074], [.045, .066]], BOWL, [0, 1], { n: 7, dark: 9, crease: 60, round: .8 }); m.loft([octo(6, c.x, c.y + .05, c.z, .068, .068, .068, .8)], { uv: () => swatch(10)(), w: () => w, b: swatch(10)(), round: .2 })
    for (const [x, z, r] of [[-.022, .01, .021], [.022, .016, .02], [.0, -.026, .021]]) gem(m, w, v3(c.x + x, c.y + .056, c.z + z), r, swatch(11)()); const g = v3(-.159, .806, -.02), v = held(7); bar(m, v, v3(g.x, g.y, g.z - .05), v3(g.x, g.y, g.z + .13), .0055, swatch(8)(), 4); brick(m, v3(g.x, g.y, g.z + .15), v3(.017, .004, .026), v, { uv: swatch(8) })
  },
  folds: c => foldAll(c, { w: 100, loose: 1, leg: 'long', pile: .6 }),
  paint(b, q, cl) {
    const ink = light(q.a) ? '#3a2c26' : '#f3e8cf'; paintHeadOf(b, q, { hat: q.mane === 'peci' ? '#26262c' : q.mane === 'bergo' || q.mane === 'ikat' ? q.b : tone(q.a, -.2), hat2: q.d, weave: q.mane === 'bergo' ? 'polos' : q.mane === 'topi' ? 'jala' : 'polos' })
    paintTop(b, q.a, cl, { over: () => { if (q.print === 0) for (const y of [104, 116, 128]) b.box(-58, y, 58, y + 4, tone(q.d, .1), .85); if (q.print === 1) { b.text('BAKSO', 5, 126, 5.8, ink); b.text('BULAT TEKAD', 5, 120.6, 2.9, q.d) } if (q.print === 2) { for (const x of [-7, 0, 7]) { b.oval(x, 124, 3.4, 3.2, tone(q.d, -.2)); b.oval(x - .8, 125, 1, .9, tone(q.d, .5)) } b.box(-12, 118, 12, 119.4, ink) } } })
    paintArm(b, q.a, cl, { hem: 114, skin: q.skin, strong: .6, under: () => q.print === 0 && b.box(-17, 128, 17, 132, tone(q.d, .1), .85) }); const S = (t: number) => tone(q.skin, t)
    paintTrousers(b, q.c, cl, { wear: .45, dust: .2, over: () => { if (q.cut) { b.box(-27, 26, 27, 31, tone(q.c, .16), .8); paintShin(b, q.skin, 26, S, { hair: .7 }) } } }); paintSeat(b, q.c, cl, {}, SEAT)
    const A = q.b, T = (t: number) => tone(A, t); b.on(FRONT, A, () => { b.wash(7, -22, 38, 22, 104, [T(.2), T(-.2)], 12, .35); for (const x of [-14, -4, 7, 15]) b.haze([x, 98, x + (x > 0 ? 1.5 : -1.5), 70, x, 40], 2.8, T(-.5), .5); for (const x of [-9, 2, 12]) b.haze([x, 96, x, 66, x + 1, 42], 2.4, T(.5), .4); b.box(-22, 97, 22, 104, T(-.2)); b.seam([-22, 97, 22, 97], T(-.6), .5, .8); b.box(-16, 70, 6, 84, T(.08), .7); b.seam([-16, 84, -16, 70, 6, 70, 6, 84, -16, 84], T(-.55), .5, .8); b.box(-22, 41, 22, 43, q.d, .9); grime(b, [-16, 50, 18, 80], light(A) ? '#9a6a3a' : '#2a1f1a', 6, .4); for (const s of [1, -1]) b.fade(s * 22, 38, s * 13, 104, T(-.65), .55, 0, true) })
    b.on(TOWL, '#efe8d6', () => { b.dabs(40, 0, 0, 10, 70, ['#fffaf0', '#c9bfa6'], 2, .5, .3); for (const y of [3, 6, 62, 65]) b.box(0, y, 10, y + 1.6, q.d); b.haze([5, 0, 5, 70], 2, '#a89a7c', .4) })
    b.on(BOWL, '#f4efe2', () => { b.box(0, 0, 100, 14, '#d8d0bd'); b.box(0, 40, 100, 45, tone(q.a, -.05)); for (let x = 6; x < 100; x += 20) { b.oval(x, 31, 4, 3.6, '#c4452f'); b.poly([x + 2, 34, x + 6, 39, x + 7, 32], '#2f6a4a'); b.oval(x - 3, 35, 1.8, 2, '#e8a83a') } b.box(0, 46, 100, 60, '#d9d1be') })
    paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { thong: true, dust: .3 }); smalls(b, { cloth: tone(A, -.2), band: tone(q.a, -.25) }, ['#d5dadd', '#b9bfc4', '#b8813f', '#8d6a50'])
  },
  air: {
    base(q, t, k, h) { q.np += 2; limb(q, 'L', [2, 5, 14, 86, -1, 14], h.L); limb(q, 'R', [6, 16, 34, 90, -8, 40], h.R); q.hr *= 1.2 },
    walk(w, p, k, h) { limb(w, 'L', [2, 7, 14, 84, -1, 14], k * h.L); w.cy *= 1 - .4 * k * h.L; w.gR += 22 * k * h.R; w.eR += 12 * k; w.np += 2 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU * 2); limb(w, 'L', [2, 7, 14, 85 + r, -1, 14], k * h.L); w.cy *= 1 - .5 * k * h.L; w.np += 7 * k * h.L; w.sp -= 3 * k },
    habits: [
      // ting, ting-ting: everybody knows what that means
      { len: 3.4, play(q, t, e) { const s = Math.max(0, Math.sin(t * 13)) * (Math.sin(t * 3.2) > -.2 ? 1 : 0); limb(q, 'R', [10, 17, 37, 101 - s * 9, -8 + s * 14, 46], e); q.ny += Math.sin(t * 1.5) * 30 * e; q.np -= 5 * e } },
      { len: 3, play(q, t, e, h) { limb(q, 'L', [14, 8, 16, 112, -12, 14], e * h.L); q.np += 13 * Math.sin(clamp(t / 3) * Math.PI) * e; q.cp += 2 * e } },
      { len: 3, play(q, t, e) { limb(q, 'R', [28, 18, 10, 62 + Math.sin(t * 5) * 6, 0, 30], e); q.np -= 4 * e; q.nr += 8 * e; q.hp += 3 * e } }], wait: [1.2, 3.4],
  },
}
const FRONT = new Frame(F.sq.r, -22, 22, 38, 104), TOWL = new Frame(F.x2.r, 0, 10, 0, 70), BOWL = new Frame(EXT.r, 0, 100, 0, 60)

/** Roast corn seller: dressed for the hill road at midnight, fanning a fire that is only warm on one side. */
export const jagung: Recipe = {
  label: 'Penjual jagung bakar', note: 'Sebelah gosong, sebelah mentah. Seimbang.', female: true, age: .5, height: [.89, .97], ax: .17, head: 'beanie', outfit: 'jacket',
  group: 'Pasar dan toko', hours: [[15, 3]], places: ['lereng', 'wisata', 'alun-alun', 'jalan'], brave: .4, keeps: ['jagung', 'kopi', 'jahe', 'gorengan'], share: .045,
  mix: { women: .55, years: ['dewasa', 'muda', 'tua'], builds: ['gempal', 'sedang', 'gempal', 'kurus'], men: ['kupluk', 'kupluk', 'pompom', 'topi'], ladies: ['bergo', 'pompom', 'kupluk'], sets: [['#d98a2f', '#5a2f3a', '#3f4650', '#f0d58a', '#4a382c'], ['#3f7f8c', '#e8c86a', '#4b4036', '#d8583c', '#39404a'], ['#9a4a6e', '#f0dcb4', '#3a4250', '#7fae7a', '#5a4030'], ['#5f8a4a', '#d9d0b4', '#54433a', '#e88a3a', '#33302e'], ['#5a5fa0', '#efc75c', '#3f3d44', '#e2e0d2', '#6a4632'], ['#c8553f', '#3f5566', '#4d4a42', '#f1dfae', '#3a3633']], prints: 2, cuts: 2, tache: .4, first: { build: 'gempal', years: 'dewasa', face: 'matang', mane: 'pompom', female: true, skin: '#b87f58', hair: '#2b1d15' } },
  style: { stride: .9, arms: .9, sway: 1.25, stoop: 6, wide: .02, bounce: .9, toe: 10, crouch: .003 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'kipas', bones: [0], hand: 'R' }], hang(b, x) { x[0].rotation.set(0, 0, 0) },
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .84, ease: .045, flare: .004, belt: .006 }); sleeves(m, B, { to: .872, ease: .032, end: 'rib' }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .02, rib: !q.cut }); shoes(m, q.cut ? 'boot' : 'sneaker', B); fan(m, B, 0, WEFT)
    // a knitted scarf, twice round, one end down the front
    const [x, f, k, z] = girth(B, 1.46), R = (y: number, e: number) => octo(10, 0, y, z + .012, (x + e) * 1.05, f + e + .01, k + e, .8); m.loft([R(1.418, .03), R(1.436, .058), R(1.482, .058), R(1.506, .034), R(1.494, .012)], { uv: (i, j) => WOOL.at(i * 2.4, j * 4), w: () => pair(J.Chest, J.Neck, .5), crease: 46, round: .6 }); const [, F1, , Z1] = girth(B, 1.3), e = Z1 + F1 + .062; m.loft([[1.45, .06, .03], [1.36, .07, .036], [1.24, .075, .038], [1.15, .078, .042]].map(([y, c, w], i) => [-1, 0, 1].map(j => v3(-c + j * w, y, (i ? e + (y < 1.3 ? .012 : 0) : z + f + .075) + (j ? 0 : .012)))), { uv: (i, j) => WOOL.at(j * 5, 42 + i * 9), w: trunkAt, open: true, round: .5 })
  },
  folds(c) { c.on(F.torso, () => { c.quilt([86, 97, 108, 119, 130, 142], 1.1); }, { slack: .6 }); c.on(F.arm, () => c.quilt([90, 100, 111, 122, 133, 142], 1), { slack: .6 }); foldAll(c, { w: 100, loose: .7, squeeze: .3 }) },
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'bergo' ? q.b : q.b, hat2: q.d, weave: q.mane === 'bergo' ? 'polos' : 'rajut' }); const T = (t: number) => tone(q.a, t)
    paintTop(b, q.a, cl, { k: 1.05, over: () => { if (q.print) b.box(-58, 119, 58, 154, q.b, .92); b.box(-1.3, 84, 1.3, 154, T(-.35)); b.seam([0, 84, 0, 154], '#c9ced2', .6, .95, .9); b.box(-58, 76, 58, 86, T(-.25), .8); for (let x = -57; x < 58; x += 1.8) b.seam([x, 76, x, 86], T(-.55), .5, .5); for (const s of [1, -1]) { b.mark([s * 26, 106, s * 15, 98], 1.8, T(-.75), .9, .06, .06); b.seam([s * 26.6, 107.4, s * 15.6, 99.4], T(.4), .5, .7) } b.poly([13, 127, 21, 127, 21, 121, 13, 121], '#efe6cc', .95); corn(b, 17, 124, .34); for (let i = 0; i < 4; i++) b.oval(b.r.range(-18, 20), b.r.range(92, 112), 1.1, .8, '#3a2a20', .5) } })
    paintArm(b, q.a, cl, { cuff: T(-.25), cuffAt: 91, over: () => q.print && b.box(-17, 128, 17, 148, q.b, .92) }); const K = q.d; b.on(WOOL, K, () => { for (let x = 0; x < 10; x += .8) b.seam([x, 0, x, 70], tone(K, -.5), .3, .55); for (let y = 4; y < 70; y += 11) { b.box(0, y, 10, y + 4, q.print ? q.a : q.b, .85) } b.fade(0, 0, 10, 8, tone(K, -.6), .5, 0); for (let x = .4; x < 10; x += 1.2) b.seam([x, 66, x, 70], tone(K, -.6), .4, .8) })
    paintTrousers(b, q.c, cl, { wear: .4, dust: .3 }); paintSeat(b, q.c, cl, {}, SEAT); if (q.cut) paintShoe(b, q.shoe, '#2b2522', { hs: 2.8, boot: true, laces: '#c9b893', dust: .35 }); else paintShoe(b, tone(q.shoe, .2), '#ded6c2', { hs: 2.8, laces: '#e9e2d0', dust: .4 })
    weave(b, WEFT, '#d3ab62', { x0: 0, x1: 18, step: 9, band: '#b0452f', high: .8 }); smalls(b, { claw: '#a87a42', tie: q.d })
  },
  air: {
    base(q, t, k, h) { const s = Math.sin(t * 11); q.uL += .7; q.uR += .7; q.sp += 2; q.np += 4; limb(q, 'R', [3, 14, 22, 72 + s * 5, s * 16, 60], k * h.R); limb(q, 'L', [30, 10, 52, 92, 8, 30], k) },
    walk(w, p, k, h) { w.uL += .6 * k; w.uR += .6 * k; w.gR += 30 * k * h.R; for (const n of ['L', 'R']) { w['o' + n] += 6 * k; w['e' + n] += 12 * k } },
    run(w, p, k, h) { w.gR += 40 * k * h.R; w.oL += 14 * k; w.oR += 14 * k; w.cr += Math.sin(p * TAU) * 4 * k; w.sp += 2 * k },
    habits: [
      // smoke in the eyes: leans away and fans on
      { len: 3.8, play(q, t, e, h) { const s = Math.sin(t * 14); limb(q, 'R', [16, 18, 26, 74 + s * 9, s * 24, 60], e * h.R); limb(q, 'L', [58, 52, -8, 124, 0, 12], e); q.np -= 9 * e; q.ny += 26 * e; q.sp -= 6 * e } },
      { len: 3.6, play(q, t, e) { const s = Math.sin(t * 16) * 2; q.uL += 1.4 * e; q.uR += 1.4 * e; limb(q, 'L', [24, 4, 58, 112 + s, 0, 40], e); q.np += 6 * e; q.kn = (q.kn ?? 0); q.cr += Math.sin(t * 16) * .8 * e } },
      { len: 3, play(q, t, e) { q.ny += Math.sin(t * 1.6) * 34 * e; q.np -= 5 * e; q.cy += Math.sin(t * 1.6) * 9 * e } }], wait: [1.5, 4],
  },
}
const WEFT = new Frame(EXT.r, 0, 100, 0, 18), WOOL = new Frame(F.x2.r, 0, 10, 0, 70)
function corn(b: Brush, x: number, y: number, k: number) { b.oval(x, y, 4 * k, 7.6 * k, '#efbe3c'); for (let i = -2; i < 3; i++) b.seam([x + i * 1.4 * k, y - 6 * k, x + i * 1.4 * k, y + 6 * k], '#a8701f', .5 * k, .6); b.poly([x - 5.4 * k, y + 1 * k, x - 1 * k, y - 8.6 * k, x + 1 * k, y - 8.6 * k, x + 5.4 * k, y + 1 * k, x, y - 4.4 * k], '#5f8f3e') }

/** Small-shop clerk: a uniform one size too brave, a greeting on a spring. */
export const mart: Recipe = {
  label: 'Pegawai minimarket', note: 'Selamat datang. Pintunya memang begitu bunyinya.', female: true, age: .18, height: [.91, .98], ax: .166, head: 'short', outfit: 'polo',
  group: 'Pasar dan toko', hours: [[6, 23]], places: ['toko'], brave: .25, keeps: ['kelontong', 'roti', 'es', 'pulsa', 'obat', 'susu'], share: .03,
  mix: { women: .55, years: ['muda'], builds: ['sedang', 'kurus', 'sedang', 'gempal'], men: ['belah', 'cepak', 'poni', 'sisir'], ladies: ['bob', 'bergo', 'kuncir', 'bergo', 'poni'], sets: [['#7a55b0', '#f4a259', '#33333f', '#f7e3b8', '#ddd6c6'], ['#7a55b0', '#f4a259', '#2f3440', '#f7e3b8', '#2f2d30'], ['#6d4aa6', '#f29a4e', '#3a3a45', '#f7e3b8', '#c8443a'], ['#7a55b0', '#f4a259', '#2b2f3a', '#f7e3b8', '#e8e2d4'], ['#8460b8', '#f4a259', '#33333f', '#f7e3b8', '#4a6a8a'], ['#6d4aa6', '#f4a259', '#2f3440', '#f7e3b8', '#e6b84a']], prints: 1, cuts: 2, glasses: .3, first: { build: 'sedang', face: 'manis', mane: 'bob', female: true, skin: '#c98f66', glasses: false } },
  style: { stride: .98, arms: .85, sway: 1.1, stoop: 0, wide: -.008, bounce: 1.1, toe: 5, crouch: 0 }, extra: [[J.Chest, .06, 1.07, .22]], gear: [{ name: 'papan catatan', bones: [0], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .86, ease: .015 }); if (q.mane !== 'bergo') shirtCollar(m, B, .9); sleeves(m, B, { to: q.mane === 'bergo' ? .872 : 1.14, ease: .016, end: q.mane === 'bergo' ? 'rib' : 'open', watch: 9 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: -.08 }); shoes(m, 'sneaker', B)
    // name badge on a ribbon and the list of what is missing
    if (q.mane !== 'bergo') { const [, f, , z] = girth(B, 1.18), c = v3(0, 1.17, z + f + .03); for (const s of [1, -1]) bar(m, trunkAt, v3(s * .06, 1.44, .05), c.clone().add(v3(s * .008, .03, 0)), .0042, swatch(8)(), 3); brick(m, c, v3(.026, .034, .004), [J.Chest, .6, J.Spine, .4], { uv: (s, x, y) => (s ? swatch(8)() : CARD.at(60 + x * 30, y * 18)) }) }
    const h = held(0), c = v3(.1, 1.1, .262), rot = new THREE.Euler(-.95, .1, .12); brick(m, c, v3(.085, .12, .005), h, { rot, taper: 0, uv: (s, x, y) => (s === 1 ? CARD.at(x * 50, y * 18) : s ? swatch(10)() : swatch(10)()) }); brick(m, c.clone().add(v3(0, .062, -.09)), v3(.03, .01, .01), h, { rot, uv: swatch(11) })
  },
  folds: c => foldAll(c, { w: 101, loose: .85 }),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.b }); const O = q.b, V = q.a
    paintTop(b, V, cl, { over: () => { b.poly([-58, 154, -58, 134, -28, 130, -8, 154], O); b.poly([58, 154, 58, 134, 28, 130, 8, 154], O); b.seam([-58, 133.4, -28, 129.4, -8, 153], q.d, 1.3, .95); b.seam([58, 133.4, 28, 129.4, 8, 153], q.d, 1.3, .95); b.box(-58, 84, 58, 88.5, O); buttons(b, V, 136, 147, 2, q.d); b.box(12.5, 121, 26.5, 128, q.d); b.oval(16.4, 124.5, 2.5, 2.5, O); b.text('24', 22, 124.6, 4.6, V); for (const s of [1, -1]) { b.oval(s * 57, 122, 12, 9, q.d); b.oval(s * 57, 122, 10, 7.4, O) } b.text('24', 53, 122, 9, V); b.text('24', -57, 122, 9, V, 0) } })
    paintArm(b, V, cl, q.mane === 'bergo' ? { cuff: O, cuffAt: 90, over: () => { b.box(-17, 133, 17, 148, O); b.seam([-17, 132.4, 17, 132.4], q.d, 1.2) } } : { hem: 114, skin: q.skin, over: () => { b.box(-17, 114, 17, 117.4, O); b.box(-17, 133, 17, 148, O); b.seam([-17, 132.4, 17, 132.4], q.d, 1.2) } }); if (q.mane !== 'bergo') paintCollar(b, V, { edge: O })
    paintTrousers(b, q.c, cl, { wear: .2, crease: true }); paintSeat(b, q.c, cl, { over: () => b.box(-58, 93, 58, 96.6, '#1d1b20') }, SEAT); paintShoe(b, q.shoe, '#f0ebe0', { hs: 2.8, laces: '#e9e6de', band: q.b })
    b.on(CARD, '#f6f1e4', () => { b.box(0, 0, 50, 18, '#f6f1e4'); for (let i = 0; i < 9; i++) { b.box(5, 14.4 - i * 1.5, 14 + ((i * 7) % 5) * 6, 14.9 - i * 1.5, '#5a5a66', .8); b.box(42, 14.2 - i * 1.5, 45, 15 - i * 1.5, i % 3 ? '#c9c2b2' : '#c8452f') } b.box(60, 0, 90, 18, '#fbf6ea'); b.box(60, 13, 90, 18, V); b.oval(75, 8.4, 6, 3.2, q.skin); b.oval(75, 10.6, 6.4, 1.8, q.hair); b.box(65, 2, 85, 3.4, '#6a6470') }); smalls(b, { strap: '#cfd3d6', claw: O }, [O, '#2a2a30', '#7a4f30', '#c9ced2'])
  },
  hang(b, x, swing) { x[0].rotation.set(0, 0, swing * .1) },
  air: {
    base(q, t, k, h) { q.sp -= 2; q.np += 3; limb(q, 'L', [1, 19, 34, 87, 30, 20], h.L); limb(q, 'R', [9, 10, 46, 80, 6, 22], k) },
    walk(w, p, k, h) { limb(w, 'L', [1, 19, 34, 87, 30, 20], k * h.L); w.cy *= 1 - .3 * k; w.py += Math.abs(Math.sin(p * TAU)) * .004 * k; w.eR += 14 * k },
    run(w, p, k, h) { limb(w, 'L', [2, 20, 40, 96, 30, 24], k * h.L); w.oR += 12 * k; w.eR -= 10 * k; w.gR = lerp(w.gR, 12, k); w.np += 3 * k },
    habits: [
      // "Selamat datang, selamat belanja": bows for a cat as well
      { len: 2.8, play(q, t, e) { const s = Math.sin(clamp((t - .3) / 1.7) * Math.PI); limb(q, 'R', [10, 22, 45, 111, 15, 10], e); q.sp += 14 * s * e; q.np += 9 * s * e; q.hp += 6 * s * e } },
      { len: 4.2, play(q, t, e) { const s = flick(t % .8, .3, .5); limb(q, 'R', [16, 20, 46, 92 - s * 5, 8 + s * 9, 46], e); q.np += 17 * e; q.ny += 6 * e } },
      { len: 3.4, play(q, t, e) { limb(q, 'R', [71, 70, -22, 125, -5, 8], smooth(.4, 1, t) * smooth(3, 2.4, t) * e); q.np -= 11 * Math.sin(clamp(t / 2.6) * Math.PI) * e; q.sp -= 5 * e } }], wait: [1.6, 4.4],
  },
}
const CARD = new Frame(EXT.r, 0, 100, 0, 18)

/** Apple farmer: always walks as if the ground went up, because it does. */
export const petani: Recipe = {
  label: 'Petani apel', note: 'Pintar menebak hujan. Menebak harga, belum pernah kena.', female: false, age: .7, height: [.92, .98], ax: .175, head: 'cap', outfit: 'shirt',
  group: 'Pasar dan toko', hours: [[4, 17]], places: ['kebun', 'pasar', 'lereng', 'jalan'], brave: .45, keeps: ['buah', 'susu'], share: .045,
  mix: { women: .34, years: ['tua', 'dewasa', 'tua', 'dewasa'], builds: ['sedang', 'ringkih', 'tegap', 'kurus'], men: ['caping', 'caping', 'handuk', 'topi'], ladies: ['caping', 'ikat', 'caping'], sets: [['#8a9a4e', '#c94a34', '#5a5040', '#d9c486', '#2f3a34'], ['#b06a3a', '#d8b04a', '#46505a', '#e6d9b8', '#3a4a5a'], ['#5f86a0', '#c4502f', '#6a5b45', '#efe0b4', '#3f3a32'], ['#a8505a', '#8aa84a', '#4a4a42', '#e2cf9a', '#2f4a44'], ['#c9a45a', '#a83e34', '#4e5a4c', '#f0e4c4', '#4a3a30'], ['#6f8f78', '#d9853a', '#54463c', '#e9d9b0', '#33403a']], prints: 3, cuts: 2, tache: .5, first: { build: 'sedang', years: 'tua', face: 'lonjong', mane: 'caping', female: false, skin: '#8e5d3c', tache: '' } },
  style: { stride: .97, arms: .95, sway: 1.15, stoop: 11, wide: .022, bounce: .85, toe: 13, crouch: .012 }, extra: [[J.Chest, 0, 1.3, -.1]], gear: [{ name: 'keranjang apel', bones: [0], hand: '' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .81, ease: .022, flare: .014 }); shirtCollar(m, B, 1.1); sleeves(m, B, { to: q.cut ? 1.05 : .872, ease: .02, end: q.cut ? 'roll' : 'open' }); trouserSeat(m, B, 0, 0); legs(m, B, { to: .3, loose: .05, stop: true }); shoes(m, 'karet', B); backBasket(m, B, 0, KREI, [swatch(8)(), swatch(9)(), swatch(10)()])
  },
  folds: c => foldAll(c, { w: 97, loose: 1.25, cuff: 92, leg: 'long', pile: .3 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'caping' ? '#d6b56e' : q.mane === 'ikat' ? q.b : q.a, hat2: q.mane === 'caping' ? undefined : q.d, weave: q.mane === 'caping' ? 'anyam' : q.mane === 'ikat' ? 'kotak' : 'polos', towel: tone(q.d, .1) }); const pr = (x0: number, y0: number, x1: number, y1: number) => { if (q.print === 0) checks(b, [x0, y0, x1, y1], tone(q.a, -.4), q.d, 9, .4); if (q.print === 1) lurik(b, [x0, y0, x1, y1], [tone(q.a, -.4), q.d, tone(q.a, .35)]) }
    paintTop(b, q.a, cl, { under: () => pr(-58, 76, 58, 154), over: () => { buttons(b, q.a, 88, 138, 5, '#efe6d2'); pocket(b, q.a, 19, 130, 12, 12); b.poly([24, 98, 31, 99, 32, 91, 25, 90], tone(q.d, -.1), .9); b.seam([24, 98, 31, 99, 32, 91, 25, 90, 24, 98], '#f0e8d4', .5, .8, .8); grime(b, [-44, 78, 44, 104], '#7a5a36', 12, .45); for (const s of [1, -1]) b.fade(s * 14, 100, s * 24, 154, tone(q.a, -.6), .3, 0, true) } })
    paintArm(b, q.a, cl, { ...(q.cut ? { hem: 105, skin: q.skin, strong: 1 } : { cuff: tone(q.a, -.12), cuffAt: 90 }), under: () => pr(-17, 84, 17, 148) }); paintCollar(b, q.a); paintTrousers(b, q.c, cl, { wear: .8, dust: .1, patch: true, over: () => { b.fade(-27, 30, 27, 48, '#8a6a42', .6, 0); grime(b, [-22, 32, 22, 60], '#6a4a2c', 9, .5) } }); paintSeat(b, q.c, cl, { wear: .7, over: () => b.box(-58, 93, 58, 96.4, '#3a2c22') }, SEAT)
    const R = q.shoe; b.on(BOOT, R, () => { b.haze([-6, 34, -5, 20, -7, 6], 3, tone(R, .55), .6); b.haze([12, 34, 13, 8], 3, tone(R, -.6), .5); b.box(-27, 31.4, 27, 36, tone(R, .2)); b.seam([-27, 31, 27, 31], tone(R, -.7), .6, .8); b.fade(-27, 4, 27, 18, '#8a6238', .85, 0); grime(b, [-24, 6, 24, 26], '#9a7242', 12, .7) }); paintShoe(b, R, tone(R, -.35), { hs: 2.6, boot: true, dust: .95 })
    weave(b, KREI, '#b98d4c', { step: 34, band: '#7a5428', high: .72 }); smalls(b, { strap: '#c9b48a' }, [tone(q.b, -.02), blend(q.b, '#e8c04a', .4), '#8fb04a'])
  },
  hang(b, x, swing) { x[0].rotation.set(-.13 - Math.abs(swing) * .3, 0, swing * .2) },
  air: {
    base(q, t, k, h) { q.sp += 3; q.np -= 6; const g = h.L + h.R > 0 ? 1 : 1; limb(q, 'L', [-3, 32, 30, 132, 12, 66], k * g); limb(q, 'R', [-3, 32, 30, 132, 12, 66], k * g) },
    walk(w, p, k) { const r = Math.sin(p * TAU); w.sp += 3 * k; w.np -= 5 * k; limb(w, 'L', [-3 + r * 4, 32, 30, 130, 12, 66], k * .95); w.hr *= 1 + .2 * k; w.gR += 20 * k },
    run(w, p, k) { w.sp += 6 * k; w.np -= 8 * k; limb(w, 'L', [2, 32, 30, 128, 12, 70], k); limb(w, 'R', [2, 32, 30, 128, 12, 70], k); w.cy *= 1 - .4 * k },
    habits: [
      // reads the clouds
      { len: 4, play(q, t, e) { limb(q, 'R', [98, 30, -20, 104, 0, 8], e); q.np -= 17 * e; q.ny += Math.sin(t * 1.1) * 22 * e; q.sp -= 7 * e } },
      { len: 2.6, play(q, t, e) { const s = Math.sin(clamp((t - .4) / 1) * Math.PI); q.cp += 5 * s * e; q.py += s * .018 * e; q.uL += 2 * s * e; q.uR += 2 * s * e } },
      { len: 3.6, play(q, t, e) { q.hp += 7 * e; q.sp += 9 * e; q.np += 6 * e; limb(q, 'R', [30, 18, 10, 26 + Math.sin(t * 3) * 4, 0, 24], e); q.ny -= 16 * e } }], wait: [2, 5],
  },
}
const KREI = new Frame(EXT.r, 0, 100, 0, 18)

/** Flower seller: an armful of colour with a hat on top. */
export const bunga: Recipe = {
  label: 'Penjual bunga', note: 'Untuk siapa? Untuk minta maaf, biasanya.', female: true, age: .42, height: [.89, .96], ax: .162, head: 'long', outfit: 'gamis',
  group: 'Pasar dan toko', hours: [[6, 19]], places: ['taman', 'pasar', 'alun-alun', 'wisata'], brave: .3, keeps: ['oleh', 'buah'], share: .035,
  mix: { women: 1, years: ['dewasa', 'muda', 'tua', 'muda'], builds: ['sedang', 'kurus', 'gempal'], men: ['lebar'], ladies: ['lebar', 'lebar', 'ikat', 'hijab', 'kepang'], sets: [['#f0d9a8', '#d8566a', '#6b8f5a', '#e8a13a', '#8a5638'], ['#e8a0a8', '#7a5fb0', '#44607a', '#f2d05a', '#5a4030'], ['#a8c8a0', '#e8843c', '#8a4a5e', '#f0e2b8', '#6b4a34'], ['#f2c25e', '#d14a5c', '#3f6e6a', '#f5ecd4', '#7a4a34'], ['#b9b0dc', '#e86a7a', '#5a5a86', '#f4d878', '#4a3a34'], ['#f0b490', '#5a9a8a', '#7a4438', '#fbe8b8', '#6a4430']], prints: 3, cuts: 2, first: { build: 'sedang', years: 'dewasa', face: 'lembut', mane: 'lebar', skin: '#c08a62', hair: '#1f1713', print: 0 } },
  style: { stride: .93, arms: .9, sway: 1.5, stoop: 1, wide: -.004, bounce: 1.1, toe: 7, crouch: 0 }, extra: [...LONG, [J.Chest, .06, 1.12, .2]], gear: [{ name: 'seikat bunga', bones: [12], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .918, ease: .012, flare: .002 }); if (q.mane !== 'hijab') neckBand(m, B, .006); sleeves(m, B, { to: q.mane === 'hijab' ? .872 : q.cut ? 1.06 : 1.13, ease: q.cut ? .018 : .024, end: q.mane === 'hijab' ? 'rib' : q.cut ? 'roll' : 'open' }); skirt(m, B, { from: 1.0, to: .2, ease: .024, waist: .026, flare: .06, wave: .016 }); calves(m, B, .3); shoes(m, 'sandal', B)
    // a cone of paper, and flowers looking out in all directions
    const w = held(12), a = v3(-.05, .93, .19), t = v3(.17, 1.29, .27), d = t.clone().sub(a).normalize(), s = v3(d.y, -d.x, 0).normalize(), n = v3().crossVectors(d, s), P = (u: number, r: number) => Array.from({ length: 7 }, (_, j) => { const g = (j / 7) * TAU; return a.clone().addScaledVector(d, u).addScaledVector(s, Math.cos(g) * r).addScaledVector(n, Math.sin(g) * r * .8) }); m.loft([P(0, .022), P(.16, .05), P(.36, .105), P(.4, .125)], { uv: (i, j) => WRAP.at(j * 14, i * 16), w: () => w, crease: 34, round: .3 })
    const heads: [number, number, number, number, number][] = [[.42, 0, .02, .05, 10], [.44, .07, .05, .046, 11], [.43, -.075, .05, .047, 12], [.45, .02, .1, .045, 10], [.42, .1, -.03, .043, 12], [.44, -.1, -.03, .043, 10], [.5, -.02, .03, .045, 11], [.48, .06, -.02, .04, 12], [.4, -.03, -.08, .04, 11]]; for (const [u, x, z, r, c] of heads) { const o = a.clone().addScaledVector(d, u).addScaledVector(s, x).addScaledVector(n, z); gem(m, w, o, r, swatch(c)(), .7) } for (const [x, z] of [[.13, .02], [-.13, .02], [.02, -.11], [.0, .12]]) { const o = a.clone().addScaledVector(d, .38).addScaledVector(s, x * .7).addScaledVector(n, z * .7); leafy(m, w, o, o.clone().addScaledVector(d, .14).addScaledVector(s, x * .7).addScaledVector(n, z * .7), .03, swatch(13)()) }
  },
  folds: c => foldAll(c, { w: 98, loose: .9, skirt: 'pipe', cuff: 105 }),
  paint(b, q, cl) {
    const straw = q.mane === 'lebar'; paintHeadOf(b, q, { hat: straw ? '#dcc07e' : q.b, hat2: q.b, weave: straw ? 'anyam' : q.mane === 'ikat' ? 'bunga' : 'polos', ...(q.mane === 'ikat' ? { hat2: q.d } : {}) }); const long = q.mane === 'hijab', pr = (x0: number, y0: number, x1: number, y1: number) => { if (q.print === 0) for (let y = y0; y < y1; y += 7) b.box(x0, y, x1, y + 2.6, tone(q.b, .25), .75); if (q.print === 1) flowers(b, [x0, y0, x1, y1], tone(q.b, .1), q.d, tone(q.c, .1), 11, 1.4) }
    paintTop(b, q.a, cl, { under: () => pr(-58, 82, 58, 154), over: () => { buttons(b, q.a, 100, 140, 4, tone(q.b, .1)); b.box(-58, 88, 58, 91, tone(q.a, -.25), .6) } }); paintArm(b, q.a, cl, { ...(long ? { cuff: tone(q.a, -.12), cuffAt: 89.6 } : { hem: q.cut ? 106 : 113, skin: q.skin }), under: () => pr(-17, 100, 17, 148) })
    paintSkirt(b, q.c, cl, { hem: 21, under: () => { if (q.print !== 1) flowers(b, [-58, 20, 58, 98], tone(q.d, .1), q.b, tone(q.c, -.45), 15, 2) }, over: () => { b.box(-58, 94, 58, 100, tone(q.c, -.35)); for (const y of [26, 30]) b.box(-58, y, 58, y + 1.6, tone(q.d, -.05), .85) } }); paintCalves(b, q.skin, 30); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { dust: .2 })
    b.on(WRAP, '#c8a878', () => { b.dabs(30, 0, 0, 100, 50, ['#dcc296', '#a98656'], 12, .7, .35, 1.2); for (let x = 8; x < 100; x += 14) b.seam([x, 0, x + 2, 50], '#8a6a40', .8, .6); b.box(0, 13, 100, 17, q.b); b.fade(0, 40, 100, 50, '#6a4c2a', 0, .5) }); smalls(b, { band: tone(q.a, -.15), tie: q.b, claw: '#e9c46a' }, [q.b, q.d, tone(q.b, .12), blend(q.d, '#fff4d8', .35), blend(q.b, '#e8782f', .5), '#5f9450'])
  },
  hang(b, x, swing) { hangLong(b, x); x[12].rotation.set(0, 0, swing * .18) },
  air: {
    base(q, t, k, h) { q.hr *= 1.5; q.sr *= 1.2; q.nr += 4; limb(q, 'L', [11, 9, 46, 76, 17, 30], h.L); limb(q, 'R', [8, 12, 46, 72, 6, 20], k) },
    walk(w, p, k, h) { w.hr *= 1 + .3 * k; limb(w, 'L', [11, 9, 46, 76, 17, 30], k * h.L); w.cy *= 1 - .3 * k; w.py += Math.abs(Math.sin(p * TAU)) * .005 * k; w.oR += 7 * k; w.gR = lerp(w.gR, 12, k) },
    // one hand for the hat, one for the flowers
    run(w, p, k, h) { limb(w, 'L', [13, 12, 48, 82, 17, 36], k * h.L); limb(w, 'R', [112, 40, -30, 96, 0, 24], k * .9); w.cy *= 1 - .5 * k; w.np -= 2 * k },
    habits: [
      { len: 3.4, play(q, t, e, h) { const s = Math.sin(clamp(t / 3.4) * Math.PI); q.np += 24 * s * e; q.ny += 12 * e; q.cp += 5 * s * e; limb(q, 'L', [14, 27, 45, 100, 12, 30], e * h.L * .6) } },
      { len: 3.2, play(q, t, e) { limb(q, 'R', [34, 4, 11, 63 + Math.sin(t * 3) * 5, 0, 16], e); q.sp += 4 * e; q.nr += 7 * e; q.np -= 3 * e } },
      { len: 3, play(q, t, e) { const s = Math.sin(t * 8); limb(q, 'R', [18, 10, 44, 92 + s * 4, 6 + s * 8, 34], e); q.np += 14 * e; q.ny += 10 * e } }], wait: [1.6, 4.4],
  },
}
const WRAP = new Frame(AX.r, 0, 100, 0, 50)
export const MARKET = { pasar, bakso, jagung, mart, petani, bunga }
