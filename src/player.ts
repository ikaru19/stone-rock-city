import * as THREE from 'three'
import { V3, clamp, lerp, smooth, v3 } from './util'
import { HEMAT, lepas } from './engine/hemat'
import { Person } from './people'
import { Finder, PERCH, STEP, Tops, Vault, Walls } from './game/vault'
import type { Outside } from './region/outside'

type XZ = { x: number; z: number }
const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI }

/* ------------------------------------------------------------------ *
 *  SPACE: everything solid you can see, sorted into a grid.           *
 *  One source of truth for feet, camera and walls, so a step, a kerb  *
 *  or an awning works the moment somebody draws it.                   *
 * ------------------------------------------------------------------ */
const CHUNK = 12, CELL = 1, STRIDE = 10
/** STEP (game/vault.ts): highest ledge you can step onto. Anything taller pushes you away from just above this height, so there is no ledge you can neither climb nor bump into. */
/** The same while jumping. Lower than STEP, so whoever gets past an edge while falling is still high enough to land on it. */
const AIR = .28
/** A body going over something on its hands needs this much room above it. */
const ROOM = .95, SPANS = new Float32Array(2048), CUT0 = new Float32Array(32), CUT1 = new Float32Array(32), ONE = new Float32Array(9), EDGE = v3()
type Deret = number[] | Uint32Array | Float64Array
type Part = { p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; i: THREE.BufferAttribute | null; m: THREE.Matrix4 | null; wet?: boolean }
type Crown = { x: number; y: number; z: number; rx: number; ry: number }
export class Space {
  /** The land around the old town answers the same questions. */ out: Outside | null = null
  private parts: Part[] = []; private sorted = new Map<number, Deret>(); private done = new Map<number, (Float32Array | null)[] | null>(); private crowns = new Map<number, Crown[]>(); private leafy = new Map<number, Deret>(); private ponds = new Map<number, Float32Array>(); count = 0
  /** `skip`: moving things. `ghost`: materials nobody bumps into (cables, leaves). `glass`: see-through but solid. `h`: terrain height, to tell the ground itself from things standing on it. `leaf`: hedges, which nobody bumps into either, but which do have a height. */
  constructor(root: THREE.Object3D, skip: Set<THREE.Object3D>, private ghost: Set<THREE.Material>, private glass: Set<THREE.Material>, private h: (x: number, z: number) => number, private leaf: Set<THREE.Material> = new Set()) {
    root.updateMatrixWorld(true); const visit = (o: THREE.Object3D) => { if (skip.has(o) || !o.visible || o.userData.dynamic) return; if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) this.take(o as THREE.Mesh); for (const c of o.children) visit(c) }; visit(root)
    for (const l of [this.sorted, this.leafy]) for (const [k, a] of l) l.set(k, this.parts.length < 1024 ? Uint32Array.from(a) : Float64Array.from(a)) // complete: from here on they are only read
  }
  /** On a phone the big town meshes are kept here in 16 bits (steps of a centimetre or two, heights finer), and the long numbers go as soon as the graphics card has them. */
  private kemas(g: THREE.BufferGeometry, m: THREE.Matrix4): Part | null {
    const p = g.attributes.position as THREE.BufferAttribute; if (!HEMAT || p.count < 20000 || !(p.array instanceof Float32Array) || (p as unknown as { isInterleavedBufferAttribute?: true }).isInterleavedBufferAttribute) return null; g.computeBoundingBox(); g.computeBoundingSphere(); const b = g.boundingBox!, a = p.array, o = new Uint16Array(a.length), lo = b.min.toArray(), k = b.max.toArray().map((v, e) => (v - lo[e]) / 65535 || 1e-9)
    for (let i = 0; i < a.length; i++) o[i] = Math.round((a[i] - lo[i % 3]) / k[i % 3]); lepas(p); return { p: new THREE.BufferAttribute(o, 3), i: g.index, m: new THREE.Matrix4().makeScale(k[0], k[1], k[2]).setPosition(lo[0], lo[1], lo[2]).premultiply(m) }
  }
  private take(o: THREE.Mesh) {
    const mat = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial, inst = o as THREE.InstancedMesh, g = o.geometry, p = g.attributes.position as THREE.BufferAttribute; if (!p || !mat || (mat as unknown as THREE.ShaderMaterial).isShaderMaterial || o.userData.ghost) return
    const n = (g.index ? g.index.count : p.count) / 3; if (inst.isInstancedMesh) {
      g.computeBoundingBox(); const b = g.boundingBox!, H = b.max.y - b.min.y, M = new THREE.Matrix4(), sway = String(mat.customProgramCacheKey?.()).includes('sway'), c = v3(), s = v3(), q = new THREE.Quaternion(), t = v3()
      if (sway || mat.alphaTest > 0 || (H > 2.6 && n > 300)) { // trees: trunks are round solids in the world, crowns are soft balls for the camera
        if (mat.side !== THREE.DoubleSide && !mat.alphaTest) return
        for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, M); M.premultiply(o.matrixWorld); M.decompose(t, q, s); b.getCenter(c).applyMatrix4(M); const e: Crown = { x: c.x, y: c.y, z: c.z, rx: ((b.max.x - b.min.x + b.max.z - b.min.z) / 4) * s.x * .8, ry: (H / 2) * s.y * .86 }; for (let X = Math.floor((e.x - e.rx) / CHUNK); X <= Math.floor((e.x + e.rx) / CHUNK); X++) for (let Z = Math.floor((e.z - e.rx) / CHUNK); Z <= Math.floor((e.z + e.rx) / CHUNK); Z++) { const k = this.key(X, Z); (this.crowns.get(k) ?? this.crowns.set(k, []).get(k)!).push(e) } }
        return
      }
      if (n * inst.count > 400000) return; for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, M); this.sort({ p, i: g.index, m: M.clone().premultiply(o.matrixWorld) }, n) } return
    }
    const leafy = this.leaf.has(mat); if (!leafy && (this.ghost.has(mat) || (!this.glass.has(mat) && (mat.transparent || mat.alphaTest > 0)))) return
    const part = this.kemas(g, o.matrixWorld) ?? { p, i: g.index, m: o.matrixWorld.equals(new THREE.Matrix4()) ? null : o.matrixWorld.clone() }; if (leafy) this.sort(part, n, this.leafy); else this.sort({ ...part, wet: !!o.userData.water }, n)
  }
  private key(x: number, z: number) { return (x + 2048) * 4096 + z + 2048 }
  private sort(part: Part, n: number, into = this.sorted) {
    const id = this.parts.push(part) - 1, { p, i, m } = part, q = v3(); if (n > 4e6) return; for (let t = 0; t < n; t++) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let e = 0; e < 3; e++) { const k = i ? i.getX(t * 3 + e) : t * 3 + e; let x = p.getX(k), z = p.getZ(k); if (m) { q.set(x, p.getY(k), z).applyMatrix4(m); x = q.x; z = q.z } if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z }
      const X0 = Math.floor(x0 / CHUNK), X1 = Math.floor(x1 / CHUNK), Z0 = Math.floor(z0 / CHUNK), Z1 = Math.floor(z1 / CHUNK); if ((X1 - X0 + 1) * (Z1 - Z0 + 1) > 400) continue; const v = id * 4194304 + t; this.count++
      for (let X = X0; X <= X1; X++) for (let Z = Z0; Z <= Z1; Z++) { const k = this.key(X, Z), a = into.get(k) as number[] | undefined; a ? a.push(v) : into.set(k, [v]) } }
  }
  private make(X: number, Z: number) {
    const k = this.key(X, Z), old = this.done.get(k); if (old !== undefined) return old; const list = this.sorted.get(k); if (!list) { this.done.set(k, null); return null } const N = CHUNK / CELL, out: number[][] = Array.from({ length: N * N }, () => []), a = v3(), b = v3(), c = v3(), u = v3(), w = v3()
    const pond: number[] = []; for (const v of list) {
      const { p, i, m, wet } = this.parts[Math.floor(v / 4194304)], t = v % 4194304, get = (e: number, o: V3) => { o.fromBufferAttribute(p, i ? i.getX(t * 3 + e) : t * 3 + e); if (m) o.applyMatrix4(m) }; get(0, a); get(1, b); get(2, c); u.subVectors(b, a).cross(w.subVectors(c, a)); const L = u.length(); if (L < 1e-7) continue
      let ny = Math.abs(u.y / L); const mx = (a.x + b.x + c.x) / 3, mz = (a.z + b.z + c.z) / 3, my = (a.y + b.y + c.y) / 3; if (wet && my - this.h(mx, mz) < 1) { pond.push(a.x, a.z, b.x, b.z, c.x, c.z, my); continue } /* water in a basin: feet go to the bottom */ if (ny > .8 && Math.abs(my - this.h(mx, mz)) < .5) ny = 2 // the ground itself, roads, pavements
      const x0 = clamp(Math.floor((Math.min(a.x, b.x, c.x) - X * CHUNK) / CELL), 0, N - 1), x1 = clamp(Math.floor((Math.max(a.x, b.x, c.x) - X * CHUNK) / CELL), 0, N - 1), z0 = clamp(Math.floor((Math.min(a.z, b.z, c.z) - Z * CHUNK) / CELL), 0, N - 1), z1 = clamp(Math.floor((Math.max(a.z, b.z, c.z) - Z * CHUNK) / CELL), 0, N - 1)
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out[x * N + z].push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, ny) }
    if (pond.length) this.ponds.set(k, new Float32Array(pond)); const made = out.map(a => (a.length ? new Float32Array(a) : null)); this.done.set(k, made); return made
  }
  private cell(cx: number, cz: number) { const N = CHUNK / CELL, X = Math.floor(cx / N), Z = Math.floor(cz / N); return this.make(X, Z)?.[(cx - X * N) * N + cz - Z * N] }
  /** Is this spot already worked out? (Far away it is not worth it.) */
  ready(x: number, z: number) { return this.out && !this.out.inTown(x, z) ? this.out.ready(x, z) : this.done.has(this.key(Math.floor(x / CHUNK), Math.floor(z / CHUNK))) }
  /** Prepare one nearby chunk per call, so walking never hitches, and forget the ones left far behind. */
  warm(x: number, z: number) {
    if (this.done.size > (HEMAT ? 110 : 420)) for (const k of this.done.keys()) { const X = Math.floor(k / 4096) - 2048, Z = (k % 4096) - 2048; if (Math.hypot(X * CHUNK - x, Z * CHUNK - z) > (HEMAT ? 60 : 110)) this.done.delete(k) }
    const X = Math.floor(x / CHUNK), Z = Math.floor(z / CHUNK); for (let r = 0; r <= 2; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (!this.done.has(this.key(X + i, Z + j))) { this.make(X + i, Z + j); return } }
  /** Surface of the water in a basin on this spot, or -Infinity. */
  water(x: number, z: number) {
    const T = this.ponds.get(this.key(Math.floor(x / CHUNK), Math.floor(z / CHUNK))); if (T) for (let i = 0; i < T.length; i += 7) { const ax = T[i], az = T[i + 1], bx = T[i + 2] - ax, bz = T[i + 3] - az, cx = T[i + 4] - ax, cz = T[i + 5] - az, px = x - ax, pz = z - az, d = bx * cz - cx * bz; if (d === 0) continue; const u = (px * cz - cx * pz) / d, v = (bx * pz - px * bz) / d; if (u >= -.01 && v >= -.01 && u + v <= 1.01) return T[i + 6] } return this.out?.water(x, z) ?? -Infinity
  }
  /** Standing in ornamental plants? Their height above `y`, or 0. */
  plants(x: number, z: number, y: number) { const t = this.hedge(x - .12, x + .12, z - .12, z + .12, y); return t > y && t < y + 1.1 ? t - y : 0 }
  /** Highest surface at or below `top`, or -Infinity. */
  floor(x: number, z: number, top: number) {
    const T = this.cell(Math.floor(x / CELL), Math.floor(z / CELL)); let best = this.out?.floor(x, z, top) ?? -Infinity; if (!T) return best
    for (let i = 0; i < T.length; i += STRIDE) { if (T[i + 9] < .55) continue; const ax = T[i], az = T[i + 2], bx = T[i + 3] - ax, bz = T[i + 5] - az, cx = T[i + 6] - ax, cz = T[i + 8] - az, px = x - ax, pz = z - az, d = bx * cz - cx * bz; if (Math.abs(d) < 1e-9) continue; const u = (px * cz - cx * pz) / d, v = (bx * pz - px * bz) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0002) continue; const y = T[i + 1] + (T[i + 4] - T[i + 1]) * u + (T[i + 7] - T[i + 1]) * v; if (y <= top && y > best) best = y }
    return best
  }
  /** Did the last ray meet the back of a face? Nobody but a person inside a hollow house sees those. */ behind = false
  /** Distance along a ray to the first solid face (terrain excluded), or `max`. */
  ray(o: V3, d: V3, max: number) {
    this.behind = false; let best = this.out?.ray(o, d, max) ?? max, cx = Math.floor(o.x / CELL), cz = Math.floor(o.z / CELL); const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, ix = Math.abs(d.x) > 1e-9 ? 1 / d.x : 1e12, iz = Math.abs(d.z) > 1e-9 ? 1 / d.z : 1e12; let tx = ((cx + (sx > 0 ? 1 : 0)) * CELL - o.x) * ix, tz = ((cz + (sz > 0 ? 1 : 0)) * CELL - o.z) * iz, t = 0
    for (let g = 0; g < 200 && t < best; g++) {
      const T = this.cell(cx, cz); if (T) for (let i = 0; i < T.length; i += STRIDE) {
        if (T[i + 9] > 1.5) continue; const e1x = T[i + 3] - T[i], e1y = T[i + 4] - T[i + 1], e1z = T[i + 5] - T[i + 2], e2x = T[i + 6] - T[i], e2y = T[i + 7] - T[i + 1], e2z = T[i + 8] - T[i + 2], px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-10) continue
        const inv = 1 / det, qx = o.x - T[i], qy = o.y - T[i + 1], qz = o.z - T[i + 2], u = (qx * px + qy * py + qz * pz) * inv; if (u < 0 || u > 1) continue; const rx = qy * e1z - qz * e1y, ry = qz * e1x - qx * e1z, rz = qx * e1y - qy * e1x, v = (d.x * rx + d.y * ry + d.z * rz) * inv; if (v < 0 || u + v > 1) continue; const w = (e2x * rx + e2y * ry + e2z * rz) * inv; if (w > .001 && w < best) { best = w; this.behind = det < 0 } }
      if (tx < tz) { t = tx; tx += Math.abs(CELL * ix); cx += sx } else { t = tz; tz += Math.abs(CELL * iz); cz += sz } }
    return best
  }
  /** How high the thing is that stands on this spot: the top of whatever is drawn over a little square and leaves no room to pass under or through it, seen from the ground at `from`. -Infinity when nothing is drawn here. */
  tall(x: number, z: number, r: number, from: number) {
    this.n = 0; const x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r; for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) { const T = this.cell(cx, cz); if (T) for (let i = 0; i < T.length; i += STRIDE) if (T[i + 9] < 1.5) this.span(T, i, x0, x1, z0, z1, from) }
    const top = Math.max(this.pile(from), this.out?.tall(x, z, r, from) ?? -Infinity); return top > -1e9 ? top : this.hedge(x0, x1, z0, z1, from)
  }
  private n = 0
  private hedge(x0: number, x1: number, z0: number, z1: number, from: number) {
    this.n = 0; for (let X = Math.floor(x0 / CHUNK); X <= Math.floor(x1 / CHUNK); X++) for (let Z = Math.floor(z0 / CHUNK); Z <= Math.floor(z1 / CHUNK); Z++) { const L = this.leafy.get(this.key(X, Z)); if (L) for (const v of L) { const { p, i, m } = this.parts[Math.floor(v / 4194304)], t = v % 4194304; for (let e = 0; e < 3; e++) { EDGE.fromBufferAttribute(p, i ? i.getX(t * 3 + e) : t * 3 + e); if (m) EDGE.applyMatrix4(m); EDGE.toArray(ONE, e * 3) } this.span(ONE, 0, x0, x1, z0, z1, from) } } return this.pile(from)
  }
  /** Notes from where to where a face goes up over the square. */
  private span(T: Float32Array, i: number, x0: number, x1: number, z0: number, z1: number, from: number) {
    const ax = T[i], bx = T[i + 3], ex = T[i + 6], az = T[i + 2], bz = T[i + 5], ez = T[i + 8]; if (this.n > SPANS.length - 2 || (ax < x0 && bx < x0 && ex < x0) || (ax > x1 && bx > x1 && ex > x1) || (az < z0 && bz < z0 && ez < z0) || (az > z1 && bz > z1 && ez > z1) || (T[i + 1] <= from && T[i + 4] <= from && T[i + 7] <= from)) return
    let m = 3, A = CUT0, B = CUT1; for (let e = 0; e < 9; e++) A[e] = T[i + e]; for (let s = 0; s < 4 && m; s++) { const c = s < 2 ? 0 : 2, w = s === 0 ? x0 : s === 1 ? x1 : s === 2 ? z0 : z1, g = s % 2 ? -1 : 1; let k = 0; for (let e = 0; e < m; e++) { const p = e * 3, q = ((e + 1) % m) * 3, dp = (A[p + c] - w) * g, dq = (A[q + c] - w) * g; if (dp >= 0) { B[k++] = A[p]; B[k++] = A[p + 1]; B[k++] = A[p + 2] } if (dp >= 0 !== dq >= 0) { const t = dp / (dp - dq); B[k++] = A[p] + (A[q] - A[p]) * t; B[k++] = A[p + 1] + (A[q + 1] - A[p + 1]) * t; B[k++] = A[p + 2] + (A[q + 2] - A[p + 2]) * t } } m = k / 3; const o = A; A = B; B = o }
    if (!m) return; let lo = 1e9, hi = -1e9; for (let e = 0; e < m; e++) { const y = A[e * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y } SPANS[this.n++] = lo; SPANS[this.n++] = hi
  }
  /** Piles up what was noted: from the ground on, over every gap that is too low for a body. */
  private pile(from: number) { const n = this.n; let top = -Infinity; for (let on = true; on;) { on = false; const reach = top === -Infinity ? from + 1.5 : top + ROOM; for (let i = 0; i < n; i += 2) if (SPANS[i + 1] > top && SPANS[i] <= reach && SPANS[i + 1] > from) { top = SPANS[i + 1]; on = true } } return top }
  /** Is this point inside the leaves of a tree? */
  leaves(x: number, y: number, z: number) { const L = this.crowns.get(this.key(Math.floor(x / CHUNK), Math.floor(z / CHUNK))); if (L) for (const e of L) if (((x - e.x) ** 2 + (z - e.z) ** 2) / (e.rx * e.rx) + ((y - e.y) / e.ry) ** 2 < 1) return true; return this.out?.leaves(x, y, z) ?? false }
  /** Push a wheel off the edge of a low floor, such as a shop's terrace: people step onto it, wheels do not, and they must not sink into it either. Only what ends below the knee; anything taller is in the town's own list of solid things. */
  ledge(p: XZ, y: number, r: number) {
    let hit = false; const h = y + .24, top = y + .85, x0 = Math.floor((p.x - r) / CELL), x1 = Math.floor((p.x + r) / CELL), z0 = Math.floor((p.z - r) / CELL), z1 = Math.floor((p.z + r) / CELL)
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) { const T = this.cell(cx, cz); if (T) for (let i = 0; i < T.length; i += STRIDE) { if (T[i + 9] > .6 || (T[i + 1] > h) === (T[i + 4] > h) && (T[i + 4] > h) === (T[i + 7] > h) || Math.max(T[i + 1], T[i + 4], T[i + 7]) > top) continue
      let n = 0, ax = 0, az = 0, bx = 0, bz = 0; for (let e = 0; e < 3; e++) { const a = i + e * 3, b = i + ((e + 1) % 3) * 3, ya = T[a + 1] - h, yb = T[b + 1] - h; if (ya > 0 === yb > 0) continue; const t = ya / (ya - yb), X = T[a] + (T[b] - T[a]) * t, Z = T[a + 2] + (T[b + 2] - T[a + 2]) * t; if (n++) { bx = X; bz = Z } else { ax = X; az = Z } } if (n < 2) continue
      const dx = bx - ax, dz = bz - az, t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)), ex = p.x - ax - dx * t, ez = p.z - az - dz * t, d = Math.hypot(ex, ez); if (d < r && d > 1e-5) { p.x += (ex / d) * (r - d); p.z += (ez / d) * (r - d); hit = true } } }
    return hit
  }
  /** Push a round body out of anything upright between step and chest height. */
  push(p: XZ, y: number, r: number, low = STEP + .01) {
    let hit = this.out?.push(p, y, r, low) ?? false; const x0 = Math.floor((p.x - r) / CELL), x1 = Math.floor((p.x + r) / CELL), z0 = Math.floor((p.z - r) / CELL), z1 = Math.floor((p.z + r) / CELL)
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) { const T = this.cell(cx, cz); if (T) for (let i = 0; i < T.length; i += STRIDE) { if (T[i + 9] > .6) continue; for (const h of [y + low, y + .55, y + 1.05]) {
      let n = 0, ax = 0, az = 0, bx = 0, bz = 0; for (let e = 0; e < 3; e++) { const a = i + e * 3, b = i + ((e + 1) % 3) * 3, ya = T[a + 1] - h, yb = T[b + 1] - h; if (ya > 0 === yb > 0) continue; const t = ya / (ya - yb), X = T[a] + (T[b] - T[a]) * t, Z = T[a + 2] + (T[b + 2] - T[a + 2]) * t; if (n++) { bx = X; bz = Z } else { ax = X; az = Z } } if (n < 2) continue
      const dx = bx - ax, dz = bz - az, t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)), ex = p.x - ax - dx * t, ez = p.z - az - dz * t, d = Math.hypot(ex, ez); if (d < r && d > 1e-5) { p.x += (ex / d) * (r - d); p.z += (ez / d) * (r - d); hit = true } } } }
    return hit
  }
}

/* ------------------------------------------------------------------ *
 *  CAMERA: follows with a little lag, comes in fast when something is *
 *  in the way, and goes back out slowly.                              *
 * ------------------------------------------------------------------ */
export class Rig {
  yaw = 0; pitch = .15; dist = 4.1; at = v3(); hot = false; private d = 4.1; private idle = 9; private hand = 0; private kick = 0; private vy = 0; private first = true; private side = .3; private up = 0; /** seconds that something has been in the way; how far it looks down because there is no room behind */ private shut = 0; private tight = 0
  /** How high the camera has to be here to look over what drives or stands there. */ over: (x: number, z: number) => number = () => -Infinity
  /** What hangs down now and can be gone later, such as the shutter of a closed shop: distance along a ray. */ veil: (o: V3, d: V3, max: number) => number = (_o, _d, max) => max
  constructor(public cam: THREE.PerspectiveCamera, private space: Space, private h: (x: number, z: number) => number, private solids: { x: number; z: number; r: number; top?: number | 'gambar' }[]) {}
  /** A mouse that only trembles under a resting hand does not count as looking round. */
  turn(dx: number, dy: number) { this.yaw -= dx; this.pitch = clamp(this.pitch + dy, -.45, 1.25); if ((this.hand += Math.abs(dx) + Math.abs(dy)) > .03) this.idle = 0 }
  zoom(k: number) { this.dist = clamp(this.dist + k, 1.7, 11) }
  /** A landing or a crash: one dip. With a direction in the world (x, z) it is a blow: the picture is knocked the way the blow goes, `lift` up or down, and swings back once. */
  bump(k: number, x = 0, z = 0, lift = 0) {
    if (!x && !z) { this.kick = Math.max(this.kick, k); return } if (k <= 0) return; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), r = x * c - z * s, f = -(x * s + z * c), P = this.knock, V = this.knockV
    const to = [(lift * .011 - Math.max(0, f) * .007) * k, -r * .03 * k, -r * .024 * k, Math.max(-.45, f) * .2 * k]; for (let i = 0; i < 4; i++) { P[i] = clamp(P[i] * .4 + to[i] * .6, -.2, .2); V[i] = to[i] * 26 }
  }
  /** tilt, turn, roll (radians) and metres towards the picture, each on a spring */ private knock = [0, 0, 0, 0]; private knockV = [0, 0, 0, 0]
  private sway(dt: number) {
    const P = this.knock, V = this.knockV; let on = 0; for (let i = 0; i < 4; i++) on += Math.abs(P[i]) + Math.abs(V[i]) * .02; if (on < 1e-4) return; const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < 4; i++) for (let q = 0; q < n; q++) { V[i] += (-P[i] * 520 - V[i] * 21) * h; P[i] += V[i] * h }
    this.cam.translateZ(-P[3]); this.cam.rotateX(P[0]); this.cam.rotateY(P[1]); this.cam.rotateZ(P[2])
  }
  snap() { this.first = true }
  private blocked(o: V3, d: V3, max: number) { // five parallel feelers; one thin pole alone does not count
    const n = Math.hypot(d.x, d.z) || 1e-6, rx = -d.z / n, rz = d.x / n, ux = -d.y * rz, uy = d.x * rz - d.z * rx, uz = d.y * rx, s = FEEL, one = (i: number, a: number, b: number) => (s[i] = this.space.ray(FROM.set(o.x + rx * a + ux * b, o.y + uy * b, o.z + rz * a + uz * b), d, max))
    const c = one(0, 0, 0), l = one(1, .2, 0), r = one(2, -.2, 0), mid = Math.min(c, one(3, 0, .17), one(4, 0, -.17)); s.sort(); let best = s[1]; if (s[0] > .9 && best - s[0] < 1.25) best = s[0] // ... unless it would stand right in front of the lens
    if (Math.min(l, r) > mid + .8 && mid < max - .55) best = Math.min(l, r) // narrower than a head: let it pass by instead of rushing in and out again
    for (const t of this.solids) { if (t.r < .22 || t.r > 1) continue; const ex = t.x - o.x, ez = t.z - o.z, H = Math.hypot(d.x, d.z) || 1e-6, k = (ex * d.x + ez * d.z) / (H * H); if (k < .25 || k > best || (typeof t.top === 'number' && o.y + d.y * k > t.top + .15)) continue; const off = Math.abs(ex * d.z - ez * d.x) / H; if (off < t.r * .7) best = Math.min(best, k - t.r / H) } return best
  }
  /** how fast the view is coming round, rad/s */ private swing = 0
  /** head: point to look at. behind: heading to drift behind (null = leave the view alone). `ride`: the slope under the vehicle we follow; `pull` is used as it is, and softly again after a look round. */
  follow(dt: number, head: V3, dist: number, o: { behind: number | null; speed: number; pull: number; side: number; round?: boolean; ride?: number }) {
    this.idle += dt; this.hand *= Math.exp(-dt * 5); const snap = this.first; if (this.first) { this.first = false; this.at.copy(head); this.d = dist }
    if (o.behind !== null && o.ride !== undefined) { const e = wrap(o.behind + Math.PI - this.yaw), g = smooth(.8, 1.7, this.idle), on = smooth(.15, 2.2, o.speed), top = 3.2 * g, go = dt > 0 ? (e * (1 - Math.exp(-dt * o.pull * g))) / dt : 0; this.swing = clamp(this.swing + clamp(clamp(go, -top, top) - this.swing, -16 * dt, 16 * dt), -top, top) /* looking back while reversing is a turn of the head, not a jump */; this.yaw += this.swing * dt; this.pitch = lerp(this.pitch, clamp(.15 - o.ride * .55, .02, .4), 1 - Math.exp(-dt * 1.1 * on * g)) }
    else if (o.behind !== null && this.idle > 1.4) { const e = wrap(o.behind + Math.PI - this.yaw); if (o.round || Math.abs(e) < 2.5) this.yaw += e * (1 - Math.exp(-dt * o.pull * smooth(.4, 4, o.speed))); this.pitch = lerp(this.pitch, .15, 1 - Math.exp(-dt * .35 * smooth(.4, 4, o.speed))) }
    // flat position follows closely, height follows softly so steps and kerbs do not shake the view
    const k = 1 - Math.exp(-dt * lerp(10, 15, clamp(o.speed / 8))); this.at.x = lerp(this.at.x, head.x, k); this.at.z = lerp(this.at.z, head.z, k); const w = 11; this.vy += ((head.y - this.at.y) * w * w - 2 * w * this.vy) * Math.min(dt, .033); this.at.y += this.vy * Math.min(dt, .033); if (this.at.distanceTo(head) > 3) this.at.copy(head); this.kick *= Math.exp(-dt * 7)
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), P = Math.min(1.25, this.pitch + this.tight), R = v3(cy, 0, -sy), at = this.at.clone(); at.y -= this.kick * .16
    const room = this.space.ray(at, R, o.side + .3); this.side = lerp(this.side, Math.max(0, Math.min(o.side, room - .3)), 1 - Math.exp(-dt * 8)); at.addScaledVector(R, Math.min(this.side, Math.max(0, room - .25)))
    const D = v3(sy * Math.cos(P), Math.sin(P), cy * Math.cos(P)); let free = Math.max(.35, Math.min(this.blocked(at, D, dist + .3), this.veil(at, D, dist + .3)) - .3); free = Math.min(free, dist)
    // do not stop inside leaves: come closer until the view is clear
    for (let i = 0; i < 24 && free > .6 && this.space.leaves(at.x + D.x * free, at.y + D.y * free, at.z + D.z * free); i++) free -= .3
    if (snap) { this.d = free; this.shut = this.tight = 0 } else if (free < this.d) { this.shut += dt; if (this.shut > .06 || o.ride === undefined) this.d = Math.max(free, this.d - Math.max((this.d - free) * (1 - Math.exp(-dt * (o.ride === undefined ? 20 : 13))), dt * 2)) } else { this.shut = 0; this.d = Math.min(free, lerp(this.d, free, 1 - Math.exp(-dt * 3.2))) } // quickly in, but never in one jump: a pot or a post that only flies past does not count
    { const t = smooth(2.5, 1.3, this.d) * .5; this.tight = lerp(this.tight, t, 1 - Math.exp(-dt * (t > this.tight ? 4 : 1))) } /* no room behind: over the shoulder from above, not against the back */ const c = this.cam.position.copy(at).addScaledVector(D, this.d); c.y = Math.max(c.y, this.h(c.x, c.z) + .4, this.space.floor(c.x, c.z, Math.min(c.y + .35, at.y - .6)) + .25); this.up = lerp(this.up, Math.max(0, Math.min(2.2, this.over(c.x, c.z) - c.y)), 1 - Math.exp(-dt * 7)); c.y += this.up; this.cam.lookAt(at); this.sway(dt)
    const fov = 57 + smooth(3.8, 6.5, o.speed) * 5; if (Math.abs(this.cam.fov - fov) > .02) { this.cam.fov = lerp(this.cam.fov, fov, 1 - Math.exp(-dt * 3)); this.cam.updateProjectionMatrix() }
  }
}

/* ------------------------------------------------------------------ *
 *  PLAYER: heavy but answers at once. Speed builds up and dies down,  *
 *  turning is slower the faster you go, jumps keep their momentum.    *
 * ------------------------------------------------------------------ */
const ASIDE = [.3, -.3, .6, -.6], SIDE = { x: 0, z: 0 }, FEEL = new Float32Array(5), FROM = v3(), HEAD = v3(), PUSH = v3(), SKY = v3(0, 1, 0)
export const PACE = { walk: 1.65, jog: 3.5, sprint: 6.1 }
export type Input = { f: number; s: number; run: boolean; jog: boolean }
type State = 'ground' | 'crouch' | 'air' | 'land' | 'stagger' | 'door' | 'vault'
type Door = { t: number; len: number; from: XZ; to: XZ; y: number; face: number; go: XZ | null; end: () => void; into: boolean }
export class Player {
  /** 1 is normal; hunger makes running slower */ pace = 1
  x = 0; y = 0; z = 0; speed = 0; state: State = 'ground'; vy = 0; hidden = false; onLand: ((hard: number) => void) | null = null
  private vx = 0; private vz = 0; private turn = 0; private t = 0; private buffer = 0; private top = 0; private door: Door | null = null; private held = 0; private leapt = false; private seek = 0; /** seconds left of going sideways */ private slim = 0; private wedge = 0
  /** Looks for what can be climbed over, and the climb itself. */ readonly find: Finder; over: Vault | null = null
  /** How deep the feet are in water, metres; and are they in somebody's flower bed? */ wet = 0; green = 0; private look = 0
  /** Cars to stand on. */ private cars: Tops | null = null
  climbs(t: Tops) { this.cars = this.find.cars = t; this.find.taken = (x, z, r, y) => { for (const o of this.about) if (Math.hypot(o.x - x, o.z - z) < o.r + r - .06 && !(t.at(x, z) > y - .3)) return true; return false } }
  private about: { x: number; z: number; r: number }[] = []
  constructor(public me: Person, private space: Space, private h: (x: number, z: number) => number, private walls: Walls) { this.find = new Finder(space, this.ground, walls) }
  /** Ground under a point: the highest thing you could step onto from height `near`. */
  ground = (x: number, z: number, near: number, up = STEP) => { let g = this.space.floor(x, z, near + up); if (this.cars?.any) { const c = this.cars.at(x, z); if (c > g && c <= near + up) g = c } const n = this.h(x, z); return g > n - .6 ? g : n }
  put(x: number, z: number, heading: number, /** where the body lay: a floor above the land counts too */ y = -Infinity) { this.door = null; this.drop(); this.x = x; this.z = z; this.y = this.ground(x, z, Math.max(y, this.h(x, z)) + .3); this.me.heading = heading; this.speed = this.vx = this.vz = this.vy = 0; this.state = 'ground'; this.me.air = false; this.me.do('', 1, .01); this.me.reset(); this.sync() }
  jump() { this.buffer = .16 }
  get busy() { return this.state === 'door' || this.state === 'stagger' || this.state === 'vault' }
  private fits(x: number, z: number, tall: number) { return this.space.ray(HEAD.set(x, this.y + .75, z), SKY, tall - .75) > tall - .81 }
  /** Have the walls thrown us into a wall that is drawn, or right through it (standing in an open shop, close to its side wall)? Then it is the drawn one that holds. */
  private through(x: number, z: number) { const dx = this.x - x, dz = this.z - z, d = Math.hypot(dx, dz); return d > .12 && this.space.ray(HEAD.set(x, this.y + 1, z), PUSH.set(dx / d, 0, dz / d), d + .27) < d + .27 }
  /** Pushing on for a while and still on the same spot: is there really no way to go from here? */
  private pin = 0; private pinX = 0; private pinZ = 0; /** seconds pushed towards each of eight sides */ private sides = new Float32Array(8)
  private shut(x0: number, y: number, z0: number, far = .34) {
    const X = this.x, Y = this.y, Z = this.z, R = far > 1 ? .3 : .19, need = far > 1 ? 4 : 1; let ways = 0; this.y = y; for (let k = 0; k < 12 && ways < need; k++) { let open = false; const sn = Math.sin(k * .5236) * .08, cs = Math.cos(k * .5236) * .08; this.x = x0; this.z = z0; for (let i = 0; i < far * 18 && !open; i++) { const x = (this.x += sn), z = (this.z += cs); this.walls(this, R, y + STEP); if (this.through(x, z)) { this.x = x; this.z = z } else if (Math.hypot(this.x - x, this.z - z) > .12) break /* deep inside something */; this.space.push(this, y, R - .03); open = Math.hypot(this.x - x0, this.z - z0) > far } if (open) ways++ } this.x = X; this.y = Y; this.z = Z; return ways < need
  }
  /** Inside a house that is only a shell: nothing but backs of walls around. */
  private hollow(x: number, y: number, z: number) { SIDE.x = x; SIDE.z = z; if (!this.walls(SIDE, .05, y + STEP)) return false; let n = 0; for (let k = 0; k < 8; k++) { this.space.ray(HEAD.set(x, y + 1, z), PUSH.set(Math.sin(k * .7854 + .2), 0, Math.cos(k * .7854 + .2)), 16); if (this.space.behind) n++ } return n > 6 }
  private lost = 0; private peep = 0
  /** Never a place without a way out: whoever is held on all sides squeezes through to the nearest spot where one can walk. */
  private squeeze(dt: number, dir: number) {
    const T = this.sides; if ((this.peep -= dt) < 0) { this.peep = .4; this.lost = this.hollow(this.x, this.y, this.z) ? this.lost + 1 : 0 } if (this.lost > 2 && this.state === 'ground') { this.out(); return } if (Math.hypot(this.x - this.pinX, this.z - this.pinZ) > .4) { this.pinX = this.x; this.pinZ = this.z; this.pin = 0; T.fill(0); return } T[((Math.round(dir / (Math.PI / 4)) % 8) + 8) % 8] += dt; if ((this.pin += dt) < 1.5 || this.state === 'air' || this.state === 'crouch') return
    this.pin = .7; let n = 0, both = false; for (let k = 0; k < 8; k++) if (T[k] > .15) { n++; if (T[(k + 4) % 8] > .15) both = true } if (!(n > 3 && both) /* tried it on all sides */ && !this.shut(this.x, this.y, this.z)) return; this.out()
  }
  private out() {
    for (let d = .3; d < 14; d += d < 3 ? .15 : .4) for (let k = 0; k < 16; k++) { const x = this.x + Math.sin(k * .3927) * d, z = this.z + Math.cos(k * .3927) * d, g = this.ground(x, z, this.y); if (g < this.y - 1.6 || !this.find.room(x, z, g) || this.shut(x, g, z, 1.1) || this.hollow(x, g, z)) continue
      this.pin = this.lost = 0; this.sides.fill(0); this.speed = this.turn = 0; this.state = 'door'; this.t = 0; this.door = { t: 0, len: .55, from: { x: this.x, z: this.z }, to: { x, z }, y: this.y, face: Math.atan2(x - this.x, z - this.z), go: null, end: () => { }, into: false }; return }
  }
  /** The same eye for what can be climbed, for somebody else. */
  finder() { return new Finder(this.space, (x, z, y) => this.ground(x, z, y), this.walls) }
  /** What strike() has to show for it. */
  get pose(): 'vault' | '' { return this.over ? 'vault' : '' }
  /** Breaks off a climb: somebody hit you, or you are put somewhere else. You end up at the nearest free spot beside the fence, never in it; true when that happened. */
  drop() {
    const v = this.over; if (!v) return false; v.stop(); this.over = null; this.state = 'ground'; this.me.air = false; const p = v.plan, sn = Math.sin(p.a), cs = Math.cos(p.a), was = (this.x - p.x) * sn + (this.z - p.z) * cs, ox = this.x, oz = this.z; let s = was > p.end / 2 ? p.end : 0
    for (let d = 0; d < p.end; d += .08) { const f = [was + d, was - d].find(q => q >= 0 && q <= p.end && this.find.room(p.x + sn * q, p.z + cs * q, this.ground(p.x + sn * q, p.z + cs * q, p.y + Math.max(0, p.to)))); if (f !== undefined) { s = f; break } } this.x = p.x + sn * s; this.z = p.z + cs * s; this.slip.set(ox - this.x, 0, oz - this.z); return true
  }
  /** What is still to be made up for after a drop, so the body slides there instead of jumping. */ readonly slip = v3()
  /** Fence, table or wall in that direction, near enough for this speed? Then go over it. */
  private vault(a: number, reach: number) {
    let p = this.find.look(this.x, this.y, this.z, a, reach, this.speed); if (!p && this.wedge > .04 && this.state !== 'air') for (const s of ASIDE) if ((p = this.find.look(this.x, this.y, this.z, a + s, reach, this.speed))) break /* pressed against the corner of something: over it at a slant */; if (!p) return false; const me = this.me; this.over = new Vault(me, p, this.speed); this.state = 'vault'; this.t = this.buffer = 0; this.turn = 0; this.vy = 0; me.air = true; me.leap = true; me.rise = 4; me.vy = 0; me.toLand = 9; me.do('', 1, .1); return true
  }
  private atVault(dt: number, run: boolean) {
    const v = this.over!, me = this.me, was = this.speed; v.step(dt); this.x = v.x; this.y = v.y; this.z = v.z; me.heading += wrap(v.plan.a - me.heading) * (1 - Math.exp(-dt * 16)); if (run) this.held += dt; if (v.slap) me.onStep?.(0, .35)
    if (v.done) { this.over = null; v.stop(); const go = v.run && was > 1.2; this.speed = go ? Math.min(was, v.speed) : Math.min(1.2, v.speed); this.vx = Math.sin(me.heading) * this.speed; this.vz = Math.cos(me.heading) * this.speed; this.y = this.ground(this.x, this.z, this.y); const k = clamp((v.plan.h - v.plan.to) / 1.6, .15, 1); me.g.position.y = this.y; me.mirror = true; me.touch(go, v.plan.on ? .15 : k * .7); if (!v.plan.on) { this.onLand?.(.16 + k * .22); me.do(go ? 'landRun' : 'land', go ? .5 + k * .5 : .3 + k * .6, .07) } this.t = 0; this.state = v.plan.on || go ? 'ground' : 'land' }
    me.speed = this.speed; this.sync(); me.update(dt)
  }
  private sync() { const g = this.me.g; g.position.set(this.x, this.y, this.z); g.rotation.y = this.me.heading; g.visible = !this.hidden }

  update(dt: number, i: Input, camYaw: number, others: { x: number; z: number; r: number }[]) {
    const me = this.me, m = Math.hypot(i.f, i.s); this.t += dt; this.buffer -= dt; this.space.warm(this.x, this.z); this.about = this.find.loose = others; this.cars?.gather(this.x, this.z); if (this.door) { this.atDoor(dt); return } if (this.over) { this.atVault(dt, m > 0 && i.run); return }
    // how fast, and which way
    const dir = m ? camYaw + Math.PI + Math.atan2(-i.s, i.f) : me.heading, e = wrap(dir - me.heading), off = Math.abs(e); this.held = m && i.run ? this.held + dt : 0
    let want = m ? (i.run ? lerp(PACE.jog, PACE.sprint, smooth(.35, 1.5, this.held)) * this.pace : i.jog ? PACE.jog * this.pace : PACE.walk) : 0; const locked = this.state === 'stagger' || (this.state === 'crouch' && this.speed < 1.6)
    if (this.wet > .04) want *= lerp(.9, .5, clamp(this.wet / .4)) // wading
    if (this.slim > 0) want = Math.min(want, 1.1)
    if (locked) want = 0; else if (this.state === 'land') want *= this.t < .16 ? .12 : .6
    if (off > .95 && this.speed < 1.1) want = Math.min(want, .05) // turn on the spot first
    else if (off > 1.75 && this.speed > 2.3) want = 1 // too fast to turn round: dig in first
    else want *= lerp(1, .55, smooth(.5, 2.1, off))
    if (this.state !== 'air') {
      const dig = m > 0 && off > 1.75 && this.speed > 2.3, up = lerp(6.5, 3.4, smooth(1.5, 5, this.speed)), down = dig ? 14 : m ? 8.5 : lerp(7.5, 10, smooth(2, 5, this.speed)); this.speed += clamp(want - this.speed, -down * dt, up * dt); if (want === 0 && this.speed < .05) this.speed = 0
      if (m && !locked) { const w = lerp(13.5, 7.5, smooth(1, 6, this.speed)), n = Math.max(1, Math.ceil(dt / .017)); for (let q = 0; q < n; q++) { const d = dt / n; this.turn += (wrap(dir - me.heading) * w * w - 2 * w * this.turn) * d; const cap = dig ? 2.4 : lerp(10.5, 5.2, smooth(1, 6, this.speed)); this.turn = clamp(this.turn, -cap, cap); me.heading += this.turn * d } } else { this.turn *= Math.exp(-dt * 14); me.heading += this.turn * dt }
      this.vx = Math.sin(me.heading) * this.speed; this.vz = Math.cos(me.heading) * this.speed
    } else if (m) { // in the air you can only lean a little
      const ax = Math.sin(dir), az = Math.cos(dir), a = 2.4 * dt, cap = Math.max(1.5, Math.hypot(this.vx, this.vz)); this.vx += ax * a; this.vz += az * a; const s = Math.hypot(this.vx, this.vz); if (s > cap) { this.vx *= cap / s; this.vz *= cap / s } me.heading += clamp(e, -1.4 * dt, 1.4 * dt) }

    // move, then get pushed out of walls, props, vehicles and people
    const x0 = this.x, z0 = this.z, steps = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / .15)); const R = this.slim > 0 ? .19 : .3, most = Math.max(Math.hypot(this.vx, this.vz) + 2, 4) * dt / steps; for (let q = 0; q < steps; q++) { const bx = this.x, bz = this.z; this.x += (this.vx * dt) / steps; this.z += (this.vz * dt) / steps; const wx = this.x, wz = this.z; this.walls(this, R, this.y + (this.state === 'air' ? AIR : this.y > this.h(this.x, this.z) + .3 ? PERCH : STEP)); if (this.through(wx, wz)) { this.x = wx; this.z = wz } this.space.push(this, this.y, R - .03, this.state === 'air' ? AIR : undefined); { const d = Math.hypot(this.x - bx, this.z - bz); if (d > most) { this.x = bx + (this.x - bx) * most / d; this.z = bz + (this.z - bz) * most / d } } /* whoever ends up inside something slides out of it, never jumps */ const on = this.cars?.any ? this.cars.at(this.x, this.z) : -Infinity, up = on > -1e9 && on <= this.y + STEP /* standing on it */; for (const o of others) { if (up && !(o as { soft?: boolean }).soft) continue; const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), r = o.r + R - .03; if (d < r && d > .01) { const k = Math.min(r - d, most) /* whoever steps off a car between its circles slides out, too */; this.x += (dx / d) * k; this.z += (dz / d) * k } } }
    const real = Math.hypot(this.x - x0, this.z - z0) / Math.max(dt, 1e-4)
    // wedged between two things, not just up against one: go sideways, as anybody would between two parked scooters
    const held = (r: number, ahead: number) => { const x = (SIDE.x = this.x + Math.sin(dir) * ahead), z = (SIDE.z = this.z + Math.cos(dir) * ahead); this.walls(SIDE, r, this.y + STEP); this.space.push(SIDE, this.y, r - .03); return Math.hypot(SIDE.x - x, SIDE.z - z) > .004 }
    if (this.state !== 'air') this.wedge = m > 0 && real < .3 && this.state !== 'stagger' ? this.wedge + dt : 0; if (this.slim > 0) this.slim = held(.3, 0) ? .3 : this.slim - dt; else if (this.wedge > .3) { this.wedge = .15; if (!held(.2, .16)) this.slim = .5 }
     if (this.state !== 'air' && real < this.speed - .4) this.speed = Math.max(real, this.speed - 22 * dt); else if (this.state === 'air' && real < Math.hypot(this.vx, this.vz) * .6) { this.vx = (this.x - x0) / dt; this.vz = (this.z - z0) / dt }

    if (m > 0) { this.squeeze(dt, dir); if (this.door) { this.sync(); me.update(dt); return } }
    // no walking with the head through an awning or a roof edge up on something, nor in under something that is lower than the chest
    const tall = this.y > this.h(this.x, this.z) + .3 ? 1.8 : 1.45; if ((this.x !== x0 || this.z !== z0) && !this.fits(this.x, this.z, tall) && this.fits(x0, z0, tall) && this.find.room(x0, z0, this.y, .2) /* whoever is inside something has to get out of it */) { this.x = x0; this.z = z0; this.speed *= .5; this.vx = this.vz = 0 }
    const g = this.ground(this.x, this.z, this.y, this.state === 'air' ? AIR : STEP)
    if (this.state === 'air') {
      if (this.leapt && m && (this.seek -= dt) < 0) { this.seek = .05; const s = Math.hypot(this.vx, this.vz); this.speed = s; if (this.vault(dir, .45 + s * .1)) { me.speed = s; this.sync(); me.update(dt); return } } // jumped a little early: the hands still find the top
      this.vy -= (this.vy > 0 ? 14.5 : 18.5) * dt; this.y += this.vy * dt; if (this.vy > 0 && this.space.ray(v3(this.x, this.y + 1.2, this.z), v3(0, 1, 0), .62) < .6) this.vy = 0; me.vy = this.vy; me.toLand = this.vy < 0 ? (this.y - g) / Math.max(.1, -this.vy) : 9; if (this.y <= g && this.vy <= 0) this.land(g)
    } else {
      if (this.y - g > .5) { this.state = 'air'; this.leapt = false; this.vy = 0; this.top = this.y; me.air = true; me.leap = this.speed > 2.4; me.rise = 4.4; me.mirror = Math.floor(me.phase * 2) % 2 === 0; me.do('', 1, .22) } else this.y = g
      if (this.buffer > 0 && (this.state === 'ground' || (this.state === 'land' && this.t > .1)) && this.vault(m ? dir : me.heading, .62 + this.speed * .24)) { me.speed = this.speed; this.sync(); me.update(dt); return }
      if (this.buffer > 0 && (this.state === 'ground' || (this.state === 'land' && this.t > .26))) { this.state = 'crouch'; this.t = 0; this.buffer = 0; me.do(this.speed > 2.4 ? 'crouchRun' : 'crouch', 1, .05) }
      if (this.state === 'crouch' && this.t >= (this.speed > 2.4 ? .075 : .12)) this.takeOff(m > 0 ? dir : null)
      if (this.state === 'land' && this.t > .42) this.state = 'ground'; if (this.state === 'stagger' && this.t > 1.35) this.state = 'ground'
      if (this.state === 'stagger') { const q = smooth(.5, .62, this.t) * smooth(.95, .8, this.t) * .7; this.speed = Math.max(this.speed, q) }
    }
    { const w = this.space.water(this.x, this.z) - this.y; this.wet = w > 0 && w < 1 ? w : 0; if ((this.look -= dt) < 0) { this.look = .3; this.green = this.state === 'air' ? 0 : this.space.plants(this.x, this.z, this.y) } }
    me.speed = this.speed; this.sync(); me.update(dt)
  }
  private takeOff(dir: number | null) {
    const me = this.me, run = this.speed > 2.4; this.state = 'air'; this.leapt = true; this.seek = 0; this.top = this.y; this.vy = run ? 4.35 : 4.5; me.rise = this.vy; me.vy = this.vy; me.air = true; me.leap = run; if (run) { const s = this.speed + .35; this.vx = Math.sin(me.heading) * s; this.vz = Math.cos(me.heading) * s; const l = me.phase - Math.floor(me.phase); me.mirror = l < .5 } else if (dir !== null) { this.vx = Math.sin(me.heading) * 1.5; this.vz = Math.cos(me.heading) * 1.5 } me.do('', 1, .09)
  }
  private land(g: number) {
    const me = this.me, v = -this.vy, k = clamp((v - 1.5) / 6.5, .25, 1), s = Math.hypot(this.vx, this.vz), run = me.leap && s > 2.2 && v < 8.6; this.y = g; this.vy = 0; this.t = 0; this.speed = run ? s * lerp(.94, .82, k) : s * (v > 8.6 ? .15 : .35); me.g.position.y = g; me.touch(run, k); this.onLand?.(clamp(v / 9, .2, 1.4))
    if (v > 9.4) { this.state = 'stagger'; me.do('stagger', clamp((v - 9) / 4), .06) } else if (run) { this.state = 'ground'; me.do('landRun', lerp(.6, 1.25, k), .07) } else { this.state = 'land'; me.do('land', lerp(.35, 1, k), .06) }
  }

  /** Walk to the door side, reach, duck and sit; `end` runs when the person is inside. */
  board(car: { x: number; z: number; heading: number; w: number; seatZ: number }, end: () => void) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading), dx = this.x - car.x, dz = this.z - car.z, sd = dx * c - dz * s > 0 ? 1 : -1, at = (o: number, f: number): XZ => ({ x: car.x + c * o * sd + s * f, z: car.z - s * o * sd + c * f }), go = at(car.w / 2 + .5, car.seatZ), me = this.me
    me.mirror = sd > 0; this.state = 'door'; this.door = { t: 0, len: .6, from: go, to: at(car.w / 2 - .32, car.seatZ), y: this.y, face: car.heading, go, end, into: true }; this.t = 0
  }
  leave(car: { x: number; z: number; heading: number; w: number; seatZ: number; free: (p: XZ) => boolean }) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading), at = (sd: number, o: number): XZ => ({ x: car.x + c * o * sd + s * car.seatZ, z: car.z - s * o * sd + c * car.seatZ }); let sd = -1; if (!car.free(at(-1, car.w / 2 + .5)) && car.free(at(1, car.w / 2 + .5))) sd = 1
    const to = at(sd, car.w / 2 + .52), from = at(sd, car.w / 2 - .3); this.hidden = false; this.put(from.x, from.z, car.heading); this.me.mirror = sd > 0; this.me.do('leave', 1, .01); this.state = 'door'; this.t = 0; this.door = { t: 0, len: .8, from, to, y: this.y, face: car.heading, go: null, end: () => { this.walls(this, .3, this.y + STEP) }, into: false }
  }
  private atDoor(dt: number) {
    const d = this.door!, me = this.me; if (d.go) { // last steps to the door handle
      const dx = d.go.x - this.x, dz = d.go.z - this.z, L = Math.hypot(dx, dz), want = L > .5 ? Math.atan2(dx, dz) : d.face, v = Math.min(L / Math.max(dt, .001), lerp(1, 2.3, smooth(.1, 1, L))); this.speed = lerp(this.speed, v, 1 - Math.exp(-dt * 10)); const q = Math.min(1, (this.speed * dt) / Math.max(L, 1e-4)); this.x += dx * q; this.z += dz * q; me.heading += wrap(want - me.heading) * (1 - Math.exp(-dt * 11))
      if ((L < .05 && Math.abs(wrap(d.face - me.heading)) < .25) || this.t > 2.2) { d.go = null; d.from = { x: this.x, z: this.z }; this.speed = 0; me.do('board', 1, .1) } this.t += dt
    } else { d.t += dt; const a = d.into ? smooth(.36, .66, d.t) : smooth(.02, .5, d.t); this.x = lerp(d.from.x, d.to.x, a); this.z = lerp(d.from.z, d.to.z, a); me.heading += wrap(d.face - me.heading) * (1 - Math.exp(-dt * 12)); if (d.t >= d.len) { this.door = null; this.state = 'ground'; this.speed = 0; if (d.into) this.hidden = true; d.end() } }
    this.y = this.ground(this.x, this.z, this.y); this.sync(); me.update(dt)
  }
}
