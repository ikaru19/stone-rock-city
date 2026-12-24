import type { Landmark } from './patokan.ts'
import { AIR, AIR_UKURAN } from './patokan-bumiaji-kecil-air.ts'
import { JALANAN, JALANAN_UKURAN } from './patokan-bumiaji-kecil-jalan.ts'
import { RUMAHAN, RUMAHAN_UKURAN } from './patokan-bumiaji-kecil-rumah.ts'
import { TAMANAN, TAMANAN_UKURAN } from './patokan-bumiaji-kecil-taman.ts'
/** The places of the north and east that came later: small ones, rows and gates. See docs/peta-besar/patokan/selesai-bumiaji.md. */
export const BUMI_ADEM_KECIL: [RegExp, Landmark][] = [...JALANAN, ...AIR, ...RUMAHAN, ...TAMANAN]
/** name, wanted width along the road, wanted depth, smallest width, smallest depth. */
export const KECIL_UKURAN: [string, number, number, number, number][] = [...JALANAN_UKURAN, ...AIR_UKURAN, ...RUMAHAN_UKURAN, ...TAMANAN_UKURAN]
