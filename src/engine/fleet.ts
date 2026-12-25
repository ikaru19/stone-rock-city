import * as THREE from 'three'
import type { Car, Model } from '../vehicles'
import { PAINT_UV, motorGeo, motorWheel, vmat } from '../vehicles'
import { TERANG, jenisLampu } from '../kendaraan/lampu-motor'
import { motor } from '../kendaraan/daftar'
import { Caster, SunSight, casters } from './shadows'
import { HEMAT, lepasBentuk } from './hemat'
import { Sight } from './sight'
import { Shape, simplify } from './simplify'

/**
 * One material for all vehicles. Every corner says what it is made of: aMat = roughness, metalness, share of the vehicle's own paint (0 = keeps its own colour) and
 * what is special about it (1 = lacquer, 2 = headlight, 3 = tail light). So a whole car is one draw, and all cars of a model together too, and still look the same as in parts.
 */
const SKALA = HEMAT ? 4 : 1, lampOn = { value: .1 }, make = <T extends THREE.MeshStandardMaterial>(m: T, coat: boolean) => {
  m.onBeforeCompile = s => {
    s.uniforms.uTail = lampOn; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; attribute float iLamp; varying vec4 vMat; varying float vLamp;').replace('#include <color_vertex>', '#include <color_vertex>\nvMat = aMat' + (HEMAT ? ' * 4.' : '') + '; vLamp = iLamp; vColor.rgb = vMat.z > 0. ? instanceColor.rgb * vMat.z : color.rgb;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat; varying float vLamp; uniform float uTail;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vMat.w > 2.5 ? vec3(1., .0116, .0052) * uTail : vMat.w > 1.5 ? vec3(1., .8879, .6584) * vLamp : vec3(0.);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + (coat ? '\nmaterial.clearcoat *= step(.5, vMat.w) * step(vMat.w, 1.5);' : ''))
  }; m.customProgramCacheKey = () => 'fleet' + coat; return m
}
const FINE = make(new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: .35, clearcoatRoughness: .3 }), true), PLAIN = make(new THREE.MeshStandardMaterial({ vertexColors: true }), false), SOLID = new THREE.MeshBasicMaterial()
/** The same for a model with painted sides. The simpler shapes have no uv any more, so the place in the picture is worked out from the place on the body, with the layout of PAINT_UV. */
const skinned = (m: Model, coat: boolean) => {
  const s = m.spec, mat = make(coat ? new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: .35, clearcoatRoughness: .3 }) : new THREE.MeshStandardMaterial({ vertexColors: true }), coat), base = mat.onBeforeCompile, size = new THREE.Vector3(s.W, s.tall ?? s.H, s.L), v4 = (r: readonly number[]) => `vec4(${r.map(x => x.toFixed(3)).join()})`, P = PAINT_UV
  mat.onBeforeCompile = (o, r) => {
    base.call(mat, o, r); o.uniforms.uSkin = { value: m.skin }; o.uniforms.uSize = { value: size }; o.vertexShader = 'varying vec3 vSP; varying vec3 vSN;\n' + o.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSP = position; vSN = normal;')
    o.fragmentShader = 'varying vec3 vSP; varying vec3 vSN; uniform sampler2D uSkin; uniform vec3 uSize;\n' + o.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (vMat.z > 0.) { vec3 sp = vSP / uSize + vec3(.5, 0., .5), sn = abs(vSN), dx = dFdx(vSP) / uSize, dy = dFdy(vSP) / uSize; vec4 r; vec2 q, gx, gy;
    if (sn.y > .75) { r = ${v4(P.top)}; q = sp.zx; gx = dx.zx; gy = dy.zx; } else if (sn.x >= sn.z) { r = vSN.x > 0. ? ${v4(P.left)} : ${v4(P.right)}; float e = vSN.x > 0. ? -1. : 1.; q = vec2(vSN.x > 0. ? 1. - sp.z : sp.z, sp.y); gx = vec2(dx.z * e, dx.y); gy = vec2(dy.z * e, dy.y); }
    else { r = vSN.z > 0. ? ${v4(P.front)} : ${v4(P.back)}; float e = vSN.z > 0. ? 1. : -1.; q = vec2(vSN.z > 0. ? sp.x : 1. - sp.x, sp.y); gx = vec2(dx.x * e, dx.y); gy = vec2(dy.x * e, dy.y); }
    vec2 k = r.zw - r.xy; diffuseColor.rgb *= textureGrad(uSkin, r.xy + k * clamp(q, vec2(.002, .004), vec2(.998, .996)), gx * k, gy * k).rgb; }`)
  }; mat.customProgramCacheKey = () => 'fleet-kulit' + coat; return mat
}
/** From how far (metres) each simpler shape is used, and how far (metres) its surface may be off: less than a pixel at that distance. */
const FROM = [0, 15, 34, 72, 140], OFF = [0, .02, .055, .12, .26], LAST = FROM.length - 1
/** The same for what throws the shadow. Near the player it must be close to the real shape, or a wheel lies in the shadow of its own simple copy. */
const DARK = [0, 14, 30]

type Part = { g: THREE.BufferGeometry; m?: THREE.Matrix4; look: [number, number, number, number]; color?: THREE.Color; /** the colour that stands for the paint in this part */ key?: THREE.Color; /** its lamps are known by their colour, and they are on */ lampu?: boolean }
/** Joins parts into one shape with its material written on every corner. */
function join(parts: Part[]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], mat: number[] = [], ix: number[] = [], p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), id = new THREE.Matrix4()
  for (const { g, m = id, look, color, key, lampu } of parts) {
    const b = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index!, flip = m.determinant() < 0; nm.getNormalMatrix(m)
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); const c = color ? [color.r, color.g, color.b] : C ? [C.getX(i), C.getY(i), C.getZ(i)] : [1, 1, 1]; let t = look[2]; if (key) { const k = c[0] / key.r; if (k > .3 && Math.abs(c[1] / key.g - k) < .02 && Math.abs(c[2] / key.b - k) < .02) t = k } col.push(...c); mat.push(look[0], look[1], t, lampu ? jenisLampu(c) : look[3]) }
    for (let i = 0; i < I.count; i += 3) ix.push(b + I.getX(i), b + I.getX(i + (flip ? 2 : 1)), b + I.getX(i + (flip ? 1 : 2)))
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 4)); o.setIndex(ix); return o
}

type Jobs = [Shape, number[]][]
const list = (g: THREE.BufferGeometry): Shape => ({ pos: g.attributes.position.array as Float32Array, idx: Uint32Array.from(g.index!.array), rest: ['color', 'aMat'].map(k => ({ a: g.attributes[k].array as Float32Array, n: g.attributes[k].itemSize })) })
const solid = (s: Shape) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nor!, 3)); ['color', 'aMat'].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(s.rest[i].a, s.rest[i].n))); g.setIndex(new THREE.BufferAttribute(s.idx, 1)); return g }
/** On a phone a shape takes a good third less, and only the graphics card keeps it: direction in bytes, colour and material (a quarter of it, see SKALA) in 16 bits. Several herds may share one shape, so it is made only once. */
const padat = (g: THREE.BufferGeometry) => {
  if (!HEMAT) return g; const o = new THREE.BufferGeometry(), A = g.attributes, n = A.position.count, N = new Int8Array(n * 4), C = new Uint16Array(n * 4).fill(65535), M = new Uint16Array(n * 4), u = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 65535)
  for (let i = 0; i < n; i++) for (let e = 0; e < 4; e++) { M[i * 4 + e] = u(A.aMat.getComponent(i, e) / SKALA); if (e < 3) { N[i * 4 + e] = Math.round(A.normal.getComponent(i, e) * 127); C[i * 4 + e] = u(A.color.getComponent(i, e)) } }
  o.setAttribute('position', new THREE.BufferAttribute(A.position.array, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); o.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); o.setAttribute('aMat', new THREE.BufferAttribute(M, 4, true)); o.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(g.index!.array) : g.index!.array, 1)); g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere; lepasBentuk(o); return o
}
/** Hands the work to a worker, which is closed again when nothing is left to do. If there is none, it is done right here. */
const helper = { w: null as Worker | null, n: 0, open: new Map<number, { jobs: Jobs; done(o: Shape[][]): void }>(),
  here() { const all = [...this.open.values()]; this.open.clear(); this.w?.terminate(); this.w = null; for (const o of all) o.done(o.jobs.map(([g, e]) => simplify(g, e))) },
  ask(jobs: Jobs, done: (o: Shape[][]) => void) {
    const id = ++this.n; this.open.set(id, { jobs, done }); try { if (!this.w) { this.w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); this.w.onerror = () => this.here(); this.w.onmessage = (e: MessageEvent<{ id: number; out: Shape[][] }>) => { const o = this.open.get(e.data.id); this.open.delete(e.data.id); if (!this.open.size) { this.w?.terminate(); this.w = null } o?.done(e.data.out) } } this.w.postMessage({ id, jobs }) } catch { this.here() }
  } }

/** Many copies of one shape. The list is written new for every picture. */
class Herd {
  /** Another shape for the same vehicles. */
  swap(g: THREE.BufferGeometry) { const old = this.mesh.geometry, q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; if (this.lamp) q.setAttribute('iLamp', this.lamp); this.mesh.geometry = q; for (const k of Object.keys(old.attributes)) old.deleteAttribute(k); old.setIndex(null); old.dispose() } // others may still use the same lists, so only this one's own state is freed
  mesh: THREE.InstancedMesh; n = 0; private room = 0; private lamp!: THREE.InstancedBufferAttribute
  constructor(g: THREE.BufferGeometry, m: THREE.Material, private plain = false) {
    const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; this.mesh = new THREE.InstancedMesh(q, m, 1); this.mesh.frustumCulled = false; this.mesh.receiveShadow = !plain; this.mesh.castShadow = plain; this.mesh.matrixAutoUpdate = false; this.mesh.userData.ghost = this.mesh.userData.dynamic = true; this.grow(16); this.mesh.count = 0
  }
  private grow(n: number) {
    const m = this.mesh, was = m.instanceMatrix.array, col = m.instanceColor?.array, lamp = this.lamp?.array; if (this.room) m.dispose(); this.room = n; const mk = (k: number, old?: ArrayLike<number>) => { const a = new Float32Array(n * k); if (old && old.length < a.length) a.set(old); const b = new THREE.InstancedBufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); return b }
    m.instanceMatrix = mk(16, was); if (!this.plain) { m.instanceColor = mk(3, col); this.lamp = mk(1, lamp); m.geometry.setAttribute('iLamp', this.lamp) }
  }
  add(e: ArrayLike<number>, c?: THREE.Color, lamp = 0, flip = false) {
    if (this.n >= this.room) this.grow(this.room * 2); const i = this.n++, a = this.mesh.instanceMatrix.array as Float32Array, o = i * 16; for (let k = 0; k < 16; k++) a[o + k] = e[k]; if (flip) for (let k = 8; k < 11; k++) a[o + k] = -a[o + k]
    if (!this.plain && c) { const b = this.mesh.instanceColor!.array as Float32Array; b[i * 3] = c.r; b[i * 3 + 1] = c.g; b[i * 3 + 2] = c.b; (this.lamp.array as Float32Array)[i] = lamp }
  }
  done() { const m = this.mesh; m.count = this.n; m.layers.mask = this.n ? 1 : 0; if (this.n) for (const a of [m.instanceMatrix, m.instanceColor, this.lamp]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true } return this.n > 0 }
}
/** One model in all its versions: near with turning wheels, further away in one piece. */
class Kind {
  body: Herd[]; wheel: Herd[]; still: Herd[]; live: Herd[]; all: Herd[]; dark: Herd[]
  constructor(body: Part[], wheel: Part, at: THREE.Matrix4[], fine: boolean, ready: () => void, skin?: Model) {
    const FINE_ = skin ? skinned(skin, true) : FINE, PLAIN_ = skin ? skinned(skin, false) : PLAIN
    // until the simpler shapes have come back from the worker, the full ones stand in for them
    const b_ = join(body), w_ = join([wheel]), whole_ = join([...body, ...at.map(m => ({ ...wheel, m }))]), jobs: Jobs = [[list(whole_), OFF.slice(1)], [list(b_), [OFF[1]]], [list(w_), [OFF[1]]]], b = padat(b_), w = padat(w_), whole = padat(whole_); this.body = OFF.map((_, i) => new Herd(i < 2 ? b : whole, fine && i < 2 ? FINE_ : PLAIN_)); this.wheel = [0, 1].map(() => new Herd(w, PLAIN)); const dark = () => DARK.map(() => new Herd(whole, SOLID, true)); this.still = dark(); this.live = dark(); this.all = [...this.body, ...this.wheel]; this.dark = [...this.still, ...this.live]
    helper.ask(jobs, ([far, [one], [rim]]) => { const f = far.map(s => padat(solid(s))); f.slice(1).forEach((g, i) => this.body[i + 2].swap(g)); this.body[1].swap(padat(solid(one))); this.wheel[1].swap(padat(solid(rim))); for (const h of [this.still, this.live]) h.forEach((q, i) => q.swap(f[i])); ready() })
  }
}
/** Something that stands parked: a scooter, or a car that nobody can touch yet. Set `on` to false when somebody rides off with it, then call `fleet.changed()`. */
export type Parked = { x: number; y: number; z: number; a: number; color: THREE.Color; /** which motorbike, see kendaraan/motor.ts */ jenis: string; on: boolean; m: THREE.Matrix4; kind: Kind; /** 0 for a scooter; a car that is only drawn has its wheels on from this level of detail */ from: number; r: number }
type Ride = { g: THREE.Object3D; /** a load: the vehicle it lies on */ on?: THREE.Object3D; kind: Kind; r: number; car: Car | null; parts: THREE.Mesh[]; wheels: THREE.Mesh[]; color: THREE.Color; count: number; own: boolean; moves: boolean; /** is it part of the kept shadows, and of the ones being made? */ kept: boolean; next: boolean; quiet: number; x: number; z: number; a: number; steady: boolean }
const WHITE = new THREE.Color('#fff'), flat = (g: THREE.BufferGeometry): Part => ({ g, look: [.5, .3, 0, 0] }), KEY = '#c08040'

/**
 * Draws all cars and scooters of a scene. The objects of the game stay as they are, with their groups, wheels and materials: this class reads where they are and what colour they have,
 * hides their own meshes and draws them together. A car that somebody has changed (open cabin, driver, door) draws itself again while it is near.
 */
export class Fleet extends THREE.LOD {
  private static made = new WeakMap<THREE.Object3D, Fleet>()
  static of(scene: THREE.Object3D) { let f = this.made.get(scene); if (!f) { this.made.set(scene, (f = new Fleet())); scene.add(f); scene.children.unshift(scene.children.pop()!) } return f } // first in line, so the meshes it hides are hidden in the same picture
  /** Distances of the levels, for tests. */ static FROM = FROM; parked: Parked[] = []; private rides: Ride[] = []; private cars = new Map<string, Kind>(); private bikes = new Map<string, Kind>(); private loads = new Map<THREE.BufferGeometry, Kind>(); private sight = new Sight(); private caster: Caster
  constructor() {
    super(); this.addLevel(new THREE.Object3D(), 0); this.addLevel(new THREE.Object3D(), 100); this.matrixAutoUpdate = false; this.userData.dynamic = true
    this.caster = { owner: this, version: 1, still: s => this.shade(s), kept: () => { for (const r of this.rides) r.kept = r.next }, moving: (_, seen) => this.shade(null, seen) }; casters.add(this.caster)
  }
  /** True once all simpler shapes are there. Before that the full ones are drawn. */ get complete() { return !helper.open.size }
  /** While this is set, changes need no new shadows: far away, or one thing takes the place of the same thing. */ quiet = false
  /** Something that stands still was moved, added or taken away. */
  changed() { if (!this.quiet) this.caster.version++ }
  private kinds() { return [...this.cars.values(), ...this.bikes.values(), ...this.loads.values()] }
  private keep(k: Kind) { for (const h of k.all) this.add(h.mesh); this.parent?.dispatchEvent({ type: 'childadded', child: this } as never); return k }
  private carKind(m: Model) {
    const id = m.paint.id + '|' + (m.skin?.id ?? '') /* what borrows a body is drawn together with its owner */; let k = this.cars.get(id); if (k) return k; const s = m.spec, at: THREE.Matrix4[] = []; for (const z of [s.zf, s.zr]) for (const x of [1, -1]) at.push(new THREE.Matrix4().makeTranslation(x * (s.W / 2 - m.track), s.R, z).multiply(new THREE.Matrix4().makeScale(x, 1, 1)))
    k = new Kind([{ g: m.paint, look: [.34, .25, 1, 1] }, flat(m.trim), { g: m.glass, look: [.1, .85, 0, 0], color: vmat.glass.color }, { g: m.head, look: [.15, .3, 0, 2], color: vmat.head.color }, { g: m.tail, look: [.25, 0, 0, 3] }], flat(m.wheel), at, true, () => this.changed(), m.skin ? m : undefined); this.cars.set(id, k); return this.keep(k)
  }
  private bikeKind(jenis: string, stand: boolean) {
    const own = motor(jenis).badanDari, id = `${own}|${stand}`; let k = this.bikes.get(id); if (k) return k; const { R, Rb = R, zf, zr } = motor(own).roda, key = new THREE.Color(KEY), q = Rb / R, at = [new THREE.Matrix4().makeTranslation(0, R, zf), new THREE.Matrix4().makeScale(1, q, q).setPosition(0, Rb, zr)], look: Part['look'] = [.35, .25, 0, 0], wheel = motorWheel(own)
    k = new Kind([{ g: motorGeo(own, KEY, stand), look, key, lampu: !stand && !!motor(own).badan }], stand ? { g: wheel, look } : flat(wheel), stand ? [] : at, false, () => this.changed()); this.bikes.set(id, k); return this.keep(k)
  }
  /** What lies on a load car. It goes wherever the car goes. Call after `addCar`. */
  private addLoad(c: Car) { const m = c.muatan!.mesh; let k = this.loads.get(m.geometry); if (!k) { k = new Kind([{ g: m.geometry, look: [.85, 0, 0, 0] }], flat(m.geometry), [], false, () => this.changed()); this.loads.set(m.geometry, this.keep(k)) } this.rides.push({ g: m, on: c.g, kind: k, r: c.m.spec.L / 2 + .3, car: null, parts: [m], wheels: [], color: WHITE, count: 0, own: false, moves: false, kept: false, next: false, quiet: 0, x: 1e9, z: 0, a: 0, steady: false }) }
  addCar(c: Car) {
    const m = c.m, find = (g: THREE.BufferGeometry) => c.g.children.find(e => (e as THREE.Mesh).geometry === g) as THREE.Mesh, parts = [m.paint, m.trim, m.glass, m.head, m.tail].map(find); if (parts.some(p => !p)) return
    this.rides.push({ g: c.g, kind: this.carKind(m), r: m.spec.L / 2 + .3, car: c, parts, wheels: c.wheels, color: (parts[0].material as THREE.MeshPhysicalMaterial).color, count: c.g.children.length, own: false, moves: false, kept: false, next: false, quiet: 0, x: 1e9, z: 0, a: 0, steady: false }); if (c.muatan) this.addLoad(c); this.changed()
  }
  /** A scooter that is ridden: its group, the body mesh and the two wheels. */
  addBike(g: THREE.Object3D, body: THREE.Mesh, wheels: THREE.Mesh[], color: string, jenis: string) { this.rides.push({ g, kind: this.bikeKind(jenis, false), r: 1.15, car: null, parts: [body], wheels, color: new THREE.Color(color), count: 0, own: false, moves: true, kept: false, next: false, quiet: 0, x: 1e9, z: 0, a: 0, steady: true }) }
  park(x: number, y: number, z: number, a: number, color: string, jenis: string) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, a, -.1, 'YXZ')).setPosition(x, y, z), p: Parked = { x, y, z, a, color: new THREE.Color(color), jenis, on: true, m, kind: this.bikeKind(jenis, true), from: 0, r: 1.15 }; this.parked.push(p); this.changed(); return p }
  /** A car that only stands there to be seen from afar. The caller fills in its place: `m`, x, y, z. */
  parkCar(m: Model, color: string) { const p: Parked = { x: 0, y: 0, z: 0, a: 0, color: new THREE.Color(color), jenis: m.id, on: true, m: new THREE.Matrix4(), kind: this.carKind(m), from: 2, r: m.spec.L / 2 + .3 }; this.parked.push(p); this.changed(); return p }

  /** Takes something that stood parked out of the picture for good. */
  unpark(p: Parked) { const i = this.parked.indexOf(p); if (i >= 0) { this.parked.splice(i, 1); this.changed() } }
  /** Lets go of a vehicle: from now on it draws its own parts, or it is gone. */
  drop(g: THREE.Object3D) { const l = this.rides.findIndex(r => r.on === g); if (l >= 0) this.rides.splice(l, 1)[0].g.visible = true; const i = this.rides.findIndex(r => r.g === g); if (i < 0) return; const [r] = this.rides.splice(i, 1); for (const p of [...r.parts, ...r.wheels]) p.visible = true; this.changed() }

  /** Has somebody opened this car, put a driver in it or changed a part? */
  private changedBy(r: Ride) { if (r.on) return r.g.parent !== r.on; if (!r.car) return r.parts[0].parent !== r.g; const m = r.car.m, p = r.parts; return r.g.children.length !== r.count || p[0].geometry !== m.paint || p[1].geometry !== m.trim || p[2].geometry !== m.glass || p[2].material !== vmat.glass }
  override update(cam: THREE.Camera) {
    const s = this.sight.from(cam), f = this.levels[1].distance / 100, K = this.kinds(), level = (d: number) => { let l = LAST; while (l && d < FROM[l] * f) l--; return l }; lampOn.value = TERANG.belakang.value = vmat.tail.emissiveIntensity; TERANG.depan.value = vmat.head.emissiveIntensity; for (const k of K) for (const h of k.all) h.n = 0
    for (const p of this.parked) { if (!p.on || !s.ball(p.x, p.y + .6, p.z, p.r)) continue; const l = Math.max(p.from, level(Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z))); p.kind.body[l].add(p.m.elements, p.color) }
    for (const r of this.rides) {
      const e = r.g.matrixWorld.elements, x = e[12], y = e[13], z = e[14]; if (Math.abs(x - r.x) + Math.abs(z - r.z) + Math.abs(e[8] - r.a) > 1e-4) { r.quiet = 0; if (!r.moves) { r.moves = true; this.changed() } } else if (r.moves && !r.steady && ++r.quiet > 600) { r.moves = false; this.changed() } r.x = x; r.z = z; r.a = e[8]
      const d = Math.hypot(x - s.x, y - s.y, z - s.z), own = this.changedBy(r) && d < (r.own ? 95 : 88); if (own !== r.own) { r.own = own; this.changed() } for (const p of r.parts) if (p.visible !== own) p.visible = own; for (const w of r.wheels) if (w.visible !== own) w.visible = own
      const b = r.on ?? r.g; if (own || !b.visible || !b.parent || !s.ball(x, y + .7, z, r.r)) continue; const l = level(d), k = r.kind; k.body[l].add(e, r.color, r.car ? (r.parts[3].material as THREE.MeshStandardMaterial).emissiveIntensity : TERANG.depan.value); if (l < 2) for (const w of r.wheels) k.wheel[l].add(w.matrixWorld.elements, r.color, 0, w.scale.x < 0)
    }
    for (const k of K) for (const h of k.all) h.done()
  }
  /** Shapes for the shadow picture: what stands still when `s` is given, otherwise what moves. A car right beside the player always counts as moving: they may drive off with it, and its kept shadow would stay behind for some frames. */
  private shade(s: SunSight | null, seen?: (x: number, y: number, z: number, r: number) => boolean) {
    const K = this.kinds(), out: THREE.Object3D[] = [], E = this.sight, near = (x: number, z: number) => { const d = Math.hypot(x - (s ? s.cx : E.x), z - (s ? s.cz : E.z)); return d < DARK[1] ? 0 : d < DARK[2] ? 1 : 2 }, use = (k: Kind) => s ? k.still : k.live; for (const k of K) for (const h of use(k)) h.n = 0
    if (s) for (const p of this.parked) if (p.on && s.ball(p.x, p.y + .6, p.z, p.r)) use(p.kind)[near(p.x, p.z)].add(p.m.elements)
    for (const r of this.rides) { if (s) r.next = false; if (r.own || (s ? r.moves : !r.moves && r.kept) || !(r.on ?? r.g).visible || !(r.on ?? r.g).parent) continue; if (s) r.next = true; const e = r.g.matrixWorld.elements; if (!(s ? s.ball(e[12], e[13] + .7, e[14], r.r) : seen!(e[12], e[13] + .7, e[14], r.r))) continue; if (s && Math.hypot(e[12] - s.cx, e[14] - s.cz) < 5) { r.next = false; continue } use(r.kind)[near(e[12], e[14])].add(e) }
    for (const k of K) for (const h of use(k)) if (h.done()) { h.mesh.userData.cost = (h.mesh.geometry.index!.count / 3) * h.n; out.push(h.mesh) } return out
  }
  dispose() { casters.delete(this.caster); for (const k of this.kinds()) for (const h of [...k.all, ...k.dark]) { h.mesh.dispose(); h.mesh.geometry.dispose() } this.removeFromParent() }
}
