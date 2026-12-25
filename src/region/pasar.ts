import type { Square } from './square.ts'
import { BOTH, C, type Ctx, FLY, type Fr, type Isi, MID, NEAR, SB, SF, SIDES, SL, SR, STEEL, kubah, mul, plang, potong, solid, tiang } from './pinggir-alat.ts'
import { crate, sack } from './house-life.ts'
/* ------------------------------------------------------------------ *
 *  THE GREAT MARKET SEEN FROM THE ROAD. In the map a row of sheds and *
 *  trees stands between Jalan Bu Guru and the three folded roofs.     *
 *  `mukaPasar` opens that side as the square is read (worker.ts): the *
 *  sheds in front of the building go, and an open yard with carts and *
 *  heaps of goods takes their place ("muka-pasar", in pinggir.ts).    *
 * ------------------------------------------------------------------ */
export const PASAR = { key: '2_3', x: 586, z: 910, /** the front along the road, west to east */ dari: 549, sampai: 632, /** no trees up to here, so that the roofs show from 80 m */ pohon: 662 }
const depan = (q: { p: number[][] }) => q.p.every(p => p[0] > PASAR.dari && p[0] < PASAR.sampai && p[2] > 838 && p[2] < 875)
export function mukaPasar(sq: Square): Square {
  const strips = sq.pinggir ?? [], sheds = strips.filter(q => q.k === 'lapak-sayur' && depan(q)), yard = sheds.length ? sheds : strips.filter(q => q.k === 'muka-pasar')
  const pinggir = strips.filter(q => !sheds.includes(q)).flatMap(q => {
    if (q.k !== 'pohon' || !q.p.some(p => p[0] > PASAR.dari && p[0] < PASAR.pohon && p[2] > 842 + (603 - p[0]) * .22)) return [q]
    // trees on the market side: an opening as wide as the building
    const S = [0]; for (let i = 1; i < q.p.length; i++) S.push(S[i - 1] + Math.hypot(q.p[i][0] - q.p[i - 1][0], q.p[i][2] - q.p[i - 1][2])); const on = q.p.map((p, i) => [p[0], S[i]]).filter(p => p[0] > PASAR.dari && p[0] < PASAR.pohon).map(p => p[1]); return on.length > 1 ? [{ ...q, buka: [...(q.buka ?? []), [Math.min(...on) - 3, Math.max(...on) + 3] as [number, number]] }] : [q]
  })
  return { ...sq, pinggir: [...pinggir, ...(sheds.length ? yard.map((q, i) => ({ k: 'muka-pasar', p: q.p, d: 11, s: q.s, o: { mulai: i * 5 } })) : [])] }
}

const HASIL = [['#cfe08a', '#a8c86a'], ['#f07a24', '#e06a1c'], ['#e23a2a', '#c92a22'], ['#f2efe0', '#e4dcc0'], ['#6fae3a', '#8fc04a'], ['#f4c92e', '#e0b020'], ['#7a3f86', '#8f4f9c']] // cabbage, carrot, chilli and tomato, radish, mustard greens, corn, aubergine
/** A heap on a tarpaulin that can still be told apart from the other side of the road. */
function tumpuk(c: Ctx, f: Fr, R: number, h: number, kind: number) {
  const k = c.pen, [p, s] = HASIL[kind % HASIL.length], T = C(kind % 2 ? '#e8862e' : '#2f7fc4'); k.seen(BOTH, () => k.quad(f, [-R * 1.35, .03, R * 1.2], [R * 1.35, .03, R * 1.2], [R * 1.35, .03, -R * 1.2], [-R * 1.35, .03, -R * 1.2], 'tarp', T, [0, 0, 2, 2], [0, 1, 0]))
  solid(c, f, 0, () => k.seen(BOTH, () => kubah(k, f, 0, 0, 0, R, h, 'flat', mul(C(p), .86), 9, kind))); k.seen(NEAR, () => { for (let e = 0; e < 22; e++) { const a = e * 2.4, z = Math.sqrt((e + .3) / 22) * R * .94, y = z < R * .72 ? h * (1 - .32 * z / R / .72) : h * .68 * (1 - (z / R - .72) / .28); kubah(k, f, Math.cos(a) * z, y - .07, Math.sin(a) * z, .17, .19, 'flat', mul(C(e % 3 ? p : s), .92 + .06 * (e % 4)), 5, e) } })
}
/** Push cart with two big wheels, loaded higher than is wise. */
function gerobak(c: Ctx, f: Fr, col: string, kind: number) {
  const k = c.pen, q = C(col), [p, s] = HASIL[kind % HASIL.length]; solid(c, f, 0, () => k.seen(BOTH, () => { k.box(f, [-1.05, 1.05, .5, .95, -.55, .55], 'wood', q, SIDES); k.box(f, [-.08, .08, 0, .5, .3, .38], 'wood', C('#7a5a3e'), SF | SB | SL | SR) }))
  for (const e of [-1, 1]) { const w = f.sub(-.25, .42, e * .62, 0); k.seen(BOTH, () => k.tube(w, [0, 0, -.04], [0, 0, .04], .42, .42, 10, 'flat', C('#2b2c2e'), true)); k.seen(NEAR, () => { k.tube(w, [0, 0, .05 * e], [0, 0, .06 * e], .3, .3, 8, 'flat', C('#d8b03a'), true) }) }
  solid(c, f, 0, () => k.seen(NEAR, () => { for (const e of [-1, 1]) k.tube(f, [1.05, .8, e * .42], [2, .95, e * .42], .035, .03, 5, 'wood', C('#9a7450')) }))
  k.seen(BOTH, () => kubah(k, f, 0, .9, 0, .95, .62, 'flat', mul(C(p), .9), 8, kind)); k.seen(NEAR, () => { for (let e = 0; e < 12; e++) { const a = e * 2.4, z = Math.sqrt((e + .4) / 12) * .8; kubah(k, f, Math.cos(a) * z, .92 + .5 * (1 - z), Math.sin(a) * z * .55, .15, .17, 'flat', C(e % 3 ? p : s), 5, e) } })
}
/** The yard before the market: a row of heaps next to the pavement, carts behind them, sacks and crates; nothing higher than a man, so that the roofs stay in view. Lanes for the porters every eight metres. */
export const halamanPasar: Isi = (c, j) => {
  const m0 = j.n('mulai', 0), CAT = ['#c8372d', '#2f6fae', '#3f9a5a', '#e0b032']; j.bagi(8, (a, b, i) => {
    const r = c.r, k = c.pen, n = i + m0, mid = (a + b) / 2, S = (s: number, d: number, turn = 0) => j.f(s, d, turn)
    tumpuk(c, S(a + 1.5, -2), 1.15, r.range(.85, 1.1), n * 2); tumpuk(c, S(a + 4.2, -2.2), 1.05, r.range(.75, 1), n * 2 + 1)
    gerobak(c, S(mid - .6, -5.2, r.range(-.5, .5)), CAT[n % 4], n + 3); if (n % 2) tumpuk(c, S(b - 2.6, -8.2), 1.3, 1.2, n + 4); else gerobak(c, S(b - 2.4, -8, 1.2 + r.range(-.3, .3)), CAT[(n + 1) % 4], n)
    // towers of crates and a wall of sacks: the porters take from here
    const q = S(a + 1.1, -7.6), z = S(b - 1.2, -1.4); solid(c, q, 0, () => { for (let x = 0; x < 3; x++) for (let y = 0; y < 4 - x; y++) k.seen(y > 1 || x ? NEAR : BOTH, () => crate(c, q, (x - 1) * .6, y * .25, 0, HASIL[(n + y + x) % 7][0])) }); k.seen(MID, () => k.box(q, [-.9, .9, 0, .8, -.2, .2], 'wood', C('#d9b88c'), SIDES)); if (n % 3 !== 1) solid(c, z, 0, () => { for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) sack(c, z, (x - .5) * .54, y * .2, 0, ['#efe6cf', '#c9d8b0', '#e8d0b0'][(x + y + n) % 3]) })
    if (n % 4 === 2) { const f = S(mid + 1.5, -7), U = 1.7; tiang(c, f, 0, 0, 0, 2.6, .035, STEEL, 'metal', FLY); for (let e = 0; e < 8; e++) { const P = (t: number): [number, number, number] => [Math.cos(t * .7854) * U, 2.25, -Math.sin(t * .7854) * U], col = C(e % 2 ? CAT[n % 4] : '#f4f1e6'); k.seen(BOTH, () => k.tri(f, P(e), P(e + 1), [0, 2.75, 0], 'tarp', col)); k.tri(f, P(e + 1), P(e), [0, 2.75, 0], 'tarp', mul(col, .55)) } }
  })
  // one low board at the corner: what the place is and what it is not
  if (m0 === 0) potong(c, () => plang(c, j.f(j.L - 1.6, -.6), 2.6, .5, 1.3, 'BONGKAR MUAT', '#1f4a7a', '#ffffff', 'YANG LEWAT DAPAT BAGIAN ANGKAT', 'cetak'));
}
