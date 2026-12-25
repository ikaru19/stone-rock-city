import type { Misi } from '../mission'

/* Dua jeriken susu dari koperasi, lomba sama waktu. */
const misi: Misi = {
  id: 'antar-susu', judul: 'Keburu jadi keju', pemberi: 'pak-sapto', kapan: { sesudah: ['antar-bunga'], jam: [5, 20], panas: 1 },
  tempat: { koperasi: { x: 508, z: 257, a: -.98 }, 'dapur-retno': { x: 193, z: 93, a: Math.PI }, 'depan-kedai': { x: 91, z: -45, a: -1.96 } },
  orang: {
    'pak-sapto': { nama: 'Pak Sapto', di: 'koperasi', rupa: { seed: 1401, kind: 'petani', female: false, age: .66 } },
    'bu-retno': { nama: 'Bu Retno', di: 'dapur-retno', rupa: { seed: 1402, kind: 'warung', female: true, age: .58 } },
    'mas-galih': { nama: 'Mas Galih', di: 'depan-kedai', rupa: { seed: 1403, kind: 'mahasiswa', female: false, age: .24 } },
  },
  kendaraan: { 'motor-susu': { nama: 'motor susu', jenis: 'motor', model: 'menang', warna: '#34557f', di: { x: 510.8, z: 262.6, a: .45 } } },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'pak-sapto', obrolan: 'minta', tujuan: 'Ngobrol sama Pak Sapto', cabang: { mau: 'muat', nanti: 'batal' } },
    { id: 'muat', titik: 'Dari koperasi susu', jenis: 'ambil', barang: 'jeriken Bu Retno', di: { x: 505.5, z: 253 }, tujuan: 'Ambil dua jeriken susunya', hasil: { barang: 'jeriken kedai' } },
    { id: 'motor', jenis: 'naik', apa: 'motor-susu', tujuan: 'Naik motor susu' },
    { id: 'kue', jenis: 'serahkan', barang: 'jeriken Bu Retno', ke: 'bu-retno', obrolan: 'kue', tujuan: 'Antar ke Bu Retno di Jalan Pangeran', waktu: 85, habis: 'Susunya keburu jadi keju.' },
    { id: 'kedai', titik: 'Dari dapur Bu Retno', jenis: 'serahkan', barang: 'jeriken kedai', ke: 'mas-galih', obrolan: 'kedai', tujuan: 'Antar ke Kedai Susu Lembah, dekat bundaran', waktu: 65, habis: 'Susunya sudah jadi yoghurt. Yang pesan susu.', hasil: { uang: 40000, pandangan: { 'pak-sapto': 1, warga: 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Kucing sekampung datang menolong susunya.' }, ditangkap: { teks: 'Kamu diamankan. Susunya diminum petugas.' },
  sesudah: [
    { siapa: 'pak-sapto', sapa: ['Sopirku masuk lagi. Bayi nomor lima, katanya.', 'Sapinya titip salam, Mas.'] },
    { siapa: 'mas-galih', sapa: ['Susunya habis, Mas. Es batunya masih banyak.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Pak Sapto (panik): Mas, sopirku izin. Istrinya melahirkan.
Kamu: Selamat, Pak.
Pak Sapto: Ini yang keempat. Tahun ini saja.
? Biar saya yang antar -> rute
? Waduh, nanti dulu, Pak => nanti

== rute
Pak Sapto: Satu buat Bu Retno, tukang kue. Satu buat Kedai Susu Lembah.
Pak Sapto: Kelamaan, jadi keju. Kekocok, jadi mentega.
Kamu: Kalau dua-duanya?
Pak Sapto: Jadi toko roti. Wis, berangkat!
=> mau

== kue
Bu Retno (curiga): Kok nggak ada busanya? Biasanya datang sudah separuh mentega.
Kamu: Saya nyetirnya halus, Bu.
Bu Retno: Sopir yang lama nggak usah disuruh balik.

== kedai
Mas Galih (lega): Akhirnya! Dari pagi aku jualan es batu saja.
Kamu: Laku?
Mas Galih: Laku. Tak kasih nama "susu minimalis".
Mas Galih: Ini ongkosnya. Motornya nanti tak balikin.
`,
}
export default misi
