import { inTown } from './land'
import type { Region } from './region'
/** What player.ts asks about the land around the old town: the same questions Space answers inside it. */
export type Outside = {
  floor(x: number, z: number, top: number): number; ray(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number): number; push(p: { x: number; z: number }, y: number, r: number, low: number): boolean
  tall(x: number, z: number, r: number, from: number): number; ready(x: number, z: number): boolean; leaves(x: number, y: number, z: number): boolean; water(x: number, z: number): number; inTown(x: number, z: number): boolean
}
export const outsideOf = (R: Region): Outside => ({
  inTown, ready: R.ready, floor: (x, z, top) => { if (inTown(x, z)) return -Infinity; const h = R.h(x, z), f = R.held.floor(x, z, top); return h <= top && h > f ? h : f },
  ray: (o, d, max) => (inTown(o.x, o.z) && inTown(o.x + d.x * max, o.z + d.z * max) ? max : R.held.ray(o.x, o.y, o.z, d.x, d.y, d.z, max)),
  push: (p, y, r, low) => R.held.push(p, y, r, low), tall: (x, z, r, from) => R.held.tall(x, z, r, from), leaves: (x, y, z) => R.wood?.leaves(x, y, z) ?? false,
  water: (x, z) => { if (inTown(x, z)) return -Infinity; const w = R.land.water(x, z); return w.d < 0 ? w.y : -Infinity },
})
