import type { P2 } from '../util'
import type { Flow } from './flow'
import type { Region } from './region'
import type { Alley } from './square.ts'
import type { Tools } from './streets'
/* ------------------------------------------------------------------ *
 *  GANGS: the alleys of the villages and the tracks through the        *
 *  fields as lanes for scooters, so somebody rides past there too now  *
 *  and then. Pieces that meet are one way through; it stops short of   *
 *  the big road, where nobody stands in the way.                       *
 * ------------------------------------------------------------------ */
type Node = { x: number; z: number; kind: 'turn'; ins: unknown[]; outs: unknown[]; held: Map<unknown, unknown> }
type NetPart = { nodes: unknown[]; join(n: Node): void; lane(P: unknown, road: unknown, dir: 1 | -1, idx: number, from: Node, to: Node, car: boolean): { len: number } }
type XZ = { road(x: number, z: number): { d: number } }
const hyp = Math.hypot, SIZE = 250, IN = 330, SHORT = 45
export class Gangs {
  private known = new Set<string>(); private t = 0; /** for tests */ stats = { ways: 0, metres: 0, longest: 0 }
  constructor(private R: Region, private net: unknown, private flow: Flow, private w: XZ, private T: Tools) {}
  private job: Generator<void> | null = null
  /** One village at a time and a little of it in each step, long before anybody can see it. */
  update(dt: number, x: number, z: number) {
    if (this.job) { const t0 = performance.now(); while (performance.now() - t0 < .8) if (this.job.next().done) { this.job = null; break } this.stats.longest = Math.max(this.stats.longest, performance.now() - t0); return }
    if ((this.t -= dt) > 0) return; this.t = .4; const H = this.R.homes; if (!H) return; let best: { key: string; sq: { alleys: Alley[] } } | null = null, d = IN; for (const h of H.all.values()) { if (!h.view || this.known.has(h.key)) continue; const e = hyp(Math.max(h.ix * SIZE - x, 0, x - (h.ix + 1) * SIZE), Math.max(h.iz * SIZE - z, 0, z - (h.iz + 1) * SIZE)); if (e < d) { d = e; best = h } }
    if (!best) return; this.known.add(best.key); this.job = this.lay(best.sq.alleys)
  }
  private *lay(all: Alley[]): Generator<void> {
    const free = new Set(all.filter(l => l.kind !== 'stairs' && l.w >= 1.4 && l.p.length > 1)), len = (p: P2[]) => p.reduce((s, q, i) => s + (i ? hyp(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), flat = (l: Alley) => l.p.map(q => [q[0], q[2]] as P2), steep = (l: Alley) => l.p.some((q, i) => i > 0 && Math.abs(q[1] - l.p[i - 1][1]) > .34 * Math.max(.5, hyp(q[0] - l.p[i - 1][0], q[2] - l.p[i - 1][2])))
    for (const l of [...free]) if (steep(l)) free.delete(l); for (const first of [...free].sort((a, b) => len(flat(b)) - len(flat(a)))) {
      yield; if (!free.delete(first)) continue; let way = flat(first), w = first.w; for (const end of [1, 0]) for (let n = 0; n < 8; n++) { yield // on into the piece that goes on most nearly straight ahead
        if (!end) way.reverse(); const a = way[way.length - 1], b = way[way.length - 2], ux = a[0] - b[0], uz = a[1] - b[1], ul = hyp(ux, uz) || 1; let next: { l: Alley; p: P2[] } | null = null, top = .1; for (const l of free) for (const p of [flat(l), flat(l).reverse()]) { if (hyp(p[0][0] - a[0], p[0][1] - a[1]) > 1.3) continue; const vx = p[1][0] - p[0][0], vz = p[1][1] - p[0][1], k = (ux * vx + uz * vz) / (ul * (hyp(vx, vz) || 1)); if (k > top) { top = k; next = { l, p } } } if (next) { free.delete(next.l); way = [...way, ...next.p.slice(1)]; w = Math.min(w, next.l.w) } if (!end) way.reverse(); if (!next) break
      }
      let L = len(way), a = 0, b = L; const at = (s: number): P2 => { for (let i = 1; i < way.length; i++) { const l = hyp(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]); if (s <= l || i === way.length - 1) { const t = l ? s / l : 0; return [way[i - 1][0] + (way[i][0] - way[i - 1][0]) * t, way[i - 1][1] + (way[i][1] - way[i - 1][1]) * t] } s -= l } return way[0] }
      while (a < b && this.w.road(...at(a)).d < 2.6) a += 1; while (b > a && this.w.road(...at(b)).d < 2.6) b -= 1; if (b - a < SHORT) continue; let on = 0; for (let s = a; s < b; s += 6) if (this.w.road(...at(s)).d < .3) on++; if (on > 3) continue /* runs along a road */
      const line = this.T.cutLine(way, a, b), N = this.net as NetPart, node = (q: P2): Node => { const n: Node = { x: q[0], z: q[1], kind: 'turn', ins: [], outs: [], held: new Map() }; N.nodes.push(n); return n }, A = node(line[0]), B = node(line[line.length - 1]), road = { id: 'gang-' + first.id, name: first.name ?? '', kind: 'lane', w, walk: 0, oneway: false, p: line }; for (const dir of [1, -1] as const) this.flow.join(N.lane(this.T.makePath(this.T.shift(dir > 0 ? line : [...line].reverse(), Math.min(.5, w / 5)), 1), road, dir, 0, dir > 0 ? A : B, dir > 0 ? B : A, false) as never); N.join(A); N.join(B) /* at the end they turn round: nobody stands there and waits until the player looks away */; this.stats.ways++; this.stats.metres += b - a
    }
  }
}
