import * as THREE from 'three'
import { farMaterial } from './wardrobe'

/* ------------------------------------------------------------------ *
 *  THE THRONG: everybody who wears the small version, in one drawing, *
 *  however many they are. One more drawing makes the shadows of all   *
 *  of them, and of those who stand near and are drawn in full: from   *
 *  above nobody can tell the difference. Each has a seat with their   *
 *  own corners and bones; who is out of the picture or behind a       *
 *  closed door is left out frame by frame.                            *
 * ------------------------------------------------------------------ */
/** Somebody who can take a seat. `rest` = where every bone sits in the body, as in a Skeleton. */
export type Standing = { g: THREE.Object3D; bones: readonly THREE.Bone[]; rest: readonly THREE.Matrix4[]; /** drawn just now */ shown(now: number): void; /** the seat is gone: they left the scene */ lost(): void; /** is drawn by themselves, only the shadow comes from here */ near: boolean; /** throws a shadow at all */ casts: boolean }
type Seat = { who: Standing | null; geo: THREE.BufferGeometry | null; bones: number; /** 0 left out, 1 picture, 2 picture and shadow, 3 shadow */ in: number; gone: number }
const SEATS = 96, BONES = 36, VERTS = 682, FACES = 3760, NEED = new WeakMap<THREE.BufferGeometry, number>(), M = new THREE.Matrix4(), BALL = new THREE.Sphere(new THREE.Vector3(), 1.6), /** metres from the eye where shadows end, and how far outside the picture somebody may stand while their shadow still falls into it */ SHADE = 66, LONG = 10
/** How many bones this body uses. */
const bonesOf = (g: THREE.BufferGeometry) => { let n = NEED.get(g); if (n === undefined) { n = 0; for (const i of g.attributes.skinIndex.array as Uint8Array) if (i >= n) n = i + 1; NEED.set(g, n) } return n }
const size = Math.ceil(Math.sqrt(SEATS * BONES * 4) / 4) * 4

export class Throng extends THREE.SkinnedMesh {
  /** For checks: people with a seat, and people drawn in the last frame. */ count = 0; drawn = 0
  private seats: Seat[] = Array.from({ length: SEATS }, () => ({ who: null, geo: null, bones: 0, in: 0, gone: 0 })); private of = new Map<Standing, number>(); private look = new THREE.Frustum(); private data = new Float32Array(size * size * 4); private dirty = true; private from = 0; private upto = 0; private total = 0
  constructor(private cam: THREE.Camera) {
    const g = new THREE.BufferGeometry(), n = SEATS * VERTS, put = (k: string, a: THREE.TypedArray, w: number, norm: boolean) => g.setAttribute(k, new THREE.BufferAttribute(a, w, norm).setUsage(THREE.DynamicDrawUsage))
    put('position', new Float32Array(n * 3), 3, false); put('normal', new Int8Array(n * 4), 4, true); put('color', new Uint16Array(n * 4), 4, true); put('skinIndex', new Uint16Array(n * 4), 4, false); put('skinWeight', new Uint8Array(n * 4), 4, true); g.setIndex(new THREE.BufferAttribute(new Uint16Array(SEATS * FACES), 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0)
    super(g, farMaterial()); this.name = 'throng'; this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); this.frustumCulled = false; this.castShadow = this.receiveShadow = true; this.userData.dynamic = true
    // the renderer asks a skeleton for its bones once a frame, when every place in the scene is known and before anything is drawn: exactly the moment to choose who is in the picture
    const s = new THREE.Skeleton([], []), t = new THREE.DataTexture(this.data, size, size, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; s.boneMatrices = this.data; s.boneTexture = t; s.update = () => this.gather(); this.bind(s, new THREE.Matrix4())
    this.onBeforeShadow = () => g.setDrawRange(this.from, this.total - this.from); this.onAfterShadow = () => g.setDrawRange(0, this.upto)
  }
  has(p: Standing) { return this.of.has(p) }
  /** Takes a seat in this body, or changes into it. False when it does not fit or everything is taken: then they are drawn by themselves. */
  join(p: Standing, geo: THREE.BufferGeometry): boolean {
    let i = this.of.get(p) ?? -1; if (i >= 0 && this.seats[i].geo === geo) return true; const A = geo.attributes, n = A.position.count, m = geo.index!.count, b = bonesOf(geo); if (n > VERTS || m > FACES || b > BONES || b > p.bones.length) { this.leave(p); return false }
    if (i < 0) { i = this.seats.findIndex(s => !s.who); if (i < 0) return false; this.of.set(p, i); this.count++ } const s = this.seats[i], T = this.geometry.attributes, at = i * VERTS; s.who = p; s.geo = geo; s.bones = b; s.gone = 0; s.in = 0; this.dirty = true
    for (const k of ['position', 'normal', 'color', 'skinWeight'] as const) { const a = T[k] as THREE.BufferAttribute; (a.array as Float32Array).set(A[k].array as Float32Array, at * a.itemSize); a.addUpdateRange(at * a.itemSize, n * a.itemSize); a.needsUpdate = true }
    const a = T.skinIndex as THREE.BufferAttribute, from = A.skinIndex.array as Uint8Array, to = a.array as Uint16Array; for (let k = 0; k < n * 4; k++) to[at * 4 + k] = from[k] + i * BONES; a.addUpdateRange(at * 4, n * 4); a.needsUpdate = true; return true
  }
  leave(p: Standing) { const i = this.of.get(p); if (i === undefined) return; this.of.delete(p); this.count--; const s = this.seats[i]; s.who = s.geo = null; if (s.in) this.dirty = true; s.in = 0 }
  private gather() {
    const f = this.look.setFromProjectionMatrix(M.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)), now = performance.now(), E = M.copy(this.cam.matrixWorld).elements, ex = E[12], ez = E[14]; let n = 0, any = false
    for (let i = 0; i < SEATS; i++) {
      const s = this.seats[i], w = s.who; if (!w) continue; let o: THREE.Object3D | null = w.g, seen = true, home = false; while (o) { if (!o.visible) seen = false; if (o === this.parent) { home = true; break } o = o.parent }
      if (!home || !seen) { if (++s.gone > 90) { this.leave(w); w.lost(); continue } } else s.gone = 0; // gone from town, or indoors: the seat is free for somebody else
      let is = 0
      if (seen && home) { const e = w.g.matrixWorld.elements; BALL.center.set(e[12], e[13] + .9, e[14]); BALL.radius = 1.6; if (!w.near && f.intersectsSphere(BALL)) is = 1; if (w.casts && Math.hypot(e[12] - ex, e[14] - ez) < SHADE) { BALL.radius = LONG; if (is || f.intersectsSphere(BALL)) is = is ? 2 : 3 } }
      if (is !== s.in) { s.in = is; this.dirty = true } if (!is) continue; if (is < 3) { n++; w.shown(now) } any = true; const d = this.data; let k = i * BONES * 16; for (let b = 0; b < s.bones; b++, k += 16) M.multiplyMatrices(w.bones[b].matrixWorld, w.rest[b]).toArray(d, k)
    }
    this.drawn = n; if (any) this.skeleton.boneTexture!.needsUpdate = true; if (!this.dirty) return; this.dirty = false
    // first those without a shadow, then those with both, then the shadows of the near ones: the picture takes the first two parts, the sun the last two
    const ix = this.geometry.index!, to = ix.array as Uint16Array; let c = 0; for (let part = 1; part < 4; part++) { for (let i = 0; i < SEATS; i++) { const s = this.seats[i]; if (s.in !== part) continue; const a = s.geo!.index!.array as Uint16Array, at = i * VERTS; for (let k = 0; k < a.length; k++) to[c++] = a[k] + at } if (part === 1) this.from = c; else if (part === 2) this.upto = c }
    this.total = c; this.geometry.setDrawRange(0, this.upto); if (c) { ix.clearUpdateRanges(); ix.addUpdateRange(0, c); ix.needsUpdate = true }
  }
}
