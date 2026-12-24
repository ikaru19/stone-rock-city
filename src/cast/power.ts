import { Euler } from 'three'
import { lerp, smooth, v3 } from '../util'
import { Frame, J } from './mould'
import { TAU, rgb, tone } from './brush'
import { EAR_Z, CHIN_Y, F, HEADW, SKIRT, brick, hangSkirt, swatch } from './body'
import { flick, limb } from './air'
import { headOf, paintHeadOf } from './manes'
import { bar, onFront, sling, trunkAt } from './gear'
import { EXT, SEAT, buttons, checks, foldAll, inner, legs, paintArm, paintCollar, paintInner, paintNeckCloth, paintSeat, paintShoe, paintTop, paintTrousers, pocket, shell, shirtCollar, shoes, sleeves, smalls, standCollar, top, trouserSeat } from './dress'
import { backText, chip, lapels, rolls, tails, underArm } from './kit'
import type { Recipe } from './types'

/* ================================================================== *
 *  DUNIA HITAM DAN KUASA: people other people make room for           *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }
const E3 = (x: number, y: number, z: number) => new Euler(x, y, z), BAND = new Frame(F.x2.r, 0, 10, 0, 70)

/** Henchman: track suit, pouch across the chest, arms that have not touched his sides since the gym opened. */
export const anakbuah: Recipe = {
  label: 'Anak buah', note: 'Tugasnya berdiri di belakang bos. Bosnya belum datang.', female: false, age: .3, height: [.97, 1.03], ax: .205, head: 'short', outfit: 'jacket',
  group: 'Dunia hitam', hours: [[11, 3]], places: ['terminal', 'kafe', 'jalan', 'pasar', 'bengkel'], brave: .85, keeps: [], share: .045,
  mix: { women: 0, years: ['muda', 'dewasa', 'muda'], builds: ['tegap', 'tegap', 'gempal', 'tegap', 'kurus', 'sedang'], men: ['jambul', 'cepak', 'botak', 'jambul', 'topiBalik', 'cepak'], sets: [['#262c44', '#efe9da', '#262c44', '#dba63a', '#f3efe4'], ['#8a2733', '#24242a', '#2e2e34', '#f0e6d0', '#f3efe4'], ['#1f6455', '#efe9da', '#1f6455', '#f08a3c', '#26282e'], ['#4a4a52', '#a8322f', '#4a4a52', '#e4dfd0', '#c23a30'], ['#55397a', '#e9e2d2', '#2c2838', '#9ad8b8', '#efeadb'], ['#9a6428', '#20242a', '#3a342e', '#f5e6bc', '#3a3634']], prints: 2, cuts: 2, tache: .25, first: { build: 'tegap', years: 'muda', face: 'persegi', mane: 'jambul', skin: '#a86f48', print: 0, cut: 0, tache: '', goatee: .7 } },
  style: { stride: 1, arms: 1.1, sway: 1.65, stoop: -2, wide: .052, bounce: .9, toe: 15, crouch: 0 },
  shape(m, q) {
    const { B } = headOf(m, q); if (q.cut) { top(m, B, { hem: .85, ease: .024, belt: .008, up: 1 }); standCollar(m, B, .05) } else { inner(m, B, .87, .004); shell(m, B, { hem: .85, ease: .024, open: [[.85, .062], [1.0, .07], [1.16, .078], [1.32, .072], [1.46, .056]] }); shirtCollar(m, B, 1.5) } sleeves(m, B, { to: .872, ease: .024, end: 'rib', watch: q.cut ? undefined : 6 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .03, rib: true }); shoes(m, 'sneaker', B, 1.06)
    // the pouch sits high and in front, where everybody can see that it is there
    sling(m, B, 1, BAND, trunkAt, .02, .014); const p = onFront(B, 1.2, -.02, .066); brick(m, p, v3(.092, .055, .028), [J.Chest, .6, J.Spine, .4], { taper: .1, uv: (k, x, y) => (k === 0 ? EXT.at(x * 100, y * 18) : EXT.at(2, y * 18)), rot: E3(0, 0, -.42) })
  },
  folds: c => foldAll(c, { w: 98, loose: .95, pile: 1.3, cuff: 91 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), D = q.d; paintHeadOf(b, q, { hat: A, hat2: D, face: { browIn: -.12, browW: 1.25, open: .68 } })
    paintTop(b, A, cl, { light: .34, over: () => { for (const s of [1, -1]) if (q.print) { b.poly([s * 5, 124, s * 30, 138, s * 58, 126, s * 58, 118, s * 30, 129, s * 5, 115], D); b.poly([s * 5, 112.6, s * 30, 126.4, s * 58, 115.4, s * 58, 113, s * 30, 123.6, s * 5, 109.8], T(.45)) } else { b.box(s * 5, 128, s * 58, 154, D); b.box(s * 5, 124.6, s * 58, 126.6, tone(D, .3)) } if (q.cut) { b.box(-1.2, 84, 1.2, 152, T(-.5)); b.seam([0, 84, 0, 152], '#d8dadc', .55, .9, .9) } else for (const s of [1, -1]) b.seam([s * 5.8, 80, s * 6.4, 150], '#d8dadc', .8, .9, .9); b.box(-58, 80, 58, 88, T(-.25)); for (let x = -57; x < 58; x += 1.8) b.seam([x, 80, x, 88], T(-.55), .5, .5); const w = light(D) || q.print ? (q.print ? D : T(-.35)) : '#fff6e2'; backText(b, q.print ? 'SIAP' : 'SIAP BOS', q.print ? 104 : 137, q.print ? 9 : 8.4, w); if (q.print) backText(b, 'BOS', 95, 9, w) } })
    paintArm(b, A, cl, { cuff: T(-.25), cuffAt: 91, over: () => { b.box(-3.4, 91, 3.4, 146, D); b.seam([-3.4, 91, -3.4, 146], T(-.5), .4, .7); b.seam([3.4, 91, 3.4, 146], T(-.5), .4, .7) } }); paintCollar(b, q.print ? A : D, { edge: T(-.3) })
    if (!q.cut) paintInner(b, q.b, cl, { rib: true, skin: q.skin, over: () => { b.seam([-7.6, 146, -5.6, 133, 0, 126, 5.6, 133, 7.6, 146], '#7a5a22', 1.8, .8); b.seam([-7.6, 146, -5.6, 133, 0, 126, 5.6, 133, 7.6, 146], '#f0c860', 1.1, 1, 1.4) } })
    paintTrousers(b, q.c, cl, { stripe: D, wear: .25 }); paintSeat(b, q.c, cl, { wear: .2 }, SEAT); paintShoe(b, q.shoe, '#f6f1e6', { hs: 3.6, laces: light(q.shoe) ? A : '#f6f1e6', band: D })
    b.on(BAND, '#26242a', () => { b.box(3.6, 0, 6.4, 70, '#4a4650'); }); b.on(EXT, '#2b282f', () => { b.wash(5, 0, 0, 100, 18, ['#4a4552', '#17151a'], 16, .5); b.box(4, 12.4, 96, 13.4, '#cfd2d4'); b.box(80, 10.8, 86, 13.6, D); b.box(10, 3, 60, 9.6, '#3a3640'); b.text('RAPI', 35, 6.2, 16, D) }); smalls(b, { band: T(-.25), strap: '#c9a24e' })
  },
  air: {
    base(q, t, k) { q.cp -= 4; q.sp -= 2; q.np += 3; q.uL += .8; q.uR += .8; limb(q, 'L', [22, -6, 71, 75, 10, 30], k); limb(q, 'R', [27, -7, 70, 76, 10, 24], k); q.ny += Math.sin(t * .55) * 8 * k },
    walk(w, p, k) { const r = Math.sin(p * TAU); w.cp -= 4 * k; w.np += 3 * k; w.cr += r * 3.6 * k; for (const n of ['L', 'R']) { w['o' + n] += 19 * k; w['t' + n] += 14 * k; w['e' + n] += 12 * k; w['g' + n] = lerp(w['g' + n], 58, k) } w.uL += (.8 + r * .8) * k; w.uR += (.8 - r * .8) * k },
    // all muscle, no wind
    run(w, p, k) { const r = Math.sin(p * TAU); w.cr += r * 5 * k; w.sp += 2 * k; w.np -= 3 * k; for (const n of ['L', 'R']) { w['o' + n] += 17 * k; w['g' + n] = lerp(w['g' + n], 80, k) } w.uL += 1.6 * k; w.uR += 1.6 * k; w.hr *= 1 + .3 * k },
    habits: [
      // cracks his fingers. Nothing cracks.
      { len: 3, play(q, t, e) { const s = Math.max(0, Math.sin(t * 5.4)); limb(q, 'L', [15, 15 + s * 3, 47, 92, -5, 60], e); limb(q, 'R', [15, 15 + s * 3, 47, 92, -5, 76], e); q.np += 7 * e; q.nr += Math.sin(t * 2.7) * 7 * e } },
      // is the boss looking? Then stand like the boss
      { len: 3.8, play(q, t, e) { const a = smooth(.3, .8, t) * smooth(2.1, 1.7, t), c = smooth(2, 2.5, t); q.ny += 62 * a * e; q.cy += 20 * a * e; q.cp -= 6 * c * e; q.np += 4 * c * e; q.uL += 1.6 * c * e; q.uR += 1.6 * c * e; q.py += .006 * c * e } },
      { len: 3, play(q, t, e) { q.nr += Math.sin(t * 2.6) * 20 * e; q.np += Math.cos(t * 2.6) * 9 * e; for (const n of ['L', 'R']) limb(q, n as 'L', [-4, 26, 20, 24, 0, 56], e) } }], wait: [1.8, 4.6],
  },
}

const [ex0, ey0, ex1, ey1] = EXT.r, COAT = new Frame([ex0, ey0, ex0 + 214, ey1], -58, 58, 50, 92), WEAVE = new Frame([ex0 + 220, ey0, ex1, ey1], 0, 100, 0, 90)
/** The tidy boss: long pale coat, everything pressed, a purse under the arm, and nobody ever saw him hurry. */
export const bandar: Recipe = {
  label: 'Bandar rapi', note: 'Semua disetrika. Termasuk ceritanya.', female: false, age: .55, height: [.97, 1.02], ax: .178, head: 'short', outfit: 'jacket',
  group: 'Dunia hitam', hours: [[15, 2]], places: ['kafe', 'wisata', 'kantor', 'toko'], brave: .7, keeps: [], share: .02,
  mix: { women: .25, years: ['dewasa', 'tua', 'dewasa'], builds: ['kurus', 'sedang', 'kurus', 'ringkih', 'sedang'], men: ['klimis', 'klimis', 'sisir', 'pet', 'klimis'], ladies: ['cepol', 'bob', 'hijab', 'sanggul'], sets: [['#dcc39a', '#2a2c38', '#40424c', '#8a2f38', '#5a2f22'], ['#a7b2c4', '#f0ebe0', '#2e3440', '#2f7f78', '#33241e'], ['#e9e3d6', '#6a3038', '#5c5450', '#2f5f5a', '#6a3f2a'], ['#c4aac0', '#3a2c3a', '#4a4450', '#d8ac4a', '#3a2622'], ['#9db08e', '#efe6d0', '#3c3f3a', '#c8783a', '#4a2e22'], ['#cf8f78', '#f3ead8', '#3b3a40', '#e8c870', '#3a2620']], prints: 2, cuts: 2, glasses: .5, tache: .4, first: { build: 'kurus', years: 'dewasa', face: 'lonjong', mane: 'klimis', female: false, skin: '#c99a70', hair: '#2b2624', glasses: true, tache: 'thin', print: 0, cut: 0 } },
  style: { stride: .86, arms: .45, sway: .55, stoop: -1, wide: -.012, bounce: .55, toe: 6, crouch: 0 }, extra: [...SKIRT, [J.Chest, .2, 1.06, .12]], gear: [{ name: 'tas tangan', bones: [6], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }), veil = q.mane === 'hijab'; if (!veil) standCollar(m, B, .062, chip(3)); inner(m, B, .945, .002); shell(m, B, { hem: .87, ease: .024, belt: .01, open: [[.87, .052], [1.02, .04], [1.16, .045], [1.32, .066], [1.46, .07]] }); tails(m, B, { from: .885, to: .5, ease: .024, flare: .055, open: [[.5, .085], [.7, .066], [.885, .052]], f: COAT }); if (!veil) shirtCollar(m, B, 1.7)
    sleeves(m, B, { to: .872, ease: .018, end: 'open', ring: 9 }); trouserSeat(m, B, .01, .98); legs(m, B, { loose: -.08 }); shoes(m, 'flat', B, 1.04); underArm(m, B, 6, v3(.016, .062, .115), WEAVE, { y: 1.075, x: B.ax - .004, z: .085 })
  },
  folds: c => foldAll(c, { w: 101, loose: .6, squeeze: .8, pile: .55, knee: .5, cuff: 89 }),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), pane = (x0: number, y0: number, x1: number, y1: number) => { if (q.print) checks(b, [x0, y0, x1, y1], T(-.16), tone(q.d, .1), 13, .22) }; paintHeadOf(b, q, { hat: q.mane === 'hijab' ? q.b : T(-.3), hat2: q.d, weave: q.mane === 'pet' ? 'kotak' : 'polos', face: { stubble: 0, browW: .85 } })
    paintTop(b, A, cl, { k: .9, light: .3, low: 10, under: () => pane(-58, 76, 58, 154), over: () => { lapels(b, A, { low: 106, wide: 13 }); b.box(16, 126, 25, 127.4, T(-.5)); b.poly([17, 127, 24, 127, 23.4, 131.6, 21, 130, 19, 132.6], q.d); b.oval(12.6, 135, 1.2, 1.2, '#f0c860'); for (const s of [1, -1]) { b.box(s * 20, 94, s * 32, 96.6, T(.1)); b.seam([s * 20, 94, s * 32, 94], T(-.6), .5, .85) } b.seam([58, 76, 58, 146], T(-.55), .7, .8); b.seam([-58, 76, -58, 146], T(-.55), .7, .8); for (const y of [90, 99]) b.oval(5.4, y, 1.1, 1.1, '#3a2c24') } })
    b.on(COAT, A, () => { b.wash(10, -58, 50, 58, 92, [T(.2), T(-.18)], 14, .35); pane(-58, 50, 58, 92); for (const [x, d] of [[-50, 1], [-40, -1], [-22, 1], [22, -1], [40, 1], [50, -1]]) b.haze([x, 92, x + d, 70, x + d * 2, 51], 3, T(-.5), .5); b.box(-58, 50, 58, 53, T(-.22)); for (const s of [1, -1]) { b.seam([s * 57.4, 80, s * 57, 50], T(-.7), 1.4, .9); b.fade(s * 5, 50, s * 9, 92, T(-.4), .5, 0, true) } b.fade(-58, 66, 58, 50, T(-.5), 0, .35) })
    paintArm(b, A, cl, { k: .9, under: () => pane(-17, 84, 17, 148), over: () => { b.box(-17, 84, 17, 88.6, '#f6f1e4'); b.seam([-17, 88.8, 17, 88.8], T(-.6), .7, .85); for (const y of [92, 95]) b.oval(8, y, .9, .9, '#3a2c24') } }); paintCollar(b, T(-.04), { edge: T(.25) }); paintInner(b, q.b, cl, { over: () => { if (light(q.b)) for (let x = -20; x < 22; x += 3) b.seam([x, 88, x, 150], tone(q.b, -.25), .4, .4) } })
    paintTrousers(b, q.c, cl, { crease: true, wear: .12 }); paintSeat(b, q.c, cl, { wear: .1, over: () => { b.box(-58, 94, 58, 98, '#241a16'); b.box(-3, 93.6, 3, 98.4, '#e8c860') } }, SEAT); paintShoe(b, q.shoe, '#1d1613', { hs: 1.6, boot: true, toe: tone(q.shoe, .16) }); b.on(WEAVE, q.d, () => { const P = (t: number) => tone(q.d, t); b.wash(5, 0, 0, 100, 60, [P(.28), P(-.25)], 22, .5); b.box(0, 62, 100, 66, P(-.45)); b.box(40, 52, 60, 72, '#e8c860'); b.box(46, 57, 54, 67, P(-.5)); b.fade(0, 0, 100, 12, P(-.6), .5, 0) }); smalls(b, { band: tone(q.b, light(q.b) ? -.08 : .1), tie: q.d, claw: q.d }, ['#f0c860', '#e8c860', '#7ad0c0'])
  },
  hang(b, x, swing) { hangSkirt(b, x); x[6].rotation.set(0, 0, swing * .08) },
  air: {
    base(q, t, k, h) { q.sp -= 1; q.np += 1; q.px *= .7; limb(q, 'L', [-20, 21, 26, 96, -11, 40], h.L); limb(q, 'R', [-9, 30, 47, 71, -2, 20], k) },
    walk(w, p, k, h) { limb(w, 'L', [-20, 21, 26, 96, -11, 40], k * h.L); limb(w, 'R', [-9 + Math.sin(p * TAU) * 2, 28, 47, 70, -2, 20], k); w.np += 2 * k; w.cy *= 1 - .5 * k },
    // he does not run. He walks, only faster than other people run
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [-14, 20, 28, 104, -8, 46], k * h.L); limb(w, 'R', [6 + r * 20, 14, 20, 62, 0, 30], k); w.sp -= 7 * k; w.cp -= 2 * k; w.np += 6 * k; w.cy *= 1 - .5 * k; w.py += .008 * k },
    habits: [
      // a speck of dust that only he can see
      { len: 3.4, play(q, t, e) { const s = flick(t % .9, .15, .5); limb(q, 'R', [28, 4 + s * 12, 50, 116, 12 + s * 26, 14], e); q.np += 13 * e; q.ny += 18 * e} },
      { len: 3.2, play(q, t, e) { limb(q, 'R', [27, 25 + Math.sin(t * 4) * 1.5, 34, 138, -7, 36], e); q.np -= 5 * e; q.nr += Math.sin(t * 2) * 5 * e; q.cp -= 3 * e } },
      { len: 3.6, play(q, t, e) { q.ny += Math.sin(t * 1.1) * 34 * e; q.np += 4 * e; q.nr -= 5 * e } }], wait: [2.4, 6],
  },
}

const POSTER = new Frame(EXT.r, 0, 100, 0, 3)
/** Candidate for whatever is free: the sash, the smile, the wave, and three rolls of his own face. */
export const calon: Recipe = {
  label: 'Calon pejabat', note: 'Nomor urut nol. Janjinya tidak terhitung.', female: false, age: .6, height: [.95, 1.0], ax: .183, head: 'cap', outfit: 'shirt',
  group: 'Dunia hitam', hours: [[8, 21]], places: ['alun-alun', 'pasar', 'kantor', 'kampung', 'terminal'], brave: .35, keeps: [], share: .025,
  mix: { women: .35, years: ['dewasa', 'tua', 'dewasa'], builds: ['gempal', 'sedang', 'gempal', 'tegap', 'sedang'], men: ['peci', 'sisir', 'peci', 'klimis', 'botak'], ladies: ['hijab', 'sanggul', 'bergo', 'bob'], sets: [['#f8f2e2', '#ffd84a', '#33384a', '#12a19a', '#33241e'], ['#f6d8e2', '#fff3c0', '#3a3440', '#b82a7a', '#2a2220'], ['#dcefdf', '#ffe27a', '#3c3f3a', '#ee6a2a', '#3a2a20'], ['#dfe3f8', '#d0f050', '#2c3040', '#5f3fc0', '#26221f'], ['#fce6b4', '#ffffff', '#4a3c34', '#2a76c4', '#4a2e22'], ['#f6dccc', '#ffe9a0', '#3a4250', '#86309a', '#2c2420']], prints: 3, cuts: 2, glasses: .3, tache: .5, first: { build: 'gempal', years: 'dewasa', face: 'lebar', mane: 'peci', female: false, skin: '#bf8a60', tache: 'thin', print: 0, cut: 0, glasses: false } },
  style: { stride: .95, arms: .9, sway: 1.2, stoop: -4, wide: .024, bounce: 1.1, toe: 14, crouch: 0 }, extra: [[J.Chest, .18, 1.05, .12]], gear: [{ name: 'gulungan poster', bones: [0], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }), veil = q.mane === 'hijab' || q.mane === 'bergo'; top(m, B, { hem: .965, ease: .014, belt: .016 }); if (!veil) shirtCollar(m, B, .95); sleeves(m, B, { to: veil ? .872 : 1.04, ease: .022, end: veil ? 'open' : 'roll', watch: 6 }); trouserSeat(m, B, .03, .995); legs(m, B, { loose: .1 }); shoes(m, 'boot', B, .98)
    sling(m, B, 1, BAND, trunkAt, .058); rolls(m, B, 0, POSTER); const p = onFront(B, 1.3, B.ax * .5, .03); brick(m, p, v3(.03, .034, .005), [J.Chest, 1], { taper: 0, uv: (k, x, y) => (k === 0 ? PIN.at(x * 10, y * 11) : PIN.at(.2, .2)), rot: E3(-.1, .2, 0) })
  },
  folds: c => foldAll(c, { w: 101, loose: .75, squeeze: 1.1, cuff: 104, pile: .9 }),
  paint(b, q, cl) {
    const A = q.a, D = q.d, veil = q.mane === 'hijab' || q.mane === 'bergo'; paintHeadOf(b, q, { hat: veil ? D : '#23242b', hat2: veil ? q.b : '#34353f', face: { smile: 1, teeth: 1, browY: .6, open: 1 }, mark: (b, x, y) => { if (q.mane === 'peci') { b.oval(x - 1.1, y - .9, .42, .7, q.b); b.oval(x - 1.1, y - .9, .2, .36, D) } } })
    paintTop(b, A, cl, { light: .2, under: () => { if (q.print === 1) for (let x = -58; x < 58; x += 5.8) b.box(x, 80, x + 1.2, 154, tone(D, .3), .45); if (q.print === 2) checks(b, [-58, 80, 58, 154], tone(D, .5), tone(D, .2), 12, .3) }, over: () => { buttons(b, A, 104, 142, 5, '#f8f4ea'); pocket(b, A, -20, 131, 13, 13); b.haze([-22, 150, 0, 122, 30, 100], 7, tone(A, -.5), .5) } })
    paintArm(b, A, cl, { ...(veil ? { cuff: tone(A, -.08), cuffAt: 89.6 } : { hem: 104, skin: q.skin, strong: .3 }), under: () => { if (q.print === 1) for (let x = -17; x < 17; x += 5.6) b.box(x, 84, x + 1.2, 148, tone(D, .3), .45); if (q.print === 2) checks(b, [-17, 84, 17, 148], tone(D, .5), tone(D, .2), 10, .3) } }); if (!veil) paintCollar(b, A)
    const R = -Math.PI / 2, ink = light(D) ? '#2a2530' : '#fffaf0'; paintNeckCloth(b, D, { f: BAND }); b.on(BAND, D, () => { b.wash(6, 0, 0, 10, 70, [tone(D, .25), tone(D, -.2)], 6, .5); b.box(0, 0, 1, 70, q.b); b.box(9, 0, 10, 70, q.b); b.text(q.v % 3 === 1 ? 'COBA LAGI' : 'PILIH 0', 5, 17, q.v % 3 === 1 ? 3.9 : 5, ink, 1, '900', R); b.text(q.v % 3 === 1 ? 'PILIH 0' : 'PASTI BISA', 5, 55, q.v % 3 === 1 ? 5.4 : 4.4, ink, 1, '900', R) })
    paintTrousers(b, q.c, cl, { crease: true, wear: .15 }); paintSeat(b, q.c, cl, { over: () => { b.box(-58, 95.4, 58, 99.6, '#241a16'); b.box(-4, 95, 4, 100, '#d8b050') } }, SEAT); paintShoe(b, q.shoe, '#1a1412', { hs: 2.4, boot: true, toe: tone(q.shoe, .12) })
    b.on(POSTER, '#f6f0e0', () => { for (const [k, c] of [[0, '#f6f0e0'], [1, D], [2, '#f0e6cc']] as const) { b.box(k * 33, 0, k * 33 + 33, 3, c); b.fade(k * 33 + 16, 0, k * 33 + 33, 3, tone(c, -.5), 0, .5, true); b.box(k * 33, 1.3, k * 33 + 33, 1.7, '#c8482f') } }); b.on(PIN, D, () => { b.box(.6, .6, 9.4, 10.4, '#fbf6ea'); b.oval(5, 6.4, 2, 2.4, q.skin); b.poly([1.4, 1, 8.6, 1, 7, 3.8, 3, 3.8], q.c); b.box(3, 8, 7, 9.4, '#1c1a20'); b.mark([4, 5.4, 5, 5, 6, 5.4], .5, '#fffdf4', 1) }); smalls(b, { strap: '#c9a24e' })
  },
  hang(b, x, swing) { x[0].rotation.set(0, 0, swing * .06) },
  air: {
    base(q, t, k, h) { q.cp -= 3; q.np += 2; q.hr *= .8; limb(q, 'L', [-14, 20, 26, 84, -11, 46], h.L); const s = Math.sin(t * 5.2) * Math.max(0, Math.sin(t * .8)); limb(q, 'R', [17, 48, -55, 113 + s * 6, s * 16 - 6, 6], k); q.ny += Math.sin(t * .7) * 22 * k },
    walk(w, p, k, h) { const s = Math.sin(p * TAU * 2.2); limb(w, 'L', [-14, 20, 26, 84, -11, 46], k * h.L); limb(w, 'R', [98 + s * 5, 24, -30, 66 + s * 8, s * 18, 6], k); w.cp -= 3 * k; w.np += 2 * k; w.ny += Math.sin(p * 1.6) * 24 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [-10, 20, 28, 96, -9, 52], k * h.L); w.sp -= 3 * k; w.np += 4 * k; w.ny += Math.sin(p * 3) * 16 * k; w.oR += 12 * k; w.eR += r * 4 * k },
    habits: [
      // shakes two hands at once, and does not let go
      { len: 3.8, play(q, t, e, h) { const s = Math.sin(t * 8) * 5; limb(q, 'R', [29 + s, 4, 28, 55 - s, -5, 30], e); limb(q, 'L', [34 + s, -5, 46, 45 - s, 8, 26], e * (1 - h.L)); q.sp += 8 * e; q.np -= 6 * e; q.cp += Math.sin(t * 8) * 1.2 * e } },
      { len: 3, play(q, t, e) { limb(q, 'R', [21 + flick(t, .4, 1) * 6, 17, 11, 92, -3, 78], e); q.np -= 4 * e; q.nr += 7 * e; q.py += .006 * e } },
      // somebody has a camera
      { len: 4, play(q, t, e) { limb(q, 'R', [19, 11, 54, 114, 5, 8], e); q.np -= 7 * e; q.cp -= 5 * e; q.ny += 26 * e; q.uL += .8 * e; q.uR += .8 * e } }], wait: [1.2, 3.2],
  },
}
const PIN = new Frame([F.sq.r[0], F.sq.r[1], F.sq.r[0] + 40, F.sq.r[1] + 44], 0, 10, 0, 11)

/** Bodyguard: hands folded, eyes behind glass, one ear always somewhere else. */
export const pengawal: Recipe = {
  label: 'Pengawal pejabat', note: 'Kacamata hitamnya tetap dipakai. Jam sembilan malam juga.', female: false, age: .4, height: [1.0, 1.06], ax: .205, head: 'short', outfit: 'jacket',
  group: 'Dunia hitam', hours: [[7, 23]], places: ['kantor', 'kafe', 'alun-alun', 'wisata'], brave: .95, keeps: [], share: .02,
  mix: { women: .25, years: ['dewasa', 'muda', 'dewasa'], builds: ['tegap', 'tegap', 'gempal', 'tegap', 'sedang'], men: ['cepak', 'klimis', 'botak', 'cepak'], ladies: ['cepol', 'hijab', 'kuncir'], sets: [['#2a2d3a', '#f4f0e4', '#2a2d3a', '#8a1f2e', '#1c1818'], ['#3d4048', '#dfe8ee', '#3d4048', '#2c6a80', '#1c1818'], ['#2b3d3a', '#f2ecd8', '#2b3d3a', '#d8942c', '#1d1a18'], ['#443440', '#f0e6e4', '#443440', '#7a5aa8', '#1c1719'], ['#2a365a', '#efe8da', '#2a365a', '#5fa07a', '#1b1a1f'], ['#50463e', '#f4ead6', '#50463e', '#a83a5a', '#221a16']], prints: 2, cuts: 2, tache: .3, first: { build: 'tegap', years: 'dewasa', face: 'persegi', mane: 'cepak', female: false, skin: '#a87048', hair: '#17110f', print: 0, cut: 0, tache: '', goatee: 0 } },
  style: { stride: 1.02, arms: .75, sway: .8, stoop: 0, wide: .034, bounce: .7, toe: 9, crouch: 0 },
  shape(m, q) {
    const { B } = headOf(m, q, { shades: true, over: .02 }), veil = q.mane === 'hijab'; inner(m, B, .945, .002); shell(m, B, { hem: .81, ease: .022, belt: .012, flare: .008, open: [[.81, .07], [.95, .022], [1.04, .01], [1.12, .026], [1.3, .06], [1.46, .064]] }); if (!veil) (q.cut ? standCollar(m, B, .05) : shirtCollar(m, B, .9)); sleeves(m, B, { to: .872, ease: .02, end: 'open', watch: 6 }); trouserSeat(m, B, .01, .98); legs(m, B, { loose: .04 }); shoes(m, 'boot', B)
    // a curly wire from the ear into the collar
    if (!veil) { const P = [[-9.2, 10.4, -1.2], [-9.4, 5.5, -2.8], [-7.2, 0, -4]].map(([x, y, z]) => v3(x * .01, CHIN_Y + y * .01, EAR_Z + z * .01)); for (let i = 0; i < 2; i++) bar(m, HEADW, P[i], P[i + 1], .0055, swatch(8)(), 3) }
  },
  folds: c => foldAll(c, { w: 101, loose: .7, squeeze: 1, pile: .8, cuff: 89 }),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), thin = (x0: number, y0: number, x1: number, y1: number) => { if (q.print) for (let x = x0; x < x1; x += 5.8) b.box(x, y0, x + .5, y1, T(.45), .7) }; paintHeadOf(b, q, { hat: T(-.1), face: { smile: 0, browIn: -.1, browW: 1.2, stubble: .22 } })
    paintTop(b, A, cl, { k: 1.05, light: .42, under: () => thin(-58, 76, 58, 154), over: () => { lapels(b, A, { low: 104, wide: 11, edge: T(.18) }); b.poly([16, 128.6, 24, 128.6, 23, 132, 21, 130.4, 18.6, 132.6], '#f6f2e6'); for (const s of [1, -1]) { b.box(s * 21, 92, s * 34, 95.4, T(.12)); b.seam([s * 21, 92, s * 34, 92], T(-.7), .5, .9) } b.oval(4.4, 101, 1.1, 1.1, '#0f0e12'); b.oval(-14, 137, 1.5, 1.5, '#d8b050'); for (const s of [1, -1]) b.seam([s * 58, 76, s * 58, 146], T(-.6), .7, .8) } })
    paintArm(b, A, cl, { k: 1.05, under: () => thin(-17, 84, 17, 148), over: () => { b.box(-17, 84, 17, 88.8, q.cut ? q.b : '#f6f2e6'); b.seam([-17, 89, 17, 89], T(-.7), .7, .9); for (const y of [92, 94.6, 97.2]) b.oval(8.4, y, .8, .8, '#0f0e12') } })
    paintInner(b, q.cut ? tone(q.d, -.35) : q.b, cl, { over: () => { if (q.cut || q.mane === 'hijab') return; const D = q.d; b.poly([-2.4, 143.6, 2.4, 143.6, 3, 139, 1.6, 137.4, -1.6, 137.4, -3, 139], tone(D, .1)); b.poly([-1.6, 137.4, 1.6, 137.4, 4.4, 104, 0, 99, -4.4, 104], D); for (let y = 106; y < 136; y += 6) b.poly([-4, y, 4, y + 4, 4, y + 6, -4, y + 2], tone(D, .45), .6); b.seam([4.2, 104, 1.6, 137], tone(D, -.6), .6, .7); b.box(3, 116, 5, 117.6, '#d8b050'); b.box(-5, 116, 5, 117.4, '#d8b050') } }); paintCollar(b, q.cut ? tone(q.d, -.35) : q.b)
    paintTrousers(b, q.c, cl, { crease: true, wear: .12 }); paintSeat(b, q.c, cl, { wear: .1, over: () => { b.box(-58, 94, 58, 98, '#141012'); b.box(-3, 93.6, 3, 98.4, '#c9ccd0') } }, SEAT); paintShoe(b, q.shoe, '#0f0d0c', { hs: 2.4, boot: true, laces: '#3a3432', toe: tone(q.shoe, .14) }); smalls(b, { strap: '#9aa0a6', band: q.b }, ['#f4f0e6'])
  },
  air: {
    base(q, t, k) { q.cp -= 2; q.np += 1; q.px *= .4; q.hr *= .4; q.sr *= .4; limb(q, 'L', [20, -7, 71, 20, 3, 30], k); limb(q, 'R', [21, -6, 69, 23, 3, 40], k); q.ny += (Math.sin(t * .45) * 26 + Math.sin(t * .19) * 12) * k },
    walk(w, p, k) { w.cp -= 2 * k; for (const n of ['L', 'R']) { w['o' + n] += 8 * k; w['t' + n] += 8 * k; w['g' + n] = lerp(w['g' + n], 46, k) } w.ny += Math.sin(p * .9) * 22 * k },
    // one hand clears the way, the other one keeps the jacket shut
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [44 + r * 5, 16, -20, 48, -14, 6], k); limb(w, 'R', [18 - r * 3, 12, 58, 96, 8, 40], k); w.sp += 4 * k; w.np -= 5 * k; w.ny += Math.sin(p * 2) * 14 * k },
    habits: [
      // "Copy. Tidak ada apa-apa. Tetap tidak ada apa-apa."
      { len: 4.2, play(q, t, e) { limb(q, 'R', [73, 92, -68, 137, -3, 44], e); q.ny += 20 * e; q.nr -= 7 * e; q.np += 4 * e + Math.max(0, Math.sin(t * 3)) * 3 * e } },
      { len: 3, play(q, t, e) { limb(q, 'R', [18, 14, 57, 88 + Math.sin(t * 5) * 3, 6, 44], e); limb(q, 'L', [18, 14, 57, 88 - Math.sin(t * 5) * 3, 6, 44], e); q.np += 5 * e; q.uL += Math.sin(t * 5) * .8 * e; q.uR -= Math.sin(t * 5) * .8 * e } },
      { len: 3.4, play(q, t, e) { const s = smooth(.2, .7, t); q.ny += lerp(-55, 55, smooth(1.4, 2.1, t)) * s * e; q.cy += lerp(-14, 14, smooth(1.4, 2.1, t)) * s * e } }], wait: [2.4, 6],
  },
}
export const POWER = { anakbuah, bandar, calon, pengawal }
