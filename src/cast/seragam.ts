import { lerp, smooth, v3 } from '../util'
import { Frame, J } from './mould'
import { Brush, TAU, flesh, tone } from './brush'
import { F, HEADW, SKIRT, brick, hangSkirt, hp3, octo, swatch } from './body'
import { flick, limb } from './air'
import { headOf, paintHeadOf } from './manes'
import { ARM_R, backpack, bar, carton, grip, held, onBack, onFront, sling, trunkAt, upright } from './gear'
import { AX, BX, EXT, LONG, SEAT, apron, bareArms, buttons, calves, checks, foldAll, hangLong, inner, legs, neckBand, neckCloth, paintArm, paintCollar, paintInner, paintNeckCloth, paintSandal, paintSeat, paintShoe, paintTop, paintTrousers, pocket, shell, shirtCollar, shoes, skirt, sleeves, smalls, standCollar, top, trouserSeat } from './dress'
import { backText, badge, belt, boards, caseStrap, hipCase, lapels, matRoll, tails } from './kit'
import { paintCalves, paintSkirt } from './market'
import { bodyOf } from './mix'
import { sign } from './service'
import type { Extra, Paints, Recipe, Set5 } from './types'

/* ================================================================== *
 *  SERAGAM DAN JUBAH: a soldier, a doctor, the office in green, the   *
 *  school kitchen, a priest and the monks. Every pattern, card and    *
 *  letter is our own; no emblem, no unit, no agency anywhere.         *
 * ================================================================== */
const veiled = (n: string) => n === 'hijab' || n === 'bergo' || n.endsWith('Jilbab')
const [ex0, ey0, ex1, ey1] = EXT.r

/** The pattern of the field uniform: leaves, half apples and strips of mist, thrown over each other. cols = big shapes, small shapes, pale strips. */
function daun(b: Brush, [x0, y0, x1, y1]: [number, number, number, number], cols: [string, string, string], step: number, round = false) {
  const W = x1 - x0, all = (x: number, f: (x: number) => void) => { f(x); if (round) { if (x < x0 + step) f(x + W); if (x > x1 - step) f(x - W) } }
  /** one leaf: pointed at both ends, a bite out of one side */
  const leaf = (x: number, y: number, l: number, w: number, a: number, c: string) => all(x, X => { const p: number[] = [], s = Math.sin(a), k = Math.cos(a); for (const [u, v] of [[-1, 0], [-.55, .72], [0, 1], [.5, .62], [1, .1], [.42, -.34], [.16, -.12], [-.1, -.86], [-.6, -.66]]) { const q = u * l, r = v * w; p.push(X + q * k - r * s, y + q * s + r * k) } b.poly(p, c, .96) })
  const r = b.r; for (const [c, n, l, w] of [[cols[0], 1, .62, .3], [cols[1], .82, .44, .24], [cols[0], .7, .2, .13]] as const) { const d = step * n; let i = 0; for (let y = y0; y < y1 + d * .5; y += d * .82, i++) for (let x = x0 + (i % 2) * d * .5; x < x1 + d * .4; x += d) leaf(x + r.range(-.24, .24) * d, y + r.range(-.2, .2) * d, step * l * r.range(.8, 1.2), step * w * r.range(.8, 1.2), r.pick([.5, 2.5, .9, 2.1]) + r.range(-.3, .3), c) }
  // the valley grows apples, so the cloth does too
  for (let k = Math.max(1, Math.round(W * (y1 - y0) / step / step * .3)); k-- > 0;) { const y = r.range(y0, y1), s = step * r.range(.17, .22), a = r.range(-.5, .5); all(r.range(x0, x1), X => { for (const e of [1, -1]) b.oval(X + e * s * .42, y, s * .62, s * .8, cols[2], .95, e * .2 + a); b.mark([X, y + s * .4, X + s * (.2 - a * .4), y + s * 1.35], s * .24, cols[0], 1, .05, .05); b.oval(X + s * .3, y - s * .1, s * .2, s * .26, cols[1], .9) }) }
  for (let k = Math.round(W * (y1 - y0) / step / step * .9); k-- > 0;) { const y = r.range(y0, y1), l = step * r.range(.2, .42), h = r.range(-.12, .12) * step; all(r.range(x0, x1), X => b.mark([X - l, y, X, y + h, X + l, y - h * .4], step * .11, cols[2], .95, .3, .3)) }
}

/* ------------------------------------------------------------------ */
const SHAFT = new Frame([ex0, ey0, ex0 + 120, ey1], -27, 27, 4, 36), ROLLED = new Frame([ex0 + 126, ey0, ex1, ey1], 0, 100, 0, 18), PACK = new Frame(F.sq.r, 0, 100, 0, 60)
const BARK = '#5e4836', SAND = '#87724e', SMOKE = '#57564a', INK = '#1b1a18'
const helm = (q: Paints) => q.mane.startsWith('baret')
/** Soldier on two days' leave: leaf pattern from cap to boot, straight as a lamp post, and the first to push when a car will not start. */
export const tentara: Recipe = {
  label: 'Tentara', note: 'Cuti dua hari. Yang sehari habis buat dorong mobil orang.', female: false, age: .32, height: [.99, 1.05], ax: .2, head: 'beanie', outfit: 'shirt',
  group: 'Petugas', hours: [[5, 22]], places: ['kantor', 'jalan', 'terminal', 'kafe', 'proyek'], brave: .95, keeps: [], share: .008,
  mix: { women: .2, years: ['muda', 'dewasa', 'muda', 'dewasa'], builds: ['tegap', 'tegap', 'sedang', 'tegap', 'gempal'], men: ['baret', 'topi', 'baret', 'ember', 'baret'], ladies: ['baretJilbab', 'topi', 'baret'], sets: [['#8a8f68', '#465239', '#8a8f68', BARK, INK], ['#97946c', '#4c563c', '#97946c', SMOKE, '#241c16'], ['#7f8b6b', '#3d4d3c', '#7f8b6b', SAND, INK], ['#9a9a78', '#54603f', '#9a9a78', BARK, '#2a211a'], ['#858a5e', '#434a30', '#858a5e', SMOKE, INK], ['#90916f', '#48553f', '#90916f', SAND, '#201b18']] as Set5[], prints: 4, cuts: 2, glasses: .04, tache: .45, first: { build: 'tegap', years: 'dewasa', face: 'persegi', mane: 'baret', female: false, skin: '#a06a45', hair: '#17110f', tache: 'thin', goatee: 0, print: 0, cut: 1, glasses: false } },
  style: { stride: 1.1, arms: 1.2, sway: .5, stoop: -4, wide: .014, bounce: .9, toe: 6, crouch: 0 }, extra: [[J.Chest, 0, 1.24, -.16]], gear: [{ name: 'ransel', bones: [0], hand: '', if: q => q.v % 3 === 1 }],
  shape(m, q) {
    const { B } = headOf(m, q), veil = veiled(q.mane), long = veil || !q.cut; top(m, B, { hem: .872, ease: .024, belt: .016, flare: .008 }); if (!veil) shirtCollar(m, B, .94); sleeves(m, B, { to: long ? .872 : 1.13, ease: .024, end: long ? 'open' : 'roll', watch: q.v % 3 === 1 ? undefined : 7 }); trouserSeat(m, B, .008, 0); legs(m, B, { to: .31, loose: .5, rib: true, stop: true }); shoes(m, 'karet', B, 1.02, SHAFT)
    belt(m, B, 8, { y: 1.004, h: .023, e: .03, k: 9, bits: q.v % 3 === 1 ? [] : [[1, .36, .05, .075, .03, 10], [-1, .36, .05, .075, .03, 10], [-1, .72, .062, .1, .045, 10]] })
    if (q.v % 3 === 1) { backpack(m, B, 0, PACK, { w: .15, h: .36, d: .15, y: 1.05, strap: 8 }); const p = onBack(B, 1.4, 0, .1); matRoll(m, 0, p.setY(1.47), .2, .052, ROLLED) }
  },
  folds: c => foldAll(c, { w: 100, loose: .85, squeeze: 1, pile: .7, cuff: 90 }), drape: q => String(veiled(q.mane) || !q.cut),
  paint(b, q, cl) {
    const A = q.a, D = q.d, T = (t: number) => tone(A, t), veil = veiled(q.mane), long = veil || !q.cut, C: [string, string, string] = [q.b, D === BARK ? D : '#6a5038', tone(A, .42)], leaves = (a: [number, number, number, number], s: number, r = false) => daun(b, a, C, s, r)
    paintHeadOf(b, q, { hat: helm(q) ? tone(D, -.12) : A, hat2: helm(q) ? '#26211d' : T(-.35), weave: 'polos', veil: tone(q.b, -.1), mark: b => { if (!helm(q)) { leaves([0, 1, 12, 5], 1.9, true); b.box(0, .7, 12, 1.05, T(-.45), .8) } }, face: { open: .84, browW: 1.15, smile: .35 } })
    paintTop(b, A, cl, { light: .26, under: () => leaves([-58, 82, 58, 152], 19, true), over: () => {
      b.poly([-5.4, 154, -3.6, 145, 0, 141, 3.6, 145, 5.4, 154], tone(q.b, .1)); buttons(b, A, 90, 138, 5, '#3c3a2c'); for (const s of [1, -1]) { pocket(b, A, s * 15.5, 133, 15, 13, true); pocket(b, A, s * 17, 101, 16, 14, true); leaves([s > 0 ? 10 : -23, 121, s > 0 ? 23 : -10, 130], 9) }
      // a name on a strip of cloth and nothing else: whose he is stays his business
      b.box(7.4, 135.4, 23, 139.6, T(.3)); b.seam([7.4, 135.4, 23, 135.4], T(-.6), .35, .7); b.text(['SABAR', 'TULUS', 'SLAMET', 'RAHAYU'][q.print], 15.2, 137.4, 3.6, INK); b.box(-23, 135.4, -7.4, 139.6, T(.3)); b.seam([-23, 135.4, -7.4, 135.4], T(-.6), .35, .7) } })
    paintArm(b, A, cl, { ...(long ? { cuff: T(-.2), cuffAt: 89.4 } : { hem: 113, skin: q.skin }), under: () => leaves([-17, 84, 17, 148], 17), over: () => { if (!long) { b.box(-17, 113, 17, 119, tone(A, .16)); b.seam([-17, 119, 17, 119], T(-.6), .6, .8); b.seam([-17, 116, 17, 116], T(-.3), .4, .5) } pocket(b, A, 0, 137, 13, 12, true) } }); if (!veil) paintCollar(b, T(-.08), { edge: T(.2) })
    paintTrousers(b, q.c, cl, { wear: .12, under: () => leaves([-27, 24, 27, 94], 19), over: () => { pocket(b, A, -13, 67, 17, 17, true); b.fade(-27, 29, 27, 39, T(-.7), .75, 0) } }); paintSeat(b, q.c, cl, { wear: .1, under: () => leaves([-58, 72, 58, 100], 19, true) }, SEAT); const R = q.shoe; b.on(SHAFT, R, () => { b.haze([-7, 34, -6, 20, -8, 6], 3, tone(R, .55), .7); b.box(-27, 31.4, 27, 36, tone(R, .16)); for (let y = 7; y < 31; y += 3) b.mark([-4.4, y, 4.4, y + .9], .9, '#6f675c', 1, .05, .05) }); paintShoe(b, R, '#0f0d0d', { hs: 3, boot: true, toe: tone(R, .2) })
    b.on(PACK, tone(q.b, .08), () => { const P = (t: number) => tone(q.b, t); b.wash(6, 0, 0, 100, 60, [P(.3), P(-.2)], 22, .45); b.box(14, 8, 86, 30, P(.16)); b.seam([14, 30, 86, 30], P(-.6), 1, .8); b.box(0, 47, 100, 60, P(.2)); for (const x of [28, 72]) { b.box(x - 3, 0, x + 3, 60, P(-.35)); b.box(x - 3.6, 38, x + 3.6, 43, '#b9ae90') } b.fade(0, 0, 100, 12, P(-.7), .7, 0) }); b.on(ROLLED, '#6b6a54', () => { for (let x = 2; x < 100; x += 5) b.haze([x, 0, x + 1, 18], 1.4, '#3d3d2e', .5); for (const x of [24, 74]) b.box(x, 0, x + 5, 18, '#2f2c22') }); smalls(b, { band: long ? T(-.1) : q.b, strap: '#8c8872' }, [tone(q.b, -.25), '#a59468', tone(q.b, .06)])
  },
  hang(b, x, swing) { x[0].rotation.set(swing * .06, 0, 0) },
  says: {
    hai: ['Mari, Mas. Aman?', 'Hati-hati, Mas. Depan sana licin.', 'Lagi cuti ini, Mas. Dua hari. Tinggal satu.', 'Motornya mogok? Bilang saja, tak dorong.', 'Siap, Mas. Eh, maaf. Kebiasaan.', 'Kopi di sini enak, Mas. Di sana cuma panas.'],
    tabrak: ['Nggak apa-apa, Mas. Saya yang di tengah jalan.', 'Awas, Mas. Pundak saya keras.', 'Pelan saja, Mas. Nggak ada yang ngejar.'],
    blow: ['Mas. Itu tadi sengaja?', 'Sudah? Jangan diulang.', 'Satu itu saya anggap salah kirim.'],
    fight: ['Sudah tak bilang jangan, Mas.', 'Mas yang mulai, ya. Dicatat.', 'Yo wis. Sebentar saja, ya.'],
    cool: ['Cukup. Pulang, mandi, tidur.', 'Sudah. Tangannya dikompres, Mas.', 'Wis. Lain kali ngopi saja.'],
    gawk: ['Bubar, bubar. Ini jalan umum.', 'Mundur dua-duanya. Satu, dua.', 'Pisah. Ngobrolnya sambil duduk.'],
    scold: ['Taruh, Mas. Pelan-pelan.', 'Bukan mainan itu, Mas. Percaya saya.', 'Mas, itu ditaruh, terus kita ngopi.'],
    toy: ['Taruh dulu, Mas.'],
    low: ['Tenang, Mas. Saya di sini saja.'],
    todong: ['Oke, Mas. Oke. Tenang.', 'Tangan saya kelihatan, kan? Bagus. Tenang.'],
    gun: ['Tiarap! Semua tiarap!', 'Masuk! Jauhi kaca!'],
    shot: ['Tiarap! Kepala di bawah!', 'Masuk, Bu, masuk! Merunduk!'],
    blade: ['Taruh pisaunya, Mas. Saya tunggu.', 'Mundur semua. Biar saya yang ngomong.'],
    run: ['Mundur! Semua mundur!'],
    freeze: ['Tenang. Semua tenang.'],
    slip: ['Lewat sini. Jangan lari.'],
    heard: ['Petasan. Kalau bukan, saya sudah tiarap.', 'Dua rumah dari sini. Petasan.'],
    follow: ['Ada apa? Yang tertinggal siapa?'],
    shame: ['Sandal, Mas? Serius?', 'Ibu saya lebih sakit dari itu.'],
    help: ['Bisa berdiri? Pegang pundak saya.', 'Tarik napas. Satu, dua. Bagus.', 'Sudah aman. Saya antar.'],
    grateful: ['Siap. Terima kasih. Jangan cerita ke barak, ya.'],
    point: ['Belok kiri, arah pasar! Larinya jelek!'],
    relay: ['Lewat mana? Saya kejar.'],
    maling: ['Berhenti, Mas! Motornya ditinggal!'],
    chase: ['Berhenti, Mas! Saya kuat lari sampai besok!', 'Capek sendiri nanti, Mas!'],
    tired: ['Lumayan. Pemanasan.'],
    tolong: ['Sudah berdiri lagi. Rantainya aman.', 'Standarnya dicek ya, siapa pun yang punya.', 'Beres. Tinggal cari pemiliknya.'],
    dorong: ['Gigi dua, Mas! Satu, dua, tarik!', 'Tak dorong! Lurus saja!', 'Ayo, Mas! Bobotnya urusan saya!'],
  },
  air: {
    // at ease, the way he learned it: hands on the back, feet apart, eyes on the horizon
    base(q, t, k) { q.sp -= 3; q.cp -= 6; q.np += 5; q.hr *= .3; q.sr *= .3; q.px *= .35; limb(q, 'L', [-20, 18, 97, 70, -2, 46], k); limb(q, 'R', [-21, 22, 99, 80, -2, 46], k); q.ny += Math.sin(t * .38) * 12 * k },
    // straight arms, closed hands, every step the same length
    walk(w, p, k) { const r = Math.sin(p * TAU); w.sp -= 2 * k; w.cp -= 5 * k; w.np += 5 * k; w.hr *= 1 - .5 * k; w.cy *= 1 - .3 * k; for (const n of ['L', 'R']) { w['o' + n] -= 3 * k; w['e' + n] *= 1 - .45 * k; w['g' + n] = lerp(w['g' + n], 82, k) } w.py += Math.abs(r) * .004 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp += 1 * k; w.cp -= 3 * k; w.np += 2 * k; w.cy *= 1 - .4 * k; limb(w, 'L', [18 + r * 26, 9, 14, 92, 0, 86], k * .8); limb(w, 'R', [18 - r * 26, 9, 14, 92, 0, 86], k * .8) },
    habits: [
      // sets the cap straight. It was straight.
      { len: 3, play(q, t, e) { limb(q, 'R', [97, -8 + Math.sin(t * 6) * 1.5, 22, 116, 1, 20], e); q.np += 4 * e; q.cp -= 2 * e } },
      // counts something on his fingers: two days, minus one
      { len: 3.8, play(q, t, e) { const s = flick(t % 1.1, .2, .7); limb(q, 'L', [30, 16, 48, 78, 4, 16], e); limb(q, 'R', [32, 14 + s * 3, 56, 84 - s * 6, 0, 60], e); q.np += 14 * e; q.ny += 6 * e } },
      // rolls the shoulders that carried the pack
      { len: 3, play(q, t, e) { const s = Math.sin(t * 3.2); q.uL += (1 + s) * 1.4 * e; q.uR += (1 + s) * 1.4 * e; q.cp -= 3 * s * e; q.nr += Math.sin(t * 1.6) * 12 * e } }], wait: [2.6, 6],
  },
}

const COAT = new Frame([ex0, ey0, ex0 + 214, ey1], -58, 58, 50, 92), TUBE = new Frame(F.x2.r, 0, 10, 0, 70)
/** Doctor: a long white coat that is never closed, the stethoscope nobody is allowed to borrow, and a phone that has been ringing since Tuesday. */
export const dokter: Recipe = {
  label: 'Dokter', note: 'Menyuruh semua orang tidur cukup. Dia sendiri belum.', female: true, age: .45, height: [.95, 1.02], ax: .18, head: 'short', outfit: 'jacket',
  group: 'Petugas', hours: [[6, 23]], places: ['kantor', 'kafe', 'jalan'], brave: .3, keeps: [], share: .008,
  mix: { women: .5, years: ['dewasa', 'muda', 'dewasa', 'tua', 'muda'], builds: ['sedang', 'kurus', 'gempal', 'sedang', 'ringkih'], men: ['sisir', 'klimis', 'belah', 'botak', 'cepak'], ladies: ['hijab', 'bob', 'bergo', 'cepol', 'hijab', 'kuncir'], sets: [['#f4f1e6', '#8fb8cf', '#3a4152', '#c9503f', '#3a2620'], ['#eff1ec', '#e8b9a4', '#4a4650', '#2f6f78', '#2a2321'], ['#f6f2ea', '#a9c79a', '#3f3a36', '#d8963a', '#4a3024'], ['#eef0f0', '#c9b3d9', '#34405a', '#7a3f5a', '#241f20'], ['#f3efe2', '#efd58c', '#4b5648', '#3f5a8a', '#5a3a28'], ['#f1f2ee', '#9fcfc4', '#51423c', '#b8453f', '#2d2624']], prints: 3, cuts: 2, glasses: .5, tache: .3, first: { build: 'sedang', years: 'dewasa', face: 'lembut', mane: 'hijab', female: true, skin: '#c69068', hair: '#241a16', glasses: true, print: 0, cut: 0 } },
  style: { stride: 1.02, arms: .6, sway: .6, stoop: 3, wide: -.004, bounce: .7, toe: 8, crouch: 0 }, extra: SKIRT,
  shape(m, q) {
    const { B } = headOf(m, q, { over: .024 }), veil = veiled(q.mane), roll = q.cut === 1; inner(m, B, .94, .003); shell(m, B, { hem: .87, ease: .026, open: [[.87, .075], [1.02, .066], [1.16, .066], [1.32, .07], [1.46, .066]] }); tails(m, B, { from: .885, to: .53, ease: .026, flare: .05, open: [[.53, .12], [.7, .095], [.885, .075]], f: COAT }); if (!veil) shirtCollar(m, B, 1)
    sleeves(m, B, { to: roll ? 1.0 : .872, ease: .022, end: roll ? 'roll' : 'open', watch: q.glasses ? undefined : 6 }); trouserSeat(m, B, .008, .98); legs(m, B, { loose: -.02 }); shoes(m, q.female ? 'flat' : 'boot', B, 1)
    // two tubes, a disc on one end, two ear pieces on the other
    const e = veil ? .05 : .032; neckCloth(m, B, { l: 1.2, r: 1.26, w: .0105, out: e, f: TUBE }); const c = onFront(B, 1.178, .092, e + .004); bar(m, trunkAt, c, c.clone().add(v3(0, 0, .014)), .024, swatch(8)(), 6, .02); const g = onFront(B, 1.262, -.088, e); for (const s of [1, -1]) bar(m, trunkAt, g, onFront(B, 1.178, -.088 + s * .026, e + .004), .0052, swatch(8)(), 3)
  },
  folds: c => foldAll(c, { w: 101, loose: .8, squeeze: .7, pile: .7, cuff: 90 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, S = q.b, D = q.d, T = (t: number) => tone(A, t), veil = veiled(q.mane), cloth = (x0: number, y0: number, x1: number, y1: number) => { if (q.print === 1) for (let x = x0; x < x1; x += 3.2) b.box(x, y0, x + .8, y1, tone(S, .5)); if (q.print === 2) checks(b, [x0, y0, x1, y1], tone(S, .3), tone(S, -.3), 7, .4) }; paintHeadOf(b, q, { hat: q.print === 1 ? tone(D, .1) : tone(S, -.22), hat2: tone(S, .3), face: { bags: .8, smile: .5 } })
    paintTop(b, A, cl, { k: .85, light: .14, low: 10, over: () => { lapels(b, A, { low: 108, wide: 12, edge: T(-.05) }); pocket(b, A, 18, 131, 14, 14); for (const s of [1, -1]) { pocket(b, A, s * 22, 99, 17, 14); b.fade(s * 5, 80, s * 9, 150, T(-.4), .4, 0, true) }
      // card, two pens, and the sweet for whoever was brave
      b.box(12.6, 122, 20, 132.4, '#fffdf4'); b.box(12.6, 130, 20, 132.4, D); b.oval(16.3, 126.6, 1.7, 2, q.skin); b.box(13.8, 123, 18.8, 123.9, '#8a8494'); b.box(21, 127, 22, 134.4, '#2f5f9a'); b.box(22.6, 127, 23.6, 133.4, '#2a2628'); b.box(24.4, 128, 24.9, 133.6, '#f4efe0'); b.oval(24.6, 135, 1.7, 1.8, '#d8485a'); sign(b, 'medis', -17, 133, 4.4, T(.1), D); for (const s of [1, -1]) sign(b, 'medis', s * 58, 134, 6.4, T(.1), tone(D, .15)); b.box(48, 112, 58, 115.6, T(-.12)); b.box(-58, 112, -48, 115.6, T(-.12)) } })
    b.on(COAT, A, () => { b.wash(8, -58, 50, 58, 92, [T(.2), T(-.12)], 14, .35); for (const [x, d] of [[-50, 1], [-38, -1], [-20, 1], [20, -1], [38, 1], [50, -1]]) b.haze([x, 92, x + d, 70, x + d * 2, 51], 3, T(-.4), .5); b.box(-58, 50, 58, 52.6, T(-.14)); for (const s of [1, -1]) { b.seam([s * 57.4, 78, s * 57, 50], T(-.55), 1.2, .85); b.fade(s * 6, 50, s * 11, 92, T(-.35), .45, 0, true) } b.fade(-58, 66, 58, 50, T(-.4), 0, .3) })
    paintArm(b, A, cl, { k: .85, ...(q.cut ? { hem: 100, skin: q.skin } : {}), over: () => { if (!q.cut) { b.box(-17, 84, 17, 88.4, S); b.seam([-17, 88.6, 17, 88.6], T(-.5), .7, .85) } } }); if (!veil) paintCollar(b, S, { edge: tone(S, .3) }); paintInner(b, S, cl, { over: () => { cloth(-22, 88, 22, 150); if (!q.female) { b.poly([-1.8, 146, 1.8, 146, 3.4, 106, 0, 100, -3.4, 106], D); b.poly([-2.4, 147, 2.4, 147, 1.6, 141.6, -1.6, 141.6], tone(D, .16)); for (let y = 108; y < 140; y += 6) b.box(-3, y, 3, y + 1.4, tone(D, .4), .7) } else buttons(b, S, 100, 140, 5, '#f8f4ea') } })
    paintTrousers(b, q.c, cl, { crease: true, wear: .12 }); paintSeat(b, q.c, cl, { wear: .1, over: () => { b.box(-58, 94, 58, 98, '#2a1e18'); b.box(-3, 93.6, 3, 98.4, '#c9ccc4') } }, SEAT); paintShoe(b, q.shoe, '#1b1613', { hs: q.female ? 1.6 : 2.4, boot: true, toe: tone(q.shoe, .18) }); paintNeckCloth(b, tone(D, -.35), { f: TUBE }); smalls(b, { band: tone(S, .1), tie: D, claw: D, strap: '#c9ccc4' }, ['#cfd5d8'])
  },
  hang: hangSkirt,
  says: {
    hai: ['Halo? Sebentar ya, Mas. Iya, halo?', 'Tidurnya cukup, Mas? Saya juga enggak.', 'Air putih, Mas. Kopi itu bukan air putih.', 'Kalau pusing, istirahat. Kalau masih pusing, antre.', 'Maaf, saya kira Mas pasien saya. Oh, bekas pasien.', 'Gorengannya dua saja, ya. Ya sudah, tiga.'],
    tabrak: ['Aduh, teleponnya. Halo? Masih di situ?', 'Pelan, Mas. Ruang tunggu sudah penuh.', 'Hati-hati. Saya belum mau lembur.'],
    blow: ['Mas! Nanti yang ngobati saya juga, lho!', 'Aduh. Ini masuk jam praktik.'],
    todong: ['Mas, tarik napas. Bagus. Lepas dulu.', 'Kita bicara baik-baik. Tanpa rujukan.'],
    fight: ['Saya hafal letak semua tulang, Mas!', 'Saya jahit sendiri nanti!'],
    cool: ['Sudah. Tensi saya naik.', 'Kompres dingin, dua puluh menit. Mas juga.'],
    gawk: ['Kepalanya jangan! Kepalanya jangan!', 'Berhenti! Saya baru selesai jaga!'],
    scold: ['Taruh, Mas. Benang jahit saya tinggal sedikit.', 'Mas, itu tajam. Saya capek menjahit.'],
    blade: ['Itu nanti saya yang jahit, lho!'],
    run: ['Saya lebih berguna kalau utuh!', 'Panggil petugas! Dan ambulans! Dua!'],
    freeze: ['Tenang. Denyut saya seratus dua puluh.'],
    help: ['Lihat jari saya. Berapa? Bagus.', 'Jangan digerakkan dulu. Napas pelan.', 'Memar saja. Yang patah gengsinya.'],
    medic: ['Halo, ambulans? Ini saya lagi.'],
    shot: ['Tiarap! Tangan di kepala!'],
    grateful: ['Terima kasih. Catat di resep: istirahat.'],
    bangun: ['Sudah sadar? Bagus. Ini jari berapa?', 'Eh, bangun. Pelan-pelan, jangan langsung sok kuat.', 'Selamat, Mas tidur lebih lama dari saya seminggu ini.'],
    pesan: ['Nggak ada yang patah. Tolong dipertahankan.', 'Memarnya hilang seminggu. Malunya agak lama.', 'Besok jangan berantem. Lusa juga jangan.', 'Minum yang banyak. Air, maksud saya.'],
    pamit: ['Halo? Iya, saya ke sana. Mas, pulang tidur, ya.', 'Sebentar, telepon. Cepat sembuh, Mas.'],
  },
  air: {
    phone: true,
    // one hand listens, the other one sleeps in the pocket
    base(q, t, k) { q.sp += 1; q.np += 3 + Math.max(0, Math.sin(t * 1.9)) * 5 * k; q.nr += 5 * k; limb(q, 'R', [52, 24, 34, 142, 0, 40], k); limb(q, 'L', [-7, 22, 46, 74, 15, 40], k); q.ny += Math.sin(t * .5) * 14 * k; q.cy += Math.sin(t * .5) * 4 * k },
    walk(w, p, k) { limb(w, 'R', [52, 24, 34, 140, 0, 40], k); limb(w, 'L', [Math.sin(p * TAU) * 3 - 7, 22, 46, 74, 15, 40], k); w.nr += 5 * k; w.np += 3 * k; w.cy *= 1 - .4 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [12 + r * 16, 16, 24, 88, 4, 40], k); limb(w, 'R', [16 - r * 14, 16, 26, 96, 0, 40], k); w.sp += 5 * k; w.np -= 6 * k },
    habits: [
      // "Sebentar, ya." It is never a moment
      { len: 3.2, play(q, t, e) { limb(q, 'L', [44, 34, -12, 104 + Math.sin(t * 5) * 3, -20, 4], e); q.np += 4 * e; q.ny -= 8 * e } },
      // a message from the ward
      { len: 4, play(q, t, e) { limb(q, 'R', [19 + Math.sin(t * 1.3) * 1.2, 8, 25, 114, 0, 40], e); const s = Math.max(0, Math.sin(t * 6.5)); limb(q, 'L', [16 + s * 4, 26, 33, 114 - s * 7, 3, 44], e); q.np += 14 * e; q.nr -= 5 * e } },
      // two nights on duty
      { len: 3.6, play(q, t, e) { const s = smooth(.4, 1.2, t) * smooth(3.2, 2.4, t); limb(q, 'L', [54, 6, 40, 136, 6, 10], e); q.np -= 14 * s * e; q.cp -= 7 * s * e; q.sp -= 3 * s * e; q.uL += 1.6 * s * e; q.uR += 1.2 * s * e } }], wait: [2, 5],
  },
}
const TAS = new Frame(F.sq.r, 0, 100, 0, 18)
const skirted = (q: Paints) => q.female && q.v % 2 === 0
/** Office in green: field-green uniform with boards on the shoulders, a brown briefcase, and a stamp that is always in the other office. */
export const pnshijau: Recipe = {
  label: 'PNS baju hijau', note: 'Apel pagi jam tujuh. Apelnya habis jam delapan.', female: false, age: .55, height: [.94, 1], ax: .182, head: 'cap', outfit: 'shirt',
  group: 'Petugas', hours: [[6, 16]], places: ['kantor', 'kampung', 'kafe', 'jalan'], brave: .3, keeps: [], share: .013,
  mix: { women: .5, years: ['dewasa', 'tua', 'dewasa', 'muda', 'dewasa'], builds: ['gempal', 'sedang', 'kurus', 'gempal', 'tegap', 'sedang'], men: ['peci', 'topi', 'peci', 'sisir', 'botak'], ladies: ['hijab', 'bergo', 'cepol', 'topiJilbab', 'hijab', 'sanggul'], sets: [['#62784a', '#7a4a2c', '#5c7046', '#e8c052', '#1d1917'], ['#6b7f4c', '#5a3420', '#657848', '#d9563f', '#221c19'], ['#5a7050', '#8a5a34', '#546a4a', '#e8c052', '#1a1718'], ['#71834f', '#4a3a34', '#6a7c4a', '#4f7fa8', '#2a211c'], ['#5f7343', '#6e3f2a', '#596d3f', '#f0d27a', '#1d1917'], ['#667a55', '#7f5230', '#5f734f', '#c9566a', '#241d1a']] as Set5[], prints: 3, cuts: 2, glasses: .4, tache: .5, first: { build: 'gempal', years: 'dewasa', face: 'bulat', mane: 'peci', female: false, skin: '#a8704a', hair: '#1f1713', tache: 'thin', goatee: 0, glasses: false, print: 0, cut: 0 } },
  style: { stride: .86, arms: .8, sway: 1.1, stoop: -2, wide: .016, bounce: .7, toe: 13, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1), t: Extra = [[J.HaR, g.x, g.y, g.z]]; return skirted(q) ? [...LONG, ...t] : t }, gear: [{ name: 'tas kantor', bones: [-1], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }), veil = veiled(q.mane), long = veil || q.cut === 1, rok = skirted(q), n = rok ? 12 : 0; top(m, B, rok ? { hem: .955, ease: .014, belt: .01 } : { hem: .965, ease: .016, belt: .012 }); if (!veil) shirtCollar(m, B, .98); sleeves(m, B, { to: long ? .872 : 1.13, ease: .022, end: 'open', watch: 6 })
    if (rok) { skirt(m, B, { from: .985, to: .16, ease: .018, waist: .024, flare: .012, wave: .008 }); calves(m, B, .24) } else { trouserSeat(m, B, .012, .988); legs(m, B, { loose: .08 }) } shoes(m, q.female ? 'flat' : 'boot', B, .99)
    boards(m, B, 8, veil ? .034 : .014); belt(m, B, 1, { y: .984, h: .02, e: rok ? .028 : .024, k: 9 }); { const g = grip(B, -1), w = held(n), c = v3(g.x - .016, g.y - .19, g.z); brick(m, c, v3(.042, .125, .185), w, { taper: 0, uv: (s, x, y) => TAS.at(s < 2 ? x * 28 : 30 + (s === 3 ? 1 - x : x) * 70, y * 18) }); for (const s of [1, -1]) bar(m, w, c.clone().add(v3(0, .12, s * .06)), v3(g.x, g.y - .004, g.z + s * .042), .008, swatch(10)()); bar(m, w, v3(g.x, g.y - .003, g.z - .044), v3(g.x, g.y - .003, g.z + .044), .0125, swatch(10)()) }
  },
  folds: (c, q) => foldAll(c, { w: 101, loose: .7, squeeze: .9, pile: .8, cuff: 90, skirt: skirted(q) ? 'pipe' : undefined }), drape: q => (skirted(q) ? 'rok' : 'celana') + (veiled(q.mane) || q.cut === 1),
  paint(b, q, cl) {
    const A = q.a, D = q.d, T = (t: number) => tone(A, t), veil = veiled(q.mane), long = veil || q.cut === 1, dk = T(-.45), PALE = '#f2ead2'; paintHeadOf(b, q, { hat: q.mane.startsWith('topi') ? T(-.12) : veil ? dk : '#25262d', hat2: q.mane.startsWith('topi') ? PALE : veil ? T(-.2) : '#34353f', veil: dk, face: { smile: .6 }, mark: (b, x, y) => { if (q.mane.startsWith('topi')) sign(b, 'cap', x, y - .3, .85, PALE, dk) } })
    paintTop(b, A, cl, { light: .22, belly: q.build === 'gempal' ? 104 : undefined, over: () => { buttons(b, A, 104, 142, 5, '#d9b860'); for (const s of [1, -1]) pocket(b, A, s * 15, 134, 14, 13, true)
      // card with a photo that was taken eleven years ago
      b.box(9.6, 116.4, 19, 129.6, '#fbf7ea'); b.box(9.6, 126, 19, 129.6, D); b.oval(14.3, 121.8, 2.1, 2.5, q.skin); b.box(11.4, 117.6, 17.2, 118.8, '#8a8478'); b.box(13.6, 129.4, 15, 133, '#c9ccc4'); badge(b, -15, 138, 13, '#2b2f26', PALE); badge(b, 15, 138, 13, PALE, '#2b2f26'); b.box(-19.6, 125, -18.4, 137, '#2f4a8a'); b.box(-17.4, 125, -16.2, 136, '#c8402f'); for (const s of [1, -1]) sign(b, 'cap', s * 58, 133, 6, PALE, dk) } })
    paintArm(b, A, cl, { ...(long ? { cuff: T(-.14), cuffAt: 89.4 } : { hem: 113, skin: q.skin }), over: () => { sign(b, 'cap', 0, 131, 4.8, PALE, dk); b.box(-17, 121, 17, 122.8, D) } }); if (!veil) paintCollar(b, T(.06), { edge: T(.3) })
    if (skirted(q)) { paintSkirt(b, q.c, cl, { hem: 16 }); paintCalves(b, veil ? T(-.4) : q.skin, 24) } else { paintTrousers(b, q.c, cl, { crease: true, wear: .18 }); paintSeat(b, q.c, cl, { wear: .3 }, SEAT) } paintShoe(b, q.shoe, '#100d0d', { hs: q.female ? 1.6 : 2.3, boot: true, toe: tone(q.shoe, .22) })
    const S = q.b; b.on(TAS, S, () => { const P = (t: number) => tone(S, t); b.wash(6, 0, 0, 100, 18, [P(.3), P(-.25)], 14, .5); b.box(30, 9.4, 100, 18, P(.12)); b.seam([30, 9.4, 100, 9.4], P(-.7), .6, .9); for (const x of [46, 84]) { b.box(x - 2.6, 6.6, x + 2.6, 18, P(-.3)); b.box(x - 3, 8, x + 3, 10.4, '#d9b860') } b.box(60, 11.4, 70, 15.4, '#f4efe0'); b.box(61.4, 13, 68.6, 13.8, '#8a8478'); b.fade(0, 0, 100, 4, P(-.7), .7, 0) }); smalls(b, { band: T(-.2), strap: '#c9a24e' }, [dk, '#d9b860', tone(S, -.35)])
  },
  hang(b, x, swing) { if (x.length > 1) hangLong(b, x); upright(b, x[x.length - 1], ARM_R, swing * .5, 0) },
  says: {
    hai: ['Berkasnya sudah difotokopi tiga, Mas?', 'Loketnya buka, Mas. Orangnya yang belum.', 'Lagi survei lapangan, Mas. Lapangannya warung.', 'Stempelnya dibawa Pak Kepala. Pak Kepalanya dibawa tamu.', 'Kalau mau urus surat, pagi. Paginya jam sepuluh.', 'Monggo, Mas. Rapat dulu. Konsumsinya sudah datang.'],
    tabrak: ['Awas, Mas, map-map ini urut tanggal!', 'Pelan, Mas. Baju ini baru disetrika buat Senin.', 'Lho, antre, Mas. Di jalan juga antre.'],
    blow: ['Mas! Ini baju dinas!', 'Ini ada formulirnya, Mas!'],
    todong: ['Ambil tasnya, Mas. Isinya gorengan rapat.', 'Mas, saya tinggal empat tahun lagi pensiun!'],
    fight: ['Saya buatkan surat peringatan satu!', 'Wani ta? Ini jam kerja, Mas!'],
    cool: ['Sudah. Kita selesaikan secara kekeluargaan.', 'Selesai. Tolong tanda tangan. Di udara saja.'],
    gawk: ['Tolong, ini jam pelayanan!', 'Lapor RT dulu, baru ke saya!'],
    scold: ['Mas, itu ada izinnya?', 'Ditaruh, Mas. Izinnya lama.'],
    run: ['Saya ada rapat!', 'Istirahat! Loket tutup!'],
    freeze: ['Ini kewenangan siapa, ya?'],
    help: ['Bisa berdiri, Mas? KTP-nya bawa?', 'Duduk dulu. Ini air mineral sisa rapat.'],
    grateful: ['Terima kasih. Saya buatkan surat keterangan jatuh.'],
    point: ['Itu! Arah kecamatan!'],
    maling: ['Maling! Yang berwenang mana!'],
  },
  air: {
    // belly first, thumb behind the buckle, the case hangs from the other hand
    base(q, t, k, h) { q.hp -= 2; q.sp -= 4; q.cp -= 2; q.np += 5; limb(q, 'L', [3, 28, 58, 80, 8, 44], k); limb(q, 'R', [-3, 11, 8, 12, 0, 78], h.R); limb(q, 'R', [-5, 14, 18, 26, 0, 40], k * (1 - h.R)) },
    // greets everybody: one nod for each step
    walk(w, p, k, h) { w.sp -= 3 * k; w.cp -= 1 * k; w.np += (4 + Math.max(0, Math.sin(p * TAU * .5)) * 5) * k; limb(w, 'R', [Math.sin(p * TAU) * 7 - 2, 11, 8, 12, 0, 80], k * h.R); w.oL += 7 * k; w.ny += Math.sin(p * .9) * 14 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [r * 9, 20, 10, 30, 0, 84], k * h.R); w.sp += 3 * k; w.np -= 3 * k; w.oL += 12 * k; w.eL += 10 * k; w.cr += r * 4 * k; w.hr *= 1 + .4 * k },
    habits: [
      // is it time to go home? It is nine o'clock
      { len: 3, play(q, t, e) { limb(q, 'L', [32, 18, 52, 84, -4, 34], e); q.np += 17 * e; q.ny += 12 * e } },
      { len: 2.8, play(q, t, e) { limb(q, 'L', [97, -8 + Math.sin(t * 5) * 1.5, 22, 116, 1, 20], e); q.np += 4 * e } },
      // waves at somebody from another counter
      { len: 3, play(q, t, e) { limb(q, 'L', [68, 46, -24, 96, Math.sin(t * 8) * 16, 6], e); q.nr -= 5 * e; q.np -= 3 * e; q.cp -= 2 * e } }], wait: [2, 5],
  },
}

const CELEMEK = new Frame(F.sq.r, -24, 24, 44, 134), KOTAK = new Frame([ex0 + 126, ey0, ex1, ey1], 0, 100, 0, 18)
/** Kitchen of the free school meals: apron to the shins, mask under the chin, green boots, and a stack of boxes that is warm underneath. */
export const mbg: Recipe = {
  label: 'Pegawai MBG', note: 'Masak dari jam dua pagi. Jam sembilan satu kelurahan sudah lapar.', female: true, age: .42, height: [.93, 1], ax: .175, head: 'short', outfit: 'tee',
  group: 'Petugas', hours: [[3, 13]], places: ['sekolah', 'pasar', 'kampung', 'jalan'], brave: .28, keeps: [], share: .012,
  mix: { women: .65, years: ['dewasa', 'muda', 'dewasa', 'dewasa', 'tua', 'muda'], builds: ['gempal', 'sedang', 'kurus', 'sedang', 'gempal'], men: ['bedah'], ladies: ['bedah', 'bergo', 'bedah', 'hijab', 'bedah'], sets: [['#f0b63c', '#2f7a78', '#4a5560', '#e2603a', '#3f7a4c'], ['#f4e6c4', '#d9603c', '#3f4a58', '#f2c24a', '#4a8a56'], ['#9fcbb0', '#345f8c', '#54493f', '#f2b03c', '#e0b23c'], ['#f3cdb0', '#3f8a5a', '#474a5c', '#e8543c', '#3a6f48'], ['#c9dcec', '#c4503c', '#4c4640', '#f4cf5a', '#dcaa38'], ['#f0dc8c', '#6a4a86', '#40524e', '#e8783c', '#3f7a4c']], prints: 2, cuts: 2, glasses: .12, tache: .35, first: { build: 'gempal', years: 'dewasa', face: 'matang', mane: 'bedah', female: true, skin: '#b67b52', hair: '#1f1713', glasses: false, print: 0, cut: 0 } },
  style: { stride: .88, arms: .85, sway: 1.15, stoop: 5, wide: .016, bounce: .75, toe: 9, crouch: 0 }, extra: [...SKIRT, [J.Chest, 0, 1.05, .34]], gear: [{ name: 'kotak makan', bones: [6], hand: 'both', if: q => q.v % 2 === 0 }],
  shape(m, q) {
    const { B, L } = headOf(m, q, { over: .02 }), veil = veiled(q.mane), long = veil || q.cut === 1; top(m, B, { hem: .86, ease: .018 }); if (!veil) neckBand(m, B, .016); sleeves(m, B, { to: long ? .93 : 1.14, ease: .022, end: 'open' }); trouserSeat(m, B, 0, 0); legs(m, B, { to: .3, loose: .3, rib: true, stop: true }); shoes(m, 'karet', B, 1, SHAFT); apron(m, B, { to: .47, top: 1.3, f: CELEMEK, ease: .03, tie: 8 })
    // neck strap of the apron, and the mask where masks live: below the chin
    if (!veil) for (const s of [1, -1]) m.loft([onFront(B, 1.29, s * .075, .032), onFront(B, 1.39, s * .078, .02), v3(s * .072, 1.47, .012), v3(s * .05, 1.492, -.07)].map(p => [-.009, .009].map(d => v3(p.x + d, p.y, p.z))), { uv: swatch(8), w: trunkAt, open: true, round: .3 })
    const o = veil ? 1.5 : .35, P = (k: 'a4' | 'a3' | 'a1' | 'c1', s: number, dy: number, dz: number) => { const [x, y, z] = L[k]; return hp3([s * (x * 1.03 + (k === 'c1' ? 0 : o)), y + dy - o * .4, z + dz + o]) }, row = (dy: number, dz: number) => [...(['a4', 'a3', 'a1'] as const).map(k => P(k, -1, dy, dz)), P('c1', 1, dy - .1, dz), ...(['a1', 'a3', 'a4'] as const).map(k => P(k, 1, dy, dz))]; m.loft([row(1.3, .5), row(-.3, .9), row(-1.9, -.4), row(-2.4, -2.6)], { uv: (i) => swatch(i % 3 ? 9 : 10)(), w: () => HEADW, open: true, round: .5 })
    if (q.v % 2 === 0) for (const [y, h, w] of [[1.0, .062, .185], [1.118, .05, .172]]) carton(m, 6, v3(0, y, .345), v3(w, h, .125), KOTAK)
  },
  folds: c => foldAll(c, { w: 100, loose: .9, pile: .6, cuff: 96 }), drape: q => String(veiled(q.mane) || q.cut === 1),
  paint(b, q, cl) {
    const A = q.a, K = q.b, D = q.d, veil = veiled(q.mane), long = veil || q.cut === 1, G = '#e6c96a', T = (t: number) => tone(K, t); paintHeadOf(b, q, { hat: veil ? tone(K, -.12) : '#eef0ea', hat2: veil ? D : K, weave: 'polos', face: { smile: .7, blush: .4 } })
    paintTop(b, A, cl, { light: .22, over: () => { if (q.print) for (let x = -56; x < 58; x += 7) b.box(x, 80, x + 1.6, 154, tone(A, .4), .8); backText(b, 'MBG', 122, 12, tone(K, -.1)) } }); paintArm(b, A, cl, { hem: long ? 95 : 115, skin: q.skin, over: () => { if (q.print) for (let x = -15; x < 17; x += 7) b.box(x, long ? 95 : 115, x + 1.6, 148, tone(A, .4), .8); b.box(-17, long ? 95 : 115, 17, long ? 98 : 118, K)
      // rubber gloves up to the middle of the arm
      b.box(-17, 82, 17, 94, G); b.wash(4, -17, 84, 17, 94, [tone(G, .4), tone(G, -.25)], 6, .5); b.haze([-6, 93, -5, 84], 2, tone(G, .6), .6); b.box(-17, 92.6, 17, 94.6, tone(G, -.2)); for (const s of [1, -1]) b.fade(s * 17, 82, s * 9, 94, tone(G, -.6), .5, 0, true) } })
    for (const f of [F.back, F.palm]) b.on(f, G, () => { b.wash(4, -5, -20, 6, 0, [tone(G, .35), tone(G, -.2)], 4, .5); for (const z of [2.35, .14, -2.03]) b.haze([z, -6.8, z * .98, -17], .6, tone(G, -.65), .85); b.fade(-6, -13, 7, -21, tone(G, -.4), 0, .4) })
    b.on(CELEMEK, K, () => {
      b.wash(8, -24, 44, 24, 134, [T(.25), T(-.2)], 13, .4); for (const [x, d] of [[-17, -2], [-6, -1], [7, 1], [17, 2]]) { b.haze([x, 96, x + d, 70, x + d * 1.6, 46], 2.2, T(-.6), .5); b.haze([x + 2, 96, x + d + 2, 70, x + d * 1.6 + 2, 46], 1.6, T(.4), .4) } b.box(-24, 98.6, 24, 102, T(-.3)); b.fade(-24, 98, 24, 92, T(-.6), .5, 0)
      // our own letters, our own words
      b.box(-24, 128.6, 24, 134, D); b.text('MBG', 0, 118.6, 14, '#fff6de'); b.text('MANGAN BARENG GUYUB', 0, 108.4, 3.1, '#fff6de'); b.mark([-13, 105.2, 0, 104, 13, 105.2], 1, D, 1, .1, .1)
      b.box(-15, 66, 15, 88, T(.1)); b.seam([-15, 88, 15, 88], T(-.6), .9, .85); b.seam([-15, 66, 15, 66], T(-.5), .6, .8); b.seam([0, 66, 0, 88], T(-.5), .6, .7); b.poly([4, 86, 7, 86, 8, 96, 5.4, 96], '#e9ddc0'); b.oval(6.8, 97, 2.6, 3.2, '#e9ddc0'); b.box(-24, 44, 24, 47.6, D); for (const [x, y, r] of [[-9, 58, 2.6], [12, 100, 1.8], [-4, 78, 1.6], [15, 60, 2]]) b.soft(x, y, r * 1.4, r, '#f0d9a0', .6) })
    const R = q.shoe; b.on(SHAFT, R, () => { b.haze([-7, 34, -6, 20, -8, 6], 4, tone(R, .7), .8); b.box(-27, 32, 27, 36, tone(R, -.25)); b.wash(5, -27, 4, 27, 12, ['#8a7a5a'], 6, .3) }); paintTrousers(b, q.c, cl, { wear: .2, over: () => b.fade(-27, 29, 27, 39, tone(q.c, -.7), .7, 0) }); paintShoe(b, R, '#e8dfc4', { hs: 2.6, boot: true, toe: tone(R, .2) })
    // food boxes: pale lids, a band of colour, steam holes
    b.on(KOTAK, '#dfe5e4', () => { b.wash(5, 0, 0, 100, 18, ['#ffffff', '#b3c0c2'], 14, .5); b.box(0, 13.6, 100, 18, '#f6f3e6'); b.seam([0, 13.4, 100, 13.4], '#6f7c80', .5, .9); b.box(0, 5, 100, 9.6, K); b.c.save(); b.c.scale(1.5, 1); for (const x of [25, 75]) b.text('MBG', x / 1.5, 7.4, 4, '#fff6de'); b.c.restore(); for (const x of [10, 40, 60, 90]) b.box(x - 1.4, 11.6, x + 1.4, 15.4, D); b.fade(0, 0, 100, 4, '#5a686c', .6, 0) }); smalls(b, { band: tone(A, -.1), strap: '#c9ccc4', cloth: K }, [T(-.12), '#a9cfe0', '#d3e6ee'])
  },
  hang(b, x, swing) { hangSkirt(b, x); /* sitting down, the apron lies on the thighs */ for (const i of [0, 1, 2]) x[i].rotation.x += .17 * smooth(-1, -1.45, x[i].rotation.x); x[6].rotation.set(0, 0, swing * .04) },
  says: {
    hai: ['Mari, Mas. Baru turun dari kompor ini.', 'Menunya soto hari ini. Bukan buat sampeyan, ya.', 'Dari jam dua pagi, Mas. Bawang saja sekarung.', 'Tempenya digoreng, sayurnya disembunyikan. Trik lama.', 'Tinggal satu rak, terus duduk. Satu rak.', 'Kotaknya balik semua. Sayurnya juga, sedikit.'],
    tabrak: ['Awas panas, Mas! Kuahnya!', 'Eh, eh! Telurnya dihitung ini!', 'Pelan, Mas. Tangan ini tinggal dua.'],
    blow: ['Heh! Tangan ini habis ngupas dua ratus wortel!', 'Kaget aku, Mas! Untung kotaknya kosong.'],
    todong: ['Ampun, Mas. Celemekku saja, celemek.', 'Jangan, Mas. Besok masak lagi aku.'],
    fight: ['Tak siram kuah lho!', 'Sini, bantu cuci panci sekalian!'],
    cool: ['Sudah. Aku masih harus cuci panci.', 'Wis. Makan dulu sana.'],
    gawk: ['Sudah, sudah! Lapar itu, makanya marah!', 'Ada yang mau makan, nggak usah ribut!'],
    scold: ['Ditaruh, Mas. Di dapur saja pisauku dikunci.'],
    run: ['Panci! Eh, tolong!', 'Matikan kompornya! Lari!'],
    freeze: ['Ya ampun, kagetku.'],
    help: ['Minum dulu, Mas. Teh, manis.', 'Sudah makan belum? Pantes.'],
    grateful: ['Suwun, Mas. Kotaknya nggak apa-apa, kan?'],
    duduk: ['Akhirnya duduk. Kakiku masih ada.', 'Lima menit. Sepuluh. Besok jam dua lagi.', 'Dua ratus empat puluh kotak. Aku sendiri belum sarapan.', 'Yang habis duluan mesti ayamnya.'],
  },
  air: {
    // both arms under the boxes; without them one fist in the tired back
    base(q, t, k, h) { q.sp += 1; q.np -= 1; const H = h.R; limb(q, 'L', [14, 5, 16, 74, 6, 30], H); limb(q, 'R', [14, 5, 16, 74, 6, 30], H); q.sp -= 5 * H; q.cp -= 2 * H; limb(q, 'L', [-22, 34, 70, 96, -6, 48], k * (1 - H)); limb(q, 'R', [-5, 14, 18, 30, 0, 30], k * (1 - H)) },
    walk(w, p, k, h) { const H = h.R; limb(w, 'L', [14, 5, 16, 74, 6, 30], k * H); limb(w, 'R', [14, 5, 16, 74, 6, 30], k * H); w.sp -= 5 * k * H; w.np -= 1 * k; w.cy *= 1 - .7 * k * H; w.hr *= 1 + .2 * k; for (const n of ['L', 'R']) w['e' + n] += 12 * k * (1 - H) },
    run(w, p, k, h) { const H = h.R, r = Math.sin(p * TAU); limb(w, 'L', [16, 5, 16, 78, 6, 34], k * H); limb(w, 'R', [16, 5, 16, 78, 6, 34], k * H); w.sp += (3 - 6 * H) * k; w.oL += 10 * k * (1 - H); w.oR += 10 * k * (1 - H); w.cr += r * 3 * k },
    habits: [
      // wipes the forehead with the back of the arm: the glove smells of onion
      { len: 3.2, play(q, t, e, h) { limb(q, 'R', [104, -4 + Math.sin(t * 3) * 6, 40, 112, -14, 30], e * (1 - h.R)); q.np -= 7 * e; q.nr += 4 * e; q.sp -= 2 * e } },
      // straightens a back that has been bent since two in the morning
      { len: 3.6, play(q, t, e, h) { const s = Math.sin(Math.min(1, t / 3.6) * Math.PI) * (1 - h.R); limb(q, 'L', [-24, 34, 70, 96, -6, 48], e * (1 - h.R)); limb(q, 'R', [-24, 34, 70, 96, -6, 48], e * (1 - h.R)); q.sp -= 13 * s * e; q.cp -= 7 * s * e; q.np -= 6 * s * e } },
      // counts again. Two hundred and forty. There were two hundred and forty-one
      { len: 3.4, play(q, t, e, h) { limb(q, 'R', [48 + flick(t % .8, .1, .6) * 8, 14, -6, 62, 0, 58], e * (1 - h.R)); q.np += 7 * e; q.ny += Math.sin(t * 1.8) * 18 * e } }], wait: [1.8, 4.6],
  },
}

const jubah = (q: Paints) => q.cut === 3, KAIN = new Frame([EXT.r[0], EXT.r[1], EXT.r[0] + 120, EXT.r[3]], 0, 100, 0, 18), KAIN2 = new Frame(F.sq.r, 0, 100, 0, 18)
/** Priest: black shirt with one white corner at the throat, or a plain white robe; an umbrella for him and one more person, and time for everybody. */
export const pastur: Recipe = {
  label: 'Pastur', note: 'Tahu kapan hujan. Payungnya selalu cukup buat berdua.', female: false, age: .7, height: [.95, 1.02], ax: .178, head: 'short', outfit: 'shirt',
  group: 'Warga', hours: [[6, 11], [15, 20]], places: ['taman', 'kampung', 'jalan', 'kafe'], brave: .5, keeps: [], share: .003,
  mix: { women: 0, years: ['tua', 'dewasa', 'muda', 'dewasa', 'tua'], builds: ['kurus', 'sedang', 'gempal', 'sedang', 'ringkih'], men: ['sisir', 'botak', 'klimis', 'belah', 'cepak'], sets: [['#25272e', '#5a4a3c', '#2a2b31', '#7a3f36', '#1d1917'], ['#2b2a2d', '#3f4a58', '#2e2c2f', '#3f6a5a', '#3a2620'], ['#22262b', '#6a6250', '#282b30', '#4a5a86', '#1d1917'], ['#2a2830', '#4a3a40', '#312f36', '#8a6a34', '#2a201b'], ['#262a2c', '#54604c', '#2b2f31', '#6a4a72', '#1d1917'], ['#2c2826', '#5c5f66', '#33302e', '#3a7078', '#33251e']], prints: 2, cuts: 4, glasses: .55, tache: .12, first: { build: 'kurus', years: 'tua', face: 'lonjong', mane: 'sisir', skin: '#c08a60', hair: '#b4b0aa', glasses: true, tache: '', goatee: 0, print: 0, cut: 0 } },
  style: { stride: .86, arms: .6, sway: .7, stoop: 4, wide: 0, bounce: .65, toe: 9, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1), t: Extra = [[J.HaR, g.x, g.y, g.z]]; return jubah(q) ? [...LONG, ...t] : t }, gear: [{ name: 'payung', bones: [-1], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q), robe = jubah(q), coat = q.cut === 1, long = q.cut !== 0, n = robe ? 12 : 0
    if (robe) { top(m, B, { hem: .95, ease: .02 }); skirt(m, B, { from: .985, to: .085, ease: .024, waist: .026, flare: .03, wave: .014 }); calves(m, B, .2) } else { if (coat) { inner(m, B, .945, .002); shell(m, B, { hem: .86, ease: .026, open: [[.86, .07], [1.02, .052], [1.16, .05], [1.32, .058], [1.46, .064]] }) } else top(m, B, { hem: .965, ease: .014, belt: .008 }); trouserSeat(m, B, .008, .985); legs(m, B, { loose: .06 }) }
    standCollar(m, B, .042); sleeves(m, B, { to: long ? .872 : 1.13, ease: robe ? .027 : .02, end: 'open', watch: 6 }); shoes(m, 'boot', B, .98)
    // a closed umbrella: point, folded cloth, stick, bent handle
    const g = grip(B, -1), w = held(n), at = (y: number) => v3(g.x, g.y + y, g.z), f = robe ? KAIN2 : KAIN, R = (y: number, r: number) => octo(7, g.x, g.y + y, g.z, r, r, r, .8); bar(m, w, at(-.78), at(-.68), .006, swatch(10)(), 4); m.loft([R(-.7, .012), R(-.6, .026), R(-.34, .037), R(-.17, .03), R(-.13, .02)], { uv: (i, j) => f.at(j * 14, i * 4.4), w: () => w, round: .6, crease: 40 }); bar(m, w, at(-.15), at(.03), .0095, swatch(9)(), 5); bar(m, w, at(.03), v3(g.x, g.y + .05, g.z + .055), .012, swatch(9)(), 5); bar(m, w, v3(g.x, g.y + .05, g.z + .055), v3(g.x, g.y + .012, g.z + .082), .012, swatch(9)(), 5)
    if (robe) belt(m, B, 8, { y: .995, h: .015, e: .034 })
  },
  folds: (c, q) => foldAll(c, { w: 101, loose: jubah(q) ? 1.1 : .75, squeeze: .8, pile: .8, cuff: 90, skirt: jubah(q) ? 'pipe' : undefined }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const robe = jubah(q), coat = q.cut === 1, A = robe ? '#f1ecdd' : q.a, C = coat ? q.b : A, T = (t: number) => tone(C, t), P = q.d; paintHeadOf(b, q, { face: { smile: 1, open: .8, browY: .4 } })
    paintTop(b, C, cl, { light: robe ? .12 : .34, over: () => { if (coat) { lapels(b, C, { low: 106, wide: 11 }); for (const s of [1, -1]) { b.box(s * 19, 95, s * 31, 97.6, T(.12)); b.seam([s * 19, 95, s * 31, 95], T(-.6), .5, .85) } } else if (robe) { b.box(-1.8, 90, 1.8, 154, T(-.05)); b.seam([-2, 90, -2, 154], T(-.45), .5, .7); for (let y = 96; y < 150; y += 7) b.oval(0, y, .8, .8, tone(P, -.1)) } else { buttons(b, A, 104, 144, 5, '#3a3c44'); pocket(b, A, 18, 131, 13, 13); b.box(20, 126, 21, 134, '#c9ccc4') } } })
    paintArm(b, C, cl, q.cut === 0 ? { hem: 113, skin: q.skin } : { over: () => { b.box(-17, 84, 17, coat ? 88 : 89.6, coat ? A : T(robe ? -.08 : .12)); b.seam([-17, 90, 17, 90], T(-.6), .5, .8) } }); if (coat) paintInner(b, A, cl, { over: () => buttons(b, A, 100, 146, 6, '#3a3c44') })
    // the white corner: only in front, only a finger wide
    paintCollar(b, robe ? T(.06) : A, { edge: tone(robe ? C : A, robe ? .3 : .12) }); b.on(F.x1, robe ? A : A, () => { const K = robe ? T(.04) : A; b.wash(5, 0, 0, 100, 50, [tone(K, .24), tone(K, -.2)], 18, .4); b.fade(0, 50, 100, 26, tone(K, -.7), .8, 0); b.box(42.6, 0, 57.4, 34, '#fbf8ee'); b.fade(42.6, 34, 57.4, 22, '#b9b2a2', .7, 0); for (const x of [42.6, 57.4]) b.seam([x, 0, x, 34], tone(K, -.6), .9, .8) })
    if (robe) { paintSkirt(b, C, cl, { hem: 12, k: .9, over: () => { for (let y = 14; y < 98; y += 8) b.oval(0, y, .8, .8, tone(P, -.1)); b.seam([-2, 8, -2, 98], T(-.4), .5, .6); b.haze([9, 97, 10, 70, 9, 62], 2, P, .9) } }); paintCalves(b, '#2a2b31', 22) } else { paintTrousers(b, q.c, cl, { crease: true, wear: .14 }); paintSeat(b, q.c, cl, { wear: .1, over: () => { b.box(-58, 95, 58, 99.6, '#1b1614'); b.box(-3, 94.6, 3, 100, '#c9ccc4') } }, SEAT) } paintShoe(b, q.shoe, '#141011', { hs: 2.3, boot: true, toe: tone(q.shoe, .2) })
    b.on(robe ? KAIN2 : KAIN, P, () => { b.wash(5, 0, 0, 100, 18, [tone(P, .25), tone(P, -.3)], 16, .5); for (let x = 5; x < 100; x += 14) { b.haze([x, 0, x + 3, 18], 3, tone(P, -.65), .7); b.haze([x + 5, 0, x + 8, 18], 2, tone(P, .45), .5) } b.box(0, 12.6, 100, 14, tone(P, -.5)) }); smalls(b, { band: robe ? T(.06) : A, strap: '#c9a24e' }, [tone(P, .1), '#8a5a34', '#c9ccc4'])
  },
  hang(b, x, swing) { if (x.length > 1) hangLong(b, x); upright(b, x[x.length - 1], ARM_R, swing * 1.2) },
  says: {
    hai: ['Mari, Mas. Gunungnya kelihatan. Sore pasti hujan.', 'Sudah makan, Mas? Di ujung sana sotonya baru matang.', 'Bawa payung? Kalau tidak, sini, cukup buat berdua.', 'Dinginnya enak, ya. Enak buat orang yang tidak mandi pagi.', 'Pisang goreng saya habis dua. Eh, tiga. Harus jujur.', 'Monggo, Mas. Pelan-pelan, tanjakannya tidak lari.', 'Apelnya manis tahun ini. Kebanyakan hujan, kata yang punya.', 'Salam buat ibu di rumah, ya. Masih suka bikin rawon?'],
    tabrak: ['Tidak apa-apa, Mas. Jalannya memang sempit.', 'Oh, maaf, maaf. Payung saya yang panjang.', 'Pelan saja, Mas. Hujannya masih nanti sore.'],
    blow: ['Tidak apa-apa. Mas lagi capek, ya?', 'Aduh. Sudah, duduk dulu. Mas belum makan, ya?'],
    todong: ['Pelan-pelan, Mas. Saya dengarkan.', 'Tidak usah buru-buru. Bicara saja.'],
    cool: ['Sudah, ya. Mari, saya traktir teh.'],
    gawk: ['Sudah, sudah. Mari duduk dulu.', 'Pelan-pelan. Semua orang ini tetangga.'],
    scold: ['Ditaruh dulu, Mas. Kita ngeteh.', 'Mas, itu berat. Taruh saja di situ.'],
    run: ['Mari, semua, minggir dulu.'],
    freeze: ['Tenang, ya. Tenang.'],
    help: ['Pegang tangan saya, Mas. Pelan.', 'Duduk dulu. Saya temani sampai enak.', 'Sudah, tidak apa-apa. Saya carikan teh hangat.'],
    grateful: ['Terima kasih, Mas. Lutut ini memang suka cari perhatian.'],
  },
  air: {
    base(q, t, k, h) { q.sp += 2; q.cp += 1; q.np += 1; limb(q, 'R', [4, 20, 30, 56, -20, 66], h.R); limb(q, 'R', [16, 8, 52, 86, 8, 40], k * (1 - h.R)); limb(q, 'L', [16, 8, 52, 84, 8, 40], k); q.nr += Math.sin(t * .7) * 3 * k },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'R', [5 + r * 13, 18, 18, 48 - r * 6, -20 + r * 8, 68], k * h.R); limb(w, 'L', [-19, 20, 95, 72, 0, 40], k); w.np += 1 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.sp += 4 * k; w.np -= 6 * k; limb(w, 'R', [22 + r * 10, 22, 12, 78, 0, 76], k * h.R); limb(w, 'L', [16 - r * 14, 18, 24, 84, 0, 50], k) },
    habits: [
      // palm up, one eye on the mountain: it will rain at three
      { len: 3.8, play(q, t, e) { limb(q, 'L', [54, 22, -54, 66, -10, 6], e); q.np -= 19 * e; q.ny += 14 * e; q.cp -= 4 * e; q.nr += Math.sin(t * 1.6) * 5 * e } },
      { len: 3, play(q, t, e) { limb(q, 'L', [70, 40, -20, 100, Math.sin(t * 7) * 14, 4], e); q.nr -= 5 * e; q.np += 2 * e } },
      // "Sudah makan?" and a pat on his own belly
      { len: 3, play(q, t, e) { const s = Math.max(0, Math.sin(t * 7)); limb(q, 'L', [16 - s * 3, 22 + s * 5, 52, 88, 12, 12], e); q.np += 5 * e; q.nr += 6 * e } }], wait: [2, 5],
  },
}

const LENGAN = new Frame(F.sq.r, -17, 17, 84, 148), PITA = new Frame(BX.r, 0, 14, 0, 100)
/** Monk: a robe the colour of autumn or of clay, one shoulder bare in sixteen degrees, a cloth bag, sandals, and steps that never hurry. */
export const biksu: Recipe = {
  label: 'Biksu', note: 'Jalan pagi. Tidak buru-buru, tapi tidak pernah telat.', female: false, age: .6, height: [.94, 1.01], ax: .178, head: 'short', outfit: 'gamis',
  group: 'Warga', hours: [[5, 9]], places: ['kampung', 'taman', 'jalan', 'kebun'], brave: .6, keeps: [], share: .008,
  mix: { women: 0, years: ['tua', 'dewasa', 'muda', 'dewasa', 'muda'], builds: ['kurus', 'sedang', 'ringkih', 'gempal', 'kurus', 'sedang'], men: ['gundul'], team: 3, sets: [['#c8702c', '#8f4a22', '#c06826', '#7a5a3a', '#5a3a26'], ['#96552f', '#6a3a24', '#8f4f2b', '#a88a52', '#3a2a22'], ['#d2852f', '#9a5422', '#ca7d2a', '#6a4a34', '#6a4630'], ['#a8602c', '#743f22', '#a05a28', '#8a7a5a', '#4a3024'], ['#c0622a', '#84431f', '#b85c26', '#b09a68', '#33261f'], ['#8a4f34', '#5f3526', '#834a30', '#7f6a48', '#5a3a26']], prints: 1, cuts: 2, glasses: .3, tache: 0, first: { build: 'kurus', years: 'tua', face: 'lonjong', mane: 'gundul', skin: '#b67b52', hair: '#6b6764', tache: '', goatee: 0, glasses: false, cut: 0 } },
  style: { stride: .74, arms: .35, sway: .5, stoop: 3, wide: -.004, bounce: .45, toe: 7, crouch: 0 }, extra: [...LONG, [J.Hips, .17, 1.0, -.02]], gear: [{ name: 'tas kain', bones: [12], hand: '' }],
  shape(m, q) {
    const { B } = headOf(m, q, { slope: 1.7 }); top(m, B, { hem: .93, ease: .007 }); skirt(m, B, { from: 1.0, to: .15, ease: .024, waist: .03, flare: .012, wave: .012 }); calves(m, B, .24); shoes(m, 'sandal', B)
    // one arm out in the cold, the other one under the cloth
    bareArms(m, B, { only: -1, f: LENGAN }); sleeves(m, B, { to: .985, ease: .034, end: 'open', only: 1 }); sling(m, B, -1, PITA, trunkAt, .098, .002)
    // the end of the robe falls from the shoulder down the back
    m.loft([[1.468, .112, .02], [1.38, .118, .05], [1.22, .112, .056], [1.05, .104, .06], [.9, .092, .058]].map(([y, x, e], i) => [-1, 0, 1].map(j => { const X = x + j * (.045 + i * .006), p = i ? onBack(B, y, X, e) : v3(X, y, -.06); if (!j) p.z -= .01; return p })), { uv: (i, j) => PITA.at(j * 7, 100 - i * 24), w: p => (p.y > 1.02 ? trunkAt(p) : [J.Spine, .5, J.Hips, .5]), open: true, round: .5, crease: 40 })
    caseStrap(m, B, 1, 6, .05); hipCase(m, B, 12, 1, v3(.03, .13, .14), AX)
  },
  folds: c => foldAll(c, { w: 103, loose: 1.05, cuff: 100, skirt: 'wrap' }),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), S = (t: number) => flesh(q.skin, t); paintHeadOf(b, q, { face: { smile: .8, open: .72, browY: .4, frown: false } })
    /** pleats that run from the hip to the other shoulder */
    const pleat = () => { for (let i = -3; i < 7; i++) { b.haze([-34 + i * 7, 96, -10 + i * 7, 122, 16 + i * 6, 152], 1.9, T(-.42), .45); b.haze([-32 + i * 7, 96, -8 + i * 7, 122, 18 + i * 6, 152], 1.4, T(.28), .36) } }
    paintTop(b, A, cl, { k: .7, light: .3, under: pleat, over: () => {
      const bare = [-30, 110, -14, 126, 9, 156, -58, 158, -58, 136, -46, 124]; b.poly(bare, q.skin); b.poly([58, 136, 54, 146, 50, 158, 58, 158], q.skin); b.soft(-18, 134, 11, 7, S(.3), .5); b.soft(-15, 127, 9, 3, S(-.4), .4); b.haze([-26, 148, -14, 146, -3, 147], 1.4, S(-.45), .6); b.haze([-26, 150, -14, 148.4, -4, 149], 1.2, S(.4), .5); b.soft(-30, 120, 6, 14, S(-.6), .6); b.soft(-45, 140, 9, 8, S(.25), .4); b.oval(-16.6, 128.6, 1.1, .9, S(-.45), .8)
      b.mark([-32, 109, -14, 126, 10, 157], 2.6, T(-.5), .9, .05, .05); b.mark([-33, 107, -15, 124.4, 8.6, 156], 1.4, T(.35), .8, .05, .05); b.mark([-58, 135, -46, 123, -30, 109], 2.4, T(-.5), .9, .05, .05) } })
    paintArm(b, A, cl, { hem: 98.6, skin: q.skin, over: () => { for (const x of [-9, -2, 6, 12]) { b.haze([x, 146, x - 1, 122, x + 1, 100], 2, T(-.42), .45); b.haze([x + 2, 146, x + 1, 122, x + 3, 100], 1.5, T(.28), .36) } b.box(-17, 98.6, 17, 101.4, q.b) } })
    b.on(LENGAN, q.skin, () => { b.wash(7, -17, 84, 17, 148, [S(.18), S(-.2), S(.05)], 9, .35); b.soft(-1, 138, 10, 9, S(.4), .5); b.soft(-6, 120, 5, 9, S(.3), .4); b.soft(-5, 102, 4.4, 9, S(.36), .5); b.haze([-10, 131, -2, 127, 7, 131], 1.8, S(-.5), .5); b.haze([-13, 113.4, -8.5, 111.4, -4, 113.4], 1.4, S(-.55), .6); b.haze([2, 128, 1, 120, 3, 114], 1.6, S(-.4), .4); for (const s of [1, -1]) b.fade(s * 17, 84, s * 9, 148, S(-.6), .65, 0, true); b.fade(-17, 89, 17, 84, S(-.3), 0, .4) })
    b.on(PITA, A, () => { b.wash(6, 0, 0, 14, 100, [T(.24), T(-.2)], 9, .4); for (const x of [1.4, 4, 6.8, 9.6, 12]) { b.haze([x, 0, x + .8, 50, x, 100], 1.2, T(-.42), .5); b.haze([x + 1.1, 0, x + 1.8, 50, x + 1.1, 100], 1, T(.26), .4) } b.box(0, 0, .9, 100, q.b); b.box(13.1, 0, 14, 100, q.b) })
    paintSkirt(b, q.c, cl, { hem: 17 }); paintCalves(b, q.skin, 24); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.35), 2, { dust: .2 })
    b.on(AX, q.d, () => { const D = (t: number) => tone(q.d, t); b.wash(6, 0, 0, 100, 50, [D(.3), D(-.22)], 18, .5); for (let y = 2; y < 50; y += 2.4) b.seam([0, y, 100, y], D(-.35), .4, .4); b.box(28, 36, 100, 50, D(.14)); b.seam([28, 36, 100, 36], D(-.65), 1, .9); b.oval(64, 38, 2, 2, q.b); b.fade(0, 0, 100, 9, D(-.7), .6, 0) }); smalls(b, { band: A, strap: tone(q.d, -.15) })
  },
  hang(b, x, swing) { hangLong(b, x); x[12].rotation.set(Math.abs(swing) * .3, 0, swing * .22) },
  says: {
    hai: ['Mari, Mas. Kabutnya bagus hari ini.', 'Pelan-pelan saja, Mas. Warungnya belum buka.', 'Dingin, ya. Yang di pundak lebih dulu tahu.', 'Bunganya mekar semalam. Coba dilihat, sebentar saja.', 'Sudah sarapan, Mas? Tahu hangat enak jam segini.', 'Kucing itu tiap pagi ikut kami. Hari ini dia duluan.'],
    tabrak: ['Tidak apa-apa. Silakan, Mas duluan.', 'Maaf, Mas. Saya sedang lihat awan.'],
    blow: ['Tidak apa-apa, Mas.', 'Mas sendiri tidak apa-apa?'],
    todong: ['Pelan-pelan, Mas.', 'Silakan. Tidak apa-apa.'],
    cool: ['Terima kasih, Mas. Hati-hati di jalan.'],
    gawk: ['Pelan-pelan, Mas.', 'Mari, minggir sebentar.'],
    scold: ['Mungkin ditaruh dulu, Mas.'],
    run: ['Mari, lewat sini.'],
    freeze: ['Tenang.', 'Tidak apa-apa.'],
    help: ['Napas pelan. Kami tunggu.', 'Minum dulu, Mas.'],
    grateful: ['Terima kasih, Mas. Sandalnya masih dua.'],
  },
  air: {
    // one hand in the other, low in front, and looking at what is there
    base(q, t, k) { q.np += 2; q.hr *= .5; q.sr *= .5; q.px *= .5; limb(q, 'L', [16, 2, 52, 70, 6, 30], k); limb(q, 'R', [18, 1, 50, 72, 6, 30], k); q.ny += Math.sin(t * .34) * 16 * k; q.np += Math.sin(t * .5) * 3 * k },
    // every step is put down as if somebody were asleep
    walk(w, p, k) { limb(w, 'L', [15, 2, 52, 68, 6, 30], k); limb(w, 'R', [17, 1, 50, 70, 6, 30], k); w.np += 5 * k; w.cy *= 1 - .7 * k; w.hr *= 1 - .4 * k; w.py *= 1 - .4 * k },
    // even in a hurry one hand keeps the robe
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [12, 18, 58, 78, 8, 66], k); limb(w, 'R', [10 - r * 14, 16, 20, 70, 0, 40], k); w.sp += 3 * k; w.np -= 4 * k },
    habits: [
      // a bow of the head, palms together: good morning to a cat
      { len: 3.4, play(q, t, e) { const s = smooth(.5, 1.1, t) * smooth(2.7, 2, t); limb(q, 'L', [42, 2, 48, 116, -20, 2], e); limb(q, 'R', [42, 2, 48, 116, -20, 2], e); q.np += 14 * s * e; q.sp += 7 * s * e; q.cp += 4 * s * e } },
      // the mountain is out of the clouds today
      { len: 4.2, play(q, t, e) { q.np -= 15 * e; q.cp -= 4 * e; q.ny += Math.sin(t * .9) * 18 * e } },
      { len: 3, play(q, t, e) { const s = Math.sin(t * 5); limb(q, 'R', [18, 20, 40, 118 + s * 3, 6, 26], e); q.nr += 4 * e; q.np += 6 * e } }], wait: [3, 7],
  },
}

export const SERAGAM = { tentara, dokter, pnshijau, mbg, pastur, biksu }
