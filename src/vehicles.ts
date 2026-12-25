import * as THREE from 'three'
import { P2, V3, clamp, lerp, smooth, v3 } from './util'
import { Tukang } from './dinas-bodi'
import { bentuk, kunci, motor, semuaSpec } from './kendaraan/daftar'
import type { Bagian, Rias } from './kendaraan/jenis'

const C = (s: string) => new THREE.Color(s), W = C('#fff'), DARK = C('#17181a'), BLACK = C('#0d0d0f'), CHROME = C('#c4c8cb'), SEAL = C('#141517'), AMBER = C('#ee8f22'), RED = C('#c8201b'), PLASTIC = C('#2a2c2e')
type Part = 'paint' | 'trim' | 'glass' | 'head' | 'tail'
/** One face of a sheet. d = how far it sits below the surface, so windows, lamps and grilles get a real edge. null = left open on purpose (doorway). */
type Cell = { m: Part; c: THREE.Color; d?: number; k?: THREE.Color } | null
type Face = { a: V3; b: V3; c: V3; m: Part; col: THREE.Color; s: number }
const PAINT: Cell = { m: 'paint', c: W }, cell = (c: THREE.Color, d = 0, m: Part = 'trim', k = BLACK): Cell => ({ m, c, d, k })
/** Paint atlas, so later paint textures can put dirt, stripes or our own lettering on each side. u,v = 0..1 inside a region; left/right read correctly from outside. */
export const PAINT_UV = { left: [0, 0, 1, .25], right: [0, .25, 1, .5], top: [0, .5, 1, .75], front: [0, .75, .5, 1], back: [.5, .75, 1, 1] } as const

/**
 * Collects the faces of a vehicle. Everything put in here is closed: sheets that meet share the same points, small parts have caps.
 * Normals are worked out at the end from faces that touch, so a curved body looks smooth and real edges stay sharp.
 */
export class Shell {
  f: Face[] = []; s = 0; crease: number[] = [.6]
  /** Start a new part. Faces only blend with faces of the same part, up to `deg` degrees apart. */
  part(deg = 40) { this.s = this.crease.length; this.crease.push(Math.cos((deg * Math.PI) / 180)); return this }
  tri(a: V3, b: V3, c: V3, m: Part, col: THREE.Color) { this.f.push({ a, b, c, m, col, s: this.s }) }
  quad(a: V3, b: V3, c: V3, d: V3, m: Part, col: THREE.Color) {
    if (a.distanceToSquared(c) <= b.distanceToSquared(d)) { this.tri(a, b, c, m, col); this.tri(a, c, d, m, col) } else { this.tri(a, b, d, m, col); this.tri(b, c, d, m, col) }
  }
  /** Grid P[i][j], seen from outside: i runs to the right, j runs up. */
  sheet(P: V3[][], cellAt: (i: number, j: number) => Cell) {
    const n = P.length - 1, m = P[0].length - 1, N = P.map((r, i) => r.map((p, j) => { const q = v3().subVectors(P[Math.min(n, i + 1)][j], P[Math.max(0, i - 1)][j]).cross(v3().subVectors(P[i][Math.min(m, j + 1)], P[i][Math.max(0, j - 1)])); if (Math.abs(p.x) < 1e-6) q.x = 0; return q.normalize() }))
    const at = (i: number, j: number, d: number) => d ? P[i][j].clone().addScaledVector(N[i][j], -d) : P[i][j], T = P.slice(1).map((_, i) => P[0].slice(1).map((_, j) => cellAt(i, j)))
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const c = T[i][j]; if (!c) continue; const d = c.d ?? 0, S = (a: V3, b: V3, e: V3, f: V3) => this.quad(a, b, e, f, 'trim', c.k ?? BLACK), up = (x: number, y: number) => { const o = T[x]?.[y]; return o ? o.d ?? 0 : d }
      this.quad(at(i, j, d), at(i + 1, j, d), at(i + 1, j + 1, d), at(i, j + 1, d), c.m, c.c)
      let e = up(i + 1, j); if (e < d) S(at(i + 1, j, d), at(i + 1, j, e), at(i + 1, j + 1, e), at(i + 1, j + 1, d))
      e = up(i - 1, j); if (e < d) S(at(i, j, e), at(i, j, d), at(i, j + 1, d), at(i, j + 1, e))
      e = up(i, j + 1); if (e < d) S(at(i, j + 1, d), at(i + 1, j + 1, d), at(i + 1, j + 1, e), at(i, j + 1, e))
      e = up(i, j - 1); if (e < d) S(at(i, j, e), at(i + 1, j, e), at(i + 1, j, d), at(i, j, d))
    }
  }
  /** Joins two lines that have a different number of points (A below, B above), without leaving a crack. */
  zip(A: V3[], B: V3[], cellAt: (centre: V3, tri: V3[]) => Cell) {
    let i = 0, j = 0; const q = v3(); while (i < A.length - 1 || j < B.length - 1) {
      const a = i < A.length - 1 && (j === B.length - 1 || A[i + 1].distanceToSquared(B[j]) <= A[i].distanceToSquared(B[j + 1])), P = a ? [A[i], A[i + 1], B[j]] : [A[i], B[j + 1], B[j]]
      const c = cellAt(q.copy(P[0]).add(P[1]).add(P[2]).divideScalar(3), P); if (c) this.tri(P[0], P[1], P[2], c.m, c.c); a ? i++ : j++
    }
  }
  /** Rings of points joined into a closed solid. Rings turn left around the direction of travel. */
  loft(R: V3[][], m: Part, col: THREE.Color) {
    const n = R[0].length; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; this.quad(R[j][i], R[j][k], R[j + 1][k], R[j + 1][i], m, col) }
    for (const [r, s] of [[R[0], -1], [R[R.length - 1], 1]] as const) for (let i = 1; i < n - 1; i++) s > 0 ? this.tri(r[0], r[i], r[i + 1], m, col) : this.tri(r[0], r[i + 1], r[i], m, col)
  }
  /** Closed bar. */
  tube(a: V3, b: V3, r0: number, r1: number, m: Part, col: THREE.Color, n = 6) { const [x, y] = basis(v3().subVectors(b, a)); this.loft([ring(a, x, y, r0, r0, n), ring(b, x, y, r1, r1, n)], m, col) }
  /** Closed block: centre, right, up, then full sizes. */
  block(c: V3, r: V3, u: V3, w: number, h: number, d: number, m: Part, col: THREE.Color, taper = 1) {
    const n = v3().crossVectors(r, u), P = (x: number, y: number, z: number, t = 1) => c.clone().addScaledVector(r, (x * w * t) / 2).addScaledVector(u, (y * h * t) / 2).addScaledVector(n, (z * d) / 2)
    this.loft([[P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1)], [P(-1, -1, 1, taper), P(1, -1, 1, taper), P(1, 1, 1, taper), P(-1, 1, 1, taper)]], m, col)
  }
  /** Round lamp or badge-like button that bulges out along n. */
  lens(c: V3, n: V3, r: number, h: number, m: Part, col: THREE.Color, k = 10) { const [x, y] = basis(n), q = n.clone().normalize(), P = (t: number) => c.clone().addScaledVector(q, h * t); this.loft([ring(P(-1.2), x, y, r, r, k), ring(P(.35), x, y, r, r, k), ring(P(1), x, y, r * .55, r * .55, k)], m, col) }
  /** A rounded outline around c: sq = 2 is an ellipse, higher is boxier. For `loft`. */
  ring(c: V3, x: V3, y: V3, rx: number, ry: number, n: number, sq = 2) { return ring(c, x, y, rx, ry, n, sq) }
  /** A wheel with its middle at o, see wheelInto. */
  roda(R: number, w: number, o = v3(), style = 0, both = false) { wheelInto(this, R, w, o, style, both) }
  /** Flip everything added since `from` to the other side of the car. */
  mirror(from: number) { for (let i = from; i < this.f.length; i++) { const f = this.f[i], q = (p: V3) => v3(p.x ? -p.x : 0, p.y, p.z), b = q(f.b); f.a = q(f.a); f.b = q(f.c); f.c = b } }
  build(L: number, Wd: number, H: number, bend: (p: V3) => V3 = p => p) {
    type Hit = { u: V3; w: number; s: number }; const at = new Map<string, Hit[]>(), key = (p: V3) => `${Math.round(p.x * 2e4) || 0},${Math.round(p.y * 2e4) || 0},${Math.round(p.z * 2e4) || 0}`, live: { v: V3[]; k: string[]; u: V3; f: Face }[] = [], e1 = v3(), e2 = v3(), out: Partial<Record<Part, Buf>> = {}
    for (const f of this.f) {
      const v = [f.a, f.b, f.c].map(p => bend(p.clone())), k = v.map(key); if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue
      const u = v3().subVectors(v[1], v[0]).cross(v3().subVectors(v[2], v[0])); if (u.lengthSq() < 1e-16) continue; u.normalize(); live.push({ v, k, u, f })
      for (let i = 0; i < 3; i++) { const w = e1.subVectors(v[(i + 1) % 3], v[i]).angleTo(e2.subVectors(v[(i + 2) % 3], v[i])), h = at.get(k[i]); h ? h.push({ u, w, s: f.s }) : at.set(k[i], [{ u, w, s: f.s }]) }
    }
    const n = v3(); for (const t of live) { const b = (out[t.f.m] ??= new Buf()); for (let i = 0; i < 3; i++) { n.set(0, 0, 0); for (const h of at.get(t.k[i])!) if (h.s === t.f.s && h.u.dot(t.u) > this.crease[h.s]) n.addScaledVector(h.u, h.w); n.normalize(); b.add(t.v[i], n, paintUV(t.v[i], t.u, L, Wd, H), t.f.col) } }
    return out
  }
}
class Buf {
  p: number[] = []; n: number[] = []; t: number[] = []; c: number[] = []; ix: number[] = []; private seen = new Map<string, number>()
  add(p: V3, n: V3, t: P2, c: THREE.Color) {
    const k = [p.x, p.y, p.z, n.x, n.y, n.z, t[0], t[1], c.r, c.g, c.b].map(q => Math.round(q * 5e3)).join(); let i = this.seen.get(k)
    if (i === undefined) { i = this.p.length / 3; this.seen.set(k, i); this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.t.push(t[0], t[1]); this.c.push(c.r, c.g, c.b) } this.ix.push(i)
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.ix); return g }
}
/** Which side of the car a face belongs to, and where on that side. */
function paintUV(p: V3, n: V3, L: number, Wd: number, H: number): P2 {
  const a = p.z / L + .5, x = p.x / Wd + .5, y = p.y / H, on = (r: readonly number[], u: number, v: number): P2 => [lerp(r[0], r[2], clamp(u, .002, .998)), lerp(r[1], r[3], clamp(v, .004, .996))]
  if (Math.abs(n.y) > .75) return on(PAINT_UV.top, a, x); if (Math.abs(n.x) >= Math.abs(n.z)) return n.x > 0 ? on(PAINT_UV.left, 1 - a, y) : on(PAINT_UV.right, a, y); return n.z > 0 ? on(PAINT_UV.front, x, y) : on(PAINT_UV.back, 1 - x, y)
}
function basis(d: V3): [V3, V3] { const w = d.clone().normalize(), s = Math.abs(w.y) > .9 ? v3(1, 0, 0) : v3(0, 1, 0), x = v3().crossVectors(s, w).normalize(); return [x, v3().crossVectors(w, x)] }
/** Rounded ring. sq = 2 is an ellipse, higher is boxier. */
function ring(c: V3, x: V3, y: V3, rx: number, ry: number, n: number, sq = 2) { const e = 2 / sq; return Array.from({ length: n }, (_, i) => { const t = ((i + .5) / n) * Math.PI * 2, a = Math.cos(t), b = Math.sin(t); return c.clone().addScaledVector(x, Math.sign(a) * Math.pow(Math.abs(a), e) * rx).addScaledVector(y, Math.sign(b) * Math.pow(Math.abs(b), e) * ry) }) }

export type Spec = {
  L: number; W: number; H: number; sill: number; belt: number; hood: number; tail: number; R: number; zf: number; zr: number
  /** Cabin: rear base, front base, rear roof edge, front roof edge (z). */ g: [number, number, number, number]
  /** Side windows, front to back, as [front z, rear z] at the belt line. */ win: P2[]
  /** Door gaps (z). */ gaps: number[]
  bow: number; rc: number; rl: number; rcb: number; rlb: number; roof: number; lamp: [number, number]; pillar: 'black' | 'paint'; arch: 'black' | 'paint'; van?: boolean; bed?: boolean; boot?: boolean
  /** Vehicles with a job, see dinas-data.ts. like: shape and details of that model. plate: colour of the number plates, with white marks. truk: a lorry, chassis in sight, no roll bar. grille: half its width. deck: height of the load floor. */ like?: string; plate?: string; truk?: boolean; grille?: number; deck?: number
  /** What stands on the load floor: from y to y, from z to z. tall: with all of that. door: where one gets in (z). tyre: width. */ box?: [number, number, number, number]; tall?: number; door?: number; tyre?: number
}
// Our own designs: proportions of everyday cars here, but no real brand shapes or badges. They stand in kendaraan/pribadi.ts, kendaraan/niaga.ts and dinas-data.ts.
export const SPECS: Record<string, Spec> = semuaSpec()
/** Where one gets in, seen from the middle: beside the driver in a long vehicle. */
export const doorOf = (c: { m: Model } | undefined) => c?.m.spec.door ?? .1
/** Wheel: tyre with rounded shoulders, dished rim, spokes; closed on the inside too. Outer face looks to +x; `both` gives a rim on each side (scooters). */
function wheelInto(b: Shell, R: number, w: number, o: V3, style = 0, both = false) {
  const n = 16, X = v3(1, 0, 0), P = (x: number, r: number) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return v3(o.x + x, o.y + Math.cos(t) * r, o.z + Math.sin(t) * r) }), h = w / 2, S = (a: V3[], c: V3[], col: THREE.Color) => { for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(a[i], a[k], c[k], c[i], 'trim', col) } }, tyre = C('#161617'), rim = C(style ? '#8f9497' : '#3c3f42')
  b.part(50); const D = P(-h * .78, R), E = P(h * .78, R); S(D, E, C('#1b1b1c'))
  for (const s of [1, -1]) {
    const F = P(h * s, R * .9), G = P(h * .96 * s, R * .68), I = P(h * .5 * s, R * .6), J = P(h * .62 * s, R * .16), Q = (a: V3[], c: V3[], col: THREE.Color) => s > 0 ? S(a, c, col) : S(c, a, col), cap = (r: V3[], col: THREE.Color) => { for (let i = 1; i < n - 1; i++) s > 0 ? b.tri(r[0], r[i], r[i + 1], 'trim', col) : b.tri(r[0], r[i + 1], r[i], 'trim', col) }
    Q(s > 0 ? E : D, F, tyre); if (s < 0 && !both) { cap(F, C('#242527')); continue } Q(F, G, tyre); Q(G, I, CHROME); Q(I, J, rim); cap(J, CHROME)
  }
  if (!style) for (const s of both ? [1, -1] : [1]) for (let i = 0; i < 5; i++) { const a = i * 1.2566, u = v3(0, Math.cos(a), Math.sin(a)), q = X.clone().multiplyScalar(s); b.part(20); b.block(o.clone().addScaledVector(u, R * .36).addScaledVector(q, h * .66), v3().crossVectors(u, q), u, R * .17, R * .56, h * .3, 'trim', CHROME, .8) }
}
function wheel(R: number, w: number, style = 0, both = false) { const b = new Shell(); wheelInto(b, R, w, v3(), style, both); return b.build(1, 1, 1).trim!.geo() }
export type Model = { /** its key, see kendaraan/daftar.ts */ id: string; paint: THREE.BufferGeometry; trim: THREE.BufferGeometry; glass: THREE.BufferGeometry; head: THREE.BufferGeometry; tail: THREE.BufferGeometry; wheel: THREE.BufferGeometry; spec: Spec; /** painted sides, laid out as in PAINT_UV */ skin?: THREE.Texture
  /** Wheel centre, in from the side of the body. */ track: number
  /** Lamp centres on the left side (+x); mirror x for the right side. */ lampAt: { head: V3; tail: V3 } }

/** A copy of your own. What still borrows its body gets one of those with its own name, numbers and lettering. */
export function carModel(id: string): Model { id = kunci(id); const D = bentuk(id); return dress(id, buildCar(D.badanDari)) }
const dress = (id: string, m: Model): Model => (m.id === id ? m : { ...m, id, spec: SPECS[id], skin: bentuk(id).kulit?.(SPECS[id]) })
function buildCar(id: string): Model {
  const s = SPECS[id], D = bentuk(id), rias: Rias = D.rias ?? {}, b = new Shell(), polos = D.roda && (() => { const q = new Shell(); D.roda!(q, s.R, s.tyre ?? .19); return q.build(1, 1, 1).trim!.geo() })
  if (D.bangun) { const at = D.bangun(b, s, new Tukang(b)); b.s = 1; D.bodi?.(new Tukang(b), s, b); const g = b.build(s.L, s.W, s.tall ?? s.H), none = () => new Buf().geo(); return { id, paint: g.paint!.geo(), trim: g.trim!.geo(), glass: g.glass?.geo() ?? none(), head: g.head?.geo() ?? none(), tail: g.tail?.geo() ?? none(), wheel: polos?.() ?? wheel(s.R, s.tyre ?? .19, s.van || s.bed ? 1 : 0), spec: s, skin: D.kulit?.(s), track: .135, lampAt: at } }
  const h = s.L / 2, hw = s.W / 2, AR = s.R + .065, track = .135, [b0, b1, r0, r1] = s.g, hatchback = !s.boot && !s.bed, X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1)
  // ---- plan outline of half the body, from the middle of the nose round the side to the middle of the tail
  type Col = { x: number; z: number; nx: number; nz: number; gap?: boolean; zone: 'F' | 'S' | 'B' }
  const cols: Col[] = [], xc = hw - s.rc, zc = h - s.bow - s.rl, xb = hw - s.rcb, bowB = s.bed ? .01 : .045, zb = -(h - bowB - s.rlb)
  const xg = rias.lebar ?? s.grille ?? .3, xl = xg + .035
  for (const x of [0, xg * .5, xg, xl, xc]) { if (x > xc) continue; const g = (2 * s.bow * x) / (xc * xc), q = Math.hypot(g, 1); cols.push({ x, z: h - s.bow * (x / xc) ** 2, nx: g / q, nz: 1 / q, zone: 'F' }) }
  for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2, q = Math.hypot(Math.sin(a) / s.rc, Math.cos(a) / s.rl); cols.push({ x: xc + s.rc * Math.sin(a), z: zc + s.rl * Math.cos(a), nx: Math.sin(a) / s.rc / q, nz: i === 4 ? 0 : Math.cos(a) / s.rl / q, zone: i === 4 ? 'S' : 'F' }) }
  const must: { z: number; gap?: boolean }[] = [{ z: b1 }, ...(s.boot ? [{ z: b0 }] : []), ...(s.bed ? [{ z: b0, gap: true }, { z: b0 - .03 }] : []), ...(rias.pintuBuka ? [{ z: .5 }, { z: -.32 }] : []), ...s.gaps.flatMap(z => [{ z: z + .006, gap: true }, { z: z - .006 }])]
  const side = [...must]; for (const c of [s.zf, s.zr]) for (let i = 0; i <= 8; i++) { const z = c + AR * Math.cos((i / 8) * Math.PI); if (i % 8 === 0 || !must.some(m => Math.abs(m.z - z) < .045)) side.push({ z }) }
  side.sort((p, q) => q.z - p.z); for (const q of side) cols.push({ x: hw, z: q.z, nx: 1, nz: 0, gap: q.gap, zone: 'S' })
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI / 2, q = Math.hypot(Math.cos(a) / s.rcb, Math.sin(a) / s.rlb); cols.push({ x: xb + s.rcb * Math.cos(a), z: zb - s.rlb * Math.sin(a), nx: Math.cos(a) / s.rcb / q, nz: -Math.sin(a) / s.rlb / q, zone: 'B' }) }
  const XB = s.bed ? [xb, .3, 0] : [xb, xb - .025, xb - .037, .24, 0]; XB.forEach((x, i) => cols.push({ x, z: -h + bowB * (x / xb) ** 2, nx: ((2 * bowB * x) / (xb * xb)) * 1, nz: -1, gap: !s.bed && i === 1, zone: 'B' }))
  const K = cols.length - 1, kA = cols.findIndex(c => c.zone === 'S' && Math.abs(c.z - b1) < 1e-9), kC = hatchback ? K : cols.findIndex(c => c.zone === 'S' && Math.abs(c.z - b0) < 1e-9)
  // ---- heights: ten lines from the bumper lip up to the shoulder; over the wheels the lower lines squeeze above the arch
  const Yb = s.sill + (s.van ? .3 : .33), low = (z: number) => { for (const c of [s.zf, s.zr]) { const d = Math.abs(z - c) / AR; if (d < 1) return s.sill + (s.R + AR - s.sill) * Math.sqrt(1 - d * d) } return s.sill }
  const top = (z: number) => { if (z > b1) return lerp(s.belt, s.hood, Math.pow(clamp((z - b1) / (h - b1)), 1.35)); if (s.bed) return z > b0 - .02 ? s.belt : s.tail; const t = clamp((b1 - z) / (b1 - (hatchback ? zb : b0))); return lerp(s.belt, s.boot ? lerp(s.belt, s.tail, .6) : s.tail, t * t) + (s.boot && z < b0 ? (s.tail - lerp(s.belt, s.tail, .6)) * smooth(b0, -h + .1, z) : 0) }
  const SO = [-.05, -.012, .002, .006, .006, -.006, .008, -.012, -.042], AO = [.016, .018, .014, .01, .008], FO = s.van ? [-.05, -.01, 0, 0, -.03, -.035, -.045, -.06, -.1] : [-.075, -.015, 0, -.004, -.032, -.042, -.066, -.092, -.15], BO = s.bed ? [-.03, -.01, 0, 0, -.02, -.02, -.02, -.02, -.03] : s.boot ? [-.075, -.015, 0, -.004, -.03, -.03, -.03, -.02, -.05] : [-.06, -.012, 0, -.004, -.03, -.034, -.042, -.055, -.085]
  const wall = cols.map(c => {
    const lo = c.zone === 'S' ? low(c.z) : s.sill, t = top(c.z), up = (f: number) => Yb + .022 + f * (t - Yb - .022), y = [s.sill, s.sill + .075, lerp(s.sill, Yb, .58), Yb, Yb + .022, up(s.lamp[0]), up(s.lamp[1]), up(.95), t], a = smooth(0, .14, lo - s.sill)
    return y.map((q, j) => { const v = j < 6 && lo > s.sill ? lo + ((q - s.sill) * (y[6] - lo)) / (y[6] - s.sill) : q, e = lerp(SO[j], AO[j] ?? SO[j], AO[j] === undefined ? 0 : a), o = e * c.nx * c.nx + (c.nz > 0 ? FO[j] : BO[j]) * c.nz * c.nz; return v3(c.x < 1e-9 ? 0 : c.x + c.nx * o, v, c.z + c.nz * o) })
  })
  // ---- what each face of the wall is
  const GL = C('#ffffff'), lampBack = C('#878d91'), stripe = C('#f1ede0')
  const skin = (k: number, j: number, sd: number): Cell => {
    const c = cols[k], e = cols[k + 1], x = (c.x + e.x) / 2, z = (c.z + e.z) / 2, front = c.zone === 'F', back = c.zone === 'B', arch = low(z) > s.sill + .01, corner = front && k >= cols.findIndex(q => q.x === xc)
    if (c.gap && (j > 0 || s.bed) && j < 8) return cell(BLACK)
    if (rias.pintuBuka && sd > 0 && z < .5 && z > -.32 && c.zone === 'S' && j > 0) return null
    if (j === 0) return arch && s.arch === 'paint' ? PAINT : cell(PLASTIC)
    if (s.truk && c.zone === 'S' && z < b0 && j < 4) return cell(C('#1c1e20'), .13)
    if (s.arch === 'black' && (j === 1 || (arch && j < 3))) return cell(PLASTIC)
    if (front) {
      if (j === 1 && x < xg && !s.van) return cell(BLACK, .03)
      if (s.bed && j < 4) return cell(j === 3 ? BLACK : C('#3a3d40')); if (j === 3) return cell(SEAL)
      if (j === 5) { if (x < xg) return cell(BLACK, s.van ? .028 : .035); if (x > xl && k < cols.findIndex(q => q.zone === 'S') - 1) return cell(corner && x > xc + s.rc * .8 ? AMBER : lampBack, .028, 'trim', C('#5b6063')) }
      if (s.van && j === 5) return cell(DARK, .028)
    }
    if (back) {
      if (j === 3) return cell(SEAL); if (s.bed && j < 3) return cell(C('#3a3d40')); const lampy = s.bed ? x > .7 : x > xb - .001
      if (lampy && (s.boot || s.bed ? j === 5 : rias.lampuTinggi ? j >= 4 && j < 7 : j === 5)) return rias.lampuTinggi && j === 4 ? cell(C('#e9e9e4'), -.01, 'trim', DARK) : cell(RED, -.01, 'tail', DARK)
      if (lampy && !s.boot && !s.bed && !rias.lampuTinggi && j === 4) return cell(AMBER, -.01, 'trim', DARK)
      if (s.boot && lampy && j === 4) return cell(AMBER, -.01, 'trim', DARK)
    }
    if (rias.garis && !front && j === 4) return cell(stripe)
    if (rias.lis && c.zone === 'S' && j === 3 && !arch) return cell(PLASTIC)
    return PAINT
  }
  // ---- lid: closes the space between the shoulder and the cabin (bonnet or boot), with a real shut line
  const xs = hw + SO[8], cr = s.van ? .02 : .045, bowW = s.van ? .1 : .19, lid = (k0: number, k1: number, kBase: number, zBase: number, bowZ: number, crown: number, edge: number) => {
    const G: V3[][] = []; for (let k = k0; k <= k1; k++) { const c = cols[k], p = wall[k][8], w = 1 - clamp(Math.abs(p.z - zBase) / Math.abs(edge - zBase)), fw = Math.pow(w, 1.5), pt = (x: number, z: number, d: number) => { const q = clamp(x / xs); return v3(x < 1e-9 ? 0 : x, p.y + d * .35 + crown * (1 - q * q) * smooth(0, .34, Math.abs(edge - z)), z + bowZ * (1 - q * q) * fw) }, row = [p.clone()]
      const base = k === kBase, nx = base ? 1 : c.nx, nz = base ? 0 : c.nz; for (const d of [.035, .047]) row.push(pt(Math.max(0, p.x - nx * d), p.z - nz * d, d === .035 ? .035 : .035)); const qx = row[2].x, qz = p.z - nz * .047; for (const f of [.62, 0]) row.push(pt(qx * f, qz, .035)); if (base) row[0] = p; G.push(row) }
    return G
  }
  const tag = (m: number, dark = true): Cell => m === 1 && dark ? cell(BLACK) : PAINT
  // ---- cabin ring: bottom point, top point and what sits between two neighbours
  type Post = { b: V3; t: V3; n: P2; seg: 'glass' | 'seal' | 'pillar' | 'paint' }
  const yr = (z: number) => s.H - .062 - .035 * Math.pow(Math.abs((z - (r0 + r1) / 2) / ((r1 - r0) / 2)), 2.4), xr = hw * s.roof, rt = .07, posts: Post[] = [], bowT = s.van ? .05 : .075
  const P = (bx: number, by: number, bz: number, tx: number, tz: number, nx: number, nz: number, seg: Post['seg']) => posts.push({ b: v3(bx, by, bz), t: v3(tx, yr(tz), tz), n: [nx, nz], seg })
  const front = lid(0, kA, kA, b1, bowW, cr, h + FO[8]), edgeF = front[kA], fy = (x: number) => { const q = clamp(x / xs); return [s.belt + .012 + cr * (1 - q * q), b1 + bowW * (1 - q * q)] }
  const ws = (f: number, seg: Post['seg'], nx = f * .25) => { const x = xs * f, [y, z] = fy(x); P(x, y, z, xr * f, r1 + bowT * (1 - f * f), nx, 1, seg) }
  ws(0, 'glass'); ws(.5, 'glass'); ws(.885, 'seal'); ws(.905, 'paint'); ws(.975, 'paint', .6)
  const zEnd = hatchback ? zb : b0, sideAt = (z: number, seg: Post['seg'], nz = 0) => { const L = b1 - zEnd, t = clamp((b1 - z) / L), a = r1 - .02 - b1, e = r0 + (hatchback ? rt : .03) - zEnd, k = (q: number) => Math.max(1, Math.min(3.4, (.8 * L) / Math.max(.01, Math.abs(q)))); P(xs, top(z), z, xr, z + a * Math.pow(1 - t, k(a)) + e * Math.pow(t, k(e)), 1, nz, seg) } // door posts stay near upright, only the ends lean
  sideAt(b1 - .035, 'paint', .5); for (const [i, [a, e]] of s.win.entries()) { sideAt(a + .014, 'seal'); sideAt(a, 'glass'); sideAt(e, 'seal'); sideAt(e - .014, i < s.win.length - 1 ? 'pillar' : 'paint') }
  if (hatchback) { sideAt(zb, 'paint'); const at = (x: number, seg: Post['seg'], a: number) => { const c = Math.min(1, x / xb), z = -h + bowB * c * c + -BO[8]; P(x, s.tail, z, (xr - rt) * c, r0 - bowT * .4 * (1 - c * c), Math.sin(a), -Math.cos(a), seg) }
    for (const i of [1, 2, 3]) { const a = (i / 4) * Math.PI / 2, k = cols.findIndex(c => c.zone === 'B') + i, p = wall[k][8]; P(p.x, p.y, p.z, xr - rt + rt * Math.cos(a), r0 + rt - rt * Math.sin(a), Math.cos(a), -Math.sin(a), 'paint') } at(xb, 'paint', .15); at(xb * .93, 'seal', .1); at(xb * .9, 'glass', .1); at(xb * .45, 'glass', .05); at(0, 'glass', 0) }
  else { const bw = s.boot ? .1 : 0, at = (f: number, seg: Post['seg'], nx = f * .2) => P(xs * f, top(b0) + (s.boot ? .012 + cr * .6 * (1 - f * f) : 0), b0 - bw * (1 - f * f), xr * f, r0 - bowT * .5 * (1 - f * f), nx, -1, seg); sideAt(b0 + .035, 'paint', -.5); at(.975, 'paint', .6); at(.905, 'seal'); at(.885, 'glass'); at(.45, 'glass'); at(0, 'glass') }
  const V = [.055, .1, .5, .875, .915, 1], cab = posts.map(p => V.map(v => { const q = p.b.clone().lerp(p.t, v), l = Math.hypot(p.n[0], p.n[1]), o = (.022 * Math.sin(Math.PI * v) - .01 * (1 - v)) / l; if (p.b.x > 1e-9) q.x += p.n[0] * o; q.z += p.n[1] * o; return q }))
  const glassAt = (c: number, j: number, sd: number): Cell => { const g = posts[c].seg, z = (posts[c].b.z + posts[c + 1].b.z) / 2, sideW = posts[c].n[0] === 1 && posts[c + 1].n[0] === 1; if (rias.pintuBuka && sd > 0 && sideW && z < .5 && z > -.32 && j < 4) return null; if (j === 4 || g === 'paint') return PAINT; if (g === 'pillar') return s.pillar === 'black' ? cell(SEAL) : PAINT; return g === 'seal' || j === 0 || j === 3 ? cell(SEAL) : cell(GL, .013, 'glass', SEAL) }
  // ---- roof: edge, gutter, then a gentle dome
  const zm = (r0 + r1) / 2, hl = (r1 - r0) / 2 + .05, roof = cab.map(q => { const t = q[5], f = (d: number, y: number) => v3(t.x * (1 - d / xr), t.y + y, zm + (t.z - zm) * (1 - d / hl)), e = f(.12, .042), xe = xr - .12, ze = cab[0][5].z - zm, dome = (g: number) => { const x = e.x * g; return v3(x, e.y + .032 * (1 - clamp(x / xe) ** 2) * (1 - clamp(Math.abs(e.z - zm) / (ze * (1 - .12 / hl))) ** 4), e.z) }; return [t, f(.045, .026), dome(1), dome(.5), dome(0)] })
  const xi = hw - .37, floor = cols.map((c, k) => { const o = wall[k][0], x = Math.min(xi, o.x * .72), a = c.zone === 'S' ? low(c.z) : s.sill; return [v3(0, s.sill, o.z), v3(x, s.sill, o.z), v3(x, a, o.z), o] })
  const door = new Set<V3>(); if (rias.pintuBuka) { cols.forEach((c, k) => { if (c.zone === 'S' && c.z < .5 + 1e-9 && c.z > -.32 - 1e-9) door.add(wall[k][8]) }); posts.forEach((p, i) => { if (p.n[0] === 1 && p.b.z < .5 + 1e-9 && p.b.z > -.32 - 1e-9) door.add(cab[i][0]) }) }
  const box = (sd: number) => { // half the body; run once per side so left and right may differ
    b.sheet(wall, (k, j) => skin(k, j, sd)); b.sheet(floor, (k, j) => cell(j === 0 || low((cols[k].z + cols[k + 1].z) / 2) <= s.sill ? C('#1a1b1d') : BLACK))
    b.sheet(front, (k, m) => tag(m)); let base = [...edgeF].reverse(); for (let k = kA + 1; k <= kC; k++) base.push(wall[k][8])
    if (s.boot) { const g = lid(kC, K, kC, b0, -.1, cr * .6, -h - BO[8]); b.sheet(g, (k, m) => tag(m)); base.push(...g[0].slice(1)) }
    if (s.bed) { // load bed: rim, four inner walls and a ribbed floor
      const zi = b0 - .085, bw = .055, yf = s.deck ?? .745, inn: V3[] = [v3(0, s.tail, zi)]; const S0 = kC + 1; for (let k = S0; k <= K; k++) { const c = cols[k], p = wall[k][8], q = Math.hypot(c.nx, c.nz); inn.push(k === S0 ? v3(p.x - bw, s.tail, zi) : v3(Math.max(0, p.x - (c.nx / q) * bw), s.tail, p.z - (c.nz / q) * bw)) } inn[inn.length - 1].x = 0
      const A = [wall[kC][8], v3(wall[kC][8].x - bw, s.belt, b0), v3(0, s.belt, b0)], B = [wall[S0][8], inn[1], inn[0]]; b.sheet([A, B], () => cell(BLACK)); base.push(A[1], A[2]); b.sheet(inn.slice(1).map((q, i) => [wall[S0 + i][8], q]), () => PAINT); const dn = inn.map(q => v3(q.x, yf, q.z)), bed = C('#474b4e')
      b.part(25); b.sheet(inn.map((q, i) => [q, dn[i]]), () => cell(bed)); b.sheet(dn.slice(1).map(q => [q, v3(0, yf, q.z)]), () => cell(bed)); b.s = 1; for (const x of [.14, .36, .58]) { b.part(20); b.block(v3(x, yf + .008, (zi - h) / 2 + .02), X, Y, .06, .022, h + zi - .12, 'trim', C('#565b5e')) } b.s = 1
    }
    b.zip(base, cab.map(c => c[0]), (q, t) => rias.pintuBuka && sd > 0 && t.every(p => door.has(p)) ? null : q.z > b1 - .02 || (s.bed && q.z < b0 + .02) ? cell(DARK) : cell(SEAL)); b.sheet(cab, (c, j) => glassAt(c, j, sd)); b.sheet(roof, () => PAINT)
    if (rias.pintuBuka && sd > 0) { // the open side door every angkot drives around with: a real space with a bench, not a black patch
      const ka = cols.findIndex(c => c.zone === 'S' && Math.abs(c.z - .5) < 1e-9), kb = cols.findIndex(c => c.zone === 'S' && Math.abs(c.z + .32) < 1e-9), side = posts.map((p, i) => i).filter(i => posts[i].n[0] === 1 && posts[i].b.z < .5 + 1e-9 && posts[i].b.z > -.32 - 1e-9), ca = side[0], cb = side[side.length - 1]
      const loop: V3[] = []; for (let k = ka; k <= kb; k++) loop.push(wall[k][1]); for (let j = 2; j <= 8; j++) loop.push(wall[kb][j]); for (let j = 0; j <= 4; j++) loop.push(cab[cb][j]); for (let c = cb - 1; c >= ca; c--) loop.push(cab[c][4]); for (let j = 3; j >= 0; j--) loop.push(cab[ca][j]); for (let j = 8; j >= 2; j--) loop.push(wall[ka][j])
      const xin = -.28, inn = loop.map(q => v3(xin, q.y, q.z)), m = v3(xin, .95, .09), n = loop.length, lin = C('#6d6257'); b.part(20); for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(loop[i], loop[k], inn[k], inn[i], 'trim', i < kb - ka ? C('#3b3a38') : lin); b.tri(inn[i], inn[k], m, 'trim', C('#4a4540')) }
      const seat = C('#7b2f35'); b.part(20); b.block(v3(-.12, .62, .09), Z.clone().negate(), Y, .8, .12, .3, 'trim', seat); b.part(20); b.block(v3(-.235, .92, .09), Z.clone().negate(), Y, .8, .5, .08, 'trim', seat); b.part(20); b.block(v3(-.14, .46, .09), Z.clone().negate(), Y, .78, .2, .24, 'trim', DARK); b.part(40); b.tube(v3(.56, .62, .43), v3(.6, 1.5, .4), .014, .014, 'trim', CHROME, 6); b.s = 1
    }
  }
  b.part(50); for (const sd of [1, -1]) { b.s = 1; const f = b.f.length; box(sd); details(sd); if (sd < 0) b.mirror(f) } b.s = 1; whole()
  // ---- small parts on both sides
  function on(k: number, j: number, a = 0, c = 0) { const p = wall[k][j].clone().lerp(wall[k + 1][j], a), q = wall[k][j + 1].clone().lerp(wall[k + 1][j + 1], a); return p.lerp(q, c) }
  function details(sd: number) {
    const kl = cols.findIndex(c => c.x === xl), kx = cols.findIndex(c => c.x === xc), lamp = on(Math.min(kl, kx - 1), 5, .5, .5), n = v3(.12, .04, 1).normalize(), r = Math.min(.078, (wall[kl][6].y - wall[kl][5].y) * .46), wide = xc - xl > .13
    if (s.van) lamp.x = xc - .02
    b.part(50); b.lens(lamp.clone().addScaledVector(n, -.012), n, r, .03, 'head', W, 10); b.part(50); const l2 = on(kx, 5, wide ? .55 : .75, .5); l2.addScaledVector(v3(.45, 0, .89), -.012); b.lens(l2, v3(.4, .03, .9).normalize(), r * .68, .024, 'head', W, 8)
    if (!s.van) { const f = on(cols.findIndex(c => c.x === xc), 1, .3, .55); b.part(50); b.lens(f, v3(.3, 0, .95), .042, .014, 'trim', C('#dfe5e6'), 8) }
    if (!s.van && !s.bed) { // round inner lenses give the tail lamps some depth
      const kb = cols.findIndex(c => c.zone === 'B' && c.x === xb), j = 5, p = on(kb - 1, j, .45, .5), m = v3(cols[kb - 1].nx, 0, cols[kb - 1].nz).normalize(), q = Math.min(.055, (wall[kb][j + 1].y - wall[kb][j].y) * .4); b.part(50); b.lens(p.clone().addScaledVector(m, .006), m, q, .012, 'tail', C('#e2453a'), 8)
      if (rias.lampuTinggi) { const o = on(kb - 1, 6, .45, .4); b.part(50); b.lens(o.addScaledVector(m, .006), m, .03, .01, 'trim', AMBER, 8) }
    }
    // mirror: stalk, housing, glass
    const mz = b1 - (s.van ? .16 : .24), my = top(mz) + .1, f = v3(xs - .02, my - .05, mz), e = v3(hw + .1, my + .02, mz + .03); b.part(40); b.tube(f, e, .02, .016, 'trim', DARK, 5)
    const hz = v3(hw + .135, my + .06, mz + .03); b.part(60); b.loft([[-.045, .62, .72], [-.02, .95, 1], [.03, .8, .85], [.062, .4, .45]].map(([d, a, c]) => ring(hz.clone().addScaledVector(Z, d), X, Y, .082 * a, (s.van || s.bed ? .115 : .066) * c, 8, 3)), s.arch === 'black' || s.van ? 'trim' : 'paint', s.arch === 'black' || s.van ? DARK : W); b.part(20); b.loft([-.05, -.044].map(d => ring(hz.clone().addScaledVector(Z, d), X, Y, .046, (s.van || s.bed ? .115 : .066) * .66, 8, 3)), 'trim', C('#b9c6cc'))
    // handles sit just behind each door gap; the fuel flap is on the right
    s.gaps.slice(1).forEach((z, i) => { if (s.bed && i) return; if (rias.pintuBuka && i === 1) return; const zz = z + .16, y = top(zz) - .13; b.part(30); b.block(v3(hw + .012, y, zz), Z.clone().negate(), Y, .15, .026, .03, s.van || s.bed ? 'trim' : 'paint', s.van || s.bed ? DARK : W, .85) })
    if (sd < 0 && !s.bed) { b.part(20); b.lens(v3(hw + .002, top(-1.5) - .2, s.zr - AR * .2), X, .062, .004, 'trim', C('#8f9294'), 10) }
    if (!s.bed) { const p = on(cols.findIndex(c => c.x === xb && c.zone === 'B'), 1, .2, .5), z = p.z - .002; b.part(20); b.block(v3(xb - .04, p.y, z), X.clone().negate(), Y, .13, .032, .02, 'tail', RED) }
    if (rias.rel) { const y = s.H - .028; b.part(40); for (const z of [.12, -1.45]) b.tube(v3(xr * .9, y - .02, z), v3(xr * .9, y + .045, z), .018, .015, 'trim', CHROME, 5); b.part(40); b.tube(v3(xr * .9, y + .045, .2), v3(xr * .9, y + .045, -1.53), .014, .014, 'trim', CHROME, 6) }
    if (s.bed && !s.truk && !rias.tanpaRol) { b.part(40); b.tube(v3(xs - .03, s.tail - .02, b0 - .06), v3(xr, s.H + .04, b0 - .06), .024, .024, 'trim', DARK, 6); for (const z of [-.75, -1.45]) { b.part(40); b.tube(v3(xs + .02, s.tail - .035, z - .05), v3(xs + .02, s.tail - .035, z + .05), .014, .014, 'trim', CHROME, 5) } }
    if (rias.pintuBuka) { b.part(20); b.block(v3(hw - .02, s.sill + .03, .09), Z.clone().negate(), Y, .74, .04, .14, 'trim', C('#4a4d50')) }
  }
  // ---- parts that exist once
  function whole() {
    const gy0 = wall[0][5].y, gy1 = wall[0][6].y, gz = wall[0][5].z, fz = (x: number, d = 0) => h - s.bow * (x / xc) ** 2 + d, bar = (y: number, t: number, w: number, z: number, col: THREE.Color, m: Part = 'trim') => { const N = 4, pt = (i: number, yy: number, zz: number) => { const x = lerp(-w, w, i / N); return v3(x, yy, fz(x, zz)) }; b.part(35); b.loft(Array.from({ length: N + 1 }, (_, i) => { const p = (yy: number, zz: number) => pt(i, yy, zz); return [p(y - t / 2, z - .02), p(y + t / 2, z - .02), p(y + t / 2, z), p(y - t / 2, z)] }), m, col) }, zg = gz - h
    if (rias.kisi === 'palang') { for (let i = 0; i < 3; i++) bar(lerp(gy0, gy1, (i + .5) / 3), .02, xg - .004, zg - .004 - i * .006, i === 1 ? CHROME : PLASTIC); b.part(40); b.lens(v3(0, (gy0 + gy1) / 2, h + zg - .006), Z, .034, .012, 'trim', CHROME, 6) }
    if (rias.kisi === 'lis') { bar(lerp(gy0, gy1, .5), .03, xg - .004, zg - .012, W, 'paint'); bar(gy0 + .012, .012, xg - .004, zg - .008, CHROME) }
    if (rias.kisi === 'tegak') { for (let i = -4; i <= 4; i++) { const x = (i / 4.6) * xg; b.part(20); b.block(v3(x, (gy0 + gy1) / 2, fz(x, zg - .026)), X, Y, .014, gy1 - gy0 - .012, .028, 'trim', CHROME) } bar(gy1 - .012, .014, xg - .003, zg - .014, CHROME) }
    if (rias.kisi === 'bilah') { bar(lerp(gy0, gy1, .3), .02, xg - .005, zg - .016, C('#6d7174')); bar(lerp(gy0, gy1, .7), .02, xg - .005, zg - .016, C('#6d7174')) }
    if (rias.papan) { const y = s.H + .055; b.part(30); b.block(v3(0, y, .82), X, Y, .92, .17, .13, 'paint', W, .94); b.part(20); b.block(v3(0, y, .89), X, Y, .8, .1, .02, 'trim', stripe); for (const x of [-.3, -.18, -.06, .1, .22, .3]) { b.part(20); b.block(v3(x, y, .902), X, Y, .055, .055, .008, 'trim', DARK) } for (const z of [.1, -.55, -1.2]) { b.part(30); b.block(v3(0, s.H - .002, z), X, Y, xr * 1.5, .03, .05, 'trim', C('#8b8f91')) } }
    if (s.bed && !s.truk) { bar(lerp(gy0, gy1, .5), .055, xg - .004, zg - .006, C('#8b8f92')); bar(lerp(gy0, gy1, .12), .014, xg - .004, zg - .014, PLASTIC); bar(lerp(gy0, gy1, .88), .014, xg - .004, zg - .014, PLASTIC) }
    if (s.bed && !s.truk && !rias.tanpaRol) { b.part(40); b.tube(v3(-xr, s.H + .04, b0 - .06), v3(xr, s.H + .04, b0 - .06), .024, .024, 'trim', DARK, 6); b.part(40); b.tube(v3(-xs + .05, lerp(s.tail, s.H, .5), b0 - .06), v3(xs - .05, lerp(s.tail, s.H, .5), b0 - .06), .016, .016, 'trim', DARK, 5); b.part(30); b.block(v3(0, s.tail - .12, -h + .008), X.clone().negate(), Y, .2, .05, .03, 'trim', DARK) }
    // number plates: our own made-up marks, not real numbers
    for (const e of [1, -1]) { const y = e > 0 ? lerp(s.sill, Yb, .72) : s.bed ? lerp(s.sill, Yb, .6) : lerp(wall[K][4].y, wall[K][5].y, .5) + (s.boot ? .02 : 0), z = e > 0 ? h + .004 : -(h + (s.bed ? 0 : -.028)), r = X.clone().multiplyScalar(e); b.part(20); b.block(v3(0, y, z), r, Y, .4, .13, .03, 'trim', C(s.plate ?? '#f0f0ec')); for (const [u, w, t] of [[-.16, .03, .06], [-.1, .026, .06], [-.055, .026, .06], [-.01, .026, .06], [.035, .026, .06], [.1, .03, .06], [.145, .03, .06]]) { b.part(20); b.block(v3(u * e, y + .012, z + e * .015), r, Y, w, t, .008, 'trim', s.plate ? W : DARK) } b.part(20); b.block(v3(0, y - .043, z + e * .015), r, Y, .09, .012, .006, 'trim', C('#6b6e70')) }
    // wipers lie on the windscreen
    const glassAtX = (x: number, v: number) => { const f = Math.abs(x) / xs, [y, z] = fy(Math.abs(x)), p = v3(x, y, z).lerp(v3((x / xs) * xr, yr(r1), r1 + bowT * (1 - f * f)), v); p.z += .02 * Math.sin(Math.PI * v) + .012; p.y += .006; return p }
    for (const [x0, x1] of s.van ? [[.1, -.42], [.52, .04]] : [[.02, -.5], [.56, .03]]) { b.part(40); b.tube(glassAtX(x0, .0), glassAtX(lerp(x0, x1, .55), .1), .011, .008, 'trim', DARK, 4); b.part(40); b.tube(glassAtX(lerp(x0, x1, .12), .125), glassAtX(x1, .2), .009, .009, 'trim', BLACK, 4) }
    if (hatchback) { const p = cab[posts.length - 1], a = p[1].clone().lerp(p[2], .1), z = a.z - .018; b.part(40); b.tube(v3(0, a.y - .07, z - .004), v3(.24, a.y + .05, z + .008), .01, .007, 'trim', DARK, 4); const q = p[4]; b.part(20); b.block(v3(0, lerp(q.y, p[5].y, .4), lerp(q.z, p[5].z, .4) - .004), X.clone().negate(), Y, .22, .024, .02, 'tail', RED) }
    if (hatchback) { b.part(30); b.block(v3(0, wall[K][6].y + .012, wall[K][6].z - .004), X.clone().negate(), Y, .34, .03, .03, s.van ? 'trim' : 'paint', s.van ? DARK : W, .9) }
    if (s.boot) { b.part(20); b.block(v3(0, wall[K][6].y - .03, wall[K][6].z - .004), X.clone().negate(), Y, .5, .018, .02, 'trim', CHROME) }
    b.part(40); b.tube(v3(-hw * .55, s.sill + .035, -h + .5), v3(-hw * .55, s.sill + .015, -h - .012), .03, .034, 'trim', C('#8a8d8f'), 8); b.part(40); if (!s.van) b.tube(v3(xr * .5, s.H - .03, r1 - .12), v3(xr * .5, s.H + .22, r1 - .32), .006, .004, 'trim', DARK, 4)
    b.part(20); b.block(v3(0, s.sill + .01, 0), X, Y, .16, .05, s.L * .55, 'trim', C('#2c2d2f')) // exhaust tunnel under the floor
    b.s = 1; D.bodi?.(new Tukang(b), s, b); b.s = 1
  }
  // the whole body narrows a little towards both ends
  const g = b.build(s.L, s.W, s.tall ?? s.H, p => { p.x *= 1 - (s.van || s.bed ? .025 : .055) * Math.pow(clamp((Math.abs(p.z) - h * .3) / (h * .7)), 2); return p }), kl = cols.findIndex(c => c.x === xl), kt = cols.findIndex(c => c.x === xb && c.zone === 'B')
  return { id, paint: g.paint!.geo(), trim: g.trim!.geo(), glass: g.glass!.geo(), head: g.head!.geo(), tail: g.tail!.geo(), wheel: polos?.() ?? wheel(s.R, s.tyre ?? .19, s.van || s.bed ? 1 : 0), spec: s, skin: D.kulit?.(s), track, lampAt: { head: wall[kl + (cols[kl + 1].x > xc ? 0 : 1)][5].clone().lerp(wall[kl][6], .5), tail: wall[kt - 1][5].clone().lerp(wall[kt][6], .5) } }
}

const known = new Map<string, Model>()
/** The same model for everybody who only looks at it: worked out once. Take `carModel` for a copy of your own. */
export const sharedModel = (name: string): Model => { const k = kunci(name); let m = known.get(k); if (!m) { const from = bentuk(k).badanDari; known.set(k, (m = from === k ? buildCar(k) : dress(k, sharedModel(from)))) } return m }
/** Wheel radius, axle positions, seat height and where the hands go (left grip, mirror x for the right). */
export const SCOOTER = { R: .27, zf: .64, zr: -.58, seat: .82, grip: [.29, 1.035, .225] as const }
export const scooterWheel = () => wheel(SCOOTER.R, .1, 0, true)
/** The front wheel of any motorbike, both sides seen. The back one is the same, made smaller or larger by `rodaBelakang`. */
export function motorWheel(id: string) { const d = motor(id), b = new Shell(); if (!d.velg) return wheel(d.roda.R, d.roda.lebar, d.roda.gaya ?? 0, true); d.velg(b, d.roda.R, d.roda.lebar); return b.build(1, 1, 1).trim!.geo() }
export const rodaBelakang = (id: string) => { const r = motor(id).roda; return (r.Rb ?? r.R) / r.R }
/** One of the three moving pieces of a motorbike with a body of its own, or all of them, see `Bagian`. */
export function motorBagian(id: string, cat: string, which: Bagian[], wheels = false) {
  const d = motor(id), b = new Shell(), c = C(cat); for (const q of which) { d.badan!(b, c, q); b.s = 1 }
  if (wheels) { const r = d.roda; for (const z of [r.zf, r.zr]) { const R = z > 0 ? r.R : r.Rb ?? r.R, g = new Shell(); d.velg ? d.velg(g, R, r.lebar) : wheelInto(g, R, r.lebar, v3(), r.gaya ?? 0, true); const from = b.crease.length; b.crease.push(...g.crease); for (const f of g.f) b.f.push({ ...f, a: f.a.clone().add(v3(0, R, z)), b: f.b.clone().add(v3(0, R, z)), c: f.c.clone().add(v3(0, R, z)), s: f.s + from }) } const [x, y, z] = d.standar; b.part(40); b.tube(v3(x, y, z), v3(x + .07, .03, z + .12), .013, .012, 'trim', C('#26282a'), 5) }
  return b.build(1.9, .7, 1.25).trim?.geo() ?? null
}
/** A whole motorbike in this paint. Without `wheels` it is the ridden one: stand up, wheels added separately. The geometry remembers what it is. */
export function motorGeo(id: string, cat: string, wheels = true) {
  const d = motor(id), g = d.lama !== undefined ? scooterGeo(cat, d.lama, wheels) : motorBagian(d.badanDari, cat, ['rangka', 'setang', 'garpu'], wheels)!; g.userData = { jenis: d.id, cat }; return g
}
/** Automatic scooter, own design: step-through body, leg shield, headlight cowl, long seat. Every piece is a closed solid. Without `wheels` it is the ridden version: the side stand is folded and the wheels are added separately so they can spin. */
export function scooterGeo(body: string, sport: boolean, wheels = true) {
  const b = new Shell(), c = C(body), k = C('#26282a'), steel = C('#8d9194'), { R, zf, zr } = SCOOTER, X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), dark = c.clone().multiplyScalar(.55)
  if (wheels) for (const z of [zf, zr]) wheelInto(b, R, .1, v3(0, R, z), 0, true)
  // rings along any path: [y, z, half width, half thickness, tilt]; tilt 0 = facing forward, F = lying flat
  const F = Math.PI / 2, stack = (p: number[][], col: THREE.Color, n = 10, sq = 2.3) => { const r = p.map(([y, z, w, t, a]) => ring(v3(0, y, z), X, v3(0, Math.cos(a), Math.sin(a)), w, t, n, sq)), a = p[0][4], q = p[p.length - 1]; if ((q[0] - p[0][0]) * -Math.sin(a) + (q[1] - p[0][1]) * Math.cos(a) < 0) r.reverse(); b.part(48); b.loft(r, 'trim', col) }
  // rear body, floorboard and centre
  stack([[.69, -.95, .03, .018, 0], [.685, -.9, .08, .055, 0], [.635, -.62, .137, .125, 0], [.575, -.36, .148, .165, 0], [.51, -.17, .14, .2, 0], [.44, -.08, .12, .15, 0], [.4, -.06, .08, .08, 0]], c)
  stack([[.3, -.2, .13, .05, 0], [.285, .0, .15, .045, 0], [.28, .26, .15, .045, 0], [.3, .4, .12, .05, 0]], k); for (const x of [-.09, 0, .09]) { b.part(20); b.block(v3(x, .327, .1), X, Y, .022, .012, .3, 'trim', C('#3b3e41')) }
  // seat: two levels, with a piped edge
  stack([[.79, -.84, .06, .025, 0], [.8, -.8, .1, .04, 0], [.785, -.52, .138, .055, 0], [.745, -.42, .138, .05, 0], [.735, -.2, .125, .052, 0], [.73, -.05, .085, .04, 0], [.725, -.01, .05, .02, 0]], k); stack([[.735, -.8, .085, .02, 0], [.715, -.5, .137, .022, 0], [.685, -.18, .124, .022, 0]], C('#5d6063'))
  // leg shield, inner panel, headlight cowl
  stack([[.27, .43, .12, .03, F], [.42, .46, .185, .05, F], [.62, .44, .195, .055, F], [.8, .39, .155, .06, F], [.92, .345, .11, .055, F]], c); stack([[.32, .37, .1, .03, F], [.6, .365, .13, .035, F], [.86, .31, .09, .04, F]], k); stack([[.9, .34, .1, .06, F], [.98, .345, .15, .1, F], [1.05, .33, .14, .09, F], [1.085, .31, .08, .05, F]], sport ? k : c)
  b.part(35); b.block(v3(0, 1.075, .25), X, v3(0, .8, -.6), .13, .06, .04, 'trim', C('#0f1113')) // dash
  // front mudguard over the wheel
  stack([[.39, .93, .035, .012, .5], [.52, .83, .062, .018, .35], [.575, .7, .072, .022, .1], [.56, .55, .068, .022, -.15], [.48, .45, .05, .018, -.5]], c, 8)
  // lamps
  b.part(50); b.lens(v3(0, .985, .435), v3(0, .05, 1), .062, .025, 'trim', C('#f3f6f5'), 10); for (const x of [-1, 1]) { b.part(35); b.block(v3(x * .125, .72, .47), v3(1, 0, -x * .35).normalize(), Y, .06, .04, .05, 'trim', AMBER, .7) }
  b.part(30); b.block(v3(0, .655, -.925), X.clone().negate(), Y, .11, .06, .05, 'trim', C('#d02a20'), .8); for (const x of [-1, 1]) { b.part(30); b.block(v3(x * .1, .64, -.88), X.clone().negate(), Y, .055, .04, .05, 'trim', AMBER, .7) }
  for (const x of [1, -1]) {
    b.part(50); b.tube(v3(x * .075, R, zf), v3(x * .062, .66, .46), .021, .026, 'trim', steel, 6); b.part(50); b.tube(v3(x * .07, 1.03, .3), v3(x * .235, 1.035, .245), .018, .018, 'trim', k, 6); b.part(50); b.tube(v3(x * .235, 1.035, .245), v3(x * .345, 1.03, .205), .024, .025, 'trim', BLACK, 6)
    b.part(40); b.tube(v3(x * .2, 1.03, .3), v3(x * .33, 1.02, .275), .007, .006, 'trim', steel, 4); b.part(40); b.tube(v3(x * .19, 1.04, .27), v3(x * .27, 1.2, .29), .007, .006, 'trim', k, 4); b.part(60); b.loft([[-.014, .8], [0, 1], [.016, .7]].map(([d, t]) => ring(v3(x * .285, 1.225, .29 + d), X, Y, .055 * t, .036 * t, 8, 2.6)), 'trim', k)
    b.part(20); b.loft([-.0175, -.0135].map(d => ring(v3(x * .285, 1.225, .29 + d), X, Y, .04, .025, 8, 2.6)), 'trim', C('#b9c6cc')); b.part(50); b.tube(v3(x * .11, .56, -.62), v3(x * .09, R, zr), .028, .024, 'trim', C(sport ? '#b5402f' : '#7a7d80'), 6)
    b.part(40); b.tube(v3(x * .1, .74, -.62), v3(x * .11, .77, -.92), .012, .012, 'trim', steel, 5)
  }
  b.part(40); b.tube(v3(-.115, .77, -.92), v3(.115, .77, -.92), .013, .013, 'trim', steel, 5)
  // engine, muffler, stand, plate
  b.part(35); b.block(v3(.11, .3, -.42), Z.clone().negate(), Y, .44, .17, .09, 'trim', C('#55585a'), .85); b.part(35); b.block(v3(0, .34, -.32), X, Y, .16, .18, .26, 'trim', C('#3b3e40')); for (const [z, r] of [[-.58, .085], [-.33, .068]]) { b.part(45); b.lens(v3(.155, .3, z), X, r, .022, 'trim', C('#6f7477'), 10) } b.part(50); b.tube(v3(-.12, .28, -.24), v3(-.13, .33, -.42), .02, .035, 'trim', steel, 6); b.part(50); b.loft([ring(v3(-.13, .32, -.4), X, Y, .03, .03, 8), ring(v3(-.135, .335, -.46), X, Y, .05, .055, 8), ring(v3(-.145, .385, -.78), X, Y, .052, .058, 8), ring(v3(-.146, .39, -.83), X, Y, .028, .03, 8)].reverse(), 'trim', C('#6d7072'))
  b.part(20); b.block(v3(-.195, .37, -.62), Z, Y, .24, .05, .012, 'trim', steel); b.part(40); b.tube(v3(.13, .24, -.2), wheels ? v3(.2, .03, -.08) : v3(.14, .21, -.42), .012, .012, 'trim', k, 5)
  b.part(20); b.block(v3(0, .56, -.9), X, Y, .06, .2, .02, 'trim', k); b.part(20); b.block(v3(0, .5, -.925), X.clone().negate(), Y, .2, .11, .012, 'trim', C('#f1f1ec')); for (const x of [-.06, -.02, .02, .06]) { b.part(20); b.block(v3(x, .508, -.932), X.clone().negate(), Y, .024, .05, .006, 'trim', DARK) }
  if (sport) for (const x of [1, -1]) { b.part(20); b.block(v3(x * .137, .6, -.5), v3(0, .12, -x).normalize(), Y, .34, .03, .02, 'trim', C('#e8e4d8')) } else for (const x of [1, -1]) { b.part(20); b.block(v3(x * .13, .5, -.55), v3(0, 0, -x), Y, .3, .05, .03, 'trim', dark) }
  const g = b.build(1.9, .7, 1.25).trim!.geo(); g.userData = { jenis: sport ? 'belalang' : 'capung', cat: body }; return g
}
export const vmat = {
  paint: (c: string) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .34, metalness: .25, clearcoat: .35, clearcoatRoughness: .3 }),
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 }),
  glass: new THREE.MeshStandardMaterial({ color: '#59635f', roughness: .1, metalness: .85, envMapIntensity: 1.25 }),
  head: new THREE.MeshStandardMaterial({ color: '#f4f6f4', roughness: .15, metalness: .3, emissive: '#fff2d4', emissiveIntensity: .1 }),
  tail: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, emissive: '#ff1c10', emissiveIntensity: .1 }),
  bike: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .25 }),
}
export class Car {
  g = new THREE.Group(); wheels: THREE.Mesh[] = []; steer: THREE.Object3D[] = []; speed = 0; heading = 0; st = 0; /** the colour people would name, when it is in the painting and the paint itself is white */ cat: string | null = null; /** what lies on the load floor, and its weight */ muatan: { jenis: string; kg: number; mesh: THREE.Mesh } | null = null
  constructor(public m: Model, color: string) {
    const add = (g: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => { const x = new THREE.Mesh(g, mat); x.castShadow = shadow; x.receiveShadow = true; this.g.add(x) }
    add(m.paint, vmat.paint(color)); add(m.trim, vmat.trim); add(m.glass, vmat.glass); add(m.head, vmat.head, false); add(m.tail, vmat.tail, false)
    if (m.skin) ((this.g.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial).map = m.skin
    for (const z of [m.spec.zf, m.spec.zr]) for (const x of [1, -1]) { const p = new THREE.Group(), w = new THREE.Mesh(m.wheel, vmat.trim); w.castShadow = true; w.scale.x = x; p.position.set(x * (m.spec.W / 2 - m.track), m.spec.R, z); p.add(w); this.g.add(p); this.wheels.push(w); if (z > 0) this.steer.push(p) }
  }
  pose(x: number, z: number, h: (x: number, z: number) => number, dt: number) {
    const f = Math.sin(this.heading), c = Math.cos(this.heading), a = 1.3, yf = h(x + f * a, z + c * a), yb = h(x - f * a, z - c * a), yl = h(x + c * .8, z - f * .8), yr = h(x - c * .8, z + f * .8)
    this.g.position.set(x, (yf + yb) / 2, z); this.g.rotation.set(-Math.atan2(yf - yb, a * 2), this.heading, Math.atan2(yl - yr, 1.6), 'YXZ')
    for (const w of this.wheels) w.rotation.x += (this.speed * dt) / this.m.spec.R; for (const s of this.steer) s.rotation.y = this.st
  }
}

/** Open-face helmet, own design: shell, rim, peak and chin strap. Made to sit on the head of a rider, centre of the head at the origin. */
export function helmetGeo(color: string) {
  const b = new Shell(), c = C(color), X = v3(1, 0, 0), Zv = v3(0, 0, -1), at = (y: number, z: number, rx: number, rz: number) => ring(v3(0, y, z), X, Zv, rx, rz, 12, 2.2)
  b.part(60); b.loft([at(-.035, -.02, .098, .108), at(.0, -.014, .112, .128), at(.05, -.006, .113, .13), at(.1, -.004, .094, .108), at(.135, -.006, .055, .064), at(.146, -.006, .018, .02)], 'trim', c)
  b.part(60); b.loft([at(-.105, -.052, .092, .07), at(-.03, -.036, .108, .096)], 'trim', c); b.part(40); b.loft([at(.026, -.004, .1165, .1335), at(.038, -.004, .1165, .1335)], 'trim', DARK)
  b.part(25); b.block(v3(0, .046, .148), X, v3(0, .97, -.24).normalize(), .15, .012, .07, 'trim', DARK, .82); for (const s of [1, -1]) { b.part(30); b.tube(v3(s * .092, -.03, .03), v3(s * .03, -.125, .055), .006, .006, 'trim', DARK, 4) }
  return b.build(1, 1, 1).trim!.geo()
}
