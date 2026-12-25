import type { Misi } from '../mission'

/* Bunga permintaan maaf, dari kios di Jalan Agustusan ke ujung Jalan Caping, sebelum layu. */
const misi: Misi = {
  id: 'antar-bunga', judul: 'Keburu layu', pemberi: 'mbak-lastri', kapan: { jam: [6, 21], panas: 1 },
  tempat: { kios: { x: 78.5, z: 67.5, a: 1.57 }, 'ujung-caping': { x: 240.5, z: -15.5, a: -2.95 } },
  orang: {
    'mbak-lastri': { nama: 'Mbak Lastri', di: 'kios', rupa: { seed: 1101, kind: 'bunga', female: true, age: .42 } },
    'mbak-wulan': { nama: 'Mbak Wulan', di: 'ujung-caping', rupa: { seed: 1102, kind: 'wisata', female: true, age: .26 } },
  },
  kendaraan: { 'motor-kios': { nama: 'motor kios', jenis: 'motor', model: 'tawon-metik', warna: '#e8a6a0', di: { x: 79, z: 71, a: 0 } } },
  langkah: [
    { id: 'pesan', jenis: 'bicara', dengan: 'mbak-lastri', obrolan: 'pesan', tujuan: 'Ngobrol sama Mbak Lastri', cabang: { mau: 'buket', nanti: 'batal' } },
    { id: 'buket', titik: 'Dari kios bunga', jenis: 'ambil', barang: 'buket krisan', di: { x: 77, z: 69.2 }, tujuan: 'Ambil buketnya di samping kios' },
    { id: 'motor', jenis: 'naik', apa: 'motor-kios', tujuan: 'Naik motor kios' },
    { id: 'antar', jenis: 'serahkan', barang: 'buket krisan', ke: 'mbak-wulan', obrolan: 'tiba', tujuan: 'Antar ke Mbak Wulan, ujung Jalan Caping', waktu: 75, habis: 'Bunganya layu. Permintaan maafnya ikut.', hasil: { uang: 20000, pandangan: { 'mbak-lastri': 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Bunganya malah pas buat menjenguk.' }, ditangkap: { teks: 'Kamu diamankan. Bunganya jadi barang bukti.' },
  sesudah: [
    { siapa: 'mbak-lastri', sapa: ['Topan pesan lagi, Mas. Sekarang buat ibunya Wulan.', 'Krisan itu kuat. Yang beli biasanya nggak.'] },
    { siapa: 'mbak-wulan', sapa: ['Bunganya masih segar, Mas. Alasannya yang layu.'] },
  ],
  obrolan: `
== pesan
[kamera dua]
Mbak Lastri (buru-buru): Mas, bisa naik motor? Bunga ini sekarat.
Kamu: Sakit apa, Mbak?
Mbak Lastri: Sakit nunggu. Yang pesan telat, yang nerima ngambek.
? Sini, tak antar -> berangkat
? Nanti saja, Mbak => nanti

== berangkat
Mbak Lastri: Dari Topan, buat Mbak Wulan. Ujung Jalan Caping.
Mbak Lastri (pelan): Pakai motorku. Jangan ngebut, jangan lambat, jangan layu.
=> mau

== tiba
Mbak Wulan (dingin): Kamu siapa? Topan mana?
Kamu: Saya bunganya, Mbak. Eh, yang antar.
Mbak Wulan: Ada kartunya. "Maaf, telat."
Kamu: Kelihatannya tulus, Mbak.
Mbak Wulan: Kartunya dicetak, Mas. Dia pesan dua ratus lembar.
Mbak Wulan: Ini ongkosmu. Bunganya kuterima. Orangnya belum.
`,
}
export default misi
