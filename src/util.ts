import * as THREE from 'three'
import { HEMAT, Kolom } from './engine/hemat'
export type V3 = THREE.Vector3
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Seeded random: the same place always looks the same. */
export class Rng {
  private s: number
  constructor(seed: number) { this.s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0 }
  /** Goes on from a known place: for a stretch of the town that was built anew while the rest keeps its dice. */
  jump(s: number) { this.s = s }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0)
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(a: number, b: number) { return a + (b - a) * this.next() }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)) }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)] }
  chance(p: number) { return this.next() < p }
}

const WHITE = new THREE.Color(1, 1, 1)
/** Collects many small faces into one mesh, so a whole street is only a few draw calls. */
export class Batch {
  pos = new Kolom(Float32Array); nor = HEMAT ? new Kolom(Int8Array, 127) : new Kolom(Float32Array); uv = new Kolom(Float32Array); col = HEMAT ? new Kolom(Uint8ClampedArray, 255) : new Kolom(Float32Array); idx = new Kolom(Uint32Array)
  /** Pairs: from this place in `idx` on, everything belongs to something this wide (metres). The engine leaves out what would be thinner than a pixel. */
  wide: number[] = []
  /** Says how wide the next thing is. Call `close` when it is done: whatever has no width is always drawn. */
  open(w: number) { const n = this.wide.length; if (n && this.wide[n - 2] === this.idx.length) this.wide[n - 1] = w; else this.wide.push(this.idx.length, w) }
  close() { this.open(Infinity) }
  vert(p: V3, n: V3, u: number, v: number, c: THREE.Color) {
    this.pos.put3(p.x, p.y, p.z); this.nor.put3(n.x, n.y, n.z); this.uv.put2(u, v); this.col.put3(c.r, c.g, c.b)
    return this.pos.length / 3 - 1
  }
  /** a,b,c,d = bottom-left, bottom-right, top-right, top-left, seen from outside. */
  quad(a: V3, b: V3, c: V3, d: V3, uv: [number, number, number, number] = [0, 0, 1, 1], col = WHITE, colTop = col) {
    const n = v3().subVectors(b, a).cross(v3().subVectors(d, a))
    if (n.lengthSq() < 1e-12) n.subVectors(c, b).cross(v3().subVectors(d, b))
    n.normalize()
    const i = this.vert(a, n, uv[0], uv[1], col)
    this.vert(b, n, uv[2], uv[1], col); this.vert(c, n, uv[2], uv[3], colTop); this.vert(d, n, uv[0], uv[3], colTop)
    this.idx.put3(i, i + 1, i + 2); this.idx.put3(i, i + 2, i + 3)
  }
  tri(a: V3, b: V3, c: V3, ua: number[], ub: number[], uc: number[], col = WHITE) {
    const n = v3().subVectors(b, a).cross(v3().subVectors(c, a)).normalize()
    const i = this.vert(a, n, ua[0], ua[1], col); this.vert(b, n, ub[0], ub[1], col); this.vert(c, n, uc[0], uc[1], col)
    this.idx.put3(i, i + 1, i + 2)
  }
  geom(g: THREE.BufferGeometry, m: THREE.Matrix4, tint = WHITE) {
    const base = this.pos.length / 3, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color
    const nm = new THREE.Matrix3().getNormalMatrix(m), t = v3()
    for (let i = 0; i < p.count; i++) {
      t.fromBufferAttribute(p, i).applyMatrix4(m); this.pos.push(t.x, t.y, t.z)
      t.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.nor.push(t.x, t.y, t.z)
      this.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0)
      this.col.push((c ? c.getX(i) : 1) * tint.r, (c ? c.getY(i) : 1) * tint.g, (c ? c.getZ(i) : 1) * tint.b)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i))
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i)
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.floats(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.floats(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv.floats(), 2)); g.setAttribute('color', new THREE.BufferAttribute(this.col.floats(), 3))
    g.setIndex(new THREE.BufferAttribute(this.idx.salin(this.pos.length / 3 > 65534 ? new Uint32Array(this.idx.length) : new Uint16Array(this.idx.length)) as Uint32Array, 1))
    return g
  }
  /** All of it has gone somewhere else: gives the memory back, even when somebody still holds this. */
  kosong() { this.pos = new Kolom(Float32Array); this.nor = new Kolom(Float32Array); this.uv = new Kolom(Float32Array); this.col = new Kolom(Float32Array); this.idx = new Kolom(Uint32Array); this.wide = [] }
}
/** Wall-local space: u = along the wall to the right, y = up, d = outwards. */
export class Frame {
  constructor(public o: V3, public r: V3, public n: V3) {}
  p(u: number, y: number, d: number) {
    return v3(this.o.x + this.r.x * u + this.n.x * d, this.o.y + y, this.o.z + this.r.z * u + this.n.z * d)
  }
}
/** The faces of such a bar: front, right, left, back, top, bottom. */
const BATANG = [4, 5, 7, 4, 7, 6, 5, 1, 3, 5, 3, 7, 0, 4, 6, 0, 6, 2, 1, 0, 2, 1, 2, 3, 6, 7, 3, 6, 3, 2, 0, 1, 5, 0, 5, 4]
export function box(b: Batch, f: Frame, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c = WHITE, s = 1, bottom = true) {
  const P = (u: number, y: number, d: number) => f.p(u, y, d)
  const w = (u1 - u0) * s, h = (y1 - y0) * s, k = (d1 - d0) * s, A = Math.abs(u1 - u0), B = Math.abs(y1 - y0), D = Math.abs(d1 - d0)
  const thick = A + B + D - Math.min(A, B, D) - Math.max(A, B, D); b.open(thick)
  if (HEMAT && thick < .12) { // a bar on a phone: eight corners that belong to all faces instead of twenty-four
    const base = b.pos.length / 3, n = v3(), a = Math.sign(u1 - u0), e = Math.sign(y1 - y0), g = Math.sign(d1 - d0); for (let i = 0; i < 8; i++) { const U = i & 1 ? 1 : -1, Y = i & 2 ? 1 : -1, V = i & 4 ? 1 : -1; n.copy(f.r).multiplyScalar(U * a).addScaledVector(f.n, V * g * 1.4); n.y += Y * e; b.vert(P(i & 1 ? u1 : u0, i & 2 ? y1 : y0, i & 4 ? d1 : d0), n.normalize(), i & 1 ? w : 0, i & 2 ? h : 0, c) }
    for (let i = 0; i < (bottom ? BATANG.length : BATANG.length - 6); i += 3) b.idx.put3(base + BATANG[i], base + BATANG[i + 1], base + BATANG[i + 2]); return b.close()
  }
  b.quad(P(u0, y0, d1), P(u1, y0, d1), P(u1, y1, d1), P(u0, y1, d1), [0, 0, w, h], c)
  b.quad(P(u1, y0, d1), P(u1, y0, d0), P(u1, y1, d0), P(u1, y1, d1), [0, 0, k, h], c)
  b.quad(P(u0, y0, d0), P(u0, y0, d1), P(u0, y1, d1), P(u0, y1, d0), [0, 0, k, h], c)
  b.quad(P(u1, y0, d0), P(u0, y0, d0), P(u0, y1, d0), P(u1, y1, d0), [0, 0, w, h], c)
  b.quad(P(u0, y1, d1), P(u1, y1, d1), P(u1, y1, d0), P(u0, y1, d0), [0, 0, w, k], c)
  if (bottom) b.quad(P(u0, y0, d0), P(u1, y0, d0), P(u1, y0, d1), P(u0, y0, d1), [0, 0, w, k], c)
  b.close()
}
export type P2 = [number, number]
export const inPoly = (p: P2[], x: number, z: number) => {
  let r = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r
  return r
}
/** Only the distance to a line, without making an object: laying the roads asks for it a few million times. */
export const segGap = (x: number, z: number, a: P2, b: P2) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), u = x - a[0] - dx * t, w = z - a[1] - dz * t; return Math.sqrt(u * u + w * w) }
export const segDist = (x: number, z: number, a: P2, b: P2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))
  return { d: Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t, x: a[0] + dx * t, z: a[1] + dz * t }
}
export const centroid = (p: P2[]): P2 => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]

/* ---------- lines (roads, kerbs, fences) ---------- */
/** Smooth line through all given points (Catmull-Rom), with a point about every `step` metres. */
export function smoothLine(p: P2[], step: number): P2[] {
  const o: P2[] = [], at = (i: number): P2 => i < 0 ? [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]] : i >= p.length ? [2 * p[p.length - 1][0] - p[p.length - 2][0], 2 * p[p.length - 1][1] - p[p.length - 2][1]] : p[i]
  for (let i = 0; i < p.length - 1; i++) {
    const a = at(i - 1), b = p[i], c = p[i + 1], d = at(i + 2), n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step))
    // centripetal spacing keeps the curve calm when neighbouring segments have very different lengths
    const T = (u: P2, v: P2) => Math.sqrt(Math.hypot(v[0] - u[0], v[1] - u[1])) || 1e-3, t1 = T(a, b), t2 = t1 + T(b, c), t3 = t2 + T(c, d)
    const mix = (u: P2, v: P2, s0: number, s1: number, t: number): P2 => { const w = (t - s0) / (s1 - s0); return [u[0] + (v[0] - u[0]) * w, u[1] + (v[1] - u[1]) * w] }
    for (let q = 0; q < n; q++) { const t = t1 + ((t2 - t1) * q) / n, A = mix(a, b, 0, t1, t), B = mix(b, c, t1, t2, t), D = mix(c, d, t2, t3, t); o.push(mix(mix(A, B, 0, t2, t), mix(B, D, t1, t3, t), t1, t2, t)) }
  }
  o.push(p[p.length - 1]); return o
}
export const lineLen = (p: P2[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s }
/** Point at distance s along a line, `off` metres to the right of travel. a = heading, (nx, nz) = unit vector to the right. */
export function pointOn(p: P2[], s: number, off = 0) {
  s = Math.max(0, s)
  for (let i = 0; ; i++) {
    const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3
    if (s <= L || i === p.length - 2) { const t = Math.min(1, s / L), X = (b[0] - a[0]) / L, Z = (b[1] - a[1]) / L; return { x: a[0] + (b[0] - a[0]) * t - Z * off, z: a[1] + (b[1] - a[1]) * t + X * off, a: Math.atan2(X, Z), nx: -Z, nz: X } }
    s -= L
  }
}
/** Distance along the line of the point closest to (x, z). */
export function arcOf(p: P2[], x: number, z: number) {
  let s = 0, best = 1e9, at = 0
  for (let i = 0; i < p.length - 1; i++) { const q = segDist(x, z, p[i], p[i + 1]), L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (q.d < best) { best = q.d; at = s + q.t * L } s += L }
  return at
}
/** Zero lines of a field, joined into long lines. `cells` are the lower corners of the squares to look at, `s` their size. */
export function contours(f: (x: number, z: number) => number, cells: P2[], s: number): P2[][] {
  const memo = new Map<number, number>(), F = (i: number, j: number) => { const k = (i + 20000) * 40009 + j + 20000; let v = memo.get(k); if (v === undefined) memo.set(k, (v = f(i * s, j * s) || 1e-6)); return v }
  const next = new Map<string, { to: string; p: P2 }>(), pts = new Map<string, P2>()
  const edge = (i: number, j: number, e: number): string => e === 0 ? `h${i}|${j}` : e === 1 ? `v${i + 1}|${j}` : e === 2 ? `h${i}|${j + 1}` : `v${i}|${j}`
  const cut = (i: number, j: number, e: number) => { const k = edge(i, j, e); if (!pts.has(k)) { const [a, b, c, d] = e === 0 ? [i, j, i + 1, j] : e === 1 ? [i + 1, j, i + 1, j + 1] : e === 2 ? [i, j + 1, i + 1, j + 1] : [i, j, i, j + 1], va = F(a, b), vb = F(c, d), t = va / (va - vb); pts.set(k, [(a + (c - a) * t) * s, (b + (d - b) * t) * s]) } return k }
  for (const [x, z] of cells) {
    const i = Math.round(x / s), j = Math.round(z / s), v = [F(i, j), F(i + 1, j), F(i + 1, j + 1), F(i, j + 1)], pos = v.map(q => q > 0), out: number[] = [], inn: number[] = []
    for (let e = 0; e < 4; e++) { const a = pos[e], b = pos[(e + 1) % 4]; if (a && !b) out.push(e); if (!a && b) inn.push(e) }
    out.forEach((e, q) => { const g = inn[out.length === 2 ? (inn[0] === (e + 1) % 4 ? 0 : 1) : q]; if (g === undefined) return; const A = cut(i, j, e), B = cut(i, j, g); next.set(A, { to: B, p: pts.get(A)! }) })
  }
  const heads = new Set(next.keys()); for (const n of next.values()) heads.delete(n.to)
  const res: P2[][] = [], used = new Set<string>()
  for (const k0 of [...heads, ...next.keys()]) { if (used.has(k0)) continue; const line: P2[] = []; let k = k0; while (next.has(k) && !used.has(k)) { used.add(k); line.push(pts.get(k)!); k = next.get(k)!.to } if (pts.has(k)) line.push(pts.get(k)!); if (line.length > 2) res.push(line) }
  return res
}
/** Same line with points at an even distance. */
export function resample(p: P2[], step: number): P2[] {
  const L = lineLen(p), n = Math.max(2, Math.round(L / step)), o: P2[] = []; let i = 0, s = 0
  for (let q = 0; q <= n; q++) { const w = (L * q) / n; for (;;) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (w <= s + l || i === p.length - 2) { const t = l ? Math.min(1, (w - s) / l) : 0; o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]); break } s += l; i++ } }
  return o
}
/** Do two convex outlines overlap? Used to keep buildings apart. */
export function overlap(a: P2[], b: P2[]) {
  for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.length; i++) {
    const c = p[i], d = p[(i + 1) % p.length], nx = d[1] - c[1], nz = c[0] - d[0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9
    for (const [x, z] of p) { const v = x * nx + z * nz; a0 = Math.min(a0, v); a1 = Math.max(a1, v) }
    for (const [x, z] of q) { const v = x * nx + z * nz; b0 = Math.min(b0, v); b1 = Math.max(b1, v) }
    if (a1 <= b0 || b1 <= a0) return false
  }
  return true
}
/** One mesh per map square, each with its own small vertex list around its own centre, so far squares can be left out. */
export function chunks(b: Batch, size: number) {
  const cells = new Map<string, number[]>(), P = b.pos
  for (let i = 0; i < b.idx.length; i += 3) { const a = b.idx.at(i) * 3, k = Math.floor(P.at(a) / size) + '|' + Math.floor(P.at(a + 2) / size); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(b.idx.at(i), b.idx.at(i + 1), b.idx.at(i + 2)) }
  return [...cells].map(([k, ix]) => {
    const [i, j] = k.split('|').map(Number), cx = (i + .5) * size, cz = (j + .5) * size, id = new Map<number, number>(), out = new Uint32Array(ix.length), src: number[] = []
    ix.forEach((v, q) => { let n = id.get(v); if (n === undefined) { id.set(v, (n = src.length)); src.push(v) } out[q] = n })
    const pick = (a: Kolom, n: number) => { const o = new Float32Array(src.length * n); src.forEach((v, q) => { for (let e = 0; e < n; e++) o[q * n + e] = a.at(v * n + e) }); return o }
    const pos = pick(b.pos, 3); for (let q = 0; q < pos.length; q += 3) { pos[q] -= cx; pos[q + 2] -= cz }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(pick(b.nor, 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(pick(b.uv, 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(pick(b.col, 3), 3)); g.setIndex(new THREE.BufferAttribute(out, 1)); g.computeBoundingSphere()
    return { key: k, x: cx, z: cz, g }
  })
}
