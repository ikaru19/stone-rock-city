import * as THREE from 'three'
import type { Shell, Spec } from './vehicles'
import { P2, Rng, V3, v3 } from './util'
import { hematGambar } from './engine/hemat'
/* ------------------------------------------------------------------ *
 *  VEHICLES WITH A JOB: what is put on top of the plain shape, and    *
 *  what is painted on its sides. All names, signs and jokes are ours, *
 *  nothing here is the mark of a real service.                        *
 * ------------------------------------------------------------------ */
type Part = 'paint' | 'trim' | 'glass' | 'head' | 'tail'
const { sin, cos, PI } = Math, C = (s: string) => new THREE.Color(s), W = C('#fff'), X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1)
/** Simple solids in vehicle space, metres: x to the left, y up, z ahead. */
export class Tukang {
  constructor(private b: Shell) {}
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, m: Part = 'trim', taper = 1) { this.b.part(25); this.b.block(v3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), X, Y, x1 - x0, y1 - y0, z1 - z0, m, m === 'paint' ? W : C(c), taper) }
  /** the same on both sides */ pair(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, m: Part = 'trim') { this.box(x0, x1, y0, y1, z0, z1, c, m); this.box(-x1, -x0, y0, y1, z0, z1, c, m) }
  bar(a: V3, b: V3, r: number, c: string, n = 6, r1 = r) { this.b.part(45); this.b.tube(a, b, r, r1, 'trim', C(c), n) }
  /** An outline [z, y] drawn out along x. */
  slab(p: P2[], x0: number, x1: number, c: string, m: Part = 'trim', deg = 30) { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[1] * r[0] - r[1] * q[0] }); const o = a > 0 ? p : [...p].reverse(); this.b.part(deg); this.b.loft([x0, x1].map(x => o.map(([z, y]) => v3(x, y, z))), m, m === 'paint' ? W : C(c)) }
  /** Something round: a cabbage, a sack. */
  ball(x: number, y: number, z: number, r: number, h: number, c: string, n = 7, turn = 0) { this.b.part(75); this.b.loft([[-.86, .5], [-.35, .94], [.35, .94], [.86, .5]].map(([d, k]) => Array.from({ length: n }, (_, i) => { const t = turn - (i / n) * PI * 2; return v3(x + cos(t) * r * k, y + d * h, z + sin(t) * r * k) })), 'trim', C(c)) }
}
/** Where the lamps on the roof are, one half and the other, with their colours: [x, y, z, w, h, d]. `sirene.ts` puts light in them. */
export type Lampu = { a: number[][]; b: number[][]; ca: string; cb: string }
export const LAMPU: Record<string, (s: Spec) => Lampu> = {
  'reksa-mobil': s => ({ a: [[.28, s.H + .1, .05, .38, .09, .16]], b: [[-.28, s.H + .1, .05, .38, .09, .16]], ca: '#ffae3a', cb: '#f4f7ff' }),
  ambulans: s => ({ a: [[.36, s.H + .1, .78, .5, .11, .2], [.78, s.H - .2, -2.24, .12, .09, .06]], b: [[-.36, s.H + .1, .78, .5, .11, .2], [-.78, s.H - .2, -2.24, .12, .09, .06]], ca: '#ff1a10', cb: '#f6f8ff' }),
  damkar: s => ({ a: [[.42, s.H + .1, 1.86, .5, .12, .22], [.76, 2.27, -1.72, .16, .12, .16]], b: [[-.42, s.H + .1, 1.86, .5, .12, .22], [-.76, 2.27, -1.72, .16, .12, .16]], ca: '#ff1a10', cb: '#ff1a10' }),
}
/** The unlit lamps and what they stand on. */
function lamps(t: Tukang, l: Lampu, foot = '#25282b') { const all = [...l.a.map(q => [q, l.ca] as const), ...l.b.map(q => [q, l.cb] as const)]; for (const [[x, y, z, w, h, d], c] of all) t.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2, c); const [x, y, z, w, h, d] = l.a[0]; t.box(-x - w / 2 - .02, x + w / 2 + .02, y - h / 2 - .06, y - h / 2, z - d / 2 - .02, z + d / 2 + .02, foot); t.box(-(x - w / 2), x - w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2, foot) }
/** Grille of the vehicles with a flat face: three bars and a round nameless knob. */
const face = (t: Tukang, s: Spec, c: string, knob: string) => { const z = s.L / 2 - .055, y = s.belt - .3, w = s.grille ?? .34; for (let i = 0; i < 3; i++) t.box(-w, w, y - .075 + i * .06, y - .055 + i * .06, z - .02, z + .012, c); t.bar(v3(0, y, z), v3(0, y, z + .03), .05, knob, 10) }

export const BODI: Record<string, (b: Shell, s: Spec) => void> = {
  'reksa-mobil': (b, s) => lamps(new Tukang(b), LAMPU['reksa-mobil'](s)),
  /** A sticker on both front doors that says whose car it is not. */
  'dinas-mobil': (b, s) => { const t = new Tukang(b); for (const e of [1, -1]) { const x0 = s.W / 2 + .003, x = (d: number) => e * (x0 + d), q = (d0: number, d1: number, y0: number, y1: number, z0: number, z1: number, c: string) => t.box(Math.min(x(d0), x(d1)), Math.max(x(d0), x(d1)), y0, y1, z0, z1, c); q(-.02, .004, .6, .8, .2, .66, '#f2efe4'); q(0, .006, .6, .632, .2, .66, '#b3201c'); for (let i = 0; i < 2; i++) for (const [z0, w] of i ? [[.27, .1], [.4, .05], [.48, .12]] : [[.25, .06], [.33, .13], [.49, .11]]) q(0, .007, .735 - i * .055, .76 - i * .055, z0, z0 + w, '#2a2c2e') } t.bar(v3(.3, s.H - .03, -1.5), v3(.3, s.H + .3, -1.72), .006, '#17181a', 4, .003) },
  ambulans: (b, s) => {
    const t = new Tukang(b), H = s.H; face(t, s, '#8d9396', '#c8342c'); lamps(t, LAMPU.ambulans(s))
    t.box(-.3, .3, H - .02, H + .13, -.75, -.1, '#dfe2de'); for (let i = 0; i < 4; i++) t.box(-.24, .24, H + .02 + i * .025, H + .03 + i * .025, -.105, -.09, '#5a5e61') // air conditioner
    t.box(-.62, .62, .3, .36, -s.L / 2 - .13, -s.L / 2 + .04, '#3a3d40'); t.pair(s.W / 2 - .02, s.W / 2 + .03, .33, .38, -.32, .8, '#3a3d40') // steps
    t.pair(s.W / 2 - .008, s.W / 2 + .012, 1.16, 1.19, -2.05, -.45, '#8d9396') // rail of the sliding door
    for (const x of [-.62, .62]) t.box(x - .015, x + .015, 1.2, 1.7, -s.L / 2 + .01, -s.L / 2 + .035, '#3a3d40')
  },
  minibus: (b, s) => {
    const t = new Tukang(b), H = s.H; face(t, s, '#8d9396', '#e0762a')
    t.box(-.5, .5, H - .02, H + .15, -1.3, -.35, '#e6e4da'); for (let i = 0; i < 5; i++) t.box(-.42, .42, H + .148, H + .16, -1.2 + i * .17, -1.12 + i * .17, '#8d9396')
    for (const x of [-.66, .66]) { t.bar(v3(x, H + .1, .9), v3(x, H + .1, -.25), .014, '#8d9396'); for (const z of [.88, .3, -.23]) t.bar(v3(x, H - .06, z), v3(x, H + .1, z), .012, '#8d9396', 5) }
    // luggage of people who came for one night
    t.box(-.5, .02, H + .06, H + .3, .32, .82, '#7a3b34'); t.box(.08, .56, H + .06, H + .24, .1, .72, '#2f6f96'); t.ball(-.2, H + .18, -.02, .26, .16, '#c9a24a', 8); t.box(-.6, .6, H + .03, H + .06, -.2, .88, '#4a4d50')
    t.box(s.W / 2 - .02, s.W / 2 + .06, .32, .37, .1, 1.1, '#3a3d40'); t.box(s.W / 2 - .008, s.W / 2 + .012, 1.19, 1.22, -1.2, 0, '#8d9396')
  },
  'pikap-sayur': b => {
    const t = new Tukang(b), r = new Rng(41), wood = ['#b08a58', '#a27c4c', '#ba9663'], kol = ['#7fae57', '#94c069', '#6c9c4c', '#a7cb7c'], y0 = .84
    // crates in two layers, each with one kind of thing in it
    const crate = (x: number, y: number, z: number, what: string[], size: number) => { const w = .24, d = .19, h = .25; for (const e of [-1, 1]) { for (const k of [0, 1]) t.box(x - w, x + w, y + .02 + k * .12, y + .11 + k * .12, z + e * d - .012, z + e * d + .012, r.pick(wood)); for (const k of [0, 1]) t.box(x + e * w - .012, x + e * w + .012, y + .02 + k * .12, y + .11 + k * .12, z - d, z + d, r.pick(wood)) } t.box(x - w, x + w, y, y + .02, z - d, z + d, '#8a6a42'); t.box(x - w + .02, x + w - .02, y + .02, y + h - .1, z - d + .02, z + d - .02, what[0]); const n = Math.max(1, Math.round((d - .02) / size)), m = Math.max(2, Math.round((w - .02) / size)); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) t.ball(x - w + ((i + .5) * w * 2) / m + r.range(-.01, .01), y + h - .05 + r.range(-.01, .03), z - d + ((j + .5) * d * 2) / n, size * .98, size * .9, r.pick(what), 6, r.range(0, 1)) }
    const goods: [string[], number][] = [[kol, .12], [['#d9632b', '#e3742f'], .062], [kol, .12], [['#c23a2c', '#d24a34'], .068], [['#e6e3cf', '#d9dcc0'], .09], [kol, .12]]
    let i = 0; for (const z of [.08, -.4, -.88, -1.36]) for (const x of [-.52, 0, .52]) { const [g, k] = goods[(i * 5 + 1) % goods.length]; crate(x, y0, z, g, k); if (z < 0 && z > -1.2 && x < .4) { const [g2, k2] = goods[(i * 3 + 2) % goods.length]; crate(x + .02, y0 + .27, z, g2, k2) } i++ }
    // leeks and long beans, tied together, look over the side
    for (const [x, z] of [[.58, -.4], [.54, -.88]]) for (let k = 0; k < 7; k++) { const a = v3(x + r.range(-.06, .06), y0 + .3, z - .16), e = v3(x + r.range(-.04, .16), y0 + .44 + r.range(0, .06), z + .34 + r.range(-.05, .05)); t.bar(a, a.clone().lerp(e, .45), .016, '#eef0dc', 5); t.bar(a.clone().lerp(e, .45), e, .016, r.pick(['#4f8a3c', '#5e9a46']), 5, .03) }
    for (const [x, z, c] of [[-.45, -1.8, '#d8cfae'], [.05, -1.82, '#c9d0b4'], [.5, -1.78, '#d8cfae']] as const) t.ball(x, y0 + .16, z, .23, .18, c, 8, .3) // sacks, put on last
    t.bar(v3(-.84, 1.2, -.64), v3(.84, 1.24, -.64), .012, '#2f6fd0', 5); for (const e of [-1, 1]) t.box(e * .858 - .01, e * .858 + .01, .92, 1.21, -.67, -.61, '#2f6fd0')
  },
  damkar: (b, s) => {
    const t = new Tukang(b), x = .92; face(t, s, '#d9dcd8', '#e8b23a'); lamps(t, LAMPU.damkar(s))
    t.box(-x, x, 1.08, 2.2, -1.95, .86, '', 'paint'); t.box(-x, x, 1.08, 1.7, -2.82, -1.95, '', 'paint'); t.box(-x - .012, x + .012, 2.18, 2.23, -1.97, .88, '#c9ccc9'); t.box(-x - .012, x + .012, 1.68, 1.73, -2.84, -1.95, '#c9ccc9')
    for (const e of [1, -1]) { // roller shutters with a bright strip under each
      for (const [z0, z1] of [[.02, .78], [-.86, -.06], [-1.86, -.96]]) { const a = Math.min(e * x, e * (x + .016)), c = Math.max(e * x, e * (x + .016)); t.box(a, c, 1.22, 2.08, z0, z1, '#b9bdbf'); for (let i = 1; i < 9; i++) t.box(e > 0 ? x + .012 : -x - .022, e > 0 ? x + .022 : -x - .012, 1.22 + i * .096, 1.232 + i * .096, z0 + .02, z1 - .02, '#8d9294'); t.box(e > 0 ? x + .012 : -x - .03, e > 0 ? x + .03 : -x - .012, 1.25, 1.29, (z0 + z1) / 2 - .1, (z0 + z1) / 2 + .1, '#3a3d40') }
      t.box(e > 0 ? x : -x - .02, e > 0 ? x + .02 : -x, 1.2, 1.62, -2.72, -2.08, '#c9ccc9'); for (const [y, z] of [[1.5, -2.25], [1.5, -2.5], [1.3, -2.38]]) { t.bar(v3(e * (x + .01), y, z), v3(e * (x + .05), y, z), .05, '#e8b23a', 8); t.bar(v3(e * (x + .05), y, z), v3(e * (x + .06), y, z), .026, '#17181a', 8) }
    }
    // reel with the hose at the back
    t.bar(v3(-.42, 1.98, -2.36), v3(.42, 1.98, -2.36), .19, '#e9e2c8', 14); for (let i = 0; i < 6; i++) t.bar(v3(-.38 + i * .14, 1.98, -2.36), v3(-.32 + i * .14, 1.98, -2.36), .2, '#d8cfae', 14); for (const e of [-1, 1]) { t.bar(v3(e * .42, 1.98, -2.36), v3(e * .45, 1.98, -2.36), .27, '#c3271f', 14); t.box(e * .47 - .02, e * .47 + .02, 1.72, 2.04, -2.42, -2.3, '#3a3d40') } t.bar(v3(.2, 1.84, -2.5), v3(.28, 1.2, -2.86), .03, '#e9e2c8', 7); t.bar(v3(.28, 1.2, -2.86), v3(.29, 1.02, -2.88), .034, '#e8b23a', 7, .02)
    // the ladder reaches over the cab, as they all do
    for (const e of [-.21, .21]) t.box(e + .28 - .02, e + .28 + .02, 2.44, 2.5, -2.5, 1.5, '#d9dcd8'); for (let z = -2.35; z < 1.45; z += .33) t.bar(v3(.08, 2.47, z), v3(.48, 2.47, z), .016, '#d9dcd8', 5); for (const z of [-1.6, .5]) t.box(0, .56, 2.22, 2.44, z - .03, z + .03, '#3a3d40')
    t.bar(v3(-.42, 2.22, -.5), v3(-.42, 2.4, -.5), .07, '#c3271f', 9); t.bar(v3(-.42, 2.42, -.62), v3(-.42, 2.5, .1), .055, '#3a3d40', 8, .035) // water gun
    t.box(-.86, .86, .5, .7, s.L / 2 - .06, s.L / 2 + .07, '#f2efe6'); for (let i = 0; i < 6; i++) t.box(-.8 + i * .28, -.66 + i * .28, .5, .7, s.L / 2 + .068, s.L / 2 + .076, '#c3271f')
  },
  'truk-sampah': (b, s) => {
    const t = new Tukang(b), r = new Rng(17), x = .92; face(t, s, '#5a5e61', '#4f8a3c')
    t.slab([[.86, 1.08], [-1.8, 1.08], [-1.8, 2.12], [.6, 2.12], [.86, 1.9]], -x, x, '', 'paint'); for (const z of [.74, .5, -1.5, -1.74]) t.pair(x - .005, x + .04, 1.1, 2.1, z - .035, z + .035, '#e0a02a'); for (const y of [1.1, 2.1]) t.pair(x - .005, x + .045, y - .035, y + .035, -1.8, y > 2 ? .62 : .8, '#e0a02a')
    // the open mouth at the back, never quite empty
    for (const e of [-1, 1]) t.slab([[-1.8, 1.0], [-2.78, 1.0], [-2.84, 1.34], [-2.35, 2.12], [-1.8, 2.12]], e * x - .03, e * x + .03, '', 'paint'); t.box(-x, x, .98, 1.05, -2.8, -1.8, '#2c2f31'); t.box(-x, x, 1.05, 1.32, -2.84, -2.78, '#3a3d40'); t.box(-.89, .89, 1.05, 2.05, -1.86, -1.8, '#1d1f20'); t.bar(v3(-.9, 2.04, -2.36), v3(.9, 2.04, -2.36), .05, '#8d9294', 8)
    const bag = ['#202326', '#2b2f33', '#e6e6df', '#3f6f96', '#202326', '#b5402f']; for (let i = 0; i < 9; i++) t.ball(r.range(-.62, .62), 1.2 + r.range(0, .24), -2.1 - r.range(0, .5), r.range(.17, .27), r.range(.14, .22), r.pick(bag), 7, r.range(0, 1)); for (let i = 0; i < 11; i++) t.ball(r.range(-.62, .62), 2.14 + r.range(0, .08), r.range(-1.55, .45), r.range(.2, .32), r.range(.12, .2), r.pick(bag), 7, r.range(0, 1))
    t.bar(v3(-.45, 2.2, -.9), v3(-.3, 2.52, -1.35), .035, '#8a6a42', 6); t.box(.1, .55, 2.16, 2.36, -.4, -.05, '#c9a878') // a chair leg and a box
    // broom and shovel on the side, and the bear that every crew ties to the front
    for (const [z, c] of [[.18, '#c9a24a'], [.34, '#8d9294']] as const) { t.bar(v3(x + .06, 1.2, z), v3(x + .06, 2.2, z + .12), .014, '#a27c4c', 5); t.box(x + .035, x + .085, 1.12, 1.3, z - .09, z + .07, c) }
    { const z = s.L / 2 + .06, y = .86, c = '#b98a5a'; t.ball(0, y, z, .11, .13, c, 8); t.ball(0, y + .2, z + .01, .09, .085, c, 8); for (const e of [-1, 1]) { t.ball(e * .075, y + .28, z, .032, .032, c, 6); t.ball(e * .1, y - .1, z + .05, .045, .05, c, 6); t.ball(e * .12, y + .05, z + .03, .04, .06, c, 6); t.ball(e * .032, y + .22, z + .095, .012, .012, '#17181a', 5) } t.ball(0, y + .18, z + .095, .03, .022, '#e6d3b3', 6) }
  },
  'truk-hijau': (b, s) => {
    const t = new Tukang(b), h = 2.62, y0 = 1.5, w = .93, cloth = '#454d34', dark = '#23271b'; face(t, s, '#3c432e', '#3c432e')
    // canvas over hoops: the cross-section is drawn out along the lorry
    const arch = (k: number, up = 0) => { const p: P2[] = [[w, y0 - .14], [w, 2.2], [w * .9, 2.42], [w * .62, 2.55], [0, h]]; const o = [...p, ...p.slice(0, -1).reverse().map(([x, y]): P2 => [-x, y])]; return o.map(([x, y]): P2 => [x * k, y + up]) }
    const run = (k: number, up: number, z0: number, z1: number, c: string) => { b.part(35); b.loft([z0, z1].map(z => arch(k, up).map(([x, y]) => v3(x, y, z))), 'trim', C(c)) }
    run(1, 0, -2.8, .86, cloth); for (const z of [.8, .1, -.62, -1.34, -2.06, -2.74]) run(1.012, .012, z - .025, z + .025, '#3a412b')
    for (const e of [-1, 1]) for (let z = -2.6; z < .8; z += .36) t.bar(v3(e * (w + .012), 1.42, z), v3(e * (w + .012), 1.58, z + .05), .008, '#c9c2a4', 4) // cord
    { const z = -2.806, p = arch(.86, -.06).map(([x, y]) => v3(x, Math.max(y, y0 + .02), z)); b.part(20); for (let i = 1; i < p.length - 1; i++) b.tri(p[0], p[i], p[i + 1], 'trim', C(dark)) } t.box(-.8, -.5, 1.52, 2.3, -2.83, -2.8, '#3f472f'); t.box(-.76, .76, 1.62, 1.68, -2.82, -2.8, '#6b5a45') // open at the back, one flap down, a bench inside
    t.box(-.5, .5, s.H - .02, s.H + .05, 1.1, 1.2, '#3a412b'); t.box(-.88, .88, .48, .66, s.L / 2 - .06, s.L / 2 + .06, '#33392a'); t.bar(v3(-.62, 1.02, s.L / 2 - .02), v3(-.62, 1.02, s.L / 2 + .05), .07, '#17181a', 9)
    t.bar(v3(-.98, .78, -.2), v3(-.98, .78, -.62), .16, '#33392a', 10) // spare can
  },
}

/* ---------------- paint ---------------- */
type Ctx = CanvasRenderingContext2D
const FONT = '"Trebuchet MS",Verdana,sans-serif', N = 1024
/** Draws in metres: along the vehicle, and up from the ground. Text reads from outside on every side. */
export class Cat {
  e = document.createElement('canvas'); c: Ctx; H: number
  constructor(private s: Spec, base: string) { this.e.width = this.e.height = N; this.c = this.e.getContext('2d')!; this.H = s.tall ?? s.H; this.c.fillStyle = base; this.c.fillRect(0, 0, N, N) }
  /** z -> across the picture, y -> down the picture, for the left (1) and the right side (-1). */
  private at(side: 1 | -1, z: number, y: number): P2 { return [(.5 - (side * z) / this.s.L) * N, (side > 0 ? 768 : 512) + (1 - y / this.H) * 256] }
  band(z0: number, z1: number, y0: number, y1: number, col: string, skew = 0) { for (const e of [1, -1] as const) { const c = this.c; c.fillStyle = col; c.beginPath(); for (const [i, [z, y]] of [[z0, y0], [z1, y0], [z1 + skew, y1], [z0 + skew, y1]].entries()) { const q = this.at(e, z, y); i ? c.lineTo(...q) : c.moveTo(...q) } c.fill() } }
  private put(x: number, y: number, kx: number, ky: number, f: (c: Ctx) => void) { const c = this.c; c.save(); c.translate(x, y); c.scale(kx, ky); f(c); c.restore() }
  /** `f` draws around the origin, one unit is a metre, y goes down. */
  both(z: number, y: number, f: (c: Ctx, side: 1 | -1) => void) { for (const e of [1, -1] as const) { const [px, py] = this.at(e, z, y); this.put(px, py, N / this.s.L, 256 / this.H, c => f(c, e)) } }
  end(back: boolean, x: number, y: number, f: (c: Ctx) => void) { this.put((back ? 768 : 256) + (x / this.s.W) * 512, (1 - y / this.H) * 256, 512 / this.s.W, 256 / this.H, f) }
  endBand(back: boolean, y0: number, y1: number, col: string) { this.c.fillStyle = col; this.c.fillRect(back ? 512 : 0, (1 - y1 / this.H) * 256, 512, ((y1 - y0) / this.H) * 256) }
  roof(col: string) { this.c.fillStyle = col; this.c.fillRect(0, 256, N, 256) }
  top(z: number, f: (c: Ctx) => void) { this.put((z / this.s.L + .5) * N, 384, N / this.s.L, 256 / this.s.W, f) }
  tex() { const t = new THREE.CanvasTexture(this.e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return hematGambar(t) }
}
/** Words, h metres high, never wider than `most`. */
export const tulis = (c: Ctx, s: string, x: number, y: number, h: number, col: string, most = 9, bold = 900, align: CanvasTextAlign = 'center') => { c.save(); c.translate(x, y); c.font = `${bold} 100px ${FONT}`; const k = Math.min(h / 74, most / Math.max(1, c.measureText(s).width)); c.scale(k, h / 74); c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, 0, 4); c.restore() }
export const disc = (c: Ctx, x: number, y: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill() }
/** The ambulance: a heart with a sticking plaster on it. */
const hati = (c: Ctx, r: number) => { c.save(); c.scale(r, r); disc(c, 0, 0, 1, '#f6f5ee'); c.fillStyle = '#c8342c'; c.beginPath(); c.moveTo(0, .72); c.bezierCurveTo(-1.05, -.05, -.62, -.85, 0, -.36); c.bezierCurveTo(.62, -.85, 1.05, -.05, 0, .72); c.fill(); c.rotate(-.7); c.fillStyle = '#e9c79a'; c.beginPath(); c.roundRect(-.52, -.15, 1.04, .3, .15); c.fill(); c.fillStyle = '#d9b080'; c.fillRect(-.17, -.15, .34, .3); c.restore() }
/** The fire brigade: a drop that looks at a very small flame. */
const tetes = (c: Ctx, r: number) => { c.save(); c.scale(r, r); disc(c, 0, 0, 1, '#f4e9c9'); c.fillStyle = '#2f6f96'; c.beginPath(); c.moveTo(-.18, -.74); c.bezierCurveTo(.1, -.3, .34, -.02, .34, .26); c.arc(-.16, .26, .5, 0, PI); c.bezierCurveTo(-.66, -.02, -.42, -.3, -.18, -.74); c.fill(); c.fillStyle = '#e8762a'; c.beginPath(); c.moveTo(.6, -.02); c.bezierCurveTo(.82, .2, .82, .5, .6, .54); c.bezierCurveTo(.4, .5, .44, .24, .6, -.02); c.fill(); disc(c, .02, .2, .06, '#f4e9c9'); disc(c, -.28, .2, .06, '#f4e9c9'); c.restore() }
/** The cleaners: a broom with a halo of flies. */
const sapu = (c: Ctx, r: number) => { c.save(); c.scale(r, r); disc(c, 0, 0, 1, '#f1ecd9'); c.save(); c.rotate(.5); c.fillStyle = '#8a6a42'; c.fillRect(-.06, -.78, .12, .9); c.fillStyle = '#c9a24a'; c.beginPath(); c.moveTo(-.14, .1); c.lineTo(.14, .1); c.lineTo(.36, .74); c.lineTo(-.36, .74); c.fill(); c.fillStyle = '#c8342c'; c.fillRect(-.17, .1, .34, .1); c.restore(); for (const [x, y] of [[.46, -.42], [.66, -.06], [.2, -.7]]) disc(c, x, y, .055, '#2a2c2e'); c.restore() }
export const KULIT: Record<string, (s: Spec) => THREE.Texture> = {
  ambulans: s => {
    const p = new Cat(s, '#f3f4f0'), red = '#c8342c'; p.band(-3, 3, .74, .9, red); p.band(-3, 3, .94, .965, red); p.band(-3, -.7, .74, .9, '#2f8f7a'); p.band(-.7, -.62, .74, .9, '#f3f4f0')
    p.both(-1.32, 1.62, c => { tulis(c, 'AMBULANS', 0, -.1, .2, red, 1.55); tulis(c, 'Sabar, ini juga buru-buru', 0, .14, .085, '#33403c', 1.5, 700) }); p.both(.62, .5, c => tulis(c, 'STEENBERG', 0, 0, .09, '#33403c', .7, 800)); p.both(-2.12, .56, c => hati(c, .13)); p.both(.02, .54, c => hati(c, .14))
    p.end(false, 0, 1.0, c => { c.scale(-1, 1); tulis(c, 'AMBULANS', 0, 0, .1, red, 1) }); p.endBand(true, .74, .9, red); p.end(true, 0, 1.06, c => tulis(c, 'AMBULANS', 0, 0, .12, red, 1.1)); p.end(true, 0, .82, c => tulis(c, 'Kalau kebut, tolong. Kalau pelan, macet.', 0, 0, .07, '#fff', 1.4, 700)); p.top(-1.3, c => { c.rotate(-PI / 2); hati(c, .42) }); return p.tex()
  },
  minibus: s => {
    const p = new Cat(s, '#f1efe6'), teal = '#2f8f8a', or = '#e0762a'; p.band(-3, 3, .3, .62, teal); p.band(-3, -.9, .62, 1.02, teal, .5); p.band(-1.0, -.72, .62, 1.02, or, .5); p.band(-.6, -.46, .62, 1.02, or, .5)
    p.both(-1.72, .82, c => { tulis(c, 'ROMBONGAN', 0, -.05, .17, '#fff6e2', 1.5); tulis(c, 'wisata cepat, foto lama', 0, .13, .08, '#fff6e2', 1.4, 700) }); p.both(.62, .84, c => tulis(c, 'Turun semua ya, Bu', 0, 0, .085, teal, 1, 700))
    p.endBand(false, .3, .62, teal); p.endBand(true, .3, .62, teal); p.end(true, 0, 1.06, c => tulis(c, 'JAM KUMPUL: TADI', 0, 0, .1, or, 1.3)); p.endBand(true, .62, .68, or); return p.tex()
  },
  damkar: s => {
    const p = new Cat(s, '#c3271f'), kr = '#f4e9c9'; p.band(-3, 1.02, 1.1, 1.17, kr); p.band(1.0, 3, .955, 1.065, kr); p.band(1.0, 3, 1.085, 1.105, '#e8b23a')
    p.both(1.74, 1.205, c => tulis(c, 'DAMKAR', 0, 0, .15, kr, 1.1)); p.both(1.74, 1.008, c => tulis(c, 'PADAM DULU, FOTO NANTI', 0, 0, .075, '#8c1a14', 1.3, 800)); p.both(-.55, 2.15, c => tulis(c, 'STEENBERG', 0, 0, .06, kr, 1)); p.both(2.38, 1.5, c => tetes(c, .1))
    p.endBand(false, .84, .92, kr); p.end(true, 0, 1.5, c => { tulis(c, 'JAGA JARAK', -.0, -.08, .13, kr, 1.4); tulis(c, 'yang di depan apinya', 0, .1, .08, kr, 1.4, 700) }); p.end(false, 0, 1.24, c => tetes(c, .08)); return p.tex()
  },
  'truk-sampah': s => {
    const p = new Cat(s, '#3f8557'), or = '#e9ae3a'; p.band(1.0, 3, .95, 1.07, or)
    p.both(-.66, 1.66, c => { tulis(c, 'TRUK WANGI', 0, -.1, .22, '#f7f1dc', 1.42); tulis(c, 'Kebersihan Steenberg', 0, .1, .09, or, 1.4, 800); tulis(c, 'besok juga kotor lagi', 0, .24, .075, '#f7f1dc', 1.4, 700) }); p.both(1.2, 1.1, c => sapu(c, .15)); p.both(1.86, 1.006, c => tulis(c, 'KEBERSIHAN', 0, 0, .085, '#2c5a3c', .9, 900))
    p.endBand(false, .8, .92, or); return p.tex()
  },
}
