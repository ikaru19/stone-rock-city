import { V3, clamp, lerp, v3 } from '../util'

export const enum J { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR, ToL, ToR, FiL, FiR }
export const D = Math.PI / 180, SHEET = 512

/* ------------------------------------------------------------------ *
 *  1. MOULD                                                           *
 * ------------------------------------------------------------------ */
export type W4 = number[] // bone, weight, bone, weight, ... (up to four pairs)
export type XY = [number, number]
export type Rect = [number, number, number, number]
export const pair = (a: number, b: number, t: number): W4 => [a, 1 - t, b, t]
/** A piece of the sheet with its own ruler: x to the right, y up, in centimetres (or any unit that suits the part). */
export class Frame { constructor(public r: Rect, public x0: number, public x1: number, public y0: number, public y1: number) {} at(x: number, y: number): XY { const [a, b, c, d] = this.r; return [lerp(a, c, clamp((x - this.x0) / (this.x1 - this.x0), -.004, 1.004)), lerp(d, b, clamp((y - this.y0) / (this.y1 - this.y0), -.004, 1.004))] } }
export type LoftO = { uv: (i: number, j: number, p: V3) => XY; w: (p: V3, i: number, j: number) => W4; ao?: (i: number, j: number, p: V3) => number; open?: boolean; a?: XY; b?: XY; crease?: number; round?: number; /** lifts the closing point of the last row */ dome?: V3 }
export class Mould {
  private P: V3[] = []; private W: W4[] = []; private A: number[] = []; private T: { v: number[]; u: XY[]; part: number }[] = []; private S: XY[] = []
  /** The bone that carries the upper eyelids, and where it sits. */
  lidBone = J.Head; lid = v3(0, 1.6, .1)
  /** Faces that meet at more than `crease` degrees keep a hard edge; `round` = how soft the rest is (0 flat facets, 1 smooth). */
  part(crease = 48, round = .6) { this.S.push([Math.cos(crease * D), round]) }
  v(p: V3, w: W4, ao = 1) { this.P.push(p.clone()); this.W.push(w); this.A.push(ao); return this.P.length - 1 }
  /** Polygon as a fan, turned so that it looks away from `from`. */
  face(v: number[], u: XY[], from: V3) {
    const a = this.P[v[0]], n = v3(), q = v3(), e = v3(), m = v3(); for (let i = 1; i < v.length - 1; i++) n.add(q.subVectors(this.P[v[i]], a).cross(e.subVectors(this.P[v[i + 1]], a))); for (const i of v) m.add(this.P[i]); m.divideScalar(v.length).sub(from)
    if (n.dot(m) < 0) { v = [...v].reverse(); u = [...u].reverse() } for (let i = 1; i < v.length - 1; i++) this.T.push({ v: [v[0], v[i], v[i + 1]], u: [u[0], u[i], u[i + 1]], part: this.S.length - 1 })
  }
  /** Rows of points become a skin. Closed rows do not repeat their first point. a, b = close the first or last row, with that spot of the sheet. */
  loft(rows: V3[][], o: LoftO) {
    this.part(o.crease, o.round); const n = rows[0].length, m = rows.length, c = o.open ? n - 1 : n, id = rows.map((r, i) => r.map((p, j) => this.v(p, o.w(p, i, j), o.ao ? o.ao(i, j, p) : 1))), t: { v: number[]; u: XY[] }[] = []
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < c; j++) {
      const k = (j + 1) % n, a = id[i][j], b = id[i][k], d = id[i + 1][j], e = id[i + 1][k], ua = o.uv(i, j, rows[i][j]), ub = o.uv(i, j + 1, rows[i][k]), ud = o.uv(i + 1, j, rows[i + 1][j]), ue = o.uv(i + 1, j + 1, rows[i + 1][k])
      // the shorter diagonal gives cleaner planes
      if (rows[i][k].distanceToSquared(rows[i + 1][j]) <= rows[i][j].distanceToSquared(rows[i + 1][k])) t.push({ v: [a, b, d], u: [ua, ub, ud] }, { v: [d, b, e], u: [ud, ub, ue] }); else t.push({ v: [a, b, e], u: [ua, ub, ue] }, { v: [a, e, d], u: [ua, ue, ud] })
    }
    for (const [uv, i] of [[o.a, 0], [o.b, m - 1]] as const) if (uv) { const q = v3(); rows[i].forEach(p => q.add(p)); q.divideScalar(n); if (i && o.dome) q.add(o.dome); const z = this.v(q, o.w(q, i, 0), o.ao ? o.ao(i, 0, q) : 1); for (let j = 0; j < c; j++) { const a = id[i][j], b = id[i][(j + 1) % n], ua = o.uv(i, j, rows[i][j]), ub = o.uv(i, j + 1, rows[i][(j + 1) % n]); t.push(i ? { v: [a, b, z], u: [ua, ub, uv] } : { v: [b, a, z], u: [ub, ua, uv] }) } }
    // the whole skin must look outwards: compare with the middle of each row
    const mid = rows.map(r => { const q = v3(); for (const p of r) q.add(p); return q.divideScalar(n) }), base = id[0][0], A = v3(), B = v3(), M = v3(); let sum = 0
    for (const { v } of t) { const [a, b, d] = v.map(i => this.P[i]), row = Math.min(m - 1, Math.floor((v[0] - base) / n)); A.subVectors(b, a).cross(B.subVectors(d, a)); sum += A.dot(M.copy(a).add(b).add(d).divideScalar(3).sub(mid[row])) }
    for (const f of t) { if (sum < 0) { f.v.reverse(); f.u.reverse() } this.T.push({ ...f, part: this.S.length - 1 }) }
  }
  get tris() { return this.T.length }
  done(): Skin {
    const fn = this.T.map(({ v: [a, b, c] }) => v3().subVectors(this.P[b], this.P[a]).cross(v3().subVectors(this.P[c], this.P[a]))), un = fn.map(n => n.clone().normalize()), at: number[][] = this.P.map(() => []); this.T.forEach((t, i) => t.v.forEach(q => at[q].push(i)))
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], made: number[][] = this.P.map(() => []), n = v3()
    this.T.forEach((t, i) => { if (fn[i].lengthSq() < 1e-14) return; const [cut, round] = this.S[t.part]; for (let e = 0; e < 3; e++) {
      const q = t.v[e]; n.set(0, 0, 0); for (const k of at[q]) if (un[k].dot(un[i]) > cut) n.add(fn[k]); n.normalize().lerp(un[i], 1 - round).normalize()
      // corners that agree in direction and place on the sheet share one vertex
      const x = t.u[e][0] / SHEET, y = t.u[e][1] / SHEET; let k = -1; for (const c of made[q]) if (Math.abs(uv[c * 2] - x) + Math.abs(uv[c * 2 + 1] - y) < 3e-4 && nor[c * 3] * n.x + nor[c * 3 + 1] * n.y + nor[c * 3 + 2] * n.z > .997) { k = c; break }
      if (k < 0) {
        k = pos.length / 3; made[q].push(k); const p = this.P[q], w = this.W[q], a = this.A[q]; pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(x, y)
        // painted light: planes that look up are a little lighter and warmer, planes that look down darker and cooler
        const L = (.97 + .1 * n.y + (n.y < 0 ? .1 * n.y : 0)) * a, h = n.y * .035 + (a - 1) * .1; col.push(L * (1 + h), L, L * (1 - h * 1.3)); for (let g = 0; g < 4; g++) { si.push(w[g * 2] ?? 0); sw.push(w[g * 2 + 1] ?? 0) }
      } idx.push(k) } })
    return pack(pos, nor, uv, col, si, sw, idx)
  }
}
/** Vertex colours may be brighter than 1: they are stored divided by this, and the material multiplies it back. */
export const GLOW = 1.3
/** A finished skin as plain numbers, so it can come from a worker. 32 bytes for each vertex. */
export type Skin = { pos: Float32Array; nor: Int8Array; uv: Uint16Array | null; col: Uint8Array | Uint16Array; si: Uint8Array; sw: Uint8Array; idx: Uint16Array }
export function pack(pos: number[], nor: number[], uv: number[] | null, col: number[], si: number[], sw: number[], idx: number[], fine = false): Skin {
  const n = pos.length / 3, N = new Int8Array(n * 4), top = fine ? 65535 : 255, C = fine ? new Uint16Array(n * 4) : new Uint8Array(n * 4), W = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    for (let e = 0; e < 3; e++) { N[i * 4 + e] = Math.round(nor[i * 3 + e] * 127); C[i * 4 + e] = Math.round(clamp(col[i * 3 + e] / GLOW) * top) } C[i * 4 + 3] = top
    // the four weights have to add up to exactly one, also in whole numbers
    let s = 0, big = 0, left = 255; for (let e = 0; e < 4; e++) { s += sw[i * 4 + e]; if (sw[i * 4 + e] > sw[i * 4 + big]) big = e } for (let e = 0; e < 4; e++) left -= W[i * 4 + e] = Math.round((sw[i * 4 + e] / (s || 1)) * 255); W[i * 4 + big] += left
  }
  return { pos: new Float32Array(pos), nor: N, uv: uv && Uint16Array.from(uv, v => Math.round(clamp(v) * 65535)), col: C, si: new Uint8Array(si), sw: W, idx: new Uint16Array(idx) }
}
