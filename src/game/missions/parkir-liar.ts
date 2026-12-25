import type { Misi } from '../mission'

/* Juru parkir yang cuma ada waktu orang mau pulang. */
const misi: Misi = {
  id: 'parkir-liar', judul: 'Kiri, kiri, terus', pemberi: 'bu-mimin', kapan: { sesudah: ['tukang-palak'], jam: [7, 21], panas: 1 },
  tempat: { 'depan-toko': { x: 50, z: 626, a: -.2 }, 'parkiran-barat': { x: -82, z: 614.5, a: 2.75 }, 'pinggir-parkiran': { x: -78.5, z: 617, a: -1.57 } },
  orang: {
    'bu-mimin': { nama: 'Bu Mimin', di: 'depan-toko', rupa: { seed: 2001, kind: 'warung', female: true, age: .56 } },
    'cak-semprit': { nama: 'Cak Semprit', di: 'pinggir-parkiran', rupa: { seed: 2002, kind: 'parkir', female: false, age: .5 } },
  },
  kendaraan: { 'motor-halang': { nama: 'motor yang menghalangi', jenis: 'motor', model: 'jangkrik', warna: '#d8b13a', di: { x: 46, z: 625, a: 1.35 } } },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'bu-mimin', obrolan: 'minta', tujuan: 'Ngobrol sama Bu Mimin', cabang: { mau: 'geser', nanti: 'batal' } },
    { id: 'geser', titik: 'Dari toko Bu Mimin', jenis: 'antar', apa: 'motor-halang', ke: 'parkiran-barat', jarak: 6, tujuan: 'Pindahkan motornya ke parkiran resmi di barat' },
    { id: 'tagih', titik: 'Dari parkiran', jenis: 'bicara', dengan: 'cak-semprit', obrolan: 'tagih', tujuan: 'Ada peluit. Samperin.', cabang: { bayar: 'bayar', karcis: 'karcis' } },
    { id: 'bayar', jenis: 'bicara', dengan: 'cak-semprit', obrolan: 'bayar', tujuan: 'Bayar dua ribu', hasil: { uang: -2000, dunia: { semprit: 'dibayar' }, pandangan: { 'cak-semprit': 1 } }, lanjut: 'lapor' },
    { id: 'karcis', jenis: 'bicara', dengan: 'cak-semprit', obrolan: 'karcis', tujuan: 'Tunggu karcisnya', hasil: { dunia: { semprit: 'karcis' } } },
    { id: 'lapor', titik: 'Dari parkiran', jenis: 'bicara', dengan: 'bu-mimin', obrolan: 'beres', tujuan: 'Balik ke Bu Mimin', hasil: { uang: 30000, pandangan: { warga: 1, 'bu-mimin': 1 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Tetap ditagih dua ribu.' }, ditangkap: { teks: 'Kamu diamankan. Motornya nutup pintu lagi.' },
  sesudah: [
    { siapa: 'bu-mimin', sapa: ['Pembeliku sekarang masuknya lurus, Mas.', 'Kalau dengar peluit, jangan noleh.'] },
    { siapa: 'cak-semprit', kalau: { dunia: { semprit: 'dibayar' } }, sapa: ['Terus, terus, hop! Eh, sampeyan jalan kaki, ya.', 'Yang tadi dua ribu itu buat datang. Pulangnya lain.'] },
    { siapa: 'cak-semprit', kalau: { dunia: { semprit: 'karcis' } }, sapa: ['Karcisku habis, Mas. Rokoknya belum.', 'Sekarang aku resmi. Peluitku dua.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Bu Mimin (kesal): Mas, pintu tokoku kelihatan nggak?
Kamu: Yang kelihatan motor, Bu.
Bu Mimin: Nah. Yang naruh Cak Semprit. Pembeliku masuknya miring.
Kamu: Orangnya mana?
Bu Mimin: Nggak ada. Munculnya cuma kalau orang mau pulang.
? Tak pindahkan, Bu -> pindah
? Permisi, saya juga mau pulang => nanti

== pindah
Bu Mimin: Parkiran resminya di barat, dekat gang. Kosong terus, kasihan.
=> mau

== tagih
Cak Semprit (tiba-tiba): Prit! Kiri, kiri, terus, hop! Dua ribu.
Kamu: Lho, dari mana sampeyan?
Cak Semprit: Dari tadi, Mas. Dari tadi.
? Ini, dua ribu => bayar
? Karcisnya mana? => karcis

== bayar
Cak Semprit (senang): Suwun, Bos. Motornya tak jaga. Dari jauh.
Kamu: Pintu toko Bu Mimin jangan ditutup lagi, Cak.
Cak Semprit: Siap. Kalau lupa, ingatkan. Dua ribu.

== karcis
Cak Semprit (bingung): Karcis? Sik. Pinjam pulpennya.
Cak Semprit: Ini. Karcis nomor satu. Belum pernah ada yang minta.
Kamu: Ini bungkus rokok, Cak.
Cak Semprit (bangga): Belakangnya kosong, kan? Resmi itu.

== beres
Bu Mimin (senang): Pintuku kelihatan! Ternyata warnanya hijau.
Kamu: Cak Semprit sekarang jaga di barat, Bu.
Bu Mimin: Lega aku. Ini, Mas. Lho, kok ada bunyi peluit?
Cak Semprit (dari jauh): Prit! Dua ribu, Mas!
`,
}
export default misi
