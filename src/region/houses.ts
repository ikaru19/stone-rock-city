import { C, type Col, FAR, FINE, Fr, MID, NEAR, type P2, Pen, type Piece, REACH, Rng, SB, SF, SIDES, SL, SR, ST, SU, type Skin, W, clamp, hash, inPoly, lerp, mix, mul, segGap } from './pen.ts'
import { FLOOR, SNAP, Solids } from './blocks.ts'
import { type Board, Signs } from './house-signs.ts'
import { styleOf } from './house-style.ts'
import { BOLD, CEMENT, CREAM, type Ctx, FLOWERS, GREENS, banana, clump, lamp, solid, stairs, tank, tree } from './house-parts.ts'
import { life } from './house-life.ts'
import { type Site, shade, split } from './house-types.ts'
import { BUILDS as TYPES, place, publicHome } from './public.ts'
import { COST, FIELDS, type Ground, areaOf, edgeGap, middle, spread } from './fields.ts'
import { drawThing } from './things.ts'
import { gantungLampu, mulaiLampu } from './gantung.ts'
import { pinggir } from './pinggir.ts'
import { type Kunjungan, kunjungan } from './tamu.ts'
import { SIZE } from './square.ts'
import type { Alley, Plot, Square } from './square.ts'

/* ------------------------------------------------------------------ *
 *  HOUSES: turns the data of one square into packed models, solids    *
 *  and lamps. No three.js and no page in here, so it runs in a        *
 *  worker, in small portions or in node. house-view.ts shows it.      *
 * ------------------------------------------------------------------ */
/** Faces of one kind, ready for the graphics card. idx: first everything near and middle, then the block for far away. */
export type Mesh = { pos: Int16Array; nor: Int8Array; uv: Int16Array; col: Uint8Array; idx: Uint32Array; /** per piece: box (6), then start and count of near (with its wires), fine and middle, and how much of near throws a shadow (no wires) */ pieces: Float32Array; /** start and count of the far block */ far: [number, number] }
export type HouseData = {
  key: string; /** middle of the square; packed corners are measured from here */ x: number; y: number; z: number; /** how far they can be from there (REACH in pen.ts, or more) */ reach: number
  solid: Mesh; leaf: Mesh; signs: Mesh; boards: Board[]; sheet: number
  /** see blocks.ts */ blocks: Float32Array; flat: { p: P2[]; y: number }[]; /** who can be where in the landmarks: tamu.ts */ tamu: Kunjungan[]
  lamps: Float32Array; /** light without a bulb that can be seen */ glow: Float32Array; /** x, y, z, heading of every door */ doors: Float32Array; parks: Float32Array; /** cars, see mobil-parkir.ts */ mobil: Float32Array; smokes: Float32Array; /** x, y, z, heading, kind of every stool, bench and table */ sits: Float32Array
  /** triangles near, fine, middle, far */ tris: [number, number, number, number]; homes: number
  /** names in the data that have no drawing of their own */ unknown: string[]; /** signs of life left out because the terrace was full */ crowded: number; /** landmarks that have no design in public.ts yet and only got grass, trees and their name */ kept: string[]
}
const PIECE = 13
export const pieceSize = PIECE

const pack = (p: Pen): Mesh => {
  const [a, b, c, d, w] = p.lists, idx = new Uint32Array(a.n + b.n + c.n + d.n + w.n), P = p.pieces.filter(q => q.at[1] + q.at[3] + q.at[5] + q.at[7]), pieces = new Float32Array(P.length * PIECE); let n = 0
  // near, wires and fine of a piece follow each other, so that up close they go out in one stretch
  const put = (l: { a: Uint32Array }, from: number, count: number) => { idx.set(l.a.subarray(from, from + count), n); const s = n; n += count; return s }
  P.forEach((q: Piece, i) => { pieces.set(q.box, i * PIECE); pieces[i * PIECE + 6] = put(a, q.at[0], q.at[1]); put(w, q.at[6], q.at[7]); pieces[i * PIECE + 7] = q.at[1] + q.at[7]; pieces[i * PIECE + 12] = q.at[1]; pieces[i * PIECE + 8] = put(b, q.at[2], q.at[3]); pieces[i * PIECE + 9] = q.at[3] }); P.forEach((q, i) => { pieces[i * PIECE + 10] = put(c, q.at[4], q.at[5]); pieces[i * PIECE + 11] = q.at[5] }); const far = put(d, 0, d.n)
  return { pos: p.pos.slice(0, p.n * 4), nor: p.nor.slice(0, p.n * 4), uv: p.uvs.slice(0, p.n * 2), col: p.col.slice(0, p.n * 4), idx: idx.slice(0, n), pieces, far: [far, d.n] }
}

/** For a phone: only the simple forms and the far block, with nothing but their own corners. A tenth of the whole; the rest is brought when somebody comes near. */
export function jarang(m: Mesh): Mesh {
  const n = m.pieces.length / PIECE, L = [m.far[1]]; for (let i = 0; i < n; i++) L.push(m.pieces[i * PIECE + 11]); const idx = new Uint32Array(L.reduce((a, b) => a + b, 0)), baru = new Int32Array(m.pos.length / 4).fill(-1), pieces = m.pieces.slice(), asal: number[] = []; let at = 0
  const ambil = (from: number, count: number) => { const s = at; for (let i = from; i < from + count; i++) { const v = m.idx[i]; if (baru[v] < 0) baru[v] = asal.push(v) - 1; idx[at++] = baru[v] } return s }
  for (let i = 0; i < n; i++) { const o = i * PIECE; pieces[o + 10] = ambil(m.pieces[o + 10], m.pieces[o + 11]); for (const e of [6, 7, 8, 9, 12]) pieces[o + e] = 0 } const far = ambil(...m.far), pilih = <T extends Int16Array | Int8Array | Uint8Array>(a: T, k: number) => { const o = new (a.constructor as new (n: number) => T)(asal.length * k); asal.forEach((v, i) => { for (let e = 0; e < k; e++) o[i * k + e] = a[v * k + e] }); return o }
  return { pos: pilih(m.pos, 4), nor: pilih(m.nor, 4), uv: pilih(m.uv, 2), col: pilih(m.col, 4), idx, pieces, far: [far, m.far[1]] }
}

/** Distance from a wall outwards to the edge of the plot. */
function gapOf(p: P2[], f: Fr, w: number) { let g = 1e9; for (const u of [w * .08, w * .5, w * .92]) { const [x, z] = f.xz(u, .02); if (!inPoly(p, x, z)) return 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ex = b[0] - a[0], ez = b[1] - a[1], D = f.nx * ez - f.nz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((a[0] - x) * ez - (a[1] - z) * ex) / D, s = ((a[0] - x) * f.nz - (a[1] - z) * f.nx) / D; if (t > 0 && s > -.001 && s < 1.001) g = Math.min(g, t + .02) } } return g > 1e8 ? 0 : g }

/* ================= fences and edges of a plot ================= */
function edges(c: Ctx, q: Plot, dist: string, r: Rng, rich: number) {
  const st = styleOf(dist), k = c.pen, p = q.p, pos = areaOf2(p) > 0, col = mix(C(r.pick(st.walls)), W, .2), kind = r.pick(st.fence)
  for (let i = 0; i < p.length; i++) {
    // walk every side so that outside is in front
    const a0 = p[i], b0 = p[(i + 1) % p.length], [a, b] = pos ? [b0, a0] : [a0, b0], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .15) continue; const f = Fr.wall(a, b, q.y), hh = q.wall?.[i] ?? 0, out = (u: number) => c.g(f.x(u, .25), f.z(u, .25)) - q.y
    let cut: number[][] = [[0, L]]; const gate = q.gate && q.gate[2] === i ? q.gate : null; let g0 = 0, g1 = 0; if (gate) { g0 = pos ? L - gate[0] - gate[1] : gate[0]; g1 = g0 + gate[1]; cut = split(0, L, [[g0, g1]]) }
    // the yard is level, the land is not: a retaining wall below, or against the slope above
    const n = Math.max(1, Math.round(L / 9)); for (let e = 0; e < n; e++) { const u0 = (L * e) / n, u1 = (L * (e + 1)) / n, y0 = out(u0 + .01), y1 = out(u1 - .01), lo = Math.min(y0, y1); if (lo < -.04) { k.seen(lo < -.3 ? NEAR | MID : NEAR, () => k.quad(f, [u0, y0 - .3, 0], [u1, y1 - .3, 0], [u1, .02, 0], [u0, .02, 0], lo < -.5 ? 'stone' : 'concrete', lo < -.5 ? W : C('#d2cbbb'), [u0 / 1.5, (y0 - .3) / 1.5, u1 / 1.5, 0], [0, 0, 1])); for (const [m0, m1] of split(u0, u1, gate ? [[g0, g1]] : [])) if (Math.min(y0, y1) < -.2) c.solid.box(f, [m0, m1, lo - .1, 0, -.2, 0]) } const hi = Math.max(y0, y1); if (hi > .12 && hh < hi) { k.box(f, [u0, u1, -.1, hi + .06, -.2, -.02], 'stone', W, SB | ST | SL | SR); k.seen(MID, () => k.box(f, [u0, u1, -.1, hi + .06, -.2, -.02], 'stone', W, SB)); c.solid.box(f, [u0, u1, -.1, hi + .06, -.2, 0]) } }
    if (hh < .1) continue; for (const [u0, u1] of cut) fence(c, f, u0, u1, hh, kind, col, r, rich)
    if (gate && hh > .5) { const gh = Math.max(hh + .12, .9), pc = rich > .4 ? CREAM : col; for (const u of [g0 - .14, g1 + .14]) if (u > .1 && u < L - .1) { k.box(f, [u - .13, u + .13, 0, gh, -.25, .01], 'plaster', pc, SIDES); k.seen(MID, () => k.box(f, [u - .13, u + .13, 0, gh, -.25, .01], 'plaster', pc, SF)); c.solid.box(f, [u - .13, u + .13, 0, gh, -.25, .01]) } if (rich > .5 && hh > .8 && L - g1 > gate[1] + .3) { const s = f.sub(g1 + .3, .06, -.34); k.sheet(s, [0, 0, 0], [gate[1], 0, 0], [gate[1], hh - .1, 0], [0, hh - .1, 0], 'shutter', C('#4a5a5f'), [0, 0, .15, 3]); c.solid.box(s, [0, gate[1], 0, hh - .1, -.03, .03]) } }
  }
}
const areaOf2 = (p: P2[]) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a }
/** One stretch of fence, exactly as high as the plan says. */
function fence(c: Ctx, f: Fr, u0: number, u1: number, h: number, kind: string, col: Col, r: Rng, rich: number) {
  const k = c.pen, both = NEAR | MID, L = u1 - u0; if (L < .12) return; if (h > 1.3) kind = 'tembok'; if (h < .5 && kind !== 'bambu') kind = 'batu'
  if (kind === 'pagar-tanaman') { // a clipped hedge: green box with leaves standing out of it
    k.box(f, [u0, u1, 0, h, -.42, -.06], 'grass', C('#a8cc6a'), SIDES); k.seen(MID, () => k.box(f, [u0, u1, 0, h, -.42, -.06], 'grass', C('#a8cc6a'), SF | SB | ST)); const n = Math.max(1, Math.round(L / .9)); for (let i = 0; i < n; i++) { const u = lerp(u0, u1, (i + .5) / n); c.leaf.card(f.x(u, -.05), f.oy + h * .55, f.z(u, -.05), .55, h * .5, f.a, .1, 'broad', mul(C(GREENS[i % 5]), .9)); c.leaf.card(f.x(u, -.24), f.oy + h - .02, f.z(u, -.24), .55, .24, f.a, 1.3, 'broad', C(GREENS[(i + 2) % 5])) } c.solid.box(f, [u0, u1, 0, h, -.42, -.06]) }
  else if (kind === 'bambu') { const n = Math.max(1, Math.round(L / 1.6)), b = C('#c9b87a'); for (let i = 0; i <= n; i++) k.post(f, lerp(u0 + .04, u1 - .04, i / n), -.1, h, -.1, .04, .035, 4, 'flat', b); for (const e of h > .8 ? [.32, .62, .92] : [.4, .85]) { k.box(f, [u0, u1, h * e - .035, h * e + .035, -.14, -.07], 'flat', b, SF | SB | ST); k.seen(MID, () => k.box(f, [u0, u1, h * e - .04, h * e + .04, -.12, -.09], 'flat', b, SF | SB)) } k.seen(NEAR, () => { const m = Math.round(L / .24); for (let i = 0; i < m; i++) { const u = lerp(u0, u1, (i + .5) / m); k.sheet(f, [u - .03, .04, -.06], [u + .03, .04, -.06], [u + .03, h * (.9 + .1 * (i % 2)), -.06], [u - .03, h * (.9 + .1 * (i % 2)), -.06], 'flat', C(i % 3 ? '#d6c78a' : '#bfae6c')) } }); c.solid.box(f, [u0, u1, 0, h, -.14, -.02], SNAP) }
  else if (kind === 'besi' && h > .6) { const b = .35, iron = C(r.pick(['#3b4a4f', '#f0ede4', '#4a6a5a'])); k.seen(both, () => k.box(f, [u0, u1, 0, b, -.16, -.02], 'plaster', col, SF | SB | ST)); for (const e of [b + .08, h - .06]) k.seen(both, () => k.box(f, [u0, u1, e, e + .05, -.11, -.07], 'metal', iron, SF | SB | ST)); const m = Math.round(L / .3); for (let i = 0; i <= m; i++) { const u = lerp(u0 + .03, u1 - .03, i / m); k.sheet(f, [u - .02, b, -.09], [u + .02, b, -.09], [u + .02, h, -.09], [u - .02, h, -.09], 'metal', iron) } c.solid.box(f, [u0, u1, 0, h, -.16, -.02]) }
  else if (kind === 'batu') { k.box(f, [u0, u1, 0, h, -.26, -.02], 'stone', W, SIDES, .8); k.seen(MID, () => k.box(f, [u0, u1, 0, h, -.26, -.02], 'stone', W, h > .5 ? SF | SB | ST : SF | SB, .8)); c.solid.box(f, [u0, u1, 0, h, -.26, -.02]) }
  else { const s: Skin = h > 1.3 && rich < .4 ? 'brick' : 'plasterOld', cap = Math.min(.08, h * .15); const q = s === 'brick' ? C('#f0dccc') : col; k.box(f, [u0, u1, 0, h - cap, -.16, -.02], s, q, SF | SB | SL | SR); k.box(f, [u0, u1, h - cap, h, -.2, .01], 'concrete', CREAM, SIDES); k.seen(MID, () => k.box(f, [u0, u1, 0, h, -.16, -.02], s, q, SF | SB)); c.solid.box(f, [u0, u1, 0, h, -.2, .01]); if (h > .8 && h < 1.4 && L > 2.4) { const n = Math.floor(L / 2.2); for (let i = 0; i < n; i++) { const u = lerp(u0, u1, (i + .5) / n); for (const s of [1, -1]) k.plate(s > 0 ? f : f.sub(u * 2, 0, -.18, Math.PI), u - .45, u + .45, h * .34, h * .78, s > 0 ? -.012 : .004, 'roster', CREAM, [0, 0, .9, .45]) } } }
}

/* ================= one plot ================= */
const RIDE = (s = ''): Site['rides'] => /mobil|pikap|angkot|truk|minibus/i.test(s) ? 'mobil' : /motor|bebek|matik|skuter|ojek|trail/i.test(s) ? 'motor' : /sepeda|onthel/i.test(s) ? 'sepeda' : ''
/** 'Bu Tin, 54' or 'Bu Tin' to 'Bu Tin'. */
const nameOf = (s = '') => s.split(/[,(;]/)[0].trim().split(/\s+/).slice(0, 3).join(' ')
const DEFAULT: Record<string, string> = { rumah: 'kampung', toko: 'ruko', warung: 'warung', vila: 'vila', bengkel: 'bengkel', 'pabrik-kecil': 'tempe', kandang: 'kandang', kos: 'kos', khusus: 'balai' }
const SPECIAL: [RegExp, string][] = [[/mushola|langgar|surau|masjid/, 'langgar'], [/pos-?\s?ronda|pos-?\s?kamling/, 'pos-ronda'], [/balai|kelurahan|sanggar/, 'balai'], [/lumbung|gudang-padi/, 'lumbung']]
/** Height of the lane in front of the door of a plot, or of the ground there when it lies on a road. `House.floor` is measured from here, not from the yard. */
export function laneY(alleys: Alley[], q: Plot, g: (x: number, z: number) => number) { let d = 6, y = NaN; const [x, z] = q.door; for (const a of alleys) if (a.id === q.road) for (let i = 0; i < a.p.length - 1; i++) { const A = a.p[i], B = a.p[i + 1], dx = B[0] - A[0], dz = B[2] - A[2], t = clamp(((x - A[0]) * dx + (z - A[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = Math.hypot(A[0] + dx * t - x, A[2] + dz * t - z); if (e < d) { d = e; y = lerp(A[1], B[1], t) } } return Number.isNaN(y) ? g(x, z) : y }
function plot(c: Ctx, q: Plot, dist: string, kept: string[], alleys: Alley[]): number {
  const h = q.home ?? publicHome(q, nearestWay(q)) ?? undefined, st = styleOf(dist), seed = hash(q.id), r = (c.r = new Rng(seed)), k = c.pen, field = FIELDS[q.use]; const way = nearestWay(q); c.solid.ground(q.p, q.y, way)
  const free = (x: number, z: number, m: number) => { if (segGap(x, z, way, middle(q.p)) < m + .8) return false; if (!h) return true; const [u, d] = Fr.at(h.x, 0, h.z, h.a).back(x, z); return Math.abs(u) > h.w / 2 + m || d < -h.d / 2 - m || d > h.d / 2 + m + 2 }
  const ground: Ground = { p: q.p, H: () => q.y, level: true, row: h?.a ?? longSide(q.p), thick: 1, seed, district: dist, way, free, name: q.name ?? '', lebar: q.lebar }
  if (!h) { k.start(); c.leaf.start(); edges(c, q, dist, r, .5); lay(c, q, 'ground', st.yardCol, true); k.end(); c.leaf.end(); if (field && q.use !== 'khusus') field(c, ground); else { const m = mulaiLampu(c); if (!place(c, ground, q.what ?? '') && q.what === 'landmark') kept.push(`${q.name ?? q.id} (${q.what})`); gantungLampu(c, m, () => q.y) } return 0 }
  k.start(); c.leaf.start(); const rich = clamp(.25 + h.tone * .5 + (/vila|ruko|perumahan/.test(h.type) ? .3 : 0) + (seed % 7) / 40), what = q.what ? SPECIAL.find(([re]) => re.test(q.what!))?.[1] : undefined; let type = what && !TYPES[h.type] ? what : h.type; if (!TYPES[type]) { const near = Object.keys(TYPES).find(t => type.includes(t) || t.includes(type)); c.unknown.add('tipe rumah: ' + type); type = near ?? what ?? DEFAULT[q.use] ?? 'kampung' }
  if (!/^(pelana|pelana-depan|limasan|dak|seng)$/.test(h.roof)) c.unknown.add('atap: ' + h.roof); const kinds = ['pelana', 'pelana-depan', 'limasan', 'dak', 'seng'], roof = kinds.includes(h.roof) ? h.roof : kinds.find(e => h.roof.includes(e)) ?? 'pelana'
  const fl = clamp(q.home ? h.floor - (q.y - laneY(alleys, q, c.g)) : h.floor, .08, 1.8), F = Fr.at(h.x, q.y + fl, h.z, h.a).sub(-h.w / 2, 0, h.d / 2), gap = [gapOf(q.p, F, h.w), gapOf(q.p, F.sub(h.w, 0, -h.d, Math.PI), h.w), gapOf(q.p, F.sub(0, 0, -h.d, -Math.PI / 2), h.d), gapOf(q.p, F.sub(h.w, 0, 0, Math.PI / 2), h.d)] as Site['gap']
  const bold = r.chance(st.bold), pick = (a: string[]) => a[Math.min(a.length - 1, Math.floor(r.next() ** 1.25 * a.length))], raw = r.chance(st.raw * (1.5 - rich)), skin: Skin = raw ? (r.chance(.5) ? 'weave' : 'brick') : rich < .45 ? 'plasterOld' : 'plaster', [wu] = F.back(way[0], way[1])
  const s: Site = { c, F, w: h.w, d: h.d, h: fl, floors: Math.max(1, Math.round(h.floors)), roof, gap, way: clamp(wu, 0, h.w), main: raw ? mix(W, C('#e8d0b0'), .4) : C(bold ? r.pick(BOLD) : pick(st.walls)), trim: C(bold ? '#efe9da' : r.pick(st.trims)), tile: C(r.pick(st.roofs)), skin, rich, style: st, who: nameOf(q.card?.who), job: q.card?.job ?? '', name: q.name ?? '', rides: q.card ? RIDE(q.card.ride) : 'motor', row: hash(q.road + type), spots: [], roofAt: F, roofY: 3 }
  // the yard: from the way in to the door it is paved, the rest is what the neighbourhood walks on
  const tight = gap[0] < 3 && gap[2] + gap[3] < 3, soil = q.use === 'vila' || type === 'vila' ? 'grass' : tight ? 'slab' : st.yard; lay(c, q, soil, soil === 'grass' ? '#c9e08a' : soil === 'slab' ? '#d8d2c4' : st.yardCol, false)
  edges(c, q, dist, r, rich); TYPES[type](s); if (soil !== 'slab' && gap[0] > 2.4) { const [du, dd] = F.back(way[0], way[1]), u = clamp(du, .8, h.w - .8), T = Math.min(gap[0], 2), g = F.sub(0, -fl, 0); k.seen(NEAR | MID, () => k.quad(g, [du - .6, .035, dd - .1], [du + .6, .035, dd - .1], [u + .6, .035, T], [u - .6, .035, T], 'slab', C('#dcd6c8'), [0, 0, .3, dd / 4])) }
  garden(c, q, s, ground, soil); yardSpots(s, q, way); life(c, h.signs, s.spots.length || s.roofY ? { spots: s.spots, roof: s.roofAt, roofY: s.roofY, trim: s.trim } : { spots: [], roof: F, roofY: 3, trim: s.trim }); k.end(); c.leaf.end(); for (const b of s.blocks ?? [s]) far(c, q, b, type); return 1
}
const longSide = (p: P2[]) => { let L = 0, a = 0; p.forEach((q, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - q[0], b[1] - q[1]); if (l > L) { L = l; a = Math.atan2(-(b[1] - q[1]), b[0] - q[0]) } }); return a }
/** Where the path comes into the plot: the gate, or the spot of the edge nearest to the door point in the alley. */
function nearestWay(q: Plot): P2 { if (q.gate) { const a = q.p[q.gate[2]], b = q.p[(q.gate[2] + 1) % q.p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = (q.gate[0] + q.gate[1] / 2) / L; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] } let d = 1e9, o: P2 = q.p[0]; q.p.forEach((a, i) => { const b = q.p[(i + 1) % q.p.length], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((q.door[0] - a[0]) * dx + (q.door[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)), x = a[0] + dx * t, z = a[1] + dz * t, e = Math.hypot(q.door[0] - x, q.door[1] - z); if (e < d) { d = e; o = [x, z] } }); return o }
/** Surface of the yard, and a small slope from the alley up to it so that wheels get in. */
function lay(c: Ctx, q: Plot, s: Skin, col: string, bare: boolean) {
  const k = c.pen; if (!bare || !FIELDS[q.use]) k.seen(NEAR | MID, () => k.area(q.p, q.y, s, C(col), s === 'slab' ? .3 : .16)); const w = nearestWay(q), dx = q.door[0] - w[0], dz = q.door[1] - w[1], L = Math.hypot(dx, dz), y = c.g(q.door[0], q.door[1]), H = q.y - y, W2 = q.gate ? Math.min(3, q.gate[1]) : 1.5; if (L < .15 && Math.abs(H) < .06) return
  const f = Fr.at(w[0], q.y, w[1], L > .15 ? Math.atan2(dx, dz) : 0); if (Math.abs(H) < .75) { const D = Math.min(Math.max(L, .4), clamp(H * 2, .36, 1.1)), e = Math.min(1, Math.max(0, H) * .6); k.quad(f, [-W2 / 2, -H + .035, D], [W2 / 2, -H + .03, D], [W2 / 2, .02, -Math.max(0, e)], [-W2 / 2, .02, -Math.max(0, e)], 'concrete', C('#cfcabc'), [0, 0, W2 / 2, D / 2]); if (H > .1) for (const u of [-W2 / 2, W2 / 2]) k.sheet(f, [u, -H - .1, D], [u, -H - .1, 0], [u, 0, 0], [u, -H + .03, D], 'concrete', CEMENT); c.solid.box(f, [-W2 / 2, W2 / 2, -H, -H, 0, D], FLOOR, 0) } else if (H > 0) stairs(c, f, 0, 0, H, Math.min(1.6, W2))
}
/** Net house of a family that lives from seedlings, on the free side of the yard that is largest; null when there is none. */
function nursery(s: Site): { f: Fr; w: number; d: number } | null {
  const { F, gap, w, d, h } = s, at: { f: Fr; w: number; d: number }[] = [{ f: F.sub(w + .45, -h, 0), w: gap[3] - .9, d }, { f: F.sub(-gap[2] + .45, -h, 0), w: gap[2] - .9, d }, { f: F.sub(0, -h, -d - .8), w, d: gap[1] - 1.3 }]; if (gap[0] > 6.4) { const right = s.way < w / 2, W0 = Math.max(s.way, w - s.way) - 1.1; at.push({ f: F.sub(right ? w - W0 : 0, -h, gap[0] - .6), w: W0, d: gap[0] - 3.6 }) }
  let best = null as (typeof at)[0] | null; for (const a of at) if (a.w > 1.7 && a.d > 1.7 && (!best || a.w * a.d > best.w * best.d)) best = a; if (!best) return null; best.w = Math.min(best.w, 9); best.d = Math.min(best.d, 9); shade(s, best.f, best.w, best.d, -9); return best
}
/** Trees and bushes where the yard has room for them. */
function garden(c: Ctx, q: Plot, s: Site, g: Ground, soil: string) {
  const free = areaOf(q.p) - s.w * s.d; if (free < 26) return; const r = c.r, kinds = s.style.trees, net = q.use === 'bibit' ? nursery(s) : null, inHouse = (x: number, z: number, m: number) => { if (!g.free(x, z, m)) return false; if (!net) return true; const [u, e] = net.f.back(x, z); return u < -m || u > net.w + m || e > m || e < -net.d - m }, room: Ground = { ...g, free: (x, z, m) => inHouse(x, z, m) && !s.c.parks.some((_, i) => i % 3 === 0 && Math.hypot(s.c.parks[i] - x, s.c.parks[i + 1] - z) < 1.4) }
  spread(c, room, clamp(Math.floor(free / 75), 0, 4), 1.5, (x, z) => { const t = r.pick(kinds); if (t === 'pisang') banana(c, x, q.y, z, r.range(1.8, 2.6)); else if (t === 'pinus') tree(c, x, q.y, z, r.range(6, 9), 3.2, 'pine', .95, .25, 6); else if (t === 'bambu') tree(c, x, q.y, z, r.range(4, 6), 3, 'bamboo', 1.05, .3, 5); else if (t === 'bunga') tree(c, x, q.y, z, r.range(3, 4.4), 3, 'bloom', 1.1, .35, 5); else tree(c, x, q.y, z, r.range(3.6, 5.4), 3.4, 'broad', 1, .38, 6) })
  spread(c, room, clamp(Math.floor(free / 16), 1, 7), .45, (x, z) => { const f = Fr.at(x, q.y, z, 0), a = r.range(.5, .95); clump(c, f, 0, -.05, 0, a); if (r.chance(soil === 'grass' ? .7 : .4)) { const col = C(r.pick(FLOWERS)); c.pen.seen(NEAR, () => { for (let i = 0; i < 4; i++) c.pen.lump(f, r.range(-.4, .4) * a, a * r.range(.5, 1.05), r.range(-.4, .4) * a, .07, .08, 'flat', col, 4) }) } })
}
/** Free wall of the house towards the yard, for things that want the sun. */
function yardSpots(s: Site, q: Plot, way: P2) { const { F, gap, w, d, h } = s; if (gap[3] > 1.3) s.spots.push({ f: F.sub(w, -h, -Math.min(2, d * .3), Math.PI / 2), w: Math.min(3.4, d * .5), deep: gap[3], top: 2.2, yard: true }); if (gap[2] > 1.3) s.spots.push({ f: F.sub(0, -h, -Math.min(2, d * .3), -Math.PI / 2), w: Math.min(3.4, d * .5), deep: gap[2], top: 2.2, yard: true }); void q; void way }

/** The house as seen from far away: a painted box and a roof, part of one block for the whole square. */
function far(c: Ctx, q: Plot, s: Site, type: string) {
  const k = c.pen, { F, w, d, h } = s, top = Math.max(2.4, s.roofY), low = /kandang|bibit|pos-ronda/.test(type), eave = s.roof === 'dak' || type === 'ruko' && s.roof === 'dak' ? top : clamp(top - Math.min(w, d) * .5 * s.style.slope, 2.3, top), n = (L: number) => Math.max(1, Math.round(L / 4)) / 4, fl = Math.max(1, Math.round(eave / 3)), lay = (f: Fr, L: number, o: number) => { k.phase = (hash(q.id) % 100) / 100; k.plate(f, 0, L, -h - .4, eave, 0, low ? 'flat' : 'far', low ? C('#8f7f64') : s.main, [o, 0, o + n(L), fl]); k.phase = 0 }
  k.seen(FAR, () => { const o = (hash(q.id) % 4) / 4; lay(F, w, o); if (d > 3) { lay(F.sub(w, 0, 0, Math.PI / 2), d, o + .5); lay(F.sub(w, 0, -d, Math.PI), w, o + .25); lay(F.sub(0, 0, -d, -Math.PI / 2), d, o + .75) } const m: Skin = type === 'bibit' ? 'flat' : s.roof === 'seng' ? 'zinc' : 'tile', col = type === 'bibit' ? C('#3f5a4a') : s.tile, v = .35; if (s.roof === 'dak') { k.level(F, 0, w, -d, 0, eave, 'concrete', C('#b9b4a8')); return }
    const g = s.roof === 'pelana-depan' ? F.sub(w, 0, 0, Math.PI / 2) : F, [a, b] = s.roof === 'pelana-depan' ? [d, w] : [w, d], hip = s.roof === 'limasan' ? Math.min(a, b) * .42 : 0; for (const [e0, e1, f0] of [[-v, a + v, 0], [-v, a + v, 1]] as const) { const y = eave - .2; f0 ? k.quad(g, [e1, y, -b - v], [e0, y, -b - v], [e0 + hip, top, -b / 2], [e1 - hip, top, -b / 2], m, col, [0, 0, a / 3, b / 6]) : k.quad(g, [e0, y, v], [e1, y, v], [e1 - hip, top, -b / 2], [e0 + hip, top, -b / 2], m, col, [0, 0, a / 3, b / 6]) }
    for (const [u, t] of [[a, 1], [0, -1]] as const) { const x = u + v * t, y = eave - .2; hip ? (t > 0 ? k.tri(g, [x, y, v], [x, y, -b - v], [x - hip, top, -b / 2], m, col) : k.tri(g, [x, y, -b - v], [x, y, v], [x + hip, top, -b / 2], m, col)) : t > 0 ? k.tri(g, [u, eave, 0], [u, eave, -b], [u, top, -b / 2], 'plaster', s.main) : k.tri(g, [u, eave, -b], [u, eave, 0], [u, top, -b / 2], 'plaster', s.main) } })
}

/* ================= alleys ================= */
const PAVE: Record<Alley['kind'], [Skin, string]> = { lane: ['slab', '#d8d2c6'], path: ['concrete', '#cfc8b8'], farm: ['concrete', '#c4bdae'], stairs: ['concrete', '#cfc9bc'] }
const NARROW: [Skin, string][] = [['slab', '#d8d2c6'], ['paving', '#e2dacb'], ['concrete', '#cfc8b8']]
/** Surface, covered drain, steps, and a lamp every 25 metres on the side of the drain, so that the way stays clear. */
function alley(c: Ctx, a: Alley, lamps: boolean) {
  const k = c.pen, p = a.p, [s, col] = a.kind === 'lane' && a.w < 2.8 ? NARROW[hash(a.id) % 3] : PAVE[a.kind], tint = mul(C(col), .94 + (hash(a.id) % 7) / 60); let at = 0, next = 9, n = 0; k.start(); for (let i = 0; i < p.length - 1; i++) {
    const A = p[i], B = p[i + 1], L = Math.hypot(B[0] - A[0], B[2] - A[2]); if (L < .02) continue; const f = Fr.wall([A[0], A[2]], [B[0], B[2]], 0), nrm = (q: number) => { const e = p[Math.max(0, q - 1)], g = p[Math.min(p.length - 1, q + 1)], l = Math.hypot(g[0] - e[0], g[2] - e[2]) || 1; return [-(g[2] - e[2]) / l, (g[0] - e[0]) / l] }, [ax, az] = nrm(i), [bx, bz] = nrm(i + 1), side = (o: number, y: number): [P2, P2, number] => [[A[0] + ax * o, A[2] + az * o], [B[0] + bx * o, B[2] + bz * o], y]
    const strip = (o0: number, o1: number, y: number, m: Skin, q: Col, uk: number) => { const [a0, b0] = side(o0, y), [a1, b1] = side(o1, y), O = new Fr(0, 0, 0, 1, 0); k.quad(O, [a1[0], A[1] + y, a1[1]], [b1[0], B[1] + y, b1[1]], [b0[0], B[1] + y, b0[1]], [a0[0], A[1] + y, a0[1]], m, q, [(at * uk) % 1, 0, ((at * uk) % 1) + L * uk, (o1 - o0) * uk]) }, w = a.w / 2, rise = B[1] - A[1]
    if (a.kind === 'stairs' && Math.abs(rise) > .25) { const m = Math.max(1, Math.round(Math.abs(rise) / .17)); for (let q = 0; q < m; q++) { const u0 = (L * q) / m, u1 = (L * (q + 1)) / m, y = A[1] + (rise * (q + (rise > 0 ? 1 : 0))) / m; k.seen(q % 3 ? NEAR : NEAR | MID, () => k.box(f, [u0, u1, y - Math.abs(rise) / m - .06, y, -w, w], 'concrete', tint, ST | (rise > 0 ? SL : SR))) } c.solid.box(f.sub(L / 2, 0, 0, Math.PI / 2), [-w, w, Math.min(A[1], B[1]), B[1], -L / 2, L / 2], FLOOR, A[1]); k.seen(NEAR | MID, () => k.box(f, [0, L, Math.min(A[1], B[1]) - .2, Math.min(A[1], B[1]), -w - .12, -w], 'stone', W, SF | SB | ST)) }
    else { k.seen(NEAR | MID, () => strip(-w, w, .02, s, tint, .3)); c.solid.box(f.sub(L / 2, 0, 0, Math.PI / 2), [-w - (a.got === 'r' ? .3 : 0), w + (a.got === 'l' ? .3 : 0), Math.min(A[1], B[1]) - .2, B[1] + .02, -L / 2 - .15, L / 2 + .15], FLOOR, A[1] + .02) }
    if (a.got) k.seen(NEAR | MID, () => a.got === 'l' ? strip(-w - .3, -w, .03, 'concrete', C('#a9a498'), .6) : strip(w, w + .3, .03, 'concrete', C('#a9a498'), .6))
    while (lamps && a.kind !== 'farm' && next < at + L) { const t = (next - at) / L, o = (a.got === 'l' ? -1 : 1) * (w + .16), x = lerp(A[0], B[0], t) + nrm(i)[0] * o, z = lerp(A[2], B[2], t) + nrm(i)[1] * o, y = lerp(A[1], B[1], t); if (n % 2 === 0) { const g = Fr.at(x, y, z, Math.atan2(-nrm(i)[0] * o, -nrm(i)[1] * o)); k.tube(g, [0, 0, 0], [0, 3.5, 0], .04, .03, 4, 'metal', C('#4a6a5a')); k.tube(g, [0, 3.5, 0], [0, 3.62, .5], .025, .025, 3, 'metal', C('#4a6a5a')); lamp(c, g, 0, 3.62, .5); c.solid.round(x, z, .05, y, y + 3.6, SNAP) } n++; next += 13 } at += L
  } k.end()
}

/* ================= a whole square ================= */
/** Builds a square in small portions: every step is one plot, one field or one alley. */
export function* buildSteps(sq: Square, ground: (x: number, z: number) => number): Generator<void, HouseData> {
  const [ix, iz] = sq.key.split('_').map(Number), cx = (ix + .5) * SIZE, cz = (iz + .5) * SIZE, ys = [...sq.plots.map(p => p.y), ...sq.land.map(l => ground(...middle(l.p))), ...sq.alleys.flatMap(a => a.p.map(q => q[1]))], cy = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : ground(cx, cz)
  const far = Math.max(0, ...sq.plots.flatMap(p => p.p.flatMap(q => [Math.abs(q[0] - cx), Math.abs(q[1] - cz)])), ...(sq.pinggir ?? []).flatMap(r => r.p.flatMap(q => [Math.abs(q[0] - cx) + r.d, Math.abs(q[2] - cz) + r.d]))) + 12, reach = Math.max(REACH, Math.ceil(far / 10) * 10)
  const pen = new Pen(cx, cy, cz, false, reach), leaf = new Pen(cx, cy, cz, true, reach), words = new Pen(cx, cy, cz, false, reach), signs = new Signs(words, pen), c: Ctx = { pen, leaf, signs, solid: new Solids(), lamps: [], glow: [], doors: [], parks: [], mobil: [], smokes: [], sits: [], g: ground, r: new Rng(hash(sq.key)), unknown: new Set(), crowded: 0 }, kept: string[] = []; let homes = 0; words.start()
  const own = !sq.things.some(t => /lampu/.test(t.k)); for (const a of sq.alleys) { alley(c, a, own); yield }
  for (const p of sq.plots) { homes += plot(c, p, sq.district, kept, sq.alleys); yield }
  // a square full of fields may not cost more than one full of houses
  const want = sq.land.reduce((s, l) => s + areaOf(l.p) * (COST[l.use] ?? .1), 0), room = Math.max(9000, 62000 - homes * 420), thick = want > room ? Math.sqrt(room / want) : 1
  for (const [i, l] of sq.land.entries()) { const m = middle(l.p); c.r = new Rng(hash(sq.key + i)); if (!FIELDS[l.use]) { c.unknown.add('lahan: ' + l.use); continue } FIELDS[l.use](c, { p: l.p, H: (x, z) => ground(x, z) + .1, level: false, row: l.row ?? longSide(l.p), thick, seed: hash(sq.key + '|' + i), district: sq.district, way: undefined, free: (x, z) => !sq.plots.some(p => Math.abs(p.p[0][0] - x) < 60 && Math.abs(p.p[0][1] - z) < 60 && inPoly(p.p, x, z)), name: '' }); void m; yield }
  pen.start(); leaf.start(); let n = 0; for (const t of sq.things) { c.r = new Rng(hash(`${t.k}|${t.x.toFixed(1)}|${t.z.toFixed(1)}`)); drawThing(c, t, floorAt(sq, t.x, t.z, ground)); if (++n % 12 === 0) { pen.end(); leaf.end(); yield; pen.start(); leaf.start() } } pen.end(); leaf.end(); for (const r of sq.pinggir ?? []) { const m = mulaiLampu(c); pinggir(c, r); gantungLampu(c, m, ground); yield } words.end()
  const tamu = kunjungan(c, sq, ground, nearestWay); yield; const solidM = pack(pen); yield; const leafM = pack(leaf), wordM = pack(words), tr = (i: number) => Math.round((pen.lists[i].n + leaf.lists[i].n + words.lists[i].n) / 3)
  return { key: sq.key, x: cx, y: cy, z: cz, reach, solid: solidM, leaf: leafM, signs: wordM, boards: signs.list, sheet: signs.height, blocks: c.solid.data, flat: c.solid.flat, lamps: Float32Array.from(c.lamps), glow: Float32Array.from(c.glow), doors: Float32Array.from(c.doors), parks: Float32Array.from(c.parks), mobil: Float32Array.from(c.mobil), smokes: Float32Array.from(c.smokes), sits: Float32Array.from(c.sits), tamu, tris: [tr(0), tr(1), tr(2), tr(3)], homes, unknown: [...c.unknown], crowded: c.crowded, kept }
}
const floorAt = (sq: Square, x: number, z: number, g: (x: number, z: number) => number) => { for (const p of sq.plots) if (Math.abs(p.p[0][0] - x) < 60 && Math.abs(p.p[0][1] - z) < 60 && inPoly(p.p, x, z)) return p.y; return g(x, z) }
export function buildSquare(sq: Square, ground: (x: number, z: number) => number): HouseData { const g = buildSteps(sq, ground); for (;;) { const s = g.next(); if (s.done) return s.value } }
/** Heights on a regular net, so that they can travel to a worker. */
export type Net = { x0: number; z0: number; step: number; n: number; h: Float32Array }
export const netHeight = (g: Net) => (x: number, z: number) => { const u = clamp((x - g.x0) / g.step, 0, g.n - 1.001), v = clamp((z - g.z0) / g.step, 0, g.n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * g.n + i; return lerp(lerp(g.h[o], g.h[o + 1], a), lerp(g.h[o + g.n], g.h[o + g.n + 1], a), b) }
/** Reads the land into such a net around one square. */
export function netOf(key: string, h: (x: number, z: number) => number, step = 2.5, pad = 30): Net { const [ix, iz] = key.split('_').map(Number), n = Math.round((SIZE + pad * 2) / step) + 1, g: Net = { x0: ix * SIZE - pad, z0: iz * SIZE - pad, step, n, h: new Float32Array(n * n) }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.h[j * n + i] = h(g.x0 + i * step, g.z0 + j * step); return g }
export { edgeGap, REACH, SB, SF, SL, SR, SU, solid, tank, FINE }
