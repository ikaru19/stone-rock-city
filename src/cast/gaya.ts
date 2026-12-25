import * as THREE from 'three'
import { lerp, smooth, v3 } from '../util'
import { Frame, J, XY, pair } from './mould'
import { Brush, TAU, blend, flesh, rgb, tone } from './brush'
import { F, Row, arm, brick, hand, leg, octo, swatch } from './body'
import { limb } from './air'
import { Body, bodyOf, girth } from './mix'
import { UNDER, headOf, paintHeadOf } from './manes'
import { bar, gem, grip, held, onBack, onFront, trunkAt, upright } from './gear'
import { backText } from './kit'
import { EXT, SEAT, bareArms, buttons, checks, foldAll, inner, legs, neckBand, neckCloth, paintArm, paintCollar, paintInner, paintNeckCloth, paintSeat, paintShin, paintShoe, paintTop, paintTrousers, pocket, shell, shirtCollar, shoes, sleeves, smalls, standCollar, top, trouserSeat } from './dress'
import type { Mould } from './mould'
import type { Recipe } from './types'

/* ================================================================== *
 *  GAYA: people you know by their outline, long before their face     *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }

/* ---- gym ---- */
/** Bare arms that were somebody's whole year: round shoulders, a deep notch, then the biceps. */
function bigArms(m: Mould, B: Body) {
  const k = B.arm / 1.42; for (const s of [1, -1]) { arm(m, s, B.ax, ([[1.436, .022, .034, .036, -.074], [1.422, .05, .058, .062, -.036], [1.385, .072, .073, .078, -.01], [1.33, .079, .077, .081, .004], [1.272, .066, .072, .072, .002], [1.205, .068, .09, .078], [1.15, .056, .068, .066], [1.112, .053, .061, .064], [1.06, .063, .069, .064], [1.0, .059, .061, .058], [.93, .043, .044, .043], [.862, .035, .036, .035]] as Row[]).map(([y, x, a, b, d = 0]): Row => [y, x * k, a * k, b * k, d, .002])); hand(m, s, B.ax, B.hand, { watch: s > 0 ? 6 : undefined }) }
}
/** Shaker bottle in the fist, lid up when the elbow bends. */
function shaker(m: Mould, B: Body, i: number, f: Frame, lid: number) {
  const g = grip(B, -1), w = held(i), R = (z: number, r: number) => octo(8, 0, 0, 0, r, r, r, .74).map(p => v3(g.x + .014 + p.x, g.y + p.z, g.z + z)); m.loft([R(-.085, .034), R(-.075, .038), R(.07, .045)], { uv: (e, j) => f.at(j * 12.5, [0, 1.5, 18][e]), w: () => w, a: f.at(4, 0), round: .6, crease: 50 })
  m.loft([R(.07, .048), R(.105, .048), R(.115, .038), R(.118, .018), R(.142, .016)], { uv: swatch(lid), w: () => w, b: swatch(lid)(), round: .4, crease: 40 })
}
/** Big arms, a singlet with more air than cloth, a towel, a shaker. The legs are for tomorrow. */
export const gym: Recipe = {
  label: 'Anak gym', note: 'Hari kaki itu besok. Dari tahun lalu juga besok.', female: false, age: .3, height: [.96, 1.03], ax: .232, head: 'short', outfit: 'tee',
  group: 'Warga', hours: [[6, 10], [15, 22]], places: ['jalan', 'alun-alun', 'taman', 'toko', 'kampus'], brave: .72, keeps: [], share: .012, grit: { might: .22, breath: .55 },
  says: {
    hai: ['Mas, latihan juga? Nggak kelihatan, soalnya.', 'Bentar, set terakhir. Dari tadi memang set terakhir.', 'Tempe itu proteinnya tinggi, lho.', 'Kaki? Besok. Hari ini lengan.'],
    tabrak: ['Awas, Mas. Ini baru jadi, belum kering.', 'Santai. Anggap saja pemanasan.', 'Kena bahu saya ya? Maaf, memang lebar.'],
    blow: ['Heh! Itu otot mahal!', 'Aduh... pas di yang kemarin dilatih!'], hit: ['Kakiku! Jarang dilatih, sekarang dilindas!', 'Mas! Setengah tahun saya bikin ini!'],
    fight: ['Sini. Satu set saja cukup.', 'Kamu jadi barbel, ya!', 'Cepat, saya nggak kuat lama-lama!'], thanks: ['Suwun, Mas. Kapan-kapan saya ajari deadlift.', 'Wah, spotter sejati ini.'],
    plead: ['Eh, eh, sabar. Otot saya cuma pajangan!', 'Ambil dompetnya. Susu bubuknya jangan.'], run: ['Lari nggak masuk program saya!', 'Aduh, kardio!'], blade: ['Pisau nggak main, Mas! Saya cuma pakai kaus kutang!'], gun: ['Otot nggak tahan peluru, Mas!'],
    help: ['Minggir, saya angkat. Punggung lurus, ya.'], tired: ['Hah... hah... lari nggak pernah latihan.'], medic: ['Tahan. Napas. Buang waktu turun.'],
  },
  mix: { women: .17, years: ['muda', 'dewasa', 'muda'], builds: ['kekar', 'bulking', 'kekar', 'tegap', 'kekar'], men: ['cepak', 'topiBalik', 'jambul', 'botak', 'cepak', 'klimis'], ladies: ['kuncir', 'cepol'], sets: [['#d8462f', '#f1ece0', '#2b2d34', '#ffd23c', '#f3efe6'], ['#23262d', '#ffd84a', '#5c6470', '#8fe04a', '#8fe04a'], ['#efe9dc', '#4f9fc4', '#22335a', '#e2502f', '#23262d'], ['#2f7fb8', '#f3e6c4', '#26282e', '#f3efe6', '#e2502f'], ['#8b929c', '#c8402f', '#1f2024', '#5fd0c0', '#f3efe6'], ['#f0b429', '#33363e', '#3a3f4a', '#d8462f', '#23262d'], ['#5a3f8a', '#efe6d4', '#2b2a34', '#ffb84a', '#efe6da']], prints: 4, cuts: 2, tache: .3, first: { build: 'kekar', years: 'muda', face: 'persegi', mane: 'cepak', female: false, skin: '#a56d45', print: 0, cut: 0, tache: '' } },
  style: { stride: .96, arms: .5, sway: 1.35, stoop: -4, wide: .05, bounce: .75, toe: 17, crouch: 0 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'botol kocok', bones: [0], hand: 'R' }],
  shape(m, q) {
    const { B } = headOf(m, q, { slope: 1.75 }); top(m, B, { hem: q.cut ? .86 : .82, ease: .007, flare: q.cut ? .012 : .024, belt: -.014 }); bigArms(m, B); trouserSeat(m, B, .004, 0); legs(m, B, { to: .53, loose: .3 }); shoes(m, 'sneaker', B, 1.08); neckCloth(m, B, { l: 1.3, r: 1.255, w: .036, out: .034, loop: 1.2 }); shaker(m, B, 0, EXT, 8)
  },
  folds: (c, q) => foldAll(c, { w: 100, loose: q.cut ? .8 : 1.15, chest: 1.5, leg: 'short' }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const K = q.skin, S = (t: number) => flesh(K, t), A = q.a, T = (t: number) => tone(A, t), ink = light(A) ? '#25262c' : '#f6f0e2'; paintHeadOf(b, q, { hat: q.b, hat2: q.d, weave: 'jala', face: { browW: 1.15, open: .8 } })
    paintTop(b, A, cl, { light: .36, over: () => {
      const y = q.cut ? 115 : 112; if (q.print === 0) { b.text('KAKI', 0, y, 9.5, ink); b.text('BESOK', 0, y - 9, 9.5, q.d) } if (q.print === 1) { b.text('TENAGA', 0, y, 6.4, ink); b.text('TEMPE', 0, y - 9, 10.5, q.d) } if (q.print === 2) { b.box(-17, y - 3, 17, y + .4, ink); for (const s of [1, -1]) { b.box(s * 11, y - 7.4, s * 14.4, y + 4.8, ink); b.box(s * 15, y - 5.6, s * 17.6, y + 3, q.d) } b.text('SATU LAGI', 0, y - 14, 6, ink) } if (q.print === 3) { b.box(-30, y - 9, 30, y - 1, q.d); b.text('ISTIRAHAT', 0, y - 5, 6.6, light(q.d) ? '#25262c' : '#fff6e2') }
      for (const x of [58, -58]) { b.text(q.print % 2 ? 'ANGKAT' : 'JANGAN', x, 118, 7, ink); b.text(q.print % 2 ? 'GALON' : 'LARI', x, 109, 9, q.d) }
      // skin where a shirt would have been
      const bare = (p: number[], s: number) => { b.poly(p, K); b.clip(p, () => { b.wash(7, -58, 100, 58, 154, [S(.2), S(-.16), S(.1)], 9, .4); b.soft(s * 20, 136, 8, 7, S(.34), .6); b.haze([s * 27, 124, s * 21, 121.4, s * 12, 122], 2.2, S(-.6), .7); b.soft(s * 31, 128, 5.5, 13, S(-.72), .75); for (const y of [112, 116.4, 120.6]) b.haze([s * 27, y, s * 32, y + 2.4, s * 38, y + 1.6], 1.3, S(-.5), .55); b.soft(s * 40, 134, 7, 8, S(.24), .5) }) }, side = (s: number) => [s * 17, 154, s * 17.6, 143, s * 20, 132, s * 24, q.cut ? 128 : 119, s * 30.4, q.cut ? 125 : 107, s * 36, q.cut ? 128 : 112, s * 41, 124, s * 46, 138, s * 48.5, 154]
      if (q.cut) for (const s of [1, -1]) { const p = [s * 24.6, 154, s * 24, 140, s * 26, 131, s * 30.4, 127, s * 35, 131, s * 37, 141, s * 38, 154]; bare(p, s); b.seam(p.map((v, i) => (i % 2 ? v : v + Math.sin(i * 3) * .5)), T(-.4), 1.2, .8); for (let i = 2; i < p.length - 2; i += 2) b.seam([p[i], p[i + 1], p[i] + Math.sin(i) * 2, p[i + 1] - 2.6], T(.4), .35, .9) }
      else for (const s of [1, -1]) { const p = side(s); bare(p, s); if (q.female) b.box(s * 18, 119, s * 47, 127, q.d); b.seam(p, q.b, 1.5, .95); b.seam(p, tone(q.b, -.5), .4, .5) }
      const n = q.cut ? [-9, 154, -8, 143, -5, 137.6, 0, 135.6, 5, 137.6, 8, 143, 9, 154] : [-10.6, 154, -9.8, 141, -6, 132, 0, 128.6, 6, 132, 9.8, 141, 10.6, 154]; b.poly(n, K); b.clip(n, () => { b.wash(5, -11, 128, 11, 154, [S(.18), S(-.14)], 6, .4); b.haze([0, 142, 0, 128], 1.7, S(-.6), .7); for (const s of [1, -1]) { b.haze([s * 10, 148, s * 3, 145.4], 1.5, S(-.45), .5); b.soft(s * 5, 137, 3.6, 5, S(.3), .5) } if (q.female) b.box(-12, 126, 12, 133.6, q.d) }); b.seam(n, q.cut ? T(-.4) : q.b, 1.4, .95)
      for (const s of [1, -1]) { b.haze([s * 26, 121, s * 14, 117.6, s * 3, 120], 3, T(-.6), .5); b.soft(s * 13, 129, 8, 6, T(.5), .35) }
      if (!q.cut) for (const s of [1, -1]) b.poly([s * 52, 154, s * 53.4, 147, s * 58, 143, s * 58, 154], K) } })
    paintArm(b, K, cl, { k: 0, hem: 150, skin: K, strong: 1, over: () => { b.soft(-4.6, 119, 5, 8, S(.42), .6); b.haze([1.6, 127, 2.6, 120, 1.4, 113.6], 1.8, S(-.6), .65); b.haze([-10, 129.6, -3, 127, 5, 129], 1.9, S(-.6), .6); b.soft(-1, 137, 7, 5, S(.4), .55); b.soft(9, 121, 4, 8, S(.24), .45); b.haze([-5.6, 108, -4.4, 101, -6, 94], .8, S(.4), .5); b.mark([-3, 124, -3.8, 117, -2.6, 112], .5, S(.45), .5, .3, .3) } })
    paintTrousers(b, q.c, cl, { wear: .15, over: () => { b.box(-17, 50, -10.6, 94, q.d, .95); b.seam([-17, 50, -17, 94], tone(q.c, -.5), .4, .7); b.seam([-10.6, 50, -10.6, 94], tone(q.c, -.5), .4, .7); if (q.cut) { const L = '#22242b'; paintShin(b, L, 53, t => tone(L, t), { sock: [q.shoe, 14] }); b.box(-13.6, 14, -11.8, 52, q.d) } else paintShin(b, K, 53, S, { hair: q.female ? 0 : .6, sock: [light(q.shoe) ? '#f3efe6' : q.shoe, 25] }); if (!q.cut) for (const y of [19.6, 22]) b.box(-27, y, 27, y + 1.1, q.d) } }); paintSeat(b, q.c, cl, { wear: .15 }, SEAT); paintShoe(b, q.shoe, light(q.shoe) ? '#e2502f' : '#f3efe6', { hs: 3.8, laces: q.d, band: q.d, toe: tone(q.shoe, .2) }); paintNeckCloth(b, light(A) ? q.b : '#efe9dc', { bands: q.d })
    b.on(EXT, '#d8dcd8', () => { b.box(0, 0, 100, 10, light(q.b) ? '#c9a27a' : '#e6cfae'); b.fade(0, 8.6, 100, 10.8, '#f3e6cf', .9, .2); for (let i = 0; i < 6; i++) b.box(56, 2 + i * 2.4, 56 + (i % 2 ? 5 : 9), 2.5 + i * 2.4, '#5a5f66', .8); b.text('KOCOK', 24, 11, 5.4, q.d); for (const x of [0, 40, 82]) b.haze([x + 4, 0, x + 4, 18], 2, '#ffffff', .4) }); smalls(b, { strap: '#26282e', cloth: q.b, band: q.b }, [q.d])
  },
  air: {
    // the arms would like to hang down. There is no room.
    base(q, t, k, h) { q.cp -= 4; q.sp -= 1; q.np += 3; q.uL += 1; q.uR += 1; limb(q, 'L', [-3, 27, 26, 30, 2, 58], k); limb(q, 'R', [-3, 27, 26, 30, 2, 58], k * (1 - h.R)); limb(q, 'R', [3, 25, 14, 56, -4, 56], h.R); q.cy += Math.sin(t * .7) * 3 * k },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); w.cp -= 4 * k; w.np += 3 * k; w.cr += r * 4.6 * k; w.uL += (1 + r * .7) * k; w.uR += (1 - r * .7) * k; limb(w, 'L', [r * -13, 27 + Math.abs(r) * 2, 30, 30, 2, 60], k); limb(w, 'R', [r * 13, 27 + Math.abs(r) * 2, 30, 30, 2, 60], k * (1 - h.R)); limb(w, 'R', [4 + r * 10, 25, 16, 52, -4, 58], k * h.R) },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.sp += 5 * k; w.np -= 9 * k; w.cr += r * 6 * k; w.py -= .014 * k; for (const n of ['L', 'R']) { w['o' + n] += 24 * k; w['a' + n] *= 1 - .35 * k; w['u' + n] += 2 * k } limb(w, 'R', [8 + r * 12, 32, 10, 70, 0, 66], k * h.R * .8) },
    habits: [
      // is it still there? It is
      { len: 3.6, play(q, t, e) { const s = Math.max(0, Math.sin(t * 4.2)); limb(q, 'L', [30, 78, -62, 96 + s * 22, 24, 88], e); q.ny += 44 * e; q.np += 4 * e; q.nr -= 6 * e; q.uL += .8 * s * e } },
      { len: 2.6, play(q, t, e, h) { const s = Math.sin(t * 24); limb(q, 'R', [34 + s * 7, 24, 4, 104 - s * 10, -6, 74], e * h.R); q.np -= 2 * e; q.py += s * .002 * e } },
      // both at once: only when a window is near, or he thinks one is
      { len: 3.4, play(q, t, e) { const s = smooth(.4, 1, t) * smooth(3.2, 2.6, t); q.cp -= 5 * s * e; q.sp += 3 * s * e; q.uL += 2 * s * e; q.uR += 2 * s * e; for (const n of ['L', 'R'] as const) limb(q, n, [16, 34 - s * 8, 60, 74 + s * 14, 18, 90], e); q.np += 9 * e; q.ny += Math.sin(t * 2) * 8 * e } },
      { len: 3, play(q, t, e) { q.nr += Math.sin(t * 2.2) * 19 * e; q.np += Math.cos(t * 2.2) * 8 * e; q.uL += 1.4 * Math.sin(t * 2.2) * e; q.uR -= 1.4 * Math.sin(t * 2.2) * e } }], wait: [1.4, 4],
  },
}

/* ---- skena ---- */
const TOTE = new Frame(F.sq.r, 0, 30, 0, 36), TRUNK = [J.Hips, J.Spine, J.Chest]
/** Flat cotton bag on one shoulder, on helper bone i in the shoulder. */
function tote(m: Mould, B: Body, i: number) {
  const w = held(i), bx = B.ax + .066, S = (y: number, a: number, c: number) => [v3(bx - a, y, -c), v3(bx + a * .8, y, -c * .9), v3(bx + a, y, 0), v3(bx + a * .8, y, c * .9), v3(bx - a, y, c)].map(p => p.add(v3(0, 0, -.03))); m.loft([S(.68, .016, .15), S(.7, .032, .165), S(.88, .03, .165), S(1.01, .016, .158), S(1.0, .006, .148)], { uv: (a, b) => TOTE.at([30, 27, 15, 3, 0][b] ?? 1, [0, 3, 20, 34, 36][a]), w: () => w, round: .4, crease: 34, a: TOTE.at(15, 1), ao: a => [.7, .9, 1, 1, .5][a] })
  for (const z of [.055, -.1]) m.loft([[1.0, bx], [1.16, B.ax + .06], [1.32, B.ax + .03], [1.43, B.ax * .8], [1.464, B.ax * .66]].map(([y, x], a) => { const k = lerp(z, -.02 + Math.sign(z) * .012, smooth(0, 4, a)) + Math.sign(z) * [0, .05, .066, .046, 0][a]; return [v3(x, y, k - .012), v3(x + .006, y + .004, k), v3(x, y, k + .012)] }), { uv: (a, b) => TOTE.at(1 + b * .8, 4 + a * 5), w: p => pair(21 + i, J.Chest, smooth(1.2, 1.42, p.y)), open: true, round: .4 })
}
/** Small old camera on a cord round the neck, on helper bone i; colours: cord, body, lens, metal. */
const CAM_Y = 1.13
function camera(m: Mould, B: Body, i: number, e: number, [cord, black, glass, metal]: [number, number, number, number]) {
  const w = held(i), c = onFront(B, CAM_Y, 0, e + .02), S = swatch(metal), K = swatch(black); brick(m, c, v3(.054, .017, .018), w, { taper: 0, uv: K }); brick(m, c.clone().add(v3(0, .023, 0)), v3(.054, .008, .018), w, { taper: 0, uv: S }); brick(m, c.clone().add(v3(0, -.02, 0)), v3(.054, .005, .018), w, { taper: 0, uv: S }); brick(m, c.clone().add(v3(.004, .036, 0)), v3(.017, .008, .013), w, { taper: .3, uv: S })
  bar(m, w, c.clone().add(v3(0, 0, .014)), c.clone().add(v3(0, 0, .05)), .023, (a, b) => (a ? swatch(glass)() : b % 2 ? K() : S()), 7, .021); for (const s of [1, -1]) m.loft([v3(s * .068, 1.486, -.004), onFront(B, 1.45, s * .06, e - .008), onFront(B, 1.39, s * .056, e + .008), onFront(B, 1.25, s * .052, e + .013), c.clone().add(v3(s * .052, .024, 0))].map(p => [-.0055, .0055].map(d => v3(p.x + d, p.y, p.z))), { uv: swatch(cord), w: p => (p.y > CAM_Y + .06 ? [J.Chest, 1] : w), open: true, round: .3 })
}
const HAND = v3(), PV = v3(), QN = new THREE.Quaternion(), Q0 = new THREE.Quaternion()
/** Where the fist of one arm is, seen from the chest. */
const fist = (b: THREE.Bone[], s: 0 | 1) => { const S = s ? J.ShR : J.ShL; HAND.set(0, -.055, .02); for (const i of [S + 2, S + 1, S]) HAND.applyQuaternion(b[i].quaternion).add(b[i].position); return HAND }
/** The camera hangs on its cord until the hand lifts it to the eye. */
function hangCamera(b: THREE.Bone[], x: THREE.Bone) {
  const r = (x.userData.rest ??= x.position.clone()) as THREE.Vector3, h = fist(b, 1), full = b[J.HaR].children.some(o => !(o as THREE.Bone).isBone && o.visible), k = full ? 0 : smooth(.16, .3, h.y - r.y) * smooth(.08, .2, h.z) * smooth(.24, .12, Math.abs(h.x)); PV.set(h.x + .075, h.y + .012, h.z + .02); x.position.lerpVectors(r, PV, k); QN.copy(b[J.Neck].quaternion).multiply(b[J.Head].quaternion); x.quaternion.slerpQuaternions(Q0, QN, k)
}
/** One moon, two mountains, nothing to read: nobody asks what it means twice. */
function moonPrint(b: Brush, x: number, y: number, k: number, c: string, d: string) { b.oval(x + 3 * k, y + 4 * k, 5 * k, 5 * k, d); b.poly([x - 12 * k, y - 5 * k, x - 4 * k, y + 5 * k, x, y + k, x + 3 * k, y + 3.6 * k, x + 12 * k, y - 5 * k], c); for (let i = 0; i < 3; i++) b.box(x - (10 - i * 3) * k, y - (6.6 + i * 1.7) * k, x + (10 - i * 3) * k, y - (6 + i * 1.7) * k, c) }
/** Everything two sizes too big and chosen with care, a camera with real film, a cap knitted for a colder town. */
export const skena: Recipe = {
  label: 'Anak skena', note: 'Dengar lagunya sebelum terkenal. Lagunya belum terkenal juga.', female: false, age: .22, height: [.94, 1.02], ax: .172, head: 'beanie', outfit: 'tee',
  group: 'Jalanan', hours: [[10, 1]], places: ['kafe', 'jalan', 'taman', 'alun-alun', 'toko', 'kampus'], brave: .26, keeps: [], share: .022,
  says: {
    hai: ['Kopinya asam ya? Berarti bener.', 'Kameranya pakai rol, Mas. Hasilnya bulan depan.', 'Tempat ini dulu enak. Sebelum rame. Kemarin.', 'Temboknya bagus. Catnya kelihatan capek.', 'Kucingnya nggak mau lihat kamera. Seniman dia.'],
    tabrak: ['Eh, kamera, kamera!', 'Yah, gambarnya goyang. Eh... malah bagus.', 'Pelan, Mas. Kita ini lagi hidup pelan.'],
    blow: ['Kacamataku! Ini nggak ada gantinya!', 'Aduh! Kenapa sih, Mas?!'], hit: ['Mas! Ini trotoar, bukan jalur!', 'Aduh... totebag-ku kena ban!'],
    fight: ['Jangan, Mas... aku cuma mau ngopi!', 'Oke, tapi jangan kena kamera!'], plead: ['Ambil hapenya. Rol filmnya jangan!', 'Mas, sepatu ini nyicil...'], blade: ['Mas, simpan dulu. Kita ngobrol sambil ngopi, ya?'], gun: ['Itu... properti foto, kan?'],
    run: ['Celanaku kelebaran buat lari!', 'Skip! Skip!'], thanks: ['Makasih, Mas. Nanti kufotokan. Bulan depan jadi.', 'Wah, baik banget. Mau dengar playlist-ku?'], help: ['Bentar, aku teleponkan ya. Baterainya dua persen.'], film: ['Cahayanya lagi bagus, lagi!'],
  },
  mix: { women: .5, years: ['muda'], builds: ['kurus', 'sedang', 'kurus', 'gempal', 'kurus'], men: ['kupluk', 'ember', 'belah', 'kupluk', 'acak', 'ember'], ladies: ['bob', 'kupluk', 'ember', 'hijab', 'poni', 'kupluk'], sets: [['#e9e0cc', '#7a5b45', '#4a5142', '#c2562f', '#2a2826'], ['#2f2f34', '#d9cfb8', '#a88d64', '#6f8a64', '#efe8d8'], ['#7f9070', '#efe6d0', '#333a4c', '#d9a441', '#d8cdb6'], ['#c67d5c', '#38363c', '#d8cbb0', '#2f5560', '#3b2c25'], ['#61768e', '#e6dcc6', '#6e4e3d', '#dccaa2', '#2a2826'], ['#d9c28c', '#4a5862', '#54436a', '#93403a', '#efe8d8'], ['#8f5e6a', '#e8dcc4', '#5d6750', '#33333a', '#cfc4ae']], prints: 3, cuts: 2, glasses: .8, first: { build: 'kurus', face: 'tirus', mane: 'kupluk', female: false, skin: '#b67b52', glasses: true, print: 1, cut: 0, tache: 'fuzz', hair: '#1f1713' } },
  style: { stride: .9, arms: .55, sway: 1.25, stoop: 10, wide: .05, bounce: .7, toe: 13, crouch: .004 }, extra: q => { const B = bodyOf(q), c = onFront(B, CAM_Y, 0, .06); return [[J.Chest, B.ax * .7, 1.46, -.02], [J.Chest, 0, CAM_Y, c.z]] }, gear: [{ name: 'tas kain', bones: [0], hand: '' }, { name: 'kamera', bones: [1], hand: '' }],
  shape(m, q) {
    const e = .036, { B } = headOf(m, q, { over: .03 }), veil = q.mane === 'hijab'; top(m, B, { hem: .775, ease: e, flare: .022 }); if (!veil) neckBand(m, B, .012); sleeves(m, B, q.cut ? { to: .872, ease: .03, end: 'rib' } : { to: 1.105, ease: .05, end: 'open', watch: 7 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .72, to: .032 }); shoes(m, 'sneaker', B, 1.1); tote(m, B, 0); camera(m, B, 1, .04, [6, 9, 8, 10])
  },
  folds: (c, q) => foldAll(c, { w: 92, loose: 1.5, cuff: q.cut ? 94 : 112, pile: 1.9, knee: .6 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), ink = light(A) ? '#33302e' : '#efe6d2'; paintHeadOf(b, q, { hat: q.d, hat2: q.mane === 'kupluk' ? tone(q.d, -.12) : tone(q.d, -.3), weave: q.mane === 'kupluk' ? 'rajut' : 'polos', face: { open: .74, browW: .85 } })
    paintTop(b, A, cl, { k: 1.1, over: () => {
      const y = q.mane === 'hijab' ? 100 : 116; if (q.print === 0) { b.text('BISING', 0, y - 11, 8.4, ink); b.text('HALUS', 0, y - 19, 8.4, q.d); backText(b, 'TUR KELILING', 128, 5.4, ink); backText(b, 'KOMPLEKS', 121, 7.4, q.d); for (let i = 0; i < 4; i++) for (const x of [58, -58]) b.box(x - 12 + i, 113 - i * 3.6, x + 12 - i, 114.2 - i * 3.6, ink, .7) }
      if (q.print === 1) { moonPrint(b, 0, y - 13, 1.25, ink, q.d); backText(b, 'PAGI', 128, 5.4, ink); backText(b, 'TERLAMBAT', 121.4, 5.4, q.d) } if (q.print === 2) { b.box(12, 124, 23, 129, q.d); b.text('RILIS', 17.5, 126.6, 3, light(q.d) ? '#33302e' : '#fff6e2'); for (const x of [58, -58]) moonPrint(b, x, 117, 1.5, ink, q.d) } if (q.cut) for (const s of [1, -1]) b.seam([s * 29, 150, s * 33, 142, s * 34, 128], T(-.5), .7, .7)
      b.box(-58, 76, 58, 79.6, T(-.1), .7); b.seam([-58, 80, 58, 80], T(-.45), .4, .7) } })
    if (q.cut) paintArm(b, A, cl, { cuff: tone(q.b, -.15), cuffAt: 91, over: () => { b.box(-17, 91, 17, 116, q.b); for (let y = 92.6; y < 115; y += 4.4) b.box(-17, y, 17, y + 1.9, light(q.b) ? tone(q.d, -.1) : '#efe6d2', .9); for (const s of [1, -1]) b.fade(s * 17, 91, s * 9, 116, tone(q.b, -.7), .55, 0, true); b.fade(-17, 116.4, 17, 108, tone(q.b, -.8), .85, 0); b.box(-17, 115.6, 17, 116.8, T(-.4)) } }); else paintArm(b, A, cl, { hem: 109.4, skin: q.skin, strong: .4 })
    const C = q.c; paintTrousers(b, C, cl, { denim: q.print === 0, wear: .45, over: () => { if (q.print === 2) for (let x = -26; x < 27; x += 1.5) b.seam([x, 4, x, 94], tone(C, -.4), .5, .4); if (q.print === 1) { b.poly([-21, 66, -9, 66, -9, 48, -15, 46, -21, 48], tone(C, .1)); b.box(-21.6, 63, -8.4, 67.4, tone(C, -.16)); b.seam([-21, 48, -15, 46, -9, 48], tone(C, -.6), .5) } } }); paintSeat(b, C, cl, { denim: q.print === 0 }, SEAT); paintShoe(b, q.shoe, '#e9e0cc', { hs: 4, laces: light(q.shoe) ? '#4a443e' : '#efe6d2', toe: '#e9e0cc', band: tone(q.shoe, .25) })
    const G = '#e8dfc9'; b.on(TOTE, G, () => { b.wash(6, 0, 0, 30, 36, ['#f6efdd', '#c9bda0'], 7, .4); if (q.print === 1) { b.text('BUKU DI DALAM', 15, 25, 3.2, '#3a3430'); b.text('BELUM', 15, 19, 5.6, q.d); b.text('DIBACA', 15, 13, 5.6, q.d) } else if (q.print === 2) { b.text('BUKAN', 15, 23, 6, '#3a3430'); b.text('BELANJA', 15, 16.6, 6, '#3a3430'); b.box(6, 11, 24, 12, q.d) } else moonPrint(b, 15, 18, .85, '#3a3430', q.d); b.seam([0, 33, 30, 33], '#a89a7c', .4, .8); b.fade(0, 0, 30, 7, '#8f815f', .5, 0) }); smalls(b, { band: T(-.22), strap: '#4a3527' }, ['#3f5a78', '#1f1d1f', '#c9ccca'])
  },
  hang(b, x, swing) { upright(b, x[0], TRUNK, swing, Math.abs(swing) * .4); hangCamera(b, x[1]) },
  air: {
    // everything hangs, he most of all; one hand keeps the bag on
    base(q, t, k) { q.hp -= 4; q.pz += .01; q.sp += 3; q.np += 1; q.hr *= 1.6; q.sr *= 1.5; q.nr += Math.sin(t * .45) * 4 * k; limb(q, 'L', [20, 24, 14, 132, 8, 66], k); limb(q, 'R', [-8, 20, 46, 78, 15, 40], k) },
    walk(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [20 + r * 2, 24, 14, 131, 8, 66], k); limb(w, 'R', [-r * 4 - 8, 20, 46, 78, 15, 40], k); w.sp += 2 * k; w.np += 2 * k; w.cr += r * 2.4 * k; w.nr -= r * 2 * k },
    // the trousers run first
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [22 + r * 3, 26, 14, 128, 8, 66], k); w.oR += 20 * k; w.eR -= 18 * k; w.gR = lerp(w.gR, 16, k); w.sp -= 5 * k; w.np -= 4 * k; w.cr += r * 5 * k; w.hr *= 1 + .4 * k },
    habits: [
      // frames it, waits for the light, frames it again
      { len: 5, play(q, t, e) { const s = Math.sin(t * 1.3); limb(q, 'R', [80, 0, 17, 110, -10, 58], e); limb(q, 'L', [78, 0, 19, 106, 4, 42], e); q.hp += 5 * e; q.sp += 6 * e; q.np -= 4 * e; q.py -= .03 * e; q.cy += s * 5 * e; q.cr += s * 3 * e; q.nr += 5 * e; q.ny *= 1 - .8 * e } },
      { len: 2.4, play(q, t, e) { limb(q, 'R', [84, 4, 12, 124, 6, 30], e); q.np += (5 - 7 * smooth(1, 1.4, t)) * e } },
      // a song only he hears
      { len: 3.8, play(q, t, e) { const s = Math.max(0, Math.sin(t * 6)); q.np += s * 7 * e; q.sp += s * 1.6 * e; q.py -= s * .008 * e; q.nr += Math.sin(t * 3) * 5 * e } },
      { len: 3.4, play(q, t, e) { limb(q, 'R', [30 + Math.sin(t * 2) * 4, 26, 30, 96, 22, 20], e); q.ny += 26 * e; q.nr += 8 * e; q.np -= 6 * e; q.cy += 7 * e } }], wait: [1.6, 4.6],
  },
}

/* ---- anak motor ---- */
/** Helmet hanging on the forearm: the arm goes in at the neck and comes out at the visor, the crown hangs down in front. */
function elbowHelmet(m: Mould, B: Body, i: number, f: Frame) {
  const w = held(i), p = v3(B.ax + .004, 1.07, -.02), d = v3(.16, -.74, .52).normalize(), front = v3(0, .55, .8).addScaledVector(d, -v3(0, .55, .8).dot(d)).normalize(), side = v3().crossVectors(d, front).normalize(), c = p.clone().addScaledVector(d, .035), n = 9
  const R = (t: number, r: number, z = r * 1.14) => octo(n, 0, 0, 0, r, z, z, .74).map(q => c.clone().addScaledVector(d, t).addScaledVector(side, q.x).addScaledVector(front, q.z)); m.loft([R(-.085, .088), R(-.1, .104), R(-.04, .124), R(.03, .127), R(.095, .104), R(.135, .058)], { uv: (a, b) => f.at((b / n) * 100, [0, 1, 6, 11, 15.4, 18][a]), w: () => w, a: swatch(1)(), b: f.at(50, 18), round: .7, crease: 56, ao: a => (a ? 1 : .4) })
}
/** Our own sign: a spark plug with two wings that never left the ground. */
function plug(b: Brush, x: number, y: number, k: number, c: string, d: string) { for (const s of [1, -1]) for (let i = 0; i < 3; i++) b.poly([x + s * 2 * k, y + (3.4 - i * 2.1) * k, x + s * (11 - i * 2) * k, y + (5.2 - i * 2.4) * k, x + s * (9.6 - i * 2) * k, y + (3.1 - i * 2.4) * k, x + s * 2 * k, y + (1.7 - i * 2.1) * k], c); b.box(x - 1.9 * k, y - 1 * k, x + 1.9 * k, y + 5.6 * k, d); b.box(x - 1 * k, y + 5.6 * k, x + 1 * k, y + 7.6 * k, c); b.box(x - 2.8 * k, y - 2.6 * k, x + 2.8 * k, y - .8 * k, d); b.box(x - 1.3 * k, y - 6 * k, x + 1.3 * k, y - 2.8 * k, c); b.mark([x + .9 * k, y - 6 * k, x + .9 * k, y - 7.6 * k, x - .6 * k, y - 7.6 * k], .7 * k, d, 1, 0, 0) }
const CLUB: [string, string, string][] = [['KNALPOT', 'SOPAN', 'SEJAK KEMARIN'], ['REM', 'BELAKANG', 'LEBIH BAIK TELAT'], ['BENSIN', 'SETENGAH', 'GANTIAN YANG ISI']]
/** Club jacket, gloves, helmet on the elbow. The ride is on Sunday; the talking about it is every night. */
export const anakmotor: Recipe = {
  label: 'Anak motor', note: 'Janjian jam delapan. Berangkat setelah semua selesai cerita.', female: false, age: .27, height: [.95, 1.02], ax: .185, head: 'short', outfit: 'jacket',
  group: 'Jalanan', hours: [[6, 9], [16, 2]], places: ['jalan', 'kafe', 'bengkel', 'alun-alun', 'toko'], brave: .6, keeps: [], share: .014,
  says: {
    hai: ['Suara motormu sehat, Mas. Atau itu perutku?', 'Minggu pagi kumpul jam lima. Berangkatnya jam delapan.', 'Knalpotku standar kok. Standar pasar malam.', 'Kita ini nongkrongnya sambil touring. Nongkrong dulu.', 'Helm dibawa terus, biar nggak dipinjam.'],
    tabrak: ['Santai, Mas. Kopling dulu.', 'Awas helmku, baru dilap.', 'Lampu sein-nya mana, Mas?'],
    blow: ['Heh! Helmnya di tangan, bukan di kepala!', 'Berani, ya? Rombonganku di sana!'], hit: ['Woi! Kok malah aku yang ditabrak!', 'Rem, Mas! Rem itu yang tengah!'],
    fight: ['Sini. Mesinku sudah panas.', 'Satu lawan satu. Yang lain jaga motor.'], plead: ['Jangan motornya, Mas. Itu belum lunas!', 'Oke, oke. Aku matikan mesinnya.'], blade: ['Jangan jaketnya, Mas! Ini seragam!'], gun: ['Aku cuma mau touring, Mas...'],
    run: ['Motorku! Kuncinya mana!', 'Bubar! Bubar! Ketemu di pom bensin!'], thanks: ['Suwun, Mas! Kapan-kapan ikut, helmnya ada dua.', 'Nah, ini baru saudara satu aspal.'], help: ['Naik, Mas. Kuantar ke rumah sakit. Pelan.'], tired: ['Lari itu... capek. Mending naik motor.'],
  },
  mix: { women: .34, years: ['muda', 'dewasa', 'muda'], builds: ['sedang', 'kurus', 'tegap', 'gempal', 'sedang'], men: ['belah', 'topiBalik', 'cepak', 'gondrong', 'jambul', 'klimis'], ladies: ['kuncir', 'hijab', 'panjang', 'bob'], sets: [['#2a2c33', '#efe9da', '#4f6480', '#ff8a2b', '#33302f'], ['#8c2c34', '#33343b', '#3a4152', '#f2dfb4', '#efeae0'], ['#1f5964', '#efe9da', '#2f3239', '#f5c63c', '#4a3527'], ['#2a2c33', '#b9402f', '#6b7a88', '#ff8a2b', '#26272b'], ['#2a2c33', '#d8d2c2', '#31404f', '#ff8a2b', '#7a4a2c'], ['#2a2c33', '#5a7f8c', '#4a4a50', '#ff8a2b', '#efeae0'], ['#2a2c33', '#e3c98a', '#3d5470', '#ff8a2b', '#33302f']], prints: 3, cuts: 2, team: 4, tache: .3, glasses: .1, first: { build: 'sedang', years: 'muda', face: 'persegi', mane: 'belah', female: false, skin: '#a9714a', cut: 0, tache: 'fuzz' } },
  style: { stride: 1, arms: .85, sway: 1.35, stoop: 3, wide: .044, bounce: .9, toe: 16, crouch: .004 }, extra: q => [[J.ElL, bodyOf(q).ax + .004, 1.07, -.02]], gear: [{ name: 'helm', bones: [0], hand: 'L' }],
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }), veil = q.mane === 'hijab'; if (q.cut) { top(m, B, { hem: .865, ease: .024, belt: .006, up: 1 }); if (!veil) standCollar(m, B, .05) } else { inner(m, B, .87, .004); shell(m, B, { hem: .865, ease: .025, open: [[.86, .055], [1.0, .06], [1.18, .07], [1.34, .066], [1.46, .054]] }); if (!veil) shirtCollar(m, B, 1.45) }
    sleeves(m, B, { to: .872, ease: .024, end: 'rib' }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .03 }); shoes(m, q.v % 3 === 1 ? 'sneaker' : 'boot', B, 1.05); elbowHelmet(m, B, 0, EXT)
    // knee guards that have never seen a road
    if (q.v % 4 === 0) for (const s of [1, -1]) brick(m, v3(s * .09, .5, .068 * B.leg + .012), v3(.05, .07, .014), [s > 0 ? J.KnL : J.KnR, .5, s > 0 ? J.HpL : J.HpR, .5], { taper: .25, uv: swatch(8) })
  },
  folds: c => foldAll(c, { w: 99, loose: 1.05, cuff: 91, pile: 1.4, knee: 1.1 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), D = q.d, [one, two, three] = CLUB[q.print % 3]; paintHeadOf(b, q, { hat: q.mane === 'hijab' ? tone(D, light(D) ? -.12 : 0) : A, hat2: D, glove: '#2b2a2d' })
    paintTop(b, A, cl, { light: .4, over: () => {
      for (const s of [1, -1]) { b.poly([s * 5, 127, s * 30, 133, s * 58, 137, s * 58, 141, s * 30, 137, s * 5, 131.6], D, .95); b.poly([s * 5, 124.6, s * 30, 130.6, s * 58, 134.6, s * 58, 135.6, s * 30, 131.6, s * 5, 125.8], tone(D, .35), .9); b.mark([s * 24, 106, s * 14, 98], 1.4, T(-.7), .9, .05, .05); b.seam([s * 24.6, 107, s * 15, 99.4], '#c9ccd0', .5, .9); b.soft(s * 24, 146, 8, 5, T(.5), .3) }
      if (q.cut) { b.box(-1.2, 86, 1.2, 152, T(-.5)); b.seam([0, 86, 0, 152], '#d8dadc', .6, .9, .9); plug(b, -15, 118, .56, D, tone(D, .4)); b.box(8, 115.6, 23, 119.6, D); b.text(one, 15.5, 117.7, 2.9, light(D) ? '#26262a' : '#fff6e2') } else { for (const s of [1, -1]) b.seam([s * 6, 84, s * 6.4, 150], '#d8dadc', .8, .9, .9); plug(b, -16, 118, .5, D, tone(D, .4)); b.box(11, 115.6, 25, 119.6, D); b.text(two, 18, 117.7, 2.7, light(D) ? '#26262a' : '#fff6e2') }
      b.box(-58, 82, 58, 89, T(-.25)); for (let x = -57; x < 58; x += 1.8) b.seam([x, 82, x, 89], T(-.55), .5, .5)
      const ink = light(A) ? '#26262a' : '#f6eed8'; backText(b, one, 130, 6.6, ink); for (const x of [58, -58]) plug(b, x, 116, 1.15, D, ink); backText(b, two, 101.6, 6.6, ink); backText(b, three, 95.4, 3, D) } })
    paintArm(b, A, cl, { cuff: T(-.25), cuffAt: 91, over: () => { b.poly([-17, 121, 0, 117, 17, 121, 17, 126, 0, 122, -17, 126], D, .95); b.poly([-17, 118, 0, 114, 17, 118, 17, 119.4, 0, 115.4, -17, 119.4], tone(D, .35), .9); b.soft(0, 112, 7, 6, T(-.4), .4); for (const y of [108, 110.6, 113.2]) b.seam([-8, y, 0, y + .8, 8, y], T(-.6), .5, .7) } }); if (q.mane !== 'hijab') paintCollar(b, T(-.1), { edge: D })
    if (!q.cut) paintInner(b, q.b, cl, { skin: q.mane === 'hijab' ? undefined : q.skin, over: () => { const k = light(q.b) ? '#33302e' : '#efe6d2'; b.text('ISI', 0, 118, 4.6, k); b.text('PENUH', 0, 113, 4.6, D) } })
    paintTrousers(b, q.c, cl, { denim: true, wear: .85, over: () => { b.fade(-27, 2, 27, 12, tone(q.c, -.5), .4, 0) } }); paintSeat(b, q.c, cl, { denim: true, wear: .7 }, SEAT); paintShoe(b, q.shoe, light(q.shoe) ? '#c9bfae' : '#26211f', { hs: 3.2, boot: q.v % 3 !== 1, laces: light(q.shoe) ? '#33302e' : '#d8cbb0', band: q.v % 3 === 1 ? D : undefined, toe: tone(q.shoe, .16) })
    const H = [D, '#efeae0', '#2b2d33', '#b9402f'][q.v % 4], h = (t: number) => tone(H, t), S = q.v % 4 === 0 ? A : D; b.on(EXT, H, () => { b.wash(5, 0, 0, 100, 18, [h(.25), h(-.2)], 16, .3); for (const s of [1, -1]) b.poly([50 + s * 50, 9, 50 + s * 26, 13, 50 + s * 26, 16, 50 + s * 50, 13], S); b.box(46, 11.4, 54, 18, S); b.poly([26, 4, 30, 10.6, 70, 10.6, 74, 4, 66, 1.6, 34, 1.6], '#17181c'); b.poly([30, 5, 33, 9.6, 58, 9.6, 50, 5], '#3f4a57', .8); b.haze([33, 9, 46, 9.6, 58, 9], 1, '#cfe0ea', .8); b.fade(0, 0, 100, 2.6, h(-.7), .8, 0); b.box(0, 1.2, 100, 2, '#26272b', .9); b.haze([6, 12, 20, 14], 2.6, '#ffffff', .5); b.haze([80, 12, 94, 14], 2.6, '#ffffff', .4) }); smalls(b, { band: T(-.25) }, ['#33353b'])
  },
  hang(b, x) { upright(b, x[0], [...TRUNK, J.ShL, J.ElL]) },
  air: {
    base(q, t, k, h) { q.hp -= 2; q.sp -= 1; q.np += 2; q.hr *= 1.5; q.uL += .5 * h.L; limb(q, 'L', [-12, 17, 10, 94, 2, 50], h.L); limb(q, 'L', [-7, 20, 46, 78, 15, 40], k * (1 - h.L)); limb(q, 'R', [-15, 46, 64, 92, -11, 54], k) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [r * -3 - 10, 18, 10, 92, 2, 52], k * h.L); w.oR += 9 * k; w.tR += 10 * k; w.eR += 8 * k; w.gR = lerp(w.gR, 46, k); w.cr += r * 3 * k; w.hr *= 1 + .2 * k; w.np += 2 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [4 + r * 4, 14, 26, 104, 6, 66], k * h.L); w.oR += 12 * k; w.sp += 3 * k; w.cy *= 1 - .3 * k; w.nr += r * 3 * k },
    habits: [
      // tells about the bend: the wrist does the sound
      { len: 4.2, play(q, t, e) { const s = Math.max(0, Math.sin(t * 5.4)), l = Math.sin(t * 1.5); limb(q, 'R', [58, 14, 6, 52, -24 + s * 44, 84], e); q.sr += l * 9 * e; q.cr += l * 5 * e; q.nr -= l * 8 * e; q.sp += 5 * e; q.py -= .02 * e } },
      // a spot on the helmet that only its owner sees
      { len: 3.4, play(q, t, e, h) { const s = Math.sin(t * 9); limb(q, 'L', [22, 8, 26, 104, 2, 50], e * h.L); limb(q, 'R', [30 + s * 3, 2, 66, 78 + s * 5, 8, 12], e); q.np += 15 * e; q.ny += 14 * e; q.cp += 3 * e } },
      // what is that sound? That one is not ours
      { len: 3.2, play(q, t, e) { const s = smooth(.3, 2.6, t); q.ny += (s * 96 - 48) * e; q.cy += (s * 30 - 15) * e; q.np -= 5 * e; q.nr += 4 * e } },
      { len: 2.8, play(q, t, e) { limb(q, 'R', [96, 34, -30, 62, 0, 46], e); q.np -= 6 * e; q.ny -= 16 * e; q.cy -= 8 * e; q.py += .006 * Math.abs(Math.sin(t * 5)) * e } }], wait: [1.4, 4],
  },
}

/* ---- punk ---- */
const SHAFT = new Frame(F.x2.r, -27, 27, 4, 36)
/** Four strings, held high against the ribs. */
function ukulele(m: Mould, B: Body, i: number, f: Frame) {
  const w = held(i), [, a, , z] = girth(B, 1.16), dir = v3(.9, .44, 0).normalize(), up = v3(-dir.y, dir.x, 0), c = v3(-.05, 1.12, z + a + .062), P = (u: number, v: number, d: number) => c.clone().addScaledVector(dir, u).addScaledVector(up, v).add(v3(0, 0, d - u * .05)), half: XY[] = [[-.125, 0], [-.115, .062], [-.066, .092], [-.016, .076], [.022, .056], [.064, .067], [.104, .052], [.118, .018]], line = [...half, ...half.slice(1).reverse().map(([u, v]): XY => [u, -v])]
  const U = (u: number, v: number) => f.at(30 + u * 224, 9 + v * 94); m.loft([.026, -.026].map(d => line.map(([u, v]) => P(u, v, d))), { uv: (e, j) => f.at(64 + (j / line.length) * 34, e ? 1 : 4), w: () => w, round: .4, crease: 50 })
  for (const d of [.026, -.026]) { m.part(30, .2); const o = m.v(P(0, 0, d), w), q = line.map(([u, v]) => m.v(P(u, v, d), w)); line.forEach((p, j) => { const n = (j + 1) % line.length; m.face([o, q[j], q[n]], d > 0 ? [U(0, 0), U(...p), U(...line[n])] : [f.at(70, 2), f.at(80, 2), f.at(75, 3)], P(0, 0, 0)) }) }
  const box = (u0: number, u1: number, v: number, d0: number, d1: number, uv: XY) => m.loft([u0, u1].map(u => [P(u, -v, d0), P(u, v, d0), P(u, v, d1), P(u, -v, d1)]), { uv: () => uv, w: () => w, a: uv, b: uv, round: .1, crease: 30 }); box(.09, .33, .013, .018, .036, swatch(7)()); box(.33, .4, .021, .012, .026, swatch(8)())
}
/** Our own drawings: a chilli with a crown, a fish bone, a hand that waves. */
function chilli(b: Brush, x: number, y: number, k: number, c: string, d: string) { b.mark([x - 3 * k, y + 3 * k, x + 1.4 * k, y + 1.6 * k, x + 3 * k, y - 4 * k], 3 * k, c, 1, .3, .05); b.mark([x - 3 * k, y + 3.2 * k, x - 4.6 * k, y + 5.4 * k], .9 * k, d, 1, 0, .1); b.poly([x - 1.6 * k, y + 3 * k, x - 2 * k, y + 6 * k, x - .4 * k, y + 4.8 * k, x + .6 * k, y + 6.4 * k, x + 1.4 * k, y + 4.6 * k, x + 3 * k, y + 5.6 * k, x + 2 * k, y + 2.6 * k], d) }
function fishbone(b: Brush, x: number, y: number, k: number, c: string) { b.seam([x - 5 * k, y, x + 4 * k, y], c, .7 * k); for (let i = 0; i < 4; i++) b.seam([x - 3.4 * k + i * 1.9 * k, y - (2.4 - i * .3) * k, x - 2.8 * k + i * 1.9 * k, y, x - 3.4 * k + i * 1.9 * k, y + (2.4 - i * .3) * k], c, .5 * k); b.oval(x + 5.2 * k, y, 1.8 * k, 1.6 * k, c); b.poly([x - 5 * k, y, x - 7.4 * k, y + 2.2 * k, x - 6.6 * k, y, x - 7.4 * k, y - 2.2 * k], c) }
/** Comb of hair, vest full of patches, boots that weigh a kilo each, and the best manners of the whole street. */
export const punk: Recipe = {
  label: 'Anak punk', note: 'Rompinya marah. Orangnya bilang permisi.', female: false, age: .25, height: [.95, 1.02], ax: .172, head: 'short', outfit: 'jacket',
  group: 'Jalanan', hours: [[10, 2]], places: ['jalan', 'terminal', 'alun-alun', 'pasar', 'taman'], brave: .4, keeps: [], share: .008,
  says: {
    hai: ['Permisi, Mas. Numpang teduh sebentar.', 'Monggo, duluan. Saya nggak buru-buru.', 'Rambut ini? Lem, jeruk nipis, sama doa ibu.', 'Sudah makan, Mas? Kalau belum, sama.', 'Lagunya marah, tapi soal harga cabai.'],
    tabrak: ['Eh, maaf Mas. Kena duri rompi saya?', 'Nyuwun sewu, saya yang meleng.', 'Aman, Mas? Sepatu saya berat soalnya.'],
    blow: ['Aduh! Salah saya apa, Mas? Saya minta maaf duluan!', 'Jangan kepala, Mas! Bikinnya dua jam!'], hit: ['Aduh... Mas nggak apa-apa? Mobilnya lecet?', 'Hati-hati, Mas. Untung sepatu saya tebal.'],
    fight: ['Maaf ya, Mas. Habis ini saya obati.', 'Permisi, saya balas satu.'], plead: ['Ambil semua, Mas. Isinya cuma peniti.', 'Saya cuma mirip galak, Mas. Sumpah.'], blade: ['Mas, itu tajam lho. Nanti kena tangan sendiri.'], gun: ['Astaga, Mas... istigfar dulu.'],
    run: ['Permisi! Permisi! Numpang lari!'], thanks: ['Matur nuwun sanget, Mas. Saya doakan lancar.', 'Wah, jarang ada yang nolong kami. Suwun.'], help: ['Pelan-pelan, Mas. Saya bopong. Awas kena peniti.'], yield: ['Monggo, Mas.'],
  },
  mix: { women: .34, years: ['muda', 'muda', 'dewasa'], builds: ['kurus', 'sedang', 'kurus', 'tegap', 'gempal'], men: ['mohawk', 'mohawk', 'acak', 'mohawk', 'botak'], ladies: ['mohawk', 'bob', 'mohawk', 'kuncir'], sets: [['#26272d', '#efe6d2', '#33343b', '#e2392f', '#1f1d1e'], ['#3f5876', '#26272d', '#26272d', '#58c23a', '#2a2322'], ['#26272d', '#b9402f', '#6b2e33', '#f0c022', '#1f1d1e'], ['#4a4238', '#26272d', '#2f3239', '#e04a9a', '#3b2a22'], ['#2f3a33', '#e6dcc6', '#46474f', '#2fa8c8', '#1f1d1e'], ['#26272d', '#6a7f4a', '#7a2f35', '#8a55d0', '#2a2322'], ['#5a6b80', '#c23a30', '#26272d', '#ff8420', '#1f1d1e']], prints: 3, cuts: 2, tache: .1, first: { build: 'kurus', years: 'muda', face: 'tirus', mane: 'mohawk', female: false, skin: '#b67b52', hair: '#17110f', print: 0, cut: 0, tache: '', goatee: 0 } },
  style: { stride: 1, arms: .85, sway: 1.2, stoop: 7, wide: .03, bounce: 1.15, toe: 15, crouch: .004 }, extra: [[J.Chest, 0, 1.25, 0]], gear: [{ name: 'ukulele', bones: [0], hand: 'both', if: q => q.v % 3 === 0 }],
  shape(m, q) {
    const { B } = headOf(m, q); inner(m, B, .89, .01); neckBand(m, B, .006); if (q.cut) sleeves(m, B, { to: .872, ease: .012, end: 'rib' }); else bareArms(m, B)
    shell(m, B, { hem: .955, ease: .03, open: [[.95, .1], [1.05, .1], [1.2, .092], [1.36, .076], [1.46, .056]] }); shirtCollar(m, B, 1.45); trouserSeat(m, B, .004, .985); legs(m, B, { loose: -.1, to: .3, stop: true }); shoes(m, 'karet', B, 1.06, SHAFT); if (q.v % 3 === 0) ukulele(m, B, 0, EXT)
    // spikes: on the shoulders and round one wrist
    for (const s of [1, -1]) for (const x of [.42, .62, .82]) gem(m, [J.Chest, 1], v3(s * B.ax * x, 1.49 - (B.ax * x - .075) * .74, -.02), .0115, swatch(9)(), 1.7); m.loft([.892, .925].map(y => octo(7, 0, y, 0, .04 * B.arm, .04 * B.arm, .04 * B.arm, .74).map(p => v3(p.x - B.ax, y, p.z - .02))), { uv: swatch(10), w: () => [J.ElR, 1], round: .5 })
    // a chain for a purse that is empty
    m.loft([v3(girth(B, .95)[0] * .6, .95, girth(B, .95)[1] * .9), v3(girth(B, .9)[0] + .014, .83, .07), v3(girth(B, .9)[0] + .026, .8, -.02), v3(girth(B, .95)[0] * .9, .93, -.1)].map(p => [v3(p.x, p.y - .006, p.z), v3(p.x + .004, p.y + .006, p.z)]), { uv: swatch(9), w: () => [J.Hips, .8, J.HpL, .2], open: true, round: .3 })
  },
  folds: (c, q) => foldAll(c, { w: 101, loose: .7, cuff: q.cut ? 92 : undefined, pile: .3, knee: 1.2 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), D = q.d, K = q.skin, S = (t: number) => flesh(K, t), comb = q.mane === 'mohawk', dyed = !comb && q.mane !== 'botak'; paintHeadOf(b, dyed ? { ...q, hair: D } : q, { hat: D, hat2: tone(D, .28), weave: 'rajut', face: { brow: '#1c1512', browIn: -.1, browW: 1.1, open: .74, ...(q.female ? { liner: 1.1, lip: '#5a2432' } : {}) } })
    if (comb) b.on(UNDER, blend(K, q.hair, .5), () => { b.dabs(60, 0, 0, 12, 5, [blend(K, q.hair, .35), blend(K, q.hair, .68)], .9, .3, .4, 1.4); b.fade(0, 0, 12, 1, blend(K, q.hair, .2), .7, 0) })
    // one sheet for two layers: the shirt in front, the vest everywhere else; both come from the same place of the torso
    const patch = (x: number, y: number, w: number, h: number, c: string, draw: (k: string) => void) => { b.box(x - w / 2, y - h / 2, x + w / 2, y + h / 2, c); draw(light(c) ? '#26262a' : '#f3ead6'); b.stitch([x - w / 2, y - h / 2, x + w / 2, y - h / 2, x + w / 2, y + h / 2, x - w / 2, y + h / 2, x - w / 2, y - h / 2], .5, light(c) ? '#26262a' : '#efe6d2') }, pin = (x: number, y: number) => { b.seam([x - 2.2, y - .5, x + 2.2, y - .5], '#d5dadd', .5, 1); b.seam([x - 2, y + .8, x + 2, y - .4], '#d5dadd', .4, 1); b.oval(x + 2.2, y, .9, .9, '#e8ecee') }
    paintTop(b, A, cl, { light: .26, over: () => {
      for (const s of [1, -1]) { b.seam([s * 10.4, 80, s * 9.4, 120, s * 6.4, 152], T(.4), .5, .9, 1.4) }
      patch(-20, 125, 13, 8, D, k => b.text('NYUWUN', -20, 125, 3, k)); patch(19, 113, 12, 11, light(A) ? '#26262a' : '#e9dfc8', () => chilli(b, 19, 112.4, .85, '#d8382c', '#3f8a3a')); patch(-19, 108, 11, 9, '#6f8a4a', k => fishbone(b, -19, 108, .66, k)); patch(20, 129, 10, 6, '#b9402f', k => b.text('SEWU', 20, 129, 3.2, k)); pin(-20, 117); pin(-26, 101); pin(17, 101); for (let i = 0; i < 5; i++) b.oval(27 + (i % 2) * 2.4, 104 + i * 4.4, .95, .95, '#e8ecee')
      for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const y = 126 + i * 2.6; b.seam([s * (30 + Math.sin(i * 2) * .8), y, s * (32.4 + Math.sin(i * 5)), y - 1.4], T(.55), .3, .9) }
      // the whole back is one big patch, sewn by a mother
      for (const x of [58, -58]) { b.box(x - 17, 104, x + 17, 131, light(A) ? '#2b2b30' : '#e9dfc8'); chilli(b, x, 118.6, 1.75, D, '#26262a') } const w = light(A) ? '#f3ead6' : '#26262a'; backText(b, 'PERMISI', 107.4, 4.8, w); backText(b, 'NUMPANG LEWAT', 137, 4.4, light(A) ? '#26262a' : '#f3ead6'); for (const s of [1, -1]) { b.stitch([s * 41, 104, s * 41, 131, s * 58, 131], .6, D); b.stitch([s * 41, 104, s * 58, 104], .6, D); patch(s * 36, 113, 6, 7, s > 0 ? D : '#6f8a4a', () => {}); pin(s * 36, 100) } b.fade(-58, 95, 58, 100, T(-.5), .6, 0) } }); const ink = light(q.b) ? '#26262a' : '#f0e6cc'; paintInner(b, q.b, cl, { skin: K, over: () => { b.text(['HARGA', 'BESOK', 'TIDAK'][q.print], 0, 124, 5.4, ink); b.text(['CABAI', 'LIBUR', 'MARAH'][q.print], 0, 117.8, 5.4, D) } })
    if (q.cut) paintArm(b, q.b, cl, { cuff: tone(q.b, -.2), cuffAt: 91, over: () => { for (let y = 92.5; y < 146; y += 7) b.box(-17, y, 17, y + 3.4, light(q.b) ? '#26262a' : D, .92); b.seam([-6, 113, 0, 111, 5, 113.6], K, 1.6, .9) } })
    else paintArm(b, K, cl, { k: 0, hem: 150, skin: K, strong: .7, over: () => { const I = blend(K, '#1d2a3a', .72); chilli(b, -3, 128, .9, I, I); fishbone(b, -2, 102, .75, I); b.seam([-14, 118, -7, 119.6, 0, 118, 7, 119.6, 14, 118], I, .8, .8); b.seam([-14, 116.4, -7, 118, 0, 116.4, 7, 118, 14, 116.4], I, .5, .8) } }); paintCollar(b, T(-.12), { edge: T(.2) })
    const C = q.c, red = q.print === 2; paintTrousers(b, C, cl, { wear: .55, denim: !red, over: () => { if (red) checks(b, [-27, 30, 27, 94], tone(C, -.5), tone(C, .5), 8, .5); for (const [x, y, w] of [[0, 53, 7.4], [-3, 46.6, 5.6], [6, 70, 4.4]]) { b.poly([x - w, y + 1.3, x, y + 2.8, x + w, y + .9, x + w * .7, y - 1.8, x, y - 2.6, x - w * .8, y - 1.5], S(-.12)); for (let i = 0; i < 6; i++) b.seam([x - w + i, y + 1.7 - i * .7, x + w - i * .6, y + 1.1 - i * .7], '#d8d6ce', .34, .85) } pin(-9, 60); pin(9, 61); b.box(-27, 30, 27, 34, tone(C, -.4), .8) } }); paintSeat(b, C, cl, { wear: .5, denim: !red, over: () => { if (red) checks(b, [-58, 72, 58, 98], tone(C, -.5), tone(C, .5), 8, .5); b.box(-58, 91, 58, 95, '#1f1d1e'); for (let x = -56; x < 58; x += 4) b.oval(x, 93, 1.1, 1.1, '#d5dadd') } }, SEAT)
    paintShoe(b, q.shoe, '#17151a', { hs: 3.6, boot: true, laces: D, toe: tone(q.shoe, .28) }); b.on(SHAFT, q.shoe, () => { b.wash(6, -27, 4, 27, 36, [tone(q.shoe, .25), tone(q.shoe, -.3)], 9, .4); b.haze([9, 6, 10, 34], 2.6, tone(q.shoe, .6), .5); b.box(-5, 4, 5, 34, tone(q.shoe, -.35)); for (let y = 6; y < 34; y += 3.4) { b.seam([-4.6, y, 4.6, y + 1.7], D, .8, 1); b.seam([4.6, y, -4.6, y + 1.7], D, .8, 1) } b.box(-27, 33, 27, 36, tone(q.shoe, .2)); b.fade(-27, 4, 27, 9, tone(q.shoe, -.6), .7, 0) })
    if (q.v % 3 === 0) { const W = q.v % 2 ? '#2f8f8a' : '#c8803a'; b.on(EXT, W, () => { b.wash(6, 0, 0, 62, 18, [tone(W, .3), tone(W, -.22)], 10, .4); for (let y = 2; y < 17; y += 1.6) b.seam([2, y, 58, y + .5], tone(W, -.3), .3, .4); b.oval(31, 9, 5.4, 3.6, '#1c1210'); b.oval(31, 9, 6.6, 4.5, tone(W, .55), .25); b.box(8, 6.6, 11, 11.4, '#2a1a14'); for (const y of [7.6, 8.6, 9.6, 10.6]) b.seam([9, y, 62, y], '#f0ece0', .2, .9); b.oval(46, 14, 3.4, 1.7, D); b.box(62, 0, 100, 18, tone(W, -.35)) }) } smalls(b, { band: q.b, tie: '#b9bfc4' }, ['#5a3a26', '#dfe3e6', '#1b1a1e'])
  },
  hang(b, x, swing) { x[0].rotation.set(0, 0, swing * .12) },
  air: {
    base(q, t, k, h) { const s = Math.max(k, .5), u = Math.sin(t * 8.4); q.sp += 3; q.np += 3; q.hr *= 1.4; q.nr += Math.sin(t * .8) * 3; limb(q, 'L', [-6, 21, 46, 78, 15, 40], k * (1 - h.L)); limb(q, 'R', [-15, 46, 64, 92, -11, 54], k * (1 - h.R)); limb(q, 'L', [-6, 30, -16, 108 + Math.sin(t * 1.1) * 3, 18, 54], h.L * s); limb(q, 'R', [15, 24 + u * 2, 52, 92 + u * 7, 14 + u * 9, 40], h.R * s) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU), u = Math.sin(p * TAU * 2); w.np += 5 * k; w.sp += 2 * k; w.cr += r * 3 * k; for (const n of ['L', 'R']) { w['g' + n] = lerp(w['g' + n], 60, k); w['e' + n] += 10 * k } limb(w, 'L', [-6, 30, -16, 108, 18, 54], k * h.L); limb(w, 'R', [15, 24 + u * 2, 52, 92 + u * 6, 14 + u * 7, 40], k * h.R) },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.py -= .01 * k; w.sp += 3 * k; w.nr += r * 5 * k; limb(w, 'L', [-6 + r * 3, 34, -16, 104, 18, 70], k * h.L); limb(w, 'R', [22, 24, 54, 84, 12, 60], k * h.R); for (const n of ['L', 'R']) w['o' + n] += 6 * k },
    habits: [
      // a small bow for everybody older than he is, which is everybody
      { len: 3, play(q, t, e, h) { const s = smooth(.3, .8, t) * smooth(2.4, 1.7, t); q.hp += 9 * s * e; q.sp += 15 * s * e; q.np += 11 * s * e; limb(q, 'R', [42, 6, 30, 38, 6, 8], e * (1 - .6 * h.R)) } },
      // are all the points still up?
      { len: 3, play(q, t, e, h) { const s = Math.sin(t * 7); limb(q, 'R', [142, 4, 20, 108 + s * 8, 10, 12], e * (1 - h.R * .4)); q.np += 5 * e; q.nr -= 5 * e } },
      { len: 3.6, play(q, t, e) { const s = Math.max(0, Math.sin(t * 9)); q.np += s * 13 * e; q.sp += s * 4 * e; q.py -= s * .012 * e; q.cr += Math.sin(t * 4.5) * 4 * e } },
      { len: 3, play(q, t, e) { q.ny += Math.sin(t * 1.8) * 30 * e; q.cy += Math.sin(t * 1.8) * 9 * e; q.np -= 5 * e } }], wait: [1.6, 4.4],
  },
}

/* ---- offroad ---- */
/** Tow rope: thick strands over one shoulder and under the other arm, with an iron hook on the hip. */
function towRope(m: Mould, B: Body, s: number, hook: number, lift = .03) {
  const X = girth(B, 1.0)[0] + lift, F0 = (y: number, x: number) => onFront(B, y, x, .03 + lift), K = (y: number, x: number) => onBack(B, y, x, .032 + lift), P = [v3(s * (X + .04), .93, .03), F0(1.02, s * X * .74), F0(1.14, s * X * .4), F0(1.24, 0), F0(1.34, -s * .07), v3(-s * B.ax * .64, 1.468 + lift, .034 + lift), v3(-s * B.ax * .66, 1.486 + lift, -.056), K(1.38, -s * .1), K(1.26, -s * .02), K(1.13, s * X * .42), K(1.02, s * X * .74), v3(s * (X + .04), .93, -.05)], n = P.length
  m.loft([...P, P[0]].map((p, a) => { const u = v3().subVectors(P[(a + 1) % n], P[(a + n - 1) % n]).normalize(), o = v3(p.x * .6, a % n > 4 && a % n < 7 ? 1 : 0, p.z + .001).normalize(), q = v3().crossVectors(u, o).normalize(); return [[-.05, -.012], [-.027, .024], [0, .002], [.027, .026], [.05, -.012]].map(([x, e]) => p.clone().addScaledVector(q, x).addScaledVector(o, e)) }), { uv: (a, j) => ROPE.at(a * 8, j * 4.5), w: p => (p.y > .98 ? trunkAt(p) : [J.Hips, 1]), open: true, round: .6, crease: 40 })
  const h = v3(s * (X + .062), .87, .0); brick(m, h, v3(.012, .05, .024), [J.Hips, 1], { uv: swatch(hook), taper: .2 });
}
const X2 = F.x2.r, ROPE = new Frame([X2[0], X2[1], X2[2], X2[1] + 36], 0, 100, 0, 18), BOOT2 = new Frame([X2[0], X2[1] + 40, X2[2], X2[3]], -27, 27, 4, 30)
/** Jungle hat, a vest that is all pockets, a tow rope over the shoulder. From the knee down he belongs to the road. */
export const offroad: Recipe = {
  label: 'Anak offroad', note: 'Jalannya ada. Tinggal dibikin.', female: false, age: .45, height: [.95, 1.02], ax: .19, head: 'cap', outfit: 'shirt',
  group: 'Pendatang', hours: [[5, 11], [13, 22]], places: ['lereng', 'kebun', 'bengkel', 'proyek', 'kafe'], brave: .68, keeps: [], share: .014,
  says: {
    hai: ['Lewat sini bisa, Mas. Kemarin bisa. Tadi pagi... hampir.', 'Jipnya nggak mogok. Lagi istirahat.', 'Lumpur ini jangan dicuci. Itu oleh-oleh.', 'Tali saya kuat. Yang lemah biasanya janjinya.', 'Kalau jalannya bagus, saya malah tersesat.'],
    tabrak: ['Pelan. Jalur licin, ya?', 'Wah, kena sabuk pengaman saya. Alias perut.', 'Hati-hati, ini lumpur basah. Eh, telat.'],
    blow: ['Heh! Saya biasa kena ranting, bukan kena orang!', 'Topiku! Awas topiku!'], hit: ['Woi! Jalan selebar ini masih kena!', 'Remnya, Mas! Bukan kleksonnya!'],
    fight: ['Sini, saya tarik pakai tali!', 'Medan begini sih enteng.'], plead: ['Sabar, Mas. Ambil saja, asal topinya jangan.', 'Oke, saya mundur. Gigi mundur ini.'], blade: ['Pisau begitu buat motong tali, Mas. Simpan.'], gun: ['Tenang, Mas... saya berhenti di sini.'],
    run: ['Gigi empat! Gigi empat!', 'Cari jalan lain! Yang nggak ada jalannya!'], thanks: ['Suwun. Nanti kalau nyangkut, panggil saya.', 'Nah, begini baru satu jalur. Kopi?'], help: ['Tenang, saya tarik. Saya biasa narik jip.'], tired: ['Kalau pakai jip... sudah dapat kamu.'],
  },
  mix: { women: .17, years: ['dewasa', 'dewasa', 'tua', 'muda'], builds: ['tegap', 'gempal', 'sedang', 'gempal', 'tegap'], men: ['rimba', 'rimba', 'rimba', 'handuk', 'rimba'], ladies: ['rimba', 'topi'], sets: [['#8a8450', '#c9b48a', '#6d6248', '#e8622c', '#5a4230'], ['#c2a26a', '#5f6e48', '#5a5f52', '#2f86b8', '#4a3728'], ['#5f6a52', '#b8512f', '#8c7a56', '#f0b72e', '#5a4230'], ['#7a5c42', '#a9b28a', '#5f6648', '#d8402f', '#3a2f28'], ['#6f7f86', '#d0b888', '#6a5a44', '#f08a2c', '#5a4230'], ['#a4683a', '#e0d2ae', '#5c5b48', '#4aa06a', '#4a3728'], ['#4f5f58', '#c98a3c', '#7d7152', '#e8d04a', '#5a4230']], prints: 2, cuts: 2, tache: .7, glasses: .12, first: { build: 'gempal', years: 'dewasa', face: 'lebar', mane: 'rimba', female: false, skin: '#94603c', cut: 0, print: 0, tache: 'walrus', goatee: .7, hair: '#241a16' } },
  style: { stride: 1.03, arms: .9, sway: 1.25, stoop: 4, wide: .044, bounce: .85, toe: 15, crouch: .008 },
  shape(m, q) {
    const { B } = headOf(m, q); if (q.cut) { top(m, B, { hem: .85, ease: .02, flare: .006 }) } else { inner(m, B, .84, .008); shell(m, B, { hem: .84, ease: .034, open: [[.83, .075], [1.0, .07], [1.2, .066], [1.36, .062], [1.46, .054]] }) } shirtCollar(m, B, 1.3)
    sleeves(m, B, { to: 1.06, ease: .024, end: 'open' }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .16, to: .19, stop: true }); shoes(m, 'boot', B, 1.12); towRope(m, B, 1, 8, q.cut ? .0 : .018)
    // pockets that are full: of what, he would have to look
    if (!q.cut) for (const s of [1, -1]) { for (const [y, h, x] of [[.93, .062, .62], [1.27, .044, .56]] as const) { const c = onFront(B, y, s * girth(B, y)[0] * x, .05); brick(m, c, v3(.05, h, .02), y > 1.1 ? trunkAt(c) : [J.Hips, 1], { rot: new THREE.Euler(0, s * .5, 0), taper: .16, uv: (k, x, v) => EXT.at((y > 1.1 ? 50 : 0) + (k ? 2 : x * 44 + 2), v * 18) }) } }
    for (const s of [1, -1]) { brick(m, v3(s * (.09 + .104 * B.leg), .61, .0), v3(.016, .074, .064), [s > 0 ? J.HpL : J.HpR, 1], { taper: .1, uv: (i, x, y) => F.leg.at(-15 + x * 6, 54 + y * 14) }); leg(m, s, ([[.27, .064, .072, .076], [.262, .056, .062, .068], [.15, .052, .061, .066], [.06, .05, .066, .066]] as Row[]).map((r): Row => [r[0], r[1] * B.leg, r[2] * B.leg, r[3] * B.leg]), { f: BOOT2 }) }
  },
  folds: c => foldAll(c, { w: 98, loose: 1.1, cuff: 105, pile: 1.2, knee: 1.3 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), MUD = '#6e4d2e', WET = '#4a3220', R = q.d, h = q.mane === 'handuk' || q.mane === 'topi' ? q.b : tone(q.c, .16); paintHeadOf(b, q, { hat: h, hat2: tone(h, -.42), weave: 'polos', glove: '#3a322a', towel: q.d })
    const mud = (x0: number, y0: number, x1: number, y1: number, n: number, a = .8) => { for (let i = 0; i < n; i++) { const x = b.r.range(x0, x1), y = b.r.range(y0, y1), r = b.r.range(.5, 1.9); b.oval(x, y, r, r * b.r.range(.6, 1.3), i % 3 ? MUD : WET, a); if (i % 2) b.mark([x, y, x + b.r.range(-1.4, 1.4), y - r * 2.4], r * .5, MUD, a * .8, .2, .2) } }
    paintTop(b, A, cl, { over: () => {
      for (const s of [1, -1]) { b.box(s * 7, 141, s * 58, 143, T(-.32), .8); if (q.cut) { pocket(b, A, s * 21, 131, 16, 15, true); b.oval(s * 21, 129.6, .8, .8, T(-.6)); b.box(s * 30, 144, s * 12, 147.4, T(.16), .8) } else { b.box(s * 12, 118, s * 26, 120, tone(R, .1), .9); b.seam([s * 6.6, 84, s * 5.6, 150], T(-.55), .7, .9); b.seam([s * 7.8, 84, s * 6.8, 150], T(.3), .4, .8, 1.2); b.box(s * 40, 101, s * 58, 118, T(.09), .8); b.seam([s * 40, 118, s * 58, 118], T(-.55), .6, .8); b.seam([s * 40, 101, s * 40, 118], T(-.55), .5, .7) } }
      if (q.cut) buttons(b, A, 90, 140, 6, T(.35)); const w = light(A) ? '#33302a' : '#f0e4c4'; backText(b, q.print ? 'SALAH' : 'JALUR', 131, 6.4, w); backText(b, q.print ? 'JALAN' : 'LICIN', 123.8, 6.4, q.cut ? w : R); mud(-52, 78, 52, 100, 26, .7); mud(-40, 100, 40, 122, 7, .5); b.fade(-58, 78, 58, 92, MUD, .5, 0) } })
    paintArm(b, A, cl, { hem: 106, skin: q.skin, strong: .9, over: () => { mud(-13, 86, 13, 103, 9, .7); b.box(-9, 128, 8, 137, tone(R, -.05), .92); b.text(q.print ? '4X4 KALI' : 'NYANGKUT', -.5, 132.4, 2.9, light(R) ? '#33302a' : '#fff6e2'); b.stitch([-9, 128, 8, 128, 8, 137, -9, 137, -9, 128], .4, '#f0e4c4') } }); paintCollar(b, q.cut ? A : q.b)
    if (!q.cut) paintInner(b, q.b, cl, { skin: q.skin, over: () => { const k = light(q.b) ? '#33302a' : '#f0e4c4'; b.text('SUDAH', 0, 122, 4.6, k); b.text('SAMPAI?', 0, 117, 4.2, k); b.fade(-22, 88, 22, 98, MUD, .6, 0) } })
    // up to the knee it is the hill that wears the trousers
    paintTrousers(b, q.c, cl, { wear: .5, over: () => { b.box(-15, 54, -9, 68, tone(q.c, -.1), .7); b.box(-15.4, 64, -8.6, 68.4, tone(q.c, .14), .9); const e = [-27, 2, -27, 45, -21, 49, -16, 43, -10, 50, -4, 55, 3, 51, 8, 44, 14, 47, 20, 42, 27, 46, 27, 2]; b.poly(e, MUD, .96); b.clip(e, () => { b.wash(12, -27, 2, 27, 52, [tone(MUD, .22), WET, tone(MUD, -.25), '#8a6a42'], 9, .7); for (let i = 0; i < 16; i++) { const x = b.r.range(-25, 25), y = b.r.range(14, 48); b.haze([x, y, x + b.r.range(-1, 1), y - b.r.range(4, 9)], 1.5, i % 2 ? WET : '#9a7a50', .6) } }); mud(-24, 44, 24, 70, 30, .85); b.fade(-27, 26, 27, 2, WET, 0, .5) } }); paintSeat(b, q.c, cl, { wear: .5, over: () => { mud(-50, 76, 50, 92, 18, .7); b.box(-58, 93, 58, 97, '#4a3626') } }, SEAT)
    paintShoe(b, tone(q.shoe, -.1), '#241c16', { hs: 3.6, boot: true, laces: R, toe: MUD, dust: .3 }); b.on(F.shoe, MUD, () => { b.wash(7, -10, 0, 22, 9, [tone(MUD, .2), WET], 5, .7); b.fade(-10, 7, 22, 13, q.shoe, 0, .85); for (let i = 0; i < 4; i++) b.mark([5.6 + i * 1.7, 9.2, 6.4 + i * 1.7, 13], .7, R, .9, .05, .05); mud(-8, 6, 20, 12, 8, .9); b.fade(-10, 0, 22, 3.6, '#1a120c', .8, .2) }); b.on(BOOT2, q.shoe, () => { b.wash(6, -27, 4, 27, 30, [tone(q.shoe, .2), tone(q.shoe, -.3)], 8, .4); for (let y = 8; y < 27; y += 3.4) b.seam([-5, y, 5, y + 1.6], R, .9, 1); b.fade(-27, 4, 27, 24, MUD, 1, .1); mud(-25, 8, 25, 27, 16, .9) })
    if (!q.cut) b.on(EXT, A, () => { for (const x of [0, 50]) { b.wash(4, x, 0, x + 50, 18, [T(.2), T(-.2)], 9, .4); b.box(x + 1, 11, x + 47, 17.4, T(.14)); b.seam([x + 1, 11, x + 47, 11], T(-.6), .6, .9); b.box(x + 21, 9.6, x + 27, 12.6, '#3a322a'); b.seam([x + 3, 1, x + 45, 1], T(-.5), .4, .7); b.fade(x, 0, x + 50, 4, x ? T(-.6) : MUD, .8, 0) } })
    b.on(ROPE, R, () => { for (const y of [0, 9]) { b.fade(0, y, 100, y + 3, tone(R, -.6), .7, 0); b.fade(0, y + 6, 100, y + 9, tone(R, -.6), 0, .7); for (let x = -4; x < 100; x += 3) { b.seam([x, y, x + 4, y + 9], tone(R, -.55), .8, .8); b.seam([x + 1.4, y, x + 5.4, y + 9], tone(R, .5), .5, .7) } } for (let i = 0; i < 9; i++) b.soft(b.r.range(0, 100), b.r.range(0, 18), 3, 2, MUD, .5) }); smalls(b, { band: q.b, strap: tone(h, -.5) }, ['#aeb4b6'])
  },
  air: {
    // both thumbs behind the rope: hands that are ready to pull something
    base(q, t, k) { q.hp -= 2; q.sp -= 3; q.np += 4; q.hr *= 1.2; limb(q, 'R', [18, 22, 22, 122, 6, 70], k); limb(q, 'L', [-15, 46, 64, 92, -11, 56], k); q.ny += Math.sin(t * .4) * 9 * k },
    walk(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'R', [18 + r * 3, 22, 22, 120, 6, 70], k); w.oL += 11 * k; w.tL += 10 * k; w.eL += 9 * k; w.gL = lerp(w.gL, 58, k); w.cr += r * 3.4 * k; w.hr *= 1 + .25 * k; w.py += Math.abs(r) * .005 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'R', [20 + r * 4, 26, 22, 118, 6, 76], k * .9); w.sp += 4 * k; w.oL += 13 * k; w.hr *= 1 + .5 * k; w.py -= .012 * k },
    habits: [
      // that slope over there: is it still there?
      { len: 4, play(q, t, e) { limb(q, 'L', [98, 30, 26, 116, -4, 6], e); q.ny += (14 + Math.sin(t * 1.3) * 20) * e; q.np -= 6 * e; q.sp -= 3 * e } },
      // left, then right, then mud: he explains the way with his whole arm
      { len: 4.4, play(q, t, e) { const s = Math.sin(t * 2.4); limb(q, 'L', [74 + s * 10, 12 + s * 26, 0, 14 + Math.max(0, -s) * 24, s * 14, 10], e); q.ny += (16 + s * 16) * e; q.cy += (8 + s * 8) * e; q.sp += 4 * e } },
      // knocks a kilo of road off his knee
      { len: 3, play(q, t, e) { const s = Math.max(0, Math.sin(t * 8)); q.hp += 16 * e; q.sp += 22 * e; q.np += 6 * e; q.py -= .03 * e; limb(q, 'L', [38 + s * 12, 8, 10, 14 + s * 16, 0, 10], e) } },
      { len: 3, play(q, t, e) { limb(q, 'L', [126, 10, 30, 128 + Math.sin(t * 5) * 3, 24, 40], e); q.np += 6 * e; q.nr += 5 * e } }], wait: [1.6, 4.4],
  },
}

export const GAYA = { gym, skena, anakmotor, punk, offroad }
