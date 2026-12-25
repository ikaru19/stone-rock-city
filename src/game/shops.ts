import type { P2 } from '../util'
import type { Place, Shop, Spot, XZ } from './types'

/* ------------------------------------------------------------------ *
 *  1. TRADES. What each kind of shop is called, sells and when.       *
 * ------------------------------------------------------------------ */
export type Trade = 'nasi' | 'bakso' | 'gorengan' | 'jahe' | 'kopi' | 'jagung' | 'susu' | 'roti' | 'es' | 'buah' | 'kelontong' | 'bengkel' | 'pulsa' | 'obat' | 'baju' | 'oleh'
/** `t` seconds of work for one portion. */
export type Dish = Shop['menu'][number] & { t?: number; drink?: boolean }
type Info = {
  open: [number, number]; /** busy moments: hour, how wide, how strong (0..1) */ peaks: [number, number, number][]; /** trickle between them */ base: number; /** times this on Saturday and Sunday */ weekend: number
  /** what the hands do while an order is made */ work: 'stir' | 'serve' | 'wipe'; names: string[]; menu: Dish[]
}
const here = (name: string, price: number, t: number, drink = false): Dish => ({ name, price, here: true, t, drink }), away = (name: string, price: number, t: number): Dish => ({ name, price, here: false, t })
export const TRADES: Record<Trade, Info> = {
  nasi: { open: [5, 11], peaks: [[6.6, 1.1, .85], [9, 1, .35]], base: .12, weekend: 1.3, work: 'serve', names: ['Nasi Pecel Belum Mandi', 'Warung Subuh Mbok Rah', 'Sarapan Telat Habis', 'Warung Nasi Secukupnya', 'Dapur Bu Par, Siang Tidur', 'Warung Kenyang Dulu'], menu: [here('Nasi pecel', 13000, 8), here('Nasi jagung urap', 12000, 8), here('Soto ayam', 16000, 10), away('Nasi bungkus daun', 10000, 5), here('Teh anget', 4000, 4, true)] },
  bakso: { open: [11, 21], peaks: [[12.6, 1.1, .8], [18.8, 1.3, .8]], base: .15, weekend: 1.5, work: 'stir', names: ['Bakso Kuah Dulu', 'Bakso Cabang Pertama dan Terakhir', 'Pentol Mikir Belakangan', 'Bakso Cak Lan', 'Bakso Ramai Sedikit'], menu: [here('Bakso biasa', 15000, 7), here('Bakso urat', 18000, 8), here('Bakso tanpa bakso', 10000, 5), away('Pentol bungkus', 10000, 5), here('Es teh', 5000, 3, true)] },
  gorengan: { open: [14.5, 21], peaks: [[16.6, 1.2, .9], [19, 1, .4]], base: .15, weekend: 1.3, work: 'stir', names: ['Gorengan Masih Panas Tadi', 'Tahu Isi Isinya Tahu', 'Pisang Goreng Bu Tris', 'Weci Sore', 'Gorengan Sama Obrolan'], menu: [away('Weci isi lima', 10000, 6), away('Tahu isi', 10000, 5), away('Pisang goreng', 12000, 7), away('Menjes goreng', 10000, 6), away('Campur, terserah penjualnya', 15000, 6)] },
  jahe: { open: [17.5, 1], peaks: [[20.5, 1.8, .8], [23.5, 1, .35]], base: .15, weekend: 1.4, work: 'stir', names: ['Wedang Jahe Mbah Kas', 'Jahe Anget Angin Malam', 'STMJ Kuat Sampai Subuh', 'Wedang Kabut Turun'], menu: [here('Wedang jahe', 8000, 6, true), here('Jahe susu', 12000, 7, true), here('STMJ', 15000, 9, true), here('Angsle', 10000, 7), here('Ketan bubuk', 10000, 6)] },
  kopi: { open: [7, 23], peaks: [[9, 1.3, .45], [16, 1.5, .4], [20, 1.6, .7]], base: .15, weekend: 1.7, work: 'stir', names: ['Kopi Duduk Dulu', 'Warkop Wacana', 'Kopi Tubruk Sebentar Lagi', 'Kopi Tanpa Cerita', 'Kopi Pemandangan Tembok'], menu: [here('Kopi tubruk', 8000, 6, true), here('Kopi susu', 12000, 7, true), here('Kopi susu, harga turis', 28000, 7, true), here('Pisang keju', 15000, 9), here('Air putih sama WiFi', 5000, 3, true)] },
  jagung: { open: [16, 24], peaks: [[19.8, 1.8, .75]], base: .1, weekend: 1.8, work: 'stir', names: ['Jagung Bakar Angin Malam', 'Jagung Gosong Sedikit', 'Jagung Serut Mak Nah'], menu: [away('Jagung bakar manis', 12000, 10), away('Jagung bakar pedas', 12000, 10), here('Jagung serut', 14000, 8), away('Jagung rebus', 10000, 4)] },
  susu: { open: [15, 23], peaks: [[17, 1.2, .5], [20, 1.4, .6]], base: .12, weekend: 1.5, work: 'stir', names: ['Susu Segar Sapi Tetangga', 'Susu Anget Pak Ran', 'Susu Asli, Sapinya Ada'], menu: [here('Susu murni anget', 8000, 5, true), here('Susu cokelat', 10000, 6, true), here('Ketan susu', 12000, 7), away('Yogurt apel', 12000, 3)] },
  roti: { open: [6, 18], peaks: [[7.2, 1, .7], [15.5, 1.2, .4]], base: .15, weekend: 1.4, work: 'serve', names: ['Roti Anget Bu Yun', 'Roti Kukus Jam Tujuh', 'Roti Kemarin Diskon'], menu: [away('Roti pisang', 8000, 3), away('Roti sisir', 9000, 3), away('Donat kentang', 6000, 3), away('Bolu apel', 35000, 5)] },
  es: { open: [10, 18], peaks: [[13, 1.6, .6]], base: .1, weekend: 1.8, work: 'serve', names: ['Es Dingin Kota Dingin', 'Es Puter Muter Sekali', 'Es Campur Pikiran'], menu: [away('Es puter', 8000, 4), here('Es campur', 14000, 7), here('Es teler porsi ragu', 16000, 8), away('Es lilin', 3000, 2)] },
  buah: { open: [7, 18], peaks: [[9, 1.5, .4], [15.5, 1.6, .5]], base: .12, weekend: 2, work: 'serve', names: ['Apel Manis Kata Penjualnya', 'Buah Petik Kemarin', 'Apel Boleh Cicip Satu'], menu: [away('Apel sekilo', 30000, 7), away('Apel yang betulan manis', 45000, 8), away('Stroberi sekotak', 20000, 4), away('Jeruk sekilo', 22000, 7)] },
  kelontong: { open: [6, 21], peaks: [[7, 1, .4], [17.5, 1.6, .5]], base: .2, weekend: 1.1, work: 'serve', names: ['Toko Ada Kok', 'Toko Hampir Lengkap', 'Toko Bu Mur', 'Toko Kembalian Permen'], menu: [away('Mi instan', 3500, 3), away('Kopi saset', 2000, 2), away('Telur sekilo', 30000, 6), away('Sabun', 5000, 3), away('Payung, harga hujan', 60000, 4), away('Petasan isi lima', 10000, 3)] },
  bengkel: { open: [8, 17], peaks: [[9, 1.2, .35], [15, 1.4, .3]], base: .14, weekend: .8, work: 'wipe', names: ['Bengkel Besok Jadi', 'Tambal Ban Nasib', 'Bengkel Bunyi Aneh'], menu: [away('Tambal ban', 15000, 13), away('Ganti oli', 55000, 12), away('Setel rem', 25000, 11), away('Dengerin bunyinya dulu', 10000, 9)] },
  pulsa: { open: [9, 21], peaks: [[12, 1.4, .3], [18.5, 1.5, .4]], base: .15, weekend: 1.2, work: 'serve', names: ['Konter Sinyal Dua Bar', 'Pulsa Sama Curhat', 'Konter Mas Bowo'], menu: [away('Paket data', 50000, 5), away('Pulsa dua puluh ribu', 22000, 4), away('Casing HP', 25000, 6), away('Kabel, awet seminggu', 15000, 4)] },
  obat: { open: [8, 22], peaks: [[9.5, 1.4, .3], [19, 1.5, .4]], base: .14, weekend: 1, work: 'serve', names: ['Toko Obat Cepat Pulang', 'Jamu Pahit Betulan', 'Toko Obat Bu Lis'], menu: [away('Minyak angin', 15000, 4), away('Obat masuk angin', 5000, 3), away('Koyo', 10000, 3), away('Beras kencur', 8000, 6)] },
  baju: { open: [9, 21], peaks: [[11, 1.6, .35], [18.5, 1.8, .55]], base: .1, weekend: 2, work: 'serve', names: ['Jaket Buat Turis Kaget', 'Kaos Kota Dingin', 'Toko Kupluk Pak Nur'], menu: [away('Jaket', 150000, 8), away('Kupluk', 35000, 5), away('Kaos kaki', 15000, 4), away('Kaos tulisan Steenberg', 60000, 6)] },
  oleh: { open: [8, 21], peaks: [[10.5, 1.5, .4], [16, 2, .7]], base: .1, weekend: 2.2, work: 'serve', names: ['Oleh-Oleh Ingat Pas Pulang', 'Keripik Buat Orang Kantor', 'Titipan Tetangga'], menu: [away('Keripik apel', 25000, 4), away('Sari apel sekardus', 40000, 5), away('Keripik tempe', 15000, 4), away('Magnet kulkas', 10000, 3)] },
}
/** Words on signs and the shop kinds of buildings.ts, turned into a trade. */
const WORDS: [RegExp, Trade][] = [
  [/bakso|pentol|cilok|sempol|mie\b/i, 'bakso'], [/jagung|corn/i, 'jagung'], [/jahe|stmj|wedang|teh anget|angsle/i, 'jahe'], [/susu|milk/i, 'susu'], [/\bes\b|puter|\bice\b/i, 'es'], [/kopi|coffee|kafe|warkop/i, 'kopi'], [/oleh|kripik|keripik|snacks|gulali|candy/i, 'oleh'], [/goreng|tahu|weci|kacang|fry/i, 'gorengan'],
  [/roti|maryam|bakery|kue/i, 'roti'], [/nasi|pecel|sate|soto|rawon|warung|food|ketan/i, 'nasi'], [/buah|apel|fruit/i, 'buah'], [/bengkel|tambal|workshop|bikes/i, 'bengkel'], [/pulsa|konter|phones|electric/i, 'pulsa'], [/obat|jamu|apotek|pharmacy|herbs/i, 'obat'], [/baju|kaos|jaket|batik|clothes|shoes|fabric/i, 'baju'], [/toko|kelontong|grocery|hardware|paper/i, 'kelontong']]
/** What a sign promises is what the shop sells: words on the sign, the trade that comes closest (hours, busy moments, work at the counter), the menu, and hours of its own if it has them. */
const NIGHT: [number, number] = [16, 24], /** the coals are lit after the afternoon prayer */ SATE: [number, number] = [15, 24], TEA = here('Teh anget', 4000, 4, true), ICE = here('Es teh', 5000, 3, true)
export const SIGNS: [RegExp, Trade, Dish[], [number, number]?][] = [
  [/mie ayam|mi kocok/i, 'bakso', [here('Mie ayam', 15000, 7), here('Mie ayam ceker', 18000, 8), here('Mie ayam, mienya saja', 9000, 5), here('Pangsit rebus', 10000, 6), ICE]],
  [/rawon/i, 'nasi', [here('Rawon', 22000, 8), here('Rawon, dagingnya nyusul', 13000, 6), here('Nasi pecel', 13000, 8), TEA], [6, 15]], [/soto/i, 'bakso', [here('Soto daging', 20000, 9), here('Soto ayam', 16000, 9), here('Soto, kuahnya saja', 6000, 4), TEA], NIGHT],
  [/kelinci/i, 'bakso', [here('Sate kelinci', 25000, 11), here('Sate kelinci setengah tega', 14000, 9), here('Lontong', 5000, 3), TEA], SATE], [/klopo/i, 'bakso', [here('Sate klopo', 24000, 11), here('Sate klopo, klopo saja', 8000, 6), here('Lontong', 5000, 3), TEA], SATE], [/gule/i, 'bakso', [here('Sate kambing', 32000, 11), here('Gule kambing', 28000, 8), here('Nasi putih', 5000, 2), ICE], [10, 23]],
  [/lalapan/i, 'bakso', [here('Lalapan ayam', 20000, 10), here('Lalapan lele', 17000, 10), here('Lalapan tempe', 10000, 7), here('Sambal tambah', 2000, 2), ICE], NIGHT], [/geprek/i, 'bakso', [here('Ayam geprek', 17000, 8), here('Ayam geprek, pedas minta maaf', 18000, 9), here('Nasi putih', 5000, 2), ICE], [10, 23]], [/nasi goreng/i, 'bakso', [here('Nasi goreng', 15000, 9), here('Nasi goreng mawut', 18000, 10), here('Nasi goreng, tanpa tanya pedas', 16000, 9), TEA], NIGHT],
  [/ronde/i, 'jahe', [here('Wedang ronde', 12000, 7), here('Wedang jahe', 8000, 6, true), here('Angsle', 10000, 7), here('Ketan bubuk', 10000, 6)], [16, 1]], [/telur madu/i, 'jahe', [here('STMJ', 15000, 9, true), here('STMJ, telurnya dua', 19000, 10, true), here('Jahe susu', 12000, 7, true), here('Wedang jahe', 8000, 6, true)], [16, 1]], [/wedang & kopi/i, 'kopi', [here('Kopi tubruk', 8000, 6, true), here('Kopi susu', 12000, 7, true), here('Wedang jahe', 8000, 6, true), TEA], [10, 23]],
  [/ketan/i, 'jahe', [here('Ketan bubuk', 10000, 6), here('Ketan susu', 12000, 7), here('Ketan durian', 18000, 7), TEA], [15, 24]], [/petis|gejrot/i, 'gorengan', [away('Tahu petis', 10000, 5), away('Tahu gejrot', 12000, 5), away('Tahu, petisnya pisah', 11000, 5)], [14, 23]], [/martabak/i, 'gorengan', [away('Martabak telur', 30000, 11), away('Martabak telur, telurnya tiga', 38000, 13), away('Terang bulan cokelat', 25000, 10)], NIGHT], [/terang bulan/i, 'roti', [away('Terang bulan cokelat', 25000, 9), away('Terang bulan keju', 28000, 9), away('Terang bulan gelap', 20000, 9)], [14, 23]],
  [/batagor/i, 'bakso', [here('Batagor', 13000, 6), here('Batagor kuah', 14000, 7), here('Batagor, gor-nya dobel', 15000, 7), ICE]], [/putu|klepon/i, 'nasi', [here('Klepon', 8000, 5), here('Putu bambu', 10000, 6), here('Cenil', 7000, 4), TEA], [6, 20]], [/bubur/i, 'nasi', [here('Bubur ayam', 12000, 6), here('Bubur ayam, ayamnya izin', 8000, 5), TEA]], [/gado|rujak/i, 'bakso', [here('Gado-gado', 15000, 8), here('Rujak buah', 13000, 7), here('Lontong', 5000, 3), ICE], [10, 23]],
  [/maryam/i, 'roti', [away('Roti maryam cokelat', 12000, 6), away('Roti maryam susu', 12000, 6), away('Roti maryam polos', 8000, 5)], [8, 21]], [/pisang keju/i, 'kopi', [here('Pisang keju', 15000, 9), here('Pisang cokelat', 13000, 8), here('Kopi susu', 12000, 7, true)], [10, 23]], [/kacang/i, 'gorengan', [away('Kacang rebus', 8000, 3), away('Jagung rebus', 10000, 4), away('Kedelai rebus', 7000, 3)]], [/kedelai/i, 'susu', [here('Susu kedelai anget', 6000, 4, true), here('Susu kedelai dingin', 6000, 3, true), away('Susu kedelai bungkus', 6000, 3)], [6, 20]],
  [/gulali|kembang gula/i, 'oleh', [away('Gulali', 8000, 5), away('Kembang gula', 6000, 3), away('Kembang gula rasa apel', 7000, 3)]], [/degan/i, 'es', [here('Es degan', 8000, 4, true), here('Es degan utuh', 15000, 5, true), away('Es degan bungkus', 8000, 4)]], [/es buah/i, 'es', [here('Es buah', 13000, 6), here('Es campur', 14000, 7), away('Es lilin', 3000, 2)]], [/\bjus\b/i, 'es', [here('Jus apel', 12000, 6, true), here('Jus jambu', 12000, 6, true), here('Jus campur, warnanya cokelat', 13000, 7, true)], [10, 23]], [/buah potong/i, 'buah', [away('Buah potong', 8000, 4), away('Rujak buah', 13000, 6), away('Apel sekilo', 30000, 7)]],
  [/sempol/i, 'bakso', [away('Sempol lima tusuk', 10000, 6), away('Sempol sepuluh tusuk', 18000, 8), ICE]], [/cilok/i, 'bakso', [here('Cilok kuah', 10000, 5), away('Cilok bungkus', 8000, 4), away('Cilok, pedasnya jujur', 9000, 5), ICE]], [/pentol/i, 'bakso', [away('Pentol bungkus', 10000, 5), here('Pentol kuah', 12000, 6), away('Tahu isi', 10000, 5), ICE]], [/steak/i, 'bakso', [here('Steak sapi', 45000, 13), here('Steak tempe', 18000, 10), here('Kentang goreng', 12000, 6), ICE], [10, 23]], [/brownies/i, 'roti', [away('Brownies sekotak', 40000, 5), away('Brownies pinggiran', 12000, 3), away('Bolu apel', 35000, 5)], [9, 21]],
  [/buah tangan|kripik/i, 'oleh', [away('Keripik apel', 25000, 4), away('Keripik nangka', 22000, 4), away('Sari apel sekardus', 40000, 5), away('Keripik remuk', 9000, 3)]], [/sayur/i, 'buah', [away('Wortel seikat', 6000, 4), away('Kubis sebutir', 8000, 4), away('Kentang sekantong', 14000, 5), away('Apel sekilo', 30000, 7)], [4, 16]], [/sandal/i, 'baju', [away('Sandal jepit', 15000, 5), away('Sandal gunung', 90000, 7), away('Sandal kiri saja', 6000, 5), away('Kaos kaki', 15000, 4)]], [/topi|kupluk/i, 'baju', [away('Kupluk', 35000, 5), away('Topi', 30000, 5), away('Kaos kaki', 15000, 4)]], [/benang/i, 'baju', [away('Benang segulung', 5000, 4), away('Kain semeter', 45000, 8), away('Jaket jahitan sendiri', 140000, 9), away('Kancing cadangan', 2000, 3)]],
  [/sepeda/i, 'bengkel', [away('Pompa ban', 3000, 6), away('Ganti rantai', 45000, 12), away('Setel rem', 15000, 9)]], [/\blas\b/i, 'bengkel', [away('Las sambungan', 25000, 12), away('Pagar, uang muka', 150000, 10), away('Teralis kecil', 90000, 11)]], [/pandai besi/i, 'bengkel', [away('Asah pisau', 8000, 9), away('Pacul', 65000, 8), away('Tapal kuda, buat hiasan', 40000, 8)]], [/cuci motor/i, 'bengkel', [away('Cuci motor', 12000, 12), away('Cuci motor, sampai kelihatan warnanya', 18000, 13), away('Lap kanebo', 20000, 4)]],
  [/fotokopi/i, 'kelontong', [away('Fotokopi selembar', 500, 4), away('Jilid', 6000, 8), away('Map', 3000, 3), away('Pulpen', 4000, 3)]], [/lampu|kipas/i, 'pulsa', [away('Bohlam', 15000, 4), away('Kipas angin', 165000, 8), away('Colokan', 12000, 4)]], [/benih|pupuk/i, 'kelontong', [away('Benih cabai', 12000, 4), away('Pupuk sekarung', 60000, 7), away('Benih bunga, warnanya kejutan', 10000, 4)], [7, 17]], [/paku/i, 'kelontong', [away('Paku sekantong', 8000, 4), away('Palu', 35000, 4), away('Cat sekaleng', 55000, 5)], [7, 18]], [/depot air/i, 'kelontong', [away('Isi ulang galon', 6000, 7), away('Galon baru', 45000, 4), away('Tisu galon', 1000, 2)]], [/casing/i, 'pulsa', [away('Casing HP', 10000, 5), away('Casing HP, tipe lama semua', 10000, 5), away('Kabel, awet seminggu', 15000, 4)]],
  [/mainan/i, 'kelontong', [away('Layangan', 5000, 3), away('Bola plastik', 12000, 3), away('Kapal otok-otok', 15000, 4), away('Petasan isi lima', 10000, 3)], [9, 21]], [/\bmas\b.*melati|toko mas/i, 'kelontong', [away('Cincin tipis', 450000, 9), away('Anting', 380000, 8), away('Cuci perhiasan', 20000, 7)], [9, 17]], [/laundry/i, 'kelontong', [away('Cuci sekilo', 7000, 6), away('Setrika saja', 5000, 6), away('Cari kaos kaki hilang', 2000, 8)], [7, 20]], [/pigura|kaca/i, 'kelontong', [away('Pigura', 35000, 6), away('Cermin', 60000, 6), away('Pigura kosong, murah', 15000, 5)], [8, 17]], [/helm|jas hujan/i, 'kelontong', [away('Jas hujan', 45000, 5), away('Sarung tangan', 25000, 4), away('Kaca helm', 30000, 5)], [8, 20]],
  [/bunga|taman/i, 'buah', [away('Mawar seikat', 15000, 5), away('Bunga sepot', 25000, 5), away('Pot tanah', 20000, 4), away('Kaktus, tahan dilupakan', 18000, 4)], [7, 18]], [/mebel/i, 'kelontong', [away('Bangku kecil', 60000, 6), away('Kursi, uang muka', 150000, 8), away('Kaki meja, satu', 25000, 5)], [8, 17]], [/jam tepat/i, 'kelontong', [away('Ganti baterai jam', 15000, 7), away('Tali jam', 20000, 6), away('Tanya jam', 1000, 2)], [9, 17]], [/ikan hias/i, 'kelontong', [away('Ikan mas koki', 10000, 5), away('Ikan cupang galak', 20000, 5), away('Pakan ikan', 5000, 3)], [9, 21]],
]
/** What a place sells, by its sign first and by its goods otherwise. Null when nobody can buy there. */
export const sold = (name = '', goods = ''): { trade: Trade; menu?: Dish[]; open?: [number, number] } | null => { const s = SIGNS.find(q => q[0].test(name)); if (s) return { trade: s[1], menu: s[2], open: s[3] }; const t = tradeOf(name) ?? tradeOf(goods); return t && { trade: t } }
export const tradeOf = (text: string): Trade | null => (text in TRADES ? (text as Trade) : (WORDS.find(w => w[0].test(text))?.[1] ?? null))
/** Works for shops made elsewhere too: guesses from the name and the menu. */
export const tradeFor = (s: Shop): Trade => (s as Stall).trade ?? tradeOf(s.name) ?? tradeOf(s.menu.map(m => m.name).join(' ')) ?? 'kelontong'

/** Closing time may be past midnight, written as [18, 1] or [18, 25]. `early` hours before closing count as closed. */
export const isOpen = (s: { open: [number, number] }, hour: number, early = 0) => { const [a, b] = s.open, len = (((b - a) % 24) + 24) % 24 || 24; return (((hour - a) % 24) + 24) % 24 < len - early }
/** How much a shop is wanted right now, 0 to about 1. */
export function demand(t: Trade, hour: number, weekend: boolean, rain: number, own?: Ramai) {
  const k = own ?? TRADES[t]; let d = k.base; for (const [h, w, a] of k.peaks) { let e = Math.abs(hour - h); if (e > 12) e = 24 - e; d += a * Math.exp(-(e * e) / (w * w)) }
  const hot = own /* a roof and hot soup */ || t === 'jahe' || t === 'bakso' || t === 'kopi' ? .4 : 0 // cold rain is good for soup
  return d * (weekend ? k.weekend : 1) * (1 - Math.min(1, Math.max(0, rain - .25) * 1.5) * (.8 - hot))
}

/* ------------------------------------------------------------------ *
 *  2. SPOTS. Where people stand, queue and sit.                       *
 * ------------------------------------------------------------------ */
export type Disc = XZ & { r: number }
/** Middle of the open front, facing the street. w: width of the opening, top: its height, y: floor height when it is not the ground. */
export type Front = Spot & { w: number; top?: number; y?: number }
export type Boss = { name: string; female: boolean; old: boolean }
/** Real doors of a shop one walks into, instead of a shutter: warung-sidak.ts. */
export type Daun = {
  /** the opening, for the camera */ front: Front; /** where the keeper stands while they swing, and where she turns the key */ luar: Spot; muka: Spot; inside(p: XZ): boolean; hide(): void
  /** want: 0 open, 1 shut but whoever comes to it from inside gets out, 2 shut as soon as nobody is inside. X, Z: the n people around. Returns how far the front door is shut. */
  update(dt: number, want: 0 | 1 | 2, n: number, X: ArrayLike<number>, Z: ArrayLike<number>, snap: boolean, open: boolean): number
}
/** How busy a place is that has its own rhythm; `most`: guests at the tables when it is as full as it gets. */
export type Ramai = { peaks: [number, number, number][]; base: number; weekend: number; most: number }
/** A shop with extras that only shops.ts and life.ts use. A plain Shop works everywhere too, with fewer details. */
export type Stall = Shop & {
  trade?: Trade; boss?: Boss; front?: Front
  /** furniture to walk round; plates are put on the ones marked `top` */ solid?: (Disc & { top?: number })[]
  /** inside of an open front: people may walk here even though the building itself is solid. u across, d outwards */ room?: Spot & { w: number; d0: number; d1: number }
  /** dry places under the awning */ shelter?: Spot[]
  /** where the keeper goes to see what is happening outside, by way of these points */ out?: XZ[]
  daun?: Daun; ramai?: Ramai; /** outside the old town: is the building there already? */ siap?: () => boolean
}
const BOSSES: [string, boolean, boolean][] = [['Bu Tris', true, false], ['Bu Par', true, false], ['Mbok Rah', true, true], ['Bu Mur', true, false], ['Bu Yun', true, false], ['Mak Nah', true, true], ['Bu Lis', true, false], ['Mbak Wuri', true, false], ['Pak Ran', false, true], ['Cak Lan', false, false], ['Mbah Kas', false, true], ['Pak Nur', false, false], ['Mas Bowo', false, false], ['Cak To', false, false], ['Pak Di', false, true]]
const boss = (name: string, n: number): Boss => { const b = BOSSES.find(q => name.toLowerCase().includes(q[0].toLowerCase())) ?? (/\bbu |\bmak |\bmbak |\bmbok /i.test(name) ? BOSSES[n % 8] : BOSSES[n % BOSSES.length]); return { name: b[0], female: b[1], old: b[2] } }
const seedAt = (x: number, z: number) => (Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663)) >>> 0
export const gap = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z)
const BODY = .22, STEP = .78 // room one person needs, and one place in a line

/** Front line as in buildings.ts: left and right corner seen from the street. `kind` 'half' has a shutter on its right third; `set` is how far the front stands back from the line. */
export const frontOf = (a: P2, b: P2, set = 0, kind: 'open' | 'half' = 'open'): Front => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = (b[0] - a[0]) / w, rz = (b[1] - a[1]) / w, m = Math.min(.3, w * .06), o = (w - m * 2) * (kind === 'half' ? .62 : 1), u = m + o / 2; return { x: a[0] + rx * u + rz * set, z: a[1] + rz * u - rx * set, a: Math.atan2(-rz, rx), w: o } }
export type Make = {
  id?: string; name?: string; trade?: Trade; open?: [number, number]; menu?: Dish[]
  /** with the ground at hand, spots that are blocked or on the road are moved or left out */ place?: Place
  /** shops already made: their spots are kept free */ others?: Shop[]
  /** existing seats; y is the seat height above the ground. Without this, only fronts of the kind 'food' and 'coffee' and `parasol` carts get any */ seats?: (Spot & { y: number })[]
  /** furniture around those seats */ solid?: Stall['solid']; /** longest line */ line?: number; /** cart with the table and three stools of world.ts on its right */ parasol?: boolean; /** how far out an awning reaches */ awning?: number
  /** the keeper's way out of a cart that stands in something, as (u, d); `side` is where the line is not */ exit?: (side: number) => [number, number][]
}
/** Turns points given as (u to the right seen from the street, d outwards) into the world. */
const local = (o: Spot) => { const s = Math.sin(o.a), c = Math.cos(o.a); return (u: number, d: number, turn = 0): Spot => ({ x: o.x + c * u + s * d, z: o.z - s * u + c * d, a: o.a + turn }) }
const face = (p: XZ, to: XZ, old = 0) => (gap(p, to) < .01 ? old : Math.atan2(to.x - p.x, to.z - p.z))
const spotsOf = (s: Shop): XZ[] => [s.serve, ...s.queue, ...s.seats, s.door, ...((s as Stall).shelter ?? [])]

function build(o: Spot, trade: Trade, kind: Shop['kind'], m: Make, at: { ku: number; kd: number; su: number; sd: number }, seats: (Spot & { y: number })[], solid: NonNullable<Stall['solid']>, extra: Partial<Stall>, exit: (side: number) => [number, number][]): Stall {
  const P = local(o), T = TRADES[trade], n = seedAt(o.x, o.z), used = new Set(m.others?.map(s => s.name)), names = T.names.filter(q => !used.has(q)), name = m.name ?? (names.length ? names[n % names.length] : T.names[n % T.names.length])
  const keeper = P(at.ku, at.kd), serve = P(at.su, at.sd, Math.PI); keeper.a = face(keeper, serve, keeper.a); serve.a = face(serve, keeper, serve.a)
  const taken: XZ[] = [serve, ...(m.others?.flatMap(spotsOf) ?? [])], pl = m.place, fur = [...solid, ...(m.others?.flatMap(s => (s as Stall).solid ?? []) ?? [])]
  const free = (p: XZ, d = .62) => (!pl || (!pl.collide({ x: p.x, z: p.z }, BODY + .02) && pl.road(p.x, p.z).d > .2)) && taken.every(q => gap(p, q) >= d) && fur.every(q => gap(p, q) > q.r + BODY)
  taken.push(...seats)
  // the line goes along the front if it can, otherwise slanting out to the street
  let queue: Spot[] = [], side = 1; const want = m.line ?? (kind === 'gerobak' ? 3 : 4)
  for (const deg of [0, 180, 20, 160, 40, 140, 60, 120, 90]) { const a = (deg * Math.PI) / 180, q: Spot[] = []; for (let i = 1; i <= want; i++) { const p = P(at.su + Math.cos(a) * STEP * i, at.sd + Math.sin(a) * STEP * i); if (!free(p)) break; p.a = face(p, q[i - 2] ?? serve); q.push(p) } if (q.length > queue.length) { queue = q; side = Math.cos(a) >= -.01 ? 1 : -1 } if (queue.length === want) break }
  taken.push(...queue)
  let door = P(at.su - side * 1.9, at.sd + 1); for (const [u, d] of [[-1.9, 1], [-1.6, 1.5], [-2.6, .5], [-1.1, 1.3], [-3.2, 1], [0, 1.6], [1.2, 1.5], [2.4, 1.5], [3.6, .8], [-4.2, .6], [-1.3, .1]]) { const p = P(at.su + side * u, at.sd + d); if (free(p, .7)) { door = p; break } } door.a = o.a; taken.push(door)
  const shelter: Spot[] = []; if (extra.front && (m.awning ?? 1.6) > .9) for (let u = -extra.front.w / 2 + .35; u < extra.front.w / 2 && shelter.length < 4; u += .8) { const p = P(u, .62); if (free(p, .75)) { shelter.push(p); taken.push(p) } }
  const out = exit(-side).map(([u, d]) => P(u, d)); return { id: m.id ?? `${trade}-${Math.round(o.x * 10)}-${Math.round(o.z * 10)}`, name, kind, open: m.open ?? [...T.open], keeper, serve, queue, seats, door, menu: (m.menu ?? T.menu).map(q => ({ ...q })), trade, boss: boss(name, n), solid, shelter, out, ...extra }
}
/** Makes a shop from the open front of a building. `trade` is one of ours, a goods name from buildings.ts, or words from the sign. */
export function shopFromFront(f: Front, trade: Trade | string, m: Make = {}): Stall {
  // a wide front has a pillar in the middle: the shop is worked from its left half
  const t = m.trade ?? tradeOf(trade) ?? 'kelontong', wide = f.w > 6.9, w = wide ? f.w / 2 - .14 : f.w, mid = wide ? -f.w / 4 - .07 : 0, L = mid - w / 2, R = L + w, P = local(f), seats = [...(m.seats ?? [])], solid = [...(m.solid ?? [])], eat = t === 'nasi' || t === 'bakso' || t === 'jahe', cup = t === 'kopi'
  let ku = mid, kd = -1.25, su = mid, room: Stall['room']
  const table = (u: number, d: number, long: number) => { const n = long > 1 ? 2 : 1; for (let i = 0; i < n; i++) { const p = P(u + (n > 1 ? (i - .5) * long * .5 : 0), d); solid.push({ x: p.x, z: p.z, r: .34, top: .76 }) } }
  const chair = (u: number, d: number, turn: number, y: number) => seats.push({ ...P(u, d, turn), y })
  if (eat || (trade === 'food' && !m.trade)) { // glass counter on the left, tables further in: the same places as stock('food') in buildings.ts
    ku = su = L + Math.min(1.12, w * .25); kd = -1.12; for (let u = L + .4; u < L + Math.min(2.1, w * .5); u += .45) { const p = P(u, -.45); solid.push({ x: p.x, z: p.z, r: .28 }) }
    if (!m.seats && w > 3.4) { const n = Math.max(1, Math.floor((w - .6) / 1.7)); for (let i = 0; i < n; i++) { const e = ((i + .5) * (w - .6)) / n + .3; if (e < Math.min(2.3, w * .52) && i === 0) continue; table(L + e, -1.6, 1.3); for (const q of [-.35, .35]) { chair(L + e + q, -1.05, Math.PI, .42); chair(L + e + q, -2.15, 0, .42) } } }
  } else if (cup) { kd = -1.3; if (!m.seats) { const n = Math.max(1, Math.floor((w - .6) / 1.6)); for (let i = 0; i < n; i++) { const e = L + .3 + ((i + .5) * (w - .6)) / n; table(e, -.55, .7); chair(e - .6, -.55, Math.PI / 2, .44); chair(e + .6, -.55, -Math.PI / 2, .44) } if (n % 2) ku = su = L + .3 + (w - .6) / n } }
  else { const at: Partial<Record<Trade, [number, number]>> = { kelontong: [0, -1.6], oleh: [0, -1.6], buah: [0, -1.4], pulsa: [0, -1.28], obat: [0, -1.7], roti: [0, -1.2], baju: [0, -1.05], bengkel: [-.6, -1.25], susu: [0, -1.7] }, by: Record<string, [number, number]> = { toys: [0, -1.2], gold: [0, -1.25], frames: [0, -1.2], laundry: [w * .22, -1.38], flowers: [0, -1.6] }; [ku, kd] = by[trade] ?? at[t] ?? [0, -1.25]; ku += mid; su = ku
    if (trade === 'milk' && !m.seats) { const n = Math.max(1, Math.floor((w - .6) / .7)); for (let i = 0; i < n; i++) { const u = L + .3 + ((i + .5) * (w - .6)) / n; if (Math.abs(u - su) > .5) chair(u, -.4, Math.PI, .62) } for (let u = L + .45; u < R - .3; u += .5) { const p = P(u, -1.2); solid.push({ x: p.x, z: p.z, r: .3, top: .94 }) } } // stools along the counter
  }
  for (let i = seats.length; i-- > 0;) if (seats.some((q, j) => j < i && gap(q, seats[i]) < .52)) seats.splice(i, 1) // chairs back to back: one of them stays empty
  if (seats.length && !m.seats) room = { ...P(mid, 0), w, d0: -2.75, d1: .55 }
  const s = build(f, t, eat || cup ? 'warung' : 'toko', m, { ku, kd, su, sd: .66 }, seats, solid, { front: f, room }, e => { const u = Math.max(L + .4, Math.min(R - .4, ku + e * 1.3)); return [[u, -.9], [u, .5], [u, 1.3]] })
  return m.place ? trim(s, m.place) : s
}
/** Makes a stall from a food cart standing at `o`, facing its customers. */
export function stallAt(o: Spot, trade: Trade | string, m: Make = {}): Stall {
  const t = m.trade ?? tradeOf(m.name ?? '') ?? tradeOf(trade) ?? 'gorengan', P = local(o), seats = [...(m.seats ?? [])], solid = [...(m.solid ?? [])]
  for (const u of [-.45, .45]) { const p = P(u, 0); solid.push({ x: p.x, z: p.z, r: .46 }) }
  if (m.parasol) { const c = P(1.95, -.1); solid.push({ x: c.x, z: c.z, r: .32, top: .76 }); for (const [u, d] of [[-.7, .1], [.7, 0], [0, .65]]) { const p = P(1.95 + u, -.1 + d); seats.push({ ...p, a: face(p, c), y: .42 }) } }
  // whoever orders stands in front of the middle, or a bit to the side when a stool is there already
  const ok = (u: number) => { const p = P(u, 1.08); return (!m.place || !m.place.collide({ x: p.x, z: p.z }, BODY + .02)) && seats.every(q => gap(p, q) >= .52) && !(m.others?.some(s => spotsOf(s).some(q => gap(p, q) < .52) || ((s as Stall).solid ?? []).some(q => gap(p, q) < q.r + BODY))) }, su = [0, .25, -.25, .5, -.5, .75, -.75].find(ok) ?? 0
  const s = build(o, t, 'gerobak', m, { ku: 0, kd: -.78, su, sd: 1.08 }, seats, solid, {}, m.exit ?? (e => [[e * 1.15, -.65], [e * 1.2, .5], [e * 1.2, 1.1]])); return m.place ? trim(s, m.place) : s
}
/** Leaves out seats nobody can get to. */
function trim(s: Stall, place: Place) { const nav = new Nav(place, true); nav.add(s); const g = gates(s, nav); s.seats = s.seats.filter((q, i) => g[i] && gap(q, s.serve) >= .5); s.queue.length = Math.max(0, s.queue.findIndex(q => !nav.clear(q.x, q.z)) < 0 ? s.queue.length : s.queue.findIndex(q => !nav.clear(q.x, q.z))); return s }

/* ------------------------------------------------------------------ *
 *  3. WAYS. A grid of 40 cm cells around the shops, looked at only    *
 *     when somebody needs it.                                         *
 * ------------------------------------------------------------------ */
const CELL = .4, W = 176, N = W * W, WALL = 0, PATH = 1, LINE = 3, ROAD = 7
let G: Float32Array, FROM: Int32Array, SEEN: Uint32Array, DONE: Uint32Array, HEAP: Int32Array, KEY: Float32Array, TRAIL: Int32Array, SUM: Float32Array, run = 0
export class Nav {
  private cells = new Map<number, Uint8Array>(); private key = NaN; private block: Uint8Array = new Uint8Array(0); private discs: Disc[] = []; private lines: XZ[] = []; private rooms: { x: number; z: number; s: number; c: number; w: number; d0: number; d1: number }[] = []
  private crowd: readonly XZ[] | null = null; private hard = false
  /** `flat`: every free place costs the same, for people in a hurry. */
  constructor(private place: Place, private flat = false) { if (!G) { G = new Float32Array(N); FROM = new Int32Array(N); SEEN = new Uint32Array(N); DONE = new Uint32Array(N); HEAP = new Int32Array(N * 2); KEY = new Float32Array(N * 2); TRAIL = new Int32Array(N); SUM = new Float32Array(N) } }
  add(s: Stall) { for (const d of s.solid ?? []) this.discs.push(d); for (const q of s.seats) this.discs.push({ x: q.x, z: q.z, r: .17 }); this.lines.push(s.serve, ...s.queue); if (s.room) this.rooms.push({ ...s.room, s: Math.sin(s.room.a), c: Math.cos(s.room.a) }); this.forget() }
  /** Look at the ground again: something may have been moved. */
  forget() { this.cells.clear(); this.key = NaN }
  /** Inside an open shop front, where the building itself does not count. */
  inRoom(x: number, z: number, side = 0) { for (const r of this.rooms) { const dx = x - r.x, dz = z - r.z, u = dx * r.c - dz * r.s, d = dx * r.s + dz * r.c; if (Math.abs(u) < r.w / 2 + side && d > r.d0 && d < r.d1) return true } return false }
  count = 0; private tmp: XZ = { x: 0, z: 0 }
  /** Pushes a walking person out of the furniture. */
  shove(p: XZ) { for (const d of this.discs) { const dx = p.x - d.x, dz = p.z - d.z, m = d.r + .17, q = dx * dx + dz * dz; if (q < m * m && q > 1e-6) { const l = Math.sqrt(q); p.x += (dx / l) * (m - l); p.z += (dz / l) * (m - l) } } }
  /** Can somebody stand here? */
  clear(x: number, z: number) { for (const d of this.discs) { const dx = d.x - x, dz = d.z - z, m = d.r + BODY; if (dx * dx + dz * dz < m * m) return false } if (this.inRoom(x, z, -BODY)) return true; this.tmp.x = x; this.tmp.z = z; return !this.place.collide(this.tmp, BODY) }
  private look(x: number, z: number) { if (!this.clear(x, z)) return WALL; if (this.flat) return PATH; if (this.inRoom(x, z)) return ROAD; const d = this.place.road(x, z).d; if (d < .1) return ROAD; for (const q of this.lines) if ((q.x - x) ** 2 + (q.z - z) ** 2 < .2) return LINE; return d < .5 ? 2 : PATH }
  private at(i: number, j: number) {
    const k = ((i >> 4) + 4096) * 8192 + (j >> 4) + 4096; if (k !== this.key) { let b = this.cells.get(k); if (!b) this.cells.set(k, (b = new Uint8Array(256).fill(255))); this.key = k; this.block = b }
    const q = ((i & 15) << 4) | (j & 15); let v = this.block[q]; if (v === 255) v = this.block[q] = this.look((i + .5) * CELL, (j + .5) * CELL)
    if (v && this.crowd) { const x = (i + .5) * CELL, z = (j + .5) * CELL; for (const p of this.crowd) if ((p.x - x) ** 2 + (p.z - z) ** 2 < .2) return this.hard ? WALL : v + 8 } return v
  }
  private openCell(x: number, z: number): [number, number] | null { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); let best: [number, number] | null = null, bd = 1e9; if (this.at(i, j)) return [i, j]; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { if (!this.at(i + a, j + b)) continue; const d = ((i + a + .5) * CELL - x) ** 2 + ((j + b + .5) * CELL - z) ** 2; if (d < bd) { bd = d; best = [i + a, j + b] } } return best }
  /** Nothing in the way of somebody who walks straight from a to b. */
  free(a: XZ, b: XZ) { return this.straight(Math.floor(a.x / CELL), Math.floor(a.z / CELL), Math.floor(b.x / CELL), Math.floor(b.z / CELL)) < Infinity }
  /** Cost of walking straight from one cell to another, or Infinity. */
  private straight(i0: number, j0: number, i1: number, j1: number) { const L = Math.hypot(i1 - i0, j1 - j0), n = Math.max(1, Math.ceil(L * 2)); let s = 0; for (let k = 1; k <= n; k++) { const v = this.at(Math.floor(i0 + .5 + ((i1 - i0) * k) / n), Math.floor(j0 + .5 + ((j1 - j0) * k) / n)); if (!v) return Infinity; s += v } return (s * L) / n }
  /** Shortest pleasant way from a to b as x, z, x, z, ... without the start. `crowd`: standing people to go round (`hard`: never through them). */
  path(a: XZ, b: XZ, out: number[], crowd: readonly XZ[] | null = null, hard = false, max = 9000): boolean {
    out.length = 0; this.crowd = crowd; this.hard = hard; const ok = this.search(a, b, out, max); this.crowd = null; return ok
  }
  private search(a: XZ, b: XZ, out: number[], max: number) {
    const s = this.openCell(a.x, a.z), e = this.openCell(b.x, b.z); if (!s || !e) return false
    const oi = ((s[0] + e[0]) >> 1) - (W >> 1), oj = ((s[1] + e[1]) >> 1) - (W >> 1), si = s[0] - oi, sj = s[1] - oj, ei = e[0] - oi, ej = e[1] - oj; if (si < 1 || sj < 1 || si > W - 2 || sj > W - 2) return false
    const start = si * W + sj, end = ei * W + ej; run++; let n = 0, steps = 0
    const h = (i: number, j: number) => { const x = Math.abs(i - ei), z = Math.abs(j - ej); return (x > z ? x + .414 * z : z + .414 * x) * 1.15 }
    const push = (c: number, k: number) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (KEY[p] <= k) break; HEAP[i] = HEAP[p]; KEY[i] = KEY[p]; i = p } HEAP[i] = c; KEY[i] = k }
    const pop = () => { const c = HEAP[0], l = HEAP[--n], k = KEY[n]; let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && KEY[q + 1] < KEY[q]) q++; if (KEY[q] >= k) break; HEAP[i] = HEAP[q]; KEY[i] = KEY[q]; i = q } HEAP[i] = l; KEY[i] = k; return c }
    G[start] = 0; FROM[start] = -1; SEEN[start] = run; push(start, h(si, sj)); let hit = false
    while (n) {
      const c = pop(); if (DONE[c] === run) continue; DONE[c] = run; if (c === end) { hit = true; break } if (++steps > max) break; const i = (c / W) | 0, j = c - i * W; if (i < 1 || j < 1 || i > W - 2 || j > W - 2) continue
      for (let q = 0; q < 8; q++) { const di = q < 2 ? 1 - q * 2 : q < 4 ? 0 : q & 1 ? 1 : -1, dj = q < 2 ? 0 : q < 4 ? 5 - q * 2 : q < 6 ? 1 : -1, d = c + di * W + dj; if (DONE[d] === run) continue; const v = this.at(i + di + oi, j + dj + oj); if (!v || (q > 3 && (!this.at(i + di + oi, j + oj) || !this.at(i + oi, j + dj + oj)))) continue; const g = G[c] + v * (q > 3 ? 1.414 : 1); if (SEEN[d] !== run || g < G[d]) { SEEN[d] = run; G[d] = g; FROM[d] = c; if (n < N * 2 - 1) push(d, g + h(i + di, j + dj)) } }
    }
    this.count = steps; if (!hit) return false; let m = 0; for (let c = end; c >= 0; c = FROM[c]) TRAIL[m++] = c // end first
    for (let k = 0; k < m; k++) SUM[k] = G[TRAIL[k]]; let k = m - 1; while (k > 0) { // pull the string tight, but not through queues or over the road
      const i = (TRAIL[k] / W) | 0, j = TRAIL[k] - i * W; let q = k - 1; while (q > 0) { const t = TRAIL[q - 1], ti = (t / W) | 0; if (this.straight(i + oi, j + oj, ti + oi, t - ti * W + oj) > SUM[q - 1] - SUM[k] + .3) break; q-- }
      const t = TRAIL[q], ti = (t / W) | 0; if (q) out.push((ti + oi + .5) * CELL, (t - ti * W + oj + .5) * CELL); k = q }
    out.push(b.x, b.z); return true
  }
}
/** Next to each seat, the point where somebody stands before sitting down; null when the seat cannot be used. */
const NEAR = 1600 // steps: enough to walk round anything next to a shop
export function gates(s: Stall, nav: Nav): (XZ | null)[] {
  const way: number[] = []; return s.seats.map((q, i) => { let best: XZ | null = null, bd = 1e9; for (const t of [Math.PI / 2, -Math.PI / 2, 0, Math.PI, Math.PI * .75, -Math.PI * .75, Math.PI / 4, -Math.PI / 4]) for (const r of [.44, .56]) { const p = { x: q.x + Math.sin(q.a + t) * r, z: q.z + Math.cos(q.a + t) * r }; if (!nav.clear(p.x, p.z) || s.seats.some((o, j) => j !== i && gap(o, p) < .42) || [s.serve, ...s.queue].some(o => gap(o, p) < .45)) continue; const d = gap(p, s.serve) + (Math.abs(t) < .1 ? .3 : 0); if (d < bd && nav.path(s.door, p, way, s.queue, true, NEAR)) { bd = d; best = p } } return best })
}

/** Checks that every spot of a shop is free, can be reached and keeps clear of the others, also when the line is full and every other seat is taken. */
export function checkShop(shop: Shop, place: Place, others: Shop[] = []): { ok: boolean; bad: string[]; note: string[] } {
  const s = shop as Stall, bad: string[] = [], note: string[] = [], nav = new Nav(place, true), way: number[] = []; nav.add(s); for (const o of others) if (o !== shop) nav.add(o as Stall)
  const stand: [string, XZ][] = [['serve', s.serve], ...s.queue.map((q, i) => [`queue ${i + 1}`, q] as [string, XZ]), ['door', s.door], ...(s.shelter ?? []).map((q, i) => [`shelter ${i + 1}`, q] as [string, XZ])], seats = s.seats.map((q, i) => [`seat ${i + 1}`, q] as [string, XZ]), all = [...stand, ...seats]
  for (const [n, p] of stand) { if (!nav.clear(p.x, p.z)) bad.push(`${n}: not free`); const d = place.road(p.x, p.z).d; if (d < 0) note.push(`${n}: on the road (${d.toFixed(1)} m)`) }
  all.forEach(([n, p], i) => { for (let j = 0; j < i; j++) { const d = gap(p, all[j][1]); if (d < .5) bad.push(`${n} and ${all[j][0]}: only ${d.toFixed(2)} m apart`) } for (const o of others) if (o !== shop) for (const q of spotsOf(o)) if (gap(p, q) < .5) bad.push(`${n}: too close to ${o.name}`) })
  const kd = gap(s.keeper, s.serve), turn = (p: Spot, to: XZ) => Math.abs(Math.atan2(Math.sin(face(p, to) - p.a), Math.cos(face(p, to) - p.a))); if (kd < .6 || kd > 3.4) bad.push(`keeper: ${kd.toFixed(1)} m from the customer`); if (turn(s.keeper, s.serve) > 1) bad.push('keeper: looks away from the customer'); if (turn(s.serve, s.keeper) > 1) bad.push('serve: looks away from the keeper')
  for (const [n, p] of all) if (gap(p, s.keeper) < .5) bad.push(`${n}: on top of the keeper`)
  for (const [n, p] of stand) if (n !== 'door' && !nav.path(s.door, p, way, null, false, NEAR)) bad.push(`${n}: cannot be reached from the door`)
  gates(s, nav).forEach((g, i) => { if (!g) bad.push(`seat ${i + 1}: cannot be reached`); else if (!nav.path(s.serve, g, way, s.queue, true, NEAR)) bad.push(`seat ${i + 1}: no way past the line`) })
  if (!s.menu.length) bad.push('menu: empty'); if (s.menu.some(q => q.here) && !s.seats.length) note.push('food to eat here, but no seats: it is taken away'); if (!s.queue.length) note.push('no room for a line'); return { ok: !bad.length, bad, note }
}
