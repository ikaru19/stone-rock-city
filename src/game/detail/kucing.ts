import * as THREE from 'three'
import { Rng, clamp, lerp, v3 } from '../../util'
import type { Ride, XZ } from '../types'
import { UP, wrap } from './alas'
import type { Bunyi, Jalur, Tuan } from './alas'
import { BULU, Badan, POSE, bahan, langkahKaki } from './kucing-bentuk'
import type { NamaPose } from './kucing-bentuk'
import type { Mesin } from './mesin'
/* ------------------------------------------------------------------ *
 *  THE CAT sleeps on a bonnet that is still warm, or on a scooter     *
 *  seat in the sun. Come close and it lifts its head. Get on, or      *
 *  start the engine, and it jumps down and walks off with a face.     *
 *  It is in nobody's list of things that can be hit: no blow, shot    *
 *  or wheel ever finds it, and it gets out of the way by itself.      *
 *  It comes and goes only where nobody looks.                         *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min, max, PI, atan2, exp } = Math
/** Where on a vehicle: in its own space, with the slope of the metal. */
type Alas = { x: number; y: number; z: number; tilt: number }
type Laku = 'datang' | 'intip' | 'naik' | 'pijit' | 'tidur' | 'lihat' | 'siap' | 'lompat' | 'mendarat' | 'pergi' | 'toleh' | 'duduk' | 'lari'
const V = v3(), W = v3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), E = new THREE.Euler(), O = v3(), DIR = v3(), G0 = new Map<object, Alas | null>()
/** The flattest piece of a bonnet, or null when the car has none a cat would choose. */
function kap(r: Ride): Alas | null {
  const m = r.car!.m, old = G0.get(m); if (old !== undefined) return old; const s = m.spec, long = s.L / 2 - s.g[1]; let o: Alas | null = null; if (long > .72 && !s.van) {
    const at = (x: number, z: number) => { let y = -9; for (const g of [m.paint, m.trim]) { const p = g.attributes.position, I = g.index, n = I ? I.count : p.count; for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map(e => (I ? I.getX(i + e) : i + e)), ax = p.getX(a), az = p.getZ(a), bx = p.getX(b) - ax, bz = p.getZ(b) - az, cx = p.getX(c) - ax, cz = p.getZ(c) - az, d = bx * cz - cx * bz; if (abs(d) < 1e-7) continue; const px = x - ax, pz = z - az, u = (px * cz - cx * pz) / d, v = (bx * pz - px * bz) / d; if (u < -.001 || v < -.001 || u + v > 1.001) continue; y = max(y, p.getY(a) + (p.getY(b) - p.getY(a)) * u + (p.getY(c) - p.getY(a)) * v) } } return y }
    let best = 9; for (let z = s.g[1] + .3; z < s.L / 2 - .32; z += .1) for (const x of [.24, -.24]) { const a = at(x, z - .16), b = at(x, z + .16), c = at(x, z); if (min(a, b, c) < .5 || max(a, b, c) > s.H * .8) continue; const t = atan2(a - b, .32), w = abs(t) + abs(a + b - 2 * c) * 4 + abs(z - s.g[1] - .42) * .2; if (w < best && abs(t) < .3) { best = w; o = { x, y: max(c, (a + b) / 2), z, tilt: t } } } } G0.set(m, o); return o
}
const JOK: Alas = { x: 0, y: .825, z: -.34, tilt: 0 }

class Ekor {
  b: Badan; laku: Laku = 'tidur'; t = 0; x = 0; y = 0; z = 0; a = 0; v = 0; s = 0; run = 0; gait = 0; way: number[] = []; i = 0; /** the vehicle it is on, and where it stood */ r: Ride | null = null; on: Alas = JOK; la = 0; private rx = 0; private rz = 0; private ra = 0; private seen = 0; private bored = 0; private look = 0; private up = 0; private from = v3(); private to = v3(); private dur = .42; private next: Laku = 'pergi'; private fy = 0; private back = 0; private hide = 0; private blink = 3; private shy = 0; marah = 0; private stuck = 0; private side = 1; private pp: NamaPose = 'tidur'; private tilt = 0
  constructor(private T: Tuan, bulu: Badan, private J: Jalur, private bunyi: Bunyi, private rng: Rng) { this.b = bulu }
  private go(l: Laku) { this.laku = l; this.t = 0 }
  private get d() { return hypot(this.x - this.T.pos.x, this.z - this.T.pos.z) }
  private mat(r: Ride): THREE.Matrix4 { if (r.car) return r.car.g.matrixWorld; const m = (this.T.rides['of'] as Map<Ride, { mat: THREE.Matrix4; awake: boolean }>).get(r); return m && !m.awake ? m.mat : r.g.matrixWorld }
  /** Asleep on this vehicle, as if it had been there for hours. */
  taruh(r: Ride, on: Alas) { this.r = r; this.on = on; this.la = this.rng.range(-PI, PI); if (!r.car) this.la = this.rng.chance(.5) ? PI / 2 + this.rng.range(-.4, .4) : -PI / 2 + this.rng.range(-.4, .4); this.ingat(); this.b.now.set(POSE.tidur); this.go('tidur'); this.bored = 0; this.tumpang() }
  private ingat() { const r = this.r!; this.rx = r.x; this.rz = r.z; this.ra = r.heading }
  /** Comes walking, to lie down on it. */
  datang(r: Ride, on: Alas, way: number[], x: number, z: number) { this.r = r; this.on = on; this.ingat(); this.x = x; this.z = z; this.y = this.T.tanah(x, z); this.way = way; this.i = 0; this.a = atan2(way[0] - x, way[1] - z); this.marah = 0; this.b.now.set(POSE.diri); this.go('datang') }
  /** Lies on the vehicle: goes wherever that goes. */
  private tumpang() {
    const r = this.r!, M = this.mat(r), o = this.on, k = 1.14; V.set(o.x, o.y + .004 * k, o.z).applyMatrix4(M); M.decompose(W, QA, O); QB.setFromEuler(E.set(o.tilt, 0, 0)); QA.multiply(QB); QB.setFromAxisAngle(UP, this.la); QA.multiply(QB); this.x = V.x; this.y = V.y; this.z = V.z; this.b.g.position.copy(V); this.b.g.quaternion.copy(QA); DIR.set(0, 0, 1).applyQuaternion(QA); this.a = atan2(DIR.x, DIR.z)
  }
  /** What the world does to a sleeping cat: 0 nothing, 1 it looks up, 2 it goes. */
  private gangguan(): number {
    const T = this.T, r = this.r!, d = this.d, V0 = T.driving(); if (!T.rides.all.includes(r) || r.on || r.driver || V0 === r || abs(r.x - this.rx) + abs(r.z - this.rz) > .05 || abs(wrap(r.heading - this.ra)) > .03) return 2; if (abs(r.lean) > .3) return 2
    if (this.shy > 0) return 2; if (T.sky.rain > .22) return 2; if (T.naik() === r) { if (r.car ? T.hero.state === 'door' : d < 1.3) return 2; return 1 } if (V0) return d < 7 && abs(V0.speed) > 3 ? 1 : d < 4 ? 1 : 0
    const act = T.combat.me.act; if (d < 2.6 && (act === 'wind' || act === 'swing' as never || T.combat.aiming)) return 2; if (d < 1.25 && T.hero.y > T.tanah(T.pos.x, T.pos.z) + .35) return 2; return d < 4.3 ? 1 : 0
  }
  /** A bang or a horn close by. */
  kaget(x: number, z: number, far: number) { if (hypot(x - this.x, z - this.z) < far && this.laku !== 'lompat' && this.laku !== 'siap') { if (this.r && (this.laku === 'tidur' || this.laku === 'lihat' || this.laku === 'pijit')) this.shy = 1; else this.lariDari(x, z) } }
  private lariDari(x: number, z: number) { if (this.r && this.laku !== 'datang') return; this.r = null; this.a = atan2(this.x - x, this.z - z); this.way = []; this.i = 0; this.marah = 1; this.go('lari') }

  /** False: it is gone, and nobody saw it go. */
  update(dt: number): boolean {
    const T = this.T, n = this.b.now, d = this.d, l = this.laku; this.t += dt; let pose: NamaPose = this.pp, rate = 7, yaw = 0, pitch = 0, eyes = -1; const onto = l === 'tidur' || l === 'lihat' || l === 'pijit'
    const toP = wrap(atan2(T.pos.x - this.x, T.pos.z - this.z) - this.a), headY = (T.driving() ? 1.1 : 1.5) - (this.y - T.tanah(T.pos.x, T.pos.z)) - .2, down = -atan2(headY, max(.6, d)); let gait = 0
    if (onto) {
      const g = this.gangguan(); if (this.r && !T.rides.all.includes(this.r)) { if (d > 60 || T.hid(this.x, this.z)) return false } else this.tumpang(); if (g === 2) { this.turun(); return true }
      if (d > 125 || d > 55 && T.hid(this.x, this.z)) return false
      if (l === 'tidur') { pose = 'tidur'; rate = 2.6; if (d > 5.6) this.bored = 0; if (g && (this.bored <= 0 || d < 1.7 && this.bored < 2)) { this.go('lihat'); this.look = this.rng.range(5, 9) } }
      else if (l === 'lihat') { pose = 'angkat'; rate = 5; yaw = clamp(toP, -2.3, 2.3); pitch = clamp(down, -.75, .3); if (abs(toP) > 2.4) yaw = Math.sign(this.up || toP) * 1.4; this.up = yaw; if ((this.blink -= dt) < 0) { eyes = .1; if (this.blink < -.5) this.blink = this.rng.range(2.5, 6) } if (!g && this.t > 1.6 || this.t > this.look) { this.bored = d < 1.7 ? 2 : 1; this.go('tidur') } }
      else { pose = 'pijit'; rate = 6; const k = this.t; this.la += dt * (k < 1.5 ? 2.6 : .2) * this.side; n[31] = .012 + max(0, sin(k * 7)) * .016; n[34] = .012 + max(0, -sin(k * 7)) * .016; if (k > 3.4) this.go('tidur') }
    } else switch (l) {
      case 'datang': { pose = 'diri'; if (!this.r || this.gangguan() === 2 || d < 1.2) { this.r = null; this.marah = 0; this.pergi(false); break } gait = this.jalan(dt, .62); if (this.i * 2 >= this.way.length) { this.go('intip'); this.v = 0 } if (this.t > 60) { this.r = null; this.pergi(false) } break }
      case 'intip': { pose = 'duduk'; rate = 6; const r = this.r; if (!r || this.gangguan() === 2) { this.r = null; this.pergi(false); break } V.set(this.on.x, this.on.y, this.on.z).applyMatrix4(this.mat(r)); this.hadap(V.x, V.z, dt); pitch = -.6; if (this.t > 1.1) { this.from.set(this.x, this.y, this.z); this.to.copy(V); this.la = wrap(this.a - r.heading); this.next = 'pijit'; this.dur = .46; this.go('siap') } break }
      case 'siap': { pose = 'jongkok'; rate = 18; if (this.r && this.next !== 'pijit') { this.tumpang(); const w = atan2(this.to.x - this.x, this.to.z - this.z); this.la += wrap(w - this.a) * min(1, dt * 14); this.from.set(this.x, this.y, this.z) } else this.hadap(this.to.x, this.to.z, dt, 12); if (this.t > (this.next === 'pijit' ? .34 : .2)) { if (this.next !== 'pijit') { this.r = null; this.a = atan2(this.to.x - this.x, this.to.z - this.z) } this.go('lompat') } break }
      case 'lompat': {
        const k = min(1, this.t / this.dur), up = max(0, this.to.y - this.from.y) + (this.next === 'pijit' ? .16 : .13), y = lerp(this.from.y, this.to.y, k) + 4 * k * (1 - k) * up; pose = k > .72 && this.next !== 'pijit' ? 'mendarat' : 'terbang'; rate = 16; this.x = lerp(this.from.x, this.to.x, k); this.z = lerp(this.from.z, this.to.z, k); const vy = (y - this.y) / max(dt, 1e-3); this.y = y; this.tilt = lerp(this.tilt, clamp(-vy * .2, -.7, .7), min(1, dt * 14)); this.sikap(this.tilt); if (k >= 1) { this.tilt = 0; if (this.next === 'pijit') { if (this.r && T.rides.all.includes(this.r)) { this.ingat(); this.go('pijit') } else { this.to.y = T.tanah(this.x, this.z); this.from.set(this.x, this.y, this.z); this.next = 'pergi'; this.go('lompat') } } else { this.bunyi.mrr(T.near(this.x, this.z, 13) * .8); this.go('mendarat') } } break }
      case 'mendarat': { pose = 'mendarat'; rate = 20; if (this.t > .13) this.pergi(true); break }
      case 'pergi': { const near = d < 2.4 && this.t > 1; pose = near ? 'lari' : this.marah ? 'kesal' : 'diri'; gait = this.jalan(dt, near ? 2.6 : this.marah ? .78 : .62); if (this.marah && this.back === 0 && this.s > 1.5 && !near && d > 1.4) { this.back = 1; this.go('toleh') } if (this.i * 2 >= this.way.length) { this.v = 0; if (!this.lagi()) this.go('duduk') } break }
      case 'toleh': { pose = 'kesal'; yaw = clamp(toP, -1.9, 1.9); pitch = clamp(down, -.5, .2); this.v = max(0, this.v - dt * 4); if (this.t > .45 && this.back === 1) { this.back = 2; this.bunyi.meong(T.near(this.x, this.z, 16)) } if (this.t > 1.5 || d < 1.2) this.go('pergi'); break }
      case 'duduk': { pose = 'duduk'; rate = 4; if (d < 3 && this.t > .8) { yaw = clamp(toP, -1.5, 1.5); pitch = clamp(down, -.6, .2) } else yaw = sin(this.b.t * .5) * .5; if (d < 1.6 || (this.t > 5 && this.t % 4 < dt)) { this.marah = d < 1.6 ? 1 : this.marah; if (this.lagi()) this.go('pergi') } break }
      case 'lari': { pose = 'lari'; rate = 14; gait = this.jalan(dt, 5); if (this.t > .9) { this.v = min(this.v, 2); this.pergi(true) } break }
    }
    if (!onto && l !== 'siap' && l !== 'lompat') { this.awas(dt); if (d > 88 || l !== 'datang' && l !== 'intip' && (T.hid(this.x, this.z) && d > 11 || this.tertutup(d))) { if ((this.hide += dt) > .5) return false } else this.hide = 0; const y = T.tanah(this.x, this.z); this.y += clamp(y - this.y, -dt * 3, dt * 3); if (abs(y - this.y) > .5) this.y = y; const h = .13, f = T.tanah(this.x + sin(this.a) * h, this.z + cos(this.a) * h), g = T.tanah(this.x - sin(this.a) * h, this.z - cos(this.a) * h); this.tilt = lerp(this.tilt, abs(f - g) < .2 ? -atan2(f - g, h * 2) : 0, min(1, dt * 8)); this.sikap(this.tilt) } else if (l === 'siap' && this.next === 'pijit') this.sikap(0)
    // the pose, then what the head and the paws do on their own
    this.pp = pose; B.set(POSE[pose]); if (pose !== 'tidur') { if (yaw || pitch) { B[42] = yaw; B[43] = pitch; if (pose === 'angkat') { B[15] += sin(yaw) * .018; B[17] += cos(yaw) * .012 } } } if (eyes >= 0) B[45] = eyes; this.b.ke(B, dt, rate); this.gait = lerp(this.gait, gait ? 1 : 0, 1 - exp(-dt * 9)); this.run = lerp(this.run, this.v > 1.7 ? 1 : 0, 1 - exp(-dt * 7)); if (this.gait > .03 && (pose === 'diri' || pose === 'kesal' || pose === 'lari')) langkahKaki(n, this.s, this.run, 1 - this.gait)
    this.b.kibas = lerp(this.b.kibas, l === 'tidur' ? 0 : l === 'lihat' ? .35 : this.marah && l !== 'lari' ? 1.15 : .25, min(1, dt * 3)); const show = d < 95; this.b.g.visible = show; if (show && (d < 30 || (this.fy += 1) % 3 === 0)) this.b.hitung(d < 30 ? dt : dt * 3); return true
  }
  private sikap(tilt: number) { this.b.g.position.set(this.x, this.y, this.z); this.b.g.rotation.set(tilt, this.a, 0, 'YXZ') }
  private hadap(x: number, z: number, dt: number, k = 6) { this.a += wrap(atan2(x - this.x, z - this.z) - this.a) * min(1, dt * k) }
  /** Walls between the eye and the cat. */
  private tertutup(d: number) { if (d < 7 || (this.seen = (this.seen + 1) % 12)) return this.behind; const T = this.T; O.copy(T.mata); DIR.set(this.x - O.x, this.y + .2 - O.y, this.z - O.z); const L = DIR.length(); this.behind = T.space.ready(this.x, this.z) && T.space.ray(O, DIR.divideScalar(L), L) < L - .6; return this.behind }
  private behind = false
  private jalan(dt: number, v: number) {
    const x = this.way[this.i * 2], z = this.way[this.i * 2 + 1]; this.v = lerp(this.v, v, 1 - exp(-dt * 6)); if (x !== undefined) { const dx = x - this.x, dz = z - this.z, q = hypot(dx, dz); if (q < .16) { this.i++; this.stuck = 0; return 1 } this.a += wrap(atan2(dx, dz) - this.a) * min(1, dt * 7) } const go = this.v * dt * (x === undefined ? 1 : max(.2, cos(wrap(atan2(x - this.x, z - this.z) - this.a)))); P.x = this.x + sin(this.a) * go; P.z = this.z + cos(this.a) * go; const px = P.x, pz = P.z; this.T.collide(P, .1); this.T.rides.block(P, .06); if (hypot(P.x - px, P.z - pz) > .01) { if ((this.stuck += dt) > .8) { this.stuck = 0; this.i++ } } this.s += hypot(P.x - this.x, P.z - this.z); this.x = P.x; this.z = P.z; return 1
  }
  /** Down, to the side away from the player where there is room. */
  private turun() {
    const T = this.T, r = this.r, M = r && T.rides.all.includes(r) ? r : null, h = M?.car ? M.car.m.spec : null, cx = M ? M.x : this.x, cz = M ? M.z : this.z, a = M ? M.heading : this.a, hw = h ? h.W / 2 : .35, hl = h ? h.L / 2 : .9; let best = -1e9, bx = this.x + sin(this.a) * .7, bz = this.z + cos(this.a) * .7, px = T.pos.x - this.x, pz = T.pos.z - this.z; const pl = hypot(px, pz) || 1; px /= pl; pz /= pl
    for (let i = 0; i < 14; i++) { const w = a + (i / 14) * PI * 2, s = sin(w), c = cos(w); let k = .4; for (; k < 3.4; k += .1) { const dx = this.x + s * k - cx, dz = this.z + c * k - cz, f = dx * sin(a) + dz * cos(a), l = dx * cos(a) - dz * sin(a); if (abs(f) > hl + .3 || abs(l) > hw + .3) break } const x = this.x + s * k, z = this.z + c * k; if (k > 2.3 && h) continue; if (!this.J.nav.clear(x, z)) continue; Z.x = x; Z.z = z; if (T.rides.block(Z, .16)) continue; const rd = T.road(x, z).d, g = -k * 1.6 - (s * px + c * pz) * 1.1 + (rd < .2 ? -2.5 : 0) - (hypot(x - T.pos.x, z - T.pos.z) < .8 ? 3 : 0) + this.rng.range(0, .3); if (g > best) { best = g; bx = x; bz = z } }
    this.to.set(bx, T.tanah(bx, bz), bz); this.from.set(this.x, this.y, this.z); this.dur = clamp(.3 + hypot(bx - this.x, bz - this.z) * .13, .34, .56); this.next = 'pergi'; this.shy = 0; this.marah = T.sky.rain > .22 && this.d > 6 ? 0 : 1; this.back = this.marah ? 0 : 2; this.s = 0; this.go('siap')
  }
  /** Off it goes. `now`: it does not wait for a way. */
  private pergi(now: boolean) { this.s = 0; this.way = []; this.i = 0; if (!this.lagi() && !now) { this.go('duduk'); return } this.go('pergi') }
  /** A way to somewhere out of sight, not over the road. */
  private lagi(): boolean {
    const T = this.T, r = this.rng, away = atan2(this.x - T.pos.x, this.z - T.pos.z); let best: XZ | null = null, top = -1e9; for (let i = 0; i < 26; i++) { const a = away + r.range(-2.2, 2.2), l = r.range(5, 24), x = this.x + sin(a) * l, z = this.z + cos(a) * l; if (!T.space.ready(x, z) || T.road(x, z).d < .25 || !this.J.nav.clear(x, z)) continue; let k = -abs(wrap(a - away)) * 2 - l * .12; if (T.road((x + this.x) / 2, (z + this.z) / 2).d < -.3) k -= 14; if (T.hid(x, z)) k += 3; O.copy(T.mata); DIR.set(x - O.x, T.tanah(x, z) + .2 - O.y, z - O.z); const L = DIR.length(); if (T.space.ray(O, DIR.divideScalar(L), L) < L - .5) k += 7; if (k > top) { top = k; best = { x, z } } } if (!best) return false; const w = this.J.cari(this, best, 1600); if (!w) return false; this.way = w; this.i = 0; return true
  }
  /** Something on wheels comes: aside. Whatever happens, no wheel ever reaches it. */
  private awas(dt: number) {
    const T = this.T, one = (x: number, z: number, a: number, v: number, hw: number, f1: number, f0: number) => { const dx = this.x - x, dz = this.z - z, s = sin(a), c = cos(a), f = dx * s + dz * c, l = dx * c - dz * s; if (abs(l) > hw + .9 || f < f0 - .5) return; if (f > f1 + abs(v) * 1.2 + .8) return; const side = l >= 0 ? 1 : -1; if (abs(v) > .4 && this.laku !== 'lari' && f > f1 - .2 && abs(l) < hw + .5) { this.way = [this.x + c * side * 3, this.z - s * side * 3]; this.i = 0; this.r = null; this.marah = 1; this.v = 3; this.a = atan2(c * side, -s * side); this.go('lari') } if (f < f1 + .3 && f > f0 - .15 && abs(l) < hw + .22) { const p = hw + .24 - abs(l); this.x += c * side * min(p, dt * 9); this.z -= s * side * min(p, dt * 9) } }
    for (const m of T.traffic.movers) if (abs(m.fx - this.x) < 16 && abs(m.fz - this.z) < 16) one(m.fx, m.fz, m.heading, m.v, m.half, m.front, -m.back); const D = T.driving(); if (D && abs(D.x - this.x) < 22 && abs(D.z - this.z) < 22) { const h = D.car ? D.car.m.spec.L / 2 : .95, v = D.speed; one(D.x, D.z, v < 0 ? D.heading + PI : D.heading, v, D.car ? D.car.m.spec.W / 2 : .35, h, -h) }
    if (!D && this.d < .55) { const s = (this.x - T.pos.x) / (this.d || 1), c = (this.z - T.pos.z) / (this.d || 1); this.x += s * dt * 2.4; this.z += c * dt * 2.4 }
  }
  buang() { this.b.g.visible = false }
}
const B = POSE.diri.slice(), P: XZ = { x: 0, z: 0 }, Z: XZ = { x: 0, z: 0 }

/** All cats: seldom more than one, and one for your own warm car. */
export class Kucing {
  readonly ekor: Ekor[] = []; private pool: Badan[] = []; private t = 1; private cool = 0; private own = 40; private r = new Rng(407); /** for tests */ stats = { tidur: 0, datang: 0, hilang: 0 }; private warm = 30; /** the vehicle you rode last */ private last: Ride | null = null; /** a seat that somebody has covered: detail/juru-parkir.ts */ dipakai: (r: Ride) => boolean = () => false
  constructor(private T: Tuan, private J: Jalur, private mesin: Mesin, private bunyi: Bunyi) { for (const k of BULU) { bahan(k); const b = new Badan(k); T.scene.add(b.g); this.pool.push(b) } for (const b of this.pool) b.g.scale.multiplyScalar(1e-4) }
  /** Is one lying on this vehicle? */
  di(r: Ride) { return this.ekor.some(e => e.r === r && e.laku !== 'datang' && e.laku !== 'intip') }
  private taken(r: Ride) { return this.dipakai(r) || this.ekor.some(e => e.r === r || hypot(e.x - r.x, e.z - r.z) < 24) }
  private body() { return this.pool.length ? this.pool.splice(this.r.int(0, this.pool.length - 1), 1)[0] : null }
  update(dt: number) {
    if (this.warm > 0) { const c = this.T.mata; for (const b of this.pool) b.g.position.set(c.x, c.y - .4, c.z + .2); if (!--this.warm) for (const b of this.pool) { b.g.scale.setScalar(1.14); b.g.visible = false } return }
    this.cool -= dt; this.own -= dt; this.last = this.T.driving() ?? this.last; for (let i = this.ekor.length; i-- > 0;) { const e = this.ekor[i]; if (e.update(dt)) continue; e.buang(); this.pool.push(e.b); this.ekor.splice(i, 1); this.cool = max(this.cool, this.r.range(25, 70)); this.stats.hilang++ }
    if ((this.t -= dt) > 0) return; this.t = 1.3; const T = this.T; if (T.sky.rain > .08 || this.ekor.length >= 2) return
    // what you came with: a bonnet that is still warm, or a saddle in the sun
    if (this.own < 0) for (const r of T.rides.all) { if (!r.car) { if (r !== this.last || r.driver || r === T.driving() || r === T.naik() || abs(r.lean) > .25 || this.taken(r)) continue; const d = hypot(r.x - T.pos.x, r.z - T.pos.z); if (d < 12 || d > 60 || !T.hid(r.x, r.z)) continue; this.own = 25; if (!this.cerah(r)) return; this.tidur(r, JOK); this.own = this.r.range(260, 560); return } if ( r.driver || r === T.driving() || r === T.naik() || this.mesin.panas(r) < .3) continue; const d = hypot(r.x - T.pos.x, r.z - T.pos.z); if (d > 60 || this.taken(r)) continue; const on = T.rusak(r) > .05 ? null : kap(r); if (!on) continue; if (T.hid(r.x, r.z) && d > 12) { this.tidur(r, on); this.own = this.r.range(260, 560); return } if (d > 5 && d < 34 && this.panggil(r, on)) { this.own = this.r.range(260, 560); return } }
    if (this.cool > 0) return; const L: [Ride, Alas][] = []; for (const r of T.rides.all) { if (r.driver || r.on || r.speed || r.dinas || r === T.driving() || r === T.naik() || this.dipakai(r)) continue; const d = hypot(r.x - T.pos.x, r.z - T.pos.z); if (d < 15 || d > 100 || (d < 92 && !T.hid(r.x, r.z)) || !T.space.ready(r.x, r.z)) continue; if (r.car) { if (this.mesin.panas(r) < .25) continue; const on = T.rusak(r) > .05 ? null : kap(r); if (on) L.push([r, on]) } else if (abs(r.lean) < .25) L.push([r, JOK]) }
    if (!L.length) return; const cars = L.filter(q => q[0].car), jauh = (r: Ride) => hypot(r.x - T.pos.x, r.z - T.pos.z), [r, on] = this.r.pick(cars.length && this.r.chance(.45) ? cars : L.sort((a, b) => jauh(a[0]) - jauh(b[0])).slice(0, 9)) /* one of the nearer ones, or nobody ever meets it */; if (!r.car && !this.cerah(r)) return /* one look at the sun at a time: there are hundreds of seats */; this.tidur(r, on); this.cool = this.r.range(40, 80)
  }
  /** Does the sun shine on this seat? */
  private cerah(r: Ride) { const T = this.T, s = T.sky; if (s.night > .1 || s.rain > .05 || s.sunDir.y < .2) return false; O.set(r.x - sin(r.heading) * .34, T.tanah(r.x, r.z) + 1, r.z - cos(r.heading) * .34); return T.space.ray(O, DIR.copy(s.sunDir), 45) >= 45 }
  private tidur(r: Ride, on: Alas) { const b = this.body(); if (!b) return; const e = new Ekor(this.T, b, this.J, this.bunyi, this.r); e.taruh(r, on); b.g.visible = true; this.ekor.push(e); this.stats.tidur++ }
  /** From behind a corner, on foot. */
  private panggil(r: Ride, on: Alas) {
    const T = this.T, q = this.r; for (let i = 0; i < 9; i++) { const a = q.range(-PI, PI), l = q.range(7, 19), x = r.x + sin(a) * l, z = r.z + cos(a) * l; if (!T.space.ready(x, z) || T.road(x, z).d < .3 || hypot(x - T.pos.x, z - T.pos.z) < 8 || !this.J.nav.clear(x, z)) continue; if (!T.hid(x, z)) { O.copy(T.mata); DIR.set(x - O.x, T.tanah(x, z) + .25 - O.y, z - O.z); const L = DIR.length(); if (T.space.ray(O, DIR.divideScalar(L), L) > L - .6) continue }
      const side = q.chance(.5) ? 1 : -1; for (const s of [side, -side]) { V.set(s * (r.car!.m.spec.W / 2 + .34), 0, on.z).applyMatrix4(r.car!.g.matrixWorld); const e = { x: V.x, z: V.z }; if (!this.J.nav.clear(e.x, e.z)) continue; const w = this.J.cari({ x, z }, e, 1500); if (!w) return false; let road = 0; for (let k = 0; k < w.length; k += 2) if (T.road(w[k], w[k + 1]).d < -1) road++; if (road) return false; const b = this.body(); if (!b) return false; const c = new Ekor(T, b, this.J, this.bunyi, q); c.datang(r, { ...on, x: abs(on.x) * s }, w, x, z); b.g.visible = true; this.ekor.push(c); this.stats.datang++; return true } } return false
  }
  /** For tests and for noise: something loud at a place. */
  kaget(x: number, z: number, far: number) { for (const e of this.ekor) e.kaget(x, z, far) }
  /** Puts one to sleep on this very vehicle, for tests. */
  coba(r: Ride) { const on = r.car ? kap(r) : JOK; if (!on) return false; this.tidur(r, on); return true }
  calm() { for (const e of this.ekor.splice(0)) { e.buang(); this.pool.push(e.b) } this.cool = 5 }
}
