/* ------------------------------------------------------------------ *
 *  NUMBERS: one row for every vehicle. How fast, how heavy, how       *
 *  strong, and what it is like to steer. rides.ts, crash.ts, smash.ts *
 *  and the fence all read their part from here, and nowhere else.     *
 *  The meaning and the order of speed are in docs/KENDARAAN.md.       *
 *  No imports: everybody may read this file first.                    *
 * ------------------------------------------------------------------ */
export type Angka = {
  /** our own name for it, as the player reads it */ nama: string
  /** top speed, m/s */ puncak: number
  /** pull from a standstill, m/s2, and power per ton: from there on pull = tenaga / speed */ tarik: number; tenaga: number
  /** kg, empty, nobody on it */ berat: number
  /** how much hitting it takes before it dents, loses a lamp or smokes: 1 is the saloon, 2 stands twice the knock */ kuat: number
  /** how hard to steal, 0 to 1 */ maling: number
  /** what a full turn of the wheel asks for, m/s2 sideways */ gigit: number
  /** the most the tyres hold sideways, in g */ genggam: number
  /** how closely the way follows the nose, 1/s */ turut: number
  /** seconds from the key to the bend, standing still */ tunggu: number
  /** how quickly it comes round on the hand brake, rad/s */ ayun: number
  /** foot brake, m/s2 */ rem: number
  /** tightest bend in metres; 0: from the wheelbase, as in any car */ putar: number
  /** share of a hill it feels with the gas on: 1 as it is, .3 hardly notices, 2 crawls */ tanjak: number
  /** pull and hold on earth and grass: 1 as on the road, less is worse, more: its tyres are made for it */ tanah: number
  /** most that fits on the load floor, kg */ muat: number
  /** two wheels */ motor?: true; /** sways more than others at walking pace, 1 is a scooter */ limbung?: number
  /** highest edge its wheels get over, metres; .32 when it says nothing */ langkah?: number
}
type Setir = [gigit: number, genggam: number, turut: number, tunggu: number, ayun: number]
const mobil = (nama: string, puncak: number, tarik: number, tenaga: number, berat: number, kuat: number, maling: number, s: Setir, rem = 8.6, tanjak = 1, tanah = 1, muat = 0, putar = 0): Angka => ({ nama, puncak, tarik, tenaga, berat, kuat, maling, gigit: s[0], genggam: s[1], turut: s[2], tunggu: s[3], ayun: s[4], rem, putar, tanjak, tanah, muat })
const motor = (nama: string, puncak: number, tarik: number, tenaga: number, berat: number, kuat: number, maling: number, s: Setir, rem = 8.4, tanjak = 1, tanah = 1, putar = 1.5, limbung = 1): Angka => ({ ...mobil(nama, puncak, tarik, tenaga, berat, kuat, maling, s, rem, tanjak, tanah, 0, putar), motor: true, limbung })
/** Today's scooter: Capung, Belalang and everything with a job on two wheels drive exactly like this. */
const SKUTER: Setir = [16.6, 1.85, 24, .1, 2.7]

/* name, top, pull, power, kg, strong, theft, [bite, hold sideways, follow, wait, swing], brake, climb, earth, load, tightest bend */
export const ANGKA: Record<string, Angka> = {
  // ---- cars of the people, fastest first
  suv: mobil('Arogan', 34.2, 5.8, 101, 2150, 1.7, .8, [12.6, 1.38, 9.6, .25, 2.05], 6.9, 1.55, .95, 0, 3.75),
  sedan: mobil('Pejabat', 32.7, 5.6, 85, 1250, 1, .75, [14.6, 1.5, 11.5, .2, 2.2], 8.9, 1.4, .8),
  reborn: mobil('Arisan Reborn', 31.6, 4.7, 74, 1650, 1.25, .6, [13.4, 1.42, 10.4, .22, 2.1], 7.9, 1.15, .88),
  hatch: mobil('Kutilang', 30.6, 5.3, 80, 950, .65, .4, [15.2, 1.5, 11, .17, 2.5], 8.6, 1.25, .85, 0, 2.9),
  gt: mobil('Arisan GT', 29.4, 4.9, 57, 1000, .7, .45, [15, 1.47, 11, .18, 2.45], 8.4, 1.25, .82),
  mpv: mobil('Arisan', 28.1, 3.8, 50, 1550, 2.7, .5, [12.6, 1.34, 9.8, .24, 2.05], 7.6, .95, .95),
  juragan: mobil('Juragan', 26.9, 4.4, 43, 1250, 1.25, .3, [13.4, 1.28, 8.8, .2, 2.5], 7.9, .85, .92, 900),
  kopdes: mobil('Mobil Kopdes', 25.8, 4.2, 37, 1150, 1, .3, [14, 1.3, 9, .19, 2.6], 8.4, 1.1, .88, 700),
  karib: mobil('Karib', 24.7, 3.8, 32, 1050, .9, .3, [13.6, 1.35, 10.4, .2, 2.3], 8.1, 1.15, .85),
  jip: mobil('Wedhus', 23.5, 5.8, 34, 980, 1.45, .35, [13.6, 1.32, 10.4, .2, 2.5], 8, .05, 1.15),
  mbg: mobil('Mobil MBG', 22.4, 3.5, 29, 1300, .95, .3, [13, 1.27, 9, .22, 2.3], 7.7, 1.2, .82, 400),
  angkot: mobil('Angkot', 21.4, 3.3, 25, 1150, .85, .2, [12.6, 1.28, 9.6, .24, 2.1], 7.3, 1.25, .85),
  bis: mobil('Bis Pariwisata', 19.6, 2.6, 33, 4600, 2.4, .5, [10.8, 1.2, 8.8, .3, 1.7], 6, 1.7, .72),
  truk: mobil('Truk Kuning', 17.7, 2.2, 25, 5200, 3.2, .4, [10.2, 1.14, 8.1, .32, 1.6], 5.4, 1.8, .82, 3500),
  // ---- vehicles with a job, see dinas-data.ts
  'reksa-mobil': mobil('Mobil Reksa', 31.5, 5.2, 84, 1350, 1.2, .85, [13.8, 1.45, 10.5, .2, 2.2]),
  'dinas-mobil': mobil('Kunker', 30.8, 5, 80, 1300, 1, .6, [13.8, 1.42, 10.5, .21, 2.2]),
  ambulans: mobil('Ambulans Sabar', 29.5, 4.4, 72, 2100, 1.3, .5, [12.6, 1.34, 9.6, .23, 2.1], 8.2),
  minibus: mobil('Rombongan', 27.5, 3.7, 60, 2350, 1.4, .35, [12, 1.28, 9.2, .25, 2], 7.8, 1.1, .85),
  'pikap-sayur': mobil('Juragan Sayur', 26.5, 3.9, 56, 1550, 1.2, .3, [13, 1.26, 8.6, .22, 2.5], 8.3, 1.05, .9, 900),
  damkar: mobil('Jago Padam', 25, 3.2, 52, 5400, 3.2, .55, [10.6, 1.18, 8.6, .3, 1.7], 6.8, 1.5, .8),
  'truk-hijau': mobil('Truk Ijo', 23, 3, 48, 5000, 3.4, .75, [10.4, 1.18, 8.4, .31, 1.7], 6.4, 1.5, .9, 2500),
  'truk-sampah': mobil('Truk Wangi', 21.5, 2.7, 42, 4800, 2.8, .3, [10.4, 1.14, 8.2, .32, 1.7], 6, 1.8, .8, 2500),
  // ---- on two wheels. Capung and Belalang stay as they are, so both have the same top speed, and Jangkrik and Tawon Metik, which belong between them, share it
  siluman: motor('Siluman 250', 31, 8.6, 98, 160, .7, .7, [14.4, 2, 27, .13, 2.3], 9.4, 1, .55, 2.9, 2.6),
  mia: motor('Mia 160', 24, 8.4, 57, 115, .85, .3, [17, 1.87, 24, .09, 2.7], 8.6, 1.25, .85),
  belalang: motor('Belalang 125', 23, 7, 50, 110, 1, .4, SKUTER),
  jangkrik: { ...motor('Jangkrik', 22.3, 8, 49, 104, 1.6, .35, [16.8, 1.62, 21, .09, 3], 7.6, .15, 1.3, 1.6), langkah: .46 },
  'tawon-metik': motor('Tawon Metik', 21.6, 6, 44, 135, 1.5, .5, [15.6, 1.8, 21, .12, 2.5], 8, 1.15, .82),
  capung: motor('Capung 110', 20.9, 7, 50, 110, 1, .15, SKUTER),
  menang: motor('Menang 100', 19.4, 5.8, 42, 100, 1.45, .2, [15.8, 1.76, 22, .11, 2.7], 7.6, .05, 1.08),
  tawon: motor('Tawon Klasik', 17.6, 4.9, 32, 118, 1.8, .25, [15, 1.7, 21, .12, 2.6], 6.8, 1.2, .8, 1.5, 1.3),
  'tawon-lawas': motor('Tawon Lawas', 15.4, 4, 24, 105, 1.35, .15, [14.4, 1.62, 20, .13, 2.5], 6, 1.35, .78, 1.5, 1.5),
  'reksa-motor': motor('Motor Reksa', 23, 7, 50, 110, 1, .85, SKUTER),
  'dinas-motor': motor('Motor Dinas', 20.9, 7, 50, 110, 1, .35, SKUTER),
  ojek: motor('Motor Ojek', 20.9, 7, 50, 110, 1, .2, SKUTER),
  'motor-bakul': motor('Motor Bakul', 20.9, 7, 50, 110, 1, .15, SKUTER),
}
/** What the same key was called in an older game: saved games, missions and other modules may still use it. The old load car of everybody is a Juragan now; its shape lives on as `kopdes`. */
export const DULU: Record<string, string> = { pickup: 'juragan' }
/** Today's key for any key. */
export const kunci = (k: string) => (k in ANGKA ? k : DULU[k] ?? k)
/** The row of a vehicle. Something nobody has heard of drives like the family car. */
export const angka = (k: string): Angka => ANGKA[kunci(k)] ?? ANGKA.mpv
/** Somebody on a scooter weighs along with it. */
export const PENGENDARA = 70
/** What is lost with this much on the load floor: 1 empty, .5 when the load weighs as much as the vehicle. */
export const beban = (berat: number, muat = 0) => berat / (berat + muat)
