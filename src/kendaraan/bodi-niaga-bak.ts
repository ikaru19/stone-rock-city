import type { Tukang } from '../dinas-bodi'
import type { Shell, Spec } from '../vehicles'
import { lerp, v3 } from '../util'
import type { Lampu, Mobil } from './jenis'
import { AMBER, BLACK, C, CHROME, DARK, LAMP, PLASTIC, RED, SEAL, W, X, Y, badan, bemper, gagang, lampuKotak, plat, sasis, sel, spion, wiper } from './bodi-niaga'
/* ------------------------------------------------------------------ *
 *  SMALL LOAD CARS: Juragan with his flat face, and the box van that  *
 *  brings lunch to the schools.                                       *
 * ------------------------------------------------------------------ */
type Bangun = NonNullable<Mobil['bangun']>

/** Juragan: flat nose, the driver on top of the front wheels, a wide steel floor behind him. */
export const JURAGAN: Spec = { L: 4.17, W: 1.7, H: 1.84, sill: .34, belt: 1.07, hood: .98, tail: 1.17, R: .325, zf: 1.17, zr: -1.03, g: [.47, 1.79, .5, 1.43], win: [[1.66, .74]], gaps: [1.71, .64], bow: .05, rc: .12, rl: .11, rcb: .08, rlb: .08, roof: .91, lamp: [.1, .5], pillar: 'paint', arch: 'paint', van: true, bed: true, grille: .4, deck: .82, door: 1.2, tyre: .18 }
export const bangunJuragan: Bangun = (b, s, t) => {
  const B = badan(b, s, {
    garis: [[.34, -.035, .05], [.4, -.004, .03], [.55, .002, .03], [.6, .004, .035], [.63, .004, .04], [.83, .002, .055], [.88, 0, .06], [.985, -.01, .083], [1.07, -.022, .125]], atasRoda: 5,
    depan: [.56, .6], sudut: [[.12, .11], [.12, .1], [.08, .07], [.1, .07]], kaca: [.95, .8], sisi: [1.775], cowl: C('#1c1d1f'),
    petak: q => {
      if (q.j === 0) return sel(PLASTIC); if (q.t === 'F' && q.j < 3) return sel(PLASTIC)
      if (q.t === 'F' && q.j === 4) return q.f < .56 ? sel(BLACK, .035) : q.f < .6 ? sel(DARK, .012) : sel(LAMP, .03, 'trim', C('#4b4f52')); if (q.t === 'C' && q.j === 4) return q.f < .9 ? sel(q.f < .1 ? DARK : AMBER, q.f < .1 ? .02 : .004, 'trim', DARK) : undefined
      if (q.t === 'F' && (q.j === 3 || q.j === 5)) return sel(SEAL); if (q.t === 'B' && q.j < 3) return sel(PLASTIC); return undefined
    },
  }), lx = .555, ly = .73
  // face: grille with flat bars, two lamps with four corners, a black bumper that goes round
  for (const y of [.665, .705, .745, .785]) { const p = B.muka(0, y, -.018); t.box(-.405, .405, y - .008, y + .008, p.z - .012, p.z, '#3c3f42') } t.box(-.012, .012, .635, .825, B.muka(0, .73).z - .03, B.muka(0, .73).z - .008, '#3c3f42')
  for (const e of [1, -1]) { const p = B.muka(e * lx, ly, -.006); lampuKotak(b, p, v3(e * .08, .03, 1), .235, .165, .016, 'head', W, 6, 12); b.part(30); b.block(B.muka(e * lx, .826, -.004), X, Y, .27, .012, .02, 'trim', CHROME) }
  bemper(b, B, .37, .565, .03, 1.64, PLASTIC); for (const e of [1, -1]) { const p = B.muka(e * .6, .47, .05); b.part(30); b.block(p, X, Y, .16, .055, .02, 'trim', AMBER, .92) } plat(b, 0, .465, B.muka(0, .47).z + .062, 1)
  wiper(b, B, [[.12, -.55], [.8, .1]]); spion(b, s, B, 1.66, 1.28, .13, .22, .09); gagang(b, B, [[.78, .95]])
  for (const e of [1, -1]) { // the quarter light in the front window, a drip rail, a step, a lamp on the flank
    const a = B.tiang(1.38, .09, -.004), c = B.tiang(1.38, .9, -.004); a.x *= e; c.x *= e; b.part(20); b.tube(a, c, .014, .014, 'trim', SEAL, 4)
    let p = B.tiang(1.6, 1, .012); for (const z of [1.1, .56]) { const q = B.tiang(z, 1, .012); b.part(30); b.tube(v3(e * p.x, p.y + .004, p.z), v3(e * q.x, q.y + .004, q.z), .01, .01, 'paint', W, 4); p = q }
    b.part(20); b.block(v3(e * (B.lebar(.8) + .004), .8, 1.75), v3(0, 0, -e), Y, .06, .035, .012, 'trim', AMBER)
  }
  t.box(-.5, .5, .985, 1.0, B.muka(0, .99).z - .006, B.muka(0, .99).z + .004, '#17181a') // where the air goes in
  sasis(t, s, .9, .68); bakBesi(t, b, s, { muka: s.g[0] - .06, tiang: 1.8 })
  return ekor(b, s, .56)
}
/** The steel load floor with sides that fold down: ribs, hinges, hooks for the rope, and a frame behind the cab. */
export function bakBesi(t: Tukang, b: Shell, s: Spec, o: { muka: number; tiang: number }) {
  const y = s.deck!, w = s.W / 2 - .005, z0 = -s.L / 2 + .02, z1 = o.muka, top = s.tail, gelap = '#26282a', n = 5
  t.box(-w + .02, w - .02, y - .055, y, z0 + .02, z1, '#4a4d4f'); for (const x of [-.6, -.36, -.12, .12, .36, .6]) { t.box(x - .025, x + .025, y, y + .012, z0 + .05, z1 - .04, '#5a5e60') } // floor with ribs
  for (let i = 0; i < 3; i++) { const z = z0 + .3 + (i * (z1 - z0 - .6)) / 2; t.box(-w + .04, w - .04, y - .11, y - .055, z - .03, z + .03, gelap) }
  for (const e of [1, -1]) { // sides: a sheet with two pressed lines, uprights, hinges below
    const a = e * (w - .04), c = e * w, q = (d0: number, d1: number, y0: number, y1: number, za: number, zb: number, col: string, m: 'paint' | 'trim' = 'trim') => t.box(Math.min(e * (w + d0), e * (w + d1)), Math.max(e * (w + d0), e * (w + d1)), y0, y1, za, zb, col, m)
    t.box(Math.min(a, c), Math.max(a, c), y - .02, top, z0, z1, '', 'paint'); for (const yy of [y + .06, y + .17]) q(-.004, .012, yy, yy + .045, z0 + .06, z1 - .06, '', 'paint'); q(-.045, .01, top - .025, top + .006, z0, z1, '', 'paint')
    for (let i = 0; i <= n; i++) { const z = lerp(z0 + .08, z1 - .08, i / n); q(-.002, .02, y - .02, top - .02, z - .018, z + .018, '', 'paint'); if (i < n) q(-.01, .016, y - .05, y - .018, z + .14, z + .2, gelap) }
  }
  t.box(-w + .035, w - .035, y - .02, top, z0, z0 + .04, '', 'paint'); for (const yy of [y + .06, y + .17]) t.box(-w + .1, w - .1, yy, yy + .045, z0 - .012, z0 + .004, '', 'paint'); for (let i = -2; i <= 2; i++) t.box(i * .36 - .018, i * .36 + .018, y - .02, top - .02, z0 - .018, z0, '', 'paint'); for (const e of [-1, 1]) t.box(e * (w - .05) - .035, e * (w - .05) + .035, top - .16, top - .06, z0 - .02, z0 - .002, gelap) /* latches */
  // the frame behind the cab: what sticks out over it leans against this
  t.box(-w + .03, w - .03, y, top + .02, z1 - .035, z1, '', 'paint'); const zf = z1 - .02; for (const x of [-w + .06, w - .06]) t.box(x - .022, x + .022, top - .1, o.tiang, zf - .022, zf + .022, gelap); for (const yy of [top + .2, top + .41, o.tiang - .02]) t.box(-w + .04, w - .04, yy - .016, yy + .016, zf - .016, zf + .016, gelap); for (let i = -2; i <= 2; i++) t.bar(v3(i * .25, top, zf), v3(i * .25, o.tiang - .02, zf), .009, gelap, 3)
  void b
}
/** Under the back of the floor: a beam with the lamps and the plate, rubber flaps behind the wheels. */
export function ekor(b: Shell, s: Spec, y: number, warna?: string): Lampu {
  const z = -s.L / 2 + .05, x = s.W / 2 - .19; b.part(25); b.block(v3(0, y, z), X, Y, s.W - .16, .09, .06, 'trim', C('#26282a')); for (const e of [1, -1]) { b.part(30); b.block(v3(e * x, y + .005, z - .035), X.clone().negate(), Y, .2, .085, .03, 'tail', RED, .94); b.part(30); b.block(v3(e * (x - .14), y + .005, z - .035), X.clone().negate(), Y, .07, .08, .028, 'trim', AMBER, .94); b.part(30); b.block(v3(e * (x - .195), y + .005, z - .035), X.clone().negate(), Y, .04, .08, .028, 'trim', C('#e9e9e4'), .94)
    b.part(20); b.block(v3(e * (s.W / 2 - .15), s.R + .1, s.zr - s.R - .1), X, Y, .24, .42, .012, 'trim', DARK); b.part(20); b.block(v3(e * (s.W / 2 - .15), s.deck! - .1, s.zr), X, Y, .22, .02, s.R * 2 + .2, 'trim', DARK) }
  plat(b, 0, y - .02, z - .05, -1, warna); return { head: v3(.555, .73, s.L / 2 - .06), tail: v3(x, y, z - .04) }
}
/** Mobil MBG: a small modern cab with a short round nose, and a white box that is warm inside. */
export const MBG: Spec = { L: 4.2, W: 1.68, H: 1.84, sill: .32, belt: 1.06, hood: .9, tail: 1.06, R: .3, zf: 1.27, zr: -.98, g: [.44, 1.63, .47, 1.19], win: [[1.47, .7]], gaps: [1.55, .6], bow: .07, rc: .22, rl: .18, rcb: .08, rlb: .08, roof: .88, lamp: [.1, .5], pillar: 'paint', arch: 'paint', van: true, bed: true, grille: .34, deck: .74, door: 1.05, tyre: .17, tall: 2.24, box: [.74, 2.22, -2.08, .36] }
export const bangunMbg: Bangun = (b, s, t) => {
  const B = badan(b, s, {
    garis: [[.32, -.04, .07], [.38, -.006, .02], [.55, .002, 0], [.6, .004, .01], [.7, .004, .035], [.84, .002, .085], [.9, 0, .115], [.98, -.006, .165], [1.06, -.024, .24]], atasRoda: 5,
    depan: [.6], sudut: [[.22, .18], [.14, .12], [.08, .07], [.1, .07]], kaca: [1.1, .8], sisi: [1.6], cowl: C('#1c1d1f'), kubah: .04,
    petak: q => { if (q.j === 0) return sel(PLASTIC); if ((q.t === 'F' || q.t === 'C') && q.j === 4) return q.t === 'F' && q.f < .6 ? sel(BLACK, .02) : q.t === 'F' || q.f < .5 ? sel(C('#3a3d40'), .012, 'trim', DARK) : q.f < .9 ? sel(AMBER, .006, 'trim', DARK) : undefined; if (q.t === 'F' && q.f < .6 && q.j === 1) return sel(PLASTIC, .015); if (q.t === 'B' && q.j < 3) return sel(PLASTIC); return undefined },
  }), w = s.W / 2 + .02, [y0, y1, z0, z1] = s.box!
  for (const e of [1, -1]) { const p = B.muka(e * .53, .775, -.002), q = B.muka(e * .6, .47, .006); lampuKotak(b, p, v3(e * .3, .3, 1), .28, .125, .022, 'head', W, 3.4, 12); b.part(40); b.lens(q, v3(e * .3, 0, 1), .045, .014, 'trim', C('#dfe5e6'), 8) } { const p = B.muka(0, .77, .0); t.box(-.32, .32, .762, .778, p.z - .02, p.z + .004, '#8d9396') } plat(b, 0, .56, B.muka(0, .56).z + .012, 1)
  wiper(b, B, [[.12, -.6], [.82, .1]]); spion(b, s, B, 1.5, 1.22, .13, .17, .085); gagang(b, B, [[.76, .94]]); sasis(t, s, .85, .64)
  // the box: smooth walls, bright edges, two doors with long bars, a small vent on the roof
  t.box(-w, w, y0, y1, z0, z1, '', 'paint'); for (const e of [-1, 1]) { for (const z of [z0, z1]) t.box(e * w - .022, e * w + .008 * e + .014, y0 - .01, y1 + .012, z - .018, z + .018, '#c4c8cb'); for (const y of [y0, y1]) t.box(e * w - .022, e * w + .008 * e + .014, y - .018, y + .018, z0, z1, '#c4c8cb'); t.box(e * .06 - .012, e * .06 + .012, y0 + .1, y1 - .08, z0 - .035, z0 - .015, '#8d9396'); t.box(e * .1 - .05, e * .1 + .05, 1.28, 1.31, z0 - .045, z0 - .02, '#26282a'); for (const y of [.95, 1.5, 2.05]) t.box(e * (w - .05) - .05, e * (w - .05) + .05, y - .025, y + .025, z0 - .016, z0 + .002, '#8d9396') }
  for (const y of [y0, y1]) t.box(-w, w, y - .018, y + .018, z0 - .02, z0 + .012, '#c4c8cb'); t.box(-.006, .006, y0 + .03, y1 - .03, z0 - .008, z0, '#17181a'); t.box(-.2, .2, y1, y1 + .06, -1.1, -.75, '#d9dcd8'); t.box(-w + .04, w - .04, y0 - .08, y0, z0 + .04, z1, '#26282a')
  for (const e of [1, -1]) { b.part(10); for (let i = 0; i < 8; i++) { const q = [i, i + 1].map(j => v3(e * .642, s.R + .38 * Math.sin(j / 8 * Math.PI), s.zf + .38 * Math.cos(j / 8 * Math.PI))), o = v3(e * .642, s.R, s.zf); if (e > 0) b.tri(o, q[1], q[0], 'trim', BLACK); else b.tri(o, q[0], q[1], 'trim', BLACK) } } // the inside of the wheel arches: no seats to be seen there
  return ekor(b, s, .56)
}
