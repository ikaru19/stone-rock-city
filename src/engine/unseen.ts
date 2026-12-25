import type * as THREE from 'three'
/* ------------------------------------------------------------------ *
 *  UNSEEN: may something come or go at this spot without the player    *
 *  noticing? Not in the picture and not in it during the last seconds  *
 *  (he may turn round), or behind houses and hills, or so far away     *
 *  that it is only a few points on the screen.                         *
 * ------------------------------------------------------------------ */
/** true: something solid is between the two points */
export type Wall = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean
type Look = { x: number; z: number; fx: number; fz: number; c: number }
/** Metres: from here a car is about three points high. Seconds that a view is remembered. */
const FAR = 330, MEMORY = 3, EVERY = .25, hyp = Math.hypot
export class Unseen {
  private past: Look[] = []; private t = 0; private now: Look = { x: 0, z: 0, fx: 0, fz: 1, c: .4 }; /** the view has just jumped somewhere else: whatever is set up in this step was always there */ cut = true; /** for tests */ stats = { rays: 0, longest: 0 }
  constructor(private cam: THREE.PerspectiveCamera, private wall: Wall, private h: (x: number, z: number) => number) {}
  /** Once a step, with the camera as it was in the last picture. */
  update(dt: number) {
    const c = this.cam, e = c.matrixWorld.elements, l = hyp(e[8], e[10]) || 1, q: Look = { x: e[12], z: e[14], fx: -e[8] / l, fz: -e[10] / l, c: Math.cos(Math.min(1.5, Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect) + .16)) }; this.cut = hyp(q.x - this.now.x, q.z - this.now.z) > 45; this.now = q; if (this.cut) this.past.length = 0
    if ((this.t -= dt) <= 0) { this.t = EVERY; this.past.push(q); if (this.past.length > MEMORY / EVERY) this.past.shift() }
  }
  private inside(q: Look, x: number, z: number) { const dx = x - q.x, dz = z - q.z, d = hyp(dx, dz); return d < 7 || (d < FAR && (dx * q.fx + dz * q.fz) / d > q.c - 2.6 / d) }
  /** In the picture now, walls or not. */
  framed(x: number, z: number) { return this.inside(this.now, x, z) }
  /** The same for the last seconds. */
  lately(x: number, z: number) { if (this.inside(this.now, x, z)) return true; for (const q of this.past) if (this.inside(q, x, z)) return true; return false }
  /** Something solid hides a thing of this size from the camera: its middle and both of its sides. */
  covered(x: number, z: number, wide = 1.5, high = 1.6) {
    const t0 = performance.now(), q = this.now, y = this.cam.matrixWorld.elements[13], dx = x - q.x, dz = z - q.z, d = hyp(dx, dz) || 1, g = this.h(x, z); let hid = true; for (const [o, k] of [[1, 1], [-1, 1], [0, .45]] as const) { this.stats.rays++; if (!this.wall(q.x, y, q.z, x - (dz / d) * wide * o, g + high * k, z + (dx / d) * wide * o)) { hid = false; break } } this.stats.longest = Math.max(this.stats.longest, performance.now() - t0); return hid
  }
  /** Nobody can see something come or go here. */
  hid(x: number, z: number, wide = 1.5, high = 1.6) { return !this.lately(x, z) || this.covered(x, z, wide, high) }
}
/** Walls and hills of the whole map, as one answer. */
export function wallOf(w: { bldAt(x: number, z: number): readonly unknown[]; h(x: number, z: number): number; region?: { held: { ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number } } | null }): Wall {
  type B = { p: [number, number][]; x0: number; x1: number; z0: number; z1: number; top: number }
  const hits = (b: B, x: number, z: number) => { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return false; let on = false; const p = b.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on }
  return (ax, ay, az, bx, by, bz) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = hyp(dx, dz), n = Math.ceil(L / 2.6); for (let i = 1; i < n; i++) { const t = i / n, x = ax + dx * t, y = ay + dy * t, z = az + dz * t; for (const b of w.bldAt(x, z) as B[]) if (b.top > y && hits(b, x, z)) return true; if (i % 5 === 0 && t * L > 9 && (1 - t) * L > 9 && w.h(x, z) > y + .25) return true }
    const D = Math.hypot(dx, dy, dz) || 1; return !!w.region && w.region.held.ray(ax, ay, az, dx / D, dy / D, dz / D, D) < D - 1.2
  }
}
