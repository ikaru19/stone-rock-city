import * as THREE from 'three'
import { Batch, Rng, lerp, v3, V3 } from './util'
import { tube, blob } from './buildings'
import { FLAT, TexSet, TreeKind } from './textures'
import { Piece } from './engine/cells'
import { Caster, SunSight, casters } from './engine/shadows'
import { Sight } from './engine/sight'

export type Species = TreeKind | 'orch'
const VARIANTS = 4
type Variant = { wood: THREE.BufferGeometry; leaf: THREE.BufferGeometry; /** trunk and thick branches only: twigs are thinner than a dot of the shadow picture */ core: THREE.BufferGeometry }
const col = (h: number, s: number, l: number) => new THREE.Color().setHSL(h, s, l)

/** Leaf cards point away from the crown centre, so the crown is lit like one soft volume. */
function card(b: Batch, c: V3, s: number, centre: V3, r: Rng, tint: THREE.Color) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-.9, .9), r.range(0, 6.28), r.range(-.5, .5))), n = v3().subVectors(c, centre); n.y = n.y * .8 + s * .55; n.normalize()
  for (let k = 0; k < 2; k++) {
    const x = v3(k ? 0 : 1, 0, k ? 1 : 0).applyQuaternion(q).multiplyScalar(s), y = v3(0, 1, 0).applyQuaternion(q).multiplyScalar(s), i = b.pos.length / 3
    for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.vert(v3(c.x + x.x * a + y.x * e, c.y + x.y * a + y.y * e, c.z + x.z * a + y.z * e), n, (a + 1) / 2, (e + 1) / 2, tint)
    b.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
}
function strip(b: Batch, pts: V3[], w: (t: number) => number, side: V3, tint: THREE.Color) {
  for (let i = 0; i < pts.length - 1; i++) {
    const t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1), a = pts[i], c = pts[i + 1], dn = -.12
    for (const s of [-1, 1]) { const A = a.clone().addScaledVector(side, s * w(t0)), C = c.clone().addScaledVector(side, s * w(t1)); A.y += dn * w(t0) * 3; C.y += dn * w(t1) * 3; const q = [a, A, C, c]; if (s > 0) q.reverse(); b.quad(q[0], q[1], q[2], q[3], [.45, .45, .55, .55], tint, tint) }
  }
}
export function make(sp: Species, seed: number): Variant {
  const r = new Rng(seed), w = new Batch(), l = new Batch(), bark = col(.09, .08, r.range(.55, .8))
  if (sp === 'shade' || sp === 'street' || sp === 'apple' || sp === 'orch' || sp === 'bloom') {
    const S = { shade: { h: 3.2, len: 3.3, d: 4, r: .42, s: 1.25, sp: .72 }, street: { h: 2.4, len: 1.8, d: 3, r: .17, s: .8, sp: .6 }, bloom: { h: 2.2, len: 1.6, d: 3, r: .14, s: .8, sp: .75 }, apple: { h: .9, len: 1.0, d: 3, r: .1, s: .5, sp: .8 }, orch: { h: .8, len: 1.0, d: 2, r: .09, s: .78, sp: .95 } }[sp]
    const tips: V3[] = []
    const grow = (p: V3, dir: V3, len: number, rad: number, d: number) => {
      const e = p.clone().addScaledVector(dir, len); tube(w, p, e, rad, rad * .68, bark, d > 2 ? 7 : 5)
      if (d <= 1) { tips.push(e); tips.push(p.clone().lerp(e, .45)) } if (d === 0) return
      const n = d > 2 ? r.int(3, 4) : r.int(2, 3), a0 = r.range(0, 6.28)
      for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.28 + r.range(-.5, .5), t = S.sp * r.range(.65, 1.25); grow(e, v3(dir.x * .55 + Math.cos(a) * t, dir.y * .7 + .32, dir.z * .55 + Math.sin(a) * t).normalize(), len * r.range(.6, .82), rad * .6, d - 1) }
    }
    if (sp === 'shade') for (let i = 0; i < 6; i++) { const a = i * 1.05 + r.next(); tube(w, v3(Math.cos(a) * 1.05, -.2, Math.sin(a) * 1.05), v3(Math.cos(a) * .22, r.range(.8, 1.6), Math.sin(a) * .22), .16, .2, bark, 5) }
    grow(v3(0, -.2, 0), v3(r.range(-.12, .12), 1, r.range(-.12, .12)).normalize(), S.h, S.r, S.d)
    const c = v3(); tips.forEach(t => c.add(t)); c.divideScalar(tips.length)
    for (const t of tips) card(l, t.clone().add(v3(r.range(-.3, .3), r.range(-.1, .35), r.range(-.3, .3)).multiplyScalar(S.s)), S.s * r.range(.8, 1.3), c, r, col(.25, .1, lerp(.62, 1, (t.y - c.y) / 5 + .55)))
  } else if (sp === 'cypress') {
    const h = r.range(7, 10); tube(w, v3(0, -.3, 0), v3(0, h * .5, 0), .14, .06, bark, 5)
    for (let y = .6; y < h; y += .55) { const R = Math.sin(Math.min(1, (h - y) / h * 1.5 + .06) * 1.57) * .85; for (let i = 0; i < 3; i++) { const a = r.range(0, 6.28); card(l, v3(Math.cos(a) * R * .45, y, Math.sin(a) * R * .45), R * .8 + .15, v3(0, y - .6, 0), r, col(.3, .14, r.range(.55, .85))) } }
  } else if (sp === 'pine') {
    const h = r.range(10, 15); tube(w, v3(0, -.3, 0), v3(r.range(-.3, .3), h, r.range(-.3, .3)), .24, .05, bark, 7)
    for (let y = h * r.range(.22, .34); y < h; y += r.range(.7, 1)) { const R = (1 - y / h) * r.range(2.4, 3.2) + .35, n = r.int(4, 6), a0 = r.next() * 6; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.28, e = v3(Math.cos(a) * R, y - R * .12, Math.sin(a) * R); tube(w, v3(0, y, 0), e, .045, .015, bark, 4); card(l, e.clone().multiplyScalar(.72).setY(y), R * .42 + .3, v3(0, y - .8, 0), r, col(.3, .1, r.range(.6, .95))) } }
  } else if (sp === 'palm') {
    const h = r.range(6, 9.5), bend = r.range(.4, 1.5), P = (t: number) => v3(bend * t * t, h * t - .2, 0)
    for (let i = 0; i < 9; i++) tube(w, P(i / 9), P((i + 1) / 9), lerp(.24, .13, i / 9) + .025, lerp(.24, .13, (i + 1) / 9), bark, 7)
    const o = P(1); for (let i = 0; i < 14; i++) { const a = i * .449 * 2 + r.next() * .3, up = r.range(-.1, 1), L = r.range(2.3, 3), pts = [0, .25, .5, .75, 1].map(t => v3(o.x + Math.cos(a) * L * t, o.y + up * L * t * .7 - t * t * L * .75, o.z + Math.sin(a) * L * t)), s = v3(-Math.sin(a), 0, Math.cos(a)); strip(l, pts, t => .42 * Math.sin(Math.min(1, t * 1.6 + .12) * 1.57) * (1.05 - t), s, col(.24, .5, r.range(.4, .62))) }
    for (let i = 0; i < 6; i++) blob(w, v3(o.x + Math.cos(i) * .25, o.y - .35, Math.sin(i) * .25), .15, col(.2, .5, .5))
  } else if (sp === 'banana') {
    for (let k = 0; k < r.int(2, 4); k++) { const x = r.range(-.8, .8), z = r.range(-.8, .8), h = r.range(1.7, 3); tube(w, v3(x, -.1, z), v3(x, h, z), .16, .09, col(.18, .35, .8), 7); for (let i = 0; i < 8; i++) { const a = i * .8 + r.next() * .5, L = r.range(1.5, 2.4), up = r.range(.5, 1.5); strip(l, [0, .25, .5, .75, 1].map(t => v3(x + Math.cos(a) * L * t * .8, h + up * t * L * .75 - t * t * L * .85, z + Math.sin(a) * L * t * .8)), t => .36 * Math.sin(Math.min(1, t * 1.9 + .1) * 1.57) * (1.12 - t), v3(-Math.sin(a), 0, Math.cos(a)), col(.25, .55, r.range(.42, .66))) } }
  } else for (let i = 0; i < 20; i++) { const a = r.range(0, 6.28), R = r.range(.1, .8), h = r.range(5, 9), o = v3(Math.cos(a) * R, -.1, Math.sin(a) * R), P = (t: number) => v3(o.x + Math.cos(a) * t * t * 2.3, h * t - t * t * t * 1.5, o.z + Math.sin(a) * t * t * 2.3); for (let q = 0; q < 4; q++) tube(w, P(q / 4), P((q + 1) / 4), .05, .035, col(.2, .4, .72), 5); for (let q = 0; q < 4; q++) card(l, P(.5 + q * .16), r.range(.55, .85), v3(0, h * .6, 0), r, col(.22, .2, r.range(.7, 1))) }
  const wood = w.build(), core = new THREE.BufferGeometry(), ix: number[] = []; w.wide.forEach((x, i) => { if (i % 2 && x > .09) for (let k = w.wide[i - 1]; k < (w.wide[i + 1] ?? w.idx.length); k++) ix.push(w.idx.at(k)) }); for (const k of Object.keys(wood.attributes)) core.setAttribute(k, wood.attributes[k]); core.setIndex(ix)
  return { wood, leaf: l.build(), core }
}
export type Plant = { sp: Species; x: number; y: number; z: number; s?: number }
export const wind = { value: 0 }, windAmt = { value: .5 }
/** Leaf cards are lit the same from both sides. Otherwise every second card in a crown turns dark. */
export const evenLeaves = (s: { fragmentShader: string }) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') }
/** Full trees up to NEAR metres from the camera, painted flat ones beyond. When a tree changes, one form is woven into the other dot by dot for a third of a second, so nothing jumps and a standing picture is always clean. */
const TILE = 40, NEAR = 94, FADE = .35
const fade = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, unknown> }, state: { value: THREE.Texture }, full: boolean) => {
  s.uniforms.uTree = state; s.vertexShader = `uniform sampler2D uTree; varying float vNear; attribute float aTree;\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  int id = int(aTree + .5), wd = textureSize(uTree, 0).x; vNear = texelFetch(uTree, ivec2(id % wd, id / wd), 0).r; if (vNear ${full ? '<= 0.' : '>= 1.'}) gl_Position = vec4(2., 2., 2., 1.);`)
  s.fragmentShader = `varying float vNear; float weave(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }\n` + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (${full ? 'vNear < 1. && weave(gl_FragCoord.xy) >= vNear' : 'vNear > 0. && weave(gl_FragCoord.xy) < vNear'}) discard;`)
}

/** All trees of one shape: where they stand, and the meshes that show the ones needed right now. */
type Stock = { n: number; first: number; id: THREE.InstancedBufferAttribute; m: Float32Array; leaf: Float32Array; wood: Float32Array; ball: Float32Array; W: THREE.InstancedMesh; L: THREE.InstancedMesh; sw: THREE.InstancedMesh; sl: THREE.InstancedMesh }
/**
 * Every tree has its own distance, so near trees are full models and far ones flat, one by one. Trees of the same shape are drawn together, and all flat trees of the forest in one go.
 * `levels[1].distance` is the distance of the change in metres, for the picture settings. `dispose()` when a piece of the map is given back.
 */
export class Forest extends THREE.LOD {
  flat: Piece; private now = 0; private x = 1e9; private z = 1e9; private sight = new Sight(); private box: Float32Array; private squares: Uint32Array[]; private caster: Caster
  constructor(private stock: Stock[], squares: Uint32Array[], flat: Piece, /** per tree: 0 = flat, 255 = full */ private state: THREE.DataTexture) {
    super(); this.addLevel(new THREE.Object3D(), 0); this.addLevel(new THREE.Object3D(), NEAR); this.flat = flat; this.add(flat); for (const s of stock) this.add(s.W, s.L); this.squares = squares; this.box = new Float32Array(squares.length * 6)
    squares.forEach((q, i) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = 0; k < q.length; k += 2) { const e = stock[q[k]].ball, o = q[k + 1] * 4; for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], e[o + c] - e[o + 3]); b[c + 3] = Math.max(b[c + 3], e[o + c] + e[o + 3]) } } this.box.set(b, i * 6) })
    this.caster = { owner: this, version: 1, still: s => this.shade(s) }; casters.add(this.caster)
  }
  private put(m: THREE.InstancedMesh, i: number, s: Stock, at: number, col?: Float32Array) { const a = m.instanceMatrix.array, o = i * 16, f = at * 16, e = s.m; for (let k = 0; k < 16; k++) a[o + k] = e[f + k]; if (col) { const c = m.instanceColor!.array; for (let k = 0; k < 3; k++) c[i * 3 + k] = col[at * 3 + k] } }
  private done(m: THREE.InstancedMesh, n: number) { m.count = n; m.layers.mask = n ? 1 : 0; if (n) for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true } }
  override update(cam: THREE.Camera) {
    const s = this.sight.from(cam), R = this.levels[1].distance, S = this.stock, V = this.state.image.data as Uint8Array, t1 = performance.now(), step = Math.min(255, Math.max(0, t1 - this.now) * .255 / FADE), jump = Math.hypot(s.x - this.x, s.z - this.z) > 12; let news = false; this.now = t1; this.x = s.x; this.z = s.z; for (const q of S) q.n = 0
    this.squares.forEach((q, i) => {
      const gap = s.gap(this.box, i); if (gap > R + 25 && !jump) return; const seen = gap < R + 25 && s.box(this.box, i)
      for (let k = 0; k < q.length; k += 2) {
        const t = S[q[k]], j = q[k + 1], id = t.first + j, v = V[id], d = Math.hypot(t.m[j * 16 + 12] - s.x, t.m[j * 16 + 14] - s.z), to = d < R - (v ? 0 : 2) ? 255 : 0; let w = v; if (v !== to) { w = jump ? to : to > v ? Math.min(255, v + Math.ceil(step)) : Math.max(0, v - Math.ceil(step)); if (w !== v) { V[id] = w; news = true } }
        const b = t.ball, o = j * 4; if (!w || !seen || !s.ball(b[o], b[o + 1], b[o + 2], b[o + 3])) continue; const n = t.n++; this.put(t.W, n, t, j, t.wood); this.put(t.L, n, t, j, t.leaf); (t.id.array as Float32Array)[n] = id
      }
    })
    for (const q of S) { this.done(q.W, q.n); this.done(q.L, q.n); if (q.n) { q.id.clearUpdateRanges(); q.id.addUpdateRange(0, q.n); q.id.needsUpdate = true } } if (news) this.state.needsUpdate = true
  }
  private shade(s: SunSight) {
    const S = this.stock, out: THREE.Object3D[] = []; for (const q of S) q.n = 0
    this.squares.forEach((q, i) => { if (!s.box(this.box, i)) return; for (let k = 0; k < q.length; k += 2) { const t = S[q[k]], j = q[k + 1], b = t.ball, o = j * 4; if (!s.ball(b[o], b[o + 1], b[o + 2], b[o + 3])) continue; const n = t.n++; this.put(t.sw, n, t, j); this.put(t.sl, n, t, j) } })
    for (const q of S) { this.done(q.sw, q.n); this.done(q.sl, q.n); for (const m of [q.sw, q.sl]) { m.userData.cost = (m.geometry.index!.count / 3) * q.n; if (m.userData.cost) out.push(m) } } return out
  }
  dispose() { casters.delete(this.caster); this.flat.dispose(); for (const s of this.stock) for (const m of [s.W, s.L, s.sw, s.sl]) m.dispose(); this.state.dispose(); this.removeFromParent() }
}

/** Few models, many looks: shape variant + size + stretch + lean + turn + leaf colour, all from the position. */
export function plantAll(scene: THREE.Object3D, plants: Plant[], t: TexSet) {
  // one dot per tree tells the shaders which form it has right now
  const wide = Math.max(1, Math.ceil(Math.sqrt(plants.length))), state = new THREE.DataTexture(new Uint8Array(wide * wide), wide, wide, THREE.RedFormat), form = { value: state as THREE.Texture }; state.unpackAlignment = 1; state.needsUpdate = true
  const sway = (m: THREE.MeshStandardMaterial, amt: number) => { m.onBeforeCompile = s => { if (amt) evenLeaves(s); s.uniforms.uT = wind; s.uniforms.uW = windAmt; s.vertexShader = 'uniform float uT;uniform float uW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17; float hh=max(0.,position.y-1.);
    transformed.x+=(sin(uT*1.3+ph+position.y*.4)*.018*hh+sin(uT*4.1+position.x*3.+ph)*.02*${amt.toFixed(1)})*uW; transformed.z+=(cos(uT*1.1+ph)*.014*hh+cos(uT*3.7+position.z*3.)*.02*${amt.toFixed(1)})*uW;
    #endif`); fade(s, form, true) }; m.customProgramCacheKey = () => 'sway' + amt; return m }
  const bark = sway(new THREE.MeshStandardMaterial({ map: t.bark, vertexColors: true, roughness: .95 }), 0)
  const mk = (map: THREE.Texture | null) => sway(new THREE.MeshStandardMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: map ? .42 : 0, roughness: .72, emissive: '#5d7a1c', emissiveIntensity: .05 }), 1)
  const apple = mk(t.leaf.apple), bare = mk(null), pine = mk(t.leaf.pine), LM: Record<Species, THREE.Material> = { shade: mk(t.leaf.fine), street: mk(t.leaf.broad), pine, cypress: pine, apple, orch: apple, palm: bare, banana: bare, bamboo: mk(t.leaf.bamboo), bloom: mk(t.leaf.bloom) }
  const kind = (s: Species): TreeKind => s === 'orch' ? 'apple' : s, FM = new THREE.MeshStandardMaterial({ map: t.flatTrees, vertexColors: true, side: THREE.DoubleSide, alphaTest: .45, roughness: .85, emissive: '#5d7a1c', emissiveIntensity: .05 }); FM.onBeforeCompile = s => { evenLeaves(s); fade(s, form, false) }
  const cache = new Map<string, Variant>(), model = (sp: Species, v: number) => { const k = sp + v; let g = cache.get(k); if (!g) cache.set(k, (g = make(sp, 100 + v * 17 + sp.length * 1009 + sp.charCodeAt(0)))); return g }
  // flat stand-ins get the size of the real models
  const size = new Map<Species, { R: number; H: number }>(), sizeOf = (sp: Species) => { let e = size.get(sp); if (!e) { const g = model(sp, 0).leaf; g.computeBoundingBox(); const b = g.boundingBox!; size.set(sp, (e = { R: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * .5, H: b.max.y })) } return e }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), tint = new THREE.Color(), e = new THREE.Euler(), P = v3(), Z = v3(), squares = new Map<string, number[]>(), by = new Map<string, Plant[]>(), B = new Batch(), T = v3(), N = v3(), tree: number[] = []; let trees = 0
  const place = (p: Plant, r: Rng) => { const s = (p.s ?? 1) * r.range(.78, 1.24); q.setFromEuler(e.set(r.range(-.06, .06), r.range(0, 6.28), r.range(-.06, .06))); m.compose(P.set(p.x, p.y, p.z), q, Z.set(s * r.range(.88, 1.14), s * r.range(.86, 1.16), s * r.range(.88, 1.14))) }
  for (const p of plants) { const k = p.sp + '|' + Math.abs(Math.floor(p.x * 7.3 + p.z * 13.7)) % VARIANTS; (by.get(k) ?? by.set(k, []).get(k)!).push(p) }
  const stock = [...by].map(([k, ps], id): Stock => {
    const [sp, v] = k.split('|') as [Species, string], g = model(sp, Number(v)), n = ps.length, first = trees, S = { n, first, id: new THREE.InstancedBufferAttribute(new Float32Array(n), 1), m: new Float32Array(n * 16), leaf: new Float32Array(n * 3), wood: new Float32Array(n * 3), ball: new Float32Array(n * 4) } as Stock, U = new THREE.Box3(); for (const o of [g.wood, g.leaf]) { o.computeBoundingBox(); U.union(o.boundingBox!) } const mid = U.getCenter(v3()), R = U.getSize(v3()).length() / 2
    const { R: fr, H } = sizeOf(sp), cell = FLAT.indexOf(kind(sp)), u0 = (cell % 3) / 3, v0 = 1 - (Math.floor(cell / 3) + 1) / 3, cards = sp === 'pine' || sp === 'cypress' ? 2 : 3
    ps.forEach((p, i) => {
      const seed = Math.floor(p.x * 91 + p.z * 577); let r = new Rng(seed); place(p, r); m.toArray(S.m, i * 16); c.setHSL(r.range(.14, .3), r.range(.08, .36), r.range(.6, .86)).toArray(S.leaf, i * 3); c.setHSL(.08, .1, r.range(.6, 1)).toArray(S.wood, i * 3); T.copy(mid).applyMatrix4(m).toArray(S.ball, i * 4); S.ball[i * 4 + 3] = R * m.getMaxScaleOnAxis()
      const s = Math.floor(p.x / TILE) + '|' + Math.floor(p.z / TILE); (squares.get(s) ?? squares.set(s, []).get(s)!).push(id, i)
      r = new Rng(seed); place(p, r); c.setHSL(r.range(.14, .3), r.range(.08, .3), r.range(.62, .84)); for (let q = 0; q < cards; q++) { const a = (q / cards) * Math.PI, x = Math.cos(a) * fr, z = Math.sin(a) * fr, k = B.pos.length / 3; N.set(-Math.sin(a) * .5, .85, Math.cos(a) * .5).normalize(); for (const [u, w] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { B.vert(T.set(u * x, w * H - .15, u * z).applyMatrix4(m), N, u0 + (.01 + .98 * (u + 1) / 2) / 3, v0 + (.01 + .98 * w) / 3, tint.copy(c).multiplyScalar(w ? .95 : .7)); tree.push(first + i) } B.idx.push(k, k + 1, k + 2, k, k + 2, k + 3) }
    })
    trees += n; S.id.setUsage(THREE.DynamicDrawUsage); const mesh = (o: THREE.BufferGeometry, mat: THREE.Material, col: Float32Array | null) => { const g = new THREE.BufferGeometry(); for (const k of Object.keys(o.attributes)) g.setAttribute(k, o.attributes[k]); g.setIndex(o.index); if (col) g.setAttribute('aTree', S.id); const x = new THREE.InstancedMesh(g, mat, n); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); (x.instanceMatrix.array as Float32Array).set(S.m); if (col) { x.instanceColor = new THREE.InstancedBufferAttribute(col.slice(), 3); x.instanceColor.setUsage(THREE.DynamicDrawUsage) } x.receiveShadow = !!col; x.castShadow = !col; x.frustumCulled = false; x.matrixAutoUpdate = false; return x }
    S.W = mesh(g.wood, bark, S.wood); S.L = mesh(g.leaf, LM[sp], S.leaf); S.sw = mesh(g.core, bark, null); S.sl = mesh(g.leaf, LM[sp], null); return S
  })
  const f = new Forest(stock, [...squares.values()].map(a => Uint32Array.from(a)), new Piece([{ batch: B, mat: FM, size: 80, extra: { name: 'aTree', n: 1, data: tree } }]), state); scene.add(f); return f
}
