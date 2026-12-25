import { inTown } from './land'
import type { Region } from './region'
/** What player.ts asks about the land around the old town: the same questions Space answers inside it. */
export type Outside = {
  floor(x: number, z: number, top: number): number; ray(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number): number; push(p: { x: number; z: number }, y: number, r: number, low: number): boolean
  tall(x: number, z: number, r: number, from: number): number; ready(x: number, z: number): boolean; leaves(x: number, y: number, z: number): boolean; water(x: number, z: number): number; inTown(x: number, z: number): boolean
}
/** Metres to the edge of the old town for somebody inside it, 9 = nowhere near. */
const rim = (x: number, z: number) => { const M = 4; if (inTown(x + M, z) && inTown(x - M, z) && inTown(x, z + M) && inTown(x, z - M)) return 9; for (let s = .4; s <= M; s += .4) if (!inTown(x + s, z) || !inTown(x - s, z) || !inTown(x, z + s) || !inTown(x, z - s)) return s; return 9 }
/** The last metres of a street before the edge. The town stops laying asphalt and pavement a little early and the new land draws the rest, so wheels and feet used to fall through a slot of a hand's depth there: here is the floor, and it leads from the height of the one to that of the other. */
const seam = (R: Region, x: number, z: number, top: number) => {
  if (!R.town) return -Infinity; const e = rim(x, z); if (e > 4) return -Infinity; const q = R.town.road(x, z), k = q.d < 0 ? 0 : R.land.kerb(x, z); if (!q.r || (q.d >= 0 && (!k || q.d > q.r.walk)) || R.land.road(x, z).d > 4) return -Infinity
  const a = R.town.h(x, z) + (q.d < 0 ? .11 : .24), b = R.land.h(x, z) + k, y = a + (b - a) * (1 - e / 4.4); return y <= top ? y : -Infinity }
export const outsideOf = (R: Region): Outside => ({
  inTown, ready: R.ready, floor: (x, z, top) => { if (inTown(x, z)) return seam(R, x, z, top); const h = R.h(x, z), f = R.held.floor(x, z, top); return h <= top && h > f ? h : f },
  ray: (o, d, max) => (inTown(o.x, o.z) && inTown(o.x + d.x * max, o.z + d.z * max) ? max : R.held.ray(o.x, o.y, o.z, d.x, d.y, d.z, max)),
  push: (p, y, r, low) => R.held.push(p, y, r, low), tall: (x, z, r, from) => R.held.tall(x, z, r, from), leaves: (x, y, z) => R.wood?.leaves(x, y, z) ?? false,
  water: (x, z) => { if (inTown(x, z)) return -Infinity; const w = R.land.water(x, z); return w.d < 0 ? w.y : -Infinity },
})
