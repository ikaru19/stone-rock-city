import type { Mobil } from './jenis'
import { v3 } from '../util'
import { KULIT_PRIBADI as KULIT } from './kulit-pribadi'
import { BANGUN, RODA } from './rupa-pribadi'
/* ------------------------------------------------------------------ *
 *  CARS OF THE PEOPLE. One entry each: the shape, the inside, the     *
 *  paints, who drives it and what the fence says about it. How fast   *
 *  and how heavy they are stands in angka.ts, how often one meets     *
 *  them in campur.ts. `pinjam`: borrows its shape from that key until *
 *  it has its own. How to add things: jenis.ts explains every field.  *
 * ------------------------------------------------------------------ */
/** Paints that go for anything. */
const UMUM = ['#e9ebea', '#2b2e33', '#a8adb0', '#8e1f1f', '#1f3f73', '#d9d4c6', '#5d6a55', '#c96a26', '#7f8a92', '#3f5c4c']
export const PRIBADI: Record<string, Mobil> = {
  /** Arisan: the old box on wheels that carries everybody to everything. */
  mpv: {
    spec: { L: 4.3, W: 1.7, H: 1.76, sill: .32, belt: 1.06, hood: .94, tail: 1.06, R: .335, zf: 1.42, zr: -1.22, g: [-2.0, 1.04, -1.99, .46], win: [[.92, -.02], [-.12, -.92], [-1.02, -1.88]], gaps: [.88, -.07, -.97], bow: .05, rc: .16, rl: .14, rcb: .1, rlb: .1, roof: .84, lamp: [.3, .82], pillar: 'black', arch: 'paint' },
    rias: { tisu: true }, bangun: BANGUN.mpv, roda: RODA.mpv, kulit: KULIT.mpv,
    lay: { hz: .22, hy: .67, rec: 17, wz: .42, wy: .32, tilt: .45, r: .185, pedal: .76, rows: [-.66, -1.33], cloth: '#6d6557', insert: '#8a806d', card: '#7a7160', dash: '#34322f' },
    cat: ['#e9ebea', '#1f3f73', '#5e1f28', '#a8adb0', '#2f4a3f', '#7f8a92', '#8a7d63', '#2b2e33', '#3b5f78', '#d9d4c6'] /* the paints of its day */, sopir: ['keluarga', 'bapak', 'keluarga', 'wisata', 'pasangan', 'bapak'], ikut: ['keluarga', 'ibu', 'wisata', 'pasangan'], suara: 'diesel',
    tadah: { sebut: 'Arisan', harga: 34e3, papan: [['ARISAN', 'joknya jangan ada remah rengginang'], ['MOBIL ARISAN', 'harus muat delapan, sembilan kalau rukun'], ['ARISAN', 'yang belum lunas juga boleh']] },
  },
  /** Arisan GT: seven seats in a car for four. */
  gt: {
    spec: { L: 4.05, W: 1.66, H: 1.61, sill: .27, belt: 1.02, hood: .93, tail: 1.1, R: .29, zf: 1.27, zr: -1.25, g: [-1.86, 1.2, -1.84, .34], win: [[1.04, -.04], [-.14, -.94], [-1.06, -1.66]], gaps: [.9, -.09, -.99], bow: .12, rc: .3, rl: .28, rcb: .22, rlb: .18, roof: .78, lamp: [.3, .82], pillar: 'black', arch: 'paint' },
    bangun: BANGUN.gt, roda: RODA.gt, kulit: KULIT.gt, lay: { hz: .24, hy: .645, rec: 17, wz: .42, wy: .32, tilt: .45, r: .18, pedal: .76, rows: [-.6, -1.24], cloth: '#4a4c50', insert: '#5b5d61', card: '#55575b', dash: '#2a2b2d' },
    cat: ['#e9ebea', '#e9ebea', '#a8adb0', '#7f8a92', '#8e1f1f', '#c96a26', '#2b2e33'], sopir: ['keluarga', 'bapak', 'pasangan', 'pns', 'mahasiswa'], ikut: ['keluarga', 'ibu', 'pasangan'], suara: 'halus',
    tadah: { sebut: 'Arisan GT', harga: 31e3, papan: [['ARISAN GT', 'tujuh kursi, enam lutut'], ['ARISAN GT', 'cicilan sisa sedikit juga boleh'], ['MOBIL GT', 'GT itu Gampang Terisi']] },
  },
  /** Arisan Reborn: long, and proud of it. */
  reborn: {
    spec: { L: 4.7, W: 1.8, H: 1.79, sill: .3, belt: 1.12, hood: 1, tail: 1.22, R: .345, zf: 1.42, zr: -1.33, g: [-2.1, 1.42, -2.08, .4], win: [[1.2, -.06], [-.17, -1.08], [-1.21, -1.94]], gaps: [1, -.115, -1.145], bow: .16, rc: .34, rl: .42, rcb: .28, rlb: .24, roof: .77, lamp: [.3, .82], pillar: 'black', arch: 'paint' },
    bangun: BANGUN.reborn, roda: RODA.reborn, kulit: KULIT.reborn, lay: { hz: .24, hy: .74, rec: 18, wz: .43, wy: .32, tilt: .43, r: .185, pedal: .78, rows: [-.68, -1.46], cloth: '#8d8370', insert: '#a0957f', card: '#978b75', dash: '#3a352f' },
    cat: ['#e9ebea', '#2b2e33', '#a8adb0', '#5b4a3c', '#7f8a92', '#e9ebea'], sopir: ['bapak', 'keluarga', 'wisata', 'pns', 'keluarga'], ikut: ['keluarga', 'ibu', 'wisata', 'pasangan'], suara: 'diesel',
    tadah: { sebut: 'Arisan Reborn', harga: 42e3, papan: [['ARISAN REBORN', 'lahir kembali, suratnya belum'], ['REBORN', 'yang joknya masih dibungkus plastik'], ['ARISAN REBORN', 'jangan yang ada stiker kantornya']] },
  },
  /** Kutilang: small, eager, and it crumples like paper. */
  hatch: {
    spec: { L: 3.62, W: 1.68, H: 1.49, sill: .23, belt: .96, hood: .885, tail: 1.08, R: .29, zf: 1.1, zr: -1.24, g: [-1.62, .98, -1.56, .22], win: [[.86, -.16], [-.25, -1.04]], gaps: [.78, -.205, -1.0], bow: .16, rc: .36, rl: .36, rcb: .28, rlb: .22, roof: .75, lamp: [.22, .86], pillar: 'black', arch: 'paint' },
    rias: { rak: true }, bangun: BANGUN.hatch, roda: RODA.hatch, kulit: KULIT.hatch,
    lay: { hz: .1, hy: .53, rec: 21, wz: .43, wy: .32, tilt: .42, r: .18, pedal: .8, rows: [-.68], cloth: '#3a3d42', insert: '#7a2f2c', card: '#45484d', dash: '#26282b' },
    cat: ['#e9ebea', '#c96a26', '#8e1f1f', '#d8b13a', '#1f3f73', '#a8adb0', '#2b2e33', '#3f5c4c'], sopir: ['mahasiswa', 'pasangan', 'wisata', 'bapak', 'pns', 'tongkrong'], ikut: ['pasangan', 'mahasiswa', 'wisata'], suara: 'bensin',
    tadah: { sebut: 'Kutilang', harga: 28e3, papan: [['KUTILANG', 'warna bebas, asal masih bisa belok'], ['MOBIL KUTILANG', 'buat anak kos yang punya cita-cita'], ['KUTILANG', 'kecil nggak papa, parkirnya gampang']] },
  },
  /** Pejabat: stays as it is. */
  sedan: {
    spec: { L: 4.45, W: 1.72, H: 1.42, sill: .22, belt: .88, hood: .76, tail: .93, R: .31, zf: 1.38, zr: -1.3, g: [-1.56, .98, -.86, .1], win: [[.82, -.12], [-.21, -1.06]], gaps: [.92, -.165, -1.06], bow: .1, rc: .32, rl: .34, rcb: .3, rlb: .3, roof: .73, lamp: [.2, .84], pillar: 'paint', arch: 'paint', boot: true },
    rias: { kisi: 'tegak', lebar: .26 },
    lay: { hz: .06, hy: .49, rec: 25, wz: .44, wy: .325, tilt: .4, r: .185, pedal: .84, rows: [-.72], cloth: '#7b654c', insert: '#94795a', card: '#806a52', dash: '#2c2826' },
    cat: UMUM, sopir: ['calon', 'bandar', 'bapak', 'pns', 'pengawal'], ikut: ['pengawal', 'bapak', 'calon'], suara: 'bensin',
    tadah: { sebut: 'Pejabat', harga: 36e3, papan: [['PEJABAT', 'mobilnya saja, orangnya jangan ikut'], ['SEDAN PEJABAT', 'kaca gelap boleh, masa lalu gelap wajib'], ['PEJABAT', 'map di dasbor tolong dibuang dulu']] },
  },
  /** Arogan: the road is his, and he sits on your bumper to say so. */
  suv: {
    spec: { L: 4.68, W: 1.8, H: 1.84, sill: .42, belt: 1.18, hood: 1.1, tail: 1.24, R: .385, zf: 1.4, zr: -1.34, g: [-2.1, 1, -2.02, .28], win: [[.86, -.1], [-.21, -1.02], [-1.24, -1.9]], gaps: [.8, -.155, -1.12], bow: .13, rc: .3, rl: .3, rcb: .24, rlb: .2, roof: .77, lamp: [.3, .82], pillar: 'black', arch: 'paint', tyre: .23 },
    bangun: BANGUN.suv, roda: RODA.suv, kulit: KULIT.suv, lay: { hz: .1, hy: .82, rec: 18, wz: .43, wy: .32, tilt: .43, r: .19, pedal: .78, rows: [-.74, -1.46], cloth: '#2f2c2a', insert: '#45403b', card: '#3a3633', dash: '#1f1f21' },
    cat: ['#e9ebea', '#e9ebea', '#1b1c1f', '#2b2e33', '#a8adb0'], sopir: ['bandar', 'calon', 'pengawal', 'bapak', 'wisata'], ikut: ['pengawal', 'pasangan', 'keluarga'], mepet: .45, suara: 'diesel',
    tadah: { sebut: 'Arogan', harga: 52e3, papan: [['AROGAN', 'yang biasa mepet, sekarang dipepet'], ['MOBIL AROGAN', 'klaksonnya boleh sudah capek'], ['AROGAN', 'strobo dilepas dulu']] },
  },
  /** Wedhus: small, square, and up every hill before you. */
  jip: {
    spec: { L: 3.21, W: 1.52, H: 1.675, sill: .46, belt: 1.167, hood: 1.066, tail: 1.167, R: .318, zf: 1.08, zr: -.95, g: [-1.56, .45, -1.56, .225], win: [[.33, -.46], [-.59, -1.46]], gaps: [.36, -.52], bow: .02, rc: .1, rl: .07, rcb: .07, rlb: .06, roof: .86, lamp: [.3, .82], pillar: 'paint', arch: 'paint', tyre: .2 },
    bangun: BANGUN.jip, roda: RODA.jip, kulit: KULIT.jip, lay: { hz: -.16, hy: .725, rec: 14, wz: .41, wy: .32, tilt: .5, r: .185, pedal: .72, rows: [-.92], cloth: '#4a4d44', insert: '#5b5f52', card: '#4d5047', dash: '#24262a' },
    isi: (t, _s, l) => { t.bar(v3(-.02, .55, l.hz + .3), v3(-.1, .9, l.hz + .2), .012, '#8b8f92'); t.ball(-.1, .92, l.hz + .2, .024, .028, '#17181a'); t.bar(v3(.06, .55, l.hz + .28), v3(.05, .8, l.hz + .22), .011, '#8b8f92'); t.ball(.05, .82, l.hz + .22, .022, .024, '#17181a') } /* a second stick, for the front wheels */,
    cat: ['#3f5c4c', '#d9d4c6', '#8e1f1f', '#e9ebea', '#1f3f73', '#c96a26', '#5d6a55'], sopir: ['petani', 'montir', 'wisata', 'tongkrong', 'bapak'], ikut: ['petani', 'pasangan', 'wisata'], suara: 'bensin',
    tadah: { sebut: 'Wedhus', harga: 39e3, papan: [['WEDHUS', 'yang nggak takut tanjakan'], ['JIP WEDHUS', 'lumpurnya jangan dicuci, itu bukti'], ['WEDHUS', 'atap bocor nggak papa, malah asli']] },
  },
}
