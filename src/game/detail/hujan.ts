import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Rng, clamp, lerp, smooth, v3 } from '../../util'
import { morePoses } from '../poses'
import type { PoseName } from '../poses'
import type { Actor as Cast } from '../../cast'
import type { Person } from '../../people'
import { SQUARE } from '../../region/land'
import type { Stall } from '../shops'
import type { Actor, XZ } from '../types'
import { AKU, Orang, UP, wrap } from './alas'
import type { Bunyi, Gerak, Jalur, Mulut, Tuan, Warga } from './alas'
import { bebas } from './bersama'
/* ------------------------------------------------------------------ *
 *  RAIN: people run to the nearest eaves and wait there in a row,     *
 *  some open an umbrella, some put a plastic bag on their head,       *
 *  keepers let a tarpaulin down. When it stops they come out one by   *
 *  one and look at the sky. Dry places are found by looking up:       *
 *  a roof overhead, a wall behind, open sky a few steps ahead.        *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min, max, PI, atan2, floor } = Math
const KATA = {
  tanda: ['Kok peteng, yo.', 'Netes, ta?', 'Kena hidungku. Burung apa udan?', 'Mendung tok, paling.', 'Bau tanah. Sebentar lagi, iki.'],
  kaget: ['Lho, udan!', 'Waduh, deres!', 'Jemuranku!', 'Barusan njemur, lho.', 'Lari, lari!'],
  neduh: ['Nunut ngeyup, ya.', 'Ramalannya cerah, padahal.', 'Ngenteni terang sik.', 'Sepatuku baru, je.', 'Kalau nunggu reda, bisa sampai isya.', 'Untung nggak jadi nyuci motor.', 'Udan kok nggak pamit.', 'Payungku di rumah. Aman, kering.'],
  geser: ['Monggo, Mas, masih muat.', 'Sini, Mas. Geser dikit, Bu.', 'Masuk, Mas, nanti masuk angin.'],
  gerimis: ['Tinggal gerimis. Budal!', 'Ayo, selak udan maneh.', 'Wis, gerimis tok.', 'Segini aja kok takut.'], terang: ['Wis terang.', 'Lho, wis mandek.', 'Alhamdulillah, terang.'],
  nekat: ['Banyu tok, kok. Nggak luntur.', 'Wis kadung teles.', 'Sekalian mandi.'],
  kresek: ['Sing penting rambute.', 'Ini helm serbaguna.', 'Lima ratus rupiah, kering.'],
}
/* ---- movements ---- */
morePoses({
  lihatLangit: { loop: true, in: .3, calm: .3, k: [[0, { sp: -3, cp: -5, np: -25 }], [.9, { ny: 9, np: -28 }], [1.8, { ny: -6, np: -24 }], [2.6, {}]] },
  tutupKepala: { loop: true, in: .2, calm: .7, k: [[0, { cp: 5, np: 9, iR: 1, xR: .05, yR: 1.8, zR: .13, fxR: -1, fyR: .12, fzR: .25, bxR: 0, byR: -1, bzR: 0, gR: 12, pR: 46, uR: 4 }], [.5, { yR: 1.82 }], [1, {}]] },
  tutupDua: { loop: true, in: .2, calm: .7, k: [[0, { cp: 7, np: 11, i: 1, x: .07, y: 1.79, z: .13, fx: -1, fy: .15, fz: .2, bx: 0, by: -1, bz: 0, g: 14, p: 48, u: 4 }], [.5, { y: 1.81 }], [1, {}]] },
  kibasAir: { in: .25, calm: .4, k: [[0, { sp: 4, cp: 5, np: 14, ny: 14, iR: 1, xR: -.2, yR: 1.33, zR: .1, fxR: -.5, fyR: -.5, fzR: .4, bxR: -.6, byR: 0, bzR: -.8, gR: 14 }], [.28, { yR: 1.04, zR: .16 }], [.46, { yR: 1.31, zR: .1 }], [.74, { yR: 1.02, zR: .16 }], [.95, { ny: -14, iR: 0, vR: 0, iL: 1, xL: -.2, yL: 1.33, zL: .1, fxL: -.5, fyL: -.5, fzL: .4, bxL: -.6, byL: 0, bzL: -.8, gL: 14 }], [1.22, { yL: 1.04, zL: .16 }], [1.4, { yL: 1.31, zL: .1 }], [1.66, { yL: 1.03, zL: .16 }], [1.95, { iL: 0, vL: 0, np: 0, ny: 0 }], [2.1, {}]] },
  dingin: { loop: true, in: .4, calm: .8, k: [[0, { sp: 5, cp: 6, np: 2, u: 3, i: 1, xL: -.1, yL: 1.17, zL: .2, xR: -.12, yR: 1.12, zR: .235, fx: -1, fy: .18, fz: -.12, bx: 0, by: 0, bz: -1, g: 22, p: 24 }], [.07, { u: 3.6 }], [.14, { u: 3 }], [.21, { u: 3.6 }], [.28, { u: 3 }], [1.6, { sr: 1.5, xL: -.08 }], [1.68, { u: 3.6 }], [1.75, { u: 3 }], [3.4, { sr: -1.5 }], [4.6, { sr: 0 }]] },
  telapak: { loop: true, in: .35, calm: .3, k: [[0, { sp: 2, cp: -2, np: -22, iR: 1, xR: .13, yR: 1.17, zR: .46, fxR: -.1, fyR: .1, fzR: 1, bxR: -.1, byR: 1, bzR: 0, gR: 6, pR: 16 }], [.6, { yR: 1.19, zR: .48, ny: 8 }], [1.2, { yR: 1.17, ny: -6, np: -10 }], [1.8, { np: -22 }], [2.2, {}]] },
  bawaPayung: { loop: true, in: .35, calm: 1, k: [[0, { iR: 1, xR: .085, yR: 1.13, zR: .245, fxR: -.45, fyR: .1, fzR: .9, bxR: -1, byR: 0, bzR: -.4, gR: 78, pR: 14, uR: .6 }], [1, {}]] },
  bukaPayung: { in: .25, calm: .7, k: [[0, { np: 12, iR: 1, xR: .06, yR: 1.05, zR: .27, fxR: -.45, fyR: .1, fzR: .9, bxR: -1, byR: 0, bzR: -.4, gR: 78, pR: 16, iL: 1, xL: .02, yL: 1.16, zL: .28, fxL: -.45, fyL: .2, fzL: .9, bxL: -1, byL: 0, bzL: -.4, gL: 74, pL: 16 }], [.4, { yR: 1.09 }], [.62, { yL: 1.4, np: -4 }], [.95, { yR: 1.13, xR: .085, zR: .245, iL: 0, vL: 0 }], [1.05, {}]] },
  pasangKresek: { in: .22, calm: .6, k: [[0, { np: 10, i: 1, x: .1, y: 1.2, z: .27, fx: -.5, fy: .3, fz: .8, bx: -1, by: 0, bz: 0, g: 60 }], [.22, { x: .16 }], [.36, { x: .1 }], [.7, { x: .135, y: 1.8, z: .06, fx: -.3, fy: .8, fz: 0, bx: -1, by: -.2, bz: 0, p: 46, u: 4, np: 6 }], [1, { y: 1.69, g: 70 }], [1.2, { i: 0, v: 0, np: 0, u: 0 }], [1.35, {}]] },
} as never)

/* ================= dry places ================= */
type Tempat = { x: number; z: number; a: number; who: object | null; no: number }
const G = .7, R = 31, LUAR = [1, 1.7, 2.5, 3.4, 4.4], O = v3(), D = v3()
class Emperan {
  spots: Tempat[] = []; private done = new Set<number>(); private ring: [number, number][] = []; private i = 0; private cx = 1e9; private cz = 1e9; private keep: XZ[] = []; /** for tests */ cells = 0
  constructor(private T: Tuan) {
    const n = Math.ceil(R / G); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (hypot(i, j) * G < R) this.ring.push([i, j]); this.ring.sort((a, b) => hypot(...a) - hypot(...b))
    for (const d of T.life.desks) { const s = d.s; this.keep.push(s.serve, s.keeper, s.door, ...s.queue, ...s.seats, ...((s as Stall).shelter ?? [])) }
  }
  /** Looks at `n` more spots round the player, the nearest first. */
  lihat(n: number) {
    const T = this.T, x = floor(T.pos.x / G), z = floor(T.pos.z / G); if (hypot(x - this.cx, z - this.cz) * G > 5) { this.cx = x; this.cz = z; this.i = 0; this.rumah(); if (this.done.size > 26000) this.done.clear(); for (let k = this.spots.length; k-- > 0;) { const s = this.spots[k]; if (!s.who && hypot(s.x - T.pos.x, s.z - T.pos.z) > 75) { this.spots.splice(k, 1); this.done.delete(this.key(floor(s.x / G), floor(s.z / G))) } } }
    for (let k = 0; k < 2 && this.antre.length; k++) this.pintu(this.antre.pop()!)
    for (let k = 0; k < 700 && n > 0 && this.i < this.ring.length; k++) { const [a, b] = this.ring[this.i++], i = this.cx + a, j = this.cz + b, id = this.key(i, j); if (this.done.has(id)) continue; const X = (i + .5) * G, Z = (j + .5) * G; if (!T.space.ready(X, Z)) continue; this.done.add(id); this.cells++; n--; this.coba(X, Z) }
  }
  private antre: { x: number; z: number; a: number; d: number }[] = []; private tahu = new Set<string>()
  /** The villages on the land: their porches are not in the data for looks, but every front door is known. */
  private rumah() { const P = this.T.pos, q = this.antre; q.length = 0; if (this.tahu.size > 6000) this.tahu.clear(); for (const h of this.T.region.homes?.all.values() ?? []) { const d = h.view?.data.doors; if (d && Math.abs((h.ix + .5) * SQUARE - P.x) < SQUARE * .7 && Math.abs((h.iz + .5) * SQUARE - P.z) < SQUARE * .7) for (let i = 0; i + 3 < d.length; i += 4) { const e = hypot(d[i] - P.x, d[i + 2] - P.z); if (e < R + 4) q.push({ x: d[i], z: d[i + 2], a: d[i + 3], d: e }) } } q.sort((a, b) => b.d - a.d) }
  /** Beside a front door, back to the wall. */
  private pintu(q: { x: number; z: number; a: number }) {
    const T = this.T, key = q.x.toFixed(1) + q.z.toFixed(1); if (this.tahu.has(key) || !T.space.ready(q.x, q.z)) return; this.tahu.add(key); const s = sin(q.a), c = cos(q.a); for (const o of [.85, -.85, 1.5, -1.5]) {
      const x = q.x + c * o + s * .36, z = q.z - s * o + c * .36, y = T.tanah(x, z), p = { x, z }; if (T.road(x, z).d < .3 || T.collide(p, .2) && hypot(p.x - x, p.z - z) > .12) continue; if (T.space.ray(O.set(p.x, y + 1.15, p.z), D.set(-s, 0, -c), 1) >= 1 || T.space.ray(O, D.set(s, 0, c), 1.8) < 1.5) continue; this.simpan(p.x, p.z, q.a) }
  }
  get selesai() { return this.i >= this.ring.length }
  private key(i: number, j: number) { return (i + 60000) * 131072 + j + 60000 }
  private atap(x: number, y: number, z: number, m: number) { return this.T.space.ray(O.set(x, y, z), UP, m) }
  private coba(x: number, z: number) {
    const T = this.T; if (T.road(x, z).d < .35) return; const y = T.tanah(x, z), h = this.atap(x, y + .6, z, 3.9); if (h >= 3.9 || h < 1.42) return; const q = { x, z }; if (T.collide(q, .2) && hypot(q.x - x, q.z - z) > .05) return
    // the wall: nearest of eight looks, then square to it
    let w = 0, d = 1.4; for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, l = T.space.ray(O.set(x, y + 1.15, z), D.set(sin(a), 0, cos(a)), 1.4); if (l < d) { d = l; w = a } } if (d >= 1.4) { this.tepian(x, y, z); return }
    const s = sin(w), c = cos(w), look = (o: number) => T.space.ray(O.set(x + c * o, y + 1.15, z - s * o), D.set(s, 0, c), 2), d1 = look(.24), d2 = look(-.24); if (d1 > 1.9 || d2 > 1.9 || abs(d1 - d2) > .42) return
    const e = atan2(d1 - d2, .48), a = wrap(w - e + PI), nx = sin(a), nz = cos(a), far = ((d1 + d2) / 2) * cos(e) - .36, X = x - nx * far, Z = z - nz * far; if (T.road(X, Z).d < .3 || this.atap(X + nx * .25, y + .6, Z + nz * .25, 3.9) >= 3.9) return
    q.x = X; q.z = Z; if (T.collide(q, .2) && hypot(q.x - X, q.z - Z) > .09) return; if (T.space.ray(O.set(q.x, y + 1.15, q.z), D.set(nx, 0, nz), 2) < 1.7) return
    let open = false; for (const o of LUAR) if (this.atap(q.x + nx * o, y + .6, q.z + nz * o, 7) >= 7) { open = true; break } if (open) this.simpan(q.x, q.z, a) // a room is no eaves
  }
  /** An awning or a hall without a wall: a row just inside the edge of the roof, looking out. */
  private tepian(x: number, y: number, z: number) {
    const T = this.T; let far = 3.5, a = 0; for (let i = 0; i < 8; i++) { const w = (i * PI) / 4; for (let o = .3; o < far; o += .3) if (this.atap(x + sin(w) * o, y + .6, z + cos(w) * o, 7) >= 7) { far = o; a = w; break } } if (far >= 3.5) return; const nx = sin(a), nz = cos(a), k = far - .62, X = x + nx * k, Z = z + nz * k; if (T.road(X, Z).d < .35 || abs(T.tanah(X, Z) - y) > .3) return; if (T.space.ray(O.set(x, y + 1.15, z), D.set(nx, 0, nz), far + 1) < far + 1) return
    for (const o of [-.3, 0, .3]) if (this.atap(X + nz * o, y + .6, Z - nx * o, 3.9) >= 3.9) return; const q = { x: X, z: Z }; if (T.collide(q, .25) && hypot(q.x - X, q.z - Z) > .04) return; this.simpan(X, Z, a)
  }
  private simpan(x: number, z: number, a: number) {
    const q = { x, z }; for (const o of this.keep) if (abs(o.x - q.x) < .62 && abs(o.z - q.z) < .62) return; for (const o of this.spots) if (hypot(o.x - q.x, o.z - q.z) < .6) return; this.spots.push({ x: q.x, z: q.z, a, who: null, no: 0 })
  }
  /** The best free place for somebody: near, on this side of the road, and next to others. */
  pilih(a: XZ, far: number, by?: XZ): Tempat | null {
    const T = this.T; let best: Tempat | null = null, top = 1e9; for (const s of this.spots) {
      if (s.who || s.no > 2) continue; const d = hypot(s.x - a.x, s.z - a.z); if (d > far) continue; let k = d; if (by) k += hypot(s.x - by.x, s.z - by.z) * 3; if (k > top + 2) continue; if (hypot(s.x - T.pos.x, s.z - T.pos.z) < .9) continue
      for (const o of this.spots) if (o.who && abs(o.x - s.x) < .95 && abs(o.z - s.z) < .95) { k -= 2.2; break } for (const t of [.25, .5, .75]) if (T.road(lerp(a.x, s.x, t), lerp(a.z, s.z, t)).d < -.6) { k += 13; break } k += s.no * 3; if (k >= top) continue; Z.x = s.x; Z.z = s.z; if (T.rides.block(Z, .24)) continue; top = k; best = s } return best
  }
}
const Z: XZ = { x: 0, z: 0 }

/* ================= things ================= */
const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, scene: THREE.Object3D) => { const o = new THREE.InstancedMesh(g, m, n); o.setColorAt(0, new THREE.Color('#fff')); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.userData.dynamic = true; scene.add(o); return o }
const warna = (g: THREE.BufferGeometry, f: (i: number) => number) => { g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 3 }, (_, i) => f(Math.floor(i / 3))), 3)); return g }
/** Eight panels, radius 1, a little lower between the ribs. */
function kanopi() {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], N = 8, S = 4; for (let p = 0; p < N; p++) { const o = pos.length / 3; for (let t = 0; t <= S; t++) for (let u = 0; u <= 2; u++) { const a = ((p + u / 2) / N) * PI * 2, k = t / S, mid = u === 1 ? 1 : 0, r = k * (1 - mid * .075 * k), y = .4 * (1 - k ** 1.9) - mid * .035 * k * (1 - k) * 2 + mid * .05 * k * k; pos.push(cos(a) * r, y, sin(a) * r); const c = (p % 2 ? 1 : .8) * (t === S ? .82 : 1); col.push(c, c, c) } for (let t = 0; t < S; t++) for (let u = 0; u < 2; u++) { const q = o + t * 3 + u; idx.push(q, q + 1, q + 4, q, q + 4, q + 3) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** A crinkled plastic bag as a hat: open below, two corners that stick up like ears. */
function kresek() {
  const g = new THREE.SphereGeometry(1, 14, 9, 0, PI * 2, 0, PI * .62), p = g.attributes.position, r = new Rng(77), seen = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const key = [x, y, z].map(q => q.toFixed(3)).join(), c = seen.get(key) ?? [r.range(.93, 1.09), r.range(-.03, .03)]; seen.set(key, c); const ear = max(0, y) * max(0, abs(x) - .3) * 1.25; x = x * c[0] * (y < 0 ? 1.06 - y * .22 : 1) + Math.sign(x) * ear * .3; y = y * c[0] * .98 + ear * .95 + c[1]; z *= c[0] * (y < 0 ? 1.07 - y * .2 : 1); p.setXYZ(i, x, y, z) }
  const n = g.toNonIndexed(); n.computeVertexNormals(); n.deleteAttribute('uv'); return warna(n, i => .86 + (((i / 3) | 0) % 5) * .035)
}
const PAYUNG = ['#22304f', '#7c2230', '#1f1f22', '#2f6e63', '#d9a22f', '#5a3b74', '#b8452f', '#4c7fa8', '#c96f8f'], PLASTIK = ['#1d1d20', '#c8342f', '#e9e6dc', '#2f5f9e', '#e0b2bd', '#3d7f57'], KAIN = ['#2f64a0', '#d0682c', '#3a72b0', '#3f7d5a', '#2b5a94']
type Terpal = { s: Stall; x: number; z: number; y: number; a: number; w: number; len: number; k: number; mau: number; t: number; kerja: boolean; col: number }

/* ================= people in the rain ================= */
type Laku = 'kaget' | 'lari' | 'neduh' | 'payung' | 'kresek' | 'lipat' | 'keluar'
class Kena { /** the body this was begun with: the crowd may give a passer-by another one while nobody looks */ p: Person; m: Laku = 'kaget'; t = 0; n = 0; s: Tempat | null = null; k = 0; /** what is over the head */ apa: 'payung' | 'kresek' | '' = ''; col = 0; o: Orang | null = null; next = 0; tries = 0; laku = 0; keluarX = 0; keluarZ = 0; constructor(public a: Warga, public tunggu: number) { this.p = a.p } }
export class Hujan {
  readonly emperan: Emperan; list: Kena[] = []; private of = new Map<Actor, Kena>(); on = false; private since = 0; private cari = 0; private keluarT = 0; private talk = 0; private sapa = 0; private r = new Rng(611)
  private kain: THREE.InstancedMesh; private batang: THREE.InstancedMesh; private bag: THREE.InstancedMesh; private sheet: THREE.InstancedMesh; private gulung: THREE.InstancedMesh; private terpal: Terpal[] = []; private terpalOf = new Set<object>(); private terpalT = 0; private clock = 0; /** for tests */ stats = { lari: 0, neduh: 0, payung: 0, kresek: 0, keluar: 0, balik: 0 }
  constructor(private T: Tuan, private gerak: Gerak, private jalur: Jalur, private mulut: Mulut, private bunyi: Bunyi) {
    this.emperan = new Emperan(T); const S = T.scene, cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }), stick = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .3 }), plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, side: THREE.DoubleSide, flatShading: true }), tarp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide })
    const rod = mergeGeometries([warna(new THREE.CylinderGeometry(.007, .007, 1, 6).translate(0, .5, 0), () => .75), warna(new THREE.CylinderGeometry(.0145, .016, .13, 7).translate(0, -.04, 0), () => .12), warna(new THREE.CylinderGeometry(.004, .008, .07, 5).translate(0, 1.03, 0), () => .3)])
    this.kain = inst(kanopi(), cloth, 26, S); this.batang = inst(rod, stick, 26, S); this.bag = inst(kresek(), plastic, 20, S)
    const g = new THREE.PlaneGeometry(1, 1, 22, 8).translate(0, -.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, sin(x * 23) * .012 * -y + sin(x * 9 + 1) * .022 * -y) } g.computeVertexNormals(); warna(g, i => (Math.round((p.getX(i) + .5) * 22) % 4 < 2 ? 1 : .9)); this.sheet = inst(g, tarp, 24, S); this.gulung = inst(warna(new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(PI / 2), () => .8), tarp, 24, S)
  }
  /** The first drops: they look up, or hold out a hand. */
  private intip: { a: Warga; t: number }[] = []; private tahu = new WeakSet<Actor>(); private tandaT = 0
  private tanda(dt: number, mulai: boolean) {
    const T = this.T, r = this.r; for (let i = this.intip.length; i-- > 0;) { const q = this.intip[i], a = q.a; if ((q.t -= dt) > 0 && a.by === null && !this.of.has(a)) continue; this.intip.splice(i, 1); if (!this.of.has(a)) a.by === null ? this.gerak.pasang(a.p, '') : this.gerak.lupa(a.p) }
    if (!mulai || (this.tandaT -= dt) > 0 || this.intip.length > 5) return; this.tandaT = r.range(.25, .8); let b: Warga | null = null, bd = 1e9; for (const q of T.people.near(T.pos.x, T.pos.z, 26)) { const a = q as Warga, w = a.w; if (a.by !== null || !w || a.p.sit || w.hold > .5 || w.legs[0]?.cross || this.tahu.has(a) || this.of.has(a) || T.combat.has(a) || a.p.acting || !bebas(a.p, AKU)) continue; const d = hypot(a.x - T.pos.x, a.z - T.pos.z) + r.range(0, 9); if (d < bd) { bd = d; b = a } }
    if (!b) return; const w = b.w!, n = r.range(1.9, 3); this.tahu.add(b); w.hold = max(w.hold, n); this.gerak.pasang(b.p, r.chance(.55) ? 'telapak' as PoseName : 'lihatLangit' as PoseName); this.intip.push({ a: b, t: n }); if (!b.p.look.kid && r.chance(.45)) this.mulut.kata(b, KATA.tanda)
  }
  update(dt: number) {
    const T = this.T, sky = T.sky; this.clock += dt; this.talk -= dt; this.sapa -= dt; this.keluarT -= dt; const wet = sky.rain; if (!this.on && wet > .16 && sky.rainTarget > .05) { this.on = true; this.since = 0; this.sapa = 4 } else if (this.on && wet < .13 && sky.rainTarget < .05) { this.on = false; this.tahu = new WeakSet(); this.keluarT = this.r.range(1.2, 2.4) } this.since += dt; this.tanda(dt, !this.on && wet > .035 && sky.rainTarget > .05); this.duduk(dt)
    const V = T.driving(); this.emperan.lihat(sky.rainTarget > .05 || this.on ? 24 : V && abs(V.speed) > 9 ? 0 : 5); if (this.on && (this.cari -= dt) < 0) { this.cari = .3; this.kumpul() }
    for (let i = this.list.length; i-- > 0;) if (!this.satu(this.list[i], dt)) this.buang(this.list[i]); this.tenda(dt); for (const [a, q] of this.tamu) { q.k = clamp(q.k + (q.mau ? dt / .55 : -dt * 4)); if (!q.k && !q.mau) this.tamu.delete(a) }
  }
  /** Whoever is out there and has no plan yet. */
  private kumpul() {
    const T = this.T, r = this.r; for (const q of T.people.near(T.pos.x, T.pos.z, 58, true)) { const a = q as Warga; if (a.by !== null || this.of.has(a) || !a.w || (a.p.sit && a.w.role !== 'sit') || T.combat.has(a) || a.p.acting) continue
      const L = a.w.lead, late = this.since > 7, k = new Kena(a, L ? .5 + r.range(0, .4) : late ? r.range(.1, 1.2) : r.range(.2, 4.2)); k.col = a.p.look.seed; if (L && !this.list.some(o => o.a.w === L)) { if (!L.away) continue } this.list.push(k); this.of.set(a, k) }
  }
  private pose(k: Kena, n: string) { this.gerak.pasang(k.a.p, n as PoseName, false) }
  /** What this person will do about it. False: ask again. */
  private putus(k: Kena): boolean {
    const T = this.T, a = k.a, r = this.r, w = a.w!, L = w.lead ? this.list.find(o => o.a.w === w.lead) : null, kid = !!a.p.look.kid, penuh = !bebas(a.p, AKU), roll = penuh ? 0 : L ? (L.m === 'lari' || L.m === 'neduh' ? 0 : L.apa === 'payung' ? .7 : L.m === 'kaget' ? -1 : .9) : w.role === 'sit' ? 0 : r.next(); if (roll < 0) return false
    if (k.tries < 4 && (roll < .6 || k.tries > 0)) {
      const s = k.s ?? this.emperan.pilih(a, 34, L?.s ?? undefined); if (s) { k.s = s; const way = this.jalur.cari(a, s, 700); if (way === undefined) return false; if (way) { const by = T.people.take(a, AKU); if (by) { s.who = k; a.p.sit = 0; k.o = new Orang(a); k.o.go(way, (kid ? 2.7 : a.p.look.age > .8 ? 1.9 : r.range(3, 3.8)), s.a); k.m = 'lari'; k.t = 0; this.stats.lari++; this.pose(k, kid || r.chance(.35) ? 'tutupDua' : r.chance(.75) ? 'tutupKepala' : ''); if (hypot(a.x - T.pos.x, a.z - T.pos.z) < 16 && !kid && r.chance(.55)) this.mulut.kata(a, KATA.kaget); return true } } else { s.no++; k.s = null; k.tries++; return false } } else k.tries = 9 }
    k.s = null; const luck = L || k.tries !== 9 && k.tries ? roll : r.next(); if (penuh || kid && !L || !L && luck > .74 && w.role !== 'sit') { k.m = 'kresek'; k.apa = ''; k.t = 0; return true } const umb = luck < .5 || w.role === 'sit' || kid || !!L && luck < .82; k.m = umb ? 'payung' : 'kresek'; k.apa = k.m as 'payung'; k.t = 0; this.stats[k.m as 'payung']++; this.pose(k, umb ? 'bukaPayung' : 'pasangKresek'); const b = T.near(a.x, a.z, 16); umb ? this.bunyi.payung(b) : this.bunyi.kresek(b); return true
  }
  private satu(k: Kena, dt: number): boolean {
    const T = this.T, a = k.a, d = hypot(a.x - T.pos.x, a.z - T.pos.z), r = this.r; k.t += dt; if (k.p !== a.p) return false; const o = k.o; if (o) { if (a.by !== AKU) return false } else if (a.by !== null && a.by !== AKU || a.w?.gone) { k.k = max(0, k.k - dt * 4); return k.k > 0 && a.p.g.visible && a.by !== 'jatuh' }
    if (d > 74 || (d > 62 && !o)) return false
    switch (k.m) {
      case 'kaget': { if (!this.on) { this.pose(k, ''); return false } if ((k.tunggu -= dt) > .75) return true; if (k.tunggu > 0) { if (!a.p.look.kid && !a.p.sit) this.pose(k, 'lihatLangit'); return true } if (k.tunggu > -.02) this.pose(k, ''); if (!this.putus(k) && k.t > 25) return false; return true }
      case 'lari': { if (o!.step(dt, T)) { k.m = 'neduh'; k.t = 0; k.n = r.range(.1, .5); k.laku = 0; this.stats.neduh++ } else { if (o!.sampai || k.t > 1.2 && a.v < .5) this.pose(k, ''); if (k.t > 22) { this.stats.balik++; return false } } if (!this.on && k.t < 3 && r.chance(dt * .4)) return false; return true }
      case 'neduh': { o!.step(dt, T); if (o!.sampai) { const s = k.s!, e = hypot(s.x - a.x, s.z - a.z); if (e > .12 && e < 1.5) { a.x = lerp(a.x, s.x, min(1, dt * 3)); a.z = lerp(a.z, s.z, min(1, dt * 3)) } }
        if ((k.n -= dt) < 0) this.isi(k); if (!this.on && this.keluarT < 0 && k.t > .8) { this.keluarT = r.range(.5, 1.4); this.keluar(k) } return true }
      case 'keluar': {
        if (this.on) { const s = k.s; if (s && s.who === k) { o!.go([s.x, s.z], 2.4, s.a); this.pose(k, ''); k.m = 'neduh'; k.t = 0; k.n = .6; return true } } if (k.laku === 0) { if (o!.step(dt, T) || k.t > 3) { k.laku = 1; k.t = 0; this.pose(k, r.chance(.6) ? 'telapak' : 'lihatLangit'); if (d < 18 && !a.p.look.kid && r.chance(.5)) this.mulut.kata(a, this.kering()) } return true } a.v = max(0, a.v - dt * 6); if (k.t > (a.p.look.kid ? .8 : k.next)) { this.stats.keluar++; return false } return true }
      case 'payung': case 'kresek': {
        const c = a.p as Cast; if (k.apa === 'payung') c.busy && (c.busy.R = true); const want = k.apa && k.t > (k.apa === 'payung' ? .38 : .28) ? 1 : 0; k.k = min(1, max(k.k, 0) + (want ? dt / (k.apa === 'payung' ? .32 : .55) : 0)); if (k.t > (k.apa === 'payung' ? 1.02 : 1.35) && !k.laku) { k.laku = 1; this.pose(k, k.apa === 'payung' ? 'bawaPayung' : '') } if (k.t < 1.1 && a.w) a.w.hold = max(a.w.hold, .1)
        if (k.m === 'kresek' && a.w && !a.w.party) { a.w.hurry = max(a.w.hurry, .4); if (k.apa && d < 9 && k.t > 2 && !k.next && r.chance(dt * .12)) { k.next = 1; this.mulut.kata(a, KATA.kresek) } else if (!k.apa) { if (k.t > .2 && k.t < .4) this.pose(k, 'tutupDua'); if (d < 12 && k.t > 1 && !k.next && !a.p.look.kid && r.chance(dt * .5)) { k.next = 1; this.mulut.kata(a, KATA.nekat) } } }
        if (this.on && k.m === 'kresek' && !k.apa && a.v > .4 && k.t > 5) k.t = .2; if (!this.on && (k.tunggu -= dt) < -r.range(3, 14)) { k.m = 'lipat'; k.t = 0; k.laku = 0; if (!a.p.look.kid) this.pose(k, k.apa === 'payung' ? 'lihatLangit' : 'telapak'); if (d < 14 && r.chance(.25)) this.mulut.kata(a, this.kering()) } return true }
      case 'lipat': {
        if (this.on) { k.m = k.apa === 'payung' ? 'payung' : 'kresek'; k.t = 2; k.laku = 0; k.tunggu = 0; return true } if (k.t < 1.5) { if (a.w) a.w.hold = max(a.w.hold, .1); return true } if (!k.laku) { k.laku = 1; this.pose(k, k.apa === 'payung' ? 'bukaPayung' : k.apa ? 'pasangKresek' : ''); this.bunyi.kresek(T.near(a.x, a.z, 14) * .6) } k.k -= dt / .5; return k.k > 0 }
    }
  }
  private kering() { return this.T.sky.rain > .04 ? KATA.gerimis : KATA.terang }
  /** Guests on a stool with nothing but sky overhead go on eating, with a plastic bag on their hair. */
  private makan = new Set<Actor>(); private dudukT = 0
  private duduk(dt: number) {
    if ((this.dudukT -= dt) > 0) return; this.dudukT = .4; const T = this.T, M = this.makan, hujan = T.sky.rain > .22; if (!hujan && !M.size) return; for (const a of M) if (!hujan || !T.life.guests.some(g => g.a === a && g.step === 'eat' && !g.flee)) { M.delete(a); this.topi(a, false) }
    if (hujan) for (const g of T.life.guests) { const a = g.a; if (g.me || g.step !== 'eat' || g.low < 1 || g.dist > 38 || M.has(a) || M.size > 11 || (a.p.look.seed ?? 0) % 5 === 0 /* one in five does not care */ || T.space.ray(O.set(a.x, T.tanah(a.x, a.z) + 1.7, a.z), UP, 4) < 4) continue; M.add(a); this.topi(a, true); return }
  }
  /** Something to do while waiting. */
  private isi(k: Kena) {
    const r = this.r, a = k.a, T = this.T, s = k.s!, d = hypot(a.x - T.pos.x, a.z - T.pos.z), kid = !!a.p.look.kid; if (!k.laku) { k.laku = 1; this.pose(k, 'kibasAir'); k.n = 2; return } k.o!.face = s.a + r.range(-.3, .3); a.p.lookYaw = null
    const w = r.next(), dry = !!T.driving() ? false : d < 2.6 && T.space.ray(O.set(T.pos.x, T.tanah(T.pos.x, T.pos.z) + 1, T.pos.z), UP, 4) < 4; if (dry && this.sapa < 0 && !kid) { this.sapa = 60; a.p.lookYaw = atan2(T.pos.x - a.x, T.pos.z - a.z); this.pose(k, ''); this.mulut.kata(a, KATA.geser, 3); k.n = 3; return }
    if (w < .36) this.pose(k, 'dingin'); else if (w < .58) this.pose(k, 'lihatLangit'); else if (w < .72 && !kid) this.pose(k, 'phone'); else if (w < .8) this.pose(k, 'telapak'); else { this.pose(k, w < .9 ? 'dingin' : ''); let b: Kena | null = null, bd = 1.6; for (const o of this.list) if (o !== k && o.m === 'neduh') { const e = hypot(o.a.x - a.x, o.a.z - a.z); if (e < bd) { bd = e; b = o } } if (b) a.p.lookYaw = atan2(b.a.x - a.x, b.a.z - a.z) }
    k.n = w >= .36 && w < .58 || w > .72 && w < .8 ? r.range(2, 3.6) : r.range(4, 9); if (this.on && this.talk < 0 && d < 15 && !kid && r.chance(.6)) { this.talk = r.range(5, 11); this.mulut.kata(a, KATA.neduh) }
  }
  /** Out from under the roof, a look at the sky, and on. */
  private keluar(k: Kena) {
    const T = this.T, a = k.a, s = k.s!; let far = .5; for (const o of [.9, 1.3, 1.7, 2.1]) { Z.x = a.x + sin(s.a) * o; Z.z = a.z + cos(s.a) * o; const x = Z.x, z = Z.z; if (T.collide(Z, .24) && hypot(Z.x - x, Z.z - z) > .06 || T.road(x, z).d < .1) break; far = o; if (T.space.ray(O.set(x, T.tanah(x, z) + .6, z), UP, 6) >= 6) break }
    a.p.lookYaw = null; k.o!.go([a.x + sin(s.a) * far, a.z + cos(s.a) * far], 1.15); this.pose(k, ''); k.m = 'keluar'; k.t = 0; k.laku = 0; k.next = this.r.range(1.2, 2.3)
  }
  private buang(k: Kena) { const a = k.a; const i = this.list.indexOf(k); if (i >= 0) this.list.splice(i, 1); this.of.delete(a); if (k.s?.who === k) k.s.who = null; if (k.p !== a.p) this.gerak.lupa(k.p); for (const p of [k.p, a.p] as Cast[]) if (p.busy) p.busy.R = false; a.p.lookYaw = null; if (a.by === null || a.by === AKU) this.gerak.pasang(a.p, ''); else this.gerak.lupa(a.p); if (k.o && a.by === AKU) this.T.people.give(a) }
  /** A plastic bag on the head of somebody who is steered elsewhere. `kini`: no show, it was there already or he is gone. */
  topi(a: Actor, mau: boolean, kini = false) {
    const q = this.tamu.get(a); if (mau) { if (!q) this.tamu.set(a, { k: +kini, mau, col: a.p.look.seed }); else q.mau = true } else if (q) { this.tamu.delete(a); if (kini || !q.mau) return; if (a.by === null && (a as Warga).w && !this.of.has(a)) { const k = new Kena(a as Warga, 0); k.m = k.apa = 'kresek'; k.col = q.col; k.k = q.k; k.t = 2; k.laku = 1; this.list.push(k); this.of.set(a, k) } else { q.mau = false; this.tamu.set(a, q) } }
  }
  private tamu = new Map<Actor, { k: number; mau: boolean; col: number }>()
  /** Somebody else needs this person. */
  lose(a: Actor) { const k = this.of.get(a); if (!k) return false; this.buang(k); this.gerak.lupa(a.p); return true }
  calm() { for (const k of [...this.list]) this.buang(k); for (const q of this.intip.splice(0)) this.gerak.lupa(q.a.p); this.tamu.clear(); this.makan.clear() }

  /* ---------------- tarpaulins ---------------- */
  /** The edge of the awning in front of a shop: how far out it goes, how high it is there and how wide. */
  private tepi(s: Stall): Terpal | null {
    const T = this.T, f = s.front ?? s.keeper, a = s.front ? s.front.a : s.keeper.a, n = [sin(a), cos(a)], c = [cos(a), -sin(a)], y = T.tanah(f.x + n[0] * .6, f.z + n[1] * .6), up = (u: number, d: number) => { const h = T.space.ray(O.set(f.x + c[0] * u + n[0] * d, y + 1.2, f.z + c[1] * u + n[1] * d), UP, 2.6); return h < 2.6 ? y + 1.2 + h : 0 }; let d = 0, top = 0; for (let q = .3; q < 3.4; q += .1) { const h = up(0, q); if (h) { d = q; top = h } else if (d) break } if (!d || d < .5 || top - y < 1.95) return null
    let l = 0, r = 0; const w = (s.front?.w ?? 2.4) / 2 + .25; for (let q = .15; q <= w; q += .15) { if (l > -q + .2 && up(-q, d - .05)) l = -q; if (r > q - .2 && up(q, d - .05)) r = q } if (r - l < 1.1) return null
    const m = (l + r) / 2, x = f.x + c[0] * m + n[0] * (d - .03), z = f.z + c[1] * m + n[1] * (d - .03); return { s, x, z, y: top - .02, a, w: r - l, len: clamp(top - y - 1.86, .5, 1), k: 0, mau: 0, t: 0, kerja: false, col: Math.abs(Math.round(f.x * 7 + f.z * 3)) }
  }
  private tenda(dt: number) {
    const T = this.T; if ((this.terpalT -= dt) < 0) { this.terpalT = .35; if (this.on) for (const d of T.life.desks) if (d.state === 'open' && d.dist < 48 && !this.terpalOf.has(d) && T.space.ready(d.s.keeper.x, d.s.keeper.z)) { this.terpalOf.add(d); const t = this.tepi(d.s); if (t) this.terpal.push(t); break } }
    for (const t of this.terpal) {
      const d = T.life.desks.find(q => q.s === t.s)!, want = this.on && d.state === 'open' ? 1 : 0; if (t.mau !== want) { t.t += dt; const k = d.k, wait = want ? 1.2 + (t.col % 5) * .8 : 3 + (t.col % 4) * 2.5; if (t.t < wait) continue; const free = !!k && k.job === 'work' && d.phase === 0; if (free || t.t > wait + 14 || d.dist > 45) { t.mau = want; t.t = 0; t.kerja = free && d.dist < 45; if (t.kerja) { k!.chat = null; k!.yaw = null; k!.idle = 2.9; k!.act('shutter') } } continue }
      if (abs(t.k - want) > .001) { if ((t.t += dt) < (t.kerja ? .8 : 0)) continue; if (t.k === (want ? 0 : 1)) this.bunyi.terpal(T.near(t.x, t.z, 26)); t.k = want ? min(1, t.k + dt / 1.5) : max(0, t.k - dt / 1.9) } else t.t = 0
    }
  }

  /* ---------------- drawing ---------------- */
  private M = new THREE.Matrix4(); private S = v3(); private A = v3(); private B = v3(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private C = new THREE.Color()
  /** After the poses: umbrellas and bags go where the hands and heads are now. */
  draw() {
    const { kain, batang, bag, sheet, gulung, M, S, A, B, q, C } = this; let n = 0, b = 0; const kepala = (p: Actor['p'], u: number, col: number) => { if (b >= bag.instanceMatrix.count) return; p.bones[4].updateWorldMatrix(true, false); const e = smooth(.15, .9, u), s = lerp(.05, 1, e), up = lerp(-.35, .138, e); M.copy(p.bones[4].matrixWorld).multiply(this.K.makeRotationX(-.24 * e).scale(S.set(.128 * s, .128 * s, .142 * s)).setPosition(0, up, lerp(.2, -.012, e))); bag.setMatrixAt(b, M); bag.setColorAt(b++, C.set(PLASTIK[col % PLASTIK.length])) }
    for (const [a, q] of this.tamu) if (q.k > .01 && a.p.g.visible) kepala(a.p, q.k, q.col)
    for (const k of this.list) {
      const p = k.a.p; if (!k.apa || k.k <= .01 || !p.g.visible) continue; if (k.apa === 'payung') {
        if (n >= kain.instanceMatrix.count) continue; p.bones[10].updateWorldMatrix(true, false); const H = p.bones[10].matrixWorld.elements, a = p.g.rotation.y, kid = !!p.look.kid, e = smooth(0, 1, clamp(k.k)); A.set(H[12] - H[4] * .07, H[13] - H[5] * .07, H[14] - H[6] * .07) // the grip lies in the palm, a little below the wrist
        p.bones[4].updateWorldMatrix(false, false); const h = p.bones[4].matrixWorld.elements; B.set(h[12] + sin(a) * .07, h[13] + .33 * p.look.height, h[14] + cos(a) * .07).sub(A); const L = B.length() * lerp(.34, 1, e); q.setFromUnitVectors(UP, B.normalize()); batang.setMatrixAt(n, M.compose(A, q, S.set(1, L, 1))); batang.setColorAt(n, C.set('#ffffff'))
        const R1 = kid ? .4 : .54, w = lerp(.035, R1, e ** 1.6), tall = lerp(.55, R1 * .95, e); A.addScaledVector(B, L - .4 * tall + .01); kain.setMatrixAt(n, M.compose(A, q, S.set(w, tall, w))); kain.setColorAt(n++, C.set(PAYUNG[k.col % PAYUNG.length]))
      } else kepala(p, k.k, k.col) }
    let t = 0; for (const o of this.terpal) { if (o.k <= .001 || t >= sheet.instanceMatrix.count) continue; const l = max(.03, o.len * o.k), sway = sin(this.clock * 1.7 + o.col) * .035 * o.k * this.T.sky.rain; q.setFromEuler(this.e.set(-sway, o.a, 0, 'YXZ')); A.set(o.x, o.y, o.z); C.set(KAIN[o.col % KAIN.length]); sheet.setMatrixAt(t, M.compose(A, q, S.set(o.w, l, 1))); sheet.setColorAt(t, C); const roll = lerp(.062, .02, o.k); B.set(0, -l, 0).applyQuaternion(q).add(A); gulung.setMatrixAt(t, M.compose(B, q, S.set(o.w + .04, roll, roll))); gulung.setColorAt(t++, C) }
    for (const [m, c] of [[kain, n], [batang, n], [bag, b], [sheet, t], [gulung, t]] as const) { m.count = c; m.visible = c > 0; if (c) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } }
  }
  private K = new THREE.Matrix4()
}
