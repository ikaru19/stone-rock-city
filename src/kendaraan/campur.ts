import { KUNCI_MOBIL, KUNCI_MOTOR, tenang } from './daftar'
/* ------------------------------------------------------------------ *
 *  THE MIX: how often one meets each vehicle, driving and parked.     *
 *  `banyak` is the share on an ordinary street at noon on a workday;  *
 *  everything else multiplies it. 0 anywhere: never there.            *
 * ------------------------------------------------------------------ */
export type Sifat = 'kota' | 'pasar' | 'wisata' | 'gunung' | 'kebun' | 'ngisor'
/** Where somebody looks for a vehicle. `jalan`: kind of road; `daerah`: name of the district, any name goes. */
export type Tempat = { jalan: string; daerah?: string; parkir?: boolean; /** at a hotel or something to look at */ tamu?: boolean; /** in the row in front of a cafe */ kafe?: boolean; /** on the road, with a hotel, an office or a sight close by */ dekat?: boolean }
type Aturan = {
  banyak: number; /** by kind of road */ jalan?: Record<string, number>; /** by what the district is like; the strongest one counts */ daerah?: Partial<Record<Sifat, number>>
  /** hours of the day it is busiest, how often then, and how often in the other hours */ jam?: { dari: number; sampai: number; kali: number; lain: number }[]
  /** Saturday and Sunday */ akhir?: number; /** beside where it drives; 0 = never left at the kerb */ parkir?: number; /** guests of the town */ tamu?: number; /** in front of a cafe */ kafe?: number; /** on the roads round hotels, offices and sights */ dekat?: number
}
/** The clock, set by main.ts. `hari`: 0 is Monday. `rusuh`: the police are after the player. */
export const WAKTU = { jam: 9, hari: 0, rusuh: false }
/** What the districts are like. A name that fits nothing is an ordinary part of town. */
const DAERAH: [RegExp, Sifat[]][] = [
  [/alun|balai kota|bantaran/i, ['kota', 'wisata']], [/pasar/i, ['pasar', 'kota']], [/jejer|wetan kali/i, ['wisata', 'kota']], [/kenikir|sumuk|sledren/i, ['wisata', 'gunung']],
  [/nduwur|pucuk|puhan|mantol|alas/i, ['gunung', 'kebun']], [/sukoresik|sawah|kebun|jembar/i, ['kebun']], [/ngisor|kedelai/i, ['ngisor']],
]
const kenal = new Map<string, readonly Sifat[]>()
export function sifat(daerah = ''): readonly Sifat[] { let s = kenal.get(daerah); if (!s) kenal.set(daerah, (s = DAERAH.find(([r]) => r.test(daerah))?.[1] ?? [])); return s }
/** Places with guests or people in good shirts, by name. They come from the map, so a new map brings its own. */
const RAPI = /hotel|resor|villa|graha|gedung|balai|kantor|\bbank\b|\bmal\b|negeri turu|jagad antri|taman patungan|pemandian|cendera|rest area|residence/i, rapi = new WeakMap<object, boolean>()
type Tempatnya = { name: string; x: number; z: number; r: number }
/** Is one of them beside this lane? Looked up once for each lane. */
export function dekatRapi(l: { x: ArrayLike<number>; z: ArrayLike<number> }, places: readonly Tempatnya[]) {
  let y = rapi.get(l); if (y !== undefined) return y; y = false; for (const p of places) if (RAPI.test(p.name)) for (let i = 0; i < l.x.length && !y; i += 12) y = Math.hypot(l.x[i] - p.x, l.z[i] - p.z) < p.r + 110; rapi.set(l, y); return y
}
const BESAR = { main: 1, street: .35, hill: .5, lane: 0, farm: 0 }, SEMPIT = { lane: 0, farm: 0 }
export const CAMPUR: Record<string, Aturan> = {
  // four wheels: load cars and old family cars first, whatever shines comes for the hotels
  juragan: { banyak: 23, jalan: { hill: 1.5, farm: 3 }, daerah: { kebun: 1.7, pasar: 1.7, gunung: 1.4 }, jam: [{ dari: 3, sampai: 15, kali: 1.1, lain: .55 }], parkir: .9, dekat: .7 },
  mpv: { banyak: 14, akhir: 1.2, parkir: 1.2, tamu: 1 },
  angkot: { banyak: 13, jalan: { main: 1.3, hill: .5, lane: 0, farm: 0 }, daerah: { kota: 1.2, pasar: 1.5, gunung: .6 }, jam: [{ dari: 5, sampai: 18, kali: 1, lain: .12 }], parkir: .08 },
  karib: { banyak: 10, jalan: { lane: 1.4 }, daerah: { kebun: 1.2, ngisor: 1.2, pasar: 1.2 }, parkir: 1.2, tamu: .3 },
  gt: { banyak: 9, akhir: 1.4, parkir: 1.3, tamu: 1.6 },
  hatch: { banyak: 8, jalan: { farm: .2, hill: .7 }, daerah: { kota: 1.4, kebun: .6 }, akhir: 1.2, parkir: 1.3, tamu: 1.4, dekat: 1.2 },
  reborn: { banyak: 8, jalan: { main: 1.3, farm: .3 }, daerah: { wisata: 1.4 }, akhir: 1.6, tamu: 2.4, dekat: 1.4 },
  suv: { banyak: 4.5, jalan: { main: 1.3, lane: .4, farm: .3 }, daerah: { wisata: 1.4, pasar: .6 }, akhir: 1.5, tamu: 2.6, dekat: 2.4 },
  sedan: { banyak: 3.5, jalan: { farm: .1, hill: .6, lane: .5 }, daerah: { kota: 1.4, pasar: .6 }, akhir: .8, tamu: 1.8, dekat: 2.4 },
  jip: { banyak: 4, jalan: { hill: 2.2, farm: 4 }, daerah: { gunung: 2.6, kebun: 1.6, kota: .6 }, akhir: 1.4, tamu: .8 },
  // the big ones and those that are only about at their hour
  truk: { banyak: 7, jalan: BESAR, daerah: { ngisor: 1.6, kota: .7 }, jam: [{ dari: 4, sampai: 17, kali: 1, lain: 1.3 }], akhir: .5, parkir: 0, dekat: .6 },
  bis: { banyak: 2.6, jalan: BESAR, daerah: { wisata: 2.2, kota: 1.2 }, jam: [{ dari: 7, sampai: 21, kali: 1, lain: .1 }], akhir: 3.5, parkir: 0, dekat: 1.6 },
  mbg: { banyak: 1.6, jalan: SEMPIT, jam: [{ dari: 6, sampai: 11, kali: 1.6, lain: 0 }], akhir: 0, parkir: 0 },
  kopdes: { banyak: 1, daerah: { kebun: 2, gunung: 1.6 }, jam: [{ dari: 6, sampai: 17, kali: 1, lain: .1 }], parkir: .6 },
  // two wheels: every other one is the automatic
  mia: { banyak: 40, parkir: 1.1 }, capung: { banyak: 21, jalan: { lane: 1.2, farm: 1.5 }, daerah: { kebun: 1.3, gunung: 1.2 } }, belalang: { banyak: 10 },
  'tawon-metik': { banyak: 8, jalan: { farm: .1, hill: .7 }, daerah: { kota: 1.8, wisata: 1.7, kebun: .4 }, akhir: 1.4, parkir: 1.1, tamu: 2, kafe: 4, dekat: 1.5 },
  menang: { banyak: 5, jalan: { farm: 3, hill: 1.4 }, daerah: { kebun: 2.2, gunung: 1.8, kota: .5 } }, jangkrik: { banyak: 3.5, jalan: { hill: 2, farm: 4 }, daerah: { gunung: 2.4, kebun: 1.5, kota: .6 }, akhir: 1.6 },
  siluman: { banyak: 3, jalan: { main: 1.8, lane: .4, farm: 0 }, akhir: 1.8, jam: [{ dari: 15, sampai: 24, kali: 1.4, lain: .8 }], parkir: .8 },
  tawon: { banyak: 3, daerah: { kota: 1.3 }, akhir: 1.6, jam: [{ dari: 6, sampai: 22, kali: 1, lain: .2 }], kafe: 1.6 }, 'tawon-lawas': { banyak: 1.5, jalan: { main: .7 }, akhir: 2, jam: [{ dari: 6, sampai: 18, kali: 1, lain: .15 }], kafe: 1.6 },
}
/** How often this one belongs there now, beside the others. */
export function bobot(k: string, t: Tempat): number {
  const a = CAMPUR[k]; if (!a) return 0; let w = a.banyak * (a.jalan?.[t.jalan] ?? (t.jalan === 'farm' && !KUNCI_MOTOR.includes(k) ? .5 : 1)); if (!w) return 0; if (WAKTU.rusuh && tenang(k)) return 0
  if (a.daerah && t.daerah) { let far = 0; for (const s of sifat(t.daerah)) { const f = a.daerah[s]; if (f && Math.abs(Math.log(f)) > Math.abs(far)) far = Math.log(f) } w *= Math.exp(far) }
  if (t.parkir) w *= a.parkir ?? 1; else for (const j of a.jam ?? []) w *= WAKTU.jam >= j.dari && WAKTU.jam < j.sampai ? j.kali : j.lain; if (t.tamu) w *= a.tamu ?? 0; if (t.kafe) w *= a.kafe ?? 1; if (t.dekat) w *= a.dekat ?? 1; if (WAKTU.hari > 4) w *= a.akhir ?? 1; return w
}
/** Draws one for this place. `q`: a throw of the dice, 0 to 1. */
function pilih(L: readonly string[], t: Tempat, q: number, last: string) { let sum = 0; const w = L.map(k => { const v = bobot(k, t); sum += v; return v }); if (!sum) return last; q *= sum; for (let i = 0; i < L.length; i++) if ((q -= w[i]) < 0) return L[i]; return last }
export const pilihMobil = (t: Tempat, q: number) => pilih(KUNCI_MOBIL, t, q, 'mpv'), pilihMotor = (t: Tempat, q: number) => pilih(KUNCI_MOTOR, t, q, 'mia')
