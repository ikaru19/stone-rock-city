import type { P2 } from './pen.ts'
import type { Ruas } from './pinggir-alat.ts'
/** What one file public/peta/<ix>_<iz>.json holds. The agreement is docs/peta-besar/FORMAT.md; this is the same thing for the compiler. */
export type P3 = [number, number, number]
export type Use = 'rumah' | 'toko' | 'warung' | 'vila' | 'bengkel' | 'bibit' | 'pabrik-kecil' | 'kandang' | 'kos' | 'sawah' | 'kebun-sayur' | 'kebun-apel' | 'kebun-bunga' | 'jagung' | 'hutan' | 'kolam' | 'makam' | 'lapangan' | 'parkir' | 'proyek' | 'kavling' | 'tepi-sungai' | 'halaman' | 'khusus'
export type House = { type: string; /** middle of the house */ x: number; z: number; /** the front looks this way */ a: number; w: number; d: number; floors: number; roof: string; tone: number; /** floor above the yard */ floor: number; signs: string[] }
export type Card = { who: string; age: number; job: string; why: string; goes: string; ride: string }
export type Alley = { id: string; name?: string; kind: 'lane' | 'path' | 'farm' | 'stairs'; w: number; p: P3[]; got?: 'l' | 'r' }
export type Plot = { id: string; use: Use; p: P2[]; y: number; door: P2; road: string; home?: House; card?: Card; /** height of the fence on each side, from y */ wall?: number[]; /** opening in it: metres from p[i], width, i */ gate?: [number, number, number]; name?: string; what?: string; /** landmarks over a road: metres from the front to the foot on the other side */ lebar?: number }
export type Field = { use: Use; p: P2[]; row?: number }
export type Thing = { k: string; x: number; z: number; a: number; h: number; s?: number }
export type Square = { key: string; district: string; alleys: Alley[]; plots: Plot[]; land: Field[]; things: Thing[]; /** what stands along the big roads: pinggir.ts */ pinggir?: Ruas[] }
export const SIZE = 250
