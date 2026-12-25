import * as THREE from 'three'
import type { MatName } from '../buildings'
import type { TexSet } from '../textures'
import { HEMAT } from '../engine/hemat'
import { FLOOR, ROUND, STRIDE } from './blocks.ts'
import type { Solids } from './build'
import { Holds } from './holds'
import { type HouseView, HouseMaker } from './house-view'
import type { Net } from './houses.ts'
import { SQUARE } from './land'
import type { Square } from './square.ts'
/* ------------------------------------------------------------------ *
 *  HOMES: the villages on the land. Asks house-view.ts for the squares *
 *  near the player, nearest first, and answers for their walls,       *
 *  yards and stairs.                                                  *
 * ------------------------------------------------------------------ */
type XZ = { x: number; z: number }
export type Home = { key: string; ix: number; iz: number; sq: Square; net: Net | null; view: HouseView | null; /** metres that its walls and floors reach outside its square */ over: number; /** the same walls for looks, shots and the camera */ rays: Holds | null; state: 'waits' | 'made' | 'there' | 'bad'; /** a phone has asked for the complete form */ minta?: boolean }
/** Metres to the edge of a square: closer it is built, further it is taken away. */
export const HOMES = HEMAT ? { in: 300, out: 400 } : { in: 520, out: 640 }
/** On a phone a square is only complete this near; further off its simple form does. */ const DEKAT = { in: 85, out: 135 }
/** Something of a village may stand this far outside its own square. Large parks reach further: every village that arrives says how far (see reachOf). */
const OVER = 26
export class Homes {
  all = new Map<string, Home>(); group = new THREE.Group(); private busy = 0; onView: ((h: Home, on: boolean) => void) | null = null; /** for tests: longest time one arrival took, ms */ longest = 0
  constructor(private maker: HouseMaker) { this.group.matrixAutoUpdate = false }
  static maker(t: TexSet, m: Record<MatName, THREE.Material>) { return new HouseMaker(t, m as never) }
  set hour(h: number) { this.maker.hour = h }
  has(key: string) { return this.all.has(key) }
  add(sq: Square, net: Net) { if (this.all.has(sq.key) || !(sq.plots.length || sq.alleys.length || sq.land.length || sq.things.length || sq.pinggir?.length)) return; const [ix, iz] = sq.key.split('_').map(Number); this.all.set(sq.key, { key: sq.key, ix, iz, sq, net, view: null, over: 0, rays: null, state: 'waits' }) }
  /** Somebody comes back (an old save, another map) to a spot that is somebody's house or walled yard now: he would be locked in. The street in front of its gate, or null if it is free ground. */
  keluar(x: number, z: number): { x: number; z: number; a: number } | null {
    for (const h of this.all.values()) { if (Math.abs((h.ix + .5) * 250 - x) > 160 || Math.abs((h.iz + .5) * 250 - z) > 160) continue; for (const q of h.sq.plots) { if (q.id.startsWith('s-') || !q.door) continue; const o = q.home ?? { x: q.p.reduce((n, e) => n + e[0], 0) / q.p.length, z: q.p.reduce((n, e) => n + e[1], 0) / q.p.length }; let dalam = false; for (let i = 0, j = q.p.length - 1; i < q.p.length; j = i++) { const A = q.p[i], B = q.p[j]; if ((A[1] > z) !== (B[1] > z) && x < ((B[0] - A[0]) * (z - A[1])) / (B[1] - A[1]) + A[0]) dalam = !dalam } if (!dalam) continue; const u = q.door[0] - o.x, v = q.door[1] - o.z, L = Math.hypot(u, v) || 1; return { x: q.door[0] + u / L * 1.1, z: q.door[1] + v / L * 1.1, a: Math.atan2(u, v) } } } return null
  }
  drop(h: Home) { this.all.delete(h.key); if (h.view) { this.onView?.(h, false); h.view.dispose() } h.view = null }
  update(x: number, z: number, gap: (ix: number, iz: number) => number) {
    let best: Home | null = null, b = 1e9; for (const h of [...this.all.values()]) { const d = gap(h.ix, h.iz); if (d > HOMES.out) { this.drop(h); continue } if (HEMAT && h.view?.dekat && d > DEKAT.out) h.view.menjauh(); if ((h.state === 'waits' || (HEMAT && d < DEKAT.in && h.state === 'there' && !h.view!.dekat && !h.minta)) && d < b) { b = d; best = h } } if (!best || this.busy > (HEMAT ? 0 : 1)) return
    const h = best, net = h.net!; if (h.state === 'there') { h.minta = true; this.busy++; this.maker.build(h.sq, net, 'dekat').then(r => { this.busy--; h.minta = false; if (this.all.get(h.key) === h) h.view!.mendekat(r.dekat!) }, e => { this.busy--; console.error('Kampung ' + h.key + ' tidak lengkap', e) }); return }
    h.state = 'made'; if (!HEMAT) h.net = null /* the square keeps it */; this.busy++
    this.maker.make(h.sq, net, HEMAT ? b < DEKAT.in ? 'dua' : 'jauh' : undefined).then(v => { this.busy--; const t = performance.now(); if (this.all.get(h.key) !== h) { v.dispose(); return } h.view = v; h.over = reachOf(v, h.ix * SQUARE, h.iz * SQUARE); this.over = Math.max(this.over, h.over); h.rays = new Holds(raysOf(v), h.ix * SQUARE, h.iz * SQUARE); h.state = 'there'; this.group.add(v); this.onView?.(h, true); this.longest = Math.max(this.longest, performance.now() - t) }, e => { this.busy--; h.state = 'bad'; console.error('Kampung ' + h.key + ' gagal dibuat', e) })
  }
  /** Drawn as well as it will be from `d` metres? */ lengkap(h: Home, d: number) { return h.state === 'bad' || (h.state === 'there' && (!HEMAT || d > DEKAT.in * .6 || !!h.view!.dekat)) }
  /** Is everything of the village at this place there? */
  ready(ix: number, iz: number) { const h = this.all.get(ix + '_' + iz); return !h || h.state === 'there' || h.state === 'bad' }
  private on: Home[] = []; /** the furthest reach of all that are there */ private over = OVER
  private near(x: number, z: number, r: number) { const o = this.on; o.length = 0; if (!this.all.size) return o; const m = this.over + r, i0 = Math.floor((x - m) / SQUARE), i1 = Math.floor((x + m) / SQUARE), j0 = Math.floor((z - m) / SQUARE), j1 = Math.floor((z + m) / SQUARE); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const h = this.all.get(i + '_' + j); if (!h?.view) continue; const e = Math.max(OVER, h.over) + r, X = i * SQUARE, Z = j * SQUARE; if (x > X - e && x < X + SQUARE + e && z > Z - e && z < Z + SQUARE + e) o.push(h) } return o }
  floor(x: number, z: number, top: number) { let y = -Infinity; for (const h of this.near(x, z, 0)) y = Math.max(y, h.view!.blocks.floor(x, z, top)); return y }
  /** Ground of the plot here, see Blocks. */
  yard(x: number, z: number) { let y = -Infinity; for (const h of this.near(x, z, 0)) y = Math.max(y, h.view!.blocks.yard(x, z)); return y }
  rim(p: XZ, r: number, land: (x: number, z: number) => number) { let hit = false; for (const h of [...this.near(p.x, p.z, r)]) hit = h.view!.blocks.rim(p, r, (x, z, top) => Math.max(land(x, z), this.floor(x, z, top))) || hit; return hit }
  /** `over` and `under`: see Blocks.collide. */
  collide(p: XZ, r: number, over: number, under: number) { let hit = false; for (const h of this.near(p.x, p.z, r)) hit = h.view!.blocks.collide(p, r, over, under) || hit; return hit }
  tall(x: number, z: number, r: number, from: number) { let top = -Infinity; for (const h of this.near(x, z, r)) h.rays!.near(x - r, z - r, x + r, z + r, i => { const S = h.rays!.s, y0 = S.y[i * 2], y1 = S.y[i * 2 + 1]; if (y1 > top && y1 > from + .05 && y0 < Math.max(from, top) + .95 && h.rays!.gap(i, x, z, this.o).d < r) top = y1 }); return top }
  private o = { d: 0, nx: 0, nz: 0 }
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) { let best = max; const n = Math.max(1, Math.ceil(max / 9)); for (let k = 0; k < n; k++) { const a = (max * k) / n, b = (max * (k + 1)) / n; if (a > best) break; const x0 = Math.min(ox + dx * a, ox + dx * b), x1 = Math.max(ox + dx * a, ox + dx * b), z0 = Math.min(oz + dz * a, oz + dz * b), z1 = Math.max(oz + dz * a, oz + dz * b); for (const h of this.near((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0 + z1 - z0) / 2)) h.rays!.near(x0, z0, x1, z1, i => { const t = h.rays!.ray(i, ox, oy, oz, dx, dy, dz, best); if (t < best) best = t }) } return best }
}
/** How far walls and level ground of a village reach outside its square of 250 m. */
function reachOf(v: HouseView, x0: number, z0: number) { const b = v.blocks as unknown as { s: Float32Array; flat: { p: [number, number][] }[] }; let r = 0; const at = (x: number, z: number, e: number) => { r = Math.max(r, x0 - x + e, x + e - x0 - SQUARE, z0 - z + e, z + e - z0 - SQUARE) }; for (let o = 0; o < b.s.length; o += STRIDE) at(b.s[o], b.s[o + 1], b.s[o + 8] & ROUND ? b.s[o + 3] : Math.hypot(b.s[o + 3], b.s[o + 4])); for (const f of b.flat) for (const [x, z] of f.p) at(x, z, 0); return Math.min(r + .5, SQUARE) }
/** The walls and things of a village as outlines with a lower and an upper edge. Floors that only carry stay out: nobody looks against them. */
function raysOf(v: HouseView): Solids { const s = (v.blocks as unknown as { s: Float32Array }).s, at = [0], p: number[] = [], y: number[] = [], r: number[] = []; for (let o = 0; o < s.length; o += STRIDE) { const F = s[o + 8]; if (F & FLOOR) continue; if (F & ROUND) { p.push(s[o], s[o + 1]); r.push(s[o + 3]) } else { const c = Math.cos(s[o + 2]), q = Math.sin(s[o + 2]), w = s[o + 3], d = s[o + 4]; for (const [a, b] of [[-w, -d], [w, -d], [w, d], [-w, d]]) p.push(s[o] + a * c + b * q, s[o + 1] - a * q + b * c); r.push(0) } at.push(p.length / 2); y.push(s[o + 5], Math.max(s[o + 6], s[o + 7])) } return { at: Uint32Array.from(at), p: Float32Array.from(p), y: Float32Array.from(y), r: Float32Array.from(r) } }
