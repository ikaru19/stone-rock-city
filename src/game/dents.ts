import * as THREE from 'three'
import { Rng, clamp, smooth } from '../util'
import type { Car } from '../vehicles'
import type { Side } from './crash'
import { sheetsOf } from './cabin'

/* ------------------------------------------------------------------ *
 *  DENTS: what a crash leaves behind on a car. The sheet metal of the *
 *  car that was hit is pushed in where it was hit, the lamps on that  *
 *  side go dark, and bits of both fly about and stay on the road for  *
 *  a while. Only a car with a dent gets a shape of its own, all the   *
 *  others go on sharing theirs.                                       *
 * ------------------------------------------------------------------ */
const { abs, max, hypot } = Math
/** Folds of about a hand and a half, -1 to 1. Smooth, so neighbouring panels fold together and nothing tears open between them. */
const grain = (x: number, y: number, z: number) => (Math.sin(x * 13 + z * 4.1 + 1.3) + Math.sin(y * 17 - x * 5.3 + 4.2) + Math.sin(z * 15 + y * 6.7 + 2.1)) / 2.4
const GLUM = new THREE.MeshStandardMaterial({ color: '#241d1b', roughness: .55, metalness: 0 })

type Hit = { side: Side; x: number; y: number; z: number; dv: number; /** metres it reaches; left out: what a crash of this strength does */ r?: number }
/** `shapes`: for every shape a part of this car has worn, the bent copy of it. */
type Bent = { hits: Hit[]; parts: THREE.Mesh[]; shapes: Map<THREE.BufferGeometry, THREE.BufferGeometry>; on: [THREE.Mesh, THREE.BufferGeometry, THREE.BufferGeometry][]; dark: boolean[]; cover: THREE.Mesh | null; /** faces that are not there any more, by their corners: broken windows, a mirror */ cuts: { of: unknown; v: ReadonlySet<number>; glass: boolean }[]; ix: Map<THREE.BufferGeometry, { a: THREE.BufferAttribute; /** corners left, -1 = work it out again */ n: number }>; /** too far away to see it: then it is drawn together with all the whole cars again */ far: boolean }
/** The bent shapes are worn only while the picture is drawn: `wear` right before it, `lift` when the next frame begins. All other code (cabin.ts changes shapes when a door opens, and finds the parts by their shape) sees nothing but the shapes it knows. */
export class Dents {
  private cars = new Map<Car, Bent>()
  /** Where the player is: beyond 60 m nobody can tell a dent, and a bent car costs about eight drawings of its own. */ eye: { x: number; z: number } | null = null
  get count() { return this.cars.size }
  has(c: Car) { return this.cars.has(c) }
  private own(c: Car) {
    let b = this.cars.get(c); if (b) return b; const m = c.m; this.lift(); b = { hits: [], parts: [m.paint, m.trim, m.glass, m.head, m.tail].map((g, i) => c.g.children.find(o => (o as THREE.Mesh).geometry === g) ?? c.g.children[i]).filter(o => (o as THREE.Mesh).isMesh) as THREE.Mesh[], shapes: new Map(), on: [], dark: [false, false, false, false], cover: null, cuts: [], ix: new Map(), far: false }; this.cars.set(c, b); return b
  }
  wear() {
    for (const [c, b] of this.cars) {
      if (b.on.length || !c.g.visible) continue; if (this.eye) { const p = c.g.position; b.far = hypot(p.x - this.eye.x, p.z - this.eye.z) > (b.far ? 60 : 66) } if (b.cover && (b.cover.parent === c.g) === b.far) { if (b.far) b.cover.removeFromParent(); else { c.g.add(b.cover); b.cover.updateWorldMatrix(false, false) } } if (b.far) continue; if (b.hits.length || b.cuts.length) for (const L of [b.parts, sheetsOf(c)]) for (let i = 0; i < L.length; i++) { const m = L[i], was = m.geometry, g = this.shape(c, was, L === b.parts ? i < 2 : i % 3 < 2 /* paint and trim, not the glass */); if (b.cuts.length) { const q = this.index(b, was, !(m.material as THREE.Material).transparent), ix = q?.a ?? base(was).index!; if (g.index !== ix) g.setIndex(ix); g.setDrawRange(0, q?.n ?? Infinity) } m.geometry = g; b.on.push([m, was, g]) }
    }
  }
  /** The bent copy of one of this car's shapes. */
  shape(c: Car, was: THREE.BufferGeometry, sheet = false) { const b = this.own(c); let g = b.shapes.get(was); if (!g) { const o = base(was, sheet); g = copy(o); for (const h of b.hits) press(c, o, g, h); b.shapes.set(was, g) } return g }
  /** Leaves faces out from now on: those of `of` with a corner in `v`. Broken glass is only left out where one can look inside, the cheap dark glass looks like a hole by itself. */
  cut(c: Car, of: THREE.BufferGeometry, v: ReadonlySet<number>, glass: boolean) { const b = this.own(c); b.cuts.push({ of: of.attributes.position, v, glass }); for (const q of b.ix.values()) q.n = -1 }
  private index(b: Bent, was: THREE.BufferGeometry, dull: boolean) {
    const C = b.cuts.filter(q => q.of === was.attributes.position && !(q.glass && dull)); if (!C.length) return null; let q = b.ix.get(was); if (q && q.n >= 0) return q; const I = base(was).index!.array; if (!q) b.ix.set(was, (q = { a: new THREE.BufferAttribute(I.slice() as typeof I, 1), n: 0 })); const A = q.a.array; q.n = 0; for (let i = 0; i < I.length; i += 3) if (!C.some(e => e.v.has(I[i]) || e.v.has(I[i + 1]) || e.v.has(I[i + 2]))) { A[q.n++] = I[i]; A[q.n++] = I[i + 1]; A[q.n++] = I[i + 2] } q.a.needsUpdate = true; return q
  }
  lift() { for (const b of this.cars.values()) { for (const [m, was, g] of b.on) if (m.geometry === g) m.geometry = was; b.on.length = 0 } }
  /** Pushes the sheet in at (x, y, z) of the model. `dv`: how much of its speed the car lost there, m/s. */
  hit(c: Car, side: Side, x: number, y: number, z: number, dv: number, r?: number) {
    const b = this.own(c), s = c.m.spec, h = { side, x: clamp(x, -s.W / 2, s.W / 2), y: clamp(y, .3, max(1.05, s.belt - .06)), z: clamp(z, -s.L / 2, s.L / 2), dv, r }; b.hits.push(h); for (const [was, g] of b.shapes) press(c, base(was), g, h); if (b.cover) this.glum(c, b)
  }
  /** Lamps: 0, 1 the left and right one in front, 2, 3 at the back. */
  lamp(c: Car, i: number, off: boolean) { const b = off ? this.own(c) : this.cars.get(c); if (!b || b.dark[i] === off) return; b.dark[i] = off; this.glum(c, b) }
  /** The cover over broken lamps is the glass of the lamp itself, a little further out. One shape for all of them: every drawing counts. */
  private glum(c: Car, b: Bent) {
    if (b.cover) { b.cover.removeFromParent(); b.cover.geometry.dispose(); b.cover = null } const out: number[] = [], nor: number[] = []
    for (const end of [0, 2]) {
      if (!b.dark[end] && !b.dark[end + 1]) continue; const was = end ? c.m.tail : c.m.head; let g = b.shapes.get(was); if (!g) { g = copy(was); for (const h of b.hits) press(c, was, g, h); b.shapes.set(was, g) }
      const P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array, F = was.attributes.position.array as Float32Array, I = g.index?.array, n = I ? I.length : P.length / 3, at = (t: number) => (I ? I[t] : t) * 3
      for (let t = 0; t < n; t += 3) { const x = (F[at(t)] + F[at(t + 1)] + F[at(t + 2)]) / 3; if (abs(x) < .3 || !b.dark[end + (x > 0 ? 0 : 1)]) continue; for (let e = 0; e < 3; e++) { const q = at(t + e); for (let a = 0; a < 3; a++) { out.push(P[q + a] + N[q + a] * .006); nor.push(N[q + a]) } } }
    }
    if (!out.length) return; const m = (b.cover = new THREE.Mesh(new THREE.BufferGeometry(), GLUM)); m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); m.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.name = 'lampu-mati'; c.g.add(m)
  }
  dark(c: Car, i: number) { return !!this.cars.get(c)?.dark[i] }
  /** Whole again. */
  mend(c: Car) { const b = this.cars.get(c); if (!b) return; this.lift(); b.dark.fill(false); this.glum(c, b); for (const [was, g] of b.shapes) free(g, b.ix.get(was)?.a ?? null); this.cars.delete(c) }
  each(f: (c: Car) => void) { for (const c of this.cars.keys()) f(c) }
}
/** A door is drawn with four corners, and four corners cannot have a dent in the middle. Sheet metal that gets hit is cut into triangles of about a hand first, once per model; the edges are halved the same way on both sides, so nothing tears open. */
const fine = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>(), HAND = .13
const base = (was: THREE.BufferGeometry, sheet = false) => { let g = fine.get(was); if (!g) { if (!sheet) return was; fine.set(was, (g = refine(was))) } return g }
export function refine(was: THREE.BufferGeometry, hand = HAND, all = false) {
  const A = Object.entries(was.attributes).map(([k, a]) => ({ k, n: a.itemSize, d: Array.from(a.array as Float32Array) })), P = A.find(a => a.k === 'position')!.d; let T: number[] = Array.from(was.index!.array), count = P.length / 3; const long = (a: number, b: number) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2 > hand * hand
  for (let pass = 0; pass < 5; pass++) {
    const mids = new Map<number, number>(), out: number[] = [], mid = (a: number, b: number) => { const k = a < b ? a * 1048576 + b : b * 1048576 + a; let m = mids.get(k); if (m === undefined) { m = count++; mids.set(k, m); for (const q of A) for (let e = 0; e < q.n; e++) q.d.push((q.d[a * q.n + e] + q.d[b * q.n + e]) / 2) } return m }
    for (let i = 0; i < T.length; i += 3) {
      const a = T[i], b = T[i + 1], c = T[i + 2], ya = P[a * 3 + 1], yb = P[b * 3 + 1], yc = P[c * 3 + 1]; if (!all && (max(ya, yb, yc) < .34 || Math.min(ya, yb, yc) > 1.3)) { out.push(a, b, c); continue } // the floor and the roof: nobody hits those
      const x = long(a, b), y = long(b, c), z = long(c, a); if (!x && !y && !z) { out.push(a, b, c); continue } const p = x ? mid(a, b) : -1, q = y ? mid(b, c) : -1, r = z ? mid(c, a) : -1
      if (x && y && z) out.push(a, p, r, p, b, q, r, q, c, p, q, r); else if (x && y) out.push(p, b, q, a, p, q, a, q, c); else if (y && z) out.push(q, c, r, b, q, r, b, r, a); else if (z && x) out.push(r, a, p, c, r, p, c, p, b); else if (x) out.push(a, p, c, p, b, c); else if (y) out.push(b, q, a, q, c, a); else out.push(c, r, b, r, a, b)
    } if (out.length === T.length) break; T = out
  }
  const g = new THREE.BufferGeometry(); for (const q of A) { if (q.k === 'normal') for (let i = 0; i < q.d.length; i += 3) { const l = hypot(q.d[i], q.d[i + 1], q.d[i + 2]) || 1; q.d[i] /= l; q.d[i + 1] /= l; q.d[i + 2] /= l } g.setAttribute(q.k, new THREE.Float32BufferAttribute(q.d, q.n)) } g.setIndex(T); g.boundingSphere = was.boundingSphere; g.boundingBox = was.boundingBox; return g
}
/** A shape with places and normals of its own; everything else stays shared. */
function copy(was: THREE.BufferGeometry) { const g = new THREE.BufferGeometry(); for (const k of Object.keys(was.attributes)) g.setAttribute(k, k === 'position' || k === 'normal' ? (was.attributes[k] as THREE.BufferAttribute).clone() : was.attributes[k]); g.setIndex(was.index); for (const q of was.groups) g.addGroup(q.start, q.count, q.materialIndex); g.boundingSphere = was.boundingSphere; g.boundingBox = was.boundingBox; return g }
/** Lets go of it without taking along what the others still use. */
function free(g: THREE.BufferGeometry, own: THREE.BufferAttribute | null) { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.setIndex(own); g.dispose() }
function press(c: Car, was: THREE.BufferGeometry, g: THREE.BufferGeometry, h: Hit) {
  const { side, x, y, z, dv, r: own } = h, s = c.m.spec, end = side === 'front' || side === 'back', k = clamp((dv - 1.6) / 13), deep = (end ? .34 : .15) * Math.pow(k, .75) + .02, most = end ? .42 : own ? .08 /* what is behind the sheet of a door begins there */ : .17, R = own ?? (end ? .5 + k * .5 : .42 + k * .4), dx = side === 'left' ? -1 : side === 'right' ? 1 : 0, dz = side === 'front' ? -1 : side === 'back' ? 1 : 0
  const P = g.attributes.position as THREE.BufferAttribute, A = P.array as Float32Array, F = was.attributes.position.array as Float32Array, n = A.length / 3; let any = false; if (!moved || moved.length < n) moved = new Uint8Array(max(n, 4096)); moved.fill(0, 0, n)
  for (let i = 0; i < n; i++) {
    const q = i * 3, X = F[q], Y = F[q + 1], Z = F[q + 2], a = end ? X - x : Z - z, u = Y - y, d = end ? abs(Z - z) : abs(X - x), w = smooth(R, R * .15, hypot(a * (end ? .75 : .6), u * .8)) * smooth(end ? 1.05 : .6, .05, d); if (w < .015) continue
    const r = grain(X, Y, Z), low = Y < s.belt + .1 ? 1 : .35 /* the roof and the posts hold better */, D = deep * w * (1 + r * .42) * low
    const ox = A[q] - X + dx * D + (end ? grain(Z, X, Y) * deep * w * .22 * low : 0), oy = A[q + 1] - Y + (end ? deep * w * smooth(s.belt - .25, s.belt, Y) * smooth(.05, .5, d) * .55 * low : 0) + r * deep * w * .12, oz = A[q + 2] - Z + dz * D, l = hypot(ox, oy, oz), far = own ? max(most, hypot(A[q] - X, A[q + 1] - Y, A[q + 2] - Z)) : most, t = l > far ? far / l : 1; A[q] = X + ox * t; A[q + 1] = Y + oy * t; A[q + 2] = Z + oz * t; moved[i] = 1; any = true
  } if (any) { P.needsUpdate = true; bend(g) }
}
let moved: Uint8Array | null = null; const acc = { a: new Float32Array(0) }
/** New normals where the sheet has moved. Vertices that belonged together still do, so soft edges stay soft. */
function bend(g: THREE.BufferGeometry) {
  const P = g.attributes.position.array as Float32Array, N = g.attributes.normal as THREE.BufferAttribute, B = N.array as Float32Array, I = g.index?.array, n = P.length, T = I ? I.length : n / 3, M = moved!; if (acc.a.length < n) acc.a = new Float32Array(max(n, 12288)); const S = acc.a; S.fill(0, 0, n)
  for (let t = 0; t < T; t += 3) { const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2; if (!M[a] && !M[b] && !M[c]) continue; const i = a * 3, j = b * 3, k = c * 3, ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [i, j, k]) { S[q] += x; S[q + 1] += y; S[q + 2] += z } }
  for (let v = 0; v < n / 3; v++) { if (!M[v]) continue; const q = v * 3, l = hypot(S[q], S[q + 1], S[q + 2]); if (l < 1e-9) continue; B[q] = S[q] / l; B[q + 1] = S[q + 1] / l; B[q + 2] = S[q + 2] / l } N.needsUpdate = true
}

/* ---------------- bits on the road ---------------- */
const BITS = 72, LIFE = 16, UP = new THREE.Vector3(1, 1, 1)
/** Splinters of lamps, paint and bumper: thrown up, two or three hops, and then they lie there. One draw call, none when there are none. */
export class Bits {
  private mesh: THREE.InstancedMesh; private p = new Float32Array(BITS * 3); private v = new Float32Array(BITS * 3); private a = new Float32Array(BITS * 3); private w = new Float32Array(BITS * 3); private t = new Float32Array(BITS); private size = new Float32Array(BITS); private still = new Uint8Array(BITS); private next = 0; private live = 0; private rng = new Rng(616); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private at = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color()
  constructor(scene: THREE.Object3D, private ground: (x: number, z: number, y: number) => number) {
    const g = new THREE.TetrahedronGeometry(1); g.scale(1, .28, .7); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .45, metalness: .1 }), BITS); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'pecahan-mobil'; this.m.makeScale(0, 0, 0); for (let i = 0; i < BITS; i++) { this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c) } scene.add(this.mesh)
  }
  burst(n: number, x: number, y: number, z: number, vx: number, vz: number, colors: readonly THREE.ColorRepresentation[]) {
    const r = this.rng; for (; n > 0; n--) { const i = this.next, q = i * 3; this.next = (i + 1) % BITS; this.p[q] = x + r.range(-.25, .25); this.p[q + 1] = y + r.range(-.12, .25); this.p[q + 2] = z + r.range(-.25, .25); this.v[q] = vx * r.range(.2, .9) + r.range(-1.9, 1.9); this.v[q + 1] = r.range(1.1, 3.6); this.v[q + 2] = vz * r.range(.2, .9) + r.range(-1.9, 1.9); for (let k = 0; k < 3; k++) { this.a[q + k] = r.range(-3, 3); this.w[q + k] = r.range(-14, 14) } this.t[i] = LIFE; this.size[i] = r.range(.028, .075); this.still[i] = 0; this.mesh.setColorAt(i, this.c.set(colors[r.int(0, colors.length - 1)])) } this.live = LIFE; this.mesh.visible = true; this.mesh.instanceColor!.needsUpdate = true
  }
  update(dt: number) {
    if (this.live <= 0) return; this.live -= dt; let any = false; for (let i = 0; i < BITS; i++) {
      if (this.t[i] <= 0) continue; const q = i * 3; this.t[i] -= dt; if (this.still[i] && this.t[i] > .6) continue; any = true
      if (!this.still[i]) { this.v[q + 1] -= 9.8 * dt; for (let k = 0; k < 3; k++) { this.p[q + k] += this.v[q + k] * dt; this.a[q + k] += this.w[q + k] * dt } const g = this.ground(this.p[q], this.p[q + 2], this.p[q + 1]) + .012; if (this.p[q + 1] < g) { this.p[q + 1] = g; const f = abs(this.v[q + 1]); this.v[q + 1] = f * .32; for (const k of [0, 2]) { this.v[q + k] *= .55; this.w[q + k] *= .4 } if (f < .9) { this.still[i] = 1; this.a[q] = this.a[q + 2] = 0 } } }
      this.at.fromArray(this.p, q); this.q.setFromEuler(this.e.set(this.a[q], this.a[q + 1], this.a[q + 2])); this.s.copy(UP).multiplyScalar(this.size[i] * clamp(this.t[i] / .6)); this.mesh.setMatrixAt(i, this.m.compose(this.at, this.q, this.s)) } if (any) this.mesh.instanceMatrix.needsUpdate = true; if (this.live <= 0) this.mesh.visible = false
  }
  clear() { this.t.fill(0); this.live = 0; this.mesh.visible = false }
}

