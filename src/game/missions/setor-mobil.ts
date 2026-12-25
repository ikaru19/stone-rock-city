import type { Misi } from '../mission'

/* Mobil rental yang tidak pulang-pulang. Di sini pemain kenal Cak Karat: dia membeli semua mobil dan motor, dan yang membuat harganya turun.
   Jual belinya sungguhan (langkah 'jual'), lewat penadah.ts. Uang dari Cak Karat terpisah dari upah misi. */
const misi: Misi = {
  id: 'setor-mobil', judul: 'Mobil yang betah', pemberi: 'mbak-yuni', kapan: { jam: [6, 22], panas: 0 },
  tempat: { rental: { x: -111.5, z: -39.5, a: Math.PI } },
  orang: { 'mbak-yuni': { nama: 'Mbak Yuni', di: 'rental', rupa: { seed: 1201, kind: 'bulik', female: true, age: .46, glasses: true } } },
  kendaraan: { gt: { nama: 'Arisan GT oranye', jenis: 'mobil', model: 'gt', warna: '#c96a26', curian: true, di: { x: -287, z: -64.2, a: 1.38 } } },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mbak-yuni', obrolan: 'minta', tujuan: 'Ngobrol sama Mbak Yuni', cabang: { mau: 'ambil', nanti: 'batal' } },
    { id: 'ambil', titik: 'Dari juragan rental', jenis: 'naik', apa: 'gt', tujuan: 'Ambil Arisan GT oranye di Jalan Gerilya' },
    { id: 'setor', titik: 'Dari Jalan Gerilya', jenis: 'jual', apa: 'gt', sambil: 'karat', tujuan: 'Jual mobilnya ke Cak Karat, di Barang Nemu', hasil: { pesan: 'Mobil dan motor bisa dijual di Barang Nemu, kapan saja.' } },
    { id: 'lapor', titik: 'Dari Barang Nemu', jenis: 'bicara', obrolan: 'beres', tujuan: 'Angkat telepon Mbak Yuni', hasil: { uang: 35000, pandangan: { 'mbak-yuni': 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Mobilnya balik ke yang nyewa.' }, ditangkap: { teks: 'Kamu diamankan. Mobilnya tambah betah.' },
  sesudah: [{ siapa: 'mbak-yuni', sapa: ['Asuransinya sudah cair, Mas. Aku sedih sekali. Lihat, ini sedihku.', 'Kalau nemu motor nganggur, Cak Karat selalu buka.'] }],
  obrolan: `
== minta
[kamera dua]
Mbak Yuni (kesal): Mas, mobil rentalku disewa sehari. Tiga minggu lalu.
Kamu: Orangnya sudah ditelepon?
Mbak Yuni: Sudah. Katanya mobilnya betah.
Mbak Yuni: Arisan GT, oranye. Nongkrongnya di Jalan Gerilya.
? Tak ambilkan, Mbak -> caranya
? Wah, urusan berat => nanti

== caranya
Mbak Yuni: Kuncinya di dia. Jadi ambilnya kreatif saja.
Kamu: Terus dibawa ke sini?
Mbak Yuni: Jangan! Kalau hilang, asuransi yang ganti.
Mbak Yuni (pelan): Bawa ke Cak Karat, Barang Nemu. Uangnya buat kamu.
=> mau

== karat
Cak Karat (telepon): Halo, Karat ini. Mbak Yuni bilang kamu mau mampir.
Cak Karat (telepon): Semua mobil sama motor aku beli. Tunai, nggak tanya.
Cak Karat (telepon): Parkir depan gerbang, tak taksir. Boleh ditawar sekali.
Cak Karat (telepon): Penyok, lampu pecah, pintu copot: tak potong.
Kamu: Kalau nyetirnya alon-alon?
Cak Karat (telepon): Nah, itu namanya investasi.
Cak Karat (telepon): Masih dikejar orang, jangan ke sini. Aku alergi.

== beres
Telepon (Mbak Yuni): Gimana, Mas? Sudah hilang?
Kamu: Sudah laku, Mbak.
Telepon (Mbak Yuni): Hilang, Mas. Bilangnya hilang.
Kamu: Kalau nemu motor nganggur, boleh disetor juga?
Telepon (Mbak Yuni): Motor, mobil, siang, malam. Kita nggak pernah ngobrol, lho.
`,
}
export default misi
