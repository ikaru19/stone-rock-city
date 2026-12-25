import type { Motor } from './jenis'
import { badanMia, badanTawonMetik, velgMia, velgTawonMetik } from './badan-matic'
import { badanJangkrik, badanMenang, badanSiluman, velgJangkrik, velgMenang, velgSiluman } from './badan-laki'
import { badanTawon, badanTawonLawas, velgTawon, velgTawonLawas } from './badan-tawon'
/* ------------------------------------------------------------------ *
 *  MOTORBIKES. One entry each: shape, wheels, seat, where hands and   *
 *  feet go, paints, riders, price. Numbers in angka.ts, how often     *
 *  one meets them in campur.ts, engines in suara.ts.                  *
 *  Space of the bike: x to the left, y up, z ahead, metres; 0 is on   *
 *  the road under the middle.                                         *
 * ------------------------------------------------------------------ */
const CAT = ['#8f2620', '#232528', '#34557f', '#e4e2da', '#6f7a78', '#a5641f']
/** How one sits on today's scooter. */
const SKUTER: Omit<Motor, 'cat' | 'suara'> = {
  roda: { R: .27, zf: .64, zr: -.58, lebar: .1, gaya: 0 }, duduk: { y: .82, z: -.3 }, setang: { tangan: [.29, 1.035, .225], miring: -.432, kepala: [0, .66, .46] },
  kaki: { pijak: [.1, .335, .12], turun: [.29, -.1] }, standar: [.13, .24, -.2], tinggi: [1.06, .92, .86], lampu: { depan: [0, .985, .45], belakang: [0, .655, -.925] },
}
export const MOTOR2: Record<string, Motor> = {
  /** Capung 110 and Belalang 125 stay exactly as they are: their body is `scooterGeo` in vehicles.ts. */
  capung: { ...SKUTER, lama: false, cat: CAT, suara: 'matik', tadah: { sebut: 'Capung', harga: 19e3, papan: [['CAPUNG 110', 'spion kalau bisa dua'], ['MOTOR CAPUNG', 'yang remnya masih niat'], ['CAPUNG 110', 'jas hujannya boleh ditinggal']] } },
  belalang: { ...SKUTER, lama: true, cat: CAT, suara: 'matik', tadah: { sebut: 'Belalang', harga: 23e3, papan: [['BELALANG 125', 'knalpotnya yang sopan'], ['MOTOR BELALANG', 'buat anak muda yang buru-buru'], ['BELALANG 125', 'stikernya jangan lebih dari tiga']] } },
  /** Mia 160: flat floor, quick off the line. Everybody has one. */
  mia: {
    roda: { R: .258, Rb: .264, zf: .655, zr: -.62, lebar: .096 }, duduk: { y: .83, z: -.27 }, setang: { tangan: [.285, 1.02, .205], miring: -.46, kepala: [0, .66, .425] }, kaki: { pijak: [.095, .335, .13], turun: [.29, -.1] }, standar: [.12, .23, -.16], tinggi: [1.06, .9, .87], lampu: { depan: [0, .65, .6], belakang: [0, .77, -.985] },
    bonceng: { y: .89, z: -.6, pijak: [.16, .36, -.28], sering: .3 },
    spion: [[.3, 1.21, .262], [-.3, 1.21, .262]], badan: badanMia, velg: velgMia, cat: ['#232528', '#232528', '#e4e2da', '#8f2620', '#34557f', '#6f7a78', '#b9a24a'], suara: 'otomatis', tadah: { sebut: 'Mia', harga: 26e3, papan: [['MIA 160', 'joknya jangan yang sudah dipotong'], ['MOTOR MIA', 'gampang dicari, gampang hilang'], ['MIA 160', 'kunci cadangan nggak usah']] } },
  /** Tawon Klasik: steel, round lamp, spare wheel. */
  tawon: {
    roda: { R: .216, zf: .62, zr: -.62, lebar: .09 }, duduk: { y: .82, z: -.25 }, setang: { tangan: [.28, .998, .19], miring: -.43, kepala: [0, .66, .4] }, kaki: { pijak: [.115, .28, .12], turun: [.33, -.08] }, standar: [.11, .2, -.12], tinggi: [1.08, .84, .95], lampu: { depan: [0, 1.012, .39], belakang: [0, .51, -.95] },
    bonceng: { y: .835, z: -.56, pijak: [.17, .3, -.25], sering: .25 }, knalpot: [-.16, .14, -.52],
    spion: [[.25, 1.2, .25], [-.25, 1.2, .25]], badan: badanTawon, velg: velgTawon, cat: ['#7fa9a0', '#d8cdb0', '#8f2620', '#e4e2da', '#34557f', '#8a9a5b'], suara: 'duatak', asap: .35, tadah: { sebut: 'Tawon', harga: 30e3, papan: [['TAWON KLASIK', 'ban serepnya harus ikut'], ['TAWON', 'yang bunyinya masih merdu'], ['TAWON KLASIK', 'karat dikit namanya patina']] } },
  /** Tawon Lawas: rounder, older, two saddles, a little smoke. */
  'tawon-lawas': {
    roda: { R: .19, zf: .585, zr: -.6, lebar: .086 }, duduk: { y: .79, z: -.23 }, setang: { tangan: [.28, .984, .152], miring: -.43, kepala: [0, .62, .375] }, kaki: { pijak: [.105, .252, .1], turun: [.32, -.08] }, standar: [.11, .18, -.12], tinggi: [1.04, .82, .86], lampu: { depan: [0, 1, .37], belakang: [0, .5, -.89] },
    bonceng: { y: .82, z: -.6, pijak: [.2, .29, -.3], sering: .12 }, knalpot: [-.16, .12, -.52],
    spion: [[.23, 1.17, .21]], badan: badanTawonLawas, velg: velgTawonLawas, cat: ['#9db3a4', '#cfc6ad', '#7c8a92', '#a8937a'], suara: 'duatua', asap: .8, naik: [['kakek', 4], ['bapak', 4], ['montir', 1.5], ['tongkrong', 1]], tadah: { sebut: 'Tawon Lawas', harga: 38e3, papan: [['TAWON LAWAS', 'jalannya pelan, hargaku juga pelan'], ['TAWON LAWAS', 'lebih tua dari aku, lebih mahal juga'], ['TAWON TUA', 'asapnya asli, jangan diperbaiki']] } },
  /** Tawon Metik: shiny, round, parked in front of a cafe. */
  'tawon-metik': {
    roda: { R: .236, zf: .675, zr: -.655, lebar: .108 }, duduk: { y: .832, z: -.27 }, setang: { tangan: [.285, 1.01, .2], miring: -.46, kepala: [0, .66, .44] }, kaki: { pijak: [.1, .322, .12], turun: [.31, -.1] }, standar: [.13, .22, -.16], tinggi: [1.1, .87, .86], lampu: { depan: [0, 1.02, .39], belakang: [0, .67, -.95] },
    bonceng: { y: .875, z: -.59, pijak: [.15, .33, -.3], sering: .35 },
    spion: [[.27, 1.2, .262], [-.27, 1.2, .262]], badan: badanTawonMetik, velg: velgTawonMetik, cat: ['#e8a6a0', '#a9cfc0', '#f0dfb4', '#8fb8d8', '#d94f3a', '#e4e2da', '#2f6f6a'], suara: 'metik', naik: [['mahasiswa', 5], ['pasangan', 4], ['tongkrong', 2], ['wisata', 2], ['pns', 1]], tadah: { sebut: 'Tawon Metik', harga: 34e3, papan: [['TAWON METIK', 'yang belum kena hujan'], ['TAWON METIK', 'bekas mbak-mbak kafe, terawat'], ['TAWON METIK', 'warnanya boleh lucu, harganya serius']] } },
  /** Jangkrik: tall, loud, at home where there is no road. */
  jangkrik: {
    roda: { R: .335, Rb: .318, zf: .69, zr: -.655, lebar: .086 }, duduk: { y: .915, z: -.2 }, setang: { tangan: [.335, 1.13, .23], miring: -.47, kepala: [0, .8, .418] }, kaki: { pijak: [.185, .392, -.03], turun: [.27, -.02] }, standar: [.12, .3, -.14], tinggi: [1.17, .94, 1.01], lampu: { depan: [0, .91, .56], belakang: [0, .9, -.89] },
    bonceng: { y: .955, z: -.55, pijak: [.19, .45, -.35], sering: .12 },
    spion: [[.27, 1.31, .27]], badan: badanJangkrik, velg: velgJangkrik, cat: ['#d9702a', '#3f8f4c', '#d8b13a', '#2d6fb0', '#e4e2da'], suara: 'trail', naik: [['tongkrong', 4], ['montir', 3], ['petani', 3], ['mahasiswa', 2], ['jawara', 1]], tadah: { sebut: 'Jangkrik', harga: 28e3, papan: [['JANGKRIK', 'lumpurnya dibawa pulang saja'], ['MOTOR JANGKRIK', 'telinga tetangga bukan urusanku'], ['JANGKRIK', 'yang spatbornya masih dua']] } },
  /** Siluman 250: gone before you have seen it. */
  siluman: {
    roda: { R: .293, Rb: .303, zf: .695, zr: -.675, lebar: .118 }, duduk: { y: .835, z: -.33, tunduk: .5 }, setang: { tangan: [.275, .912, .335], miring: -.42, kepala: [0, .75, .46] }, kaki: { pijak: [.19, .38, -.22], turun: [.28, -.06] }, standar: [.12, .27, -.12], tinggi: [1.05, .86, .97], lampu: { depan: [0, .74, .76], belakang: [0, .93, -.96] },
    bonceng: { y: .98, z: -.68, pijak: [.19, .5, -.45], sering: .15 },
    spion: [[.315, 1.07, .45], [-.315, 1.07, .45]], badan: badanSiluman, velg: velgSiluman, cat: ['#1f7a3d', '#1b1c1f', '#8f2620', '#1f3f73', '#e4e2da'], suara: 'sport', naik: [['tongkrong', 4], ['mahasiswa', 3], ['anakbuah', 2], ['jawara', 2], ['bapak', .5]], tadah: { sebut: 'Siluman', harga: 46e3, papan: [['SILUMAN 250', 'yang punya masih nyicil, kasihan sedikit'], ['SILUMAN', 'kencang di jalan, pelan di cicilan'], ['SILUMAN 250', 'fairing utuh, akhlak bebas']] } },
  /** Menang 100: small, square tank, the village head had one. */
  menang: {
    roda: { R: .279, Rb: .285, zf: .625, zr: -.6, lebar: .076 }, duduk: { y: .845, z: -.24 }, setang: { tangan: [.305, 1.04, .205], miring: -.46, kepala: [0, .7, .385] }, kaki: { pijak: [.17, .318, .02], turun: [.3, -.05] }, standar: [.11, .26, -.12], tinggi: [1.08, .87, .85], lampu: { depan: [0, .875, .53], belakang: [0, .658, -.925] },
    bonceng: { y: .87, z: -.55, pijak: [.18, .36, -.4], sering: .25 },
    spion: [[.27, 1.225, .26], [-.27, 1.225, .26]], badan: badanMenang, velg: velgMenang, cat: ['#1b1c1f', '#1b1c1f', '#8f2620', '#34557f'], suara: 'bebek', naik: [['petani', 5], ['pns', 4], ['bapak', 4], ['kakek', 2], ['tukang', 2]], tadah: { sebut: 'Menang', harga: 22e3, papan: [['MENANG 100', 'bau pak lurah nggak papa'], ['MOTOR MENANG', 'plat merah dicat dulu'], ['MENANG 100', 'umurnya boleh, semangatnya harus']] } },
}
