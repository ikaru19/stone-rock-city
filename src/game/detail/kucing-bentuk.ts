import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Rng, clamp, lerp, smooth, v3 } from '../../util'
import type { V3 } from '../../util'
import { wardrobe } from '../../cast/wardrobe'
/* ------------------------------------------------------------------ *
 *  THE SHAPE OF A CAT: back, tail and legs are tubes along curves     *
 *  that are laid anew every frame, so it curls up, stretches and      *
 *  leaps without joints that show. The head is one piece with ears    *
 *  and eyes that move. A pose is a row of points in metres: forward   *
 *  is +z, left is +x, 0 is the ground under its belly.                *
 * ------------------------------------------------------------------ */
const { sin, cos, max, min, PI, sqrt, abs, exp, floor } = Math, D = PI / 180
/** Order of the numbers: back 0-14, head 15-17, tail 18-29, paws 30-41 (front left, front right, back left, back right), head yaw pitch roll 42-44, eyes 45, ears back 46, frown 47, thick fur 48. */
export type Pose = Float32Array
type Bagian = { S: number[][]; H: number[]; T: number[][]; F: number[][]; yaw?: number; pitch?: number; roll?: number; mata?: number; telinga?: number; kesal?: number; bulu?: number }
const pose = (p: Bagian): Pose => Float32Array.from([...p.S.flat(), ...p.H, ...p.T.flat(), ...p.F.flat(), (p.yaw ?? 0) * D, (p.pitch ?? 0) * D, (p.roll ?? 0) * D, p.mata ?? 1, p.telinga ?? 0, p.kesal ?? 0, p.bulu ?? 0])
const L = (a: number, r: number, y: number) => [sin(a * D) * r, y, cos(a * D) * r], FR = [[.034, .012, .118], [-.034, .012, .118], [.042, .012, -.118], [-.042, .012, -.118]]
const RING = [L(-118, .092, .056), L(-68, .098, .062), L(-18, .098, .064), L(32, .096, .062), L(78, .094, .06)], EKOR = [L(-152, .112, .036), L(-192, .124, .026), L(-226, .128, .022), L(-252, .126, .022)], LIPAT = [L(120, .112, .014), L(96, .06, .014), L(-60, .05, .014), L(-100, .055, .014)]
export const POSE = {
  tidur: pose({ S: RING, H: L(121, .096, .052), T: EKOR, F: LIPAT, yaw: -118, pitch: 16, roll: -16, mata: 0, bulu: 1 }),
  angkat: pose({ S: [...RING.slice(0, 3), L(32, .092, .07), L(76, .08, .098)], H: L(106, .076, .158), T: EKOR, F: LIPAT, mata: 1, bulu: .8 }),
  diri: pose({ S: [[0, .222, -.145], [0, .238, -.072], [0, .228, .018], [0, .228, .1], [0, .262, .152]], H: [0, .302, .194], T: [[0, .238, -.2], [0, .235, -.262], [0, .262, -.318], [0, .312, -.35]], F: FR }),
  kesal: pose({ S: [[0, .216, -.145], [0, .238, -.072], [0, .23, .018], [0, .214, .1], [0, .226, .158]], H: [0, .244, .206], T: [[0, .24, -.2], [0, .27, -.255], [0, .33, -.285], [0, .392, -.295]], F: FR, pitch: 6, mata: .42, telinga: .8, kesal: 1, bulu: .35 }),
  lari: pose({ S: [[0, .2, -.17], [0, .215, -.085], [0, .205, .02], [0, .2, .12], [0, .222, .182]], H: [0, .24, .232], T: [[0, .21, -.23], [0, .205, -.3], [0, .215, -.365], [0, .235, -.42]], F: FR, telinga: .7, mata: 1 }),
  duduk: pose({ S: [[0, .056, -.092], [0, .092, -.078], [0, .152, -.036], [0, .214, .018], [0, .266, .046]], H: [0, .318, .074], T: [[.045, .03, -.128], [.105, .022, -.086], [.124, .02, -.018], [.098, .02, .048]], F: [[.028, .012, .078], [-.028, .012, .078], [.062, .014, .012], [-.062, .014, .012]] }),
  jongkok: pose({ S: [[0, .135, -.12], [0, .15, -.06], [0, .132, .01], [0, .112, .078], [0, .13, .13]], H: [0, .166, .172], T: [[0, .13, -.172], [0, .1, -.235], [0, .085, -.295], [0, .09, -.35]], F: [[.036, .012, .125], [-.036, .012, .125], [.046, .012, -.07], [-.046, .012, -.07]], pitch: 8 }),
  terbang: pose({ S: [[0, .2, -.19], [0, .212, -.1], [0, .21, .01], [0, .2, .12], [0, .21, .185]], H: [0, .222, .24], T: [[0, .225, -.25], [0, .25, -.32], [0, .28, -.385], [0, .32, -.44]], F: [[.032, .085, .28], [-.032, .07, .27], [.034, .1, -.3], [-.034, .115, -.315]], telinga: .5 }),
  mendarat: pose({ S: [[0, .25, -.125], [0, .225, -.06], [0, .18, .01], [0, .132, .07], [0, .132, .122]], H: [0, .158, .17], T: [[0, .29, -.17], [0, .34, -.21], [0, .39, -.235], [0, .43, -.24]], F: [[.036, .012, .13], [-.036, .012, .13], [.044, .05, -.09], [-.044, .05, -.09]], pitch: 10, telinga: .4 }),
  ngulet: pose({ S: [[0, .262, -.13], [0, .238, -.066], [0, .17, .012], [0, .104, .09], [0, .112, .145]], H: [0, .15, .184], T: [[0, .32, -.165], [0, .37, -.2], [0, .42, -.2], [0, .452, -.176]], F: [[.04, .012, .25], [-.04, .012, .25], [.042, .012, -.125], [-.042, .012, -.125]], pitch: -12, mata: .1, telinga: .5 }),
  pijit: pose({ S: [[0, .13, -.12], [0, .15, -.058], [0, .138, .014], [0, .136, .082], [0, .16, .13]], H: [0, .19, .172], T: [[.04, .1, -.168], [.1, .05, -.19], [.15, .03, -.16], [.17, .026, -.1]], F: [[.03, .012, .12], [-.03, .012, .12], [.05, .012, -.06], [-.05, .012, -.06]], pitch: 14, mata: .5 }),
}
export type NamaPose = keyof typeof POSE

/* ---------------- fur ---------------- */
export type Bulu = 'oranye' | 'belang' | 'sapi' | 'telon'
const C = (s: string) => new THREE.Color(s), H2 = (x: number, y: number) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s) }, N2 = (x: number, y: number) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(H2(i, j), H2(i + 1, j), u), lerp(H2(i, j + 1), H2(i + 1, j + 1), u), v) }
const WARNA: Record<Bulu, { dasar: THREE.Color; garis: THREE.Color; perut: THREE.Color; mata: string; loreng: number; bercak: number }> = {
  oranye: { dasar: C('#d58a44'), garis: C('#a95a20'), perut: C('#f0dcc0'), mata: '#c9b13a', loreng: 1, bercak: 0 }, belang: { dasar: C('#8f8574'), garis: C('#3b362f'), perut: C('#cfc5b2'), mata: '#a9b84a', loreng: 1, bercak: 0 },
  sapi: { dasar: C('#efe9de'), garis: C('#232226'), perut: C('#f6f2ea'), mata: '#b8c04a', loreng: 0, bercak: .47 }, telon: { dasar: C('#f0eadf'), garis: C('#26242a'), perut: C('#f7f3ec'), mata: '#c2a53c', loreng: 0, bercak: .5 },
}, ORANYE = C('#cf7f38')
/** Colour of the fur. `back` 0 belly .. 1 spine, s metres along the body, `sock` 0..1 towards a paw. */
function warnaBulu(k: Bulu, back: number, s: number, side: number, sock: number, out: THREE.Color) {
  const W = WARNA[k], n = N2(s * 38 + 7, back * 9 + side * 5); out.copy(W.dasar).multiplyScalar(.92 + .16 * N2(s * 160, back * 60 + side * 31)); if (W.loreng) { const st = smooth(.05, .55, sin(s * 172 + n * 2.6 + back * 1.4) * .5 + .5 - .22 + n * .25) * smooth(.22, .5, back); out.lerp(W.garis, clamp(st * .8 + smooth(.93, 1, back) * .7)); out.lerp(W.perut, smooth(.3, .08, back)) }
  else { const q = N2(s * 11 + 3.2, back * 2.6 + side * 1.9 + 4); if (q > 1 - W.bercak) out.copy(k === 'telon' && N2(s * 7 + 20, side * 3 + back) > .5 ? ORANYE : W.garis).multiplyScalar(.9 + .2 * n) } if (sock > 0) out.lerp(W.perut, W.loreng ? smooth(.72, .84, sock) : smooth(.4, .7, sock) * .8); return out
}
const TX = 96, TY = 224
/** Picture for back (lower half), tail and legs. */
function kulit(k: Bulu) {
  const cv = document.createElement('canvas'); cv.width = TX; cv.height = TY; const c = cv.getContext('2d')!, d = c.createImageData(TX, TY), q = new THREE.Color(); for (let y = 0; y < TY; y++) for (let x = 0; x < TX; x++) { const v = 1 - (y + .5) / TY, a = (x + .5) / TX, back = .5 - .5 * cos(a * PI * 2), side = a < .5 ? 0 : 1; if (v < .5) warnaBulu(k, back, v * .7, side, 0, q); else if (v < .73) { const t = (v - .5) / .23; warnaBulu(k, WARNA[k].loreng ? .6 : back, .5 + t * .3, 0, 0, q); if (WARNA[k].loreng) q.lerp(WARNA[k].garis, smooth(.8, .95, t) * .8) } else { const t = clamp((v - .75) / .25); warnaBulu(k, .55, .9 + t * .2, side, t, q) } const i = (y * TX + x) * 4; q.convertLinearToSRGB(); d.data[i] = q.r * 255; d.data[i + 1] = q.g * 255; d.data[i + 2] = q.b * 255; d.data[i + 3] = 255 }
  c.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
/* ---------------- head ---------------- */
const cat = (g: THREE.BufferGeometry, f: (p: V3, c: THREE.Color) => void) => { const q = g.index ? g : g, p = q.attributes.position, a = new Float32Array(p.count * 3), v = v3(), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(v.fromBufferAttribute(p, i), c); c.toArray(a, i * 3) } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q }
function kepala(k: Bulu) {
  const W = WARNA[k], skull = new THREE.SphereGeometry(1, 30, 22), p = skull.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const cheek = smooth(.25, -.35, y) * smooth(-.4, .35, z) * smooth(.3, .9, abs(x)), top = smooth(.3, 1, y); x *= .049 * (1 + cheek * .16); y *= .043 * (1 - top * .1); z *= .05 * (1 + smooth(.4, 1, z) * .06); p.setXYZ(i, x, y, z) } skull.computeVertexNormals()
  const wajah = (v: V3, c: THREE.Color) => { const q = N2(v.x * 60 + 9, v.y * 60 + 3); c.copy(W.dasar).multiplyScalar(.93 + .14 * N2(v.x * 300 + 40, v.y * 300 + v.z * 200)); const muz = smooth(-.002, -.016, v.y) * smooth(.012, .034, v.z); if (W.loreng) { const m = smooth(.006, .02, v.y) * smooth(.45, .85, sin(abs(v.x) * 380 + v.y * 90 + 1.1) * .5 + .5), ch = smooth(.022, .04, abs(v.x)) * smooth(.55, .85, sin(v.y * 300 - v.z * 120) * .5 + .5) * smooth(-.03, .0, v.z); c.lerp(W.garis, clamp(m * .75 + ch * .6)) } else if ((k === 'sapi' ? v.x * 1.1 + v.y * .7 + q * .02 > .022 || v.z < -.01 && q > .35 : v.x > .006 + q * .01 && v.y > -.006)) c.copy(W.garis); else if (k === 'telon' && v.x < -.014 + q * .01 && v.y > -.004) c.copy(ORANYE); c.lerp(W.perut, muz); const e = Math.hypot(abs(v.x) - .0205, (v.y - .007) * 1.15); if (v.z > .02) c.lerp(k === 'sapi' || k === 'telon' ? c : W.perut, smooth(.02, .013, e) * .45) }
  const ball = (x: number, y: number, z: number, a: number, b: number, d: number, s = 12) => new THREE.SphereGeometry(1, s, 9).scale(a, b, d).translate(x, y, z), snow = (v: V3, c: THREE.Color) => { c.copy(W.perut).multiplyScalar(.96 + .06 * N2(v.x * 400, v.y * 400)) }, parts = [cat(skull, wajah), cat(ball(.0095, -.0155, .044, .0145, .0105, .0135), snow), cat(ball(-.0095, -.0155, .044, .0145, .0105, .0135), snow), cat(ball(0, -.0265, .036, .013, .008, .012), snow), cat(ball(0, -.003, .046, .0105, .012, .0125), wajah), cat(ball(0, -.0078, .0578, .0058, .0038, .0036, 8), (_, c) => c.set(k === 'belang' ? '#a8625a' : '#d98a86'))]
  // closed lids: a dark curved line that an open eye covers
  for (const s of [1, -1]) { const g = new THREE.TorusGeometry(.0115, .0014, 5, 12, PI * .82).rotateZ(PI * 1.09).scale(1, .55, 1).rotateY(s * .42).translate(s * .0205, .0098, .0435); parts.push(cat(g, (_, c) => c.set('#2a1f1a'))) }
  const wh: number[] = []; for (const s of [1, -1]) for (const [y, t] of [[-.0125, .1], [-.0155, -.05], [-.0185, -.2]]) { const a = [s * .018, y, .051], b = [s * .062, y + t * .06, .04]; wh.push(...a, ...b, a[0], a[1] - .0009, a[2], ...a, a[0], a[1] - .0009, a[2], ...b) } const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wh, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((wh.length / 3) * 2), 2)); wg.computeVertexNormals(); wg.setIndex(Array.from({ length: wh.length / 3 }, (_, i) => i)); parts.push(cat(wg, (_, c) => c.set('#f4f1ea')))
  return mergeGeometries(parts)
}
function telinga(k: Bulu, s: number) {
  const W = WARNA[k], P = [[-.0165, 0, -.004], [.0165, 0, -.006], [0, 0, .0085], [.002, .037, -.003], [0, .005, -.011]], g = new THREE.BufferGeometry(), T = [[0, 2, 3], [2, 1, 3], [1, 4, 3], [4, 0, 3]]; g.setAttribute('position', new THREE.Float32BufferAttribute(T.flatMap(t => t.flatMap(i => [P[i][0] * s, P[i][1], P[i][2]])), 3)); g.computeVertexNormals(); const col: number[] = [], c = new THREE.Color(); T.forEach((_, i) => { for (let e = 0; e < 3; e++) { c.copy(i < 2 ? C('#d8a596') : k === 'sapi' ? W.garis : k === 'telon' ? (s > 0 ? W.garis : ORANYE) : W.dasar); if (i < 2 && e === 2) c.copy(W.dasar); c.toArray(col, col.length) } }); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g
}
function mata(k: Bulu) { const g = new THREE.SphereGeometry(.0122, 20, 14), iris = C(WARNA[k].mata); return cat(g, (v, c) => { const x = abs(v.x) / .0122, y = abs(v.y) / .0122; if (v.z < 0) c.set('#d9d4c8'); else if (x < .3 * sqrt(max(0, 1 - (y / .92) ** 2))) c.set('#0d0c0b'); else if (Math.hypot(x, y) > .9) c.set('#2b241c'); else c.copy(iris).multiplyScalar(.75 + .5 * (v.y / .0122 * .5 + .5)) }) }

/* ---------------- the moving part ---------------- */
const NB = 19, SB = 14, NT = 12, ST = 8, NL = 10, SL = 8, COUNT = NB * (SB + 1) + NT * (ST + 1) + 4 * NL * (SL + 1)
const TEBAL = [[0, .012], [.05, .044], [.14, .06], [.28, .061], [.48, .0635], [.64, .0615], [.76, .056], [.86, .047], [1, .036]], tebal = (t: number) => { let i = 1; while (i < TEBAL.length - 1 && t > TEBAL[i][0]) i++; const [a, u] = TEBAL[i - 1], [b, v] = TEBAL[i]; return lerp(u, v, smooth(0, 1, (t - a) / (b - a))) }
const INDEX: number[] = [], UV: number[] = []; { let o = 0; const tube = (n: number, s: number, v0: number, v1: number) => { for (let i = 0; i < n; i++) for (let j = 0; j <= s; j++) { UV.push(j / s, lerp(v0, v1, i / (n - 1))); if (i < n - 1 && j < s) { const q = o + i * (s + 1) + j; INDEX.push(q, q + 1, q + s + 1, q + 1, q + s + 2, q + s + 1) } } o += n * (s + 1) }; tube(NB, SB, .004, .496); tube(NT, ST, .505, .725); for (let i = 0; i < 4; i++) tube(NL, SL, .755, .996) }
const A = v3(), B = v3(), T1 = v3(), U1 = v3(), V1 = v3(), P0 = v3(), UP = v3(0, 1, 0)
/** Point on a smooth curve through the points of `p`. */
function kurva(p: V3[], t: number, o: V3) { const n = p.length - 1, f = clamp(t) * n, i = min(n - 1, floor(f)), u = f - i, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(n, i + 2)], w = u * u, q = w * u; return o.set(0, 0, 0).addScaledVector(a, (-q + 2 * w - u) / 2).addScaledVector(b, (3 * q - 5 * w + 2) / 2).addScaledVector(c, (-3 * q + 4 * w + u) / 2).addScaledVector(d, (q - w) / 2) }
export class Badan {
  readonly g = new THREE.Group(); readonly now: Pose = POSE.tidur.slice(); /** seconds; breathing and the tail follow it */ t = Math.random() * 9; /** the tail swishes, 0..1 */ kibas = 0
  private geo = new THREE.BufferGeometry(); private pos: Float32Array; private nor: Float32Array; private head = new THREE.Group(); private ear: THREE.Mesh[] = []; private eye: THREE.Mesh[] = []; private spine = Array.from({ length: 6 }, () => v3()); private tail = Array.from({ length: 5 }, () => v3()); private leg = Array.from({ length: 5 }, () => v3())
  constructor(readonly bulu: Bulu) {
    const M = bahan(bulu); this.pos = new Float32Array(COUNT * 3); this.nor = new Float32Array(COUNT * 3); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); this.geo.setIndex(INDEX); const body = new THREE.Mesh(this.geo, M.kulit); body.frustumCulled = false
    this.head.add(new THREE.Mesh(M.kepala, M.cat)); for (const s of [1, -1]) { const e = new THREE.Mesh(s > 0 ? M.kiri : M.kanan, M.cat); e.position.set(s * .0285, .0315, -.004); this.ear.push(e); const o = new THREE.Mesh(M.mata, M.bola); o.position.set(s * .0205, .0072, .0362); this.eye.push(o); this.head.add(e, o) }
    this.g.add(body, this.head); this.g.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true } }); this.g.scale.setScalar(1.14); this.g.userData.dynamic = true; this.hitung(0)
  }
  /** Towards a pose; `k` is how quick, per second. */
  ke(p: Pose, dt: number, k = 8) { const e = 1 - exp(-dt * k), n = this.now; for (let i = 0; i < n.length; i++) n[i] += (p[i] - n[i]) * e }
  private tube(o: number, n: number, s: number, at: (t: number, o: V3) => V3, r: (t: number) => number, wide: number, high: number, side: V3 | null = null) {
    const { pos, nor } = this; let q = o * 3; for (let i = 0; i < n; i++) {
      const t = i / (n - 1); at(max(0, t - .02), A); at(min(1, t + .02), B); T1.subVectors(B, A).normalize(); if (side) U1.copy(side).addScaledVector(T1, -side.dot(T1)).normalize(); else { U1.crossVectors(UP, T1); if (U1.lengthSq() < 1e-4) U1.set(1, 0, 0); U1.normalize() } V1.crossVectors(T1, U1); at(t, P0); const R = r(t)
      for (let j = 0; j <= s; j++) { const a = (j / s) * PI * 2, x = sin(a), y = -cos(a); nor[q] = U1.x * x + V1.x * y; nor[q + 1] = U1.y * x + V1.y * y; nor[q + 2] = U1.z * x + V1.z * y; pos[q] = P0.x + (U1.x * x * wide + V1.x * y * high) * R; pos[q + 1] = P0.y + (U1.y * x * wide + V1.y * y * high) * R; pos[q + 2] = P0.z + (U1.z * x * wide + V1.z * y * high) * R; q += 3 } } return o + n * (s + 1)
  }
  /** Lays the body along the pose of this moment. */
  hitung(dt: number) {
    this.t += dt; const n = this.now, S = this.spine, W = this.tail, G = this.leg, breath = 1 + sin(this.t * lerp(4.2, 2.1, clamp(1 - n[45]))) * lerp(.012, .034, clamp(1 - n[45])); for (let i = 0; i < 6; i++) S[i].set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); W[0].copy(S[0]); for (let i = 0; i < 4; i++) { W[i + 1].set(n[18 + i * 3], n[19 + i * 3], n[20 + i * 3]); const k = this.kibas * (i + 1) * .02; W[i + 1].x += sin(this.t * 5.2 - i * .75) * k; W[i + 1].y += sin(this.t * 3.1 - i) * k * .3 }
    const fur = 1 + n[48] * .1; let o = this.tube(0, NB, SB, (t, q) => kurva(S, t, q), t => tebal(t) * fur * (t > .15 && t < .75 ? breath : 1), .94, 1.04); o = this.tube(o, NT, ST, (t, q) => kurva(W, t, q), t => lerp(.0215, .0125, t) * fur * (t > .96 ? .35 : t < .04 ? .8 : 1), 1, 1)
    for (let i = 0; i < 4; i++) {
      const front = i < 2, s = i % 2 ? -1 : 1, f = n.subarray(30 + i * 3, 33 + i * 3); kurva(S, front ? .62 : .1, A); kurva(S, front ? .66 : .14, B); T1.subVectors(B, A).normalize(); U1.crossVectors(UP, T1).normalize(); V1.crossVectors(T1, U1); G[0].copy(A).addScaledVector(U1, s * .026).addScaledVector(V1, -.012); G[4].set(f[0], f[1], f[2]); const down = G[0].distanceTo(G[4]), long = front ? .215 : .235, spare = sqrt(max(0, long * long - down * down)) * .5
      if (front) { G[1].lerpVectors(G[0], G[4], .42).addScaledVector(T1, -min(.05, spare * .75 + .008)); G[2].lerpVectors(G[0], G[4], .8).addScaledVector(T1, -min(.02, spare * .2)); G[2].y = max(G[2].y, f[1] + .02) } else { G[1].lerpVectors(G[0], G[4], .4).addScaledVector(T1, min(.07, spare * .9 + .012)); G[2].copy(G[4]); G[2].y += .058; G[2].addScaledVector(T1, -min(.045, .02 + spare * .3)) } G[3].copy(G[4]); G[3].y += .008; T1.y = 0; T1.normalize(); G[4].addScaledVector(T1, .022); G[4].y -= .001; const side = U1.clone()
      o = this.tube(o, NL, SL, (t, q) => kurva(G, t, q), front ? t => (t < .12 ? .024 : t < .3 ? .026 : t < .52 ? .0195 : t < .72 ? .014 : t < .95 ? .0165 : .009) : t => (t < .12 ? .034 : t < .3 ? .035 : t < .42 ? .024 : t < .6 ? .0135 : t < .95 ? .016 : .009), 1, 1, side)
    }
    const g = this.geo.attributes; g.position.needsUpdate = g.normal.needsUpdate = true; this.head.position.set(n[15], n[16], n[17]); this.head.rotation.set(n[43], n[42], n[44], 'YXZ'); const open = clamp(n[45]), back = clamp(n[46]), mad = clamp(n[47])
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; this.ear[i].rotation.set(-back * .34 - .1, s * (.25 + back * .8), -s * (.24 + back * .5)); const e = this.eye[i]; e.visible = open > .04; e.scale.set(1, max(.02, open), lerp(.8, 1, open)); e.rotation.set(0, s * .36, -s * mad * .36 + s * .12) }
  }
  buang() { this.g.removeFromParent(); this.geo.dispose() }
}
type Bahan = { kulit: THREE.Material; cat: THREE.Material; bola: THREE.Material; kepala: THREE.BufferGeometry; kiri: THREE.BufferGeometry; kanan: THREE.BufferGeometry; mata: THREE.BufferGeometry }
const semua = new Map<Bulu, Bahan>(); let CAT: THREE.Material | null = null, BOLA: THREE.Material | null = null
export const BULU: Bulu[] = ['oranye', 'belang', 'sapi', 'telon']
export function bahan(k: Bulu): Bahan {
  let b = semua.get(k); if (b) return b; const std = (o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(o); wardrobe.finish?.(m); return m }; CAT ??= std({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }); BOLA ??= std({ vertexColors: true, roughness: .12 }); b = { kulit: std({ map: kulit(k), roughness: .95 }), cat: CAT, bola: BOLA, kepala: kepala(k), kiri: telinga(k, 1), kanan: telinga(k, -1), mata: mata(k) }; semua.set(k, b); return b
}
/** Where the four paws are in a stride. `s` metres walked, `run` 0 walks, 1 gallops. */
export function langkahKaki(n: Pose, s: number, run: number, still = 0) {
  const len = lerp(.24, .62, run), hold = lerp(.62, .36, run), OFF = run > .5 ? [.5, .58, 0, .08] : [.25, .75, 0, .5]; for (let i = 0; i < 4; i++) { const f = (((s / len + OFF[i]) % 1) + 1) % 1, o = 30 + i * 3, base = i < 2 ? .108 : -.112, reach = len * hold * (run > .5 ? .72 : .5); let z: number, y: number; if (f < hold) { z = lerp(reach, -reach, f / hold); y = 0 } else { const u = (f - hold) / (1 - hold); z = lerp(-reach, reach, smooth(0, 1, u)); y = sin(u * PI) * lerp(.03, .06, run) } n[o + 2] = lerp(base + z, FR[i][2], still); n[o + 1] = lerp(.012 + y, .012, still); n[o] = (i % 2 ? -1 : 1) * lerp(.028, .024, run) }
  if (run > .5) { const w = sin((s / len) * PI * 2); n[1] += w * .012; n[4] += w * .014; n[10] -= w * .012 }
}
export const acakBulu = (r: Rng) => r.pick(BULU)
