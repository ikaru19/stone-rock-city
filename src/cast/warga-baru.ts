import { Euler, type Bone } from 'three'
import { type V3, clamp, lerp, v3 } from '../util'
import { Frame, J, Mould } from './mould'
import { Brush, TAU, rgb, tone } from './brush'
import { F, HEADW, brick, hp3, octo, swatch } from './body'
import { limb, type Limb } from './air'
import { Body, bodyOf, girth } from './mix'
import { headOf, paintHeadOf } from './manes'
import { ARM_L, ARM_R, bar, fan, gem, grip, held, onFront, pot, shopping, sling, trunkAt, upright, weave } from './gear'
import { backText, belt, handbag, lanyard } from './kit'
import { AX, EXT, LONG, SEAT, bareArms, batik, buttons, calves, checks, flowers, foldAll, grime, hangLong, inner, legs, neckBand, neckCloth, paintArm, paintCollar, paintInner, paintNeckCloth, paintSandal, paintSeat, paintShin, paintShoe, paintTop, paintTrousers, pocket, shell, shirtCollar, shoes, skirt, sleeves, smalls, standCollar, top, trouserSeat } from './dress'
import { paintCalves, paintSkirt } from './market'
import type { Extra, Paints, Recipe } from './types'

/* ================================================================== *
 *  WARGA BARU: the people you meet in every street, and three who     *
 *  make you look twice.                                               *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }, ink = (c: string) => (light(c) ? tone(c, -.68) : '#f3ead4')

/* ---- things they carry ---- */
/** Helper bone in the closed hand. */
const inHand = (q: Paints, s: number, bone = s > 0 ? J.HaL : J.HaR): Extra[number] => { const g = grip(bodyOf(q), s); return [bone, g.x, g.y, g.z] }
/** A stick on a bone of the chest goes from the right hand through the left one, wherever the two are. */
const PR = v3(), PL = v3(), UP = v3(0, 1, 0)
function twoHands(b: Bone[], x: Bone) { for (const [p, s, sh] of [[PL, 1, J.ShL], [PR, -1, J.ShR]] as const) { p.set(-s * .024, -.061, 0); for (let i = 2; i >= 0; i--) p.applyQuaternion(b[sh + i].quaternion).add(b[sh + i].position) } x.position.copy(PR); x.quaternion.setFromUnitVectors(UP, PL.sub(PR).normalize()) }
/** Thin plastic bag with something warm in it. s = the hand. */
function kresek(m: Mould, B: Body, i: number, s: number, f: Frame) {
  const g = grip(B, s), w = held(i), c = v3(g.x, g.y - .32, g.z), ring = (y: number, a: number, b: number) => octo(7, c.x, c.y + y, c.z, a, b, b, .84); m.loft([ring(0, .034, .055), ring(.022, .062, .088), ring(.1, .068, .095), ring(.17, .046, .07), ring(.215, .014, .036)], { uv: (e, j) => f.at(j * 14, e * 4.4), w: () => w, a: f.at(50, 0), crease: 30, round: .3, ao: e => [.8, 1, 1, .95, .8][e] })
  for (const d of [1, -1]) bar(m, w, c.clone().add(v3(0, .2, d * .03)), v3(g.x, g.y - .006, g.z + d * .012), .0065, f.at(20, 16), 3)
}
/** Bird cage on its way to a sunny wall, under its own little blanket. */
function sangkar(m: Mould, B: Body, i: number, s: number, f: Frame, wood: number) {
  const g = grip(B, s), w = held(i), c = v3(g.x, g.y - .47, g.z); pot(m, w, c, [[0, .112], [.012, .13], [.05, .134], [.24, .13], [.335, .095], [.385, .03]], f, [0, 1], { n: 9, round: .7, lid: true, crease: 46, sq: .72 })
  bar(m, w, c.clone().add(v3(0, .38, 0)), v3(g.x, g.y + .012, g.z), .006, swatch(wood)(), 3); bar(m, w, v3(g.x, g.y + .004, g.z - .03), v3(g.x, g.y + .004, g.z + .03), .008, swatch(wood)(), 4)
}
/** Open helmet, carried by its strap. */
function helm(m: Mould, B: Body, i: number, s: number, f: Frame, strap: number) {
  const g = grip(B, s), w = held(i), c = v3(g.x + s * .02, g.y - .3, g.z); pot(m, w, c, [[0, .112, .132], [.012, .122, .142], [.075, .126, .147], [.15, .11, .126], [.198, .064, .074], [.212, .016, .018]], f, [0, 1], { n: 9, round: .8, crease: 62, lid: true, sq: .73 }); for (const d of [1, -1]) bar(m, w, c.clone().add(v3(0, .03, d * .138)), v3(g.x, g.y - .004, g.z + d * .01), .006, swatch(strap)(), 3)
}
const paintKresek = (b: Brush, c: string, stripe = true) => b.on(EXT, c, () => { if (stripe) for (let x = 2; x < 100; x += 12) b.box(x, 0, x + 6, 18, tone(c, light(c) ? -.45 : .3), .8); for (let i = 0; i < 9; i++) b.haze([i * 12, 17, i * 12 + 4, 9, i * 12 + 1, 2], 1.6, tone(c, i % 2 ? .6 : -.6), .5); b.fade(0, 0, 100, 5, '#1c1712', .4, 0) })
const paintHelm = (b: Brush, c: string, d: string) => b.on(EXT, c, () => { b.box(0, 5.4, 100, 7, d); b.box(0, 7.6, 100, 8.2, tone(d, .4)); b.box(0, 0, 100, 2.4, '#1d1b1c'); b.fade(0, 18, 100, 9, '#fff6e0', .5, 0); for (const x of [16, 72]) b.haze([x, 4, x + 4, 11, x + 9, 16], 2.4, '#fffaf0', .75) })

/* ================================================================== *
 *  PAKLEK: the uncle of every street, thin as a clothes line          *
 * ================================================================== */
/** How the trousers end, version by version. */
const KAKI = ['panjang', 'lipat', 'panjang', 'pendek', 'panjang', 'panjang', 'lipat', 'panjang', 'pendek', 'lipat', 'panjang', 'pendek'] as const, kaki = (q: Paints) => KAKI[q.v % 12]
/** What some of them have with them. */
const BAWA: Record<number, 'sangkar' | 'kresek' | 'helm' | undefined> = { 3: 'sangkar', 4: 'kresek', 5: 'helm', 9: 'kresek', 10: 'helm' }, sisi = (q: Paints) => (BAWA[q.v] === 'kresek' ? -1 : 1)
/** Shirts somebody handed out. The people who paid for them are long forgotten, so are their names. */
const BAGIAN: readonly (readonly [string, string])[] = [['', ''], ['JALAN SEHAT', 'RW 04 KOMPAK'], ['', ''], ['REUNI', 'ANGKATAN LUPA']]
export const paklek: Recipe = {
  label: 'Paklek', note: 'Keluar beli kopi sachet. Pulangnya magrib.', female: false, age: .52, height: [.94, 1.02], ax: .18, head: 'short', outfit: 'shirt',
  group: 'Warga', hours: [[5, 24]], places: ['kampung', 'kafe', 'jalan', 'pasar', 'bengkel', 'toko', 'terminal', 'kebun', 'alun-alun'], brave: .55, keeps: ['kopi', 'kelontong', 'pulsa', 'gorengan', 'bengkel'], share: .17,
  mix: {
    women: 0, years: ['dewasa', 'dewasa', 'tua', 'dewasa', 'muda'], builds: ['kurus', 'sedang', 'ringkih', 'kurus', 'sedang'], faces: ['tirus', 'lonjong', 'persegi', 'lebar', 'kendur', 'bulat'], men: ['sisir', 'topi', 'ikal', 'cepak', 'botak', 'peci', 'gondrong', 'kupluk', 'klimis', 'topiBalik', 'acak', 'ember'], tache: .5, glasses: .2, prints: 4, cuts: 4,
    sets: [['#c4593c', '#f0dfb8', '#4d4a45', '#2d4356', '#3f7390'], ['#e4ad32', '#2f6b4c', '#6d5b45', '#c23f34', '#2d2a2b'], ['#2f4f74', '#d8cfba', '#7a6b55', '#e07f3a', '#7a4a30'], ['#efe8d8', '#4f8f7f', '#3f5f8a', '#b5482f', '#d0473a'], ['#3f7d52', '#f2ead2', '#3d3f47', '#e6b43c', '#33302f'], ['#8c2f36', '#c9d2d0', '#5a6472', '#efc65a', '#d9d4c6'], ['#7fa9bd', '#7a3f2e', '#8a744f', '#f3e2b4', '#4a7a4a'], ['#8a8252', '#f3e9cf', '#33363c', '#6b3f2a', '#5c3b27'], ['#d9722f', '#38424e', '#4a4f3c', '#f2ead8', '#26303a'], ['#b9b4a6', '#c65b3a', '#5c4636', '#3f6d86', '#8a5a34'], ['#5b4a7c', '#e9c98c', '#565049', '#8fb0a6', '#3a2c25'], ['#d8e0de', '#b03a4a', '#25303f', '#2f6f9a', '#e2b23a']],
    first: { build: 'kurus', years: 'dewasa', face: 'tirus', mane: 'sisir', skin: '#a86f48', hair: '#1f1713', tache: 'thin', goatee: 0, glasses: false } },
  style: { stride: .98, arms: 1.1, sway: 1.35, stoop: 4, wide: .012, bounce: 1.05, toe: 14, crouch: .002 },
  extra: q => (BAWA[q.v] ? [inHand(q, sisi(q))] : []), gear: [{ name: 'bawaan', bones: [0], hand: 'R', if: q => !!BAWA[q.v] && sisi(q) < 0 }, { name: 'tentengan', bones: [0], hand: 'L', if: q => !!BAWA[q.v] && sisi(q) > 0 }],
  shape(m, q) {
    const { B } = headOf(m, q), K = kaki(q), towel = q.cut === 3, what = BAWA[q.v], s = sisi(q)
    if (q.cut === 0) { top(m, B, { hem: .85, ease: .021, flare: .008 }); shirtCollar(m, B, 1.15); sleeves(m, B, { to: 1.04, ease: .02, end: 'roll', watch: q.print === 2 ? 9 : undefined }) }
    else if (q.cut === 1) { top(m, B, { hem: .87, ease: .019, flare: .006 }); neckBand(m, B, .012); sleeves(m, B, { to: 1.13, ease: .024, end: 'open', watch: q.print === 0 ? 9 : undefined }) }
    else if (q.cut === 2) { inner(m, B, .9); shell(m, B, { hem: .855, ease: .034, flare: -.004, open: [[.85, .062], [1.05, .05], [1.3, .042], [1.46, .04]] }); standCollar(m, B, .034); sleeves(m, B, { to: .885, ease: .026, end: 'rib' }) }
    else { top(m, B, { hem: .87, ease: .013, flare: .004 }); if (kutang(q)) bareArms(m, B); else { neckBand(m, B, .008); sleeves(m, B, { to: 1.14, ease: .022, end: 'open' }) } neckCloth(m, B, { l: 1.17, r: 1.25, w: .04, out: .02 }) }
    trouserSeat(m, B, 0, 0); legs(m, B, K === 'pendek' ? { to: .47, loose: .3 } : K === 'lipat' ? { to: .2, loose: .16, roll: true } : { loose: .07 }); shoes(m, q.v === 5 ? 'sneaker' : q.print === 2 ? 'sandal' : 'jepit', B)
    if (what === 'sangkar') sangkar(m, B, 0, s, EXT, 8); if (what === 'kresek') kresek(m, B, 0, s, EXT); if (what === 'helm') helm(m, B, 0, s, EXT, 7)
  },
  folds: (c, q) => foldAll(c, { w: 100, loose: q.cut === 2 ? 1.05 : 1.25, cuff: q.cut ? 90 : 102, leg: kaki(q) === 'pendek' ? 'short' : 'long', pile: kaki(q) === 'panjang' ? 1.3 : .5 }), drape: q => `${q.cut === 2}${kaki(q) === 'pendek'}`,
  paint(b, q, cl) {
    const A = q.a, S = (t: number) => tone(q.skin, t), K = kaki(q), hem = K === 'pendek' ? 47 : K === 'lipat' ? 20 : 0, dark = tone(A, light(A) ? -.45 : .4)
    paintHeadOf(b, q, { hat: q.mane === 'peci' ? '#24242c' : q.mane === 'ember' ? tone(q.c, .12) : q.cut === 2 ? q.d : q.b, hat2: q.mane === 'peci' ? '#3b3b46' : q.a, weave: q.mane === 'kupluk' ? 'rajut' : 'polos' })
    // the pattern of a shirt for work, for prayers and for the photograph
    const pr = (x0: number, y0: number, x1: number, y1: number) => { if (q.print === 0) checks(b, [x0, y0, x1, y1], q.b, q.d, 10.5, .55); if (q.print === 3) for (let x = x0; x < x1; x += 6.4) { b.box(x, y0, x + 2.2, y1, dark, .6); b.box(x + 3.4, y0, x + 4, y1, q.d, .75) } if (q.print === 2) for (let x = x0, i = 0; x < x1; x += 7, i++) for (let y = y0 + (i % 2) * 4; y < y1; y += 8) { b.poly([x - 2, y, x, y - 3, x + 2, y, x, y + 3], q.b, .8); b.oval(x, y, .7, .9, q.d) } }
    if (q.cut === 0) { paintTop(b, A, cl, { k: 1.1, under: () => pr(-58, 80, 58, 154), over: () => { buttons(b, A, 92, 142, 5, '#efe6d2'); pocket(b, A, 19, 131, 12, 12, q.print === 2); if (q.print === 0) { b.box(15.6, 127, 16.6, 134.4, '#27406e'); b.box(15.6, 133.4, 16.6, 134.4, '#d9d9d2') } b.soft(0, 143, 10, 7, tone(A, -.6), .3) } }); paintArm(b, A, cl, { hem: 104, skin: q.skin, strong: 1, under: () => pr(-17, 100, 17, 148) }); paintCollar(b, A) }
    else if (q.cut === 1) {
      const [t1, t2] = BAGIAN[q.print], I = ink(A), two = q.print === 0 || q.print === 3
      paintTop(b, A, cl, { k: 1.15, under: () => { if (q.print === 0) b.poly([-58, 154, -58, 128, -31, 124, 0, 118, 31, 124, 58, 128, 58, 154], q.b); if (q.print === 3) for (const s of [1, -1]) b.poly([s * 58, 154, s * 58, 136, s * 28, 134, s * 9, 154], q.b) }, over: () => {
        // a round white space where a face used to be promised, and a line for a name nobody remembers
        if (q.print === 0) { for (const x of [0, 58, -58]) { b.oval(x, 121, 10.5, 9.4, '#f4efe0'); b.oval(x, 121, 10.5, 9.4, q.d, .16); b.box(x - 13, 106.6, x + 13, 109.4, '#f4efe0'); b.box(x - 9, 103, x + 9, 104.6, '#f4efe0', .85) } b.wash(6, -12, 104, 12, 130, [tone(A, .1)], 5, .4) }
        if (t1) { b.text(t1, 0, 122, q.print === 3 ? 8.4 : 5.6, I, .92); if (q.print === 3) { b.text(t2, 0, 113.6, 3.9, I, .85); backText(b, 'LALI AKU', 117, 7.4, I) } else { b.oval(0, 131.4, 3.2, 3.2, q.d); b.text(t2, 0, 115.6, 3.7, q.d === A ? I : q.d); backText(b, 'HADIAH UTAMA', 128, 5.4, I); backText(b, 'WEDHUS', 119, 9.4, q.d); backText(b, '(BELUM DIAMBIL)', 111, 4.2, I) } }
        b.soft(0, 146, 11, 6, tone(A, -.55), .35); grime(b, [-40, 84, 40, 112], '#8d7552', 5, .2) } })
      paintArm(b, A, cl, { hem: 113, skin: q.skin, strong: .9, under: () => two && b.box(-17, 112, 17, 148, q.b), over: () => b.box(-17, 113, 17, 114.6, two ? tone(q.b, -.25) : tone(A, -.25)) })
    } else if (q.cut === 2) {
      paintTop(b, A, cl, { k: 1.05, light: .36, under: () => { if (q.print !== 2) b.poly([-58, 154, -58, 126, -30, 122, 30, 122, 58, 126, 58, 154], q.print ? q.d : tone(A, .3), .95) }, over: () => { b.box(-58, 76, 58, 90, tone(A, -.2)); for (let x = -57; x < 58; x += 1.9) b.seam([x, 77, x, 89], tone(A, -.55), .5, .5); for (const s of [1, -1]) { b.box(s * 4, 84, s * 6.8, 152, tone(A, -.4)); b.seam([s * 6.6, 86, s * 6.4, 150], '#c9ced2', .6, .9, .9); b.mark([s * 27, 108, s * 15, 99], 1.8, tone(A, -.7), .9, .06, .06); b.seam([s * 27.4, 109.4, s * 15.6, 100.4], tone(A, .4), .5, .7) } if (q.print === 2) { b.box(-58, 118, 58, 121, q.d); b.box(-58, 123, 58, 124.2, '#f0e9d8') } } })
      paintArm(b, A, cl, { cuff: tone(A, -.2), cuffAt: 92, under: () => (q.print === 2 ? b.box(-2, 84, 3, 148, q.d) : b.box(-17, 128, 17, 148, q.print ? q.d : tone(A, .3))) }); paintInner(b, q.b, cl, { skin: q.skin, over: () => q.print === 1 && [94, 101, 108, 115, 122].forEach(y => b.box(-22, y, 22, y + 3, tone(q.b, light(q.b) ? -.5 : .5), .8)) }); paintCollar(b, A, { edge: q.d })
    } else {
      const bare = kutang(q), C = bare ? '#ece8dc' : A; paintTop(b, C, cl, { k: 1.1, under: () => { if (q.print === 2) [88, 97, 106, 115, 124, 133].forEach(y => b.box(-58, y, 58, y + 4, q.b, .85)) }, over: () => {
        if (!bare) { b.soft(0, 146, 11, 6, tone(A, -.55), .3); return }
        // a singlet: the shoulders are his own
        for (const s of [1, -1]) { b.poly([s * 17.5, 156, s * 18.5, 146, s * 22, 137, s * 27, 131, s * 34, 131, s * 41, 138, s * 44.5, 147, s * 45, 156], q.skin); b.seam([s * 17.5, 154, s * 18.5, 146, s * 22, 137, s * 27, 131, s * 34, 131, s * 41, 138, s * 44.5, 147, s * 45, 154], tone(C, -.35), .9, .8); b.soft(s * 31, 144, 7, 8, S(.2), .4) } b.poly([-10, 156, -9, 146, -5, 139, 0, 137, 5, 139, 9, 146, 10, 156], q.skin); b.seam([-10, 154, -9, 146, -5, 139, 0, 137, 5, 139, 9, 146, 10, 154], tone(C, -.35), .9, .8); for (let x = -56; x < 58; x += 2.2) if (Math.abs(x) < 17) b.seam([x, 82, x, 136], tone(C, -.25), .35, .35); grime(b, [-30, 84, 30, 112], '#a58e66', 6, .25) } })
      if (bare) paintArm(b, q.skin, cl, { k: .2, hem: 150, skin: q.skin, strong: 1 }); else paintArm(b, A, cl, { hem: 114, skin: q.skin, strong: .9, under: () => q.print === 2 && [118, 127, 136].forEach(y => b.box(-17, y, 17, y + 4, q.b, .85)) }); paintNeckCloth(b, q.print === 2 ? '#e9dfc6' : q.b, { bands: q.d })
    }
    paintTrousers(b, q.c, cl, { wear: .55, crease: K === 'panjang' && !q.cut, denim: q.cut === 1 && K === 'lipat', dust: K === 'panjang' ? .2 : 0, over: () => { if (hem) paintShin(b, q.skin, hem, S, { hair: .9 }); if (K === 'lipat') { b.box(-27, 20, 27, 26, tone(q.c, .22)); b.seam([-27, 26, 27, 26], tone(q.c, -.55), .6, .8) } if (K === 'pendek') { b.box(-27, 47, 27, 49.4, tone(q.c, -.3), .7); if (q.v !== 8) for (const x of [-17, -13.4]) b.box(x, 47, x + 2, 94, q.d, .85) } } })
    paintSeat(b, q.c, cl, { wear: .5, over: () => { if (q.cut) { b.mark([-2, 93, -4, 88, -3, 83], .9, '#ece6d6', 1); b.mark([2, 93, 3, 87, 5, 84], .9, '#ece6d6', 1) } else { b.box(-58, 92.6, 58, 97, '#4a3222'); b.box(-3.2, 92, 3.2, 97.4, '#b9bcc0') } b.box(30, 80, 43, 90, tone(q.c, .08), .6); b.seam([30, 90, 43, 90], tone(q.c, -.6), .5, .8) } }, SEAT)
    if (q.v === 5) paintShoe(b, '#3a3f49', '#e4ddcd', { hs: 2.8, laces: '#ece6d8', band: q.d, dust: .4 }); else paintSandal(b, q.skin, q.shoe, q.print === 2 ? '#3a2a20' : tone(q.shoe, .45), 2, { thong: q.print !== 2, dust: .3 })
    const what = BAWA[q.v]; if (what === 'kresek') paintKresek(b, q.v === 9 ? '#26262c' : '#e8453c', q.v !== 9); if (what === 'helm') paintHelm(b, q.v === 5 ? '#b8322e' : '#2b3440', q.v === 5 ? '#efe6d2' : q.d)
    if (what === 'sangkar') b.on(EXT, q.d, () => { for (let x = 0; x < 100; x += 12.5) { b.box(x, 0, x + 6.2, 18, tone(q.d, -.22), .8); b.oval(x + 6.2, 8, 2.6, 2.4, '#f2e6c4'); b.oval(x + 6.2, 8, 1.2, 1.1, tone(q.d, -.35)) } b.box(0, 1.2, 100, 3, '#f2e6c4'); for (let x = 1; x < 100; x += 2.4) b.seam([x, 0, x, 1.4], '#f2e6c4', .7, .9); b.box(48.8, 0, 51.4, 14, '#241d18'); b.box(0, 15.6, 100, 16.4, '#f2e6c4') })
    smalls(b, { band: q.cut === 1 && (q.print === 0 || q.print === 3) ? tone(q.b, -.15) : tone(q.cut === 3 && kutang(q) ? '#ece8dc' : A, -.2), tie: '#8f979c' }, ['#8a5c34', '#c9ced2'])
  },
  hang(b, x) { if (x[0]) upright(b, x[0], x[0].parent === b[J.HaL] ? ARM_L : ARM_R) },
  air: {
    // one hand in the pocket, weight on one leg, as if he had been standing there since the street was built
    base(q, t, k, h) { q.hr *= 1.5; q.sr *= 1.25; q.sp += 2; q.np -= 1; limb(q, 'L', [-17, 17, 30, 42, 2, 52], k * (1 - h.L)); if (h.L) limb(q, 'L', [2, 19, 6, 10, 0, 76], h.L); if (h.R) limb(q, 'R', [2, 14, 4, 10, 0, 76], h.R); q.eR += 9 * k * (1 - h.R); q.tR += 8 * k * (1 - h.R) },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [-15 + r * 4, 19, 28, 44, 2, 52], k * .85 * (1 - h.L)); if (h.L) limb(w, 'L', [2 + r * 5, 21, 6, 12, 0, 76], k * h.L); if (h.R) limb(w, 'R', [2 - r * 5, 15, 4, 12, 0, 76], k * h.R); w.cr += r * 2.2 * k; w.np -= 2 * k; w.nr += r * 1.6 * k; w.aR *= 1 + .18 * k * (1 - h.R) },
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.sp += 3 * k; w.np -= 5 * k; w.cr += r * 3 * k; w.oL += 10 * k; w.oR += 10 * k; if (h.L) limb(w, 'L', [14 + r * 8, 26, 14, 58, 0, 78], k * h.L); if (h.R) limb(w, 'R', [14 - r * 8, 24, 14, 52, 0, 78], k * h.R) },
    habits: [
      // a mosquito on the neck, and then a look at the hand: got it?
      { len: 3.4, play(q, t, e, h) { const f = e * (1 - h.R), s = clamp((t - .6) / .14) * clamp((1.7 - t) / .35), l = clamp((t - 1.6) / .5); limb(q, 'R', [lerp(52, 38, l), lerp(24 + 16 * (1 - s), 4, l), lerp(34, 40, l), lerp(142 - 22 * (1 - s), 98, l), lerp(0, -30, l), 14], f); q.nr -= 11 * s * e; q.ny += (10 * s - 6 * l) * e; q.np += 15 * l * e } },
      // will it rain or will it not
      { len: 4, play(q, t, e, h) { limb(q, 'R', [54, 95, -60, 119, 7, 6], e * (1 - h.R)); q.np -= 15 * e; q.sp -= 6 * e; q.cp -= 4 * e; q.ny += Math.sin(t * 1.3) * 22 * e } },
      // arms crossed, nodding to something that was said yesterday
      { len: 4.6, play(q, t, e, h) { const f = e * (1 - Math.max(h.L, h.R)); limb(q, 'L', [30, 2, 72, 96, 8, 40], f); limb(q, 'R', [34, -2, 70, 102, 8, 40], f); q.np += (4 + Math.max(0, Math.sin(t * 4.4)) * 7) * e; q.sp -= 3 * e } },
      { len: 3.2, play(q, t, e, h) { limb(q, 'R', [137, -8, 27, 146, 45 + Math.sin(t * 11) * 6, 24], e * (1 - h.R)); q.np += 9 * e; q.nr -= 6 * e } }], wait: [1.6, 4.6],
  },
  says: {
    hai: ['Dari mana, Mas?', 'Monggo, Mas. Mampir.', 'Lho, durung mulih?', 'Hawane adem, ya. Enake ngopi.', 'Mas, bawa korek?', 'Ngopi sik, Mas.'],
    tabrak: ['Alon-alon, Mas.', 'Lho, jalane jembar lho.', 'Kopiku tumpah, Mas. Untung sudah habis.', 'Nyenggol boleh, asal nyapa.'],
    blow: ['Aduh! Salahku opo?', 'Wis tuwek kok dijotos!', 'Mas, aku iki kenal bapakmu lho!'],
    todong: ['Isine mung kunci motor, Mas.', 'Sabar, Mas. Dompetku di rumah, aku juga dicari istri.', 'Ambil sandalku ae. Baru, lho.'],
    grateful: ['Suwun, Mas. Nanti tak buatkan kopi.', 'Untung ada sampeyan. Wis, mampir!', 'Suwun, yo. Jangan bilang istriku.'],
  },
}
/** Singlet and nothing over it. */
const kutang = (q: Paints) => q.cut === 3 && q.print !== 2

/* ================================================================== *
 *  BULIK: the aunt of every street, hair in the wind                  *
 * ================================================================== */
const PAKAI = ['daster', 'blus', 'rok', 'senam'] as const, pakai = (q: Paints) => PAKAI[q.cut], berok = (q: Paints) => q.cut === 0 || q.cut === 2
/** What some of them have with them besides the purse: vegetables, a bag, a broom. */
const BELI: Record<number, 'sayur' | 'kresek' | 'sapu' | undefined> = { 1: 'sayur', 2: 'kresek', 4: 'sapu', 6: 'sayur', 9: 'kresek', 10: 'sapu' }, dompet = (q: Paints) => !BELI[q.v] && q.cut !== 3, isi = (q: Paints) => BELI[q.v] ?? (dompet(q) ? 'dompet' : undefined)
/** Hair straight from the salon of a niece. */
const semir = (q: Paints) => (q.years !== 'tua' && q.mane !== 'ikal' && rgb(q.hair)[0] < 60 && q.v % 3 === 1 ? ['#5e2f1b', '#7a4a24', '#4a2028', '#6a3a2a'][q.v / 3 | 0] : q.hair)
/** Nobody over sixty here lets it hang. */
const rambut = (q: Paints): Paints => (q.years === 'tua' && (q.mane === 'panjang' || q.mane === 'gondrong') ? { ...q, mane: 'sanggul' } : q)
/** Broom of palm ribs on a long stick. Both hands belong to it. */
function sapu(m: Mould, B: Body, i: number, wood: number, straw: number) {
  const g = grip(B, -1), w = held(i), P = (y: number) => v3(g.x, g.y + y, g.z); bar(m, w, P(-.62), P(.5), .0105, swatch(wood)(), 5); m.loft([[-.56, .02, .02], [-.64, .034, .028], [-.82, .075, .04], [-.97, .125, .046]].map(([y, a, k]) => octo(7, g.x, g.y + y, g.z, a, k, k, .8)), { uv: swatch(straw), w: () => w, a: swatch(wood)(), crease: 24, round: .2, ao: e => [.75, 1, .95, .8][e] })
  m.loft([[-.6, .031], [-.63, .036]].map(([y, r]) => octo(6, g.x, g.y + y, g.z, r, r, r, .8)), { uv: swatch(6), w: () => w, round: .3 })
}
export const bulik: Recipe = {
  label: 'Bulik', note: 'Beli garam sebentar. Pulangnya bawa kabar tiga gang.', female: true, age: .5, height: [.88, .96], ax: .166, head: 'bun', outfit: 'gamis',
  group: 'Warga', hours: [[5, 21.5]], places: ['kampung', 'pasar', 'toko', 'jalan', 'taman', 'sekolah', 'alun-alun', 'kafe'], brave: .4, keeps: ['kelontong', 'nasi', 'baju', 'gorengan', 'buah', 'es'], share: .15,
  mix: {
    women: 1, years: ['dewasa', 'muda', 'dewasa', 'dewasa', 'tua'], builds: ['sedang', 'gempal', 'kurus', 'sedang', 'tegap'], men: ['bob'], ladies: ['ikal', 'panjang', 'cepol', 'bob', 'kuncir', 'jedai', 'kuncir', 'sanggul', 'gondrong', 'cepol', 'panjang', 'bob'], prints: 4, cuts: 4, glasses: .22,
    sets: [['#b5402f', '#f4d9a0', '#3a2a55', '#e9a13a', '#3f8f86'], ['#2f7f7a', '#f0dcb0', '#6a5a72', '#e2674a', '#a8482c'], ['#f0c33f', '#5f3f7f', '#3f6fa8', '#fdf3d8', '#c84a5e'], ['#d9486f', '#2c2f3f', '#2f3344', '#f6e7c4', '#e9e4d8'], ['#6b3f86', '#f2cfd6', '#8a5a3a', '#7fc0b0', '#d98a3a'], ['#e9e3d2', '#b8472f', '#4d6a4a', '#3f6f9a', '#5a3a2a'], ['#e67f35', '#fff0cf', '#7a2f4a', '#3f7f5f', '#2f5f8a'], ['#3f9fc0', '#f4ead0', '#38455a', '#f2b83a', '#f0ece2'], ['#3e6b3f', '#f3d9a8', '#a8452f', '#e8a0a8', '#7a4a6a'], ['#e8a3b2', '#3f5f5a', '#5c4a3c', '#b5394a', '#3a3a44'], ['#8a2f3c', '#f0e2c0', '#d9b06a', '#5fa39a', '#d8c9a4'], ['#8fb84a', '#3a3f55', '#3d3f4a', '#f7f0d8', '#d8503f']],
    first: { build: 'sedang', years: 'dewasa', face: 'matang', mane: 'cepol', skin: '#c08a5f', hair: '#1f1713', glasses: false } },
  style: { stride: .92, arms: .9, sway: 1.65, stoop: 1, wide: -.004, bounce: 1.1, toe: 7, crouch: 0 },
  extra: q => [...(berok(q) ? LONG : []), ...(isi(q) ? [inHand(q, dompet(q) ? 1 : -1, isi(q) === 'sapu' ? J.Chest : undefined)] : [])],
  gear: [0, 12].flatMap(n => (['L', 'R', 'both'] as const).map(hand => ({ name: hand + n, bones: [n], hand, if: (q: Paints) => +berok(q) * 12 === n && !!isi(q) && hand === (dompet(q) ? 'L' : isi(q) === 'sapu' ? 'both' : 'R') }))),
  shape(m, q) {
    const { B, L } = headOf(m, rambut(q)), n = berok(q) ? 12 : 0, W = pakai(q), what = isi(q)
    if (W === 'daster') { top(m, B, { hem: .92, ease: .02 }); neckBand(m, B, .004); sleeves(m, B, { to: 1.17, ease: .034, end: 'open', ring: 8 }); skirt(m, B, { from: 1.0, to: q.print % 2 ? .34 : .46, ease: .034, waist: .03, flare: .055, wave: .016 }) }
    else if (W === 'blus') { top(m, B, { hem: .81, ease: .02, flare: .026, belt: q.print === 1 ? .012 : 0 }); if (q.print % 2) shirtCollar(m, B, 1.1); else neckBand(m, B, .012); sleeves(m, B, { to: .99, ease: .03, end: 'open', ring: 8, watch: 10 }) }
    else if (W === 'rok') { top(m, B, { hem: .9, ease: .015, flare: .004 }); neckBand(m, B, .008); sleeves(m, B, { to: 1.14, ease: .018, end: 'open', ring: 8 }); skirt(m, B, { from: .99, to: q.print === 2 ? .4 : .24, ease: .018, waist: .008, flare: q.print === 2 ? .07 : .02, wave: .012 }) }
    else { top(m, B, { hem: .84, ease: .02, flare: .006 }); neckBand(m, B, .012); sleeves(m, B, { to: .872, ease: .014, end: 'rib', watch: 10 }); neckCloth(m, B, { l: 1.2, r: 1.16, w: .042, out: .02 }) }
    if (n) calves(m, B, W === 'daster' ? (q.print % 2 ? .43 : .55) : q.print === 2 ? .49 : .33); else { trouserSeat(m, B, 0, 0); legs(m, B, W === 'blus' ? { to: .17, loose: .12 } : { loose: -.1, rib: true }) } shoes(m, W === 'senam' ? 'sneaker' : W === 'blus' && q.print % 2 ? 'flat' : W === 'blus' ? 'sandal' : 'jepit', B)
    // earrings, and rollers on the days that matter
    for (const s of [1, -1]) gem(m, HEADW, hp3([L.t2[0] + 1, 7.9, -.6], s), .0072, swatch(8)(), 1.35); if (W === 'daster' && q.print === 1 && q.mane !== 'panjang') for (const [x, y, z] of [[0, 23.4, 6.6], [0, 25.8, 2.4]]) bar(m, HEADW, hp3([x - 4.6, y, z]), hp3([x + 4.6, y, z]), .021, swatch(11)(), 6)
    if (what === 'dompet') { const g = grip(B, 1); brick(m, v3(g.x + .012, g.y - .012, g.z + .035), v3(.014, .05, .1), held(n), { taper: 0, uv: (i, x, y) => (i === 5 ? swatch(8)() : i === 2 || i === 3 ? DOM.at(4 + x * 92, y * 18) : DOM.at(1, y * 18)) }) }
    if (what === 'sayur') shopping(m, B, n, tasF(q), [swatch(12)(), swatch(13)()]); if (what === 'kresek') kresek(m, B, n, -1, tasF(q)); if (what === 'sapu') sapu(m, B, n, 14, 15)
  },
  folds: (c, q) => (berok(q) ? foldAll(c, { w: 98, loose: .95, skirt: 'pipe' }) : foldAll(c, { w: 99, loose: q.cut === 1 ? 1.1 : .8, cuff: q.cut === 1 ? 99 : 90, pile: .5, knee: .8 })), drape: q => (berok(q) ? 'rok' : String(q.cut)),
  paint(b, q, cl) {
    const A = q.a, W = pakai(q), pale = tone(q.b, .15), I = ink(A)
    paintHeadOf(b, { ...rambut(q), hair: semir(q) }, { nail: q.v % 2 ? tone(q.d, -.05) : undefined })
    if (W === 'daster') {
      // batik from a market stall: big leaves, a border at the hem, dots where the wax ran
      const pr = (x0: number, y0: number, x1: number, y1: number, k: number) => { if (q.print === 0) { batik(b, [x0, y0, x1, y1], q.b, q.c, 15 * k) } else if (q.print === 1) { for (let y = y0, i = 0; y < y1 + 8; y += 11 * k, i++) for (let x = x0 + (i % 2) * 8 * k; x < x1 + 8; x += 16 * k) { for (let a = 0; a < 5; a++) { const t = a * 1.257 + i; b.oval(x + Math.cos(t) * 3.2 * k, y + Math.sin(t) * 3.2 * k, 3 * k, 1.7 * k, q.b, .95, t) } b.oval(x, y, 1.7 * k, 1.7 * k, q.d); b.mark([x + 5 * k, y - 4 * k, x + 8 * k, y - 1.5 * k, x + 9.6 * k, y + 3 * k], 1.5 * k, q.c, .9, .3, .3) } } else if (q.print === 2) { for (let y = y0, i = 0; y < y1; y += 7 * k, i++) for (let x = x0; x < x1; x += 9 * k) { b.mark([x, y, x + 3 * k, y + 2.6 * k, x + 6 * k, y - .6 * k, x + 9 * k, y], 1.6 * k, i % 2 ? q.b : q.d, .85, .1, .1); b.oval(x + 4.4 * k, y + 4 * k, .8, .8, q.c) } } else { flowers(b, [x0, y0, x1, y1], q.b, q.d, tone(q.c, .1), 15 * k, 2.3 * k); for (let i = 0; i < 60; i++) b.oval(b.r.range(x0, x1), b.r.range(y0, y1), .5, .5, pale, .7) } }
      paintTop(b, A, cl, { under: () => pr(-58, 84, 58, 154, 1), over: () => { b.box(-58, 127, 58, 130.6, q.c, .95); b.seam([-58, 127, 58, 127], q.b, .6, .9); b.seam([-58, 130.6, 58, 130.6], q.b, .6, .9); for (let x = -56; x < 58; x += 3.4) b.fold([x, 126, x + .4, 119], .9, .6); buttons(b, A, 134, 146, 2, q.b) } }); paintArm(b, A, cl, { hem: 117, skin: q.skin, strong: .3, under: () => pr(-17, 112, 17, 148, .8), over: () => b.box(-17, 117, 17, 119.8, q.c, .95) })
      const h = q.print % 2 ? 34 : 46; paintSkirt(b, A, cl, { hem: h + 1, under: () => { pr(-58, h - 2, 58, 100, 1.15); b.box(-58, h, 58, h + 11, q.c); for (let x = -56; x < 58; x += 8) { b.poly([x, h + 2, x + 4, h + 9, x + 8, h + 2], q.b, .9); b.oval(x + 4, h + 4, 1, 1, q.d) } b.box(-58, h + 11, 58, h + 12.2, q.b) } }); paintCalves(b, q.skin, h + 4)
    } else if (W === 'blus') {
      paintTop(b, A, cl, { under: () => { if (q.print === 0) flowers(b, [-58, 78, 58, 154], q.b, q.d, tone(A, -.5), 10, 1.5); if (q.print === 1) for (let x = -58; x < 58; x += 5) b.box(x, 78, x + 1.6, 154, q.b, .85); if (q.print === 2) for (let y = 80, i = 0; y < 154; y += 6, i++) for (let x = -58 + (i % 2) * 4; x < 58; x += 8) b.oval(x, y, 1.5, 1.5, q.b, .95) }, over: () => { buttons(b, A, 90, 142, 6, q.d); b.box(-58, 80, 58, 83, tone(A, -.2), .8); if (q.print === 1) { b.box(-58, 100, 58, 104, q.d); b.box(-3, 99.4, 3, 104.6, '#c9a24e') } } })
      paintArm(b, A, cl, { hem: 99, skin: q.skin, strong: .3, under: () => q.print === 1 && [-15, -10, -5, 0, 5, 10, 15].forEach(x => b.box(x, 95, x + 1.6, 148, q.b, .85)), over: () => b.box(-17, 99, 17, 102, tone(A, -.25), .8) }); if (q.print % 2) paintCollar(b, A)
      paintTrousers(b, q.c, cl, { wear: .3, over: () => { paintShin(b, q.skin, 17, t => tone(q.skin, t)); b.box(-27, 17, 27, 19, tone(q.c, -.3), .7) } }); paintSeat(b, q.c, cl, {}, SEAT)
    } else if (W === 'rok') {
      const two = q.print === 1; paintTop(b, A, cl, { under: () => { if (q.print === 0 || q.print === 3) [92, 101, 110, 119, 128, 137, 146].forEach(y => b.box(-58, y, 58, y + 4.4, q.b, .92)); if (two) b.poly([-58, 154, -58, 122, 58, 122, 58, 154], q.b) }, over: () => { if (q.print === 2) { b.oval(0, 119, 9.6, 8.6, q.d); b.text('SABAR', 0, 121, 5.4, q.c); b.text('LAGI MASAK', 0, 116.6, 2.9, q.c) } if (two) { b.text('ARISAN', 0, 130, 7, ink(q.b)); backText(b, 'BELUM PERNAH', 133, 6.4, ink(q.b)); backText(b, 'DAPAT', 126, 6.4, ink(q.b)) } b.soft(0, 146, 10, 6, tone(A, -.5), .3) } })
      paintArm(b, A, cl, { hem: 114, skin: q.skin, strong: .3, under: () => { if (two) b.box(-17, 112, 17, 148, q.b); if (q.print === 0 || q.print === 3) [119, 128, 137].forEach(y => b.box(-17, y, 17, y + 4.4, q.b, .92)) } })
      const h = q.print === 2 ? 40 : 24; paintSkirt(b, q.c, cl, { hem: h + 1, under: () => { if (q.print === 2) checks(b, [-58, h, 58, 100], tone(q.c, .3), q.d, 14, .5); if (q.print === 3) flowers(b, [-58, h, 58, 100], q.d, pale, tone(q.c, -.4), 15, 2.2) }, over: () => { if (q.print < 2) { b.seam([-6, h + 2, -5, 97], tone(q.c, -.6), .7, .8); for (let i = 0; i < 6; i++) b.oval(-3.4, h + 10 + i * 9, 1, 1, q.d) } b.box(-58, 95.4, 58, 100, tone(q.c, -.25), .7) } }); paintCalves(b, q.skin, h + 4)
    } else {
      // Sunday morning on the square: the loudspeaker shouts, everybody goes the other way
      paintTop(b, A, cl, { under: () => { for (const s of [1, -1]) b.poly([s * 41, 154, s * 41, 78, s * 24, 78, s * 27, 154], q.b, .95) }, over: () => { b.text('SENAM', 0, 108, 8, I); b.text(q.print === 3 ? 'MINGGU CERIA' : 'POCO-POCO', 0, 101, 4, q.d === A ? I : q.d); for (const s of [1, -1]) b.seam([s * 24, 78, s * 27, 152], q.d, 1, .9) } }); paintArm(b, A, cl, { cuff: tone(q.b, .1), cuffAt: 90, under: () => { b.box(-3.4, 84, 3.4, 148, q.b); b.box(-5, 84, -3.8, 148, q.d); b.box(3.8, 84, 5, 148, q.d) } })
      paintTrousers(b, q.c, cl, { wear: .2, stripe: q.d, over: () => b.box(-10.6, 0, -9.4, 94, q.d, .9) }); paintSeat(b, q.c, cl, {}, SEAT); paintNeckCloth(b, '#f4eee0', { bands: A })
    }
    if (W === 'senam') paintShoe(b, '#f0ece2', '#ffffff', { hs: 2.8, laces: q.a, band: q.a, toe: tone(q.d, -.05) }); else if (W === 'blus' && q.print % 2) paintShoe(b, q.shoe, tone(q.shoe, -.4), { hs: 1.6 }); else paintSandal(b, q.skin, q.shoe, W === 'blus' ? '#4a342a' : tone(q.shoe, .4), 2, { thong: W !== 'blus', dust: .12 })
    b.on(DOM, tone(q.d, -.08), () => { b.wash(5, 0, 0, 100, 18, [tone(q.d, .3), tone(q.d, -.3)], 14, .5); b.box(4, 13, 96, 13.8, '#d9b45a'); b.box(46, 11.4, 54, 15.2, '#e8cb7a'); b.fade(0, 0, 100, 5, tone(q.d, -.6), .5, 0); b.seam([5, 1.6, 95, 1.6], tone(q.d, .5), .4, .7, 1.4) })
    const what = isi(q); if (what === 'sayur' || what === 'kresek') b.on(tasF(q), what === 'kresek' ? '#f2efe6' : q.c, () => { if (what === 'kresek') { for (let x = 3; x < 60; x += 10) b.box(x, 0, x + 5, 18, '#5a8fc8', .75); for (let i = 0; i < 7; i++) b.haze([i * 9, 17, i * 9 + 3, 9, i * 9 + 1, 2], 1.4, i % 2 ? '#ffffff' : '#7a7a80', .5) } else for (let x = 0; x < 60; x += 6) for (let y = 0; y < 18; y += 3) if (((x / 6 + y / 3) | 0) % 2) b.box(x, y, x + 6, y + 3, i3(q), .9); b.fade(0, 0, 60, 6, '#1c1712', .4, 0) })
    const bandC = W === 'daster' ? q.c : W === 'rok' && q.print === 1 ? tone(q.b, -.15) : tone(A, -.2); smalls(b, { band: bandC, claw: q.d, tie: tone(q.d, -.05), strap: W === 'senam' ? '#2a2a30' : '#d9b45a' }, ['#e8c25a', '#fbe9a8', '#d9b45a', '#e58aa4', '#cfe0a8', '#5f9a48', '#b98a50', '#8a6a3a'])
  },
  hang(b, x, swing) { const n = x.length > 11 ? 12 : 0, y = x[n]; if (n) hangLong(b, x); if (y?.parent === b[J.Chest]) twoHands(b, y); else if (y?.parent === b[J.HaR]) upright(b, y, ARM_R, swing * .8) },
  air: {
    // purse against the belly, one hip out, the eyes already in the neighbour's yard
    base(q, t, k, h) {
      const s = Math.sin(t * 3.1), broom = h.L * h.R; q.hr *= 1.45; q.sr *= 1.25; q.np += 1; limb(q, 'L', [20, 1, 62, 98, 6, 58], Math.max(k * .6, h.L)); limb(q, 'R', [1, 13, 4, 9, 0, 74], h.R); limb(q, 'R', [-14, 47, 64, 92, -11, 52], k * (1 - h.R))
      // the yard was swept this morning, but the neighbours are only coming out now
      if (broom) { limb(q, 'R', [22 + s * 9, 14 - s * 8, 10, 32, 0, 76], broom); limb(q, 'L', [44 + s * 7, -2 - s * 4, 56, 82, 8, 76], broom); q.sp += 9 * broom; q.np += 6 * broom; q.cy += s * 9 * broom; q.hr *= 1 - .6 * broom }
    },
    walk(w, p, k, h) { const r = Math.sin(p * TAU), broom = h.L * h.R; limb(w, 'L', [20 + r * 2, 3, 58, 96, 6, 58], k * h.L); w.gR = lerp(w.gR, 76, k * h.R); if (broom) { limb(w, 'R', [8 + r * 2, 18, 20, 30, 0, 76], k * broom); limb(w, 'L', [40 + r * 2, 2, 62, 88, 8, 76], k * broom) } w.aR *= 1 - .45 * k * h.R; w.oR += 5 * k * h.R; w.oL += 6 * k * (1 - h.L); w.oR += 7 * k * (1 - h.R); w.eR += 12 * k * (1 - h.R); w.hr *= 1 + .2 * k; w.np -= 1 * k },
    run(w, p, k, h) { const r = Math.sin(p * TAU); limb(w, 'L', [28 + r * 4, 8, 52, 104, 8, 62], k * h.L); if (h.R) limb(w, 'R', [12 - r * 8, 26, 10, 46, 0, 78], k * h.R * .9); w.oR += 14 * k * (1 - h.R); w.eR += 14 * k * (1 - h.R); w.np += 3 * k; w.cy *= 1.2 },
    habits: [
      // hair behind the ear, and the news leans in with it
      { len: 3, play(q, t, e, h) { limb(q, 'R', [44, 9 + Math.sin(t * 3) * 1.5, 34, 136, -3, 30], e * (1 - h.R)); q.nr -= 9 * e; q.ny -= 8 * e; q.np += 4 * e } },
      // "Halah!": a slap in the air, laughing
      { len: 2.8, play(q, t, e, h) { const s = Math.sin(clamp((t - .7) / .5) * Math.PI); limb(q, 'R', [54 + s * 26, 26 - s * 8, 6, 96 - s * 60, -20 + s * 34, 8], e * (1 - h.R)); q.sp -= (4 + s * 3) * e; q.np -= 7 * e; q.nr += 6 * e; q.cp += Math.sin(t * 15) * 1.2 * e } },
      // hot: the hand becomes a fan
      { len: 3.6, play(q, t, e, h) { const s = Math.sin(t * 15); limb(q, 'R', [52, 18, 34, 122 + s * 4, s * 22, 6], e * (1 - h.R)); q.np -= 9 * e; q.nr += 5 * e; q.uL += .4 * e } },
      { len: 3.2, play(q, t, e) { q.ny += Math.sin(t * 1.7) * 46 * e; q.cy += Math.sin(t * 1.7) * 10 * e; q.np -= 4 * e; q.py += .01 * e } }], wait: [1.2, 3.8],
  },
  says: {
    hai: ['Arep nang endi, Le?', 'Wis mangan durung?', 'Lho, kok tambah kuru?', 'Iki lho, sing tak critakno wingi.', 'Mampir, Mas. Ada pisang goreng.', 'Ibumu sehat, Le?'],
    tabrak: ['Telurku, Mas! Telur!', 'Mlaku kok karo ngelamun.', 'Eh, eh! Belanjaanku!', 'Sepurane, sepurane. Lho, kok aku sing njaluk sepuro?'],
    blow: ['Heh! Wani karo ibu-ibu!', 'Tak laporno ibumu!', 'Aduh! Rek! Rek! Iki lho!'],
    todong: ['Dompete tok sing dowo, isine struk.', 'Ambil kartu arisannya aja, Mas.', 'Eling, Le. Eling.'],
    grateful: ['Suwun, Le. Ayo mangan sik.', 'Anake sopo kowe? Tak doakno lancar.', 'Suwun, ya. Nanti tak ceritakan ke satu gang.'],
  },
}
/** Second colour of the shopping bag. */
const i3 = (q: Paints) => (light(q.c) ? tone(q.c, -.5) : '#f4e6c0')
const DOM = new Frame(F.sq.r, 0, 100, 0, 18), tasF = (q: Paints) => new Frame(berok(q) ? AX.r : EXT.r, 0, 60, 0, 18)

/* ================================================================== *
 *  SATE: he came over from Madura with one recipe and a fan, and has  *
 *  been the best cook of the street ever since                        *
 * ================================================================== */
export const sate: Recipe = {
  label: 'Cak Sate Madura', note: 'Bumbunya dari ibunya. Antreannya dari seluruh kecamatan.', female: false, age: .55, height: [.92, 1], ax: .186, head: 'peci', outfit: 'jacket',
  group: 'Pasar dan toko', hours: [[15, 1]], places: ['pasar', 'alun-alun', 'jalan', 'kafe', 'wisata'], brave: .6, keeps: [], share: .02,
  mix: {
    women: .25, years: ['dewasa', 'tua', 'dewasa', 'muda', 'dewasa'], builds: ['sedang', 'tegap', 'gempal', 'kurus', 'sedang'], men: ['ikat', 'peci', 'ikat', 'peci', 'peci'], ladies: ['ikat', 'cepol', 'jedai'], tache: .7, prints: 3, cuts: 2,
    sets: [['#232127', '#c92f2b', '#1f1e23', '#8c2a2c', '#6a4630'], ['#1c2028', '#d13a2e', '#1b1d24', '#2c4f86', '#2f2c2c'], ['#2a2321', '#b52a2c', '#241f1e', '#3f6b46', '#7a5236'], ['#201f22', '#dc4433', '#25232a', '#c98a2e', '#3a5a74'], ['#262a2c', '#c42a35', '#1e2022', '#6a3a78', '#4a3226'], ['#1f1c20', '#cf3b30', '#211d20', '#a8402c', '#8a5a34']],
    first: { build: 'sedang', years: 'dewasa', face: 'persegi', mane: 'peci', skin: '#a86c45', hair: '#1f1713', tache: 'walrus', goatee: 0, female: false } },
  style: { stride: 1, arms: .95, sway: 1.15, stoop: 3, wide: .03, bounce: .9, toe: 13, crouch: .002 }, extra: q => { const g = grip(bodyOf(q), -1); return [[J.HaR, g.x, g.y, g.z]] }, gear: [{ name: 'kipas', bones: [0], hand: 'R' }], hang(b, x) { x[0].rotation.set(0, 0, 0) },
  shape(m, q) {
    const { B } = headOf(m, q); inner(m, B, .87, .006); neckBand(m, B, .01); shell(m, B, { hem: .79, ease: .044, flare: .024, open: [[.79, .15], [.95, .128], [1.1, .106], [1.3, .08], [1.46, .058]] })
    sleeves(m, B, { to: q.cut ? 1.07 : .985, ease: .042, end: q.cut ? 'roll' : 'open', ring: 8, watch: undefined }); belt(m, B, 10, { y: .965, h: .034, e: .014, k: 11 }); trouserSeat(m, B, 0, 0); legs(m, B, { to: .115, loose: .42 }); shoes(m, 'jepit', B); fan(m, B, 0, KIPAS); if (q.cut) neckCloth(m, B, { l: 1.2, r: 1.12, w: .042, out: .05 })
  },
  folds: (c, q) => foldAll(c, { w: 98, loose: 1.4, cuff: q.cut ? 106 : 97, pile: .5, knee: 1.1 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, T = (t: number) => tone(A, t), white = '#f3ecdc'; paintHeadOf(b, q, { hat: q.mane === 'peci' ? '#1c1b20' : q.d, hat2: q.mane === 'peci' ? '#34323a' : white, weave: q.mane === 'ikat' ? 'bunga' : 'polos' })
    paintTop(b, A, cl, { k: 1.25, light: .38, over: () => { for (const s of [1, -1]) { b.seam([s * 8, 80, s * 7, 112, s * 5, 150], T(.35), .7, .75); b.fade(s * 5, 80, s * 9, 150, T(-.6), .5, 0, true); pocket(b, A, s * 21, 100, 12, 13); for (let i = 0; i < 4; i++) b.oval(s * 7.4, 92 + i * 14, .8, .8, i % 2 ? '#c9a24e' : '#e0c47c') } const [t1, t2] = [['SATE', 'MADURA'], ['RESEP', 'IBU'], ['SATE', 'SEJAK SORE']][q.print]; backText(b, t1, 133, 13, '#f3ecdc', 40); backText(b, t2, 121, t2.length > 6 ? 6.4 : 9, tone(q.b, .1), 40); b.box(-58, 82.6, 58, 84.4, q.b, .85); b.box(-58, 79, 58, 81.4, T(.14), .8); for (let i = 0; i < 16; i++) b.oval(b.r.range(-34, 34), b.r.range(82, 124), .5, .4, '#8f8478', .5) } })
    paintArm(b, A, cl, { hem: q.cut ? 107 : 98.5, skin: q.skin, strong: 1, over: () => b.box(-17, q.cut ? 107 : 98.5, 17, q.cut ? 109 : 100.5, T(.18), .8) })
    // the shirt everybody knows from far away: red and white, as wide as he likes it
    const step = [8.4, 6, 11][q.print]; paintInner(b, white, cl, { skin: q.skin, over: () => { for (let y = 84; y < 152; y += step) { b.box(-22, y, 22, y + step * .52, q.b, .96); b.seam([-22, y, 22, y], tone(q.b, -.4), .3, .5) } b.soft(-2, 104, 8, 5, '#5a3a2a', .18) } })
    paintTrousers(b, q.c, cl, { wear: .25, over: () => { b.box(-27, 11, 27, 14, tone(q.c, .16), .8); for (let i = 0; i < 9; i++) b.soft(b.r.range(-20, 20), b.r.range(40, 86), 2, 1.4, '#9a8f84', .3) } }); paintSeat(b, q.c, cl, {}, SEAT); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2, { thong: true, dust: .3 })
    if (q.cut) paintNeckCloth(b, '#efe6d2', { bands: q.b }); weave(b, KIPAS, '#cfa35a', { x0: 0, x1: 18, step: 9, band: q.b, high: .8 }); smalls(b, { claw: '#a87a42', band: tone(q.b, -.1), tie: q.d }, ['#c9a24e', '#7fc0a8', '#5f3a24', '#d8b45c'])
  },
  air: {
    // the fan never stops; the other hand turns the skewers, all twenty at once
    base(q, t, k, h) { const s = Math.sin(t * 11), turn = Math.max(0, Math.sin(t * 1.15)) ** 3; q.sp += 6; q.np += 6; q.uR += .6; limb(q, 'R', [22, 11, 16, 74 + s * 7, s * 20, 62], k * h.R); limb(q, 'L', [40 + turn * 8, 4, 30, 58 - turn * 20, -8 + Math.sin(t * 7) * 16 * turn, 34 + turn * 30], k); q.cp += s * .7 * k },
    walk(w, p, k, h) { w.gR = lerp(w.gR, 66, k * h.R); for (const n of ['L', 'R']) { w['o' + n] += 6 * k; w['e' + n] += 8 * k } },
    run(w, p, k, h) { w.gR = lerp(w.gR, 72, k * h.R); w.oL += 12 * k; w.oR += 12 * k; w.sp += 3 * k; w.cr += Math.sin(p * TAU) * 3 * k },
    habits: [
      // smoke in the face: he has cried less at weddings
      { len: 3.4, play(q, t, e, h) { const s = Math.sin(t * 13); limb(q, 'R', [18, 16, 20, 76 + s * 9, s * 24, 62], e * h.R); limb(q, 'L', [62, 46, 0, 128, 0, 16], e); q.sp -= 11 * e; q.np -= 8 * e; q.ny += 24 * e; q.nr += 5 * e } },
      // calls over the whole square, the fan goes on
      { len: 3.6, play(q, t, e, h) { const s = Math.sin(t * 11); limb(q, 'R', [22, 11, 16, 74 + s * 7, s * 20, 62], e * h.R); limb(q, 'L', [58, 62, -25, 131, -14, 8], e); q.sp -= 8 * e; q.np -= 14 * e; q.ny += Math.sin(t * 1.5) * 34 * e } },
      // low over the coals: these need him now
      { len: 4.2, play(q, t, e, h) { const s = Math.sin(t * 17); q.sp += 9 * e; q.cp += 5 * e; q.np += 4 * e; limb(q, 'R', [30, 8, 14, 60 + s * 10, s * 26, 64], e * h.R) } },
      { len: 3.2, play(q, t, e) { limb(q, 'L', [52, 12, 28, 118, 6, 58], e); q.np += 2 * e; q.nr += 7 * e; q.sp -= 7 * e } }], wait: [2, 5],
  },
  says: {
    jual: ['Sate, sate! Baru matang!', 'Sate, Mas? Sepuluh apa dua puluh?', 'Lontongnya sekalian?', 'Yang empuk di sini, yang murah di mana-mana.', 'Bumbunya resep ibuku. Nggak dijual.', 'Sabar, bara nggak bisa diburu.'],
    hai: ['Monggo, Mas. Masih panas.', 'Mampir, Mas. Asapnya aja gratis.'],
    tabrak: ['Awas bara, Mas! Panas beneran.', 'Pelan, Mas. Bumbunya tumpah nanti.'],
    blow: ['Lho! Satenya jatuh lima tusuk!', 'Sabar, Mas. Semua kebagian.', 'Aduh! Aku ini lagi kerja, Mas!'],
    todong: ['Uangnya ambil. Satenya jangan, itu pesanan.', 'Kalau lapar bilang, Mas. Tak bungkuskan.'],
    grateful: ['Suwun, Mas. Besok mampir, lontongnya tak tambahi.', 'Suwun. Baranya masih nyala, kan?'],
  },
}
const KIPAS = new Frame(EXT.r, 0, 100, 0, 18)

/* ================================================================== *
 *  BOLA: everybody in this town plays football. Mostly sitting down.  *
 * ================================================================== */
/** Clubs of our own and what is left of their sponsors. */
const KLUB = [['APEL UTARA', 'TAHU PASAR'], ['PS KABUT', 'BENSIN ECERAN'], ['KOLAM FC', 'SPONSOR MUNDUR'], ['GANG TIGA', 'IURAN WARGA']] as const
/** Name and number on the back. The name is a promise. */
const PUNGGUNG: readonly (readonly [string, string])[] = [['KASBON', '10'], ['TELAT', '7'], ['CADANGAN', '99'], ['NGOPI DULU', '8'], ['PAK RT', '4'], ['OGAH LARI', '11'], ['BOLA SIAPA', '1'], ['BAYAR KAS', '5'], ['IZIN DULU', '9'], ['OFFSIDE', '2'], ['LUTUT LAMA', '33'], ['TETANGGA', '12']]
const jala = (q: Paints) => q.v % 5 === 0 || q.v === 7, kaos = (q: Paints) => q.v % 4 === 2
/** The ball of the whole street, in its net. */
function bolaKaki(m: Mould, B: Body, i: number, s: number, f: Frame, cord: number) {
  const g = grip(B, s), w = held(i), c = v3(g.x, g.y - .33, g.z); pot(m, w, c, [[-.108, .034], [-.082, .074], [-.036, .104], [.016, .109], [.066, .088], [.108, .03]], f, [0, 1], { n: 9, round: .95, crease: 80, lid: true, sq: .72 }); for (const d of [1, -1]) bar(m, w, c.clone().add(v3(0, .09, d * .056)), v3(g.x, g.y - .004, g.z + d * .006), .0055, swatch(cord)(), 3)
}
export const bola: Recipe = {
  label: 'Warga baju bola', note: 'Belum pernah main. Tapi tahu siapa yang salah.', female: false, age: .3, height: [.92, 1.02], ax: .184, head: 'short', outfit: 'tee',
  group: 'Warga', hours: [[15, 24], [6, 9]], places: ['alun-alun', 'kampung', 'taman', 'jalan', 'kafe', 'pasar'], brave: .6, keeps: ['pulsa', 'es'], share: .06,
  mix: {
    women: .34, years: ['muda', 'dewasa', 'muda', 'tua', 'dewasa', 'muda'], builds: ['sedang', 'gempal', 'kurus', 'tegap', 'sedang', 'ringkih'], men: ['jambul', 'topiBalik', 'cepak', 'acak', 'ikal', 'botak', 'belah', 'topi', 'klimis'], ladies: ['kuncir', 'poni', 'jedai', 'panjang', 'topi'], tache: .35, prints: 4, cuts: 3,
    sets: [['#c8332f', '#f4ead2', '#22242c', '#f0b83a', '#2d6a8a'], ['#1f7a5a', '#f0f0e4', '#f0f0e4', '#e8c23c', '#3a2c26'], ['#2c56a8', '#f2c53a', '#1f2f5c', '#f4f0e4', '#c8402f'], ['#f0b429', '#1f1f28', '#1f1f28', '#c8332f', '#e4ddcc'], ['#6b2f8a', '#f2ead8', '#2b2433', '#f08a3a', '#2a2a2e'], ['#f3efe4', '#c23a4a', '#8f2436', '#2b3f6b', '#7a4a30'], ['#e8702a', '#22252e', '#f0eadb', '#22252e', '#3f7a5a'], ['#58b4d8', '#f5f2e8', '#26385c', '#c8332f', '#8a3f2f'], ['#1f2128', '#d8b24a', '#1f2128', '#f0ead8', '#c03a30'], ['#8fbf3f', '#1f3f3a', '#1f3f3a', '#f4f0dc', '#e4e0d4'], ['#8a1f34', '#7fb2d8', '#f0ece0', '#7fb2d8', '#33302e'], ['#e86a92', '#2a2c3a', '#2a2c3a', '#f6e8c8', '#d8d2c4']],
    first: { build: 'sedang', years: 'muda', face: 'bulat', mane: 'jambul', skin: '#a26a45', hair: '#17110f', tache: '', goatee: 0, female: false } },
  style: { stride: 1.05, arms: 1.15, sway: 1.35, stoop: -1, wide: .018, bounce: 1.35, toe: 13, crouch: .002 },
  extra: q => (jala(q) ? [inHand(q, -1)] : []), gear: [{ name: 'bola', bones: [0], hand: 'R', if: jala }],
  shape(m, q) {
    const { B } = headOf(m, q), long = q.cut === 1; top(m, B, { hem: .825, ease: .026, flare: .014 }); if (q.print === 2) shirtCollar(m, B, .9); else neckBand(m, B, .011); sleeves(m, B, { to: 1.115, ease: .034, end: 'open', watch: q.v % 3 === 1 ? 9 : undefined })
    trouserSeat(m, B, 0, 0); legs(m, B, long ? { loose: .06, rib: true } : { to: .465, loose: .44 }); shoes(m, q.v % 6 === 3 ? 'sneaker' : kaos(q) ? 'sandal' : 'jepit', B); if (q.cut === 2) neckCloth(m, B, { l: 1.0, r: 1.06, w: .046, out: .03 }); if (jala(q)) bolaKaki(m, B, 0, -1, EXT, 8)
  },
  folds: (c, q) => foldAll(c, { w: 98, loose: 1.3, cuff: 112, leg: q.cut === 1 ? 'long' : 'short', pile: .8 }), drape: q => String(q.cut === 1),
  paint(b, q, cl) {
    const A = q.a, P = q.b, S = (t: number) => tone(q.skin, t), I = ink(A), [klub, sponsor] = KLUB[q.print], [nama, no] = PUNGGUNG[q.v % 12], long = q.cut === 1, sock = kaos(q) || q.v % 6 === 3
    paintHeadOf(b, q, { hat: q.d, hat2: A, weave: 'polos' })
    paintTop(b, A, cl, { k: 1.1, under: () => {
      if (q.print === 0) for (let x = -58; x < 58; x += 14.5) b.box(x, 78, x + 7.2, 154, P)
      if (q.print === 1) { b.poly([-31, 154, -14, 154, 31, 96, 31, 78], P); b.poly([-31, 154, 31, 78, 25, 78, -31, 146], q.d); for (const s of [1, -1]) b.box(s * 58, 78, s * 45, 154, P) }
      if (q.print === 2) for (let i = 0; i < 4; i++) for (const o of [0, 58, -58]) b.poly([o - 29, 128 - i * 14, o, 116 - i * 14, o + 29, 128 - i * 14, o + 29, 121 - i * 14, o, 109 - i * 14, o - 29, 121 - i * 14], i % 2 ? q.d : P)
      if (q.print === 3) { b.box(-58, 108, 58, 125, P); b.box(-58, 105.6, 58, 107, q.d); b.box(-58, 126, 58, 127.4, q.d) }
    }, over: () => {
      // a plate behind the letters, or nobody can read them on stripes
      const bg = q.print === 3 ? P : A, J = ink(bg); if (q.print !== 3) { b.box(-19, 110, 19, 121.6, bg, .96); for (const x of [-58, 58]) b.box(x - 17, 92, x + 17, 141, bg, .96) } else for (const x of [-58, 58]) b.box(x - 17, 92, x + 17, 141, A, .96)
      b.text(klub, 0, 117.6, 6, J); b.text(sponsor, 0, 112.4, 3.5, q.d === bg ? J : tone(q.d, light(bg) ? -.35 : .1)); b.text(no, 14, 134, 7.4, q.print === 3 ? I : ink(q.print === 0 ? P : A))
      const K = ink(A); backText(b, nama, 136, 6, K, 31); backText(b, no, 114, 32, K, 31)
      // our own badge: a hill with two apples
      b.poly([-20, 138.5, -10, 138.5, -10, 131, -15, 126.5, -20, 131], '#f4ecd6'); b.poly([-19, 131, -16.4, 135.6, -14.6, 133, -12.8, 135, -11, 131, -15, 127.6], '#3f7a52'); for (const x of [-16.6, -13.2]) b.oval(x, 131, 1.2, 1.1, '#c8332f')
      for (const s of [1, -1]) { b.box(s * 29.4, 80, s * 31.4, 136, q.d, .95); } b.box(-58, 82, 58, 84, q.d, .9)
    } })
    paintArm(b, A, cl, { hem: 111.5, skin: q.skin, strong: .8, under: () => { if (q.print === 0) b.box(-3.6, 108, 3.6, 148, P); if (q.print === 3) b.box(-17, 118, 17, 126, P); if (q.print === 2) b.box(-17, 128, 17, 148, P) }, over: () => { b.box(-17, 111.5, 17, 114.6, q.d); b.seam([-17, 114.8, 17, 114.8], tone(A, -.5), .4, .8) } }); if (q.print === 2) paintCollar(b, P)
    paintTrousers(b, q.c, cl, { wear: .2, over: () => { const w = q.d === q.c ? P : q.d; if (long) { for (const x of [-12.4, -9.4, -6.4]) b.box(x, 0, x + 1.5, 94, w, .95); b.box(-27, 0, 27, 6, tone(q.c, -.3), .7) } else { paintShin(b, q.skin, 46.5, S, { hair: q.female ? 0 : .8, sock: sock ? [q.v % 6 === 3 ? P : '#efeade', q.v % 6 === 3 ? 33 : 17] : undefined }); b.box(-27, 46.5, 27, 49, w, .95); b.poly([-27, 49, -16, 49, -8, 62, -8, 94, -13, 94, -13, 62], w, .95); b.poly([5, 53, 9, 58, 13, 53, 9, 63], light(q.c) ? tone(A, -.2) : '#f4eedc') /* both legs share this piece, one of them mirrored: no letters */ } } })
    paintSeat(b, q.c, cl, {}, SEAT); if (q.v % 6 === 3) paintShoe(b, '#2a2c34', '#efe9da', { hs: 2.8, laces: q.d, band: q.d, dust: .5 }); else paintSandal(b, sock ? '#efeade' : q.skin, q.shoe, tone(q.shoe, .4), 2, { thong: !kaos(q), dust: .3 })
    if (q.cut === 2) { paintNeckCloth(b, P, { knit: true, bands: q.d }); b.on(new Frame(F.x2.r, 0, 10, 0, 70), P, () => { for (let y = 0; y < 70; y += 14) b.box(0, y, 10, y + 7, A); b.box(0, 0, .8, 70, q.d); b.box(9.2, 0, 10, 70, q.d); for (let x = 0; x < 10; x += .9) b.seam([x, 0, x, 70], '#1c1712', .25, .3); for (const y of [0, 69]) for (let x = 0; x < 10; x += 1) b.box(x, y, x + .5, y + 1, '#f4ecd6') }) }
    if (jala(q)) b.on(EXT, '#f3efe2', () => { for (let i = 0; i < 5; i++) { b.oval(i * 20 + 8, 11.4, 4.6, 2.2, '#25262c'); b.oval(i * 20 + 18, 5.2, 4.4, 2, '#25262c'); b.seam([i * 20 + 8, 11.4, i * 20 + 18, 5.2, i * 20 + 28, 11.4], '#6a665c', .5, .8) } b.oval(50, 17.6, 60, 1.2, '#25262c'); for (let x = -20; x < 104; x += 7) { b.seam([x, 0, x + 18, 18], q.d, .5, .9); b.seam([x + 18, 0, x, 18], q.d, .5, .9) } b.fade(0, 0, 100, 5, '#1c1712', .4, 0) })
    smalls(b, { band: q.d, tie: '#8f979c' }, [q.d, '#25262c'])
  },
  hang(b, x, swing) { if (x[0]) upright(b, x[0], ARM_R, swing) },
  air: {
    // hands on the hips like a trainer who has already packed his bag
    base(q, t, k, h) { q.hr *= 1.4; q.sp -= 2; q.cp -= 1; limb(q, 'L', [-14, 47, 64, 92, -11, 52], k); limb(q, 'R', [-14, 47, 64, 92, -11, 52], k * (1 - h.R)); if (h.R) limb(q, 'R', [3, 17, 4, 11, 0, 76], h.R); q.ny += Math.sin(t * .8) * 16 * k },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); w.py += Math.abs(r) * .008 * k; w.oL += 7 * k; w.eL += 10 * k; w.cr += r * 2 * k; if (h.R) limb(w, 'R', [3 - r * 9, 18, 4, 12, 0, 76], k * h.R); else { w.oR += 7 * k; w.eR += 10 * k } },
    run(w, p, k, h) { w.sp += 5 * k; w.np -= 5 * k; w.eL += 14 * k; if (h.R) limb(w, 'R', [10 - Math.sin(p * TAU) * 12, 26, 12, 48, 0, 78], k * h.R); else w.eR += 14 * k },
    habits: [
      // so close. Both hands on the head, the whole body says: how?
      { len: 3.6, play(q, t, e, h) { limb(q, 'L', [137, -4, 27, 146, 45, 20], e); limb(q, 'R', [137, -4, 27, 146, 45, 20], e * (1 - h.R)); q.sp -= 8 * e; q.np -= 10 * e; q.ny += Math.sin(t * 2.6) * 14 * e } },
      // shows how wide the goal was
      { len: 4, play(q, t, e, h) { const s = Math.max(0, Math.sin(t * 2.6)); limb(q, 'L', [58, 20 + s * 52, -6, 28 - s * 14, 0, 8], e); limb(q, 'R', [58, 20 + s * 52, -6, 28 - s * 14, 0, 8], e * (1 - h.R)); q.np -= 5 * e; q.cp -= 4 * s * e } },
      // warms up. For ten minutes already.
      { len: 4.4, play(q, t, e, h) { const s = Math.sin(t * 4.4); limb(q, 'L', [70, 60, 0, 116, 0, 40], e); limb(q, 'R', [70, 60, 0, 116, 0, 40], e * (1 - h.R)); q.cy += s * 26 * e; q.sy = (q.sy ?? 0) + s * 9 * e; q.ny -= s * 14 * e } },
      // GOOOL, very quietly, on somebody else's phone
      { len: 2.8, play(q, t, e, h) { const s = Math.max(0, Math.sin(t * 9)); limb(q, 'L', [148 + s * 10, 22, 0, 26, 0, 76], e); if (!h.R) limb(q, 'R', [148 + s * 10, 22, 0, 26, 0, 76], e); q.py += s * .02 * e; q.np -= 12 * e; q.cp -= 6 * e } }], wait: [1.4, 4],
  },
  says: {
    hai: ['Semalam nonton, Mas?', 'Kurang satu orang, Mas. Main?', 'Mas, bisa jadi kiper?', 'Wasite ngantuk. Jelas itu.', 'Skor piro, Mas?'],
    tabrak: ['Pelanggaran!', 'Lho, kartu kuning itu.', 'Alon, Mas. Belum pemanasan.', 'Offside, Mas.'],
    blow: ['Wasit! Endi wasite?', 'Aduh, lututku! Yang lama!', 'Kartu merah itu, Mas!'],
    todong: ['Ambil bajunya, Mas. Iurannya juga sekalian.', 'Aku cuma cadangan, Mas!'],
    grateful: ['Suwun, Mas. Tak pasang jadi kapten.', 'Suwun. Bilang ke pelatih aku cedera, ya.'],
  },
}

/* ================================================================== *
 *  OKB: bought it yesterday, wears all of it today                    *
 * ================================================================== */
/** Shirt open over a T-shirt, shirt with a belt that wants to be seen, shiny tracksuit. */
const EMAS = 9
/** Chain as thick as the bill, with a coin on it. */
function rantai(m: Mould, B: Body, y: number, e: number, r: number, coin = .026) {
  for (const s of [1, -1]) { const P = [v3(s * .066, 1.46, .018), onFront(B, 1.395, s * .064, e), onFront(B, lerp(1.395, y, .55), s * .046, e), onFront(B, y, s * .006, e)]; for (let i = 0; i < 3; i++) bar(m, trunkAt, P[i], P[i + 1], r, swatch(EMAS)(), 3) }
  const c = onFront(B, y - coin, 0, e + .006); m.loft([-.006, .006].map(d => octo(6, 0, 0, 0, coin, coin, coin, .8).map(p => v3(c.x + p.x, c.y + p.z, c.z + d))), { uv: swatch(EMAS), w: trunkAt, a: swatch(EMAS)(), b: swatch(10)(), round: .3, crease: 40 })
}
const [ex0, ey0, ex1, ey1] = EXT.r, [sx0, sy0, sx1] = F.x2.r, TASD = new Frame([ex0, ey0, ex0 + 170, ey1], 0, 100, 0, 18), HP = new Frame([ex0 + 176, ey0, ex1, ey1], 0, 40, 0, 26), TALI = new Frame([sx0, sy0, sx1, sy0 + 150], 0, 10, 0, 70), LABEL = new Frame([sx0, sy0 + 156, sx1, sy0 + 200], 0, 30, 0, 40)
/** Telephone in the closed right hand, the camera looks away from its owner. */
function hape(m: Mould, B: Body, i: number, f: Frame) { brick(m, v3(-B.ax + .03, .775, .034), v3(.0055, .084, .041), held(i), { rot: new Euler(1.98, 1.09, .9), uv: (k, x, y) => f.at(k === 3 ? 1 + x * 18 : k === 2 ? 21 + x * 18 : 20, k === 2 || k === 3 ? 1 + y * 24 : 25) }) }
/** The shop's own label on a string, never cut off. */
function label(m: Mould, w: number[], a: V3, c: V3, turn: number) { bar(m, w, a, c.clone().add(v3(0, .036, 0)), .0032, swatch(12)(), 3); brick(m, c, v3(.029, .04, .0035), w, { taper: 0, uv: (k, x, y) => (k === 0 || k === 1 ? LABEL.at(x * 30, y * 40) : swatch(12)()), rot: new Euler(.1, turn, -.12) }) }
const paintHape = (b: Brush, f: Frame, c: string) => b.on(f, c, () => { b.box(1.4, 1.4, 18.6, 24.6, '#1a1c22'); b.box(2, 2, 18, 24, '#dfe9ee'); b.oval(10, 11, 5, 4.4, '#d49a6c'); b.box(4.4, 2, 15.6, 7.4, '#c23a4a'); b.box(4.4, 13, 15.6, 15, '#1a1c22'); b.box(20, 0, 40, 26, c); b.box(22, 14, 30, 24, tone(c, -.35)); for (const [x, y] of [[24, 21.6], [28, 21.6], [24, 16.6]]) { b.oval(x, y, 1.7, 1.6, '#0c0d11'); b.oval(x - .4, y + .4, .5, .5, '#7fa0c8') } b.text('MAHAL', 30, 7, 4, tone(c, -.6)) })
export const okb: Recipe = {
  label: 'OKB', note: 'Label harganya sengaja tidak dilepas. Itu bagian terbaiknya.', female: false, age: .5, height: [.93, 1.01], ax: .184, head: 'short', outfit: 'shirt',
  group: 'Pendatang', hours: [[9, 23]], places: ['wisata', 'kafe', 'alun-alun', 'toko'], brave: .35, keeps: [], share: .008,
  mix: {
    women: .42, years: ['dewasa', 'dewasa', 'muda', 'dewasa', 'tua'], builds: ['gempal', 'sedang', 'tegap', 'gempal', 'kurus'], men: ['klimis', 'jambul', 'topi', 'botak', 'cepak', 'sisir'], ladies: ['ikal', 'bob', 'panjang', 'jambul', 'topi'], tache: .45, prints: 4, cuts: 3,
    sets: [['#1d1a24', '#f4eedd', '#f2ecdd', '#e8b93a', '#f6f3ea'], ['#c8262e', '#1b1a20', '#1b1a20', '#f2c443', '#f2c443'], ['#0f7f7a', '#f6efda', '#f0e4c4', '#f26b8a', '#e9e4d8'], ['#6b2a8f', '#f3e8f0', '#e8e4ee', '#f0c23c', '#d8b04a'], ['#f2ede0', '#c9962c', '#8a1f34', '#1f2430', '#c8262e'], ['#e85c2a', '#f7efda', '#23304a', '#2fb0a8', '#f4f0e6'], ['#1f4fa8', '#f5f0e0', '#f2ede0', '#f2b632', '#1f4fa8'], ['#e84a8a', '#fbeef2', '#2a2430', '#f4d060', '#f6d8e2'], ['#2a5c3a', '#f2e8cc', '#c8a45c', '#e8b93a', '#1c1a18']],
    first: { build: 'gempal', years: 'dewasa', face: 'bulat', mane: 'klimis', skin: '#b67b52', hair: '#17110f', tache: 'thin', goatee: 0, female: false } },
  style: { stride: .95, arms: 1.2, sway: 1.5, stoop: -4, wide: .03, bounce: .9, toe: 17, crouch: 0 },
  extra: q => [inHand(q, -1), ...(q.female ? [inHand(q, 1)] : [])], gear: [{ name: 'hape', bones: [0], hand: 'R' }, { name: 'tas', bones: [1], hand: 'L', if: q => q.female }],
  shape(m, q) {
    const { B } = headOf(m, q, { shades: true }), bling = { watch: EMAS, ring: EMAS }
    if (q.cut === 0) { inner(m, B, .9, .004); shell(m, B, { hem: .83, ease: .034, flare: .016, open: [[.83, .1], [1.05, .075], [1.25, .06], [1.46, .055]] }); shirtCollar(m, B, 1.4); sleeves(m, B, { to: 1.1, ease: .032, end: 'open', ...bling }); rantai(m, B, 1.235, .012, .0085) }
    else if (q.cut === 1) { top(m, B, { hem: .92, ease: .02 }); shirtCollar(m, B, 1.3); sleeves(m, B, { to: 1.02, ease: .024, end: 'roll', ...bling }); belt(m, B, 11, { y: .985, h: .023, e: .024, k: EMAS }); rantai(m, B, 1.29, .03, .0075, .02) }
    else { inner(m, B, .9, .004); shell(m, B, { hem: .86, ease: .036, flare: -.002, open: [[.86, .006], [1.12, .012], [1.26, .045], [1.46, .058]] }); standCollar(m, B, .034); sleeves(m, B, { to: .9, ease: .03, end: 'rib', ...bling }); rantai(m, B, 1.275, .016, .008, .022) }
    trouserSeat(m, B, 0, q.cut === 1 ? .972 : 0); legs(m, B, q.cut === 2 ? { loose: .12, rib: true } : { loose: q.female ? -.06 : .02 }); shoes(m, 'sneaker', B, 1.06)
    // the shop's own label still hangs on the shoe, and on the bag
    const ank = [J.AnR, 1]; label(m, ank, v3(-.13, .115, .03), v3(-.166, .052, .055), .3); const X = girth(B, .9)[0] + (q.cut === 1 ? .004 : .03); label(m, [J.Hips, 1], v3(-X, q.cut === 1 ? .95 : .87, .02), v3(-X - .016, .8, .025), -1.2)
    hape(m, B, 0, HP); if (q.female) handbag(m, B, 1, 1, TASD, EMAS)
    else { sling(m, B, 1, TALI, trunkAt, .012, q.cut === 1 ? -.008 : .006); const p = onFront(B, 1.12, B.ax * .42, q.cut === 1 ? .06 : .082); brick(m, p, v3(.07, .052, .026), trunkAt(p), { taper: .04, rot: new Euler(-.05, .32, .12), uv: (k, x, y) => TASD.at(k === 0 ? x * 100 : 2, k === 0 ? y * 18 : 2 + y * 10) }) }
  },
  folds: (c, q) => foldAll(c, { w: q.cut === 1 ? 104 : 99, loose: q.cut === 2 ? 1.2 : .9, cuff: q.cut === 1 ? 102 : q.cut ? 91 : 110, pile: .7 }), drape: q => String(q.cut),
  paint(b, q, cl) {
    const A = q.a, G = '#e9b93c', T = (t: number) => tone(A, t); paintHeadOf(b, q, { hat: q.d, hat2: A, weave: 'polos', nail: q.female ? '#c8262e' : undefined, mark: (c, x, y) => { c.oval(x + .3, y - 1.6, .5, .5, '#f4ecc8'); c.oval(x + .3, y - 1.6, .34, .34, G) } })
    // every square centimetre has been paid for
    const pr = (x0: number, y0: number, x1: number, y1: number, k = 1, word = 'MHL') => {
      if (q.print === 0) for (let y = y0, i = 0; y < y1 + 8; y += 13 * k, i++) for (let x = x0 + (i % 2) * 8 * k; x < x1 + 8; x += 16 * k) { for (const s of [1, -1]) { b.mark([x, y - 6 * k, x + s * 5 * k, y - 3 * k, x + s * 5.4 * k, y + 2 * k, x + s * 2 * k, y + 3 * k, x + s * 1.6 * k, y], 1.7 * k, G, 1, .3, .2); b.mark([x, y + 3 * k, x + s * 3 * k, y + 6 * k, x + s * 6.6 * k, y + 5 * k], 1.2 * k, tone(G, .35), .95, .2, .1) } b.oval(x, y - 2 * k, 1.4 * k, 1.9 * k, q.d === G ? '#c8262e' : q.d) }
      if (q.print === 1) for (let y = y0 + 3, i = 0; y < y1; y += 8 * k, i++) for (let x = x0 + 4 + (i % 2) * 8 * k; x < x1; x += 16 * k) { b.text(word, x, y, 4.6 * k, G); b.poly([x + 8 * k - 2, y, x + 8 * k, y + 2.4, x + 8 * k + 2, y, x + 8 * k, y - 2.4], q.d === G ? tone(G, .4) : q.d) }
      if (q.print === 2) { flowers(b, [x0, y0, x1, y1], q.d, G, tone(A, -.55), 17 * k, 2.8 * k); for (let y = y0, i = 0; y < y1; y += 15 * k, i++) for (let x = x0 + (i % 2) * 10; x < x1; x += 20 * k) b.mark([x, y, x + 5 * k, y + 5 * k, x + 6 * k, y + 11 * k], 3 * k, tone('#2f8a4a', i % 2 ? .1 : -.15), .9, .1, .5) }
      if (q.print === 3) for (let y = y0, i = 0; y < y1 + 5; y += 6.4 * k, i++) for (let x = x0 + (i % 2) * 4.4 * k; x < x1 + 5; x += 8.8 * k) { const u = x + b.r.range(-1.2, 1.2), v = y + b.r.range(-1, 1); b.oval(u, v, 2.7 * k, 2.1 * k, '#1c1511', .95, b.r.range(-.6, .6)); b.oval(u + .4, v + .2, 1.5 * k, 1.1 * k, '#c98a35') }
    }
    const base = q.print === 3 ? '#e3ad55' : A, shiny = () => { for (const s of [1, -1]) { b.haze([s * 13, 148, s * 17, 124, s * 13, 100], 3.4, '#fffaf0', .42); b.haze([s * 40, 146, s * 44, 118, s * 41, 92], 3, '#fffaf0', .3) } }
    if (q.cut === 2) {
      // tracksuit that has never seen a track
      paintTop(b, A, cl, { k: 1.2, light: .5, under: () => { b.box(-58, 124, 58, 154, q.d); for (let y = 126, i = 0; y < 152; y += 7, i++) for (let x = -54 + (i % 2) * 7; x < 58; x += 14) b.text('MHL', x, y, 4, tone(q.d, light(q.d) ? -.5 : .5)); b.box(-58, 121.6, 58, 124, G) }, over: () => { shiny(); b.seam([0, 84, 0, 150], G, 1.3, 1); backText(b, 'MAHAL', 108, 12, G); b.box(-58, 85, 58, 89, G, .9) } }); paintArm(b, A, cl, { cuff: G, cuffAt: 92, under: () => { b.box(-17, 128, 17, 148, q.d); b.box(-4, 86, 4, 128, G); b.box(-2, 86, 2, 128, A) } }); paintCollar(b, q.d, { edge: G })
    } else {
      paintTop(b, base, cl, { k: 1.1, light: .46, under: () => pr(-58, 78, 58, 154), over: () => { shiny(); if (q.cut) buttons(b, base, 100, 130, 4, G); else b.box(-58, 83, 58, 85.4, G) } }); paintArm(b, base, cl, { hem: q.cut ? 102 : 109.6, skin: q.skin, strong: .5, under: () => pr(-17, 98, 17, 148, .9, 'M'), over: () => b.box(-17, q.cut ? 102 : 109.6, 17, q.cut ? 105 : 112, G) }); paintCollar(b, base, { edge: G })
    }
    if (q.cut !== 1) paintInner(b, q.b, cl, { skin: q.skin, over: () => { b.text('BARU', 0, 112, 9, light(q.b) ? '#1b1a20' : G); b.text('KEMARIN', 0, 104, 5.4, light(q.b) ? '#1b1a20' : G) } })
    paintTrousers(b, q.cut === 2 ? A : q.c, cl, { crease: q.cut !== 2, wear: 0, over: () => { if (q.cut === 2) { b.box(-13, 0, -5, 94, G); b.box(-11, 0, -7, 94, q.d); b.poly([10, 74, 13, 78, 10, 82, 7, 78], G) } b.haze([3, 90, 5, 50, 3, 12], 4, '#fffaf0', .3) } }); paintSeat(b, q.cut === 2 ? A : q.c, cl, {}, SEAT)
    paintShoe(b, q.shoe, '#ffffff', { hs: 3.2, laces: G, band: q.shoe === G ? '#1b1a20' : G, toe: tone(q.shoe, .12) })
    paintHape(b, HP, '#e6d3a0'); b.on(LABEL, '#fbf8ee', () => { b.box(0, 0, 30, 40, '#fbf8ee'); b.oval(15, 36, 2.4, 2, '#8a8478'); b.text('BARU', 15, 27, 9, '#c8262e'); b.box(4, 19, 26, 20.6, '#1b1a20'); b.text('9 JT', 15, 11, 11, '#1b1a20') })
    const bag = q.female ? '#f0dfc0' : '#1b1a20'; b.on(TASD, bag, () => { b.wash(5, 0, 0, 100, 18, [tone(bag, .2), tone(bag, -.2)], 14, .4); for (let y = 3, i = 0; y < 18; y += 4.6, i++) for (let x = 4 + (i % 2) * 8; x < 100; x += 16) b.text('MHL', x, y, 3.2, tone(G, -.1)); b.box(0, 14.4, 100, 15.4, G); b.box(44, 11.6, 56, 16.6, G); b.box(46.4, 12.6, 53.6, 15.6, tone(G, -.4)); b.fade(0, 0, 100, 4, '#1c1712', .4, 0) }); b.on(TALI, G, () => { for (let y = 0; y < 70; y += 2.4) b.box(0, y, 10, y + 1, tone(G, -.45)) })
    smalls(b, { band: G, claw: '#c8262e', strap: '#1b1a20' }, [G, G, tone(G, .5), '#1b1a20', '#f4f0e4'])
  },
  hang(b, x, swing) { if (x[1]) upright(b, x[1], ARM_L, swing * .5) },
  air: {
    // belly first, watch outside, the phone on loudspeaker so that everybody can share the good news
    base(q, t, k, h) { q.sp -= 4; q.cp -= 4; q.np -= 3; q.hr *= 1.4; limb(q, 'R', [30 + Math.sin(t * 1.7) * 2, 17, 34, 122, 4, 40], h.R); if (h.L) limb(q, 'L', [22, 14, 40, 88, 0, 72], h.L); else limb(q, 'L', [-14, 47, 64, 92, -11, 52], k); q.ny += Math.sin(t * .7) * 15 * k; q.nr += 4 * k },
    walk(w, p, k, h) { const r = Math.sin(p * TAU); w.sp -= 4 * k; w.cp -= 3 * k; w.np -= 3 * k; w.cr += r * 3.4 * k; if (h.R) limb(w, 'R', [30 - r * 3, 18, 34, 116, 4, 40], k * h.R); if (h.L) limb(w, 'L', [20 + r * 4, 15, 40, 86, 0, 72], k * h.L); else { w.oL += 14 * k; w.eL += 10 * k; w.aL *= 1 + .2 * k } },
    // runs so that nothing falls off
    run(w, p, k, h) { const r = Math.sin(p * TAU); w.sp -= 5 * k; w.np -= 6 * k; if (h.R) limb(w, 'R', [40 - r * 8, 30, 20, 96, 0, 44], k * h.R); limb(w, 'L', h.L ? [34 + r * 6, 6, 50, 104, 0, 74] : [18, 12, 57, 92, 6, 40], k) },
    habits: [
      // selfie: chin down, bag up
      { len: 5, play(q, t, e, h) { limb(q, 'R', [63, 87, -62, 59, 33, 40], e * h.R); q.np -= 14 * e; q.nr += Math.sin(t * 1.4) * 8 * e + 7 * e; q.ny -= (20 + Math.sin(t * 1.1) * 10) * e; q.hr += 3 * e; q.cy -= 6 * e } },
      // what time is it? Nobody asked, that is why he shows it
      { len: 4, play(q, t, e, h) { limb(q, 'L', [62, 34, 56, 78 + Math.sin(t * 5) * 6, Math.sin(t * 5) * 14, 60], e * (1 - h.L)); q.np += 9 * e; q.ny += 18 * e } },
      // takes a picture of what he is about to pay too much for
      { len: 4.4, play(q, t, e, h) { limb(q, 'R', [62, 12, 14, 62, 0, 40], e * h.R); q.np += 6 * e; q.sp += 5 * e; q.cy += Math.sin(t * 1.3) * 7 * e } },
      { len: 3.4, play(q, t, e) { q.cp -= 6 * e; q.np -= 9 * e; q.ny += Math.sin(t * 1.6) * 30 * e } }], wait: [1.2, 3.4],
  },
  says: {
    hai: ['Ini? Baru. Kemarin.', 'Tebak harganya, Mas. Salah, lebih mahal.', 'Halo? Iya, beli dua aja, biar nggak bingung!', 'Di sini parkirnya aman nggak? Ini mahal, lho.', 'Vilaku yang atas itu. Yang atasnya lagi juga.', 'Kembaliannya ambil. Eh, berapa? Oh, sini.'],
    tabrak: ['Awas! Sepatunya belum lunas!', 'Hei, ini sutra! Kata yang jual.', 'Mas, tahu nggak ini harganya berapa?'],
    blow: ['Jangan di muka! Baru perawatan!', 'Aduh! Kacamataku asli!', 'Tak bayar, Mas! Berapa? Nyicil bisa?'],
    todong: ['Ambil jamnya! Yang ini palsu kok... eh.', 'Kartunya sudah kosong, sumpah! Tapi cicilannya banyak!', 'Jangan kalungnya! Itu masih sewa!'],
    grateful: ['Suwun, Mas! Nanti tak traktir. Yang murah aja, ya.', 'Suwun. Fotoku tadi bagus nggak?'],
  },
}

/* ================================================================== *
 *  KOPDES: the village cooperative has rice, soap and one pen         *
 * ================================================================== */
const TUGAS: Record<number, 'karung' | 'papan' | undefined> = { 0: 'papan', 1: 'karung', 3: 'papan', 4: 'karung', 6: 'papan', 8: 'karung', 10: 'papan', 11: 'karung' }, tugas = (q: Paints) => (TUGAS[q.v] === 'karung' && q.build === 'ringkih' ? undefined : TUGAS[q.v])
/** Ten kilos of rice on the shoulder. */
function karung(m: Mould, B: Body, i: number, f: Frame) {
  const w = held(i), c = v3(-B.ax * .98, 1.555, -.03), R = [[-.3, .05, .02], [-.27, .1, .062], [-.14, .128, .086], [.02, .13, .092], [.17, .124, .082], [.27, .096, .058], [.3, .048, .02]]
  m.loft(R.map(([z, r, h]) => octo(8, 0, 0, 0, r, h, h * .82, .84).map(p => v3(c.x + p.x, c.y + p.z - Math.abs(z) * .16, c.z + z))), { uv: (e, j) => f.at(lerp(f.x0, f.x1, j / 8), lerp(f.y0, f.y1, e / 6)), w: () => w, a: f.at(1, f.y0), b: f.at(1, f.y1), round: .8, crease: 56 })
}
export const kopdes: Recipe = {
  label: 'Pegawai Kopdes', note: 'Pulpennya satu. Yang antre tanda tangan delapan belas.', female: false, age: .36, height: [.93, 1.01], ax: .183, head: 'short', outfit: 'shirt',
  group: 'Petugas', hours: [[7, 17]], places: ['kantor', 'kampung', 'toko', 'pasar'], brave: .5, keeps: [], share: .009,
  mix: {
    women: .42, years: ['dewasa', 'muda', 'dewasa', 'muda', 'tua'], builds: ['sedang', 'kurus', 'tegap', 'gempal', 'sedang'], men: ['sisir', 'cepak', 'topi', 'belah', 'peci', 'klimis', 'acak'], ladies: ['hijab', 'kuncir', 'bergo', 'cepol', 'bob', 'hijab'], tache: .3, glasses: .3, prints: 3, cuts: 2,
    sets: [['#f4f1e8', '#c8302c', '#2f3a4c', '#c8302c', '#2a2422'], ['#f6f3ec', '#c12c2e', '#6a5a46', '#8f2230', '#3a2c26'], ['#efece2', '#cf3a30', '#3c3f44', '#f2ead6', '#e8e4da'], ['#f4f0e6', '#b92a30', '#4c5a48', '#c8302c', '#2f2a28'], ['#f7f4ee', '#c8302c', '#7a6a55', '#2f3a4c', '#5a3a2a'], ['#f1eee4', '#d0402f', '#25304a', '#d8a83a', '#efeae0']],
    first: { build: 'sedang', years: 'dewasa', face: 'lonjong', mane: 'sisir', skin: '#b67b52', hair: '#1f1713', tache: '', goatee: 0, glasses: true, female: false } },
  style: { stride: 1, arms: 1, sway: 1.1, stoop: 1, wide: .008, bounce: 1.05, toe: 9, crouch: 0 },
  extra: q => (tugas(q) === 'karung' ? [[J.Chest, -bodyOf(q).ax * .98, 1.5, -.03]] : tugas(q) ? [inHand(q, 1)] : []), gear: [{ name: 'karung', bones: [0], hand: 'R', if: q => tugas(q) === 'karung' }, { name: 'papan', bones: [0], hand: 'L', if: q => tugas(q) === 'papan' }],
  shape(m, q) {
    const { B, L } = headOf(m, q, { over: .02 }), veil = /hijab|bergo/.test(q.mane), T = tugas(q); top(m, B, { hem: .85, ease: .019, flare: .008 }); if (!veil) shirtCollar(m, B, 1.05); sleeves(m, B, veil ? { to: .872, ease: .02, end: 'rib', watch: 10 } : { to: 1.12, ease: .026, end: 'open', watch: q.print === 1 ? 10 : undefined })
    trouserSeat(m, B, 0, 0); legs(m, B, { loose: q.female ? .12 : .04 }); shoes(m, q.female ? 'flat' : q.print === 2 ? 'sneaker' : 'boot', B); lanyard(m, B, 8, KARTU, 1.15, .026, 1.15)
    // the pen. Whoever borrows it is written down, with that pen
    if (!veil) { const x = L.t2[0] + 1; bar(m, HEADW, hp3([x - .2, 13, 4.6]), hp3([x + .5, 11.4, -4.6]), .0058, swatch(9)(), 5); bar(m, HEADW, hp3([x - .2, 13, 4.6]), hp3([x - .35, 13.3, 6.2]), .005, swatch(1)(), 4, .002) }
    if (T === 'karung') karung(m, B, 0, KRG); if (T === 'papan') { const g = grip(B, 1); brick(m, v3(g.x + .006, g.y + .02, g.z + .06), v3(.006, .15, .11), held(0), { taper: 0, uv: (k, x, y) => (k === 2 || k === 3 ? KRG.at((k === 2 ? 0 : 50) + x * 50, y * 36) : swatch(11)()) }); bar(m, held(0), v3(g.x - .004, g.y + .165, g.z + .03), v3(g.x - .004, g.y + .165, g.z + .09), .012, swatch(12)(), 4) }
  },
  folds: (c, q) => foldAll(c, { w: 101, loose: .95, cuff: q.cut ? 90 : 110, pile: .8 }), drape: q => (/hijab|bergo/.test(q.mane) ? 'panjang' : 'pendek'),
  paint(b, q, cl) {
    const A = q.a, R = q.b, veil = /hijab|bergo/.test(q.mane), T = (t: number) => tone(A, t); paintHeadOf(b, q, { hat: q.mane === 'peci' ? '#22222a' : R, hat2: q.mane === 'peci' ? '#3b3b46' : A, mark: q.mane === 'topi' ? (c, x, y) => c.text('KOPDES', x, y, .9, '#f7f3e8') : undefined })
    paintTop(b, A, cl, { k: 1.1, light: .25, under: () => { b.box(-58, 118, 58, 126, R); b.box(-58, 115.4, 58, 116.8, R); if (q.print === 1) b.box(-58, 146, 58, 154, R) }, over: () => {
      buttons(b, A, 128, 143, 3, R); b.text('KOPDES', -15.5, 131, 4.8, R); b.box(-24, 127.4, -7, 128.2, R); for (const x of [-58, 58]) b.box(x - 24, 113, x + 24, 142, A); backText(b, 'KOPDES', 131, 13.4, R, 45); backText(b, 'ADA BERAS, ADA CERITA', 119, 5, tone(R, -.3), 43)
      b.box(-58, 86, 58, 88.4, R, .95); pocket(b, A, 17, 113, 12, 12) } })
    paintArm(b, A, cl, { ...(veil ? { cuff: R, cuffAt: 90 } : { hem: 111.6, skin: q.skin, strong: q.female ? .3 : .7 }), under: () => { if (q.print === 1) b.box(-17, 134, 17, 148, R) }, over: () => { if (!veil) { b.box(-17, 111.6, 17, 115, R); b.box(-17, 116.2, 17, 117.2, R) } } }); if (!veil) paintCollar(b, q.print === 2 ? R : A, { edge: q.print === 2 ? A : R })
    paintTrousers(b, q.c, cl, { crease: true, wear: .25 }); paintSeat(b, q.c, cl, {}, SEAT); paintShoe(b, q.shoe, light(q.shoe) ? '#ffffff' : '#1a1614', { hs: q.female ? 1.6 : 2.6, boot: !q.female && q.print !== 2, laces: q.print === 2 ? R : undefined, dust: .25 })
    b.on(KARTU, '#fbf8ee', () => { b.box(0, 9, 10, 11, R); b.box(.8, 3.4, 4.4, 8.2, '#cfe0e6'); b.oval(2.6, 6.2, 1, 1.2, q.skin); b.box(1.2, 3.4, 4, 4.8, R); for (const y of [7, 5.6, 4.2]) b.box(5.2, y, 9.2, y + .6, '#4a4a50', .8); b.box(.8, 1, 9.2, 2.2, tone(R, -.1)) })
    if (tugas(q) === 'karung') b.on(KRG, '#f2ecd8', () => { for (let x = 0; x < 100; x += 2.2) b.seam([x, 0, x, 36], '#cfc4a4', .4, .5); for (let y = 0; y < 36; y += 1.6) b.seam([0, y, 100, y], '#d8ceb0', .35, .45); for (const x of [25, 75]) { b.box(x - 21, 9, x + 21, 27, '#f8f4e6'); b.box(x - 21, 25, x + 21, 27, R); b.box(x - 21, 9, x + 21, 11, R) } b.text('BERAS', 25, 20.6, 7, R, 1, '900', Math.PI / 2); b.text('10 KG', 75, 18, 7, '#2f5f3a', 1, '900', Math.PI / 2); b.box(0, 0, 100, 2.4, tone(R, -.1)); b.box(0, 33.6, 100, 36, tone(R, -.1)); b.fade(0, 0, 100, 8, '#5a4a30', .35, 0) })
    if (tugas(q) === 'papan') b.on(KRG, '#8a5f3a', () => { for (const x of [0, 50]) { b.box(x + 3, 2, x + 47, 32, '#fbf9f0'); b.box(x + 6, 27, x + 34, 29, R); for (let i = 0; i < 7; i++) { b.box(x + 6, 23 - i * 3, x + 26 + (i * 7) % 14, 23.8 - i * 3, '#6a6a72', .8); b.box(x + 41, 22.6 - i * 3, x + 43.4, 24.2 - i * 3, i % 3 ? '#3f7a52' : '#c8302c') } } })
    smalls(b, { band: R, strap: '#3a3532' }, [R, '#2456b0', '#c9ced2', '#8a5f3a', '#c9ced2'])
  },
  hang(b, x) { x[0]?.rotation.set(0, 0, 0) },
  air: {
    // reads the list again. It has not become shorter
    base(q, t, k, h) { q.sp += 1; q.np += 2 * k; limb(q, 'L', [26, 6, 40, 92, 0, 62], h.L); if (h.R) { limb(q, 'R', PIKUL, h.R); q.nr += 7 * h.R; q.cr += 3 * h.R; limb(q, 'L', [-14, 47, 64, 92, -11, 52], k * h.R * (1 - h.L)) } q.eR += 8 * k; q.tR += 10 * k },
    walk(w, p, k, h) { limb(w, 'L', [22 + Math.sin(p * TAU) * 3, 8, 38, 88, 0, 62], k * h.L); if (h.R) { limb(w, 'R', PIKUL, k * h.R); w.nr += 7 * h.R * k; w.sp += 4 * h.R * k; w.oL += 9 * h.R * k } else w.eR += 6 * k },
    run(w, p, k, h) { limb(w, 'L', [20, 12, 40, 100, 0, 70], k * h.L); limb(w, 'R', PIKUL, k * h.R); w.sp += 4 * k },
    habits: [
      // where is the pen? Behind the ear. It was there all the time
      { len: 3.8, play(q, t, e, h) { const s = clamp((t - 1.5) / .4); limb(q, 'R', [lerp(-6, 118, s), lerp(18, 28, s), lerp(30, 12, s), lerp(62, 138, s), 10, 40], e * (1 - h.R)); q.np += (1 - s) * 16 * e; q.nr -= s * 6 * e; q.ny += (1 - s) * Math.sin(t * 5) * 14 * e } },
      { len: 4.4, play(q, t, e, h) { q.np += 17 * e * (h.L ? 1 : .3); limb(q, 'R', [36, 0, 44, 96 + Math.sin(t * 7) * 5, 6, 56], e * (h.L ? 1 : 0)); q.ny += 8 * e } },
      { len: 3, play(q, t, e, h) { limb(q, 'R', [52, 24, 34, 142, 0, 36], e * (1 - h.R)); q.nr -= 6 * e; q.np -= 5 * e } },
      { len: 3.4, play(q, t, e) { q.ny += Math.sin(t * 1.7) * 32 * e; q.np -= 2 * e } }], wait: [1.8, 4.6],
  },
  says: {
    hai: ['Beras, Mas? Tinggal yang karungan.', 'Anggota atau umum, Mas?', 'Tanda tangan di sini. Dan di sini. Dan di sana.', 'Minyaknya datang besok. Kemarin juga bilang besok.', 'Simpan pinjam, Mas? Yang simpan belum ada.'],
    tabrak: ['Hati-hati, Mas. Ini beras orang sekampung.', 'Aduh, daftarnya jadi urut lagi dari awal.', 'Monggo, Mas. Antrenya sebelah sana.'],
    blow: ['Mas! Ini jam pelayanan!', 'Aduh! Kasnya di kantor, bukan di saya!', 'Sabar, Mas! Isi formulir dulu!'],
    todong: ['Pulpennya ambil aja, Mas. Jangan, ding. Itu satu-satunya.', 'Kasnya kosong, Mas. Sungguh. Tanya anggotanya.'],
    grateful: ['Suwun, Mas. Tak catat sebagai anggota kehormatan.', 'Suwun, Mas. Berasnya aman, kan?'],
  },
}
const KARTU = new Frame(F.x2.r, 0, 10, 0, 11), KRG = new Frame(F.sq.r, 0, 100, 0, 36), /** arm over the sack */ PIKUL: Limb = [84, 34, -58, 92, 0, 40]

/** Everybody of this file, for kinds.ts. The order is part of how they are drawn: new ones go to the end. */
export const WARGA_BARU = { paklek, bulik, sate, bola, okb, kopdes }
