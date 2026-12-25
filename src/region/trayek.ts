import type { Region } from './region'
/* ------------------------------------------------------------------ *
 *  TRAYEK: the three lines of the city vans. All of them start at the *
 *  terminal opposite the market: orange goes north to the gardens and *
 *  the waterfall, green through the middle of town to the hot springs *
 *  in the west, light purple east along the souvenir road. Which road *
 *  they take in between is looked up in the net itself, so one-way    *
 *  streets and forbidden turns hold for them as for everybody.        *
 * ------------------------------------------------------------------ */
type Conn = { b: Lane; len: number; turn: number; node: { kind: string } }
type Lane = { x: number[]; z: number[]; ds: number; len: number; road: { id: string; kind: string; w: number }; dir: 1 | -1; car: boolean; ring: boolean; vmax: number; outs: Conn[]; from: unknown; to: unknown }
export type Line = { id: string; paint: string; /** the lanes of the line, and where a van goes on from each: over the junction, or into the lane beside it */ on: Map<unknown, Set<unknown>>; /** where people wait, metres along the lane */ stops: Map<unknown, number[]>; len: number; roads: string[] }
/** Places the line passes, in this order, there and back: road, how far along it (0..1), which way (0: whichever is nearer). */
type Via = [string, number, 1 | -1 | 0]
const T: Via = ['dewi-sartika', .55, 1]
const PLAN: { id: string; paint: string; via: Via[] }[] = [
  { id: 'lor', paint: '#e0762a', via: [T, ['brantas', .5, 1], ['kembang', .5, 1], ['tulungrejo', .5, 1], ['grojogan', .6, 1], ['tulungrejo', .5, -1], ['kembang', .5, -1], ['brantas', .5, -1], ['agus-salim', .5, 1]] },
  { id: 'kulon', paint: '#2f9457', via: [T, ['gm', .5, 1], ['sudirman', .5, 1], ['trunojoyo', .4, 1], ['sumuk-mlebu', .5, 1], ['sumuk', .5, 1], ['sudirman', .5, -1]] },
  { id: 'wetan', paint: '#a48cc8', via: [T, ['pattimura', .5, 1], ['soekarno', .5, 1], ['kota-besar', .2, 1], ['soekarno', .5, -1], ['pattimura', .5, -1]] },
]
export const VANS = PLAN.map(p => p.paint)
/** People wait for a van at places like these. */
const STOP = /^halte|terminal|^pasar|sekolah|^sma |^smp |^smk |madrasah|kampus|puskesmas|rumah sakit|^rs |balai desa|alun-alun|jagad antri|taman kala/i
const hyp = Math.hypot
export function trayek(lanes: Lane[], R: Region): Line[] {
  const by = new Map<string, Lane[]>(), id = new Map(lanes.map((l, i) => [l, i])), n = lanes.length; for (const l of lanes) { const o = by.get(l.road.id); o ? o.push(l) : by.set(l.road.id, [l]) }
  const cost = (l: Lane) => (l.len / Math.min(l.vmax, 12)) * (l.road.kind === 'main' ? 1 : l.road.w >= 7 ? 1.3 : 2) + 1
  /** The lanes beside this one that go the same way: there one can change over. */
  const beside = (l: Lane) => (by.get(l.road.id) ?? []).filter(o => o !== l && o.car && o.dir === l.dir && o.from === l.from && o.to === l.to)
  /** From one lane to the first of `to` that is reached; empty when there is no way. */
  const way = (a: Lane, to: Set<Lane>): Lane[] => {
    const D = new Float64Array(n).fill(Infinity), P = new Int32Array(n).fill(-1), start = id.get(a)!, heap: [number, number][] = [[0, start]]; let end = -1; D[start] = 0
    const push = (q: [number, number]) => { let i = heap.length; heap.push(q); while (i) { const u = (i - 1) >> 1; if (heap[u][0] <= heap[i][0]) break; [heap[u], heap[i]] = [heap[i], heap[u]]; i = u } }, pop = () => { const o = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c } } return o }
    const go = (i: number, b: Lane, e: number) => { const j = id.get(b)!; if (e < D[j]) { D[j] = e; P[j] = i; push([e, j]) } }
    while (heap.length) { const [d, i] = pop(), l = lanes[i]; if (d > D[i]) continue; if (i !== start && to.has(l)) { end = i; break } for (const c of l.outs) if (c.b.car) go(i, c.b, d + cost(c.b) + Math.abs(c.turn) * 2 + (c.node.kind === 'turn' ? 25 : 0)); if (l.len > 45) for (const o of beside(l)) go(i, o, d + 4) }
    if (end < 0) return []; const o: Lane[] = []; for (let i = end, k = 0; i >= 0 && k < n; i = P[i], k++) { o.push(lanes[i]); if (i === start) break } return o.reverse()
  }
  const at = ([road, t, dir]: Via): Lane | null => { const L = (by.get(road) ?? []).filter(l => l.car && !l.ring && (!dir || l.dir === dir)); if (!L.length) return null; const r = R.land.roads.find(r => r.id === road), P = r ? r.p[Math.max(0, r.s.findIndex(s => s >= r.len * t))] : null; if (!P) return L[L.length >> 1]; let b = L[0], d = 1e9; for (const l of L) for (let i = 0; i < l.x.length; i += 4) { const e = hyp(l.x[i] - P[0], l.z[i] - P[2]); if (e < d - .5) { d = e; b = l } } return b }
  const wait = R.names.places.filter(p => STOP.test(p.name)), out: Line[] = []
  for (const p of PLAN) {
    const V = p.via.map(at).filter((l): l is Lane => !!l), line: Line = { id: p.id, paint: p.paint, on: new Map(), stops: new Map(), len: 0, roads: [] }; if (V.length < 2) continue
    // round once to get into the right lanes, and once more to write it down
    let now = V[0]; for (let i = 0; i < V.length * 2; i++) { const q = V[(i + 1) % V.length], W = way(now, new Set([q, ...beside(q)])); if (!W.length) continue; now = W[W.length - 1]; if (i < V.length - 1) continue; for (let k = 0; k < W.length - 1; k++) { let s = line.on.get(W[k]); if (!s) { line.on.set(W[k], (s = new Set())); line.len += W[k].len; if (line.roads[line.roads.length - 1] !== W[k].road.id) line.roads.push(W[k].road.id) } s.add(W[k + 1]) } }
    // at most one stop for a place on every lane: the point that passes it closest, on the open road and not in a junction
    for (const l of line.on.keys() as IterableIterator<Lane>) { if (l.ring || l.len < 40) continue; const S: number[] = []; for (const q of wait) { let d = 58, s = -1; for (let i = 0; i < l.x.length; i += 2) { const e = hyp(l.x[i] - q.x, l.z[i] - q.z); if (e < d) { d = e; s = i * l.ds } } if (s < 14 || s > l.len - 22 || S.some(o => Math.abs(o - s) < 45)) continue; S.push(s) } if (S.length) line.stops.set(l, S.sort((a, b) => a - b)) }
    if (line.on.size) out.push(line)
  } return out
}
