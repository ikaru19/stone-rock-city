import { angka, jenisKendaraan } from '../kendaraan/daftar'
import * as THREE from 'three'
import { Rng, clamp, v3 } from '../util'
import { Shell, helmetGeo, motorGeo } from '../vehicles'
import type { Space } from '../player'
import type { Ride, XZ } from './types'
import { Cast, Body, Env, Form, Mover, Part, Physics } from './physics'

/**
 * Things on the street that can be knocked about. All of them are drawn in one go; those that lie still cost nothing.
 * Host: `new Props(scene, envFrom(space, collide, h))`, `add(kind, spot)`, then once a frame `update(dt, player, walkers, wheels)`.
 */
export type Kind = 'kursi' | 'bangku' | 'cone' | 'tong' | 'peti' | 'gas' | 'galon' | 'pot' | 'papan' | 'helm' | 'kardus' | 'gerobak' | 'motor' | 'buah' | 'pecahan' | 'tanaman' | 'sepeda' | 'pintu' | 'spion'
/** What it sounds like: see NOISES. */
export type Noise = 'plastik' | 'kayu' | 'karet' | 'tong' | 'besi' | 'air' | 'gerabah' | 'kardus' | 'buah' | 'motor' | 'seng'
type Info = {
  name: string; /** kilograms */ kg: number; noise: Noise; /** height, for stacking and tripping */ H: number; form: Form; /** drawing, one or more colourings of it */ geo: string[]; tint?: string[]
  /** how far away it is still drawn */ far: number; lean?: number
}
/** Walls and ground of the town in the way physics.ts wants them. */
export function envFrom(space: Pick<Space, 'floor' | 'push' | 'ray'>, collide: (p: XZ, r: number) => boolean, h: (x: number, z: number) => number): Env {
  const o = v3(), d = v3(); return {
    ground: (x, z, top) => { const g = space.floor(x, z, top), n = h(x, z); return g > n - .6 ? g : n },
    wall: (p, y, r) => { const a = collide(p, r), b = space.push(p, y - .43, r); return a || b }, // `push` looks from .43 above the given height upwards
    ray: (ox, oy, oz, dx, dy, dz, max) => space.ray(o.set(ox, oy, oz), d.set(dx, dy, dz), max),
  }
}

/* ------------------------------------------------------------------ *
 *  HOW THEY LOOK: own designs, closed solids, colour in the corners.  *
 *  White parts take the colour of the single thing.                   *
 * ------------------------------------------------------------------ */
const C = (s: string) => new THREE.Color(s), X = v3(1, 0, 0), Y = v3(0, 1, 0), TAU = Math.PI * 2
class Make {
  s = new Shell()
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, t = 1) { this.s.part(25).block(v3(x, y, z), X, Y, w, h, d, 'trim', C(c), t); return this }
  /** Block that leans: up points along (0, cos a, sin a). */
  tilt(x: number, y: number, z: number, w: number, h: number, d: number, a: number, c: string) { this.s.part(25).block(v3(x, y, z), X, v3(0, Math.cos(a), Math.sin(a)), w, h, d, 'trim', C(c)); return this }
  bar(a: number[], b: number[], r0: number, r1: number, c: string, n = 6) { this.s.part(50).tube(v3(...a), v3(...b), r0, r1, 'trim', C(c), n); return this }
  /** Turned shape from the bottom up: height, radius, colour of the band above it. */
  turn(rows: [number, number, string][], n = 12, x = 0, z = 0, deg = 42) {
    const b = this.s.part(deg), R = rows.map(([y, r]) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return v3(x + Math.sin(t) * r, y, z + Math.cos(t) * r) })), last = R.length - 1
    for (let j = 0; j < last; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(R[j][i], R[j][k], R[j + 1][k], R[j + 1][i], 'trim', C(rows[j][2])) }
    for (let i = 1; i < n - 1; i++) { b.tri(R[0][0], R[0][i + 1], R[0][i], 'trim', C(rows[0][2])); b.tri(R[last][0], R[last][i], R[last][i + 1], 'trim', C(rows[last][2])) } return this
  }
  ball(x: number, y: number, z: number, r: number, c: string, n = 7, m = 5, sy = 1) { return this.turn(Array.from({ length: m + 1 }, (_, j) => { const a = -Math.PI / 2 + ((j + (j ? 0 : .18) - (j === m ? .18 : 0)) / m) * Math.PI; return [y + Math.sin(a) * r * sy, Math.cos(a) * r, c] }), n, x, z, 80) }
  wheel(x: number, y: number, z: number, r: number, w: number, c = '#1b1b1c') { this.bar([x - w / 2, y, z], [x + w / 2, y, z], r, r, c, 14); return this.bar([x - w * .62, y, z], [x + w * .62, y, z], r * .72, r * .72, '#a9aeb0', 12).bar([x - w * .8, y, z], [x + w * .8, y, z], r * .16, r * .16, '#5a5f62', 6) }
  geo() { return this.s.build(1, 1, 1).trim!.geo() }
}
const APPLES = ['#c4352b', '#d9583a', '#8fae3a', '#cf3f33', '#d8b13a', '#b82c2a', '#9fbb45'], WOOD = '#c99a62', DARKWOOD = '#a87443'
const crate = (full: boolean) => {
  const m = new Make(), w = .25, d = .19; for (const s of [-1, 1]) { for (const y of [.045, .14, .235]) m.box(0, y, s * (d - .008), w * 2, .075, .016, WOOD).box(s * (w - .008), y, 0, .016, .075, d * 2 - .034, '#bf8f58'); for (const q of [-1, 1]) m.box(s * (w - .03), .14, q * (d - .03), .032, .27, .032, DARKWOOD) } m.box(0, .012, 0, w * 2 - .034, .02, d * 2 - .034, DARKWOOD)
  if (full) { const r = new Rng(3); m.box(0, .13, 0, .44, .16, .32, '#8c3a2a'); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) m.ball(-.165 + i * .11 + r.range(-.01, .01), .235 + (i === 1 || i === 2 ? .03 : 0), -.115 + j * .115, .056, APPLES[(i * 3 + j * 2) % 7], 6, 4) } return m.geo()
}
const leaves = (m: Make, y: number, r: number, n: number, seed: number) => { const q = new Rng(seed); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + q.range(-.3, .3), u = q.range(.45, 1), d = v3(Math.sin(a) * u, 1.25 - u * .55, Math.cos(a) * u).normalize(), side = v3(Math.cos(a), 0, -Math.sin(a)), L = r * q.range(.85, 1.2), c = C(['#3f8a45', '#57a24c', '#2f7440', '#74b255'][i % 4]); m.s.part(20).block(v3(d.x * L * .5, y + d.y * L * .5, d.z * L * .5), side, v3().crossVectors(d, side), .075, .012, L, 'trim', c, .25) } return m }
/** An everyday town bicycle, our own drawing: one sloping tube, bars that come back to the rider, mudguards, a rack for the shopping and a chain that lives behind a tin plate. */
const bicycle = (c: string) => {
  const m = new Make(), S = m.s, R = .33, TY = '#1b1b1c', RIM = '#b4b9bb', D = '#2a2b2d', arc = (z: number, r: number, a0: number, a1: number, n: number, w: number, h: number, k: string, deg = 60) => { const P = Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n, s = Math.sin(a), q = Math.cos(a), p = (x: number, o: number) => v3(x, R + q * (r + o), z + s * (r + o)); return [p(-w, -h), p(w, -h), p(w, h), p(-w, h)] }); S.part(deg); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; S.quad(P[i][j], P[i][e], P[i + 1][e], P[i + 1][j], 'trim', C(k)) } }
  for (const z of [.54, -.51]) { arc(z, R - .017, 0, TAU, 18, .016, .017, TY); arc(z, R - .043, 0, TAU, 18, .011, .009, RIM); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, y = Math.cos(a) * (R - .05), q = Math.sin(a) * (R - .05); m.bar([0, R - y, z - q], [0, R + y, z + q], .0028, .0028, RIM, 3) } m.bar([-.045, R, z], [.045, R, z], .014, .014, RIM, 6) }
  arc(.54, R + .022, -1.75, .55, 9, .028, .004, c); arc(-.51, R + .022, -1.95, 1.2, 11, .028, .004, c)
  const T = (a: number[], b: number[], r = .016, k = c, n = 6) => m.bar(a, b, r, r, k, n); T([0, .8, .42], [0, .6, -.16], .017); T([0, .73, .435], [0, .29, -.02], .019); T([0, .28, -.015], [0, .82, -.2], .016); T([0, .86, .405], [0, .68, .455], .022); T([0, .79, -.19], [0, .92, -.235], .012, RIM)
  for (const s of [-1, 1]) { T([s * .02, .68, .455], [s * .042, R, .54], .011); T([s * .02, .66, -.15], [s * .045, R, -.51], .009); T([s * .025, .29, -.02], [s * .045, R, -.51], .011); T([0, 1.0, .4], [s * .19, 1.03, .36], .011, RIM); T([s * .19, 1.03, .36], [s * .285, .99, .19], .011, RIM); T([s * .28, .992, .2], [s * .3, .975, .08], .017, D); T([s * .05, .72, -.42], [s * .05, R, -.52], .005, RIM, 4); T([s * .05, .285 + s * .13, -.02 - s * .08], [s * .15, .285 + s * .13, -.02 - s * .08], .016, D, 4); T([s * .035, .285, -.02], [s * .055, .285 + s * .13, -.02 - s * .08], .009, RIM, 4) }
  T([0, .85, .405], [0, 1.01, .4], .012, RIM); m.box(0, .725, -.52, .12, .012, .36, RIM); m.box(-.062, .32, -.25, .012, .1, .52, c); T([0, .29, -.05], [.15, .015, -.12], .008, RIM, 4); m.ball(0, .84, .5, .042, '#d8d5c6', 8, 5).box(0, .56, -.86, .05, .035, .015, '#a31f18')
  S.part(50).loft([[-.36, .085, .03], [-.31, .1, .036], [-.22, .085, .034], [-.12, .035, .028], [-.07, .025, .018]].map(([z, x, h]) => Array.from({ length: 8 }, (_, i) => { const a = ((i + .5) / 8) * TAU; return v3(Math.cos(a) * x, .945 + Math.sin(a) * h, z) })), 'trim', C('#3b2a20')); return m.geo()
}
const GEOS: Record<string, () => THREE.BufferGeometry> = {
  kursi: () => { const m = new Make(), W = '#ffffff', S = '#e9e9e9'; m.box(0, .432, .01, .43, .03, .42, W).box(0, .405, .215, .43, .05, .018, S); for (const s of [-1, 1]) { m.bar([s * .205, 0, .2], [s * .18, .42, .185], .017, .024, W, 5).bar([s * .205, 0, -.225], [s * .175, .43, -.18], .017, .024, W, 5).bar([s * .175, .43, -.18], [s * .185, .8, -.245], .022, .018, W, 5).box(s * .2, .405, 0, .016, .05, .38, S) } for (const x of [-.1, 0, .1]) m.tilt(x, .61, -.212, .05, .32, .014, -.17, S); return m.tilt(0, .785, -.243, .4, .075, .024, -.17, W).tilt(0, .47, -.187, .36, .05, .018, -.17, W).geo() },
  bangku: () => { const m = new Make(); m.box(0, .44, .068, .9, .035, .125, WOOD).box(0, .44, -.068, .9, .035, .125, '#c08f57'); for (const s of [-1, 1]) { for (const z of [-1, 1]) m.bar([s * .36, 0, z * .12], [s * .33, .425, z * .085], .022, .022, DARKWOOD, 4); m.box(s * .335, .39, 0, .045, .06, .23, DARKWOOD).box(s * .35, .15, 0, .03, .035, .2, DARKWOOD) } return m.box(0, .15, 0, .68, .035, .03, DARKWOOD).geo() },
  cone: () => { const O = '#f0652a', W = '#f6f3ea'; return new Make().box(0, .018, 0, .37, .036, .37, '#2a2c2e').turn([[.03, .152, '#2a2c2e'], [.055, .142, O], [.22, .112, W], [.36, .086, O], [.45, .069, W], [.56, .049, O], [.69, .026, O], [.7, .02, '#9a3c14']], 14).geo() },
  tong: () => { const W = '#ffffff', L = '#d8dcdc'; return new Make().turn([[0, .2, W], [.03, .208, W], [.3, .224, L], [.33, .23, W], [.62, .243, W], [.63, .262, L], [.67, .262, L], [.675, .25, '#9aa3a5'], [.71, .235, '#aab2b4'], [.75, .13, '#aab2b4'], [.755, .05, '#7f888a']], 14).box(0, .765, 0, .14, .03, .035, '#5d6668').box(0, .4, .226, .16, .12, .016, '#f1efe4').geo() },
  peti: () => crate(true), petiKosong: () => crate(false),
  buah: () => new Make().ball(0, .045, 0, .046, '#ffffff', 8, 6, .94).bar([0, .082, 0], [.008, .104, .003], .0035, .003, '#4a3424', 4).geo(),
  gas: () => { const G = '#7fc04a', H = '#74b242'; const m = new Make().turn([[0, .095, '#5f9a35'], [.025, .1, '#5f9a35'], [.03, .118, G], [.06, .131, H], [.13, .134, '#6aa63a'], [.14, .134, G], [.2, .128, G], [.235, .1, H], [.25, .06, H]], 14).turn([[.25, .022, '#b08d3c'], [.285, .02, '#c9a54a'], [.29, .028, '#3a3d3f'], [.305, .026, '#3a3d3f']], 8); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; m.bar([Math.sin(a) * .07, .235, Math.cos(a) * .07], [Math.sin(a) * .08, .305, Math.cos(a) * .08], .009, .009, G, 4) } return m.turn([[.297, .078, G], [.3, .088, G], [.312, .088, G], [.315, .078, H]], 12).geo() },
  galon: () => { const B = '#8fc6e6', D = '#78b3d8'; return new Make().turn([[0, .115, D], [.015, .132, B], [.1, .135, D], [.115, .127, B], [.2, .135, D], [.215, .127, B], [.32, .135, B], [.37, .115, D], [.405, .06, B], [.415, .034, '#2f6fae'], [.45, .034, '#2f6fae'], [.455, .026, '#3a7fc0']], 14).geo() },
  pot: () => { const m = new Make(), T = '#b8603a'; m.turn([[0, .1, T], [.02, .108, T], [.2, .148, T], [.205, .165, '#c26c44'], [.25, .168, '#c26c44'], [.252, .145, '#4a3222'], [.24, .05, '#4a3222']], 14); return leaves(m, .235, .32, 13, 5).ball(.05, .5, .03, .035, '#e2527a', 6, 4).ball(-.07, .44, .05, .03, '#e2527a', 6, 4).ball(0, .47, -.08, .032, '#f08aa4', 6, 4).geo() },
  pecahan: () => new Make().tilt(0, .035, 0, .1, .07, .018, .2, '#b8603a').tilt(.055, .025, .006, .045, .045, .016, .1, '#c26c44').geo(),
  sepeda0: () => bicycle('#1f4a3a'), sepeda1: () => bicycle('#6d2320'), sepeda2: () => bicycle('#22355a'),
  spion: () => new Make().box(0, .035, 0, .17, .11, .06, '#ffffff', .8).box(0, .035, -.032, .14, .085, .006, '#b9c6cc').box(-.1, .01, .01, .07, .025, .025, '#26282a').geo(),
  tanaman: () => { const m = new Make(); m.ball(0, .075, 0, .1, '#4a3222', 8, 5, .75); return leaves(m, .11, .3, 11, 5).ball(.05, .38, .03, .035, '#e2527a', 6, 4).geo() },
  papan: () => { const m = new Make(); for (const s of [-1, 1]) { const a = -s * .2; m.tilt(0, .44, s * .095, .52, .88, .022, a, DARKWOOD).tilt(0, .47, s * .108, .46, .74, .01, a, '#26382f').tilt(0, .72, s * .063, .4, .13, .012, a, '#f0b63a'); for (const [y, w, c] of [[.58, .34, '#f3efe2'], [.5, .26, '#f3efe2'], [.42, .3, '#e8876a'], [.34, .2, '#f3efe2']] as const) m.tilt(-.17 + w / 2, y, s * (.118 + (.47 - y) * .2), w, .034, .008, a, c) } return m.box(0, .87, 0, .52, .03, .05, DARKWOOD).geo() },
  helm: () => { const g = helmetGeo('#ffffff'); g.translate(0, .125, 0); return g },
  kardus: () => { const m = new Make(), K = '#c79a63'; return m.box(0, .15, 0, .44, .3, .34, K).box(0, .302, 0, .442, .006, .07, '#e0cda6').box(.2205, .24, 0, .004, .12, .07, '#e0cda6').box(-.2205, .24, 0, .004, .12, .07, '#e0cda6').box(0, .12, .171, .2, .1, .003, '#8f6a3e').box(-.12, .302, .1, .1, .005, .05, '#a87a48').geo() },
  gerobak: () => {
    const m = new Make(), B = '#2f8f8a', R = '#f0d9a8', P = '#e2553a', S = '#c9ced0'; m.box(0, .66, 0, 1.4, .5, .72, B).box(0, .92, 0, 1.5, .04, .8, S).box(0, .66, .363, 1.24, .34, .012, R).box(0, .66, -.363, 1.24, .34, .012, R).box(0, .56, .371, 1.1, .06, .01, P).box(0, .74, .371, .8, .09, .01, P).box(.703, .66, 0, .012, .34, .56, R).box(-.703, .66, 0, .012, .34, .56, R).box(0, .395, 0, 1.3, .04, .64, '#3f4a4c')
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(x * .7, 1.34, z * .35, .035, .82, .035, '#8d5a34'); m.box(.38, 1.16, 0, .56, .44, .6, '#b9d3d8').box(.38, 1.39, 0, .6, .025, .64, S).box(.38, 1.06, 0, .5, .16, .56, '#d9893a')
    m.turn([[.94, .13, '#8a9094'], [1.1, .165, '#a4abaf'], [1.12, .15, '#5a4030']], 12, -.3, .05).bar([-.62, .94, -.2], [-.62, 1.14, -.2], .045, .045, '#c4352b', 8).bar([-.5, .94, -.24], [-.5, 1.12, -.24], .04, .04, '#e0b030', 8).bar([-.56, .94, .2], [-.56, 1.1, .2], .06, .055, '#f1efe4', 8)
    for (let i = 0; i < 6; i++) m.box(-.66 + i * .264, 1.79, 0, .264, .05, 1, i % 2 ? '#f6f1e2' : P).box(-.66 + i * .264, 1.715, .49, .264, .11, .02, i % 2 ? '#f6f1e2' : P).box(-.66 + i * .264, 1.715, -.49, .264, .11, .02, i % 2 ? '#f6f1e2' : P)
    for (const z of [-1, 1]) { m.bar([-.7, .8, z * .3], [-1.02, .88, z * .3], .018, .018, '#8d5a34', 5).box(-.58, .19, z * .3, .05, .38, .05, '#8d5a34').bar([.36, .3, z * .385], [.36, .3, z * .435], .3, .3, '#1b1b1c', 16).bar([.36, .3, z * .38], [.36, .3, z * .44], .245, .245, S, 14).bar([.36, .3, z * .375], [.36, .3, z * .447], .05, .05, P, 6) } return m.bar([-1.02, .88, -.34], [-1.02, .88, .34], .02, .02, '#8d5a34', 6).geo()
  },
  // seen from down the street a scooter needs no spokes
  motorJauh: () => { const m = new Make(), W = '#ffffff', K = '#26282a', S = '#8d9194'; for (const z of [.64, -.58]) m.bar([-.05, .27, z], [.05, .27, z], .27, .27, '#1a1a1b', 10).bar([-.055, .27, z], [.055, .27, z], .16, .16, S, 6); return m.box(0, .6, -.55, .25, .2, .76, W).box(0, .42, -.3, .24, .28, .42, '#3b3e40').box(0, .29, .1, .28, .07, .62, K).box(0, .76, -.42, .25, .09, .8, K).tilt(0, .6, .42, .36, .62, .1, -.24, W).box(0, .99, .33, .27, .18, .17, W).box(0, .53, .7, .13, .06, .42, W).bar([-.345, 1.03, .22], [.345, 1.03, .22], .024, .024, K, 4).bar([0, .27, .64], [0, .66, .46], .05, .04, S, 4).box(0, .655, -.94, .11, .06, .04, '#d02a20').geo() },
  motor0: () => motorGeo('mia', '#232528'), motor1: () => motorGeo('belalang', '#8f2620'), motor2: () => motorGeo('capung', '#34557f'), motor3: () => motorGeo('tawon-metik', '#a9cfc0'),
}
const FARTINT = ['#a8382e', '#34373b', '#456a99', '#efede4']

/* ------------------------------------------------------------------ *
 *  WHAT THEY WEIGH                                                    *
 * ------------------------------------------------------------------ */
const box = (y: number, w: number, h: number, d: number, z = 0): Part => ({ t: 'box', y, w, h, d, z }), cyl = (H: number, r: number): Part => ({ t: 'cyl', y: H / 2, w: r, h: H / 2 }), corners = (y: number, w: number, d: number, z = 0): [number, number, number][] => [[w, y, z + d], [-w, y, z + d], [w, y, z - d], [-w, y, z - d]]
const APPLE = ['#c4352b', '#d9583a', '#8fae3a', '#d8b13a', '#b82c2a']
export const KINDS: Record<Kind, Info> = {
  kursi: { name: 'kursi plastik', kg: 2.4, noise: 'plastik', H: .82, far: 70, geo: ['kursi'], tint: ['#d8452f', '#2f6fb5', '#2f8f5a', '#e6e1d4'], form: new Form({ kg: 2.4, com: [0, .4, -.03], parts: [box(.225, .205, .225, .205), box(.63, .2, .18, .03, -.215)], feet: [...corners(0, .205, .212, -.012), [.2, .82, -.25], [-.2, .82, -.25], [.21, .445, .215], [-.21, .445, .215]], grip: .45, bounce: .25, spin: 1.2 }) },
  bangku: { name: 'bangku kayu', kg: 5, noise: 'kayu', H: .46, far: 70, geo: ['bangku'], form: new Form({ kg: 5, com: [0, .33, 0], parts: [box(.42, .45, .04, .13), box(.19, .36, .19, .11)], feet: [...corners(0, .37, .13), ...corners(.457, .45, .13)], grip: .5, bounce: .15 }) },
  cone: { name: 'kerucut jalan', kg: 2.6, noise: 'karet', H: .7, far: 80, geo: ['cone'], form: new Form({ kg: 2.6, com: [0, .16, 0], parts: [{ t: 'cyl', y: .3, w: .1, h: .29 }, box(.018, .185, .018, .185)], feet: [...corners(0, .185, .185), ...corners(.036, .185, .185), [.022, .7, 0], [-.022, .7, 0], [0, .7, .022], [0, .7, -.022]], grip: .65, bounce: .3 }) },
  tong: { name: 'tong sampah', kg: 6.5, noise: 'tong', H: .76, far: 75, geo: ['tong'], tint: ['#3f8f5a', '#3a76ae', '#d9a13e', '#5d666a'], form: new Form({ kg: 6.5, com: [0, .32, 0], parts: [cyl(.76, .245)], grip: .5, bounce: .2, roll: .03 }) },
  peti: { name: 'peti buah', kg: 9, noise: 'kayu', H: .28, far: 70, geo: ['peti'], form: new Form({ kg: 9, com: [0, .13, 0], parts: [box(.14, .25, .14, .19)], grip: .55, bounce: .1 }) },
  gas: { name: 'tabung gas', kg: 8, noise: 'besi', H: .315, far: 60, geo: ['gas'], form: new Form({ kg: 8, com: [0, .14, 0], parts: [cyl(.315, .134)], grip: .45, bounce: .12, roll: .03 }) },
  galon: { name: 'galon air', kg: 19, noise: 'air', H: .455, far: 60, geo: ['galon'], form: new Form({ kg: 19, com: [0, .21, 0], parts: [cyl(.455, .134)], grip: .5, bounce: .12, roll: .06 }) },
  pot: { name: 'pot bunga', kg: 6, noise: 'gerabah', H: .5, far: 70, geo: ['pot'], form: new Form({ kg: 6, com: [0, .14, 0], parts: [cyl(.3, .15)], grip: .6, bounce: .05, roll: .1 }) },
  papan: { name: 'papan nama', kg: 5.5, noise: 'kayu', H: .88, far: 80, geo: ['papan'], form: new Form({ kg: 5.5, com: [0, .4, 0], parts: [box(.24, .26, .24, .16), box(.68, .26, .2, .07)], feet: [...corners(0, .26, .19), ...corners(.88, .26, .035)], grip: .5, bounce: .12 }) },
  helm: { name: 'helm', kg: 1.4, noise: 'plastik', H: .27, far: 45, geo: ['helm'], tint: ['#c23a2c', '#2b5d9a', '#e9e4d6', '#3a3d40', '#d8a93a'], form: new Form({ kg: 1.4, com: [0, .12, 0], parts: [{ t: 'ball', y: .13, w: .13 }], grip: .45, bounce: .35, roll: .12 }) },
  kardus: { name: 'kardus', kg: 1.8, noise: 'kardus', H: .3, far: 65, geo: ['kardus'], tint: ['#ffffff', '#ecdcc4', '#d9c3a2'], form: new Form({ kg: 1.8, parts: [box(.15, .22, .15, .17)], grip: .5, bounce: .06 }) },
  gerobak: { name: 'gerobak', kg: 130, noise: 'motor', H: 1.82, far: 110, geo: ['gerobak'], form: new Form({ kg: 130, com: [0, .62, 0], parts: [box(.62, .72, .3, .38), box(1.32, .7, .46, .34), box(1.77, .79, .06, .5)], feet: [[.36, 0, .41], [.36, 0, -.41], [-.58, 0, .32], [-.58, 0, -.32], ...corners(1.81, .79, .5), ...corners(.93, .75, .4), [-1.02, .88, .32], [-1.02, .88, -.32]], grip: .55, bounce: .05 }) },
  motor: { name: 'motor parkir', kg: 105, noise: 'motor', H: 1.05, far: 110, geo: ['motor0', 'motor1', 'motor2', 'motor3'], lean: -.1, form: new Form({ kg: 105, com: [0, .46, -.08], parts: [box(.48, .15, .3, .82), box(1.02, .33, .06, .07, .24)], feet: [[0, 0, .64], [0, 0, -.58], [.12, .012, -.08], [.345, 1.03, .21], [-.345, 1.03, .21], [.19, .27, -.42], [-.2, .34, -.55], [.12, .78, -.88], [-.12, .78, -.88], [.05, .45, .85], [-.05, .45, .85], [.18, .6, .42], [-.18, .6, .42]], grip: .55, bounce: .08 }) },
  sepeda: { name: 'sepeda jengki', kg: 17, noise: 'besi', H: 1, far: 90, geo: ['sepeda0', 'sepeda1', 'sepeda2'], lean: -.1, form: new Form({ kg: 17, com: [0, .46, -.04], parts: [box(.36, .03, .3, .84), box(.8, .03, .12, .3, .1), box(1, .28, .035, .13, .22), box(.94, .08, .04, .15, -.22)], feet: [[0, 0, .56], [0, 0, -.53], [.15, .015, -.12], [.29, .98, .1], [-.29, .98, .1], [.09, .96, -.32], [-.09, .96, -.32], [.03, .4, .86], [-.03, .4, .86], [.03, .4, -.83], [-.03, .4, -.83], [.15, .2, -.02], [-.15, .2, -.02]], grip: .6, bounce: .12 }) },
  pintu: { name: 'pintu mobil', kg: 19, noise: 'seng', H: 1.1, far: 85, geo: ['spion'], form: new Form({ kg: 19, parts: [box(.55, .045, .5, .5)], grip: .5, bounce: .12 }) },
  spion: { name: 'spion', kg: .9, noise: 'plastik', H: .12, far: 45, geo: ['spion'], form: new Form({ kg: .9, parts: [box(.035, .085, .055, .035)], grip: .5, bounce: .25 }) },
  buah: { name: 'apel', kg: .18, noise: 'buah', H: .09, far: 35, geo: ['buah'], tint: APPLE, form: new Form({ kg: .18, parts: [{ t: 'ball', y: .045, w: .045 }], grip: .5, bounce: .3, roll: .05 }) },
  pecahan: { name: 'pecahan pot', kg: .5, noise: 'gerabah', H: .07, far: 40, geo: ['pecahan'], form: new Form({ kg: .5, parts: [box(.03, .06, .03, .02)], grip: .6, bounce: .15 }) },
  tanaman: { name: 'tanaman', kg: 1.6, noise: 'kardus', H: .4, far: 45, geo: ['tanaman'], form: new Form({ kg: 1.6, com: [0, .08, 0], parts: [{ t: 'ball', y: .09, w: .1 }], grip: .7, bounce: .02, roll: .5 }) },
}
/** Made of a burst of noise [frequency, sharpness, seconds, loudness] and a falling note [from, to, seconds, loudness, wave]. For Sound.knock in audio.ts. */
export const NOISES: Record<Noise, { puff: [number, number, number, number]; tone: [number, number, number, number, OscillatorType] }> = {
  plastik: { puff: [1900, 1.4, .07, .1], tone: [420, 210, .07, .07, 'triangle'] }, kayu: { puff: [900, 1.6, .08, .12], tone: [240, 130, .09, .12, 'triangle'] }, karet: { puff: [500, .8, .1, .1], tone: [150, 80, .1, .1, 'sine'] },
  tong: { puff: [700, 1, .16, .1], tone: [170, 95, .24, .14, 'triangle'] }, besi: { puff: [2600, 2, .07, .08], tone: [1150, 1090, .3, .06, 'sine'] }, air: { puff: [420, .9, .2, .13], tone: [130, 75, .16, .13, 'sine'] },
  gerabah: { puff: [3200, 1.2, .16, .13], tone: [1500, 900, .06, .05, 'triangle'] }, kardus: { puff: [650, .7, .1, .11], tone: [120, 70, .07, .06, 'sine'] }, buah: { puff: [800, 1, .04, .05], tone: [180, 90, .04, .04, 'sine'] }, motor: { puff: [1500, .7, .24, .16], tone: [300, 120, .2, .12, 'square'] }, seng: { puff: [1250, .8, .22, .24], tone: [330, 170, .3, .17, 'triangle'] },
}

export type Knock = { thing: Thing; noise: Noise; /** loudness, 0 to 1 */ k: number; x: number; y: number; z: number; /** it broke, or lost its fruit */ broke: boolean; /** tag of the vehicle or person that set it off, if anybody did */ by: unknown }
/** Someone on foot. `tag` is any object that stays the same (the Person, for example). */
export type Walker = XZ & { tag: object; y?: number; a: number; kid?: boolean; /** falling or lying: only the trunk pushes, and y is the height of the hips */ low?: boolean }
/** A vehicle, parked or moving. y = where the wheels stand, pitch = nose up. */
export type Wheels = XZ & { tag: object; y: number; a: number; pitch?: number; car: boolean; L: number; W: number; H: number; /** with its load */ kg?: number; rider?: boolean }
export type Place3 = XZ & { a?: number; /** height of the foot; left out: on the ground */ y?: number }

export class Thing {
  body: Body | null = null; id = -1; geo = 0; /** place in the list of soft shadows */ slot = -1; /** slope of the ground there, and where it was measured */ sx = 0; sz = 0; mx = 1e9; mz = 1e9; live = false; shown = true; moved = false; away = 0; age = 0; broken = false; empty = false; by: unknown = null; under: Thing | null = null
  constructor(readonly kind: Kind, readonly info: Info, readonly home: Place3, readonly look: number, readonly temp: boolean) {}
  get x() { return this.body?.x ?? this.home.x } get z() { return this.body?.z ?? this.home.z }
}
/** Soft dark spot under a thing: the sun's shadow alone is too coarse for a bottle or a stool and leaves it hovering. */
function spots() {
  const n = 32, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = Math.abs(((i % n) + .5) / n * 2 - 1), y = Math.abs((Math.floor(i / n) + .5) / n * 2 - 1), q = clamp((1 - (x ** 3 + y ** 3) ** (1 / 3)) / .55); d[i * 4 + 3] = 150 * q * q * (3 - 2 * q) }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), SPOTS); m.count = 0; m.frustumCulled = false; m.renderOrder = 1; m.userData.dynamic = m.userData.ghost = true; m.name = 'props-under'; return m
}
const SPOT: XZ = { x: 0, z: 0 }, SPOTS = 160, NOBODY: readonly never[] = [], M = new THREE.Matrix4(), LOOSE = 56, HEAVY = 60, NEAR = 24, HOME = 70, WAIT = 25
export class Props {
  readonly phys: Physics; readonly mesh: THREE.BatchedMesh; readonly under = spots(); readonly things: Thing[] = []
  /** Every audible knock, for sounds and for people who look up. The object is reused. */ onKnock: ((k: Knock) => void) | null = null
  /** Somebody ran into something they cannot simply push aside. k: 0 a stumble, 1 flat on the face. */ onTrip: ((who: object, k: number, over: Thing) => void) | null = null
  /** What a vehicle or runner lost by hitting things this frame: m/s to add to its speed along x and z, rad/s to its turning. */ onPush: ((who: object, dx: number, dz: number, turn: number) => void) | null = null
  private geos = new Map<string, number>(); private live: Thing[] = []; private loose: Thing[] = []; private gone: Thing[] = []; private tipped: Thing[] = []; private r = new Rng(77); private t = 0; private ex = 1e9; private ez = 1e9; private verts = 0; private idx = 0
  private movers = new Map<object, Pusher>(); private crew: Pusher[] = []; private now = 0; private forms = new Map<string, Form>(); private man = new Form({ kg: 70, parts: [{ t: 'cyl', y: .87, w: .23, h: .87 }] }); private trunk = new Form({ kg: 70, parts: [{ t: 'ball', y: 0, w: .26 }] }); private circles: (XZ & { r: number })[] = []
  private line: Cast = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 }; private k = { thing: null, noise: 'kayu', k: 0, x: 0, y: 0, z: 0, broke: false, by: null } as unknown as Knock

  constructor(scene: THREE.Object3D, env: Env, cap = 1024) {
    this.phys = new Physics(env, cap); const m = (this.mesh = new THREE.BatchedMesh(256, 4096, 12288, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .08 }))); m.castShadow = m.receiveShadow = true; m.frustumCulled = m.perObjectFrustumCulled = m.sortObjects = false; m.userData.dynamic = true; m.name = 'props'; scene.add(m, this.under)
    this.phys.onHit = e => {
      const t = e.a.tag as Thing, o = e.b?.tag as Thing | undefined; if (e.mover) t.by = e.mover.tag; else if (o) { if (o.by && !t.by) t.by = o.by; else if (t.by && !o.by) o.by = t.by }
      const loud = clamp((e.speed - .6) / 7) ** .7 * clamp(.35 + Math.sqrt(t.info.kg) / 6), smash = !e.a.alive ? false : t.kind === 'pot' ? e.speed > 3.1 : t.kind === 'peti' && !t.empty && e.speed > 3.6
      this.tell(t, loud, e.x, e.y, e.z, smash); if (smash) this.gone.push(t); if (o && o.info.noise !== t.info.noise) this.tell(o, loud * .8, e.x, e.y, e.z, false); if (o?.kind === 'pot' && e.speed > 3.1 && e.b!.alive && !this.gone.includes(o)) { this.tell(o, loud, e.x, e.y, e.z, true); this.gone.push(o) }
    }
  }
  private tell(t: Thing, k: number, x: number, y: number, z: number, broke: boolean) { if (!this.onKnock || (k < .03 && !broke)) return; const e = this.k; e.thing = t; e.noise = t.info.noise; e.k = broke ? Math.max(k, .6) : k; e.x = x; e.y = y; e.z = z; e.broke = broke; e.by = t.by; this.onKnock(e) }

  /* ---------------- putting things down ---------------- */
  /** `look` picks a colour; left out, it follows from the place. Null when the world is full. */
  add(kind: Kind, at: Place3, look?: number): Thing | null { return this.make(kind, { x: at.x, z: at.z, a: at.a ?? 0, y: at.y }, look ?? Math.abs(Math.floor(at.x * 7.3) + Math.floor(at.z * 3.1)), false) }
  /** Up to five of the same on top of each other. */
  stack(kind: Kind, at: Place3, n: number) { const o: Thing[] = []; for (let i = 0; i < Math.min(n, 5); i++) { const b = o[0]?.body, t = this.add(kind, { x: at.x, z: at.z, a: (at.a ?? 0) + (i % 2 ? .09 : -.06) * (i > 0 ? 1 : 0), y: b ? b.y - b.form.com[1] + i * (KINDS[kind].H + .003) : at.y }, i); if (!t) break; if (i) { t.under = o[i - 1]; this.phys.tie(t.body!, o[i - 1].body!) } o.push(t) } return o }
  /** n side by side, `gap` metres apart, all facing the same way: a scooter park. */
  row(kind: Kind, at: Place3, n: number, gap = .85) { const o: Thing[] = [], a = at.a ?? 0; for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * gap, t = this.add(kind, { x: at.x + Math.cos(a) * d, z: at.z - Math.sin(a) * d, a: a + this.r.range(-.04, .04) }, this.r.int(0, 9)); if (t) o.push(t) } return o }
  remove(t: Thing) { this.bare(t); if (t.body) this.phys.remove(t.body); t.body = null; if (t.id >= 0) this.mesh.deleteInstance(t.id); t.id = -1; for (const l of [this.things, this.live, this.loose]) { const i = l.indexOf(t); if (i >= 0) l.splice(i, 1) } for (const q of this.things) if (q.under === t) q.under = null }
  /** Takes everything away, for a new start. */
  clear() { while (this.things.length) this.remove(this.things[this.things.length - 1]); this.phys.clear(); this.movers.clear(); this.crew.length = this.gone.length = this.tipped.length = 0; this.r = new Rng(77); this.t = 0; this.ex = this.ez = 1e9 }
  private geo(name: string) {
    let i = this.geos.get(name); if (i !== undefined) return i; const g = GEOS[name](), v = g.attributes.position.count, n = g.index!.count, m = this.mesh, fits = (need: number, have: number) => { while (have < need) have *= 2; return have }
    if (this.geos.size) { const V = m.geometry.attributes.position.count, N = m.geometry.index!.count; if (this.verts + v > V || this.idx + n > N) m.setGeometrySize(fits(this.verts + v, V), fits(this.idx + n, N)) } i = m.addGeometry(g); this.verts += v; this.idx += n; this.geos.set(name, i); g.dispose(); return i
  }
  /** A part that came off something bigger: leaves at `v` m/s, turning at `w` rad/s, and lies about like the rest until nobody has been near for a while. `own`: a drawing and a shape of its own, made once per name; what is white in it takes the colour. */
  piece(kind: Kind, at: Place3, v: readonly number[], w: readonly number[], colour: string, own?: { name: string; form: Form; geo: () => THREE.BufferGeometry }, by: unknown = null): Thing | null {
    let f = KINDS[kind]; if (own) { GEOS[own.name] ??= own.geo; f = this.parts.get(own.name) ?? { ...f, geo: [own.name], form: own.form }; this.parts.set(own.name, f) } if (this.loose.length >= LOOSE) this.remove(this.loose[0])
    const t = this.make(kind, at, 0, true, f); if (!t) return null; t.by = by; this.loose.push(t); this.mesh.setColorAt(t.id, C(colour)); this.phys.toss(t.body!, v[0], v[1], v[2], w[0], w[1], w[2]); return t
  }
  private parts = new Map<string, Info>()
  private make(kind: Kind, home: Place3, look: number, temp: boolean, f = KINDS[kind]): Thing | null {
    const b = this.phys.add(f.form, home); if (!b) return null; const t = new Thing(kind, f, home, look, temp), m = this.mesh; b.tag = t; t.body = b; if (f.lean) this.phys.set(b, { ...home, lean: f.lean }); if (m.maxInstanceCount <= m.instanceCount) m.setInstanceCount(m.maxInstanceCount * 2)
    t.geo = this.geo(this.shape(t)); t.id = m.addInstance(t.geo); if (f.tint) m.setColorAt(t.id, C(f.tint[look % f.tint.length])); else m.setColorAt(t.id, C('#ffffff')); this.draw(t); this.things.push(t); return t
  }
  private shape(t: Thing, near = true) { return t.kind === 'motor' && !near ? 'motorJauh' : t.empty ? 'petiKosong' : t.info.geo[t.look % t.info.geo.length] }
  private bare(t: Thing) { if (t.slot < 0) return; this.under.instanceMatrix.array.fill(0, t.slot * 16, t.slot * 16 + 16); this.under.instanceMatrix.needsUpdate = true; t.slot = -1 }
  private draw(t: Thing) { this.phys.matrix(t.body!, M.elements); this.mesh.setMatrixAt(t.id, M); if (t.slot >= 0) this.spot(t) }
  /** The soft shadow: as large as the thing seen from above, lying on the slope, fading as it takes off. */
  private spot(t: Thing) {
    const b = t.body, o = t.slot * 16, e = this.under.instanceMatrix.array; this.under.instanceMatrix.needsUpdate = true; if (!b || !t.shown) { e.fill(0, o, o + 16); return } const R = this.phys.R, r = b.i * 9, { mid, half } = b.form, G = this.phys.env.ground, x = b.x + R[r] * mid[0] + R[r + 1] * mid[1] + R[r + 2] * mid[2], z = b.z + R[r + 6] * mid[0] + R[r + 7] * mid[1] + R[r + 8] * mid[2], top = b.y + .02, g = G(x, z, top)
    let dx = 0, dz = 1, best = 0; for (let k = 0; k < 3; k++) { const u = R[r + k] * half[k], v = R[r + 6 + k] * half[k], l = u * u + v * v; if (l > best) { best = l; dx = u; dz = v } } const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let long = 0, wide = 0, tall = 0; for (let k = 0; k < 3; k++) { const u = R[r + k] * half[k], v = R[r + 6 + k] * half[k]; long += Math.abs(u * dx + v * dz); wide += Math.abs(v * dx - u * dz); tall += Math.abs(R[r + 3 + k] * half[k]) }
    const k = clamp(1.15 - (b.y + R[r + 3] * mid[0] + R[r + 4] * mid[1] + R[r + 5] * mid[2] - tall - g) / .5), L = (long + .1) * k, W = (wide + .1) * k; if (Math.abs(x - t.mx) + Math.abs(z - t.mz) > .3) { t.mx = x; t.mz = z; const a = (G(x + .12, z, top) - G(x - .12, z, top)) / .24, c = (G(x, z + .12, top) - G(x, z - .12, top)) / .24; t.sx = Math.abs(a) > .5 ? 0 : a; t.sz = Math.abs(c) > .5 ? 0 : c } const sx = t.sx, sz = t.sz
    e[o] = dz * W; e[o + 1] = (sx * dz - sz * dx) * W; e[o + 2] = -dx * W; e[o + 3] = 0; e[o + 4] = -sx; e[o + 5] = 1; e[o + 6] = -sz; e[o + 7] = 0; e[o + 8] = dx * L; e[o + 9] = (sx * dx + sz * dz) * L; e[o + 10] = dz * L; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = g + .012; e[o + 14] = z; e[o + 15] = 1
  }

  /* ---------------- each frame ---------------- */
  /** `eye` = the player. Give everybody and every vehicle close by, parked ones too; the far ones are skipped here. Children are left out. */
  update(dt: number, eye: XZ, walkers: readonly Walker[] = NOBODY, wheels: readonly Wheels[] = NOBODY) {
    const P = this.phys; this.now++; for (const w of walkers) if (!w.kid && Math.abs(w.x - eye.x) < NEAR && Math.abs(w.z - eye.z) < NEAR) this.lead(w, dt, .5, w.y, 0, w.low ? this.trunk : this.man, true)
    for (const w of wheels) if (Math.abs(w.x - eye.x) < NEAR * 2 && Math.abs(w.z - eye.z) < NEAR * 2) this.lead(w, dt, w.L / 2 + .6, w.y, w.pitch ?? 0, null, false)
    for (let i = this.crew.length - 1; i >= 0; i--) { const q = this.crew[i]; if (q.seen !== this.now) { P.release(q.m); this.movers.delete(q.tag); this.crew.splice(i, 1) } }
    P.update(dt, eye.x, eye.z); for (const t of this.gone) this.smash(t); this.gone.length = 0
    P.moving(this.wake); for (let i = this.live.length - 1; i >= 0; i--) { const t = this.live[i], b = t.body; if (!b) { t.live = false; this.live.splice(i, 1); continue } if (t.kind === 'peti' && !t.empty && b.up < .45) { this.tell(t, .5, b.x, b.y, b.z, true); this.tipped.push(t) } if (t.shown) this.draw(t); if (!b.awake) { t.live = false; this.live.splice(i, 1) } }
    for (const t of this.tipped) this.spill(t); this.tipped.length = 0 // only now: new fruit can push old fruit out of the lists
    for (const q of this.crew) {
      const m = q.m, who = q.tag; q.calm -= dt; if (this.onPush && m.lostX * m.lostX + m.lostZ * m.lostZ > 1e-4) this.onPush(who, m.lostX, m.lostZ, m.lostA); const t = m.met?.tag as Thing | undefined; if (!t) continue; t.by = who
      if (m.person && q.calm <= 0 && m.metV > 3.9 && t.info.H > .12 && t.info.kg > 1.5) { q.calm = 1.6; this.onTrip?.(who, clamp((m.metV - 3.4) / 3) * clamp(t.info.kg / 7, .25, 1) * (t.info.H > .95 ? .5 : 1), t) } }
    if ((this.t -= dt) < 0 || Math.abs(eye.x - this.ex) + Math.abs(eye.z - this.ez) > 6) { this.tidy(.5 - Math.max(0, this.t), eye); this.t = .5 }
  }
  private wake = (b: Body) => { const t = b.tag as Thing; if (!t.live) { t.live = t.moved = true; t.away = 0; this.live.push(t) } }
  private lead(w: Walker | Wheels, dt: number, reach: number, y: number | undefined, pitch: number, man: Form | null, person: boolean) {
    let q = this.movers.get(w.tag); if (!this.phys.crowded(w.x, w.z, reach + 1.2)) return; const rider = !man && !!(w as Wheels).rider; if (!q) { const m = this.phys.mover(man ?? this.vehicle(w as Wheels), person, w.tag); if (!m) return; q = { tag: w.tag, m, seen: 0, calm: 0, rider }; this.movers.set(w.tag, q); this.crew.push(q) }
    q.m.limp = man === this.trunk; if (man) this.phys.reshape(q.m, man); else if (q.rider !== rider) { q.rider = rider; this.phys.reshape(q.m, this.vehicle(w as Wheels)) } q.seen = this.now; this.phys.lead(q.m, dt, w.x, y ?? this.phys.env.ground(w.x, w.z, this.phys.env.ground(w.x, w.z, -1e4) + .42), w.z, w.a, pitch); if (person) { const v = Math.hypot(q.m.vx, q.m.vz); q.m.force = 25 + 60 * v + Math.max(0, v - 3) * 90 }
  }
  private vehicle(w: Wheels): Form {
    const k = `${w.car}${w.rider}${w.L}|${w.W}|${w.H}|${w.kg}`; let f = this.forms.get(k); if (f) return f; const l = w.L / 2, b = w.W / 2, van = w.H > 1.8
    f = new Form(w.car ? { kg: w.kg ?? 1150, parts: [box(.54, b - .03, .32, l - .02), van ? box((.86 + w.H) / 2, b - .1, (w.H - .86) / 2, l - .25) : box((.86 + w.H) / 2, b - .14, (w.H - .86) / 2, l * .5, -.12 * w.L)] } : { kg: (w.kg ?? 110) + (w.rider ? 75 : 0), parts: [box(.5, .17, .32, l - .06), box(1, .33, .08, .09, .24), ...(w.rider ? [box(1.2, .2, .42, .2, -.15)] : [])] }); this.forms.set(k, f); return f
  }
  /** The pot is gone; its pieces are not. */
  private smash(t: Thing) {
    const b = t.body; if (!b) return; if (t.kind === 'peti') { this.spill(t); return } const { x, y, z, vx, vy, vz } = b; t.broken = t.moved = true; this.phys.remove(b); t.body = null; this.bare(t); this.mesh.setVisibleAt(t.id, false)
    for (let i = 0; i < 6; i++) { const a = (i / 5) * TAU + this.r.range(-.3, .3), q = i === 5 ? 0 : .11; this.drop(i === 5 ? 'tanaman' : 'pecahan', x + Math.sin(a) * q, y - .06 + (i % 2) * .08, z + Math.cos(a) * q, a, vx * .6 + Math.sin(a) * 1.3, Math.abs(vy) * .3 + .8, vz * .6 + Math.cos(a) * 1.3, t.by) }
  }
  private spill(t: Thing) {
    const b = t.body; if (!b || t.empty) return; t.empty = true; this.mesh.setGeometryIdAt(t.id, this.geo('petiKosong')); const R = this.phys.R, r = b.i * 9, up = [R[r + 1], R[r + 4], R[r + 7]], sd = [R[r], R[r + 3], R[r + 6]], fw = [R[r + 2], R[r + 5], R[r + 8]]
    for (let i = 0; i < 7; i++) { const u = .2 + (i > 3 ? .1 : 0), s = ((i % 4) - 1.5) * .115 + (i > 3 ? .05 : 0), f = i % 2 ? .07 : -.07; this.drop('buah', b.x + up[0] * u + sd[0] * s + fw[0] * f, Math.max(b.y + up[1] * u + sd[1] * s + fw[1] * f, b.y - .05), b.z + up[2] * u + sd[2] * s + fw[2] * f, 0, b.vx + up[0] * 1.2 + this.r.range(-.6, .6), b.vy * .5 + up[1] * .6, b.vz + up[2] * 1.2 + this.r.range(-.6, .6), t.by) }
  }
  /** A small loose piece with some speed. The oldest ones make room. */
  private drop(kind: Kind, x: number, y: number, z: number, a: number, vx: number, vy: number, vz: number, by: unknown) { const E = this.phys.env.wall; if (E) { SPOT.x = x; SPOT.z = z; if (E(SPOT, y, .09)) { SPOT.x += (SPOT.x - x) * .1; SPOT.z += (SPOT.z - z) * .1; x = SPOT.x; z = SPOT.z; if (E(SPOT, y, .05)) return } } /* never born inside a wall */ if (this.loose.length >= LOOSE) this.remove(this.loose[0]); const t = this.make(kind, { x, y, z, a }, this.r.int(0, 9), true); if (!t) return; t.by = by; this.loose.push(t); this.phys.toss(t.body!, vx, vy, vz, this.r.range(-5, 5), this.r.range(-5, 5), this.r.range(-5, 5)) }
  /** Twice a second: what is worth drawing, and what may go back to its place because nobody has been around. */
  private tidy(dt: number, eye: XZ) {
    this.ex = eye.x; this.ez = eye.z; const m = this.mesh; let n = 0; for (let i = this.things.length - 1; i >= 0; i--) {
      const t = this.things[i], d = Math.hypot(t.x - eye.x, t.z - eye.z), on = !t.broken && d < t.info.far; if (on !== t.shown) { t.shown = on; m.setVisibleAt(t.id, on); if (on) this.draw(t) } if (t.kind === 'motor' && on) { const g = this.geo(this.shape(t, d < 26)); if (g !== t.geo) { t.geo = g; m.setGeometryIdAt(t.id, g); m.setColorAt(t.id, C(g === this.geos.get('motorJauh') ? FARTINT[t.look % 4] : '#ffffff')) } }
      t.slot = on && d < 26 && n < SPOTS ? n++ : -1; if (t.slot >= 0) this.spot(t)
      if (!t.moved && !t.temp) continue; if (Math.min(d, Math.hypot(t.home.x - eye.x, t.home.z - eye.z)) < HOME) { t.away = 0; continue } if ((t.away += dt) < WAIT) continue
      if (t.temp) this.remove(t); else this.restore(t)
    }
    this.under.count = n; for (const t of this.things) if (t.under?.body && t.body && !t.moved && !t.under.moved) this.phys.tie(t.body, t.under.body)
  }
  /** Back to its place, whole and full. */
  restore(t: Thing) {
    const h = t.home; if (!t.body) { const b = this.phys.add(t.info.form, h, t); if (!b) return; t.body = b } this.phys.set(t.body, { ...h, lean: t.info.lean }); if (t.empty) { t.empty = false; this.mesh.setGeometryIdAt(t.id, this.geo(this.shape(t))) } t.broken = t.moved = false; t.by = null; t.away = 0; this.draw(t)
  }
  /** A fist, a bat or a bullet along a line of length `far` (d has length 1). Knocks the first loose thing with `push` newton seconds and returns how far away it was, or `far` when nothing was there. */
  strike(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, push: number, who: unknown = null) {
    const c = this.line, b = this.phys.cast(ox, oy, oz, dx, dy, dz, far, c); if (!b) return far; const t = b.tag as Thing, j = Math.min(t.kind === 'sepeda' ? 14 + push * 1.5 : push, t.info.kg * 9), pot = t.kind === 'pot' && push > 4, flat = push > 5 && !Number.isNaN(b.up) && (t.kind === 'pintu' || t.kind === 'sepeda') && Math.abs(b.up) < .5, l = Math.hypot(dx, dz) || 1; t.by = who; if (flat) { const q = t.info.kg * (t.kind === 'pintu' ? 2.6 + Math.min(2.6, push * .13) : 1.6 + Math.min(2.4, push * .11)); this.phys.impulse(b, c.x, b.y - .02, c.z, (dx / l) * q, q * (t.kind === 'pintu' ? .3 : .42), (dz / l) * q) /* a boot against what lies there sends it over the road, not into it */ } else this.phys.impulse(b, c.x, c.y, c.z, dx * j, dy * j + j * .12, dz * j); if (t.kind === 'sepeda' && !flat && b.up > .7) { const M = this.phys.R, o = b.i * 9, ax = M[o], az = M[o + 6], across = (dx * ax + dz * az) / l, s = M[o + 1] * ax + M[o + 7] * az < 0 ? -1 : 1; if (Math.abs(across) < .6) this.phys.impulse(b, b.x, b.y + .35, b.z, ax * s * j * .8, 0, az * s * j * .8) } /* hit from the front or behind it goes over to the side it leans to */ this.tell(t, clamp(push / 30, .2, 1), c.x, c.y, c.z, pot); if (pot) this.gone.push(t); return c.t
  }
  /** Circles of things too heavy to walk through, added to `into`: what the player bumps against. */
  solids(x: number, z: number, r: number, into: (XZ & { r: number })[]) {
    let n = 0; const P = this.phys, R = P.R; P.near(x, P.env.ground(x, z, P.env.ground(x, z, -1e4) + .42) + .6, z, r, b => {
      const t = b.tag as Thing; if (t.info.kg < HEAVY) return; const long = t.kind === 'motor' ? 2 : 0, o = b.i * 9, ax = R[o + long], az = R[o + 3 * 2 + long], flat = Math.abs(b.up) > .6, L = t.kind === 'motor' ? .5 : .42, q = t.kind === 'motor' ? (flat ? .26 : .42) : flat ? .4 : .62
      for (const s of t.kind === 'gerobak' ? [-1, 0, 1] : [-1, 1]) { const c = (this.circles[n] ??= { x: 0, z: 0, r: 0 }); n++; c.x = b.x + ax * L * s; c.z = b.z + az * L * s; c.r = q; into.push(c) } }); return into
  }
}
type Pusher = { tag: object; m: Mover; seen: number; calm: number; rider: boolean }
const known = new WeakMap<Ride, Wheels>()
/** A vehicle from rides.ts as this file wants it. The object is kept, so nothing is made anew each frame. */
export function wheelsOf(r: Ride): Wheels {
  let w = known.get(r); if (!w) { const s = r.car?.m.spec; known.set(r, (w = { tag: r, x: 0, y: 0, z: 0, a: 0, car: !!s, L: s?.L ?? 1.86, W: s?.W ?? .7, H: s?.H ?? 1.1, kg: (angka(r.dinas ?? jenisKendaraan(r)).berat + (r.muat ?? 0)) * (s ? .92 : 1) /* the seats and the springs do not push along */ })) } w.x = r.x; w.z = r.z; w.y = r.g.position.y; w.a = r.heading; w.pitch = -r.g.rotation.x; w.rider = !w.car && !!r.driver; return w
}
