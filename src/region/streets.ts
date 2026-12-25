import { ROADS } from '../layout'
import type { P2 } from '../util'
import { smoothLine } from '../util'
import { STOP } from './ends'
import { KERB, inTown, middle } from './land'
import { RUNS_ON } from './old'
import type { Region, RegionRoad } from './region'
/* ------------------------------------------------------------------ *
 *  STREETS: the lanes of all the new roads, joined to those of the old *
 *  town in the same net. Traffic, police and people after you use one *
 *  net for the whole ten kilometres. Also says how busy it is where.  *
 * ------------------------------------------------------------------ */
type Pt = { x: number; z: number; tx: number; tz: number }
type Conn = { x: number[]; z: number[]; ds: number; len: number; a: Lane; b: Lane; node: Node; clash: Map<Conn, number>; turn: number; fork: number }
type Lane = { x: number[]; z: number[]; tx: number[]; tz: number[]; cap: number[]; ds: number; len: number; road: { id: string; kind: string; w: number }; dir: 1 | -1; idx: number; from: Node; to: Node; outs: Conn[]; car: boolean; ring: boolean; rank: number; vmax: number; over: [number, number]; fast?: number }
type Node = { x: number; z: number; kind: 'cross' | 'exit' | 'turn' | 'ring'; ins: Lane[]; outs: Lane[]; held: Map<unknown, unknown> }
type Road = Omit<RegionRoad, 'src'>
/** The parts of class Net (traffic.ts) that are needed here. */
type NetParts = { roads: unknown[]; lanes: Lane[]; nodes: Node[]; lane(P: unknown, road: unknown, dir: 1 | -1, idx: number, from: Node, to: Node, car: boolean, ring?: boolean): Lane; join(n: Node): void; conn(a: Lane, b: Lane, node: Node, p: P2[], turn: number): Conn; bend(a: Lane | null, A: Pt, b: Lane | null, B: Pt, k0: number, k1: number): P2[]; tip(l: Lane, end: boolean): Pt }
export type Tools = { makePath(p: P2[], step: number): unknown; shift(p: P2[], o: number): P2[]; cutLine(p: P2[], a: number, b: number): P2[] }
const hyp = Math.hypot, TAU = Math.PI * 2, wrap = (a: number) => a - TAU * Math.round(a / TAU)
/** Like `shift` of traffic.ts, but the distance may change along the way: beside a strip that begins or ends. */
const beside = (p: P2[], o: (i: number) => number): P2[] => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, d = o(i); return [q[0] + ((b[1] - a[1]) / l) * d, q[1] - ((b[0] - a[0]) / l) * d] })
/** Metres per second: in the villages people drive as they do in town, outside they get on. */
const FAST: Record<string, number> = { main: 15, street: 11, hill: 9.5, lane: 3.6 }, SLOW: Record<string, number> = { main: 9.5, street: 7, hill: 6.5, lane: 3.4 }
/** Longest piece of one lane. */
const PIECE = 520
/** Streets of the old plan, whole again where world.ts only draws the first part, and the first metres of new ones that leave an old one halfway. */
export function townRoads<T extends { id: string; p: P2[] }>(R: Region, roads: T[]): T[] {
  const out = roads.map(r => (RUNS_ON.includes(r.id) ? { ...r, p: smoothLine(ROADS.find(q => q.id === r.id)!.pts, 3) } : r)), ends = roads.flatMap(r => [r.p[0], r.p[r.p.length - 1]])
  for (const r of R.roads) { if (r.src.kind === 'path' || r.id.startsWith('lama-') || !inTown(...r.p[0]) || ends.some(e => hyp(e[0] - r.p[0][0], e[1] - r.p[0][1]) < 6)) continue; const k = r.src.s.findIndex(s => s > 36); out.push({ ...r, src: undefined, kind: 'street', oneway: false, id: 'mulai-' + r.id, p: r.p.slice(0, k + 1) } as unknown as T) } return out
}
export function extend(net0: unknown, R: Region, T: Tools) {
  const N = net0 as NetParts, L = R.land, roads = R.roads.filter(r => r.src.kind !== 'path' && !r.id.startsWith('lama-')), by = new Map(roads.map(r => [r.id, r])), cuts = new Map<RegionRoad, { s: number; n: Node }[]>(roads.map(r => [r, []])), touched = new Set<Node>(), fresh = (x: number, z: number, kind: Node['kind']) => { const n: Node = { x, z, kind, ins: [], outs: [], held: new Map() }; N.nodes.push(n); touched.add(n); return n }
  const at = (r: RegionRoad, x: number, z: number) => { let d = 1e9, i = 0; r.p.forEach((q, k) => { const e = hyp(q[0] - x, q[1] - z); if (e < d) { d = e; i = k } }); return { d, s: r.src.s[i] } }, cut = (r: RegionRoad, s: number, n: Node) => { const c = cuts.get(r)!; if (!c.some(q => Math.abs(q.s - s) < 6)) c.push({ s, n }) }, from = new Map<RegionRoad, number>()
  // where a street of the old town ended, the new one goes on
  const open = N.nodes.filter(n => n.kind === 'exit' || n.kind === 'turn'); for (const n of open) { const on = roads.map(r => ({ r, ...at(r, n.x, n.z) })).filter(q => q.d < 5 && (q.s < 60 || q.s > q.r.src.len - 20)); if (!on.length) continue; if (n.kind === 'turn') for (const l of n.ins) l.outs = l.outs.filter(c => c.node !== n); n.kind = 'cross'; touched.add(n); for (const q of on) { cut(q.r, q.s, n); if (q.s > 0 && q.s < 60) from.set(q.r, q.s) } }
  // a new road may also begin where streets of the old town meet already: that junction is laid out again with one arm more
  const town = N.nodes.filter(n => n.kind === 'cross' && !touched.has(n)); for (const r of roads) for (const [q, s] of [[r.p[0], 0], [r.p[r.p.length - 1], r.src.len]] as const) { const n = town.find(n => hyp(n.x - q[0], n.z - q[1]) < 5); if (!n) continue; if (!touched.has(n)) for (const l of n.ins) l.outs = l.outs.filter(c => c.node !== n); touched.add(n); cut(r, s, n) }
  // roundabouts: the road through the middle becomes arms that end at the ring
  type Arm = { r: RegionRoad; n: Node; a: number }; const rounds = L.rounds.map(m => ({ m, rc: m.r + m.road / 2, arms: [] as Arm[] })), hole: { r: RegionRoad; a: number; b: number }[] = []
  for (const q of rounds) for (const r of roads) { const c = at(r, q.m.x, q.m.z); if (c.d > 8) continue; const R0 = q.rc + 1, side = (dir: 1 | -1) => { let i = r.p.findIndex((_, k) => r.src.s[k] >= c.s - .01); while (i >= 0 && i < r.p.length && hyp(r.p[i][0] - q.m.x, r.p[i][1] - q.m.z) < R0) i += dir; return i >= 0 && i < r.p.length ? i : -1 }, i0 = side(-1), i1 = side(1); hole.push({ r, a: i0 < 0 ? -1 : r.src.s[i0], b: i1 < 0 ? 1e9 : r.src.s[i1] }); for (const i of [i0, i1]) if (i >= 0) { const p = r.p[i], n = fresh(p[0], p[1], 'ring'); cut(r, r.src.s[i], n); q.arms.push({ r, n, a: Math.atan2(p[1] - q.m.z, p[0] - q.m.x) }) } }
  // junctions of the plan
  for (const k of L.knots) { if (L.rounds.some(m => hyp(k.x - m.x, k.z - m.z) < m.r + m.road)) continue; const on = k.r.map(id => by.get(id)).filter(r => !!r) as RegionRoad[]; if (on.length < 2) continue; let n = [...touched].find(q => q.kind === 'cross' && hyp(q.x - k.x, q.z - k.z) < 7); n ??= fresh(k.x, k.z, 'cross'); for (const r of on) cut(r, at(r, k.x, k.z).s, n) }
  // the end of a road that lies against another road is a junction too, also when the plan does not say so
  for (const r of roads) for (const [q, s] of [[r.p[0], 0], [r.p[r.p.length - 1], r.src.len]] as const) {
    if (inTown(...q) || cuts.get(r)!.some(c => Math.abs(c.s - s) < 14) || L.rounds.some(m => hyp(q[0] - m.x, q[1] - m.z) < m.r + m.road + 6)) continue; let b: { r: RegionRoad; d: number; s: number } | null = null; for (const o of roads) { if (o === r) continue; const c = at(o, ...q); if (c.d < o.w / 2 + 4 && (!b || c.d < b.d)) b = { r: o, ...c } }
    if (!b) continue; const c = cuts.get(b.r)!.find(c => Math.abs(c.s - b.s) < 8), i = b.r.src.s.findIndex(v => v >= b.s - .01), n = c?.n ?? fresh(...b.r.p[i], 'cross'); cut(b.r, b.s, n); cut(r, s, n)
  }
  const widest = (r: RegionRoad, n: Node) => { let w = 0; for (const [o, c] of cuts) if (o !== r) for (const q of c) if (q.n === n) w = Math.max(w, o.w + 2 * middle(o.src, q.s)) /* its near side lies beyond the strip in the middle */; for (const l of n.ins) if (l.road.id !== r.id) w = Math.max(w, l.road.w); return w }
  const width = new Map<Node, Map<RegionRoad, number>>(), wide = (r: RegionRoad, n: Node) => { let m = width.get(n); if (!m) width.set(n, (m = new Map())); let w = m.get(r); if (w === undefined) m.set(r, (w = widest(r, n))); return w }
  for (const r of roads) {
    const c = cuts.get(r)!, len = Math.min(r.src.len, STOP[r.id] ?? 1e9) /* there they turn round, see ends.ts */, s0 = from.get(r) ?? 0; const ring = (end: number) => c.some(q => q.n.kind === 'ring' && Math.abs(q.s - end) < 16) /* it ends in the roundabout */; if (!c.some(q => q.s < s0 + 8) && !ring(s0)) { const e = Math.min(14, len / 3), i = r.src.s.findIndex(s => s >= e); c.push({ s: r.src.s[i], n: fresh(...r.p[i], 'turn') }) } if (!c.some(q => q.s > len - 8) && !ring(len)) { let i = r.p.length - 1; while (r.src.s[i] > len - Math.min(14, len / 3)) i--; c.push({ s: r.src.s[i], n: fresh(...r.p[i], 'turn') }) }
    c.sort((a, b) => a.s - b.s); for (let k = c.length - 1; k > 0; k--) { const g = c[k].s - c[k - 1].s, n = Math.floor(g / PIECE), add: { s: number; n: Node }[] = []; if (hole.some(h => h.r === r && h.a >= c[k - 1].s - 1 && h.b <= c[k].s + 1)) continue; for (let q = 1; q <= n; q++) { const s = c[k - 1].s + (g * q) / (n + 1), i = r.src.s.findIndex(v => v >= s); add.push({ s: r.src.s[i], n: fresh(...r.p[i], 'cross') }) } c.splice(k, 0, ...add) }
    const kind = r.kind === 'lane' || r.w < 4.4 ? 'lane' : r.kind, one = !!r.src.oneway, two = one && r.w >= 7 /* one way, two lanes */, road = { ...r, kind, oneway: two, src: undefined } as Road, off = kind === 'lane' ? Math.min(.55, r.w / 4) : r.src.md ? r.src.hw / 2 : Math.min(r.w / 4 + .1, 2.6), ways: [1 | -1, number, number][] = two ? [[1, r.src.hw / 2, 0], [1, -r.src.hw / 2, 1]] : one ? [[1, .2, 0]] : [[1, off, 0], [-1, off, 0]]; N.roads.push(road)
    for (let k = 0; k < c.length - 1; k++) {
      if (hole.some(h => h.r === r && c[k].s >= h.a - 1 && c[k + 1].s <= h.b + 1)) continue; const trim = (n: Node) => { const w = n.kind === 'cross' ? wide(r, n) : 0; return n.kind === 'ring' ? 5 : n.kind === 'turn' ? 5 : w ? w / 2 + (w < 4 ? 1.4 : 2.6) : .8 }
      let a = c[k].s + trim(c[k].n), b = c[k + 1].s - trim(c[k + 1].n); if (b - a < 4) { const m = (c[k].s + c[k + 1].s) / 2; a = m - 2; b = m + 2 } const base = T.cutLine(r.p, a, b)
      for (const [dir, o, idx] of ways) { const n = base.length - 1, line = dir > 0 ? base : [...base].reverse(), l = N.lane(T.makePath(r.src.md ? beside(line, i => o + Math.sign(o) * middle(r.src, dir > 0 ? a + ((b - a) * i) / n : b - ((b - a) * i) / n)) : T.shift(line, o), b - a > 60 ? 2 : 1), road, dir, idx, dir > 0 ? c[k].n : c[k + 1].n, dir > 0 ? c[k + 1].n : c[k].n, kind !== 'lane'); l.vmax = FAST[kind]; if (kind === 'street') l.rank = r.w >= 7 ? 3.4 : r.w >= 5.5 ? 3 : 2.6 /* an alley waits for a street, a street for a wider one */; l.fast = kind === 'main' ? 1.6 : kind === 'street' ? 1.3 : 1.1; for (let i = 0; i < l.cap.length; i++) { const s = dir > 0 ? a + i * l.ds : b - i * l.ds; if (r.src.dense?.some(q => s > q[0] - 20 && s < q[1] + 20)) l.cap[i] = Math.min(l.cap[i], SLOW[kind]) } }
    }
  }
  // round and round, clockwise on the map
  for (const { m, rc, arms } of rounds) {
    const P = (a: number): P2 => [m.x + Math.cos(a) * rc, m.z + Math.sin(a) * rc], road = { id: 'ring-' + m.name, name: m.name, w: m.road, walk: 0, oneway: true, kind: 'main', p: [] }, stops: { a: number; n: Node; arm: Node; off: boolean }[] = []
    for (const q of arms) { const a = (q.a + TAU) % TAU; for (const off of [true, false]) { const g = a + (off ? -.4 : .4), p = P(g); stops.push({ a: (g + TAU) % TAU, n: fresh(p[0], p[1], 'ring'), arm: q.n, off }) } } stops.sort((p, q) => p.a - q.a); if (!stops.length) continue
    const arc = stops.map((s, i) => { const e = stops[(i + 1) % stops.length], span = ((e.a - s.a + TAU) % TAU) || TAU, g = Math.min(.12, span * .25), n = Math.max(3, Math.ceil(((span - 2 * g) * rc) / 1.2)); return N.lane(T.makePath(Array.from({ length: n + 1 }, (_, k) => P(s.a + g + ((span - 2 * g) * k) / n)), 1), road, 1, 0, s.n, e.n, true, true) })
    stops.forEach((s, i) => { const inn = arc[(i + stops.length - 1) % stops.length], out = arc[i], A = N.tip(inn, true), B = N.tip(out, false); N.conn(inn, out, s.n, N.bend(null, A, null, B, .33, .33), 0); if (s.off) for (const l of s.arm.outs) { s.n.outs.push(l); l.from = s.n; N.conn(inn, l, s.n, N.bend(null, A, l, N.tip(l, false), .36, .42), .6) } else for (const l of s.arm.ins) { s.n.ins.push(l); l.to = s.n; N.conn(l, out, s.n, N.bend(l, N.tip(l, true), null, B, .4, .36), .6) } })
    for (const q of arms) { N.nodes.splice(N.nodes.indexOf(q.n), 1); touched.delete(q.n) }
  }
  for (const n of touched) if (n.kind !== 'ring') N.join(n)
  // nobody turns across a raised strip, and the signs of the plan are obeyed: only these ways on from there
  const near = (n: Node) => n.kind !== 'ring' && (L.islands.some(m => hyp(m.x - n.x, m.z - n.z) < 90) || roads.some(r => r.src.md && cuts.get(r)!.some(c => c.n === n)))
  for (const n of touched) if (near(n)) for (const l of n.ins) l.outs = l.outs.filter(c => c.node !== n || !c.x.some((x, i) => L.strip(x, c.z[i])))
  for (const t of L.turns) for (const n of N.nodes) if (hyp(n.x - t.x, n.z - t.z) < 12) for (const l of n.ins) if (l.road.id === t.from) l.outs = l.outs.filter(c => c.node !== n || t.to.includes(c.b.road.id))
  // a lane that would end there goes on whatever way is left
  for (const n of touched) if (n.kind === 'cross') for (const a of n.ins) if (!a.outs.length) { const A = N.tip(a, true), ways = n.outs.filter(b => b.road !== a.road || b.dir === a.dir).map(b => { const B = N.tip(b, false); return { b, B, t: wrap(Math.atan2(B.tx, B.tz) - Math.atan2(A.tx, A.tz)) } }).filter(w => Math.abs(w.t) < 2.9).sort((p, q) => Math.abs(p.t) - Math.abs(q.t)); for (const w of ways) { const c = N.conn(a, w.b, n, N.bend(a, A, w.b, w.B, .38, .38), w.t); if (near(n) && c.x.some((x, i) => L.strip(x, c.z[i]))) a.outs.pop(); else break } }
  // a street that only leads on into alleys is no place for cars: they could not get out again
  for (let more = true; more;) { more = false; for (const l of N.lanes) if (l.car && l.outs.length && !l.outs.some(c => c.b.car)) { l.car = false; more = true } }
  // which ways over a junction touch each other
  for (const n of touched) { const all = [...new Set(n.ins.flatMap(l => l.outs))].filter(c => c.node === n); for (const a of all) for (const b of all) { if (a === b) continue; let last = -1; for (let i = 0; i < a.x.length; i++) for (let j = 0; j < b.x.length; j++) { const dx = a.x[i] - b.x[j], dz = a.z[i] - b.z[j], q = dx * dx + dz * dz; if (q < 4.84) last = i * a.ds; if (a.a === b.a && q > 4.41 && Math.abs(i * a.ds - j * b.ds) < .6) a.fork = Math.min(a.fork, i * a.ds) } const beside = a.a.road === b.a.road && a.a.dir === b.a.dir && a.b.road === b.b.road && a.b !== b.b && last < 0; if (a.a !== b.a && !beside && (last >= 0 || a.b === b.b)) a.clash.set(b, a.b === b.b ? a.len : last + .8) } }
}
/* ---------- where vehicles may appear, and how many there should be ---------- */
export type Bit = { l: Lane; s0: number; s1: number; x: number; z: number }
const CELL = 125, BIT = 60
export class About {
  private cells = new Map<number, Bit[]>(); private list: Bit[] = []; private lx = 1e9; private lz = 1e9; /** metres of lane near the player, weighted by how much goes on there */ load = 0
  constructor(lanes: Lane[], private busy: () => number) { for (const l of lanes) { const n = Math.max(1, Math.round(l.len / BIT)); for (let k = 0; k < n; k++) { const s0 = (l.len * k) / n, s1 = (l.len * (k + 1)) / n, i = Math.min(l.x.length - 1, Math.round((s0 + s1) / 2 / l.ds)), b = { l, s0, s1, x: l.x[i], z: l.z[i] }, c = this.key(b.x, b.z), o = this.cells.get(c); o ? o.push(b) : this.cells.set(c, [b]) } } }
  private key(x: number, z: number) { return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL) }
  /** Pieces of lane within `r` metres. */
  near(x: number, z: number, r = 420) {
    if (hyp(x - this.lx, z - this.lz) < 25) return this.list; this.lx = x; this.lz = z; this.list.length = 0; this.load = 0; const n = Math.ceil(r / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL)
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) for (const b of this.cells.get(i * 4096 + j) ?? []) if (hyp(b.x - x, b.z - z) < r) { this.list.push(b); this.load += (b.s1 - b.s0) * (WEIGHT[b.l.road.kind] ?? .3) * (b.l.fast && b.l.cap[Math.round((b.s0 + b.s1) / 2 / b.l.ds)] > 10 ? .62 : 1) } return this.list
  }
  /** Vehicles that belong here at this hour, at most what the settings allow. */
  wanted(cars: number, scooters: number): [number, number] { const v = (this.load / 1000) * this.busy(); return [Math.min(cars, Math.round(v * 6 + 2)), Math.min(scooters, Math.round(v * 9 + 4))] }
}
/** Vehicles per kilometre of lane, compared with a main road. */
const WEIGHT: Record<string, number> = { main: 2, street: 1.1, hill: .8, lane: .22 }
export { KERB }
