import type { Misi } from '../mission'

/* Paket yang bunyi terus, lewat gang tempat orang tidur siang. */
const misi: Misi = {
  id: 'paket-dihadang', judul: 'Paketnya bunyi', pemberi: 'mas-aldi', kapan: { sesudah: ['setor-motor'], jam: [7, 20], panas: 1 },
  tempat: { 'mulut-kenangan': { x: 120, z: 87.5, a: 2.95 }, 'ujung-ayem': { x: 111, z: -196, a: -.2 } },
  orang: {
    'mas-aldi': { nama: 'Mas Aldi', di: 'mulut-kenangan', rupa: { seed: 1801, kind: 'kurir', female: false, age: .28 } },
    'cak-gondo': { nama: 'Cak Gondo', di: { x: 147.5, z: -146, a: -1.57 }, berani: .75, rupa: { seed: 1802, kind: 'jawara', female: false, age: .62 } },
    'mas-jarot': { nama: 'Mas Jarot', di: { x: 144, z: -148, a: 1.57 }, berani: .6, rupa: { seed: 1803, kind: 'anakbuah', female: false, age: .3 } },
    'mas-paijo': { nama: 'Mas Paijo', di: { x: 148.5, z: -150.5, a: -1.77 }, berani: 0, rupa: { seed: 1804, kind: 'bola', female: false, age: .26 } },
    'mas-yudis': { nama: 'Mas Yudis', di: 'ujung-ayem', rupa: { seed: 1805, kind: 'skena', female: false, age: .24 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mas-aldi', obrolan: 'minta', tujuan: 'Ngobrol sama Mas Aldi', cabang: { mau: 'paket', nanti: 'batal' } },
    { id: 'paket', titik: 'Dari Mas Aldi', jenis: 'ambil', barang: 'paket bunyi', di: { x: 115.5, z: 91 }, tujuan: 'Ambil paketnya di mulut Gang Kenangan' },
    { id: 'hadang', jenis: 'bicara', dengan: 'cak-gondo', obrolan: 'hadang', sambil: 'bunyi', tujuan: 'Antar lewat Gang Adem Ayem' },
    { id: 'satu', titik: 'Dari tengah Gang Adem Ayem', jenis: 'hadapi', siapa: 'cak-gondo', cara: 'lawan', tujuan: 'Hadapi Cak Gondo', bubar: ['mas-paijo'] },
    { id: 'dua', jenis: 'hadapi', siapa: 'mas-jarot', cara: 'lawan', sambil: 'kabur', tujuan: 'Hadapi Mas Jarot' },
    { id: 'antar', titik: 'Dari Gang Adem Ayem', jenis: 'serahkan', barang: 'paket bunyi', ke: 'mas-yudis', obrolan: 'tiba', tujuan: 'Antar paketnya ke Mas Yudis, ujung gang', hasil: { uang: 90000, pandangan: { 'mas-aldi': 2 } }, lanjut: 'selesai' },
  ],
  tumbang: { teks: 'Kamu tumbang. Paketnya masih bunyi.' }, ditangkap: { teks: 'Kamu diamankan. Satu kantor jadi melek.' },
  sesudah: [
    { siapa: 'mas-aldi', sapa: ['Kupingku sudah sepi, Mas. Malah kangen.', 'Paket hari ini diam semua. Aku curiga.'] },
    { siapa: 'mas-yudis', sapa: ['Sekarang bangunku tepat waktu, Mas. Tetangga juga.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Mas Aldi (gelisah): Mas, titip paket satu. Aku sudah nggak kuat.
Kamu: Berat?
Mas Aldi: Enteng. Tapi dari subuh bunyi terus.
? Sini, tak antarkan -> alamat
? Bunyi? Nggak dulu => nanti

== alamat
Mas Aldi: Buat Mas Yudis, ujung Gang Adem Ayem. Lewat gangnya saja.
Mas Aldi: Jangan digoyang. Nanti dia tambah semangat.
=> mau

== bunyi
Kamu: Kring, kring. Iya, sabar. Sebentar lagi.
Kamu: Semua orang lihat. Senyum saja.

== hadang
Cak Gondo (marah): Heh! Siapa yang bunyi dari tadi?
Kamu: Paketnya, Cak. Bukan saya.
Cak Gondo: Ini jam tidurku. Paketnya tinggal sini, tak injak.
Mas Jarot (ngantuk): Iya! Aku juga baru merem!
Kamu: Paket orang, Cak. Nggak bisa.
Mas Paijo (pelan): Aku ikut marah juga nggak apa-apa, ya?

== kabur
Mas Paijo (lari): Aku cuma numpang tidur, Mas! Sumpah!

== tiba
Mas Yudis (ngantuk): Paket apa, Mas? Aku baru bangun.
Kamu: Jam weker. Dua puluh empat biji. Nyala semua.
Mas Yudis: Wah, telat. Aku sudah telanjur bangun.
Kamu: Biasanya bangun jam berapa?
Mas Yudis: Nah, itu. Makanya pesan.
Mas Yudis: Ini ongkosnya. Matikannya di mana, ya?
`,
}
export default misi
