import type { Misi } from '../mission'

/* Hajatannya bubar, sound sewaannya belum. Paklek Sugeng masih pegang mik.
   Tunggu satu lagu, atau rebut. Lalu bawa pikapnya pulang, dan bunyinya ikut. */
const misi: Misi = {
  id: 'sound-pulang', judul: 'Sound belum pulang', pemberi: 'cak-gempur', kapan: { sesudah: ['tamu-sewaan'], panas: 1 },
  tempat: { 'toko-sound': { x: 150, z: 80.2, a: 0 }, panggung: { x: -33, z: 409, a: 2.8 } },
  orang: {
    'cak-gempur': { nama: 'Cak Gempur', di: 'toko-sound', rupa: { seed: 1401, kind: 'montir', female: false, age: .5 } },
    'paklek-sugeng': { nama: 'Paklek Sugeng', di: 'panggung', berani: .35, rupa: { seed: 1402, kind: 'paklek', female: false, age: .55 } },
  },
  kendaraan: { 'pikap-sound': { nama: 'pikap sound Cak Gempur', jenis: 'mobil', model: 'juragan', warna: '#2f6f9a', di: { x: -28, z: 408, a: 2.84 } } },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'cak-gempur', obrolan: 'minta', tujuan: 'Ngobrol sama Cak Gempur', cabang: { siap: 'mik', nanti: 'batal' } },
    { id: 'mik', titik: 'Dari toko elektronik', jenis: 'bicara', dengan: 'paklek-sugeng', obrolan: 'mik', tujuan: 'Temui Paklek Sugeng di lapangan Jalan Jalak', cabang: { sabar: 'lagu', cabut: 'rebut' } },

    // sabar: satu lagu, dan memang cuma satu
    { id: 'lagu', jenis: 'tunggu', detik: 22, di: 'panggung', sambil: 'lagu', tujuan: 'Tahan satu lagu terakhir', hasil: { pandangan: { warga: 1 } }, lanjut: 'pikap' },
    // nggak sabar: miknya dibela mati-matian
    { id: 'rebut', jenis: 'hadapi', siapa: 'paklek-sugeng', cara: 'lawan', tujuan: 'Rebut miknya dari Paklek Sugeng', hasil: { pandangan: { warga: -1 } } },

    { id: 'pikap', titik: 'Dari lapangan', jenis: 'naik', apa: 'pikap-sound', tujuan: 'Naik pikap yang ada sound-nya' },
    { id: 'pulang', jenis: 'antar', apa: 'pikap-sound', ke: 'toko-sound', jarak: 9, sambil: 'getar', waktu: 190, habis: 'Kelamaan. Warga sudah telepon Pak RT.', tujuan: 'Bawa sound pulang ke Jalan Pangeran' },
    { id: 'setor', jenis: 'bicara', dengan: 'cak-gempur', obrolan: 'setor', tujuan: 'Lapor ke Cak Gempur', hasil: { uang: 80000, pandangan: { 'cak-gempur': 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Sound-nya masih nyala.' }, ditangkap: { teks: 'Kamu diamankan. Tuduhannya terlalu keras.' },
  sesudah: [{ siapa: 'paklek-sugeng', sapa: ['Lagu berikutnya khusus buat sampeyan, Mas!', 'Tanpa sound juga bisa. Dengarkan, ya.'] }],
  obrolan: `
== minta
[kamera dua]
Cak Gempur (cemas): Mas, sound-ku disewa mantenan. Harusnya pulang siang.
Kamu: Terus?
Cak Gempur: Mantennya sudah pulang. Sound-nya masih nyanyi.
? Tak jemput, Cak -> pesan
? Telingaku cuma dua, Cak => nanti

== pesan
Cak Gempur: Di lapangan Jalan Jalak. Yang pegang mik Paklek Sugeng.
Cak Gempur (serius): Hati-hati. Dia selalu bilang satu lagu lagi.
=> siap

== mik
[kamera dua]
Paklek Sugeng (lewat mik): Cek, cek. Penonton masih semangat?
Kamu: Penontonnya tinggal aku, Paklek.
Paklek Sugeng: Berarti semangat semua! Satu lagu lagi, ya?
? Satu saja, Paklek => sabar
? Miknya kucabut sekarang => cabut

== lagu
Paklek Sugeng (menghayati): Sayaaang, cicilanmu kurang tiga bulaaan.
Paklek Sugeng: Tepuk tangannya mana?
Kamu: Ini, Paklek. Prok.
Paklek Sugeng (terharu): Terima kasih, Steenberg. Sampai jumpa di hajatan depan.

== getar
Kamu: Lho, tombol matinya yang mana?
Kamu: Maaf, Bu! Maaf, Pak! Gentengnya tolong dipegang!

== setor
[kamera dua]
Cak Gempur (terharu): Utuh. Kaca rumah orang gimana?
Kamu: Sebagian masih di tempatnya.
Cak Gempur: Wajar. Telingamu masih dengar?
Kamu: Sama-sama, Cak.
`,
}
export default misi
