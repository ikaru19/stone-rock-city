import { MOBIL, bentuk } from '../kendaraan/daftar'
import { pilihMobil } from '../kendaraan/campur'
import type { Ride, Spot } from '../game/types'
import { DINAS } from '../dinas-data'
import { MOTOR } from '../dinas-motor'
import { SITES } from '../layout'
import { P2, V3, inPoly, segDist, v3 } from '../util'
import { SQUARE } from './land'
import { JENIS, LANGKAH, TUGAS, separuh } from './mobil-parkir.ts'
import type { Region } from './region'
/* ------------------------------------------------------------------ *
 *  WHERE THE VEHICLES WITH A JOB STAND: an ambulance at the hospital, *
 *  a fire truck at the fire station. The map may say exactly where    *
 *  (parkirDinas); where it says nothing a free place is looked for in *
 *  the front yard, off the road, clear of doors and of the way in.    *
 *  They are there while the player is near, come and go unseen, and   *
 *  whatever the player has taken or moved is no longer ours.          *
 * ------------------------------------------------------------------ */
export type Titik = Spot & { jenis: string; key: string }
type XZ = { x: number; z: number }
/** What the map can say, on a landmark point or on a plot: world metres, `a` = the way the vehicle looks. */
export type Parkir = { x: number; z: number; a: number; jenis: string }
/** Which place has what, and how many at most. The first rule that fits counts. */
const ATURAN: [RegExp, [string, number][]][] = [
  [/^SD |^SMP |^SMA |^SMK |^TK |sekolah|langgar|masjid|musala|makam/i, []],
  [/polres/i, [['reksa-mobil', 3], ['reksa-motor', 4]]], [/polsek|pos polisi|pos reksa/i, [['reksa-mobil', 1], ['reksa-motor', 2]]],
  [/rumah sakit|\brs\b/i, [['ambulans', 3]]], [/puskesmas|klinik/i, [['ambulans', 1]]], [/damkar|pemadam/i, [['damkar', 2]]],
  [/koperasi|kopdes/i, [['kopdes', 1]]], [/barak/i, [['truk-hijau', 3]]], [/gunung resik|tempat pembuangan|truk sampah/i, [['truk-sampah', 2]]],
  [/gedung setuju|graha paripurna|balai kota/i, [['dinas-mobil', 4], ['dinas-motor', 6]]], [/^balai|\bbalai desa|kelurahan|kecamatan|kantor dinas/i, [['dinas-mobil', 1], ['dinas-motor', 2]]],
  [/terminal/i, [['angkot', 6], ['minibus', 3], ['ojek', 3]]], [/pangkalan truk/i, [['truk', 3]]], [/pangkalan|pos jambu|limo dalan/i, [['ojek', 3]]],
  [/cendera|pasar malam/i, [['bis', 1], ['tamu', 2]]], [/pasar (loak|kaget)/i, [['motor-bakul', 2]]], [/pasar cilik/i, [['pikap-sayur', 1], ['motor-bakul', 2]]], [/pasar/i, [['pikap-sayur', 3], ['motor-bakul', 3]]],
  [/hotel|resor|negeri turu|jagad antri|taman patungan|pemandian/i, [['bis', 1], ['tamu', 2]]],
]
const KOTA = ATURAN.find(([, l]) => l.some(q => q[1] === 6 && q[0] === 'dinas-motor'))
/** Width and length to keep free, metres. */
const UKUR: Record<string, [number, number]> = { damkar: [2.05, 5.9], 'truk-sampah': [2.05, 5.9], 'truk-hijau': [2.05, 5.9], minibus: [1.95, 5.7], bis: [2.15, 6.95], truk: [2.1, 6.2], ambulans: [1.9, 5], motor: [.8, 1.95], mobil: [1.85, 4.8] }
const motor = (j: string) => !!MOTOR[j], ukur = (j: string) => UKUR[j] ?? (motor(j) ? UKUR.motor : UKUR.mobil)
const CAT: Record<string, string[]> = { 'dinas-mobil': ['#17181b', '#e9ebea'], 'truk-hijau': ['#4b5538'], 'pikap-sayur': ['#e9ebea', '#1f3f73', '#8e1f1f'] }
const { sin, cos, hypot, abs, min, max, atan2, floor, ceil } = Math
/** Metres: closer than IN they are set out, further than OUT they are taken back; nobody makes out a vehicle that is further than FAR; the curtain waits for all within NEAR. */
const IN = 340, OUT = 400, FAR = 300, NEAR = 210, STORE = 7200
const A3 = v3(), B3 = v3(), UP = v3(0, 1, 0)
export type Tuan = {
  rides: { all: Ride[]; riding: Ride | null; put(r: Ride, at: Spot): void; addScooter(s: Spot, o: { name: string; paint: string; sport?: boolean; hard?: number; dress?: ReturnType<(typeof MOTOR)[string]['kit']>; dinas?: string }): Ride }
  /** a car of this model and colour */ mobil(k: string, cat: string, at: Spot): Ride; collide(p: XZ, r: number): boolean; h(x: number, z: number): number; road(x: number, z: number): { d: number; r?: { walk?: number } | null }
  /** how far one sees from there in that direction */ ray(o: V3, d: V3, most: number): number; /** the camera */ mata: V3; /** worked out well enough to look through? */ dekat(x: number, z: number): boolean
  /** behind the camera */ belakang(x: number, z: number): boolean; /** nobody can see anything at all: a curtain, or still loading */ gelap(): boolean
  /** somebody took it or moved it: it is yours now */ lepas(r: Ride): void; /** like new again */ pulih(r: Ride): void
}
type Lahan = { key: string; p: P2[]; door: P2; doors: ArrayLike<number>; parks: ArrayLike<number>; /** cars that a landmark has there, see mobil-parkir.ts */ mobil: ArrayLike<number>; mau: [string, number][] }

/* ================= looking for a place ================= */
const CELL = .8, DEEP = 38, WIDE = 34
/** Works in small steps so that no frame waits for it. The yard as a grid: where is it free, where can one drive to from the road, and what fits there. */
function* cari(L: Lahan, T: Tuan): Generator<void, Parkir[]> {
  const P = L.p, out: Parkir[] = [], n0 = P.length; let e = 0, eb = 1e9; for (let i = 0; i < n0; i++) { const d = segDist(L.door[0], L.door[1], P[i], P[(i + 1) % n0]).d; if (d < eb) { eb = d; e = i } }
  // u along the front edge, v into the yard, from the door
  const A = P[e], B = P[(e + 1) % n0], len = hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / len, uz = (B[1] - A[1]) / len; let vx = -uz, vz = ux; if (!inPoly(P, (A[0] + B[0]) / 2 + vx * .6, (A[1] + B[1]) / 2 + vz * .6)) { vx = -vx; vz = -vz }
  let u0 = 1e9, u1 = -1e9, v1 = 0; for (const q of P) { const dx = q[0] - L.door[0], dz = q[1] - L.door[1], u = dx * ux + dz * uz, v = dx * vx + dz * vz; u0 = min(u0, u); u1 = max(u1, u); v1 = max(v1, v) } u0 = max(u0, -WIDE) - 2; u1 = min(u1, WIDE) + 2; v1 = min(v1, DEEP); const v0 = -9
  const nu = ceil((u1 - u0) / CELL), nv = ceil((v1 - v0) / CELL), X = (u: number, v: number) => L.door[0] + ux * u + vx * v, Z = (u: number, v: number) => L.door[1] + uz * u + vz * v, N = nu * nv
  const FREE = 1, INSIDE = 2, ASPHALT = 4, KEEP = 8, bit = new Uint8Array(N), y = new Float32Array(N), at = (u: number, v: number) => { const i = floor((u - u0) / CELL), j = floor((v - v0) / CELL); return i < 0 || j < 0 || i >= nu || j >= nv ? -1 : j * nu + i }, q: XZ = { x: 0, z: 0 }
  for (let k = 0; k < N; k++) { const u = u0 + ((k % nu) + .5) * CELL, v = v0 + (floor(k / nu) + .5) * CELL, x = X(u, v), z = Z(u, v), inside = inPoly(P, x, z); if (!inside && (v > 1 || abs(u) > 12)) continue; const r = T.road(x, z); q.x = x; q.z = z; bit[k] = (T.collide(q, .5) ? 0 : FREE) | (inside ? INSIDE : 0) | (r.d < .25 + (r.r?.walk ?? 0) ? ASPHALT : 0); y[k] = T.h(x, z); if (k % 12 === 11) yield }
  // people keep their way: from every door to the opening in the fence, and a step in front of each door
  const local = (x: number, z: number): P2 => { const dx = x - L.door[0], dz = z - L.door[1]; return [dx * ux + dz * uz, dx * vx + dz * vz] }, lane = (a: P2, b: P2, r: number) => { for (let k = 0; k < N; k++) if (bit[k] & INSIDE) { const u = u0 + ((k % nu) + .5) * CELL, v = v0 + (floor(k / nu) + .5) * CELL; if (segDist(u, v, a, b).d < r) bit[k] |= KEEP } }
  const doors: { q: P2; a: number }[] = []; for (let i = 0; i + 3 < L.doors.length; i += 4) { const x = L.doors[i], z = L.doors[i + 2]; if (inPoly(P, x, z)) doors.push({ q: local(x, z), a: L.doors[i + 3] }) }
  lane([0, -1], [0, 5], 2.1); for (const d of doors) { const o = [sin(d.a), cos(d.a)], w: P2 = [d.q[0] + (o[0] * ux + o[1] * uz) * 2.6, d.q[1] + (o[0] * vx + o[1] * vz) * 2.6]; lane(d.q, w, 1.2) } if (doors.length) { const d = [...doors].sort((a, b) => hypot(...a.q) - hypot(...b.q))[0]; lane([0, 3], d.q, 1.3) } else lane([0, 3], [0, 60], 2.4) /* nobody told us where the doors are: the middle stays open */; yield
  for (let i = 0; i + 2 < L.parks.length; i += 3) { const s = local(L.parks[i], L.parks[i + 1]), k = at(...s); if (k >= 0) lane(s, s, 1.2) }
  for (let i = 0; i < L.mobil.length; i += LANGKAH) { const x = L.mobil[i], z = L.mobil[i + 1], a = L.mobil[i + 2], [l, w] = separuh(JENIS[L.mobil[i + 3]]), s = (l - w) * sin(a), c = (l - w) * cos(a), p = local(x - s, z - c), q = local(x + s, z + c); for (let k = 0; k < N; k++) { const u = u0 + ((k % nu) + .5) * CELL, v = v0 + (floor(k / nu) + .5) * CELL, d = segDist(u, v, p, q).d; if (d < w + .3) bit[k] &= ~FREE; else if (d < w + 1.1) bit[k] |= KEEP } }
  // where wheels can get to from the road
  const flood = (r: number, o: Uint8Array) => {
    o.fill(0); const pass = (k: number) => { const i = k % nu, j = floor(k / nu); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nu || J >= nv) return false; const m = J * nu + I; if (!(bit[m] & FREE) || abs(y[m] - y[k]) > .26 * hypot(a, b) + .2) return false } return true }, list: number[] = []
    for (let k = 0; k < N; k++) if (bit[k] & ASPHALT && !(bit[k] & INSIDE) && pass(k)) { o[k] = 1; list.push(k) } if (!list.length) for (let k = 0; k < N; k++) { const u = u0 + ((k % nu) + .5) * CELL, v = v0 + (floor(k / nu) + .5) * CELL; if (v < 0 && v > -3 && abs(u) < 3 && pass(k)) { o[k] = 1; list.push(k) } }
    for (let n = 0; n < list.length; n++) { const k = list[n], i = k % nu; for (const m of [i ? k - 1 : -1, i < nu - 1 ? k + 1 : -1, k - nu, k + nu]) if (m >= 0 && m < N && !o[m] && abs(y[m] - y[k]) < .41 && pass(m)) { o[m] = 1; list.push(m) } } return list.length
  }
  const big = new Uint8Array(N), small = new Uint8Array(N), tmp = new Uint8Array(N); flood(1, big); yield; flood(0, small); yield
  type Cand = { u: number; v: number; f: P2; /** half sizes along u and v */ hu: number; hv: number; l: number; s: number }; const placed: (Cand & { j: string })[] = [], reach = (c: Cand, m: Uint8Array) => { for (const e2 of [1, -1]) for (const d of [1, 1.7, 2.3]) { const k = at(c.u + c.f[0] * e2 * (c.l / 2 + d), c.v + c.f[1] * e2 * (c.l / 2 + d)); if (k < 0 || !(bit[k] & FREE)) break; if (m[k]) return true } return false }
  /* the cars of the landmark count as placed: they too must still get out afterwards */ for (let i = 0; i < L.mobil.length; i += LANGKAH) { const j: string = JENIS[L.mobil[i + 3]]; if (j === 'motor') continue; const [l, w] = separuh(j), a = L.mobil[i + 2], [u, v] = local(L.mobil[i], L.mobil[i + 1]), f: P2 = [sin(a) * ux + cos(a) * uz, sin(a) * vx + cos(a) * vz], c = { u, v, f, hu: abs(f[0]) * l + abs(f[1]) * w, hv: abs(f[1]) * l + abs(f[0]) * w, l: l * 2, s: 0, j }; if (reach(c, big)) placed.push(c) }
  const fits = (c: Cand, m: Uint8Array, bike: boolean) => {
    let lo = 1e9, hi = -1e9; const g = bike ? 0 : .12; for (let b = -c.hv - g; ; b = min(b + CELL * .7, c.hv + g)) { for (let a = -c.hu - g; ; a = min(a + CELL * .7, c.hu + g)) { const k = at(c.u + a, c.v + b); if (k < 0 || (bit[k] & (FREE | INSIDE | ASPHALT | KEEP)) !== (FREE | INSIDE)) return false; lo = min(lo, y[k]); hi = max(hi, y[k]); if (a >= c.hu + g) break } if (b >= c.hv + g) break }
    if (hi - lo > (bike ? .16 : .42)) return false; for (const o of placed) if (abs(o.u - c.u) < o.hu + c.hu + (bike && motor(o.j) ? .06 : .55) && abs(o.v - c.v) < o.hv + c.hv + (bike && motor(o.j) ? .06 : .55)) return false; return reach(c, m)
  }
  /** Against a wall or a fence is good, in the middle of the yard is not. */
  const lean = (c: Cand) => { let s = 0; const hit = (u: number, v: number) => { const k = at(u, v); return k < 0 || (bit[k] & (FREE | INSIDE)) !== (FREE | INSIDE) }, w = c.f[0] ? c.hv : c.hu; if (hit(c.u - c.f[0] * (c.l / 2 + .9), c.v - c.f[1] * (c.l / 2 + .9))) s += 1.2; for (const e2 of [1, -1]) if (hit(c.u + c.f[1] * e2 * (w + .8), c.v + c.f[0] * e2 * (w + .8))) s += .25; return s }
  /** Nothing between the nose and the road, no sign and no tree: a fire engine has to get away in one go. */
  const ahead = (c: Cand) => { for (let d = .4; d < 16; d += CELL) for (const w of [-1.1, 0, 1.1]) { const k = at(c.u + c.f[0] * (c.l / 2 + d) + c.f[1] * w, c.v + c.f[1] * (c.l / 2 + d) + c.f[0] * w); if (k < 0) return false; if (bit[k] & ASPHALT && !(bit[k] & INSIDE)) return true; if (!(bit[k] & FREE)) return false } return false }
  const exact = (c: Cand, bike: boolean): Parkir | null => { // the real outlines, for the one that was chosen
    const x = X(c.u, c.v), z = Z(c.u, c.v), dx = ux * c.f[0] + vx * c.f[1], dz = uz * c.f[0] + vz * c.f[1], w = min(c.hu, c.hv), l = c.l / 2, a = atan2(dx, dz); for (let t = -l + w; ; t = min(t + w, l - w)) { q.x = x + dx * t; q.z = z + dz * t; if (T.collide(q, w)) return null; if (t >= l - w) break }
    if (!bike) { const g = T.h(x, z); if (T.ray(A3.set(x, g + .5, z), UP, 3) < 2.9) return null; q.x = x - dz * (w + .55); q.z = z + dx * (w + .55); if (T.collide(q, .3)) return null } // room to get in on the driver's side
    return { x, z, a, jenis: '' }
  }
  for (const [j, many] of L.mau) {
    const bike = motor(j), [w, l] = ukur(j), m = bike ? small : big, gap = bike ? .22 : .95; let last: Cand | null = null
    for (let n = 0; n < many; n++) {
      const make = (u: number, v: number, f: P2): Cand => ({ u, v, f, hu: f[0] ? l / 2 : w / 2, hv: f[0] ? w / 2 : l / 2, l, s: 0 }), best: Cand[] = []
      if (last) for (const e2 of [1, -1]) for (const far of [1, 2]) { const c = make(last.u + last.f[1] * e2 * (w + gap) * far, last.v + last.f[0] * e2 * (w + gap) * far, last.f); if (fits(c, m, bike)) { c.s = 9 - far + lean(c); best.push(c) } } yield
      if (!best.length) for (let k = 0; k < N; k++) { if ((bit[k] & (FREE | INSIDE | ASPHALT | KEEP)) !== (FREE | INSIDE)) continue; const u = u0 + ((k % nu) + .5) * CELL, v = v0 + (floor(k / nu) + .5) * CELL; for (const f of [[0, -1], [1, 0], [-1, 0], [0, 1]] as P2[]) { const c = make(u, v, f); if (!fits(c, m, bike)) continue; c.s = lean(c) + (f[1] < 0 ? (j === 'damkar' && ahead(c) ? 1.9 : .5) : f[1] > 0 ? 0 : .2) - .035 * abs(u) - .045 * max(0, v - c.hv - 1); best.push(c) } if (k % 40 === 39) yield }
      best.sort((a, b) => b.s - a.s); let ok = false; for (const c of best.slice(0, 40)) {
        yield; const s = exact(c, bike); if (!s) continue; const old: number[] = []; for (let k = 0; k < N; k++) { const u = u0 + ((k % nu) + .5) * CELL, v = v0 + (floor(k / nu) + .5) * CELL; if (bit[k] & FREE && abs(u - c.u) < c.hu + .15 && abs(v - c.v) < c.hv + .15) { bit[k] &= ~FREE; old.push(k) } } // does everybody still get out?
        const M = placed.some(o => !motor(o.j)) || !bike ? (flood(1, tmp), tmp) : null, same = !M || [...placed, { ...c, j }].every(o => motor(o.j) || reach(o, M)); if (!same) { for (const k of old) bit[k] |= FREE; continue }
        if (M) big.set(M); flood(0, tmp); small.set(tmp); s.jenis = j; out.push(s); placed.push({ ...c, j }); last = c; ok = true; break
      }
      if (!ok) break
    }
  }
  return out
}

/* ================= the old town ================= */
/** Bays of the old town that belong to the hospital and the police. They are taken out of both lists, so nothing ordinary is parked there. */
export function halaman(cars: Spot[], scooters: Spot[]): Titik[] {
  const o: Titik[] = [], take = (from: Spot[], id: string, jenis: string, n: number) => { const s = SITES.find(q => q.id === id); if (!s) return; for (let i = from.length - 1; i >= 0 && n > 0; i--) if (inPoly(s.p, from[i].x, from[i].z)) { const [q] = from.splice(i, 1); o.push({ x: q.x, z: q.z, a: q.a, jenis, key: `${id}:${jenis}:${n--}` }) } }
  take(cars, 'hospital', 'ambulans', 3); take(cars, 'police', 'reksa-mobil', 2); take(scooters, 'police', 'reksa-motor', 4); return o
}

/* ================= setting out and taking back ================= */
type Isi = Titik & { r: Ride | null; /** taken by the player, at this time */ hilang: number; seen: boolean }
export class Parkiran {
  /** every place that is known by now */ titik: Isi[] = []; /** for tests */ stats = { out: 0, longest: 0, tried: 0, blocked: 0, found: [] as string[] }
  private pool = new Map<string, Ride[]>(); private done = new Set<string>(); private jobs: { key: string; x: number; z: number; g: Generator<void, Parkir[]> }[] = []; private of = new Map<Ride, Isi>(); private t = 0; private scan = 0; private clock = 0; private px = 1e9; private pz = 0; private baru = 0; private n = 0
  constructor(private R: Region, private T: Tuan, tetap: Titik[]) {
    for (const k in MOTOR) MOTOR[k].kit() /* built once, while loading */; for (const s of tetap) this.add(s); const N = R.names as unknown as { places: ({ parkirDinas?: Parkir[] } & XZ)[]; parkirDinas?: Parkir[] }; const all = [...(N.parkirDinas ?? []), ...N.places.flatMap(p => p.parkirDinas ?? [])]; all.forEach((s, i) => this.add({ ...s, key: 'peta:' + i })); this.titip = !all.some(s => s.jenis === 'damkar') && !N.places.some(p => /damkar|pemadam/i.test((p as { name?: string }).name ?? ''))
  }
  private add(s: Titik) { if (!DINAS[s.jenis] && !MOTOR[s.jenis] && !MOBIL[s.jenis] && s.jenis !== 'tamu') { console.warn('parkirDinas: jenis tidak dikenal: ' + s.jenis); return } if (this.titik.some(q => hypot(q.x - s.x, q.z - s.z) < .5)) return; this.titik.push({ x: s.x, z: s.z, a: s.a, jenis: s.jenis, key: s.key, r: null, hilang: -1e9, seen: false }) }
  /** Still looking for places close by? The curtain waits for it. */
  get sibuk() { const g = (i: number, p: number) => max(i * SQUARE - p, 0, p - (i + 1) * SQUARE); return this.jobs.some(j => hypot(j.x - this.px, j.z - this.pz) < IN) || [...this.R.homes?.all.values() ?? []].some(h => h.state === 'there' && !this.done.has(h.key) && hypot(g(h.ix, this.px), g(h.iz, this.pz)) < 90) || (this.px < 1e8 && this.titik.some(q => !q.r && !q.seen && hypot(q.x - this.px, q.z - this.pz) < NEAR && this.clock - q.hilang > 240)) }
  /** Squares whose houses have arrived: which places in them need vehicles? */
  private look() {
    const H = this.R.homes; if (!H) return; for (const h of H.all.values()) {
      if (h.state !== 'there' || !h.view || this.done.has(h.key)) continue; const list = h.sq.plots.filter(p => (p.name || p.what) && (p as { parkirDinas?: Parkir[] }).parkirDinas !== null), wait = list.some(p => this.rule(p.name, p.what)?.length && !this.R.ready(...p.door)); if (wait) continue; this.done.add(h.key)
      for (const p of list) {
        const own = (p as { parkirDinas?: Parkir[] }).parkirDinas; if (own?.length) { own.forEach((s, i) => this.add({ ...s, key: `${p.id}:${i}` })); continue } const G = h.view.data.mobil, here = new Map<string, number>(); let job = false; for (let i = 0; i < G.length; i += LANGKAH) if (inPoly(p.p, G[i], G[i + 1])) { const j: string = JENIS[G[i + 3]]; here.set(j, (here.get(j) ?? 0) + 1); if (TUGAS.has(j)) { job = true; this.add({ x: G[i], z: G[i + 1], a: G[i + 2], jenis: j, key: `${p.id}:g${i}` }) } } if (job) continue // the landmark says where they stand
        const mau = this.rule(p.name, p.what)?.map(([j, n]): [string, number] => [j, n - (here.get(j === 'pikap-sayur' ? 'juragan' : j) ?? 0)]).filter(q => q[1] > 0); if (!mau?.length) continue // what the landmark has already does not come twice
        let cx = 0, cz = 0; for (const q of p.p) { cx += q[0] / p.p.length; cz += q[1] / p.p.length } if (this.titik.some(q => inPoly(p.p, q.x, q.z))) continue // the map has spoken
        const d = h.view.data; this.jobs.push({ key: p.id, x: cx, z: cz, g: cari({ key: p.id, p: p.p, door: p.door, doors: d.doors, parks: d.parks, mobil: d.mobil, mau }, this.T) })
      }
    }
  }
  /** No fire station anywhere on this map: the town hall looks after the truck. */ private titip = false
  private rule(name = '', what = ''): [string, number][] | undefined { const own = ATURAN.find(([r]) => r.test(name)); if (own) return own === KOTA && this.titip ? [['damkar', 1], ...own[1]] : own[1]; return /^(polsek|puskesmas)$/.test(what) || (what === 'balai' && !name) ? ATURAN.find(([r]) => r.test(what))![1] : undefined }
  private make(q: Isi, at: Spot): Ride {
    const k = q.jenis, M = MOTOR[k]; if (M) return this.T.rides.addScooter(at, { ...M, dress: M.kit(), dinas: k }); const i = this.n++, m = k === 'tamu' ? pilihMobil({ jalan: 'street', parkir: true, tamu: true }, (.31 + i * .618034) % 1) : k, c = CAT[m] ?? (MOBIL[m] ? bentuk(m).cat : ['#ffffff']); return this.T.mobil(m, c[i % c.length], at)
  }
  private store(q: Isi) { const r = q.r!; this.of.delete(r); q.r = null; q.seen = false; this.T.pulih(r); this.n++; this.T.rides.put(r, { x: STORE + (this.n % 40) * 9, z: STORE + floor((this.n % 400) / 40) * 9, a: 0 }); const l = this.pool.get(q.jenis) ?? []; l.push(r); this.pool.set(q.jenis, l) }
  /** Still free, now that everything around it is there? A little to the side is fine too. */
  private clear(q: Isi): Spot | null {
    const T = this.T, [w, l] = ukur(q.jenis), p: XZ = { x: 0, z: 0 }, s = sin(q.a), c = cos(q.a), r = w / 2 - .06; for (const [a, b] of [[0, 0], [.4, 0], [-.4, 0], [0, .6], [0, -.6], [.8, 0], [-.8, 0]]) {
      const x = q.x + c * a + s * b, z = q.z - s * a + c * b; let ok = true; for (let t = -l / 2 + r; ok; t = min(t + r, l / 2 - r)) { p.x = x + s * t; p.z = z + c * t; if (T.collide(p, r)) ok = false; if (t >= l / 2 - r) break } if (ok && !T.rides.all.some(o => o.driver === null && abs(o.x - x) < 5 && abs(o.z - z) < 5 && this.touch(o, x, z, q.a, w, l))) return { x, z, a: q.a } } return null
  }
  private touch(o: Ride, x: number, z: number, a: number, w: number, l: number) { const [W, L] = o.car ? [o.car.m.spec.W, o.car.m.spec.L] : [.6, 1.8], s = sin(a), c = cos(a), S = sin(o.heading), C = cos(o.heading); for (let t = -1; t <= 1; t += .5) { const dx = o.x + S * t * (L / 2 - W / 2) - x, dz = o.z + C * t * (L / 2 - W / 2) - z, f = dx * s + dz * c, u = dx * c - dz * s; if (hypot(max(0, abs(u) - w / 2), max(0, abs(f) - l / 2)) < W / 2) return true } return false }
  /** A house in between? */
  private behind(q: XZ) { const T = this.T, m = T.mata; if (T.belakang(q.x, q.z)) return true; if (!T.dekat(q.x, q.z) || !T.dekat(m.x, m.z)) return false; B3.set(q.x, T.h(q.x, q.z) + 2.6, q.z).sub(m); const L = B3.length(); return T.ray(m, B3.divideScalar(L), L) < L - 6 }
  update(dt: number, x: number, z: number) {
    this.clock += dt; const t0 = performance.now(), dark = this.T.gelap(); if (hypot(x - this.px, z - this.pz) > 60) this.baru = 1; else this.baru -= dt; this.px = x; this.pz = z; const D = (q: XZ) => hypot(q.x - x, q.z - z)
    // looking for places, a thin slice of every frame, nearest first
    if ((this.scan -= dt) <= 0 || (dark && !this.jobs.length)) { this.scan = .5; this.look(); if (this.jobs.length > 1) this.jobs.sort((a, b) => D(a) - D(b)) }
    const until = t0 + (dark ? 30 : .7); while (this.jobs.length && performance.now() < until) { const j = this.jobs[0], n = j.g.next(); if (n.done) { this.jobs.shift(); this.stats.tried++; this.stats.found.push(`${j.key} ${n.value.length}`); n.value.forEach((s, i) => this.add({ ...s, key: j.key + ':' + i })) } }
    if ((this.t -= dt) > 0 && !dark) return; this.t = .1; const free = dark || this.baru > 0, unseen = (q: XZ) => free || D(q) > FAR || (D(q) > 26 && this.behind(q))
    // taken, or knocked away: no longer ours
    for (const [r, q] of this.of) if (r.driver || r === this.T.rides.riding || hypot(r.x - q.x, r.z - q.z) > .8) { this.of.delete(r); q.r = null; q.hilang = this.clock; q.seen = false; this.T.lepas(r) }
    let n = free ? 99 : 2; for (const q of this.titik) {
      const d = D(q); if (q.r) { if (d > OUT && unseen(q)) this.store(q); continue } if (d > IN) { q.seen = false; continue } if (n <= 0 || q.seen || this.clock - q.hilang < 240 || !unseen(q) || !this.R.ready(q.x, q.z)) continue; const at = this.clear(q); q.seen = true; if (!at) { this.stats.blocked++; continue } n--
      const l = this.pool.get(q.jenis), old = l?.pop(); let r: Ride; if (old) { this.T.rides.put(old, at); r = old } else { r = this.make(q, at); n-- } q.x = at.x; q.z = at.z; q.r = r; this.of.set(r, q)
    }
    this.stats.out = this.of.size; if (!dark) this.stats.longest = max(this.stats.longest, performance.now() - t0)
  }
}
