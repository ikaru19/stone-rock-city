import type { Shell, Spec } from '../vehicles'
import type { Tukang } from '../dinas-bodi'
import type { Lampu } from './jenis'
import { P2, v3 } from '../util'
import { Badan, bulat, bundar, besar, velg } from './bodi-pribadi'
/* ------------------------------------------------------------------ *
 *  THE CARS OF THE PEOPLE, one function each: how nose, tail and      *
 *  flanks run, and what is laid on them. Heights in metres above the  *
 *  road; u is metres from the middle of the nose or tail round the    *
 *  corner. Left half first, then `cermin`, then what is there once.   *
 * ------------------------------------------------------------------ */
type Bangun = (b: Shell, s: Spec, t: Tukang) => Lampu
const HITAM = '#141517', PLASTIK = '#2a2c2e', KROM = '#c4c8cb', PERAK = '#8d9397', AMBER = '#ee8f22', MERAH = '#c8201b'

/** Arisan: a box, and behind it a smaller box with the spare wheel. */
const mpv: Bangun = (b, s, t) => {
  const k = new Badan(b, s, {
    muka: [[.3, .05], [.36, .02], [.58, .02], [.62, .03], [.84, .05], [.9, .085], [.95, .15]], pantat: [[.3, .06], [.4, .02], [.6, 0], [1, .015], [1.06, .03]], sisi: [[0, .05], [.1, .012], [.42, 0], [.62, .002], [.66, .014], [.94, .02], [1, .034]],
    baris: [0, .1, .36, .63, .665, .93, 1], belah: [.3, .52], kap: 1.7, lengkung: .03, tutup: .06, busurKaca: [.09, .035], atap: [.03, .02, 3], tepi: [.07, .034], kubah: .024, cembung: .01, atas: .89, busur: 2.7, bibir: .022, lebarBibir: .16, plastik: 1, gerbang: .62, lipat: 26,
  })
  // square lamps with the blinker round the corner, black grille between them
  k.tempel('muka', [[0, .625], [.9, .625], [.9, .815], [0, .815]], 'trim', HITAM, .003); k.tempel('muka', bulat([[.43, .64], [.68, .64], [.68, .8], [.43, .8]], .02), 'trim', '#b9bfc2', .006); k.tempel('muka', bulat([[.45, .655], [.66, .655], [.66, .785], [.45, .785]], .03), 'head', '', .012)
  k.tempel('muka', [[.7, .64], [.885, .64], [.885, .8], [.7, .8]], 'trim', AMBER, .008)
  k.tempel('pantat', [[.66, .6], [.86, .6], [.86, .94], [.66, .94]], 'trim', HITAM, .003); k.tempel('pantat', [[.67, .73], [.85, .73], [.85, .93], [.67, .93]], 'tail', MERAH, .01); k.tempel('pantat', [[.67, .67], [.85, .67], [.85, .72], [.67, .72]], 'trim', AMBER, .01); k.tempel('pantat', [[.67, .61], [.85, .61], [.85, .66], [.67, .66]], 'trim', '#e4e6e2', .01)
  k.tempel('sisi', [[1.02, .6], [-.84, .6], [-.84, .55], [1.02, .55]], 'trim', PLASTIK, .012); k.spion(s.g[1] - .24, false, .085, .062); k.gagang('#1d1e20'); k.karpet([s.zf - .47, s.zr - .47]); k.talang(); k.cermin()
  k.sapu('muka', .96, [[-.03, .36], [.08, .375], [.085, .51], [.035, .55], [-.03, .55]], '#2b2d30'); k.sapu('pantat', .95, [[-.03, .36], [.09, .375], [.095, .51], [.05, .55], [-.03, .55]], '#2b2d30')
  for (const y of [.66, .695, .73, .765]) k.sapu('muka', .41, [[0, y - .008], [.014, y], [0, y + .008]], '#565b5f'); k.sapu('muka', .41, [[0, .788], [.02, .799], [0, .809]], KROM)
  k.serep(-.14, .86, .315, .17, true); k.wiper(); k.pelat(.46, .46, .32, [.1, .108]); k.ekor({ antena: [.62, .5] })
  return k.jadi({ head: v3(.56, .72, s.L / 2 - .06), tail: v3(.76, .8, -s.L / 2 + .02) })
}
/** Three things every modern front has: a dark frame, something that shines in it, and the light itself. */
const lampu = (k: Badan, p: P2[], bulatan: [u: number, y: number, r: number][], dasar = '#1d2023', isi = '#7f888e') => { k.tempel('muka', p, 'trim', dasar, .003); k.tempel('muka', besar(p, .9, .8), 'trim', isi, .006); for (const [u, y, r] of bulatan) k.tempel('muka', bundar(u, y, r, 8), 'head', '', .012) }

/** A tail lamp with a dark edge, so that a red car has one too. */
const merah = (k: Badan, p: P2[], up = .012) => { k.tempel('pantat', besar(p, 1.05, 1.09), 'trim', HITAM, .003); k.tempel('pantat', p, 'tail', MERAH, up) }

/** Arisan Reborn: a long glasshouse that starts over the front wheels, and a grille as wide as its opinion of itself. */
const reborn: Bangun = (b, s, t) => {
  const k = new Badan(b, s, {
    muka: [[.26, .1], [.34, .03], [.46, 0], [.62, .005], [.78, .035], [.9, .09], [1, .2], [1.04, .28]], pantat: [[.26, .08], [.36, .02], [.62, 0], [.68, .035], [1.05, .05], [1.22, .1]], sisi: [[0, .055], [.08, .015], [.24, .002], [.5, .014], [.76, .002], [.8, .003], [.9, .022], [1, .041]],
    baris: [0, .08, .3, .54, .77, .81, .92, 1], belah: [.24, .46], kap: 1.55, lengkung: .06, busurKaca: [.2, .1], atap: [.05, .07, 2.6], tepi: [.11, .04], kubah: .03, cembung: .026, atas: .885, kaca: [[1.2, .055], [-1.1, .055], [-1.22, .07], [-1.92, .24]], bibir: .02, lebarBibir: .24, gerbang: .6, garis: KROM,
  })
  k.tempel('muka', [[0, .56], [.34, .56], [.45, .8], [.37, .925], [0, .935]], 'trim', HITAM, .003); k.tempel('muka', [[0, .33], [.5, .33], [.4, .53], [0, .53]], 'trim', HITAM, .003)
  const l: P2[] = [[.42, .8], [.56, .785], [.9, .845], [1.1, .965], [1, .985], [.5, .905]]; lampu(k, l, [[.62, .845, .042], [.76, .87, .036]]); k.tempel('muka', [[.92, .885], [1.04, .952], [.98, .965], [.9, .945]], 'trim', AMBER, .009)
  k.tempel('muka', [[.62, .36], [.94, .4], [.98, .58], [.76, .53]], 'trim', HITAM, .003); k.tempel('muka', bundar(.8, .455, .045, 8), 'trim', '#dfe5e6', .01)
  merah(k, [[.46, 1.06], [1.04, 1.06], [1.04, 1.2], [.52, 1.2]]); merah(k, [[.74, .84], [1, .84], [1.04, 1.06], [.68, 1.06]]); k.tempel('pantat', [[.76, .96], [1, .96], [1.02, 1.03], [.73, 1.03]], 'trim', '#e4e6e2', .015); k.tempel('pantat', [[0, 1.075], [.46, 1.075], [.48, 1.115], [0, 1.115]], 'trim', KROM, .01); k.tempel('pantat', [[.66, .4], [.9, .4], [.9, .44], [.66, .44]], 'tail', MERAH, .006)
  k.spion(s.gaps[0] - .1, true, .1, .07, .12); k.gagang(KROM, .15); k.cermin()
  for (const [y, h] of [[.875, .017], [.8, .017]]) k.sapu('muka', .46, [[0, y - h], [.022, y - h * .8], [.026, y + h * .4], [0, y + h]], KROM); for (const y of [.745, .7, .655, .61]) k.sapu('muka', .4 - (.745 - y) * .3, [[0, y - .008], [.01, y], [0, y + .008]], '#4a4f53'); for (const y of [.48, .43, .38]) k.sapu('muka', .42, [[0, y - .008], [.01, y], [0, y + .008]], '#3b4044')
  k.sayap(.14, .04); k.wiper([[.02, -.62], [.62, .03]]); k.pelat(.585, .9, 0, [.014, .012]); k.ekor({ wiper: true })
  return k.jadi({ head: v3(.66, .85, s.L / 2 - .16), tail: v3(.76, 1.06, -s.L / 2 + .06) })
}

/** Kutilang: hardly any nose, eyes up to the wheels, and a tail that is one big window. */
const hatch: Bangun = (b, s, t) => {
  const k = new Badan(b, s, {
    muka: [[.22, .08], [.3, .02], [.42, 0], [.6, .008], [.74, .035], [.84, .085], [.9, .17], [.93, .25]], pantat: [[.22, .07], [.3, .02], [.52, 0], [.6, .005], [.66, .035], [1.06, .06]], sisi: [[0, .05], [.09, .012], [.22, 0], [.48, .026], [.72, .004], [.76, .004], [.88, .022], [1, .041]],
    baris: [0, .09, .28, .5, .73, .77, .9, 1], belah: [.2, .38], kap: 1.4, lengkung: .06, busurKaca: [.22, .09], atap: [.05, .08, 2.3], tepi: [.12, .042], cembung: .024, kaca: [[.9, .055], [-.3, .055], [-1.02, .22]], bibir: .018, lebarBibir: .24, gerbang: .62,
  })
  k.tempel('muka', [[0, .68], [.36, .685], [.41, .775], [0, .785]], 'trim', HITAM, .003); k.tempel('muka', [[0, .29], [.56, .29], [.42, .5], [0, .5]], 'trim', HITAM, .003)
  lampu(k, [[.4, .685], [.62, .66], [.98, .75], [1.16, .91], [.96, .89], [.5, .795]], [[.6, .73, .05], [.77, .77, .042]]); k.tempel('muka', [[.92, .785], [1.08, .88], [.96, .868], [.9, .835]], 'trim', AMBER, .009)
  k.tempel('muka', [[.62, .33], [.86, .36], [.86, .47], [.66, .47]], 'trim', HITAM, .003); k.tempel('muka', bundar(.75, .405, .042, 8), 'trim', '#dfe5e6', .01)
  k.tempel('pantat', [[0, .82], [.56, .82], [.6, 1.075], [0, 1.075]], 'trim', '#0f1113', .005); merah(k, [[.6, .74], [.8, .7], [.98, .8], [1.02, 1.06], [.64, 1.06]]); k.tempel('pantat', [[.7, .8], [.9, .84], [.92, .92], [.7, .9]], 'trim', '#e4e6e2', .015); k.tempel('pantat', [[.72, .74], [.8, .72], [.93, .79], [.92, .83], [.72, .79]], 'trim', AMBER, .015)
  k.tempel('pantat', [[0, .3], [.4, .3], [.44, .4], [0, .4]], 'trim', PLASTIK, .003)
  k.spion(s.gaps[0] - .08, true, .095, .066, .11); k.gagang(null, .13); k.cermin(); k.sapu('muka', .39, [[0, .715], [.024, .719], [.026, .742], [0, .75]], KROM); for (const y of [.45, .4, .35]) k.sapu('muka', .42, [[0, y - .008], [.01, y], [0, y + .008]], '#3b4044')
  k.sayap(.12, .035); k.wiper(); k.pelat(.575, .67, 0, [.012, .012]); k.ekor({ wiper: true, antena: [0, -1.1] })
  return k.jadi({ head: v3(.62, .71, s.L / 2 - .14), tail: v3(.74, .88, -s.L / 2 + .1) })
}

/** Arisan GT: narrow, tall, a short snout with a mouth that is much too big for it. */
const gt: Bangun = (b, s, t) => {
  const k = new Badan(b, s, {
    muka: [[.26, .08], [.33, .02], [.48, 0], [.68, .012], [.83, .045], [.93, .115], [.99, .21]], pantat: [[.26, .06], [.34, .015], [.6, 0], [.66, .025], [1.08, .045]], sisi: [[0, .045], [.09, .01], [.25, 0], [.5, .02], [.75, .004], [.79, .004], [.9, .022], [1, .04]],
    baris: [0, .09, .3, .52, .76, .8, .92, 1], belah: [.22, .4], kap: 1.3, lengkung: .055, busurKaca: [.2, .08], atap: [.045, .06, 2.6], tepi: [.1, .04], cembung: .02, atas: .885, kaca: [[1.06, .055], [-.95, .055], [-1.08, .1], [-1.62, .34]], bibir: .016, lebarBibir: .22, gerbang: .58,
  })
  k.tempel('muka', [[0, .75], [.38, .75], [.43, .87], [0, .88]], 'trim', HITAM, .003); k.tempel('muka', [[0, .33], [.54, .33], [.38, .66], [0, .66]], 'trim', HITAM, .003)
  lampu(k, [[.42, .74], [.62, .72], [.92, .775], [1.04, .91], [.95, .935], [.48, .875]], [[.58, .795, .05], [.74, .82, .042]]); k.tempel('muka', [[.86, .8], [.98, .895], [.92, .91], [.85, .892]], 'trim', AMBER, .009)
  k.tempel('muka', [[.64, .36], [.86, .39], [.88, .58], [.72, .55]], 'trim', HITAM, .003); k.tempel('muka', bundar(.78, .44, .04, 8), 'trim', '#dfe5e6', .01)
  merah(k, [[.6, .78], [.86, .76], [.92, 1.06], [.62, 1.06]]); merah(k, [[.46, .96], [.62, .96], [.62, 1.06], [.5, 1.06]]); k.tempel('pantat', [[.66, .82], [.84, .81], [.85, .88], [.66, .88]], 'trim', '#e4e6e2', .015); k.tempel('pantat', [[0, .97], [.46, .97], [.48, 1.005], [0, 1.005]], 'trim', KROM, .01)
  k.spion(s.gaps[0] - .08, true, .092, .066, .11); k.gagang(null, .13); k.cermin(); k.sapu('muka', .44, [[0, .787], [.024, .792], [.026, .828], [0, .836]], KROM); for (const y of [.62, .56, .5, .44, .38]) k.sapu('muka', .37 + (.62 - y) * .4, [[0, y - .009], [.012, y], [0, y + .009]], '#454a4e')
  k.sayap(.12, .035); k.wiper(); k.pelat(.52, .84, 0, [.016, .012]); k.ekor({ wiper: true, antena: [.5, .2] })
  return k.jadi({ head: v3(.64, .79, s.L / 2 - .12), tail: v3(.74, .92, -s.L / 2 + .05) })
}

/** Arogan: high on big wheels, shoulders out, nostril in the bonnet. */
const suv: Bangun = (b, s, t) => {
  const k = new Badan(b, s, {
    muka: [[.42, .14], [.5, .05], [.6, 0], [.8, .005], [1, .04], [1.1, .1], [1.16, .2]], pantat: [[.42, .08], [.5, .02], [.72, 0], [.78, .03], [1.24, .06]], sisi: [[0, .05], [.09, .012], [.3, .008], [.52, .02], [.78, .004], [.82, .004], [.92, .022], [1, .041]],
    baris: [0, .1, .5, .79, .83, .93, 1], belah: [.24, .42], kap: 1.7, lengkung: .04, tonjol: [.36, .03], tutup: .05, busurKaca: [.17, .07], atap: [.04, .05, 2.6], tepi: [.1, .04], cembung: .02, atas: .875, kaca: [[.9, .055], [-1.02, .055], [-1.24, .12], [-1.86, .28]], tiangCat: [false, true], busur: 2.2, bibir: .045, lebarBibir: .3, gerbang: .62, garis: KROM,
  })
  k.tempel('muka', [[0, .74], [.33, .74], [.45, .95], [.4, 1.05], [0, 1.06]], 'trim', KROM, .006); k.tempel('muka', [[0, .765], [.315, .765], [.42, .95], [.38, 1.03], [0, 1.035]], 'trim', HITAM, .009); k.tempel('muka', [[0, .56], [.5, .56], [.44, .68], [0, .68]], 'trim', HITAM, .003); k.tempel('muka', [[0, .44], [.4, .44], [.5, .54], [0, .54]], 'trim', '#9aa0a3', .008)
  lampu(k, [[.48, .9], [.62, .87], [.94, .92], [1.1, 1.05], [.98, 1.08], [.5, 1.02]], [[.63, .95, .055], [.79, .975, .045]]); k.tempel('muka', [[.88, .945], [1.03, 1.045], [.96, 1.06], [.87, 1.045]], 'trim', AMBER, .009)
  k.tempel('muka', [[.6, .55], [.88, .57], [.88, .72], [.64, .7]], 'trim', HITAM, .003); k.tempel('muka', bundar(.75, .635, .055, 8), 'trim', '#dfe5e6', .012)
  merah(k, [[.6, .96], [.92, .94], [.98, 1.22], [.62, 1.22]], .014); k.tempel('pantat', [[.65, 1.0], [.9, .99], [.92, 1.07], [.65, 1.07]], 'trim', '#e4e6e2', .017); k.tempel('pantat', [[0, 1.1], [.6, 1.1], [.6, 1.16], [0, 1.16]], 'trim', KROM, .012); k.tempel('pantat', [[0, .46], [.62, .46], [.7, .56], [0, .56]], 'trim', PLASTIK, .004)
  k.spion(s.gaps[0] - .1, true, .115, .085, .14); k.gagang(KROM, .16); k.rel(PERAK, .1, -1.6, .88); t.box(.8, .93, .38, .43, -.8, .86, PLASTIK); t.box(.8, .915, .43, .437, -.76, .82, '#8d9397'); k.cermin()
  for (const y of [.97, .9, .83]) k.sapu('muka', .4 - Math.max(0, .95 - y) * .5, [[.004, y - .02], [.034, y - .002], [.004, y + .018]], KROM)
  { const y = s.belt - .02; t.slab([[1.12, y], [1.62, y - .03], [1.6, y + .06], [1.16, y + .075]], -.2, .2, '', 'paint'); t.box(-.17, .17, y - .005, y + .045, 1.6, 1.622, HITAM) }
  k.sayap(.16, .045); k.wiper([[.02, -.56], [.6, .03]]); k.pelat(.62, .86, 0, [.016, .014]); k.ekor({ wiper: true })
  return k.jadi({ head: v3(.7, .96, s.L / 2 - .16), tail: v3(.78, 1.1, -s.L / 2 + .07) })
}

/** Wedhus: drawn with a ruler, one round eye on each side. */
const jip: Bangun = (b, s, t) => {
  const k = new Badan(b, s, {
    muka: [[.44, .01], [.5, 0], [.84, 0], [.93, .012], [1, .035], [1.05, .08], [1.09, .15]], pantat: [[.44, .01], [.6, 0], [1.1, 0], [1.17, .008]], sisi: [[0, .02], [.05, 0], [.7, 0], [.76, .01], [.8, .024], [1, .041]],
    baris: [0, .06, .4, .7, .78, .9, 1], belah: [.3, .52], kap: .4, lengkung: .02, tonjol: [.4, .014], tutup: .05, busurKaca: [.03, .015], atap: [.02, .015, 4], tepi: [.07, .034], kubah: .022, cembung: .006, atas: .82, busur: 2.2, bibir: .012, plastik: 0, gerbang: .56, tiangCat: [true], lipat: 24,
  })
  k.tempel('muka', [[0, .71], [.66, .71], [.66, .96], [0, .96]], 'trim', HITAM, .003); k.tempel('muka', bundar(.49, .835, .112, 12), 'trim', KROM, .012); k.tempel('muka', bundar(.49, .835, .092, 12), 'head', '', .022); k.tempel('muka', [[.69, .76], [.78, .76], [.78, .9], [.69, .9]], 'trim', AMBER, .012)
  k.tempel('sisi', bundar(1.42, .84, .03, 7), 'trim', AMBER, .012); k.tempel('pantat', [[.54, .68], [.7, .68], [.7, .84], [.54, .84]], 'trim', HITAM, .004); k.tempel('pantat', [[.55, .76], [.69, .76], [.69, .83], [.55, .83]], 'tail', MERAH, .02); k.tempel('pantat', [[.55, .69], [.69, .69], [.69, .75], [.55, .75]], 'trim', AMBER, .02)
  for (const y of [.62, .98]) t.box(s.W / 2 - .01, s.W / 2 + .012, y - .03, y + .03, s.gaps[0] - .03, s.gaps[0] + .05, '', 'paint'); k.spion(s.g[1] - .17, false, .075, .065, .07); k.gagang('#1d1e20', .16); k.karpet([s.zr - .46], .18); k.talang(); k.cermin()
  for (const y of [.75, .79, .835, .88, .92]) k.sapu('muka', .37, [[0, y - .009], [.016, y], [0, y + .009]], '#6d7276')
  k.sapu('muka', .74, [[.02, .46], [.09, .47], [.1, .5], [.1, .57], [.09, .6], [.02, .61]], '#3a3d40'); k.sapu('pantat', .74, [[-.01, .39], [.06, .4], [.07, .43], [.07, .48], [.06, .51], [-.01, .52]], '#3a3d40')
  for (const z of [s.zf, s.zr]) { t.bar(v3(-.5, .31, z), v3(.5, .31, z), .035, '#2a2c2e', 6); t.ball(z > 0 ? .16 : 0, .31, z, .1, .11, '#33363a', 7) } k.serep(0, 1, .33, .18, false, .05); k.wiper([[.04, -.44], [.5, .06]]); k.pelat(.535, .47, .46, [.112, .082]); k.ekor({ antena: [.6, .34], pipa: .5 })
  return k.jadi({ head: v3(.49, .835, s.L / 2), tail: v3(.62, .79, -s.L / 2) })
}
export const BANGUN: Record<string, Bangun> = { mpv, reborn, hatch, gt, suv, jip }
export const RODA: Record<string, (b: Shell, R: number, w: number) => void> = {
  mpv: (b, R, w) => velg(b, R, w, { r: .64, lubang: 8, c: '#a9aeb1' }),
  reborn: (b, R, w) => velg(b, R, w, { r: .7, jari: 5, kembar: .2, lebar: .15, c: '#aeb3b6' }),
  hatch: (b, R, w) => velg(b, R, w, { r: .69, jari: 7, lebar: .17, c: '#b9bdc0' }),
  gt: (b, R, w) => velg(b, R, w, { r: .68, jari: 8, lebar: .15, c: '#a9aeb1' }),
  suv: (b, R, w) => velg(b, R, w, { r: .67, jari: 6, lebar: .3, c: '#b4b9bc' }),
  jip: (b, R, w) => velg(b, R, w, { r: .62, lubang: 6, c: '#d4d3cb', kotak: 12, pusat: '#5a5e61' }),
}
