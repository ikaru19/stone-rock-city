import type { Ctx } from './house-parts.ts'
import type { Ground } from './fields.ts'
import { type Isi, Jalur, type Opsi, type Ruas, muka } from './pinggir-alat.ts'
import { kebunBibit, kiosBunga, median, pagarTanaman, pohonJalan, tepiLadang } from './pinggir-tanam.ts'
import { lapakApel, lapakJagung, lapakSayur, pklMalam, warungLembah } from './pinggir-lapak.ts'
import { aspal, baliho, gapura, halte, kabel, kerb, lampuJalan, pagar, papanArah, posPolisi, poster, rangka, rel, selokan, setrum, spanduk, tembok, tikungan, umbul } from './pinggir-jalan.ts'
import { halamanPasar } from './pasar.ts'
import { caloVila, hotel, olehOleh, vila } from './pinggir-tempat.ts'

/* ------------------------------------------------------------------ *
 *  ROADSIDE KIT: what stands along the big roads and tells you where  *
 *  you are. One function per kind; each gets a stretch of roadside    *
 *  (pinggir-alat.ts, Ruas) and fills it. Two ways to use it:          *
 *   1. Square.pinggir: strips that follow road, bend and slope;       *
 *   2. a plot whose name starts with a kind ("hotel: Betah Lama"):    *
 *      the front of the plot becomes the strip, on level ground.      *
 *  Which road gets what: docs/peta-besar/patokan/pinggir.json, turned *
 *  into strips by pinggir-rencana.ts.                                 *
 * ------------------------------------------------------------------ */
export const PINGGIR: Record<string, Isi> = {
  'muka-pasar': halamanPasar, 'kios-bunga': kiosBunga, bibit: kebunBibit, 'lapak-apel': lapakApel, 'lapak-sayur': lapakSayur, 'warung-lembah': warungLembah, 'lapak-jagung': lapakJagung, 'pkl-malam': pklMalam, 'oleh-oleh': olehOleh, hotel, vila, 'calo-vila': caloVila,
  pohon: pohonJalan, median, ladang: tepiLadang, 'pagar-tanaman': pagarTanaman, tembok, pagar, rel, tikungan, selokan, kerb, gapura, halte, baliho, spanduk, poster, umbul, 'papan-arah': papanArah, kabel, setrum, rangka, 'pos-polisi': posPolisi, lampu: lampuJalan, aspal,
}
/** Fills one stretch of roadside. */
export function pinggir(c: Ctx, q: Ruas) { const go = PINGGIR[q.k]; if (!go) { c.unknown.add('pinggir: ' + q.k); return } if (q.p.length < 2) return; const j = new Jalur(c, q); if (j.L > .5) go(c, j) }

/* ================= the same kinds as designs for plots ================= */
type Landmark = (c: Ctx, g: Ground) => void
/** Plot named "kind: words for the board / smaller words". */
const lewatNama: Landmark = (c, g) => { const m = /^([a-z-]+)\s*:?\s*([^/]*)(?:\/(.*))?$/i.exec(g.name)!, k = m[1].toLowerCase(), o: Opsi = {}; if (m[2].trim()) o.nama = m[2].trim(); if (m[3]?.trim()) o.sub = m[3].trim().toUpperCase(); const j = muka(c, g, k, o); PINGGIR[k](c, j) }
/** Landmarks that are nothing but a stretch of roadside. Whoever builds one of them properly wins: this list comes last in patokan.ts. */
const jadi = (k: string, o: Opsi = {}, more?: Landmark): Landmark => (c, g) => { PINGGIR[k](c, muka(c, g, k, o)); more?.(c, g) }
const SEDERET: [RegExp, Landmark][] = [
  [/kembang sakdalan/i, jadi('kios-bunga', { nama: 'KEMBANG SAKDALAN', sub: 'SEMUA MEKAR, KECUALI REZEKI' })], [/mantol loro/i, jadi('warung-lembah', { nama: 'MANTOL LORO', sub: 'YANG SATU DIPINJAM' })], [/warung tutup sak deret/i, jadi('warung-lembah', { tutup: 'ya' })],
  [/lorong seragam/i, jadi('pohon', { jenis: 'gelang' })], [/lorong wit/i, jadi('pohon', { jenis: 'kaki-putih', miring: .12 })], [/lorong trembesi/i, jadi('pohon', { jenis: 'trembesi' })], [/kelok kabut/i, jadi('pohon', { jenis: 'pinus' })], [/tanjakan kopling/i, jadi('tikungan', { nama: 'GIGI SATU', sub: 'KOPLING SUDAH DIPERINGATKAN' })], [/jurang mak tratap/i, jadi('rel', { jenis: 'hitam-putih' })],
  [/halte nangka/i, jadi('halte', { buah: 'nangka' })], [/halte wortel/i, jadi('halte', { buah: 'wortel' })], [/pos jambu/i, jadi('halte', { buah: 'jambu', nama: 'POS JAMBU', sub: 'YANG JAGA LAGI KE BELAKANG' })],
  [/lapak kantong kuning/i, jadi('lapak-apel', { nama: 'KANTONG KUNING', sub: 'ISINYA APEL, JANGAN KHAWATIR' })], [/juragan kol/i, jadi('lapak-sayur', { nama: 'JURAGAN KOL', sub: 'BUKAN KOL YANG DITELEPON' })], [/deretan .?asli/i, jadi('oleh-oleh', { nama: 'YANG ASLI', sub: 'YANG LAIN JUGA ASLI' })], [/kripik sak gudang/i, jadi('oleh-oleh', { nama: 'KRIPIK SAK GUDANG', sub: 'GUDANGNYA IKUT DIJUAL' })], [/oleh-oleh sak kampung/i, jadi('oleh-oleh', { nama: 'OLEH-OLEH SAK KAMPUNG', sub: 'KAMPUNGNYA PINDAH KE SINI' })],
  [/median cekak/i, jadi('median', { isi: 'merah' })], [/watu ngadeg/i, jadi('tembok', { jenis: 'hitam', tinggi: 3.4 })], [/cemara peng-?pengan/i, jadi('pohon', { jenis: 'araukaria' })], [/papan disponsori/i, jadi('baliho', { nama: 'PAPAN INI DISPONSORI', sub: 'OLEH PAPAN DI SEBELAHNYA' })], [/kampung anggrek/i, jadi('kios-bunga', { nama: 'ANGGREK SAK KAMPUNG', sub: 'YANG MEKAR CUMA KALAU ADA TAMU' })],
]
export const SEPANJANG: [RegExp, Landmark][] = [[new RegExp(`^(${Object.keys(PINGGIR).join('|')})(\\s*:|$)`, 'i'), lewatNama], ...SEDERET]
export type { Ruas }
