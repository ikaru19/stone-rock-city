import { Rng, clamp, lerp } from '../util'
import type { HeadShape } from './body'
import type { FaceLook } from './paint'
import type { Colours, Paints, Recipe, Years } from './types'

/* ------------------------------------------------------------------ *
 *  THE BOX OF PARTS: builds, faces, ages, and who gets which.         *
 * ------------------------------------------------------------------ */
/** Heights at which every body is measured, from the thigh to the neck. */
export const LEVEL = [.80, .87, .94, 1.01, 1.08, 1.16, 1.24, 1.31, 1.375, 1.425, 1.465]
type Build = { /** half width, front and back at each level */ x: number[]; f: number[]; b: number[]; z: number[]; ax: number; arm: number; leg: number; neck: number; hand: number; /** height against the type */ tall: number; /** face fuller (1) or leaner (-1) */ fat: number; look: number }
const Z0 = [0, 0, 0, 0, .001, .001, -.002, -.006, -.012, -.018, -.02]
export const BUILDS = {
  kurus: { x: [.162, .16, .152, .148, .15, .155, .162, .165, .155, .12, .08], f: [.108, .11, .11, .11, .112, .114, .114, .108, .09, .068, .056], b: [.122, .12, .114, .108, .106, .112, .12, .124, .115, .096, .078], z: Z0, ax: .168, arm: .87, leg: .9, neck: .05, hand: 1.04, tall: 1.02, fat: -1, look: .86 },
  sedang: { x: [.178, .176, .168, .165, .169, .175, .183, .185, .174, .136, .086], f: [.122, .124, .124, .127, .131, .132, .131, .123, .102, .076, .06], b: [.138, .136, .128, .121, .118, .123, .132, .136, .126, .104, .082], z: Z0, ax: .183, arm: 1, leg: 1, neck: .058, hand: 1.1, tall: 1, fat: 0, look: 1 },
  tegap: { x: [.192, .19, .182, .18, .186, .197, .21, .214, .204, .164, .1], f: [.13, .134, .134, .137, .141, .145, .147, .139, .115, .087, .066], b: [.148, .146, .138, .13, .128, .137, .148, .153, .141, .118, .091], z: Z0, ax: .205, arm: 1.15, leg: 1.08, neck: .068, hand: 1.18, tall: 1.015, fat: 0, look: 1.14 },
  gempal: { x: [.19, .194, .197, .205, .206, .198, .187, .179, .167, .135, .092], f: [.136, .146, .178, .212, .22, .205, .174, .14, .11, .085, .067], b: [.142, .142, .136, .132, .13, .129, .129, .13, .124, .107, .086], z: Z0, ax: .181, arm: 1.07, leg: 1.05, neck: .062, hand: 1.12, tall: .975, fat: 1, look: 1.24 },
  ringkih: { x: [.16, .157, .15, .147, .149, .153, .158, .158, .148, .116, .078], f: [.112, .114, .116, .119, .12, .114, .106, .098, .082, .064, .053], b: [.12, .118, .112, .111, .117, .129, .144, .148, .136, .111, .083], z: Z0, ax: .163, arm: .85, leg: .87, neck: .05, hand: 1.05, tall: .97, fat: -1, look: .88 },
  /** children: a barrel with small shoulders, everything short and round */
  kecil: { x: [.156, .156, .154, .154, .154, .153, .153, .15, .139, .11, .074], f: [.122, .126, .132, .136, .133, .126, .115, .104, .087, .067, .053], b: [.128, .122, .115, .113, .113, .115, .117, .115, .105, .089, .071], z: Z0, ax: .152, arm: 1, leg: 1.02, neck: .047, hand: 1.12, tall: 1, fat: 1, look: .95 },
  /** the gym: a wedge with arms as thick as thighs, on legs that are always due tomorrow */
  kekar: { x: [.17, .17, .167, .168, .182, .21, .238, .246, .234, .186, .114], f: [.118, .12, .122, .125, .134, .152, .172, .17, .14, .1, .076], b: [.14, .136, .127, .122, .125, .146, .168, .176, .163, .134, .102], z: Z0, ax: .232, arm: 1.44, leg: .9, neck: .079, hand: 1.24, tall: 1, fat: 0, look: 1.24 },
  /** the same, but this month everything counts as protein */
  bulking: { x: [.186, .19, .194, .2, .208, .222, .238, .24, .226, .18, .114], f: [.13, .14, .168, .192, .2, .196, .184, .166, .135, .1, .077], b: [.146, .144, .136, .132, .134, .148, .162, .168, .157, .13, .101], z: Z0, ax: .228, arm: 1.42, leg: .97, neck: .078, hand: 1.24, tall: .99, fat: .8, look: 1.28 },
} satisfies Record<string, Build>
export type BuildName = keyof typeof BUILDS
/** A build as numbers for this person: women get wider hips, a waist and narrower shoulders. */
export type Body = Build & { female: boolean }
const HER = { x: [1.06, 1.05, 1.02, .95, .92, .93, .94, .92, .9, .9, .93], f: [0, 0, 0, 0, 0, .006, .02, .012, .003, 0, 0] }
export function bodyOf(q: Paints): Body {
  const k: Build = BUILDS[q.build]; if (!q.female || q.build === 'kecil') return { ...k, female: q.female }; if (q.years === 'anak') return { ...k, female: true, ax: k.ax * .95, x: k.x.map(v => v * .97), arm: k.arm * .95, neck: k.neck * .9 }
  return { ...k, female: true, x: k.x.map((v, i) => v * HER.x[i]), f: k.f.map((v, i) => v * .97 + HER.f[i]), b: k.b.map((v, i) => v * (i < 3 ? 1.05 : .93)), ax: k.ax * .915, arm: k.arm * .92, leg: k.leg * .97, neck: k.neck * .84, hand: k.hand * .93 }
}
/** Width, front and back of a body at any height. */
export function girth(k: Body, y: number): [number, number, number, number] {
  const L = LEVEL; let i = 0; while (i < L.length - 2 && L[i + 1] < y) i++; const t = clamp((y - L[i]) / (L[i + 1] - L[i]), -.6, 1.4), g = (a: number[]) => lerp(a[i], a[i + 1], t); return [g(k.x), g(k.f), g(k.b), g(k.z)]
}

/* ---- faces: the shape, and how it is painted ---- */
type Face = { shape: HeadShape; look: Partial<FaceLook>; sex: 'm' | 'f' | ''; years: Years[] }
const G: Years[] = ['muda', 'dewasa'], O: Years[] = ['dewasa', 'tua']
export const FACES = {
  bulat: { sex: 'm', years: G, shape: { wide: 1.1, long: .95, jaw: 1.1, chinW: 1.15, chin2: .5, cheek: 1.3, noseW: 1.25, noseZ: -.2, eyes: 1.02, mouth: 1.08, smile: .5 }, look: { browW: .95, browY: .35, open: .9, smile: .7 } },
  tirus: { sex: 'm', years: G, shape: { wide: .98, long: 1.04, jaw: .84, chinW: .9, chinZ: .3, hollow: .9, bone: .9, noseW: 1.05, noseZ: .5, eyes: 1.02 }, look: { browW: 1, open: .82, gaunt: .5 } },
  persegi: { sex: 'm', years: G, shape: { wide: 1.09, long: .98, jaw: 1.16, chinW: 1.35, chinZ: .3, brow: .5, bone: .4, noseW: 1.2, eye: .92, mouth: 1.1, tilt: -.1 }, look: { browW: 1.25, browIn: -.05, open: .75 } },
  lonjong: { sex: 'm', years: ['muda', 'dewasa', 'tua'], shape: { wide: .97, long: 1.07, jaw: .95, chinW: 1.05, chinZ: .1, cheek: .3, noseW: 1.12, noseY: -.3, eye: .92, tilt: -.15, smile: .2 }, look: { browW: .85, browY: .3, browIn: .2, open: .8 } },
  lebar: { sex: 'm', years: O, shape: { wide: 1.07, long: .97, jaw: .98, bone: 1, cheek: .5, noseW: 1.4, noseZ: -.6, eyes: 1.04, lips: 1.2, mouth: 1.13, smile: .4 }, look: { browW: 1.05, open: .86, smile: .5 } },
  manis: { sex: 'f', years: G, shape: { wide: 1.06, long: .94, jaw: .88, chinW: .85, cheek: 1.5, brow: -.8, noseW: .95, noseZ: -.9, noseY: .3, eyes: 1.1, eye: 1.1, tilt: .15, lips: 1.25, smile: .6 }, look: { browW: .6, browY: .5, open: 1, smile: .5 } },
  lancip: { sex: 'f', years: ['muda'], shape: { wide: 1.02, long: .97, jaw: .76, chinW: .78, chinY: .1, cheek: .8, bone: .5, brow: -.9, noseW: .84, noseZ: -.7, noseY: .3, eyes: 1.1, eye: 1.08, tilt: .25, lips: 1.2, mouth: .92, smile: .3 }, look: { browW: .55, browY: .45, open: 1 } },
  lembut: { sex: 'f', years: G, shape: { long: 1, jaw: .85, chinW: .9, cheek: .6, bone: .4, brow: -.7, noseW: .95, noseZ: -.5, eyes: 1.07, eye: 1.05, tilt: .05, lips: 1.2, smile: .5 }, look: { browW: .6, browY: .4, browIn: .2, open: .95, smile: .4 } },
  matang: { sex: 'f', years: O, shape: { wide: 1.1, long: .96, cheek: 1.5, bone: .5, brow: -.4, noseW: 1.15, noseZ: -.5, eyes: 1.02, lips: 1.15, mouth: 1.1, smile: .8, chin2: .4 }, look: { browW: .65, browY: .5, open: .92, smile: .8, mole: true } },
  kendur: { sex: 'm', years: ['tua'], shape: { wide: 1.02, long: 1.02, jaw: 1.02, chinW: 1.1, hollow: .8, bone: .9, brow: .5, noseW: 1.25, noseZ: .5, noseY: -.5, eyes: .96, eye: .85, tilt: -.3, mouth: 1.05, lips: .85, smile: .4 }, look: { browW: 1.1, browIn: .3, open: .62, smile: .6, bags: 1, gaunt: .3 } },
  keriput: { sex: 'f', years: ['tua'], shape: { wide: 1.02, long: .94, jaw: .86, chinW: .84, chinZ: .3, cheek: .5, hollow: .4, bone: .1, brow: -.5, noseW: 1, noseZ: -.2, noseY: -.1, eyes: 1.03, eye: .95, tilt: -.2, lips: .95, smile: .6 }, look: { browW: .45, browY: .6, browIn: .25, open: .8, smile: .9, bags: .7 } },
  bocah: { sex: '', years: ['anak'], shape: { wide: 1.08, long: .86, jaw: .84, chinW: .8, chinY: .5, cheek: 1.8, brow: -1.2, noseW: .95, noseZ: -1.7, noseY: .4, eyes: 1.2, eye: 1.2, mouth: .88, lips: 1.15, smile: .8, skull: 1.04 }, look: { browW: .6, browY: .7, open: 1.05, smile: .3 } },
  gembil: { sex: '', years: ['anak'], shape: { wide: 1.13, long: .84, jaw: .92, chinW: .9, cheek: 2.3, brow: -1.2, noseZ: -1.8, noseY: .5, eyes: 1.18, eye: 1.14, mouth: .9, smile: .9, chin2: .3, skull: 1.03 }, look: { browW: .6, browY: .6, open: 1, smile: .4 } },
  /** pupils: no longer children, not yet grown up */
  belia: { sex: '', years: ['anak'], shape: { wide: 1.02, long: .92, jaw: .84, chinW: .84, chinY: .2, cheek: 1, brow: -.8, noseW: .95, noseZ: -.9, noseY: .3, eyes: 1.12, eye: 1.12, mouth: .94, lips: 1.1, smile: .5 }, look: { browW: .7, browY: .5, open: 1, smile: .3 } },
  polos: { sex: '', years: ['anak'], shape: { wide: 1.07, long: .91, jaw: .92, chinW: .95, chinY: .2, cheek: 1.5, brow: -.7, noseW: 1.08, noseZ: -1, noseY: .2, eyes: 1.1, eye: 1.08, mouth: 1, smile: .7 }, look: { browW: .75, browY: .4, open: .95, smile: .4 } },
} satisfies Record<string, Face>
export type FaceName = keyof typeof FACES
export const YEARS: Record<Years, { age: number; /** lines in the face */ lines: number }> = { anak: { age: .08, lines: 0 }, muda: { age: .24, lines: 0 }, dewasa: { age: .52, lines: .45 }, tua: { age: .9, lines: 1 } }
const PLAIN: Required<HeadShape> = { wide: 1, long: 1, jaw: 1, chinW: 1, chinZ: 0, chinY: 0, cheek: 0, bone: 0, brow: 0, noseW: 1, noseZ: 0, noseY: 0, eye: 1, tilt: 0, mouth: 1, lips: 1, hollow: 0, smile: 0, z: 0, skull: 1, eyes: 1, chin2: 0 }
/** Passers-by of a hand-made type keep half of its face and get half of another one. The skull stays, so hair and hats go on fitting. */
export const alike = (own: HeadShape, q: Paints): HeadShape => { if (!q.face) return own; const o: HeadShape = FACES[q.face].shape; return Object.fromEntries(Object.entries(PLAIN).map(([k, d]) => { const n = k as keyof HeadShape; return [n, lerp(own[n] ?? d, o[n] ?? d, n === 'wide' || n === 'long' || n === 'skull' ? 0 : .5)] })) }

/* ---- skin and hair everybody can have ---- */
export const SKINS = ['#c68e63', '#b67b52', '#ce9b72', '#a26a45', '#d2a37a', '#8f5c3c', '#bf8459'], DARK = ['#17110f', '#1f1713', '#2b1d15', '#241a16'], GREY = ['#8d8a86', '#b4b0aa', '#6b6764', '#d3cfc8']

/* ---- who gets which ---- */
/** Person number v of a type. Lists are walked through with different steps, so neighbours never share everything. */
export function mixed(c: Recipe, no: number, v: number): Paints {
  const r = new Rng(no * 97 + v * 13 + 5)
  if (!c.mix) { // the hand-made ones: their own colours, other faces and builds for passers-by
    const m = c.more!, h = c.paints![v], turn = m.a.length > 3 ? (v / m.a.length) | 0 : 0, q: Colours = h ?? { skin: r.pick(m.skin), hair: r.pick(m.hair), a: m.a[v % m.a.length], b: r.pick(m.b), c: r.pick(m.c), d: r.pick(m.d), shoe: r.pick(m.shoe), print: (v + turn) % m.prints, cut: (v + turn) % m.cuts }
    const years: Years = c.age > .75 ? 'tua' : c.age > .35 ? 'dewasa' : 'muda', pool = (Object.keys(FACES) as FaceName[]).filter(f => { const F: Face = FACES[f]; return F.sex === (c.female ? 'f' : 'm') && F.years.includes(years) })
    return { ...q, v, female: c.female, age: c.age, years, build: 'sedang', face: h ? null : pool[(v * 5 + no) % pool.length], mane: 'cepak', glasses: false, tache: '', goatee: 0, fat: h ? 0 : ((v * 2 + no) % 3) - 1 }
  }
  const m = c.mix, at = <T>(a: readonly T[], step: number, o: number): T => a[(v * step + o) % a.length], /** once round the list, then on with two skipped: the same clothes never meet the same hat again */ turn = <T>(a: readonly T[]): T => a[(v + no + (v / a.length | 0) * 2) % a.length], f0 = m.first
  const female = m.pairs ? v % 2 === 1 : (v === 0 ? f0.female : undefined) ?? (m.women >= 1 || (m.women > 0 && ((v * 7 + no) % 12) / 12 < m.women)), years = (v === 0 ? f0.years : undefined) ?? at(m.years, 1, no), build = at(m.builds, 1, no * 3 + (v >> 2))
  const list = m.faces ?? (Object.keys(FACES) as FaceName[]), pool = list.filter(f => { const F: Face = FACES[f]; return (F.sex === '' || F.sex === (female ? 'f' : 'm')) && F.years.includes(years) }), S = m.sets[(v + (v / m.sets.length | 0)) % m.sets.length], old = years === 'tua' || (years === 'dewasa' && r.chance(.22)), man = !female && years !== 'anak'
  const q: Paints = {
    v, female, years, age: clamp(YEARS[years].age + r.range(-.05, .05)), build, face: at(pool.length ? pool : (['lembut'] as FaceName[]), 1, no), mane: turn(female ? m.ladies ?? m.men : m.men), skin: at(SKINS, 3, no), hair: old ? r.pick(GREY) : r.pick(DARK),
    a: S[0], b: S[1], c: S[2], d: S[3], shoe: S[4], print: v % m.prints, cut: (v + (v / m.prints | 0)) % m.cuts, glasses: r.chance(m.glasses ?? 0), tache: man && years !== 'muda' && r.chance(m.tache ?? .35) ? r.pick(['thin', 'thin', 'walrus'] as const) : man && years === 'muda' && r.chance(.4) ? 'fuzz' : '', goatee: man && years !== 'muda' && r.chance(.25) ? .6 : 0, fat: 0,
  }
  if (m.team) { const g = (v / m.team) | 0, T = m.sets[g % m.sets.length]; q.a = T[0]; q.d = T[3]; q.print = g % m.prints }
  if (old && q.mane === 'kepang') q.mane = 'cepol' // no pigtails on grey hair
  if (v === 0 || m.same) Object.assign(q, f0); q.fat = BUILDS[q.build].fat; return q
}
