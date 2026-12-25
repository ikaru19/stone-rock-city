import { lerp, smooth, v3 } from '../util'
import { Frame, J } from './mould'
import { Brush, TAU, tone } from './brush'
import { F, SKIRT, hangSkirt } from './body'
import { flick, limb } from './air'
import { bodyOf } from './mix'
import { headOf, paintHeadOf } from './manes'
import { ARM_L, ARM_R, grip, sling, trunkAt, upright } from './gear'
import { BOOT, EXT, SEAT, buttons, checks, foldAll, inner, legs, neckBand, paintArm, paintCollar, paintInner, paintNeckCloth, paintSeat, paintShoe, paintTop, paintTrousers, pocket, shell, shirtCollar, shoes, sleeves, smalls, standCollar, top, trouserSeat } from './dress'
import { backText, badge, belt, boards, carMirror, caseStrap, chip, drumStick, hipCase, ladder, lanyard, megaphone, radio, shine, slitDrum, tails, tray, underArm } from './kit'
import type { Recipe, Set5 } from './types'

/* ================================================================== *
 *  PETUGAS: people with a uniform. Every uniform is our own: told     *
 *  apart from 15 m by its outline and by two or three big blocks of   *
 *  colour, with pale bands that still show at night.                  *
 * ================================================================== */
const veiled = (n: string) => n === 'hijab' || n === 'bergo' || n.endsWith('Jilbab')
const PALE = '#f3f1e4', BAND = new Frame(F.x2.r, 0, 10, 0, 70)
/** Emblems, drawn by hand: none of them belongs to anybody. r = size. */
type Sign = 'reksa' | 'medis' | 'api' | 'cap' | 'tertib' | 'ronda' | 'jaga'
export function sign(b: Brush, n: Sign, x: number, y: number, r: number, bg: string, ink: string, d = ink) {
  const P = (p: number[], c = ink) => b.poly(p.map((v, i) => (i % 2 ? y : x) + v * r), c); b.oval(x, y, r * 1.12, r * 1.12, d); b.oval(x, y, r, r, bg)
  if (n === 'reksa') { P([-.86, -.34, -.4, .2, -.16, -.04, .22, .5, .86, -.34]); b.oval(x - r * .12, y - r * .5, r * .3, r * .24, d); P([.05, -.32, .62, -.32, .62, -.52, .05, -.52], d) } // a whistle under the mountain
  if (n === 'medis') { b.oval(x - r * .27, y - r * .02, r * .44, r * .56, ink); b.oval(x + r * .27, y - r * .02, r * .44, r * .56, ink); b.oval(x, y + r * .56, r * .16, r * .14, bg); b.mark([x, y + r * .38, x + r * .1, y + r * .82], r * .15, ink, 1, .05, .05); b.mark([x + r * .06, y + r * .64, x + r * .34, y + r * .84, x + r * .6, y + r * .7], r * .3, '#3f8f6a', 1, .3, .3); b.oval(x - r * .4, y + r * .12, r * .1, r * .18, bg, .9) } // the apple of the town, and nothing else
  if (n === 'api') { P([0, .86, .3, .3, .66, .46, .56, -.36, .2, -.76, -.24, -.76, -.58, -.3, -.5, .3, -.24, .1]); P([.02, .2, .28, -.3, .1, -.62, -.14, -.62, -.28, -.26], bg) }
  if (n === 'cap') { P([-.6, -.6, .6, -.6, .6, -.28, .22, -.2, .16, .2, -.16, .2, -.22, -.2, -.6, -.28]); b.oval(x, y + r * .42, r * .28, r * .3, ink) } // a rubber stamp
  if (n === 'tertib') { P([-.62, -.62, .62, -.62, .62, -.4, .4, -.4, .1, .7, -.1, .7, -.4, -.4, -.62, -.4]); P([-.3, -.1, .3, -.1, .22, .2, -.22, .2], bg) } // a road cone
  if (n === 'ronda') { b.oval(x, y, r * .7, r * .7, ink); b.oval(x + r * .3, y + r * .16, r * .58, r * .58, bg); b.oval(x + r * .42, y + r * .1, r * .14, r * .14, ink) }
  if (n === 'jaga') { P([-.8, 0, -.4, .4, .4, .4, .8, 0, .4, -.4, -.4, -.4]); b.oval(x, y, r * .3, r * .3, bg); b.oval(x, y, r * .15, r * .15, ink) } // an eye that never closes
}
const ringed = (b: Brush, w: number, y: number, h: number) => shine(b, -w, y, w, h)

/* ------------------------------------------------------------------ */
const BLUE = '#6f8796', NIGHT = '#2c3947', CREAM = '#ece4cc', AMBER = '#f2a53a'
/** Police: grey-blue with one cream band all the way round, dark trousers, a peaked cap, and a belt that says it all. */
export const polisi: Recipe = {
  label: 'Polisi Reksa Kota', note: 'Selalu datang. Kadang di hari yang sama.', female: false, age: .4, height: [.98, 1.04], ax: .19, head: 'cap', outfit: 'shirt',
  group: 'Petugas', hours: [[0, 24]], places: ['jalan', 'alun-alun', 'terminal', 'kantor', 'pasar'], brave: .95, keeps: [], share: .03,
  mix: { women: .34, years: ['dewasa', 'muda', 'dewasa', 'muda', 'tua'], builds: ['tegap', 'sedang', 'gempal', 'kurus', 'tegap', 'sedang'], men: ['dinas'], ladies: ['dinas', 'dinasJilbab'], sets: [[BLUE, CREAM, NIGHT, AMBER, '#1a1718'], ['#788f9d', CREAM, '#303d4a', AMBER, '#1a1718'], ['#687f90', '#e6dcc0', '#2a3644', '#e89a34', '#241a16'], ['#7f939c', '#efe8d4', '#343f4a', '#f4b04c', '#1a1718'], ['#6b8590', CREAM, '#2b3a44', AMBER, '#2a201a'], ['#748796', '#e9e0c6', '#2e3946', '#ee9e30', '#1a1718']] as Set5[], prints: 2, cuts: 2, glasses: .12, tache: .55, first: { build: 'tegap', years: 'dewasa', face: 'persegi', mane: 'dinas', female: false, skin: '#b07a50', tache: 'walrus', goatee: 0, cut: 0, glasses: false } },
  style: { stride: .95, arms: .8, sway: 1.1, stoop: -2, wide: .03, bounce: .85, toe: 13, crouch: 0 },
  shape(m, q) {
    const { B } = headOf(m, q), veil = veiled(q.mane), long = veil || q.cut === 1; top(m, B, { hem: .965, ease: .014, belt: .012 }); if (!veil) shirtCollar(m, B, .96); sleeves(m, B, { to: long ? .872 : 1.16, ease: long ? .018 : .024, end: 'open', watch: long ? undefined : 7 }); trouserSeat(m, B, .008, .985); legs(m, B, { loose: .06 }); shoes(m, 'boot', B, 1.04)
    boards(m, B, 8); radio(m, B, 1, 7); belt(m, B, 1, { y: .982, h: .022, e: .022, k: 9, bits: [[1, .3, .034, .04, .022, 7], [1, .62, .03, .062, .024, 7], [-1, .34, .044, .034, .02, 7], [-1, .66, .02, .085, .018, 1]] })
  },
  folds: c => foldAll(c, { w: 101, loose: .7, squeeze: .9, pile: .8, cuff: 90 }), drape: q => String(veiled(q.mane) || q.cut === 1),
  paint(b, q, cl) {
    const A = q.a, C = q.b, D = q.d, veil = veiled(q.mane), long = veil || q.cut === 1, dk = tone(q.c, -.2); paintHeadOf(b, q, { hat: q.c, hat2: C, weave: 'dinas', veil: dk, mark: (b, x, y) => { b.oval(x, y - 1.1, .62, .66, D); b.oval(x, y - 1.1, .44, .48, q.c); b.poly([x - .36, y - 1.3, x - .1, y - 1, x + .1, y - .82, x + .36, y - 1.3], C) } })
    paintTop(b, A, cl, { light: .24, over: () => { buttons(b, A, 104, 142, 5, C); for (const s of [1, -1]) pocket(b, A, s * 14, 137, 13, 11, true); shine(b, -58, 117.4, 58, 7.6, C, tone(C, -.14)); b.box(-58, 114.8, 58, 117.2, D); badge(b, -14, 140.6, 11, dk, C); backText(b, 'REKSA KOTA', 121.3, 6, dk); sign(b, 'reksa', -58, 137, 6.4, dk, C, D); sign(b, 'reksa', 58, 137, 6.4, dk, C, D) } })
    paintArm(b, A, cl, { ...(long ? { cuff: tone(A, -.14), cuffAt: 89.6 } : { hem: 116, skin: q.skin }), over: () => { shine(b, -17, 119.4, 17, 5.6, C, tone(C, -.14)); b.box(-17, 117.2, 17, 119.2, D); sign(b, 'reksa', 0, 133.6, 4.6, dk, C, D) } }); if (!veil) paintCollar(b, A, { edge: C })
    paintTrousers(b, q.c, cl, { stripe: C, crease: true, wear: .15 }); paintSeat(b, q.c, cl, { wear: .15 }, SEAT); paintShoe(b, q.shoe, '#0e0c0d', { hs: 2.8, boot: true, laces: '#3a3636', toe: tone(q.shoe, .16) }); smalls(b, { band: C, strap: '#c9ccc4' }, [D, '#c9ccc4'])
  },
  air: {
    base(q, t, k) { q.cp -= 3; q.np += 1; q.sp -= 2; limb(q, 'L', [2, 31, 54, 79, 8, 44], k); limb(q, 'R', [-5, 14, 18, 26, 0, 40], k); const r = Math.max(0, Math.sin(t * .9)); q.py += r * .012 * k; q.hp += r * 2 * k; q.ny += Math.sin(t * .42) * 16 * k },
    walk(w, p, k) { w.cp -= 3 * k; w.np += 2 * k; limb(w, 'L', [2 + Math.sin(p * TAU) * 2, 31, 54, 79, 8, 44], k * .85); w.oR += 9 * k; w.tR += 10 * k; w.ny += Math.sin(p * .8) * 20 * k },
    // one hand keeps the cap where it belongs
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [97, -8, 22, 114, 1, 20], k); w.sp += 2 * k; w.np -= 4 * k; w.oR += 10 * k; w.cr += r * 2 * k },
    habits: [
      // whistle and hand: stop. The motorbike does not stop.
      { len: 3.6, play(q, t, e) { limb(q, 'R', [57, 16, 32, 131, -5, 46], e); limb(q, 'L', [57, 66 + Math.sin(t * 2) * 3, 4, 58, -40, 2], e); q.np -= 3 * e; q.ny += 14 * e; q.cy += 8 * e } },
      { len: 2.6, play(q, t, e) { limb(q, 'R', [64, 96, -76, 127, 3, 4], smooth(.1, .5, t) * e); q.np -= 4 * e; q.cp -= 3 * e } },
      { len: 3.4, play(q, t, e) { limb(q, 'R', [2, 31, 54, 79, 8, 44], e); const r = Math.sin(t * 2.6); q.py += Math.max(0, r) * .018 * e; q.hp += r * 3 * e; q.np += 4 * e } }], wait: [1.8, 4.6],
  },
}

const CASE = new Frame(F.sq.r, 0, 100, 0, 60)
/** Ambulance crew: ivory from neck to ankle, coral shoulders and shins, a hard case on the hip. */
export const medis: Recipe = {
  label: 'Petugas ambulans', note: 'Sirene sudah bunyi. Mobil di depan masih berpikir.', female: false, age: .32, height: [.95, 1.01], ax: .182, head: 'short', outfit: 'jacket',
  group: 'Petugas', hours: [[0, 24]], places: ['jalan', 'kantor', 'terminal', 'wisata'], brave: .8, keeps: [], share: .02,
  mix: { women: .5, years: ['muda', 'dewasa', 'muda', 'dewasa'], builds: ['sedang', 'kurus', 'tegap', 'sedang', 'gempal'], men: ['cepak', 'topi', 'belah', 'ikal', 'botak'], ladies: ['kuncir', 'hijab', 'topiJilbab', 'cepol', 'hijab'], sets: [['#f1ead8', '#e8604c', '#f1ead8', '#2f5f66', '#3a3436'], ['#ece3cd', '#e2563f', '#ece3cd', '#3a4a66', '#2f2c2e'], ['#f4eee0', '#ee6d58', '#f4eee0', '#2f5f66', '#4a3a34'], ['#e9e2d2', '#d9553f', '#e9e2d2', '#4a4650', '#2f2c2e'], ['#f3ead2', '#ea6448', '#f3ead2', '#2c5a78', '#3a3436'], ['#efe8dc', '#e55a4c', '#efe8dc', '#3f5a4a', '#5a4a3e']], prints: 2, cuts: 2, glasses: .2, tache: .2, first: { build: 'sedang', years: 'muda', face: 'lembut', mane: 'kuncir', female: true, skin: '#c08a60', hair: '#1d1512', cut: 0 } },
  style: { stride: 1.1, arms: .9, sway: .85, stoop: 4, wide: .01, bounce: .9, toe: 7, crouch: 0 }, extra: [[J.Hips, .16, 1.0, -.02]], gear: [{ name: 'tas medis', bones: [0], hand: '' }],
  shape(m, q) {
    const { B } = headOf(m, q), veil = veiled(q.mane); top(m, B, { hem: .885, ease: .022, belt: .012, up: 1 }); if (!veil) standCollar(m, B, .046); sleeves(m, B, { to: q.cut && !veil ? 1.06 : .872, ease: .02, end: q.cut && !veil ? 'roll' : 'rib', watch: 7 }); trouserSeat(m, B, .008, 0); legs(m, B, { loose: .16 }); shoes(m, 'boot', B, 1); caseStrap(m, B, 1, 6); hipCase(m, B, 0, 1, v3(.068, .115, .155), CASE)
  },
  folds: c => foldAll(c, { w: 101, loose: .85, squeeze: .9, pile: 1, cuff: 91 }), drape: q => String(q.cut && !veiled(q.mane)),
  paint(b, q, cl) {
    const A = q.a, C = q.b, D = q.d, veil = veiled(q.mane), roll = q.cut === 1 && !veil; paintHeadOf(b, q, { hat: q.mane.startsWith('topi') ? C : D, hat2: A, veil: D, mark: (b, x, y) => sign(b, 'medis', x, y - .3, .85, A, C) })
    paintTop(b, A, cl, { light: .2, over: () => { b.box(-58, 131, 58, 154, C); b.wash(6, -58, 132, 58, 154, [tone(C, .2), tone(C, -.18)], 12, .4); shine(b, -58, 125, 58, 6, '#fbfaf2', '#c9d2d0'); b.seam([0, 84, 0, 152], tone(A, -.5), 1.5, .8); b.seam([0, 84, 0, 152], '#d8dadc', .7, .9, .9); for (const s of [1, -1]) pocket(b, A, s * 15, 121, 13, 12, true); sign(b, 'medis', 14, 138.6, 4.8, '#fbfaf2', C); backText(b, 'MEDIS', 113, 12, C); b.box(-58, 98.6, 58, 102, tone(C, -.1)); b.box(-3, 98, 3, 102.6, '#d8dad4') } })
    paintArm(b, A, cl, { ...(roll ? { hem: 107, skin: q.skin } : { cuff: C, cuffAt: 90.4 }), over: () => { b.box(-17, 126, 17, 149, C); b.wash(4, -17, 126, 17, 148, [tone(C, .2), tone(C, -.2)], 9, .4); shine(b, -17, 120, 17, 6, '#fbfaf2', '#c9d2d0'); sign(b, 'medis', 0, 135, 4.4, '#fbfaf2', C) } }); if (!veil) paintCollar(b, C, { edge: A })
    paintTrousers(b, q.c, cl, { wear: .1, over: () => { b.box(-27, 0, 27, 33, C); b.wash(6, -27, 4, 27, 32, [tone(C, .2), tone(C, -.25)], 9, .5); shine(b, -27, 33, 27, 6.4, '#fbfaf2', '#c9d2d0'); pocket(b, A, -13, 71, 12, 14, true) } }); paintSeat(b, q.c, cl, { wear: .1 }, SEAT); paintShoe(b, q.shoe, '#e8e2d4', { hs: 3, boot: true, laces: C })
    b.on(CASE, C, () => { b.wash(6, 0, 0, 100, 60, [tone(C, .2), tone(C, -.25)], 22, .4); shine(b, 0, 12, 100, 7, '#fbfaf2', '#c9d2d0'); b.box(0, 46, 100, 49, tone(C, -.55)); b.box(12, 44, 18, 51, '#d8dad4'); b.box(52, 44, 58, 51, '#d8dad4'); b.box(84, 44, 90, 51, '#d8dad4'); sign(b, 'medis', 68, 32, 11.4, '#fbfaf2', C); sign(b, 'medis', 14, 32, 9, '#fbfaf2', C); b.fade(0, 0, 100, 10, tone(C, -.7), .7, 0) }); smalls(b, { strap: D })
  },
  hang(b, x, swing) { x[0].rotation.set(Math.abs(swing) * .5, 0, swing * .35) },
  air: {
    base(q, t, k) { q.sp += 1; limb(q, 'L', [-12, 27, 12, 28, 0, 40], k); limb(q, 'R', [6, 33, 37, 128, 8, 60], k); q.ny += Math.sin(t * .6) * 10 * k },
    walk(w, p, k) { limb(w, 'L', [-10 + Math.sin(p * TAU) * 3, 27, 12, 30, 0, 40], k); w.sp += 3 * k; w.np -= 3 * k; w.eR += 26 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [-12 + r * 4, 30, 14, 40, 0, 56], k); w.sp += 6 * k; w.np -= 8 * k; w.aR *= 1 + .15 * k; w.eR += 8 * k },
    habits: [
      // counts a pulse. It is her own.
      { len: 4, play(q, t, e) { limb(q, 'L', [30, 18, 50, 62, 6, 20], e); limb(q, 'R', [32, 23, 58, 55, -12, 54], e); q.np += 18 * e + Math.max(0, Math.sin(t * 7)) * 2 * e; q.ny += 6 * e } },
      { len: 3.2, play(q, t, e) { q.sp += 26 * e; q.np -= 12 * e; q.hp += 6 * e; limb(q, 'R', [40, 10, 8, 30, -10, 10], e); limb(q, 'L', [34, 8, 10, 34 + Math.sin(t * 5) * 8, -6, 20], e) } },
      { len: 3, play(q, t, e) { limb(q, 'L', [15, 31, 17, 145, -7, 66], e); q.nr -= 6 * e; q.ny -= 10 * e } }], wait: [1.6, 4],
  },
}

const PLATE = new Frame(EXT.r, 0, 100, 0, 18)
/** Nurse: soft lavender, a printed cap that covers every hair, white clogs, a tray that never tips. */
export const perawat: Recipe = {
  label: 'Perawat', note: 'Tahu semua rahasia Steenberg. Tidak bilang siapa-siapa.', female: true, age: .36, height: [.93, .99], ax: .174, head: 'short', outfit: 'tee',
  group: 'Petugas', hours: [[5, 23]], places: ['kantor', 'jalan', 'kafe', 'taman'], brave: .55, keeps: [], share: .025,
  mix: { women: .65, years: ['muda', 'dewasa', 'dewasa', 'muda', 'tua'], builds: ['sedang', 'kurus', 'gempal', 'sedang', 'kurus'], men: ['bedah', 'bedah', 'cepak'], ladies: ['bedah', 'hijab', 'bedah', 'hijab', 'cepol'], sets: [['#a795cf', '#f6f0e2', '#a795cf', '#f2b84c', '#f4f1ea'], ['#9d8ac6', '#f3e6dc', '#9d8ac6', '#e88a9a', '#efeade'], ['#b0a0d4', '#eef2ea', '#b0a0d4', '#7fc4a8', '#f4f1ea'], ['#a08fc4', '#f4ead2', '#a08fc4', '#f08a5c', '#e6e2d6'], ['#ab98d2', '#f0eaf4', '#ab98d2', '#6fb4d0', '#f4f1ea'], ['#a392c8', '#f6eedc', '#a392c8', '#ee7a7a', '#efe9da']], prints: 3, cuts: 2, glasses: .3, tache: .3, first: { build: 'sedang', years: 'dewasa', face: 'manis', mane: 'bedah', female: true, skin: '#c99468', hair: '#241a16', print: 0, cut: 0, glasses: false } },
  style: { stride: .82, arms: .6, sway: .9, stoop: 0, wide: -.004, bounce: .6, toe: 6, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), 1); return [[J.HaL, g.x, g.y, g.z]] }, gear: [{ name: 'nampan', bones: [0], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }), veil = veiled(q.mane), warm = q.cut === 1; if (warm) { inner(m, B, .8, .006); shell(m, B, { hem: .84, ease: .026, open: [[.84, .11], [1.02, .08], [1.2, .07], [1.36, .075], [1.46, .06]] }) } else top(m, B, { hem: .8, ease: .028, flare: .008 })
    sleeves(m, B, { to: warm || veil ? (warm ? .95 : .872) : 1.16, ease: warm ? .03 : .026, end: warm ? 'open' : veil ? 'rib' : 'open', watch: 7 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .24, to: .07 }); shoes(m, 'sneaker', B, 1.02); if (!veil) neckBand(m, B, .01, warm ? 8 : 3); tray(m, B, 0, 1, PLATE, 2, 9, 10)
  },
  folds: c => foldAll(c, { w: 98, loose: .95, pile: 1.2, cuff: 92 }), drape: q => (veiled(q.mane) ? 'a' : 'b') + q.cut,
  paint(b, q, cl) {
    const A = q.a, C = q.b, D = q.d, veil = veiled(q.mane), warm = q.cut === 1, W = tone(C, -.04); paintHeadOf(b, q, { hat: q.mane === 'hijab' ? tone(A, -.18) : C, hat2: q.print === 1 ? A : D, weave: q.mane === 'hijab' ? 'polos' : q.print === 2 ? 'kotak' : 'bunga' })
    const vee = (x0: string) => { if (!veil) { b.poly([-8.4, 154, -6.4, 142, 0, 132, 6.4, 142, 8.4, 154], q.skin); b.fade(-8, 154, 8, 138, tone(q.skin, -.4), .5, 0) } b.seam([-8.6, 154, -6.8, 142, 0, 131.4, 6.8, 142, 8.6, 154], x0, 2.2, 1); b.seam([-9.8, 152, -7.8, 141, 0, 129.8, 7.8, 141, 9.8, 152], tone(A, -.5), .4, .7) }, card = (x: number, y: number) => { b.box(x - 4, y - 5.6, x + 4, y + 5.6, '#fbf8ee'); b.box(x - 4, y + 3, x + 4, y + 5.6, D); b.oval(x, y + .2, 1.6, 1.9, q.skin); b.box(x - 2.8, y - 4.2, x + 2.8, y - 3.2, '#8a8494') }
    if (warm) { paintTop(b, W, cl, { light: .16, over: () => { for (let x = -57; x < 58; x += 2.6) b.seam([x, 80, x, 152], tone(W, -.25), .4, .35); b.box(-58, 78, 58, 86, tone(W, -.12)); card(17, 128); sign(b, 'medis', -58, 126, 7, A, W); sign(b, 'medis', 58, 126, 7, A, W); for (const s of [1, -1]) { b.box(s * 7, 80, s * 10, 154, tone(W, -.12)); pocket(b, W, s * 21, 104, 13, 13) } } }); paintInner(b, A, cl, { over: () => { if (!veil) vee(D); b.box(-22, 105, 22, 106, tone(A, -.4), .5) } }) }
    else paintTop(b, A, cl, { light: .16, over: () => { vee(D); card(16, 128); for (const s of [1, -1]) pocket(b, A, s * 17, 102, 17, 16); b.box(-58, 80, 58, 82.6, D); b.poly([-20, 102, -18.6, 102, -18.6, 109, -20, 109], '#3a6fb0'); b.poly([-17.4, 102, -16, 102, -16, 108, -17.4, 108], '#d8484a'); sign(b, 'medis', -58, 130, 7, C, A); sign(b, 'medis', 58, 130, 7, C, A) } })
    paintArm(b, warm ? W : A, cl, warm ? { hem: 96, skin: q.skin, over: () => { for (let x = -16; x < 17; x += 2.6) b.seam([x, 96, x, 146], tone(W, -.25), .4, .35) } } : veil ? { over: () => { const K = tone(A, -.18); b.box(-17, 82, 17, 116, K); b.wash(4, -17, 84, 17, 114, [tone(K, .2), tone(K, -.25)], 7, .4); for (const s of [1, -1]) b.fade(s * 17, 82, s * 8, 116, tone(K, -.7), .6, 0, true); b.fade(-17, 116, 17, 110, tone(K, -.7), .8, 0); b.box(-17, 115.6, 17, 118, D) } } : { hem: 116, skin: q.skin, over: () => b.box(-17, 116, 17, 118.4, D) })
    paintTrousers(b, q.c, cl, { wear: .1, stripe: tone(A, .24) }); paintSeat(b, q.c, cl, { wear: .1 }, SEAT); paintShoe(b, q.shoe, '#dcd8cc', { hs: 3.4, band: D }); b.on(PLATE, '#c9d0d2', () => { b.wash(5, 0, 0, 100, 18, ['#eef2f2', '#8f999c'], 14, .5); b.oval(50, 9, 40, 7, '#dfe5e6'); b.oval(34, 10, 12, 3, '#f8f8f2') }); smalls(b, { band: D, cloth: '#faf8f0', strap: '#d8d4c8' }, [A, '#c9702c', '#f4f0e4'])
  },
  hang(b, x, swing) { upright(b, x[0], ARM_L, 0, swing * .12) },
  air: {
    base(q, t, k, h) { q.np += 2; limb(q, 'L', [4, 10, 7, 83, 1, 6], h.L); limb(q, 'R', [-7, 20, 46, 78, 15, 40], k); q.px *= .6 },
    // the feet hurry, the tray does not know
    walk(w, p, k, h) { limb(w, 'L', [4, 10, 7, 83, 1, 6], k * h.L); w.py *= 1 - .7 * k; w.eR += 14 * k; w.np += 2 * k; w.cy *= 1 - .5 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [26 + r * 3, 16, 6, 92, 1, 8], k * h.L); w.cy *= 1 - .6 * k; w.sp -= 2 * k; w.oR += 8 * k },
    habits: [
      { len: 3.6, play(q, t, e, h) { const s = flick(t % 1.2, .3, .8); limb(q, 'R', [30 - s * 4, -2, 40, 78 + s * 6, 8, 50], e * h.L); limb(q, 'R', [21, -6, 69, 23, 3, 30], e * (1 - h.L)); q.np += 20 * e; q.ny += 8 * e } },
      // "Sudah makan?"
      { len: 3, play(q, t, e) { limb(q, 'R', [58, 65, -25, 131 + Math.sin(t * 9) * 3, -14, 14], e); q.nr += 6 * e; q.sp += 4 * e; q.np -= 3 * e } },
      { len: 3.4, play(q, t, e) { limb(q, 'R', [52, 24, 34, 142, 0, 36], e); q.nr += Math.sin(t * 2.2) * 12 * e; q.np += 6 * e; q.uR += 1.2 * e } }], wait: [1.6, 4.2],
  },
}

const [ex0, ey0, ex1, ey1] = EXT.r, SKIRTS = new Frame([ex0, ey0, ex1, ey1], -58, 58, 60, 92)
/** Firefighter: long saffron coat, dark red helmet, bands that light up, and a ladder for the cat. */
export const damkar: Recipe = {
  label: 'Pemadam', note: 'Kucing di pohon, ular di dapur, cincin di jari. Api: jarang.', female: false, age: .36, height: [.98, 1.04], ax: .192, head: 'cap', outfit: 'jacket',
  group: 'Petugas', hours: [[0, 24]], places: ['jalan', 'kampung', 'pasar', 'kantor'], brave: .95, keeps: [], share: .02,
  mix: { women: .25, years: ['muda', 'dewasa', 'dewasa', 'muda'], builds: ['tegap', 'sedang', 'tegap', 'gempal', 'sedang'], men: ['pemadam'], ladies: ['pemadam', 'pemadamJilbab'], sets: [['#e2a63a', '#9c2b2c', '#dca038', '#33303a', '#2a2626'], ['#d89c36', '#8f2a30', '#d29632', '#33303a', '#2a2626'], ['#e8b04a', '#a63430', '#e2a944', '#3a343a', '#332c28'], ['#cf9638', '#8a2a2a', '#c99034', '#2f2e38', '#2a2626'], ['#e0a848', '#a8382c', '#daa242', '#3a3436', '#241f20'], ['#d9a240', '#932c34', '#d39c3a', '#302c34', '#332c28']], prints: 1, cuts: 1, glasses: .05, tache: .6, first: { build: 'tegap', years: 'dewasa', face: 'bulat', mane: 'pemadam', female: false, skin: '#a86f48', hair: '#1f1713', tache: 'walrus', goatee: 0, cut: 0 } },
  style: { stride: .96, arms: .8, sway: 1.15, stoop: 1, wide: .034, bounce: 1.05, toe: 11, crouch: 0 }, extra: [...SKIRT, [J.Chest, -.19, 1.47, 0]], gear: [{ name: 'tangga', bones: [6], hand: 'R', if: q => q.v % 3 === 0 }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .9, ease: .034, belt: .008, up: 1 }); if (!veiled(q.mane)) standCollar(m, B, .056); sleeves(m, B, { to: .885, ease: .032, end: 'open' }); tails(m, B, { from: .915, to: .68, ease: .036, flare: .03, f: SKIRTS, n: 2 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .2, to: .12 }); shoes(m, 'boot', B, 1.1); belt(m, B, 9, { y: .985, h: .022, e: .036, k: 10 }); if (q.v % 3 === 0) ladder(m, 6, -B.ax - .03, 1.468, 8, 8, .74, .3); else sling(m, B, 1, BAND, trunkAt, .038, .024)
  },
  folds: c => foldAll(c, { w: 100, loose: 1.1, squeeze: .8, pile: 1.2, cuff: 91 }),
  paint(b, q, cl) {
    const A = q.a, R = q.b, K = q.d, T = (t: number) => tone(A, t); paintHeadOf(b, q, { hat: R, hat2: PALE, veil: K, mark: b => b.box(0, .2, 12, .72, '#f2d24a') })
    paintTop(b, A, cl, { light: .26, over: () => { b.box(-58, 143, 58, 154, R); for (const y of [122, 105]) { b.box(-58, y - 1.4, 58, y + 7.4, R); ringed(b, 58, y, 6) } b.box(-3, 88, 3, 153, T(-.28)); for (const y of [100, 117, 134]) { b.box(-5, y, 5, y + 3.4, '#3a3638'); b.box(-1.6, y - .4, 1.6, y + 3.8, '#c9ccc4') } if (q.v % 3 === 0) backText(b, 'DAMKAR', 136.4, 8.6, tone(R, -.3)); sign(b, 'api', 15, 136, 5, '#f7e6b8', R) } })
    b.on(SKIRTS, A, () => { b.wash(9, -58, 60, 58, 92, [T(.2), T(-.22)], 13, .4); for (const [x, d] of [[-50, 1], [-38, -1], [-20, 1], [20, -1], [38, 1], [50, -1]]) b.haze([x, 92, x + d, 78, x + d * 2, 62], 3, T(-.55), .5); b.box(-58, 68, 58, 78, R); ringed(b, 58, 69.6, 6.6); b.box(-58, 66, 58, 68, T(-.3)); b.box(-2, 66, 2, 92, T(-.3)); if (q.v % 3) backText(b, 'DAMKAR', 84, 9, tone(R, -.3)); for (const s of [1, -1]) { b.box(s * 19, 81, s * 37, 91, T(.08)); b.seam([s * 19, 90.6, s * 37, 90.6], T(-.6), .6, .8) } })
    paintArm(b, A, cl, { cuff: K, cuffAt: 91, over: () => { b.box(-17, 98.6, 17, 107.4, R); ringed(b, 17, 100, 6); b.box(-17, 142, 17, 149, R); sign(b, 'api', 0, 130, 4.6, '#f7e6b8', R) } }); if (!veiled(q.mane)) paintCollar(b, K, { edge: R })
    paintTrousers(b, q.c, cl, { wear: .2, dust: 0, over: () => { b.box(-27, 24.6, 27, 34.4, R); ringed(b, 27, 26, 7); b.poly([-7, 58, 7, 58, 6, 42, -6, 42], K, .85); b.wash(6, -26, 12, 26, 26, ['#4a3a30'], 7, .5) } }); paintSeat(b, q.c, cl, {}, SEAT); paintShoe(b, q.shoe, '#d8b040', { hs: 2.8, boot: true, toe: '#4a4444' }); b.on(BAND, '#efe6cf', () => { b.wash(6, 0, 0, 10, 70, ['#ffffff', '#cfc3a4'], 5, .5); b.box(0, 0, 1.4, 70, R); b.box(8.6, 0, 10, 70, R); for (let y = 1; y < 70; y += 1.6) b.seam([1.4, y, 8.6, y + .5], '#bdb08e', .3, .5); for (const y of [3, 64]) { b.box(0, y, 10, y + 5, '#c9a24e'); b.box(0, y + 2, 10, y + 2.8, '#7a5a20') } }); smalls(b, { tie: '#f2d24a', claw: '#f7e6b8', strap: '#3a3638' }, ['#c3c9ca', R, '#d8dad4'])
  },
  hang(b, x, swing) { hangSkirt(b, x); x[6].rotation.set(swing * .1, 0, 0) },
  air: {
    base(q, t, k, h) { limb(q, 'R', [29, 26, -10, 123, -8, 58], h.R); q.cr += 2 * h.R; q.nr -= 3 * h.R; limb(q, 'L', [-12, 40, 66, 92, -8, 40], k); limb(q, 'R', [-5, 14, 18, 26, 0, 40], k * (1 - h.R)) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [29 + r * 1.5, 26, -10, 123, -8, 58], k * h.R); w.oL += 11 * k; w.tL += 10 * k; w.gL = lerp(w.gL, 50, k); w.cy *= 1 - .4 * k * h.R },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [29 + r * 1.5, 26, -10, 123, -8, 62], k * h.R); w.oL += 14 * k; w.cy *= 1 - .6 * k * h.R; w.sp += 1 * k; w.np -= 2 * k; w.py -= .008 * k },
    habits: [
      // "Pus. Pus. Ayo turun."
      { len: 4.4, play(q, t, e) { q.np -= 26 * e; q.cp -= 5 * e; q.ny += 12 * e; const s = Math.sin(t * 9) * 8; limb(q, 'L', [120, 14, -10, 38, 0, 40 + s], e) } },
      { len: 3, play(q, t, e) { limb(q, 'L', [97, -8, 22, 116, 1, 20], e); q.np += 8 * e; q.nr += Math.sin(t * 4) * 4 * e } },
      { len: 3.4, play(q, t, e) { limb(q, 'L', [17, 8, 25, 114, 0, 30], e); q.np += 12 * e; q.ny += 12 * e; q.uL += Math.sin(t * 2.4) * 1 * e } }], wait: [1.8, 4.6],
  },
}

const FOLDER = new Frame(F.sq.r, 0, 100, 0, 60), NAME = new Frame([ex0, ey0, ex0 + 36, ey1], 0, 10, 0, 12)
/** Civil servant: the pressed two-piece in teal, four pockets, one folder that has to go to another counter. */
export const pns: Recipe = {
  label: 'Pegawai negeri', note: 'Loket satu mengirim ke loket dua. Loket dua sedang istirahat.', female: false, age: .55, height: [.94, 1], ax: .18, head: 'cap', outfit: 'shirt',
  group: 'Petugas', hours: [[6, 17]], places: ['kantor', 'jalan', 'pasar', 'kafe', 'kampung'], brave: .2, keeps: [], share: .045,
  mix: { women: .5, years: ['dewasa', 'tua', 'dewasa', 'muda', 'dewasa'], builds: ['sedang', 'gempal', 'kurus', 'gempal', 'sedang'], men: ['sisir', 'peci', 'botak', 'peci', 'belah'], ladies: ['hijab', 'bergo', 'sanggul', 'hijab', 'bob'], sets: [['#86b29c', '#e8a24a', '#86b29c', '#d8543f', '#2a211d'], ['#8eb7a0', '#c9566a', '#8eb7a0', '#e8b23f', '#3a2a22'], ['#7ca995', '#e0c070', '#7ca995', '#3f5a8a', '#241d1a'], ['#93baa6', '#7a5fa0', '#93baa6', '#d8703f', '#2a211d'], ['#82ac93', '#d8705a', '#82ac93', '#f0c04c', '#4a3226'], ['#8ab3a4', '#5a7fb0', '#8ab3a4', '#c8455a', '#2f2622']], prints: 3, cuts: 2, glasses: .55, tache: .4, first: { build: 'sedang', years: 'dewasa', face: 'lonjong', mane: 'sisir', female: false, skin: '#c69068', hair: '#2a2321', glasses: true, tache: 'thin', print: 0, cut: 0 } },
  style: { stride: .8, arms: .7, sway: .9, stoop: 2, wide: 0, bounce: .7, toe: 10, crouch: 0 }, extra: [[J.Chest, .18, 1.05, .12]], gear: [{ name: 'map', bones: [0], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }), veil = veiled(q.mane), long = veil || q.cut === 1; top(m, B, { hem: .81, ease: .024, belt: .008 }); if (!veil) shirtCollar(m, B, 1.15); sleeves(m, B, { to: long ? .872 : 1.13, ease: .022, end: 'open', watch: long ? undefined : 6 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .08 }); shoes(m, q.female ? 'flat' : 'boot', B, .98)
    lanyard(m, B, 9, NAME, veil ? 1.1 : 1.17, veil ? .05 : .036, 1.1); underArm(m, B, 0, v3(.013, .125, .165), FOLDER, { x: B.ax - .008 })
  },
  folds: c => foldAll(c, { w: 99, loose: .7, squeeze: .7, pile: .7, cuff: 90 }), drape: q => String(veiled(q.mane) || q.cut === 1),
  paint(b, q, cl) {
    const A = q.a, D = q.d, T = (t: number) => tone(A, t), veil = veiled(q.mane), long = veil || q.cut === 1, dk = T(-.5); paintHeadOf(b, q, { hat: veil ? (q.print === 1 ? '#f0e8d2' : dk) : '#25262d', hat2: '#34353f' })
    paintTop(b, A, cl, { light: .2, over: () => { buttons(b, A, 88, 138, 5, '#f4efdc'); for (const s of [1, -1]) { pocket(b, A, s * 15, 134, 14, 13, true); pocket(b, A, s * 17, 101, 17, 16, true) } badge(b, -15, 138, 12, '#2f3a40', '#f4efdc'); sign(b, 'cap', 15, 141, 3.6, '#f4efdc', dk); b.box(-58, 112, 58, 115.6, T(.14)); b.seam([-58, 112, 58, 112], T(-.55), .5, .8); b.seam([-58, 115.6, 58, 115.6], T(-.55), .5, .8); b.box(10, 125, 11.4, 137, '#c8402f'); b.box(12.4, 125, 13.8, 136, '#2f4a8a'); for (const s of [1, -1]) { b.poly([s * 58, 112, s * 55, 80, s * 58, 80], T(-.5), .7); sign(b, 'cap', s * 58, 131, 6.4, '#f4efdc', dk) } } })
    paintArm(b, A, cl, { ...(long ? { cuff: T(-.12), cuffAt: 89.4 } : { hem: 113, skin: q.skin }), over: () => { b.box(-6, 139, 6, 147, T(.16)); b.seam([-6, 139, 6, 139], T(-.5), .5, .8); sign(b, 'cap', 0, 129.6, 4.2, '#f4efdc', dk) } }); if (!veil) paintCollar(b, T(.06)); paintTrousers(b, q.c, cl, { crease: true, wear: .12 }); paintSeat(b, q.c, cl, { wear: .3 }, SEAT); paintShoe(b, q.shoe, '#151110', { hs: q.female ? 1.6 : 2.2, boot: true, toe: tone(q.shoe, .2) })
    b.on(FOLDER, q.b, () => { b.wash(5, 0, 0, 100, 60, [tone(q.b, .2), tone(q.b, -.2)], 20, .4); b.box(0, 52, 100, 60, '#f6f0de'); for (let i = 0; i < 5; i++) b.seam([0, 53 + i * 1.5, 100, 53 + i * 1.5], '#b8ae98', .5, .8); b.box(24, 20, 76, 40, '#f8f3e4'); b.text(q.print === 1 ? 'MAP' : 'SEGERA', 50, 33, q.print === 1 ? 11 : 9, '#4a4038'); b.text(q.print === 1 ? 'HILANG' : '2019', 50, 24.4, 7, '#c8402f') }); b.on(NAME, '#fbf7ea', () => { b.box(0, 9, 10, 12, D); b.oval(5, 6, 2, 2.3, q.skin); b.box(1.4, 1.2, 8.6, 2.4, '#8a8478') }); smalls(b, { band: T(-.2), strap: '#c9a24e' }, ['#d8d4c4', D])
  },
  hang(b, x, swing) { x[0].rotation.set(0, 0, swing * .06) },
  air: {
    base(q, t, k, h) { q.np += 3; q.cp += 1; limb(q, 'L', [-23, 23, 26, 94, -11, 40], h.L); limb(q, 'R', [-6, 14, 16, 22, 0, 30], k) },
    walk(w, p, k, h) { limb(w, 'L', [-23, 23, 26, 94, -11, 40], k * h.L); w.np += 3 * k; w.cy *= 1 - .3 * k; w.gR += 10 * k },
    // office hours end in two minutes
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [-16, 24, 28, 100, -9, 46], k * h.L); w.sp += 5 * k; w.np -= 6 * k; w.oR += 14 * k; w.eR += 10 * k; w.cr += r * 3 * k },
    habits: [
      // looks for the stamp. It was in this pocket.
      { len: 4, play(q, t, e) { const a = smooth(.4, .9, t) * smooth(2.2, 1.8, t), c = smooth(2, 2.5, t); limb(q, 'R', [20, 16, 55, 112, 8, 24], a * e); limb(q, 'R', [-9, 30, 47, 71, -2, 20], c * e); q.np += 16 * e; q.ny += lerp(8, -14, c) * e } },
      { len: 3, play(q, t, e) { limb(q, 'R', [54, 58, -20, 128, 2, 30], e); q.np += 12 * e; q.nr += 5 * e } },
      { len: 4, play(q, t, e, h) { limb(q, 'L', [22, 14, 52, 104, 4, 40], e * (1 - h.L)); q.np += 10 * e; q.ny += 34 * smooth(.3, .8, t) * e; q.uL += e; q.uR += 1.6 * e; q.nr += Math.sin(t * 1.8) * 4 * e } }], wait: [2, 5.4],
  },
}

const HORN = new Frame(F.sq.r, 0, 100, 0, 60), SHAFT = new Frame(EXT.r, -27, 27, 4, 36)
/** Public order officer: maroon shirt, sand trousers tucked into black boots, a beret, and a megaphone for people one metre away. */
export const tertib: Recipe = {
  label: 'Petugas tertib', note: 'Menertibkan yang sudah tertib dulu. Lebih cepat.', female: false, age: .36, height: [.96, 1.02], ax: .188, head: 'beanie', outfit: 'shirt',
  group: 'Petugas', hours: [[6, 22]], places: ['pasar', 'alun-alun', 'terminal', 'jalan', 'kantor'], brave: .85, keeps: [], share: .025,
  mix: { women: .34, years: ['muda', 'dewasa', 'muda', 'dewasa'], builds: ['sedang', 'tegap', 'gempal', 'kurus', 'tegap'], men: ['baret'], ladies: ['baretJilbab', 'baret'], sets: [['#8c2f3a', '#efe3c4', '#cbb283', '#efe3c4', '#211c1c'], ['#7f2c38', '#ece0c4', '#c4ab7e', '#f0c060', '#211c1c'], ['#96383f', '#f0e6cc', '#d2ba8c', '#efe3c4', '#2a2220'], ['#86333a', '#ebdfc0', '#bfa678', '#efe3c4', '#211c1c'], ['#8a2f42', '#efe3c4', '#cdb588', '#f0c060', '#1c1a1c'], ['#9a4044', '#f2e8d0', '#c8b084', '#efe3c4', '#2a2220']], prints: 2, cuts: 2, glasses: .1, tache: .4, first: { build: 'sedang', years: 'dewasa', face: 'tirus', mane: 'baret', female: false, skin: '#a9714a', tache: 'thin', goatee: 0, cut: 0 } },
  style: { stride: 1.04, arms: 1.1, sway: .75, stoop: -1, wide: .016, bounce: 1.1, toe: 7, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'pengeras suara', bones: [0], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q), veil = veiled(q.mane), long = veil || q.cut === 1; top(m, B, { hem: .965, ease: .014, belt: .012 }); if (!veil) shirtCollar(m, B, .95); sleeves(m, B, { to: long ? .872 : 1.12, ease: .02, end: long ? 'open' : 'roll', watch: 7 }); trouserSeat(m, B, .014, .988); legs(m, B, { to: .31, loose: .5, stop: true }); shoes(m, 'karet', B, 1, SHAFT); megaphone(m, B, 0, HORN, 7)
  },
  folds: c => foldAll(c, { w: 101, loose: .8, squeeze: 1, pile: .6, cuff: 90 }), drape: q => String(veiled(q.mane) || q.cut === 1),
  paint(b, q, cl) {
    const A = q.a, C = q.b, T = (t: number) => tone(A, t), veil = veiled(q.mane), long = veil || q.cut === 1; paintHeadOf(b, q, { hat: tone(q.shoe, .1), hat2: C, veil: q.c, mark: (b, x, y) => { b.box(0, .5, 12, 1, C); b.oval(x + 1.5, y - 1.7, .62, .66, C); b.oval(x + 1.5, y - 1.7, .4, .44, A) } })
    paintTop(b, A, cl, { light: .3, over: () => { buttons(b, A, 104, 142, 5, C); for (const s of [1, -1]) { pocket(b, A, s * 15, 134, 14, 13, true); for (const [w, c] of [[4.6, C], [1.2, T(-.3)]] as const) b.poly([s * 24, 154, s * 30, 100, s * 30 + s * w, 100, s * 24 + s * w, 154], c) } badge(b, -15, 137.6, 12, '#2a2224', C); sign(b, 'tertib', 15, 142, 3.4, C, A); b.box(-58, 118, -36, 134, C); b.box(36, 118, 58, 134, C); backText(b, 'TERTIB', 126, 9.4, A) } })
    paintArm(b, A, cl, { ...(long ? { cuff: T(-.16), cuffAt: 89.4 } : { hem: 112, skin: q.skin }), over: () => { shine(b, -17, 118, 17, 5, C, tone(C, -.16)); sign(b, 'tertib', 0, 132.6, 4.6, C, A) } })
    if (!veil) paintCollar(b, T(.06), { edge: C }); const R = q.shoe; b.on(SHAFT, R, () => { b.haze([-6, 34, -5, 20, -7, 6], 3, tone(R, .5), .6); b.box(-27, 31.8, 27, 36, tone(R, .2)); for (let y = 8; y < 31; y += 3.4) b.mark([-4, y, 4, y + .8], .8, '#6a6260', 1, .05, .05) }); paintTrousers(b, q.c, cl, { wear: .3, over: () => { b.poly([-21, 72, -8, 72, -8, 58, -21, 58], tone(q.c, .1)); b.box(-21.6, 69, -7.4, 73, tone(q.c, -.18)); b.seam([-21, 58, -8, 58], tone(q.c, -.6), .6); b.fade(-27, 30, 27, 40, tone(q.c, -.7), .7, 0) } }); paintSeat(b, q.c, cl, { wear: .3, over: () => { b.box(-58, 94.2, 58, 100, C); b.seam([-58, 94, 58, 94], tone(q.c, -.7), .8, .8); b.box(-4, 94, 4, 100, '#d8b050'); b.box(-2, 95.6, 2, 98.6, '#6a4a20') } }, SEAT); paintShoe(b, R, '#141011', { hs: 2.8, boot: true })
    b.on(HORN, '#f3ecd8', () => { b.wash(5, 0, 0, 100, 60, ['#ffffff', '#c9bfa4'], 20, .5); b.box(0, 40, 100, 48, A); b.box(0, 0, 100, 8, '#2b282a'); b.fade(0, 8, 100, 20, '#6a604c', .5, 0) }); smalls(b, { strap: '#c9ccc4' }, [C, T(.06), '#d8b050'])
  },
  air: {
    base(q, t, k, h) { q.cp -= 3; q.np -= 2; limb(q, 'R', [2, 14, 16, 34, 0, 74], h.R); limb(q, 'R', [-21, 22, 99, 80, -2, 46], k * (1 - h.R)); limb(q, 'L', [-12, 40, 66, 92, -8, 40], k); q.ny += Math.sin(t * .8) * 18 * k },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); w.cp -= 3 * k; limb(w, 'R', [r * 10, 14, 16, 34, 0, 74], k * h.R); w.aL *= 1 + .3 * k; w.gL = lerp(w.gL, 60, k); w.eL -= 4 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [44 + r * 4, 46, 6, 118, -14, 76], k * h.R); w.sp += 2 * k; w.np -= 4 * k; w.gL = lerp(w.gL, 60, k) },
    habits: [
      // "Mohon tertib." The square is empty.
      { len: 4.6, play(q, t, e, h) { limb(q, 'R', [50, 49, 9, 120, -16, 76], e * h.R); limb(q, 'R', [33, 20, 24, 120, 0, 10], e * (1 - h.R)); q.ny += Math.sin(t * 1.2) * 24 * e; q.cp -= 3 * e; const s = Math.sin(t * 5) * 9; limb(q, 'L', [54, 36, -8, 40 + s, 0, 6], e * smooth(1.2, 1.7, t)) } },
      { len: 3, play(q, t, e, h) { q.np += 10 * e; limb(q, 'R', [22, -2, 46, 82, 0, 74], e * h.R); const s = Math.max(0, Math.sin(t * 7)); limb(q, 'L', [24, 14, 54, 86 - s * 9, 8, 24], e) } },
      { len: 3.2, play(q, t, e) { limb(q, 'L', [97, -8, 22, 114, 1, 14], e); q.nr -= 5 * e; q.np -= 2 * e } }], wait: [1.4, 3.8],
  },
}

const DRUM = new Frame(F.sq.r, 0, 100, 0, 40)
/** Neighbourhood guard: a uniform that was red once, father's helmet, a sarong against the cold, and a drum that wakes everybody to say all is quiet. */
export const ronda: Recipe = {
  label: 'Penjaga kampung', note: 'Aman terkendali. Kopinya habis.', female: false, age: .62, height: [.93, .99], ax: .178, head: 'cap', outfit: 'shirt',
  group: 'Petugas', hours: [[18, 6]], places: ['kampung', 'jalan', 'pasar'], brave: .6, keeps: [], share: .03,
  mix: { women: 0, years: ['tua', 'dewasa', 'tua', 'dewasa', 'muda'], builds: ['ringkih', 'gempal', 'kurus', 'sedang', 'ringkih', 'gempal'], men: ['ronda'], sets: [['#cf8f86', '#4a6a8a', '#46553f', '#f0e2c0', '#6a4a2e'], ['#d69c8e', '#7a4a5e', '#4c5a44', '#f2dca0', '#33302c'], ['#c98478', '#3f6a5c', '#525c48', '#eadfc6', '#5a4432'], ['#d3a196', '#8a5a34', '#414f3c', '#f4e4b4', '#33302c'], ['#c78c8c', '#5a5488', '#4a5648', '#efe0c8', '#6a4a2e'], ['#d8a48c', '#2f6a78', '#55604a', '#f0e6d0', '#4a3a30']], prints: 3, cuts: 2, glasses: .35, tache: .55, first: { build: 'ringkih', years: 'tua', face: 'kendur', mane: 'ronda', skin: '#9a6644', hair: '#b4b0aa', tache: 'walrus', goatee: 0, print: 0, cut: 0, glasses: false } },
  style: { stride: .72, arms: .7, sway: 1.1, stoop: 8, wide: .012, bounce: .75, toe: 15, crouch: .012 }, extra: q => { const g = grip(bodyOf(q), 1); return [[J.HaL, g.x, g.y, g.z], [J.HaR, -g.x, g.y, g.z]] }, gear: [{ name: 'kentongan', bones: [0], hand: 'L' }, { name: 'pemukul', bones: [1], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q); top(m, B, { hem: .855, ease: .028, flare: .006 }); shirtCollar(m, B, 1.25, chip(9)); sleeves(m, B, { to: q.cut ? .872 : 1.05, ease: .028, end: q.cut ? 'open' : 'roll' }); trouserSeat(m, B, 0, 0); legs(m, B, { to: .31, loose: .36, stop: true }); shoes(m, 'karet', B, 1); sling(m, B, 1, BAND, trunkAt, .062, .012); slitDrum(m, B, 0, DRUM, 8); drumStick(m, B, 1, 10)
  },
  folds: c => foldAll(c, { w: 99, loose: 1.15, squeeze: 1.1, pile: .7, cuff: 91 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, S = q.b, C = q.d, T = (t: number) => tone(A, t); paintHeadOf(b, q, { hat: '#5a6a4c', hat2: PALE, weave: 'plastik', face: { bags: .7 }, mark: (b, x, y) => { b.box(0, 1, 12, 1.9, PALE); b.c.save(); b.c.translate(x, 0); b.c.scale(-1, 1); b.text('RONDA', 0, y + .1, 1.15, PALE); b.c.restore() } })
    paintTop(b, A, cl, { light: .3, over: () => { buttons(b, A, 90, 140, 5, '#7a6a5a'); for (const s of [1, -1]) pocket(b, A, s * 15, 134, 14, 13, true); b.wash(8, -58, 100, 58, 150, [T(.5)], 14, .35); b.box(10, 84, 20, 92, T(.3), .8); b.stitch([10, 84, 20, 84, 20, 92, 10, 92, 10, 84], .7); backText(b, 'RONDA', 91.4, 9, '#7a2f30'); b.box(-58, 138, 58, 141, C, .9) } })
    paintArm(b, A, cl, { ...(q.cut ? { cuff: T(-.14), cuffAt: 89.4 } : { hem: 105, skin: q.skin, strong: .9 }), over: () => { shine(b, -17, 119, 17, 5.4, C, tone(C, -.16)); sign(b, 'ronda', 0, 132.6, 4.6, C, '#7a2f30') } })
    b.on(BAND, S, () => { b.wash(6, 0, 0, 10, 70, [tone(S, .2), tone(S, -.25)], 6, .4); if (q.print === 2) for (let y = 0; y < 70; y += 3.4) { b.box(0, y, 10, y + 1.4, tone(S, .5), .8); b.box(0, y + 2.2, 10, y + 2.6, C, .8) } else checks(b, [0, 0, 10, 70], q.print ? C : tone(S, .55), C, 3.4, .55); b.fade(0, 0, 2, 70, tone(S, -.6), .6, 0, true); b.fade(10, 0, 8, 70, tone(S, -.6), .6, 0, true) })
    const R = q.shoe; b.on(BOOT, R, () => { b.haze([-6, 34, -5, 20, -7, 6], 3, tone(R, .55), .6); b.box(-27, 31.4, 27, 36, tone(R, .2)); b.seam([-27, 31, 27, 31], tone(R, -.7), .6, .8); b.fade(-27, 4, 27, 16, '#8a6238', .6, 0) }); paintTrousers(b, q.c, cl, { wear: .7, patch: q.print === 1 }); paintSeat(b, q.c, cl, { wear: .8 }, SEAT); paintShoe(b, R, tone(R, -.35), { hs: 2.6, boot: true, dust: .5 })
    b.on(DRUM, '#c9a45c', () => { b.wash(8, 0, 0, 100, 40, ['#e2c27c', '#a87c3c'], 14, .5); for (const y of [13, 27]) { b.box(0, y - .7, 100, y + .7, '#8a6430'); b.seam([0, y + 1.2, 100, y + 1.2], '#f0d89a', .6, .8) } b.box(20, 7, 30, 33, '#2f2012'); b.seam([19, 6, 31, 6, 31, 34, 19, 34, 19, 6], '#7a5628', 1.2, .9); b.fade(0, 0, 100, 6, '#6a4a20', .6, 0) }); smalls(b, {}, ['#6a4a30', T(.05), '#a87c44'])
  },
  hang(b, x, swing) { upright(b, x[0], ARM_L, swing * .5, swing * .7); x[1].rotation.set(0, 0, 0) },
  air: {
    base(q, t, k, h) { q.sp += 3; q.np -= 4; q.hr *= 1.2; limb(q, 'L', [8, 18, 28, 85, 6, 76], h.L); limb(q, 'R', [2, 16, 18, 40, 0, 72], h.R); q.ny += Math.sin(t * .5) * 24 * k },
    walk(w, p, k, h) { const r = Math.sin(p * TAU), s = Math.max(0, Math.sin(p * TAU * .5)) ** 6; limb(w, 'L', [8 + r * 2, 18, 28, 82, 6, 76], k * h.L); limb(w, 'R', [lerp(0, 8, s), lerp(30, 23, s), lerp(-2, 26, s), lerp(119, 97, s), -2, 74], k * h.R); w.sp += 2 * k; w.ny += Math.sin(p * .7) * 18 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [20 + r * 5, 24, 26, 84, 6, 78], k * h.L); limb(w, 'R', [16 - r * 12, 26, 20, 100, 0, 78], k * h.R); w.sp += 6 * k; w.np -= 10 * k; w.py -= .016 * k; w.cr += r * 3 * k },
    habits: [
      // tok. tok. tok-tok-tok.
      { len: 4, play(q, t, e, h) { const u = (t * 2.2) % 5, s = u < 2 ? Math.abs(Math.cos(u * Math.PI)) : Math.abs(Math.cos(u * Math.PI * 1.5)), k = h.L * h.R * e; limb(q, 'L', [8, 18, 28, 85, 6, 76], e * h.L); limb(q, 'R', [lerp(0, 8, s), lerp(30, 23, s), lerp(-2, 26, s), lerp(119, 97, s), lerp(1, -4, s), 74], k); q.np += 5 * e; q.nr += 5 * e } },
      // sleeps for one second, standing
      { len: 4.4, play(q, t, e) { const s = smooth(.3, 2.4, t) * (t < 2.7 ? 1 : 0); q.np += 26 * s * e; q.sp += 6 * s * e; q.nr += 8 * s * e; if (t >= 2.7) { const j = smooth(3.6, 2.7, t); q.np -= 12 * j * e; q.uL += 1.6 * j * e; q.uR += 1.6 * j * e; q.py += .01 * j * e } } },
      // was that something? No. That was the cat again.
      { len: 3.6, play(q, t, e) { const s = Math.sin(t * 1.7); q.ny += s * 46 * e; q.cy += s * 14 * e; q.np += (6 - 9 * Math.abs(s)) * e; q.sp += 3 * e; q.uL += .8 * e; q.uR += .8 * e } }], wait: [1.6, 4.4],
  },
}

/** Security guard: a round black jacket with a lime yoke, a cap, and a mirror on a stick that has seen under every car in town. */
export const satpam: Recipe = {
  label: 'Satpam', note: 'Boleh lewat. Lapor dulu, tulis nama, tinggal KTP, ambil kartu.', female: false, age: .42, height: [.96, 1.03], ax: .19, head: 'cap', outfit: 'jacket',
  group: 'Petugas', hours: [[0, 24]], places: ['kantor', 'toko', 'wisata', 'terminal', 'kafe'], brave: .75, keeps: [], share: .035,
  mix: { women: .25, years: ['dewasa', 'muda', 'tua', 'dewasa'], builds: ['gempal', 'tegap', 'sedang', 'tegap', 'kurus'], men: ['topi'], ladies: ['topiJilbab', 'topi'], sets: [['#2a2a30', '#d6ec7a', '#a7abb0', '#d6ec7a', '#1c1a1c'], ['#303038', '#cfe66e', '#9ca2a8', '#f0c44c', '#1c1a1c'], ['#26282e', '#deef90', '#b2b4b6', '#d6ec7a', '#2a2220'], ['#33323a', '#d2e47c', '#989ca4', '#ee8a4c', '#1c1a1c'], ['#2c2e34', '#d9ee84', '#aeb0b0', '#8fd0e0', '#2a2220'], ['#38363c', '#cce070', '#a2a6ac', '#d6ec7a', '#1c1a1c']], prints: 1, cuts: 2, glasses: .15, tache: .55, first: { build: 'gempal', years: 'dewasa', face: 'lebar', mane: 'topi', female: false, skin: '#a26a45', tache: 'walrus', goatee: 0, cut: 0, glasses: false } },
  style: { stride: .86, arms: .75, sway: 1.3, stoop: -1, wide: .028, bounce: .85, toe: 14, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'cermin mobil', bones: [0], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q), veil = veiled(q.mane); top(m, B, { hem: .925, ease: .044, belt: -.006, up: 1 }); if (!veil) standCollar(m, B, .044); sleeves(m, B, { to: .872, ease: .04, end: 'rib' }); trouserSeat(m, B, .006, .96); legs(m, B, { loose: .06 }); shoes(m, 'boot', B, 1.04); radio(m, B, -1, 7, 1.31, .056); belt(m, B, 8, { y: .932, h: .017, e: .016 }); carMirror(m, B, 0, .74, 7, 9)
  },
  folds: c => foldAll(c, { w: 98, loose: 1.3, squeeze: 1.3, pile: .8, cuff: 91 }),
  paint(b, q, cl) {
    const A = q.a, L = q.b, D = q.d, T = (t: number) => tone(A, t), veil = veiled(q.mane); paintHeadOf(b, q, { hat: A, hat2: L, veil: tone(q.c, -.1), mark: (b, x, y) => { b.box(x - 1.5, y - 1, x + 1.5, y + 1.1, L); b.poly([x - 1, y, x, y + .7, x + 1, y, x, y - .7], A); b.oval(x, y, .3, .3, L) } })
    paintTop(b, A, cl, { light: .5, over: () => { b.box(-58, veil ? 128 : 131, 58, 154, L); b.wash(6, -58, 132, 58, 154, [tone(L, .3), tone(L, -.2)], 12, .4); shine(b, -58, veil ? 122 : 125, 58, 5.4, '#fbfaf0', '#c9ccc0'); b.seam([0, 90, 0, 152], T(-.6), 1.6, .9); b.seam([0, 90, 0, 152], '#d8dadc', .7, .95, .9); b.box(-58, 88, 58, 96, T(.12)); for (let x = -57; x < 58; x += 1.8) b.seam([x, 88, x, 96], T(-.6), .5, .6); badge(b, 15, 119, 13, L, A); for (const s of [1, -1]) { b.mark([s * 25, 110, s * 15, 101], 1.5, T(-.8), .9, .05, .05); b.seam([s * 25.6, 111, s * 16, 102], T(.6), .5, .7) } backText(b, 'JAGA', 137, 9.4, A); sign(b, 'jaga', -58, 111, 8, A, L); sign(b, 'jaga', 58, 111, 8, A, L) } })
    paintArm(b, A, cl, { cuff: T(.12), cuffAt: 91, over: () => { b.box(-17, 129, 17, 149, L); b.wash(3, -17, 130, 17, 148, [tone(L, .3), tone(L, -.2)], 8, .4); shine(b, -17, 123.6, 17, 5.4, '#fbfaf0', '#c9ccc0'); sign(b, 'jaga', 0, 114, 4.8, L, A) } }); if (!veil) paintCollar(b, A, { rib: true, edge: L })
    paintTrousers(b, q.c, cl, { crease: true, wear: .15, stripe: A }); paintSeat(b, q.c, cl, { wear: .2 }, SEAT); paintShoe(b, q.shoe, '#0e0c0d', { hs: 2.8, boot: true, laces: '#4a4646', toe: tone(q.shoe, .15) }); smalls(b, { strap: D }, ['#1c1a1c', '#cfe0e8'])
  },
  hang(b, x, swing) { upright(b, x[0], ARM_R, -.12, swing * .6) },
  air: {
    base(q, t, k, h) { q.cp -= 2; q.hr *= 1.2; limb(q, 'R', [1, 20, 20, 66, -1, 76], h.R); limb(q, 'R', [2, 31, 54, 79, 8, 44], k * (1 - h.R)); limb(q, 'L', [-20, 18, 97, 70, -2, 46], k); q.ny += Math.sin(t * .5) * 18 * k },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [r * 7, 20, 20, 62, -1, 76], k * h.R); limb(w, 'L', [-20, 18, 97, 70, -2, 46], k * .9); w.cp -= 2 * k; w.cr += r * 2 * k; w.ny += Math.sin(p * .8) * 20 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [22 + r * 9, 28, 14, 84, 0, 78], k * h.R); w.oL += 14 * k; w.sp -= 2 * k; w.cr += r * 4 * k; w.py -= .006 * k },
    habits: [
      // looks under a car that left an hour ago
      { len: 4, play(q, t, e, h) { const s = Math.sin(t * 1.8); limb(q, 'R', [36, 8 + s * 14, 10, 26, 0, 76], e * h.R); q.sp += 15 * e; q.np += 12 * e; q.ny -= s * 14 * e; q.hp += 4 * e } },
      // "Terus. Terus. Terus. Stop."
      { len: 4.2, play(q, t, e) { const s = t < 3 ? Math.sin(t * 7) * 15 : 0; limb(q, 'L', t < 3 ? [62, 26, -8, 78 + s, -10, 4] : [80, 26, -4, 22, -44, 2], e); q.ny += 12 * e; q.np -= 3 * e } },
      { len: 2.6, play(q, t, e) { limb(q, 'L', [64, 96, -76, 127, 3, 4], smooth(.1, .5, t) * e); q.np += 6 * flick(t, .6, 1.8) * e } }], wait: [1.6, 4.4],
  },
}
export const SERVICE = { polisi, medis, perawat, damkar, pns, tertib, ronda, satpam }
