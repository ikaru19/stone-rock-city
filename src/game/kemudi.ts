import { CAST, KINDS, VARIANTS, type Kind } from '../cast'
import { paintsOf } from '../cast/loom'
import type { Paints } from '../cast/types'
import { SPECS } from '../vehicles'

/* ------------------------------------------------------------------ *
 *  WHO DRIVES WHAT, and who sits beside them. The keys are those of   *
 *  docs/KENDARAAN.md. A key that is not in this build yet does no     *
 *  harm: whoever belongs to it turns up now and then in the car that  *
 *  is closest to it, and moves over as soon as the real one is there. *
 * ------------------------------------------------------------------ */
type List = readonly Kind[]
/** On a scooter, and how often. Skirts, trays and tall loads stay on foot. */
export const RIDERS: readonly (readonly [Kind, number])[] = [['ojol', 7], ['paklek', 6], ['kurir', 3], ['mahasiswa', 3], ['bola', 2.2], ['bulik', 2], ['tongkrong', 2], ['tukang', 2], ['pasangan', 2], ['pns', 1.6], ['petani', 1.5], ['montir', 1.5], ['anakmotor', 1.5], ['anakbuah', 1.2], ['bapak', 1], ['angkot', 1], ['skena', 1], ['pnshijau', .7], ['jawara', .6], ['kopdes', .4], ['tentara', .4], ['pastur', .25]]
/** Motorbikes that have their own sort of people. Everything else is an ordinary scooter. */
const NAIK: Record<string, typeof RIDERS> = {
  mia: [['ojol', 7], ['paklek', 4], ['kurir', 3], ['bulik', 3], ['mahasiswa', 3], ['bola', 2.5], ['pasangan', 2], ['anakmotor', 1.5], ['pns', 1.5], ['pnshijau', .8], ['tongkrong', 1.5], ['kopdes', .5]],
  tawon: [['paklek', 4], ['tongkrong', 2.5], ['montir', 2], ['skena', 1.5], ['kakek', 1.5], ['bapak', 1]], 'tawon-lawas': [['kakek', 4], ['paklek', 3], ['bapak', 2], ['montir', 1.5], ['skena', 1]],
  'tawon-metik': [['skena', 6], ['mahasiswa', 4], ['pasangan', 3], ['bulik', 1.5], ['wisata', 1], ['pns', 1]],
  jangkrik: [['anakmotor', 5], ['offroad', 3], ['petani', 2.5], ['montir', 2], ['tongkrong', 2], ['mahasiswa', 1]], siluman: [['anakmotor', 7], ['tongkrong', 2], ['mahasiswa', 1.5], ['anakbuah', 1], ['jawara', .8]],
  menang: [['petani', 5], ['paklek', 4], ['pns', 2], ['pnshijau', 2], ['kakek', 2], ['tukang', 2], ['bapak', 1], ['pastur', .6]],
}
export const riders = (motor = '') => NAIK[motor] ?? RIDERS
const WHEEL: Record<string, List> = {
  angkot: ['angkot'], pickup: ['petani', 'tukang', 'paklek', 'montir', 'petani', 'angkot', 'paklek'], sedan: ['calon', 'bandar', 'pns', 'bapak', 'pengawal', 'okb', 'pnshijau'], hatch: ['mahasiswa', 'pasangan', 'paklek', 'wisata', 'pns', 'tongkrong', 'bulik', 'dokter'], mpv: ['keluarga', 'paklek', 'keluarga', 'wisata', 'pasangan', 'bapak', 'bulik'],
  juragan: ['petani', 'paklek', 'tukang', 'petani', 'montir', 'angkot'], kopdes: ['kopdes'], mbg: ['mbg'], suv: ['okb', 'calon', 'okb', 'bandar', 'pengawal', 'okb', 'bapak'], jip: ['offroad', 'offroad', 'petani', 'offroad', 'wisata'], gt: ['paklek', 'keluarga', 'bulik', 'mahasiswa', 'pasangan', 'dokter'], reborn: ['keluarga', 'bapak', 'wisata', 'paklek', 'dokter', 'pns'], karib: ['paklek', 'bulik', 'petani', 'paklek', 'pasar'],
  truk: ['tukang', 'paklek', 'angkot', 'petani'], bis: ['angkot', 'paklek'], 'dinas-mobil': ['pnshijau', 'pns'], 'truk-hijau': ['tentara'], 'truk-sampah': ['tukang'], 'pikap-sayur': ['petani', 'paklek'], minibus: ['angkot', 'paklek'],
}
/** Who sits next to them or in the back. */
const BACK: Record<string, List> = {
  angkot: ['ibu', 'mahasiswa', 'bulik', 'pasar', 'paklek', 'kakek', 'bulik', 'pns', 'nenek'], pickup: ['tukang', 'petani', 'paklek'], sedan: ['pengawal', 'bapak', 'calon', 'okb'], hatch: ['pasangan', 'mahasiswa', 'wisata', 'bulik'], mpv: ['keluarga', 'ibu', 'wisata', 'bulik', 'pasangan'],
  juragan: ['petani', 'tukang', 'paklek'], kopdes: ['kopdes'], mbg: ['mbg'], suv: ['okb', 'pengawal'], jip: ['offroad', 'offroad', 'wisata'], gt: ['keluarga', 'bulik', 'pasangan', 'ibu'], reborn: ['keluarga', 'ibu', 'wisata', 'pasangan', 'bulik'], karib: ['bulik', 'paklek', 'ibu', 'pasar'],
  truk: ['tukang', 'petani'], bis: ['rombongan', 'wisata', 'ibu', 'keluarga'], 'dinas-mobil': ['pnshijau', 'pns'], 'truk-hijau': ['tentara'], 'truk-sampah': ['tukang'], 'pikap-sayur': ['petani'], minibus: ['rombongan', 'wisata', 'ibu', 'keluarga'],
}
/** Until this one is built: which car its people borrow, and who does. Nobody of the school kitchen or the soldiers: they come with their own van and lorry, or on foot. */
const LEND: Record<string, readonly [string, Kind]> = { jip: ['pickup', 'offroad'], kopdes: ['pickup', 'kopdes'], suv: ['sedan', 'okb'] }
const full = new Map<string, List>()
/** The list for one car, in the order in which the numbers of the drivers are given out. */
export function seats(car: string, back = false): List {
  const id = car + +back; let l = full.get(id); if (l) return l; const T = back ? BACK : WHEEL, own = T[car] ?? T[SPECS[car]?.like ?? ''] ?? T.mpv, more = Object.keys(LEND).filter(k => !(k in SPECS) && LEND[k][0] === car).map(k => LEND[k][1])
  full.set(id, (l = [...own, ...more].filter(k => k in CAST))); return l
}
/** Those of a type whose clothes let them sit on a saddle: the others stay on foot. */
const CELANA: Partial<Record<Kind, (q: Paints) => boolean>> = { bulik: q => q.cut % 2 === 1 && q.v !== 4 /* the broom */, pnshijau: q => !q.female || q.v % 2 === 1, pastur: q => q.cut !== 3 }
const able = new Map<Kind, number[]>()
/** The versions of this type that can ride, or null = all of them. */
export function saddle(kind: Kind): readonly number[] | null { const f = CELANA[kind]; if (!f) return null; let l = able.get(kind); if (!l) able.set(kind, (l = Array.from({ length: VARIANTS - 1 }, (_, i) => i + 1).filter(v => f(paintsOf(kind, v))))); return l }
/** For tests: every name in these lists is somebody of the cast. */
export const known = () => [...Object.values(WHEEL), ...Object.values(BACK)].flat().every(k => KINDS.includes(k))
