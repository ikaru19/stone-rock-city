/* The plan for people: who lives in which part of the town, how close together, in what kind of houses. The outlines are not drawn by hand any more: wilayah.mjs works them out from the real streets.
 * Everything here is written by hand after the real villages (docs/peta-besar/kenal, patokan/*.md) and GANG-BATU.md; the maker (kavling.mjs) works it out house by house. */

/** How a kind of neighbourhood is laid out. strip = two rows of plots back to back plus their alley, silang = longest row without a cross alley, w = plot width, tepi = clear width of the alley along the outer edge (0 = the kitchens look out on the field).
 * T = thickness of the blocks between the alleys, [weight, from, to]; satu = depth of a row of homes; dua = depth of a row where a second house stands behind the first,
 * with its own passage of `lorong` metres beside it (w2, toko2 = width of such a double plot); buntu = share of the cuts that become a dead end; hadap = share that seeks a crossing; siku = share that turns a corner; mulut = metres of street front for one mouth. */
export const JENIS = {
  kampung: { strip: 26, silang: 210, mobil: 112, w: [5.4, 7.2], toko: [4.4, 6], kepala: 13, gang: [1.9, 2.4], kecil: [1.7, 2], tepi: 1.8, set: [.4, 2.2], y0: 1940, T: [[3, 44, 51], [1, 33, 39]], satu: [11.5, 13.5], dua: [20.8, 25], w2: [6.9, 8.3], toko2: [6.4, 7.8], lorong: 1.7, buntu: .3, hadap: .8, mulut: 62, pita: 62, bagianBuntu: .24, siku: .15 },
  rapat: { strip: 31, silang: 220, mobil: 112, w: [6.7, 9], toko: [5, 6.5], kepala: 14, gang: [1.9, 2.3], kecil: [1.7, 2], tepi: 1.9, set: [1.2, 3], y0: 1935, T: [[4, 46, 54], [1, 37, 43]], satu: [12.5, 15], dua: [21, 26], w2: [7.6, 9.3], toko2: [6.8, 8.2], lorong: 1.7, buntu: .3, hadap: .8, mulut: 62, pita: 62, bagianBuntu: .24, siku: .15 },
  desa: { strip: 38, silang: 130, mobil: 170, w: [9.5, 13], toko: [6, 8], kepala: 0, gang: [2, 2.4], kecil: [1.8, 2.1], tepi: 0, set: [2.6, 5.4], y0: 1925, T: [[1, 36, 43]], satu: [14.5, 20], buntu: .25, hadap: .3, mulut: 130, pita: 120, bagianBuntu: .26, siku: .1 },
  vila: { strip: 44, silang: 95, mobil: 80, w: [12, 17], toko: [7, 9], kepala: 0, gang: [3.6, 4], kecil: [2, 2.4], tepi: 0, set: [4, 7], y0: 1978 },
  perumahan: { strip: 29.5, silang: 175, mobil: 1, w: [7, 7], toko: [5, 5], kepala: 0, gang: [5, 5], kecil: [2.4, 2.4], tepi: 0, set: [3, 3], y0: 2015, lurus: true },
}
const K = 'kampung', R = 'rapat', V = 'desa'
/**
 * One line per district; `kampung` changes single quarters. warga = who lives there (warga.mjs), tipe = house types by weight, campur = what stands on the plots besides homes, by weight in percent, gang = where the alleys get their own names from,
 * dalam = metres from a street that people live (else 62 in town, 27 +- 11 in a village), miring = steepest ground that is built on, lereng = alleys keep their height along the slope, sungai = metres to the water. A district without `jenis` has no homes.
 */
export const KAWASAN = {
  /* ---- the town ---- */
  'Jungkat': { jenis: K, lubang: 32000, warga: 'pasar', gang: 'burung', o: { bobot: 1.5 }, tipe: { kampung: 5, tumbuh: 5, 'joglo-desa': 1 }, campur: { kos: 6 }, toko: 'umum' },
  'Jungkat Lor': { jenis: K, lubang: 32000, warga: 'bantaran', gang: 'ikan', o: { benih: 18 }, sungai: 8, miring: .3, tipe: { kali: 4, kampung: 4, tumbuh: 4 }, campur: { kos: 4 }, toko: 'umum' },
  'Ngunggah': { jenis: R, lubang: 32000, warga: 'kantor', gang: 'kantor', tipe: { kampung: 3, 'joglo-desa': 3, tumbuh: 3 }, campur: { kos: 5 }, toko: 'kantor' },
  'Penginepan': { jenis: R, warga: 'apel', gang: 'buah', lereng: true, miring: .3, tipe: { kampung: 5, tumbuh: 4, 'joglo-desa': 1 }, campur: { kos: 4, vila: 3 }, toko: 'umum' },
  'Jungkat Kidul': { jenis: K, lubang: 32000, warga: 'jejer', gang: 'bola', tipe: { kampung: 4, tumbuh: 6 }, campur: { kos: 9 }, toko: 'umum', kampung: { 'Kampung Jungkat Kidul Njero': { jenis: R, gang: 'kayu' }, 'Kampung Jungkat Kidul Nduwur': { gang: 'burung' } } },
  'Temu Mas': { jenis: K, lubang: 32000, warga: 'pasar', gang: 'pasar', tipe: { kampung: 5, tumbuh: 4 }, campur: { kos: 6 }, toko: 'pasar', kampung: { 'Kampung Temu Mas Lor': { gang: 'pasaran', toko: 'umum' }, 'Kampung Temu Mas Kidul': { jenis: R, gang: 'pasaran' } } },
  'Temu Mas Wetan': { jenis: R, warga: 'sawah', gang: 'sawah', dalam: 44, ayun: 12, tipe: { kampung: 4, tumbuh: 3, 'joglo-desa': 2 }, campur: { 'kebun-sayur': 4 }, toko: 'desa' },
  'Songgo Rejeki': { jenis: R, warga: 'sledren', gang: 'kayu', dalam: 44, ayun: 12, tipe: { kampung: 4, 'joglo-desa': 2, tumbuh: 3 }, campur: { kos: 2 }, toko: 'umum' },
  'Sumuk': { jenis: V, warga: 'sumuk', gang: 'banyu', miring: .3, dalam: 40, ayun: 8, tipe: { vila: 6, tumbuh: 3, kampung: 1 }, campur: { vila: 62, kos: 7 }, toko: 'oleh' },
  'Tanjakan Mantol': {}, 'Tikungan Apel': {}, 'Banyu Umeb': {},
  /* ---- its villages ---- */
  'Banyu Merto': { jenis: V, warga: 'puhan', gang: 'susu', lereng: true, miring: .3, tipe: { kampung: 5, 'joglo-desa': 2, tumbuh: 1 }, campur: { kandang: 26 }, toko: 'desa' },
  'Sumber Kabar': { jenis: V, warga: 'sledren', gang: 'sayur', tipe: { kampung: 4, 'joglo-desa': 3, tumbuh: 2 }, campur: { 'kebun-sayur': 9, kandang: 3 }, toko: 'desa' },
  'Sido Kembang': { jenis: R, warga: 'kembang', gang: 'kembang', dalam: 50, ayun: 10, tipe: { kampung: 3, 'joglo-desa': 2, tumbuh: 3 }, campur: { bibit: 13 }, toko: 'kembang' },
  'Oro-Oro Jembar': { jenis: R, warga: 'kidul', gang: 'pasaran', dalam: 48, ayun: 12, miring: .28, tipe: { kampung: 5, tumbuh: 4, 'joglo-desa': 1 }, campur: { kos: 4, kandang: 2 }, toko: 'umum', kampung: { 'Kampung Oro-Oro Jembar Kidul': { gang: 'susu' }, 'Kampung Oro-Oro Jembar Kulon': { gang: 'kayu' } } },
  'Jembar Kulon': { jenis: V, warga: 'kidul', gang: 'apel', lereng: true, miring: .3, tipe: { kampung: 4, vila: 1, tumbuh: 3 }, campur: { vila: 12 }, toko: 'oleh' },
  'Bukit Ngalamun': { jenis: V, warga: 'puhan', gang: 'adem', miring: .3, tipe: { kampung: 4, 'joglo-desa': 1, vila: 1 }, campur: { vila: 8, kandang: 8 }, toko: 'desa' },
  /* ---- the south-east ---- */
  'Mbejo': { jenis: K, warga: 'tempe', gang: 'dele', tipe: { tempe: 2, kampung: 5, tumbuh: 3 }, campur: { 'pabrik-kecil': 17, kos: 2 }, toko: 'oleh', kampung: { 'Kampung Mbejo Lor': { jenis: R, gang: 'pasaran', campur: { 'pabrik-kecil': 8 } } } },
  'Mojok Rejo': { jenis: R, warga: 'gerbang', gang: 'buah', dalam: 46, ayun: 12, tipe: { kampung: 4, tumbuh: 4, 'joglo-desa': 1 }, campur: { kos: 4 }, toko: 'oleh' },
  'Dhelikan': { jenis: R, warga: 'sawah', gang: 'sawah', dalam: 44, ayun: 12, tipe: { kampung: 5, tumbuh: 2, 'joglo-desa': 2 }, campur: { kandang: 2, 'kebun-sayur': 3 }, toko: 'sopir' },
  'Dadar Rejo': { jenis: K, warga: 'baru', gang: 'jagung', tipe: { kampung: 3, tumbuh: 6 }, campur: { kos: 14 }, toko: 'umum', kampung: { 'Kampung Dadar Rejo Kulon': { jenis: 'perumahan', gang: 'blok', tipe: { perumahan: 1 }, campur: {} } } },
  'Terong Rejo': { jenis: V, warga: 'sawah', gang: 'sayur', tipe: { kampung: 5, 'joglo-desa': 2, tumbuh: 2 }, campur: { lumbung: 0, 'kebun-sayur': 4 }, toko: 'desa' },
  'Ijo Rejo': { jenis: R, warga: 'watu', gang: 'kayu', dalam: 50, ayun: 10, tipe: { kampung: 5, tumbuh: 3, 'joglo-desa': 1 }, campur: { toko: 5, kos: 2 }, toko: 'batu' },
  'Mlengkung': { jenis: V, warga: 'resik', gang: 'resik', lereng: true, miring: .3, tipe: { kampung: 5, 'joglo-desa': 2, tumbuh: 2 }, campur: { kandang: 5 }, toko: 'desa' },
  /* ---- the north ---- */
  'Pandan Wangi': { jenis: V, warga: 'bukit', gang: 'buah', lereng: true, miring: .3, tipe: { kampung: 4, 'joglo-desa': 2, tumbuh: 3 }, campur: { 'kebun-sayur': 7 }, toko: 'desa' },
  'Purna Tugas': { jenis: V, warga: 'wetan', gang: 'jagung', miring: .3, tipe: { kampung: 5, 'joglo-desa': 3, tumbuh: 1 }, campur: { kandang: 13 }, toko: 'desa' },
  'Bumi Adem': { jenis: R, warga: 'bukit', gang: 'banyu', dalam: 46, ayun: 12, lereng: true, miring: .3, tipe: { 'joglo-desa': 3, kampung: 4, tumbuh: 2 }, campur: { 'kebun-sayur': 4 }, toko: 'desa' },
  'Bulu Tangkis': { jenis: R, warga: 'bukit', gang: 'kayu', dalam: 44, ayun: 12, lereng: true, miring: .3, tipe: { kampung: 5, 'joglo-desa': 2, tumbuh: 2 }, campur: { kandang: 3 }, toko: 'desa' },
  'Gunung Sore': { jenis: V, warga: 'mawar', gang: 'mawar', miring: .3, tipe: { 'joglo-desa': 3, kampung: 4, tumbuh: 1 }, campur: { bibit: 12 }, toko: 'desa' },
  'Nuwun Sewu Ngisor': { jenis: R, warga: 'nduwur', gang: 'apel', dalam: 50, ayun: 10, lereng: true, miring: .3, tipe: { kampung: 5, tumbuh: 3, 'joglo-desa': 2 }, campur: { kos: 2 }, toko: 'desa' },
  'Nuwun Sewu': { jenis: V, warga: 'nduwur', gang: 'apel', lereng: true, miring: .3, tipe: { kampung: 4, 'joglo-desa': 2, tumbuh: 2 }, campur: { vila: 6 }, toko: 'oleh' },
  'Sumber Wangi': { jenis: V, warga: 'nduwur', gang: 'sayur', lereng: true, miring: .3, tipe: { kampung: 5, 'joglo-desa': 2, tumbuh: 1 }, campur: { kandang: 12 }, toko: 'desa' },
  'Kungkum': { jenis: V, warga: 'nduwur', gang: 'apel', lereng: true, miring: .3, tipe: { kampung: 5, 'joglo-desa': 2, tumbuh: 1 }, campur: { 'kebun-sayur': 6, kandang: 4 }, toko: 'desa' },
  'Njaluk Tulung': { jenis: V, warga: 'nduwur', gang: 'adem', lereng: true, miring: .3, tipe: { kampung: 4, 'joglo-desa': 3, tumbuh: 2 }, campur: { vila: 6 }, toko: 'oleh' },
  'Nunggu': { jenis: V, warga: 'pucuk', gang: 'sayur', lereng: true, miring: .3, tipe: { kampung: 5, 'joglo-desa': 1, tumbuh: 2 }, campur: { 'kebun-sayur': 5 }, toko: 'desa' },
  'Sumber Berantas': { jenis: V, warga: 'pucuk', gang: 'adem', miring: .3, tipe: { kampung: 5, tumbuh: 1 }, campur: { 'kebun-sayur': 5 }, toko: 'desa' },
  'Prau': { jenis: V, warga: 'puhan', gang: 'susu', miring: .32, tipe: { kampung: 5, 'joglo-desa': 2 }, campur: { kandang: 32 }, toko: 'desa' },
}
export const GANG = {
  ikan: ['Wader', 'Sepat', 'Lele', 'Betik', 'Mujair', 'Tombro', 'Bethok', 'Gabus', 'Urang', 'Yuyu', 'Cethul', 'Bader', 'Nila', 'Tawes', 'Gurami', 'Sili', 'Keting', 'Muraganting', 'Kutuk', 'Rengkik'],
  kembang: ['Melur', 'Seru Sendiri', 'Kemul Kuning', 'Anyelir', 'Dah Layu', 'Astor', 'Kertas', 'Sepatu', 'Mata Kaki', 'Kana', 'Bugenvil', 'Soka', 'Kantil', 'Cempaka Gading', 'Wijayakusuma', 'Telang', 'Tapak Dara', 'Pacar Banyu', 'Celosia', 'Lavender'],
  mawar: ['Mawar Putih', 'Mawar Kuning', 'Mawar Jingga', 'Duri', 'Kelopak', 'Kuncup', 'Sangku', 'Setek', 'Embun Pagi', 'Mawar Tua', 'Mawar Rambat', 'Mawar Sekuntum'],
  burung: ['Prenjak', 'Kutil Ilang', 'Jalak', 'Derkuku', 'Perkutut', 'Emprit', 'Sriti', 'Kepodang', 'Cucak', 'Trucuk', 'Manyun', 'Gemak', 'Tekukur', 'Pelatuk', 'Blekok', 'Kuntul'],
  kayu: ['Randu', 'Trembesi', 'Mahoni', 'Sengon', 'Waru', 'Asem', 'Gayam', 'Kepuh', 'Dadap', 'Pule', 'Nagasari', 'Kesambi', 'Ploso', 'Sonokeling', 'Akasia', 'Kelampis'],
  kantor: ['Stempel', 'Materai', 'Amplop', 'Arsip', 'Kuitansi', 'Tinta', 'Loket', 'Disposisi', 'Karbon', 'Lencana', 'Antre', 'Notulen', 'Tembusan Tiga'],
  pasar: ['Tampah', 'Tenggok', 'Dacin', 'Kranjang', 'Tompo', 'Besek', 'Cething', 'Irus', 'Cowek', 'Munthu', 'Kendil', 'Kukusan', 'Dingklik', 'Rombong', 'Wakul', 'Lincak'],
  bola: ['Peluit', 'Pojok', 'Wasit', 'Kiper', 'Gawang', 'Umpan', 'Sundul', 'Tendang', 'Tribun Mburi', 'Suporter', 'Jaring', 'Garis Tengah', 'Adu Pinalti'],
  dele: ['Tampir', 'Godhong', 'Dhandhang', 'Mendoan', 'Menjes', 'Gembus', 'Kecap', 'Tahu', 'Ampas', 'Sari Dele', 'Dele Ireng', 'Kripik', 'Laru', 'Ayakan', 'Pawon', 'Uap'],
  pasaran: ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon', 'Setu', 'Senen', 'Rebo', 'Kemis', 'Slasa', 'Minggu Esuk', 'Selapan', 'Sepasar'],
  sawah: ['Winih', 'Tandur', 'Matun', 'Pari', 'Damen', 'Merang', 'Lesung', 'Alu', 'Gabah', 'Menir', 'Katul', 'Galeng', 'Tulakan', 'Caping', 'Wuluh'],
  jagung: ['Klobot', 'Janggel', 'Marning', 'Grontol', 'Tebon', 'Klaras', 'Pecut', 'Luku', 'Garu', 'Pacul', 'Bajak', 'Pedhati', 'Angon', 'Kandang Kebo'],
  sayur: ['Wortel', 'Kubis', 'Sawi', 'Kapri', 'Buncis', 'Prei', 'Bayem', 'Kangkung', 'Waluh', 'Lobak', 'Bit', 'Pakcoy', 'Kailan', 'Terong', 'Timun', 'Kacang Dawa'],
  adem: ['Pedhut', 'Ampak-Ampak', 'Bun', 'Grimis', 'Angin', 'Lintang', 'Mendhung', 'Kemul', 'Jaket', 'Sarung', 'Wedang', 'Areng'],
  banyu: ['Belik', 'Sendhang', 'Pancuran', 'Kedhung', 'Kemricik', 'Gayung', 'Anduk', 'Kungkum', 'Lumut', 'Watu Item', 'Anget Kuku'],
  susu: ['Pedhet', 'Lembu', 'Suket', 'Klintingan', 'Ember Susu', 'Kandang', 'Kaleng Susu', 'Rabuk', 'Ngarit', 'Tali Dhadhung'],
  resik: ['Sapu', 'Sulak', 'Serok', 'Gayung Resik', 'Ember', 'Sabun', 'Keset', 'Tong', 'Kresek', 'Rongsok', 'Kompos'],
  blok: ['Blok A', 'Blok B', 'Blok C', 'Blok D', 'Blok E', 'Blok F', 'Blok G', 'Blok H', 'Blok J', 'Blok K', 'Blok L', 'Blok M'],
  apel: ['Manalagi', 'Anjas Mojok', 'Wangling', 'Kulit Abang', 'Petik', 'Pupus', 'Cangkok', 'Keranjang', 'Tunggak', 'Benih', 'Sirsak', 'Klanceng', 'Ulat Ijo', 'Pogung'],
  buah: ['Jeruk Peres', 'Alpukat Mentah', 'Nangka Telat', 'Kesemek', 'Jambu Monyong', 'Markisa', 'Dilema', 'Sawo Kecik', 'Belimbing', 'Kedondong', 'Murbei', 'Srikaya', 'Duku', 'Manggut', 'Salah Alamat', 'Kawista', 'Mundu', 'Juwet Ireng'],
}
/** People and things the neighbours remember: the alleys that have a name of their own, about one in ten (the others are called after their street, with a number). */
export const ORANG = ['Mbah Karso', 'Mbah Sadimin', 'Mbah Ronggo', 'Mbah Truno', 'Mbah Kromo', 'Mbah Sastro', 'Mbah Joyo', 'Mbah Wongso', 'Mbah Tirto', 'Mbah Martani', 'Mbah Kasan', 'Mbah Ginah', 'Mbah Poniyem', 'Mbah Tukinem', 'Haji Dullah', 'Haji Saridin', 'Haji Mukti', 'Haji Romli', 'Haji Anwar', 'Pak Modin', 'Pak Carik', 'Pak Kamituwo', 'Pak Bayan', 'Pak Guru Sabar', 'Pak Mantri', 'Pak Lurah Lawas', 'Bu Bidan Sri', 'Bu Guru Tin', 'Bu Nyai', 'Kopral Siman', 'Letnan Harjo', 'Dokter Satrio', 'Dalang Suwito', 'Sinden Lastri', 'Kapten Wiro', 'Juragan Sapi',
  'Tukang Cukur', 'Tukang Sepatu', 'Tukang Jahit', 'Tukang Pijet', 'Tukang Kunci', 'Tukang Gendheng', 'Penjual Es', 'Penjual Sate', 'Sumur Gede', 'Sumur Loro', 'Sumur Tuwo', 'Pompa Mati', 'Wit Asem', 'Wit Jambu', 'Wit Pelem', 'Pring Kuning', 'Pring Petung', 'Buk Pecah', 'Buk Abang', 'Tandon Lawas', 'Cagak Miring', 'Lampu Mati', 'Lampu Kelip', 'Pager Ijo', 'Pager Seng', 'Tembok Lumut', 'Tembok Gambar', 'Undak Telu', 'Tikungan Jemuran', 'Kandang Doro', 'Kandang Jago', 'Kolam Lele', 'Ayunan', 'Layangan', 'Gobak Sodor', 'Patil Lele', 'Nekeran', 'Radio', 'Tivi Umum', 'Telepon Umum', 'Gerobak Nunut', 'Becak', 'Sepur Mini', 'Payung Bolong', 'Kucing Telu', 'Kucing Oren', 'Asu Turu', 'Angsa Galak', 'Banyak Galak', 'Menthok', 'Mburi Langgar', 'Mburi Sekolah', 'Mburi Kantor', 'Ngarep Pos', 'Sekolah Lawas', 'Bioskop Lawas', 'Pabrik Lawas', 'Omah Londo', 'Omah Tingkat', 'Balai Lawas', 'Mung Sak Motor', 'Ojo Banter', 'Rasah Ngebut', 'Nuntun', 'Sepi', 'Guyub', 'Rukun', 'Sabar', 'Waras', 'Slamet', 'Tentrem', 'Mulyo', 'Lumayan', 'Embuh']
/** How people shorten the name of a street when they name an alley after it. */
export const JALAN_PENDEK = {}
/** What stands on the plots besides homes, in percent, by kind of neighbourhood. `depan` = along a main road. */
export const CAMPUR = {
  depan: { toko: 85.5, bengkel: 2.5, kos: 3, rumah: 6, proyek: 1.5, parkir: 1.5 }, kampung: { kos: 4, kavling: 1.2, proyek: 1.4, 'kebun-sayur': 1.6, bengkel: 1 }, rapat: { kos: 3, kavling: 1.5, proyek: 1.5, 'kebun-sayur': 3, bengkel: 1, kandang: 1 }, desa: { kandang: 4, kavling: 2, proyek: 1.6, 'kebun-sayur': 6, bengkel: .8 },
  bibit: { bibit: 70 }, vila: { vila: 78, kavling: 5, proyek: 5 }, perumahan: { kavling: 6, proyek: 10 }, dinas: { kos: 3, proyek: 2, kavling: 1 },
}
