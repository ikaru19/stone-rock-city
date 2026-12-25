import { Cat, tulis } from '../dinas-bodi'
import type { Mobil } from './jenis'
import { BIRU, KRIM, KUNING_TRUK, kulitAngkot, kulitBis, kulitJuragan, kulitKarib, kulitMbg, kulitTruk } from './kulit-niaga'
import { JURAGAN, MBG, bangunJuragan, bangunMbg } from './bodi-niaga-bak'
import { BIS, TRUK, bangunBis, bangunTruk } from './bodi-niaga-besar'
import { KOTAK, bangunAngkot, bangunKarib } from './bodi-niaga-kotak'
import { KUNING, rodaBesi } from './bodi-niaga'
/* ------------------------------------------------------------------ *
 *  VEHICLES THAT WORK: load cars, angkot, lorry, bus. One entry each, *
 *  as in pribadi.ts. What lies on a load floor is in muatan.ts.       *
 * ------------------------------------------------------------------ */
/** Wheels with nuts. */
const rodaTruk: Mobil['roda'] = (b, R, w) => rodaBesi(b, R, w, true, '#b9bcbd')
const ANGKOT = { hz: .78, hy: .8, rec: 7, wz: .37, wy: .3, tilt: .72, r: .2, pedal: .56, rows: [], bench: true, cloth: '#7b2f35', insert: '#8d3b40', card: '#6d6257', dash: '#3a3734' } satisfies Mobil['lay']
export const NIAGA: Record<string, Mobil> = {
  /** Juragan: the load car of this town, seen more often than any other vehicle. */
  juragan: {
    spec: JURAGAN, bangun: bangunJuragan, roda: rodaBesi, kulit: kulitJuragan, ragam: 2, lay: { hz: 1.0, hy: .87, rec: 8, wz: .37, wy: .3, tilt: .72, r: .2, pedal: .56, rows: [], cloth: '#4a4640', insert: '#5d584f', card: '#4d4a45', dash: '#26272a' }, cat: ['#2b2e33', '#2b2e33', '#e9ebea', '#1f3f73', '#8e1f1f', '#5d6a55', '#a8adb0'], sopir: ['petani', 'tukang', 'montir', 'angkot'], ikut: ['tukang', 'petani'], suara: 'diesel', muatan: ['', '', 'sayur', 'sayur', 'apel', 'susu', 'karung'],
    tadah: { sebut: 'Juragan', harga: 32e3, papan: [['PIKAP', 'bekas sayur nggak papa'], ['PIKAP JURAGAN', 'baknya jangan ada kambingnya'], ['PIKAP', 'muat kulkas dua, yang punya jangan ikut']] },
  },
  /** Mobil Kopdes: the shape that every load car had before. White only, and only the village cooperative has it. */
  kopdes: {
    spec: { L: 4.3, W: 1.66, H: 1.7, sill: .33, belt: 1.03, hood: .95, tail: 1.13, R: .32, zf: 1.4, zr: -1.22, g: [.06, 1.32, .1, .8], win: [[1.17, .24]], gaps: [.98, .15], bow: .05, rc: .24, rl: .27, rcb: .1, rlb: .1, roof: .8, lamp: [.2, .78], pillar: 'paint', arch: 'black', bed: true },
    rias: { lebar: .42, lis: true },
    lay: { hz: .5, hy: .73, rec: 10, wz: .4, wy: .31, tilt: .55, r: .2, pedal: .68, rows: [], cloth: '#4a4640', insert: '#5d584f', card: '#5a564e', dash: '#2f2e2c' },
    kulit: s => { const p = new Cat(s, '#ffffff'); p.both(.62, .74, c => { tulis(c, 'KOPDES', 0, 0, .17, '#b3201c', .62); tulis(c, 'maju bareng, bayar nanti', 0, .13, .05, '#33403c', .6, 700) }); p.end(true, 0, .8, c => tulis(c, 'MILIK SEMUA, SETIR GANTIAN', 0, 0, .075, '#b3201c', 1.1)); return p.tex() },
    cat: ['#f1f1ec'], sopir: ['petani', 'pns', 'bapak'], ikut: ['petani', 'tukang'], suara: 'bensin', muatan: ['', 'karung', 'sayur'],
  },
  /** Angkot: blue, door open, always one seat left. */
  angkot: {
    spec: { ...KOTAK, tall: 2.06, plate: KUNING }, rias: { pintuBuka: true }, bangun: bangunAngkot, roda: rodaBesi, kulit: kulitAngkot, lukis: true,
    lay: ANGKOT,
    cat: BIRU, sopir: ['angkot'], ikut: ['ibu', 'mahasiswa', 'pasar', 'bapak', 'kakek', 'ibu', 'pns', 'nenek'], suara: 'bensin',
    tadah: { sebut: 'angkot', harga: 31e3, papan: [['ANGKOT', 'jangan yang bau'], ['ANGKOT', 'penumpangnya diturunkan dulu'], ['ANGKOT', 'pintunya nggak bisa nutup? justru itu']] },
  },
  /** Karib: the same box, for a family, with a door that shuts. */
  karib: {
    spec: KOTAK, bangun: bangunKarib, roda: rodaBesi, kulit: kulitKarib, ragam: 2, lay: { ...ANGKOT, bench: false, rows: [-.12, -1.02], cloth: '#4b5560', insert: '#5f6b78', card: '#7a7468' },
    cat: ['#e9ebea', '#a8adb0', '#8e1f1f', '#5d6a55', '#d9d4c6', '#6b2f4a', '#2f6f6a'], sopir: ['bapak', 'ibu', 'keluarga', 'tukang'], ikut: ['keluarga', 'ibu', 'kakek', 'nenek'], suara: 'bensin',
    tadah: { sebut: 'Karib', harga: 26e3, papan: [['KARIB', 'pintu gesernya masih mau geser'], ['MOBIL KARIB', 'bekas antar jemput nggak papa'], ['KARIB', 'jendelanya macet? tambah aman']] },
  },
  /** Truk Kuning: slow, heavy, always right. Big roads only. */
  truk: {
    spec: TRUK, bangun: bangunTruk, roda: rodaTruk, kulit: kulitTruk, lukis: true, lay: { hz: 1.93, hy: 1.13, rec: 6, wz: .37, wy: .31, tilt: .74, r: .21, pedal: .56, rows: [], cloth: '#4b4d50', insert: '#5c5f62', card: '#6a6c6e', dash: '#2e3032' },
    cat: KUNING_TRUK, sopir: ['tukang', 'angkot', 'petani'], ikut: ['tukang'], suara: 'truk', muatan: ['', 'pasir', 'pasir', 'kayu', 'karung', 'terpal', 'terpal'],
    tadah: { sebut: 'truk', harga: 58e3, papan: [['TRUK KUNING', 'gambar bak belakangnya harus sopan'], ['TRUK', 'pasirnya boleh ikut'], ['TRUK KUNING', 'parkirnya urusanku, tetangga urusanmu']] },
  },
  /** Bis Pariwisata: thirty people who all have to go to the toilet. */
  bis: {
    spec: BIS, bangun: bangunBis, roda: rodaTruk, kulit: kulitBis, lukis: true, lay: { hz: 2.24, hy: 1.12, rec: 7, wz: .38, wy: .31, tilt: .76, r: .23, pedal: .56, rows: [1.15, .3, -.6, -1.5], cloth: '#7a3b34', insert: '#a4574b', card: '#cfc3ab', dash: '#3a3630' },
    cat: KRIM, sopir: ['angkot', 'bapak'], ikut: ['rombongan', 'ibu', 'wisata', 'keluarga'], suara: 'truk',
    tadah: { sebut: 'bis', harga: 62e3, papan: [['BIS PIKNIK', 'rombongannya dipulangkan dulu'], ['BIS KECIL', 'kursinya lengkap, kantong muntahnya juga'], ['BIS PIKNIK', 'gordennya buat istriku']] },
  },
  /** Mobil MBG: food for the schools in the morning. Never where it gets rough. */
  mbg: {
    spec: MBG, bangun: bangunMbg, roda: rodaBesi, kulit: kulitMbg, lay: { hz: .98, hy: .83, rec: 8, wz: .37, wy: .3, tilt: .72, r: .19, pedal: .54, rows: [], cloth: '#4f6f78', insert: '#5f838c', card: '#c9ccc6', dash: '#33363a' },
    cat: ['#ffffff'], sopir: ['ibu', 'bapak', 'pns'], ikut: ['ibu'], suara: 'bensin', tenang: true,
  },
}
