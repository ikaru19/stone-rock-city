import * as THREE from 'three'
import { casting } from '../game/casting'
import { strike, seatLift, type PoseName } from '../game/poses'
import { type Look, Person } from '../people'
import type { Actor, CastLook, Kind } from '../cast'
import type { Walker } from '../traffic'
import type { P2 } from '../util'
import { inPoly } from '../util'
import { SQUARE, inTown } from './land'
import { hash } from './pen.ts'
import type { Region } from './region'
import type { Home } from './homes'
import type { Plot, Square } from './square.ts'
import type { Kunjungan } from './tamu.ts'
import type { Laku } from './tamu-tempat.ts'
/* ------------------------------------------------------------------ *
 *  REST: people who are somewhere because they want to be there. On   *
 *  the bench in front of their house, at the warung, sweeping, in the *
 *  guard post, chatting at the gate, waiting for an angkot, on the    *
 *  field. All places come from the data of the homes, stalls, fields  *
 *  and paths, so a new map brings its own. They are walkers of        *
 *  traffic.ts with the role 'rest': ramai.ts says who goes where.     *
 *  Who visits the landmarks, and where they are there, comes with the *
 *  houses from tamu.ts.                                               *
 * ------------------------------------------------------------------ */
type Act = 'duduk' | 'ngopi' | 'makan' | 'ngobrol' | 'telepon' | 'nunggu' | 'sapu' | 'tani' | 'panen' | 'sayur' | 'beli' | 'ojek' | 'ronda' | 'jaga' | 'main' | 'foto' | 'gaya' | 'lihat' | 'antre' | 'parkir' | 'jalan'
type Hours = readonly (readonly [number, number])[]
export type Spot = { id: number; /** those of one group come and go together */ gang: number; x: number; z: number; y: number; a: number; act: Act; who: readonly Kind[]; /** height of what they sit on, 0 = on their feet */ seat: number; /** they bring their own plastic stool */ stool: boolean; hours: Hours; share: number; q: Walker | null; look: number; /** the road beside it */ r?: unknown; /** in the way there, found out the first time */ bad?: boolean; /** the floor was looked up from close by */ sure?: boolean; /** on or beside the asphalt, or in an alley */ near?: boolean; /** in sight: not to be asked again before then */ no?: number; /** enough other people sit round here */ shy?: boolean; /** in an alley */ lane?: boolean; face?: CastLook; /** a guest of this landmark */ tp?: Visit; /** 0..1: who comes first and stays longest */ rank?: number; roof?: boolean; /** x, z of the way back to the road */ out?: number[]; /** walks there, with the others of their group */ go?: Stroll; /** metres beside the line of the walk */ side?: number }
/** One landmark with its guests. `level`: how many of them this hour brings, 0..1. */
type Visit = Kunjungan & { level: number; /** how much the player has of it now */ look: number; all: Spot[]; /** of those, how many the building or the road left no room for here, and why */ lost: string[] }
/** There and back along a line, with a stop at both ends. */
type Stroll = { p: number[]; at: number; L: number; dir: 1 | -1; hold: number; v: number; t: number }
type Way = NonNullable<Walker['way']>
type Tile = { spots: Spot[]; job: Generator<void> | null; /** the half hour it was last sifted for */ at?: number; /** metres from the player: the nearest is worked out first */ far?: number }
type XZ = { x: number; z: number }
/** The houses of the old town, built by hand: `homes` has the middle of each front wall. */
type Old = { homes?: { x: number; z: number; k: string }[]; bldAt(x: number, z: number): { p: P2[] }[] }
/** What the front of a house tells about who lives there. */
type Front = { trade?: boolean; bikes?: boolean; old?: boolean; bench?: boolean; kids?: boolean }
/** What is needed of the town. */
type Ask = { free(x: number, z: number, r: number): boolean; /** the same for somebody whose feet are at height y: on a deck or a terrace too */ stand(x: number, z: number, r: number, y: number): boolean; /** something is parked here, or drives past closer than r */ busy?(x: number, z: number, r: number): boolean; /** outside the picture */ behind?(x: number, z: number): boolean; road(x: number, z: number): { d: number; r: { kind?: string; w: number } | null } }
const { hypot, abs, sin, cos, atan2, max, min, PI } = Math, SLOTS = 72
const DAY: Hours = [[5.5, 21]], PORCH: Hours = [[5.5, 11], [15, 21.5]], NOON: Hours = [[6, 21.5]], SWEEP: Hours = [[5.3, 9], [15, 17.8]], CHAT: Hours = [[6, 11.5], [15, 21.5]], FIELD: Hours = [[5.5, 12.2], [13, 17.6]], GREENS: Hours = [[5, 10]], LATE: Hours = [[6, 24]], PLAY: Hours = [[7, 11], [15, 17.6]], NIGHT: Hours = [[18.5, 24], [0, 4.5]]
const HOMEY: readonly Kind[] = ['bapak', 'sarung', 'ibu', 'nenek', 'kakek', 'warung'], MEN: readonly Kind[] = ['bapak', 'sarung', 'kakek', 'tukang', 'montir'], WOMEN: readonly Kind[] = ['ibu', 'nenek', 'warung'], EATERS: readonly Kind[] = ['bapak', 'tukang', 'ojol', 'sarung', 'mahasiswa', 'montir', 'kurir', 'angkot', 'tongkrong', 'pns', 'ibu'], TOWN: readonly Kind[] = ['ibu', 'mahasiswa', 'pasar', 'bapak', 'pns', 'nenek'], YOUNG: readonly Kind[] = ['tongkrong', 'mahasiswa', 'montir', 'kurir']
/** Houses of worship and graves are left in peace. */
const QUIET = /langgar|musala|mushol|masjid|surau|makam|kubur|gereja|kapel|wihara|vihara|klenteng|kelenteng|pura|candi|ibadah|petirtaan/i, GUARD = /pos-?ronda|poskamling|gardu/i, LIVED = new Set(['rumah', 'perumahan', 'kos', 'kandang', 'bibit', 'vila']), TRADE = new Set(['toko', 'warung', 'bengkel', 'pasar']), CROPS = new Set(['sawah', 'kebun-sayur', 'kebun-bunga', 'kebun-apel', 'bibit', 'teh', 'jagung', 'bawang'])
/** Open ground where children play. */
const OPEN = new Set(['lapangan', 'halaman', 'kavling'])
const WILD = new Set(['hutan', 'pinus', 'padang', 'bambu', 'tepi-sungai'])
const within = (H: Hours, h: number) => H.some(([a, b]) => h >= a && h < b), part = (n: number) => { let v = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); v = Math.imul(v ^ (v >>> 12), 0x297a2d39); return ((v ^ (v >>> 15)) >>> 0) / 4294967296 }
/** One group of the same sort for so many metres: on the land they stand as they like, who sells or eats sits closer together than neighbours do. */
const APART = (a: Act) => (a === 'tani' || a === 'panen' ? 0 : a === 'ngopi' || a === 'makan' || a === 'jaga' || a === 'beli' || a === 'ojek' ? 12 : 17), FIRST = new Set<Act>(['ronda', 'sayur', 'main'])
/** Standing people do this one after the other. */
const DOES: Record<Act, readonly (PoseName | '')[]> = { duduk: ['', 'sitTalk', 'look', '', 'phone'], ngopi: ['sitTalk', 'drink', '', 'sitTalk'], makan: ['eat', 'eat', '', 'sitTalk'], ngobrol: [''], telepon: ['phone'], nunggu: ['', 'look', 'phone'], sapu: ['stir'], tani: [''], panen: ['look', 'point'], sayur: ['', 'count', 'sitTalk'], beli: ['look', '', 'count'], ojek: ['', 'phone', 'sitTalk', 'phone'], ronda: ['sitTalk', '', 'drink'], jaga: ['', 'look', 'wipe', 'phone'], main: [''], foto: ['phone'], gaya: [''], lihat: ['', '', 'point', '', 'phone'], antre: ['', '', 'phone', ''], parkir: ['', 'point', 'look', ''], jalan: [''] }
/** What tamu-tempat.ts calls it. */
const ACT: Record<Laku, Act> = { foto: 'foto', gaya: 'gaya', lihat: 'lihat', antre: 'antre', duduk: 'duduk', makan: 'makan', ngobrol: 'ngobrol', telepon: 'telepon', jaga: 'jaga', parkir: 'parkir', kebun: 'tani', jalan: 'jalan' }
/** How full it is, 0..1: it fills up in the first hour, thins out at noon and towards closing time. */
function level(H: Hours, h: number) { let v = 0; for (const [a, b] of H) { if (h < a || h >= b) continue; const open = a === 0 && H.some(q => q[1] === 24) ? 1 : min(1, .4 + (h - a) * .7), shut = b === 24 && H.some(q => q[0] === 0) ? 1 : min(1, .3 + (b - h) * .7), noon = b - a > 6 && h > 11.4 && h < 13.6 ? .8 : 1; v = max(v, min(open, shut, noon)) } return v }
/** Metres from the way in at which a landmark begins to call people. */
const CALL = 330, WET = .25

export class Rest {
  /** The player comes towards them fast: `side` metres beside them, in `t` seconds. True when they jump up and leave. */ alarm: ((q: Walker, side: number, t: number) => boolean) | null = null
  /** Everybody at rest now. */ people = new Set<Walker>(); /** for tests */ stats = { spots: 0, open: 0, longest: 0 }; /** the landmarks round here, by the id of their plot */ visits = new Map<string, Visit>(); /** 0..1: rain sends those without a roof home */ rain = 0
  private tiles = new Map<string, Tile>(); private near: Spot[] = []; private x = 0; private z = 0; private things: Things; private t = 0; private px = 0; private pz = 0; private vx = 0; private vz = 0
  constructor(scene: THREE.Object3D, private R: Region | null, private ask: Ask, private old: Old | null = null) { this.things = new Things(scene); if (old?.homes) this.open('kota', T => this.town(T)) }
  /** Still finding places. */ get busy() { for (const T of this.tiles.values()) if (T.job) return true; return this.wait > 0 && this.short }
  /** A landmark right here still misses many of its guests. */
  private get short() { for (const v of this.visits.values()) { if (v.look < .8) continue; let n = 0, m = 0; for (const s of v.all) if (s.rank! < v.level && (this.rain < WET || s.roof)) { m++; if (s.q || s.bad) n++ } if (n < m * .85) return true } return false }
  /** after a jump: seconds in which the picture waits for them */ private wait = 0
  get count() { return this.people.size }
  /** Works out the places round here, a little every frame. `ways`: the footpaths that are laid, by square, and those of the old town. */
  update(dt: number, x: number, z: number, vx: number, vz: number, ways: Iterable<[string, readonly Way[]]>, hurry = false) {
    const t0 = performance.now(); if (!(hypot(x - this.px, z - this.pz) < 40)) { this.t = 0; this.wait = 2.5 } this.px = x; this.pz = z; this.vx = vx; this.vz = vz; if ((this.t -= dt) <= 0) {
      this.t = hurry ? .12 : .5; const X = x + vx * 8, Z = z + vz * 8; if (this.R?.homes) for (const h of this.R.homes.all.values()) { const g = min(gap(h.ix, h.iz, x, z), gap(h.ix, h.iz, X, Z)), k = 'r' + h.key; if (h.view && g < 330 && !this.tiles.has(k)) this.open(k, T => this.square(h, T)); const T = this.tiles.get(k); if (T) T.far = g; else if ((g > 460 || !h.view) && this.tiles.has(k)) this.shut(k) }
      const on = new Set<string>(); for (const [k, L] of ways) { on.add('w' + k); if (!this.tiles.has('w' + k) && L.length) this.open('w' + k, T => this.paths(L, T)) } for (const k of [...this.tiles.keys()]) if (k[0] === 'w' && !on.has(k)) this.shut(k)
    }
    let T: Tile | null = null; for (const q of this.tiles.values()) if (q.job && (!T || (q.far ?? 99) < (T.far ?? 99))) T = q; if (T) { while (performance.now() - t0 < (hurry ? 6 : .8)) if (T.job!.next().done) { T.job = null; break } } else this.wait -= dt; this.stats.longest = max(this.stats.longest, performance.now() - t0); this.tidy(); this.stroll(dt)
  }
  /** Before and after the crowd draws everybody. */
  frame(start: boolean) { if (start) this.things.begin(); else this.things.end() }
  private open(k: string, f: (T: Tile) => Generator<void>) { const T: Tile = { spots: [], job: null }; T.job = f(T); this.tiles.set(k, T) }
  /** The place is far away now. Whoever was there stays until somebody needs them elsewhere. */
  private shut(k: string) { for (const s of this.tiles.get(k)?.spots ?? []) if (s.tp) this.visits.delete(s.tp.id); this.tiles.delete(k) }
  /** Which places near the player are taken at this hour. The same ones for two hours, so whoever comes back finds the same people. */
  weigh(x: number, z: number, h: number, look: (s: Spot, road: unknown) => number) {
    this.x = x; this.z = z; const N = this.near, day = Math.floor(h / 2); N.length = 0; let all = 0; for (const v of this.visits.values()) { v.level = level(v.hours, h); const d = hypot(v.x - x, v.z - z); v.look = d > CALL ? 0 : min(1, 1.2 - max(0, d - v.r * .5) / 290) } for (const T of this.tiles.values()) { const now = Math.floor(h * 2); if (!T.job && T.at !== now) { T.at = now; this.sift(T, h, day) } for (const s of T.spots) { all++; if (s.shy || abs(s.x - x) > 330 || abs(s.z - z) > 330 || !this.on(s, h, day)) continue; if (s.go) this.on1(s); s.look = look(s, (s.r ??= this.ask.road(s.x, s.z).r)); if (s.tp) s.look = max(s.look, s.tp.look * (1 - .25 * s.rank!)); if (s.look > .1) N.push(s) } } N.sort((a, b) => b.look - a.look); this.stats.spots = all; this.stats.open = N.length
  }
  /** Not the whole street sits outside at once: whoever comes too close to others of their sort stays in. */
  private sift(T: Tile, h: number, day: number) {
    const G = new Map<number, Spot[]>(), kept: Spot[] = []; for (const s of T.spots) { s.shy = false; if (s.tp || !this.on(s, h, day)) continue; const g = G.get(s.gang); g ? g.push(s) : G.set(s.gang, [s]) } const rank = (L: Spot[]) => (L.some(s => FIRST.has(s.act)) ? 0 : 1) + part(L[0].gang ^ (day * 31))
    for (const L of [...G.values()].sort((a, b) => rank(a) - rank(b))) { const a = L[0], d = APART(a.act); if (d && kept.some(b => APART(b.act) === d && hypot(a.x - b.x, a.z - b.z) < d)) for (const s of L) s.shy = true; else kept.push(a) }
  }
  private on(s: Spot, h: number, day: number) { return within(s.hours, h) && (s.tp ? this.here(s, 0) : part(s.gang ^ (day * 7919)) < s.share) }
  /** Is it still their time in the landmark? A little later than for those who are not there yet. */
  private here(s: Spot, more: number) { const v = s.tp!; return v.level > 0 && s.rank! < v.level + more && (this.rain < WET + more || !!s.roof || s.act === 'jaga') }
  /** Has the hour of what they do passed? */
  over(q: Walker) { const s = q.at; return !s || !within(s.hours, casting.hour) || (!!s.tp && !this.here(s, .12)) }
  /** For guests of a landmark: how much the player has of them there, whatever the road is like. */
  worth(q: Walker) { const s = q.at; return s?.tp && s.tp.look > 0 ? s.look : 0 }
  /** How many places in landmarks close by wait for somebody or have them. */
  get guests() { let n = 0; for (const v of this.visits.values()) if (v.look > .25) n += v.n * v.level * v.look; return n }
  /** Out of a landmark they go the way they came, not through its walls. */
  wayOut(q: Walker) { const o = q.at?.out, L: { x: number; z: number }[] = []; if (o) for (let i = 0; i < o.length; i += 2) L.push({ x: o[i], z: o[i + 1] }); return L }
  private set = new WeakSet<Person>()
  private on1(s: Spot) { const g = s.go!, P = g.p; let e = g.at, i = 0; while (i < P.length - 6) { const l = hypot(P[i + 3] - P[i], P[i + 5] - P[i + 2]); if (e <= l) break; e -= l; i += 3 } const dx = P[i + 3] - P[i], dz = P[i + 5] - P[i + 2], l = hypot(dx, dz) || 1, t = min(1, e / l); s.x = P[i] + dx * t - (dz / l) * s.side!; s.z = P[i + 2] + dz * t + (dx / l) * s.side!; s.y = P[i + 1] + (P[i + 4] - P[i + 1]) * t; return atan2(dx * g.dir, dz * g.dir) }
  /** Those who walk about in a landmark: side by side, and they stop for the player. */
  private stroll(dt: number) {
    this.t1 += dt; for (const q of this.people) { const s = q.at, g = s?.go; if (!s || !g) continue; if (g.t !== this.t1) { g.t = this.t1; const dx = this.px - q.x, dz = this.pz - q.z, near = hypot(dx, dz) < 1.5 && dx * sin(q.p.heading) + dz * cos(q.p.heading) > -.2; if (g.hold > 0) { g.hold -= dt; if (g.hold <= 0) g.dir = g.at > g.L / 2 ? -1 : 1 } g.v += ((g.hold > 0 || near ? 0 : .82) - g.v) * min(1, dt * 4); g.at += g.v * g.dir * dt; if (g.hold <= 0 && (g.dir > 0 ? g.at > g.L - .3 : g.at < .3)) g.hold = 4 + part(s.gang ^ Math.floor(this.t1)) * 7; g.at = max(0, min(g.L, g.at)) }
      const a = this.on1(s); q.x = s.x; q.z = s.z; q.y = s.y; q.v = g.v; const w = g.hold > 0 ? a + (s.side! > 0 ? .5 : -.5) * (g.hold > 1 ? 1 : 0) : a; q.p.heading += Math.atan2(sin(w - q.p.heading), cos(w - q.p.heading)) * min(1, dt * 4) }
  }
  private t1 = 0
  /** The empty place that the player will have most of, among those where somebody can come unseen. */
  best(legal: (x: number, y: number, z: number) => boolean): Spot | null { let n = 0; const now = performance.now(); for (const s of this.near) { if (s.q || (s.no ?? 0) > now) continue; if (legal(s.x, s.y, s.z)) { if ((s.bad ??= this.inTheWay(s)) || this.ask.busy?.(s.x, s.z, s.act === 'main' ? 2.2 : .8) || (s.act === 'main' && !this.near.some(o => o !== s && o.gang === s.gang && o.q)) /* a child only beside a grown-up who is there */) continue; return s } s.no = now + 350; if (++n > 9) return null } return null }
  /** On the asphalt of a street, or where somebody has to get through a door. */
  private inTheWay(s: Spot) {
    const q = this.ask.road(s.x, s.z); if (q.d < -.05 && q.r?.kind !== 'lane') return true; if (s.seat && !s.stool) return false // the builders put that bench there
    if (this.R?.homes) for (const h of this.R.homes.all.values()) { const D = h.view?.data.doors; if (!D || h.ix !== Math.floor(s.x / SQUARE) || h.iz !== Math.floor(s.z / SQUARE)) continue; for (let i = 0; i < D.length; i += 4) { const dx = s.x - D[i], dz = s.z - D[i + 2]; if (abs(dx) > 3 || abs(dz) > 3 || abs(s.y - D[i + 1]) > 1.5) continue; const a = D[i + 3], e = dx * sin(a) + dz * cos(a); if (e > -.2 && e < 2 && abs(dx * cos(a) - dz * sin(a)) < .62) return true } } return false
  }
  /** A lane or a parked scooter has come where they sit, since they sat down. One of them is asked each time. */
  crowded() { const L = [...this.people]; for (let n = min(6, L.length); n > 0; n--) { const q = L[(this.ask0 = (this.ask0 + 1) % L.length)]; if (q?.at && this.ask.busy?.(q.x, q.z, q.at.act === 'main' ? 2.2 : .8)) return q } return null }
  /** Those who stand or sit so close to a road that whoever drives past must see them. */
  beside(into: { x: number; z: number; r?: number; edge?: boolean }[], x: number, z: number) { for (const q of this.people) { const s = q.at; if (!s || abs(q.x - x) > 90 || abs(q.z - z) > 90) continue; if ((s.near ??= this.ask.road(q.x, q.z).d < .5 || !!s.lane)) into.push({ x: q.x, z: q.z, r: .26, edge: true }) } }
  private ask0 = 0
  take(s: Spot, q: Walker, near: { look: Look }[]) {
    const old = s.face, k = old && !near.some(o => o.look !== q.p.look && (o.look as CastLook).kind === old.kind && (o.look as CastLook).variant === old.variant) ? casting.again(old) : casting.somebody(s.who, near); s.face = k
    s.q = q; q.role = 'rest'; q.at = s; q.way = null; q.legs = []; q.after = null; q.x = s.x; q.z = s.z; q.y = s.y; q.v = q.vx = q.vz = 0; q.p.heading = s.a; this.people.add(q); return k
  }
  leave(q: Walker) { const s = q.at; if (s && s.q === q) s.q = null; q.at = null; this.people.delete(q); strike(q.p, '', 1); q.p.sit = 0; (q.p as Actor).frozen = false }
  /** Somebody else took them away, to fight or to run: then the place is empty. */
  private tidy() { for (const q of this.people) if (q.role !== 'rest' || q.away) { const s = q.at; if (s?.q === q) s.q = null; q.at = null; this.people.delete(q); (q.p as Actor).frozen = false } }
  /** Draws one of them. Further away they move less often, and between two moves their body costs nothing. */
  pose(q: Walker, dt: number, d: number, frame: number) {
    if (d < 11 && this.alarm) { const v = hypot(this.vx, this.vz), dx = q.x - this.px, dz = q.z - this.pz; const on = (dx * this.vx + dz * this.vz) / (v || 1), side = abs(dx * this.vz - dz * this.vx) / (v || 1); if (v > 4.5 && on > 0 && side < 1.5 && this.alarm(q, side, on / v)) return }
    const s = q.at!, p = q.p, g = p.g; if (s.tp && d < 50 && !this.set.has(p) && (frame + s.id) % 6 === 0 && abs(this.y(q.x, q.z, s.y + .1) - s.y) < .3) { this.set.add(p); p.reset() } /* from further away, and right after a jump, the ground of a raised plot is not known to their feet yet: they would stand with folded legs */ if (!s.sure && d < 48) { s.sure = true; if (inTown(s.x, s.z)) q.y = s.y = this.y(s.x, s.z, s.y + .25) } const top = s.y + s.seat; g.position.set(q.x, s.seat ? seatLift(p.look.height, top) : q.y, q.z); g.rotation.y = p.heading; p.speed = s.go ? s.go.v : 0; p.sit = s.seat ? 1 : 0
    if (s.stool && d < 130) this.things.put('kursi', q.x, s.y, q.z, s.id); if (s.act === 'sayur' && d < 160) this.things.put('bakul', q.x + sin(s.a) * .8, s.y, q.z + cos(s.a) * .8, s.a)
    q.t += dt; const every = d > 12 && this.ask.behind?.(q.x, q.z) ? 10 : d < 16 || (s.go && s.go.v > .1 && d < 40) ? 1 : d < 30 ? 2 : d < 50 ? 5 : 10, mine = (frame + s.id) % every === 0; (p as Actor).frozen = !mine; if (mine) {
      const T = every * dt, L = DOES[s.act], n = Math.floor(q.t / 7 + part(s.id) * 9), a = s.act; p.lookYaw = a === 'nunggu' ? s.a + sin(q.t * .4) * 1.1 : a === 'lihat' || a === 'antre' || a === 'parkir' ? s.a + sin(q.t * .3 + s.id) * .6 : null; p.update(T, a === 'ngobrol' && (n + s.id) % 2 === 0); strike(p, L[n % L.length], T, { bare: d > 30 }); if (a === 'tani') bend(p, q.t, s.id); if (a === 'foto') snap(p, q.t, s.id); if (a === 'gaya') show(p, s.id + Math.floor(q.t / 6)); if (a === 'main') { if ((s.id + Math.floor(q.t / 9)) % 3) squat(p, q.t); else hop(p, q.t) }
    } if (s.act === 'sapu' && d < 60) this.things.broom(p, s.y, q.t)
  }
  /* ================= places ================= */
  private add(T: Tile, id: string, x: number, z: number, y: number, a: number, act: Act, who: readonly Kind[], hours: Hours, share: number, o: { gang?: string; seat?: number; stool?: boolean; lane?: boolean } = {}) { T.spots.push({ id: hash(id), lane: o.lane, gang: hash(o.gang ?? id), x, z, y, a, act, who, hours, share, seat: o.seat ?? 0, stool: !!o.stool, q: null, look: 0 }) }
  private y(x: number, z: number, near: number) { return Person.ground ? Person.ground(x, z, near) : near }
  /** Room to stand, off the road, and level with the place next to it. */
  private ok(x: number, z: number, y: number, r = .27, off = .45) { return this.ask.road(x, z).d > off && abs(this.y(x, z, y) - y) < .45 && this.ask.free(x, z, r) }
  /** From here, can somebody on the nearest road or alley see it? People behind a wall fill no street. */
  private *square(h: Home, T: Tile): Generator<void> {
    const D = h.view?.data, sq = h.sq; if (!D) { this.tiles.delete('r' + h.key); return } /* let go of again before its turn came: next time */ const plots = sq.plots, S = D.sits, of = (x: number, z: number): Plot | null => { for (const p of plots) if (abs(p.p[0][0] - x) < 90 && abs(p.p[0][1] - z) < 90 && inPoly(p.p, x, z)) return p; return null }, name = (p: Plot | null) => (p ? `${p.what ?? ''} ${p.name ?? ''} ${p.use}` : ''), benches = new Set<string>(), served = new Set<string>(); for (const v of D.tamu) { served.add(v.id); yield* this.landmark(v, T) }
    // what the builders drew to sit on
    for (let i = 0; i < S.length; i += 5) {
      if (i % 40 === 0) yield; if (S[i + 4] === 2) continue; const x = S[i], y = S[i + 1], z = S[i + 2], p = of(x, z), N = name(p); if (QUIET.test(N) || this.ask.road(x, z).d > 60 || (p && served.has(p.id))) continue; const bench = S[i + 4] === 1, floor = y - (bench ? .46 : .42); let a = S[i + 3], table = -1, b = 1.25; for (let k = 0; k < S.length; k += 5) if (S[k + 4] === 2 && abs(S[k + 1] - y) < .7) { const d = hypot(S[k] - x, S[k + 2] - z); if (d < b) { b = d; table = k } } if (table >= 0) a = atan2(S[table] - x, S[table + 2] - z)
      const id = `${h.key}|${i}`, g = table >= 0 ? `${h.key}|m${table}` : `${h.key}|b${Math.round(x / 2)}_${Math.round(z / 2)}`, sit = { seat: bench ? .46 : .42, gang: g }, half = part(hash(id)) < .62; if (GUARD.test(N)) { this.add(T, id, x, z, floor, a, 'ronda', ['ronda', 'sarung', 'bapak'], NIGHT, .9, sit); this.add(T, id + 'd', x, z, floor, a, 'duduk', MEN, NOON, .45, { ...sit, gang: g + 'd' }); continue }
      if (!half && table >= 0) continue; if (p && LIVED.has(p.use) && !TRADE.has(p.use)) { benches.add(p.id); this.add(T, id, x, z, floor, a, 'duduk', p.use === 'kos' ? YOUNG : HOMEY, NOON, .3, sit) } else this.add(T, id, x, z, floor, a, table >= 0 && part(hash(id + 'm')) < .5 ? 'makan' : 'ngopi', EATERS, LATE, table >= 0 ? .42 : .34, sit)
    }
    // in front of the doors
    const seen = new Set<string>(); for (let i = 0; i < D.doors.length; i += 4) {
      if (i % 24 === 0) yield; const x = D.doors[i], y = D.doors[i + 1], z = D.doors[i + 2], a = D.doors[i + 3], p = of(x, z); if (!p || seen.has(p.id) || !p.home || QUIET.test(name(p))) continue; seen.add(p.id); if (this.ask.road(x, z).d > 34 || abs(y - this.y(x + sin(a), z + cos(a), y + .3)) > .8) continue
      const signs = p.home.signs; if (TRADE.has(p.use) || LIVED.has(p.use)) this.front(T, p.id, x, y, z, a, { trade: TRADE.has(p.use), bikes: p.use === 'bengkel', old: !!p.card && p.card.age > 58, bench: benches.has(p.id), kids: signs.some(q => /mainan|bola/.test(q)) || (p.use !== 'kos' && !!p.card && p.card.age > 25 && p.card.age < 46) })
    }
    yield; yield* this.fields(sq, T, h.key)
  }
  /** The guests of one landmark: the worker has found out where they can be, here the rest of the world has its say (the road, what the game itself has put there). */
  private *landmark(v: Kunjungan, T: Tile): Generator<void> {
    const V: Visit = { ...v, level: level(v.hours, casting.hour), look: 0, all: [], lost: [] }, strolls = new Map<number, Stroll>(); this.visits.set(v.id, V); let n = 0; const why = new Map<unknown, string>(), torn = new Set<number>(); for (const s of v.spots) { if (++n % 3 === 0) yield; const no = this.ask.road(s.x, s.z).d < .35 ? 'jalan' : !s.seat && !this.ask.stand(s.x, s.z, .2, s.y) ? 'terhalang' : ''; if (no) { why.set(s, no); if (s.laku === 'foto' || s.laku === 'gaya' || s.laku === 'ngobrol') torn.add(s.gang) } }
    n = 0; for (const s of v.spots) { /* nobody talks to nobody, or poses for a camera that is not there */
      if (++n % 3 === 0) yield; const y = s.y, spare = s.rank > 1, no = why.get(s) ?? (torn.has(s.gang) ? 'sendirian' : ''); if (spare && !V.lost.length) break; if (no) { if (!spare) V.lost.push(`${s.laku} ${no}`); continue }
      let go: Stroll | undefined; if (s.walk) { go = strolls.get(s.gang); if (!go) { let L = 0; const P = s.walk; for (let i = 3; i < P.length; i += 3) L += hypot(P[i] - P[i - 3], P[i + 2] - P[i - 1]); strolls.set(s.gang, (go = { p: P, L, at: L * part(hash(v.id + s.gang)), dir: 1, hold: 0, v: 0, t: 0 })) } }
      const id = `${v.id}|${n}`, q: Spot = { id: hash(id), gang: hash(v.id + 'g' + s.gang), x: s.x, z: s.z, y, a: s.a, act: ACT[s.laku], who: s.who, hours: v.hours, share: 1, seat: s.seat, stool: false, q: null, look: 0, tp: V, rank: spare ? .4 : s.rank, roof: s.roof, out: s.out, go, side: s.side }; T.spots.push(q); V.all.push(q); if (spare) V.lost.pop()
    }
  }
  /** The old town: the wall with the door in it is the one whose middle `homes` gives. */
  private *town(T: Tile): Generator<void> {
    for (const h of this.old!.homes!) {
      yield; if (h.k === 'langgar' || h.k === 'gubuk') continue; let nx = 0, nz = 0; for (const b of this.old!.bldAt(h.x, h.z)) b.p.forEach((q, i) => { const e = b.p[(i + 1) % b.p.length], l = hypot(e[0] - q[0], e[1] - q[1]) || 1; if (hypot((q[0] + e[0]) / 2 - h.x, (q[1] + e[1]) / 2 - h.z) > .6) return; const m = b.p.reduce((s, v): P2 => [s[0] + v[0] / b.p.length, s[1] + v[1] / b.p.length], [0, 0]), k = (h.x - m[0]) * (e[1] - q[1]) - (h.z - m[1]) * (e[0] - q[0]) > 0 ? 1 : -1; nx = ((e[1] - q[1]) / l) * k; nz = (-(e[0] - q[0]) / l) * k })
      if ((!nx && !nz) || this.ask.road(h.x + nx * 2, h.z + nz * 2).d > 34) continue; const id = `kota|${Math.round(h.x * 10)}_${Math.round(h.z * 10)}`, r = part(hash(id + 'w')), x = h.x + nx * .05, z = h.z + nz * .05; this.front(T, id, x, this.y(h.x + nx * .8, h.z + nz * .8, this.height(h.x, h.z) + .4), z, atan2(nx, nz), { trade: h.k === 'warung', old: r < .3, kids: r > .4 })
    }
  }
  /** What goes on in front of one door: x, z on its sill, a = which way it looks. */
  private front(T: Tile, id: string, x: number, y: number, z: number, a: number, h: Front) {
      const lane = this.ask.road(x + sin(a) * 3, z + cos(a) * 3).d > 6, r = part(hash(id)), r2 = part(hash(id + 'b')), out = (e: number, s: number): P2 => [x + sin(a) * e + cos(a) * s, z + cos(a) * e - sin(a) * s], side = r2 < .5 ? 1 : -1, put = (e: number, s: number, turn: number, act: Act, who: readonly Kind[], hours: Hours, share: number, o: { gang?: string; seat?: number; stool?: boolean } = {}) => { for (const m of [s, -s]) { const [u, v] = out(e, m), f = this.y(u, v, y + .1); if (!this.ok(u, v, f) || abs(f - y) > 1.2) continue; this.add(T, id + act + e + s, u, v, f, a + turn * Math.sign(m), act, who, hours, share, { gang: id + act, lane, ...o }); return true } return false }
      const old: readonly Kind[] = h.old ? ['kakek', 'nenek', 'sarung'] : HOMEY
      if (h.trade) { if (r < .5) put(1.1, 1.15 * side, -.3, 'jaga', h.bikes ? ['montir'] : ['warung', 'pasar', 'ibu', 'bapak'], DAY, .5); if (r2 < .4) put(1.75, .82 * side, PI, 'beli', EATERS, DAY, .4); else if (r2 < .6) { put(1.2, 1.7 * side, .5, 'ngopi', EATERS, LATE, .5, { seat: .42, stool: true }); put(1.9, 2.4 * side, 2.6, 'ngopi', EATERS, LATE, .5, { seat: .42, stool: true }) } return }
      if (r < .26) { if (!h.bench) put(.75, 1.2 * side, .15, 'duduk', old, NOON, .55, { seat: .42, stool: true }) } else if (r < .5) put(2.4 + r2 * 1.6, 1.1 * side, 1.3, 'sapu', WOMEN, SWEEP, .55)
      else if (r < .68) { const e = 2.6 + r2 * 1.4; if (put(e, 1.3 * side, 1.57, 'ngobrol', HOMEY, CHAT, .42)) put(e + .1, 2.35 * side, -1.57, 'ngobrol', HOMEY, CHAT, .42) } else if (r < .82 && h.kids && put(1.4, 1.2 * side, .4, 'duduk', WOMEN, PLAY, .8, { seat: .42, stool: true, gang: id + 'main' })) { const g = { gang: id + 'main' }; put(2.5, 1.5 * side, 2.8, 'main', ['bocah'], PLAY, .8, g); if (r2 > .3) put(3.1, .9 * side, .4, 'main', ['bocah'], PLAY, .8, g); if (r2 > .6) put(3.3, 1.9 * side, -2.4, 'main', ['bocah'], PLAY, .8, g) }
  }
  /** Children on a field or a yard, away from the road, with somebody grown up who keeps an eye on them. */
  private games(T: Tile, id: string, p: readonly P2[], x0: number, x1: number, z0: number, z1: number) {
    for (let q = 0; q < 9; q++) {
      const x = x0 + part(hash(id + 'x' + q)) * (x1 - x0), z = z0 + part(hash(id + 'z' + q)) * (z1 - z0), d = this.ask.road(x, z).d; if (d < 4.5 || d > 46 || !inPoly(p as P2[], x, z)) continue; const y = this.y(x, z, this.R!.h(x, z) + .3), n = 2 + Math.floor(part(hash(id + 'n')) * 2.99), at = (w: number, e: number) => ({ x: x + sin(w) * e, z: z + cos(w) * e }), g = { gang: id }, o = at(5.1, 2.7); if (!this.ok(o.x, o.z, y, .3) || !this.ok(x, z, y, .9)) continue
      this.add(T, id, o.x, o.z, y, atan2(x - o.x, z - o.z), 'duduk', HOMEY, PLAY, .92, { ...g, seat: .42, stool: true }); for (let k = 0; k < n; k++) { const w = (k / n) * PI * 2 + .4, c = at(w, .95); if (this.ok(c.x, c.z, y, .3)) this.add(T, id + k, c.x, c.z, y, w + PI, 'main', ['bocah'], PLAY, .92, g) } return
    }
  }
  /** Farmers on the fields that can be seen from the road. */
  private *fields(sq: Square, T: Tile, key: string): Generator<void> {
    const L: { use: string; p: P2[] }[] = [...sq.land, ...sq.plots.filter(p => CROPS.has(p.use) && !p.home)]; let i = 0; for (const f of L) {
      i++; if (!CROPS.has(f.use) && !OPEN.has(f.use)) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of f.p) { x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z) } if (!CROPS.has(f.use)) { if ((x1 - x0) * (z1 - z0) > 45) this.games(T, `${key}|g${i}`, f.p, x0, x1, z0, z1); yield; continue } const n = min(5, 1 + Math.floor(((x1 - x0) * (z1 - z0)) / 2200)); for (let k = 0; k < n; k++) {
        const id = `${key}|f${i}_${k}`; for (let q = 0; q < 6; q++) { const x = x0 + part(hash(id + 'x' + q)) * (x1 - x0), z = z0 + part(hash(id + 'z' + q)) * (z1 - z0), d = this.ask.road(x, z).d; if (d < 5 || d > 42 || !inPoly(f.p, x, z)) continue; const y = this.y(x, z, this.R!.h(x, z) + .3); if (!this.ask.free(x, z, .3)) continue
          const tall = f.use === 'kebun-apel' || f.use === 'jagung', a = part(hash(id)) * 6.28, X = x + sin(a + 1.4) * 3, Z = z + cos(a + 1.4) * 3; this.add(T, id, x, z, y, a, tall ? 'panen' : 'tani', ['petani'], FIELD, .5, { gang: id }); if (part(hash(id + 'p')) < .5 && inPoly(f.p, X, Z) && this.ask.free(X, Z, .3)) this.add(T, id + 'b', X, Z, this.y(X, Z, y + .3), a + .3, tall ? 'panen' : 'tani', ['petani'], FIELD, .5, { gang: id }); break } yield }
    }
  }
  /** Along the footpaths: a stand of ojeks and people waiting where an alley meets the road, neighbours who stop to talk, a woman who sells vegetables. */
  private *paths(L: readonly Way[], T: Tile): Generator<void> {
    for (const y of L) {
      const n = y.p.length, at = (i: number, o: number) => { const a = y.p[max(0, i - 1)], b = y.p[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; return { x: y.p[i][0] - tz * o, z: y.p[i][1] + tx * o, tx, tz } }, name = `${Math.round(y.p[0][0])}_${Math.round(y.p[0][1])}_${n}`
      if (!y.lane) {
        const c = at(n >> 1, 0), wall = this.ask.road(c.x - c.tz, c.z + c.tx).d > this.ask.road(c.x + c.tz, c.z - c.tx).d ? 1 : -1, kind = (x: number, z: number) => this.ask.road(x, z).r?.kind, edge = (i: number, id: string, act: Act, who: readonly Kind[], hours: Hours, share: number, o: { gang?: string; seat?: number; stool?: boolean; turn?: number } = {}) => { if (i < 2 || i > n - 3) return false; for (const e of [y.w / 2 + .5, y.w / 2 + .15, y.w / 2 - .2]) { const q = at(i, e * wall), f = this.y(q.x, q.z, this.y(y.p[i][0], y.p[i][1], this.height(q.x, q.z)) + .1); if (!this.ok(q.x, q.z, f)) continue; this.add(T, name + id, q.x, q.z, f, atan2(q.tz * wall, -q.tx * wall) + (o.turn ?? 0), act, who, hours, share, o); return true } return false }
        for (const o of y.ports) { if (!o.to.lane) continue; const i = Math.round(o.s / y.ds), id = 'm' + i, r = part(hash(name + id)), big = kind(o.a[0], o.a[1]) !== 'lane', d = r < .5 ? 1 : -1; if (!big) continue; if (r < .16 || r > .9) { let k = 0; for (const e of [3.2, 4.1, 5.2, 6.4]) if (k < 3 && edge(i + Math.round((e * d) / y.ds), id + 'o' + e, 'ojek', ['ojol'], LATE, .7, { gang: name + id + 'o', turn: (k - 1) * .5, ...(k < 2 ? { seat: .42, stool: true } : {}) })) k++ } else if (r < .62) { edge(i + Math.round((3.4 * d) / y.ds), id + 'w', 'nunggu', TOWN, DAY, .5, { gang: name + id + 'w' }); if (r < .5) edge(i + Math.round((4.6 * d) / y.ds), id + 'v', 'nunggu', TOWN, DAY, .5, { gang: name + id + 'w' }) } yield }
        // on the land behind the verge, and across the road: people in the fields, and further up somebody who cuts grass
        const L = this.R?.land; if (L) for (let i = 6; i < n - 4; i += 19) for (const s of [wall, -wall]) { const id = `t${i}${s}`, r = part(hash(name + id)); if (r > .62) continue; const w0 = s === wall ? 0 : (this.ask.road(y.p[i][0], y.p[i][1]).r?.w ?? 6) + 1, look = (e: number) => at(i, (w0 + e) * s), far = look(9 + r * 34), near = look(3 + r * 7), crop = CROPS.has(L.zone(far.x, far.z)), q = crop ? far : near; if (inTown(q.x, q.z) || (!crop && !WILD.has(L.zone(near.x, near.z)))) continue; const f = this.y(q.x, q.z, this.height(q.x, q.z)); if (this.ask.road(q.x, q.z).d < 1.6 || !this.ask.free(q.x, q.z, .32) || this.R!.held.yard(q.x, q.z) > -1e6) continue
          const u = L.zone(q.x, q.z), tall = u === 'kebun-apel' || u === 'jagung'; this.add(T, name + id, q.x, q.z, f, r * 40, tall ? 'panen' : 'tani', ['petani'], FIELD, crop ? .65 : .3); if (crop && r < .3) { const x = q.x + 2.6, z = q.z + 1.4; if (this.ask.free(x, z, .32) && this.ask.road(x, z).d > 3) this.add(T, name + id + 'b', x, z, this.y(x, z, f + .3), r * 40 + .5, tall ? 'panen' : 'tani', ['petani'], FIELD, .5, { gang: name + id }) } yield }
        const shop = (y as Way & { shop?: number[] }).shop; for (let i = 8; i < n - 8; i += 17) { const id = 's' + i, r = part(hash(name + id)), S = shop?.[i] ?? 0, H = y.pull[i] - S - .12; if (H > .3 && r > .93) { if (edge(i, id, 'sayur', ['pasar', 'warung'], GREENS, .9, { seat: .24, stool: true })) { edge(i + Math.round(1.5 / y.ds), id + 'b', 'beli', WOMEN, GREENS, .9, { gang: name + id, turn: 1.3 }); edge(i - Math.round(1.5 / y.ds), id + 'c', 'beli', WOMEN, GREENS, .9, { gang: name + id, turn: -1.3 }) } } else if (r < .12 + min(.45, S * .3 + H * .24)) { if (r < .22) { if (edge(i, id, 'ngobrol', S > .5 ? EATERS : HOMEY, DAY, .5, { turn: 1.4 })) edge(i + Math.round(1.1 / y.ds), id + 'b', 'ngobrol', S > .5 ? TOWN : HOMEY, DAY, .5, { gang: name + id, turn: -1.4 }) } else edge(i, id, r < .32 ? 'telepon' : r < .42 ? 'nunggu' : 'duduk', S > .5 ? YOUNG : HOMEY, DAY, .5, r < .42 ? {} : { seat: .42, stool: true }) } if (i % 34 === 8) yield }
        continue
      }
      for (let i = 9; i < n - 6; i += 21) {
        const id = 'l' + i, r = part(hash(name + id)), stand = (j: number, s: 1 | -1, extra: string, act: Act, who: readonly Kind[], hours: Hours, share: number, turn: number, o: { gang?: string; seat?: number; stool?: boolean } = {}) => { if (j < 1 || j > n - 2) return false; for (const e of [y.w / 2 + .55, y.w / 2 + .3, ...(y.w > 2.4 ? [y.w / 2 - .1] : [])]) { const q = at(j, e * s), f = this.y(q.x, q.z, this.y(y.p[j][0], y.p[j][1], this.height(q.x, q.z)) + .2); if (abs(f - this.y(y.p[j][0], y.p[j][1], f + .2)) > .35 || !this.ask.free(q.x, q.z, .27)) continue; this.add(T, name + id + extra, q.x, q.z, f, atan2(q.tz * s, -q.tx * s) + turn, act, who, hours, share, { gang: name + id, lane: true, ...o }); return true } return false }, s = part(hash(name + id + 's')) < .5 ? 1 : -1 as 1 | -1
        if (r < .16) { if (stand(i, s, '', 'sayur', ['pasar', 'warung'], GREENS, .9, 0, { seat: .24, stool: true })) { stand(i + 1, -s as 1 | -1, 'a', 'beli', WOMEN, GREENS, .9, .3); stand(i - 1, -s as 1 | -1, 'b', 'beli', WOMEN, GREENS, .9, -.4) } } else if (r < .46) { if (stand(i, s, '', 'ngobrol', HOMEY, CHAT, .55, 1.4)) stand(i + 1, s, 'a', 'ngobrol', HOMEY, CHAT, .55, -1.4) } else if (r < .7) stand(i, s, '', 'duduk', MEN, NOON, .45, 0, { seat: .42, stool: true }); yield
      }
    }
  }
  /** Height of the bare ground, in the old town and outside. */ height: (x: number, z: number) => number = () => 0

}
const gap = (a: number, b: number, x: number, z: number) => hypot(max(a * SQUARE - x, 0, x - (a + 1) * SQUARE), max(b * SQUARE - z, 0, z - (b + 1) * SQUARE))
/** Bent over the young plants, both hands in the mud. */
function bend(p: Person, t: number, n: number) { const B = p.bones, s = sin(t * 1.7 + n), up = max(0, sin(t * .21 + n) - .8) * 4.5, k = 1 - min(1, up) * .85; B[0].rotation.x += .42 * k; B[1].rotation.x += .5 * k; B[2].rotation.x += .34 * k; for (const i of [11, 14]) B[i].rotation.x -= .42 * k; for (const [i, e] of [[5, 1], [8, -1]]) { B[i].rotation.set(-1.02 * k - .16 * s * e * k, 0, e * .1); B[i + 1].rotation.set(-.24 * k, 0, 0) } }
/** A child on its heels, busy with something small. */
function squat(p: Person, t: number) { const B = p.bones, k = p.g.scale.y; p.g.position.y -= .44 * k; for (const [h, s] of [[11, 1], [14, -1]]) { B[h].rotation.set(-1.75, s * .25, 0); B[h + 1].rotation.set(2.2, 0, 0); B[h + 2].rotation.set(-.45, 0, 0) } B[1].rotation.x = .4; for (const [a, s] of [[5, 1], [8, -1]]) { B[a].rotation.set(-1 + .12 * sin(t * 2.3 * s), 0, s * .1); B[a + 1].rotation.set(-.5, 0, 0) } }

/** A telephone held up before the face with both hands, and now and then a look past it. */
function snap(p: Person, t: number, n: number) { const B = p.bones, k = sin(t * .5 + n) > .75 ? .75 : 1, w = sin(t * 1.3 + n) * .03; for (const [i, e] of [[5, 1], [8, -1]]) { B[i].rotation.set(-1.18 * k + w, -.32 * e, 0); B[i + 1].rotation.set(-1.02 * k, 0, 0) } B[4].rotation.set(.02, (1 - k) * 1.2, 0) }
/** For the picture: a wave, two fingers beside the face, both arms wide, hands on the hips, or just nicely upright. */
function show(p: Person, n: number) { const B = p.bones, k = n % 5, L = B[5], R = B[8]; if (k === 0) { R.rotation.set(-.35, 0, -2.45); B[9].rotation.set(-.35, 0, 0) } else if (k === 1) { R.rotation.set(-1.05, .25, -.35); B[9].rotation.set(-2.05, 0, 0) } else if (k === 2) { L.rotation.set(-.12, 0, 1.45); R.rotation.set(-.12, 0, -1.45); B[6].rotation.set(-.12, 0, 0); B[9].rotation.set(-.12, 0, 0) } else if (k === 3) { L.rotation.set(.35, 0, .75); R.rotation.set(.35, 0, -.75); B[6].rotation.set(-1.75, 0, -.5); B[9].rotation.set(-1.75, 0, .5) } }

/** From one chalk square to the next. */
function hop(p: Person, t: number) { const B = p.bones, k = t % 5 < 3.2 ? abs(sin(t * 5.2)) : 0; p.g.position.y += k * .17; B[11].rotation.x = -.55 * k; B[12].rotation.x = 1.15 * k; for (const [i, s] of [[5, 1], [8, -1]]) B[i].rotation.set(0, 0, s * (.12 + .75 * k)) }

/** Small things people have with them: stools, brooms, trays with vegetables. One drawing for each kind. */
class Things {
  private m: Record<'kursi' | 'bakul' | 'sapu', THREE.InstancedMesh>; private o = new THREE.Object3D(); private c = new THREE.Color()
  constructor(scene: THREE.Object3D) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), mk = (parts: [THREE.BufferGeometry, string][], n = SLOTS) => { const m = new THREE.InstancedMesh(melt(parts), mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.setColorAt(0, this.c.set('#fff')); m.name = 'barang-istirahat'; scene.add(m); return m }, box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), tray = (x: number, z: number, r = .24): [THREE.BufferGeometry, string] => [new THREE.CylinderGeometry(r, r * .8, .07, 9).translate(x, .05, z), '#c9a25a'], heap = (x: number, z: number, c: string, r = .1): [THREE.BufferGeometry, string] => [new THREE.IcosahedronGeometry(r, 0).scale(1.5, .8, 1.2).translate(x, .12, z), c]
    this.m = { kursi: mk([[new THREE.CylinderGeometry(.15, .17, .04, 8).translate(0, .4, 0), '#ffffff'], ...[[.11, .11], [-.11, .11], [.11, -.11], [-.11, -.11]].map(([x, z]): [THREE.BufferGeometry, string] => [box(.035, .39, .035, x * 1.1, .195, z * 1.1), '#e8e8e8'])]), bakul: mk([tray(0, .05), tray(.52, -.02), tray(-.52, 0), tray(.24, .42, .2), heap(0, .05, '#5f9a3a', .13), heap(.46, -.05, '#d8432e'), heap(.6, .05, '#e07a2e', .08), heap(-.52, 0, '#8fbf4a', .13), heap(.24, .42, '#c9d86a', .09), [box(.42, .2, .3, -.28, .1, .45), '#8f6b45'], heap(-.28, .45, '#4f8a3a', .14)], 12), sapu: mk([[new THREE.CylinderGeometry(.013, .013, 1.15, 5).translate(0, -.42, 0), '#b98a58'], [new THREE.CylinderGeometry(.035, .13, .34, 7).translate(0, -1.12, 0), '#c9a25a']], 24) }
  }
  put(k: 'kursi' | 'bakul', x: number, y: number, z: number, n: number) { const m = this.m[k]; if (m.count >= m.instanceMatrix.count) return; const o = this.o; o.position.set(x, y, z); o.rotation.set(0, k === 'bakul' ? n : n % 6, 0); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count, this.c.set(k === 'bakul' ? '#ffffff' : TINT[n % TINT.length])); m.count++ }
  /** From the right hand down to the ground in front. */
  broom(p: Person, y: number, t: number) { const m = this.m.sapu, h = p.bones[10]; if (!h || m.count >= m.instanceMatrix.count) return; H.setFromMatrixPosition(h.matrixWorld); const a = p.heading; G.set(H.x + sin(a) * (.62 + .2 * sin(t * 3.1)) + cos(a) * .28 * sin(t * 3.1 + .6) + (p.g.position.x - H.x) * .3, y + .02, H.z + cos(a) * (.62 + .2 * sin(t * 3.1)) - sin(a) * .28 * sin(t * 3.1 + .6) + (p.g.position.z - H.z) * .3); this.o.position.copy(H); D.subVectors(H, G); const L = D.length() || 1; this.o.quaternion.setFromUnitVectors(UP, D.divideScalar(L)); this.o.scale.set(1, L / 1.27, 1); this.o.updateMatrix(); this.o.scale.set(1, 1, 1); m.setMatrixAt(m.count, this.o.matrix); m.setColorAt(m.count, this.c.set('#ffffff')); m.count++ }
  /** The list of this frame is complete. */
  end() { for (const k of ['kursi', 'bakul', 'sapu'] as const) { const m = this.m[k]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } } }
  begin() { for (const k of ['kursi', 'bakul', 'sapu'] as const) this.m[k].count = 0 }
}
const TINT = ['#d8392e', '#2f74bd', '#3f9a5a', '#e8b530', '#efe9da'], H = new THREE.Vector3(), G = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
/** A few simple shapes in one, each in its own colour. */
function melt(parts: [THREE.BufferGeometry, string][]) { const P: number[] = [], N: number[] = [], C: number[] = [], c = new THREE.Color(); for (const [g0, col] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, a = g.attributes.position, n = g.attributes.normal; c.set(col); for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g }
