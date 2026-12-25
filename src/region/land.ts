import { clamp, hash, inPoly, lengths, lerp, noise, smooth } from './line.ts'
import type { P2, P3 } from './line.ts'
/* ------------------------------------------------------------------ *
 *  LAND: how high the ground is, what a place is used for and where   *
 *  the roads are, anywhere in the 10 x 10 km around the town. No      *
 *  three.js and no page in here: the game, its helpers beside the     *
 *  page and the tools in scripts/peta all ask the same functions.     *
 *  Made by scripts/peta/tanah.mjs.                                    *
 * ------------------------------------------------------------------ */
export type Kind = 'main' | 'street' | 'hill' | 'lane' | 'farm' | 'path'
export type RoadData = { id: string; name: string; spoken?: string; kind: Kind; w: number; walk: number; district: string; p: P3[]; bridge?: [number, number][]; /** green strip all along the middle, part of `w` (the template and older maps) */ mid?: number; /** green strips in the middle: from, to, width. They lie between the carriageways and are not part of `w` */ mids?: [number, number, number][]; /** gaps in them, metres along the road: only here you can turn across */ open?: number[]; /** traffic only runs along p */ oneway?: boolean; /** how its bridges are built: ropes with yellow rails, or a steel truss */ look?: 'goyang' | 'rangka'; /** kerb and pavement here: from and to, metres along the road */ dense?: [number, number][]; kampung?: string }
/** Round island where several roads meet: r = island, road = width of the ring. */
export type Round = { x: number; z: number; y: number; r: number; road: number; name: string }
/** A patch of grass with a kerb between roads that meet without a roundabout. */
export type Island = { name: string; x: number; z: number; p: P2[] }
/** `k` masuk = no entry; it faces the direction a. */
export type Sign = { k: string; x: number; z: number; a: number; r: string }
/** Who comes to this junction from the road `from` may only go on into one of `to`. */
export type Turn = { x: number; z: number; from: string; to: string[] }
export type RegionRoads = { roads: RoadData[]; rounds: Round[]; islands?: Island[]; signs?: Sign[]; turns?: Turn[]; river: { name: string; w: [number, number]; p: P3[] }[]; /** where three or more ways meet */ knots: { x: number; y: number; z: number; r: string[] }[] }
export type RoadLine = RoadData & { i: number; s: Float64Array; len: number; /** half of the asphalt, without a strip in the middle */ hw: number; /** half of everything that belongs to the road, without the strip */ all: number; /** half the strip in the middle at every point of p: everything beside it moves outwards by this much */ md: Float32Array | null }
/** Half the strip in the middle at `s` metres along the road. */
export const middle = (r: RoadLine, s: number) => { if (!r.md) return 0; let i = 0, j = r.p.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (r.s[m] > s) j = m; else i = m } return lerp(r.md[i], r.md[j], clamp((s - r.s[i]) / (r.s[j] - r.s[i] || 1))) }
/** Is the strip open here, for the traffic of a side street? */
export const gap = (r: RoadData, s: number) => !!r.open?.some(q => Math.abs(q - s) < GAP)
/** half of a gap */
export const GAP = 9
/** Uses of the ground on the sheet guna.bin: one letter for every 5 x 5 m. The plots of the squares lie on top of it. */
export const USES = ['hutan', 'pinus', 'sawah', 'kebun-sayur', 'jagung', 'kebun-apel', 'teh', 'kebun-bunga', 'tepi-sungai', 'halaman', 'permukiman', 'lapangan', 'padang', 'bambu', 'kolam', 'batu', 'bawang'] as const
export type LandUse = (typeof USES)[number]
export const HALF = 5000, STEP = 12.5, N = 801, UNIT = .04, USTEP = 5, UN = 2000, SQUARE = 250
/** The present town keeps its own ground, drawn by world.ts, inside these boxes (x0, z0, x1, z1; multiples of 3.125, the cells of build.ts). No new plot lies inside them. */
export const TOWN_BOX: [number, number, number, number][] = [[-381.25, -84.375, -306.25, 159.375], [-306.25, -125, 187.5, 146.875], [-237.5, -212.5, 187.5, -125], [187.5, -59.375, 331.25, 18.75], [187.5, 81.25, 331.25, 146.875]]
/** A road that crosses the edge of the old town gets a point exactly there, so that the town and the land draw up to the same line. */
const cutAtTown = (p: P3[]): P3[] => { const o: P3[] = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], A = inTown(a[0], a[2]); if (A !== inTown(b[0], b[2])) { let u = A ? 0 : 1, v = 1 - u; /* u inside, v outside */ for (let k = 0; k < 30; k++) { const m = (u + v) / 2; if (inTown(lerp(a[0], b[0], m), lerp(a[2], b[2], m))) u = m; else v = m } const l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (u * l > .05 && (1 - u) * l > .05) o.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]) } o.push(b) } return o }
export const inTown = (x: number, z: number) => { if (x < -381.25 || x > 331.25 || z < -212.5 || z > 159.375) return false; for (let i = 0; i < 5; i++) { const b = TOWN_BOX[i]; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return true } return false }
/** The template with the real streets (/?peta=templat, scripts/peta/asli/templat.mjs) has no closed roads at its edges. */
export const MODE = { templat: false }
/** Where the heights of the old plan hold, a little further than its streets: 1 inside, falling to 0 over the first 60 metres outside: there the old slope runs over into the new land. */
export const oldTown = (x: number, z: number) => { const d = Math.max(-400 - x, x - 337.5, -237.5 - z, z - 150); return d <= 0 ? 1 : d >= 60 ? 0 : 1 - smooth(0, 60, d) }
/** The open ground of the old town is drawn this much above its height(); the new land meets it there. */
const LIFT = .2
/** The same for its streets: every new road starts exactly where an old one ends. */
const ASPHALT = .12
/** height of a kerb */
export const KERB = .16
const CELL = 25, CN = 408, C0 = -5100, AS = 11
type Near = { d: number; r: RoadLine | null; /** height of the road there */ y: number; /** metres along it */ s: number; /** signed: right of the direction of the line is positive */ o: number; bridge: boolean }
export class Land {
  roads: RoadLine[]; rounds: Round[]; islands: (Island & { box: [number, number, number, number] })[]; signs: Sign[]; turns: Turn[]; river: RegionRoads['river']; knots: RegionRoads['knots']
  private at: Int32Array; private list: Int32Array; private A: Float64Array; /** which road, and is it a bridge */ private own: Int16Array; private span: Uint8Array
  private rat: Int32Array; private rlist: Int32Array; private R: Float64Array
  grid: Int16Array; use: Uint8Array; private town: (x: number, z: number) => number
  /** `town`: height() of layout.ts. */
  constructor(data: RegionRoads, grid: Int16Array, use: Uint8Array, town: (x: number, z: number) => number) {
    this.grid = grid; this.use = use; this.town = town
    this.rounds = data.rounds; this.river = data.river; this.knots = data.knots; this.signs = data.signs ?? []; this.turns = data.turns ?? []; this.islands = (data.islands ?? []).map(m => ({ ...m, box: [Math.min(...m.p.map(q => q[0])), Math.min(...m.p.map(q => q[1])), Math.max(...m.p.map(q => q[0])), Math.max(...m.p.map(q => q[1]))] }))
    this.roads = data.roads.map((q, i) => { const r = q.kind === 'path' || q.kind === 'farm' ? q : { ...q, p: cutAtTown(q.p) }, s = lengths(r.p, 2), w = r.w - (r.mid ?? 0), mids = r.mids ?? (r.mid ? [[-1e6, 1e6, r.mid]] : null), md = mids && Float32Array.from(s, v => Math.max(0, ...mids.map(([a, b, m]) => (m / 2) * smooth(a, a + 22, v) * smooth(b, b - 22, v)))), p = r.p.map((q): P3 => { const T = oldTown(q[0], q[2]); return T > 0 ? [q[0], lerp(q[1], town(q[0], q[2]) + ASPHALT, T), q[2]] : q }); return { ...r, p, i, s, len: s[s.length - 1], hw: w / 2, all: w / 2 + r.walk, md } })
    let n = 0; for (const r of this.roads) n += r.p.length - 1; this.A = new Float64Array(n * AS); this.own = new Int16Array(n); this.span = new Uint8Array(n); let k = 0
    for (const r of this.roads) for (let i = 0; i < r.p.length - 1; i++, k++) { const a = r.p[i], b = r.p[i + 1], dx = b[0] - a[0], dz = b[2] - a[2]; this.A.set([a[0], a[1], a[2], dx, b[1] - a[1], dz, 1 / (dx * dx + dz * dz || 1), r.s[i], r.s[i + 1] - r.s[i], r.md ? r.md[i] : 0, r.md ? r.md[i + 1] - r.md[i] : 0], k * AS); this.own[k] = r.i; const m = (r.s[i] + r.s[i + 1]) / 2; const deck = (v: number) => !!r.bridge?.some(q => v > q[0] && v < q[1]); this.span[k] = deck(m) ? 1 + (i && deck((r.s[i - 1] + r.s[i]) / 2) ? 0 : 2) + (i < r.p.length - 2 && deck((r.s[i + 1] + r.s[i + 2]) / 2) ? 0 : 4) : 0 }
    const sort = (n: number, box: (i: number) => [number, number, number, number], reach: number): [Int32Array, Int32Array] => { const c = new Int32Array(CN * CN + 1), each = (f: (q: number, i: number) => void) => { for (let i = 0; i < n; i++) { const [x0, z0, x1, z1] = box(i); for (let a = clamp(Math.floor((Math.min(x0, x1) - reach - C0) / CELL), 0, CN - 1); a <= clamp(Math.floor((Math.max(x0, x1) + reach - C0) / CELL), 0, CN - 1); a++) for (let b = clamp(Math.floor((Math.min(z0, z1) - reach - C0) / CELL), 0, CN - 1); b <= clamp(Math.floor((Math.max(z0, z1) + reach - C0) / CELL), 0, CN - 1); b++) f(a * CN + b, i) } }; each(q => c[q + 1]++); for (let i = 0; i < CN * CN; i++) c[i + 1] += c[i]; const l = new Int32Array(c[CN * CN]), f = c.slice(); each((q, i) => { l[f[q]++] = i }); return [c, l] }
    ;[this.at, this.list] = sort(n, i => { const o = i * AS; return [this.A[o], this.A[o + 2], this.A[o] + this.A[o + 3], this.A[o + 2] + this.A[o + 5]] }, 46)
    const rs: number[] = []; for (const v of this.river) { const s = lengths(v.p, 2), L = s[s.length - 1]; for (let i = 0; i < v.p.length - 1; i++) { const a = v.p[i], b = v.p[i + 1], dx = b[0] - a[0], dz = b[2] - a[2]; rs.push(a[0], a[1], a[2], dx, b[1] - a[1], dz, 1 / (dx * dx + dz * dz || 1), lerp(v.w[0], v.w[1], s[i] / L) / 2, 0) } }
    this.R = Float64Array.from(rs); [this.rat, this.rlist] = sort(rs.length / 9, i => { const o = i * 9; return [this.R[o], this.R[o + 2], this.R[o] + this.R[o + 3], this.R[o + 2] + this.R[o + 5]] }, 60)
  }
  private cell(x: number, z: number) { const a = Math.floor((x - C0) / CELL), b = Math.floor((z - C0) / CELL); return a < 0 || b < 0 || a >= CN || b >= CN ? -1 : a * CN + b }
  /** The land as it was before anybody built a road: straight from the sheet, soft between its points. */
  base(x: number, z: number) {
    const u = clamp((x + HALF) / STEP, 0, N - 1.0001), v = clamp((z + HALF) / STEP, 0, N - 1.0001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = this.grid, at = (p: number, q: number) => g[(q < 0 ? 0 : q > N - 1 ? N - 1 : q) * N + (p < 0 ? 0 : p > N - 1 ? N - 1 : p)]
    const row = (q: number) => { const p0 = at(i - 1, q), p1 = at(i, q), p2 = at(i + 1, q), p3 = at(i + 2, q); return p1 + .5 * a * (p2 - p0 + a * (2 * p0 - 5 * p1 + 4 * p2 - p3 + a * (3 * (p1 - p2) + p3 - p0))) }
    const r0 = row(j - 1), r1 = row(j), r2 = row(j + 1), r3 = row(j + 2); return UNIT * (r1 + .5 * b * (r2 - r0 + b * (2 * r0 - 5 * r1 + 4 * r2 - r3 + b * (3 * (r1 - r2) + r3 - r0))))
  }
  /** Distance to the water's edge of the nearest river (negative = in the water) and how high the water stands. */
  water(x: number, z: number): { d: number; y: number; w: number } {
    let d = 99, y = 0, w = 0; const c = this.cell(x, z); if (c >= 0) for (let q = this.rat[c]; q < this.rat[c + 1]; q++) { const o = this.rlist[q] * 9, R = this.R, px = x - R[o], pz = z - R[o + 2], t = clamp((px * R[o + 3] + pz * R[o + 5]) * R[o + 6]), e = Math.hypot(px - R[o + 3] * t, pz - R[o + 5] * t) - R[o + 7]; if (e < d) { d = e; y = R[o + 1] + R[o + 4] * t; w = R[o + 7] } } return { d, y, w }
  }
  /** The nearest road. d = metres to the edge of its asphalt, negative on it. */
  road(x: number, z: number, out: Near = { d: 99, r: null, y: 0, s: 0, o: 0, bridge: false }, only?: (r: RoadLine) => boolean): Near {
    out.d = 99; out.r = null; out.bridge = false; const c = this.cell(x, z); if (c < 0) return out
    for (let q = this.at[c]; q < this.at[c + 1]; q++) { const k = this.list[q], o = k * AS, A = this.A, r = this.roads[this.own[k]]; if (only && !only(r)) continue; const px = x - A[o], pz = z - A[o + 2], t = clamp((px * A[o + 3] + pz * A[o + 5]) * A[o + 6]), ex = px - A[o + 3] * t, ez = pz - A[o + 5] * t, hw = r.hw + A[o + 9] + A[o + 10] * t, d = Math.sqrt(ex * ex + ez * ez) - hw; if (d < out.d) { out.d = d; out.r = r; out.y = A[o + 1] + A[o + 4] * t; out.s = A[o + 7] + A[o + 8] * t; out.o = (ez * A[o + 3] - ex * A[o + 5] > 0 ? 1 : -1) * (d + hw); out.bridge = this.span[k] > 0 } }
    for (const m of this.rounds) { const e = Math.hypot(x - m.x, z - m.z); if (e < m.r + m.road + 40) { const d = Math.abs(e - m.r - m.road / 2) - m.road / 2; if (d < out.d || e < m.r + m.road) { out.d = d; out.r ??= this.roads[0]; out.y = m.y; out.bridge = false } } } return out
  }
  private b1 = new Float64Array(64); private b2 = new Float64Array(64); private b3 = new Int16Array(64); private b4 = new Float64Array(64); private b5 = new Float64Array(64)
  /** Everything that carries feet and wheels: the asphalt, its shoulder, the bank down or up to the land beside it, the river bed, and the deck of a bridge. `deck` = false leaves the bridges out. */
  h = (x: number, z: number, deck = true): number => {
    const T = oldTown(x, z); let y = T >= 1 ? this.town(x, z) + LIFT : T > 0 ? lerp(this.base(x, z), this.town(x, z) + LIFT, T) : this.base(x, z); const c = this.cell(x, z); if (c < 0) return y
    // the river first: it cuts its bed into the land
    if (this.rat[c] < this.rat[c + 1]) { const v = this.water(x, z), d = v.d; if (d < 60) { const bed = v.y - 1.1 * smooth(1.5, -Math.min(v.w, 3), d), bank = d < 1.5 ? bed : v.y + .15 + (d - 1.5) * lerp(.95, .34, smooth(3, 26, d)); if (bank < y || d < 1.5) y = bank } }
    let n = 0, top = -1e9, near = 1e9, under = 1e9, own = -1; const { b1: W, b2: Y, b3: K, b4: V, b5: Z } = this
    for (let q = this.at[c]; q < this.at[c + 1]; q++) {
      const k = this.list[q], o = k * AS, A = this.A, i = this.own[k], r = this.roads[i], px = x - A[o], pz = z - A[o + 2], v = (px * A[o + 3] + pz * A[o + 5]) * A[o + 6], t = clamp(v), ex = px - A[o + 3] * t, ez = pz - A[o + 5] * t, raw = Math.sqrt(ex * ex + ez * ez), d = Math.max(0, raw - A[o + 9] - A[o + 10] * t)
      if (this.span[k]) { if (deck && d < r.all + .12 && !(v < 0 && this.span[k] & 2) && !(v > 1 && this.span[k] & 4) && d < near && Math.max(-v, v - 1) < 2.5 * Math.sqrt(A[o + 6])) { near = d; own = i; top = A[o + 1] + A[o + 4] * t } else if (!deck && d < r.all + 3 && v > -.02 && v < 1.02) under = Math.min(under, A[o + 1] + A[o + 4] * t - .5 + Math.max(0, d - r.all - .4) * .5); continue } if (d > 46) continue
      let e = 0; for (; e < n; e++) if (K[e] === i) break; if (e === n) { if (n > 62) continue; n++; K[e] = i; Z[e] = 1e9 } if (raw < Z[e]) { /* nearest to the middle line, not to the green strip: where the strip grows wider the pieces further on would win and leave a step */ Z[e] = raw; W[e] = d; Y[e] = A[o + 1] + A[o + 4] * t; V[e] = v < 0 && this.own[k - 1] !== i ? -v / Math.sqrt(A[o + 6]) : v > 1 && this.own[k + 1] !== i ? (v - 1) / Math.sqrt(A[o + 6]) : 0 /* metres past its end */ }
    }
    let sum = 0, mix = 0, free = 1; for (let e = 0; e < n; e++) { const r = this.roads[K[e]], f = r.all + (r.kind === 'path' ? .3 : 1.1), d = W[e], gap = Math.abs(y - Y[e]), w = d <= f ? 1 : 1 - smooth(f, f + clamp(3 + gap * 1.7, 3.5, 44 - f), d); if (w <= 0) continue; const t = 1 - (d + r.hw) / (f + r.hw), m = (w < .95 ? w / (1.0004 - w) : 18.85 * (1 + 45 * t * t)) * (1 - .97 * smooth(0, f, V[e])) /* where two roads lie over each other the one whose middle is nearer has more to say, and one that has ended has less and less: no step there */; sum += m; mix += m * Y[e]; free *= 1 - w } if (sum > 0) y = lerp(y, mix / sum, 1 - free)
    for (const m of this.rounds) { const e = Math.hypot(x - m.x, z - m.z); if (e < 46) y = lerp(m.y, y, smooth(m.r + m.road + 2, 46, e)) }
    if (top > -1e8) for (let e = 0; e < n; e++) if (K[e] === own && W[e] < near - .01) top = -1e9 /* on the inside of a bend just before a bridge the road itself is nearer than its deck: no step up to it */
    return top > -1e8 ? top : Math.min(y, under) /* the bank stays below the deck */
  }
  /** On a raised strip in the middle of a road or an island between roads? Nobody drives across it. */
  strip(x: number, z: number): boolean {
    for (const m of this.islands) if (x > m.box[0] && x < m.box[2] && z > m.box[1] && z < m.box[3] && inPoly(m.p, x, z)) return true; const c = this.cell(x, z); if (c < 0) return false
    for (let q = this.at[c]; q < this.at[c + 1]; q++) { const k = this.list[q], o = k * AS, A = this.A; if (A[o + 9] <= .3 && A[o + 9] + A[o + 10] <= .3) continue; const r = this.roads[this.own[k]], px = x - A[o], pz = z - A[o + 2], t = clamp((px * A[o + 3] + pz * A[o + 5]) * A[o + 6]), ex = px - A[o + 3] * t, ez = pz - A[o + 5] * t, md = A[o + 9] + A[o + 10] * t; if (md > .3 && Math.sqrt(ex * ex + ez * ez) < md && !gap(r, A[o + 7] + A[o + 8] * t)) return true } return false
  }
  /** How much a raised pavement adds here. It ends before every side street, so that nobody has to jump down a kerb to turn off. */
  kerb(x: number, z: number): number {
    const c = this.cell(x, z); if (c < 0) return 0; for (const m of this.islands) if (x > m.box[0] && x < m.box[2] && z > m.box[1] && z < m.box[3] && inPoly(m.p, x, z)) return KERB
    let on: RoadLine | null = null, d1 = 99, S = 0; for (let q = this.at[c]; q < this.at[c + 1]; q++) { const k = this.list[q], o = k * AS, A = this.A, r = this.roads[this.own[k]], px = x - A[o], pz = z - A[o + 2], t = clamp((px * A[o + 3] + pz * A[o + 5]) * A[o + 6]), ex = px - A[o + 3] * t, ez = pz - A[o + 5] * t, md = A[o + 9] + A[o + 10] * t, e = Math.sqrt(ex * ex + ez * ez), d = e - r.hw - md; if (e < md && md > .3 && !gap(r, A[o + 7] + A[o + 8] * t)) return KERB; if (d < d1 && r.dense) { d1 = d; on = r; S = A[o + 7] + A[o + 8] * t } }
    if (!on || d1 < 0 || d1 > on.walk + .02 || !on.dense!.some(q => S >= q[0] && S <= q[1])) return 0
    for (let q = this.at[c]; q < this.at[c + 1]; q++) { const k = this.list[q], r = this.roads[this.own[k]]; if (r === on) continue; const o = k * AS, A = this.A, px = x - A[o], pz = z - A[o + 2], t = clamp((px * A[o + 3] + pz * A[o + 5]) * A[o + 6]), ex = px - A[o + 3] * t, ez = pz - A[o + 5] * t; if (Math.sqrt(ex * ex + ez * ez) - r.hw - A[o + 9] - A[o + 10] * t < 2.8) return 0 }
    for (const m of this.rounds) if (Math.hypot(x - m.x, z - m.z) < m.r + m.road + 3) return 0; return KERB
  }
  /** What the ground is used for, by the sheet. Edges wander a little, as they do between a wood and a field. */
  zone(x: number, z: number, wander = 3): LandUse { const X = x + noise(x * .05, z * .05, 3) * wander, Z = z + noise(x * .05, z * .05, 4) * wander, i = clamp(Math.floor((X + HALF) / USTEP), 0, UN - 1), j = clamp(Math.floor((Z + HALF) / USTEP), 0, UN - 1); return USES[this.use[j * UN + i]] ?? 'hutan' }
}
/* ------------------------------------------------------------------ *
 *  FIELDS: how one large piece of farmland is divided. Every block    *
 *  has its own direction, every bed in it one crop at one stage.      *
 * ------------------------------------------------------------------ */
export type Bed = { /** along the rows */ a: number; /** 0..1, the same all over one bed */ tone: number; stage: number; id: number; /** metres to the edge of the bed */ edge: number; /** place inside the bed, along and across the rows */ u: number; v: number; long: number; wide: number }
const SIZE: Partial<Record<LandUse, [number, number]>> = { sawah: [34, 15], 'kebun-sayur': [26, 9], jagung: [44, 22], bawang: [30, 8], 'kebun-apel': [70, 44], teh: [90, 60], 'kebun-bunga': [18, 7], permukiman: [16, 12], halaman: [16, 12], lapangan: [60, 40] }
export function bed(use: LandUse, x: number, z: number, slope: (x: number, z: number) => P2, o: Bed): Bed {
  const B = 96, X = x + noise(x * .011, z * .011, 7) * 16, Z = z + noise(x * .011, z * .011, 8) * 16, i = Math.floor(X / B), j = Math.floor(Z / B), cx = (i + .5) * B, cz = (j + .5) * B, g = slope(cx, cz), G = Math.hypot(g[0], g[1]), k = USES.indexOf(use)
  // rows run along the slope, so that rain does not wash the soil away; on level land they follow the block
  const a = G > .03 ? Math.atan2(-g[1], g[0]) : (hash(i, j, 21) < .5 ? .2 : 1.77), s = Math.sin(a), c = Math.cos(a), [L, D] = SIZE[use] ?? [40, 30], u = (x - cx) * s + (z - cz) * c, w = (x - cx) * c - (z - cz) * s, n = Math.floor(w / D), off = hash(n, i * 31 + j, k) * L, m = Math.floor((u + off) / L), U = u + off - m * L, V = w - n * D
  o.a = a; o.id = Math.floor(hash(i * 7919 + n, j * 104729 + m, k) * 1e6); o.tone = hash(o.id, 1, 5); o.stage = hash(o.id, 2, 6); o.edge = Math.min(U, L - U, V, D - V); o.u = U; o.v = V; o.long = L; o.wide = D; return o
}
/** tanah.bin holds differences from point to point: they pack much smaller. */
export const unpack = (b: ArrayBuffer) => { const g = new Int16Array(b); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; g[k] += i ? g[k - 1] : j ? g[k - N] : 0 } for (const [x, z, r, h] of HILLS) for (let j = Math.ceil((z - r + HALF) / STEP); j <= (z + r + HALF) / STEP; j++) for (let i = Math.ceil((x - r + HALF) / STEP); i <= (x + r + HALF) / STEP; i++) { const d = Math.hypot(i * STEP - HALF - x, j * STEP - HALF - z) / r; if (d < 1) g[j * N + i] += Math.round((h * (1 - d * d) ** 2) / UNIT) } return g }
/** Put on top of the measured land: x, z, radius, height. Empty: the hills are the real ones now. The closed roads at the edge of the map may need one (ends.ts). */
const HILLS: [number, number, number, number][] = []
