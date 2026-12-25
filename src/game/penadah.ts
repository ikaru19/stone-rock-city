import * as THREE from 'three'
import { castAs, wardrobe } from '../cast'
import type { CastLook, Kind } from '../cast'
import { Fleet } from '../engine/fleet'
import type { Region } from '../region/region'
import type { Mover, Traffic } from '../traffic'
import { Rng, clamp, lerp, smooth, v3 } from '../util'
import { SPECS, scooterGeo, vmat } from '../vehicles'
import { DINAS } from '../dinas-data'
import type { Sound } from '../audio'
import type { Bang, Damage } from './crash'
import { cabinOf } from './cabin'
import { Halaman, tempatPenadah, type Tulisan } from './penadah-halaman'
import { morePoses, seatLift, strike, type PoseName } from './poses'
import type { Rides } from './rides'
import { book, list, num, rec, text, whole } from './save'
import type { State } from './state'
import type { Talker, Tubuh } from './talk'
import type { Actor, Bus, Now, People, Ride, Spot, XZ } from './types'
/* ------------------------------------------------------------------ *
 *  THE PENADAH: Cak Karat buys what fell off somebody else's drive.   *
 *  Drive in and stop. He walks round it, knocks, looks at the lamps   *
 *  and takes something off for every fault that is really there. Then  *
 *  a price, one chance to haggle, the money counted into your hand,   *
 *  and he pushes it behind the fence himself. The next day it drives  *
 *  past you in another colour, and now and then its owner notices.    *
 *                                                                     *
 *  Host, each frame: update(dt, now) after rides.update, gesture(dt)  *
 *  after folk.draw. Other modules add faults with cacatLain().        *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, max, min, atan2, PI, round, floor } = Math, wrap = (a: number) => a - PI * 2 * Math.round(a / (PI * 2)), AKU = 'penadah', NAMA = 'Cak Karat'

/** One fault he can find. `di`: where it is on the vehicle, metres to its left, forward and up. */
export type Cacat = { di: [number, number, number]; /** what he says there */ teks: string; /** two or three words for his notepad */ catat: string; /** share of the price it costs, 0 to 1 */ potong: number; /** what he does there */ cara?: 'ketuk' | 'lampu' | 'lihat' }
type Sumber = (r: Ride) => Cacat[]
/** What fists, feet and pipes left behind (smash.wear), in his words: one remark per sort, however many there are. */
export function bekasPukulan(L: { what: 'lepas' | 'gantung' | 'kaca' | 'spion'; side: number; at: [number, number, number] }[]): Cacat[] {
  const o: Cacat[] = [], of = (w: string) => L.filter(q => q.what === w), s = (q: { side: number }) => (q.side > 0 ? 'kiri' : 'kanan'), berapa = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan'], N = (n: number) => berapa[min(n, 8)]
  const lepas = of('lepas'), gantung = of('gantung'), kaca = of('kaca'), spion = of('spion')
  if (lepas.length) o.push({ di: lepas[0].at, teks: lepas.length > 1 ? `Pintunya hilang ${N(lepas.length)}. Atapnya nggak sekalian?` : `Lho, pintu ${s(lepas[0])}nya mana? Ini mobil apa becak?`, catat: lepas.length > 1 ? `pintu hilang ${N(lepas.length)}` : `pintu ${s(lepas[0])} hilang`, potong: min(.36, .14 * lepas.length), cara: 'lihat' })
  if (gantung.length) o.push({ di: gantung[0].at, teks: `Pintu ${s(gantung[0])} tinggal satu engsel. Dipegangi saja, jangan ditutup.`, catat: `pintu ${s(gantung[0])} gantung`, potong: min(.16, .08 * gantung.length), cara: 'ketuk' })
  if (kaca.length) o.push({ di: kaca[0].at, teks: kaca.length > 1 ? `Kacanya pecah ${N(kaca.length)}. Pecahannya kamu bawa juga?` : 'Kacanya bolong. AC alami, ya?', catat: kaca.length > 1 ? `kaca pecah ${N(kaca.length)}` : 'kaca pecah', potong: min(.14, .04 * kaca.length), cara: 'lihat' })
  if (spion.length) o.push({ di: spion[0].at, teks: 'Spionnya nggak ada. Pantas nggak pernah lihat belakang.', catat: spion.length > 1 ? 'spion dua-duanya' : `spion ${s(spion[0])}`, potong: .03 * spion.length, cara: 'lihat' })
  return o
}

/** What he buys. Money is per kilo: papers would cost extra, and nobody has any. */
type Jenis = { sebut: string; harga: number; papan: [string, string][] }
const JENIS: Record<string, Jenis> = {
  hatch: { sebut: 'Kutilang', harga: 28e3, papan: [['KUTILANG', 'warna bebas, asal masih bisa belok'], ['MOBIL KUTILANG', 'buat anak kos yang punya cita-cita'], ['KUTILANG', 'kecil nggak papa, parkirnya gampang']] },
  mpv: { sebut: 'Arisan', harga: 34e3, papan: [['ARISAN', 'joknya jangan ada remah rengginang'], ['MOBIL ARISAN', 'harus muat delapan, sembilan kalau rukun'], ['ARISAN', 'yang belum lunas juga boleh']] },
  sedan: { sebut: 'Pejabat', harga: 36e3, papan: [['PEJABAT', 'mobilnya saja, orangnya jangan ikut'], ['SEDAN PEJABAT', 'kaca gelap boleh, masa lalu gelap wajib'], ['PEJABAT', 'map di dasbor tolong dibuang dulu']] },
  angkot: { sebut: 'angkot', harga: 31e3, papan: [['ANGKOT', 'jangan yang bau'], ['ANGKOT', 'penumpangnya diturunkan dulu'], ['ANGKOT', 'pintunya nggak bisa nutup? justru itu']] },
  pickup: { sebut: 'Juragan', harga: 32e3, papan: [['PIKAP', 'bekas sayur nggak papa'], ['PIKAP JURAGAN', 'baknya jangan ada kambingnya'], ['PIKAP', 'muat kulkas dua, yang punya jangan ikut']] },
  capung: { sebut: 'Capung', harga: 19e3, papan: [['CAPUNG 110', 'spion kalau bisa dua'], ['MOTOR CAPUNG', 'yang remnya masih niat'], ['CAPUNG 110', 'jas hujannya boleh ditinggal']] },
  belalang: { sebut: 'Belalang', harga: 23e3, papan: [['BELALANG 125', 'knalpotnya yang sopan'], ['MOTOR BELALANG', 'buat anak muda yang buru-buru'], ['BELALANG 125', 'stikernya jangan lebih dari tiga']] },
}
/** Vehicles with a job that belong to a private person: those he does take. */
const BIASA = new Set(['pikap-sayur', 'minibus'])
const KHUSUS = ['khusus langganan, bayarnya bikin senyum', 'pesanan orang, jangan tanya siapa', 'warnanya harus ini, orangnya rewel']
const WARNA: Record<string, string[]> = { angkot: ['#2f8f7a', '#e0762a', '#2d6fb0'], motor: ['#8f2620', '#232528', '#34557f', '#e4e2da', '#6f7a78', '#a5641f'], mobil: ['#e9ebea', '#2b2e33', '#a8adb0', '#8e1f1f', '#1f3f73', '#5d6a55', '#c96a26', '#3f5c4c'] }
const cat = (k: string) => WARNA[k === 'angkot' ? k : k === 'capung' || k === 'belalang' ? 'motor' : 'mobil'], EMAS = '#e2a72c'
/** What people would call this colour. */
export function sebutWarna(hex: string) { const c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 }; c.getHSL(h, THREE.SRGBColorSpace); const d = h.h * 360, kuat = h.s * (1 - abs(2 * h.l - 1)); if (h.l < .22) return 'hitam'; if (kuat < .1) return h.l > .78 ? 'putih' : 'abu-abu'; return d < 16 || d > 340 ? 'merah' : d < 45 ? (h.l < .42 ? 'cokelat' : 'oranye') : d < 68 ? 'kuning' : d < 172 ? 'hijau' : d < 262 ? 'biru' : 'ungu' }
/** 52000 as he says it: lima puluh dua ribu. */
const SATU = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
const angka = (n: number): string => (n < 12 ? SATU[n] : n < 20 ? `${SATU[n - 10]} belas` : n < 100 ? `${SATU[floor(n / 10)]} puluh ${angka(n % 10)}` : n < 200 ? `seratus ${angka(n - 100)}` : n < 1000 ? `${SATU[floor(n / 100)]} ratus ${angka(n % 100)}` : `${n}`).trim(), ribu = (n: number) => { const s = round((n % 1000) / 100) * 100; return `${angka(floor(n / 1000))} ribu${s ? ' ' + angka(s) : ''}` }, besar = (s: string) => s[0].toUpperCase() + s.slice(1), rp = (n: number) => 'Rp ' + round(n).toLocaleString('id-ID')

/** Every number of the trade in one place. */
export const DAGANG = { /** a line on the board pays this much more, and one for regulars, who had to search for the colour */ dicari: 1.6, khusus: 2.1, /** price of the next one of the same kind, and how many of them he forgets in a day */ jenuh: .76, lupa: .7, /** per step of trust, five steps */ percaya: .04, /** never less than this share */ dasar: .22, /** room behind the fence, vehicles a day */ muat: 5, /** what haggling may bring or cost */ naik: [.08, .16], turun: .12, /** when it goes wrong: how often he only lowers the price instead of sending you away */ sabar: .8, /** how often you can see beforehand how it will go */ isyarat: .85, /** the horn while he looks: he hurries, and this is what it costs */ buru: 5000, /** kinds for the reward */ koleksi: 10, /** how often something of its last owner still lies in it */ temuan: .3, /** what he has in his pocket when you point a gun at him, once a day */ dompet: [5e3, 12e3] }
/** One he has bought: from tomorrow on it drives about in its new colour. */
type Terjual = { k: string; lama: string; baru: string; hari: number; /** 0 not on the road yet, 1 on the road, 2 its owner has seen it */ muncul: number; /** who it was taken from */ rupa: Rupa | null }
type Rupa = { kind: string; variant: number; seed: number; tinggi: number }
/** One line on the board: which kind, which of its texts, and the colour if it is an order from a regular. */
type Baris = { k: string; i: number; w: string }
export type Simpanan = { v: number; percaya: number; jual: number; hari: number; isi: number; jenuh: Record<string, number>; dapat: number[]; /** the board of `hari` */ papan: Baris[]; koleksi: string[]; terjual: Terjual[]; hadiah: { x: number; z: number; a: number } | null; /** the last day on which he is angry */ marah: number; kenal: number; /** money that he still owes you */ utang: number; /** why he is angry: 0 you hit him, 1 you robbed him */ dendam: number; /** the last day on which his pocket was emptied */ rampok: number; /** how often he has given away what his closed notebook and his scratching mean */ tahuTutup: number; tahuGaruk: number; /** how often Alarm has barked */ gong: number }
const kosong = (): Simpanan => ({ v: 1, percaya: 0, jual: 0, hari: 1, isi: 0, jenuh: {}, dapat: [], papan: [], koleksi: [], terjual: [], hadiah: null, marah: 0, kenal: 0, utang: 0, dendam: 0, rampok: 0, tahuTutup: 0, tahuGaruk: 0, gong: 0 })
const rapi = rec<Simpanan>({
  v: whole(1), percaya: num(0, 0, 5), jual: whole(0), hari: whole(1, 1), isi: whole(0), jenuh: book(num(0, 0, 9), 60), dapat: list(whole(0, 0, 2), 3), papan: list(rec<Baris>({ k: text('', 24), i: whole(0, 0, 9), w: text('', 9) }), 3), koleksi: list(text('', 40), 200), marah: whole(0), kenal: whole(0), utang: whole(0, 0, 1e7), dendam: whole(0, 0, 1), rampok: whole(0), tahuTutup: whole(0), tahuGaruk: whole(0), gong: whole(0),
  terjual: list(rec<Terjual>({ k: text('', 24), lama: text('#888888', 9), baru: text('#888888', 9), hari: whole(1), muncul: whole(0, 0, 2), rupa: (v, bad) => (v === null || v === undefined ? null : rec<Rupa>({ kind: text('bapak', 20), variant: whole(1, 0, 60), seed: whole(1), tinggi: num(1, .8, 1.3) })(v, bad)) }), 40),
  hadiah: (v, bad) => (v === null || v === undefined ? null : rec({ x: num(0, -6000, 6000), z: num(0, -6000, 6000), a: num(0) })(v, bad)),
})

const KATA = {
  sapa: ['Masuk, Mas. Barangnya mana?', 'Kalau bawa barang, langsung parkir depan gerbang.', 'Lihat papan dulu, Mas. Itu yang lagi dicari orang.', 'Alarm, ada tamu. Bangun dulu, sopan.'], baru: ['Bawa barang? Parkir depan gerbang. Yang dicari ada di papan.'],
  lihat: ['Tak lihat dulu, ya. Jangan buru-buru.', 'Mesin matikan. Biar aku dengar jujurnya.', 'Tak keliling sebentar. Jangan diklakson, mahal.'], aman: ['Wis aman? Yo wis, tak lihat.', 'Ekornya sudah lepas? Sini, tak lihat.'], ulang: ['Lho, balik. Tak lihat dari awal, ya.'], balik: ['Lho, ini kan jualanku kemarin. Jodoh nggak ke mana.'], tidur: ['Kok ditidurkan? Nanti masuk angin.', 'Bangun, Le. Sudah siang.'],
  dicari: ['Nah! Ini yang tak cari!', 'Lho, cocok. Persis tulisan di papan.'], lagi: ['{n} lagi? Di belakang sudah kayak kandang {n}.', '{n} maneh. Pasarnya kenyang, Mas.'],
  mulus: ['Mulus. Aku malah curiga.', 'Nggak ada cacatnya. Yang punya pasti nangis.', 'Ya... lumayan. Lumayan itu pujian, lho.'], ketuk: ['Tebal. Nggak ada dempulnya.', 'Bunyinya jujur.'], ban: ['Bannya masih ada kembangnya.', 'Angin cukup. Yang kurang cuma suratnya.'], buru: ['Buru-buru? Buru-buru itu lima ribu.'],
  harga: ['{h}. Kiloan, ya. Suratnya kan nggak ada.', '{h}. Itu sudah harga teman.', '{h}. Jangan tanya kenapa, nanti turun.'], akhir: ['{h}. Terakhir.'], berubah: ['Berubah pikiran? Harganya belum.', 'Lho, yang tadi. Harganya masih duduk di situ.'],
  naik: ['Yo wis, {h}. Jangan bilang siapa-siapa.', 'Haduh. {h}. Anakku makan apa nanti.', '{h}. Mumpung Alarm lagi tidur.'], turun: ['Lho, nawar kok nggak pakai perasaan. Tinggal {h}.', 'Tersinggung aku. {h}, ambil atau bawa pulang.'], naikTahu: ['Ketahuan ya, aku garuk-garuk. {h}.', 'Haduh, tanganku ini nggak bisa bohong. {h}.'], turunTahu: ['Bukuku sudah tak tutup kok masih nawar. {h}.', 'Buku ditutup itu artinya tutup, Mas. {h}.'], usirTahu: ['Bukuku sudah tak tutup kok masih nawar. Wis, bawa pulang.'], usir: ['Wis, bawa pulang sana. Tersinggung aku.', 'Nggak jadi. Harga diriku nggak dijual kiloan.'],
  batalNaik: ['Ya sudah. Kalau berubah pikiran, klakson saja.', 'Monggo. Yang lain nawarnya segini juga. Klakson kalau nyesel.'], batalKaki: ['Ya sudah. Kalau berubah pikiran, samperin aku.', 'Monggo. Yang lain nawarnya segini juga.'], pergi: ['Lho, kok malah kabur. Yo wis.'], ditinggal: ['Ditinggal. Yo wis, aku juga bisa.', 'Yo wis. Nanti kalau minat, balik sini.'], panggil: ['Mas! Jadi nggak ini?', 'Mas, kok ditinggal?'], panggilUang: ['Mas! Uangnya nggak mau?'],
  parkir: ['Sik, parkir dulu yang bener.', 'Pelan, Mas. Kakiku cuma dua.'], tepi: ['Masuk dikit lagi, Mas. {b} masih di jalan.'], nempel: ['Sini, Mas. Jangan nempel {m}.'],
  turunDulu: ['Turun dulu, Mas. Masak ikut tak dorong.'], pas: ['Pas. Jangan dihitung lagi, nanti aku tersinggung.', 'Pas. Kita nggak pernah ketemu.'], sisa: ['Sisanya besok! Pipiku panas!'], simpan: ['Uangmu tak simpan dulu. Aku pelupa, lho.'], lunas: ['Nah, uangmu masih di aku. Aku jujur, kok. Soal uang.'],
  dorong: ['Tak bawa ke belakang. Besok sudah lain warnanya.', 'Wis, ini urusanku. Hati-hati di jalan, Mas.'], lanjut: ['Sampai mana tadi. Oh, iya.'], geser: ['Geser dulu yang itu, Mas. Nggak muat lewat.', 'Yang satunya dipindah dulu. Aku bukan tukang sulap.'], minggir: ['Minggir, Mas! Remnya cuma aku!'], keluar: ['Lho, keluar. Di belakang bukan museum.'], buka: ['Lho, kok di dalam? Pintunya didorong saja.'], pulang: ['Pulangnya naik apa, Mas? Tadi kan datang naik barang bukti.', 'Jalan kaki, Mas? Sehat. Nggak ada pelatnya.'],
  polisi: ['Jangan bawa polisi ke sini!', 'Buang dulu ekornya, baru ke sini!'], dinas: ['Ini mobil siapa?! Bawa pergi. Aku nggak lihat.', 'Lho, lho! Yang ini nyari aku, bukan aku yang nyari!'], ambulan: ['Dosanya nggak kuat, Mas.', 'Ambulans? Aku ini penadah, bukan setan.'], damkar: ['Jangan. Kalau gubukku kebakaran, siapa yang datang?'], sendiri: ['Lho, ini kan mobilmu?', 'Mobil sendiri kok dijual. Lagi patah hati?'], hadiah: ['Itu hadiah dariku. Masak dijual ke aku lagi.'], titipan: ['Itu titipan orang, Mas. Aku masih mau ngopi di sana.'], penuh: ['Kandang penuh, Mas. Besok lagi.'], marah: ['Pipiku masih panas. Besok saja.', 'Habis mukul kok jualan. Besok!'], maaf: ['Kemarin mukul, sekarang jualan. Yo wis, uang nggak punya pipi.'], rampok: ['Dompetku kosong, Mas. Isinya di kamu semua.'], todong: ['Nodong kok di tempat jualan. Tutup!'], dendam: ['Tanganku masih pegal diangkat. Besok saja.', 'Habis nodong kok jualan. Besok!'], maafRampok: ['Kemarin nodong, sekarang jualan. Yo wis, uang nggak punya dendam.'],
  nggakKenal: ['Aku nggak kenal dia, Pak.', 'Siapa? Nggak tahu, Pak. Paling numpang neduh.'], pingsan: ['Mas? Jangan di sini, Mas. Nanti aku yang ditanya.'], telat: ['Telat, Larm. Polisinya sudah pulang.', 'Sudah pergi, Larm. Kamu ini alarm apa kenangan?'], telatPintu: ['Barangnya sudah di dalam, Larm. Baru digonggong.'], kena: ['Lho! Kok malah mukul! TUTUP!'],
  pemilik: ['MOTORKU! ITU MOTORKU!', 'Dulu warnanya {w}! Aku hafal lecetnya!', 'Sini! Cicilannya masih dua tahun!'], pemilikMobil: ['MOBILKU! ITU MOBILKU!', 'Dulu warnanya {w}! Ada bekas anakku di jok!', 'Berhenti! Cicilannya masih empat tahun!'], capek: ['Hah... hah... cocok semua, kecuali warnanya.', 'Yah. Lapor pun, warnanya sudah beda.'],
}
/** Fills the gaps. What stands at the beginning of a sentence gets its capital, and only that. */
const isi = (s: string, o: Record<string, string>) => s.replace(/\{(\w)\}/g, (_, k: string, at: number) => { const t = o[k] ?? ''; return t && (!at || /[.!?] $/.test(s.slice(0, at))) ? besar(t) : t })

/** What was still in it. Now and then he finds something, and some of it goes back: he has rules. */
const TEMUAN: Record<'mobil' | 'motor', [string, string][]> = {
  mobil: [['Ada rantang di jok. Masih anget.', 'rantang, masih anget'], ['Kursi bayinya dibalikin, ya. Aku punya aturan.', 'kursi bayi dibalikin'], ['Ada foto keluarga di dasbor. Tak titipkan ke warung depan, nggak enak.', 'foto dibalikin'], ['Di laci ada surat cinta. Kayaknya belum dibalas.', 'surat cinta'], ['Ada cucian di belakang. Sudah disetrika, lho. Niat sekali.', 'cucian rapi']],
  motor: [['Ada jas hujan di jok. Atasannya doang.', 'jas hujan separuh'], ['Tahunya masih nyantol. Tak goreng, ya, mumpung anget.', 'tahu sekresek'], ['Di jok ada bon utang warung. Ini ikut dijual?', 'bon utang'], ['Ada topi SD di jok. Ini dibalikin, ya. Aku punya aturan.', 'topi SD dibalikin']],
}
/** What he says about the new colour of the last one. */
const BARU: Record<string, string> = { merah: 'Pantes, jadi kelihatan cepat.', hitam: 'Malam nggak kelihatan. Memang itu maksudnya.', putih: 'Kelihatan bersih. Kelihatan, lho.', biru: 'Kayak langit. Sama-sama nggak ada suratnya.', hijau: 'Diparkir di sawah, hilang lagi.', kuning: 'Dikira angkot, yang naik sudah tiga orang.' }

/* ---- his own movements: seconds, degrees, body units, see poses.ts ---- */
const PAD = { iL: 1, xL: .07, yL: 1.1, zL: .27, fxL: -.7, fyL: .3, fzL: .6, bxL: -.3, byL: .85, bzL: -.4, gL: 30, pL: 14 }
morePoses({
  catat: { loop: true, in: .3, calm: .25, k: [[0, { sp: 2, cp: 5, np: 20, ...PAD, iR: 1, xR: .02, yR: 1.16, zR: .29, fxR: -.6, fyR: -.35, fzR: .7, bxR: -.6, byR: -.7, bzR: 0, gR: 52, pR: 24 }], [.18, { xR: .05 }], [.34, { xR: .015, yR: 1.15 }], [.5, { xR: .05 }], [.7, { xR: .02, yR: 1.14 }], [1, { np: 16 }], [1.5, {}]] },
  bawaCatatan: { loop: true, in: .3, calm: .9, k: [[0, { ...PAD, xL: .13, yL: 1.04, zL: .22 }], [1, {}]] },
  ketuk: { in: .2, calm: .15, k: [[0, { iR: 1, xR: .12, yR: 1.1, zR: .3, fxR: 0, fyR: .5, fzR: 1, bxR: -.8, byR: -.5, bzR: 0, gR: 86 }], [.3, { sp: 12, cp: 6, np: 2, qR: .86, pz: .04 }], [.42, { qR: 1 }], [.54, { qR: .84 }], [.66, { qR: 1 }], [.78, { qR: .84 }], [.9, { qR: 1 }], [1.15, { qR: .9, nr: 9, np: 0 }], [1.6, { qR: .3, sp: 2, cp: 1, pz: 0, nr: 0 }], [1.9, { iR: 0, vR: 0 }]] },
  intip: { own: true, feet: true, in: .32, k: [[0, { py: -.3, pz: -.05, hp: 26, sp: 20, cp: 10, np: -14, X: .14, ZL: .2, ZR: -.24, YR: .01, PR: -46, SL: 10, SR: 8, W: 9, iR: 1, xR: .1, yR: .9, zR: .36, fxR: 0, fyR: .2, fzR: 1, bxR: -.7, byR: -.6, gR: 70, vL: 1, iL: 1, xL: .17, yL: .62, zL: .2, fxL: 0, fyL: -.4, fzL: 1, bxL: 0, byL: -1, gL: 30 }], [.45, { qR: .9, py: -.36 }], [.58, { qR: 1 }], [.72, { qR: .88 }], [.86, { qR: 1 }], [1.1, { qR: .8, nr: 14, ny: 12 }], [1.6, { nr: -8, ny: -8 }], [2, { qR: .2 }]] },
  tendang: { own: true, feet: true, in: .16, k: [[0, { X: .11, W: 8, o: 12, e: 24 }], [.3, { ZR: -.24, YR: .1, PR: -40, sp: -2, hp: -2, aL: 24, aR: -20 }], [.44, { ZR: .42, YR: .16, PR: 14, sp: -8, hp: -5, aL: -18, aR: 26, YL: 0 }], [.6, { ZR: .3, YR: .14 }], [.9, { ZR: .02, YR: 0, PR: 0, sp: 0, hp: 0, aL: 0, aR: 0 }], [1.1, {}]] },
  dorong: { loop: true, in: .3, calm: .5, k: [[0, { pz: -.1, py: -.05, hp: 15, sp: 15, cp: 5, np: -24, i: 1, x: .2, y: 1.02, z: .5, fx: 0, fy: .5, fz: .8, bx: 0, by: -.3, bz: 1, g: 8, p: 26, u: 1.5 }], [.7, { sp: 18, hr: 2 }], [1.4, { sp: 15, hr: -2 }], [2, {}]] },
  tuntun: { loop: true, in: .3, calm: .4, k: [[0, { hp: 2, hy: -6, sp: 6, sr: -4, cp: 3, cy: -12, np: 2, ny: 8, iL: 1, xL: -.12, yL: 1.03, zL: .32, fxL: -.6, fyL: -.2, fzL: .8, bxL: 0, byL: 1, bzL: 0, gL: 72, iR: 1, xR: .38, yR: .82, zR: -.2, fxR: .5, fyR: -.3, fzR: -.2, bxR: 0, byR: 1, bzR: 0, gR: 14 }], [.7, { sp: 8 }], [1.4, { sp: 6 }], [2, {}]] },
  geleng: { in: .15, calm: .2, k: [[0, { np: 6 }], [.25, { ny: 22, np: 12 }], [.55, { ny: -22 }], [.85, { ny: 18 }], [1.1, { ny: 0 }], [1.3, { np: 0 }]] },
  garuk: { loop: true, in: .3, calm: .5, k: [[0, { sp: -2, cp: -2, np: 4, nr: -5, ny: -4, ...PAD, iR: 1, xR: .115, yR: 1.66, zR: -.02, fxR: -.75, fyR: .5, fzR: -.2, bxR: -.55, byR: -.6, bzR: .2, gR: 42, pR: 62 }], [.13, { yR: 1.69, gR: 58 }], [.26, { yR: 1.655, gR: 40 }], [.39, { yR: 1.69, gR: 58 }], [.52, { yR: 1.655, gR: 40 }], [.65, { yR: 1.685, gR: 56 }], [.8, { yR: 1.66, gR: 42, nr: -7 }], [1.7, { nr: -2, ny: 6 }], [2.3, {}]] },
  tutupBuku: { loop: true, in: .22, calm: .7, k: [[0, { sp: -3, cp: -2, np: 1, nr: 3, iL: 1, xL: .05, yL: 1.08, zL: .2, fxL: -.85, fyL: .15, fzL: .3, bxL: .2, byL: .1, bzL: -1, gL: 34, pL: 22, iR: 1, xR: .01, yR: 1.09, zR: .25, fxR: -.8, fyR: .2, fzR: .2, bxR: 0, byR: .1, bzR: -1, gR: 20, pR: 24 }], [1.6, { np: 3, nr: 1 }], [3, {}]] },
  lambai: { loop: true, in: .25, calm: .25, k: [[0, { sp: 5, np: -4, iR: 1, xR: .22, yR: 1.36, zR: .34, fxR: 0, fyR: .75, fzR: .6, bxR: 0, byR: .5, bzR: -.8, gR: 14, pR: 24 }], [.22, { yR: 1.27, zR: .4, fyR: -.35, fzR: .9 }], [.44, { yR: 1.36, zR: .34, fyR: .75, fzR: .6 }], [.6, {}]] },
  halau: { loop: true, in: .16, calm: .3, k: [[0, { sp: 5, cp: 2, np: -8, iR: 1, xR: .2, yR: 1.24, zR: .3, fxR: 0, fyR: .7, fzR: .5, bxR: 0, byR: -.4, bzR: 1, gR: 12, pR: 30, iL: 1, xL: .2, yL: 1.14, zL: .28, fxL: 0, fyL: .6, fzL: .6, bxL: 0, byL: -.4, bzL: 1, gL: 12, pL: 30 }], [.2, { sp: 9, yR: 1.17, zR: .5, fyR: -.3, fzR: 1 }], [.32, { yL: 1.08, zL: .48, fyL: -.35, fzL: 1 }], [.42, { sp: 6, yR: 1.24, zR: .3, fyR: .7, fzR: .5 }], [.56, { yL: 1.14, zL: .28, fyL: .6, fzL: .6 }], [.66, {}]] },
  tutupMuka: { loop: true, in: .18, calm: .1, k: [[0, { py: -.07, sp: 8, cp: 8, np: 6, ny: 10, iL: 1, xL: -.05, yL: 1.53, zL: .24, fxL: -.12, fyL: 1, fzL: .1, bxL: .1, byL: 0, bzL: -1, gL: 34, pL: 40, iR: 1, xR: .22, yR: 1.16, zR: .32, fxR: .2, fyR: .5, fzR: .7, bxR: 0, byR: -.4, bzR: 1, gR: 14, pR: 26 }], [.24, { yR: 1.1, zR: .5, xR: .3, fyR: -.3, fzR: 1 }], [.5, { yR: 1.16, zR: .32, xR: .22, fyR: .5, fzR: .7 }], [.76, { yR: 1.1, zR: .5, xR: .3, fyR: -.3, fzR: 1 }], [1.02, { yR: 1.16, zR: .32, xR: .22, fyR: .5, fzR: .7 }], [1.7, { ny: -6 }], [2.4, {}]] },
  angkat: { own: true, feet: true, in: .3, k: [[0, { py: -.3, pz: -.1, hp: 40, sp: 22, cp: 8, np: -22, X: .15, ZL: .16, ZR: -.16, PR: -26, YR: .01, SL: 12, SR: 10, W: 10, i: 1, x: .22, y: .5, z: .42, fx: 0, fy: -.3, fz: 1, bx: 0, by: 1, bz: .1, g: 60, p: 14 }], [.4, { py: -.32 }], [1.1, { py: -.06, pz: -.04, hp: 16, sp: 12, np: -12, y: .84, z: .46 }], [1.5, { py: 0, pz: 0, hp: 5, sp: 5, cp: 3, np: 2, y: .96, z: .42, PR: 0, YR: 0 }], [1.9, { iL: .2, iR: .2 }]] },
  terima: { in: .3, calm: .8, k: [[0, { sp: 1, cp: 2, np: 8, iR: 1, xR: .1, yR: 1.0, zR: .34, fxR: -.15, fyR: .05, fzR: 1, bxR: -.1, byR: 1, bzR: 0, gR: 12, pR: 14 }], [.5, { zR: .45, yR: 1.05 }], [1.7, { yR: 1.06 }], [2, { yR: 1.03, gR: 62 }], [2.4, { zR: .3, yR: 1.0 }], [2.8, { iR: 0, vR: 0 }]] },
})

/** The paper on the screen: the same page that he holds in his hand. */
const CSS = `
#pd{position:fixed;right:20px;top:190px;z-index:3;width:232px;padding:15px 16px 13px 34px;font:600 calc(16px*var(--text,1))/1.32 "Chalkboard SE","Comic Sans MS","Segoe Print",cursive;color:#1f3147;background:linear-gradient(90deg,transparent 25px,#d8432f66 25px 26.5px,transparent 26.5px),repeating-linear-gradient(#fbf6e4 0 24px,#b9cbd8 24px 25px);box-shadow:0 3px 14px #0006;transform:rotate(1.4deg) translateX(120%);transform-origin:top right;opacity:0;transition:transform .35s cubic-bezier(.2,.8,.3,1),opacity .2s;pointer-events:none}
/* a question while the game goes on: to the side, so that you see his face and his hands */
@media (min-width:901px){.pd-tanya #gt.side{left:22px;right:auto;transform:none;width:min(410px,34vw);min-width:0;bottom:236px}.pd-tanya.pd-kanan #gt.side{left:auto;right:20px;bottom:64px}.pd-kanan #pd{top:92px}}
#pd.on{transform:rotate(1.4deg);opacity:1}.clean #pd,.gt-stop #pd{opacity:0}.cm-open #pd{visibility:hidden}
#pd:before{content:"";position:absolute;left:0;right:0;top:-7px;height:14px;background:radial-gradient(circle at 9px 7px,#3a4148 0 4px,transparent 4.6px) 0 0/19px 14px repeat-x}
#pd b{display:block;font-size:1.12em}#pd ul{list-style:none;margin:2px 0 4px;padding:0}#pd li{display:flex;justify-content:space-between;gap:8px;font-size:.92em}#pd li i{font-style:normal;color:#b32d1f;white-space:nowrap}#pd li.up i{color:#1e7a4c}
#pd p{margin:3px 0 0;padding-top:2px;border-top:2px solid #1f314766;display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:1.2em}#pd s{font-size:.7em;color:#5d6d7d;text-decoration-color:#b32d1f;text-decoration-thickness:2px}
@media (max-width:640px){#pd{top:150px;right:8px;width:178px;font-size:14px}}@media (prefers-reduced-motion:reduce){#pd{transition:none}}`

export type Tuan = {
  scene: THREE.Scene; region: Region; h(x: number, z: number): number; /** the bare ground, without what stands on it */ tanah(x: number, z: number): number; collide(p: XZ, r: number): boolean; hid(x: number, z: number): boolean; near(x: number, z: number, far: number): number
  rides: Rides; people: People; traffic: Traffic; bus: Bus; state: State; talk: Talker; snd: Sound; homes: Map<Ride, Spot>
  damage(r: Ride): Readonly<Damage>; mend(g: THREE.Object3D): void; /** crash.ts throws it about right now */ held(r: Ride): boolean; driving(): Ride | null; /** the car you came with */ mine: Ride; heat(): number; /** belongs to the police */ jaga(r: Ride): boolean; /** a mission needs it back */ titipan(r: Ride): boolean; /** out of the game */ buang(r: Ride): void; /** hands and head free: no menu, no mission talk */ sibuk(): boolean; night(): number; note(s: string): void; simpan(): void
  /** Breaks off getting into this one; true while a door is still moving. */ naik(r: Ride): boolean; /** the way you look, as a heading */ pandang(): number; /** a point of the scene on the screen, -1..1; z above 1 is behind you. Changes the point. */ layar(p: THREE.Vector3): THREE.Vector3
  /** you are being arrested, sign the letter or lie on the ground */ ditahan(): boolean; /** him, as long as the fight has him */ lawan(a: Actor): Lawan | null
}
type Lawan = XZ & { readonly role: string; readonly down: boolean; readonly foe: { readonly me: boolean } | null }
/** A way to push something, in steps of 5 cm. `sesak`: something else stands in it. */
type Jalur = { x: number; z: number; a: number; f: number; k: number }[] & { sesak?: boolean }
type Kerja = Generator<void, void, void>
type Pesanan = { k: string; warna: string | null; t: Tulisan }
type Nota = { r: Ride | null; k: string; judul: string; pokok: number; harga: number; /** the order itself: the board may be a new one by the time you agree */ pesan: Pesanan | null; /** still to be paid */ sisa: number }
type Sebab = keyof typeof KATA
/** What he said about one earlier today. Price 0: he does not want to hear of it again. */
type Ingat = { hari: number; pokok: number; cacat: number; harga: number; ditawar: boolean; /** what haggling has done to the price */ kali: number; /** is there room in the price */ longgar: boolean; isyarat: boolean }

/** Works on both kinds of vehicle: where somebody in the seat can be spoken to, best place first. Metres to the left and forward. */
const jendela = (w: number, l: number, mobil: boolean): [number, number][] => (mobil ? [[-(w + .55), .25], [w + .55, .25], [-(w + .55), l * .8], [w + .55, l * .8]] : [[.85, .25], [-.85, .25], [.5, l + .5], [-.5, l + .5]])

export class Penadah {
  readonly halaman: Halaman; readonly di: Spot; /** for the maps */ readonly tanda: { x: number; z: number; label: string; color: string; draw(c: CanvasRenderingContext2D): void }
  d: Simpanan = kosong(); /** him, while somebody is near enough to see him */ a: Actor | null = null; /** what he is doing, for tests */ step = 'santai'; /** what your own hands do meanwhile: the host gives it to `strike` */ tangan: PoseName | '' = ''
  private kerja: Kerja | null = null; private dt = 0; private t = 0; private r = new Rng(2027); private pose: PoseName | '' = ''; private poseO: { target?: THREE.Vector3 | null; mirror?: boolean; speed?: number } = {}; private duduk = false; private putar = 0; private slow = 0; private P: XZ = { x: 0, z: 0 }; private look: CastLook
  /** the ones he leaves alone, and why. `jauh`: you have been away from it since */ private abai = new Map<Ride, { why: Sebab; jauh: boolean }>(); /** the reason is gone: what he says when he looks at it after all */ private buka: { r: Ride; kata: Sebab } | null = null; private ingatan = new WeakMap<Ride, Ingat>(); private rebah = new WeakSet<Ride>(); private diam = 0; private sapaT = 0; private lain: Sumber[] = []
  /** agreed, but you still sit in it */ private janji: Ride | null = null; /** his, and still to be pushed */ private beli: Ride | null = null; /** his, behind the gate that is not shut yet */ private stok: Ride[] = []; /** in his hands right now */ private angkutan: Ride | null = null; private nota: Nota | null = null; private jawab: string | null = null; private tanya: { teks: string; pilih: string[] } | null = null; private buru = false; private luar = 0; private tutupT = 0; private utangT = 0; private digerbang = false; private sembunyi = false; private dekatku = false; private marahan = false
  private semai = NaN; private pesanan: Pesanan[] = []; private box = document.createElement('div'); private pad: THREE.Mesh; private pena: THREE.Mesh; private padC: CanvasRenderingContext2D; private padT: THREE.CanvasTexture; private antre: { r: Ride; at: Spot; warna: string }[] = []; private jalan = new Map<Mover, Terjual>(); private cekT = 0; private korban = new WeakMap<Ride, Rupa>()
  /** you were being arrested a moment ago */ private ditahan = false; /** the box of the talk that is his, by its number */ private kotakku = -1; private kanan = false; private kananT = 0; /** has he called his goodbye after you, and for how long have you been walking off */ private pamit = true; private pamitT = 0; private lirik = 0; /** told already that it still stands on the road */ private ditegur: Ride | null = null; private tepiT = 0; private lambaiT = 0; private temuan = new WeakMap<Ride, [string, string] | null>(); private sudah = new Set<string>(); /** what Alarm barks at, a while too late */ private gonggong: { t: number; kata: Sebab; said: boolean } | null = null; private kabar = 0; /** doors that kept their old colour, and the body they sit on */ private pintuLama: { o: THREE.Mesh; p: THREE.Mesh }[] = []
  private pemilik: { a: Actor; m: Mover; s: Terjual; t: number; n: number; stop: number; macet: number; /** something is in his way: he stands and shouts */ diam: boolean } | null = null; private hadiah: Ride | null = null; private fleet: Fleet; private hornT = 0

  constructor(private h: Tuan) {
    this.halaman = new Halaman(h.scene, h.region, h.tanah, tempatPenadah(h.region)); const at = this.halaman.dunia(0, -2); this.di = { ...at, a: this.halaman.di.a }; this.fleet = Fleet.of(h.scene); this.look = castAs('montir', 2, 7331, .55); void wardrobe.warm([this.look])
    this.tanda = { x: this.halaman.di.x, z: this.halaman.di.z, label: 'Barang Nemu', color: '#7a4b2c', draw: c => { c.lineWidth = 1.7; c.beginPath(); c.moveTo(-5.5, -3.5); c.lineTo(-5.5, 4.5); c.moveTo(-2, -4.5); c.lineTo(-2, 4.5); c.moveTo(1.5, -3.5); c.lineTo(1.5, 4.5); c.moveTo(5, -4.5); c.lineTo(5, 4.5); c.moveTo(-6.5, 1); c.lineTo(6, 1); c.moveTo(-6.5, -1.6); c.lineTo(6, -1.6); c.stroke() } }
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); this.box.id = 'pd'; this.box.setAttribute('role', 'status'); document.body.append(this.box)
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 176; this.padC = cv.getContext('2d')!; this.padT = new THREE.CanvasTexture(cv); this.padT.colorSpace = THREE.SRGBColorSpace; const g = new THREE.BoxGeometry(.012, .15, .105), kertas = new THREE.MeshStandardMaterial({ map: this.padT, roughness: .9 }), sampul = new THREE.MeshStandardMaterial({ color: '#8c2f22', roughness: .8 }); this.pad = new THREE.Mesh(g, [kertas, sampul, kertas, kertas, kertas, kertas]); this.pad.position.set(.024, -.09, .02); this.pad.rotation.set(0, 0, .12); this.pad.userData.role = 'none'; this.pena = new THREE.Mesh(new THREE.CylinderGeometry(.0045, .003, .13, 6), new THREE.MeshStandardMaterial({ color: '#d9a21e', roughness: .5 })); this.pena.position.set(-.02, -.075, .03); this.pena.rotation.set(1.05, 0, .3); this.pena.userData.role = 'none'
    h.bus.on(e => { if (e.t === 'crime' && e.what === 'carjack' && e.ride && e.victim) { const k = e.victim.p.look as CastLook; if (k.kind) this.korban.set(e.ride, { kind: k.kind, variant: k.variant, seed: k.seed, tinggi: k.height }) } if (e.t === 'crime' && e.what === 'hit' && e.victim && e.victim === this.a) this.dipukul() }); this.hariBaru()
  }

  /* ---------------- for the other modules ---------------- */
  /** Faults that only another module knows about, for example a door that came off or a broken window. Called when he starts to look. */
  cacatLain(f: Sumber) { this.lain.push(f) }
  /** Agreed or sold: it is no longer yours to climb into. */
  milik(r: Ride) { return r === this.beli || r === this.janji || this.stok.includes(r) }
  /** Somebody needs him for a fight or a fall. */
  lose(a: Actor) { if (a === this.pemilik?.a) this.pemilik = null; else if (a === this.a) this.henti(); else return; strike(a.p, '', 0); this.h.people.give(a) }

  /** The fight wants to know what falls out of his pocket: once a day, and not much. Undefined for everybody else. */
  dompet(a: Actor) { if (a !== this.a) return undefined; const d = this.d, day = this.h.state.d.day; if (d.rampok === day) return 0; d.rampok = day; this.isiDompet = true; const [p, q] = DAGANG.dompet; return round(lerp(p, q, this.r.next()) / 1000) * 1000 }
  /** something fell out this time */ private isiDompet = false

  /* ---------------- the market ---------------- */
  /** Which kind of vehicle this is: the model of a car, or the sort of scooter. */
  jenis(r: Ride) { if (r.car) { const k = Object.keys(SPECS).find(k => SPECS[k] === r.car!.m.spec) ?? 'mobil'; return k in DINAS && SPECS[k].like || k } return this.h.rides['of'].get(r)?.sport ?? /belalang/i.test(r.name) ? 'belalang' : 'capung' }
  private data(k: string): Jenis { const j = JENIS[k]; if (j) return j; const s = SPECS[k]; return { sebut: k, harga: s ? round((s.L * s.W * s.H * 2600) / 1000) * 1000 : 27e3, papan: [[k.toUpperCase(), 'yang masih utuh rodanya']] } }
  warna(r: Ride) { return r.car ? '#' + ((r.car.g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString() : this.h.rides['of'].get(r)?.paint ?? '#888888' }
  /** Kinds a day can ask for. */
  private laku() { return Object.keys(SPECS).filter(k => !(k in DINAS) && !/polisi|reksa|ambulan|damkar|patroli/i.test(k)).concat('capung', 'belalang') }
  /** A new day: he forgets a little of what he has too much of, clears the shed and writes the board. At most one kind stays from the last board, and never with the same small line. */
  private hariBaru() {
    const d = this.d, now = this.h.state.d.day, past = max(0, now - d.hari), all = this.laku(); if (past) { for (const k of Object.keys(d.jenuh)) { d.jenuh[k] = max(0, d.jenuh[k] - DAGANG.lupa * past); if (d.jenuh[k] < .05) delete d.jenuh[k] } d.isi = 0; d.dapat = [] }
    if (past || !d.papan.length || d.papan.some(q => !all.includes(q.k))) {
      const lama = d.papan, r = new Rng(now * 977 + 13), motor = (k: string) => k === 'capung' || k === 'belalang'; r.next(); let pick: string[] = []
      for (let n = 0; n < 60; n++) { pick = []; while (pick.length < min(3, all.length)) { const k = r.pick(all); if (!pick.includes(k) && !(pick.length === 2 && pick.every(motor) && motor(k))) pick.push(k) } if (pick.filter(k => lama.some(q => q.k === k)).length < 2) break }
      d.papan = pick.map((k, i) => { const n = this.data(k).papan.length, was = lama.find(q => q.k === k)?.i; let v = r.int(0, n - 1); if (v === was) v = (v + 1) % n; return { k, i: v, w: i === 2 && d.percaya >= 2 ? r.pick(cat(k)) : '' } })
    }
    d.hari = now; while (d.dapat.length < 3) d.dapat.push(0); this.semai = now
    this.pesanan = d.papan.map(({ k, i, w }, n) => { const j = this.data(k), t = j.papan[i % j.papan.length]; return { k, warna: w ? sebutWarna(w) : null, t: { besar: w ? j.papan[0][0] + ' ' + sebutWarna(w).toUpperCase() : t[0], kecil: w ? KHUSUS[now % KHUSUS.length] : t[1], dapat: !!d.dapat[n], khusus: !!w } } }); this.tulis()
  }
  private tulis() { this.pesanan.forEach((p, i) => (p.t.dapat = !!this.d.dapat[i])); this.halaman.papan(this.pesanan.map(p => p.t), this.pesanan.every(p => p.t.dapat) ? 'Lengkap. Hari ini aku tidur nyenyak.' : undefined) }
  /** The line on the board that asks for it. */
  private dicari(r: Ride, k = this.jenis(r)): Pesanan | null { return this.pesanan.find((p, i) => p.k === k && !this.d.dapat[i] && (!p.warna || p.warna === sebutWarna(this.warna(r)))) ?? null }
  /** What a whole one is worth today. */
  pokok(r: Ride) { const k = this.jenis(r), i = this.dicari(r, k), d = this.d; return round((this.data(k).harga * DAGANG.jenuh ** (i ? 0 : d.jenuh[k] ?? 0) * (1 + floor(d.percaya) * DAGANG.percaya) * (!i ? 1 : i.warna ? DAGANG.khusus : DAGANG.dicari)) / 1000) * 1000 }
  /** Everything that is really wrong with it, worst first. */
  cacat(r: Ride): Cacat[] {
    const D = this.h.damage(r), o: Cacat[] = [], [hw, hl] = this.ukuran(r), mob = !!r.car, H = mob ? r.car!.m.spec.H : 1, L = mob ? r.car!.m.lampAt : null, parah = (v: number) => (v > .66 ? 2 : v > .33 ? 1 : 0), P = (v: number) => .05 + .17 * smooth(.08, 1, v)
    const SISI: Record<'front' | 'back' | 'left' | 'right', [[number, number, number], string, [string, string, string]]> = mob
      ? { front: [[.25, hl, .6], 'depan', ['Bemper depannya habis kenalan sama orang.', 'Depannya peyok. Nabrak apa, kenangan?', 'Moncongnya sudah jadi hidung petinju.']], back: [[-.2, -hl, .7], 'belakang', ['Bokongnya lecet dikit.', 'Belakangnya diseruduk. Kambing siapa?', 'Bagasinya tinggal cerita.']], left: [[hw, .2, .75], 'kiri', ['Pintu kiri ada yang nyium.', 'Pintu kiri penyok. Dempul lagi, dempul lagi.', 'Sisi kirinya kayak kerupuk kesiram kuah.']], right: [[-hw, .2, .75], 'kanan', ['Kanan baret. Itu bukan motif, kan?', 'Pintu kanan penyok. Yang nyetir tidur?', 'Sisi kanannya remuk. Kasihan, belum lunas pula.']] }
      : { front: [[0, hl * .8, .55], 'depan', ['Sayap depannya retak.', 'Depannya bengkok. Setangnya minta kiri terus.', 'Garpunya lurus cuma di doa.']], back: [[0, -hl * .8, .6], 'belakang', ['Buntutnya lecet.', 'Belakangnya peyok, joknya masih empuk.', 'Buntutnya tinggal separuh.']], left: [[...PANEL], 'kiri', ['Bodi kiri baret aspal.', 'Kirinya penyok. Rebahan di mana ini?', 'Sisi kirinya sudah jadi parutan.']], right: [[-PANEL[0], PANEL[1], PANEL[2]], 'kanan', ['Bodi kanan baret aspal.', 'Kanannya penyok. Aspalnya menang.', 'Sisi kanannya habis digaruk jalan.']] }
    const lain = this.lain.flatMap(f => f(r)); for (const k of ['front', 'back', 'left', 'right'] as const) if (D[k] > .08) { const [di, n, t] = SISI[k], p = parah(D[k]); o.push({ di, teks: t[lain.some(q => q.catat === `pintu ${n} hilang`) ? 2 : p] /* no word about a door that is not there */, catat: `${['lecet', 'penyok', 'remuk'][p]} ${n}`, potong: P(D[k]), cara: 'ketuk' }) }
    if (L) for (const i of [0, 2]) { // two dead lamps are one joke, not the same one twice
      const q = i ? L.tail : L.head, m = [D.lamps[i], D.lamps[i + 1]], n = i ? 'blk' : 'dpn'; if (m[0] && m[1]) o.push({ di: [0, q.z, q.y], teks: i ? 'Lampu belakangnya pecah dua-duanya. Ngerem pakai firasat.' : 'Lampu depannya mati dua-duanya. Ini mobil apa kelelawar?', catat: `lampu ${n} dua-duanya`, potong: .09, cara: 'lampu' })
      else if (m[0] || m[1]) { const e = m[0] ? 1 : -1, s = m[0] ? 'kiri' : 'kanan'; o.push({ di: [q.x * e, q.z, q.y], teks: i ? `Lampu belakang ${s} pecah. Direm, nggak ada yang percaya.` : `Lampu depan ${s} mati. Kedip satu, dikira genit.`, catat: `lampu ${n} ${s}`, potong: .045, cara: 'lampu' }) }
    } else { if (D.lamps[0] || D.lamps[1]) o.push({ di: [0, .45, .98], teks: 'Lampu depannya mati. Malam-malam pakai doa?', catat: 'lampu depan', potong: .07, cara: 'lampu' }); if (D.lamps[2] || D.lamps[3]) o.push({ di: [0, -.92, .65], teks: 'Lampu belakangnya pecah.', catat: 'lampu belakang', potong: .05, cara: 'lampu' }) }
    if (this.rebah.has(r) && !(D.left > .08 || D.right > .08)) o.push({ di: [...PANEL], teks: 'Bekas rebahan. Tanahnya ikut dijual?', catat: 'habis rebahan', potong: .06, cara: 'lihat' })
    if (D.smoke > .15) o.push({ di: [-hw * .3, hl, H * .55], teks: D.smoke > .6 ? 'Mesinnya ngebul. Ini mobil apa warung sate?' : 'Ada asap tipis. Mesinnya lagi mikir.', catat: 'mesin berasap', potong: .08 + .14 * D.smoke, cara: 'lihat' })
    o.push(...lain); return o.sort((a, b) => b.potong - a.potong)
  }
  /** Half width and half length, metres. */
  private ukuran(r: Ride): [number, number] { return r.car ? [r.car.m.spec.W / 2, r.car.m.spec.L / 2] : [.3, .95] }
  /** A scooter that lies on its side. */
  private tidur(r: Ride) { return !r.car && abs(r.lean) > .5 }
  private maks() { return this.laku().length >= DAGANG.koleksi ? 1 : 2 }

  /* ---------------- every frame ---------------- */
  update(dt: number, now: Now) {
    const H = this.h, P = now.player, Y = this.halaman; this.dt = dt; this.t += dt; this.P.x = P.x; this.P.z = P.z; if (H.state.d.day !== this.semai) this.hariBaru(); const d = hypot(P.x - Y.di.x, P.z - Y.di.z); Y.minat = d < 40 && Y.dalam(P.x, P.z, -2) ? (this.d.percaya >= 2 ? 2 : 1) : 0; if (this.hornT > 0) { this.hornT -= dt; Y.minat = 2 } Y.update(dt, P, H.night()); if (dt <= 0) return
    if (this.a && !this.a.p.g.parent) this.hilang(); if (d > 175) { if (this.a || this.beli || this.stok.length) this.pulang() } else if (!this.a && d < 140 && (!this.sembunyi || this.takTerlihat(Y.dunia(Y.kursi.x, Y.kursi.z)))) this.datang()
    if ((this.cekT -= dt) <= 0) { this.cekT = .5; this.selesaikan(); this.keluarkan() } this.arahku = P.heading; this.kejar(dt); this.dorongSendiri(dt); this.kotak(dt); this.gong(dt); this.lepasPamit(dt, P.speed); if (this.tangan && (P.speed > .6 || this.step !== 'bayar')) this.tangan = ''
    const a = this.a; if (!a) return; if (a.by !== AKU) { if (a.by === 'combat') this.ribut(a); if (a.by !== null || !H.people.take(a, AKU)) return; this.henti() /* on his feet again: straight back to work, before the crowd sweeps him along */ } this.awas(dt)
    if (!this.kerja || this.step === 'santai') this.kerja = this.berikut(dt) ?? this.kerja ?? this.santai()
    a.v = 0; if (this.kerja.next().done) { this.kerja = null; this.step = 'santai' } if (this.tanya) this.kotak(0); this.jawaban()
  }
  /** Wanted, or already in somebody's hands: then he starts nothing. */
  private gawat() { return this.h.heat() > 0 || this.h.ditahan() }
  /** While a fight has him. A gun in his face is worth as much as a slap; and he does not end up inside what he was pushing. */
  private ribut(a: Actor) {
    const H = this.h, f = H.lawan(a), day = H.state.d.day; if (!f) return; if (f.role === 'plead' && f.foe?.me && this.d.marah < day) { this.d.marah = day; this.d.dendam = 1; this.marahan = true; this.d.percaya = max(0, this.d.percaya - 1); this.sapaT = this.t + 6; H.simpan() }
    if (!f.down && H.rides.block(f, .2)) { a.x = f.x; a.z = f.z }
  }
  /** What makes him stop, and what makes him look again. */
  private awas(dt: number) {
    const H = this.h, Y = this.halaman, r = this.nota?.r ?? null, P = this.P, tahan = H.ditahan() && hypot(P.x - this.a!.x, P.z - this.a!.z) < 30
    if (tahan && !this.ditahan) { const q = r ?? this.janji; if (q && q !== this.beli && !this.stok.includes(q)) this.abai.set(q, { why: 'polisi', jauh: false }); if (!this.duduk) this.henti(); this.kerja = this.pura() } this.ditahan = tahan; if (tahan) return
    if (r && !this.beli && this.nota?.sisa === 0) {
      this.luar = Y.dalam(P.x, P.z, -5) ? 0 : this.luar + dt
      if (this.gawat()) { this.batal(r, 'polisi'); this.kerja = this.tolak(r, 'polisi') } else if (!H.rides.all.includes(r) || !Y.dalam(r.x, r.z, .3)) { this.batal(r, 'pergi'); this.kata('pergi') } else if (this.luar > 9) { this.batal(r, 'pergi'); this.kata('ditinggal') }
    } else this.luar = 0
    for (const [q, s] of this.abai) {
      if (!H.rides.all.includes(q) || !Y.dalam(q.x, q.z, -1.5)) { this.abai.delete(q); continue } const dekat = hypot(q.x - P.x, q.z - P.z) < 7 && Y.dalam(P.x, P.z, -.5); if (!dekat && !Y.dalam(P.x, P.z, -2.5) || hypot(q.x - P.x, q.z - P.z) > 12 || !Y.dalam(q.x, q.z, .3)) s.jauh = true
      if (s.why === 'polisi' ? !this.gawat() : s.why === 'marah' || s.why === 'dendam' ? this.d.marah < H.state.d.day : s.why === 'penuh' ? this.d.isi < DAGANG.muat : s.why === 'pergi' && s.jauh && dekat) { this.abai.delete(q); this.buka = { r: q, kata: s.why === 'polisi' ? 'aman' : this.kenal(q) ? 'berubah' : 'ulang' }; if (s.why === 'polisi' && !this.gonggong && (!this.d.gong || this.r.chance(.3))) this.gonggong = { t: 2.6, kata: 'telat', said: false } }
    } this.diTepi(dt)
    // walk up to him, or use the horn: then he hears about the one he had turned down
    const a = this.a!, d = hypot(P.x - a.x, P.z - a.z); if (d > 4) this.dekatku = false; else if (d < 2.3 && !this.dekatku && !H.driving() && this.step === 'santai') { this.dekatku = true; this.tegur() }
  }
  /** It stands still with one half on the road: he waves it in, once. */
  private diTepi(dt: number) {
    const H = this.h, Y = this.halaman, r = H.driving(), q = r && Y.lokal(r.x, r.z); if (!r || !q || q.z > 6) { this.ditegur = null; this.tepiT = 0; return } const [hw, hl] = this.ukuran(r), c = cos(r.heading - Y.di.a), dalam = q.z - abs(c) * hl - abs(sin(r.heading - Y.di.a)) * hw
    if (r === this.ditegur || this.step !== 'santai' || abs(r.speed) > .2 || q.z <= -.3 || dalam > -.4 || abs(q.x) > Y.di.w / 2 - 1 || this.kenapa(r)) { this.tepiT = 0; return } if ((this.tepiT += dt) < 2) return; this.ditegur = r; this.lambaiT = 3.2; this.kata('tepi', { b: abs(c) < .6 ? 'separuhnya' : c > 0 ? 'moncongnya' : 'bokongnya' })
  }
  /** You ask again about one that he leaves alone. Either the reason still stands, and he says so once more, or he has another look. */
  private tegur() { let best: Ride | null = null, top = 16; for (const [r, s] of this.abai) { const d = hypot(r.x - this.P.x, r.z - this.P.z) + (s.why === 'pergi' ? 0 : 6); if (d < top) { top = d; best = r } } if (!best) return false; const why = this.abai.get(best)!.why; this.abai.delete(best); this.buka = { r: best, kata: why === 'pergi' && !this.kenal(best) ? 'ulang' : 'berubah' }; this.diam = .5; this.sapaT = this.t + 20; return true }
  /** Alarm does its job: always at the wrong moment. */
  private gong(dt: number) {
    const g = this.gonggong, H = this.h, D = this.halaman.anjingDi, at = this.halaman.dunia(D.x, D.z); if (!g) return; const t0 = g.t; g.t -= dt; if (this.gawat()) { this.gonggong = null; return } if (g.t > 1.4) return; for (const t of [1.4, 1.02, .4]) if (t0 > t && g.t <= t) { this.halaman.gonggong(); const S = H.snd, k = H.near(at.x, at.z, 40); if (S.c && k > .02) { S['tone'](520, 210, .13, .11 * k, 'sawtooth', 0, 950, 0); S['puff'](1300, .9, .1, .1 * k) } }
    if (g.t < -.7 && !g.said) { g.said = true; this.d.gong++; if (this.a?.by === AKU) this.kata(g.kata) } if (g.t < -1) this.gonggong = null
  }
  /** You go home on foot: nothing of yours stands near, and nothing else that he could look at. */
  private jalanKaki() { const H = this.h, P = this.P, Y = this.halaman; return !H.driving() && hypot(H.mine.x - P.x, H.mine.z - P.z) > 30 && !H.rides.all.some(q => !q.driver && !this.milik(q) && q !== this.hadiah && !this.antre.some(o => o.r === q) && abs(q.x - Y.di.x) < 16 && abs(q.z - Y.di.z) < 16 && Y.dalam(q.x, q.z, .5) && !H.rides.locked(q)) }
  /** You walk off while he is still pushing: he calls it after you, over his shoulder. */
  private lepasPamit(dt: number, v: number) {
    const a = this.a, P = this.P; if (!a || a.by !== AKU) return; if (this.lirik > 0) { this.lirik -= dt; a.p.lookYaw = this.lirik > 0 ? atan2(P.x - a.x, P.z - a.z) : null } if (this.pamit || this.step !== 'dorong' || this.gawat()) return
    const q = this.halaman.lokal(P.x, P.z), d = hypot(P.x - a.x, P.z - a.z); this.pamitT = q.z > -1.2 && q.z < 14 && d < 24 && v > .8 && cos(this.arahku - atan2(P.x - a.x, P.z - a.z)) > .3 ? this.pamitT + dt : 0; if (this.pamitT > .5 && this.jalanKaki()) { this.pamit = true; this.pulangKaki(); this.lirik = 2.4 }
  }
  private pulangKaki() { this.ucap(KATA.pulang[this.d.jual % 2 ? 0 : 1]) }
  private arahku = 0
  /** The next thing to do: what he owes you, what stands about in the yard, the gate, and then whatever you have brought. */
  private berikut(dt: number): Kerja | null {
    const H = this.h, Y = this.halaman, me = H.driving(), P = this.P; if (H.ditahan()) return null; if (this.d.utang > 0 && this.t > this.utangT && this.d.marah < H.state.d.day && Y.dalam(P.x, P.z, -.5) && (!me || !this.milik(me))) return this.lunasi()
    if (this.beli) return this.tuntas(false); if (this.hadiah && H.rides.all.includes(this.hadiah) && Y.belakang(this.hadiah.x, this.hadiah.z) && me !== this.hadiah) return this.antarHadiah(); if (Y.gerbang > .01 && this.t > this.tutupT && !this.ganjal()) return this.tutup()
    const c = this.calon(); if (!c) { this.diam = 0; return null } if ((this.diam += dt) < .7) return null; this.diam = 0; return this.layani(c)
  }
  /** Which vehicle stands here to be looked at: the one you sit in, or the one you came with. One that he would take goes before one that he would only send away. */
  private calon(): Ride | null {
    const H = this.h, me = H.driving(), y = this.halaman, ok = (r: Ride) => !this.abai.has(r) && !this.milik(r) && r !== this.hadiah && !this.antre.some(q => q.r === r); if (hypot(this.P.x - y.di.x, this.P.z - y.di.z) > 26) return null; if (me) return ok(me) && abs(me.speed) < .3 && y.dalam(me.x, me.z, .9) ? me : null
    let best: Ride | null = null, top = 99; for (const r of H.rides.all) { if (abs(r.x - this.P.x) > 14 || abs(r.z - this.P.z) > 14 || r.driver || !ok(r) || !y.dalam(r.x, r.z, .9) || H.rides.locked(r) || abs(r.speed) > .3) continue; const d = hypot(r.x - this.P.x, r.z - this.P.z); if (d > (this.buka?.r === r ? 14 : 9)) continue; const w = d + (this.kenapa(r) ? 50 : 0); if (w < top) { top = w; best = r } } return best
  }
  /** Poses and the small things in his hands. After the people have been drawn. */
  gesture(dt: number) {
    this.gestureLain(dt); const a = this.a; if (!a || a.by !== AKU) return; const p = a.p; if (this.duduk && p.g.visible) { p.g.position.y = this.h.h(a.x, a.z) + seatLift(p.look.height, .48) } strike(p, this.pose, dt, this.poseO); const on = BUKU.has(this.pose), L = p.bones[7], R = p.bones[10]; if (on && this.pad.parent !== L) L.add(this.pad); this.pad.visible = on; if (on && this.pena.parent !== R) R.add(this.pena); this.pena.visible = this.pose === ('catat' as PoseName)
  }
  private act(n: string, o: { target?: THREE.Vector3 | null; mirror?: boolean; speed?: number } = {}) { this.pose = n as PoseName | ''; this.poseO = o }
  private kata(k: Sebab, o: Record<string, string> = {}, a = this.a) { if (a) this.h.bus.emit({ t: 'shout', who: a, text: isi(this.r.pick(KATA[k]), o) }) }
  private ucap(text: string) { if (this.a) this.h.bus.emit({ t: 'shout', who: this.a, text }) }
  private bunyi(n: Bang, k: number, at: XZ) { this.h.snd.knock(n, k * this.h.near(at.x, at.z, 34)) }

  /* ---------------- coming and going ---------------- */
  /** Nobody can see that place right now. */
  private takTerlihat(q: XZ) { return this.h.hid(q.x, q.z) || hypot(q.x - this.P.x, q.z - this.P.z) > 85 }
  private datang() { const k = this.halaman.kursi, q = this.halaman.dunia(k.x, k.z), a = this.h.people.add(this.look, { ...q, a: this.halaman.di.a + k.a }); if (!this.h.people.take(a, AKU)) { this.h.people.remove(a); return } (a as unknown as { kept: boolean }).kept = true /* mine, also when somebody else has him for a while */; a.brave = .75; (a.p as unknown as { gear: boolean }).gear = false /* the toolbox stays at home: he needs both hands */; this.a = a; this.duduk = true; a.p.sit = 1; this.kerja = null; this.step = 'santai'; this.sembunyi = false }
  /** You are far away: he goes home, and what he has bought is out of the way. */
  private pulang() { this.henti(); const a = this.a; this.a = null; if (a) this.h.people.remove(a); this.bereskan() }
  /** Taken out of the picture by somebody else. He comes back when nobody looks. */
  private hilang() { this.henti(); this.a = null; this.sembunyi = true }
  /** Everything that is his leaves the yard at once: only when nobody can see it. */
  private bereskan() { for (const r of [...(this.beli ? [this.beli] : []), ...this.stok]) this.lepas(r); this.beli = null; this.stok.length = 0; this.halaman.gerbang = 0 }
  /** Whatever he was doing ends here, and everything stays where it is. What he has bought is still his, what he owes you he still owes you. */
  private henti() {
    this.tutupTanya(); const n = this.nota, r = this.angkutan; if (n && n.sisa > 0) { this.d.utang += n.sisa; n.sisa = 0 } this.nota = null; this.kerja = null; this.step = 'santai'; this.act(''); this.duduk = this.buru = this.digerbang = false; this.janji = this.angkutan = null; this.tangan = ''; if (r) this.taruh(r); if (this.a) { this.a.p.sit = 0; this.a.p.lookYaw = null; strike(this.a.p, '', 0) } this.pad.visible = this.pena.visible = false; this.box.classList.remove('on')
  }
  /** Put down where it is, on its own wheels. */
  private taruh(r: Ride) { const R = this.h.rides, m = R['of'].get(r); r.speed = 0; if (m) m.st = 0; if (m && R['lent'].has(m)) R.regain(r, { x: r.x, z: r.z, heading: r.heading, speed: 0, vx: 0, vz: 0, om: 0, lean: r.car ? 0 : r.lean, wob: 0, lying: false, still: !!r.car || abs(r.lean + .1) < .02 /* else it still tips onto its stand by itself; in one jump it would be a kick */ }) }
  private batal(r: Ride, why: Sebab) { this.abai.set(r, { why, jauh: false }); this.henti(); this.sapaT = this.t + 45; this.dekatku = true /* you stand next to him, that is no new question */ }
  private dipukul() { this.kata('kena'); this.d.marah = this.h.state.d.day; this.d.dendam = 0; this.marahan = true; this.d.percaya = max(0, this.d.percaya - 1); this.sapaT = this.t + 6; this.h.simpan() }

  /* ---------------- the small steps his work is made of ---------------- */
  private *tunggu(s: number): Kerja { for (let t = 0; t < s; t += this.dt) yield }
  private *hadap(x: number, z: number, s = .5): Kerja { const a = this.a!; for (let t = 0; t < s; t += this.dt) { const e = wrap(atan2(x - a.x, z - a.z) - a.p.heading); a.p.heading += e * min(1, this.dt * 9); if (abs(e) < .04) return; yield } }
  private toleh(x: number, z: number, k = 5) { const a = this.a!; a.p.heading += wrap(atan2(x - a.x, z - a.z) - a.p.heading) * min(1, this.dt * k) }
  /** Walks there, round whatever is in the way. False when it took too long. */
  private *ke(x: number, z: number, v = 1.35, near = .1): Generator<void, boolean, void> { const a = this.a!; this.berdiri(); let left = hypot(x - a.x, z - a.z) / v * 1.9 + 2.2, x0 = a.x, z0 = a.z, t = 0; while ((left -= this.dt) > 0) { if (this.langkah(a, x, z, v) < near) return true; if ((t += this.dt) > 1.3) { if (hypot(a.x - x0, a.z - z0) < .2) break /* no way through: no walking on the spot */; t = 0; x0 = a.x; z0 = a.z } yield } a.v = 0; return hypot(x - a.x, z - a.z) < .6 }
  /** The same, but round the fence too: 0 outside, 1 in front of the gate, 2 behind it. */
  private *lewat(x: number, z: number, v = 1.35, near = .1): Generator<void, boolean, void> {
    const a = this.a!, Y = this.halaman, W = Y.di.w / 2, zona = (p: XZ) => { const q = Y.lokal(p.x, p.z); return abs(q.x) > W || q.z < -Y.di.d || q.z > .1 ? 0 : q.z < -Y.G ? 2 : 1 }, to = zona({ x, z }), titik = (X: number, Z: number) => { const q = Y.dunia(X, Z); return this.ke(q.x, q.z, v, .3) }; let di = zona(a); this.berdiri()
    if (!di && to) { const q = Y.lokal(a.x, a.z), e = Math.sign(q.x) || 1; if (q.z < .2) { if (abs(q.x) < W + .8) yield* titik(e * (W + 1.3), -Y.di.d - 1.2); yield* titik(e * (W + 1.3), 1) } yield* titik(clamp(q.x, -4.2, 4.2), .9); yield* titik(clamp(q.x, -4.2, 4.2), -1); di = zona(a) }
    if (di + to === 3) { const e = di === 2 ? 1 : -1; yield* titik(Y.gx, -Y.G - .95 * e); yield* titik(Y.gx, -Y.G + .95 * e) } return yield* this.ke(x, z, v, near)
  }
  private berdiri() { const a = this.a!; if (this.duduk) { this.duduk = false; a.p.sit = 0; a.p.reset?.() } }
  /** One step, with walls, people and vehicles in the way. */
  private langkah(a: Actor, x: number, z: number, v: number) {
    const L = hypot(x - a.x, z - a.z), dt = this.dt; if (L < .04) { a.v = 0; return L } const g = this.arah(a, x, z), to = atan2(g.x - a.x, g.z - a.z) + this.putar; a.p.heading += wrap(to - a.p.heading) * min(1, dt * 8); const s = g === LURUS ? min(v, L * 3.2 + .1) : v, x0 = a.x, z0 = a.z; PT.x = a.x + sin(to) * s * dt; PT.z = a.z + cos(to) * s * dt; this.h.collide(PT, .23); this.h.rides.block(PT, .2); { const e = hypot(PT.x - this.P.x, PT.z - this.P.z); if (e < .46 && !this.h.driving() && e > .01) { PT.x += ((PT.x - this.P.x) / e) * (.46 - e); PT.z += ((PT.z - this.P.z) / e) * (.46 - e) } } a.x = PT.x; a.z = PT.z; const w = hypot(a.x - x0, a.z - z0) / dt; a.v = w
    if (this.putar) { if ((this.slow -= dt) < 0) this.putar = this.slow = 0 } else { this.slow = w < s * .35 ? this.slow + dt : max(0, this.slow - dt); if (this.slow > .35) { this.putar = this.r.chance(.5) ? 1.2 : -1.2; this.slow = .8 } } return L
  }
  /** Where to put the next step when a vehicle stands between here and there: the corner that makes the shortest way round. */
  private arah(a: XZ, x: number, z: number): XZ {
    LURUS.x = x; LURUS.z = z; for (const r of this.h.rides.all) {
      if (abs(r.x - a.x) > 8 || abs(r.z - a.z) > 8) continue; const [hw, hl] = this.ukuran(r), s = sin(r.heading), c = cos(r.heading), ke = (X: number, Z: number): [number, number] => [(X - r.x) * c - (Z - r.z) * s, (X - r.x) * s + (Z - r.z) * c], A = ke(a.x, a.z), T = ke(x, z), w = hw + .16, l = hl + .16, kena = (p: [number, number], q: [number, number]) => { let t0 = 0, t1 = 1; for (const [o, d, m] of [[p[0], q[0] - p[0], w], [p[1], q[1] - p[1], l]]) { if (abs(d) < 1e-6) { if (abs(o) > m) return false; continue } const u = (-m - o) / d, v = (m - o) / d; t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v)) } return t0 < t1 }
      if (!kena(A, T)) continue; const K = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([e, f]) => [e * (hw + .46), f * (hl + .46)] as [number, number]), len = (p: [number, number], q: [number, number]) => hypot(p[0] - q[0], p[1] - q[1]); let best = -1, top = 1e9
      for (let i = 0; i < 4; i++) { if (len(A, K[i]) < .12 || kena(A, K[i])) continue; for (const e of [1, 3]) { let j = i, d = len(A, K[i]); for (let n = 0; n < 3 && kena(K[j], T); n++) { const q = (j + e) % 4; d += len(K[j], K[q]); j = q } d += len(K[j], T); if (d < top) { top = d; best = i } } } if (best < 0) continue; const [X, Z] = K[best]; return { x: r.x + X * c + Z * s, z: r.z - X * s + Z * c }
    } return LURUS
  }
  /** From the frame of a vehicle into the world. */
  private pada(r: Ride, kiri: number, depan: number): XZ { const s = sin(r.heading), c = cos(r.heading); return { x: r.x + c * kiri + s * depan, z: r.z - s * kiri + c * depan } }

  /* ---------------- idle ---------------- */
  private *santai(): Kerja {
    this.step = 'santai'; const a = this.a!, Y = this.halaman, k = Y.kursi, q = Y.dunia(k.x, k.z), depan = Y.dunia(k.x + sin(k.a) * .55, k.z + cos(k.a) * .55), A = Y.di.a + k.a, P = this.P, H = this.h; this.act(''); a.p.lookYaw = null
    if (!this.duduk) {
      if (this.marahan) { this.marahan = false; this.kata(this.d.dendam ? (this.isiDompet ? 'rampok' : 'todong') : this.d.utang > 0 ? 'sisa' : 'marah'); this.isiDompet = false }
      while (!(yield* this.lewat(depan.x, depan.z, 1.3, .16))) { if (this.takTerlihat(a) && this.takTerlihat(depan)) { a.x = depan.x; a.z = depan.z; break } yield } // never a jump that somebody could see
      a.v = 0; for (let t = 0; t < .7; t += this.dt) { a.p.heading += wrap(A - a.p.heading) * min(1, this.dt * 7); yield } a.x = q.x; a.z = q.z; this.duduk = true; a.p.sit = 1
    }
    const gerbang = Y.dunia(Y.gx, -Y.G + 2.6), papan = Y.dunia(7.25, -1.55), G = v3(gerbang.x, H.h(gerbang.x, gerbang.z) + .9, gerbang.z), B = v3(papan.x, H.h(papan.x, papan.z) + 1.7, papan.z); let tunjuk = 0
    for (;;) {
      a.v = 0; a.x = q.x; a.z = q.z; a.p.heading = A; const d = hypot(P.x - a.x, P.z - a.z), on = Y.dalam(P.x, P.z); a.p.lookYaw = d < 16 ? atan2(P.x - a.x, P.z - a.z) : null; tunjuk -= this.dt
      if (d < 12.5 && on && !this.diam && !H.driving() && this.t > this.sapaT) {
        this.sapaT = this.t + 26; const s = [...this.abai.values()]; if (this.gawat()) this.kata('polisi'); else if (this.d.marah >= H.state.d.day) this.kata(this.d.dendam ? 'dendam' : 'marah'); else if (this.d.marah && this.d.marah === H.state.d.day - 1) { this.d.marah = 0; this.kata(this.d.dendam ? 'maafRampok' : 'maaf') } else if (s.length) { this.sapaT = this.t + 60; if (s.some(e => e.why === 'pergi')) this.kata('batalKaki') }
        else if (!this.d.jual) { this.kata('baru'); tunjuk = 4.4 } else if (this.kabar < H.state.d.day && this.d.terjual.some(q => q.hari < H.state.d.day)) this.ucap(this.berita()); else if (this.r.chance(.45)) this.ucap(this.ingat()); else this.kata('sapa')
      }
      if (this.lambaiT > 0) { this.lambaiT -= this.dt; this.act('lambai') } else if (tunjuk > 0) this.act('point', { target: tunjuk > 2.3 ? G : B }); else this.act(d < 11 ? '' : this.t % 46 < 24 ? 'phone' : ''); yield
    }
  }
  /** They are taking you away from his own yard, and he has never seen you before. */
  private *pura(): Kerja {
    const a = this.a!, H = this.h, P = this.P; this.step = 'pura'; this.act(''); a.v = 0; a.p.lookYaw = null; const out = H.state.out; let said = hypot(P.x - a.x, P.z - a.z) > 16
    for (let t = 0; H.ditahan() || t < 1.5; t += this.dt) { a.v = 0; if (!this.duduk) this.toleh(a.x * 2 - P.x, a.z * 2 - P.z, 4); if (t > .5) this.act('phone'); if (!said && t > 1.3) { said = true; this.kata(out ? 'pingsan' : 'nggakKenal') } yield } this.act('')
  }
  /** News of the last one, once a day. */
  private berita() { this.kabar = this.h.state.d.day; const s = this.d.terjual.filter(q => q.hari < this.kabar).pop()!, n = besar(this.data(s.k).sebut), w = sebutWarna(s.baru); return this.r.chance(.5) ? `${n} yang kemarin sudah laku. Yang beli tetangganya yang punya.` : `${n} yang kemarin sekarang ${w}. ${BARU[w] ?? 'Ibunya sendiri pun nggak kenal.'}` }
  /** What he has to say when you only drop by. */
  private ingat() { const d = this.d, n = DAGANG.koleksi - d.koleksi.length, k = Object.entries(d.jenuh).sort((a, b) => b[1] - a[1])[0]; return n > 0 && this.r.chance(.5) ? `Bukuku baru ${angka(d.koleksi.length) || 'nol'} jenis. Kurang ${angka(n)}, ada bonusnya.` : k && k[1] > .8 ? `${besar(this.data(k[0]).sebut)} jangan dulu. Masih numpuk.` : d.percaya >= 3 ? 'Langganan masuk. Alarm, berdiri! ...Ya sudah, tidur lagi.' : 'Lihat papan dulu, Mas. Itu yang lagi dicari orang.' }

  /* ---------------- business ---------------- */
  private kenapa(r: Ride): Sebab | null {
    const H = this.h, n = r.name; if (this.gawat()) return 'polisi'; if (this.d.marah >= H.state.d.day) return this.d.dendam ? 'dendam' : 'marah'; if (r.dinas === 'ambulans' || /ambulan/i.test(n)) return 'ambulan'; if (r.dinas === 'damkar' || /damkar|pemadam/i.test(n)) return 'damkar'; if ((r.dinas && !BIASA.has(r.dinas)) || H.jaga(r) || /reksa|polisi|patroli/i.test(n) || (r.car && ((r.car.g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).map)) return 'dinas'; if (r === this.hadiah) return 'hadiah'; if (r === H.mine) return 'sendiri'; if (H.titipan(r) || r.owner === 'player') return 'titipan'; if (this.kenal(r)?.harga === 0) return 'usir'; return this.d.isi >= DAGANG.muat ? 'penuh' : null
  }
  private kenal(r: Ride) { const q = this.ingatan.get(r); return q?.hari === this.h.state.d.day ? q : undefined }
  /** Can he stand there, and get there: `arah` walks round a frame that is a bit bigger than the vehicle, so a place inside of it is never reached. */
  private boleh(x: number, z: number) { const q = this.halaman.lokal(x, z); if (abs(q.x) > this.halaman.di.w / 2 - .5 || q.z < -this.halaman.G + .4 || q.z > .5) return false; for (const r of this.h.rides.all) if (abs(r.x - x) < 4 && abs(r.z - z) < 4 && this.dekatBadan(r, x, z, .2)) return false; PT.x = x; PT.z = z; this.h.collide(PT, .24); this.h.rides.block(PT, .22); return hypot(PT.x - x, PT.z - z) < .04 }
  /** Inside its outline, made wider by `ruang`. */
  private dekatBadan(r: Ride, x: number, z: number, ruang: number) { const [hw, hl] = this.ukuran(r), s = sin(r.heading), c = cos(r.heading), dx = x - r.x, dz = z - r.z; return abs(dx * c - dz * s) < hw + ruang && abs(dx * s + dz * c) < hl + ruang }
  /** A piece of work on a vehicle that has to stand still for it. When you park it a little better he steps back, waits, and begins that piece again. */
  private *tenang<T>(r: Ride, kerja: () => Generator<void, T, void>): Generator<void, T, void> {
    for (;;) { const K = kerja(), x = r.x, z = r.z, h = r.heading; for (;;) { const n = K.next(); if (n.done) return n.value; yield; if (hypot(r.x - x, r.z - z) > .2 || abs(wrap(r.heading - h)) > .12) break } yield* this.mundur(r) }
  }
  /** Out of its way, until it has stood still for a second. */
  private *mundur(r: Ride): Kerja {
    const a = this.a!, H = this.h, was = this.step; this.tutupTanya(); this.step = 'mundur'; this.act(''); if (H.driving() === r) this.kata('parkir'); let x = r.x, z = r.z
    for (let diam = 0; diam < 1;) {
      diam = hypot(r.x - x, r.z - z) < .12 * this.dt + 1e-4 && abs(r.speed) < .15 ? diam + this.dt : 0; x = r.x; z = r.z; const [hw, hl] = this.ukuran(r)
      if (this.dekatBadan(r, a.x, a.z, r.car ? 1.2 : .8)) { const s = sin(r.heading), c = cos(r.heading), X = (a.x - x) * c - (a.z - z) * s, Z = clamp((a.x - x) * s + (a.z - z) * c, -hl, hl), e = X < 0 ? -1 : 1, q = [e, -e].map(k => this.pada(r, k * (hw + 1.7), Z)).find(q => this.boleh(q.x, q.z)) ?? this.tepi(this.pada(r, e * (hw + 1.7), Z)); this.langkah(a, q.x, q.z, 2.4) } else { a.v = 0; this.toleh(this.P.x, this.P.z) } yield
    } this.step = was
  }
  /** Told no: he hurries over to where you can see him, and sends you off from there. */
  private *tolak(r: Ride, no: Sebab): Kerja {
    this.step = 'tolak'; this.abai.set(r, { why: no, jauh: false }); this.berdiri(); const H = this.h, a = this.a!, P = this.P, v = H.pandang(), jauh = H.driving() === r && r.car ? 5.2 : 3.3, sembunyi = no === 'dinas', kabur = no === 'polisi', gerak = sembunyi ? 'tutupMuka' : kabur ? 'handsUp' : 'halau'; let G: XZ | null = null, top = 1e9
    for (const R of [jauh, jauh + 1.2, jauh - .8]) for (const t of [-.3, .3, -.5, .5, -.12, .12, -.7, .7]) { const x = P.x + sin(v + t) * R, z = P.z + cos(v + t) * R; if (!this.boleh(x, z)) continue; const w = hypot(x - a.x, z - a.z) + abs(t) * 2 + abs(R - jauh); if (w < top) { top = w; G = { x, z } } }
    const lihat = () => abs(wrap(atan2(a.x - P.x, a.z - P.z) - H.pandang())) < .62; let said = false; const cepat = sembunyi || kabur; if (cepat) this.act(gerak)
    if (G) for (let t = 0; t < 5 && hypot(G.x - a.x, G.z - a.z) > .3; t += this.dt) { if (!said && (lihat() || t > 1.6)) { said = true; this.kata(no) } this.langkah(a, G.x, G.z, cepat ? 3.1 : 2.3); yield }
    a.v = 0; if (!said) this.kata(no); yield* this.hadap(P.x, P.z, .4); this.act(gerak); for (let t = 0; t < 2.6; t += this.dt) { this.toleh(P.x, P.z); if (t > 1.5 && kabur) this.act('halau'); if (t > 1.7 && !cepat) this.act('geleng'); yield } this.act(''); this.dekatku = true
  }
  /** From the first look to the shut gate. */
  private *layani(r: Ride): Kerja {
    const a = this.a!, H = this.h, [hw, hl] = this.ukuran(r), buka = this.buka?.r === r ? this.buka.kata : null, no = this.kenapa(r); this.buka = null; if (no) { yield* this.tolak(r, no); return } this.step = 'datang'; this.act(''); a.p.lookYaw = null
    // up to the corner that is nearest, never through the vehicle
    const sudut = () => { const q = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([e, f]) => this.pada(r, e * (hw + .75), f * (hl + .5))).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))[0]; return this.ke(q.x, q.z, 1.5, .25) }, k = this.jenis(r), j = this.data(k), i = this.dicari(r, k), pokok = this.pokok(r), n: Nota = (this.nota = { r, k, judul: `${j.sebut} ${sebutWarna(this.warna(r))}`, pokok, harga: pokok, pesan: i, sisa: 0 }), jenuh = !i && (this.d.jenuh[k] ?? 0) > .6, tidur = this.tidur(r)
    if (tidur) { this.kata('tidur'); yield* this.tegakkan(r) } let all = this.cacat(r); const berapa = () => round(all.reduce((t, c) => t + c.potong, 0) * 100), dulu = this.kenal(r), sama = dulu?.pokok === pokok && dulu.cacat === berapa()
    if (sama) { n.harga = dulu.harga; this.kata(buka ?? 'berubah'); this.kertas(n, [{ t: 'yang tadi', v: 0 }]) } else {
    if (!tidur) { if (buka && buka !== 'berubah') this.kata(buka); else if (r.g.userData.penadah) this.kata('balik'); else if (i) this.kata('dicari'); else if (jenuh) this.kata('lagi', { n: j.sebut }); else this.kata('lihat') } yield* this.tenang(r, sudut); yield* this.hadap(r.x, r.z); if (this.tidur(r)) { this.kata('tidur'); yield* this.tegakkan(r) } all = this.cacat(r); this.act('catat'); this.kertas(n, []); yield* this.tunggu(1.1)
    if (i) this.baris(n, i.warna ? 'pesanan khusus' : 'ada di papan', 0); else if (jenuh) this.baris(n, 'pasar kenyang', 0)

    /* round it on his own feet, with a stop at everything that is really wrong. The horn sends him straight to the sum */
    this.step = 'taksir'; let sisa = pokok; const beres = new Set<string>(), kurang = (q: number, t: string) => { q = max(0, floor((min(q, sisa - pokok * DAGANG.dasar) + 1) / 500) * 500); sisa -= q; n.harga = sisa; this.baris(n, t, -q) }, potong = (c: Cacat) => { beres.add(c.catat); kurang(round((c.potong * pokok) / 500) * 500, c.catat) }
    this.sudah.clear(); this.buru = false; yield* this.tenang(r, () => this.taksir(r, all, beres, potong)); const buru = this.buru; this.buru = false; a.v = 0
    if (buru) { this.act('catat'); this.kata('buru'); kurang(DAGANG.buru, 'buru-buru'); yield* this.tunggu(1.2) } if (this.tidur(r)) { this.kata('tidur'); yield* this.tegakkan(r) }
    all = this.cacat(r) /* also what has happened to it while he looked */; const rest = all.filter(c => !beres.has(c.catat))
    if (rest.length) { this.act('catat'); if (!buru) this.ucap('Sisanya nggak usah tak sebut. Kasihan.'); for (const c of rest) { potong(c); yield* this.tunggu(.3) } yield* this.tunggu(.6) } if (!all.length && !buru) { this.kata('mulus'); this.baris(n, 'mulus', 0); yield* this.tunggu(1.6) }
    if (!buru && !dulu) { let c = this.temuan.get(r); if (c === undefined) this.temuan.set(r, (c = this.r.chance(DAGANG.temuan) ? this.r.pick(TEMUAN[r.car ? 'mobil' : 'motor']) : null)); if (c) { const [teks, catat] = c; yield* this.tenang(r, () => this.intipDalam(r)); this.ucap(teks); this.act('catat'); yield* this.tunggu(.5); this.baris(n, catat, 0); yield* this.tunggu(1.5) } }
    if (dulu?.ditawar) { const q = round((n.harga * (dulu.kali - 1)) / 1000) * 1000; n.harga += q; if (q) this.baris(n, q < 0 ? 'masih tersinggung' : 'sudah ditawar', q) } }

    /* the price: he tells it to your face, through the window if you stayed in. Whether there is room in it is settled now, and his hands give it away */
    this.step = 'tawar'; this.act('bawaCatatan'); let nawar = !dulu?.ditawar, kali = dulu?.kali ?? 1; const longgar = dulu?.longgar ?? this.r.next() < clamp(.5 + this.d.percaya * .06 + (i ? .1 : 0) - all.length * .04, .2, .85), isyarat = dulu?.isyarat ?? this.r.chance(DAGANG.isyarat), awal = n.harga, catat = (harga = n.harga) => this.ingatan.set(r, { hari: H.state.d.day, pokok, cacat: berapa(), harga, ditawar: !nawar, kali, longgar, isyarat }); catat()
    for (;;) {
      const teks = isi(nawar || n.harga === awal ? (nawar ? this.r.pick(KATA.harga) : KATA.harga[0]) : KATA.akhir[0], { h: ribu(n.harga) }), gerak = nawar && isyarat ? (longgar ? 'garuk' : 'tutupBuku') : 'catat', pilih = nawar ? ['Setuju', 'Tambah dikit, Cak', 'Nggak jadi'] : ['Setuju', 'Nggak jadi'], h = yield* this.tenang(r, () => this.sebutHarga(teks, pilih, gerak))
      if (h === '0') break; if (h === '') { this.batal(r, 'pergi'); this.kata('ditinggal'); return } if (nawar ? h === '2' : h === '1') { const di = H.driving() === r; this.batal(r, 'pergi'); this.kata(di ? 'batalNaik' : 'batalKaki'); return }
      nawar = false; const ya = longgar, marah = !ya && !this.r.chance(DAGANG.sabar), q = ya ? max(1000, round((n.harga * lerp(DAGANG.naik[0], DAGANG.naik[1], this.r.next())) / 1000) * 1000) : -round((n.harga * DAGANG.turun) / 1000) * 1000; kali = marah ? 1 : (n.harga + q) / n.harga; catat(marah ? 0 : n.harga + q) // written down before he answers: driving off does not undo it
      // the first times he gives away himself what his hands had said
      const d = this.d, tahu = isyarat && (ya ? d.tahuGaruk < 2 : d.tahuTutup < 2); if (tahu) { if (ya) d.tahuGaruk++; else d.tahuTutup++ }
      this.act('geleng'); yield* this.tunggu(1.1); if (marah) { this.kata(tahu ? 'usirTahu' : 'usir'); this.d.percaya = max(0, this.d.percaya - .5); this.act('shout'); yield* this.tunggu(1.8); this.batal(r, 'usir'); return }
      n.harga += q; this.baris(n, ya ? 'ditawar' : 'tersinggung', q); this.kata(ya ? (tahu ? 'naikTahu' : 'naik') : tahu ? 'turunTahu' : 'turun', { h: ribu(n.harga) }); this.act('catat'); yield* this.tunggu(tahu ? 2.3 : 1.5)
    }

    /* agreed. Sold it is only once you are out of it and nobody is climbing in any more */
    this.janji = r; this.act('bawaCatatan'); yield* this.turunDulu(r); if (!H.rides.all.includes(r)) { this.henti(); return }
    this.jadi(n); yield* this.bayar(n); this.nota = null; this.box.classList.remove('on'); yield* this.tuntas(true)
  }
  /** Tells you the price to your face. '' when you stay away. */
  private *sebutHarga(teks: string, pilih: string[], gerak: string): Generator<void, string, void> { this.act('bawaCatatan'); if (!(yield* this.temui())) return ''; this.act(gerak); return yield* this.tanyakan(teks, pilih) }
  /** Round it, for everything that he has not seen yet. */
  private *taksir(r: Ride, all: Cacat[], beres: Set<string>, potong: (c: Cacat) => void): Kerja { const D = all.filter(c => !beres.has(c.catat)).slice(0, max(0, 7 - beres.size)); if (all.length ? !D.length : this.sudah.size > (r.car ? 1 : 0)) return; const K = this.putari(r, D, !all.length, potong); while (!this.buru && !K.next().done) yield }
  /** Nose against the window, or a look under the saddle. */
  private *intipDalam(r: Ride): Kerja { const a = this.a!, w = this.ukuran(r)[0], X = r.car ? w + .5 : .62, Z = r.car ? .1 : -.3, q = [1, -1].map(e => this.pada(r, e * X, Z)).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z)).find((q, i) => i || this.boleh(q.x, q.z))!, e = this.pada(r, 0, Z); this.act('bawaCatatan'); yield* this.ke(q.x, q.z, 1.45, .14); yield* this.hadap(e.x, e.z, .6); this.act('intip', { target: null }); yield* this.tunggu(1.5) }
  /** Until you are out of it. He steps aside, or you would land on his toes. */
  private *turunDulu(r: Ride): Kerja {
    const H = this.h, a = this.a!; let t = 0; for (; H.naik(r) || H.driving() === r; t -= this.dt) { if (H.driving() === r && t <= 0) { this.kata('turunDulu'); t = 14 } const e = r.car ? -1 : 1, w = this.ukuran(r)[0], q = this.tepi(this.pada(r, e * (w + 1.15), 1.25)); if (hypot(q.x - a.x, q.z - a.z) > .15) this.langkah(a, q.x, q.z, 1.5); else this.toleh(this.P.x, this.P.z); yield }
  }
  /** Bookkeeping of a sale. */
  private jadi(n: Nota) {
    const r = n.r!, d = this.d, H = this.h, lama = this.warna(r), pal = cat(n.k), hex = pal.filter(c => sebutWarna(c) !== sebutWarna(lama)), id = `${n.k}:${sebutWarna(lama)}`; this.beli = r; this.janji = null; this.pamit = false; n.sisa = n.harga; d.jual++; d.isi++; d.jenuh[n.k] = (d.jenuh[n.k] ?? 0) + 1; const before = floor(d.percaya); d.percaya = min(5, d.percaya + (n.pesan ? .5 : .34)); const i = n.pesan ? this.pesanan.indexOf(n.pesan) : -1; if (i >= 0) { d.dapat[i] = 1; this.tulis() }
    d.terjual.push({ k: n.k, lama, baru: this.r.pick(hex.length ? hex : pal), hari: H.state.d.day, muncul: 0, rupa: this.korban.get(r) ?? null }); if (d.terjual.length > 24) d.terjual.splice(0, d.terjual.length - 24)
    if (!d.koleksi.includes(id) && d.koleksi.filter(q => q.startsWith(n.k + ':')).length < this.maks()) { d.koleksi.push(id); if (d.koleksi.length <= DAGANG.koleksi) H.note(`Buku ${NAMA}: ${d.koleksi.length} dari ${DAGANG.koleksi} jenis`) } else if (floor(d.percaya) > before) H.note(`${NAMA} makin percaya. Harganya naik dikit.`); H.simpan()
  }
  /** Close enough to put money into your hand, and you are not sitting in what he has just bought. */
  private dekat() { const me = this.h.driving(), a = this.a!; if (me) { if (this.milik(me)) return false; const q = this.jendelamu(me); return hypot(q.x - a.x, q.z - a.z) < .5 && abs(me.speed) < .4 } const d = hypot(this.P.x - a.x, this.P.z - a.z); return d < 1.9 && d > .5 }
  /** Are you there? If not he comes along, waits a while, and in the end he keeps the money for you. */
  private *kamu(n: Nota, dulu = false): Generator<void, boolean, void> { if (!dulu && this.dekat()) return true; this.act(''); if (yield* this.temui(24)) return true; this.d.utang += n.sisa; n.sisa = 0; this.utangT = this.t + 12; this.kata('simpan'); this.h.simpan(); yield* this.tunggu(1.2); return false }
  /** Counts it out loud and puts it into your hand, note by note, only while you stand there. When you do not come he keeps it for you. */
  private *bayar(n: Nota): Kerja {
    const H = this.h, a = this.a!; this.step = 'bayar'; if (!(yield* this.kamu(n, true))) return; this.act('count'); const lembar = this.lembar(n.sisa); let jumlah = 0; for (let i = 0; i < lembar.length; i++) { for (let t = 0; t < .52; t += this.dt) { this.toleh(this.P.x, this.P.z, 3); yield } if (!(yield* this.kamu(n))) return; this.act('count'); jumlah += lembar[i]; if (H.snd.c) H.snd['puff'](3400, .9, .07, .05 * H.near(a.x, a.z, 20)); this.ucap(i === lembar.length - 1 ? `${besar(ribu(jumlah))}.` : `${besar(angka(jumlah / 1000))}...`) }
    for (const l of lembar) { if (this.pose !== 'payCash' || !this.dekat()) { if (!(yield* this.kamu(n))) return; this.act(''); yield; this.act('payCash'); if (!H.driving()) this.tangan = 'terima' as PoseName; yield* this.tunggu(1.35); if (!(yield* this.kamu(n))) return } const q = min(n.sisa, l); n.sisa -= q; H.state.earn(q, 'penadah'); yield* this.tunggu(.16) }
    this.kata('pas'); H.simpan(); yield* this.tunggu(1.3); this.tangan = ''; this.act('')
  }
  /** Money from before: you had walked off, or his cheek still hurt. */
  private *lunasi(): Kerja { this.step = 'bayar'; const n: Nota = { r: null, k: '', judul: 'sisa uangmu', pokok: 0, harga: this.d.utang, pesan: null, sisa: this.d.utang }; this.d.utang = 0; this.nota = n; this.kata('lunas'); this.kertas(n, []); yield* this.bayar(n); this.nota = null; this.box.classList.remove('on') }
  /** Behind the fence with it, and the gate shut. `baru`: straight after the deal, otherwise something came in between. */
  private *tuntas(baru: boolean): Kerja {
    const r = this.beli!, Y = this.halaman, H = this.h, a = this.a!; this.step = 'dorong'; this.act(''); this.kata(baru ? 'dorong' : 'lanjut'); this.selesaikan(true); if (this.tidur(r)) yield* this.tegakkan(r); yield* this.pintu(1); yield* this.dorong(r); this.beli = null; if (H.rides.all.includes(r)) this.stok.push(r); yield* this.tutup()
    if (Y.gerbang < .01 && this.d.gong && !this.gonggong && this.r.chance(.1)) this.gonggong = { t: 1.6, kata: 'telatPintu', said: false }
    if (!this.pamit && Y.gerbang < .01 && hypot(this.P.x - a.x, this.P.z - a.z) < 18 && this.jalanKaki()) { this.pamit = true; this.pulangKaki(); for (let t = 0; t < 2.4; t += this.dt) { this.toleh(this.P.x, this.P.z); yield } }
    if (this.d.koleksi.length >= DAGANG.koleksi && !this.d.hadiah) yield* this.beriHadiah()
  }
  /** A scooter that lies there: he bends down and stands it up. */
  private *tegakkan(r: Ride): Kerja {
    const H = this.h, R = H.rides, a = this.a!, e = -Math.sign(r.lean) || 1, q = this.pada(r, e * 1.12, -.1); yield* this.lewat(q.x, q.z, 1.6, .16); yield* this.hadap(r.x, r.z, .5); if (!this.tidur(r) || H.driving() === r || H.held(r)) return; this.rebah.add(r); R.lend(r); this.angkutan = r; const m = R['of'].get(r)!, l0 = r.lean, p = this.pada(r, e * .66, -.1); this.act('angkat'); yield* this.tunggu(.42); this.bunyi('plastik', .6, a)
    for (let t = 0; t < 1.05; t += this.dt) { const u = smooth(0, 1.05, t); r.lean = lerp(l0, -.1, u); m.stand = u; a.x += (p.x - a.x) * min(1, this.dt * 2.6); a.z += (p.z - a.z) * min(1, this.dt * 2.6); R['circles'](m); R['show'](m, this.dt); yield } this.angkutan = null; this.taruh(r); this.bunyi('karet', .6, a); yield* this.tunggu(.4); this.act('')
  }
  /** Round it once: his own steps, a word and a line in the notebook at every fault. */
  private *putari(r: Ride, D: Cacat[], mulus: boolean, potong: (c: Cacat) => void): Kerja {
    const a = this.a!, H = this.h; for (const s of this.keliling(r, D, mulus)) {
      this.act('bawaCatatan'); if (!(yield* this.ke(s.at.x, s.at.z, 1.45, .14)) && !s.c && !s.t) continue; if (!s.c && !s.t) continue; const c = s.c, e = this.pada(r, s.di[0], s.di[1]), T = v3(e.x, H.h(e.x, e.z) + s.di[2], e.z); a.v = 0; yield* this.hadap(e.x, e.z, .7)
      if (s.t) this.sudah.add(s.t); if (s.t === 'ban') { this.act('tendang'); yield* this.tunggu(.42); this.bunyi('karet', .9, a); yield* this.tunggu(.75); this.kata('ban'); this.act(''); yield* this.tunggu(.5); continue }
      if (!c || c.cara === 'ketuk' || !c.cara) { this.act('ketuk', { target: T }); for (const t of [.42, .24, .24]) { yield* this.tunggu(t); this.bunyi(r.car ? 'tong' : 'plastik', c ? .55 : .8, a); this.bunyi('besi', .35, a) } yield* this.tunggu(.55); if (!c) { this.kata('ketuk'); yield* this.tunggu(.6); continue } }
      else if (c.cara === 'lampu') { this.act('intip', { target: T }); yield* this.tunggu(.6); this.bunyi('gerabah', .22, a); yield* this.tunggu(.26); this.bunyi('gerabah', .22, a); yield* this.tunggu(.7) } else { this.act('intip', { target: null }); yield* this.tunggu(1.3) }
      this.ucap(c.teks); this.act('catat'); yield* this.tunggu(.45); potong(c); yield* this.tunggu(1.25)
    }
  }
  /** Where he stops on his round: always all four corners, the faults in the order he meets them, and a knock and a kick when there is nothing to say. */
  private keliling(r: Ride, D: Cacat[], mulus: boolean) {
    type Henti = { at: XZ; di: [number, number, number]; s: number; c: Cacat | null; t?: 'ban' | 'ketuk' }; const a = this.a!, [hw, hl] = this.ukuran(r), gx = hw + .62, gz = hl + .6, U = 4 * (gx + gz), keliling = (x: number, z: number) => { const X = clamp(x, -gx, gx), Z = clamp(z, -gz, gz), dx = gx - abs(X), dz = gz - abs(Z); return dz < dx ? (Z > 0 ? gz + gx - X : gz * 3 + gx * 3 + X) : X < 0 ? gz + gx * 2 + (gz - Z) : Z < 0 ? U + Z : Z } // metres along the round, from the middle of the left side, forward first
    const s = sin(r.heading), k = cos(r.heading), dx = a.x - r.x, dz = a.z - r.z, from = keliling(dx * k - dz * s, dx * s + dz * k), o: Henti[] = []
    for (const [x, z] of [[gx, gz], [-gx, gz], [-gx, -gz], [gx, -gz]]) o.push({ at: this.pada(r, x, z), di: [0, 0, 0], s: keliling(x, z), c: null })
    const add = (di: [number, number, number], c: Cacat | null, t?: 'ban' | 'ketuk') => { const side = (hw - abs(di[0])) * .9 < hl - abs(di[1]), e = Math.sign(di[0]) || 1, f = Math.sign(di[1]) || 1, x = side ? e * (hw + (r.car ? .5 : .3)) : clamp(di[0], -hw, hw), z = side ? clamp(di[1], -hl, hl) : f * (hl + .48); o.push({ at: this.pada(r, x, z), di, s: keliling(side ? e * gx : x, side ? z : f * gz), c, t }) }; for (const c of D) add(c.di, c); if (D.length < 2) { const e = o.length % 2 ? 1 : -1; if (r.car && !this.sudah.has('ban')) add([-e * hw, r.car.m.spec.zr, .3], null, 'ban'); if (mulus && !this.sudah.has('ketuk')) add(r.car ? [e * hw, .1, .8] : [e * PANEL[0], PANEL[1], PANEL[2]], null, 'ketuk') }
    const jarak = (q: Henti, e: number) => { const d = ((q.s - from) * e) % U; return d < 0 ? d + U : d }, isi = o.filter(q => q.c || q.t), dekat = (e: number) => min(...isi.map(q => jarak(q, e))), lead = dekat(1) <= dekat(-1) ? 1 : -1; o.sort((p, q) => jarak(p, lead) - jarak(q, lead)); while (D.length > 1 && !o[o.length - 1].c) o.pop(); return o
  }
  /** A step in front of you and a little to the side of where you look, so that your own back does not hide his hands. */
  private depanmu(gagal: XZ[] = []): XZ | null {
    const P = this.P, a = this.a!, v = this.h.pandang(); let best: XZ | null = null, top = 1e9; for (const t of [-.85, .85, -.65, .65, -1.15, 1.15, -.4, .4, -1.6, 1.6, -2, 2, 2.4, -2.4, 2.8, -2.8]) for (const R of [.94, 1.2, 1.5]) { const x = P.x + sin(v + t) * R, z = P.z + cos(v + t) * R; if (gagal.some(q => hypot(q.x - x, q.z - z) < .4) || !this.boleh(x, z)) continue; const w = hypot(x - a.x, z - a.z) * .3 + abs(abs(t) - .85) * 2 + (R > 1 ? .3 : 0) + (R > 1.3 ? .6 : 0); if (w < top) { top = w; best = { x, z } } } return best
  }
  /** Beside the seat you sit on: the window next to you, or another side when that one is blocked. */
  private jendelamu(me: Ride): XZ { const [w, l] = this.ukuran(me), Q = jendela(w, l, !!me.car).map(([x, z]) => this.pada(me, x, z)); return Q.find(q => this.boleh(q.x, q.z)) ?? Q[0] }
  /** The nearest place in front of the gate: he does not leave his yard for anybody. */
  private tepi(p: XZ): XZ { const Y = this.halaman, q = Y.lokal(p.x, p.z), x = clamp(q.x, -Y.di.w / 2 + .8, Y.di.w / 2 - .8); return Y.dunia(x, clamp(q.z, -Y.G + .5, abs(x) < 5 ? .3 : -.8)) }
  /** Up to you: beside the window you sit at, or in front of you on foot. From the edge of the yard he calls once. False when you do not come. */
  private *temui(lama = 14): Generator<void, boolean, void> {
    const H = this.h, a = this.a!, P = this.P; this.berdiri(); let G: XZ | null = null, px = 1e9, pz = 0, said = 0, gagal: XZ[] = [], x0 = 0, z0 = 0, jt = 0, sisa = 0, minta = 0; const cari = () => { G = this.depanmu(gagal); x0 = a.x; z0 = a.z; jt = 0; sisa = G ? hypot(G.x - a.x, G.z - a.z) / 1.45 * 1.6 + 4.5 : 0 }
    for (let t = 0; t < lama; t += this.dt) {
      const me = H.driving(), D = hypot(P.x - a.x, P.z - a.z); if (me && this.milik(me)) { yield* this.turunDulu(me); px = 1e9; continue } let to: XZ, ok: boolean, diam = false
      if (me) { px = 1e9; to = this.jendelamu(me); ok = hypot(to.x - a.x, to.z - a.z) < (t > 3 ? .5 : .24) && abs(me.speed) < .4 } else {
        if (hypot(P.x - px, P.z - pz) > .45) { px = P.x; pz = P.z; gagal = []; cari() } let g = G as XZ | null
        // he does not come any closer: another place
        if (g && hypot(g.x - a.x, g.z - a.z) > .12) { sisa -= this.dt; if ((jt += this.dt) > 1) { if (hypot(a.x - x0, a.z - z0) < .3) sisa = 0; jt = 0; x0 = a.x; z0 = a.z } if (sisa <= 0) { gagal.push(g); cari(); g = G } }
        // no place at all: he stands and waits, unless he can already reach over to you
        if (g) { to = g; ok = D < 1.75 && D > .7 && hypot(to.x - a.x, to.z - a.z) < .12 } else if (this.halaman.dalam(P.x, P.z, .1)) { to = a; diam = true; ok = D < 1.6 && D > .7 && !H.rides.all.some(r => abs(r.x - a.x) < 5 && abs(r.z - a.z) < 5 && this.dekatBadan(r, (a.x + P.x) / 2, (a.z + P.z) / 2, 0)); if (!ok && (minta -= this.dt) <= 0) { minta = 7; const r = H.rides.nearest(P.x, P.z, 2); this.kata('nempel', { m: r && !r.car ? 'motor' : 'mobil' }) } } else { const L = D || 1; to = { x: P.x + ((a.x - P.x) / L) * 1.1, z: P.z + ((a.z - P.z) / L) * 1.1 }; ok = false }
      }
      const q = diam ? a : this.tepi(to), L = hypot(q.x - a.x, q.z - a.z); if (!diam && hypot(q.x - to.x, q.z - to.z) > .35) { ok = false; if (!said++) this.kata(this.nota?.sisa ? 'panggilUang' : 'panggil') } if (ok) { a.v = 0; yield* this.hadap(P.x, P.z, .5); return true }
      if (L > .08) this.langkah(a, q.x, q.z, L > 5 ? 2.1 : 1.45); else { a.v = 0; this.toleh(P.x, P.z) } yield
    } a.v = 0; return false
  }
  /** Asks, and waits for a number key. Only while you are near: otherwise he comes along as far as his fence. '' when you stay away. */
  private *tanyakan(teks: string, pilih: string[]): Generator<void, string, void> {
    this.jawab = null; this.tanya = { teks, pilih }; let idle = 0; for (;;) {
      if (this.jawab !== null) { const j = this.jawab; this.tanya = null; return j } if (hypot(this.P.x - this.a!.x, this.P.z - this.a!.z) > 4.6) { const p = this.pose; this.tutupTanya(); this.act('bawaCatatan'); if (!(yield* this.temui(8))) return ''; this.act(p); this.tanya = { teks, pilih } } if (!this.h.driving()) this.toleh(this.P.x, this.P.z, 4); if ((idle += this.dt) > 75) { this.tutupTanya(); return '' } yield
    }
  }
  /** Only his own box: somebody else may be talking in it by now. */
  private tutupTanya() { if (!this.tanya) return; this.tanya = null; const T = this.h.talk; if (T.on && T.rev === this.kotakku) T.stop() }
  /** The box stands at the side from its first frame until it has faded out, unless somebody else speaks. */
  private kotak(dt: number) {
    const c = document.body.classList, a = this.a; if (a && (this.tanya || this.pudar > 0)) { // on the side where he is not standing
      const p = this.h.layar(TG.set(a.x, this.h.h(a.x, a.z) + 1.5, a.z)), kanan = p.z < 1 && (p.x * .5 + .5) * innerWidth < min(410, innerWidth * .34) + 52; this.kananT = kanan === this.kanan ? 0 : this.kananT + dt; if (this.kananT > .6 || (kanan !== this.kanan && this.tanya && !this.h.talk.on)) { this.kanan = kanan; this.kananT = 0; c.toggle('pd-kanan', kanan) }
    } if (this.tanya) { this.pudar = .5; c.add('pd-tanya') } else if (this.pudar > 0 && ((this.pudar -= dt) <= 0 || this.h.talk.on && this.jawab === null)) { this.pudar = 0; this.kanan = false; c.remove('pd-tanya', 'pd-kanan') } }
  private pudar = 0
  private jawaban() {
    const q = this.tanya, T = this.h.talk; if (!q || T.on || this.h.sibuk()) return; const me = this.a!, tubuh = (a: XZ, tall: number, seed: number): Tubuh => ({ x: a.x, z: a.z, y: this.h.h(a.x, a.z), tall, seed, female: false }); T.ask(NAMA, q.teks, q.pilih, { jalan: true, who: n => (n === NAMA ? tubuh(me, me.p.look.height, 5) : tubuh(this.P, 1, 7)), done: h => { if (this.tanya === q) this.jawab = h } }); this.kotakku = T.rev
  }
  /** The notes he counts out: twenties, a ten, a five and the small change. */
  private lembar(n: number) { const o: number[] = []; for (const l of [50e3, 20e3, 10e3, 5e3, 2e3, 1e3, 500]) while (n >= l && o.length < 12) { o.push(l); n -= l } if (n > 0) o.push(n); return o }

  /* ---- the page ---- */
  private kertas(n: Nota, rows: { t: string; v: number }[]) { this.rows = rows; this.lukis(n, n.harga) }
  private rows: { t: string; v: number }[] = []
  private baris(n: Nota, t: string, v: number) { const was = n.harga - v; this.rows.push({ t, v }); this.lukis(n, v ? was : n.harga) }
  private lukis(n: Nota, was: number) {
    const el = (t: string, s = '', c = '') => { const e = document.createElement(t); e.textContent = s; if (c) e.className = c; return e }, u = el('ul'); for (const q of this.rows) { const l = el('li', q.t, q.v > 0 ? 'up' : ''); if (q.v) l.append(el('i', `${q.v < 0 ? '−' : '+'}${round(abs(q.v) / 100) / 10}`.replace('.', ','))); u.append(l) } const p = el('p'); if (was !== n.harga) p.append(el('s', rp(was).slice(3))); p.append(el('span', rp(n.harga))); this.box.replaceChildren(el('b', besar(n.judul)), u, p); this.box.classList.add('on')
    const c = this.padC; c.fillStyle = '#fbf6e4'; c.fillRect(0, 0, 128, 176); c.strokeStyle = '#a9bfce'; for (let y = 24; y < 176; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke() } c.fillStyle = '#1f3147'; c.font = '700 17px "Comic Sans MS",cursive'; c.fillText(n.judul.slice(0, 13), 8, 20); this.rows.slice(-5).forEach((q, i) => { c.font = '600 13px "Comic Sans MS",cursive'; c.fillText(q.t.slice(0, 15), 8, 44 + i * 18) }); c.font = '700 24px "Comic Sans MS",cursive'; c.fillStyle = '#b32d1f'; c.fillText(String(n.harga / 1000), 8, 158); this.padT.needsUpdate = true
  }

  /* ---------------- pushing ---------------- */
  /** What keeps the gate from being shut: you, or a vehicle that is not his. */
  private ganjal(): 'keluar' | 'geser' | null {
    const Y = this.halaman, H = this.h, P = this.P, me = H.driving(), q = Y.lokal(P.x, P.z); if (!me && (Y.belakang(P.x, P.z) || (abs(q.x - Y.gx) < Y.gw + .6 && abs(q.z + Y.G) < .75))) return 'keluar'
    for (const r of H.rides.all) { if (abs(r.x - Y.di.x) > 16 || abs(r.z - Y.di.z) > 16 || this.antre.some(o => o.r === r)) continue; const [hw, hl] = this.ukuran(r), d = r.heading - Y.di.a, l = Y.lokal(r.x, r.z), X = abs(cos(d)) * hw + abs(sin(d)) * hl, Z = abs(sin(d)) * hw + abs(cos(d)) * hl; if ((abs(l.x - Y.gx) < Y.gw + X && abs(l.z + Y.G + .17) < Z + .14) || (!this.stok.includes(r) && Y.belakang(r.x, r.z))) return r === me ? 'keluar' : 'geser' } return null
  }
  /** Shuts it, and only then what stands behind it is gone. When something stays in the way he leaves it open and tries again later. */
  private *tutup(): Kerja { this.step = 'dorong'; yield* this.pintu(0); if (this.halaman.gerbang < .01) for (const r of this.stok.splice(0)) this.lepas(r); else this.tutupT = this.t + 8 }
  /** The gate: he puts his shoulder to it and it goes along the fence. Never shut on somebody. */
  private *pintu(ke: 0 | 1): Kerja {
    const Y = this.halaman, a = this.a!, x0 = Y.gx - Y.gw, z = -Y.G + .12, span = Y.gw * 2 - .05; if (abs(Y.gerbang - ke) < .005) return; const at = Y.dunia(x0 + Y.gerbang * span - .42, z); yield* this.lewat(at.x, at.z, 1.75, .16); const A = Y.di.a + PI / 2; for (let t = 0; t < .35; t += this.dt) { a.p.heading += wrap(A - a.p.heading) * min(1, this.dt * 10); yield }
    let v = 0, said = 0, sabar = 0, jalan = false; this.digerbang = true; while (abs(Y.gerbang - ke) > .002) {
      const g = ke ? null : this.ganjal(), to = g ? (this.stok.length || g === 'keluar' ? 1 : Y.gerbang) : ke; if (g) { if ((said -= this.dt) <= 0) { this.kata(g); said = 6 } if ((sabar += this.dt) > 16) break } else sabar = 0
      if (abs(to - Y.gerbang) < .002) { v = 0; a.v = 0; if (jalan) { jalan = false; this.act('') } this.toleh(this.P.x, this.P.z); yield; continue } if (!jalan) { jalan = true; this.act('dorong'); yield* this.tunggu(.3); this.bunyi('tong', .7, a) }
      v = min(v + this.dt * 1.1, .62, abs(to - Y.gerbang) * 4 + .05); Y.gerbang += clamp(to - Y.gerbang, -v * this.dt, v * this.dt); const q = Y.dunia(x0 + Y.gerbang * span - .42, z); a.x = q.x; a.z = q.z; a.v = v * span; a.p.heading += wrap(A - a.p.heading) * min(1, this.dt * 10); this.h.snd.scrape(.32 * this.h.near(a.x, a.z, 30)); yield
    } this.digerbang = false; if (abs(Y.gerbang - ke) <= .002) { Y.gerbang = ke; this.bunyi('besi', .8, a); this.bunyi('tong', .6, a) } a.v = 0; this.act(''); yield* this.tunggu(.25)
  }
  /** You are behind it and it is shut: it can always be pushed open from there, whatever has become of him. */
  private dorongSendiri(dt: number) {
    const Y = this.halaman, P = this.P, me = this.h.driving(), q = Y.lokal(P.x, P.z); if (this.digerbang || Y.gerbang > .995 || !Y.belakang(P.x, P.z) || abs(q.x - Y.gx) > Y.gw + .5 || q.z < -Y.G - (me ? this.ukuran(me)[1] + 1.1 : 1.15)) return
    if (!Y.gerbang && this.a?.by === AKU) this.kata('buka'); Y.gerbang = min(1, Y.gerbang + dt * .75); this.tutupT = this.t + 5; this.h.snd.scrape(.32)
  }
  /** Would the first, put down there, stand in the second? */
  private tumpuk(r: Ride, q: Ride, x: number, z: number, a: number, ruang: number) { const [hw, hl] = this.ukuran(r), e = this.ukuran(q), s = sin(a), c = cos(a), dx = q.x - x, dz = q.z - z, d = q.heading - a, X = abs(cos(d)) * e[0] + abs(sin(d)) * e[1], Z = abs(sin(d)) * e[0] + abs(cos(d)) * e[1]; return abs(dx * c - dz * s) < hw + X + ruang && abs(dx * s + dz * c) < hl + Z + ruang }
  /** A way for a vehicle from where it stands to a place further on, that a wheel can follow. In steps of 5 cm; `f` = 1 forward, -1 backwards. */
  private rute(r: Ride, ujung: XZ, masuk: number, lurus: number): Jalur {
    const Y = this.halaman, [hw, hl] = this.ukuran(r), w = Y.di.w / 2, f = cos(wrap(r.heading - masuk)) >= 0 ? 1 : -1, start = { x: r.x, z: r.z }, hit = (x: number, z: number, a: number) => { let n = 0; for (const [e, g] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = { x: x + cos(a) * e * hw + sin(a) * g * hl, z: z - sin(a) * e * hw + cos(a) * g * hl }, q = Y.lokal(p.x, p.z); if (q.z < -Y.G + .1 ? abs(q.x - Y.gx) > Y.gw - .03 : abs(q.x) > w - .35 || (q.x > w - 1.15 && q.z < -1.8 && q.z > -8.5)) n++ } return n }
    const J = { x: ujung.x - sin(masuk) * lurus, z: ujung.z - cos(masuk) * lurus }, A0 = r.heading; let best: Jalur = [], cost = 1e9
    // what else stands about here, except what it already leans against
    const lain = this.h.rides.all.filter(q => q !== r && hypot(q.x - Y.di.x, q.z - Y.di.z) < 16), kena = (x: number, z: number, a: number) => lain.filter(q => this.tumpuk(r, q, x, z, a, .06)), awal = kena(r.x, r.z, r.heading); for (const q of awal) lain.splice(lain.indexOf(q), 1)
    for (const mundur of [0, 1.2, 2.4, 3.6, 4.8]) for (const m of [.4, .55, .7]) {
      const o: Jalur = [], step = .05, put = (x: number, z: number, a: number, g: number) => { const q = o[o.length - 1]; o.push({ x, z, a, f: g, k: q ? wrap(a - q.a) / step : 0 }) }; for (let s = 0; s < mundur; s += step) put(start.x - sin(A0) * f * s, start.z - cos(A0) * f * s, A0, -f)
      const x0 = start.x - sin(A0) * f * mundur, z0 = start.z - cos(A0) * f * mundur, D = hypot(J.x - x0, J.z - z0), T = D * m, t0x = sin(A0) * f, t0z = cos(A0) * f, t1x = sin(masuk), t1z = cos(masuk), B = (u: number) => { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; return { x: a * x0 + b * (x0 + t0x * T) + c * (J.x - t1x * T) + d * J.x, z: a * z0 + b * (z0 + t0z * T) + c * (J.z - t1z * T) + d * J.z } }
      if (D > .05) { let p = B(0), acc = 0; for (let i = 1; i <= 260; i++) { const q = B(i / 260), l = hypot(q.x - p.x, q.z - p.z); if ((acc += l) >= step) { const a = atan2(q.x - p.x, q.z - p.z) + (f < 0 ? PI : 0); put(q.x, q.z, a, f); acc = 0 } p = q } } for (let s = 0; s <= lurus; s += step) put(J.x + t1x * s, J.z + t1z * s, masuk + (f < 0 ? PI : 0), f)
      let c = mundur * .7, b = 0; for (let i = 2; i < o.length; i++) { const e = abs(o[i].k); if (o[i].f === o[i - 1].f) c += e > .42 ? (e - .42) * 2 : 0; if (i % 6 === 0) { c += hit(o[i].x, o[i].z, o[i].a) * 1.5; if (lain.length) b += kena(o[i].x, o[i].z, o[i].a).length } } o.sesak = b > 0; c += b * 3; if (c < cost) { cost = c; best = o }
    } return best
  }
  /** Already in front of the opening, or half way through it: straight on. */
  private lurus(r: Ride, ujung: XZ, masuk: number): Jalur | null {
    const Y = this.halaman, q = Y.lokal(r.x, r.z), f = cos(wrap(r.heading - masuk)) >= 0 ? 1 : -1, e = wrap(r.heading - masuk - (f < 0 ? PI : 0)); if (q.z > -Y.G + this.ukuran(r)[1] + .7 || abs(q.x - Y.gx) > .5 || abs(e) > .4) return null; const D = hypot(ujung.x - r.x, ujung.z - r.z), n = max(2, round(D / .05)), o: Jalur = []
    for (let i = 0; i <= n; i++) { const u = i / n; o.push({ x: lerp(r.x, ujung.x, u), z: lerp(r.z, ujung.z, u), a: r.heading - e * smooth(0, min(1, 1.4 / D), u), f, k: 0 }) } o.sesak = this.h.rides.all.some(q => q !== r && abs(q.x - r.x) < 12 && abs(q.z - r.z) < 12 && !this.tumpuk(r, q, r.x, r.z, r.heading, .06) && o.some((p, i) => i % 8 === 0 && this.tumpuk(r, q, p.x, p.z, p.a, .06))); return o
  }
  /** He leans into it, it starts to roll. `keluar`: out of the shed instead of into it. */
  private *dorong(r: Ride, keluar?: Spot): Kerja {
    const H = this.h, Y = this.halaman, a = this.a!, R = H.rides, [hw, hl] = this.ukuran(r), masuk = Y.di.a + PI, dalam = Y.dunia(Y.gx, -Y.G - .45 - hl), cari = () => (keluar ? this.rute(r, keluar, Y.di.a, 1.2) : this.lurus(r, dalam, masuk) ?? this.rute(r, dalam, masuk, hl * 2 + .8)), siap = (W: Jalur) => !W.sesak && H.driving() !== r; let W = cari(); for (let t = 0; !siap(W); W = cari()) { if (t <= 0) { this.kata(H.driving() === r ? 'turunDulu' : 'geser'); t = 7 } yield* this.tunggu(1); t -= 1 } let i = 0, v = 0, said = 0, cek = 0, macet = 0, halang = 0; if (r.car) cabinOf(r.car)?.close()
    const motor = !r.car, KIRI = .47, ujung = (f: number) => (motor ? this.pada(r, KIRI, .02) : this.pada(r, 0, -f * (hl + .4))); if (motor) { const q = ujung(1); yield* this.lewat(q.x, q.z, 1.7, .14); yield* this.hadap(q.x + sin(r.heading), q.z + cos(r.heading), .5) } else { const f = W[0]?.f ?? 1, samping = this.pada(r, (hw + .6) * (Y.lokal(a.x, a.z).x > Y.lokal(r.x, r.z).x === cos(wrap(r.heading - Y.di.a)) > 0 ? 1 : -1), -f * (hl + .1)), q = ujung(f); yield* this.lewat(samping.x, samping.z, 1.75, .3); yield* this.lewat(q.x, q.z, 1.2, .16); yield* this.hadap(r.x, r.z, .4) }
    if (!R.all.includes(r)) return; R.lend(r); this.angkutan = r; const m = R['of'].get(r); if (!m) return; m.open = true; this.act(motor ? 'tuntun' : 'dorong'); this.bunyi(r.car ? 'karet' : 'plastik', .6, a); yield* this.tunggu(.5); let rebut = 0
    while (i < W.length - 1) {
      if (!R.all.includes(r)) { R['lent'].delete(m); this.angkutan = null; this.act(''); return } /* taken out of the game by somebody else */
      if (H.held(r)) { rebut = .6; yield; continue } if (rebut > 0) { if ((rebut -= this.dt) <= 0) { this.taruh(r); this.angkutan = null; this.act(''); if (this.tidur(r)) yield* this.tegakkan(r); yield* this.dorong(r, keluar); return } yield; continue }
      // another vehicle in front of it: he stops before it and goes on when there is a way
      if ((cek -= this.dt) <= 0) { cek = .2; const p = W[min(W.length - 1, i + 14)], w = R.all.find(q => q !== r && abs(q.x - p.x) < 8 && abs(q.z - p.z) < 8 && this.tumpuk(r, q, p.x, p.z, p.a, .08) && !this.tumpuk(r, q, r.x, r.z, r.heading, .02)); macet = w ? macet + .2 : 0; if (macet > 1.4) { this.taruh(r); this.angkutan = null; a.v = 0; this.act(''); this.frac = 0; yield* this.dorong(r, keluar); return } if (w && macet < .3) this.kata('geser') }
      const p = W[i], e = this.P, dx = e.x - r.x, dz = e.z - r.z, s = sin(r.heading) * p.f, c = cos(r.heading) * p.f, di = !H.driving() && dx * s + dz * c > 0 && dx * s + dz * c < hl + 1.1 && abs(dx * c - dz * s) < hw + .35; halang = di ? halang + this.dt : 0; if (di && (said -= this.dt) <= 0) { this.kata('minggir'); said = 5 + halang } if (halang > 6 && keluar && Y.lokal(r.x, r.z).z > 2 - Y.G) break; /* then right here is fine too */ const turn = W[min(W.length - 1, i + 14)].f !== p.f, end = (W.length - 1 - i) * .05; v = di || macet || H.driving() === r ? 0 : min(turn ? .4 : 1.45, v + this.dt * .75, end * 1.6 + .12); i = min(W.length - 1, i + max(0, v * this.dt) / .05 + (this.frac ?? 0)); this.frac = i - floor(i); i = floor(i); const q = W[i], u = this.frac, n = W[min(W.length - 1, i + 1)]; r.x = lerp(q.x, n.x, u); r.z = lerp(q.z, n.z, u); r.heading = q.a + wrap(n.a - q.a) * u; r.speed = v * q.f; m.st = lerp(m.st, clamp(-Math.atan(q.k * (r.car ? r.car.m.spec.zf - r.car.m.spec.zr : 1.2)) * q.f, -.6, .6), min(1, this.dt * 6)); R['hs'](m); R['circles'](m); R['show'](m, this.dt)
      if (motor) { r.lean += (0 - r.lean) * min(1, this.dt * 5); m.stand += (0 - m.stand) * min(1, this.dt * 6) } const b = ujung(q.f); if (hypot(b.x - a.x, b.z - a.z) > .5) { a.x = lerp(a.x, b.x, min(1, this.dt * 3)); a.z = lerp(a.z, b.z, min(1, this.dt * 3)) } else { a.x = b.x; a.z = b.z } a.v = v; a.p.heading += wrap(r.heading + (q.f < 0 && !motor ? PI : 0) - a.p.heading) * min(1, this.dt * 8); yield
    }
    this.frac = 0; a.v = 0; this.angkutan = null; this.taruh(r); this.bunyi('karet', .5, a); this.act(''); yield* this.tunggu(.4)
    if (!keluar) { const f = W[W.length - 1]?.f ?? 1, b = ujung(f), q = Y.lokal(b.x, b.z), out = Y.dunia(clamp(q.x, Y.gx - 1.2, Y.gx + 1.2), -Y.G + .8); if (Y.lokal(a.x, a.z).z < -Y.G + .4) { a.x = b.x; a.z = b.z; yield* this.ke(out.x, out.z, 1.6, .2) } }
  }
  private frac = 0
  /** Shut away, or you are far off: only now it leaves the game. One with a parking place of its own comes back there some day, repainted, as another one. */
  private lepas(r: Ride) {
    const H = this.h, R = H.rides; if (!R.all.includes(r) || H.driving() === r) return; this.taruh(r); const at = H.homes.get(r), k = this.jenis(r); H.mend(r.g); if (at && !this.halaman.dalam(at.x, at.z, -9)) { R.put(r, this.halaman.belakang(r.x, r.z) ? { x: r.x, z: r.z, a: r.heading } : { ...this.halaman.dunia(this.halaman.gx, -this.halaman.G - 3.2), a: this.halaman.di.a }); this.antre.push({ r, at, warna: this.r.pick(cat(k).filter(c => c !== this.warna(r))) }) } else { H.homes.delete(r); H.buang(r) }
  }
  /** Back to where it once stood, when nobody is looking there. */
  private selesaikan(cepat = false) { const H = this.h, P = this.P; for (let i = this.antre.length - 1; i >= 0; i--) { const q = this.antre[i], d = hypot(q.at.x - P.x, q.at.z - P.z); if (!(d > (cepat ? 25 : 130) || (d > 40 && H.hid(q.at.x, q.at.z)))) continue; this.antre.splice(i, 1); if (!H.rides.all.includes(q.r)) continue; if (q.r.car) { this.catMobil(q.r.car.g, q.r.car, q.warna); H.rides.put(q.r, q.at); const m = H.rides['of'].get(q.r); if (m) { m.open = false; m.body = q.r.car.g.children.filter(o => (o as THREE.Mesh).isMesh) } } else { H.rides.forget(q.r); H.homes.delete(q.r); this.motor(q.at, q.warna, this.r.chance(.42)) } } }
  /** A scooter that stands parked, in this colour. */
  private motor(at: Spot, warna: string, sport: boolean) { const R = this.h.rides; R.parkScooters([at], 1 + floor(abs(at.x * 7 + at.z * 3))); const r = R.all[R.all.length - 1], m = R['of'].get(r)!; if (m.slot) { this.fleet.unpark(m.slot); m.slot = null } m.paint = warna; m.sport = sport; r.name = sport ? 'Belalang 125' : 'Capung 110'; R['stow'](m); this.h.homes.set(r, at); return r }

  /* ---------------- tomorrow, in another colour ---------------- */
  /** New paint, and on the back a sticker that everybody in town learns to know. */
  private catMobil(g: THREE.Object3D, car: NonNullable<Mover['car']>, warna: string, lama = '#' + ((g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString()) { const p = g.children[0] as THREE.Mesh; if ((p.material as THREE.MeshStandardMaterial).map) return false; cabinOf(car)?.close(); this.fleet.drop(g); p.material = vmat.paint(warna); this.pintu1(g, car, lama); this.stiker(g, car); this.fleet.addCar(car); return true }
  /** The front door on the left stays in the old colour: he was out of paint, or of time. The same faces as on the body, a hair further out. */
  private pintu1(g: THREE.Object3D, car: NonNullable<Mover['car']>, warna: string) {
    g.getObjectByName('pintu-lama')?.removeFromParent(); const s = car.m.spec, src = car.m.paint, p = g.children[0] as THREE.Mesh, [z1, z0] = s.gaps, P = src.attributes.position, I = src.index!, ix: number[] = []; for (let i = 0; i < I.count; i += 3) { let ok = true; for (let j = 0; j < 3 && ok; j++) { const v = I.getX(i + j); ok = P.getX(v) > s.W / 2 - .17 && P.getY(v) < s.belt + .03 && P.getZ(v) < z1 + .004 && P.getZ(v) > z0 - .004 } if (ok) ix.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)) } if (!ix.length) return
    const q = new THREE.BufferGeometry(); q.setIndex(ix); for (const k in src.attributes) q.setAttribute(k, src.attributes[k]); q.boundingSphere = new THREE.Sphere(v3(0, s.H / 2, 0), s.L); const m = vmat.paint(warna).clone(); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -60; const o = new THREE.Mesh(q, m); o.name = 'pintu-lama'; o.position.x = .006; o.receiveShadow = true; g.add(o); this.pintuLama = this.pintuLama.filter(e => e.o.parent); this.pintuLama.push({ o, p })
    if (!this.ikut) { this.ikut = new THREE.Object3D(); this.ikut.name = 'pintu-lama-ikut'; this.ikut.updateMatrixWorld = () => this.ikutPenyok(); this.h.scene.add(this.ikut) }
  }
  private ikut: THREE.Object3D | null = null
  /** Dents are worn only while the picture is drawn (dents.ts, put on by an earlier child of the scene): the old door goes along with them. */
  private ikutPenyok() { for (const { o, p } of this.pintuLama) { const A = p.geometry.attributes; if (o.parent && A.position && A.position !== o.geometry.attributes.position && A.position.count === o.geometry.attributes.position.count) for (const k in o.geometry.attributes) if (A[k]) o.geometry.setAttribute(k, A[k]) } }
  private stiker(g: THREE.Object3D, car?: NonNullable<Mover['car']>) {
    let o = g.getObjectByName('stiker'); if (o) return o; const s = car?.m.spec, at = v3(0, .835, -.945), n = v3(0, 0, -1); if (s) { const M = new THREE.Mesh(s.bed ? car.m.paint : car.m.glass, TEMPEL), kena = (y: number) => new THREE.Raycaster(v3(s.bed ? 0 : s.W * .13, y, -s.L), v3(0, 0, 1)).intersectObject(M, false)[0]; let y = s.tail - (s.bed ? .32 : .1); if (!s.bed) { while (y < s.H && !kena(y)) y += .02; y += .11 } const hit = kena(y); if (hit) { at.copy(hit.point); if (hit.face) n.copy(hit.face.normal).multiplyScalar(hit.face.normal.z > 0 ? -1 : 1) } } // the lower corner of the rear window, or the tailgate below its handle
    o = new THREE.Group(); o.name = 'stiker'; const w = !s ? .34 : s.bed ? .56 : .64, m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .4), stikerMat()); m.receiveShadow = true; o.position.copy(at).addScaledVector(n, s ? .018 : .012); o.rotation.set(-Math.asin(clamp(n.y, -1, 1)), atan2(n.x, n.z), 0, 'YXZ'); o.add(m); g.add(o); return o
  }
  /** One of the same kind that nobody is looking at gets the new colour, and from then on it is that one. */
  private keluarkan() {
    const H = this.h, day = H.state.d.day, P = this.P; for (const [m, s] of this.jalan) if (!H.traffic.movers.includes(m) || s.muncul > 1 && hypot(m.fx - P.x, m.fz - P.z) > 260) this.jalan.delete(m); if (this.jalan.size > 5) return
    const s = this.d.terjual.find(q => q.muncul < 2 && q.hari < day && ![...this.jalan.values()].includes(q)); if (!s) return; const motor = s.k === 'capung' || s.k === 'belalang', sport = s.k === 'belalang'; let best: Mover | null = null, top = 1e9
    for (const m of H.traffic.movers) { if (this.jalan.has(m) || m.kept || m.self || (motor ? !!m.car || m.tint % 2 > 0 !== sport : m.name !== s.k)) continue; const d = hypot(m.fx - P.x, m.fz - P.z); if (d < 45 || (d < 130 && !H.hid(m.fx, m.fz)) || d > top) continue; top = d; best = m } if (!best) return
    if (best.car) { if (!this.catMobil(best.g, best.car, s.baru, s.lama)) return } else { const b = best.g.children.find(o => { const g = (o as THREE.Mesh).geometry; if (!g) return false; g.computeBoundingBox(); return g.boundingBox!.max.z - g.boundingBox!.min.z > 1.2 }) as THREE.Mesh | undefined; if (!b) return; this.fleet.drop(best.g); b.geometry = scooterGeo(s.baru, sport, false); this.stiker(best.g); this.fleet.addBike(best.g, b, best.wheels, s.baru, sport) }
    s.muncul = 1; best.g.userData.penadah = s; for (const n of ['stiker', 'pintu-lama']) { const lem = best.g.getObjectByName(n); if (lem && !best.detail.includes(lem)) best.detail.push(lem) } this.jalan.set(best, s)
  }
  /** Somebody recognises it. Once for each, and not every time. */
  private kejar(dt: number) {
    const H = this.h, P = this.P, k = this.pemilik; if (!k) {
      if (this.cekT !== .5) return; for (const [m, s] of this.jalan) { if (s.muncul !== 1) continue; const d = hypot(m.fx - P.x, m.fz - P.z); if (d > 34 || d < 5 || H.hid(m.fx, m.fz) || m.v < 1) continue; if (this.r.chance(this.d.kenal ? .4 : .05)) { s.muncul = 2; continue } const a = this.saksi(m, s); if (!a) continue; s.muncul = 2; this.d.kenal++; this.pemilik = { a, m, s, t: 0, n: 0, stop: 0, macet: 0, diam: false }; return } return }
    const a = k.a; if (a.by !== 'pemilik') { this.pemilik = null; return } k.t += dt; const m = k.m, dx = m.fx - a.x, dz = m.fz - a.z, L = hypot(dx, dz), w = { w: sebutWarna(k.s.lama) }, S = m.car ? KATA.pemilikMobil : KATA.pemilik, ada = H.traffic.movers.includes(m)
    if (k.stop <= 0 && k.t > k.n * 2.3 && k.n < 3) { H.bus.emit({ t: 'shout', who: a, text: isi(S[k.n], w) }); if (!k.n) m.rush = max(m.rush ?? 0, 7); k.n++ } if (k.stop <= 0 && (k.t > 7.5 || (L > 42 && !k.diam) || !ada)) { k.stop = 4.2; H.bus.emit({ t: 'shout', who: a, text: KATA.capek[k.diam ? 1 : 0] }) }
    if (k.stop > 0) { a.v = 0; if ((k.stop -= dt) <= 0) { strike(a.p, '', 0); H.people.give(a); this.pemilik = null } return } const s = .4 + min(4.6, k.t * 5), to = atan2(dx, dz); a.p.heading += wrap(to - a.p.heading) * min(1, dt * 8); if (L > 1.6 && !k.diam) { PT.x = a.x + sin(to) * s * dt; PT.z = a.z + cos(to) * s * dt; H.collide(PT, .24); H.rides.block(PT, .2); a.v = hypot(PT.x - a.x, PT.z - a.z) / dt; a.x = PT.x; a.z = PT.z; k.macet = a.v < .5 && k.t > .6 ? k.macet + dt : 0; if (k.macet > .5) { if (k.t < 3.2) k.diam = true /* no way through: he stands there and tells the whole street */; else k.t = 9 } } else a.v = 0
  }
  /** The very person it was taken from, if we know them, coming round a corner that you cannot see; otherwise somebody who stands there. */
  private saksi(m: Mover, s: Terjual): Actor | null {
    const H = this.h, r = this.r, o = s.rupa, look = o && !/^(bocah|sma)$/.test(o.kind) ? { ...castAs(o.kind as Kind, o.variant, o.seed), height: o.tinggi } : castAs(r.pick(['bapak', 'sarung', 'tukang', 'mahasiswa'] as const), r.int(1, 4), 900 + this.d.jual * 7, r.next()); if (!look.kid) for (let i = 0; i < 26; i++) { const t = r.range(0, PI * 2), R = r.range(9, 19), x = this.P.x + sin(t) * R, z = this.P.z + cos(t) * R; if (!H.hid(x, z) || H.region.road(x, z).d < .3) continue; PT.x = x; PT.z = z; if (H.collide(PT, .4) || !this.lapang(x, z, m.fx, m.fz)) continue; const a = H.people.add(look, { x, z, a: atan2(m.fx - x, m.fz - z) }); if (H.people.take(a, 'pemilik')) return a; H.people.remove(a); return null }
    for (const a of H.people.near(m.fx, m.fz, 16)) if (!a.by && !a.p.look.kid && !a.p.sit && this.lapang(a.x, a.z, m.fx, m.fz) && H.people.take(a, 'pemilik')) return a; return null
  }
  /** Can somebody run that way: nothing in it and no wall to climb, for the first stretch at least. */
  private lapang(x: number, z: number, X: number, Z: number) { const L = hypot(X - x, Z - z), n = floor(min(L - 2, 16) / .5); let y = this.h.h(x, z); for (let i = 1; i <= n; i++) { const k = i * .5 / L, u = x + (X - x) * k, w = z + (Z - z) * k, v = this.h.h(u, w); PT.x = u; PT.z = w; if (abs(v - y) > .28 || this.h.collide(PT, .24) || hypot(PT.x - u, PT.z - w) > .05) return false; y = v } return true }
  private gestureLain(dt: number) { const k = this.pemilik; if (k?.a.by === 'pemilik') strike(k.a.p, k.stop > 0 ? (k.diam ? ('geleng' as PoseName) : 'lean') : k.t % 2.4 < 1.3 ? 'point' : '', dt, { target: k.stop > 0 ? null : TG.set(k.m.fx, k.m.g.position.y + .9, k.m.fz) }) }

  /* ---------------- ten kinds ---------------- */
  private *beriHadiah(): Kerja {
    this.step = 'hadiah'; const Y = this.halaman, H = this.h; yield* this.temui(); this.ucap('Sepuluh jenis. Bukuku penuh, Mas.'); yield* this.tunggu(2.4); this.ucap('Tunggu. Ada yang tak simpan buat kamu.'); yield* this.tunggu(1.6)
    const di = { ...Y.dunia(Y.gx, -Y.G - 2.6), a: Y.di.a }, r = this.emas(di); H.homes.set(r, di); this.d.hadiah = { x: di.x, z: di.z, a: di.a }; yield* this.antarHadiah()
  }
  /** Out from behind the gate with it, also when something came in between. */
  private *antarHadiah(): Kerja {
    this.step = 'hadiah'; const Y = this.halaman, H = this.h, r = this.hadiah!; yield* this.pintu(1); yield* this.dorong(r, { ...Y.dunia(Y.gx + (Y.lokal(this.P.x, this.P.z).x > Y.gx ? -2.9 : 2.9), -Y.G + 6), a: Y.di.a }); H.homes.set(r, { x: r.x, z: r.z, a: r.heading }); this.d.hadiah = { x: r.x, z: r.z, a: r.heading }; yield* this.pintu(0); yield* this.temui(); this.ucap('Capung Emas. Suratnya asli. Aku sendiri kaget.'); this.act('point', { target: v3(r.x, H.h(r.x, r.z) + .7, r.z) }); H.note('Capung Emas sekarang punyamu.'); H.simpan(); yield* this.tunggu(2.6); this.act('')
  }
  private emas(at: Spot) { const r = this.motor(at, EMAS, false); r.name = 'Capung Emas'; r.owner = 'player'; r.hard = 0; this.h.rides['of'].get(r)!.open = true; this.hadiah = r; return r }
  /** Somebody uses the horn here: the dog lifts its head. While he looks at yours he hurries, and charges for it; if he had turned it down he has another look. */
  klakson() { if (!this.halaman.dalam(this.P.x, this.P.z, -4)) return; this.hornT = 2.5; const me = this.h.driving(); if (!me || this.a?.by !== AKU) return; if (this.nota?.r === me && this.step === 'taksir') this.buru = true; else if (this.step === 'santai' && this.abai.has(me)) this.tegur() }

  /* ---------------- save and load ---------------- */
  /** Money that he is still counting is money he owes you: a game saved in that moment loses nothing. */
  save(): Simpanan { const r = this.hadiah; if (r && this.d.hadiah && this.h.rides.all.includes(r)) this.d.hadiah = { x: r.x, z: r.z, a: r.heading }; return JSON.parse(JSON.stringify({ ...this.d, utang: this.d.utang + (this.nota?.sisa ?? 0) })) as Simpanan }
  load(v: unknown) {
    if (this.nota) this.nota.sisa = 0 /* belongs to the game that ends here */; this.henti(); this.bereskan(); if (this.a?.by === AKU) { this.h.people.remove(this.a); this.a = null; this.sembunyi = false } this.jalan.clear(); this.abai.clear(); this.buka = null; this.ingatan = new WeakMap(); this.rebah = new WeakSet(); this.marahan = this.dekatku = this.isiDompet = this.ditahan = false; this.temuan = new WeakMap(); this.gonggong = null; this.ditegur = null; this.pamit = true; this.kabar = this.lirik = this.lambaiT = 0; this.sapaT = this.utangT = this.tutupT = 0; this.d = v ? rapi(v, () => {}) : kosong(); for (const t of this.d.terjual) if (t.muncul === 1) t.muncul = 0
    const g = this.d.hadiah; if (g) { if (this.hadiah && this.h.rides.all.includes(this.hadiah)) this.h.rides.put(this.hadiah, g); else this.h.homes.set(this.emas(g), g) } else if (this.hadiah) { this.h.homes.delete(this.hadiah); if (this.h.rides.all.includes(this.hadiah)) this.h.buang(this.hadiah); this.hadiah = null } this.semai = NaN; this.hariBaru()
  }
}
const PT: XZ = { x: 0, z: 0 }, LURUS: XZ = { x: 0, z: 0 }, TG = v3(), /** the panel under the saddle of a scooter, its left side */ PANEL: [number, number, number] = [.15, -.45, .56], /** poses with the notebook in his left hand */ BUKU = new Set<string>(['catat', 'bawaCatatan', 'garuk', 'tutupBuku', 'tutupMuka']), TEMPEL = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
let stikerM: THREE.MeshStandardMaterial | null = null
/** Letters as fat as they fit: this has to be read from behind while driving. No shine, or the sky washes it out. */
const stikerMat = () => { if (stikerM) return stikerM; const cv = document.createElement('canvas'); cv.width = 512; cv.height = 205; const c = cv.getContext('2d')!; c.fillStyle = '#ffd23c'; c.fillRect(0, 0, 512, 205); c.fillStyle = '#15110c'; c.fillRect(0, 0, 512, 9); c.fillRect(0, 196, 512, 9); c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#15110c'; c.lineJoin = 'round'; c.lineWidth = 6; for (const [s, y, f] of [['BUKAN', 58, 86], ['BARANG NEMU', 143, 86]] as const) { c.font = `900 ${f}px "Arial Narrow","Trebuchet MS",Arial,sans-serif`; c.strokeText(s, 256, y, 484); c.fillText(s, 256, y, 484) } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return (stikerM = new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: .35 })) }
