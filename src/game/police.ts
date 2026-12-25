import * as THREE from 'three'
import { Car, Shell, carModel, helmetGeo, motorGeo, vmat } from '../vehicles'
import type { Model } from '../vehicles'
import { KULIT } from '../dinas-bodi'
import { Person } from '../people'
import { Actor as Cast, CastLook, underHelmet } from '../cast'
import { casting } from './casting'
import type { Look } from '../people'
import { SITES } from '../layout'
import { Rng, clamp, lerp, smooth, v3 } from '../util'
import type { V3 } from '../util'
import type { Traffic } from '../traffic'
import { cabinOf, openCabin } from './cabin'
import type { Cabin } from './cabin'
import type { Bill } from './heat'
import type { Bump, Rides, Solid } from './rides'
import type { Actor, Bus, Drivers, Event, Now, People, Place, Ride, Spot, XZ } from './types'
import { Held } from './weapons'
import { hematGambar } from '../engine/hemat'
import { Streets, Things, Track, Trail, Wheel, corridor, loc, sight, sizeOf, straight, wayOut, wrap } from './chase'
import type { Edge, Loc, Size, Turn } from './chase'

/* ------------------------------------------------------------------ *
 *  POLICE: the REKSA KOTA, the town's own keepers of order. Grey      *
 *  shirts, slate stripe, a whistle over a mountain ridge. Always on   *
 *  duty, never quite on time: the neighbours are there first.         *
 *  Level 1 they look, 2 they come on foot, 3 a car and scooters, 4    *
 *  road blocks. They see with their own eyes only, they get stuck,    *
 *  they lose you, and they never ram and never shoot first.           *
 * ------------------------------------------------------------------ */
/** The part of heat.ts we use. `spot` and `report` may be missing. */
export type Law = { readonly level: 0 | 1 | 2 | 3 | 4; cool: number; readonly held: 'warga' | 'polisi' | null; bill: Bill; reset(): void
  /** one of ours sees the player right now */ spot?(): void
  /** we saw or heard it ourselves: raise the level to n */ report?(n: 1 | 2 | 3 | 4, x: number, z: number): void }
/** What the host can add. All of it is optional. */
export type Help = {
  /** true when nothing solid stands between two points at eye height, null when you cannot tell cheaply */ clear?(ax: number, az: number, bx: number, bz: number): boolean | null
  /** 0 dark, 1 lit */ light?(x: number, z: number): number
  /** vehicles of the townspeople */ drivers?: Drivers
  /** 0 no pistol in the player's hand, 1 in the hand, 2 fired a moment ago */ armed?(): 0 | 1 | 2
  /** a round hit the player: points out of 100, and where it came from */ hurt?(n: number, from: XZ): void
  /** one of ours fired: for flash and bang */ shot?(from: V3, to: V3): void
  /** true when only a low fence is in the way: walk straight at it, game/vault.ts takes them over */ over?(a: Actor, x: number, z: number): boolean; /** somebody drives with a siren on, see sirene.ts: a patrol waits until it is past */ sirene?(): { x: number; z: number; a: number } | null
  /** like new again, for a car that goes back to the yard */ mend?(r: Ride): void
  /** the step in front of their own door */ post?: Spot
  /** car models that are already loaded */ models?: Record<string, Model>
  /** round for the pair on foot; left out: round the square */ beat?: XZ[]
}

export const LINES = {
  look: ['Permisi, Mas. Nunggu siapa?', 'Kami cuma lewat. Ini yang ketiga kali.', 'Santai, Mas. Cuma lihat.', 'Bagus motornya. Punya siapa?', 'Dari tadi di sini terus, Mas?'],
  stop: ['Reksa Kota! Berhenti di tempat!', 'Mas, berhenti! Saya baru makan!', 'Jangan lari, laporannya jadi panjang!', 'Berhenti! Tolong!', 'Capek, Mas! Sini aja!'],
  loud: ['Yang di depan, menepi. Yang lain, maaf ya.', 'Menepi, Mas. Ini mobil dinas, nggak boleh lecet.', 'Tolong berhenti. Sein kiri dulu.', 'Mas, sudahlah. Bensin kami dijatah.', 'Kiri, Mas. Kiri. Kiri yang satunya.'],
  lost: ['Tadi belok mana?', 'Cek gang sebelah.', 'Hilang, Ndan. Eh, bentar.', 'Bu, lihat orang lari?', 'Pelan-pelan. Pasti masih di sini.'],
  quit: ['Dicatat: pelaku cepat.', 'Balik ke pos. Kopinya keburu dingin.', 'Besok lagi. Hari ini cukup.', 'Yang penting sudah dikejar.'],
  tired: ['Bentar. Napas dulu.', 'Duluan aja, Ndan. Saya nyusul.'],
  get: ['Tangan di atas. Dua-duanya.', 'Sudah, Mas. Kita semua capek.', 'Nah. Dari tadi kek.'],
  held: ['Ikut ke pos sebentar, Mas.', 'Tanda tangan di sini. Di sini. Sama di sini.', 'Surat-suratnya ada? Nggak ada. Oke.', 'Naik depan apa belakang, Mas?', 'Yang ngerekam, kirim ke saya ya.'],
  gun: ['Taruh pistolnya! Pelan!', 'Senjata! Semua tiarap!', 'Taruh, Mas! Jangan aneh-aneh!'],
  warn: ['Itu peringatan! Taruh!'],
  block: ['Jalan ditutup, Mas. Muter lewat sana.', 'Putar balik! Putar balik!', 'Bukan hajatan, Mas. Ini penutupan.'],
  give: ['Nah, gitu kan enak.', 'Terima kasih kerja samanya.'],
  ours: ['Itu kendaraan dinas! Bensinnya patungan!', 'Mas! Itu ada nomor inventarisnya!'],
}
type Say = keyof typeof LINES
const NUISANCE = ['Heh! Mobil orang itu!', 'Mas! Tangannya dijaga!', 'Lho, kok dirusak? Sini dulu!'], DUTY = ['Heh! Itu depan pos, Mas!', 'Lho! Berani-beraninya di sini!', 'Mas. Mas! Saya lagi makan ini.'], AGAIN = ['Masih juga? Sudah dibilangi, lho.', 'Saya hitung ya, Mas. Satu.', 'Mobilnya salah apa, Mas?', 'Lho, malah diterusin.']

/** The knobs. Metres, seconds, metres per second. */
export const TUNE = {
  /** how far they make somebody out */ day: 52, night: 28, rain: .75, /** share of it when you sit among others, or have changed vehicles */ sit: .3, other: .5,
  /** top speed by level, for a car; scooters a little less */ top: [6.2, 6.2, 10.5, 13, 15.5], bike: .94,
  /** seconds after a level begins until help sets off */ foot: 4.5, scooters: { 3: [2, 9], 4: [6] } as Record<number, number[]>, cars: { 3: [5], 4: [3] } as Record<number, number[]>, blocks: [3, 7, 12],
  /** distance they keep while you are moving */ gap: { car: 8.5, bike: 5.5 }, /** seconds they need to notice that you stopped or turned */ slow: .45,
  /** how much a search close by keeps the heat up */ sniff: .6,
  /** seconds of holding on until it is over, and of paperwork on the spot */ hold: 4.2, /** seconds with your hands up before they believe it */ yield: .8,
  /** a round: points out of 100, seconds between two, best chance to hit */ shot: 15, every: 1.5, hit: .5,
}
const { sin, cos, atan2, hypot, min, max, abs, PI } = Math, TAU = PI * 2, FAR = 6000
const toward = (x: number, to: number, step: number) => (x < to ? min(to, x + step) : max(to, x - step)), dark = (h: number) => (h > 12 ? smooth(17.5, 18.9, h) : 1 - smooth(4.9, 5.9, h))
const BASE = '#dcdbd1', SLATE = '#3d535e', CREAM = '#f5efdd', AMBER = '#ffae3a'

/* ================= uniforms and paint ================= */
/** The same few people, so that adding one costs next to nothing. Children and old people are not among them. */
const CREW: Look[] = [0, 1, 2, 3, 4, 5].map(i => casting.officer(i))
type Pen = CanvasRenderingContext2D
/** Our own sign: a whistle over the ridge that you see from every street here. */
function emblem(c: Pen, x: number, y: number, r: number) {
  c.save(); c.translate(x, y); c.scale(r / 50, r / 50); c.fillStyle = SLATE; c.beginPath(); c.arc(0, 0, 50, 0, TAU); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.arc(0, 0, 43, 0, TAU); c.fill()
  c.fillStyle = '#5f8f7a'; c.beginPath(); c.moveTo(-41, 14); c.lineTo(-24, -4); c.lineTo(-14, 5); c.lineTo(4, -13); c.lineTo(19, 3); c.lineTo(28, -4); c.lineTo(41, 13); c.arc(0, 0, 43, .31, PI - .31); c.fill()
  c.fillStyle = SLATE; c.beginPath(); c.arc(-9, 14, 15, 0, TAU); c.fill(); c.fillRect(-9, -1, 38, 11); c.fillStyle = CREAM; c.beginPath(); c.arc(-9, 14, 5.5, 0, TAU); c.fill(); c.fillStyle = SLATE; c.fillRect(2, -8, 6, 8); c.strokeStyle = AMBER; c.lineWidth = 4; c.lineCap = 'round'; for (const a of [-.55, 0, .55]) { c.beginPath(); c.moveTo(5 + sin(a) * 12, -11 - cos(a) * 7); c.lineTo(5 + sin(a) * 23, -11 - cos(a) * 17); c.stroke() } c.restore()
}
const canvas = (w: number, h: number, f: (c: Pen) => void) => { const e = document.createElement('canvas'); e.width = w; e.height = h; f(e.getContext('2d')!); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return hematGambar(t) }
/** Paint for a whole car, laid out as in PAINT_UV: left, right, top, then front and back side by side. */
const livery = () => canvas(1024, 1024, c => {
  c.fillStyle = BASE; c.fillRect(0, 0, 1024, 1024)
  for (const y of [768, 512]) { c.fillStyle = SLATE; c.fillRect(0, y + 142, 1024, 46); c.fillStyle = AMBER; c.fillRect(0, y + 192, 1024, 7); c.fillStyle = CREAM; c.font = '900 40px "Trebuchet MS",Verdana,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('REKSA KOTA', 512, y + 166); emblem(c, y === 768 ? 336 : 688, y + 164, 31) }
  c.fillStyle = SLATE; c.fillRect(0, 150, 1024, 26); emblem(c, 512, 384, 60)
})
/** The ones that stand parked at the station wear the same paint, see region/dinas.ts. */
let coat: THREE.Texture | null = null; const paintOf = () => (coat ??= livery()); KULIT['reksa-mobil'] = paintOf
const kit = () => {
  const X = v3(1, 0, 0), Y = v3(0, 1, 0), C = (s: string) => new THREE.Color(s), solid = (f: (b: Shell, box: (x: number, y: number, z: number, w: number, h: number, d: number, c: string) => void) => void) => { const b = new Shell(); f(b, (x, y, z, w, h, d, c) => { b.part(25); b.block(v3(x, y, z), X, Y, w, h, d, 'trim', C(c)) }); return b.build(1, 1, 1).trim!.geo() }
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .1 }), glow = (c: string) => [new THREE.MeshStandardMaterial({ color: c, roughness: .25, emissive: c, emissiveIntensity: .12 }), new THREE.MeshStandardMaterial({ color: c, roughness: .25, emissive: c, emissiveIntensity: 3.4 })]
  const box = new THREE.BoxGeometry(.36, .27, .34), sign = canvas(128, 96, c => { c.fillStyle = BASE; c.fillRect(0, 0, 128, 96); c.fillStyle = SLATE; c.fillRect(0, 62, 128, 16); emblem(c, 64, 44, 34) })
  return {
    livery: paintOf(), plain, amber: glow(AMBER), white: glow('#f4f7ff'), box, sign: new THREE.MeshStandardMaterial({ map: sign, roughness: .55 }), helmet: helmetGeo(BASE), bike: motorGeo('capung', BASE, false),
    /** lamps, two per vehicle, baked in vehicle space */ bar: (H: number) => ({ foot: solid((_, b) => { b(0, H + .035, .05, .98, .05, .2, '#25282b'); b(0, H + .095, .05, .16, .09, .16, '#25282b') }), left: new THREE.BoxGeometry(.38, .09, .16).translate(.28, H + .1, .05), right: new THREE.BoxGeometry(.38, .09, .16).translate(-.28, H + .1, .05) }),
    pole: { foot: solid((_, b) => { b(0, .84, -.74, .1, .05, .3, '#25282b'); b(.21, 1.14, -.84, .025, .62, .025, '#25282b'); b(-.21, 1.14, -.84, .025, .62, .025, '#25282b') }), left: new THREE.BoxGeometry(.08, .1, .08).translate(.21, 1.49, -.84), right: new THREE.BoxGeometry(.08, .1, .08).translate(-.21, 1.49, -.84) },
    trestle: solid((b, box) => { for (let i = 0; i < 6; i++) box(-.75 + i * .3, .86, 0, .3, .2, .04, i % 2 ? SLATE : CREAM); for (let i = 0; i < 6; i++) box(-.75 + i * .3, .5, 0, .3, .12, .035, i % 2 ? CREAM : SLATE); for (const x of [-.66, .66]) for (const z of [-1, 1]) { b.part(30); b.tube(v3(x, .95, 0), v3(x, .01, z * .3), .022, .022, 'trim', C('#6b5a45'), 5) } for (const x of [-.6, .6]) box(x, 1.02, 0, .09, .11, .07, AMBER) }),
  }
}
let K: ReturnType<typeof kit> | null = null
/** Lamps, box and paint of the scooters, for dinas-motor.ts. */
export const perlengkapan = () => (K ??= kit())

/* ================= who and what ================= */
type Job = 'stored' | 'taken' | 'cruise' | 'watch' | 'hunt' | 'cut' | 'seek' | 'hem' | 'guard' | 'home'
type Way = '' | 'line' | 'trail' | 'street' | 'round'
/** One of our vehicles and whoever belongs in it. They exist once and wait far outside the town. */
class Unit {
  ride!: Ride; size!: Size; rider!: Person; track = new Track(); near = new Things(); from = loc(); goal = loc(); job: Job = 'stored'; way: Way = ''
  t = 0; plan = 0; thingT = 0; eyeT = 0; sees = false; saw = -99; want = 0; freeT = 0; hid = 0; idle = 0; skip = 0; nerve = 1; slot = 0; bad = -1; badT = 0; /** people inside */ crew = 0; seats = 1; swap = 0; back = 0; /** seconds spent waiting for a siren */ sabar = 0; block: Block | null = null; home: Spot; cabin: Cabin | null = null; shown = -1
  lumps: Solid[] = []; lamps: THREE.Mesh[] = []; dress: THREE.Group | null = null; siren = false; voice: Actor
  constructor(public car: boolean, public id: number, public wheel: Wheel) { this.home = { x: FAR + id * 30, z: FAR, a: 0 }; this.voice = { p: { g: new THREE.Object3D(), sit: 1, look: CREW[id % 6] } as unknown as Person, x: 0, z: 0, v: 0, by: 'police', brave: 1 } }
  get out() { return this.job !== 'stored' }
  get hunts() { return this.job === 'hunt' || this.job === 'cut' || this.job === 'seek' || this.job === 'hem' }
}
type Role = 'beat' | 'watch' | 'chase' | 'seek' | 'aim' | 'back' | 'guard' | 'leave'
type Arm = '' | 'grab' | 'aim' | 'point' | 'puff'
class Officer {
  a!: Actor; u: Unit | null = null; role: Role = 'chase'; t = 0; sees = false; saw = -99; eyeT = 0; crumb = 0; wind = 30; top = 5.5; slot = 0; gx = 0; gz = 0; hunt = 0; side = 1; sideT = 0; px = 0; pz = 0; pt = 0; jams = 0; pose: Arm = ''; last: Arm = ''; w = 0; quiet = 0; aimT = 0; shots = 0; pair = 0; seat = 0; /** the fight module has them */ lent = false; hid = 0; /** lost their hold: seconds until they are back in stride */ slip = 0; gun: Held | null = null; /** until then they keep an eye on whoever takes cars apart */ fuss = 0; /** came out of the post, and goes back in there: gx, gz */ home = false; /** how long a parked car has been in the way */ shut = 0; /** next corner on the way, when the straight line is no use */ wx = 0; wz = 0; way = false; wayT = 0
}
type Block = { x: number; z: number; a: number; u: Unit; bars: Bar[]; t: number }
type Bar = { on: boolean; up: boolean; x: number; y: number; z: number; a: number; r: number; vx: number; vy: number; vz: number; vr: number; b: Block | null; hid: number }

const Q: XZ = { x: 0, z: 0 }, S0 = { x: 0, z: 0, a: 0 }, L0 = loc(), L1 = loc(), L2 = loc(), A3 = v3(), B3 = v3(), D3 = v3(), T0 = new Track(), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E4 = new THREE.Euler(), ONE = v3(1, 1, 1), NOBODY = { x: 0, z: 0, heading: 0, speed: 0, ride: null } as unknown as Now['player']

export class Police {
  /** 0..1, how firmly they have you; at 1 it is over */ grip = 0
  /** 0..1, how much hands hold you back: the host multiplies the wanted speed by 1 - drag */ drag = 0
  /** true while you are being arrested: the host takes the controls away until the 'caught' event */ held = false
  /** hands up */ yielded = false
  /** for the display: '' nobody after you, 'look' they are watching, 'seen' they have you in sight, 'search' they lost you */ alert: '' | 'look' | 'seen' | 'search' = ''
  units: Unit[] = []; officers: Officer[] = []; readonly streets: Streets
  /** For checks: rounds fired, and times somebody was placed or taken away in plain sight (stays 0). */ stats = { shots: 0, hits: 0, seen: 0, longest: 0, caught: 0 }
  private t = 0; private P = NOBODY; private level = 0; private since = [0, 0, 0, 0, 0]; private rain = 0; private hour = 12; private night = 0; private range = 50; private trail = new Trail(); private known = 0
  private seenT = -99; private kx = 0; private kz = 0; private ka = 0; private kv = 0; private kride: Ride | null = null; private still = 0; private smoothV = 0; private cool = 0; private grace = 0; private crimes = 0; private loot: Ride | null = null
  private rosterT = 0; private cutT = 0; private turn = 0; private heldT = 0; private yieldT = 0; private upT = 0; private sayT = 0; private used: string[] = []; private spare: Officer[] = []; private blocks: Block[] = []; private bars: Bar[] = []; private pile: THREE.InstancedMesh | null = null; private bumps: Bump[] = []; private pool: Bump[] = []
  private ring: XZ[]; private beatS = 0; private beatOn = false; private shotT = 0; private wet = 0; /** seconds that a call still holds */ private lead = 0; private queue: (() => void)[] = []; private made = -1; private toneT = 0; private tipT = 0; private tug = 0; private tone: { o: OscillatorNode; g: GainNode; p: StereoPannerNode; w: OscillatorNode; wg: GainNode } | null = null; private whistle = 0

  constructor(private scene: THREE.Object3D, private place: Place, net: Traffic['net'], private rides: Rides, private people: People, private bus: Bus, private law: Law, private rng: Rng, private help: Help = {}) {
    this.streets = new Streets(net, place); K ??= kit(); const square = SITES.find(s => s.id === 'square'); this.ring = help.beat ?? (square ? this.round(square.p) : [])
    for (let i = 0; i < 8; i++) this.units.push(this.build(i < 5, i)); for (let i = 0; i < 6; i++) this.bars.push({ on: false, up: true, x: 0, y: 0, z: 0, a: 0, r: 0, vx: 0, vy: 0, vz: 0, vr: 0, b: null, hid: 0 })
    { const c = this.units[0].ride.car!, k = openCabin(c, { look: CREW[0], passengers: [CREW[3]] }); k.close() } // builds what the cabins share while the town is loading
    const m = (this.pile = new THREE.InstancedMesh(K.trestle, K.plain, 6)); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.dynamic = true; scene.add(m); bus.on(e => this.on(e))
  }
  /** The pavement round an open place, just inside the roads that enclose it: a point every two metres, past poles, trees and parked scooters. */
  private round(p: readonly (readonly [number, number])[]) {
    let cx = 0, cz = 0; for (const q of p) { cx += q[0] / p.length; cz += q[1] / p.length } const E: XZ[] = [], o: XZ[] = [], P = this.place
    for (let i = 0; i < 360; i++) { const a = (i / 360) * TAU; for (let r = 6; r < 140; r += .4) { const x = cx + sin(a) * r, z = cz + cos(a) * r; if (P.road(x, z).d < .5) { const q = E[E.length - 1]; if (!q || hypot(q.x - x, q.z - z) > 1.9) { if (q && hypot(q.x - x, q.z - z) < 14) for (let k = 1, n = Math.floor(hypot(q.x - x, q.z - z) / 2); k < n; k++) E.push({ x: lerp(q.x, x, k / n), z: lerp(q.z, z, k / n) }); E.push({ x, z }) } break } } }
    const W = 13, n = E.length; if (n < 12) return o; const cost = new Float32Array(n * W).fill(1e9), from = new Int8Array(n * W), at = (i: number, k: number, out: XZ) => { const e = E[i], d = hypot(cx - e.x, cz - e.z) || 1; out.x = e.x + ((cx - e.x) / d) * (k - 3) * .45; out.z = e.z + ((cz - e.z) / d) * (k - 3) * .45; return out }, A = { x: 0, z: 0 }, B = { x: 0, z: 0 }, free = (q: XZ) => { Q.x = q.x; Q.z = q.z; return !P.collide(Q, .34) && P.road(q.x, q.z).d > -1 }
    for (let i = 0; i < n; i++) for (let k = 0; k < W; k++) { if (!free(at(i, k, B))) continue; if (!i) { cost[k] = abs(k - 6); continue } let b = 40 + min(...cost.subarray((i - 1) * W, i * W)), f = 4; for (let j = max(0, k - 3); j <= min(W - 1, k + 3); j++) { const c = cost[(i - 1) * W + j] + abs(j - k) * .6 + abs(k - 6) * (k < 3 ? .5 : .08); if (c < b && corridor(P, at(i - 1, j, A).x, A.z, B.x, B.z, .3)) { b = c; f = j } } cost[i * W + k] = b; from[i * W + k] = f }
    let k = 0; for (let j = 1; j < W; j++) if (cost[(n - 1) * W + j] < cost[(n - 1) * W + k]) k = j; for (let i = n - 1; i >= 0; i--) { const c = cost[i * W + k] < 1e8; if (c) { at(i, k, A); o.push({ x: A.x, z: A.z }) } k = from[i * W + k] } return o.reverse()
  }
  private build(car: boolean, id: number): Unit {
    const u = new Unit(car, id, new Wheel(this.place)), k = K!, h = u.home; let r: Ride; const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o }
    if (car) {
      const c = new Car(MODEL ??= { ...(this.help.models?.reborn ?? carModel('reborn')), id: 'reksa-mobil', skin: undefined /* its own paint, below */ }, '#ffffff'), paint = (c.g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial, b = (BAR ??= k.bar(c.m.spec.H)); paint.map = k.livery; u.lamps = [mesh(b.left, k.amber[0]), mesh(b.right, k.white[0])]; c.g.add(mesh(b.foot, k.plain), ...u.lamps); c.heading = 0; c.g.position.set(h.x, 0, h.z); this.scene.add(c.g); r = this.rides.addCar(c, { name: 'Mobil Reksa', owner: 'player', hard: 1 }); u.seats = 2; u.rider = new Cast(CREW[id % 6])
    } else {
      const g = new THREE.Group(); g.add(new THREE.Mesh(k.bike, vmat.bike)); r = this.rides.adopt({ id: 70000 + id, kind: 'scooter', name: 'Motor Reksa', g, x: h.x, z: h.z, heading: 0, speed: 0, lean: 0, owner: 'player', hard: 1, on: true, driver: null }); u.lamps = [mesh(k.pole.left, k.amber[0]), mesh(k.pole.right, k.white[0])]
      const d = (u.dress = new THREE.Group()), box = mesh(k.box, k.sign); box.position.set(0, .99, -.8); d.add(mesh(k.pole.foot, k.plain), box, ...u.lamps); this.scene.add(d); const p = (u.rider = new Cast(underHelmet(CREW[id % 6] as CastLook))), hat = new THREE.Mesh(k.helmet, vmat.trim); hat.position.set(0, .088, .006); hat.scale.setScalar(p.look.head === 'hijab' ? 1.15 : 1.1); p.bones[4]?.add(hat); this.scene.add(p.g)
    }
    u.ride = r; u.size = sizeOf(r); u.nerve = .93 + (id % 3) * .05; this.rides.mount(r, u.rider, false); r.owner = 'someone'; u.crew = u.seats; const inner = this.rides as unknown as { of?: Map<Ride, { lumps: Solid[] }> }; u.lumps = inner.of?.get(r)?.lumps ?? []; this.show(u, false); return u
  }
  /** Stored vehicles are not in the picture at all, wherever the camera looks. */
  /** Vehicles waiting out of town, not in the scene: for drawing them once while the town is loading. */
  away() { return this.units.map(u => u.ride.g).filter(g => !g.parent) }
  private show(u: Unit, on: boolean) { const g = u.ride.g; if (on) { g.visible = true; if (!g.parent) this.scene.add(g) } else g.removeFromParent(); if (u.dress) { if (on) this.scene.add(u.dress); else u.dress.removeFromParent() } }

  /* ================= for the host ================= */
  /** Is this one of ours? */
  owns(r: Ride) { return this.units.some(u => u.ride === r) }
  /** Somebody else takes this vehicle: whoever is in it gets out. Happens by itself when the player sits on it. */
  release(r: Ride) { const u = this.units.find(q => q.ride === r); if (u?.out && u.ride.driver === u.rider) this.alight(u, 9) }
  /** Lets go of an officer, for the fight module. We take them back once they are free again. */
  /** A policeman who was thrown off is on their feet again: from here on they are an officer on foot. */
  stood(p: Person) { const u = this.units.find(q => q.rider === p); if (!u) return false; if (u.out && !u.ride.driver) this.standUp(u); else p.g.visible = false; return true }
  lose(a: Actor) { const o = this.officers.find(q => q.a === a); if (!o) return false; o.lent = true; o.pose = ''; this.people.give(a); return true }
  /** Everybody near the player who is after them. */
  each(f: (x: number, z: number, vehicle: boolean, sees: boolean) => void) { for (const u of this.units) if (u.hunts || u.job === 'guard') f(u.ride.x, u.ride.z, true, u.sees); for (const o of this.officers) if (o.role !== 'beat' && o.role !== 'leave' && o.role !== 'guard') f(o.a.x, o.a.z, false, o.sees) }
  /** Barriers that stand in the way, as circles. */
  solids(x: number, z: number, r: number, into: Solid[]) { for (const b of this.bars) if (b.on && b.up && abs(b.x - x) < r + 1 && abs(b.z - z) < r + 1) for (const o of [-.65, 0, .65]) into.push({ x: b.x + cos(b.a) * o, z: b.z - sin(b.a) * o, r: .14 }); return into }
  /** Can the player give up right now? */
  get canYield() { return !this.held && !this.yielded && this.level > 1 && this.closest() < 60 }
  /** Call every frame with the state of the key: held down for a moment, the hands go up. Returns 0..1 for a ring on the screen. */
  giveUp(down: boolean, dt: number) { if (this.yielded || this.held) return 1; this.yieldT = down && this.canYield ? this.yieldT + dt : 0; if (this.yieldT >= TUNE.yield) { this.yieldT = 0; this.yielded = true; this.upT = 0; this.kx = this.P.x; this.kz = this.P.z; this.see() } return this.yieldT / TUNE.yield }
  /** From combat.onTrouble: loud = metres it carries. */
  trouble(kind: 'brawl' | 'armed' | 'shot' | 'down', x: number, z: number, loud: number) {
    if (kind === 'shot') this.shotT = 9; let near = false; for (const o of this.officers) if (hypot(o.a.x - x, o.a.z - z) < loud) near = true; for (const u of this.units) if (u.out && hypot(u.ride.x - x, u.ride.z - z) < loud) near = true; if (near || kind === 'shot') this.law.report?.(kind === 'shot' ? (near ? 4 : 3) : kind === 'armed' ? 3 : 2, x, z)
  }
  /** Somebody takes other people's vehicles apart. An officer who sees it says so first, and comes after them at level one when it goes on: never more than that. True when it was seen. */
  nuisance(x: number, z: number) {
    if (this.held || this.yielded) return false; const e = { x, z }, o = this.officers.find(q => !q.lent && this.witness(q.a.x, q.a.z, q.a.p.heading, e)), u = o ? null : this.units.find(q => q.out && q.ride.driver && this.witness(q.ride.x, q.ride.z, q.ride.heading, e)); if (!o && !u) { const D = this.help.post; if (D && this.level < 2 && this.t > this.postT && hypot(D.x - x, D.z - z) < 26) { this.postT = this.t + 60; this.outT = this.t + 1.1 } /* right in front of their own door */ return false }
    const again = this.t - this.fussT < 45; if (this.level < 2) { if (this.t > this.nagT) { this.nagT = this.t + (again ? 4.5 : 1.2); this.bus.emit({ t: 'shout', text: this.rng.pick(again ? AGAIN : NUISANCE), who: o?.a ?? u!.voice }) } for (const q of this.officers) if ((q.role === 'beat' || q.home) && hypot(q.a.x - x, q.a.z - z) < 34) { q.fuss = this.t + (again ? 10 : 8); q.jams = 0 } } // the round can wait: they stop, look, and come over
    if (again && this.level <= 1) { this.see(); this.law.report?.(1, x, z) } this.fussT = this.told = this.t; return true
  }
  private fussT = -99; private nagT = -99; private told = -99; private postT = 0; private outT = 0
  /** Whoever is on duty inside comes out to see, says so, and goes in again when it is over. */
  private comeOut() { const D = this.help.post!, o = this.join(this.other(), { ...D }, 'leave', null), t = this.t; this.outT = 0; o.home = true; o.gx = D.x; o.gz = D.z; o.fuss = t + 9; this.fussT = this.told = t; this.nagT = t + 2; this.bus.emit({ t: 'shout', text: this.rng.pick(DUTY), who: o.a }) }
  /** They have said what there was to say about the car, and nothing more happened: on with the round, and it may cool off. */
  private get done() { const e = this.t - this.told; return this.level === 1 && e > 10 && e < 70 }
  /** Somebody rang them up: the level goes to n, and until the first of them is there the neighbours keep pointing. */
  call(n: 1 | 2 | 3 | 4) { const P = this.P; if (!P || this.held) return; this.law.report?.(n, P.x, P.z); this.lead = n > 1 ? 16 : 0 }
  /** Everybody goes back where they came from at once. For loading, and when the player wakes up somewhere else. */
  reset() { for (const u of this.units) if (u.out) this.store(u, true); while (this.officers.length) this.drop(this.officers[0]); for (const b of this.bars) b.on = false; this.queue.length = this.blocks.length = 0; this.free(); this.beatOn = false; this.trail.n = this.known = 0; this.grace = 4; this.lead = 0 }
  private free() { this.held = this.yielded = false; this.grip = this.drag = this.heldT = this.yieldT = 0; this.alert = ''; this.seenT = -99 }

  /* ================= what happened ================= */
  private on(e: Event) {
    if (e.t === 'caught') { if (e.by === 'warga') this.stand(); return } if (e.t !== 'crime') return; this.told = -99; if (e.what !== 'hit' && e.ride !== this.loot) { this.crimes++; this.loot = e.ride ?? null }
    for (const o of this.officers) if (!o.lent && this.witness(o.a.x, o.a.z, o.a.p.heading, e)) { o.quiet = 0; this.see(); this.law.report?.(e.what === 'hit' ? 1 : 2, e.x, e.z); return } for (const u of this.units) if (u.out && u.ride.driver && this.witness(u.ride.x, u.ride.z, u.ride.heading, e)) { this.see(); this.law.report?.(e.what === 'hit' ? 1 : 2, e.x, e.z); return }
  }
  private witness(x: number, z: number, a: number, e: XZ) { const dx = e.x - x, dz = e.z - z, d = hypot(dx, dz); return d < min(30, this.range) && (d < 4 || (dx * sin(a) + dz * cos(a)) / d > .1) && this.clear(x, z, e.x, e.z) }
  private see() { const P = this.P; this.seenT = this.t; this.kx = P.x; this.kz = P.z; this.ka = P.heading + (P.speed < -.5 ? PI : 0); this.kv = abs(P.speed); this.kride = P.ride; this.known = this.trail.n }
  /** The neighbours tell us where you went. That is a place, not a pair of eyes. */
  private tip() { const t = this.seenT; this.see(); this.seenT = t < 0 ? this.t - 3 : max(t, this.t - 3); this.tipT = 3.5 + this.night * 5 }
  /** Somebody has the player in sight, or did a moment ago. */
  private get fresh() { return this.t - this.seenT < .9 }
  private clear(ax: number, az: number, bx: number, bz: number) { return this.help.clear?.(ax, az, bx, bz) ?? sight(this.place, ax, az, bx, bz) }
  /** Can the player, or the camera behind them, not see this place? Only then somebody may be put there or taken away. */
  private hidden(x: number, z: number, big: boolean) {
    const P = this.P, d = hypot(x - P.x, z - P.z); if (d > 270) return true; if (d < 26) return false; const c = Person.eye, nx = (z - P.z) / d, nz = -(x - P.x) / d; if (this.clear(P.x, P.z, x, z) || (c && hypot(c.x - P.x, c.z - P.z) < 14 && this.clear(c.x, c.z, x, z))) return false
    return !big || (!this.clear(P.x, P.z, x + nx * 2.4, z + nz * 2.4) && !this.clear(P.x, P.z, x - nx * 2.4, z - nz * 2.4))
  }
  private closest() { const P = this.P; let d = 1e9; for (const u of this.units) if (u.hunts) d = min(d, hypot(u.ride.x - P.x, u.ride.z - P.z)); for (const o of this.officers) if (o.role !== 'leave') d = min(d, hypot(o.a.x - P.x, o.a.z - P.z)); return d }
  private say(a: Actor, how: Say, must = false) {
    const P = this.P; if ((!must && this.sayT > this.t) || hypot(a.x - P.x, a.z - P.z) > 45) return; const L = LINES[how]; let s = this.rng.pick(L); for (let i = 0; i < 5 && this.used.includes(s); i++) s = this.rng.pick(L); if (!must && this.used.slice(-3).includes(s)) return; this.used.push(s); if (this.used.length > 12) this.used.shift(); this.sayT = this.t + 3.4 + this.rng.next() * 3; this.bus.emit({ t: 'shout', text: s, who: a })
  }

  /* ================= every frame ================= */
  /** After heat.update, and before rides.update. */
  update(dt: number, now: Now) {
    if (dt <= 0) return; dt = min(dt, .05); this.t += dt; const P = (this.P = now.player), t = this.t, L = this.law.level; this.rain = now.rain; this.wet = now.rain; this.hour = now.hour; this.night = dark(now.hour); this.grace -= dt; this.shotT -= dt; this.drag = 0
    if (L !== this.level) { for (let i = this.level + 1; i <= L; i++) this.since[i] = t; const was = this.level; this.level = L; this.cool = this.law.cool; if (L < 2 && was > 1) this.stand(); if (L > was && L > 1) this.tip() }
    if (L > 1 && !this.fresh && (this.tipT -= dt) <= 0 && (this.law.cool < .02 || (this.law.cool < .6 && this.trail.open && this.place.road(P.x, P.z).d < 3))) this.tip() // out in the street somebody always points; in the alleys nobody has seen a thing
    if (this.lead > 0) { this.lead = L < 2 || this.fresh ? 0 : this.lead - dt; if (this.lead > 0) this.law.cool = 0 }
    const v = abs(P.speed); this.smoothV += (v - this.smoothV) * min(1, dt / TUNE.slow); this.still = v < 1.6 ? this.still + dt : 0; this.trail.drop(P.x, P.z, this.place, P.ride ? 1.6 : 1.1)
    if (this.held) { this.move(dt); this.holding(dt); return }
    if (this.yielded) { this.upT += dt; if (hypot(P.x - this.kx, P.z - this.kz) > 1.6 && this.upT > .3) this.yielded = false; else if (this.upT > 14 && (this.closest() > 45 || this.upT > 45)) { this.yielded = false; this.bus.emit({ t: 'note', text: 'Tidak ada yang datang. Tangannya boleh turun.' }) } else this.see() }
    const lit = this.night ? this.help.light?.(P.x, P.z) ?? .3 : 0, un = t - this.seenT; this.range = lerp(TUNE.day, TUNE.night, this.night * (1 - lit * .7)) * lerp(1, TUNE.rain, now.rain) * (un > 2 ? (P.person?.sit && !P.ride ? TUNE.sit : P.ride !== this.kride ? TUNE.other : 1) : 1)
    if (this.outT && t > this.outT) this.comeOut(); this.watch(); const near = L > 1 ? this.closest() : 1e9
    if (this.fresh && L && !this.done) { this.law.spot?.(); this.law.cool = 0 } else if (L > 1 && this.law.cool > this.cool) this.law.cool = this.cool + (this.law.cool - this.cool) * (1 - TUNE.sniff * smooth(70, 18, near)); this.cool = this.law.cool
    this.alert = L > 1 && near < 1e8 ? (this.fresh ? 'seen' : 'search') : L === 1 && this.fresh ? 'look' : ''
    if ((this.rosterT -= dt) <= 0) { this.rosterT = .35; this.roster() } if ((this.cutT -= dt) <= 0) { this.cutT = 1.1; this.assign() }
    if (this.queue.length && this.made !== t) this.queue.shift()!(); this.move(dt); this.hands(dt)
  }
  private move(dt: number) { for (const u of this.units) if (u.out) this.run(u, dt); for (let i = this.officers.length - 1; i >= 0; i--) this.foot(this.officers[i], dt); this.stroll(dt); this.fences(dt) }

  /** A few looks per frame, everybody about five times a second. */
  private watch() {
    const n = this.units.length + this.officers.length; let rays = 3; for (let k = 0; k < n && rays > 0; k++) {
      const i = (this.turn = (this.turn + 1) % n), u = i < this.units.length ? this.units[i] : null, o = u ? null : this.officers[i - this.units.length], q = (u ?? o)!; if (q.eyeT > this.t || (u && (!u.out || !u.ride.driver)) || o?.lent || o?.role === 'leave' || u?.job === 'home') continue; q.eyeT = this.t + .18; q.sees = false
      const P = this.P, x = u ? u.ride.x : o!.a.x, z = u ? u.ride.z : o!.a.z, a = u ? u.ride.heading : o!.a.p.lookYaw ?? o!.a.p.heading, dx = P.x - x, dz = P.z - z, d = hypot(dx, dz); if (d > this.range * (u ? 1.1 : 1)) continue; const c = d > .1 ? (dx * sin(a) + dz * cos(a)) / d : 1, awake = this.level > 1; if (c < (awake ? -.25 : .3) && d > (awake ? 9 : 3)) continue
      rays--; if (!this.clear(x, z, P.x, P.z)) continue; q.sees = true; q.saw = this.t; if (awake && !this.fresh && this.t - this.seenT > 5) this.whistle = .5; this.see()
    }
  }

  /* ================= who comes, and from where ================= */
  private count(list: Record<number, number[]>) { let n = 0; for (let l = 3; l <= this.level; l++) for (const s of list[l] ?? []) if (this.t - this.since[l] > s) n++; return n }
  private roster() {
    const L = this.level, P = this.P, U = this.units; let cars = 0, bikes = 0, patrol: Unit | null = null; for (const u of U) { if (u.hunts) u.car ? cars++ : bikes++; if (u.job === 'cruise' || u.job === 'watch') patrol = u }
    if (L < 2) { if (!patrol) { const car = this.night > .5 || this.rain > .6, u = U.find(q => !q.out && q.car === car); if (u && this.enter(u, 70, 190)) u.job = 'cruise' } else patrol.job = L ? (patrol.sees || patrol.job === 'watch' ? 'watch' : 'cruise') : 'cruise'; return }
    if (patrol && !patrol.sees && hypot(patrol.ride.x - P.x, patrol.ride.z - P.z) > 120 && this.hidden(patrol.ride.x, patrol.ride.z, true)) { this.store(patrol); patrol = null } // somebody closer will come
    const age = this.t - this.since[2]; if (patrol && (patrol.sees || age > TUNE.foot || L > 2)) { this.start(patrol); patrol.car ? cars++ : bikes++ }
    if (L === 2) for (const u of U) if (u.car && u.hunts && u !== patrol && !this.night) this.leave(u)
    if (L === 2 && age > TUNE.foot + 2.5 && !bikes && !cars) { const u = U.find(q => !q.car && !q.out); if (u && this.enter(u, 45, 110)) this.start(u) }
    if (L > 2) { const c = this.count(TUNE.cars), b = this.count(TUNE.scooters); if (cars < c) { const u = U.find(q => q.car && !q.out); if (u && this.enter(u, 65, 170)) this.start(u) } if (bikes < b) { const u = U.find(q => !q.car && !q.out); if (u && this.enter(u, 55, 150)) this.start(u) } }
    if (L === 4) { let n = 0; for (const s of TUNE.blocks) if (this.t - this.since[4] > s) n++; if (this.blocks.length < n) this.close() } else for (const b of this.blocks) if (b.u.job === 'guard') this.recall(b.u)
    // on foot: a pair, once the neighbours have had their turn
    let feet = 0; for (const o of this.officers) if (o.role === 'chase' || o.role === 'seek' || o.role === 'aim') feet++; if (feet < 2 && age > TUNE.foot && (!P.ride || this.smoothV < 4) && this.officers.length < 9) this.arrive(2 - feet)
  }
  private start(u: Unit) { u.job = 'hunt'; u.t = 0; u.plan = 0; u.way = ''; u.siren = this.level > 2 || !u.car; u.wheel.reset(u.ride) }
  /** The nearest one follows, the others try to be somewhere before you are. */
  private assign() {
    let a: Unit | null = null, d = 1e9; for (const u of this.units) if (u.job === 'hunt' || u.job === 'cut') { const q = hypot(u.ride.x - this.P.x, u.ride.z - this.P.z); if (q < d) { d = q; a = u } }
    for (const u of this.units) if ((u.job === 'hunt' || u.job === 'cut') && u !== a && this.fresh && this.smoothV > 3.5 && d < 45 && u.ride.driver) { const q = hypot(u.ride.x - this.P.x, u.ride.z - this.P.z); if (q > 24) this.cut(u); else if (u.job === 'cut') this.start(u) } if (a?.job === 'cut') this.start(a)
  }
  /** Where somebody who was last seen there, going that way, would be by now if they went straight on. `most`: metres. */
  private guess(out: Loc, car: boolean, more: number, most: number) { const S = this.streets; if (!S.locate(this.kx, this.kz, false, this.ka, out, 60)) return false; S.onward(out, clamp(this.kv * (this.t - this.seenT + more), 0, most), false, straight); if (car && !S.edges[out.e].car) { S.at(out, S0); return S.locate(S0.x, S0.z, true, this.ka, out, 60) } return true }
  /** Brings a vehicle in from a street nobody can see, near where you are heading. A few tries per call. */
  private enter(u: Unit, near: number, far: number) {
    const S = this.streets, P = this.P, r = this.rng; let best = -1, x = 0, z = 0, a = 0, gx = P.x, gz = P.z; if (this.level > 1) { if (this.law.cool < .55) this.tip(); if (this.guess(L2, false, 4, 70)) { S.at(L2, S0); gx = S0.x; gz = S0.z } } for (let i = 0, rays = 0; i < 24 && rays < 2; i++) {
      const e = r.pick(S.edges); if ((u.car && !e.car) || e.narrow || e.ring || e.toll > 1.5) continue; L0.e = e.i; L0.s = r.range(3, max(4, e.len - 3)); S.at(L0, S0); if ((P.x - S0.x) * sin(S0.a) + (P.z - S0.z) * cos(S0.a) < 0 && e.twin >= 0 && S.edges[e.twin].toll < 1.5 && S.flip(L0, L1)) S.at(L1, S0) // facing the right way
      const d = hypot(S0.x - P.x, S0.z - P.z); if (d < near || d > far) continue
      const ahead = ((S0.x - P.x) * sin(P.heading) + (S0.z - P.z) * cos(P.heading)) / d; if (ahead > .8 && d < near + 25) continue; if (this.busy(S0.x, S0.z, null)) continue
      rays++; if (!this.hidden(S0.x, S0.z, true)) continue; const k = 400 - hypot(S0.x - gx, S0.z - gz); if (k > best) { best = k; x = S0.x; z = S0.z; a = S0.a }
    }
    if (best < 0) return false; u.job = 'hunt'; this.set(u, x, z, a); return true
  }
  /** Any vehicle standing or driving there? */
  private busy(x: number, z: number, me: Unit | null) { for (const q of this.units) if (q !== me && q.out && abs(q.ride.x - x) < 6 && abs(q.ride.z - z) < 6) return true; for (const q of this.rides.all) if (q.car && q !== me?.ride && abs(q.x - x) < 3.4 && abs(q.z - z) < 3.4) return true; return !!this.help.drivers?.near(x, z, 9).length }
  private put(u: Unit, x: number, z: number, a: number) { S0.x = x; S0.z = z; S0.a = a; this.rides.put(u.ride, S0); u.wheel.reset(u.ride); u.track.clear(true); u.plan = 0; u.way = ''; this.touch(u.ride, u.lumps) }
  private set(u: Unit, x: number, z: number, a: number) { S0.x = x; S0.z = z; S0.a = a; this.rides.put(u.ride, S0); u.wheel.reset(u.ride); u.t = u.plan = u.hid = u.idle = u.thingT = u.back = 0; u.sees = false; u.saw = -99; u.way = ''; u.track.clear(true); u.crew = u.seats; u.siren = false; this.show(u, true); this.touch(u.ride, u.lumps) }
  /** Out of sight and out of the game until the next time. */
  private store(u: Unit, gone = false) {
    this.unblock(u); for (let i = this.officers.length - 1; i >= 0; i--) if (this.officers[i].u === u) { const o = this.officers[i]; if (!gone && !this.hidden(o.a.x, o.a.z, false)) { o.u = null; o.role = this.level > 1 && !this.held ? 'seek' : 'leave'; o.hunt = 0; o.t = 0 } else this.drop(o) } if (u.cabin) { u.cabin.close(); u.cabin = null; u.shown = -1 }
    u.job = 'stored'; u.siren = false; u.sees = false; u.swap = 0; if (this.rides.riding === u.ride) return; this.help.mend?.(u.ride); this.rides.put(u.ride, u.home); if (u.ride.driver !== u.rider) { if (!u.car) { u.rider.g.position.set(u.home.x, 0, u.home.z); this.scene.add(u.rider.g) } this.rides.mount(u.ride, u.rider, false) } u.crew = u.seats; this.touch(u.ride, u.lumps); this.show(u, false)
  }
  private leave(u: Unit) { if (u.job === 'home' || u.job === 'taken' || !u.out) return; u.job = 'home'; u.t = u.plan = u.hid = 0; u.siren = false }
  /** It is over, for now. */
  private stand() {
    let said = false; for (const o of this.officers) if (o.role !== 'beat') { if (!said && o.role !== 'guard') { this.say(o.a, 'quit'); said = true } o.role = o.u ? 'back' : 'leave'; o.t = o.hunt = 0; o.pose = ''; o.a.p.lookYaw = null; o.hid = 0 }
    let patrol = false; for (const u of this.units) if (u.out && u.job !== 'taken') { if (!patrol && !u.car && u.ride.driver && u.job !== 'guard') { patrol = true; u.job = 'cruise'; u.plan = 0; u.siren = false } else if (u.job === 'guard') this.recall(u); else this.leave(u) } this.free(); this.crimes = 0; this.loot = null
  }

  /* ---- people ---- */
  private join(look: Look, at: Spot, role: Role, u: Unit | null) {
    const a = this.people.add(look, at), o = this.spare.pop() ?? new Officer(), r = this.rng; a.brave = 1; this.made = this.t; o.a = a; o.u = u; o.role = role; o.t = o.hunt = o.sideT = o.jams = o.w = o.aimT = o.shots = o.hid = o.slip = o.wayT = 0; o.way = false; o.home = false; o.fuss = o.shut = 0; o.sees = false; o.saw = -99; o.eyeT = this.t + .1; o.wind = r.range(24, 34); o.top = r.range(5, 5.6); o.pose = o.last = ''; o.px = a.x; o.pz = a.z; o.pt = this.t; o.quiet = this.t + 1; o.lent = false; o.crumb = this.known; o.slot = atan2(a.x - this.P.x, a.z - this.P.z); o.gx = this.kx; o.gz = this.kz; this.people.take(a, 'police'); this.officers.push(o); return o
  }
  /** Somebody who belongs there too, but may come a frame later: making a person takes a few milliseconds. Only for places nobody can see. */
  private later(f: () => void) { this.queue.push(f) }
  private drop(o: Officer) { const i = this.officers.indexOf(o); if (i < 0) return; this.officers.splice(i, 1); o.gun?.drop(); o.a.v = 0; o.a.p.lookYaw = null; this.people.give(o.a); this.people.remove(o.a); if (o.role === 'beat') this.beatOn = false; this.spare.push(o) }
  /** A face that is not around yet. */
  private other() { let b = CREW[0], n = 99; for (const c of CREW) { let k = 0; for (const o of this.officers) if (o.a.p.look === c) k++; for (const u of this.units) if (u.out && u.ride.driver && u.rider.look === c) k += .5; if (k < n) { n = k; b = c } } return b }
  /** More of them round the corner. */
  private arrive(n: number) {
    const S = this.streets, P = this.P, r = this.rng; if (this.law.cool < .55) this.tip(); const gx = this.kx, gz = this.kz; for (let i = 0, rays = 0; i < 20 && rays < 2; i++) { const w = r.range(0, TAU), f = r.range(26, 56), x = gx + sin(w) * f, z = gz + cos(w) * f; if (!S.locate(x, z, false, null, L0, 14) || hypot(x - P.x, z - P.z) < 26 || (f < 48 && cos(wrap(w - this.ka)) > .35)) continue; const e = S.edges[L0.e]; S.at(L0, S0); const o = e.narrow ? 0 : 2.2; Q.x = S0.x + cos(S0.a) * o; Q.z = S0.z - sin(S0.a) * o; this.place.collide(Q, .4); const qx = Q.x, qz = Q.z; rays++; if (!this.hidden(qx, qz, true) || !this.hidden(qx - sin(S0.a) * .9, qz - cos(S0.a) * .9, true)) continue
      for (let k = 0; k < n; k++) { const q = { x: qx - sin(S0.a) * k * .9, z: qz - cos(S0.a) * k * .9, a: atan2(this.kx - qx, this.kz - qz) }; this.place.collide(q, .35); if (!k) this.join(this.other(), q, 'chase', null); else this.later(() => { if (this.level > 1 && this.hidden(q.x, q.z, true)) this.join(this.other(), q, 'chase', null) }) } return true } return false
  }

  /* ---- the pair on their round ---- */
  private stroll(dt: number) {
    const R = this.ring, n = R.length; if (n < 8) return; this.beatS = (this.beatS + dt * .6) % n; if (this.beatOn || this.level > 1 || this.hour < 5.5 || this.hour > 23 || (this.rosterT > .02 && this.rosterT < .33)) return; const k = Math.floor(this.beatS), q = R[k], P = this.P, d = hypot(q.x - P.x, q.z - P.z); if (d > 95 || !this.hidden(q.x, q.z, false)) return
    const next = R[(k + 2) % n], a = atan2(next.x - q.x, next.z - q.z); if (!this.hidden(q.x - sin(a) * .5 + cos(a) * .7, q.z - cos(a) * .5 - sin(a) * .7, false)) return; this.beatOn = true; for (let i = 0; i < 2; i++) { const s = { x: q.x - sin(a) * i * .5 + cos(a) * i * .7, z: q.z - cos(a) * i * .5 - sin(a) * i * .7, a }; this.place.collide(s, .3); const o = this.join(CREW[i + 1], s, 'beat', null); o.pair = i; o.crumb = k + 1 }
  }

  /* ================= road blocks ================= */
  /** Finds a street a little ahead, just past a junction, so there is always another way. */
  private close() {
    let free = 0, busy = 0; for (const q of this.units) if (q.car) { if (!q.out) free++; else if (q.hunts) busy++ } if (free + busy < 3) return // two are kept for the chase itself
    const S = this.streets, P = this.P, r = this.rng, u = this.units.find(q => q.car && !q.out); if (!u || !S.locate(P.x, P.z, false, P.heading, L1)) return; let best = 0, x = 0, z = 0, a = 0, l = 0, w = 0; for (let i = 0, rays = 0, ways = 0; i < 24 && rays < 1 && ways < 4; i++) {
      const e = r.pick(S.edges); if (!e.car || e.ring || e.toll > 1.5 || e.len < 34 || e.w < 6) continue; L0.e = e.i; L0.s = r.range(13, 19); S.at(L0, S0); const dx = S0.x - P.x, dz = S0.z - P.z, d = hypot(dx, dz); if (d < 60 || d > 200 || this.blocks.some(b => hypot(b.x - S0.x, b.z - S0.z) < 75)) continue
      ways++; S.extra.fill(0); const way = S.route(L1, L0, false); if (way > 260) continue; const k = 1.5 + ((dx * sin(P.heading) + dz * cos(P.heading)) / d) * 1.2 - abs(way - 120) * .008 + r.next() * .6; if (k < best) continue
      // how wide is the road here, from this lane to both kerbs
      const cx = cos(S0.a), cz = -sin(S0.a); let lo = 0, hi = 0; while (lo < 9 && this.place.road(S0.x + cx * lo, S0.z + cz * lo).d < -.15) lo += .3; while (hi < 9 && this.place.road(S0.x - cx * hi, S0.z - cz * hi).d < -.15) hi += .3; if (lo + hi < 5.6) continue
      let ok = true; for (let q = -hi + .9; q <= lo - .9 && ok; q += .8) { Q.x = S0.x + cx * q; Q.z = S0.z + cz * q; if (this.place.collide(Q, .7)) ok = false } for (const q of ok ? this.rides.all : []) if (abs(q.x - S0.x) < 6 && abs(q.z - S0.z) < 6 && hypot(q.x - S0.x, q.z - S0.z) < 6 && q.car) { ok = false; break } if (!ok || (this.help.drivers?.near(S0.x, S0.z, 9).length ?? 0)) continue
      rays++; if (!this.hidden(S0.x + cx * lo * .8, S0.z + cz * lo * .8, true) || !this.hidden(S0.x - cx * hi * .8, S0.z - cz * hi * .8, true)) continue; best = k; x = S0.x; z = S0.z; a = S0.a; l = lo; w = lo + hi
    }
    if (!best) return; // the car across one side, trestles in the middle, and room for a scooter at the other kerb
    const side = r.chance(.5) ? 1 : -1, cx = cos(a) * side, cz = -sin(a) * side, edge = side > 0 ? l : w - l, L = u.size.hl * 2, o = edge - .35 - L / 2; if (!this.hidden(x + cx * o, z + cz * o, true) || !this.hidden(x + cx * (o - 3), z + cz * (o - 3), true)) return; this.set(u, x + cx * o, z + cz * o, a + side * (PI / 2) + r.range(-.12, .12)); u.job = 'guard'; u.siren = true; const b: Block = { x, z, a, u, bars: [], t: 0 }; u.block = b; this.blocks.push(b)
    let q = edge - .35 - L - .35 - .9; for (const f of this.bars) if (!f.on && q - .9 > edge - w + 2.3) { f.on = f.up = true; f.x = x + cx * q; f.z = z + cz * q; f.a = a + r.range(-.08, .08); f.y = this.place.h(f.x, f.z); f.r = f.vx = f.vy = f.vz = f.vr = f.hid = 0; f.b = b; b.bars.push(f); q -= 2.05 }
    this.rides.dismount(u.ride, true); u.crew = 0; for (let i = 0; i < 2; i++) { const e = o + (i ? -1.6 : 1.2), s = { x: x + cx * e + sin(a) * 1.7, z: z + cz * e + cos(a) * 1.7, a: a + PI }; this.place.collide(s, .35); this.later(() => { if (u.job !== 'guard' || u.block !== b) return; const p = this.join(CREW[(u.id + i * 3) % 6], s, 'guard', u); p.gx = s.x; p.gz = s.z; p.seat = i }) }
  }
  private recall(u: Unit) { u.job = 'home'; u.t = u.plan = 0; u.siren = false; for (const o of this.officers) if (o.u === u && o.role !== 'back') { o.role = 'back'; o.t = 0; o.pose = '' } }
  private fences(dt: number) {
    const m = this.pile!; let n = 0, moved = false; for (const f of this.bars) {
      if (!f.on) continue; moved = true; if (f.up) { this.bump(f, this.P.ride); for (const u of this.units) if (u.out && u.job !== 'guard') this.bump(f, u.ride); for (const q of this.help.drivers && this.rosterT > .3 ? this.help.drivers.near(f.x, f.z, 5) : []) this.bump(f, q) }
      else if (f.vx || f.vz || f.vy) { f.vy -= 12 * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.r += f.vr * dt; Q.x = f.x; Q.z = f.z; if (this.place.collide(Q, .3)) { f.x = Q.x; f.z = Q.z; f.vx *= -.2; f.vz *= -.2 } const g = this.place.h(f.x, f.z) + .06; if (f.y < g) { f.y = g; f.vy = f.vy < -1.5 ? -f.vy * .3 : 0; const k = Math.exp(-dt * 6); f.vx *= k; f.vz *= k; f.r += (Math.round((f.r - PI / 2) / PI) * PI + PI / 2 - f.r) * min(1, dt * 9); f.vr *= k; if (hypot(f.vx, f.vz) < .1 && !f.vy) f.vx = f.vz = f.vr = 0 } }
      if ((!f.b || f.b.u.job !== 'guard') && (f.hid += dt) > .6) { f.hid = 0; if (this.hidden(f.x, f.z, false) || hypot(f.x - this.P.x, f.z - this.P.z) > 280) { f.on = false; continue } }
      m.setMatrixAt(n++, M4.compose(A3.set(f.x, f.y, f.z), Q4.setFromEuler(E4.set(f.r, f.a, 0, 'YXZ')), ONE))
    }
    m.count = n; if (moved) m.instanceMatrix.needsUpdate = true
  }
  /** Planks on trestles: a push is enough. */
  private bump(f: Bar, r: Ride | null) { if (!r || abs(r.speed) < 1.6 || abs(r.x - f.x) > 4 || abs(r.z - f.z) > 4) return; const S = sizeOf(r), s = sin(r.heading), c = cos(r.heading), dx = f.x - r.x, dz = f.z - r.z, v = r.speed; if (abs(dx * s + dz * c) > S.hl + .25 || abs(dx * c - dz * s) > S.hw + .85) return; f.up = false; f.vx = s * v * .85; f.vz = c * v * .85; f.vy = 1.2 + min(3, abs(v) * .18); f.vr = 3 + abs(v) * .3; if (r === this.P.ride) this.see() }

  /* ================= at the wheel ================= */
  /** Rides moves the circles of a vehicle only when it comes to rest, so others would bump into the place where it once stood. */
  private touch(r: Ride, lumps?: Solid[]) { const L = lumps ?? (this.rides as unknown as { of?: Map<Ride, { lumps: Solid[] }> }).of?.get(r)?.lumps; if (!L) return; const S = sizeOf(r), s = sin(r.heading), c = cos(r.heading); if (L.length === 3) { const f = S.hl - S.hw; for (let i = 0; i < 3; i++) { L[i].x = r.x + s * f * (1 - i); L[i].z = r.z + c * f * (1 - i) } } else if (L.length === 2) for (let i = 0; i < 2; i++) { L[i].x = r.x + s * (i ? -.45 : .45); L[i].z = r.z + c * (i ? -.45 : .45) } }
  private run(u: Unit, dt: number) {
    const R = u.ride, P = this.P, d = hypot(R.x - P.x, R.z - P.z); u.t += dt; if (this.rides.riding === R) { this.taken(u); return } if (u.job === 'taken') { u.job = 'home'; u.siren = false; u.t = u.hid = 0 }
    if (!u.car && u.dress) { u.dress.position.copy(R.g.position); u.dress.quaternion.copy(R.g.quaternion) } u.voice.x = R.x; u.voice.z = R.z; u.voice.p.g.position.y = R.g.position.y; this.lights(u); this.inside(u, d, dt)
    if (u.swap > 0 && (u.swap -= dt) <= 0) this.standUp(u); if (u.badT > 0) u.badT -= dt
    if (!R.driver) { this.unmanned(u, d, dt); return } if (u.job === 'guard') { this.touch(R, u.lumps); return }
    // far away and out of sight they are worked out in bigger steps
    if (d > 110) { u.skip += dt; if (u.skip < .034) return; dt = min(.05, u.skip); u.skip = 0 }
    if ((u.thingT -= dt) <= 0) { u.thingT = .2; this.around(u) } else u.near.move(dt); if ((u.plan -= dt) <= 0) this.think(u, d)
    let want = u.want; if (u.hunts) want = this.pace(u, d); else if (this.minggir(u, dt)) want = 0; const W = u.wheel, i = u.idle > 0 || want <= 0 ? W.halt() : W.steer(R, u.track, u.near, want, this.wet, u.hunts && this.level > 2, dt); if (u.idle > 0) u.idle -= dt; if (W.stuck > this.stats.longest) this.stats.longest = W.stuck
    this.rides.drive(R, i, dt, this.bumpsFor(u)); this.touch(R, u.lumps)
    if (W.lost) { W.lost = false; u.plan = 0; u.bad = u.from.e; u.badT = 12; u.way = '' } if (W.stuck > 2.6 && (u.freeT -= dt) <= 0) { u.freeT = .5; if (this.hidden(R.x, R.z, true) && this.streets.locate(R.x, R.z, u.car, R.heading, L0, 60)) { this.streets.at(L0, S0); if (this.hidden(S0.x, S0.z, true) && !this.busy(S0.x, S0.z, u)) { this.put(u, S0.x, S0.z, S0.a); return } } if (W.stuck > 3.4) { this.alight(u, 9); u.idle = max(u.idle, .8) } } // nobody sees it: back on the road. Or they get out and run
    // nobody is looking: go home, or come back closer
    if (u.job === 'home' || d > 230) { if ((u.hid += dt) > (u.job === 'home' ? .8 : 3)) { u.hid = 0; if (this.hidden(R.x, R.z, true)) this.store(u) } }
  }
  /** Fills in what this driver has to look out for. */
  private around(u: Unit) {
    const N = u.near, R = u.ride, P = this.P; N.n = 0; for (const q of this.help.drivers?.near(R.x, R.z, 28) ?? []) N.ride(q); for (const o of this.units) if (o !== u && o.out && abs(o.ride.x - R.x) < 28 && abs(o.ride.z - R.z) < 28) N.ride(o.ride, 1); for (const a of this.people.near(R.x, R.z, 15)) N.add(a.x, a.z, a.p.heading, a.v, .3, .3, 1)
    for (const q of this.rides.all) if (q.car && !q.driver && q !== R && abs(q.x - R.x) < 26 && abs(q.z - R.z) < 26 && !this.owns(q)) N.ride(q, 1); for (const o of this.rides.obstacles()) if (abs(o.x - R.x) < 22 && abs(o.z - R.z) < 22 && hypot(o.x - R.x, o.z - R.z) > u.size.hl + .1 && !this.lump(o)) N.add(o.x, o.z, 0, 0, o.r, o.r, 2, 1)
    if (P.ride && !u.hunts) N.ride(P.ride, 1); else if (!P.ride && abs(P.x - R.x) < 20 && abs(P.z - R.z) < 20 && !u.hunts) N.add(P.x, P.z, P.heading, P.speed, .3, .3, 1); if (u.hunts || u.job === 'home') return; for (const f of this.bars) if (f.on && f.up && abs(f.x - R.x) < 22 && abs(f.z - R.z) < 22) N.add(f.x, f.z, f.a + PI / 2, 0, .2, .9, 2)
  }
  private lump(o: Solid) { for (const u of this.units) if (u.lumps.includes(o)) return true; return false }
  /** The same as circles close by, for the driving model. */
  private bumpsFor(u: Unit) {
    const N = u.near, R = u.ride, B = this.bumps; B.length = 0; let n = 0; const put = (x: number, z: number, r: number, soft: boolean) => { const b = (this.pool[n] ??= { x: 0, z: 0, r: 0, soft: false }); n++; b.x = x; b.z = z; b.r = r; b.soft = soft; B.push(b) }
    for (let i = 0; i < N.n; i++) { if (N.held[i] || abs(N.x[i] - R.x) > 6 || abs(N.z[i] - R.z) > 6) continue; const h = N.hl[i]; if (h < .3) put(N.x[i], N.z[i], N.hw[i], N.kind[i] === 1); else for (const f of [-h, 0, h]) put(N.x[i] + N.s[i] * f, N.z[i] + N.c[i] * f, N.hw[i], false) } if (!this.P.ride) put(this.P.x, this.P.z, .3, true); return B
  }
  private lights(u: Unit) { const k = K!, on = u.siren, f = (this.t * 2.6 + u.id * .37) % 1, a = on && f < .5 && f % .25 < .17, b = on && f >= .5 && f % .25 < .17; u.lamps[0].material = k.amber[a ? 1 : 0]; u.lamps[1].material = k.white[b ? 1 : 0] }
  /** People in the car, for whoever stands close enough to look in. */
  private inside(u: Unit, d: number, dt: number) {
    if (!u.car) return; if (u.cabin && (d > 32 || u.shown !== u.crew)) { u.cabin.close(); u.cabin = null } if (!u.cabin && d < 26 && !cabinOf(u.ride.car!)) { u.shown = u.crew; u.cabin = openCabin(u.ride.car!, { look: CREW[u.id % 6], empty: !u.ride.driver, passengers: u.ride.driver && u.crew > 1 ? [CREW[(u.id + 3) % 6]] : 0, seed: u.id }) } u.cabin?.update(dt, { steer: u.ride.car!.st, speed: u.ride.speed, player: this.P, night: this.night, rain: this.rain })
  }

  /** How fast right now. They keep a distance while you ride, and they need a moment to notice that you braked. */
  private pace(u: Unit, d: number) {
    const L = this.level, top = TUNE.top[L] * (u.car ? 1 : TUNE.bike) * u.nerve, P = this.P, R = u.ride; if (u.job === 'seek') return u.track.left() > 45 ? top * .9 : min(top, L > 3 ? 10 : 8.5); if (u.way === 'round' || u.job === 'cut') return top; const v = this.smoothV
    const gap = v > 3 ? (u.car ? TUNE.gap.car : TUNE.gap.bike) : u.car ? 5 : 3.4; if (u.way === 'street' || d > gap + 26) return top; let w = clamp(v + (d - gap) * .5, 0, top); if (d < gap + 9) w = min(w, max(v * .97, Math.sqrt(5 * max(0, d - gap))))
    // coming straight at each other: stand in the way instead
    const dx = R.x - P.x, dz = R.z - P.z; if (v > 3 && d < 26 && (dx * sin(P.heading) + dz * cos(P.heading)) / d > .6 && cos(P.heading - R.heading) < -.3) w = min(w, d < 15 ? 0 : 4); return d < gap * .8 && v < 3 ? 0 : w
  }
  private think(u: Unit, d: number) {
    const r = this.rng, P = this.P; switch (u.job) {
      case 'cruise': this.cruise(u); return
      case 'watch': { u.plan = .4; if (d < 24 && u.sees) { u.want = 0; if (u.t > 3 && this.sayT < this.t && r.chance(.3)) { u.t = 0; this.say(u.voice, 'look') } } else this.cruise(u); return }
      case 'hem': if (this.smoothV > 3.4 || d > 20 || !this.fresh) { u.job = 'hunt'; u.plan = 0; return } this.hem(u, d); return
      case 'cut': if (!this.fresh || (u.track.left() < 5 && u.t > 4) || d < 20) { u.job = 'hunt'; u.plan = 0; return } u.plan = .3; return
      case 'hunt': this.hunt(u, d); return
      case 'seek': this.seek(u); return
      case 'home': u.plan = 2.5; u.want = 8; if (u.track.left() < 12 || u.way !== 'street') { const S = this.streets; if (!S.locate(WAIT.x, WAIT.z, u.car, null, u.goal)) return; if (hypot(u.ride.x - WAIT.x, u.ride.z - WAIT.z) < 40 || !this.go(u, u.goal)) this.cruise(u); else u.way = 'street' }
    }
  }
  /** Plans a way through the streets. */
  private go(u: Unit, to: Loc) {
    const S = this.streets, R = u.ride, X = S.extra; if (!S.locate(R.x, R.z, u.car, R.speed < -.5 ? R.heading + PI : R.heading, u.from)) return false; X.fill(0); if (u.badT > 0 && u.bad >= 0) { X[u.bad] = 90; const w = S.edges[u.bad].twin; if (u.bad !== u.from.e && w >= 0) X[w] = 90 } for (const b of this.blocks) if (S.locate(b.x, b.z, true, b.a, L2, 9)) { X[L2.e] += 120; const w = S.edges[L2.e].twin; if (w >= 0) X[w] += 120 }
    const out = u.from.d > 3.5 && this.backOut(u); if (S.route(u.from, to, u.car) === Infinity) return false; S.lay(u.track, u.from, 260, out); u.track.finish(u.size, this.wet, .5 + u.nerve * .1); return true
  }
  /** In a yard or a field, where only your tracks led: out again the same way. Leaves the start of the line in the track. */
  private backOut(u: Unit) {
    const S = this.streets, R = u.ride, C = this.trail, hw = u.size.hw, N = Trail.N; S.at(u.from, S0); if (corridor(this.place, R.x, R.z, S0.x, S0.z, hw)) return false; const i = C.pick(R.x, R.z, C.n, 9); if (i < 0) return false
    for (let k = 1; k < 90; k++) for (const d of [-1, 1]) { const j = i + d * k; if (j < C.from || j >= C.n || this.place.road(C.x[j % N], C.z[j % N]).d > -.6) continue; if (!S.locate(C.x[j % N], C.z[j % N], u.car, null, L0, 9)) continue; u.track.clear(false); u.track.add(R.x, R.z); for (let q = i; q !== j; q += d) u.track.add(C.x[q % N], C.z[q % N]); u.from.e = L0.e; u.from.s = L0.s; u.from.d = 0; return true } return false
  }
  /** On patrol and a siren comes towards us: wait behind the others, do not overtake them, or we meet in the middle of the road. */
  private minggir(u: Unit, dt: number) {
    const S = this.help.sirene?.(), R = u.ride; if (!S) { u.sabar = 0; return false } const dx = R.x - S.x, dz = R.z - S.z, f = dx * sin(S.a) + dz * cos(S.a), e = abs(dx * cos(S.a) - dz * sin(S.a))
    return f > -3 && f < 60 && e < 9 && cos(R.heading - S.a) < -.5 && (u.sabar += dt) < 9
  }
  private cruise(u: Unit) {
    u.plan = .5; u.want = TUNE.top[0] * (this.level ? .8 : 1); if (u.track.n > 4 && u.way === 'street' && (u.track.left() > 22 || u.t < 1)) return; const S = this.streets, R = u.ride, P = this.P, r = this.rng; if (!S.locate(R.x, R.z, u.car, R.heading, u.from)) return
    // round and round, but not away from where people are
    const pick = (o: Turn[], e: Edge) => { let b: Turn | null = null, bk = -1; for (const t of o) { const n = S.edges[t.to], q = S.nodes[n.b]; if ((u.car && !t.car) || n.narrow || n.toll > 1.5 || !n.outs.length) continue; const k = r.next() + (hypot(q.x - P.x, q.z - P.z) < 170 ? .8 : 0) - (n.i === e.twin ? 1 : 0); if (k > bk) { bk = k; b = t } } return b }
    if (S.wander(u.from, 120, u.car, pick) < 24 && S.edges[u.from.e].twin >= 0) { S.flip(u.from, L1); S.onward(L1, 60, u.car, pick); if (this.go(u, L1) && u.track.n > 3) { u.way = 'street'; u.t = 0; return } } S.lay(u.track, u.from); u.track.finish(u.size, this.wet, .38, 3); u.way = 'street'; u.t = 0
  }
  /** After you: straight at you when nothing is in between, along your own tracks, or by the streets. */
  private hunt(u: Unit, d: number) {
    const R = u.ride, P = this.P, T = u.track, C = this.trail, S = this.streets, hw = u.size.hw; u.plan = .3 + this.rng.next() * .1; if (!this.fresh && (this.known <= C.from || C.pick(R.x, R.z, this.known, 6) >= this.known - 2 || this.t - this.seenT > 9)) { u.job = 'seek'; u.t = 0; u.plan = 0; u.way = ''; return }
    if (this.fresh && this.still > .55 && d < 13) { u.job = 'hem'; u.t = 0; u.plan = 0; return } const on = this.fresh, x = on ? P.x : this.kx, z = on ? P.z : this.kz, away = u.car ? 1.1 : P.ride ? 9 : 2.4, off = this.place.road(x, z).d
    if (on && !P.ride && d < 14) { if (abs(R.speed) < 7) { u.idle = .8; if (abs(R.speed) < 1.2) this.alight(u, u.car && d < 9 ? 2 : 1) } return }
    if (on && d < 30 && off < away && corridor(this.place, R.x, R.z, x, z, hw + .1)) { const k = min(.5, d / 30), px = P.x + sin(P.heading) * P.speed * k, pz = P.z + cos(P.heading) * P.speed * k; T.clear(false); T.line(R.x, R.z, px, pz); T.end = false; T.finish(u.size, this.wet, .6); u.way = 'line'; return }
    const i = C.pick(R.x, R.z, this.known, u.way === 'trail' ? 14 : 10); if (i >= 0) {
      const k = i % Trail.N; if (hypot(C.x[k] - R.x, C.z[k] - R.z) < 2.5 || corridor(this.place, R.x, R.z, C.x[k], C.z[k], hw)) {
        if (!u.car || C.tight(i, this.known) >= this.known) { T.clear(false); T.add(R.x, R.z); for (let q = i + 1; q < this.known; q++) T.add(C.x[q % Trail.N], C.z[q % Trail.N]); if (on) T.end = false; if (T.n > 2) { T.finish(u.size, this.wet, .56); u.way = 'trail'; return } } else { this.bypass(u, d); return } } }
    if (u.way === 'street' && T.left() > 25 && u.t < 2.2 && !u.wheel.lost) return; if (!S.locate(x, z, false, this.ka, L1, 60)) return
    if (u.car && (S.edges[L1.e].narrow ? L1.d < 3 : L1.d > 11)) { this.bypass(u, d); return } if (!(on ? S.locate(x, z, u.car, P.heading, u.goal) : this.guess(u.goal, u.car, 0, 60)) || !this.go(u, u.goal)) { u.plan = 1; u.want = 0; return } u.way = 'street'; u.t = 0
  }
  /** Too narrow for a car: round the houses to where the passage comes out, and wait there. */
  private bypass(u: Unit, d: number) {
    u.plan = .6; const S = this.streets, P = this.P, T = u.track; if (u.way === 'round') { if (T.left() < 7 && abs(u.ride.speed) < 2) { u.idle = .7; if (!P.ride && d < 34 && this.fresh && u.crew > 1) this.alight(u, 1) } if (u.t < 2.5) return }
    const x = this.fresh ? P.x : this.kx, z = this.fresh ? P.z : this.kz; let ok = false; if (S.locate(x, z, false, this.ka, L1, 6) && S.edges[L1.e].narrow) { const n = S.nodes[S.edges[L1.e].b]; ok = S.locate(n.x, n.z, true, null, u.goal, 16) } if (!ok) ok = wayOut(this.place, S, x, z, this.ka, u.goal); if (ok && this.go(u, u.goal)) { u.way = 'round'; u.t = 0 }
  }
  /** To a corner you will pass, by another street, if that can be done in time. */
  private cut(u: Unit) {
    const S = this.streets, P = this.P, v = this.smoothV; if (!S.locate(P.x, P.z, false, P.heading, L1, 9)) return; const top = TUNE.top[this.level] * .68; for (const t of [6, 9, 13, 18]) {
      u.goal.e = L1.e; u.goal.s = L1.s; if (S.onward(u.goal, v * t, false, straight) > 5) return; if (u.car && !S.edges[u.goal.e].car) continue; if (!S.locate(u.ride.x, u.ride.z, u.car, u.ride.heading, u.from)) return; S.extra.fill(0); S.extra[L1.e] = 70; const m = S.route(u.from, u.goal, u.car); if (m / top + .8 > t) continue
      S.lay(u.track, u.from); u.track.finish(u.size, this.wet, .52 + u.nerve * .1); u.job = 'cut'; u.way = 'street'; u.t = 0; u.plan = .3; return } if (u.job === 'cut') { u.job = 'hunt'; u.plan = 0 }
  }
  /** Lost you: look round the corners from the last place anybody saw you. */
  private seek(u: Unit) {
    u.plan = .5; if (this.fresh) { this.start(u); return } if (u.way === 'street' && u.track.left() > 6 && u.t < 12) return; const S = this.streets, r = this.rng, R = 24 + 7 * (this.t - this.seenT); let best = -1e9; const g = L2, n = min(130, R); for (let i = 0; i < 6; i++) {
      if (!S.locate(this.kx, this.kz, u.car, r.chance(.75) ? this.ka + r.range(-.5, .5) : this.ka + PI, g)) return; S.onward(g, r.range(8, n), u.car, o => { const c = o.filter(t => !u.car || t.car); return c.length ? r.pick(c) : null }); S.at(g, S0); let k = r.next() * 14; for (const q of this.units) if (q !== u && q.job === 'seek' && q.goal.e >= 0) { S.at(q.goal, A2); k += min(50, hypot(A2.x - S0.x, A2.z - S0.z)) * .5 } k += min(40, hypot(S0.x - u.ride.x, S0.z - u.ride.z)) * .3; if (k > best) { best = k; u.goal.e = g.e; u.goal.s = g.s } }
    if (this.go(u, u.goal)) { u.way = 'street'; u.t = 0; if (r.chance(.4)) this.say(u.voice, 'lost') }
  }
  /** You stopped: one behind, one in front, and somebody gets out. */
  private hem(u: Unit, d: number) {
    u.plan = .25; const P = this.P, R = u.ride; let n = 0; for (const q of this.units) if (q !== u && q.job === 'hem' && (q.slot === 1 || q.t > u.t)) n++; const back = (R.x - P.x) * sin(P.heading) + (R.z - P.z) * cos(P.heading) < 0, far = (u.car ? 4.6 : 3) + (P.ride?.car ? 1.6 : 0); u.slot = n ? 0 : 1; const w = P.heading + (back === (n === 0) ? PI : 0), x = P.x + sin(w) * far, z = P.z + cos(w) * far
    if (d > far + .8 && hypot(x - R.x, z - R.z) > 1.6 && u.t < 4 && corridor(this.place, R.x, R.z, x, z, u.size.hw) && this.place.road(x, z).d < 1.5) { u.track.clear(false); u.track.line(R.x, R.z, x, z); u.track.finish(u.size, this.wet, .5) } else u.idle = .4; if (abs(R.speed) < 1 && d < 11 && u.t > .5) this.alight(u, n ? 1 : 2)
  }

  /* ---- in and out ---- */
  private alight(u: Unit, n: number) {
    if (u.swap > 0 || this.officers.length > 9) return; const R = u.ride; if (abs(R.speed) > 3) { u.idle = 1; return } if (!u.car) { if (this.rides.dismount(R, true)) { u.swap = .36; u.crew = 0; u.idle = .4 } return }
    if (u.crew > 1) { const s = sin(R.heading), c = cos(R.heading), l = u.size.hw + .5; let ok = false; for (const [e, f] of [[l, .1], [l, -.9], [0, -u.size.hl - .5]]) { S0.x = R.x + c * e + s * f; S0.z = R.z - s * e + c * f; S0.a = R.heading; Q.x = S0.x; Q.z = S0.z; if (this.place.collide(Q, .28) && hypot(Q.x - S0.x, Q.z - S0.z) > .15) continue; ok = true; break } if (ok) { u.crew--; const o = this.join(CREW[(u.id + 3) % 6], S0, 'chase', u); o.seat = 1; o.a.p.do('leave') } }
    if (n > 1 && u.crew && (u.crew === 1 || n > 8) && (n > 8 || this.made !== this.t)) { const at = this.rides.dismount(R, true); if (at) { u.crew--; const o = this.join(CREW[u.id % 6], at, 'chase', u); o.seat = 0; o.a.p.do('leave') } } this.touch(R, u.lumps)
  }
  /** The rider has both feet on the ground: from here on they are a person like everybody else. */
  private standUp(u: Unit) { const p = u.rider; if (u.ride.driver) return; const at = { x: p.g.position.x, z: p.g.position.z, a: p.g.rotation.y }; p.g.visible = false; const o = this.join(p.look, at, this.level > 1 ? 'chase' : 'back', u); o.seat = 0; if (this.level > 1) this.say(o.a, 'stop') }
  private board(o: Officer) {
    const u = o.u!, R = u.ride, a = o.a, x = a.x, z = a.z, h = a.p.heading; this.drop(o); u.crew = min(u.seats, u.crew + 1); if (!R.driver) { if (!u.car) { u.rider.g.position.set(x, this.place.h(x, z), z); u.rider.g.rotation.set(0, h, 0); this.scene.add(u.rider.g); u.rider.g.updateMatrixWorld(true) } this.rides.mount(R, u.rider, false); u.wheel.reset(R); this.touch(R, u.lumps) }
    if (u.block) { if (this.officers.some(q => q.u === u)) return; this.unblock(u) } u.plan = 0; u.t = 0; u.way = ''; if (u.job !== 'home') { if (this.level > 1) this.start(u); else u.job = 'home' }
  }
  /** Standing there with nobody in it. */
  private unmanned(u: Unit, d: number, dt: number) {
    if (u.swap > 0) return; let mine = 0, back = 0; for (const o of this.officers) if (o.u === u) { mine++; if (o.role === 'back') back++ } if (u.job === 'guard') { const b = u.block!; b.t += dt; const P = this.P; if (d < 26 && this.fresh && this.sayT < this.t && b.t > 1) { const o = this.officers.find(q => q.u === u); if (o) this.say(o.a, 'block') }
      const past = this.fresh && d < 60 && ((P.x - b.x) * sin(b.a) + (P.z - b.z) * cos(b.a)) > 5 && d < 40 && P.ride; if (past) { u.job = 'hunt'; for (const o of this.officers) if (o.u === u) { o.role = 'back'; o.t = 0 } } else if (d > 235 && (u.hid += dt) > 2) { u.hid = 0; if (this.hidden(u.ride.x, u.ride.z, true)) this.store(u) } return }
    if (!mine || d > 120) { if ((u.hid += dt) > 1.5) { u.hid = 0; if (this.hidden(u.ride.x, u.ride.z, true)) this.store(u) } } else if (back === mine) u.back += dt; else u.back = 0
  }
  /** The player rides off on it: the lamps stay on, and somebody is going to remember the number. */
  private taken(u: Unit) {
    if (u.job !== 'taken') {
      const o = this.officers.find(q => q.u === u) ?? this.officers[0]; if (o) this.say(o.a, 'ours', true); if (u.cabin) { u.cabin.close(); u.cabin = null; u.shown = -1 } this.unblock(u); u.job = 'taken'; u.siren = false /* the horn key switches it on, see sirene.ts */; u.swap = 0; u.sees = false; this.bus.emit({ t: 'crime', what: 'steal', x: u.ride.x, z: u.ride.z, ride: u.ride })
      for (const q of this.officers) if (q.u === u) { q.u = null; if (q.role === 'back' || q.role === 'guard') { q.role = this.level > 1 ? 'chase' : 'leave'; q.t = q.hunt = 0 } } }
    if (u.dress) { u.dress.position.copy(u.ride.g.position); u.dress.quaternion.copy(u.ride.g.quaternion) } this.lights(u)
  }
  private unblock(u: Unit) { const b = u.block; if (!b) return; u.block = null; this.blocks.splice(this.blocks.indexOf(b), 1); for (const q of b.bars) q.b = null }

  /* ================= on foot ================= */
  private foot(o: Officer, dt: number) {
    const a = o.a, P = this.P, L = this.level, d = hypot(P.x - a.x, P.z - a.z), r = this.rng, t = this.t; o.t += dt; if (o.lent) { if (a.by !== null) return; if (!this.people.take(a, 'police')) return; o.lent = false; o.t = 0; o.pt = t; if (L > 1) o.role = 'chase' } if (o.pose === 'grab') o.pose = ''
    const arms = this.help.armed?.() ?? 0; if (L > 1 && (o.role === 'chase' || o.role === 'seek' || o.role === 'guard') && arms && o.sees && d < 30 && !this.yielded) { o.role = 'aim'; o.t = o.aimT = 0; this.say(a, 'gun', true) }
    if (o.fuss > t && L < 2 && d < 40 && (o.role === 'beat' || o.home)) { o.pose = o.fuss - t > 5.5 && d < 20 ? 'point' : ''; if (!P.ride && d > (o.pair ? 4 : 2.6) && o.jams < 2 /* a car in between: from here will do */) this.walk(o, P.x, P.z, L ? 1.7 : 1.25, dt); else this.face(o, dt); return } if (o.pose === 'point' && o.role !== 'guard') o.pose = ''
    switch (o.role) {
      case 'beat': {
        if (L > 1 && (o.sees || (d < 40 && this.fresh))) { o.role = 'chase'; o.t = 0; o.crumb = this.known; this.beatOn = false; this.say(a, 'stop'); return } const R = this.ring, n = R.length; if (L === 1 && o.sees && d < 26 && !this.done) { this.face(o, dt); if (d > 6 && d < 15 && !P.ride && !o.pair) this.walk(o, P.x, P.z, 1.1, dt); if (o.quiet < t && r.chance(dt * .5)) { o.quiet = t + 9; this.say(a, 'look') } return }
        if (d > 115 || this.hour > 23.2) { if ((o.hid += dt) > 1) { o.hid = 0; if (this.hidden(a.x, a.z, false)) { this.beatS = o.crumb % n; this.drop(o); return } } } const lead = o.pair ? this.officers.find(q => q !== o && q.role === 'beat' && !q.pair) : null; if (lead) { const h = lead.a.p.heading; let x = lead.a.x + cos(h) * .72 - sin(h) * .25, z = lead.a.z - sin(h) * .72 - cos(h) * .25; Q.x = x + sin(h) * .6; Q.z = z + cos(h) * .6; if (this.rides.block(Q, .32) || this.place.collide(Q, .32) || this.place.road(Q.x, Q.z).d < .1) { x = lead.a.x - sin(h) * .95; z = lead.a.z - cos(h) * .95 } const e = hypot(x - a.x, z - a.z); o.crumb = lead.crumb; if (e > .25) this.travel(o, x, z, min(2.4, .5 + e * 1.4), dt); else { a.v = toward(a.v, lead.a.v, dt * 3); this.walk(o, x + sin(h), z + cos(h), lead.a.v, dt) } return }
        const q = R[o.crumb % n]; if (hypot(q.x - a.x, q.z - a.z) < (o.shut > 0 ? 2.8 /* somebody parked on it */ : 1.3) || o.jams > 3) { o.crumb = (o.crumb + 1) % n; o.jams = 0; this.beatS = o.crumb } this.walk(o, q.x, q.z, 1.22, dt); return }
      case 'chase': this.chase(o, d, dt); return
      case 'seek': {
        if (this.fresh && d < 45) { o.role = 'chase'; o.hunt = 0; return } o.hunt += dt; const e = hypot(o.gx - a.x, o.gz - a.z); if (e > 1.3 && o.jams < 4) this.travel(o, o.gx, o.gz, e > 16 ? 4.6 : 3.1, dt); else { a.v = toward(a.v, 0, dt * 6); a.p.lookYaw = a.p.heading + sin(t * 2.1 + o.slot) * 1.1; if (r.chance(dt * .7)) { const w = this.ka + r.range(-1.3, 1.3), f = r.range(5, 9 + o.hunt * .6); o.gx = this.kx + sin(w) * f; o.gz = this.kz + cos(w) * f; o.jams = 0; a.p.lookYaw = null } } if (r.chance(dt * .12)) this.say(a, 'lost')
        if (o.u && o.hunt > 5 && L > 1) { o.role = 'back'; o.t = 0 } else if (o.hunt > 26) { this.say(a, 'quit'); o.role = o.u ? 'back' : 'leave'; o.t = o.hunt = 0; a.p.lookYaw = null } return }
      case 'aim': this.aim(o, d, arms, dt); return
      case 'guard': { const e = hypot(o.gx - a.x, o.gz - a.z); if (this.fresh && !P.ride && d < 16) { o.role = 'chase'; o.t = 0; return } if (e > .4) this.walk(o, o.gx, o.gz, 1.4, dt); else { a.v = 0; if (this.fresh && d < 45) { this.face(o, dt); o.pose = d < 24 ? 'point' : '' } else o.pose = '' } return }
      case 'back': {
        const u = o.u; if (!u || !u.out || this.rides.riding === u.ride) { o.u = null; o.role = L > 1 ? 'chase' : 'leave'; o.t = o.hunt = 0; return } if (L > 1 && this.fresh && !P.ride && d < 11 && u.job !== 'home') { o.role = 'chase'; o.t = 0; return } const R = u.ride, s = sin(R.heading), c = cos(R.heading), l = u.car ? (o.seat ? 1 : -1) * (u.size.hw + .42) : .5, x = R.x + c * l, z = R.z - s * l, e = hypot(x - a.x, z - a.z), dd = hypot(R.x - a.x, R.z - a.z)
        if (e < .75 || (dd < u.size.hl + .7 && o.t > 5) || (o.t > 9 && this.hidden(a.x, a.z, false))) { this.board(o); return } if ((dd > 60 && o.t > 4) || (o.jams > 5 && o.t > 9)) { o.u = null; o.role = L > 1 ? 'seek' : 'leave'; o.hunt = 0; return } // round the car, not through it
        const rx = (a.x - R.x) * c - (a.z - R.z) * s, rz = (a.x - R.x) * s + (a.z - R.z) * c; if (u.car && rx * l < 0 && abs(rz) < u.size.hl + .3) { const q = (rz > 0 ? 1 : -1) * (u.size.hl + .7); this.walk(o, R.x + c * clamp(rx, -1.2, 1.2) + s * q, R.z - s * clamp(rx, -1.2, 1.2) + c * q, L > 1 ? 4.6 : 1.8, dt) } else this.travel(o, x, z, L > 1 ? 4.8 : 1.8, dt); return }
      case 'leave': { if (L > 1 && o.sees && d < 40 && o.wind > 8) { o.role = 'chase'; o.t = 0; o.home = false; return } if (o.home) { if (hypot(o.gx - a.x, o.gz - a.z) < .6 || o.jams > 6) this.drop(o); else this.walk(o, o.gx, o.gz, 1.35, dt); return } o.hid += dt; if (o.hid > .5) { o.hid = 0; if ((d > 28 && this.hidden(a.x, a.z, false)) || d > 240) { this.drop(o); return } if (!o.hunt || o.jams > 3 || hypot(o.gx - a.x, o.gz - a.z) < 2.5) { const S = this.streets, w = o.hunt ? a.p.heading : atan2(a.x - P.x, a.z - P.z), any = (q: Turn[]) => (q.length ? r.pick(q) : null); o.hunt = 1; o.jams = 0; if (S.locate(a.x, a.z, false, w, L0, 60)) { if (S.onward(L0, 22, false, any) > 6 && S.locate(a.x, a.z, false, w + PI, L0, 60)) S.onward(L0, 22, false, any); S.at(L0, S0); o.gx = S0.x + cos(S0.a) * 2; o.gz = S0.z - sin(S0.a) * 2 } } } o.wind = min(30, o.wind + dt * .6); this.travel(o, o.gx, o.gz, 1.5, dt) }
    }
  }
  private chase(o: Officer, d: number, dt: number) {
    const P = this.P, a = o.a, r = this.rng, C = this.trail, on = this.fresh && (o.sees || this.t - o.saw < .6 || d < 6); o.wind -= dt * (a.v > 3 ? 1 : -.3); const puffed = o.wind < 0, top = this.yielded ? 2.6 : puffed || o.slip > 0 ? 2.4 : o.top; if (o.wind < -5) { this.say(a, 'tired'); o.wind = 9; o.pose = 'puff'; o.role = o.u ? 'back' : 'seek'; o.hunt = 14; o.t = 0; return } if (puffed) o.pose = a.v < 1 ? 'puff' : ''
    // a car beats two legs: back to ours
    if (P.ride && this.smoothV > 4.5 && d > 8 && o.t > .8) { if (o.u && o.u.out) { o.role = 'back'; o.t = 0; return } if (d > 40 && !on) { o.role = 'seek'; o.hunt = 6; o.gx = this.kx; o.gz = this.kz; return } }
    if (on) {
      const arm = P.ride?.car ? 1.75 : P.ride ? .95 : .85, k = min(.7, d / 9) * P.speed, s = o.slot, x = P.x + sin(P.heading) * k + sin(s) * arm, z = P.z + cos(P.heading) * k + cos(s) * arm, e = hypot(x - a.x, z - a.z); if (d > 3.5) { let w = atan2(a.x - P.x, a.z - P.z); for (const q of this.officers) if (q !== o && q.role === 'chase') { const g = wrap(w - q.slot); if (abs(g) < 1.2) w += (g < 0 ? -1 : 1) * (1.2 - abs(g)) * .5 } o.slot = w }
      o.crumb = this.known; o.hunt = 0; if (e > .3) this.travel(o, x, z, min(top, max(abs(P.speed) + .7, e * 3)), dt); else this.face(o, dt); if (d > 2.5 && r.chance(dt * .35)) this.say(a, 'stop'); return
    }
    o.crumb = max(o.crumb, C.from); if (o.crumb < this.known) { const k = o.crumb % Trail.N; if (hypot(C.x[k] - a.x, C.z[k] - a.z) < 1.4) o.crumb++; if (o.crumb + 40 < this.known) o.crumb = max(o.crumb, C.pick(a.x, a.z, this.known, 25)); this.travel(o, C.x[k], C.z[k], top, dt); return } o.role = 'seek'; o.hunt = 0; const w = this.ka + r.range(-.6, .6), f = r.range(5, 12); o.gx = this.kx + sin(w) * f; o.gz = this.kz + cos(w) * f
  }
  /** Drawn only because yours is out. First words, then a round into the ground, then in earnest. Never past other people. */
  private aim(o: Officer, d: number, arms: number, dt: number) {
    const a = o.a, P = this.P, r = this.rng; if (!arms || this.yielded || this.level < 2 || (!o.sees && this.t - o.saw > 1.6) || d > 40) { if ((o.aimT -= dt * 2) < 0 || !o.sees) { o.role = this.level > 1 ? 'chase' : 'leave'; o.pose = ''; o.t = o.hunt = 0; o.shots = 0 } return } o.pose = 'aim'; o.aimT = min(3, o.aimT + dt); this.face(o, dt, true); if (d > 22 && o.sees) this.walk(o, P.x, P.z, 1.6, dt, true); else if (d < 5) this.walk(o, a.x * 2 - P.x, a.z * 2 - P.z, 1.4, dt, true)
    const wait = arms > 1 || this.shotT > 0 ? .9 : 2.6; if (o.t < wait || !o.sees || abs(wrap(atan2(P.x - a.x, P.z - a.z) - a.p.heading)) > .15) return; let others = 0; for (const q of this.officers) if (q !== o && q.role === 'aim' && q.t > o.t) others++; if (others > 1) return; o.t = wait - TUNE.every * r.range(.8, 1.25) - others * .4; if (!this.line(a, P)) return
    const warn = o.shots++ === 0; this.stats.shots++; if (warn) this.say(a, 'warn', true); const p = clamp(TUNE.hit - d * .014 - abs(P.speed) * .035 - this.night * .1 - (P.ride?.car ? .15 : 0), .06, TUNE.hit), hit = !warn && r.chance(p), h = a.p.heading, y = this.place.h(a.x, a.z) + 1.42; A3.set(a.x + sin(h) * .62 - cos(h) * .08, y, a.z + cos(h) * .62 + sin(h) * .08); const off = hit ? 0 : r.range(.5, 1.3) * (r.chance(.5) ? 1 : -1)
    B3.set(P.x + cos(h) * off, this.place.h(P.x, P.z) + (warn ? 0 : hit ? 1.1 : r.range(.2, 1.7)), P.z - sin(h) * off); if (warn) B3.set(a.x + sin(h) * 3.5 + cos(h) * 1.6, this.place.h(a.x, a.z), a.z + cos(h) * 3.5 - sin(h) * 1.6); if (o.gun?.g.parent) { o.gun.fire(); o.gun.muzzle(A3, D3) } this.help.shot?.(A3, B3); if (hit) { this.stats.hits++; this.help.hurt?.(TUNE.shot * r.range(.8, 1.2), a) }
  }
  /** Nobody else in the line of fire, nor just behind it, and no children anywhere near. */
  private line(a: Actor, P: XZ) { const dx = P.x - a.x, dz = P.z - a.z, d = hypot(dx, dz) || 1; for (const q of this.people.near((a.x + P.x) / 2, (a.z + P.z) / 2, d / 2 + 14)) { if (q === a) continue; if (q.p.look.kid) return false; const f = ((q.x - a.x) * dx + (q.z - a.z) * dz) / d, e = abs((q.x - a.x) * dz - (q.z - a.z) * dx) / d; if (f > 0 && f < d + 8 && e < 1.1 + f * .03 && hypot(q.x - P.x, q.z - P.z) > .1) return false } return true }

  /** To somewhere further away: straight when that works, or else round by the streets and alleys. */
  private travel(o: Officer, x: number, z: number, want: number, dt: number) {
    const a = o.a, d = hypot(x - a.x, z - a.z); if (want > 2 && (o.role === 'chase' || o.role === 'seek') && this.help.over?.(a, x, z)) { o.way = false; o.wayT = 0; this.walk(o, x, z, want, dt); return } if ((o.wayT -= dt) <= 0 || (o.way && hypot(o.wx - a.x, o.wz - a.z) < 1.2)) {
      o.wayT = .55; o.way = d > 3 && (d > 34 || !corridor(this.place, a.x, a.z, x, z, .3)); const S = this.streets; if (o.way && (o.way = S.locate(a.x, a.z, false, null, L1, 60) && S.locate(x, z, false, null, L2, 60))) {
        S.extra.fill(0); if (S.route(L1, L2, false) === Infinity) o.way = false; else { S.lay(T0, L1, 30); let k = 0, run = 0; while (k < T0.n - 1 && run < 13) { run += hypot(T0.x[k + 1] - T0.x[k], T0.z[k + 1] - T0.z[k]); k++ } for (; k > 0; k -= 3) if (corridor(this.place, a.x, a.z, T0.x[k], T0.z[k], .3)) break; k = max(0, k); if (T0.n) { o.wx = T0.x[k]; o.wz = T0.z[k] } if (!T0.n || hypot(x - o.wx, z - o.wz) > d + 25) o.way = false } } }
    if (o.way) this.walk(o, o.wx, o.wz, want, dt); else this.walk(o, x, z, want, dt)
  }
  private face(o: Officer, dt: number, quick = false) { const a = o.a, P = this.P, w = atan2(P.x - a.x, P.z - a.z), k = dt * (quick ? 7 : 5); a.p.lookYaw = w; a.p.heading += clamp(wrap(w - a.p.heading), -k, k); a.v = toward(a.v, 0, dt * 7) }
  /** One step towards a point: past each other, round corners, never through a wall. `back`: keep facing the player. */
  private walk(o: Officer, tx: number, tz: number, want: number, dt: number, back = false) {
    const a = o.a, p = a.p, P = this.P; let dx = tx - a.x, dz = tz - a.z; const L = hypot(dx, dz) || 1; dx /= L; dz /= L; for (const q of this.officers) { if (q === o) continue; const ex = a.x - q.a.x, ez = a.z - q.a.z, e = ex * ex + ez * ez; if (e < 1 && e > 1e-5) { const s = Math.sqrt(e), k = ((1 - s) * 1.3) / s; dx += ex * k; dz += ez * k } }
    let w = atan2(dx, dz); if (o.sideT > 0) { o.sideT -= dt; w += o.side * 1.25 } a.v = toward(a.v, want, dt * (want > a.v ? 4.4 : 8)); const e = wrap(w - p.heading); if (!back) { p.lookYaw = null; const k = lerp(8, 5, clamp(a.v / 6)) * dt; p.heading += clamp(e, -k, k) } const v = a.v * (back ? 1 : clamp(cos(e) + .15, .12, 1)), h = back ? w : p.heading; Q.x = a.x + sin(h) * v * dt; Q.z = a.z + cos(h) * v * dt
    // round vehicles, ours and the player's
    for (const u of this.units) if (u.out && abs(u.ride.x - Q.x) < 3 && abs(u.ride.z - Q.z) < 3) for (const c of u.lumps) push(c.x, c.z, c.r + .2); const gx = Q.x - P.x, gz = Q.z - P.z, g = hypot(gx, gz), R = P.ride?.car ? 1.3 : this.held ? .5 : o.role === 'beat' ? 1.15 : .6; if (g < R && g > .01) { Q.x = P.x + (gx / g) * R; Q.z = P.z + (gz / g) * R }
    const bx = Q.x, bz = Q.z; if (o.shut < 8 && this.rides.block(Q, .27) && want < 2) { if ((o.shut += dt) >= 8) o.shut = 12; if (o.sideT <= 0) o.side = wrap(atan2(dx, dz) - atan2(bx - Q.x, bz - Q.z)) < 0 ? -1 : 1; o.sideT = max(o.sideT, .4) } else o.shut = max(0, o.shut - dt) /* parked in the way: along it to the nearer end, then on. No way round at all: they squeeze through */; this.place.collide(Q, .27); a.x = Q.x; a.z = Q.z
    if (this.t - o.pt > .55) { const got = hypot(a.x - o.px, a.z - o.pz), T = this.t - o.pt; if (T < 1.2 && want > 1 && got < want * T * .22 && L > 1) { if (!o.shut || o.jams > 2) o.side = -o.side; o.sideT = .45 + this.rng.next() * .5; o.jams++ } else if (got > want * T * .6) o.jams = max(0, o.jams - .5); o.px = a.x; o.pz = a.z; o.pt = this.t }
  }

  /* ================= caught ================= */
  private hands(dt: number) {
    const P = this.P, arm = P.ride?.car ? 2.35 : P.ride ? 1.5 : 1.35; let pull = 0, near = 0, one: Officer | null = null; for (const o of this.officers) if (o.slip > 0) o.slip -= dt; if (this.level > 1 && this.grace <= 0 && !this.law.held) for (const o of this.officers) { if (o.lent || (o.role !== 'chase' && !(this.yielded && o.role === 'aim'))) continue; if (hypot(o.a.x - P.x, o.a.z - P.z) < arm && (o.sees || this.fresh)) { if (o.slip > 0) continue; pull += pull ? .32 : .52; this.drag += .32; o.pose = 'grab'; near++; one = o } }
    const v = abs(P.speed); if (one && near === 1 && v > (P.ride ? 2.6 : 3.3)) { if ((this.tug += dt) > .85) { this.tug = 0; one.slip = 2.1; one.wind -= 5; one.pose = ''; one.a.p.do('stagger', .3, .08); one.a.v = 1 } } else this.tug = max(0, this.tug - dt * 2) // one pair of hands does not hold somebody who runs
    this.drag = min(.7, this.drag) * (P.ride ? 1 - smooth(2, 5, v) : 1); const fast = P.ride ? smooth(1, 3.4, v) : smooth(1.5, 6, v) * .78; this.grip = clamp(this.grip + (pull ? pull * (1 - fast) * (P.ride?.car ? .62 : 1) * (this.yielded ? 2.2 : 1) : -.65) * dt); if (this.grip >= 1) this.seize()
  }
  private seize() {
    const P = this.P, n = max(1, this.crimes), soft = this.yielded; this.held = true; this.heldT = 0; this.grip = this.drag = 1; this.kx = P.x; this.kz = P.z; this.stats.caught++; this.law.bill = { by: 'polisi', fine: Math.round((300000 + 75000 * n + (this.level > 3 ? 150000 : 0)) * (soft ? .6 : 1) / 5000) * 5000, hours: soft ? 3 : 6, ride: this.loot, crimes: n }
    let b: Officer | null = null, d = 1e9; for (const o of this.officers) { const q = hypot(o.a.x - P.x, o.a.z - P.z); if (q < d) { d = q; b = o } } if (b) this.say(b.a, soft ? 'give' : 'get', true); this.sayT = this.t + 1.5; for (const u of this.units) if (u.hunts) u.idle = 9
  }
  /** Two of them at your side, the rest do the paperwork. */
  private holding(dt: number) {
    const P = this.P, arm = P.ride?.car ? 2.5 : 1.6; this.drag = this.grip = 1; this.heldT += dt; let two = 0; for (const o of this.officers) if (!o.lent && o.role === 'chase' && two < 2 && hypot(o.a.x - P.x, o.a.z - P.z) < arm) { o.pose = 'grab'; two++; if (hypot(o.a.x - P.x, o.a.z - P.z) > (P.ride ? 1.3 : .7)) this.walk(o, P.x, P.z, .9, dt); else this.face(o, dt) } this.seenT = this.t; this.law.cool = 0; if (hypot(P.x - this.kx, P.z - this.kz) > 8) { this.free(); return } if (this.sayT < this.t && this.officers.length) { let b: Officer | null = null, d = 6; for (const o of this.officers) { const q = hypot(o.a.x - P.x, o.a.z - P.z) - this.rng.next(); if (q < d) { d = q; b = o } } if (b) { this.say(b.a, 'held', true); this.sayT = this.t + 1.5 } }
    if (this.heldT > TUNE.hold) { this.held = this.yielded = false; this.law.reset(); this.level = 0; this.stand(); this.grace = 4; this.bus.emit({ t: 'caught', by: 'polisi' }) }
  }

  /* ================= arms, and sound ================= */
  /** Call once per frame after the people have been drawn: a hand on the arm, a pistol held low and steady, out of breath. */
  gesture(dt: number) {
    for (const o of this.officers) { const p = o.a.p, on = o.pose !== '' && !p.sit && !o.lent; if (o.pose === 'aim' && !o.lent) { o.gun ??= new Held('pistol'); if (!o.gun.g.parent) o.gun.take(p) } else if (o.gun?.g.parent && (o.w < .35 || o.lent)) o.gun.drop(); if (o.gun?.g.parent) o.gun.update(dt); if (o.lent) { o.w = 0; continue } o.w = toward(o.w, on ? 1 : 0, dt * 4.5); if (o.pose) o.last = o.pose; if (o.w < .02 || !o.last) continue; const G = ARMS[o.last], k = o.w * o.w * (3 - 2 * o.w); for (let i = 0; i < G.length; i += 5) { Q4.setFromEuler(E4.set(G[i + 1], G[i + 2], G[i + 3], G[i + 4] ? 'ZXY' : 'YXZ')); const b = p.bones[G[i]]; if (!b) continue; if (G[i] < 5) { QI.identity().slerp(Q4, k); b.quaternion.multiply(QI) } else b.quaternion.slerp(Q4, k) } }
  }
  /** The siren: three notes that fall, like the call of a bird up in the orchards; and the whistle. Give it the context of audio.ts once it exists. */
  sound(c: AudioContext | undefined, volume: number, dt: number, facing = 0) {
    if (!c) return; if (!this.tone) { const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(), w = c.createOscillator(), wg = c.createGain(); o.type = 'square'; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = .8; g.gain.value = wg.gain.value = 0; w.type = 'triangle'; w.frequency.value = 2650; o.connect(f).connect(g).connect(p); w.connect(wg).connect(p); p.connect(c.destination); o.start(); w.start(); this.tone = { o, g, p, w, wg } }
    let d = 1e9, x = 0, z = 0; for (const u of this.units) if (u.siren && u.hunts && u.ride.driver) { const q = hypot(u.ride.x - this.P.x, u.ride.z - this.P.z); if (q < d) { d = q; x = u.ride.x; z = u.ride.z } } const T = this.tone, t = c.currentTime; this.toneT = (this.toneT + dt) % 1.5; const s = this.toneT, n = s < .22 ? 988 : s < .44 ? 880 : s < .8 ? 740 : 0, k = d < 200 ? volume * .05 * smooth(200, 12, d) : 0
    if (n) T.o.frequency.setTargetAtTime(n, t, .012); T.g.gain.setTargetAtTime(n ? k : 0, t, .02); if (d < 200) T.p.pan.setTargetAtTime(clamp(-sin(wrap(atan2(x - this.P.x, z - this.P.z) - facing)) * .8, -.8, .8), t, .1); this.whistle = max(0, this.whistle - dt); T.w.frequency.value = 2650 + sin(this.t * 190) * 90; T.wg.gain.setTargetAtTime(this.whistle > 0 ? volume * .035 * smooth(60, 8, this.closest()) : 0, t, .012)
  }
}
let MODEL: Model | null = null, BAR: { foot: THREE.BufferGeometry; left: THREE.BufferGeometry; right: THREE.BufferGeometry } | null = null
const A2 = { x: 0, z: 0, a: 0 }, QI = new THREE.Quaternion(), push = (x: number, z: number, r: number) => { const dx = Q.x - x, dz = Q.z - z, d = hypot(dx, dz); if (d < r && d > 1e-4) { Q.x = x + (dx / d) * r; Q.z = z + (dz / d) * r } }
/** In front of the post, where units go when nobody needs them. */
const WAIT: XZ = (() => { const s = SITES.find(q => q.id === 'police'); if (!s) return { x: 0, z: 0 }; let x = 0, z = 0; for (const q of s.p) { x += q[0] / s.p.length; z += q[1] / s.p.length } return { x: x + s.front[0] * 26, z: z + s.front[1] * 26 } })()
/** Per joint: bone, x, y, z, shoulder order. Bones below 5 are added to the pose, arms replace it. */
const ARMS: Record<Exclude<Arm, ''>, number[]> = {
  grab: [8, -1.2, .2, -.1, 1, 9, -.42, .1, 0, 0, 5, -.85, -.2, .15, 1, 6, -.75, -.1, 0, 0],
  aim: [2, .06, 0, 0, 0, 8, -1.42, .22, .06, 1, 9, -.16, 0, 0, 0, 10, 0, 0, 0, 0, 5, -1.36, -.42, -.16, 1, 6, -.34, 0, 0, 0, 7, 0, 0, 0, 0],
  point: [8, -1.5, .05, -.12, 1, 9, -.1, 0, 0, 0, 10, 0, 0, 0, 0],
  puff: [1, .42, 0, 0, 0, 2, .3, 0, 0, 0, 3, -.35, 0, 0, 0, 8, -.95, 0, -.16, 1, 9, -.12, 0, 0, 0, 5, -.95, 0, .16, 1, 6, -.12, 0, 0, 0],
}
