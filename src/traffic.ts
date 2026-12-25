import * as THREE from 'three'
import { P2, Rng, V3, clamp, inPoly, lerp, lineLen, pointOn, resample, segDist, smooth, smoothLine, v3 } from './util'
import { ROADS, ROUNDABOUT, RoadKind, SITES, SQUARE } from './layout'
import { Car, SPECS, Shell, helmetGeo, sharedModel, vmat } from './vehicles'
import { KUNCI_MOTOR, angka, bentuk, motor, tenang } from './kendaraan/daftar'
import { ancang, jalanBesar } from './kendaraan/berat'
import { bodyOf, plain, poros } from './kendaraan/badan-motor'
import { buatMobil } from './kendaraan/buat'
import { boncengkan, dudukkan } from './kendaraan/duduk'
import { Tempat, WAKTU, bobot, dekatRapi, pilihMobil, pilihMotor } from './kendaraan/campur'
import { Look, Person } from './people'
import { Actor as Cast, CastLook } from './cast'
import { OWN_HAT, casting } from './game/casting'
import { inTown } from './region/land'
import { Fleet } from './engine/fleet'
import { ARM, gapTo } from './game/children'
import type { Actor } from './game/types'
import type { Spot as Place } from './region/rest'
import type { Region } from './region/region'
import { verge } from './region/walks'
import { extend, townRoads } from './region/streets'
import { Flow, type Bit } from './region/flow'
import { Gangs } from './region/gangs'
import type { Unseen } from './engine/unseen'
import { load, type Load } from './loads'
import { type Line, trayek } from './region/trayek'

/** What traffic and people need from the town. Lists that are not built yet are worked out from the plan. */
type RoadLine = { id: string; name: string; w: number; walk: number; oneway: boolean; kind: RoadKind; p: P2[] }
type Spot = { x: number; z: number; a: number }
type Ground = { h(x: number, z: number): number; /** where to start looking for the floor */ base?: (x: number, z: number) => number; road(x: number, z: number): { d: number }; inside(x: number, z: number): boolean; collide(p: { x: number; z: number }, r: number, over?: number): boolean; solids: { x: number; z: number; r: number }[]; carts: Spot[]; parked?: Spot[]; scooters?: Spot[]; roads?: unknown; sidewalks?: { pts: P2[]; w: number }[]; crossings?: { a: P2; b: P2; w: number }[]; outer?: { p: P2[] }[]; lift?: (x: number, z: number, k: number) => number; floor?: (x: number, z: number) => number; seats?: (Spot & { y?: number })[]; mats?: Record<string, THREE.Material>; /** the land around the old town */ region?: Region | null }
export type At = { x: number; z: number; r?: number; /** somebody walking across: wait, do not steer round */ soft?: boolean; /** where they will be in a moment */ soon?: boolean; /** a broken down car with its lights blinking: no use waiting for that one */ wreck?: boolean; /** somebody walking along the edge of the asphalt: past them with a little room, as soon as there is any */ edge?: boolean; /** a parked scooter: how high it is */ top?: number }
const TAU = Math.PI * 2, wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a }, hyp = Math.hypot
/** Streets of the town. Where scenery roads carry on past the edge of town, traffic follows them a while, so nobody sees cars appear. */
const roadsOf = (w: Ground): RoadLine[] => w.region ? townRoads(w.region, w.roads as RoadLine[]) : (Array.isArray(w.roads) && w.roads.length ? (w.roads as RoadLine[]) : ROADS.map(r => ({ ...r, p: smoothLine(r.pts, 2) }))).map(r => {
  let p = r.p; const add = (e: P2): P2[] => { const o = (w.outer ?? []).find(q => hyp(q.p[0][0] - e[0], q.p[0][1] - e[1]) < 3); if (!o) return []; const out: P2[] = []; let L = 0; for (let i = 1; i < o.p.length && L < 150; i++) { L += hyp(o.p[i][0] - o.p[i - 1][0], o.p[i][1] - o.p[i - 1][1]); out.push(o.p[i]) } return out }
  if (r.kind === 'lane' || r.kind === 'hill') return { ...r, p }; p = [...add(p[0]).reverse(), ...p, ...add(p[p.length - 1])]; return { ...r, p }
})
/** People who are on a road right now, with their walking speed. Drivers look at this list; walkers look at the drivers. */
/** circles of a standing car are at least this big (a small hatchback has .83), people and scooters are smaller */ const WIDE = .7, BODIES: At[] = []
/** Seconds one road goes first at a junction before it is somebody else's turn. */
const TURN = 7
const onRoad = new Set<{ x: number; z: number; vx: number; vz: number; edge?: boolean }>(); let drivers: Mover[] = []

// ------------------------------------------------------------------ lanes
/** Evenly spaced line with a speed limit from its bends, already allowing for braking before the bend. */
type Path = { x: number[]; z: number[]; tx: number[]; tz: number[]; cap: number[]; ds: number; len: number; q: Mover[] }
type Lane = Path & { road: RoadLine; dir: 1 | -1; idx: number; from: Node; to: Node; outs: Conn[]; rank: number; car: boolean; ring: boolean; vmax: number; /** open road: people drive this much faster than in town */ fast?: number; zebra: { s0: number; s1: number }[]; /** metres between the stop line and the place where turning starts, at the start and end */ over: [number, number] }
type Conn = Path & { a: Lane; b: Lane; node: Node; /** paths that touch this one, and how far along this path that is over */ clash: Map<Conn, number>; turn: number; fork: number }
type Node = { x: number; z: number; kind: 'cross' | 'exit' | 'turn' | 'ring'; ins: Lane[]; outs: Lane[]; held: Map<Mover, Conn>; /** the lane whose turn it is, and since when: a few go one after the other, that empties a queue much faster than one by one */ turn?: { l: Lane; t: number } }
function makePath(p: P2[], step = 1): Path {
  const q = resample(p, step), n = q.length, len = lineLen(q), ds = len / (n - 1), P: Path = { x: q.map(a => a[0]), z: q.map(a => a[1]), tx: [], tz: [], cap: [], ds, len, q: [] }
  for (let i = 0; i < n; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; P.tx.push((b[0] - a[0]) / l); P.tz.push((b[1] - a[1]) / l) }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), k = Math.abs(wrap(Math.atan2(P.tx[b], P.tz[b]) - Math.atan2(P.tx[a], P.tz[a]))) / (ds * (b - a)); P.cap.push(clamp(Math.sqrt(2.3 / Math.max(k, .001)), 2, 30)) }
  for (let i = n - 2; i >= 0; i--) P.cap[i] = Math.min(P.cap[i], Math.sqrt(P.cap[i + 1] ** 2 + 2 * 2.4 * ds)); return P
}
type Pt = { x: number; z: number; tx: number; tz: number }
function at(P: Path, s: number, o: Pt): Pt {
  const f = clamp(s / P.ds, 0, P.x.length - 1.0001), i = Math.floor(f), t = f - i; o.x = lerp(P.x[i], P.x[i + 1], t); o.z = lerp(P.z[i], P.z[i + 1], t); const a = lerp(P.tx[i], P.tx[i + 1], t), b = lerp(P.tz[i], P.tz[i + 1], t), l = hyp(a, b) || 1; o.tx = a / l; o.tz = b / l
  if (s > P.len) { o.x += o.tx * (s - P.len); o.z += o.tz * (s - P.len) } return o
}
const capAt = (P: Path, s: number) => P.cap[clamp(Math.round(s / P.ds), 0, P.cap.length - 1)]
/** Left of travel is (tz, -tx): people drive on the left here. */
const shift = (p: P2[], o: number): P2[] => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] + ((b[1] - a[1]) / l) * o, q[1] - ((b[0] - a[0]) / l) * o] })
const bez = (a: Pt, b: Pt, k0: number, k1: number, side = 0): P2[] => Array.from({ length: 17 }, (_, i) => { const t = i / 16, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], X = [a.x, a.x + a.tx * k0 + a.tz * side, b.x - b.tx * k1 - b.tz * side * -1, b.x], Z = [a.z, a.z + a.tz * k0 - a.tx * side, b.z - b.tz * k1 + b.tx * side * -1, b.z]; return [X.reduce((s, v, j) => s + v * c[j], 0), Z.reduce((s, v, j) => s + v * c[j], 0)] })
const cutLine = (p: P2[], s0: number, s1: number): P2[] => { const n = Math.max(2, Math.ceil((s1 - s0) / 1.5)); return Array.from({ length: n + 1 }, (_, i) => { const q = pointOn(p, lerp(s0, s1, i / n)); return [q.x, q.z] }) }
const near = (p: P2[], x: number, z: number) => { let d = 1e9, s = 0, L = 0, X = 0, Z = 0; for (let i = 0; i < p.length - 1; i++) { const q = segDist(x, z, p[i], p[i + 1]), l = hyp(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (q.d < d) { d = q.d; s = L + q.t * l; X = q.x; Z = q.z } L += l } return { d, s, x: X, z: Z } }
const RANK: Record<RoadKind, number> = { main: 4, street: 3, hill: 2, lane: 1 }, VMAX: Record<RoadKind, number> = { main: 9.5, street: 6.2, hill: 8, lane: 3.4 }

class Net {
  lanes: Lane[] = []; nodes: Node[] = []; private still = new Map<number, (Spot & { hw: number; hl: number })[]>()
  constructor(public roads: RoadLine[], private w: Ground) {
    for (const [l, hw, hl] of [[w.parked, .92, 2.1], [w.scooters, .4, .95]] as const) for (const s of l ?? []) { const k = Math.floor(s.x / 6) * 9973 + Math.floor(s.z / 6), q = { ...s, hw, hl }; const o = this.still.get(k); o ? o.push(q) : this.still.set(k, [q]) }
    const R = ROUNDABOUT, rc = R.r + R.road / 2, L = roads.map(r => lineLen(r.p)), cuts: { s: number; n: Node }[][] = roads.map(() => [])
    const node = (x: number, z: number, kind: Node['kind'] = 'cross', far = 9) => { let n = this.nodes.find(q => q.kind === 'cross' && kind === 'cross' && hyp(q.x - x, q.z - z) < far); if (!n) this.nodes.push((n = { x, z, kind, ins: [], outs: [], held: new Map() })); return n }
    const cut = (i: number, s: number, n: Node) => { if (!cuts[i].some(c => c.n === n)) cuts[i].push({ s, n }) }, ring: { i: number; end: 0 | 1; n: Node; a: number }[] = []
    roads.forEach((r, i) => { for (const e of [0, 1] as const) {
      const q = r.p[e ? r.p.length - 1 : 0]; if (hyp(q[0] - R.x, q[1] - R.z) < rc + 12) { const n = node(q[0], q[1], 'ring'); cut(i, e ? L[i] : 0, n); ring.push({ i, end: e, n, a: Math.atan2(q[1] - R.z, q[0] - R.x) }); continue }
      let best = { d: 1e9, s: 0, x: 0, z: 0 }, on = -1; roads.forEach((o, j) => { if (j === i) return; const h = near(o.p, q[0], q[1]); if (h.d < o.w / 2 + 4 && h.d < best.d) { best = h; on = j } })
      if (on >= 0) { const n = node(best.x, best.z); cut(i, e ? L[i] : 0, n); cut(on, near(roads[on].p, n.x, n.z).s, n) } else if (r.kind !== 'lane' && r.kind !== 'hill') cut(i, e ? L[i] : 0, node(q[0], q[1], 'exit')); else { let s = e ? L[i] : 0; if (r.kind === 'hill') for (let d = 0; d < 40; d += 1) { const t = e ? L[i] - d : d, bad = [-1.5, 0, 1.5].some(o => { const c = pointOn(r.p, t, o); return w.collide({ x: c.x, z: c.z }, .9) }); if (bad) s = e ? t - 5 : t + 5 } const c = pointOn(r.p, s); cut(i, s, node(c.x, c.z, 'turn')) }
    } })
    roads.forEach((a, i) => roads.forEach((b, j) => { // plain crossings
      if (j <= i) return; for (let u = 0; u < a.p.length - 1; u++) for (let v = 0; v < b.p.length - 1; v++) { const p = a.p[u], q = a.p[u + 1], r = b.p[v], s = b.p[v + 1], dx = q[0] - p[0], dz = q[1] - p[1], ex = s[0] - r[0], ez = s[1] - r[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((r[0] - p[0]) * ez - (r[1] - p[1]) * ex) / D, m = ((r[0] - p[0]) * dz - (r[1] - p[1]) * dx) / D; if (t < 0 || t > 1 || m < 0 || m > 1) continue; const n = node(p[0] + dx * t, p[1] + dz * t); cut(i, near(a.p, n.x, n.z).s, n); cut(j, near(b.p, n.x, n.z).s, n) }
    }))
    // pieces of road between junctions, one lane per direction (three on the wide one-way road)
    const widest = (i: number, n: Node) => Math.max(0, ...roads.map((r, j) => j !== i && cuts[j].some(c => c.n === n) ? r.w : 0)), zebra = roads.map(r => (w.crossings ?? []).map(c => ({ ...near(r.p, (c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2), w: c.w })).filter(c => c.d < 1.8)), trim = (i: number, c: { s: number; n: Node }, dir: 1 | -1): [number, number] => { const n = c.n, k = n.kind === 'cross' ? widest(i, n) / 2 + (widest(i, n) < 4 ? 1.4 : 2.6) : n.kind === 'ring' ? 4.6 : n.kind === 'turn' ? 5 : 1; let t = k; for (const z of zebra[i]) { const d = (z.s - c.s) * dir; if (d > 0 && d < k + 7) t = Math.max(t, d + z.w / 2 + .7) } return [t, t - k] } // drivers wait before a zebra crossing, not on it
    roads.forEach((r, i) => { const c = cuts[i].sort((a, b) => a.s - b.s); for (let k = 0; k < c.length - 1; k++) {
      const T0 = trim(i, c[k], 1), T1 = trim(i, c[k + 1], -1); let s0 = c[k].s + T0[0], s1 = c[k + 1].s - T1[0]; if (s1 - s0 < 4) { const m = (c[k].s + c[k + 1].s) / 2; s0 = m - 2; s1 = m + 2 }
      const base = cutLine(r.p, s0, s1); for (const dir of r.oneway ? [1] as const : [1, -1] as const) { const from = this.lanes.length; this.addLane(r, dir, dir > 0 ? base : [...base].reverse(), dir > 0 ? c[k].n : c[k + 1].n, dir > 0 ? c[k + 1].n : c[k].n); for (const l of this.lanes.slice(from)) l.over = dir > 0 ? [T0[1], T1[1]] : [T1[1], T0[1]] }
    } })
    this.rounds(ring, rc); for (const n of this.nodes) if (n.kind !== 'ring') this.join(n)
    for (const n of this.nodes) { const all = n.ins.flatMap(l => l.outs); for (const a of all) for (const b of all) { if (a === b) continue; let last = -1; for (let i = 0; i < a.x.length; i++) for (let j = 0; j < b.x.length; j++) { const q = hyp(a.x[i] - b.x[j], a.z[i] - b.z[j]); if (q < 2.2) last = i * a.ds; if (a.a === b.a && q > 2.1 && Math.abs(i * a.ds - j * b.ds) < .6) a.fork = Math.min(a.fork, i * a.ds) } const beside = a.a.road === b.a.road && a.a.dir === b.a.dir && a.b.road === b.b.road && a.b !== b.b && Math.abs(a.turn) < .4 && Math.abs(b.turn) < .4; if (a.a !== b.a && !beside && (last >= 0 || a.b === b.b)) a.clash.set(b, a.b === b.b ? a.len : last + .8) } }
  }
  private lane(P: Path, road: RoadLine, dir: 1 | -1, idx: number, from: Node, to: Node, car: boolean, ring = false) { const l: Lane = { ...P, road, dir, idx, from, to, outs: [], rank: ring ? 5 : RANK[road.kind], car, ring, vmax: ring ? 5.5 : VMAX[road.kind], zebra: [], over: [0, 0] }; for (const c of this.w.crossings ?? []) { const q = near(P.x.map((x, i): P2 => [x, P.z[i]]), (c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2); if (q.d < hyp(c.a[0] - c.b[0], c.a[1] - c.b[1]) / 2 && q.s > 2 && q.s < P.len - 1) l.zebra.push({ s0: q.s - c.w / 2 - .6, s1: q.s + c.w / 2 + .3 }) } from.outs.push(l); to.ins.push(l); this.lanes.push(l); return l }
  private addLane(r: RoadLine, dir: 1 | -1, base: P2[], from: Node, to: Node) {
    if (r.oneway) { [[1.75, 1], [-1.35, 1], [-3.35, 0]].forEach(([o, car], i) => { const f = this.fit(base, o, car ? .95 : .45, car ? .7 : .5); if (f) this.lane(makePath(f.p), r, dir, i, from, to, !!car && f.ok) }); return }
    if (r.kind === 'lane') { this.lane(makePath(shift(base, .55)), r, dir, 0, from, to, false); return }
    const want = Math.min(r.w / 4 + .1, 2.4), f = this.fit(base, want, .98, want - 1.02); if (f?.ok) { this.lane(makePath(f.p), r, dir, 0, from, to, true); return }
    const g = this.fit(base, Math.min(want, 1.1), .5, Math.min(want, 1.1) - .5); this.lane(makePath(g?.p ?? shift(base, .6)), r, dir, 0, from, to, false) // too tight for cars: scooters only
  }
  /** Finds a line that clears parked vehicles, poles and stalls, moving at most `give` metres towards the middle. */
  private fit(base: P2[], o: number, half: number, give: number): { p: P2[]; ok: boolean } | null {
    const w = this.w, block = (x: number, z: number, tx: number, tz: number) => {
      if (w.collide({ x, z }, half - .08)) return true; const g = Math.floor(x / 6), h = Math.floor(z / 6); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of this.still.get((g + i) * 9973 + h + j) ?? []) { const dx = x - s.x, dz = z - s.z, sn = Math.sin(s.a), cs = Math.cos(s.a), al = Math.abs(tx * sn + tz * cs), m = half * (1 - al) + half * al; if (Math.abs(dx * sn + dz * cs) < s.hl + m * .9 && Math.abs(dx * cs - dz * sn) < s.hw + m) return true } return false
    }
    let best: { p: P2[]; n: number } | null = null; for (let d = 0; d <= give + .001; d += .2) { const p = shift(base, o - Math.sign(o) * d); let n = 0; p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; if (block(q[0], q[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l)) n++ }); if (!best || n < best.n) best = { p, n }; if (!n) break } return best && { p: best.p, ok: best.n === 0 }
  }
  private conn(a: Lane, b: Lane, node: Node, p: P2[], turn: number) { const c: Conn = { ...makePath(p, .7), a, b, node, clash: new Map(), turn, fork: 1e9 }; a.outs.push(c); return c }
  /** Path over a junction: straight on to the corner, round it, and straight again. */
  private bend(a: Lane | null, A: Pt, b: Lane | null, B: Pt, k0: number, k1: number): P2[] { const u = a ? a.over[1] : 0, v = b ? b.over[0] : 0, P: Pt = { ...A, x: A.x + A.tx * u, z: A.z + A.tz * u }, R: Pt = { ...B, x: B.x - B.tx * v, z: B.z - B.tz * v }, d = hyp(R.x - P.x, R.z - P.z), o = bez(P, R, d * k0, d * k1); if (u > .1) o.unshift([A.x, A.z]); if (v > .1) o.push([B.x, B.z]); return o }
  private tip(l: Lane, end: boolean): Pt { const i = end ? l.x.length - 1 : 0; return { x: l.x[i], z: l.z[i], tx: l.tx[i], tz: l.tz[i] } }
  private join(n: Node) {
    for (const a of n.ins) for (const b of n.outs) {
      const A = this.tip(a, true), B = this.tip(b, false), t = wrap(Math.atan2(B.tx, B.tz) - Math.atan2(A.tx, A.tz)), back = a.road === b.road && a.dir !== b.dir; if (n.kind === 'turn' ? !back : back) continue
      if (n.kind === 'turn') { this.conn(a, b, n, a.road.kind === 'lane' ? bez(A, B, 3, 3) : bez(A, B, 7, 7, 3), t); continue }
      if (Math.abs(t) > 2.6) continue; const many = n.outs.filter(l => l.road === b.road && l.dir === b.dir).length, left = t > .5, right = t < -.5
      if (a.road.oneway && ((left && a.idx > 0) || (right && a.idx < 1))) continue; if (many > 1) { if (left && b.idx > 0) continue; if (right && b.idx < 1) continue; if (!left && !right && a.road.oneway && a.idx !== b.idx) continue; if (!left && !right && !a.road.oneway && b.idx > 1) continue }
      const k = lerp(.34, .4, clamp(Math.abs(t) / 1.6)); this.conn(a, b, n, this.bend(a, A, b, B, k, k), t)
    }
    // where a one-way road of two lanes turns the corner both lanes turn, side by side; nobody in a car ends up with only an alley to go on, or with turning right round
    if (n.kind !== 'cross') return; const wide = (l: Lane) => l.road.oneway; for (const a of n.ins) if (a.car && !a.outs.some(c => c.node === n && c.b.car && Math.abs(c.turn) < 2.2)) {
      const A = this.tip(a, true), ways = n.outs.filter(b => b.car && !(b.road === a.road && b.dir !== a.dir)).map(b => { const B = this.tip(b, false); return { b, B, t: wrap(Math.atan2(B.tx, B.tz) - Math.atan2(A.tx, A.tz)) } }).filter(w => Math.abs(w.t) < 2.2); if (!ways.length) continue
      const go = ways.sort((p, q) => q.b.rank - p.b.rank || Math.abs(p.t) - Math.abs(q.t))[0], same = ways.filter(w => w.b.road === go.b.road && w.b.dir === go.b.dir), w = same.find(w => w.b.idx === a.idx) ?? same.sort((p, q) => Math.abs(p.b.idx - a.idx) - Math.abs(q.b.idx - a.idx))[0], k = lerp(.34, .4, clamp(Math.abs(w.t) / 1.6)); this.conn(a, w.b, n, this.bend(a, A, w.b, w.B, k, k), w.t)
      if (a.road.oneway) a.outs = a.outs.filter(c => c.node !== n || Math.abs(c.turn) < 2.2)
    }
    // the scooter lane on the far right turns right with the cars beside it: going straight on it would cut across them
    for (const a of n.ins) if (a.road.oneway && !a.car && a.outs.some(c => c.turn < -.5) && n.ins.some(b => b.car && twin(a, b) && b.outs.some(c => c.turn < -.5))) a.outs = a.outs.filter(c => c.turn < -.5)
    // and no lane of a one-way road stays empty: whoever turns into the lane beside it may take this one too
    for (const b of n.outs) if (wide(b) && !n.ins.some(a => a.outs.some(c => c.b === b))) { let best: Conn | null = null; for (const a of n.ins) if (a.car) for (const c of a.outs) if (c.node === n && c.b.road === b.road && c.b.car && Math.abs(c.turn) < 2.2 && (!best || Math.abs(c.turn) < Math.abs(best.turn))) best = c; if (best) { const a = best.a, k = lerp(.34, .4, clamp(Math.abs(best.turn) / 1.6)); this.conn(a, b, n, this.bend(a, this.tip(a, true), b, this.tip(b, false), k, k), best.turn) } }
  }
  /** The roundabout: one ring lane going round clockwise on the map, with a way off before each arm and a way on after it. */
  private rounds(arms: { i: number; end: 0 | 1; n: Node; a: number }[], rc: number) {
    if (!arms.length) return; const R = ROUNDABOUT, P = (a: number): P2 => [R.x + Math.cos(a) * rc, R.z + Math.sin(a) * rc], road: RoadLine = { id: 'ring', name: 'Bundaran Tugu', w: R.road, walk: 0, oneway: true, kind: 'main', p: [] }
    type Stop = { a: number; n: Node; arm: Node; off: boolean }; const stops: Stop[] = []
    for (const m of arms) { const a = (m.a + TAU) % TAU; for (const off of [true, false]) { const lanes = off ? m.n.outs : m.n.ins; if (!lanes.length) continue; const g = a + (off ? -.46 : .46), q = P(g), n: Node = { x: q[0], z: q[1], kind: 'ring', ins: [], outs: [], held: new Map() }; this.nodes.push(n); stops.push({ a: (g + TAU) % TAU, n, arm: m.n, off }) } }
    stops.sort((p, q) => p.a - q.a); const gap = .14, arc: Lane[] = stops.map((s, i) => { const e = stops[(i + 1) % stops.length], a0 = s.a + gap, a1 = e.a - (e.off ? gap : .27) + (e.a <= s.a ? TAU : 0), n = Math.max(3, Math.ceil(((a1 - a0) * rc) / 1.2)); return this.lane(makePath(Array.from({ length: n + 1 }, (_, k) => P(lerp(a0, a1, k / n)))), road, 1, 0, s.n, e.n, true, true) })
    stops.forEach((s, i) => { const inn = arc[(i + stops.length - 1) % stops.length], out = arc[i], A = this.tip(inn, true), B = this.tip(out, false); this.conn(inn, out, s.n, bez(A, B, 1.2, 1.2), 0)
      if (s.off) for (const l of s.arm.outs) { s.n.outs.push(l); l.from = s.n; this.conn(inn, l, s.n, this.bend(null, A, l, this.tip(l, false), .36, .42), .6) }
      else for (const l of s.arm.ins) { s.n.ins.push(l); l.to = s.n; this.conn(l, out, s.n, this.bend(l, this.tip(l, true), null, B, .4, .36), .6) } })
    for (const m of arms) this.nodes.splice(this.nodes.indexOf(m.n), 1)
  }
  /** Streets that only lead to a place to turn round: who does not live there has no business in them. */
  private blind: Set<Lane> | null = null; private press = new Map<Lane, number>(); private feelT = 0
  private ends() { const B = new Set<Lane>(); for (let more = true; more;) { more = false; for (const l of this.lanes) if (!B.has(l) && !l.ring && l.outs.length && l.outs.every(c => c.node.kind === 'turn' || B.has(c.b))) { B.add(l); more = true } } return B }
  /** Where do they stand still, and which lanes lead there: drivers hear of a jam and take another way. */
  feel(dt: number) {
    if ((this.feelT -= dt) > 0) return; this.feelT = .5; const P = this.press; for (const l of this.lanes) {
      let own = 0; for (const m of l.q) if (m.v < 1.2) own += (m.len + 1.5) / l.len; let on = 0, n = 0; for (const c of l.outs) if (c.b.car === l.car) { on += P.get(c.b) ?? 0; n++ } const p = Math.min(1, own) + (n ? .8 * on / n : 0); if (p > .01) P.set(l, p); else P.delete(l) }
  }
  /** 0..1: how much sense it makes to turn into this lane. */
  lure(l: Lane) { const B = (this.blind ??= this.ends()); return Math.exp(-2.5 * (this.press.get(l) ?? 0)) * (l.road.kind !== 'main' && B.has(l) ? (l.q.length > l.len / 45 ? .01 : .08) : 1) }
  /** How full a roundabout is: 1 = nobody else should come in. There are several on the map. */
  ringLoad(road: RoadLine) { let R = this.rings.get(road); if (!R) { const L = this.lanes.filter(l => l.ring && l.road === road), N = [...new Set(L.map(l => l.to))]; let len = 0; for (const l of L) len += l.len + (l.outs.find(c => c.b.ring)?.len ?? 0); this.rings.set(road, (R = { L, N, most: Math.max(3, len / 8) })) } let n = 0; for (const l of R.L) n += l.q.length; for (const k of R.N) for (const c of k.held.values()) if (!c.a.ring) n++; return n / R.most }
  private rings = new Map<RoadLine, { L: Lane[]; N: Node[]; most: number }>()
}

// ------------------------------------------------------------------ vehicles on the road
export type Mover = {
  /** Model for cars, or the scooter group with its rider. */ car?: Car; g: THREE.Object3D; rider?: Person; /** sits behind them */ belakang?: Person | null; name: string; /** key in the vehicle list, for bikes too, and its paint */ jenis: string; cat: string
  v: number; heading: number; len: number; half: number; max: number
  path: Lane | Conn; s: number; next: Conn | null; front: number; back: number; wb: number; rx: number; rz: number; fx: number; fz: number; lat: number; home: number; dodge: number; /** where we stand aside for a siren, and when to look for room again */ kerb?: number; kerbT?: number; kerbW?: number
  /** the thing we are driving round */ past: { x: number; z: number } | null; pastT: number; /** how long stuck behind something */ jam: number; /** time spent waiting for people to cross */ held: number; wait: number; block: number; stop: number; pause: number; lean: number; wheels: THREE.Mesh[]; detail: THREE.Object3D[]; far: boolean; tint: number; look?: Look; busAt: number
  /** seconds until the driver sees that something happened right in front of them */ numb?: number; /** stands still: somebody is at the door */ kept?: boolean; /** seconds left of hurrying away */ rush?: number; /** somebody else steers it for a moment, but it stays in the list that everybody asks: game/detail/pengendara.ts */ self?: boolean; /** when it was last in the picture */ seen?: number; /** what it carries: see loads.ts */ load?: string
  /** a city van keeps to its line, see region/trayek.ts */ line?: Line; /** the stop it has just served */ served?: number; /** junctions its rear is still in, and how far the front is past them: pieces of lane may be shorter than a car */ tail?: { n: Node; s: number }[]
  /** how close it follows, how it pulls away, and how much hills slow it down (0 = not at all) */ mepet: number; gas: number; berat: number; hill: number; hillT: number
}
const isConn = (p: Lane | Conn): p is Conn => (p as Conn).clash !== undefined, twin = (a: Lane, b: Lane) => a.road === b.road && a.dir === b.dir
const LIDS = ['#e8e6df', '#2a2c30', '#b32d28', '#2b5d9a', '#d8a13a', '#3b7d62', '#8a8f94', '#d9688a']
const Q: Pt = { x: 0, z: 0, tx: 0, tz: 1 }
/** Room that a car and a scooter need, for looking for a place before we know who comes. */
const CAR = { len: 4.6, front: .95, back: 3.6 }, BIKE = { len: 2, front: .33, back: 1.7 }
/** The lane somebody is on, or turns into. */
const laneOf = (m: Mover) => isConn(m.path) ? m.path.b : m.path
/** Somebody has been waiting at the end of it for a while: those who know the way take another street, and nobody new is sent there. */
const queued = (l: Lane) => { for (const o of l.q) if (o.wait > 5) return true; return false }

export class Traffic {
  movers: Mover[] = []; net: Net; /** motorbikes with somebody sitting behind, see kendaraan/duduk.ts */ readonly berdua: Mover[] = []
  /** Things left standing on the road that drivers must see, e.g. a car the player has parked. main.ts may fill this. */
  obstacles: At[] = []
  /** All children about, wherever they are and whoever steers them. main.ts keeps the list up to date. */ kids: readonly Actor[] = []; /** how often the last resort had to stop somebody for a child, for tests */ saves = 0
  /** the lines of the city vans */ lines: Line[] = []; /** how many belong where, right now */ flow: Flow; /** what the player can see. main.ts sets it */ eyes: Unseen | null = null; /** the alleys of the villages */ gangs: Gangs | null = null; private vel = { x: 0, z: 0 }; private tendT = 0; private cap = [0, 0]
  private folk: Folk; private t = 0; private idle = 0; private player: At = { x: 1e9, z: 0 }
  constructor(world: object, scene: THREE.Scene, private rng: Rng, count = { cars: 20, scooters: 26 }) {
    this.w = world as Ground; this.net = new Net(roadsOf(this.w), this.w); if (this.w.region) extend(this.net, this.w.region, { makePath, shift, cutLine }); if (this.w.region) this.lines = trayek(this.net.lanes, this.w.region); this.flow = new Flow(this.net.lanes, this.w as never, () => casting.hour); if (this.w.region) this.gangs = new Gangs(this.w.region, this.net, this.flow, this.w, { makePath, shift, cutLine }); const r = rng
    for (const k of Object.keys(SPECS)) sharedModel(k); for (const k of KUNCI_MOTOR) plain(k); const helmets = LIDS.map(helmetGeo) /* everything is ready before anybody drives */
    const fleet = Fleet.of(scene); this.folk = new Folk(scene, Math.max(40, count.scooters * 2))
    const add = (m: Partial<Mover> & { g: THREE.Object3D; name: string }, wb: number, front: number, back: number, half: number) => { const q = { v: 0, heading: 0, len: front + wb + back, half, max: 9, path: this.net.lanes[0], s: 0, next: null, front, back: wb + back, wb, rx: 0, rz: 0, fx: 0, fz: 0, lat: 0, home: 0, dodge: 0, wait: 0, block: 0, past: null, pastT: 0, jam: 0, held: 0, stop: 0, pause: 0, lean: 0, mepet: 1, gas: 2.1, berat: 0, hill: 0, hillT: 0, wheels: [], detail: [], far: false, tint: 0, busAt: r.range(12, 40), ...m } as Mover; scene.add(q.g); this.movers.push(q); return q }
    let nb = 0, vans = 0; const looks = new Map<string, CastLook>(), laju = (k: string) => clamp(.8 + (angka(k).puncak - 24) / 90, .78, 1.12), gas = (k: string) => clamp(angka(k).tarik / 5.4, .5, 1.2), car = (k: string) => { const D = bentuk(k), line = k === 'angkot' && this.lines.length ? this.lines[vans++ % this.lines.length] : undefined, c = line ? line.paint : r.pick(D.cat), car = buatMobil(k, c, D.muatan ? r.next() : undefined), s = car.m.spec; const m = add({ car, g: car.g, name: k, jenis: k, cat: c, max: r.range(6.8, 9.6) * laju(k), home: r.range(-.12, .18) * (s.W > 1.85 ? .5 : 1), tint: new THREE.Color(c).getHex(), mepet: D.mepet ?? 1, gas: 2.1 * gas(k), berat: Math.max(0, angka(k).tanjak * (car.muatan ? 1.25 : 1) - 1.1), line }, s.zf - s.zr, s.L / 2 - s.zf, s.L / 2 + s.zr, s.W / 2); fleet.addCar(car); return m }
    const bike = (k: string) => { // after the first round the same people ride again, so that nothing new has to be made for them
      const D = motor(k), A = angka(k), R = D.roda, c = r.pick(D.cat), i = nb++, g = new THREE.Group(), body = new THREE.Mesh(bodyOf(k, c), vmat.bike), lid = (i % 40) % 7 === 3 ? -1 : i % LIDS.length, id = D.naik ? k + (i % 6) + (lid < 0) : `${i % 40}`, what: Load | '' = k !== 'capung' ? '' : i % 9 === 4 ? 'rumput' : i % 9 === 7 ? 'sayur' : '' /* a farmer on the way to or from the field */; let look = looks.get(id + what); if (!look) looks.set(id + what, (look = what ? { ...casting.one('petani'), carry: 'none' } : casting.rider(lid >= 0, k))); if (what) g.add(load('scooter', what, i)); body.castShadow = body.receiveShadow = true
      const p = new Cast(look); p.sit = 1; p.g.position.set(0, D.duduk.y - .93 * look.height, D.duduk.z); p.update(0); cull(p); const hat = lid >= 0 && !OWN_HAT.has(look.kind); if (hat) { const e = new THREE.Mesh(helmets[lid], vmat.trim), k = look.head === 'hijab' ? 1.15 : 1.1; e.position.set(0, .088, .006); e.scale.setScalar(k); e.name = 'lid'; e.castShadow = true; p.bones[4]?.add(e) } const wheels = [0, 1].map(b => { const w = new THREE.Mesh(poros(k).wheel, vmat.trim), h = new THREE.Group(), e = b ? poros(k).belakang : 1; w.castShadow = true; w.scale.set(1, e, e); h.position.set(0, b ? R.Rb ?? R.R : R.R, b ? R.zr : R.zf); h.add(w); g.add(h); return w }); g.add(body, p.g); if (D.badan) dudukkan(p, D); else hold(g, p, D.setang.tangan)
      let two: Cast | null = null; if (!what && D.bonceng && ((i * 37 + 11) % 100) / 100 < D.bonceng.sering) { const id = 'dua' + (i % 9); let l = looks.get(id); if (!l) looks.set(id, (l = casting.rider(false, i % 3 ? 'tawon-metik' : 'mia'))); if (!l.kid) { two = new Cast(l); two.sit = 1; g.add(two.g); two.update(0); boncengkan(two, D, D.bonceng, i); cull(two) } } // somebody behind them
      const m = add({ g, rider: p, belakang: two, name: 'scooter', jenis: k, cat: c, max: r.range(6.5, 10.5) * clamp(.85 + (A.puncak - 14) / 46, .8, 1.25), home: r.range(-.35, .75), wheels, detail: two ? [p.g, two.g] : [p.g], tint: i, look: hat ? { ...look, head: 'short', hair: LIDS[lid] } : look, load: what || undefined, mepet: D.lama ? .85 : 1, gas: 2.9 * clamp(A.tarik / 7, .6, 1.35) }, R.zf - R.zr, .33, .4, what ? .5 : .38); fleet.addBike(g, body, wheels, c, k); if (two) this.berdua.push(m); return m
    }
    this.make = (c, k) => (c ? car(k) : bike(k)); const noon: Tempat = { jalan: 'street' }; for (let i = 0; i < count.cars; i++) car(pilihMobil(noon, r.next())); for (let i = 0; i < count.scooters; i++) bike(pilihMotor(noon, r.next()))
    drivers = this.movers; this.cap = [count.cars, count.scooters]; const all = this.movers.splice(0); this.flow.look(0, 0, 0, 0, 0); this.flow.thin(all.length); for (const m of all) if (!this.resite(m, true)) { m.g.visible = false; this.rest.push(m) }
  }
  /** Knocked out of their lane: aftermath.ts looks after them. They still count as being about, so nobody new is sent for them. */ readonly astray: Mover[] = []
  /** A vehicle starts somewhere else, where nobody sees it: time to beat out its dents. */ onFresh: ((m: Mover) => void) | null = null
  /** Out of the lane and out of its junction, so nobody waits for a place it no longer needs. Whoever drives close behind needs a moment to understand. */
  drop(m: Mover) {
    const M = this.movers, i = M.indexOf(m); if (i < 0) return false; M.splice(i, 1); m.self = false; this.letGo(m); const q = m.path.q.indexOf(m); if (q >= 0) m.path.q.splice(q, 1); this.astray.push(m); if (m.far) { m.far = false; for (const o of m.detail) o.visible = true }
    for (const o of M) { const dx = m.fx - o.fx, dz = m.fz - o.fz, s = Math.sin(o.heading), c = Math.cos(o.heading), f = dx * s + dz * c; if (f > 0 && f < 17 && Math.abs(dx * c - dz * s) < 2.4 && o.v > 2) o.numb = this.rng.range(.1, .75) } return true
  }
  /** Out of its lane, but not out of the traffic: others see it and stop for it, and it can be hit, held and taken. Whoever asks steers it until `rejoin`. */
  lend(m: Mover) { if (m.self || !this.movers.includes(m)) return false; this.letGo(m); const q = m.path.q.indexOf(m); if (q >= 0) m.path.q.splice(q, 1); return (m.self = true) }
  /** Its mover, when it is in the traffic now. */
  moverOf(g: THREE.Object3D) { return this.movers.find(m => m.g === g) ?? null }
  /** The nearest lane that goes somewhere from here, and a point on it a good way ahead: where somebody heads who was pushed off the road. `a`: which way they face. Null: none within 14 m. */
  way(m: Mover, x: number, z: number, a: number, ahead: number, o: { x: number; z: number; a: number; off: number; s: number; lane: unknown }) {
    const s = Math.sin(a), c = Math.cos(a); let top = 1e9, best: Lane | null = null, bi = 0; for (const l of this.net.lanes) {
      if (l.ring || !this.carOk(m, l) || l.len < m.len + 7) continue; const n = l.x.length, k = Math.max(1, Math.floor(3 / l.ds)); let d = 1e9, i = 0; for (let j = 0; j < n; j += k) { const e = hyp(l.x[j] - x, l.z[j] - z); if (e < d) { d = e; i = j } } if (d > 18) continue
      for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) { const e = hyp(l.x[j] - x, l.z[j] - z); if (e < d) { d = e; i = j } } if (d > 14 || (n - 1 - i) * l.ds < 6) continue; const w = d + (1 - (l.tx[i] * s + l.tz[i] * c)) * 4.5 - (o.lane === l ? 1.5 : 0); if (w < top) { top = w; best = l; bi = i } }
    if (!best) return false; const l = best, e = Math.min(l.x.length - 1, bi + Math.round(ahead / l.ds)); o.lane = l; o.s = bi * l.ds; o.x = l.x[e] + l.tz[e] * m.home; o.z = l.z[e] - l.tx[e] * m.home; o.a = Math.atan2(l.tx[bi], l.tz[bi]); o.off = (x - l.x[bi]) * l.tz[bi] - (z - l.z[bi]) * l.tx[bi]; return true
  }
  /** Takes back a vehicle that rolls at (x, z), exactly as it is there. False: the lane is too far off, goes another way, or somebody is there. */
  rejoin(m: Mover, x: number, z: number, a: number, v: number, l0: unknown) {
    const l = l0 as Lane, s = Math.sin(a), c = Math.cos(a), zf = m.car ? m.car.m.spec.zf : motor(m.jenis).roda.zf, fx = x + s * zf, fz = z + c * zf; if (!l || !this.net.lanes.includes(l)) return false; let d = 1e9, i = 0; for (let j = 0; j < l.x.length; j++) { const e = hyp(l.x[j] - fx, l.z[j] - fz); if (e < d) { d = e; i = j } }
    const S = i * l.ds, off = (fx - l.x[i]) * l.tz[i] - (fz - l.z[i]) * l.tx[i]; if (l.tx[i] * s + l.tz[i] * c < .86 || Math.abs(off) > (m.car ? 1.1 : 1.6) + Math.abs(m.home) || S > l.len - m.front - 2.5 || S < .5) return false
    for (const o of l.q) { const g = o.s - S; if (g > 0 ? g < o.back + m.front + .6 : -g < m.back + o.front + 1.2 + o.v * .9) return false } for (const z of l.zebra) if (S + m.front > z.s0 && S - m.back < z.s1) return false
    const j = this.astray.indexOf(m); if (j >= 0) this.astray.splice(j, 1); m.path = l; m.s = S; m.lat = off; m.fx = fx; m.fz = fz; m.rx = fx - s * m.wb; m.rz = fz - c * m.wb; m.heading = a; m.v = v; m.dodge = m.wait = m.block = m.stop = m.pause = m.jam = m.held = m.lean = 0; m.numb = 0; m.kept = false; m.past = null; m.next = null; m.self = false; l.q.push(m); if (!this.movers.includes(m)) this.movers.push(m); this.choose(m); return true
  }
  /** Taken away while nobody looks; `limit` sends it, or another one, back on the road from somewhere else. */
  shelve(m: Mover) { m.self = false; for (const L of [this.astray, this.movers]) { const j = L.indexOf(m); if (j >= 0) L.splice(j, 1) } m.g.visible = false; this.rest.push(m) }
  /** Gone for good: somebody keeps it. */
  lost(m: Mover) { const j = this.astray.indexOf(m); if (j >= 0) this.astray.splice(j, 1) }
  /** Everything that stands parked or was left somewhere, near a point. */ standing: ((x: number, z: number, r: number, into: At[]) => unknown) | null = null
  private w: Ground; private rest: Mover[] = []; private make: (car: boolean, jenis: string) => Mover
  /** How many there may be, from the settings; whoever lost their vehicle to the player is replaced too. `tend` brings and fetches them. */
  limit(cars: number, scooters: number) { this.cap[0] = cars; this.cap[1] = scooters }
  /** Would the player notice something that comes or goes here? */
  private seen(x: number, z: number, d: number) { return d < 330 && !!this.eyes && this.eyes.lately(x, z) }
  /** Is there room for a vehicle on this lane, at s? `free`: metres of the lane it keeps to itself. */
  private roomAt(m: { len: number; front: number; back: number }, l: Lane, s: number, free: number) {
    if (s < m.back + .5 || s > l.len - 6) return false; const q = at(l, s, Q), x = q.x, z = q.z; for (const o of l.q) { const g = o.s - s; if (g > 0 ? g < o.back + m.front + free : -g < m.back + o.front + free) return false }
    if (l.zebra.some(z => s > z.s0 - 12 && s < z.s1 + m.back + 1) || this.kids.some(o => hyp(o.x - x, o.z - z) < 14) || this.obstacles.some(o => Math.abs(o.x - x) < 6 && Math.abs(o.z - z) < 6 && hyp(o.x - x, o.z - z) < (o.r ?? .4) + 1.4)) return false; for (const o of onRoad) if (hyp(o.x - x, o.z - z) < 12) return false; for (const o of this.astray) if (hyp(o.g.position.x - x, o.g.position.z - z) < 12) return false; return true
  }
  private gaps: { b: Bit; w: number }[] = []; /** looks behind houses take time: this many more in this step */ private looks = 0
  /** Somewhere a vehicle is missing and may start: out of sight, or anywhere when the player has only just come here himself. */
  /** The street itself lies in full view: then somebody turns into it, out of a side street that does not. */
  private inlet(to: Lane, size: { len: number; front: number; back: number }, car: boolean) {
    const n = to.from, p = this.player; if ((this.fed.get(n) ?? -9) > this.t - 2.2 || !n.ins.length) return null; for (let i = 0; i < 2; i++) { const l = this.rng.pick(n.ins), next = l.outs.find(c => c.b === to); if (!next || l.ring || (car && !l.car) || l.len < size.len + 14 || queued(l)) continue; const s = this.rng.range(Math.max(size.back + 1, l.len - 48), l.len - size.front - 5), o = at(l, s, Q), x = o.x, z = o.z, d = hyp(x - p.x, z - p.z); if (d < 38 || !this.roomAt(size, l, s, 3)) continue; if (this.seen(x, z, d)) { if (this.looks <= 0) return null; this.looks--; if (!this.eyes!.covered(x, z, car ? 2.4 : 1.6)) continue } this.fed.set(n, this.t); return { l, s, next } } return null
  }
  private fed = new Map<Node, number>()
  private spot(size: { len: number; front: number; back: number }, car: boolean, flood: boolean): { l: Lane; s: number; /** where it is going to turn */ next?: Conn } | null {
    const r = this.rng, p = this.player, G = this.gaps; let sum = this.flow.gaps(G, this.t, flood), v = hyp(this.vel.x, this.vel.z); if (sum <= 0) return null; for (let i = 0; i < 7; i++) {
      let q = r.next() * sum, k = 0; while (k < G.length - 1 && (q -= G[k].w) > 0) k++; const b = G[k].b, l = b.l as unknown as Lane; if ((car && !l.car) || l.len < size.len + 7 || queued(l)) continue; const s = r.range(b.s0, b.s1), o = at(l, clamp(s, 0, l.len), Q), x = o.x, z = o.z, dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d < (flood ? 18 : 45)) continue
      if (v > 6 && d < 200 && !flood) { const f = (dx * this.vel.x + dz * this.vel.z) / (v * d), w = (o.tx * this.vel.x + o.tz * this.vel.z) / v; if (f < -.2 && w < v * .08) continue /* behind him and no quicker than he is: he would never see it */ }
      if (!this.roomAt(size, l, s, 9)) continue; if (!flood && this.seen(x, z, d)) { if (this.looks <= 0) continue; this.looks--; if (!this.eyes!.covered(x, z, car ? 2.4 : 1.6)) { b.no = this.t + .5; const q = this.inlet(l, size, car); if (q) return q; continue } } return { l, s }
    } return null
  }
  /** Onto a lane, already moving. */
  private put(m: Mover, l: Lane, s: number) {
    this.onFresh?.(m); this.letGo(m); m.kerb = m.kerbT = m.kerbW = 0; m.served = undefined; const i = m.path.q.indexOf(m); if (i >= 0) m.path.q.splice(i, 1); m.path = l; m.s = s; l.q.push(m); m.lat = l.road.kind === 'lane' || l.road.oneway ? 0 : m.home; m.dodge = m.wait = m.block = m.stop = m.pause = 0; m.v = Math.min(m.max, l.vmax, capAt(l, s)) * .8; m.seen = -9
    const q = at(m.path, m.s, Q); m.fx = q.x + q.tz * m.lat; m.fz = q.z - q.tx * m.lat; m.rx = m.fx - q.tx * m.wb; m.rz = m.fz - q.tz * m.wb; m.heading = Math.atan2(q.tx, q.tz); m.past = null; m.jam = m.held = 0; m.g.visible = true; if (!this.movers.includes(m)) this.movers.push(m); this.flow.add(l, 1); this.choose(m)
  }
  /** Gives up every junction it holds. */
  private letGo(m: Mover) { for (const n of this.net.nodes) n.held.delete(m); m.tail = undefined }
  /** Out of the traffic, unseen, until somebody is missing somewhere. */
  private fetch(m: Mover) { const M = this.movers, i = M.indexOf(m), q = m.path.q.indexOf(m); this.flow.add(laneOf(m), -1); if (i >= 0) M.splice(i, 1); if (q >= 0) m.path.q.splice(q, 1); this.letGo(m); m.g.visible = false; this.rest.push(m) }
  /** The same vehicle somewhere else, where it is of use and nobody sees it start. */
  private resite(m: Mover, flood = false) { const o = this.spot(m, !!m.car, flood); if (!o || (m.line && !m.line.on.has(o.l)) || !this.carOk(m, o.l) || !(bobot(m.jenis, this.tempat(o.l)) > 0)) return false; if (this.movers.includes(m)) this.flow.add(laneOf(m), -1); this.put(m, o.l, o.s); return true }
  /** How little it is needed where it is, and nobody would miss it. 0: leave it alone. */
  private idleness(m: Mover, stuck = false) {
    if (m.kept || m.rush) return 0; const p = this.player, d = hyp(m.fx - p.x, m.fz - p.z); if (d < 55) return 0; const l = laneOf(m), rel = this.flow.bitAt(l, isConn(m.path) ? 0 : m.s)?.rel ?? 0, over = -this.flow.need(l), w = stuck ? 9 : rel <= 0 ? 4 + d * .001 : over > .1 ? over * (1.25 - rel) : 0; if (w <= 0) return 0; if (stuck) return this.seen(m.fx, m.fz, d) && !this.eyes!.covered(m.fx, m.fz, 2.4) ? 0 : w; return d < 330 && (this.t - (m.seen ?? -9) < 5 || this.seen(m.fx, m.fz, d)) ? 0 : w
  }
  /** Who suits this road: grass and vegetables come from the fields, the angkot goes where people are. */
  private suits(m: Mover, b: Bit | undefined) {
    if (m.line && !(b && m.line.on.has(b.l))) return 0 /* a city van only fits where its line runs */; if (!b) return 1; const w = bobot(m.jenis, this.tempat(b.l as unknown as Lane)); if (!m.load) return w; return w * (b.shops + b.homes < 4 ? 4 : b.shops > 3 ? .3 : .9)
  }
  /** Sends vehicles where some are missing and fetches those that are of no use any more. */
  private tend(dt: number, flood: boolean) {
    if (!flood && (this.tendT -= dt) > 0) return; this.tendT = .1; const F = this.flow, M = this.movers, P = this.player, r = this.rng; if (P.x > 1e8) return; this.meets(); { let v = 0, n = 0; for (const m of M) if (m.pause <= 0 && hyp(m.fx - P.x, m.fz - P.z) < 420) { v += m.v; n++ } if (n > 12) this.ease += (clamp(v / n / 4.8, .6, 1) - this.ease) * .02; F.ease = this.ease } /* where they only stand in line fewer come after them */ F.look(this.t, P.x, P.z, this.vel.x, this.vel.z); F.thin(this.cap[0] + this.cap[1]); F.count(M, laneOf as never); for (const m of M) if (!this.eyes || this.eyes.framed(m.fx, m.fz)) m.seen = this.t
    if (flood) for (const m of [...M]) if (!m.kept) this.fetch(m)
    if (WAKTU.rusuh) for (const m of [...M]) if (m.car && !m.kept && !m.rush && tenang(m.jenis)) { const d = hyp(m.fx - P.x, m.fz - P.z); if (d > 30 && !this.seen(m.fx, m.fz, d)) this.fetch(m) } // the school kitchen and the village shop stay out of a police chase
    const most = (car: boolean) => { let best: Mover | null = null, top = 0; for (const m of M) if (!!m.car === car) { const w = this.idleness(m); if (w > top) { top = w; best = m } } return best }, had = (car: boolean) => { let n = 0; for (const L of [M, this.astray]) for (const m of L) if (!!m.car === car) n++; return n }
    const lost = M.find(m => !m.kept && (m.jam > 14 || m.wait > 22) && this.idleness(m, true) > 0); if (lost) this.fetch(lost) // a street that stays blocked never locks up the whole town
    if (!flood) this.gangs?.update(.1, P.x, P.z); this.looks = 6; const share = this.cap[0] / Math.max(1, this.cap[0] + this.cap[1]); for (let n = flood ? 260 : 5; n > 0; n--) {
      if (F.there > F.total + 2.5) { if (flood) break; const car = r.chance(share), m = most(car) ?? most(!car); if (m) this.fetch(m); break }
      const cars = M.reduce((s, m) => s + (m.car && (F.bitAt(laneOf(m), 0)?.rel ?? 0) > 0 ? 1 : 0), 0); let car = r.chance(clamp(share + (share * F.there - cars) * .12, .06, .9)), o = this.spot(car ? CAR : BIKE, car, flood); if (!o) continue; const goal = o.next?.b ?? o.l /* where somebody is missing */
      if (!car && o.l.car && F.there > F.total - .5 && F.need(goal) < 1) break; let left = o.next ? 0 : o.l.road.kind === 'main' ? r.int(0, 3) : o.l.road.kind === 'street' ? r.int(0, 2) : 0 // a few of them close together, and then nobody for a while: that is how a road runs
      for (let s = o.s; ; ) {
        const b = F.bitAt(o.l, s), room = (c: boolean) => had(c) < this.cap[c ? 0 : 1], fits = (m: Mover) => !m.car || (this.carOk(m, o!.l) && this.carOk(m, goal) && (m.len <= CAR.len + .4 || (o!.l.len > m.len + 7 && this.roomAt(m, o!.l, s, 3)))),
          look = (c: boolean, k?: string) => { let best: Mover | null = null, top = 0; for (const m of this.rest) if (!!m.car === c && (!k || m.jenis === k) && fits(m)) { const w = this.suits(m, b) * r.range(.5, 1.5); if (w > top) { top = w; best = m } } return best }
        /** The mix says which kind belongs here now: one that rests, a new one (it takes a moment to make: one at a time, and only so many), or whoever else fits. */
        let m: Mover | null = null; if (room(car)) { const k = (car ? pilihMobil : pilihMotor)(this.tempat(o.l), r.next()); m = look(car, k); if (!m && !flood && this.t > this.madeT && this.rest.length + M.length + this.astray.length < 170) { this.madeT = this.t + .3; const q = this.make(car, k); M.pop(); q.g.visible = false; if (fits(q) && this.suits(q, b) > 0) m = q; else this.rest.push(q) } m ??= look(car) }
        if (!m) { m = most(car); if (m && (F.need(goal) - F.need(laneOf(m)) < 1.1 || !fits(m) || !this.suits(m, b))) m = null /* it would be missed there as much as here */ } if (!m) { if (car === !!o.l.car || !o.l.car) break; car = !car; continue }
        const j = this.rest.indexOf(m); if (j >= 0) this.rest.splice(j, 1); else F.add(laneOf(m), -1); this.put(m, o.l, s); if (o.next) m.next = o.next; if (flood && b) b.got++; if (left-- <= 0 || F.need(o.l) < .6) break; car = o.l.car && r.chance(share * .8); const k = car ? CAR : BIKE, e = s - m.back - k.front - r.range(4, 13), q = at(o.l, Math.max(0, e), Q), x = q.x, z = q.z, d = hyp(x - P.x, z - P.z); if (d < (flood ? 18 : 45) || !this.roomAt(k, o.l, e, 3) || (!flood && this.seen(x, z, d) && !this.eyes!.covered(x, z, car ? 2.4 : 1.6))) break; s = e
      }
      if (F.there >= F.total - .3 && !flood) break
    }
  }
  /** Lorries and coaches stay on roads where they can turn and pass each other. */
  private besar: Set<unknown> | null = null
  private carOk = (m: Mover, l: Lane) => m.car ? l.car && (m.half < .94 && m.len < 5.6 || (this.besar ??= jalanBesar(this.net.lanes)).has(l)) : true
  private tempat(l: Lane): Tempat { const r = l.road as RoadLine & { district?: string; farm?: boolean }; return { jalan: l.ring ? 'main' : r.farm ? 'farm' : r.kind, daerah: r.district ?? 'Alun-Alun' /* the streets of the old plan are the middle of town */, dekat: dekatRapi(l, this.w.region?.names.places ?? []) } }
  private madeT = 0; private peek = 0
  /** Will the player come across a vehicle on his road in the next seconds? If not, the road further on wants one more: chance must not leave it empty for long. */
  private meets() {
    const F = this.flow, P = this.player, { x: a, z: b } = this.vel, v = hyp(a, b), M = this.movers, E = this.eyes; let t = 99, n = 0; F.thirst = 0; if (v < 3 || !F.road) return; for (let i = 0; E && i < 9 && M.length; i++) { const m = M[(this.peek = (this.peek + 1) % M.length)], d = hyp(m.fx - P.x, m.fz - P.z); if (d > 15 && d < 100 && laneOf(m).road.id === F.road && E.framed(m.fx, m.fz)) { F.sight += ((E.covered(m.fx, m.fz, .5) ? 0 : 1) - F.sight) * .05; break } }
    for (const m of M) { if (laneOf(m).road.id !== F.road) continue; const f = ((m.fx - P.x) * a + (m.fz - P.z) * b) / v; if (f <= 0) continue; if (f < 100) { n++; t = 0; continue } const k = v - ((Math.sin(m.heading) * a + Math.cos(m.heading) * b) / v) * m.v; if (k > .5) t = Math.min(t, (f - 90) / k) } F.thirst = clamp((t - 4) / 4); F.shown += (n * F.sight - F.shown) * .06
  }
  private choose(m: Mover) {
    const l = m.path as Lane, r = this.rng; let sum = 0, o = l.outs.filter(c => this.carOk(m, c.b)); if (!o.length) o = l.outs.filter(c => !m.car || c.b.car) /* better a narrow street than nowhere */; const on = m.line?.on.get(l); if (on && o.some(c => on.has(c.b))) o = o.filter(c => on.has(c.b)); else if (m.line && o.some(c => m.line!.on.has(c.b))) o = o.filter(c => m.line!.on.has(c.b)) /* back onto its line */; const p = this.player, w = o.map(c => { const e = c.b.x.length - 1, d0 = hyp(l.x[0] - p.x, l.z[0] - p.z), d1 = hyp(c.b.x[e] - p.x, c.b.z[e] - p.z), k = (c.b.ring ? .03 : this.flow.pull(c.b)) * (d1 < d0 ? 1.4 : 1) * (c.b.ring && l.ring ? .7 : 1) * (queued(c.b) ? .12 : 1) * (c.node.kind !== 'cross' ? 1 : Math.abs(c.turn) > 2.35 ? .12 /* hardly anybody turns right round into a side street */ : c.turn < -.6 ? .6 /* across the others: only who has to */ : Math.abs(c.turn) < .6 ? 1.7 : 1) * this.net.lure(c.b); sum += k; return k }); let q = r.next() * sum; m.next = null; for (let i = 0; i < o.length; i++) { m.next = o[i]; if ((q -= w[i]) <= 0) break }
  }
  /** Walk along the way ahead: d metres in front of the vehicle's front axle. */
  private ahead(m: Mover, d: number, o: Pt) { let s = m.s + d, P: Lane | Conn = m.path; if (s > P.len) { const c = isConn(P) ? null : m.next; if (c) { s -= P.len; P = c } if (isConn(P) && s > P.len) { s -= P.len; P = P.b } } return at(P, s, o) }
  /** Free distance to whoever drives in front, and their speed. */
  private lead: Mover | null = null; private stood = new WeakMap<object, number>(); private ease = 1
  private leader(m: Mover): [number, number] {
    let gap = 1e9, v = 0; this.lead = null; const see = (o: Mover, d: number) => { const g = d - o.back - m.front; if (o !== m && g < gap) { gap = g; v = o.v; this.lead = o } }, P = m.path
    for (const o of P.q) if (o !== m && (o.s > m.s || (o.s === m.s && this.movers.indexOf(o) > this.movers.indexOf(m)))) see(o, o.s - m.s)
    const c = isConn(P) ? P : m.next, base = isConn(P) ? -m.s : P.len - m.s; if (c) { if (!isConn(P)) for (const o of c.q) see(o, base + o.s); for (const k of c.a.outs) if (k !== c) for (const o of k.q) if (o.s - o.back < Math.min(k.fork + 1, k.len) && base + o.s > 0) see(o, base + o.s); for (const [k] of c.clash) if (k.b === c.b) for (const o of k.q) { const d = base + c.len - k.len + o.s; if (d > 0) see(o, d) } /* from another lane into the same one, a little ahead of us */ for (const o of c.b.q) see(o, base + c.len + o.s) } return [gap, v]
  }
  private roomOn(m: Mover, c: Conn) {
    let end = c.b.len + (c.b.ring ? 2 : 6), v = 9; for (const o of c.b.q) if (o.s - o.back < end) { end = o.s - o.back; v = o.v }
    if (c.b.ring && end > c.b.len) { let l = c.b, L = l.len; while (L < 9) { const k = l.outs.find(q => q.b.ring); if (!k) break; let e = k.len + k.b.len + 2; for (const o of k.q) if (o !== m) e = Math.min(e, o.s - o.back); for (const o of k.b.q) if (o !== m) e = Math.min(e, k.len + o.s - o.back); end = L + e; if (e < k.len + k.b.len) break; L += k.len + k.b.len; l = k.b } } /* short pieces of a small roundabout: look on past them */
    for (const [o, k] of c.node.held) if (o !== m && k.b === c.b && o.path !== c.b && this.into(o, k) <= k.len) end -= o.len + 1.4; return end + (c.b.ring ? 0 : Math.min(8, Math.max(0, v - 1.5) * 1.3)) > m.len + 1.1 }
  private rankOf(m: Mover, c: Conn) { return c.a.rank - (Math.abs(c.turn) > .5 && !c.a.ring ? .5 : 0) - (c.turn < -.5 ? .2 : 0) + (c.a.ring ? 1.5 : 0) /* who is on the roundabout goes first */ + (c.node.turn && twin(c.node.turn.l, c.a) && this.t - c.node.turn.t < TURN ? 20 : 0) + Math.floor(m.wait / 2.5) + (m.wait > 8 ? 30 : 0) /* long enough: now the others let this one go */ }
  /** How far somebody is along the way over a junction that he holds. */
  private into(o: Mover, k: Conn) { if (o.path === k) return o.s; const e = o.tail?.find(e => e.n === k.node); return e ? k.len + e.s : -1e9 }
  /** Can he go as soon as the others let him? Somebody who has waited long counts too when only the stream of the others fills his way out. */
  private due(o: Mover, c: Conn) { if (this.roomOn(o, c)) return true; if (o.wait < 8) return false; let s = 1e9, v = 9; for (const q of c.b.q) if (q.s < s) { s = q.s; v = q.v } return v > 1 }
  /** The roundabout has enough inside: nobody comes in, so nobody has to wait for them either. */
  private full(c: Conn, wait = 0) { return !c.a.ring && c.b.ring && this.net.ringLoad(c.b.road) >= (wait > 7 ? 1.4 : 1) }
  /** May this vehicle enter the junction? One crossing path at a time, room on the far side, and bigger roads first unless you have waited long. */
  private allowed(m: Mover, c: Conn, dist: number) {
    const n = c.node; if (n.kind === 'turn' && [...n.held.keys()].some(o => o !== m)) return false; for (const [o, k] of n.held) if (o !== m) { const z = k.clash.get(c); if (z === undefined) continue; if (k.b === c.b && o.v > 1.2 && this.into(o, k) <= k.len && c.len + dist - (o.path === k ? k.len - o.s : k.len + o.path.len - o.s) - o.back > 2.5) continue /* they go in ahead of us, and we close up behind them */; if (this.into(o, k) - o.back < z) return false } if (!this.roomOn(m, c)) return false; if (this.full(c, m.wait)) return false
    // whose turn is it, and which ways do they take: whoever has to let them by holds up nobody else meanwhile, so the far side goes along
    const T = n.turn && this.t - n.turn.t < TURN ? n.turn.l : null, go: Conn[] = []; if (T) for (const l of n.ins) if (twin(l, T)) for (const o of l.q) if (o.next && l.len - o.s - o.front < 14 && o.block < .4 && this.roomOn(o, o.next)) go.push(o.next)
    const mine = this.rankOf(m, c); for (const l of n.ins) { if (l === c.a) continue; const waits = T && !twin(l, T); for (const o of l.q) { if (!o.next || n.held.has(o) || !c.clash.has(o.next) || this.full(o.next, o.wait) || (waits && go.some(g => g.clash.has(o.next!)))) continue; const d = l.len - o.s - o.front; if (d > 26) continue; const r = this.rankOf(o, o.next); if (r < mine || (r === mine && (o.wait < m.wait - .1 || (o.wait <= m.wait + .1 /* one of the two is always a frame ahead: without this they give way to each other for ever */ && d >= dist)))) continue; if (o.v > .8 ? d / o.v < 2.7 : o.block < .4 && o.pause <= 0 && (this.due(o, o.next) || (o.next.b === c.b && o.wait > 5 && o.wait < 40 && o.wait > m.wait + 2) /* a car that has waited long gets the next gap: scooters do not fill it again and again */)) return false } } return true
  }
  /** HOOK player at the edge of the road (four places, marked TEPI): somebody who has been standing there a while is passed as closely as a parked car, inside the own half of the road without waiting for the others; and when there is no room for that, the two directions take turns. */
  private turnAt = { t: -99, a: 0 }; private get tepi() { return this.idle > 1.2 }
  private giveWay(m: Mover) { const G = this.turnAt, e = this.t - G.t; if (e > 10 || Math.cos(m.heading - G.a) > -.6) return 99; const dx = this.player.x - m.fx, dz = this.player.z - m.fz, f = dx * Math.sin(m.heading) + dz * Math.cos(m.heading) - m.front, d = Math.abs(dx * Math.cos(m.heading) - dz * Math.sin(m.heading)); return !this.tepi || d > 9 || f < 13 || f > 60 || f < 14 + (m.v * m.v) / 8 ? 99 : Math.sqrt(2 * 2.4 * Math.max(0, f - 15)) }
  update(dt: number, player: At) {
    this.t += dt; const M = this.movers, seen: At[] = [player, ...this.obstacles], vx = (player.x - this.player.x) / Math.max(dt, 1e-3), vz = (player.z - this.player.z) / Math.max(dt, 1e-3); const flood = hyp(player.x - this.player.x, player.z - this.player.z) > 45, soft = 1 - Math.exp(-dt * 2); this.player = { x: player.x, z: player.z }; if (flood) this.vel.x = this.vel.z = 0; else { this.vel.x += (vx - this.vel.x) * soft; this.vel.z += (vz - this.vel.z) * soft } this.tend(dt, flood); this.idle = hyp(vx, vz) < .2 ? this.idle + dt : 0
    // someone walking onto the road is seen a moment before they are in the way
    if (hyp(vx, vz) < 6 && !this.tepi) for (const t of [.6, 1.2]) seen.push({ x: player.x + vx * t, z: player.z + vz * t }); for (const o of onRoad) if (o.edge) seen.push({ x: o.x, z: o.z, r: .24, edge: true }); else { const still = hyp(o.vx, o.vz) < .15 ? (this.stood.get(o) ?? 0) + dt : 0; this.stood.set(o, still); if (still > 3) seen.push({ x: o.x, z: o.z, r: .3 }) /* somebody who stays standing there: round them */; else for (const t of [0, .6, 1.2]) seen.push({ x: o.x + o.vx * t, z: o.z + o.vz * t, soft: true, soon: t > 0 }) }
    this.net.feel(dt); for (const m of M) if (m.self) seen.push({ x: m.g.position.x, z: m.g.position.z, r: .6 }); for (const m of M) if (!m.self) this.think(m, dt, seen); for (const m of M) if (!m.self) this.move(m, dt)
    this.folk.begin(); for (const m of M) this.draw(m, dt); this.folk.end()
  }
  /** A vehicle with its siren on, see game/sirene.ts: everybody close by makes room. */ sirene: (At & { a: number }) | null = null
  /** Over to our own kerb and wait there until it is past. Whoever has no room there drives on. Gives the highest speed for now. */
  private yieldTo(m: Mover, S: At & { a: number }, dt: number) {
    const dx = m.fx - S.x, dz = m.fz - S.z, s = Math.sin(S.a), c = Math.cos(S.a), f = dx * s + dz * c, e = Math.abs(dx * c - dz * s), same = Math.cos(m.heading - S.a), P = m.path; if (f < -5 || f > 48 || e > 10 || Math.abs(same) < .6 || isConn(P) || P.ring || P.road.kind === 'lane') { m.kerb = 0; if (f < -5 || f > 60) m.kerbW = 0; return 99 } if ((m.kerbW ?? 0) > 9) return 99 // waited long enough for somebody who does not come
    if (!m.kerb && (m.kerbT = (m.kerbT ?? 0) - dt) <= 0) { m.kerbT = .35; m.kerb = [2, 1.6, 1.2, .9, .6].find(l => l > m.lat + .25 && this.free(m, l, m.front + 3)) ?? 0 } if (!m.kerb) return 99
    m.past = null; m.dodge = m.kerb; if (same > 0 && (m.kerb < 1.15 || e <= m.half + 1)) { m.rush = Math.max(m.rush ?? 0, .4); return 99 } // a narrow road, or right in front: keep left and hurry, standing still would only be in the way
    if (m.v < .3) m.kerbW = (m.kerbW ?? 0) + dt; return Math.abs(m.lat - m.kerb) < .3 && e > m.half + 1 ? (f < 34 ? 0 : 3) : same > 0 ? 2.6 : 2.2
  }
  private think(m: Mover, dt: number, seen: At[]) {
    const P = m.path, conn = isConn(P), onto = conn ? P.b : P, hot = m.rush ? 1.6 : 1, lim = Math.min(15, m.max * hot * (onto.ring ? .7 : onto.fast ?? 1), conn ? (P.a.ring && P.b.ring ? 5.5 : P.b.road.kind === 'lane' ? 3.4 : P.a.road.kind === 'main' && Math.abs(P.turn) < .35 ? 8.5 /* straight on along the main road */ : m.half < .94 ? 6.5 : 5.2) * (m.rush ? 1.25 : 1) : P.vmax * hot * (m.car ? 1 : 1.08)); let want = Math.min(lim, capAt(P, m.s)), hard = false, yields = false
    if (m.berat) { if ((m.hillT -= dt) < 0) { m.hillT = .6; m.hill = clamp((this.w.h(m.fx, m.fz) - this.w.h(m.rx, m.rz)) / m.wb, 0, .25) } want *= 1 - clamp(m.hill * 3.2 * m.berat, 0, .62) } // loaded and uphill: everybody behind it has time to look at the view
    // whoever drives in front
    let [gap, lv] = this.leader(m); const aside = this.aside(m); for (const o of this.movers) if (o !== m && (aside || this.aside(o))) { // or drifts across from the lane next door
      const dx = o.fx - m.fx, dz = o.fz - m.fz; if (dx * dx + dz * dz > 1000 || Math.cos(o.heading - m.heading) < .5) continue; const s = Math.sin(m.heading), c = Math.cos(m.heading), f = dx * s + dz * c, g = f - o.back - m.front; if (f > 0 && g > -.6 && g < gap && Math.abs(dx * c - dz * s) < m.half + o.half + .2) { gap = Math.max(g, .1); lv = o.v }
    }
    if (gap < 40) { const free = gap - (m.car ? 1.5 : 1.1) * m.mepet - m.v * .25 * m.mepet; want = Math.min(want, free <= 0 ? Math.max(0, lv - 1.2) * (gap > .4 ? 1 : 0) : Math.sqrt(lv * lv + 2 * 3 * free)); if (gap < .7) hard = true }
    // the junction ahead
    if (!conn) {
      const d = P.len - m.s - m.front - (P.to.kind === 'turn' ? 1.6 : 0), c = m.next; if (c) want = Math.min(want, Math.sqrt(c.cap[0] ** 2 + 2 * 2.4 * Math.max(0, P.len - m.s)))
      const stuck = m.v < .1 && m.block > 1.5 && !m.past; if (c && stuck) c.node.held.delete(m) // whoever cannot get to the junction leaves it to the others
      if (c && !c.node.held.has(m) && d < (m.v * m.v) / 5 + 7) { if (d < 9 && gap > d && !stuck && this.allowed(m, c, d)) { const n = c.node; if (n.kind === 'cross' && !(n.turn && twin(n.turn.l, c.a)) && (!n.turn || this.t - n.turn.t > TURN) && !n.ins.some(l => !twin(l, c.a) && l.q.some(o => o.wait > m.wait + 1 && o.next && c.clash.has(o.next) && o.block < .4 && this.due(o, o.next)))) n.turn = { l: c.a, t: this.t }; n.held.set(m, c); m.wait = 0 } else { want = Math.min(want, Math.sqrt(2 * 3 * Math.max(0, d - .35))); if (d < .35) hard = true; if (m.v < .5) { m.wait += dt; if (m.wait > 6 && !m.line && this.rng.chance(dt * .6) && !this.roomOn(m, c)) this.choose(m) /* that way is full: then another */ } } }
    }
    // never queue on a zebra crossing, and stop at the line when somebody is on it
    if (!conn) for (const z of P.zebra) { const d = z.s0 - m.s - m.front; if (d > -.2 && d < 30 && d > (m.v * m.v) / 13 - .3) { const q = at(P, (z.s0 + z.s1) / 2, Q), h = (z.s1 - z.s0) / 2 + .4; for (const o of onRoad) { const dx = o.x - q.x, dz = o.z - q.z, f = dx * q.tx + dz * q.tz, e = dx * q.tz - dz * q.tx, ve = o.vx * q.tz - o.vz * q.tx; if (Math.abs(f) < h && (Math.abs(e) < m.half + .9 || (e * ve < 0 && Math.abs(e) < 5))) { want = Math.min(want, Math.sqrt(2 * 3.2 * Math.max(0, d - .1))); if (d < 1) hard = yields = true; break } } } if (d > -.4 && d < 24 && lv < 1.5 && m.s + m.front + gap - (z.s1 + .2) < m.len + 1.2) want = Math.min(want, Math.sqrt(2 * 3 * Math.max(0, d - .1))) }
    // people and things on the way: look along the real path, not just straight ahead
    const alley = conn ? m.jam > 2.5 && (P.a.road.kind === 'lane' || P.b.road.kind === 'lane') /* the mouth of an alley: whoever walks there has stopped to let us by, so go */ : P.road.kind === 'lane'; let stop = 1e9, who: At | null = null, close = false, slim = false, crowd = false; const edge = m.held > (m.car ? 5 : 2); const reach = 7 + (m.v * m.v) / 6; for (const o of seen) {
      const dx = o.x - m.fx, dz = o.z - m.fz; if (dx * dx + dz * dz > (reach + 4) ** 2) continue; const parked = o !== seen[0] && !o.soft && !o.wreck && (o.top !== undefined || (o.r ?? 0) >= WIDE), hw = m.half + (o.r ?? .35) + (alley || o.edge ? .08 : parked ? .12 /* what stands parked stays where it is: slowly past it */ : o === seen[0] && this.tepi /* TEPI */ ? .16 : m.past && (o.r ?? 0) >= WIDE ? .15 : .45)
      if (o.soft && edge) { if (!o.soon) for (let d = 0; d < 4; d += .4) { const q = this.ahead(m, d, Q), l = hyp(o.x - q.x - q.tz * m.lat, o.z - q.z + q.tx * m.lat); if (l < m.half + .8) crowd = true; if (l < m.half + .2) { const f = Math.max(0, d - m.front); if (f < stop) { stop = f; who = o } break } } continue } /* so many people that waiting for a gap is no use: at a walking pace between them, and they step aside */
      for (let d = 0; d < reach; d += .8) { const q = this.ahead(m, d, Q), lx = o.x - q.x - q.tz * m.lat, lz = o.z - q.z + q.tx * m.lat; if (lx * lx + lz * lz < hw * hw) { const f = Math.max(0, d - m.front); if (f < stop) { stop = f; who = o } break } else if (alley && lx * lx + lz * lz < 1.7) close = true; else if ((parked || (o === seen[0] && this.tepi)) && lx * lx + lz * lz < (hw + .3) ** 2) slim = true }
    }
    if (!conn) for (const o of this.movers) if (o !== m && !isConn(o.path) && o.path.road === P.road && (m.car || o.car || o.lat < -.45 || m.past) && Math.cos(o.heading - m.heading) < -.2) { const dx = o.fx - m.fx, dz = o.fz - m.fz; if (dx * dx + dz * dz > 1600) continue; for (let d = 0; d < 34; d += 1) { const q = this.ahead(m, d, Q); if (hyp(o.fx - q.x - q.tz * m.lat, o.fz - q.z + q.tx * m.lat) < m.half + o.half + .4) { const keep = m.past ? d - m.front - 2 : o.past ? d - 19 : d / 2 - m.front - 1.5; want = Math.min(want, Math.sqrt(2 * 3 * Math.max(0, keep))); break } } }
    if (close) want = Math.min(want, 1.9); if (slim) want = Math.min(want, 3.6); if (crowd) want = Math.min(want, .9); const kid = this.careFor(m); if (kid < want) { want = kid; if (kid < m.v - .4) hard = true }
    if (who) { const keep = who.soft && edge ? .3 : .9; want = Math.min(want, stop < keep ? 0 : Math.sqrt(2 * 3.4 * (stop - keep))); if (stop < keep + .5) hard = true; if ((m.v < .6 && !who.soft) || alley || who.edge) m.block = Math.min(m.block + dt, 60) } else m.block = Math.max(0, m.block - dt * 2)
    // after a while go round someone who just stands there, if the other side is free; on the wide one-way road change lanes in good time
    if (who && (alley || !who.soft) && m.block > (alley || who.edge ? .15 : m.car ? (who.wreck ? 1.6 : who.top !== undefined ? .9 /* a parked scooter will not go away */ : who === seen[0] && this.tepi ? 1.2 /* TEPI */ : 5) : 1.4)) { const me = who === seen[0] && this.tepi; if (me && !conn && m.block > 4 && !m.past && this.t - this.turnAt.t > 19) this.turnAt = { t: this.t, a: m.heading }; const q = this.ahead(m, stop + m.front, Q), side = (who.x - q.x) * q.tz - (who.z - q.z) * q.tx, big = (who.r ?? 0) >= WIDE, w = who, on = (o: At) => o.x * q.tx + o.z * q.tz
      // a car somebody left there may be passed closer than a person, and it is only behind us when its far end is
      const end = big ? seen.reduce((a, o) => ((o.r ?? 0) >= WIDE && hyp(o.x - w.x, o.z - w.z) < 2.6 && on(o) > on(a) ? o : a), w) : w
      // all of it counts, not only the nearest corner: a car that stands askew needs more room at its far end
      const R = who.r ?? .35; let lo = side - R, hi = side + R; if (!who.soft) for (const o of seen) { const r = o.r ?? 0; if (o.soft || r < .25 || r >= WIDE !== big || hyp(o.x - w.x, o.z - w.z) > (big ? 2.6 : 1.3)) continue; const e = (o.x - q.x) * q.tz - (o.z - q.z) * q.tx; lo = Math.min(lo, e - r); hi = Math.max(hi, e + r) }
      find: for (const gap of alley ? [.16] : who.edge ? [.34, .16] : big || me ? [.55, .3, .2] : m.jam > 7 ? [.55, .35] : [.55]) { const need = m.half + gap, opt = [lo - need, hi + need].filter(o => Math.abs(o) < (!conn && P.road.oneway ? 6.2 /* the next lane goes our way */ : big || m.jam > 8 ? 3.6 : m.car ? 2.3 : 2.8) && (!m.past || o * m.dodge > 0 || Math.abs(m.lat) < .5 || stop > 1.6 || (!big && m.jam > 6 && m.jam % 16 > 12)) /* no changing sides halfway along a car, and past a small thing only now and then: whoever doubts all the time never gets by */).sort((a, b) => Math.abs(a) + (m.past && a * m.dodge < 0 ? 9 : 0) - Math.abs(b) - (m.past && b * m.dodge < 0 ? 9 : 0)); for (const o of opt) if (this.free(m, o, stop + m.front, (lo + hi) / 2, me, who.edge)) { m.dodge = o; m.past = { x: end.x, z: end.z }; m.pastT = 0; break find } } }
    // and back to our own side as soon as it is behind us
    else if (!who && m.past) { const dx = m.past.x - m.fx, dz = m.past.z - m.fz; m.pastT += dt; if (dx * Math.sin(m.heading) + dz * Math.cos(m.heading) < -m.wb - .5 || hyp(dx, dz) > 16 || m.pastT > 9) { m.past = null; m.block = 0 } }
    if (!m.past) m.dodge = 0; want = Math.min(want, this.giveWay(m)) /* TEPI */; if (this.sirene) want = Math.min(want, this.yieldTo(m, this.sirene, dt)); else m.kerb = 0
    // an angkot pulls over now and then to let people in and out
    if (m.name === 'angkot' && !conn && !m.car!.m.spec.bed) { if (m.rush) m.pause = 0; const S = m.line?.stops.get(P), at = S?.find(s => s >= m.s && s < m.s + Math.max(.5, m.v * m.v / 9 + m.v * dt * 2)); if (at !== undefined && m.pause <= 0 && m.served !== at && m.v > .5 && P.rank >= 3) { m.served = at; m.pause = this.rng.range(3, 5.5); m.busAt = this.rng.range(28, 70) } if (m.pause > 0) { m.pause -= dt; want = 0 } else if ((m.busAt -= dt) < 0 && P.rank >= 3 && !P.ring && m.s > 16 && P.len - m.s > 24) { m.pause = this.rng.range(2.5, 4.5); m.busAt = this.rng.range(28, 70) } }
    if (m.rush) m.rush = Math.max(0, m.rush - dt); if (m.kept) { want = 0; hard = m.v > 2 } if (m.numb) { m.numb = Math.max(0, m.numb - dt); if (kid >= m.v && !yields) { want = Math.max(want, m.v); hard = false } }
    m.stop = hard ? 1 : 0; m.v = Math.max(0, m.v + clamp(want - m.v, -(hard ? 11 : 6.5) * dt, m.gas * (m.rush ? 1.9 : 1) * dt)); if (want < .05 && m.v < .12) m.v = 0
    // something ahead has been standing for a while on the wide one-way road: take the lane next to it in good time
    m.held = m.v > 1.5 ? 0 : crowd ? Math.max(m.held, 6) : m.v < .3 && (yields || who?.soft) && gap > 3 ? m.held + dt : Math.max(0, m.held - dt * 3)
    m.jam = m.v < .3 && (who || kid < .5 || m.pause > 0 || (gap < 4 && this.lead && this.lead.jam > .5)) ? m.jam + dt : 0; if (!conn && P.road.oneway && !P.ring && m.v > 1 && ((this.lead && this.lead.jam > 1.5 && gap > 6 && gap < 32) || (who && !who.soft && this.idle > 2 && stop > 5)) && this.rng.chance(dt * 5)) this.sidelane(m, P)
  }
  /** How fast this vehicle may go because of children near its way, now and in the next second: it looks along the real path, brakes early and creeps past. */
  private careFor(m: Mover) {
    let most = 99; const L = 9 + (m.v * m.v) / 7; for (const k of this.kids) {
      const dx = k.x - m.fx, dz = k.z - m.fz; if (dx * dx + dz * dz > (L + 4) ** 2) continue; const vx = Math.sin(k.p.heading) * k.v, vz = Math.cos(k.p.heading) * k.v
      for (let t = 0; t < 1.3; t += .6) for (let d = 0; d < L; d += .9) { const q = this.ahead(m, d, Q), lx = k.x + vx * t - q.x - q.tz * m.lat, lz = k.z + vz * t - q.z + q.tx * m.lat; if (Math.abs(lx * q.tx + lz * q.tz) > .8) continue; const off = Math.abs(lx * q.tz - lz * q.tx) - m.half; if (off > 1.1) break; const f = d - m.front - 1.2; most = Math.min(most, Math.sqrt(9 * Math.max(0, f)) + (off > .7 ? 2.2 : off > ARM + .05 || f < -1.2 ? 1 : 0)); break }
    } return most
  }
  private gap(m: Mover, on: number) { const s = Math.sin(m.heading), c = Math.cos(m.heading), k = (m.front - m.back) / 2 + on; return gapTo(this.kids, m.fx + s * k, m.fz + c * k, m.heading, m.half, (m.front + m.back) / 2) }
  private aside = (m: Mover) => Math.abs(m.lat - m.home) > .7 && !(isConn(m.path) ? m.path.a.ring || m.path.b.ring : m.path.ring || m.path.road.kind === 'lane')
  /** Moves over to a free lane beside this one. The path changes at once, the vehicle itself drifts across. */
  private sidelane(m: Mover, P: Lane) {
    if (P.len - m.s < 9 || (m.next && m.next.node.held.has(m))) return; const q = at(P, m.s, Q), x = q.x, z = q.z, tx = q.tx, tz = q.tz
    for (const l of this.net.lanes) {
      if (l === P || l.road !== P.road || l.dir !== P.dir || l.from !== P.from || l.to !== P.to || !this.carOk(m, l)) continue; const n = near(l.x.map((a, i): P2 => [a, l.z[i]]), x, z), off = (n.x - x) * tz - (n.z - z) * tx; if (n.d > 4 || l.len - n.s < 6) continue
      if (this.movers.some(o => { if (o === m) return false; const dx = o.fx - n.x, dz = o.fz - n.z, f = dx * tx + dz * tz, e = Math.abs(dx * tz - dz * tx); return e < o.half + m.half + .5 && f < 11 && f > -m.len - 4 - o.v * 2.2 })) continue
      const j = P.q.indexOf(m); if (j >= 0) P.q.splice(j, 1); m.path = l; m.s = n.s; m.lat -= off; l.q.push(m); m.past = null; m.dodge = m.block = m.wait = m.jam = 0; this.choose(m); return
    }
  }
  /** Is there room for the vehicle at a sideways shift, for the next stretch? On our own kerb side oncoming traffic does not matter; on their side they go first, unless they are stuck behind the same thing and have waited less. */
  private free(m: Mover, lat: number, d: number, side = 0, me = false, /** only a hand's breadth out of our own line: two cars still pass each other */ slight = false) {
    if (this.standing) { BODIES.length = 0; this.standing(m.fx, m.fz, d + 10, BODIES); for (let s = 0; s < d + 7; s += 1.5) { const q = this.ahead(m, s, Q), x = q.x + q.tz * lat, z = q.z - q.tx * lat; for (const o of BODIES) if (hyp(o.x - x, o.z - z) < m.half + (o.r ?? .35) + .08 && ((o.x - q.x) * q.tz - (o.z - q.z) * q.tx - lat) * (lat - side) > 0) return false } } // never out of one row into the next: a parked car on the far side is in the way too
    const calm = (o: Mover) => m.jam > 3.5 && o.v < .3 && !m.car && !o.car && o.past === null /* two scooters that wait for each other in an alley: whoever has waited long enough squeezes past */; const own = lat > m.lat || (me && !isConn(m.path) && !m.path.road.oneway && lat > m.half + .1 - Math.min(m.path.road.w / 4, 2.4)) /* TEPI: still in our half */, M = this.movers, mine = (o: Mover) => slight || (own && !(o.past && o.dodge < 0)), turn = (o: Mover, f: number) => o.v < .1 && f > d + m.len + 9 && (o.wait > 1 || (me && this.giveWay(o) < 1) /* TEPI */ /* at a stop line, the junction is between us */ || o.block > 1 && (m.block > o.block + .05 || (Math.abs(m.block - o.block) <= .05 && M.indexOf(m) < M.indexOf(o))))
    for (let s = 0; s < d + 7; s += 1.5) { const q = this.ahead(m, s, Q), x = q.x + q.tz * lat, z = q.z - q.tx * lat; if (this.w.road(x, z).d > -m.half - .05 || this.w.collide({ x, z }, m.half)) return false; for (const o of M) if (o !== m && hyp(o.fx - x, o.fz - z) < m.half + (calm(o) ? o.half + .12 : mine(o) ? o.half + .35 : 2) && Math.cos(o.heading - m.heading) < .3) return false }
    for (const o of M) if (o !== m) { const dx = o.fx - m.fx, dz = o.fz - m.fz, f = dx * Math.sin(m.heading) + dz * Math.cos(m.heading); const same = Math.cos(o.heading - m.heading), l = dx * Math.cos(m.heading) - dz * Math.sin(m.heading), e = Math.abs(l - (lat - m.lat)); if (same < 0 && f > -2 && (mine(o) || calm(o) ? f < (calm(o) ? 6 : 16) && e < m.half + o.half + (calm(o) ? .12 : .35) : !turn(o, f) && (f < 16 && e < 2.4 || (hyp(dx, dz) < (m.car ? lerp(48, 25, smooth(4, 10, m.block)) - 5 * smooth(9, 13, m.block) /* they brake for somebody who is already going round, and after a while people count on that */ : 26) && !isConn(o.path) && !isConn(m.path) && o.path.road === m.path.road)))) return false; if (same > 0 && f > -6 - o.v * 2 && f < 8 && e < m.half + o.half + .12 && o.path !== m.path && !(f < -m.back && (Math.abs(l) < 1 || (o.v < .15 && f + o.front < -m.back - .3))) /* whoever follows us, or stands behind us waiting, stays there */) return false } return true
  }
  private move(m: Mover, dt: number) {
    const near = this.kids.length ? this.gap(m, 0) : 9; if (near < 2 && m.v > 0) { const g = this.gap(m, m.v * dt); if (g < ARM && g < near - 1e-4) { if (m.v > 1) this.saves++; m.v = 0; if (m.car) m.car.speed = 0; return } }
    m.s += m.v * dt; let P = m.path
    if (m.s >= P.len) {
      const go = (n: Lane | Conn) => { P.q.splice(P.q.indexOf(m), 1); m.s -= P.len; m.path = P = n; n.q.push(m) }
      if (isConn(P)) { (m.tail ??= []).push({ n: P.node, s: m.s - P.len - m.v * dt }); go(P.b); this.choose(m) } else if (m.next) go(m.next); else { if (this.seen(m.fx, m.fz, hyp(m.fx - this.player.x, m.fz - this.player.z)) || !this.resite(m)) { m.s = P.len; m.v = 0; m.wait += dt } return } // edge of town: drive in again somewhere else
    }
    if (m.tail?.length) { for (const e of m.tail) if ((e.s += m.v * dt) > m.back - .2) e.n.held.delete(m); if (m.tail.some(e => e.s > m.back - .2)) m.tail = m.tail.filter(e => e.s <= m.back - .2) }
    const slim = isConn(P) || P.ring ? .5 : P.road.kind === 'lane' || !P.car ? .1 : 1, home = (!isConn(P) && P.road.oneway ? clamp(m.home, -.3, .1) : m.home * slim) + (m.car && m.half >= .94 ? ancang(m.half, P, m.s, isConn(P) ? null : m.next) : 0); const to = near < ARM + .15 ? 0 : (m.dodge || home) - m.lat, sg = Math.sign(to); if (Math.abs(to) < .25 || !this.movers.some(o => { if (o === m) return false; const dx = o.fx - m.fx, dz = o.fz - m.fz; if (dx * dx + dz * dz > 80) return false; const s = Math.sin(m.heading), c = Math.cos(m.heading), f = dx * s + dz * c, e = (dx * c - dz * s) * sg; return e > 0 && e < m.half + o.half + .3 && f > -m.back - o.front - .4 && f < m.front + o.back + .4 })) m.lat += clamp(to * 1.8, -1, 1) * Math.min(1, dt * (m.dodge ? .5 : .15) + dt * m.v * .2); if (m.pause > 0 && m.v > .2) m.lat += .35 * dt
    const q = at(P, m.s, Q); m.fx = q.x + q.tz * m.lat; m.fz = q.z - q.tx * m.lat; const dx = m.fx - m.rx, dz = m.fz - m.rz, l = hyp(dx, dz) || 1; m.rx = m.fx - (dx / l) * m.wb; m.rz = m.fz - (dz / l) * m.wb
    const a = Math.atan2(dx, dz), turn = wrap(a - m.heading); m.heading = a; if (m.car) { m.car.heading = a; m.car.speed = m.v; m.car.st = lerp(m.car.st, clamp(wrap(Math.atan2(q.tx, q.tz) - a), -.6, .6), Math.min(1, dt * 8)) } else m.lean = lerp(m.lean, clamp(-Math.atan((m.v * turn) / Math.max(dt, 1e-3) / 9.8) * .9, -.42, .42), Math.min(1, dt * 6))
  }
  /** Road surface: the exact one near the player, the plain ground further off. */
  private close = false; private y = (x: number, z: number) => this.close && this.w.floor ? this.w.floor(x, z) : this.w.h(x, z) + (this.w.lift?.(x, z, .1) ?? .1)
  private draw(m: Mover, dt: number) {
    const D = m.car ? null : motor(m.jenis), zf = m.car ? m.car.m.spec.zf : D!.roda.zf, s = Math.sin(m.heading), c = Math.cos(m.heading), x = m.fx - s * zf, z = m.fz - c * zf, d = hyp(x - this.player.x, z - this.player.z), far = d > (m.far ? 88 : 95); this.close = d < 60
    if (m.car) m.car.pose(x, z, this.y, dt); else { const yf = this.y(m.fx, m.fz), yr = this.y(m.rx, m.rz); m.g.position.set(x, lerp(yr, yf, -D!.roda.zr / m.wb), z); m.g.rotation.set(-Math.atan2(yf - yr, m.wb), m.heading, m.lean, 'YXZ'); for (const w of m.wheels) w.rotation.x += (m.v * dt) / (D!.roda.R * w.scale.y) }
    if (far !== m.far) { m.far = far; for (const o of m.detail) o.visible = !far } if (!far && m.rider) (m.rider as Cast).dressed(); if (!far && m.belakang) (m.belakang as Cast).dressed(); if (far) { m.g.updateMatrix(); if (m.look) this.folk.add(m.g.matrix, m.look, true, D!.duduk.y - .93 * m.look.height, D!.duduk.z); if (m.belakang) { const l = m.belakang.look, b = D!.bonceng!; this.folk.add(m.g.matrix, l, true, b.y - .93 * l.height, b.z) } }
  }
}
/** Both hands on the grips: bends shoulder and elbow so the wrist reaches the handlebar. */
function hold(g: THREE.Object3D, p: Person, [gx, gy, gz]: readonly [number, number, number]) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), at = (o: THREE.Object3D) => o.getWorldPosition(v3()).applyMatrix4(inv), qw = new THREE.Quaternion(), aim = (b: THREE.Object3D, d: V3, fwd: V3) => { const y = d.clone().negate().normalize(), x = v3().crossVectors(y, fwd).normalize(), z = v3().crossVectors(x, y), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); b.parent!.getWorldQuaternion(qw); b.quaternion.copy(qw.invert().multiply(q)); b.updateMatrixWorld(true) }
  for (const [i, s] of [[5, 1], [8, -1]]) { const [sh, el, ha] = [p.bones[i], p.bones[i + 1], p.bones[i + 2]]; if (!ha) return; const S = at(sh), k = p.g.scale.x, a = el.position.length() * k, c = ha.position.length() * k, T = v3(s * gx, gy + .035, gz - .075), D = T.clone().sub(S), d = Math.min(D.length(), (a + c) * .995), u = D.normalize(), t = (a * a - c * c + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, a * a - t * t)), pole = v3(s * .55, -1, -.25); pole.addScaledVector(u, -pole.dot(u)).normalize(); const E = S.clone().addScaledVector(u, t).addScaledVector(pole, hgt), F = v3(0, 0, 1); aim(sh, E.clone().sub(S), F); aim(el, S.clone().addScaledVector(u, d).sub(E), v3(0, 1, .2)); aim(ha, v3(-s * .05, -.35, 1), v3(0, 1, .3)) }
}
/** Let the engine skip people who are off screen. */
function cull(p: Person) { p.g.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.frustumCulled = true; m.boundingSphere = new THREE.Sphere(v3(0, .9, 0), 1.35) } }) }

/** Distant people: simple figures in the right clothes colours, five draw calls for everybody together. */
class Folk {
  private m: Record<'stand' | 'ride' | 'shirt' | 'face' | 'cover', THREE.InstancedMesh>; private c = new THREE.Color(); private q = new THREE.Matrix4(); private o = new THREE.Matrix4()
  constructor(scene: THREE.Scene, n: number) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), W = new THREE.Color('#fff'), shoe = new THREE.Color('#555'), X = v3(1, 0, 0), rg = (y: number, z: number, rx: number, rz: number, k = 8) => Array.from({ length: k }, (_, i) => { const a = ((i + .5) / k) * TAU; return v3(Math.cos(a) * rx, y, z - Math.sin(a) * rz) }), mk = (f: (s: Shell) => void) => { const s = new Shell(); s.part(60); f(s); const m = new THREE.InstancedMesh(s.build(1, 1, 1).trim!.geo(), mat, n); m.count = 0; m.frustumCulled = false; m.setColorAt(0, W); scene.add(m); return m }
    const leg = (s: Shell, a: V3, k: V3, f: V3) => { s.tube(a, k, .088, .062, 'trim', W, 6); s.tube(k, f, .062, .045, 'trim', W, 6); s.block(f.clone().add(v3(0, -.03, .05)), X, v3(0, 1, 0), .085, .07, .24, 'trim', shoe) }
    this.m = {
      stand: mk(s => { leg(s, v3(.09, .93, 0), v3(.095, .5, .1), v3(.1, .08, .12)); leg(s, v3(-.09, .93, 0), v3(-.095, .49, -.02), v3(-.1, .1, -.22)) }), ride: mk(s => { for (const x of [1, -1]) leg(s, v3(x * .09, .93, 0), v3(x * .16, .85, .4), v3(x * .15, .47, .45)) }),
      shirt: mk(s => { s.loft([rg(.88, 0, .16, .115), rg(1.1, 0, .14, .105), rg(1.34, 0, .18, .11), rg(1.44, -.01, .07, .06)], 'trim', W); for (const x of [1, -1]) { s.tube(v3(x * .19, 1.37, 0), v3(x * .23, 1.1, .02), .05, .04, 'trim', W, 5); s.tube(v3(x * .23, 1.1, .02), v3(x * .22, .9, .14), .04, .03, 'trim', W, 5) } }),
      face: mk(s => s.loft([rg(1.42, 0, .045, .045), rg(1.5, .01, .05, .055), rg(1.54, .02, .072, .085), rg(1.64, .025, .078, .092), rg(1.68, .02, .06, .07)], 'trim', W)), cover: mk(s => s.loft([rg(1.5, -.03, .05, .05), rg(1.56, -.028, .085, .08), rg(1.66, -.015, .092, .1), rg(1.725, 0, .07, .085), rg(1.75, 0, .025, .03)], 'trim', W)),
    }
  }
  begin() { for (const k in this.m) this.m[k as 'face'].count = 0 }
  add(g: THREE.Matrix4, l: Look, ride: boolean, y = 0, z = 0) { const h = l.height; this.q.multiplyMatrices(g, this.o.makeScale(h, h, h).setPosition(0, y, z)); for (const [k, c] of [[ride ? 'ride' : 'stand', l.bottom], ['shirt', l.top], ['face', l.skin], ['cover', l.head === 'hijab' ? l.hijab : l.hair]] as const) { const m = this.m[k], i = m.count++; m.setMatrixAt(i, this.q); m.setColorAt(i, this.c.set(c)) } }
  end() { for (const k in this.m) { const m = this.m[k as 'face']; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } } }
}

// ------------------------------------------------------------------ people on foot
/** A pavement or alley as a walking line. `open` tells per metre which of the side offsets are free of poles, stalls and walls. */
type Way = { p: P2[]; len: number; ds: number; w: number; loop: boolean; lane: boolean; offs: number[]; open: Uint8Array; ports: Port[]; /** what draws people here, and the part of it that comes from shops */ pull: number[]; shop?: number[]; /** metres to the edge of the road for every point, negative on the asphalt: beside a road without a pavement, and where a path runs over the mouth of a side street */ tar?: number[] }
type Port = { s: number; to: Way; ts: number; a: P2; b: P2; road: boolean }
type Leg = { x: number; z: number; cross?: { a: P2; b: P2 }; speed?: number }
export type Walker = { p: Person; x: number; z: number; vx: number; vz: number; pace: number; v: number; role: 'street' | 'plaza' | 'square' | 'sit' | 'rest'; /** the place where they rest, see region/rest.ts */ at?: Place | null; way: Way | null; s: number; dir: 1 | -1; lat: number; side: number; legs: Leg[]; after: (() => void) | null; t: number; hold: number; face: number | null; far: boolean; back: number; hurry: number; y: number; stuck: number; /** put away by `limit` */ gone?: boolean; /** HOOK region/pembeli.ts: has something to do at a stall, so `limit` and region/walks.ts leave them alone */ busy?: boolean; /** walks with this one, and where beside them: metres to the left, metres behind */ lead?: Walker; off?: P2; /** the others, when they walk in front */ party?: Party; /** in somebody else's hands for a while, see town.ts */ away?: boolean; trail?: number[]; /** time spent bumping into things */ lost?: number; /** time their body still has to catch up with */ late?: number; /** on the outermost edge of the asphalt or right beside it, see `At` */ edge?: boolean; /** between an alley and the next path */ slip?: boolean; /** comes from a deck or a terrace of a landmark: its floor holds nobody back */ up?: boolean }
/** The pieces of a line that lie inside the old town: the rest is laid by region/walks.ts. */
const townOnly = (p: P2[]) => { const o: P2[][] = []; let run: P2[] = []; for (const q of p) if (inTown(q[0], q[1])) run.push(q); else { if (run.length > 1) o.push(run); run = [] } if (run.length > 1) o.push(run); return o }
/** Homes, shops and stalls near a place of the old town, the same measure as in region/walks.ts: how much there is to go out for. */
const drawOf = (w: Ground) => { const q = w as unknown as { homes?: At[]; fronts?: { a: P2; b: P2 }[] }, homes = q.homes ?? [], shops: At[] = [...(q.fronts ?? []).map(f => ({ x: (f.a[0] + f.b[0]) / 2, z: (f.a[1] + f.b[1]) / 2 })), ...w.carts], sum = (L: At[], k: number, x: number, z: number) => { let s = 0; for (const o of L) { const d = Math.max(Math.abs(o.x - x), Math.abs(o.z - z)); if (d < 24) s += k * (1 - d / 24) } return s }; return (x: number, z: number) => { const shop = Math.min(2.4, sum(shops, .55, x, z)); return { shop, all: .12 + shop + Math.min(1.2, sum(homes, .1, x, z)) } } }

/** What the crowd asks of ramai.ts and rest.ts. */
type Guide = { room: number; top: number; place(q: Walker): boolean; hid(q: Walker): boolean }
type Calm = { frame(start: boolean): void; pose(q: Walker, dt: number, d: number, frame: number): void; leave(q: Walker): void }
/** People who are out together. Off = everybody is on their own for now, because it is too late for a family or a tour. */
type Party = { kind: 'keluarga' | 'pasangan' | 'rombongan' | 'biksu'; of: Walker[]; on: boolean; wait: number }
const BESIDE: Record<Party['kind'], P2[]> = { pasangan: [[.58, .05]], keluarga: [[-.62, .12], [.55, .3]], rombongan: [[.66, .5], [-.5, 1.15], [.35, 1.9]], /* one behind the other */ biksu: [[0, 1.35], [0, 2.7]] }
export class Crowd {
  walkers: Walker[] = []; /** footpaths outside the old town that are laid: see region/walks.ts */ here: Way[] | null = null; /** says who is needed where: game/ramai.ts */ guide: Guide | null = null; /** people who are not on their way: region/rest.ts */ calm: Calm | null = null; /** the middle of what the square and the plaza draw */ readonly heart: At = { x: (SQUARE.north.x + SQUARE.south.x) / 2, z: (SQUARE.north.z + SQUARE.south.z) / 2 }; /** out of the player's sight */ hidden: ((x: number, z: number) => boolean) | null = null
  private w: Ground; ways: Way[] = []; private folk: Folk; private player: At = { x: 1e9, z: 0 }; private yard: Yard; private frame = 0
  constructor(world: object, scene: THREE.Scene, private rng: Rng, count = 60) {
    onRoad.clear(); this.w = world as Ground; this.lines(); this.yard = new Yard(this.w); this.folk = new Folk(scene, count + 24); this.scene = scene; const r = rng
    const add = (role: Walker['role'], x: number, z: number) => { const look = casting.walker(x, z, this.close(x, z), role === 'square'), p = new Cast(look), q: Walker = { p, x: 0, z: 0, vx: 0, vz: 0, pace: r.range(.95, 1.45) * (look.age > .8 ? .75 : 1), v: 0, role, way: null, s: 0, dir: 1, lat: 0, side: r.range(-.2, .8), legs: [], after: null, t: 0, hold: 0, face: null, far: false, back: 0, hurry: 0, y: 0, stuck: 0 }; cull(p); scene.add(p.g); this.walkers.push(q); return q }
    for (const s of this.yard.seats(this.rng, 13, scene)) { const q = add('sit', s.x, s.z); q.x = s.x; q.z = s.z; q.p.heading = s.a; q.y = s.y; q.face = s.mat ? 1 : 0 }
    for (let i = 0; i < 10 && this.yard.ok; i++) { const c = this.yard.any(r), q = add('square', c[0], c[1]); q.x = c[0]; q.z = c[1]; q.t = r.range(0, 6) }
    for (let i = 0; i < 9 && this.yard.ok && this.walkers.length < count; i++) { const q = add('plaza', SQUARE.north.x, SQUARE.north.z); this.trip(q, i / 9) }
    for (const [kind, role] of [['keluarga', 'plaza'], ['pasangan', 'plaza'], ['keluarga', 'street'], ['rombongan', 'street'], ['pasangan', 'street'], ['keluarga', 'street'], ['biksu', 'street']] as const) { const n = BESIDE[kind].length + 1; if (this.walkers.length + n > count) break; const lead = role === 'plaza' ? this.walkers.find(q => q.role === 'plaza' && !this.parties.some(g => g.of.includes(q))) : undefined, of = [lead ?? add('street', -100, -45)]; if (!lead) this.drop(of[0], 0); for (let i = 1; i < n; i++) of.push(add('street', -100, -45)); const g: Party = { kind, of, on: false, wait: 0 }; for (const q of of.slice(1)) this.drop(q, 0); this.parties.push(g); if (casting.about(kind)) this.form(g) }
    while (this.walkers.length < count) { const q = add('street', -100, -45); if (this.drop(q, 0)) this.recast(q); else { q.p.g.removeFromParent(); this.walkers.pop(); break } }
    for (const q of this.walkers) { q.p.g.rotation.y = q.p.heading; this.show(q, 0) }
  }
  private rest: Walker[] = []; private scene: THREE.Scene; private parties: Party[] = []
  /** They meet, and from now on walk together. */
  /** A vehicle is right beside this one: nobody may turn into a child here, not even unseen. */
  tight(q: At) { return drivers.some(m => hyp(m.fx - q.x, m.fz - q.z) < 5) }
  private form(g: Party) { if (this.tight(g.of[0])) return; const L = g.of[0], k = casting.party(g.kind); for (const q of g.of) if (q.role === 'rest') { this.calm?.leave(q); q.role = 'street'; q.way = null } if (L.role === 'street' && !L.way && !L.legs.length) this.drop(L, 84); g.on = true; g.wait = 0; L.party = g; L.trail = []; g.of.forEach((q, i) => { this.dress(q, k[i]); if (!i) return; q.lead = L; q.off = BESIDE[g.kind][i - 1]; q.way = null; q.legs = []; q.after = null; q.hold = q.t = 0; q.role = 'street'; q.x = L.x; q.z = L.z; q.lat = 0; onRoad.delete(q) }) }
  /** Home time: everybody is somebody else again and goes their own way. */
  private part(g: Party) { g.on = false; g.of.forEach((q, i) => { q.party = q.lead = q.off = q.trail = undefined; if (i) this.drop(q, 84); this.recast(q) }) }
  /** Nobody would notice if they were somebody else now: far away, or behind the camera for a while. */
  private hid(q: Walker) { if (this.guide) return this.guide.hid(q); const d = hyp(q.x - this.player.x, q.z - this.player.z); return d > 84 || (d > 26 && (q.p as Cast).unseen > 1500) }
  private inParties() { let n = 0; for (const g of this.parties) if (g.on) n += g.of.length; return n }
  private meet() {
    for (const g of this.parties) if (g.on && g.of[0].away) { if ((g.wait += 1.6) > 40 && g.of.every(q => q.away || this.hid(q))) { this.parties.splice(this.parties.indexOf(g), 1); g.of = g.of.filter(q => { if (q.away) q.party = q.lead = q.off = q.trail = undefined; return !q.away }); this.part(g); break } } // the one in front does not come back
    for (const g of this.parties) if (g.on !== (casting.about(g.kind) && (g.on || !this.guide || this.inParties() + g.of.length < this.guide.room * .34)) && g.of.every(q => !q.away && !q.gone && this.hid(q))) g.on ? this.part(g) : this.form(g)
  }
  /** Crossing a road, not only walking along its edge. */
  private over(q: Walker) { return onRoad.has(q) && !q.edge }
  /** One step of somebody who goes along: to their place beside or behind the one in front, in single file where it is narrow. */
  private tag(q: Walker, dt: number, d: number) {
    const L = q.lead!, T = (L.trail ??= []), x0 = q.x, z0 = q.z, a = L.p.heading, n = T.length; let [side, back] = q.off!, bx = L.x, bz = L.z; let left = q.lat < .5 ? Math.max(back, .7) + (q.off![1] > .2 || q.off![0] < 0 ? .5 : 0) : back
    for (let i = n - 2; i >= 0 && left > 0; i -= 2) { const l = hyp(T[i] - bx, T[i + 1] - bz); if (l > left) { bx += ((T[i] - bx) / l) * left; bz += ((T[i + 1] - bz) / l) * left; left = 0 } else { bx = T[i]; bz = T[i + 1]; left -= l } }
    const sx = bx + Math.cos(a) * side, sz = bz - Math.sin(a) * side; if (d < 80 && (this.frame + q.p.look.seed) % 5 === 0 || q.t === 0) { q.t = 1; q.dir = (this.over(L) || this.w.road(sx, sz).d > .15) && this.free(sx, sz, .26) ? 1 : -1 } q.lat = clamp(q.lat + (q.dir > 0 ? 1.4 : -1.8) * dt); side *= q.lat
    let tx = bx + Math.cos(a) * side, tz = bz - Math.sin(a) * side, dx = tx - q.x, dz = tz - q.z, D = hyp(dx, dz); if (D > 9 && (this.guide ? this.guide.hid(q) : d > 84)) { q.x = tx; q.z = tz; q.v = 0; return } // they turned up somewhere else while nobody looked
    if (D > 1.5 && n > 8) { // left behind: along the way the other one took, which goes round every corner
      let k = 0, m = 1e9; for (let i = 0; i < n; i += 2) { const l = hyp(T[i] - q.x, T[i + 1] - q.z); if (l < m) { m = l; k = i } } if (m < D - .3 || m < .8) { k = Math.min(n - 2, k + 6); const ax = T[k] - q.x, az = T[k + 1] - q.z, l = hyp(ax, az); if (l > .05) { dx = (ax / l) * D; dz = (az / l) * D } }
    }
    let want = D < (L.v > .1 ? .06 : .28) ? 0 : Math.min(L.v + (D - .1) * 1.5, q.p.look.kid ? 3.1 : 2.7); { const px = this.player.x - q.x, pz = this.player.z - q.z, l = hyp(px, pz); if (l < .75 && (px * dx + pz * dz) > 0) want = 0 }
    q.v = lerp(q.v, want, Math.min(1, dt * 6)); const go = Math.min(D, q.v * dt); if (D > 1e-4) { q.x += (dx / D) * go; q.z += (dz / D) * go } if (D > .45 && q.v > .2) this.turn(q, Math.atan2(dx, dz), dt); else this.turn(q, L.v > .15 ? a : L.away || q.p.look.kid ? Math.atan2(L.x - q.x, L.z - q.z) : a + (q.off![0] > 0 ? -.7 : q.off![0] ? .7 : 0), dt)
    if (q.back > 0) q.back -= dt; else if (!this.over(L) || D > 2.5) { this.safe(q); if (go > .004 && hyp(q.x - x0, q.z - z0) < go * .35) { if ((q.stuck += dt) > .8) { q.stuck = 0; q.back = .9 } } else q.stuck = Math.max(0, q.stuck - dt) } // a post in the way that the one in front slipped past: so do they
    const D0 = d < 160 ? this.w.road(q.x, q.z).d : 9; q.edge = D0 > -.75 && !this.over(L); if (D0 < (q.edge ? .7 : -.2) || L.way?.lane) onRoad.add(q); else onRoad.delete(q); if (L.way?.lane) q.edge = false; q.vx = (q.x - x0) / dt; q.vz = (q.z - z0) / dt
  }
  /** The one in front leaves a trail, and does not go on while one of them is held up or far behind. */
  private ahead(q: Walker, dt: number) { const g = q.party!, T = q.trail!, n = T.length; if (!n || hyp(T[n - 2] - q.x, T[n - 1] - q.z) > .25) { T.push(q.x, q.z); if (n > 90) T.splice(0, 2) } const late = g.of.some(o => o !== q && (o.away || hyp(o.x - q.x, o.z - q.z) > 4.5)); g.wait = late ? g.wait + dt : 0; return late && g.wait < 25 && !this.over(q) }
  close(x: number, z: number, r = 28) { const o: { look: Look; far?: boolean }[] = []; for (const q of this.walkers) { const d = hyp(q.x - x, q.z - z); if (d < 75) o.push({ look: q.p.look, far: d > r }) } for (const m of this.others()) { const d = hyp(m.x - x, m.z - z); if (d < 75) o.push({ look: m.p.look, far: d > r }) } return o }
  /** Somebody else, who fits this street and this hour, in the place of this walker. Only where nobody sees it. */
  recast(q: Walker) {
    if (q.lead || this.tight(q)) return; if (q.party) { const k = casting.party(q.party.kind); q.trail = []; q.party.of.forEach((o, i) => { if (o.away) return; this.dress(o, k[i]); if (i) { o.x = q.x; o.z = q.z; o.v = 0 } }); return } this.dress(q, casting.walker(q.x, q.z, this.close(q.x, q.z), q.role === 'square'))
  }
  dress(q: Walker, look: CastLook) {
    const old = q.p as Cast; if ('kind' in old.look) casting.gone(old.look as CastLook); const p = new Cast(look); cull(p); p.g.visible = false; p.heading = p.g.rotation.y = old.heading; p.g.position.copy(old.g.position); this.scene.add(p.g); q.p = p; q.pace = look.kind === 'biksu' ? .86 : this.rng.range(.95, 1.45) * (look.age > .8 ? .75 : 1); q.far = true; old.g.removeFromParent(); old.dispose()
  }
  /** Somebody leaves the crowd or comes back to it, perhaps halfway over the road. Whoever left must not stay on the drivers' list: they would wait for ever for nobody. */
  onRoad(q: Walker, here: boolean) { if (here && this.w.road(q.x, q.z).d < -.2) onRoad.add(q); else onRoad.delete(q) }
  /** The hour has jumped: whoever does not belong here any more is somebody else now. */
  renew() { for (const g of this.parties) if (g.on !== casting.about(g.kind) && !g.of.some(q => q.away)) g.on ? this.part(g) : this.form(g); for (const q of this.walkers) if (!q.party && !q.lead) if (q.role !== 'sit' && q.role !== 'rest' && 'kind' in q.p.look && !casting.fits(q.p.look as CastLook)) this.recast(q) }
  /** How many people are about, from the settings: passers-by go first, and nobody comes or goes in sight of the player. Call it now and then. */
  limit(n: number) {
    const W = this.walkers, P = this.player, G = this.guide; if (G) { G.top = n; n = Math.min(n, Math.max(12, G.room)) } const away = (q: Walker) => (G ? G.hid(q) : hyp(q.x - P.x, q.z - P.z) > 60)
    if (G && W.length >= n) for (const g of this.parties) if (g.on && this.inParties() > n * .45 && g.of.every(q => !q.away && !q.gone && away(q))) this.part(g) // on a quiet road half of the people must not be one tour
    for (const street of [true, false]) for (let i = W.length; i-- > 0 && W.length > n;) { const q = W[i]; if ((q.role === 'street' || q.role === 'rest') !== street || q.party || q.lead || q.busy || !away(q)) continue; if (q.role === 'rest') { this.calm?.leave(q); q.role = 'street' } onRoad.delete(q); q.p.g.visible = false; q.gone = true; W.splice(i, 1); this.rest.push(q) }
    for (let i = this.rest.length; i-- > 0 && W.length < n;) { const q = this.rest[i]; if (q.role === 'street' ? this.drop(q, 60) : away(q)) { this.rest.splice(i, 1); q.gone = false; W.push(q) } }
  }
  /** HOOK region/pembeli.ts: somebody nobody sees now becomes `look` and stands at (x, z). They walk by `legs` and `after`, and belong to the crowd again when `busy` is off. */
  borrow(look: CastLook, x: number, z: number, a: number): Walker | null {
    const W = this.walkers, i = this.rest.findIndex(q => !q.party && !q.lead), q = i >= 0 ? this.rest.splice(i, 1)[0] : W.find(q => q.role === 'street' && !q.party && !q.lead && !q.away && !q.busy && this.hid(q)); if (!q) return null; if (i >= 0) { q.gone = false; W.push(q) }
    onRoad.delete(q); q.busy = true; q.role = 'plaza'; q.way = null; q.legs = []; q.after = null; q.x = x; q.z = z; q.v = q.vx = q.vz = q.stuck = q.back = q.hurry = q.t = 0; q.p.heading = a; this.dress(q, look); return q
  }
  /** something stands parked within r of here: the footpaths go round it. Set by region/parking.ts */ parks: ((x: number, z: number, r: number) => boolean) | null = null
  private box = new WeakMap<Way, [number, number, number, number]>()
  /** Something is going to stand parked in these circles: the strips of the footpaths that lead through them are closed. False: nobody could walk past any more, so it may not stand there. */
  avoid(L: readonly { x: number; z: number; r: number }[]) {
    const shut: [Way, number][] = []; for (const W of [this.ways, this.here ?? []]) for (const y of W) {
      const n = y.p.length, m = y.offs.length, far = y.w / 2 + .9; let q = this.box.get(y); if (!q) { q = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of y.p) { q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], z); q[2] = Math.max(q[2], x); q[3] = Math.max(q[3], z) } this.box.set(y, q) }
      for (const o of L) { if (o.x < q[0] - far || o.x > q[2] + far || o.z < q[1] - far || o.z > q[3] + far) continue; for (let i = 0; i < n; i++) { const [x, z] = y.p[i]; if (Math.abs(o.x - x) > far || Math.abs(o.z - z) > far) continue; const c = this.pt(y, i * y.ds, 0); for (let j = 0; j < m; j++) if (y.open[i * m + j] && hyp(x - c.tz * y.offs[j] - o.x, z + c.tx * y.offs[j] - o.z) < o.r + .22) shut.push([y, i * m + j]) } }
    }
    for (const [y, k] of shut) y.open[k] = 0; for (const [y, k] of shut) { const m = y.offs.length, i = Math.floor(k / m) * m; let left = 0; for (let j = 0; j < m; j++) left += y.open[i + j]; if (!left) { for (const [v, e] of shut) v.open[e] = 1; return false } } return true
  }
  /** A path is finished: what was parked beside it in the meantime counts too, but one strip always stays open. */
  settle(y: Way) { const m = y.offs.length; for (let i = 0; i < y.p.length; i++) { const c = this.pt(y, i * y.ds, 0); let left = 0; for (let j = 0; j < m; j++) left += y.open[i * m + j]; for (let j = 0; j < m && left > 1; j++) if (y.open[i * m + j] && this.parks?.(y.p[i][0] - c.tz * y.offs[j], y.p[i][1] + c.tx * y.offs[j], .22)) { y.open[i * m + j] = 0; left-- } } }
  free(x: number, z: number, r: number) { return !this.w.inside(x, z) && !this.w.collide({ x, z }, r) && !this.parks?.(x, z, r) }
  /** Walking lines from the pavements and alleys, joined at painted crossings and alley mouths. */
  private lines() {
    const w = this.w, draw = drawOf(w), side = w.sidewalks?.length ? w.sidewalks : roadsOf(w).filter(r => r.walk > .8).flatMap(r => [1, -1].map(o => ({ pts: shift(r.p, o * (r.w / 2 + r.walk / 2 + .2)), w: r.walk - .4 }))), lanes = roadsOf(w).filter(r => r.kind === 'lane'), /** streets without a pavement: people walk on the verge */ bare = w.sidewalks?.length ? roadsOf(w).filter(r => r.kind !== 'lane' && r.walk <= .8) : []
    const mk = (pts: P2[], wd: number, lane: boolean) => { const p = resample(pts, 1), n = p.length, len = lineLen(p), m = Math.max(.02, wd / 2 - .28), offs = wd > .9 ? [-m, -m / 2, 0, m / 2, m] : [-m, 0, m], open = new Uint8Array(n * offs.length); p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; offs.forEach((o, j) => { const x = q[0] - ((b[1] - a[1]) / l) * o, z = q[1] + ((b[0] - a[0]) / l) * o; open[i * offs.length + j] = this.free(x, z, .3) ? 1 : 0 }) }); const D = p.map(q => draw(q[0], q[1])); this.ways.push({ p, len, ds: len / (n - 1), w: wd, loop: hyp(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 3 && len > 30, lane, offs, open, ports: [], pull: D.map(q => q.all), shop: D.map(q => q.shop), tar: lane ? undefined : p.map(q => this.w.road(q[0], q[1]).d) }) }
    for (const s of side) if (lineLen(s.pts) > 4) mk(s.pts, s.w, false); for (const r of bare) for (const o of [1, -1]) for (const l of townOnly(r.p)) if (lineLen(l) > 12) mk(verge(l, r.w, o, (x, z, q) => this.free(x, z, q)), .5, false); for (const l of lanes) mk(cutLine(l.p, 4, lineLen(l.p) - 4), l.w - .14, true)
    const find = (q: P2, not?: Way, max = 3.5) => { let b: { way: Way; s: number; d: number } | null = null; for (const y of this.ways) { if (y === not) continue; const n = near(y.p, q[0], q[1]); if (n.d < max && (!b || n.d < b.d)) b = { way: y, s: n.s, d: n.d } } return b }, link = (a: P2, b: P2, x: Way, xs: number, y: Way, ys: number, road: boolean) => { x.ports.push({ s: xs, to: y, ts: ys, a, b, road }); y.ports.push({ s: ys, to: x, ts: xs, a: b, b: a, road }) }
    for (const c of w.crossings ?? []) { const a = find(c.a), b = find(c.b); if (a && b && a.way !== b.way) link(c.a, c.b, a.way, a.s, b.way, b.s, true) }
    // ends of a line: over the alley mouth to the next pavement, or out of the alley onto the street
    for (const y of this.ways) if (!y.loop) for (const e of [0, 1]) { const q = y.p[e ? y.p.length - 1 : 0], n = find(q, y, y.lane ? 9 : 8.5); if (!n || y.ports.some(o => o.to === n.way && Math.abs(o.s - (e ? y.len : 0)) < 1)) continue; const b = this.pt(n.way, n.s, 0); link(q, [b.x, b.z], y, e ? y.len : 0, n.way, n.s, w.road((q[0] + b.x) / 2, (q[1] + b.z) / 2).d < -1.6) }
  }
  spot(y: Way, s: number, lat: number) { return this.pt(y, s, lat) }
  private pt(y: Way, s: number, lat: number) { const f = clamp(s / y.ds, 0, y.p.length - 1.001), i = Math.floor(f), t = f - i, a = y.p[i], b = y.p[i + 1], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; return { x: lerp(a[0], b[0], t) - tz * lat, z: lerp(a[1], b[1], t) + tx * lat, tx, tz } }
  isOpen(y: Way, i: number, j: number) { const n = y.p.length; if (y.loop) i = ((i % n) + n) % n; return i >= 0 && i < n && y.open[i * y.offs.length + j] === 1 }
  /** Puts a walker on a pavement. After the start only where the player will not see it happen. */
  private drop(q: Walker, min: number) {
    if (this.guide && min) return this.guide.place(q); const r = this.rng, P = this.player, L = this.ways; if (!L.length) return false; let best: { y: Way; s: number; j: number; w: number } | null = null
    for (let i = 0; i < 60; i++) { const y = r.pick(L), k = r.int(1, y.p.length - 2), j = r.int(0, y.offs.length - 1); if (!this.isOpen(y, k, j) || !this.isOpen(y, k + 1, j) && !this.isOpen(y, k - 1, j)) continue; const c = this.pt(y, k * y.ds, y.offs[j]), d = hyp(c.x - P.x, c.z - P.z); if (d < min || (min && d > 150)) continue; if (this.walkers.some(o => o !== q && hyp(o.x - c.x, o.z - c.z) < 1.4)) continue; const w = (y.pull[k] + (min ? .5 : 0)) * Math.sqrt(y.len) * (y.lane ? 1.8 : 1) * (min ? Math.exp(-Math.max(0, d - min) / 45) : 1) * r.next(); if (!best || w > best.w) best = { y, s: k * y.ds, j, w } }
    if (!best) return false; this.put(q, best.y, best.s, best.j); return true
  }
  /** From wherever they stand to the closest path, and on along it. */
  private join(q: Walker) {
    q.up = false
    let best: Way | null = null, at = 0, d = 60; for (const y of [...this.ways, ...(this.here ?? [])]) for (let i = 1; i < y.p.length - 1; i += 2) { const e = Math.abs(y.p[i][0] - q.x) + Math.abs(y.p[i][1] - q.z); if (e < d) { d = e; best = y; at = i } } if (!best) { q.hold = 4; return }
    const y = best; q.legs = [{ x: y.p[at][0], z: y.p[at][1] }]; q.after = () => { q.way = y; q.s = at * y.ds; q.lat = 0; q.dir = at < 3 ? 1 : at > y.p.length - 4 ? -1 : this.rng.chance(.5) ? 1 : -1 }
  }
  /** Somebody who was put away by `limit`: there is something to do for one more. */
  call(): Walker | null { const q = this.rest.find(q => !q.party && !q.lead); if (q) this.wake(q); return q ?? null }
  /** Put away by `limit`, but wanted after all. */
  wake(q: Walker) { const i = this.rest.indexOf(q); if (i < 0) return; this.rest.splice(i, 1); q.gone = false; this.walkers.push(q) }
  /** People who belong to stalls and shops: nobody on the street looks exactly like them. */ others: () => Iterable<{ x: number; z: number; p: Person }> = () => []
  /** On this path from now on, at that many metres, on strip j. */
  put(q: Walker, y: Way, s: number, j: number) {
    q.way = y; q.s = s; q.lat = y.offs[j]; q.dir = this.rng.chance(.5) ? 1 : -1; q.legs = []; q.after = null; q.hold = q.back = q.stuck = 0; q.up = false; const c = this.pt(y, s, q.lat); q.x = c.x; q.z = c.z; q.v = q.pace; q.y = (this.w.base ?? this.w.h)(c.x, c.z); q.p.heading = Math.atan2(c.tx * q.dir, c.tz * q.dir); onRoad.delete(q)
  }
  /** The steady stream between the plaza doors and the square, over the big zebra crossing, and out to the food street in the south. */
  private trip(q: Walker, start = -1) {
    const r = this.rng, N = SQUARE.north, S = SQUARE.south, c = (g: { crossing: { x: number; z0: number; z1: number } }) => this.w.crossings?.find(k => Math.abs((k.a[0] + k.b[0]) / 2 - g.crossing.x) < 2 && Math.abs((k.a[1] + k.b[1]) / 2 - (g.crossing.z0 + g.crossing.z1) / 2) < 4), o = r.range(-2.2, 2.2), so = r.range(-1.6, 1.6)
    const n = c(N), s = c(S), nz: P2 = n ? [Math.min(n.a[1], n.b[1]), Math.max(n.a[1], n.b[1])] : [N.crossing.z0 - .8, N.crossing.z1 + .8], sz: P2 = s ? [Math.min(s.a[1], s.b[1]), Math.max(s.a[1], s.b[1])] : [S.crossing.z0 - .5, S.crossing.z1 + .5], X = N.x + o, SX = S.x + so
    const north: Leg[] = [{ x: X, z: nz[0] - .3 }, { x: X, z: nz[1] + .3, cross: { a: [X, nz[0]], b: [X, nz[1]] } }], south: Leg[] = [{ x: SX, z: sz[1] + .3 }, { x: SX, z: sz[0] - .3, cross: { a: [SX, sz[1]], b: [SX, sz[0]] } }], back = (l: Leg[]): Leg[] => { const [a, b] = l; return [{ x: b.x, z: b.z }, { x: a.x, z: a.z, cross: { a: b.cross!.b, b: b.cross!.a } }] }
    const door: Leg = { x: N.x + o * .8, z: Math.min(-62.2, nz[0] - 3) }, food: Leg = { x: SX + r.range(-5, 5), z: sz[1] + .9 }, go = (legs: Leg[], hold: number, next: () => void) => { q.way = null; q.legs = legs.filter(l => l.cross || this.free(l.x, l.z, .25)); q.after = () => { q.hold = hold; q.face = null; q.after = next } }
    const inside = (from: 'n' | 's') => { const out = r.chance(.62) ? 'n' : 's', a = from === 'n' ? this.yard.north : this.yard.south, b = out === 'n' ? this.yard.north : this.yard.south, mid = this.yard.any(r); go([...this.yard.route(a, mid)], r.range(4, 16), () => go(this.yard.route(mid, b), 0, () => out === 'n' ? go([...back(north), door], r.range(3, 14), () => go([...north], 0, () => inside('n'))) : go([...back(south), food], r.range(5, 18), () => go([...south], 0, () => inside('s'))))) }
    if (start < 0) { inside('n'); return } const k = Math.floor(start * 3); if (k === 0) { q.x = door.x; q.z = door.z; q.hold = start * 20; go([...north], 0, () => inside('n')) } else if (k === 1) { q.x = food.x; q.z = food.z; if (!this.free(q.x, q.z, .3)) { q.x = SX; q.z = sz[1] + .5 } q.hold = start * 12; go([...south], 0, () => inside('s')) } else { const m = this.yard.any(r); q.x = m[0]; q.z = m[1]; go(this.yard.route(m, this.yard.north), 0, () => go([...back(north), door], r.range(3, 10), () => go([...north], 0, () => inside('n')))) }
  }
  /** Safe to step out? Either nothing is coming, or the driver can still stop without trouble and we have waited a moment. */
  private clear(q: Walker, a: P2, b: P2) {
    const L = hyp(b[0] - a[0], b[1] - a[1]), need = L / q.pace; for (const m of drivers) { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (hyp(m.fx - mx, m.fz - mz) > 40) continue; const s = Math.sin(m.heading), c = Math.cos(m.heading); let hit = 1e9; for (let d = -m.back; d < 32; d += 1.2) { const n = segDist(m.fx + s * d, m.fz + c * d, a, b); if (n.d < 1.5) { hit = d; break } } if (hit > 1e8) continue; const free = hit - m.front; if (free < .15 && hit > -m.back - .3) return false; if (m.v < .3 && free > .15) { if (m.held > 9 && free < 7) return false; continue } // they have let plenty of us cross already
      if (free < m.v * need * .75 && (q.t < 3 || free < (m.v * m.v) / 6 + m.v * .7 + 2)) return false } return true
  }
  update(dt: number, player: At) {
    this.player = player; this.frame++; this.folk.begin(); this.calm?.frame(true); const W = this.walkers; if (this.frame % 97 === 0) this.meet()
    for (let i = 0; i < W.length; i++) { const q = W[i], d = hyp(q.x - player.x, q.z - player.z), slow = d > 70 ? (d > 130 ? 6 : 3) : 1; if (q.role !== 'sit' && q.role !== 'rest' && (slow === 1 || (this.frame + i) % slow === 0)) this.step(q, dt * slow, d); else if (q.role === 'sit' || q.role === 'rest') onRoad.delete(q) /* whoever sat down is no longer walking there */; this.show(q, dt, d) }
    this.folk.end(); this.calm?.frame(false)
  }
  private step(q: Walker, dt: number, d: number) {
    if (q.lead) return this.tag(q, dt, d); const r = this.rng, x0 = q.x, z0 = q.z; let want = q.pace * (q.hurry > 0 ? 1.7 : 1) * (q.party ? .82 : 1); q.hurry -= dt; if (q.party && this.ahead(q, dt)) { q.v = q.vx = q.vz = 0; return }
    // do not walk into the player or into each other
    let push = 0; if (d < 6 || q.v > .1) for (const o of d < 45 ? this.walkers : []) { if (o === q || o.far || o.lead === q) continue; const dx = o.x - q.x, dz = o.z - q.z, l = dx * dx + dz * dz; if (l > 2.2 || l < 1e-6) continue; const s = Math.sin(q.p.heading), c = Math.cos(q.p.heading), f = dx * s + dz * c, e = dx * c - dz * s; if (f > 0 && Math.abs(e) < .5) { push -= Math.sign(e || (o.x > q.x ? 1 : -1)) * (1 - Math.sqrt(l) / 1.5); if (l < .5 && f > .2 && Math.cos(o.p.heading - q.p.heading) > .5) want *= .4 } }
    { const dx = this.player.x - q.x, dz = this.player.z - q.z, s = Math.sin(q.p.heading), c = Math.cos(q.p.heading), f = dx * s + dz * c, e = dx * c - dz * s; if (f > -.1 && f < 1.5 && Math.abs(e) < .6) { push -= Math.sign(e || 1) * 1.1; if (f < .75 && Math.abs(e) < .45) want = 0 } }
    // vehicles that stand in the way: wait a little, then walk round them
    const alley = q.way?.lane; if (onRoad.has(q) || alley) for (const m of drivers) {
      const dx = q.x - m.fx, dz = q.z - m.fz; if (dx * dx + dz * dz > (alley ? 64 : 200)) continue; const s = Math.sin(m.heading), c = Math.cos(m.heading), hs = Math.sin(q.p.heading), hc = Math.cos(q.p.heading), px = q.x + hs * .9 - m.fx, pz = q.z + hc * .9 - m.fz, f = px * s + pz * c, e = px * c - pz * s, e0 = Math.abs(dx * c - dz * s), f0 = dx * s + dz * c
      if (alley) { if (f0 > -m.back - .6) { const left = -dx * hc + dz * hs; push = left > 0 ? -2.4 : 2.4; if (f > -m.back - .3 && f < m.front + .5 && Math.abs(e) < m.half + .25 && f0 > 0) want *= m.v < .3 ? .7 /* it stands: past it on the side */ : 0 } continue }
      if (f < -m.back - .35 || Math.abs(e) > m.half + .35) continue; if (f > m.front + .35) { if (m.v > 1.5 && f < m.front + m.v * .8 && e0 > m.half + .3) want = q.v = 0; continue }
      want = q.v = 0; if (m.v < .3) { const g = f0 > (m.front - m.back) / 2 ? 1 : -1; q.x += s * g * 1.1 * dt; q.z += c * g * 1.1 * dt }
    }
    if (q.hold > 0) { q.hold -= dt; want = 0; q.v = 0; q.vx = q.vz = 0; if (q.face !== null) this.turn(q, q.face, dt); return }
    if (q.legs.length) this.follow(q, dt, want, push); else if (q.after) { const f = q.after; q.after = null; f(); return } else if (q.way) { this.along(q, dt, want, push, d); q.stuck = want < .1 ? q.stuck + dt : 0; if (q.stuck > 2.2 && q.way) { q.stuck = 0; q.dir = -q.dir as 1 | -1 } }
    else if (q.role === 'square') { const c = this.yard.any(r, [q.x, q.z], 34); q.legs = this.yard.route([q.x, q.z], c); const kid = q.p.look.kid; if (kid && r.chance(.6)) q.hurry = 12; q.after = () => { q.hold = r.range(2, kid ? 4 : 11); q.face = r.chance(.5) ? r.range(-3, 3) : null } } else if (q.role === 'plaza' || !this.guide) this.trip(q); else if (!(this.guide.hid(q) && this.drop(q, 84))) this.join(q)
    q.vx = (q.x - x0) / dt; q.vz = (q.z - z0) / dt
    if (!this.guide && q.role === 'street' && d > 120 && r.chance(dt * .9) && this.drop(q, 84)) this.recast(q); else if (!q.party && d > 26 && r.chance(dt * .12) && !casting.fits(q.p.look as CastLook) && this.hid(q)) this.recast(q)
  }
  private turn(q: Walker, a: number, dt: number) { q.p.heading += wrap(a - q.p.heading) * Math.min(1, dt * 5) }
  /** Straight stretches: crossings, gates and the paths of the square. */
  private follow(q: Walker, dt: number, want: number, push: number) {
    const l = q.legs[0]; if (l.cross && !onRoad.has(q)) { q.t += dt; this.turn(q, Math.atan2(l.cross.b[0] - l.cross.a[0], l.cross.b[1] - l.cross.a[1]), dt); q.v = 0; if (q.t < .5 || !this.clear(q, [q.x, q.z], [l.x, l.z])) return; onRoad.add(q); q.t = 0 }
    if (l.cross && want > .1) want = Math.max(want, q.pace * 1.15); const dx = l.x - q.x, dz = l.z - q.z, D = hyp(dx, dz); q.v = lerp(q.v, want, Math.min(1, dt * 5)); if (D < Math.max(.3, q.v * dt * 1.5) + q.stuck * .6) { q.stuck = 0; q.legs.shift(); onRoad.delete(q); if (!q.legs.length) q.t = 0; return } // something stands on the spot: near enough is fine
    const a = Math.atan2(dx, dz); this.turn(q, a, dt); const s = (push * .5 + (q.stuck > .35 && !l.cross ? (Math.floor(q.stuck / 1.6) % 2 ? -1 : 1) * q.pace * .8 : 0)) * dt; // slips past whatever it bumps into, one side and then the other
    q.x += (dx / D) * q.v * dt + (dz / D) * s; q.z += (dz / D) * q.v * dt - (dx / D) * s; if (!l.cross) { this.safe(q); q.edge = false; if (q.slip || this.w.road(q.x, q.z).d < -.2) onRoad.add(q); else onRoad.delete(q) } const got = D - hyp(l.x - q.x, l.z - q.z); q.stuck = got < .3 * q.pace * dt && want > .1 ? q.stuck + dt : Math.max(0, q.stuck - dt)
    q.lost = q.stuck > .35 ? (q.lost ?? 0) + dt : Math.max(0, (q.lost ?? 0) - dt * .5); if (q.lost > 4 && !l.cross) this.reroute(q)
  }
  /** Wedged between two planters, with the way planned from somewhere else: plan again from where they really stand. */
  private reroute(q: Walker) {
    q.lost = 0; const k = q.legs.findIndex(l => l.cross), n = k < 0 ? q.legs.length : k, t = q.legs[n - 1]; if (!t || !this.yard.has(q.x, q.z) || !this.yard.has(t.x, t.z)) return
    const way = this.yard.route([q.x, q.z], [t.x, t.z]); if (way.length) { q.legs.splice(0, n, ...way); q.stuck = 0 }
  }
  /** Never inside a wall, whatever happened before. */
  private safe(q: Walker) { const p = { x: q.x, z: q.z }; if (this.w.collide(p, .24, q.up ? q.y + .42 : undefined)) { q.x = p.x; q.z = p.z } }
  private along(q: Walker, dt: number, want: number, push: number, d: number) {
    const y = q.way!, r = this.rng, m = y.offs.length, i = Math.round(q.s / y.ds), pref = (y.lane ? .9 : q.side) * (y.w / 2) * -q.dir - push * .9 * q.dir * -1 * -1
    // look a few metres ahead for a free strip; turn back when the pavement is really blocked
    let bj = -1, bs = 1e9; for (let j = 0; j < m; j++) { let run = 0; while (run < 4 && this.isOpen(y, i + q.dir * (run + 1), j)) run++; const c = Math.abs(y.offs[j] - pref) + Math.abs(y.offs[j] - q.lat) * .6 + (4 - run) * 1.6; if (run > 0 && c < bs) { bs = c; bj = j } }
    const end = !y.loop && (q.dir > 0 ? q.s > y.len - .6 : q.s < .6)
    if (bj < 0 || end) { const p = y.ports.find(o => Math.abs(o.s - q.s) < 2.2 && o.a !== o.b); if (end && p) { this.cross(q, p); return } q.dir = -q.dir as 1 | -1; q.back++; if (q.back > 3 && this.hid(q) && (!q.party || q.party.of.every(o => o.away || this.hid(o)))) { q.back = 0; if (this.drop(q, 84) && q.party && !this.guide) { q.trail = []; for (const o of q.party.of) if (!o.away) { o.x = q.x; o.z = q.z; o.v = 0 } } } return }
    if (y.tar && y.tar[i] > -.75 && (y.tar[i + q.dir] < -.75 || y.tar[i + q.dir * 2] < -.75)) { // the mouth of a side street: look first
      let e = i + q.dir * 2; while (y.tar[e] < -.75) e += q.dir; const b = y.p[clamp(e, 0, y.p.length - 1)]; if (d < 90 && hyp(b[0] - q.x, b[1] - q.z) < 16 && !this.clear(q, [q.x, q.z], b)) { q.t += dt; q.v = 0; if (q.t > 8 && !q.party) { q.t = 0; q.dir = -q.dir as 1 | -1 } // enough: back the way they came
        else if (q.t > .6 && drivers.some(m => m.v < .6 && hyp(m.fx - q.x, m.fz - q.z) < 2.6)) { q.s = clamp(q.s - q.dir * .8 * dt, 0, y.len); const c = this.pt(y, q.s, q.lat); q.x = c.x; q.z = c.z; this.safe(q); q.edge = (y.tar[Math.round(q.s / y.ds)] ?? 9) > -.75 } // it waits for us and we for it: a step back
        return }
    } else q.t = 0
    q.v = lerp(q.v, want, Math.min(1, dt * 5)); const old = q.s; q.s += q.dir * q.v * dt; if (y.loop) q.s = ((q.s % y.len) + y.len) % y.len; const lr = Math.max(q.v * .7, push ? .5 : 0) * dt; q.lat += clamp(y.offs[bj] - q.lat, -lr, lr)
    for (const p of y.ports) if (Math.abs(q.s - old) < 2 && (p.s - old) * (p.s - q.s) <= 0 && old !== q.s) { const here = y.pull[clamp(i, 0, y.pull.length - 1)], there = p.to.pull[clamp(Math.round(p.ts / p.to.ds), 0, p.to.pull.length - 1)]; if (r.chance(clamp(.2 * (there / here), .05, .5))) { this.cross(q, p); return } }
    if (r.chance(dt * .012) && !y.lane) { q.hold = r.range(2, 7); const c = this.pt(y, q.s, 0), o = this.w.road(c.x - c.tz, c.z + c.tx).d > this.w.road(c.x + c.tz, c.z - c.tx).d ? 1 : -1; q.face = Math.atan2(-c.tz * o, c.tx * o); return } // stops to look at a shop
    const c = this.pt(y, q.s, q.lat); q.x = c.x; q.z = c.z; this.safe(q); this.turn(q, Math.atan2(c.tx * q.dir, c.tz * q.dir), dt); const D = y.tar?.[i] ?? 9; q.edge = !y.lane && D > -.75; if (y.lane || D < .7 /* a car that turns in cuts the corner */) onRoad.add(q); else onRoad.delete(q)
  }
  private cross(q: Walker, p: Port) {
    onRoad.delete(q); q.edge = false; q.slip = !!(q.way?.lane || p.to.lane); q.way = null; q.t = 0; const e = this.pt(p.to, p.ts, 0), l = hyp(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1, k = this.rng.range(-.8, .8), ox = (-(p.b[1] - p.a[1]) / l) * k, oz = ((p.b[0] - p.a[0]) / l) * k
    q.legs = p.road ? [{ x: p.a[0] + ox, z: p.a[1] + oz }, { x: p.b[0] + ox, z: p.b[1] + oz, cross: { a: [p.a[0] + ox, p.a[1] + oz], b: [p.b[0] + ox, p.b[1] + oz] } }, { x: e.x, z: e.z }] : [{ x: e.x, z: e.z }]
    q.after = () => { q.way = p.to; q.s = p.ts; q.lat = 0; q.dir = p.to.loop ? (this.rng.chance(.5) ? 1 : -1) : p.ts < 2 ? 1 : p.ts > p.to.len - 2 ? -1 : this.rng.chance(.5) ? 1 : -1 }
  }
  private floor(q: Walker) { if (q.role === 'sit' || q.role === 'rest') return q.y; if (Person.ground) return Person.ground(q.x, q.z, q.y); const d = this.w.road(q.x, q.z).d; return this.w.h(q.x, q.z) + (d > .1 && !q.way?.lane ? .25 : .1) }
  private show(q: Walker, dt: number, d = 0) {
    const p = q.p, far = d > (q.far ? 64 : 70), turned = far !== q.far; if (turned || !dt) { q.far = far; p.g.visible = !far } if (q.role === 'rest' && q.at && this.calm) { if (!far) return this.calm.pose(q, dt, d, this.frame); p.g.position.set(q.x, q.y + (q.at.seat ? q.at.seat - .815 * p.look.height : 0), q.z); p.g.rotation.y = p.heading; if (d < 330) { p.g.updateMatrix(); this.folk.add(NOSCALE(p.g), p.look, q.at.seat > 0) } return }
    // nobody sees whether somebody at the end of the street moves 60 or 20 times a second, still less somebody behind the camera
    const n = far || turned || !dt ? 1 : d > 12 && this.hidden?.(q.x, q.z) ? 3 : d > 52 ? 3 : d > 32 ? 2 : 1, half = n > 1 && (this.frame + p.look.seed) % n !== 0; if (!far) (p as Cast).frozen = half; if (half) { q.late = (q.late ?? 0) + dt; return }
    const y = this.floor(q); q.y = q.role === 'sit' ? q.y : y; const lift = q.role === 'sit' ? (q.face ? -.8 : -.45) * p.look.height : 0
    p.g.position.set(q.x, y + lift, q.z); p.g.rotation.y = p.heading; p.speed = q.v; if (far) { if (d < 330) { p.g.updateMatrix(); this.folk.add(NOSCALE(p.g), p.look, q.role === 'sit') } return }
    dt += q.late ?? 0; q.late = 0
    if (q.role === 'sit') { p.sit = 1; p.update(dt); if (q.face) lotus(p) } else p.update(dt)
  }
}
const M0 = new THREE.Matrix4(), ONE = v3(1, 1, 1), NOSCALE = (g: THREE.Object3D) => M0.compose(g.position, g.quaternion, ONE)
/** Sitting cross-legged on a mat, on top of the normal sitting pose. */
function lotus(p: Person) { const b = p.bones, set = (i: number, x: number, y: number, z: number, o: THREE.EulerOrder = 'YXZ') => b[i]?.rotation.set(x, y, z, o); for (const [h, s] of [[11, 1], [14, -1]]) { set(h, -1.42, s * .95, 0); set(h + 1, 2.25, 0, 0); set(h + 2, .2, 0, s * .3) } for (const [a, s] of [[5, 1], [8, -1]]) { set(a, -.5, -s * .1, s * .22, 'ZXY'); set(a + 1, -.95, 0, 0) } }

type Seat = { x: number; z: number; a: number; y: number; mat: boolean }
/** Walkable ground of the square: a one-metre grid around everything solid in it, with routes from gate to gate. */
class Yard {
  ok = false; north: P2 = [SQUARE.north.x, SQUARE.north.z + 4]; south: P2 = [SQUARE.south.x, SQUARE.south.z - 4]
  private x0 = -64; private z0 = -46; private W = 132; private H = 84; private g: Uint8Array; private list: number[] = []
  constructor(private w: Ground) {
    const { W, H, x0, z0 } = this, poly = SITES.find(s => s.id === 'square')!.p, raw = new Uint8Array(W * H), N = SQUARE.north, S = SQUARE.south; this.g = new Uint8Array(W * H)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + i, z = z0 + j, gate = (Math.abs(x - N.x) < N.w / 2 - .5 && z > -44 && z < N.z + 3) || (Math.abs(x - S.x) < S.w / 2 - .5 && z < 34 && z > S.z - 3); const p = { x, z }; if ((inPoly(poly, x, z) || gate) && !w.inside(x, z) && !w.collide(p, .4)) raw[j * W + i] = 1 }
    const q = [this.cell(this.near(raw, this.north))]; if (!raw[q[0]]) return; this.g[q[0]] = 1; for (let k = 0; k < q.length; k++) for (const d of [1, -1, W, -W]) { const n = q[k] + d; if (raw[n] && !this.g[n]) { this.g[n] = 1; q.push(n) } } this.list = q; this.north = this.near(this.g, this.north); this.south = this.near(this.g, this.south); this.ok = q.length > 200
  }
  private cell(p: P2) { return clamp(Math.round(p[1] - this.z0), 0, this.H - 1) * this.W + clamp(Math.round(p[0] - this.x0), 0, this.W - 1) }
  private pos(c: number): P2 { return [this.x0 + (c % this.W), this.z0 + Math.floor(c / this.W)] }
  private near(g: Uint8Array, p: P2): P2 { let b = p, d = 1e9; for (let c = 0; c < g.length; c++) if (g[c]) { const q = this.pos(c), e = hyp(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; b = q } } return b }
  /** Somewhere in the square, on open ground or not. */
  has(x: number, z: number) { return this.ok && inPoly(SITES.find(s => s.id === 'square')!.p, x, z) }
  any(r: Rng, from?: P2, max = 1e9): P2 { for (let i = 0; i < 30; i++) { const p = this.pos(r.pick(this.list)); if (!from || hyp(p[0] - from[0], p[1] - from[1]) < max) return p } return from ?? this.north }
  private sight(a: P2, b: P2) { const n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / .4); for (let i = 1; i < n; i++) if (!this.g[this.cell([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)])]) return false; for (let i = 1, m = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / .3); i < m; i++) if (this.w.collide({ x: lerp(a[0], b[0], i / m), z: lerp(a[1], b[1], i / m) }, .3)) return false; return true }
  route(a: P2, b: P2): Leg[] {
    const { W, g } = this, s = this.cell(g[this.cell(a)] ? a : this.near(g, a)), e = this.cell(b), from = new Int32Array(g.length).fill(-1), q = [s]; from[s] = s; for (let k = 0; k < q.length && from[e] < 0; k++) for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const n = q[k] + d; if (!g[n] || from[n] >= 0 || (Math.abs(d) > 1 && Math.abs(d) !== W && (!g[q[k] + Math.sign(d) * W] || !g[n - Math.sign(d) * W]))) continue; from[n] = q[k]; q.push(n) }
    if (from[e] < 0) return []; const p: P2[] = [this.pos(e)]; for (let c = e; c !== s;) { c = from[c]; p.push(this.pos(c)) } p.reverse(); const o: Leg[] = g[this.cell(a)] ? [] : [{ x: p[0][0], z: p[0][1] }]; let i = 0; while (i < p.length - 1) { let j = p.length - 1; while (j > i + 1 && !this.sight(p[i], p[j])) j--; o.push({ x: p[j][0], z: p[j][1] }); i = j } return o
  }
  /** Benches the town offers, then families on mats on a free patch of lawn. Mats are ours: woven plastic, stripes. */
  seats(r: Rng, n: number, scene: THREE.Scene): Seat[] {
    const o: Seat[] = [], w = this.w, s = [...(w.seats ?? [])].filter(q => inPoly(SITES[0].p, q.x, q.z)); const kept: P2[] = []; while (s.length && o.length < n - 6) { const q = s.splice(r.int(0, s.length - 1), 1)[0], mate = kept.find(k => hyp(k[0] - q.x, k[1] - q.z) < 1.1); if (kept.some(k => hyp(k[0] - q.x, k[1] - q.z) < (k === mate ? .5 : 7)) || w.collide({ x: q.x + Math.sin(q.a) * .75, z: q.z + Math.cos(q.a) * .75 }, .1)) continue; kept.push([q.x, q.z]); const by = s.find(k => { const d = hyp(k.x - q.x, k.z - q.z); return d > .5 && d < 1.1 }); if (by && r.chance(.45) && o.length < n - 7) { kept.push([by.x, by.z]); o.push({ x: by.x, z: by.z, a: by.a, y: by.y ?? w.h(by.x, by.z) + .25, mat: false }) } o.push({ x: q.x, z: q.z, a: q.a, y: q.y ?? w.h(q.x, q.z) + .25, mat: false }) }
    if (!this.ok) return o; const V = SQUARE.openView, W = this.W, M: Record<string, THREE.Material> = w.mats ?? {}, hard = new Set(['paving', 'pavingSlab', 'asphalt', 'concrete', 'stone', 'brick', 'ceramic', 'tile', 'wood', 'metal', 'water', 'flat', 'plaster'].map(k => M[k]).filter(Boolean)), ray = new THREE.Raycaster(v3(), v3(0, -1, 0), 0, 6), solid = scene.children.filter(c => !(c as THREE.InstancedMesh).isInstancedMesh), b = new Shell(), got: P2[] = []; let casts = 0; scene.updateMatrixWorld()
    for (let i = 0; i < 900 && got.length < 3 && o.length < n && casts < 60; i++) { // on grass if there is any, else on any soft ground, never on paving
      const c = r.pick(this.list), p = this.pos(c), hot = hyp(p[0] - this.north[0], p[1] - this.north[1]) < 10 || hyp(p[0] - this.south[0], p[1] - this.south[1]) < 12 || (p[0] > V.x0 - 3 && p[0] < V.x1 + 3); if (hot || got.some(g => hyp(g[0] - p[0], g[1] - p[1]) < 7)) continue; let free = true; for (let u = -2; u <= 2 && free; u++) for (let v = -2; v <= 2 && free; v++) if (!this.g[c + u + v * W]) free = false; if (!free) continue
      const y0 = w.h(p[0], p[1]); let y = -1e9; casts++; ray.ray.origin.set(p[0], y0 + 3, p[1]); const hit = ray.intersectObjects(solid, true)[0]; if (hit) { const m = (hit.object as THREE.Mesh).material as THREE.Material; if (hit.point.y > y0 + .8 || hard.has(m) || (casts < 30 && M.grass && m !== M.grass)) continue; y = hit.point.y } else y = y0 + .1
      const a = r.range(0, TAU), X = v3(Math.cos(a), 0, -Math.sin(a)), Z = v3(Math.sin(a), 0, Math.cos(a)), tilt = (d: V3) => { d.y = (w.h(p[0] + d.x, p[1] + d.z) - w.h(p[0] - d.x, p[1] - d.z)) / 2 }, P = (u: number, v: number, h = 0) => v3(p[0], y + h, p[1]).addScaledVector(X, u).addScaledVector(Z, v), cols = r.pick([['#2f7fb5', '#e8e2d0', '#d3492f'], ['#3f9a5c', '#f0ede2', '#e8b530'], ['#a3476a', '#e9dcc0', '#3a5f8a']]); got.push(p); tilt(X); tilt(Z)
      for (let k = 0; k < 9; k++) { b.part(20); b.block(P(0, -.72 + k * .18, .02), X.clone().normalize(), v3().crossVectors(Z, X).normalize(), 2.1, .03, .18, 'trim', new THREE.Color(cols[k % 4 === 0 ? 2 : k % 2])) } // a snack box and two drinks
      b.part(20); b.block(P(.05, .02, .07), X, v3(0, 1, 0), .24, .1, .18, 'trim', new THREE.Color('#e9dcc0')); for (const [u, v, c] of [[.3, .1, '#d8392e'], [-.25, -.12, '#3d9c55']] as const) { b.part(50); b.tube(P(u, v, .02), P(u, v, .16), .035, .04, 'trim', new THREE.Color(c), 8) }
      for (const [u, v] of [[-.72, .05], [.74, -.08], [.02, -.55]].slice(0, Math.min(3, n - o.length))) { const q = P(u, v), m = P(0, .05); o.push({ x: q.x, z: q.z, a: Math.atan2(m.x - q.x, m.z - q.z) + r.range(-.2, .2), y: q.y + .035, mat: true }) }
    }
    if (got.length) { for (const p of got) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) this.g[this.cell([p[0] + u, p[1] + v])] = 0; this.list = this.list.filter(c => this.g[c]); const m = new THREE.Mesh(b.build(1, 1, 1).trim!.geo(), vmat.trim); m.receiveShadow = true; scene.add(m) } return o
  }
}
