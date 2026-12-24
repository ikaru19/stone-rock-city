import type { Spec } from './vehicles'
/* ------------------------------------------------------------------ *
 *  VEHICLES WITH A JOB: the numbers. Size, power, what they are like  *
 *  to steer and where the driver sits. vehicles.ts, rides.ts,         *
 *  crash.ts and cabin.ts take their own part from here; the bodywork  *
 *  is in dinas-bodi.ts, where they stand is in region/dinas.ts.       *
 * ------------------------------------------------------------------ */
/** The same as `Lay` in cabin.ts. */
type Lay = { hz: number; hy: number; rec: number; wz: number; wy: number; tilt: number; r: number; pedal: number; rows: number[]; bench?: boolean; cloth: string; insert: string; card: string; dash: string }
export type Suara = 'ambulans' | 'damkar' | 'reksa'
export type Dinas = {
  /** made from the everyday models, or a shape of its own */ spec: (s: Record<string, Spec>) => Spec
  /** as in CARS of rides.ts: name, top speed (m/s), pull, power per ton, weight, how hard to start */ ride: [string, number, number, number, number, number]
  /** as in FEEL of rides.ts: bite, grip, hold, wait, swing */ feel: [number, number, number, number, number]
  /** left out: the inside of the model it is made from */ lay?: Lay; sirene?: Suara
}
/** Cab in front, load behind it, high on its wheels. One shape for all three lorries. */
const TRUK: Spec = { L: 5.7, W: 1.92, H: 2.24, sill: .42, belt: 1.32, hood: 1.18, tail: 1.12, R: .4, zf: 1.88, zr: -1.55, g: [1.02, 2.58, 1.06, 2.3], win: [[2.42, 1.2]], gaps: [2.48, 1.1], bow: .05, rc: .2, rl: .16, rcb: .06, rlb: .06, roof: .88, lamp: [.08, .5], pillar: 'paint', arch: 'black', van: true, bed: true, truk: true, grille: .42, deck: .98, door: 1.72, tyre: .24 }
const KABIN: Lay = { hz: 1.68, hy: .97, rec: 6, wz: .37, wy: .31, tilt: .74, r: .21, pedal: .56, rows: [], cloth: '#4b4d50', insert: '#5c5f62', card: '#6a6c6e', dash: '#2e3032' }
export const DINAS: Record<string, Dinas> = {
  'reksa-mobil': { spec: s => ({ ...s.mpv, like: 'mpv' }), ride: ['Mobil Reksa', 31.5, 5.2, 84, 1350, .85], feel: [13.8, 1.45, 10.5, .2, 2.2], sirene: 'reksa' },
  'dinas-mobil': { spec: s => ({ ...s.mpv, like: 'mpv', plate: '#b3201c' }), ride: ['Kunker', 30.8, 5, 80, 1300, .6], feel: [13.8, 1.42, 10.5, .21, 2.2] },
  'pikap-sayur': { spec: s => ({ ...s.pickup, like: 'pickup' }), ride: ['Juragan Sayur', 26.5, 3.9, 56, 1550, .3], feel: [13, 1.26, 8.6, .22, 2.5] },
  ambulans: {
    spec: () => ({ L: 4.9, W: 1.8, H: 2.14, sill: .3, belt: 1.14, hood: 1.02, tail: 1.14, R: .33, zf: 1.56, zr: -1.42, g: [-2.2, 2.02, -2.22, 1.4], win: [[1.86, .92], [.72, -.3]], gaps: [1.92, .85, -.42], bow: .08, rc: .26, rl: .22, rcb: .16, rlb: .16, roof: .87, lamp: [.1, .62], pillar: 'paint', arch: 'paint', van: true, grille: .34, door: 1.3 }),
    ride: ['Ambulans Sabar', 29.5, 4.4, 72, 2100, .5], feel: [12.6, 1.34, 9.6, .23, 2.1], sirene: 'ambulans',
    lay: { hz: 1.28, hy: .86, rec: 7, wz: .37, wy: .3, tilt: .72, r: .2, pedal: .56, rows: [], cloth: '#3f6f78', insert: '#4f8590', card: '#d9dcd8', dash: '#3a3d40' },
  },
  minibus: {
    spec: () => ({ L: 5.6, W: 1.88, H: 2.26, sill: .32, belt: 1.16, hood: 1.02, tail: 1.16, R: .34, zf: 1.84, zr: -1.62, g: [-2.55, 2.36, -2.57, 1.7], win: [[2.2, 1.22], [1.02, -.02], [-.14, -1.18], [-1.3, -2.36]], gaps: [2.26, 1.12, -.08], bow: .08, rc: .26, rl: .22, rcb: .16, rlb: .16, roof: .87, lamp: [.1, .62], pillar: 'paint', arch: 'paint', van: true, grille: .36, door: 1.6 }),
    ride: ['Rombongan', 27.5, 3.7, 60, 2350, .35], feel: [12, 1.28, 9.2, .25, 2],
    lay: { hz: 1.6, hy: .9, rec: 7, wz: .37, wy: .3, tilt: .72, r: .2, pedal: .56, rows: [.42, -.52, -1.5], cloth: '#7a3b34', insert: '#a4574b', card: '#cfc3ab', dash: '#4a443c' },
  },
  damkar: { spec: () => ({ ...TRUK, box: [1.1, 2.2, -2.8, .88], tall: 2.5 }), ride: ['Jago Padam', 25, 3.2, 52, 5400, .55], feel: [10.6, 1.18, 8.6, .3, 1.7], lay: { ...KABIN, cloth: '#5a2a26', insert: '#7c3a34' }, sirene: 'damkar' },
  'truk-sampah': { spec: () => ({ ...TRUK, box: [1.1, 2.15, -2.8, .88], tall: 2.5 }), ride: ['Truk Wangi', 21.5, 2.7, 42, 4800, .3], feel: [10.4, 1.14, 8.2, .32, 1.7], lay: { ...KABIN, cloth: '#5d6a3c', insert: '#73824b' } },
  'truk-hijau': { spec: () => ({ ...TRUK, tail: 1.5, box: [1.1, 2.62, -2.8, .88], tall: 2.68 }), ride: ['Truk Ijo', 23, 3, 48, 5000, .75], feel: [10.4, 1.18, 8.4, .31, 1.7], lay: { ...KABIN, cloth: '#4a5038', insert: '#5b6345', card: '#5c6347', dash: '#33372a' } },
}
/** Circles along the middle of a long vehicle: three for a car as before, more as soon as a pole would fit between them. `m`: how far out the last one is, `r` its radius. */
export const deret = (m: number, r: number, close: number) => { const n = Math.max(1, Math.ceil(m / (r * close))); return Array.from({ length: n * 2 + 1 }, (_, i) => m - (m * i) / n) }
