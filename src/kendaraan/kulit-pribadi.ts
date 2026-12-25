import * as THREE from 'three'
import type { Spec } from '../vehicles'
import { Cat, tulis } from '../dinas-bodi'
import { Rng } from '../util'
import { hematGambar } from '../engine/hemat'
/* ------------------------------------------------------------------ *
 *  WHAT THE YEARS LEFT on the cars of the people: road dust along the *
 *  sills, mud behind the wheels, rust where the paint gave up, and    *
 *  the stripes somebody once paid extra for. The paint of the car     *
 *  colours what is white here.                                        *
 * ------------------------------------------------------------------ */
type Usia = { /** dust, 0 to 1 */ debu: number; /** rust spots a side */ karat?: number; /** mud, 0 to 1 */ lumpur?: number; seed: number; /** stripes and words, under the dirt */ lukis?(p: Cat, s: Spec): void }
const usang = (o: Usia) => (s: Spec) => {
  const p = new Cat(s, '#ffffff'), c = p.c, r = new Rng(o.seed), H = p.H, y = (top: number, m: number) => top + (1 - m / H) * 256; o.lukis?.(p, s)
  const kabut = (x: number, top: number, w: number, tinggi: number, a: number) => { const g = c.createLinearGradient(0, y(top, s.sill + tinggi), 0, y(top, s.sill)); g.addColorStop(0, 'rgba(146,126,98,0)'); g.addColorStop(.55, `rgba(146,126,98,${a * .3})`); g.addColorStop(1, `rgba(132,112,84,${a})`); c.fillStyle = g; c.fillRect(x, y(top, s.sill + tinggi), w, y(top, 0) - y(top, s.sill + tinggi)) }
  for (const top of [768, 512]) kabut(0, top, 1024, .4, .62 * o.debu); kabut(0, 0, 512, .3, .5 * o.debu); kabut(512, 0, 512, .62, .7 * o.debu) // the tail drives in its own dust
  { const g = c.createLinearGradient(0, 256, 0, 512); for (const [q, a] of [[0, .26], [.16, .1], [.5, .16], [.84, .1], [1, .26]]) g.addColorStop(q, `rgba(150,140,120,${a * o.debu})`); c.fillStyle = g; c.fillRect(0, 256, 1024, 256) }
  p.both(0, 0, (c, sisi) => { // splashes behind the wheels, thrown up and back
    for (const z of [s.zf, s.zr]) { const n = Math.round(60 * (o.lumpur ?? o.debu * .5)); for (let i = 0; i < n; i++) { const a = r.next(), d = s.R + .06 + a * a * .42, t = r.range(-.25, 1.15), e = r.range(.006, .03) * (1 - a * .6); c.fillStyle = `rgba(${108 + r.int(-10, 14)},${84 + r.int(-8, 10)},${56 + r.int(-8, 8)},${(.75 - a * .5) * Math.min(1, .5 + (o.lumpur ?? 0))})`; const Z = z - Math.cos(t) * d, Yy = s.R + Math.sin(t) * d; c.beginPath(); c.ellipse(-Z * sisi, -Yy, e * 1.7, e, 0, 0, 7); c.fill() } }
    for (let i = 0; i < (o.karat ?? 0); i++) { const depan = r.chance(.5), roda = r.chance(.6), z = roda ? (depan ? s.zf : s.zr) : r.range(s.zr + .5, s.zf - .5), t = r.range(.25, 2.9), d = s.R + .1, Z = roda ? z + Math.cos(t) * d : z, Yy = roda ? s.R + Math.sin(t) * d : s.sill + r.range(.06, .13), e = r.range(.012, .034); for (let k = 0; k < 6; k++) { c.fillStyle = `rgba(${r.int(98, 132)},${r.int(48, 66)},${r.int(24, 38)},${r.range(.45, .85)})`; c.beginPath(); c.ellipse(-Z * sisi + r.range(-e, e) * 1.3, -Yy + r.range(-e, e), e * r.range(.3, .8), e * r.range(.25, .7), r.next() * 3, 0, 7); c.fill() } c.fillStyle = 'rgba(122,70,36,.2)'; c.fillRect(-Z * sisi - e * .4, -Yy, e * .8, r.range(.05, .14)) }
  })
  const e = document.createElement('canvas'); e.width = e.height = 512; const q = e.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(p.e, 0, 0, 512, 512); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return hematGambar(t)
}
export const KULIT_PRIBADI: Record<string, (s: Spec) => THREE.Texture> = {
  /** half of it grey, three lines that run up to the tail, and on the cover of the spare wheel what it is for */
  mpv: usang({ debu: .8, karat: 9, seed: 11, lukis: (p, s) => {
    p.band(-3, 3, 0, .57, '#8b9398'); p.endBand(false, 0, .57, '#8b9398'); p.endBand(true, 0, .57, '#8b9398'); for (const [z, y] of [[.86, .74], [.35, .772], [-.2, .804]]) p.band(-s.L / 2, z, y, y + .018, '#5b6a78', .03)
    p.end(true, .14, .87, c => { tulis(c, 'ARISAN', 0, -.02, .1, '#4a5a68', .36); tulis(c, 'giliran siapa?', 0, .07, .045, '#4a5a68', .34, 700) })
  } }),
  reborn: usang({ debu: .4, seed: 23 }), gt: usang({ debu: .5, seed: 31, lukis: p => p.end(true, -.42, .5, c => tulis(c, 'MASIH NYICIL', 0, 0, .045, '#5d6468', .34, 800)) }),
  hatch: usang({ debu: .45, seed: 47 }), suv: usang({ debu: .3, seed: 53 }), jip: usang({ debu: 1, lumpur: 1, karat: 3, seed: 61 }),
}
