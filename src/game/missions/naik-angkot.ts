import type { Misi } from '../mission'

/* Mbah Wagiyem tidak percaya motor. Kopernya boleh dibonceng, orangnya naik angkot
   dan menilai cara nyetirmu lewat telepon sepanjang jalan. */
const misi: Misi = {
  id: 'naik-angkot', judul: 'Koper Mbah Wagiyem', pemberi: 'mbah-wagiyem', kapan: { sesudah: ['antar-bunga'], panas: 1 },
  tempat: { 'pinggir-biola': { x: -58, z: 122, a: 0 }, 'warung-ngetem': { x: -460.6, z: 513, a: -1.5 } },
  orang: { 'mbah-wagiyem': { nama: 'Mbah Wagiyem', di: 'pinggir-biola', rupa: { seed: 1101, kind: 'nenek', female: true, age: .9 } } },
  kendaraan: { 'motor-cucu': { nama: 'motor cucu Mbah', jenis: 'motor', di: { x: -61.4, z: 122.4, a: -1.57 } } },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mbah-wagiyem', obrolan: 'minta', tujuan: 'Ngobrol sama Mbah Wagiyem', cabang: { siap: 'koper', nanti: 'batal' } },
    { id: 'koper', titik: 'Dari Jalan Biola', jenis: 'ambil', barang: 'koper', di: { x: -56.2, z: 121.9 }, tujuan: 'Ambil koper Mbah Wagiyem' },
    { id: 'motor', jenis: 'naik', apa: 'motor-cucu', tujuan: 'Bonceng kopernya naik motor cucu Mbah' },
    { id: 'barat', jenis: 'pergi', ke: { x: -300, z: 138 }, jarak: 14, sambil: 'telepon-satu', tujuan: 'Ke barat, lewat Jalan Untung Terus' },
    { id: 'selatan', jenis: 'pergi', ke: { x: -468.9, z: 336 }, jarak: 14, sambil: 'telepon-dua', tujuan: 'Belok ke Jalan Gending Bawah' },
    { id: 'sampai', titik: 'Dari Jalan Gending Bawah', jenis: 'serahkan', barang: 'koper', ke: 'mbah-wagiyem', di: 'warung-ngetem', obrolan: 'sampai', sambil: 'telepon-tiga', waktu: 80, habis: 'Mbah keburu naik angkot pulang.', tujuan: 'Antar koper ke dekat Museum Ngetem', hasil: { uang: 35000, pandangan: { warga: 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Kopernya utuh, Mbah cuma tanya kopernya.' }, ditangkap: { teks: 'Kamu diamankan. Satu angkot ikut lihat.' },
  sesudah: [{ siapa: 'mbah-wagiyem', di: 'warung-ngetem', sapa: ['Angkotku masih ngetem, Le. Aku sabar.', 'Latihan belok kiri lagi, ya.'] }],
  obrolan: `
== minta
[kamera dua]
Mbah Wagiyem: Le, nganggur? Koperku mau pergi.
Kamu: Kopernya saja, Mbah?
Mbah Wagiyem: Aku naik angkot. Motor itu rodanya kurang separuh.
? Siap, kopernya saya bonceng -> alamat
? Maaf, Mbah, lagi buru-buru => nanti

== alamat
Mbah Wagiyem: Turunkan dekat Museum Ngetem, depan warung kopi.
Mbah Wagiyem: Itu motor cucuku. Kalau lecet, kamu yang jadi cucuku.
=> siap

== telepon-satu
Telepon: Halo, ini Mbah. Angkotku persis di belakangmu.
Kamu: Kok nggak kelihatan, Mbah?
Telepon: Spionmu buat ngaca terus. Tadi belok kok nggak pakai sein?

== telepon-dua
Telepon: Mbah lagi. Barusan kamu nyalip truk tahu.
Kamu: Truknya pelan, Mbah.
Telepon: Bukan pelan. Sabar. Beda.

== telepon-tiga
Telepon: Rem, Le, rem. Koperku itu punya perasaan.
Kamu: Mbah di mana, sih?
Telepon: Di depanmu. Sopirnya potong jalan.

== sampai
[kamera dua]
Mbah Wagiyem (santai): Lama. Kopiku sudah habis satu.
Kamu: Lho, kok Mbah duluan?
Mbah Wagiyem: Sopirnya hafal jalan. Kamu hafalnya spion.
? Nilai nyetir saya berapa, Mbah? -> nilai
? Kopernya isinya apa sih, Mbah? -> isi

== nilai
Mbah Wagiyem: Enam setengah. Setengahnya buat koper yang nggak jatuh.

== isi
Mbah Wagiyem (malu): Helm. Siapa tahu besok aku berani naik motor.
`,
}
export default misi
