import type { Misi } from '../mission'

/* Mencuri laci warung bakso dekat alun-alun, lalu tahu isinya. */
const misi: Misi = {
  id: 'laci-warung', judul: 'Laci Mbah Karso', pemberi: 'cak-dayat', kapan: { sesudah: ['nagih-utang'], jam: [10, 21], panas: 0 },
  tempat: { 'jalan-dayat': { x: -76, z: 74, a: 1.57 }, 'samping-bakso': { x: 52, z: 44.5, a: Math.PI } },
  orang: {
    'cak-dayat': { nama: 'Cak Dayat', di: 'jalan-dayat', rupa: { seed: 1601, kind: 'tongkrong', female: false, age: .3 } },
    'mbak-nur': { nama: 'Mbak Nur', di: 'samping-bakso', rupa: { seed: 1602, kind: 'ibu', female: true, age: .32 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'cak-dayat', obrolan: 'minta', tujuan: 'Ngobrol sama Cak Dayat', cabang: { mau: 'alih', nanti: 'batal' } },
    { id: 'alih', titik: 'Dari dekat Bakso Mbah Karso', jenis: 'bicara', dengan: 'mbak-nur', obrolan: 'alih', tujuan: 'Bikin Mbak Nur pergi dari Bakso Mbah Karso', bubar: ['mbak-nur'] },
    { id: 'laci', jenis: 'ambil', barang: 'laci uang', di: { x: 50.6, z: 47.5 }, tujuan: 'Ambil lacinya, mumpung dia pergi', waktu: 20, habis: 'Mbak Nur keburu balik.' },
    { id: 'kabur', jenis: 'lolos', mulai: 2, sambil: 'kabur', tujuan: 'Kabur. Satu alun-alun dengar.' },
    { id: 'isi', titik: 'Dari tempat ngumpet', jenis: 'bicara', obrolan: 'isi', tujuan: 'Intip isi lacinya', cabang: { setor: 'setor', balik: 'balikin' } },

    // laci ke yang menyuruh: uangnya lebih, namamu kurang
    { id: 'setor', jenis: 'serahkan', barang: 'laci uang', ke: 'cak-dayat', obrolan: 'setor', tujuan: 'Bawa lacinya ke Cak Dayat', hasil: { uang: 50000, dunia: { laci: 'hilang' }, pandangan: { 'cak-dayat': 1, warga: -2 } }, lanjut: 'selesai' },
    // laci ke yang punya: uangnya kurang, perutnya kenyang
    { id: 'balikin', jenis: 'serahkan', barang: 'laci uang', ke: 'mbak-nur', obrolan: 'balikin', tujuan: 'Balikin lacinya ke Mbak Nur', hasil: { uang: 15000, makan: 'bakso', dunia: { laci: 'balik' }, pandangan: { warga: 2, 'mbak-nur': 2 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Lacinya jalan pulang sendiri.' }, ditangkap: { teks: 'Kamu diamankan. Lacinya ikut dihitung.' },
  sesudah: [
    { siapa: 'mbak-nur', kalau: { dunia: { laci: 'hilang' } }, sapa: ['Laciku hilang, Mas. Kucingnya juga nggak ketemu.', 'Sekarang uangnya tak simpan di panci.'] },
    { siapa: 'mbak-nur', kalau: { dunia: { laci: 'balik' } }, sapa: ['Lacinya sekarang tak ikat. Takut angin, Mas.'] },
    { siapa: 'cak-dayat', kalau: { dunia: { laci: 'hilang' } }, sapa: ['Aku makan di sana lagi, Mas. Bonnya mulai dari nol.'] },
    { siapa: 'cak-dayat', kalau: { dunia: { laci: 'balik' } }, sapa: ['Lacinya kok balik? Aku ditagih, Mas. Empat puluh tujuh.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Cak Dayat (pelan): Mas. Bakso Mbah Karso, lacinya nggak pernah dikunci.
Kamu: Terus?
Cak Dayat: Ya kasihan. Laci kok dibiarkan sendirian.
? Bagianku berapa? -> rencana
? Aku nggak ikut-ikut => nanti

== rencana
Cak Dayat: Lumayan. Asal lacinya jangan dibuka. Janji.
Kamu: Kenapa?
Cak Dayat: Biar kagetnya bareng.
Cak Dayat: Yang jaga Mbak Nur. Orangnya gampang percaya.
=> mau

== alih
Mbak Nur: Pentolnya berapa, Mas?
? Mbak, kerupuknya dibawa kucing! -> kucing
? Itu di alun-alun artis bukan, Mbak? -> artis

== kucing
Mbak Nur (kaget): Lagi?! Yang kemarin saja belum bayar!

== artis
Mbak Nur (kaget): Mana? Mana? Rambutku gimana?

== kabur
Kamu (panik): Kok teriaknya maling? Kucingnya kan belum ketemu.

== isi
Kamu: Lho. Uangnya tiga ribu. Sisanya kertas bon.
Kamu: "Cak Dayat, bakso, bayar besok." Empat puluh tujuh lembar.
Kamu: Pantas nggak boleh dibuka.
? Tetap ke Cak Dayat, bagianku kan jelas => setor
? Balikin ke Mbak Nur saja => balik

== setor
Cak Dayat (gelisah): Nggak dibuka, kan?
Kamu: Nggak. Empat puluh tujuh itu banyak lho, Cak.
Cak Dayat (malu): Pentolnya kecil-kecil.
Cak Dayat: Ini bagianmu. Kita nggak pernah ketemu.

== balikin
Mbak Nur (kaget): Laciku! Kok bisa di sampeyan?
Kamu: Nemu, Mbak. Jatuh di jalan.
Mbak Nur: Laci kok jatuh.
Kamu: Anginnya kencang.
Mbak Nur: Ya sudah, makan dulu. Ini buat ongkos angin.
`,
}
export default misi
