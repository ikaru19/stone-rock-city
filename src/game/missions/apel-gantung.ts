import type { Misi } from '../mission'

/* Wisata petik apel yang apelnya sudah habis dipetik. Beli apel di kota,
   gantung lagi di pohon sebelum rombongan bis datang. */
const misi: Misi = {
  id: 'apel-gantung', judul: 'Petik apel sendiri', pemberi: 'pak-tunggul', kapan: { sesudah: ['sambal-rahasia'], jam: [6, 17], panas: 1 },
  tempat: { 'lapak-apel': { x: -48.4, z: 134.2, a: Math.PI }, 'gerbang-kebun': { x: -1013, z: 596.5, a: -.95 }, 'pohon-satu': { x: -1018.6, z: 586.4 }, 'pohon-dua': { x: -1026.4, z: 572.7 }, 'pohon-tiga': { x: -1036, z: 558.8 } },
  orang: {
    'pak-tunggul': { nama: 'Pak Tunggul', di: 'lapak-apel', rupa: { seed: 2001, kind: 'petani', female: false, age: .6 } },
    'bu-endah': { nama: 'Bu Endah', di: 'gerbang-kebun', rupa: { seed: 2002, kind: 'rombongan', female: true, age: .5 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'pak-tunggul', obrolan: 'minta', tujuan: 'Ngobrol sama Pak Tunggul', cabang: { siap: 'kulakan', nanti: 'batal' } },
    { id: 'kulakan', jenis: 'beli', barang: 'apel', harga: 25000, di: { x: -45.6, z: 134.4 }, tujuan: 'Beli apel sekeranjang' },
    { id: 'satu', titik: 'Dari lapak apel', jenis: 'tunggu', detik: 6, di: 'pohon-satu', waktu: 320, habis: 'Bisnya keburu datang. Pohonnya masih gundul.', tujuan: 'Gantung apel di kebun Agro Cap Wis Kepethik' },
    { id: 'dua', titik: 'Dari pohon pertama', jenis: 'tunggu', detik: 6, di: 'pohon-dua', sambil: 'kerja', waktu: 60, habis: 'Bisnya datang. Yang berbuah baru satu pohon.', tujuan: 'Gantung apel di pohon kedua' },
    { id: 'tiga', jenis: 'tunggu', detik: 6, di: 'pohon-tiga', waktu: 60, habis: 'Bisnya datang. Pohon ketiga masih gundul.', tujuan: 'Gantung apel di pohon ketiga' },
    { id: 'rombongan', titik: 'Dari kebun apel', jenis: 'bicara', dengan: 'bu-endah', obrolan: 'rombongan', tujuan: 'Sambut rombongan di gerbang kebun', hasil: { uang: 110000, pandangan: { 'pak-tunggul': 2 } }, lanjut: 'selesai' },
  ],
  sesudah: [{ siapa: 'pak-tunggul', sapa: ['Besok musim jeruk, Mas. Benangnya masih banyak.', 'Rombongan kemarin minta bibit pohon benang.'] }],
  obrolan: `
== minta
[kamera dua]
Pak Tunggul (berbisik): Mas, aku punya wisata petik apel. Masalahnya cuma satu.
Kamu: Apa, Pak?
Pak Tunggul: Apelnya sudah dipetik semua. Rombongan bis datang hari ini.
? Terus apelnya digantung lagi? -> benang
? Aku nggak ikut-ikut, Pak => nanti

== benang
Pak Tunggul (senang): Nah, sampeyan cepat paham! Beli sekeranjang di lapak ini.
Pak Tunggul: Gantung di tiga pohon. Benangnya hijau, biar alami.
=> siap

== kerja
Kamu: Baru kali ini aku lihat apel berangkat kerja.

== rombongan
[kamera dua]
Bu Endah (kagum): Apelnya mengilap semua! Tapi kok ada stikernya?
? Varietas baru, Bu -> varietas
? Itu stiker sensus, Bu -> sensus

== varietas
Bu Endah: Oh ya? Namanya apa?
Kamu: Apel Kulakan, Bu. Langka.
-> petik

== sensus
Bu Endah: Wah, dinasnya rajin.
-> petik

== petik
Bu Endah: Saya petik satu, ya. Lho, benangnya ikut.
Kamu: Itu akar gantungnya, Bu.
Bu Endah (manggut): Oh, organik.
`,
}
export default misi
