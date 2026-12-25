import * as THREE from 'three'
import type { Tukang } from '../dinas-bodi'
import type { Shell, Spec } from '../vehicles'
import { P2, V3, lerp, v3 } from '../util'
import type { Mobil } from './jenis'
import { AMBER, BLACK, Badan, C, DARK, KUNING, LAMP, PLASTIC, RED, SEAL, W, X, Y, Z, badan, bemper, gagang, lampuKotak, plat, sasis, sel, spion, wiper } from './bodi-niaga'
/* ------------------------------------------------------------------ *
 *  THE BIG ONES: the yellow lorry with a wooden bed and a picture on  *
 *  its tail, and the coach that brings thirty people for one photo.   *
 * ------------------------------------------------------------------ */
type Bangun = NonNullable<Mobil['bangun']>
const KAYU = ['#8f6a42', '#7f5c38', '#9a744a', '#86623c']

/** Truk Kuning: a tall flat cab, a step below the door, a bed of planks as high as a man's chest. */
export const TRUK: Spec = { L: 5.96, W: 1.97, H: 2.25, sill: .5, belt: 1.4, hood: 1.24, tail: 1.82, R: .4, zf: 1.92, zr: -1.43, g: [1.34, 2.72, 1.37, 2.5], win: [[2.58, 1.62]], gaps: [2.63, 1.52], bow: .05, rc: .15, rl: .13, rcb: .08, rlb: .08, roof: .92, lamp: [.08, .5], pillar: 'paint', arch: 'paint', van: true, bed: true, truk: true, grille: .42, deck: 1.03, door: 2.05, tyre: .22, plate: KUNING }
export const bangunTruk: Bangun = (b, s, t) => {
  const B = badan(b, s, {
    garis: [[.5, -.04, .06], [.56, -.004, .02], [.76, 0, .02], [.84, 0, .03], [.9, .002, .03], [1.12, 0, .04], [1.17, 0, .045], [1.3, -.006, .058], [1.4, -.022, .08]], atasRoda: 4,
    depan: [.62, .66], sudut: [[.15, .13], [.13, .11], [.08, .07], [.1, .07]], kaca: [.95, .8], sisi: [2.7], cowl: C('#1c1d1f'),
    petak: q => {
      if (q.j === 0) return sel(PLASTIC); if (q.t === 'F' && q.j === 4) return q.f < .62 ? sel(BLACK, .03) : q.f < .66 ? sel(DARK, .01) : sel(LAMP, .028, 'trim', C('#4b4f52')); if (q.t === 'C' && q.j === 4) return q.f < .1 ? sel(LAMP, .028, 'trim', C('#4b4f52')) : q.f < .9 ? sel(AMBER, .004, 'trim', DARK) : undefined
      if (q.t === 'F' && (q.j === 3 || q.j === 5)) return sel(SEAL); if (q.t === 'F' && q.j < 3) return sel(PLASTIC); if (q.t === 'B' && q.j < 4) return sel(PLASTIC); return undefined
    },
  }), w = s.W / 2
  for (const y of [.95, 1.01, 1.07]) { const p = B.muka(0, y, -.014); t.box(-.5, .5, y - .01, y + .01, p.z - .014, p.z, '#4a4e51') }
  for (const e of [1, -1]) { const p = B.muka(e * .69, 1.01, -.004); lampuKotak(b, p, v3(e * .1, .03, 1), .29, .17, .018, 'head', W, 7, 12); const f = B.muka(e * .72, .66, .04); b.part(30); b.block(f, X, Y, .16, .07, .02, 'trim', AMBER, .9) }
  bemper(b, B, .53, .78, .045, 2.42, C('#c9ccc8')); plat(b, 0, .62, B.muka(0, .62).z + .056, 1, KUNING); t.box(-.36, .36, .715, .755, B.muka(0, .73).z + .036, B.muka(0, .73).z + .05, '#1f2123')
  wiper(b, B, [[.1, -.6], [.82, .06]]); spion(b, s, B, 2.6, 1.66, .16, .34, .12); gagang(b, B, [[1.68, 1.24]])
  // a visor over the windscreen with little lamps, drip rail, steps
  { const f = b.f.length, P = [0, .5, 1].map(q => B.layar(q, 1)), v = (p: V3, dy: number, dz: number) => v3(p.x, p.y + dy, p.z + dz); b.part(30); b.loft(P.map(p => [v(p, .035, -.02), v(p, -.075, .15), v(p, -.09, .15), v(p, .005, -.01)]), 'trim', C('#2b2f2a')); const g = b.f.length; b.loft(P.map(p => [v(p, .035, -.02), v(p, -.075, .15), v(p, -.09, .15), v(p, .005, -.01)]), 'trim', C('#2b2f2a')); b.mirror(g); void f; for (const x of [-.55, 0, .55]) t.box(x - .045, x + .045, s.H + .0, s.H + .04, 2.44, 2.5, x ? '#ee8f22' : '#c8201b') }
  for (const e of [1, -1]) {
    let p = B.tiang(2.6, 1, .012); for (const z of [2.0, 1.44]) { const q = B.tiang(z, 1, .012); b.part(30); b.tube(v3(e * p.x, p.y + .004, p.z), v3(e * q.x, q.y + .004, q.z), .011, .011, 'paint', W, 4); p = q }
    t.box(Math.min(e * (w - .2), e * (w - .02)), Math.max(e * (w - .2), e * (w - .02)), .4, .44, 1.36, 1.5, '#3a3d40'); b.part(20); b.block(v3(e * (w + .004), 1.0, 2.66), v3(0, 0, -e), Y, .09, .045, .014, 'trim', AMBER)
    t.bar(v3(e * (w - .37), s.R, s.zr), v3(e * (w - .6), s.R, s.zr), s.R * .985, '#1a1a1b', 12) // the second tyre of each pair
  }
  sasis(t, s, 1.9, .9, { x: .42, h: .2, ban: false }); t.bar(v3(-.62, .74, -.36), v3(-.62, .74, -.14), s.R * .96, '#1b1b1c', 12) /* spare, standing behind the cab */
  bakKayu(t, s); return belakang(b, t, s)
}
/** Planks between uprights, a board in front of the picture, a rolled tarpaulin over the cab. */
function bakKayu(t: Tukang, s: Spec) {
  const y = s.deck!, w = s.W / 2 + .02, z0 = -s.L / 2 + .03, z1 = 1.24, top = s.tail, n = 5, step = (top - y) / n, tiang = 7
  t.box(-w + .03, w - .03, y - .06, y, z0 + .03, z1, '#6b5138'); for (let i = 0; i < 5; i++) { const z = lerp(z0 + .3, z1 - .3, i / 4); t.box(-w + .02, w - .02, y - .14, y - .06, z - .045, z + .045, '#3d3022') }
  for (const e of [1, -1]) {
    const q = (d0: number, d1: number, y0: number, y1: number, za: number, zb: number, c: string, m: 'paint' | 'trim' = 'trim') => t.box(Math.min(e * (w + d0), e * (w + d1)), Math.max(e * (w + d0), e * (w + d1)), y0, y1, za, zb, c, m)
    for (let i = 0; i < n; i++) q(-.055, -.02, y + i * step + .006, y + (i + 1) * step - .012, z0 + .02, z1, i === 2 ? '#d9cfae' : i === 4 ? '#2f6b52' : KAYU[(i + (e > 0 ? 1 : 0)) % 4])
    for (let i = 0; i < tiang; i++) { const z = lerp(z0 + .06, z1 - .05, i / (tiang - 1)); q(-.022, .008, y - .13, top + .015, z - .035, z + .035, '#a8301f') } q(-.06, .008, top - .005, top + .045, z0, z1 + .01, '#a8301f'); q(-.05, -.002, y - .06, y + .004, z0, z1, '#2f6b52')
  }
  // headboard, higher than the cab window, and what is needed for rain tied on top of it
  for (let i = 0; i < 4; i++) t.box(-w + .05, w - .05, y + i * .2 + .006, y + i * .2 + .188, z1 - .045, z1 - .01, KAYU[i]); for (const x of [-w + .05, -.32, .32, w - .05]) t.box(x - .035, x + .035, y, 2.12, z1 - .01, z1 + .035, '#a8301f'); for (const yy of [1.98, 2.1]) t.box(-w + .04, w - .04, yy, yy + .045, z1 - .02, z1 + .02, '#a8301f')
  t.bar(v3(-.78, 2.235, z1 - .02), v3(.78, 2.235, z1 - .02), .095, '#2f5f8a', 8); for (const x of [-.45, .1, .5]) t.bar(v3(x - .02, 2.235, z1 - .02), v3(x + .02, 2.235, z1 - .02), .102, '#d9b04a', 8)
  // tailgate: one smooth board in a frame, so that somebody could paint on it
  t.box(-w + .07, w - .07, y + .0, top - .02, z0 - .012, z0 + .03, '', 'paint'); t.box(-w + .02, w - .02, top - .03, top + .03, z0 - .025, z0 + .04, '#a8301f'); t.box(-w + .02, w - .02, y - .06, y + .01, z0 - .025, z0 + .04, '#a8301f'); for (const e of [-1, 1]) { t.box(e * (w - .055) - .04, e * (w - .055) + .04, y - .06, top + .03, z0 - .03, z0 + .04, '#a8301f'); t.box(e * (w - .055) - .03, e * (w - .055) + .03, top - .2, top - .14, z0 - .05, z0 - .028, '#26282a') }
}
/** The beam under the tail of a lorry: lamps in a row, a plate, long rubber flaps. */
function belakang(b: Shell, t: Tukang, s: Spec) {
  const z = -s.L / 2 + .06, y = .72, x = s.W / 2 - .22; t.box(-s.W / 2 + .04, s.W / 2 - .04, y - .06, y + .06, z - .03, z + .03, '#26282a'); for (const e of [-.42, .42]) t.box(e - .035, e + .035, y, .9, z - .03, z + .03, '#26282a')
  for (const e of [1, -1]) { b.part(30); b.block(v3(e * x, y, z - .045), X.clone().negate(), Y, .2, .1, .035, 'tail', RED, .94); b.part(30); b.block(v3(e * (x - .155), y, z - .045), X.clone().negate(), Y, .09, .095, .033, 'trim', AMBER, .94); b.part(30); b.block(v3(e * (x - .24), y, z - .045), X.clone().negate(), Y, .06, .09, .033, 'trim', C('#e9e9e4'), .94)
    t.box(e * (s.W / 2 - .25) - .23, e * (s.W / 2 - .25) + .23, .22, .86, s.zr - s.R - .16, s.zr - s.R - .145, '#17181a'); t.box(e * (s.W / 2 - .25) - .17, e * (s.W / 2 - .25) + .17, .3, .36, s.zr - s.R - .165, s.zr - s.R - .155, '#d9dcd8'); for (const zz of [-.62, .42]) t.bar(v3(e * (s.W / 2 - .1), .62, zz), v3(e * (s.W / 2 - .1), .86, zz), .02, '#26282a', 4); for (const yy of [.52, .66]) t.box(Math.min(e * (s.W / 2 - .115), e * (s.W / 2 - .085)), Math.max(e * (s.W / 2 - .115), e * (s.W / 2 - .085)), yy, yy + .06, -.72, .52, '#c9ccc8') }
  plat(b, 0, y - .01, z - .045, -1, KUNING); return { head: v3(.69, 1.01, s.L / 2 - .06), tail: v3(x, y, z - .05) }
}

/** Bis Pariwisata: three quarters of a coach. A tall windscreen, ears for mirrors, curtains, a cooler on the roof. */
export const BIS: Spec = { L: 6.7, W: 2.05, H: 2.86, sill: .38, belt: 1.36, hood: 1.24, tail: 1.36, R: .4, zf: 2.38, zr: -1.2, g: [-3.05, 2.98, -3.0, 2.82], win: [[2.78, 2.02], [1.89, .97], [.87, -.08], [-.18, -1.13], [-1.23, -2.18], [-2.28, -2.95]], gaps: [2.88, 1.955], bow: .1, rc: .26, rl: .22, rcb: .2, rlb: .18, roof: .9, lamp: [.1, .6], pillar: 'black', arch: 'paint', van: true, grille: .36, door: 2.4, tyre: .22, plate: KUNING }
export const bangunBis: Bangun = (b, s, t) => {
  const B = badan(b, s, {
    garis: [[.38, -.04, .07, .06], [.44, -.006, .02, .015], [.62, 0, 0, 0], [.66, 0, .012, .01], [.86, 0, .02, .012], [.9, 0, .024, .014], [1.06, -.002, .035, .02], [1.12, -.004, .04, .024], [1.36, -.012, .05, .035]], atasRoda: 5,
    depan: [.52, .56], belakang: [.9], sudut: [[.26, .22], [.22, .2], [.2, .18], [.18, .14]], kaca: [1.35, .92], sisi: [2.94], cowl: C('#101112'), kubah: .05, tinggiKaca: [.025, .05, .4, .74, .77],
    petak: q => {
      if (q.j === 0) return sel(PLASTIC); if ((q.t === 'F' || q.t === 'C') && q.j === 7) return sel(C('#101112')) /* black under the glass, so that it looks even bigger */
      if (q.t === 'F' && q.j === 3) return q.f < .52 ? sel(BLACK, .02) : q.f < .56 ? undefined : sel(LAMP, .03, 'trim', C('#2b2d2f')); if (q.t === 'C' && q.j === 3) return q.f < .1 ? sel(LAMP, .03, 'trim', C('#2b2d2f')) : q.f < .8 ? sel(AMBER, .006, 'trim', DARK) : undefined
      if ((q.t === 'F' || q.t === 'C' || q.t === 'B' || q.t === 'R') && q.j === 2) return sel(SEAL); if ((q.t === 'R' && q.f > .9 || q.t === 'B' && q.f > .9) && q.j > 2 && q.j < 7) return q.j === 3 ? sel(C('#e9e9e4'), -.01, 'trim', DARK) : q.j < 5 ? sel(AMBER, -.01, 'trim', DARK) : sel(RED, -.01, 'tail', DARK)
      return undefined
    },
  }), h = s.L / 2, w = s.W / 2
  for (const e of [1, -1]) { const p = B.muka(e * .6, .76, -.006); lampuKotak(b, p, v3(e * .12, .03, 1), .26, .15, .02, 'head', W, 4, 12); const q = B.muka(e * .8, .5, .0); b.part(40); b.lens(q, v3(e * .4, 0, 1), .055, .016, 'trim', C('#dfe5e6'), 8) }
  for (const y of [.71, .76, .81]) { const p = B.muka(0, y, -.006); t.box(-.37, .37, y - .008, y + .008, p.z - .014, p.z, '#8d9396') } plat(b, 0, .52, B.muka(0, .52).z + .012, 1, KUNING)
  wiper(b, B, [[.12, -.62], [.84, .08]]); gagang(b, B, [[2.09, 1.2]])
  // the ears: mirrors that hang from the upper corners on bent arms
  for (const e of [1, -1]) { const a = B.tiang(2.9, .86), p = v3(e * (w + .09), a.y + .02, h - .02), c = v3(e * (w + .115), 1.96, h + .03); a.x *= e; b.part(45); b.tube(a, p, .022, .02, 'trim', DARK, 6); b.part(45); b.tube(p, v3(c.x, c.y + .1, c.z), .02, .02, 'trim', DARK, 6); b.part(55); b.loft([[-.05, .9, .94], [-.02, 1, 1], [.03, .95, .97], [.06, .6, .75]].map(([d, i, j]) => b.ring(c.clone().addScaledVector(Z, d), X, Y, .1 * i, .2 * j, 10, 3.6)), 'trim', DARK); b.part(20); b.loft([-.055, -.0495].map(d => b.ring(c.clone().addScaledVector(Z, d), X, Y, .082, .172, 10, 3.6)), 'trim', C('#b9c6cc')) }
  gorden(b, B, s); pintuBis(b, t, B)
  for (const e of [1, -1]) { // drip rail, luggage hatches, a chrome line along the shoulder
    let p = B.tiang(2.8, 1, .01); for (const z of [1.4, 0, -1.4, -2.9]) { const q = B.tiang(z, 1, .01); b.part(30); b.tube(v3(e * p.x, p.y + .004, p.z), v3(e * q.x, q.y + .004, q.z), .01, .01, 'paint', W, 4); p = q }
    const q = (y0: number, y1: number, za: number, zb: number, c: string, d = .006) => t.box(Math.min(e * (w - .02), e * (w + d)), Math.max(e * (w - .02), e * (w + d)), y0, y1, za, zb, c); for (const [za, zb] of e > 0 ? [[-.7, .1], [.14, .86]] : [[-.7, .3], [.34, 1.5]]) { for (const [y0, y1, z0, z1] of [[.44, .447, za, zb], [.7, .707, za, zb], [.44, .707, za, za + .007], [.44, .707, zb - .007, zb]]) q(y0, y1, z0, z1, '#4a4e51', .003); q(.63, .66, (za + zb) / 2 - .06, (za + zb) / 2 + .06, '#2a2c2e', .012) }
    for (const z of [2.8, 1.6, -.2, -2.6]) q(1.29, 1.315, z - .03, z + .03, '#ee8f22', .014)
  }
  // roof: cooler, two hatches, a row of small lamps in front
  t.box(-.55, .55, s.H - .03, s.H + .13, -1.5, -.2, '#e9e8e0'); for (let i = 0; i < 4; i++) t.box(-.46, .46, s.H + .128, s.H + .14, -1.38 + i * .28, -1.24 + i * .28, '#8d9396'); t.box(-.3, .3, s.H - .02, s.H + .05, .5, 1.1, '#d9d6ca'); for (const x of [-.6, -.3, .3, .6]) { const p = B.layar(x, 1); t.box(p.x - .04, p.x + .04, p.y + .02, p.y + .055, p.z - .09, p.z - .03, '#ee8f22') }
  // tail: bumper, plate, handle of the hatch
  t.box(-.84, .84, .4, .6, -h - .045, -h + .05, '#d9d6ca'); for (const e of [1, -1]) { b.part(20); b.block(v3(e * .68, .5, -h - .05), X.clone().negate(), Y, .16, .05, .014, 'tail', RED) } plat(b, 0, .8, -h + .02, -1, KUNING); t.box(-.2, .2, .9, .93, -h + .004, -h + .036, '#17181a'); b.part(40); b.tube(v3(-.55, .4, -h + .6), v3(-.55, .37, -h - .06), .035, .04, 'trim', C('#8a8d8f'), 7); t.box(-.3, .3, .3, .42, -2.4, 2.4, '#1f2123')
  return { head: v3(.6, .76, B.muka(.6, .76).z), tail: v3(w - .1, .95, -h + .08) }
}
/** Curtains: gathered beside every post, with a fringe along the top. They stay where they are when the glass goes. */
function gorden(b: Shell, B: Badan, s: Spec) {
  const kain = ['#8c2f3c', '#a13a45', '#7d2834'], emas = C('#d9b04a'), papan = (z0: number, z1: number, v0: number, v1: number, d: number, c: THREE.Color, e: number) => { const o: P2[] = [[z0, v0], [z1, v0], [z1, v1], [z0, v1]], R = [d - .006, d].map(q => o.map(([z, v]) => { return B.tiang(z, v, q) })), f = b.f.length; b.part(20); b.loft(R, 'trim', c); if (e < 0) b.mirror(f) }
  for (const [i, [a, e]] of s.win.entries()) for (const sd of [1, -1]) { if (!i || (i === 1 && sd > 0)) continue; const L = a - e; for (const [z0, z1, k] of [[a - .012, a - .075, 0], [a - .075, a - .14, 1], [e + .075, e + .012, 2]] as const) if (k < 2 || L > .8) papan(z0, z1, .055, .735, -.002 + (k % 2) * .006, C(kain[k]), sd); papan(a - .012, e + .012, .67, .735, .008, emas, sd) }
}
/** The door for everybody else, on the kerb side behind the front wheel: two leaves with long windows. */
function pintuBis(b: Shell, t: Tukang, B: Badan) {
  const w = B.lebar(.9), z0 = 1.9, z1 = .955; for (const [a, e] of [[z0, (z0 + z1) / 2 + .01], [(z0 + z1) / 2 - .01, z1]]) { t.box(w - .03, w + .012, .42, 1.34, e, a, '', 'paint'); b.part(20); b.block(v3(w + .013, .95, (a + e) / 2), v3(0, 0, -1), Y, a - e - .1, .6, .01, 'trim', C('#20282a')) } for (const z of [z0 + .008, (z0 + z1) / 2, z1 - .008]) t.box(w - .03, w + .014, .42, 1.34, z - .008, z + .008, '#141517'); t.box(w - .05, w + .016, .4, .425, z1, z0, '#8d9396'); t.box(w + .012, w + .026, .86, 1.1, (z0 + z1) / 2 + .04, (z0 + z1) / 2 + .06, '#c4c8cb'); { const p = B.tiang((z0 + z1) / 2, .04), q = B.tiang((z0 + z1) / 2, .745); b.part(20); b.tube(p, q, .018, .018, 'trim', SEAL, 4) }
}
