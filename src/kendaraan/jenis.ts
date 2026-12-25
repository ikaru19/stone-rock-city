import type * as THREE from 'three'
import type { Tukang } from '../dinas-bodi'
import type { Shell, Spec } from '../vehicles'
import type { V3 } from '../util'
import type { Kind } from '../cast'
/* ------------------------------------------------------------------ *
 *  WHAT A FAMILY FILE SAYS about its vehicles: shape, inside, seat,   *
 *  paints, people, price, sound. pribadi.ts, niaga.ts and motor.ts    *
 *  fill these in, daftar.ts puts them together. Only types in here.   *
 *  Everything that builds gets its tools handed to it (b, t), so no   *
 *  family file has to import vehicles.ts while that one still loads.  *
 * ------------------------------------------------------------------ */
/** The inside. hz, hy = hips of the driver; rec = how far the seat leans back (degrees); wz, wy = steering wheel seen from the hips; pedal = heels ahead of the hips; rows = hips of the seats behind; bench = two long ones facing each other instead. */
export type Lay = { hz: number; hy: number; rec: number; wz: number; wy: number; tilt: number; r: number; pedal: number; rows: number[]; bench?: boolean; cloth: string; insert: string; card: string; dash: string }
/** Trimmings of the common body in vehicles.ts. Leave one out and it is not there. */
export type Rias = {
  /** what is in the grille: three bars and a knob, one bar in the paint, upright chrome bars, two plain bars */ kisi?: 'palang' | 'lis' | 'tegak' | 'bilah'; /** half its width, metres */ lebar?: number
  /** tail lamps that climb up beside the rear window */ lampuTinggi?: boolean; /** rails on the roof */ rel?: boolean
  /** the left side door always stands open, with a real space behind it */ pintuBuka?: boolean; /** route board and ribs on the roof */ papan?: boolean; /** pale stripe round the body */ garis?: boolean
  /** black strip low on the side */ lis?: boolean; /** no roll bar behind the cab of a load car */ tanpaRol?: boolean
  /** inside: a box of tissues on the dashboard, a shelf under the rear window */ tisu?: boolean; rak?: boolean
}
/** What the fence calls it, what a whole one brings, and the lines on his board: [large, small]. */
export type Tadah = { sebut: string; harga: number; papan: [string, string][] }
/** Where the lamps are when a body is not made by the common builder: left side, the right one is its mirror image. */
export type Lampu = { head: V3; tail: V3 }
export type Mobil = {
  /** Borrows shape, trimmings, lettering and inside from this key until it has its own. Whatever stands here beside it wins. */ pinjam?: string
  spec?: Spec; rias?: Rias; lay?: Lay
  /** on top of the common body: t for simple solids, b for everything else */ bodi?(t: Tukang, s: Spec, b: Shell): void
  /** the whole body by itself, without the common builder. Same parts: paint, trim, glass, head, tail */ bangun?(b: Shell, s: Spec, t: Tukang): Lampu
  /** wheels of its own, middle at 0,0,0 with the outside towards +x */ roda?(b: Shell, R: number, w: number): void
  /** a picture for the painted sides, laid out as in PAINT_UV */ kulit?(s: Spec, i?: number): THREE.Texture | undefined; /** how many different paintings there are; `kulit` gets the number, buat.ts hands them out in turn */ ragam?: number
  /** the colour is part of the painting, so that letters can be white: painting i has the colour cat[i], and the paint under it is white */ lukis?: true
  /** more of the inside: t in car space, the driver sits at x = -.37 */ isi?(t: Tukang, s: Spec, l: Lay): void
  /** paints; one that stands here twice is seen twice as often */ cat: string[]
  /** who drives it, and who sits beside and behind them */ sopir: Kind[]; ikut: Kind[]
  /** how close its drivers follow: 1 as everybody, .4 sits on your bumper */ mepet?: number
  tadah?: Tadah; suara: Suara; /** it feeds children: nobody drags its driver out or beats on it, and it is not about when things get rough */ tenang?: boolean
  /** what may lie on the load floor, see muatan.ts; '' is empty. One that stands here twice is seen twice as often */ muatan?: string[]
}
/** Three pieces that move apart: everything that turns with the bars but not with the wheel, what turns with the wheel, and the rest. */
export type Bagian = 'rangka' | 'setang' | 'garpu'
export type Motor = {
  /** borrows the shape and how one sits on it from this key */ pinjam?: string
  /** today's scooter from vehicles.ts, with (true) or without the sporty face */ lama?: boolean
  /** wheel radius, axles, width; Rb: radius of the back wheel when it is another one; gaya 0 spokes of cast metal, 1 a plain steel disc */ roda?: { R: number; Rb?: number; zf: number; zr: number; lebar: number; gaya?: 0 | 1 }
  /** seat height; z of the hips; how far the back leans forward (radians) */ duduk?: { y: number; z: number; tunduk?: number }
  /** where the left hand goes; tilt of the steering head (radians, negative leans back) and a point on it */ setang?: { tangan: [number, number, number]; miring: number; kepala: [number, number, number] }
  /** where the left foot rests, sole; and where it goes on the road */ kaki?: { pijak: [number, number, number]; turun: [number, number] }
  /** where the side stand is hinged */ standar?: [number, number, number]
  /** height over bars, saddle and tail, for whoever climbs over a parked one */ tinggi?: [number, number, number]
  /** lamps, for blinkers and for the fence: middle of the front and back one */ lampu?: { depan: [number, number, number]; belakang: [number, number, number] }
  /** builds one of the three pieces in the space of the motorbike, without wheels and stand. c is the paint: use it, or multiples of it, so any paint can be mixed from two */ badan?(b: Shell, c: THREE.Color, bagian: Bagian): void
  /** wheels of its own, both sides seen */ velg?(b: Shell, R: number, w: number): void
  cat: string[]; /** who rides it: kind and how often */ naik?: readonly (readonly [Kind, number])[]
  tadah?: Tadah; suara: Suara; /** blue smoke from the exhaust, 0 to 1 */ asap?: number
  /** room for a second one: hips, left foot, and how often somebody sits there in the traffic, 0 to 1 */ bonceng?: { y: number; z: number; pijak: [number, number, number]; sering: number }
  /** middle of every mirror it has, left ones have x above 0 */ spion?: [number, number, number][]
  /** end of the exhaust, for the smoke */ knalpot?: [number, number, number]
}
/** Engines, see suara.ts. */
export type Suara = 'bensin' | 'halus' | 'diesel' | 'truk' | 'matik' | 'bebek' | 'duatak' | 'trail' | 'sport' | 'otomatis' | 'metik' | 'duatua'
