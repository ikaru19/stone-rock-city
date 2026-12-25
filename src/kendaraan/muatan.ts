import type * as THREE from 'three'
import { Tukang } from '../dinas-bodi'
import type { Spec } from '../vehicles'
import { Shell } from '../vehicles'
import { P2, Rng, v3 } from '../util'
/* ------------------------------------------------------------------ *
 *  WHAT LIES ON A LOAD FLOOR, and what it weighs. Each load fits      *
 *  itself to the floor it is given, so any vehicle can carry it. The  *
 *  weight slows the vehicle down and counts when it hits something.   *
 * ------------------------------------------------------------------ */
/** The floor: height, from back to front, half the width inside, and how high the sides stand above it. */
export type Bak = { y: number; z0: number; z1: number; w: number; sisi: number }
export const bak = (s: Spec): Bak => { const y = s.deck ?? .745; return { y: y + .02, z0: -s.L / 2 + .1, z1: s.g[0] - (s.van ? .17 : .13), w: s.W / 2 - (s.truk ? .05 : s.van ? .07 : .13), sisi: s.tail - y } }
type Muatan = { /** full, on the floor of a load car; a lorry takes `besar` */ kg: number; besar?: number; buat(t: Tukang, b: Bak, r: Rng): void }
const KAYU = ['#b08a58', '#a27c4c', '#ba9663'], { abs, round, max, min } = Math
/** Crates in two layers, filled with something round. */
const peti = (t: Tukang, b: Bak, r: Rng, isi: string[][], R: number) => {
  const nx = max(1, round((b.w * 2) / .52)), nz = max(1, round((b.z1 - b.z0) / .42)), W = (b.w * 2) / nx, D = (b.z1 - b.z0) / nz, h = .25
  const atas = Array.from({ length: nx * nz }, () => r.chance(.35)) /* nothing on top of this one */; for (let l = 0; l < 2; l++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    if (l && atas[i * nz + j]) continue; const x = -b.w + (i + .5) * W + r.range(-.01, .01), z = b.z0 + (j + .5) * D, y = b.y + l * h, w = W / 2 - .015, d = D / 2 - .015, c = isi[(i + j * 2) % isi.length], top = l || atas[i * nz + j]
    for (const e of [-1, 1]) { t.box(x - w, x + w, y + .02, y + .23, z + e * d - .01, z + e * d + .01, r.pick(KAYU)); t.box(x + e * w - .01, x + e * w + .01, y + .02, y + .23, z - d, z + d, r.pick(KAYU)) }
    if (!top) continue; t.box(x - w + .015, x + w - .015, y + .02, y + h - .07, z - d + .015, z + d - .015, c[0]); for (const a of [-1, 1]) t.ball(x + a * w * .48, y + h - .075, z + a * d * .12, min(w * .5, d * .9), R * .9 + r.range(0, .02), r.pick(c), 6, r.next())
  }
}
export const MUATAN: Record<string, Muatan> = {
  sayur: { kg: 480, buat: (t, b, r) => peti(t, b, r, [['#7fae57', '#94c069', '#6c9c4c'], ['#d9632b', '#e0762a'], ['#a7cb7c', '#8dbb63']], .09) },
  apel: { kg: 620, buat: (t, b, r) => peti(t, b, r, [['#b8322c', '#c9503a', '#a8b34a'], ['#8fae3e', '#a8c04c']], .06) },
  /** cans as high as a hip, on their way to the cooperative */
  susu: { kg: 520, buat: (t, b, r) => { const n = max(2, round((b.w * 2) / .42)), m = max(2, round((b.z1 - b.z0) / .42)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (r.chance(.12)) continue; const x = -b.w + ((i + .5) * b.w * 2) / n, z = b.z0 + ((j + .5) * (b.z1 - b.z0)) / m, c = r.pick(['#b9bec1', '#a9afb3', '#c4c8ca']); t.bar(v3(x, b.y, z), v3(x, b.y + .46, z), .165, c, 10); t.bar(v3(x, b.y + .46, z), v3(x, b.y + .56, z), .165, c, 10, .1); t.bar(v3(x, b.y + .56, z), v3(x, b.y + .63, z), .115, '#8d9396', 10) } } },
  /** sacks side by side; of a high load only the two upper layers can be seen */
  karung: { kg: 750, besar: 2600, buat: (t, b, r) => { const L = b.z1 - b.z0, m = max(2, round(b.w / .25)), n = max(2, round(L / (m > 3 ? .5 : .46))), rows = b.sisi > .45 ? 4 : 3, R = min(.27, b.w / m * 1.08); t.box(-b.w + .03, b.w - .03, b.y, b.y + (rows - 2) * .19 + .08, b.z0 + .04, b.z1 - .04, '#bdb18a'); for (let l = rows - 2; l < rows; l++) for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { if (l === rows - 1 && r.chance(.4)) continue; t.ball((((i + .5) * 2) / m - 1) * (b.w - .05) + r.range(-.015, .015), b.y + .12 + l * .19, b.z0 + ((j + .5) * L) / n + (l % 2 ? .04 : -.03), R, .13, r.pick(['#d8cfae', '#cbbf98', '#e2dabd', '#c9d0b4']), 8, .39 + r.range(-.15, .15)) } } },
  /** sand or gravel, heaped up */
  pasir: { kg: 700, besar: 3300, buat: (t, b, r) => { const L = b.z1 - b.z0, n = max(2, round(L / 1.1)), y = b.y + b.sisi - .13; t.box(-b.w, b.w, b.y, y, b.z0, b.z1, '#94876f'); for (let i = 0; i < n; i++) { const x = r.range(-.08, .08), R = min(b.w - abs(x), L / n * .7), z = min(b.z1 - R, max(b.z0 + R, b.z0 + ((i + .5) * L) / n)), h = r.range(.26, .36); t.bar(v3(x, y - .02, z), v3(x, y + h * .72, z), R, r.pick(['#968a74', '#9c8f77', '#8f8371']), 13, R * .34); t.bar(v3(x, y + h * .72, z), v3(x, y + h, z), R * .34, '#9c8f77', 13, .03) } } },
  kayu: { kg: 600, besar: 2700, buat: (t, b, r) => { const R = .12, n = max(3, Math.floor(b.w / R)); for (let l = 0; l < (b.sisi > .45 ? 5 : 3); l++) for (let i = 0; i < n - (l % 2); i++) { if (l > 3 && r.chance(.4)) continue; const x = (i - (n - 1 - (l % 2)) / 2) * R * 1.98, y = b.y + R + l * R * 1.72; t.bar(v3(x, y, b.z0 + .03 + r.range(0, .1)), v3(x, y, b.z1 - r.range(0, .12)), R * r.range(.85, .99), r.pick(['#8a6a48', '#7c5c3c', '#94755a']), 8) } } },
  /** something under a tarpaulin. Nobody asks */
  terpal: { kg: 450, besar: 1900, buat: (t, b) => { const h = b.sisi + .55, p: P2[] = [[b.z0, b.y], [b.z0 + .02, b.y + h * .8], [b.z0 + .35, b.y + h], [b.z1 - .5, b.y + h * .96], [b.z1 - .02, b.y + h * .78], [b.z1, b.y]]; t.slab(p, -b.w + .02, b.w - .02, '#2f5f8a'); for (let i = 1; i < 5; i++) { const z = b.z0 + ((b.z1 - b.z0) * i) / 5; t.bar(v3(-b.w, b.y + b.sisi, z), v3(-b.w * .97, b.y + h + .01, z), .012, '#d9b04a', 4); t.bar(v3(b.w, b.y + b.sisi, z), v3(b.w * .97, b.y + h + .01, z), .012, '#d9b04a', 4) } } },
  /** boxes with lunch in them */
  makanan: { kg: 260, buat: (t, b, r) => { const nx = 3, nz = max(2, round((b.z1 - b.z0) / .5)); for (let l = 0; l < 3; l++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -b.w + ((i + .5) * b.w * 2) / nx, z = b.z0 + ((j + .5) * (b.z1 - b.z0)) / nz, w = b.w / nx - .02, d = (b.z1 - b.z0) / nz / 2 - .02, y = b.y + l * .21; t.box(x - w, x + w, y, y + .19, z - d, z + d, r.pick(['#e7e3d6', '#dfe6e6', '#efe9da'])); t.box(x - w * .98, x + w * .98, y + .15, y + .195, z - d * .98, z + d * .98, '#2f8f7a') } } },
}
const siap = new Map<string, THREE.BufferGeometry>()
/** The shape of this load on this vehicle, made once. `id`: its key, `s`: its sizes. */
export function bentukMuatan(id: string, s: Spec, what: string) { const k = id + '|' + what; let g = siap.get(k); if (!g) { const b = new Shell(); MUATAN[what].buat(new Tukang(b), bak(s), new Rng(41 + what.length)); siap.set(k, (g = b.build(1, 1, 1).trim!.geo())) } return g }
/** What it weighs there. */
export const beratMuatan = (s: Spec, what: string) => (what && MUATAN[what] ? (s.truk ? MUATAN[what].besar ?? MUATAN[what].kg * 2.5 : MUATAN[what].kg) : 0)
