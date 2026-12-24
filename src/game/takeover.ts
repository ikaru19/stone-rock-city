import * as THREE from 'three'
import { Rng, lerp, smooth, v3 } from '../util'
import type { Person } from '../people'
import type { Player } from '../player'
import type { Actor, Bus, Drivers, People, Place, Ride, Spot, XZ } from './types'
import type { Rides, Solid } from './rides'
import { Cabins, cabinOf, openCabin } from './cabin'
import { Poser, poseTime, strike } from './poses'
import { doorOf } from '../vehicles'

/* ------------------------------------------------------------------ *
 *  TAKEOVER: getting somebody out of a vehicle that is in use.     *
 *  Walk to the door, a tug of war on the E key, out they come, in you *
 *  get. No tools, no tricks: whoever holds on longer has the vehicle. *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min, max, PI, atan2 } = Math, wrap = (a: number) => atan2(sin(a), cos(a))
/** Half the width and half the length. */
export const half = (r: Ride): [number, number] => r.car ? [r.car.m.spec.W / 2, r.car.m.spec.L / 2] : [.36, .95]
/** Metres from a point to the body. */
export function reach(r: Ride, x: number, z: number) { const s = sin(r.heading), c = cos(r.heading), dx = x - r.x, dz = z - r.z, [hw, hl] = half(r); return hypot(max(0, abs(dx * c - dz * s) - hw), max(0, abs(dx * s + dz * c) - hl)) }
/** Pushes a person out of a vehicle, the shortest way. */
export function shove(p: XZ, r: number, q: Ride) {
  const s = sin(q.heading), c = cos(q.heading), dx = p.x - q.x, dz = p.z - q.z, l = dx * c - dz * s, f = dx * s + dz * c, [hw, hl] = half(q), u = hw + r - abs(l), v = hl + r - abs(f); if (u <= 0 || v <= 0) return false
  if (u < v) { const k = l < 0 ? -u : u; p.x += c * k; p.z -= s * k } else { const k = f < 0 ? -v : v; p.x += s * k; p.z += c * k } return true
}
/** What the E key is about when several things are in reach: the lowest number. Close by counts, and so does looking at it. */
export const worth = (at: XZ, heading: number, to: XZ, gap: number) => gap + abs(wrap(atan2(to.x - at.x, to.z - at.z) - heading)) * .6
const NONE: Solid[] = []
/** Walks the player somewhere by themselves, with the ordinary walking animation. */
export class Steps {
  on = false; /** the last walk ended because something was in the way */ blocked = false; private p: XZ[] = []; private face = 0; private t = 0; private best = 9; private still = 0; private end: ((ok: boolean) => void) | null = null
  constructor(private hero: Player) {}
  go(p: XZ[], face: number, end: (ok: boolean) => void) { this.p = p; this.face = face; this.t = this.still = 0; this.best = 9; this.end = end; this.on = true; this.blocked = false }
  stop() { this.finish(false) }
  private stuck() { this.blocked = true; this.finish(false) }
  private next() { this.p.shift(); this.best = 9; this.still = 0 }
  private finish(ok: boolean) { if (!this.on) return; this.on = false; const f = this.end; this.end = null; f?.(ok) }
  update(dt: number) {
    const H = this.hero, q = this.p[0], dx = q.x - H.x, dz = q.z - H.z, L = hypot(dx, dz); if ((this.t += dt) > 7) return this.stuck()
    if (L < this.best - .02) { this.best = L; this.still = 0 } else if ((this.still += dt) > .5 && (this.p.length > 1 || L > .05)) { if (this.p.length > 1 && L < 1) { this.next(); return } return this.p.length < 2 && L < .9 ? this.finish(true) : this.stuck() } // no way through: close enough is good enough
    if (this.p.length > 1 ? L > .5 : L > .34) { H.update(dt, { f: 1, s: 0, run: false, jog: this.p.length > 1 || L > 1.7 }, atan2(dx, dz) + PI, NONE); return } if (this.p.length > 1) { this.next(); return }
    const k = min(1, dt * 9), e = wrap(this.face - H.me.heading); H.speed *= 1 - min(1, dt * 12); H.x += dx * k; H.z += dz * k; H.me.heading += e * k; H.update(dt, IDLE, 0, NONE); if (L < .05 && abs(e) < .12) this.finish(true)
  }
}
export const IDLE = { f: 0, s: 0, run: false, jog: false }
/** The way round a vehicle to a spot beside it. side: 1 left, -1 right. gap: from the body. ahead: from the middle. */
export function around(r: Ride, from: XZ, side: 1 | -1, gap: number, ahead: number): XZ[] {
  const s = sin(r.heading), c = cos(r.heading), [hw, hl] = half(r), P = (l: number, f: number): XZ => ({ x: r.x + c * l + s * f, z: r.z - s * l + c * f }), dx = from.x - r.x, dz = from.z - r.z, l = dx * c - dz * s, f = dx * s + dz * c, end = P(side * (hw + gap), ahead)
  if (l * side > hw * .8) return [end]; const e = abs(f) > hl ? Math.sign(f) : f + ahead > 0 ? 1 : -1, o = P(side * (hw + .5), e * (hl + .45)); return abs(f) > hl ? [o, end] : [P(-side * (hw + .5), e * (hl + .5)), o, end]
}
const CARD = `#tarik{position:fixed;z-index:4;left:50%;bottom:clamp(116px,19vh,190px);width:min(264px,calc(100vw - 32px));transform:translate(-50%,10px);opacity:0;visibility:hidden;transition:opacity .14s,transform .16s,visibility 0s .16s;padding:11px 14px 13px;background:#14604a;color:#fffaf0;border-radius:9px;box-shadow:inset 0 0 0 2px #14604a,inset 0 0 0 3.5px #f4f1e6,0 4px 16px #0007;font:600 14px/1.3 "Trebuchet MS",Verdana,sans-serif;text-align:center}#tarik.on{opacity:1;visibility:visible;transform:translate(-50%,0);transition:opacity .12s,transform .16s}
#tarik b{display:block;font-size:18px}#tarik i{display:block;height:16px;margin:8px 0;background:#0f4536;border-radius:4px;overflow:hidden}#tarik i::before{content:"";display:block;height:100%;width:calc(var(--g)*100%);background:#ffd25e}#tarik kbd{font:inherit;background:#f4f1e6;color:#14604a;border-radius:4px;padding:1px 8px 2px}@media (min-width:760px){#tarik{left:calc(50% + min(22vw,300px))}}`
type Said = [...string[]]; const both = (all: Said, car: Said, bike: Said): Record<Ride['kind'], Said> => ({ car: [...all, ...car], scooter: [...all, ...bike] })
const SAY = { hey: both(['Lho, lho! Mau apa?', 'Heh! Lepas!', 'Ini masih cicilan, Mas!'], ['Mas, salah mobil!', 'Pintunya, Mas! Pintunya!'], ['Mas, salah motor!', 'Heh, tanganku!']), meek: both(['Iya, iya! Ambil!', 'Jangan galak-galak, Mas.'], [], []), win: both(['Baru dicuci itu!', 'Bensinnya baru tak isi!'], ['Mas, SIM saya di dalam!', 'Belanjaanku masih di belakang!'], ['Dompetku! Dompetku di jok!', 'Jas hujanku di bagasi!']), lose: both(['Enak aja!', 'Kerja, Mas. Kerja.'], ['Belajar nyetir dulu sana!'], ['Naik angkot aja sana!']) }
/** When there is no way round to the door. */
export const BLOCKED = 'Nggak bisa lewat. Coba dari sisi lain.'

export type TakeoverHost = {
  scene: THREE.Object3D; place: Place; people: People; drivers: Drivers & { /** stop and wait, or drive on; rush = seconds of hurrying away */ hold(r: Ride, on: boolean, rush?: number): void }; rides: Rides; cabins: Cabins; bus: Bus; hero: Player; door(): void
  /** the player sits on or in it now */ got(r: Ride): void
  /** true when nobody would see somebody vanish there */ hid?(x: number, z: number): boolean
  /** what is printed on the key to pull with */ key?(): string
}
export class Takeover {
  step: '' | 'walk' | 'tug' | 'pull' | 'seat' | 'lost' = ''; ride: Ride | null = null; /** 0 .. 1, at 1 they let go */ grip = 0
  private t = 0; private yank = 0; private sent = false; private own = false; private steps: Steps; private me: Person; private chest = v3(); private hip = v3(); private out: { a: Actor; pose: Poser; t: number } | null = null; private from = v3(); private to = v3(); private side: 1 | -1 = 1; private card: HTMLElement | null = null; private rng = new Rng(77); private ghost: Actor | null = null
  constructor(private h: TakeoverHost) { this.steps = new Steps(h.hero); this.me = h.hero.me }
  get active() { return this.step !== '' }
  /** Whoever sits at the wheel, or in the saddle. */
  private driver() { const r = this.ride!; return r.car ? cabinOf(r.car)?.driver ?? null : r.driver }
  private say(list: Record<Ride['kind'], string[]>) { const g = this.ghost; if (g) this.h.bus.emit({ t: 'shout', who: g, text: this.rng.pick(list[this.ride!.kind]) }) }
  start(r: Ride) {
    if (this.step || !r) return; this.ride = r; this.step = 'walk'; this.t = this.grip = 0; this.sent = false; this.h.drivers.hold(r, true); if (r.car) { this.own = !cabinOf(r.car); openCabin(r.car, { seed: r.car.g.id * 7 }); this.h.cabins.hold = r.car }
  }
  /** One pull. The host calls it for every press of E. */
  press() { if (this.step === 'tug') { this.grip += .135; this.yank = .16 } }
  /** Walk away from it; does nothing once they are coming out. */
  cancel() { if (this.step === 'walk' || (this.step === 'tug' && this.t > .3)) this.leave(3) }
  /** Ends it right here, in whatever step, because the host puts the player somewhere else. Gives back the vehicle when its driver is already out of it: that one stands about now. */
  stop(): Ride | null {
    const r = this.ride, s = this.step; if (!r || !s) return null; strike(this.me, '', 0); if (s === 'walk' || s === 'tug') { this.leave(0); return null } this.step = ''; this.ride = this.ghost = null; if (s === 'lost') return null
    if (s === 'pull') { this.h.drivers.detach(r); this.h.rides.adopt(r) } if (r.car) cabinOf(r.car)?.close(); this.h.cabins.hold = null; return r
  }
  private leave(rush: number) { const r = this.ride!; this.steps.stop(); this.show(false); if (r.car) { const c = cabinOf(r.car); c?.door(0); if (this.own) c?.close(); this.h.cabins.hold = null } this.h.drivers.hold(r, false, rush); this.step = ''; this.ride = null; this.ghost = null }
  private show(on: boolean) {
    if (!this.card) { if (!on) return; const s = document.createElement('style'); s.textContent = CARD; document.head.append(s); this.card = document.createElement('section'); this.card.id = 'tarik'; this.card.innerHTML = '<b></b><i></i><span><kbd>E</kbd> tarik terus</span>'; document.body.append(this.card) }
    this.card.classList.toggle('on', on); if (on) { this.card.querySelector('b')!.textContent = this.ride!.name; this.card.querySelector('kbd')!.textContent = this.h.key?.() ?? 'E'; this.card.style.setProperty('--g', this.grip.toFixed(3)) }
  }
  private stand(p: Person, at: Spot) { const y = this.h.place.h(at.x, at.z); p.g.position.set(at.x, y, at.z); p.g.rotation.y = p.heading = at.a; p.speed = 0 }
  /** Every frame, also when nothing happens: people who were thrown out still have to get up. True while it moves the player. */
  update(dt: number): boolean {
    this.rise(dt); const r = this.ride, H = this.h.hero, me = this.me; if (!this.step || !r) return false; this.t += dt; const c = r.car ? cabinOf(r.car) ?? null : null
    if (this.step === 'walk') {
      if (this.steps.on) { this.steps.update(dt); return true } if (r.speed > .1) { H.update(dt, IDLE, 0, NONE); return true }
      const s = sin(r.heading), k = cos(r.heading); let way: XZ[], face: number; if (r.car && c) { const p = c.spots().puller; this.side = -1; way = around(r, H, -1, .44, (p.x - r.x) * s + (p.z - r.z) * k); way[way.length - 1] = { x: p.x, z: p.z }; face = p.a } else { this.side = (H.x - r.x) * k - (H.z - r.z) * s > 0 ? 1 : -1; way = around(r, H, this.side, .3, -.1); face = r.heading - this.side * PI / 2 }
      this.steps.go(way, face, ok => { if (this.step !== 'walk') return; if (!ok) { if (this.steps.blocked) this.h.bus.emit({ t: 'note', text: BLOCKED }); return this.leave(0) } this.step = 'tug'; this.t = 0; this.grip = .38; const p = this.driver(); this.ghost = p ? { p, x: r.x, z: r.z, v: 0, by: 'jack', brave: r.hard } : null; this.say(r.hard < .32 ? SAY.meek : SAY.hey); if (r.car) this.h.door() }); return true
    }
    if (this.step === 'tug') {
      const p = this.driver(), meek = r.hard < .32; if (p) { p.bones[2].getWorldPosition(this.chest); this.chest.y += .05 } this.yank = max(0, this.yank - dt); c?.door(min(.5, this.t * 2) + this.grip * .25); me.update(dt); strike(me, 'struggle', dt, { target: this.chest, speed: 1 + this.yank * 3 })
      this.grip += meek ? dt * 1.6 : -dt * lerp(.13, .36, r.hard) - (sin(this.t * 5.2) > .93 ? dt * r.hard * .8 : 0); this.show(!meek); if (this.grip >= 1) this.win(r); else if (this.grip <= 0 || this.t > 7) this.lose(r); return true
    }
    if (this.step === 'pull') {
      const o = this.out!; if (r.car) { c?.door(min(1, .6 + this.t * 4)); o.a.p.g.updateMatrixWorld(true); o.a.p.bones[2].getWorldPosition(this.chest); this.chest.y += .1 } me.update(dt); strike(me, r.car ? 'pull' : 'shove', dt, { target: r.car ? this.chest : null })
      if (!this.sent && this.t > .3) { this.sent = true; this.say(SAY.win); this.h.bus.emit({ t: 'crime', what: 'carjack', x: r.x, z: r.z, ride: r, victim: o.a }) }
      if (this.t < (r.car ? poseTime('pull') : .75)) return true; strike(me, '', dt); this.step = 'seat'; const D = this.h; D.drivers.detach(r); D.rides.adopt(r); const got = () => { this.step = ''; this.ride = this.ghost = null; D.cabins.hold = null; D.got(r) }
      if (r.car) H.board({ x: r.x, z: r.z, heading: r.heading, w: r.car.m.spec.W, seatZ: doorOf(r.car) }, () => { this.empty(r); D.rides.mount(r, me); D.cabins.board(r.car!, me); D.door(); got() }); else { D.rides.mount(r, me); got() } return true
    }
    if (this.step === 'seat') { H.update(dt, IDLE, 0, NONE); return true }
    me.update(dt); strike(me, 'shoved', dt); if (this.t > poseTime('shoved')) { strike(me, '', dt); this.step = ''; this.ride = null } return true
  }
  private win(r: Ride) {
    const D = this.h, H = D.hero, me = this.me; this.show(false); this.step = 'pull'; this.t = 0; let a: Actor
    if (r.car) {
      const c = cabinOf(r.car)!, sp = c.spots(); c.hip(this.hip); const look = c.leave()!; a = D.people.add(look, sp.pulled); D.people.take(a, 'jack'); this.stand(a.p, sp.pulled); a.p.update(1 / 60); const v = strike(a.p, 'pulled', 0, { target: this.hip })!; v.snap(); this.up(); this.out = { a, pose: v, t: 0 }; H.x = sp.puller.x; H.z = sp.puller.z; this.stand(me, sp.puller)
    } else {
      const p = r.driver!, s = sin(r.heading), c = cos(r.heading), l = -this.side * 1.05, at = { x: r.x + c * l - s * .25, z: r.z - s * l - c * .25, a: r.heading - this.side * .5 }; D.place.collide(at, .3); p.g.getWorldPosition(this.from); a = D.people.add(p.look, at); D.people.take(a, 'jack'); const lid = p.bones[4].getObjectByName('lid'); if (lid) a.p.bones[4].add(lid); p.g.visible = false
      this.to.set(at.x, D.place.h(at.x, at.z), at.z); this.stand(a.p, at); a.p.g.position.copy(this.from); a.p.update(1 / 60); this.up(); this.out = { a, pose: strike(a.p, 'fall', 0)!, t: 0 }
    } a.brave = r.hard; const g = this.ghost; if (g) { g.p = a.p; g.x = a.x; g.z = a.z } // the bubble goes with them
  }
  private lose(r: Ride) { this.say(SAY.lose); this.h.bus.emit({ t: 'crime', what: 'alarm', x: r.x, z: r.z, ride: r }); const t = this.ride; this.leave(5); this.ride = t; this.step = 'lost'; this.t = 0 }
  /** Whoever sat in the back gets out on the other side, where the body of the car hides the moment. */
  private empty(r: Ride) {
    const D = this.h, a = r.heading, s = sin(a), c = cos(a), l = half(r)[0] + .45; cabinOf(r.car!)?.people.forEach((p, i) => { const at = { x: r.x + c * l - s * (.2 + i * .75), z: r.z - s * l - c * (.2 + i * .75), a: a + PI / 2 }; D.place.collide(at, .3); const q = D.people.add(p.look, at); q.brave = .15; D.people.give(q); this.left.push(q); if (!i) D.bus.emit({ t: 'shout', who: q, text: this.rng.pick(['Kiri, Pir! Kiri!', 'Saya turun sini saja!', 'Lho, ongkosnya gimana?']) }) })
  }
  /** The person on the ground: first down, then up again, then they are the neighbourhood's business. */
  private up() { const o = this.out; if (!o) return; this.out = null; this.h.people.give(o.a); this.left.push(o.a) }
  private left: Actor[] = []; private sweep = 0
  /** They were extra people, so once they are far away and out of sight they are gone for good. */
  private tidy(dt: number) {
    if ((this.sweep -= dt) > 0) return; this.sweep = 1; const H = this.h.hero
    for (let i = this.left.length - 1; i >= 0; i--) { const a = this.left[i]; if (a.by || a.p.acting) continue; const d = hypot(a.x - H.x, a.z - H.z); if (d > 26 && (this.h.hid ? this.h.hid(a.x, a.z) : d > 70)) { this.left.splice(i, 1); this.h.people.remove(a) } }
  }
  private rise(dt: number) {
    if (this.left.length) this.tidy(dt); const o = this.out; if (!o) return; o.t += dt; const p = o.a.p, car = this.ride?.car || o.pose.name === 'pulled', first = car ? poseTime('pulled') : poseTime('fall') + .25; if (!car && o.t < .4) { const k = smooth(0, .36, o.t); p.g.position.lerpVectors(this.from, this.to, k); p.g.position.y = lerp(this.from.y, this.to.y, k * k) } p.speed = 0; p.update(dt)
    if (o.t < first) { strike(p, car ? 'pulled' : 'fall', dt, { target: car ? this.hip : null }); return } if (o.t < first + poseTime('getUp')) { strike(p, 'getUp', dt); return } strike(p, '', dt); this.up()
  }
}

