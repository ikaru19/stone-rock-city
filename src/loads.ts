import * as THREE from 'three'
import { Rng, V3, v3 } from './util'
import { Shell } from './vehicles'
/* ------------------------------------------------------------------ *
 *  LOADS: what goes to market and what comes from the fields. Crates   *
 *  of vegetables and a heap of grass for the bed of the pickup, a      *
 *  bundle of grass or two baskets for the scooter of a farmer.         *
 *  A mesh of its own on the vehicle, so it stays on when somebody      *
 *  opens the car or takes the scooter.                                 *
 * ------------------------------------------------------------------ */
export type Load = 'sayur' | 'rumput'
const C = (c: string) => new THREE.Color(c), X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1)
/** Points round c, uneven by `rough` so that nothing looks turned on a lathe. */
const round = (c: V3, x: V3, y: V3, rx: number, ry: number, n: number, r: Rng, rough = 0) => Array.from({ length: n }, (_, i) => { const t = ((i + .5) / n) * Math.PI * 2, k = 1 + r.range(-rough, rough); return c.clone().addScaledVector(x, Math.cos(t) * rx * k).addScaledVector(y, Math.sin(t) * ry * k) })
const VEG = ['#7fae4a', '#a8c46a', '#d8542e', '#e8e2c4', '#f08a2c', '#5f9440'], GRASS = ['#6f9a3c', '#86ac48', '#5d8a35', '#9ab85a']
/** A cabbage, a tomato, a white radish: one round thing. */
function veg(b: Shell, r: Rng, p: V3, s: number, c: THREE.Color) { const a = X.clone().applyAxisAngle(Y, r.range(0, 3)), e = v3().crossVectors(a, Y); b.part(70); b.loft([[-.5, .55], [.05, 1], [.6, .82], [.95, .3]].map(([y, k]) => round(p.clone().addScaledVector(Y, y * s), a, e, s * k, s * k, 7, r, .07)), 'trim', c) }
function crate(b: Shell, r: Rng, x: number, y: number, z: number, w: number, d: number, full: boolean) {
  const wood = C(r.pick(['#b98a54', '#a87a48', '#c49a66', '#3f7fb0', '#c8452e'])), h = .27; b.part(20); b.block(v3(x, y + h / 2, z), X, Y, w, h, d, 'trim', wood); for (const k of [.09, .19]) for (const s of [-1, 1]) { b.part(20); b.block(v3(x + (s * w) / 2, y + k, z), X, Y, .012, .022, d * .96, 'trim', wood.clone().multiplyScalar(.6)) }
  if (!full) return; const c = r.pick(VEG); for (const [u, v] of [[-.24, -.27], [.25, -.24], [-.22, .22], [.24, .27], [0, 0]]) veg(b, r, v3(x + u * w, y + h + .02, z + v * d), r.range(.085, .115), C(c).multiplyScalar(r.range(.86, 1.1)))
}
/** Cut grass: long thin blades that lie on a heap or stick out of it. `at`: where one begins, which way it points and which way is out of the heap. */
function blades(b: Shell, r: Rng, n: number, long: [number, number], at: () => [V3, V3, V3]) {
  for (let i = 0; i < n; i++) { const [p, d, out] = at(), l = r.range(...long), s = v3().crossVectors(d, out).normalize().multiplyScalar(r.range(.014, .028)), m = p.clone().addScaledVector(d, l * .5).addScaledVector(out, r.range(.01, .05)), q = p.clone().addScaledVector(d, l).addScaledVector(out, r.range(-.02, .05)), c = C(r.pick(GRASS)).multiplyScalar(r.range(.72, 1.22)); for (const [u, v, w] of [[p.clone().sub(s), p.clone().add(s), m], [m.clone().sub(s), m.clone().add(s), q]] as const) { b.part(5); b.tri(u, v, w, 'trim', c); b.part(5); b.tri(v, u, w, 'trim', c) } }
}
function bundle(b: Shell, r: Rng, y: number, z: number, half: number, R: number) { // a sheaf across the saddle, tied in two places
  b.part(4); b.loft([[-1, .5], [-.72, .8], [-.45, .7], [0, .88], [.45, .7], [.72, .82], [1, .48]].map(([u, k]) => round(v3(u * half, y + r.range(-.015, .015), z), Z.clone().negate(), Y, R * k, R * k * .86, 9, r, .13)), 'trim', C('#587d30')); for (const u of [-.45, .45]) { b.part(40); b.loft([-.018, .018].map(e => round(v3(u * half + e, y, z), Z.clone().negate(), Y, R * .87, R * .77, 9, r)), 'trim', C('#d9c98e')) }
  blades(b, r, 210, [.24, .46], () => { const t = r.range(0, 6.28), s = r.chance(.5) ? 1 : -1, u = r.range(-.35, .92), out = v3(0, Math.sin(t) * .86, Math.cos(t)), k = Math.abs(Math.abs(u) - .45) < .12 ? .7 : .86; return [v3(s * u * half, y + out.y * R * k, z + out.z * R * k), v3(s, r.range(-.22, .16), r.range(-.2, .2)).normalize(), out] })
}
/** Leaves and grass do not shine like the paint of a car. */
const DULL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 })
const made = new Map<string, THREE.BufferGeometry>()
/** The shape for one kind of vehicle. There are a few of each, so no two that follow each other are the same. */
function shape(on: 'pickup' | 'scooter', what: Load, i: number) {
  const id = on + what + (i % 3), old = made.get(id); if (old) return old; const b = new Shell(), r = new Rng(91 + (i % 3) * 17 + (what === 'sayur' ? 5 : 0))
  if (on === 'pickup' && what === 'sayur') for (const y of [0, 1]) for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) { if (y && r.chance(.22)) continue; crate(b, r, (k - 1) * .43 + r.range(-.012, .012), .765 + y * .29, -.36 - e * .61 + r.range(-.02, .02), .4, .56, y > 0 || r.chance(.6)) }
  else if (on === 'pickup') {
    const lx = [.62, .7, .74, .66, .42], ly = [.76, 1.08, 1.4, 1.66, 1.84], lz = [.93, 1, 1.04, .94, .6]; b.part(4); b.loft(ly.map((y, k) => round(v3(0, y - .05, -1.05), X, Z.clone().negate(), lx[k] * .94, lz[k] * .95, 16, r, .1)), 'trim', C('#587d30')); for (const z of [-.6, -1.5]) for (let k = 0; k < 6; k++) { const P = (t: number) => { const a = Math.PI * t; return v3(Math.cos(a) * .8, 1.16 + Math.sin(a) * .74, z) }; b.part(40); b.tube(P(k / 6), P((k + 1) / 6), .014, .014, 'trim', C('#e6d8a8'), 4) }
    blades(b, r, 420, [.3, .62], () => { const t = r.range(0, 6.28), f = r.range(0, 3.99), k = Math.floor(f), e = f - k, R = (q: number[]) => q[k] + ((q[k + 1] ?? 0) - q[k]) * e, up = f > 2.6 ? .8 : .25, out = v3(Math.cos(t), up, Math.sin(t)).normalize(), c = f > 3 ? r.range(.1, 1) : 1; return [v3(Math.cos(t) * R(lx) * .93 * c, R(ly) - .04, -1.05 + Math.sin(t) * R(lz) * .94 * c), v3(-Math.sin(t) + r.range(-.7, .7), r.range(-.65, .25), Math.cos(t) + r.range(-.7, .7)).normalize(), out] })
  } else if (what === 'rumput') bundle(b, r, 1.03, -.8, .62, .25)
  else for (const s of [-1, 1]) { b.part(45); b.loft([[.4, .13], [.6, .16], [.84, .185]].map(([y, k]) => round(v3(s * .34, y, -.72), X, Z.clone().negate(), k, k * 1.45, 10, r, .015)), 'trim', C('#b48a52')); b.part(40); b.loft([.835, .87].map(y => round(v3(s * .34, y, -.72), X, Z.clone().negate(), .195, .275, 10, r)), 'trim', C('#8f6a3c')); const c = r.pick(VEG); for (const [u, v] of [[0, -.14], [.06, .02], [-.07, .04], [.02, .16]]) veg(b, r, v3(s * .34 + u, .89, -.72 + v), r.range(.075, .1), C(c).multiplyScalar(r.range(.88, 1.1))); if (s > 0) { b.part(20); b.block(v3(0, .8, -.72), X, Y, .5, .03, .08, 'trim', C('#6a5a44')) } }
  const g = b.build(2, 2, 2).trim!.geo(); g.computeBoundingSphere(); made.set(id, g); return g
}
export function load(on: 'pickup' | 'scooter', what: Load, i = 0) { const m = new THREE.Mesh(shape(on, what, i), DULL); m.castShadow = m.receiveShadow = true; m.name = 'muatan'; return m }
