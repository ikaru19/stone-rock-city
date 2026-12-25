import { clamp, lerp, smooth } from '../util'
import { Frame, XY } from './mould'
import { Brush, Cloth, LIT, blend, fan, flesh, hex, rgb, tone } from './brush'
import { F, Marks, flat, pelvis } from './body'

/* ---- skin, faces and hands: painted the same way for everybody, steered by numbers ---- */
export type FaceLook = {
  skin: string; hair: string; brow: string; browW: number; /** brow raised, cm */ browY?: number; /** inner end up or down */ browIn?: number; /** middle up */ arch?: number; open?: number; iris?: string; lash?: number; lip: string; age?: number; stubble?: number; blush?: number; smile?: number; bags?: number
  tache?: 'walrus' | 'thin' | 'fuzz' | ''; goatee?: number; burn?: number; frame?: 'hood' | 'none'; liner?: number; mole?: boolean; /** strength of the dark planes */ soft?: number; /** dark under the cheekbones */ gaunt?: number; grey?: number; /** a smile that shows teeth, 0..1 */ teeth?: number; /** false = no upright lines between the brows */ frown?: boolean
}
export function paintFace(b: Brush, L: Marks, o: FaceLook) {
  const K = o.skin, T = (t: number) => flesh(K, t), red = blend(K, '#c9432f', .5), X = (k: string, s = 1): XY => { const [x, y] = flat(L[k]); return [x * s, y] }, P = (s: number, ...k: string[]) => k.flatMap(n => X(n, s)), { age = 0, smile = 0, open = 1, soft = 1, gaunt = 0 } = o
  const planes = (a: number) => {
    for (const s of [1, -1]) {
      const p = (t: number, k: number, ...q: string[]) => b.poly(P(s, ...q), T(t), Math.min(1, k * a * (t < 0 ? soft : 1)))
      // the head turns away: sides, jaw and temples go down; cheekbone, brow, nose and chin catch the light
      p(-.28, .7, 'b3', 't1', 'k3', 'k5', 'a4', 'a5', 't2', 'h3', 't3'); p(-.42, .62, 'c0', 'c1', 'a1', 'a3', 'a4', 'c00'); p(-.3, .4 + gaunt * .5, 'k2', 'k3', 'k5', 'a3', 'm1', 'k4'); p(-.2, .35, 'a1', 'a2', 'm1', 'a3')
      p(-.52, .85, 'b1', 'b2', 'b3', 'e4', 'e3', 'e2', 'e1', 'n7'); p(-.24, .5, 'e1', 'e6', 'e5', 'e4', 'k2', 'k1', 'n5'); p(.34, .8, 'k1', 'k2', 'k3', 'k4'); p(-.4, .85, 'n7', 'n6', 'n4', 'n3', 'n5', 'e1')
      p(-.66, .85, 'c7', 'c8', 'n4', 'n3', 'n2'); p(-.2, .5, 'c6', 'c7', 'n2', 'n1', 'm2', 'm4'); p(.26, .75, 'c12', 'c13', 'f1', 'b2', 'b1'); p(-.18, .4, 'b2', 'f1', 't3', 't1', 'b3'); p(.22, .7, 'c1', 'c2', 'a2', 'a1'); p(-.46, .75, 'c3', 'c4', 'm3', 'm5'); p(-.24, .4, 'm5', 'm3', 'm2', 'm1')
    }
  }
  b.on(F.face, K, () => {
    b.wash(9, -14, 0, 14, 21, [T(.14), T(-.12), red], 5, .22); planes(.1); b.wet(9, () => planes(.92))
    // blood under the skin: cheeks, nose, ears, eyelids
    b.soft(0, X('c8')[1] + .4, 2.6, 2.2, red, .3); for (const s of [1, -1]) { b.soft(s * 5.4, X('k1')[1] - .5, 3.6, 2.6, red, .24 + (o.blush ?? 0)); b.soft(s * 11, 11, 3, 4, red, .2) }
    if (o.stubble) { b.wet(8, () => { const c = blend('#2f3038', K, .25), k = o.stubble!; for (const s of [1, -1]) { b.poly(P(s, 'c0', 'c1', 'c2', 'c3', 'c4', 'm3', 'm2', 'm1', 'k5', 'a5', 'a4', 'a3', 'c00'), c, k); b.poly(P(s, 'c6', 'c7', 'n2', 'n1', 'm1', 'm2', 'm4'), c, k * .9) } }) }
    for (const s of [1, -1]) {
      const [n1x, n1y] = X('n1', s), [m2x, m2y] = X('m2', s), [n3x, n3y] = X('n3', s), [k1x, k1y] = X('k1', s)
      // fold from the nose to the corner of the mouth, wing of the nose, nostril
      const f = age * .55 + smile * .3; if (f) { b.haze([n3x, n3y + .5, n1x + s * .2, n1y, m2x + s * .9, m2y + .5, m2x + s * .9, m2y - 1.1], 1.3, T(-.55), .5 * f); b.mark([n3x + s * .1, n3y + .3, n1x + s * .2, n1y + .1, m2x + s * .95, m2y + .3], .34, T(-.62), .75 * f); b.haze([n1x + s * 1, n1y + .4, m2x + s * 1.7, m2y + .7], 1.2, T(.4), .4 * f) }
      b.mark([n3x - s * .2, n3y + .9, n3x + s * .3, n3y + .1, n3x - s * .5, n3y - .75], .5, T(-.6), .75); const [nx, ny] = X('n2', s); b.oval(nx * .6, ny + .36, .68, .32, '#2a100c', .85, s * .35); b.soft(n3x - s * .4, n3y + .3, .6, .5, T(.4), .5)
      if (age > .3) { b.haze([k1x - s * 1.4, k1y + 1.4, k1x + s * .2, k1y + .7, k1x + s * 2.2, k1y + 1.3], .9, T(-.5), age * .55); const [ex, ey] = X('e4', s); for (const q of [-.9, 0, .9]) b.mark([ex + s * .6, ey + q * .5, ex + s * 2, ey + q * 1.2], .2, T(-.55), age * .5) }
      eye(s)
      // brow: one confident shape, thick near the nose, with a few hairs inside it
      const [x1, y1] = X('b1', s), [x2, y2] = X('b2', s), [x3, y3] = X('b3', s), W = o.browW, up = o.browY ?? 0, dn = o.browIn ?? 0, ar = o.arch ?? 0, B = [x1 - s * .1, y1 + .05 + dn + up, x1 + s * 1.3, y1 + .4 + dn * .5 + up + ar * .4, x2 + s * .6, y2 + .25 + up + ar, x3 + s * .5, y3 - .1 + up]
      b.haze(B.map((v, i) => (i % 2 ? v - .25 : v)), W * 1.3, T(-.7), .4); b.mark(B, W, o.brow, .96, .07, .6); b.mark(B.map((v, i) => (i % 2 ? v + W * .16 : v)), W * .3, o.grey ? blend(o.brow, '#b9b4ae', o.grey) : tone(o.brow, .22), .55, .2, .5); for (let i = 0; i < 4; i++) { const t = .06 + i * .13, q = (k: number) => lerp(lerp(B[0 + k], B[2 + k], clamp(t * 2.4)), B[4 + k], clamp(t * 2.4 - 1)); b.mark([q(0), q(1) - W * .34, q(0) + s * .5, q(1) + W * .4], .16, tone(o.brow, i % 2 ? .25 : -.4), .6) }
      if (o.burn) { const [hx, hy] = X('h3', s), [tx, ty] = X('t2', s), e = ty - o.burn; b.poly([hx + s * 3, hy + 2.5, hx - s * .4, hy + 2, hx - s * .9, hy - .6, tx - s * 1.8, lerp(ty, e, .5), tx - s * 1.2, e + .2, tx + s * .5, e, tx + s * 1.3, ty - .4, tx + s * 4.6, ty + 1.8], o.hair, .92); b.haze([tx - s * 1.9, ty + 1.5, tx - s * 1.8, lerp(ty, e, .5), tx - s * 1, e], 1.1, o.hair, .5); for (let i = 0; i < 9; i++) { const y = lerp(hy + 1.5, e + .7, i / 8); b.mark([tx + s * .6, y + .8, tx - s * b.r.range(.6, 1.5), y - .5], .24, tone(o.hair, i % 2 ? .24 : -.4), .6) } }
    }
    if (o.frame !== 'hood') { // hairline: strands run into the forehead, so the hair never looks like a cap
      const e = ['c14', 'h1', 'h2', 'h3'].map(k => X(k)); for (const s of [1, -1]) { b.poly([...e.map(([x, y]) => [s * x, y] as XY).flat(), ...e.map(([x, y]) => [s * (x + .6), y + 4] as XY).reverse().flat()], o.hair, .95); b.haze(e.flatMap(([x, y]) => [s * x, y + .1]), 1.9, o.hair, .55); for (let i = 0; i < 22; i++) { const t = (i / 21) * 2.99, k = Math.floor(t), x = lerp(e[k][0], e[Math.min(3, k + 1)][0], t - k), y = lerp(e[k][1], e[Math.min(3, k + 1)][1], t - k); b.mark([s * (x + .2), y + 1.4, s * x, y - b.r.range(.3, 1.2)], .34, i % 4 ? o.hair : tone(o.hair, .2), .6, 0, .9) } }
    }
    // ridge of the nose, mouth, chin
    const [, y9] = X('c9'), [, y5] = X('c5'), [, y4] = X('c4'), [, y3] = X('c3'), [mx, my] = X('m2'); b.haze([0, X('c11')[1], .05, X('c10')[1], 0, y9 + .3], .9, T(.5), .55); b.soft(-.15, y9 + .1, 1, .75, T(.7), .7); b.haze([-1.2, X('c7')[1] - .1, 0, X('c7')[1] - .4, 1.2, X('c7')[1] - .1], 1, T(-.62), .6)
    if (soft < .6) { b.soft(0, lerp(y5, X('c7')[1], .55), 3, 1, T(.4), .6); b.soft(0, X('c2')[1] + .3, 2.4, 1.5, T(.35), .5) }
    const lip = o.lip; b.poly([-mx, my, -1.1, y5 + 1.1, -.45, y5 + .86, 0, y5 + .95, .45, y5 + .86, 1.1, y5 + 1.1, mx, my, 0, y5 - .1], tone(lip, soft < .6 ? -.06 : -.2), .92); b.poly([-mx, my, 0, y5, mx, my, 1.7, y4 - .6, 0, y4 - .95, -1.7, y4 - .6], tone(lip, .06), .88); b.soft(.1, y4 - .1, 1.3, .42, tone(lip, .6), .7)
    b.mark([-mx - .35, my + .14, -mx * .5, lerp(y5, my, .22) - .02, 0, y5 + .06, mx * .5, lerp(y5, my, .22) - .02, mx + .35, my + .14], soft < .6 ? .32 : .44, blend(T(-.82), '#380b0b', .5), .95, .12, .12); for (const s of [1, -1]) b.soft(s * (mx + .3), my, .8, .7, T(-.62), .45 * soft + .1); b.haze([-1.8, y3 + .1, 0, y3 - .2, 1.8, y3 + .1], 1, T(-.52), .6 * soft)
    if (o.teeth) { const k = o.teeth, w = mx * .86, d = blend(T(-.82), '#380b0b', .6); b.poly([-w - .3, my + .1, -w * .5, y5 + .1, 0, y5 + .2, w * .5, y5 + .1, w + .3, my + .1, w * .6, y5 - .75 * k, 0, y5 - 1.05 * k, -w * .6, y5 - .75 * k], d); b.poly([-w, my, -w * .5, y5 + .04, 0, y5 + .1, w * .5, y5 + .04, w, my, w * .62, y5 - .5 * k, 0, y5 - .72 * k, -w * .62, y5 - .5 * k], '#fbf6ea'); for (const x of [-1.5, -.75, 0, .75, 1.5]) b.seam([x, y5 + .02, x, y5 - .6 * k], '#c9c0ae', .07, .6) }
    if (age > .4) for (let i = 0; i < 3; i++) { const y = X('c13')[1] - 1.7 + i * 1.15; b.haze([-4.2 + i * .2, y + .1, -1.7, y + .35, 0, y + .12, 1.9, y + .38, 4 - i * .2, y], .5, T(-.5), age * .5); b.mark([-3.9, y + .5, 0, y + .5, 3.9, y + .45], .3, T(.35), age * .3) } if (age > .5 && o.frown !== false) for (const s of [1, -1]) b.mark([s * .55, X('c12')[1] + 1, s * .75, X('c12')[1] - .5], .3, T(-.62), age * .7)
    const [, y6] = X('c6'), [, y7] = X('c7'), ty = (y6 + y7) / 2 + .15
    if (o.tache === 'walrus') { b.poly([-.2, y7 - .1, -2.6, y7 - .1, -mx - 1.4, y5 + .4, -mx - 1.2, y5 - 1, -mx + .1, y5 + .3, 0, y5 + .7, mx - .1, y5 + .3, mx + 1.2, y5 - 1, mx + 1.4, y5 + .4, 2.6, y7 - .1, .2, y7 - .1], o.hair, 1); for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, x = b.r.range(.2, 3.2); b.mark([s * x, y7 - .2, s * (x + .8), y5 + .2], .26, i % 3 ? tone(o.hair, .35) : tone(o.hair, -.45), .7) } }
    if (o.tache === 'thin') { b.mark([-mx - .2, y5 + .8, -1.4, ty, 0, ty + .12, 1.4, ty, mx + .2, y5 + .8], .85, o.hair, .9, .3, .3); b.mark([-mx, y5 + 1, 0, ty + .32, mx, y5 + 1], .2, tone(o.hair, .3), .5) } if (o.tache === 'fuzz') for (const s of [1, -1]) b.haze([s * .5, ty - .1, s * 1.6, ty - .1, s * (mx + .1), y5 + .7], .55, o.hair, .5)
    if (o.goatee) { b.soft(0, X('c2')[1] + .2, 2.1, 1.6, o.hair, o.goatee); for (let i = 0; i < 9; i++) { const x = b.r.range(-1.3, 1.3); b.mark([x, X('c2')[1] + 1, x * 1.1, X('c2')[1] - 1], .24, o.hair, o.goatee) } } if (o.mole) b.oval(4.1, 5.9, .26, .26, T(-.75), .9)
    b.fade(-15, .4, 15, -2.7, T(-.5), 0, .5 * soft)
  })
  /** Eyes: warm white, big dark iris, a heavy upper lash line and a lid with its own fold. That is what still reads from across the street. */
  function eye(s: number) {
    const [ix, iy] = X('e1', s), [ox, oy] = X('e4', s), [, uy] = X('e2', s), [, ly] = X('e6', s), top = lerp(iy, uy, open) + .1, low = lerp(iy, ly, .85), mx = (ix + ox) / 2, A = [ix, iy, lerp(ix, ox, .28), top - .05, lerp(ix, ox, .66), top + .1, ox, oy, lerp(ix, ox, .72), low + .06, lerp(ix, ox, .3), low - .02]
    // upper lid, a plane of its own
    b.poly([ix - s * .2, iy, lerp(ix, ox, .25), uy + .75, lerp(ix, ox, .7), uy + .8, ox + s * .6, oy + .2, lerp(ix, ox, .6), oy], T(-.08), .85); b.haze([lerp(ix, ox, .1), uy + .2, mx, uy + .55, lerp(ix, ox, .9), uy + .2], .6, T(.3), .5); b.poly(A, '#efe5d6')
    b.clip(A, () => { const cx = mx - s * .02, cy = lerp(low, top, .58), R = .98 * Math.min(1.1, .6 + (uy - ly) * .22); b.soft(ox, oy, 1.1, .8, '#8d6a58', .55); b.soft(ix, iy, .9, .7, red, .7); b.oval(cx, cy, R, R, '#140a07'); b.oval(cx, cy, R * .82, R * .82, o.iris ?? '#432616'); b.oval(cx, cy - R * .3, R * .6, R * .42, tone(o.iris ?? '#432616', .32), .75); b.oval(cx, cy, R * .42, R * .42, '#040202'); b.fade(-9, top + .1, 9, top - .62, '#1c0f0c', .85, 0) })
    b.oval(mx - .36, lerp(low, top, .74), .25, .22, '#fffaf0', .98); const w = o.lash ?? .4, g = o.liner ?? 0; b.mark([ix - s * .15, iy - .05, lerp(ix, ox, .3), top + .02, lerp(ix, ox, .68), top + .12, ox + s * (.25 + g * .8), oy + g * .45], w, '#120806', 1, .2, .28); if (g) b.mark([lerp(ix, ox, .55), low - .02, ox - s * .1, oy - .12, ox + s * .5, oy + .12], .24, '#2a130d', .7, .5, .2)
    b.mark([lerp(ix, ox, .12), lerp(iy, low, .8), mx, low - .08, ox, oy - .1], .18, T(-.7), .75); b.mark([ix + s * .1, uy + .45, lerp(ix, ox, .35), uy + .92, lerp(ix, ox, .72), uy + .88, ox + s * .6, oy + .7], .28, T(-.64), .8); if (o.bags) { b.haze([ix + s * .3, low - .6, mx, low - 1.15, ox - s * .1, low - .55], .7, T(-.55), o.bags * .8); b.mark([ix + s * .5, low - .3, mx, low - .75, ox - s * .4, low - .3], .34, T(.3), o.bags * .5) }
  }
}
export function paintSkin(b: Brush, K: string, o: { nail?: string; neck?: string; /** riding gloves without fingertips */ glove?: string } = {}) {
  const T = (t: number) => flesh(K, t); b.on(F.ear, T(-.12), () => { b.poly([.7, 12.9, -1.5, 13.9, -2.4, 11.4, -.7, 8.3, .3, 8.5], blend(K, '#c4553c', .22)); b.mark([.4, 12.4, -1.2, 13.2, -1.9, 11.4, -.7, 9.2], .5, T(.25), .7); b.oval(-.5, 11, .75, 1.3, T(-.6), .85); b.oval(-.1, 9.2, .5, .6, T(.12), .6) })
  b.on(F.neck, K, () => { b.fade(-10, 0, 10, 12, T(-.55), 0, .75); b.fade(-10, 0, 10, 3, T(-.4), .5, 0); for (const s of [1, -1]) b.haze([s * 3.4, 8, s * 2, 4, s * .6, 0], 1, T(-.45), .5); if (o.neck) b.fade(-10, 0, 10, 12, o.neck, .2, .5) })
  // back of the hand: tendons, knuckles, gaps between the fingers, nails
  for (const back of [true, false]) b.on(back ? F.back : F.palm, back ? K : blend(T(.16), '#d98a70', .25), () => {
    b.wash(4, -5, -20, 6, 0, [T(.16), T(-.14)], 4, .3); b.fade(-6, 1, 7, -4, T(-.4), .4, 0); if (back) { b.fade(-6, -4.6, 7, -8.4, T(.35), 0, .45); for (const z of [3.45, 1.25, -.98, -3.08]) { b.haze([z, -1.6, z, -6], .9, T(.35), .4); b.haze([z + 1.1, -2.6, z + 1.1, -7], .9, T(-.45), .4); b.soft(z, -7.5, 1.1, .8, blend(T(-.3), '#b5503a', .4), .55); b.soft(z, -6.9, .9, .6, T(.6), .7) } }
    for (const [z, L] of [[2.35, 15.5], [.14, 16], [-2.03, 15]]) b.haze([z, -6.8, z * .98, -L - 1.5], .55, T(-.62), .85); for (const [z, L] of [[3.4, 7.2], [1.2, 8.1], [-1, 7.5], [-3, 5.9]]) { for (const t of [.45, .8]) { b.haze([z - .8, -7.5 - L * t, z + .8, -7.5 - L * t], .5, T(-.45), .5); b.soft(z, -7 - L * t, .8, .5, T(.35), .4) } if (back) b.oval(z, -7.6 - L * .95, .55, .66, o.nail ?? T(.5), .9) } b.fade(-6, -13, 7, -21, T(-.35), 0, .4)
    if (o.glove) { const g = o.glove; b.box(-6, -12.4, 7, 1, g); b.wash(4, -6, -12, 7, 1, [tone(g, .3), tone(g, -.4)], 3, .5); if (back) { b.box(-4.2, -6.4, 4.6, -3, tone(g, .22)); for (const z of [3.45, 1.25, -.98, -3.08]) b.oval(z, -7.6, .9, .8, tone(g, .34)) } for (const z of [2.35, .14, -2.03]) b.haze([z, -7, z, -12.6], .6, tone(g, -.7), .9); b.seam([-6, -12.4, 7, -12.4], tone(g, .5), .35, .8); b.box(-6, -1.4, 7, 1, tone(g, -.3)) }
  })
}
/** Trunk of a garment: colour patches, print, then folds and light, then sewn details. */
export function paintTop(b: Brush, c: string, cl: Cloth, o: { k?: number; under?: () => void; over?: () => void; belly?: number; light?: number; seam?: boolean; low?: number } = {}) {
  const T = (t: number) => tone(c, t), lo = o.low ?? 76; b.on(F.torso, c, () => {
    b.wash(12, -58, 76, 58, 154, [T(.2), T(-.18), blend(c, '#ffb070', .22), blend(c, '#5a6aa8', .2)], 17, .3); o.under?.(); b.dabs(46, -58, 76, 58, 154, [T(.24), T(-.26), T(.1)], 15, 2.6, .13, 1.35)
    b.fade(-58, 106, 58, lo, T(-.6), 0, .5); b.fade(-58, 154, 58, 126, LIT, o.light ?? .3, 0); b.drape(cl, o.k ?? 1, c)
    for (const s of [1, -1]) { b.soft(s * 30.5, 118, 7, 26, T(-.72), .5); b.soft(s * 30.5, 133, 6, 8, T(-.85), .62); b.soft(s * 13, 131, 9, 6, LIT, .2); b.soft(s * 45, 135, 9, 6, LIT, .22) }
    if (o.belly) { b.soft(0, o.belly + 5, 18, 11, LIT, .3); b.fade(-30, o.belly - 3, 30, o.belly - 15, T(-.7), 0, .7) }
    if (o.seam !== false) for (const s of [1, -1]) b.seam([s * 30.3, 76, s * 30.3, 130], T(-.62), .5, .5); o.over?.()
  })
}
/** Sleeve; below `hem` the arm is bare. */
export function paintArm(b: Brush, c: string, cl: Cloth, o: { k?: number; hem?: number; skin?: string; cuff?: string; cuffAt?: number; under?: () => void; over?: () => void; strong?: number } = {}) {
  const T = (t: number) => tone(c, t), hem = o.hem ?? 0; b.on(F.arm, c, () => {
    b.wash(7, -17, 84, 17, 148, [T(.2), T(-.18), blend(c, '#ffb070', .2), blend(c, '#5a6aa8', .2)], 13, .3); o.under?.(); b.dabs(24, -17, 84, 17, 148, [T(.22), T(-.24)], 12, 2.2, .14, 1.5); b.soft(0, 141, 12, 9, LIT, .3); b.fade(-17, 112, 17, 84, T(-.55), 0, .3); b.drape(cl, o.k ?? 1, c)
    for (const s of [1, -1]) b.fade(s * 17, 0, s * 9, 148, T(-.7), .6, 0, true); b.seam([-17, 141, -8, 144.6, 0, 145.2, 8, 144.6, 17, 141], T(-.6), .55, .7); b.seam([-17, 140, -8, 143.6, 0, 144.2, 8, 143.6, 17, 140], T(.4), .4, .35)
    if (o.cuff) { const y = o.cuffAt ?? 90; b.box(-17, 84, 17, y, o.cuff); for (let x = -16; x < 17; x += 1.7) b.seam([x, 84, x, y], tone(o.cuff, -.5), .5, .45); b.fade(-17, y, 17, y - 2.4, tone(o.cuff, -.7), .7, 0); for (const s of [1, -1]) b.fade(s * 17, 84, s * 9, y, tone(o.cuff, -.7), .6, 0, true) }
    if (o.skin) {
      const S = (t: number) => flesh(o.skin!, t), g = o.strong ?? .5; b.box(-17, 82, 17, hem, o.skin); b.wash(6, -17, 84, 17, hem, [S(.18), S(-.2), blend(o.skin, '#c4452c', .3)], 8, .3); b.soft(-5, 104, 4.4, 9, S(.42), .5); b.soft(8.5, 104, 4, 9, S(.24), .3); b.haze([-1.6, 112, -.6, 102, -2.4, 91], 2.2, S(-.5), .5 * g + .2); b.haze([-10.6, 112, -9.6, 104, -8.4, 93], 2, S(-.5), .35 * g + .15); for (const s of [1, -1]) b.fade(s * 17, 82, s * 9, hem, S(-.6), .65, 0, true)
      b.haze([-13, 113.4, -8.5, 111.4, -4, 113.4], 1.4, S(-.55), .6); b.soft(8.5, 112.6, 3.2, 2.6, S(-.42), .5); b.soft(8.5, 113.4, 2, 1.4, S(.35), .5); b.fade(-17, hem, 17, hem - 5.5, S(-.8), .9, 0); b.fade(-17, 89, 17, 84, S(-.3), 0, .4)
    }
    if (hem) { b.seam([-17, hem + 2.2, 17, hem + 2.2], T(-.5), .45, .6); b.box(-17, hem - .1, 17, hem + .5, T(-.55)) } o.over?.()
  })
}
/** One trouser leg, front in the middle: the folds do the work, wear and dust tell the story. */
export function paintTrousers(b: Brush, c: string, cl: Cloth, o: { denim?: boolean; wear?: number; dust?: number; crease?: boolean; stripe?: string; patch?: boolean; k?: number; /** a pattern in the cloth, below the folds */ under?: () => void; over?: () => void } = {}) {
  const T = (t: number) => tone(c, t), wear = o.wear ?? .5, thread = o.denim ? '#c98f4c' : T(.28); b.on(F.leg, c, () => {
    b.wash(10, -27, 2, 27, 94, [T(.2), T(-.2), blend(c, '#5a6aa8', .22), blend(c, '#ffb070', .14)], 15, .32); if (o.denim) b.dabs(60, -27, 2, 27, 94, [T(.4), T(-.3)], 10, .7, .16, 1.57); else b.dabs(26, -27, 2, 27, 94, [T(.18), T(-.2)], 13, 2.4, .13, 1.55); o.under?.()
    // sun-bleached and rubbed where a leg rubs
    b.soft(-1, 67, 9.5, 17, T(.62), .62 * wear); b.soft(0, 51, 7, 6, T(.8), .7 * wear); b.soft(0, 30, 6, 12, T(.45), .3 * wear); b.soft(27, 78, 9, 9, T(.5), .35 * wear); b.soft(-27, 78, 9, 9, T(.5), .35 * wear); b.fade(-27, 40, 27, 2, T(-.5), 0, .28); b.drape(cl, o.k ?? 1, c, 1 + wear * .3)
    b.fade(-27, 94, 27, 80, T(-.6), .6, 0); b.fade(27, 0, 27 - 9, 0, T(-.6), .3, 0, true); b.fade(-27, 0, -18, 0, T(-.6), .3, 0, true); b.soft(14, 60, 5.5, 34, T(-.65), .5); b.soft(14, 26, 4, 22, T(-.6), .3)
    if (o.crease) { b.seam([-.4, 82, -.4, 8], T(.45), .8, .6); b.seam([.7, 82, .7, 8], T(-.45), .7, .45) }
    if (o.stripe) { b.box(-15.6, 0, -11.6, 94, o.stripe, .95); b.fade(-15.6, 0, -11.6, 60, T(-.6), .4, 0) } else { b.seam([-13.5, 94, -13.5, 2], T(-.65), .9, .7); b.seam([-12.4, 94, -12.4, 2], thread, .4, .7, o.denim ? 1.1 : 0) } b.seam([13.5, 94, 13.5, 2], T(-.6), .8, .5)
    if (o.patch) { b.poly([-4, 53, 3.4, 53.6, 4.2, 46, -3.6, 45.4], T(.6), .5); for (let i = 0; i < 12; i++) { const y = 46 + i * .6; b.mark([-3.4, y, 0, y - .2, 3.6, y + .1], .28, i % 3 ? '#efe6d2' : T(-.5), .6, .1, .1) } } o.over?.()
    b.box(-27, 2, 27, 5, T(-.25), .4); b.seam([-27, 5.4, 27, 5.4], thread, .4, .7, o.denim ? 1.1 : 0); if (o.dust) { b.fade(-27, 2, 27, 16, '#b59a72', o.dust, 0); b.wash(5, -26, 2, 26, 10, ['#c9b083'], 6, o.dust * .8) }
  })
}
export function paintShoe(b: Brush, c: string, sole: string, o: { hs: number; laces?: string; band?: string; toe?: string; dust?: number; high?: boolean; boot?: boolean }) {
  const T = (t: number) => tone(c, t), h = o.hs; b.on(F.shoe, c, () => {
    b.dabs(10, -9, 3, 21, 12, [T(.2), T(-.2)], 5, 1.6, .2, .2); b.fade(-10, h, 22, h + 2.6, T(-.55), .6, 0); b.fade(-10, 13, 22, 9, T(.35), .5, 0); b.poly([12.5, h, 14, h + 4.2, 17, 8, 22, 8, 22, h], o.toe ?? T(-.14), .9); b.seam([12.5, h, 14, h + 4.2, 17, 8.4], T(-.6), .4, .8); b.poly([-10, h, -10, 9, -6, 9, -4.4, h], T(-.25), .8); b.seam([-6, 9.5, -4.4, h], T(-.6), .35, .7)
    if (o.band) b.poly([-1, h, 3.2, 8, 6.4, 8, 5.6, h], o.band, .95); b.fold([9, 10, 10.5, 7, 9.5, 4.8], .8, .8); b.fold([7, 9.6, 8, 7.4], .6, .6)
    if (o.laces) { b.box(5, 9.4, 14, 13, T(-.35), .8); for (let i = 0; i < 5; i++) b.mark([5.6 + i * 1.7, 9.2, 6.4 + i * 1.7, 13], .7, o.laces, 1, .05, .05) } b.box(-10, 0, 22, h, sole); b.fade(-10, 0, 22, h, tone(sole, -.6), .8, 0); b.seam([-10, h, 22, h], tone(sole, -.7), .35, .9); if (!o.boot) b.seam([-10, h * .62, 22, h * .62], tone(sole, -.4), .25, .7)
    if (o.dust) { b.fade(-10, 0, 22, 7, '#bfa275', o.dust, 0); b.soft(19, 5, 4, 3, '#cdb386', o.dust * .8) }
  })
}
/** Folds of the seat, so it is the same cloth as the legs that come out of it. */
export function seatFolds(c: Cloth, f = pelvis) { c.on(f, () => c.both(s => { c.bump(s * 46, 87, 11, 8, .9); fan(c, s * 57, 78, [[s * 46, 82.6], [s * 44, 77], [s * 49, 88]], 2.8, .8, .4); fan(c, s * 1.5, 79, [[s * 13, 84.5], [s * 15, 78]], 2.8, .75, .4); c.ridge([s * 26, 95, s * 28, 87, s * 25, 77], 3.4, .6, .8, .2, .2) }), { slack: .45 }) }
export function paintSeat(b: Brush, c: string, cl: Cloth, o: { wear?: number; denim?: boolean; under?: () => void; over?: () => void } = {}, f = pelvis) {
  const T = (t: number) => tone(c, t), w = o.wear ?? .4; b.on(f, c, () => {
    b.wash(9, -58, 72, 58, 98, [T(.2), T(-.2), blend(c, '#5a6aa8', .22), blend(c, '#ffb070', .14)], 13, .32); if (o.denim) b.dabs(70, -58, 72, 58, 98, [T(.4), T(-.3)], 8, 1, .16, 1.57); else b.dabs(24, -58, 72, 58, 98, [T(.18), T(-.2)], 9, 2.6, .13, 1.55); o.under?.()
    for (const s of [1, -1]) b.soft(s * 47, 86, 11, 8, T(.5), .5 * w); b.drape(cl, 1, c, 1 + w * .3); b.fade(-58, 100, 58, 88, T(-.6), .6, 0); b.fade(-58, 72, 58, 78, T(-.5), .4, 0); for (const s of [1, -1]) b.stitch([s * 57.6, 95, s * 57.8, 84, s * 57.8, 73], .55); b.stitch([0, 92, .4, 84, 0, 76], .55); o.over?.()
  })
}
/** A rooster drawn with a few straight cuts: our own shirt print. x, y = middle, k = size. */
export function rooster(b: Brush, x: number, y: number, k: number, body: string, comb: string, sun?: string) {
  const p = (q: number[]) => q.map((v, i) => (i % 2 ? y : x) + v * k); if (sun) b.oval(x, y + .5 * k, 5.6 * k, 5.6 * k, sun, .95)
  b.poly(p([-1.6, 3.2, .4, 1.2, 2.2, .9, 3.4, 3.4, 5.6, 4.4, 4.6, 1.6, 5.8, .4, 3.8, -.8, 2.4, -2.8, -.6, -3, -2.6, -1.2, -3, 1.4]), body); b.poly(p([-3, 1.4, -1.4, 3.4, -1.8, 5.2, -3, 5.6, -3.8, 4.6, -5, 4.2, -3.8, 3.8]), body); b.poly(p([-1.5, 5, -1.2, 6.4, -2, 5.9, -2.4, 6.9, -2.9, 6, -3.6, 6.5, -3.4, 5.3]), comb); b.poly(p([-3.9, 3.8, -3.3, 2.4, -2.9, 3.6]), comb)
  for (const s of [-.4, 1]) b.poly(p([s, -2.9, s + .5, -2.9, s + .3, -5, s + 1.3, -5.4, s - .9, -5.4, s, -5]), comb); b.mark(p([-1.4, .8, 1, -.4, 3, .6]), .5 * k, comb, .9); b.mark(p([-1.2, -.4, .8, -1.5, 2.6, -.6]), .4 * k, comb, .9)
}

/** Locks from the hairline (y = 0) to the crown, with one soft band of light. */
export function paintHair(b: Brush, h: string, shine = .3, n = 44, f = F.hair) {
  b.on(f, tone(h, -.1), () => { b.wash(10, 0, 0, 12, 5, [tone(h, .2), tone(h, -.35)], 2, .4); for (let i = 0; i < n * .6; i++) { const x = b.r.range(-.3, 12.3), y = b.r.range(-.6, 2.6), l = b.r.range(2, 4), d = b.r.range(-.5, .5); b.mark([x, y, x + d * .3, y + l / 2, x + d, y + l], b.r.range(.3, .75), i % 2 ? tone(h, .16) : tone(h, -.38), .4, .3, .5) } b.fade(0, 1.1, 12, 2.2, tone(h, .7), 0, shine); b.fade(0, 3.6, 12, 2.2, tone(h, .7), 0, shine); for (let i = 0; i < n; i++) { const x = b.r.range(-.2, 12.2), y = b.r.range(-.4, 2.8), l = b.r.range(1.4, 3); b.mark([x, y, x + b.r.range(-.2, .2), y + l / 2, x + b.r.range(-.35, .35), y + l], b.r.range(.08, .2), i % 3 ? tone(h, -.5) : tone(h, .42), .5, .3, .3) } b.fade(0, -.1, 12, .8, tone(h, -.5), .45, 0) })
}
/** Bare foot in a sandal: toes, strap and sole, seen from the side. */
export function paintSandal(b: Brush, K: string, strap: string, sole: string, hs: number, o: { dust?: number; slide?: boolean; thong?: boolean } = {}) {
  const S = (t: number) => flesh(K, t); b.on(F.shoe, K, () => {
    b.dabs(8, -9, 3, 21, 12, [S(.16), S(-.18)], 5, 1.6, .2, .2); b.fade(-10, hs, 22, hs + 2.4, S(-.6), .7, 0); b.fade(-10, 13, 22, 9, S(.3), .5, 0); b.soft(-4, 6, 2.5, 2, S(-.3), .5); for (let i = 0; i < 4; i++) b.mark([14.6 + i * .3, hs + 2 + i * 1.7, 19, hs + 1.4 + i * 1.9], .35, S(-.65), .8, .1, .3); b.oval(17.4, 9.4, .9, .7, S(.5), .8)
    if (o.thong) { b.poly([4, hs, 6, hs, 13.6, 10.4, 14.6, 13, 12.4, 13, 11.6, 11], strap); b.mark([5, hs + .5, 13, 11.6], .5, tone(strap, .4), .7) } else { b.poly(o.slide ? [3, hs, 3.6, 13, 13, 13, 12.4, hs] : [7, hs, 6, 13, 12, 13, 12.6, hs], strap); b.seam(o.slide ? [4, hs, 4.6, 13] : [7.8, hs, 7, 13], tone(strap, .4), .4, .8); b.seam(o.slide ? [12, hs, 12.4, 13] : [11.8, hs, 11.2, 13], tone(strap, -.5), .4, .8); if (!o.slide) { b.poly([-9, 5.4, -9, 7.4, 4, 9.6, 5, 7.8], strap); b.mark([-9, 7, 4, 9.2], .3, tone(strap, .4), .7) } }
    b.box(-10, 0, 22, hs, sole); b.fade(-10, 0, 22, hs, tone(sole, -.6), .7, 0); b.seam([-10, hs, 22, hs], tone(sole, .3), .3, .7); if (o.dust) b.fade(-10, 0, 22, 7, '#bfa275', o.dust, 0)
  })
}
