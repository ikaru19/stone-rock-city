import type { Landmark } from './patokan.ts'
import { JALAN, JALAN_UKURAN } from './patokan-bumiaji-jalan.ts'
import { RUMAH, RUMAH_UKURAN } from './patokan-bumiaji-rumah.ts'
import { TAMAN, TAMAN_UKURAN } from './patokan-bumiaji-taman.ts'
import { KECIL_UKURAN } from './patokan-bumiaji-kecil.ts'
import { DINAS_UKURAN } from './patokan-bumiaji-dinas.ts'
/** Landmarks of the north and the east, see docs/peta-besar/patokan/selesai-bumiaji.md. Found by the name on the plot. */
export const BUMI_ADEM: [RegExp, Landmark][] = [...JALAN, ...RUMAH, ...TAMAN]
/** Two places stand on both lists; the design of the town district comes first in patokan.ts, so its size counts (patokan-batu-ukuran.ts), not one of ours. */
const TOWN = /gapura oyot|kembang sakdalan/i
/** name, wanted width along the road, wanted depth, smallest width, smallest depth: for the map team and the tests. */
export const UKURAN: [string, number, number, number, number][] = [...JALAN_UKURAN, ...RUMAH_UKURAN, ...TAMAN_UKURAN, ...KECIL_UKURAN, ...DINAS_UKURAN].filter(q => !TOWN.test(q[0]))
