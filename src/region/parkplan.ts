import { type P2, Rng, clamp, inPoly, lerp, segDist } from '../util'
import { Around, type Town } from './around'
import { SQUARE, inTown } from './land'
import type { Region } from './region'
import type { Plot } from './square.ts'
import { bentuk, motor } from '../kendaraan/daftar'
import { pilihMobil, pilihMotor } from '../kendaraan/campur'
import { JENIS, KALA, LANGKAH, TUGAS, separuh } from './mobil-parkir.ts'
/* ------------------------------------------------------------------ *
 *  PARK PLAN: where scooters and cars may stand, and whose they are.   *
 *  In front of shops and stalls, along the kerb of wide roads, on      *
 *  porches and yards, beside the fields. Everything is read from the   *
 *  roads, plots, doors and shop fronts there are, the same every time. *
 *  Never before a door, on a crossing, in the mouth of an alley or on   *
 *  the whole pavement; the lanes go round what stands on the asphalt.  *
 * ------------------------------------------------------------------ */
type XZ = { x: number; z: number }
/** Whose it is, which says when it stands there. */
export type Whose = 'toko' | 'warung' | 'rumah' | 'kos' | 'kantor' | 'sawah' | 'jalan' | 'depan' | 'wisata' | 'terminal' | 'inap'
export type Stand = { x: number; z: number; a: number; /** name of the model in SPECS; '' = a scooter */ car: string; paint: string; /** key of the motorbike; '' = a car */ jenis: string; who: Whose; /** 0..1: it is there while this is below the share of the hour */ u: number; /** a landmark says that it stands here, on its own ground */ tetap?: boolean }
/** A piece of the map that is planned in one go. */
export type Tile = { x: number; z: number; r: number; job(): Generator<void>; ready(): boolean; stands: Stand[] | null }
type Lane = { x: number[]; z: number[]; tx: number[]; tz: number[]; ds: number; len: number; car: boolean; ring: boolean; dir: 1 | -1; road: { id: string } }
type Road = { id: string; name: string; kind: string; w: number; walk: number; oneway?: boolean; p: P2[]; /** half the strip in the middle, at s metres along it: not part of `w` */ tengah?(s: number): number }
type NetLike = { roads: unknown[]; lanes: unknown[]; nodes: { x: number; z: number; kind: string; ins: { road: unknown }[]; outs: { road: unknown }[] }[] }
type World = Town & { h(x: number, z: number): number; road(x: number, z: number): { d: number; r: { id: string; name: string } | null }; collide(p: XZ, r: number): boolean; crossings: { a: P2; b: P2; w: number }[]; fronts: { a: P2; b: P2; kind: string }[]; region: Region | null }
const hyp = Math.hypot, { sin, cos, abs, max, min, floor, PI } = Math
/** Share of them that stand there, by the hour. */
const DAY: Record<Whose, [number, number][]> = {
  toko: [[0, .04], [6.5, .1], [8, .55], [10, .88], [12, .82], [14, .74], [16.5, .94], [19.5, .82], [21.3, .42], [22.5, .08], [24, .04]], warung: [[0, .12], [4.5, .2], [6, .6], [7.5, .85], [9.5, .62], [12, .95], [14, .6], [17, .82], [19, .95], [21.5, .75], [23, .35], [24, .12]],
  rumah: [[0, .92], [5.5, .9], [7, .58], [8.5, .4], [12, .44], [14, .46], [17, .7], [19, .85], [24, .92]], kos: [[0, .9], [6.5, .8], [8, .36], [15, .42], [18, .66], [22, .86], [24, .9]], kantor: [[0, .05], [6.5, .14], [7.3, .85], [12, .9], [15.5, .7], [17, .3], [19, .2], [24, .05]],
  sawah: [[0, 0], [5, .15], [6.5, .8], [10.5, .7], [12, .4], [14, .6], [16.5, .45], [18, .02], [24, 0]], jalan: [[0, .1], [6, .22], [7, .5], [8.5, .74], [11, .92], [13, .84], [17, 1], [19.5, .95], [21.5, .62], [23, .25], [24, .1]], depan: [[0, .5], [5.5, .5], [7, .62], [9, .68], [12, .7], [17, .88], [20, .86], [22.5, .62], [24, .5]],
  // part of the look of a place: coaches while there is something to see, minibuses while there are passengers, and what sleeps there
  wisata: [[0, 0], [7, 0], [8, 1.01], [17.5, 1.01], [19, .5], [22, 0], [24, 0]], terminal: [[0, .2], [4.5, .3], [5.5, 1.01], [18, 1.01], [21, .3], [24, .2]], inap: [[0, 1.01], [24, 1.01]],
}
export const share = (w: Whose, h: number) => { const D = DAY[w]; h = ((h % 24) + 24) % 24; let i = 1; while (i < D.length - 1 && D[i][0] < h) i++; const [a, p] = D[i - 1], [b, q] = D[i]; return lerp(p, q, clamp((h - a) / (b - a))) }
/** Circles that must be free: along it, and how wide. */
const BIKE: [number, number][] = [[.56, .33], [0, .35], [-.56, .33]], CAR: [number, number][] = [[1.35, .88], [0, .9], [-1.35, .88]], CHUNK = 60, CELL = 4, BED = 40
/** Ground where one may stand, plots that are planted or quiet, and strips along the big roads that are planted or taken. */
const BARE = new Set(['halaman', 'parkir', 'kavling', 'lapangan']), GREEN = new Set(['sawah', 'kebun-sayur', 'kebun-apel', 'kebun-bunga', 'jagung', 'hutan', 'kolam', 'makam', 'tepi-sungai']), STRIP = /ladang|tanaman|median|bunga|bibit|lapak|pkl|selokan/
const USE: Partial<Record<Plot['use'], [Whose, number, number]>> = { toko: ['toko', 1, 4], warung: ['warung', 2, 5], bengkel: ['toko', 2, 4], kos: ['kos', 2, 5], khusus: ['kantor', 3, 7], bibit: ['toko', 1, 2], 'pabrik-kecil': ['kantor', 3, 6], vila: ['rumah', 0, 1] }
/** The same for what is longer than a car. */
const badan = (car: string) => { if (!car) return BIKE; const [l, w] = separuh(car), o = CAR.slice(); for (let f = l - w; f > 1.6; f -= 1) o.push([f, w], [-f, w]); return o }
const seed = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return abs(h) }
export class ParkPlan {
  private taken = new Map<number, { x: number; z: number; r: number }[]>(); private doors = new Map<number, { x: number; z: number; a: number }[]>(); private ends = new Map<number, XZ[]>(); /** points along the alleys, r = half as wide */ private gangs = new Map<number, { x: number; z: number; r: number }[]>(); /** beds, fields and graves, by pieces of BED metres: nothing in them is solid, and nobody parks there */ private beds = new Map<number, P2[][]>(); private known = new Set<string>(); private lanes = new Map<string, Lane[]>(); private knots = new Map<number, (XZ & { r: number })[]>(); private around: Around; private O = { shops: 0, homes: 0, sure: true }
  /** roads in pieces, and the shop fronts of the old town */ fixed: Tile[] = []; private squares = new Map<string, Tile>()
  constructor(private w: World, private net: NetLike, there: Iterable<{ x: number; z: number; a: number; car: boolean }>) {
    this.around = new Around(w); for (const s of there) this.take(s.x, s.z, s.a, s.car); for (const l of net.lanes as Lane[]) { const o = this.lanes.get(l.road.id); o ? o.push(l) : this.lanes.set(l.road.id, [l]) }
    for (const n of net.nodes) { const all = [...n.ins, ...n.outs].map(l => l.road); if (n.kind === 'cross' && all.every(r => r === all[0]) && all.length > 2) continue /* one long road in two pieces */; const big = new Set((all as Road[]).filter(r => r.kind !== 'lane').map(r => r.id)).size > 1 || n.kind === 'ring'; this.push(this.knots, n.x, n.z, 40, { x: n.x, z: n.z, r: big ? 12 : 3 }) }
    for (const r of net.roads as Road[]) { let s = 0; const L = r.p.reduce((q, p, i) => q + (i ? hyp(p[0] - r.p[i - 1][0], p[1] - r.p[i - 1][1]) : 0), 0), n = max(1, Math.round(L / CHUNK)); for (let k = 0; k < n; k++, s += L / n) { const m = on(r.p, s + L / n / 2), a = s, b = s + L / n; this.fixed.push({ x: m.x, z: m.z, r: L / n / 2 + 8, stands: null, ready: () => this.there(m.x, m.z, L / n / 2 + 6), job: () => this.along(r, a, b, r.id + k) }) } }
    const by = new Map<string, World['fronts']>(); for (const f of w.fronts) { const k = floor(f.a[0] / 60) + '_' + floor(f.a[1] / 60), o = by.get(k); o ? o.push(f) : by.set(k, [f]) } for (const [k, F] of by) this.fixed.push({ x: F[0].a[0], z: F[0].a[1], r: 60, stands: null, ready: () => true, job: () => this.shops(F, k) })
  }
  /** The villages that are there now. */
  tiles(x: number, z: number, r: number, into: Tile[]) {
    into.length = 0; for (const t of this.fixed) if (abs(t.x - x) < r + t.r && abs(t.z - z) < r + t.r) into.push(t); const H = this.w.region?.homes; if (H) for (const h of H.all.values()) { const X = (h.ix + .5) * SQUARE, Z = (h.iz + .5) * SQUARE; if (abs(X - x) > r + 180 || abs(Z - z) > r + 180) continue; let t = this.squares.get(h.key); if (!t) this.squares.set(h.key, (t = { x: X, z: Z, r: 178, stands: null, ready: () => !!H.all.get(h.key)?.view, job: () => this.yards(h.key) })); into.push(t) } return into
  }
  private there(x: number, z: number, r: number) { const R = this.w.region; if (!R) return true; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const X = x + a, Z = z + b; if (inTown(X, Z)) continue; const k = floor(X / SQUARE) + '_' + floor(Z / SQUARE), s = R.squares.get(k); if (!s) return false; const q = s.b.sq; if (q && (q.plots.length || q.alleys.length) && !R.homes?.all.get(k)?.view) return false } return true }
  private push<T extends XZ>(m: Map<number, T[]>, x: number, z: number, c: number, o: T) { const k = floor(x / c) * 65536 + floor(z / c), l = m.get(k); l ? l.push(o) : m.set(k, [o]) }
  private *cells<T>(m: Map<number, T[]>, x: number, z: number, c: number) { const a = floor(x / c), b = floor(z / c); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = m.get(i * 65536 + j); if (l) yield* l } }
  private take(x: number, z: number, a: number, car: boolean) { for (const [f, r] of car ? CAR : BIKE) this.push(this.taken, x + sin(a) * f, z + cos(a) * f, CELL, { x: x + sin(a) * f, z: z + cos(a) * f, r }) }
  /** The circles of everything in this list. */
  static circles(L: readonly Stand[]) { return L.flatMap(s => badan(s.car).map(([f, r]) => ({ x: s.x + sin(s.a) * f, z: s.z + cos(s.a) * f, r }))) }
  /** Something of ours stands within r of here: people walk round it. */
  at(x: number, z: number, r: number) { for (const o of this.cells(this.taken, x, z, CELL)) if (hyp(o.x - x, o.z - z) < o.r + r) return true; return false }
  /** Doors and the ends of alleys of the square with this place. */
  private learn(x: number, z: number) {
    const k = floor(x / SQUARE) + '_' + floor(z / SQUARE); if (this.known.has(k)) return; const h = this.w.region?.homes?.all.get(k); if (!h?.view) return; this.known.add(k); const D = h.view.data.doors; for (let i = 0; i < D.length; i += 4) this.push(this.doors, D[i], D[i + 2], CELL, { x: D[i], z: D[i + 2], a: D[i + 3] }); for (const s of this.landmark(h.view.data.mobil)) for (const [f, r] of badan(s.car)) this.push(this.taken, s.x + sin(s.a) * f, s.z + cos(s.a) * f, CELL, { x: s.x + sin(s.a) * f, z: s.z + cos(s.a) * f, r }); for (const l of h.sq.alleys) for (let i = 1; i < l.p.length; i++) { const [a, , b] = l.p[i - 1], [c, , e] = l.p[i], n = Math.max(1, Math.ceil(hyp(c - a, e - b) / 1.2)); for (let k = 0; k <= n; k++) { const X = a + ((c - a) * k) / n, Z = b + ((e - b) * k) / n; this.push(this.gangs, X, Z, CELL, { x: X, z: Z, r: l.w / 2 }) } } for (const l of h.sq.alleys) for (const p of [l.p[0], l.p[l.p.length - 1]]) this.push(this.ends, p[0], p[2], 8, { x: p[0], z: p[2] })
    for (const f of h.sq.land) if (!BARE.has(f.use)) this.sow(f.p); for (const q of h.sq.plots) if (GREEN.has(q.use)) this.sow(q.p)
    for (const q of h.sq.pinggir ?? []) if (STRIP.test(q.k) && q.p.length > 1) { const far = q.p.map((e, i): P2 => { const a = q.p[max(0, i - 1)], b = q.p[min(q.p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[2] - a[2]) || 1; return [e[0] + ((b[2] - a[2]) / l) * q.d, e[2] - ((b[0] - a[0]) / l) * q.d] }); this.sow([...q.p.map((e): P2 => [e[0], e[2]]), ...far.reverse()]) }
    for (const p of h.sq.plots) if (p.gate && p.gate[1] > 2.3) { const a = p.p[p.gate[2]], b = p.p[(p.gate[2] + 1) % p.p.length], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, t = p.gate[0] / l; this.push(this.ends, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 8, { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t }) }
  }
  /** What the landmarks of a square have standing there. The paint is the one of the catalogue nearest to what was asked for; where the paint is a whole painting with letters, each one gets another. */
  private landmark(M: ArrayLike<number>) {
    const o: Stand[] = []; for (let i = 0; i < M.length; i += LANGKAH) {
      const k = JENIS[M[i + 3]], x = M[i], z = M[i + 1]; if (TUGAS.has(k) || inTown(x, z)) continue; const who = KALA[M[i + 5]] as Whose, r = new Rng(floor(x * 13.7) * 733 + floor(z * 9.1)), u = r.next(), car = k === 'motor' ? '' : k, jenis = car ? '' : pilihMotor(this.spot('toko'), r.next()), cat = car ? bentuk(car).cat : motor(jenis).cat, far = (c: string) => { const n = parseInt(c.slice(1), 16), q = M[i + 4]; return hyp((n >> 16) - (q >> 16), ((n >> 8) & 255) - ((q >> 8) & 255), (n & 255) - (q & 255)) }
      const paint = car && bentuk(car).lukis ? cat[(i / LANGKAH) % cat.length] : cat.reduce((a, b) => (far(b) < far(a) ? b : a)); o.push({ x, z, a: M[i + 2], car, paint, jenis, who, u, tetap: true })
    } return o
  }
  private sow(p: P2[]) { const X = p.map(q => q[0]), Z = p.map(q => q[1]); for (let i = floor((min(...X) - 1) / BED); i <= floor((max(...X) + 1) / BED); i++) for (let j = floor((min(...Z) - 1) / BED); j <= floor((max(...Z) + 1) / BED); j++) { const k = i * 65536 + j, o = this.beds.get(k); o ? o.push(p) : this.beds.set(k, [p]) } }
  /** In a bed or a field, or less than r beside it? */
  private green(x: number, z: number, r: number) { for (const p of this.beds.get(floor(x / BED) * 65536 + floor(z / BED)) ?? []) { if (inPoly(p, x, z)) return true; for (let i = 0; i < p.length; i++) if (segDist(x, z, p[i], p[(i + 1) % p.length]).d < r) return true } return false }
  /** Metres to the edge of the nearest road or alley. */
  private way(x: number, z: number) { let d = this.w.road(x, z).d; for (const o of this.cells(this.gangs, x, z, CELL)) d = min(d, hyp(o.x - x, o.z - z) - o.r); return d }
  private P = { x: 0, z: 0 }
  /** In front of a door, less than `half` beside the middle of it? */
  private door(x: number, z: number, half: number) { for (const d of this.cells(this.doors, x, z, CELL)) { const u = x - d.x, v = z - d.z, e = u * sin(d.a) + v * cos(d.a); if (e > -.4 && e < 3.4 && abs(u * cos(d.a) - v * sin(d.a)) < half) return true } return false }
  private free(x: number, z: number, a: number) { for (const [f, r] of BIKE) { this.P.x = x + sin(a) * f; this.P.z = z + cos(a) * f; if (this.w.collide(this.P, r)) return false } return true }
  /** On a crossing, or where people wait for it? */
  private zebra(x: number, z: number, r: number) { for (const c of this.w.crossings) if (abs(c.a[0] - x) < 24 && abs(c.a[1] - z) < 24 && segDist(x, z, c.a, c.b).d < c.w / 2 + r + 1.1) return true; return false }
  /** A scooter in its own place on a porch: beside the door and not out in the alley. */
  private porch(x: number, z: number, a: number) { for (const [f, r] of BIKE) { const X = x + sin(a) * f, Z = z + cos(a) * f; if (this.at(X, Z, r - .04) || this.door(X, Z, .42 + r) || this.way(X, Z) < r - .06 || this.zebra(X, Z, r)) return false } return true }
  /** Room for it here? `asphalt`: it stands on the road on purpose. */
  clear(x: number, z: number, a: number, car: boolean, asphalt = false, again = false) {
    const s = sin(a), c = cos(a), P = this.P, W = this.w; for (const [f, r] of car ? CAR : BIKE) {
      const X = x + s * f, Z = z + c * f; if (!asphalt && (again ? W.road(X, Z).d < r - .14 : this.way(X, Z) < r - .03)) return false; P.x = X; P.z = Z; if (W.collide(P, r + .04)) return false; if (!again && (this.at(X, Z, r + .02) || (!asphalt && this.green(X, Z, r)) || this.door(X, Z, .5 + r) || this.zebra(X, Z, r))) return false
    }
    const l = car ? 1.9 : .8, b = car ? .8 : .3, h = [W.h(x + s * l, z + c * l), W.h(x - s * l, z - c * l), W.h(x + c * b, z - s * b), W.h(x - c * b, z + s * b)]; return abs(h[0] - h[1]) < (car ? .62 : .3) && abs(h[2] - h[3]) < (car ? .3 : .14)
  }
  /** Cars that stand near by, so that no two of them look the same. */ private twins = new Map<number, { x: number; z: number; k: string }[]>()
  private add(out: Stand[], r: Rng, x: number, z: number, a: number, car: string, who: Whose, u = r.next()) {
    const last = out[out.length - 1]; const jenis = car ? '' : pilihMotor(this.spot(who), r.next()), cat = car ? bentuk(car).cat : motor(jenis).cat; let paint = r.pick(cat); const same = () => { if (!car) return !!last && last.jenis === jenis && last.paint === paint; for (const o of this.cells(this.twins, x, z, 30)) if (o.k === car + paint && hyp(o.x - x, o.z - z) < 30) return true; return false }
    for (let i = 0; i < 9 && same(); i++) paint = r.pick(cat); if (car) this.push(this.twins, x, z, 30, { x, z, k: car + paint }); out.push({ x, z, a, car, paint, jenis, who, u }); this.take(x, z, a, !!car); /* a bus is longer than the circles of a car: nobody stands in its ends */ const half = car ? bentuk(car).spec.L / 2 - .9 : 0; for (let f = half; f > 1.5; f -= 1) for (const e of [f, -f]) this.push(this.taken, x + sin(a) * e, z + cos(a) * e, CELL, { x: x + sin(a) * e, z: z + cos(a) * e, r: .95 })
  }
/** What belongs there comes from the mix of kendaraan/campur.ts. */
  private spot(who: Whose) { return { jalan: who === 'sawah' ? 'farm' : who === 'rumah' || who === 'kos' ? 'lane' : 'street', parkir: true, kafe: who === 'warung' } }
  private model(r: Rng, who: Whose) { return pilihMobil(this.spot(who), r.next()) }

  /* ---------------- along the roads ---------------- */
  /** Not beside a junction, a crossing, the mouth of an alley or a gate. */
  private open(road: Road, x: number, z: number, nx: number, nz: number) {
    for (const k of this.cells(this.knots, x, z, 40)) if (hyp(k.x - x, k.z - z) < road.w / 2 + k.r) return false; for (const c of this.w.crossings) if (abs(c.a[0] - x) < 24 && abs(c.a[1] - z) < 24 && segDist(x, z, c.a, c.b).d < c.w / 2 + 5.5) return false
    for (const e of this.cells(this.ends, x, z, 8)) if (hyp(e.x - x, e.z - z) < 4.6) return false; for (const o of [1.6, 3.2]) { const q = this.w.road(x + nx * o, z + nz * o); if (q.r && q.r.id !== road.id && q.r.name !== road.name && q.d < 2) return false } return true
  }
  /** Lanes that were moved: where they ran before, and how far each point has gone. */ private moved = new Map<Lane, { x: number[]; z: number[]; tx: number[]; tz: number[]; off: Float32Array }>()
  /** Makes room for something that stands on the asphalt: the lanes beside it swing out a little, always counted from where they ran before, so a row of cars does not push them further and further. false: they would come too close to the ones next to them. */
  private swing(road: Road, x: number, z: number, tx: number, tz: number, half: number, long: number, gap = .28) {
    const all: { l: Lane; o: { x: number[]; z: number[]; tx: number[]; tz: number[]; off: Float32Array }; off: Float32Array }[] = [], mates = this.lanes.get(road.id) ?? []; for (const l of mates) {
      const o = this.moved.get(l) ?? { x: l.x, z: l.z, tx: l.tx, tz: l.tz, off: new Float32Array(l.x.length) }, N = o.x.length, half2 = l.car ? .98 : .42; let off: Float32Array | null = null; const w = Math.ceil(15 / l.ds); for (let i = 0; i < N; i++) {
        const dx = o.x[i] - x, dz = o.z[i] - z; if (abs(dx) > 9 || abs(dz) > 9 || abs(dx * tx + dz * tz) > long + 1.6) continue; const e = abs(dx * tz - dz * tx), need = half + half2 + gap - e; if (need <= .02) continue; const end = min(i * l.ds, l.len - i * l.ds); if (end < (need < .4 ? 4 : 9) || need > 1.4) return false; const out = Math.sign(dx * o.tz[i] - dz * o.tx[i]) || 1
        off ??= o.off.slice(); for (let k = max(0, i - w); k <= min(N - 1, i + w); k++) { if (k * l.ds < 2 || l.len - k * l.ds < 2) continue; const t = 1 - abs(k - i) / (w + 1), g = need * t * t * (3 - 2 * t); if (g > abs(off[k])) off[k] = g * out } // out, and softly back again
      } if (off) all.push({ l, o, off })
    }
    for (const { l, o, off } of all) for (let i = 0; i < off.length; i++) { if (off[i] === o.off[i]) continue; const X = o.x[i] + o.tz[i] * off[i], Z = o.z[i] - o.tx[i] * off[i]; for (const q of mates) { if (q === l) continue; const least = l.car && q.car ? (q.dir === l.dir ? 2.3 : 2.45) : 1.6, M = all.find(e => e.l === q); for (let k = 0; k < q.x.length; k++) { const dx = (M ? M.o.x[k] + M.o.tz[k] * M.off[k] : q.x[k]) - X, dz = (M ? M.o.z[k] - M.o.tx[k] * M.off[k] : q.z[k]) - Z; if (abs(dx) < least && abs(dz) < least && dx * dx + dz * dz < least * least) return false } } }
    for (const { l, o, off } of all) { o.off = off; this.moved.set(l, o); const N = off.length; l.x = o.x.map((v, i) => v + o.tz[i] * off[i]); l.z = o.z.map((v, i) => v - o.tx[i] * off[i]); l.tx = o.tx.slice(); l.tz = o.tz.slice(); for (let i = 0; i < N; i++) { const a = max(0, i - 1), b = min(N - 1, i + 1); if (!off[a] && !off[b]) continue; const e = hyp(l.x[b] - l.x[a], l.z[b] - l.z[a]) || 1; l.tx[i] = (l.x[b] - l.x[a]) / e; l.tz[i] = (l.z[b] - l.z[a]) / e } } return true
  }
  private *along(road: Road, s0: number, s1: number, id: string): Generator<void> {
    const out = (this.job = [] as Stand[]); if (road.kind === 'path' || road.id === 'ring') return; for (const o of [s0, s1]) { const q = on(road.p, o); this.learn(q.x, q.z) }
    for (const side of [1, -1] as const) {
      const r = new Rng(seed(id) + (side > 0 ? 3 : 11)), kerb = (s: number) => road.w / 2 + (road.tengah?.(s) ?? 0) /* a strip in the middle moves both kerbs outwards */, wide = road.kind !== 'lane' && road.w >= 8.4 && (!road.oneway || side > 0), O = this.O; if (wide) for (let s = s0 + r.range(0, 7); s < s1 - 3;) {
        const m = on(road.p, s, side * (kerb(s) - .9)); this.around.at(m.x, m.z, O); const busy = O.shops > 6 ? .86 : O.shops > 2 ? .68 : O.shops > .5 ? .5 : O.homes > 5 ? .62 : O.homes > 1 ? .3 : 0; if (!r.chance(busy)) { s += r.range(6, 13); yield; continue }
        const bikes = r.chance(O.shops > .5 ? .55 : .4), n = bikes ? r.int(O.shops > .5 ? 4 : 2, O.shops > .5 ? 9 : 4) : r.int(1, O.shops > 3 ? 3 : 2), who: Whose = O.shops > .5 ? 'jalan' : 'depan', turn = r.range(.75, 1.05) * (r.chance(.5) ? 1 : -1); for (let e = 0; e < n; e++) {
          s += bikes ? .78 / sin(abs(turn)) : 5.9; if (s > s1 - 1) break; const off = bikes ? .78 : .86, q = on(road.p, s, side * (kerb(s) - off)), nx = q.tz * side, nz = -q.tx * side, dir = road.oneway || side > 0 ? 0 : PI, a = Math.atan2(q.tx, q.tz) + dir + (bikes ? turn : 0) + r.range(-.05, .05); yield
          if (!this.open(road, q.x, q.z, nx, nz) || !this.clear(q.x, q.z, a, !bikes, true) || !this.swing(road, q.x, q.z, q.tx, q.tz, bikes ? .95 : .9, bikes ? .6 : 2.15)) continue; this.add(out, r, q.x, q.z, a, bikes ? '' : this.model(r, who), who)
        } s += r.range(5, 13)
      }
      // too narrow for that: a scooter or two, close to the edge
      else if (road.kind !== 'lane' && road.w >= 5.9 && (!road.oneway || road.w >= 8.4)) for (let s = s0 + r.range(0, 9); s < s1 - 2;) {
        const m = on(road.p, s, side * (kerb(s) - .42)); this.around.at(m.x, m.z, O); if (!r.chance(O.shops > 2 ? .62 : O.shops > .5 ? .55 : O.homes > 5 ? .62 : O.homes > 1 ? .3 : 0)) { s += r.range(5, 11); yield; continue }
        for (let n = r.int(1, O.shops > 2 ? 4 : 2); n > 0; n--, s += 2.05) { if (s > s1 - 1) break; const q = on(road.p, s, side * (kerb(s) - .42)), a = Math.atan2(q.tx, q.tz) + (side > 0 || road.oneway ? 0 : PI) + r.range(-.06, .06); yield; if (this.open(road, q.x, q.z, q.tz * side, -q.tx * side) && this.clear(q.x, q.z, a, false, true) && this.swing(road, q.x, q.z, q.tx, q.tz, .36, .95, .2)) this.add(out, r, q.x, q.z, a, '', O.shops > .5 ? 'warung' : 'depan') } s += r.range(4, 11)
      }
      // a narrow village road: on the verge in front of the houses, beside the strip where people walk
      else if (road.kind !== 'lane') for (let s = s0 + r.range(0, 8); s < s1 - 2; s += r.range(4, 12)) {
        const m = on(road.p, s, side * (kerb(s) + 1)); this.around.at(m.x, m.z, O); if (!r.chance(O.shops > .5 ? .6 : O.homes > 4 ? .5 : O.homes > 1 ? .28 : 0)) { yield; continue }
        for (let n = r.int(1, O.shops > .5 ? 3 : 2); n > 0; n--, s += 2.05) for (const off of [road.walk + .4, road.walk + .85, road.walk + 1.4]) { const q = on(road.p, s, side * (kerb(s) + off)), a = Math.atan2(q.tx, q.tz) + (side > 0 ? 0 : PI) + r.range(-.1, .1); yield; if (s < s1 - 1 && this.open(road, q.x, q.z, q.tz * side, -q.tx * side) && this.clear(q.x, q.z, a, false)) { this.add(out, r, q.x, q.z, a, '', O.shops > .5 ? 'warung' : 'rumah'); break } }
      }
      // out in the fields: somebody is at work there, and their scooter waits on the verge
      if (r.chance(road.kind === 'main' ? .2 : .42)) { const s = r.range(s0 + 6, max(s0 + 7, s1 - 6)), big = road.w > 4.4 && r.chance(.22); for (const off of big ? [1.25, 1.7] : [.62, 1, 1.5]) { const q = on(road.p, s, side * (kerb(s) + off)); this.around.at(q.x, q.z, O); if (O.shops + O.homes > 2) break; const a = Math.atan2(q.tx, q.tz) + (side > 0 ? 0 : PI) + r.range(-.2, .2); if (this.open(road, q.x, q.z, q.tz * side, -q.tx * side) && this.clear(q.x, q.z, a, big)) { this.add(out, r, q.x, q.z, a, big ? this.model(r, 'sawah') : '', 'sawah'); break } yield } }
    }
  }
  private job: Stand[] = []; /** what the last finished job found */ get found() { return this.job }

  /* ---------------- in front of shops and houses ---------------- */
  /** A row in front of one front, a to b from left to right as seen from the street, n to the street. Leaves the middle and a strip to walk on free. */
  private *row(out: Stand[], r: Rng, ax: number, az: number, bx: number, bz: number, nx: number, nz: number, who: Whose, n: number, middle: boolean): Generator<void> {
    const L = hyp(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; if (L < 1.6 || !n) return; let D = 0; while (D < 8 && this.way(ax + ux * L / 2 + nx * (D + .3), az + uz * L / 2 + nz * (D + .3)) > 0) D += .3
    for (const out0 of [0, .7, 1.4, 2.1]) {
      const room = D - out0 - (D < 7.9 ? 1.05 : 0), nose = room >= 2.05, flat = room >= .85; if (!nose && !flat) return; const step = nose ? .8 : 2, t = out0 + (nose ? 1.08 : .46), first = r.chance(.5), a0 = Math.atan2(-nx, -nz) + (nose ? r.range(-.16, .16) : PI / 2); let got = 0; for (let u = .5; u < L - .4 && got < n; u += step) {
        const e = first ? u : L - u; if (middle && L > 3 && e > L * .3 && e < L * .7) continue; const x = ax + ux * e + nx * t, z = az + uz * e + nz * t, a = a0 + r.range(-.07, .07); yield; if (!this.clear(x, z, a, false)) continue; this.add(out, r, x, z, a, '', who); got++
      } if (got) return
    }
  }
  private *shops(F: World['fronts'], id: string): Generator<void> {
    const out = (this.job = [] as Stand[]), r = new Rng(seed(id)); for (const f of F) { let nx = -(f.b[1] - f.a[1]), nz = f.b[0] - f.a[0]; const l = hyp(nx, nz) || 1; nx /= l; nz /= l; const m: P2 = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2]; if (this.w.road(m[0] + nx * 2, m[1] + nz * 2).d > this.w.road(m[0] - nx * 2, m[1] - nz * 2).d) { nx = -nx; nz = -nz } yield* this.row(out, r, f.a[0], f.a[1], f.b[0], f.b[1], nx, nz, 'toko', r.int(1, 4), true) }
  }
  private *yards(key: string): Generator<void> {
    const out = (this.job = [] as Stand[]), h = this.w.region?.homes?.all.get(key); if (!h?.view) return; const r = new Rng(seed(key)), X = (h.ix + .5) * SQUARE, Z = (h.iz + .5) * SQUARE; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) this.learn(X + a * SQUARE, Z + b * SQUARE)
    out.push(...this.landmark(h.view.data.mobil)); const P = h.view.data.parks, near = (x: number, z: number) => { let o: Plot | null = null, d = 15; for (const p of h.sq.plots) if (p.home) { const e = hyp(p.home.x - x, p.home.z - z) - min(p.home.w, p.home.d) / 2; if (e < d) { d = e; o = p } } return o }
    for (let i = 0; i < P.length; i += 3) { // porches and bays that were built for it
      const x = P[i], z = P[i + 1], a = P[i + 2], p = near(x, z); if (i % 24 === 0) yield; if (inTown(x, z)) continue; const ride = p?.card?.ride ?? '', who: Whose = !p ? 'kantor' : p.use === 'rumah' ? 'rumah' : (USE[p.use]?.[0] ?? 'rumah'), foot = who === 'rumah' && ride.startsWith('jalan kaki'); if (foot) continue
      const bay = i + 3 < P.length && hyp(P[i + 3] - x, P[i + 4] - z) > 2.3 && hyp(P[i + 3] - x, P[i + 4] - z) < 3, car = /mobil|pikap/.test(ride) ? .9 : bay && who === 'kantor' ? .7 : .1; if (r.chance(car) && this.clear(x, z, a, true)) this.add(out, r, x, z, a, /pikap/.test(ride) ? 'juragan' : this.model(r, who), who); else if (!bay || r.chance(.4)) for (const o of [0, .45, -.45, .85, -.85, 1.3, -1.3]) { const h = p?.home?.a ?? a, X = x + cos(h) * o, Z = z - sin(h) * o; if (!this.porch(X, Z, a) || (o && !this.free(X, Z, a))) continue; this.add(out, r, X, Z, a + r.range(-.05, .05), '', who); break }
    }
    for (const p of h.sq.plots) { const u = USE[p.use], q = p.home; if (!u || !q) continue; const nx = sin(q.a), nz = cos(q.a), fx = q.x + (nx * q.d) / 2, fz = q.z + (nz * q.d) / 2; if (inTown(fx, fz)) continue; yield* this.row(out, r, fx - (nz * q.w) / 2, fz + (nx * q.w) / 2, fx + (nz * q.w) / 2, fz - (nx * q.w) / 2, nx, nz, u[0], r.int(u[1], u[2]), false) }
  }
}
/** The point s metres along a line, `o` metres to its left. */
function on(p: P2[], s: number, o = 0) { let i = 1; for (; i < p.length - 1; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l) break; s -= l } const a = p[i - 1], b = p[i], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, t = clamp(s / l), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; return { x: lerp(a[0], b[0], t) + tz * o, z: lerp(a[1], b[1], t) - tx * o, tx, tz } }
