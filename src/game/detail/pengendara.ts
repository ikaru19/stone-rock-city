import * as THREE from 'three'
import { Rng, clamp, lerp } from '../../util'
import type { Person } from '../../people'
import type { Mover } from '../../traffic'
import { SCOOTER } from '../../vehicles'
import { cabinOf } from '../cabin'
import { wrap } from './alas'
import type { Mulut, Tuan } from './alas'
/* ------------------------------------------------------------------ *
 *  RIDERS AND THE PISTOL: whoever stops next to you while you hold    *
 *  one looks at it, then has never seen it, then rolls on very        *
 *  gently. A scooter with room behind it turns round instead.         *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min, max, PI, atan2, exp } = Math
const KATA = {
  pura: ['Cuacanya enak, ya.', 'Mataku lagi istirahat.', 'Bagus jalannya. Mulus.', 'Lagi mikir utang, kok.'], jalan: ['Permisi, Mas. Cuma lewat.', 'Monggo, Mas. Duluan.', 'Tak tinggal dulu, nggih.'], balik: ['Eh, kompor belum mati.', 'Lho, dompetku ketinggalan.', 'Oh iya, bukan lewat sini.'],
}
type Laku = 'lihat' | 'pura' | 'pelan' | 'balik'
type Rec = { m: Mover; laku: Laku; t: number; n: number; max: number; yaw: number; pitch: number; ty: number; tp: number; /** he has stopped for you */ held: boolean; said: boolean; /** something in front of his wheel: how long already, and has he asked */ macet: number; minta: boolean; /** turning round */ x: number; z: number; a: number; a0: number; v: number; R: number; s: number; look: number; way: { x: number; z: number; a: number; off: number; s: number; lane: unknown }; p: Person | null; base: number[] | null }
const DEKAT = 10.5
export class Pengendara {
  readonly list: Rec[] = []; private t = 0; private done = new WeakMap<Mover, number>(); private clock = 0; private r = new Rng(23); /** for tests */ stats = { lihat: 0, pelan: 0, balik: 0, kembali: 0 }
  constructor(private T: Tuan, private mulut: Mulut) {}
  private get pistol() { const T = this.T; return !T.driving() && T.combat.me.hand === 'pistol' && !T.state.out && !T.sibuk() && T.combat.me.act !== 'lie' }
  update(dt: number) {
    const T = this.T, P = T.pos; this.clock += dt; const gun = this.pistol; if (gun && (this.t -= dt) < 0) { this.t = .15; for (const m of T.traffic.movers) {
      if (this.list.length > 5 || m.v > 3.2 || m.kept || m.self || m.rush || m.far || m.numb || this.clock - (this.done.get(m) ?? -99) < 50 || this.list.some(q => q.m === m)) continue; const d = hypot(m.fx - P.x, m.fz - P.z); if (d > DEKAT) continue; if (m.path.q.length && m.v > 1.4 && d > 7) continue
      this.list.push({ m, laku: 'lihat', t: 0, n: this.r.range(1, 1.7), max: m.max, yaw: 0, pitch: 0, ty: 0, tp: 0, held: false, said: false, macet: 0, minta: false, x: 0, z: 0, a: 0, a0: 0, v: 0, R: 1.4, s: 0, look: 0, way: { x: 0, z: 0, a: 0, off: 0, s: 0, lane: null }, p: null, base: null }); this.done.set(m, this.clock); this.stats.lihat++ } }
    for (let i = this.list.length; i-- > 0;) { const q = this.list[i]; if (!this.satu(q, dt, gun)) { this.lepas(q); this.list.splice(i, 1) } }
  }
  private who(m: Mover) { return m.rider ?? (m.car ? cabinOf(m.car)?.driver ?? null : null) }
  private kata(q: Rec, L: readonly string[], k: number) { const p = this.who(q.m); if (q.said || !p || p.look.kid || !this.r.chance(k)) return; q.said = this.mulut.kata({ p, x: q.m.fx, z: q.m.fz, v: 0, by: 'life', brave: 1 }, L) }
  private satu(q: Rec, dt: number, gun: boolean): boolean {
    const T = this.T, m = q.m, P = T.pos; q.t += dt; if (!T.traffic.movers.includes(m)) return false /* hit, or somebody has it now */; if (q.laku === 'balik') return this.putar(q, dt); if (m.kept) return false /* somebody is at his handlebar: whoever holds it lets it go, not we */; const d = hypot(m.fx - P.x, m.fz - P.z), rel = wrap(atan2(P.x - m.fx, P.z - m.fz) - m.heading); if (m.rush) return false
    switch (q.laku) {
      case 'lihat': if (m.v < 1.4 || q.held) { q.held = true; m.max = 0 } else m.max = min(m.max, 1.4); q.ty = clamp(rel, -1.25, 1.25); q.tp = .12; if (!gun && q.t > .5) return false; if (q.t > q.n) { q.laku = 'pura'; q.t = 0; q.n = this.r.range(1.1, 2) } return true
      case 'pura': q.ty = -Math.sign(rel || 1) * .22; q.tp = -.16; if (q.held) m.max = 0; if (q.t > .35) this.kata(q, KATA.pura, dt * 1.2); if (q.t > q.n) { q.held = false; m.max = q.max; q.t = 0; if (!m.car && this.r.chance(.6) && this.bisa(q)) { q.laku = 'balik'; this.stats.balik++; q.said = false; this.kata(q, KATA.balik, .7) } else { q.laku = 'pelan'; q.n = 9; this.stats.pelan++; q.said = false; this.kata(q, KATA.jalan, .5) } } return true
      case 'pelan': { m.max = 1.7; const glance = q.t % 2.6 > 2.1; q.ty = glance ? clamp(rel, -.9, .9) : 0; q.tp = glance ? 0 : -.08; return q.t < q.n && d < 15 && !(abs(rel) > 2.2 && d > 7) }
    } return true
  }
  /** Is there room to turn to the other side of this road? */
  private bisa(q: Rec) {
    const T = this.T, m = q.m, L = m.path as unknown as { road?: { oneway: boolean }; clash?: unknown; ring?: boolean; dir: number }; if (!L.road || L.clash || L.ring || L.road.oneway) return false; const a = m.heading, x = m.fx - sin(a) * SCOOTER.zf, z = m.fz - cos(a) * SCOOTER.zf; let R = 0
    for (const o of [1.5, 1.8, 2.2, 1.35]) { let ok = true; for (let i = 0; i <= 8 && ok; i++) { const w = (i / 8) * PI, f = sin(w) * o, l = (1 - cos(w)) * o, X = x + sin(a) * f - cos(a) * l, Z = z + cos(a) * f + sin(a) * l; if (T.road(X, Z).d > -.3 || hypot(X - T.pos.x, Z - T.pos.z) < 1.15) ok = false; else for (const n of T.traffic.movers) if (n !== m && hypot(n.fx - X, n.fz - Z) < (n.car ? 2.9 : 1.6)) { ok = false; break } } if (ok) { R = o; break } } if (!R) return false
    const s = sin(a), c = cos(a); for (const n of T.traffic.movers) { if (n === m) continue; const dx = n.fx - x, dz = n.fz - z, f = dx * s + dz * c, l = dx * c - dz * s; if (cos(n.heading - a) < -.3 && l < 1 && l > -7 && f > -3 && f < 6 + n.v * 3.4) return false } if (T.people.kids.some(k => hypot(k.x - x, k.z - z) < 6)) return false
    if (!T.traffic.lend(m)) return false; q.R = R; q.x = x; q.z = z; q.a = q.a0 = a; q.v = m.v; q.s = 0; q.look = 0; return true
  }
  /** Somebody in the next metres of his way: you, a passer-by, a child, another vehicle. */
  private didepan(q: Rec, arc: boolean) {
    const T = this.T, P = T.pos, V = T.driving(), M = T.people.near(q.x, q.z, 5), O = T.traffic.movers; let a = q.a, x = q.x + sin(a) * SCOOTER.zf, z = q.z + cos(a) * SCOOTER.zf; for (let i = 0, n = 2 + Math.round(q.v * 1.1); i < n; i++) {
      if (arc) a -= .5 / q.R; x += sin(a) * .5; z += cos(a) * .5; if (hypot(P.x - x, P.z - z) < (V ? V.car ? 1.7 : 1.1 : .66)) return true; for (const o of M) if (hypot(o.x - x, o.z - z) < (o.p.look.kid ? .95 : .64)) return true; for (const o of O) if (o !== q.m && hypot(o.fx - x, o.fz - z) < o.half + .6) return true
    } return false
  }
  /** Round it goes, by itself, until the lane on the other side takes it back. All the time it stays in the list of the traffic: others brake for him, and he can be run into, held and shot at like anybody. */
  private putar(q: Rec, dt: number): boolean {
    const T = this.T, m = q.m, P = T.pos, turned = abs(wrap(q.a - q.a0)), arc = q.s < PI - .15 && turned < PI - .2, tahan = !!m.kept, stop = tahan || this.didepan(q, arc), buru = m.rush ? 1.8 : 1; if (m.rush) m.rush = max(0, m.rush - dt); if (tahan) q.t -= dt; q.macet = stop && !tahan ? q.macet + dt : 0
    q.v = stop ? max(0, q.v - dt * 7) : lerp(q.v, (turned > 2.4 ? 3 : 1.75) * buru, 1 - exp(-dt * 2.4)); let w = 0
    if (arc) w = -q.v / q.R; else if (!tahan) { if ((q.look -= dt) < 0) { q.look = .1; const s = sin(q.a), c = cos(q.a); T.traffic.way(m, q.x + s * SCOOTER.zf, q.z + c * SCOOTER.zf, q.a, 3.6, q.way); if (T.traffic.rejoin(m, q.x, q.z, q.a, q.v, q.way.lane)) { this.stats.kembali++; return false } } const e = wrap(atan2(q.way.x - q.x, q.way.z - q.z) - q.a); w = clamp(e * 2.6, -q.v / 1.4, q.v / 1.4) }
    const jauh = hypot(q.x - P.x, q.z - P.z); if (q.macet > 1.3 && !q.minta && jauh < 4) { q.minta = true; q.said = false; this.kata(q, KATA.jalan, 1) }
    if (q.macet > 7 || q.t > 25) { const r = T.drivers.near(q.x, q.z, 1).find(o => o.g === m.g); if (r && T.drivers.knocked(r)) { const k = T.drivers.cases.find(o => o.m === m); if (k) k.said = 9 /* nothing to shout about */; return false } } // he has got himself stuck: aftermath.ts can also drive backwards
    q.a += w * dt; q.s += abs(w) * dt; q.x += sin(q.a) * q.v * dt; q.z += cos(q.a) * q.v * dt; const s = sin(q.a), c = cos(q.a), zf = SCOOTER.zf, zr = SCOOTER.zr; m.lean = lerp(m.lean, clamp(-Math.atan((q.v * w) / 9.8) * .9, -.42, .42), min(1, dt * 6)); m.heading = q.a; m.v = q.v; m.fx = q.x + s * zf; m.fz = q.z + c * zf; m.rx = q.x + s * zr; m.rz = q.z + c * zr; q.ty = turned < 2 ? -.6 : 0; q.tp = 0 // traffic.ts draws him there
    if (q.t > 9 && !tahan && (T.hid(q.x, q.z) && jauh > 14 || jauh > 90)) { T.traffic.shelve(m); return false } return true
  }
  /** After everybody has been posed: where the head points. */
  gesture(dt: number) {
    for (const q of this.list) { const p = this.who(q.m), b = p?.bones[4]; q.yaw = lerp(q.yaw, q.ty, 1 - exp(-dt * (q.laku === 'pura' ? 13 : 6))); q.pitch = lerp(q.pitch, q.tp, 1 - exp(-dt * 6)); if (!b || !p) continue; if (q.p !== p) { q.p = p; q.base = q.m.car ? null : b.quaternion.toArray() } if (q.base) b.quaternion.fromArray(q.base); QE.set(q.pitch, q.yaw * .8, 0, 'YXZ'); b.quaternion.multiply(QQ.setFromEuler(QE)) }
  }
  private lepas(q: Rec) { const m = q.m; m.self = false; m.max = max(m.max, q.max); if (q.base && q.p) q.p.bones[4].quaternion.fromArray(q.base) }
  /** Shots, a new game: nobody is in the middle of anything any more. Whoever is turning round only does it faster now. `move`: you are somewhere else. */
  calm(move = false) { for (const q of this.list.splice(0)) { if (q.laku === 'balik' && q.m.self) { if (!move) { this.list.push(q); continue } const s = sin(q.a), c = cos(q.a); if (!this.T.traffic.way(q.m, q.x + s * SCOOTER.zf, q.z + c * SCOOTER.zf, q.a, 3.6, q.way) || !this.T.traffic.rejoin(q.m, q.x, q.z, q.a, q.v, q.way.lane)) this.T.traffic.shelve(q.m) } this.lepas(q) } }
}
const QQ = new THREE.Quaternion(), QE = new THREE.Euler()
