import { bed, inTown, middle } from './land.ts'
import type { Bed, Land, LandUse } from './land.ts'
import { clamp, hash, lerp, noise, smooth } from './line.ts'
/* ------------------------------------------------------------------ *
 *  PAINT: what colour a square metre of ground has and which pattern  *
 *  lies on it. Used for the near ground (one dot per metre), for the  *
 *  distant land (one dot per five metres) and for the maps.           *
 * ------------------------------------------------------------------ */
export type RGB = [number, number, number]
/** Patterns the shader draws between the dots. */
export const PAT = { plain: 0, rows: 1, paddy: 2, corn: 3, forest: 4, wet: 5, gravel: 6, grass: 7 }
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mixTo = (c: RGB, d: RGB, t: number) => { c[0] += (d[0] - c[0]) * t; c[1] += (d[1] - c[1]) * t; c[2] += (d[2] - c[2]) * t }
const T = {
  grass: rgb('#a2c968'), grass2: rgb('#8fbf5c'), dry: rgb('#c9cb7e'), earth: rgb('#d2b98d'), dark: rgb('#b08a60'), bund: rgb('#9cc060'), leafy: rgb('#5f8f45'), needles: rgb('#8a7f4e'), moss: rgb('#76984a'), gravel: rgb('#d6cbb2'), rock: rgb('#a8a08e'), swept: rgb('#dccba6'),
  bawang: ['#8fc87a', '#7dbd86', '#a9cf74', '#c9a07e'].map(rgb), wet: rgb('#8fa79a'),
  sawah: ['#bfd9d2', '#cbe57f', '#a4d062', '#8cc455', '#d9d873', '#ecd070'].map(rgb), sayur: ['#c6a67c', '#9fd06a', '#7fc05e', '#86c79a', '#b8d864', '#a34f66', '#d6ba8c'].map(rgb), corn: ['#a9cf5a', '#8fc04c', '#d8cc74'].map(rgb), apel: rgb('#96c061'), teh: ['#64a851', '#55984a', '#76b65a'].map(rgb), bunga: ['#e0567c', '#f0c23c', '#f4f0e2', '#a76fd0', '#e8843a', '#c23c4c', '#7fc05e'].map(rgb), padang: rgb('#a9d068'), air: rgb('#5f9fae'), pitch: rgb('#93c65a'),
}
const B: Bed = { a: 0, tone: 0, stage: 0, id: 0, edge: 0, u: 0, v: 0, long: 0, wide: 0 }
const eps = 14, G: [number, number] = [0, 0]
/** Which way the land falls, seen over a few steps. */
export const fall = (L: Land) => (x: number, z: number): [number, number] => { G[0] = (L.base(x + eps, z) - L.base(x - eps, z)) / (2 * eps); G[1] = (L.base(x, z + eps) - L.base(x, z - eps)) / (2 * eps); return G }
export type Dot = { c: RGB; pat: number; a: number; use: LandUse }
/** Colour at a point. `fine` = near ground with paths and bunds between the beds; without it the beds only have their mean colour. `use`: given by the plots, instead of the sheet. */
export function dot(L: Land, slope: (x: number, z: number) => [number, number], x: number, z: number, fine: boolean, o: Dot, given?: LandUse, row?: number): Dot {
  const c = o.c, u = given ?? L.zone(x, z), n = noise(x * .043, z * .043, 11), m = noise(x * .19, z * .19, 12); o.use = u; o.pat = PAT.plain; o.a = 0
  const set = (q: RGB, k = 1) => { c[0] = q[0] * k; c[1] = q[1] * k; c[2] = q[2] * k }
  switch (u) {
    case 'sawah': { bed(u, x, z, slope, B); const q = Math.floor(B.stage * 6); set(T.sawah[q], .95 + .1 * B.tone); o.pat = q === 0 ? PAT.wet : PAT.paddy; o.a = row ?? B.a; if (fine && B.edge < .55) { set(T.bund); o.pat = PAT.grass } break }
    case 'kebun-sayur': { bed(u, x, z, slope, B); set(T.sayur[Math.floor(B.stage * 7)], .94 + .12 * B.tone); o.pat = PAT.rows; o.a = row ?? B.a; if (fine) { if (B.edge < .45) { set(T.earth, .95); o.pat = PAT.plain } } else mixTo(c, T.dark, .22); break }
    case 'jagung': { bed(u, x, z, slope, B); set(T.corn[Math.floor(B.stage * 3)], .95 + .1 * B.tone); o.pat = PAT.corn; o.a = row ?? B.a; if (fine && B.edge < .6) { set(T.bund); o.pat = PAT.grass } break }
    case 'bawang': { bed(u, x, z, slope, B); set(T.bawang[Math.floor(B.stage * 4)], .95 + .1 * B.tone); o.pat = PAT.rows; o.a = row ?? B.a; if (fine) { if (B.edge < .5) { set(T.wet, .95); o.pat = PAT.wet } } else mixTo(c, T.dark, .2); break } // raised beds with water standing between them
    case 'kebun-apel': { bed(u, x, z, slope, B); set(T.apel, .96 + .1 * B.tone); mixTo(c, T.dry, .25 + .25 * n); o.pat = PAT.grass; o.a = row ?? B.a; if (!fine) mixTo(c, T.leafy, .35); break }
    case 'teh': { bed(u, x, z, slope, B); set(T.teh[Math.floor(B.stage * 3)]); o.pat = PAT.rows; o.a = row ?? B.a; if (fine && B.edge < .8) { set(T.earth); o.pat = PAT.plain } break }
    case 'kebun-bunga': { bed(u, x, z, slope, B); set(T.bunga[Math.floor(B.stage * 7)], .98); if (!fine) mixTo(c, T.leafy, .3); o.pat = PAT.rows; o.a = row ?? B.a; if (fine && B.edge < .5) { set(T.swept); o.pat = PAT.plain } break }
    case 'pinus': set(T.needles); mixTo(c, T.moss, .45 + .35 * n); if (!fine) mixTo(c, rgb('#3f7340'), .8); o.pat = PAT.forest; break
    case 'hutan': set(T.moss); mixTo(c, T.leafy, .4 + .4 * n); if (!fine) mixTo(c, rgb('#4f8a3c'), .7); o.pat = PAT.forest; break
    case 'bambu': set(T.moss); mixTo(c, T.dry, .35 + .3 * n); if (!fine) mixTo(c, rgb('#78a848'), .6); o.pat = PAT.forest; break
    case 'tepi-sungai': set(T.grass2); mixTo(c, T.leafy, .3 + .3 * n); o.pat = PAT.grass; break
    case 'permukiman': case 'halaman': case 'rumah' as LandUse: { // until its houses stand: gardens behind the road, each kept in its own way
      bed('permukiman', x, z, slope, B); const q = B.stage; if (q < .34) { set(T.grass); mixTo(c, T.swept, .3 + .3 * m); o.pat = PAT.grass } else if (q < .56) { set(T.sayur[1 + Math.floor(B.tone * 4)]); o.pat = PAT.rows; o.a = B.a } else if (q < .8) { set(T.swept); mixTo(c, T.grass, .25 + .3 * m); o.pat = PAT.plain } else { set(T.grass2); mixTo(c, T.leafy, .25); o.pat = PAT.grass } if (fine && B.edge < .3) { set(T.earth); o.pat = PAT.plain } if (!fine) mixTo(c, T.swept, .3); break }
    case 'lapangan': set(T.pitch); mixTo(c, T.dry, .2 + .2 * m); o.pat = PAT.grass; break
    case 'padang': set(T.padang); mixTo(c, T.grass2, .4 + .4 * n); o.pat = PAT.grass; break
    case 'kolam': set(T.air); o.pat = PAT.wet; break
    case 'batu': set(T.rock); mixTo(c, T.dry, .3 + .3 * n); o.pat = PAT.gravel; break
    default: set(T.swept); o.pat = PAT.plain
  }
  const k = 1 + .05 * n + .05 * m; c[0] *= k; c[1] *= k; c[2] *= k
  const w = L.water(x, z); if (w.d < 3.2) { mixTo(c, w.d < 0 ? T.air : T.rock, smooth(3.2, .6, w.d) * .85); o.pat = PAT.gravel }
  return o
}
/** What a road does to the ground beside it: a strip of gravel, trodden earth in town, grass that is cut short. */
export function verge(L: Land, x: number, z: number, o: Dot) {
  if (L.kerb(x, z) > 0 && L.islands.some(m => x > m.box[0] && x < m.box[2] && z > m.box[1] && z < m.box[3])) { o.c[0] = T.grass[0]; o.c[1] = T.grass[1]; o.c[2] = T.grass[2]; o.pat = PAT.grass; return }
  const q = L.road(x, z), r = q.r; if (!r || q.bridge) return; const d = q.d - r.walk, dense = !!r.dense?.some(e => q.s >= e[0] && q.s <= e[1]), foot = r.kind === 'path' || r.kind === 'lane'
  if (r.md && q.d < 0 && Math.abs(q.o) < middle(r, q.s) - .15) { o.c[0] = T.grass[0]; o.c[1] = T.grass[1]; o.c[2] = T.grass[2]; o.pat = PAT.grass; return } // the strip in the middle
  if (d < 0) { mixTo(o.c, T.swept, .9); o.pat = r.kind === 'farm' ? PAT.grass : PAT.gravel; return }
  const w = (dense ? 5.5 : foot ? .7 : 1.25) + .5 * noise(x * .35, z * .35, 13); if (d < w) { mixTo(o.c, dense ? T.swept : T.gravel, .85 * (1 - smooth(w * .55, w, d))); o.pat = PAT.gravel } else if (d < w + 2.4) { mixTo(o.c, T.grass, .6 * (1 - smooth(w, w + 2.4, d))); if (o.pat !== PAT.forest) o.pat = PAT.grass }
}
export const outside = (x: number, z: number) => !inTown(x, z)
export { clamp, hash, lerp }
