import { ROADS } from '../layout'
import { smoothLine } from '../util'
import { MODE } from './land'
import type { RegionRoads } from './land'
/** Streets of the old plan that leave the part of town drawn by world.ts. The land draws the rest of them, so kampung and street fit together. */
export const RUNS_ON: string[] = []
export const oldRoads = (): RegionRoads['roads'] => ROADS.filter(r => !MODE.templat && RUNS_ON.includes(r.id)).map(r => ({ id: 'lama-' + r.id, name: r.name, spoken: 'Tanjakan Kebun Apel', kind: 'street', w: r.w, walk: 0, district: 'Kampung Kebun Apel', p: smoothLine(r.pts, 3).map(q => [q[0], 0, q[1]]) /* the height comes from the old plan, see Land */ })) as unknown as RegionRoads['roads']
