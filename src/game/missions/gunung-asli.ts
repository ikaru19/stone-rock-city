import type { Misi } from '../mission'

/* Bu Linda mau lihat gunung yang asli, yang mirip brosur. Gunung yang beneran
   dianggap kurang asli. Jalan kaki mengantar tamu, calo foto diusir. */
const misi: Misi = {
  id: 'gunung-asli', judul: 'Gunung yang asli', pemberi: 'mas-guntur', kapan: { sesudah: ['rapat-sate'], jam: [6, 18], panas: 0 },
  tempat: { 'pintu-selatan': { x: 6, z: 34.4, a: 0 }, 'spot-gunung': { x: -67.4, z: -7.5, a: -1.57 }, 'foto-abadi': { x: -105, z: -54, a: 0 } },
  orang: {
    'mas-guntur': { nama: 'Mas Guntur', di: 'pintu-selatan', rupa: { seed: 1701, kind: 'mahasiswa', female: false, age: .3 } },
    'bu-linda': { nama: 'Bu Linda', di: { x: 8.2, z: 34.3, a: -1.2 }, rupa: { seed: 1702, kind: 'wisata', female: true, age: .5 } },
  },
  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'mas-guntur', obrolan: 'minta', tujuan: 'Ngobrol sama Mas Guntur', cabang: { siap: 'jalan', nanti: 'batal' } },
    { id: 'jalan', titik: 'Dari selatan alun-alun', jenis: 'lindungi', siapa: 'bu-linda', ke: 'spot-gunung', pengganggu: 2, tujuan: 'Antar Bu Linda lihat gunung. Usir calo foto' },
    { id: 'protes', jenis: 'bicara', dengan: 'bu-linda', di: 'spot-gunung', obrolan: 'protes', tujuan: 'Tanya pendapat Bu Linda' },
    { id: 'studio', titik: 'Dari barat alun-alun', jenis: 'lindungi', siapa: 'bu-linda', di: 'spot-gunung', ke: 'foto-abadi', pengganggu: 1, tujuan: 'Antar Bu Linda ke Foto Abadi' },
    { id: 'puas', jenis: 'bicara', dengan: 'bu-linda', di: 'foto-abadi', obrolan: 'puas', tujuan: 'Tunjukkan gunung yang mirip brosur', hasil: { uang: 50000, pandangan: { 'mas-guntur': 1 } }, lanjut: 'selesai' },
  ],
  sesudah: [
    { siapa: 'mas-guntur', sapa: ['Tamuku sekarang minta air terjun yang asli.', 'Brosurnya sudah kuganti. Angsanya kuhapus.'] },
    { siapa: 'bu-linda', di: 'foto-abadi', kalau: { belum: ['helm-tukar'] }, sapa: ['Sudah empat puluh kali foto. Angsanya nurut.'] },
  ],
  obrolan: `
== minta
[kamera dua]
Mas Guntur (pasrah): Mas, tamuku minta lihat gunung yang asli.
Kamu: Lha itu gunungnya. Besar.
Mas Guntur: Katanya itu kurang asli. Nggak mirip brosur.
? Biar aku yang antar -> titip
? Gunungnya suruh ganti baju saja => nanti

== titip
Mas Guntur: Itu Bu Linda. Jalan kaki saja, sambil dijaga.
Mas Guntur: Calo foto keliling lagi banyak. Suruh pergi semua.
=> siap

== protes
[kamera dua]
Kamu: Nah, Bu. Dari sini kelihatan semua.
Bu Linda (kecewa): Kok hijau? Di brosur biru.
Kamu: Birunya kalau dari jauh, Bu.
Bu Linda: Di brosur juga ada angsa. Angsanya mana?
Kamu: Oh, gunung yang itu. Saya tahu tempatnya, Bu.

== puas
[kamera dua]
Bu Linda (terharu): Ini dia! Gunungnya biru, angsanya dua!
Kamu: Itu kain latar, Bu. Lukisan tahun delapan lima.
Bu Linda: Pantas. Asli memang awet.
Kamu: Yang di luar tadi, Bu?
Bu Linda: Itu pasti tiruannya.
`,
}
export default misi
