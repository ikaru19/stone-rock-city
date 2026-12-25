/**
 * Every kind of thing the plot tool may put on the map, with the three answers of docs/peta-besar/ATURAN-BENDA.md. No three.js in here: the game, the workers and the tools in scripts/peta read the same table.
 * h = height of what is drawn (the height of one single thing in the file may differ a little and wins), r = radius at the foot, 0 = flat, nobody notices it.
 * kena = what happens when a vehicle hits it: mental (flies away), patah (breaks off), goyang (shakes and holds), menahan (holds like a wall), datar (nothing there to hit).
 */
export type Kena = 'mental' | 'patah' | 'goyang' | 'menahan' | 'datar'
export type Benda = { h: number; r: number; kena: Kena; /** what it is, for the one who draws it */ apa: string }
export const BENDA: Record<string, Benda> = {
  'lampu-gang': { h: 3.2, r: .06, kena: 'goyang', apa: 'lampu di tiang pipa kecil atau di tembok, di sisi got' },
  'bak-sampah': { h: 1.1, r: .7, kena: 'menahan', apa: 'bak semen tempat gerobak sampah menumpahkan isinya' },
  'gerobak-sampah': { h: 1.1, r: .55, kena: 'mental', apa: 'gerobak dorong hijau' },
  sumur: { h: .75, r: .6, kena: 'menahan', apa: 'bibir sumur, kerekan kayu di atasnya' },
  tandon: { h: 5, r: 1.1, kena: 'menahan', apa: 'tangki air warna di atas rangka besi' },
  'bak-air': { h: .9, r: .38, kena: 'menahan', apa: 'bak air semen di pojok halaman, bisa dipijak untuk naik ke tembok' },
  tangga: { h: 1.9, r: .35, kena: 'goyang', apa: 'tangga kayu pendek yang disandarkan, puncaknya bisa dipijak' },
  resapan: { h: 0, r: 0, kena: 'datar', apa: 'tutup sumur resapan, rata dengan gang' },
  bangku: { h: .45, r: .55, kena: 'mental', apa: 'bangku bambu panjang' },
  'papan-dijual': { h: 1.5, r: .1, kena: 'patah', apa: 'papan DIJUAL TANPA PERANTARA' },
  'papan-proyek': { h: 2.2, r: .12, kena: 'patah', apa: 'papan izin bangunan, tanggal selesainya sudah lewat' },
  bata: { h: .9, r: .7, kena: 'menahan', apa: 'tumpukan bata' },
  pasir: { h: .7, r: 1.1, kena: 'menahan', apa: 'gundukan pasir, ada bekas kaki kucing' },
  net: { h: 1.55, r: .08, kena: 'patah', apa: 'net bulu tangkis, panjang 6,1 m searah a' },
  gawang: { h: 2, r: .1, kena: 'goyang', apa: 'gawang kecil, lebar 3 m searah a' },
  'pohon-besar': { h: 20, r: 1.4, kena: 'menahan', apa: 'pohon tua sangat besar, akarnya kelihatan' },
  'pohon-buah': { h: 5, r: .18, kena: 'menahan', apa: 'pohon mangga, alpukat, atau nangka' },
  jeruk: { h: 2.6, r: .1, kena: 'goyang', apa: 'pohon jeruk' },
  apel: { h: 2.4, r: .1, kena: 'goyang', apa: 'pohon apel' },
  pisang: { h: 3.4, r: .3, kena: 'patah', apa: 'rumpun pisang' },
  kelapa: { h: 9, r: .16, kena: 'menahan', apa: 'pohon kelapa' },
  bambu: { h: 9, r: .9, kena: 'menahan', apa: 'rumpun bambu' },
  kamboja: { h: 3.6, r: .16, kena: 'menahan', apa: 'pohon kamboja di makam' },
  semak: { h: .8, r: .35, kena: 'goyang', apa: 'semak pagar' },
}
/** Names the house data uses. The plot tool never writes any other. */
export const TIPE = ['kali', 'kampung', 'joglo-desa', 'tumbuh', 'ruko', 'warung', 'kos', 'vila', 'perumahan', 'tempe', 'kandang', 'bibit', 'bengkel', 'bengkel-mobil', 'lumbung', 'langgar', 'pos-ronda', 'balai'] as const
export const ATAP = ['pelana', 'pelana-depan', 'limasan', 'dak', 'seng'] as const
export const BEKAS = ['jemuran', 'sangkar', 'pot', 'kayu-bakar', 'rak-tempe', 'galon', 'sepeda', 'motor', 'ayam', 'bangku', 'karung', 'ember', 'ban', 'antena', 'jagung', 'mainan', 'peti-sayur', 'bunga', 'kaleng-susu', 'parabola', 'bambu', 'helm', 'sapu', 'jala', 'genteng'] as const
