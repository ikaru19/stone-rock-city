import * as THREE from 'three'
import { height } from '../layout'
import type { TexSet } from '../textures'
import type { MatName } from '../buildings'
import { HEMAT, lepas, lepasBentuk, lepasKanvas } from '../engine/hemat'
import { casters } from '../engine/shadows'
import type { Caster, SunSight } from '../engine/shadows'
import { CELLS, GRID, heightIn } from './build'
import type { Built, Mesh } from './build'
import { Far, LAYERS, Soil } from './soil'
import { Held, Holds } from './holds'
import { HOMES, Homes } from './homes'
import { HALF, Land, SQUARE, inTown, oldTown, unpack } from './land'
import type { RegionRoads, RoadLine } from './land'
import { Lamps } from './lamps'
import { oldRoads } from './old'
import { Roofs } from './roofs'
import { Wood } from './wood'
import type { Grove } from './wood'
/* ------------------------------------------------------------------ *
 *  REGION: the ten kilometres around the old town. Keeps the squares  *
 *  near the player, asks the worker for new ones, puts them into the  *
 *  scene one at a time and gives old ones back. Heights, roads and    *
 *  walls are answered everywhere, loaded or not.                      *
 * ------------------------------------------------------------------ */
export type Place = { name: string; spoken?: string; x: number; z: number; r: number }
export type Names = { places: Place[]; districts: { name: string; x: number; z: number; r: number }[]; /** the quarters inside the districts */ kampung?: { name: string; x: number; z: number; r: number }[]; signs?: unknown; /** where you wake up, see scripts/peta/bangun.mjs; tx, tz: the middle of the ground */ bangun?: { nama: string; jenis: string; x: number; z: number; a: number; tx: number; tz: number }[] }
type FarData = { an: number; radii: number[]; h: number[] }
export type Square = { key: string; ix: number; iz: number; lite: boolean; b: Built; meshes: THREE.Mesh[]; shades: THREE.Mesh[]; ball: THREE.Sphere; soil: { fine: THREE.BufferAttribute; rough: THREE.BufferAttribute; mesh: THREE.Mesh; close: boolean } | null; layer: number; holds: Holds; grove: Grove; lamps: Float32Array }
/** Metres from the player to the edge of a square: closer than `in` it is fetched, further than `out` it is given back. */
const KOSONG: Mesh = { mat: '', pos: new Float32Array(0), nor: new Float32Array(0), uv: new Float32Array(0), col: new Float32Array(0), idx: new Uint32Array(0), cast: false }
const NEAR = { in: 215, out: 330 }, WIDE = { in: 720, out: 860 }, FINE = 95
export type RegionRoad = { id: string; name: string; w: number; walk: number; oneway: boolean; kind: 'main' | 'street' | 'lane' | 'hill'; p: [number, number][]; src: RoadLine }
export class Region {
  group = new THREE.Group(); land: Land; held: Held; squares = new Map<string, Square>(); roads: RegionRoad[]; names: Names; soil!: Soil; far!: Far; wood!: Wood; homes: Homes | null = null; lamps: Lamps | null = null; roofs = new Roofs(); mats!: Record<string, THREE.Material>; /** for tests */ stats = { made: 0, dropped: 0, longest: 0, wait: 0 }
  /** The streets of the old town, see outside.ts. World hands them over. */ town: { h(x: number, z: number): number; road(x: number, z: number): { d: number; r: { walk: number } | null } } | null = null
  /** raised whenever a square comes or goes */ version = 0; onSquare: ((s: Square, on: boolean) => void) | null = null
  private worker: Worker; private asked = new Map<string, boolean>(); private inbox: Built[] = []; private t = 0; private sheet: Promise<Float32Array> | null; private gotSheet!: (o: Float32Array) => void; private job = 0; private px = 0; private pz = 0; private vx = 0; private vz = 0; private caster: Caster; private colours!: THREE.Texture
  private constructor(data: RegionRoads, land: ArrayBuffer, use: ArrayBuffer, names: Names, list: { v: number; squares: string[] }, readonly root: string) {
    const grid = land.slice(0); this.land = new Land(data, unpack(grid), new Uint8Array(use), height); this.names = names; this.held = new Held((x, z) => this.at(x, z)?.holds ?? null, (x, z) => this.h(x, z))
    this.roads = this.land.roads.map(r => ({ id: r.id, name: r.name, w: r.w, walk: r.walk, oneway: !!r.oneway, kind: r.kind === 'farm' || r.kind === 'path' ? 'lane' : r.kind, p: r.p.map((q): [number, number] => [q[0], q[2]]), src: r }))
    this.sheet = new Promise(ok => (this.gotSheet = ok)); this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = e => { const m = e.data; if (m.t === 'square') { this.job--; this.inbox.push(m.b) } else if (m.t === 'fail') { this.job--; console.error('Petak ' + m.key + ' gagal dibuat: ' + m.why) /* it stays on the list of asked ones, so it is not tried again and again */ } else if (m.t === 'sheet') this.gotSheet(m.o) }; this.worker.onerror = e => console.error('Pembuat petak: ' + e.message); const w = land.slice(0), u = use.slice(0); this.worker.postMessage({ t: 'start', roads: data, land: w, use: u, squares: list.squares, v: list.v, root: new URL(root, location.href).href }, [w, u]); this.worker.postMessage({ t: 'sheet' })
    this.caster = { owner: this.group, version: 1, still: s => this.shade(s) }; casters.add(this.caster); this.group.matrixAutoUpdate = false
  }
  static async load(root = '/peta/') {
    const get = async (n: string) => { const r = await fetch(root + n); if (!r.ok) throw new Error(n + ' ' + r.status); return r }, zip = async (n: string) => new Response((await get(n)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    const [data, land, use, names, list, pic] = await Promise.all([get('jalan.json').then(r => r.json()), zip('tanah.bin'), zip('guna.bin'), get('nama.json').then(r => r.json()), get('daftar.json').then(r => r.json()).catch(() => ({ v: 0, squares: [] })) /* without it there are no villages, but there is a world */, get('warna.webp').then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', ...(HEMAT && { resizeWidth: 1200, resizeHeight: 1200, resizeQuality: 'high' as const }) }))]), R = new Region({ ...data, roads: [...data.roads, ...oldRoads()] }, land, use, names, list, root); R.colours = lepasKanvas(new THREE.Texture(pic)); void R.fetchAlleys(root); return R
  }
  /** Materials of the town, its textures, and the shape of the mountains. Resolves when the distant land can be drawn. */
  async dress(mats: Record<MatName, THREE.Material>, tex: TexSet, farU: ConstructorParameters<typeof Far>[2], ring: FarData) {
    this.mats = { ...mats, ground2: mats.ground }; this.soil = new Soil(tex.ground); this.wood = new Wood(tex); this.group.add(this.wood.group); this.homes = this.held.homes = new Homes(Homes.maker(tex, mats)); this.group.add(this.homes.group); this.homes.onView = (h, on) => { this.roofs.there(h.ix, h.iz, on); if (this.lamps) this.lamps.version++ }; this.lamps = new Lamps(this, () => this.homes); this.group.add(this.lamps.group, this.roofs.group)
    void fetch(this.root + 'jauh.bin').then(async r => { if (!r.ok) throw new Error(String(r.status)); this.roofs.fill(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) }).catch(e => console.error('Rumah jauh tidak terbaca', e))
    const farH = (x: number, z: number) => { const { an, radii, h } = ring, r = Math.hypot(x, z), a = ((Math.atan2(z, x) / 6.283185307 + 1) % 1) * an, i = Math.floor(a) % an, t = a - Math.floor(a); let j = 0; while (j < radii.length - 2 && radii[j + 1] < r) j++; const w = Math.min(1, Math.max(0, (r - radii[j]) / (radii[j + 1] - radii[j]))), at = (q: number) => h[q * an + i] + (h[q * an + ((i + 1) % an)] - h[q * an + i]) * t; return at(j) + (at(j + 1) - at(j)) * w }
    this.far = new Far(await this.sheet!, this.colours, farU, this.land.roads, farH, (x, z) => this.land.base(x, z)); this.sheet = null; this.group.add(this.far.group); for (const s of this.squares.values()) if (!s.lite) this.far.covered(s.ix, s.iz, true)
  }
  at(x: number, z: number): Square | null { const s = this.squares.get(Math.floor(x / SQUARE) + '_' + Math.floor(z / SQUARE)); return s && !s.lite ? s : null }
  /** Is this place drawn close up? */
  ready = (x: number, z: number) => inTown(x, z) || (!!this.at(x, z) && (this.homes?.ready(Math.floor(x / SQUARE), Math.floor(z / SQUARE)) ?? true))
  /** Where feet and wheels stand: beside the roads exactly on the faces that are drawn, on a road on the road itself. */
  h = (x: number, z: number): number => { const s = this.at(x, z); if (s) { const X0 = s.ix * SQUARE, Z0 = s.iz * SQUARE, i = Math.min(CELLS - 1, Math.floor((x - X0) / GRID)), j = Math.min(CELLS - 1, Math.floor((z - Z0) / GRID)); const f = s.b.flag[j * CELLS + i]; if (f === 0) return heightIn(s.b.grid, X0, Z0, x, z); if (f === 3) { const q = this.land.road(x, z, this.q); if (!q.r || (q.d > q.r.walk + .05 && !q.bridge)) return heightIn(s.b.grid, X0, Z0, x, z) } } return this.land.h(x, z) + this.land.kerb(x, z) }
  private q = { d: 99, r: null as RoadLine | null, y: 0, s: 0, o: 0, bridge: false }
  road(x: number, z: number) { const q = this.land.road(x, z); return { d: q.d, r: q.r ? this.roads[q.r.i] : null, s: q.s } }
  /** The parts of the new roads that run into the old town, and a little further out: world.ts draws them up to the edge, traffic follows them. */
  intoTown() {
    const o: { id: string; name: string; w: number; walk: number; oneway: boolean; kind: 'main' | 'street'; p: [number, number][] }[] = []; for (const r of this.roads) { if (r.src.kind === 'path' || r.src.kind === 'farm' || r.id.startsWith('lama-')) continue; const P = r.p, a = P.findIndex(q => inTown(...q)); if (a < 0) continue; let b = P.length - 1; while (!inTown(...P[b])) b--; const S = r.src.s, from = P.findIndex((_, i) => S[i] >= S[a] - 170), to = P.findIndex((_, i) => S[i] >= Math.min(r.src.len, S[b] + 170) - .01); o.push({ id: 'out' + o.length, name: r.name, w: r.w, walk: r.src.dense?.some(q => q[0] < S[b] + 6) ? r.walk : 0, oneway: false, kind: r.kind === 'main' ? 'main' : 'street', p: P.slice(from, (to < 0 ? P.length - 1 : to) + 1).map((q): [number, number] => [q[0], q[1]]) }) } return o
  }
  /** Every alley there is, for the maps and the street sign. Written by scripts/peta/gang-peta.mjs together with the squares. */
  alleys: { name: string; w: number; stairs: boolean; p: [number, number][] }[] = []; /** when they are there */ onAlleys: (() => void) | null = null; private tiles = new Map<string, number[]>()
  private async fetchAlleys(root: string) {
    try { const r = await fetch(root + 'gang.json'); if (!r.ok) return; const d = await r.json() as { names: string[]; g: number[][] }; this.alleys = d.g.map(q => { const p: [number, number][] = []; for (let i = 3; i < q.length; i += 2) p.push([q[i] / 2, q[i + 1] / 2]); return { name: d.names[q[0]], w: q[1] / 10, stairs: !!q[2], p } })
      this.alleys.forEach((a, n) => { for (let i = 1; i < a.p.length; i++) { const [u, v] = [a.p[i - 1], a.p[i]]; for (let X = Math.floor((Math.min(u[0], v[0]) - 4) / 50); X <= Math.floor((Math.max(u[0], v[0]) + 4) / 50); X++) for (let Z = Math.floor((Math.min(u[1], v[1]) - 4) / 50); Z <= Math.floor((Math.max(u[1], v[1]) + 4) / 50); Z++) { const k = X + '_' + Z, l = this.tiles.get(k) ?? []; if (l[l.length - 1] !== n) l.push(n); this.tiles.set(k, l) } } }); this.onAlleys?.() } catch { /* the map shows the big roads only */ }
  }
  /** The alley you stand in, or right next to. */
  alleyAt(x: number, z: number): string | null { let best: string | null = null, b = 1.4; for (const n of this.tiles.get(Math.floor(x / 50) + '_' + Math.floor(z / 50)) ?? []) { const a = this.alleys[n]; for (let i = 1; i < a.p.length; i++) { const [u, v] = [a.p[i - 1], a.p[i]], dx = v[0] - u[0], dz = v[1] - u[1], t = Math.max(0, Math.min(1, ((x - u[0]) * dx + (z - u[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(u[0] + dx * t - x, u[1] + dz * t - z) - a.w / 2; if (d < b) { b = d; best = a.name } } } return best }
  /** The small line under the name: what people call this road, and the part of town. */
  areaName(x: number, z: number): string {
    const q = this.land.road(x, z), on = q.r && q.d < 4 + q.r.walk && !this.names.places.some(p => Math.hypot(x - p.x, z - p.z) < p.r) ? q.r.spoken : undefined; let best = '', b = 1.6; for (const d of this.names.districts) { const e = Math.hypot(x - d.x, z - d.z) / d.r; if (e < b) { b = e; best = d.name } }
    return [on, best].filter((t, i, a) => t && a.indexOf(t) === i).join(', ') || 'Kota Steenberg'
  }
  /** What the board on the corner says. */
  placeName(x: number, z: number): string {
    const q = this.land.road(x, z); for (const p of this.names.places) if (Math.hypot(x - p.x, z - p.z) < p.r) return p.spoken ?? p.name; const g = this.alleyAt(x, z); if (g && (!q.r || q.d > q.r.walk + .4)) return g; if (q.r && q.d < 4 + q.r.walk) return q.r.name
    let best = '', b = 1.15; for (const d of this.names.districts) { const e = Math.hypot(x - d.x, z - d.z) / d.r; if (e < b) { b = e; best = d.name } } if (best) { const k = this.names.kampung?.reduce<{ n: string; e: number }>((o, q) => { const e = Math.hypot(x - q.x, z - q.z) / q.r; return e < o.e ? { n: q.name, e } : o }, { n: '', e: 1 }); return k?.n || best } const grown = ({ sawah: 'Persawahan', jagung: 'Ladang jagung', bawang: 'Ladang bawang', 'kebun-sayur': 'Kebun sayur', 'kebun-apel': 'Kebun apel', 'kebun-bunga': 'Kebun bunga' } as Record<string, string>)[this.land.zone(x, z)]; if (grown) return grown; const a = Math.atan2(z, x); return this.land.base(x, z) < 60 ? 'Tepi hutan' : a > 1.2 && a < 2.9 ? 'Lereng Gunung Caping' : a < -.6 && a > -1.5 ? 'Lereng Gunung Kemul' : 'Hutan pinus'
  }
  /** `x, z`: the player. Everything else follows from there. */
  update(dt: number, x: number, z: number, cam: THREE.Camera, hour = 12, px = 720) {
    this.lamps?.update(dt, x, z, hour); this.roofs.update(cam, hour > 17.4 ? Math.min(1, (hour - 17.4) / .8) * (hour > 21.5 ? Math.max(.3, 1 - (hour - 21.5) / 3) : 1) : hour < 5.4 ? .3 + .25 * Math.max(0, 1 - Math.abs(hour - 4.8)) : 0, px); if (this.homes) this.homes.hour = hour
    if (dt > 0) { const k = 1 - Math.exp(-dt * 2), jump = Math.hypot(x - this.px, z - this.pz) > 60; this.vx = jump ? 0 : this.vx + ((x - this.px) / dt - this.vx) * k; this.vz = jump ? 0 : this.vz + ((z - this.pz) / dt - this.vz) * k; if (jump) this.t = 0 } this.px = x; this.pz = z; this.far?.update(cam.position.x, cam.position.z)
    if (this.inbox.length && this.soil) { const t = performance.now(); this.mount(this.inbox.shift()!); this.stats.longest = Math.max(this.stats.longest, performance.now() - t) }
    if ((this.t -= dt) <= 0) { this.t = .2; this.plan(); if (this.homes) for (const s of this.squares.values()) if (s.b.sq && !this.homes.has(s.key) && this.gap(s.ix, s.iz, x, z) < HOMES.in) this.homes.add(s.b.sq, s.b.net!); this.homes?.update(x, z, (i, j) => this.gap(i, j, x, z)) }
    const cx = cam.position.x, cz = cam.position.z; for (const s of this.squares.values()) if (s.soil) { const d = Math.hypot(Math.max(s.ix * SQUARE - cx, 0, cx - (s.ix + 1) * SQUARE), Math.max(s.iz * SQUARE - cz, 0, cz - (s.iz + 1) * SQUARE)), close = d < FINE + (s.soil.close ? 15 : 0); if (close !== s.soil.close) { s.soil.close = close; s.soil.mesh.geometry.setIndex(close ? s.soil.fine : s.soil.rough) } }
    this.wood?.update(cam, dt)
  }
  private gap(ix: number, iz: number, x: number, z: number) { return Math.hypot(Math.max(ix * SQUARE - x, 0, x - (ix + 1) * SQUARE), Math.max(iz * SQUARE - z, 0, z - (iz + 1) * SQUARE)) }
  private plan() {
    // fast riders see a little ahead of themselves
    const x = this.px + this.vx * 2.2, z = this.pz + this.vz * 2.2, want: [number, string, number, number, boolean][] = [], R = Math.ceil(WIDE.in / SQUARE) + 1, I = Math.floor(x / SQUARE), J = Math.floor(z / SQUARE), lim = HALF / SQUARE
    for (const s of [...this.squares.values()]) { const d = Math.min(this.gap(s.ix, s.iz, this.px, this.pz), this.gap(s.ix, s.iz, x, z)); if (d > WIDE.out || (!s.lite && d > NEAR.out)) { const again = d <= WIDE.out; this.unmount(s); if (again) want.push([d, s.key, s.ix, s.iz, true]) } }
    for (let i = I - R; i <= I + R; i++) for (let j = J - R; j <= J + R; j++) { if (i < -lim || j < -lim || i >= lim || j >= lim) continue; const d = Math.min(this.gap(i, j, x, z), this.gap(i, j, this.px, this.pz)), k = i + '_' + j, s = this.squares.get(k); if (d < NEAR.in) { if (!s || s.lite) want.push([d - 1000, k, i, j, false]) } else if (d < WIDE.in && !s) want.push([d, k, i, j, true]) }
    want.sort((a, b) => a[0] - b[0]); this.stats.wait = want.length; for (const [, k, i, j, lite] of want) { if (this.job > 2) break; const a = this.asked.get(k); if (a !== undefined && (a === false || lite)) continue; if (this.inbox.some(b => b.key === k && !b.ground === lite)) continue; this.asked.set(k, lite); this.job++; this.worker.postMessage({ t: 'square', ix: i, iz: j, lite, id: ++this.stats.made }) }
  }
  private geo(m: Mesh) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2)); if (m.col.length) g.setAttribute('color', new THREE.BufferAttribute(m.col, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.computeBoundingSphere(); return g }
  private mount(b: Built) {
    const [ix, iz] = b.key.split('_').map(Number), lite = b.splat.length === 0, old = this.squares.get(b.key); if (this.asked.get(b.key) === lite) this.asked.delete(b.key); if (old && !old.lite && lite) return; const d = this.gap(ix, iz, this.px, this.pz); if (d > WIDE.out || (!lite && d > NEAR.out)) return
    const s: Square = { key: b.key, ix, iz, lite, b, meshes: [], shades: [], ball: new THREE.Sphere(new THREE.Vector3(b.x, 0, b.z), 200), soil: null, layer: -1, holds: new Holds(b.solids, ix * SQUARE, iz * SQUARE), grove: Wood.grove(b.trees, b.tiles, ix * SQUARE, iz * SQUARE), lamps: b.lamps }
    if (!lite) {
      if (b.ground) { s.layer = this.soil.add(b.splat); const g = this.geo(b.ground), rough = new THREE.BufferAttribute(b.coarse!, 1); g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(b.ground.pos.length / 3).fill(Math.max(0, s.layer)), 1)); const m = new THREE.Mesh(g, this.soil.mat); m.receiveShadow = true; s.soil = { fine: g.index!, rough, mesh: m, close: true }; s.meshes.push(m) }
      for (const q of b.meshes) { const g = this.geo(q), mat = this.mats[q.mat] ?? this.mats.flat, m = new THREE.Mesh(g, mat); m.receiveShadow = q.mat !== 'lamp'; s.meshes.push(m); if (q.cast) { const c = new THREE.Mesh(g, mat); c.castShadow = true; c.position.set(b.x, 0, b.z); c.updateMatrixWorld(); c.matrixAutoUpdate = false; c.userData.cost = q.idx.length / 3; s.shades.push(c) } }
      for (const m of s.meshes) { m.position.set(b.x, 0, b.z); m.updateMatrix(); m.matrixAutoUpdate = false; this.group.add(m); m.updateMatrixWorld(); lepasBentuk(m.geometry) } if (s.soil) lepas(s.soil.rough); b.meshes = []; if (b.ground) b.ground = KOSONG; b.coarse = null /* only the graphics card needs them from here on */; const q = s.soil?.mesh.geometry.boundingSphere; if (q) { s.ball.center.set(b.x + q.center.x, q.center.y, b.z + q.center.z); s.ball.radius = q.radius } this.far?.covered(ix, iz, true); this.caster.version++
    }
    if (old) this.unmount(old, true); this.squares.set(b.key, s); this.wood.add(s.grove); this.version++; this.onSquare?.(s, true); b.splat = new Uint8Array(lite ? 0 : 1)
  }
  private unmount(s: Square, swap = false) { for (const m of s.meshes) { m.removeFromParent(); m.geometry.dispose() } if (s.layer >= 0) this.soil.drop(s.layer); this.wood.drop(s.grove); this.squares.delete(s.key); if (!s.lite && !swap) { this.far?.covered(s.ix, s.iz, false); this.caster.version++ } this.stats.dropped++; this.version++; this.onSquare?.(s, false) }
  private shade(s: SunSight) { const o: THREE.Object3D[] = []; for (const q of this.squares.values()) if (q.shades.length && s.ball(q.ball.center.x, q.ball.center.y, q.ball.center.z, q.ball.radius)) o.push(...q.shades); return o }
  /** Everything within sight of this place is there. */
  settled(x: number, z: number) { if (this.inbox.length) return false; for (const [a, b] of [[0, 0], [120, 0], [-120, 0], [0, 120], [0, -120]]) if (Math.abs(x + a) < HALF && Math.abs(z + b) < HALF && !this.at(x + a, z + b)) return false; if (this.homes) for (const h of this.homes.all.values()) { const d = this.gap(h.ix, h.iz, x, z); if (d < 90 && !this.homes.lengkap(h, d)) return false } return true }
  /** Beyond the last fields: how far outside, 0 within. */
  edge(x: number, z: number) { return Math.max(0, Math.abs(x) - HALF + 45, Math.abs(z) - HALF + 45) }
  dispose() { this.worker.terminate(); casters.delete(this.caster); for (const s of [...this.squares.values()]) this.unmount(s) }
}
export { LAYERS, inTown, oldTown }
