import type { Plot, Square } from './square.ts'
import { type Ctx, EVER, FINE, type P2, W, alas, atap, body, both, bx, clamp, clump, garis, inPoly, kaca, lamp, lantai, part, pic, stage, tree, tulis } from './patokan-junrejo-alat.ts'
import { ALL, C, NEAR, SIDES, mul } from './pen.ts'
import type { Ground } from './fields.ts'
/* ------------------------------------------------------------------ *
 *  THE HALLS BEHIND THE LONG GREEN FENCE on Jalan Koperasi. The map   *
 *  has the fence (strips "pagar", jenis barak) with a kampung right   *
 *  behind it. `bangsal` clears the first metres of that kampung and   *
 *  cuts the ground into plots with one hall each, between the alleys. *
 *  It works on the squares as they are read (worker.ts), so ground,   *
 *  walls, trees and people all know the same plan.                    *
 * ------------------------------------------------------------------ */
/** Which squares are asked for it, how deep the ground of the halls is, how wide one of them. */
export const KOMPLEKS = ['17_9', '18_9', '18_8']
const DALAM = 35, LEBAR = 15
type Fence = { key: string; a: P2; r: P2; L: number; /** direction away from the road, at both ends */ n0: P2; n1: P2 }
const unit = (x: number, z: number): P2 => { const l = Math.hypot(x, z) || 1; return [x / l, z / l] }
/** The square with the halls in it. `all`: every square of KOMPLEKS as it was read. */
export function bangsal(sq: Square, all: Square[], h: (x: number, z: number) => number): Square {
  const F: Fence[] = all.flatMap(s => (s.pinggir ?? []).filter(q => q.k === 'pagar' && q.o?.jenis === 'barak').map(q => { const a = q.p[0], b = q.p[q.p.length - 1], r = unit(b[0] - a[0], b[2] - a[2]), n: P2 = [r[1], -r[0]]; return { key: s.key, a: [a[0], a[2]] as P2, r, L: Math.hypot(b[0] - a[0], b[2] - a[2]), n0: n, n1: n } }))
  // where two strips meet they share the line between them, so that no plot covers another one in a bend
  for (const f of F) for (const g of F) if (f !== g && Math.hypot(f.a[0] + f.r[0] * f.L - g.a[0], f.a[1] + f.r[1] * f.L - g.a[1]) < 6) { const n = unit(f.n1[0] + g.n0[0], f.n1[1] + g.n0[1]); f.n1 = n; g.n0 = n }
  const at = (f: Fence, u: number, d: number): P2 => { const t = clamp(u / f.L), n = unit(f.n0[0] + (f.n1[0] - f.n0[0]) * t, f.n0[1] + (f.n1[1] - f.n0[1]) * t); return [f.a[0] + f.r[0] * u + n[0] * d, f.a[1] + f.r[1] * u + n[1] * d] }
  const back = (f: Fence, x: number, z: number): P2 => { let u = (x - f.a[0]) * f.r[0] + (z - f.a[1]) * f.r[1], d = 0; for (let i = 0; i < 3; i++) { const p = at(f, u, 0), q = at(f, u, 1), nx = q[0] - p[0], nz = q[1] - p[1]; d = (x - p[0]) * nx + (z - p[1]) * nz; u += (x - p[0] - nx * d) * f.r[0] + (z - p[1] - nz * d) * f.r[1] } return [u, d] }
  const slots: { key: string; p: P2[]; n: number; w: number; gang: string }[] = []; let n = 0
  for (const f of F) {
    // how far back it is free, metre by metre: alleys stay, and so does the prayer house
    const deep = new Float32Array(Math.ceil(f.L)).fill(DALAM), stop = (x: number, z: number, m: number) => { const [u, d] = back(f, x, z); if (d < -1 || d > DALAM + m) return; for (let i = Math.max(0, Math.floor(u - m)); i < Math.min(deep.length, u + m); i++) deep[i] = Math.min(deep[i], Math.max(0, d - m)) }
    for (const s of all) { for (const a of s.alleys) for (let i = 1; i < a.p.length; i++) { const [A, B] = [a.p[i - 1], a.p[i]], l = Math.hypot(B[0] - A[0], B[2] - A[2]), m = Math.max(1, Math.ceil(l / .8)); for (let e = 0; e <= m; e++) stop(A[0] + (B[0] - A[0]) * e / m, A[2] + (B[2] - A[2]) * e / m, a.w / 2 + .7) } for (const q of s.plots) if (q.use === 'khusus' && q.what !== 'pos-ronda') for (let i = 0; i < q.p.length; i++) { const A = q.p[i], B = q.p[(i + 1) % q.p.length]; for (let e = 0; e < 1; e += .1) stop(A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e, .4) } }
    for (let i = 0; i < deep.length;) { if (deep[i] < 7) { i++; continue } let e = i; while (e < deep.length && deep[e] >= 7) e++; const u0 = i + (i ? .2 : 0), u1 = e === deep.length ? f.L : e - .2, m = Math.max(1, Math.round((u1 - u0) / LEBAR)); for (let q = 0; q < m && u1 - u0 > 3; q++) { const a = u0 + (u1 - u0) * q / m, b = u0 + (u1 - u0) * (q + 1) / m; let D = DALAM; for (let g = Math.floor(a); g < Math.min(deep.length, b); g++) D = Math.min(D, deep[g]); slots.push({ key: f.key, p: [at(f, a, .5), at(f, b, .5), at(f, b, D), at(f, a, D)], n: ++n, w: b - a, gang: (q || !i ? '' : ' kiri') + (q < m - 1 || e === deep.length ? '' : ' kanan') }) } i = e }
  }
  const mine = slots.filter(s => s.key === sq.key), hit = (p: P2[]) => slots.some(s => p.some(q => inPoly(s.p, q[0], q[1])) || s.p.some(q => inPoly(p, q[0], q[1])) || (() => { const c = s.p.reduce((o, q) => [o[0] + q[0] / 4, o[1] + q[1] / 4], [0, 0]); return inPoly(p, c[0], c[1]) || p.some((a, i) => { const b = p[(i + 1) % p.length]; for (let e = .15; e < 1; e += .15) if (inPoly(s.p, a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e)) return true; return false }) })())
  const rows: Plot[] = mine.map(s => { const m: P2 = [(s.p[0][0] + s.p[1][0]) / 2, (s.p[0][1] + s.p[1][1]) / 2], g = s.p.map(q => h(q[0], q[1])), front = (g[0] + g[1]) / 2, y = Math.min((g[0] + g[1] + g[2] + g[3]) / 4, front + .6); return { id: 'bangsal-' + s.n, use: 'khusus', p: s.p, y, door: m, road: 'hatta', what: 'landmark', name: `Bangsal Koperasi ${s.n}${s.gang}` } })
  return { ...sq, plots: [...sq.plots.filter(q => !hit(q.p)), ...rows], land: sq.land.filter(q => !hit(q.p)), things: sq.things.filter(t => !slots.some(s => inPoly(s.p, t.x, t.z))) }
}

const HIJAU = C('#cfe0bd'), TUA = C('#3f6b45')
/** One plot: a long low hall with its end to the road, everything around it swept, painted white and parallel. Every fifth one stays open: the place where they stand in rows. */
export const bangsalKoperasi = (c: Ctx, g: Ground) => {
  const s = stage(c, g), { F } = s, k = c.pen, L = s.w / 2, no = +(/(\d+)/.exec(g.name)?.[1] ?? 1), open = no % 6 === 4 && s.w > 11, w = clamp(s.w - 5, 5, 8.6), d = Math.min(s.d - 9, 22), y = 3.1
  part(c, () => { alas(c, g, 'grass', no % 2 ? '#a9cc72' : '#b1d27a')
    // the far edge: a green wall, and behind it the kampung lives on
    bx(c, F, [-L, L, -.4, 2.3, -s.d + .05, -s.d + .25], 'plaster', HIJAU, SIDES, EVER); pic(c, F, [-L, L, 2.3, 2.42, -s.d, -s.d + .3], 'flat', TUA)
    for (const [re, t] of [[/kiri/, -1], [/kanan/, 1]] as const) if (re.test(g.name)) { bx(c, F, [t * (L - .12) - .06, t * (L - .12) + .06, -.3, 1.5, -s.d + .3, -.6], 'plaster', HIJAU, SIDES); pic(c, F, [t * (L - .12) - .09, t * (L - .12) + .09, 1.5, 1.6, -s.d + .3, -.6], 'flat', TUA) }
    for (let i = 0; i < Math.floor(s.w / 1.5); i++) k.seen(NEAR, () => k.box(F, [-L + .5 + i * 1.5, -L + .9 + i * 1.5, 0, .22, -3.1, -2.8], 'flat', W, SIDES)) })
  if (open || d < 6 || s.w < 7) { part(c, () => { lantai(c, F, -L + 1, L - 1, -s.d + 1.5, -4, .03, 'ground', '#dc9c72', .2); for (let i = 1; i < 5; i++) garis(c, F, -L + 1.5, L - 1.5, -4 - (s.d - 6) * i / 5, -3.85 - (s.d - 6) * i / 5); if (open) { bx(c, F, [-.9, .9, -.1, .5, -s.d * .5 - .9, -s.d * .5 + .9], 'concrete', W, SIDES, EVER); k.seen(EVER, () => k.post(F, 0, .5, 9.5, -s.d * .5, .07, .04, 5, 'metal', W)); c.solid.round(F.x(0, -s.d * .5), F.z(0, -s.d * .5), .1, F.oy, F.oy + 9) } const [x, z] = F.xz(L * .6, -s.d + 3); if (s.w > 6) tree(c, x, s.y, z, 7, 5.4, 'broad', 1, .4, 8) }); return }
  part(c, () => {
    const q = F.sub(-w / 2, .35, -6.2); body(c, q, w, d, y, { col: HIJAU, foot: [.9, TUA], base: .7 }); atap(c, q, w, d, y, { kind: 'pelana-depan', slope: .5, over: 1, col: '#5f8f5f', skin: 'zinc', gable: HIJAU, trim: TUA })
    for (const [f, l] of [[q.sub(w, 0, 0, Math.PI / 2), d], [q.sub(0, 0, -d, -Math.PI / 2), d]] as const) kaca(c, f, .6, l - .6, Math.max(2, Math.round(l / 2.6)), 1.05, 1.25, 1.15, { frame: W })
    // the end that looks at the road: a door in the middle, a small roof over it, two steps, the number
    both(c, () => { k.plate(q, w / 2 - .75, w / 2 + .75, 0, 2.15, .03, 'wood', mul(TUA, 1.5), [0, 0, 2, 1.4]); for (const u of [w * .17, w * .83]) { k.plate(q, u - .62, u + .62, .97, 2.23, .025, 'flat', W); k.plate(q, u - .54, u + .54, 1.05, 2.15, .04, 'glassLit', W, [0, 0, 1, 1]) } k.box(q, [w / 2 - 1.4, w / 2 + 1.4, 2.5, 2.6, 0, 1.3], 'zinc', C('#5f8f5f'), ALL) }); bx(c, q, [w / 2 - 1.1, w / 2 + 1.1, -.7, -.16, 0, .9], 'concrete', C('#d8d2c2'), SIDES)
    tulis(c, q, w / 2 - 1.3, w / 2 + 1.3, y + .1, y + .75, .06, 'BANGSAL ' + no, '#3f6b45', '#fffbe6', no % 3 ? '' : 'YANG RAPI SEBELAH SANA', 'cetak'); lamp(c, q, w / 2, 2.45, .7)
    lantai(c, F, -.9, .9, -5.4, -.5, .035, 'concrete', '#cfcabc', .3); lantai(c, F, -w / 2 - 1.1, w / 2 + 1.1, -6.9 - d, -5.4, .025, 'ground', '#d9a27c', .2)
    // pots, all to the right of the door
    k.seen(NEAR, () => { for (let i = 0; i < 4; i++) { const u = 1.3 + i * .75; if (u > L - .5) break; k.post(F, u, 0, .38, -5, .17, .24, 6, 'flat', W); clump(c, F, u, .3, -5, .5, 'broad') } })
    if (no % 2) k.seen(FINE, () => { for (let i = 0; i < 6; i++) k.box(F, [-L + .4, -L + .5, .4 + i * .24, .5 + i * .24, -6 - i * .02, -5.98 + d * -.4], 'flat', C(['#7f8f5a', '#f4f1e6'][i % 2]), SIDES) }) // the rack where boots dry
  })
  if (no % 3 === 1) part(c, () => { const [x, z] = F.xz(L - 1.2, -s.d + 3.5); tree(c, x, s.y, z, 8, 5.6, 'broad', 1, .4, 8) })
}
export const BANGSAL: [RegExp, typeof bangsalKoperasi][] = [[/^bangsal koperasi/i, bangsalKoperasi]]
