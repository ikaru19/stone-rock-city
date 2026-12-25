import type { Misi } from '../mission'

/* Kue manten tiga lantai diantar kurir ke tiga alamat berbeda. Kumpulkan lagi,
   dan lantai teratas yang sudah dimakan orang diganti terang bulan. */
const misi: Misi = {
  id: 'kue-mantenan', judul: 'Kue tiga lantai', pemberi: 'mbak-rosi', kapan: { sesudah: ['naik-angkot'], panas: 1 },
  tempat: { 'toko-roti': { x: 159.1, z: 90.7, a: Math.PI }, 'tambal-ban': { x: -24, z: 122.8, a: 0 }, hajatan: { x: -31.5, z: 401.5, a: 2.8 } },
  orang: {
    'mbak-rosi': { nama: 'Mbak Rosi', di: 'toko-roti', rupa: { seed: 1201, kind: 'mart', female: true, age: .35 } },
    'mas-ipang': { nama: 'Mas Ipang', di: 'tambal-ban', rupa: { seed: 1202, kind: 'kurir', female: false, age: .3 } },
    'bu-yayuk': { nama: 'Bu Yayuk', di: 'hajatan', rupa: { seed: 1203, kind: 'bulik', female: true, age: .55 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mbak-rosi', obrolan: 'minta', tujuan: 'Ngobrol sama Mbak Rosi', cabang: { siap: 'lantai-dua', nanti: 'batal' } },
    { id: 'lantai-dua', titik: 'Dari toko roti', jenis: 'ambil', barang: 'kue lantai dua', di: { x: 57.5, z: 121.8 }, tujuan: 'Selamatkan kue lantai dua di cuci motor' },
    { id: 'lantai-satu', jenis: 'bicara', dengan: 'mas-ipang', obrolan: 'kurir', tujuan: 'Cari Mas Ipang di tambal ban', hasil: { barang: 'kue lantai satu' } },
    { id: 'lantai-tiga', titik: 'Dari tambal ban', jenis: 'beli', barang: 'terang bulan', harga: 18000, di: { x: 82.6, z: 13.6 }, tujuan: 'Beli terang bulan buat lantai tiga', hasil: { barang: 'kue manten', pesan: 'Ditumpuk. Agak miring, tapi yakin.' } },
    { id: 'antar', titik: 'Dari penjual terang bulan', jenis: 'serahkan', barang: 'kue manten', ke: 'bu-yayuk', obrolan: 'sampai', waktu: 170, habis: 'Tamunya keburu pulang. Kuenya tinggal foto.', tujuan: 'Antar kue ke hajatan di lapangan Jalan Jalak', hasil: { uang: 70000, pandangan: { 'mbak-rosi': 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Kuenya jadi satu lantai.' }, ditangkap: { teks: 'Kamu diamankan. Kuenya dimakan sebagai barang bukti.' },
  sesudah: [
    { siapa: 'mbak-rosi', sapa: ['Sekarang terang bulan masuk daftar kue manten, Mas.', 'Ipang kuberi peta. Petanya ketinggalan juga.'] },
    { siapa: 'bu-yayuk', kalau: { belum: ['sound-pulang'] }, sapa: ['Kuenya habis, Mas. Yang lantai tiga rebutan.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Mbak Rosi (panik): Mas, kue mantenku hilang. Tiga lantai.
Kamu: Itu kue apa ruko, Mbak?
Mbak Rosi: Kata kurirku sudah diantar semua. Cuma alamatnya beda-beda.
? Saya kumpulkan lagi -> petunjuk
? Saya lagi nggak makan manis => nanti

== petunjuk
Mbak Rosi: Lantai dua ketinggalan di Cuci Motor Kinclong.
Mbak Rosi (lirih): Cepat, Mas. Sebelum ikut disabun.
=> siap

== kurir
[kamera dua]
Mas Ipang (lemas): Ban saya bocor, Mas. Lantai satu saya jaga di sini.
Kamu: Lantai tiganya mana?
Mas Ipang: Dimakan tukang tambal ban. Dikira ongkosnya.
Kamu: Terus atasnya mau diganti apa?
Mas Ipang: Terang bulan, Mas. Sama-sama bundar. Ada di Jalan Agustusan.

== sampai
[kamera dua]
Bu Yayuk (heran): Lantai tiganya kok wangi mentega?
Kamu: Konsep baru, Bu. Namanya rustik.
Bu Yayuk: Rustik itu yang ada wijennya?
Kamu: Betul, Bu.
Bu Yayuk (senang): Pantas mantennya sudah nyuwil duluan.
`,
}
export default misi
