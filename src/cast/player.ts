import { lerp, smooth, v3 } from '../util'
import { J } from './mould'
import { Brush, TAU, rgb, tone } from './brush'
import { swatch } from './body'
import { flick, limb } from './air'
import { headOf, paintHeadOf } from './manes'
import { SEAT, foldAll, hoodDown, inner, legs, paintArm, paintCollar, paintInner, paintSeat, paintShoe, paintTop, paintTrousers, pocket, shell, shoes, sleeves, smalls, trouserSeat } from './dress'
import type { Recipe } from './types'

/* ================================================================== *
 *  PEMAIN: the one person who is never a passer-by.                   *
 *  From behind, where the player sees him all day: a mop of hair, a   *
 *  pale hood on a dark jacket, one wide pale band, a round patch.     *
 * ================================================================== */
const light = (c: string) => { const [r, g, b] = rgb(c); return r + g + b > 380 }
/** The patch: the mountain, the road that leads back to it, and a sun that has been washed too often. */
function patch(b: Brush, x: number, y: number, r: number, bg: string, ink: string, sun: string) {
  const P = (p: number[], c: string, a = 1) => b.poly(p.map((v, i) => (i % 2 ? y : x) + v * r), c, a); b.oval(x, y, r * 1.12, r * 1.12, ink); b.oval(x, y, r, r, bg); b.oval(x + r * .2, y + r * .3, r * .34, r * .34, sun); P([-.92, -.3, -.42, .34, -.1, -.04, .3, .44, .92, -.3, .66, -.7, 0, -.98, -.66, -.7], ink); P([-.1, -.3, .1, -.3, .02, -.5, .4, -.88, -.3, -.92, -.14, -.5], bg)
}
/** The player: a local son in his late twenties, back in town in his father's jacket. One face, one build; the twelve versions are other clothes. */
export const perantau: Recipe = {
  label: 'Anak yang pulang', note: 'Jaket bapaknya. Kotanya juga, dulu.', female: false, age: .28, height: [1, 1], ax: .183, head: 'short', outfit: 'jacket',
  group: 'Pemain', hours: [[0, 24]], places: [], brave: 1, keeps: [], share: 0,
  mix: { women: 0, years: ['muda'], builds: ['sedang'], men: ['acak'], same: true, sets: [['#a8482f', '#f1e4c6', '#5f7894', '#f0b444', '#f0eadb'], ['#2f5a50', '#f2e6c8', '#6b7f96', '#e8703c', '#efe9da'], ['#3a4a72', '#f0e2c0', '#8a7a62', '#e0533c', '#f2ecdf'], ['#5a4334', '#ecdcb8', '#55708c', '#6fb8a8', '#e9e0cc'], ['#8a3040', '#efe0cc', '#4a5262', '#f2c65a', '#f0eadb'], ['#c98a34', '#fff3d6', '#4f6680', '#a8382c', '#3a3a40'], ['#55643a', '#f3e8cc', '#6f8094', '#f09a3c', '#eae2cf'], ['#33343c', '#f4ecd8', '#6a86a4', '#d8463a', '#f2ecdf'], ['#5c4a78', '#f0e6d4', '#5a6472', '#f0c44c', '#efe9da'], ['#2f6a80', '#f6ead0', '#85745c', '#f07a4c', '#f0eadb'], ['#7a5a3a', '#e6eadb', '#5a7690', '#d85a34', '#4a3a30'], ['#a04a5c', '#f7ecd4', '#5b6a80', '#7cc4b0', '#f0eadb']], prints: 1, cuts: 1, first: { face: 'lonjong', skin: '#b67b52', hair: '#1a1310', age: .28, tache: '', goatee: .35, glasses: false } },
  style: { stride: 1, arms: 1, sway: 1.05, stoop: 1, wide: .012, bounce: 1, toe: 9, crouch: 0 },
  shape(m, q) {
    const { B } = headOf(m, q, { over: .02 }); inner(m, B, .835, .01); shell(m, B, { hem: .885, ease: .034, belt: .004, open: [[.885, .06], [1.0, .062], [1.16, .066], [1.32, .068], [1.46, .066]] }); hoodDown(m, B); sleeves(m, B, { to: .872, ease: .032, end: 'rib', watch: 7 }); trouserSeat(m, B, 0, 0); legs(m, B, { loose: .07 }); shoes(m, 'sneaker', B, 1.04)
    // two cords of the hood
    for (const s of [1, -1]) m.loft([[.03, 1.4, .115], [.036, 1.33, .148], [.032, 1.27, .158]].map(([x, y, z]) => [[-.004, 0], [.004, 0]].map(([d]) => v3(s * x + d, y, z))), { uv: swatch(8), w: () => [J.Chest, 1], open: true, round: .3 })
  },
  folds: c => foldAll(c, { w: 97, loose: 1.15, squeeze: 1.05, pile: 1.25, cuff: 92 }),
  paint(b, q, cl) {
    const A = q.a, C = q.b, D = q.d, T = (t: number) => tone(A, t), thread = light(A) ? T(-.35) : tone(D, -.1); paintHeadOf(b, q, { face: { browW: 1.05, browIn: .06, stubble: .2, smile: .35 } })
    paintTop(b, A, cl, { light: .32, over: () => {
      b.box(-58, 134, 58, 154, T(-.2), .9); b.seam([-58, 134, 58, 134], thread, .55, .85, 1); b.wash(8, -58, 90, 58, 150, [T(.4)], 13, .3)
      b.box(-58, 124.4, 58, 132, C); b.box(-58, 123, 58, 124.2, D); b.seam([-58, 132, 58, 132], T(-.6), .5, .7); b.wash(5, -58, 124, 58, 132, [tone(C, -.25)], 8, .4); for (const s of [1, -1]) { patch(b, s * 58, 107, 9.4, C, T(-.45), D); b.seam([s * 36, 123, s * 41, 88], thread, .5, .8, 1); pocket(b, A, s * 19, 121, 13, 12, true); b.mark([s * 25, 104, s * 16, 96], 1.4, T(-.7), .9, .05, .05); b.seam([s * 6.4, 88, s * 7, 150], thread, .5, .85, 1); for (let y = 92; y < 146; y += 9) b.oval(s * 8.6, y, .9, .9, '#d8c08a') } b.box(-58, 86, 58, 92, T(-.16)); b.seam([-58, 92, 58, 92], thread, .5, .85, 1) } })
    paintArm(b, A, cl, { cuff: C, cuffAt: 91, over: () => { b.box(-17, 134, 17, 149, T(-.2), .75); b.box(-17, 124.4, 17, 131, C); b.box(-17, 123, 17, 124.2, D); b.soft(0, 114, 7, 6, T(.45), .5); b.seam([-17, 94, 17, 94], thread, .5, .8, 1) } })
    paintCollar(b, C, { edge: tone(C, -.12) }); paintInner(b, C, cl, { over: () => { b.box(-22, 100, 22, 112, tone(C, -.08), .7); b.seam([-22, 112, -12, 112, -9, 100], tone(C, -.5), .5, .7); b.box(-22, 88, 22, 92, tone(C, -.14)) } })
    paintTrousers(b, q.c, cl, { denim: true, wear: .85 }); paintSeat(b, q.c, cl, { denim: true, wear: .8 }, SEAT); paintShoe(b, q.shoe, light(q.shoe) ? '#dcd2bc' : '#efe8d8', { hs: 3.4, laces: light(q.shoe) ? A : '#efe8d8', band: D }); smalls(b, { band: C }, [tone(C, -.1)])
  },
  air: {
    // looks as if he has just put his bag down
    base(q, t, k) { q.hp -= 1; q.np += 1; q.hr *= 1.15; limb(q, 'R', [-8, 24, 44, 68, 2, 34], k); limb(q, 'L', [-4, 12, 14, 18, 0, 32], k); q.ny += Math.sin(t * .37) * 9 * k },
    walk(w, p, k) { const r = Math.sin(p * TAU); w.cr += r * 1.4 * k; w.sp += 1 * k; for (const n of ['L', 'R']) { w['o' + n] += 3 * k; w['t' + n] += 5 * k; w['g' + n] = lerp(w['g' + n], 36, k) } },
    run(w, _p, k) { w.sp += 3 * k; w.np -= 3 * k; for (const n of ['L', 'R']) { w['g' + n] = lerp(w['g' + n], 58, k); w['o' + n] += 3 * k } w.aL *= 1 + .06 * k; w.aR *= 1 + .06 * k },
    habits: [
      // pushes the sleeves up. They are still his father's length
      { len: 3, play(q, t, e) { const s = flick(t % 1.3, .3, .9); limb(q, 'L', [21, 6, 51, 69, 5, 24], e); limb(q, 'R', [14 + s * 5, 5, 47, 69 + s * 16, 9, 58], e); q.np += 13 * e; q.ny += 6 * e } },
      // counts what has changed in this street
      { len: 4.4, play(q, t, e) { q.ny += lerp(-42, 44, smooth(.8, 3.4, t)) * e; q.cy += lerp(-12, 12, smooth(.8, 3.4, t)) * e; q.np -= 5 * e; limb(q, 'L', [-7, 20, 46, 78, 15, 40], e) } },
      { len: 3.2, play(q, t, e) { limb(q, 'R', [52, 24, 34, 142 + Math.sin(t * 6) * 4, 0, 36], e); q.np += 8 * e; q.nr -= 5 * e; q.uR += 1.2 * e } }], wait: [3.4, 8],
  },
}
export const PLAYER = { perantau }
