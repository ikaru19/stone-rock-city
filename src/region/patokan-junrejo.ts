import type { Landmark } from './patokan.ts'
import { GEDUNG } from './patokan-junrejo-gedung.ts'
import { TAMAN } from './patokan-junrejo-taman.ts'
import { KANTOR } from './patokan-junrejo-kantor.ts'
import { JALAN } from './patokan-junrejo-jalan.ts'
/** Landmarks of the south-east (Kecamatan Junrejo). Wanted ground, front and names: docs/peta-besar/patokan/selesai-junrejo.md. */
export const IJO_REJO: [RegExp, Landmark][] = [...JALAN, ...GEDUNG, ...TAMAN, ...KANTOR]
