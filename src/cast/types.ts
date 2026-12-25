import type * as THREE from 'three'
import type { Look } from '../people'
import type { Trade } from '../game/shops'
import type { Mould } from './mould'
import type { Brush, Cloth } from './brush'
import type { FaceLook } from './paint'
import type { Air } from './air'
import type { BuildName, FaceName } from './mix'
import type { ManeName } from './manes'

/** The rows of the list in docs/arah-game.md. */
export type Group = 'Jalanan' | 'Pasar dan toko' | 'Warga' | 'Pendatang' | 'Dunia hitam' | 'Petugas' | 'Pemain'
/** Everybody who can be met on the street. The player is not one of them. */
export const GROUPS: Group[] = ['Jalanan', 'Pasar dan toko', 'Warga', 'Pendatang', 'Dunia hitam', 'Petugas']
/** Where a type is normally found. */
export type Place = 'jalan' | 'terminal' | 'pasar' | 'toko' | 'alun-alun' | 'kampung' | 'sekolah' | 'kampus' | 'kebun' | 'proyek' | 'bengkel' | 'wisata' | 'taman' | 'kafe' | 'kantor' | 'musholla' | 'lereng'
export type Years = 'anak' | 'muda' | 'dewasa' | 'tua'

/** Colours of one person. a = main garment, b = second, c = trousers or skirt, d = accent; print = which drawing; cut = which version of the clothes. */
export type Colours = { v?: number; skin: string; hair: string; a: string; b: string; c: string; d: string; shoe: string; print: number; cut: number }
/** One person, put together from parts. Everything that shapes or paints it is in here, so the same numbers always give the same person. */
export type Paints = Colours & { v: number; female: boolean; age: number; years: Years; build: BuildName; face: FaceName | null; mane: ManeName; glasses: boolean; tache: FaceLook['tache']; goatee: number; fat: number }
/** Five colours that fit together: main garment, second, trousers or skirt, accent, shoes. */
export type Set5 = [a: string, b: string, c: string, d: string, shoe: string]
/** What a type may be mixed from. */
export type Mix = {
  /** share of women, 0..1 */ women: number; years: Years[]; builds: BuildName[]; faces?: FaceName[]; /** hair and head coverings for men and for women */ men: ManeName[]; ladies?: ManeName[]
  /** at least six sets of clothes colours */ sets: Set5[]; prints: number; cuts: number; /** so many in a row wear the same shirt (colours a and d, print): a family, a group */ team?: number; /** he, she, he, she */ pairs?: boolean; /** always the person of `first`, only in other clothes */ same?: boolean; /** share with glasses, moustache */ glasses?: number; tache?: number
  /** the person you meet first */ first: Partial<Paints> }

/** Helper bones for loose cloth and things to carry, added behind the 21 of the skeleton: parent and place in the rest pose. */
export type Extra = [number, number, number, number][]
export type Stance = Partial<{ stride: number; arms: number; sway: number; stoop: number; wide: number; bounce: number; toe: number; crouch: number }>
/** Something carried, on its own helper bone (number in `extra`). It goes away when that hand is needed. */
export type Gear = { name: string; bones: number[]; hand: 'L' | 'R' | 'both' | ''; /** only some of them have it */ if?(q: Paints): boolean }

/** Lines of its own for one occasion. The names are those of the lists in combat.ts and heat.ts, plus hai (somebody stops in front of it), tabrak (somebody walks into it), todong (begs with a weapon in front of it), grateful (lifted up again) and jual (calls customers). A few modules ask for more, see seragam.ts. */
export type Says = Partial<Record<string, readonly string[]>>

export type Recipe = {
  label: string; note: string; female: boolean; age: number; height: [number, number]; /** half the width between the shoulder joints */ ax: number; head: Look['head']; outfit: NonNullable<Look['outfit']>
  /** what it says instead of what everybody says: greeted, bumped into, hit, threatened, helped, ... (game/ucapan.ts) */ says?: Says; /** in a fight: how strong besides its build, how much breath it starts with (0..1) */ grit?: { might?: number; breath?: number }
  group: Group; /** when it is out and about, [from, to] in hours, may pass midnight */ hours: [number, number][]; places: Place[]; /** 0 runs from trouble, 1 walks towards it */ brave: number
  /** kinds of shop it can stand behind; empty = none */ keeps: Trade[]; /** how common it is in an ordinary street */ share: number; kid?: boolean
  /** hand-picked people first; passers-by are drawn from `more` */ paints?: Colours[]; more?: { skin: string[]; hair: string[]; a: string[]; b: string[]; c: string[]; d: string[]; shoe: string[]; prints: number; cuts: number }
  /** or a full mix of parts */ mix?: Mix
  shape(m: Mould, q: Paints, fat: number): void; /** the folds of its clothes; one landscape for everybody with the same `drape` */ folds(c: Cloth, q: Paints): void; drape?(q: Paints): string; paint(b: Brush, q: Paints, c: Cloth): void
  style: Required<Stance>; air: Air; headScale?: number; extra?: Extra | ((q: Paints) => Extra); gear?: Gear[]
  /** places the helper bones once everything else has its pose; swing = how far loose things trail, t = seconds */ hang?(b: THREE.Bone[], x: THREE.Bone[], swing: number, t: number): void
}
