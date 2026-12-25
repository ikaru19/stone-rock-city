import * as THREE from 'three'
import { Rng, clamp, lerp, smooth, v3 } from '../../util'
import { SQUARE } from '../../region/land'
import { casting } from '../casting'
import { morePoses } from '../poses'
import type { PoseName } from '../poses'
import type { Actor, Ride, XZ } from '../types'
import { AKU, Orang, luput, wrap } from './alas'
import type { Gerak, Jalur, Mulut, Tuan, Warga } from './alas'
import { bebas } from './bersama'
/* ------------------------------------------------------------------ *
 *  THE HORN: in an alley people step to the wall and grumble, and     *
 *  the owner of a scooter that stands across it comes and pushes it   *
 *  aside. One short beep while rolling gently gets a "Monggo". Keep   *
 *  leaning on it, and somebody comes out of a house.                  *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min, max, PI, atan2 } = Math
const KATA = {
  monggo: ['Monggo.', 'Monggo, Mas.', 'Nggih, monggo.', 'Monggo, monggo.'],
  omel: ['Iyo, iyo. Sabar.', 'Gangnya ya cuma segini, Mas.', 'Dikira jalan tol, ta?', 'Kupingku masih bagus, Mas.', 'Buru-buru mau ke mana, to.', 'Lewat, lewat. Tembokku jangan.'],
  geser: ['Sebentar, sebentar. Tak geser.', 'Iya, itu motorku. Sabar, to.', 'Lho, tadi masih lega, kok.', 'Maaf, Mas. Cuma ditinggal sebentar.'],
  beres: ['Wis. Muat, kan?', 'Monggo, sudah lega.', 'Jangan diklakson lagi. Kaget dia.'],
  keluar: ['Ada apa to, Mas! Bayi baru tidur!', 'Klaksonnya rusak, Mas? Kok bunyi terus?', 'Hajatan di mana ini, kok ramai?', 'Sekali saja sudah dengar, Mas!', 'Ayamku stres, Mas!'],
  masuk: ['Ya wis. Tak lanjut masak.', 'Besok pakai bel sepeda saja.', 'Wong kok nggak punya rem suara.'],
}
morePoses({
  monggo: { in: .22, calm: .5, k: [[0, { sp: 5, cp: 5, np: 9, iR: 1, xR: .24, yR: 1.05, zR: .34, fxR: .55, fyR: -.05, fzR: .8, bxR: -.45, byR: .85, bzR: .1, gR: 8, pR: 14 }], [.45, { xR: .36, zR: .3, sp: 8 }], [1.1, { xR: .35 }], [1.45, { iR: 0, vR: 0, sp: 0, cp: 0, np: 0 }], [1.6, {}]] },
  mepet: { loop: true, in: .25, calm: .6, k: [[0, { sp: -5, cp: -4, np: 6, a: -8, o: 16, e: 10, t: -18, g: 10, w: -14 }], [1.4, { sp: -4 }], [2.8, {}]] },
  berkacak: { loop: true, in: .25, calm: .6, k: [[0, { sp: -2, cp: -3, np: 2, i: 1, x: .19, y: 1, z: .03, fx: -.3, fy: -.35, fz: .9, bx: -1, by: 0, bz: -.2, g: 34, p: 62 }], [1.2, { np: -2, nr: 4 }], [2.4, { nr: -3 }], [3.4, {}]] },
} as never)
type Minggir = { o: Orang; t: number; said: boolean; sopan: boolean; k: 'jalan' | 'mepet'; out: number }
type Geser = { o: Orang; r: Ride; k: 'datang' | 'dorong' | 'beres'; t: number; from: XZ & { a: number }; to: XZ & { a: number }; u: number; side: number; home: XZ }
type Tamu = { o: Orang; k: 'buka' | 'keluar' | 'omel' | 'pulang'; t: number; door: Pintu | null; back: number[]; n: number }
/** A door that stands open: a dark hole in front of the painted one, and its leaf turned aside. */
class Pintu {
  g = new THREE.Group(); private leaf = new THREE.Group(); k = 0; want = 0
  constructor(scene: THREE.Object3D, readonly x: number, readonly y: number, readonly z: number, readonly a: number) {
    const hole = new THREE.Mesh(HOLE, DARK), wood = new THREE.Mesh(LEAF, WOOD); hole.position.set(0, 1.02, .015); wood.position.set(.45, 1.02, .0); wood.castShadow = true; this.leaf.position.set(-.45, 0, .03); this.leaf.add(wood); this.g.add(hole, this.leaf); this.g.position.set(x, y, z); this.g.rotation.y = a; this.g.visible = false; this.g.userData.dynamic = true; scene.add(this.g)
  }
  update(dt: number) { this.k += clamp(this.want - this.k, -dt * 1.7, dt * 2.2); this.g.visible = this.k > .01; this.leaf.rotation.y = -smooth(0, 1, this.k) * 1.75 }
}
/** what this file has people do */ const MILIK = new Set<string>(['monggo', 'mepet', 'tuntun', 'shout', 'berkacak'])
const HOLE = new THREE.PlaneGeometry(.9, 2.04), LEAF = new THREE.BoxGeometry(.9, 2.04, .035), DARK = new THREE.MeshBasicMaterial({ color: '#14100d' }), WOOD = new THREE.MeshStandardMaterial({ color: '#7a5636', roughness: .8 })
export class Klakson {
  private tekan: number[] = []; private clock = 0; private wait = -1; private held = 0; minggir: Minggir[] = []; geser: Geser | null = null; tamu: Tamu | null = null; private doors: Pintu[] = []; private r = new Rng(311); private tamuT = 0; private usaha = 0; private jawabT = 0; /** for tests */ stats = { minggir: 0, monggo: 0, geser: 0, keluar: 0 }
  constructor(private T: Tuan, private gerak: Gerak, private jalur: Jalur, private mulut: Mulut, private ditekan: () => boolean) { WOOD.name = 'pintu'; const warm = new Pintu(T.scene, 0, -900, 0, 0); warm.k = 0; this.doors.push(warm) }
  /** Somebody presses it. */
  bunyi() { const T = this.T, V = T.driving(); if (!V || T.sibuk()) return; this.tekan.push(this.clock); while (this.tekan.length && this.clock - this.tekan[0] > 9) this.tekan.shift(); if (this.wait < 0) this.wait = .34; this.held = 0 }
  update(dt: number) {
    const T = this.T, V = T.driving(); this.clock += dt; this.tamuT -= dt; this.jawabT -= dt; if (V && this.ditekan()) { this.held += dt; if (this.held > .5 && this.held % .9 < dt) this.tekan.push(this.clock) } else if (!this.ditekan()) this.held = 0
    if (this.wait >= 0 && (this.wait -= dt) < 0 && V) { const n = this.tekan.filter(t => this.clock - t < 3.2).length, short = n === 1 && this.held < .3; this.dengar(V, short && abs(V.speed) < 4.4) } while (this.tekan.length && this.clock - this.tekan[0] > 9) this.tekan.shift()
    if (V && this.tekan.length >= 5 && this.tamuT < 0 && !this.tamu) { this.tamuT = this.keluarRumah(V) ? 55 : .2; if (this.tamu) { this.tekan.length = 0; this.usaha = 0 } }
    for (let i = this.minggir.length; i-- > 0;) if (!this.satu(this.minggir[i], dt, V)) { const q = this.minggir.splice(i, 1)[0]; this.pulang(q.o) } if (this.geser && !this.dorong(this.geser, dt)) { const g = this.geser; this.geser = null; this.pulang(g.o) } if (this.tamu && !this.jalan(this.tamu, dt, V)) this.tamu = null
    const q = this.antri; if (q && (q.t -= dt) < 0) { q.t = .3; if (q.n-- <= 0 || !V || !T.rides.all.includes(q.r) || q.r.driver || q.r === V) this.antri = null; else this.ambil(q) } for (const d of this.doors) if (d.k > 0 || d.want) d.update(dt)
  }
  /** The hands do this, unless they hold an umbrella. */
  private tangan(a: Actor, n: string) { const k: string = this.gerak.apa(a.p); if (n ? k !== 'bawaPayung' && k !== 'bukaPayung' : MILIK.has(k)) this.gerak.pasang(a.p, n as PoseName) }
  private pulang(o: Orang) { this.tangan(o.a, ''); if (o.a.by === AKU) this.T.people.give(o.a) }
  /** In front, `f` metres on and `l` to the left, seen from the vehicle. */
  private dari(V: Ride, p: XZ) { const s = sin(V.heading), c = cos(V.heading), dx = p.x - V.x, dz = p.z - V.z; return { f: dx * s + dz * c, l: dx * c - dz * s } }
  private gang(x: number, z: number) {
    const q = this.T.road(x, z); if (q.d < .4) return q.r?.kind === 'lane'; for (const h of this.T.region.homes?.all.values() ?? []) { const X = x - h.ix * SQUARE, Y = z - h.iz * SQUARE; if (X < -12 || Y < -12 || X > SQUARE + 12 || Y > SQUARE + 12) continue; for (const a of h.sq.alleys) for (let i = 1; i < a.p.length; i++) { const A = a.p[i - 1], B = a.p[i], u = B[0] - A[0], v = B[2] - A[2], t = clamp(((x - A[0]) * u + (z - A[2]) * v) / (u * u + v * v || 1)); if (hypot(A[0] + u * t - x, A[2] + v * t - z) < a.w / 2 + .3) return true } } return false
  }
  /** What one press does to whoever is around. */
  private dengar(V: Ride, sopan: boolean) {
    const T = this.T, r = this.r, gang = this.gang(V.x, V.z) || T.crowd.walkers.some(w => w.way?.lane && hypot(w.x - V.x, w.z - V.z) < 9), hw = V.car ? V.car.m.spec.W / 2 : .38; let answered = false; const near = T.people.near(V.x, V.z, 15) as Warga[]; near.sort((a, b) => hypot(a.x - V.x, a.z - V.z) - hypot(b.x - V.x, b.z - V.z))
    for (const a of near) {
      if (a.by !== null || !a.w || T.combat.has(a) || a.p.acting) continue; const { f, l } = this.dari(V, a), mid = gang && this.gang(a.x, a.z); if (f < .4 || f > 14) continue; if (abs(l) < hw + .75 && mid && this.minggir.length < 6) { const at = this.tepi(V, f, l, hw); if (at && T.people.take(a, AKU)) { a.p.sit = 0; const o = new Orang(a); o.go([at.x, at.z], a.p.look.kid ? 1.9 : 1.7, at.a); this.minggir.push({ o, t: 0, said: !!a.p.look.kid || this.minggir.length > 1 && r.chance(.5), sopan, k: 'jalan', out: 0 }); this.stats.minggir++; answered = true; continue } }
      if (!answered && sopan && this.jawabT < 0 && f < 9 && abs(l) < 5.5 && !a.p.look.kid) { answered = true; this.jawabT = 4; this.tangan(a, 'monggo'); a.w.hold = max(a.w.hold, 1.5); a.w.face = atan2(V.x - a.x, V.z - a.z); this.lepasT.push({ a, t: 1.6 }); this.mulut.kata(a, KATA.monggo, 1); this.stats.monggo++ } }
    if (!this.geser && !this.antri) this.melintang(V, hw)
  }
  private antri: { r: Ride; to: XZ & { a: number }; n: number; t: number } | null = null; private lepasT: { a: Actor; t: number }[] = []
  /** Against the wall beside the way of the vehicle, on this person's own side if there is room. */
  private tepi(V: Ride, f: number, l: number, hw: number) {
    const T = this.T, s = sin(V.heading), c = cos(V.heading); for (const side of l >= 0 ? [1, -1] : [-1, 1]) { let last: XZ | null = null; for (let o = hw + .34; o < 3.4; o += .12) { const x = V.x + s * f + c * side * o, z = V.z + c * f - s * side * o; Z.x = x; Z.z = z; if (T.collide(Z, .22) && hypot(Z.x - x, Z.z - z) > .05 || T.rides.block(Z, .2)) break; last = { x, z }; if (o > hw + .6 && !this.gang(x, z)) break } if (last) return { ...last, a: V.heading - side * PI / 2 } } return null
  }
  private satu(q: Minggir, dt: number, V: Ride | null): boolean {
    const { o } = q, a = o.a, T = this.T; if (a.by !== AKU) return false; q.t += dt; const there = o.step(dt, T); if (there && q.k === 'jalan') { q.k = 'mepet'; this.tangan(a, q.sopan && !a.p.look.kid ? 'monggo' : 'mepet') } if (!q.said && (there || q.t > .8)) { q.said = true; if (this.mulut.kata(a, q.sopan ? KATA.monggo : KATA.omel, 1.5) && q.sopan) this.stats.monggo++ }
    if (V) { a.p.lookYaw = atan2(V.x - a.x, V.z - a.z); const { f } = this.dari(V, a), d = hypot(V.x - a.x, V.z - a.z); if (f < -(V.car ? V.car.m.spec.L / 2 : 1) || d > 19) q.out += dt; else q.out = 0 } else q.out += dt; if (q.out > .5 || q.t > 12) { a.p.lookYaw = null; return false } return true
  }
  /** A scooter stands in the alley: its owner comes for it. */
  private melintang(V: Ride, hw: number) {
    const T = this.T; for (const r of T.rides.all) {
      if (r.car || r.driver || r.owner === 'player' || r === T.driving() || r === T.naik() || r.dinas || abs(r.x - V.x) > 15 || abs(r.z - V.z) > 15) continue; const { f, l } = this.dari(V, r); if (f < 1 || f > 14 || abs(r.lean) > .3 || !this.gang(r.x, r.z)) continue; const across = abs(sin(r.heading - V.heading)), half = .38 + across * .62; if (abs(l) > hw + half + .15) continue
      // the side of the alley where it fits, parallel to the wall
      const s = sin(V.heading), c = cos(V.heading), a = cos(r.heading - V.heading) >= 0 ? V.heading : V.heading + PI; let to: (XZ & { a: number }) | null = null, best = -1; for (const side of [l >= 0 ? 1 : -1, l >= 0 ? -1 : 1]) { let at: XZ | null = null, w = 0; for (let o = 0; o < 3; o += .1) { const x = V.x + s * f + c * side * o, z = V.z + c * f - s * side * o; let bad = false; for (const e of [-.62, 0, .62]) { Z.x = x + s * e; Z.z = z + c * e; const X = Z.x, Y = Z.z; if (hypot(X - r.x, Y - r.z) > 1.05 && T.collide(Z, .27) && hypot(Z.x - X, Z.z - Y) > .05) bad = true /* it is not in its own way */ } if (bad) { if (o > .4) break; continue } at = { x, z }; w = o } if (at && w > best + .25) { best = w; to = { ...at, a } } } if (!to || hypot(to.x - r.x, to.z - r.z) < .22 && across < .25) continue
      this.antri = { r, to, n: 9, t: 0 }; return
    }
  }
  /** Who comes for it: somebody of the street close by, or the owner from round a corner. A way is not always found at once. */
  private ambil(q: NonNullable<Klakson['antri']>) {
    const T = this.T, { r, to } = q; {
      let who: Warga | null = null, wd = 24; for (const q of T.people.near(r.x, r.z, 24) as Warga[]) { if (q.by !== null || !q.w || q.w.lead || q.w.party || q.p.look.kid || q.p.look.age > .85 || q.p.acting || !bebas(q.p)) continue; const e = hypot(q.x - r.x, q.z - r.z); if (e < wd) { wd = e; who = q } }
      const side = ((): number => { for (const q of [1, -1]) { const x = r.x + cos(r.heading) * q * .52, z = r.z - sin(r.heading) * q * .52; if (this.jalur.nav.clear(x, z)) return q } return 1 })(), at = { x: r.x + cos(r.heading) * side * .52, z: r.z - sin(r.heading) * side * .52 }, from = who ?? this.sudut(r, 6, 24), way = from && this.jalur.cari(from, at, 2400); if (!from || !way) return /* first the way, then the person */; let guest = false; if (!who) { const look = warga(from); casting.gone(look) /* a visitor, not one of the crowd that is counted */; who = T.people.add(look, { ...from, a: atan2(r.x - from.x, r.z - from.z) }) as Warga; guest = true } if (!T.people.take(who, AKU)) { if (guest) T.people.remove(who); return }
      const o = new Orang(who); o.go(way, wd > 9 ? 2.6 : 1.8, r.heading); this.geser = { o, r, k: 'datang', t: 0, from: { x: r.x, z: r.z, a: r.heading }, to, u: 0, side, home: { x: who.x, z: who.z } }; this.mulut.kata(who, KATA.geser, 3); this.antri = null
    }
  }
  private dorong(g: Geser, dt: number): boolean {
    const T = this.T, { o, r } = g, a = o.a; g.t += dt; if (a.by !== AKU) return false; if (!T.rides.all.includes(r) || r.driver || r === T.naik() || T.driving() === r) return false
    switch (g.k) {
      case 'datang': if (hypot(r.x - g.from.x, r.z - g.from.z) > .3) return false; if (o.step(dt, T) || o.sampai && a.v < .2) { g.k = 'dorong'; g.t = 0; this.gerak.pasang(a.p, 'tuntun' as PoseName, g.side < 0) } return g.t < 26
      case 'dorong': {
        if (g.t < .45) return true; const L = hypot(g.to.x - g.from.x, g.to.z - g.from.z), turn = wrap(g.to.a - g.from.a), T0 = clamp(L / .75 + abs(turn) / 1.1, .9, 5); g.u = min(1, g.u + dt / T0); const k = smooth(0, 1, g.u), x = lerp(g.from.x, g.to.x, k), z = lerp(g.from.z, g.to.z, k), w = g.from.a + turn * k, px = a.x, pz = a.z; T.rides.put(r, { x, z, a: w }); a.x = x + cos(w) * g.side * .5 - sin(w) * .02; a.z = z - sin(w) * g.side * .5 - cos(w) * .02; a.p.heading = w; a.v = min(1.2, hypot(a.x - px, a.z - pz) / max(dt, 1e-3)); if (g.u >= 1) { g.k = 'beres'; g.t = 0; a.v = 0; this.gerak.pasang(a.p, 'monggo' as PoseName); this.stats.geser++; this.mulut.kata(a, KATA.beres, 2) } return true }
      case 'beres': a.v = 0; return g.t < 1.7
    }
  }
  /** Round a corner, where nobody would see somebody turn up. */
  private sudut(at: XZ, near: number, far: number): XZ | null {
    const T = this.T, r = this.r; for (let i = 0; i < 26; i++) { const a = r.range(-PI, PI), d = r.range(near, far), x = at.x + sin(a) * d, z = at.z + cos(a) * d; if (!T.space.ready(x, z) || !this.jalur.nav.clear(x, z)) continue; if (T.hid(x, z) && hypot(x - T.pos.x, z - T.pos.z) > 9) return { x, z }; O.copy(T.mata); D.set(x - O.x, T.tanah(x, z) + 1.2 - O.y, z - O.z); const L = D.length(); if (L > 6 && T.space.ray(O, D.divideScalar(L), L) < L - 1) return { x, z } } return null
  }
  /** Somebody has had enough: a door opens, or they come from behind the house. */
  private keluarRumah(V: Ride): boolean {
    const T = this.T, s = sin(V.heading), c = cos(V.heading), hw = V.car ? V.car.m.spec.W / 2 : .4; const near: { x: number; y: number; z: number; a: number; e: number }[] = []; for (const h of T.region.homes?.all.values() ?? []) { const d = h.view?.data.doors; if (!d) continue; for (let i = 0; i + 3 < d.length; i += 4) { const e = hypot(d[i] - V.x, d[i + 2] - V.z); if (e < 26 && e > 2.6) near.push({ x: d[i], y: d[i + 1], z: d[i + 2], a: d[i + 3], e }) } } near.sort((a, b) => a.e - b.e); const turn = this.usaha++ % 9, door = turn < 7 ? near[turn] : null // one door per try: some lie behind a closed gate
    // a place to stand and be angry: beside the front of the vehicle
    let to: XZ | null = null; for (const [f, l] of [[1.1, hw + 1], [1.1, -hw - 1], [2.9, hw + .5], [2.9, -hw - .5], [3.6, 0], [-.5, hw + 1.1], [-.5, -hw - 1.1]]) { const x = V.x + s * f + c * l, z = V.z + c * f - s * l; if (this.jalur.nav.clear(x, z)) { to = { x, z }; break } } if (!to) return false
    let start: XZ | null = null, p: Pintu | null = null; if (door) { const o = { x: door.x + sin(door.a) * .5, z: door.z + cos(door.a) * .5 }; if (this.jalur.nav.clear(o.x, o.z)) { start = { x: door.x - sin(door.a) * .55, z: door.z - cos(door.a) * .55 }; p = this.doors.find(q => q.x === door!.x && q.z === door!.z) ?? null; if (!p) { p = new Pintu(T.scene, door.x, door.y, door.z, door.a); this.doors.push(p) } const w = this.jalur.cari(o, to, 2200); if (!w) { return false } else return this.masuk(start, [o.x, o.z, ...w], p, door.a, atan2(V.x - to.x, V.z - to.z)) } }
    start = this.sudut(V, 6, 20); if (!start) return false; const w = this.jalur.cari(start, to, 2200); return w ? this.masuk(start, w, null, atan2(w[0] - start.x, w[1] - start.z), atan2(V.x - to.x, V.z - to.z)) : false
  }
  private masuk(at: XZ, way: number[], door: Pintu | null, a: number, face: number) {
    const T = this.T; const look = warga(at); casting.gone(look) /* a visitor, not one of the crowd that is counted */; const q = T.people.add(look, { ...at, a }) as Warga; if (!T.people.take(q, AKU)) { T.people.remove(q); return false } const o = new Orang(q); o.go(way, 1.65, face); if (door) door.want = 1
    const back: number[] = []; for (let i = way.length - 4; i >= 0; i -= 2) back.push(way[i], way[i + 1]); back.push(at.x, at.z); this.tamu = { o, k: door ? 'buka' : 'keluar', t: 0, door, back, n: 0 }; this.stats.keluar++; return true
  }
  private jalan(q: Tamu, dt: number, V: Ride | null): boolean {
    const T = this.T, { o } = q, a = o.a; if (a.by !== AKU) { if (q.door) q.door.want = 0; return false } q.t += dt; a.v = q.k === 'buka' ? 0 : a.v; const d = hypot(a.x - T.pos.x, a.z - T.pos.z)
    switch (q.k) {
      case 'buka': if (q.t > .5) { q.k = 'keluar'; q.t = 0 } break
      case 'keluar': { const there = o.step(dt, T); if (there || q.t > 16 || !V || hypot(V.x - a.x, V.z - a.z) < 1.5 + (V.car ? 1 : .3) && q.t > 1.5) { q.k = 'omel'; q.t = 0; a.v = 0; this.gerak.pasang(a.p, 'shout'); this.mulut.kata(a, KATA.keluar, 3) } else if (d > 30) this.balik(q); break }
      case 'omel': a.v = max(0, a.v - dt * 6); if (V) { o.hadap(V.x, V.z, dt); a.p.lookYaw = atan2(V.x - a.x, V.z - a.z) } if (q.t > 2 && q.n === 0) { q.n = 1; this.gerak.pasang(a.p, 'berkacak' as PoseName) } if (q.t > 5.2 || d > 16) { a.p.lookYaw = null; if (d < 12) this.mulut.kata(a, KATA.masuk, 2); this.balik(q) } break
      case 'pulang': { // in at the door he came out of, or away where nobody sees it. Whoever is still in sight after that is a passer-by from now on
        const W = o.way, n = W.length, x = W[n - 2], z = W[n - 1], L = hypot(x - a.x, z - a.z); if (q.door && o.i * 2 + 2 >= n && !o.sampai && L < 1.6) { if (L > .1) { const k = min(L, (a.v = lerp(a.v, 1.2, min(1, dt * 7))) * dt); a.p.heading += wrap(atan2(x - a.x, z - a.z) - a.p.heading) * min(1, dt * 9); a.x += (x - a.x) / L * k; a.z += (z - a.z) / L * k } else o.i++ } /* over the doorstep: the wall does not count there */ else o.step(dt, T)
        if (q.door && L < .3 || luput(T, a.x, a.z)) { if (q.door) q.door.want = 0; this.gerak.lupa(a.p); T.people.remove(a); return false } if (o.sampai || q.t > 40 || d > 70) { if (q.door) q.door.want = 0; this.gerak.lupa(a.p); T.people.give(a); return false } break }
    } return true
  }
  private balik(q: Tamu) { q.k = 'pulang'; q.t = 0; q.o.go(q.back, 1.35); this.gerak.pasang(q.o.a.p, '') }
  /** Those of the crowd who only answered: their hands go down again. */
  gesture(dt: number) { for (let i = this.lepasT.length; i-- > 0;) { const q = this.lepasT[i]; if ((q.t -= dt) > 0 && q.a.by === null) continue; this.lepasT.splice(i, 1); if (q.a.by === null) this.tangan(q.a, ''); else if (q.a.by !== AKU) this.gerak.lupa(q.a.p) } }
  lose(a: Actor): boolean {
    const i = this.minggir.findIndex(q => q.o.a === a); if (i >= 0) { this.minggir.splice(i, 1); this.gerak.lupa(a.p); a.p.lookYaw = null; this.T.people.give(a); return true } if (this.geser?.o.a === a) { this.geser = null; this.gerak.lupa(a.p); this.T.people.give(a); return true } if (this.tamu?.o.a === a) { if (this.tamu.door) this.tamu.door.want = 0; this.tamu = null; this.gerak.lupa(a.p); a.p.lookYaw = null; this.T.people.give(a); return true } return false
  }
  calm() { for (const q of this.minggir.splice(0)) { q.o.a.p.lookYaw = null; this.pulang(q.o) } if (this.geser) { const g = this.geser; this.geser = null; this.pulang(g.o) } if (this.tamu) { const a = this.tamu.o.a; if (this.tamu.door) this.tamu.door.want = 0; this.tamu = null; this.gerak.lupa(a.p); if (a.by === AKU) this.T.people.remove(a) } this.tekan.length = 0; this.wait = -1; this.antri = null }
}
const Z: XZ = { x: 0, z: 0 }, O = v3(), D = v3()
/** Somebody who lives here: a grown-up without a helmet, a uniform or a delivery box. */
const RUMAH = new Set(['ibu', 'bapak', 'nenek', 'kakek', 'tongkrong', 'warung'])
function warga(at: XZ) { for (let i = 0; i < 12; i++) { const k = casting.walker(at.x, at.z); if (RUMAH.has(k.kind) && !k.kid) return k; casting.gone(k) } return casting.one('ibu') }
