import type { Misi } from '../mission'

/* Menagih utang untuk koperasi yang asasnya kekeluargaan. Dua jalan keluar: digertak (uang penuh, omongan orang ikut penuh) atau didengarkan (uang separuh, orangnya utuh). */
const misi: Misi = {
  id: 'nagih-utang', judul: 'Asas kekeluargaan', pemberi: 'pak-broto', kapan: { jam: [6, 22], panas: 1 },
  tempat: { 'depan-plaza': { x: 30, z: -61, a: 0 }, 'mulut-gang': { x: -109, z: 25.5, a: 1.77 }, 'ujung-gang': { x: -106.6, z: 110.6, a: 1.37 }, 'gerobak-wakidi': { x: -10, z: 43.5, a: Math.PI } },
  orang: {
    'pak-broto': { nama: 'Pak Broto', di: 'depan-plaza', rupa: { seed: 77, kind: 'bandar', female: false, age: .6 } },
    'bu-rt': { nama: 'Bu RT', di: 'mulut-gang', rupa: { seed: 903, kind: 'bulik', female: true, age: .58 } },
    'cak-wakidi': { nama: 'Cak Wakidi', di: 'ujung-gang', berani: .3, rupa: { seed: 455, kind: 'paklek', female: false, age: .5 } },
  },
  langkah: [
    { id: 'terima', jenis: 'bicara', dengan: 'pak-broto', obrolan: 'terima', tujuan: 'Ngobrol sama Pak Broto', cabang: { siap: 'tanya', nanti: 'batal' } },
    { id: 'tanya', titik: 'Dari depan plaza', jenis: 'bicara', dengan: 'bu-rt', obrolan: 'tanya', tujuan: 'Tanya Bu RT di mulut Gang Melar' },
    { id: 'ketemu', titik: 'Dari mulut gang', jenis: 'bicara', dengan: 'cak-wakidi', obrolan: 'ketemu', tujuan: 'Temui Cak Wakidi di ujung gang', cabang: { takut: 'gertak', paham: 'dengar' } },

    // menakuti: uangnya penuh, omongan orang ikut penuh
    { id: 'gertak', jenis: 'hadapi', siapa: 'cak-wakidi', cara: 'gertak', tujuan: 'Gertak Cak Wakidi sampai mau bayar' },
    { id: 'bayar', jenis: 'bicara', dengan: 'cak-wakidi', obrolan: 'bayar', tujuan: 'Ambil uangnya', hasil: { barang: 'uang tagihan', dunia: { 'utang-wakidi': 'lunas' }, pandangan: { warga: -2, 'cak-wakidi': -3 } }, lanjut: 'setor-penuh' },

    // mendengarkan: uangnya separuh, orangnya utuh
    { id: 'dengar', jenis: 'bicara', dengan: 'cak-wakidi', obrolan: 'dengar', tujuan: 'Dengarkan Cak Wakidi', hasil: { barang: 'uang cicilan', dunia: { 'utang-wakidi': 'dicicil' }, pandangan: { warga: 1, 'cak-wakidi': 3 } }, lanjut: 'setor-cicil' },

    { id: 'setor-penuh', titik: 'Dari ujung gang', jenis: 'serahkan', barang: 'uang tagihan', ke: 'pak-broto', obrolan: 'setor-penuh', tujuan: 'Setor uangnya ke Pak Broto', hasil: { uang: 60000, pandangan: { 'pak-broto': 1 } }, lanjut: 'selesai' },
    { id: 'setor-cicil', titik: 'Dari ujung gang', jenis: 'serahkan', barang: 'uang cicilan', ke: 'pak-broto', obrolan: 'setor-cicil', tujuan: 'Setor cicilannya ke Pak Broto', hasil: { uang: 35000, pandangan: { 'pak-broto': -1 } }, lanjut: 'selesai' },
  ],
  sesudah: [
    { siapa: 'pak-broto', sapa: ['Butuh pinjaman, Mas? Gampang masuknya.', 'Koperasi kami buka terus. Keluarnya yang susah.'] },
    { siapa: 'cak-wakidi', di: 'gerobak-wakidi', kalau: { dunia: { 'utang-wakidi': 'dicicil' } }, sapa: ['Mas! Gerobakku jalan lagi. Pentolnya gratis, sekali ini.', 'Sudah dicicil dua kali, Mas. Tanya Pak Broto.'] },
    { siapa: 'cak-wakidi', di: 'gerobak-wakidi', kalau: { dunia: { 'utang-wakidi': 'lunas' } }, sapa: ['Sudah lunas kan, Mas? Sudah, kan?', 'Saya cuma lewat, Mas. Cuma lewat.'] },
    { siapa: 'bu-rt', kalau: { dunia: { 'utang-wakidi': 'lunas' } }, sapa: ['Oh, sampeyan. Yang bentak-bentak di gang itu.'] },
    { siapa: 'bu-rt', kalau: { dunia: { 'utang-wakidi': 'dicicil' } }, sapa: ['Nah, gitu lho, Mas. Ditagih, bukan dimakan.'] },
  ],
  obrolan: `
== terima
[kamera dua]
Pak Broto (ramah): Mas, koperasi saya ini asasnya kekeluargaan.
Pak Broto: Makanya kalau telat bayar, saya kirim keluarga.
Kamu: Saya bukan keluarga Bapak.
Pak Broto: Hari ini iya. Namanya Cak Wakidi, orang Gang Melar.
? Saya tagihkan => siap
? Cari orang lain, Pak => nanti

== tanya
Bu RT (curiga): Cari siapa? Kalau sales panci, sudah ada tiga.
Kamu: Cak Wakidi, Bu.
Bu RT: Di ujung gang, sebelah selatan. Dia nggak sembunyi, katanya.

== ketemu
Cak Wakidi (kaget): Saya nggak ada, Mas.
Kamu: Lha ini siapa?
Cak Wakidi: Ini lagi keluar sebentar.
? Bayar sekarang => takut
? Ceritanya gimana, Cak? => paham

== bayar
Cak Wakidi (takut): Ini, Mas, ini. Tadinya buat ban gerobak.
Cak Wakidi: Nggak apa-apa. Miring dikit malah nyeni.

== dengar
Cak Wakidi (capek): Gerobakku di depan plaza. Yang beli cuma satpam.
Cak Wakidi: Satpamnya juga ngutang.
Kamu: Adanya berapa?
Cak Wakidi: Separuh. Sisanya tiap Senin. Tak tulis di tisu, ya.

== setor-penuh
Pak Broto (senang): Utuh. Keluarga memang harus tegas.
Pak Broto: Ini bagianmu. Potong administrasi, potong kekeluargaan.

== setor-cicil
Pak Broto (kesal): Separuh? Koperasi saya bukan koperasi.
Kamu: Sisanya tiap Senin, Pak. Ini tisunya.
Pak Broto: Tisunya resmi, ya? Ya sudah. Ini bagianmu.
`,
}
export default misi
