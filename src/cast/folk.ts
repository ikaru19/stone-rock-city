import * as THREE from 'three'
import { clamp, lerp, smooth, v3 } from '../util'
import { Frame, J, pair } from './mould'
import { Brush, TAU, blend, rgb, tone } from './brush'
import { F, brick, octo, swatch, trunk, trunkW } from './body'
import { limb } from './air'
import { bodyOf, girth } from './mix'
import { headOf, paintHeadOf } from './manes'
import { ARM_L, ARM_R, backpack, bar, cane, cup, grip, held, pot, shopping, shovel, sling, toolbox, trunkAt, upright, weave } from './gear'
import { AX, BX, EXT, LONG, SEAT, bareArms, batik, buttons, calves, checks, flowers, foldAll, grime, hangLong, hoodDown, inner, legs, lurik, neckBand, neckCloth, paintArm, paintCollar, paintInner, paintNeckCloth, paintSandal, paintSeat, paintShin, paintShoe, paintTop, paintTrousers, pocket, shell, shirtCollar, shoes, skirt, sleeves, smalls, top, trouserSeat } from './dress'
import { paintCalves, paintSkirt } from './market'
import type { Recipe } from './types'

/* ================================================================== *
 *  WARGA: the neighbours                                              *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }

/** Housewife between market and gate: house dress, cardigan, claw clip, and the news of the whole street. */
export const ibu: Recipe = {
  label: 'Ibu rumah tangga', note: 'Bukan gosip. Ini informasi lingkungan.', female: true, age: .5, height: [.88, .95], ax: .165, head: 'bun', outfit: 'gamis',
  group: 'Warga', hours: [[5, 20]], places: ['kampung', 'pasar', 'toko', 'sekolah', 'taman'], brave: .35, keeps: ['kelontong', 'baju'], share: .075,
  mix: { women: 1, years: ['dewasa', 'muda', 'dewasa', 'tua'], builds: ['sedang', 'gempal', 'kurus', 'sedang'], men: ['jedai'], ladies: ['jedai', 'bergo', 'cepol', 'jedai', 'hijab', 'bob', 'bergo'], sets: [['#e2a0a8', '#5a8f8a', '#c84a5e', '#f4e2b4', '#7a4a6a'], ['#8fc0c4', '#d98a4a', '#2f6a7a', '#fbeed0', '#b84a3a'], ['#f0c874', '#7a5a9a', '#c8662f', '#fdf2d4', '#3f6a5a'], ['#b8a4dc', '#8a9a5a', '#5a3f8a', '#f6dca0', '#a8563a'], ['#a8cc94', '#b85a7a', '#3f7a4e', '#fbe8c0', '#5a3a4a'], ['#f0a07a', '#3f6a8f', '#a8382f', '#fce6c4', '#4a5a3a'], ['#e8dcc0', '#a84a4a', '#3f6fa0', '#e8a83a', '#6a4a3a']], prints: 3, cuts: 2, first: { build: 'sedang', years: 'dewasa', face: 'manis', mane: 'jedai', skin: '#bd8458', hair: '#1f1713', print: 0 } },
  style: { stride: .9, arms: .95, sway: 1.6, stoop: 1, wide: .006, bounce: 1, toe: 9, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1); return [...LONG, [J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'tas belanja', bones: [12], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: q.cut ? 0 : .014 }), veil = q.mane === 'hijab' || q.mane === 'bergo'; top(m, B, { hem: .918, ease: .01 }); if (!veil) neckBand(m, B, .006); if (q.cut) sleeves(m, B, { to: 1.13, ease: .026, end: 'open' }); else { shell(m, B, { hem: .84, ease: .03, flare: .02, f: CARDI, open: [[.84, .13], [1.1, .1], [1.3, .076], [1.46, .056]] }); sleeves(m, B, { to: .872, ease: .02, end: 'rib' }) }
    skirt(m, B, { from: 1.0, to: .24, ease: .024, waist: .02, flare: .045, wave: .014 }); calves(m, B, .34); shoes(m, 'jepit', B); shopping(m, B, 12, BAG, [swatch(8)(), swatch(9)()])
  },
  folds: c => foldAll(c, { w: 98, loose: .9, skirt: 'pipe' }),
  paint(b, q, cl) {
    const pr = (x0: number, y0: number, x1: number, y1: number, k = 1) => { if (q.print === 0) flowers(b, [x0, y0, x1, y1], q.d, q.c, tone(q.c, .05), 13 * k, 2 * k); if (q.print === 1) batik(b, [x0, y0, x1, y1], q.c, q.d, 12 * k); if (q.print === 2) for (let y = y0, i = 0; y < y1; y += 5, i++) for (let x = x0 + (i % 2) * 4; x < x1; x += 8) b.oval(x, y, 1.5, 1.5, i % 3 ? q.d : q.c, .95) }
    paintHeadOf(b, q, { hat: q.b }); paintTop(b, q.a, cl, { under: () => pr(-58, 84, 58, 154), over: () => { b.box(-58, 126, 58, 128.4, q.c, .9); buttons(b, q.a, 131, 145, 3, q.d) } })
    if (q.cut) paintArm(b, q.a, cl, { hem: 113, skin: q.skin, under: () => pr(-17, 110, 17, 148), over: () => b.box(-17, 113, 17, 115.4, q.c) }); else { paintArm(b, q.b, cl, { cuff: tone(q.b, -.2), cuffAt: 91 }); b.on(CARDI, q.b, () => { b.wash(9, -58, 80, 58, 154, [tone(q.b, .22), tone(q.b, -.2)], 16, .4); for (let x = -57; x < 58; x += 2.4) b.seam([x, 80, x, 154], tone(q.b, -.3), .5, .35); b.fade(-58, 154, 58, 128, '#ffefc8', .3, 0); b.box(-58, 80, 58, 88, tone(q.b, -.2), .8); for (const s of [1, -1]) { b.box(s * 5, 80, s * 9, 154, tone(q.b, -.18), .85); b.box(s * 14, 94, s * 26, 106, tone(q.b, .12), .7); b.seam([s * 14, 106, s * 26, 106], tone(q.b, -.5), .8); b.soft(s * 30, 120, 6, 26, tone(q.b, -.7), .4); b.haze([s * 40, 92, s * 34, 108, s * 30, 124], 3, tone(q.b, -.5), .5) } for (let i = 0; i < 4; i++) b.oval(7, 92 + i * 13, 1, 1.1, q.d) }) }
    paintSkirt(b, q.a, cl, { hem: 25, under: () => pr(-58, 22, 58, 100, 1.1), over: () => { b.box(-58, 25, 58, 29, q.c, .9); b.box(-58, 97, 58, 100, tone(q.a, -.3), .6) } }); paintCalves(b, q.skin, 34); paintSandal(b, q.skin, q.shoe, tone(q.shoe, .3), 2, { thong: true })
    b.on(BAG, tone(q.c, .06), () => { for (let x = 0; x < 60; x += 6) for (let y = 0; y < 18; y += 3) if (((x / 6 + y / 3) | 0) % 2) b.box(x, y, x + 6, y + 3, q.d, .85); b.fade(0, 0, 60, 7, '#2a1a14', .45, 0); b.fade(0, 12, 60, 18, '#2a1a14', 0, .3) }); smalls(b, { band: q.c, claw: q.d, tie: q.c, strap: '#c9a24e' }, ['#cfe0a8', '#5f9a48'])
  },
  hang(b, x, swing) { hangLong(b, x); upright(b, x[12], ARM_R, swing * .8, 0) },
  air: {
    base(q, t, k, h) { q.hr *= 1.4; q.sr *= 1.2; q.uR -= .7 * h.R; limb(q, 'R', [0, 12, 4, 8, 0, 74], h.R); limb(q, 'L', [-15, 48, 66, 92, -11, 52], k) },
    walk(w, p, k, h) { w.gR = lerp(w.gR, 76, k * h.R); w.aR *= 1 - .5 * k * h.R; w.oR += 5 * k; w.eL += 14 * k; w.oL += 8 * k; w.cr -= 1.5 * k * h.R },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.gR = lerp(w.gR, 76, k * h.R); limb(w, 'R', [10 + r * 8, 26, 10, 46, 0, 76], k * h.R * .9); limb(w, 'L', [20 + r * 6, 10, 48, 96, 10, 24], k * .8); w.np += 3 * k },
    habits: [
      // "Jangan bilang siapa-siapa, ya": a hand beside the mouth, one step closer
      { len: 4, play(q, t, e) { limb(q, 'L', [58, 62, -25, 131, -14, 8], e); q.sp += 9 * e; q.ny += 24 * e; q.nr += 8 * e; q.np += Math.sin(t * 7) * 3 * e; q.cy += 8 * e } },
      { len: 2.8, play(q, t, e) { const s = Math.sin(t * 8); limb(q, 'L', [71, 70, -22, 125, -5, 6], e); q.sp -= 5 * e; q.np -= 7 * e; q.uL += (.5 + s * .5) * e; q.uR += (.5 + s * .5) * e; q.cp += s * 1.4 * e } },
      { len: 3, play(q, t, e) { q.ny += Math.sin(t * 1.9) * 40 * e; q.np -= 5 * e; q.cy += Math.sin(t * 1.9) * 10 * e; q.py += .008 * e } }], wait: [1.2, 3.6],
  },
}
const CARDI = new Frame(AX.r, -58, 58, 80, 154), BAG = new Frame(F.sq.r, 0, 60, 0, 18)

/** Man in a sarong: awake since four, in no hurry since then. */
export const sarung: Recipe = {
  label: 'Bapak sarungan', note: 'Baru keluar sebentar, sejak subuh.', female: false, age: .66, height: [.92, .98], ax: .18, head: 'peci', outfit: 'shirt',
  group: 'Warga', hours: [[4, 9], [16, 23]], places: ['kampung', 'musholla', 'kafe', 'jalan'], brave: .45, keeps: ['kopi', 'kelontong'], share: .055,
  mix: { women: 0, years: ['dewasa', 'tua', 'dewasa', 'muda'], builds: ['gempal', 'sedang', 'kurus', 'ringkih'], men: ['peci', 'peci', 'sisir', 'botak', 'kupluk', 'cepak'], sets: [['#e9e2d0', '#3f7a5a', '#2f5f4a', '#e2b23c', '#7a4a2c'], ['#b9cfd8', '#8a3a4a', '#6a2a3a', '#e8c46a', '#33302f'], ['#e8c99a', '#3a5a8f', '#2f4470', '#e87a3a', '#5a3626'], ['#a9b98a', '#7a4a8f', '#523068', '#f0cf6a', '#4a3a30'], ['#f2ead8', '#b8622f', '#7a3a22', '#6fb0a0', '#3a3a3d'], ['#8a9ab0', '#4a8a94', '#235a64', '#f3dca0', '#6a3c2a']], prints: 3, cuts: 2, tache: .5, glasses: .15, first: { build: 'gempal', years: 'dewasa', face: 'bulat', mane: 'peci', skin: '#a8704a', tache: 'thin', glasses: false } },
  style: { stride: .84, arms: .8, sway: 1.45, stoop: -1, wide: .02, bounce: .8, toe: 16, crouch: 0 }, extra: LONG,
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .92, ease: .016 }); if (q.cut) neckBand(m, B, .02); else neckBand(m, B, .032); sleeves(m, B, { to: q.cut ? 1.14 : .9, ease: .018, end: 'open' }); skirt(m, B, { from: .99, to: .11, ease: .016, waist: .026, flare: .004, wave: .008 }); calves(m, B, .2); shoes(m, 'jepit', B)
    // the roll at the waist that holds everything, and the second sarong across the chest
    const w = [[.955, .036], [.985, .046], [1.01, .034]].map(([y, e]) => { const [x, f, bk, z] = girth(B, y); return [y - (B.fat > 0 ? .012 : 0), x + e, f + e, bk + e, z] as [number, number, number, number, number] }); trunk(m, w, { f: ROLL, up: [0, 5, 10], w: trunkW, round: .7 }); sling(m, B, 1, SHAWL, trunkAt, .085)
  },
  folds: c => foldAll(c, { w: 100, loose: 1, skirt: 'wrap', cuff: 93 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const C = q.c, plaid = (x0: number, y0: number, x1: number, y1: number, k: number, c: string) => { const T = (t: number) => tone(c, t); for (let x = x0; x < x1; x += 15 * k) { b.box(x, y0, x + 5 * k, y1, T(-.35), .6); b.box(x + 7 * k, y0, x + 8 * k, y1, q.d, .8); b.box(x + 10 * k, y0, x + 11.6 * k, y1, T(.55), .55) } for (let y = y0; y < y1; y += 15 * k) { b.box(x0, y, x1, y + 5 * k, T(-.35), .55); b.box(x0, y + 7 * k, x1, y + 8 * k, q.d, .75); b.box(x0, y + 10 * k, x1, y + 11.6 * k, T(.55), .5) } }
    paintHeadOf(b, q, { hat: q.mane === 'peci' ? ['#22242c', '#3a2a4a', '#1f3a34'][q.print] : q.b, hat2: q.mane === 'peci' ? tone(['#22242c', '#3a2a4a', '#1f3a34'][q.print], .22) : q.d, weave: q.mane === 'kupluk' ? 'rajut' : 'polos' })
    paintTop(b, q.a, cl, { belly: B4[q.build], under: () => q.cut && q.print === 1 && [90, 98, 106, 114, 122, 130].forEach(y => b.box(-58, y, 58, y + 2.4, q.b, .7)), over: () => { if (q.cut) { if (q.print !== 1) b.text(q.print ? 'RONDA' : 'KERJA BAKTI', 0, 118, q.print ? 9 : 5.4, tone(q.b, -.1)) } else { buttons(b, q.a, 112, 146, 4, tone(q.b, .3)); for (const s of [1, -1]) { b.seam([s * 3.2, 108, s * 3.2, 150], q.b, 1, .85); b.seam([s * 5, 110, s * 5, 150], tone(q.b, .3), .6, .7) } } } }); paintArm(b, q.a, cl, q.cut ? { hem: 114, skin: q.skin } : { over: () => { b.box(-17, 84, 17, 89.4, tone(q.a, -.6)); b.box(-17, 90, 17, 94, q.b, .85) } })
    paintSkirt(b, C, cl, { hem: 12, under: () => { plaid(-58, 6, 58, 100, 1, C); b.box(40, 6, 58, 100, tone(C, -.3), .5); b.box(-58, 6, -50, 100, tone(C, -.3), .5) } }); paintCalves(b, q.skin, 20); b.on(ROLL, C, () => { plaid(-58, 0, 58, 10, .8, C); b.fade(-58, 0, 58, 4, tone(C, -.7), .8, 0); b.fade(-58, 10, 58, 6, tone(C, .4), .4, 0) })
    b.on(SHAWL, q.b, () => { plaid(0, 0, 14, 100, .34, q.b); for (const x of [3, 6.6, 10.4]) { b.haze([x, 0, x + .6, 50, x, 100], 1.1, tone(q.b, -.65), .55); b.haze([x + 1.2, 0, x + 1.6, 50, x + 1.2, 100], .9, tone(q.b, .5), .4) } }); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { thong: true, dust: .25 }); smalls(b, { band: q.cut ? tone(q.b, .1) : tone(q.a, -.08) })
  },
  hang: hangLong,
  air: {
    base(q, t, k) { q.sp -= 3; q.np += 4; q.uL += .6 * k; q.uR += .6 * k; limb(q, 'L', [19, 0, 68, 82, 11, 30], k); limb(q, 'R', [24, 0, 66, 90, 10, 30], k) },
    walk(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [-20, 18, 97, 70, -2, 40], k); limb(w, 'R', [-21, 22, 99, 80, -2, 40], k); w.sp -= 3 * k; w.np += 3 * k; w.cr += r * 2 * k },
    // one hand must hold the sarong, everybody knows why
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [13, 22, 61, 75, 9, 70], k); w.oR += 16 * k; w.sp += 3 * k; w.cr += r * 3 * k; w.np -= 3 * k },
    habits: [
      // opens, shakes, rolls: sixty years of practice in three seconds
      { len: 4, play(q, t, e) { const s = Math.sin(t * 7), o = smooth(.8, 1.2, t) * smooth(2.2, 1.8, t); limb(q, 'L', [13 + o * 4, 22 + o * 22, 61 - o * 20, 75 - o * 20 + s * 3, 9, 66], e); limb(q, 'R', [13 + o * 4, 24 + o * 22, 61 - o * 20, 78 - o * 20 - s * 3, 9, 66], e); q.np += 17 * e; q.hp += s * 1.6 * e } },
      { len: 3.6, play(q, t, e) { q.np -= 15 * e; q.sp -= 5 * e; q.ny += Math.sin(t * 1.4) * 24 * e; limb(q, 'R', [42, 23, 19, 133, -9, 26], e) } },
      { len: 2.2, play(q, t, e) { const s = Math.sin(clamp((t - .5) / .5) * Math.PI); limb(q, 'R', [71, 70, -22, 125, -5, 30], e); q.np += 20 * s * e; q.sp += 9 * s * e; q.py -= .01 * s * e } }], wait: [2, 5],
  },
}
const B4: Partial<Record<string, number>> = { gempal: 104 }, ROLL = new Frame(BX.r, -58, 58, 0, 10), SHAWL = new Frame([AX.r[0], AX.r[1], AX.r[0] + 66, AX.r[3]], 0, 14, 0, 100)

/** Grandmother: small steps, small bag, nobody has ever seen the bottom of it. */
export const nenek: Recipe = {
  label: 'Nenek', note: 'Sudah makan? Belum. Pasti belum.', female: true, age: .92, height: [.85, .9], ax: .156, head: 'bun', outfit: 'gamis',
  group: 'Warga', hours: [[5, 18]], places: ['kampung', 'pasar', 'musholla', 'taman'], brave: .3, keeps: ['obat', 'jahe'], share: .04,
  mix: { women: 1, years: ['tua'], builds: ['ringkih', 'sedang', 'ringkih', 'gempal'], men: ['sanggul'], ladies: ['sanggul', 'kerudung', 'sanggul', 'bergo'], sets: [['#8a5a8f', '#e9cf9a', '#4a3226', '#c9a04a', '#5a3a2c'], ['#5a8a7a', '#f0d8b0', '#5c3428', '#d8744a', '#33302e'], ['#c0705a', '#e2dcc4', '#3f3a4a', '#7a9a6a', '#6b4430'], ['#5f7aa8', '#f2e0b8', '#54382a', '#d0607a', '#43332c'], ['#c99a3f', '#e8e0ce', '#4a2f3a', '#5f8f9a', '#5a4030'], ['#a8506a', '#d8e0cc', '#3d4438', '#e0b04a', '#4a342a']], prints: 3, cuts: 2, glasses: .4, first: { build: 'ringkih', years: 'tua', face: 'keriput', mane: 'sanggul', skin: '#b98660', hair: '#d3cfc8', glasses: false, print: 0 } },
  style: { stride: .62, arms: .6, sway: 1.2, stoop: 15, wide: -.006, bounce: .6, toe: 8, crouch: .012 }, extra: q => [...LONG, [J.ElL, bodyOf(q).ax, .985, 0]], gear: [{ name: 'tas anyam', bones: [12], hand: '' }], headScale: 1.16,
  shape(m, q) {
    const { B } = headOf(m, q, { slope: 1.35 }); top(m, B, { hem: .86, ease: .008, flare: .006 }); neckBand(m, B, .004); sleeves(m, B, { to: .885, ease: .008, end: 'open', ring: 8 }); skirt(m, B, { from: .96, to: .12, ease: .004, flare: -.026, wave: .004 }); calves(m, B, .2); shoes(m, 'flat', B); if (q.mane !== 'kerudung' && q.mane !== 'bergo') neckCloth(m, B, { l: q.cut ? .95 : 1.02, r: 1.0, w: .05, out: .02, f: SILK })
    const w = held(12), c = v3(B.ax, .72, 0); pot(m, w, c, [[0, .05, .085], [.05, .066, .105], [.13, .066, .105], [.14, .058, .096]], TAS, [0, 1], { n: 8, round: .5, lid: true }); for (const z of [.055, -.055]) { bar(m, w, v3(c.x, c.y + .13, z), v3(c.x, .945, z * .7), .007, swatch(6)()) } bar(m, w, v3(c.x, .945, -.042), v3(c.x, .945, .042), .008, swatch(6)())
  },
  folds: c => foldAll(c, { w: 100, loose: .65, skirt: 'wrap', cuff: 92 }),
  paint(b, q, cl) {
    const lace = tone(q.a, light(q.a) ? .5 : .42); paintHeadOf(b, q, { hat: q.mane === 'sanggul' ? q.b : tone(q.d, -.05), hat2: tone(q.b, .2), weave: q.mane === 'kerudung' ? 'bunga' : 'polos' })
    paintTop(b, q.a, cl, { light: .34, under: () => { if (q.print === 0) flowers(b, [-58, 82, 58, 154], lace, q.d, tone(q.a, .2), 10, 1.4); if (q.print === 1) for (let y = 84, i = 0; y < 154; y += 6, i++) for (let x = -58 + (i % 2) * 4; x < 58; x += 8) { b.oval(x, y, 1.6, 2.2, lace, .6); b.oval(x, y, .7, 1, q.a) } }, over: () => { for (const s of [1, -1]) { b.mark([s * 1.4, 84, s * 2.6, 112, s * 6.6, 138, s * 9, 152], 2.4, lace, .85, .02, .02); b.seam([s * .4, 84, s * 1.6, 112, s * 5.6, 138], tone(q.a, -.5), .5, .8) } for (let i = 0; i < 3; i++) { b.oval(0, 102 + i * 11, 1.5, 1.5, tone(q.d, -.2)); b.oval(-.3, 102.4 + i * 11, .7, .7, tone(q.d, .6)) } b.box(-58, 84, 58, 86.6, lace, .8) } }); paintArm(b, q.a, cl, { under: () => { if (q.print === 0) flowers(b, [-17, 90, 17, 148], lace, q.d, tone(q.a, .2), 9, 1.3) }, over: () => b.box(-17, 88, 17, 90.6, lace, .8) })
    paintSkirt(b, q.c, cl, { hem: 13, under: () => batik(b, [-58, 4, 58, 100], tone(q.c, .5), tone(q.d, .2), 9), over: () => { for (const x of [-3, 0, 3]) b.seam([x, 14, x * .8, 90], tone(q.c, -.6), .9, .7) } }); paintCalves(b, q.skin, 20); paintShoe(b, q.shoe, tone(q.shoe, -.4), { hs: 1.6 })
    paintNeckCloth(b, q.b, { f: SILK, bands: q.d }); weave(b, TAS, '#c9a05a', { step: 22, band: tone(q.a, -.1), high: .4 }); smalls(b, { band: lace, strap: '#8a6236', tie: q.d }, ['#c9a24e', '#f0d68a'])
  },
  hang(b, x, swing) { hangLong(b, x); upright(b, x[12], ARM_L.slice(0, 5), swing * .6) },
  air: {
    base(q, t, k) { q.sp += 5; q.cp += 5; q.np -= 11; limb(q, 'L', [9, 9, 52, 88, 14, 26], Math.max(k, .7)); limb(q, 'R', [11, 14, 56, 84, 12, 26], k); q.nr += Math.sin(t * 1.3) * 1.4 },
    walk(w, p, k) { w.sp += 5 * k; w.cp += 5 * k; w.np -= 10 * k; limb(w, 'L', [9, 9, 48, 86, 14, 30], k); w.aR *= 1 - .4 * k; w.eR += 26 * k; w.cr += Math.sin(p * TAU) * 2 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp += 6 * k; w.cp += 5 * k; w.np -= 12 * k; limb(w, 'L', [16 + r * 3, 10, 44, 96, 12, 34], k); limb(w, 'R', [24 - r * 5, 24, 28, 74, 0, 20], k) },
    habits: [
      { len: 3.4, play(q, t, e) { const s = Math.sin(t * 6); limb(q, 'R', [30 + s * 3, 18, 14, 60 + s * 12, 10, 14], e); q.np -= 4 * e; q.nr += 7 * e; q.ny += 12 * e } },
      // looks for something in the bag; it was there yesterday
      { len: 4.4, play(q, t, e) { const s = Math.sin(t * 5); limb(q, 'R', [12 + s * 3, 18, 62, 74 + s * 6, 18, 30], e); q.np += 19 * e; q.ny += 22 * e; q.cy += 7 * e } },
      { len: 3.2, play(q, t, e) { limb(q, 'R', [-14, 40, 88, 84, 0, 26], e); q.sp -= 13 * e; q.cp -= 5 * e; q.np -= 3 * e } }], wait: [2, 5.5],
  },
}
const SILK = new Frame(F.x2.r, 0, 10, 0, 70), TAS = new Frame(F.sq.r, 0, 100, 0, 18)

/** Grandfather: three legs, two pairs of glasses, one opinion. */
export const kakek: Recipe = {
  label: 'Kakek', note: 'Dulu di sini sawah semua. Dulu juga sudah macet.', female: false, age: .93, height: [.9, .95], ax: .163, head: 'cap', outfit: 'vest',
  group: 'Warga', hours: [[5, 11], [15, 19]], places: ['kampung', 'taman', 'musholla', 'alun-alun', 'kafe'], brave: .3, keeps: ['obat', 'kopi'], share: .04,
  mix: { women: 0, years: ['tua'], builds: ['ringkih', 'kurus', 'gempal', 'ringkih'], men: ['pet', 'peci', 'pet', 'botak', 'kupluk'], sets: [['#a8683a', '#e6dcc0', '#5a5648', '#6a3a2c', '#4a3226'], ['#4f7468', '#efe3c8', '#4a4038', '#c08a3a', '#33302e'], ['#8a4a50', '#dfe2d4', '#40464f', '#d8b46a', '#5a3a2a'], ['#5a6a94', '#f0e2ba', '#5c4c3c', '#b8502f', '#3a302a'], ['#8f8a4a', '#e8d8c0', '#3f3c44', '#7a4a2c', '#4e3a2c'], ['#76598a', '#ece4cc', '#4c4a40', '#cfa048', '#38302c']], prints: 3, cuts: 2, glasses: .75, tache: .55, first: { build: 'ringkih', years: 'tua', face: 'kendur', mane: 'pet', skin: '#b17d56', hair: '#d3cfc8', glasses: true, tache: 'thin' } },
  style: { stride: .68, arms: .55, sway: .9, stoop: 13, wide: .012, bounce: .65, toe: 15, crouch: .014 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'tongkat', bones: [0], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q, { slope: 1.4 }); inner(m, B, 1.02, .004); shell(m, B, { hem: .9, ease: .016, open: [[.9, .03], [1.06, .012], [1.18, .02], [1.3, .045], [1.46, .07]] }); shirtCollar(m, B, 1); sleeves(m, B, { to: q.cut ? 1.05 : .87, ease: .016, end: q.cut ? 'roll' : 'open', watch: 6 }); trouserSeat(m, B, 0, 1.0); legs(m, B, { loose: .1 }); shoes(m, q.cut ? 'jepit' : 'boot', B, .97); cane(m, B, 0, .905, swatch(8)(), swatch(9)())
  },
  folds: c => foldAll(c, { w: 104, loose: .7, cuff: 92, pile: 1.2 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'peci' ? '#25262d' : q.mane === 'kupluk' ? q.a : tone(q.c, .12), hat2: q.mane === 'peci' ? '#3a3c46' : q.d, weave: q.mane === 'pet' ? 'kotak' : q.mane === 'kupluk' ? 'rajut' : 'polos' }); const K = (t: number) => tone(q.a, t)
    // a vest somebody knitted for him, therefore warm
    paintTop(b, q.a, cl, { k: .75, light: .3, under: () => { if (q.print === 0) for (let y = 92, i = 0; y < 150; y += 11, i++) for (let x = -58 + (i % 2) * 7; x < 60; x += 14) { b.poly([x, y - 6, x + 5.4, y, x, y + 6, x - 5.4, y], i % 2 ? q.d : K(.42), .8); b.seam([x - 7, y - 6, x + 7, y + 6], K(-.45), .5, .7) } if (q.print === 1) for (const y of [98, 116, 134]) { b.box(-58, y, 58, y + 3, q.d, .9); b.box(-58, y + 4.4, 58, y + 5.8, K(.5), .8) } }, over: () => { for (let x = -57; x < 58; x += 1.7) b.seam([x, 88, x, 154], K(-.4), .35, .4); b.box(-58, 88, 58, 94, K(-.22), .85); for (const s of [1, -1]) { b.box(s * 5, 88, s * 8, 154, K(-.25), .9); for (let i = 0; i < 4; i++) if (s > 0) b.oval(6.5, 95 + i * 9, .9, .9, '#e9dfc6') } } })
    paintArm(b, q.b, cl, { ...(q.cut ? { hem: 105, skin: q.skin } : { cuff: tone(q.b, -.1), cuffAt: 91 }), under: () => { if (q.print !== 2) checks(b, [-17, 84, 17, 148], tone(q.b, -.3), q.a, 7, .3) } }); paintInner(b, q.b, cl, { over: () => { if (q.print !== 2) checks(b, [-22, 88, 22, 150], tone(q.b, -.3), q.a, 7, .3); buttons(b, q.b, 118, 144, 4, '#f4ecd8') } }); paintCollar(b, q.b)
    paintTrousers(b, q.c, cl, { crease: true, wear: .5 }); paintSeat(b, q.c, cl, { over: () => { b.box(-58, 95, 58, 99, '#3a261c'); b.box(-3.4, 94.4, 3.4, 99.6, '#c9a24e') } }, SEAT); if (q.cut) paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { dust: .1 }); else paintShoe(b, q.shoe, '#2b2320', { hs: 2.4, boot: true, laces: '#c9b893' }); smalls(b, { strap: '#c9b27a' }, ['#7a4a2a', '#54301c'])
  },
  hang(b, x, swing) { upright(b, x[0], ARM_R, swing * 1.5) },
  air: {
    base(q, t, k, h) { q.sp += 4; q.cp += 4; q.np -= 9; q.uL += .6; q.uR += .6; limb(q, 'R', [5, 21, 33, 53, -22, 66], h.R); limb(q, 'L', [-18, 22, 92, 72, 0, 34], k) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); w.sp += 4 * k; w.cp += 3 * k; w.np -= 8 * k; limb(w, 'R', [5 + r * 11, 20, 20, 44 - r * 6, -22 + r * 8, 68], k * h.R); limb(w, 'L', [-18, 22, 92, 72, 0, 34], k); w.cr -= r * 2 * k },
    // the stick is suddenly not needed at all
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.sp += 5 * k; w.np -= 10 * k; limb(w, 'R', [34 + r * 10, 30, 6, 74, 0, 76], k * h.R); limb(w, 'L', [24 - r * 12, 20, 20, 84, 0, 60], k) },
    habits: [
      { len: 3.8, play(q, t, e) { const s = Math.sin(t * 5); limb(q, 'L', [40, 40, -16, 82 + s * 8, 6 + s * 14, 22], e); q.np -= 5 * e; q.nr += 6 * e; q.sp -= 4 * e } },
      { len: 3.4, play(q, t, e) { limb(q, 'L', [58, 30, 28, 138, 0, 44], e); q.np += (8 + Math.sin(t * 2) * 6) * e; q.sp += 3 * e } },
      { len: 3, play(q, t, e, h) { const s = Math.max(0, Math.sin(t * 9)); limb(q, 'R', [9 + s * 3, 21, 33, 58 + s * 5, -22, 66], e * h.R); q.np -= 6 * e; q.ny += Math.sin(t * 2) * 18 * e } }], wait: [2, 5.5],
  },
}

/** Small child with a pinwheel: walking is a waste of running. */
export const bocah: Recipe = {
  label: 'Anak kecil', note: 'Kenapa? Terus kenapa? Kenapa begitu?', female: false, age: .08, height: [.62, .74], ax: .152, head: 'short', outfit: 'tee', kid: true,
  group: 'Warga', hours: [[6, 18]], places: ['kampung', 'taman', 'alun-alun', 'wisata'], brave: 0, keeps: [], share: .05, headScale: 1.42,
  mix: { women: .5, years: ['anak'], builds: ['kecil'], faces: ['bocah', 'gembil'], men: ['cepak', 'poni', 'ember', 'sisir', 'pompom', 'topiBalik'], ladies: ['kepang', 'poni', 'kepang', 'pompom', 'bob', 'kuncir', 'bergo'], sets: [['#f2b233', '#3f8fc4', '#3a5a8a', '#e8503a', '#f0ece0'], ['#e8604a', '#f2c84a', '#4a7a5a', '#fbf0d0', '#3a6aa8'], ['#58b0a8', '#f08a5a', '#8a4a3a', '#f9e27a', '#e0503f'], ['#8f6fd0', '#f6c65a', '#3f4a78', '#7fd0b0', '#f2ede2'], ['#7cbf4e', '#e86a8a', '#7a5a34', '#fdf0b8', '#4a4a9a'], ['#f08aa4', '#5a7fd0', '#4a5a6a', '#ffe48a', '#e9e4d8'], ['#4f94d8', '#f2953a', '#54708a', '#fff0c8', '#c8443a']], prints: 3, cuts: 2, first: { build: 'kecil', face: 'bocah', mane: 'poni', female: false, skin: '#c48d62', hair: '#1f1713', print: 0, cut: 0 } },
  style: { stride: 1.05, arms: 1.25, sway: 1.5, stoop: 0, wide: .004, bounce: 1.9, toe: 6, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z], [J.HaR, g.x, g.y + .34, g.z + .03]] }, gear: [{ name: 'kitiran', bones: [0, 1], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q); if (q.cut) { top(m, B, { hem: .84, ease: .024, belt: .006 }); if (q.mane !== 'bergo') hoodDown(m, B); sleeves(m, B, { to: .87, ease: .022, end: 'rib' }); legs(m, B, { loose: .06, rib: true }); shoes(m, 'sneaker', B, 1.08) } else { top(m, B, { hem: .83, ease: .018, flare: .012 }); neckBand(m, B, .008); sleeves(m, B, { to: 1.13, ease: .02, end: 'open' }); legs(m, B, { to: .5, loose: .2 }); shoes(m, q.v % 2 ? 'sneaker' : 'sandal', B, 1.08) } trouserSeat(m, B, 0, 0)
    const g = grip(B, -1), a = held(0), w = held(1), c = v3(g.x, g.y + .34, g.z + .03); bar(m, a, v3(g.x, g.y - .06, g.z), v3(g.x, g.y + .35, g.z), .0085, swatch(8)(), 4); for (let i = 0; i < 4; i++) { const t = (i / 4) * TAU, u = v3(Math.cos(t), Math.sin(t), 0), n = v3(-Math.sin(t), Math.cos(t), 0); m.part(30, .2); const P = [c.clone(), c.clone().addScaledVector(u, .115), c.clone().addScaledVector(u, .1).addScaledVector(n, .085), c.clone().addScaledVector(u, .03).addScaledVector(n, .05).add(v3(0, 0, .035))].map(p => m.v(p, w)), U = swatch(9 + i)(); m.face(P, [U, U, U, U], c.clone().add(v3(0, 0, -1))) } brick(m, c.clone().add(v3(0, 0, .012)), v3(.012, .012, .012), w, { uv: swatch(13) })
  },
  folds: (c, q) => foldAll(c, { w: 98, loose: 1.1, leg: q.cut ? 'long' : 'short' }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const knit = q.mane === 'pompom'; paintHeadOf(b, q, { hat: q.b, hat2: q.d, weave: knit ? 'rajut' : 'polos' }); const S = (t: number) => tone(q.skin, t), W = '#fbf3dc'
    paintTop(b, q.a, cl, { over: () => { if (q.print === 0) duck(b, 0, 118, 1.35, '#fff6dc', tone(q.b, light(q.a) ? -.1 : .2)); if (q.print === 1) { for (const y of [90, 101, 112, 123, 134]) b.box(-58, y, 58, y + 5, q.b, .9) } if (q.print === 2) { b.poly([-4, 108, 4, 108, 5, 122, 0, 132, -5, 122], W); b.poly([-4, 108, -9, 103, -5, 116], q.b); b.poly([4, 108, 9, 103, 5, 116], q.b); b.oval(0, 121, 2.3, 2.3, q.b); b.poly([-2.6, 107, 2.6, 107, 0, 99], q.d) } b.box(-58, 76, 58, q.cut ? 87 : 84, tone(q.a, -.18), q.cut ? .85 : .5); if (q.cut) { for (let x = -57; x < 58; x += 1.8) b.seam([x, 76, x, 87], tone(q.a, -.5), .5, .45); b.poly([-20, 92, 20, 92, 14, 106, -14, 106], tone(q.a, .1), .5); b.seam([-20, 92, -14, 106, 14, 106, 20, 92], tone(q.a, -.5), .5, .7) } } })
    paintArm(b, q.a, cl, q.cut ? { cuff: q.b, cuffAt: 91, over: () => q.print === 1 && [104, 115, 126, 137].forEach(y => b.box(-17, y, 17, y + 5, q.b, .9)) } : { hem: 113, skin: q.skin, strong: 0, over: () => { b.box(-17, 113, 17, 115.6, q.b); if (q.print === 1) for (const y of [120, 131]) b.box(-17, y, 17, y + 5, q.b, .9) } }); paintCollar(b, q.a)
    paintTrousers(b, q.c, cl, { wear: .5, dust: .25, stripe: q.print === 1 ? q.d : undefined, over: () => { if (!q.cut) { paintShin(b, q.skin, 50, S, { sock: q.v % 2 ? [W, 17] : undefined }); b.poly([-3, 43, 2.4, 43.6, 3, 39.6, -2.6, 39.2], '#e9c9a0'); b.box(-.7, 40.4, .5, 42.6, '#d9a884') } } }); paintSeat(b, q.c, cl, { over: () => b.box(-58, 93, 58, 97, tone(q.c, -.25)) }, SEAT); if (q.cut || q.v % 2) paintShoe(b, q.shoe, '#f4efe2', { hs: 3, laces: q.d, band: q.b, dust: .3 }); else paintSandal(b, q.skin, q.b, tone(q.b, -.3), 2.2, { dust: .3 })
    smalls(b, { band: q.b, tie: q.b, claw: q.d }, ['#d9b070', '#e8503a', '#f7c83a', '#3f9fc4', '#6fb84a', '#fffaf0'])
  },
  hang(b, x, swing, t) { upright(b, x[0], ARM_R, .18, 0, -.35); const p = x[1].position; p.set(0, .34, .03).applyQuaternion(x[0].quaternion).add(x[0].position); x[1].quaternion.copy(x[0].quaternion).multiply(SPIN.setFromAxisAngle(ZZ, -t * (3 + Math.abs(swing) * 60))) },
  air: {
    base(q, t, k, h) { q.hr += Math.sin(t * 2.4) * 2.4; q.cy += Math.sin(t * 2.4) * 5; q.np -= 5; limb(q, 'R', [16, 62, -34, 84, 0, 66], h.R); q.oL += 8 * k; q.gL = lerp(q.gL, 14, k) },
    // hop, hop, hop
    walk(w, p, k, h) { const s = Math.abs(Math.sin(p * TAU)); w.py += s * .03 * k; w.np -= 5 * k; limb(w, 'R', [22 + s * 8, 62, -32, 84, 0, 66], k * h.R); w.aL *= 1 + .5 * k; w.oL += 12 * k; w.gL = lerp(w.gL, 12, k); w.nr += Math.sin(p * TAU) * 4 * k },
    // the arms are wings, the pinwheel is the engine
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [104, 22, -4, 24, 0, 66], k * h.R); limb(w, 'L', [-6, 78 + r * 6, 0, 12, 0, 8], k); w.cr += r * 5 * k; w.np -= 8 * k; w.sp += 3 * k; w.py += Math.abs(r) * .012 * k },
    habits: [
      { len: 2.4, play(q, t, e) { const j = Math.max(0, Math.sin(t * 7.8)); q.py += j * .07 * e; limb(q, 'L', [120 + j * 30, 26, -20, 40, 0, 10], e); q.np -= 9 * e } },
      { len: 3, play(q, t, e, h) { limb(q, 'R', [54, 8, 20, 112, 0, 66], e * h.R); q.np += 4 * e; q.cp += (Math.sin(t * 3) > 0 ? 4 : -3) * e } },
      { len: 3, play(q, t, e) { limb(q, 'L', [78, 28, -8, 10, 0, 40], e); q.np -= 12 * e; q.ny += 18 * e; q.sp -= 5 * e; q.py += .012 * e } }], wait: [.6, 2.4],
  },
}
const SPIN = new THREE.Quaternion(), ZZ = v3(0, 0, 1)
/** A duck that has just had an idea. */
function duck(b: Brush, x: number, y: number, k: number, c: string, beak: string) { const p = (q: number[]) => q.map((v, i) => (i % 2 ? y : x) + v * k); b.oval(x + .5 * k, y - 3 * k, 6.6 * k, 4.6 * k, c); b.oval(x - 3.6 * k, y + 3 * k, 3.7 * k, 3.6 * k, c); b.poly(p([5, -1, 9.4, 2.4, 7, -4]), c); b.poly(p([-6.8, 4, -10.6, 2.8, -6.8, 1.6]), beak); b.oval(x - 4.4 * k, y + 3.8 * k, .8 * k, .9 * k, '#2a201c'); b.mark(p([-.6, -2, 2, -4.4, 5, -3]), 1 * k, tone(c, -.35), .9) }

/** Pupils of the upper school of Steenberg. The uniform is our own: cream, forest teal, coral tie. */
export const sma: Recipe = {
  label: 'Anak SMA', note: 'Tugas kelompok: satu mengerjakan, empat mendoakan.', female: true, age: .15, height: [.87, .95], ax: .16, head: 'long', outfit: 'uniform', kid: true,
  group: 'Warga', hours: [[6, 8], [12, 17]], places: ['sekolah', 'jalan', 'toko', 'taman', 'kampung'], brave: .1, keeps: [], share: .055, headScale: 1.2,
  mix: { women: .5, years: ['anak'], builds: ['kurus', 'sedang', 'kurus'], faces: ['belia', 'polos'], men: ['cepak', 'belah', 'poni', 'ikal', 'sisir'], ladies: ['hijab', 'kuncir', 'panjang', 'bob', 'hijab', 'kepang'], sets: [['#f3e8cb', '#1f5f63', '#1f5a5e', '#e2674c', '#2f2c2c'], ['#f3e8cb', '#1f5f63', '#1f5a5e', '#e2674c', '#e8e2d4'], ['#f3e8cb', '#d8a43a', '#1f5a5e', '#e2674c', '#33302f'], ['#f3e8cb', '#7a4a8f', '#1f5a5e', '#e2674c', '#2a2a2e'], ['#f3e8cb', '#c4504a', '#1f5a5e', '#e2674c', '#ddd6c8'], ['#f3e8cb', '#4f7ab0', '#1f5a5e', '#e2674c', '#3a3230']], prints: 2, cuts: 2, glasses: .25, first: { build: 'kurus', face: 'belia', mane: 'kuncir', female: true, skin: '#c48c60', hair: '#17110f', glasses: false } },
  style: { stride: 1, arms: 1.05, sway: 1.05, stoop: 5, wide: -.01, bounce: 1.3, toe: 5, crouch: 0 }, extra: q => (q.female ? [...LONG, [J.Chest, 0, 1.3, -.1]] : [[J.Chest, 0, 1.3, -.1]]), gear: [{ name: 'tas sekolah', bones: [-1], hand: '' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .012 }); top(m, B, { hem: q.female ? .93 : q.cut ? .9 : .85, ease: q.female ? .009 : q.cut ? .012 : .02, flare: q.female ? 0 : .004 }); if (q.mane !== 'hijab') shirtCollar(m, B, .9); sleeves(m, B, { to: q.mane === 'hijab' ? .87 : 1.13, ease: .018, end: 'open', watch: 9 }); if (q.female) { skirt(m, B, { from: .99, to: .13, ease: .019, waist: .026, flare: .022, wave: .012 }); calves(m, B, .22) } else { trouserSeat(m, B); legs(m, B, { loose: -.02 }) } shoes(m, 'sneaker', B)
    backpack(m, B, q.female ? 12 : 0, q.female ? RANSEL : RANSEL2, { w: .15, h: .37, d: .15, y: 1.0, strap: 6 }); if (q.mane !== 'hijab') { const [, f, , z] = girth(B, 1.38), [, f2, , z2] = girth(B, 1.14), z0 = z + f + .034, z1 = Math.max(z0, z2 + f2 + .032); brick(m, v3(0, 1.405, z0 - .012), v3(.02, .018, .009), [J.Chest, 1], { uv: swatch(8) }); m.loft([[1.39, .014, z0], [1.2, .031, (z0 + z1) / 2 + .012], [1.13, .034, z1 + .006], [1.1, .002, z1 + .004]].map(([y, w, u]) => [v3(-w, y, u), v3(0, y, u + .006), v3(w, y, u)]), { uv: (i, j) => swatch(j === 1 ? 10 : 8)(), w: trunkAt, open: true, round: .3 }) }
  },
  folds: (c, q) => foldAll(c, { w: 100, loose: .95, cuff: 100, skirt: q.female ? 'pipe' : undefined }), drape: q => (q.female ? 'rok' : 'celana'),
  paint(b, q, cl) {
    const A = q.a, C = q.c; paintHeadOf(b, q, { hat: q.print ? C : tone(A, -.05), neck: q.mane === 'hijab' ? tone(C, -.2) : undefined })
    paintTop(b, A, cl, { over: () => { buttons(b, A, 92, 142, 6, '#f9f2df'); pocket(b, A, 18, 130, 12, 12); b.poly([13.4, 127.6, 22.4, 127.6, 22.4, 122, 17.9, 118.6, 13.4, 122], C); b.poly([17.9, 126.4, 20.6, 121.6, 15.2, 121.6], q.d); b.box(-23, 124, -11, 127, C, .9); b.box(-58, 84, 58, 88, tone(A, -.2), .5) } }); paintArm(b, A, cl, q.mane === 'hijab' ? { cuff: tone(A, -.1), cuffAt: 90 } : { hem: 113, skin: q.skin, strong: .15, over: () => { b.box(-17, 113, 17, 116, C); b.poly([-13, 136, -5, 136, -5, 131, -9, 127.6, -13, 131], q.d) } }); if (q.mane !== 'hijab') paintCollar(b, A, { edge: C })
    if (q.female) { paintSkirt(b, C, cl, { hem: 14, over: () => { b.box(-58, 95, 58, 100, tone(C, -.35)); b.box(-2.2, 95.4, 2.2, 98.8, '#a9b0b3') } }); paintCalves(b, q.skin, 22, ['#f6f0e2', 15]) } else { paintTrousers(b, C, cl, { crease: true, wear: .25 }); paintSeat(b, C, cl, { over: () => { b.box(-58, 93, 58, 97, '#2a2220'); b.box(-3, 92.4, 3, 97.6, '#c9ced2') } }, SEAT) } paintShoe(b, q.shoe, '#f2ede0', { hs: 2.8, laces: light(q.shoe) ? C : '#f2ede0', dust: .15 })
    const G = q.v % 3 ? q.b : tone(q.b, .1), f = q.female ? RANSEL : RANSEL2; b.on(f, G, () => { b.wash(7, 0, 0, 100, 60, [tone(G, .25), tone(G, -.25)], 20, .4); b.box(24, 6, 76, 30, tone(G, .14), .9); b.seam([24, 30, 76, 30], tone(G, -.6), 1.4, .9); b.seam([24, 32, 76, 32], '#cfd3d6', .8, .9); b.seam([14, 46, 86, 46], tone(G, -.55), 1.4, .8); b.fade(0, 0, 100, 10, tone(G, -.6), .6, 0); b.oval(38, 18, 5, 4.4, q.d); b.oval(36.4, 19, .9, .9, '#2a2020'); b.oval(39.6, 19, .9, .9, '#2a2020'); b.seam([35.6, 16.4, 38, 15.2, 40.4, 16.4], '#2a2020', .8); b.poly([58, 12, 66, 12, 62, 24], '#f7d65a') }); smalls(b, { strap: tone(G, -.2), tie: q.d, claw: q.d }, [q.d, '#3a3a40', tone(q.d, -.3)])
  },
  hang(b, x, swing) { if (x.length > 1) hangLong(b, x); const p = x[x.length - 1]; p.rotation.set(-Math.abs(swing) * .4, 0, swing * .3) },
  air: {
    base(q, t, k) { q.hr *= 1.4; q.sp += 1; limb(q, 'L', [-3, 32, 30, 132, 12, 58], k); limb(q, 'R', [-3, 32, 30, 132, 12, 58], k) },
    walk(w, p, k) { limb(w, 'L', [-3, 32, 30, 130, 12, 58], k); w.py += Math.abs(Math.sin(p * TAU)) * .008 * k; w.nr += Math.sin(p * TAU) * 2.4 * k; w.np -= 2 * k },
    // the bell has already rung
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [0, 30, 30, 126, 12, 62], k); w.sp += 5 * k; w.np -= 7 * k; w.oR += 8 * k; w.cr += r * 2 * k },
    habits: [
      { len: 3, play(q, t, e) { const s = Math.sin(t * 8.5); limb(q, 'R', [71, 70, -22, 125, -5, 14], e); q.cp += (4 + s * 2) * e; q.np += 7 * e; q.ny += 16 * e; q.uL += .7 * e; q.uR += .7 * e } },
      { len: 2.6, play(q, t, e) { const s = Math.sin(clamp((t - .4) / .9) * Math.PI); q.py += .03 * s * e; q.sp += 6 * s * e; q.uL += 1.4 * s * e; q.uR += 1.4 * s * e } },
      { len: 3.4, play(q, t, e) { q.ny += Math.sin(t * 1.8) * 36 * e; q.cy += Math.sin(t * 1.8) * 12 * e; q.hr += Math.sin(t * 1.8) * 3 * e } }], wait: [1.2, 3.6],
  },
}
const RANSEL = new Frame(AX.r, 0, 100, 0, 60), RANSEL2 = new Frame(EXT.r, 0, 100, 0, 60)

/** Student: clothes two sizes up, thesis two years down. */
export const mahasiswa: Recipe = {
  label: 'Mahasiswa', note: 'Skripsinya hampir selesai. Judulnya sudah ada.', female: false, age: .22, height: [.93, 1.01], ax: .172, head: 'short', outfit: 'shirt',
  group: 'Warga', hours: [[8, 24]], places: ['kampus', 'kafe', 'jalan', 'taman', 'toko'], brave: .3, keeps: ['kopi', 'baju'], share: .065,
  mix: { women: .5, years: ['muda'], builds: ['kurus', 'sedang', 'kurus', 'gempal'], men: ['belah', 'ikal', 'belah', 'kupluk', 'kuncir', 'cepak'], ladies: ['jedai', 'hijab', 'bob', 'ember', 'panjang', 'cepol'], sets: [['#b5533c', '#efe6d0', '#6b7c94', '#3f6f64', '#e9e3d3'], ['#5f7f5a', '#e8c46a', '#c9b48c', '#b8503a', '#f0ebdf'], ['#4a5f94', '#f0dfc4', '#3f3f46', '#e8a03c', '#8a4a34'], ['#c9a23f', '#4a3f5a', '#7d6a55', '#5a8f94', '#efe9da'], ['#8a5f86', '#e4e2d2', '#4c6a7a', '#e2784a', '#d9d2c0'], ['#d98a6a', '#3f5a58', '#a89a7c', '#f3e3b0', '#4a4a50'], ['#6fa0a4', '#f3e4c8', '#54483f', '#c8503f', '#f0ebdf']], prints: 2, cuts: 2, glasses: .65, first: { build: 'kurus', face: 'lonjong', mane: 'belah', female: false, skin: '#bd8659', glasses: true, print: 0, cut: 0, hair: '#1f1713' } },
  style: { stride: .97, arms: .75, sway: 1.15, stoop: 9, wide: .006, bounce: 1.1, toe: 9, crouch: .004 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'es kopi', bones: [0], hand: 'R' }],
  shape(m, q) {
    const e = .036, { B } = headOf(m, q, { over: .03 }), veil = q.mane === 'hijab'; if (q.cut) { top(m, B, { hem: .83, ease: e, belt: .01 }); if (!veil) neckBand(m, B, .014) } else { inner(m, B, .84, .008); shell(m, B, { hem: .78, ease: e, flare: .018, open: [[.78, .14], [1.0, .12], [1.2, .095], [1.36, .07], [1.46, .056]] }); if (!veil) shirtCollar(m, B, 1.5) } sleeves(m, B, { to: q.cut ? .87 : .88, ease: .032, end: q.cut ? 'rib' : 'open' }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .22 }); shoes(m, 'sneaker', B, 1.04); cup(m, B, 0, KOPI)
    if (!veil) { const [x, f, bk, z] = girth(B, 1.44), P = octo(10, 0, 0, z + .01, x + .012, f + .05, bk + .03, .74), R = [.012, 0, -.012, 0]; const H = [6, 7, 8, 9, 0, 1, 2, 3, 4].map(j => P[j]); m.loft(H.map(p => { const o = v3(p.x, 0, p.z - z).normalize(); return R.map((r, i) => p.clone().addScaledVector(o, r).setY(1.478 + (i === 1 ? .011 : i === 3 ? -.011 : 0) - clamp((p.z + .06) * .42, 0, .06))) }), { uv: swatch(8), w: () => pair(J.Chest, J.Neck, .35), round: .6 }); for (const s of [1, -1]) { const p = H[s > 0 ? 8 : 0]; brick(m, v3(p.x - s * .012, 1.415, p.z + .008), v3(.026, .038, .018), pair(J.Chest, J.Neck, .25), { rot: new THREE.Euler(-.35, s * .5, 0), taper: .25, uv: i => swatch(i === 0 ? 9 : 8)() }) } }
  },
  folds: c => foldAll(c, { w: 95, loose: 1.45, pile: 1.6, knee: .7 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'hijab' ? q.d : q.mane === 'kupluk' ? q.d : q.c, hat2: q.b, weave: q.mane === 'kupluk' ? 'rajut' : 'polos' }); const dk = tone(q.a, -.45), flan = (x0: number, y0: number, x1: number, y1: number) => { if (q.print) lurik(b, [x0, y0, x1, y1], [dk, q.b, tone(q.a, .35)]); else checks(b, [x0, y0, x1, y1], dk, q.b, 12, .5) }
    if (q.cut) { paintTop(b, q.a, cl, { k: 1.1, over: () => { if (q.print) { b.text('SEMESTER', 0, 131, 5, q.b); b.text('14', 0, 121, 13, q.b) } else { const y = q.mane === 'hijab' ? 98 : 118; b.box(-24, y, 24, y + 16, q.b); b.text('BESOK', 0, y + 11, 6, q.a); b.text('SAJA', 0, y + 4.4, 6, q.a) } b.box(-58, 76, 58, 86, tone(q.a, -.2), .8); for (let x = -57; x < 58; x += 1.8) b.seam([x, 76, x, 86], tone(q.a, -.5), .5, .45) } }); paintArm(b, q.a, cl, { cuff: tone(q.a, -.2), cuffAt: 91 }) }
    else { paintInner(b, q.b, cl, { skin: q.mane === 'hijab' ? undefined : q.skin, over: () => { b.text('BAB', 0, 128, 6, q.d); b.text('SATU', 0, 121, 6, q.d) } }); paintTop(b, q.a, cl, { k: 1.1, under: () => flan(-58, 76, 58, 154), over: () => { for (const s of [1, -1]) { b.box(s * 5, 78, s * 8, 150, tone(q.a, .06), .5); b.seam([s * 8.2, 78, s * 8.2, 150], tone(q.a, -.55), .45, .8); pocket(b, q.a, s * 21, 130, 13, 12, true) } } }); paintArm(b, q.a, cl, { cuff: tone(q.a, -.15), cuffAt: 91, under: () => flan(-17, 84, 17, 148) }); paintCollar(b, q.a) }
    paintTrousers(b, q.c, cl, { denim: q.print === 0, wear: .6 }); paintSeat(b, q.c, cl, { denim: q.print === 0, over: () => { b.box(-58, 93, 58, 97, tone(q.c, -.3)); for (const s of [1, -1]) b.poly([s * 38, 90, s * 51, 90, s * 50, 80, s * 44, 78, s * 38, 80], tone(q.c, .12), .7) } }, SEAT); paintShoe(b, q.shoe, '#f3eee2', { hs: 3.4, laces: light(q.shoe) ? q.a : '#f3eee2', band: q.d })
    b.on(KOPI, '#e8e2d6', () => { b.box(0, 0, 100, 11, '#a8744a'); b.fade(0, 6, 100, 11, '#efe0c8', 0, .8); for (let i = 0; i < 12; i++) b.box(i * 9, 6 + (i % 3), i * 9 + 5, 9 + (i % 3), '#f4ece0', .55); b.box(0, 11, 100, 14, '#e6dccb'); b.box(0, 14, 100, 18, '#f6f2ea'); b.box(30, 2, 70, 8, q.d); b.text('TUNDA', 50, 5, 4, '#fff6e0') }); smalls(b, { band: tone(q.a, -.25), strap: '#2f6f5f', tie: q.d, claw: q.b }, ['#26262b', q.d])
  },
  hang(b, x) { upright(b, x[0], ARM_R, -Math.PI / 2) },
  air: {
    base(q, t, k, h) { q.sp += 3; q.np -= 1; q.hr *= 1.4; limb(q, 'R', [0, 13, 22, 99, -13, 42], h.R); limb(q, 'L', [-8, 20, 46, 78, 15, 34], k) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [2 + r * 2, 13, 22, 96, -13, 42], k * h.R); limb(w, 'L', [r * 3 - 8, 20, 46, 78, 15, 34], k); w.np += 4 * k; w.cr += r * 2 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [20, 30, 8, 92 - r * 4, -8, 46], k * h.R); w.oL += 14 * k; w.cy *= 1 - .3 * k; w.sp -= 3 * k; w.np += 3 * k },
    habits: [
      { len: 3.4, play(q, t, e, h) { limb(q, 'R', [42, 23, 19, 133, -9, 42], e * h.R); q.np += 5 * e; q.ny += Math.sin(t * 1.4) * 12 * e } },
      { len: 3.2, play(q, t, e) { const s = Math.sin(t * 7); limb(q, 'L', [98, -8, 22, 136 + s * 3, 4 + s * 5, 14], e); q.np += 7 * e; q.nr -= 8 * e } },
      { len: 2.8, play(q, t, e) { const s = Math.sin(clamp(t / 2.8) * Math.PI); q.np -= 19 * s * e; q.sp -= 6 * s * e; q.uL += 1.6 * s * e; q.uR += 1.6 * s * e } }], wait: [1.6, 4.6],
  },
}
const KOPI = new Frame(EXT.r, 0, 100, 0, 18)

/** Builder: helmet, dust, and a shovel that knows more bosses than he does. */
export const tukang: Recipe = {
  label: 'Tukang bangunan', note: 'Selesai minggu depan. Minggu depannya siapa, tidak disebut.', female: false, age: .5, height: [.94, 1.0], ax: .19, head: 'cap', outfit: 'tee',
  group: 'Warga', hours: [[7, 17]], places: ['proyek', 'kampung', 'jalan', 'toko'], brave: .6, keeps: [], share: .05,
  mix: { women: .1, years: ['dewasa', 'muda', 'dewasa', 'tua'], builds: ['tegap', 'sedang', 'kurus', 'tegap'], men: ['proyek', 'proyek', 'caping', 'handuk', 'proyek'], ladies: ['proyek'], sets: [['#6f8a9c', '#f0b52e', '#7a6a52', '#d8512f', '#a87a4a'], ['#a84f3a', '#e9e4d8', '#5a5f58', '#e8b23a', '#7a5a3a'], ['#7f8f54', '#e8702f', '#5f5448', '#f3e2b0', '#8a6238'], ['#c9b48a', '#3f86b8', '#4f5662', '#d8512f', '#6a4e34'], ['#4f6a8a', '#f0b52e', '#8a7a5c', '#8fc06a', '#94683c'], ['#8a6a86', '#6fae4a', '#5e5a4e', '#f0d060', '#7a5636']], prints: 2, cuts: 2, tache: .4, first: { build: 'tegap', years: 'dewasa', face: 'persegi', mane: 'proyek', female: false, skin: '#935e3b' } },
  style: { stride: 1, arms: .9, sway: 1.2, stoop: 4, wide: .038, bounce: .9, toe: 13, crouch: .004 }, extra: [[J.Chest, -.18, 1.2, .1]], gear: [{ name: 'sekop', bones: [0], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .85, ease: .016, flare: .004 }); neckBand(m, B); sleeves(m, B, { to: q.cut ? 1.14 : 1.05, ease: .016, end: q.cut ? 'open' : 'roll', glove: true }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .1 }); shoes(m, 'boot', B, 1.05); neckCloth(m, B, { l: 1.26, r: 1.24, w: .036, out: .022 }); shovel(m, 0, swatch(8)(), swatch(9)())
    // cargo pockets
    for (const s of [1, -1]) brick(m, v3(s * (.09 + .106 * B.leg), .6, .0), v3(.012, .07, .062), [s > 0 ? J.HpL : J.HpR, 1], { taper: 0, uv: (i, x, y) => F.leg.at(-15 + x * 6, 53 + y * 14) })
  },
  folds: c => foldAll(c, { w: 101, loose: 1, cuff: 104, pile: 1.4, knee: 1.2 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const D = '#cbb48e'; paintHeadOf(b, q, { hat: q.mane === 'caping' ? '#cfae68' : q.b, hat2: q.mane === 'caping' ? undefined : tone(q.b, -.3), weave: q.mane === 'caping' ? 'anyam' : q.mane === 'handuk' ? 'polos' : 'plastik', glove: q.cut ? undefined : tone(D, -.15) })
    paintTop(b, q.a, cl, { k: 1.1, over: () => { if (q.print) for (const x of [58, -58]) { const ink = light(q.a) ? tone(q.a, -.65) : '#f0e6d0'; b.text('LURUS', x, 126, 9.5, ink); b.text('KIRA-KIRA', x, 116.5, 6.6, ink); b.seam([x - 17, 111.4, x + 17, 112.6], ink, 1.1) } else { b.oval(0, 122, 9, 9, tone(q.d, -.05), .9); b.poly([-7, 119, 7, 119, 7, 122, 0, 128, -7, 122], tone(q.a, -.5)); b.box(-1.6, 119, 1.6, 122.4, q.d) } b.soft(0, 134, 9, 8, tone(q.a, -.6), .45); for (const s of [1, -1]) b.soft(s * 34, 128, 6, 8, tone(q.a, -.6), .4); grime(b, [-44, 78, 44, 124], D, 20, .36); grime(b, [-30, 84, 30, 116], '#efe6d4', 7, .32) } })
    paintArm(b, q.a, cl, { hem: q.cut ? 114 : 105, skin: q.skin, strong: 1, over: () => { grime(b, [-13, 86, 13, 104], D, 8, .4) } }); paintTrousers(b, q.c, cl, { wear: .8, dust: .7, patch: true, over: () => { grime(b, [-22, 8, 22, 66], D, 16, .55); b.box(-15, 53, -9, 67, tone(q.c, -.1), .7); b.box(-15.4, 63, -8.6, 67.4, tone(q.c, .14), .9) } }); paintSeat(b, q.c, cl, { wear: .8, over: () => { b.box(-58, 93, 58, 97, '#5a4028'); b.box(-3.4, 92.4, 3.4, 97.6, '#b9bcc0'); grime(b, [-50, 76, 50, 92], D, 10, .5); b.box(20, 82, 27, 93, '#e8b23a'); b.box(21, 86, 26, 90, '#3a3230') } }, SEAT)
    paintShoe(b, q.shoe, '#3a302a', { hs: 3, boot: true, laces: '#d9cba8', toe: tone(q.shoe, .15), dust: .9 }); paintNeckCloth(b, tone(q.d, .25), { bands: tone(q.d, -.3) }); smalls(b, { band: tone(q.a, -.2) }, ['#b98a50', '#8f979c'])
  },
  hang(b, x, swing) { x[0].rotation.set(swing * .18, 0, 0) },
  air: {
    base(q, t, k, h) { q.uR += .4 * h.R; limb(q, 'R', [-14, 24, 16, 119, 11, 70], h.R); limb(q, 'L', [-15, 48, 66, 92, -11, 54], k); q.cr += 1.6 * h.R },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [-14 + r * 2, 24, 16, 119, 11, 70], k * h.R); w.oL += 8 * k; w.gL += 20 * k; w.cr += r * 2.4 * k },
    run(w, p, k, h) { limb(w, 'R', [-10, 24, 18, 116, 11, 74], k * h.R); w.cy *= 1 - .45 * k * h.R; w.sp += 3 * k; w.gL = lerp(w.gL, 66, k) },
    habits: [
      // measures with one eye: straight enough
      { len: 4, play(q, t, e) { limb(q, 'L', [84, 14, 16, 8, 40, 60], e); q.nr += 9 * e; q.np += 2 * e; q.sp -= 3 * e; q.cy -= 8 * e; q.ny += 8 * e } },
      { len: 3, play(q, t, e) { const s = Math.sin(t * 4); limb(q, 'L', [98 + s * 3, -8, 42 + s * 14, 116, 4, 26], e); q.np -= 4 * e; q.sp -= 4 * e } },
      { len: 3.2, play(q, t, e) { q.np -= 16 * e; q.ny += Math.sin(t * 1.5) * 20 * e; q.nr += Math.sin(t * 6) * 3 * e; q.sp -= 5 * e } }], wait: [1.8, 5],
  },
}

/** Mechanic: overalls tied round the waist, one shoulder pulled down by the box, always listening for an engine. */
export const montir: Recipe = {
  label: 'Montir', note: 'Cuma ganti baut. Bautnya yang mahal.', female: false, age: .4, height: [.94, 1.0], ax: .185, head: 'cap', outfit: 'tee',
  group: 'Warga', hours: [[8, 19]], places: ['bengkel', 'jalan', 'terminal'], brave: .55, keeps: ['bengkel'], share: .04,
  mix: { women: .2, years: ['muda', 'dewasa', 'dewasa'], builds: ['sedang', 'tegap', 'kurus', 'gempal'], men: ['topiBalik', 'topiBalik', 'ikal', 'cepak', 'kupluk'], ladies: ['kuncir', 'topiBalik', 'cepol'], sets: [['#e8e0cc', '#c8502f', '#3f6a94', '#e8b23a', '#4a3a30'], ['#4a4f58', '#e2a53a', '#8a4a34', '#6fb0b0', '#2f2b2a'], ['#d8b46a', '#3f5a8a', '#4f6a50', '#d8583a', '#5a4232'], ['#9ab8bc', '#8a3a3f', '#5a5a64', '#f0c850', '#3a322e'], ['#c8705a', '#3a6a60', '#c09a4a', '#f0e6cc', '#4a3428'], ['#8f9a6a', '#d87838', '#6a4a70', '#f3dc9a', '#33302e']], prints: 3, cuts: 2, tache: .3, first: { build: 'sedang', years: 'muda', face: 'persegi', mane: 'topiBalik', female: false, skin: '#a56d45', cut: 0, print: 0 } },
  style: { stride: 1, arms: .9, sway: 1.2, stoop: 5, wide: .026, bounce: 1, toe: 12, crouch: .003 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'kotak perkakas', bones: [0], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .92, ease: .01 }); neckBand(m, B, .008); if (q.cut && !q.female) bareArms(m, B); else sleeves(m, B, { to: 1.15, ease: .014, end: 'open' }); trouserSeat(m, B, .006, .975); legs(m, B, { loose: .14 }); shoes(m, 'boot', B); toolbox(m, B, 0, BOX)
    // the upper half of the overalls: a thick roll, its sleeves knotted in front
    const w = [[.925, .022], [.95, .046], [1.0, .05], [1.03, .026]].map(([y, e]) => { const [x, f, bk, z] = girth(B, y); return [y, x + e, f + e, bk + e * 1.25, z] as [number, number, number, number, number] }); trunk(m, w, { f: TIE, up: [0, 3, 8, 11], w: trunkW, round: .7 }); const [, f, , z] = girth(B, .97), Z = z + f + .055; brick(m, v3(0, .97, Z), v3(.036, .032, .022), [J.Hips, 1], { uv: (i, x, y) => TIE.at(-3 + x * 6, 3 + y * 5) })
    for (const s of [1, -1]) m.loft([[.965, .02, 0, .02], [.86, .05, .012, .032], [.75, .064, .016, .036], [.7, .066, .012, .034]].map(([y, x, d, r]) => octo(5, s * x, y, Z + d - .004, r, .018, .018, .8)), { uv: (i, j) => TIE.at(20 + j * 5, 11 - i * 3.4), w: p => pair(J.Hips, s > 0 ? J.HpL : J.HpR, smooth(.95, .74, p.y) * .75), a: TIE.at(30, 1), b: TIE.at(30, 1), round: .6 })
  },
  folds: c => foldAll(c, { w: 103, loose: .9, cuff: 112, pile: 1.4 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const O = '#221c1a', C = q.c; paintHeadOf(b, q, { hat: q.b, hat2: q.d, weave: q.mane === 'kupluk' ? 'rajut' : q.mane === 'topiBalik' ? 'jala' : 'polos' })
    paintTop(b, q.a, cl, { over: () => { const ink = light(q.a) ? '#4a3a34' : '#efe6d0'; if (q.print === 0) { b.oval(0, 122, 8.4, 8, q.b); b.oval(0, 122, 3.6, 3.4, q.a); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; b.oval(Math.cos(a) * 8.6, 122 + Math.sin(a) * 8.2, 2, 1.9, q.b) } } if (q.print === 1) { b.text('BUNYI APA', 0, 125, 5.4, ink); b.text('ITU?', 0, 116.4, 8, q.b) } if (q.print === 2) { b.box(-58, 126, 58, 154, q.b, .9); b.box(-58, 124, 58, 126, q.d) } grime(b, [-30, 92, 30, 122], O, 9, .5); for (const x of [-16, 12]) for (let i = 0; i < 4; i++) b.mark([x + i * 2.4, 106 + i, x + i * 2.6 + 1, 98 + i], 1.7, O, .35, .2, .3) } })
    if (q.cut && !q.female) paintArm(b, q.skin, cl, { k: 0, hem: 150, skin: q.skin, strong: .9, over: () => grime(b, [-13, 86, 13, 108], O, 7, .5) }); else paintArm(b, q.a, cl, { hem: 115, skin: q.skin, strong: .9, over: () => { if (q.print === 2) b.box(-17, 126, 17, 148, q.b, .9); grime(b, [-13, 86, 13, 108], O, 7, .5) } })
    paintTrousers(b, C, cl, { wear: .6, over: () => { grime(b, [-20, 12, 20, 70], O, 11, .4); b.poly([-4, 53, 3.4, 53.6, 4.2, 44, -3.6, 43.4], tone(C, -.25), .8); b.seam([-4, 53, 3.4, 53.6, 4.2, 44, -3.6, 43.4, -4, 53], tone(C, .4), .4, .8, .9) } }); paintSeat(b, C, cl, { over: () => { grime(b, [-52, 76, 52, 92], O, 7, .35) } }, SEAT); paintShoe(b, q.shoe, '#241f1c', { hs: 2.8, boot: true, laces: '#cbbd9c', dust: .3 })
    b.on(TIE, C, () => { b.wash(9, -58, 0, 58, 11, [tone(C, .25), tone(C, -.25)], 7, .4); for (let x = -56; x < 58; x += 7) b.haze([x, 0, x + 3, 5, x + 1, 11], 1.6, tone(C, -.6), .55); b.fade(-58, 11, 58, 7, tone(C, .5), .5, 0); b.fade(-58, 0, 58, 3, tone(C, -.7), .8, 0); grime(b, [-40, 1, 40, 9], O, 5, .4) })
    const X = q.b; b.on(BOX, X, () => { b.box(0, 13, 100, 18, tone(X, -.25)); b.seam([0, 13, 100, 13], '#1c1816', .7); b.box(32, 0, 98, 1.6, tone(X, -.5)); b.box(44, 11.4, 50, 15, '#d5dadd'); b.box(80, 11.4, 86, 15, '#d5dadd'); b.text('BUKAN KOTAK MAKAN', 65, 6.6, 3.8, '#f6ecd4'); for (let i = 0; i < 9; i++) b.mark([b.r.range(4, 96), b.r.range(2, 16), b.r.range(4, 96), b.r.range(2, 16)].map((v, i, a) => (i > 1 ? a[i - 2] + (v % 5) - 2 : v)), .4, '#efe6d4', .6) }); smalls(b, { band: tone(q.a, -.2), tie: q.d })
  },
  hang(b, x, swing) { upright(b, x[0], ARM_R, swing * .5) },
  air: {
    base(q, t, k, h) { q.cr -= 4 * h.R; q.nr += 3 * h.R; q.uR -= 1 * h.R; q.uL += .5 * h.R; limb(q, 'R', [0, 13, 0, 6, 0, 78], h.R); limb(q, 'L', [-15, 48, 66, 92, -11, 54], k) },
    walk(w, p, k, h) { w.cr -= 4 * k * h.R; w.nr += 3 * k * h.R; w.gR = lerp(w.gR, 78, k * h.R); w.aR *= 1 - .6 * k * h.R; w.oR += 5 * k; w.oL += 9 * k; w.aL *= 1 + .25 * k; w.gL += 14 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.cr -= 6 * k * h.R; limb(w, 'R', [r * 6, 20, 4, 18, 0, 80], k * h.R); w.aL *= 1 + .15 * k; w.oL += 14 * k; w.sp += 3 * k },
    habits: [
      // that sound again
      { len: 3.8, play(q, t, e) { limb(q, 'L', [98, -8, 22, 136, 4, 12], e); q.nr -= 13 * e; q.ny -= 22 * e; q.np += 4 * e; q.sp += 5 * e } },
      { len: 3, play(q, t, e) { const s = Math.sin(t * 6); limb(q, 'L', [4 + s * 5, 20, 24, 42 + s * 6, 0, 24], e); q.np += 15 * e; q.ny += 12 * e } },
      { len: 3, play(q, t, e) { limb(q, 'L', [48, -2 + Math.sin(t * 5) * 2, 46, 136, -9, 26], e); q.np += 4 * e; q.nr += 6 * e; q.ny += Math.sin(t * 1.6) * 10 * e } }], wait: [1.6, 4.6],
  },
}
const TIE = new Frame(F.sq.r, -58, 58, 0, 11), BOX = new Frame(EXT.r, 0, 100, 0, 18)
export const FOLK = { ibu, sarung, nenek, kakek, bocah, sma, mahasiswa, tukang, montir }
