import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Rng, clamp, lerp, smooth } from '../util'
import { Person } from '../people'
import type { CastLook } from '../cast'
import { casting } from './casting'
import { ucap } from './ucapan'
import type { Panggang } from './bara'
import type { Actor, Bus, Event, Now, People, Place, Shop, Spot, XZ } from './types'
import { Dish, Nav, Stall, TRADES, Trade, demand, gap, gates, isOpen, tradeFor } from './shops'

/* ------------------------------------------------------------------ *
 *  People at work in shops, and the people who come to buy.           *
 *  Near the player everybody is real: one line, one keeper, seats.    *
 *  Further away a shop is only a few numbers and still figures, and   *
 *  the numbers become people again when you come closer.              *
 * ------------------------------------------------------------------ */
/** Names of poses in poses.ts. '' is plain standing or sitting. */
export type Pose = '' | 'lean' | 'serve' | 'wipe' | 'stir' | 'count' | 'phone' | 'yawn' | 'shutter' | 'browse' | 'order' | 'payCash' | 'payPhone' | 'takeBag' | 'carryPlate' | 'carryGlass' | 'eat' | 'drink' | 'sitTalk'
/** A finished meal of the player: the place where energy and body can hook in later. */
export type Meal = { shop: Shop; item: string; price: number; drink: boolean; sitting: boolean }
/** target: what the hands go to, for example the plate. bare: plates and bags are drawn here, not by the pose. */
export type PoseHint = { target: THREE.Vector3 | null; bare: boolean }
export type Say = { who: Actor | null; text: string; t: number }

const WAKE = 45, SLEEP = 52, FULL = 35, SEEN = 230, ME = 'life', TAU = Math.PI * 2
const wrap = (a: number) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI }
const rp = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.')
const LEFT = 7, HAND = 10, BONES = 21, NONE = 0, PLATE = 1, CUP = 2, BAG = 3

/* ---------------- what they say ---------------- */
const T = {
  hello: ['Monggo.', 'Cari apa?', 'Iya, gimana?', 'Sebentar, tangannya basah.', 'Monggo, dipilih.', 'Mau yang mana?', 'Nggih?', 'Sik, tak lap dulu.'], usual: ['Yang biasa?', 'Biasa ya. Nggak usah bilang.', 'Kemarin kok nggak kelihatan?', 'Sudah tak siapin separuh.'],
  want: ['Satu ya.', 'Bungkus ya.', 'Pedasnya dikit. Dikit banget.', 'Yang cepat jadi apa?', 'Kayak kemarin.'], slow: ['Hmm. Bentar.', 'Yang enak apa ya?', 'Tadi mau apa ya...', 'Kalau yang itu apa?'], all: ['Enak semua.', 'Ya yang di menu.', 'Santai. Yang antre nggak.'],
  cash: ['Ada kembalian?', 'Uang besar, maaf ya.', 'Pas nih.'], phone: ['QR-nya yang mana?', 'Sudah masuk belum?', 'Sinyalnya muter terus.'], paid: ['Belum bunyi. Nah, bunyi.', 'Kembaliannya permen ya.', 'Pas. Suwun.', 'Suwun, hati-hati.', 'Nuwun.', 'Receh semua. Alhamdulillah.', 'Kurang lima ratus? Yo wis.', 'Suwun, kapan-kapan lagi.'],
  long: ['Panjang amat. Besok aja.', 'Nggak jadi lapar.', 'Antre segini buat apa.'], late: ['Kelamaan. Tak tinggal dulu.', 'Keburu tutup kantornya.'], jam: ['Siapa sih yang parkir di sini?', 'Lho, kasirnya ketutupan mobil.', 'Parkirnya niat banget.'], shut: ['Tutup dulu. Besok buka, kalau niat.', 'Habis, besok lagi ya.'], pulang: ['Sudah tutup, lho.', 'Pintunya nunggu Sampeyan.', 'Monggo, besok jam enam buka lagi.', 'Lampunya jangan ditungguin.'], last: ['Terakhir ini, Mas, terus tutup.', 'Habis ini tutup. Sampeyan yang terakhir.'], wet: ['Kuahnya nambah sendiri.', 'Cepat, keburu jadi sup.', 'Bungkus aja, wis.', 'Untung ini memang berkuah.'], yawn: ['Hoahm.', 'Dua jam lagi. Dua jam itu lama.'],
  chat: ['Sepi ya.', 'Sepi. Parkirnya yang ramai.', 'Katanya mau ditertibkan.', 'Dari dulu juga katanya.', 'Tempatmu laku?', 'Laku dilihat.'], table: ['Vila baru lagi di atas.', 'Airnya dari mana?', 'Nah, itu.', 'Macetnya sampai mana tadi?', 'Sampai sini.', 'Besok libur?', 'Yang libur turisnya.'],
  rain: ['Numpang neduh ya.', 'Jemuran belum diangkat.', 'Tadi panas, lho.'], what: ['Eh, ada apa itu?', 'Lho, lho, lho.', 'Punya siapa itu?'], hide: ['Masuk, masuk.', 'Aku nggak lihat apa-apa.'], out: ['Woi! Ada apa?', 'Hei! Jangan di sini!'], run: ['Bayarnya nanti ya!', 'Pulang, pulang!'], you: ['Mas, giliran sampean.', 'Lho, jadi pesan nggak?'],
}

/* ---------------- somebody Life moves ---------------- */
class Body {
  way: number[] = []; i = 0; face = NaN; pace = 1.3; hurry = 1; lat = 0; stuck = 0; best = 1e9; tries = 0; ghost = 0; walls = true; /** close enough to the end of the way */ slack = .05
  pose: Pose = ''; pt = 0; talk = false; readonly hint: PoseHint = { target: null, bare: true }; yaw: number | null = null; has = NONE; dish: THREE.Vector3 | null = null
  /** 0 stands, 1 sits */ low = 0; down = false; seatY = .42; floor = 0
  dist = 0; acc = 0; snap: Float32Array | null = null; mix = 1; pend = false; n = 0
  constructor(public a: Actor) {}
  act(p: Pose) { if (p === this.pose) return; this.pose = p; this.pt = 0; this.pend = true }
  get there() { return this.i >= this.way.length }
}
type Step = 'come' | 'line' | 'order' | 'make' | 'pay' | 'take' | 'go' | 'sit' | 'hold' | 'eat' | 'rise' | 'shelter' | 'leave' | 'back' | 'gone'
class Guest extends Body {
  d: Desk | null = null; step: Step = 'come'; t = 0; max = 60; cast = -1; seat = -1; dry = -1; lead: Guest | null = null; mates: Guest[] = []; item: Dish | null = null
  usual = false; slow = false; cash = true; patience = 60; meal = 0; next = 0; fear = 0; nerve = 14; fx = 0; fz = 0; far = 0; home: Spot | null = null; me = false; place = -1; waited = 0; lag = 0; /** noticed that it rains into the soup */ basah = false; flee = false; /** gets up to join the chase */ join = false
  to(s: Step, max: number) { this.step = s; this.t = 0; this.max = max; this.slack = s === 'come' || s === 'leave' || s === 'back' ? .7 : .05 }
}
type Job = 'off' | 'work' | 'look' | 'duck' | 'out' | 'chase' | 'in' | 'arrive' | 'lift' | 'close' | /** shutting real doors, turning the key */ 'kunci' | 'gembok' | 'home'
class Keeper extends Body { job: Job = 'off'; t = 0; max = 9; idle = 0; chat: Desk | null = null; calm = 0; fx = 0; fz = 0 }

/** One shop while the game runs. */
/** A cart with a grate and sate on the menu: the seller of sate works here, whatever its name is and wherever it stands. */
const grills = (s: Stall) => s.kind === 'gerobak' && (/\bsate\b/i.test(s.name) || /^sate\b/i.test(s.menu[0]?.name ?? ''))
/** Straight behind the middle of a cart. The keeper himself is turned towards whoever is served, the grate is not. */
const behind = (s: Stall) => { const [A, B] = s.solid ?? [], k = s.keeper; if (!A || !B) return { x: k.x, z: k.z, a: k.a }; const a = Math.atan2(A.z - B.z, B.x - A.x), x = (A.x + B.x) / 2 - Math.sin(a) * .78, z = (A.z + B.z) / 2 - Math.cos(a) * .78; return gap({ x, z }, k) < .3 ? { x, z, a } : { x: k.x, z: k.z, a: k.a } }
class Desk {
  line: Guest[] = []; taken: (Guest | null)[]; dry: (Guest | null)[]; gate: (XZ | null)[] = []; wings: number[][] = []; scout = 0; wait = 0; k: Keeper | null = null; trade: Trade
  phase = 0; pt = 0; pmax = 0; next = 0; dist = 1e9; awake = false; ready = false; state: 'shut' | 'open' | 'closing' = 'shut'; st = 0; roll = 1; sold = 0; /** a vehicle stands where people pay */ jam = false; jamT = 0; mate: Desk | null = null; tick = 0; drawn = -1; lost = 0; due = 0; /** too far off to be seen when it was last looked at */ away = true; /** its doors are where they belong at once: nobody saw them move */ snap = true
  /** who was there when it was last looked at: numbers of the cast, or -1 */ farSeat: Int16Array; farLine: Int16Array
  constructor(public s: Stall, public id: number) { this.trade = tradeFor(s); this.taken = s.seats.map(() => null); this.dry = (s.shelter ?? []).map(() => null); this.farSeat = new Int16Array(s.seats.length).fill(-1); this.farLine = new Int16Array(s.queue.length + 1).fill(-1) }
}
type Cast = { a: Actor; busy: boolean; fav: number }

const M = new THREE.Matrix4(), QA = new THREE.Quaternion(), V = new THREE.Vector3(), V1 = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color(), P0: XZ = { x: 0, z: 0 }
const paint = (g: THREE.BufferGeometry, c: string) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
const tube = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: string, n = 8) => paint(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y, z), c)

export class Life {
  /** The host sets this to `strike` from poses.ts: it puts a named pose on top of a person who was just updated. */
  pose: ((p: Person, name: Pose, dt: number, o: PoseHint) => unknown) | null = null
  /** The player finished something. Energy and body strength belong here later. */
  onMeal: ((m: Meal) => void) | null = null
  /** Asked before the player pays; false means not enough money. */
  pay: ((price: number) => boolean) | null = null
  /** Called when the player has stood up from a seat: put the player there. */
  onStand: ((s: Spot) => void) | null = null
  /** What the two keys are called, for `hint`: the one that orders and sits down, and the one that turns the menu. */
  keys = { use: () => 'E', choose: () => 'Q' }
  /** Small talk close to the player, for bubbles over heads. The same lines are in `says` while t > 0. */
  onSay: ((who: Actor, text: string) => void) | null = null
  says: Say[] = Array.from({ length: 5 }, () => ({ who: null, text: '', t: 0 }))
  /** 0 is Monday. Moves on at midnight. */
  day = 4
  stats = { served: 0, byHour: new Array<number>(24).fill(0), turned: 0, gaveUp: 0, forced: 0, longest: 0, arrived: 0, late: '' }
  desks: Desk[]; guests: Guest[] = []
  private nav: Nav; private cast: Cast[] = []; private seen: Uint8Array; private frame = 0; private last = -1; /** the player was put somewhere else in this step */ private cut = false; private wasX = 1e9; private wasZ = 0; private others: Actor[] = []; private lent: { k: number; t: number }[] = []; private askT = 0; private sayT = 0; private now!: Now; private choosing = 0; private first = true; private n = 0
  private ex = 0; private ez = 0; private vx = 0; private vz = 1
  private bx = new Float32Array(160); private bz = new Float32Array(160); private bv = new Float32Array(160); private bh = new Float32Array(160); private bo: (object | null)[] = new Array(160).fill(null); private bn = 0
  /** how bad things are out there, from Heat */ private hot = 0
  /** Keepers and regular customers: they come back by themselves after a fight, and are never picked from the street. */ private staff = new Set<Actor>()
  private bodies: Body[] = []; private props: THREE.InstancedMesh[]; private figs: THREE.InstancedMesh[]; private covers: THREE.InstancedMesh; private figT = 0; private bag = new THREE.Color()
  /** The player as a customer. */
  private me: Guest; private tail = 0; private item = 0; private chosen = new Int8Array(0); private known: Uint8Array

  /** Somebody who is here for company and not for the food: not asked to come and buy. */ settled: ((a: Actor) => boolean) | null = null
  constructor(scene: THREE.Object3D, private place: Place, private people: People, shops: Shop[], private bus: Bus, private rng: Rng, count = 26) {
    const r = rng; this.nav = new Nav(place); this.desks = shops.map((s, i) => new Desk(s as Stall, i)); for (const d of this.desks) this.nav.add(d.s); this.seen = new Uint8Array(count * Math.max(1, shops.length)); this.known = new Uint8Array(shops.length); this.chosen = new Int8Array(shops.length).fill(-1)
    for (const d of this.desks) { let b = 6; for (const o of this.desks) { const q = gap(d.s.keeper, o.s.keeper); if (o !== d && q < b) { b = q; d.mate = o } } d.tick = d.s.daun ? 1 : r.range(0, 6) }
    // a small town: the same faces come back, and most have a place where they are known
    const kota = shops.filter(s => !(s as Stall).daun).length; for (let i = 0; i < count; i++) { const look = casting.regular(i); const a = people.add(look, { x: 9000 + i * 4, z: 9000, a: 0 }); people.take(a, ME); this.staff.add(a); a.p.g.visible = false; const fav = kota ? r.int(0, kota - 1) : 0; this.cast.push({ a, busy: false, fav }); if (kota && !look.kid) this.seen[i * shops.length + fav] = r.int(3, 9) }
    this.me = new Guest({ p: null as unknown as Person, x: 0, z: 0, v: 0, by: null, brave: 1 }); this.me.me = true; this.me.step = 'gone'; this.me.cash = false
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), inst = (g: THREE.BufferGeometry, n: number, shade = false, m: THREE.Material = mat) => { const o = new THREE.InstancedMesh(g, m, n); o.setColorAt(0, COL.set('#fff')); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = shade; o.receiveShadow = true; o.userData.dynamic = true; scene.add(o); return o }
    const plate = mergeGeometries([tube(.055, .115, .025, 0, .012, 0, '#f4f1e6', 12), tube(.085, .05, .04, 0, .04, 0, '#c98a3a', 8), tube(.03, .02, .03, .04, .06, .02, '#6d9a3a', 5)]), cup = mergeGeometries([tube(.028, .036, .1, 0, .05, 0, '#e9e2d2', 8), tube(.031, .031, .006, 0, .098, 0, '#7a4524', 8)]), sack = mergeGeometries([paint(new THREE.BoxGeometry(.2, .2, .11).translate(0, -.24, 0), '#ffffff'), paint(new THREE.BoxGeometry(.13, .14, .02).translate(0, -.09, 0), '#ffffff')])
    this.props = [inst(plate, 40), inst(cup, 40), inst(sack, 40)]
    const top = [tube(.15, .19, .52, 0, 1.17, 0, '#ffffff', 8), tube(.05, .04, .5, .23, 1.13, .04, '#f2f0ec', 5), tube(.05, .04, .5, -.23, 1.13, .04, '#f2f0ec', 5), tube(.05, .05, .1, 0, 1.47, 0, '#b98a68', 6), paint(new THREE.SphereGeometry(.105, 8, 6).translate(0, 1.59, .01), '#c0906c'), paint(new THREE.SphereGeometry(.115, 8, 5, 0, TAU, 0, 1.7).translate(0, 1.61, -.012), '#2a211c')], leg = (x: number) => tube(.06, .085, .9, x, .47, 0, '#4a4a52', 6)
    const lap = (x: number) => [paint(new THREE.CylinderGeometry(.075, .085, .44, 6).rotateX(Math.PI / 2).translate(x, .92, .22), '#4a4a52'), tube(.055, .07, .46, x, .68, .44, '#4a4a52', 6)]
    this.figs = [inst(mergeGeometries([...top, leg(.09), leg(-.09)]), 160), inst(mergeGeometries([...top, ...lap(.1), ...lap(-.1)]), 160)]
    const slats = [paint(new THREE.BoxGeometry(1, 1, .7).translate(0, -.5, 0), '#8a9094')]; for (let i = 0; i < 14; i++) slats.push(paint(new THREE.BoxGeometry(1, 1 / 14 - .012, 1).translate(0, -(i + .5) / 14, 0), '#ffffff')); this.covers = inst(mergeGeometries(slats), Math.max(1, shops.length), true)
    bus.on(e => this.hear(e))
  }

  /* ================= for the player ================= */
  /** The open or shut shop the player could buy from right here. */
  near(max = 3): Desk | null { const p = this.now?.player; if (!p || p.ride) return null; let b: Desk | null = null, bd = max; for (const d of this.desks) { if (d.dist > 30) continue; let q = gap(p, d.s.serve); for (const l of d.line) if (!l.me) q = Math.min(q, gap(p, l.a) + .6); if (q < bd) { bd = q; b = d } } return b }
  /** True while Life moves the player: sitting down, sitting, standing up. Do not run Player.update then. */
  get busy() { return this.me.low > 0 || this.me.down }
  get seat(): XZ { return this.me.a }
  get holding() { return this.me.has ? this.me.item?.name ?? '' : '' }
  /** Looks one further on the menu. */
  browse(step = 1) { const d = this.near(); if (d) this.chosen[d.id] = (this.pick(d) + step + d.s.menu.length) % d.s.menu.length }
  private pick(d: Desk) { return this.chosen[d.id] < 0 ? 0 : this.chosen[d.id] }
  /** Joins the line. Without `item` it is the usual one, or what `browse` stopped at. The text is what to tell the player. */
  order(shop: Shop, item = -1): string {
    const d = this.desks.find(q => q.s === shop || q.s.id === shop.id), g = this.me; if (!d || !this.now) return ''; if (g.step !== 'gone' || this.busy) return g.d === d ? 'Sudah pesan. Sabar.' : 'Satu-satu.'
    if (d.state !== 'open' || !d.k) return `Tutup. Buka jam ${this.clock(d.s.open[0])}.`; if (d.k.job === 'chase') return 'Penjualnya lagi ikut ngejar.'; if (g.has) return 'Habiskan dulu yang di tangan.'; if (d.line.length > d.s.queue.length) return 'Antrenya penuh.'
    if (item >= 0) this.chosen[d.id] = item % d.s.menu.length; this.item = this.pick(d); g.item = d.s.menu[this.item]; this.sync(); g.d = d; g.to('line', 1e9); g.waited = 0; g.seat = -1; g.place = -1; g.usual = this.known[d.id] > 2; d.line.push(g); d.lost = 0
    return d.line.length > 1 ? `Antre, nomor ${d.line.length}.` : `${g.item.name}. ${d.s.boss?.name ?? 'Penjualnya'} dengar.`
  }
  /** What the keeper answers to your order, when he knows you: detail/warung.ts */ sapa: ((s: Shop, item: Dish) => readonly string[] | null) | null = null; /** has nobody said this for a while? detail/bersama.ts */ segar: ((line: string) => boolean) | null = null
  /** The keeper offers this one himself: it stands first on the board. `kali`: how often you have bought here before; item -1: only that. */
  tawarkan(shop: Shop, item: number, kali: number) { const d = this.desks.find(q => q.s === shop); if (!d) return; this.known[d.id] = Math.min(250, kali); this.chosen[d.id] = item }
  /** Somebody goes and buys again: at `shop` if it is near and open, otherwise at the next one of these trades. A customer like any other from then on. */
  beliLagi(a: Actor, shop: string, trades: readonly string[], far = 45): boolean {
    let b: Desk | null = null, bd = far; for (const d of this.desks) { if (d.state !== 'open' || !d.awake || !d.k || d.line.length > d.s.queue.length || (d.s.id !== shop && !trades.includes(d.trade))) continue; const q = gap(a, d.s.door) - (d.s.id === shop ? 25 : 0); if (q < bd) { bd = q; b = d } } if (!b) return false
    const g = new Guest(a); if (!this.nav.path(a, b.s.door, g.way, null, false, 4000) || !this.people.take(a, ME)) return false; g.home = { x: a.x, z: a.z, a: a.p.heading }; this.setUp(g); g.d = b; g.patience = 90; g.to('come', 60); return true
  }
  /** The closest free seat within reach. */
  private spot(): [Desk, number] | null {
    const p = this.now?.player; if (!p || p.ride) return null; let b: [Desk, number] | null = null, bd = 1.3; for (const d of this.desks) if (d.awake && d.dist < 20) for (let i = 0; i < d.taken.length; i++) { const e = d.gate[i]; if (d.taken[i] || !e) continue; const q = Math.min(gap(p, d.s.seats[i]), gap(p, e) + .1); if (q < bd) { bd = q; b = [d, i] } } return b
  }
  /** Sits down on the closest free seat within reach. False when there is none. */
  sitDown(): boolean {
    const g = this.me, b = this.busy ? null : this.spot(); if (!b) return false; const [d, bi] = b;if (g.step !== 'gone') this.drop(g); this.sync(); d.taken[bi] = g; g.d = d; g.seat = bi; g.to('sit', 9); g.down = true; g.floor = this.place.h(d.gate[bi]!.x, d.gate[bi]!.z); g.seatY = d.s.seats[bi].y; g.way = [d.s.seats[bi].x, d.s.seats[bi].z]; g.i = 0; g.meal = 0; return true
  }
  /** Gets up. `onStand` is called with the place to stand when it is done. */
  standUp(): boolean { const g = this.me; if (!g.down) return false; g.down = false; g.to('rise', 9); return true }
  /** Ends whatever the player is doing here, at once: before the host puts them somewhere else (caught, jumped, scene change). */
  quit() {
    const g = this.me, d = g.d; if (!this.busy || !d) { g.down = false; g.low = 0; this.drop(g); return }
    const q = d.s.seats[g.seat], e = d.gate[g.seat] ?? q; g.down = false; g.low = 0; g.a.x = e.x; g.a.z = e.z; g.way.length = g.i = 0; g.hint.target = null; this.drop(g); g.act(''); this.show(g, .02); if (g.has) g.meal = 40; this.onStand?.({ x: e.x, z: e.z, a: q.a })
  }
  /** The one key: order, sit down or get up, whatever fits. False when there is nothing to do here. */
  use(): string | false { if (this.me.down) return this.standUp() && ''; if (this.me.has && this.me.item?.here && this.sitDown()) return ''; const d = this.near(); if (d && this.me.step === 'gone') return this.order(d.s); return this.sitDown() && '' }
  /** What to show at the bottom of the screen, as pairs of key and words for Hud.hint. */
  hint(): string[] {
    const g = this.me, d = g.d, E = this.keys.use(), Q = this.keys.choose(); if (g.down) return g.has ? ['', g.item!.name, E, 'berdiri'] : [E, 'berdiri']; if (g.low > 0) return []
    if (d && g.step === 'line') { const i = d.line.indexOf(g); return ['', i > 0 ? `Antre nomor ${i + 1}` : gap(g.a, d.s.serve) > 2.2 ? 'Giliranmu. Maju.' : 'Giliranmu'] } if (d && g.step === 'order') return ['', `Pesan ${g.item!.name}`]; if (d && g.step === 'make') return ['', `${g.item!.name} lagi dibuat`]; if (d && g.step === 'pay') return ['', `Bayar ${rp(g.item!.price)}`]
    if (g.has && g.item?.here) return this.spot() ? [E, `duduk, makan ${g.item.name}`] : ['', `${g.item.name} di tangan. ${this.desks.some(q => q.awake && q.dist < 20 && q.taken.some((t, i) => !t && q.gate[i])) ? 'Cari tempat duduk.' : 'Dimakan sambil berdiri saja.'}`]
    const n = this.near(); if (n) { if (n.state !== 'open') return ['', `${n.s.name} tutup. Buka jam ${this.clock(n.s.open[0])}.`]; if (n.k?.job === 'chase') return ['', 'Penjualnya lagi ikut ngejar.']; const m = n.s.menu[this.pick(n)]; return [E, `pesan ${m.name}, ${rp(m.price)}`, Q, 'menu lain'] } return this.spot() ? [E, 'duduk'] : []
  }
  private clock(h: number) { h = ((h % 24) + 24) % 24; return `${Math.floor(h)}${h % 1 ? '.' + String(Math.round((h % 1) * 60)).padStart(2, '0') : ''}` }
  private sync() { const p = this.now.player, a = this.me.a; a.p = p.person; if (!this.busy) { a.x = p.x; a.z = p.z; a.v = p.speed } }

  /* ================= every frame ================= */
  update(dt: number, now: Now) {
    this.now = now; this.frame++; dt = Math.min(dt, .1); const p = now.player; if (this.last >= 0 && now.hour < this.last - 12) this.day++; const jump = Math.abs(now.hour - this.last); if (this.last >= 0 && jump > .2 && jump < 23.8) this.settleDown(); this.last = now.hour; this.sync()
    const eye = Person.eye; this.vx = Math.sin(p.heading); this.vz = Math.cos(p.heading); this.ex = p.x; this.ez = p.z; if (eye) { const dx = p.x - eye.x, dz = p.z - eye.z, L = Math.hypot(dx, dz); if (L > .4 && L < 14) { this.vx = dx / L; this.vz = dz / L; this.ex = eye.x; this.ez = eye.z } }
    if ((this.askT -= dt) < 0) { this.askT = .25; this.others.length = 0; this.fetch(); for (const a of this.people.near(p.x, p.z, 32)) if (a.by !== ME && this.others.length < 60) this.others.push(a) }
    this.sayT -= dt; for (const s of this.says) if (s.t > 0 && (s.t -= dt) <= 0) s.who = null; this.choosing -= dt
    this.cut = Math.hypot(p.x - this.wasX, p.z - this.wasZ) > 40; this.wasX = p.x; this.wasZ = p.z; let hired = this.first ? 99 : this.cut ? 12 : 1; for (const d of this.desks) { d.dist = gap(p, d.s.serve); if (d.s.siap && !d.s.siap()) { d.s.daun?.hide(); if (d.awake && this.home(d)) this.sleep(d); d.away = d.snap = true; continue } const open = isOpen(d.s, now.hour); if (!d.k && d.dist < WAKE + 14 && hired > 0) { hired--; this.hire(d) } if (d.awake && d.dist > SLEEP && this.home(d)) this.sleep(d); if (!d.awake) { this.farTick(d, dt, open); if (d.dist < WAKE && d.k) this.wake(d, open) } }
    this.collect(); for (const d of this.desks) { if (d.awake) { this.trade(d, dt); this.keep(d, dt) } if (d.s.daun && !(d.s.siap && !d.s.siap())) this.daun(d, dt) }
    for (let i = this.guests.length; i-- > 0;) { const g = this.guests[i]; if (g.step !== 'gone') this.live(g, dt); if (g.step === 'gone') { this.guests[i] = this.guests[this.guests.length - 1]; this.guests.pop() } }
    this.player(dt); this.draw(dt); this.first = false
  }
  /** Real doors: open while the shop is, shut behind the last one who leaves. */
  private daun(d: Desk, dt: number) {
    const D = d.s.daun!, k = d.k, j = k?.job, want = d.state === 'open' ? 0 : d.state === 'closing' ? (j === 'home' || j === 'gembok' || (j === 'kunci' && k!.there) ? 2 : 0) : k && ((j === 'arrive' && (gap(k.a, D.luar) < 2.4 || D.inside(k.a))) || j === 'lift' || j === 'in') ? 0 : 1
    d.roll = D.update(dt, want, this.bn, this.bx, this.bz, d.snap || this.first || this.cut, d.state === 'open'); d.snap = false
  }
  /** Everybody who takes up room near the player. */
  private collect() {
    let n = 0; const put = (o: object, x: number, z: number, v: number, h: number) => { if (n < 160) { this.bo[n] = o; this.bx[n] = x; this.bz[n] = z; this.bv[n] = v; this.bh[n++] = h } }
    for (const g of this.guests) if (g.step !== 'gone') put(g, g.a.x, g.a.z, g.a.v, g.a.p.heading); for (const d of this.desks) if (d.awake && d.k && d.k.job !== 'off') put(d.k, d.k.a.x, d.k.a.z, d.k.a.v, d.k.a.p.heading)
    for (const a of this.others) if (a.by !== ME) put(a, a.x, a.z, a.v, a.p.heading); const p = this.now.player; if (!p.ride) put(this.me, this.me.a.x, this.me.a.z, p.speed, p.heading); for (let i = n; i < this.bn; i++) this.bo[i] = null; this.bn = n
  }
  /** Can the player see somebody there, or could he a moment ago? main.ts sets it, see engine/unseen.ts. */ hid: ((x: number, z: number, wide?: number) => boolean) | null = null
  private unseen(x: number, z: number, far = 44) { if (this.hid && far < 1e6) return this.hid(x, z); const dx = x - this.ex, dz = z - this.ez, L = Math.hypot(dx, dz); return L > far || (L > 6 && (dx * this.vx + dz * this.vz) / L < .38) }
  private say(b: Body, list: readonly string[], p = 1) {
    if (b.dist > 15 || this.sayT > 0 || !this.rng.chance(p) || (b as Guest).me) return; if (this.segar) list = list.filter(this.segar); if (!list.length) return; for (const s of this.says) if (s.who === b.a) return; for (const s of this.says) if (s.t <= 0) { s.who = b.a; s.text = this.rng.pick(list); s.t = 1.5 + s.text.length * .055; this.sayT = 1.5; this.onSay?.(b.a, s.text); return }
  }

  /* ---------------- walking ---------------- */
  /** Finds a way there; when there is none, a straight line will do. */
  private go(b: Body, x: number, z: number, face = NaN, crowd: XZ[] | null = null) { b.i = 0; b.face = face; b.best = 1e9; b.stuck = b.tries = 0; P0.x = x; P0.z = z; if (!this.nav.path(b.a, P0, b.way, crowd, false, 3500)) { b.way.length = 0; b.way.push(x, z); b.ghost = 3 } }
  private step(b: Body, dt: number) {
    const a = b.a, teliti = !!(b as Guest).d?.s.siap /* between garden walls and gate posts nobody cuts a corner */; if (b.there) { a.v = Math.max(0, a.v - dt * 6); if (!Number.isNaN(b.face)) this.turn(a, b.face, dt); return true }
    let tx = b.way[b.i], tz = b.way[b.i + 1]; const last = b.i + 2 >= b.way.length; if (b.lat && b.i + 4 < b.way.length) { const ox = b.way[b.i + 2] - tx, oz = b.way[b.i + 3] - tz, L = Math.hypot(ox, oz) || 1, x = tx + (oz / L) * b.lat, z = tz - (ox / L) * b.lat; if (this.nav.clear(x, z)) { tx = x; tz = z } }
    const dx = tx - a.x, dz = tz - a.z, D = Math.hypot(dx, dz); if (D < (last ? b.slack : teliti ? .16 : .4) || (last && D < .5 && b.stuck > 1)) { b.i += 2; b.best = 1e9; b.stuck = 0; if (b.there) { if (Number.isNaN(b.face)) a.v *= .5; return true } return false }
    const ux = dx / D, uz = dz / D; let want = b.pace * b.hurry, side = 0, px = 0, pz = 0; if (last) want = Math.min(want, Math.max(.3, D * 2.4))
    if (b.ghost > 0) b.ghost -= dt; else for (let i = 0; i < this.bn; i++) { // step aside to the left, wait behind somebody going the same way
      if (this.bo[i] === b) continue; const rx = this.bx[i] - a.x, rz = this.bz[i] - a.z, q = rx * rx + rz * rz; if (q > 1.7 || q < 1e-6) continue; const f = rx * ux + rz * uz, e = rx * uz - rz * ux, l = Math.sqrt(q)
      if (l < .42) { const k = (.42 - l) / l; px -= rx * k; pz -= rz * k } if (f < .05 || Math.abs(e) > .5 || f > D + .3) continue
      if (this.bv[i] > .3 && Math.cos(this.bh[i] - a.p.heading) > .5) { if (f < .8) want = Math.min(want, this.bv[i] * clamp((f - .4) * 2.4)) } else { side += (e > .05 ? -1 : 1) * (1 - f / 1.35); if (f < .55 && Math.abs(e) < .3) want *= .4 }
    }
    const h = Math.atan2(ux, uz), off = Math.abs(wrap(h - a.p.heading)); if (D > .35) this.turn(a, h, dt); else if (!Number.isNaN(b.face)) this.turn(a, b.face, dt); if (D > .35 && off > .9) want *= clamp(1.6 - off * .6, .12, 1); a.v += clamp(want - a.v, -6 * dt, 3.2 * dt)
    const s = clamp(side, -1, 1) * .8 * dt, m = Math.min(a.v * dt, D); let x = a.x + ux * m + uz * s, z = a.z + uz * m - ux * s; const pl = Math.hypot(px, pz); if (pl > 0) { const k = Math.min(1, (1.3 * dt) / pl); x += px * k; z += pz * k }
    if (b.walls) { P0.x = x; P0.z = z; if (b.ghost <= 0) this.nav.shove(P0); if (!this.nav.inRoom(P0.x, P0.z, .15)) this.place.collide(P0, .19); x = P0.x; z = P0.z } a.x = x; a.z = z
    if (D < b.best - .06) { b.best = D; b.stuck = 0 } else if ((b.stuck += dt) > 1.5) { // blocked: look for a way round the people, then simply squeeze past
      b.stuck = 0; b.best = 1e9; if (teliti && b.walls && ++b.tries < 9) { const e = b.way.length - 2, n = b.tries; this.go(b, b.way[e], b.way[e + 1], b.face, n % 2 ? this.standing(b) : null); b.tries = n; if (n > 1) this.loose(b) } else if (++b.tries === 1 && b.walls) { const e = b.way.length - 2, X = b.way[e], Z = b.way[e + 1], f = b.face; this.go(b, X, Z, f, this.standing(b)); b.tries = 1 } else b.ghost = 2.2 }
    return false
  }
  /** Out of a corner first: the closest place where one can stand. */
  private loose(b: Body) { for (const r of [.3, .45, .6]) for (let i = 0; i < 8; i++) { const x = b.a.x + Math.sin(i * .785) * r, z = b.a.z + Math.cos(i * .785) * r; if (this.nav.clear(x, z)) { b.way.unshift(x, z); return } } }
  private crowd: XZ[] = []; private spare: XZ[] = Array.from({ length: 24 }, () => ({ x: 0, z: 0 }))
  private standing(b: Body) { this.crowd.length = 0; for (let i = 0; i < this.bn && this.crowd.length < 24; i++) if (this.bo[i] !== b && this.bv[i] < .3 && Math.hypot(this.bx[i] - b.a.x, this.bz[i] - b.a.z) < 7) { const s = this.spare[this.crowd.length]; s.x = this.bx[i]; s.z = this.bz[i]; this.crowd.push(s) } return this.crowd }
  private turn(a: Actor, h: number, dt: number) { a.p.heading += wrap(h - a.p.heading) * Math.min(1, dt * 6.5) }

  /* ---------------- coming and going ---------------- */
  /** Free ground outside, not on the road and not in front of a counter. */
  private open(e: XZ) { for (const d of this.desks) if (gap(e, d.s.serve) < 3.4) return false; return this.nav.clear(e.x, e.z) && !this.nav.inRoom(e.x, e.z) && this.place.road(e.x, e.z).d > .4 }
  /** Looks for places 12 to 30 m away where people can come from: a few tries, spread over many frames. */
  private search(d: Desk) {
    if (d.scout >= FAN.length * 4 || d.wings.length > 3 || (this.frame + d.id) % 3) return; const k = d.scout++, R = [30, 24, 18, 12][Math.floor(k / FAN.length)], a = d.s.door.a + (FAN[k % FAN.length] * Math.PI) / 180, e = { x: d.s.door.x + Math.sin(a) * R, z: d.s.door.z + Math.cos(a) * R }
    if (!this.open(e) || d.wings.some(w => Math.hypot(w[w.length - 2] - e.x, w[w.length - 1] - e.z) < 11)) return; const w: number[] = []; if (!this.nav.path(d.s.door, e, w, null, false, 3000)) return; let L = 0, x = d.s.door.x, z = d.s.door.z; for (let i = 0; i < w.length; i += 2) { L += Math.hypot(w[i] - x, w[i + 1] - z); x = w[i]; z = w[i + 1] } if (L < R * (d.s.siap ? 1.35 /* along the road, not up from the alley behind it */ : 1.8)) d.wings.push(w)
  }
  private taken(x: number, z: number) { for (let i = 0; i < this.bn; i++) if (Math.hypot(this.bx[i] - x, this.bz[i] - z) < 1.5) return true; return false }
  private wing(d: Desk, hidden: boolean, away: XZ | null = null) { let b: number[] | null = null, bs = -1e9; for (const w of d.wings) { const x = w[w.length - 2], z = w[w.length - 1], u = this.unseen(x, z); if (hidden && (!u || this.taken(x, z))) continue; const s = this.rng.next() * 6 + (u ? 8 : 0) + (away ? Math.hypot(x - away.x, z - away.z) : 0) * .4; if (s > bs) { bs = s; b = w } } return b }
  /** Somebody of our own people, not in use. Those who know the shop come first. */
  private someone(d: Desk, kid = false): number { const n = this.cast.length, o = this.rng.int(0, n - 1); let b = -1; for (let i = 0; i < n; i++) { const k = (i + o) % n, c = this.cast[k]; if (c.busy || (c.a.p.look.kid && !kid)) continue; if (b < 0) b = k; if (this.seen[k * this.desks.length + d.id] > 2 && this.rng.chance(.6)) return k } return b }
  private bring(k: number, x: number, z: number, h: number) { const c = this.cast[k], g = new Guest(c.a); c.busy = true; g.cast = k; c.a.x = x; c.a.z = z; c.a.v = 0; c.a.p.heading = h; c.a.p.sit = 0; c.a.p.do('', 1, .01); c.a.p.reset(); this.setUp(g); return g }
  private setUp(g: Guest) { const r = this.rng, l = g.a.p.look; g.n = this.n++; g.pace = r.range(1, 1.4) * (l.age > .8 ? .78 : 1); g.cash = r.chance(l.age > .7 ? .8 : .4); g.patience = r.range(55, 95); g.nerve = 14; this.guests.push(g); this.stats.arrived++ }
  private arrive(d: Desk) {
    const r = this.rng, heavy = this.now.rain > .55, sit = d.s.menu.some(m => m.here) && d.s.seats.length > 1; const door = d.s.door
    // a passer-by who feels like it, if the host has one to spare
    let tries = 2; if (r.chance(.55)) for (const a of this.others) { if (!tries) break; if (a.by !== null || this.staff.has(a) || a.p.look.kid || gap(a, door) > 13 || a.p.sit || this.settled?.(a)) continue; tries--; const g = new Guest(a); if (!this.nav.path(a, door, g.way, null, false, 1500) || !this.people.take(a, ME)) continue; g.home = { x: a.x, z: a.z, a: a.p.heading }; this.setUp(g); g.d = d; g.to('come', 40); if (heavy) this.toDry(g); return true }
    const w = this.wing(d, true); if (!w) return false; const n = heavy ? 1 : r.chance(d.s.ramai ? .6 : sit ? .42 : .22) ? (r.chance(.3) ? 3 : 2) : 1; let lead: Guest | null = null; const e = w.length, ex = w[e - 2], ez = w[e - 1], qx = e > 3 ? w[e - 4] : door.x, qz = e > 3 ? w[e - 3] : door.z, h = Math.atan2(qx - ex, qz - ez)
    for (let i = 0; i < n; i++) {
      const k = this.someone(d, i > 0), at = NEXT.map(([u, v]) => ({ x: ex + Math.cos(h) * u + Math.sin(h) * v, z: ez - Math.sin(h) * u + Math.cos(h) * v })).find(p => this.nav.clear(p.x, p.z) && (!lead || (gap(p, lead.a) > .5 && lead.mates.every(m => gap(p, m.a) > .5)))); if (k < 0 || !at) break; const g = this.bring(k, at.x, at.z, h); g.d = d; for (let q = e - 4; q >= 0; q -= 2) g.way.push(w[q], w[q + 1]); g.way.push(door.x, door.z); if (i) { g.lat = i === 1 ? .6 : -.6; g.lead = lead; g.pace = lead!.pace; lead!.mates.push(g) } else { lead = g; g.usual = this.seen[k * this.desks.length + d.id] > 2; g.slow = !g.usual && this.choosing < 0 && r.chance(.12) } g.to('come', 75); if (heavy && !i) this.toDry(g) }
    return !!lead
  }
  /** Rain: first a dry place under the awning, the rest later. */
  private toDry(g: Guest) { const d = g.d!, i = d.dry.findIndex(q => !q); if (i < 0) return false; d.dry[i] = g; g.dry = i; const s = d.s.shelter![i]; this.go(g, s.x, s.z, s.a); g.to('shelter', this.rng.range(50, 100)); this.say(g, T.rain, .5); return true }
  /** Gives back everything this person held: place in the line, seat, dry spot. */
  private drop(g: Guest) { const d = g.d; if (d) { const i = d.line.indexOf(g); if (i >= 0) { d.line.splice(i, 1); if (!i) d.phase = 0 } if (g.seat >= 0) d.taken[g.seat] = null; if (g.dry >= 0) d.dry[g.dry] = null } g.seat = g.dry = -1; if (g.me) { g.step = 'gone'; g.d = null } }
  private leave(g: Guest, hurry = 1, away: XZ | null = null) {
    const d = g.d!; if (g.me) { this.drop(g); return } if (g.low > 0) { g.hurry = hurry; g.flee = !!away; if (g.step !== 'rise') { g.down = false; g.to('rise', 4) } return }
    this.drop(g); g.act(g.has === BAG ? 'takeBag' : ''); g.hint.target = null; g.yaw = null; g.talk = false; g.hurry = hurry; g.dish = null; if (g.has !== BAG) g.has = NONE; for (const m of g.mates) if (m.lead === g && m.step === 'hold') m.max = Math.min(m.max, m.t + this.rng.range(1, 3)); g.mates.length = 0
    this.go(g, d.s.door.x, d.s.door.z); if (g.home) { g.to('back', 45); return } const w = this.wing(d, false, away); if (w) for (const v of w) g.way.push(v); g.far = 0; g.to('leave', 80)
  }
  /** Hands empty, no pose left over. */
  private rest(p: Person) { this.none.target = null; this.pose?.(p, '', .5, this.none) }
  private none: PoseHint = { target: null, bare: true }
  private release(g: Guest) { if (g.d) this.drop(g); g.step = 'gone'; const p = g.a.p; p.sit = 0; p.lookYaw = null; if (p.acting) p.do('', 1, .01); this.rest(p); if (g.home) { p.reset(); this.people.give(g.a) } else { const c = this.cast[g.cast]; c.busy = false; p.g.visible = false; g.a.x = 9000 + g.cast * 4; g.a.z = 9000; g.a.v = 0; p.g.position.set(g.a.x, 0, g.a.z) } }

  /* ---------------- one customer ---------------- */
  private live(g: Guest, dt: number) {
    const r = this.rng, d = g.d!, s = d.s
    if (g.fear > 0) { g.fear -= dt; g.nerve -= dt; g.a.v = Math.max(0, g.a.v - dt * 6); g.yaw = Math.atan2(g.fx - g.a.x, g.fz - g.a.z); if (g.low <= 0) { this.turn(g.a, g.yaw, dt * .7); g.act('') } else g.act('sitTalk'); if (g.fear <= 0) { g.yaw = null; g.next = 0; g.act('') } this.show(g, dt); return }
    g.t += dt; g.next -= dt; const late = g.t > g.max
    switch (g.step) {
      case 'come': if (this.step(g, dt)) { if (g.lead) { if (g.lead.step !== 'come' || g.t > 60 || g.lead.d !== d) { g.lead = null; this.decide(g) } else this.turn(g.a, Math.atan2(g.lead.a.x - g.a.x, g.lead.a.z - g.a.z), dt) } else this.decide(g) } else if (late) this.leave(g); break
      case 'shelter': if (this.step(g, dt)) { if (g.next < 0) { g.next = r.range(5, 10); g.act(r.pick(['', 'phone', 'browse', ''] as const)); this.say(g, T.rain, .15) } if (late || (this.now.rain < .3 && g.t > 6)) { if (d.dry[g.dry] === g) d.dry[g.dry] = null; g.dry = -1; if (d.state === 'open' && r.chance(.5)) { g.act(''); this.decide(g) } else this.leave(g) } } break
      case 'line': this.queue(g, dt, late); break
      case 'order': case 'make': case 'pay': case 'take': this.step(g, dt); g.yaw = d.k ? Math.atan2(d.k.a.x - g.a.x, d.k.a.z - g.a.z) : null; if (late) { this.force(g); this.leave(g) } break // the desk moves these on
      case 'go': g.act(CARRY[g.has]); if (this.step(g, dt)) { const q = s.seats[g.seat]; if (!q) { this.leave(g); break } g.floor = this.place.h(g.a.x, g.a.z); g.seatY = q.y; g.way.length = 0; g.way.push(q.x, q.z); g.i = 0; g.down = true; g.to('sit', 5) } else if (late) { this.force(g); if (g.has) g.has = BAG; this.leave(g) } break
      case 'sit': if (this.settle(g, dt)) { if (g.has) this.dine(g); else { g.to('hold', 110); g.next = 1 } } break
      case 'hold': { const L = g.lead; if (g.next < 0) { g.next = r.range(4, 9); this.chatter(g, T.table) } if (L && L.d === d && L.has && (L.step === 'eat' || L.step === 'sit')) { g.item = L.item; g.has = g.item?.drink ? CUP : PLATE; this.dine(g); g.meal = L.meal + r.range(-4, 3) } else if (late || !L || L.d !== d || L.step === 'leave' || L.step === 'back' || L.step === 'gone' || L.has === BAG) { g.act(''); this.leave(g) } break }
      case 'eat': this.eating(g); break
      case 'rise': if (this.settle(g, dt)) { g.lead = null; if (g.join && this.hot > 1) { this.lend(g); return } this.leave(g, g.flee ? g.hurry : 1, g.flee ? { x: g.fx, z: g.fz } : null) } break
      case 'leave': case 'back': if (this.step(g, dt)) { if (g.home && g.step === 'back' && !g.far) { g.far = 1; this.go(g, g.home.x, g.home.z, g.home.a) } else if (g.home) this.release(g); else this.further(g) } else if (g.home ? g.dist > SLEEP || late : g.dist > 16 && (this.frame + g.n) % 8 === 0 && this.unseen(g.a.x, g.a.z)) this.release(g); else if (late) this.further(g); break
    }
    if ((g.step as Step) !== 'gone') this.show(g, dt)
  }
  private force(g: Guest) { this.stats.forced++; this.stats.late = `${g.step} at ${g.d?.s.name} after ${g.t.toFixed(0)} s` }
  /** At the end of the known way but still in view: keep walking away from the player. */
  private further(g: Guest) {
    if (this.unseen(g.a.x, g.a.z)) { this.release(g); return } const r = this.rng, h = Math.atan2(g.a.x - this.ex, g.a.z - this.ez); if (g.far++ < 14) for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.6]) { const e = { x: g.a.x + Math.sin(h + o) * 16, z: g.a.z + Math.cos(h + o) * 16 }; if (!this.open(e)) continue; if (this.nav.path(g.a, e, g.way, null, false, 700)) { g.i = 0; g.face = NaN; g.best = 1e9; g.stuck = g.tries = 0; g.to('leave', 40); return } }
    if (g.far < 400) { g.act('phone'); g.i = g.way.length; g.face = NaN; g.to('leave', 1e9); g.far++; g.max = r.range(1, 2) } else this.release(g) // stands with the phone until nobody looks
  }
  /** At the door: is it worth it? */
  private decide(g: Guest) {
    const d = g.d!, r = this.rng, n = d.line.length, sit = d.s.menu.some(m => m.here), mates = g.mates.filter(m => m.lead === g && (m.step === 'come' || m.step === 'hold')); if (d.state !== 'open') { this.leave(g); return } if (d.jam) { this.say(g, T.jam, .7); this.leave(g); return }
    if (n > d.s.queue.length || (n > (g.usual ? 3 : 2) && r.chance(.45))) { this.stats.turned++; this.say(g, T.long, .7); this.leave(g); for (const m of mates) if (m.step === 'come') { m.lead = null; this.leave(m) } g.mates.length = 0; return }
    if (mates.length && sit && !(d.s.kind === 'gerobak' && this.now.rain > .4)) { const c = this.table(d, mates.length + 1); if (c) { this.hold(g, d, c[0]); mates.forEach((m, i) => { this.hold(m, d, c[i + 1]); this.goSeat(m) }) } else for (const m of mates) m.lead = null } else for (const m of mates) m.lead = null
    if (g.seat < 0) g.mates.length = 0; g.lead = null; g.place = -1; d.line.push(g); g.waited = 0; g.to('line', g.patience)
  }
  private hold(g: Guest, d: Desk, i: number) { d.taken[i] = g; g.seat = i }
  private goSeat(g: Guest) { const q = g.d!.gate[g.seat]!; this.go(g, q.x, q.z, NaN); g.to('go', 14 + gap(g.a, q) * 2) }
  /** Seats close together for `n` people, or null. */
  private table(d: Desk, n: number): number[] | null { let b: number[] | null = null, bs = 1e9; const S = d.s.seats; for (let i = 0; i < S.length; i++) { if (d.taken[i] || !d.gate[i]) continue; const c = [i]; let s = 0; while (c.length < n) { let k = -1, kd = 2; for (let j = 0; j < S.length; j++) { if (d.taken[j] || !d.gate[j] || c.includes(j)) continue; const q = gap(S[i], S[j]); if (q < kd) { kd = q; k = j } } if (k < 0) break; c.push(k); s += kd } s += this.rng.next() * 1.5; if (c.length === n && s < bs) { bs = s; b = c } } return b }
  private queue(g: Guest, dt: number, late: boolean) {
    const d = g.d!, i = d.line.indexOf(g), r = this.rng, s = d.s; if (i < 0) { this.leave(g); return } if (d.state !== 'open') { this.leave(g); return } g.waited += dt; if (late && i > 0) { this.stats.gaveUp++; this.say(g, T.late, .8); this.leave(g); return } if (late && g.t > g.max + 40) { this.force(g); this.leave(g); return }
    if (i !== g.place) { // everybody moves up, one shortly after the other
      const q = i ? s.queue[i - 1] : s.serve, near = g.place >= 0; if (!q) { this.leave(g); return } if (near && (g.lag += dt) < .3 * (i + 1)) { this.step(g, dt); return } g.lag = 0; g.place = i; g.act(''); g.talk = false; g.yaw = null; g.next = r.range(1, 3); if (near) { g.way.length = 0; g.way.push(q.x, q.z); g.i = 0; g.best = 1e9; g.stuck = 0; g.face = q.a } else this.go(g, q.x, q.z, q.a)
    }
    if (this.step(g, dt) && i > 0 && g.next < 0) { const b = d.line[i - 1]; g.next = r.range(4, 9); g.talk = false; g.yaw = null; if (r.chance(.3) && b && !b.me) { g.talk = true; g.yaw = Math.atan2(b.a.x - g.a.x, b.a.z - g.a.z); g.act(''); this.say(g, T.table, .3) } else g.act(r.pick(['', 'phone', 'phone', 'browse'] as const)) }
  }
  /** Down onto the seat, or up from it. */
  private settle(g: Guest, dt: number) {
    const a = g.a, d = g.d!, q = d.s.seats[g.seat] as Spot | undefined, e = g.down ? q : d.gate[g.seat]; a.v = 0; g.low = clamp(g.low + (g.down ? dt : -dt) / .75); if (g.down && q) this.turn(a, q.a, dt * 1.2); if (e) { const k = 1 - Math.exp(-dt * 6); a.x += (e.x - a.x) * k; a.z += (e.z - a.z) * k } if (!g.down && g.low < .5) g.act('')
    if (g.down ? g.low >= 1 && (!q || gap(a, q) < .03 || g.t > 1.6) : g.low <= 0) { if (q && g.down) { a.x = q.x; a.z = q.z; a.p.heading = q.a } g.way.length = g.i = 0; return true } return false
  }
  private dine(g: Guest) { const d = g.d!, q = d.s.seats[g.seat], r = this.rng, fx = q.x + Math.sin(q.a) * .5, fz = q.z + Math.cos(q.a) * .5; g.meal = (g.item?.drink ? r.range(32, 58) : r.range(38, 72)) * (d.s.ramai ? 1.7 /* a chair with a back: nobody hurries */ : 1); g.to('eat', d.s.ramai ? 200 : 150); g.next = 0; g.dish = null; for (const t of d.s.solid ?? []) if (t.top && Math.hypot(t.x - fx, t.z - fz) < t.r + .22) { const k = Math.min(1, (t.r * .75) / Math.max(.01, Math.hypot(fx - t.x, fz - t.z))); g.dish = new THREE.Vector3(t.x + (fx - t.x) * k, g.floor + t.top, t.z + (fz - t.z) * k); break }
    if (!g.dish) g.dish = new THREE.Vector3(q.x + Math.sin(q.a) * .27, g.floor + q.y + .15, q.z + Math.cos(q.a) * .27); g.hint.target = g.dish }
  private beside(g: Guest) { const d = g.d!, S = d.s.seats, q = S[g.seat]; let b: Guest | null = null, bd = 1.6; for (let i = 0; i < S.length; i++) { const o = d.taken[i]; if (!o || o === g || o.low < 1 || i === g.seat) continue; const e = gap(S[i], q); if (e < bd) { bd = e; b = o } } return b }
  private chatter(g: Guest, list: readonly string[]) { const o = this.beside(g); if (o && this.rng.chance(.6)) { g.act('sitTalk'); g.yaw = Math.atan2(o.a.x - g.a.x, o.a.z - g.a.z); if (!o.me && o.fear <= 0 && o.next > 0 && this.rng.chance(.5)) { o.next = g.next; o.act('sitTalk'); o.yaw = Math.atan2(g.a.x - o.a.x, g.a.z - o.a.z) } this.say(g, list, .45) } else { g.yaw = null; g.act(this.rng.chance(.55) ? 'phone' : '') } }
  private eating(g: Guest) {
    const d = g.d!, r = this.rng, luar = d.s.kind === 'gerobak' /* a stool on the pavement */, rain = this.now.rain > .55 && !luar; if (luar && !g.basah && !g.me && this.now.rain > .3 && r.chance(.02)) { g.basah = true; this.say(g, T.wet, .6); if (r.chance(.45)) { g.meal = Math.min(g.meal, g.t + r.range(1, 6)); g.hurry = 1.9 } } if (d.state !== 'open') g.meal = Math.min(g.meal, g.t + r.range(4, 9)); const done = g.t > g.meal
    if (!done) { if (g.next < 0) { const o = g.item?.drink, w = r.next(); if (w < (o ? .35 : .62)) { g.next = o ? 2.8 : r.range(5, 9); g.yaw = null; g.act(o ? 'drink' : 'eat') } else if (w < .7) { g.next = 2.8; g.yaw = null; g.act('drink') } else { g.next = r.range(4, 8); this.chatter(g, T.table) } } return }
    if (g.has) { g.has = NONE; g.act('wipe'); g.yaw = null; g.next = 2; return } // puts the plates together
    if (g.next > 0) return; const group = d.taken.some(o => o && o !== g && (o.lead === g || g.lead === o || (o.lead && o.lead === g.lead)) && o.step === 'eat' && o.has); if ((group || (rain && d.state === 'open')) && g.t < Math.min(g.max, g.meal + 22)) { g.next = r.range(3, 6); this.chatter(g, T.table); return } g.act(''); this.leave(g)
  }

  /* ---------------- one shop ---------------- */
  /** Somebody parked on the place in front of the counter: nobody can stand there. */
  private jammed(d: Desk) { for (let i = 0; i < 2; i++) { const q = i ? d.s.queue[0] : d.s.serve; if (!q) break; P0.x = q.x; P0.z = q.z; this.place.collide(P0, .19); if (Math.hypot(P0.x - q.x, P0.z - q.z) > .15) return true } return false }
  /** Distance along a ray to the first lowered shutter, or `max`: the camera must not look at a closed shop from the inside. */
  veil = (o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number) => {
    for (const k of this.desks) {
      const f = k.s.front ?? k.s.daun?.front; if (!f || k.roll < .3 || Math.abs(f.x - o.x) > 16 || Math.abs(f.z - o.z) > 16) continue; const s = Math.sin(f.a), c = Math.cos(f.a), e = d.x * s + d.z * c; if (Math.abs(e) < 1e-6) continue
      const t = ((f.x - o.x) * s + (f.z - o.z) * c) / e; if (t < .001 || t >= max || Math.abs((o.x + d.x * t - f.x) * c - (o.z + d.z * t - f.z) * s) > f.w / 2) continue
      const top = (f.y ?? this.place.h(f.x - s * .3, f.z - c * .3)) + (f.top ?? 2.7), y = o.y + d.y * t; if (y < top && y > top - (f.top ?? 2.7) * k.roll - .1) max = t
    } return max
  }
  /** The player sits or stands behind the line of the shutter: it stays up until they are out. */
  private guest(d: Desk) { const f = d.s.front, p = this.now.player; if (this.me.down && this.me.d === d) return true; if (d.s.daun) return !!p && !p.ride && d.s.daun.inside(p); if (!f || !p || p.ride) return false; const dx = p.x - f.x, dz = p.z - f.z, s = Math.sin(f.a), c = Math.cos(f.a), e = dx * s + dz * c; return Math.abs(dx * c - dz * s) < f.w / 2 + .3 && e < .5 && e > -4 }
  /** Customers decide to come; the first in line is served; opening and closing. */
  private trade(d: Desk, dt: number) {
    const now = this.now, r = this.rng, s = d.s, weekend = this.day % 7 > 4, open = isOpen(s, now.hour), k = d.k!; this.search(d); d.st += dt; d.lost -= dt; if ((d.jamT -= dt) < 0) { d.jamT = 1; d.jam = this.jammed(d); if (d.jam) for (const g of [...d.line]) if (!g.me) { this.say(g, T.jam, .6); this.leave(g) } }
    if (d.state === 'open') { if (!open) { d.state = 'closing'; d.st = 0; const kamu = d.line.some(g => g.me); if (kamu) this.sayT = 0; this.say(k, kamu ? T.last : T.shut) } } // your order was taken, so you still get it
    else if (d.state === 'closing') { if (s.daun && k.job === 'work' && d.st > 12 && this.guest(d) && !this.me.has) this.say(k, T.pulang, dt * .09); if (k.job === 'work' && !this.guest(d) && ((!d.line.length && d.taken.every(g => !g)) || d.st > (d.line.some(g => g.me) ? 110 : 45))) { d.phase = 0; this.shutDown(d) } else if (k.job === 'off') { d.state = 'shut'; d.st = 0 } }
    else if (open && k.job === 'off') { d.due += dt; this.openUp(d) } else d.due = 0
    if (d.state === 'shut' || (d.state === 'closing' && !d.phase && !d.line[0]?.me)) return // whoever is being served is still helped, and so are you
    if (d.state === 'open' && !d.jam && isOpen(s, now.hour, .25) && (d.next -= dt * this.ajak(d, demand(d.trade, now.hour, weekend, now.rain, s.ramai))) < 0) d.next = this.arrive(d) ? -Math.log(1 - r.next() * .98) * 13 : 1.2; if (d.state === 'open' && now.rain > .55 && d.dry.length && (d.wait -= dt) < 0) { d.wait = r.range(9, 22); this.arriveDry(d) }
    // ---- at the counter
    const g = d.line[0]; if (!g) { d.phase = 0; return } if (k.job !== 'work' || g.fear > 0) return; d.pt += dt; const at = gap(g.a, s.serve)
    if (g.me && g.step !== 'line' && at > 6) { this.bus.emit({ t: 'note', text: 'Nggak jadi. Penjualnya sudah biasa.' }); this.drop(g); return }
    if (d.phase === 0) {
      if (g.me ? at > 2.2 : g.place !== 0 || !g.there || at > .6) { if (g.me) { if (d.lost < 0) { d.lost = 7; this.say(k, T.you); } if ((g.waited += dt) > 22) { this.bus.emit({ t: 'note', text: 'Giliranmu lewat.' }); this.drop(g) } } return }
      d.phase = 1; d.pt = 0; this.stats.longest = Math.max(this.stats.longest, g.waited); g.to('order', 40); g.talk = false; g.act(g.slow ? 'browse' : 'order'); if (g.slow) this.choosing = 40; d.pmax = g.me ? (g.usual ? 1.6 : 2.6) : g.slow ? r.range(12, 17) : g.usual ? r.range(1.4, 2.4) : r.range(2.6, 5); { const L = g.me && this.sapa?.(s, g.item!); if (L) { this.sayT = 0; this.say(k, L) } else if (d.k && this.fires.has(d) && !g.usual) this.call(k); else this.say(k, g.usual ? T.usual : T.hello, .7) }
    } else if (d.phase === 1) {
      if (g.slow && d.pt > d.pmax - 3) { if (g.pose === 'browse') { g.act('order'); this.say(g, T.want, .8) } } else if (g.slow && d.pt > 4 && d.lost < 0) { d.lost = 6; this.say(r.chance(.5) ? g : k, r.chance(.5) ? T.slow : T.all, .9) } if (d.pt < d.pmax) return
      if (!g.me) this.choose(d, g); d.phase = 2; d.pt = 0; const n = 1 + g.mates.filter(m => m.lead === g).length; d.pmax = (g.item?.t ?? 6) * r.range(.85, 1.2) * (1 + (n - 1) * .35); g.to('make', 45); g.act(g.me ? '' : r.pick(['', 'phone', '', 'browse'] as const))
    } else if (d.phase === 2) { if (d.pt < d.pmax) return; d.phase = 3; d.pt = 0; d.pmax = g.cash ? r.range(2.8, 4.2) : r.range(3.4, 5.5); g.to('pay', 45); g.act(g.cash ? 'payCash' : 'payPhone'); this.say(g, g.cash ? T.cash : T.phone, .4) }
    else if (d.phase === 3) {
      if (d.pt < d.pmax) return; if (g.me && this.pay && !this.pay(g.item!.price)) { this.bus.emit({ t: 'note', text: 'Uangnya kurang. Malunya pas.' }); this.drop(g); return }
      d.phase = 4; d.pt = 0; d.pmax = 1.9; g.to('take', 40); g.act(''); const n = 1 + g.mates.filter(m => m.lead === g).length; this.say(k, T.paid, .5); d.sold += n; this.count(n); for (let i = 0; i < n; i++) this.bus.emit({ t: 'sale', shop: s.id, item: g.item!.name, price: g.item!.price, player: g.me })
      if (g.me && this.known[d.id] < 250) this.known[d.id]++; if (g.cast >= 0) { const q = g.cast * this.desks.length + d.id; if (this.seen[q] < 250) this.seen[q]++ }
    } else if (d.pt < d.pmax) { if (d.pt > .5 && g.pose === '') { const eat = g.seat >= 0 || (g.me && g.item!.here); g.act(eat ? (g.item!.drink ? 'carryGlass' : 'carryPlate') : 'takeBag') } if (d.pt > 1.1 && !g.has) g.has = g.pose === 'takeBag' ? BAG : g.item!.drink ? CUP : PLATE }
    else {
      d.phase = 0; d.line.shift(); d.pt = 0; g.place = -1
      if (g.me) { if (!g.item!.here) g.has = NONE; g.d = null; g.step = 'gone'; g.meal = 40; this.bus.emit({ t: 'note', text: g.item!.here ? 'Cari tempat duduk.' : 'Dibungkus.' }) } else if (g.seat >= 0) this.goSeat(g); else this.leave(g) }
  }
  /** How strongly people are drawn in. A place with its own rhythm stays about as full as it should be: more come when tables empty, nobody when it is full. */
  private ajak(d: Desk, b: number) { const own = d.s.ramai; if (!own) return b; let n = 0; for (const g of this.guests) if (g.d === d && g.step !== 'leave' && g.step !== 'back' && g.step !== 'gone' && !(g.step === 'eat' && g.t > g.meal - 30) /* whoever sets out now sits down when that one gets up */) n++; return clamp(.4 + (b * own.most - n) * .7, 0, 3.4) }
  private count(n: number) { this.stats.served += n; this.stats.byHour[Math.floor(this.now.hour) % 24] += n }
  /** What to have. Something to eat here needs a seat; without one it goes into a bag. */
  private choose(d: Desk, g: Guest) {
    const r = this.rng, M0 = d.s.menu as Dish[]; let m = g.usual ? M0[g.cast % M0.length] : r.pick(M0); if (g.seat >= 0 && !m.here) m = M0.find(q => q.here) ?? m; if (g.seat < 0 && m.here) { const wet = d.s.kind === 'gerobak' && this.now.rain > .4; let i = -1; if (!wet && r.chance(.85)) { const c = this.table(d, 1); if (c) i = c[0] } if (i >= 0) this.hold(g, d, i); else m = M0.find(q => !q.here) ?? m } g.item = m }
  private arriveDry(d: Desk) { const w = this.wing(d, true), k = w && d.dry.some(q => !q) ? this.someone(d) : -1; if (k < 0 || !w) return; const e = w.length, g = this.bring(k, w[e - 2], w[e - 1], 0); g.d = d; g.hurry = 1.6; if (!this.toDry(g)) this.leave(g) }

  /* ---------------- the keeper ---------------- */
  private hire(d: Desk) {
    const sate = grills(d.s), look = casting.keeper(d.trade, d.s.boss, d.id, this.desks.flatMap(o => (o !== d && o.k && gap(o.s.keeper, d.s.keeper) < 45 ? [o.k.a.p.look as CastLook] : [])), sate ? 'sate' : undefined)
    const a = this.people.add(look, { ...d.s.keeper }); this.people.take(a, ME); this.staff.add(a); a.p.g.visible = false; d.k = new Keeper(a); d.k.n = this.n++; d.k.pace = 1.15; d.k.walls = false; a.brave = this.rng.next(); if (sate) this.fires.set(d, { ...behind(d.s), y: this.place.h(d.s.keeper.x, d.s.keeper.z), on: false, p: null })
  }
  private fires = new Map<Desk, Panggang>(); /** Every sate grill that has somebody, see bara.ts. */ get panggang(): Panggang[] { const o: Panggang[] = []; for (const [d, g] of this.fires) { g.on = d.awake && d.state === 'open' && !!d.k && d.k.job !== 'off'; g.p = g.on && d.k!.job === 'work' ? d.k!.a.p : null; o.push(g) } return o }
  /** Gone home: far away, so that nobody finds a witness behind a shutter. */
  private stow(k: Keeper) { k.job = 'off'; k.a.p.g.visible = false; k.a.v = 0; k.a.x = 8800 - k.n * 4; k.a.z = 9000 }
  private post(d: Desk) { const k = d.k!, s = d.s.keeper; k.job = 'work'; k.t = 0; k.idle = 0; k.way.length = k.i = 0; k.face = s.a; k.a.x = s.x; k.a.z = s.z; k.a.v = 0; k.hurry = 1; k.chat = null; k.yaw = null }
  private along(k: Keeper, pts: readonly XZ[], face = NaN) { k.way.length = k.i = 0; for (const p of pts) k.way.push(p.x, p.z); k.face = face; k.best = 1e9; k.stuck = k.tries = 0; k.ghost = 0 }
  /** In front of the shutter, or behind the cart. */
  /** How far the shutter is down when its edge is where the hands are. */
  private pulled(d: Desk, k: Keeper) { const f = d.s.front!, H = f.top ?? 2.7, t = k.t; let i = 1; while (i < HANDS.length - 1 && t > HANDS[i][0]) i++; const [a, u] = HANDS[i - 1], [b, v] = HANDS[i], y = lerp(u, v, clamp((t - a) / (b - a))) * k.a.p.look.height; return y <= 0 ? 1 : clamp(1 - (y + this.place.h(k.a.x, k.a.z) - (f.y ?? this.place.h(f.x - Math.sin(f.a) * .3, f.z - Math.cos(f.a) * .3))) / H) }
  private pull(d: Desk): Spot { const f = d.s.front; return f ? { x: f.x + Math.sin(f.a) * .55, z: f.z + Math.cos(f.a) * .55, a: f.a + Math.PI } : d.s.keeper }
  private openUp(d: Desk) { const k = d.k!, w = this.wing(d, true); if (!w && (d.due < 6 || !this.unseen(d.s.keeper.x, d.s.keeper.z))) return; d.due = 0; k.t = 0; k.a.p.reset(); k.a.p.sit = 0; k.act(''); d.phase = 0; if (!w) { this.post(d); d.state = 'open'; d.roll = 0; d.next = 3; return } const e = w.length; k.a.x = w[e - 2]; k.a.z = w[e - 1]; const pts: XZ[] = []; for (let i = e - 4; i >= 0; i -= 2) pts.push({ x: w[i], z: w[i + 1] }); pts.push(d.s.door); if (d.s.front) pts.push(this.pull(d)); else if (d.s.out) pts.push(...[...d.s.out].reverse(), d.s.keeper); else pts.push(d.s.keeper); this.along(k, pts, this.pull(d).a); k.a.p.heading = Math.atan2(pts[0].x - k.a.x, pts[0].z - k.a.z); k.job = 'arrive'; k.max = 70 }
  private shutDown(d: Desk) { const k = d.k!, p = this.pull(d); k.job = 'close'; k.t = 0; k.max = 40; k.chat = null; k.yaw = null; k.act(''); this.along(k, d.s.front && d.s.out ? [...d.s.out.slice(0, 2), p] : [p], p.a) }
  private keep(d: Desk, dt: number) {
    const k = d.k!, r = this.rng, s = d.s, hour = this.now.hour; if (k.job === 'off') { if (k.a.p.g.visible || k.a.z < 5000) this.stow(k); return } k.t += dt; if (k.job === 'chase') { this.absent(d, k, dt); return } k.calm -= dt; const late = k.t > k.max
    switch (k.job) {
      case 'work': {
        k.a.x = s.keeper.x; k.a.z = s.keeper.z; k.a.v = 0; const g = d.line[0]
        if (d.phase > 0 && g) { k.chat = null; k.idle = 0; k.face = Math.atan2(g.a.x - k.a.x, g.a.z - k.a.z); k.yaw = d.phase === 2 ? null : k.face; k.talk = d.phase === 1; const w = this.fires.has(d) ? '' /* he never lets go of the fan */ : TRADES[d.trade].work; k.act(d.phase === 1 ? '' : d.phase === 2 ? (w === 'serve' ? (d.pt % 5 < 2.4 ? 'browse' : 'serve') : w) : d.phase === 3 ? (g.cash && d.pt > 1.4 ? 'count' : '') : 'serve') }
        else if ((k.idle -= dt) < 0) this.idle(d, k, hour); else if (k.chat) { k.face = Math.atan2(k.chat.k!.a.x - k.a.x, k.chat.k!.a.z - k.a.z); if (k.chat.k!.chat !== d) k.idle = 0; else this.say(k, T.chat, dt * .25) } else k.face = s.keeper.a
        this.turn(k.a, k.face, dt); break }
      case 'look': k.act(''); k.yaw = Math.atan2(k.fx - k.a.x, k.fz - k.a.z); { const o = wrap(k.yaw - s.keeper.a); this.turn(k.a, s.keeper.a + clamp(o, -1.1, 1.1), dt) } if (late) { k.calm = 6; this.post(d) } break
      case 'duck': if (late) { k.a.p.do('', 1, .35); k.job = 'look'; k.t = 0; k.max = 2.5 } break
      case 'out': k.act(''); if (this.step(k, dt)) { if (this.hot > 1 && k.a.brave > .62 && this.runners() < 2) { k.job = 'chase'; k.t = k.idle = 0; k.yaw = null; this.rest(k.a.p); k.a.p.lookYaw = null; this.people.give(k.a); return } k.yaw = Math.atan2(k.fx - k.a.x, k.fz - k.a.z); this.turn(k.a, k.yaw, dt); if (k.t > k.max - 12) { k.job = 'in'; k.t = 0; k.max = 14; k.yaw = null; this.along(k, [...s.out!.slice(0, 2)].reverse().concat(s.keeper), s.keeper.a) } } else if (late) { this.post(d) } break
      case 'in': k.act(''); if (this.step(k, dt) || late) { this.post(d); if (d.state === 'shut') { d.state = 'open'; d.st = 0; d.next = r.range(2, 7); d.phase = 0 } } break
      case 'arrive': if (this.step(k, dt) || late) { k.job = 'lift'; k.t = 0; k.max = 4 } break
      case 'lift': k.act(s.front ? 'shutter' : 'wipe'); this.turn(k.a, this.pull(d).a, dt); d.roll = 1 - smooth(2.2, 3.2, k.t); if (late) { k.act(''); d.roll = 0; if (s.front && s.out) { k.job = 'in'; k.t = 0; k.max = 14; this.along(k, [...s.out.slice(0, 2)].reverse().concat(s.keeper), s.keeper.a) } else { this.post(d); d.state = 'open'; d.st = 0; d.next = r.range(2, 7) } } break
      case 'close': if (this.step(k, dt) || late) { const p: Pose = s.front ? 'shutter' : 'wipe'; if (k.pose !== p) { k.t = 0; k.max = 4.2; k.act(p) } d.roll = s.front ? Math.max(d.roll, this.pulled(d, k)) : smooth(.85, 2.05, k.t); if (k.t > 4 && s.daun) { k.act(''); k.job = 'kunci'; k.t = 0; k.max = 40; this.along(k, [...s.out!, s.daun.luar], s.daun.luar.a) } else if (k.t > 4) { d.roll = 1; k.act(''); k.job = 'home'; k.t = 0; k.max = 70; const w = this.wing(d, false), pts: XZ[] = s.front || !s.out ? [] : [...s.out]; pts.push(s.door); if (w) for (let i = 0; i < w.length; i += 2) pts.push({ x: w[i], z: w[i + 1] }); this.along(k, pts) } } break
      case 'kunci': if ((this.step(k, dt) && d.roll >= 1) || late) { k.job = 'gembok'; k.t = 0; k.max = 4.5; this.along(k, [s.daun!.muka], s.daun!.muka.a) } break
      case 'gembok': if (this.step(k, dt)) k.act('count'); if (late) { k.act(''); k.job = 'home'; k.t = 0; k.max = 70; const w = this.wing(d, false), pts: XZ[] = [s.door]; if (w) for (let i = 0; i < w.length; i += 2) pts.push({ x: w[i], z: w[i + 1] }); this.along(k, pts) } break
      case 'home': if (this.step(k, dt) || late || (gap(k.a, s.door) > 6 && this.unseen(k.a.x, k.a.z))) { if (this.unseen(k.a.x, k.a.z) || k.t > 400) { this.stow(k); return } k.act('phone') } break
    }
    this.show(k, dt)
  }
  /** The keeper runs after somebody. As soon as nobody needs them any more they walk back in. */
  private absent(d: Desk, k: Keeper, dt: number) {
    k.idle = k.a.by === null ? k.idle + dt : 0; if (k.idle < 1.6 || !this.people.take(k.a, ME)) return; const e = d.s.out!, p = e[e.length - 1]; k.job = 'in'; k.t = 0; k.max = 90; k.calm = 12; k.a.p.reset(); k.act(''); this.go(k, p.x, p.z); for (const q of [...e.slice(0, 2)].reverse()) k.way.push(q.x, q.z); k.way.push(d.s.keeper.x, d.s.keeper.z); k.face = d.s.keeper.a
  }
  /** Is the keeper ours to put away? */
  private home(d: Desk) { const k = d.k; if (k?.job !== 'chase') return true; if (!this.people.take(k.a, ME)) return false; k.job = 'work'; return true }
  /** Own words of a seller, for whoever comes near. */
  private call(k: Keeper) { const s = ucap(k.a.p.look, 'jual', 1); if (s) this.say(k, [s]) }
  /** Between customers. */
  private idle(d: Desk, k: Keeper, hour: number) {
    const r = this.rng, T1 = TRADES[d.trade], left = (((d.s.open[1] - hour) % 24) + 24) % 24, late = hour >= 22 || hour < 5, m = d.mate; if (k.chat) { k.chat = null; k.yaw = null } k.talk = false; k.yaw = null; k.idle = r.range(5, 11)
    if (m?.awake && m.k?.job === 'work' && !m.phase && !m.line.length && !d.line.length && !m.k.chat && r.chance(.3)) { const T2 = r.range(9, 18); k.chat = m; m.k.chat = d; k.idle = m.k.idle = T2; k.talk = m.k.talk = true; k.act(''); m.k.act(''); k.yaw = Math.atan2(m.k.a.x - k.a.x, m.k.a.z - k.a.z); m.k.yaw = wrap(k.yaw + Math.PI); return }
    const fire = this.fires.has(d); if (fire && r.chance(.8)) { k.act(''); if (d.dist < 13 && r.chance(.4)) this.call(k); return } const w: [Pose, number][] = IDLE; w[0][1] = 1.6; w[1][1] = 2; w[2][1] = T1.work === 'stir' && !fire ? 3 : 0; w[3][1] = 2.2; w[4][1] = d.s.front ? 1.2 : .5; w[5][1] = left < 1 ? 3 : .4; w[6][1] = late ? 2.4 : hour < 6 ? 1 : .08; let s = 0; for (const q of w) s += q[1]; s *= r.next(); let p: Pose = ''; for (const q of w) if ((s -= q[1]) < 0) { p = q[0]; break } k.act(p); if (p === 'yawn') { k.idle = 3.4; this.say(k, T.yawn, .5) }
  }

  /* ---------------- trouble ---------------- */
  private hear(e: Event) {
    if (e.t === 'heat') { const up = e.level > this.hot; this.hot = e.level; if (up && e.level > 1) this.rally(2); return }
    if (e.t === 'crime') { const v = e.victim && this.guests.find(g => g.a === e.victim); if (v && v.step !== 'leave' && v.step !== 'back') { v.a.p.do('stagger', 1, .06); this.leave(v, 1.5, e) } this.alarm(e, e.what === 'alarm' ? 22 : 28, true) } else if (e.t === 'shout' && !e.santai && !e.soft && e.who.by !== ME) this.alarm(e.who, 18, false)
  }
  /** A shot: lunch is over for everybody at a table, and whoever keeps a counter goes down behind it. */
  gunshot(p: XZ, R = 60) {
    const r = this.rng; for (const g of this.guests) { if (g.me || g.step === 'gone' || g.step === 'leave' || g.step === 'back' || !(g.down || g.low > 0) || gap(g.a, p) > R) continue; g.flee = true; g.join = false; g.hurry = r.range(3.2, 4.4); g.fear = 0; g.fx = p.x; g.fz = p.z; if (g.step === 'rise') continue; g.has = NONE; g.hint.target = null; g.act(''); g.down = false; g.to('rise', 4); this.say(g, T.run, .3) }
    for (const d of this.desks) { const k = d.k; if (!d.awake || !k || (k.job !== 'work' && k.job !== 'look' && k.job !== 'duck') || gap(k.a, p) > R) continue; k.fx = p.x; k.fz = p.z; k.t = 0; k.chat = null; k.talk = false; k.max = r.range(9, 16); if (k.job === 'duck') continue; k.job = 'duck'; k.act(''); k.yaw = null; k.a.p.do('crouch', 1, .2); this.say(k, T.hide, .4) }
  }
  /** Keepers look, hide or come out; customers stare, or decide that lunch is over. */
  private alarm(p: XZ, R: number, bad: boolean) {
    const r = this.rng; let help = 2; for (const g of this.guests) { const q = gap(g.a, p); if (g.step === 'gone' || q > R || g.step === 'leave' || g.step === 'back' || g.step === 'rise' || g.step === 'sit') continue; if (bad && q < 10 && g.a.brave < .45 && r.chance(.75)) { g.fear = 0; g.fx = p.x; g.fz = p.z; this.say(g, T.run, .5); this.leave(g, g.a.p.look.age > .8 ? 1.5 : 2.3, p) } else if (bad && help && g.low <= 0 && g.has < PLATE && g.a.brave > .6 && !g.a.p.look.kid) { help--; this.lend(g) } else if (g.nerve > 0) { g.fear = Math.min(g.nerve, r.range(3, bad ? 8 : 5)); g.fx = p.x; g.fz = p.z; this.say(g, T.what, .4) } }
    for (const d of this.desks) { const k = d.k; if (!d.awake || !k || (k.job !== 'work' && k.job !== 'look') || k.calm > 0) continue; const q = gap(k.a, p); if (q > R) continue; k.fx = p.x; k.fz = p.z; k.t = 0; k.chat = null; k.talk = false; if (bad && q < 13 && k.a.brave < .35) { k.job = 'duck'; k.max = r.range(3, 6); k.act(''); k.yaw = null; k.a.p.do('crouch', 1, .2); this.say(k, T.hide, .7) } else if (bad && q < 20 && k.a.brave > .62 && d.s.out && d.state === 'open') { k.job = 'out'; k.max = r.range(17, 21); k.act(''); this.along(k, d.s.out); this.say(k, T.out, .9) } else { k.job = 'look'; k.max = r.range(3, 6); this.say(k, T.what, .5) } }
  }

  /** Somebody shouted thief: the bold ones close by get up and help, also from behind a plate. */
  private rally(n: number) {
    const p = this.now?.player; if (!p) return; this.pack.length = 0; for (const g of this.guests) if (g.step !== 'gone' && g.step !== 'rise' && g.step !== 'sit' && !g.me && !g.join && g.a.brave > .62 && !g.a.p.look.kid && g.a.p.look.age < .8 && gap(g.a, p) < 26) this.pack.push(g); this.pack.sort((a, b) => gap(a.a, p) - gap(b.a, p))
    for (const g of this.pack) { if (!n--) break; g.join = true; g.fear = 0; if (g.low > 0) { g.has = NONE; g.hint.target = null; g.act(''); g.down = false; g.to('rise', 4) } else this.lend(g) } for (const d of this.desks) { const k = d.k; if (d.awake && k && (k.job === 'work' || k.job === 'look') && k.calm <= 0 && k.a.brave > .62 && d.s.out && d.state === 'open' && gap(k.a, p) < 20 && this.runners() < 1) { k.job = 'out'; k.t = k.idle = 0; k.max = 20; k.fx = p.x; k.fz = p.z; k.act(''); k.yaw = null; this.along(k, d.s.out); this.say(k, T.out, .9) } }
  }
  private pack: Guest[] = []
  /** Keepers who left their counter; the others only stand at the door and watch. */
  private runners() { let n = 0; for (const d of this.desks) if (d.k?.job === 'chase') n++; return n }
  /** A fight needs this person: customers leave the line, a keeper leaves the counter and comes back when it is over. False on a seat, or when the shop is shut. */
  letGo(a: Actor): boolean {
    const g = this.guests.find(q => q.a === a && q.step !== 'gone'); if (g) { if (g.me || g.low > 0) return false; this.lend(g); return a.by === null }
    const d = this.desks.find(q => q.k?.a === a), k = d?.k; if (!d?.awake || !k || (k.job !== 'work' && k.job !== 'look' && k.job !== 'duck' && k.job !== 'out' && k.job !== 'in')) return false; if (a.p.acting) a.p.do('', 1, .1); k.act(''); k.yaw = null; k.chat = null; k.job = 'chase'; k.t = k.idle = 0; d.phase = 0; this.rest(a.p); a.p.lookYaw = null; this.people.give(a); return true
  }
  /** The stall this person keeps. */
  stallOf(a: Actor): XZ | null { return this.desks.find(d => d.awake && d.k?.a === a)?.s.keeper ?? null }
  /** Lets go of a brave customer, so that the module that runs the chase can take them. */
  private lend(g: Guest) { this.drop(g); g.step = 'gone'; g.a.p.lookYaw = null; this.rest(g.a.p); this.people.give(g.a); if (!g.home) this.lent.push({ k: g.cast, t: 0 }) }
  /** Takes our own people back when nobody has needed them for a while; they go on with their day. */
  private fetch() {
    for (let i = this.lent.length; i-- > 0;) { const L = this.lent[i], c = this.cast[L.k]; L.t = c.a.by === null ? L.t + .25 : 0; if (L.t < 2.5 || !this.people.take(c.a, ME)) continue; this.lent.splice(i, 1); const g = new Guest(c.a); g.cast = L.k; this.setUp(g); this.stats.arrived--; let b = this.desks[0]; for (const d of this.desks) if (gap(d.s.door, c.a) < gap(b.s.door, c.a)) b = d; g.d = b; if (gap(b.s.door, c.a) > 40) this.release(g); else this.leave(g) }
  }

  /* ---------------- far away ---------------- */
  private farTick(d: Desk, dt: number, open: boolean) {
    // a shop is as busy as it should be before it comes into sight; from then on somebody only comes or goes there while nobody looks
    const all = this.first || this.cut || d.away; d.away = d.dist > SEEN + 30; if (d.away && !this.first) return; if (!all && (d.tick -= dt) > 0 && open === (d.state === 'open')) return; if (!all && this.hid && !(d.s.daun && open !== (d.state === 'open')) /* real doors may be seen moving */ && !this.hid(d.s.serve.x, d.s.serve.z, 2.6)) { d.tick = this.rng.range(.6, 1.4); return }
    if (!open) { if (d.state !== 'shut' || d.roll < 1) { d.state = 'shut'; d.roll = 1; d.st = 9 } d.farSeat.fill(-1); d.farLine.fill(-1); return } if (d.state !== 'open') { d.state = 'open'; d.roll = 0; d.tick = 0 }
    const r = this.rng, own = d.s.ramai, b = demand(d.trade, this.now.hour, this.day % 7 > 4, this.now.rain, own), F = d.farSeat, L = d.farLine; d.tick = r.range(4, 9); const pick = () => r.int(0, this.cast.length - 1)
    for (let q = all ? 14 : 1; q > 0; q--) { if (F.length && d.s.menu.some(m => m.here)) { let n = 0; for (const c of F) if (c >= 0) n++; const i = r.int(0, F.length - 1), want = Math.min(F.length, b * (own ? own.most : F.length * .75)); if (F[i] < 0 && n < want) F[i] = pick(); else if (F[i] >= 0 && n > want - .5 && r.chance(.5)) F[i] = -1 } let n = 0; while (n < L.length && L[n] >= 0) n++; const w = b * (own ? 1.5 : 2.6) * r.range(.4, 1.3); if (n < w && n < L.length) L[n] = pick(); else if (n > w && n) { L.copyWithin(0, 1); L[L.length - 1] = -1 } }
  }
  /** The clock was moved: start again as if you had just walked up. */
  private settleDown() { for (const d of this.desks) if (d.awake && this.home(d)) this.sleep(d); for (const g of this.guests) if (g.step !== 'gone') this.release(g); this.guests.length = 0; for (const d of this.desks) { d.farSeat.fill(-1); d.farLine.fill(-1); d.state = 'shut' } this.first = true }
  /** Close enough: the numbers become people, in the middle of what they were doing. */
  private wake(d: Desk, open: boolean) {
    const r = this.rng, k = d.k!, s = d.s; d.awake = true; if (!d.ready) { d.ready = true; if (s.siap) this.nav.forget() /* there was no building when it looked last */; d.gate = gates(s, this.nav) } d.phase = 0; d.st = 0; d.next = r.range(1, 9); d.wait = r.range(0, 9); if (!open) { d.state = 'shut'; d.roll = 1; k.job = 'off'; d.st = 9; return }
    d.state = 'open'; d.roll = 0; this.post(d); k.a.p.heading = s.keeper.a; k.a.p.reset(); const cap = Math.max(3, Math.ceil((this.cast.length / Math.max(1, this.desks.filter(q => q.dist < SLEEP).length)) * 1.6)); let used = 0; const who = (c: number) => (c >= 0 && !this.cast[c]?.busy && !this.cast[c]?.a.p.look.kid ? c : this.someone(d))
    for (let i = 0; i < d.farLine.length && used < cap; i++) { if (d.farLine[i] < 0) break; const c = who(d.farLine[i]), q = i ? s.queue[i - 1] : s.serve; if (c < 0) break; used++; const g = this.bring(c, q.x, q.z, q.a); g.d = d; g.place = i; g.face = q.a; d.line.push(g); g.to('line', g.patience); g.waited = i * 6; if (!i) { this.choose(d, g); g.to('make', 45); d.phase = 2; d.pmax = g.item!.t ?? 6; d.pt = d.pmax * r.next() } }
    for (let i = 0; i < d.farSeat.length && used < cap; i++) { if (d.farSeat[i] < 0 || !d.gate[i] || d.taken[i]) continue; const c = who(d.farSeat[i]), q = s.seats[i]; if (c < 0) break; const g = this.bring(c, q.x, q.z, q.a); used++; this.hold(g, d, i); g.d = d; g.item = (s.menu.find((m, n) => m.here && (n + i) % 2) ?? s.menu.find(m => m.here) ?? s.menu[0]) as Dish; g.has = g.item.drink ? CUP : PLATE; g.low = 1; g.down = true; g.seatY = q.y; g.floor = this.place.h(d.gate[i]!.x, d.gate[i]!.z); this.dine(g); g.t = g.meal * r.range(0, s.ramai ? .92 : .7) }
  }
  private sleep(d: Desk) {
    d.awake = false; d.farSeat.fill(-1); d.farLine.fill(-1); d.taken.forEach((g, i) => { if (g && !g.me) d.farSeat[i] = Math.max(0, g.cast) }); d.line.forEach((g, i) => { if (!g.me && i < d.farLine.length) d.farLine[i] = Math.max(0, g.cast) }); d.phase = 0; if (this.me.d === d) this.quit()
    for (const g of this.guests) if (g.d === d && g.step !== 'gone' && (g.dist > WAKE - 3 || (g.step !== 'leave' && g.step !== 'back'))) this.release(g); d.line.length = 0; const k = d.k!; if (k.a.p.acting) k.a.p.do('', 1, .01); this.stow(k); if (d.state !== 'open') { d.state = 'shut'; d.roll = 1 }
  }

  /* ---------------- the player as a guest ---------------- */
  private player(dt: number) {
    if (!this.busy) { const g = this.me, on = g.step === 'pay' || g.step === 'take' || g.has > 0, p = this.now.player; if (on) this.tail = .5; if (this.pose && this.tail > 0 && !p.ride) { this.tail -= dt; this.pose(p.person, g.has ? CARRY[g.has] : on && p.speed < .4 ? g.pose : '', dt, g.hint) } }
    const g = this.me, p = this.now.player; if (g.has && g.step === 'gone' && !g.down && g.low <= 0) { if ((g.meal -= dt) < 0) this.ate(false); g.a.p = p.person; g.dist = 0; g.dish = null; return }
    if (!g.down && g.low <= 0) return; g.t += dt; g.next -= dt; if (g.step === 'sit') { if (this.settle(g, dt)) { g.step = 'eat'; g.t = 0; if (g.has) { const h = g.has; this.dine(g); g.has = h; g.meal = g.item?.drink ? 14 : 20 } } }
    else if (g.step === 'eat') { if (g.has) { if (g.next < 0) { g.next = g.item?.drink ? 2.4 : 5; g.act(g.item?.drink || this.rng.chance(.25) ? 'drink' : 'eat') } if (g.t > g.meal) { this.ate(true); g.act('') } } else if (g.next < 0) { g.next = 6; const o = this.beside(g); g.act(o && this.rng.chance(.4) ? 'sitTalk' : '') } }
    else if (g.step === 'rise' && this.settle(g, dt)) { const s = { x: g.a.x, z: g.a.z, a: g.a.p.heading }; this.drop(g); g.act(''); this.show(g, dt); this.onStand?.(s); if (g.has) g.meal = 40; return }
    this.show(g, dt)
  }
  private ate(sitting: boolean) { const g = this.me, d = g.d ?? this.desks.reduce((a, b) => (a.dist < b.dist ? a : b)); g.has = NONE; g.dish = null; if (!g.item) return; this.bus.emit({ t: 'note', text: sitting ? 'Habis. Kenyang, dompet kurus.' : 'Dimakan sambil berdiri. Bisa juga.' }); this.onMeal?.({ shop: d.s, item: g.item.name, price: g.item.price, drink: !!g.item.drink, sitting }) }

  /* ---------------- drawing ---------------- */
  /** Puts a person where Life thinks they are. Close by every frame, further away less often. */
  private show(b: Body, dt: number) {
    const a = b.a, p = a.p, g = p.g, d = (b.dist = Math.hypot(a.x - this.now.player.x, a.z - this.now.player.z)), sat = b.down && b.low >= 1, y = b.low > 0 ? b.floor + smooth(0, 1, b.low) * (b.seatY - .815 * p.look.height) : this.place.h(a.x, a.z)
    g.position.set(a.x, y, a.z); g.rotation.y = p.heading; p.speed = a.v; g.visible = true; b.pt += dt; b.acc += dt; const hid = this.unseen(a.x, a.z, 1e9), every = b.pend || (d < 18 && !hid) ? 1 : d < FULL ? (hid ? 4 : d < 26 ? 1 : 2) : hid ? 6 : 3; if (every > 1 && (this.frame + b.n) % every) return
    const t = b.acc; b.acc = 0; if (sat !== p.sit > 0) b.pend = true; if (b.pend) { b.pend = false; if (d < FULL && b.snap !== null) { b.mix = 0; const s = b.snap, B = p.bones; for (let i = 0; i < BONES; i++) B[i].quaternion.toArray(s, i * 4); B[0].position.toArray(s, BONES * 4) } else b.snap ??= new Float32Array(BONES * 4 + 3) }
    p.sit = sat ? 1 : 0; p.lookYaw = b.yaw; p.update(t, b.talk); if (this.pose) { b.hint.bare = b.pose !== 'drink'; this.pose(p, b.pose, t, b.hint) }
    if (b.mix < 1) { b.mix = Math.min(1, b.mix + t / .32); const e = smooth(0, 1, b.mix), s = b.snap!, B = p.bones; for (let i = 0; i < BONES; i++) { QA.fromArray(s, i * 4).slerp(B[i].quaternion, e); B[i].quaternion.copy(QA) } B[0].position.lerp(V.fromArray(s, BONES * 4), 1 - e) }
  }
  private put(m: THREE.InstancedMesh, c?: string) { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, M); if (c) m.setColorAt(m.count, COL.set(c)); m.count++ }
  private carry(b: Body) {
    if (!b.has || b.dist > 26) return; const m = this.props[b.has - 1], look = b.a.p.look; QA.setFromAxisAngle(UP, b.a.p.heading)
    if (b.dish && b.low >= 1) { if (b.pose === 'drink' && this.pose) return; V.copy(b.dish) } // the pose has the glass
    else { const left = b.has === BAG && !this.pose && look.carry === 'phone', B = b.a.p.bones[left ? LEFT : HAND], s = left ? -1 : 1; B.updateWorldMatrix(true, false); V.set(s * (b.has === CUP ? .042 : .025), b.has === BAG ? -.1 : -.075, .008).applyMatrix4(B.matrixWorld); V.y += b.has === PLATE ? .01 : b.has === CUP ? -.055 : .02 }
    M.compose(V, QA, V1); this.put(m, b.has === BAG ? BAGS[b.n % BAGS.length] : '#ffffff')
  }
  private draw(dt: number) {
    for (const m of this.props) m.count = 0; for (const g of this.guests) this.carry(g); if (this.me.has && this.me.item?.here) this.carry(this.me); for (const m of this.props) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true } }
    // still figures and shutters change slowly, so they are written now and then
    let moved = false; for (const d of this.desks) if (Math.abs(d.roll - d.drawn) > .004) { d.drawn = d.roll; moved = true } if (moved) this.shutters(); if ((this.figT -= dt) > 0 && !this.first) return; this.figT = .5; for (const m of this.figs) m.count = 0
    for (const d of this.desks) { if (d.awake || d.state !== 'open' || d.dist > SEEN) continue; const s = d.s; this.fig(s.keeper, 0, d.k?.a.p.look.top ?? TINT[d.id % TINT.length]); d.farLine.forEach((c, i) => { if (c >= 0) this.fig(i ? s.queue[i - 1] : s.serve, 0, this.cast[c]?.a.p.look.top) }); d.farSeat.forEach((c, i) => { if (c >= 0) this.fig(s.seats[i], 1, this.cast[c]?.a.p.look.top, s.seats[i].y - .84) }) }
    for (const m of this.figs) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } }
  }
  private fig(s: Spot, k: number, col = '#c9c1ad', y = 0) { QA.setFromAxisAngle(UP, s.a); V.set(s.x, this.place.h(s.x, s.z) + y, s.z); M.compose(V, QA, V1); this.put(this.figs[k]); const m = this.figs[k]; if (m.count) m.setColorAt(m.count - 1, COL.set(col).lerp(WHITE, .35)) }
  private shutters() {
    const m = this.covers; m.count = 0; for (const d of this.desks) { if (d.roll < .02) continue; const f = d.s.front; if (f) { const y = f.y ?? this.place.h(f.x - Math.sin(f.a) * .3, f.z - Math.cos(f.a) * .3), H = f.top ?? 2.7; QA.setFromAxisAngle(UP, f.a); V.set(f.x + Math.sin(f.a) * .07, y + H, f.z + Math.cos(f.a) * .07); M.compose(V, QA, SC.set(f.w, H * d.roll, .05)) } else if (d.s.kind === 'gerobak') { const k = d.s.keeper, q = d.s.serve, t = .42, x = lerp(k.x, q.x, t), z = lerp(k.z, q.z, t); QA.setFromAxisAngle(UP, k.a); V.set(x, this.place.h(x, z) + 1.42, z); M.compose(V, QA, SC.set(1.8, .52 * d.roll, .92)) } else continue; this.put(m, f ? ROLL[d.id % ROLL.length] : TARP[d.id % TARP.length]) }
    m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  }
  /** For tests: people inside each other, and people who have not got anywhere for too long. */
  check() {
    let close = 0, brush = 0, stuck = 0; const n = this.bn; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (Math.hypot(this.bx[i] - this.bx[j], this.bz[i] - this.bz[j]) < .26) { if (this.bv[i] < .25 && this.bv[j] < .25) close++; else brush++ } for (const g of this.guests) if (g.t > g.max + 45) stuck++; return { close, brush, stuck }
  }
}
/** Where the people of a group start: beside each other, or behind. */
const NEXT: [number, number][] = [[0, 0], [.6, 0], [-.6, 0], [.4, -.7], [0, -.75], [0, -1.5]]
/** Directions to look for a way in, along the street first. */
const FAN = [90, -90, 86, -86, 94, -94, 80, -80, 100, -100, 68, -68, 112, -112, 50, -50, 30, 0, -30, 135, -135, 180]
/** Height of the hands in the pose 'shutter': seconds, body units. */
const HANDS: [number, number][] = [[.1, 3.2], [.5, 1.9], [.84, 1.9], [1, 1.8], [1.32, 1.3], [1.62, .82], [1.95, .28], [2.12, 0]]
const CARRY: Pose[] = ['', 'carryPlate', 'carryGlass', 'takeBag']
const IDLE: [Pose, number][] = [['', 0], ['wipe', 0], ['stir', 0], ['phone', 0], ['lean', 0], ['count', 0], ['yawn', 0]], SC = new THREE.Vector3(), WHITE = new THREE.Color('#fff'), BAGS = ['#2b2b2e', '#d9443a', '#f1efe8', '#3f7fb5', '#e8c24a'], TINT = ['#d8523e', '#2f6da8', '#e2aa35', '#4a8a5a', '#8b4a7d'], ROLL = ['#9fb3b8', '#7fa08e', '#b9a98a', '#8c9fb5', '#b58a7a'], TARP = ['#3f7fb5', '#d98a3a', '#4f8f5a', '#5a6f8f']
