import * as THREE from 'three'
import type { Sound } from '../../audio'
import type { Person } from '../../people'
import { Rng, clamp, v3 } from '../../util'
import type { Life } from '../life'
import type { Pickups } from '../pickups'
import { strike, type PoseName, type PoseOpts } from '../poses'
import type { Rides } from '../rides'
import { Nav, type Stall } from '../shops'
import type { State } from '../state'
import type { Townsfolk } from '../town'
import type { Actor, Bus, Now, Place, Ride, XZ } from '../types'
import { giliran, jatah, type Giliran } from './bersama'
/* ------------------------------------------------------------------ *
 *  THE STAGE for the small scenes with people in this folder: walking *
 *  somewhere, coming from behind something, going away unseen, small  *
 *  things that fall and stay on the ground. Nobody appears or         *
 *  vanishes while it could be seen.                                   *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min, max, atan2, PI } = Math
export const wrap = (a: number) => a - PI * 2 * Math.round(a / (PI * 2)), jarak = (a: XZ, b: XZ) => hypot(a.x - b.x, a.z - b.z)
/** The name under which these people are borrowed. */
export const KAMI = 'orang'
/** What the scenes need from the game. */
export type Tuan = {
  scene: THREE.Object3D; cam: THREE.Camera; /** the ground for feet, parked vehicles included */ place: Place; /** the ground without vehicles */ land: Place; /** out of vehicles that are driving about */ block(p: XZ, r: number): boolean
  people: Townsfolk; rides: Rides; life: Life; shops: Stall[]; pickups: Pickups; state: State; bus: Bus; snd: Sound
  ray(o: THREE.Vector3, d: THREE.Vector3, m: number): number; /** is the picture of the town there already? */ siap(x: number, z: number): boolean
  /** what a local calls this street */ nama(x: number, z: number): string; /** the alley you are in, or nothing. tepi: how far beside the path still counts */ gang(x: number, z: number, tepi?: number): string | null
  /** the vehicle you sit in */ naik(): Ride | null; /** the vehicle you are walking to right now */ menuju(): Ride | null
  /** on the ground, falling, held, reading a paper: not a moment for a talk */ sibuk(): boolean; /** thrown off a vehicle or knocked down */ jatuh(): boolean; /** something flat lands on your back, or on a car body */ plak(x: number, z: number, body: boolean): void; /** the police or a crowd is after you, a fight, a shot, a mission that has something to say */ gawat(): boolean
  me: Person; kaki: { x: number; y: number; z: number; speed: number }; /** 0 to 1: how loud something over there is */ near(x: number, z: number, far: number): number; /** where the camera looks, for sounds left and right */ pandang(): number
}
/** One walk: kept by whoever walks. */
export type Jalan = { a: Actor; v: number; way: number[]; i: number; gx: number; gz: number; look: number; /** seconds without getting anywhere */ macet: number; lat: number }
/** Something small that fell. */
type Jatuhan = { o: THREE.Object3D; vx: number; vy: number; vz: number; s: THREE.Vector3; /** how it lies */ q: THREE.Quaternion; lift: number; t: number; /** stays at least this long */ tahan: number; diam: boolean; plak?: (j: Jatuhan) => boolean; bunyi?: () => void }
const O = v3(), D = v3(), P0 = v3(), Q0 = new THREE.Quaternion(), T: XZ = { x: 0, z: 0 }

export class Panggung {
  readonly nav: Nav; readonly r = new Rng(9107); dt = 0; t = 0; now!: Now; readonly P: XZ = { x: 0, z: 0 }; /** height of the ground under you */ private dir = v3(0, 0, 1)
  private stale = 0; readonly giliran: Giliran; /** a plastic bag on somebody's head in the rain, see hujan.ts */ topi: (a: Actor, mau: boolean, kini?: boolean) => void = () => {}; private things: Jatuhan[] = []; /** longest search for a way, ms, for tests */ berat = 0
  constructor(readonly h: Tuan) { this.nav = new Nav(h.place, true); for (const d of h.life.desks) this.nav.add({ ...d.s, room: undefined }) /* nobody stands in a stool */; this.giliran = giliran(h.bus) }
  mulai(dt: number, now: Now) { this.dt = dt; this.t += dt; this.now = now; this.P.x = now.player.x; this.P.z = now.player.z; jatah.cari = 1; this.giliran.update(dt, this.P); this.h.cam.getWorldDirection(this.dir); this.benda(dt) }

  /* ---------------- what can be seen ---------------- */
  /** Is this point in the picture, as far as directions go? */
  bidang(x: number, z: number) { const C = this.h.cam.position, dx = x - C.x, dz = z - C.z, L = hypot(dx, dz), f = hypot(this.dir.x, this.dir.z) || 1; return L < 7 || (L < 130 && (dx * this.dir.x + dz * this.dir.z) / (L * f) > .42) }
  /** A wall, a cart or a car between the eye and somebody who stands there, from head to knee. */
  tertutup(x: number, z: number) {
    const C = this.h.cam.position; if (!this.h.siap(x, z)) return false; const g = this.h.place.h(x, z), dx = x - C.x, dz = z - C.z, L = hypot(dx, dz) || 1
    for (const [l, y] of LIHAT) { D.set(dx + (dz / L) * l, g + y - C.y, dz - (dx / L) * l); const n = D.length(); if (this.h.ray(O.copy(C), D.divideScalar(n), n) > n - .35) return false } return true
  }
  /** Would you see a person who stands there? In doubt yes. */
  tampak(x: number, z: number) { return this.bidang(x, z) && !this.tertutup(x, z) }
  /** Does that person look roughly your way, without a wall in between? */
  melihat(a: Actor, x: number, z: number, luas = -.1) { const dx = x - a.x, dz = z - a.z, L = hypot(dx, dz) || 1; return (sin(a.p.heading) * dx + cos(a.p.heading) * dz) / L > luas && this.bebas(a, { x, z }) }
  /** Nothing drawn between two people. */
  bebas(a: XZ, b: XZ) { const y = this.h.place.h(a.x, a.z) + 1.5; D.set(b.x - a.x, this.h.place.h(b.x, b.z) + 1.2 - y, b.z - a.z); const n = D.length(); return n < .5 || this.h.ray(O.set(a.x, y, a.z), D.divideScalar(n), n) > n - .4 }

  /* ---------------- walking ---------------- */
  jalan(a: Actor): Jalan { return { a, v: a.v, way: [], i: 0, gx: NaN, gz: NaN, look: 0, macet: 0, lat: 0 } }
  /** One search per frame at most: true when there is a way. */
  cari(a: XZ, b: XZ, out: number[], most = 4000) { if (jatah.cari < 1) return null; jatah.cari--; if (this.t - this.stale > 3) { this.stale = this.t; this.nav.forget() } const s = performance.now(), ok = this.nav.path(a, b, out, null, false, most); this.berat = max(this.berat, performance.now() - s); return ok }
  /** One step towards a place. Answers how far it still is. */
  ke(w: Jalan, x: number, z: number, laju: number, dt = this.dt): number {
    const a = w.a, left = hypot(x - a.x, z - a.z); if (dt <= 0) return left
    if (left < .06) { w.v = a.v = 0; return left }
    if ((w.look -= dt) <= 0 || hypot(x - w.gx, z - w.gz) > 1.2) { T.x = x; T.z = z; if (left < .9 || this.nav.free(a, T)) { w.way.length = w.i = 0; w.gx = x; w.gz = z; w.look = .5 } else { const ok = this.cari(a, T, w.way); if (ok !== null) { w.i = 0; w.gx = x; w.gz = z; w.look = ok ? 1.6 : .7; if (!ok) w.way.length = 0 } } }
    let tx = x, tz = z; while (w.i + 1 < w.way.length) { if (hypot(w.way[w.i] - a.x, w.way[w.i + 1] - a.z) > .32) { tx = w.way[w.i]; tz = w.way[w.i + 1]; break } w.i += 2 }
    const go = atan2(tx - a.x, tz - a.z) + w.lat, off = wrap(go - a.p.heading), turn = 5 + laju * 1.6; a.p.heading = wrap(a.p.heading + clamp(off, -turn * dt, turn * dt))
    const want = min(laju, .55 + left * 2.4) * clamp(1.25 - abs(off) * .75, .12, 1); w.v += clamp(want - w.v, -9 * dt, 4.5 * dt)
    // mostly the way the feet point, a little straight to the goal: nobody circles round a spot
    const d = a.p.heading + clamp(wrap(go - a.p.heading), -.5, .5), x0 = a.x, z0 = a.z, s = min(w.v * dt, left); T.x = a.x + sin(d) * s; T.z = a.z + cos(d) * s; this.keluar(T, a)
    a.x = T.x; a.z = T.z; const real = hypot(a.x - x0, a.z - z0) / dt; a.v += (real - a.v) * min(1, dt * 14); if (real < w.v * .35 && w.v > .3) { if ((w.macet += dt) > .5 && !w.lat) { w.lat = this.r.chance(.5) ? 1.1 : -1.1; w.look = min(w.look, .3) } } else w.macet = max(0, w.macet - dt * 2); if (w.lat && (w.macet < .1 || w.macet > 1.6)) { w.lat = 0; if (w.macet > 1.6) w.macet = .2 }
    return hypot(x - a.x, z - a.z)
  }
  /** Out of walls, vehicles and out of you. */
  keluar(p: XZ, self?: Actor) { this.nav.shove(p); this.h.place.collide(p, .2); this.h.block(p, .24); if (!this.h.naik()) { const e = jarak(p, this.P); if (e < .52 && e > .01) { p.x += ((p.x - this.P.x) / e) * (.52 - e); p.z += ((p.z - this.P.z) / e) * (.52 - e) } } void self }
  /** Standing still, turning round on the spot. */
  diam(w: Jalan, x: number, z: number, cepat = 4) { const a = w.a, dt = this.dt; w.v = a.v = max(0, w.v - dt * 9); const e = wrap(atan2(x - a.x, z - a.z) - a.p.heading); if (abs(e) > .12) a.p.heading = wrap(a.p.heading + clamp(e, -cepat * dt, cepat * dt)); T.x = a.x; T.z = a.z; this.keluar(T); a.x = T.x; a.z = T.z; return abs(e) }
  /** Keeps `l` metres from you: a small step back when you come closer. After `diam`. */
  mundur(w: Jalan, l: number) { const a = w.a, d = jarak(a, this.P); if (d >= l || d < .01 || this.h.naik()) return; const s = min(l - d, 1.6 * this.dt); T.x = a.x + ((a.x - this.P.x) / d) * s; T.z = a.z + ((a.z - this.P.z) / d) * s; this.keluar(T); a.x = T.x; a.z = T.z; a.v = .5 }
  /** A free place `l` metres from you where you see somebody past your own shoulder: half in front, on the side he comes from. */
  samping(a: XZ, l: number): XZ {
    const g = this.h.pandang(), e = wrap(atan2(a.x - this.P.x, a.z - this.P.z) - g), s = e < 0 ? -1 : 1; for (const q of abs(e) > .5 && abs(e) < 1.4 ? [e, s, -s, s * 1.5] : [s, s * .65, s * 1.4, -s, -s * .65, -s * 1.4]) { const x = this.P.x + sin(g + q) * l, z = this.P.z + cos(g + q) * l; if (this.nav.clear(x, z)) return { x, z } }
    const d = jarak(a, this.P) || 1; return { x: this.P.x + ((a.x - this.P.x) / d) * l, z: this.P.z + ((a.z - this.P.z) / d) * l }
  }
  /** The head follows a point. */
  tatap(a: Actor, x: number, z: number, bawah = 0) { a.p.lookYaw = atan2(x - a.x, z - a.z); a.p.lookPitch = bawah }

  /* ---------------- from behind something, and back there ---------------- */
  /** A place near `dari` where nobody sees somebody arrive, with a way from there. A few looks per frame; the answer comes with the last step. `balik`: a wall has to hide it, being behind the camera is not enough. */
  *sembunyi(dari: XZ, dekat: number, jauh: number, balik = false, lama = 60): Generator<void, { x: number; z: number; way: number[] } | null, void> {
    const r = this.r, a0 = r.range(0, 6.28), W: number[] = []; let spare: XZ | null = null
    for (let n = 0; n < lama; n++) {
      const a = a0 + n * 2.4, l = dekat + (jauh - dekat) * ((n * .618) % 1), x = dari.x + sin(a) * l, z = dari.z + cos(a) * l; if (n % 3 === 2) yield
      if (this.h.land.road(x, z).d < .6 || abs(this.h.place.h(x, z) - this.h.place.h(dari.x, dari.z)) > 3.5 || jarak({ x, z }, this.P) < 6 || !this.nav.clear(x, z)) continue
      const t = this.bidang(x, z) || spare ? this.tertutup(x, z) : false; if (!t) { if (!balik && !spare && !this.bidang(x, z) && hypot(x - this.h.cam.position.x, z - this.h.cam.position.z) > 9) spare = { x, z }; continue }
      let ok: boolean | null; while ((ok = this.cari({ x, z }, dari, W)) === null) yield; if (ok && this.panjang(x, z, W) < jauh * 1.7 && this.tertutup(x, z)) return { x, z, way: [...W] }; yield
    }
    if (spare) { let ok: boolean | null; while ((ok = this.cari(spare, dari, W)) === null) yield; if (ok && this.panjang(spare.x, spare.z, W) < jauh * 1.7 && !this.tampak(spare.x, spare.z)) return { ...spare, way: [...W] } }
    return null
  }
  private panjang(x: number, z: number, W: number[]) { let L = 0; for (let i = 0; i < W.length; i += 2) { L += hypot(W[i] - x, W[i + 1] - z); x = W[i]; z = W[i + 1] } return L }
  /** Walks off until nobody can see them any more, then they are gone. Whoever is still in sight after a while becomes a passer-by. */
  *pergi(w: Jalan, laju: number, jauhDari: XZ = this.P): Generator<void, void, void> {
    const a = w.a; let t = 0, to: XZ | null = null; const g = this.sembunyi(a, 9, 30, false, 45), arah = atan2(a.x - jauhDari.x, a.z - jauhDari.z); let gone = 0
    for (; t < 45; t += this.dt) {
      if (!to) { const q = g.next(); if (q.done) to = q.value ?? { x: a.x + sin(arah) * 25, z: a.z + cos(arah) * 25 } }
      if (to) { if (this.ke(w, to.x, to.z, laju) < .5) break } else this.ke(w, a.x + sin(arah) * 4, a.z + cos(arah) * 4, laju * .8)
      a.p.lookYaw = null; gone = jarak(a, this.P) > 9 && !this.tampak(a.x, a.z) ? gone + this.dt : 0; if (gone > .4) break; yield
    }
  }

  /* ---------------- words and sounds ---------------- */
  /** One of several lines that nobody has said lately. */
  pilih(L: readonly string[]) { return this.giliran.pilih(L, this.r)! }
  /** Somebody says one of them, or exactly this. `basi` 0: small talk, better nothing than the same again. */
  kata(a: Actor, L: readonly string[] | string, o?: Record<string, string>, basi = 3) { let s = typeof L === 'string' ? L : this.giliran.pilih(L, this.r, basi > 0); if (!s) return false; if (o) s = s.replace(/\{(\w)\}/g, (_, k: string) => o[k] ?? ''); return this.giliran.kata(a, s, KAMI, basi) }
  /** Left or right of where you look. */
  sisi(x: number, z: number) { return clamp(-sin(wrap(atan2(x - this.P.x, z - this.P.z) - this.h.pandang())), -.8, .8) }
  nada(x: number, z: number, far: number, f: (tone: (f0: number, f1: number, len: number, v: number, type?: OscillatorType, when?: number, form?: number, pan?: number) => void, puff: (f: number, q: number, len: number, v: number, type?: BiquadFilterType, when?: number) => void, k: number, pan: number) => void) {
    const s = this.h.snd, k = this.h.near(x, z, far); if (!s.c || s.muted || k <= .02) return; f(s['tone'].bind(s), s['puff'].bind(s), k, this.sisi(x, z))
  }

  /* ---------------- small things that fall ---------------- */
  /** Lets go of something: it flies, turns, lands and stays until nobody looks. `lift`: how high its middle lies. */
  jatuh(o: THREE.Object3D, v: { x: number; y: number; z: number }, s: THREE.Vector3, rest: THREE.Euler, lift: number, more: { tahan?: number; plak?: Jatuhan['plak']; bunyi?: () => void } = {}) {
    o.updateWorldMatrix(true, false); o.matrixWorld.decompose(o.position, o.quaternion, o.scale); this.h.scene.add(o); o.updateMatrixWorld(); const j: Jatuhan = { o, vx: v.x, vy: v.y, vz: v.z, s, q: new THREE.Quaternion().setFromEuler(rest), lift, t: 0, tahan: more.tahan ?? 25, diam: false, plak: more.plak, bunyi: more.bunyi }; this.things.push(j)
    if (this.things.length > 14) { const i = this.things.findIndex(q => q.diam && !this.tampak(q.o.position.x, q.o.position.z)); if (i >= 0) this.buang(i) } return j
  }
  /** Something that simply lies there from now on. */
  letak(o: THREE.Object3D, tahan = 25) { this.h.scene.add(o); this.things.push({ o, vx: 0, vy: 0, vz: 0, s: v3(), q: o.quaternion.clone(), lift: 0, t: 0, tahan, diam: true }) }
  private buang(i: number) { this.things[i].o.removeFromParent(); this.things.splice(i, 1) }
  /** Is it still lying there? */
  ada(o: THREE.Object3D) { return this.things.some(j => j.o === o) }
  ambil(o: THREE.Object3D) { const i = this.things.findIndex(j => j.o === o); if (i >= 0) this.buang(i) }
  private turn = 0
  private benda(dt: number) {
    const L = this.things; if (!L.length) return; this.turn = (this.turn + 1) % L.length
    for (let i = L.length - 1; i >= 0; i--) {
      const j = L[i], p = j.o.position; j.t += dt; if (j.diam) { if (i === this.turn && j.t > j.tahan && jarak(p, this.P) > 7 && !(this.bidang(p.x, p.z) && jarak(p, this.P) < 60 && !this.tertutup(p.x, p.z))) this.buang(i); continue }
      j.vy -= 9.8 * dt; const x = p.x + j.vx * dt, z = p.z + j.vz * dt; T.x = x; T.z = z; if (j.t > .12 && this.h.land.collide(T, .06) && hypot(T.x - x, T.z - z) > .01) { j.vx *= -.25; j.vz *= -.25 } else { p.x = x; p.z = z } p.y += j.vy * dt
      D.copy(j.s); const w = D.length(); if (w > .01) j.o.quaternion.premultiply(Q0.setFromAxisAngle(D.divideScalar(w), w * dt)); if (j.plak?.(j)) { j.plak = undefined; j.vx *= -.18; j.vz *= -.18; j.vy = -.4; j.s.multiplyScalar(.4) }
      const g = this.h.place.h(p.x, p.z) + j.lift; if (p.y <= g) { p.y = g; if (j.vy < -1.6) { j.vy *= -.28; j.vx *= .45; j.vz *= .45; j.s.multiplyScalar(.5); if (j.bunyi) { j.bunyi(); j.bunyi = undefined } } else { j.vy = 0; const f = Math.exp(-dt * 9); j.vx *= f; j.vz *= f; j.s.set(0, 0, 0); P0.set(0, 1, 0); const k = 1 - Math.exp(-dt * 16); j.o.quaternion.slerp(j.q, k); if (abs(j.vx) + abs(j.vz) < .05 && j.o.quaternion.angleTo(j.q) < .03) { j.diam = true; j.o.quaternion.copy(j.q) } } } j.o.updateMatrixWorld()
    }
  }
  bersih() { this.giliran.bersih(); for (let i = this.things.length - 1; i >= 0; i--) this.buang(i) }
}
/** Points on a person: metres to the side, metres up. */
const LIHAT: [number, number][] = [[0, 1.62], [.34, 1.2], [-.34, 1.2], [0, .75]]

/** Which pose somebody of ours has right now; the scene sets it, `gesture` puts it on the bones. */
export class Gaya {
  nama: PoseName | '' = ''; o: PoseOpts = {}; private was = false
  set(n: string, o: PoseOpts = {}) { if (n !== this.nama || o.mirror !== this.o.mirror) { if (n && n === this.nama) this.ganti = true; this.nama = n as PoseName | ''; this.o = o } }
  /** the same pose the other way round starts afresh */ private ganti = false
  pasang(p: Person, dt: number) { if (this.ganti) { this.ganti = false; strike(p, '', 0) } if (this.nama) { strike(p, this.nama, dt, this.o); this.was = true } else if (this.was) { const q = strike(p, '', dt); if (!q?.active) this.was = false } }
}
/** half width and half length of a vehicle */
export const ukuran = (r: Ride): [number, number] => (r.car ? [r.car.m.spec.W / 2, r.car.m.spec.L / 2] : [.36, .95])
/** A point given in metres to the left of a vehicle and ahead of its middle. */
export const pada = (r: Ride, l: number, f: number): XZ => { const s = sin(r.heading), c = cos(r.heading); return { x: r.x + c * l + s * f, z: r.z - s * l + c * f } }
/** The other way round: [metres to its left, metres ahead]. */
export const dari = (r: Ride, x: number, z: number): [number, number] => { const s = sin(r.heading), c = cos(r.heading), dx = x - r.x, dz = z - r.z; return [dx * c - dz * s, dx * s + dz * c] }
/** How far a point is from the body of a vehicle. */
export const sela = (r: Ride, x: number, z: number) => { const [l, f] = dari(r, x, z), [w, h] = ukuran(r); return hypot(max(0, abs(l) - w), max(0, abs(f) - h)) }
