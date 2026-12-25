import * as THREE from 'three'
import type { Tukang } from '../dinas-bodi'
import type { Shell, Spec } from '../vehicles'
import { P2, V3, clamp, lerp, v3 } from '../util'
/* ------------------------------------------------------------------ *
 *  BODIES OF THE VEHICLES THAT WORK: one builder for everything with  *
 *  the driver over the front wheels, from the load car to the coach.  *
 *  The skin is one grid from the sill to the shoulder and one from    *
 *  there to the roof, so there is no crack anywhere. What each cell   *
 *  is made of (paint, lamp, grille, glass) the vehicle says itself.   *
 *  cabin.ts and smash.ts find doors and windows by `gaps`, `win` and  *
 *  `g` of the Spec: `lean` below is the same rule as in there.        *
 * ------------------------------------------------------------------ */
type Part = 'paint' | 'trim' | 'glass' | 'head' | 'tail'
export type Sel = { m: Part; c: THREE.Color; d?: number; k?: THREE.Color } | null
export const C = (s: string) => new THREE.Color(s), W = C('#fff'), DARK = C('#17181a'), BLACK = C('#0d0d0f'), PLASTIC = C('#2a2c2e'), SEAL = C('#141517'), CHROME = C('#c4c8cb'), AMBER = C('#ee8f22'), RED = C('#c8201b'), LAMP = C('#878d91')
export const PAINT: Sel = { m: 'paint', c: W }, sel = (c: THREE.Color, d = 0, m: Part = 'trim', k = BLACK): Sel => ({ m, c, d, k })
export const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1)
const { sin, cos, abs, min, max, PI } = Math
/** Where a cell of the lower body lies: F nose, C its corner, S side, R corner at the back, B back. `x`, `z`: its middle, `j`: which height line is under it. */
export type Petak = { t: Kol['t']; x: number; z: number; j: number; sd: 1 | -1; /** inside a wheel arch */ arch: boolean; /** share of the nose or the tail, 0 to 1; or the turn of the corner */ f: number }
export type Potong = {
  /** height lines from the sill to the shoulder: [y, side out (+) or in (-), nose set back, tail set in] */ garis: [number, number, number, number?][]
  /** columns across the nose and the tail, as shares of the flat part; 0 and 1 are always there */ depan: number[]; belakang?: number[]
  /** roundness of the corners, across and along: nose at the shoulder and below, nose at the roof, tail below, tail at the roof */ sudut: [P2, P2, P2, P2]
  /** how much of the flat part of the windscreen and the rear window is glass; 0 = no rear window; above 1 the windscreen goes round the corner, 2 = all of it */ kaca: [number, number]
  /** more columns on the side (z) */ sisi?: number[]; /** lowest line that is not pushed up by a wheel arch */ atasRoda: number
  /** what a cell is; undefined = paint */ petak(q: Petak): Sel | undefined; /** a hole in the left side: from z to z */ lubang?: P2
  /** colour of the strip between body and windscreen */ cowl?: THREE.Color; /** height of the dome of the roof */ kubah?: number
  /** heights between shoulder and roof, as shares: rubber, glass, middle, glass, rubber, the band above */ tinggiKaca?: [number, number, number, number, number]
}
type Kol = { t: 'F' | 'C' | 'S' | 'R' | 'B'; f: number; z: number; gap?: boolean; seg?: 'glass' | 'seal' | 'pillar' | 'paint' }
export type Badan = ReturnType<typeof badan>
export function badan(b: Shell, s: Spec, o: Potong) {
  const h = s.L / 2, hw = s.W / 2, AR = s.R + .065, [b0, b1, r0, r1] = s.g, xr = hw * s.roof, G = o.garis, J = G.length - 1, bed = !!s.bed, bowB = bed ? .01 : .045
  const [[rc, rl], [rcT, rlT], [rb, rlb], [rbT, rlbT]] = o.sudut, garis = (y: number, i: 1 | 2 | 3) => { let j = 0; while (j < J - 1 && y > G[j + 1][0]) j++; const a = G[j], e = G[j + 1]; return lerp(a[i] ?? 0, e[i] ?? 0, clamp((y - a[0]) / (e[0] - a[0]))) }
  const zB = bed ? b0 - .015 : -h /* the back wall */, zEnd = bed ? b0 : -(h - .045 - s.rlb), len = b1 - zEnd, kuat = (q: number) => max(1, min(3.4, (.8 * len) / max(.01, abs(q)))), la = r1 - .02 - b1, le = r0 + (bed ? .03 : .07) - zEnd
  /** where a post that stands at z on the shoulder ends at the roof */ const lean = (z: number) => { const t = clamp((b1 - z) / len); return z + la * (1 - t) ** kuat(la) + le * t ** kuat(le) }
  const lebar = (y: number) => hw + garis(y, 1), yr = (z: number) => s.H - .062 - .035 * abs((z - (r0 + r1) / 2) / ((r1 - r0) / 2)) ** 2.4
  const low = (z: number) => { for (const c of bed ? [s.zf] : [s.zf, s.zr]) { const d = abs(z - c) / AR; if (d < 1) return s.sill + (s.R + AR - s.sill) * Math.sqrt(1 - d * d) } return s.sill }
  /** a point of the lower body */
  const bawah = (c: Kol, y: number) => { const x = lebar(y), m = garis(y, 2), e = garis(y, 3); switch (c.t) { case 'F': return v3((x - rc) * c.f, y, h - s.bow * c.f ** 2 - m); case 'C': return v3(x - rc + rc * sin(c.f), y, h - s.bow - rl + rl * cos(c.f) - m); case 'S': return v3(x, y, c.z); case 'R': return v3(x - rb + rb * cos(c.f), y, zB + bowB + rlb - rlb * sin(c.f) + e); default: return v3((x - rb) * c.f, y, zB + bowB * c.f ** 2 + e) } }
  /** the same column at the edge of the roof */
  const puncak = (c: Kol) => { const zf = r1 - .02, zr = r0 + (bed ? .03 : .07); const p = c.t === 'F' ? v3((xr - rcT) * c.f, 0, zf + rlT + s.bow * .8 * (1 - c.f ** 2)) : c.t === 'C' ? v3(xr - rcT + rcT * sin(c.f), 0, zf + rlT * cos(c.f)) : c.t === 'S' ? v3(xr, 0, lean(c.z)) : c.t === 'R' ? v3(xr - rbT + rbT * cos(c.f), 0, zr - rlbT * sin(c.f)) : v3((xr - rbT) * c.f, 0, zr - rlbT - bowB * .5 * (1 - c.f ** 2)); p.y = yr(p.z); return p }
  const arah = (c: Kol) => c.t === 'F' ? Z.clone() : c.t === 'C' ? v3(sin(c.f), 0, cos(c.f)) : c.t === 'S' ? X.clone() : c.t === 'R' ? v3(cos(c.f), 0, -sin(c.f)) : v3(0, 0, -1)
  const K = (t: Kol['t'], f: number, z = 0, more: Partial<Kol> = {}): Kol => ({ t, f, z, ...more }), A = (n: number, t: 'C' | 'R') => Array.from({ length: n }, (_, i) => K(t, ((i + (t === 'C' ? 1 : 0)) / n) * PI / 2))
  // ---- lower body
  const must: Kol[] = [...s.gaps.flatMap(z => [K('S', 0, z + .006, { gap: true }), K('S', 0, z - .006)]), ...(o.sisi ?? []).map(z => K('S', 0, z)), ...(o.lubang ?? []).map(z => K('S', 0, z))], side = [...must]
  for (const c of bed ? [s.zf] : [s.zf, s.zr]) for (let i = 0; i <= 8; i++) { const z = c + AR * cos((i / 8) * PI); if ((i % 8 === 0 && !must.some(m => abs(m.z - z) < .012)) || !must.some(m => abs(m.z - z) < .045)) side.push(K('S', 0, z)) } side.sort((p, q) => q.z - p.z)
  const cols: Kol[] = [...new Set([0, ...o.depan, 1])].map(f => K('F', f)); cols.push(...A(3, 'C'), ...side, ...A(3, 'R'), ...[...new Set([1, ...(o.belakang ?? []), 0])].map(f => K('B', f)))
  const wall = cols.map(c => { const lo = c.t === 'S' ? low(c.z) : s.sill, yA = G[o.atasRoda][0]; return G.map(([y], j) => bawah(c, j < o.atasRoda && lo > s.sill ? lo + ((y - s.sill) * (yA - lo)) / (yA - s.sill) : y)) })
  const kulit = (k: number, j: number, sd: 1 | -1): Sel => {
    const c = cols[k], e = cols[k + 1], p = wall[k][j], q = wall[k + 1][j], z = (p.z + q.z) / 2, x = (p.x + q.x) / 2, t = c.t === 'F' && e.t === 'C' ? 'C' : c.t === 'C' && e.t === 'S' ? 'S' : c.t === 'S' && e.t === 'R' ? 'S' : c.t === 'R' && e.t === 'B' ? 'R' : c.t
    if (c.gap && j > 0) return sel(BLACK); if (o.lubang && sd > 0 && t === 'S' && j > 0 && z < o.lubang[0] && z > o.lubang[1]) return null
    const r = o.petak({ t, x, z, j, sd, arch: t === 'S' && low(z) > s.sill + .01, f: t === 'C' || t === 'R' ? (t === 'C' && c.t === 'F' ? 0 : c.f) : (c.f + e.f) / 2 }); return r === undefined ? PAINT : r
  }
  const xi = hw - .37, lantai = cols.map((c, k) => { const q = wall[k][0], x = min(xi, q.x * .72), a = c.t === 'S' ? low(c.z) : s.sill; return [v3(0, s.sill, q.z), v3(x, s.sill, q.z), v3(x, a, q.z), q] })
  // ---- from the shoulder to the roof
  const [gd, gb] = o.kaca, up: Kol[] = [K('F', 0, 0, { seg: 'glass' }), K('F', min(1, gd) * .5, 0, { seg: 'glass' }), ...(gd > 1 ? [K('F', 1, 0, { seg: 'glass' }), ...[.5, 1, 1.09].map(q => K('C', min(PI / 2 - .1, (gd - 1) * PI / 2 * q), 0, { seg: q < 1 ? 'glass' : q > 1 ? 'paint' : 'seal' })), K('C', PI / 2, 0, { seg: 'paint' })] : [K('F', gd, 0, { seg: 'seal' }), K('F', gd + .022, 0, { seg: 'paint' }), ...(gd < .97 ? [K('F', 1, 0, { seg: 'paint' })] : []), ...A(3, 'C').map(c => ({ ...c, seg: 'paint' as const }))])]
  for (const [i, [a, e]] of s.win.entries()) up.push(K('S', 0, a + .014, { seg: 'seal' }), K('S', 0, a, { seg: 'glass' }), K('S', 0, e, { seg: 'seal' }), K('S', 0, e - .014, { seg: i < s.win.length - 1 ? 'pillar' : 'paint' }))
  up.push(...A(3, 'R').map(c => ({ ...c, seg: 'paint' as const })), K('B', 1, 0, { seg: 'paint' })); if (gb) up.push(K('B', gb + .02, 0, { seg: 'seal' }), K('B', gb, 0, { seg: 'glass' }), K('B', gb * .5, 0, { seg: 'glass' }), K('B', 0, 0, { seg: 'glass' })); else up.push(K('B', .5, 0, { seg: 'paint' }), K('B', 0, 0, { seg: 'paint' }))
  const V = [0, ...(o.tinggiKaca ?? [.045, .085, .5, .885, .925]), 1], dasar = up.map(c => { const p = bawah(c, s.belt); p.y += .012; return p }), ujung = up.map(puncak), titik = (i: number, v: number) => dasar[i].clone().lerp(ujung[i], v).addScaledVector(arah(up[i]), .02 * sin(PI * v)), atas = up.map((c, i) => V.map(v => { const p = titik(i, v); if (p.x < 1e-6) p.x = 0; return p }))
  const buka = (k: number, sd: number) => !!o.lubang && sd > 0 && up[k].t === 'S' && up[k + 1].t === 'S' && up[k].z <= o.lubang[0] + 1e-6 && up[k + 1].z >= o.lubang[1] - 1e-6
  const jendela = (k: number, j: number, sd: number): Sel => { if (buka(k, sd) && j < 5) return null; const g = up[k].seg; if (g === 'paint' || j === 5) return PAINT; if (g === 'pillar') return s.pillar === 'black' ? sel(SEAL) : PAINT; return g === 'seal' || j === 0 || j === 4 ? sel(SEAL) : j < 1 ? PAINT : sel(W, .013, 'glass', SEAL) }
  // ---- roof: edge, gutter, then a gentle dome
  const zm = (r0 + r1) / 2, hl = (r1 - r0) / 2 + .05, tinggi = o.kubah ?? .032, atap = atas.map(q => { const t = q[6], f = (d: number, y: number) => v3(t.x * (1 - d / xr), t.y + y, zm + (t.z - zm) * (1 - d / hl)), e = f(.11, .042), xe = xr - .11, ze = atas[0][6].z - zm, dome = (g: number) => { const x = e.x * g; return v3(x, e.y + tinggi * (1 - clamp(x / xe) ** 2) * (1 - clamp(abs(e.z - zm) / (ze * (1 - .11 / hl))) ** 4), e.z) }; return [t, f(.035, .026), dome(1), dome(.5), dome(0)] })
  const half = (sd: 1 | -1) => {
    b.part(38); b.sheet(wall, (k, j) => kulit(k, j, sd)); b.sheet(atas, (k, j) => jendela(k, j, sd))
    b.zip(wall.map(c => c[J]), atas.map(c => c[0]), (q, t) => { if (o.lubang && sd > 0 && t.every(p => p.x > hw * .8 && p.z < o.lubang![0] + 1e-4 && p.z > o.lubang![1] - 1e-4)) return null; if (q.z > b1 - .005 && (gd > 1 ? q.z > b1 + rl * .55 : abs(q.x) < (hw - rc) * gd + .02)) return sel(o.cowl ?? DARK); const kaca = q.z < zB + .06 ? gb > 0 && abs(q.x) < hw * gb : s.win.some(([a, e]) => q.z < a + .02 && q.z > e - .02); return kaca ? sel(SEAL) : PAINT })
    b.part(38); b.sheet(atap, () => PAINT); b.part(30); b.sheet(lantai, (k, j) => sel(j === 0 || low((lantai[k][0].z + lantai[k + 1][0].z) / 2) <= s.sill ? C('#1a1b1d') : BLACK))
  }
  for (const sd of [1, -1] as const) { const f = b.f.length; half(sd); if (sd < 0) b.mirror(f) }
  return {
    /** the nose at this place, `d` in front of it */ muka: (x: number, y: number, d = 0) => { const X0 = lebar(y) - rc, q = abs(x) <= X0 ? h - s.bow * (x / X0) ** 2 : h - s.bow - rl + rl * Math.sqrt(max(0, 1 - ((abs(x) - X0) / rc) ** 2)); return v3(x, y, q - garis(y, 2) + d) },
    /** on the windscreen: share of the width, share of the height */ layar: (f: number, v: number, d = 0) => { const c = K('F', abs(f)), p = bawah(c, s.belt); p.y += .012; p.lerp(puncak(c), v); p.z += .02 * sin(PI * v) + d; if (f < 0) p.x = -p.x; return p },
    /** on the side above the shoulder, at a post that stands at z */ tiang: (z: number, v: number, d = 0) => { const c = K('S', 0, z), p = bawah(c, s.belt); p.y += .012; p.lerp(puncak(c), v); p.x += .02 * sin(PI * v) + d; return p },
    lebar, lean, yr, xr, wall, cols, atas, up, AR, low, /** the edge of the opening, for `rongga` */ tepi: () => { const L = o.lubang!, k0 = cols.findIndex(c => c.t === 'S' && c.z === L[0]), k1 = cols.findIndex(c => c.t === 'S' && c.z === L[1]), i0 = up.findIndex(c => c.t === 'S' && c.z <= L[0] + 1e-6), i1 = up.length - 1 - [...up].reverse().findIndex(c => c.t === 'S' && c.z >= L[1] - 1e-6); return { k0, k1, i0, i1 } },
  }
}

/* ---------------- parts that every one of them has ---------------- */
/** A band round the nose, bent like the nose: a bumper, a strip. From the middle to the side as far back as z1. */
export function bemper(b: Shell, B: Badan, y0: number, y1: number, d: number, z1: number, c: THREE.Color, m: Part = 'trim', bulat = .02) {
  const C0 = B.cols.filter(q => q.t === 'F' || q.t === 'C'), P: { p: V3; n: V3 }[] = C0.map(q => ({ p: B.wall[B.cols.indexOf(q)][1].clone().setY(0), n: q.t === 'F' ? v3(0, 0, 1) : v3(sin(q.f), 0, cos(q.f)) }))
  const e = P[P.length - 1]; if (z1 < e.p.z - .02) P.push({ p: v3(e.p.x, 0, z1), n: X.clone() })
  const isi = () => { const R = P.map(({ p, n }) => { const q = (y: number, o: number) => p.clone().addScaledVector(n, o).setY(y); return [q(y0, -.05), q(y0, d - bulat), q(y0 + bulat, d), q(y1 - bulat, d), q(y1, d - bulat), q(y1, -.05)] }); b.part(35); b.loft(R.map(r => [...r].reverse()), m, c) }
  isi(); const g = b.f.length; isi(); b.mirror(g)
}
/** A lamp with four corners that bulges a little: c its middle, n where it looks. */
export function lampuKotak(b: Shell, c: V3, n: V3, w: number, h: number, d: number, m: Part, col: THREE.Color, sq = 5, k = 12) {
  const q = n.clone().normalize(), x = v3().crossVectors(Y, q).normalize(), y = v3().crossVectors(q, x); b.part(48); b.loft([[-1.4, 1], [.25, 1], [1, .84]].map(([t, e]) => b.ring(c.clone().addScaledVector(q, d * t), x, y, (w / 2) * e, (h / 2) * (e < 1 ? .8 : 1), k, sq)), m, col)
}
/** Our own made-up marks, not real numbers. Vehicles that carry people or goods for money have a yellow plate. */
export function plat(b: Shell, x: number, y: number, z: number, ke: 1 | -1, warna = '#f0f0ec') {
  const r = X.clone().multiplyScalar(ke); b.part(20); b.block(v3(x, y, z), r, Y, .4, .13, .03, 'trim', C(warna)); for (const [u, w] of [[-.16, .03], [-.1, .026], [-.055, .026], [-.01, .026], [.035, .026], [.1, .03], [.145, .03]]) { b.part(20); b.block(v3(x + u * ke, y + .012, z + ke * .015), r, Y, w, .06, .008, 'trim', DARK) }
}
export const KUNING = '#e2ae22'
/** Mirrors on a stalk, both sides: a tall box for whoever cannot see behind the load. Further out than the body, or smash.ts would not find them. */
export function spion(b: Shell, s: Spec, B: Badan, z: number, y: number, w: number, h: number, jauh = .1) {
  for (const e of [1, -1]) {
    const x = s.W / 2 + jauh, a = B.tiang(z, .02); a.x -= .02; const top = B.tiang(z, .32); top.x -= .02; const ct = v3(e * (x + w * .42), y, z + .05); for (const p of [a, top]) { p.x *= e; b.part(40); b.tube(p, v3(e * (x + .01), clamp(p.y, y - h * .4, y + h * .4), z + .06), .011, .01, 'trim', DARK, 5) }
    b.part(55); b.loft([[-.03, .92, .95], [-.015, 1, 1], [.02, .94, .96], [.045, .6, .7]].map(([d, i, j]) => b.ring(ct.clone().addScaledVector(Z, d), X, Y, (w / 2) * i, (h / 2) * j, 8, 4)), 'trim', DARK); b.part(20); b.loft([-.035, -.0295].map(d => b.ring(ct.clone().addScaledVector(Z, d), X, Y, w * .41, h * .43, 8, 4)), 'trim', C('#b9c6cc'))
  }
}
/** Wipers that lie on the windscreen: from share to share of the width. */
export function wiper(b: Shell, B: Badan, L: P2[]) { for (const [x0, x1] of L) { b.part(40); b.tube(B.layar(x0, .0, .012), B.layar(lerp(x0, x1, .55), .1, .02), .011, .008, 'trim', DARK, 4); b.part(40); b.tube(B.layar(lerp(x0, x1, .1), .13, .018), B.layar(x1, .22, .018), .009, .009, 'trim', BLACK, 4) } }
/** Handles just behind each door gap, both sides. */
export function gagang(b: Shell, B: Badan, L: [z: number, y: number][], c = DARK) { for (const [z, y] of L) for (const e of [1, -1]) { b.part(30); b.block(v3(e * (B.lebar(y) + .01), y, z), v3(0, 0, -e), Y, .15, .028, .03, 'trim', c, .85) } }

/* ---------------- what is under and behind a cab ---------------- */
/** Two rails, the axle, springs, a tank and a flap behind each back wheel: one sees all of it under a load floor. */
export function sasis(t: Tukang, s: Spec, z0: number, y: number, o: { x?: number; h?: number; ganda?: boolean; ban?: boolean } = {}) {
  const x = o.x ?? .38, h = o.h ?? .12, z1 = -s.L / 2 + .06, w = s.W / 2 - .135, g = '#1f2123', k = '#2c2e30'
  t.pair(x - .035, x + .035, y - h, y, z1, z0, g); for (const z of [(z1 + s.zr) / 2, s.zr + .55]) t.box(-x, x, y - h * .8, y - h * .2, z - .03, z + .03, g)
  t.bar(v3(-w, s.R, s.zr), v3(w, s.R, s.zr), .05, k, 7); t.ball(0, s.R, s.zr, .15, .14, k, 8); for (const e of [-1, 1]) { t.bar(v3(e * x, y - h * .6, s.zr + .52), v3(e * x, s.R + .06, s.zr), .022, k, 4); t.bar(v3(e * x, s.R + .06, s.zr), v3(e * x, y - h * .6, s.zr - .5), .022, k, 4) }
  t.box(x + .06, x + .3, y - h - .2, y - .02, s.zr + s.R + .3, s.zr + s.R + .78, '#3a3d40'); t.bar(v3(x + .18, y - h - .05, s.zr + s.R + .78), v3(x + .18, y - h - .05, s.zr + s.R + .82), .035, '#17181a', 7) /* tank */; t.box(-x - .28, -x - .06, y - h - .14, y - .04, s.zr + s.R + .34, s.zr + s.R + .64, '#17181a') // battery
  t.bar(v3(-x + .12, s.R + .02, z0), v3(-x + .1, s.R - .0, s.zr + .55), .028, '#6d7072', 6); t.bar(v3(-x + .1, s.R, s.zr + .55), v3(-x + .1, s.R + .02, s.zr + .15), .05, '#7c7f81', 7)
  if (o.ban !== false) t.bar(v3(0, y - h - .1, z1 + .42), v3(0, y - h + .02, z1 + .42), s.R * .94, '#1b1b1c', 14) // spare wheel, lying flat
}
/** A steel wheel with a small rim, holes and a hub that sticks out: what vehicles that work stand on. `besar`: with nuts, for lorries. */
export function rodaBesi(b: Shell, R: number, w: number, besar = false, cat = '#a2a6a8') {
  const n = 14, h = w / 2, P = (x: number, r: number) => Array.from({ length: n }, (_, i) => { const t = (i / n) * PI * 2; return v3(x, cos(t) * r, sin(t) * r) }), S = (a: V3[], c: V3[], col: THREE.Color) => { for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(a[i], a[k], c[k], c[i], 'trim', col) } }, cap = (r: V3[], col: THREE.Color, s = 1) => { for (let i = 1; i < n - 1; i++) s > 0 ? b.tri(r[0], r[i], r[i + 1], 'trim', col) : b.tri(r[0], r[i + 1], r[i], 'trim', col) }
  const T = C('#161617'), M = C(cat), G = C(cat).multiplyScalar(.62), r = besar ? .56 : .6; b.part(50); S(P(-h * .8, R), P(h * .8, R), C('#1b1b1c')); const F = P(h, R * .91), B0 = P(-h, R * .91); S(P(h * .8, R), F, T); S(B0, P(-h * .8, R), T); cap(B0, C('#242527'), -1)
  const a = P(h * .97, R * (r + .06)), c = P(h * 1.0, R * r), d = P(h * (besar ? .35 : .55), R * (r - .05)), e = P(h * (besar ? .5 : .78), R * .3), f = P(h * (besar ? 1.12 : .82), R * .19); S(F, a, T); S(a, c, M); S(c, d, G); S(d, e, M); S(e, f, M); cap(f, C(besar ? '#5c6063' : '#c4c8cb'))
  for (let i = 0; i < 6; i++) { const t = (i / 6) * PI * 2 + .2, q = (r - .05 + .3) / 2, x = h * (besar ? .43 : .68), u = v3(0, cos(t), sin(t)); b.part(20); b.block(v3(x, u.y * R * q, u.z * R * q), v3(0, -u.z, u.y), u, R * .12, R * .11, .008, 'trim', C('#141516')) }
}
