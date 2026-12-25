import { Rng, clamp, lerp, smooth } from '../../util'
import type { Person } from '../../people'
import type { Ride } from '../types'
import type { Asap, Bunyi, Tuan } from './alas'
/* ------------------------------------------------------------------ *
 *  ENGINES AND COLD AIR: metal that ticks while it cools after a      *
 *  long ride, exhausts that smoke on a cold morning, and the breath   *
 *  of whoever stands close enough to see it. Also knows how warm a    *
 *  bonnet still is, which matters to the cat.                         *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min } = Math
/** metres after which an engine ticks, and how long it does, s */
const JAUH = 350, LAMA = 20
type Hangat = { m: number; k: number }
export class Mesin {
  private of = new Map<Ride, Hangat>(); private last: Ride | null = null; private tik: { r: Ride; t: number; n: number } | null = null; private r = new Rng(90); private near: { p: Person; f: number }[] = []; private nearT = 0; private clock = 0; /** for tests */ stats = { tik: [] as number[], asap: 0, napas: 0 }
  constructor(private T: Tuan, private asap: Asap, private bunyi: Bunyi) {}
  /** How warm the engine still is, 0..1. Now and then a neighbour has only just come home. */
  panas(r: Ride) { const q = this.of.get(r); if (q) return q.k; if (!r.car || r.owner === 'player' || r.dinas) return 0; const h = this.T.sky.time % 24, s = sin(r.id * 12.9898 + Math.floor(h / 3) * 78.233 + this.T.state.d.day * 3.7) * 43758.5453; return h > 6 && h < 22 && s - Math.floor(s) < .16 ? .55 : 0 }
  /** 0 mild .. 1 a cold morning */
  get dingin() { const h = ((this.T.sky.time % 24) + 24) % 24; return smooth(3.8, 4.8, h) * smooth(8.2, 6.8, h) }
  update(dt: number) {
    const T = this.T, V = T.driving(); this.clock += dt; for (const [r, q] of this.of) if (r !== V && (q.k -= dt / 300) <= 0) this.of.delete(r)
    if (V) { let q = this.of.get(V); if (!q) this.of.set(V, (q = { m: 0, k: 0 })); q.m += abs(V.speed) * dt; q.k = min(1, q.k + dt / 90 + (abs(V.speed) * dt) / 700); if (this.tik?.r === V) this.tik = null }
    if (this.last && this.last !== V) { const q = this.of.get(this.last); if (q) { if (q.m > JAUH) { this.tik = { r: this.last, t: 0, n: .5 }; this.stats.tik.length = 0 } q.m = 0 } } this.last = V
    const k = this.tik; if (k) { k.t += dt; if (k.t > LAMA || !T.rides.all.includes(k.r)) this.tik = null; else if ((k.n -= dt) < 0) { const u = k.t / LAMA; k.n = lerp(.26, 2.5, u ** 1.25) * this.r.range(.7, 1.3); this.stats.tik.push(+k.t.toFixed(2)); this.bunyi.tik(T.near(k.r.x, k.r.z, 9) * lerp(1, .55, u)) } }
    const c = this.dingin; if (c > .05) { this.knalpot(dt, c); this.napas(dt, c) }
  }
  private hembus(g: { position: { x: number; y: number; z: number } }, x: number, y: number, z: number, v: number, a: number, c: number, big: number) { const e = g.position, s = sin(a), q = cos(a), r = this.r, X = e.x + q * x + s * z, Y = e.y + y, Z = e.z - s * x + q * z, w = v * .3 - r.range(.18, .5); this.asap.tambah(X, Y, Z, s * w + r.range(-.06, .06), r.range(.0, .12), q * w + r.range(-.06, .06), big * r.range(.8, 1.25), r.range(.8, 1.5), c * .2 / (1 + abs(v) * .12)); this.stats.asap++ }
  /** Thin smoke behind every engine that runs close by. */
  private knalpot(dt: number, c: number) {
    const T = this.T, V = T.driving(), P = T.pos, one = (g: Parameters<Mesin['hembus']>[0], car: { m: { spec: { L: number; W: number; R: number } } } | undefined, x: number, z: number, a: number, v: number) => { const d = hypot(x - P.x, z - P.z); if (d > 30 || !this.r.chance(dt * 16 * (1.1 - d / 34))) return; if (car) this.hembus(g, car.m.spec.W * .28, car.m.spec.R * .85, -car.m.spec.L / 2 - .04, v, a, c, .1); else this.hembus(g, -.14, .33, -.92, v, a, c, .075) }
    if (V) one(V.g, V.car, V.x, V.z, V.heading, V.speed); for (const m of T.traffic.movers) if (abs(m.fx - P.x) < 34 && abs(m.fz - P.z) < 34) one(m.g, m.car, m.fx, m.fz, m.heading, m.v)
  }
  /** Breath: a small cloud from the mouth every few seconds, quicker for whoever has been running. */
  private napas(dt: number, c: number) {
    const T = this.T, P = T.pos; if ((this.nearT -= dt) < 0) { this.nearT = .4; this.near.length = 0; if (!T.driving()) this.near.push({ p: T.me, f: 0 }); for (const a of T.people.near(P.x, P.z, 12, true)) if (this.near.length < 12 && a.p.g.visible) this.near.push({ p: a.p, f: (a.p.look.seed % 97) / 97 }) }
    for (const { p, f } of this.near) { const run = p.speed > 2.4, T0 = run ? 1.1 : 3.1, u = ((this.clock + f * T0) % T0) / T0, out = u < (run ? .4 : .2); if (!out || !this.r.chance(dt * 9)) continue; const e = p.bones[4]?.matrixWorld.elements; if (!e) continue; const x = e[12] + e[8] * .15 - e[4] * 0 + e[4] * .02, y = e[13] + e[9] * .15 + e[5] * .02, z = e[14] + e[10] * .15 + e[6] * .02, l = hypot(e[8], e[10]) || 1, s = e[8] / l, q = e[10] / l, v = p.speed; this.asap.tambah(x, y, z, s * (.5 + v), -.05, q * (.5 + v), .075, this.r.range(.7, 1.15), c * .3 * clamp(1.2 - v * .1, .4, 1)); this.stats.napas++ }
  }
  calm() { this.tik = null; this.last = null }
}
