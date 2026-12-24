import type { Spot } from '../game/types'
import { MODE } from './land'
/* ------------------------------------------------------------------ *
 *  TEMPLATE: the real streets at 78 percent with simple rows of       *
 *  houses, to feel the roads before the real map is done. Address     *
 *  /?peta=templat, made by scripts/peta/asli/templat.mjs. The normal  *
 *  game does not touch any of this. Goes away with the new map.       *
 * ------------------------------------------------------------------ */
const ask = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
export const TEMPLAT = (MODE.templat = ask.get('peta') === 'templat'), MAP = TEMPLAT ? '/peta-templat/' : '/peta/'
/** Good places to start, on the left side of the road and looking along it: name, x, z, direction. */
export const SPOTS: [string, number, number, number][] = TEMPLAT ? await fetch(MAP + 'titik.json').then(r => r.json()) : []
export const FIRST: Spot | null = TEMPLAT ? (([, x, z, a]) => ({ x, z, a }))(SPOTS[Number(ask.get('mulai') ?? 1) - 1] ?? SPOTS[0]) : null
