import { clamp, lerp, v3 } from '../util'
import { Frame, J } from './mould'
import { Brush, TAU, rgb, tone } from './brush'
import { F, SKIRT, hangSkirt } from './body'
import { Limb, flick, limb } from './air'
import { bodyOf } from './mix'
import { headOf, paintHeadOf } from './manes'
import { ARM_L, ARM_R, backpack, grip, upright } from './gear'
import { AX, EXT, LONG, SEAT, buttons, calves, foldAll, hangLong, legs, neckBand, paintArm, paintCollar, paintSandal, paintSeat, paintShin, paintShoe, paintTop, paintTrousers, shirtCollar, shoes, skirt, sleeves, smalls, standCollar, top, trouserSeat } from './dress'
import { backText, balloon, handbag, hikePole, lanyard, matRoll, pennant, plush, stringBag, tiedJacket } from './kit'
import { paintCalves, paintSkirt } from './market'
import type { Recipe } from './types'

/* ================================================================== *
 *  PENDATANG: people who are here for a weekend                       *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }
/** A big apple with a leaf, bitten once. */
function bigApple(b: Brush, x: number, y: number, k: number, c: string, leaf: string, bite: string) { b.oval(x - 1.6 * k, y, 3 * k, 3.7 * k, c); b.oval(x + 1.6 * k, y, 3 * k, 3.7 * k, c); b.oval(x + 4.6 * k, y + .8 * k, 1.5 * k, 1.5 * k, bite); b.oval(x - 2.4 * k, y + 1.4 * k, .8 * k, 1.2 * k, tone(c, .5), .8); b.mark([x, y + 3 * k, x + .5 * k, y + 5.4 * k], .8 * k, '#5a3a26', 1, 0, .1); b.mark([x + .5 * k, y + 4.4 * k, x + 2.4 * k, y + 5.8 * k, x + 4 * k, y + 5 * k], 1.7 * k, leaf, 1, .3, .3) }

const BALL = new Frame(F.sq.r, 0, 100, 0, 100), TIED = new Frame(EXT.r, -58, 58, 60, 100)
/** Father or mother on holiday: the whole family in one print, a jacket nobody wears, and a balloon that belongs to somebody else. */
export const keluarga: Recipe = {
  label: 'Keluarga turis', note: 'Bajunya kembar supaya tidak ada yang hilang. Yang hilang bapaknya.', female: false, age: .45, height: [.94, 1], ax: .183, head: 'cap', outfit: 'shirt',
  group: 'Pendatang', hours: [[8, 21]], places: ['alun-alun', 'wisata', 'taman', 'kafe', 'jalan'], brave: .2, keeps: [], share: .055,
  mix: { women: .5, pairs: true, team: 2, years: ['dewasa', 'dewasa', 'muda', 'muda', 'dewasa', 'dewasa'], builds: ['gempal', 'sedang', 'sedang', 'gempal', 'tegap', 'sedang'], men: ['ember', 'topi', 'ember', 'sisir', 'cepak'], ladies: ['lebar', 'bergo', 'ember', 'hijab', 'cepol', 'topi'], sets: [['#e9573f', '#3f7f94', '#c8b083', '#ffd65c', '#4a5a66'], ['#2f9c8e', '#e08a3c', '#7f8a98', '#fff0c4', '#8a4a34'], ['#f0b63c', '#7a5a9c', '#5a6a7c', '#e2503c', '#e8e0ce'], ['#5b7fd0', '#d8564a', '#d2bd94', '#ffe28a', '#5a4636'], ['#d8619a', '#4a8a6a', '#8a7a68', '#fff3d0', '#3f4a5c'], ['#7fb24a', '#c2563a', '#6a6f7c', '#fff0a8', '#ded6c4']], prints: 3, cuts: 2, glasses: .3, tache: .3, first: { build: 'gempal', years: 'dewasa', face: 'bulat', mane: 'ember', skin: '#c08a60', print: 0, cut: 0, tache: '' } },
  style: { stride: .9, arms: 1, sway: 1.35, stoop: 0, wide: .02, bounce: 1, toe: 13, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), 1); return [...SKIRT, [J.HaL, g.x, g.y, g.z]] }, gear: [{ name: 'balon', bones: [6], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .014 }), veil = q.mane === 'hijab' || q.mane === 'bergo'; top(m, B, { hem: .85, ease: .03, flare: .014 }); if (!veil) shirtCollar(m, B, 1.45); sleeves(m, B, { to: veil ? .872 : 1.12, ease: .03, end: veil ? 'rib' : 'open' }); trouserSeat(m, B, 0, 0)
    if (q.female) { legs(m, B, { loose: .34, to: .09 }); shoes(m, 'sneaker', B) } else { legs(m, B, { to: .5, loose: .3 }); shoes(m, 'sandal', B) } tiedJacket(m, B, .62, TIED, 9); balloon(m, B, 6, 1, BALL, 10, 11)
  },
  folds: (c, q) => foldAll(c, { w: 98, loose: 1.05, leg: q.female ? 'long' : 'short', pile: 1.4, cuff: 104 }), drape: q => (q.female ? 'ibu' : 'bapak'),
  paint(b, q, cl) {
    const A = q.a, dk = tone(A, -.4), veil = q.mane === 'hijab' || q.mane === 'bergo'; paintHeadOf(b, q, { hat: veil ? tone(q.d, -.04) : q.mane === 'lebar' ? '#e2c88a' : tone(q.c, .2), hat2: A, weave: q.mane === 'lebar' ? 'anyam' : 'polos' })
    const pr = (x0: number, y0: number, x1: number, y1: number) => { let i = 0
      if (q.print === 0) for (let y = y0 + 6; y < y1 + 6; y += 15, i++) for (let x = x0 + (i % 2) * 9.6; x < x1 + 6; x += 19.33) bigApple(b, x, y, 1.15, q.d, tone(A, -.55), A)
      if (q.print === 1) { for (let y = y0 + 2; y < y1; y += 17) { for (let x = x0; x < x1; x += 29) { b.poly([x, y, x + 8, y + 10, x + 13, y + 6, x + 20, y + 13, x + 29, y], q.d, .92); b.poly([x + 17, y + 8.6, x + 20, y + 13, x + 23, y + 8.4, x + 20, y + 9.6], '#ffffff', .8) } b.box(x0, y - 2.6, x1, y - 1, dk, .8) } }
      if (q.print === 2) for (let y = y0 + 5; y < y1 + 6; y += 11, i++) for (let x = x0 + (i % 2) * 7.25; x < x1 + 5; x += 14.5) { b.oval(x, y, 4.4, 4, i % 3 ? q.d : tone(q.b, .3)); b.oval(x, y, 3.2, 2.9, A); for (let k = 0; k < 3; k++) { const a = k * 1.047; b.seam([x - Math.cos(a) * 3, y - Math.sin(a) * 2.7, x + Math.cos(a) * 3, y + Math.sin(a) * 2.7], i % 3 ? q.d : tone(q.b, .3), .7) } } }
    paintTop(b, A, cl, { under: () => pr(-58, 78, 58, 156), over: () => { buttons(b, A, 90, 138, 5, '#f6efdc'); backText(b, q.v % 4 < 2 ? 'JANGAN' : 'SUDAH', 134, 7, '#fff8e4'); backText(b, q.v % 4 < 2 ? 'TERPISAH' : 'KUMPUL?', 126, 7, '#fff8e4'); b.fade(-58, 100, 58, 88, dk, 0, .5) } })
    paintArm(b, A, cl, { ...(veil ? { cuff: tone(A, -.2), cuffAt: 90 } : { hem: 112, skin: q.skin }), under: () => pr(-17, veil ? 84 : 110, 17, 150) }); if (!veil) paintCollar(b, A, { edge: q.d })
    if (q.female) { paintTrousers(b, q.c, cl, { wear: .3 }); paintShoe(b, q.shoe, '#f0eadb', { hs: 3, laces: light(q.shoe) ? A : '#f0eadb', band: q.d }) } else { paintTrousers(b, q.c, cl, { wear: .4, over: () => { b.poly([-20, 74, -8, 74, -8, 60, -20, 60], tone(q.c, .12), .9); b.box(-20.4, 71, -7.6, 74.6, tone(q.c, -.15)); paintShin(b, q.skin, 50, t => tone(q.skin, t), { hair: .7, sock: ['#f2ecdc', 24] }) } }); paintSandal(b, '#e9e2d0', q.shoe, tone(q.shoe, -.35), 2.4, {}) }
    paintSeat(b, q.c, cl, {}, SEAT); const K = q.b; b.on(TIED, K, () => { b.wash(8, -58, 60, 58, 100, [tone(K, .25), tone(K, -.25)], 14, .4); for (const x of [-52, -44, -36, 36, 44, 52]) b.haze([x, 98, x + 1, 80, x - 1, 62], 3, tone(K, -.6), .5); b.box(-58, 60, 58, 65, tone(K, -.25)); b.box(-58, 74, 58, 78, q.d, .8); b.fade(-58, 100, 58, 90, tone(K, -.6), .6, 0) })
    b.on(BALL, '#e23c3a', () => { b.wash(6, 0, 0, 100, 100, ['#ff7a54', '#b81f34'], 26, .4); b.fade(0, 0, 100, 34, '#a8d05a', .85, 0); b.fade(0, 100, 100, 82, '#8a1c22', .7, 0); for (const x of [18, 68]) { b.soft(x, 66, 9, 16, '#fff4e0', .85); b.oval(x + 1, 72, 3.4, 7, '#fffaf0', .8) } }); smalls(b, { band: dk }, ['#d8d4c4', K, '#f4f0e4', '#6aa53a'])
  },
  hang(b, x, swing, t) { hangSkirt(b, x); const v = Math.abs(swing); upright(b, x[6], ARM_L, -.03 - v * 2.4 + Math.sin(t * 1.3) * .035, Math.sin(t * .9) * .06 + swing * .3) },
  air: {
    base(q, t, k, h) { q.hr *= 1.2; limb(q, 'L', [-1, 22, -9, 116, -3, 74], h.L); q.ny -= 5; limb(q, 'R', [-12, 40, 66, 92, -8, 40], k) },
    walk(w, p, k, h) { limb(w, 'L', [Math.sin(p * TAU) * 2 - 1, 24, -9, 112, -3, 74], k * h.L); w.ny += Math.sin(p * 1.7) * 12 * k; w.cr += Math.sin(p * TAU) * 1.6 * k },
    // the balloon decides how fast
    run(w, p, k, h) { limb(w, 'L', [-14, 30, -9, 96, -3, 78], k * h.L); w.sp += 3 * k; w.ny += 14 * k; w.oR += 12 * k; w.hr *= 1 + .4 * k },
    habits: [
      // one, two, three ... there were four
      { len: 4.4, play(q, t, e) { const n = Math.min(3, Math.floor(t / .85)), s = flick((t % .85) + .1, .1, .75); q.ny += lerp(-34, 40, n / 3) * e; limb(q, 'R', [58 + s * 10, lerp(6, 48, 1 - n / 3), -10, 56 - s * 18, 0, 8], e); if (n === 3) { q.uL += 2 * e; q.uR += 2 * e } q.np -= 2 * e } },
      { len: 3.8, play(q, t, e) { limb(q, 'R', [83, 40, -10, 118, 0, 8], e); q.ny += Math.sin(t * 1.7) * 44 * e; q.cy += Math.sin(t * 1.7) * 14 * e; q.np -= 4 * e; q.py += .008 * e } },
      { len: 3, play(q, t, e) { q.np -= 24 * e; q.ny += 22 * e; q.nr -= 5 * e; q.sp -= 3 * e } }], wait: [1.4, 4],
  },
}

const [ex0, ey0, , ey1] = EXT.r, FLAG = new Frame([ex0, ey0, ex0 + 76, ey1], 0, 76, 0, 48), CARD = new Frame([ex0 + 84, ey0, ex0 + 120, ey1], 0, 10, 0, 12), SACK = new Frame(F.sq.r, 0, 100, 0, 120)
const TRIPS: [string, string, string][] = [['REUNI', 'KE-12', 'MASIH LENGKAP'], ['STUDI', 'BANDING', 'SAMBIL LIHAT-LIHAT'], ['SENAM', 'PAGI', 'BERANGKAT SORE']]
/** One of a bus full: the same shirt over whatever is warm, a name card, a free bag. Only the guide has the flag. */
export const rombongan: Recipe = {
  label: 'Rombongan', note: 'Berangkat empat puluh orang. Pulang empat puluh dua.', female: true, age: .55, height: [.91, .99], ax: .178, head: 'cap', outfit: 'tee',
  group: 'Pendatang', hours: [[7, 20]], places: ['alun-alun', 'wisata', 'pasar', 'taman', 'kebun'], brave: .25, keeps: [], share: .055,
  mix: { women: .55, team: 4, years: ['dewasa', 'tua', 'dewasa', 'muda', 'dewasa'], builds: ['sedang', 'gempal', 'kurus', 'sedang', 'gempal', 'ringkih'], men: ['topi', 'ember', 'topi', 'peci', 'topi'], ladies: ['hijab', 'topiJilbab', 'topi', 'hijab', 'topiJilbab'], sets: [['#ffd02e', '#3a4a7a', '#3c4656', '#d8323c', '#f0eadc'], ['#ff6a3c', '#e9e2cf', '#4a4038', '#26496a', '#5a5f66'], ['#3cc48a', '#6a3f6e', '#6a5f50', '#fff3c8', '#33363c'], ['#ffd02e', '#8a3f34', '#26304a', '#d8323c', '#c8543c'], ['#ff6a3c', '#3f6f64', '#7a7f88', '#26496a', '#e8e2d2'], ['#3cc48a', '#d9cdb0', '#3a3a40', '#fff3c8', '#7a4a34'], ['#ffd02e', '#5a7f9a', '#8a7a60', '#d8323c', '#3a3a3c']], prints: 3, cuts: 2, glasses: .35, tache: .3, first: { build: 'sedang', years: 'dewasa', face: 'matang', mane: 'topiJilbab', female: true, skin: '#c48c62', cut: 0 } },
  style: { stride: .93, arms: 1, sway: 1.2, stoop: 2, wide: .01, bounce: 1.05, toe: 11, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.Chest, 0, 1.3, -.1], [J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'tas serut', bones: [0], hand: '' }, { name: 'bendera', bones: [1], hand: 'R', if: q => q.v % 4 === 0 }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }), veil = q.mane === 'hijab' || q.mane === 'topiJilbab'; top(m, B, { hem: .8, ease: .036, flare: .012 }); if (!veil) neckBand(m, B, .012); sleeves(m, B, { to: 1.1, ease: .034, end: 'open' }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: q.cut ? .22 : .06 }); shoes(m, 'sneaker', B)
    if (!veil) lanyard(m, B, 8, CARD, 1.16, .046); stringBag(m, B, 0, SACK, 8); if (q.v % 4 === 0) pennant(m, B, 1, -1, FLAG, 9)
  },
  folds: c => foldAll(c, { w: 97, loose: 1.15, cuff: 110, pile: 1.2 }),
  paint(b, q, cl) {
    const A = q.a, ink = light(q.d) ? tone(A, -.72) : q.d, [t1, t2, t3] = TRIPS[q.print], veil = q.mane === 'hijab' || q.mane === 'topiJilbab', K = q.b; paintHeadOf(b, q, { hat: q.mane === 'hijab' ? tone(K, .1) : q.mane === 'peci' ? '#25262d' : A, hat2: q.d, weave: 'polos', veil: tone(K, .1), mark: (b, x, y) => { if (q.mane !== 'peci') { b.oval(x, y - .2, .7, .62, '#fffaf0'); b.oval(x, y - .2, .42, .38, q.d) } } })
    paintTop(b, A, cl, { light: .2, over: () => { const y = veil ? -21 : 0; b.box(-58, 138 + y * .2, 58, 141 + y * .2, q.d, .95); b.text(t1, 0, 131 + y, 7.4, ink); b.text(t2, 0, 123 + y, 7.4, ink); backText(b, t3, 91, 6, ink, 32); b.box(-58, 80, 58, 82, q.d, .9) } })
    paintArm(b, A, cl, { over: () => { b.box(-17, 82, 17, 110, K); b.wash(5, -17, 84, 17, 108, [tone(K, .2), tone(K, -.25)], 7, .4); for (const [x, y, u, v] of [[-12, 101, 4, 97], [12, 105, 2, 102], [-10, 94, 7, 92]]) b.haze([x, y, (x + u) / 2, y - 3, u, v], 2, tone(K, -.6), .6); for (const s of [1, -1]) b.fade(s * 17, 82, s * 8, 110, tone(K, -.7), .6, 0, true); b.fade(-17, 110, 17, 104, tone(K, -.75), .9, 0); for (let x = -16; x < 17; x += 1.7) b.seam([x, 84, x, 89], tone(K, -.45), .5, .5); b.box(-17, 109.6, 17, 112.4, q.d) } })
    paintTrousers(b, q.c, cl, { wear: .4, denim: q.cut === 0 }); paintSeat(b, q.c, cl, {}, SEAT); paintShoe(b, q.shoe, '#f0eadb', { hs: 3, laces: light(q.shoe) ? q.d : '#f0eadb', band: A })
    b.on(SACK, q.d, () => { const pale = light(q.d), on = pale ? A : '#fffaf0', D = tone(q.d, -.5); b.wash(6, 0, 0, 100, 120, [tone(q.d, .2), tone(q.d, -.2)], 24, .4); b.oval(50, 64, 34, 32, on); b.text('OLEH', 50, 71, 15, pale ? '#fffaf0' : q.d); b.text('OLEH', 50, 55, 15, pale ? '#fffaf0' : q.d); for (let x = 6; x < 100; x += 9) b.haze([x, 118, x + 2, 104], 3, D, .7); b.fade(0, 0, 100, 16, D, .6, 0) })
    b.on(FLAG, q.d, () => { b.oval(40, 24, 19, 19, '#fffaf0'); b.box(37, 21, 43, 38, ink === q.d ? q.d : ink); b.oval(40, 13.6, 3.4, 3.4, ink); b.fade(0, 0, 12, 48, '#000000', .3, 0, true) }); b.on(CARD, '#fbf7ea', () => { b.box(0, 9.4, 10, 12, ink); b.oval(5, 6.6, 1.8, 2, tone(q.skin, .1)); b.box(1.6, 1.4, 8.4, 2.4, '#8a8478'); b.box(2.6, 3, 7.4, 3.8, '#4a4640') }); smalls(b, { band: tone(A, -.2) }, [light(q.d) ? tone(A, -.5) : q.d, '#c9b27a'])
  },
  hang(b, x, swing) { x[0].rotation.set(-Math.abs(swing) * .3, 0, swing * .5); upright(b, x[1], ARM_R, .06, swing * .4) },
  air: {
    base(q, t, k, h) { q.sp += 1; q.np -= 3; limb(q, 'R', [-4, 24, -4, 112 + Math.sin(t * 2) * 3, -2, 74], h.R); const f = k * (1 - (h.belly ?? 0)); limb(q, 'L', [20, -7, 71, 24, 3, 28], f); limb(q, 'R', [21, -6, 69, 27, 3, 36], f * (1 - h.R)) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [22 + r * 3, 34, -20, 112, -2, 76], k * h.R); w.ny += Math.sin(p * 1.3) * 16 * k; w.py += Math.abs(r) * .006 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [90 + r * 6, 34, -20, 60, 0, 78], k * h.R); limb(w, 'L', [18 - r * 8, 20, 50, 100, 10, 40], k * .8); w.sp += 3 * k },
    habits: [
      // "Bus dua! Bus dua sebelah sini!"
      { len: 4, play(q, t, e, h) { const s = Math.sin(t * 6); limb(q, 'R', [122 + s * 8, 26, -30, 40 + s * 10, 0, 74], e); q.np -= 8 * e; q.ny += Math.sin(t * 1.3) * 30 * e; q.py += .01 * e * h.R } },
      { len: 3.2, play(q, t, e, h) { const s = Math.abs(Math.sin(t * 8)); limb(q, 'L', [40, 8 + s * 9, 34, 86, 8, 8], e); limb(q, 'R', [40, 8 + s * 9, 34, 86, 8, 8], e * (1 - h.R)); q.np += 3 * e; q.py += Math.abs(Math.sin(t * 4)) * .006 * e } },
      { len: 3.4, play(q, t, e, h) { limb(q, 'L', [22, 14, 52, 112, 4, 40], e); q.np += 18 * e; q.ny += 8 * e; limb(q, 'R', [18, 12, 44, 92, 0, 30], e * (1 - h.R)) } },
      { len: 2.8, play(q, t, e) { q.ny += Math.sin(t * 2) * 50 * e; q.cy += Math.sin(t * 2) * 18 * e; q.np -= 3 * e } }], wait: [1.2, 3.6],
  },
}

const PACK = new Frame(EXT.r, 0, 100, 0, 60), MAT = new Frame(F.sq.r, 0, 100, 0, 50)
/** Hiker: more luggage than person, one pole, boots with the whole mountain on them. */
export const pendaki: Recipe = {
  label: 'Pendaki', note: 'Kata orang di atas, tinggal lima belas menit. Itu kemarin.', female: false, age: .26, height: [.95, 1.02], ax: .18, head: 'beanie', outfit: 'jacket',
  group: 'Pendatang', hours: [[4, 10], [14, 22]], places: ['lereng', 'terminal', 'jalan', 'taman', 'kebun'], brave: .5, keeps: [], share: .04,
  mix: { women: .35, years: ['muda', 'dewasa', 'muda'], builds: ['kurus', 'sedang', 'tegap', 'kurus'], men: ['kupluk', 'ember', 'kupluk', 'topiBalik', 'gondrong'], ladies: ['kupluk', 'kuncir', 'bergo', 'ember', 'kepang'], sets: [['#e8632c', '#2c5f6e', '#5a5648', '#ffd23c', '#5f4630'], ['#2f8f9c', '#c2472f', '#3f4a44', '#f2e2b0', '#4a4038'], ['#c23f5c', '#3a4a5c', '#7a6e58', '#8fd0c0', '#6a4a30'], ['#6aa63c', '#54406a', '#4a4440', '#ff9a3c', '#3a3230'], ['#f0b42c', '#3f5a44', '#3c4656', '#d8472f', '#7a5636'], ['#7a5fc0', '#d98a2c', '#54504a', '#f3f0d8', '#4a3a30']], prints: 2, cuts: 2, tache: .35, glasses: .12, first: { build: 'kurus', years: 'muda', face: 'tirus', mane: 'kupluk', female: false, skin: '#a9714a', goatee: .5, cut: 0 } },
  style: { stride: 1.02, arms: .7, sway: 1.15, stoop: 15, wide: .022, bounce: .8, toe: 11, crouch: .012 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.Chest, 0, 1.25, -.1], [J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'carrier', bones: [0], hand: '' }, { name: 'tongkat', bones: [1], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .01 }); top(m, B, { hem: .86, ease: .026, up: 1 }); if (q.mane !== 'bergo') standCollar(m, B, .056); sleeves(m, B, { to: q.cut ? 1.05 : .872, ease: .024, end: q.cut ? 'roll' : 'rib', watch: q.cut ? undefined : 7 }); trouserSeat(m, B, 0, 0); legs(m, B, q.cut ? { to: .52, loose: .24 } : { loose: .1, to: .1 }); shoes(m, 'boot', B, 1.02)
    backpack(m, B, 0, PACK, { w: .165, h: .64, d: .22, y: .97, strap: 6 }); matRoll(m, 0, v3(0, 1.655, -B.b[7] - .2), .25, .072, MAT); hikePole(m, B, 1, .99, 8, 9)
  },
  folds: c => foldAll(c, { w: 100, loose: 1, pile: 1.5, cuff: 92 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, P = q.b; paintHeadOf(b, q, { hat: q.mane === 'kupluk' ? q.d : tone(q.c, .15), hat2: P, weave: q.mane === 'kupluk' ? 'rajut' : 'polos' })
    paintTop(b, A, cl, { over: () => { b.box(-58, 130, 58, 154, tone(A, -.42), .95); b.seam([-58, 130, 58, 130], q.d, 1, .95); b.box(-1.2, 86, 1.2, 152, tone(A, -.55)); b.seam([0, 86, 0, 152], '#d8dadc', .55, .9, .9); b.box(-20, 113, 20, 116.4, tone(P, -.4)); b.box(-3, 112.4, 3, 117, '#22201f'); for (const s of [1, -1]) { b.mark([s * 24, 106, s * 14, 98], 1.4, tone(A, -.7), .9, .05, .05); b.seam([s * 24.6, 107, s * 15, 99.4], q.d, .5, .9) } } })
    paintArm(b, A, cl, q.cut ? { hem: 105, skin: q.skin, strong: .7, over: () => b.box(-17, 134, 17, 148, tone(A, -.42), .95) } : { cuff: tone(A, -.42), cuffAt: 91, over: () => { b.box(-17, 132, 17, 148, tone(A, -.42), .95); b.seam([-17, 132, 17, 132], q.d, .9, .95) } }); if (q.mane !== 'bergo') paintCollar(b, tone(A, -.3), { edge: q.d })
    const tight = tone(P, -.45); paintTrousers(b, q.c, cl, { wear: .5, dust: q.cut ? 0 : .5, over: () => { b.poly([-21, 72, -8, 72, -8, 58, -21, 58], tone(q.c, .1)); b.box(-21.6, 69, -7.4, 73, tone(q.c, -.2)); b.seam([-21, 58, -8, 58], tone(q.c, -.6), .6); if (q.cut) paintShin(b, tight, 52, t => tone(tight, t), { sock: [q.d, 21] }); else { b.poly([-7, 55, 7, 55, 6, 42, -6, 42], tone(q.c, -.3), .85); b.wash(5, -26, 8, 26, 26, ['#8a6a44'], 6, .5) } } }); paintSeat(b, q.c, cl, { wear: .6 }, SEAT); paintShoe(b, q.shoe, '#2b2522', { hs: 2.8, boot: true, laces: q.d, dust: .85 })
    b.on(PACK, P, () => { const T = (t: number) => tone(P, t); b.wash(8, 0, 0, 100, 60, [T(.24), T(-.24)], 22, .4); b.box(0, 47, 100, 60, T(-.35)); b.seam([0, 47, 100, 47], q.d, 1.3, .95); b.box(26, 5, 74, 27, T(.16)); b.box(26, 25, 74, 29, T(-.3)); for (const x of [34, 66]) { b.box(x - 1.6, 2, x + 1.6, 56, '#26231f'); b.box(x - 2.6, 33, x + 2.6, 37, '#cfd2d0') } b.box(42, 34, 58, 43, '#f3efe0'); b.poly([43, 35, 48, 41.6, 50.6, 38, 53, 40.6, 57, 35], T(-.2)); for (const x of [13, 87]) { b.box(x - 3.2, 14, x + 3.2, 34, '#5fb0c8'); b.box(x - 1.6, 34, x + 1.6, 37, '#f3efe0'); b.box(x - 5, 4, x + 5, 22, '#3a3631') } b.fade(0, 0, 100, 9, T(-.7), .7, 0); for (const x of [24, 76]) b.fade(x - 6, 0, x, 60, T(-.6), 0, .4, true) })
    b.on(MAT, q.d, () => { for (let x = 0; x < 100; x += 6) b.seam([x, 0, x, 50], tone(q.d, -.3), 1, .5); for (const x of [18, 82]) b.box(x - 3, 0, x + 3, 50, '#26231f'); b.fade(0, 0, 100, 20, tone(q.d, -.5), .4, 0) }); smalls(b, { strap: tone(P, -.35), band: tone(A, -.3) }, ['#b8bcbe', '#232022'])
  },
  hang(b, x, swing) { x[0].rotation.set(0, 0, swing * .12); upright(b, x[1], ARM_R, swing * 1.6) },
  air: {
    base(q, t, k, h) { q.np += 1; limb(q, 'R', [4, 24, 8, 82, -3, 74], h.R); limb(q, 'L', [6, 33, 37, 128, 8, 60], k) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [6 + r * 16, 20, 8, 72 - r * 8, -3, 74], k * h.R); limb(w, 'L', [6, 33, 37, 126, 8, 60], k * .9); w.cr += r * 2.6 * k; w.np += 3 * k },
    // everything on his back runs too, half a beat later
    run(w, p, k, h) { const r = Math.sin(p * TAU), l = Math.sin(p * TAU * 2 - 1); limb(w, 'L', [6, 33, 37, 128, 8, 62], k); limb(w, 'R', [30 + r * 14, 26, 6, 76, 0, 76], k * h.R); w.sp += 4 * k; w.cp += l * 3 * k; w.np -= 6 * k; w.py -= .012 * k },
    habits: [
      // hoists the whole house a little higher
      { len: 2.8, play(q, t, e, h) { const s = Math.max(0, Math.sin(clamp((t - .5) / .5) * Math.PI)), d = Math.max(0, Math.sin(clamp((t - 1.1) / .5) * Math.PI)); limb(q, 'L', [6, 33, 37, 132, 8, 66], e); limb(q, 'R', [6, 33, 37, 132, 8, 66], e * (1 - h.R)); q.py += (s * .03 - d * .02) * e; q.uL += 2.4 * s * e; q.uR += 2.4 * s * e; q.sp += 7 * d * e } },
      // one bar, up here, if you hold it just so
      { len: 4.4, play(q, t, e) { limb(q, 'L', [128 + Math.sin(t * 1.4) * 8, 20 + Math.sin(t * .9) * 16, -20, 30, 0, 48], e); q.np -= 22 * e; q.ny += 18 * e; q.py += .012 * e; q.cr -= 4 * e } },
      { len: 3.6, play(q, t, e, h) { const s = Math.sin(t * 2.8); q.hp += 10 * e; q.sp += (14 + s * 3) * e; q.np -= 14 * e; limb(q, 'L', [36, 6, 16, 20, 0, 20], e); limb(q, 'R', [40, 14, 14, 44, 0, 70], e * h.R) } }], wait: [1.6, 4.4],
  },
}

const COW = new Frame(AX.r, 0, 100, 0, 100), PURSE = new Frame(EXT.r, 0, 100, 0, 40)
/** Two people in one sweater, cut in half. Even numbers are him, odd numbers are her; the next one up is the other half. */
export const pasangan: Recipe = {
  label: 'Pasangan muda', note: 'Mau makan apa? Terserah. Sudah tiga warung.', female: false, age: .2, height: [.95, 1.0], ax: .175, head: 'short', outfit: 'tee',
  group: 'Pendatang', hours: [[9, 23]], places: ['alun-alun', 'kafe', 'taman', 'wisata', 'jalan'], brave: .3, keeps: [], share: .055,
  mix: { women: .5, pairs: true, team: 2, years: ['muda'], builds: ['sedang', 'kurus', 'kurus', 'sedang', 'gempal', 'sedang'], men: ['belah', 'jambul', 'cepak', 'poni', 'ikal', 'acak'], ladies: ['panjang', 'hijab', 'bob', 'hijab', 'jedai', 'kuncir'], sets: [['#e88a9c', '#fff0e0', '#4a566a', '#d8324a', '#f3eee2'], ['#7fb8b0', '#f6ecd2', '#8a7a66', '#d8563c', '#e9e2d2'], ['#e8c25c', '#5a4a6a', '#3f4a5a', '#b8432f', '#efe9da'], ['#9a8fd0', '#f4e6c8', '#5a5a60', '#f0e05a', '#3a3a44'], ['#e8dcc0', '#8a4a3c', '#4f6a5a', '#d2483c', '#8a5a3a'], ['#6f8fc8', '#f6e4b8', '#7a6a58', '#ff8a5c', '#f0eadc']], prints: 2, cuts: 2, glasses: .25, first: { build: 'sedang', face: 'lonjong', mane: 'belah', skin: '#bd8558', print: 0, cut: 0, tache: '', goatee: 0 } },
  style: { stride: .84, arms: .6, sway: 1.15, stoop: 1, wide: -.004, bounce: 1.1, toe: 7, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1); return q.female ? [...LONG, [J.Chest, .1, 1.1, .1]] : [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'boneka', bones: [-1], hand: 'L', if: q => q.female }, { name: 'tas pacar', bones: [-1], hand: 'R', if: q => !q.female }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .03 }), veil = q.mane === 'hijab', her = q.female; top(m, B, { hem: her ? .86 : .82, ease: .042, belt: .012, up: 1 }); if (!veil) neckBand(m, B, .018); sleeves(m, B, { to: .858, ease: .042, end: 'rib' })
    if (her) { skirt(m, B, { from: .95, to: .2, ease: .018, waist: .012, flare: .055, wave: .02 }); calves(m, B, .3); plush(m, 12, v3(.185, 1.07, .2), COW, 8, 9) } else { trouserSeat(m, B, 0, 0); legs(m, B, { loose: .16 }); handbag(m, B, 0, -1, PURSE, 9) } shoes(m, 'sneaker', B)
  },
  folds: (c, q) => foldAll(c, { w: 92, loose: 1.4, squeeze: 1.2, pile: 1.3, skirt: q.female ? 'pipe' : undefined }), drape: q => (q.female ? 'dia' : 'aku'),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), her = q.female, s = her ? 1 : -1, veil = q.mane === 'hijab', ink = light(A) ? tone(q.d, -.05) : '#fff6e2'; paintHeadOf(b, q, { hat: tone(q.b, -.03) })
    paintTop(b, A, cl, { k: 1.1, over: () => { const y = veil ? 107 : 121; if (q.print === 0) { const X = -s * 5, h = (e: number, c: string) => { b.oval(X + s * 7.6, y + 4.4, 7.6 + e, 7.6 + e, c); b.poly([X - s * e, y - 13 - e * 1.6, X - s * e, y + 7 + e, X + s * 4, y + 9, X + s * (14.4 + e), y + 1, X + s * 13, y - 3], c) }; h(1.7, '#fff8ea'); h(0, q.d); b.poly([X - s * 2, y - 17, X - s * 2, y + 11, X, y + 9, X + s * 1.8, y + 5, X, y + 1, X + s * 1.8, y - 3, X, y - 7, X + s * .8, y - 12], '#fff8ea'); backText(b, her ? 'PASANGAN' : 'SEDANG', 126, 7, ink); backText(b, her ? 'ORANG INI' : 'DITRAKTIR', 117, 7, ink) } else { b.text(her ? 'TER' : 'MAKAN', 0, y + (her ? 11 : 6), her ? 9 : 8.4, ink); b.text(her ? 'SERAH' : 'APA?', 0, y + (her ? 2 : -4), her ? 8.4 : 11, ink); backText(b, her ? 'JANGAN' : 'HARI KE', 126, 7, ink); backText(b, her ? 'ITU' : '412', 116, 9, ink) } b.box(-58, 78, 58, her ? 91 : 88, T(-.16), .85); for (let x = -57; x < 58; x += 1.8) b.seam([x, 78, x, her ? 91 : 88], T(-.5), .5, .45); for (const y of [92.5]) b.box(-58, y, 58, y + 2, q.b, .9) } })
    paintArm(b, A, cl, { cuff: T(-.16), cuffAt: 91, k: 1.1, over: () => { for (const y of [120, 124]) b.box(-17, y, 17, y + 2, q.b, .9) } })
    if (her) { const C = q.v % 4 === 1 ? q.b : q.c; paintSkirt(b, C, cl, { hem: 21, over: () => { for (let x = -56; x < 58; x += 5.27) { b.seam([x, 20, x, 96], tone(C, -.5), .7, .5); b.seam([x + 1.2, 20, x + 1.2, 96], tone(C, .4), .5, .35) } } }); paintCalves(b, q.skin, 30, ['#f6f0e2', 17]); b.on(COW, '#fbf5e8', () => { for (const [x, y, r] of [[6, 70, 12], [50, 80, 9], [88, 30, 13], [22, 20, 9], [98, 76, 9]]) b.oval(x, y, r, r * .9, '#3a2f2c'); b.oval(50, 40, 15, 11, '#f0a8a0'); for (const d of [1, -1]) { b.oval(50 + d * 5, 41, 1.8, 2.8, '#8a4a48'); b.oval(50 + d * 11, 62, 2.6, 4.4, '#1c1614'); b.oval(50 + d * 10.4, 64, .9, 1.4, '#ffffff'); b.soft(50 + d * 19, 50, 5, 5, '#f08a80', .7) } b.fade(0, 0, 100, 24, '#8a7a6a', .5, 0) }) }
    else { paintTrousers(b, q.c, cl, { denim: q.v % 4 < 2, wear: .5 }); paintSeat(b, q.c, cl, { denim: q.v % 4 < 2 }, SEAT); const P = q.d; b.on(PURSE, P, () => { b.wash(5, 0, 0, 100, 40, [tone(P, .3), tone(P, -.2)], 16, .4); b.poly([20, 40, 100, 40, 92, 18, 28, 18], tone(P, .14)); b.seam([20, 40, 28, 18, 92, 18, 100, 40], tone(P, -.6), 1.2, .9); b.oval(60, 17, 5, 5, '#e8c860'); b.oval(60, 17, 2, 2, tone(P, -.5)); b.fade(0, 0, 100, 8, tone(P, -.6), .6, 0) }) }
    paintShoe(b, q.shoe, '#f6f1e6', { hs: 3.4, laces: light(q.shoe) ? q.d : '#f6f1e6', band: A }); smalls(b, { band: T(-.2), tie: q.d, claw: q.b }, ['#3a2f2c', '#e8c860'])
  },
  hang(b, x, swing) { if (x.length > 1) { hangLong(b, x); x[12].rotation.set(0, 0, swing * .15) } else upright(b, x[0], ARM_R, swing * 1.2) },
  air: {
    // the inner arm is a little further out than anybody needs it: his left one, her right one
    base(q, t, k, h) { const her = h.L; limb(q, 'L', [4, 21, 12, 22, 0, 46], k * (1 - her)); limb(q, 'L', [6, 17, 48, 80, 14, 40], her); limb(q, 'R', [4, 21, 12, 22, 0, 46], k * her); limb(q, 'R', [-2, 14, 20, 34, 0, 78], h.R); q.nr += lerp(5, -6, her); q.ny += lerp(13, -13, her) + Math.sin(t * .55) * 9; q.hr *= 1.4 },
    walk(w, p, k, h) { const r = Math.sin(p * TAU), her = h.L, free: Limb = [4 + r * 9, 21, 12, 20, 0, 46]; limb(w, 'L', free, k * (1 - her)); limb(w, 'L', [6, 17, 48, 80, 14, 40], k * her); limb(w, 'R', free, k * her); limb(w, 'R', [-2 + r * 4, 14, 20, 32, 0, 78], k * h.R); w.ny += lerp(12, -12, her) * k; w.nr += lerp(4, -5, her) * k; w.py += Math.abs(r) * .006 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [16, 13, 48, 100, 14, 44], k * h.L); w.cy *= 1 - .4 * k * h.L; w.oR += 14 * k * h.L; limb(w, 'R', [26 + r * 16, 22, 24, 82, 0, 80], k * h.R); w.sp += 3 * k * (1 - h.L) },
    habits: [
      // she leans, he looks at the menu of the next warung
      { len: 3.8, play(q, t, e, h) { const s = Math.sin(clamp(t / 3.8) * Math.PI), d = lerp(1, -1, h.L); q.nr += d * 14 * s * e; q.sr += d * 4 * s * e; q.ny += d * 12 * e; q.np += 4 * e } },
      // two fingers for the picture
      { len: 3.2, play(q, t, e, h) { limb(q, 'R', [58, 40, -8, 128, 0, 14], e * h.L); limb(q, 'L', [58, 40, -8, 128, 0, 14], e * (1 - h.L)); q.nr += lerp(9, -9, h.L) * e; q.np += 3 * e; q.hr += 3 * e } },
      { len: 2.8, play(q, t, e) { const s = Math.abs(Math.sin(t * 5)); q.np -= 9 * e; q.sp -= 3 * e; q.uL += s * 1.4 * e; q.uR += s * 1.4 * e; q.cp += s * 3 * e } }], wait: [1.4, 4],
  },
}
export const VISITORS = { keluarga, rombongan, pendaki, pasangan }
