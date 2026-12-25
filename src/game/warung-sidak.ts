import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { patch as lamplit } from '../nightlight'
import { lot } from '../region/patokan-batu-alat.ts'
import { paintSigns } from '../region/house-signs.ts'
import { type DenahSidak, KURSI, type Lubang, denahSidak } from '../region/sidak-denah.ts'
import { type Fr } from '../region/pen.ts'
import { clamp } from '../util'
import type { Daun, Dish, Front, Stall } from './shops'
import type { Spot, XZ } from './types'

/* ------------------------------------------------------------------ *
 *  WARUNG SIDAK, OPEN FROM SIX TO FIVE. A shop like all the others    *
 *  (life.ts runs it), only that one walks into this one: tables in a  *
 *  hall, Bu Ipa at the till, and real doors that stand open all day   *
 *  and are shut at five. Where everything stands comes from the plot  *
 *  itself, so the shop moves with the building when the map is made   *
 *  anew.                                                              *
 * ------------------------------------------------------------------ */
const PETAK = '1_3', ID = 's-warung-sidak', { sin, cos, hypot, PI, min, max } = Math
const dish = (name: string, price: number, t: number, drink = false): Dish => ({ name, price, here: true, t, drink })
/** The same prices as on the wall. It has all been cooked since five in the morning, so a plate is quick. */
const MENU = [dish('Rawon', 20000, 5), dish('Soto daging', 20000, 5), dish('Nasi campur', 22000, 5), dish('Krengsengan', 22000, 5), dish('Teh anget', 4000, 3, true), dish('Es teh', 5000, 3, true)]
/** Breakfast and lunch are full, the hours between are not empty. */
const RAMAI = { peaks: [[7.2, 1.4, .5], [12.3, 1.4, .55]] as [number, number, number][], base: .52, weekend: 1.1, most: 7 }
/** Seconds one leaf needs, and how far it stands open. */
const AYUN = 1.1, BUKA = 1.53, KAYU = '#3a2015', KAYU2 = '#4a2a1c'

type Plot = { id: string; p: [number, number][]; y: number; door: [number, number] }
/** Reads the plot and makes the shop. Null on maps that do not have it. `there`: is the building drawn? */
export async function warungSidak(root: string, scene: THREE.Object3D, there: () => boolean): Promise<(Stall & { daun: PintuSidak }) | null> {
  const q = await fetch(`${root}${PETAK}.json`).then(r => (r.ok ? r.json() : null)).then((s: { plots?: Plot[] } | null) => s?.plots?.find(e => e.id === ID)).catch(() => null); if (!q) return null
  const l = lot({} as never, { p: q.p, way: q.door, H: () => q.y, name: '' } as never), N = denahSidak(l.h, l.D), E = l.O.sub(0, N.y, 0), P = (u: number, d: number, turn = 0): Spot => ({ x: E.x(u, d), z: E.z(u, d), a: E.a + turn }), { p, kasir, d0 } = N.konter, dW = N.dW, line = p - .28
  const keeper = P((p + kasir) / 2 + .02, d0 - .4), serve = P(line, dW - 1.3), to = (a: XZ, b: XZ) => Math.atan2(b.x - a.x, b.z - a.z); keeper.a = to(keeper, serve); serve.a = to(serve, keeper)
  return {
    id: ID, name: 'Warung Sidak', kind: 'warung', trade: 'nasi', open: [6, 17], boss: { name: 'Bu Ipa', female: true, old: false }, menu: MENU.map(m => ({ ...m })), ramai: RAMAI, siap: there, keeper, serve, /* out through the right half of the door; the left half stays free */ queue: [0, 1, 2].map(i => P(line, dW - .52 + i * .78, PI)),
    door: P(N.pintu.u0 + .75, dW + 1.3), seats: N.kursi.map(k => ({ ...P(k.u, k.d, k.turn), y: KURSI.y })), solid: N.meja.flatMap(m => [...new Set(N.kursi.filter(k => k.meja === m).map(k => k.u))].map(u => { const s = P(u, m.d); return { x: s.x, z: s.z, r: .34, top: KURSI.meja } })),
    shelter: [P(N.b2 + .8, dW + 1.2), P(N.b2 + 1.6, dW + 1.2)], /* round the till and out of the door */ out: [P(p - .75, d0 - .3), P(N.pintu.u0 + .85, dW - .8), P(N.pintu.u0 + .75, dW + 1.1)], daun: new PintuSidak(scene, E, N),
  }
}

const warna = (g: THREE.BufferGeometry, c: string) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
const kotak = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => warna(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c)
/** One leaf: hinge at 0, `s` 1 to the right and -1 to the left, `w` wide. */
type Leaf = { g: THREE.Group; x: number; z: number; s: 1 | -1; w: number }
type Pintu = { o: Lubang; leaves: Leaf[]; x: number; z: number; /** 0 open, 1 shut */ roll: number }
/** The two doors and the sign beside them. */
export class PintuSidak implements Daun {
  readonly front: Front; readonly luar: Spot; readonly muka: Spot; private doors: Pintu[] = []; private board: THREE.Mesh; private tex: THREE.CanvasTexture; private group = new THREE.Group(); private buka = true
  constructor(scene: THREE.Object3D, private E: Fr, private N: DenahSidak) {
    const o = N.pintu, m = (o.u0 + o.u1) / 2; this.front = { x: E.x(m, o.d), z: E.z(m, o.d), a: E.a, w: o.u1 - o.u0, top: o.top, y: E.oy }; this.luar = { x: E.x(m, o.d + 1.5), z: E.z(m, o.d + 1.5), a: E.a + PI }; this.muka = { x: E.x(m + .12, o.d + .5), z: E.z(m + .12, o.d + .5), a: E.a + PI }
    const kayu = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), kaca = new THREE.MeshStandardMaterial({ color: '#8fa3a4', roughness: .16, metalness: .1, transparent: true, opacity: .42, depthWrite: false }); lamplit(kayu); lamplit(kaca)
    const leaf = (hole: Lubang, u: number, w: number, s: 1 | -1, glass: boolean): Leaf => {
      const g = new THREE.Group(), H = hole.top - .015, b = (a: number, e: number, y0: number, y1: number, z: number, c: string) => kotak(min(a * s, e * s), max(a * s, e * s), y0, y1, -z, z, c), W = w - .008
      const parts = glass ? [b(0, .13, .015, H, .025, KAYU2), b(W - .13, W, .015, H, .025, KAYU2), b(.13, W - .13, .015, .16, .025, KAYU2), b(.13, W - .13, .16, .74, .014, KAYU), b(.13, W - .13, .74, .9, .025, KAYU2), b(.13, W - .13, H - .14, H, .025, KAYU2), b(.13, W - .13, 1.4, 1.44, .02, KAYU2)] : [...Array.from({ length: 5 }, (_, i) => b((W * i) / 5 + .004, (W * (i + 1)) / 5 - .004, .015, H, .018, i % 2 ? KAYU2 : KAYU)), b(.05, W - .05, .3, .42, .03, KAYU2), b(.05, W - .05, 1.6, 1.72, .03, KAYU2)]
      parts.push(b(W - .085, W - .05, .98, 1.16, .05, '#b99a52')); const k = new THREE.Mesh(mergeGeometries(parts), kayu); k.castShadow = k.receiveShadow = true; k.userData.dynamic = true; g.add(k)
      if (glass) { const q = new THREE.Mesh(b(.13, W - .13, .9, H - .14, .006, '#ffffff'), kaca); q.userData.dynamic = true; g.add(q) } g.position.set(E.x(u, hole.d), E.oy, E.z(u, hole.d)); g.userData.dynamic = true; this.group.add(g); return { g, x: g.position.x, z: g.position.z, s, w }
    }
    const pintu = (q: Lubang, two: boolean) => { const w = q.u1 - q.u0, c = (q.u0 + q.u1) / 2; this.doors.push({ o: q, leaves: two ? [leaf(q, q.u0, w / 2, 1, true), leaf(q, q.u1, w / 2, -1, true)] : [leaf(q, q.u1, w, -1, false)], x: E.x(c, q.d), z: E.z(c, q.d), roll: 0 }) }; pintu(o, true); pintu(N.belakang, false)
    // one picture with both words, the lower half is moved in when the shop is shut
    const B = N.papan, w = 256, h = 84, cv = document.createElement('canvas'); cv.width = w; cv.height = h * 2; paintSigns(cv.getContext('2d')!, [{ text: 'BUKA', y: 0, bg: '#f3ead6', fg: '#a3341c' }, { text: 'TUTUP', y: h, bg: '#5a2a1c', fg: '#f3ead6' }].map(b => ({ ...b, x: 0, w, h, wide: w, sub: '', style: 'papan' as const }))); this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.tex.repeat.y = .5; this.tex.offset.y = .5
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: .8 }), edge = new THREE.MeshStandardMaterial({ color: KAYU, roughness: .8 }); lamplit(mat); lamplit(edge); this.board = new THREE.Mesh(new THREE.BoxGeometry(B.u1 - B.u0, B.y1 - B.y0, .025), [edge, edge, edge, edge, mat, edge]); this.board.position.set(E.x((B.u0 + B.u1) / 2, B.d + .02), E.oy + (B.y0 + B.y1) / 2, E.z((B.u0 + B.u1) / 2, B.d + .02)); this.board.rotation.y = E.a; this.board.userData.dynamic = true; this.group.add(this.board)
    this.group.visible = false; this.group.userData.dynamic = true; scene.add(this.group); for (const d of this.doors) this.turn(d)
  }
  private turn(d: Pintu) { const e = d.roll * d.roll * (3 - 2 * d.roll); for (const l of d.leaves) l.g.rotation.y = this.E.a - l.s * BUKA * (1 - e) }
  /** Between the four walls, the kitchen included. */
  inside(p: XZ) { const [u, d] = this.E.back(p.x, p.z), N = this.N; return u > N.wl && u < N.wr && d > N.dK && d < N.pintu.d }
  /** The same with the terrace in front. */
  porch(p: XZ) { const [u, d] = this.E.back(p.x, p.z), N = this.N; return u > N.wl && u < N.wr && d > N.dK && d < N.dF + .2 }
  hide() { this.group.visible = false }
  update(dt: number, want: 0 | 1 | 2, n: number, X: ArrayLike<number>, Z: ArrayLike<number>, snap: boolean, open: boolean): number {
    this.group.visible = true; if (open !== this.buka) { this.buka = open; this.tex.offset.y = open ? .5 : 0 }
    let someone = false; if (want === 2) for (let i = 0; i < n && !someone; i++) someone = this.inside({ x: X[i], z: Z[i] })
    this.doors.forEach((D, j) => {
      let to = want ? 1 : 0, hold = false; if (want) for (let i = 0; i < n; i++) { const [u, d] = this.E.back(X[i], Z[i]), e = d - D.o.d, side = j ? e : -e /* metres into the house */, c = (D.o.u0 + D.o.u1) / 2; if (side > 0 && this.inside({ x: X[i], z: Z[i] }) && hypot(u - c, e) < 3) to = 0 /* nobody is locked in: it opens for whoever comes up to it from inside */; if (Math.abs(u - c) < (D.o.u1 - D.o.u0) / 2 + .15 && e > -.4 && e < (D.o.u1 - D.o.u0) / D.leaves.length + .3) hold = true /* somebody stands where the leaves go */ } if (someone) to = 0
      const was = D.roll; if (snap) D.roll = to; else if (!(to && hold)) D.roll = clamp(D.roll + (to ? dt : -dt) / AYUN); if (D.roll !== was) this.turn(D)
    }); return this.doors[0].roll
  }
  /** Pushes a round body out of the leaves unless they stand open. `over`: what feet get over. */
  collide(p: XZ, r: number, over = -Infinity): boolean {
    let hit = false; if (!this.group.visible) return hit; for (const D of this.doors) { if (D.roll < .03 || Math.abs(p.x - D.x) > 2.4 + r || Math.abs(p.z - D.z) > 2.4 + r || over > this.E.oy + D.o.top) continue
      for (const l of D.leaves) { const a = l.g.rotation.y, ux = cos(a) * l.s, uz = -sin(a) * l.s, dx = p.x - l.x, dz = p.z - l.z, t = clamp(dx * ux + dz * uz, 0, l.w), ex = dx - ux * t, ez = dz - uz * t, q = hypot(ex, ez), m = r + .04; if (q >= m) continue; const k = q > 1e-4 ? (m - q) / q : 0; p.x += k ? ex * k : sin(this.E.a) * m; p.z += k ? ez * k : cos(this.E.a) * m; hit = true } } return hit
  }
}
