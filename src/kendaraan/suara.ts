import type { Suara } from './jenis'
/* ------------------------------------------------------------------ *
 *  ENGINES: what audio.ts does with its three tones. `f`: the lowest  *
 *  one in Hz from the throttle (0 to 1) and the speed (m/s).          *
 * ------------------------------------------------------------------ */
export type Mesin = {
  f(gas: number, v: number): number
  /** the three tones, times f */ nada: [number, number, number]
  /** how bright: Hz at rest, per Hz of f, and with the gas on */ terang: [number, number, number]
  /** how loud at rest and with the gas on */ keras: [number, number]
  /** slow thumping: how many times a second and how deep, 0 none. A lorry shakes, a two-stroke rattles */ getar?: [number, number]
  /** the thumping keeps time with the engine instead: this many beats for every turn of the lowest tone. One hears each stroke */ letup?: number; /** how hard a stroke is: a round swell, a sharp bang, or on and off */ pukul?: OscillatorType
  /** the three tones: how sharp. Leave it out for two saws and a square */ rupa?: [OscillatorType, OscillatorType, OscillatorType]; /** how much the exhaust rings at the edge of the filter, 1 is plain */ dering?: number
  /** a thin whistle beside it, belt and gears: Hz standing still, per m/s, with the gas on, and how loud against the engine */ siul?: [number, number, number, number]
}
const { min, max } = Math
/** Changes gear by itself: the tone climbs, falls back and climbs again. `g`: speeds at which the next one comes. */
const gigi = (g: number[], v: number) => { let i = 0; while (i < g.length - 1 && v > g[i]) i++; const a = i ? g[i - 1] * .55 : 0; return min(1.05, max(0, (v - a) / (g[i] - a))) }
export const SUARA: Record<Suara, Mesin> = {
  /** any car */ bensin: { f: (_g, v) => 34 + min(1, max(0, v < 6 ? v / 6 : v < 12 ? (v - 3) / 9 : (v - 6) / 18)) * 62, nada: [1, .5, 1.51], terang: [260, 7, 400], keras: [.035, .03] },
  /** small, new, polite */ halus: { f: (g, v) => 38 + gigi([5, 10, 17, 26, 40], v) * 58 + g * 5, nada: [1, .5, 2.01], terang: [220, 6, 300], keras: [.027, .025] },
  /** knocks at rest, hums on the road */ diesel: { f: (g, v) => 27 + gigi([4.5, 9, 15, 23, 40], v) * 48 + g * 4, nada: [1, .5, 2.02], terang: [330, 8, 420], keras: [.043, .032], getar: [13, .3] },
  /** shakes the cups in the kitchen */ truk: { f: (g, v) => 20 + gigi([3, 6, 10, 15, 26], v) * 38 + g * 5, nada: [1, .5, 1.5], terang: [240, 9, 380], keras: [.055, .042], getar: [8.5, .4] },
  /** no gears: today's scooter */ matik: { f: (g, v) => 50 + g * 34 + min(v, 21) * 3.1, nada: [1, .5, 1.51], terang: [260, 7, 400], keras: [.035, .03] },
  /** the belt first: the engine jumps to its pace with the gas and stays there, the whistle climbs with the road */ otomatis: { f: (g, v) => 40 + g * 46 * min(1, .45 + v / 9) + min(v, 24) * 1.7, nada: [1, .5, 2.01], terang: [240, 6, 460], keras: [.031, .03], letup: .5, pukul: 'sine', getar: [18, .18], dering: 1.6, siul: [310, 46, 260, .1] },
  /** the same trade in felt slippers */ metik: { f: (g, v) => 36 + g * 30 * min(1, .5 + v / 9) + min(v, 21) * 1.5, nada: [1, .5, 2.01], terang: [190, 4.5, 240], keras: [.028, .022], letup: .5, pukul: 'sine', getar: [16, .14], siul: [260, 34, 160, .07] },
  /** one small upright cylinder with four gears: tok, tok, tok */ bebek: { f: (g, v) => 34 + gigi([5, 9.5, 14.5, 24], v) * 62 + g * 9, nada: [1, .5, 1.5], terang: [240, 8, 340], keras: [.044, .034], letup: .25, pukul: 'sawtooth', getar: [9, .42], dering: 2.2 },
  /** a tin can full of bees */ duatak: { f: (g, v) => 58 + gigi([5.5, 11, 24], v) * 78 + g * 16, nada: [1, 1.99, 3.02], terang: [520, 6, 760], keras: [.028, .03], letup: .5, pukul: 'square', getar: [27, .4], dering: 4.5 },
  /** older, slower, and it misses a stroke now and then */ duatua: { f: (g, v) => 46 + gigi([4.6, 9.4, 20], v) * 62 + g * 12, nada: [1, 1.98, 3.05], terang: [430, 6, 520], keras: [.031, .028], letup: .29, pukul: 'square', getar: [21, .55], dering: 5 },
  /** one big stroke at a time and no silencer to speak of */ trail: { f: (g, v) => 44 + gigi([5, 9, 13.5, 19, 26], v) * 84 + g * 20, nada: [1, .5, 2.98], terang: [430, 9, 950], keras: [.05, .052], letup: .25, pukul: 'sawtooth', getar: [11, .55], dering: 2.6 },
  /** two small cylinders that only wake up high */ sport: { f: (g, v) => 60 + gigi([9, 14.5, 20, 26, 34], v) * 188 + g * 34, nada: [1, 2, 3.01], terang: [360, 7.5, 1100], keras: [.03, .046], rupa: ['sawtooth', 'sawtooth', 'sawtooth'], letup: .5, pukul: 'sine', getar: [30, .12], dering: 3.2, siul: [600, 38, 700, .05] },
}
