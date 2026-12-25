import type { Ctx } from './house-parts.ts'
import type { Col, Fr } from './pen.ts'
/* ------------------------------------------------------------------ *
 *  PARKED FOR REAL: a landmark does not draw its cars, it only says   *
 *  what stands where. parkplan.ts makes a vehicle of the game of each *
 *  one, to be driven off like all others; those with a job go to      *
 *  dinas.ts. No three.js in here: this runs in the worker too.        *
 * ------------------------------------------------------------------ */
/** What can stand there: keys of kendaraan/daftar.ts, 'motor' = any motorbike of the street. */
export const JENIS = ['motor', 'mpv', 'gt', 'hatch', 'sedan', 'jip', 'juragan', 'karib', 'angkot', 'truk', 'bis', 'ambulans', 'truk-hijau'] as const
export type JenisParkir = (typeof JENIS)[number]
/** The ones with a job: dinas.ts looks after them. */
export const TUGAS = new Set<string>(['ambulans', 'truk-hijau'])
/** When it stands there, see DAY in parkplan.ts: `wisata` with the coaches of the guests, `terminal` while there are passengers, `inap` always. */
export const KALA = ['kantor', 'toko', 'warung', 'rumah', 'sawah', 'wisata', 'terminal', 'inap'] as const
/** Numbers for each one in HouseData.mobil: x, z, heading, kind, paint (rgb), when, height of the floor. */
export const LANGKAH = 7
const s255 = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))), rgb = (c: Col | string) => (typeof c === 'string' ? parseInt(c.slice(1), 16) : s255(c[0]) * 65536 + s255(c[1]) * 256 + s255(c[2]))
/** One vehicle in the middle of f, nose towards +d. `cat`: the paint nearest to this is taken. */
export function kendaraan(c: Ctx, f: Fr, jenis: JenisParkir, cat: Col | string = '#e9ebea', kala: (typeof KALA)[number] = 'kantor') { c.mobil.push(f.ox, f.oz, f.a, JENIS.indexOf(jenis), rgb(cat), KALA.indexOf(kala), f.oy) }
/** Half length and half width of what stands there, for whoever keeps clear of it. */
export const separuh = (jenis: string): [number, number] => (jenis === 'motor' ? [.95, .4] : /bis|truk/.test(jenis) ? [3.35, 1.05] : [2.2, .9])
/** That many boxes for the guests of a landmark: they walk round it, whether it is there or not. */
export function kotak(mobil: readonly number[]) { const o: number[] = []; for (let i = 0; i < mobil.length; i += LANGKAH) { const [l, w] = separuh(JENIS[mobil[i + 3]]), h = mobil[i + 6]; o.push(mobil[i], mobil[i + 1], mobil[i + 2], w + .1, l + .1, h, h + 1.7, h + 1.7, 0) } return o }
