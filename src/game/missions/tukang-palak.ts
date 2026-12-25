import type { Misi } from '../mission'

/* Mbak Sesil menarik iuran senyum dari pedagang kecil. Bisa dilawan adu galak, bisa ditipu pakai rompi oranye. */
const misi: Misi = {
  id: 'tukang-palak', judul: 'Iuran senyum', pemberi: 'mbok-tini', kapan: { sesudah: ['antar-susu'], jam: [6, 21], panas: 1 },
  tempat: { 'depan-pasar': { x: -206.5, z: 14.5, a: 0 }, 'tempat-sesil': { x: -167, z: 8, a: .2 } },
  orang: {
    'mbok-tini': { nama: 'Mbok Tini', di: 'depan-pasar', rupa: { seed: 1701, kind: 'pasar', female: true, age: .68 } },
    'mbak-sesil': { nama: 'Mbak Sesil', di: 'tempat-sesil', berani: .8, rupa: { seed: 1702, kind: 'jagung', female: true, age: .4 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mbok-tini', obrolan: 'minta', tujuan: 'Ngobrol sama Mbok Tini', cabang: { mau: 'temui', nanti: 'batal' } },
    { id: 'temui', titik: 'Dari depan pasar', jenis: 'bicara', dengan: 'mbak-sesil', obrolan: 'temui', tujuan: 'Temui Mbak Sesil di Jalan Habis Gelap', cabang: { lawan: 'adu', akal: 'rompi' } },

    // cara pertama: siapa yang lebih galak
    { id: 'adu', titik: 'Dari depan Mbak Sesil', jenis: 'hadapi', siapa: 'mbak-sesil', cara: 'gertak', tujuan: 'Adu galak sama Mbak Sesil. Mulut saja.' },
    { id: 'kalah', jenis: 'bicara', dengan: 'mbak-sesil', obrolan: 'kalah', tujuan: 'Minta uang pedagangnya', hasil: { barang: 'uang pedagang', dunia: { sesil: 'kalah' } }, lanjut: 'balikin' },

    // cara kedua: di kota ini rompi oranye selalu benar
    { id: 'rompi', titik: 'Dari depan Mbak Sesil', jenis: 'ambil', barang: 'rompi oranye', di: { x: -197.5, z: 12.5 }, tujuan: 'Pinjam rompi oranye dekat gerobak cilok' },
    { id: 'tipu', jenis: 'bicara', dengan: 'mbak-sesil', obrolan: 'tipu', tujuan: 'Temui Mbak Sesil lagi, pakai rompi', hasil: { barang: 'uang pedagang', hilang: 'rompi oranye', dunia: { sesil: 'tertipu' } } },

    { id: 'balikin', titik: 'Dari Mbak Sesil', jenis: 'serahkan', barang: 'uang pedagang', ke: 'mbok-tini', obrolan: 'lega', tujuan: 'Balikin uangnya ke Mbok Tini', hasil: { uang: 40000, pandangan: { warga: 2, 'mbok-tini': 2 } }, lanjut: 'selesai' },
  ],
  sesudah: [
    { siapa: 'mbok-tini', sapa: ['Senyum, Mas! Mumpung gratis.', 'Mbak Sesil sekarang beli sayur di sini. Bayar, lho.'] },
    { siapa: 'mbak-sesil', kalau: { dunia: { sesil: 'tertipu' } }, sapa: ['Pak Dinas! Izin senyumku kapan jadi?', 'Loketnya kok tutup terus, Pak?'] },
    { siapa: 'mbak-sesil', kalau: { dunia: { sesil: 'kalah' } }, sapa: ['Suaraku masih serak, Mas.', 'Aku sekarang jualan permen tenggorokan.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Mbok Tini (capek): Beli apa, Mas? Maaf, senyumnya lagi nggak ada.
Kamu: Kenapa, Mbok?
Mbok Tini: Di sini senyum bayar. Lima ribu sehari, ke Mbak Sesil.
Kamu: Kalau cemberut?
Mbok Tini: Sepuluh ribu. Merusak pemandangan.
? Tak datangi orangnya -> siapa
? Wah, aku lewat saja, Mbok => nanti

== siapa
Mbok Tini: Dia di sebelah timur. Hati-hati, suaranya pernah menang lomba.
=> mau

== temui
Mbak Sesil (galak): Apa lihat-lihat? Lihat juga bayar.
Kamu: Uang pedagang balikin, Mbak.
Mbak Sesil: Itu iuran bahagia. Mereka iuran, aku bahagia.
? Balikin. Sekarang. => lawan
? Oh, resmi ya, Mbak? Permisi. => akal

== kalah
Mbak Sesil (kaget): Lho. Kok sampeyan lebih keras?
Kamu: Rumahku dulu sebelah persewaan sound system.
Mbak Sesil: Ambil, ambil. Tenggorokanku cuma satu.

== tipu
Kamu: Permisi. Dinas Penertiban Senyum.
Mbak Sesil (curiga): Dinas apa itu? Baru dengar.
Kamu: Baru dibentuk tadi. Izin tarik senyumnya mana?
Mbak Sesil (takut): Ada izinnya? Ini, Pak, uangnya titip. Namaku jangan ditulis.
Kamu: Tanda terimanya besok. Loketnya tutup.

== lega
Mbok Tini (senang): Utuh! Malah lebih dua ribu.
Kamu: Bunga senyum, Mbok.
Mbok Tini: Ini patungan orang pasar buat kamu. Senyumnya bonus.
`,
}
export default misi
