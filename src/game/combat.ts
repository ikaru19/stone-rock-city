import * as THREE from 'three'
import type { Look, Person } from '../people'
import type { Actor, Bus, Now, People, Place, Ride, XZ } from './types'
import { Rng, clamp, lerp } from '../util'
import { FEEL, kindOf, swayOf, type Kind } from './blows'
import { CAST, type CastLook } from '../cast'
import { ucap } from './ucapan'

/* ------------------------------------------------------------------ *
 *  COMBAT: a scuffle in an alley. Heavy, clumsy and over quickly.     *
 *  Nobody dies here. People stagger, go down, give up, crawl off or   *
 *  lie there until somebody helps them. Whoever is down or has given  *
 *  up cannot be hit again, and children are left out of all of it.    *
 *  What a person wears or believes is never read: only size, age and  *
 *  courage count.                                                     *
 * ------------------------------------------------------------------ */

/** Movements drawn by fightposes.ts. '' is plain standing and walking. */
export type Move = '' | 'guard' | 'jab' | 'cross' | 'hook' | 'heavy' | 'kick' | 'swingR' | 'swingL' | 'overhead' | 'stab' | 'slap' | 'throw' | 'block' | 'dodgeL' | 'dodgeR' | 'hitFront' | 'hitBack' | 'hitSide' | 'stagger' | 'fallBack' | 'fallFront' | 'lie' | 'getUp' | 'standUp' | 'giveUp' | 'crawl' | 'pickUp' | 'draw' | 'holster' | 'aim' | 'fire' | 'reload' | 'aimWalk'
export type WeaponId = 'fists' | 'knife' | 'golok' | 'bat' | 'beam' | 'pipe' | 'wrench' | 'broom' | 'helmet' | 'sandal' | 'pistol' | 'petasan'
export type Trouble = 'brawl' | 'armed' | 'shot' | 'down'
/** Sound events, k = 0..1 how hard. */
export type Noise = 'swish' | 'punch' | 'slap' | 'thump' | 'clang' | 'crack' | 'snap' | 'block' | 'fall' | 'draw' | 'pick' | 'shot' | 'empty' | 'reload' | 'shell' | 'chip' | 'tin'
/** Distance along a ray to the first solid thing, or `max`. Space.ray from player.ts fits as it is. */
export type Ray = (o: THREE.Vector3, d: THREE.Vector3, max: number) => number

export type Weapon = {
  name: string; /** metres from the middle of the body to where it lands */ reach: number; /** full width of the swing */ arc: number
  /** seconds before contact (one per step of `combo`) and after it, for normal and heavy blows */ wind: readonly number[]; rest: number; hWind: number; hRest: number
  /** what it takes from the body, 1 is a full person */ pain: number; /** pushes them off their feet, adds up to a fall at 1 */ shock: number; /** what a blow costs in breath */ breath: number
  /** 0..1, how much the sight of it frightens */ fear: number; /** hurts pride more than the body */ shame: number; /** wear per blow, breaks at 1 */ wear: number; /** most people in one swing */ many: number
  /** cannot hide under a jacket */ big: boolean; combo: readonly Move[]; heavy: Move; sound: Noise
}
const w = (name: string, reach: number, arc: number, wind: number[], time: [number, number, number], hurt: [number, number, number], fear: number, wear: number, many: number, big: boolean, combo: Move[], heavy: Move, sound: Noise, shame = 0): Weapon => ({ name, reach, arc, wind, rest: time[0], hWind: time[1], hRest: time[2], pain: hurt[0], shock: hurt[1], breath: hurt[2], fear, wear, many, big, combo, heavy, sound, shame })
/** What the rules know about each weapon. How it looks and is held is in weapons.ts. The wind-ups are the contact times of the movements in fightposes.ts: shorter ones would hit before the arm gets there. */
export const ARSENAL: Record<WeaponId, Weapon> = {
  //                          reach  arc   wind per step     rest, heavy: wind rest  pain shock breath  fear wear many big
  fists: w('Tangan kosong', .95, 1, [.18, .25, .28], [.27, .54, .55], [.12, .29, .085], 0, 0, 1, false, ['jab', 'cross', 'hook'], 'heavy', 'punch'),
  knife: w('Pisau dapur', 1.02, .75, [.29, .37, .29], [.34, .42, .58], [.27, .28, .09], .62, .012, 1, false, ['stab', 'swingR', 'stab'], 'stab', 'thump'),
  golok: w('Golok', 1.25, 1.5, [.42, .42, .5], [.44, .6, .75], [.33, .5, .17], .72, .008, 1, true, ['swingR', 'swingL', 'overhead'], 'overhead', 'thump'),
  bat: w('Tongkat bisbol', 1.42, 1.7, [.5, .5, .5], [.44, .66, .78], [.28, .6, .17], .42, .012, 2, true, ['swingR', 'swingL', 'swingR'], 'overhead', 'thump'),
  beam: w('Balok kayu', 1.62, 1.8, [.56, .56], [.56, .74, .95], [.32, .74, .25], .32, .13, 2, true, ['swingR', 'swingL'], 'overhead', 'crack'),
  pipe: w('Pipa besi', 1.32, 1.6, [.53, .53, .65], [.44, .68, .78], [.3, .54, .18], .45, .006, 2, true, ['swingR', 'swingL', 'overhead'], 'overhead', 'clang'),
  wrench: w('Kunci pas gede', 1.06, 1.3, [.43, .52], [.33, .56, .6], [.28, .52, .14], .36, .003, 1, false, ['swingR', 'overhead'], 'overhead', 'clang'),
  broom: w('Gagang sapu', 1.6, 1.7, [.38, .46, .46], [.28, .58, .52], [.15, .44, .075], .06, .085, 2, true, ['stab', 'swingR', 'swingL'], 'overhead', 'crack'), // the poke comes first: it keeps them off, and out of a swing to the left the wrist cannot bring the shaft round to the front
  helmet: w('Helm', 1.15, 1.6, [.43, .43, .52], [.36, .56, .64], [.22, .55, .13], .16, .02, 1, true, ['swingR', 'swingL', 'overhead'], 'overhead', 'thump'),
  sandal: w('Sandal jepit', .95, 1, [.38, .38, .38], [.22, .45, .45], [.035, .19, .06], 0, .05, 1, false, ['slap', 'slap', 'slap'], 'throw', 'slap', .2),
  pistol: w('Pistol', .9, .8, [.26], [.4, .57, .6], [.12, .3, .08], 1, 0, 1, false, ['cross'], 'heavy', 'punch'),
  petasan: w('Petasan', .95, 1, [.38], [.22, .45, .45], [.035, .19, .06], 0, 0, 1, false, ['slap'], 'throw', 'slap'), // never struck with: game/petasan.ts throws it. Nobody is afraid of it in your hand
}
/** From how far each blow still touches the body in the drawn movement, middle to middle, measured on the bones with `__f.reachOf` in fight.html. The feet use the wind-up to get there. */
const TOUCH: Record<WeaponId, Partial<Record<Move, number>>> = {
  fists: { jab: 1.15, cross: 1.15, hook: .88, heavy: 1.05, kick: 1.2 }, knife: { stab: 1.18, swingR: 1.12 }, golok: { swingR: 1.28, swingL: 1.05, overhead: 1.28 }, bat: { swingR: 1.38, swingL: 1.26, overhead: 1.36 }, beam: { swingR: 1.55, swingL: 1.38, overhead: 1.2 }, pipe: { swingR: 1.38, swingL: 1.2, overhead: 1.32 },
  wrench: { swingR: 1.28, overhead: 1.28 }, broom: { swingR: 1.62, swingL: 1.55, stab: 1.48, overhead: 1.3 }, helmet: { swingR: 1.3, swingL: .92, overhead: 1.02 }, sandal: { slap: 1.15 }, pistol: { cross: 1.1, heavy: 1.05 }, petasan: {},
}
/** The knobs. Times in seconds, distances in metres. */
export const RULE = {
  /** button held longer than this turns the blow into a heavy one */ hold: .19, /** a heavy blow can be kept back this long */ keep: .4, /** where the arm waits meanwhile, as a share of the wind-up; fightposes.ts has the arm all the way back there */ top: .62,
  /** body radius for reach, and how close two people may stand */ girth: .24, gap: .68, /** a blow still counts this far past TOUCH: the hand can make up that much */ slack: .15,
  /** most attackers of one person at a time, for small groups and from `many` people on */ turns: [1, 2], many: 5, pack: 5, /** most people we steer */ max: 72,
  /** what people notice */ gun: 24, see: 20, kids: 30, shot: 100, /** how far a brawl is heard */ loud: 16,
  /** extra seconds between two attackers for every friend they have with them, and how long a good hit makes the others hesitate */ air: .22, awe: .9,
  /** seconds knocked down, and out cold */ down: [1.3, 2.4], out: [30, 55], /** seconds before others dare to help, and before an ambulance is called */ help: 8, medic: 26,
}

/** What the host can add. All of it is optional. */
export type Help = {
  /** Make whoever steers this person let go of them (heat.lose, for example). True when they are free now. */ free?(a: Actor): boolean
  /** The stall this person keeps: worth defending. */ stall?(a: Actor): XZ | null
  /** Vehicles close to a point, for dents. */ rides?(x: number, z: number, r: number): readonly Ride[]
  /** Places where nobody starts anything: houses of worship, the hospital. */ calm?(x: number, z: number): boolean
  /** Would `a` drop everything for `b`? Friends who step in, a child looking for its parent. */ friend?(a: Actor, b: Actor): boolean
  /** What this person has on them. undefined leaves it to chance. */ pocket?(a: Actor): WeaponId | null | undefined
  /** Somebody at work who has seen worse: a weapon in a hand or a brawl down the road does not take them from it. Pointed at them it still does. */ tough?(a: Actor): boolean
  /** Changes what somebody is made of, once they are in it: training, for example. */ temper?(a: Actor, f: Fighter): void; /** How many knocks their courage takes, 1 = like everybody. */ heart?(a: Actor): number
  /** Never joins somebody else's fight. */ peaceful?(a: Actor): boolean; /** Goes to help from further away than others, 1 = like everybody. */ carer?(a: Actor): number
  /** Rupiah that fall out of this person's pocket, 0 for nothing. undefined leaves it to chance. */ purse?(a: Actor): number | undefined
  /** Things worth hitting that are nobody: a training post, a padlock. Blows go to them when there is no person in front. */ posts?(x: number, z: number, r: number, /** also what lies on the ground: asked last */ low?: boolean): readonly XZ[]
  /** The spot on a vehicle this person would hit: at most `reach` metres away and `arc` radians to either side. */ part?(f: Fighter, reach: number, arc: number): Part | null
}
/** A place just under the sheet of a vehicle, `h` metres above the ground. */
export type Part = XZ & { ride: Ride; h: number }
/** What the player wants this frame. `struck`, `next`, `away`, `pick`, `reload`, `dodge` are true only in the frame of the key press. mx, mz: walking direction in the world, length 0 or 1. yaw: heading of the view. */
export type FightInput = { strike: boolean; struck: boolean; guard: boolean; next: boolean; away: boolean; pick: boolean; reload: boolean; dodge: boolean; mx: number; mz: number; yaw: number }
/** While `own` is true the fight moves the player: copy x, z and heading to the Player and do not run Player.update. */
export type Drive = { own: boolean; x: number; z: number; heading: number; v: number }
/** Something on the ground or in the air. */
export type Loose = { id: WeaponId | 'money'; /** rupiah, or rounds in a pistol */ n: number; wear: number; x: number; y: number; z: number; a: number; vx: number; vy: number; vz: number; fly: boolean; t: number; from: Fighter | null }
export type Bill = { /** hours asleep in the hospital */ hours: number; /** rupiah, plus this share of what is left in the pocket */ fee: number; share: number }

type Act = 'free' | 'wind' | 'hit' | 'rest' | 'dodge' | 'reel' | 'fall' | 'lie' | 'rise' | 'busy'
export type Role = 'none' | 'wait' | 'fight' | 'run' | 'plead' | 'freeze' | 'gawk' | 'crawl' | 'hold' | 'out' | 'cool' | 'help' | 'kid' | 'hide' | 'home'
  /* what a pistol does to a street: takes notice, backs off, walks away quickly, drops down */ | 'see' | 'back' | 'slip' | 'duck'

const TAU = Math.PI * 2, { sin, cos, atan2, hypot, min, max, abs, exp, sqrt, PI } = Math, CRUMBS = 24
const wrap = (a: number) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI }
const toward = (x: number, to: number, step: number) => (x < to ? min(to, x + step) : max(to, x - step))
export const isChild = (k: Look) => !!k.kid
const O = new THREE.Vector3(), D = new THREE.Vector3()

/** One person in a fight, or close enough to be bothered by it. The player is one too. */
export class Fighter {
  a: Actor | null = null; p!: Person; me = false; own = false; kid = false
  x = 0; z = 0; heading = 0; v = 0; vx = 0; vz = 0; size = 1
  /** all 0..1 */ body = 1; breath = 1; /** what a blow costs them in breath */ puff = 1; poise = 0; nerve = 1; anger = 0; might = .5; skill = .5; brave = .5
  hand: WeaponId = 'fists'; wear = 0; /** something in the waistband */ pocket: WeaponId | null = null
  act: Act = 'free'; /** for fightposes.ts: movement, seconds in it, strength, and which side (1 left, -1 right) */ move: Move = ''; mt = 0; k = 1; side: 1 | -1 = 1
  /** this blow goes to the belly, or this reaction comes from one that did */ low = false; /** 0..1 thrown through the air by a heavy blow */ flung = 0; /** metres to stumble towards (gx, gz), and the turn a hook gives them (radians) */ drift = 0; gx = 0; gz = 0; twist = 0; /** the air has been heard */ hissed = false; /** how far away they were when the button went down: decides between fist and foot */ gap = 9
  t = 0; wind = 0; len = 0; /** hit-stop */ hold = 0; combo = 0; heavy = false; charge = 0; queue = false; linger = 0; missed = false; /** the last blow that arrived, for fightposes.ts: a counter, how hard, and the direction it pushed */ readonly shake = { n: 0, k: 0, x: 0, z: 0 }; /** the guard caught it: stumbles as soon as the contact has been seen */ thrown = false; /** number of the current blow */ blow = 0; /** metres the feet may still make up during this wind-up */ lunge = 0; aim: Fighter | Actor | XZ | null = null
  /** seconds the guard has been up */ guard = 0; brace = 0; px = 0; pz = 0; /** seconds since a blow was given or taken */ quiet = 99; /** seconds since they last struck or put their guard up */ rest = 99; ko = false; lame = false
  role: Role = 'none'; rt = 0; rl = 0; next: Role = 'none'; foe: Fighter | null = null; turn = false; turnT = 0; left = 0; wait = 0; slot = 0; way: 1 | -1 = 1; saw = 0; react = 0; reactT = 0; cover = 0; /** a breather between attackers */ lull = 0; /** how many are after this one */ crowd = 0; fx = 0; fz = 0; esc = 0; escT = 0; /** the only way out leads back to the trouble */ cornered = false; /** comes after this role, for the ones that lead to another */ then: Role = 'none'; /** how many people the news has come through, and whether they only heard of it */ gen = 0; heard = false; pal: Fighter | null = null; adult: Actor | null = null; stall: XZ | null = null; paid = false; asked = false
  sideT = 0; jams = 0; cx = 0; cz = 0; ct = 0; hx = 0; hz = 0; ha = 0; trail = new Float32Array(CRUMBS * 2); n = 0; mute = 0; age = 0
  /** 0..1 winding up, 1..2 the moment of contact, 2..3 recovering */
  get phase() { return this.act === 'wind' ? min(.999, this.t / this.wind) : this.act === 'hit' ? 1 + min(.999, this.t / this.len) : this.act === 'rest' ? 2 + min(1, this.t / this.len) : 0 }
  /** Nobody hits, aims at or locks on to these. */
  /** crash.ts has them on the ground right now: nobody hits them and nobody poses them */ felled = false
  get safe() { return this.kid || this.felled || this.act === 'fall' || this.act === 'lie' || (this.act === 'rise' && this.move !== 'standUp' /* only getting up from a seat */) || this.role === 'plead' || this.role === 'crawl' || this.role === 'hold' || this.role === 'out' || this.role === 'help' }
  get down() { return this.act === 'fall' || this.act === 'lie' }
  clear() {
    this.a = null; this.then = 'none'; this.gen = 0; this.heard = false; this.low = this.hissed = false; this.flung = this.drift = this.twist = 0; this.own = this.kid = this.heavy = this.queue = this.cornered = this.thrown = this.missed = this.ko = this.lame = this.turn = this.paid = this.asked = false; this.body = this.breath = this.puff = this.nerve = this.k = this.side = this.way = 1; this.poise = this.anger = this.wear = this.mt = this.t = this.hold = this.combo = this.guard = this.brace = this.px = this.pz = this.v = this.vx = this.vz = this.saw = this.react = this.cover = this.sideT = this.jams = this.ct = this.n = this.mute = this.age = this.linger = this.lunge = this.rt = this.rl = this.wait = this.escT = this.lull = this.crowd = 0
    this.hand = 'fists'; this.pocket = null; this.act = 'free'; this.move = ''; this.quiet = this.rest = 99; this.role = this.next = 'none'; this.foe = this.pal = null; this.aim = this.adult = null; this.stall = null; return this
  }
}

/* ---- what people say ---- */
const LINES = {
  fight: ['Wani ta?', 'Sampeyan sing mulai lho!', 'Ayo, sini! Sini!', 'Tak kira kenal, ternyata ngajak ribut.', 'Pegangin sandalku.'], friend: ['Heh, koncoku iku!', 'Lho, lapo iki!', 'Sik, sik! Satu lawan satu apa rame-rame?', 'Tetanggaku itu, Mas!'],
  vendor: ['Daganganku, Mas! Jangan di sini!', 'Gelasnya beli, Mas, gelasnya!', 'Keluar! Ribut di luar!'], run: ['Aku cuma lewat!', 'Tulung! Tulung!', 'Mlayu, rek!'], /* a vehicle comes straight at them */ awas: ['Awas, rek!', 'Rem, Mas! Rem!', 'Eh, sikilku!', 'Jalannya di sana, Mas!'], plead: ['Ampun, Mas! Ampun!', 'Wis, wis! Aku salah!', 'Ambil aja, Mas. Ambil.', 'Aku punya cicilan, Mas!'],
  freeze: ['Lho, lho, lho.', 'Ini beneran?'], gawk: ['Pisahkan, rek!', 'Jangan dipisah dulu. Eh, pisahkan!', 'Panggil RT!', 'Siapa yang mulai?'], cool: ['Wis, wis. Capek.', 'Awas ya. Tak tandai jaketmu.', 'Untung aku sabar.', 'Sudah. Malu dilihat orang.'],
  /* lifted up again by somebody */ grateful: ['Suwun. Tak kira sudah pagi.', 'Suwun, ya. Kakiku masih ada, kan?', 'Suwun. Jangan difoto, ya.'],
  thanks: ['Suwun, Mas. Aku pulang.', 'Nggak lapor, Mas. Sumpah.'], shame: ['Sandal, rek! Isin aku!', 'Lho, tak kira apa. Sandal!', 'Bekasnya ada merknya, Mas!'], gun: ['Pistol! Bawa pistol!', 'Tiarap, rek! Tiarap!', 'Itu asli ta?'], shot: ['Itu bukan petasan!', 'Masuk! Masuk semua!', 'Tutup pintunya!'],
  help: ['Bisa berdiri, Mas?', 'Pelan-pelan. Minum dulu.', 'Sudah, sudah pergi orangnya.'], medic: ['Halo, ambulans? Yang cepat. Iya, macet, tahu.'], blade: ['Pisau, rek! Mundur!', 'Taruh dulu, Mas. Kita ngopi.'],
  scold: ['Taruh, Mas. Malu dilihat orang.', 'Heh, simpan itu!', 'Iku dudu dolanan, Mas!', 'Ibumu tahu kamu bawa itu?'], toy: ['Mainan itu, paling.', 'Korek api ta iku?', 'Lagi syuting ta, Mas?'], slip: ['Jangan dilihat. Jalan aja.', 'Ayo pulang. Sekarang.', 'Aku nggak lihat apa-apa.'], low: ['Lho. Lho. Pelan, Mas.', 'Aku mundur, ya. Mundur.', 'Mas, itu diisi ta?'], heard: ['Petasan ta?', 'Suara opo iku?', 'Ban meletus?'], follow: ['Lapo kok mlayu?', 'Onok opo, rek?', 'Lari dulu, tanya nanti!'], shut: ['Tutup, tutup!', 'Ambil aja, Mas. Kembaliannya juga.', 'Tokonya libur!'],
}
type Say = keyof typeof LINES
/** What an unfriendly person may have on them, and what a stall has within reach. */
const TOUGH: WeaponId[] = ['pipe', 'beam', 'bat', 'helmet', 'wrench', 'helmet', 'knife', 'pipe', 'beam', 'golok'], STALL: WeaponId[] = ['broom', 'broom', 'beam', 'broom', 'pipe']

export class Combat {
  t = 0; readonly me = new Fighter(); readonly folk: Fighter[] = []; readonly loose: Loose[] = []
  readonly drive: Drive = { own: false, x: 0, z: 0, heading: 0, v: 0 }
  /** Food and training fill these in, 0..1. */
  readonly fit = { stamina: .7, strength: .5 }
  /** Breath the player spent since the host last looked and set it back to 0. */ effort = 0
  readonly bag: { id: WeaponId; wear: number }[] = []; readonly ammo = { in: 0, spare: 0 }
  /** The one the next blow goes to. */ lock: Fighter | Actor | null = null
  /** Set by pistol.ts. */ aiming = false
  /** Dents per vehicle id, 0..1. Nothing uses them yet. */ readonly dents = new Map<number, number>()
  /** The one place where police and neighbours hear about it. loud: metres it carries. */ onTrouble: ((kind: Trouble, x: number, z: number, loud: number) => void) | null = null
  /** how: which blow made it. who: the person it comes from, for the voice. */ onNoise: ((n: Noise, x: number, z: number, k: number, how?: Kind, who?: Fighter) => void) | null = null
  /** A jolt for the camera, 0..1. x, z: which way the blow goes, lift: up or down; without them it only shakes. */ onJolt: ((k: number, x?: number, z?: number, lift?: number) => void) | null = null
  onMoney: ((rupiah: number) => void) | null = null
  /** The player went down for good. Move them to the hospital, let the hours pass, take the money, then call `recover`. */ onBeaten: ((b: Bill) => void) | null = null
  /** Nobody nearby helps: send an ambulance here, some day. */ onMedic: ((a: Actor) => void) | null = null
  /** A beam or broom broke in somebody's hands: Held.snap shows the pieces. */ onSnap: ((f: Fighter, id: WeaponId) => void) | null = null
  /** Every blow that lands, in the frame of contact: on a person, or on a wall or post (q = null). pain and shock are what arrived, after a guard took its share. */
  onHit: ((f: Fighter, q: Fighter | null, pain: number, shock: number, x: number, z: number) => void) | null = null
  /** A blow on a vehicle, in the frame of contact: smash.ts decides what gives way. */ onDent: ((r: Ride, much: number, x: number, z: number, f: Fighter, at: Part | null) => void) | null = null
  /** seconds since the last blow, shot or drawn blade */ still = 99
  stats = { blows: 0, landed: 0, blocked: 0, dodged: 0 }
  private of = new Map<Actor, Fighter>(); private spare: Fighter[] = []; private P!: Now['player']; private heldT = 0; private scanT = 0; private blows = 0; private peace = 0; private spot = { x: 0, z: 0 }; private last: Record<Trouble, number> = { brawl: -99, armed: -99, shot: -99, down: -99 }
  private seen = new Map<Actor, number>(); private beaten = new WeakMap<Actor, number>(); private struck: Actor[] = []; private q: XZ = { x: 0, z: 0 }; private sayT = 0; private told = false; private jail = 0; private hit = { pain: 0, shock: 0 }; /** the button that began this blow is still down: only then does holding it make it a heavy one */ private firm = false; /** X pressed while the hands were busy */ private sorry = 0; private gawks = 0; private nextCrime = 0; private dt = 0; private hushT = 0

  constructor(private place: Place, readonly people: People, private bus: Bus, private ray: Ray, private rng: Rng, private help: Help = {}) { this.me.me = true; this.me.role = 'none'; this.me.skill = .6 }

  /* ================= every frame ================= */
  /** Call it before the player and the people are drawn. */
  update(dt: number, now: Now, inp: FightInput) {
    dt = this.dt = min(dt, .06); this.t += dt; this.still += dt; this.peace = max(0, this.peace - dt); const me = this.me, P = (this.P = now.player), R = this.drive
    me.p = P.person; me.size = P.person.look.height; me.might = this.fit.strength
    if (!R.own || hypot(P.x - me.x, P.z - me.z) > 1.5) { me.x = P.x; me.z = P.z; me.heading = P.heading; me.v = abs(P.speed); me.vx = sin(P.heading) * P.speed; me.vz = cos(P.heading) * P.speed }
    if (P.ride || P.person.sit || me.felled) { if (me.act !== 'lie' && me.act !== 'fall') { this.set(me, 'free', '', 0); me.guard = 0 } this.lock = null; this.aiming = false } else this.control(dt, inp)
    if ((this.scanT -= dt) <= 0) { this.scanT = .2; this.scan() }
    this.turns(dt)
    for (let i = this.folk.length - 1; i >= 0; i--) { const f = this.folk[i]; f.age += dt; if (!f.own) { f.x = f.a!.x; f.z = f.a!.z; f.heading = f.p.heading } this.step(f, dt); if (f.act === 'free') this.think(f, dt) }
    this.step(me, dt); this.apart(); this.fly(dt)
    for (const f of this.folk) if (f.own) { const a = f.a!; a.x = f.x; a.z = f.z; a.v = f.v; a.p.heading = f.heading }
    const quick = me.act === 'busy' && me.move !== 'pickUp'; R.own = !P.ride && !P.person.sit && !me.felled && ((me.act !== 'free' && !quick) || me.guard > 0 || this.aiming); if (R.own) { R.x = me.x; R.z = me.z; R.heading = me.heading; R.v = me.v }
    if (me.quiet > 7 && me.body < 1 && me.act === 'free') me.body = min(1, me.body + dt * .012 * lerp(.5, 1.5, this.fit.stamina))
  }
  /** Everybody whose pose is ours right now, the player included. */
  each(f: (q: Fighter) => void) { if (!this.me.felled) f(this.me); for (const q of this.folk) f(q) }
  has(a: Actor) { return this.of.get(a) ?? null }
  get armed() { return ARSENAL[this.me.hand].fear > .1 }

  /* ================= the player ================= */
  private control(dt: number, inp: FightInput) {
    const me = this.me, gun = me.hand === 'pistol' || me.hand === 'petasan' /* both do their own aiming */; this.heldT = inp.strike ? this.heldT + dt : 0; if (inp.struck) this.heldT = max(this.heldT, .001)
    if (me.act === 'fall' || me.act === 'lie' || me.act === 'rise') { me.guard = 0; this.lock = null; return }
    const calm = this.help.calm?.(me.x, me.z) ?? false; if (calm && me.hand !== 'fists') { this.sheathe(); this.note('Jangan di sini.') }
    this.lock = gun ? null : this.pickLock(inp)
    me.guard = inp.guard && !gun && !calm && (me.act === 'free' || me.move === 'block') ? me.guard + dt : 0
    if (inp.struck && !gun) { if (calm) { if (!this.told) this.note('Jangan di sini.'); this.told = true } else if (me.act === 'free') this.begin(me, me.linger > 0 ? me.combo : 0, false); else if (me.act === 'hit' || me.act === 'rest' || me.act === 'wind' || (me.act === 'busy' && me.move === 'draw')) { me.queue = true; this.firm = false } } if (!calm) this.told = false; this.sorry = inp.away ? .9 : inp.struck ? 0 : this.sorry - dt
    if (inp.next && me.act === 'busy' && (me.move === 'draw' || me.move === 'holster')) this.swap() // leafing through quickly
    else if (me.act === 'free') {
      if (inp.dodge && inp.guard && !gun) this.dodge(me, inp.mx, inp.mz)
      else if (this.sorry > 0) { this.sorry = 0; this.sheathe() } else if (inp.next) this.swap(); else if (inp.pick) this.pickUp()
    }
    if (me.act === 'free') this.pose(me, this.aiming ? (me.v > .35 ? 'aimWalk' : 'aim') : me.guard > 0 ? 'guard' : this.lock && this.threat(this.lock) && me.v < 2.6 ? 'guard' : '', me.guard > 0 || this.aiming ? 1 : .5)
    if (!this.drive.own && me.act === 'free' && !me.guard && !this.aiming) return
    // the fight moves the feet: slower, and sideways without turning
    const top = this.aiming ? 1.25 : me.act === 'free' || me.move === 'block' ? 1.7 : me.act === 'wind' ? .9 : me.act === 'busy' ? .25 : me.act === 'rest' ? (me.missed ? .5 : 1) : 0, k = 1 - exp(-dt * (me.act === 'free' ? 9 : 6)), tired = lerp(.65, 1, clamp(me.breath * 3))
    me.vx = lerp(me.vx, inp.mx * top * tired, k); me.vz = lerp(me.vz, inp.mz * top * tired, k); me.v = hypot(me.vx, me.vz); if (me.act !== 'dodge') this.shift(me, me.vx * dt, me.vz * dt)
    if (me.act === 'free' || me.act === 'wind' || me.move === 'block') { const L = me.act === 'wind' ? me.aim : this.lock, to = this.aiming ? inp.yaw : L ? atan2(L.x - me.x, L.z - me.z) : me.act === 'wind' && !(inp.mx || inp.mz) ? me.heading : me.act === 'wind' ? atan2(inp.mx, inp.mz) : inp.yaw; me.heading += clamp(wrap(to - me.heading), -dt * 11, dt * 11) }
  }
  /** On the run a blow is begun from further away: the legs carry it the rest of the way. Metres. */
  private get rush() { return this.me.act === 'free' || this.me.act === 'wind' ? clamp((this.me.v - 2) * .3, 0, .95) : 0 }
  private threat(l: Fighter | Actor) { const f = l instanceof Fighter ? l : this.of.get(l); return !!f && f.role === 'fight' && f.foe === this.me }
  /** the last blow on a vehicle, and where the player looked: somebody who walks past does not get the next one */ private sheet = { t: -99, a: 0, yaw: 0 }
  private get onSheet() { return this.t - this.sheet.t < 1.4 && abs(wrap(this.sheet.yaw - this.sheet.a)) < .5 }
  /** Nearest threat in front. Without one, somebody right in front of your nose, and never a child or a person who gave up. */
  private pickLock(inp: FightInput): Fighter | Actor | null {
    const me = this.me, go = inp.mx || inp.mz ? atan2(inp.mx, inp.mz) : NaN, W = ARSENAL[me.hand]; let best: Fighter | Actor | null = null, b = 1e9; this.sheet.yaw = inp.yaw; const car = this.onSheet
    for (const f of this.folk) {
      if (f.safe || (car && !(f.role === 'fight' && f.foe === me))) continue; const dx = f.x - me.x, dz = f.z - me.z, d = hypot(dx, dz), foe = f.role === 'fight' && f.foe === me; if (d > (foe ? W.reach + 3 : W.reach + .5 + (inp.struck ? this.rush : 0))) continue; const a = atan2(dx, dz), e = min(abs(wrap(a - inp.yaw)), Number.isNaN(go) ? abs(wrap(a - me.heading)) : abs(wrap(a - go))); const now = foe && inp.guard && f.act === 'wind' && d < 3 /* whoever is about to hit is the one to look at */; if (e > (now ? 4 : foe ? 1.5 : .6)) continue
      const s = d + (now ? -2.5 : e * 1.3) - (foe ? 1.5 : 0) - (f === this.lock || f.a === this.lock ? .5 : 0); if (s < b) { b = s; best = f }
    }
    if (!best && !car && (inp.strike || inp.struck)) { let c = W.reach + .55 + this.rush; for (const a of this.people.near(me.x, me.z, c, true)) { if (isChild(a.p.look) || this.of.get(a)?.safe) continue; const d = hypot(a.x - me.x, a.z - me.z), e = abs(wrap(atan2(a.x - me.x, a.z - me.z) - me.heading)); if (e < .7 && d + e * .5 < c) { c = d + e * .5; best = a } } }
    return best
  }
  /** Q: next thing in the bag, bare hands at the end of the round. */
  private swap() { const i = this.bag.findIndex(b => b.id === this.me.hand), n = this.bag[i + 1]; if (n) this.take(n.id); else this.sheathe() }
  /** Chooses something from the bag, 'fists' empties the hands. False when the hands are busy or it is not in the bag. */
  hold(id: WeaponId) { const me = this.me; if (me.act !== 'free' || me.hand === id) return false; if (id === 'fists') this.sheathe(); else if (this.bag.some(b => b.id === id)) this.take(id); else return false; return true }
  private take(id: WeaponId) { const s = this.bag.find(b => b.id === id), me = this.me; if (!s) return; this.keep(); me.hand = id; me.wear = s.wear; this.set(me, 'busy', 'draw', .55); this.noise('draw', me, .5); this.seen.clear() }
  /** X: hands empty and open. Most people take that as an apology. */
  private sheathe() { const me = this.me; this.keep(); this.peace = 9; if (me.hand !== 'fists') { this.set(me, 'busy', 'holster', .55); me.hand = 'fists'; me.wear = 0 } }
  private keep() { const s = this.bag.find(b => b.id === this.me.hand); if (s) s.wear = this.me.wear }
  /** Puts a weapon in the player's hand, or `false` when both arms are full. */
  give(id: WeaponId, wear = 0, rounds = 8): boolean {
    if (id === 'fists') return false; const old = this.bag.find(b => b.id === id), W = ARSENAL[id]; if (old) { if (id === 'pistol') this.ammo.spare = min(16, this.ammo.spare + rounds); else old.wear = min(old.wear, wear); return true }
    const swapOut = this.bag.find(b => (W.big && ARSENAL[b.id].big) || (this.bag.length >= 3 && b.id !== 'pistol')); if (swapOut) { this.lay(swapOut.id, this.me.x + .3, this.me.z, swapOut.wear); this.lose(swapOut.id) } // one long thing at a time
    this.bag.push({ id, wear }); if (id === 'pistol') this.ammo.in = min(8, rounds); this.keep(); this.me.hand = id; this.me.wear = wear; this.seen.clear(); return true
  }
  private lose(id: WeaponId) { const i = this.bag.findIndex(b => b.id === id); if (i >= 0) this.bag.splice(i, 1); if (this.me.hand === id) { this.me.hand = 'fists'; this.me.wear = 0 } }
  /** G: what lies at your feet, otherwise put down what you hold. */
  private pickUp() {
    const me = this.me, l = this.closest(me, 1.5); if (l) { this.set(me, 'busy', 'pickUp', .85); return } if (me.hand === 'fists') return
    const id = me.hand, wear = me.wear, n = id === 'pistol' ? this.ammo.in : 0; this.lose(id); this.lay(id, me.x + sin(me.heading) * .5, me.z + cos(me.heading) * .5, wear, n); this.set(me, 'busy', 'pickUp', .7); me.next = 'none'; me.queue = true // queue: hands are empty already, do not grab it straight back
  }
  /** Bends down, for a host that hands things out itself. */
  stoop() { const me = this.me; if (me.act !== 'free') return; this.set(me, 'busy', 'pickUp', .7); me.queue = true }
  /** The closest thing to pick up, for a hint on the screen. */
  closest(q: XZ, r: number): Loose | null { let b: Loose | null = null; for (const l of this.loose) { const d = hypot(l.x - q.x, l.z - q.z); if (!l.fly && d < r) { r = d; b = l } } return b }

  /* ================= blows ================= */
  private begin(f: Fighter, combo: number, heavy: boolean) {
    if (this.minor(f) || (!f.me && this.help.calm?.(f.x, f.z)) /* nobody swings in a quiet place, not at you either */) { f.queue = false; f.turn = false; f.wait = .6; if (f.me) this.hush(); return }
    const W = ARSENAL[f.hand], T = f.aim = f.me ? this.lock ?? this.thing(f, W.reach * f.size + .6 + this.rush) : f.foe, d = T ? hypot(T.x - f.x, T.z - f.z) : 9
    f.queue = false; f.combo = combo % W.combo.length; f.heavy = heavy; f.charge = 0; f.missed = f.thrown = false; f.blow = ++this.blows; f.guard = 0; f.linger = 0; f.rest = 0; if (f.me) this.peace = 0
    this.set(f, 'wind', heavy ? this.big(f, d) : f.me && this.low && f.aim !== this.lock && f.hand === 'fists' ? 'kick' : W.combo[f.combo], 0, heavy ? 1.3 : 1); f.low = f.hand === 'fists' && f.move === 'cross' && !(T && 'ride' in T && (T as Part).h > 1) /* a window is not a belly */; if (f.me) this.firm = true; f.hissed = false; f.wind = this.windOf(f); f.side = f.move === 'swingL' || f.move === 'jab' ? 1 : -1
    // a short step to get there, never a leap
    f.gap = d; f.lunge = (heavy ? .85 : .6) + (f.me ? this.rush : 0); this.spend(f, W.breath * (heavy ? 1.7 : 1))
  }
  /** A child inside the sweep of the arm, or of what is in it: then nobody swings, however angry. */
  private minor(f: Fighter) {
    const W = ARSENAL[f.hand], R = max(W.reach, 1.1) * f.size + .3; for (const a of this.people.near(f.x, f.z, R)) { if (!isChild(a.p.look)) continue; const dx = a.x - f.x, dz = a.z - f.z, d = hypot(dx, dz) || .01; if (d < .75 || abs(wrap(atan2(dx, dz) - f.heading)) < W.arc / 2 + .25 + .3 / d) return true } return false
  }
  private hush() { if (this.t < this.hushT) return; this.hushT = this.t + 5; this.note('Ada anak kecil. Tahan dulu.') }
  /** Direction a, bent so that something flying that way goes past every child. */
  private past(x: number, z: number, a: number, r: number) { for (const q of this.people.near(x, z, r)) { if (!isChild(q.p.look)) continue; const dx = q.x - x, dz = q.z - z, d = hypot(dx, dz) || .01, e = wrap(a - atan2(dx, dz)), half = d < .6 ? 1.6 : Math.asin(min(1, .6 / d)); if (abs(e) < half) a += (e < 0 ? -1 : 1) * (half - abs(e)) } return a }
  /** The nearest post in front, within reach and half of `arc` to either side. */
  private post(f: Fighter, reach: number, arc: number, low = false): XZ | null { let b: XZ | null = null, c = 1e9; for (const p of this.help.posts?.(f.x, f.z, reach + 1, low) ?? []) { const s = this.gauge(f, p.x, p.z, reach, arc / 2); if (s >= 0 && s < c) { c = s; b = p } } return b }
  /** Nobody there: a loose thing or a vehicle, whichever is nearer, and last of all what lies on the ground. That takes a foot. */
  private thing(f: Fighter, reach: number): XZ | null { const p = this.post(f, reach, 1.8), v = this.help.part?.(f, reach + RULE.girth, 1.35) ?? null, T = p && v ? (hypot(p.x - f.x, p.z - f.z) < hypot(v.x - f.x, v.z - f.z) ? p : v) : p ?? v, o = T ?? this.post(f, reach, 1.8, true); this.low = !!o && (!T || (o === v && v.h < .4)); return o }
  private low = false
  /** What a blow would do to somebody who just stands there. */
  private power(f: Fighter, share: number) {
    const W = ARSENAL[f.hand], kick = f.move === 'kick', force = share * (f.breath < .15 ? .7 : 1) * (f.heavy ? 1.7 + f.charge * .3 : f.combo === W.combo.length - 1 ? 1.15 : 1) * this.rng.range(.9, 1.1), blunt = f.wear > .7 ? .85 : 1, o = this.hit
    o.pain = (kick ? .13 : W.pain) * force * blunt * lerp(.8, 1.25, f.might) * (f.me ? 1 : .95); o.shock = (kick ? .42 : W.shock) * (f.heavy ? force * (f.hand === 'fists' && !kick ? 1.18 : .88) : force) /* a real haymaker sends them stumbling */ * lerp(.85, 1.15, f.might); return o
  }
  private big(f: Fighter, d: number): Move { return f.hand === 'fists' && ((d > 1.12 && d < 2.2) || (f.aim && 'ride' in f.aim) || (f.me && !!f.aim && f.aim !== this.lock && (this.low || (f.aim as { kind?: string }).kind === 'sepeda'))) /* sheet metal, a bicycle and what lies on the ground get the sole, not the knuckles */ ? 'kick' : ARSENAL[f.hand].heavy }
  private windOf(f: Fighter) { const W = ARSENAL[f.hand]; return (f.move === 'kick' ? .42 : f.heavy ? W.hWind : W.wind[f.combo]) * (f.me ? FEEL[kindOf(f)].snap : 1.36 - f.skill * .3) * (f.breath < .22 ? 1.3 : 1) * lerp(1.12, 1, clamp(f.might * 1.6)) }
  private spend(f: Fighter, b: number) { b *= lerp(1.2, .8, f.might) * f.puff; f.breath = max(0, f.breath - b); if (f.me) this.effort += b }
  /** The moment of contact: reach, angle, and nothing solid in between. */
  private contact(f: Fighter) {
    const W = ARSENAL[f.hand], kick = f.move === 'kick', reach = this.reachOf(f), line = f.move === 'stab' || f.move === 'overhead', arc = (line ? min(.6, W.arc) : kick ? .9 : W.arc) / 2; /* a thrust or a blow from above goes one way and meets one person */ f.act = 'hit'; f.t = 0; f.len = .07; this.stats.blows += f.me ? 1 : 0
    if (f.move === 'throw') { this.noise('swish', f, 1); this.toss(f); return } let left = kick || line ? 1 : W.many, got = 0; const S = this.struck; S.length = 0
    if (f.me) {
      const T = this.onSheet && f.aim && 'ride' in f.aim ? hypot(f.aim.x - f.x, f.aim.z - f.z) - .1 : 9 /* at a car: only whoever stands in between */, near = this.people.near(f.x, f.z, reach + .6, f.me).filter(a => T > 8 || hypot(a.x - f.x, a.z - f.z) < T || this.threat(a)), L = this.lock instanceof Fighter ? this.lock.a : this.lock
      while (left-- > 0) { let b: Actor | null = null, c = 1e9; for (const a of near) { if (isChild(a.p.look) || S.includes(a) || this.of.get(a)?.safe) continue; const s = this.gauge(f, a.x, a.z, reach, arc); if (s < 0) continue; const e = s - (a === L ? 2 : 0); if (e < c) { c = e; b = a } } if (!b) break; S.push(b); const q = this.of.get(b) ?? this.enlist(b); if (q) { f.aim ??= q /* swung at nothing and somebody was there: the hand goes to them */; if (this.land(f, q, got ? .6 : 1)) got++; else f.missed = true } }
    } else if (f.foe && !f.foe.safe && this.gauge(f, f.foe.x, f.foe.z, reach, arc) >= 0) { S.push(f.foe.a!); if (this.land(f, f.foe, 1)) got = 1; else f.missed = true }
    if (got) { if (f.me) this.stats.landed++; this.wearOut(f, W.wear * (f.heavy ? 1.6 : 1)); return } if (S.length) return
    if (f.me && this.dent(f, reach, arc)) return
    const T = f.me ? this.post(f, reach, arc * 2) ?? this.post(f, reach, arc * 2, true) : null; if (T) { const p = this.power(f, 1), B = FEEL[kindOf(f)]; f.hold = B.stop * .8; this.noise(f.hand === 'fists' || kick ? 'thump' : W.sound, T /* no person there, so no voice */, clamp(.35 + p.shock * .7), kindOf(f)); this.onJolt?.(B.cam * .7, sin(f.heading), cos(f.heading), B.lift); this.wearOut(f, W.wear * (f.heavy ? 1.6 : 1)); this.onHit?.(f, null, p.pain, p.shock, T.x, T.z); return }
    O.set(f.x, this.place.h(f.x, f.z) + 1.15 * f.size, f.z); D.set(sin(f.heading), 0, cos(f.heading)); const r = reach * .82
    if (this.ray(O, D, r) < r - .02) { this.noise(f.hand === 'fists' ? 'thump' : W.sound, f, .7); f.hold = .05; f.missed = true; this.wearOut(f, W.wear * 2); if (f.me) this.onJolt?.(.4, -D.x, -D.z); if (this.onHit) { const p = this.power(f, 1); this.onHit(f, null, p.pain, p.shock, f.x + D.x * r, f.z + D.z * r) } return } // a wall
    f.missed = true; { const v = f.heavy ? 3.1 : f.move === 'hook' ? 2.2 : 1.6; f.px += sin(f.heading) * v; f.pz += cos(f.heading) * v } this.spend(f, .025) // nothing there: the swing pulls you along
  }
  /** Metres past which this blow does not touch a body any more: what the rules allow, and never further than what is drawn. */
  reachOf(f: Fighter) { const W = ARSENAL[f.hand], kick = f.move === 'kick', far = TOUCH[f.hand][f.move as Move]; return min((kick ? 1.15 : W.reach) * f.size + (f.heavy ? .06 : 0), far ? far * f.size - RULE.girth + RULE.slack : 9) }
  /** Smaller is better, below 0 is out of reach. */
  private gauge(f: Fighter, x: number, z: number, reach: number, arc: number) {
    const dx = x - f.x, dz = z - f.z, d = hypot(dx, dz) || .01; if (d - RULE.girth > reach) return -1; const e = max(0, abs(wrap(atan2(dx, dz) - f.heading)) - Math.asin(min(1, RULE.girth / d))); if (e > arc) return -1
    O.set(f.x, this.place.h(f.x, f.z) + 1.15 * f.size, f.z); D.set(dx / d, 0, dz / d); return d > .5 && this.ray(O, D, d) < d - .3 ? -1 : d + e
  }
  /** False when they got out of the way. */
  private land(f: Fighter, q: Fighter, share: number): boolean {
    const W = ARSENAL[f.hand], kick = f.move === 'kick', dx = q.x - f.x, dz = q.z - f.z, d = hypot(dx, dz) || 1, from = wrap(atan2(-dx, -dz) - q.heading), r = this.rng, how = kindOf(f), B = FEEL[how], go = atan2(dx, dz) + B.aside * swayOf(f.move), ux = sin(go), uz = cos(go) /* where the force goes: a hook sends the head sideways */
    if (q.act === 'dodge' && q.t > .03 && q.t < .32) { this.stats.dodged++; return false }
    let { pain, shock } = this.power(f, share); this.fuss(f, q)
    if (q.guard > 0 && abs(from) < 1.2) {
      const bare = ARSENAL[q.hand].reach < 1 && f.hand !== 'fists' && f.hand !== 'sandal', fresh = q.guard < .22; let leak = (bare ? .45 : .16) + (f.heavy ? .14 : 0); if (fresh) leak *= .35; q.breath -= shock * (fresh ? .06 : .24); this.stats.blocked++; this.wearOut(q, ARSENAL[q.hand].wear * .6)
      if (q.breath > 0) { pain *= leak; shock *= leak; this.noise('block', q, clamp(.4 + shock), how); f.hold = q.hold = max(.035, B.stop * .6); q.quiet = f.quiet = 0; q.body = max(.02, q.body - pain); q.poise += shock; q.px += (dx / d) * shock * 3; q.pz += (dz / d) * shock * 3; const g = q.guard; this.jar(q, clamp(.15 + shock * .5), dx / d, dz / d); this.set(q, 'reel', 'block', .2, clamp(.5 + shock)); q.guard = g; f.thrown = fresh; if (f.me || q.me) this.onJolt?.(.16 + B.cam * .22, ux, uz); this.onHit?.(f, q, pain, shock, q.x, q.z); return true } // caught just in time: the attacker stumbles
      q.breath = 0; q.guard = 0; pain *= .75 // guard broken
    }
    const stop = B.stop * lerp(.75, 1.2, clamp(shock)); f.hold = stop; this.noise(kick ? 'thump' : W.sound, q, clamp(.35 + shock * .7), how); if (f.me || q.me) this.onJolt?.(clamp(B.cam * (q.me ? 1.15 : 1) * lerp(.85, 1.15, clamp(shock))), ux, uz, B.lift); f.quiet = 0; f.px += (dx / d) * B.on * 7; f.pz += (dz / d) * B.on * 7
    this.hurt(q, pain, shock, from, dx / d, dz / d, f, W.shame, (how === 'gut' ? .9 : 1.4) + shock * (how === 'jab' ? 1.4 : 2.6) + (kick ? 1.6 : 0), how, ux, uz); q.hold = stop; this.onHit?.(f, q, pain, shock, q.x, q.z); if (f.me && q.a) { this.crime(q); if (shock > .2) for (const o of this.folk) if (o !== q && o.role === 'fight' && o.foe === f && o.act === 'free') { o.wait = max(o.wait, shock * RULE.awe); if (o.turn && hypot(o.x - f.x, o.z - f.z) > 1.8) o.turn = false } }
    if (f.hand === 'sandal' && r.chance(.1)) this.toss(f, true); return true
  }
  /** Everything that hurts ends up here. from: where it came from as the victim sees it, 0 is the front. */
  private hurt(q: Fighter, pain: number, shock: number, from: number, dx: number, dz: number, by: Fighter | null, shame: number, push: number, how: Kind = 'slap', ux = dx, uz = dz) {
    const mine = !!by?.me && !q.me, front = abs(from) < 1.57, fling = mine && by!.heavy && how !== 'poke' && how !== 'kick' && shock > .42 /* the big one takes them off their feet */, reels = mine && (how === 'hook' || how === 'kick'); this.jar(q, clamp(.3 + shock * .9), ux, uz); const open = q.act === 'rest' || q.act === 'wind' ? 1.12 : 1; q.quiet = 0; this.still = 0; q.body -= pain * open * lerp(1.12, .82, q.might); q.poise += shock * open * lerp(1.12, .9, q.might); q.px += dx * push; q.pz += dz * push; q.side = from > 0 ? 1 : -1; q.cover = 0; q.react = 0
    if (!q.me) { q.nerve -= pain * .95 + shock * .17 + shame * (1.25 - q.brave) + (by ? ARSENAL[by.hand].fear * .1 : 0); q.anger = min(1, q.anger + .1 + shame * q.brave) }
    if (q.body <= 0 || q.poise >= 1 || fling) { this.floor(q, q.body <= 0, front); if (mine && q.a && by!.hand !== 'fists' && by!.hand !== 'sandal') this.scatter(q.x, q.z, 8, [q.a]); if (front && (fling || how === 'heavy')) q.flung = clamp(.6 + shock * .4); const v = fling ? 5.5 : how === 'hook' || how === 'kick' ? 1.6 : 0, w = v ? this.past(q.x, q.z, atan2(dx, dz), 3.4) /* nobody lands on a child */ : 0; if (v) { q.px += sin(w) * v; q.pz += cos(w) * v } return }
    if (shock >= .5 || q.poise > .74 || reels) { this.set(q, 'reel', 'stagger', lerp(.7, 1.1, clamp(shock)), clamp(shock, .5, 1)); q.brace = .7; q.low = (how === 'kick' || how === 'gut') && front; if (by) { q.drift = lerp(.45, .85, clamp(shock)); q.gx = dx * .8 + ux * .35; q.gz = dz * .8 + uz * .35; if (how === 'hook') q.twist = (front ? 1 : -1) * .5 } return }
    if (q.act === 'wind' && (q.brace > 0 || (ARSENAL[q.hand].big && shock < .4 && q.t > q.wind * .45))) return // too worked up to be stopped twice in a row, and a long thing that is already coming round is not stopped by a fist
    q.brace = .55; this.set(q, 'reel', abs(from) < .8 ? 'hitFront' : abs(from) > 2.2 ? 'hitBack' : 'hitSide', (mine ? how === 'gut' ? .42 : .34 : .26) + shock * .3 /* long enough for the next one to find them */, clamp(.4 + shock, 0, 1)); q.low = how === 'gut' && front
  }
  private jar(q: Fighter, k: number, x: number, z: number) { const s = q.shake; s.n++; s.k = k; s.x = x; s.z = z }
  /** Seeing a friend go down takes the fun out of it. */
  private shaken(q: Fighter) { if (!q.foe) return; for (const o of this.folk) if (o !== q && o.role === 'fight' && o.foe === q.foe) { o.nerve -= .28 * (1.3 - o.brave * .5); o.wait += this.rng.range(.3, .9) } }
  /** Off their feet. */
  private floor(q: Fighter, ko: boolean, back: boolean) {
    this.set(q, 'fall', back ? 'fallBack' : 'fallFront', 1.2); if (ko && !q.me) this.to(q, 'out'); q.poise = 0; q.guard = 0; q.ko = ko; q.turn = false; if (q.me) { if (q.hand !== 'fists' && (ko || this.rng.chance(.35))) { const id = q.hand, w = q.wear; this.lose(id); this.lay(id, q.x + .6, q.z + .2, w, this.ammo.in) } this.tell('down', q.x, q.z, 18, 2); return }
    this.shaken(q); if (ko || this.rng.chance(.6)) this.disarm(q); if (ko || this.rng.chance(.35)) this.spill(q); this.tell('down', q.x, q.z, 18, 2)
  }
  private disarm(q: Fighter) { if (q.hand === 'fists') return; const s = this.rng.range(0, TAU); this.lay(q.hand, q.x + sin(s) * .7, q.z + cos(s) * .7, q.wear); q.hand = 'fists'; q.wear = 0; this.noise('fall', q, .4) }
  /** Pocket money. Once per person. */
  private spill(q: Fighter) { if (q.paid || !q.a) return; q.paid = true; const n = this.help.purse?.(q.a) ?? Math.round(this.rng.range(8, 95)) * 1000; if (!n) return; const s = this.rng.range(0, TAU), l = this.lay('money', q.x + sin(s) * .6, q.z + cos(s) * .6); l.n = n }
  private wearOut(f: Fighter, k: number) {
    if (f.hand === 'fists' || f.hand === 'pistol' || !k) return; const was = f.wear, W = ARSENAL[f.hand]; f.wear += k; if (was < .7 && f.wear >= .7 && W.wear > .06) { this.noise('crack', f, .5); if (f.me) this.note(`${W.name} mulai retak.`) }
    if (f.wear < 1) return; if (f.hand === 'sandal') { this.toss(f, true); return } this.noise('snap', f, 1); this.onSnap?.(f, f.hand); if (f.me) { this.note(`${W.name} patah.`); this.lose(f.hand) } else { f.hand = 'fists'; f.wear = 0 }
  }
  /** The sandal leaves the hand, on purpose or not. */
  private toss(f: Fighter, slip = false) {
    const id = f.hand; if (id === 'fists') return; const r = this.rng, a = this.past(f.x, f.z, f.heading + (slip ? r.range(-1.4, 1.4) : r.range(-.05, .05)), 7), v = slip ? 3.5 : 9.5, y = this.place.h(f.x, f.z), l = this.lay(id, f.x + sin(a) * .5, f.z + cos(a) * .5, slip ? .3 : f.wear)
    l.fly = true; l.y = y + 1.35; l.vx = sin(a) * v; l.vz = cos(a) * v; l.vy = slip ? 2.6 : 1.4; l.from = slip ? null : f; if (f.me) this.lose(id); else { f.hand = 'fists'; f.wear = 0 }
  }
  private fly(dt: number) {
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i]; l.t += dt; if (l.t > 240) { this.loose.splice(i, 1); continue } if (!l.fly) continue; const v = hypot(l.vx, l.vz), h = this.place.h(l.x, l.z); l.vy -= 9.8 * dt; O.set(l.x, l.y, l.z); if (v > .1) { D.set(l.vx / v, 0, l.vz / v); if (this.ray(O, D, v * dt + .1) < v * dt + .08) { l.vx *= -.2; l.vz *= -.2; l.from = null } else for (const a of this.people.near(l.x + D.x * .5, l.z + D.z * .5, .5)) if (isChild(a.p.look)) { l.vx = l.vz = 0; l.from = null } /* drops before it gets to a child */ }
      l.x += l.vx * dt; l.z += l.vz * dt; l.y += l.vy * dt; l.a += dt * 14; const f = l.from
      if (f) for (const a of f.me ? this.people.near(l.x, l.z, .6) : f.foe && hypot(f.foe.x - l.x, f.foe.z - l.z) < .5 ? [f.foe] : []) { const q = a instanceof Fighter ? a : isChild(a.p.look) ? null : this.of.get(a) ?? this.enlist(a); if (!q || q.safe || l.y - h > 1.8) continue; const W = ARSENAL[l.id as WeaponId], ux = l.vx / (v || 1), uz = l.vz / (v || 1); l.from = null; l.vx *= -.15; l.vz *= -.15; this.fuss(f, q); this.noise('slap', q, 1); this.hurt(q, W.pain * 1.6, W.shock * 1.5, wrap(atan2(-ux, -uz) - q.heading), ux, uz, f, W.shame * 1.4, 1); if (f.me && q.a) this.crime(q); break }
      if (l.y < h + .03) { l.y = h + .03; l.fly = false; l.from = null; this.noise('fall', l, .25) }
    }
  }
  /** Puts something on the ground: a broom next to a stall, a pipe in an alley. */
  lay(id: Loose['id'], x: number, z: number, wear = 0, n = 0): Loose { const q = this.q; q.x = x; q.z = z; this.place.collide(q, .15); const l: Loose = { id, n, wear, x: q.x, y: this.place.h(q.x, q.z) + .03, z: q.z, a: this.rng.range(0, TAU), vx: 0, vy: 0, vz: 0, fly: false, t: 0, from: null }; this.loose.push(l); if (this.loose.length > 30) this.loose.shift(); return l }
  private dent(f: Fighter, reach: number, arc: number) {
    if (this.help.part) {
      const T = this.help.part(f, reach + RULE.girth, max(arc, .6)); if (!T) return false; const dx = T.x - f.x, dz = T.z - f.z, d = hypot(dx, dz) || .01, p = this.post(f, reach, arc * 2); if (p && hypot(p.x - f.x, p.z - f.z) < d - .15) return false
      O.set(f.x, this.place.h(f.x, f.z) + 1.15 * f.size, f.z); D.set(dx / d, 0, dz / d); if (d > .5 && this.ray(O, D, d) < d - .3) return false // a wall in between
      const W = ARSENAL[f.hand], bare = f.hand === 'fists', k = W.pain * (f.heavy ? 1.7 : 1) * (bare ? .1 : .3) * lerp(.8, 1.2, f.might), hard = clamp(this.power(f, 1).shock); this.dents.set(T.ride.id, min(1, (this.dents.get(T.ride.id) ?? 0) + k)); const how = kindOf(f), B = FEEL[how], go = atan2(dx, dz) + B.aside * .5 * swayOf(f.move); this.noise(bare ? 'tin' : 'clang', T, clamp(.45 + hard * .6), how); f.hold = B.stop * lerp(.8, 1.1, hard); if (f.me) { this.sheet.t = this.t; this.sheet.a = this.sheet.yaw } this.onJolt?.(clamp(B.cam * lerp(.75, 1, hard)), sin(go), cos(go), B.lift); this.stats.landed++; this.onDent?.(T.ride, k, T.x, T.z, f, T); this.wearOut(f, W.wear * 1.5); this.still = min(this.still, 3) /* no brawl: those who look up are smash.ts's */; return true
    }
    const L = this.help.rides?.(f.x, f.z, reach + 3); if (!L) return false; const x = f.x + sin(f.heading) * reach * .85, z = f.z + cos(f.heading) * reach * .85
    for (const r of L) { const s = sin(r.heading), c = cos(r.heading), dx = x - r.x, dz = z - r.z, car = r.kind === 'car'; if (abs(dx * s + dz * c) > (car ? 2.15 : .95) || abs(dx * c - dz * s) > (car ? .9 : .4)) continue; const W = ARSENAL[f.hand], k = W.pain * (f.heavy ? 1.7 : 1) * (f.hand === 'fists' ? .1 : .3) * lerp(.8, 1.2, f.might); this.dents.set(r.id, min(1, (this.dents.get(r.id) ?? 0) + k)); this.onDent?.(r, k, x, z, f, null); this.noise('clang', f, .8); f.hold = .05; this.onJolt?.(.3); this.wearOut(f, W.wear * 1.5); this.still = 0; return true } return false
  }
  private dodge(f: Fighter, mx: number, mz: number) {
    if (f.breath < .1) return; let x = mx, z = mz; if (!x && !z) { x = -sin(f.heading); z = -cos(f.heading) } const left = x * cos(f.heading) - z * sin(f.heading); this.set(f, 'dodge', left >= 0 ? 'dodgeL' : 'dodgeR', .5); f.side = left >= 0 ? 1 : -1; f.px = x * 6.4; f.pz = z * 6.4; f.guard = 0; this.spend(f, .11); this.noise('swish', f, .3)
  }

  /** Something heavy comes down: a hop back, about `far` metres, whatever the arms were doing. */
  leap(f: Fighter, x: number, z: number, far = .55) { if (f.act === 'fall' || f.act === 'lie' || f.act === 'rise' || f.felled) return; this.set(f, 'dodge', x * cos(f.heading) - z * sin(f.heading) >= 0 ? 'dodgeL' : 'dodgeR', .45); f.px = x * far * 7; f.pz = z * far * 7 }

  /* ================= the body, one clock for everybody ================= */
  private set(f: Fighter, act: Act, move: Move, len: number, k = 1) { f.act = act; f.move = move; f.t = f.mt = 0; f.len = len; f.k = k; f.low = false; f.flung = f.drift = f.twist = 0; if (act !== 'wind') f.queue = false }
  private pose(f: Fighter, m: Move, k = 1) { f.k = k; if (f.move !== m) { f.move = m; f.mt = 0 } }
  private step(f: Fighter, dt: number) {
    if (f.hold > 0) { const h = min(dt, f.hold); f.hold -= h; dt -= h; if (dt <= 1e-6) return }
    f.t += dt; f.mt += dt; f.quiet += dt; f.rest = f.guard > 0 ? 0 : f.rest + dt; f.linger -= dt; f.brace -= dt; f.lull -= dt; f.poise = max(0, f.poise - dt * .26); f.breath = min(f.me ? lerp(.6, 1, this.fit.stamina) : 1, f.breath + dt * (f.act === 'free' ? (f.guard > 0 ? .06 : .17) : .05) * (f.me ? lerp(.5, 1.15, this.fit.stamina) : 1))
    if (f.px || f.pz) { this.shift(f, f.px * dt, f.pz * dt); const k = exp(-dt * (f.act === 'fall' ? 4.5 : 7)); f.px *= k; f.pz *= k; if (abs(f.px) + abs(f.pz) < .04) f.px = f.pz = 0 }
    if (f.own && f.role === 'fight' && f.foe && (f.act === 'busy' || f.act === 'reel')) f.heading += clamp(wrap(atan2(f.foe.x - f.x, f.foe.z - f.z) - f.heading), -dt * (f.act === 'busy' ? 7 : 2), dt * (f.act === 'busy' ? 7 : 2))
    switch (f.act) {
      case 'wind': {
        const T = f.aim, top = f.wind * RULE.top; if (this.minor(f)) { this.set(f, 'free', 'guard', 0, .5); f.turn = false; f.wait = .6; if (f.me) this.hush(); return }
        if (f.me && this.heldT > 0 && this.firm) { // still pressed: this is going to be a big one
          if (!f.heavy && this.heldT >= RULE.hold && f.t - dt <= top + 1e-6) { const W = ARSENAL[f.hand]; f.heavy = true; this.set(f, 'wind', this.big(f, f.gap), 0, 1.3); f.wind = this.windOf(f); f.lunge = .8; this.spend(f, W.breath * .7); return }
          if (f.t >= top && f.t - dt <= top + 1e-6 && f.charge < 1) { if (f.heavy) f.charge = min(1, f.charge + dt / RULE.keep); f.t = top; return }
        }
        if (!f.me && T) f.heading += clamp(wrap(atan2(T.x - f.x, T.z - f.z) - f.heading), -dt * 5, dt * 5); if (!f.hissed && f.t > top && f.move !== 'throw') { f.hissed = true; this.noise('swish', f, f.heavy ? 1 : f.move === 'hook' ? .75 : .5, kindOf(f)) } this.close(f, T, dt); if (f.t < f.wind) return; this.contact(f); return }
      case 'hit': if (f.thrown && f.t >= .03) { f.thrown = false; this.set(f, 'reel', 'stagger', .5, .6); return } if (f.t >= f.len) { const W = ARSENAL[f.hand], tired = f.breath < .15 ? 1.3 : 1; f.act = 'rest'; f.t = 0; f.len = (f.heavy ? W.hRest : W.rest * (f.combo === W.combo.length - 1 ? (f.me ? 1.2 : 1.45) : 1)) * (f.missed ? (f.me && !f.heavy ? 1.25 : 1.5) : 1) * tired * (f.me ? 1 : 1.15) } return
      case 'rest': {
        const last = f.heavy || f.combo === ARSENAL[f.hand].combo.length - 1; if (f.me && f.queue && !last && f.t > f.len * .3 && f.breath > .02) { this.begin(f, f.combo + 1, false); return }
        if (f.t < f.len) return; f.combo = last ? 0 : f.combo + 1; f.linger = last ? 0 : .32; f.act = 'free'; f.move = ''; f.mt = f.t = 0; if (f.me && f.queue && last) { f.queue = false; this.begin(f, 0, false) } return }
      case 'dodge': case 'reel': if (f.drift && f.t < f.len) { const u = f.t / f.len, v = (f.drift / f.len) * 1.57 * abs(sin(u * TAU)) * (1.25 - u * .5) * dt; this.shift(f, f.gx * v, f.gz * v) /* two steps, the second one shorter */; if (f.twist) { const e = f.twist * min(1, dt * 9); f.twist -= e; f.heading += e } } if (f.t >= f.len) { f.act = 'free'; f.t = 0 } return
      case 'busy': if (f.move === 'pickUp' && !f.queue && f.t > .42) { f.queue = true; this.grab(f) } if (f.t >= f.len) { const go = f.me && f.queue && f.move === 'draw'; f.act = 'free'; f.t = 0; f.queue = false; if (go) this.begin(f, 0, false) } return
      case 'fall': if (!f.queue && f.t > (f.flung ? .44 : .55)) { f.queue = true; this.noise('fall', f, f.ko ? 1 : .8) } if (f.t >= f.len) { this.set(f, 'lie', 'lie', f.ko ? this.rng.range(RULE.out[0], RULE.out[1]) : f.me ? .5 : this.rng.range(RULE.down[0], RULE.down[1])); f.v = 0; if (f.me && f.ko) this.jail = 0 } return
      case 'lie': if (f.me && f.ko) { if (f.t > 2.4 && !this.jail) { this.jail = 1; const r = this.rng; this.onBeaten?.({ hours: r.int(3, 7), fee: 60000, share: r.range(.15, .3) }) } if (f.t > 7) this.recover(.5) /* no host answered: never leave the player on the ground */ } else if (f.t >= f.len) this.wake(f); return
      case 'rise': if (f.move === 'standUp' && f.t > .2 && f.t < .7) this.shift(f, sin(f.heading) * dt * .55, cos(f.heading) * dt * .55) // over the feet
        if (f.t >= f.len) { f.act = 'free'; f.t = 0; f.move = ''; f.mt = 0 }
    }
  }
  /** The feet bring the blow to the body: a step in, or half a step back to make room. Never more than `lunge` metres, so it is no leap. */
  private close(f: Fighter, T: XZ | null, dt: number) {
    if (!T) { const v = f.heavy ? 1 : .5; this.shift(f, sin(f.heading) * v * dt, cos(f.heading) * v * dt); return } const dx = T.x - f.x, dz = T.z - f.z, d = hypot(dx, dz); if (d < .3 || f.lunge <= 0) return
    const far = (TOUCH[f.hand][f.move as Move] ?? .9) * f.size, near = max(RULE.gap, FEEL[kindOf(f)].stand * f.size || far - .42), miss = d > far ? min(d - (f.me ? near : far), f.lunge) : max(d - near, -.22); if (!miss || (miss < 0 && d >= near)) return; const v = clamp(miss / max(dt, f.wind - f.t), f.me ? -1.4 : -.8, f.me ? max(3.4, f.lunge * 5) : 2.4) * dt; f.lunge -= abs(v); this.shift(f, (dx / d) * v, (dz / d) * v)
  }
  private grab(f: Fighter) {
    const l = this.closest(f, f.me ? 1.7 : 1.2); if (!l || (!f.me && l.id === 'money')) return; this.loose.splice(this.loose.indexOf(l), 1); this.noise('pick', f, .5)
    if (!f.me) { if (l.id !== 'pistol') { f.hand = l.id as WeaponId; f.wear = l.wear } return } if (l.id === 'money') { this.onMoney?.(l.n); this.note(`Dapat Rp ${l.n.toLocaleString('id-ID')}.`) } else this.give(l.id, l.wear, l.n)
  }
  /** After lying there for a while. */
  private wake(f: Fighter) {
    if (f.me) { this.set(f, 'rise', 'getUp', 1.9); return } const foe = f.foe, close = !!foe && !foe.down && hypot(foe.x - f.x, foe.z - f.z) < 6 && this.still < 12
    if (f.lame && !f.ko) { f.act = 'free'; f.t = 0; f.ko = true; this.to(f, 'crawl', this.rng.range(5, 8)); return } // a hurt leg: a few metres on hands and knees, then wait for help
    if (f.ko || f.lame) { f.ko = f.lame = false; f.body = .4; f.nerve = 0; this.rise(f, 'home'); return }
    if (f.nerve > .12 && f.role === 'fight') { this.rise(f, 'fight'); f.wait = this.rng.range(.6, 1.4); return } if (close && this.rng.chance(.6)) { f.act = 'free'; f.t = 0; this.to(f, 'crawl', this.rng.range(3, 5.5)); return } this.rise(f, close ? (this.rng.chance(.5) ? 'plead' : 'run') : 'home')
  }
  private rise(f: Fighter, next: Role) { this.set(f, 'rise', 'getUp', 2.2); this.to(f, next, next === 'run' ? 6 : 14) }

  /* ================= the rest of the street ================= */
  /** Takes somebody out of their day. Null when we are full. */
  private enlist(a: Actor): Fighter | null {
    const old = this.of.get(a); if (old) return old; if (this.folk.length >= RULE.max) return null; const f = (this.spare.pop() ?? new Fighter()).clear(), k = a.p.look, s = abs(k.seed * 7919) % 100; f.a = a; f.p = a.p; f.kid = isChild(k); f.size = k.height; f.x = f.hx = f.cx = a.x; f.z = f.hz = f.cz = a.z; f.heading = f.ha = a.p.heading; f.v = a.v
    f.brave = clamp(a.brave ?? .5); f.might = clamp(.3 + (k.build - .85) * 1.1 + (.5 - abs(k.age - .4)) * .35); f.skill = clamp(.12 + f.brave * .5 + (s / 100) * .3); f.way = s % 2 ? 1 : -1; f.slot = this.rng.range(0, TAU); f.stall = this.help.stall?.(a) ?? null
    { const G = 'kind' in k ? CAST[(k as CastLook).kind].grit : undefined; if (G) { f.might = clamp(f.might + (G.might ?? 0)); f.puff = 1 / (G.breath ?? 1) } }
    if (this.t - (this.beaten.get(a) ?? -999) < 200) { f.brave *= .4; f.body = .8 } // still sore from last time
    this.help.temper?.(a, f)
    const has = f.kid ? null : this.help.pocket?.(a); if (has !== undefined) f.pocket = has; else { if (f.stall) f.pocket = STALL[s % STALL.length]; else if (f.brave > .78 && s < 48) f.pocket = TOUGH[s % TOUGH.length]; else if (s > 90 && f.brave > .4) f.pocket = 'sandal' }
    f.own = a.by === 'combat' || this.people.take(a, 'combat') || (!!this.help.free?.(a) && this.people.take(a, 'combat')); if (f.own) { if (a.p.sit) { a.p.sit = 0; a.p.reset(); this.set(f, 'rise', 'standUp', .85) } a.p.lookYaw = null } { const q = this.q; q.x = f.hx; q.z = f.hz; this.place.collide(q, .27); f.hx = q.x; f.hz = q.z } this.folk.push(f); this.of.set(a, f); return f
  }
  /** Gives them back to their day. */
  private release(f: Fighter) {
    const i = this.folk.indexOf(f), a = f.a!; if (i < 0) return; if (f.role === 'duck') f.p.do('', 1, .3); this.folk[i] = this.folk[this.folk.length - 1]; this.folk.pop(); this.of.delete(a); this.seen.set(a, this.t + 5); for (const g of this.folk) { if (g.foe === f) g.foe = null; if (g.pal === f) g.pal = null } if (this.lock === f) this.lock = null; if (this.me.aim === f) this.me.aim = null
    f.move = ''; if (f.own) { a.v = 0; a.p.lookYaw = null; this.people.give(a) } this.spare.push(f)
  }
  /** The host calls this before it removes somebody. */
  forget(a: Actor) { const f = this.of.get(a); if (f) { f.own = false; this.release(f) } }
  private to(f: Fighter, role: Role, len = 99) { if (f.role === 'duck' && role !== 'duck') f.p.do('', 1, .3); f.role = role; f.then = 'none'; f.left = 0; f.rt = 0; f.rl = len; f.turn = false; f.guard = 0; f.escT = 0; f.jams = 0; if (f.act === 'free') this.pose(f, '') }
  /** Somebody was hit, or is about to be. */
  private fuss(f: Fighter, q: Fighter) {
    this.still = 0; this.spot.x = q.x; this.spot.z = q.z; this.tell('brawl', q.x, q.z, RULE.loud, 3); if (q.me || q.kid) return; q.fx = f.x; q.fz = f.z
    if (q.role === 'fight') { if (q.foe !== f && this.rng.chance(.5)) q.foe = f; return } if (q.act === 'free' || q.role === 'none') { this.decide(q, f, true); this.pals(q, f); this.rally(q, f) }
  }
  /** Friends do not weigh it up, they come. Not against a pistol, though. */
  private pals(q: Fighter, foe: Fighter) {
    const F = this.help.friend; if (!F || !q.a || ARSENAL[foe.hand].fear > .9) return
    for (const a of this.people.near(q.x, q.z, 12)) { if (a === q.a || a === foe.a || isChild(a.p.look) || !F(a, q.a)) continue; const f = this.enlist(a); if (!f?.own || f.safe || f.role === 'fight' || f.role === 'wait') continue; f.foe = foe; f.next = 'fight'; this.to(f, 'wait', this.rng.range(.3, .9)) }
  }
  /** Run, plead, freeze or hit back: it depends on the person, on what they see in your hand, and on who is with them. */
  private decide(q: Fighter, foe: Fighter, struck: boolean) {
    if (!q.own) { this.to(q, 'gawk', 3); return } const r = this.rng, W = ARSENAL[foe.hand]; let pals = 0; for (const o of this.folk) if (o !== q && o.role === 'fight' && o.foe === foe) pals++
    const b = q.brave + r.range(-.1, .1) + (struck ? .08 : 0) + min(.18, pals * .06) + (q.stall ? .25 : 0) + (q.pocket && q.pocket !== 'sandal' ? .1 : 0) - W.fear * (foe.hand === 'pistol' ? .85 : .55) - (q.p.look.age > .85 ? .16 : 0); q.foe = foe; q.fx = foe.x; q.fz = foe.z
    if (b > .52 && pals < RULE.pack) { this.fight(q, foe); return } const d = hypot(foe.x - q.x, foe.z - q.z)
    if (b < .06 || (b < .3 && r.chance(.3))) { this.to(q, 'freeze', r.range(2, 4)); this.say(q, 'freeze') } else if (d < 3.5 && r.chance(foe.hand === 'fists' ? .22 : .42)) this.yield(q); else { this.to(q, 'run', r.range(5, 9)); this.say(q, foe.hand === 'pistol' ? 'gun' : 'run') }
  }
  /** Starts a fight between two people, for scenes and tests. */
  fight(q: Fighter, foe: Fighter) {
    const r = this.rng, W = ARSENAL[foe.hand], fresh = q.role !== 'fight'; if (fresh) { q.nerve = clamp(.42 + q.brave * .72 - W.fear * .22, .15, 1.2) * (this.help.heart?.(q.a!) ?? 1); q.anger = .6 + q.brave * .4; this.say(q, q.stall ? 'vendor' : 'fight') } q.foe = foe; q.slot = atan2(q.x - foe.x, q.z - foe.z); this.to(q, 'fight'); q.wait = r.range(.25, .7); if (fresh) this.pals(q, foe)
    if (q.pocket && q.hand === 'fists') { q.hand = q.pocket; q.pocket = null; q.wear = 0; if (q.act === 'free') this.set(q, 'busy', 'draw', .6); this.noise('draw', q, .5) }
  }
  /** Makes somebody go for the player. False for children and people who cannot come. */
  provoke(a: Actor) { if (isChild(a.p.look)) return false; const f = this.enlist(a); if (!f?.own) return false; this.fight(f, this.me); return true }
  /** Whoever is with them and has the nerve, a moment later. */
  private rally(q: Fighter, foe: Fighter) {
    let n = 0; const r = this.rng; for (const o of this.folk) if (o.role === 'fight' && o.foe === foe) n++
    for (const a of this.people.near(q.x, q.z, 9)) { if (n >= 4 || a === q.a || a === foe.a || isChild(a.p.look) || this.of.has(a) || this.help.peaceful?.(a)) continue; const b = a.brave ?? .5; if (b < .55 || !r.chance(.12 + (b - .55) * 1.1 - ARSENAL[foe.hand].fear * .3)) continue; const f = this.enlist(a); if (!f?.own) continue; f.foe = foe; f.next = 'fight'; this.to(f, 'wait', r.range(.6, 1.9)); n++ }
  }
  /** Hands up. From here on nobody can touch them. */
  private yield(f: Fighter) { this.disarm(f); this.to(f, 'plead', 24); this.say(f, 'plead', true); if (this.rng.chance(.4)) this.spill(f); if (f.act === 'rise') return; f.act = 'free'; this.pose(f, 'giveUp') }
  private crime(q: Fighter) { if (this.t < this.nextCrime) return; this.nextCrime = this.t + .5; this.bus.emit({ t: 'crime', what: 'hit', x: q.x, z: q.z, victim: q.a! }) }
  private tell(kind: Trouble, x: number, z: number, loud: number, every: number) { if (this.t - this.last[kind] < every) return; this.last[kind] = this.t; this.onTrouble?.(kind, x, z, loud) }

  /** A few times per second: who sees what, children to safety, help for the fallen. */
  private scan() {
    const me = this.me, r = this.rng, W = ARSENAL[me.hand], S = this.spot; if (this.seen.size > 200) this.seen.clear()
    // a weapon in the open
    if (me.hand === 'pistol') { if (!this.P.ride) this.gunSeen() } else if (W.fear > .1 && !this.P.ride) {
      const R = 5 + W.fear * 9; let any = false; S.x = me.x; S.z = me.z; for (const a of this.people.near(me.x, me.z, R)) {
        if (this.of.has(a) || (this.seen.get(a) ?? 0) > this.t || this.help.tough?.(a)) continue; const d = hypot(a.x - me.x, a.z - me.z), c = cos(wrap(atan2(me.x - a.x, me.z - a.z) - a.p.heading)); if (c < -.2 && d > 2.5) continue; if (!this.open(a.x, a.z, me.x, me.z, d)) continue; any = true; this.seen.set(a, this.t + r.range(4, 8)); if (isChild(a.p.look)) { this.kid(a); continue }
        if (r.next() > W.fear * 1.25 * (1.15 - d / R)) continue; const f = this.enlist(a); if (!f) continue; f.fx = me.x; f.fz = me.z; if (f.stall) this.decide(f, me, false); else { const b = f.brave + r.range(-.15, .15); this.to(f, b < .35 ? 'run' : b < .5 ? 'freeze' : 'gawk', r.range(3, 7)); if (W.fear > .6) this.say(f, 'blade') } }
      if (any) { this.still = min(this.still, 1); this.tell('armed', me.x, me.z, R, 6) }
    }
    this.spread(); if (this.still < 3 && me.hand !== 'pistol' && this.t - this.last.shot > 20) { // something is going on over there
      this.gawks = 0; for (const f of this.folk) if (f.role === 'gawk') this.gawks++
      for (const a of this.people.near(S.x, S.z, RULE.see)) { if (this.of.has(a) || isChild(a.p.look) || (this.seen.get(a) ?? 0) > this.t || this.help.tough?.(a)) continue; this.seen.set(a, this.t + 7); const d = hypot(a.x - S.x, a.z - S.z), st = this.help.stall?.(a); if (st) { if (hypot(st.x - S.x, st.z - S.z) < 4.5) { const f = this.enlist(a), foe = this.instigator(); if (f && foe) this.decide(f, foe, false) } continue } if (d > 14 || (a.p.sit && d > 3.2) || r.chance(.35)) continue; /* whoever sits watches from there */ const b = a.brave ?? .5, f = this.enlist(a); if (!f) break; f.fx = S.x; f.fz = S.z; if (b < .3) this.to(f, 'run', r.range(3, 6)); else if (this.gawks++ < 8) { this.to(f, 'gawk', r.range(5, 10)); if (r.chance(.4)) this.say(f, 'gawk') } else this.release(f) }
      for (const a of this.people.near(S.x, S.z, RULE.kids)) if (isChild(a.p.look) && !this.of.has(a)) this.kid(a)
    }
    for (const q of this.folk) if (q.act === 'lie' && (q.ko || q.lame) && q.t > RULE.help) this.rescue(q)
  }
  /** In sight of the player's pistol: is it raised, or only carried? */
  private get raised() { return this.me.hand === 'pistol' && (this.me.move === 'aim' || this.me.move === 'aimWalk' || this.me.move === 'fire') }
  /** One after the other they notice it: those close by and facing you at once, others after a while, some not at all. */
  private gunSeen() {
    const me = this.me, r = this.rng, up = this.raised, R = RULE.gun, S = this.spot; let any = false; for (const a of this.people.near(me.x, me.z, R, true)) {
      if ((this.seen.get(a) ?? 0) > this.t || (!up && this.help.tough?.(a))) continue; const old = this.of.get(a); if (old && old.role !== 'home' && !(up && (old.role === 'slip' || old.role === 'gawk' || old.role === 'back') && old.rt > .8)) continue
      const d = hypot(a.x - me.x, a.z - me.z), c = cos(wrap(atan2(me.x - a.x, me.z - a.z) - a.p.heading)); if (c < -.2 && d > 2.5) continue
      if (!r.chance(clamp(1.12 - d / R) * (up ? .8 : .42) * (c > .5 ? 1 : .55) * (a.p.sit ? .6 : 1)) || !this.open(a.x, a.z, me.x, me.z, d)) continue
      this.seen.set(a, this.t + r.range(5, 9)); any = true; if (isChild(a.p.look)) { S.x = me.x; S.z = me.z; this.kid(a); continue } const f = old ?? this.enlist(a); if (!f?.own) continue; f.foe = me; f.fx = me.x; f.fz = me.z; f.gen = 0; f.heard = false; this.to(f, 'see', (old ? .1 : .3) + d * (up ? .025 : .045) + r.range(0, .4))
    }
    if (any) this.tell('armed', me.x, me.z, up ? 20 : 14, 6)
  }
  /** They have taken it in: what now? No two people come to the same answer. */
  private react(f: Fighter) {
    const me = this.me, r = this.rng, d = hypot(f.fx - f.x, f.fz - f.z), b = f.brave + r.range(-.14, .14) - (f.p.look.age > .85 ? .12 : 0), x = r.next(), hot = this.t - this.last.shot < 14, go = (role: Role, len: number, then: Role = 'none', say?: Say) => { this.to(f, role, len); f.then = then; if (say) this.say(f, say) }
    if (f.heard) { // only a bang far away, or people running past
      if (hot && this.t - this.last.shot < 5 && d < 45 || b < .22) go('run', r.range(5, 9), 'none', 'follow'); else if (x < .4) go('gawk', r.range(1.5, 4), x < .2 ? 'slip' : 'none', f.gen ? 'follow' : 'heard'); else if (x < .85) go('slip', r.range(7, 13), 'none', f.gen ? 'follow' : 'heard'); else this.to(f, 'home'); return }
    if (hot) { go('run', r.range(7, 12), 'none', 'shot'); return } if (me.hand !== 'pistol') { go('gawk', r.range(1, 2.5)); return }
    if (this.raised) { const on = cos(wrap(atan2(f.x - me.x, f.z - me.z) - me.heading)) > .82; if (on && d < 6) this.yield(f); else if (on && b < .3) go('freeze', r.range(1, 2.6), 'run', 'freeze'); else if (on || x < .3) go('duck', r.range(.7, 2.4), 'run', 'gun'); else go('run', r.range(6, 11), 'none', 'gun'); return }
    if (f.stall) go('duck', r.range(4, 9), 'gawk', 'shut'); else if (b > .7 && d < 10) go('gawk', r.range(3.5, 7), 'slip', 'scold'); else if (d > 8 && x < .2) go('gawk', r.range(1.6, 3.5), x < .08 ? 'none' : 'slip', 'toy'); else if (b < .16) go('run', r.range(5, 9), 'none', 'gun')
    else if (d < 8) go('back', r.range(.9, 2.4), 'slip', 'low'); else if (x < .4) go('gawk', r.range(1.5, 4.5), 'slip'); else go('slip', r.range(8, 15), 'none', 'slip')
  }
  /** Somebody runs past: those who saw nothing wonder, and some of them run too. It dies out after a few people. */
  private spread() {
    for (let i = 0, n = this.folk.length; i < n; i++) { const f = this.folk[i]; if (f.role !== 'run' || f.gen > 2 || f.left || f.rt < .3 || (this.me.hand !== 'pistol' && this.t - this.last.shot > 20)) continue; f.left = 1
      for (const a of this.people.near(f.x, f.z, 7)) { if (this.of.has(a) || isChild(a.p.look) || (this.seen.get(a) ?? 0) > this.t || !this.rng.chance(.55)) continue; this.seen.set(a, this.t + this.rng.range(5, 9)); const g = this.enlist(a); if (!g?.own) continue; g.foe = null; g.fx = f.x; g.fz = f.z; g.gen = f.gen + 1; g.heard = true; this.to(g, 'see', this.rng.range(.35, 1.1)) } }
  }
  private instigator(): Fighter | null { if (hypot(this.me.x - this.spot.x, this.me.z - this.spot.z) < 6) return this.me; for (const f of this.folk) if (f.role === 'fight') return f; return null }
  private kid(a: Actor) { const f = this.enlist(a); if (f && f.role !== 'kid') { this.to(f, 'kid', 60); f.fx = this.spot.x; f.fz = this.spot.z } }
  /** Someone kneels next to them. If nobody dares, somebody rings the hospital. */
  private rescue(q: Fighter) {
    const danger = hypot(this.me.x - q.x, this.me.z - q.z) < 7 && (this.armed || this.still < 5); if (q.pal || danger || this.still < 4) return; let b: Actor | null = null, d = 26
    for (const a of this.people.near(q.x, q.z, d)) { const f = this.of.get(a), e = hypot(a.x - q.x, a.z - q.z) * (this.help.carer?.(a) ?? 1); if (isChild(a.p.look) || a === q.a || e > d || (f && f.role !== 'gawk' && f.role !== 'home' && f.role !== 'hide' && f.role !== 'cool')) continue; d = e; b = a }
    const f = b && this.enlist(b); if (f?.own && f.act === 'free') { f.pal = q; q.pal = f; this.to(f, 'help', 20); return } if (!q.asked && q.t > RULE.medic) { q.asked = true; this.onMedic?.(q.a!); for (const g of this.folk) if (g.role === 'gawk' || g.role === 'hide') { this.say(g, 'medic', true); break } }
  }

  /** Everybody within earshot of a shot. The streets empty. */
  panic(x: number, z: number, r = RULE.shot) {
    const again = this.t - this.last.shot < 12 && this.t - this.last.shot > .05; this.still = 0; this.spot.x = x; this.spot.z = z; this.tell('shot', x, z, r, 0); let said = 0
    for (const a of this.people.near(x, z, r, true)) {
      if (isChild(a.p.look)) { this.kid(a); continue } const f = this.enlist(a); if (!f || f.safe) continue; f.fx = x; f.fz = z; const d = hypot(a.x - x, a.z - z)
      if (f.role === 'fight' && f.foe?.hand === 'pistol') { f.nerve -= .7; if (f.nerve > 0) continue; if (f.act === 'free') this.quit(f); continue } if ((f.act !== 'free' && f.act !== 'rise') || f.role === 'run') { f.rl = max(f.rl, f.rt + 5); continue } if (f.act === 'free' && d < 5 && this.rng.chance(.35)) { this.yield(f); continue }
      f.gen = 0; f.heard = false; if (f.role === 'duck') { f.then = 'run'; f.rl = max(f.rl, f.rt + this.rng.range(.2, .9)); continue } if (f.role === 'wait' && f.next === 'duck') continue
      if (!again && d > 42) { f.foe = null; f.heard = true; this.to(f, 'see', this.rng.range(.5, 1.6)); continue } // one bang, far off: could be anything
      f.next = 'duck'; this.to(f, 'wait', this.rng.range(.04, .26) + d * .004); if (d < 40 && said++ < 2) this.say(f, 'shot', true)
    }
  }
  /** Away from (x, z), now. They only talk about shots when there was one. */
  flee(a: Actor, x: number, z: number, how: 'run' | 'awas' | 'shot' = this.t - this.last.shot < 12 ? 'shot' : 'run', long = this.rng.range(8, 13)) { if (isChild(a.p.look)) { this.kid(a); return } const f = this.enlist(a); if (!f) { this.people.give(a); return } if (f.safe || !f.own) return; f.fx = x; f.fz = z; f.foe = null; this.to(f, 'run', long); this.say(f, how) }
  /** The sights rest on them. */
  threaten(a: Actor) { if (isChild(a.p.look)) return; const f = this.enlist(a); if (!f || f.safe || !f.own) return; f.foe = this.me; f.fx = this.me.x; f.fz = this.me.z; if (f.role === 'fight' && f.brave > .86 && a.p.look.seed % 5 < 2 && f.nerve > .5) return /* there is always one */; if (f.act !== 'free' || f.role === 'run' || (f.role === 'freeze' && f.then !== 'none')) return; if (f.role === 'plead') { this.yield(f); return } this.to(f, 'freeze', this.rng.range(.22, .7)); f.then = this.rng.chance(.72) ? 'plead' : 'run' } // it takes a moment before the hands go up
  /** A round reached somebody. Chest: down and out. Leg: down, and only crawling away. Arm: drops what they hold and gives up. */
  shot(a: Actor, zone: 'chest' | 'leg' | 'arm', dx: number, dz: number) {
    if (isChild(a.p.look)) return; const q = this.enlist(a); if (!q || q.safe) return; const from = wrap(atan2(-dx, -dz) - q.heading), back = abs(from) < 1.57; q.foe = this.me; q.quiet = 0; q.nerve = 0; q.anger = 0; q.side = from > 0 ? 1 : -1; this.noise('thump', q, .8)
    if (zone === 'arm') { this.disarm(q); this.set(q, 'reel', 'stagger', .8); this.to(q, this.rng.chance(.5) ? 'plead' : 'run', 12); if (q.role === 'plead') this.say(q, 'plead', true) }
    else { q.body = zone === 'chest' ? 0 : min(q.body, .4); q.px += dx * 2; q.pz += dz * 2; q.lame = zone === 'leg'; this.floor(q, zone === 'chest', back); this.to(q, zone === 'chest' ? 'out' : 'hold') } this.crime(q)
  }

  /**
   * A firecracker went off right beside `hit`: down they go, it counts as a beating, and only now do the people around run.
   * petasan.ts decides who was close enough and never calls this when nobody was. Returns how many went down.
   */
  burst(hit: readonly Actor[], x: number, z: number) {
    let n = 0; for (const a of hit) {
      if (isChild(a.p.look)) continue; const q = this.enlist(a); if (!q || q.safe) continue; const dx = a.x - x, dz = a.z - z, d = hypot(dx, dz) || 1; this.fuss(this.me, q); q.body = max(.15, q.body - .18); q.nerve -= .5; q.quiet = 0; q.side = this.rng.chance(.5) ? 1 : -1; q.px += (dx / d) * 2.4; q.pz += (dz / d) * 2.4; this.floor(q, false, cos(wrap(atan2(-dx, -dz) - q.heading)) > 0); this.crime(q); n++ }
    if (n) this.scatter(x, z, RULE.loud, hit); return n
  }
  /** They saw it from close by and take to their heels, the nearest first. Children, uniforms and whoever is in it already stay out of this. */
  private scatter(x: number, z: number, r: number, hit: readonly Actor[]) {
    let said = 0; for (const a of this.people.near(x, z, r)) {
      const d = hypot(a.x - x, a.z - z); if (hit.includes(a) || isChild(a.p.look) || a.by === 'police' || a.by === 'heat' || a.by === 'jatuh' || a.by === 'jack' || (d > 7 && !this.open(a.x, a.z, x, z, d))) continue; const f = this.enlist(a); if (!f?.own || f.safe || f.stall || f.act !== 'free' || f.role === 'fight' || f.role === 'run') continue
      f.foe = null; f.fx = x; f.fz = z; f.next = 'run'; this.to(f, 'wait', this.rng.range(.08, .3) + d * .02); if (said < 3) { said++; this.say(f, 'run', true) } }
  }

  /** Who may step in, and where everybody stands. One at a time, two when there are many. */
  private turns(dt: number) {
    const F = this.folk; for (let i = 0; i < F.length; i++) {
      const f = F[i]; if (f.role !== 'fight' || !f.foe) continue; f.wait -= dt; const foe = f.foe; let lead = true; for (let j = 0; j < i && lead; j++) if (F[j].role === 'fight' && F[j].foe === foe) lead = false; if (!lead) continue
      let n = 0, on = 0, best: Fighter | null = null, b = 1e9; for (let j = i; j < F.length; j++) { const g = F[j]; if (g.role !== 'fight' || g.foe !== foe) continue; n++; const d = hypot(g.x - foe.x, g.z - foe.z); if (d > 3.6) g.slot = atan2(g.x - foe.x, g.z - foe.z); if (g.turn) { on++; if ((g.turnT += dt) > 3.6 && g.act === 'free') { g.turn = false; g.wait = .6; on-- } } else if (g.wait <= 0 && g.act === 'free' && g.breath > .24 && d < b) { b = d; best = g } } foe.crowd = n
      if (best && on < RULE.turns[n >= RULE.many ? 1 : 0] && !foe.safe && foe.lull <= 0) { best.turn = true; best.turnT = 0; best.left = 1 + (this.rng.chance(.25 + best.skill * .5) ? 1 : 0) + (this.rng.chance(best.skill * .3) ? 1 : 0) } if (n < 2) continue
      const gap = min(TAU / n, 2) * .96, k = min(1, dt * 5); for (let j = i; j < F.length; j++) if (F[j].role === 'fight' && F[j].foe === foe) for (let m = j + 1; m < F.length; m++) if (F[m].role === 'fight' && F[m].foe === foe) { const e = wrap(F[j].slot - F[m].slot), o = gap - abs(e); if (o > 0) { const s = (e < 0 ? -1 : 1) * o * .5 * k; F[j].slot += s; F[m].slot -= s } }
    }
  }
  /** Nobody stands inside anybody else. */
  private apart() {
    if (this.drive.own && !this.me.down) this.around(this.me)
    const F = this.folk, me = this.me, own = this.drive.own; for (let i = 0; i < F.length; i++) {
      const f = F[i]; if (!f.own) continue; if (!this.P.ride && !f.down && !me.down) this.part(f, me, f.kid ? 0 : own ? .5 : 1, own ? .5 : 0); if (f.down) continue; if (!f.kid) this.around(f)
      for (let j = i + 1; j < F.length; j++) { const g = F[j]; if (abs(f.x - g.x) > 1 || abs(f.z - g.z) > 1 || g.down || !g.own) continue; const a = f.kid ? 0 : g.kid ? 1 : .5; this.part(f, g, a, f.kid && g.kid ? 0 : 1 - a) }
    }
  }
  /** People who have nothing to do with it are not walked through either. */
  private around(f: Fighter) { if (abs(f.x - this.me.x) + abs(f.z - this.me.z) > 40) return; for (const a of this.people.near(f.x, f.z, RULE.gap)) { if (a.p.sit || this.of.has(a)) continue; const dx = f.x - a.x, dz = f.z - a.z, d = hypot(dx, dz) || .01, o = min(RULE.gap - d, this.dt * (d < .48 ? 3.5 : f.v < 1 ? .27 : 1)); this.shift(f, (dx / d) * o, (dz / d) * o) } }
  private part(f: Fighter, g: Fighter, a: number, b: number) { const dx = f.x - g.x, dz = f.z - g.z, e = dx * dx + dz * dz; if (e >= RULE.gap * RULE.gap) return; const d = sqrt(e) || .01, tight = d < .48 || (f.me || f.role === 'fight') && (g.me || g.role === 'fight'), o = min(RULE.gap - d, this.dt * (tight ? 4.5 : .55)), /* a quick shove makes somebody who just stands there stumble over their own feet */ x = e ? dx / d : 1, z = e ? dz / d : 0; if (a) this.shift(f, x * o * a, z * o * a); if (b) this.shift(g, -x * o * b, -z * o * b) }
  private shift(f: Fighter, dx: number, dz: number) { if (!f.me && !f.own) return; const q = this.q; q.x = f.x + dx; q.z = f.z + dz; this.place.collide(q, .27); let x = q.x - f.x, z = q.z - f.z; const e = hypot(x, z), most = hypot(dx, dz) + this.dt * 2.2; if (e > most) { x *= most / e; z *= most / e } f.x += x; f.z += z } // out of a bench in steps, not in one jump
  private open(ax: number, az: number, bx: number, bz: number, d: number) { if (d < .6) return true; O.set(ax, this.place.h(ax, az) + 1.35, az); D.set((bx - ax) / d, 0, (bz - az) / d); return this.ray(O, D, d) > d - .35 }

  /* ================= what each of them does ================= */
  private think(f: Fighter, dt: number) {
    const r = this.rng, me = this.me; f.rt += dt; const foe = f.foe; if (foe) { f.fx = foe.x; f.fz = foe.z } const d = hypot(f.fx - f.x, f.fz - f.z)
    if (!f.own) { if (f.quiet > 1.5) this.release(f); return } if (f.role !== 'fight' && f.role !== 'plead' && f.role !== 'crawl' && f.role !== 'help') this.pose(f, '')
    switch (f.role) {
      case 'wait': this.look(f, f.fx, f.fz, dt); if (f.rt > f.rl) { if (f.next === 'fight' && foe && !foe.safe) { this.fight(f, foe); this.say(f, 'friend', true) } else if (f.next === 'run') this.to(f, 'run', r.range(7, 12)); else if (f.next === 'duck') { const low = f.brave < .2 && d < 16; this.to(f, 'duck', low ? r.range(1.6, 4) : r.range(.3, .95)); f.then = f.brave > .8 && d > 16 ? 'gawk' : 'run' } else this.to(f, 'home') } return
      case 'see': { f.p.lookYaw = atan2(f.fx - f.x, f.fz - f.z); if (f.rt < .32 && f.v > .3) this.walk(f, f.x + sin(f.heading) * 2, f.z + cos(f.heading) * 2, f.v * .92, dt); else { f.v = toward(f.v, 0, dt * 5); if (f.rt > .32) this.look(f, f.fx, f.fz, dt) } if (f.act === 'free' && f.rt > f.rl) this.react(f); return } // the head first, then the feet stop, then the whole body turns
      case 'back': { const a = atan2(f.fx - f.x, f.fz - f.z); this.walk(f, f.x - sin(a) * 2, f.z - cos(a) * 2, d < 4 ? 1.35 : .95, dt, a); f.p.lookYaw = a; if (f.rt > f.rl) this.to(f, 'slip', r.range(8, 14)); return }
      case 'slip': { this.escape(f, dt); const out = this.me.hand === 'pistol'; this.walk(f, f.x + sin(f.esc) * 4, f.z + cos(f.esc) * 4, lerp(1.75, 2.45, f.might), dt); f.p.lookYaw = (f.rt + f.slot) % 2.6 < .75 ? atan2(f.fx - f.x, f.fz - f.z) : null; if (f.cornered && d < 7 && f.rt > 1) { this.to(f, 'duck', r.range(2, 5)); f.then = 'slip'; return } if ((f.rt > f.rl && d > 13) || d > 42 || f.rt > 26 || (!out && f.rt > 3 && this.t - this.last.shot > 20)) { if (out && d < 30) { this.to(f, 'gawk', r.range(1.5, 3.5)); return } this.to(f, 'home') } return }
      case 'duck': if (!f.left && f.act === 'free') { f.left = 1; f.p.do('crouch', 1, .14) } f.v = toward(f.v, 0, dt * 9); f.p.lookYaw = atan2(f.fx - f.x, f.fz - f.z); if (f.rt > f.rl) { const t = f.then; this.to(f, t === 'none' ? 'home' : t, t === 'run' ? r.range(7, 12) : t === 'gawk' ? r.range(2, 5) : r.range(7, 13)); if (t === 'run') f.foe = null } return
      case 'fight': this.brawl(f, dt); return
      case 'run': { this.pose(f, ''); this.escape(f, dt); if (f.cornered && d > 7) { this.to(f, 'hide', r.range(8, 14)); return } const top = lerp(3.7, 5.3, clamp(f.might * .5 + .5 - f.p.look.age * .4)); this.walk(f, f.x + sin(f.esc) * 4, f.z + cos(f.esc) * 4, top, dt); if ((f.rt > f.rl && d > 9) || d > 70 || f.rt > 24) { const gun = this.t - this.last.shot < 25; if (gun) this.to(f, 'hide', r.range(12, 22)); else if (this.me.hand === 'pistol' && d < 26) this.to(f, 'slip', r.range(5, 9)); else this.to(f, 'gawk', r.range(1.2, 3)) } return } // a look back before they go on
      case 'hide': if (d < 5 && this.still < 3 && f.rt > 1.5) { this.to(f, 'run', r.range(4, 7)); return } f.v = toward(f.v, 0, dt * 6); this.look(f, f.fx, f.fz, dt); if (f.rt > f.rl && this.still > 9) this.to(f, 'home'); else if (f.rt > 60) this.to(f, 'home'); return
      case 'plead': { this.pose(f, 'giveUp'); this.look(f, f.fx, f.fz, dt); const gone = d > 9 || (this.peace > 0 && f.rt > 1.2) || (foe?.me && f.rt > 6 && !this.armed && this.still > 4); if (gone || f.rt > f.rl) { if (d < 9 && this.peace > 0) this.say(f, 'thanks', true); this.beaten.set(f.a!, this.t); this.to(f, gone ? 'home' : 'run', 6) } return }
      case 'freeze': this.look(f, f.fx, f.fz, dt); f.v = toward(f.v, 0, dt * 7); if (f.rt > f.rl && f.then === 'plead') { this.yield(f); return } if (f.rt > f.rl) this.to(f, f.then === 'run' || f.next === 'run' || (d < 5 && this.still < 3) ? 'run' : 'home', r.range(4, 7)); return
      case 'gawk': if (d < (f.left ? 5.4 : 4)) { f.left = 1; this.walk(f, f.x * 2 - f.fx, f.z * 2 - f.fz, d < 2.5 ? 2 : 1.5, dt); f.p.lookYaw = atan2(f.fx - f.x, f.fz - f.z) } else { f.left = 0; this.look(f, f.fx, f.fz, dt); f.v = toward(f.v, 0, dt * 7) } if (f.rt > f.rl && f.then === 'slip') { this.to(f, 'slip', r.range(8, 14)); if (r.chance(.4)) this.say(f, 'slip'); return } if (f.rt > f.rl && (this.still > 3 || f.rt > 22)) this.to(f, 'home'); return
      case 'crawl': { this.pose(f, 'crawl'); this.escape(f, dt); this.walk(f, f.x + sin(f.esc) * 3, f.z + cos(f.esc) * 3, .42, dt); if (f.rt > f.rl || (d > 7 && !f.lame)) { this.beaten.set(f.a!, this.t); if (f.lame) { this.set(f, 'lie', 'lie', r.range(RULE.out[0], RULE.out[1])); this.to(f, 'hold'); f.v = 0 } else this.rise(f, d < 4 ? 'plead' : 'run') } return }
      case 'cool': this.look(f, f.fx, f.fz, dt); f.v = toward(f.v, 0, dt * 6); if (f.rt > f.rl) this.to(f, 'home'); return
      case 'help': { const q = f.pal; if (!q || q.act !== 'lie' || f.rt > f.rl) { if (q && q.pal === f) q.pal = null; f.pal = null; this.to(f, 'home'); return } const e = hypot(q.x - f.x, q.z - f.z); if (e > .95) { this.walk(f, q.x, q.z, e > 3 ? 2.6 : 1.3, dt); return } f.v = 0; this.look(f, q.x, q.z, dt); if (f.move !== 'pickUp') { this.pose(f, 'pickUp', .8); this.say(f, 'help', true) } if (f.mt > 1.5) { q.ko = q.lame = false; q.pal = null; q.body = .45; q.foe = null; q.fx = f.x; q.fz = f.z; this.beaten.set(q.a!, this.t); this.rise(q, 'home'); this.say(q, 'grateful', true); f.pal = null; this.to(f, 'cool', 2); f.fx = q.x; f.fz = q.z } return }
      case 'kid': this.shelter(f, dt); return
      case 'out': case 'hold': // back on their feet after all
      case 'none': this.to(f, 'home'); return
      case 'home': this.home(f, hypot(me.x - f.x, me.z - f.z), dt)
    }
  }
  /** Circles, steps in, hits, steps back. */
  private brawl(f: Fighter, dt: number) {
    const foe = f.foe, r = this.rng; if (!foe || (!foe.me && foe.role !== 'fight') || foe.ko) { this.calm(f); return } if (f.nerve <= 0) { this.quit(f); return }
    const dx = foe.x - f.x, dz = foe.z - f.z, d = hypot(dx, dz) || .01, W = ARSENAL[f.hand], V = ARSENAL[foe.hand], reach = W.reach * f.size, bear = atan2(dx, dz), idle = foe.rest > (this.peace > 0 ? .4 : 1.4)
    // tempers cool: when you walk off, when your hands are empty and open, when you are on the ground
    f.anger -= dt * (.02 + (idle && foe.me && this.peace > 0 ? .5 : idle ? .07 - V.fear * .05 : 0) + (d > 5 ? .12 : 0) + (d > 10 ? .35 : 0) + (foe.me && foe.rest > 1.6 && hypot(foe.vx, foe.vz) > 2.8 ? .13 : 0) /* running is an answer too */ + (foe.down ? .16 : 0) + (f.stall && hypot(foe.x - f.stall.x, foe.z - f.stall.z) > 6 ? .5 : 0)) * (f.a!.p.look.seed % 7 ? 1 : .35); if (f.anger < .22 && f.quiet > .8) { this.calm(f); return } if (f.rt > 50) { this.calm(f); return } if (foe.me && this.P.ride) { this.calm(f); return }
    this.pose(f, d < 5 ? 'guard' : '', f.guard > 0 ? 1 : .5)
    // something useful on the way
    if (f.hand === 'fists' && f.brave > .5 && !f.turn && d > 1.8 && V.fear > .1 && !this.help.peaceful?.(f.a!)) { const l = this.closest(f, 4); if (l && l.id !== 'money' && l.id !== 'pistol' && hypot(l.x - foe.x, l.z - foe.z) > 1.4) { if (hypot(l.x - f.x, l.z - f.z) < .8) this.set(f, 'busy', 'pickUp', .95); else this.walk(f, l.x, l.z, 3, dt); return } }
    // sees it coming, or not
    if (foe.act === 'wind' && foe.blow !== f.saw && d < V.reach + 1) { f.saw = foe.blow; const u = r.next(); f.react = u < .12 + f.skill * .46 ? 1 : u < .15 + f.skill * .66 && f.breath > .3 ? 2 : 0; f.reactT = lerp(.26, .09, f.skill) * r.range(.8, 1.2) }
    if (f.react && (f.reactT -= dt) <= 0) { if (f.react === 2) { const s = f.way; this.dodge(f, cos(bear) * s * .8 - sin(bear) * .6, -sin(bear) * s * .8 - cos(bear) * .6); f.react = 0; return } f.react = 0; f.cover = r.range(.3, .55) }
    if (f.cover > 0) { f.cover -= dt; f.guard += dt } else f.guard = 0
    if (foe.safe) { this.ring(f, foe, 2.3, bear, dt); return }
    if (!f.turn) { this.ring(f, foe, (V.reach > 1.2 ? 2.75 : 2.25) + (f.way > 0 ? .25 : 0), bear, dt); return }
    if (d - RULE.girth > reach * .95 + .12) { this.walk(f, foe.x - sin(bear) * reach * .8, foe.z - cos(bear) * reach * .8, d > 4 ? 4.4 : 2.4, dt, d < 4 ? bear : NaN); return }
    this.look(f, foe.x, foe.z, dt); f.v = toward(f.v, 0, dt * 9); if (f.guard || abs(wrap(bear - f.heading)) > .5) return
    if (f.left-- > 0) { const big = r.chance(.16) && f.combo === 0; this.begin(f, f.combo, big); if (big) f.left = 0 } else { f.turn = false; f.combo = 0; foe.lull = r.range(.35, .8) + min(3, foe.crowd - 1) * RULE.air; f.wait = lerp(1.25, .4, clamp(f.anger * .5 + f.skill * .5)) * r.range(.7, 1.4) }
  }
  /** Keep to your own side of the circle, a little further out than an arm. */
  private ring(f: Fighter, foe: Fighter, R: number, bear: number, dt: number) {
    f.slot += f.way * .16 * dt; const x = foe.x + sin(f.slot) * R, z = foe.z + cos(f.slot) * R, e = hypot(x - f.x, z - f.z), d = hypot(foe.x - f.x, foe.z - f.z)
    if (e > .3) { let tx = x, tz = z; if (d < R + 1.6 && abs(wrap(f.slot - bear - PI)) > .5) { const s = bear + PI + clamp(wrap(f.slot - bear - PI), -.7, .7); tx = foe.x + sin(s) * max(d, R); tz = foe.z + cos(s) * max(d, R) } this.walk(f, tx, tz, d > 5 ? 4.4 : min(2.1, .5 + e * 2), dt, d < 5 ? bear : NaN) } else { this.look(f, foe.x, foe.z, dt); f.v = toward(f.v, 0, dt * 7) }
    if (f.jams > 4) this.calm(f)
  }
  private calm(f: Fighter) { this.say(f, 'cool'); if (f.hand !== 'fists') { f.pocket = f.hand; f.hand = 'fists'; if (f.act === 'free') this.set(f, 'busy', 'holster', .55) } this.to(f, 'cool', this.rng.range(1.2, 2.6)); f.fx = f.foe?.x ?? f.fx; f.fz = f.foe?.z ?? f.fz; f.foe = null }
  /** No courage left. */
  private quit(f: Fighter) { this.shaken(f); const foe = f.foe, d = foe ? hypot(foe.x - f.x, foe.z - f.z) : 9; this.beaten.set(f.a!, this.t); if (d < 3.2 && this.rng.chance(.3 + (foe ? ARSENAL[foe.hand].fear * .4 : 0) + f.p.look.age * .2)) this.yield(f); else { if (this.rng.chance(.5)) this.disarm(f); this.to(f, 'run', this.rng.range(5, 8)); this.say(f, foe?.hand === 'sandal' ? 'shame' : 'run') } }
  private busy(a: Actor) { const q = this.of.get(a); return !!q && q.role !== 'gawk' && q.role !== 'hide' && q.role !== 'home' && q.role !== 'run' && q.role !== 'cool' }
  /** A child: to the nearest adult who has nothing to do with it, on the side away from the trouble. */
  private shelter(f: Fighter, dt: number) {
    f.fx = this.spot.x; f.fz = this.spot.z; const calm = this.still > 8; if (f.rt > f.rl || (calm && f.rt > 3)) { this.to(f, 'home'); return } let g = f.adult
    if ((f.escT -= dt) <= 0) { f.escT = .5; if (!g || this.busy(g)) { g = null; let b = 1e9; for (const a of this.people.near(f.x, f.z, 24)) { if (isChild(a.p.look) || this.busy(a)) continue; const d = hypot(a.x - f.x, a.z - f.z), e = hypot(a.x - f.fx, a.z - f.fz); if (e < 5) continue; const s = d - e * .5 - (this.help.friend?.(a, f.a!) ? 14 : 0); if (s < b) { b = s; g = a } } f.adult = g } this.aside(f) }
    const d = hypot(f.x - f.fx, f.z - f.fz); if (!g) { if (d < 26) this.walk(f, f.x + sin(f.esc) * 4, f.z + cos(f.esc) * 4, 3.9, dt); else { f.v = toward(f.v, 0, dt * 6); this.look(f, f.fx, f.fz, dt) } return }
    const a = atan2(g.x - f.fx, g.z - f.fz), x = g.x + sin(a) * .85, z = g.z + cos(a) * .85, e = hypot(x - f.x, z - f.z); if (e > (f.v > .2 ? .45 : .8) && !((f.jams > 0 || f.v < .2) && hypot(g.x - f.x, g.z - f.z) < 1.25)) this.walk(f, x, z, e > 2 ? 3.9 : 1.8, dt); else { f.v = toward(f.v, 0, dt * 7); this.look(f, f.fx, f.fz, dt) }
  }

  /* ================= getting about ================= */
  private look(f: Fighter, x: number, z: number, dt: number) { const a = atan2(x - f.x, z - f.z); f.heading += clamp(wrap(a - f.heading), -dt * 6, dt * 6); f.p.lookYaw = a }
  /** Away from the trouble, along whatever is open. */
  private escape(f: Fighter, dt: number) { if ((f.escT -= dt) > 0) return; f.escT = this.rng.range(.45, .7); this.aside(f) }
  private aside(f: Fighter) {
    const away = atan2(f.x - f.fx, f.z - f.fz), y = this.place.h(f.x, f.z) + .9; let b = -1e9, w = away; for (let i = 0; i < 8; i++) { const a = away + (i / 8) * TAU; O.set(f.x, y, f.z); D.set(sin(a), 0, cos(a)); let c = this.ray(O, D, 9); for (let r = .5; r < 1.3 && r < c; r += .4) { const q = this.q, X = q.x = f.x + D.x * r, Z = q.z = f.z + D.z * r; this.place.collide(q, .27); if (abs(q.x - X) + abs(q.z - Z) > .12) { c = r; break } } /* tables and benches are lower than the feeler */ if (f.jams > 0 && c > .5) { const q = this.q; q.x = f.x; q.z = f.z; for (let i = 0; i < 8; i++) { q.x += D.x * .08; q.z += D.z * .08; this.place.collide(q, .27) } if ((q.x - f.x) * D.x + (q.z - f.z) * D.z < .4) c = .5 } /* a gap between two of them pushes from both sides and looks free: try it in real steps */ const s = cos(a - away) * 1.6 + (c / 9) * 2 + cos(a - f.heading) * .5 + this.rng.next() * .2 - (c < 1.2 ? 3 : 0); if (s > b) { b = s; w = a } } f.esc = w; f.cornered = cos(w - away) < -.2
  }
  /** One step towards a point: round corners and past each other. `face`: keep looking that way while stepping. */
  private walk(f: Fighter, tx: number, tz: number, want: number, dt: number, face = NaN) {
    let dx = tx - f.x, dz = tz - f.z; const L = hypot(dx, dz) || 1; dx /= L; dz /= L
    for (const o of this.folk) { if (o === f) continue; const ex = f.x - o.x, ez = f.z - o.z; if (abs(ex) > 1.15 || abs(ez) > 1.15) continue; const e = ex * ex + ez * ez; if (e < 1.3 && e > 1e-5) { const s = sqrt(e), k = ((1.14 - s) * 1.4) / s; dx += ex * k; dz += ez * k } }
    if (abs(f.x - this.me.x) + abs(f.z - this.me.z) < 40) for (const a of this.people.near(f.x, f.z, 1.1)) { if (this.of.has(a)) continue; const ex = f.x - a.x, ez = f.z - a.z, s = hypot(ex, ez) || .01, k = ((1.14 - s) * 1.6) / s; dx += ex * k + ez * k * .4 * f.way; dz += ez * k - ex * k * .4 * f.way }
    let w = atan2(dx, dz); if (f.sideT > 0) { f.sideT -= dt; w += f.way * 1.25 } f.v = toward(f.v, want, dt * (want > f.v ? 6 : 9)); let h = w, v = f.v; if (Number.isNaN(face)) { const e = wrap(w - f.heading), turn = lerp(10, 5.5, clamp(f.v / 6)) * dt; f.heading += clamp(e, -turn, turn); f.p.lookYaw = null; h = f.heading; v *= clamp(cos(e) + .15, .12, 1) } else { f.heading += clamp(wrap(face - f.heading), -dt * 7, dt * 7); f.p.lookYaw = face }
    this.shift(f, sin(h) * v * dt, cos(h) * v * dt); if (this.t - f.ct > .55) { const T = this.t - f.ct, got = hypot(f.x - f.cx, f.z - f.cz); if (T < 1.2 && want > .8 && got < want * T * .22 && L > .5) { f.way = f.way > 0 ? -1 : 1; f.sideT = .45 + this.rng.next() * .5; f.jams++; if (f.role === 'run' || f.role === 'crawl') { f.sideT = 0; f.escT = 0 } } else if (got > want * T * .6) f.jams = max(0, f.jams - .5); f.cx = f.x; f.cz = f.z; f.ct = this.t }
    const T = f.trail, j = f.n * 2; if (f.role !== 'home' && (!f.n || hypot(f.x - T[j - 2], f.z - T[j - 1]) > 2.4)) { if (f.n >= CRUMBS) { for (let i = 1; i < CRUMBS / 2; i++) { T[i * 2] = T[i * 4]; T[i * 2 + 1] = T[i * 4 + 1] } f.n = CRUMBS / 2 } T[f.n * 2] = f.x; T[f.n * 2 + 1] = f.z; f.n++ }
  }
  /** Back the way they came, so whoever steered them finds them where they were. */
  private home(f: Fighter, far: number, dt: number) {
    this.pose(f, ''); if (f.rt > 45 || far > 60) { if (far > 34) { f.x = f.hx; f.z = f.hz; f.heading = f.ha; f.p.reset() } this.put(f); this.release(f); return }
    const last = !f.n, x = last ? f.hx : f.trail[f.n * 2 - 2], z = last ? f.hz : f.trail[f.n * 2 - 1], e = hypot(x - f.x, z - f.z); if (e < (last ? .5 : 1.3) || f.jams > (e < 2.5 ? 1 : 3)) { f.jams = 0; if (last) { this.put(f); this.release(f); return } f.n--; return } this.walk(f, x, z, f.body < .6 ? .95 : 1.45, dt)
  }
  private put(f: Fighter) { const a = f.a!; if (f.own) { a.x = f.x; a.z = f.z; a.p.heading = f.heading } }

  /** Up again, in the hospital or on the spot: everybody else goes back to their day. */
  recover(body = .7) {
    for (let i = this.folk.length - 1; i >= 0; i--) { const f = this.folk[i]; if (f.own) { f.x = f.hx; f.z = f.hz; f.heading = f.ha; f.p.reset(); this.put(f) } this.release(f) } const me = this.me; this.set(me, 'rise', 'getUp', 1.9); me.ko = false; me.body = body; me.breath = .6; me.poise = me.guard = me.hold = me.px = me.pz = me.vx = me.vz = me.v = 0; me.quiet = 99; this.still = 99; this.lock = null; this.aiming = false; this.seen.clear(); this.jail = 0
  }
  /** As if nothing ever happened: for loading a saved game, or the next round in the test ring. Bag and rounds are emptied too. */
  reset() {
    for (let i = this.folk.length - 1; i >= 0; i--) { const f = this.folk[i]; f.act = 'free'; this.release(f) } const me = this.me; me.clear(); me.v = 0; this.bag.length = this.loose.length = 0; this.ammo.in = this.ammo.spare = 0; this.lock = null; this.aiming = this.drive.own = this.told = this.firm = false; this.still = 99; this.heldT = this.jail = this.sorry = this.peace = this.scanT = this.effort = 0
    this.seen.clear(); this.beaten = new WeakMap(); this.dents.clear(); for (const k of Object.keys(this.last) as Trouble[]) this.last[k] = -99
  }
  /** What was called out last: nobody repeats it in the next breath. */ private lately: string[] = []
  private say(f: Fighter, how: Say, must = false) { if (f.kid || !f.a || f.mute > this.t || (!must && this.sayT > this.t) || hypot(f.x - this.me.x, f.z - this.me.z) > 45) return; f.mute = this.t + this.rng.range(3, 6); this.sayT = this.t + .6; const all: readonly string[] = LINES[how], left = all.filter(q => !this.lately.includes(q)), own = ucap(f.p.look, how === 'plead' && f.foe && f.foe.hand !== 'fists' ? 'todong' : how), L = own ?? this.rng.pick(left.length ? left : all), to = how === 'help' || how === 'grateful' ? f.pal : f.foe; this.lately.push(L); if (this.lately.length > 5) this.lately.shift(); this.bus.emit({ t: 'shout', text: to?.p?.look.female ? L.replace(/\bMas\b/g, 'Mbak') : L, who: f.a }) }
  private note(text: string) { this.bus.emit({ t: 'note', text }) }
  noise(n: Noise, at: XZ, k: number, how?: Kind) { this.onNoise?.(n, at.x, at.z, k, how, at instanceof Fighter ? at : undefined) }
}

/** The actions a key table has to know; `Keys` from keys.ts fits as it is. */
export type KeyTable = { held(a: 'strike' | 'guard'): boolean; pressed(a: 'strike' | 'dodge' | 'next' | 'away' | 'pick' | 'reload'): boolean }
/** Mouse and keys, trackpad too: F strikes, C or Z guards. Only for a player on foot; the host calls `clear` at the end of the frame. */
export class Pad implements FightInput {
  strike = false; struck = false; guard = false; next = false; away = false; pick = false; reload = false; dodge = false; mx = 0; mz = 0; yaw = 0; on = true
  /** False while a click is only there to catch the mouse. */ caught: () => boolean = () => true
  /** el: the picture. Leave it out when a key table does the listening, and call `read` every frame. */
  constructor(el?: HTMLElement) {
    if (!el) return
    const down = (e: KeyboardEvent) => { if (e.repeat || !this.on || e.metaKey || e.ctrlKey || e.altKey) return; switch (e.code) { case 'KeyF': this.strike = this.struck = true; break; case 'KeyC': case 'KeyZ': this.guard = true; break; case 'KeyQ': this.next = true; break; case 'KeyX': this.away = true; break; case 'KeyG': this.pick = true; break; case 'KeyR': this.reload = true; break; case 'Space': this.dodge = true } }
    addEventListener('keydown', down); addEventListener('keyup', e => { if (e.code === 'KeyF') this.strike = false; if (e.code === 'KeyC' || e.code === 'KeyZ') this.guard = false; if (e.code.startsWith('Meta')) this.drop() }); addEventListener('blur', () => this.drop())
    // mouse events, not pointer events: a second button only shows up here while the first one is down
    el.addEventListener('mousedown', e => { if (!this.on || !this.caught()) return; if (e.button === 0) this.strike = this.struck = true; if (e.button === 2) this.guard = true }); addEventListener('mouseup', e => { if (e.button === 0) this.strike = false; if (e.button === 2) this.guard = false }); el.addEventListener('contextmenu', e => e.preventDefault())
  }
  /** Takes this frame's presses from a key table. */
  read(k: KeyTable) { const on = this.on; this.strike = on && k.held('strike'); this.struck = on && k.pressed('strike'); this.guard = on && k.held('guard'); this.dodge = on && k.pressed('dodge'); this.next = on && k.pressed('next'); this.away = on && k.pressed('away'); this.pick = on && k.pressed('pick'); this.reload = on && k.pressed('reload') }
  /** f, s: forward and right, -1..1. camYaw: Rig.yaw, the direction from the player to the camera. */
  move(f: number, s: number, camYaw: number) { this.yaw = camYaw + PI; const L = hypot(f, s) || 1, a = sin(this.yaw), c = cos(this.yaw); this.mx = (a * f - c * s) / L; this.mz = (c * f + a * s) / L }
  clear() { this.struck = this.next = this.away = this.pick = this.reload = this.dodge = false }
  /** Lets go of everything. */
  drop() { this.strike = this.guard = false; this.clear() }
}

/** Camera help for a fight on foot. From behind the player's back you see neither the arm that is raised against you nor where a blow lands. So when the view is bad it swings round, once and calmly, to a side where the opponent stands beside that back, no wall is behind the camera and nobody stands in the picture. A good view is left alone, and the mouse always wins.
 *  Call it every frame before Rig.follow. */
export class Vantage {
  /** 0..1, for distance and side of the camera */ tense = 0
  private yaw = NaN; private still = 9; private goal = NaN; private v = 0; private t = 0; private near: Actor[] = []; private tilt = .25
  constructor(private c: Combat, private place: Place, private ray: Ray) {}
  update(dt: number, rig: { yaw: number; pitch: number }, on: boolean) {
    const c = this.c, me = c.me; this.still = abs(wrap(rig.yaw - this.yaw)) > 3e-4 ? 0 : this.still + dt; let T: XZ | null = null, b = 9
    for (const f of c.folk) { if (f.role !== 'fight' || f.foe !== me || f.down) continue; const d = hypot(f.x - me.x, f.z - me.z); if (d > 5.5) continue; const s = d - (f.act === 'wind' ? 1.6 : f.turn ? .9 : 0); if (s < b) { b = s; T = f } }
    if (!T && me.act === 'wind') T = c.lock; this.tense = lerp(this.tense, on && (T || c.drive.own) ? 1 : 0, 1 - exp(-dt * 4))
    if (!on || !T || this.still < .7) { this.goal = NaN; this.v = 0; this.yaw = rig.yaw; return }
    if ((this.t -= dt) <= 0) {
      this.t = .2; this.near = c.people.near(me.x, me.z, 4.6); const now = this.cost(rig.yaw, T), g = !(abs(wrap(this.goal - rig.yaw)) > .12) ? 9 : this.cost(this.goal, T) + abs(wrap(this.goal - rig.yaw)) * .2; if (now < .3) this.goal = NaN; else if (g > .8) { let low = now - .2, w = NaN; for (let i = 0; i < 16; i++) { const y = (i / 16) * TAU, s = this.cost(y, T) + abs(wrap(y - rig.yaw)) * .2; if (s < low) { low = s; w = y } } this.goal = w }
      this.cost(Number.isNaN(this.goal) ? rig.yaw : this.goal, T) }
    // a soft spring, so the view neither jerks off nor stops dead
    const e = Number.isNaN(this.goal) ? 0 : wrap(this.goal - rig.yaw), n = Math.ceil(dt / .02); for (let i = 0; i < n; i++) { const h = dt / n; this.v = clamp(this.v + (e ? e * 14 - this.v * 7.4 : -this.v * 7.4) * h, -2.1, 2.1); rig.yaw += this.v * h } if (rig.pitch < this.tilt || this.tilt < .1) rig.pitch = lerp(rig.pitch, this.tilt, 1 - exp(-dt * (this.tilt < .1 ? 4 : 1.4))); this.yaw = rig.yaw
  }
  /** 0 is a perfect view of T from direction y (from the player to the camera). */
  private cost(y: number, T: XZ) {
    const me = this.c.me, dx = T.x - me.x, dz = T.z - me.z, d = hypot(dx, dz), q = wrap(atan2(dx, dz) - y - PI), h = this.place.h(me.x, me.z) + 1.6, rx = cos(y), rz = -sin(y); O.set(me.x, h, me.z); D.set(rx, 0, rz); const side = clamp(this.ray(O, D, .8) - .3, 0, .5); const feel = (p: number) => { let m = 4.2; D.set(sin(y) * cos(p), sin(p), cos(y) * cos(p)); for (let i = -1; i < 2; i += 2) { const o = side + i * .2; O.set(me.x + rx * o, h, me.z + rz * o); m = min(m, this.ray(O, D, 4.2)) } return m }; let room = feel(.25); this.tilt = .25; if (room < 3) { const m = feel(.02); if (m > room + .6) { room = m; this.tilt = .04 } } /* under the washing */ const R = max(.4, room - .3) // the same feelers as Rig.follow
    // where he appears in the picture, and how much of him the player's own back leaves over; the camera sits `side` to the right
    const at = atan2(-d * sin(q) - side, max(.1, R + d * cos(q))), gap = abs(at + atan2(side, R)), need = .42 / R; let s = (cos(q) > 0 && gap < need ? (1 - gap / need) * 1.1 : 0) + max(0, abs(at) - .5) * 4 + (4.2 - room) * .16 + max(0, 2.4 - room) * 1.1
    for (let i = -1; i < 2; i++) { const u = this.tilt, o = side - i * .28, l = hypot(o, R); O.set(me.x + rx * i * .28, h - .15, me.z + rz * i * .28); D.set(rx * o + sin(y) * cos(u) * R, sin(u) * R + .15, rz * o + cos(y) * cos(u) * R).normalize(); if (this.ray(O, D, l) < l - .15) s += i ? .45 : .9 } // a shirt or a corner right in front of the player, or of one shoulder
    for (const a of this.near) { if (this.c.has(a)?.down) continue; const ex = a.x - me.x, ez = a.z - me.z, e = ex * sin(y) + ez * cos(y); if (e > .35 && e < R + .3 && abs(ex * rx + ez * rz - (side * e) / R) < .45) s += .8 } /* between the lens and the player */ return s
  }
}
