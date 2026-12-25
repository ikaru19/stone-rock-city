import type { Region } from './region'
/* ------------------------------------------------------------------ *
 *  AROUND: how many shops and how many homes stand near a place, for   *
 *  whoever has to know how busy it is there. Read from the plots of    *
 *  the squares and from the shop fronts of the old town, never from    *
 *  names or coordinates.                                               *
 * ------------------------------------------------------------------ */
type XZ = { x: number; z: number }
/** What is asked of world.ts. */
export type Town = { fronts?: { a: [number, number]; b: [number, number] }[]; carts?: XZ[]; bldAt?(x: number, z: number): unknown[]; region?: Region | null }
/** Uses that people come to by the dozen. */
const SHOP = new Set(['toko', 'warung', 'pasar', 'bengkel', 'khusus']), SIZE = 250, CELL = 25, N = SIZE / CELL
type Tile = { shop: Uint8Array; home: Uint8Array; /** the plots of this square are in it */ full: boolean }
export class Around {
  private tiles = new Map<string, Tile>(); private town = new Map<number, number>()
  constructor(private w: Town) { const put = (x: number, z: number, n: number) => { const k = this.key(x, z); this.town.set(k, (this.town.get(k) ?? 0) + n) }; for (const f of w.fronts ?? []) put((f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2, 1); for (const c of w.carts ?? []) put(c.x, c.z, 1) }
  private key(x: number, z: number) { return Math.floor(x / CELL) * 65536 + Math.floor(z / CELL) }
  private tile(i: number, j: number): Tile {
    const id = i + '_' + j; let t = this.tiles.get(id); if (t?.full) return t; const sq = this.w.region?.homes?.all.get(id)?.sq; if (t && !sq) return t
    t = { shop: new Uint8Array(N * N), home: new Uint8Array(N * N), full: !!sq }; for (const p of sq?.plots ?? []) { if (!p.home && !SHOP.has(p.use)) continue; const x = p.home?.x ?? p.door[0], z = p.home?.z ?? p.door[1], a = Math.floor(x / CELL) - i * N, b = Math.floor(z / CELL) - j * N; if (a < 0 || b < 0 || a >= N || b >= N) continue; const o = SHOP.has(p.use) ? t.shop : t.home; if (o[a * N + b] < 250) o[a * N + b]++ }
    if (this.tiles.size > 260) this.tiles.clear(); this.tiles.set(id, t); return t
  }
  /** Within about forty metres. `sure`: false while the plots here are not loaded yet. */
  at(x: number, z: number, o: { shops: number; homes: number; sure: boolean }) {
    o.shops = o.homes = 0; o.sure = true; const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) {
      const I = Math.floor(i / N), J = Math.floor(j / N), t = this.tile(I, J), k = (i - I * N) * N + (j - J * N); o.shops += t.shop[k] + (this.town.get(i * 65536 + j) ?? 0) * 1.4 /* the fronts of the old town are wider */; o.homes += t.home[k]; if (i === a && j === b && !t.full) o.sure = false
      const H = this.w.bldAt?.((i + .5) * CELL, (j + .5) * CELL); if (H?.length) o.homes += Math.min(3, H.length)
    } return o
  }
}
