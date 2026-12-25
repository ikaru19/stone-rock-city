import type { Region } from '../region/region'
import { inTown } from '../region/land'
/* ------------------------------------------------------------------ *
 *  WHERE IT IS SOFT: earth, grass and fields. Vehicles pull and hold  *
 *  worse there, each in its own way (`tanah` in angka.ts).            *
 * ------------------------------------------------------------------ */
/** Yards and squares are hard, everything that grows is not. */
const KERAS = new Set(['permukiman', 'halaman', 'batu', 'kota', 'parkir'])
/** `kota`: what the old town knows about its own fields and orchards. */
export const tanah = (R: Region | null | undefined, kota: (x: number, z: number) => boolean) => (x: number, z: number): boolean => {
  if (!R || inTown(x, z)) return kota(x, z); const r = R.land.road(x, z); if (r.d < .25) return r.r?.kind === 'path'; if (r.r && r.d < 1.2 + (r.r.walk ?? 0)) return false /* the edge of the road */; return !KERAS.has(R.land.zone(x, z, 0))
}
