import * as THREE from 'three'
import type { Shell } from '../vehicles'
import { P2, V3, v3 } from '../util'
/* ------------------------------------------------------------------ *
 *  TOOLS FOR MOTORBIKE BODIES: rounded solids, bent pipes, mudguards, *
 *  wheels, mirrors, number plates. Everything that comes out is       *
 *  closed, or its open ends are hidden inside something else.         *
 * ------------------------------------------------------------------ */
const { sin, cos, PI, abs, hypot, sign, max } = Math
export const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), W = (s: string) => new THREE.Color(s)
/** Colours that many of them share. */
export const HITAM = W('#1d1e20'), PLASTIK = W('#292b2d'), KARET = W('#151617'), ABU = W('#55585b'), MESIN = W('#6d7173'), BESI = W('#8f9396'), KROM = W('#c9cdcf'), KACA = W('#b7c4ca'), LAMPU = W('#f3f6f5'), AMBER = W('#ee8f22'), MERAH = W('#d02a20'), PUTIH = W('#f1f1ec')
/** One colour, or one for every ring and every side of it (-1 and the last ring are the two ends). */
export type Warna = THREE.Color | ((j: number, i: number) => THREE.Color)
export class Pandai {
  constructor(readonly b: Shell) {}
  /** Rings of points joined into a closed solid. Which way they run does not matter. */
  tutup(R: V3[][], w: Warna, deg = 45, ujung = true) {
    const b = this.b, n = R[0].length, q: [V3, V3, V3, V3, number, number][] = [], t: [V3, V3, V3, number][] = [], o = R[0][0], e = v3(), f = v3(), g = v3(), at = typeof w === 'function' ? w : () => w; let vol = 0
    const add = (a: V3, c: V3, d: V3) => { vol += e.subVectors(a, o).dot(f.subVectors(c, o).cross(g.subVectors(d, o))) }
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; q.push([R[j][i], R[j][k], R[j + 1][k], R[j + 1][i], j, i]); add(R[j][i], R[j][k], R[j + 1][k]); add(R[j][i], R[j + 1][k], R[j + 1][i]) }
    for (const [r, s, j] of [[R[0], -1, -1], [R[R.length - 1], 1, R.length - 1]] as const) for (let i = 1; i < n - 1; i++) { const a = [r[0], r[s > 0 ? i : i + 1], r[s > 0 ? i + 1 : i]] as const; if (ujung) t.push([...a, j]); add(...a) }
    b.part(deg); for (const [a, c, d, h, j, i] of q) vol >= 0 ? b.quad(a, c, d, h, 'trim', at(j, i)) : b.quad(a, h, d, c, 'trim', at(j, i)); for (const [a, c, d, j] of t) vol >= 0 ? b.tri(a, c, d, 'trim', at(j, 0)) : b.tri(a, d, c, 'trim', at(j, 0)); return this
  }
  /** Rounded rings along the middle of the bike: [y, z, half width, half thickness, tilt], tilt 0 stands across the road, PI / 2 lies flat. `sq` 2 is an ellipse, higher is boxier. */
  jalur(p: number[][], w: Warna, n = 12, sq = 2.4, deg = 48) { return this.tutup(p.map(([y, z, a, t, k = 0]) => this.b.ring(v3(0, y, z), X, v3(0, cos(k), sin(k)), a, t, n, sq)), w, deg) }
  /** The same with a middle of its own: [x, y, z, rx, ry], rings stand across the road. */
  sisi(p: number[][], w: Warna, n = 12, sq = 2.4, deg = 48) { return this.tutup(p.map(([x, y, z, a, t]) => this.b.ring(v3(x, y, z), X, Y, a, t, n, sq)), w, deg) }
  /** Drawn from half an outline, [across, up] from the middle of the top to the middle of the bottom, repeated along z: [z, y, half width, half height]. Sharp lines in the outline stay sharp. */
  profil(half: P2[], p: number[][], w: Warna, deg = 34) { const L = [...half, ...half.slice(1, -1).reverse().map(([a, c]): P2 => [-a, c])]; return this.tutup(p.map(([z, y, a, t, m = 0]) => L.map(([u, v]) => v3(u * a, y + v * t, z + v * t * m))), w, deg) }
  /** A place on a body made by `tumpuk` or `profil`: `u` counts the corners of the half outline from its middle, `v` the levels, both may lie in between. */
  static kulit(half: P2[], p: number[][], tegak: boolean) { return (u: number, v: number) => { const e = u < 0 ? -1 : 1, U = Math.min(abs(u), half.length - 1.001), i = Math.floor(U), j = Math.min(max(0, Math.floor(v)), p.length - 2), f = v - j, a = half[i][0] + (half[i + 1][0] - half[i][0]) * (U - i), c = half[i][1] + (half[i + 1][1] - half[i][1]) * (U - i), q = p[j].map((x, k) => x + ((p[j + 1][k] ?? 0) - x) * f), m = q[4] ?? 0; return tegak ? v3(e * a * q[2], q[0] + c * m, q[1] + c * q[3]) : v3(e * a * q[2], q[1] + c * q[3], q[0] + c * q[3] * m) } }
  /** Something flat that follows such a body, on both sides: a lamp, a stripe, a grille. Corners [u, v] in a ring of four, `naik` metres above the skin. */
  tempel(P: (u: number, v: number) => V3, o: P2[], naik: number, w: THREE.Color, n = 2, m = 1, sisi: readonly number[] = [1, -1]) {
    for (const s of sisi) { const mid = P(s * (o[0][0] + o[2][0]) / 2, (o[0][1] + o[2][1]) / 2), at = (a: number, c: number) => { const L = (i: number) => (o[0][i] * (1 - a) + o[1][i] * a) * (1 - c) + (o[3][i] * (1 - a) + o[2][i] * a) * c, u = L(0), v = L(1), p = P(s * u, v), d = v3().subVectors(P(s * (u + .02), v), P(s * (u - .02), v)).cross(v3().subVectors(P(s * u, v + .02), P(s * u, v - .02))); if (d.dot(v3(p.x, p.y - mid.y, p.z - (mid.z > 0 ? mid.z - .4 : mid.z + .4))) < 0) d.negate(); return [p, d.normalize()] as const }
      const G = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => at(i / n, j / m))), T = G.map(r => r.map(([p, d]) => p.clone().addScaledVector(d, naik))), B = G.map(r => r.map(([p, d]) => p.clone().addScaledVector(d, -.006))), e1 = v3().subVectors(T[n][0], T[0][0]).cross(v3().subVectors(T[0][m], T[0][0])), ok = e1.dot(G[0][0][1]) > 0, q = (a: V3, c: V3, d: V3, h: V3) => (ok ? this.b.quad(a, c, d, h, 'trim', w) : this.b.quad(a, h, d, c, 'trim', w)); this.b.part(30)
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) q(T[i][j], T[i + 1][j], T[i + 1][j + 1], T[i][j + 1]); for (let i = 0; i < n; i++) { q(B[i][0], B[i + 1][0], T[i + 1][0], T[i][0]); q(T[i][m], T[i + 1][m], B[i + 1][m], B[i][m]) } for (let j = 0; j < m; j++) { q(B[0][j + 1], B[0][j], T[0][j], T[0][j + 1]); q(B[n][j], B[n][j + 1], T[n][j + 1], T[n][j]) } }
    return this
  }
  /** Lying outlines on top of each other, [across, ahead] from the middle of the front to the middle of the back: [y, z, half width, half depth, how much higher the front is]. */
  tumpuk(half: P2[], p: number[][], w: Warna, deg = 34) { const L = [...half, ...half.slice(1, -1).reverse().map(([a, c]): P2 => [-a, c])]; return this.tutup(p.map(([y, z, a, t, m = 0]) => L.map(([u, v]) => v3(u * a, y + v * m, z + v * t))), w, deg) }
  /** A sheet or a lid: outline [z, y] drawn out along x from x0 to x1, the edge at x1 broken by `bevel`. */
  lempeng(o: P2[], x0: number, x1: number, w: Warna, bevel = .008, deg = 30) { const cz = o.reduce((s, q) => s + q[0], 0) / o.length, cy = o.reduce((s, q) => s + q[1], 0) / o.length, d = sign(x1 - x0) * Math.min(bevel, abs(x1 - x0) * .8), at = (x: number, e: number) => o.map(([z, y]) => { const l = hypot(z - cz, y - cy) || 1, k = max(0, 1 - e / l); return v3(x, cy + (y - cy) * k, cz + (z - cz) * k) }); return this.tutup(bevel ? [at(x0, 0), at(x1 - d, 0), at(x1, bevel * 1.3)] : [at(x0, 0), at(x1, 0)], w, deg) }
  /** A pipe through points [x, y, z, radius], round every corner. `pipih` presses it flat sideways. */
  pipa(p: number[][], w: Warna, n = 7, deg = 55, pipih = 1) {
    const P = p.map(([x, y, z]) => v3(x, y, z)), D = P.map((_, i) => v3().subVectors(P[Math.min(P.length - 1, i + 1)], P[max(0, i - 1)]).normalize()); let u = abs(D[0].y) > .9 ? v3(0, 0, 1) : v3(0, 1, 0)
    return this.tutup(P.map((c, i) => { u = u.clone().addScaledVector(D[i], -u.dot(D[i])).normalize(); return this.b.ring(c, v3().crossVectors(u, D[i]), u, p[i][3] * pipih, p[i][3], n) }), w, deg, p[0][3] > .0125 || p[p.length - 1][3] > .0125 /* nobody sees the end of a thin one */)
  }
  /** The same pipe on both sides. */
  duaPipa(p: number[][], w: Warna, n = 6, deg = 55, pipih = 1) { for (const s of [1, -1]) this.pipa(p.map(([x, y, z, r]) => [x * s, y, z, r]), w, n, deg, pipih); return this }
  /** A bent sheet over a wheel: middle, radius, from and to (degrees, 0 is straight up, more is ahead), then [half width, thickness] along the way. */
  spakbor(y: number, z: number, r: number, a0: number, a1: number, p: P2[], w: Warna, n = 8, sq = 2.2) { const m = p.length - 1; return this.tutup(p.map(([hw, t], i) => { const a = ((a0 + ((a1 - a0) * i) / m) * PI) / 180, up = v3(0, cos(a), sin(a)); return this.b.ring(v3(0, y, z).addScaledVector(up, r + t), X, up, hw, t, n, sq) }), w, 50) }
  kotak(x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.Color, taper = 1, miring = 0) { this.b.part(25); this.b.block(v3(x, y, z), X, v3(0, cos(miring), sin(miring)), w, h, d, 'trim', c, taper); return this }
  /** A round lamp, button or lid that bulges out along n. */
  bulat(c: V3, n: V3, r: number, h: number, w: THREE.Color, k = 10) { this.b.part(50); this.b.lens(c, n, r, h, 'trim', w, k); return this }
  /** Mirror: stalk from a to the head, head [half width, half height], glass towards the rider. */
  spion(a: V3, c: V3, w: number, h: number, k: THREE.Color, sq = 2.6, n = 7, turn = 0) {
    const b = this.b, u = v3(cos(turn), sin(turn), 0), v = v3(-sin(turn), cos(turn), 0); b.part(40); b.tube(a, c.clone().add(v3(0, -h * .7, .004)), .0065, .0055, 'trim', k, 4); this.tutup([[.02, .55], [.006, .98], [-.012, .94]].map(([d, t]) => b.ring(v3(c.x, c.y, c.z + d), u, v, w * t, h * t, n, sq)), k, 60); const g = b.ring(v3(c.x, c.y, c.z - .0135), u, v, w * .8, h * .78, n, sq); b.part(20); for (let i = 1; i < n - 1; i++) b.tri(g[0], g[i + 1], g[i], 'trim', KACA); return this
  }
  /** Number plate with its marks, facing back (or ahead). */
  plat(y: number, z: number, miring = 0, depan = false, w = .2, h = .1) { const b = this.b, r = v3(depan ? 1 : -1, 0, 0), u = v3(0, cos(miring), sin(miring)), n = v3().crossVectors(r, u); b.part(20); b.block(v3(0, y, z), r, u, w, h, .01, 'trim', PUTIH); b.part(20); for (const [x, y0, p, q] of [[-.066, .1, .015, .42], [-.03, .1, .015, .42], [-.006, .1, .015, .42], [.018, .1, .015, .42], [.042, .1, .015, .42], [.072, .1, .015, .42], [0, -.33, .05, .12]]) { const e = (i: number, j: number) => v3(0, y, z).addScaledVector(r, x + (i * p) / 2).addScaledVector(u, h * y0 + (j * h * q) / 2).addScaledVector(n, .0065); b.quad(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), 'trim', HITAM) } return this }
}
/* ---------------- wheels, middle at 0, both sides seen ---------------- */
/** A ring turned round the axle: profile [x, r] all the way round, one colour for every step of it. */
function putar(b: Shell, p: [number, number, THREE.Color][], n: number, deg = 50, tahu = 0) {
  b.part(deg); const at = (x: number, r: number, i: number) => { const a = (i / n) * PI * 2, q = tahu && r > p[0][1] * .98 ? r * (i % 2 ? 1 - tahu : 1) : r; return v3(x, cos(a) * q, sin(a) * q) }
  for (let j = 0; j < p.length; j++) { const [x0, r0, c] = p[j], [x1, r1] = p[(j + 1) % p.length]; for (let i = 0; i < n; i++) b.quad(at(x0, r0, i), at(x1, r1, i), at(x1, r1, i + 1), at(x0, r0, i + 1), 'trim', c) }
}
/** A closed disc or hub from its outline [x, r], left to right. */
function piring(b: Shell, p: [number, number, THREE.Color][], n: number, deg = 40) {
  b.part(deg); const at = (x: number, r: number, i: number) => { const a = (i / n) * PI * 2; return v3(x, cos(a) * r, sin(a) * r) }
  for (let j = 0; j < p.length - 1; j++) for (let i = 0; i < n; i++) b.quad(at(p[j][0], p[j][1], i), at(p[j + 1][0], p[j + 1][1], i), at(p[j + 1][0], p[j + 1][1], i + 1), at(p[j][0], p[j][1], i + 1), 'trim', p[j][2])
  for (let i = 1; i < n - 1; i++) { const a = p[0], c = p[p.length - 1]; b.tri(at(a[0], a[1], 0), at(a[0], a[1], i), at(a[0], a[1], i + 1), 'trim', a[2]); b.tri(at(c[0], c[1], 0), at(c[0], c[1], i + 1), at(c[0], c[1], i), 'trim', p[p.length - 2][2]) }
}
export type Velg = { /** spokes: how many, and how wide at the hub and at the rim */ jari: number; lebar?: [number, number]; /** each one splits in two towards the rim */ cabang?: number; /** radius of the rim as a share of the wheel */ rim?: number; warna?: THREE.Color; bibir?: THREE.Color; /** brake disc on the left, share of the wheel */ cakram?: number; /** drum in the hub, share of the wheel */ tromol?: number; /** knobs: how deep, share of the wheel */ tahu?: number; /** white ring on the tyre */ putih?: boolean; n?: number }
const BAN = W('#18191a'), BAN2 = W('#202122')
/** Tyre with a rim in it. From left to right over the top, then back through the inside. */
function ban(b: Shell, R: number, w: number, o: Velg) { const h = w / 2, r = R * (o.rim ?? .7), c = o.bibir ?? o.warna ?? KROM, S = o.putih ? PUTIH : BAN2; putar(b, [[h * .62, R, BAN2], [h, R * .93, S], [h * .9, r + R * .07, c], [h * .66, r - R * .05, c], [-h * .66, r - R * .05, c], [-h * .9, r + R * .07, S], [-h, R * .93, BAN], [-h * .62, R, BAN]], o.n ?? 16, 50, o.tahu) }
/** Cast wheel: broad spokes, straight or forked. */
export function velgPalang(b: Shell, R: number, w: number, o: Velg) {
  ban(b, R, w, o); const c = o.warna ?? KROM, r1 = R * (o.rim ?? .7) - R * .04, r0 = R * .1, [a, e] = o.lebar ?? [.2, .13], S = w * .17; const bar = (t0: number, t1: number, w0: number, w1: number, from = r0) => { const p = v3(0, cos(t0) * from, sin(t0) * from), q = v3(0, cos(t1) * r1, sin(t1) * r1), u = v3().subVectors(q, p).normalize(), s = v3().crossVectors(X, u), E = ([[p, w0, S], [q, w1, S * .8]] as [V3, number, number][]).map(([m, k, d]) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([y, x]) => m.clone().addScaledVector(s, (y * k * R) / 2).addScaledVector(X, x * d))); b.part(20); for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; b.quad(E[0][j], E[0][k], E[1][k], E[1][j], 'trim', c) } }
  for (let i = 0; i < o.jari; i++) { const t = (i / o.jari) * PI * 2; if (o.cabang) for (const s of [1, -1]) bar(t + s * .06, t + s * o.cabang, a, e); else bar(t, t, a, e) }
  piring(b, [[w * .3, R * .1, c], [w * .26, R * .17, ABU], [-w * .26, R * .17, c], [-w * .3, R * .1, c]], 8); if (o.cakram) piring(b, [[w * .42, R * o.cakram, BESI], [w * .35, R * o.cakram, BESI]], 12, 20)
}
/** Wire spokes, crossing from hub to rim. */
export function velgJari(b: Shell, R: number, w: number, o: Velg) {
  ban(b, R, w, o); const c = o.warna ?? KROM, r1 = R * (o.rim ?? .8) - R * .05, r0 = R * .15, d = R * .0125; for (let i = 0; i < o.jari; i++) { const t = (i / o.jari) * PI * 2, s = i % 2 ? 1 : -1, x = (i % 4 < 2 ? 1 : -1) * w * .3, k = t + s * .42, p = v3(x, cos(k) * r0, sin(k) * r0), q = v3(x * .15, cos(t) * r1, sin(t) * r1), u = v3().subVectors(q, p).normalize(), y = v3().crossVectors(X, u).normalize(), z = v3().crossVectors(u, y), P = [0, 2.1, 4.2].map(a => v3().addScaledVector(y, cos(a) * d).addScaledVector(z, sin(a) * d)); b.part(70); for (let j = 0; j < 3; j++) { const e = (j + 1) % 3; b.quad(p.clone().add(P[j]), p.clone().add(P[e]), q.clone().add(P[e]), q.clone().add(P[j]), 'trim', c) } }
  const T = R * (o.tromol ?? .17); piring(b, [[w * .42, T * .55, BESI], [w * .36, T, MESIN], [-w * .1, T, BESI], [-w * .16, R * .13, BESI], [-w * .42, R * .13, BESI]], 10); if (o.cakram) piring(b, [[w * .5, R * o.cakram, BESI], [w * .42, R * o.cakram, BESI]], 12, 20)
}
/** Pressed steel wheel: a dish with a cap, nuts and holes. */
export function velgPlat(b: Shell, R: number, w: number, o: Velg) {
  ban(b, R, w, o); const c = o.warna ?? KROM, r = R * (o.rim ?? .62) - R * .03, h = w / 2, D = c.clone().multiplyScalar(.45); piring(b, [[h * .6, R * .15, KROM], [h * .22, R * .24, c], [h * .3, r, c], [-h * .3, r, c], [-h * .22, R * .24, KROM], [-h * .6, R * .15, KROM]], 12)
  b.part(20); for (const s of [1, -1]) for (let i = 0; i < o.jari; i++) { const a = ((i + .5) / o.jari) * PI * 2, P = Array.from({ length: 6 }, (_, k) => { const e = (k / 6) * PI * 2; return v3(s * (h * .27 + .002), cos(a) * R * .41 + cos(e) * R * .055, sin(a) * R * .41 + sin(e) * R * .055) }); for (let k = 1; k < 5; k++) s > 0 ? b.tri(P[0], P[k], P[k + 1], 'trim', D) : b.tri(P[0], P[k + 1], P[k], 'trim', D) }
}
/** How far a colour is from a multiple of another one: for the check that nothing is taken for paint by mistake. */
export const serupa = (a: THREE.Color, k: THREE.Color) => { const q = a.r / k.r; return q > .3 && abs(a.g / k.g - q) < .02 && abs(a.b / k.b - q) < .02 }
