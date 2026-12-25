/* What the plot tools know about the world: land, water and roads of the LAND team (jalan.json, tanah.bin), the roads of the present town (layout.ts), and the reserved ground. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { muat } from './muat.mjs'
import { ROADS } from '../../src/layout.ts'
import { TOWN_BOX } from '../../src/region/land.ts'
import { Hash, segDist, sdPoly, smoothLine, bbox, lineLen } from './geo.mjs'
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), OUT = join(ROOT, 'public/peta')
export const RANK = { main: 5, street: 4, hill: 4, lane: 2, farm: 2, path: 1 }

/** Ground that belongs to the present town: the boxes that world.ts still draws, as the LAND team cuts them, and the row of workshops south of Jalan Biola. No plot and no alley in there. */
export const OLD = [...TOWN_BOX.map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]]), [[-165, 134], [176, 134], [176, 153], [-165, 153]]]

/** Ground that landmarks and the roadside kit have before anybody else (tapak.mjs). */
export const tapak = () => JSON.parse(readFileSync(join(ROOT, 'docs/peta-besar/tapak.json'), 'utf8'))
export class Dunia {
  /** polos: without the strips of trees, drains and lamps beside the roads */
  constructor({ polos = false } = {}) {
    const J = (this.jalan = JSON.parse(readFileSync(join(OUT, 'jalan.json'), 'utf8')))
    this.land = muat(); this.h = (x, z) => this.land.h(x, z, false)
    /** every road: hw = half of all ground that belongs to it, in = half of the asphalt; both without the green strip in the middle: md = half of that strip at every point of p, see mid() */
    this.roads = [...J.roads.map((r, i) => ({ md: this.land.roads[i].md, kampung: r.kampung, district: r.district, id: r.id, name: r.name, spoken: r.spoken ?? r.name, kind: r.kind, w: r.w, hw: r.w / 2 + r.walk + (r.kind === 'lane' ? .15 : 0), in: r.w / 2, p: r.p.map(q => [q[0], q[2]]), y: r.p.map(q => q[1]), bridge: r.bridge ?? [] })),
      ...ROADS.map(r => ({ id: 'lama-' + r.id, name: r.name, spoken: r.name, kind: r.kind, w: r.w, hw: r.w / 2 + r.walk, in: r.w / 2, p: smoothLine(r.pts, r.kind === 'hill' ? 3 : 4), bridge: [], old: true }))]
    this.byId = new Map(this.roads.map(r => [r.id, r])); this.byName = new Map(this.roads.map(r => [r.name, r])); this.rounds = J.rounds
    /** the grass between the arms of a junction belongs to the road */ this.pulau = (J.islands ?? []).map(m => ({ p: m.p, r: this.roads[0] }))
    this.seg = new Hash(32); const REACH = 34
    for (const r of this.roads) { r.rank = RANK[r.kind]; r.len = lineLen(r.p); for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1], m = REACH + r.hw + (r.md ? 4 : 0); this.seg.add([Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], { r, a, b, m0: r.md?.[i] ?? 0, m1: r.md?.[i + 1] ?? 0 }) } }
    /* where trees, a drain or lamps stand along a road, the plots begin behind them */
    if (!polos) for (const v of tapak().verge) { const r = this.byId.get(v.r); if (!r) continue; for (let i = 0; i < v.p.length - 1; i++) { const a = v.p[i], b = v.p[i + 1], m = REACH + v.w; this.seg.add([Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], { r: this.byId.get(v.r), a, b, m0: v.w - r.hw, m1: v.w - r.hw }) } }
    this.zones = new Map()
  }
  /** Metres to the edge of the nearest road land (negative: on it) and which road that is. 34 = far away. */
  road(x, z) {
    let d = 34, r = null; for (const s of this.seg.at(x, z)) { const e = segDist(x, z, s.a, s.b), q = e.d - s.r.hw - s.m0 - (s.m1 - s.m0) * e.t; if (q < d) { d = q; r = s.r } }
    for (const p of this.pulau) { const q = -sdPoly(p.p, x, z); if (q < d) { d = q; r = r ?? p.r } }
    for (const m of this.rounds) { const q = Math.hypot(x - m.x, z - m.z) - m.r - m.road - 2; if (q < d) { d = q; r = r ?? this.roads[0] } }
    return { d, r }
  }
  /** Half of the green strip in the middle of road r, s metres from its start. */
  mid(r, s) { if (!r?.md) return 0; for (let i = 0, k = 0; i < r.p.length - 1; i++) { const L = Math.hypot(r.p[i + 1][0] - r.p[i][0], r.p[i + 1][1] - r.p[i][1]); if (k + L >= s) return r.md[i] + (r.md[i + 1] - r.md[i]) * Math.min(1, Math.max(0, (s - k) / (L || 1))); k += L } return r.md[r.md.length - 1] }
  /** Metres to the edge of any of these roads (list of names), up to `reach`. */
  near(names, x, z) {
    const k = names.join('|'); let h = this.zones.get(k); if (!h) { h = new Hash(64); for (const r of this.roads.filter(r => names.includes(r.name) || names.includes(r.id))) { for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1], m = 130; h.add([Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], { r, a, b }) } } this.zones.set(k, h) }
    let d = 130; for (const s of h.at(x, z)) { const q = segDist(x, z, s.a, s.b).d - s.r.hw; if (q < d) d = q } return d
  }
  /** Metres to the ground of the present town (negative: on it). */
  old(x, z) { let d = 99; for (const p of OLD) { const q = -sdPoly(p, x, z); if (q < d) d = q } return d }
  water(x, z) { return this.land.water(x, z).d }
  slope(x, z, e = 6) { return Math.hypot(this.h(x + e, z) - this.h(x - e, z), this.h(x, z + e) - this.h(x, z - e)) / (2 * e) }
  guna(x, z) { return this.land.zone(x, z) }
}
export const boxOf = bbox

/** Where a plot meets its road: the door point goes to the edge of the ground of the road itself, across the strip of trees or the drain, so that the driveway ends at the asphalt. P: Dunia without the strips (polos). Gives [door, id of the road that is really there]. */
export function pintuDiJalan(P, door, road) {
  let [x, z] = door, q = P.road(x, z), r = P.byId.get(road); if (!q.r || q.d > 9) return [door, road]
  for (let k = 0; k < 6 && q.d > -.2; k++) { const e = .2, gx = (P.road(x + e, z).d - P.road(x - e, z).d) / (2 * e), gz = (P.road(x, z + e).d - P.road(x, z - e).d) / (2 * e), l = Math.hypot(gx, gz) || 1, m = Math.min(q.d + .3, 1.2); x -= gx / l * m; z -= gz / l * m; q = P.road(x, z) }
  const jauh = r ? Math.min(...r.p.slice(1).map((b, i) => segDist(x, z, r.p[i], b).d)) - r.hw - (r.md ? Math.max(...r.md) : 0) : 9; return [[Math.round(x * 100) / 100, Math.round(z * 100) / 100], jauh < .6 ? road : q.r.id ?? road]
}
