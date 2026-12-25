import * as THREE from 'three'
import type { Actor, Bus, Crime, Drivers, Event, Now, People, Place, Ride, Spot, XZ } from './types'
import { Person } from '../people'
import { CastLook, wardrobe } from '../cast'
import { casting } from './casting'
import { ucap } from './ucapan'
import type { Look } from '../people'
import { Rng, clamp, lerp, smooth } from '../util'
import { Nav } from './shops'

/* ------------------------------------------------------------------ *
 *  HEAT: the town reacts. Nothing counts until somebody sees or hears *
 *  it, and the neighbours are always there before the police.         *
 * ------------------------------------------------------------------ */

/** Neighbours on scooters. The host owns the vehicles and drives them on its roads; the heat only says where to. */
export type Riders = {
  /** Send up to n riders in from a road the player cannot see. Returns how many will come. */ call(n: number, to: XZ): number
  /** Every frame while they are wanted: the last spot anybody knows about. */ chase(to: XZ, dt: number): void
  /** They count as eyes, and as hands when they stand next to you. */ list: readonly { x: number; z: number; v: number }[]
  /** Give up and ride home. */ stop(): void
}
/** What the host can add. Everything is optional: without it the heat makes do with `place`. */
export type Help = {
  /** true when nothing solid stands between two points at eye height, null when you cannot tell cheaply: then `place` decides */ clear?(ax: number, az: number, bx: number, bz: number): boolean | null
  /** 0 dark, 1 lit: street lamps and stalls at night */ light?(x: number, z: number): number
  /** doors an owner can come out of */ doors?(x: number, z: number, r: number): Spot[]
  /** moving vehicles, so nobody runs out in front of one */ drivers?: Drivers; /** pushes somebody out of a vehicle in traffic */ block?(p: XZ, r: number): boolean
  /** the owner sees that he cannot catch his vehicle any more: detail/sandal.ts takes him over when it calls `lepas` */ sandal?(a: Actor, r: Ride, lepas: () => void): boolean
  riders?: Riders; /** true when only a low fence is in the way: walk straight at it, game/vault.ts takes them over */ over?(a: Actor, x: number, z: number): boolean
  /** game/police.ts sends its own officers: level 4 only raises the level here */ patrol?: boolean
}
export type Bill = { by: 'warga' | 'polisi'; fine: number; hours: number; ride: Ride | null; crimes: number }

/* ---- what people say. `Mas` is the player. ---- */
export const LINES = {
  ask: ['Mas, motore sampeyan ta iku?', 'Kuncine endi, Mas?', 'Lho, kok diutak-atik?', 'Yang punya lagi beli gorengan lho, Mas.', 'Dari tadi muter terus, cari apa?', 'Mogok ta, Mas? Kok celingukan.', 'Karcis parkirnya mana, Mas?'],
  maling: ['MALING! MALING!', 'Maling, rek! Maling!', 'Woi! Motore sopo iku!', 'Maliiing! Yang bangun, bangun!'],
  relay: ['Endi? Endi malinge?', 'Maling di mana?', 'Kejar dulu, tanya nanti!', 'Cegat, rek! Cegat!', 'Titip dagangan! Titip!', 'Sing endi? Sing endi wonge?', 'Ayo, rek! Mumpung rame!'],
  chase: ['Mandek, Mas! Ngobrol dulu!', 'Lapo mlayu, Mas!', 'Kamu lewat kanan, aku lewat kiri!', 'Sandalku copot! Tunggu!', 'Jangan lari, saya capek!', 'Potong lewat gang!'],
  ride: ['Itu cicilannya masih sebelas bulan!', 'Bensinnya tinggal segaris, Mas!', 'Cegat ngarep! Ngarep!', 'Remnya blong lho itu!'],
  point: ['Itu! Itu! Ke sana!', 'Barusan belok! Eh, lurus!', 'Jaket itu! Yang pakai jaket!'],
  film: ['Bentar, sinyalnya ilang.', 'Rek, live, rek! Ada maling!', 'Yah, blur.', 'Kirim ke grup RT dulu.'],
  run: ['Aku nggak ikut-ikut!', 'Nggak lihat, nggak lihat!', 'Aduh, jemuranku!'],
  freeze: ['Lho, lho, lho.', 'Ini syuting ta?', 'Waduh.'],
  alarm: ['Paling kucing.', 'Alarm siapa itu? Berisik!'],
  owner: ['Lho, motorku!', 'Heh! Sampeyan ngapain!', 'Tak tinggal beli kopi sebentar lho!'],
  gone: ['Lho... tadi parkir sini kok.', 'Helmnya aja ditinggal, rek.'],
  call: ['Halo, Pak? Iya, maling. Bukan, bukan saya.', 'Sudah saya telepon. Katanya otw.'],
  tired: ['Wis, wis. Napas dulu.', 'Kolesterolku, rek.', 'Yang penting sudah dikejar.', 'Awas kamu ya. Besok. Kalau inget.', 'Mlayune banter, jan.'],
  lost: ['Tadi ke sini kok.', 'Cek belakang warung.', 'Lapor RT besok aja, RT-nya tidur.'],
  held: ['Duduk, Mas. Duduk dulu.', 'Jangan ada yang main tangan! Tunggu petugas.', 'KTP-nya mana, KTP?', 'Difoto dulu buat grup.', 'Masih muda lho. Eman.', 'Tak kira kenal, ternyata nggak.'],
  cop: ['Berhenti di tempat, Mas!', 'Permisi, permisi. Petugas lewat.', 'Tadi larinya ke mana, Bu?'],
  copSeek: ['Ciri-cirinya jaket? Di sini semua pakai jaket.', 'Motornya hitam? Hitam semua, Pak.'],
  copQuit: ['Dicatat saja dulu.', 'Laporannya diketik besok. Printernya rusak.'],
  copHeld: ['Ikut ke pos sebentar, Mas.', 'Sudah, bubar. Yang saksi jangan bubar.', 'Surat-suratnya ada?'],
  give: ['Wis, wis, gowoen! Koplingnya keras, Mas.', 'Iya, iya, saya turun! Nasi bungkusnya boleh dibawa?'],
  cling: ['Eh, eh, eh! Belanjaanku masih di situ!', 'Sik! Sik! Tasku!'],
  fight: ['Enak ae! Turun!', 'Beli sendiri, Mas! Beli!'],
  know: ['Lho, iki wonge sing wingi!', 'Mukamu masih ada di HP-ku, Mas.', 'Sampeyan yang bawa kendaraanku, kan?'],
  hit: ['Aduh! Ini gang, Mas, bukan sirkuit.', 'Lihat jalan, Mas, jangan lihat bianglala.'], /* by a fist or a firecracker, not by wheels */ blow: ['Aduh! Salahku opo, Mas?', 'Heh! Sakit, Mas!', 'Lho, lho! Kenal aja nggak!'],
}
type Say = keyof typeof LINES
/** The same words when it was a car. */
const CAR: [RegExp, string][] = [[/otore/, "obil'e"], [/otorku/, 'obilku'], [/otornya/, 'obilnya'], [/Helmnya/, 'Sandalnya']]

const TAU = Math.PI * 2, { sin, cos, atan2, hypot, min, max, abs, floor, PI } = Math
const wrap = (a: number) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI }
const toward = (x: number, to: number, step: number) => (x < to ? min(to, x + step) : max(to, x - step))
/** 0 by day, 1 at night. */
const dark = (h: number) => (h > 12 ? smooth(17.5, 18.9, h) : 1 - smooth(4.9, 5.9, h))

/* ---- the numbers that make it easy or hard ---- */
export const TUNE = {
  /** metres a person can make out what you are doing: day, night without lamps, and what rain leaves of it */ day: 32, night: 12.5, rain: .7,
  /** how quickly each thing gets noticed at close range, per second */ eye: { steal: 1.2, alarm: 2.1, carjack: 3.6, hit: 2.4 } as Record<Crime, number>,
  /** metres a shout carries: day, quiet night */ shout: 21, still: 29,
  /** seconds without being seen before each level drops */ fade: [0, 5, 7, 9, 12],
  /** seconds of chase before somebody rings the post, and until the post arrives by day */ ring: 13, arrive: 34,
  /** most people running after you at once, on foot against foot and once half the kampung knows */ pack: [3, 5],
  /** seconds the scooters keep looking before the fuel runs low */ fuel: 32,
}

type Role = 'idle' | 'look' | 'wait' | 'run' | 'freeze' | 'film' | 'point' | 'chase' | 'give' | 'cling' | 'fight' | 'rest' | 'home'
type Arm = '' | 'point' | 'film' | 'up' | 'puff' | 'grab'
/** What one person knows and wants. */
type Mind = {
  a: Actor; role: Role; /** time in this role */ t: number; /** length of this role, drawn when it starts */ len: number; /** we steer them */ own: boolean; /** we added them, so we take them away again */ extra: boolean; cop: boolean; owner: boolean
  see: boolean; view: number; /** last time they saw the player */ at: number; seen: number; need: number; sure: boolean; next: number; /** how many mouths the news went through */ gen: number
  top: number; wind: number; quiet: number; slot: number; crumb: number; gx: number; gz: number; hunt: number
  /** when the chase began for them */ t0: number; side: number; sideT: number; px: number; pz: number; pt: number; jams: number; /** waiting for a car to pass */ stop: number; roadT: number
  /** the way round whatever stands in between, and when to look again */ way: number[]; wi: number; look: number
  hx: number; hz: number; ha: number; trail: Float32Array; n: number; pose: Arm; /** arms on their way back down */ last: Arm; w: number
}
const CRUMBS = 64, TRAIL = 32
const mind = (): Mind => ({ a: null as unknown as Actor, role: 'idle', t: 0, len: 0, own: false, extra: false, cop: false, owner: false, see: false, view: 0, at: -99, seen: 0, need: 1, sure: false, next: 0, gen: 0, top: 5, wind: 20, quiet: 0, slot: 0, crumb: 0, gx: 0, gz: 0, hunt: 0, t0: 0, side: 1, sideT: 0, px: 0, pz: 0, pt: 0, jams: 0, stop: 0, roadT: 0, way: [], wi: 0, look: 0, hx: 0, hz: 0, ha: 0, trail: new Float32Array(TRAIL * 2), n: 0, pose: '', last: '', w: 0 })

/** A few fixed looks for owners and officers: the same look shares one body, so adding somebody costs next to nothing. */
const OWNERS: Look[] = [0, 1, 2, 3, 4].map(i => casting.owner(i))
/** Neutral grey-blue shirt and cap: our own town, no real force. */
const OFFICERS: Look[] = [0, 1].map(i => casting.officer(i))

export class Heat {
  /** 0 calm, 1 suspicion, 2 neighbours on foot, 3 half the kampung and a phone call, 4 police */ level: 0 | 1 | 2 | 3 | 4 = 0
  /** 0..1, how far this level has cooled down */ cool = 0
  /** 0..1, how strongly hands hold you (or your vehicle) back right now. The host multiplies the wanted speed by 1 - drag. */ drag = 0
  /** 0..1, at 1 they have you */ grip = 0
  /** set while you are surrounded: the host takes the controls away until the 'caught' event */ held: 'warga' | 'polisi' | null = null
  /** the vehicle whose mini game is open right now, null when it closes: this is what people get to see before anything is stolen */ fiddle: Ride | null = null
  /** what the last arrest costs, ready when 'caught' is sent */ bill: Bill = { by: 'warga', fine: 0, hours: 0, ride: null, crimes: 0 }
  private t = 0; private minds: Mind[] = []; private spare: Mind[] = []; private of = new Map<Actor, Mind>(); private P!: Now['player']; private rain = 0
  private act: { what: Crime; ride: Ride | null; x: number; z: number; from: number; /** seen by us through `fiddle` */ live: boolean } | null = null; private loud = -99; private loot: Ride | null = null; private rode = false; private lootT = 0; private last = -99; private crimes = 0; private hits = 0; private peak = 0
  private eyes = -99; private stare = -99; private lx = 0; private lz = 0; private la = 0; private range = 20; private night = 0; private mask = 0; private pull = 1; private ate = -999
  private crumbs = new Float32Array(CRUMBS * 2); private cn = 0; private turn = 0; private scanT = 0; private hot = 0; private cops = 0; private sent = false; private riding = 0; private fuel = 0; private heldT = 0; private sayT = 0; private runT = 0
  private due: { t: number; ride: Ride | null; x: number; z: number } | null = null; private asked = new Set<number>(); private victims: { a: Actor; ride: Ride | null; until: number }[] = []
  /** People who will know your face again. */ private grudge: { seed: number; next: number }[] = []; private used: string[] = []; private q: XZ = { x: 0, z: 0 }

  private nav: Nav; private looked = 0
  constructor(private place: Place, private people: People, private bus: Bus, private rng: Rng, private help: Help = {}) { this.nav = new Nav(place, true); bus.on(e => this.on(e)) }
  /** Builds the fixed looks while the town is loading, so the first owner or officer does not cause a hitch. */
  static warm() { void wardrobe.warm([...OWNERS, ...OFFICERS] as CastLook[]) }

  /* ================= what happened ================= */
  private on(e: Event) {
    if (e.t === 'sale' && e.player) this.ate = this.t; if (e.t !== 'crime') return
    const ride = e.ride ?? null; if (!this.level && this.t - this.last > 40) this.crimes = this.hits = 0; this.last = this.t; if (e.what === 'hit') { this.hits++; if (this.act) { if (e.victim && this.P) this.bumped(e.victim, !!ride); return } } else { if (!ride || ride !== this.loot) this.crimes++; if (ride) { this.loot = ride; this.lootT = this.t } }
    if (!this.act || this.act.what !== 'carjack' || e.what === 'carjack') this.act = { what: e.what, ride, x: e.x, z: e.z, from: this.t, live: false }
    this.scanT = 0; if (e.what === 'alarm') { this.loud = this.t + 9; if (!ride || !this.asked.has(ride.id)) { if (ride) this.asked.add(ride.id); if (this.rng.chance(.8)) this.due = { t: this.t + this.rng.range(2.5, 6), ride, x: e.x, z: e.z } } }
    if (e.victim && e.what === 'carjack') this.victims.push({ a: e.victim, ride, until: this.t + 5 }); else if (e.victim && this.P) this.bumped(e.victim, !!ride)
  }
  /** Still at it? The act lasts as long as you stand at a vehicle that is not yours, whether the theft reports once or often. */
  private busy() {
    const A = this.act!, age = this.t - A.from, P = this.P; if (A.what === 'hit') return age < 1.6; if (A.what === 'carjack') return age < 5; if (A.live) return age < 1
    const x = A.ride?.x ?? A.x, z = A.ride?.z ?? A.z; return age < 3.5 || (!P.ride && age < 16 && hypot(P.x - x, P.z - z) < 2.6)
  }

  update(dt: number, now: Now) {
    this.t += dt; const P = (this.P = now.player), t = this.t; this.rain = now.rain; this.drag = 0
    if (this.held) { this.holding(dt); return }
    const F = this.fiddle; if (F && (!this.act || this.act.what === 'steal')) { if (F !== this.loot) { this.crimes++; this.loot = F } this.lootT = this.last = t; if (this.act) { this.act.from = t; this.act.live = true } else { this.act = { what: 'steal', ride: F, x: F.x, z: F.z, from: t, live: true }; this.scanT = 0 } }
    if (this.act && !this.busy()) this.act = null
    if (!this.act && !this.level && !this.minds.length && !this.due && !this.victims.length) { this.grip = 0; this.cn = 0; this.recall(dt); return }
    this.night = dark(now.hour); const lit = this.night ? this.help.light?.(P.x, P.z) ?? 0 : 0; this.range = lerp(TUNE.day, TUNE.night, this.night * (1 - lit * .75)) * lerp(1, TUNE.rain, now.rain)
    if ((this.scanT -= dt) <= 0) { this.scanT = .25; this.scan() }
    if (this.due && t > this.due.t) this.owner()
    for (let i = this.victims.length - 1; i >= 0; i--) this.victim(i)
    if (t - this.eyes < 1.5) this.drop(); this.watch(); this.slots(dt)
    let pull = 0; for (let i = this.minds.length - 1; i >= 0; i--) { const m = this.minds[i]; this.think(m, dt); if (m.role === 'chase' || m.role === 'fight') { const d = hypot(m.a.x - P.x, m.a.z - P.z), arm = P.ride?.kind === 'car' ? 2.35 : 1.3; if (d < arm) { pull += m.cop ? .8 : m.role === 'fight' ? .3 : .42; m.pose = 'grab'; this.drag += (m.cop ? .4 : .27) * (abs(P.speed) > 2 ? .6 : 1) } else if (m.pose !== 'film' || m.quiet < t) m.pose = '' } }
    const R = this.help.riders; if (R && this.riding) { if ((this.fuel -= dt) < 0) { this.riding = 0; R.stop() } this.q.x = this.lx; this.q.z = this.lz; R.chase(this.q, dt); for (const r of R.list) if (r.v < 2 && hypot(r.x - P.x, r.z - P.z) < 2) { pull += .35; this.drag += .25 } }
    // hands: standing still is quick, tearing yourself loose while running is not hopeless
    this.drag = min(this.drag, .72); const v = abs(P.speed), fast = P.ride ? smooth(.7, 2.8, v) : smooth(1.5, 6, v) * .75; this.grip = clamp(this.grip + (pull ? pull * (1 - fast) * (P.ride?.kind === 'car' ? .4 : 1) : -.7) * dt)
    if (this.grip >= 1) { this.seize(); return }
    this.fade(dt)
  }

  /* ================= who is around, and what they can see ================= */
  private scan() {
    const P = this.P, list = this.people.near(P.x, P.z, max(this.range, 26)); let calm = 0, sure = 0, stare = 0
    for (const a of list) {
      const m = this.of.get(a), d = hypot(a.x - P.x, a.z - P.z); if (d < 7 && (!m || !m.sure)) calm++; if (m) { if (m.sure) sure++; if (m.sure || m.role === 'look') stare++; continue }
      if (this.act && this.minds.length < 40 && d < this.range) this.know(a)
    }
    this.runT = sure; this.pull = (this.loud > this.t ? 2.2 : 1) * (1 + min(5, stare) * .5); // one person staring makes the next one look
    const sit = !P.ride && P.person.sit > 0; this.mask = sit ? (this.t - this.ate < 240 ? .85 : .72) : calm > 3 && !P.ride && abs(P.speed) < 2.4 ? lerp(.45, .65, clamp((calm - 4) / 6)) : 0
    if (this.act && this.loud > this.t) for (const a of list) { const m = this.of.get(a); if (m && m.role === 'idle' && !m.sure && this.rng.chance(.12) && hypot(a.x - P.x, a.z - P.z) < 22) { this.notice(m, 'alarm') } }
  }
  private know(a: Actor) {
    let m = this.of.get(a); if (m) return m; const r = this.rng, L = a.p.look, young = clamp(1 - L.age * .9), fit = clamp(young * .75 + r.next() * .35 - max(0, L.build - 1.08) * 1.2)
    m = this.spare.pop() ?? mind(); m.a = a; m.role = 'idle'; m.t = m.len = 0; m.own = m.extra = m.cop = m.owner = m.see = m.sure = false; m.view = m.seen = 0; m.at = -99; m.need = r.range(.7, 1.45); m.next = this.t + r.next() * .15; m.gen = 0
    m.top = lerp(4.5, 5.85, fit); m.wind = lerp(6, 16, fit) * r.range(.85, 1.2); m.quiet = 0; m.crumb = this.cn; m.gx = a.x; m.gz = a.z; m.hunt = 0; m.sideT = m.jams = m.stop = m.roadT = m.n = m.w = m.way.length = m.wi = m.look = 0; m.pt = this.t; m.px = a.x; m.pz = a.z; m.hx = a.x; m.hz = a.z; m.ha = a.p.heading; m.pose = m.last = ''
    this.minds.push(m); this.of.set(a, m); return m
  }
  /** Nothing solid in between. Something thinner than a step is only a pole. */
  private clear(ax: number, az: number, bx: number, bz: number) {
    const k = this.help.clear?.(ax, az, bx, bz) ?? null; if (k !== null) return k; const d = hypot(bx - ax, bz - az), n = floor((d - 1.4) / .5), q = this.q; let run = 0
    for (let i = 1; i <= n; i++) { const k = (.7 + i * .5) / d; q.x = lerp(ax, bx, k); q.z = lerp(az, bz, k); if (this.place.collide(q, .05)) { if (++run > 1) return false } else run = 0 } return true
  }
  /** A few eyes per frame, everybody about six times a second. */
  private watch() {
    const n = this.minds.length, P = this.P, hidden = this.t - this.eyes > 2.2 ? this.mask : 0; let rays = 4
    for (let k = 0; k < n && rays > 0; k++) {
      const m = this.minds[(this.turn = (this.turn + 1) % n)]; if (m.next > this.t) continue; m.next = this.t + .16; m.view = 0; m.see = false; if (m.role === 'home' || m.role === 'run' || m.role === 'rest') continue
      const a = m.a, dx = P.x - a.x, dz = P.z - a.z, d = hypot(dx, dz), R = m.sure ? this.range * (1 - hidden) : this.range; if (d > R) continue
      const c = d > .1 ? (dx * sin(a.p.heading) + dz * cos(a.p.heading)) / d : 1, cone = m.sure ? (c > -.3 || d < 4 ? 1 : 0) : c > .5 ? 1 : c > -.1 ? .4 : d < 2.6 ? .35 : 0; if (!cone) continue; rays--; if (!this.clear(a.x, a.z, P.x, P.z)) continue
      m.see = true; m.at = this.t; m.crumb = this.cn; m.view = cone * (.1 + 1.05 * (1 - d / R) ** 1.6); if (m.sure) this.spotted(); else if (m.role === 'look') this.stare = this.t
    }
    const L = this.help.riders?.list; if (L && this.riding && this.level > 1) for (const r of L) if (rays-- > 0 && hypot(r.x - P.x, r.z - P.z) < this.range * 1.15 * (1 - hidden) && this.clear(r.x, r.z, P.x, P.z)) this.spotted()
  }
  /** One of theirs has the player in sight right now. */
  spot() { if (this.level && this.P) this.spotted() }
  /** Somebody else saw or heard it: the level goes to n at once. */
  report(n: 1 | 2 | 3 | 4, x: number, z: number) { if (!this.P || this.held) return; const was = this.level; this.eyes = this.t; this.lx = x; this.lz = z; this.raise(n); if (n === 4) this.sent = true; else if (n === 3 && was < 3) this.cops = this.t + TUNE.arrive }
  private spotted() { const P = this.P; this.eyes = this.t; this.lx = P.x; this.lz = P.z; this.la = P.heading }
  /** The way you took, so that people can follow it round corners. */
  private drop() { const P = this.P, C = this.crumbs, k = ((this.cn - 1 + CRUMBS) % CRUMBS) * 2; if (this.cn && hypot(P.x - C[k], P.z - C[k + 1]) < 1.4) return; const j = (this.cn++ % CRUMBS) * 2; C[j] = P.x; C[j + 1] = P.z }

  /* ================= noticing, telling, deciding ================= */
  private raise(n: 1 | 2 | 3 | 4) { if (n <= this.level) { this.cool = max(0, this.cool - .3); return } if (this.level < 2 && n > 1) { this.hot = 0; this.sent = false; this.nav.forget() } this.level = n; this.cool = 0; this.peak = max(this.peak, n); this.bus.emit({ t: 'heat', level: n }) }
  /** Somebody on a seat, or busy with another module, can only look, point and shout. */
  private take(m: Mind) { if (m.own) return true; if (m.a.p.sit) return false; m.own = this.people.take(m.a, 'heat'); if (m.own) { m.hx = m.a.x; m.hz = m.a.z; m.ha = m.a.p.heading; m.n = 0 } return m.own }
  private to(m: Mind, role: Role, len = 99) { if (role === 'chase') m.t0 = this.t; m.role = role; m.t = 0; m.len = len; m.pose = '' }
  /** Something is off: stop and stare. */
  private notice(m: Mind, how: Say = 'ask') { this.take(m); this.to(m, 'look', how === 'alarm' ? 3.5 : 6); this.raise(1); m.gx = this.P.x; m.gz = this.P.z; if (how === 'alarm') { if (this.rng.chance(.3)) this.say(m, 'alarm') } else if (this.act?.what === 'hit' && this.act.ride /* a line about driving, not for fists or firecrackers */) this.say(m, 'hit') }
  /** Somebody you ran into has an opinion about it. */
  private bumped(a: Actor, wheels: boolean) { const m = this.know(a); if (m.sure || m.role !== 'idle') return; this.take(m); this.to(m, 'look', 3.5); this.raise(1); this.say(m, wheels ? 'hit' : 'blow', true) }
  /** Now they know. `from`: somebody they heard it from. */
  private tell(m: Mind, from: Mind | null) { if (m.sure) return; m.sure = true; m.gen = from ? from.gen + 1 : 0; this.take(m); const d = from ? hypot(from.a.x - m.a.x, from.a.z - m.a.z) : 0; if (from) { m.gx = from.a.x; m.gz = from.a.z; m.crumb = this.nearest(m) } else this.spotted(); this.to(m, 'wait', this.rng.range(.45, 1.15) + d * .05) }
  private nearest(m: Mind) { const C = this.crumbs; let b = this.cn, e = 1e9; for (let i = max(0, this.cn - CRUMBS + 4); i < this.cn; i++) { const k = (i % CRUMBS) * 2, d = hypot(C[k] - m.a.x, C[k + 1] - m.a.z) - (this.cn - i < 6 ? 2 : 0); if (d < e) { e = d; b = i } } return b }
  /** Run, freeze, film, point or give chase: it depends on the person. */
  private react(m: Mind) {
    const r = this.rng, a = m.a, L = a.p.look, b = clamp((a.brave ?? .5) + r.range(-.1, .1)) + (m.owner ? .5 : 0); let pack = 0; for (const o of this.minds) if (o.role === 'chase' && !o.cop) pack++
    const role: Role = L.kid ? (b < .5 ? 'run' : 'point') : b < .18 ? 'run' : b < .34 ? 'freeze' : b < .5 ? (L.age < .6 ? 'film' : 'freeze') : b < .64 || (L.age > .82 && !m.owner) || !m.own ? 'point' : pack < TUNE.pack[this.level > 2 ? 1 : 0] || m.owner ? 'chase' : r.chance(.5) ? 'film' : 'point'
    this.to(m, role, role === 'run' ? r.range(3.5, 6) : role === 'freeze' ? r.range(3, 6) : role === 'film' ? r.range(9, 16) : role === 'point' ? r.range(7, 12) : 99)
    if (role === 'chase' || role === 'point') { if (m.gen < 2) this.shout(m, m.owner ? 'owner' : m.gen ? 'relay' : 'maling'); else this.raise(2) } else { this.raise(1); if (r.chance(.6)) this.say(m, role as Say) }
  }
  /** Everybody within earshot knows a moment later. Walls take half of it, rain some more; a quiet night carries far, but fewer are there to hear it. */
  private shout(m: Mind, how: Say) {
    this.say(m, how, true); this.raise(2); const R = lerp(TUNE.shout, TUNE.still, this.night) * (1 - this.rain * .35), a = m.a
    for (const o of this.people.near(a.x, a.z, R)) { if (o === a || this.minds.length > 40) continue; const k = this.of.get(o); if (k?.sure) continue; const d = hypot(o.x - a.x, o.z - a.z); if (d > R * .5 && !this.clear(a.x, a.z, o.x, o.z)) continue; this.tell(k ?? this.know(o), m) }
  }
  private say(m: Mind, how: Say, must = false) {
    const P = this.P, a = m.a; if ((!must && (!m.own || m.quiet > this.t || this.sayT > this.t)) || hypot(a.x - P.x, a.z - P.z) > 45) return; const L = LINES[how], own = ucap(a.p.look, how); let s: string = own ?? this.rng.pick(L); for (let i = 0; i < 5 && !own && this.used.includes(s); i++) s = this.rng.pick(L)
    if (this.used.lastIndexOf(s) > this.used.length - 5 && this.used.includes(s)) return // everybody shouting the same line is one line too many
    this.used.push(s); if (this.used.length > 14) this.used.shift(); m.quiet = this.t + 3.2 + this.rng.next() * 3; this.sayT = this.t + .7; if (this.loot?.kind === 'car') for (const [x, y] of CAR) s = s.replace(x, y); this.bus.emit({ t: 'shout', text: s, who: a })
  }

  /* ================= what each of them does ================= */
  private think(m: Mind, dt: number) {
    const a = m.a, P = this.P, d = hypot(P.x - a.x, P.z - a.z), r = this.rng, A = this.act; m.t += dt
    if (!m.own && m.role !== 'idle' && m.role !== 'wait' && m.role !== 'look' && m.t > m.len && !m.see) { this.forget(m); return }
    if (!m.own && m.sure && m.role !== 'wait' && this.level > 1 && a.by === null && this.take(m)) this.to(m, 'wait', r.range(.5, 1.3)) // put down the plate, or came out of the shop, to join in
    switch (m.role) {
      case 'idle':
        if (!A) { this.forget(m); return } m.seen += m.view * TUNE.eye[A.what] * this.pull * dt; if (m.seen < m.need) return
        if (A.what === 'carjack') this.tell(m, null); else this.notice(m); return
      case 'look': {
        if (!m.own) this.take(m); if (A && A.what !== 'hit') { m.seen += m.view * TUNE.eye[A.what] * this.pull * dt; m.t = min(m.t, m.len - 2) } const gone = this.loot && P.ride === this.loot && this.t - this.lootT < 25
        if (m.see && (m.seen > m.need * 1.45 + .15 || (gone && r.chance(dt * 2.4)) || (this.hits > 2 && r.chance(dt)))) { this.tell(m, null); return }
        if (d < 15 && m.see && m.t > .7 && A?.what === 'steal' && r.chance(dt * .8)) this.say(m, 'ask')
        // the bold ones walk up and ask
        if (m.see && A && (a.brave ?? .5) > .5 && d > 4 && d < 16 && m.t > .8) this.go(m, P.x, P.z, 1.35, dt); else this.face(m, dt); if (m.t > m.len) this.leave(m); return }
      case 'wait': this.face(m, dt); if (m.t > m.len) this.react(m); return
      case 'freeze': this.face(m, dt); if (m.t > m.len) this.leave(m); return
      case 'run': { const k = max(d, .1); if (m.own) this.walk(m, a.x - ((P.x - a.x) / k) * 5, a.z - ((P.z - a.z) / k) * 5, 4.1, dt); if (m.t > m.len || d > 26) this.leave(m); return }
      case 'point': this.face(m, dt); if (m.see) { m.pose = 'point'; if (r.chance(dt * .4)) this.say(m, 'point') } else m.pose = ''; if ((m.t > m.len && !m.see) || m.t > 22 || this.level < 2) this.leave(m); return
      case 'film': m.pose = 'film'; if (m.own && m.see && (d > 11 || d < 4.5)) this.walk(m, d < 4.5 ? a.x * 2 - P.x : P.x, d < 4.5 ? a.z * 2 - P.z : P.z, d < 4.5 ? 1.5 : 2.3, dt); else this.face(m, dt); if (r.chance(dt * .25)) this.say(m, 'film'); if ((m.t > m.len && !m.see) || m.t > 28 || (m.t > 4 && this.t - m.at > 4)) this.leave(m); return
      case 'chase': this.chase(m, d, dt); return
      case 'give': this.face(m, dt); if (m.t < 1.6) { m.pose = 'up'; if (d < 3.2) this.walk(m, a.x * 2 - P.x, a.z * 2 - P.z, 1.3, dt, true) } else if (m.t > m.len || d > 7) { m.sure = true; m.top = max(m.top, 5); if (r.chance(.8)) { this.spotted(); this.to(m, 'point', 9); this.shout(m, 'maling') } else this.leave(m) } return
      case 'cling': case 'fight': this.hang(m, d, dt); return
      case 'rest': m.pose = m.t < m.len - .6 ? 'puff' : ''; a.v = toward(a.v, 0, dt * 6); if (m.t > m.len) this.leave(m); return
      case 'home': this.home(m, d, dt)
    }
  }
  private chase(m: Mind, d: number, dt: number) {
    const P = this.P, a = m.a, r = this.rng, t = this.t, C = this.crumbs, near = t - m.at < .45
    if (this.level < 2) { m.hunt += dt; if (m.hunt > .4 + m.need) this.quit(m, m.cop ? 'copQuit' : 'lost'); return }
    m.wind -= dt * (a.v > 3 ? 1 : -.25); const puffed = m.wind < 0, top = puffed ? 2.5 : m.top; if (m.wind < -4.5 || (d > 70 && !near) || m.jams > 5) { this.quit(m, 'tired'); return }
    if (near && m.owner && !m.cop && P.ride && P.ride === this.loot && this.help.sandal?.(a, P.ride, () => { this.lose(a); this.people.give(a) })) return
    if (near) {
      // to your side of the ring, a little ahead of where you are going, so the group closes in instead of queueing up
      m.hunt = 0; const R = P.ride ? (P.ride.kind === 'car' ? 1.9 : 1.05) : .95, k = min(.75, d / 9) * abs(P.speed) * (P.speed < 0 ? -1 : 1), s = m.slot, x = P.x + sin(P.heading) * k + sin(s) * R, z = P.z + cos(P.heading) * k + cos(s) * R, e = hypot(x - a.x, z - a.z)
      if (e > .3) this.go(m, x, z, min(top, max(abs(P.speed) + .8, e * 3)), dt); else this.face(m, dt); if (d > 2 && (m.cop || abs(P.speed) > 1.4) && r.chance(dt * .3)) { if (m.cop) this.say(m, 'cop'); else if (m.gen < 5 && r.chance(.3)) this.shout(m, P.ride ? 'ride' : 'chase'); else this.say(m, P.ride ? 'ride' : 'chase') } return
    }
    if (!m.cop && t - max(m.at, m.t0) > 5 && d > 20) { this.quit(m, 'lost'); return } // out of sight and far ahead: that was that
    if (!this.cn) { this.go(m, m.gx, m.gz, top, dt); if (hypot(m.gx - a.x, m.gz - a.z) < 2) m.hunt += dt * 2; if (m.hunt > 4) this.quit(m, 'lost'); return }
    m.crumb = max(m.crumb, this.cn - CRUMBS + 2, 0); if (m.crumb < this.cn) { // follow the trail
      const k = (m.crumb % CRUMBS) * 2, e = hypot(C[k] - a.x, C[k + 1] - a.z); if (e < 1.5) m.crumb++; this.go(m, C[k], C[k + 1], top, dt); m.hunt = 0; return }
    // trail ends here: guess on in the same direction, then look about
    const first = m.hunt === 0; m.hunt += dt; if (first) { const w = r.range(-.7, .7), f = m.cop ? r.range(6, 16) : r.range(4, 9); m.gx = this.lx + sin(this.la + w) * f; m.gz = this.lz + cos(this.la + w) * f } const e = hypot(m.gx - a.x, m.gz - a.z)
    if (e > 1.2 && m.stop <= 0) this.go(m, m.gx, m.gz, m.cop ? 3.4 : 2.7, dt); else { a.v = toward(a.v, 0, dt * 6); a.p.lookYaw = a.p.heading + sin(t * 2.2 + m.need * 9) * 1.1; if (m.cop && r.chance(dt * .5)) { const w = r.range(0, TAU), f = r.range(5, 8 + m.hunt); m.gx = this.lx + sin(w) * f; m.gz = this.lz + cos(w) * f; a.p.lookYaw = null } }
    if (r.chance(dt * .16)) this.say(m, m.cop ? 'copSeek' : 'lost'); if (m.hunt > (m.cop ? 30 : 7 + m.need * 3)) this.quit(m, m.cop ? 'copQuit' : 'lost')
  }
  private quit(m: Mind, how: Say) { if (this.rng.chance(.7)) this.say(m, how); m.a.p.lookYaw = null; this.to(m, 'rest', this.rng.range(2.4, 4.4)) }
  /** Holding on to the door, or pulling at your sleeve. Short, and it always ends with them letting go. */
  private hang(m: Mind, d: number, dt: number) {
    const a = m.a, P = this.P, R = P.ride; if (m.role === 'cling' && R) {
      const s = sin(R.heading), c = cos(R.heading), car = R.kind === 'car', o = car ? 1.25 * m.side : 0, f = car ? .1 : -1.05, x = R.x + c * o + s * f, z = R.z - s * o + c * f, e = hypot(x - a.x, z - a.z)
      if (e > 1.2) { this.walk(m, x, z, 4.4, dt); if (m.t > 3) this.shake(m) } else { a.x = lerp(a.x, x, min(1, dt * 14)); a.z = lerp(a.z, z, min(1, dt * 14)); a.v = abs(R.speed); a.p.heading += wrap((car ? atan2(-c * m.side, s * m.side) * .4 + R.heading * .6 : R.heading) - a.p.heading) * min(1, dt * 9); m.pose = 'grab'; m.hunt += dt; this.drag += .5; if (m.hunt > m.len || abs(R.speed) > 3.4) this.shake(m) } return }
    if (d > 1.15) this.walk(m, P.x, P.z, 4.6, dt); else { this.face(m, dt); m.hunt += dt; this.drag += .45; this.grip = min(this.grip, .6) } if (m.hunt > m.len || m.t > 6 || (P.ride && abs(P.ride.speed) > 3)) this.shake(m)
  }
  private shake(m: Mind) { m.a.p.do('stagger', .3, .08); m.a.v = 0; m.sure = true; m.need = 1; this.spotted(); this.to(m, 'wait', 1.4); m.owner = true; m.gen = 0; m.hunt = 0 }
  private victim(i: number) {
    const v = this.victims[i]; if (this.t > v.until) { this.victims.splice(i, 1); return } const m = this.know(v.a); if (!this.take(m)) return; this.victims.splice(i, 1); const r = this.rng, b = clamp((v.a.brave ?? .5) + r.range(-.15, .15)); this.remember(v.a)
    m.sure = true; m.hunt = 0; const P = this.P; m.side = v.ride && (v.a.x - v.ride.x) * cos(v.ride.heading) - (v.a.z - v.ride.z) * sin(v.ride.heading) < 0 ? -1 : 1; const how = b > .62 ? 'fight' : b > .36 && r.chance(.65) ? 'cling' : 'give'; this.to(m, how, how === 'give' ? r.range(2.6, 4.5) : r.range(1, 2.3)); m.gx = P.x; m.gz = P.z; this.say(m, how, true); this.raise(1)
  }
  /** The alarm brings the owner out: through a door nearby, or it was the person at the next stall all along. */
  private owner() {
    const D = this.due!, P = this.P, r = this.rng; this.due = null; let at: Spot | null = null; const L = this.help.doors?.(D.x, D.z, 20)
    if (L?.length) { let b = 1e9; for (const s of L) { const d = hypot(s.x - D.x, s.z - D.z); if (d > 3 && d < b) { b = d; at = s } } }
    else for (let i = 0; i < 24 && !at; i++) { const w = r.range(0, TAU), f = r.range(5, 15), x = D.x + sin(w) * f, z = D.z + cos(w) * f; if (this.open(x, z, .35) && !this.open(x, z, 1) && !this.clear(P.x, P.z, x, z)) at = { x, z, a: atan2(D.x - x, D.z - z) } }
    let m: Mind | null = null; if (at) { const a = this.people.add(r.pick(OWNERS), at); a.brave = max(a.brave ?? 0, .7); m = this.know(a); m.extra = true } else { let b = 25; for (const a of this.people.near(D.x, D.z, 25)) { const d = hypot(a.x - D.x, a.z - D.z), k = this.of.get(a); if (d > 4 && d < b && !k?.sure && !a.p.look.kid) { b = d; m = k ?? this.know(a) } } }
    if (!m || !this.take(m)) return; m.owner = true; this.remember(m.a); m.wind += 6; m.gx = D.x; m.gz = D.z
    if (hypot(P.x - D.x, P.z - D.z) < 9 || this.t - this.eyes < 3) { m.sure = true; m.crumb = this.nearest(m); this.to(m, 'wait', .5) } else { this.say(m, 'gone', true); this.raise(1); this.to(m, 'look', 5) }
  }
  private open(x: number, z: number, r: number) { const q = this.q; q.x = x; q.z = z; return !this.place.collide(q, r) }
  private police() {
    const r = this.rng, P = this.P, n = this.night > .5 || this.rain > .5 ? 2 : 3; let got = 0; for (let k = 0; k < n; k++) {
      const s = { x: this.lx, z: this.lz, a: 0 }; let best = -1; for (let i = 0; i < 26; i++) { const w = r.range(0, TAU), f = r.range(24, 42), x = this.lx + sin(w) * f, z = this.lz + cos(w) * f, d = hypot(x - P.x, z - P.z); if (d < 18 || !this.open(x, z, .45)) continue; const hid = !this.clear(P.x, P.z, x, z), q = (hid ? 3 : d > 34 ? 1 : 0) + (abs(this.place.road(x, z).d) < 4 ? 1 : 0) + (this.clear(x, z, this.lx, this.lz) ? .5 : 0); if (q > best) { best = q; s.x = x; s.z = z } if (q > 3.9) break }
      if (best < 1) continue; s.a = atan2(this.lx - s.x, this.lz - s.z); const a = this.people.add(OFFICERS[k % OFFICERS.length], s); a.brave = 1; const m = this.know(a); m.extra = m.cop = m.sure = true; m.top = r.range(5.2, 5.75); m.wind = r.range(24, 36); if (!this.take(m)) { this.forget(m); continue } m.crumb = this.nearest(m); this.to(m, 'chase'); if (!got++) this.say(m, 'cop', true)
    }
    return got > 0
  }

  /* ================= moving about ================= */
  private face(m: Mind, dt: number) { const a = m.a, P = this.P; if (!m.own) return; if (m.role === 'look' || m.role === 'wait' || m.role === 'freeze' || m.see || this.held) { const w = atan2(P.x - a.x, P.z - a.z); a.p.lookYaw = w; a.p.heading += clamp(wrap(w - a.p.heading), -dt * 5, dt * 5) } a.v = toward(a.v, 0, dt * 7) }
  /** Steps out only when the driver has no trouble: a short wait, then people simply go. */
  private crossing(m: Mind, w: number, dt: number) {
    if (!this.help.drivers) return false; if (m.stop > 0) { m.stop -= dt; return true } if ((m.roadT -= dt) > 0) return false; m.roadT = .16; const a = m.a, x = a.x + sin(w) * 1.7, z = a.z + cos(w) * 1.7; if (this.place.road(a.x, a.z).d < -.3 || this.place.road(x, z).d > -.3) return false
    for (const r of this.help.drivers.near(x, z, 24)) { if (r.speed < 2 || r === this.P.ride) continue; const s = sin(r.heading), c = cos(r.heading), f = (x - r.x) * s + (z - r.z) * c, e = (x - r.x) * c - (z - r.z) * s; if (f > 0 && f < r.speed * 1.3 + 2.5 && abs(e) < 2.2) { m.stop = min(1.4, f / r.speed + .25); m.roadT = 1.2; return true } } return false
  }
  /** Straight there when the way is free, otherwise round the hedge, the wall or the parked cars. One look per frame for everybody together. */
  private go(m: Mind, x: number, z: number, want: number, dt: number) {
    const a = m.a, W = m.way, q = this.q; if (!m.own) return; if (m.role === 'chase' && want > 2 && this.help.over?.(a, x, z)) { W.length = 0; this.walk(m, x, z, want, dt); return } if ((m.look -= dt) <= 0 && this.looked !== this.t) { this.looked = this.t; m.look = .4 + this.rng.next() * .3; m.wi = 0; q.x = x; q.z = z; if (hypot(x - a.x, z - a.z) < 1.2 || this.nav.free(a, q) || !this.nav.path(a, q, W, null, false, 3000)) W.length = 0 }
    while (m.wi < W.length - 2 && hypot(W[m.wi] - a.x, W[m.wi + 1] - a.z) < .6) m.wi += 2; if (m.wi < W.length - 2) { x = W[m.wi]; z = W[m.wi + 1] } this.walk(m, x, z, want, dt)
  }
  /** One step towards a point: round corners, past each other, never through a wall. `back`: keep looking at the player while stepping away. */
  private walk(m: Mind, tx: number, tz: number, want: number, dt: number, back = false) {
    if (!m.own) return; const a = m.a, p = a.p, P = this.P; let dx = tx - a.x, dz = tz - a.z; const L = hypot(dx, dz) || 1; dx /= L; dz /= L
    for (const o of this.minds) { if (o === m || !o.own) continue; const ex = a.x - o.a.x, ez = a.z - o.a.z, e = ex * ex + ez * ez; if (e < 1.1 && e > 1e-5) { const k = (1.05 - Math.sqrt(e)) * 1.5 / Math.sqrt(e); dx += ex * k; dz += ez * k } }
    let w = atan2(dx, dz); if (m.sideT > 0) { m.sideT -= dt; w += m.side * 1.25 } if (want > 1 && this.crossing(m, w, dt)) want = 0
    a.v = toward(a.v, want, dt * (want > a.v ? 4.6 : 8)); const e = wrap(w - p.heading); if (!back) { p.lookYaw = null; const turn = lerp(9, 5, clamp(a.v / 6)) * dt; p.heading += clamp(e, -turn, turn) }
    const v = a.v * (back ? 1 : clamp(cos(e) + .15, .12, 1)), h = back ? w : p.heading, q = this.q; q.x = a.x + sin(h) * v * dt; q.z = a.z + cos(h) * v * dt
    const gx = q.x - P.x, gz = q.z - P.z, g = hypot(gx, gz), R = P.ride?.kind === 'car' ? 1.3 : .62; if (g < R && g > .01) { q.x = P.x + (gx / g) * R; q.z = P.z + (gz / g) * R } this.help.block?.(q, .25); this.place.collide(q, .27); const real = hypot(q.x - a.x, q.z - a.z) / max(dt, .001); if (real < v * .5) a.v = min(a.v, real + .5) /* legs do not run against a wall */; a.x = q.x; a.z = q.z
    if (this.t - m.pt > .55) { const got = hypot(a.x - m.px, a.z - m.pz), T = this.t - m.pt; if (T < 1.2 && want > 1 && got < want * T * .22 && hypot(tx - a.x, tz - a.z) > 1) { m.side = -m.side; m.sideT = .45 + this.rng.next() * .5; m.jams++ } else if (got > want * T * .6) m.jams = max(0, m.jams - .5); m.px = a.x; m.pz = a.z; m.pt = this.t }
    const T = m.trail, j = m.n * 2; if (m.role !== 'home' && (!m.n || hypot(a.x - T[j - 2], a.z - T[j - 1]) > 2.2)) { if (m.n >= TRAIL) { for (let i = 1; i < TRAIL / 2; i++) { T[i * 2] = T[i * 4]; T[i * 2 + 1] = T[i * 4 + 1] } m.n = TRAIL / 2 } T[m.n * 2] = a.x; T[m.n * 2 + 1] = a.z; m.n++ }
  }
  /** Everybody keeps an own side of the ring round you. */
  private slots(dt: number) {
    const P = this.P, M = this.minds; let n = 0; for (const m of M) if (m.role === 'chase') { n++; if (!this.held && hypot(m.a.x - P.x, m.a.z - P.z) > 3.5) m.slot = atan2(m.a.x - P.x, m.a.z - P.z) } if (n < 2) return; const gap = min(TAU / n, 2.1) * .95, k = min(1, dt * 5)
    for (let i = 0; i < M.length; i++) if (M[i].role === 'chase') for (let j = i + 1; j < M.length; j++) if (M[j].role === 'chase') { const e = wrap(M[i].slot - M[j].slot), o = gap - abs(e); if (o > 0) { const s = (e < 0 ? -1 : 1) * o * .5 * k; M[i].slot += s; M[j].slot -= s } }
  }
  /** Walk back the way they came, so the host finds them where it left them. */
  private home(m: Mind, d: number, dt: number) {
    const a = m.a, T = m.trail; const far = d > 44 && (m.extra || hypot(m.hx - this.P.x, m.hz - this.P.z) > 30) // nobody is there to see the shortcut
    if (!m.own || far || (m.extra && d > 14 && !this.clear(this.P.x, this.P.z, a.x, a.z)) || m.t > 60) { if (m.own && !m.extra && far) { a.x = m.hx; a.z = m.hz; a.p.reset() } this.forget(m); return }
    const last = !m.n, x = last ? m.hx : T[m.n * 2 - 2], z = last ? m.hz : T[m.n * 2 - 1]; if (hypot(x - a.x, z - a.z) < (last ? .5 : 1.2) || m.jams > 3) { m.jams = 0; if (last) { this.forget(m); return } m.n--; return } this.walk(m, x, z, 1.45, dt)
  }
  private leave(m: Mind) { if (m.own) { m.a.p.lookYaw = null; this.to(m, 'home') } else this.forget(m) }
  private forget(m: Mind) { const i = this.minds.indexOf(m); if (i < 0) return; const a = m.a; this.phone(m, false); this.minds[i] = this.minds[this.minds.length - 1]; this.minds.pop(); this.of.delete(a); if (m.own) { a.v = 0; a.p.lookYaw = null; this.people.give(a) } if (m.extra) this.people.remove(a); this.spare.push(m) }

  /* ================= cooling down, growing, getting caught ================= */
  private fade(dt: number) {
    if (!this.level) return; const P = this.P, t = this.t, hid = t - (this.level === 1 && this.act ? max(this.eyes, this.stare) : this.eyes), away = hypot(P.x - this.lx, P.z - this.lz), ours = !!this.loot && P.ride === this.loot, idle = this.level === 1 && !this.act && !ours; if (ours) this.rode = true
    if (hid > 1.2 || idle) {
      let k = hid < 1.2 ? .6 : 1; k *= 1 + .9 * smooth(22, 65, away); if (!P.ride) { if (P.person.sit > 0) k *= t - this.ate < 240 ? 3 : 2.2; else if (this.mask) k *= 1.7; if (this.rode && this.loot && hypot(P.x - this.loot.x, P.z - this.loot.z) > 8) k *= 1.4 } else if (ours) k *= .85
      this.cool += (dt * k) / TUNE.fade[this.level]; if (this.cool >= 1) this.lower()
    } else this.cool = max(0, this.cool - dt * .3)
    if (this.level === 2) { if (hid < 3) this.hot += dt * (P.ride ? 1.8 : 1) * (this.runT > 6 ? 1.35 : 1); if (this.hot > TUNE.ring) this.ring() } else if (this.level >= 3 && t > this.cops && !this.sent) { this.raise(4); this.sent = this.help.patrol || this.police(); this.cops = t + 3 }
  }
  private lower() { this.cool = 0; this.level = (this.level - 1) as 0 | 1 | 2 | 3; this.hot = TUNE.ring * .4; this.bus.emit({ t: 'heat', level: this.level }); if (this.level === 1 && this.riding) { this.riding = 0; this.help.riders?.stop() } if (this.level) return; if (this.peak > 1) this.bus.emit({ t: 'escaped' }); this.calm() }
  private calm() { this.peak = this.crimes = this.hits = 0; this.loot = null; this.rode = this.sent = false; this.hot = 0 }
  /** Somebody rings the post, somebody else fetches the scooter. */
  private ring() {
    this.raise(3); this.cops = this.t + TUNE.arrive * this.rng.range(.85, 1.25) + this.night * 9 + this.rain * 5; let b: Mind | null = null; for (const m of this.minds) if (m.sure && !m.cop && (m.role === 'film' || m.role === 'point' || (!b && m.role === 'chase'))) b = m; if (b) { this.say(b, 'call', true); b.pose = 'film' }
    this.q.x = this.lx; this.q.z = this.lz; this.riding = this.help.riders?.call(this.night > .5 ? 2 : 3, { x: this.lx, z: this.lz }) ?? 0; this.fuel = TUNE.fuel * this.rng.range(.75, 1.25)
  }
  private seize() {
    const P = this.P; let cop = false; for (const m of this.minds) if (m.cop && hypot(m.a.x - P.x, m.a.z - P.z) < 2.6) cop = true; this.held = cop ? 'polisi' : 'warga'; this.heldT = 0; this.grip = 1; this.drag = 1; this.spotted(); if (this.riding) { this.riding = 0; this.help.riders?.stop() }
    const n = max(1, this.crimes); this.bill = { by: this.held, fine: cop ? 350000 + 100000 * n : 150000 + 75000 * n, hours: cop ? 6 : 3, ride: this.loot, crimes: n }; for (const m of this.minds) if (m.role === 'fight' || m.role === 'cling') this.to(m, 'chase')
  }
  /** Surrounded: a ring of people, a hand on the arm, a lot of opinions. */
  private holding(dt: number) {
    const P = this.P; if (hypot(P.x - this.lx, P.z - this.lz) > 8) { this.held = null; this.grip = 0; return } // the host moved you
    this.drag = 1; this.slots(dt); this.heldT += dt; let near = 0
    for (let i = this.minds.length - 1; i >= 0; i--) {
      const m = this.minds[i], a = m.a, d = hypot(P.x - a.x, P.z - a.z); m.t += dt; m.see = true; if (!m.own) continue; if (m.role === 'chase') { near++; const x = P.x + sin(m.slot) * 1.15, z = P.z + cos(m.slot) * 1.15, e = hypot(x - a.x, z - a.z); m.pose = near < 3 && d < 1.7 ? 'grab' : ''; if (e > .3 && this.heldT < 4) this.walk(m, x, z, min(3.5, e * 2.5), dt); else this.face(m, dt) }
      else if (m.role === 'film' || m.role === 'point' || m.role === 'freeze') { m.pose = m.role === 'film' ? 'film' : ''; if (d > 4.5 && d < 16) this.walk(m, P.x, P.z, 1.7, dt); else this.face(m, dt) } else this.think(m, dt)
    }
    const M = this.minds; if (this.sayT < this.t && M.length) { const m = M[floor(this.rng.next() * M.length)]; if (hypot(m.a.x - P.x, m.a.z - P.z) < 7) { this.say(m, m.cop ? 'copHeld' : 'held', true); this.sayT = this.t + 1.15 } }
    if (this.heldT > (this.held === 'polisi' ? 4.2 : 6)) { const by = this.held!; this.wipe(); this.bus.emit({ t: 'caught', by }) }
  }
  /** Everybody goes back to what they were doing. The host calls this too when the scene changes under us. */
  reset() { this.wipe() }
  /** The host calls this before it removes somebody we may be steering. */
  lose(a: Actor) { const m = this.of.get(a); if (m) { m.own = m.extra = false; this.forget(m) } }
  private wipe() {
    for (let i = this.minds.length - 1; i >= 0; i--) { const m = this.minds[i]; if (m.own && !m.extra) { m.a.x = m.hx; m.a.z = m.hz; m.a.p.heading = m.ha; m.a.p.reset() } this.forget(m) } this.held = null; this.act = this.due = null; this.victims.length = 0; this.grip = this.drag = this.cool = 0; this.eyes = this.loud = -99; this.cn = 0; if (this.riding) { this.riding = 0; this.help.riders?.stop() } this.calm(); if (this.level) { this.level = 0; this.bus.emit({ t: 'heat', level: 0 }) }
  }

  /* ================= faces they remember ================= */
  private remember(a: Actor) { if (this.rng.chance(.3)) return; const s = a.p.look.seed; if (!this.grudge.some(g => g.seed === s)) { this.grudge.push({ seed: s, next: this.t + 70 }); if (this.grudge.length > 12) this.grudge.shift() } }
  private recall(dt: number) {
    if (!this.grudge.length || (this.scanT -= dt) > 0) return; this.scanT = .5; const P = this.P; if (P.person.sit > 0 && !P.ride) return
    for (const a of this.people.near(P.x, P.z, 8)) { const s = a.p.look.seed; for (const g of this.grudge) { if (g.seed !== s || g.next > this.t) continue; const d = hypot(P.x - a.x, P.z - a.z) || 1, c = ((P.x - a.x) * sin(a.p.heading) + (P.z - a.z) * cos(a.p.heading)) / d; if (c < .3 || !this.rng.chance(.3) || !this.clear(a.x, a.z, P.x, P.z)) continue; g.next = this.t + 150; const m = this.know(a); this.take(m); this.say(m, 'know', true); this.raise(1); this.spotted(); if (this.rng.chance(.45)) { m.sure = true; this.to(m, 'wait', 2.6) } else this.to(m, 'look', 4); return } }
  }

  /* ================= for the host: map pins and arms ================= */
  /** Everybody who is after you right now, without making a list. */
  each(f: (a: Actor, cop: boolean, sees: boolean) => void) { for (const m of this.minds) if (m.role === 'chase') f(m.a, m.cop, m.see) }
  private phones: THREE.Mesh[] = []; private phoneOf = new Map<Mind, THREE.Mesh>()
  private phone(m: Mind, on: boolean) {
    const h = this.phoneOf.get(m); if (on === !!h) return; if (h) { h.removeFromParent(); this.phoneOf.delete(m); this.phones.push(h); return } if (this.phoneOf.size > 3) return
    const x = this.phones.pop() ?? new THREE.Mesh(PHONE.g, PHONE.m); x.position.set(0, -.15, .03); m.a.p.bones[10].add(x); this.phoneOf.set(m, x)
  }
  /** Pointing, filming, hands up, out of breath, a hand on your sleeve. Call it once per frame after the people have been drawn: it lays the arms over the pose they already have. */
  gesture(dt: number) {
    const P = this.P; if (!P) return; for (const m of this.minds) {
      const a = m.a, near = m.own && hypot(a.x - P.x, a.z - P.z) < 34, on = near && m.pose !== '' && !a.p.sit; m.w = toward(m.w, on ? 1 : 0, dt * 4.5); this.phone(m, on && m.pose === 'film'); if (!near) { m.w = 0; continue } if (m.pose) m.last = m.pose; if (m.w < .02 || !m.last) continue; const G = ARMS[m.last], B = a.p.bones, k = m.w * m.w * (3 - 2 * m.w)
      for (let i = 0; i < G.length; i += 5) { Q.setFromEuler(E.set(G[i + 1], G[i + 2], G[i + 3], G[i + 4] ? 'ZXY' : 'YXZ')); const b = B[G[i]]; if (G[i] < 5) { QB.identity().slerp(Q, k); b.quaternion.multiply(QB) } else b.quaternion.slerp(Q, k) }
    }
  }
}
/** The phone of a witness, see `smallThings`. */
export const PHONE = { g: new THREE.BoxGeometry(.078, .156, .01), m: new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .3, metalness: .2 }) }
const E = new THREE.Euler(), Q = new THREE.Quaternion(), QB = new THREE.Quaternion()
/** Per joint: bone, x, y, z, shoulder order. Bones below 5 (spine, neck) are added to the pose, arms replace it. 5-7 left arm, 8-10 right arm. */
const ARMS: Record<Exclude<Arm, ''>, number[]> = {
  point: [8, -1.5, .05, -.12, 1, 9, -.1, 0, 0, 0, 10, 0, 0, 0, 0],
  film: [8, -1.32, .3, -.05, 1, 9, -1, 0, 0, 0, 10, -.7, 0, 0, 0],
  up: [8, -.3, -1.4, -1.25, 1, 9, -1.55, 0, 0, 0, 10, 0, 0, 0, 0, 5, -.3, 1.4, 1.25, 1, 6, -1.55, 0, 0, 0, 7, 0, 0, 0, 0],
  puff: [1, .42, 0, 0, 0, 2, .3, 0, 0, 0, 3, -.35, 0, 0, 0, 8, -.95, 0, -.16, 1, 9, -.12, 0, 0, 0, 5, -.95, 0, .16, 1, 6, -.12, 0, 0, 0],
  grab: [8, -1.2, .2, -.1, 1, 9, -.42, .1, 0, 0, 5, -.85, -.2, .15, 1, 6, -.75, -.1, 0, 0],
}
