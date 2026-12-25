/* A rectangle of ground beside a road. */
import * as G from './geo.mjs'
const { clamp, norm, pointOn } = G
/** Front edge on the road land, as straight as the road allows; back v metres from the middle of the road at the front. */
export function petak(D, r, s, sg, w, d, mundur = 0) {
  const a = pointOn(r.p, Math.max(0, s - w / 2)), b = pointOn(r.p, Math.min(r.len, s + w / 2)), [tx, tz] = norm(b.x - a.x, b.z - a.z), c = pointOn(r.p, clamp(s, 0, r.len)), n = [-tz * sg, tx * sg], T = (u, v) => [c.x + tx * u + n[0] * v, c.z + tz * u + n[1] * v]; let v0 = -4
  for (let i = 0; i <= 12; i++) { let v = Math.max(v0, 0); for (; v < 40; v += .1) { const q = T(-w / 2 + w * i / 12, v); if (D.road(q[0], q[1]).d >= .02 && G.onLine(r.p, q[0], q[1]).d >= r.hw) break } v0 = Math.max(v0, v) } v0 += mundur
  const p = [T(-w / 2, v0), T(w / 2, v0), T(w / 2, v0 + d), T(-w / 2, v0 + d)]; if (G.area(p) < 0) p.reverse(); return { p, T, v0, n, t: [tx, tz], a: Math.atan2(-n[0], -n[1]), door: T(0, v0 - .4), mid: T(0, v0 + d / 2), w, d, r, s, sg }
}
