import type { Ctx } from './house-parts.ts'
import type { Ground } from './fields.ts'
import { TIMUR } from './patokan-timur.ts'
import { BARAT } from './patokan-barat.ts'
import { BATU } from './patokan-batu.ts'
import { warungSidak } from './patokan-batu-warung.ts'
import { IJO_REJO } from './patokan-junrejo.ts'
import { IJO_REJO_KECIL } from './patokan-junrejo-kecil.ts'
import { BUMI_ADEM } from './patokan-bumiaji.ts'
import { BATU_KECIL } from './patokan-batu-kecil.ts'
import { BUMI_ADEM_KECIL } from './patokan-bumiaji-kecil.ts'
import { BATU_SISA } from './patokan-batu-sisa.ts'
import { TAMBAH_TENANG } from './patokan-tambah-tenang.ts'
import { BALAI } from './patokan-balai.ts'
import { POM } from './patokan-pom.ts'
import { DINAS } from './patokan-bumiaji-dinas.ts'
import { SEPANJANG } from './pinggir.ts'
import { BANGSAL } from './bangsal.ts'
/* ------------------------------------------------------------------ *
 *  LANDMARKS: what people name when they tell you the way. One design *
 *  per place, found by the name on the plot. Two files, so that two   *
 *  builders can work at the same time.                                *
 * ------------------------------------------------------------------ */
export type Landmark = (c: Ctx, g: Ground) => void
export const LANDMARKS: [RegExp, Landmark][] = [[/warung sidak/i, warungSidak], ...BANGSAL, ...DINAS, /* names that would fall to a neighbour's design */ ...TAMBAH_TENANG, ...BALAI, ...POM, ...BATU, ...IJO_REJO, ...BUMI_ADEM, ...TIMUR, ...BARAT, ...IJO_REJO_KECIL, ...BATU_KECIL, ...BUMI_ADEM_KECIL, ...BATU_SISA, /* strips along the road, last on purpose: a design of its own wins */ ...SEPANJANG]
export const landmark = (name: string) => LANDMARKS.find(([re]) => re.test(name))?.[1] ?? null
