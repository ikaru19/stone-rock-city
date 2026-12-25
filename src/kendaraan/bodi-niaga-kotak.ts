import * as THREE from 'three'
import type { Tukang } from '../dinas-bodi'
import type { Shell, Spec } from '../vehicles'
import { V3, v3 } from '../util'
import type { Mobil } from './jenis'
import { AMBER, Badan, C, CHROME, DARK, KUNING, LAMP, PLASTIC, RED, SEAL, W, X, Y, badan, bemper, gagang, lampuKotak, plat, sel, spion, wiper } from './bodi-niaga'
/* ------------------------------------------------------------------ *
 *  THE LITTLE BOX: a short slanting nose, a windscreen that goes on   *
 *  where the nose stops, small wheels, a sliding door on the left. As *
 *  Angkot it is blue, the door never shuts and two benches face each  *
 *  other; as Karib it belongs to a family and shuts.                  *
 * ------------------------------------------------------------------ */
type Bangun = NonNullable<Mobil['bangun']>
export const KOTAK: Spec = { L: 3.86, W: 1.57, H: 1.88, sill: .28, belt: 1.05, hood: .82, tail: 1.05, R: .29, zf: 1.1, zr: -.88, g: [-1.7, 1.4, -1.72, .96], win: [[1.22, .64], [.5, -.32], [-.46, -1.58]], gaps: [1.34, .56, -.38], bow: .06, rc: .2, rl: .17, rcb: .13, rlb: .13, roof: .87, lamp: [.1, .5], pillar: 'paint', arch: 'paint', van: true, grille: .3, door: .85, tyre: .16 }
/** Where the open door is. cabin.ts puts the bench and the step in the same place. */
const LUBANG: [number, number] = [.5, -.32]
const kotak = (angkot: boolean): Bangun => (b, s, t) => {
  const B = badan(b, s, {
    garis: [[.28, -.04, .06, .05], [.34, -.006, .015, .012], [.52, .002, 0, 0], [.55, .004, .03, .02], [.6, .004, .045, .022], [.76, .003, .1, .024], [.8, .001, .118, .026], [.93, -.006, .2, .032], [1.05, -.026, .3, .045]], atasRoda: 5,
    depan: [.5, .56], belakang: [.94], sudut: [[.2, .17], [.13, .12], [.13, .13], [.13, .11]], kaca: [.96, .93], sisi: [1.28, -1.62], cowl: C('#1a1b1d'), kubah: .04, lubang: angkot ? LUBANG : undefined,
    petak: q => {
      if (q.j === 0) return sel(PLASTIC); if ((q.t === 'F' || q.t === 'B' || q.t === 'C' || q.t === 'R') && q.j < 3) return q.j === 2 ? sel(SEAL) : sel(PLASTIC)
      if (q.t === 'F' && q.j === 4) return q.f < .5 ? undefined : q.f < .56 ? sel(DARK, .01) : sel(LAMP, .026, 'trim', C('#4b4f52')); if (q.t === 'C' && q.j === 4) return q.f < .1 ? sel(LAMP, .026, 'trim', C('#4b4f52')) : q.f < .8 ? sel(AMBER, .006, 'trim', DARK) : undefined
      if ((q.t === 'R' && q.f > .9 || q.t === 'B' && q.f > .94) && q.j > 3 && q.j < 7) return q.j === 4 ? sel(C('#e9e9e4'), -.008, 'trim', DARK) : q.j === 5 ? sel(AMBER, -.008, 'trim', DARK) : sel(RED, -.008, 'tail', DARK)
      return undefined
    },
  }), h = s.L / 2
  // nose: two four-cornered lamps that lie back with it, a slot for air, a big grey bumper
  for (const e of [1, -1]) { const p = B.muka(e * .5, .68, -.004); lampuKotak(b, p, v3(e * .14, .34, 1), .3, .135, .016, 'head', W, 6, 12) }
  for (const y of [.635, .72]) { const p = B.muka(0, y); t.box(-.27, .27, y - .013, y + .013, p.z - .03, p.z + .003, '#121314') } t.box(-.3, .3, .81, .822, B.muka(0, .816).z - .02, B.muka(0, .816).z + .004, '#17181a')
  bemper(b, B, .33, .53, .034, 1.5, C(angkot ? '#26292b' : '#3a3d40'), 'trim', .03); { const p = B.muka(0, .4); t.box(-.42, .42, .365, .425, p.z, p.z + .05, '#0f1011') } for (const e of [1, -1]) { const p = B.muka(e * .55, .4, .035); b.part(30); b.block(p, X, Y, .11, .05, .03, 'trim', C('#dfe5e6'), .9) }
  const warna = angkot ? KUNING : '#f0f0ec'; plat(b, 0, .47, B.muka(0, .47).z + .052, 1, warna)
  wiper(b, B, [[.1, -.6], [.82, .08]]); spion(b, s, B, 1.24, 1.2, .12, .15, .085); gagang(b, B, [[.72, .93], ...(angkot ? [] : [[-.28, .93] as [number, number]])])
  // tail: bumper, plate, a handle, a lamp up high, wiper
  { const z = -h + .02; t.box(-.72, .72, .33, .5, -h - .035, z + .04, '#2a2c2e'); for (const e of [1, -1]) { t.box(e * .7 - .04, e * .7 + .04, .33, .5, -h - .015, z + .14, '#2a2c2e'); b.part(20); b.block(v3(e * .56, .43, -h - .037), X.clone().negate(), Y, .12, .035, .012, 'tail', RED) } plat(b, 0, .68, -h + .008, -1, warna); t.box(-.17, .17, .775, .805, -h + .0, -h + .03, '#17181a'); b.part(20); b.block(v3(0, s.H - .13, -h + .13), X.clone().negate(), Y, .22, .024, .06, 'tail', RED) }
  for (const e of [1, -1]) { // drip rail, rail of the sliding door, sill
    let p = B.tiang(1.3, 1, .012); for (const z of [.9, .1, -.8, -1.6]) { const q = B.tiang(z, 1, .012); b.part(30); b.tube(v3(e * p.x, p.y + .004, p.z), v3(e * q.x, q.y + .004, q.z), .009, .009, 'paint', W, 4); p = q }
    if (e > 0) t.box(B.lebar(.985) - .012, B.lebar(.985) + .006, .975, .995, -1.66, -.42, '#1b1c1e'); t.box(Math.min(e * (s.W / 2 - .03), e * (s.W / 2 + .008)), Math.max(e * (s.W / 2 - .03), e * (s.W / 2 + .008)), .285, .345, -.5, .72, '#26282a')
  } b.part(20); b.lens(v3(-B.lebar(.72) - .001, .84, -1.42), v3(-1, 0, 0), .06, .004, 'trim', C('#8f9294'), 10)
  b.part(40); b.tube(v3(-.4, .33, -h + .5), v3(-.4, .3, -h - .03), .026, .03, 'trim', C('#8a8d8f'), 7); b.part(20); b.block(v3(0, s.sill + .01, 0), X, Y, .16, .05, s.L * .55, 'trim', C('#2c2d2f'))
  if (!angkot) for (const e of [1, -1]) for (const [z1, z0] of [[1.3, .58], [.54, -.36], [-.4, -.5]]) { b.part(20); b.block(v3(e * (B.lebar(.72) + .004), .73, (z0 + z1) / 2), v3(0, 0, -e), Y, z1 - z0, .045, .018, 'trim', C('#26282a')) } // rubber strip that has met many gateposts
  if (angkot) { rongga(b, B, s); pintuGeser(b, B, s); papanTrayek(t, s) } else { b.part(40); const p = B.layar(-.7, 1); b.tube(v3(p.x, p.y + .02, p.z - .08), v3(p.x, p.y + .3, p.z - .32), .006, .004, 'trim', DARK, 4) }
  return { head: v3(.5, .68, B.muka(.5, .68).z), tail: v3(s.W / 2 - .07, .72, -h + .06) }
}
export const bangunAngkot = kotak(true), bangunKarib = kotak(false)
/** What is behind the open door while nobody looks closely: a real space with a bench. cabin.ts knows these colours and takes it out when somebody comes near. */
function rongga(b: Shell, B: Badan, s: Spec) {
  const { k0, k1, i0, i1 } = B.tepi(), J = B.wall[0].length - 1, L: V3[] = []; for (let k = k0; k <= k1; k++) L.push(B.wall[k][1]); for (let j = 2; j <= J; j++) L.push(B.wall[k1][j]); for (let j = 0; j <= 5; j++) L.push(B.atas[i1][j]); for (let i = i1 - 1; i >= i0; i--) L.push(B.atas[i][5]); for (let j = 4; j >= 0; j--) L.push(B.atas[i0][j]); for (let j = J; j >= 2; j--) L.push(B.wall[k0][j])
  const x = -.28, D = L.map(q => v3(x, q.y, q.z)), m = v3(x, .95, .09), n = L.length, lin = C('#6d6257'), Z = v3(0, 0, -1); b.part(20); for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(L[i], L[k], D[k], D[i], 'trim', i < k1 - k0 ? C('#3b3a38') : lin); b.tri(D[i], D[k], m, 'trim', C('#4a4540')) }
  const jok = C('#7b2f35'); for (const [px, py, w, h, d, c] of [[-.12, .62, .8, .12, .3, jok], [-.235, .92, .8, .5, .08, jok], [-.14, .46, .78, .2, .24, DARK]] as [number, number, number, number, number, THREE.Color][]) { b.part(20); b.block(v3(px, py, .09), Z, Y, w, h, d, 'trim', c) } b.part(40); b.tube(v3(.56, .62, .43), v3(.6, 1.5, .4), .014, .014, 'trim', CHROME, 6)
  b.part(20); b.block(v3(s.W / 2 - .025, s.sill + .04, .09), Z, Y, .76, .045, .12, 'trim', C('#4a4d50'))
}
/** The sliding door, pushed back against the flank, where it has been since the day it was bought. */
function pintuGeser(b: Shell, B: Badan, s: Spec) {
  const z0 = -.42, z1 = -1.3, w = s.W / 2, a = w - .012, c = w + .026, Q = (y: number, z: number, x: number) => v3(x, y, z), g = (y: number, z: number, d: number) => { const p = B.tiang(z, (y - s.belt - .012) / (B.yr(z) - s.belt - .012), .0); return v3(p.x + d, y, z) }
  // lower half in one piece, upper half as a frame around its own window
  b.part(20); b.loft([[.36, z0], [.36, z1], [1.03, z1], [1.03, z0]].map(([y, z]) => [Q(y, z, a), Q(y, z, c)]).reduce<V3[][]>((o, [p, q]) => { o[0].push(p); o[1].push(q); return o }, [[], []]), 'paint', W)
  const pal = (y0: number, y1: number, za: number, zb: number, m: 'paint' | 'glass' | 'trim', d0: number, d1: number, col = W) => { b.part(20); const o = [[y0, za], [y0, zb], [y1, zb], [y1, za]]; b.loft([d0, d1].map(d => o.map(([y, z]) => g(y, z, d))), m, col) }
  pal(1.03, 1.1, z0, z1, 'paint', -.01, .026); pal(1.62, 1.7, z0, z1, 'paint', -.01, .026); pal(1.1, 1.62, z0, z0 - .07, 'paint', -.01, .026); pal(1.1, 1.62, z1 + .07, z1, 'paint', -.01, .026); pal(1.1, 1.62, z0 - .07, z1 + .07, 'glass', -.004, .014)
  b.part(30); b.block(v3(c + .004, .93, z1 + .16), v3(0, 0, -1), Y, .15, .028, .02, 'trim', DARK, .85)
}
/** A board on the roof with the letters of the route; they stand in the picture on the paint. */
function papanTrayek(t: Tukang, s: Spec) { const y = s.H + .0, z = .72; t.box(-.42, .42, y, y + .17, z - .05, z + .05, '', 'paint'); for (const e of [-1, 1]) t.box(e * .3 - .02, e * .3 + .02, y - .05, y, z - .03, z + .03, '#26282a') }
