import type { Misi } from '../mission'

/* Lapak sebelah laris karena sambal tujuh turunan. Beli, pancing penjualnya,
   lalu cek belakang lapak. Rahasianya ada di tempat sampah. */
const misi: Misi = {
  id: 'sambal-rahasia', judul: 'Sambal tujuh turunan', pemberi: 'mbok-nah', kapan: { sesudah: ['helm-tukar'], panas: 1 },
  tempat: { 'warung-nah': { x: -618, z: -168, a: -.4 }, 'depan-rujak': { x: -647, z: -181, a: 2.7 }, 'samping-rujak': { x: -652, z: -187, a: -.4 } },
  orang: {
    'mbok-nah': { nama: 'Mbok Nah', di: 'warung-nah', rupa: { seed: 1901, kind: 'warung', female: true, age: .6 } },
    'cak-ulek': { nama: 'Cak Ulek', di: 'samping-rujak', rupa: { seed: 1902, kind: 'bakso', female: false, age: .45 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mbok-nah', obrolan: 'minta', tujuan: 'Ngobrol sama Mbok Nah', cabang: { siap: 'cicip', nanti: 'batal' } },
    { id: 'cicip', titik: 'Dari warung Mbok Nah', jenis: 'beli', barang: 'rujak', harga: 12000, di: 'depan-rujak', tujuan: 'Pura-pura jajan di Rujak Judes', hasil: { pesan: 'Pedasnya sampai ke rencana masa depan.' } },
    { id: 'pancing', jenis: 'bicara', dengan: 'cak-ulek', obrolan: 'pancing', tujuan: 'Pancing Cak Ulek soal sambalnya' },
    { id: 'sampah', jenis: 'ambil', barang: 'botol kosong', di: { x: -640, z: -191 }, tujuan: 'Cek tempat sampah di belakang lapak' },
    { id: 'lapor', titik: 'Dari belakang lapak', jenis: 'serahkan', barang: 'botol kosong', ke: 'mbok-nah', obrolan: 'lapor', sambil: 'label', tujuan: 'Bawa buktinya ke Mbok Nah', hasil: { uang: 50000, pandangan: { 'mbok-nah': 1 } }, lanjut: 'selesai' },
  ],
  sesudah: [{ siapa: 'mbok-nah', sapa: ['Antreannya pindah ke sini, Mas. Baru dua orang, tapi pindah.', 'Cak Ulek sekarang bilangnya sepuluh turunan.'] }],
  obrolan: `
== minta
[kamera dua]
Mbok Nah (geram): Mas, lapak sebelah antre terus. Di sini yang antre cuma lalat.
Kamu: Sambalnya beda mungkin, Mbok.
Mbok Nah: Nah! Katanya resep tujuh turunan. Carikan rahasianya.
? Tak selidiki, Mbok -> modal
? Saya nggak kuat pedas => nanti

== modal
Mbok Nah: Beli dulu seporsi, biar nggak curiga. Penjualnya Cak Ulek.
=> siap

== pancing
[kamera dua]
Kamu: Cak, sambalnya enak. Resepnya apa?
Cak Ulek (bangga): Rahasia. Tujuh turunan, belum pernah bocor.
? Cabainya cabai apa, Cak? -> cabai
? Nguleknya berapa lama? -> ulek

== cabai
Cak Ulek: Cabai pilihan. Sudah, jangan tengok belakang lapak.

== ulek
Cak Ulek: Semalam suntuk. Sudah, jangan tengok belakang lapak.

== label
Kamu: Botol pabrik. Sambal Cap Tetangga, beli dua gratis satu.
Kamu: Tujuh turunan apanya. Ini turunan harga.

== lapor
[kamera dua]
Kamu: Ini rahasianya, Mbok. Beli jadi.
Mbok Nah (kaget): Lho, ini kan merek yang kupakai juga!
Kamu: Terus kok sana yang laris?
Mbok Nah: Dia bilangnya tujuh turunan. Aku bilangnya lagi diskon.
? Bilang saja delapan turunan, Mbok -> delapan
? Jujur saja, Mbok, tulis mereknya -> jujur

== delapan
Mbok Nah (semangat): Betul! Besok ganti papan. Sembilan sekalian.

== jujur
Mbok Nah: Jujur itu pedas, Mas. Tapi boleh dicoba.
`,
}
export default misi
