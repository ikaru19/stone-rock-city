/* What the plot tools know about the world: land, water and roads of the LAND team (jalan.json, tanah.bin), the roads of the present town (layout.ts), and the reserved ground. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { muat } from './muat.mjs'
import { ROADS, BLOCKS } from '../../src/layout.ts'
import { TOWN_BOX } from '../../src/region/land.ts'
import { Hash, segDist, sdPoly, smoothLine, bbox, lineLen } from './geo.mjs'
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), OUT = join(ROOT, 'public/peta')
export const RANK = { main: 5, street: 4, hill: 4, lane: 2, farm: 2, path: 1 }

/** Ground that belongs to the present town (layout.ts and the houses world.ts sets along its roads). Nothing new is placed here. */
const strip = (pts, r, a = -1e9, b = 1e9, z0 = -1e9) => ({ line: pts, r, a, b, z0 })
export const OLD = [
  ...TOWN_BOX.map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]]), // the ground that world.ts still draws, as the LAND team cuts it: no plot and no alley in there
  [[-165, 134], [176, 134], [176, 153], [-165, 153]], // the row of workshops south of Jalan Biola
  ...BLOCKS.filter(b => b.use === 'sawah').map(b => b.p), // the apple hill becomes Kampung Kebun Apel (user, 24 Dec)
]
const OLDSTRIP = [strip(ROADS.find(r => r.id === 'gm').pts, 25, -386, -300), strip(ROADS.find(r => r.id === 'sp').pts, 23, -386, -300), ...['br', 'bu', 'asr'].map(id => ROADS.find(r => r.id === id)).filter(Boolean).map(r => strip(r.pts, 23, -1e9, 1e9, -212)), strip(ROADS.find(r => r.id === 'pd').pts, 23, 200, 288)]

export class Dunia {
  constructor() {
    const J = (this.jalan = JSON.parse(readFileSync(join(OUT, 'jalan.json'), 'utf8')))
    this.land = muat(); this.h = (x, z) => this.land.h(x, z, false)
    /** every road: hw = half of all ground that belongs to it, in = half of the asphalt */
    this.roads = [...J.roads.map(r => ({ id: r.id, name: r.name, spoken: r.spoken ?? r.name, kind: r.kind, w: r.w, hw: r.w / 2 + r.walk + (r.kind === 'lane' ? .15 : 0), in: r.w / 2, p: r.p.map(q => [q[0], q[2]]), y: r.p.map(q => q[1]), bridge: r.bridge ?? [] })),
      ...ROADS.map(r => ({ id: 'lama-' + r.id, name: r.name, spoken: r.name, kind: r.kind, w: r.w, hw: r.w / 2 + r.walk, in: r.w / 2, p: smoothLine(r.pts, r.kind === 'hill' ? 3 : 4), bridge: [], old: true }))]
    this.byId = new Map(this.roads.map(r => [r.id, r])); this.byName = new Map(this.roads.map(r => [r.name, r])); this.rounds = J.rounds
    this.seg = new Hash(32); const REACH = 34
    for (const r of this.roads) { r.rank = RANK[r.kind]; r.len = lineLen(r.p); for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1], m = REACH + r.hw; this.seg.add([Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], { r, a, b }) } }
    this.zones = new Map()
  }
  /** Metres to the edge of the nearest road land (negative: on it) and which road that is. 34 = far away. */
  road(x, z) {
    let d = 34, r = null; for (const s of this.seg.at(x, z)) { const q = segDist(x, z, s.a, s.b).d - s.r.hw; if (q < d) { d = q; r = s.r } }
    for (const m of this.rounds) { const q = Math.hypot(x - m.x, z - m.z) - m.r - m.road - 2; if (q < d) { d = q; r = r ?? this.roads[0] } }
    return { d, r }
  }
  /** Metres to the edge of any of these roads (list of names), up to `reach`. */
  near(names, x, z) {
    const k = names.join('|'); let h = this.zones.get(k); if (!h) { h = new Hash(64); for (const r of this.roads.filter(r => names.includes(r.name) || names.includes(r.id))) { for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1], m = 130; h.add([Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], { r, a, b }) } } this.zones.set(k, h) }
    let d = 130; for (const s of h.at(x, z)) { const q = segDist(x, z, s.a, s.b).d - s.r.hw; if (q < d) d = q } return d
  }
  /** Metres to the ground of the present town (negative: on it). */
  old(x, z) { let d = 99; for (const p of OLD) { const q = -sdPoly(p, x, z); if (q < d) d = q } for (const s of OLDSTRIP) { let q = 99; for (let i = 0; i < s.line.length - 1; i++) q = Math.min(q, segDist(x, z, s.line[i], s.line[i + 1]).d - s.r); /* cut off as a distance, not as a step: gang.mjs reads this field in coarse cells */ d = Math.min(d, Math.max(q, x - s.b - 40, s.a - 40 - x, s.z0 - z)) } return d }
  water(x, z) { return this.land.water(x, z).d }
  slope(x, z, e = 6) { return Math.hypot(this.h(x + e, z) - this.h(x - e, z), this.h(x, z + e) - this.h(x, z - e)) / (2 * e) }
  guna(x, z) { return this.land.zone(x, z) }
}
export const boxOf = bbox
