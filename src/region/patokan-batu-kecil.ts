import type { Landmark } from './patokan.ts'
import { griyaLapak, hotelBintang, kantorPos, kastilBasah, koperasiSusu } from './patokan-batu-kecil-gedung.ts'
import { bengkelMelek, candiLembah, gangWarna, garduMlaku, kiosSiji, rujakJudes } from './patokan-batu-kecil-tempat.ts'
import { alasCilik, gedungSeni, gerejaLereng, jalanSepi, pasarPindahan } from './patokan-batu-kecil-teduh.ts'
import { madrasah, masjidHalaman, masjidSekolah, pondokLereng } from './patokan-batu-kecil-ibadah.ts'
/** Smaller landmarks of the town district (importance 3 from A to O, and 2). Sizes: patokan-batu-ukuran.ts. */
export const BATU_KECIL: [RegExp, Landmark][] = [
  [/bintang setengah/i, hotelBintang], [/kastil basah/i, kastilBasah], [/griya lapak/i, griyaLapak], [/kantor pos nyusul/i, kantorPos], [/koperasi susu/i, koperasiSusu],
  [/melek bengi/i, bengkelMelek], [/candi lembah/i, candiLembah], [/gang warna/i, gangWarna], [/mlaku-?mlaku/i, garduMlaku], [/kios siji/i, kiosSiji], [/rujak judes/i, rujakJudes],
  [/alas cilik/i, alasCilik], [/gereja lereng/i, gerejaLereng], [/jalan sepi ayam/i, jalanSepi], [/gedung seni kosong/i, gedungSeni], [/pasar kembang pindahan/i, pasarPindahan],
  [/madrasah ngarep/i, madrasah], [/masjid halaman kota/i, masjidHalaman], [/masjid ngarep sekolah/i, masjidSekolah], [/pondok lereng/i, pondokLereng],
]
