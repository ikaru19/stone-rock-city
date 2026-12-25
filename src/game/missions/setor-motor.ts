import type { Misi } from '../mission'

/* Lanjutan setor-mobil: sekarang pemain mencari motor sendiri dan menjualnya sendiri. */
const misi: Misi = {
  id: 'setor-motor', judul: 'Cari satu lagi', pemberi: 'mas-brodin', kapan: { sesudah: ['setor-mobil'], jam: [6, 22], panas: 0 },
  tempat: { 'seberang-lapak': { x: -116, z: -332.5, a: -2.36 } },
  orang: { 'mas-brodin': { nama: 'Mas Brodin', di: 'seberang-lapak', rupa: { seed: 1301, kind: 'montir', female: false, age: .34 } } },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mas-brodin', obrolan: 'minta', tujuan: 'Ngobrol sama Mas Brodin', cabang: { mau: 'cari', nanti: 'batal' } },
    { id: 'cari', titik: 'Dari depan Barang Nemu', jenis: 'naik', apa: 'motor', tujuan: 'Cari motor nganggur, yang mana saja' },
    { id: 'setor', jenis: 'jual', apa: 'motor', sambil: 'jalan', tujuan: 'Jual motornya ke Cak Karat, di Barang Nemu' },
    { id: 'lapor', titik: 'Dari Barang Nemu', jenis: 'bicara', dengan: 'mas-brodin', obrolan: 'beres', tujuan: 'Pamit ke Mas Brodin di seberang jalan', hasil: { uang: 15000, pandangan: { 'mas-brodin': 1 }, dunia: { 'langganan-karat': true } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Motornya ikut rebahan.' }, ditangkap: { teks: 'Kamu diamankan. Motornya ditanya juga.' },
  sesudah: [{ siapa: 'mas-brodin', sapa: ['Lihat papan kapur dulu. Yang ditulis di situ, bayarnya lebih.', 'Jenis yang sama terus, harganya turun. Dia gampang bosan.'] }],
  obrolan: `
== minta
[kamera dua]
Mas Brodin (santai): Sampeyan yang setor mobil oranye itu? Rapi.
Kamu: Mobil apa? Saya nggak tahu mobil apa-apa.
Mas Brodin: Pinter. Aku Brodin, keponakannya Cak Karat.
Mas Brodin: Gudangnya kurang motor. Cari satu, jual sendiri.
? Motornya siapa? -> siapa
? Lain kali, Mas => nanti

== siapa
Mas Brodin: Yang nggak ada orangnya. Kalau ada orangnya, namanya begal.
Kamu: Bedanya apa?
Mas Brodin: Begal larinya lebih kencang.
Mas Brodin: Dia garuk-garuk kepala, tawar. Dia nutup buku, jangan.
=> mau

== jalan
Kamu: Alon-alon. Lecet satu, hilang seribu. Penyok, hilang makan siang.

== beres
Mas Brodin: Lancar? Dapat berapa?
Kamu: Cukup buat pulang naik angkot.
Mas Brodin: Lha iya. Semua yang ke sini pulangnya jalan kaki.
Mas Brodin: Mulai sekarang setor kapan saja. Lihat papan kapurnya dulu.
`,
}
export default misi
