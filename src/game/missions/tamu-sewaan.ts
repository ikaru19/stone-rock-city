import type { Misi } from '../mission'

/* Tamu pihak lanang kurang, jadi kamu disewa. Hafalannya diuji.
   Pelan-pelan ketahuan: hampir semua tamu di sini juga sewaan. */
const misi: Misi = {
  id: 'tamu-sewaan', judul: 'Tamu profesional', pemberi: 'mas-genta', kapan: { sesudah: ['kue-mantenan'], panas: 0 },
  tempat: { 'pinggir-lapangan': { x: -35.5, z: 399.5, a: 2.8 }, 'meja-tamu': { x: -36, z: 405.5, a: 1.6 }, prasmanan: { x: -34, z: 415, a: 2.8 } },
  orang: {
    'mas-genta': { nama: 'Mas Genta', di: 'pinggir-lapangan', rupa: { seed: 1301, kind: 'skena', female: false, age: .3 } },
    'pakde-wiro': { nama: 'Pakde Wiro', di: 'meja-tamu', rupa: { seed: 1302, kind: 'calon', female: false, age: .7 } },
    'budhe-narti': { nama: 'Budhe Narti', di: 'prasmanan', rupa: { seed: 1303, kind: 'bulik', female: true, age: .7 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mas-genta', obrolan: 'minta', tujuan: 'Ngobrol sama Mas Genta', cabang: { siap: 'batik', nanti: 'batal' } },
    { id: 'batik', titik: 'Dari pinggir lapangan', jenis: 'ambil', barang: 'batik sewaan', di: { x: -30.5, z: 403.5 }, tujuan: 'Ambil batik sewaan di pinggir lapangan', hasil: { pesan: 'Batiknya pas. Label laundrinya masih nempel.' } },
    { id: 'pakde', jenis: 'bicara', dengan: 'pakde-wiro', obrolan: 'ujian', tujuan: 'Salaman sama Pakde Wiro. Ingat: Yudha, futsal', cabang: { lulus: 'restu', ketahuan: 'bisik' } },

    // salah jawab: upahnya kepotong, tapi dapat teman senasib
    { id: 'bisik', jenis: 'bicara', dengan: 'pakde-wiro', obrolan: 'bisik', tujuan: 'Dengarkan bisikan Pakde Wiro', hasil: { uang: 30000 }, lanjut: 'budhe' },
    // hafalannya benar: upah penuh
    { id: 'restu', jenis: 'bicara', dengan: 'pakde-wiro', obrolan: 'restu', tujuan: 'Pamit sama Pakde Wiro', hasil: { uang: 45000 } },

    { id: 'budhe', jenis: 'bicara', dengan: 'budhe-narti', obrolan: 'budhe', tujuan: 'Sapa Budhe Narti di prasmanan', hasil: { makan: 'nasi rawon', pesan: 'Kenyang. Rawonnya asli.' } },
    { id: 'lapor', jenis: 'bicara', dengan: 'mas-genta', obrolan: 'lapor', tujuan: 'Lapor ke Mas Genta', lanjut: 'selesai' },
  ],
  sesudah: [{ siapa: 'pakde-wiro', kalau: { belum: ['sound-pulang'] }, sapa: ['Besok saya jadi alumni SMA, Mas. Honornya lumayan.', 'Kalau ada lowongan paman, kabari saya.'] }],
  obrolan: `
== minta
[kamera dua]
Mas Genta (lega): Mas, punya waktu? Punya perut kosong?
Kamu: Dua-duanya punya.
Mas Genta: Tamu pihak lanang cuma empat. Tugasku menggenapi.
Kamu: Jadi aku tamu bayaran?
Mas Genta: Tamu profesional.
? Siap, aku profesional -> hafalan
? Aku malu kondangan => nanti

== hafalan
Mas Genta: Hafalkan. Mantennya Yudha. Kamu teman futsalnya, kiper.
Mas Genta: Kalau lupa, senyum. Kalau lupa banget, tanya kerupuk.
=> siap

== ujian
[kamera dua]
Pakde Wiro (menyelidik): Dari pihak lanang, ya? Temannya Yudi?
? Yudha, Pakde. Pakai ha -> ujian-dua
? Iya, Pakde, Yudi => ketahuan

== ujian-dua
Pakde Wiro: Kenalnya di mana?
? Futsal. Saya kiper, Pakde => lulus
? Kuliah bareng, Pakde => ketahuan
? Kerupuknya sebelah mana, Pakde? => lulus

== restu
Pakde Wiro (manggut): Pantas dari tadi berdirinya di tengah pintu.
Pakde Wiro: Makan yang banyak, Nak. Sudah ada yang bayar.

== bisik
[kamera dekat]
Pakde Wiro (berbisik): Yudha, Mas. Futsal. Hafalanmu kurang.
Kamu: Lho, Pakde tahu saya sewaan?
Pakde Wiro: Saya juga sewaan. Shift pagi.

== budhe
[kamera dua]
Budhe Narti (ramah): Saya budhenya manten. Sampeyan siapa?
Kamu: Teman futsalnya Yudha, Budhe.
Budhe Narti (lirih): Oh, agen futsal. Saya dari agen keluarga.
Kamu: Terus tamu yang asli yang mana?
Budhe Narti: Yang makannya nggak buru-buru. Ini, rawonnya.

== lapor
Mas Genta (puas): Mulus. Nggak ada yang curiga.
Kamu: Yang kuajak ngobrol sewaan semua, Mas.
Mas Genta: Yang asli nggak jadi datang. Katanya macet.
Kamu: Tapi mantennya asli, kan?
Mas Genta: Asli. Yang palsu cuma kue lantai tiga.
`,
}
export default misi
