import * as THREE from 'three'
import type { Shell, Spec } from '../vehicles'
import type { Lampu } from './jenis'
import { P2, V3, clamp, lerp, smooth, v3 } from '../util'
/* ------------------------------------------------------------------ *
 *  COACHWORK for the cars of the people. The same bones as the common *
 *  builder in vehicles.ts (doors, glass, posts and roof stand where   *
 *  cabin.ts, smash.ts and dents.ts look for them), but every car says *
 *  itself how its nose, tail, flanks, roof and arches run, and lamps, *
 *  grilles and stripes may have any outline: they are laid on as      *
 *  plates that follow the sheet. The left half is built, then         *
 *  mirrored; what there is only one of comes after that.              *
 * ------------------------------------------------------------------ */
type Bagian = 'paint' | 'trim' | 'glass' | 'head' | 'tail'
type Sel = { m: Bagian; c: THREE.Color; d?: number; k?: THREE.Color } | null
/** Where a plate lies: u is metres from the middle of the nose or tail round the corner, or z on the flank. */
export type Sisi = 'muka' | 'sisi' | 'pantat'
export type Rupa = {
  /** the nose from the side: [height, metres behind its foremost point], from below */ muka: P2[]
  /** the tail, the same */ pantat: P2[]
  /** the flank from the front: [share of the height from sill to shoulder, metres in from W/2] */ sisi: P2[]
  /** lines along the body, as that share, 0 to 1; more lines, rounder sheet */ baris: number[]
  /** where the front is cut lengthwise, metres from the middle */ belah?: number[]
  /** how late the bonnet begins to fall, 1 is straight; its crown; a raised middle [half width, height]; how far in its shut line is */ kap?: number; lengkung?: number; tonjol?: P2; tutup?: number
  /** the windscreen: how far the middle stands forward at the foot and at the roof */ busurKaca?: P2
  /** roof: how much lower it is in front and at the back, and how late it starts to fall */ atap?: [number, number, number]; /** its edge: metres in, metres up */ tepi?: P2; /** and how much higher the middle is */ kubah?: number
  /** lower edge of the side glass, [z, share of the height up to the roof] */ kaca?: P2[]; /** upper edge, share */ atas?: number; /** bulge of the side glass */ cembung?: number
  /** wheel arches: 2 round, more is squarer; how far their lip stands out, and how wide that swelling is */ busur?: number; bibir?: number; lebarBibir?: number
  /** how many lines from below are black plastic */ plastik?: number; /** the strip under the side windows */ garis?: string
  /** half width of the tail gate, 0 for none */ gerbang?: number; /** pillars between the side windows, front to back: which ones are painted */ tiangCat?: boolean[]
  /** how sharp an edge in the sheet has to be to show, degrees */ lipat?: number
}
const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), C = (s: string) => new THREE.Color(s), PUTIH = C('#fff'), GELAP = C('#17181a'), HITAM = C('#0d0d0f'), KROM = C('#c4c8cb'), KARET = C('#141517'), PLASTIK = C('#2a2c2e'), CAT: Sel = { m: 'paint', c: PUTIH }
const sel = (c: THREE.Color, d = 0, m: Bagian = 'trim', k = HITAM): Sel => ({ m, c, d, k })
/** Reads a bent line at x. */
const baca = (p: P2[], x: number) => { if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1] }
const luas = (p: P2[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1] } return a / 2 }
/** What of a convex outline lies in a convex one; both turn left. */
function potong(p: P2[], q: P2[]) {
  let o = p; for (let i = 0; i < q.length && o.length; i++) { const a = q[i], b = q[(i + 1) % q.length], sisi = (r: P2) => (b[0] - a[0]) * (r[1] - a[1]) - (b[1] - a[1]) * (r[0] - a[0]), n: P2[] = []; for (let k = 0; k < o.length; k++) { const c = o[k], d = o[(k + 1) % o.length], s = sisi(c), t = sisi(d); if (s >= -1e-9) n.push(c); if ((s > 1e-9 && t < -1e-9) || (s < -1e-9 && t > 1e-9)) { const f = s / (s - t); n.push([lerp(c[0], d[0], f), lerp(c[1], d[1], f)]) } } o = n } return o
}
/** Corners taken off, `n` points each. */
export function bulat(p: P2[], r: number, n = 2): P2[] { return p.flatMap((c, i): P2[] => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], da = Math.hypot(a[0] - c[0], a[1] - c[1]), db = Math.hypot(b[0] - c[0], b[1] - c[1]), e = Math.min(r, da * .45, db * .45), A: P2 = [c[0] + (a[0] - c[0]) * e / da, c[1] + (a[1] - c[1]) * e / da], B: P2 = [c[0] + (b[0] - c[0]) * e / db, c[1] + (b[1] - c[1]) * e / db]; return Array.from({ length: n }, (_, k): P2 => { const t = k / (n - 1), u = 1 - t; return [A[0] * u * u + 2 * c[0] * u * t + B[0] * t * t, A[1] * u * u + 2 * c[1] * u * t + B[1] * t * t] }) }) }
export const bundar = (u: number, y: number, r: number, n = 10, ry = r): P2[] => Array.from({ length: n }, (_, i): P2 => { const t = ((i + .5) / n) * Math.PI * 2; return [u + Math.cos(t) * r, y + Math.sin(t) * ry] })
/** The same outline, larger or smaller around its middle. */
export const besar = (p: P2[], k: number, ky = k): P2[] => { const x = p.reduce((a, q) => a + q[0], 0) / p.length, y = p.reduce((a, q) => a + q[1], 0) / p.length; return p.map(([a, b]): P2 => [x + (a - x) * k, y + (b - y) * ky]) }

type Kolom = { x: number; z: number; nx: number; nz: number; celah?: boolean; zona: 'F' | 'S' | 'B' }
type Tiang = { b: V3; t: V3; n: P2; isi: 'glass' | 'seal' | 'pillar' | 'paint' }
export class Badan {
  h: number; hw: number; AR: number; cols: Kolom[] = []; wall: V3[][]; private nor: V3[][]; private len: number[] = [0]; private K: number; /** width between the shoulders and between the roof edges, half */ xs: number; xr: number; private from: number
  private belakang: V3[] = []; /** the edge of the roof on the left, front to back */ private tepiAtap: V3[] = []; private kacaDepan: (x: number, v: number) => V3
  constructor(public b: Shell, public s: Spec, public r: Rupa) {
    const h = this.h = s.L / 2, hw = this.hw = s.W / 2, AR = this.AR = s.R + .065, [, b1, r0, r1] = s.g, cols = this.cols; this.from = b.f.length
    // ---- plan outline of half the body, from the middle of the nose round the side to the middle of the tail
    const xc = hw - s.rc, zc = h - s.bow - s.rl, xb = hw - s.rcb, bowB = .045, zb = -(h - bowB - s.rlb), gate = r.gerbang ?? xb - .03
    for (const x of [0, ...(r.belah ?? [xc * .33, xc * .66]), xc]) { const g = (2 * s.bow * x) / (xc * xc), q = Math.hypot(g, 1); cols.push({ x, z: h - s.bow * (x / xc) ** 2, nx: g / q, nz: 1 / q, zona: 'F' }) }
    for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2, q = Math.hypot(Math.sin(a) / s.rc, Math.cos(a) / s.rl); cols.push({ x: xc + s.rc * Math.sin(a), z: zc + s.rl * Math.cos(a), nx: Math.sin(a) / s.rc / q, nz: i === 4 ? 0 : Math.cos(a) / s.rl / q, zona: i === 4 ? 'S' : 'F' }) }
    const must: { z: number; celah?: boolean }[] = [{ z: b1 }, ...s.gaps.flatMap(z => [{ z: z + .006, celah: true }, { z: z - .006 }])], side = [...must], wide = r.lebarBibir ?? .2
    for (const c of [s.zf, s.zr]) { for (let i = 0; i <= 8; i++) { const z = c + AR * Math.cos((i / 8) * Math.PI); if (i % 8 === 0 || !must.some(m => Math.abs(m.z - z) < .045)) side.push({ z }) } if ((r.bibir ?? 0) > .02) for (const e of [-1, 1]) { const z = c + e * AR * (1 + wide * .8); if (z < zc - .05 && z > zb + .05 && !must.some(m => Math.abs(m.z - z) < .05)) side.push({ z }) } }
    side.sort((p, q) => q.z - p.z); for (const q of side) if (q.z < zc - .004 && q.z > zb + .004) cols.push({ x: hw, z: q.z, nx: 1, nz: 0, celah: q.celah, zona: 'S' })
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI / 2, q = Math.hypot(Math.cos(a) / s.rcb, Math.sin(a) / s.rlb); cols.push({ x: xb + s.rcb * Math.cos(a), z: zb - s.rlb * Math.sin(a), nx: Math.cos(a) / s.rcb / q, nz: -Math.sin(a) / s.rlb / q, zona: 'B' }) }
    const XB = [xb, ...(gate ? [gate, gate - .012] : []), .24, 0]; XB.forEach((x, i) => cols.push({ x, z: -h + bowB * (x / xb) ** 2, nx: (2 * bowB * x) / (xb * xb), nz: -1, celah: !!gate && i === 1, zona: 'B' }))
    const K = this.K = cols.length - 1, kA = cols.findIndex(c => c.zona === 'S' && Math.abs(c.z - b1) < 1e-9); for (let k = 1; k <= K; k++) this.len.push(this.len[k - 1] + Math.hypot(cols[k].x - cols[k - 1].x, cols[k].z - cols[k - 1].z))
    // ---- heights: lines from the sill to the shoulder; over the wheels the lower ones squeeze above the arch
    const M = r.baris.length - 1, p = r.busur ?? 2, low = (z: number) => { for (const c of [s.zf, s.zr]) { const d = Math.abs(z - c) / AR; if (d < 1) return s.sill + (s.R + AR - s.sill) * Math.pow(1 - Math.pow(d, p), 1 / p) } return s.sill }
    const top = (z: number) => { if (z > b1) return lerp(s.belt, s.hood, Math.pow(clamp((z - b1) / (h - b1)), r.kap ?? 1.35)); const t = clamp((b1 - z) / (b1 - zb)); return lerp(s.belt, s.tail, t * t) } // behind the windscreen as in cabin.ts, always
    const J = Math.min(M - 1, r.baris.findIndex(f => s.sill + f * (Math.min(s.belt, s.hood) - s.sill) > s.R + AR + .035)), lip = r.bibir ?? .014
    const wall = this.wall = cols.map(c => { const t = top(c.z), lo = c.zona === 'S' ? low(c.z) : s.sill, at = (f: number) => s.sill + f * (t - s.sill); return r.baris.map((f, j) => {
      const q = at(f), y = j < J && lo > s.sill ? lo + ((q - s.sill) * (at(r.baris[J]) - lo)) / (at(r.baris[J]) - s.sill) : q; let o = -baca(r.sisi, f) /* by line, not by height: over the arch the creases rise with the lines */
      if (c.zona === 'S') for (const e of [s.zf, s.zr]) { const dz = Math.abs(c.z - e), dy = Math.max(0, y - s.R), R = Math.pow(Math.pow(dz, p) + Math.pow(dy, p), 1 / p) / AR; if (R < 1 + wide && (y > s.sill + .01 || dz < AR)) o = Math.max(o, lerp(o, lip, smooth(1 + wide, 1.02, R))) }
      const e = o * c.nx * c.nx - (c.nz > 0 ? baca(r.muka, y) : baca(r.pantat, y)) * c.nz * c.nz; return v3(c.x < 1e-9 ? 0 : c.x + c.nx * e, y, c.z + c.nz * e) }) })
    this.nor = wall.map((r_, i) => r_.map((q, j) => { const n = v3().subVectors(wall[Math.min(K, i + 1)][j], wall[Math.max(0, i - 1)][j]).cross(v3().subVectors(r_[Math.min(M, j + 1)], r_[Math.max(0, j - 1)])); if (q.x < 1e-6) n.x = 0; return n.normalize() }))
    const nP = r.plastik ?? 1; b.part(r.lipat ?? 34); b.sheet(wall, (k, j) => { const c = cols[k], arch = c.zona === 'S' && low((c.z + cols[k + 1].z) / 2) > s.sill + .01; if (c.celah && j > 0 && (c.zona === 'S' || j > 1)) return sel(HITAM); return j < nP && !(arch && s.arch === 'paint') || (arch && s.arch === 'black' && j < 2) ? sel(PLASTIK) : CAT })
    // ---- bonnet: closes the space between the shoulder and the windscreen, with a real shut line
    const xs = this.xs = hw - baca(r.sisi, 1), cr = r.lengkung ?? .045, [bowW, bowT] = r.busurKaca ?? [.19, .075], edge = h - baca(r.muka, s.hood), tj = r.tonjol, tt = r.tutup ?? .035, lid: V3[][] = [], fr = tj ? [.8, 0] : [.62, 0]
    for (let k = 0; k <= kA; k++) {
      const c = cols[k], q0 = wall[k][M], w = 1 - clamp(Math.abs(q0.z - b1) / Math.abs(edge - b1)), fw = Math.pow(w, 1.5), base = k === kA, nx = base ? 1 : c.nx, nz = base ? 0 : c.nz, pt = (x: number, z: number) => { const q = clamp(x / xs), dep = Math.abs(edge - z); return v3(x < 1e-9 ? 0 : x, q0.y + .012 + cr * (1 - q * q) * smooth(0, .34, dep) + (tj ? tj[1] * smooth(tj[0] + .07, tj[0], x) * smooth(.02, .3, dep) * smooth(0, .22, z - b1) : 0), z + bowW * (1 - q * q) * fw) }, row = [q0.clone()]
      for (const d of [tt, tt + .012]) row.push(pt(Math.max(0, q0.x - nx * d), q0.z - nz * d)); const qx = row[2].x, qz = q0.z - nz * (tt + .012), xx = tj ? [Math.min(qx, tj[0] + .07), Math.min(qx, tj[0]), 0] : fr.map(f => qx * f); for (const x of xx) row.push(pt(x, qz)); lid.push(row)
    }
    b.part(38); b.sheet(lid, (_, m) => (m === 1 ? sel(HITAM) : CAT))
    // ---- cabin ring: bottom point, top point and what sits between two neighbours
    const [aF, aB, aP] = r.atap ?? [.035, .035, 2.4], zm = (r0 + r1) / 2, hl0 = (r1 - r0) / 2, yr = (z: number) => { const u = (z - zm) / hl0; return s.H - .062 - (u > 0 ? aF : aB) * Math.pow(Math.min(1.1, Math.abs(u)), aP) }, xr = this.xr = hw * s.roof, rt = .07, posts: Tiang[] = []
    const P = (bx: number, by: number, bz: number, tx: number, tz: number, nx: number, nz: number, isi: Tiang['isi']) => posts.push({ b: v3(bx, by, bz), t: v3(tx, yr(tz), tz), n: [nx, nz], isi }), fy = (x: number) => { const q = clamp(x / xs); return [s.belt + .012 + cr * (1 - q * q), b1 + bowW * (1 - q * q)] }
    const ws = (f: number, isi: Tiang['isi'], nx = f * .25) => { const x = xs * f, [y, z] = fy(x); P(x, y, z, xr * f, r1 + bowT * (1 - f * f), nx, 1, isi) }; ws(0, 'glass'); ws(.5, 'glass'); ws(.9, 'seal'); ws(.92, 'paint'); ws(.975, 'paint', .6)
    this.kacaDepan = (x, v) => { const f = Math.abs(x) / xs, [y, z] = fy(Math.abs(x)), q = v3(x, y, z).lerp(v3((x / xs) * xr, yr(r1), r1 + bowT * (1 - f * f)), v); q.z += .02 * Math.sin(Math.PI * v) + .012; q.y += .006; return q }
    const sideAt = (z: number, isi: Tiang['isi'], nz = 0) => { const L = b1 - zb, t = clamp((b1 - z) / L), a = r1 - .02 - b1, e = r0 + rt - zb, k = (q: number) => Math.max(1, Math.min(3.4, (.8 * L) / Math.max(.01, Math.abs(q)))); P(xs, top(z), z, xr, z + a * Math.pow(1 - t, k(a)) + e * Math.pow(t, k(e)), 1, nz, isi) } // door posts stay near upright, only the ends lean
    sideAt(b1 - .035, 'paint', .5); for (const [i, [a, e]] of s.win.entries()) { sideAt(a + .014, 'seal'); sideAt(a, 'glass'); sideAt(e, 'seal'); sideAt(e - .014, i < s.win.length - 1 && !r.tiangCat?.[i] ? 'pillar' : 'paint') }
    sideAt(zb, 'paint'); const dB = baca(r.pantat, s.tail), at = (x: number, isi: Tiang['isi'], a: number) => { const c = Math.min(1, x / xb), z = -h + bowB * c * c + dB; P(x, s.tail, z, (xr - rt) * c, r0 - bowT * .4 * (1 - c * c), Math.sin(a), -Math.cos(a), isi) }
    for (const i of [1, 2, 3]) { const a = (i / 4) * Math.PI / 2, q = wall[cols.findIndex(c => c.zona === 'B') + i][M]; P(q.x, q.y, q.z, xr - rt + rt * Math.cos(a), r0 + rt - rt * Math.sin(a), Math.cos(a), -Math.sin(a), 'paint') } at(xb, 'paint', .15); at(xb * .95, 'seal', .1); at(xb * .925, 'glass', .1); at(xb * .45, 'glass', .05); at(0, 'glass', 0)
    const cb = r.cembung ?? .022, atas = r.atas ?? .875, cab = posts.map(p => { const side = p.n[0] === 1, lo = side && r.kaca ? baca([...r.kaca].reverse().map(([z, f]): P2 => [z, f]), p.b.z) : .055; return [.012, lo, lo + .04, lerp(lo, atas, .55), atas, atas + .04, 1].map(v => { const q = p.b.clone().lerp(p.t, v), l = Math.hypot(p.n[0], p.n[1]), o = (cb * Math.sin(Math.PI * v) - .01 * (1 - v)) / l; if (p.b.x > 1e-9) q.x += p.n[0] * o; q.z += p.n[1] * o; return q }) })
    this.belakang = cab[cab.length - 1]; this.tepiAtap = cab.filter((_, i) => posts[i].n[0] === 1).map(q => q[6])
    const strip = r.garis ? C(r.garis) : null, kaca = (c: number, j: number): Sel => { const g = posts[c].isi, lo = j === 0 && r.kaca && posts[c].n[0] === 1 ? cab[c][1].distanceTo(cab[c][0]) + cab[c + 1][1].distanceTo(cab[c + 1][0]) : 0; if (j === 5 || g === 'paint' || lo > .1) return CAT; if (!j && strip && posts[c].n[0] === 1 && posts[c + 1].n[0] === 1) return sel(strip); if (g === 'pillar') return s.pillar === 'black' ? sel(KARET) : CAT; return g === 'seal' || j < 2 || j === 4 ? sel(KARET) : sel(PUTIH, .013, 'glass', KARET) }
    // ---- roof: edge, then a gentle dome
    const [ti, tu] = r.tepi ?? [.12, .042], dome0 = r.kubah ?? .032, hl = hl0 + .05, roof = cab.map(q => { const t = q[6], f = (d: number, y: number) => v3(t.x * (1 - d / xr), t.y + y, zm + (t.z - zm) * (1 - d / hl)), e = f(ti, tu), xe = xr - ti, ze = cab[0][6].z - zm, dome = (g: number) => { const x = e.x * g; return v3(x, e.y + dome0 * (1 - clamp(x / xe) ** 2) * (1 - clamp(Math.abs(e.z - zm) / (ze * (1 - ti / hl))) ** 4), e.z) }; return [t, f(ti * .36, tu * .64), dome(1), dome(.5), dome(0)] })
    const xi = Math.min(hw - .37, xc - .04), bawah = [cols.findIndex(c => c.x === xc), cols.findIndex(c => c.zona === 'B')], floor = cols.map((c, k) => { const o = wall[k][0], x = k >= bawah[0] && k <= bawah[1] ? xi : Math.min(xi, o.x * .72) /* the same all along the middle, or the floor has a gap */, a = c.zona === 'S' ? low(c.z) : s.sill, z = k < bawah[0] ? wall[bawah[0]][0].z : k > bawah[1] ? wall[bawah[1]][0].z : o.z; return [v3(x, s.sill, z), v3(x, a, z), o] })
    b.sheet(floor, k => sel(low((cols[k].z + cols[k + 1].z) / 2) <= s.sill ? C('#1a1b1d') : HITAM)); { const [i, j] = bawah, a = floor[i][0], e = floor[j][0], q = Math.min(a.x, e.x) + .02, g = C('#1a1b1d'); b.quad(v3(0, s.sill, a.z), v3(0, s.sill, e.z), v3(q, s.sill, e.z), v3(q, s.sill, a.z), 'trim', g) }
    const base = [...lid[kA]].reverse(); for (let k = kA + 1; k <= K; k++) base.push(wall[k][M]); b.part(34)
    b.zip(base, cab.map(c => c[0]), q => (q.z > b1 - .02 ? sel(GELAP) : sel(KARET))); b.part(50); b.sheet(cab, kaca); b.sheet(roof, () => CAT); b.s = 0
  }
  /** Where something lies on the sheet, and which way is out. */
  private uDi(d: Sisi, k: number) { return d === 'muka' ? this.len[k] : d === 'pantat' ? this.len[this.K] - this.len[k] : this.cols[k].z }
  titik(d: Sisi, u: number, y: number): { p: V3; n: V3 } {
    const n = this.K, W = this.wall, up = d === 'muka'; let k = 0; for (let i = 0; i < n; i++) { const a = this.uDi(d, i), b = this.uDi(d, i + 1); if (up ? u >= a - 1e-9 && u <= b + 1e-9 : u <= a + 1e-9 && u >= b - 1e-9) { k = i; break } }
    const a = clamp((u - this.uDi(d, k)) / (this.uDi(d, k + 1) - this.uDi(d, k))), h = (j: number) => lerp(W[k][j].y, W[k + 1][j].y, a); let j = 0; while (j < W[0].length - 2 && h(j + 1) < y) j++; const b = clamp((y - h(j)) / (h(j + 1) - h(j))), mix = (G: V3[][]) => G[k][j].clone().lerp(G[k + 1][j], a).lerp(G[k][j + 1].clone().lerp(G[k + 1][j + 1], a), b); return { p: mix(W), n: mix(this.nor).normalize() }
  }
  /** Lays a plate on the sheet: a convex outline, or several that touch, in [u, y]. `up`: how thick, metres; from 8 mm on it gets an edge. */
  tempel(d: Sisi, bentuk: P2[] | P2[][], m: Bagian, c: string, up = .004, dalam = .006) {
    const W = this.wall, N = this.nor, sg = d === 'muka' ? 1 : -1, all = (typeof bentuk[0][0] === 'number' ? [bentuk] : bentuk) as P2[][], col = m === 'paint' ? PUTIH : C(c), pos = new Map<string, [V3, V3]>(), kunci = (p: P2) => `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)}`, tepi = new Map<string, [P2, P2]>(); this.b.part(46)
    for (const asal of all) { let p = asal.map(([u, y]): P2 => [u * sg, y]); if (luas(p) < 0) p = p.reverse(); const u0 = Math.min(...p.map(q => q[0])), u1 = Math.max(...p.map(q => q[0])), y0 = Math.min(...p.map(q => q[1])), y1 = Math.max(...p.map(q => q[1]))
      for (let k = 0; k < this.K; k++) { const a = this.uDi(d, k) * sg, e = this.uDi(d, k + 1) * sg; if (e <= u0 || a >= u1 || e - a < 1e-6) continue
        for (let j = 0; j < W[0].length - 1; j++) { const h = (i: number, f: number) => lerp(W[k][i].y, W[k + 1][i].y, f); if (Math.max(W[k][j + 1].y, W[k + 1][j + 1].y) <= y0 || Math.min(W[k][j].y, W[k + 1][j].y) >= y1) continue
          // a twisted panel is two triangles, and the plate has to lie on both
          const V: [number, number][] = [[k, j], [k + 1, j], [k + 1, j + 1], [k, j + 1]], F: P2[] = [[a, W[k][j].y], [e, W[k + 1][j].y], [e, W[k + 1][j + 1].y], [a, W[k][j + 1].y]], w = V.map(([x, y]) => W[x][y]), datar = v3().addVectors(w[0], w[2]).distanceTo(v3().addVectors(w[1], w[3])) < .006, L = datar ? [[0, 1, 2, 3]] : w[0].distanceToSquared(w[2]) <= w[1].distanceToSquared(w[3]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]
          for (const I of L) {
            const q = potong(p, I.map(i => F[i])).filter((r, i, L) => { const t = L[(i + 1) % L.length]; return Math.hypot(r[0] - t[0], r[1] - t[1]) > 2e-4 }); if (q.length < 3 || Math.abs(luas(q)) < 1e-6) continue
            const T = q.map(r => {
              const f = clamp((r[0] - a) / (e - a)), g = clamp((r[1] - h(j, f)) / (h(j + 1, f) - h(j, f))), rata = (G: V3[][]) => G[k][j].clone().lerp(G[k + 1][j], f).lerp(G[k][j + 1].clone().lerp(G[k + 1][j + 1], f), g), [A, B, D] = I, det = (F[B][0] - F[A][0]) * (F[D][1] - F[A][1]) - (F[D][0] - F[A][0]) * (F[B][1] - F[A][1]), x = ((r[0] - F[A][0]) * (F[D][1] - F[A][1]) - (F[D][0] - F[A][0]) * (r[1] - F[A][1])) / det, y = ((F[B][0] - F[A][0]) * (r[1] - F[A][1]) - (r[0] - F[A][0]) * (F[B][1] - F[A][1])) / det
              const P = datar ? rata(W) : w[A].clone().multiplyScalar(1 - x - y).addScaledVector(w[B], x).addScaledVector(w[D], y), n = rata(N).normalize(); if (r[0] < 1e-6 && d !== 'sisi') n.x = 0; const o: [V3, V3] = [P.clone().addScaledVector(n, up), P.addScaledVector(n, -dalam)]; pos.set(kunci(r), o); return o[0]
            })
            for (let i = 1; i < T.length - 1; i++) this.b.tri(T[0], T[i], T[i + 1], m, col)
            if (up > .0075) q.forEach((r, i) => { const t = q[(i + 1) % q.length], x = kunci(r), y = kunci(t); if (!tepi.delete(y + '|' + x)) tepi.set(x + '|' + y, [r, t]) })
          }
        } } }
    if (up > .0075) { this.b.part(30); for (const [r, t] of tepi.values()) { if (d !== 'sisi' && r[0] < 1e-6 && t[0] < 1e-6) continue; const [a, A] = pos.get(kunci(r))!, [e, E] = pos.get(kunci(t))!; this.b.quad(A, E, e, a, m, col) } } this.b.s = 0
  }
  /** A bar that runs round the nose or the tail, from side to side: its outline as [metres out from the sheet, height]. `naik`: how the height changes along it. */
  sapu(d: 'muka' | 'pantat', sampai: number, prof: P2[], c: string, m: Bagian = 'trim', naik: (u: number) => number = () => 0, dari = 0) {
    const yc = prof.reduce((a, p) => a + p[1], 0) / prof.length, U: number[] = [dari]; for (let i = 0; i <= this.K; i++) { const k = d === 'muka' ? i : this.K - i, u = this.uDi(d, k); if (u > dari + .02 && u < sampai - .02) U.push(u) } U.push(sampai)
    const ring = (u: number, e: number) => { const { p, n } = this.titik(d, u, yc + naik(u)), q = Math.hypot(n.x, n.z) || 1; return prof.map(([o, y]) => v3(e * (p.x + (n.x / q) * o), y + naik(u), p.z + (n.z / q) * o)) }; let R = dari ? U.map(u => ring(u, 1)) : [...U.slice(1).reverse().map(u => ring(u, -1)), ...U.map(u => ring(u, 1))]
    // turn left around the way it goes
    const a = R[0], n = v3(); for (let i = 0; i < a.length; i++) n.add(v3().crossVectors(a[i], a[(i + 1) % a.length])); if (n.dot(v3().subVectors(R[1][0], R[0][0])) < 0) R = R.map(r => r.slice().reverse()); this.b.part(28); this.b.loft(R, m, m === 'paint' ? PUTIH : C(c)); this.b.s = 0
  }
  /** Everything so far also on the right side. */
  cermin() { const L = this.b.f, n = L.length; for (let i = this.from; i < n; i++) { const f = L[i], q = (p: V3) => v3(p.x ? -p.x : 0, p.y, p.z); L.push({ ...f, a: q(f.a), b: q(f.c), c: q(f.b) }) } this.from = L.length }
  /** Mirror on the left: stalk, housing, glass. z: where it stands; `cat`: in the colour of the car; w, t: half its width and height. */
  spion(z: number, cat: boolean, w = .1, t = .07, naik = .11, kerah = true) {
    const b = this.b, s = this.s, my = lerp(s.belt, s.tail, 0) + naik, x = this.hw + .05 + w, m: Bagian = cat ? 'paint' : 'trim', c = cat ? PUTIH : GELAP, R = (d: number, a: number, e: number) => b.ring(v3(x, my + .02, z + .03 + d), X, Y, w * a, t * e, 8, 3); b.part(40); b.tube(v3(this.xs - .02, my - .06, z), v3(x - w * .55, my - .01, z + .03), .024, .018, 'trim', kerah ? GELAP : c, 5)
    b.part(60); b.loft([[-.045, .72, .72], [-.02, .97, 1], [.03, .86, .85], [.075, .45, .42]].map(([d, a, e]) => R(d, a, e)), m, c); b.part(20); b.loft([-.052, -.044].map(d => R(d, .62, .62)), 'trim', C('#b9c6cc')); b.s = 0
  }
  /** Door handles on the left, one behind each door gap. */
  gagang(c: string | null, turun = .13) { const b = this.b; this.s.gaps.slice(1, 3).forEach(z => { const zz = z + .16, { p } = this.titik('sisi', zz, lerp(this.s.belt, this.s.belt, 0) - turun); b.part(30); b.block(v3(p.x + .01, p.y, zz), Z.clone().negate(), Y, .15, .028, .028, c ? 'trim' : 'paint', c ? C(c) : PUTIH, .85) }); b.s = 0 }
  /** Wipers on the windscreen; [from x, to x]. */
  wiper(L: P2[] = [[.02, -.5], [.56, .03]]) { const b = this.b, g = this.kacaDepan; for (const [x0, x1] of L) { b.part(40); b.tube(g(x0, 0), g(lerp(x0, x1, .55), .1), .011, .008, 'trim', GELAP, 4); b.part(40); b.tube(g(lerp(x0, x1, .12), .125), g(x1, .2), .009, .009, 'trim', HITAM, 4) } b.s = 0 }
  /** Number plates: our own made-up marks, not real numbers. */
  pelat(yF: number, yB: number, xB = 0, maju: P2 = [.012, .012]) {
    const b = this.b, s = this.s; for (const e of [1, -1]) { const y = e > 0 ? yF : yB, q = this.titik(e > 0 ? 'muka' : 'pantat', Math.abs(e > 0 ? 0 : xB), y).p, z = q.z + e * maju[e > 0 ? 0 : 1], r = X.clone().multiplyScalar(e), x0 = e > 0 ? 0 : xB; b.part(20); b.block(v3(x0, y, z), r, Y, .4, .13, .024, 'trim', C(s.plate ?? '#f0f0ec')); const rata = (u: number, v: number, w: number, t: number, c: THREE.Color) => { const P = (a: number, d: number) => v3(x0 + (u + (a * w) / 2) * e, y + v + (d * t) / 2, z + e * .0145); b.part(20); b.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), 'trim', c) }; for (const [u, w, t] of [[-.16, .03, .06], [-.1, .026, .06], [-.055, .026, .06], [-.01, .026, .06], [.035, .026, .06], [.1, .03, .06], [.145, .03, .06]]) { rata(u, .012, w, t, s.plate ? PUTIH : GELAP) } rata(0, -.043, .09, .012, C('#6b6e70')) } b.s = 0
  }
  /** Wiper, handle and third brake light of the tail gate; exhaust, tunnel under the floor, aerial. */
  ekor(o: { wiper?: boolean; rem?: number; pipa?: number; antena?: P2 } = {}) {
    const b = this.b, s = this.s, h = this.h, g = this.belakang; if (o.wiper) { const a = g[1].clone().lerp(g[3], .1), z = a.z - .018; b.part(40); b.tube(v3(0, a.y - .07, z - .004), v3(.24, a.y + .05, z + .008), .01, .007, 'trim', GELAP, 4) } if (o.rem) { const p = g[5]; b.part(20); b.block(v3(0, lerp(p.y, g[6].y, .4), lerp(p.z, g[6].z, .4) - o.rem), X.clone().negate(), Y, .24, .024, .02, 'tail', C('#c8201b')) }
    const x = -(o.pipa ?? this.hw * .55); b.part(40); b.tube(v3(x, s.sill + .035, -h + .5), v3(x, s.sill + .01, -h - .012), .03, .034, 'trim', C('#8a8d8f'), 8); b.part(20); b.block(v3(0, s.sill + .01, 0), X, Y, .16, .05, s.L * .55, 'trim', C('#2c2d2f')); if (o.antena) { const [ax, az] = o.antena; b.part(40); b.tube(v3(ax, s.H - .03, az), v3(ax, s.H + .2, az - .2), .006, .004, 'trim', GELAP, 4) } b.s = 0
  }
  /** Rain gutter along the roof, left. */
  talang(c: string | null = null) { const b = this.b, T = this.tepiAtap, L = [T[0], T[3], T[Math.floor(T.length / 2)], T[T.length - 3], T[T.length - 1]]; b.part(30); b.loft(L.map(p => [v3(p.x - .004, p.y - .004, p.z), v3(p.x + .02, p.y - .002, p.z), v3(p.x + .02, p.y + .008, p.z), v3(p.x - .004, p.y + .01, p.z)]).reverse(), c ? 'trim' : 'paint', c ? C(c) : PUTIH); b.s = 0 }
  /** Rails on the roof, left. */
  rel(c: string, z0: number, z1: number, x = .9, r = .014) { const b = this.b, y = this.s.H - .028, xx = this.xr * x; b.part(40); for (const z of [z0, z1]) b.tube(v3(xx, y - .03, z), v3(xx, y + .042, z + (z === z0 ? -.05 : .05)), r * 1.5, r * 1.2, 'trim', C(c), 5); b.part(40); b.tube(v3(xx, y + .045, z0 - .02), v3(xx, y + .045, z1 + .02), r, r, 'trim', C(c), 6); b.s = 0 }
  /** The spare wheel on the tail gate, behind a cover in the paint or open. */
  serep(x: number, y: number, R: number, w: number, tutup: boolean, jarak = .05) {
    const b = this.b, n = 12, z0 = this.titik('pantat', Math.abs(x), y).p.z - jarak, P = (d: number, r: number) => Array.from({ length: n }, (_, i) => { const a = -((i + .5) / n) * Math.PI * 2; return v3(x + Math.cos(a) * r, y + Math.sin(a) * r, z0 - d) }), S = (a: V3[], c: V3[], col: THREE.Color, m: Bagian = 'trim') => { for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(a[i], a[k], c[k], c[i], m, col) } }, cap = (a: V3[], col: THREE.Color, m: Bagian = 'trim', balik = false) => { for (let i = 1; i < n - 1; i++) balik ? b.tri(a[0], a[i + 1], a[i], m, col) : b.tri(a[0], a[i], a[i + 1], m, col) }
    const ban = C('#1a1a1b'), a = P(0, R * .88), c = P(w * .14, R), d = P(w * .86, R), e = P(w, R * .88); b.part(45); cap(a, ban, 'trim', true); S(a, c, ban); S(c, d, ban); S(d, e, ban); if (tutup) { const f = P(w + .012, R * .84), g = P(w + .03, R * .7); S(e, f, PLASTIK); b.part(30); S(f, g, PUTIH, 'paint'); cap(g, PUTIH, 'paint') } else { const f = P(w, R * .64), g = P(w * .72, R * .6), i = P(w * .78, R * .26), c1 = C('#a9aeb1'); S(e, f, ban); S(f, g, c1); S(g, i, c1); cap(i, C('#6d7174')) } b.part(25); b.block(v3(x, y, z0 + jarak / 2), X, Y, .16, .16, jarak + .04, 'trim', PLASTIK); b.s = 0
  }
  /** A lip over the rear window: how far it stands out behind, how thick, half its width. */
sayap(jauh: number, tebal: number, lebar = .97) { const b = this.b, g = this.belakang[6], y = g.y, z = g.z, w = this.xr * lebar; b.part(32); b.loft([-w, -w * .93, -w * .5, w * .5, w * .93, w].map((x, i) => { const e = i % 5 ? 1 : .3, u = i % 5 ? .03 : .012; return [v3(x, y + u + .012, z + .2), v3(x, y - .03, z + .06), v3(x, y - .03 - tebal * .5, z - jauh * e * .5), v3(x, y - .004 - tebal * .6, z - jauh * e), v3(x, y + u - .008, z - jauh * e - .012)] }), 'paint', PUTIH); b.part(20); b.block(v3(0, y - tebal * .3 + .008, z - jauh - .008), X.clone().negate(), Y, .24, .02, .014, 'tail', C('#c8201b')); b.s = 0 }
  /** Black flaps behind the wheels, left. */
  karpet(z: number[], y0 = .14, c = '#1a1b1c') { const b = this.b; for (const e of z) { b.part(20); b.block(v3(this.hw - .135, (y0 + this.s.sill + .08) / 2, e), X, Y, .2, this.s.sill + .08 - y0, .012, 'trim', C(c)) } b.s = 0 }
  /** The body narrows a little towards both ends, as cabin.ts expects. */
  jadi(l: Lampu): Lampu { const h = this.h, q = (p: V3) => v3(p.x * (1 - .055 * Math.pow(clamp((Math.abs(p.z) - h * .3) / (h * .7)), 2)), p.y, p.z), done = new Map<V3, V3>(), k = (p: V3) => { let o = done.get(p); if (!o) done.set(p, (o = q(p))); return o }; for (const f of this.b.f) { f.a = k(f.a); f.b = k(f.b); f.c = k(f.c) } return { head: q(l.head), tail: q(l.tail) } }
}

/** A wheel: tyre, rim with a lip, and either spokes or a pressed steel disc with holes. */
export type Velg = { /** rim against the tyre */ r?: number; /** spokes */ jari?: number; lebar?: number; /** each spoke is a pair, this far apart (radians) */ kembar?: number; c?: string; /** behind the spokes */ dalam?: string; bibir?: string; /** steel disc with this many holes */ lubang?: number; /** blocks on the tread */ kotak?: number; pusat?: string }
export function velg(b: Shell, R: number, w: number, v: Velg) {
  const n = 16, h = w / 2, P = (x: number, r: number) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return v3(x, Math.cos(t) * r, Math.sin(t) * r) }), S = (a: V3[], c: V3[], col: THREE.Color) => { for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(a[i], a[k], c[k], c[i], 'trim', col) } }, tutup = (r: V3[], col: THREE.Color, balik = false) => { for (let i = 1; i < n - 1; i++) balik ? b.tri(r[0], r[i + 1], r[i], 'trim', col) : b.tri(r[0], r[i], r[i + 1], 'trim', col) }
  const ban = C('#161617'), r = R * (v.r ?? .66), c = C(v.c ?? '#b9bdc0'), F = P(h, R * .92), G = P(h * .97, r + .012), I = P(h * .86, r - .008); b.part(50); const D = P(-h * .96, R * .985); S(D, P(h * .8, R), C('#1b1b1c')); S(P(h * .8, R), F, ban); S(F, G, ban); S(G, I, C(v.bibir ?? v.c ?? '#b9bdc0')); tutup(D, C('#242527'), true)
  if (v.kotak) for (let i = 0; i < v.kotak; i++) { const a = (i / v.kotak) * Math.PI * 2, u = v3(0, Math.cos(a), Math.sin(a)); for (const e of [1]) { const t = v3(0, -u.z, u.y), Q = (x: number, q: number, d: number) => v3(e * h * x, 0, 0).addScaledVector(t, q * R * .065).addScaledVector(u, R * d), g = C('#202021'), S4 = (a: V3, o: V3, c: V3, d: V3) => b.quad(a, o, c, d, 'trim', g); b.part(20); const [a0, a1, b0, b1, c0, c1, d0, d1] = [Q(.41, -1, 1.01), Q(.41, 1, 1.01), Q(1.03, -1, 1.01), Q(1.03, 1, 1.01), Q(.41, -1, .96), Q(.41, 1, .96), Q(1.03, -1, .95), Q(1.03, 1, .95)]; S4(a0, a1, b1, b0); S4(b0, b1, d1, d0); S4(c0, a0, b0, d0); S4(a1, c1, d1, b1) } }
  if (v.lubang) { const J = P(h * .52, r * .8), Q = P(h * .74, r * .42); b.part(35); S(I, J, c); S(J, Q, c); tutup(Q, c); for (let i = 0; i < v.lubang; i++) { const a = ((i + .5) / v.lubang) * Math.PI * 2, u = v3(0, Math.cos(a), Math.sin(a)), t = v3(0, -u.z, u.y), k = u.clone().multiplyScalar(r * .63).setX(h * .625 + .004), o = Array.from({ length: 5 }, (_, e) => { const g = (e / 5) * Math.PI * 2; return k.clone().addScaledVector(u, Math.cos(g) * r * .1).addScaledVector(t, Math.sin(g) * r * .15).add(v3(-Math.cos(g) * r * .1 * (h * .22) / (r * .38), 0, 0)) }); for (let e = 1; e < 4; e++) b.tri(o[0], o[e], o[e + 1], 'trim', C('#26282a')) } b.part(40); b.lens(v3(h * .74, 0, 0), X, r * .24, .02, 'trim', C(v.pusat ?? '#8d9194'), 7) }
  else { const J = P(h * .05, r * .92), d = C(v.dalam ?? '#26282a'); S(I, J, d); tutup(J, d); const jari = (a: number, wd: number) => { const u = v3(0, Math.cos(a), Math.sin(a)); b.part(22); b.block(u.clone().multiplyScalar(r * .54).setX(h * .7), v3().crossVectors(u, X), u, wd, r * .92, h * .24, 'trim', c, .82) }; const m = v.jari ?? 5; for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2; if (v.kembar) { jari(a - v.kembar, r * (v.lebar ?? .15)); jari(a + v.kembar, r * (v.lebar ?? .15)) } else jari(a, r * (v.lebar ?? .26)) } b.part(40); b.lens(v3(h * .76, 0, 0), X, r * .2, .02, 'trim', C(v.pusat ?? '#a9adb0'), 7) } b.s = 0
}
