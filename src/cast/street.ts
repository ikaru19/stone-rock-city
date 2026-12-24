import * as THREE from 'three'
import { clamp, lerp, smooth, v3 } from '../util'
import { Frame, J } from './mould'
import { Brush, TAU, rgb, tone } from './brush'
import { F, brick, swatch } from './body'
import { flick, limb } from './air'
import { bodyOf, girth } from './mix'
import { headOf, paintHeadOf } from './manes'
import { ARM_R, bar, backpack, carton, grip, guitar, held, upright } from './gear'
import { EXT, SEAT, buttons, checks, flowers, foldAll, grime, inner, legs, neckBand, neckCloth, paintArm, paintCollar, paintInner, paintNeckCloth, paintSandal, paintSeat, paintShin, paintShoe, paintTop, paintTrousers, pocket, shell, shirtCollar, shoes, sleeves, smalls, standCollar, top, trouserSeat } from './dress'
import type { Recipe } from './types'

/* ================================================================== *
 *  JALANAN: people who live from the street                           *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }

/** Minibus driver: shirt open over a singlet, towel round the neck, belly first, a voice for the whole terminal. */
export const angkot: Recipe = {
  label: 'Sopir angkot', note: 'Masih muat dua lagi. Selalu masih muat dua lagi.', female: false, age: .55, height: [.93, .99], ax: .18, head: 'short', outfit: 'shirt',
  group: 'Jalanan', hours: [[5, 21]], places: ['terminal', 'jalan', 'pasar'], brave: .6, keeps: [], share: .05,
  mix: { women: 0, years: ['dewasa', 'dewasa', 'tua', 'muda'], builds: ['gempal', 'sedang', 'gempal', 'tegap'], men: ['sisir', 'topi', 'botak', 'cepak', 'topiBalik', 'pet'], sets: [['#2f7f86', '#f0ebdc', '#4a4f5a', '#e2a23c', '#7a3b2c'], ['#c4573a', '#ece7da', '#3c4a5e', '#efe3c4', '#33302e'], ['#6d8a45', '#f2eee2', '#5d5145', '#d8674a', '#5b4630'], ['#7a5aa0', '#eee9dc', '#42464c', '#f0c75a', '#2f5e6e'], ['#d59a3a', '#f0ebdc', '#3f4c46', '#3a6f8f', '#6b3a2c'], ['#3f6aa5', '#ede8da', '#6a5c49', '#d9583f', '#3a3a3d'], ['#a8455a', '#f1ecdf', '#4b5568', '#8fc0b2', '#4c3a2c']], prints: 3, cuts: 2, tache: .6, first: { build: 'gempal', years: 'dewasa', face: 'bulat', mane: 'sisir', skin: '#a96f47', tache: 'thin', print: 0 } },
  style: { stride: .95, arms: 1.05, sway: 1.7, stoop: -3, wide: .036, bounce: .9, toe: 18, crouch: 0 },
  shape(m, q) {
    const { B } = headOf(m, q); inner(m, B, .9); shell(m, B, { hem: .82, ease: .02, flare: .02, open: [[.82, .15], [1.0, .125], [1.16, .1], [1.32, .072], [1.46, .05]] }); shirtCollar(m, B, 1.5); sleeves(m, B, { to: 1.15, ease: .02, end: 'open', watch: 6 }); neckCloth(m, B, { l: 1.17, r: 1.09, w: .042 }); trouserSeat(m, B); legs(m, B, { loose: .08 }); shoes(m, 'jepit', B)
  },
  folds: c => foldAll(c, { w: 100, loose: 1.1, cuff: 112, pile: 1.15 }),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.d, hat2: q.a, weave: q.mane === 'topi' ? 'jala' : 'garis' }); const L = light(q.a), pale = L ? tone(q.a, -.45) : tone(q.a, .55)
    paintTop(b, q.a, cl, { under: () => (q.print === 0 ? checks(b, [-58, 76, 58, 154], pale, q.d, 11, .34) : q.print === 1 ? flowers(b, [-58, 78, 58, 154], tone(q.d, .1), pale, tone(q.a, L ? -.5 : .3), 13, 2) : [-50, -38, -26, -14, 14, 26, 38, 50].forEach(x => { b.box(x - 2, 76, x + 2, 154, pale, .5); b.box(x + 2.8, 76, x + 3.6, 154, q.d, .8) })), over: () => { for (const s of [1, -1]) { b.box(s * 5, 78, s * 8.4, 150, tone(q.a, .12), .6); b.seam([s * 8.6, 78, s * 8.6, 150], tone(q.a, -.55), .45, .8); for (let i = 0; i < 5; i++) b.oval(s * 6.7, 90 + i * 12, .7, .7, s > 0 ? tone(q.d, .4) : tone(q.a, -.7)) } pocket(b, q.a, 20, 131, 11, 12); b.box(17, 129.6, 18.2, 134, '#d7dadd'); b.box(20, 129.6, 21, 133, q.d); b.seam([-58, 79.6, 58, 79.6], tone(q.a, -.5), .45, .7) } })
    paintArm(b, q.a, cl, { hem: 115, skin: q.skin, strong: .6, under: () => (q.print === 0 ? checks(b, [-17, 110, 17, 148], pale, q.d, 9, .34) : q.print === 1 ? flowers(b, [-17, 112, 17, 148], tone(q.d, .1), pale, tone(q.a, L ? -.5 : .3), 11, 1.8) : [-10, 0, 10].forEach(x => b.box(x - 1.6, 110, x + 1.6, 148, pale, .5))) })
    paintInner(b, q.b, cl, { rib: true, skin: q.skin }); paintCollar(b, q.a); paintNeckCloth(b, tone(q.d, .35), { bands: tone(q.d, -.15) }); paintTrousers(b, q.c, cl, { wear: .5, dust: .15, crease: q.cut === 1 }); paintSeat(b, q.c, cl, { over: () => { b.box(-58, 92, 58, 96.6, '#2b211b'); b.box(-4, 91.4, 4, 97.2, '#c9a24e'); b.box(-2.6, 92.6, 2.6, 96, '#5b4522') } }, SEAT); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { thong: true, dust: .25 }); smalls(b, { strap: '#b9bcc0' })
  },
  air: {
    base(q, t, k) { q.hp -= 1; q.sp -= 6; q.np += 5; limb(q, 'L', [-12, 40, 66, 92, -8, 40], k); q.oR += 9 * k; q.eR += 8 * k },
    walk(w, p, k) { w.sp -= 4 * k; w.np += 4 * k; for (const n of ['L', 'R']) { w['o' + n] += 11 * k; w['t' + n] += 10 * k; w['g' + n] += 12 * k } w.cr += Math.sin(p * TAU) * 2.4 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp -= 5 * k; w.np += 6 * k; w.hr *= 1 + .5 * k; w.oL += 14 * k; w.oR += 14 * k; w.cr += r * 4 * k; w.eL -= 8 * k; w.eR -= 8 * k },
    habits: [
      // "Balai, Balai, Terminal!": one hand beside the mouth, the other one pulls people in
      { len: 4.2, play(q, t, e) { const s = Math.sin(t * 6); limb(q, 'R', [58, 65, -25, 131, -14, 14], e); limb(q, 'L', [38, 48, -17, 76 + s * 20, -7 + s * 14, 14], e); q.ny += Math.sin(t * 1.4) * 26 * e; q.np -= 6 * e; q.sp -= 3 * e } },
      { len: 3.4, play(q, t, e) { const s = Math.sin(t * 5); limb(q, 'R', [66 + s * 4, 26, 24, 118 + s * 8, 0, 34], e); q.np += 6 * e; q.nr -= 6 * e } },
      { len: 3, play(q, t, e) { const s = Math.max(0, Math.sin(t * 6)); limb(q, 'R', [14 - s * 3, 20, 58, 92 + s * 5, 10, 10], e); q.sp -= 4 * e; q.np += 9 * e } }], wait: [1.5, 4.5],
  },
}

/** Parking attendant. The vest is our own drawing: a snail, the only vehicle that ever stood straight. */
export const parkir: Recipe = {
  label: 'Juru parkir', note: 'Waktu datang, tidak ada. Waktu pulang, selalu ada.', female: false, age: .5, height: [.94, 1], ax: .17, head: 'cap', outfit: 'vest',
  group: 'Jalanan', hours: [[8, 23]], places: ['toko', 'pasar', 'jalan', 'kafe', 'wisata'], brave: .45, keeps: [], share: .05,
  mix: { women: .12, years: ['dewasa', 'tua', 'muda'], builds: ['kurus', 'sedang', 'ringkih', 'kurus', 'gempal'], men: ['ember', 'topi', 'ember', 'handuk', 'cepak'], ladies: ['bergo', 'ember'], sets: [['#e8642f', '#3d4b63', '#37404a', '#f4e06a', '#5b4030'], ['#d9c22e', '#4a6a5c', '#4b4038', '#d2452f', '#34302e'], ['#e0476a', '#40506e', '#5a5648', '#f1e7c8', '#3b5a68'], ['#3fae8c', '#6a4a3c', '#33394a', '#f3b43e', '#6b3a2a'], ['#f08a2c', '#5b5f66', '#43533f', '#e9edf0', '#46382e'], ['#8a5fc4', '#d9cfb6', '#3a3f47', '#f2d24e', '#2f2c2c']], prints: 2, cuts: 2, tache: .5, first: { build: 'kurus', years: 'dewasa', face: 'tirus', mane: 'ember', skin: '#96623f', female: false, tache: 'walrus' } },
  style: { stride: .98, arms: 1, sway: 1.1, stoop: 6, wide: .014, bounce: 1.05, toe: 12, crouch: .006 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'lampu tongkat', bones: [0], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q), ax = B.ax; inner(m, B, .84, .012); shell(m, B, { hem: .84, ease: .03, flare: .012, open: [[.87, .1], [1.1, .075], [1.3, .055], [1.46, .05]] }); neckBand(m, B); sleeves(m, B, { to: q.cut ? 1.15 : .872, ease: q.cut ? .016 : .012, end: q.cut ? 'open' : 'rib' }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .06, rib: true }); shoes(m, q.cut ? 'jepit' : 'sneaker', B)
    // whistle on a cord
    const [, f, , z] = girth(B, 1.2), c = v3(.012, 1.2, z + f + .04); for (const s of [1, -1]) bar(m, p => (p.y > 1.38 ? [J.Chest, 1] : [J.Chest, .6, J.Spine, .4]), v3(s * .062, 1.452, .03), c.clone().add(v3(0, .012, 0)), .0032, swatch(8)(), 3); brick(m, c, v3(.014, .012, .008), [J.Chest, .5, J.Spine, .5], { uv: swatch(9) })
    const g = grip(B, -1); bar(m, held(0), v3(g.x, g.y, g.z - .06), v3(g.x, g.y, g.z + .08), .015, swatch(7)(), 6); bar(m, held(0), v3(g.x, g.y, g.z + .08), v3(g.x, g.y, g.z + .4), .021, swatch(10)(), 6, .018); void ax
  },
  folds: c => foldAll(c, { w: 102, loose: .9, cuff: 90 }), 
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'bergo' ? q.b : q.mane === 'handuk' ? q.a : tone(q.c, .2), hat2: q.d, weave: 'polos' }); const D = q.d, E = tone(q.a, -.35)
    // vest: two bright bands and the snail on the back
    paintInner(b, q.b, cl); paintTop(b, q.a, cl, { k: .8, light: .24, over: () => { for (const [y, h] of [[97, 5], [118, 5]]) { b.box(-58, y, 58, y + h, D, .96); b.box(-58, y + h * .4, 58, y + h * .62, '#dfe6e6', .9); b.seam([-58, y, 58, y], E, .4, .8); b.seam([-58, y + h, 58, y + h], E, .4, .8) } for (const s of [1, -1]) { b.box(s * 14, 123, s * 19, 152, D, .96); b.box(s * 5, 86, s * 7.4, 150, E, .9); b.seam([s * 7.6, 86, s * 7.6, 150], tone(q.a, .4), .4, .7) } pocket(b, q.a, 24, 114, 13, 13, true); pocket(b, q.a, -24, 114, 13, 13, true); b.box(-28, 104, -20, 113, '#efe6cc', .95); for (let i = 0; i < 4; i++) b.box(-27, 105 + i * 1.9, -21 - (i % 2) * 2, 105.7 + i * 1.9, '#7a7468', .8)
      for (const s of [1, -1]) snail(b, s * 58, 134, 1.15, '#f6efdc', E) } })
    paintArm(b, q.b, cl, q.cut ? { hem: 115, skin: q.skin } : { cuff: tone(q.b, -.2), cuffAt: 89.6, under: () => q.print && [94, 101, 108, 115, 122, 129, 136].forEach(y => b.box(-17, y, 17, y + 2.6, tone(q.b, .5), .6)) }); if (q.cut) paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { thong: true, dust: .3 }); else paintShoe(b, tone(q.shoe, .1), '#e6dfcd', { hs: 2.8, laces: '#e9e2d0', dust: .35 })
    paintTrousers(b, q.c, cl, { stripe: tone(D, -.05), wear: .4, dust: .2 }); paintSeat(b, q.c, cl, {}, SEAT); smalls(b, { band: tone(q.b, -.1) }, [tone(D, -.1), '#c9ced2', '#ff7a4a'])
  },
  hang(b, x) { upright(b, x[0], ARM_R, -.5, 0, .1); x[0].quaternion.slerp(ID, .55) },
  air: {
    base(q, t, k) { q.sp += 2; q.np -= 5; q.ny += Math.sin(t * .7) * 10 * k; limb(q, 'R', [4, 12, 18, 62 + Math.sin(t * 2.4) * 4, 0, 70], k); limb(q, 'L', [-14, 40, 60, 88, -8, 46], k) },
    walk(w, p, k, h) { w.np -= 2 * k; w.gR = lerp(w.gR, 72, k * h.R); w.eR += 22 * k * h.R; w.oR += 5 * k },
    run(w, p, k, h) { w.sp += 3 * k; w.gR = lerp(w.gR, 74, k * h.R); limb(w, 'L', [96 + Math.sin(p * TAU) * 8, 40, -40, 40, 0, 12], k * .8); w.np -= 5 * k },
    habits: [
      // "Terus... terus... kiri dikit... hop!"
      { len: 5.4, play(q, t, e) { const s = Math.sin(t * 5.2), hop = smooth(4, 4.25, t); limb(q, 'R', [lerp(44 + s * 7, 78, hop), lerp(38, 22, hop), -16, lerp(78 + s * 20, 34, hop), -4, 72], e); limb(q, 'L', [lerp(44 + s * 7, 78, hop), lerp(38, 22, hop), -16, lerp(78 + s * 20, 34, hop), lerp(s * 16, -34, hop), 6], e); q.sp += 5 * e * (1 - hop); q.np -= 4 * e; q.nr += Math.sin(t * 1.7) * 7 * e } },
      // one hand far to the side: "kosong, sini, sini"
      { len: 3.6, play(q, t, e) { const s = Math.sin(t * 6); limb(q, 'R', [30, 84, 0, 26 + s * 16, 0, 72], e); q.ny -= 38 * e; q.cy -= 10 * e; q.nr += 4 * e } },
      { len: 2.6, play(q, t, e) { limb(q, 'L', [42, 23, 19, 133, -9, 58], e); q.np += 2 * e; q.cp -= 3 * Math.sin(clamp(t / 2.6) * Math.PI) } }], wait: [1.2, 3.6],
  },
}
const ID = new THREE.Quaternion()
/** A snail with a very straight face. x, y = middle; k = size. */
export function snail(b: Brush, x: number, y: number, k: number, c: string, line: string) {
  const p = (q: number[]) => q.map((v, i) => (i % 2 ? y : x) + v * k); b.mark(p([-9, -5.4, -2, -6.2, 5, -5.8, 8.6, -3.4, 9.6, 1.6]), 3 * k, c, 1, .1, .1); b.oval(x - .8 * k, y + .4 * k, 6.2 * k, 6 * k, c); b.seam(p([4.4, .6, 2.6, 5, -2.6, 5, -4.8, .8, -3.2, -3, .6, -3, 2, .2, .4, 2.4, -1.8, 1.6, -1.6, -.4]), line, .95 * k, .95); for (const d of [0, 2.2]) { b.seam(p([9.2 + d * .3, 2, 9.8 + d, 5.4]), c, .8 * k); b.oval(x + (9.8 + d) * k, y + 5.8 * k, .9 * k, .9 * k, c) }
}

/** Street singer: all bones and hair, a guitar with four good strings. */
export const pengamen: Recipe = {
  label: 'Pengamen', note: 'Satu lagu, tiga kunci, tidak menerima permintaan.', female: false, age: .25, height: [.96, 1.03], ax: .168, head: 'long', outfit: 'tee',
  group: 'Jalanan', hours: [[9, 23]], places: ['kafe', 'alun-alun', 'terminal', 'jalan', 'wisata'], brave: .4, keeps: [], share: .045,
  mix: { women: .3, years: ['muda'], builds: ['kurus', 'kurus', 'sedang'], men: ['gondrong', 'kuncir', 'ikal', 'topiBalik', 'gondrong', 'kupluk'], ladies: ['panjang', 'kupluk', 'kuncir', 'bob'], sets: [['#2b2f3a', '#7a8fa8', '#5c6470', '#d9573c', '#c9c2b0'], ['#8a3f34', '#4f6178', '#3b3f46', '#e3b24a', '#2c2a2a'], ['#e2d5b0', '#54684e', '#4a5a74', '#b8483a', '#6a3d2a'], ['#3d6e63', '#8a6a48', '#2e3238', '#eac15c', '#d9d2c0'], ['#6b5684', '#3f4655', '#6b6450', '#f0dcae', '#30333c'], ['#c88a3c', '#5a7390', '#3c4654', '#3a2f2c', '#8a4a34']], prints: 3, cuts: 2, first: { build: 'kurus', face: 'tirus', mane: 'gondrong', female: false, skin: '#a9744c', goatee: .5 } },
  style: { stride: 1.02, arms: .9, sway: 1.35, stoop: 7, wide: -.004, bounce: 1.25, toe: 8, crouch: .004 }, extra: [[J.Chest, 0, 1.25, 0]], gear: [{ name: 'gitar', bones: [0], hand: 'both' }],
  shape(m, q) {
    const { B } = headOf(m, q); if (q.cut) { inner(m, B, .84, .008); shell(m, B, { hem: .92, ease: .022, open: [[.92, .13], [1.1, .11], [1.3, .08], [1.46, .056]] }); shirtCollar(m, B, 1.5) } else { top(m, B, { hem: .84, ease: .02, flare: .01 }); neckBand(m, B) }
    sleeves(m, B, { to: q.cut ? .872 : 1.13, ease: .02, end: q.cut ? 'rib' : 'open', watch: 9 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: -.08 }); shoes(m, 'sneaker', B); guitar(m, B, 0, EXT)
  },
  folds: c => foldAll(c, { w: 98, loose: 1.1, pile: 1.2 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.d, hat2: q.b, weave: q.mane === 'kupluk' ? 'rajut' : 'polos' }); const ink = light(q.a) ? '#2b2524' : '#efe3c4'
    const print = (x = 0) => { if (q.print === 0) { b.oval(x, 122, 9.4, 8.6, q.d); for (let i = 0; i < 9; i++) b.mark([x + Math.cos(i * .7) * 10, 122 + Math.sin(i * .7) * 9, x + Math.cos(i * .7) * 13.5, 122 + Math.sin(i * .7) * 12.2], 1.3, q.d, 1); b.oval(x - 3, 124, 1.5, 1.7, ink); b.oval(x + 3, 124, 1.5, 1.7, ink); b.seam([x - 4.4, 119.4, x, 117, x + 4.4, 119.4], ink, .9) } else if (q.print === 1) { b.text('TIGA', x, 126, 7, ink); b.text('KUNCI', x, 118.6, 6.4, q.d) } else for (const y of [98, 105, 112, 119, 126, 133]) b.box(-58, y, 58, y + 3.2, tone(q.a, light(q.a) ? -.5 : .55), .8) }
    if (q.cut) { paintInner(b, q.a, cl, { skin: q.skin, over: () => { b.oval(0, 119, 5, 5, q.d); b.oval(-1.7, 120, .8, .9, ink); b.oval(1.7, 120, .8, .9, ink) } }); paintTop(b, q.b, cl, { light: .3, over: () => { for (const s of [1, -1]) { b.seam([s * 5.6, 84, s * 5.6, 150], '#d8a45c', .5, .8, 1.2); pocket(b, q.b, s * 20, 130, 13, 12, true); b.seam([s * 32, 137, s * 45, 134, s * 57, 135], tone(q.b, -.5), .6, .8); b.stitch([s * 27, 92, s * 24, 116], .5, '#d8a45c') } b.box(-58, 92, 58, 98, tone(q.b, .14), .7); b.seam([-58, 98.4, 58, 98.4], '#d8a45c', .4, .7, 1.2); for (const s of [1, -1]) { b.box(s * 45, 108, s * 58, 126, tone(q.d, -.1), .9); b.oval(s * 57, 117, 5, 6, ink, .9) } } }); paintArm(b, q.b, cl, { cuff: tone(q.b, .14), cuffAt: 90 }); paintCollar(b, q.b) }
    else { paintTop(b, q.a, cl, { over: () => print() }); paintArm(b, q.a, cl, { hem: 113, skin: q.skin, strong: .7, under: () => q.print === 2 && [112, 119, 126, 133, 140].forEach(y => b.box(-17, y, 17, y + 3.2, tone(q.a, light(q.a) ? -.5 : .55), .8)) }) }
    paintTrousers(b, q.c, cl, { denim: true, wear: .8, over: () => { for (const [y, w] of [[52, 7], [47, 5.4]]) { b.poly([-w, y + 1.2, 0, y + 2.6, w, y + .8, w * .7, y - 1.6, 0, y - 2.4, -w * .8, y - 1.4], tone(q.skin, -.12)); for (let i = 0; i < 6; i++) b.seam([-w + i, y + 1.6 - i * .6, w - i * .6, y + 1 - i * .6], '#e8e6de', .35, .85) } } }); paintSeat(b, q.c, cl, { denim: true, wear: .7, over: () => b.box(-58, 93, 58, 97, '#2a2320') }, SEAT); paintShoe(b, q.shoe, '#ebe5d6', { hs: 3, laces: light(q.shoe) ? '#6d6a64' : '#efe9da', toe: '#ebe5d6', dust: .3 })
    paintGuitar(b, q.v % 3 ? (q.v % 2 ? '#b5692f' : '#8a3b26') : '#d29a4c', q.d); smalls(b, { band: q.cut ? tone(q.a, -.1) : tone(q.a, -.2), claw: '#6b4426', strap: q.d, tie: q.d }, [q.d, tone(q.d, -.2)])
  },
  hang(b, x, swing) { x[0].rotation.set(0, 0, swing * .16) },
  air: {
    base(q, t, k, h) { const s = Math.max(k, .5), up = Math.sin(t * 9.2); q.sp += 2; q.np += 6 * h.L; q.nr += Math.sin(t * 2.3) * 5; q.hr *= 1.4; limb(q, 'L', [-13, 31, -23, 109 + Math.sin(t * 1.1) * 3, 21, 52], h.L * s); limb(q, 'R', [14, 29 + up * 2.4, 42, 89 + up * 6, 16 + up * 8, 40], h.R * s) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU * 2); limb(w, 'L', [-13, 31, -23, 109, 21, 52], k * h.L); limb(w, 'R', [14, 29 + r * 2, 42, 89 + r * 5, 16 + r * 6, 40], k * h.R); w.np += 3 * k * h.L; w.py += Math.abs(Math.sin(p * TAU)) * .006 * k },
    // the guitar comes first, then he
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [-13 + r * 3, 34, -23, 106, 21, 72], k * h.L); limb(w, 'R', [22, 26, 50, 84, 16, 58], k * h.R); w.cy *= 1 - .4 * k * h.L; w.sp += 3 * k; w.np -= 4 * k },
    habits: [
      { len: 4.6, play(q, t, e) { q.np -= 19 * e; q.cp -= 6 * e; q.nr += Math.sin(t * 3) * 8 * e; q.sp -= 3 * e; q.py -= Math.abs(Math.sin(t * 4.6)) * .008 * e } },
      { len: 3.8, play(q, t, e) { q.ny += Math.sin(t * 1.7) * 34 * e; q.cy += Math.sin(t * 1.7) * 14 * e; q.cr += Math.sin(t * 4.6) * 3.4 * e; q.hr += Math.sin(t * 4.6) * 3 * e } },
      // tunes the string that is never in tune
      { len: 3.4, play(q, t, e, h) { q.ny += 30 * e; q.nr += 13 * e; q.np += 5 * e; limb(q, 'L', [-6, 44, -20, 86 + Math.sin(t * 5) * 3, 24 + Math.sin(t * 5) * 9, 58], e * h.L) } }], wait: [1.5, 4],
  },
}
function paintGuitar(b: Brush, wood: string, accent: string) {
  const T = (t: number) => tone(wood, t), W = 140, H = 58, X = (u: number) => 30 + u * W, Y = (v: number) => 9 + v * H
  b.on(EXT, wood, () => { b.dabs(50, 0, 0, 60, 18, [T(.3), T(-.25)], 9, .5, .3, .05); b.box(62, 0, 100, 18, T(-.35)); b.box(62, 3.4, 100, 5.2, T(.35)); b.seam([X(-.18), Y(0), X(-.11), Y(.14), X(.03), Y(.088), X(.1), Y(.102), X(.18), Y(.03), X(.18), Y(-.03), X(.1), Y(-.102), X(.03), Y(-.088), X(-.11), Y(-.14), X(-.18), Y(0)], T(-.65), 1, .7); b.oval(X(.06), Y(0), 5.6, 2.4, accent); b.oval(X(.06), Y(0), 4.7, 2, '#1c100b'); b.poly([X(.03), Y(-.06), X(.12), Y(-.075), X(.11), Y(-.03), X(.05), Y(-.03)], '#33211a'); b.box(X(-.115), Y(-.038), X(-.095), Y(.038), '#2b1a12'); for (const v of [-.024, -.01, .008, .022]) b.seam([X(-.105), Y(v), X(.2), Y(v * .55)], '#f0eadb', .22, .9); b.oval(X(-.12), Y(.09), 4, 1.7, accent, .95); b.text('?', X(-.12), Y(.09), 2.6, '#fff5dc') })
}

/** Pedicab driver: knees outward from forty years of pedals, a towel under the cap. */
export const becak: Recipe = {
  label: 'Tukang becak', note: 'Tahu jalan pintas yang lebih jauh.', female: false, age: .8, height: [.92, .98], ax: .165, head: 'cap', outfit: 'shirt',
  group: 'Jalanan', hours: [[5, 20]], places: ['pasar', 'alun-alun', 'terminal', 'jalan'], brave: .35, keeps: [], share: .04,
  mix: { women: 0, years: ['tua', 'dewasa', 'tua'], builds: ['ringkih', 'kurus', 'sedang', 'ringkih'], men: ['handuk', 'caping', 'handuk', 'topi'], sets: [['#c9b98f', '#b8452f', '#4d5a4a', '#3b6f8a', '#33393f'], ['#8aa4b0', '#2f5a7a', '#5c4a3a', '#d98a35', '#6b3a2c'], ['#d9a08a', '#7a3a52', '#3f4858', '#5a8a62', '#3a3431'], ['#9ab07c', '#a8782c', '#4a4038', '#c24a35', '#2f4a5a'], ['#e0d2ae', '#4a7a6c', '#6a5a4a', '#8a4a7a', '#3b322c'], ['#b8a6c4', '#54406e', '#43483c', '#e0b040', '#5a3a2a']], prints: 3, cuts: 2, tache: .5, first: { build: 'ringkih', years: 'tua', face: 'kendur', mane: 'handuk', skin: '#8a5a3a', tache: 'thin', print: 1 } },
  style: { stride: .9, arms: .9, sway: 1.3, stoop: 9, wide: .06, bounce: .85, toe: 22, crouch: .014 },
  shape(m, q) {
    const { B } = headOf(m, q); if (q.cut) { inner(m, B, .9); shell(m, B, { hem: .8, ease: .03, flare: .016, open: [[.8, .1], [1.1, .066], [1.3, .05], [1.46, .046]] }) } else top(m, B, { hem: .8, ease: .03, flare: .014 }); shirtCollar(m, B, 1.3); sleeves(m, B, { to: q.cut ? 1.13 : 1.04, ease: .026, end: q.cut ? 'open' : 'roll' }); trouserSeat(m, B, 0, 0); legs(m, B, { to: .47, loose: .3 }); shoes(m, 'jepit', B)
  },
  folds: c => foldAll(c, { w: 98, loose: 1.35, cuff: 102, leg: 'short' }), drape: q => String(q.cut),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'caping' ? '#c9a864' : q.b, hat2: q.d, weave: q.mane === 'caping' ? 'anyam' : 'polos', towel: tone(q.d, .25) }); const S = (t: number) => tone(q.skin, t), dk = tone(q.a, -.4), pr = (x0: number, y0: number, x1: number, y1: number) => { if (q.print === 0) checks(b, [x0, y0, x1, y1], dk, q.b, 8, .34); if (q.print === 1) for (let x = x0; x < x1; x += 5) { b.box(x, y0, x + 1.5, y1, dk, .7); b.box(x + 2.8, y0, x + 3.4, y1, q.d, .7) } }
    paintTop(b, q.a, cl, { k: 1.1, under: () => pr(-58, 76, 58, 154), over: () => { if (q.cut) for (const s of [1, -1]) { b.seam([s * 7.4, 78, s * 7.4, 150], tone(q.a, -.5), .5, .8); for (let i = 0; i < 5; i++) b.oval(s * 6, 88 + i * 12, .7, .7, '#e9e2cf') } else buttons(b, q.a, 88, 138, 5, '#efe6d2'); pocket(b, q.a, 19, 130, 12, 12); b.poly([-34, 92, -26, 93, -25, 85, -33, 84], tone(q.b, .1), .85); b.seam([-34, 92, -26, 93, -25, 85, -33, 84, -34, 92], '#f0e8d4', .5, .8, .8); grime(b, [-40, 78, 40, 112], '#8a7350', 9, .3); b.soft(0, 142, 12, 9, tone(q.a, -.6), .35) } })
    paintArm(b, q.a, cl, { hem: q.cut ? 113 : 104, skin: q.skin, strong: 1, under: () => pr(-17, 100, 17, 148) }); if (q.cut) paintInner(b, '#ece6d6', cl, { rib: true, skin: q.skin }); paintCollar(b, q.a)
    paintTrousers(b, q.c, cl, { wear: .7, over: () => { b.box(-15, 47, -12, 94, tone(q.c, .3), .5); paintShin(b, q.skin, 47, S, { hair: 1 }); b.box(-27, 47, 27, 49.4, tone(q.c, -.3), .7) } }); paintSeat(b, q.c, cl, { wear: .8, over: () => { b.box(-58, 93, 58, 97, tone(q.c, -.3)); b.mark([-2, 93, -4, 88, -3, 83], .9, '#ece6d6', 1); b.mark([2, 93, 3, 87, 5, 84], .9, '#ece6d6', 1) } }, SEAT); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.25), 2, { thong: true, dust: .5 }); smalls(b, {}, [])
  },
  air: {
    base(q, t, k) { q.sp += 2; q.np -= 3; q.py -= .008; limb(q, 'L', [-20, 18, 97, 70, -2, 40], k); limb(q, 'R', [-21, 22, 99, 80, -2, 40], k) },
    walk(w, p, k) { const r = Math.sin(p * TAU); w.hr *= 1 + .45 * k; w.cr += r * 2.5 * k; for (const n of ['L', 'R']) { w['o' + n] += 10 * k; w['g' + n] += 24 * k; w['e' + n] += 8 * k } },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp += 5 * k; w.hr *= 1 + .5 * k; w.np -= 5 * k; limb(w, 'L', [30 - r * 6, 24, 20, 62, 0, 70], k * .8); limb(w, 'R', [30 + r * 6, 24, 20, 62, 0, 70], k * .8) },
    habits: [
      // wipes his neck with the end of the towel
      { len: 3.4, play(q, t, e) { const s = Math.sin(t * 6); limb(q, 'R', [52 + s * 3, 24, 34, 142 + s * 3, 0, 36], e); q.nr -= 13 * e; q.ny += 16 * e } },
      // rubs the knees that know every hill
      { len: 4, play(q, t, e) { const s = Math.sin(t * 5); q.hp += 12 * e; q.sp += 22 * e; q.np -= 20 * e; limb(q, 'L', [34 + s * 4, 8, 14, 18, 0, 20], e); limb(q, 'R', [34 - s * 4, 8, 14, 18, 0, 20], e); q.pz -= .03 * e } },
      { len: 3, play(q, t, e) { limb(q, 'R', [96 + Math.sin(t * 6) * 6, 34, -36, 44 + Math.sin(t * 6) * 14, 0, 10], e); q.np -= 6 * e; q.ny -= 14 * e } }], wait: [2, 5],
  },
}

/** Parcel courier: a box as big as his day, always one step behind the estimate. */
export const kurir: Recipe = {
  label: 'Kurir paket', note: 'Paket sudah sampai. Orangnya masih di jalan.', female: false, age: .28, height: [.95, 1.01], ax: .18, head: 'cap', outfit: 'polo',
  group: 'Jalanan', hours: [[8, 20]], places: ['jalan', 'kampung', 'toko', 'kampus', 'kantor'], brave: .4, keeps: [], share: .055,
  mix: { women: .3, years: ['muda', 'muda', 'dewasa'], builds: ['sedang', 'kurus', 'tegap'], men: ['topi', 'topi', 'topiBalik', 'cepak'], ladies: ['topi', 'bergo', 'kuncir'], /* one company, one livery: yellow with green, or the older green with yellow; trousers and shoes are their own */ sets: [['#e2a52e', '#2f5f5b', '#2f3a40', '#d8472f', '#e4dcc8'], ['#33756b', '#e8b440', '#5a5040', '#d8472f', '#30302f'], ['#e2a52e', '#2f5f5b', '#4c6078', '#d8472f', '#30302f'], ['#33756b', '#e8b440', '#33363c', '#d8472f', '#e8e2d2'], ['#e2a52e', '#2f5f5b', '#6a5a44', '#d8472f', '#c9c2b2'], ['#33756b', '#e8b440', '#3e4e66', '#d8472f', '#8a3a30']], prints: 1, cuts: 2, first: { build: 'sedang', face: 'lonjong', mane: 'topi', female: false, years: 'muda', skin: '#b67b52' } },
  style: { stride: 1.12, arms: .85, sway: .95, stoop: 9, wide: 0, bounce: 1.1, toe: 7, crouch: .004 }, extra: [[J.Chest, 0, 1.25, -.1], [J.Chest, .16, 1.0, .28]], gear: [{ name: 'tas kotak', bones: [0], hand: '' }, { name: 'paket', bones: [1], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .87, ease: .02, up: 1 }); if (q.cut) standCollar(m, B, .045); else shirtCollar(m, B, 1); sleeves(m, B, { to: q.cut ? .872 : 1.14, ease: q.cut ? .02 : .016, end: q.cut ? 'rib' : 'open', watch: 7 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: -.02 }); shoes(m, 'sneaker', B)
    backpack(m, B, 0, BACK, { big: true, w: .225, h: .47, d: .3, y: 1.0, strap: 6 }); carton(m, 1, v3(.215, 1.04, .255), v3(.1, .068, .13), PARCEL)
  },
  folds: c => foldAll(c, { w: 102, loose: .95 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    paintHeadOf(b, q, { hat: q.mane === 'bergo' ? q.b : q.a, hat2: q.b, weave: 'polos', mark: q.mane === 'topi' ? (b, x, y) => turtle(b, x, y - .2, .07, .1, q.b, q.b) : undefined }); const B2 = q.b
    paintTop(b, q.a, cl, { over: () => { b.box(-58, 136, 58, 154, B2, .95); b.box(-58, 134, 58, 136, q.d); b.box(-58, 86, 58, 89.5, B2); if (q.cut) { b.box(-1.2, 88, 1.2, 152, tone(B2, -.2)); b.seam([0, 88, 0, 152], '#d6d9dc', .5, .9, .8) } else buttons(b, B2, 138, 147, 2, q.d); turtle(b, 20, 126, .62, .62, B2, q.d); b.text('KURA KILAT', -58, 120, 6, B2); b.text('KURA KILAT', 58, 120, 6, B2) } })
    paintArm(b, q.a, cl, q.cut ? { cuff: B2, cuffAt: 90, over: () => { b.box(-17, 126, 17, 128, q.d); b.box(-17, 128, 17, 148, B2, .94) } } : { hem: 114, skin: q.skin, over: () => { b.box(-17, 114, 17, 117, B2); b.box(-17, 128, 17, 148, B2, .94); b.box(-17, 126, 17, 128, q.d) } }); paintCollar(b, B2, { edge: q.d })
    paintTrousers(b, q.c, cl, { wear: .35, dust: .12 }); paintSeat(b, q.c, cl, { over: () => b.box(-58, 93, 58, 97, '#231e1c') }, SEAT); paintShoe(b, q.shoe, '#efe9dc', { hs: 3, laces: q.d, band: q.a })
    b.on(BACK, B2, () => { b.wash(8, 0, 0, 100, 60, [tone(B2, .2), tone(B2, -.25)], 22, .4); b.box(0, 50, 100, 60, tone(B2, -.2)); b.seam([0, 50, 100, 50], q.d, 1.6, .95); b.box(0, 0, 100, 5, tone(B2, -.35)); b.box(0, 5.4, 100, 8, '#dfe4e2', .9); turtle(b, 50, 41, 1.2, 1.1, q.a, q.d); b.c.save(); b.c.scale(3, 1); b.text('KURA', 50 / 3, 23, 3.4, tone(q.a, .35)); b.text('KILAT', 50 / 3, 13.4, 3.4, tone(q.a, .35)); b.c.restore(); for (const x of [25, 75]) b.fade(x - 8, 0, x, 60, tone(B2, -.6), 0, .45, true) })
    b.on(PARCEL, '#c39358', () => { b.dabs(24, 0, 0, 100, 18, ['#d6ab72', '#a87a42'], 12, .5, .3, .05); b.box(0, 7, 100, 11, '#e3cfa2', .9); b.box(0, 7, 100, 7.5, '#8a6434', .5); b.box(6, 1.6, 22, 7, '#f4efe2'); for (let i = 0; i < 9; i++) b.box(7.4 + i * 1.5, 2.6, 8 + i * 1.5 + (i % 3) * .3, 6.2, '#2a2624'); b.box(56, 1.4, 74, 6.6, '#f4efe2'); b.text('AWAS PECAH', 84, 14, 3.4, '#a8372a'); b.text('SUDAH PECAH', 34, 14, 3.4, '#a8372a') }); smalls(b, { strap: tone(B2, -.3) })
  },
  hang(b, x, swing) { x[0].rotation.set(-.1 - Math.abs(swing) * .35, 0, swing * .22) },
  air: {
    base(q, t, k, h) { q.sp += 4; q.np -= 4; limb(q, 'L', [-1, 7, 12, 70, 1, 22], h.L); q.uL += .5 * h.L; q.oR += 5 * k; q.eR += 12 * k },
    walk(w, p, k, h) { w.sp += 4 * k; w.np -= 4 * k; limb(w, 'L', [-1, 7, 12, 70, 1, 22], k * h.L); w.cy *= 1 - .3 * k; w.eR += 14 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.sp += 7 * k; w.np -= 8 * k; limb(w, 'L', [-1, 7, 14, 74, 1, 26], k * h.L); w.aR *= 1 + .1 * k; w.py += Math.abs(r) * .01 * k },
    habits: [
      // looks for a house number that does not exist
      { len: 3.8, play(q, t, e) { limb(q, 'R', [83, 40, -10, 118, 0, 8], e); q.ny += Math.sin(t * 1.8) * 42 * e; q.cy += Math.sin(t * 1.8) * 12 * e; q.np -= 6 * e; q.py += .006 * e } },
      { len: 3, play(q, t, e, h) { q.np += 17 * e; q.ny += 14 * e; limb(q, 'R', [20 + Math.sin(t * 5) * 3, 10, 40, 84, 0, 10], e * Math.max(.4, h.L)) } },
      { len: 2.8, play(q, t, e) { const s = flick(t, .5, 2.2); limb(q, 'R', [22, 18, 46, 104, 30 * s, 40], e); q.np += 14 * e; q.nr += 5 * e } },
      { len: 2.4, play(q, t, e) { const s = Math.max(0, Math.sin(t * 9)); q.kL = (q.kL ?? 0) + 0; q.py += s * .012 * e; q.cr += 3 * Math.sin(t * 4.5) * e } }], wait: [1, 3],
  },
}
const BACK = new Frame([2, 410 + 47, 278, 510], 0, 100, 0, 60), PARCEL = new Frame(F.sq.r, 0, 100, 0, 18)
/** A turtle in a hurry. kx, ky = size, so it stays round on every piece of the sheet. */
export function turtle(b: Brush, x: number, y: number, kx: number, ky: number, c: string, line: string) {
  const p = (q: number[]) => q.map((v, i) => (i % 2 ? y + v * ky : x + v * kx)), k = (kx + ky) / 2; for (const [u, v, a] of [[-5, -5, -7.4], [4, -5, 7]]) b.mark(p([u, v, a, -8.4]), 2.6 * k, c, 1, .1, .1); b.mark(p([6, -1, 10, 1.6, 12.6, 2]), 3.8 * k, c, 1, .1, .05); b.poly(p([-9, -4, -8, 1.6, -4.4, 5.8, .6, 6.8, 5, 5, 8, .4, 8.6, -4]), c); b.seam(p([-8.6, -3.2, 0, -2.6, 8.2, -3.2]), line, 1.1 * k); b.seam(p([-4.6, 5, -3, 1, -4.4, -2.4]), line, .9 * k); b.seam(p([1, 6, 2.4, 1.4, 1.4, -2.4]), line, .9 * k); b.oval(x + 11.8 * kx, y + 2.8 * ky, .8 * kx, .8 * ky, line); for (const v of [4, .4]) b.seam(p([-11, v, -16, v - .4]), line, .8 * k)
}
export const STREET = { angkot, parkir, pengamen, becak, kurir }
