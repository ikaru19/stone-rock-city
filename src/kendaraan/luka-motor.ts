import * as THREE from 'three'
import { V3, clamp, v3 } from '../util'
import type { Ride } from '../game/types'
import type { Cacat } from '../game/penadah'
import { jenisKendaraan, motor } from './daftar'
import { poros } from './badan-motor'
/* ------------------------------------------------------------------ *
 *  WHAT A FALL LEAVES BEHIND on a motorbike: the mirror on that side  *
 *  comes off, a lamp goes dark, the flank is scraped to the plastic.  *
 *  A hurt one is drawn by itself instead of from the pile, so there   *
 *  are never more than a few; the one furthest away is tidied first.  *
 *  Capung and Belalang stay as they always were.                      *
 * ------------------------------------------------------------------ */
type Luka = { r: Ride; spion: [boolean, boolean]; lampu: [boolean, boolean]; gores: [number, number]; key: string; kit: Kit | null; /** something new to put on */ baru: boolean }
type Kit = { frame: THREE.Object3D; bars: THREE.Object3D; fork: THREE.Object3D }
export type Bengkel = {
  /** the three moving pieces, made when there are none yet; and from the pile to a drawing of its own, or back */ kit(r: Ride): Kit | null; tampil(r: Ride): void; /** still in the game */ ada(r: Ride): boolean
  damage(r: Ride): Readonly<{ left: number; right: number; lamps: readonly boolean[] }>
  /** a mirror flies off */ lepas(x: number, y: number, z: number, vx: number, vz: number, colour: string, r: Ride): void; pecah(x: number, y: number, z: number, vx: number, vz: number): void
}
const MOST = 7, GELAP = new THREE.Color('#26292b'), POLOS = new THREE.Color('#a19c92'), C = new THREE.Color(), P = v3(), Q = v3(), M = new THREE.Matrix4()
/** Which closed piece every corner belongs to: corners at the same place are one. Worked out once for all paints. */
const kenal = new WeakMap<object, (i: number) => number>()
function pulau(g: THREE.BufferGeometry) {
  const had = kenal.get(g.attributes.position); if (had) return had
  const A = g.attributes.position, I = g.index!, up = Array.from({ length: A.count }, (_, i) => i), top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, at = new Map<string, number>()
  for (let i = 0; i < A.count; i++) { const k = `${Math.round(A.getX(i) * 1e4)},${Math.round(A.getY(i) * 1e4)},${Math.round(A.getZ(i) * 1e4)}`, o = at.get(k); if (o === undefined) at.set(k, i); else up[top(i)] = top(o) }
  for (let t = 0; t < I.count; t += 3) { const a = top(I.getX(t)); up[top(I.getX(t + 1))] = a; up[top(I.getX(t + 2))] = a } kenal.set(g.attributes.position, top); return top
}
const jadi = new Map<string, THREE.BufferGeometry>()
/** The same piece with the damage on it. `turned`: it lives in the space of the steering head. */
function rusakkan(g: THREE.BufferGeometry, w: Luka, turned: boolean, id: string) {
  const key = id + w.key; let o = jadi.get(key); if (o) return o; const jenis = jenisKendaraan(w.r), D = motor(jenis), A = g.attributes.position, K = g.attributes.color, I = g.index!, back = M.copy(poros(jenis).UNTURN).invert(), col = new Float32Array(K.array as Float32Array), n = K.itemSize, at = (i: number, p: V3) => { p.fromBufferAttribute(A, i); return turned ? p.applyMatrix4(back) : p }
  const top = pulau(g), gone = new Set<number>(), near = new Map<number, [number, number]>(), S = D.spion?.filter(([x]) => w.spion[x > 0 ? 0 : 1]) ?? []
  for (const c of S) { near.clear(); Q.set(...c); for (let i = 0; i < A.count; i++) { const d = at(i, P).distanceTo(Q), q = near.get(top(i)); if (q) { q[0] = Math.min(q[0], d); q[1] = Math.max(q[1], d) } else near.set(top(i), [d, d]) } for (const [r, [a, b]] of near) if (a < .08 && b < .3) gone.add(r) }
  for (let i = 0; i < A.count; i++) {
    at(i, P); C.fromArray(col, i * n); const high = Math.max(C.r, C.g, C.b), low = Math.min(C.r, C.g, C.b)
    for (const k of [0, 1] as const) if (w.lampu[k]) { Q.set(...(k ? D.lampu.belakang : D.lampu.depan)); if (P.distanceTo(Q) < .2 && (k ? C.r > .12 && C.r > C.g * 3 : high > .55 && low > .3)) C.lerp(GELAP, .86) }
    const s = P.x > 0 ? 0 : 1, k = w.gores[s]; if (k && Math.abs(P.x) > .085) { const q = Math.sin(P.y * 31 + P.z * 9 + s) + Math.sin(P.z * 23 - P.y * 11 + 1.7); if (q > .9 - k * 1.3) C.lerp(POLOS, clamp(.18 + k * .36) * (high > .03 ? 1 : .4)) } C.toArray(col, i * n)
  }
  const ix: number[] = []; for (let t = 0; t < I.count; t += 3) if (!gone.has(top(I.getX(t)))) ix.push(I.getX(t), I.getX(t + 1), I.getX(t + 2))
  o = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) o.setAttribute(k, k === 'color' ? new THREE.BufferAttribute(col, n) : g.attributes[k]); o.setIndex(ix); o.userData = { ...g.userData, utuh: g, mati: w.lampu[0] }; if (jadi.size > 40) { const [k, q] = jadi.entries().next().value!; jadi.delete(k); q.dispose() } jadi.set(key, o); return o
}
export class LukaMotor {
  /** for checks */ readonly stats = { spion: 0, lampu: 0, gores: 0 }
  private of = new Map<THREE.Object3D, Luka>(); private eye = { x: 0, z: 0 }
  constructor(private h: Bengkel) {}
  /** Is it whole, so that it can stand in the pile again? */ utuh = (r: Ride) => !this.of.has(r.g)
  /** A knock, from crash.ts: which side, how hard (m/s). */
  kena(r: Ride, side: 'front' | 'back' | 'left' | 'right', dv: number) {
    if (r.car || !motor(jenisKendaraan(r)).badan) return; const D = this.h.damage(r), w = this.luka(r), s: 0 | 1 | null = side === 'left' ? 0 : side === 'right' ? 1 : null; if (D.lamps[0] || D.lamps[1]) this.lampu(w, 0); if (D.lamps[2] || D.lamps[3]) this.lampu(w, 1)
    if (s !== null) { w.gores[s] = Math.max(w.gores[s], clamp(.25 + dv * .08)); if (dv > 3.4) this.spion(w, s) } else if (dv > 9) this.spion(w, r.id % 2 as 0 | 1); w.baru = true
  }
  /** It landed on its side: `k` how hard, 0 to 1. */
  jatuh(r: Ride, k: number) { if (r.car || !motor(jenisKendaraan(r)).badan) return; const w = this.luka(r), s = r.lean > 0 ? 1 : 0; w.gores[s] = Math.max(w.gores[s], .2 + k * .5); if (k > .45 && (r.id * 7) % 10 < 6) this.spion(w, s); w.baru = true }
  private luka(r: Ride) { let w = this.of.get(r.g); if (!w) { if (this.of.size >= MOST) { let far: Luka | null = null, d = 0; for (const q of this.of.values()) { const e = Math.hypot(q.r.x - this.eye.x, q.r.z - this.eye.z); if (e > d && !q.r.driver) { d = e; far = q } } if (far && d > 60) this.heal(far.r.g) } this.of.set(r.g, (w = { r, spion: [false, false], lampu: [false, false], gores: [0, 0], key: '', kit: null, baru: false })) } w.r = r; return w }
  private lampu(w: Luka, k: 0 | 1) { if (w.lampu[k]) return; w.lampu[k] = true; this.stats.lampu++; const [x, y, z] = motor(jenisKendaraan(w.r)).lampu[k ? 'belakang' : 'depan'], p = w.r.g.localToWorld(P.set(x, y, z)); this.h.pecah(p.x, p.y, p.z, w.r.g.position.x - p.x, w.r.g.position.z - p.z) }
  private spion(w: Luka, s: 0 | 1) {
    const D = motor(jenisKendaraan(w.r)), c = D.spion?.find(([x]) => (x > 0 ? 0 : 1) === s); if (w.spion[s] || !c) return; w.spion[s] = true; this.stats.spion++; const p = w.r.g.localToWorld(P.set(...c)), a = w.r.heading, e = s ? -1 : 1; this.h.lepas(p.x, p.y + .05, p.z, Math.cos(a) * e * 1.2 + Math.sin(a) * w.r.speed * .5, -Math.sin(a) * e * 1.2 + Math.cos(a) * w.r.speed * .5, D.badan && jenisKendaraan(w.r).startsWith('tawon') ? '#b9bcbd' : '#26282a', w.r)
  }
  /** Puts it on, or takes it off again. */
  private pakai(w: Luka, whole = false) {
    const kit = (w.kit ??= this.h.kit(w.r)); if (!kit) return; w.key = `|${+w.spion[0]}${+w.spion[1]}${+w.lampu[0]}${+w.lampu[1]}${Math.round(w.gores[0] * 3)}${Math.round(w.gores[1] * 3)}`; this.stats.gores++
    for (const [o, turned] of [[kit.frame, false], [kit.bars, true], [kit.fork, true]] as const) for (const q of o.children) { const m = q as THREE.Mesh; if (!m.isMesh || !m.userData.badan) continue; const g = (m.geometry.userData.utuh as THREE.BufferGeometry | undefined) ?? m.geometry; m.geometry = whole ? g : rusakkan(g, w, turned, g.uuid) }
  }
  /** Repaired, or sent on somewhere else. */
  heal(g: THREE.Object3D) { const w = this.of.get(g); if (!w) return; this.of.delete(g); if (w.kit) { this.pakai(w, true); this.h.tampil(w.r) } }
  /** What the fence says about it. */
  cacat = (r: Ride): Cacat[] => {
    const w = this.of.get(r.g); if (!w) return []; const D = motor(jenisKendaraan(r)), n = +w.spion[0] + +w.spion[1], c = D.spion?.find(([x]) => w.spion[x > 0 ? 0 : 1]); if (!n || !c) return []
    return [{ di: [c[0], c[2], c[1]], teks: n > 1 ? 'Spionnya hilang dua. Belok pakai perasaan?' : `Spion ${w.spion[0] ? 'kiri' : 'kanan'}nya mana? Yang belakang urusan orang belakang, ya.`, catat: n > 1 ? 'spion dua-duanya' : `spion ${w.spion[0] ? 'kiri' : 'kanan'}`, potong: .035 * n, cara: 'lihat' }]
  }
  clear() { for (const g of [...this.of.keys()]) this.heal(g) }
  /** One at a time: working out which corner belongs to what takes a moment. */
  update(x: number, z: number) { this.eye.x = x; this.eye.z = z; let one = true; for (const [g, w] of this.of) if (w.baru && one) { w.baru = one = false; this.pakai(w); this.h.tampil(w.r) } else if (w.kit && !g.parent && !this.h.ada(w.r)) this.of.delete(g) }
}
