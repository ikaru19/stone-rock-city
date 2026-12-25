import { C, type Col, FAR, FINE, Fr, type Leaf, MID, NEAR, type P2, Pen, Rng, SB, SF, SIDES, SL, SR, ST, SU, type Skin, type V, W, clamp, hash, inPoly, lerp, mix, mul } from './pen.ts'
import { FLOOR, FLY, SNAP } from './blocks.ts'
import { CEMENT, CREAM, type Ctx, GREENS, STEEL, WOODEN, lamp, solid } from './house-parts.ts'
import type { Ground } from './fields.ts'
import type { P3 } from './square.ts'

/* ------------------------------------------------------------------ *
 *  ROADSIDE KIT, tools: a stretch of roadside as a ruler to measure   *
 *  along, and the few shapes that nearly every kind of roadside uses. *
 * ------------------------------------------------------------------ */
export type Opsi = Record<string, string | number>
/**
 * One stretch of roadside. `p` is the edge of the free ground towards the road, from left to right as seen from the road; heights are those of the edge.
 * `d` = how deep the free ground is. `buka` = openings (lanes, gates, doors) in metres along p. For the middle of a road p is the middle line and d its width; for things across a road p runs from its left to its right edge.
 */
export type Ruas = { k: string; p: P3[]; d: number; buka?: [number, number][]; s?: number; o?: Opsi }
export type Isi = (c: Ctx, j: Jalur) => void
export const BOTH = NEAR | MID, ALLWAYS = NEAR | MID | FAR; export { WIRE } from './pen.ts'

export class Jalur {
  readonly s: number[] = [0]; readonly L: number; readonly d: number; readonly o: Opsi; readonly r: Rng; readonly p: P3[]; readonly c: Ctx; readonly k: string; readonly cut: [number, number][]; /** the ground has this height everywhere: a plot */ readonly rata: number | null
  constructor(c: Ctx, q: Ruas, rata: number | null = null) {
    this.c = c; this.k = q.k; this.p = q.p; this.d = q.d; this.o = q.o ?? {}; this.rata = rata; for (let i = 1; i < q.p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(q.p[i][0] - q.p[i - 1][0], q.p[i][2] - q.p[i - 1][2])); this.L = this.s[this.s.length - 1]
    this.cut = [...(q.buka ?? [])].sort((a, b) => a[0] - b[0]); this.r = c.r = new Rng(q.s ?? hash(`${q.k}|${q.p[0][0].toFixed(1)}|${q.p[0][2].toFixed(1)}`))
  }
  at(s: number): P3 { const S = this.s, p = this.p; s = clamp(s, 0, this.L); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = p[i - 1], b = p[i]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)] }
  /** Height of the ground, d metres towards the road (negative: away from it). */
  y(s: number, d = 0): number { if (this.rata !== null) return this.rata; const q = this.at(s); if (d > -.8) return q[1]; const [x, z] = this.flat(s).xz(0, d), t = clamp((-d - .8) / 1.6); return lerp(q[1], this.c.g(x, z), t * t * (3 - 2 * t)) }
  private flat(s: number): Fr { const a = this.at(s - .6), b = this.at(s + .6), q = this.at(s), L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return new Fr(q[0], 0, q[2], (b[0] - a[0]) / L, (b[2] - a[2]) / L) }
  /** Space of a thing that stands at s and looks at the road, on the ground. */
  f(s: number, d = 0, turn = 0): Fr { const g = this.flat(s), [x, z] = g.xz(0, d), q = new Fr(x, this.y(s, d), z, g.rx, g.rz); return turn ? q.sub(0, 0, 0, turn) : q }
  /** Straight wall from s0 to s1, seen from the road. */
  dinding(s0: number, s1: number, d = 0): { f: Fr; w: number; a: V; b: V } { const A = this.f(s0, d), B = this.f(s1, d); return { f: Fr.wall([A.ox, A.oz], [B.ox, B.oz], 0), w: Math.hypot(B.ox - A.ox, B.oz - A.oz), a: [A.ox, A.oy, A.oz], b: [B.ox, B.oy, B.oz] } }
  /** The parts without openings. */
  utuh(m = 0): [number, number][] { const out: [number, number][] = []; let x = 0; for (const [a, b] of this.cut) { if (a - m - x > .3) out.push([x, a - m]); x = Math.max(x, b + m) } if (this.L - x > .3) out.push([x, this.L]); return out }
  bebas(a: number, b = a) { return a >= -.01 && b <= this.L + .01 && !this.cut.some(q => q[0] < b && q[1] > a) }
  /** Cuts every part without openings into pieces of about `step` metres; each piece is drawn or left out as a whole. */
  bagi(step: number, go: (s0: number, s1: number, i: number) => void, m = 0) { let i = 0; for (const [a, b] of this.utuh(m)) { const n = Math.max(1, Math.round((b - a) / step)); for (let q = 0; q < n; q++) potong(this.c, () => go(lerp(a, b, q / n), lerp(a, b, (q + 1) / n), i++)) } }
  /** One thing every `step` metres where nothing is in the way; `r` = half of the room it needs. */
  tiap(step: number, go: (s: number, i: number) => void, r = .4, group = 4) { const n = Math.max(1, Math.round(this.L / step)); for (let q = 0; q < n; q += group) potong(this.c, () => { for (let i = q; i < Math.min(n, q + group); i++) { const s = ((i + .5) * this.L) / n; if (this.bebas(s - r, s + r)) go(s, i) } }) }
  /** The same for trees, which are not so strict: where a door is in the way the next free spot will do, but never two on top of each other. */
  tanam(step: number, go: (s: number, i: number) => void, r = .4, group = 4) { const n = Math.max(1, Math.round(this.L / step)), at: number[] = []; for (let i = 0; i < n; i++) { const s0 = ((i + .5) * this.L) / n; for (let e = 0; e <= step * .46; e += .4) { const s = [s0 + e, s0 - e].find(s => this.bebas(s - r, s + r) && (!at.length || s - at[at.length - 1] > step * .5)); if (s !== undefined) { at.push(s); break } } } for (let q = 0; q < at.length; q += group) potong(this.c, () => { for (let i = q; i < Math.min(at.length, q + group); i++) go(at[i], i) }) }
  /** Text or number from the order. */
  t(k: string, or = ''): string { const v = this.o[k]; return v === undefined ? or : String(v) }
  n(k: string, or: number): number { const v = this.o[k]; return typeof v === 'number' ? v : or }
}
/** One piece: chosen and left out as a whole. */
export function potong(c: Ctx, go: () => void) { c.pen.start(); c.leaf.start(); go(); c.pen.end(); c.leaf.end() }

/** The front of a plot as a stretch: the edge where the way in arrives, and how deep a rectangle behind it fits. */
export function muka(c: Ctx, g: Ground, k: string, o: Opsi = {}): Jalur {
  const p = g.p, n = p.length, way = g.way ?? p[0], y = g.H(way[0], way[1]); let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = clamp(((way[0] - a[0]) * (b[0] - a[0]) + (way[1] - a[1]) * (b[1] - a[1])) / L / L), e = Math.hypot(way[0] - lerp(a[0], b[0], t), way[1] - lerp(a[1], b[1], t)) - L * .002; if (e < bd) { bd = e; best = i } }
  const a = p[best], b = p[(best + 1) % n], [l, r] = A > 0 ? [b, a] : [a, b], f = Fr.wall(l, r, y), w = Math.hypot(r[0] - l[0], r[1] - l[1]); let d = 1; const ok = (e: number) => [.02, .25, .5, .75, .98].every(t => { const [x, z] = f.xz(w * t, -e); return inPoly(p, x, z) }); while (d < 120 && ok(d + .5)) d += .5
  return new Jalur(c, { k, p: [[l[0], y, l[1]], [r[0], y, r[1]]], d: d - .1, s: g.seed, o }, y)
}

/* ================= shapes ================= */
/** Beam, wall, kerb or hedge that follows the ground from a to b: from t0 to t1 across, from h0 to h1 above the line. `flags` null: nobody feels it. */
export function bilah(c: Ctx, a: V, b: V, t0: number, t1: number, h0: number, h1: number, s: Skin, col: Col, o: { sides?: number; k?: number; flags?: number | null; to?: number; end?: number } = {}) {
  const f = Fr.wall([a[0], a[2]], [b[0], b[2]], 0), L = Math.hypot(b[0] - a[0], b[2] - a[2]), q = o.k ?? .5, sd = o.sides ?? (SF | SB | ST), A = a[1], B = b[1], H = (h1 - h0) * q, w = L * q, e1 = B + (o.end ?? h1), k = c.pen; if (L < .02) return
  k.seen(o.to ?? BOTH, () => {
    if (sd & SF) k.quad(f, [0, A + h0, t1], [L, B + h0, t1], [L, e1, t1], [0, A + h1, t1], s, col, [0, 0, w, H], [0, 0, 1]); if (sd & SB) k.quad(f, [L, B + h0, t0], [0, A + h0, t0], [0, A + h1, t0], [L, e1, t0], s, col, [0, 0, w, H], [0, 0, -1])
    if (sd & ST) k.quad(f, [0, A + h1, t1], [L, e1, t1], [L, e1, t0], [0, A + h1, t0], s, col, [0, 0, w, (t1 - t0) * q], [0, 1, 0]); if (sd & SU) k.quad(f, [0, A + h0, t0], [L, B + h0, t0], [L, B + h0, t1], [0, A + h0, t1], s, mul(col, .7), [0, 0, w, (t1 - t0) * q], [0, -1, 0])
    if (sd & SL) k.quad(f, [0, A + h0, t0], [0, A + h0, t1], [0, A + h1, t1], [0, A + h1, t0], s, col, [0, 0, (t1 - t0) * q, H], [-1, 0, 0]); if (sd & SR) k.quad(f, [L, B + h0, t1], [L, B + h0, t0], [L, e1, t0], [L, e1, t1], s, col, [0, 0, (t1 - t0) * q, H], [1, 0, 0])
  })
  if (o.flags !== null) c.solid.box(f.sub(L / 2, 0, (t0 + t1) / 2, Math.PI / 2), [-(t1 - t0) / 2, (t1 - t0) / 2, Math.min(A, B) + h0, e1, -L / 2, L / 2], o.flags ?? 0, A + h1)
}
/** Turned shape around the upright axis of f: rings of [radius, height]. Angles run from the right (0) over the front (a quarter turn) to the left. `inn`: colour of the inside. */
export function bubut(k: Pen, f: Fr, prof: P2[], n: number, s: Skin | Leaf, col: Col | ((ring: number, i: number) => Col), a0 = 0, a1 = Math.PI * 2, inn?: Col, squash = 1) {
  const P = (t: number, q: P2): V => [Math.cos(t) * q[0], q[1], Math.sin(t) * q[0] * squash], m = Math.max(1, Math.round((n * (a1 - a0)) / 6.2832))
  for (let r = 0; r < prof.length - 1; r++) for (let i = 0; i < m; i++) { const t = lerp(a0, a1, i / m), u = lerp(a0, a1, (i + 1) / m), q = typeof col === 'function' ? col(r, i) : col, A = prof[r], B = prof[r + 1]; k.quad(f, P(u, A), P(t, A), P(t, B), P(u, B), s, q, [i / m, r / prof.length, (i + 1) / m, (r + 1) / prof.length]); if (inn) { const e = (g: P2): P2 => [Math.max(0, g[0] - .06), g[1]]; k.quad(f, P(t, e(A)), P(u, e(A)), P(u, e(B)), P(t, e(B)), s, inn, [0, 0, 1, 1]) } }
}
/** Round body out of straight boxes, with a gap for a door between the two angles. */
export function gelang(c: Ctx, f: Fr, R: number, t: number, y0: number, y1: number, n = 10, a0 = 0, a1 = Math.PI * 2) { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, (i + .5) / n), w = R * Math.tan((a1 - a0) / n / 2) + .02, g = f.sub(Math.cos(a) * R, 0, Math.sin(a) * R, Math.PI / 2 - a); c.solid.box(g, [-w, w, y0, y1, -t, 0]) } }

/** Half ball: a heap, a cabbage, an apple. */
export function kubah(k: Pen, f: Fr, u: number, y: number, d: number, r: number, h: number, s: Skin, col: Col, n = 6, turn = 0) { const P = (i: number, q: number, e: number): V => { const t = turn + (i / n) * 6.2832; return [u + Math.cos(t) * q, y + e, d - Math.sin(t) * q] }; for (let i = 0; i < n; i++) { const c = i < n / 2 ? col : mul(col, .84); k.quad(f, P(i, r, 0), P(i + 1, r, 0), P(i + 1, r * .72, h * .68), P(i, r * .72, h * .68), s, c); k.tri(f, P(i, r * .72, h * .68), P(i + 1, r * .72, h * .68), [u, y + h, d], s, mul(c, 1.06)) } }

/** Cloth roof: from the front edge at height y0 to the back edge at y1, hanging through a little. */
export function terpal(c: Ctx, f: Fr, u0: number, u1: number, d0: number, d1: number, y0: number, y1: number, col: string, to = BOTH) { const k = c.pen, q = C(col), m = (d0 + d1) / 2, ym = (y0 + y1) / 2 - .09, w = (u1 - u0) / 2; k.seen(to, () => { k.quad(f, [u0, y0, d0], [u1, y0, d0], [u1, ym, m], [u0, ym, m], 'tarp', q, [0, 0, w, 1]); k.quad(f, [u0, ym, m], [u1, ym, m], [u1, y1, d1], [u0, y1, d1], 'tarp', q, [0, 0, w, 1]) }); k.seen(NEAR, () => { k.quad(f, [u1, y0, d0], [u0, y0, d0], [u0, ym, m], [u1, ym, m], 'tarp', mul(q, .62), [0, 0, w, 1]); k.quad(f, [u1, ym, m], [u0, ym, m], [u0, y1, d1], [u1, y1, d1], 'tarp', mul(q, .62), [0, 0, w, 1]) }) }
/** Row of bulbs on a wire that hangs through. Every bulb glows, `real` of them light the ground. */
export function bohlam(c: Ctx, f: Fr, a: V, b: V, n: number, sag = .3, real = 0) { const k = c.pen, P = (t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)]; k.seen(NEAR, () => { for (let i = 0; i < 4; i++) pita(k, f, P(i / 4), P((i + 1) / 4), .02, C('#2b2c2e')) }); for (let i = 0; i < n; i++) { const p = P((i + .5) / n); k.seen(BOTH, () => k.lump(f, p[0], p[1] - .02, p[2], .055, -.12, 'lamp', W, 4)) } for (let i = 0; i < real; i++) { const p = P((i + .5) / real); c.lamps.push(f.x(p[0], p[2]), f.oy + p[1] - .1, f.z(p[0], p[2])) } }
/** Fluorescent tube under a roof: the light of every stall at night. */
export function neon(c: Ctx, f: Fr, u: number, y: number, d: number, w = 1.2, real = true) { c.pen.seen(BOTH, () => c.pen.box(f, [u - w / 2, u + w / 2, y - .05, y, d - .025, d + .025], 'lamp', W, SF | SB | SU)); if (real) c.lamps.push(f.x(u, d), f.oy + y - .12, f.z(u, d)) }
/** Wire or string: one upright ribbon with two sides. */
export function pita(k: Pen, f: Fr, a: V, b: V, h: number, col: Col) { k.sheet(f, a, b, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], 'flat', col, [0, 0, 1, 1], 1) }
/** Post that holds a roof or a board. */
export function tiang(c: Ctx, f: Fr, u: number, d: number, y0: number, y1: number, r = .05, col: Col = WOODEN, s: Skin = 'wood', flags = 0) { const k = c.pen; k.seen(BOTH, () => k.box(f, [u - r, u + r, y0, y1, d - r, d + r], s, col, SF | SB | SL | SR)); c.solid.box(f, [u - r, u + r, y0, y1, d - r, d + r], flags) }
/** Board on two legs: the words on the front, wood behind. */
export function plang(c: Ctx, f: Fr, w: number, y0: number, y1: number, text: string, bg: string, fg: string, sub = '', style: 'cat' | 'cetak' | 'papan' | 'besi' = 'papan', flags = SNAP, both = false) { const k = c.pen, u = w / 2 - Math.min(.16, w * .15); for (const e of [-u, u]) tiang(c, f, e, -.03, -.25, y1, .035, C('#8f7a5e'), 'wood', flags); k.seen(NEAR, () => k.box(f, [-w / 2, w / 2, y0, y1, -.005, .02], 'wood', mul(C(bg), .55), SB | ST | SL | SR)); c.solid.box(f, [-w / 2, w / 2, y0, y1, -.05, .03], flags); c.signs.add(f, -w / 2, w / 2, y0, y1, .024, text, bg, fg, sub, style); if (both) c.signs.add(f.sub(0, 0, 0, Math.PI), -w / 2, w / 2, y0, y1, .07, text, bg, fg, sub, style) }
/** Black and white kerb along the road, one stone after the other. */
export function bibir(c: Ctx, j: Jalur, s0: number, s1: number, d: number, a = '#ece9df', b = '#26272a', h = .17, step = 1.5) { const n = Math.max(1, Math.round((s1 - s0) / step)); for (let i = 0; i < n; i++) { const w = j.dinding(lerp(s0, s1, i / n), lerp(s0, s1, (i + 1) / n), d); bilah(c, w.a, w.b, -.16, 0, -.12, h, 'flat', C(i % 2 ? a : b), { flags: null, sides: SF | SB | ST | (i ? 0 : SL) | (i === n - 1 ? SR : 0) }) } const m = Math.max(1, Math.round((s1 - s0) / 8)); for (let i = 0; i < m; i++) { const w = j.dinding(lerp(s0, s1, i / m), lerp(s0, s1, (i + 1) / m), d); c.solid.box(w.f.sub(w.w / 2, 0, -.08, Math.PI / 2), [-.08, .08, Math.min(w.a[1], w.b[1]) - .2, w.b[1] + h, -w.w / 2, w.w / 2], FLOOR, w.a[1] + h) } }

/** Floor of one stall: as high as the highest ground under it, a stone foot down to the lowest. The space starts at its front left corner. */
export type Lantai = { f: Fr; w: number; d: number; /** how far the ground lies below the floor */ low: number; /** height of the ground in front of it, left and right */ kiri: number; kanan: number }
export function lantai(c: Ctx, j: Jalur, s0: number, s1: number, D: number, o: { set?: number; up?: number; skin?: Skin; col?: string; /** false: only measure */ draw?: boolean } = {}): Lantai {
  const set = o.set ?? 0, m = j.dinding(s0, s1, -set), F = m.f, w = m.w, k = c.pen; let hi = -1e9, lo = 1e9; for (const u of [0, .5, 1]) for (const e of [0, -D / 2, -D]) { const y = j.rata ?? (e === 0 ? j.y(lerp(s0, s1, u), -set) : c.g(F.x(w * u, e), F.z(w * u, e))); hi = Math.max(hi, y); lo = Math.min(lo, y) }
  const front = Math.max(m.a[1], m.b[1]), y = Math.min(hi, front + .5) + (o.up ?? .06), f = new Fr(F.ox, y, F.oz, F.rx, F.rz), low = y - lo; if (o.draw !== false) { k.seen(BOTH, () => { k.level(f, 0, w, -D, 0, 0, o.skin ?? 'concrete', C(o.col ?? '#cfc7b6'), .3); if (low > .1) k.box(f, [0, w, -low - .3, 0, -D, 0], low > .5 ? 'stone' : 'concrete', low > .5 ? W : CEMENT, SF | SB | SL | SR, .7) }); c.solid.box(f, [0, w, -low - .2, 0, -D, 0], FLOOR) }
  const L: Lantai = { f, w, d: D, low, kiri: m.a[1] - y, kanan: m.b[1] - y }; if (o.draw !== false) { const g = Math.max(L.kiri, L.kanan) > -.42 ? 0 : 1; if (g) { const u = L.kiri > L.kanan ? .8 : w - .8, h = -Math.max(L.kiri, L.kanan), n = Math.ceil(h / .19) - 1; for (let i = 0; i < n; i++) { const t = -(h * (i + 1)) / (n + 1); k.box(f, [u - .6, u + .6, -h - .2, t, i * .28, (i + 1) * .28], 'concrete', C('#cbc5b8'), SIDES) } if (n > 0) c.solid.box(f, [u - .6, u + .6, -h, -(h * n) / (n + 1), 0, n * .28], FLOOR, -h / (n + 1)) } } return L
}

/* ================= plants ================= */
export const PETALS = ['#ffd84a', '#ff7fb0', '#fff6e4', '#e25a9a', '#ff8a3a', '#c98af0', '#f2465a', '#fff2a0'] as const
/** Row of flowers or leaves on a line: cards that overlap a little. */
export function baris(c: Ctx, f: Fr, u0: number, u1: number, y: number, d: number, h: number, leaf: Leaf, col: string, o: { step?: number; tilt?: number; to?: number } = {}) { const L = c.leaf, n = Math.max(1, Math.round((u1 - u0) / (o.step ?? 1.1))), w = (u1 - u0) / n; L.seen(o.to ?? BOTH, () => { for (let i = 0; i < n; i++) { const [x, z] = f.xz(u0 + (i + .5) * w, d); L.card(x, f.oy + y + h * .55, z, w * .56, h * .62, f.a + (i % 2 ? .09 : -.09), o.tilt ?? .35, leaf, mul(C(col), .86 + .07 * ((i * 7) % 4))) } }) }
/** Low round bush, clipped or not. */
export function perdu(c: Ctx, f: Fr, u: number, d: number, r: number, h: number, col = '#a8cc68', to = BOTH, leaf: Leaf = 'broad') { const k = c.pen, L = c.leaf; if (h > .6) c.solid.round(f.x(u, d), f.z(u, d), r * .86, f.oy - .05, f.oy + h, FLY); k.seen(to, () => bubut(k, f.sub(u, 0, d), [[r * .55, -.05], [r * .96, h * .35], [r * .8, h * .76], [.02, h]], 6, 'grass', (q) => mul(C(col), .8 + .14 * q))); L.seen(NEAR, () => { for (let i = 0; i < 3; i++) { const a = i * 2.1 + r; L.card(f.x(u + Math.cos(a) * r * .55, d + Math.sin(a) * r * .55), f.oy + h * .66, f.z(u + Math.cos(a) * r * .55, d + Math.sin(a) * r * .55), r * .72, h * .4, a, .4, leaf, mix(C(col), C(GREENS[i]), .5)) } }) }
/** Clipped ball on a stem or in a pot. */
export function bola(c: Ctx, f: Fr, u: number, y: number, d: number, r: number, col = '#a4cc66', to = BOTH) { const k = c.pen; c.solid.round(f.x(u, d), f.z(u, d), r * .9, f.oy + y - r * .9, f.oy + y + r, FLY); k.seen(to, () => bubut(k, f.sub(u, y, d), [[r * .4, -r * .9], [r * .95, -r * .35], [r * .95, r * .35], [r * .5, r * .85], [.01, r]], 7, 'grass', q => mul(C(col), .78 + .09 * q))) }
export { C, CEMENT, CREAM, FAR, FINE, FLOOR, FLY, Fr, GREENS, MID, NEAR, SB, SF, SIDES, SL, SNAP, SR, ST, STEEL, SU, W, WOODEN, clamp, hash, inPoly, lamp, lerp, mix, mul, solid }
export type { Col, Ctx, Ground, Leaf, P2, P3, Pen, Skin, V }
