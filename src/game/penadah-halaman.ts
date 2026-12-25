import * as THREE from 'three'
import { HEMAT, hematGambar } from '../engine/hemat'
import { patch as lamplit } from '../nightlight'
import { Rng, clamp, lerp, smooth } from '../util'
import { sharedModel } from '../vehicles'
import { Holds } from '../region/holds'
import { inTown, type Region } from '../region/region'
import type { Spot, XZ } from './types'
/* ------------------------------------------------------------------ *
 *  THE YARD OF THE PENADAH: a tin fence, a gate that slides, a shed    *
 *  behind it where bought vehicles go, a hut, piles of doors and       *
 *  tyres, the board with what is wanted today and one lazy dog.        *
 *  Who works here is in penadah.ts.                                    *
 *                                                                      *
 *  Own frame: x along the road, z towards the road, 0,0 in the middle  *
 *  of the front edge. So the yard lies between z = 0 and z = -d.       *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, max, min, PI } = Math
type P3 = [number, number, number]
type Titik = XZ & { a: number }
/** Middle of the yard, the way it faces (towards the road), how wide along the road and how deep. */
export type Tempat = Spot & { w: number; d: number }
/** One line on the board. */
export type Tulisan = { besar: string; kecil: string; /** somebody has brought it */ dapat: boolean; /** only for regulars */ khusus?: boolean }
/** Today's map has no landmark for him yet: a free strip beside a big road. The only fixed spot in the whole business. */
const CADANGAN: Tempat = { x: -254.6, z: -600.6, a: 1.617, w: 20, d: 17 }
/** Where the yard is: a landmark in nama.json with "penadah": true (x, z = its middle; a, w, d if known), otherwise the spare spot. Without `a` it looks at the nearest road. */
export function tempatPenadah(region: Region): Tempat {
  const p = (region.names.places as (Region['names']['places'][number] & { penadah?: boolean; a?: number; w?: number; d?: number })[]).find(q => q.penadah); if (!p) return CADANGAN
  const R = (x: number, z: number) => min(60, region.road(x, z).d); let a = p.a ?? NaN; if (Number.isNaN(a)) { const n = 96, far = Array.from({ length: n }, (_, i) => { const t = (i / n) * PI * 2; for (let s = 2; s < 36; s += .25) if (R(p.x + sin(t) * s, p.z + cos(t) * s) < .05) return s; return 99 }), best = min(...far); let u = 0, v = 0; far.forEach((s, i) => { if (s > best + .4) return; u += sin((i / n) * PI * 2); v += cos((i / n) * PI * 2) }); a = best < 99 ? Math.atan2(u, v) : 0 }
  return { x: p.x, z: p.z, a, w: clamp(p.w ?? 20, 19, 26), d: clamp(p.d ?? 17, 16.6, 22) }
}

const col = (h: string) => new THREE.Color(h), KAYU = col('#7d5b3a'), KAYU2 = col('#5f452d'), KARET = col('#1d1f21'), BESI = col('#6f767a'), KARAT = col('#8a4a2a'), DARK = col('#2b2d30')
const SENG = ['#9aa5a6', '#a9afab', '#8d9a9c', '#b3a58c', '#9c6a4c', '#5f8a86', '#7f98a8', '#a35f41', '#b7b9b2', '#6c8f6e'].map(col), CAT = ['#b33227', '#e4e2da', '#26334d', '#d59a2c', '#5b7f6a', '#8a9297', '#c9702c', '#2d6fb0', '#efe9dc', '#3a3c40'].map(col)
/** Coloured pieces in one mesh, everything in the frame of the yard. */
class Rakit {
  p: number[] = []; c: number[] = []
  tri(a: P3, b: P3, d: P3, k: THREE.Color, k2 = k, k3 = k) { this.p.push(...a, ...b, ...d); this.c.push(k.r, k.g, k.b, k2.r, k2.g, k2.b, k3.r, k3.g, k3.b) }
  quad(a: P3, b: P3, d: P3, e: P3, k: THREE.Color, top = k) { this.tri(a, b, d, k, k, top); this.tri(a, d, e, k, top, top) }
  geo(g: THREE.BufferGeometry, m: THREE.Matrix4, k: THREE.Color | null) { const o = g.index ? g.toNonIndexed() : g, n = o.attributes.position, C = o.attributes.color, v = new THREE.Vector3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); if (k || !C) { const q = k ?? KARAT; this.c.push(q.r, q.g, q.b) } else this.c.push(C.getX(i), C.getY(i), C.getZ(i)) } }
  /** A box standing on y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, k: THREE.Color, a = 0, tx = 0, tz = 0) { const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0); this.geo(g, M(x, y, z, a, tx, tz), k); g.dispose() }
  mesh(m: THREE.Material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o }
}
const M = (x: number, y: number, z: number, a = 0, tx = 0, tz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, a, tz, 'YXZ')), new THREE.Vector3(s, s, s))
const kanvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const }
const kapur = '"Chalkboard SE","Chalkduster","Comic Sans MS","Segoe Print",cursive'

export class Halaman {
  readonly group = new THREE.Group(); /** depth of the front part: here stands the high fence with the gate */ readonly G = 10.2; /** middle of the gate and half its width */ readonly gx = 0; readonly gw = 1.95
  /** where he sits, where the dog lies, middle of the board */ readonly kursi: Titik = { x: 0, z: 0, a: 0 }; readonly anjingDi: XZ = { x: 0, z: 0 }
  /** 0 shut .. 1 open */ gerbang = 0; /** the board and the lamps glow a little after dark */ malam = 0
  private y0!: number; private s: number; private c: number; private front: XZ; private tetap!: { holds: Holds; box: [number, number, number, number] }; private pintu!: { holds: Holds; box: [number, number, number, number] }; private leaf!: THREE.Object3D; private papanC!: CanvasRenderingContext2D; private papanT!: THREE.CanvasTexture; private papanM!: THREE.MeshStandardMaterial
  private dog!: { all: THREE.Group; badan: THREE.Object3D; kepala: THREE.Object3D; ekor: THREE.Object3D; kuping: THREE.Object3D }; private angkat = 0; private kibas = 0; private salak = 0; private t = 0; private bulbs!: THREE.MeshBasicMaterial; private lampu: number[] = []
  /** what the dog cares about: 0 nothing, 1 somebody near, 2 somebody it likes */ minat = 0

  constructor(scene: THREE.Object3D, private region: Region, private h: (x: number, z: number) => number, readonly di: Tempat) {
    this.s = sin(di.a); this.c = cos(di.a); this.front = { x: di.x + this.s * di.d / 2, z: di.z + this.c * di.d / 2 }; this.bangun(); scene.add(this.group) }
  /** Everything that stands on the ground, for the ground as it is known now. The map knows it exactly only when it is near, so this may happen twice. */
  private bangun() {
    const { di, h } = this, H = this.region.held.more; for (const o of [this.tetap, this.pintu]) if (o) { const i = H.indexOf(o); if (i >= 0) H.splice(i, 1) } this.group.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const t = m.material as THREE.MeshStandardMaterial; t.map?.dispose(); t.dispose() }); this.group.clear(); this.lampu = []; this.dasar = this.ukur()
    this.y0 = h(di.x, di.z); const W = di.w / 2, D = di.d, G = this.G, k = new Rakit(), r = new Rng(77), g = (x: number, z: number) => { const q = this.dunia(x, z); return h(q.x, q.z) - this.y0 }
    const hold: [number, number][][] = [], tall: [number, number][] = [], bulat: [number, number, number, number, number][] = [], tahan = (x0: number, x1: number, z0: number, z1: number, t: number, a = 0) => { const X = (x0 + x1) / 2, Z = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2, y = g(X, Z); hold.push([[-w, -d], [w, -d], [w, d], [-w, d]].map(([p, q]) => [X + p * cos(a) + q * sin(a), Z - p * sin(a) + q * cos(a)])); tall.push([y - .5, y + t]) }, tiang = (x: number, z: number, rad: number, t: number) => { const y = g(x, z); bulat.push([x, z, rad, y - .5, y + t]) }
    const pagar = (x0: number, z0: number, x1: number, z1: number, t: number, kasar = 1) => { this.seng(k, r, g, x0, z0, x1, z1, t, kasar); const L = hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 7); for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, m = (a: number, b: number, e: number) => a + (b - a) * e; const ax = m(x0, x1, u), az = m(z0, z1, u), bx = m(x0, x1, v), bz = m(z0, z1, v), nx = -(z1 - z0) / L * .09, nz = (x1 - x0) / L * .09, y = g((ax + bx) / 2, (az + bz) / 2); hold.push([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]); tall.push([y - .6, y + t - .08]) } }

    /* the fence: high behind and beside, knee to waist high at the road, so everybody can look in */
    pagar(-W, -1.1, -W, -D, 2.5); pagar(W, -D, W, -1.1, 2.5); pagar(W, -D, -W, -D, 2.5); pagar(-W, -G, this.gx - this.gw, -G, 2.55); pagar(this.gx + this.gw, -G, W, -G, 2.55); pagar(-W, -.25, -5.6, -.25, .92, .6); pagar(5.6, -.25, W, -.25, .92, .6); pagar(-W, -.25, -W, -1.1, 1.5, .6); pagar(W, -1.1, W, -.25, 1.5, .6)
    /* the name of the business, over the gate */
    for (const e of [-1, 1]) { const x = this.gx + e * (this.gw + .12); k.box(x, g(x, -G) - .3, -G + .02, .13, 4, .13, KAYU2, .1 * e); tiang(x, -G, .1, 3.7) } k.box(this.gx, g(0, -G) + 2.72, -G + .03, this.gw * 2 + .5, .09, .09, KAYU)
    const papanNama = this.papanNama(); papanNama.position.set(this.gx, g(0, -G) + 3.24, -G + .13); papanNama.rotation.set(.05, 0, -.012); this.group.add(papanNama)
    /* the shed behind it: from outside nobody sees what stands there once the gate is shut */
    { const x0 = this.gx - 2.5, x1 = this.gx + 2.5, z0 = -G - .1, z1 = -D + .1, n = 6, m = 5, A = col('#2f6ea6'), B = col('#d9772b'), Y = (x: number, z: number) => g(x, z) + lerp(2.62, 2.42, (z - z0) / (z1 - z0)) - sin(((z - z0) / (z1 - z0)) * PI) * .14 - sin(((x - x0) / (x1 - x0)) * PI) * .07; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const X = (q: number) => lerp(x0, x1, q / m), Z = (q: number) => lerp(z0, z1, q / n), P = (a: number, b: number): P3 => [X(a), Y(X(a), Z(b)), Z(b)]; k.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), i % 2 ? A : j > 3 ? B : A.clone().offsetHSL(0, 0, .03)) } for (const x of [x0, x1]) k.box(x, g(x, -G - 3.4) - .2, -G - 3.4, .09, 2.7, .09, KAYU2) }
    { const spec = sharedModel('sedan'), up = sharedModel('hatch'); for (const [m, x, y, z, a, tz, c] of [[spec, -6.9, .02, -D + 3.6, 1.35, 0, '#8a5b45'], [up, -6.7, 1.24, -D + 3.5, 1.52, .05, '#6d8a86'], [sharedModel('mpv'), 6.7, .02, -D + 3.6, 1.72, 0, '#9a8f7a']] as const) { const Q = M(x, g(x, z) + y, z, a, 0, tz); k.geo(m.paint, Q, col(c)); k.geo(m.trim, Q, DARK) } for (let i = 0; i < 4; i++) this.ban(k, r, 7.6 + (i % 2) * .7, g(7.6, -D + 1.1), -D + 1 + (i > 1 ? .75 : 0), 7 + r.int(0, 3)) }

    /* his hut: four posts, a tin roof, a table and three tyres to sit on */
    { const x0 = -W + .25, x1 = -W + 3.5, z0 = -G + .15, z1 = -G + 3.1, y = g(-W + 1.8, -G + 1.6); for (const [x, z] of [[x0, z1], [x1 - .4, z1] /* not in front of his face */, [x1, z0 + .1]]) { k.box(x, g(x, z) - .2, z, .1, 2.45, .1, KAYU2); tiang(x, z, .08, 2.2) } const roof = (u: number, v: number): P3 => { const x = lerp(x0 - .2, x1 + .35, u), z = lerp(z0, z1 + .5, v); return [x, y + lerp(2.42, 2.12, v) + (((u * 40) | 0) % 2 ? .02 : 0), z] }; for (let i = 0; i < 40; i++) k.quad(roof(i / 40, 0), roof(i / 40, 1), roof((i + 1) / 40, 1), roof((i + 1) / 40, 0), i % 13 < 3 ? SENG[4] : i % 13 < 8 ? SENG[1] : SENG[0], i % 13 < 3 ? SENG[7] : SENG[2])
      const tx = x0 + .85, tz = z0 + .55; k.box(tx, y + .68, tz, 1.3, .05, .66, KAYU); for (const [a, b] of [[-.58, -.26], [.58, -.26], [-.58, .26], [.58, .26]]) k.box(tx + a, y - .1, tz + b, .06, .8, .06, KAYU2); tahan(tx - .65, tx + .65, tz - .33, tz + .33, .74)
      k.box(tx - .38, y + .73, tz - .05, .3, .2, .13, col('#b4372a'), .3); k.box(tx - .38, y + .79, tz + .03, .1, .08, .02, col('#e9e2cf'), .3) /* radio */; const th = new THREE.CylinderGeometry(.055, .06, .26, 10).translate(0, .13, 0); k.geo(th, M(tx + .05, y + .73, tz - .1), col('#2f7d57')); const gl = new THREE.CylinderGeometry(.033, .028, .1, 8).translate(0, .05, 0); k.geo(gl, M(tx + .28, y + .73, tz + .08), col('#6b3d20')); k.box(tx + .48, y + .73, tz - .02, .22, .012, .16, col('#e8e4d6'), -.2)
      { const K = this.kalender(); K.position.set(x0 + .07, y + 1.42, z0 + 1.7); K.rotation.set(0, PI / 2, .03); this.group.add(K) }
      const sx = x1 - .1, sz = z1 - .8; this.kursi.x = sx; this.kursi.z = sz; this.kursi.a = .55; for (let i = 0; i < 3; i++) this.cincin(k, sx, g(sx, sz) + i * .16, sz, .31, i * .7); tiang(sx, sz, .27, .46)
      const lx = (x0 + x1) / 2, lz = (z0 + z1) / 2 + .2; this.lampuDi(lx, y + 2.05, lz); k.box(lx, y + 2.1, lz, .015, .2, .015, DARK) }

    /* doors against the fence, tyres in the corner, one pot of chillies that is doing better than the business */
    for (let i = 0; i < 15; i++) { const c = CAT[(i * 7) % CAT.length], z = -2.6 - (i % 5) * 1.22 - r.range(0, .1), dx = Math.floor(i / 5) * .17; this.daun(k, W - .32 - dx, g(W - .5, z), z, i, c, r.range(.13, .2)) } tahan(W - 1.05, W - .1, -8.4, -1.9, 1.05)
    for (const [x, z, n] of [[W - .55, -G + .55, 8], [W - 1.25, -G + .55, 6], [W - .55, -G + 1.25, 5], [W - 1.95, -G + .5, 4]] as const) { this.ban(k, r, x, g(x, z), z, n); tiang(x, z, .31, n * .16) }
    { const x = -5.75, z = -.75, y = g(x, z); for (const i of [0, 1]) this.cincin(k, x, y + i * .16, z, .32, i, col('#d9d4c6')); tiang(x, z, .31, .34); const leaf = col('#3f7d38'), red = col('#d2321f'); for (let i = 0; i < 16; i++) { const a = i * 2.4, R = .05 + (i % 5) * .045, Y = y + .42 + (i % 6) * .09; k.quad([x + cos(a) * R, Y, z + sin(a) * R], [x + cos(a + .5) * (R + .12), Y + .1, z + sin(a + .5) * (R + .12)], [x + cos(a) * (R + .2), Y + .05, z + sin(a) * (R + .2)], [x + cos(a - .5) * (R + .12), Y + .1, z + sin(a - .5) * (R + .12)], leaf); if (i % 3 === 0) k.box(x + cos(a) * (R + .1), Y - .05, z + sin(a) * (R + .1), .016, .08, .016, red, a, .3) } }
    { const x = 5.75, z = -.75; for (const i of [0, 1]) this.cincin(k, x, g(x, z) + i * .16, z, .32, i, col('#d9d4c6')); tiang(x, z, .31, .34) }
    /* an engine that somebody will come back for, any day now */
    { const x = -W + .95, z = -4.4, y = g(x, z); k.box(x, y, z, .9, .12, .9, KAYU, .1); k.box(x, y + .12, z, .5, .42, .62, col('#55595c'), .2); k.box(x + .02, y + .54, z, .3, .14, .58, col('#7c3b26'), .2); const cy = new THREE.CylinderGeometry(.13, .13, .07, 12).rotateX(PI / 2); k.geo(cy, M(x + .08, y + .34, z + .36, .2), BESI); k.geo(cy, M(x - .14, y + .5, z + .33, .2), KARAT); tahan(x - .48, x + .48, z - .48, z + .48, .62) }
    { const x = -W + .5; for (let i = 0; i < 5; i++) { const g0 = new THREE.CylinderGeometry(.2, .2, .1, 14).rotateZ(PI / 2); k.geo(g0, M(x - .38, g(x, -6) + 1.15 + (i % 2) * .5, -5.7 - i * .3 + (i % 2) * .02), i % 3 ? BESI : SENG[1]); g0.dispose() } }
    const pelat = this.pelat(); pelat.position.set(-W + .09, g(-W, -2.7) + 1.55, -2.9); pelat.rotation.y = PI / 2; this.group.add(pelat)

    /* the board */
    { const x = 7.25, z = -1.55, y = g(x, z), a = -.42; for (const e of [-1, 1]) { const X = x + cos(a) * e * 1.2, Z = z - sin(a) * e * 1.2; k.box(X, g(X, Z) - .3, Z - .05, .1, 3.2, .08, KAYU2, a); tiang(X, Z, .09, 2.8) } tahan(x - 1.3, x + 1.3, z - .06, z + .06, 2.8, a); k.box(x, y + .72, z, 2.72, 2.08, .05, KAYU, a); const [cv, ctx] = HEMAT ? kanvas(512, 390) : kanvas(1024, 780); if (HEMAT) ctx.scale(.5, .5); this.papanC = ctx; this.papanT = new THREE.CanvasTexture(cv); this.papanT.colorSpace = THREE.SRGBColorSpace; this.papanT.anisotropy = 8; lamplit((this.papanM = new THREE.MeshStandardMaterial({ map: this.papanT, roughness: .95, emissive: '#ffffff', emissiveMap: this.papanT, emissiveIntensity: 0 }))); const b = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.95), this.papanM); b.position.set(x + sin(a) * .035, y + 1.76, z + cos(a) * .035); b.rotation.y = a; b.receiveShadow = true; this.group.add(b); this.lampuDi(x + sin(a) * .7, y + 3.02, z + cos(a) * .7); k.box(x, y + 3.06, z, .03, .03, 1.45, DARK, a); k.box(x, y + 2.72, z - .04, .04, .37, .04, DARK, a) }

    /* the ground: trodden earth with old oil in it */
    this.group.add(this.tanah(g, W, D))
    const kulit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .06, side: THREE.DoubleSide }); lamplit(kulit); this.group.add(k.mesh(kulit))
    { const q = new Rakit(); this.seng(q, r, (x, z) => g(x, z) - g(this.gx, -G), this.gx - this.gw - .05, -G - .17, this.gx + this.gw + .1, -G - .17, 2.5, .5); for (const y of [.5, 1.9]) q.box(this.gx, y, -G - .22, this.gw * 2 + .1, .07, .05, KAYU); q.box(this.gx - this.gw, 0, -G - .13, .07, 2.45, .1, KAYU2); this.leaf = new THREE.Group(); this.leaf.add(q.mesh(kulit)); this.leaf.position.y = g(this.gx, -G); this.leaf.userData.dynamic = true; this.group.add(this.leaf) }
    this.bulbs = new THREE.MeshBasicMaterial({ color: '#fff0c8' }); for (let i = 0; i < this.lampu.length; i += 3) { const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), this.bulbs); b.position.set(this.lampu[i], this.lampu[i + 1], this.lampu[i + 2]); this.group.add(b) }

    this.anjingDi.x = -5.1; this.anjingDi.z = -G + 1.25; this.dog = this.anjing(kulit); this.dog.all.position.set(this.anjingDi.x, g(this.anjingDi.x, this.anjingDi.z) + .045, this.anjingDi.z); { const x = this.anjingDi.x, z = this.anjingDi.z, A = .9, m = (u: number, v: number) => g(x + cos(A) * u + sin(A) * v, z - sin(A) * u + cos(A) * v), o = this.dog.all; o.rotation.order = 'YXZ'; o.rotation.set(-Math.atan((m(0, .4) - m(0, -.4)) / .8), A, Math.atan((m(.3, 0) - m(-.3, 0)) / .6)); this.group.add(this.kardus(g, x, z, A)) } this.group.add(this.dog.all)

    this.group.position.set(this.front.x, this.y0, this.front.z); this.group.rotation.y = di.a; this.group.name = 'halaman-penadah'; this.group.updateMatrix() /* it stands still, so nobody else does this */; this.group.updateMatrixWorld(true); this.group.traverse(o => { if (o !== this.leaf && !this.anak(o)) { o.matrixAutoUpdate = false; o.userData.dynamic = true } })
    const outline = (P: [number, number][][], T: [number, number][], B: typeof bulat) => { const at = [0], p: number[] = [], y: number[] = [], R: number[] = []; P.forEach((o, i) => { for (const [x, z] of o) { const q = this.dunia(x, z); p.push(q.x, q.z) } at.push(p.length / 2); y.push(T[i][0] + this.y0, T[i][1] + this.y0); R.push(0) }); for (const [x, z, rad, a, b] of B) { const q = this.dunia(x, z); p.push(q.x, q.z); at.push(p.length / 2); y.push(a + this.y0, b + this.y0); R.push(rad) } let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = min(x0, p[i]); x1 = max(x1, p[i]); z0 = min(z0, p[i + 1]); z1 = max(z1, p[i + 1]) } const box: [number, number, number, number] = [x0 - 1, z0 - 1, x1 + 1, z1 + 1]; return { holds: new Holds({ at: Uint32Array.from(at), p: Float32Array.from(p), y: Float32Array.from(y), r: Float32Array.from(R) }, box[0], box[1]), box } }
    this.tetap = outline(hold, tall, bulat); const yg = g(this.gx, -G); this.pintu = outline([[[this.gx - this.gw - .05, -G - .26], [this.gx + this.gw + .05, -G - .26], [this.gx + this.gw + .05, -G - .08], [this.gx - this.gw - .05, -G - .08]]], [[yg - .5, yg + 2.45]], []); this.papan(this.tulisan, this.kaki)
  }
  private dasar: number[] = []; private cek = 0; private tulisan: readonly Tulisan[] = []; private kaki = 'Yang lain juga mau, tapi harganya nangis.'
  /** Heights all over the yard. */
  private ukur() { const o: number[] = []; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const q = this.dunia((i / 4 - .5) * this.di.w, (-j / 4) * this.di.d); o.push(this.h(q.x, q.z)) } return o }
  /** Is the map under all of it loaded? In the old town it always is. */
  private utuh() { for (const x of [-.5, .5]) for (const z of [0, -1]) { const q = this.dunia(x * this.di.w, z * this.di.d); if (!inTown(q.x, q.z) && !this.region.at(q.x, q.z)) return false } return true }
  private anak(o: THREE.Object3D) { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q === this.leaf || q === this.dog.all) return true; return false }

  /* ---------------- where things are ---------------- */
  /** From the frame of the yard into the world. */
  dunia(x: number, z: number): XZ { return { x: this.front.x + x * this.c + z * this.s, z: this.front.z - x * this.s + z * this.c } }
  /** And back. */
  lokal(x: number, z: number): XZ { const dx = x - this.front.x, dz = z - this.front.z; return { x: dx * this.c - dz * this.s, z: dx * this.s + dz * this.c } }
  /** On the part in front of the gate? `r`: this far away from the edges. */
  dalam(x: number, z: number, r = 0) { const q = this.lokal(x, z); return abs(q.x) < this.di.w / 2 - r && q.z < .6 - r && q.z > -this.G + r * .6 }
  /** Behind the gate. */
  belakang(x: number, z: number) { const q = this.lokal(x, z); return abs(q.x) < this.di.w / 2 && q.z < -this.G + .15 && q.z > -this.di.d }

  /* ---------------- every frame ---------------- */
  update(dt: number, P: XZ, night: number) {
    const d = hypot(P.x - this.di.x, P.z - this.di.z), on = d < 430; if (this.group.visible !== on) this.group.visible = on; const H = this.region.held.more, shut = this.gerbang < .04; if (!H.includes(this.tetap)) H.push(this.tetap); const i = H.indexOf(this.pintu); if (shut && i < 0) H.push(this.pintu); else if (!shut && i >= 0) H.splice(i, 1); if (!on) return; if ((this.cek -= dt) <= 0) { this.cek = .4; if (this.utuh()) { const n = this.ukur(); if (n.some((y, i) => abs(y - this.dasar[i]) > .015)) this.bangun() } }
    this.t += dt; this.leaf.position.x = this.gerbang * (this.gw * 2 - .05); this.malam = night; this.bulbs.color.setRGB(1, .94, .78).multiplyScalar(lerp(.55, 3.2, night)); this.papanM.emissiveIntensity = night * .16; this.sambung()
    if (d < 60 && dt > 0) { const D = this.dog, t = this.t, near = this.minat; this.angkat = lerp(this.angkat, near ? 1 : 0, 1 - Math.exp(-dt * (near ? 3.2 : 1.1))); this.kibas = lerp(this.kibas, near > 1 ? 1 : near ? .25 : 0, 1 - Math.exp(-dt * 2)); D.badan.scale.set(1 + sin(t * 1.9) * .012, 1 + sin(t * 1.9) * .035, 1); const e = smooth(0, 1, this.angkat), L = this.lokal(P.x, P.z), a = Math.atan2(L.x - this.anjingDi.x, L.z - this.anjingDi.z) - D.all.rotation.y; D.kepala.position.y = lerp(.075, .2, e); D.kepala.rotation.set(lerp(.1, -.12, e) + sin(t * 1.9) * .015, clamp(a - PI * 2 * Math.round(a / (PI * 2)), -1.1, 1.1) * e, lerp(.16, 0, e)); D.ekor.rotation.y = .5 + sin(t * 11) * .55 * this.kibas; D.kuping.rotation.z = sin(t * .7) > .985 ? sin(t * 40) * .25 : 0; const s = this.salak > 0 ? sin(clamp(this.salak / .3, 0, 1) * PI) : 0; this.salak -= dt; D.kepala.rotation.x -= s * .55; D.kepala.position.y += s * .05; D.kepala.position.z = .4 + s * .06; D.badan.position.y = s * .015 }
  }
  /** Its two lamps join those of the square they stand in, so they light the ground like every other lamp in the country. */
  private sudah = new WeakSet<object>()
  private sambung() { const S = 250, R = this.region, q = this.dunia(0, -4), k = R.squares.get(`${Math.floor(q.x / S)}_${Math.floor(q.z / S)}`) as { lamps: Float32Array; lite: boolean } | undefined; if (!k || k.lite || this.sudah.has(k)) return; this.sudah.add(k); const o = [...k.lamps]; for (let i = 0; i < this.lampu.length; i += 3) { const w = this.dunia(this.lampu[i], this.lampu[i + 2]); o.push(w.x, this.lampu[i + 1] + this.y0, w.z) } k.lamps = Float32Array.from(o); if (R.lamps) R.lamps.version++ }
  private lampuDi(x: number, y: number, z: number) { this.lampu.push(x, y, z) }

  /** Alarm says something, for once. */
  gonggong() { this.salak = .3; this.angkat = 1 }

  /* ---------------- pieces ---------------- */
  /** Corrugated tin, sheet by sheet: every one a bit higher, a bit rustier and a bit more crooked than the last. */
  private seng(k: Rakit, r: Rng, g: (x: number, z: number) => number, x0: number, z0: number, x1: number, z1: number, t: number, kasar = 1) {
    const L = hypot(x1 - x0, z1 - z0), n = max(1, Math.round(L / .8)), ux = (x1 - x0) / L, uz = (z1 - z0) / L, nx = -uz, nz = ux; let was = -1
    for (let i = 0; i < n; i++) {
      let c = r.int(0, SENG.length - 1); if (c === was) c = (c + 3) % SENG.length; was = c; const base = SENG[c].clone().multiplyScalar(r.range(.86, 1.08)), rust = KARAT.clone().lerp(base, r.range(.1, .5)), top = t + r.range(-.09, .07) * kasar, lean = r.range(-.02, .02) * kasar, off = (i % 2) * .018, a = (i / n) * L - .03, b = ((i + 1) / n) * L + .03, RIB = 10, Y = [0, r.range(.18, .5), t * r.range(.62, .85), top]
      const P = (q: number, e: number): P3 => { const s = lerp(a, b, q / RIB) + (Y[e] - t / 2) * lean, d = off + (q % 2 ? .034 : 0), x = x0 + ux * s + nx * d, z = z0 + uz * s + nz * d; return [x, g(x0 + ux * s, z0 + uz * s) - (e ? 0 : .12) + Y[e], z] }, C = [rust, base.clone().lerp(rust, .35), base, base.clone().multiplyScalar(1.06)]
      for (let q = 0; q < RIB; q++) for (let e = 0; e < 3; e++) k.quad(P(q, e), P(q + 1, e), P(q + 1, e + 1), P(q, e + 1), C[e], C[e + 1])
      if (i % 3 === 0 && t > 2) { const p = P(0, 0); k.box(p[0] - nx * .07, p[1], p[2] - nz * .07, .08, top - .1, .08, KAYU2, Math.atan2(ux, uz)) }
    }
    if (t > 2) for (const y of [.55, 1.75]) { const m = max(1, Math.round(L / 3)); for (let i = 0; i < m; i++) { const u = (i + .5) / m, X = lerp(x0, x1, u) - nx * .05, Z = lerp(z0, z1, u) - nz * .05; k.box(X, g(X, Z) + y, Z, L / m + .06, .06, .035, KAYU, Math.atan2(-uz, ux)) } }
  }
  /** One tyre lying down. */
  private cincin(k: Rakit, x: number, y: number, z: number, R: number, a = 0, c = KARET) { const t = new THREE.TorusGeometry(R - .085, .085, 6, 14).rotateX(PI / 2).scale(1, .95, 1); k.geo(t, M(x, y + .08, z, a), c); t.dispose() }
  private ban(k: Rakit, r: Rng, x: number, y: number, z: number, n: number) { for (let i = 0; i < n; i++) this.cincin(k, x + r.range(-.035, .035), y + i * .158, z + r.range(-.035, .035), r.range(.29, .32), r.range(0, 1)) }
  /** A car door on its lower edge, leaning against the fence: panel, window frame, handle. */
  private daun(k: Rakit, x: number, y: number, z: number, i: number, c: THREE.Color, tilt: number) {
    const m = M(x, y + .01, z, PI / 2 + (i % 3 - 1) * .05, -tilt, 0), w = .5, V = (u: number, v: number, d: number): P3 => { const q = new THREE.Vector3(u, v, d).applyMatrix4(m); return [q.x, q.y, q.z] }, dark = c.clone().multiplyScalar(.55), front = i % 2 ? 1 : -1, P = (a: number, b: number, d0: number, d1: number, u0: number, u1: number, q: THREE.Color) => { k.quad(V(u0, a, d1), V(u1, a, d1), V(u1, b, d1), V(u0, b, d1), q); k.quad(V(u1, a, d0), V(u0, a, d0), V(u0, b, d0), V(u1, b, d0), dark); k.quad(V(u0, b, d0), V(u0, b, d1), V(u1, b, d1), V(u1, b, d0), dark); k.quad(V(u1, a, d0), V(u1, a, d1), V(u1, b, d1), V(u1, b, d0), dark); k.quad(V(u0, a, d1), V(u0, a, d0), V(u0, b, d0), V(u0, b, d1), dark) }
    P(0, .62, -.04, .04, -w, w, c); P(.62, 1.02, -.02, .02, w * front - .06 * front - .03, w * front - .06 * front + .03, dark); k.quad(V(-w * front + .02 * front, .62, .02), V(-w * front + .1 * front, .62, .02), V(.12 * front, 1.02, .02), V(.04 * front, 1.02, .02), dark); P(.98, 1.03, -.02, .02, min(.05 * front, w * front - .04 * front), max(.05 * front, w * front - .04 * front), dark); P(.47, .51, .04, .065, -w * front * .55 - .08, -w * front * .55 + .08, i % 4 ? DARK : BESI)
  }
  /** The dog. It is called Alarm, and nobody has heard it yet. */
  private anjing(mat: THREE.Material) {
    const all = new THREE.Group(), kulit = col('#b98652'), putih = col('#e9dcc3'), moncong = col('#6b4a31'), part = (f: (k: Rakit) => void) => { const k = new Rakit(), o = new THREE.Group(); f(k); const m = k.mesh(mat), g = m.geometry; g.computeVertexNormals(); o.add(m); return o }, bola = (k: Rakit, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: THREE.Color, a = 0) => { const s = new THREE.IcosahedronGeometry(1, 2).scale(sx, sy, sz); k.geo(s, M(x, y, z, a), c); s.dispose() }

    const badan = part(k => { bola(k, 0, .14, -.02, .15, .125, .34, kulit, .12); bola(k, .02, .13, .22, .135, .115, .17, kulit); bola(k, .11, .1, -.24, .1, .1, .17, kulit, .5); bola(k, .03, .07, .3, .09, .06, .1, putih); bola(k, .2, .035, -.12, .04, .03, .15, kulit, .25); bola(k, .17, .03, .06, .035, .028, .06, putih, .2) }); all.add(badan)
    all.add(part(k => { for (const e of [-1, 1]) { bola(k, e * .075, .035, .42, .036, .032, .17, kulit, e * .1); bola(k, e * .09, .03, .57, .038, .027, .05, putih) } }))
    const kepala = new THREE.Group(); kepala.add(part(k => { bola(k, 0, .06, .02, .088, .08, .1, kulit); bola(k, 0, .035, .12, .046, .042, .085, putih); bola(k, 0, .045, .195, .02, .017, .015, col('#17120f')); bola(k, 0, .075, .09, .03, .03, .05, moncong); for (const e of [-1, 1]) { bola(k, e * .043, .085, .096, .011, .013, .007, col('#120d0a')); k.tri([e * .085, .1, .0], [e * .035, .125, -.01], [e * .1, .02, .035], moncong); k.tri([e * .085, .1, .0], [e * .1, .02, .035], [e * .07, .06, -.04], moncong) } })); kepala.position.set(0, .075, .4); const kuping = part(k => { k.tri([.03, .12, -.02], [.085, .13, 0], [.07, .19, .0], moncong) }); kepala.add(kuping); all.add(kepala)
    const ekor = new THREE.Group(); ekor.add(part(k => { for (let i = 0; i < 6; i++) bola(k, i * .012 * i * .35, .0 + (i > 3 ? (i - 3) * .012 : 0), -.05 - i * .055, .026 - i * .0025, .026 - i * .0025, .045, i > 4 ? putih : kulit) })); ekor.position.set(0, .06, -.33); all.add(ekor); all.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true }); return { all, badan, kepala, ekor, kuping }
  }
  /** Earth and oil, thin over the ground that is there, and out to the edge of the road. */
  private tanah(g: (x: number, z: number) => number, W: number, D: number) {
    let out = 0; for (let e = 0; e < 9; e += .25) { const q = this.dunia(0, e); if (this.region.road(q.x, q.z).d < .05) { out = e; break } } const Z1 = out, w = W + .5, nx = 42, nz = 40, p: number[] = [], uv: number[] = [], ix: number[] = []
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(-w, w, i / nx), z = lerp(-D - .4, Z1, j / nz), q = this.dunia(x, z), onto = this.region.road(q.x, q.z).d < .02; p.push(x, g(x, z) + (onto ? .012 : .03), z); uv.push(i / nx, j / nz); if (i < nx && j < nz) { const a = j * (nx + 1) + i; ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) } }
    const [cv, c] = kanvas(1024, 1024), r = new Rng(9), X = (x: number) => ((x + w) / (2 * w)) * 1024, Y = (z: number) => (1 - (z + D + .4) / (Z1 + D + .4)) * 1024; c.fillStyle = '#8f7450'; c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 2600; i++) { c.globalAlpha = r.range(.05, .2); c.fillStyle = r.pick(['#6f5636', '#a88c64', '#7b6242', '#b59b74', '#5f4a30']); c.beginPath(); c.ellipse(r.range(0, 1024), r.range(0, 1024), r.range(4, 46), r.range(3, 22), r.range(0, 3), 0, 7); c.fill() } c.globalAlpha = .55; for (let i = 0; i < 2400; i++) { c.fillStyle = r.pick(['#c2b497', '#6a5a44', '#9c8f7a', '#4e4335']); c.fillRect(r.range(0, 1024), r.range(0, 1024), r.range(1.5, 4), r.range(1.5, 4)) }
    c.lineCap = 'round'; for (const [x0, x1, b] of [[-1.2, -.85, -4.6], [.5, .75, -4.6], [2.6, -.7, 3], [4.1, .8, 3]]) for (let q = 0; q < 2; q++) { c.globalAlpha = .2; c.strokeStyle = '#4d3c27'; c.lineWidth = 13 + q * 5; c.beginPath(); c.moveTo(X(x0), Y(Z1)); c.bezierCurveTo(X(x0 + b * .1), Y(-3), X(x1), Y(-6), X(x1), Y(-this.G - 4)); c.stroke() }
    for (const [x, z, s] of [[.3, -5.4, 1.1], [-.5, -6.3, .6], [1.4, -4.2, .45], [-3.6, -4.8, .55], [4.6, -6.8, .7], [.2, -this.G - 3, .8], [6.4, -4.4, .35]]) for (let i = 0; i < 7; i++) { const X0 = X(x + r.range(-.45, .45) * s), Y0 = Y(z + r.range(-.45, .45) * s), R = s * r.range(14, 34), q = c.createRadialGradient(X0, Y0, 0, X0, Y0, R); q.addColorStop(0, '#33281cb0'); q.addColorStop(.6, '#33281c70'); q.addColorStop(1, '#33281c00'); c.globalAlpha = .3; c.fillStyle = q; c.fillRect(X0 - R, Y0 - R, R * 2, R * 2) }
    // the edges crumble away into the grass
    c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { const e = r.int(0, 2), t = r.range(0, 1024), d = r.range(-4, 16), x = e === 0 ? d : e === 1 ? 1024 - d : t, y = e === 2 ? 1024 - d : t; c.globalAlpha = r.range(.25, .8); c.beginPath(); c.ellipse(x, y, r.range(3, 13), r.range(3, 12), 0, 0, 7); c.fill() } { const y1 = Y(-.05), ramp = (x0: number, x1: number, y: number, h: number) => { const q = c.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, '#000'); q.addColorStop(.55, '#000'); q.addColorStop(1, '#0000'); c.fillStyle = q; c.fillRect(min(x0, x1), y, abs(x1 - x0), h) }; c.globalAlpha = 1; for (let i = 0; i < 26; i++) { const y = (y1 * i) / 26, k = r.range(-7, 7); ramp(0, X(-5.1) + k + (1 - i / 26) * -4, y, y1 / 26 + 1); ramp(1024, X(5.1) + k + (1 - i / 26) * 4, y, y1 / 26 + 1) } const q = c.createLinearGradient(0, 0, 0, y1); q.addColorStop(0, '#000b'); q.addColorStop(1, '#0000'); c.fillStyle = q; c.fillRect(0, 0, 1024, y1) }
    const T = new THREE.CanvasTexture(cv); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; T.flipY = false; hematGambar(T); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i]; G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(ix); G.computeVertexNormals(); const mat = new THREE.MeshStandardMaterial({ map: T, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); lamplit(mat); const m = new THREE.Mesh(G, mat); m.receiveShadow = true; m.renderOrder = 1; return m
  }

  /* ---------------- what is written ---------------- */
  private gambar(w: number, h: number, W: number, H: number, f: (c: CanvasRenderingContext2D) => void) { const [cv, c] = kanvas(W, H); f(c); const t = hematGambar(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .85, transparent: false, side: THREE.DoubleSide }); lamplit(m); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.castShadow = true; return o }
  private papanNama() {
    return this.gambar(4.7, .86, 1410, 258, c => { const r = new Rng(3), g = c.createLinearGradient(0, 0, 0, 258); g.addColorStop(0, '#e3cf97'); g.addColorStop(1, '#cdb077'); c.fillStyle = g; c.fillRect(0, 0, 1410, 258); for (let x = 0; x < 1410; x += 22) { c.fillStyle = x % 44 ? '#0000000d' : '#ffffff12'; c.fillRect(x, 0, 11, 258) } c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 142px "Trebuchet MS",Verdana,sans-serif'; c.fillStyle = '#4a2a1a'; c.fillText('BARANG NEMU', 711, 96); c.fillStyle = '#b32d1f'; c.fillText('BARANG NEMU', 705, 90); c.font = '700 45px "Trebuchet MS",Verdana,sans-serif'; c.fillStyle = '#2f3d38'; c.fillText('Terima besi tua dan motor muda. Surat menyusul, entah kapan.', 705, 205); for (let i = 0; i < 90; i++) { c.globalAlpha = r.range(.06, .3); c.fillStyle = '#7a3f22'; const x = r.range(0, 1410), e = r.chance(.6); c.fillRect(x, e ? 0 : r.range(60, 240), r.range(2, 9), r.range(10, 70)) } })
  }
  /** His bed: one side of a box, flat on the ground as it slopes. The earth is drawn a bit towards the eye, so this has to be too. */
  private kardus(g: (x: number, z: number) => number, x: number, z: number, a: number) {
    const o = this.gambar(1.3, 1.12, 650, 560, c => { const r = new Rng(5); c.fillStyle = '#b58d5c'; c.fillRect(0, 0, 650, 560); for (let i = 0; i < 650; i += 9) { c.fillStyle = i % 18 ? '#00000008' : '#ffffff0a'; c.fillRect(i, 0, 5, 560) } c.fillStyle = '#7a5a36'; c.fillRect(0, 62, 650, 3); c.fillRect(0, 498, 650, 3); c.fillStyle = '#5a2c1c'; c.font = '900 62px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(325, 440); c.fillText('JANGAN DIBANTING', 0, 0, 590); c.restore(); for (let i = 0; i < 40; i++) { c.globalAlpha = r.range(.04, .14); c.fillStyle = '#4a3018'; c.beginPath(); c.ellipse(r.range(0, 650), r.range(0, 560), r.range(8, 60), r.range(6, 34), r.range(0, 3), 0, 7); c.fill() } })
    const N = 6, G = new THREE.PlaneGeometry(1.3, 1.12, N, N).rotateX(-PI / 2), P = G.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = P.getZ(i), X = x + cos(a) * u + sin(a) * v, Z = z - sin(a) * u + cos(a) * v, sudut = u < -.6 && v > .5 ? .05 : 0; P.setXYZ(i, X, g(X, Z) + .045 + sudut, Z) } G.computeVertexNormals(); o.geometry.dispose(); o.geometry = G; const m = o.material as THREE.MeshStandardMaterial; m.polygonOffset = true; m.polygonOffsetFactor = -5; m.polygonOffsetUnits = -5; o.castShadow = false; o.receiveShadow = true; return o
  }
  /** Last year's calendar. The days are the same, he says. */
  private kalender() {
    return this.gambar(.44, .62, 440, 620, c => {
      c.fillStyle = '#f2ead6'; c.fillRect(0, 0, 440, 620); c.fillStyle = '#b4372a'; c.fillRect(0, 0, 440, 150); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff6df'; c.font = '900 84px "Trebuchet MS",sans-serif'; c.fillText('2025', 220, 58); c.font = '700 30px "Trebuchet MS",sans-serif'; c.fillText('masih bisa dipakai', 220, 122)
      c.font = '700 34px "Trebuchet MS",sans-serif'; for (let d = 1; d <= 31; d++) { const i = d, x = 40 + (i % 7) * 60, y = 196 + Math.floor(i / 7) * 62; c.fillStyle = i % 7 ? '#2b2e33' : '#b4372a'; c.fillText(String(d), x, y); if (d < 17) { c.strokeStyle = '#2f5d8a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 20, y + 15); c.lineTo(x + 20, y - 15); c.stroke() } if (d === 25) { c.strokeStyle = '#d8432f'; c.lineWidth = 6; c.beginPath(); c.ellipse(x, y, 29, 25, .1, 0, 7); c.stroke() } }
      c.fillStyle = '#d8432f'; c.font = `700 34px ${kapur}`; c.save(); c.translate(224, 572); c.rotate(-.03); c.fillText('tgl 25: bayar utang (besok)', 0, 0, 400); c.restore(); c.fillStyle = '#3a3c40'; c.fillRect(204, 2, 32, 10)
    })
  }
  private pelat() { return this.gambar(2.1, .5, 840, 200, c => { c.fillStyle = '#5b4630'; c.fillRect(0, 0, 840, 200); const r = new Rng(12); ['K 4 BUR', 'B 3 KAS', 'L 0 LOS', 'N 6 ACIR', 'S 4 BAR', 'P 4 SRAH'].forEach((t, i) => { c.save(); c.translate(145 + (i % 3) * 275, 52 + Math.floor(i / 3) * 96); c.rotate(r.range(-.05, .05)); const old = i % 2; c.fillStyle = old ? '#17181a' : '#f1efe8'; c.fillRect(-122, -38, 244, 76); c.strokeStyle = old ? '#f1efe8' : '#17181a'; c.lineWidth = 3; c.strokeRect(-117, -33, 234, 66); c.fillStyle = c.strokeStyle; c.font = '700 44px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 2); c.restore() }) }) }
  /** The board in chalk. What somebody has brought is crossed out. */
  papan(L: readonly Tulisan[], kaki = 'Yang lain juga mau, tapi harganya nangis.') {
    this.tulisan = L; this.kaki = kaki; const c = this.papanC, r = new Rng(L.length ? L[0].besar.length * 31 + L[0].kecil.length : 5), W = 1024, H = 780, chalk = '#f4f1e7'; c.globalAlpha = 1; c.fillStyle = '#22312c'; c.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) { c.globalAlpha = r.range(.02, .07); c.fillStyle = '#dfe6dd'; c.beginPath(); c.ellipse(r.range(0, W), r.range(0, H), r.range(60, 220), r.range(14, 60), r.range(-.4, .4), 0, 7); c.fill() }
    c.globalAlpha = .96; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#ffd98a'; c.font = `700 74px ${kapur}`; c.save(); c.translate(52, 92); c.rotate(-.012); c.fillText('DICARI HARI INI', 0, 0); c.restore(); c.strokeStyle = '#ffd98a'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(50, 112); c.quadraticCurveTo(400, 126, 760, 108); c.stroke()
    L.forEach((l, i) => { const y = 226 + i * 176; c.fillStyle = l.khusus ? '#ffb8a0' : chalk; let f = 116; do c.font = `700 ${f}px ${kapur}`; while (c.measureText(l.besar).width > 780 && (f *= .95) > 40); c.save(); c.translate(96, y); c.rotate(r.range(-.014, .014)); c.fillText(l.besar, 0, 0); const w = c.measureText(l.besar).width; f = 50; do c.font = `400 ${f}px ${kapur}`; while (c.measureText(l.kecil).width > 880 && (f *= .95) > 22); c.fillStyle = '#cfd8cf'; c.fillText(l.kecil, 6, 58); c.restore(); c.fillStyle = c.strokeStyle = chalk; c.beginPath(); c.arc(56, y - 36, 11, 0, 7); c.fill()
      if (l.dapat) { c.strokeStyle = '#ff9c86'; c.lineWidth = 11; for (const e of [-1, 1]) { c.beginPath(); c.moveTo(80, y - 36 + e * 13); c.bezierCurveTo(300, y - 62 + e * 8, 520, y - 10 - e * 8, 110 + w, y - 42 + e * 10); c.stroke() } c.font = `700 46px ${kapur}`; c.fillStyle = '#ff9c86'; c.save(); c.translate(min(880, 140 + w), y - 40); c.rotate(-.2); c.fillText('dapat', 0, 0); c.restore() } })
    c.fillStyle = '#b9c4bb'; c.font = `400 34px ${kapur}`; c.globalAlpha = .85; c.fillText(kaki, 52, 752); c.globalAlpha = .16; c.fillStyle = '#22312c'; for (let i = 0; i < 5200; i++) c.fillRect(r.range(0, W), r.range(0, H), r.range(1, 5), r.range(1, 2.4)); c.globalAlpha = 1; this.papanT.needsUpdate = true
  }
}
