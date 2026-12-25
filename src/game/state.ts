import { TEMPLAT } from '../region/templat'
import type { Bus, Now, Spot, XZ } from './types'
import type { Combat, WeaponId } from './combat'
import { ARSENAL } from './combat'
import { GUN } from './pistol'
import { POP } from './petasan'
import { SIGNS, TRADES } from './shops'

/* ------------------------------------------------------------------ *
 *  STATE: one plain record of the player and the town, shared by      *
 *  everybody. `state.d` can be read anywhere and any time; it only    *
 *  changes through the methods below, so listeners never miss a thing. *
 *  Health is what others take from you. Energy is what the cold, the  *
 *  hills and your own legs take. Being tired never kills anybody.     *
 * ------------------------------------------------------------------ */

/** Every number that decides how hungry, hurt or broke somebody gets. Points out of 100, per minute of play unless it says otherwise (a day lasts 36 minutes). */
export const TUNE = {
  start: { health: 100, energy: 80, strength: 40, money: 75000 },
  /** energy per minute; `climb` per metre of height, `blow` per full breath spent fighting */
  drain: { still: .5, walk: .9, jog: 1.9, sprint: 6.5, ride: .6, climb: .3, cold: 2.2, blow: 3 },
  /** where walking, jogging and sprinting begin, m/s */ pace: { walk: .3, jog: 2.4, sprint: 4.4 },
  /** how cold it is, 0..1: a clear night, rain on your head, the wind on a fast scooter. A hot drink takes `drink` off. */
  cold: { night: .62, rain: .45, wind: .25, drink: .5 },
  /** below this energy legs and arms get weaker; what is left of the speed and of the punch at 0 */ weak: { from: 30, run: .68, hit: .6 },
  /** health comes back by itself up to `to`, after `after` quiet seconds. The rest takes food, medicine or rest. */ mend: { rate: 20, to: 50, after: 10 },
  /** sitting on a bench: enough to get going again without a rupiah */ sit: { energy: 6, health: 6, to: 60 },
  /** sleeping or lying low, per game hour */ rest: { energy: 9, health: 7 },
  /** body strength per game day: at most this much up and down, for a day's worth of food (energy eaten) and movement (metres on foot) */ body: { up: 3.5, down: 4, food: 75, move: 3000 },
  /** food that fits in the bag */ pocket: 3, /** weapons that fit, the pistol and the firecrackers not counted, and only one long one */ arms: 3,
  /** seconds on the ground before you wake up in hospital */ ground: 5, /** seconds nobody can hurt you after waking up */ safe: 4,
  hospital: { hours: 5, fee: 60000, share: .2, health: 65, energy: 55 }, police: { hours: 6, fine: 250000, health: 30 },
  /** always left in the pocket, for one plate of rice */ leave: 13000,
  /** a landing (k = 1 is a jump from a low wall) and a crash (k = 0..1): nothing below `from`, then this much per 1 */ fall: { from: 1, per: 75 }, crash: { from: .42, car: 38, scooter: 14 },
}
/** Where you wake up: on the pavement in front of the way in, back to it. */
export type Bangun = Spot & { /** what it says on the front */ nama: string }
/** The two places of the old town; all others stand in nama.json (`bangun`, made by scripts/peta/bangun.mjs) and come in through `State.places`. The practice map has no such list. */
export const WAKE: Record<Fate['kind'], readonly Bangun[]> = {
  hospital: [{ nama: 'RS Sabar Waras', x: -237, z: 64, a: -Math.PI / 2 }, ...(TEMPLAT ? [{ nama: 'Puskesmas Dele', x: 21.9, z: -2000, a: -1.86 }, { nama: 'Puskesmas Ngisor', x: 1650.1, z: 1085.3, a: -2.19 }] : [])],
  police: [{ nama: 'Pos Polisi', x: 97.5, z: -67.5, a: -1.04 }, ...(TEMPLAT ? [{ nama: 'Kantor Polres Steenberg', x: 2824.6, z: 2505.1, a: 2.47 }] : [])],
}
/** What wearing it takes off the cold, 0..1. Whatever you own you wear, like everybody here in July. */
export const CLOTHES = { jaket: { name: 'Jaket', warm: .34 }, kupluk: { name: 'Kupluk', warm: .12 }, 'kaos kaki': { name: 'Kaos kaki', warm: .08 }, payung: { name: 'Payung', warm: 0 }, kaos: { name: 'Kaos tulisan Steenberg', warm: 0 } }
export type Cloth = keyof typeof CLOTHES
/** What a dish does: energy, health, and hours of warmth. The first line that fits counts, so the menus of the shops need no changes. */
const FOOD: [RegExp, number, number, number][] = [
  [/tanpa bakso|kuahnya saja|klopo saja|mienya saja|nyusul|izin/i, 20, 6, .6], [/nasi putih|lontong|sambal/i, 14, 3, .2], [/martabak|terang bulan|brownies|sempol|cilok|pangsit|kentang goreng/i, 24, 6, .2], [/klepon|putu|cenil|kacang rebus|kedelai rebus|rujak/i, 15, 5, 0], [/ronde/i, 16, 7, 2.5], [/gulali|kembang gula/i, 8, 1, 0], [/mie ayam|batagor|geprek|lalapan|gule|steak|bubur|gado/i, 34, 12, .5],
  [/nasi|soto|rawon|krengseng|pecel|sate/i, 40, 14, .4], [/bakso|pentol/i, 36, 12, .8], [/telur|mi instan/i, 14, 3, 0],
  [/obat masuk angin/i, 6, 14, 1.5], [/minyak angin|koyo/i, 0, 9, 2], [/beras kencur|jamu/i, 12, 10, 1], [/stmj/i, 20, 10, 3], [/angsle|ketan/i, 24, 8, 1.2], [/jahe/i, 10, 6, 3],
  [/bolu/i, 28, 6, 0], [/keripik|roti|donat/i, 18, 4, 0], [/yogurt|sari apel|susu/i, 13, 6, 1], [/sekilo|betulan manis/i, 30, 12, 0], [/stroberi|apel/i, 14, 6, 0], [/pisang|jagung|weci|menjes|goreng|tahu|campur, ter/i, 22, 6, .2],
  [/es (campur|teler|buah)|jus|buah potong/i, 16, 5, -.5], [/^es\b|air putih/i, 5, 2, -.5], [/kopi|teh/i, 8, 3, 1.5],
]
export type Bite = { energy: number; health: number; /** hours */ warm: number }
/** What eating or drinking this does, or null when it is not food. */
export function worth(name: string): Bite | null { const f = FOOD.find(q => q[0].test(name)); return f ? { energy: f[1], health: f[2], warm: f[3] } : null }
/** Everything the shops wrap up instead of serving. */
const WRAPPED = new Set([...Object.values(TRADES).map(t => t.menu), ...SIGNS.map(s => s[2])].flatMap(t => t.filter(m => !m.here).map(m => m.name)))

export type Owned = { id: WeaponId; /** 0 new .. 1 broken */ wear: number }
const COUNTS = ['seconds', 'walked', 'ridden', 'meals', 'earned', 'spent', 'found', 'stolen', 'knocked', 'arrested'] as const
export type Count = (typeof COUNTS)[number]
/** The record itself. Nothing but numbers, words and lists, so it can be written down and read back as it is. */
export type Data = {
  v: 1; health: number; energy: number; strength: number; money: number
  /** without the bare hands */ weapons: Owned[]; hand: WeaponId; rounds: { in: number; spare: number }; /** firecrackers left */ petasan: number
  /** wrapped food in the bag, oldest first */ food: string[]; clothes: Cloth[]; /** game hours a hot drink still lasts */ warm: number
  /** 1 is the first day */ day: number; hour: number; at: Spot & { name: string }
  /** energy eaten, metres on foot, and hours really lived through */ today: { food: number; moved: number; hours: number }; stats: Record<Count, number>
  /** things taken in the street and the game hour (day * 24 + hour) at which they may come back */ taken: Record<string, number>
  /** free for missions and shops */ flags: Record<string, number | string | boolean>
}
/** How a bad day ended: `at` is where you wake up. */
export type Fate = { kind: 'hospital' | 'police'; at: Bangun; hours: number; cost: number; lost: WeaponId | null; why: Harm }
export type Harm = 'pukul' | 'tembak' | 'tabrak' | 'jatuh' | 'petasan'
export type Change =
  | { t: 'hurt'; n: number; by: Harm; from: XZ | null }
  | { t: 'heal'; n: number }
  | { t: 'ate'; name: string; bite: Bite }
  | { t: 'food' }
  | { t: 'weak'; on: boolean }
  | { t: 'cold'; on: boolean }
  | { t: 'money'; v: number; d: number; why: string }
  | { t: 'weapons' }
  | { t: 'hand'; id: WeaponId }
  | { t: 'clothes'; got: Cloth }
  | { t: 'place'; name: string }
  | { t: 'strength'; v: number; d: number }
  | { t: 'time'; day: number; hour: number; /** hours that went by at once, 0 at midnight */ skipped: number }
  | { t: 'down'; by: Harm }
  | { t: 'wake'; fate: Fate }
  | { t: 'load' }

const { abs, min, max, floor, hypot } = Math, clamp = (x: number, a = 0, b = 1) => min(b, max(a, x)), lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Goes into a pocket: takes no place among the arms. */
const small = (id: WeaponId) => id === 'pistol' || id === 'petasan'
const night = (h: number) => (h > 12 ? clamp((h - 17.5) / 1.8) : 1 - clamp((h - 5) / 2.5))
const fresh = (): Data => ({ v: 1, ...TUNE.start, weapons: [], hand: 'fists', rounds: { in: 0, spare: 0 }, petasan: 0, food: [], clothes: ['jaket'], warm: 0, day: 1, hour: 6, at: { x: 0, z: 0, a: 0, name: '' }, today: { food: 0, moved: 0, hours: 0 }, stats: Object.fromEntries(COUNTS.map(c => [c, 0])) as Record<Count, number>, taken: {}, flags: {} })

/** Any old thing in, a usable record out: what is missing or strange gets the value of a new game. `bad` is called when something had to be mended, the way save.ts wants it. */
export function tidy(raw: unknown, bad?: () => void): Data {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Data>, f = fresh(), T = TUNE.start, num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v), n = (v: unknown, a: number, b: number, or: number) => (num(v) ? clamp(v, a, b) : or), list = <T>(v: unknown, ok: (x: T) => boolean) => (Array.isArray(v) ? (v as T[]).filter(ok) : [])
  const map = <V>(v: unknown, ok: (x: unknown) => boolean) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(e => e[0] !== '__proto__' && ok(e[1]))) as Record<string, V>, seen = new Set<string>()
  f.health = n(o.health, 0, 100, T.health); f.energy = n(o.energy, 0, 100, T.energy); f.strength = n(o.strength, 5, 100, T.strength); f.money = floor(n(o.money, 0, 1e12, T.money)); f.warm = n(o.warm, 0, 4, 0); f.day = floor(n(o.day, 1, 1e6, 1)); f.hour = n(o.hour, 0, 23.9999, f.hour)
  f.weapons = list<Owned>(o.weapons, w => !!w && w.id in ARSENAL && w.id !== 'fists' && !seen.has(w.id) && !!seen.add(w.id)).map(w => ({ id: w.id, wear: n(w.wear, 0, .999, 0) })); f.rounds = { in: seen.has('pistol') ? floor(n(o.rounds?.in, 0, GUN.mag, 0)) : 0, spare: floor(n(o.rounds?.spare, 0, GUN.pocket, 0)) }; f.petasan = seen.has('petasan') ? floor(n(o.petasan, 1, POP.most, POP.pack)) : 0; f.hand = o.hand && seen.has(o.hand) ? o.hand : 'fists'
  f.food = list<string>(o.food, x => typeof x === 'string' && !!worth(x)).slice(0, TUNE.pocket); if (Array.isArray(o.clothes)) f.clothes = [...new Set(list<Cloth>(o.clothes, x => x in CLOTHES))]; f.at = { x: n(o.at?.x, -1e5, 1e5, 0), z: n(o.at?.z, -1e5, 1e5, 0), a: n(o.at?.a, -1e3, 1e3, 0), name: typeof o.at?.name === 'string' ? o.at.name : '' }
  f.today = { food: n(o.today?.food, 0, 1e4, 0), moved: n(o.today?.moved, 0, 1e6, 0), hours: n(o.today?.hours, 0, 48, 0) }; for (const c of COUNTS) f.stats[c] = n(o.stats?.[c], 0, 1e12, 0); f.taken = map(o.taken, num); f.flags = map(o.flags, x => typeof x === 'string' || typeof x === 'boolean' || num(x))
  if (bad && JSON.stringify(f) !== JSON.stringify(raw)) bad(); return f
}

export class State {
  /** Read it, do not write to it. */ d: Data = fresh()
  /** On the ground, waiting for the hospital: no controls. */ out = false
  /** Nothing hurts. */ immune = false
  /** 0..1, how cold it is for this player right now */ cold = 0
  private f = new Set<(c: Change) => void>(); private quiet = 99; private safe = 0; private ground = 0; private why: Harm = 'pukul'; private y = NaN; private jump = 0; private tired = false; private froze = false; private crashed = 0
  /** what the fight last heard from us */ private body = 100; private push = true; private want: WeaponId | null = null

  private wakes = { hospital: [...WAKE.hospital], police: [...WAKE.police] }; /** metres along the roads; without it as the crow flies */ jauh: ((from: XZ, to: readonly XZ[]) => number[]) | null = null
  /** The places of the map, see scripts/peta/bangun.mjs. */
  places(l: readonly { nama: string; jenis: string; x: number; z: number; a: number }[]) { for (const { nama, jenis, x, z, a } of l) if (jenis === 'sakit' || jenis === 'polisi') this.wakes[jenis === 'sakit' ? 'hospital' : 'police'].push({ nama, x, z, a }) }
  /** Where they would bring you now: the nearest one of its kind. */
  nearest(kind: Fate['kind']): Bangun { const l = this.wakes[kind], p = this.d.at, d = this.jauh?.(p, l) ?? l.map(q => hypot(q.x - p.x, q.z - p.z)); return l[d.indexOf(min(...d))] ?? l[0] }

  on(f: (c: Change) => void) { this.f.add(f); return () => { this.f.delete(f) } }
  private emit(c: Change) { for (const f of this.f) f(c) }

  /* ================= how you feel ================= */
  /** 0 fit .. 1 worn out */
  get weak() { return clamp(1 - this.d.energy / TUNE.weak.from) }
  /** Times the speed of jogging and sprinting. */
  get run() { return lerp(1, TUNE.weak.run, this.weak) }
  /** How long the breath lasts, 0..1, for combat.fit. */
  get stamina() { return clamp(this.d.energy * .007 + this.d.strength * .003) }
  /** Force behind a blow, 0..1, for combat.fit. */
  get power() { return clamp((.2 + this.d.strength * .008) * lerp(1, TUNE.weak.hit, this.weak)) }
  /** Seconds since you were last hurt. */
  get calm() { return this.quiet }
  /** Hours since the beginning of the first day. */
  get hours() { return (this.d.day - 1) * 24 + this.d.hour }

  /** Once per frame, on foot and in the saddle. y: height of the feet. roof: something keeps the rain off. */
  update(dt: number, now: Now, y = 0, roof = false) {
    const d = this.d, T = TUNE, P = now.player, m = dt / 60, v = abs(P.speed), foot = !P.ride; d.stats.seconds += dt; this.quiet += dt; this.safe -= dt; this.crashed -= dt; this.clock(dt, now.hour)
    d.at.x = P.x; d.at.z = P.z; d.at.a = P.heading
    if (this.out) { if ((this.ground += dt) > T.ground) this.knockOut(); return }
    // how cold
    const car = P.ride?.kind === 'car', wet = car || roof ? 0 : now.rain * (d.clothes.includes('payung') && foot ? .3 : 1); let warm = 0; for (const c of d.clothes) warm += CLOTHES[c].warm
    this.cold = car ? 0 : clamp(T.cold.night * night(now.hour) + T.cold.rain * wet + (foot ? 0 : T.cold.wind * clamp(v / 16)) - (d.warm > 0 ? T.cold.drink : 0) - warm)
    if (this.cold > .3 !== this.froze && (this.cold > .36 || this.cold < .22)) this.emit({ t: 'cold', on: (this.froze = !this.froze) })
    // what it costs
    const D = T.drain, sit = foot && P.person.sit > .5; let use = foot ? (v < T.pace.walk ? D.still : v < T.pace.jog ? D.walk : v < T.pace.sprint ? D.jog : D.sprint) : D.ride; use += this.cold * D.cold
    const up = y - this.y; this.y = y; if (foot && up > 0 && up < .6) d.energy = max(0, d.energy - up * D.climb)
    if (foot) { d.stats.walked += v * dt; d.today.moved += v * dt } else d.stats.ridden += v * dt
    d.energy = clamp(d.energy - use * m * lerp(1.15, .85, d.strength / 100), 0, 100)
    // what comes back
    if (sit) { if (d.energy < T.sit.to) d.energy += (T.sit.energy + use) * m; if (d.health < T.sit.to) d.health += T.sit.health * m }
    if (this.quiet > T.mend.after && d.health < T.mend.to) d.health = min(T.mend.to, d.health + T.mend.rate * m)
    if (d.energy < 22 !== this.tired && (d.energy < 22 || d.energy > 30)) this.emit({ t: 'weak', on: (this.tired = !this.tired) })
  }
  /** The town's clock leads. After a jump of ours it gets a second to catch up, so one night is never counted twice. */
  private clock(dt: number, h: number) {
    const d = this.d; if (this.jump > 0) { this.jump -= dt; const e = abs(h - d.hour); if (min(e, 24 - e) > .5 && this.jump > 0) return; this.jump = 0 }
    const on = (h - d.hour + 24) % 24; if (on < 12) { d.warm = max(0, d.warm - on); d.today.hours += on } const late = h < d.hour - 12; d.hour = h; if (late) { this.newDay(); this.emit({ t: 'time', day: d.day, hour: h, skipped: 0 }) }
  }
  private newDay() {
    const d = this.d, T = TUNE.body, f = clamp(d.today.food / T.food), m = clamp(d.today.moved / T.move), part = clamp(d.today.hours / 14); d.day++; d.today.food = d.today.moved = d.today.hours = 0 // a day spent in a hospital bed counts for less
    const by = (f > .5 ? T.up * f * m : -T.down * (1 - f * 2)) * part, v = clamp(d.strength + by, 5, 100), e = v - d.strength; d.strength = v; if (abs(e) > .4) this.emit({ t: 'strength', v, d: e })
  }
  /** Hours go by at once. The host sets its own clock to `hour` when it hears 'time'. */
  skip(hours: number) { const d = this.d; if (!(hours > 0)) return; d.hour += hours; d.warm = max(0, d.warm - hours); while (d.hour >= 24) { d.hour -= 24; this.newDay() } this.jump = 1; this.emit({ t: 'time', day: d.day, hour: d.hour, skipped: hours }) }
  /** Sleep, or lie low somewhere. */
  rest(hours: number) { const d = this.d; if (this.out) return; d.energy = min(100, d.energy + TUNE.rest.energy * hours); this.heal(TUNE.rest.health * hours); this.skip(hours) }
  /** The name on the road sign. */
  place(name: string) { if (name === this.d.at.name) return; this.d.at.name = name; this.emit({ t: 'place', name }) }

  /* ================= getting hurt ================= */
  /** n points of health. from: where it came from. */
  hurt(n: number, by: Harm = 'pukul', from: XZ | null = null) {
    const d = this.d; if (!(n > 0) || this.out || this.safe > 0 || this.immune) return; n = min(n, d.health); d.health -= n; this.quiet = 0; this.why = by; this.emit({ t: 'hurt', n, by, from: from && { x: from.x, z: from.z } }); if (d.health < .5) { d.health = 0; this.out = true; this.ground = 0; this.emit({ t: 'down', by }) }
  }
  /** Straight from Player.onLand. */
  fall(k: number) { this.hurt((k - TUNE.fall.from) * TUNE.fall.per, 'jatuh') }
  /** Straight from rides.fx.hit, every frame while riding. One crash counts once. */
  crash(k: number, kind: 'car' | 'scooter', from: XZ | null = null) { const T = TUNE.crash; if (k <= T.from || this.crashed > 0) return; this.crashed = .8; this.hurt((k - T.from) * T[kind], 'tabrak', from) }
  heal(n: number) { const d = this.d; if (!(n > 0) || this.out) return; n = min(n, 100 - d.health); if (n <= 0) return; d.health += n; this.emit({ t: 'heal', n }) }
  /** Wakes up in hospital: some hours later and a little poorer. Comes by itself after a while on the ground; the fight sends its own bill (Combat.onBeaten). */
  knockOut(b: { hours: number; fee: number; share: number } = TUNE.hospital) {
    const d = this.d, T = TUNE.hospital; if (!this.out && this.safe > 0) return; this.out = true; d.stats.knocked++; const cost = this.take(b.fee + max(0, d.money - b.fee) * b.share, 'rumah sakit'); this.wake({ kind: 'hospital', at: this.nearest('hospital'), hours: b.hours, cost, lost: null, why: this.why }, T.health, max(T.energy, d.energy))
  }
  /** Held at the nearest police post: they keep what was in your hand, and a fine. heat.bill fits as it is. at: when the paper has already named the place. */
  arrest(b: { hours: number; fine: number } = TUNE.police, at = this.nearest('police')) {
    const d = this.d, lost = d.hand === 'fists' ? null : d.hand; if (lost === 'pistol') d.rounds.spare = 0; if (lost) this.lose(lost); d.stats.arrested++; const cost = this.take(b.fine, 'denda'); this.wake({ kind: 'police', at, hours: b.hours, cost, lost, why: this.why }, max(TUNE.police.health, d.health), max(25, d.energy))
  }
  private take(n: number, why: string) { const d = this.d, c = floor(clamp(n, 0, max(0, d.money - TUNE.leave)) / 500) * 500; if (c) this.cash(-c, why); return c }
  private wake(fate: Fate, health: number, energy: number) {
    const d = this.d; this.out = false; this.ground = 0; this.quiet = 99; this.safe = TUNE.safe; d.health = health; d.energy = energy; d.warm = 0; this.y = NaN; this.body = NaN; d.at.x = fate.at.x; d.at.z = fate.at.z; d.at.a = fate.at.a; /* a save may come before the next update */ this.choose('fists'); this.skip(fate.hours); this.emit({ t: 'wake', fate })
  }

  /* ================= eating ================= */
  /** Life.onMeal calls this with the name of the dish. False when it is not food. */
  eat(name: string) { const b = worth(name), d = this.d; if (!b || this.out) return false; d.energy = clamp(d.energy + b.energy, 0, 100); d.health = min(100, d.health + b.health); d.warm = clamp(d.warm + b.warm, 0, 4); d.today.food += b.energy; d.stats.meals++; this.emit({ t: 'ate', name, bite: b }); return true }
  /** Wrapped food goes into the bag. False when it is full. */
  pack(name: string) { const d = this.d; if (d.food.length >= TUNE.pocket) return false; d.food.push(name); this.emit({ t: 'food' }); return true }
  /** Eats the oldest thing in the bag. The answer says what happened; only `ok` cost something. */
  snack(): 'ok' | 'empty' | 'full' | 'busy' {
    const d = this.d, n = d.food[0]; if (!n) return 'empty'; if (this.out || this.quiet < 4) return 'busy'; if (d.energy > 92 && d.health > 95) return 'full'; d.food.shift(); this.emit({ t: 'food' }); this.eat(n); return 'ok'
  }

  /* ================= money ================= */
  private cash(n: number, why: string) { const d = this.d; d.money += n; d.stats[n < 0 ? 'spent' : 'earned'] += abs(n); this.emit({ t: 'money', v: d.money, d: n, why }) }
  earn(n: number, why = '') { n = floor(n); if (n > 0) this.cash(n, why) }
  /** False, and nothing happens, when there is not enough. Fits Life.pay. */
  pay(n: number, why = '') { n = floor(n); if (!(n >= 0) || n > this.d.money) return false; if (n) this.cash(-n, why); return true }

  /* ================= weapons and clothes ================= */
  owns(id: WeaponId) { return id === 'fists' || this.d.weapons.some(w => w.id === id) }
  /** What has to be put down before this one fits: only one long thing at a time, and no more than TUNE.arms. */
  crowd(id: WeaponId): WeaponId | null { const l = this.d.weapons; if (this.owns(id)) return null; const o = (ARSENAL[id].big && l.find(w => ARSENAL[w.id].big)) || (!small(id) && l.filter(w => !small(w.id)).length >= TUNE.arms ? l.find(w => !small(w.id)) : null); return o ? o.id : null }
  /** Yours now. `rounds` only counts for the pistol and for firecrackers. Returns what had to be put down to make room; `hold` takes it into the hand. */
  give(id: WeaponId, wear = 0, rounds = id === 'petasan' ? POP.pack : GUN.mag, hold = true): Owned | null {
    const d = this.d; if (id === 'fists') return null; wear = clamp(wear); const old = d.weapons.find(w => w.id === id); let left: Owned | null = null
    if (old) { old.wear = min(old.wear, wear); if (id === 'pistol') this.addRounds(rounds) } else {
      const out = this.crowd(id); if (out) { left = { ...d.weapons.find(w => w.id === out)! }; this.drop(out) }
      d.weapons.push({ id, wear }); if (id === 'pistol') { d.rounds.in = min(GUN.mag, rounds); this.addRounds(rounds - d.rounds.in) }
    }
    if (id === 'petasan') d.petasan = clamp(d.petasan + floor(rounds), 1, POP.most)
    this.push = true; if (hold) this.choose(id); this.emit({ t: 'weapons' }); return left
  }
  private drop(id: WeaponId) { const d = this.d, i = d.weapons.findIndex(w => w.id === id); if (i < 0) return false; d.weapons.splice(i, 1); if (id === 'pistol') d.rounds.in = 0; if (id === 'petasan') d.petasan = 0; if (d.hand === id) this.choose('fists'); this.push = true; return true }
  lose(id: WeaponId) { if (this.drop(id)) this.emit({ t: 'weapons' }) }
  /** Loose rounds. Returns how many fitted in the pocket. */
  addRounds(n: number) { const r = this.d.rounds, k = clamp(floor(n), 0, GUN.pocket - r.spare); if (k) { r.spare += k; this.push = true; this.emit({ t: 'weapons' }) } return k }
  /** One firecracker has left the hand. After the last one the hand is empty. */
  burn() { const d = this.d; if (d.petasan < 1) return; /* the hospital has already taken them */ if (--d.petasan > 0) this.emit({ t: 'weapons' }); else this.lose('petasan') }
  /** Takes it into the hand; a fight that is going on follows as soon as both hands are free. */
  choose(id: WeaponId) { const d = this.d; if (!this.owns(id)) return false; if (d.hand !== id) { d.hand = id; this.want = id; this.emit({ t: 'hand', id }) } return true }
  /** Every owned thing in the order of the strip, bare hands first. */
  slot(i: number): WeaponId | null { return i === 0 ? 'fists' : (this.d.weapons[i - 1]?.id ?? null) }
  wearOf(id: WeaponId) { return this.d.weapons.find(w => w.id === id)?.wear ?? 0 }
  wear(c: Cloth) { const d = this.d; if (d.clothes.includes(c)) return; d.clothes.push(c); this.emit({ t: 'clothes', got: c }) }

  /* ================= the others ================= */
  /** Shops and thefts, from the bus. Meals eaten on the spot come through `eat`, money through `pay`. */
  listen(bus: Bus) {
    return bus.on(e => {
      if (e.t === 'crime' && (e.what === 'steal' || e.what === 'carjack')) this.d.stats.stolen++
      if (e.t !== 'sale' || !e.player) return; if (e.item.startsWith('Petasan')) { this.give('petasan', 0, POP.pack, false); return } const c = (Object.keys(CLOTHES) as Cloth[]).find(k => e.item.toLowerCase().startsWith(k)); if (c) this.wear(c); else if (WRAPPED.has(e.item) && worth(e.item) && !this.pack(e.item)) this.eat(e.item)
    })
  }
  /** Once per frame, right after Combat.update: the fight and this record agree on body, breath and what is in the bag. Healing is ours, blows are theirs. */
  tie(c: Combat) {
    const d = this.d, me = c.me, took = this.body - me.body * 100
    if (took > .05 && !this.out) { let by: XZ | null = null, r = 2.8; for (const f of c.folk) { const e = hypot(f.x - me.x, f.z - me.z); if (e < r && (f.act === 'hit' || f.act === 'rest')) { r = e; by = f } } this.hurt(took, 'pukul', by) }
    if (this.out && !me.ko && me.act !== 'fall' && me.act !== 'lie') c['floor'](me, true, true) // a crash or a long drop: the body goes down the same way
    this.body = d.health; me.body = d.health / 100; if (c.effort) { d.energy = max(0, d.energy - c.effort * TUNE.drain.blow); d.today.moved += c.effort * 60; c.effort = 0 } c.fit.stamina = this.stamina; c.fit.strength = this.power
    if (this.push) { this.push = false; c.bag.length = 0; for (const w of d.weapons) { c.bag.push({ id: w.id, wear: w.wear }); if (w.id === me.hand) me.wear = w.wear } c.ammo.in = d.rounds.in; c.ammo.spare = d.rounds.spare; if (me.hand !== 'fists' && !this.owns(me.hand)) { me.hand = 'fists'; me.wear = 0 } }
    else {
      let same = c.bag.length === d.weapons.length; for (let i = 0; same && i < c.bag.length; i++) same = c.bag[i].id === d.weapons[i].id
      if (!same && d.petasan && !c.bag.some(b => b.id === 'petasan')) { const l = c.loose.find(q => q.id === 'petasan'); if (l) l.n = d.petasan; d.petasan = 0 } // put down or lost in a fall: all of them lie there now
      if (!same) { d.weapons.length = 0; for (const w of c.bag) d.weapons.push({ id: w.id, wear: w.wear }) } else for (let i = 0; i < c.bag.length; i++) d.weapons[i].wear = c.bag[i].id === me.hand ? me.wear : c.bag[i].wear
      d.rounds.in = this.owns('pistol') ? c.ammo.in : 0; d.rounds.spare = min(GUN.pocket, c.ammo.spare); if (!same) this.emit({ t: 'weapons' })
    }
    const w = this.want; if (w && (w === me.hand || !this.owns(w))) this.want = null; else if (w && me.act === 'free') { this.want = null; if (w === 'fists') c['sheathe'](); else c['take'](w) }
    if (!this.want && d.hand !== me.hand) { d.hand = me.hand; this.emit({ t: 'hand', id: d.hand }) }
  }

  /* ================= writing it down ================= */
  /** For JSON.stringify: a copy that later changes do not touch. */
  toJSON(): Data { return structuredClone(this.d) }
  /** Back to the first morning. */
  reset() { this.d = fresh(); this.settle() }
  /** Takes back what toJSON gave. False when it is no record at all; then nothing changes. */
  load(raw: unknown) { const o = raw as Partial<Data> | null; if (!o || typeof o !== 'object' || o.v !== 1) return false; this.d = tidy(o); this.settle(); return true }
  private settle() { const d = this.d; this.out = false; this.ground = this.safe = this.crashed = 0; this.quiet = 99; this.y = NaN; this.jump = 1; this.tired = d.energy < 22; this.froze = false; this.body = NaN; this.push = true; this.want = d.hand; if (d.health < 1) { this.out = true; this.ground = TUNE.ground } this.emit({ t: 'load' }) }
}
