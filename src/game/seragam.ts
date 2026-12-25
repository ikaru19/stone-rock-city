import { CastLook, Kind, VARIANTS, castAs, wardrobe } from '../cast'
import { SITES } from '../layout'
import type { Person } from '../people'
import { Rng, lerp, smooth } from '../util'
import { SPECS } from '../vehicles'
import { PoseName, morePoses, strike } from './poses'
import type { Actor, Bus, People, Ride, Spot, XZ } from './types'
import { ucap } from './ucapan'

/* ================================================================== *
 *  UNIFORMS AND ROBES AT WORK. The doctor waits where you wake up,    *
 *  the soldier picks up what fell over and pushes what is stuck, the  *
 *  school kitchen unloads its boxes and sits down, and people bow     *
 *  their heads when the monks walk by. What they say is in the cast.  *
 *  Nothing here needs a fixed place: it is looked for by kind.        *
 * ================================================================== */
const { hypot, sin, cos, atan2, abs, min, max, PI } = Math, TAU = PI * 2, wrap = (a: number) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI }
const ME = 'seragam', kindOf = (a: { p: Person } | null | undefined): Kind | '' => (a && 'kind' in a.p.look ? (a.p.look as CastLook).kind : '')

/** People who never raise a hand and never join a fight. */
const GENTLE = new Set<string>(['pastur', 'biksu']), /** never the first, and nobody's second */ LAST = new Set<string>(['tentara', 'dokter', 'mbg', ...GENTLE])
/** For combat.ts: does this person stay out of other people's fights? */
export const peaceful = (a: Actor) => LAST.has(kindOf(a))
/** For combat.ts: what they have on them besides their fists. None of these carries anything to hit with; undefined = the usual chance. */
export const unarmed = (a: Actor): null | undefined => (LAST.has(kindOf(a)) ? null : undefined)
/** For combat.ts: how good they are at it. The soldier is trained and never tired; he has just never had to show it. */
export function temper(a: Actor, f: { brave: number; might: number; skill: number; body: number; breath: number }) { const k = kindOf(a); if (k === 'tentara') { f.might = 1.35 /* above everybody: harder hands, and longer breath */; f.skill = 1; f.brave = max(f.brave, .92); f.body *= 1.45; f.breath = 1 } else if (GENTLE.has(k)) f.brave = min(f.brave, .2) }
/** For combat.ts: how many knocks it takes before they have had enough. */
export const heart = (a: Actor) => (kindOf(a) === 'tentara' ? 2.2 : 1)
/** For combat.ts: who gets up first when somebody is lying there. Smaller = from further away. */
export const carer = (a: Actor) => ({ dokter: .35, tentara: .5, pastur: .6, biksu: .7 } as Record<string, number>)[kindOf(a)] ?? 1

/* ---- where the church, the vihara, the clinic, the village office and the school are, wherever the map puts them ---- */
type Petak = { b?: { sq?: { plots?: { door: [number, number]; what?: string; name?: string; home?: { type?: string } }[] } } }
const JENIS: readonly [string, RegExp][] = [['gereja', /gereja|kapel|biara/i], ['vihara', /vihara|klenteng/i], ['medis', /puskesmas|klinik|rumah sakit/i], ['balai', /\bbalai (desa|kota)|kelurahan|kecamatan|kantor dinas|graha paripurna/i], ['sekolah', /^sekolah|\bS[DM][AKP]? |^TK /i], ['barak', /\bbarak|koramil/i]], jenis = (t: string) => JENIS.find(q => q[1].test(t))?.[0]
export class Tempat {
  private all: { x: number; z: number; k: string }[] = SITES.flatMap(s => { const k = s.id === 'klenteng' ? 'vihara' : s.id === 'hospital' ? 'medis' : ''; return k ? [{ k, x: s.p.reduce((n, q) => n + q[0], 0) / s.p.length, z: s.p.reduce((n, q) => n + q[1], 0) / s.p.length }] : [] }); private read = new WeakSet<object>(); private keys = new Set<string>()
  constructor(private squares: ReadonlyMap<string, unknown>) {}
  /** Now and then: what the newly arrived squares of the map hold. Once seen, a place is remembered. */
  look() { for (const [key, s] of this.squares) { if (this.read.has(s as object)) continue; const P = (s as Petak).b?.sq?.plots; if (!P) continue; this.read.add(s as object); if (this.keys.has(key)) continue; this.keys.add(key); for (const q of P) { const k = jenis(q.what ?? '') ?? jenis(q.home?.type ?? '') ?? jenis(q.name ?? ''); if (k) this.all.push({ k, x: q.door[0], z: q.door[1] }) } } }
  /** The kind of the nearest one within d metres, or how far the nearest of one kind is. */
  near = (x: number, z: number, d = 70): string | null => { let k: string | null = null; for (const q of this.all) { const e = hypot(q.x - x, q.z - z); if (e < d) { d = e; k = q.k } } return k }
  far(kind: string, x: number, z: number) { let d = 1e9; for (const q of this.all) if (q.k === kind) d = min(d, hypot(q.x - x, q.z - z)); return d }
}

/* ---- what they do with their bodies, in the language of poses.ts ---- */
morePoses({
  /** a bow of the head, no more */ angguk: { in: .25, calm: .15, k: [[0, { np: 0 }], [.45, { np: 25, sp: 7, cp: 4 }], [1, { np: 26, sp: 8, cp: 4 }], [1.6, { np: 0, sp: 0, cp: 0 }]] },
  /** bends down, takes hold and stands something up */ bangunkan: { own: true, feet: true, in: .3, k: [[0, { py: -.3, pz: -.1, hp: 40, sp: 22, cp: 8, np: -22, X: .15, ZL: .16, ZR: -.16, PR: -26, YR: .01, SL: 12, SR: 10, W: 10, i: 1, x: .22, y: .5, z: .42, fx: 0, fy: -.3, fz: 1, bx: 0, by: 1, bz: .1, g: 60, p: 14 }], [.4, { py: -.32 }], [1.1, { py: -.06, pz: -.04, hp: 16, sp: 12, np: -12, y: .84, z: .46 }], [1.5, { py: 0, pz: 0, hp: 5, sp: 5, cp: 3, np: 2, y: .96, z: .42, PR: 0, YR: 0 }], [1.9, { iL: .2, iR: .2 }]] },
  /** both hands flat against something heavy */ mendorong: { loop: true, in: .25, k: [[0, { hp: 16, sp: 14, cp: 4, np: -20, i: 1, x: .2, y: 1.08, z: .52, fx: 0, fy: 1, fz: .3, bx: 0, by: .1, bz: 1, g: 4, p: 26 }], [.5, { sp: 17, z: .49 }], [1, {}]] },
  /** on the ground, legs stretched out, back round: finally */ duduk: { own: true, feet: true, in: .7, calm: .6, loop: true, k: [[0, { py: -.7, pz: -.06, hp: -16, sp: 22, cp: 12, np: 2, X: .1, ZL: .74, ZR: .67, PL: 36, PR: 30, W: 12, S: 13, i: 1, x: .13, y: .43, z: .3, fx: .1, fy: -.75, fz: .6, bx: 0, by: -.4, bz: -1, g: 20, p: 26 }], [2.2, { sp: 25, cp: 14, np: 10 }], [4.4, { np: 14, ny: 6 }], [5.4, { sp: 18, cp: 8, np: -14, ny: 0 }], [7.4, {}]] },
  /** two boxes in both arms, against the chest */ gendong: { loop: true, in: .3, calm: .7, k: [[0, { sp: -5, cp: -2, i: 1, x: .15, y: 1.0, z: .36, fx: 0, fy: .1, fz: 1, bx: 0, by: 1, bz: .1, g: 26, p: 20 }], [2, {}]] },
  /** a hand on somebody's forehead, the other one counting fingers */ periksa: { in: .35, calm: .4, k: [[0, { sp: 4, np: 8, iR: 1, xR: .1, yR: 1.42, zR: .42, fxR: -.1, fyR: 1, fzR: .1, bxR: 0, byR: 0, bzR: 1, gR: 4, pR: 24 }], [.6, { xR: .16 }], [1.2, { xR: .02 }], [1.8, { xR: .14, np: 10 }], [2.5, { xR: .08 }], [3, { iR: 0, vR: 0, np: 4, sp: 0 }]] },
})
const OURS = new Set<string>(['tentara', 'dokter', 'pnshijau', 'mbg', 'pastur', 'biksu'])
const act = (p: Person, n: string, dt: number) => strike(p, n as PoseName, dt), /** the boxes of the kitchen: in the hands, or not there yet */ gear = (a: Actor, on: boolean) => { if ('gear' in a.p) (a.p as unknown as { gear: boolean }).gear = on }

/** The van of the kitchen, by its key in vehicles.ts (docs/KENDARAAN.md). */
export const VAN = new Set(['mbg'])
const specOf = (r: Ride) => (r.car as unknown as { m?: { spec?: { L?: number } } } | undefined)?.m?.spec, modelOf = (r: Ride) => { const s = specOf(r); for (const k in SPECS) if ((SPECS[k] as unknown) === s) return k; return '' }, lengthOf = (r: Ride) => specOf(r)?.L ?? 4.2
export type Tuan = {
  folk: People; bus: Bus; /** the crowd's own way of getting round things */ collide(p: XZ, r: number): boolean; h(x: number, z: number): number; /** metres to the edge of the nearest road, below 0 on it */ edge(x: number, z: number): number
  rides: { all: Ride[]; lend(r: Ride): void; regain(r: Ride, s: { x: number; z: number; heading: number; speed: number; vx: number; vz: number; om: number; lean: number; wob: number; lying: boolean; still: boolean }): void; jolt(r: Ride, dx: number, dz: number, turn?: number): void }
  /** the vehicle is in the hands of the physics or of another module */ held(r: Ride): boolean; /** seconds since anybody hit anybody */ quiet(): number; /** something on the screen wants all the attention */ busy(): boolean
}
export type Saya = { x: number; z: number; hour: number; /** what you drive */ ride: Ride | null; /** on the gas */ gas: boolean }
type Kerja = Generator<void, void>
/** One of ours at work: what they do is a short script that is stepped every frame. */
type Tugas = { a: Actor; go: Kerja; pose: string; ride: Ride | null }

export class Seragam {
  private t = 0; private tick = 0; private dt = 0; private r = new Rng(2210); private me: Saya = { x: 0, z: 0, hour: 9, ride: null, gas: false }
  private nods = new Map<Person, { a: Actor; t: number }>(); private bowed = new WeakMap<Person, number>(); private looks: { p: Person; until: number }[] = []
  private work: Tugas[] = []; private stuck = 0; private next: CastLook | null = null
  /** for tests */ stats = { greet: 0, nod: 0, lift: 0, push: 0, doctor: 0, boxes: 0, rest: 0 }
  /** the vans they unload */ readonly van = VAN
  constructor(private h: Tuan) { h.bus.on(e => { if (e.t === 'shout') this.heard(e.who, e.soft) }) }

  /* ================= talking ================= */
  private say(a: Actor, how: string) { const text = ucap(a.p.look, how, 1); if (text) this.h.bus.emit({ t: 'shout', who: a, text, soft: true }) }
  /** Turns the head towards somebody for a moment. */
  private glance(a: Actor, x: number, z: number, sec: number) { a.p.lookYaw = atan2(x - a.x, z - a.z); this.looks.push({ p: a.p, until: this.t + sec }) }
  /** Whoever says something to you also looks at you (hangout.ts); the kind ones bow with it. See ucapan.ts for the words. */
  private heard(who: Actor, soft?: boolean) { const k = kindOf(who); if (!soft || !OURS.has(k) || who.by || !who.p?.g) return; if (GENTLE.has(k)) this.nod(who); this.stats.greet++ }

  /* ================= the monks go by ================= */
  private nod(a: Actor) { if (a.p.sit || a.p.acting || this.nods.has(a.p)) return; this.nods.set(a.p, { a, t: 0 }); this.stats.nod++ }
  /** Whoever meets a monk or the priest bows the head, each of them once, and gets a bow back. */
  private greet() {
    const me = this.me; for (const m of this.h.folk.near(me.x, me.z, 42)) {
      if (!GENTLE.has(kindOf(m)) || m.by) continue; for (const o of this.h.folk.near(m.x, m.z, 4.2)) {
        if (o === m || o.by || GENTLE.has(kindOf(o)) || (this.bowed.get(o.p) ?? -999) > this.t - 90) continue; const dx = m.x - o.x, dz = m.z - o.z, d = hypot(dx, dz) || 1; if ((sin(o.p.heading) * dx + cos(o.p.heading) * dz) / d < .05) continue
        this.bowed.set(o.p, this.t); if (this.r.chance(.2)) continue; this.glance(o, m.x, m.z, 1.7); this.nod(o); if ((this.bowed.get(m.p) ?? -99) < this.t - 6) { this.bowed.set(m.p, this.t); this.nod(m) } } }
  }

  /* ================= a small piece of work ================= */
  private *wait(sec: number): Kerja { for (let t = 0; t < sec; t += this.dt) yield }
  private face(a: Actor, x: number, z: number) { a.p.heading += wrap(atan2(x - a.x, z - a.z) - a.p.heading) * min(1, this.dt * 7) }
  private *turn(a: Actor, x: number, z: number, sec = .5): Kerja { for (let t = 0; t < sec; t += this.dt) { this.face(a, x, z); yield } }
  /** Straight there, round whatever is in the way. False = could not get there. */
  private *to(a: Actor, x: () => XZ, v: number, near: number, most = 26): Generator<void, boolean> {
    let side = 0, sideT = 0, best = 1e9, still = 0; for (let t = 0; t < most; t += this.dt) { const g = x(), dx = g.x - a.x, dz = g.z - a.z, d = hypot(dx, dz); if (d < near) { a.v = 0; return true } if (d < best - .08) { best = d; still = 0 } else if ((still += this.dt) > 1.1) { still = 0; best = d; side = side > 0 ? -1 : 1; sideT = .9 } sideT -= this.dt
      const w = atan2(dx, dz) + (sideT > 0 ? side * 1.2 : 0); a.p.heading += wrap(w - a.p.heading) * min(1, this.dt * 7); a.v = lerp(a.v, min(v, .5 + d * 1.6), min(1, this.dt * 6)); const q = { x: a.x + sin(a.p.heading) * a.v * this.dt, z: a.z + cos(a.p.heading) * a.v * this.dt }; this.h.collide(q, .26); a.x = q.x; a.z = q.z; yield } a.v = 0; return false
  }
  private start(a: Actor, make: (q: Tugas) => Kerja) { if (!this.h.folk.take(a, ME)) return false; const q: Tugas = { a, go: null as unknown as Kerja, pose: '', ride: null }; q.go = make(q); a.p.lookYaw = null; this.work.push(q); return true }
  private end(q: Tugas) { const i = this.work.indexOf(q); if (i >= 0) this.work.splice(i, 1); if (q.ride) { this.down(q.ride); q.ride = null } act(q.a.p, '', 0); gear(q.a, true); q.a.v = 0; if (q.a.by === ME) { q.a.p.lookYaw = null; this.h.folk.give(q.a) } }
  /** Lets go of somebody another module needs. */
  lose(a: Actor) { const q = this.work.find(q => q.a === a); if (!q) return false; this.end(q); return true }
  private down(r: Ride) { r.speed = 0; this.h.rides.regain(r, { x: r.x, z: r.z, heading: r.heading, speed: 0, vx: 0, vz: 0, om: 0, lean: r.lean, wob: 0, lying: false, still: abs(r.lean + .1) < .02 }) }

  /* ================= the soldier ================= */
  private near(kind: Kind, x: number, z: number, d: number) { let b: Actor | null = null; for (const a of this.h.folk.near(x, z, d)) { if (kindOf(a) !== kind || a.by || a.p.sit) continue; const e = hypot(a.x - x, a.z - z); if (e < d) { d = e; b = a } } return b }
  private lying = (r: Ride) => !r.car && !r.driver && abs(r.lean) > .8 && abs(r.speed) < .1 && !this.h.held(r)
  private help() {
    const me = this.me; if (this.h.quiet() < 6 || this.work.some(q => kindOf(q.a) === 'tentara')) return
    // your car does not get away: he leans against the back of it
    const c = me.ride; if (c?.car && this.stuck > 2.2) { const a = this.near('tentara', c.x, c.z, 24); if (a && this.start(a, q => this.push(q, c))) return }
    for (const r of this.h.rides.all) { if (abs(r.x - me.x) > 45 || abs(r.z - me.z) > 45 || !this.lying(r)) continue; const a = this.near('tentara', r.x, r.z, 17); if (a && this.start(a, q => this.lift(q, r))) return }
  }
  /** A scooter lies there: he bends down and stands it up, as if it were a chair. */
  private *lift(q: Tugas, r: Ride): Kerja {
    const a = q.a, R = this.h.rides, at = (k: number): XZ => { const e = -Math.sign(r.lean) || 1; return { x: r.x + cos(r.heading) * e * k + sin(r.heading) * -.1, z: r.z - sin(r.heading) * e * k + cos(r.heading) * -.1 } }
    const near = yield* this.to(a, () => at(1.12), 1.7, .3, 9); /* in the middle of a row he reaches over the others */ if ((!near && hypot(r.x - a.x, r.z - a.z) > 2.3) || !this.lying(r)) return; yield* this.turn(a, r.x, r.z); if (!this.lying(r)) return; R.lend(r); q.ride = r; q.pose = 'bangunkan'; yield* this.wait(.42); const P = R as unknown as { of: Map<Ride, { stand: number }>; circles(m: unknown): void; show(m: unknown, dt: number): void }, m = P.of.get(r)!, l0 = r.lean, p = near ? at(.66) : { x: a.x, z: a.z }
    for (let t = 0; t < 1.05; t += this.dt) { const u = smooth(0, 1.05, t); r.lean = lerp(l0, -.1, u); m.stand = u; a.x += (p.x - a.x) * min(1, this.dt * 2.6); a.z += (p.z - a.z) * min(1, this.dt * 2.6); P.circles(m); P.show(m, this.dt); yield }
    r.lean = -.1; this.down(r); q.ride = null; this.stats.lift++; yield* this.wait(.45); q.pose = ''; if (hypot(this.me.x - a.x, this.me.z - a.z) < 30) this.say(a, 'tolong'); yield* this.wait(1.2)
  }
  /** Behind your car, both hands on the boot lid, until it rolls. */
  private *push(q: Tugas, r: Ride): Kerja {
    const a = q.a, L = lengthOf(r) / 2 + .42, at = (): XZ => ({ x: r.x - sin(r.heading) * L, z: r.z - cos(r.heading) * L }); if (!(yield* this.to(a, at, 3.4, .35)) || this.me.ride !== r) return; this.say(a, 'dorong'); q.pose = 'mendorong'
    for (let t = 0; t < 7 && this.me.ride === r && abs(r.speed) < 3.4; t += this.dt) { const p = at(), d = hypot(p.x - a.x, p.z - a.z); if (d > 1.4) break; a.x = lerp(a.x, p.x, min(1, this.dt * 8)); a.z = lerp(a.z, p.z, min(1, this.dt * 8)); a.v = max(.25, abs(r.speed)); a.p.heading += wrap(r.heading - a.p.heading) * min(1, this.dt * 8); if (this.me.gas) this.h.rides.jolt(r, sin(r.heading) * 2.6 * this.dt, cos(r.heading) * 2.6 * this.dt); yield }
    this.stats.push++; q.pose = ''; a.v = 0; yield* this.wait(1.4)
  }

  /* ================= the school kitchen ================= */
  private tired = new WeakMap<Person, number>()
  /** In the morning, where the van of the kitchen stands: boxes out of the back. And after a while everybody has to sit down for a moment. */
  private kitchen() {
    const me = this.me, H = me.hour; if (H < 3 || H > 13 || this.h.quiet() < 15) return; let busy = 0; for (const q of this.work) if (kindOf(q.a) === 'mbg') busy++; if (busy > 1) return
    const van = H < 10 ? this.h.rides.all.find(r => r.car && !r.driver && abs(r.speed) < .1 && r !== me.ride && !this.h.held(r) && VAN.has(modelOf(r)) && hypot(r.x - me.x, r.z - me.z) < 60) : undefined
    if (van && !busy) { const a = this.near('mbg', van.x, van.z, 22); if (a && this.start(a, q => this.unload(q, van))) return }
    for (const a of this.h.folk.near(me.x, me.z, 26)) { if (kindOf(a) !== 'mbg' || a.by || a.p.sit) continue; const t = this.tired.get(a.p); if (t === undefined) { this.tired.set(a.p, this.t + this.r.range(4, 40)); continue } if (this.t < t || hypot(a.x - me.x, a.z - me.z) < 2.5 || this.h.edge(a.x, a.z) < .5) continue; this.tired.set(a.p, this.t + 240); if (this.start(a, q => this.sitDown(q))) return }
  }
  /** Four times between the back doors and the pile, then five minutes on the ground. */
  private *unload(q: Tugas, r: Ride): Kerja {
    const a = q.a, /* every other one of them has the boxes that are part of the cast */ boxes = (a.p.look as CastLook).variant % 2 === 0, x0 = r.x, z0 = r.z, L = lengthOf(r) / 2 + .55, back = (): XZ => ({ x: r.x - sin(r.heading) * L, z: r.z - cos(r.heading) * L }), side = this.r.chance(.5) ? 1 : -1, pile = (): XZ => ({ x: back().x + cos(r.heading) * side * 2.6 - sin(r.heading) * .9, z: back().z - sin(r.heading) * side * 2.6 - cos(r.heading) * .9 }), there = () => hypot(r.x - x0, r.z - z0) < .5 && !r.driver
    for (let i = 0; i < 3 && there(); i++) { gear(a, false); if (!(yield* this.to(a, back, 1.25, .3)) || !there()) return; yield* this.turn(a, r.x, r.z, .4); q.pose = 'bangunkan'; yield* this.wait(1.1); gear(a, true); yield* this.wait(.6); q.pose = boxes ? '' : 'gendong'; if (!(yield* this.to(a, pile, 1, .35))) break; q.pose = 'bangunkan'; yield* this.wait(.5); gear(a, false); yield* this.wait(.7); q.pose = ''; this.stats.boxes++; yield* this.wait(.3) } yield* this.sitDown(q)
  }
  private *sitDown(q: Tugas): Kerja { const a = q.a; a.v = 0; yield* this.wait(.4); q.pose = 'duduk'; this.stats.rest++; yield* this.wait(1.6); if (hypot(this.me.x - a.x, this.me.z - a.z) < 14) this.say(a, 'duduk'); const sec = this.r.range(12, 24); for (let t = 0; t < sec && this.h.quiet() > 3; t += this.dt) yield; q.pose = ''; yield* this.wait(.8) }

  /* ================= the doctor ================= */
  /** You are down: whoever will look after you gets dressed. */
  fell() { const v = this.r.int(0, VARIANTS - 1); this.next = castAs('dokter', v, this.r.int(1, 9999), this.r.next()); void wardrobe.warm([this.next]) }
  /** You open your eyes there. Somebody in white is standing in front of you. */
  woke(at: Spot) {
    for (const q of [...this.work]) if (kindOf(q.a) === 'dokter' && !q.ride) { this.end(q); this.h.folk.remove(q.a) } const look = this.next ?? castAs('dokter', this.r.int(0, VARIANTS - 1), 71, .5); this.next = null; let s: Spot | null = null
    for (const [f, e] of [/* beside the line of sight, so you see who is talking */ [1.15, .85], [1.15, -.85], [1.35, .25], [1.3, -.35], [.3, 1.35], [.3, -1.35], [1.9, 0], [-1.2, .6]]) { const x = at.x + sin(at.a) * f + cos(at.a) * e, z = at.z + cos(at.a) * f - sin(at.a) * e, q = { x, z }; if (this.h.collide(q, .3) || abs(this.h.h(x, z) - this.h.h(at.x, at.z)) > .45) continue; s = { x, z, a: atan2(at.x - x, at.z - z) }; break }
    if (!s) return; const a = this.h.folk.add(look, s); if (!this.start(a, q => this.care(q, at))) { this.h.folk.remove(a); return } this.stats.doctor++
  }
  private *care(q: Tugas, at: Spot): Kerja {
    const a = q.a, P = () => this.me, far = () => hypot(P().x - a.x, P().z - a.z) > 7; for (let t = 0; this.h.busy() && t < 120; t += this.dt) { this.face(a, at.x, at.z); yield }
    yield* this.wait(.5); q.pose = 'periksa'; this.say(a, 'bangun'); for (let t = 0; t < 3.4; t += this.dt) { this.face(a, P().x, P().z); yield; if (far()) break } q.pose = ''; for (let t = 0; t < 1 && !far(); t += this.dt) { this.face(a, P().x, P().z); yield }
    if (!far()) { this.say(a, 'pesan'); for (let t = 0; t < 4.6 && !far(); t += this.dt) { this.face(a, P().x, P().z); yield } } this.say(a, 'pamit'); yield* this.wait(1.6)
  }

  /* ================= every frame ================= */
  update(dt: number, me: Saya) {
    this.t += dt; this.dt = dt; this.me = me; this.stuck = me.ride && me.gas && abs(me.ride.speed) < .5 ? this.stuck + dt : max(0, this.stuck - dt * 3); for (let i = this.looks.length - 1; i >= 0; i--) if (this.looks[i].until < this.t) { const l = this.looks[i]; l.p.lookYaw = null; this.looks.splice(i, 1) }
    if ((this.tick -= dt) < 0) { this.tick = .3; this.greet(); this.help(); this.kitchen() }
    for (const q of [...this.work]) { if (q.a.by !== ME) { const i = this.work.indexOf(q); if (i >= 0) this.work.splice(i, 1); if (q.ride) this.down(q.ride); act(q.a.p, '', 0); gear(q.a, true); continue } if (q.go.next().done) this.end(q) }
  }
  /** After everybody has been drawn: what hands, backs and heads do on top. */
  gesture(dt: number) { for (const q of this.work) if (q.a.p.g.visible) act(q.a.p, q.pose, dt); for (const [p, n] of this.nods) { n.t += dt; if (n.t > 1.7 || (n.a.by && n.a.by !== ME) || n.a.p !== p) { act(p, '', n.t > 1.7 ? dt : 0); this.nods.delete(p) } else act(p, 'angguk', dt) } }
  /** As if nobody had been at work: for a new game or another place. */
  reset() { for (const q of [...this.work]) this.end(q); this.nods.clear(); this.stuck = 0 }
}
