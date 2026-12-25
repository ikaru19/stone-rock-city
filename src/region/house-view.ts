import * as THREE from 'three'
import { type Caster, type SunSight, casters } from '../engine/shadows'
import { Sight } from '../engine/sight'
import { HEMAT, lepasKanvas } from '../engine/hemat'
import { patch as lamplit } from '../nightlight'
import { ROOMS, type TexSet } from '../textures'
import { evenLeaves, wind, windAmt } from '../trees'
import type { MatName } from '../buildings'
import { Blocks } from './blocks.ts'
import { LEAF, REACH, SKIN, type Leaf, type Skin, UVS } from './pen.ts'
import { type HouseData, type Mesh, type Net, buildSteps, netHeight, pieceSize as P } from './houses.ts'
import { SHEET, paintSigns } from './house-signs.ts'
import type { Order, Reply } from './house-worker.ts'
import type { Square } from './square.ts'

/* ------------------------------------------------------------------ *
 *  Shows the squares made by houses.ts. All walls, roofs and fields   *
 *  of a square are one draw, all leaves another, all signs a third.   *
 *  Which houses are drawn in which form is chosen every picture.      *
 * ------------------------------------------------------------------ */
/** Metres: everything / without small things / simple form / one block for the whole square. */
export const FINE_TO = 45, NEAR_TO = 90, MID_TO = 240
type Mats = Record<MatName, THREE.MeshStandardMaterial>
type U = { hsMap: { value: THREE.Texture }; hsSkin: { value: THREE.Vector4[] }; /** windows, shops, lamps, how late it is */ hsGlow: { value: THREE.Vector4 } }

const TILE = HEMAT ? 192 : 256
/** The painted surfaces of the town, stacked into one picture with a layer each. The fourth value says where light shines through. */
function stack(t: TexSet, names: readonly string[], leafy: boolean) {
  const data = new Uint8Array(TILE * TILE * 4 * names.length), e = document.createElement('canvas'); e.width = e.height = TILE; const c = e.getContext('2d', { willReadFrequently: true })!, cv = (x: THREE.Texture) => x.image as HTMLCanvasElement
  const room = (k: (typeof ROOMS)[number]): [HTMLCanvasElement, number, number, number, number] => { const i = ROOMS.indexOf(k); return [cv(t.rooms), (i % 5) * S, Math.floor(i / 5) * S, S, S] }, S = cv(t.rooms).width / 5 /* half as large on a phone */
  const from: Partial<Record<Skin, HTMLCanvasElement | [HTMLCanvasElement, number, number, number, number]>> = { plaster: cv(t.plaster), plasterOld: cv(t.plasterOld), tile: cv(t.tile), zinc: cv(t.zinc), concrete: cv(t.concrete), wood: cv(t.wood), stone: cv(t.stone), brick: cv(t.brick), weave: cv(t.weave), shutter: cv(t.shutter), glass: cv(t.glass), glassLit: cv(t.glassLit), louver: cv(t.louver), roster: cv(t.roster), ceramic: cv(t.ceramic), slab: cv(t.slab), ground: cv(t.ground), grass: cv(t.grass), rows: cv(t.rows), paddy: cv(t.paddy), water: cv(t.ripple), far: cv(t.far), goods: cv(t.goods), tarp: cv(t.tarp), bark: cv(t.bark), paving: cv(t.paving), kitchen: room('kitchen'), workshop: room('workshop'), snacks: room('snacks') }
  const own: Partial<Record<Leaf, (c: CanvasRenderingContext2D) => void>> = { net: netting, blade, rice: blades(150, 5, 78), corn: stalks, petal: petals, mesh }
  names.forEach((n, i) => {
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, TILE, TILE); const f = from[n as Skin]; if (leafy) { const l = t.leaf[n as keyof TexSet['leaf']]; l ? c.drawImage(cv(l), 0, 0, TILE, TILE) : (c.save(), c.scale(TILE / 256, TILE / 256), own[n as Leaf]!(c), c.restore()) } else if (!f) { c.fillStyle = '#fff'; c.fillRect(0, 0, TILE, TILE) } else Array.isArray(f) ? c.drawImage(f[0], f[1], f[2], f[3], f[4], 0, 0, TILE, TILE) : c.drawImage(f, 0, 0, TILE, TILE)
    const px = c.getImageData(0, 0, TILE, TILE).data; let mask: Uint8ClampedArray | null = null; if (n === 'glassLit' || n === 'far') { c.drawImage(cv(n === 'far' ? t.farLit : t.lit), 0, 0, TILE, TILE); mask = c.getImageData(0, 0, TILE, TILE).data }
    // pictures start at the bottom, canvases at the top
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { const a = (y * TILE + x) * 4, b = (i * TILE * TILE + (TILE - 1 - y) * TILE + x) * 4; data[b] = px[a]; data[b + 1] = px[a + 1]; data[b + 2] = px[a + 2]; data[b + 3] = leafy ? px[a + 3] : mask ? Math.max(mask[a], mask[a + 1], mask[a + 2]) : 255 }
  })
  if (leafy) bleed(data, names.length); const tex = new THREE.DataArrayTexture(data, TILE, TILE, names.length); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = leafy ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (leafy) tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true; tex.onUpdate = () => { tex.image.data = null as unknown as Uint8Array<ArrayBuffer>; tex.onUpdate = null }; return tex
}
/** Empty dots take the average colour of their leaf picture: otherwise far leaves get black rims. */
function bleed(d: Uint8Array, n: number) { const S = TILE * TILE * 4; for (let i = 0; i < n; i++) { let r = 0, g = 0, b = 0, m = 0; for (let k = i * S; k < (i + 1) * S; k += 4) if (d[k + 3] > 100) { r += d[k]; g += d[k + 1]; b += d[k + 2]; m++ } if (!m) continue; for (let k = i * S; k < (i + 1) * S; k += 4) if (d[k + 3] < 30) { d[k] = r / m; d[k + 1] = g / m; d[k + 2] = b / m } } }
const rnd = (s: number) => () => { s = (Math.imul(s, 48271) >>> 0) % 2147483647; return s / 2147483647 }
function netting(c: CanvasRenderingContext2D) { c.fillStyle = '#fff'; for (let i = 0; i < 16; i++) { c.fillRect(0, i * 16, 256, 8); c.fillRect(i * 16, 0, 8, 256) } }
function mesh(c: CanvasRenderingContext2D) { c.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { c.fillRect(0, i * 32, 256, 5); c.fillRect(i * 32, 0, 5, 256) } }
function blade(c: CanvasRenderingContext2D) { c.fillStyle = '#fff'; c.fillRect(6, 0, 244, 256); c.fillStyle = 'rgba(120,130,70,.5)'; c.fillRect(120, 0, 14, 256); const r = rnd(9); c.fillStyle = 'rgba(90,110,40,.25)'; for (let i = 0; i < 30; i++) c.fillRect(0, r() * 256, 256, 3) }
function blades(n: number, w: number, hue: number) { return (c: CanvasRenderingContext2D) => { const r = rnd(77); for (let i = 0; i < n; i++) { const x = r() * 256, h = 120 + r() * 130, l = (r() - .5) * 70; c.fillStyle = `hsl(${hue + r() * 18},${12 + r() * 14}%,${62 + r() * 30}%)`; c.beginPath(); c.moveTo(x - w, 256); c.quadraticCurveTo(x - w * .5 + l * .2, 256 - h * .6, x + l, 256 - h); c.quadraticCurveTo(x + w * .7 + l * .2, 256 - h * .55, x + w, 256); c.fill() } } }
function stalks(c: CanvasRenderingContext2D) {
  const r = rnd(31), leaf = (x: number, y: number, s: number, L: number, w: number, l: number) => { c.fillStyle = `hsl(${72 + r() * 22},${18 + r() * 16}%,${l}%)`; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + s * L * .3, y - 30, x + s * L * .75, y - 22, x + s * L, y + 26 + r() * 20); c.bezierCurveTo(x + s * L * .7, y - 22 + w, x + s * L * .3, y - 22 + w, x, y + w); c.fill() }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 7; i++) { const x = 10 + i * 36 + k * 16 + r() * 10, top = 16 + r() * 34; c.fillStyle = k ? '#aab284' : '#7f8a5c'; c.fillRect(x - 3, top, 6, 256 - top); c.fillStyle = '#d8c48a'; for (let q = 0; q < 7; q++) { c.save(); c.translate(x, top + 12); c.rotate((q - 3) * .2 + r() * .12); c.fillRect(-.7, -20 - r() * 12, 1.6, 30); c.restore() } for (let q = 0; q < 9; q++) leaf(x, top + 24 + q * 24 + r() * 10, q % 2 ? 1 : -1, 44 + r() * 34, 12, (k ? 58 : 36) + r() * 26); if (i % 2 === k) { c.fillStyle = '#c8cc84'; c.beginPath(); c.ellipse(x + 6, 138 + r() * 30, 7, 19, .2, 0, 7); c.fill(); c.fillStyle = '#b06a3a'; c.fillRect(x + 6, 116, 3, 8) } }
}
function petals(c: CanvasRenderingContext2D) { const r = rnd(5); for (let i = 0; i < 90; i++) { c.fillStyle = `hsl(95,${30 + r() * 20}%,${34 + r() * 18}%)`; c.beginPath(); c.ellipse(20 + r() * 216, 110 + r() * 136, 5, 13, r() * 6, 0, 7); c.fill() } for (let i = 0; i < 46; i++) { const x = 18 + r() * 220, y = 16 + r() * 150, R = 10 + r() * 6; c.fillStyle = '#ffffff'; for (let q = 0; q < 7; q++) { c.beginPath(); c.ellipse(x + Math.cos(q * .9) * R * .55, y + Math.sin(q * .9) * R * .55, R * .5, R * .34, q * .9, 0, 7); c.fill() } c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(x, y, R * .3, 0, 7); c.fill() } }

const VARY = 'varying vec3 vHC; varying vec2 vHU; flat varying float vHL; varying float vHP;\n'
const CORNER = 'attribute vec4 hsN, hsC; attribute vec2 hsUv;\n' + VARY
const SET = `vHC = hsC.rgb * hsC.rgb; vHL = floor(hsC.a * 255. + .5); vHU = hsUv * ${UVS.toFixed(1)}; vHP = hsN.w;`
/** Rough, shiny, windows, shops. */
const LOOK: Partial<Record<Skin, [number, number, number, number]>> = { shutter: [.55, .25, 0, 0], glass: [.12, .35, 0, 0], glassLit: [.16, .2, 1, 0], tile: [.85, 0, 0, 0], zinc: [.5, .4, 0, 0], wood: [.75, 0, 0, 0], ceramic: [.45, 0, 0, 0], tarp: [.7, 0, 0, 0], flat: [.65, 0, 0, 0], metal: [.45, .5, 0, 0], water: [.08, .35, 0, 0], ground: [1, 0, 0, 0], rows: [1, 0, 0, 0], far: [.92, 0, 1, 0], goods: [.8, 0, 0, 1], kitchen: [.8, 0, 0, 1], workshop: [.8, 0, 0, 1], snacks: [.8, 0, 0, 1], lamp: [.9, 0, 0, 0] }

/** The one material of all walls, roofs, floors and fields. */
function solidMaterial(map: THREE.Texture, u: U) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); u.hsMap.value = map; u.hsSkin.value = SKIN.map(k => new THREE.Vector4(...(LOOK[k] ?? [.92, 0, 0, 0]))); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = CORNER + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${SET}`)
    s.fragmentShader = `uniform highp sampler2DArray hsMap; uniform vec4 hsSkin[${SKIN.length}], hsGlow;\n` + VARY + s.fragmentShader.replace('#include <map_fragment>', 'vec4 hsT = texture(hsMap, vec3(vHU, vHL)); vec4 hsK = hsSkin[int(vHL + .5)]; diffuseColor.rgb *= hsT.rgb * vHC;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hsK.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hsK.y;')
      // every window has its own moment to go dark and its own colour: bulbs, tubes, a television
      .replace('#include <emissivemap_fragment>', `{ vec3 w = vHP < .12 ? vec3(.62, .78, 1.) : vHP < .3 ? vec3(1., .86, .62) : vHP > .9 ? vec3(1., .5, .34) : vec3(1., .46, .13);
        totalEmissiveRadiance += w * hsT.a * hsK.z * hsGlow.x * smoothstep(hsGlow.w - .04, hsGlow.w + .04, vHP + .02) + hsT.rgb * vec3(1., .75, .45) * hsK.w * hsGlow.y + vHC * vec3(1., .87, .62) * hsGlow.z * step(${(SKIN.indexOf('lamp') - .5).toFixed(1)}, vHL) * step(vHL, ${(SKIN.indexOf('lamp') + .5).toFixed(1)}); }`)
  }; m.customProgramCacheKey = () => 'hs-solid'; lamplit(m); return m
}
const SWAY = `{ float ph = position.x * 47. + position.z * 31., hh = smoothstep(0., 1., hsUv.y * ${UVS.toFixed(1)}); transformed.x += (sin(uT * 1.3 + ph) * .03 + sin(uT * 4.1 + ph * 3.) * .015) * hh * uW / ${REACH.toFixed(1)}; transformed.z += cos(uT * 1.1 + ph) * .025 * hh * uW / ${REACH.toFixed(1)}; }`
function leafMaterial(map: THREE.Texture) {
  const own = { hsMap: { value: map }, uT: wind, uW: windAmt }, m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaTest: .42, roughness: .74, emissive: '#5d7a1c', emissiveIntensity: .05 }); m.onBeforeCompile = s => { evenLeaves(s); Object.assign(s.uniforms, own); s.vertexShader = 'uniform float uT, uW;\n' + CORNER + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${SET}\n${SWAY}`); s.fragmentShader = 'uniform highp sampler2DArray hsMap;\n' + VARY + s.fragmentShader.replace('#include <map_fragment>', 'vec4 hsT = texture(hsMap, vec3(vHU, vHL)); diffuseColor.rgb *= hsT.rgb * vHC; diffuseColor.a = hsT.a;') }; m.customProgramCacheKey = () => 'hs-leaf'; lamplit(m)
  const d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, alphaTest: .42 }); d.onBeforeCompile = s => { Object.assign(s.uniforms, own); s.vertexShader = CORNER + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${SET}`); s.fragmentShader = 'uniform highp sampler2DArray hsMap;\n' + VARY + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a = texture(hsMap, vec3(vHU, vHL)).a;') }; d.customProgramCacheKey = () => 'hs-leaf-depth'; return { m, d }
}
function signMaterial(map: THREE.Texture, high: number, glow: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ roughness: .55 }); m.onBeforeCompile = s => { s.uniforms.hsMap = { value: map }; s.uniforms.hsLit = glow; s.uniforms.hsHigh = { value: high }; s.vertexShader = CORNER + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${SET}`); s.fragmentShader = 'uniform sampler2D hsMap; uniform float hsLit, hsHigh;\n' + VARY + s.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb *= texture2D(hsMap, vHU * 32. / vec2(${SHEET}., hsHigh)).rgb;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * hsLit;') }; m.customProgramCacheKey = () => 'hs-sign' /* one shader for sheets of every size: a new one stops the picture for a moment */; lamplit(m); return m
}

type Run = { start: Int32Array; count: Int32Array; n: number }
const SOLID = new THREE.MeshBasicMaterial()
type Tempat = { x: number; y: number; z: number; reach: number }
/** One buffer with all pieces of a square; the ones that are wanted go out together in one call. */
class Sheet {
  mesh: THREE.Mesh; shade: THREE.Mesh; tris = 0; private run: Run; private dark: Run; private p: Float32Array; private box: Float32Array; private n: number; private far: [number, number]
  /** `jenis`: 0 walls, 1 leaves, 2 signs. `jauh`: only the simple forms are in it, see `jarang` */
  constructor(d: Tempat, g: Mesh, mat: THREE.Material, readonly jenis: number, private jauh = false, depth?: THREE.Material) {
    this.p = g.pieces; this.n = g.pieces.length / P; this.far = g.far; this.box = new Float32Array(this.n * 6); for (let i = 0; i < this.n; i++) for (let e = 0; e < 6; e++) this.box[i * 6 + e] = g.pieces[i * P + e]; const list = (n: number): Run => ({ start: new Int32Array(n + 1), count: new Int32Array(n + 1), n: 0 }); this.run = list(this.n); this.dark = list(this.n * 2)
    const G = new THREE.BufferGeometry(), at = (a: Int16Array | Int8Array | Uint8Array | Uint32Array, k: number) => { const x = new THREE.BufferAttribute(a, k, !(a instanceof Uint32Array)); x.onUpload(free); return x }, nor = at(g.nor, 4), col = at(g.col, 4); G.setAttribute('position', at(g.pos, 4)); G.setAttribute('normal', nor); G.setAttribute('hsN', nor); G.setAttribute('hsC', col); G.setAttribute('hsUv', at(g.uv, 2)); G.setIndex(at(g.idx, 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2)
    const make = (m: THREE.Material, r: Run, before: 'onBeforeRender' | 'onBeforeShadow', after: 'onAfterRender' | 'onAfterShadow') => { const o = new THREE.Mesh(G, m); o.position.set(d.x, d.y, d.z); o.scale.setScalar(d.reach); o.updateMatrix(); o.updateMatrixWorld(true); o.matrixAutoUpdate = false; o.frustumCulled = false; o.raycast = TEMBUS /* a function made here would hold on to `d` with all its lists, long after the graphics card has them */; hook(o, r, before, after); return o }
    this.mesh = make(mat, this.run, 'onBeforeRender', 'onAfterRender'); this.mesh.receiveShadow = true; this.shade = make(depth ? mat : SOLID, this.dark, 'onBeforeShadow', 'onAfterShadow'); this.shade.castShadow = true; if (depth) this.shade.customDepthMaterial = depth
  }
  /** Chooses the form of every piece in the picture. `whole`: the square is so far away that one block is enough. */
  view(s: Sight, f: number, whole: boolean) {
    const { p, box, run } = this; run.n = 0; this.tris = 0; const put = (a: number, c: number) => { if (c) { run.start[run.n] = a * 4; run.count[run.n++] = c; this.tris += c / 3 } }
    if (whole) put(this.far[0], this.far[1]); else for (let i = 0; i < this.n; i++) { if (!s.box(box, i)) continue; const d = s.gap(box, i) / f, o = i * P; if (d < NEAR_TO && !this.jauh) put(p[o + 6], p[o + 7] + (d < FINE_TO ? p[o + 9] : 0)); else put(p[o + 10], p[o + 11]) } this.mesh.layers.mask = run.n ? 1 : 0
  }
  shadow(s: SunSight) { const { p, box, dark } = this; dark.n = 0; let c = 0; const put = (a: number, n: number) => { if (n) { dark.start[dark.n] = a * 4; dark.count[dark.n++] = n; c += n / 3 } }; for (let i = 0; i < this.n; i++) { const o = i * P, b = i * 6; if (!p[o + 7] || !s.box(box, i)) continue; const d = Math.hypot(Math.max(box[b] - s.cx, 0, s.cx - box[b + 3]), Math.max(box[b + 2] - s.cz, 0, s.cz - box[b + 5])), fine = d < 24 ? p[o + 9] : 0; if (p[o + 12] === p[o + 7]) put(p[o + 6], p[o + 7] + fine); else { put(p[o + 6], p[o + 12]); put(p[o + 8], fine) } /* the wires in between are left out */ } this.shade.userData.cost = c; return dark.n ? this.shade : null }
  dispose() { this.mesh.geometry.dispose() }
}
const TEMBUS = () => {}
function free(this: THREE.BufferAttribute) { this.array = new (this.array.constructor as new (n: number) => Uint8Array<ArrayBuffer>)(0) }
/** The first piece goes through three.js, which sets everything up; the others follow with the same settings in one call. */
function hook(m: THREE.Mesh, r: Run, before: 'onBeforeRender' | 'onBeforeShadow', after: 'onAfterRender' | 'onAfterShadow') {
  const g = m.geometry; m[before] = () => g.setDrawRange(r.start[0] / 4, r.count[0]); m[after] = (R: THREE.WebGLRenderer) => {
    g.setDrawRange(0, Infinity); if (r.n < 2) return; const gl = R.getContext() as WebGL2RenderingContext, x = R.extensions.get('WEBGL_multi_draw') as { multiDrawElementsWEBGL(m: number, c: Int32Array, co: number, t: number, s: Int32Array, so: number, n: number): void } | null, up = (R.info as unknown as { update(c: number, m: number, i: number): void }).update
    if (x) { let s = 0; for (let i = 1; i < r.n; i++) s += r.count[i]; x.multiDrawElementsWEBGL(gl.TRIANGLES, r.count, 1, gl.UNSIGNED_INT, r.start, 1, r.n - 1); up(s, gl.TRIANGLES, 1) } else for (let i = 1; i < r.n; i++) { gl.drawElements(gl.TRIANGLES, r.count[i], gl.UNSIGNED_INT, r.start[i]); up(r.count[i], gl.TRIANGLES, 1) }
  }
}

/** One square with everything people built and planted on it. Give it back with `dispose()`. `levels[1].distance / 100` stretches all viewing distances, as in engine/cells.ts. */
export class HouseView extends THREE.LOD {
  static BASE = 100; blocks: Blocks; sheets: Sheet[] = []; private sight = new Sight(); private caster: Caster; private edge = new Float32Array(6); private sheet: THREE.Texture | null = null; private paint: THREE.Material | null = null; data: Omit<HouseData, 'solid' | 'leaf' | 'signs' | 'boards'>
  constructor(d: HouseData, maker: HouseMaker, sheet: ImageBitmap | HTMLCanvasElement | null) {
    super(); this.name = 'rumah ' + d.key; this.addLevel(new THREE.Object3D(), 0); this.addLevel(new THREE.Object3D(), HouseView.BASE * maker.detail); this.blocks = new Blocks(d.blocks, d.flat); const { solid, leaf, signs, boards, ...rest } = d; void boards; this.data = rest; this.edge.set([d.x - 125, d.y - 60, d.z - 125, d.x + 125, d.y + 60, d.z + 125]); for (let i = 0; i < solid.pieces.length; i += P) for (let e = 0; e < 3; e++) { this.edge[e] = Math.min(this.edge[e], solid.pieces[i + e]); this.edge[e + 3] = Math.max(this.edge[e + 3], solid.pieces[i + e + 3]) }
    if (solid.idx.length) this.sheets.push(new Sheet(d, solid, maker.solid, 0, HEMAT)); if (leaf.idx.length) this.sheets.push(new Sheet(d, leaf, maker.leaf.m, 1, HEMAT, maker.leaf.d)); if (signs.idx.length && sheet) { const t = (this.sheet = new THREE.Texture(sheet)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; lepasKanvas(t); this.paint = signMaterial(t, d.sheet, maker.signGlow); this.sheets.push(new Sheet(d, signs, this.paint, 2)) }
    for (const s of this.sheets) this.add(s.mesh); this.updateMatrixWorld(true); this.traverse(o => { o.matrixAutoUpdate = false }); this.caster = this.bayang(); this.maker = maker
  }
  /** Apart from the constructor, or this small function would keep every list of the square. */
  private bayang(): Caster { return { owner: this, version: 1, still: s => (s.box(this.edge, 0) ? (this.dekat ?? this.sheets).filter(q => q.jenis < 2).map(q => q.shadow(s)).filter((q): q is THREE.Mesh => !!q) : []) } }
  /** On a phone: walls and leaves with everything, only for squares that are near. The simple ones stay and take over again when these go. */
  dekat: Sheet[] | null = null; private umur = 0
  mendekat(m: { solid: Mesh; leaf: Mesh }) { this.menjauh(); const q: Sheet[] = []; if (m.solid.idx.length) q.push(new Sheet(this.data, m.solid, this.maker.solid, 0)); if (m.leaf.idx.length) q.push(new Sheet(this.data, m.leaf, this.maker.leaf.m, 1, false, this.maker.leaf.d)); for (const s of q) { this.add(s.mesh); s.mesh.layers.mask = 0 } this.dekat = q; this.umur = 0; this.caster.version++ }
  menjauh() { for (const s of this.dekat ?? []) { this.remove(s.mesh); s.dispose() } this.dekat = null; this.caster.version++ }
  private maker: HouseMaker; /** pictures since it came: walls, leaves and signs go to the graphics card in three different ones */ private age = 0
  /** Triangles in the last picture. */
  get tris() { return [...this.sheets, ...(this.dekat ?? [])].reduce((s, q) => s + (q.mesh.layers.mask ? q.tris : 0), 0) }
  override update(cam: THREE.Camera) { this.maker.tune(); const s = this.sight.from(cam), f = this.levels[1].distance / HouseView.BASE, whole = s.gap(this.edge, 0) / f > MID_TO, seen = s.box(this.edge, 0); if (this.age < 9 && ++this.age === 3) casters.add(this.caster); const D = this.dekat; if (D && this.umur < 3) this.umur++; const tampil = (q: Sheet, ada: boolean) => { if (!seen || (whole && q.jenis) || !ada) { q.mesh.layers.mask = 0; q.tris = 0 } else q.view(s, f, whole) }
    this.sheets.forEach((q, i) => tampil(q, i < this.age && !(D && q.jenis < 2 && this.umur > q.jenis))); if (D) for (const q of D) tampil(q, this.umur > q.jenis) }
  dispose() { casters.delete(this.caster); for (const s of [...this.sheets, ...(this.dekat ?? [])]) s.dispose(); this.dekat = null; this.paint?.dispose(); if (this.sheet) { (this.sheet.image as ImageBitmap).close?.(); this.sheet.dispose() } this.removeFromParent() }
}

/** Makes views. One for the whole game: it owns the pictures, the materials and the worker. */
export class HouseMaker {
  solid: THREE.MeshStandardMaterial; leaf: { m: THREE.MeshStandardMaterial; d: THREE.MeshDepthMaterial }; signGlow = { value: 0 }; /** picture setting for new squares: stretches all viewing distances */ detail = 1; /** time of the day, so that windows go dark one after the other; unset: all stay lit */ hour: number | null = null
  private u: U = { hsMap: { value: new THREE.Texture() }, hsSkin: { value: [] }, hsGlow: { value: new THREE.Vector4(0, .16, .6, -1) } }; private crew: Worker | null = null; private wait = new Map<number, { ok: (r: Reply) => void; no: (e: Error) => void }>(); private n = 0
  /** `mats`: the materials of the town. Their light in the evening and their shine in the rain are followed. */
  constructor(t: TexSet, private mats?: Mats) { this.solid = solidMaterial(stack(t, SKIN, false), this.u); this.leaf = leafMaterial(stack(t, LEAF, true)) }
  /** Takes over the state of the evening from the town. Cheap enough for every picture. */
  tune() { const m = this.mats, g = this.u.hsGlow.value; if (!m) return; const h = this.hour, late = h === null ? -1 : h > 20 ? ((h - 20) / 6) * .9 : h < 5.5 ? Math.min(.93, (h + 4) / 6 * .9) : -1; g.set(m.glassLit.emissiveIntensity * 1.15, m.goods.emissiveIntensity, m.lamp.emissiveIntensity, late); this.signGlow.value = m.signLit.emissiveIntensity * .4; this.u.hsSkin.value[SKIN.indexOf('tile')].x = m.tile.roughness }
  setGlow(x: number, y: number, z: number, w = -1) { this.u.hsGlow.value.set(x, y, z, w) }
  private worker() { if (this.crew) return this.crew; const w = (this.crew = new Worker(new URL('./house-worker.ts', import.meta.url), { type: 'module' })); w.onmessage = (e: MessageEvent<Reply>) => { const q = this.wait.get(e.data.id); this.wait.delete(e.data.id); if (e.data.error) q?.no(new Error(e.data.error)); else q?.ok(e.data) }; w.onerror = e => { for (const q of this.wait.values()) q.no(new Error(e.message)); this.wait.clear() }; return w }
  /** Everything of one square, worked out beside the game. */
  async build(sq: Square, net: Net, kecil?: Order['kecil']) { const id = ++this.n, o: Order = { id, sq, net, kecil }; return new Promise<Reply>((ok, no) => { this.wait.set(id, { ok, no }); this.worker().postMessage(o) }) }
  async make(sq: Square, net: Net, kecil?: Order['kecil']) { const r = await this.build(sq, net, kecil), v = this.show(r.data!, r.sheet ?? null); if (r.dekat) v.mendekat(r.dekat); return v }
  show(d: HouseData, sheet: ImageBitmap | null) { let s: ImageBitmap | HTMLCanvasElement | null = sheet; if (!s && d.boards.length) { const c = document.createElement('canvas'); c.width = SHEET; c.height = d.sheet; paintSigns(c.getContext('2d')!, d.boards); s = c } return new HouseView(d, this, s) }
  /** The same without a worker, a few milliseconds per call of `step`. */
  slow(sq: Square, net: Net) { const g = buildSteps(sq, netHeight(net)); return { step: (ms = 3): HouseView | null => { const t = performance.now(); do { const r = g.next(); if (r.done) return this.show(r.value, null) } while (performance.now() - t < ms); return null } } }
  dispose() { this.crew?.terminate(); this.crew = null; this.solid.dispose(); this.leaf.m.dispose(); this.leaf.d.dispose(); this.u.hsMap.value.dispose() }
}
