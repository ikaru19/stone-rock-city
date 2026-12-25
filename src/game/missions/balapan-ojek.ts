import type { Misi } from '../mission'

/* Satu soto dipesan dua kali: lewat aplikasi dan lewat pangkalan.
   Balapan motor dengan batas waktu di tiap titik. */
const misi: Misi = {
  id: 'balapan-ojek', judul: 'Pangkalan lawan aplikasi', pemberi: 'pak-pangkat', kapan: { sesudah: ['sound-pulang'], panas: 0 },
  tempat: { 'pangkalan-soto': { x: 139, z: 78.4, a: 0 }, 'rumah-winda': { x: 545, z: 326, a: 0 }, 'titik-aplikasi': { x: 548, z: 329, a: 0 } },
  orang: {
    'pak-pangkat': { nama: 'Pak Pangkat', di: 'pangkalan-soto', rupa: { seed: 1501, kind: 'ojol', female: false, age: .65 } },
    'bu-winda': { nama: 'Bu Winda', di: 'rumah-winda', rupa: { seed: 1502, kind: 'ibu', female: true, age: .4 } },
    'mas-fajar': { nama: 'Mas Fajar', di: 'titik-aplikasi', rupa: { seed: 1503, kind: 'kurir', female: false, age: .25 } },
  },
  kendaraan: { 'motor-pangkalan': { nama: 'motor pangkalan', jenis: 'motor', di: { x: 146.6, z: 80.3, a: 1.6 } } },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'pak-pangkat', obrolan: 'minta', tujuan: 'Ngobrol sama Pak Pangkat', cabang: { siap: 'motor', nanti: 'batal' }, hasil: { barang: 'soto' } },
    { id: 'motor', titik: 'Dari pangkalan', jenis: 'naik', apa: 'motor-pangkalan', tujuan: 'Naik motor pangkalan' },
    { id: 'satu', jenis: 'pergi', ke: { x: 285, z: 91 }, jarak: 13, naik: 'motor', sambil: 'telepon-satu', waktu: 28, habis: 'Aplikasinya duluan. Satu pangkalan diam semua.', tujuan: 'Ngebut ke ujung timur Jalan Pangeran' },
    { id: 'dua', jenis: 'pergi', ke: { x: 461, z: 198 }, jarak: 13, naik: 'motor', sambil: 'telepon-dua', waktu: 36, habis: 'Aplikasinya duluan. Satu pangkalan diam semua.', tujuan: 'Terus ikut Jalan Pangeran' },
    { id: 'serah', jenis: 'serahkan', barang: 'soto', ke: 'bu-winda', obrolan: 'sampai', waktu: 38, habis: 'Sotonya dingin. Gengsinya ikut dingin.', tujuan: 'Kasih soto ke Bu Winda sebelum disalip', hasil: { uang: 60000, pandangan: { 'pak-pangkat': 2 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Kuahnya duluan sampai.' }, ditangkap: { teks: 'Kamu diamankan. Alasannya soto, tidak diterima.' },
  sesudah: [{ siapa: 'pak-pangkat', sapa: ['Sekarang anak aplikasi yang tanya jalan ke sini.', 'Bintang kami cuma satu, Mas. Tapi di langit.'] }],
  obrolan: `
== minta
[kamera dua]
Pak Pangkat (kesal): Mas, harga diri pangkalan lagi dipertaruhkan.
Kamu: Berapa, Pak?
Pak Pangkat: Semangkuk soto. Dipesan dua kali. Lewat aplikasi, dan lewat saya.
? Yang lewat Bapak pasti menang -> aturan
? Saya netral, Pak => nanti

== aturan
Pak Pangkat: Ini sotonya. Bu Winda, dekat Oleh-Oleh Sak Kampung.
Pak Pangkat: Kuahnya boleh tumpah. Gengsinya jangan.
=> siap

== telepon-satu
Telepon: Ini Pak Pangkat. Lawanmu sudah berangkat dari tadi.
Kamu: Dia lewat mana, Pak?
Telepon: Lewat petunjuk arah. Kita lewat pengalaman.

== telepon-dua
Telepon: Kabar bagus! Petunjuk arahnya nyuruh dia belok ke kolam lele.

== sampai
[kamera dua]
Bu Winda (senang): Cepat sekali! Masih mengepul.
Mas Fajar (lemas): Bu, saya sudah di sini dari tadi.
Kamu: Lho, Mas malah duluan?
Mas Fajar: Duluan, Mas. Sotonya yang ketinggalan.
Bu Winda: Ya sudah, saya bayar yang ada kuahnya.
`,
}
export default misi
