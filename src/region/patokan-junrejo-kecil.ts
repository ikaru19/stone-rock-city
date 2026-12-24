import type { Landmark } from './patokan.ts'
import { LAHAN_KECIL } from './patokan-junrejo-kecil-lahan.ts'
import { TENANG_KECIL } from './patokan-junrejo-kecil-tenang.ts'
import { WARUNG_KECIL } from './patokan-junrejo-kecil-warung.ts'
import { BESAR_KECIL } from './patokan-junrejo-kecil-besar.ts'
import { JALAN_KECIL } from './patokan-junrejo-kecil-jalan.ts'
/** Smaller landmarks of the south-east (Kecamatan Junrejo), second round. Wanted ground, front and names: docs/peta-besar/patokan/selesai-junrejo.md. */
export const IJO_REJO_KECIL: [RegExp, Landmark][] = [...JALAN_KECIL, ...LAHAN_KECIL, ...TENANG_KECIL, ...WARUNG_KECIL, ...BESAR_KECIL]
