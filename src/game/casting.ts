import { Rng, inPoly } from '../util'
import { BLOCKS, QUARTERS, ROADS, SITES, SQUARE } from '../layout'
import { CAST, CastLook, Crowd, KINDS, Kind, PLAYER, VARIANTS, castAs, castLook, isOut, together, underHelmet, wardrobe, whoFits } from '../cast'
import { paintsOf } from '../cast/loom'
import type { Place } from '../cast'
import type { Trade } from './shops'

/* ================================================================== *
 *  WHO IS WHERE. Everybody the town needs, from the types of cast.ts: *
 *  who walks here at this hour, who rides, drives, sells and guards.  *
 *  All of them come through this one list, so the same person is not  *
 *  met twice in one street. Children never come from here alone.      *
 * ================================================================== */
type Mixed = readonly (readonly [Place, number])[]
const PARTS: Record<string, Mixed> = {
  square: [['alun-alun', 6], ['wisata', 2], ['taman', 2]], plaza: [['toko', 5], ['wisata', 3], ['jalan', 2]], mosque: [['musholla', 7], ['jalan', 2]], klenteng: [['wisata', 5], ['jalan', 4]], hospital: [['kantor', 6], ['jalan', 3]], bank: [['kantor', 6], ['jalan', 3]], police: [['kantor', 5], ['jalan', 4]], monument: [['jalan', 1]],
  ruko: [['toko', 5], ['jalan', 4], ['wisata', 1]], kuliner: [['kafe', 6], ['pasar', 2], ['wisata', 2]], kampung: [['kampung', 9], ['musholla', 1]], rumah: [['kampung', 6], ['taman', 2], ['jalan', 2]], kebun: [['kebun', 6], ['lereng', 4]], sawah: [['kebun', 1]],
  gm: [['jalan', 5], ['toko', 4], ['wisata', 2]], gr: [['jalan', 5], ['toko', 3], ['kantor', 2]], ay: [['jalan', 5], ['kantor', 5]], sd: [['alun-alun', 5], ['jalan', 3], ['wisata', 2]], as: [['jalan', 4], ['taman', 3], ['alun-alun', 2]], asn: [['jalan', 1]], kt: [['sekolah', 5], ['kampung', 4], ['jalan', 1]], mn: [['kafe', 6], ['alun-alun', 2], ['jalan', 2]], pd: [['kampung', 5], ['toko', 3], ['jalan', 2]], sp: [['bengkel', 3], ['proyek', 2], ['terminal', 2], ['jalan', 3]], sw: [['bengkel', 2], ['toko', 3], ['jalan', 5]], dp: [['toko', 5], ['jalan', 4], ['terminal', 2]], kb: [['lereng', 6], ['kebun', 3]],
}, at = (id: string): Mixed => PARTS[id] ?? PARTS.asn
/** Never a passer-by: they stand behind a counter with their hands full, are the real police (police.ts), or come with somebody. */
const BUSY = new Set<Kind>(['bakso', 'jagung', 'mart', 'polisi', 'bocah', 'keluarga', 'pasangan', 'rombongan', PLAYER])
/** In uniform and at work: only where their work is. */
const DUTY: Partial<Record<Kind, readonly string[]>> = { parkir: ['gm', 'plaza', 'ruko', 'kuliner', 'sd', 'mn', 'ay', 'as', 'bank', 'klenteng'], medis: ['hospital'], perawat: ['hospital', 'ay', 'br', 'kt'], damkar: ['hospital', 'ay'] /* at their post, not strolling through the kampung */, pns: ['ay', 'bank', 'hospital', 'mn', 'gm', 'kt', 'kuliner'], satpam: ['plaza', 'bank', 'hospital', 'gm', 'klenteng'], tertib: ['square', 'sd', 'gm', 'mn'], ronda: ['kampung', 'g1', 'g2', 'g3', 'pd'], tukang: ['kampung', 'g1', 'g2', 'pd', 'sp', 'kt', 'rumah'], montir: ['sp', 'pd', 'as', 'dp'], petani: ['kebun', 'sawah', 'kb', 'sp', 'kampung'], angkot: ['gm', 'as', 'sp', 'ay', 'sd', 'dp', 'sw'], calon: ['square', 'gm', 'kampung', 'kuliner'], pengawal: ['square', 'gm', 'kuliner', 'plaza'] }
/** On roads through fields and orchards you meet those who work or live there, or who came to climb. */
const FIELDS = new Set(['sawah', 'kebun', 'kb']), RURAL = new Set<Kind>(['petani', 'ibu', 'bapak', 'sarung', 'kakek', 'nenek', 'tukang', 'pendaki', 'mahasiswa', 'pasar', 'kurir', 'wisata'])
/** Where people live they are the ones you meet: mothers, fathers and the old. Climbers, traders in a hurry and candidates only pass now and then. */
const AT_HOME: Partial<Record<Kind, number>> = { ibu: 2.4, bapak: 2.4, sarung: 1.7, nenek: 2, kakek: 2, warung: 1.7, sma: 1.2, tukang: .8, kurir: .7, pasar: .8, ojol: .6, petani: .7, pendaki: .1, wisata: .35, bandar: .1, calon: .1, becak: .3, anakbuah: .3, jawara: .3, pengamen: .4, bunga: .6, angkot: .4 }, LIVING: Mixed = [['kampung', 8], ['jalan', 1.5], ['musholla', .5]]
/** One of them is enough in one street. */
const LONE = new Set<Kind>(['pendaki', 'bandar', 'calon', 'becak', 'pengamen', 'damkar', 'anakbuah', 'jawara', 'pengawal', 'medis', 'tertib'])
/** On a scooter, and how often. Skirts, trays and tall loads stay on foot. */
const RIDERS: readonly (readonly [Kind, number])[] = [['ojol', 7], ['kurir', 3], ['bapak', 3], ['mahasiswa', 3], ['tongkrong', 3], ['anakbuah', 1.5], ['montir', 1.5], ['tukang', 2], ['pns', 2], ['petani', 1.5], ['pasangan', 2], ['angkot', 1], ['jawara', .8]]
const WHEEL: Record<string, readonly Kind[]> = { angkot: ['angkot'], pickup: ['petani', 'tukang', 'montir', 'angkot'], sedan: ['calon', 'bandar', 'bapak', 'pns', 'pengawal'], hatch: ['mahasiswa', 'pasangan', 'wisata', 'bapak', 'pns', 'tongkrong'], mpv: ['keluarga', 'bapak', 'keluarga', 'wisata', 'pasangan', 'bapak'] }
/** They ride in what they always wear: the helmet of the company, of the building site, the straw hat of the field. */
export const OWN_HAT = new Set<string>(['ojol', 'tukang', 'petani'])
/** Who sits next to them or in the back. */
const BACK: Record<string, readonly Kind[]> = { angkot: ['ibu', 'mahasiswa', 'pasar', 'bapak', 'kakek', 'ibu', 'pns', 'nenek'], pickup: ['tukang', 'petani'], sedan: ['pengawal', 'bapak', 'calon'], hatch: ['pasangan', 'mahasiswa', 'wisata'], mpv: ['keluarga', 'ibu', 'wisata', 'pasangan'] }
/** The regular customers of the town's shops. */
const REGULARS: readonly Kind[] = ['bapak', 'ibu', 'mahasiswa', 'tongkrong', 'pasangan', 'pasangan', 'keluarga', 'keluarga', 'wisata', 'ojol', 'tukang', 'pns', 'kurir', 'sarung', 'kakek', 'nenek', 'angkot', 'rombongan', 'montir', 'wisata', 'anakbuah', 'pendaki', 'ibu', 'bapak', 'sma', 'bocah']

export class Casting {
  /** Hour of the day, kept up to date by main.ts. */ hour = 17
  private r = new Rng(4021); private crowd = new Crowd(new Rng(4022)); private n = 0
  /** Outside the old town: which part of it is most like the place here. See region/walks.ts. */ beyond: ((x: number, z: number) => string | null) | null = null
  /** Shops and homes near by, see region/around.ts. */ around: ((x: number, z: number) => { shops: number; homes: number }) | null = null
  /** Which part of town this is: a landmark, a street or a block. */
  where(x: number, z: number): string {
    const b = this.beyond?.(x, z); if (b) return b
    for (const s of SITES) if (inPoly(s.p, x, z)) return s.id; for (const b of BLOCKS) if (inPoly(b.p, x, z)) return b.use
    let id = '', best = 12; for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(ax + dx * t - x, az + dz * t - z) - r.w / 2; if (d < best) { best = d; id = r.id } }
    if (id === 'gm' && Math.hypot(x - SQUARE.north.x, z - SQUARE.north.z) < 26) return 'plaza'; return id[0] === 'g' && id !== 'gm' && id !== 'gr' ? 'kampung' : id || QUARTERS.find(q => inPoly(q.p, x, z))?.use || id
  }
  /** A passer-by for this spot, at this hour. `near` = who stands close by. */
  walker(x: number, z: number, near: { look: import('../people').Look; far?: boolean }[] = [], play = false): CastLook {
    if (play && isOut('bocah', this.hour) && this.r.chance(.22)) return this.count(this.one('bocah'), 1) // in the playground, inside the fence
    const id = this.where(x, z), n = SITES.some(s => s.id === id) || FIELDS.has(id) ? null : this.around?.(x, z), home = n && n.homes > 1 ? n.homes / (n.homes + n.shops * 1.5 + 1) : 0, m = this.r.chance(home) ? LIVING : at(id), one = new Set(near.map(p => (p.look as CastLook).kind).filter(k => LONE.has(k))); let q = this.r.next() * m.reduce((s, p) => s + p[1], 0), place: Place = m[0][0]; for (const [p, w] of m) if ((q -= w) < 0) { place = p; break }
    const few = (k: Kind) => (this.out.get(k) ?? 0) < 5, much = (k: Kind) => 1 + ((AT_HOME[k] ?? 1) - 1) * home, only = (_: unknown, k: Kind) => !BUSY.has(k) && !one.has(k) && few(k) && (!DUTY[k] || DUTY[k]!.includes(id)) && (!FIELDS.has(id) || RURAL.has(k)), there = { hour: this.hour, place, only, much }, hour = { hour: this.hour, only, much }
    return this.count(this.crowd.next(whoFits(there).length > 3 ? there : whoFits(hour).length ? hour : { only, much }, near), 1)
  }
  /** A couple, a family or a tour: who fits together. */
  party(kind: 'keluarga' | 'pasangan' | 'rombongan') { const k = together(kind, this.n++, 6100 + this.n * 31); for (const q of k) this.count(q, 1); return k }
  /** Are they out at this hour? */
  about(kind: Kind) { return isOut(kind, this.hour) }
  /** How full the streets are, 0..1: a market morning, stalls that open in the afternoon, a full square in the evening, and hardly anybody after midnight. */
  busy() { const T = [[0, .5], [1, .34], [4, .34], [5.5, .6], [7, .86], [9, .86], [12, .88], [15, .92], [17, 1], [22, 1], [23, .8], [24, .5]], h = this.hour; let i = 1; while (T[i][0] < h && i < T.length - 1) i++; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * Math.min(1, Math.max(0, (h - a) / (b - a))) }
  /** Somebody of one of these types, for a place that asks for them: those who are out at this hour if there are any, never one who stands close by. */
  somebody(kinds: readonly Kind[], near: { look: import('../people').Look; far?: boolean }[] = []): CastLook { const out = kinds.filter(k => isOut(k, this.hour)), L = out.length ? out : kinds; return this.count(this.crowd.next({ only: (_, k) => L.includes(k) }, near), 1) }
  /** The same person as before, back in the same place. */
  again(k: CastLook): CastLook { this.crowd.came(k); return this.count(k, 1) }
  gone(k: CastLook) { this.crowd.gone(k); this.count(k, -1) }
  /** How many of each type are walking about, so that no street is full of the same trade. */
  private out = new Map<Kind, number>()
  private count(k: CastLook, n: number) { this.out.set(k.kind, Math.max(0, (this.out.get(k.kind) ?? 0) + n)); return k }
  /** Does this person still belong on the street now? */
  fits(k: CastLook) { return isOut(k.kind, this.hour) }
  /** Somebody of one type: a version that is ready, and that is not on the street yet. */
  one(kind: Kind): CastLook { return this.crowd.next({ only: (_, k) => k === kind }) }
  /** The same number is always the same person, for people who are put away and come back. */
  private fixed = new Map<string, CastLook>()
  private keep(id: string, make: () => CastLook) { let k = this.fixed.get(id); if (!k) this.fixed.set(id, (k = { ...make(), carry: 'none' })); return k }
  /** Somebody on a scooter; with `helmet` their own hat stays at home. */
  rider(helmet = false): CastLook { const k = this.mounted(); return helmet && !OWN_HAT.has(k.kind) ? underHelmet(k) : k }
  private mounted(): CastLook { let q = this.r.next() * RIDERS.reduce((s, p) => s + p[1], 0); for (const [k, w] of RIDERS) if ((q -= w) < 0) return this.one(k); return this.one('ojol') }
  /** Who drives this car, or sits in it. `seed` = the car. */
  driver(seed: number, car = 'mpv', back = false): CastLook {
    const n = Math.abs(Math.floor(seed)) % 24, list = (back ? BACK : WHEEL)[car] ?? WHEEL.mpv; return this.keep(`${car}${+back}${n}`, () => { const k = list[n % list.length]; return castAs(k, 1 + (n * 5 + (back ? 3 : 0)) % (VARIANTS - 1), 700 + n * 13 + (back ? 7 : 0), (n * 7 % 10) / 10) })
  }
  /** Behind the counter: somebody who knows the trade, a man or a woman, old or not, as the sign says. */
  keeper(trade: Trade, boss: { female?: boolean; old?: boolean } | undefined, id: number, /** who sells close by: never the same person twice in one row of stalls */ near: readonly CastLook[] = []): CastLook {
    const twin = (k: Kind, v: number) => near.some(o => o.kind === k && o.variant === v); for (let i = 0; i < 9; i++) { const k = this.behind(trade, boss, id + i * 5, i, near); if (i === 8 || !twin(k.kind, k.variant)) return k } return this.behind(trade, boss, id, 0, near)
  }
  private behind(trade: Trade, boss: { female?: boolean; old?: boolean } | undefined, id: number, turn: number, near: readonly CastLook[]): CastLook {
    return this.keep(`shop${trade}${boss?.female}${boss?.old}${id % 5}${turn || ''}`, () => {
      let best: CastLook | null = null, top = -1; for (const [kind] of whoFits({ only: c => c.keeps.includes(trade) })) for (let v = 1; v < VARIANTS; v++) { const q = paintsOf(kind, v), s = (boss?.female === undefined || q.female === boss.female ? 4 : 0) + ((q.years === 'tua') === !!boss?.old ? 1.5 : 0) + (this.used.has(`${kind}${v}`) ? 0 : 1) - (near.some(o => o.kind === kind && o.variant === v) ? 20 : 0) + ((id * 7 + v * 3 + KINDS.indexOf(kind)) % 11) / 11; if (s > top) { top = s; best = castAs(kind, v, 5000 + id * 97, ((id * 3) % 10) / 10) } }
      const k = best ?? castLook('warung', 5000 + id); this.used.add(`${k.kind}${k.variant}`); return k
    })
  }
  private used = new Set<string>()
  regular(i: number): CastLook { return { ...castAs(REGULARS[i % REGULARS.length], 1 + (i * 7 + 2) % (VARIANTS - 1), 9100 + i * 13, (i * 3 % 10) / 10) } }
  /** One of the six of Reksa Kota. */
  officer(i: number): CastLook { return this.keep(`polisi${i % 6}`, () => castAs('polisi', 1 + i % 6 * 2 % (VARIANTS - 1), 8011 + i * 101, [.6, .3, .5, .9, .2, .45][i % 6])) }
  /** Somebody whose scooter or car that is. */
  owner(i: number): CastLook { return this.keep(`punya${i % 5}`, () => castAs((['bapak', 'mahasiswa', 'ojol', 'tukang', 'tongkrong'] as const)[i % 5], 3 + i % 5, 9101 + i * 103, .5)) }
  /** Somebody from a story, by what is written about them. */
  told(o: { seed: number; kind?: Kind; female?: boolean; age?: number; kid?: boolean }): CastLook {
    const age = o.age ?? .4, old = age > .7, k: Kind = o.kind ?? (o.kid ? 'bocah' : o.female ? (old ? 'nenek' : age > .5 ? 'warung' : 'ibu') : old ? 'kakek' : age > .5 ? 'bapak' : 'tongkrong'); let v = 0, top = -1; for (let i = 0; i < VARIANTS; i++) { const n = (i + o.seed) % VARIANTS, q = paintsOf(k, n), s = (o.female === undefined || q.female === o.female ? 2 : 0) - Math.abs(q.age - age); if (s > top) { top = s; v = n } } return { ...castAs(k, v, o.seed, .5), carry: 'none' }
  }
  /** What to have ready before play begins: the player, and a few of every type. */
  warm() {
    wardrobe.live = wardrobe.rush = true; const o: { kind: Kind; variant: number }[] = []; void wardrobe.warm([{ kind: PLAYER, variant: 0 }], 1, true); for (let i = 0; i < 6; i++) o.push(this.officer(i), underHelmet(this.officer(i))); for (let i = 0; i < REGULARS.length; i++) o.push(this.regular(i))
    for (const [kind, w] of RIDERS) if (!OWN_HAT.has(kind)) for (let v = 1; v <= (w > 2 ? 4 : 2); v++) o.push(underHelmet(castAs(kind, v))); for (const kind of KINDS) if (!BUSY.has(kind) && isOut(kind, this.hour)) for (let v = 1; v < 4; v++) o.push({ kind, variant: v }); void wardrobe.warm(o)
  }
  /** While playing, when there is nothing else to do: three of every type, so that a newcomer can be shown at once. */
  spare() { void wardrobe.warm(null, 3) }
}
/** One list for the whole town. */
export const casting = new Casting()
export { CAST }
