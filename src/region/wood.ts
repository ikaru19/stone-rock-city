import * as THREE from 'three'
import type { TexSet } from '../textures'
import { FLAT } from '../textures'
import { make, evenLeaves, wind, windAmt } from '../trees'
import type { Species } from '../trees'
import { Sight } from '../engine/sight'
import { casters } from '../engine/shadows'
import type { Caster, SunSight } from '../engine/shadows'
import { TREES } from './build'
/* ------------------------------------------------------------------ *
 *  WOOD: all trees outside the old town. Close by they are the same   *
 *  models as in town, further off three painted sheets that cross,    *
 *  all of them together in one go. Between the two forms they are     *
 *  woven into each other, by distance alone, so a picture that stands *
 *  still never flickers.                                              *
 * ------------------------------------------------------------------ */
export type Grove = { /** kind, x, y, z, size, turn */ t: Float32Array; /** 25 tiles of 50 m */ tiles: Uint32Array; x0: number; z0: number; box: Float32Array }
const NEAR = 54, BAND = 9, FARR = 760, THIN = 380, MAX = 15000, SPECIES: Species[] = [...TREES], VARY = [1, 2, 2, 1, 2, 1, 1, 2, 1]
type Model = { sp: number; wood: THREE.InstancedMesh; leaf: THREE.InstancedMesh; sw: THREE.InstancedMesh; sl: THREE.InstancedMesh; n: number; ball: THREE.Sphere }
const WEAVE = 'float weave(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}'
export class Wood {
  group = new THREE.Group(); groves = new Set<Grove>(); shown = 0; /** how many trees may stand at all, from the picture settings */ private models: Model[][] = []; private cards: THREE.Mesh; private pos: THREE.InstancedBufferAttribute; private kind: THREE.InstancedBufferAttribute; private sight = new Sight(); private key = ''; private caster: Caster; private tmp = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private stir = 0; private age = 0
  constructor(t: TexSet) {
    const sway = (m: THREE.MeshStandardMaterial, amt: number) => { m.onBeforeCompile = s => { if (amt) evenLeaves(s); s.uniforms.uT = wind; s.uniforms.uW = windAmt; s.vertexShader = 'uniform float uT;uniform float uW;varying float vD;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17,hh=max(0.,position.y-1.);transformed.x+=(sin(uT*1.3+ph+position.y*.4)*.018*hh+sin(uT*4.1+position.x*3.+ph)*.02*${amt.toFixed(1)})*uW;transformed.z+=(cos(uT*1.1+ph)*.014*hh+cos(uT*3.7+position.z*3.)*.02*${amt.toFixed(1)})*uW;
      vD=distance((modelMatrix*instanceMatrix[3]).xz,cameraPosition.xz);
      #endif`); s.fragmentShader = `varying float vD;${WEAVE}\n` + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(weave(gl_FragCoord.xy)<(vD-${(NEAR - BAND).toFixed(1)})/${BAND.toFixed(1)})discard;`) }; m.customProgramCacheKey = () => 'wood' + amt; return m }
    const bark = sway(new THREE.MeshStandardMaterial({ map: t.bark, vertexColors: true, roughness: .95 }), 0), mk = (map: THREE.Texture | null) => sway(new THREE.MeshStandardMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: map ? .42 : 0, roughness: .72, emissive: '#5d7a1c', emissiveIntensity: .05 }), 1)
    const pine = mk(t.leaf.pine), bare = mk(null), LM: Partial<Record<Species, THREE.Material>> = { shade: mk(t.leaf.fine), street: mk(t.leaf.broad), pine, cypress: pine, apple: mk(t.leaf.apple), palm: bare, banana: bare, bamboo: mk(t.leaf.bamboo), bloom: mk(t.leaf.bloom) }, size: THREE.Vector2[] = [], shade = new THREE.MeshBasicMaterial()
    SPECIES.forEach((sp, k) => { const list: Model[] = []; for (let v = 0; v < VARY[k]; v++) { const g = make(sp, 100 + v * 17 + sp.length * 1009 + sp.charCodeAt(0)), U = new THREE.Box3(); for (const o of [g.wood, g.leaf]) { o.computeBoundingBox(); U.union(o.boundingBox!) } if (!v) { const b = g.leaf.boundingBox!; size.push(new THREE.Vector2(Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * .5, b.max.y)) }
      const cap = sp === 'pine' || sp === 'street' || sp === 'apple' ? 220 : 110, mesh = (o: THREE.BufferGeometry, m: THREE.Material, tint: boolean) => { const x = new THREE.InstancedMesh(o, m, cap); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (tint) { x.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); x.receiveShadow = true } x.frustumCulled = false; x.matrixAutoUpdate = false; x.count = 0; x.visible = false; return x }, M: Model = { sp: k, wood: mesh(g.wood, bark, true), leaf: mesh(g.leaf, LM[sp]!, true), sw: mesh(g.core, shade, false), sl: mesh(g.leaf, LM[sp]!, false), n: 0, ball: U.getBoundingSphere(new THREE.Sphere()) }
      M.sw.castShadow = M.sl.castShadow = true; M.sw.visible = M.sl.visible = true; this.group.add(M.wood, M.leaf); list.push(M) } this.models.push(list) })
    // three sheets that cross; which tree is painted on them and how large it is comes with each one
    const g = new THREE.InstancedBufferGeometry(), p: number[] = [], n: number[] = [], id: number[] = []; for (let c = 0; c < 3; c++) { const a = (c / 3) * Math.PI, x = Math.cos(a), z = Math.sin(a), b = c * 4; for (const [u, w] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(u * x, w, u * z); n.push(u, w, c) } id.push(b, b + 1, b + 2, b, b + 2, b + 3) }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(36).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(id)
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.kind = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.pos); g.setAttribute('iK', this.kind); g.instanceCount = 0
    const cell = SPECIES.map(s => FLAT.indexOf(s as never)), FM = new THREE.MeshStandardMaterial({ map: t.flatTrees, side: THREE.DoubleSide, alphaTest: .42, roughness: .85, emissive: '#5d7a1c', emissiveIntensity: .05 }); FM.customProgramCacheKey = () => 'woodcard'
    FM.onBeforeCompile = s => { evenLeaves(s); s.uniforms.uS = { value: size }; s.uniforms.uF = { value: cell }; s.vertexShader = `attribute vec4 iP;attribute vec2 iK;attribute vec3 aQ;uniform vec2 uS[9];uniform float uF[9];varying float vD;varying vec3 vT;\n` + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      int kd=int(iK.x+.5);float f=uF[kd];vMapUv=vec2((mod(f,3.)+.01+.98*(aQ.x+1.)*.5)/3.,1.-(floor(f/3.)+1.)/3.+(.01+.98*aQ.y)/3.);`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(sin(aQ.z*1.05)*.4,.9,cos(aQ.z*1.05)*.4));').replace('#include <begin_vertex>', `float an=iK.y*6.2832,ca=cos(an),sa=sin(an);vec2 r=vec2(position.x*ca-position.z*sa,position.x*sa+position.z*ca)*uS[kd].x*iP.w;vec3 transformed=iP.xyz+vec3(r.x,position.y*uS[kd].y*iP.w-.1,r.y);vD=distance(iP.xz,cameraPosition.xz);float h1=fract(iP.x*.37+iP.z*.73),h2=fract(iP.x*.91+iP.z*.17);vT=mix(vec3(.62,.74,.5),vec3(.98,.98,.72),h1)*(.72+.34*h2)*(.7+.3*position.y);`)
      s.fragmentShader = `varying float vD;varying vec3 vT;${WEAVE}\n` + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nfloat wv=weave(gl_FragCoord.xy);if(wv>=(vD-${(NEAR - BAND).toFixed(1)})/${BAND.toFixed(1)}||wv<(vD-${(FARR - 90).toFixed(1)})/90.)discard;`).replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vT;') }
    this.cards = new THREE.Mesh(g, FM); this.cards.frustumCulled = false; this.cards.matrixAutoUpdate = false; this.group.add(this.cards); this.group.matrixAutoUpdate = false
    this.caster = { owner: this.group, version: 1, still: s => this.shade(s) }; casters.add(this.caster)
  }
  add(g: Grove) { this.groves.add(g); this.key = ''; this.caster.version++ }
  drop(g: Grove) { this.groves.delete(g); this.key = '' }
  static grove(t: Float32Array, tiles: Uint32Array, x0: number, z0: number): Grove { const box = new Float32Array(150); for (let i = 0; i < 25; i++) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = tiles[i]; k < tiles[i + 1]; k++) { const o = k * 6, x = t[o + 1], y = t[o + 2], z = t[o + 3], s = t[o + 4]; b[0] = Math.min(b[0], x - 3 * s); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z - 3 * s); b[3] = Math.max(b[3], x + 3 * s); b[4] = Math.max(b[4], y + 15 * s); b[5] = Math.max(b[5], z + 3 * s) } box.set(b, i * 6) } return { t, tiles, x0, z0, box } }
  private put(m: THREE.InstancedMesh, i: number, t: Float32Array, o: number, tint: number) { const s = t[o + 4]; this.tmp.compose(this.v.set(t[o + 1], t[o + 2], t[o + 3]), this.q.setFromEuler(this.e.set(0, t[o + 5], 0)), this.s.set(s, s * (.92 + .16 * tint), s)); this.tmp.toArray(m.instanceMatrix.array, i * 16) }
  private done(m: THREE.InstancedMesh, n: number) { m.count = n; m.visible = n > 0; if (n) for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true } }
  update(cam: THREE.Camera, dt: number) {
    const s = this.sight.from(cam); this.age += dt
    // near models: every frame, there are only a few
    for (const l of this.models) for (const m of l) m.n = 0
    for (const g of this.groves) { if (Math.abs(g.x0 + 125 - s.x) > 125 + NEAR || Math.abs(g.z0 + 125 - s.z) > 125 + NEAR) continue; for (let i = 0; i < 25; i++) { if (g.tiles[i] === g.tiles[i + 1] || s.gap(g.box, i) > NEAR || !s.box(g.box, i)) continue; for (let k = g.tiles[i]; k < g.tiles[i + 1]; k++) { const o = k * 6, x = g.t[o + 1], z = g.t[o + 3]; if (Math.hypot(x - s.x, z - s.z) > NEAR) continue; const L = this.models[g.t[o]], m = L[(Math.floor(x * 7.3 + z * 13.7) >>> 0) % L.length], S = g.t[o + 4], b = m.ball; if (m.n >= m.wood.instanceMatrix.count || !s.ball(x, g.t[o + 2] + b.center.y * S, z, b.radius * S * 1.1)) continue; const h = Math.abs((x * .37 + z * .73) % 1), c = Math.abs((x * .91 + z * .17) % 1), n = m.n++; this.put(m.wood, n, g.t, o, h); this.put(m.leaf, n, g.t, o, h); const C = m.leaf.instanceColor!.array, D = m.wood.instanceColor!.array, f = .72 + .3 * c; C[n * 3] = (.62 + .36 * h) * f; C[n * 3 + 1] = (.74 + .24 * h) * f; C[n * 3 + 2] = (.5 + .2 * h) * f; D[n * 3] = D[n * 3 + 1] = D[n * 3 + 2] = .6 + .4 * c } } }
    this.shown = 0; for (const l of this.models) for (const m of l) { this.done(m.wood, m.n); this.done(m.leaf, m.n); this.shown += m.n }
    // sheets: again only when other tiles came into view or the eye has moved a little
    let key = `${Math.round(s.x / 12)},${Math.round(s.z / 12)},${this.groves.size}|`; const seen: [Grove, number, number][] = []; for (const g of this.groves) { if (Math.abs(g.x0 + 125 - s.x) > 125 + FARR || Math.abs(g.z0 + 125 - s.z) > 125 + FARR) continue; for (let i = 0; i < 25; i++) { if (g.tiles[i] === g.tiles[i + 1]) continue; const d = s.gap(g.box, i); if (d > FARR || !s.box(g.box, i)) continue; seen.push([g, i, d]); key += String.fromCharCode(32 + i + ((g.x0 / 250 + 20) * 40 + g.z0 / 250 + 20) * 25) } }
    if (key === this.key) return; this.key = key; let n = 0; const P = this.pos.array, K = this.kind.array; seen.sort((a, b) => a[2] - b[2])
    for (const [g, i, d] of seen) { const thin = d > THIN; for (let k = g.tiles[i]; k < g.tiles[i + 1] && n < MAX; k += thin ? 2 : 1) { const o = k * 6, x = g.t[o + 1], z = g.t[o + 3]; if (d < 1 && Math.hypot(x - s.x, z - s.z) < NEAR - BAND - 14) continue; P[n * 4] = x; P[n * 4 + 1] = g.t[o + 2]; P[n * 4 + 2] = z; P[n * 4 + 3] = g.t[o + 4] * (thin ? 1.22 : 1); K[n * 2] = g.t[o]; K[n * 2 + 1] = g.t[o + 5] / 6.2832; n++ } }
    const G = this.cards.geometry as THREE.InstancedBufferGeometry; G.instanceCount = n; this.cards.visible = n > 0; for (const a of [this.pos, this.kind]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true }
  }
  private shade(s: SunSight) {
    const out: THREE.Object3D[] = []; for (const l of this.models) for (const m of l) m.n = 0
    for (const g of this.groves) for (let i = 0; i < 25; i++) { if (g.tiles[i] === g.tiles[i + 1] || !s.box(g.box, i)) continue; for (let k = g.tiles[i]; k < g.tiles[i + 1]; k++) { const o = k * 6, x = g.t[o + 1], z = g.t[o + 3], L = this.models[g.t[o]], m = L[(Math.floor(x * 7.3 + z * 13.7) >>> 0) % L.length], S = g.t[o + 4]; if (m.n >= m.sw.instanceMatrix.count || !s.ball(x, g.t[o + 2] + m.ball.center.y * S, z, m.ball.radius * S)) continue; const n = m.n++, h = Math.abs((x * .37 + z * .73) % 1); this.put(m.sw, n, g.t, o, h); this.put(m.sl, n, g.t, o, h) } }
    for (const l of this.models) for (const m of l) for (const x of [m.sw, m.sl]) { this.done(x, m.n); x.userData.cost = (x.geometry.index!.count / 3) * m.n; if (m.n) out.push(x) } return out
  }
  /** Leaves in front of the lens? */
  leaves(x: number, y: number, z: number) { for (const g of this.groves) { if (x < g.x0 - 4 || z < g.z0 - 4 || x > g.x0 + 254 || z > g.z0 + 254) continue; for (let i = 0; i < 25; i++) { const b = g.box, o = i * 6; if (x < b[o] || z < b[o + 2] || x > b[o + 3] || z > b[o + 5] || y < b[o + 1] || y > b[o + 4]) continue; for (let k = g.tiles[i]; k < g.tiles[i + 1]; k++) { const q = k * 6, dx = x - g.t[q + 1], dz = z - g.t[q + 3], S = g.t[q + 4]; if (dx * dx + dz * dz > 16 * S * S) continue; const c = CROWN[g.t[q]]; if ((dx * dx + dz * dz) / (c[0] * S) ** 2 + ((y - g.t[q + 2] - c[1] * S) / (c[2] * S)) ** 2 < 1) return true } } } return false }
}
/** width, middle and half height of the leaves, for the camera */
const CROWN: [number, number, number][] = [[4.6, 7.4, 3.4], [2.2, 4.6, 1.9], [1.7, 7.5, 5], [.8, 4.6, 4], [1.2, 2, 1], [1.9, 7.6, 1.4], [1.4, 2.6, 1.3], [1.9, 5, 2.7], [1.9, 4, 1.7]]
