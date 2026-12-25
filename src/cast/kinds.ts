import { SIX } from './six'
import { STREET } from './street'
import { MARKET } from './market'
import { FOLK } from './folk'
import { VISITORS } from './visitors'
import { POWER } from './power'
import { SERVICE } from './service'
import { PLAYER as SELF } from './player'
import { WARGA_BARU } from './warga-baru'
import { GAYA } from './gaya'
import { SERAGAM } from './seragam'
import type { Recipe } from './types'

/** Everybody. The first six stay first: their place in this list is part of how passers-by are drawn. Newcomers only ever at the very end, and the order of these three groups stays as it is. */
const ALL = { ...SIX, ...STREET, ...MARKET, ...FOLK, ...VISITORS, ...POWER, ...SERVICE, ...SELF, ...WARGA_BARU, ...GAYA, ...SERAGAM }
export type Kind = keyof typeof ALL
export const CAST: Record<Kind, Recipe> = ALL
const NAMES = Object.keys(CAST) as Kind[]
/** The player: in CAST like everybody, but never drawn as a passer-by. */
export const PLAYER = 'perantau' satisfies Kind
/** Everybody who can be met on the street. */
export const KINDS: Kind[] = NAMES.filter(k => k !== PLAYER)
/** The seventeen who came last: castlab.ts can show them on their own. */
export const NEWCOMERS = Object.keys({ ...WARGA_BARU, ...GAYA, ...SERAGAM }) as Kind[]
/** Place in the list; it seeds how the versions of a type are drawn. */
export const noOf = (k: Kind) => NAMES.indexOf(k)
/** How many different people there are of each type, besides height and habits. */
export const VARIANTS = 12
