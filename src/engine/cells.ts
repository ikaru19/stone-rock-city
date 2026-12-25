import * as THREE from 'three'
import type { Batch } from '../util'
import { HEMAT, lepas } from './hemat'
import { Sight } from './sight'
import { Caster, SunSight, casters } from './shadows'

/**
 * Widths: a thing is left out once it is thinner than a sixth of a pixel (at 900 lines). Half a pixel is not enough: a fence is a hundred thin bars side by side, and together
 * they are still seen from 60 metres. `TOP` is the width of the thickest thing in a class, `REACH` how far that class is drawn.
 * Inside every map square the thick things come first, so leaving out thin ones only means drawing a shorter piece of the same list.
 */
const TOP = [Infinity, .3, .16, .1, .06, .035], REACH = [Infinity, 1500, 800, 500, 300, 175], K = TOP.length
/** Faces of one material. `size` = map square in metres, `reach` = nothing of it is drawn further away than this, `cast` = throws shadows. */
export type Layer = { batch: Batch; mat: THREE.Material; size: number; reach?: number; cast?: boolean; receive?: boolean; order?: number; /** extra numbers per corner for the shader */ extra?: { name: string; n: number; data: number[] } }
const SOLID = new THREE.MeshBasicMaterial()

type Run = { start: Int32Array; count: Int32Array; n: number }
/** At most about this many triangles of one material go into one shadow draw, so that the shadow pass can share its work evenly over several frames. */
const LOAD = 40000

/** All faces of one material in one buffer. Only the map squares in view are drawn, together in one go. */
class Sheet {
  mesh: THREE.Mesh; n = 0; private shades: { m: THREE.Mesh; run: Run }[] = []; private casts = false
  private box!: Float32Array; private at!: Uint32Array; private sum!: Uint32Array; private cap!: Float32Array; private cast!: Uint8Array; private far!: Float32Array; private want!: Uint32Array; private pick: number[] = []
  private run!: Run
  constructor(mat: THREE.Material, layers: Layer[]) {
    const g = this.isi(mat, layers), m = (this.mesh = new THREE.Mesh(g, mat)); m.frustumCulled = false; m.receiveShadow = layers[0].receive !== false; m.renderOrder = layers[0].order ?? 0; m.raycast = (ray, out) => this.ray(ray, out); this.hook(m, this.run, 'onBeforeRender', 'onAfterRender')
  }
  /** Works out all numbers. Apart from the constructor: a small function that lives on there would hold every list made here. */
  private isi(mat: THREE.Material, layers: Layer[]) {
    let V = 0, T = 0; for (const l of layers) { V += l.batch.pos.length / 3; T += l.batch.idx.length / 3 }
    /* on a phone direction and colour are whole numbers of one byte, and a picture coordinate is only kept where there is a picture */ const R = HEMAT ? 4 : 3, gambar = !HEMAT || Object.values(mat).some(v => (v as THREE.Texture | null)?.isTexture), pos = new Float32Array(V * 3), nor = HEMAT ? new Int8Array(V * 4) : new Float32Array(V * 3), uv = new Float32Array(gambar ? V * 2 : 0), col = HEMAT ? new Uint8Array(V * 4) : new Float32Array(V * 3), idx = new Uint32Array(T * 3), key = new Uint32Array(T), ids = new Map<number, number>(), cap: number[] = [], cast: number[] = [], lost = new Set<number>(), lists: Uint32Array[] = [], sizes: number[] = []
    let v0 = 0, t0 = 0; layers.forEach((l, q) => {
      const b = l.batch, I = b.idx.salin(new Uint32Array(b.idx.length)) as Uint32Array, P = pos.subarray(v0 * 3), w = b.wide; lists.push(I); b.pos.salin(pos, v0 * 3); if (gambar) b.uv.salin(uv, v0 * 2); if (HEMAT) { b.nor.renggang(nor as Int8Array, v0 * 4); b.col.renggang(col as Uint8Array, v0 * 4) } else { b.nor.salin(nor, v0 * 3); b.col.salin(col, v0 * 3) } const n = b.pos.length / 3; sizes.push(n); b.kosong(); let last = -1, id = 0, m = 0, c = 0
      for (let i = 0, t = t0; i < I.length; i += 3, t++) {
        while (m < w.length && w[m] <= i) { const x = w[m + 1]; c = 0; while (c < K - 1 && x < TOP[c + 1]) c++; m += 2 }
        const a = I[i] * 3, k = ((Math.floor(P[a] / l.size) + 8192) * 16384 + Math.floor(P[a + 2] / l.size) + 8192) * 8 + q; if (k !== last) { last = k; const o = ids.get(k); if (o === undefined) { ids.set(k, (id = ids.size)); cap.push(l.reach ?? Infinity); cast.push(l.cast ? 1 : 0) } else id = o } key[t] = id * K + c
      }
      v0 += n; t0 += I.length / 3
    })
    const n = (this.n = ids.size), sum = (this.sum = new Uint32Array(n * K)), at = (this.at = new Uint32Array(n)), next = new Uint32Array(n * K); for (let t = 0; t < T; t++) sum[key[t]] += 3
    let s = 0; for (let i = 0; i < n; i++) { at[i] = s; let e = 0; for (let k = 0; k < K; k++) { next[i * K + k] = s; s += sum[i * K + k]; sum[i * K + k] = e += sum[i * K + k] } }
    // a corner without a direction (the tip of a leaf that ends in one point) gives a broken, blinding white pixel: take the direction of its face
    for (let i = 0, v = 0; v < V; v++, i += R) if (!(nor[i] * nor[i] + nor[i + 1] * nor[i + 1] + nor[i + 2] * nor[i + 2] > 1e-6)) lost.add(v)
    if (lost.size) { v0 = 0; for (const [q, I] of lists.entries()) { for (let i = 0; i < I.length; i += 3) { const t = [I[i] + v0, I[i + 1] + v0, I[i + 2] + v0]; if (!t.some(v => lost.has(v))) continue; A.fromArray(pos, t[0] * 3); B.fromArray(pos, t[1] * 3).sub(A); C.fromArray(pos, t[2] * 3).sub(A); B.cross(C).normalize(); for (const v of t) if (lost.has(v) && B.lengthSq() > .5) (HEMAT ? B.multiplyScalar(127).round() : B).toArray(nor as Float32Array, v * R) } v0 += sizes[q] } }
    const box = (this.box = new Float32Array(n * 6)); for (let i = 0; i < n; i++) box.set([1e9, 1e9, 1e9, -1e9, -1e9, -1e9], i * 6)
    v0 = t0 = 0; for (const [q, I] of lists.entries()) { for (let i = 0, t = t0; i < I.length; i += 3, t++) { const k = key[t], o = next[k], B = Math.floor(k / K) * 6; next[k] = o + 3; for (let e = 0; e < 3; e++) { const v = I[i + e] + v0, p = v * 3, x = pos[p], y = pos[p + 1], z = pos[p + 2]; idx[o + e] = v; if (x < box[B]) box[B] = x; if (y < box[B + 1]) box[B + 1] = y; if (z < box[B + 2]) box[B + 2] = z; if (x > box[B + 3]) box[B + 3] = x; if (y > box[B + 4]) box[B + 4] = y; if (z > box[B + 5]) box[B + 5] = z } } v0 += sizes[q]; t0 += I.length / 3 }
    this.cap = Float32Array.from(cap); this.cast = Uint8Array.from(cast); this.far = new Float32Array(n); this.want = new Uint32Array(n); this.run = this.list(); this.casts = cast.some(Boolean)
    /* rays and feet read the places and the list; nobody reads the rest again */ const g = new THREE.BufferGeometry(), put = (name: string, a: Float32Array, k: number) => g.setAttribute(name, lepas(new THREE.BufferAttribute(a, k))), kecil = (name: string, a: Int8Array | Uint8Array) => { const q = new THREE.InterleavedBuffer(a, 4); lepas(q as unknown as THREE.BufferAttribute); g.setAttribute(name, new THREE.InterleavedBufferAttribute(q, 3, 0, true)) }; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (HEMAT) { kecil('normal', nor as Int8Array); kecil('color', col as Uint8Array) } else { put('normal', nor as Float32Array, 3); put('color', col as Float32Array, 3) } if (gambar) put('uv', uv, 2); g.setIndex(new THREE.BufferAttribute(idx, 1)); const x = layers[0].extra; if (x) put(x.name, Float32Array.from(x.data), x.n)
    g.boundingSphere = new THREE.Sphere(); const all = new THREE.Box3(); for (let i = 0; i < n; i++) { all.expandByPoint(A.fromArray(box, i * 6)); all.expandByPoint(A.fromArray(box, i * 6 + 3)) } g.boundingBox = all; all.getBoundingSphere(g.boundingSphere)
    return g
  }
  private list(): Run { return { start: new Int32Array(this.n), count: new Int32Array(this.n), n: 0 } }
  private shade(i: number) { if (!this.shades[i]) { const mat = this.mesh.material as THREE.MeshStandardMaterial, m = new THREE.Mesh(this.mesh.geometry, mat.alphaTest ? mat : SOLID), run = this.list(); m.castShadow = true; m.frustumCulled = m.matrixAutoUpdate = false; this.hook(m, run, 'onBeforeShadow', 'onAfterShadow'); this.shades[i] = { m, run } } return this.shades[i] }
  /** The first square goes through three.js, which sets everything up; the others follow with the same settings in one call. */
  private hook(m: THREE.Mesh, r: Run, before: 'onBeforeRender' | 'onBeforeShadow', after: 'onAfterRender' | 'onAfterShadow') {
    const g = m.geometry; m[before] = () => g.setDrawRange(r.start[0] / 4, r.count[0])
    m[after] = (R: THREE.WebGLRenderer) => {
      g.setDrawRange(0, Infinity); if (r.n < 2) return; const gl = R.getContext() as WebGL2RenderingContext, x = R.extensions.get('WEBGL_multi_draw') as { multiDrawElementsWEBGL(m: number, c: Int32Array, co: number, t: number, s: Int32Array, so: number, n: number): void } | null, up = (R.info as unknown as { update(c: number, m: number, i: number): void }).update
      if (x) { let s = 0; for (let i = 1; i < r.n; i++) s += r.count[i]; x.multiDrawElementsWEBGL(gl.TRIANGLES, r.count, 1, gl.UNSIGNED_INT, r.start, 1, r.n - 1); up(s, gl.TRIANGLES, 1) } else for (let i = 1; i < r.n; i++) { gl.drawElements(gl.TRIANGLES, r.count[i], gl.UNSIGNED_INT, r.start[i]); up(r.count[i], gl.TRIANGLES, 1) }
    }
  }
  /** Which squares are in the picture, near ones first (see-through things: far ones first). `f` = factor on all distances. */
  view(s: Sight, f: number) {
    const { box, far, pick, run } = this, back = (this.mesh.material as THREE.Material).transparent ? -1 : 1; pick.length = 0
    for (let i = 0; i < this.n; i++) { if (!s.box(box, i)) continue; const d = s.gap(box, i) / f; if (d > this.cap[i]) continue; let k = K - 1; while (d > REACH[k]) k--; const c = this.sum[i * K + k]; if (!c) continue; far[i] = d * back; this.want[i] = c; pick.push(i) }
    pick.sort((a, b) => far[a] - far[b]); run.n = pick.length; for (let q = 0; q < pick.length; q++) { const i = pick[q]; run.start[q] = this.at[i] * 4; run.count[q] = this.want[i] } this.mesh.layers.mask = run.n ? 1 : 0
  }
  /** Squares whose shadows can fall into the shadow picture. One dot of it is about six centimetres, so further away thin things are left out, but not near the player: the bars of a fence are thinner than a dot and still draw their pattern. */
  shadow(s: SunSight) {
    const { box } = this, out: THREE.Mesh[] = []; if (!this.casts) return out; let q = this.shades[0], sum = Infinity
    for (let i = 0; i < this.n; i++) {
      if (!this.cast[i] || !s.box(box, i)) continue; const o = i * 6, d = Math.hypot(Math.max(box[o] - s.cx, 0, s.cx - box[o + 3]), Math.max(box[o + 2] - s.cz, 0, s.cz - box[o + 5])), c = this.sum[i * K + (d < 30 ? 5 : d < 45 ? 4 : d < 70 ? 3 : 2)]; if (!c) continue
      if (sum + c / 3 > LOAD) { q = this.shade(out.length); q.run.n = 0; sum = 0; out.push(q.m) } q.run.start[q.run.n] = this.at[i] * 4; q.run.count[q.run.n++] = c; q.m.userData.cost = sum += c / 3
    } return out
  }
  /** A ray only looks at the squares it goes through. */
  private ray(ray: THREE.Raycaster, out: THREE.Intersection[]) { const g = this.mesh.geometry, b = new THREE.Box3(); for (let i = 0; i < this.n; i++) { b.min.fromArray(this.box, i * 6); b.max.fromArray(this.box, i * 6 + 3); if (!ray.ray.intersectsBox(b)) continue; g.setDrawRange(this.at[i], this.sum[i * K + K - 1]); THREE.Mesh.prototype.raycast.call(this.mesh, ray, out) } g.setDrawRange(0, Infinity) }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3()

/**
 * One piece of the map: everything in it that never moves, one draw per material. The renderer asks it before every picture which map squares are needed.
 * Later the map is made of many of these: build one when the player comes near, `dispose()` it when they have left.
 * The distance of level 1 is a dial: `levels[1].distance / Piece.BASE` stretches or shrinks all viewing distances (the picture settings use this).
 */
export class Piece extends THREE.LOD {
  static BASE = 100; sheets: Sheet[] = []; private sight = new Sight(); private caster: Caster
  constructor(layers: Layer[]) {
    super(); this.addLevel(new THREE.Object3D(), 0); this.addLevel(new THREE.Object3D(), Piece.BASE); const by = new Map<THREE.Material, Layer[]>(); for (const l of layers) if (l.batch.idx.length) (by.get(l.mat) ?? by.set(l.mat, []).get(l.mat)!).push(l)
    for (const [m, l] of by) { const s = new Sheet(m, l); this.sheets.push(s); this.add(s.mesh) } this.traverse(o => { o.matrixAutoUpdate = false })
    this.caster = { owner: this, version: 1, still: s => this.sheets.flatMap(q => q.shadow(s)) }; casters.add(this.caster)
  }
  override update(cam: THREE.Camera) { this.sight.from(cam); const f = this.levels[1].distance / Piece.BASE; for (const s of this.sheets) s.view(this.sight, f) }
  /** Gives all memory back. The materials belong to somebody else and stay. */
  dispose() { casters.delete(this.caster); for (const s of this.sheets) s.mesh.geometry.dispose(); this.removeFromParent() }
}
