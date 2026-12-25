import type { Ride, Spot } from '../game/types'
import { SQUARE, inTown } from './land'
import type { Region } from './region'
/* ------------------------------------------------------------------ *
 *  PARKING: scooters under the porches of the houses near the player. *
 *  They are those of the old town: while it is out of sight they      *
 *  stand out here, and they are back before anybody can see it again. *
 *  Whatever the player has ridden is left alone.                      *
 * ------------------------------------------------------------------ */
type Rides = { all: Ride[]; riding: Ride | null; put(r: Ride, at: Spot): void }
type Place = Spot & { key: string }
/** Metres: spots closer than this are filled, vehicles further than AWAY from the player may be sent for. */
const FILL = 135, AWAY = 175, MOST = 170
const hyp = Math.hypot, share = (h: number) => (h > 7.5 && h < 15.5 ? .42 : h > 18.5 || h < 5.5 ? .85 : .62)
export class Parking {
  private at = new Map<Ride, Place>(); private used = new Set<string>(); private t = 0; private turn = 0; /** for tests */ stats = { out: 0, longest: 0 }
  constructor(private R: Region, private rides: Rides, private homes: Map<Ride, Spot>, private hidden: (x: number, z: number) => boolean) {}
  update(dt: number, x: number, z: number, hour: number) {
    if ((this.t -= dt) > 0) return; this.t = .1; const t0 = performance.now(), D = (o: { x: number; z: number }) => hyp(o.x - x, o.z - z), unseen = (o: { x: number; z: number }, far: number) => D(o) > far || (D(o) > 30 && this.hidden(o.x, o.z))
    // somebody took it, or it was knocked away: it is no longer one of ours
    for (const [r, p] of this.at) if (r.driver || r === this.rides.riding || hyp(r.x - p.x, r.z - p.z) > .8) { this.at.delete(r); this.used.delete(p.key) }
    let n = 3; const out = !inTown(x, z)
    if (++this.turn % 2 || !out) for (const [r, p] of this.at) { if (!n) break; const h = this.homes.get(r)!, close = D(h) < AWAY + 60; if (!(close || D(p) > AWAY * 1.6) || !unseen(p, 110) || !unseen(h, 110)) continue; this.at.delete(r); this.used.delete(p.key); this.rides.put(r, h); n-- }
    if (out && n && this.at.size < MOST) {
      const best: (Place & { d: number })[] = [], k = share(hour), i0 = Math.floor((x - FILL) / SQUARE), i1 = Math.floor((x + FILL) / SQUARE), j0 = Math.floor((z - FILL) / SQUARE), j1 = Math.floor((z + FILL) / SQUARE)
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const p = this.R.homes?.all.get(i + '_' + j)?.view?.data.parks; if (p) for (let q = 0; q < p.length; q += 3) { const s = { x: p[q], z: p[q + 1] }, d = D(s); if (d > FILL || this.R.land.road(s.x, s.z).d < .75 /* no wheel on the asphalt */) continue; const v = Math.sin(s.x * 12.9898 + s.z * 78.233) * 43758.5453, key = i + '_' + j + ':' + q; if (v - Math.floor(v) > k || this.used.has(key) || !unseen(s, 110)) continue; best.push({ ...s, a: p[q + 2], key, d }) } }
      if (best.length) { best.sort((a, b) => a.d - b.d); let b = 0; for (const [r, h] of this.homes) { if (!n || b >= best.length) break; if (r.car || r.owner !== 'someone' || r.driver || r === this.rides.riding || this.at.has(r) || D(h) < AWAY + 60 || hyp(r.x - h.x, r.z - h.z) > .8) continue; const s = best[b++]; this.at.set(r, s); this.used.add(s.key); this.rides.put(r, s); n-- } }
    }
    this.stats.out = this.at.size; this.stats.longest = Math.max(this.stats.longest, performance.now() - t0)
  }
}
