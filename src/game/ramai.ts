import * as THREE from 'three'
import { type P2, inPoly } from '../util'
import { inTown } from '../region/land'
import { casting } from './casting'
import type { CastLook } from '../cast'
import type { Look } from '../people'
import type { Walker } from '../traffic'
import type { Rest } from '../region/rest'
/* ------------------------------------------------------------------ *
 *  RAMAI: keeps the streets full where the player is about to look.   *
 *  Everybody on foot is one group: whoever is of no more use behind   *
 *  the player becomes somebody else further on, round a corner, in an *
 *  alley, beside a warung. Nobody comes or goes in sight. What a      *
 *  street needs follows from its homes, its shops and the hour, never *
 *  from places on the map.                                            *
 * ------------------------------------------------------------------ */
type Way = NonNullable<Walker['way']>
type Road = { d: number; r: { kind?: string; w: number } | null }
type At = { x: number; z: number }
/** 0 outside the picture, 1 in sight, 2 inside the picture but behind a wall. */
export type See = (x: number, y: number, z: number) => 0 | 1 | 2
type Wall = { p: P2[]; top: number; x0: number; x1: number; z0: number; z1: number }
/** Looks from the camera to a body: houses of the old town by their outline, those of the land by their walls. Cheap enough for some fifty questions a frame. */
export function seeing(cam: THREE.PerspectiveCamera, town: { bldAt(x: number, z: number): Wall[] }, held: { ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number } | null): See {
  const V = new THREE.Vector3(); return (x, y, z) => {
    const P = cam.position, t = Math.tan((cam.fov * Math.PI) / 360); V.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const f = -V.z; if (f < -1 || abs(V.x) > f * t * cam.aspect * 1.12 + 1.6 || abs(V.y) > f * t * 1.2 + 2) return 0
    const dx = x - P.x, dy = y - P.y, dz = z - P.z, L = hypot(dx, dy, dz); if (L < 3 || L > 420) return 1; const a = inTown(P.x, P.z), b = inTown(x, z); if ((!a || !b) && held && held.ray(P.x, P.y, P.z, dx / L, dy / L, dz / L, L) < L - .9) return 2
    if (a || b) for (let k = 2; k < L - 1; k += 1.6) { const q = k / L, X = P.x + dx * q, Y = P.y + dy * q, Z = P.z + dz * q; for (const w of town.bldAt(X, Z)) if (Y < w.top && X > w.x0 && X < w.x1 && Z > w.z0 && Z < w.z1 && inPoly(w.p, X, Z)) return 2 } return 1
  }
}
/** What is needed of class Crowd in traffic.ts. */
export type Host = { walkers: Walker[]; ways: Way[]; here: Way[] | null; heart: At; put(q: Walker, y: Way, s: number, j: number): void; spot(y: Way, s: number, lat: number): At & { tx: number; tz: number }; isOpen(y: Way, i: number, j: number): boolean; recast(q: Walker): void; dress(q: Walker, look: CastLook): void; close(x: number, z: number, r: number): { look: Look }[]; tight(q: At): boolean; wake(q: Walker): void; call(): Walker | null }
/** About twenty metres of footpath: how many people it wants now, and how many it has. */
type Bit = { y: Way; i: number; s0: number; s1: number; x: number; z: number; base: number; home: number; shop: number; road: unknown; look: number; want: number; /** the same in whole people */ goal: number; have: number; luck: number }
type Tied = { role: Walker['role']; x: number; z: number; y: number; face: number | null; a: number }
const { hypot, abs, min, max, floor } = Math, BIT = 20, /** nobody can see somebody appear from here on */ FAR = 195, REACH = 340
/** People for every 100 m of path where nobody lives. */
const BASE: Record<string, number> = { main: 2.9, street: 1, lane: .45, hill: 1.1 }, /** for every home near by, and for shops: a few shops bring a few people, a row of them brings a crowd */ HOMES = .62, SHOPS = 4.4
/** Homes: out in the morning, inside at noon, out again before sunset. Shops: from morning until late. */
const HOME = [[0, .06], [4, .1], [5.5, .7], [7, 1], [9, .9], [11, .7], [13.5, .65], [15.5, 1], [18, 1], [20, .7], [22, .4], [24, .06]], SHOP = [[0, .1], [5, .25], [7, .75], [9, .9], [12, 1], [15, .95], [17, 1], [21, 1], [22.5, .5], [24, .1]]
const curve = (T: number[][], h: number) => { let i = 1; while (T[i][0] < h && i < T.length - 1) i++; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * min(1, max(0, (h - a) / (b - a))) }
export class Ramai {
  /** share of the people who may be at rest */ share = .45; /** for tests */ stats = { moves: 0, need: 0, tied: 0, ms: 0 }
  private bits = new WeakMap<Way, Bit[]>(); private live: Bit[] = []; private tied = new Map<Walker, Tied>(); private T = 0; private fast = 0; private slow = 0; /** right after a jump over the map everything may change at once */ private open = 0
  private x = NaN; private z = 0; /** metres a second of whoever plays */ vx = 0; vz = 0; private hx = 0; private hz = 1; private v = 0; private road: unknown = null
  constructor(private C: Host, private see: See, private roadAt: (x: number, z: number) => Road, private rest: Rest | null, private r: { next(): number; chance(p: number): boolean }) {}
  /** The first second after a jump: everybody is still being sent to where they belong. */ get filling() { return this.T - this.jumped < 1 }
  private jumped = -9; private hung = false; private late = 0; /** The land round a new place is still being built. */ busy: () => boolean = () => false; /** Something hangs before the picture: nobody sees what changes. */ covered: () => boolean = () => false
  /** `ax`, `az`: the way the camera looks. */
  update(dt: number, x: number, z: number, ax: number, az: number) {
    const t0 = performance.now(), jump = !(hypot(x - this.x, z - this.z) < 40); this.T += dt; if (jump) { this.open = 1.2; this.jumped = this.T; this.late = 0; this.vx = this.vz = 0; this.slow = this.fast = 0 } else if (dt > 0) { const k = 1 - Math.exp(-dt * 2.5); this.vx += ((x - this.x) / dt - this.vx) * k; this.vz += ((z - this.z) / dt - this.vz) * k }
    this.x = x; this.z = z; const v = (this.v = hypot(this.vx, this.vz)); { const k = min(1, max(0, (v - 1.5) / 3)), hx = ax * (1 - k) + (this.vx / (v || 1)) * k, hz = az * (1 - k) + (this.vz / (v || 1)) * k, l = hypot(hx, hz) || 1; this.hx = hx / l; this.hz = hz / l }
    this.watch(); if ((this.slow -= dt) <= 0) { this.slow = .3; this.weigh() } if ((this.fast -= dt) <= 0) { this.fast = .1; this.home(); this.move(this.open > 0 ? 20 : v > 9 ? 3 : 2) } this.open -= dt; if (this.covered()) this.hung = true; else if (this.hung) { this.hung = false; this.open = 0 } /* the picture is there: from now on nobody comes or goes in sight */ if (this.hung || (this.open > 0 && v < 3 && this.busy() && (this.late += dt) < 2.5)) this.open = max(this.open, .6); this.stats.ms = max(this.stats.ms * .999, performance.now() - t0)
  }
  /** How much the player will have of somebody here in the next seconds, 0..1. The faster they go, the further ahead it counts. `same` = beside the road they are on: there it counts beyond FAR, because on an open road that is the only place where somebody can come from. */
  look(x: number, z: number, same = false, /** in an alley: the player may turn in there, and then it is too late to send somebody */ gang = false) {
    const dx = x - this.x, dz = z - this.z, f = dx * this.hx + dz * this.hz, e = abs(dx * this.hz - dz * this.hx), d = hypot(dx, dz), lead = max(80 + this.v * 11, same ? 235 + this.v * 4 : 0), /** on foot or standing still they may set off either way, and from a parked scooter they look at a fence: the whole street counts */ slow = same && this.v < 4 && d < 240 ? .8 : 0, back = max(slow, Math.exp(-d / 42) * (this.v > 5 ? .35 : .7)); if (d > REACH + 30) return 0; if (f < -8) return back
    const side = 1 / (1 + (e / ((same ? 60 : gang && d < 130 ? 44 : 20) + .24 * f)) ** 2); return max(back, side * (f < lead ? 1 : Math.exp(-(f - lead) / 45)))
  }
  private cut(y: Way) {
    let b = this.bits.get(y); if (b) return b; b = []; const n = max(1, Math.round(y.len / BIT)), shop = (y as Way & { shop?: number[] }).shop; for (let k = 0; k < n; k++) { const s0 = (k * y.len) / n, s1 = ((k + 1) * y.len) / n, i = min(y.p.length - 1, Math.round((s0 + s1) / 2 / y.ds)), [x, z] = y.p[i], q = this.roadAt(x, z), S0 = shop?.[i] ?? 0, S = max(S0 * .3, S0 - this.served(x, z) * .3); b.push({ y, i, s0, s1, x, z, base: BASE[y.lane ? 'lane' : q.r?.kind ?? 'street'] ?? .9, home: max(0, y.pull[i] - S0 - .12), shop: S, road: q.r, look: 0, want: 0, goal: 0, have: 0, luck: this.r.next() }) }
    this.bits.set(y, b); return b
  }
  /** The alley the player is in, when they are not on a road. */ private path: Way | null = null
  private under() { let d = 7, y: Way | null = null; for (const b of this.near) { if (!b.y.lane) continue; const l = hypot(b.x - this.x, b.z - this.z); if (l > 16) continue; for (let k = Math.floor(b.s0 / b.y.ds), e = min(b.y.p.length - 1, Math.ceil(b.s1 / b.y.ds)); k <= e; k++) { const g = hypot(b.y.p[k][0] - this.x, b.y.p[k][1] - this.z); if (g < d) { d = g; y = b.y } } } return y }
  private near: Bit[] = []
  private own(b: Bit) { return this.path ? b.y === this.path : b.road === this.road }
  /** What every piece of path round the player wants now. */
  private weigh() {
    this.near = this.live.filter(b => abs(b.x - this.x) < 16 && abs(b.z - this.z) < 16); const L = this.live, h = casting.hour, H = curve(HOME, h), S = curve(SHOP, h), all = .3 + .7 * max(H, S), quiet = .3 + .7 * H; L.length = 0; const q0 = this.roadAt(this.x, this.z); this.road = q0.r; this.path = q0.d > 1.5 || q0.r?.kind === 'lane' ? this.under() : null; const far = hypot(this.C.heart.x - this.x, this.C.heart.z - this.z) > 150; let need = 0
    for (const W of [this.C.ways, this.C.here ?? []]) for (const y of W) { const p = y.p, m = p[p.length >> 1]; if (hypot(m[0] - this.x, m[1] - this.z) > REACH + y.len / 2) continue; for (const b of this.cut(y)) { if ((b.look = this.look(b.x, b.z, this.own(b), y.lane)) < .04) continue; b.have = 0; b.want = ((this.own(b) ? min(1.8, max(1, .7 / this.sight)) * (b.y.lane ? 1.8 : 1) : 1) * (min(8, b.base * (b.shop > .15 ? all : quiet) + b.home * HOMES * H + b.shop ** 1.5 * SHOPS * S) * (b.s1 - b.s0)) / 100) * b.look; if (!far && abs(b.x - this.C.heart.x) + abs(b.z - this.C.heart.z) < 130) b.want *= .6; need += b.want; L.push(b) } }
    this.stats.need = need; let own = 0; for (const q of this.C.walkers) { if ((q.role === 'plaza' || q.role === 'square' || q.role === 'sit') && !this.off(q, 20)) own++; if (q.role === 'street' && !q.lead && q.way) { const b = this.bits.get(q.way)?.[min(this.bits.get(q.way)!.length - 1, floor((q.s / q.way.len) * this.bits.get(q.way)!.length))]; if (b) b.have += q.party ? q.party.of.length : 1 } }
    this.room = Math.ceil(need * 1.15 + min(this.rest?.stats.open ?? 0, this.sit(this.top)) + own + 12); const full = min(this.top, this.room), k = min(1.1, max(.2, (full - own - min(this.rest?.stats.open ?? 0, this.sit(full))) / (need || 1))); for (const b of L) { b.want *= k; if (this.r.chance(.004)) b.luck = this.r.next(); b.goal = floor(b.want + b.luck) } if (h > 5 && h < 22.5) this.nobody(); this.rest?.weigh(this.x, this.z, h, (s, r) => this.look(s.x, s.z, r === this.road && !!r && !s.lane, s.lane))
    const late = this.rest?.crowded(); if (this.rest) for (const q of this.rest.people) if (q === late || (this.rest.over(q) && this.r.chance(.03))) { const out = this.rest.wayOut(q); this.free(q); q.role = 'street'; q.way = null; q.legs = out; q.up = out.length > 0; q.after = null; break } // time to go: they get up and walk off
  }
  /** Chance leaves some roads empty: on the road the player is on somebody walks by day in every 130 m, and in every 50 m where people live: that is three seconds at 60 km/h. */
  private nobody() {
    let homes = 0, shops = 0; for (const b of this.live) if (this.own(b) && hypot(b.x - this.x, b.z - this.z) < 160) { homes += b.home + b.shop; shops += b.shop } const M = shops > 5 ? 45 /* among shops somebody is always close by */ : homes > 1.5 || (this.road as { kind?: string } | null)?.kind === 'main' ? 50 : 130, /** between walls one is easily missed */ few = this.sight < .55 && M < 100 ? 2 : 1; let ax = this.hx, az = this.hz; const slow = this.v < 4; if (slow) { let d = 40; for (const b of this.live) if (this.own(b)) { const l = hypot(b.x - this.x, b.z - this.z); if (l < d) { d = l; const p = b.y.p, i = min(p.length - 2, b.i), u = p[i + 1][0] - p[i][0], w = p[i + 1][1] - p[i][1], m = hypot(u, w) || 1; ax = u / m; az = w / m } } }
    for (const way of slow ? [1, -1] : [1]) for (let k = 0; k * M < (M > 60 ? 220 : 300); k++) { let n = 0, best: Bit | null = null; const here = (x: number, z: number) => { const dx = x - this.x, dz = z - this.z, d = hypot(dx, dz); return (dx * ax + dz * az) * way > 0 && d > k * M + 10 && d < k * M + M + 25 }
      for (const b of this.live) if (this.own(b) && b.look > .12 && here(b.x, b.z)) { n += max(b.goal, b.have); if (!best || b.luck > best.luck) best = b } if (n >= few || !best) continue
      if (this.rest) for (const q of this.rest.people) if (here(q.x, q.z) && this.look(q.x, q.z, q.at?.r === this.road) > .3) { n++; break } if (n < few) best.goal = max(best.goal, floor(best.have)) + 1 }
  }
  /** How many people there is something to do for, on foot and at rest, and how many the settings and the hour allow. */ room = 1e9; top = 60
  /** The square is so far away that this one of its people is free. Every other one is as soon as houses stand between, the rest when it is far behind. */
  private off(q: Walker, more = 0) { let l = this.loose.get(q); if (l === undefined) this.loose.set(q, (l = this.turn = !this.turn)); return hypot(this.C.heart.x - this.x, this.C.heart.z - this.z) > (l ? 85 + this.v * 5 : 150 + this.v * 9) + more }
  private loose = new WeakMap<Walker, boolean>(); private turn = false
  /** A few of them every frame: who is in sight, and does somebody look exactly like a neighbour? */
  private watch() {
    const W = this.C.walkers; for (let n = min(7, W.length); n > 0; n--) { const q = W[(this.eye = (this.eye + 1) % W.length)] as Walker & { saw?: number }, d = hypot(q.x - this.x, q.z - this.z); if (d > REACH) continue; const s = this.see(q.x, q.y + 1.2, q.z); if (s && d > 12 && d < 75 && q.role === 'street') this.sight += ((s === 1 ? 1 : 0) - this.sight) * .03; if (s === 1) { q.saw = this.T; continue }
      if (d > 60 || q.party || q.lead || q.role === 'sit' || this.T - (q.saw ?? -99) < (this.v > 4 ? 2.6 : 10)) continue; const l = q.p.look as CastLook; if (W.some(o => o !== q && abs(o.x - q.x) < 40 && abs(o.z - q.z) < 40 && (o.p.look as CastLook).kind === l.kind && (o.p.look as CastLook).variant === l.variant) && d > 12) { if (q.role === 'rest' && q.at) this.C.dress(q, casting.somebody(q.at.who, this.C.close(q.x, q.z, 34))); else this.C.recast(q) } }
  }
  private eye = 0; /** share of those before the player who are not behind a wall or a bend: where it is small it takes more people */ private sight = 1
  /** Nobody notices when they go: out of the picture or behind a wall, and for so long that whoever turns round does not miss them. On foot that takes a moment, at the wheel a bend. */
  hid(q: Walker) { if (this.open > 0) return true; const d = hypot(q.x - this.x, q.z - this.z); if (d > REACH) return true; const s = this.see(q.x, q.y + 1.2, q.z), Q = q as Walker & { saw?: number }; if (s === 1) Q.saw = this.T; return s !== 1 && (!s || this.see(q.x, q.y + 1.75, q.z) !== 1) && d > (this.v > 4 ? 38 : 60) && this.T - (Q.saw ?? -99) > (this.v > 4 ? 2.6 : 10) }
  /** May somebody be here from now on? */
  private legal(x: number, y: number, z: number) { const d = hypot(x - this.x, z - this.z); if (this.open > 0) return d > 5; if (d > REACH - 5) return true; if (d < 24) return false; const s = this.see(x, y + 1.2, z); return s === 1 ? d > FAR : s === 2 ? this.see(x, y + 1.75, z) !== 1 && !this.edge(x, y, z, d) : d > (this.v > 4 ? 60 : 110) }
  /** Just behind the corner of a house: a moment later the player looks past it, and there somebody stands. */
  private edge(x: number, y: number, z: number, d: number) { const w = 1 + this.v * .12, u = (-(z - this.z) / d) * w, k = ((x - this.x) / d) * w; return this.see(x + u, y + 1.4, z + k) === 1 || this.see(x - u, y + 1.4, z - k) === 1 }
  /** Those of the square go back there before it can be seen again. */
  private home() {
    this.stats.tied = this.tied.size; if (!this.tied.size) return
    let n = this.open > 0 ? 99 : 3; for (const [q, t] of this.tied) { if (n <= 0) return; if (q.away || this.off(q)) continue; if (!(this.open > 0) && ((!q.gone && !this.hid(q)) || !this.legal(t.x, q.y, t.z))) continue; n--; if (q.gone) this.C.wake(q); this.free(q); this.tied.delete(q); q.role = t.role; q.x = t.x; q.z = t.z; q.y = t.y; q.face = t.face; q.way = null; q.legs = []; q.after = null; q.hold = 0; q.p.heading = t.a; this.C.recast(q) }
  }
  /** Out of whatever they were doing. */
  private free(q: Walker) { if (q.role === 'rest') this.rest?.leave(q); q.p.sit = 0; q.face = null; q.hold = 0 }
  /** So many of `n` people may be at rest: more of them beside a landmark, but the streets keep theirs. */
  private sit(n: number) { return n * this.share + min(n * .17, (this.rest?.guests ?? 0) * .8) }
  private spare: { q: Walker; v: number }[] = []
  private move(n: number) {
    const W = this.C.walkers, S = this.spare, jump = this.open > 0; S.length = 0
    for (const q of W) { if (q.lead || q.away || q.gone) continue; const own = q.role !== 'street' && q.role !== 'rest'; if (own && !this.off(q, 20)) continue; const l = q.role === 'rest' ? this.rest!.over(q) ? 0 : max(this.rest!.worth(q), min(1, this.look(q.x, q.z, !!q.at!.r && q.at!.r === this.road && !q.at!.lane, q.at!.lane) * 1.3)) : q.way ? (() => { const b = this.bits.get(q.way!), o = b?.[min(b.length - 1, floor((q.s / q.way!.len) * b.length))], w = this.look(q.x, q.z, !!o && this.own(o), q.way!.lane); return o && o.have > 1 && o.have > o.goal ? w * max(.2, o.goal / o.have) : w })() : this.look(q.x, q.z); S.push({ q, v: own ? l * .5 : l }) } S.sort((a, b) => a.v - b.v)
    let at = 0, tries = 0, skip = 0; const next = (top: number, big = false, homes = false) => { while (at < S.length && tries < 14) { const s = S[at]; if (s.v > top) return null; at++; tries++; if (this.C.tight(s.q)) continue; if (s.q.party && (!big || (homes && s.q.party.kind === 'rombongan'))) { at--; const c = S.splice(at, 1)[0]; S.push(c); if (++skip > 9) return null; tries--; continue } if (jump || (this.hid(s.q) && (!s.q.party || s.q.party.of.every(o => o.away || this.hid(o))))) return s.q } return null }
    for (; n > 0; n--) {
      const s = this.rest && this.rest.count < this.sit(W.length) ? this.rest.best((x, y, z) => this.legal(x, y, z) && !this.C.tight({ x, z })) : null; if (s) { const q = (s.tp && W.length < this.top ? this.C.call() : null) /* the guests of a landmark come on top of the street, not out of it */ ?? next(s.look * .6); if (!q) return; if (q.party) { n--; if (!this.street(q)) return; continue } this.out(q); this.C.dress(q, this.rest!.take(s, q, this.C.close(s.x, s.z, 34))); this.stats.moves++; continue }
      const b = this.bit(); if (!b) return; const q = next(b.look * .55, b.goal - b.have >= 2, b.home > .25 && b.shop < max(.4, b.home * 1.6)) ?? (jump && W.length < min(this.top, this.room) ? this.C.call() : null); if (!q || !this.street(q, b)) return
    }
  }
  /** The piece of path that misses people most, where one can come without being seen. */
  private bit() { let best: Bit | null = null, w = .3; for (const b of this.live) { const k = b.goal - b.have; if (k < .5) continue; const g = k * (.7 + .6 * this.r.next()) * (b.look + .2); if (g > w * .3 && (!best || g > w)) { if (!this.legal(b.x, this.height(b.x, b.z), b.z)) continue; best = b; w = g } } return best }
  /** how many shops with people of their own stand within twenty metres: they fill the street themselves */ served: (x: number, z: number) => number = () => 0; /** height of the ground */ height: (x: number, z: number) => number = () => 0
  private out(q: Walker) { if (q.role !== 'street' && q.role !== 'rest') this.tied.set(q, { role: q.role, x: q.x, z: q.z, y: q.y, face: q.face, a: q.p.heading }); this.free(q); q.role = 'street' }
  private street(q: Walker, b = this.bit()) {
    if (!b) return false; const y = b.y, C = this.C; for (let i = 0; i < 6; i++) {
      const s = b.s0 + (b.s1 - b.s0) * this.r.next(), k = min(y.p.length - 2, max(1, Math.round(s / y.ds))), j = floor(this.r.next() * y.offs.length); if (!C.isOpen(y, k, j) || (!C.isOpen(y, k + 1, j) && !C.isOpen(y, k - 1, j))) continue
      const c = C.spot(y, s, y.offs[j]); if (C.walkers.some(o => o !== q && abs(o.x - c.x) + abs(o.z - c.z) < 2) || this.C.tight(c) || !this.legal(c.x, this.height(c.x, c.z), c.z)) continue
      this.out(q); C.put(q, y, s, j); if (this.r.chance(.7)) { const dx = this.x + this.hx * 60 - c.x, dz = this.z + this.hz * 60 - c.z; q.dir = c.tx * dx + c.tz * dz > 0 ? 1 : -1; q.p.heading = Math.atan2(c.tx * q.dir, c.tz * q.dir) } C.recast(q); b.have++; this.stats.moves++; return true
    } b.have += .5; return false // blocked by stalls: next time another piece
  }
  /** For Crowd.drop: anywhere on a path that needs somebody. */
  place(q: Walker) { return this.street(q) }
}
