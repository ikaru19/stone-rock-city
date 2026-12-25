import { KERB, SQUARE, gap, inTown, middle } from './land.ts'
import type { Land, LandUse, RoadLine } from './land.ts'
import { dot, fall, verge } from './paint.ts'
import type { Dot } from './paint.ts'
import { bed } from './land.ts'
import type { Bed } from './land.ts'
import { clamp, hash, lerp, noise, smooth } from './line.ts'
import { ALLEY, Cover } from './cover.ts'
import type { Net } from './houses.ts'
import type { Square } from './square.ts'
import type { P2 } from './line.ts'
/* ------------------------------------------------------------------ *
 *  BUILD: everything that is drawn and everything that holds in one   *
 *  square of 250 x 250 m. Runs beside the page (worker.ts), knows no  *
 *  three.js, and gives back plain lists of numbers.                   *
 * ------------------------------------------------------------------ */
export type Mesh = { mat: string; pos: Float32Array; nor: Float32Array; uv: Float32Array; col: Float32Array; idx: Uint32Array; /** throws a shadow */ cast?: boolean }
/** Things that hold: outlines with a lower and an upper edge. One point = a round post, its radius is in `r`. */
export type Solids = { at: Uint32Array; p: Float32Array; y: Float32Array; /** radius of a post */ r: Float32Array }
export type Built = {
  key: string; x: number; z: number; ground: Mesh | null; /** the same ground with a quarter of the faces */ coarse: Uint32Array | null; /** real heights, CELLS + 1 in a row */ grid: Float32Array; /** 1 = near a road: ask the road itself; 2 = old town, 3 = near a road and built upon: on the road ask the road, beside it the faces */ flag: Uint8Array
  splat: Uint8Array; meshes: Mesh[]; /** kind, x, y, z, size, turn; sorted by tiles of 50 m */ trees: Float32Array; /** where each of the 25 tiles starts in it */ tiles: Uint32Array; solids: Solids; /** x, y, z */ lamps: Float32Array; ms: number; /** what stands here, and the ground for it with a margin; only when somebody lives here */ sq: Square | null; net: Net | null
}
/** `PAD`: cells around the square that are worked out for the houses. */
export const CELLS = 80, GRID = SQUARE / CELLS, DOTS = 256, PAD = 10
export const TREES = ['shade', 'street', 'pine', 'cypress', 'apple', 'palm', 'banana', 'bamboo', 'bloom'] as const
const TI = Object.fromEntries(TREES.map((t, i) => [t, i])) as Record<(typeof TREES)[number], number>
/** Height of the ground beside the roads with the steps of its terraces. */
const TERRACE: Partial<Record<LandUse, number>> = { sawah: .85, 'kebun-sayur': .7, bawang: .6 }

type V = [number, number, number]
const lin = (h: string): V => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }) as V
/** Grows while it is written to. Positions are kept relative to the middle of the square. */
export class Sink {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = []; private cx: number; private cz: number
  constructor(cx: number, cz: number) { this.cx = cx; this.cz = cz }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: V) { this.pos.push(x - this.cx, y, z - this.cz); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.col.push(c[0], c[1], c[2]); return this.pos.length / 3 - 1 }
  /** Corners in a row, counter-clockwise as seen from outside. */
  quad(a: V, b: V, c: V, d: V, uv: [number, number][], col: V) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, uv[0][0], uv[0][1], col); this.vert(b[0], b[1], b[2], nx, ny, nz, uv[1][0], uv[1][1], col); this.vert(c[0], c[1], c[2], nx, ny, nz, uv[2][0], uv[2][1], col); this.vert(d[0], d[1], d[2], nx, ny, nz, uv[3][0], uv[3][1], col); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  /** A flat piece that must look up, whatever way round its corners come. Texture lies on the map. */
  flat(a: V, b: V, c: V, d: V, col: V, s: number) { const q = (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]), uv = (p: V): [number, number] => [p[0] * s, p[2] * s]; if (q > 0) this.quad(a, d, c, b, [uv(a), uv(d), uv(c), uv(b)], col); else this.quad(a, b, c, d, [uv(a), uv(b), uv(c), uv(d)], col) }
  /** Seen from below. */
  flat2(a: V, b: V, c: V, d: V, col: V) { const q = (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]), u: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]; if (q < 0) this.quad(a, d, c, b, u, col); else this.quad(a, b, c, d, u, col) }
  /** Beam from a to b, w wide and h high, standing on the line. */
  beam(a: V, b: V, w: number, h: number, col: V, s = 1, ends = true) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1e-3, nx = -dz / L * w / 2, nz = dx / L * w / 2, P = (q: V, e: number, y: number): V => [q[0] + nx * e, q[1] + y, q[2] + nz * e], u: [number, number][] = [[0, 0], [L * s, 0], [L * s, h * s], [0, h * s]], t: [number, number][] = [[0, 0], [L * s, 0], [L * s, w * s], [0, w * s]]
    this.quad(P(a, 1, 0), P(b, 1, 0), P(b, 1, h), P(a, 1, h), u, col); this.quad(P(b, -1, 0), P(a, -1, 0), P(a, -1, h), P(b, -1, h), u, col); this.quad(P(a, 1, h), P(b, 1, h), P(b, -1, h), P(a, -1, h), t, col); this.quad(P(a, -1, 0), P(b, -1, 0), P(b, 1, 0), P(a, 1, 0), t, col)
    if (ends) { this.quad(P(a, -1, 0), P(a, 1, 0), P(a, 1, h), P(a, -1, h), u, col); this.quad(P(b, 1, 0), P(b, -1, 0), P(b, -1, h), P(b, 1, h), u, col) }
  }
  post(x: number, y: number, z: number, h: number, r: number, col: V, n = 5, top = r) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319, p = (t: number, R: number, Y: number): V => [x + Math.cos(t) * R, Y, z - Math.sin(t) * R]; this.quad(p(a, r, y), p(b, r, y), p(b, top, y + h), p(a, top, y + h), [[0, 0], [1, 0], [1, 1], [0, 1]], col) } }
  done(mat: string, cast = false): Mesh { return { mat, pos: Float32Array.from(this.pos), nor: Float32Array.from(this.nor), uv: Float32Array.from(this.uv), col: Float32Array.from(this.col), idx: Uint32Array.from(this.idx), cast } }
}
const C = { white: lin('#ffffff'), road: lin('#ffffff'), street: lin('#efeae0'), hill: lin('#ddd6c8'), line: lin('#e6e3d8'), concrete: lin('#d3cdbf'), kerbA: lin('#ece9df'), kerbB: lin('#26272a'), dirt: lin('#cbb48e'), rail: lin('#c9ced0'), post: lin('#8d9296'), pole: lin('#b9b4a8'), wood: lin('#a9825a'), yellow: lin('#f0b62e'), red: lin('#c8402e'), steel: lin('#5f7f72'), drain: lin('#4a5048'), water: lin('#a9d4d6'), wire: lin('#1d1f22'), grass: lin('#cfe89a') }

/** `lite`: only what is seen from far away, the trees. */
export function build(L: Land, ix: number, iz: number, lite = false, squares: Square[] = []): Built {
  const t0 = performance.now(), X0 = ix * SQUARE, Z0 = iz * SQUARE, cx = X0 + SQUARE / 2, cz = Z0 + SQUARE / 2, n1 = CELLS + 1, slope = fall(L), inside = (x: number, z: number) => x >= X0 && x < X0 + SQUARE && z >= Z0 && z < Z0 + SQUARE
  const sinks = new Map<string, Sink>(), S = (m: string) => { let s = sinks.get(m); if (!s) sinks.set(m, (s = new Sink(cx, cz))); return s }, at: number[] = [0], sp: number[] = [], sy: number[] = [], sr: number[] = [], lamps: number[] = [], trees: number[] = []
  const holds = (p: P2[], y0: number, y1: number, r = 0) => { for (const q of p) sp.push(q[0], q[1]); at.push(sp.length / 2); sy.push(y0, y1); sr.push(r) }, bar = (a: P2, b: P2, w: number, y0: number, y1: number) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / d * w / 2, z = (b[0] - a[0]) / d * w / 2; holds([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], y0, y1) }

  const cover = new Cover(X0, Z0, squares), sq = squares.find(s => s.key === ix + '_' + iz) ?? null
  /** Where wheels turn into a landmark: no guard rail and no marker post stands in the way there. */ const masuk = squares.flatMap(s => s.plots.filter(p => p.what === 'landmark').map(p => p.door)), pintu = (q: V) => masuk.some(d => Math.hypot(d[0] - q[0], d[1] - q[2]) < 5)
  /** A settlement on the sheet where nobody has a plot: somebody's garden behind the houses. */
  const use = (x: number, z: number): LandUse => { const u = L.zone(x, z); if (u !== 'permukiman') return u; const n = noise(x / 90, z / 90, 71) + .5 * noise(x / 31, z / 31, 72); return n < -.35 ? 'jagung' : n < .3 ? 'kebun-sayur' : n < .62 ? 'bambu' : L.base(x, z) > 90 ? 'kebun-apel' : 'sawah' }
  /* ---- the ground: heights, steps of the terraces, what lies under a road ---- */
  const grid = new Float32Array(n1 * n1), sunk = new Float32Array(n1 * n1), flag = new Uint8Array(CELLS * CELLS), away = new Float32Array(n1 * n1), built = new Uint8Array(n1 * n1)
  const nn = CELLS + PAD * 2 + 1, net: Net | null = sq ? { x0: X0 - PAD * GRID, z0: Z0 - PAD * GRID, step: GRID, n: nn, h: new Float32Array(nn * nn) } : null, P0 = net ? -PAD : 0
  if (!lite || net) for (let j = P0; j < n1 - P0; j++) for (let i = P0; i < n1 - P0; i++) {
    const own = i >= 0 && j >= 0 && i < n1 && j < n1, x = X0 + i * GRID, z = Z0 + j * GRID, k = j * n1 + i, q = L.road(x, z), far = q.r ? q.d - q.r.walk : 99; let y = L.h(x, z, false)
    if (far > 6 && !inTown(x, z)) { const u = use(x, z), st = TERRACE[u]; if (st) { const g = slope(x, z), s = Math.hypot(g[0], g[1]), on = smooth(6, 12, far) * smooth(.2, .13, s) * smooth(.012, .03, s); if (on > 0) { const v = y / st, f = Math.floor(v), t = v - f; y = lerp(y, (f + smooth(.7, 1, t)) * st, on) } } }
    const cap = cover.low(x, z, GRID); if (cap < y) y = cap; if (net) net.h[(j + PAD) * nn + i + PAD] = y; if (!own) continue; away[k] = far; built[k] = cap < 1e8 ? 1 : 0; grid[k] = y; sunk[k] = far < 1.1 && !(q.bridge && q.d < 0) ? .34 : 0
  }
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const x = X0 + (i + .5) * GRID, z = Z0 + (j + .5) * GRID, k = j * n1 + i; flag[j * CELLS + i] = inTown(x, z) ? 2 : Math.min(away[k], away[k + 1], away[k + n1], away[k + n1 + 1]) < 7 ? (built[k] | built[k + 1] | built[k + n1] | built[k + n1 + 1] ? 3 : 1) : 0 }
  const G = new Sink(cx, cz), white = C.white, uvOf = (v: number, o: number) => (v - o) / SQUARE, any = !lite && flag.some(f => f !== 2); let ground: Mesh | null = null, coarse: Uint32Array | null = null; const fine: number[] = [], rough: number[] = []
  if (any) {
    const Y = (i: number, j: number) => { const a = clamp(i, 0, CELLS), b = clamp(j, 0, CELLS); return grid[b * n1 + a] }
    for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) { const k = j * n1 + i, dx = (Y(i - 1, j) - Y(i + 1, j)) / ((Math.min(CELLS, i + 1) - Math.max(0, i - 1)) * GRID), dz = (Y(i, j - 1) - Y(i, j + 1)) / ((Math.min(CELLS, j + 1) - Math.max(0, j - 1)) * GRID), l = Math.hypot(dx, 1, dz), x = X0 + i * GRID, z = Z0 + j * GRID; G.vert(x, grid[k] - sunk[k], z, dx / l, 1 / l, dz / l, uvOf(x, X0), uvOf(z, Z0), white) }
    const put = (o: number[], s: number) => { for (let j = 0; j < CELLS; j += s) for (let i = 0; i < CELLS; i += s) { if (flag[j * CELLS + i] === 2 && (s === 1 || flag[(j + s - 1) * CELLS + i + s - 1] === 2)) continue; const a = j * n1 + i, b = a + s, c = a + s * n1, d = c + s; o.push(a, c, b, b, c, d) } }
    put(fine, 1); put(rough, 2)
    // an apron that hangs down all round, so that no light shows between two squares
    const hem = (i: number, j: number) => { const k = j * n1 + i, o = k * 3; return G.vert(G.pos[o] + cx, G.pos[o + 1] - 2.5, G.pos[o + 2] + cz, G.nor[o], G.nor[o + 1], G.nor[o + 2], G.uv[k * 2], G.uv[k * 2 + 1], white) }
    for (const [i0, j0, di, dj] of [[0, 0, 1, 0], [CELLS, 0, 0, 1], [CELLS, CELLS, -1, 0], [0, CELLS, 0, -1]]) for (let q = 0; q < CELLS; q += 2) { const a = [i0 + di * q, j0 + dj * q], b = [a[0] + di * 2, a[1] + dj * 2]; if (inTown(X0 + a[0] * GRID, Z0 + a[1] * GRID) && inTown(X0 + b[0] * GRID, Z0 + b[1] * GRID)) continue; const A = a[1] * n1 + a[0], B = b[1] * n1 + b[0], D = hem(a[0], a[1]), E = hem(b[0], b[1]); for (const o of [fine, rough]) o.push(A, B, D, B, E, D) }
    // the same along the edge of the old town, to be seen from both sides
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) if (flag[j * CELLS + i] !== 2) for (const [di, dj, a, b] of [[1, 0, [1, 0], [1, 1]], [-1, 0, [0, 0], [0, 1]], [0, 1, [0, 1], [1, 1]], [0, -1, [0, 0], [1, 0]]] as [number, number, P2, P2][]) { const u = i + di, v = j + dj; if (u < 0 || v < 0 || u >= CELLS || v >= CELLS ? !inTown(X0 + (u + .5) * GRID, Z0 + (v + .5) * GRID) : flag[v * CELLS + u] !== 2) continue; const A = (j + a[1]) * n1 + i + a[0], B = (j + b[1]) * n1 + i + b[0], D = hem(i + a[0], j + a[1]), E = hem(i + b[0], j + b[1]); for (const o of [fine, rough]) o.push(A, B, D, B, E, D, A, D, B, B, D, E) }
  }

  /* ---- the roads ---- */
  const H = L.h, up = (x: number, z: number) => H(x, z) + L.kerb(x, z)
  /** the squares of the new map bring their own poles, with wires (gabung.mjs) */
  const kabel = !!sq?.pinggir?.some(q => q.k === 'kabel' && q.o?.titik)
  const lit = (r: RoadLine, s: number) => !!r.dense?.some(q => s >= q[0] && s <= q[1])
  if (!lite) for (const r of L.roads) {
    const P = r.p; if (!P.some(p => p[0] > X0 - 30 && p[0] < X0 + SQUARE + 30 && p[2] > Z0 - 30 && p[2] < Z0 + SQUARE + 30)) continue
    const nx: number[] = [], nz: number[] = []; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; nx.push(-(b[2] - a[2]) / l); nz.push((b[0] - a[0]) / l) }
    const md = r.md, raw = (i: number, o: number, dy = 0, y?: number): V => { const x = P[i][0] + nx[i] * o, z = P[i][2] + nz[i] * o; return [x, (y ?? H(x, z)) + dy, z] }
    /** `o` metres from the middle of the asphalt; a strip in the middle pushes both sides outwards. */
    const pt = (i: number, o: number, dy = 0, y?: number): V => raw(i, md ? o + Math.sign(o) * md[i] : o, dy, y)
    const other = (x: number, z: number, m: number) => { const q = L.road(x, z, undefined, e => e !== r); return q.d < m }
    const mat = r.kind === 'lane' ? 'pavingSlab' : r.kind === 'farm' ? 'concrete' : r.kind === 'path' ? 'ground2' : 'asphalt', tone = r.kind === 'main' ? C.road : r.kind === 'street' ? C.street : r.kind === 'hill' ? C.hill : r.kind === 'path' ? C.dirt : C.concrete, strips: [number, number][] = r.kind === 'farm' ? [[-r.hw, -.34], [.34, r.hw]] : md ? [[-r.hw, -1e-4], [1e-4, r.hw]] : r.w > 7 ? [[-r.hw, 0], [0, r.hw]] : [[-r.hw, r.hw]]
    let poleAt = 18 + 20 * hash(r.i, 5)
    for (let i = 0; i < P.length - 1; i++) {
      const mx = (P[i][0] + P[i + 1][0]) / 2, mz = (P[i][2] + P[i + 1][2]) / 2, s0 = r.s[i], s1 = r.s[i + 1], sm = (s0 + s1) / 2; if (!inside(mx, mz)) continue; if (inTown(mx, mz)) continue /* the road has a point on the edge itself, see cutAtTown */
      const span = !!r.bridge?.some(q => sm > q[0] && sm < q[1]), d = lit(r, sm), mm = md ? (md[i] + md[i + 1]) / 2 : 0, near = other(mx, mz, r.hw + mm + 1.5), sk = r.kind === 'path' ? .02 : 0
      if (['lane', 'path', 'farm'].includes(r.kind)) { const e = L.road(mx, mz, undefined, q => q !== r && (q.kind === 'main' || q.kind === 'street')); if (e.d < -.3) continue /* the lane begins at the edge of the asphalt */ }
      for (const [a, b] of strips) S(mat).flat(pt(i, a, sk), pt(i + 1, a, sk), pt(i + 1, b, sk), pt(i, b, sk), tone, r.kind === 'path' ? 1 / 7 : r.kind === 'lane' ? .5 : r.kind === 'farm' ? .32 : .14)
      if (r.kind === 'farm') { const a = pt(i, -.36, .015), b = pt(i + 1, -.36, .015), c = pt(i + 1, .36, .015), e = pt(i, .36, .015); G2(a, b, c, e) }
      if (md && mm > .02) { // the strip: grass with a kerb round it; open where you may turn across, and where it is still too narrow
        const m0 = md[i], m1 = md[i + 1], on = (k: number) => k >= 0 && k < P.length - 1 && Math.min(md[k], md[k + 1]) > .3 && !gap(r, (r.s[k] + r.s[k + 1]) / 2)
        if (on(i)) { G2(raw(i, -m0, KERB), raw(i + 1, -m1, KERB), raw(i + 1, m1, KERB), raw(i, m0, KERB)); for (const q of [-1, 1]) S('flat').beam(raw(i, q * (m0 - .09), -.04), raw(i + 1, q * (m1 - .09), -.04), .18, KERB + .055, i % 2 ? C.kerbA : C.kerbB, 1, false); for (const [k, j, m] of [[i - 1, i, m0], [i + 1, i + 1, m1]]) if (!on(k)) S('flat').beam(raw(j, -m, -.04), raw(j, m, -.04), .2, KERB + .06, C.yellow, 1) }
        else S(mat).flat(raw(i, -m0), raw(i + 1, -m1), raw(i + 1, m1), raw(i, m0), tone, .14)
      }
      // white lines
      if (r.kind === 'main' || (r.kind === 'street' && r.w > 5)) { const ok = (o: number) => { const f = o + Math.sign(o) * mm, x = mx + nx[i] * f, z = mz + nz[i] * f; return !other(x, z, 1.2) && !L.rounds.some(m => Math.hypot(x - m.x, z - m.z) < m.r + m.road + 1) }, line = (o: number, w: number) => ok(o) && S('paint').flat(pt(i, o - w, .012), pt(i + 1, o - w, .012), pt(i + 1, o + w, .012), pt(i, o + w, .012), C.line, 1); if (mm < .1 && i % 2 === 0) line(0, .065); if (r.kind === 'main') { line(-r.hw + .35, .06); line(r.hw - .35, .06); if (mm > .1 && r.hw > 5 && i % 2 === 0) for (const e of [-1, 1]) line(e * r.hw / 2, .06) }
        // one way: an arrow on each lane, every seventy metres
        if (r.oneway && Math.floor(s0 / 70) !== Math.floor(s1 / 70) && ok(0)) for (const o of r.w > 7 ? [-r.hw / 2, r.hw / 2] : [0]) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][2] - P[i][2]) || 1, ux = (P[i + 1][0] - P[i][0]) / l, uz = (P[i + 1][2] - P[i][2]) / l, f = o + Math.sign(o) * mm, A = (a: number, b: number): V => { const x = mx + nx[i] * (f + b) + ux * a, z = mz + nz[i] * (f + b) + uz * a; return [x, H(x, z) + .016, z] }; S('paint').flat(A(-1.9, -.09), A(.5, -.09), A(.5, .09), A(-1.9, .09), C.line, 1); S('paint').flat(A(.5, -.42), A(1.9, -.01), A(1.9, .01), A(.5, .42), C.line, 1) } }
      for (const e of [-1, 1]) {
        if (span) { // deck, railing, pillars
          const o = e * (r.all + .06), A = pt(i, o, -.75, P[i][1]), B = pt(i + 1, o, -.75, P[i + 1][1]), rope = r.look === 'goyang' || r.name === 'Jembatan Goyang', truss = r.look === 'rangka' || r.name === 'Jalan Gentenan', c = rope ? C.yellow : truss ? C.steel : C.concrete
          if (r.walk) S('concrete').flat(pt(i, e * r.hw, 0, P[i][1]), pt(i + 1, e * r.hw, 0, P[i + 1][1]), pt(i + 1, e * r.all, 0, P[i + 1][1]), pt(i, e * r.all, 0, P[i][1]), C.concrete, .3)
          S('concrete').beam(A, B, .24, .75, rope ? C.yellow : C.concrete, .4, false); if (e < 0) S('concrete').flat2(pt(i, -r.all, -.7, P[i][1]), pt(i + 1, -r.all, -.7, P[i + 1][1]), pt(i + 1, r.all, -.7, P[i + 1][1]), pt(i, r.all, -.7, P[i][1]), C.concrete)
          const R0 = pt(i, o, 0, P[i][1]), R1 = pt(i + 1, o, 0, P[i + 1][1]), top = rope ? 1.12 : truss ? 1.05 : .98; for (const h of rope ? [.35, .72, 1.06] : [.45, top - .1]) S('flat').beam([R0[0], R0[1] + h, R0[2]], [R1[0], R1[1] + h, R1[2]], .09, .09, c, 1, false); for (const q of [R0, R1]) S('flat').post(q[0], q[1] - .1, q[2], top, .06, c, 4); bar([R0[0], R0[2]], [R1[0], R1[2]], .16, Math.min(R0[1], R1[1]) - .75, Math.max(R0[1], R1[1]) + top)
          if (truss) { const h = 4.6, m = i % 2 ? 1 : 0; S('flat').beam([R0[0], R0[1] + h, R0[2]], [R1[0], R1[1] + h, R1[2]], .26, .3, c, 1, false); strut(R0, R1, m ? 0 : h, m ? h : 0, c); S('flat').post(R0[0], R0[1], R0[2], h, .12, c, 4); if (e < 0 && i % 2 === 0) S('flat').beam([R0[0], R0[1] + h, R0[2]], [pt(i, r.all, 0, P[i][1])[0], R0[1] + h, pt(i, r.all, 0, P[i][1])[2]], .2, .2, c, 1, false) }
          if (rope) { const q = r.bridge![0], u = (s: number) => { const t = (s - q[0]) / (q[1] - q[0]); return .9 + 5.4 * (2 * t - 1) ** 2 }; strut(R0, R1, u(s0), u(s1), C.yellow); strut(R0, R0, .1, u(s0), C.yellow) }
          if (!rope && i % 2 === 0 && e < 0) for (const f of [-1, 1]) { const q = pt(i, f * r.all * .7, 0, P[i][1]), b = H(q[0], q[2], false) - 1; if (q[1] - b > 2) { S('concrete').post(q[0], b, q[2], q[1] - b - .7, .5, C.concrete, 7); holds([[q[0], q[2]]], b, q[1] - .8, .5) } }
          continue
        }
        if (inTown(mx + nx[i] * e * (r.hw + mm + .5), mz + nz[i] * e * (r.hw + mm + .5))) continue // the old town has its own pavements, verges and posts
        const walk = d, o0 = e * r.hw, o1 = e * r.all, X = mx + nx[i] * e * (r.hw + mm + r.walk / 2), Z = mz + nz[i] * e * (r.hw + mm + r.walk / 2)
        if (r.walk && r.kind !== 'path') {
          if (walk && L.kerb(X, Z) > 0) { const a = pt(i, o0), b = pt(i + 1, o0), h = KERB, a2 = pt(i, o0 + e * .17), b2 = pt(i + 1, o0 + e * .17), c = i % 2 ? C.kerbA : r.kind === 'main' ? C.kerbB : C.concrete, up2 = (p: V): V => [p[0], p[1] + h, p[2]], y = (p: V): V => [p[0], p[1] - .05, p[2]]; face(a, b, h, e, c, nx[i], nz[i]); S('flat').flat(up2(a), up2(b), up2(b2), up2(a2), c, 1); S(r.kind === 'main' ? 'pavingSlab' : 'concrete').flat(up2(a2), up2(b2), up2(pt(i + 1, o1)), up2(pt(i, o1)), C.white, .4); face(pt(i, o1), pt(i + 1, o1), h, -e, C.concrete, nx[i], nz[i]); void y }
          else if (!L.road(X, Z, undefined, q => q !== r).r || !other(X, Z, .3)) S(d ? 'concrete' : 'asphalt').flat(pt(i, o0), pt(i + 1, o0), pt(i + 1, o1), pt(i, o1), d ? C.concrete : C.hill, d ? .4 : .14)
        }
        // the shoulder and the strip of grass beside it run up or down to the land
        const out = r.all, W0 = r.kind === 'path' ? .35 : 1.1, W1 = r.kind === 'path' ? 1.6 : 4.3; for (const [a, b] of [[out, out + W0], [out + W0, (W0 + W1) / 2 + out], [(W0 + W1) / 2 + out, out + W1]]) { const x = mx + nx[i] * e * ((a + b) / 2 + mm), z = mz + nz[i] * e * ((a + b) / 2 + mm); if (other(x, z, .7) || cover.at(x, z)) break; const A = pt(i, e * a, .03), B = pt(i + 1, e * a, .03), D = pt(i + 1, e * b, .03), E = pt(i, e * b, .03); G2(A, B, D, E) }
        // beside a yard or an alley the road ends in a low wall that goes down into the ground
        if (cover.near(mx + nx[i] * e * (out + mm + .8), mz + nz[i] * e * (out + mm + .8), 1)) { const a = pt(i, e * out, 0), b = pt(i + 1, e * out, 0), k = L.kerb(X, Z) > 0 ? KERB : 0; wallDown(a, b, k, 1.6, e, C.concrete, nx[i], nz[i]); continue }
        if (['path', 'farm', 'lane'].includes(r.kind) || near) continue
        // how does the land lie just outside? Higher: a gutter. Much lower: something that stops you
        const lx = mx + nx[i] * e * (r.all + mm + 9), lz = mz + nz[i] * e * (r.all + mm + 9), drop = P[i][1] - H(lx, lz, false), side = mx + nx[i] * e * (r.all + mm + 1.3), sidz = mz + nz[i] * e * (r.all + mm + 1.3)
        if (!d && drop < -.5 && !other(side, sidz, 1) && !inTown(side, sidz)) { const g = r.all + .35; S('flat').flat(pt(i, e * g, .045), pt(i + 1, e * g, .045), pt(i + 1, e * (g + .42), .045), pt(i, e * (g + .42), .045), C.drain, 1); for (const q of [g - .06, g + .48]) S('concrete').beam(pt(i, e * q, -.1), pt(i + 1, e * q, -.1), .13, .17, C.concrete, .5, false) }
        if (drop > 2.6 && !other(side, sidz, 3) && ![i, i + 1].some(j => { const q = pt(j, e * (r.all + .72)); return inTown(q[0], q[2]) })) {
          const o = e * (r.all + .72), a = pt(i, o), b = pt(i + 1, o)
          if (pintu(a) || pintu(b) || pintu([(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2])) continue
          if (r.kind === 'main') { S('metal').beam([a[0], a[1] + .42, a[2]], [b[0], b[1] + .42, b[2]], .07, .33, C.rail, 1, false); for (const q of i % 2 ? [a] : [a]) S('flat').post(q[0], q[1] - .4, q[2], 1.1, .06, C.post, 4); bar([a[0], a[2]], [b[0], b[2]], .14, Math.min(a[1], b[1]) - .3, Math.max(a[1], b[1]) + .75) }
          else for (const q of [a]) { S('concrete').post(q[0], q[1] - .4, q[2], 1.15, .13, C.concrete, 6, .11); S('flat').post(q[0], q[1] + .5, q[2], .16, .135, C.red, 6, .13); holds([[q[0], q[2]]], q[1] - .4, q[1] + .75, .13) }
        }
      }
      // poles with a cable, a lamp on every second one, on every one in town and along the main roads
      if (!kabel && ['main', 'street', 'hill'].includes(r.kind)) while (poleAt < s1) { if (poleAt >= s0) { const t0 = (poleAt - s0) / (s1 - s0), e0 = hash(r.i, 9) < .5 ? 1 : -1, wild = r.district === 'Alas' || r.name === 'Jalan Mantol', all = r.all + (md ? middle(r, poleAt) : 0), q = Math.round(poleAt / 38)
        // between a wall and the road it takes the room there is: beside the asphalt, or on the edge of the pavement, never on the carriageway and never in front of an alley
        const room = (t: number, e: number): V | null => { const X = lerp(P[i][0], P[i + 1][0], t), Z = lerp(P[i][2], P[i + 1][2], t), lot = cover.any && !!cover.near(X + nx[i] * e * (all + .6), Z + nz[i] * e * (all + .6), 1), off = !lot ? all + (d ? .35 : 1.0) : [.9, .6, .4, .22].map(v => all + v).find(v => !cover.near(X + nx[i] * e * v, Z + nz[i] * e * v, 0)) ?? (r.walk > 1 ? all - .16 : NaN), o = e * off, x = X + nx[i] * o, z = Z + nz[i] * o
          return off === off && !other(x, z, 1.4) && !(lot && [-1.4, 0, 1.4].some(v => cover.at(X + nx[i] * e * (all + 1) - nz[i] * v, Z + nz[i] * e * (all + 1) + nx[i] * v) === ALLEY)) ? [x, e, z] : null }
        // a main road never stays dark: a little further on or back, or on the other side
        if (!span) for (const [t, e] of r.kind === 'main' ? [[t0, e0], [0, e0], [1, e0], [t0, -e0], [0, -e0], [1, -e0]] : [[t0, e0]]) { const a = room(t, e); if (!a) continue; const [x, , z] = a; pole(x, H(x, z) + L.kerb(x, z), z, -nx[i] * e, -nz[i] * e, d || (!wild && (r.kind === 'main' || q % 2 === 0))); break } } poleAt += d ? 32 : 40 } else while (poleAt < s1) poleAt += 40
    }
  }
  function wallDown(a: V, b: V, h: number, deep: number, e: number, c: V, nxi: number, nzi: number) { const A: V = [a[0], a[1] - deep, a[2]], B: V = [b[0], b[1] - deep, b[2]], D: V = [b[0], b[1] + h, b[2]], E: V = [a[0], a[1] + h, a[2]], q = (B[2] - A[2]) * -nxi + (B[0] - A[0]) * nzi, l = Math.hypot(b[0] - a[0], b[2] - a[2]) * .4, u: [number, number][] = [[0, 0], [l, 0], [l, deep * .4], [0, deep * .4]]; if (q * e > 0) S('concrete').quad(A, B, D, E, u, c); else S('concrete').quad(B, A, E, D, u, c) }
  function other2(x: number, z: number, r: RoadLine, m: number) { return L.road(x, z, undefined, q => q !== r).d < m }
  function strut(a: V, b: V, h0: number, h1: number, c: V) { const A: V = [a[0], a[1] + h0, a[2]], B: V = [b[0], b[1] + h1, b[2]]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) < .01) { S('flat').post(a[0], a[1] + h0, a[2], h1 - h0, .025, c, 3); return } S('flat').beam(A, B, .12, .12, c, 1, false) }
  function face(a: V, b: V, h: number, e: number, c: V, nxi: number, nzi: number) { const A: V = [a[0], a[1] - .05, a[2]], B: V = [b[0], b[1] - .05, b[2]], D: V = [b[0], b[1] + h, b[2]], E: V = [a[0], a[1] + h, a[2]], q = (B[2] - A[2]) * 1 * -nxi + (B[0] - A[0]) * nzi, u: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]; if (q * e > 0) S('flat').quad(B, A, E, D, u, c); else S('flat').quad(A, B, D, E, u, c) }
  function G2(a: V, b: V, c: V, d: V) { const q = (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]), v = (p: V) => G.vert(p[0], p[1], p[2], 0, 1, 0, uvOf(p[0], X0), uvOf(p[2], Z0), white), A = v(a), B = v(b), D = v(c), E = v(d); const o = q > 0 ? [A, E, D, A, D, B] : [A, B, D, A, D, E]; fine.push(...o); rough.push(...o) }
  function pole(x: number, y: number, z: number, dx: number, dz: number, lamp: boolean) {
    if (!inside(x, z) || inTown(x, z)) return; S('concrete').post(x, y - .3, z, 8.3, .13, C.pole, 6, .08); holds([[x, z]], y - .3, y + 8, .15); S('flat').beam([x - dz * .8, y + 7.5, z + dx * .8], [x + dz * .8, y + 7.5, z - dx * .8], .09, .1, C.post, 1)
    if (lamp) { const X = x + dx * 1.7, Z = z + dz * 1.7; S('flat').beam([x, y + 6.25, z], [X, y + 6.5, Z], .06, .06, C.post, 1, false); S('flat').beam([X - dx * .28, y + 6.46, Z - dz * .28], [X + dx * .3, y + 6.52, Z + dz * .3], .22, .1, C.post, 1); S('lamp').flat2([X - dx * .22 - dz * .08, y + 6.45, Z - dz * .22 + dx * .08], [X + dx * .24 - dz * .08, y + 6.5, Z + dz * .24 + dx * .08], [X + dx * .24 + dz * .08, y + 6.5, Z + dz * .24 - dx * .08], [X - dx * .22 + dz * .08, y + 6.45, Z - dz * .22 - dx * .08], C.white); lamps.push(X, y + 6.35, Z) }
  }
  /* ---- corners: a round patch of asphalt where ways meet, and the two islands ---- */
  if (!lite) for (const k of L.knots) {
    if (!inside(k.x, k.z) || inTown(k.x, k.z)) continue; const rs = L.roads.filter(r => k.r.includes(r.id) && !['path', 'farm', 'lane'].includes(r.kind)); if (rs.length < 1) continue; const wide = Math.max(...rs.map(r => r.hw + (r.md ? middle(r, L.road(k.x, k.z, undefined, e => e === r).s) : 0))), R = wide + 8, M = 36, ring: number[] = []
    const D = (x: number, z: number) => { let d = 99; for (const r of rs) { const q = L.road(x, z, undefined, e => e === r).d; d = d > 90 ? q : Math.max(5, Math.min(d, q)) - Math.hypot(Math.max(5 - d, 0), Math.max(5 - q, 0)) } return d }
    for (let a = 0; a < M; a++) { const c = Math.cos((a / M) * 6.28319), s = Math.sin((a / M) * 6.28319); let q = wide * .5; while (q < R && D(k.x + c * q, k.z + s * q) < .05) q += .4; ring.push(q) }
    const T = S('asphalt'), P = (a: number, f: number): V => { const c = Math.cos((a / M) * 6.28319), s = Math.sin((a / M) * 6.28319), q = ring[(a + M) % M] * f, x = k.x + c * q, z = k.z + s * q; return [x, H(x, z) + .018, z] }
    for (let a = 0; a < M; a++) for (const [f, g] of [[0, .5], [.5, .8], [.8, 1]]) T.flat(P(a, f), P(a + 1, f), P(a + 1, g), P(a, g), C.street, .14)
  }
  // a road that ends at nothing: room to turn round, and a row of posts at the far side
  if (!lite) for (const r of L.roads) if (r.kind === 'main' || r.kind === 'street' || r.kind === 'hill') for (const e of [0, 1]) {
    const P = r.p, n = P.length - 1, q = P[e ? n : 0], w = P[e ? n - 1 : 1]; if (!inside(q[0], q[2]) || inTown(q[0], q[2]) || [[3, 0], [-3, 0], [0, 3], [0, -3]].some(o => inTown(q[0] + o[0], q[2] + o[1])) /* it goes on as a street of the old town */ || Math.max(Math.abs(q[0]), Math.abs(q[2])) > 4985 || other2(q[0], q[2], r, 2) || L.rounds.some(m => Math.hypot(q[0] - m.x, q[2] - m.z) < m.r + m.road + 4)) continue
    const a0 = Math.atan2(q[2] - w[2], q[0] - w[0]), R = r.all + 1, M = 28, p = (a: number, k: number, dy = .02): V => { const x = q[0] + Math.cos(a) * k, z = q[2] + Math.sin(a) * k; return [x, H(x, z) + dy, z] }
    for (let i = 0; i < M; i++) { const a = (i / M) * 6.28319, b = ((i + 1) / M) * 6.28319; S('asphalt').flat(p(a, 0), p(b, 0), p(b, R * .6), p(a, R * .6), C.hill, .14); S('asphalt').flat(p(a, R * .6), p(b, R * .6), p(b, R), p(a, R), C.hill, .14) }
    for (let i = -3; i <= 3; i++) { const c = p(a0 + i * .36, R + .35, 0); if (pintu(c)) continue; S('concrete').post(c[0], c[1] - .4, c[2], 1.15, .13, C.concrete, 6, .11); S('flat').post(c[0], c[1] + .5, c[2], .16, .135, C.red, 6, .13); holds([[c[0], c[2]]], c[1] - .4, c[1] + .75, .13) }
  }
  if (!lite) for (const m of L.rounds) if (inside(m.x, m.z)) {
    const M = 48, P = (a: number, r: number, dy: number): V => [m.x + Math.cos((a / M) * 6.28319) * r, m.y + dy, m.z + Math.sin((a / M) * 6.28319) * r], pts: P2[] = []
    for (let a = 0; a < M; a++) { for (const [r0, r1] of [[m.r - .1, m.r + m.road / 2], [m.r + m.road / 2, m.r + m.road + .6]]) S('asphalt').flat(P(a, r0, .03), P(a + 1, r0, .03), P(a + 1, r1, .03), P(a, r1, .03), C.road, .14); const c = a % 2 ? C.kerbA : C.red; S('flat').quad(P(a + 1, m.r, 0), P(a, m.r, 0), P(a, m.r, .3), P(a + 1, m.r, .3), [[0, 0], [1, 0], [1, 1], [0, 1]], c); S('flat').flat(P(a, m.r, .3), P(a + 1, m.r, .3), P(a + 1, m.r - .3, .3), P(a, m.r - .3, .3), c, 1); S('grass').flat(P(a, 0, .5), P(a + 1, 0, .5), P(a + 1, m.r - .3, .28), P(a, m.r - .3, .28), lin('#cfe89a'), .3) ; if (a % 4 === 0) pts.push([m.x + Math.cos((a / M) * 6.28319) * m.r, m.z + Math.sin((a / M) * 6.28319) * m.r]) }
    holds(pts, m.y - .5, m.y + .34)
    if (m.name === 'Tugu Jempol') thumb(m.x, m.y + .3, m.z)
    else { const c = lin('#d98a4a'), y = m.y + .3; for (let q = 0; q < 3; q++) S('stone').post(m.x + Math.cos(q * 2.1) * 1.6, y, m.z + Math.sin(q * 2.1) * 1.6, 1.5, .8, C.white, 7, .6); holds([[m.x, m.z]], y, y + 6.5, 2.4); S('metal').post(m.x, y + 1.4, m.z, 2.4, 1.3, c, 12, 1.7); S('metal').post(m.x, y + 3.8, m.z, .25, 1.9, c, 12, 1.9); S('weave').post(m.x, y + 4, m.z, 2.6, .5, C.white, 12, 1.8) }
  }

  /* ---- islands of grass between roads, and the signs of the one-way streets ---- */
  if (!lite) for (const m of L.islands) { const n = m.p.length; if (inside(m.x, m.z)) { const y = H(m.x, m.z) + KERB; if (m.name === 'Tugu Jempol') thumb(m.x, y, m.z) }
    const c: V = [m.x, H(m.x, m.z) + KERB + .12, m.z], at2 = (i: number, f: number, dy: number): V => { const q = m.p[(i + n) % n], x = m.x + (q[0] - m.x) * f, z = m.z + (q[1] - m.z) * f; return [x, H(x, z) + dy, z] }
    for (let i = 0; i < n; i++) { const a = m.p[i], b = m.p[(i + 1) % n], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; if (!inside(x, z)) continue; const N = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let q = 0; q < N; q++) { const P = (t: number, dy: number): V => { const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); return [x, H(x, z) + dy, z] }; S('flat').beam(P(q / N, -.05), P((q + 1) / N, -.05), .3, KERB + .09, q % 2 ? C.kerbA : C.kerbB, 1) } for (const [f, g] of [[1, .75], [.75, .5], [.5, .25]]) G2(at2(i, f, KERB), at2(i + 1, f, KERB), at2(i + 1, g, KERB + .1 * (1 - g)), at2(i, g, KERB + .1 * (1 - g))); G2(at2(i, .25, KERB + .075), at2(i + 1, .25, KERB + .075), c, c) } }
  if (!lite) for (const g of L.signs) if (inside(g.x, g.z) && !inTown(g.x, g.z)) { // red with a white bar: no entry
    const y = H(g.x, g.z) + L.kerb(g.x, g.z), nX = Math.sin(g.a), nZ = Math.cos(g.a), M = 14, P = (a: number, rr: number, f: number, dy = 0): V => { const u = Math.cos(a) * rr; return [g.x + nZ * u + nX * f, y + 2.35 + Math.sin(a) * rr + dy, g.z - nX * u + nZ * f] }; S('flat').post(g.x - nX * .05, y - .3, g.z - nZ * .05, 3, .035, C.post, 5); holds([[g.x, g.z]], y - .3, y + 2.7, .06)
    for (let i = 0; i < M; i++) { const a = (i / M) * 6.28319, b = ((i + 1) / M) * 6.28319, u: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]; S('flat').quad(P(0, 0, 0), P(a, .36, 0), P(b, .36, 0), P(0, 0, 0), u, C.red); S('flat').quad(P(0, 0, -.012), P(b, .36, -.012), P(a, .36, -.012), P(0, 0, -.012), u, C.post) }
    const Q = (u: number, v: number): V => [g.x + nZ * u + nX * .012, y + 2.35 + v, g.z - nX * u + nZ * .012]; S('flat').quad(Q(-.25, -.065), Q(.25, -.065), Q(.25, .065), Q(-.25, .065), [[0, 0], [1, 0], [1, 1], [0, 1]], C.white) }
  /** The green thumb of the town, eighteen metres high. */
  function thumb(x: number, y: number, z: number) { const g = lin('#4f9a4a'); S('stone').post(x, y, z, 5.7, 3.4, C.white, 10, 2.6); holds([[x, z]], y, y + 6, 3.2); S('flat').post(x, y + 5.7, z, 11, 1.9, g, 12, 1.75); S('flat').post(x, y + 16.7, z, 1.5, 1.75, g, 12, 1.1); S('flat').post(x, y + 18.2, z, .5, 1.1, g, 12, .1); S('flat').beam([x - 1.05, y + 13.2, z + 1.62], [x + 1.05, y + 13.2, z + 1.62], .45, 3.4, lin('#f3c9b0'), 1); for (let q = 0; q < 4; q++) S('flat').beam([x - 2.6, y + 5.9 + q * 1.35, z - 1.2], [x + 2.2, y + 5.9 + q * 1.35, z - 1.2], 2.6, 1.25, g, 1)  }

  /* ---- water, and the grating that keeps people out from under the bridges ---- */
  if (!lite) for (const v of L.river) { const P = v.p; for (let i = 0; i < P.length - 1; i++) { const mx = (P[i][0] + P[i + 1][0]) / 2, mz = (P[i][2] + P[i + 1][2]) / 2; if (!inside(mx, mz)) continue; const n = (j: number): P2 => { const a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l] }, w = L.water(mx, mz).w + 1.1, a = n(i), b = n(i + 1), q = (j: number, m: P2, o: number): V => [P[j][0] + m[0] * o, P[j][1] + .02, P[j][2] + m[1] * o]; S('water').flat(q(i, a, -w), q(i + 1, b, -w), q(i + 1, b, w), q(i, a, w), C.water, .12); if (hash(i, 7) < .5) { const o = (hash(i, 8) - .5) * w * 2.2, s = .35 + .6 * hash(i, 9), x = mx + a[0] * o, z = mz + a[1] * o; S('stone').post(x, P[i][1] - .5, z, .55 + s * .5, s, lin('#b9b2a2'), 6, s * .55); holds([[x, z]], P[i][1] - .5, P[i][1] + .05 + s * .5, s * .8) } } }
  if (!lite) for (const r of L.roads) for (const b of r.bridge ?? []) {
    let j = 0; const sm = (b[0] + b[1]) / 2; while (j < r.p.length - 2 && r.s[j + 1] < sm) j++; const A = r.p[j], B2 = r.p[j + 1]; if (!inside(A[0], A[2])) continue; const l = Math.hypot(B2[0] - A[0], B2[2] - A[2]), ux = (B2[0] - A[0]) / l, uz = (B2[2] - A[2]) / l
    for (const e of [-1, 1]) for (let s = b[0] - sm - 1; s < b[1] - sm + 1; s += 2.2) { const x = A[0] + ux * s - uz * e * (r.all + .55), z = A[2] + uz * s + ux * e * (r.all + .55), x1 = x + ux * 2.2, z1 = z + uz * 2.2, y = Math.min(H(x, z, false), H(x1, z1, false)) - .4, t = A[1] + (B2[1] - A[1]) * (s / l) - .85; if (t - y < 1) continue; for (let q = 0; q < 6; q++) { const f = q / 6; S('metal').post(lerp(x, x1, f), y, lerp(z, z1, f), t - y, .03, C.steel, 3) } S('metal').beam([x, t - .1, z], [x1, t - .1, z1], .1, .1, C.steel, 1, false); bar([x, z], [x1, z1], .12, y, t) }
  }

  /* ---- colours of the ground, one dot per metre ---- */
  const splat = new Uint8Array(lite ? 0 : DOTS * DOTS * 4), o: Dot = { c: [0, 0, 0], pat: 0, a: 0, use: 'hutan' }
  if (any) for (let j = 0, k = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++, k += 4) { const x = X0 + ((i + .5) / DOTS) * SQUARE, z = Z0 + ((j + .5) / DOTS) * SQUARE; { const w = cover.at(x, z); dot(L, slope, x, z, true, o, w ? 'halaman' : use(x, z)); if (w || cover.near(x, z, 2)) { o.c[0] += (220 - o.c[0]) * .8; o.c[1] += (203 - o.c[1]) * .8; o.c[2] += (166 - o.c[2]) * .8; o.pat = 0 } } const gi = Math.min(CELLS - 1, Math.floor((x - X0) / GRID)), gj = Math.min(CELLS - 1, Math.floor((z - Z0) / GRID)); if (away[gj * n1 + gi] < 14) verge(L, x, z, o); splat[k] = clamp(o.c[0], 0, 255); splat[k + 1] = clamp(o.c[1], 0, 255); splat[k + 2] = clamp(o.c[2], 0, 255); splat[k + 3] = o.pat * 32 + Math.floor((((o.a % Math.PI) + Math.PI) % Math.PI) / Math.PI * 31.999) }

  /* ---- trees ---- */
  const gy = lite ? (x: number, z: number) => L.h(x, z, false) : (x: number, z: number) => heightIn(grid, X0, Z0, x, z), tree = (k: number, x: number, z: number, s: number) => { if (!inside(x, z) || inTown(x, z)) return; const q = L.road(x, z); if (q.r && (q.d - q.r.walk < 1.7 || (q.r.name === 'Jalan Berantas' && q.d < 30))) return /* the user: Berantas never had trees */; if (L.water(x, z).d < .8 || cover.near(x, z, 1)) return; const y = gy(x, z); trees.push(k, x, y - .05, z, s, hash(Math.floor(x * 7), Math.floor(z * 7), 3) * 6.283); if (k !== TI.banana) holds([[x, z]], y - 1, y + 30, k === TI.shade ? .5 : k === TI.bamboo ? .45 : k === TI.pine ? .24 : .2) }
  const spread = (step: number, f: (x: number, z: number, h: number, i: number, j: number) => void) => { for (let i = Math.floor(X0 / step); i <= Math.floor((X0 + SQUARE) / step); i++) for (let j = Math.floor(Z0 / step); j <= Math.floor((Z0 + SQUARE) / step); j++) f((i + .12 + .76 * hash(i, j, 31)) * step, (j + .12 + .76 * hash(i, j, 32)) * step, hash(i, j, 33), i, j) }
  const Bd: Bed = { a: 0, tone: 0, stage: 0, id: 0, edge: 0, u: 0, v: 0, long: 0, wide: 0 }
  spread(6.4, (x, z, h, i, j) => { if (!inside(x, z)) return; const u = use(x, z), n = noise(x / 45, z / 45, 34), s = .8 + .55 * hash(i, j, 35), p = hash(i, j, 36)
    if (u === 'pinus') { if (h < .74 + .3 * n) tree(p < .93 ? TI.pine : TI.cypress, x, z, s) } else if (u === 'hutan') { if (h < .62 + .35 * n) tree(p < .3 ? TI.shade : p < .74 ? TI.street : p < .86 ? TI.pine : p < .94 ? TI.bamboo : TI.palm, x, z, s * 1.1) }
    else if (u === 'bambu') { if (h < .4 + .3 * n) tree(p < .5 ? TI.bamboo : p < .7 ? TI.banana : p < .9 ? TI.street : TI.palm, x, z, s) } else if (u === 'tepi-sungai') { if (h < .5) tree(p < .42 ? TI.bamboo : p < .62 ? TI.banana : p < .9 ? TI.street : TI.shade, x, z, s) }
    else if (u === 'permukiman' || u === 'halaman') { if (h < .15 && far(x, z, 5)) tree(p < .3 ? TI.banana : p < .5 ? TI.palm : p < .8 ? TI.street : p < .92 ? TI.apple : TI.bloom, x, z, s) } else if (u === 'padang') { if (h < .025) tree(TI.street, x, z, s) } else if (u === 'teh') { if (h < .03) tree(p < .5 ? TI.shade : TI.street, x, z, s * .8) }
    else if (u === 'sawah' || u === 'jagung' || u === 'kebun-sayur' || u === 'bawang') { if (h < .05) { bed(u, x, z, slope, Bd); if (Bd.edge < 1.4) tree(p < .4 ? TI.palm : p < .7 ? TI.banana : TI.street, x, z, s) } } })
  // apple trees stand in lines, five metres apart
  spread(4.6, (_x, _z, h, i, j) => { const x = (i + .5) * 4.6, z = (j + .5) * 4.6; if (!inside(x, z) || use(x, z) !== 'kebun-apel' || h < .1) return; bed('kebun-apel', x, z, slope, Bd); if (Bd.edge > 2.2) tree(TI.apple, x + (h - .5) * .8, z, .95 + .4 * hash(i, j, 38)) })
  // along the main roads somebody planted shade once
  for (const r of L.roads) if (r.kind === 'main' || r.kind === 'street') for (let i = 0; i < r.p.length - 1; i += 3) { const e = hash(i, r.i, 41) < .5 ? 1 : -1, p = r.p[i]; if (!inside(p[0], p[2]) || hash(i, r.i, 42) > .4 || lit(r, r.s[i])) continue; const b = r.p[i + 1], l = Math.hypot(b[0] - p[0], b[2] - p[2]) || 1, o2 = e * (r.all + (r.md ? r.md[i] : 0) + 3.1); tree(r.p[i][1] > 180 ? TI.pine : hash(i, r.i, 43) < .75 ? TI.street : TI.shade, p[0] - (b[2] - p[2]) / l * o2, p[2] + (b[0] - p[0]) / l * o2, .95 + .35 * hash(i, r.i, 44)) }
  function far(x: number, z: number, m: number) { const q = L.road(x, z); return !q.r || q.d - q.r.walk > m }

  const nt = trees.length / 6, tl = (t: number) => clamp(Math.floor((trees[t * 6 + 1] - X0) / 50), 0, 4) * 5 + clamp(Math.floor((trees[t * 6 + 3] - Z0) / 50), 0, 4), order = Array.from({ length: nt }, (_, i) => i).sort((a, b) => tl(a) - tl(b)), sorted = new Float32Array(nt * 6), tiles = new Uint32Array(26); order.forEach((t, i) => { for (let e = 0; e < 6; e++) sorted[i * 6 + e] = trees[t * 6 + e]; tiles[tl(t) + 1]++ }); for (let i = 0; i < 25; i++) tiles[i + 1] += tiles[i]
  if (any) { ground = { mat: 'soil', pos: Float32Array.from(G.pos), nor: Float32Array.from(G.nor), uv: Float32Array.from(G.uv), col: new Float32Array(0), idx: Uint32Array.from(fine) }; coarse = Uint32Array.from(rough) }
  return { key: ix + '_' + iz, x: cx, z: cz, ground, coarse, grid, flag, splat: lite ? new Uint8Array(0) : splat, meshes: [...sinks].filter(([, s]) => s.idx.length).map(([m, s]) => s.done(m, /concrete|flat|metal|stone|weave/.test(m))), trees: sorted, tiles, solids: { at: Uint32Array.from(at), p: Float32Array.from(sp), y: Float32Array.from(sy), r: Float32Array.from(sr) }, lamps: Float32Array.from(lamps), ms: performance.now() - t0, sq, net }
}
/** Height on the drawn faces of a square. */
export function heightIn(g: Float32Array, X0: number, Z0: number, x: number, z: number) { const u = clamp((x - X0) / GRID, 0, CELLS - 1e-4), v = clamp((z - Z0) / GRID, 0, CELLS - 1e-4), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (CELLS + 1) + i, A = g[k], B = g[k + 1], D = g[k + CELLS + 1], E = g[k + CELLS + 2]; return a + b <= 1 ? A + (B - A) * a + (D - A) * b : E + (D - E) * (1 - a) + (B - E) * (1 - b) }
