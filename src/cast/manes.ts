import { Euler } from 'three'
import { V3, lerp, smooth, v3 } from '../util'
import { Frame, J, Mould, W4, pair } from './mould'
import { Brush, blend, flesh, tone } from './brush'
import { CHIN_Y, F, HEADW, Marks, P3, brick, cap, drapeAt, head, hoop, hp3, neck, octo, shapeHead, swatch, trunk } from './body'
import { FaceLook, paintFace, paintHair, paintSkin } from './paint'
import { Body, FACES, YEARS, bodyOf, girth } from './mix'
import type { Paints } from './types'

/* ------------------------------------------------------------------ *
 *  HAIR AND HEAD COVERINGS. Rows of seven points from the back centre *
 *  round to the forehead, in head centimetres, mirrored.              *
 * ------------------------------------------------------------------ */
type Rows = P3[][]
const [hx0, hy0, hx1, hy1] = F.hair.r
/** Under a hat the hair gets the upper half of its piece of the sheet, the hat the lower half. */
export const UNDER = new Frame([hx0, hy0, hx1, hy0 + 42], 0, 12, 0, 5), HAT = new Frame([hx0, hy0 + 46, hx1, hy1], 0, 12, 0, 5)
/** A small towel under a cap takes the place of the ears on the sheet. */
export const TOWEL = new Frame(F.ear.r, 0, 12, 0, 5)
/** Cut short all over: also what comes out from under a hat. */
const SHORT: Rows = [
  [[0, 4.6, -6.9], [5.5, 5.4, -5.7], [8, 10.8, -2.7], [8.25, 15.2, 1.3], [7.2, 18.6, 4.6], [4.1, 20.4, 7.9], [0, 20.5, 9.2]], [[0, 4.4, -8.3], [6.1, 5.2, -6.9], [8.8, 10.4, -3.7], [8.75, 15, .7], [7.6, 19.4, 4], [4.4, 21.6, 7.5], [0, 21.7, 9.2]],
  [[0, 10.6, -11], [6.4, 11.2, -9.1], [9.2, 14.8, -4.9], [8.7, 19.2, -1.2], [6.9, 22.8, 1.6], [3.8, 24.4, 4], [0, 24.6, 5]], [[0, 17.8, -10.3], [4.4, 18.2, -8.9], [6.8, 20.2, -5.7], [6.4, 22.6, -3.2], [4.5, 24.5, -1.2], [2.3, 25.4, 0], [0, 25.6, .4]]]
/** The same hair under a hat: cut close at the neck, round over the back of the head, and on up to the inside of the hat, all the way round. */
const CLOSED: Rows = [
  [[0, 3.9, -7], [5.5, 4.9, -5.9], [8, 10.4, -3], [8.3, 14.8, 1.1], [7.3, 18.7, 4.4], [4.2, 20.6, 7.8], [0, 20.7, 9.3]], [[0, 8.8, -10.5], [6.2, 9.4, -8.8], [9, 12.8, -4.8], [8.75, 16.8, -.4], [7.3, 19.8, 3.2], [4.2, 21.3, 6.5], [0, 21.5, 8]],
  [[0, 19.2, -10], [5.2, 19.3, -8], [8, 19.6, -4.2], [8.2, 20, -.6], [6.7, 20.8, 2.4], [3.7, 21.4, 5.4], [0, 21.6, 6.6]]]
/** Pulled back tight, for buns and tails. */
const TIGHT: Rows = [
  [[0, 3.8, -7.3], [5.6, 4.6, -5.8], [7.95, 10.6, -2.6], [8.3, 14.6, 1.6], [7.2, 17.8, 4.8], [4, 19.4, 7.9], [0, 19.4, 9.1]], [[0, 3.6, -9], [6.2, 4.4, -7.4], [8.8, 10.2, -3.8], [8.9, 14.4, 1], [7.7, 19.2, 4.6], [4.3, 21.2, 7.9], [0, 21, 9.4]],
  [[0, 10, -11.6], [6.2, 10.6, -9.4], [9.1, 14.6, -5], [8.8, 19, -1.4], [7.1, 23, 1.6], [3.9, 24.8, 4.6], [0, 24.6, 5.4]], [[0, 18, -11.2], [4.6, 18.4, -9.6], [7, 20, -6], [6.6, 22.6, -3.2], [4.7, 24.8, -1], [2.4, 25.8, .6], [0, 25.8, .8]]]
/** Two sides of long hair with a parting; open at the front. The first row is the end of the hair, the last the parting. */
const FALL: Rows = [
  [[0, -15, -20], [5.8, -13.8, -19.4], [11, -9.4, -16.6], [13.4, -4.8, -6], [12.6, -5, 3.2], [10.4, -8, 9.2], [8.2, -8.8, 10.4]], [[0, -4.4, -16.2], [6.9, -4.2, -15.4], [11.7, -3, -10.2], [12.2, -.8, -1.8], [11.4, -.4, 3.4], [9.8, -.8, 7.4], [8.2, -.6, 7.9]],
  [[0, 5, -13.2], [6.6, 5, -11.8], [10.2, 5.6, -6.6], [10.3, 7, -.4], [9.7, 7.6, 3.6], [8.8, 8, 5.8], [7.9, 8.2, 5.7]], [[0, 14, -12.2], [6.3, 14, -10.6], [9.6, 14.4, -5.5], [9.6, 15, 0], [8.9, 15.4, 3.9], [7.7, 15.8, 6.6], [6.9, 15.9, 6.9]],
  [[0, 20.4, -10.6], [5.6, 20.4, -9.2], [8.4, 20.4, -4.8], [8.5, 20.4, -.4], [7.6, 20.4, 3.8], [5.2, 20.6, 7.6], [3.4, 20.8, 8.6]], [[0, 25, -6.6], [3, 25, -5.8], [5, 24.9, -3.6], [5.2, 24.7, -.6], [4.4, 24.3, 2.4], [2.6, 23.6, 5.6], [.5, 22.6, 7.8]]]
const strand = (p: V3): W4 => (p.y > CHIN_Y + .04 ? HEADW : pair(J.Head, J.Chest, smooth(CHIN_Y + .04, CHIN_Y - .08, p.y)))
/** Lift the ends of long hair to a height, in head centimetres. */
const trim = (r: Rows, y: number, curl = 0): Rows => r.map((row, i) => (i > 1 ? row : row.map(([x, v, z], j): P3 => { const k = i ? .5 : 1; return [x * lerp(1, .93, k) + curl * k * (j % 2 ? 1 : -.3), Math.max(v, lerp(y, 4, i ? .6 : 0) + (j > 4 ? -.6 : 0)), z * lerp(1, .84, k)] })))
/** Uneven hair. Every lock goes its own way. */
const ruffle = (k: number, from = 1) => (p: V3, i: number, j: number) => { if (i < from) return; const u = Math.sin(j * 2.6 + i * 1.9), v = Math.sin(j * 4.1 + i * 2.3); p.x += .6 * k * v; p.y += .9 * k * u; p.z += .5 * k * Math.sin(j * 3.3 + i) }

type Ctx = { m: Mould; q: Paints; B: Body; over: number; /** hair and hats of an ordinary head, stretched over this one */ on: (r: Rows) => Rows }
type Mane = { /** how much of the ear shows */ ear: number; /** a hat on top of a head cloth */ veil?: boolean; /** face without a hairline: something covers it */ hood?: boolean; /** half of the sheet goes to a hat */ hat?: boolean; burn?: number; put(c: Ctx): void }
const under = (c: Ctx) => cap(c.m, c.on(CLOSED), { f: UNDER, crease: 34, round: .45 })
const hat = (c: Ctx, rows: Rows, o: Parameters<typeof cap>[2] = {}) => cap(c.m, c.on(rows), { f: HAT, pole: true, crease: 36, round: .5, ...o })
/** Flat peak of a cap. side = 1 forward, -1 back to front; r = how long, drop = how far it points down. */
function peak(c: Ctx, side: number, r: number, drop: number, y = 16.4, w = 9.2) {
  const A = Array.from({ length: 7 }, (_, i) => (i / 6 - .5) * 2.5), P = (e: number, d: number): V3[] => c.on([A.map((a): P3 => [Math.sin(a) * (w + e * .5) * (e ? 1 : .98), y - d * (.45 + .55 * Math.cos(a)) + (1 - Math.cos(a)) * -.9, side * (.4 + Math.cos(a) * (w + 2.3) + e * Math.max(0, Math.cos(a)) ** .7)])])[0].map(p => hp3(p))
  c.m.loft([P(0, 0), P(r * .6, drop * .4), P(r, drop)], { uv: (i, j) => HAT.at(3.2 + j * .93, .1 + i * .4), w: () => HEADW, open: true, round: .5, crease: 40 })
}
const ball = (c: Ctx, y: number, r: number, z: number, x = 0, f = F.hair, h = 1) => cap(c.m, c.on([hoop(y - r * h, r * .4, r * .4, r * .4, z), hoop(y - r * .45 * h, r * .94, r * .92, r * .94, z), hoop(y + r * .4 * h, r * .96, r * .94, r * .96, z), hoop(y + r * .92 * h, r * .45, r * .45, r * .45, z)]), { f, pole: true, crease: 34, round: .5, mod: p => { p.x += x * .01 } })
/** Head cloth down to the shoulders. low = where it ends, reach = how far it covers the arms. */
function drape(c: Ctx, low: number, reach: number) {
  const { m, B } = c, g = (y: number, e: number) => { const [, f, b, z] = girth(B, y); return [f + e, b + e, z] }, up = [low, low + .062, 1.335, 1.398].filter((y, i) => !i || y > low + .03), full = up.map((y, i): number[] => { const [f, b, z] = g(y, .03 + .006 * i); return [y, B.ax + reach * (y > 1.37 ? .5 : 1), f + .012 + c.over, b + .014 + c.over, z] }), nape = girth(B, 1.442)
  trunk(m, [...full, [1.442 + c.over * .9, Math.min(.142, B.ax * .8) + c.over * .8, .12, Math.max(.118, nape[2] + .034 - nape[3] - .012), -.012], [1.486, .1, .1, .095, -.004], [1.525, .088, .094, .092, .004]], { f: SCARF, w: drapeAt, round: .72, crease: 46, ao: (i, j) => (i === 0 ? .92 : i > full.length ? .8 : 1), mod(p, i, j) { const f = i === 0 ? 1 : i === 1 ? .5 : 0; p.y += f * (j === 7 ? -.07 : j === 6 ? -.058 : j === 5 ? -.028 : j === 3 ? .012 : j < 2 ? -.04 : 0); if (i === 0 && j % 2) p.z += .006 } })
}
export const SCARF = new Frame(F.x1.r, -58, 58, 116, 156)
const HOOD: Rows = [
  [[0, .3, 8.9], [4.5, 1.8, 7.3], [7.7, 6.2, 5], [8.5, 11.8, 4.5], [6.9, 16.9, 5.8], [3.6, 19.7, 8.4], [0, 20.5, 9.3]], [[0, -.6, 9.3], [5, 1, 7.8], [8.6, 5.8, 5.3], [9.5, 12, 4.7], [7.8, 17.9, 5.9], [4.1, 21, 8.6], [0, 22, 9.6]], [[0, -2.4, 5], [6, -1.4, 3.6], [9.8, 5, .6], [10.7, 12.2, 0], [9.2, 19.6, 1], [5.2, 24.4, 3.2], [0, 25.8, 4]],
  [[0, -2.6, -6], [6, -2, -6.4], [9.8, 5, -6.6], [10.4, 12, -6.6], [8.8, 19, -6.2], [4.8, 23.6, -5], [0, 24.9, -4.6]], [[0, 2, -11.4], [4.4, 3, -11.2], [7.6, 7, -11], [8, 12, -11], [6.5, 16.8, -10.6], [3.5, 19.9, -10], [0, 20.9, -9.8]]]
/** back = how far it has slipped; children get a smaller opening. */
const hood = (c: Ctx, back = 0, f = F.hair) => cap(c.m, c.on(HOOD.map((r, i) => (i < 3 && c.q.years === 'anak' ? r.map(([x, y, z]): P3 => [x * (i < 2 ? .93 : .97), y + (y < 9 ? 1.1 : 0) * (i < 2 ? 1 : .6), z + (y < 9 && i < 2 ? .3 : 0)]) : i < 2 && back ? r.map(([x, y, z]): P3 => [x * (1 + back * .02), y + (y > 14 ? back * .9 : 0), z - back * (y > 14 ? 2.4 : 1)]) : r))), { f, pole: true, crease: 50, round: .75, w: p => (p.y < 1.5 ? pair(J.Neck, J.Head, .8) : HEADW), ao: i => [.86, 1, 1, 1, 1][i] })

/** Hats of uniforms. Their first ring sits just above the brows. */
const DINAS: Rows = [hoop(15.4, 9.8, 11.2, 11.9, .2, 1.8), hoop(19, 10, 11.6, 12.1, .2, 1.5), hoop(23.6, 13.4, 14.9, 14.4, .3, 2.6), hoop(24.6, 9.4, 10.8, 10.4, 0, 2)], BARET: Rows = [hoop(15.2, 9.7, 11, 11.8, .2, 1.8), hoop(17.4, 9.9, 11.3, 12, .2, 1.4), hoop(20.8, 13, 13.2, 13.2, 0, .6), hoop(24, 9.4, 9.8, 10)]
const FIRE: Rows = [hoop(13.8, 13.6, 15.4, 20.6, .2, 3), hoop(14.7, 13.6, 15.4, 20.6, .2, 3), hoop(17, 11, 12.6, 13.2, .2, 1), hoop(23.6, 10.2, 11.8, 12.4), hoop(28.4, 5.6, 7.4, 7.8)], OLD: Rows = [hoop(14, 12.4, 14.2, 14.6, .2, 1.6), hoop(14.8, 12.6, 14.4, 14.8, .2, 1.6), hoop(19.6, 12, 13.8, 13.8, 0, .6), hoop(25.6, 9, 10.4, 10.8), hoop(28.8, 4, 5, 5.2)]
const flop = (p: V3, i: number) => { if (i > 1) { p.x -= .026; p.y += (p.x + .02) * .26 } }
const officer = (c: Ctx) => { hat(c, DINAS, { crease: 34, round: .5 }); peak(c, 1, 5.6, 3.2, 17, 9.4) }, beret = (c: Ctx) => hat(c, BARET, { crease: 60, round: .75, mod: flop }), fire = (c: Ctx) => { hat(c, FIRE, { crease: 40, round: .6, ao: i => [.45, 1, .9, 1, 1][i] }); brick(c.m, hp3(c.on([[[0, 28.4, -1]]])[0][0]), v3(.012, .02, .088), HEADW, { uv: swatch(4), taper: .1 }); brick(c.m, hp3(c.on([[[0, 21.6, 12.2]]])[0][0]), v3(.032, .034, .006), HEADW, { uv: swatch(5), rot: new Euler(-.22, 0, 0) }) }
/** The same hat over a head cloth: a little wider and higher. */
const veiled = (put: (c: Ctx) => void): Mane => ({ ear: 0, hood: true, hat: true, veil: true, put: c => { hood(c, 0, UNDER); drape(c, 1.3, -.01); put({ ...c, on: r => c.on(r.map(a => a.map(([x, y, z]): P3 => [x * 1.09, y + 1.1, z * 1.06]))) }) } })
export const MANES = {
  /* ---- hair ---- */
  cepak: { ear: 1, burn: 1.6, put: c => cap(c.m, c.on(SHORT), { pole: true, crease: 34, round: .5 }) },
  sisir: { ear: 1, burn: 2.2, put: c => cap(c.m, c.on([
    [[0, 5, -6.8], [5.6, 5.4, -5.4], [8.3, 10.6, -2.6], [8.5, 15, 1.2], [7.7, 19.4, 3.4], [4.6, 21.2, 6.4], [0, 20.8, 8]], [[0, 4.8, -8.3], [6.2, 5.2, -6.8], [9.1, 10.2, -3.6], [9, 14.9, .5], [8, 20.6, 2.8], [4.8, 23.2, 5.8], [0, 23.2, 8]], [[0, 10.6, -10.8], [6.4, 11, -9], [9.2, 14.6, -4.8], [8.5, 19.2, -1.6], [6.7, 22.9, .6], [3.7, 24.8, 2.4], [0, 25.1, 3.4]], [[0, 17.4, -9.8], [4.2, 17.8, -8.6], [6.4, 19.8, -5.8], [5.9, 22.4, -3.6], [4.1, 24.4, -2.2], [2.1, 25.4, -1.4], [0, 25.7, -1.2]]]),
  { pole: true, crease: 34, round: .5, mod(p, i, j) { if (i > 0 && i < 3) { if (j >= 6 && j <= 8) { p.y += [0, .013, .008][i]; p.z += [0, .004, .002][i] } if (j === 4 || j === 5) p.y -= .003 } } }) },
  /** short sides, a heavy top that falls to both sides */
  belah: { ear: 1, burn: 1.2, put: c => { cap(c.m, c.on(CLOSED), { crease: 34, round: .5 }); cap(c.m, c.on([
    [[0, 17, -11.4], [6.4, 16.6, -9.6], [9.8, 15.8, -4.6], [10.2, 15.2, 1.6], [9.4, 14.4, 6.4], [5.6, 17.4, 10.4], [0, 20.6, 10.2]], [[0, 18.6, -12.2], [7, 18.4, -10], [10.6, 18.4, -4.8], [10.6, 18.8, .8], [9.6, 19, 5.8], [5.6, 21.6, 9.6], [0, 22.6, 10]], [[0, 23.4, -10], [5.4, 23.6, -8], [8.2, 24, -4], [8.2, 24.6, 0], [7, 25, 3.6], [4, 26, 6], [0, 25.4, 6.6]], [[0, 26.6, -6], [2.6, 26.8, -5], [4.2, 27.2, -3], [4.2, 27.4, -1], [3.4, 27.6, .8], [1.8, 27.6, 2], [0, 27.2, 2.4]]]), { pole: true, crease: 28, round: .35, mod: ruffle(.006) }) } },
  ikal: { ear: .5, burn: 2, put: c => cap(c.m, c.on([
    [[0, 4.4, -6.8], [5.5, 5.4, -5.6], [8.1, 10.4, -2.6], [8.3, 14.4, 1.6], [7.3, 18.4, 4.8], [4.2, 19.6, 8], [0, 19.6, 9.3]], [[0, 3.6, -9.8], [7, 4.6, -8.2], [10.4, 9.6, -4], [10.4, 14, 1.8], [9.2, 19, 6], [5.4, 21, 9.8], [0, 21, 11.4]], [[0, 11, -13.2], [7.8, 12, -10.8], [11.6, 16.4, -5.4], [11.4, 20.4, 0], [9.8, 24.4, 4.6], [5.6, 26.4, 8], [0, 26.8, 9.2]], [[0, 19.6, -13], [6.6, 20.4, -10.6], [10, 23.4, -5.6], [9.6, 26.4, -1.4], [7.4, 28.8, 1.8], [4, 30.2, 3.8], [0, 30.6, 4.4]], [[0, 25.8, -9], [3.2, 26.2, -8], [5.4, 27.8, -5.4], [5.2, 29.4, -3], [3.6, 30.6, -1.4], [1.8, 31.2, -.4], [0, 31.4, -.2]]]), { pole: true, crease: 18, round: .2, mod: ruffle(.013) }) },
  poni: { ear: .6, burn: 1.8, put: c => cap(c.m, c.on([
    [[0, 4.8, -7], [5.6, 5.8, -5.8], [8.3, 9, -2.8], [8.5, 12, 1.6], [7.8, 16, 5.4], [4.4, 16.8, 9.6], [0, 16.6, 11.1]], [[0, 4.4, -8.8], [6.6, 5.4, -7.4], [9.6, 8.4, -3.8], [9.9, 11.4, 1.6], [9, 15.4, 6], [5.2, 16.4, 10.8], [0, 16.2, 12.3]], [[0, 11, -12], [7.2, 12, -10], [10.4, 15, -5], [10.3, 18.6, 0], [9, 22, 4.4], [5.2, 23.8, 8.2], [0, 24, 9.6]], [[0, 19, -11.6], [5.6, 19.6, -9.8], [8.6, 22, -5.4], [8.2, 24.6, -1.6], [6.2, 26.6, 1.2], [3.2, 27.8, 3], [0, 28, 3.4]]]), { pole: true, crease: 30, round: .4, mod: (p, i, j) => { if (i === 1 && j > 2 && j < 10) p.y -= .006 * (j % 2) } }) },
  /** a ring of hair round a shiny crown */
  botak: { ear: 1, burn: 2.4, put: c => { cap(c.m, c.on([SHORT[0].map(([x, y, z], j): P3 => (j > 3 ? [x * .985, y - .4, z - .5] : [x, y, z])), SHORT[2].map(([x, y, z]): P3 => [x * .95, y - .3, z * .95]), SHORT[3].map(([x, y, z]): P3 => [x * .95, y - .5, z * .95])]), { f: new Frame(F.neck.r, 0, 12, -14, 12), pole: true, crease: 60, round: .85 }); cap(c.m, c.on([SHORT[0].slice(0, 5), SHORT[1].slice(0, 5), [[0, 13.4, -11.4], [6.6, 13.8, -9.3], [9.1, 15.2, -4.8], [8.95, 17, -.8], [7.8, 18, 2.6]]].map(r => [...r, r[4], r[4]] as P3[])), { crease: 34, round: .45, open: true }) } },
  /** long and wavy, over the ears and down to the collar */
  gondrong: { ear: 0, hood: true, put: c => cap(c.m, c.on(trim(FALL, -7, 1.4)), { open: true, pole: true, crease: 26, round: .3, w: strand, ao: i => [.85, 1, 1, .95, 1, 1][i], mod: ruffle(.008, 0) }) },
  kuncir: { ear: 1, burn: 1.4, put: c => { cap(c.m, c.on(TIGHT), { pole: true, crease: 36, round: .5 }); tail(c, [0, 16.6, -11.6], 13, 2.7) } },
  panjang: { ear: 0, hood: true, put: c => cap(c.m, c.on(FALL), { open: true, pole: true, crease: 46, round: .65, w: strand, ao: i => [.85, 1, 1, .92, 1, 1][i] }) },
  bob: { ear: 0, hood: true, put: c => cap(c.m, c.on(trim(FALL, .4)), { open: true, pole: true, crease: 40, round: .6, w: () => HEADW, ao: i => [.85, 1, 1, .92, 1, 1][i] }) },
  cepol: { ear: .7, put: c => { cap(c.m, c.on(TIGHT), { pole: true, crease: 36, round: .5 }); ball(c, 25.6, 5, -8.6) } },
  sanggul: { ear: 1, put: c => { cap(c.m, c.on(TIGHT), { pole: true, crease: 36, round: .5 }); ball(c, 8.6, 5.4, -13.4, 0, F.hair, .92) } },
  /** twisted up at the back and held by a big claw */
  jedai: { ear: 1, put: c => { cap(c.m, c.on(TIGHT), { pole: true, crease: 34, round: .45 }); cap(c.m, c.on([hoop(8, 2.4, 2, 2.4, -10.6), hoop(13, 4.6, 3, 3.4, -12), hoop(20, 4.2, 3, 3, -11.6), hoop(25.4, 5, 2.4, 2.6, -10.4), hoop(28.6, 3.4, 1.4, 1.6, -11.4)]), { pole: true, crease: 30, round: .35, mod: ruffle(.004) }); for (const s of [1, -1]) brick(c.m, hp3([s * 2.7, 17.4, -15]), v3(.012, .045, .012), HEADW, { uv: swatch(5), taper: .3 }) } },
  kepang: { ear: .8, put: c => { cap(c.m, c.on(TIGHT), { pole: true, crease: 36, round: .5 }); for (const s of [1, -1]) tail(c, [s * 9.4, 13.6, -4.6], 9.5, 2.5, s) } },
  /** shaved at the sides, the top goes up and forward */
  jambul: { ear: 1, burn: .6, put: c => { cap(c.m, c.on(CLOSED), { crease: 34, round: .5 }); cap(c.m, c.on([
    [[0, 17.2, -11], [5.6, 17.6, -9.4], [8.5, 18.6, -4.6], [8.9, 19, .6], [8, 19.6, 5], [4.6, 20.8, 8.8], [0, 21, 10]], [[0, 19.4, -11.4], [6, 20, -9.4], [9, 21.6, -4.4], [9.2, 23, 1.2], [8.4, 24.6, 6.2], [4.8, 26.6, 10], [0, 27.2, 11.2]], [[0, 24.4, -9], [4.4, 25, -7.6], [6.8, 26.4, -3.6], [7, 27.8, 1], [6.4, 29, 5], [3.8, 30.4, 7.8], [0, 30.8, 8.8]], [[0, 26.8, -4.4], [2.2, 27.2, -3.8], [3.4, 28, -2], [3.6, 29, .4], [3.2, 29.8, 2.4], [1.8, 30.2, 3.8], [0, 30.4, 4.2]]]), { pole: true, crease: 26, round: .35, mod: ruffle(.004) }) } },
  /** combed straight back, not one hair out of line */
  klimis: { ear: 1, burn: 1.8, put: c => cap(c.m, c.on([
    [[0, 3.4, -6.8], [5.8, 4.4, -5.2], [8.4, 10, -2.6], [8.6, 15.2, 1.4], [7.6, 19.6, 3.6], [4.2, 21.2, 6.6], [0, 21.6, 7.9]], [[0, 2.8, -9.2], [6.4, 3.8, -7.5], [9.2, 9.6, -4], [9.1, 15.4, .4], [7.9, 21.2, 2.8], [4.4, 23.4, 5.6], [0, 23.9, 7]], [[0, 9.6, -12.4], [6.8, 10, -10.2], [9.5, 13.8, -5.6], [9, 18.6, -2], [7, 23, .8], [3.8, 25.2, 2.8], [0, 25.7, 3.8]], [[0, 17.4, -11.8], [4.8, 17.8, -10], [7.2, 19.8, -6.2], [6.6, 22.6, -3.6], [4.6, 24.6, -1.8], [2.3, 25.5, -.8], [0, 25.8, -.4]]]), { pole: true, crease: 60, round: .85 }) },
  /** half long and never combed: a mop that stands up at the back */
  acak: { ear: .7, burn: 1.6, put: c => cap(c.m, c.on([
    [[0, 3, -7], [5.6, 4.6, -5.7], [8.1, 10.4, -2.6], [8.3, 14.6, 1.4], [7.4, 18.2, 4.8], [4.2, 19, 8.4], [0, 19.6, 9.6]], [[0, 2, -9.6], [6.8, 4, -8], [10, 9.6, -4], [10, 14.2, 1.4], [8.9, 18.4, 5.8], [5, 20, 10], [0, 21.2, 11]], [[0, 9.6, -13.4], [7.4, 10.8, -10.8], [10.8, 15.6, -5.4], [10.4, 20, -.4], [8.8, 23.8, 3.8], [5, 25.6, 7.4], [0, 26.4, 8.6]], [[0, 18.8, -13.4], [6.2, 19.6, -11], [9, 22.8, -5.6], [8.4, 25.4, -1.6], [6.2, 27.4, 1.4], [3.4, 28.6, 3.4], [0, 28.8, 4]]]), { pole: true, crease: 20, round: .28, mod: ruffle(.011) }) },
  /* ---- head coverings ---- */
  hijab: { ear: 0, hood: true, put: c => { hood(c); drape(c, 1.2, .056) } },
  bergo: { ear: 0, hood: true, put: c => { hood(c); drape(c, 1.3, -.01) } },
  /** a shawl laid loosely over grey hair */
  kerudung: { ear: 0, put: c => { cap(c.m, c.on(TIGHT.slice(0, 3)), { f: new Frame(F.ear.r, -3, 1, 8, 13), crease: 36, round: .5 }); hood(c, 1); drape(c, 1.24, .05) } },
  /** cloth over the hair, tied in the neck */
  ikat: { ear: .8, hood: true, put: c => { cap(c.m, c.on([TIGHT[0].map(([x, y, z], j): P3 => (j > 2 ? [x * 1.02, y - .6, z + .2] : [x, y, z])), TIGHT[1].map(([x, y, z]): P3 => [x * 1.05, y - .4, z * 1.05]), TIGHT[2].map(([x, y, z]): P3 => [x * 1.05, y + .6, z * 1.05]), TIGHT[3].map(([x, y, z]): P3 => [x * 1.05, y + .8, z * 1.04])]), { pole: true, crease: 40, round: .6 }); brick(c.m, hp3([0, 6.4, -11.2]), v3(.024, .016, .014), HEADW, { uv: (_, x, y) => F.hair.at(1 + x, 1 + y) }); for (const s of [1, -1]) c.m.loft([[6.4, .9, -11.8], [1.4, 3.6, -12.8], [-3.4, 5, -13.4]].map(([y, x, z], i) => [hp3([s * (x - 1.4 + i * .1), y, z]), hp3([s * (x + 1.6), y - .8, z + .4])]), { uv: (i, j) => F.hair.at(2 + j * 2, 1 + i), w: p => (p.y > CHIN_Y ? HEADW : pair(J.Head, J.Neck, .5)), open: true, round: .4 }) } },
  peci: { ear: 1, burn: 2, hat: true, put: c => { under(c); hat(c, [hoop(16.2, 9.6, 11, 11.6, .2, 2.4), hoop(24.4, 9.2, 10.6, 11.2, .2, .4), hoop(24.8, 8.6, 10, 10.6, .2, .3)], { crease: 30, round: .4 }) } },
  topi: { ear: 1, burn: 1.8, hat: true, put: c => { under(c); hat(c, DOME); peak(c, 1, 7.4, 2.2) } },
  topiBalik: { ear: 1, burn: 1.6, hat: true, put: c => { under(c); hat(c, DOME.map(r => r.map(([x, y, z]): P3 => [x, y + (z < 0 ? -.8 : .8), z]))); peak(c, -1, 7, 3.6, 15) } },
  kupluk: { ear: .8, burn: 1, hat: true, put: c => { under(c); hat(c, KNIT) } },
  pompom: { ear: 0, hat: true, put: c => { cap(c.m, c.on(CLOSED), { f: UNDER, crease: 34, round: .45 }); hat(c, KNIT.map(r => r.map(([x, y, z], j): P3 => [x * 1.02, y - (y < 18.4 && j > 1 && j < 5 ? 5 : y < 18.4 ? 1 : 0), z]))); ball(c, 31.6, 3.4, -1.8, 0, HAT) } },
  ember: { ear: .8, burn: 1.6, hat: true, put: c => { under(c); hat(c, [hoop(14.2, 13.6, 15.4, 14.8, .3, 1.4), hoop(14.9, 13.6, 15.4, 14.8, .3, 1.4), hoop(18.6, 9.8, 11.2, 11.8, .2, .6), hoop(25, 8.7, 9.9, 10.4, 0), hoop(26.2, 7.4, 8.4, 8.9, 0)], { ao: i => [.7, 1, .92, 1, 1][i] }) } },
  /** cone of woven bamboo, worn in the orchards */
  caping: { ear: 1, burn: 1.6, hat: true, put: c => { under(c); hat(c, [hoop(18.6, 9.4, 10.8, 11.4, .2, 1), hoop(14.4, 22, 23.4, 23.4, .4, 1), hoop(15, 22.4, 23.8, 23.8, .4, 1), hoop(20.8, 13.6, 14.6, 14.6, .2, .4), hoop(27.4, 4.6, 5, 5.2)], { crease: 60, round: .7, ao: i => [.45, .6, 1, 1, 1, 1][i] }); for (const s of [1, -1]) c.m.loft([[9.4, 17.6, 1.6], [8.4, 6, 3.4], [2.6, -.9, 7]].map(([x, y, z]) => [hp3([s * x, y, z - .5]), hp3([s * x, y, z + .5])]), { uv: swatch(7), w: () => HEADW, open: true, round: .4 }) } },
  /** straw hat with a wide soft brim over long hair */
  lebar: { ear: 0, hood: true, hat: true, put: c => { cap(c.m, c.on(trim(FALL, -4).slice(0, 5)), { f: UNDER, open: true, crease: 46, round: .65, w: strand }); hat(c, [hoop(17.4, 9.6, 11, 11.4, .2, .6), hoop(13.8, 20.4, 21.6, 21, .2, 2.6), hoop(14.4, 20.8, 22, 21.4, .2, 2.6), hoop(18, 10.6, 12, 12.4, .2, .6), hoop(25.4, 9.2, 10.4, 10.8, 0), hoop(27.4, 5.6, 6.4, 6.8, 0)], { crease: 46, round: .6, ao: i => [.45, .62, 1, .92, 1, 1][i], mod: (p, i, j) => { if (i === 1 || i === 2) p.y += .008 * Math.sin(j * 2.1) } }) } },
  proyek: { ear: 1, burn: 1.6, hat: true, put: c => { under(c); hat(c, [hoop(15.2, 10.6, 12.2, 12.8, .2, 1), hoop(15.8, 11.4, 13, 13.6, .2, 1), hoop(21.4, 10.8, 12.4, 12.8, 0, .4), hoop(26.8, 7.8, 9, 9.4, -.4), hoop(29.2, 3.2, 4.4, 4.8, -.6)], { crease: 40, round: .7, ao: i => [.5, 1, 1, 1, 1][i], mod: (p, i, j) => { if (i > 1 && (j === 0 || j === 6)) p.y += .008 } }); peak(c, 1, 5.4, 1.4, 16, 10.6) } },
  /* ---- uniforms ---- */
  dinas: { ear: 1, burn: 1.4, hat: true, put: c => { under(c); officer(c) } }, dinasJilbab: veiled(officer),
  baret: { ear: 1, burn: 1.2, hat: true, put: c => { under(c); beret(c) } }, baretJilbab: veiled(beret),
  pemadam: { ear: 1, burn: 1.4, hat: true, put: c => { under(c); fire(c) } }, pemadamJilbab: veiled(fire),
  topiJilbab: veiled(c => { hat(c, DOME); peak(c, 1, 7.2, 2.2) }),
  /** a helmet from before he was born, one size too large and never quite straight */
  ronda: { ear: 1, burn: 1.6, hat: true, put: c => { under(c); hat(c, OLD, { crease: 46, round: .7, ao: i => [.45, 1, 1, 1, 1][i], mod: p => { p.y += p.x * .1 } }); for (const s of [1, -1]) c.m.loft([[10.4, 15.6, 1.2], [8.6, 6, 3], [2.6, -.9, 7]].map(([x, y, z]) => [hp3([s * x, y, z - .5]), hp3([s * x, y, z + .5])]), { uv: swatch(7), w: () => HEADW, open: true, round: .4 }) } },
  /** soft cap that keeps all hair inside */
  bedah: { ear: .8, burn: 1, hat: true, put: c => { under(c); hat(c, [hoop(15, 9.7, 11.2, 12, .1, 2.6), hoop(17.6, 10.8, 11.8, 14.2, 0, 2), hoop(23.4, 10, 10.4, 13.4, -.6, .8), hoop(27.2, 5.6, 6, 8, -1.2)], { crease: 40, round: .6 }) } },
  pet: { ear: 1, burn: 2.2, hat: true, put: c => { under(c); hat(c, [hoop(15.8, 9.6, 11, 11.8, .2, 1.6), hoop(19, 11, 13.8, 12.4, .4, 0), hoop(21.2, 10.8, 13.4, 12, .2, -.4), hoop(23.8, 6.6, 8, 7.6, -.4)], { crease: 38, round: .55 }); peak(c, 1, 4.6, 1.8, 17.2) } },
  /** a towel under the cap keeps the sun off the neck */
handuk: { ear: 0, hood: true, hat: true, put: c => { under(c); const T: Rows = [[[0, -2.6, -14.4], [5.4, -2.8, -13.4], [9.2, -2.4, -10], [11, -1, -4.6], [10.6, .4, -1.6]], [[0, 6.4, -12.6], [6.6, 6.4, -11], [9.8, 7, -6.8], [10.4, 8, -2.6], [9.9, 8.4, -.9]], [[0, 16.8, -11.8], [6.4, 16.8, -10.2], [9.6, 16.8, -5.6], [9.8, 17, -1.6], [9.6, 17, -.4]]]; cap(c.m, c.on(T.map(r => [...r, r[4], r[4]])), { f: TOWEL, open: true, crease: 40, round: .6, w: strand, ao: i => [.9, 1, .8][i] }); hat(c, DOME); peak(c, 1, 7, 1.7, 17) } },
  /** nothing left but a shadow: newcomers stay at the end */
  gundul: { ear: 1, burn: 0, put: c => cap(c.m, c.on(SHORT.map(r => r.map(([x, y, z]): P3 => [x * .97, y - .35, z * .965]))), { pole: true, crease: 60, round: .9 }) },
  /** shaved at the sides, the middle stands up in points like a cock's comb */
  mohawk: { ear: 1, burn: 0, hat: true, put: c => {
    cap(c.m, c.on([SHORT[0].map(([x, y, z]): P3 => [x * .985, y, z * .99]), SHORT[2].map(([x, y, z]): P3 => [x * .95, y - .5, z * .95]), SHORT[3].map(([x, y, z]): P3 => [x * .95, y - .6, z * .95])]), { f: UNDER, pole: true, crease: 60, round: .85 })
    const arc = [[20, 9.6, 3.4], [22.2, 8.2, 8.6], [24, 5.8, 8.4], [25, 3, 12.2], [25.3, 0, 10.4], [25, -3, 13], [23.8, -6, 10], [21.4, -8.6, 11], [18, -10.4, 7.8], [14, -11, 7.6], [9.6, -10.6, 4], [6.6, -9.4, 1.6]], K = c.on([arc.map(([y, z]): P3 => [0, y, z])])[0]
    c.m.loft(K.map(([, y, z], i) => { const h = arc[i][2], a = Math.atan2(y - 14.6, z + 1.2), s = Math.cos(a) * .9 - .12, u = Math.sin(a) + .1, l = Math.hypot(s, u), t = 1.9 - Math.abs(i - 5.5) * .1; return ([[t, -.6], [t * .9, h * .5], [0, h], [-t * .9, h * .5], [-t, -.6]] as const).map(([x, r]) => hp3([x, y + (u / l) * r, z + (s / l) * r])) }), { uv: (i, j) => HAT.at(.3 + i, [0, 2.4, 5, 2.4, 0][j]), w: () => HEADW, open: true, crease: 26, round: .3 }) } },
  /** jungle hat: a wide soft brim turned up at the sides, and a cord that is never tied */
  rimba: { ear: 1, burn: 1.8, hat: true, put: c => { under(c); hat(c, [hoop(16.8, 9.6, 11, 11.6, .2, 1), hoop(15.6, 17.4, 18.4, 18, .2, 0), hoop(16.3, 17.6, 18.6, 18.2, .2, 0), hoop(17.8, 10, 11.4, 12, .2, 1), hoop(24, 9.5, 10.8, 11.2), hoop(25.6, 7.6, 8.6, 9)], { crease: 44, round: .55, ao: i => [.45, .6, 1, .9, 1, 1][i], mod: (p, i, j) => { if (i === 1 || i === 2) { const s = Math.min(1, Math.abs(p.x) / .15); p.y += .036 * s * s - .02 + .006 * Math.sin(j * 2.3); p.x *= 1 - .1 * s * s } } }); for (const s of [1, -1]) c.m.loft([[9.6, 15.8, 1.4], [9, 6, 3.6], [5, -3, 6.4], [0, -6.4, 7.4]].map(([x, y, z]) => [hp3([s * x, y, z - .35]), hp3([s * x, y, z + .35])]), { uv: swatch(6), w: p => (p.y > CHIN_Y ? HEADW : pair(J.Head, J.Neck, .5)), open: true, round: .4 }) } },
} satisfies Record<string, Mane>
export type ManeName = keyof typeof MANES
const DOME: Rows = [hoop(15.2, 9.9, 12, 11.7, .1, 1.7), hoop(20, 9.8, 11.6, 11.5, 0, .9), hoop(24.8, 7.6, 8.8, 9.2, -.4), hoop(27.4, 3.4, 4, 4.2, -.8)]
const KNIT: Rows = [hoop(14.4, 9.7, 11.2, 12, 0, 3), hoop(18, 10.1, 11.6, 12.3, 0, 2.4), hoop(18.4, 9.6, 11, 11.8, 0, 2.3), hoop(24.4, 8.9, 10.2, 10.8, -.5, .8), hoop(28.6, 5, 5.7, 6.3, -1.3)]
/** A tail of hair from a knot. side = 0 down the back, 1 and -1 beside the head. */
function tail(c: Ctx, at: P3, len: number, r: number, side = 0) {
  const [x, y, z] = c.on([[at]])[0][0], R: [number, number, number, number][] = [[0, .8, 0, 0], [.12, 1, side ? 1.6 : 0, side ? 0 : -2.4], [.55, 1.05, side ? 2.6 : 0, side ? -.6 : -3], [1, .35, side ? 2.2 : 0, side ? -.8 : -1.8]]
  c.m.loft(R.map(([t, k, dx, dz]) => octo(6, 0, 0, 0, 1, 1, 1, .8).map(p => hp3([x + side * dx + p.x * r * k, y + (t < .2 ? .8 : 0) - len * t, z + dz + p.z * r * k * .8]))), { uv: (i, j) => F.hair.at(1 + j * 1.6, 4.6 - i * 1.4), w: p => (side ? HEADW : pair(J.Head, J.Neck, smooth(CHIN_Y + .08, CHIN_Y - .02, p.y) * .7)), b: F.hair.at(6, .2), crease: 34, round: .45 })
  const h = hp3([x + side * .3, y + .4, z - (side ? 0 : .8)]); brick(c.m, h, v3(r * .0098, r * .0036, r * .0098), HEADW, { uv: swatch(4) })
}

/* ------------------------------------------------------------------ *
 *  A WHOLE HEAD, out of the box of parts                              *
 * ------------------------------------------------------------------ */
export function marksOf(q: Paints): Marks { return shapeHead(q.face ? FACES[q.face].shape : {}) }
export function headOf(m: Mould, q: Paints, o: { /** dark glasses, by day and by night */ shades?: boolean; slope?: number; /** how thick the clothes are that a head cloth lies on */ over?: number } = {}) {
  const B = bodyOf(q), L = marksOf(q), M: Mane = MANES[q.mane], sx = Math.max(.98, L.t2[0] / 8, L.h3[0] / 8), sy = L.c14[1] / 20.8, on = (r: Rows): Rows => r.map(a => a.map(([x, y, z]): P3 => [x * sx, y > 6 ? 6 + (y - 6) * lerp(1, sy, .9) : y, z * lerp(1, sx, .4)]))
  head(m, L, M.ear, q.fat * .7); if (q.mane !== 'hijab' && q.mane !== 'bergo' && !M.veil) neck(m, B.neck, { back: q.female ? .06 : .14, slope: o.slope ?? (q.female ? 1.45 : 1.6) }); M.put({ m, q, B, over: o.over ?? 0, on }); if (o.shades) shades(m, L); else if (q.glasses) specs(m, L); return { B, L }
}
/** Two thin rims, a bridge and the arms. */
function specs(m: Mould, L: Marks) {
  const cx = (L.e1[0] + L.e4[0]) / 2, cy = 12.3, z0 = Math.max(L.b2[2], L.k1[2]) + .7, uv = swatch(7), w = () => HEADW, at = (s: number, a: number, r: number) => { const x = Math.cos(a) * r * 1.2; return hp3([s * (cx + x), cy + Math.sin(a) * r, z0 - (x > 0 ? x * x * .16 : 0)]) }
  for (const s of [1, -1]) { m.loft([2.15, 1.82].map(r => Array.from({ length: 8 }, (_, i) => at(s, (i / 8 + 1 / 16) * Math.PI * 2, r))), { uv, w, round: .2 }); const t = hp3([s * (cx + 2.4), cy + .9, z0 - 1.1]), e = hp3([s * (L.t2[0] + .5), cy + .7, -1.4]); m.loft([[t, t.clone().add(v3(0, -.0045, 0))], [e, e.clone().add(v3(0, -.0045, 0))]], { uv, w, open: true }) }
  const a = hp3([-(cx - 2.4), cy + .5, z0]), b = hp3([cx - 2.4, cy + .5, z0]); m.loft([[a, a.clone().add(v3(0, -.004, 0))], [b, b.clone().add(v3(0, -.004, 0))]], { uv, w, open: true })
}
/** Dark glasses: two broad lenses under one bar. Lens = colour 1 of the small parts. */
function shades(m: Mould, L: Marks) {
  const cx = (L.e1[0] + L.e4[0]) / 2, z0 = Math.max(L.b2[2], L.k1[2]) + .8, w = () => HEADW, P = (s: number, x: number, y: number, d = 0) => hp3([s * x, y, z0 - d - Math.max(0, x - cx) ** 2 * .16])
  for (const s of [1, -1]) { m.part(60, .8); const q = [[.55, 13.7], [cx + 2.7, 13.9], [cx + 2.5, 11.6], [cx + .9, 10.3], [cx - 1, 10.4], [.9, 11.8]].map(([x, y]) => P(s, x, y)), u = swatch(1)(), lit = [1.2, 1.5, .9, .8, .8, 1]; m.face(q.map((p, i) => m.v(p, HEADW, lit[i])), q.map(() => u), hp3([0, 12, 0])); const a = P(s, cx + 2.6, 13.6), e = hp3([s * (L.t2[0] + .6), 13, -1.6]); m.loft([a, e].map(p => [p, p.clone().add(v3(0, -.008, 0))]), { uv: swatch(7), w, open: true }) }
  m.loft([P(-1, .7, 13.6), P(1, .7, 13.6)].map(p => [p, p.clone().add(v3(0, -.007, 0))]), { uv: swatch(7), w, open: true })
}
export type HeadPaint = { /** colour of a hat or scarf, its second colour, its pattern */ hat?: string; hat2?: string; weave?: 'polos' | 'dinas' | 'jala' | 'rajut' | 'anyam' | 'bunga' | 'kotak' | 'garis' | 'plastik'; /** small mark on the front */ mark?: (b: Brush, x: number, y: number) => void; face?: Partial<FaceLook>; nail?: string; glove?: string; neck?: string; /** towel under the cap */ towel?: string; /** head cloth under a hat */ veil?: string }
export function paintHeadOf(b: Brush, q: Paints, o: HeadPaint = {}) {
  const L = marksOf(q), M: Mane = MANES[q.mane], P = FACES[q.face ?? 'bulat'].look as Partial<FaceLook>, old = YEARS[q.years].lines, kid = q.years === 'anak', her = q.female, hatC = o.hat ?? q.d, grey = q.years === 'tua'
  paintFace(b, L, {
    skin: q.skin, hair: q.hair, brow: her || kid ? blend(q.hair, q.skin, .14) : tone(q.hair, grey ? -.3 : -.15), browW: .9, lip: kid ? blend(q.skin, '#c25a4e', .45) : her ? blend(q.skin, old > .8 ? '#bd4a44' : '#c9433d', old > .8 ? .62 : .72) : blend(q.skin, '#8a4034', .5), age: old * (her ? .66 : .85), frown: !her, stubble: her || kid ? 0 : q.years === 'muda' ? .04 : .16, blush: kid ? .34 : her ? .3 : .08,
    tache: q.tache, goatee: q.goatee, burn: her || kid ? 0 : M.burn, bags: old * .7, lash: her ? .48 : kid ? .44 : .4, liner: her && !kid ? .75 * (1 - old * .6) : 0, soft: kid ? .32 : her ? lerp(.4, .5, old) : lerp(.8, .95, old), frame: M.hood ? 'hood' : undefined, grey: grey ? .6 : 0, ...P, ...o.face })
  paintSkin(b, q.skin, { nail: o.nail, glove: o.glove, neck: o.neck ?? (M.hood && her && !M.veil ? tone(hatC, -.4) : undefined) })
  if (q.mane === 'hijab' || q.mane === 'bergo' || q.mane === 'kerudung') { scarf(b, hatC, o); if (q.mane === 'kerudung') b.on(new Frame(F.ear.r, 0, 10, 0, 10), q.hair, () => b.dabs(26, 0, 0, 10, 10, [tone(q.hair, .3), tone(q.hair, -.35)], 6, .7, .5, 1.2)) }
  else if (q.mane === 'ikat') { b.on(F.hair, hatC, () => { stuff(b, hatC, o); b.fade(0, 0, 12, .9, tone(hatC, -.6), .7, 0); b.seam([0, .9, 12, .9], tone(hatC, .4), .1, .6) }) }
  else if (M.hat) { if (M.veil) scarf(b, o.veil ?? tone(hatC, -.2), { ...o, weave: 'polos' }, UNDER); else paintHair(b, q.hair, .3, 26, UNDER); if (q.mane === 'handuk') { const c = o.towel ?? tone(hatC, .4); b.on(TOWEL, c, () => { b.dabs(40, 0, 0, 12, 5, [tone(c, .3), tone(c, -.25)], .8, .16, .4); for (let x = .4; x < 12; x += 1.5) b.box(x, 0, x + .5, 5, tone(c, .45), .5); b.box(0, .4, 12, .8, tone(c, -.45), .9); b.fade(0, 3, 12, 5, tone(c, -.6), 0, .6) }) }
    b.on(HAT, hatC, () => { stuff(b, hatC, o); b.fade(0, 0, 12, .8, tone(hatC, -.7), .7, 0); o.mark?.(b, 6, 2.5) }) }
  else if (q.mane === 'gundul') { const S = (t: number) => flesh(q.skin, t); b.on(F.hair, q.skin, () => { b.wash(7, 0, 0, 12, 5, [S(.14), S(-.14)], 2, .35); b.fade(0, .5, 12, 2.6, tone(blend(q.skin, q.hair, .5), -.1), .34, .16); b.fade(0, 0, 12, .8, q.skin, .9, 0); b.fade(0, 2.6, 12, 4.6, S(.55), 0, .4); b.soft(4.4, 3.7, 1.1, .6, S(.9), .5) }) } // skin, and a shadow where hair would like to be
  else paintHair(b, q.hair, grey ? .2 : .32, 50)
}
/** What a hat or a kerchief is made of: x 0..12 round the head (6 = front), y 0..5 from the edge to the crown. */
function stuff(b: Brush, c: string, o: HeadPaint) {
  const T = (t: number) => tone(c, t), d = o.hat2 ?? T(.4); b.wash(9, 0, 0, 12, 5, [T(.22), T(-.2)], 2, .4); const w = o.weave ?? 'polos'
  if (w === 'polos') { b.dabs(20, 0, 0, 12, 5, [T(.2), T(-.22)], 2, .4, .2, 1.4); for (let i = 0; i <= 12; i += 2) b.seam([i, .8, i, 5], T(-.45), .09, .5); b.box(0, .75, 12, 1.05, d, .9) }
  if (w === 'dinas') { b.box(0, 0, 12, 1.32, d); b.seam([0, 1.36, 12, 1.36], T(-.6), .14, .8); b.seam([0, .12, 12, .12], tone(d, -.5), .1, .7); for (let i = 0; i <= 12; i += 2) b.seam([i, 1.4, i, 5], T(-.4), .08, .4); b.fade(0, 2.6, 12, 4, T(.4), .45, 0) }
  if (w === 'jala') { b.box(3.6, .6, 8.4, 5, d); b.dabs(8, 3.6, .8, 8.4, 5, [tone(d, .2), tone(d, -.2)], 1.6, .3, .25, 1.4); for (const [a, e] of [[0, 3.6], [8.4, 12]]) for (let x = a; x < e; x += .22) b.seam([x, .8, x, 5], T(-.4), .06, .45); b.box(0, 0, 12, .7, T(-.15)) }
  if (w === 'rajut') { for (let x = 0; x < 12; x += .34) { b.seam([x, 0, x, 5], T(-.5), .1, .55); b.seam([x + .14, 0, x + .14, 5], T(.35), .07, .4) } b.box(0, 1.8, 12, 2.2, d, .85); b.box(0, 2.6, 12, 2.8, d, .85) }
  if (w === 'anyam') { for (let y = 0; y < 5; y += .26) for (let x = ((y / .26) | 0) % 2 ? .2 : 0; x < 12; x += .4) b.box(x, y, x + .22, y + .16, T(((x * 7 + y * 13) | 0) % 3 ? .28 : -.34), .55); for (let i = 0; i < 12; i++) b.seam([i, 0, i, 5], T(-.5), .05, .4); if (o.hat2) b.box(0, 2.9, 12, 3.5, d, .95) }
  if (w === 'bunga') for (let y = .3, i = 0; y < 5; y += .85, i++) for (let x = (i % 2) * .6; x < 12; x += 1.2) { for (let k = 0; k < 5; k++) b.oval(x + Math.cos(k * 1.257) * .2, y + Math.sin(k * 1.257) * .2, .16, .12, d, .95, k * 1.257); b.oval(x, y, .1, .1, T(-.4)) }
  if (w === 'kotak') { for (let x = 0; x < 12; x += .9) b.box(x, 0, x + .4, 5, d, .5); for (let y = 0; y < 5; y += .8) b.box(0, y, 12, y + .35, d, .5) }
  if (w === 'garis') for (let y = 1.2; y < 5; y += 1) b.box(0, y, 12, y + .3, d, .9)
  if (w === 'plastik') { b.fade(0, 2, 12, 4, T(.7), 0, .5); b.box(5.3, .8, 6.7, 5, T(.12)); b.seam([5.3, .8, 5.3, 5], T(-.4), .08, .6); b.seam([6.7, .8, 6.7, 5], T(-.4), .08, .6); for (let i = 0; i < 18; i++) { const x = b.r.range(0, 12), y = b.r.range(1, 4.6); b.mark([x, y, x + b.r.range(.1, .5), y + b.r.range(-.2, .2)], .05, i % 2 ? T(.6) : T(-.5), .6) } b.fade(0, 0, 12, 1.4, '#8a7350', .45, 0) }
}
function scarf(b: Brush, c: string, o: HeadPaint, f = F.hair) {
  const H = (t: number) => tone(c, t), warm = blend(c, '#ff9a4a', .2); b.on(f, c, () => { b.wash(8, 0, 0, 12, 5, [H(.3), H(-.15)], 1.6, .4); if (o.weave && o.weave !== 'polos') stuff(b, c, o); b.fade(0, 1.4, 12, 3, H(.5), 0, .3); for (const [x, d] of [[.7, .4], [1.7, .7], [2.7, .9], [3.7, 1.2], [8.3, -1.2], [9.3, -.9], [10.3, -.7], [11.3, -.4]]) b.haze([x, .9, x + d * .4, 2.2, x + d, 4], .3, H(-.5), .45); b.fade(0, 0, 12, .8, H(-.5), .75, 0); b.seam([0, .95, 12, .95], H(-.5), .12, .5); b.seam([0, 1.07, 12, 1.07], H(.5), .12, .5) })
  b.on(SCARF, c, () => {
    b.wash(8, -58, 116, 58, 154, [H(.3), H(-.18), warm], 12, .35); if (o.weave && o.weave !== 'polos') for (let y = 118, i = 0; y < 150; y += 5, i++) for (let x = -58 + (i % 2) * 4; x < 58; x += 8) b.oval(x, y, 1.3, 1.1, o.hat2 ?? H(.5), .8)
    b.fade(-58, 134, 58, 150, H(.5), 0, .3); const v = (p: number[], w: number) => { b.haze(p, w, H(-.6), .6); b.haze(p.map((n, i) => (i % 2 ? n + w * .6 : n)), w * .8, H(.5), .35) }
    v([-19, 149, -8, 141, 1, 139, 10, 141.6, 20, 149], 2.6); v([-26, 146, -9, 133, 4, 130.4, 16, 135, 27, 144], 3); v([-13, 137, -7, 126, -6, 116], 2.4); v([17, 135, 13, 125, 14, 116], 2.4); for (const s of [1, -1]) for (const [a, d] of [[36, 33], [44, 43], [51, 52], [57, 57]]) v([s * a, 148, s * (a + d) / 2, 134, s * d, 116], 2.4)
    b.fade(-58, 156, 58, 147, H(-.6), .8, 0); b.box(-58, 116, 58, 119, H(-.2), .5); b.seam([-58, 119.4, 58, 119.4], H(.5), .5, .7) })
}

