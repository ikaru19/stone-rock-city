import type { Misi } from '../mission'

/* ------------------------------------------------------------------ *
 *  CONTOH, BUKAN CERITA. Misi ini cuma membuktikan sistemnya jalan:   *
 *  mencari orang, memilih antara menakuti dan mendengarkan, dan hasil *
 *  yang masih kelihatan sesudahnya.                                   *
 *  Boleh dihapus kapan saja. Cara menulis: docs/menulis-misi.md       *
 * ------------------------------------------------------------------ */
const misi: Misi = {
  id: 'contoh-tagih-utang', judul: 'Tagih utang', contoh: true, pemberi: 'pak-broto', kapan: { jam: [6, 22], panas: 1 },
  tempat: { 'depan-plaza': { x: 30, z: -61, a: 0 }, 'mulut-gang': { x: -109, z: 25.5, a: 1.5 }, 'ujung-gang': { x: -106.6, z: 110.6, a: 1.5 }, 'gerobak-jum': { x: -39, z: 43.6, a: Math.PI } },
  orang: {
    'pak-broto': { nama: 'Pak Broto', di: 'depan-plaza', rupa: { seed: 77, female: false, age: .6, head: 'side', outfit: 'batik', build: 1.2, moustache: true, sarong: false, shorts: false } },
    'bu-rt': { nama: 'Bu RT', di: 'mulut-gang', rupa: { seed: 903, female: true, age: .58, head: 'hijab', hijab: '#35607c', outfit: 'gamis', moustache: false } },
    'cak-jum': { nama: 'Cak Jum', di: 'ujung-gang', berani: .3, rupa: { seed: 455, female: false, age: .5, head: 'cap', outfit: 'tee', build: .92, moustache: false } },
  },
  langkah: [
    { id: 'terima', jenis: 'bicara', dengan: 'pak-broto', obrolan: 'terima', tujuan: 'Ngobrol sama Pak Broto', cabang: { siap: 'cari', nanti: 'batal' } },
    { id: 'cari', titik: 'Dari depan plaza', jenis: 'pergi', ke: 'gang-melati', jarak: 14, tujuan: 'Cari Cak Jum di sekitar Gang Melar' },
    { id: 'tanya', jenis: 'bicara', dengan: 'bu-rt', obrolan: 'tanya', tujuan: 'Tanya Bu RT, dia pasti tahu' },
    { id: 'ketemu', titik: 'Dari mulut gang', jenis: 'bicara', dengan: 'cak-jum', obrolan: 'ketemu', tujuan: 'Temui Cak Jum di ujung gang', cabang: { takut: 'gertak', paham: 'dengar' } },

    // menakuti: uangnya penuh, omongan orang ikut penuh
    { id: 'gertak', jenis: 'hadapi', siapa: 'cak-jum', cara: 'gertak', tujuan: 'Gertak Cak Jum sampai mau bayar' },
    { id: 'bayar', jenis: 'bicara', dengan: 'cak-jum', obrolan: 'bayar', tujuan: 'Ambil uangnya', hasil: { barang: 'uang tagihan', dunia: { 'utang-jum': 'lunas' }, pandangan: { warga: -2, 'cak-jum': -3 } }, lanjut: 'setor-penuh' },

    // mendengarkan: uangnya separuh, orangnya utuh
    { id: 'dengar', jenis: 'bicara', dengan: 'cak-jum', obrolan: 'dengar', tujuan: 'Dengarkan Cak Jum', hasil: { barang: 'uang cicilan', dunia: { 'utang-jum': 'dicicil' }, pandangan: { warga: 1, 'cak-jum': 3 } }, lanjut: 'setor-cicil' },

    { id: 'setor-penuh', titik: 'Dari ujung gang', jenis: 'serahkan', barang: 'uang tagihan', ke: 'pak-broto', obrolan: 'setor-penuh', tujuan: 'Setor uangnya ke Pak Broto', hasil: { uang: 60000, pandangan: { 'pak-broto': 1 } }, lanjut: 'selesai' },
    { id: 'setor-cicil', titik: 'Dari ujung gang', jenis: 'serahkan', barang: 'uang cicilan', ke: 'pak-broto', obrolan: 'setor-cicil', tujuan: 'Setor cicilannya ke Pak Broto', hasil: { uang: 30000, pandangan: { 'pak-broto': -1 } }, lanjut: 'selesai' },
  ],
  sesudah: [
    { siapa: 'cak-jum', di: 'gerobak-jum', kalau: { dunia: { 'utang-jum': 'dicicil' } }, sapa: ['Mas! Gerobakku jalan lagi. Pentolnya gratis, sekali ini.', 'Sudah dicicil dua kali, Mas. Tanya Pak Broto.'] },
    { siapa: 'cak-jum', di: 'gerobak-jum', kalau: { dunia: { 'utang-jum': 'lunas' } }, sapa: ['Sudah lunas kan, Mas? Sudah, kan?', 'Saya cuma lewat, Mas. Cuma lewat.'] },
    { siapa: 'bu-rt', kalau: { dunia: { 'utang-jum': 'lunas' } }, sapa: ['Oh, sampeyan. Yang bentak-bentak di gang itu.'] },
    { siapa: 'bu-rt', kalau: { dunia: { 'utang-jum': 'dicicil' } }, sapa: ['Nah, gitu lho, Mas. Ditagih, bukan dimakan.'] },
  ],
  // Bagian di bawah ini teks biasa. Boleh diubah tanpa mengerti program.
  obrolan: `
== terima
[kamera dua]
Pak Broto (ramah): Mas, koperasi saya ini asasnya kekeluargaan.
Pak Broto: Makanya kalau telat bayar, saya kirim keluarga.
Kamu: Saya bukan keluarga Bapak.
Pak Broto: Hari ini iya. Namanya Cak Jum, biasanya di Gang Melar. Utangnya seratus ribu.
? Saya tagihkan => siap
? Cari orang lain, Pak => nanti

== tanya
Bu RT (curiga): Cari siapa? Kalau sales panci, sudah ada tiga.
Kamu: Cak Jum, Bu.
Bu RT: Oh. Dia di ujung gang sebelah selatan. Katanya sih nggak sembunyi.

== ketemu
Cak Jum (kaget): Saya nggak ada, Mas.
Kamu: Lha ini siapa?
Cak Jum: Ini lagi keluar sebentar.
? Bayar sekarang => takut
? Ceritanya gimana, Cak? => paham

== bayar
Cak Jum (takut): Ini, Mas, ini. Uang seragam sekolah. Nggak apa-apa, seragamnya masih muat.

== dengar
Cak Jum (capek): Gerobakku di depan plaza. Plazanya sepi, yang beli cuma satpam.
Cak Jum: Satpamnya juga ngutang.
Kamu: Adanya berapa?
Cak Jum: Separuh. Sisanya tiap Senin. Tulis saja, saya tanda tangan.

== setor-penuh
Pak Broto (senang): Utuh. Memang keluarga itu harus tegas.
Pak Broto: Ini bagianmu. Potong administrasi, potong kekeluargaan.

== setor-cicil
Pak Broto (kesal): Separuh? Koperasi saya bukan koperasi.
Kamu: Sisanya tiap Senin. Kalau dia lari, Bapak nggak dapat apa-apa.
Pak Broto: Hmm. Ya sudah. Bagianmu juga saya cicil, tapi lunas hari ini.
`,
}
export default misi
