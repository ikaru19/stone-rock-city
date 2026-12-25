import type { Misi } from '../mission'

/* Suami Bu Ratmi rapat RT lima kali seminggu dan pulangnya bau arang.
   Buntuti sampai ketahuan, lalu pilih: lapor atau ikut makan. */
const misi: Misi = {
  id: 'rapat-sate', judul: 'Rapat RT bau arang', pemberi: 'bu-ratmi', kapan: { sesudah: ['nagih-utang'], jam: [7, 23], panas: 0 },
  tempat: { 'rumah-ratmi': { x: -117.6, z: 11, a: 0 }, 'keluar-rumah': { x: -91.4, z: 10.6, a: 1.57 }, 'gerobak-sate': { x: -136, z: -37.5, a: 0 }, 'kursi-sate': { x: -138, z: -37.6, a: .6 } },
  orang: {
    'bu-ratmi': { nama: 'Bu Ratmi', di: 'rumah-ratmi', rupa: { seed: 1601, kind: 'ibu', female: true, age: .5 } },
    'pak-harjo': { nama: 'Pak Harjo', di: 'keluar-rumah', berani: .1, rupa: { seed: 1602, kind: 'bapak', female: false, age: .55 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'bu-ratmi', obrolan: 'minta', tujuan: 'Ngobrol sama Bu Ratmi', cabang: { siap: 'buntuti', nanti: 'batal' } },
    { id: 'buntuti', titik: 'Dari depan rumah Bu Ratmi', jenis: 'ikuti', siapa: 'pak-harjo', dekat: 7, jauh: 45, tujuan: 'Buntuti Pak Harjo. Jangan sampai ketahuan', lewat: [{ x: -80.6, z: 10.8 }, { x: -79.1, z: -10.5 }, { x: -74.3, z: -20.2 }, { x: -74.3, z: -30.2 }, { x: -77.3, z: -32.2 }, { x: -79.1, z: -41.5 }, { x: -104.6, z: -40 }, { x: -127.1, z: -37.5 }, 'gerobak-sate'] },
    { id: 'pergok', titik: 'Dari gerobak sate', jenis: 'bicara', dengan: 'pak-harjo', di: 'gerobak-sate', obrolan: 'pergok', tujuan: 'Sapa Pak Harjo di gerobak sate', cabang: { lapor: 'lapor', diam: 'suap' } },

    // jujur: upah penuh
    { id: 'lapor', jenis: 'bicara', dengan: 'bu-ratmi', obrolan: 'lapor', tujuan: 'Lapor ke Bu Ratmi', hasil: { uang: 40000, dunia: { 'rapat-harjo': 'pleno' }, pandangan: { 'bu-ratmi': 1 } }, lanjut: 'selesai' },

    // ikut makan: perut kenyang, dua orang yang bayar
    { id: 'suap', jenis: 'bicara', dengan: 'pak-harjo', di: 'gerobak-sate', obrolan: 'suap', tujuan: 'Terima suap berupa sate', hasil: { makan: 'sate', uang: 25000, dunia: { 'rapat-harjo': 'rahasia' }, pandangan: { 'pak-harjo': 2 } } },
    { id: 'bohong', jenis: 'bicara', dengan: 'bu-ratmi', obrolan: 'bohong', tujuan: 'Bilang ke Bu Ratmi rapatnya alot', hasil: { uang: 10000 }, lanjut: 'selesai' },
  ],
  sesudah: [
    { siapa: 'pak-harjo', di: 'gerobak-sate', kalau: { dunia: { 'rapat-harjo': 'rahasia' } }, sapa: ['Rapat lanjutan, Mas. Kursinya masih ada.', 'Ssst. Notulennya kumakan.'] },
    { siapa: 'bu-ratmi', di: 'gerobak-sate', kalau: { dunia: { 'rapat-harjo': 'pleno' } }, sapa: ['Sekarang rapatnya pleno, Mas. Saya bendaharanya.', 'Sepuluh tusuk lagi, terus kita voting.'] },
    { siapa: 'pak-harjo', di: 'kursi-sate', kalau: { dunia: { 'rapat-harjo': 'pleno' } }, sapa: ['Saya sekarang cuma anggota, Mas.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Bu Ratmi (curiga): Mas, suamiku rapat RT lagi. Minggu ini sudah lima kali.
Kamu: RT-nya aktif, Bu.
Bu Ratmi: Pulangnya bau asap. Rapat apa yang pakai arang?
? Saya ikuti, Bu -> syarat
? Urusan rumah tangga, saya mundur => nanti

== syarat
Bu Ratmi: Itu orangnya, baru keluar. Jangan dekat-dekat, dia suka menoleh.
Bu Ratmi: Janjinya nggak jajan sampai kulkas lunas.
=> siap

== pergok
[kamera dua]
Kamu: Rapatnya ramai, Pak Harjo?
Pak Harjo (kaget): Eh! Ini... seksi konsumsi.
Kamu: Dua puluh tusuk, seksinya sendirian?
Pak Harjo (memelas): Jangan bilang istriku. Kulkasnya kurang empat bulan.
? Maaf, Pak, saya harus lapor => lapor
? Saya nggak lihat apa-apa => diam

== suap
Pak Harjo (lega): Duduk, Mas. Lima tusuk, resmi dari seksi konsumsi.
Pak Harjo: Nanti bilang saja rapatnya alot.

== lapor
[kamera dua]
Kamu: Bukan perempuan lain, Bu. Sate.
Bu Ratmi (murka): Sate? Keterlaluan!
Kamu: Sabar, Bu.
Bu Ratmi: Lima kali rapat, nggak pernah dibungkuskan!

== bohong
[kamera dua]
Kamu: Betul rapat, Bu. Alot.
Bu Ratmi: Alot? Berarti kurang lama bakarnya.
Kamu: Lho, Ibu sudah tahu?
Bu Ratmi: Ada bumbu kacang di dagumu, Mas.
`,
}
export default misi
