import type { Misi } from '../mission'

/* ------------------------------------------------------------------ *
 *  CONTOH, BUKAN CERITA. Misi ini cuma membuktikan sistemnya jalan:   *
 *  naik motor, pilih jalan, dikejar, beli makan, dan dua akhir.       *
 *  Boleh dihapus kapan saja. Cara menulis: docs/menulis-misi.md       *
 * ------------------------------------------------------------------ */
const misi: Misi = {
  id: 'contoh-antar-titipan', judul: 'Antar titipan', contoh: true, pemberi: 'bu-sri', kapan: { panas: 1 },
  tempat: { 'warung-sri': { x: 31.9, z: 44, a: Math.PI }, 'rumah-karto': { x: 95, z: -190.5, a: -1.5 }, 'warung-yem': { x: 151.5, z: -8.4, a: 0 } },
  orang: {
    'bu-sri': { nama: 'Bu Sri', di: 'warung-sri', rupa: { seed: 211, female: true, age: .62, head: 'hijab', hijab: '#a8482c', outfit: 'gamis', top: '#4f7d6a', build: 1.08, moustache: false } },
    'mbah-karto': { nama: 'Mbah Karto', di: 'rumah-karto', rupa: { seed: 340, female: false, age: .93, head: 'peci', outfit: 'shirt', sarong: true, moustache: true, build: .95 } },
    'mbok-yem': { nama: 'Mbok Yem', di: 'warung-yem', rupa: { seed: 518, female: true, age: .8, head: 'bun', outfit: 'batik', moustache: false } },
  },
  kendaraan: { 'motor-sri': { nama: 'motor Bu Sri', jenis: 'motor', di: { x: 36, z: 43, a: 0 } } },
  langkah: [
    { id: 'terima', jenis: 'bicara', dengan: 'bu-sri', obrolan: 'terima', tujuan: 'Ngobrol sama Bu Sri', cabang: { mau: 'ambil', nanti: 'batal' } },
    { id: 'ambil', titik: 'Dari warung Bu Sri', jenis: 'ambil', barang: 'bungkusan', di: { x: 27, z: 44.2 }, tujuan: 'Ambil bungkusan di samping warung' },
    { id: 'motor', jenis: 'naik', apa: 'motor-sri', tujuan: 'Pinjam motor Bu Sri' },
    { id: 'jalur', jenis: 'pilih', tujuan: 'Pilih jalan ke rumah Mbah Karto', opsi: [{ teks: 'Jalan besar, lewat pos polisi', di: 'bundaran', lanjut: 'razia' }, { teks: 'Jalan belakang, muter', di: 'warung-yem', lanjut: 'nasi' }] },

    // jalan besar: cepat, tapi ada razia
    { id: 'razia', titik: 'Dari bundaran', jenis: 'lolos', mulai: 2, sambil: 'razia', tujuan: 'Ada razia. Jangan sampai ketangkap', hasil: { dunia: { 'titipan-jalur': 'besar' }, pandangan: { polisi: -1 } }, lanjut: 'serah-ribut' },

    // jalan belakang: jauh, tapi tenang dan sekalian makan
    { id: 'nasi', titik: 'Dari warung Mbok Yem', jenis: 'beli', barang: 'nasi jagung', harga: 16000, di: { x: 152.4, z: -7.6 }, tujuan: 'Beli nasi jagung dua, satu buat kamu', hasil: { makan: 'nasi jagung', pesan: 'Kenyang. Yang satu buat Mbah Karto.', dunia: { 'titipan-jalur': 'belakang' } }, lanjut: 'serah-tenang' },

    { id: 'serah-ribut', jenis: 'serahkan', barang: 'bungkusan', ke: 'mbah-karto', obrolan: 'tiba-ribut', tujuan: 'Antar bungkusan ke Mbah Karto', hasil: { uang: 40000, pandangan: { 'bu-sri': 1 } }, lanjut: 'selesai' },
    { id: 'serah-tenang', jenis: 'serahkan', barang: 'bungkusan', ke: 'mbah-karto', obrolan: 'tiba-tenang', tujuan: 'Antar sebelum nasinya dingin', waktu: 240, habis: 'Nasinya keburu dingin.', hasil: { uang: 55000, pandangan: { 'bu-sri': 1, 'mbah-karto': 2 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Bungkusannya diamankan warga.' }, ditangkap: { teks: 'Kamu diamankan. Bungkusannya ikut dicatat.' },
  sesudah: [
    { siapa: 'mbah-karto', kalau: { dunia: { 'titipan-jalur': 'besar' } }, sapa: ['Lho, kamu lagi. Yang ngejar masih ada?', 'Kalau ke sini, motornya dimatikan dari jauh.'] },
    { siapa: 'mbah-karto', kalau: { dunia: { 'titipan-jalur': 'belakang' } }, sapa: ['Mampir, Le. Kopinya masih panas.', 'Nasi jagungnya enak. Besok lagi, ya.'] },
    { siapa: 'bu-sri', sapa: ['Suwun ya, Mas. Motorku jadi irit.', 'Belum ada titipan lagi.'] },
  ],
  // Bagian di bawah ini teks biasa. Boleh diubah tanpa mengerti program.
  obrolan: `
== terima
[kamera dua]
Bu Sri (buru-buru): Mas, nganggur ta? Titip bungkusan ini, antar ke Mbah Karto.
Kamu: Isinya apa, Bu?
Bu Sri: Abon. Kalau ada yang tanya, abon. Kalau nggak ada yang tanya, nggak usah cerita.
? Oke, saya antar -> berangkat
? Nanti dulu, Bu => nanti

== berangkat
Bu Sri: Rumahnya di Jalan Semringah, sebelah utara. Pakai motorku, kuncinya nyantol.
Bu Sri (pelan): Lewat bundaran cepat, tapi ada razia. Lewat Caping muter, tapi sepi.
=> mau

== razia
Kamu (panik): Waduh. SIM-ku di jaket satunya.
Kamu: Jaket satunya masih kredit.

== tiba-ribut
Mbah Karto (kaget): Lho, kok ngos-ngosan? Dikejar apa?
Kamu: Dikejar aturan, Mbah.
Mbah Karto: Ya sudah, ini ongkosnya. Pulangnya jangan lewat depan rumahku.

== tiba-tenang
Mbah Karto (senang): Bungkusannya utuh, nasinya masih anget. Anaknya siapa kamu ini?
Kamu: Anak orang, Mbah.
Mbah Karto: Pantes sopan. Ini ongkosnya, tak tambahi. Kalau lapar, mampir.
`,
}
export default misi
