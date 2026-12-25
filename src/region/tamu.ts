import type { Kind } from '../cast'
import { Blocks } from './blocks.ts'
import { kotak } from './mobil-parkir.ts'
import type { Ctx } from './house-parts.ts'
import type { Ground } from './fields.ts'
import { type Lot, lot } from './patokan-batu-alat.ts'
import { type P2, type Pen, Rng, SKIN, hash, inPoly } from './pen.ts'
import type { Plot, Square } from './square.ts'
import { type Laku, PETUGAS, type Tempat, type Titik, tempat } from './tamu-tempat.ts'
/* ------------------------------------------------------------------ *
 *  GUESTS OF THE LANDMARKS: where in the plot somebody can be, and    *
 *  what for. Runs in the worker, right after a square is drawn, and   *
 *  reads the drawing itself: which floor can be walked to from the    *
 *  road, where walls, plants and water are, what there is to look at  *
 *  and which boxes are benches. So a landmark that is drawn anew has  *
 *  its people in the right places without a second list. Who comes,   *
 *  when and how many is said in tamu-tempat.ts; rest.ts sends them.   *
 * ------------------------------------------------------------------ */
export type Tamu = { x: number; z: number; y: number; a: number; laku: Laku; who: readonly Kind[]; seat: number; gang: number; /** 0..1: the ones with low numbers come first and stay longest */ rank: number; /** under a roof */ roof: boolean; /** x, z of the corners of the way back to the road */ out: number[]; /** x, y, z of the corners of a walk */ walk?: number[]; /** metres beside the line of the walk */ side?: number }
export type Kunjungan = { id: string; name: string; rame: Tempat['rame']; hours: Tempat['hours']; n: number; /** where the way in is, and how far the plot reaches from there */ x: number; z: number; r: number; spots: Tamu[]; /** for tests: hand-chosen places that cannot be used, and why */ gagal: string[]; /** floor that can be walked to, m2 */ luas: number }
const { hypot, abs, min, max, floor, ceil, round, sin, cos, atan2, PI } = Math, S = .5
/** What a cell of half a metre holds: something at the height of a body, at the height of the eyes, a plant, a roof above it, water, a field, a step, a wall that holds. */
const BODY = 1, EYE = 2, PLANT = 4, ROOF = 8, WATER = 16, CROP = 32, STEP = 64, WALL = 128, BAD = BODY | PLANT | WATER | CROP | STEP | WALL
const NO = { water: SKIN.indexOf('water'), rows: SKIN.indexOf('rows'), paddy: SKIN.indexOf('paddy') }, SOFT = new Set(['ground', 'grass', 'water', 'rows', 'paddy', 'glass', 'glassLit', 'lamp'].map(k => SKIN.indexOf(k as never)))
type Bangku = { x: number; z: number; /** along it */ ex: number; ez: number; L: number; w: number; y: number; /** something to lean on, on either side */ back: [number, number] }
type Tempat1 = { k: number; x: number; z: number; y: number }

/** The floor plan of one plot, read from what was drawn. */
class Denah {
  readonly nu: number; readonly nd: number; readonly f: Uint8Array; readonly y: Float32Array; readonly got: Uint8Array; readonly from: Int32Array; readonly gap: Uint8Array; readonly src: Int32Array; bangku: Bangku[] = []; luas = 0; private u0: number; private d0: number; private d1: number; private h: number; private D: number
  readonly l: Lot; private B: Blocks; private land: (x: number, z: number) => number; private plot: P2[]; private others: P2[][]
  constructor(c: Ctx, l: Lot, B: Blocks, land: (x: number, z: number) => number, plot: P2[], others: P2[][], small: boolean) {
    this.l = l; this.B = B; this.land = land; this.plot = plot; this.others = others; const side = small ? 3 : 0; this.h = min(l.h, 85) + side; this.D = min(l.D, 115) + (small ? 1 : 0); this.u0 = -this.h; this.d1 = 3.5; this.d0 = -this.D; this.nu = ceil((this.h * 2) / S); this.nd = ceil((this.d1 - this.d0) / S); const n = this.nu * this.nd
    this.f = new Uint8Array(n); this.y = new Float32Array(n).fill(NaN); this.got = new Uint8Array(n); this.from = new Int32Array(n).fill(-1); this.gap = new Uint8Array(n); this.src = new Int32Array(n).fill(-1); this.flood(); this.read(c.pen, false); this.read(c.leaf, true); this.seats(); this.measure()
  }
  cell(u: number, d: number) { const i = floor((u - this.u0) / S), j = floor((d - this.d0) / S); return i < 0 || j < 0 || i >= this.nu || j >= this.nd ? -1 : j * this.nu + i }
  at(x: number, z: number) { const [u, d] = this.l.O.back(x, z); return this.cell(u, d) }
  ud(k: number): P2 { return [this.u0 + ((k % this.nu) + .5) * S, this.d0 + (floor(k / this.nu) + .5) * S] }
  xz(k: number): P2 { const [u, d] = this.ud(k); return this.l.O.xz(u, d) }
  private own(x: number, z: number) { return inPoly(this.plot, x, z) }
  private wall(x: number, z: number, y: number, r = .24) { return this.B.collide({ x, z }, r, y + .42, y + 1.7) }
  /** From the road into the plot, step by step, as far as feet get. */
  private flood() {
    const { nu, nd, y, from } = this, O = this.l.O, Q: number[] = [], put = (k: number, was: number, near: number) => { if (this.f[k] & WALL || from[k] >= 0) return; const [x, z] = this.xz(k), own = this.own(x, z); let h = this.B.floor(x, z, near + .47); if (!own) { h = max(h, this.land(x, z)); if (this.others.some(p => inPoly(p, x, z))) return } if (!(abs(h - near) < .47)) return; if (this.wall(x, z, h)) { this.f[k] |= WALL; return } y[k] = h; from[k] = was; Q.push(k); if (own) this.luas += S * S }
    const run = () => { for (let i = 0; i < Q.length; i++) { const k = Q[i], a = k % nu, b = floor(k / nu); if (a > 0) put(k - 1, k, y[k]); if (a < nu - 1) put(k + 1, k, y[k]); if (b > 0) put(k - nu, k, y[k]); if (b < nd - 1) put(k + nu, k, y[k]) } }
    // from the verge before the plot; where nothing gets in from there, from the way in itself
    const byWay = (a: number, b: number) => abs(this.ud(a)[0] - this.l.way) - abs(this.ud(b)[0] - this.l.way), front: number[] = []; for (let i = 0; i < nu; i++) for (const d of [.9, 1.9]) { const k = this.cell(this.u0 + (i + .5) * S, d); if (k >= 0) front.push(k) } for (const k of front.sort(byWay)) if (abs(this.ud(k)[0] - this.l.way) < 14) { const [x, z] = this.xz(k); put(k, k, this.land(x, z)) } run()
    if (this.luas < 4) for (const d of [-.3, -.8, -1.5, -2.5]) for (let u = -3; u <= 3; u += S) { const k = this.cell(this.l.way + u, d); if (k >= 0) put(k, k, O.oy) } run()
  }
  /** Every face that is seen from close by leaves its mark in the cells it covers. */
  private read(pen: Pen, leafy: boolean) {
    const O = this.l.O, R = hypot(this.h, this.D) + 6, [mx, mz] = O.xz(0, -this.D / 2), { nu, nd, f, y } = this, K = pen.reach / 32767, P = pen.pos, o = pen.where(0), cx = o[0] - P[0] * K, cy = o[1] - P[1] * K, cz = o[2] - P[2] * K, top = new Float32Array(leafy ? 0 : f.length).fill(-1e9), skin = new Uint8Array(leafy ? 0 : f.length), A = [0, 0, 0], U = [0, 0, 0], V = [0, 0, 0]; if (!pen.n) return
    const mark = (k: number, h: number, up: boolean, sk: number) => {
      const r = h - (this.got[k] || y[k] === y[k] ? y[k] : O.oy); if (leafy) { if (r > .24 && r < 1.7) f[k] |= PLANT; return } if (r > 1.9) { if (up) f[k] |= ROOF; return } if (r > .3) { f[k] |= BODY; if (r > .95) f[k] |= EYE; return } if (!up || r < -.12) return; if (r > .15) f[k] |= STEP; else if (h >= top[k]) { top[k] = h; skin[k] = sk }
    }
    for (const q of pen.pieces) {
      const b = q.box; if (b[0] > mx + R || b[3] < mx - R || b[2] > mz + R || b[5] < mz - R) continue; for (const e of [0, 1]) { const L = pen.lists[e].a, s = q.at[e * 2], n = q.at[e * 2 + 1]; for (let i = s; i < s + n; i += 3) {
        let u0 = 1e9, u1 = -1e9, d0 = 1e9, d1 = -1e9; for (let c = 0; c < 3; c++) { const v = L[i + c] * 4, X = P[v] * K + cx - O.ox, Z = P[v + 2] * K + cz - O.oz; A[c] = P[v + 1] * K + cy; U[c] = X * O.rx + Z * O.rz; V[c] = X * O.nx + Z * O.nz; u0 = min(u0, U[c]); u1 = max(u1, U[c]); d0 = min(d0, V[c]); d1 = max(d1, V[c]) } if (u0 > this.h || u1 < -this.h || d0 > this.d1 || d1 < this.d0) continue
        const sk = pen.col[L[i] * 4 + 3], ny = pen.nor[L[i] * 4 + 1] / 127, up = abs(ny) > .35, D = (U[1] - U[0]) * (V[2] - V[0]) - (U[2] - U[0]) * (V[1] - V[0])
        if (!leafy && ny > .9 && u1 - u0 < 9 && d1 - d0 < 9) this.board(U, V, A, sk)
        if (up && abs(D) > .6) { // a surface: the middles of the cells under it
          const a0 = max(0, floor((u0 - this.u0) / S)), a1 = min(nu - 1, floor((u1 - this.u0) / S)), b0 = max(0, floor((d0 - this.d0) / S)), b1 = min(nd - 1, floor((d1 - this.d0) / S)); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const u = this.u0 + (a + .5) * S - U[0], d = this.d0 + (b + .5) * S - V[0], p = (u * (V[2] - V[0]) - (U[2] - U[0]) * d) / D, r = ((U[1] - U[0]) * d - u * (V[1] - V[0])) / D; if (p < 0 || r < 0 || p + r > 1) continue; mark(b * nu + a, A[0] + p * (A[1] - A[0]) + r * (A[2] - A[0]), ny > .35 || leafy, sk) } continue
        }
        const m = min(60, max(1, ceil(max(hypot(U[1] - U[0], V[1] - V[0], A[1] - A[0]), hypot(U[2] - U[0], V[2] - V[0], A[2] - A[0])) / .34))); for (let a = 0; a <= m; a++) for (let b = 0; b <= m - a; b++) { const p = a / m, r = b / m, k = this.cell(U[0] + p * (U[1] - U[0]) + r * (U[2] - U[0]), V[0] + p * (V[1] - V[0]) + r * (V[2] - V[0])); if (k >= 0) mark(k, A[0] + p * (A[1] - A[0]) + r * (A[2] - A[0]), ny > .35, sk) }
      } }
    } if (!leafy) for (let k = 0; k < f.length; k++) { if (skin[k] === NO.water) f[k] |= WATER; if (skin[k] === NO.rows || skin[k] === NO.paddy) f[k] |= CROP }
  }
  private seen = new Set<string>()
  /** Half of the top of a box as high as a chair: its middle is the middle of the long edge. */
  private board(U: number[], V: number[], A: number[], sk: number) {
    if (SOFT.has(sk)) return; const k = this.cell(U[0], V[0]); if (k < 0) return; const e = [0, 1, 2].map(i => ({ i, l: hypot(U[(i + 1) % 3] - U[i], V[(i + 1) % 3] - V[i]) })).sort((a, b) => a.l - b.l), [s, m, g] = e; if (s.l < .24 || s.l > .75 || m.l < .5 || m.l > 7 || abs(s.l * s.l + m.l * m.l - g.l * g.l) > .02 * g.l * g.l + .01) return
    const u = (U[g.i] + U[(g.i + 1) % 3]) / 2, d = (V[g.i] + V[(g.i + 1) % 3]) / 2, id = `${round(u * 9)}_${round(d * 9)}_${round(A[0] * 5)}`; if (this.seen.has(id)) return; this.seen.add(id); const eu = (U[(m.i + 1) % 3] - U[m.i]) / m.l, ed = (V[(m.i + 1) % 3] - V[m.i]) / m.l; this.bangku.push({ x: u, z: d, ex: eu, ez: ed, L: m.l, w: s.l, y: A[0], back: [0, 0] })
  }
  /** Which of those boxes are free to sit on, and where there is something behind the back. */
  private seats() {
    const O = this.l.O, high = (u: number, d: number, y: number) => { const [x, z] = O.xz(u, d); return this.B.collide({ x, z }, .1, y + .12, y + 1.1) }; this.bangku = this.bangku.filter(b => {
      const n: P2 = [-b.ez, b.ex]; let open = 0; for (const s of [1, -1]) { const k = this.cell(b.x + n[0] * s * (b.w / 2 + .5), b.z + n[1] * s * (b.w / 2 + .5)), r = k >= 0 ? b.y - this.y[k] : NaN; if (r > .34 && r < .58 && !(this.f[k] & (PLANT | WATER | CROP | STEP))) open++; else b.back[s > 0 ? 0 : 1] = 9; if (high(b.x + n[0] * s * (b.w / 2 + .05), b.z + n[1] * s * (b.w / 2 + .05), b.y)) b.back[s > 0 ? 0 : 1] += 1 } const k = this.cell(b.x, b.z); return open > 0 && k >= 0 && !(this.f[k] & PLANT) && !high(b.x, b.z, b.y)
    })
  }
  /** How far it is from every cell to the next thing in the way, and what there is to look at close by. */
  private measure() {
    const { nu, nd, f, gap, src, y } = this, n = f.length, Q: number[] = []; gap.fill(255); for (let k = 0; k < n; k++) { this.got[k] = y[k] === y[k] ? 1 : 0; const a = k % nu, b = floor(k / nu); if (!this.got[k] || f[k] & BAD || !a || !b || a === nu - 1 || b === nd - 1) { gap[k] = 0; Q.push(k) } } const near = [1, -1, nu, -nu, nu + 1, nu - 1, 1 - nu, -1 - nu]; for (let i = 0; i < Q.length; i++) { const k = Q[i]; if (gap[k] > 9) continue; for (const e of near) { const q = k + e; if (q >= 0 && q < n && gap[q] === 255) { gap[q] = gap[k] + 1; Q.push(q) } } }
    // one post is nothing to look at: it takes a few cells side by side, and not the fence round the plot
    const nice = (k: number) => f[k] & (EYE | PLANT | WATER) ? 1 : f[k] & WALL ? .5 : 0, R: number[] = [], step = new Uint8Array(n); for (let b = 2; b < nd - 2; b++) for (let a = 2; a < nu - 2; a++) { const k = b * nu + a; if (!nice(k)) continue; const [u, d] = this.ud(k); if (abs(u) > this.l.h - 1 || d < 1 - this.l.D || d > -.9) continue; let m = 0; for (const e of [...near, 2, -2, 2 * nu, -2 * nu]) m += nice(k + e); if (m >= 4) { src[k] = k; R.push(k) } }
    for (let i = 0; i < R.length; i++) { const k = R[i]; if (step[k] > 8) continue; for (const e of near) { const q = k + e; if (q >= 0 && q < n && src[q] < 0) { src[q] = src[k]; step[q] = step[k] + 1; R.push(q) } } }
  }
  /** Room for somebody on their feet. */
  ok(k: number, room = 1) { return k >= 0 && this.gap[k] > room }
  /** Is there something as high as the eyes between these two places? */
  sees(u0: number, d0: number, u1: number, d1: number) { const L = hypot(u1 - u0, d1 - d0), n = ceil(L / S); for (let i = 1; i < n - 1; i++) { const k = this.cell(u0 + ((u1 - u0) * i) / n, d0 + ((d1 - d0) * i) / n); if (k >= 0 && this.f[k] & (EYE | WALL)) return false } return true }
  /** Straight from cell to cell with at least so much room. */
  free(a: number, b: number, room: number) { const [u0, d0] = this.ud(a), [u1, d1] = this.ud(b), n = ceil(hypot(u1 - u0, d1 - d0) / .25); for (let i = 1; i < n; i++) if (!this.ok(this.cell(u0 + ((u1 - u0) * i) / n, d0 + ((d1 - d0) * i) / n), room)) return false; return true }
  private bare(a: number, b: number) { const [u0, d0] = this.ud(a), [u1, d1] = this.ud(b), n = ceil(hypot(u1 - u0, d1 - d0) / .25); for (let i = 1; i < n; i++) { const k = this.cell(u0 + ((u1 - u0) * i) / n, d0 + ((d1 - d0) * i) / n); if (k < 0 || !this.got[k] || abs(this.y[k] - this.y[a]) > .6) return false } return true }
  /** The way back to the road, only its corners. */
  out(k: number): number[] { const P = [k]; for (let q = k, i = 0; this.from[q] !== q && this.from[q] >= 0 && i < 4000; i++) P.push((q = this.from[q])); const o: number[] = []; let i = 0; while (i < P.length - 1) { let j = P.length - 1, w = j - i; while (w > 1 && !this.bare(P[i], P[j])) { w = floor(w * .7); j = i + max(1, w) } o.push(...this.xz(P[j]).map(v => round(v * 100) / 100)); i = j; if (o.length > 60) break } return o }
  /** A walk of some length from here over ground with room for two. */
  walk(k: number, far: number, room: number, r: Rng): number[] | null {
    const { nu } = this, from = new Map<number, number>([[k, k]]), dist = new Map<number, number>([[k, 0]]), Q = [k]; let end = -1, best = 0; for (let i = 0; i < Q.length && i < 6000; i++) { const q = Q[i], l = dist.get(q)!; if (l * S > far) continue; const [u, d] = this.ud(q), [u0, d0] = this.ud(k), w = hypot(u - u0, d - d0) * (.75 + .5 * r.next()); if (w > best) { best = w; end = q } for (const e of [1, -1, nu, -nu]) { const p = q + e; if (from.has(p) || !this.ok(p, room) || abs(this.y[p] - this.y[q]) > .22) continue; from.set(p, q); dist.set(p, l + 1); Q.push(p) } }
    if (end < 0 || best < 5) return null; const P = [end]; for (let q = end; q !== k;) P.push((q = from.get(q)!)); P.reverse(); const o = [k]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && (!this.free(P[i], P[j], room) || abs(this.y[P[j]] - this.y[P[i]]) > .06)) j--; o.push(P[j]); i = j } return o
  }
}

/** Everybody who can be in the landmarks of this square. */
export function kunjungan(c: Ctx, sq: Square, land: (x: number, z: number) => number, way: (q: Plot) => P2): Kunjungan[] {
  const L = sq.plots.filter(q => q.what === 'landmark' && (tempat(q.name ?? '')?.n ?? 0) > 0); if (!L.length) return []; const B = new Blocks(Float32Array.from([...c.solid.a, ...kotak(c.mobil)]), c.solid.flat), o: Kunjungan[] = []
  for (const q of L) try { o.push(satu(c, q, tempat(q.name ?? '')!, B, land, way(q), sq.plots.filter(e => e !== q).map(e => e.p))) } catch (e) { c.unknown.add(`tamu ${q.name}: ${e instanceof Error ? e.message : e}`) } return o
}
function satu(c: Ctx, q: Plot, T: Tempat, B: Blocks, land: (x: number, z: number) => number, way: P2, others: P2[][]): Kunjungan {
  const l = lot(c, { p: q.p, H: () => q.y, way, name: q.name ?? '' } as unknown as Ground), small = l.h * l.D * 2 < 130, N = new Denah(c, l, B, land, q.p, others, small), O = l.O, r = new Rng(hash('tamu' + q.id)), spots: Tamu[] = [], gagal: string[] = [], taken: P2[] = [], heads: P2[] = []; /** in a wide place the same people get lost: a few more of them */ let most = T.n + (T.rame === 'wisata' ? min(6, floor(N.luas / 1500)) : 0); const K: Kunjungan = { id: q.id, name: q.name ?? '', rame: T.rame, hours: T.hours, n: most, x: O.x(l.way, 0), z: O.z(l.way, 0), r: hypot(max(l.h + l.way, l.h - l.way), l.D), spots, gagal, luas: round(N.luas) }
  const who = (a: Laku): readonly Kind[] => { const w = (PETUGAS[a] ?? T.who).filter(k => k !== 'bocah'); return w.length ? w : ['bapak'] }; let gang = 0
  const add = (u: number, d: number, a: number, laku: Laku, g: number, o: { y?: number; seat?: number; who?: readonly Kind[]; walk?: number[]; side?: number } = {}) => { const [x, z] = O.xz(u, d), k = N.cell(u, d), y = o.y ?? N.y[k]; spots.push({ x, z, y, a: O.a + a, laku, who: o.who ?? who(laku), seat: o.seat ?? 0, gang: g, rank: 0, roof: k >= 0 && !!(N.f[k] & ROOF), out: k >= 0 && N.got[k] ? N.out(k) : [], walk: o.walk, side: o.side }); taken.push([u, d]) }
  const open = (u: number, d: number, m = .62) => !taken.some(t => abs(t[0] - u) < m && abs(t[1] - d) < m && hypot(t[0] - u, t[1] - d) < m), near = (u: number, d: number) => { let b = 1e9; for (const h of heads) b = min(b, hypot(h[0] - u, h[1] - d)); return b }
  /* what was chosen by hand comes first, a whole group at a time */
  const G = new Map<string, Titik[]>(); (T.titik?.(l.h, l.D) ?? []).forEach((t, i) => { const g = t.gang ?? '#' + i, e = G.get(g); e ? e.push(t) : G.set(g, [t]) })
  for (const [name, L] of G) { if (spots.length >= most) break; const g = ++gang; for (const t of L) {
    const say = (s: string) => gagal.push(`${t.laku} u${t.u.toFixed(1)} d${t.d.toFixed(1)}${name[0] === '#' ? '' : ' ' + name}: ${s}`), [x, z] = O.xz(t.u, t.d), k = N.cell(t.u, t.d); let y = B.floor(x, z, O.oy + (t.y ?? 0) + .3); if (!inPoly(q.p, x, z)) y = max(y, land(x, z)); if (t.y !== undefined && abs(y - O.oy - t.y) > .3) { say(`lantai ${(y - O.oy).toFixed(2)}`); continue } if (!(abs(y) < 1e6)) { say('tanpa lantai'); continue }
    if (!t.seat && B.collide({ x, z }, .2, y + .42, y + 1.7)) { say('kena tembok'); continue } let reach = false; if (k >= 0) for (let a = -3; a <= 3 && !reach; a++) for (let b = -3; b <= 3 && !reach; b++) { const e = N.cell(t.u + a * S, t.d + b * S); reach = e >= 0 && !!N.got[e] && abs(N.y[e] - y) < .7 } if (!reach) { say('tak terjangkau dari jalan'); continue } if (k >= 0 && N.f[k] & WATER && !t.y) { say('di air'); continue }
    let e = k; if (!N.got[k]) for (let m = 1; m <= 3 && !N.got[e]; m++) for (const [a, b] of [[m, 0], [-m, 0], [0, m], [0, -m]]) { const v = N.cell(t.u + a * S, t.d + b * S); if (v >= 0 && N.got[v]) { e = v; break } } spots.push({ x, z, y, a: O.a + t.a, laku: t.laku, who: t.who ?? who(t.laku), seat: t.seat ?? 0, gang: g, rank: 0, roof: k >= 0 && !!(N.f[k] & ROOF), out: e >= 0 && N.got[e] ? N.out(e) : [] }); taken.push([t.u, t.d]) } heads.push([L[0].u, L[0].d]) }
  if (spots.length < most) {
    const C: Tempat1[] = [], eye: P2 = [l.way, 2.5], far = min(l.D, 115), wide = small ? 3 : 0; for (const room of [1, 0]) if (C.length < 4) for (let k = 0; k < N.f.length; k++) if (N.ok(k, room) && (room || N.gap[k] === 1)) { const [u, d] = N.ud(k); if ((d > -.35 && !small) || abs(u) > l.h + wide - .3 || d < -far) continue; C.push({ k, x: u, z: d, y: N.y[k] }) }
    /* seats: the benches the drawing gave away, and the ones it lists itself */
    type Kursi = { u: number; d: number; a: number; y: number; seat: number; used?: boolean; table: boolean }; const kursi: Kursi[] = [], bad = PLANT | WATER | CROP; for (const b of N.bangku) { const n: P2 = [-b.ez, b.ex]; let s = b.back[0] === b.back[1] ? 0 : b.back[0] > b.back[1] ? -1 : 1; if (!s) { const k = N.cell(b.x, b.z), v = N.src[k] >= 0 && N.src[k] !== k ? N.ud(N.src[k]) : eye; s = (v[0] - b.x) * n[0] + (v[1] - b.z) * n[1] < 0 ? -1 : 1 } const m = max(1, min(4, floor(b.L / .66))); for (let i = 0; i < m; i++) { const e = ((i + .5) / m - .5) * b.L, u = b.x + b.ex * e, d = b.z + b.ez * e, k = N.cell(u + n[0] * s * (b.w / 2 + .45), d + n[1] * s * (b.w / 2 + .45)); if (k < 0 || !N.got[k] || N.f[k] & bad || abs(b.y - N.y[k] - .46) > .13) continue; kursi.push({ u: u + n[0] * s * (b.w > .55 ? b.w / 2 - .24 : 0), d: d + n[1] * s * (b.w > .55 ? b.w / 2 - .24 : 0), a: atan2(n[0] * s, n[1] * s), y: N.y[k], seat: b.y - N.y[k], table: false }) } }
    const Z = c.sits; for (let i = 0; i < Z.length; i += 5) { if (Z[i + 4] === 2 || !inPoly(q.p, Z[i], Z[i + 2])) continue; const [u, d] = O.back(Z[i], Z[i + 2]), seat = Z[i + 4] === 1 ? .46 : .42, y = Z[i + 1] - seat; let a = Z[i + 3] - O.a, b = 1.25, table = false; for (let k = 0; k < Z.length; k += 5) if (Z[k + 4] === 2 && abs(Z[k + 1] - Z[i + 1]) < .7) { const e = hypot(Z[k] - Z[i], Z[k + 2] - Z[i + 2]); if (e < b) { b = e; table = true; a = atan2(Z[k] - Z[i], Z[k + 2] - Z[i + 2]) - O.a } } let reach = false; for (let m = 1; m <= 3 && !reach; m++) for (const [p, w] of [[m, 0], [-m, 0], [0, m], [0, -m]]) { const e = N.cell(u + p * S, d + w * S); if (e >= 0 && N.got[e] && abs(N.y[e] - y) < .4) reach = true } if (!reach) continue; for (let k = kursi.length; k-- > 0;) if (hypot(kursi[k].u - u, kursi[k].d - d) < .4) kursi.splice(k, 1); kursi.push({ u, d, a, y, seat, table }) }
    const doors: { u: number; d: number; a: number }[] = []; for (let i = 0; i < c.doors.length; i += 4) if (inPoly(q.p, c.doors[i], c.doors[i + 2])) { const [u, d] = O.back(c.doors[i], c.doors[i + 2]); if (abs(c.doors[i + 1] - O.oy) < 1.2) doors.push({ u, d, a: c.doors[i + 3] - O.a }) }
    /* how good a place is: seen by whoever comes in, not too far, away from the others */
    let deep = false; const score = (u: number, d: number, k: number) => { const e = near(u, d); if (e < 2.1) return 0; const w = hypot(u - eye[0], d - eye[1]), S0 = min(1, .25 + e / 9); return S0 * (deep ? 1 / (1 + max(0, w - 45) / 40) : (N.sees(eye[0], eye[1], u, d) ? 1 : .12) / (1 + w / 32)) * (.7 + .3 * r.next()) * (k >= 0 && N.gap[k] > 3 ? 1 : .85) }
    const pick = <X,>(L: readonly X[], n: number, f: (x: X) => number): X | null => { let b: X | null = null, w = 1e-4; for (let i = 0; i < min(n, L.length); i++) { const x = L.length <= n ? L[i] : L[floor(r.next() * L.length)], s = f(x); if (s > w) { w = s; b = x } } return b }
    /** direction to what there is to see from here, and how far it is */ const toward = (k: number): [number, number, number, number] | null => { const s = N.src[k]; if (s < 0) return null; const [u, d] = N.ud(k), [a, b] = N.ud(s), e = hypot(a - u, b - d); return e < .3 ? null : [(a - u) / e, (b - d) / e, e, N.f[s]] }, worth = (f: number) => (f & (WATER | PLANT) ? 1.25 : f & EYE ? 1 : .5), yes = (u: number, d: number, y: number) => { const k = N.cell(u, d); return N.ok(k, small ? 0 : 1) && abs(N.y[k] - y) < .2 && open(u, d) }, left = () => most - spots.length
    const put: Record<Laku, () => boolean> = {
      lihat: () => { const p = pick(C, 220, p => { const t = toward(p.k); if (!t || t[2] < .8 || t[2] > 3 || !open(p.x, p.z)) return 0; return score(p.x, p.z, p.k) * worth(t[3]) * (t[2] < 2 ? 1.2 : 1) }); if (!p) return false; const t = toward(p.k)!, g = ++gang, a = atan2(t[0], t[1]), n = 1 + floor(r.next() * 2.6); add(p.x, p.z, a, 'lihat', g); heads.push([p.x, p.z]); let m = 1; for (const s of [.8, -.8]) if (m < n && left() > 0) { const u = p.x + t[1] * s, d = p.z - t[0] * s; if (yes(u, d, p.y)) { add(u, d, a - s * .28, 'lihat', g); m++ } } return true },
      foto: () => { if (left() < 2) return put.lihat(); const p = pick(C, 260, p => { const t = toward(p.k); if (!t || t[2] < .9 || t[2] > 4.2 || !open(p.x, p.z)) return 0; const u = p.x - t[0] * 2.5, d = p.z - t[1] * 2.5; if (!yes(u, d, p.y) || !N.free(p.k, N.cell(u, d), 0)) return 0; return score(p.x, p.z, p.k) * worth(t[3]) }); if (!p) return false; const t = toward(p.k)!, g = ++gang, a = atan2(-t[0], -t[1]), T1 = T.who.includes('pasangan') || T.who.includes('keluarga') ? .55 : .35; heads.push([p.x, p.z]); add(p.x, p.z, a, 'gaya', g); add(p.x - t[0] * 2.5, p.z - t[1] * 2.5, a + PI, 'foto', g); if (left() > 0 && r.next() < T1) for (const s of [.66, -.66]) { const u = p.x + t[1] * s, d = p.z - t[0] * s; if (yes(u, d, p.y)) { add(u, d, a, 'gaya', g); break } } return true },
      ngobrol: () => { if (left() < 2) return put.telepon(); const p = pick(C, 160, p => (N.gap[p.k] > 2 && open(p.x, p.z, 1.2) ? score(p.x, p.z, p.k) : 0)); if (!p) return false; const g = ++gang, n = min(left(), r.next() < .4 ? 3 : 2), a0 = r.next() * 6.28, R = n > 2 ? .62 : .5, L: P2[] = []; for (let i = 0; i < n; i++) L.push([p.x + sin(a0 + (i / n) * 2 * PI) * R, p.z + cos(a0 + (i / n) * 2 * PI) * R]); if (L.some(([u, d]) => !yes(u, d, p.y))) return false; heads.push([p.x, p.z]); for (const [u, d] of L) add(u, d, atan2(p.x - u, p.z - d), 'ngobrol', g); return true },
      telepon: () => { const p = pick(C, 120, p => (open(p.x, p.z) ? score(p.x, p.z, p.k) * (N.gap[p.k] < 5 ? 1 : .6) : 0)); if (!p) return false; const t = toward(p.k); heads.push([p.x, p.z]); add(p.x, p.z, t ? atan2(-t[0], -t[1]) : r.next() * 6.28, 'telepon', ++gang); return true },
      duduk: () => sit('duduk'), makan: () => sit('makan'),
      kebun: () => { const p = pick(C, 300, p => { const t = toward(p.k); return t && t[3] & (PLANT | CROP) && t[2] < 1.7 && open(p.x, p.z) ? score(p.x, p.z, p.k) : 0 }); if (!p) return false; const t = toward(p.k)!; heads.push([p.x, p.z]); add(p.x, p.z, atan2(t[0], t[1]), 'kebun', ++gang); return true },
      jaga: () => gate('jaga'), parkir: () => gate('parkir'),
      antre: () => { const D = pick(doors, 40, e => { const [x, z] = [e.u + sin(e.a) * 1.1, e.d + cos(e.a) * 1.1], k = N.cell(x, z); return N.ok(k, 0) && open(x, z) ? score(x, z, k) : 0 }); if (!D) return put.lihat(); const g = ++gang, n = min(left(), 2 + floor(r.next() * 2.5)); let m = 0; for (let i = 0; i < n; i++) { const u = D.u + sin(D.a) * (1.15 + i * .85) + cos(D.a) * .5, d = D.d + cos(D.a) * (1.15 + i * .85) - sin(D.a) * .5, k = N.cell(u, d); if (!N.ok(k, 0) || !open(u, d)) break; add(u, d, D.a + PI, 'antre', g); m++ } if (m) heads.push([D.u, D.d]); return m > 0 },
      jalan: () => { const n = min(left(), r.next() < .75 ? 2 : 1), room = n > 1 ? 2 : 1, p = pick(C, 120, p => (N.gap[p.k] > room && open(p.x, p.z, 1.1) ? score(p.x, p.z, p.k) : 0)); if (!p) return false; const P = N.walk(p.k, 14 + r.next() * 20, room, r); if (!P) return false; for (let i = 0; i < P.length - 1; i++) { const [a, b] = N.ud(P[i]), [u, d] = N.ud(P[i + 1]), L = hypot(u - a, d - b), m = ceil(L / .5); for (let j = 0; j <= m; j++) if (!open(a + ((u - a) * j) / m, b + ((d - b) * j) / m, .95)) return false }
        const g = ++gang, w = P.flatMap(k => { const [x, z] = N.xz(k); return [x, N.y[k], z].map(v => round(v * 100) / 100) }), [u, d] = N.ud(P[1]); for (let i = 0; i < n; i++) add(p.x, p.z, atan2(u - p.x, d - p.z), 'jalan', g, { walk: w, side: n > 1 ? (i ? -.34 : .34) : 0 }); for (let i = 0; i < P.length - 1; i++) { const [a, b] = N.ud(P[i]), [u, d] = N.ud(P[i + 1]), m = ceil(hypot(u - a, d - b) / .6); for (let j = 0; j <= m; j++) taken.push([a + ((u - a) * j) / m, b + ((d - b) * j) / m]) } heads.push([p.x, p.z]); return true },
      gaya: () => put.foto(),
    }
    const sit = (a: 'duduk' | 'makan') => { const s = pick(kursi, 200, s => (s.used || !open(s.u, s.d, .5) ? 0 : score(s.u, s.d, -1) * (s.table === (a === 'makan') ? 1.4 : 1))); if (!s) return false; const g = ++gang, n = min(left(), 1 + floor(r.next() * 2.7)); s.used = true; heads.push([s.u, s.d]); add(s.u, s.d, s.a, a, g, { y: s.y, seat: s.seat }); let m = 1; for (const e of kursi) if (m < n && !e.used && open(e.u, e.d, .5) && hypot(e.u - s.u, e.d - s.d) < 1.7 && abs(e.y - s.y) < .2) { e.used = true; add(e.u, e.d, e.a, a, g, { y: e.y, seat: e.seat }); m++ } return true }
    const gate = (a: 'jaga' | 'parkir') => { const p = pick(C, 4000, p => { const e = abs(p.x - l.way), f = -p.z; return e < 1.1 || e > 7 || f > (a === 'parkir' ? 3.5 : 7) || !open(p.x, p.z, 1) ? 0 : 1 / (1 + abs(e - (a === 'parkir' ? 3 : 2)) + abs(f - 1.4) * .6) }); if (!p) return false; heads.push([p.x, p.z]); add(p.x, p.z, (l.way - p.x) * .08, a, ++gang); return true }
    // the weights say what most of them do; what finds no place becomes something that does
    const W = (Object.entries(T.laku) as [Laku, number][]).filter(e => e[1] > 0), sum = W.reduce((s, e) => s + e[1], 0) || 1, debt = new Map(W.map(([k, w]) => [k, (w / sum) * r.next()])), dead = new Set<Laku>(), once = (a: Laku) => (a === 'jaga' || a === 'parkir' || a === 'kebun') && dead.add(a); let i = 0
    while (left() > 0 && dead.size < W.length && i++ < 60) { deep = i % 3 === 0; let a: Laku | null = null, b = -1e9; for (const [k, w] of W) { if (dead.has(k)) continue; const v = debt.get(k)! + w / sum; debt.set(k, v); if (v > b) { b = v; a = k } } if (!a) break; const was = spots.length; if (put[a]() || put[a]()) { debt.set(a, debt.get(a)! - (spots.length - was) / 2.2); once(a) } else dead.add(a) }
    /* the road is not known here, and beside a small sign it is never far: a few places more, for those that turn out to lie on it */ const spare = () => { if (!small) return; const was = spots.length; most = was + 4; for (let i = 0; i < 9 && left() > 0; i++) { deep = i % 2 > 0; if (!put[i % 3 ? 'telepon' : 'lihat']()) deep = !deep } for (const s of spots.slice(was)) s.rank = 2; most = was }
    for (const a of ['lihat', 'ngobrol', 'telepon', 'lihat', 'ngobrol', 'telepon'] as Laku[]) for (let m = 0; m < 8 && left() > 0; m++) { deep = m % 2 > 0; if (T.rame === 'tenang' && a !== 'telepon' && spots.length) break; if (!put[a]()) break }
    spare()
  }
  const last = max(1, gang); for (const s of spots) if (s.rank < 2) s.rank = (s.gang - 1) / last; if (spots.length < most) gagal.push(`cuma muat ${spots.length} dari ${most}`); return K
}
