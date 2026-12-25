import type { Misi } from '../mission'

/* Juru parkir menata helm menurut warna. Tiga orang pulang dengan helm yang salah,
   dan yang punya helm kuping kucing bukan yang kamu kira. */
const misi: Misi = {
  id: 'helm-tukar', judul: 'Helm kuping kucing', pemberi: 'mas-bagyo', kapan: { sesudah: ['gunung-asli'], panas: 1 },
  tempat: { 'pinggir-pasar': { x: -198, z: 15, a: 0 }, 'parkiran-pasar': { x: -213, z: 15.8, a: 0 }, 'toko-semen': { x: 25.5, z: 134.2, a: Math.PI }, 'toko-paku': { x: -118.6, z: -38.5, a: Math.PI } },
  orang: {
    'mas-bagyo': { nama: 'Mas Bagyo', di: 'pinggir-pasar', rupa: { seed: 1801, kind: 'satpam', female: false, age: .35 } },
    'cak-supri': { nama: 'Cak Supri', di: 'parkiran-pasar', rupa: { seed: 1802, kind: 'parkir', female: false, age: .5 } },
    'pak-gito': { nama: 'Pak Gito', di: 'toko-semen', berani: .6, rupa: { seed: 1803, kind: 'jawara', female: false, age: .6 } },
    'mbak-tika': { nama: 'Mbak Tika', di: 'toko-paku', rupa: { seed: 1804, kind: 'pnshijau', female: true, age: .35 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mas-bagyo', obrolan: 'minta', tujuan: 'Ngobrol sama Mas Bagyo', cabang: { siap: 'parkiran', nanti: 'batal' }, hasil: { barang: 'helm kucing' } },
    { id: 'parkiran', titik: 'Dari pasar', jenis: 'bicara', dengan: 'cak-supri', obrolan: 'parkiran', tujuan: 'Tanya Cak Supri, juru parkirnya' },
    { id: 'kucing', jenis: 'serahkan', barang: 'helm kucing', ke: 'pak-gito', obrolan: 'mandor', tujuan: 'Balikin helm kucing ke Pak Gito, Jalan Biola', cabang: { kalem: 'proyek', ketawa: 'ribut' }, hasil: { barang: 'helm proyek' } },
    { id: 'ribut', jenis: 'hadapi', siapa: 'pak-gito', cara: 'lawan', tujuan: 'Pak Gito tersinggung. Hadapi', hasil: { pesan: 'Di helm proyeknya tertulis: Tika, Paku Mas.', pandangan: { warga: -1 } } },
    { id: 'proyek', titik: 'Dari toko semen', jenis: 'serahkan', barang: 'helm proyek', ke: 'mbak-tika', obrolan: 'insinyur', tujuan: 'Antar helm proyek ke Mbak Tika di Paku Mas', hasil: { barang: 'helm hitam' } },
    { id: 'hitam', jenis: 'serahkan', barang: 'helm hitam', ke: 'mas-bagyo', obrolan: 'kembali', tujuan: 'Pulangkan helm hitam ke Mas Bagyo', hasil: { uang: 45000, pandangan: { 'mas-bagyo': 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Padahal bawa tiga helm.' },
  sesudah: [
    { siapa: 'mas-bagyo', sapa: ['Orang bank tanya terus, kucingnya cuti, ya?', 'Aku sudah pesan satu. Kupingnya kelinci.'] },
    { siapa: 'cak-supri', sapa: ['Sekarang helm kuurutkan menurut abjad, Mas.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Mas Bagyo (malu): Mas, helmku tadi hitam polos. Keluar pasar jadi begini.
Kamu: Kuping kucing, Mas. Merah muda.
Mas Bagyo: Aku satpam bank. Tadi semua orang minta foto.
? Tak carikan yang asli -> bawa
? Cocok kok, Mas => nanti

== bawa
Mas Bagyo: Tanya Cak Supri, juru parkirnya. Helm kucingnya bawa sekalian.
=> siap

== parkiran
[kamera dua]
Cak Supri (bangga): Helm? Sudah kutata, Mas. Urut warna, biar indah.
Kamu: Yang punya jadi salah ambil semua, Cak.
Cak Supri: Tapi indah. Yang merah muda punya Pak Gito, mandor.
Cak Supri: Orangnya lagi beli semen di Jalan Biola.

== mandor
[kamera dua]
Kamu: Permisi, cari yang punya helm kucing.
Pak Gito (tegas): Saya. Ada yang lucu?
? Nggak, Pak. Gagah -> gagah
? Kupingnya, Pak. Kupingnya => ketawa

== gagah
Pak Gito (lunak): Hadiah istri. Di proyek nggak ada yang berani ketawa.
Pak Gito: Yang kupakai ini punya Mbak Tika, insinyurku. Dia di Paku Mas.
=> kalem

== insinyur
[kamera dua]
Mbak Tika (lega): Akhirnya! Seharian aku ngukur jembatan pakai helm satpam.
Kamu: Jembatannya aman, Mbak?
Mbak Tika: Aman. Yang lewat malah pada setor KTP.
Mbak Tika: Ini helmnya. Maaf agak pedas, tadi buat wadah cabai.

== kembali
[kamera dua]
Mas Bagyo (terharu): Nah, ini helmku! Kok baunya sambal?
Kamu: Habis dinas di jembatan, Mas.
Mas Bagyo (lirih): Tapi jujur, Mas. Yang kucing tadi belinya di mana?
`,
}
export default misi
