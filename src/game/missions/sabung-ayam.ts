import type { Misi } from '../mission'

/* Membubarkan sabung ayam. Yang lari orangnya. Ayamnya tidak diapa-apakan dan pulang jalan kaki. */
const misi: Misi = {
  id: 'sabung-ayam', judul: 'Ayamnya akur', pemberi: 'bu-tatik', kapan: { sesudah: ['laci-warung'], jam: [7, 18], panas: 1 },
  tempat: { 'depan-lapangan': { x: -9, z: 403.5, a: 2.95 }, gelanggang: { x: -22, z: 417, a: 0 } },
  orang: {
    'bu-tatik': { nama: 'Bu Tatik', di: 'depan-lapangan', rupa: { seed: 1901, kind: 'ibu', female: true, age: .54 } },
    'cak-jalu': { nama: 'Cak Jalu', di: { x: -22, z: 419.6, a: Math.PI }, berani: .7, rupa: { seed: 1902, kind: 'bandar', female: false, age: .52 } },
    'pak-muntik': { nama: 'Pak Muntik', di: { x: -24.6, z: 417.6, a: 1.7 }, berani: 0, rupa: { seed: 1903, kind: 'sarung', female: false, age: .66 } },
    'mas-ribut': { nama: 'Mas Ribut', di: { x: -19.4, z: 417.6, a: -1.7 }, berani: 0, rupa: { seed: 1904, kind: 'bola', female: false, age: .3 } },
    'pak-slamet': { nama: 'Pak Slamet', di: { x: -23.6, z: 414.8, a: .6 }, berani: 0, rupa: { seed: 1905, kind: 'becak', female: false, age: .78 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'bu-tatik', obrolan: 'minta', tujuan: 'Ngobrol sama Bu Tatik', cabang: { mau: 'datangi', nanti: 'batal' } },
    { id: 'datangi', titik: 'Dari depan lapangan', jenis: 'pergi', ke: 'gelanggang', jarak: 11, tujuan: 'Datangi keramaian di tengah lapangan' },
    { id: 'cara', jenis: 'pilih', tujuan: 'Bubarkan pakai cara apa?', opsi: [{ teks: 'Teriak ada Reksa', lanjut: 'teriak' }, { teks: 'Tantang bandarnya', lanjut: 'tantang' }] },

    { id: 'teriak', jenis: 'bicara', obrolan: 'teriak', tujuan: 'Teriak yang kencang', bubar: ['cak-jalu', 'pak-muntik', 'mas-ribut', 'pak-slamet'], hasil: { dunia: { 'sabung-ayam': 'teriak' } }, lanjut: 'lepas' },
    { id: 'tantang', jenis: 'hadapi', siapa: 'cak-jalu', cara: 'lawan', sambil: 'tantang', tujuan: 'Hadapi Cak Jalu, bandarnya', bubar: ['cak-jalu', 'pak-muntik', 'mas-ribut', 'pak-slamet'], hasil: { dunia: { 'sabung-ayam': 'tantang' } } },

    { id: 'lepas', titik: 'Dari tengah lapangan', jenis: 'ambil', barang: 'kurungan ayam', di: 'gelanggang', tujuan: 'Buka kurungan ayamnya', hasil: { pesan: 'Dua ayamnya bangun, lalu jalan kaki pulang. Berdampingan.' } },
    { id: 'lapor', jenis: 'bicara', dengan: 'bu-tatik', obrolan: 'beres', tujuan: 'Lapor ke Bu Tatik', hasil: { uang: 60000, pandangan: { warga: 1, 'bu-tatik': 2 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Ayamnya nonton.' }, ditangkap: { teks: 'Kamu diamankan. Yang taruhan malah pulang.' },
  sesudah: [
    { siapa: 'bu-tatik', sapa: ['Lapangannya sekarang buat jemuran, Mas.', 'Ayamnya tadi lewat sini. Berdua lagi.'] },
    { siapa: 'pak-slamet', sapa: ['Aku nggak taruhan, Mas. Cuma megang uangnya.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Bu Tatik (kesal): Mas, lapangan itu tolong dibubarkan.
Kamu: Ada apa, Bu?
Bu Tatik: Sabung ayam. Ayamnya dua-duanya malah tidur.
Bu Tatik: Yang ribut orangnya. Jemuranku ikut ditaruhkan.
? Tak bubarkan, Bu -> syarat
? Nggak ikut-ikut, Bu => nanti

== syarat
Bu Tatik: Bandarnya Cak Jalu. Ayamnya jangan diapa-apakan, itu ayam tetangga.
=> mau

== teriak
Kamu (teriak): REKSA! ADA REKSA!
Cak Jalu (panik): Mana?! Bubar! Kopinya dibawa!
Pak Muntik (panik): Sandalku! Itu sandalku!

== tantang
Kamu: Cak, bubar. Ayamnya saja sudah tidur.
Cak Jalu (marah): Itu taktik, Mas! Taktik!

== beres
Bu Tatik (lega): Nah, sepi. Ayamnya gimana?
Kamu: Pulang sendiri, Bu. Berdua.
Bu Tatik: Lha iya, mereka itu akur. Yang musuhan yang punya.
Bu Tatik: Ini dari uang taruhan. Jemuranku menang.
`,
}
export default misi
