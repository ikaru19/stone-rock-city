import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Actor, Bus, Now, People, Place, Ride, Spot, XZ } from './types'
import type { Pin } from './minimap'
import { CastLook, Kind, wardrobe } from '../cast'
import { casting } from './casting'
import type { Look } from '../people'
import { TalkView, Talker, akhirNaskah, bacaNaskah } from './talk'
import type { Mulai, Naskah, Tubuh } from './talk'

/* ================================================================== *
 *  PART 1. WHAT A WRITER FILLS IN. One file per mission in            *
 *  src/game/missions, found by itself. The guide with every step and  *
 *  a full example is docs/menulis-misi.md. The words here are         *
 *  Indonesian because the people who write the story are.             *
 * ================================================================== */

/** A place: a name from TEMPAT, a name from the mission's own `tempat`, or a point. a: the way to face. */
export type Titik = string | { x: number; z: number; a?: number }
export type Nilai = string | number | boolean
/** Everything named here must be true. */
export type Syarat = {
  /** from hour, to hour; [18, 2] runs past midnight */ jam?: [number, number]; /** 0 is Monday */ hari?: number[]
  /** missions that must be finished, or not yet */ sesudah?: string[]; belum?: string[]
  /** at least this much money */ uang?: number; /** wanted no more than this, 0 to 4 */ panas?: number
  /** changes earlier missions left in the world */ dunia?: Record<string, Nilai>; /** what people think of you: at least this, -10 to 10 */ pandangan?: Record<string, number>
}
export type Hasil = {
  /** plus: paid when the mission is finished. minus: taken right now, given back when the mission is not finished */ uang?: number
  /** eaten on the spot, for example 'nasi jagung' */ makan?: string; /** health, in points out of 100 */ nyawa?: number
  /** put in the bag, taken out of the bag */ barang?: string; hilang?: string
  /** stays in the world once the mission is finished */ dunia?: Record<string, Nilai>; pandangan?: Record<string, number>
  /** one short line on the screen */ pesan?: string
}
/** Somebody in the mission. `rupa` starts from a random person with that number; change what matters. */
export type Orang = { nama: string; di: Titik; rupa: { seed: number; /** a type from cast.ts; without it one that fits `female`, `age` and `kid` */ kind?: Kind } & Partial<Look>; /** 0 gives in at once, 1 hardly ever */ berani?: number }
export type Kendaraan = { nama: string; jenis: 'motor' | 'mobil'; di: Titik; /** which one, a key from src/kendaraan, for example 'gt' or 'tawon' */ model?: string; /** '#c96a26' */ warna?: string
  /** it is somebody's: starting it is theft, and whoever sees it shouts. Only such a one can be sold in a step 'jual' */ curian?: boolean }
type Dasar = {
  id: string; /** the short line on the screen */ tujuan: string
  /** a try starts again from here; the text says where that is */ titik?: string
  /** skipped unless this is true */ kalau?: Syarat
  /** part of the talk that plays over the shoulder while the player goes on */ sambil?: string
  /** seconds; with `habis` as the reason for failing */ waktu?: number; habis?: string
  hasil?: Hasil; /** these people run off once the step is done, and stay away */ bubar?: string[]
  /** next step, 'selesai' or 'batal'. Without it: the next one in the list */ lanjut?: string
}
export type Opsi = { teks: string; lanjut: string; /** choose by going there */ di?: Titik }
export type Langkah = Dasar & (
  | { jenis: 'pergi'; ke: Titik; jarak?: number; /** 'motor', 'mobil', 'kendaraan' or the name of a mission vehicle */ naik?: string }
  | { jenis: 'naik'; apa: string }
  | { jenis: 'antar'; apa: string; ke: Titik; jarak?: number }
  | { jenis: 'ambil'; barang: string; di: Titik }
  | { jenis: 'jual'; /** Cak Karat buys it at Barang Nemu: 'motor', 'mobil', 'kendaraan', or a mission vehicle that is `curian` */ apa: string }
  | { jenis: 'serahkan'; barang: string; ke: string; /** where that person is now */ di?: Titik; /** what is said while it changes hands */ obrolan?: string; cabang?: Record<string, string> }
  | { jenis: 'ikuti'; siapa: string; lewat: Titik[]; /** closer than this he notices, further than this you lose him */ dekat?: number; jauh?: number }
  | { jenis: 'lolos'; /** the chase starts now, 1 to 4 */ mulai?: number }
  | { jenis: 'hadapi'; siapa: string; /** frighten only, or somebody who fights back */ cara: 'gertak' | 'lawan'; di?: Titik; /** 'takut' or 'tumbang' */ cabang?: Record<string, string> }
  | { jenis: 'bicara'; /** without a person: a phone call or a thought, while moving */ dengan?: string; obrolan: string; di?: Titik; /** result of the talk to step */ cabang?: Record<string, string> }
  | { jenis: 'beli'; barang: string; harga: number; di: Titik }
  | { jenis: 'tunggu'; detik?: number; /** until this hour */ sampai?: number; di?: Titik }
  | { jenis: 'lindungi'; siapa: string; /** walk there together, or stay for some seconds */ ke?: Titik; detik?: number; /** how many troublemakers, 0 to 3 */ pengganggu?: number; di?: Titik }
  | { jenis: 'pilih'; opsi: [Opsi, Opsi] }
)
export type Gagal = { teks: string } & ({ kalau: 'panas'; dari: number } | { kalau: 'tumbang'; siapa: string } | { kalau: 'jauh'; dari: Titik; meter: number })
export type Misi = {
  id: string; judul: string; /** a try-out that is not part of the story */ contoh?: boolean
  pemberi: string; kapan?: Syarat; /** can be done again after this many hours */ ulang?: number
  tempat?: Record<string, { x: number; z: number; a?: number }>; orang: Record<string, Orang>; kendaraan?: Record<string, Kendaraan>
  langkah: Langkah[]; gagal?: Gagal[]
  /** what happens when the player goes down or is arrested on the way. Without `lanjut` the mission fails */ tumbang?: { teks?: string; lanjut?: string }; ditangkap?: { teks?: string; lanjut?: string }
  hasil?: Hasil
  /** people who are there afterwards, with a word for the player: this is how a choice shows */ sesudah?: { siapa: string; di?: Titik; kalau?: Syarat; sapa: string[] }[]
  /** the conversations. A text file with the same name next to the mission takes the place of this */ obrolan: string
}

/** Names every mission may use. When the map grows, only these numbers move. All of them are pavement or open ground. */
export const TEMPAT: Record<string, Spot> = {
  'alun-alun-selatan': { x: -14, z: 43.6, a: Math.PI }, 'alun-alun-utara': { x: 22, z: -43, a: Math.PI }, plaza: { x: 30, z: -61, a: 0 }, 'pos-polisi': { x: 84, z: -78, a: -1 }, bundaran: { x: 84.5, z: -66, a: 0 },
  'jalan-munif': { x: 30, z: 44, a: Math.PI }, 'jalan-semeru-utara': { x: 95, z: -190.5, a: -1.5 }, 'jalan-kebun-timur': { x: 242.5, z: -61, a: 1.5 }, 'jalan-panderman': { x: 152, z: -8, a: 0 }, 'gang-melati': { x: -107, z: 32, a: 0 }, 'gang-kenanga': { x: 112, z: 30, a: 0 }, 'gang-mawar': { x: -113, z: -100, a: 0 },
  /** in front of the gate of Cak Karat, see penadah.ts */ 'barang-nemu': { x: -124.6, z: -348.9, a: .84 },
}

/* ================================================================== *
 *  PART 2. WHAT THE GAME GIVES, AND WHAT IT KEEPS                     *
 * ================================================================== */

/** Simple functions from the host. Only the first few are needed; without the others a step finds an easier way, never a dead end. */
export type Host = {
  place: Pick<Place, 'h' | 'collide'>; people?: People
  money(): number; /** plus or minus rupiah */ pay(n: number): void; /** 0 calm to 4 police */ heat(): number
  /** starts a chase of this level, ends every chase */ chase?(n: number): void; calm?(): void
  /** true while the player is not in play: menu, hospital, police post, mini game. Our own talks do not count */ busy?(): boolean
  /** puts the player there on foot, getting off a vehicle if needed */ put?(at: Spot): void
  /** 0 is Monday */ day?(): number; /** moves the clock forward to this hour */ skipTo?(hour: number): void
  ride?(kind: Ride['kind'], at: Spot, name: string, o?: Pick<Kendaraan, 'model' | 'warna' | 'curian'>): Ride | null; /** what Cak Karat has just bought and paid for, until it is behind his fence */ sold?(): Ride | null; moveRide?(r: Ride, at: Spot): void; dropRide?(r: Ride): void
  /** how somebody is after a fight */ mood?(a: Actor): 'biasa' | 'takut' | 'tumbang'; /** makes them come at the player */ provoke?(a: Actor): void; /** makes a fight or a chase let go of somebody, now */ free?(a: Actor): void; /** something frightening in the hand */ armed?(): boolean
  /** food by its name, health in points out of 100 */ eat?(name: string): unknown; heal?(n: number): void
  /** nothing solid between two points */ clear?(ax: number, az: number, bx: number, bz: number): boolean | null
  /** a good moment to save */ save?(): void
}
/** One attempt, at one moment. Plain data, so it can be saved. */
type Potret = { langkah: string; barang: string[]; /** taken from the pocket so far */ bayar: number; /** promised */ upah: number; dunia: Record<string, Nilai>; pandangan: Record<string, number>; /** people who ran off and vehicles that were sold */ pergi: string[]; di: Spot | null; /** where the mission vehicles stood */ kend: Record<string, Spot> }
type Jalan = { misi: string; kini: Potret; titik: Potret; gagal: string | null }
/** Goes into the save file as it is. */
export type Simpanan = { v: 1; beres: Record<string, { kali: number; jam: number }>; dunia: Record<string, Nilai>; pandangan: Record<string, number>; hari: number; jalan: Jalan | null }
export type Mark = Pin & { /** for the big map */ label: string; r: number; /** somebody stands in the middle: the pole goes next to them */ geser: boolean; jenis: 'tujuan' | 'misi' | 'pilihan' | 'orang' | 'kendaraan'; /** draws the sign on a map, around 0,0, about 12 px high */ draw(c: CanvasRenderingContext2D, t: number): void }

const { hypot, sin, cos, atan2, min, max, abs, PI } = Math, TAU = PI * 2
const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x)), wrap = (a: number) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI }, toward = (x: number, to: number, k: number) => (x < to ? min(to, x + k) : max(to, x - k))
const copy = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T, rp = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`, clock = (h: number) => `${Math.floor(h) % 24}.${String(Math.round((h % 1) * 60)).padStart(2, '0')}`
const within = ([a, b]: [number, number], h: number) => (a <= b ? h >= a && h < b : h >= a || h < b)
/* A save may be old, or damaged: whatever is not what it should be becomes nothing. */
const book = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}), count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0), pick = <T>(v: unknown, ok: (x: unknown) => boolean) => Object.fromEntries(Object.entries(book(v)).filter(e => e[0] !== '__proto__' && ok(e[1]))) as Record<string, T>
const words = (v: unknown) => pick<Nilai>(v, x => typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))), marks = (v: unknown) => pick<number>(v, x => typeof x === 'number' && Number.isFinite(x)), place = (v: unknown): Spot | null => { const o = book(v); return typeof o.x === 'number' && typeof o.z === 'number' ? { x: count(o.x), z: count(o.z), a: count(o.a) } : null }
const moment = (v: unknown): Potret => { const o = book(v), kend: Record<string, Spot> = {}; for (const [k, s] of Object.entries(book(o.kend))) { const p = place(s); if (p) kend[k] = p } return { langkah: String(o.langkah), barang: Array.isArray(o.barang) ? o.barang.filter(b => typeof b === 'string') : [], bayar: max(0, count(o.bayar)), upah: max(0, count(o.upah)), dunia: words(o.dunia), pandangan: marks(o.pandangan), pergi: Array.isArray(o.pergi) ? o.pergi.filter(b => typeof b === 'string') : [], di: place(o.di), kend } }
const END = new Set(['selesai', 'batal']), KIND = new Set(['motor', 'mobil', 'kendaraan']), RUDE = new Set(['hadapi', 'ikuti', 'lindungi'])
const EXITS = (L: Langkah): string[] => (L.jenis === 'pilih' ? L.opsi.map(o => o.lanjut) : 'cabang' in L && L.cabang ? Object.values(L.cabang) : [])
const FOLK = (L: Langkah): string | undefined => (L.jenis === 'bicara' ? L.dengan : L.jenis === 'serahkan' ? L.ke : 'siapa' in L ? L.siapa : undefined)
const SPOTS = (L: Langkah): Titik[] => [...('di' in L && L.di ? [L.di] : []), ...(L.jenis !== 'serahkan' && 'ke' in L && L.ke ? [L.ke] : []), ...(L.jenis === 'ikuti' ? L.lewat : []), ...(L.jenis === 'pilih' ? L.opsi.flatMap(o => (o.di ? [o.di] : [])) : [])]
const VAN = (L: Langkah) => (L.jenis === 'naik' || L.jenis === 'antar' || L.jenis === 'jual' ? L.apa : L.jenis === 'pergi' ? L.naik : undefined)

/** Reads a mission the way the game will and says what is wrong, in words for a writer. A line that starts with "Saran" does not stop the mission. */
export function periksa(m: Misi, naskah = bacaNaskah(m.obrolan), place?: Pick<Place, 'collide'>): string[] {
  const out: string[] = naskah.salah.map(s => `obrolan, ${s}`), ids = new Map(m.langkah.map(l => [l.id, l])), next = (i: number) => m.langkah[i].lanjut ?? m.langkah[i + 1]?.id ?? 'selesai', names = new Set([...Object.values(m.orang).map(o => o.nama), 'Kamu', 'Telepon', 'Cak Karat' /* he is always there, see penadah.ts */])
  const at = (t: Titik, w: string) => { const p = typeof t === 'string' ? m.tempat?.[t] ?? TEMPAT[t] : t; if (!p) { out.push(`${w}: tempat "${String(t)}" tidak ada`); return } if (place) { const q = { x: p.x, z: p.z }; place.collide(q, .3); if (hypot(q.x - p.x, q.z - p.z) > 1.6) out.push(`${w}: titiknya di dalam tembok, geser sedikit`) } }
  if (!m.langkah.length) return [...out, 'belum ada langkah']; if (ids.size < m.langkah.length) out.push('ada dua langkah dengan id yang sama'); if (!m.orang[m.pemberi]) out.push(`pemberi "${m.pemberi}" tidak ada di orang`)
  for (const [k, o] of Object.entries(m.orang)) at(o.di, `orang "${k}"`); for (const [k, o] of Object.entries(m.kendaraan ?? {})) at(o.di, `kendaraan "${k}"`)
  for (const s of m.sesudah ?? []) { if (!m.orang[s.siapa]) out.push(`sesudah: orang "${s.siapa}" tidak ada`); if (s.di) at(s.di, 'sesudah') } for (const g of m.gagal ?? []) if (g.kalau === 'tumbang' && !m.orang[g.siapa]) out.push(`gagal: orang "${g.siapa}" tidak ada`); else if (g.kalau === 'jauh') at(g.dari, 'gagal')
  const to = (id: string, w: string) => { if (!END.has(id) && !ids.has(id)) out.push(`${w}: langkah "${id}" tidak ada`) }; for (const k of [m.tumbang?.lanjut, m.ditangkap?.lanjut]) if (k) to(k, 'tumbang atau ditangkap')
  const ways = m.langkah.map((L, i) => {
    const w = `langkah "${L.id}"`, E = EXITS(L), own = 'cabang' in L && L.cabang, f = FOLK(L), v = VAN(L), n = next(i); to(n, w); for (const e of E) to(e, w); for (const t of SPOTS(L)) at(t, w)
    if (!L.tujuan.trim()) out.push(`${w}: tujuan kosong`); else if (L.tujuan.length > 58) out.push(`Saran, ${w}: tujuan terlalu panjang, usahakan di bawah 58 huruf`)
    if (f && !m.orang[f]) out.push(`${w}: orang "${f}" tidak ada`); if (f && RUDE.has(L.jenis) && m.orang[f]?.rupa.kid) out.push(`${w}: anak kecil tidak boleh ikut di langkah ini`); if (v && !KIND.has(v) && !m.kendaraan?.[v]) out.push(`${w}: kendaraan "${v}" tidak ada`)
    if (L.jenis === 'jual' && v && m.kendaraan?.[v] && !m.kendaraan[v].curian) out.push(`${w}: Cak Karat cuma mau beli kendaraan dengan "curian: true"`); for (const k of L.bubar ?? []) if (!m.orang[k]) out.push(`${w}: bubar, orang "${k}" tidak ada`)
    if (L.jenis === 'tunggu' && L.detik === undefined && L.sampai === undefined) out.push(`${w}: isi "detik" atau "sampai"`); if (L.jenis === 'lindungi' && !L.ke && !L.detik) out.push(`${w}: isi "ke" atau "detik"`); if (L.jenis === 'ikuti' && !L.lewat.length) out.push(`${w}: "lewat" kosong`)
    if (L.jenis === 'pilih' && L.opsi.filter(o => o.di).length === 1) out.push(`${w}: dua pilihannya harus sama-sama punya "di", atau sama-sama tidak`)
    const part = (k: string) => { if (!naskah.bagian.has(k)) { out.push(`${w}: obrolan "${k}" tidak ada`); return new Set<string>() } return akhirNaskah(naskah, k).hasil }; if (L.sambil) { part(L.sambil); for (const b of akhirNaskah(naskah, L.sambil).bagian) if (naskah.bagian.get(b)?.jawaban.length) out.push(`${w}: obrolan "sambil" tidak boleh punya jawaban`) }
    if (L.jenis === 'serahkan' && !m.langkah.some(q => (q.jenis === 'ambil' && q.barang === L.barang) || q.hasil?.barang === L.barang)) out.push(`${w}: barang "${L.barang}" tidak pernah diambil`)
    if ((L.jenis === 'bicara' || L.jenis === 'serahkan') && L.obrolan) { const got = part(L.obrolan); for (const h of got) if (h && !L.cabang?.[h]) out.push(`${w}: hasil "${h}" dari obrolan belum ada di "cabang"`); for (const h of Object.keys(L.cabang ?? {})) if (!got.has(h)) out.push(`${w}: cabang "${h}" tidak pernah dihasilkan obrolan "${L.obrolan}"`); return [...E, ...(got.has('') || L.kalau ? [n] : [])] }
    if (L.jenis === 'hadapi') { for (const h of Object.keys(own || {})) if (h !== 'takut' && h !== 'tumbang') out.push(`${w}: cabang untuk hadapi cuma "takut" dan "tumbang"`); return [...E, n] } return L.jenis === 'pilih' ? [...E, ...(L.kalau ? [n] : [])] : [n]
  })
  for (const b of naskah.bagian.values()) for (const l of b.baris) { if (!names.has(l.siapa)) out.push(`obrolan: "${l.siapa}" tidak ada di orang`); if (l.teks.length > 130) out.push(`Saran, obrolan: kalimat "${l.teks.slice(0, 24)}..." terlalu panjang, pecah jadi dua`) }
  const seen = new Set<string>(), q = [m.langkah[0].id, ...[m.tumbang?.lanjut, m.ditangkap?.lanjut].filter((k): k is string => !!k)]; while (q.length) { const k = q.pop()!; if (seen.has(k) || END.has(k)) continue; seen.add(k); const i = m.langkah.findIndex(l => l.id === k); if (i >= 0) q.push(...ways[i]) }
  const good = new Set<string>(['selesai']); for (let k = 0; k <= m.langkah.length; k++) m.langkah.forEach((l, i) => { if (ways[i].some(x => good.has(x))) good.add(l.id) })
  for (const l of m.langkah) if (!seen.has(l.id)) out.push(`langkah "${l.id}" tidak pernah dicapai`); else if (!good.has(l.id)) out.push(`langkah "${l.id}" tidak punya jalan ke "selesai"`)
  return [...new Set(out)]
}

/** Every mission in src/game/missions. A text file with the same name replaces the conversations inside the mission. */
export function semuaMisi(): Misi[] {
  const ts = import.meta.glob<{ default?: Misi }>('./missions/*.ts', { eager: true }), txt = import.meta.glob<string>('./missions/*.txt', { eager: true, import: 'default', query: '?raw' })
  const all: Misi[] = []; for (const f in ts) { const m = ts[f].default, t = txt[f.replace(/\.ts$/, '.txt')]; if (Array.isArray(m?.langkah)) all.push(t ? { ...m, obrolan: t } : m); else console.warn(`[misi] ${f}: tidak dibaca. Baris terakhirnya harus "export default misi".`) } return all
}

/* ================================================================== *
 *  PART 3. THE ENGINE                                                 *
 *  One rule keeps it from getting stuck: every step can begin with    *
 *  the player anywhere, on foot or not, and with nobody there yet.    *
 *  So loading, dying, or driving off to the other end of town only    *
 *  means that the same step begins again from the marker.             *
 * ================================================================== */
const ME = 'misi', NEAR = 58, FAR = 84, REACH = 2.8
type Mode = 'diam' | 'ikut' | 'rute' | 'kabur' | 'ganggu'
/** Somebody we steer. It goes on existing as a place and a name while nobody is there to see them. */
type Crew = Tubuh & { nama: string; look: Look; berani: number; a: Actor | null; h: number; hx: number; hz: number; ha: number; v: number; mode: Mode; fear: number; t: number; way: Spot[]; i: number; hold: number; need: boolean; ajak: string; quiet: number; px: number; pz: number; pt: number; jams: number; side: number; sideT: number; ghost: number; foe: Crew | null; /** beaten by the player, as the mission asked */ beat: boolean }
type Van = { key: string; rupa: Kendaraan; nama: string; naik: string; bukan: string; kind: Ride['kind']; at: Spot; r: Ride | null }
type Act = '' | 'mulai' | 'batal' | 'bicara' | 'ambil' | 'serah' | 'gertak' | 'beli' | 'tunggu'
/** What belongs to the step that is running, and to nothing else. */
const fresh = () => ({ t: 0, left: 0, n: 0, k: 0, lost: 0, calm: 0, goal: -1, now: false, asked: false, ajak: '', ride: null as Ride | null, /** in a step 'jual': what the player brought */ bawa: null as Ride | null, who: null as Crew | null, at: null as Spot | null, pests: [] as Crew[] })
const NO: string[] = []
const SCARE = ['Iya, Mas. Iya.', 'Sik, sik. Jangan di sini.', 'Lho, kok nesu.', 'Saya punya darah tinggi, Mas.', 'Malu dilihat tetangga, Mas.'], PEST = ['Heh, urusan kita belum selesai!', 'Mau ke mana? Ngobrol dulu!', 'Sini sebentar.'], GONE = ['Iya, iya. Saya cuma tanya jalan.', 'Wis. Aku mulih.', 'Galak, rek.'], LARI = ['Mlayu, rek!', 'Aku nggak kenal mereka!', 'Aku cuma lewat!']
const PESTS: Look[] = [7301, 7422, 7543].map(seed => casting.told({ seed, kind: 'anakbuah' }))

export class Missions {
  readonly talk = new Talker()
  /** The line on the screen. `opsi`: two places to choose from. */ readonly aim = { on: false, judul: '', contoh: false, teks: '', sub: '', /** has a place */ pin: false, x: 0, z: 0, r: 3, /** 0..1, or -1 */ bar: -1, /** seconds left, or -1 */ sisa: -1, opsi: null as Opsi[] | null, /** a parcel lies there */ paket: false }
  /** For the maps and the markers in the world. New content every frame, same objects. */ readonly marks: Mark[] = []
  /** The last mission that was finished. n goes up by one each time. */ readonly nota = { n: 0, judul: '', dari: '', uang: 0, catatan: [] as string[], contoh: false }
  /** Goes up when the player was put somewhere else. */ cut = 0; /** For sounds: goes up by one at each. */ readonly bunyi = { mulai: 0, langkah: 0, gagal: 0 }
  /** Missions that cannot be offered because something in the file is wrong. */ readonly rusak = new Map<string, string[]>()
  readonly list: Misi[]; private naskah = new Map<string, Naskah>(); private by = new Map<string, Misi>(); private spots = new Map<Misi | null, Map<Titik, Spot>>()
  private beres: Simpanan['beres'] = {}; private dunia: Simpanan['dunia'] = {}; private pandangan: Simpanan['pandangan'] = {}; private run: Jalan | null = null; private m: Misi | null = null; private L: Langkah | null = null; private s = fresh()
  /** by mission and name */ private crew = new Map<Misi, Map<string, Crew>>(); /** everybody, the troublemakers too */ private folk: Crew[] = []; private givers: Crew[] = []; private after0: { c: Crew; sapa: string[] }[] = []; private vans = new Map<string, Van>(); private loose: Van[] = []; private pool: Mark[] = []; private now: Now | null = null; private T = 0; private planT = 0; private open: Misi[] = []; private act: Act = ''; private actWho: Crew | null = null; private actMisi: Misi | null = null; private out = ['E', '']; private failT = 0; private hari = 0; private jam = -1; private shoutT = 0; /** seconds out of bounds; -1 until the player has been inside once */ private farT = -1; private q: XZ = { x: 0, z: 0 }; private hops = 0
  private you: Tubuh = { x: 0, z: 0, y: 0, tall: 1, seed: 7, female: false }

  constructor(private host: Host, private bus: Bus, list: Misi[] = semuaMisi()) {
    this.list = list; for (const m of list) { const n = bacaNaskah(m.obrolan), bad = periksa(m, n).filter(s => !s.startsWith('Saran')); this.naskah.set(m.id, n); if (this.by.has(m.id)) bad.push('id misi ini sudah dipakai'); if (bad.length) { this.rusak.set(m.id, bad); console.warn(`Misi "${m.id}" belum bisa dipakai:\n- ${bad.join('\n- ')}`) } else this.by.set(m.id, m) }
    bus.on(e => { if (e.t === 'caught') this.caught(); else if (e.t === 'crime' && e.what === 'hit' && e.victim) { for (const c of this.folk) if (c.a === e.victim) c.fear += this.duel(c) ? lerp(.5, .26, c.berani) : .5 } else if (e.t === 'sale' && e.player && this.L?.jenis === 'beli' && this.run && !this.run.gagal && e.item.toLowerCase().includes(this.L.barang.toLowerCase())) this.done() })
  }
  /** Builds the people of all missions while the town is loading, so nobody causes a hitch when they first appear. */
  warm() { const L = [...PESTS]; for (const m of this.by.values()) for (const k in m.orang) L.push(this.member(m, k).look); void wardrobe.warm(L as CastLook[]) }

  /* ---------------- asked by the game ---------------- */
  /** The player listens: no walking, no jumping, no fighting. */
  get freeze() { return this.talk.freeze }
  get running() { return this.m?.id ?? null }
  get step() { return this.L?.id ?? null }
  /** The question after a failed try, or null. */
  get card(): string | null { return this.run?.gagal && this.failT <= 0 ? this.run.gagal : null }
  get dari() { const r = this.run, t = (r && this.m?.langkah.find(l => l.id === r.titik.langkah)?.titik) || 'dari awal'; return `Ulang ${t[0].toLowerCase()}${t.slice(1)}?` }
  /** Where the player is. */ get pemain(): XZ { return this.you }
  /** What a mission left in the world, for shops, signs, people. */
  nilai(k: string): Nilai | undefined { return this.dunia[k] }
  /** What somebody thinks of the player, -10 to 10. */
  kata(k: string) { return this.pandangan[k] ?? 0 }
  /** For the menu. */
  daftar() { return this.list.map(m => { const why = this.rusak.has(m.id) ? 'Berkasnya masih ada yang salah.' : this.why(m); return { id: m.id, judul: m.judul, contoh: !!m.contoh, status: this.run?.misi === m.id ? 'jalan' as const : why === null ? 'siap' as const : this.beres[m.id] ? 'beres' as const : 'belum' as const, alasan: why ?? '' } }) }
  /** Pairs of key and words for Hud.hint; empty when there is nothing to do here. */
  hint(): readonly string[] { return this.act ? this.out : NO }
  /** What is printed on the key that does things: the player may have chosen another one. */
  set tombol(cap: string) { this.out[0] = this.talk.tombol = cap }
  /** Number keys belong to us now: no changing of weapons. */
  get asking() { return this.talk.on && (this.talk.freeze || this.talk.jawaban.length > 0) }

  /** Give every key press here first. `use`: it is the key that does things. True: it was for a mission, do nothing else with it. */
  key(code: string, use = code === 'KeyE'): boolean {
    if (this.host.busy?.()) return false; if (use) code = 'KeyE'; else if (code === 'KeyE') return this.freeze; if (this.talk.key(code)) return true
    if (this.card) { if (code === 'Enter' || code === 'NumpadEnter') { this.retry(); return true } if (code === 'KeyX') { this.later(); return true } }
    if (code === 'KeyE' && this.act) { this.perform(); return true } return this.freeze && code === 'Space'
  }

  /* ---------------- told by the game ---------------- */
  /** The player went down. Call it before the player is moved to the hospital. */
  died() { this.end(this.m?.tumbang, 'Kamu tumbang.') }
  private caught() { this.end(this.m?.ditangkap, 'Kamu diamankan.') }
  private end(o: { teks?: string; lanjut?: string } | undefined, teks: string) { if (!this.run || this.run.gagal) { if (this.talk.on) this.talk.stop(); return } if (o?.lanjut) { this.talk.stop(); this.hops = 0; this.go(o.lanjut) } else this.fail(o?.teks ?? teks) }
  /** The host removed somebody or a vehicle by itself. Ours come back when they are needed. */
  lose(a: Actor) { for (const c of this.folk) if (c.a === a) c.a = null }
  /** The mission needs this one back, so nobody buys it. Not in the step that sells it. */
  titipan(r: Ride) { const L = this.L, v = L?.jenis === 'jual' && !this.run?.gagal ? this.vans.get(L.apa) : null; return v?.r !== r && [...this.vans.values(), ...this.loose].some(q => q.r === r) }
  loseRide(r: Ride) { for (const v of this.vans.values()) if (v.r === r) v.r = null; this.loose = this.loose.filter(v => v.r !== r) }
  /** Another module (a fight, a chase) wants somebody we steer. False only in the middle of a talk. */
  lend(a: Actor) { if (a.by !== ME) return a.by === null; if (this.freeze) return false; this.host.people?.give(a); return true }

  /* ---------------- save and load ---------------- */
  save(): Simpanan { const r = this.run; if (r && !r.gagal) for (const v of this.vans.values()) if (v.r) r.kini.kend[v.key] = { x: v.r.x, z: v.r.z, a: v.r.heading } /* a borrowed scooter waits where you left it */; return copy({ v: 1, beres: this.beres, dunia: this.dunia, pandangan: this.pandangan, hari: this.hari, jalan: this.run }) }
  /** Call it after money and place have been loaded. null starts a new game. A mission in progress goes on with the step it was in. False when something in it was damaged. */
  load(raw: Simpanan | null | unknown): boolean {
    this.talk.stop(); this.clear(); this.run = null; this.m = null; this.L = null; this.beres = {}; this.dunia = {}; this.pandangan = {}; this.hari = 0; this.jam = -1; this.failT = 0; this.planT = 0; this.open = []; this.givers.length = this.after0.length = 0; this.aim.on = false; if (!raw) return raw === null; const d = book(raw); if (d.v !== 1) return false
    for (const [k, b] of Object.entries(book(d.beres))) this.beres[k] = { kali: count(book(b).kali), jam: count(book(b).jam) }; this.dunia = words(d.dunia); this.pandangan = marks(d.pandangan); this.hari = count(d.hari); if (!d.jalan) return true
    const j = book(d.jalan), r: Jalan = { misi: String(j.misi), kini: moment(j.kini), titik: moment(j.titik), gagal: typeof j.gagal === 'string' ? j.gagal : null }, m = this.by.get(r.misi), has = (p: Potret) => m!.langkah.some(l => l.id === p.langkah); if (!m || !has(r.kini) || !has(r.titik)) { this.refund(r.kini.bayar); return false } // the mission was rewritten since: money back, start again from the person who gives it
    this.run = r; this.m = m; this.garage(r.kini.kend); this.farT = -1; this.enter(m.langkah.find(l => l.id === r.kini.langkah)!); if (r.gagal) this.failT = .8; return true
  }

  /* ---------------- beginning, ending, trying again ---------------- */
  /** Starts a mission without its giver, for menus and tests. False when it is not possible now. */
  start(id: string): boolean {
    const m = this.by.get(id); if (!m || !this.now || (this.run && !this.run.gagal) || this.why(m) !== null) return false; if (this.run) this.later(); this.talk.stop()
    const p: Potret = { langkah: m.langkah[0].id, barang: [], bayar: 0, upah: 0, dunia: {}, pandangan: {}, pergi: [], di: null, kend: {} }; this.run = { misi: id, kini: p, titik: copy(p), gagal: null }; this.m = m; this.garage({}); this.farT = -1; this.bunyi.mulai++; this.hops = 0; this.go(p.langkah, true); return true
  }
  /** From the last checkpoint, at once. */
  retry() {
    const r = this.run; if (!r?.gagal || !this.m) return; this.refund(r.kini.bayar - r.titik.bayar); r.kini = copy(r.titik); r.gagal = null; this.talk.stop(); this.host.calm?.(); for (const c of [...this.folk]) this.forget(c); this.farT = -1; if (Object.keys(this.m.kendaraan ?? {}).some(k => !this.vans.has(k))) this.garage(r.kini.kend)
    for (const v of this.vans.values()) { const at = r.kini.kend[v.key] ?? this.van0(v); v.at = at; if (v.r) this.host.moveRide?.(v.r, at) } const at = r.kini.di, P = this.now?.player; if (at && P && this.host.put && (P.ride || hypot(P.x - at.x, P.z - at.z) > 12)) { this.host.put(at); this.cut++ } this.hops = 0; this.L = null; this.go(r.kini.langkah)
  }
  /** Not now: the mission waits at the person who gives it. */
  later() { this.cancel() }
  /** Stops the mission. What it cost is given back. */
  cancel() { const r = this.run; if (!r) return; this.talk.stop(); this.refund(r.kini.bayar); this.leave() }
  private leave() { for (const v of this.vans.values()) if (v.r) this.loose.push(v); this.vans.clear(); for (const p of this.s.pests) p.mode = 'kabur'; for (const c of this.folk) if (c.mode !== 'kabur') c.mode = 'diam'; this.run = null; this.m = null; this.L = null; this.s = fresh(); this.act = ''; this.aim.on = false; this.planT = 0 }
  private refund(n: number) { if (n > 0) this.host.pay(n) }
  private fail(teks: string) { const r = this.run; if (!r || r.gagal) return; this.talk.stop(); r.gagal = teks; this.failT = 1.1; this.act = ''; this.bunyi.gagal++; for (const p of this.s.pests) p.mode = 'kabur' }
  private finish() {
    const m = this.m!, k = this.run!.kini, N = this.nota; this.give(m.hasil); const pay = k.upah, seen: string[] = []; if (pay > 0) this.host.pay(pay); Object.assign(this.dunia, k.dunia)
    for (const [w, n] of Object.entries(k.pandangan)) { this.pandangan[w] = clamp((this.pandangan[w] ?? 0) + n, -10, 10); if (n) { const nm = m.orang[w]?.nama ?? w[0].toUpperCase() + w.slice(1); seen.push(n > 0 ? `${nm} makin percaya` : `${nm} mulai jaga jarak`) } }
    this.beres[m.id] = { kali: (this.beres[m.id]?.kali ?? 0) + 1, jam: this.total }; N.judul = m.judul; N.dari = m.orang[m.pemberi].nama; N.uang = pay; N.catatan = seen; N.contoh = !!m.contoh; N.n++; this.leave(); this.host.save?.()
  }
  /** Puts a result into the account of this try. It only becomes real when the mission is finished; what is paid is paid now. */
  private give(h?: Hasil) {
    const k = this.run?.kini; if (!h || !k) return; if (h.uang && h.uang > 0) k.upah += h.uang; else if (h.uang) this.spend(-h.uang)
    if (h.barang && !k.barang.includes(h.barang)) k.barang.push(h.barang); if (h.hilang) k.barang = k.barang.filter(b => b !== h.hilang); Object.assign(k.dunia, h.dunia); for (const [w, n] of Object.entries(h.pandangan ?? {})) k.pandangan[w] = (k.pandangan[w] ?? 0) + n
    if (h.makan) this.host.eat?.(h.makan); if (h.nyawa) this.host.heal?.(h.nyawa); if (h.pesan) this.bus.emit({ t: 'note', text: h.pesan })
  }
  /** Takes what is there; the rest goes on the slate. */
  private spend(n: number) { const k = this.run!.kini, p = min(n, max(0, this.host.money())); if (p > 0) { this.host.pay(-p); k.bayar += p } if (p < n) { k.dunia[`utang-${this.m!.id}`] = n - p; this.bus.emit({ t: 'note', text: `Kurang ${rp(n - p)}. Dicatat dulu.` }) } }

  /* ---------------- from step to step ---------------- */
  private after(L: Langkah) { const l = this.m!.langkah; return L.lanjut ?? l[l.indexOf(L) + 1]?.id ?? 'selesai' }
  private done(cabang = '') { const L = this.L!; this.give(L.hasil); this.scatter(L); this.bunyi.langkah++; this.hops = 0; this.go(('cabang' in L && L.cabang?.[cabang]) || this.after(L)) }
  /** They had something better to do, all at once. */
  private scatter(L: Langkah) { const p = this.run!.kini.pergi; for (const k of L.bubar ?? []) { if (!p.includes(k)) p.push(k); const c = this.cast(k); c.mode = 'kabur'; c.need = false; if (L.bubar!.length > 1) this.say(c, LARI) } }
  private go(id: string, first = false) {
    if (id === 'selesai') { this.finish(); return } if (id === 'batal') { this.cancel(); return } const m = this.m!, r = this.run!, L = m.langkah.find(l => l.id === id); if (!L || ++this.hops > m.langkah.length + 2) { this.finish(); return }
    if (L.kalau && !first && this.why2(L.kalau, r.kini) !== null) { this.go(this.after(L)); return }
    const k = r.kini; k.langkah = id; for (const v of this.vans.values()) k.kend[v.key] = v.r ? { x: v.r.x, z: v.r.z, a: v.r.heading } : v.at
    if (L.titik || first) { const P = this.now?.player; k.di = P ? { x: P.x, z: P.z, a: P.heading } : null; r.titik = copy(k); this.host.save?.() } const prev = this.L; this.enter(L); this.s.now = first || (!!prev && L.jenis === 'bicara' && FOLK(prev) === L.dengan)
  }
  private enter(L: Langkah) {
    const s = (this.s = fresh()), A = this.aim, m = this.m!; this.L = L; this.act = ''; s.left = L.waktu ?? 0; A.on = true; A.judul = m.judul; A.contoh = !!m.contoh; A.teks = L.tujuan; A.sub = ''; A.bar = A.sisa = -1; A.opsi = null; A.paket = L.jenis === 'ambil'; A.pin = false
    const w = FOLK(L), c = w ? this.cast(w) : null, k = this.run!.kini, di = 'di' in L ? L.di : undefined; for (const o of this.folk) if (o !== c && o.mode === 'ikut') { o.mode = 'diam'; o.hx = o.x; o.hz = o.z } s.who = c; if (w && k.pergi.includes(w)) k.pergi = k.pergi.filter(q => q !== w); s.at = L.jenis === 'jual' ? this.at('barang-nemu') : 'ke' in L && L.jenis !== 'serahkan' && L.ke ? this.at(L.ke) : di ? this.at(di) : null; if (c) { c.mode = 'diam'; c.fear = 0; if (di) { const p = this.at(di); c.hx = p.x; c.hz = p.z; c.ha = p.a; if (!c.a) { c.x = p.x; c.z = p.z; c.h = p.a } } }
    s.ajak = L.jenis === 'ambil' ? `ambil ${L.barang}` : L.jenis === 'serahkan' ? `serahkan ${L.barang}` : L.jenis === 'hadapi' ? `gertak ${c!.nama}` : L.jenis === 'beli' ? `beli ${L.barang}, ${rp(L.harga)}` : L.jenis === 'tunggu' && L.sampai !== undefined ? `tunggu sampai jam ${clock(L.sampai)}` : ''
    if (L.jenis === 'lolos' && L.mulai && this.host.heat() < L.mulai && !this.run!.gagal) this.host.chase?.(L.mulai)
    if (L.sambil && !this.run!.gagal) this.speak(L.sambil, true, () => { }); this.planT = 0
  }
  private speak(part: string, jalan: boolean, done: Mulai['done']) { this.talk.stop(); this.talk.start(this.naskah.get(this.m!.id)!, part, { jalan, who: this.who, done }) }
  private who = (nama: string): Tubuh | null => { if (nama === 'Kamu') return this.now ? this.you : null; const m = this.m; if (!m) return null; for (const k in m.orang) if (m.orang[k].nama === nama) { const c = this.crew.get(m)?.get(k); return c?.a ? c : null } return null }

  /* ---------------- may this mission be offered ---------------- */
  private get total() { return this.hari * 24 + max(0, this.jam) }
  /** null: yes. Otherwise the reason, for the player. */
  private why(m: Misi): string | null { const b = this.beres[m.id]; if (b && (m.ulang === undefined || this.total - b.jam < m.ulang)) return m.ulang === undefined ? 'Sudah beres.' : 'Belum ada kerjaan lagi.'; return this.why2(m.kapan ?? {}, null) }
  private why2(k: Syarat, run: Potret | null): string | null {
    const day = this.host.day ? ((this.host.day() % 7) + 7) % 7 : this.hari % 7; for (const s of k.sesudah ?? []) if (!this.beres[s]) return 'Ada urusan lain dulu.'; for (const s of k.belum ?? []) if (this.beres[s]) return 'Sudah lewat waktunya.'
    for (const [n, v] of Object.entries(k.dunia ?? {})) if ((run?.dunia[n] ?? this.dunia[n] ?? false) !== v) return 'Belum waktunya.'; for (const [n, v] of Object.entries(k.pandangan ?? {})) if ((this.pandangan[n] ?? 0) + (run?.pandangan[n] ?? 0) < v) return 'Belum percaya sama kamu.'
    if (k.hari && !k.hari.includes(day)) return 'Bukan harinya.'; if (k.jam && !within(k.jam, max(0, this.jam))) return `Datang jam ${clock(k.jam[0])} sampai ${clock(k.jam[1])}.`; if (k.uang !== undefined && this.host.money() < k.uang) return `Butuh ${rp(k.uang)} dulu.`; if (k.panas !== undefined && this.host.heat() > k.panas) return 'Kamu lagi dicari. Tenang dulu.'; return null
  }

  /* ================= every frame ================= */
  update(dt: number, now: Now) {
    dt = min(dt, .1); this.now = now; this.T += dt; this.act = ''; this.marks.length = 0; const P = now.player, Y = this.you, A = this.aim; Y.x = P.x; Y.z = P.z; Y.y = P.person.g.position.y; Y.tall = P.person.look.height; Y.female = P.person.look.female; Y.seed = P.person.look.seed
    if (this.jam >= 0 && now.hour < this.jam - .5) this.hari++; this.jam = now.hour; const idle = this.host.busy?.() ?? false
    if ((this.planT -= dt) <= 0) { this.planT = .3; this.plan() }
    if (!idle) { this.talk.update(dt); if (this.run?.gagal) { this.failT -= dt; if (this.failT < -45) this.later() } else if (this.run && !this.freeze) this.tick(dt) } // nobody answers for a while: the same as "not now"
    for (const c of this.folk) this.steer(c, idle ? 0 : dt)
    if (!this.run || this.run.gagal) { if (!idle && !this.talk.on) this.offers() } else if (!idle && !this.act && !this.talk.on) this.regret()
    A.on = !!this.run && !this.run.gagal; if (A.on) this.show()
  }
  /** Who should be there, at most one new person each time so nothing stutters. */
  private plan() {
    this.open.length = this.givers.length = this.after0.length = 0; for (const m of this.by.values()) if (this.run?.misi !== m.id && this.why(m) === null) this.open.push(m); for (const c of this.folk) c.need = false
    if (this.m) for (const k in this.m.orang) if (!this.run!.kini.pergi.includes(k)) this.cast(k).need = true; for (const p of this.s.pests) p.need = p.mode !== 'kabur'; for (const m of this.open) { const c = this.member(m, m.pemberi); c.need = true; this.givers.push(c) }
    for (const m of this.by.values()) if (this.beres[m.id] && this.run?.misi !== m.id) for (const w of m.sesudah ?? []) if (this.why2(w.kalau ?? {}, null) === null) { const c = this.member(m, w.siapa); if (this.givers.includes(c)) continue; c.need = true; this.after0.push({ c, sapa: w.sapa }); const p = this.at(w.di ?? m.orang[w.siapa].di, m); c.hx = p.x; c.hz = p.z; c.ha = p.a; if (!c.a) { c.x = p.x; c.z = p.z; c.h = p.a } }
    const P = this.now!.player; let b: Crew | null = null, e = NEAR
    for (let i = this.folk.length; i-- > 0;) { const c = this.folk[i], d = hypot(c.x - P.x, c.z - P.z); if (c.a && (d > FAR || (!c.need && (d > 42 || (c.mode === 'kabur' && d > 26))))) this.release(c); if (!c.a && !c.need) this.forget(c); else if (!c.a && d < NEAR) { const k = c === this.s.who ? d - 99 : d; if (k < e) { e = k; b = c } } }
    if (b && this.host.people) { const a = (b.a = this.host.people.add(b.look, { x: b.x, z: b.z, a: b.h })); a.brave = b.berani; this.host.people.take(a, ME) }
    for (let i = this.orphans.length; i-- > 0;) if (this.gone(this.orphans[i])) this.orphans.splice(i, 1)
    for (const v of this.vans.values()) if (!v.r && hypot(v.at.x - P.x, v.at.z - P.z) < 140) v.r = this.host.ride?.(v.kind, v.at, v.nama, v.rupa) ?? null; for (let i = this.loose.length; i-- > 0;) { const v = this.loose[i]; if (!v.r) this.loose.splice(i, 1); else if (P.ride !== v.r && hypot(v.r.x - P.x, v.r.z - P.z) > 95) { this.host.dropRide?.(v.r); this.loose.splice(i, 1) } }
  }
  /** People waiting with something to do for you. */
  private offers() {
    const P = this.now!.player; for (let i = 0; i < this.givers.length; i++) { const m = this.open[i], c = this.givers[i]; this.mark(c.hx, c.hz, 1.5, 'misi', m.judul, true); if (!this.act && !P.ride && (c.a || !this.host.people) && this.dist(c) < REACH && this.mood(c) === 'biasa') { this.offer('mulai', c.ajak, c); this.actMisi = m } }
    for (const w of this.after0) { const c = w.c; if (c.a && c.quiet < this.T && !P.ride && c.mode === 'diam' && this.dist(c) < 3.4) { c.quiet = this.T + 25; this.bus.emit({ t: 'shout', text: w.sapa[Math.floor(this.T) % w.sapa.length], who: c.a }) } }
  }
  /** Back at the person who gave it: you may still say no. */
  private regret() { const c = this.cast(this.m!.pemberi), P = this.now!.player; if (c !== this.s.who && c.a && !P.ride && this.s.t > 4 && hypot(c.x - P.x, c.z - P.z) < 1.9) this.offer('batal', 'bilang nggak jadi', c) }
  private offer(a: Act, words: string, c: Crew | null = null) { this.act = a; this.actWho = c; this.out[1] = words }
  private perform() {
    const a = this.act, L = this.L, c = this.actWho; this.act = ''
    if (a === 'mulai') this.start(this.actMisi!.id); else if (a === 'batal') this.talk.ask(c!.nama, 'Lho, nggak jadi?', ['Nggak jadi, maaf', 'Jadi, ini mau berangkat'], { jalan: false, who: this.who, done: h => { if (h === '0') this.cancel() } })
    else if (a === 'bicara' && L?.jenis === 'bicara') this.speak(L.obrolan, false, h => this.done(h)); else if (a === 'ambil' && L?.jenis === 'ambil') { this.run!.kini.barang.push(L.barang); this.done() } else if (a === 'serah' && L?.jenis === 'serahkan') { const k = this.run!.kini; k.barang = k.barang.filter(b => b !== L.barang); if (L.obrolan) this.speak(L.obrolan, false, h => this.done(h)); else this.done() }
    else if (a === 'gertak' && c) this.scare(c); else if (a === 'beli' && L?.jenis === 'beli') { this.spend(L.harga); this.done() } else if (a === 'tunggu' && L?.jenis === 'tunggu' && L.sampai !== undefined) { this.host.skipTo?.(L.sampai); this.cut++; this.done() }
  }
  /** He came to fight: a shout or two hits do not end it. */ private duel(c: Crew) { return this.L?.jenis === 'hadapi' && this.L.cara === 'lawan' && c === this.s.who }
  /** A step closer and a loud voice. Nobody is touched. */
  private scare(c: Crew) { if (c.t > 0) return; const P = this.now!.player; c.t = .75; c.fear += lerp(.55, .2, c.berani) * (this.host.armed?.() ? 1.7 : 1) * (this.duel(c) ? .5 : 1); c.h = atan2(P.x - c.x, P.z - c.z); if (c.a) { c.a.p.do('stagger', .22, .08); this.say(c, c.mode === 'ganggu' ? GONE : SCARE) } }
  private say(c: Crew, L: readonly string[]) { if (!c.a || this.shoutT > this.T) return; this.shoutT = this.T + 1.1; this.bus.emit({ t: 'shout', text: L[Math.floor(this.T * 7) % L.length], who: c.a }) }

  /* ================= the steps ================= */
  private to(x: number, z: number, r: number, jenis: Mark['jenis'] = 'tujuan', geser = false) { const A = this.aim; A.pin = true; A.x = x; A.z = z; A.r = r; this.mark(x, z, r, jenis, A.teks, geser) }
  /** Somebody standing still gets a pole, somebody walking only a ring. */ private toward(c: Crew) { if (c.v > .2) this.to(c.x, c.z, 1.2, 'orang'); else this.to(c.x, c.z, 1.2, 'tujuan', true) }
  private dist(o: XZ) { const P = this.now!.player; return hypot(o.x - P.x, o.z - P.z) }
  private mood(c: Crew) { return (c.a && this.host.mood?.(c.a)) || 'biasa' }
  /** Close enough to a person to do something with them. */
  private meet(c: Crew, a: Act, words: string) {
    const P = this.now!.player, d = this.dist(c), k = this.mood(c); this.toward(c); if (k === 'tumbang' && !c.beat) { this.fail(`${c.nama} keburu tumbang.`); return } this.aim.sub = ''
    if (d > REACH) return; if (P.ride) this.aim.sub = 'Turun dulu'; else if (this.host.heat() > 1) this.aim.sub = 'Kamu masih dikejar. Lepas dulu.'; else if (k !== 'biasa') this.aim.sub = 'Tunggu dia tenang'; else if (c.a || !this.host.people) this.offer(a, words, c)
  }
  private reach(p: XZ, a: Act, words: string) { this.to(p.x, p.z, 1.4, 'tujuan', true); this.aim.sub = ''; if (this.dist(p) > REACH) return; if (this.now!.player.ride) this.aim.sub = 'Turun dulu'; else this.offer(a, words) }
  private fits(r: Ride, k: string) { return k === 'kendaraan' || (k === 'motor') === (r.kind === 'scooter') }
  /** On the vehicle this step asks for? If not, the way to it is the aim for now. */
  private aboard(what: string): boolean {
    const r = this.now!.player.ride, v = this.vans.get(what); if (r && v && r !== v.r && r.name === v.nama) { if (v.r) this.host.dropRide?.(v.r); v.r = r } if (v?.r) { if (r === v.r) return true; this.to(v.r.x, v.r.z, 1.6, 'kendaraan'); this.aim.sub = r ? v.bukan : v.naik; return false }
    const k = v ? (v.kind === 'scooter' ? 'motor' : 'mobil') : what; if (r && this.fits(r, k)) return true; if (v && this.dist(v.at) > 30) this.to(v.at.x, v.at.z, 3, 'kendaraan'); this.aim.sub = k === 'motor' ? 'Cari motor, yang mana saja' : k === 'mobil' ? 'Cari mobil, yang mana saja' : 'Cari kendaraan, apa saja'; return false
  }
  private tick(dt: number) {
    const L = this.L!, s = this.s, A = this.aim, P = this.now!.player, H = this.host; s.t += dt; A.pin = false; for (const c of this.folk) if (c.t > 0) c.t -= dt
    if (L.waktu) { s.left -= dt; A.sisa = max(0, s.left); if (s.left <= 0) { this.fail(L.habis ?? 'Kelamaan.'); return } }
    for (const g of this.m!.gagal ?? []) { if (g.kalau === 'panas' ? L.jenis !== 'lolos' && H.heat() >= g.dari : g.kalau === 'tumbang' ? !this.cast(g.siapa).beat && this.mood(this.cast(g.siapa)) === 'tumbang' : false) { this.fail(g.teks); return } if (g.kalau === 'jauh') { if (this.dist(this.at(g.dari)) < g.meter) this.farT = 0; else if (this.farT >= 0 && (this.farT += dt) > 12) { this.fail(g.teks); return } } }
    switch (L.jenis) {
      case 'pergi': { if (L.naik && !this.aboard(L.naik)) return; const p = s.at!, r = L.jarak ?? (P.ride ? 6 : 3.2); this.to(p.x, p.z, r); A.sub = ''; if (this.dist(p) < r) this.done(); return }
      case 'naik': if (this.aboard(L.apa)) this.done(); else if (A.sub && A.sub === this.vans.get(L.apa)?.naik) A.sub = ''; return // the aim already says it
      case 'antar': {
        const v = this.vans.get(L.apa)?.r ?? s.ride, p = s.at!, r = L.jarak ?? 5; if (!P.ride && v && hypot(v.x - p.x, v.z - p.z) < r && abs(v.speed) < .6) { this.done(); return }
        if (!this.aboard(L.apa)) { if (s.ride && !this.vans.get(L.apa)?.r) this.to(s.ride.x, s.ride.z, 1.6, 'kendaraan'); return } s.ride = P.ride; this.to(p.x, p.z, r); A.sub = this.dist(p) < r ? 'Berhenti, lalu turun' : ''; return
      }
      case 'jual': { // the buying itself is all his: penadah.ts. Here we only show the way and notice when it is done
        const v = this.vans.get(L.apa), p = s.at!, r = P.ride, b = H.sold?.() ?? null, k = !v ? L.apa : v.kind === 'scooter' ? 'motor' : 'mobil', /* is it wrecked, any other of its kind will do */ mine = !!r && (v?.r ? r === v.r : this.fits(r, k) && r.owner !== 'player' && !this.titipan(r)); if (!s.asked) { s.asked = true; s.ride = b } /* still busy with one from before */ if (mine) s.bawa = r
        if (H.sold ? b && b !== s.ride && (v?.r ? b === v.r : this.fits(b, k)) : mine && this.dist(p) < 5) { if (v) { this.vans.delete(v.key); this.run!.kini.pergi.push(v.key) } this.done(); return }
        const own = v?.r ?? s.bawa; if (!mine && !(own && this.dist(p) < 20 && hypot(own.x - p.x, own.z - p.z) < 12)) { if (this.aboard(L.apa)) A.sub = 'Yang ini titipan orang. Cari yang lain.'; return }
        this.to(p.x, p.z, 4.5); A.sub = H.heat() > 0 ? 'Buntutmu dilepas dulu, baru dia mau' : this.dist(p) > 12 ? '' : r ? 'Berhenti di depan gerbang. Dia yang menaksir.' : 'Jangan jauh-jauh, dia lagi menaksir'; return
      }
      case 'ambil': this.reach(s.at!, 'ambil', s.ajak); return
      case 'serahkan': this.meet(s.who!, 'serah', s.ajak); return
      case 'beli': this.reach(s.at!, 'beli', s.ajak); return
      case 'bicara': {
        if (this.talk.on && s.asked) return; if (!L.dengan) { s.asked = true; this.speak(L.obrolan, true, h => this.done(h)); return } const c = s.who!
        if (s.now && this.dist(c) < REACH + 1 && !P.ride) { s.now = false; this.speak(L.obrolan, false, h => this.done(h)); return } s.now = false; this.meet(c, 'bicara', c.ajak); return
      }
      case 'pilih': {
        if (L.opsi[0].di && L.opsi[1].di) { A.opsi = L.opsi; for (const o of L.opsi) { const p = this.at(o.di!), r = P.ride ? 9 : 5; this.mark(p.x, p.z, r, 'pilihan', o.teks, false); if (this.dist(p) < r) { this.pick(o); return } } return }
        if (!this.talk.on || !s.asked) { s.asked = true; this.talk.stop(); this.talk.ask('', L.tujuan, L.opsi.map(o => o.teks), { jalan: true, who: this.who, done: h => this.pick(L.opsi[+h]) }) } return
      }
      case 'lolos': { const h = H.heat(); A.sub = h > 2 ? 'Mereka banyak. Cari gang.' : h ? 'Jangan sampai kelihatan' : 'Kayaknya aman'; s.calm = h ? 0 : s.calm + dt; if (s.calm > 1.4) this.done(); return }
      case 'hadapi': {
        const c = s.who!, k = this.mood(c); if (k === 'tumbang') { if (L.cara === 'gertak') this.fail(`Disuruh menggertak. ${c.nama} malah pingsan.`); else { c.beat = true; this.done('tumbang') } return }
        if (k === 'takut' || c.fear >= 1) { c.beat = true; this.done('takut'); return } this.toward(c); A.sub = ''; A.bar = c.fear > 0 ? min(1, c.fear) : -1; const d = this.dist(c); if (d > 14) c.fear = max(0, c.fear - dt * .05)
        if (L.cara === 'lawan' && !s.asked && d < 6 && c.a && !P.ride) { s.asked = true; H.provoke?.(c.a) } if (d < REACH) { if (P.ride) A.sub = 'Turun dulu'; else if (c.t <= 0) this.offer('gertak', s.ajak, c) } return
      }
      case 'tunggu': {
        const p = s.at; if (p) { this.to(p.x, p.z, 8); if (this.dist(p) > 9) { A.sub = 'Balik ke tempatnya'; return } } A.sub = ''
        if (L.sampai !== undefined) { if (s.goal < 0) { const d = (L.sampai - this.jam + 24) % 24; s.goal = this.total + (d > 22 ? 0 : d) } if (this.total >= s.goal) { this.done(); return } if (H.skipTo && H.heat() < 1 && !P.ride) this.offer('tunggu', s.ajak) } else { s.k += dt; A.sisa = max(0, L.detik! - s.k); if (s.k >= L.detik!) this.done() } return
      }
      case 'ikuti': this.tail(L, dt); return
      case 'lindungi': this.guard(L, dt)
    }
  }
  private pick(o: Opsi) { this.bunyi.langkah++; this.give(this.L!.hasil); this.scatter(this.L!); this.hops = 0; this.go(o.lanjut) }

  /** Behind somebody without being noticed. At every corner he stops and looks round. */
  private tail(L: Langkah & { jenis: 'ikuti' }, dt: number) {
    const s = this.s, A = this.aim, P = this.now!.player, c = s.who!, d = this.dist(c), near = L.dekat ?? 8, far = L.jauh ?? 40; this.toward(c); if (this.mood(c) !== 'biasa') { this.fail(`${c.nama} sudah tahu ada apa-apa.`); return }
    if (!s.n) { A.sub = d < 40 ? 'Tunggu dia jalan. Jangan dekat-dekat.' : ''; if (d < 34 && (c.a || !this.host.people)) { s.k += dt; if (s.k > 1.6) { s.n = 1; s.k = 0; c.way = L.lewat.map(t => this.at(t)); c.i = 0; c.mode = 'rute'; c.hold = 0 } } return }
    const dx = P.x - c.x, dz = P.z - c.z, back = c.hold > 0 && c.hold < 1.7 ? PI : 0, front = d > .1 ? (dx * sin(c.h + back) + dz * cos(c.h + back)) / d : 1; let k = -.13
    if (d < near) k = abs(P.speed) > 3 || front > .2 ? .6 : .3; else if (front > .6 && d < near * 2.2 && (this.host.clear?.(c.x, c.z, P.x, P.z) ?? true)) k = back ? (abs(P.speed) < .3 ? .16 : .5) : .32
    s.k = clamp(s.k + k * dt); A.bar = s.k; s.lost = d > far ? s.lost + dt : 0; A.sub = s.lost ? 'Dia mulai hilang' : k > .25 ? 'Dia curiga. Mundur.' : back ? 'Dia menoleh. Diam dulu.' : ''
    if (s.k >= 1) { this.say(c, ['Lho, sampeyan ngikuti aku ta?']); this.fail(`${c.nama} sadar diikuti.`); return } if (c.i >= c.way.length && d < far + 20) { c.hx = c.x; c.hz = c.z; c.ha = c.h; c.mode = 'diam'; this.done(); return } if (s.lost > 7) this.fail(`Kamu kehilangan ${c.nama}.`)
  }
  /** Walking somebody home, or standing next to them, while others want a word. */
  private guard(L: Langkah & { jenis: 'lindungi' }, dt: number) {
    const s = this.s, A = this.aim, P = this.now!.player, c = s.who!, d = this.dist(c); if (this.mood(c) === 'tumbang') { this.fail(`${c.nama} tumbang.`); return }
    if (!s.n) { this.toward(c); A.sub = ''; if (d < 5) { s.n = 1; if (L.ke) c.mode = 'ikut' } return }
    const p = L.ke ? s.at : null, max3 = min(3, L.pengganggu ?? 2); s.goal += dt; if (p) this.to(p.x, p.z, 3.5); else { this.toward(c); A.sisa = max(0, L.detik! - s.goal) }
    if (s.pests.length < max3 && s.goal > 3 + s.pests.length * 8) this.pest(c); let by = 0, b: Crew | null = null, e = REACH
    for (const q of s.pests) { if (q.mode !== 'ganggu') continue; if (q.fear >= 1 || this.mood(q) !== 'biasa') { this.say(q, GONE); q.mode = 'kabur'; q.need = false; continue } const f = hypot(q.x - c.x, q.z - c.z), g = this.dist(q); if (f < 1.7) { by++; this.say(q, PEST) } if (g < e) { e = g; b = q } }
    s.k = clamp(s.k + (by ? by * .085 : -.03) * dt); A.bar = s.k > 0 || by ? s.k : -1; if (s.k >= 1) { this.fail(`${c.nama} keburu dibawa mereka.`); return } if (b && !P.ride && b.t <= 0) this.offer('gertak', 'suruh pergi', b)
    s.lost = d > 40 ? s.lost + dt : 0; if (s.lost > 10) { this.fail(`${c.nama} kamu tinggal.`); return } A.sub = s.lost ? 'Jangan ditinggal' : by ? 'Ada yang mengganggu. Suruh pergi.' : P.ride && p ? 'Dia jalan kaki. Turun dulu.' : ''
    if (p ? hypot(c.x - p.x, c.z - p.z) < 4 && d < 12 : s.goal >= L.detik! && !by) { if (p) { c.hx = c.x; c.hz = c.z; c.ha = p.a } c.mode = 'diam'; for (const q of s.pests) { q.mode = 'kabur'; q.need = false } this.done() }
  }
  private pest(c: Crew) {
    const n = this.s.pests.length, q = this.q; let x = c.x, z = c.z; for (let i = 0; i < 10; i++) { const w = n * 2.1 + i * 1.7 + this.T, f = 17 - i * .8; q.x = x = c.x + sin(w) * f; q.z = z = c.z + cos(w) * f; if (!this.host.place.collide(q, .4)) break; x = q.x; z = q.z }
    const o = this.build('orang itu', { x, z, a: atan2(c.x - x, c.z - z) }, PESTS[n], .35 + n * .15); o.mode = 'ganggu'; o.need = true; o.foe = c; this.folk.push(o); this.s.pests.push(o); this.planT = 0
  }

  /* ================= people, vehicles, places ================= */
  private at(t: Titik, m = this.m): Spot {
    let S = this.spots.get(m); if (!S) this.spots.set(m, (S = new Map())); const old = S.get(t); if (old) return old
    const p = typeof t === 'string' ? m?.tempat?.[t] ?? TEMPAT[t] ?? TEMPAT.plaza : t, q = { x: p.x, z: p.z, a: p.a ?? 0 }; for (let i = 0; i < 4 && this.host.place.collide(q, .4); i++); S.set(t, q); return q
  }
  private build(nama: string, p: Spot, look: Look, berani: number): Crew { return { nama, look, berani, a: null, x: p.x, z: p.z, y: this.host.place.h(p.x, p.z), h: p.a, hx: p.x, hz: p.z, ha: p.a, tall: look.height, seed: look.seed, female: look.female, v: 0, mode: 'diam', fear: 0, t: 0, way: [], i: 0, hold: 0, need: true, ajak: `ngobrol sama ${nama}`, quiet: 0, px: p.x, pz: p.z, pt: 0, jams: 0, side: 1, sideT: 0, ghost: 0, foe: null, beat: false } }
  private looks = new Map<Orang, Look>()
  /** Grown up, unless the mission says otherwise: size and face come with the number in `rupa`. */
  private member(m: Misi, id: string): Crew {
    let M = this.crew.get(m); if (!M) this.crew.set(m, (M = new Map())); const c = M.get(id); if (c) return c; const o = m.orang[id]; let k = this.looks.get(o); if (!k) { k = casting.told(o.rupa); this.looks.set(o, k) }
    const n = this.build(o.nama, this.at(o.di, m), k, clamp(o.berani ?? .35)); M.set(id, n); this.folk.push(n); return n
  }
  private cast(id: string) { return this.member(this.m!, id) }
  /** People a fight still had in its hands when we stopped needing them. */ private orphans: Actor[] = []
  /** Takes somebody out of the world. False while another module holds them. */
  private gone(a: Actor) { if (a.by !== ME && a.by !== null) this.host.free?.(a); if (a.by !== ME && a.by !== null) return false; a.p.lookYaw = null; this.host.people?.remove(a); return true }
  /** Out of sight: they stay on our list, as a place and a name. */
  private release(c: Crew) { if (!c.a || !this.gone(c.a)) return; c.a = null; c.v = 0; if (c.mode === 'kabur') c.mode = 'diam'; if (c.mode === 'diam') { c.x = c.hx; c.z = c.hz; c.h = c.ha } }
  private forget(c: Crew) { if (c.a && !this.gone(c.a)) this.orphans.push(c.a); c.a = null; const i = this.folk.indexOf(c); if (i >= 0) this.folk.splice(i, 1); for (const M of this.crew.values()) for (const [k, v] of M) if (v === c) M.delete(k) }
  private clear() { for (const c of [...this.folk]) this.forget(c); this.givers.length = this.after0.length = 0; const all = [...this.vans.values(), ...this.loose]; this.vans.clear(); this.loose = all.filter(v => v.r && this.now?.player.ride === v.r); for (const v of all) if (v.r && !this.loose.includes(v)) this.host.dropRide?.(v.r); this.s = fresh(); this.act = '' }
  private van0(v: Van) { return this.at(this.m!.kendaraan![v.key].di) }
  private garage(at: Record<string, Spot>) { for (const v of this.vans.values()) if (v.r) this.loose.push(v); this.vans.clear(); for (const [key, k] of Object.entries(this.m!.kendaraan ?? {})) { if (this.run?.kini.pergi.includes(key)) continue; const i = this.loose.findIndex(v => v.key === key && v.nama === k.nama), old = i >= 0 ? this.loose.splice(i, 1)[0].r : null; this.vans.set(key, { key, rupa: k, nama: k.nama, naik: `Naik ${k.nama} dulu`, bukan: `Bukan yang ini. Pakai ${k.nama}`, kind: k.jenis === 'motor' ? 'scooter' : 'car', at: at[key] ?? this.at(k.di), r: old }) } }

  /** One step for one person. While somebody else steers them we only watch where they go. */
  private steer(c: Crew, dt: number) {
    const a = c.a, P = this.now!.player; if (a && a.by !== ME) { if (a.by !== null || !this.host.people!.take(a, ME)) { c.x = a.x; c.z = a.z; c.h = a.p.heading; c.y = a.p.g.position.y; return } } if (!a && c.mode !== 'rute' && c.mode !== 'ikut') return
    const d = hypot(P.x - c.x, P.z - c.z); let left = 0
    if (dt > 0) switch (c.mode) {
      case 'diam': { const e = hypot(c.hx - c.x, c.hz - c.z); if (e > (c.v > .2 ? .25 : 1.3)) this.walk(c, c.hx, c.hz, 1.5, dt); else { c.v = 0; this.turn(c, d < 5 ? atan2(P.x - c.x, P.z - c.z) : c.ha, dt) } break }
      case 'ikut': if (d > 2.4) this.walk(c, P.x, P.z, min(5.4, 1.2 + d * .55), dt); else c.v = toward(c.v, 0, dt * 8); break
      case 'rute': { if (c.hold > 0) { c.hold -= dt; c.v = toward(c.v, 0, dt * 6); if (a) a.p.lookYaw = c.hold > .1 && c.hold < 1.8 ? c.h + 2.3 : null; if (c.hold <= 0) c.i++; break } const w = c.way[c.i]; if (!w) { c.v = 0; break } left = this.walk(c, w.x, w.z, 1.45, dt); if (left < .7) c.hold = 2.3; break }
      case 'kabur': { const k = max(d, .1); this.walk(c, c.x - ((P.x - c.x) / k) * 6, c.z - ((P.z - c.z) / k) * 6, 4.4, dt); break }
      case 'ganggu': { const f = c.foe!, e = hypot(f.x - c.x, f.z - c.z); if (e > 1.35 && c.t <= 0) this.walk(c, f.x, f.z, e > 7 ? 2.6 : 1.7, dt); else { c.v = toward(c.v, 0, dt * 8); this.turn(c, atan2(f.x - c.x, f.z - c.z), dt) } break }
    }
    c.y = a ? a.p.g.position.y : 0; if (a) { a.x = c.x; a.z = c.z; a.v = c.v; a.p.heading = c.h; if (c.mode !== 'rute') a.p.lookYaw = d < 6 && c.v < .3 && c.mode !== 'ganggu' ? atan2(P.x - c.x, P.z - c.z) : null }
    if (this.freeze && this.talk.who === c) P.person.heading += clamp(wrap(atan2(c.x - P.x, c.z - P.z) - P.person.heading), -4 * dt, 4 * dt)
  }
  private turn(c: Crew, w: number, dt: number) { c.h += clamp(wrap(w - c.h), -5 * dt, 5 * dt) }
  /** Towards a point, round what stands in the way. After three failed tries they walk straight on: late is worse than odd. */
  private walk(c: Crew, tx: number, tz: number, v: number, dt: number) {
    const dx = tx - c.x, dz = tz - c.z, d = hypot(dx, dz); if (d < .05) { c.v = 0; return d } let w = atan2(dx, dz); if (c.sideT > 0) { c.sideT -= dt; w += c.side * 1.3 } this.turn(c, w, dt * 1.4); c.v = toward(c.v, min(v, .5 + d * 2.5), dt * 5); const m = min(d, c.v * dt), q = this.q; q.x = c.x + sin(w) * m; q.z = c.z + cos(w) * m; if ((c.ghost -= dt) <= 0) this.host.place.collide(q, .27); c.x = q.x; c.z = q.z
    if (!c.a) { c.y = 0 } if ((c.pt += dt) > .9) { const got = hypot(c.x - c.px, c.z - c.pz); if (got < v * .3 && d > 1) { c.side = -c.side; c.sideT = .5 + (c.jams % 3) * .3; if (++c.jams > 3) { c.ghost = 2.5; c.jams = 0; c.sideT = 0 } } else c.jams = max(0, c.jams - 1); c.px = c.x; c.pz = c.z; c.pt = 0 } return d
  }

  /* ================= what is shown ================= */
  private mark(x: number, z: number, r: number, jenis: Mark['jenis'], label: string, geser: boolean) { const i = this.marks.length, m = this.pool[i] ?? (this.pool[i] = mark()); m.x = x; m.z = z; m.r = r; m.jenis = jenis; m.label = label; m.geser = geser; m.color = TINT[jenis]; m.pulse = jenis !== 'misi'; m.far = true; this.marks.push(m) }
  private show() { if (this.farT > 0) this.aim.sub = 'Kejauhan. Balik.' }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const TINT: Record<Mark['jenis'], string> = { tujuan: '#d8432f', misi: '#1f7a5c', pilihan: '#e0a92a', orang: '#d8432f', kendaraan: '#35607c' }
/** A little umbul-umbul, the tall banner that stands along every road here in August. People and vehicles get a dot with a ring. */
const mark = (): Mark => ({ x: 0, z: 0, r: 3, geser: false, label: '', color: '', far: true, pulse: false, jenis: 'tujuan', draw(c, t) {
  c.lineJoin = c.lineCap = 'round'; if (this.pulse) { const q = (t * .9) % 1; c.globalAlpha = 1 - q; c.strokeStyle = this.color; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 4 + q * 11, 0, TAU); c.stroke(); c.globalAlpha = 1 }
  if (this.jenis === 'orang' || this.jenis === 'kendaraan') { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(0, 0, 6, 0, TAU); c.fill(); c.fillStyle = this.color; c.beginPath(); if (this.jenis === 'orang') c.arc(0, 0, 4, 0, TAU); else c.rect(-3.2, -3.2, 6.4, 6.4); c.fill(); return }
  c.beginPath(); c.moveTo(-2, 0); c.lineTo(-2, -15); c.quadraticCurveTo(-1, -20, 6, -20); c.strokeStyle = '#fffaf0'; c.lineWidth = 4.4; c.stroke(); c.beginPath(); c.moveTo(-1, -15.5); c.quadraticCurveTo(0, -19, 6, -19); c.quadraticCurveTo(4.5, -11, 6.5, -4); c.lineTo(3, -5.5); c.lineTo(-1, -3); c.closePath(); c.lineWidth = 3; c.stroke(); c.fillStyle = this.color; c.fill(); c.strokeStyle = '#5b3a1c'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-2, 0); c.lineTo(-2, -15); c.quadraticCurveTo(-1, -20, 6, -20); c.stroke()
} })

/* ================================================================== *
 *  PART 4. ON THE SCREEN AND IN THE WORLD                             *
 *  Banner poles instead of glowing pillars, a small green sign for    *
 *  the aim, a receipt when somebody pays you.                         *
 * ================================================================== */
const CSS = `
#gm{position:fixed;inset:0;z-index:3;pointer-events:none;font:600 calc(16px*var(--text,1))/1.35 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0}.clean #gm{display:none}.cm-open #gm{visibility:hidden}
.gm-aim{position:absolute;left:18px;top:var(--gm-top,112px);max-width:calc(310px*var(--text,1));padding:8px 14px 9px;background:#14604ae8;border-radius:5px;box-shadow:inset 0 0 0 1.5px #14604a,inset 0 0 0 2.5px #f4f1e6b0,0 2px 7px #0005;opacity:0;transform:translateX(-10px);transition:opacity .25s,transform .25s}.gm-aim.on{opacity:1;transform:none}
.gm-aim small{display:block;font-size:.88em;font-weight:400;color:#dce9dd}.gm-aim small:empty,.gm-aim p:empty,.gm-aim ul:empty{display:none}.gm-aim p{margin:1px 0 0;text-wrap:balance}
.gm-aim .row{display:flex;gap:7px;align-items:center;margin-top:3px;font-size:.88em;font-variant-numeric:tabular-nums}.gm-aim .row svg{width:15px;height:15px;flex:none}.gm-aim .row.off{display:none}
.gm-aim .sub{margin-top:3px;font-size:.88em;color:#ffe2a0}.gm-aim ul{list-style:none;margin:5px 0 0;padding:0;display:grid;gap:3px;font-size:.94em}.gm-aim li b{color:#ffd25e;font-variant-numeric:tabular-nums}
.gm-bar{height:6px;margin-top:6px;background:#0b2b22;border-radius:3px;overflow:hidden}.gm-bar.off{display:none}.gm-bar i{display:block;height:100%;background:#ffd25e;transform-origin:0 0;transform:scaleX(0)}.gm-bar.hot i{background:#f0573f}
.gm-card{position:absolute;left:50%;bottom:170px;width:min(480px,calc(100vw - 24px));transform:translateX(-50%);padding:15px 20px 17px;background:#f7f0dc;color:#22312b;border-radius:6px;border-top:7px solid #d8432f;box-shadow:0 8px 30px #0007;pointer-events:auto;text-align:center}.gm-card[hidden]{display:none}
.gm-card h3{margin:0;font-size:1.25em;text-wrap:balance}.gm-card p{margin:3px 0 13px;font-weight:400;font-size:.94em}.gm-card div{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.gm-card button{padding:10px 8px;font:inherit;color:#fffaf0;background:#14604a;border:0;border-radius:6px;cursor:pointer}.gm-card button+button{background:#5a665f}.gm-card button:hover{background:#a8482c}.gm-card button:focus-visible{outline:3px solid #e2a33a;outline-offset:2px}.gm-card small{display:block;font-size:.88em;font-weight:400;opacity:.9}
.gm-nota{position:absolute;right:18px;top:200px;width:calc(296px*var(--text,1));padding:13px 17px 14px;background:#fdf6e0;color:#22312b;font-size:.94em;box-shadow:0 5px 18px #0006;border-bottom:3px dashed #cfc29a;transform:rotate(-1.2deg) translateX(24px);opacity:0;transition:opacity .3s,transform .3s}.gm-nota.on{opacity:1;transform:rotate(-1.2deg)}
.gm-nota header{display:flex;justify-content:space-between;padding-bottom:5px;border-bottom:2px solid #22312b;font-size:.94em}.gm-nota dl{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;margin:8px 0 0}.gm-nota dt{font-weight:400;font-size:.94em;opacity:.8;align-self:baseline}.gm-nota dd{margin:0}.gm-nota strong{color:#a8321f;font-size:1.2em}.gm-nota ul{list-style:none;margin:7px 0 0;padding:0;font-size:.94em;font-weight:400}
.gm-cut{position:absolute;inset:0;background:#0d2a22;opacity:0}
@media (max-width:640px){.gm-nota{top:150px;right:12px;width:250px}.gm-aim{max-width:240px}.gm-card{bottom:230px}}
@media (prefers-reduced-motion:reduce){.gm-aim,.gm-nota{transition:none;transform:none}.gm-nota.on{transform:none}}`
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e }
const paint = (g: THREE.BufferGeometry, c: string) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
/** Bamboo pole that bends over at the top, with a long cloth hanging from it. x of `uv` says how loosely a point hangs. */
function banner(color: string) {
  const top = (y: number): [number, number] => { const k = clamp((y - 3) / 1.5); return [k * k * .75, y - k * k * .22] }, pts = Array.from({ length: 10 }, (_, i) => { const [x, y] = top((i / 9) * 4.5); return new THREE.Vector3(x, y, 0) }), pole = paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .035, 5).toNonIndexed(), '#c9a25c'); pole.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pole.attributes.position.count * 2), 2))
  const N = 12, p: number[] = [], c: number[] = [], uv: number[] = [], main = new THREE.Color(color), cream = new THREE.Color('#fff3d2'); for (let i = 0; i < N; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const v = (i + b) / N, y = 4.35 - v * 3, [x0] = top(y + .12), w = .62 - v * .12, tip = i === N - 1 && b === 1 ? (a ? .16 : -.12) : 0; p.push(x0 + .05 + a * w, y + tip, 0); (i === 2 || i === N - 2 ? cream : main).toArray(c, c.length); uv.push(a * .9 + .1, v) }
  const cloth = new THREE.BufferGeometry(); cloth.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cloth.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); cloth.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cloth.computeVertexNormals(); return mergeGeometries([pole, cloth])
}
/** Painted dashes on the ground, like a kerb bent into a ring. Radius 1; the marker scales it. */
function dashes(color: string) { const parts: THREE.BufferGeometry[] = []; for (let i = 0; i < 12; i++) parts.push(paint(new THREE.RingGeometry(.86, 1, 3, 1, (i / 12) * TAU, (TAU / 12) * .94).rotateX(-PI / 2), i % 2 ? '#fff3d2' : color)); return mergeGeometries(parts) }
/** Brown paper and string. */
const parcel = () => mergeGeometries([paint(new THREE.BoxGeometry(.4, .24, .3).translate(0, .12, 0), '#b98a52'), paint(new THREE.BoxGeometry(.41, .245, .025).translate(0, .121, 0), '#f1e3bd'), paint(new THREE.BoxGeometry(.025, .245, .31).translate(.03, .121, 0), '#f1e3bd')])
type Flag = { g: THREE.Group; b: THREE.Mesh; r: THREE.Mesh; kind: Mark['jenis'] | ''; /** where the ground was last felt */ x: number; z: number; w: number; y: number }

export class MissionView {
  private root = el('div'); private aim = el('div', 'gm-aim', '<small></small><p role="status"></p><ul></ul><div class="row off"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l7 16-7-4-7 4z" fill="#ffd25e"/></svg><span></span></div><div class="sub"></div><div class="gm-bar off"><i></i></div>')
  private card = el('div', 'gm-card', '<h3></h3><p></p><div><button type="button">Ulangi<small>Enter</small></button><button type="button">Nanti saja<small>X</small></button></div>'); private nota = el('div', 'gm-nota'); private dark = el('div', 'gm-cut')
  private title = this.aim.querySelector('small')!; private text = this.aim.querySelector('p')!; private ul = this.aim.querySelector('ul')!; private row = this.aim.querySelector<HTMLElement>('.row')!; private arrow = this.row.querySelector('svg')!; private far = this.row.querySelector('span')!; private sub = this.aim.querySelector<HTMLElement>('.sub')!; private bar = this.aim.querySelector<HTMLElement>('.gm-bar')!; private fill = this.bar.querySelector('i')!
  private flags: Flag[] = []; private cloth: Record<string, THREE.BufferGeometry> = {}; private rings: Record<string, THREE.BufferGeometry> = {}; private mat: THREE.MeshBasicMaterial; private flat: THREE.MeshBasicMaterial; private box: THREE.Mesh; private wind = { value: 0 }; private view: TalkView; private D = new THREE.Vector3()
  private was = { teks: '', judul: '', sub: '', far: '', deg: 999, bar: -2, n: 0, cut: 0, card: '' as string | null, on: false, mulai: 0, langkah: 0, gagal: 0, opsi: null as unknown, big: false }; private notaT = 0; private dim = 0; private tick = 0; private still = matchMedia('(prefers-reduced-motion:reduce)').matches
  /** `aim: false` when the game's own display shows `game.aim`. `audio`: the running AudioContext, or nothing while the sound is off. */
  constructor(private scene: THREE.Object3D, private game: Missions, private h: (x: number, z: number) => number, private o: { aim?: boolean; audio?: () => AudioContext | null | undefined } = {}) {
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); this.root.id = 'gm'; this.card.hidden = true; this.card.setAttribute('role', 'alertdialog'); this.nota.setAttribute('role', 'status'); this.root.append(this.aim, this.nota, this.dark, this.card); document.body.append(this.root); this.was.n = game.nota.n
    const [a, b] = this.card.querySelectorAll('button'); a.addEventListener('click', e => { e.stopPropagation(); game.retry() }); b.addEventListener('click', e => { e.stopPropagation(); game.later() }); this.view = new TalkView(game.talk, o.audio)
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.mat.onBeforeCompile = s => { s.uniforms.uW = this.wind; s.vertexShader = 'uniform float uW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif(uv.x>0.){float q=uv.x*(.3+uv.y);transformed.z+=sin(uW*3.1+position.y*2.2)*.17*q;transformed.x+=sin(uW*1.7+position.y*1.3)*.07*q;}') };
    this.flat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); for (const k in TINT) { this.rings[k] = dashes(TINT[k as Mark['jenis']]); if (k !== 'orang' && k !== 'kendaraan') this.cloth[k] = banner(TINT[k as Mark['jenis']]) }
    this.box = new THREE.Mesh(parcel(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); this.box.castShadow = true; this.box.visible = false; scene.add(this.box); for (let i = 0; i < 6; i++) this.flags.push(this.flag())
  }
  private flag(): Flag { const g = new THREE.Group(), b = new THREE.Mesh(this.cloth.tujuan, this.mat), r = new THREE.Mesh(this.rings.tujuan, this.flat); r.renderOrder = 2; g.add(b, r); g.visible = false; g.traverse(o => (o.userData.dynamic = true)); this.scene.add(g); return { g, b, r, kind: '', x: NaN, z: 0, w: 0, y: 0 } }

  /** Once per frame, after the camera has moved. */
  update(dt: number, cam: THREE.Camera) {
    const G = this.game, A = G.aim, W = this.was, C = cam.position; this.view.update(); if (!this.still) this.wind.value += dt; this.tick++
    for (let i = 0; i < this.flags.length; i++) {
      const f = this.flags[i], m = G.marks[i]; if (!m || G.freeze) { f.g.visible = false; continue } const d = hypot(m.x - C.x, m.z - C.z); f.g.visible = d < 700; if (!f.g.visible) continue
      if (f.kind !== m.jenis) { f.kind = m.jenis; f.r.geometry = this.rings[m.jenis]; const c = this.cloth[m.jenis]; f.b.visible = !!c; if (c) f.b.geometry = c } if (!(hypot(m.x - f.x, m.z - f.z) < .35 && f.w === m.r)) this.feel(f, m); f.g.position.set(m.x, f.y, m.z); f.r.visible = d < 130;
      const big = max(1, d / 42), e = m.geser ? 1.1 : 0; f.b.scale.setScalar(big); f.b.rotation.y = atan2(C.x - m.x, C.z - m.z); f.b.position.set(cos(f.b.rotation.y) * -e, 0, sin(f.b.rotation.y) * e)
    }
    const p = A.on && A.paket && A.pin; this.box.visible = p; if (p) this.box.position.set(A.x, this.h(A.x, A.z) + .01, A.z)
    if (W.n !== G.nota.n) { W.n = G.nota.n; this.receipt() } if (this.notaT > 0 && (this.notaT -= dt) <= 0) this.nota.classList.remove('on')
    if (W.cut !== G.cut) { W.cut = G.cut; this.dim = 1.25 } if (this.dim > 0) { this.dim = max(0, this.dim - dt * 2.6); this.dark.style.opacity = min(1, this.dim).toFixed(2) }
    const card = G.card; if (card !== W.card) { W.card = card; this.card.hidden = !card; if (card) { this.card.querySelector('h3')!.textContent = card; this.card.querySelector('p')!.textContent = G.dari; document.exitPointerLock?.() } }
    const B = G.bunyi; if (B.mulai !== W.mulai) { W.mulai = B.mulai; this.knock([0, .16], 1) } else if (B.gagal !== W.gagal) { W.gagal = B.gagal; this.knock([0, .3], .55) } else if (B.langkah !== W.langkah) this.knock([0], 1.2); W.langkah = B.langkah
    if (this.o.aim === false || this.tick % 3) return; const on = A.on && !G.freeze, big = document.body.classList.contains('big'); if (on !== W.on || big !== W.big) { W.on = on; W.big = big; this.aim.classList.toggle('on', on); const p = on && document.querySelector('#tl')?.getBoundingClientRect(); if (p && p.height) this.root.style.setProperty('--gm-top', `${Math.round(p.bottom) + 9}px`) } if (!on) return
    if (A.judul !== W.judul) { W.judul = A.judul; this.title.textContent = A.contoh ? `${A.judul} (contoh)` : A.judul } if (A.teks !== W.teks) { W.teks = A.teks; this.text.textContent = A.teks } if (A.sub !== W.sub) { W.sub = A.sub; this.sub.textContent = A.sub }
    if (A.opsi !== W.opsi) { W.opsi = A.opsi; this.ul.replaceChildren(...(A.opsi ?? []).map(o => { const l = el('li'); l.append(o.teks, ' '); l.append(el('b')); return l })) } if (A.opsi && this.tick % 15 === 0) for (let i = 0, k = 0; i < G.marks.length && k < this.ul.childElementCount; i++) if (G.marks[i].jenis === 'pilihan') this.ul.children[k++].lastElementChild!.textContent = metres(this.dist(G.marks[i]))
    const far = A.sisa >= 0 && A.pin ? `${metres(this.dist(A))}, ${Math.ceil(A.sisa)} detik lagi` : A.sisa >= 0 ? `${Math.ceil(A.sisa)} detik lagi` : A.pin ? metres(this.dist(A)) : ''; if (far !== W.far) { W.far = far; this.far.textContent = far; this.row.classList.toggle('off', !far); this.arrow.style.display = A.pin ? '' : 'none' }
    if (A.pin) { cam.getWorldDirection(this.D); const deg = Math.round((wrap(atan2(this.D.x, this.D.z) - atan2(A.x - C.x, A.z - C.z)) * 180) / PI / 4) * 4; if (deg !== W.deg) { W.deg = deg; this.arrow.style.transform = `rotate(${deg}deg)` } }
    const bar = A.bar < 0 ? -1 : Math.round(A.bar * 50) / 50; if (bar !== W.bar) { W.bar = bar; this.bar.classList.toggle('off', bar < 0); this.bar.classList.toggle('hot', bar > .6); this.fill.style.transform = `scaleX(${max(0, bar)})` }
  }
  /** Lays the ring on the slope, above the highest thing it crosses. */
  private feel(f: Flag, m: Mark) { const r = m.r, h = this.h, y = (f.y = h(m.x, m.z)), a = h(m.x - r, m.z), b = h(m.x + r, m.z), c = h(m.x, m.z - r), d = h(m.x, m.z + r); f.x = m.x; f.z = m.z; f.w = r; f.r.scale.set(r, 1, r); this.D.set(a - b, 2 * r, c - d).normalize(); f.r.quaternion.setFromUnitVectors(UP, this.D); f.r.position.y = max(0, (a + b) / 2 - y, (c + d) / 2 - y) + .06 }
  private dist(p: XZ) { const y = this.game.pemain; return hypot(p.x - y.x, p.z - y.z) }
  /** Everybody here writes a receipt, also for things nobody should write down. */
  private receipt() {
    const N = this.game.nota, row = (a: string, b: string | HTMLElement) => { const t = el('dt'), d = el('dd'); t.textContent = a; d.append(b); return [t, d] }, h = el('header'), l = el('dl'), u = el('ul'), sum = el('strong'); h.append('Kuitansi', ` no. ${String(N.n).padStart(3, '0')}`); sum.textContent = N.uang > 0 ? rp(N.uang) : 'Terima kasih saja'
    l.append(...row('Dari', N.dari), ...row('Sebesar', sum), ...row('Untuk', N.contoh ? `${N.judul} (contoh)` : N.judul)); u.append(...N.catatan.map(c => { const i = el('li'); i.textContent = c; return i })); this.nota.replaceChildren(h, l, u); this.nota.classList.add('on'); this.notaT = 6.5; this.knock([0, .15, .3, .52], 1.15)
  }
  /** The kentongan: hollow wood, never a jingle. */
  private knock(when: number[], pitch: number) { const c = this.o.audio?.(); if (!c || c.state !== 'running') return; for (const w of when) for (const [f, v, len] of [[430, .16, .16], [790, .06, .07], [215, .09, .2]]) { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + .02 + w; o.type = 'triangle'; o.frequency.setValueAtTime(f * pitch * 1.08, t); o.frequency.exponentialRampToValueAtTime(f * pitch, t + .03); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02) } }
}
const UP = new THREE.Vector3(0, 1, 0), metres = (d: number) => (d < 100 ? `${Math.round(d / 5) * 5} m` : d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`)
