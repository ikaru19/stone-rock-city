import * as THREE from 'three'
import { V3, clamp, smooth, v3 } from '../util'
import type { Look, Person } from '../people'
import type { Tunggangan } from './daftar'
/* ------------------------------------------------------------------ *
 *  WHO SITS ON IT. Everybody in the traffic is posed once, when they  *
 *  are made: back, legs and hands for this very motorbike. The player *
 *  and whoever was knocked about are posed anew every frame by        *
 *  rides.ts and poses.ts from the same numbers. Behind the rider      *
 *  there may be a second one: they hold on, lean along, fall when it  *
 *  falls and get off when somebody else takes the bars.               *
 *  Capung and Belalang are left alone.                                *
 * ------------------------------------------------------------------ */
const enum B { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR }
const LEGS = [[B.HpL, 1], [B.HpR, -1]] as const, ARMS = [[B.ShL, 1], [B.ShR, -1]] as const, FW = v3(0, 0, 1), UP = v3(0, 1, 0)
const A = v3(), X = v3(), Y = v3(), Z = v3(), D = v3(), E = v3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4()
/** Limbs hang along their own -y: turns one to point along d with its front towards f. The motorbike stands at 0 while somebody is seated, so its space is the world. */
function aim(b: THREE.Object3D, d: V3, f: V3) { Y.copy(d).negate().normalize(); X.crossVectors(Y, f).normalize(); Z.crossVectors(X, Y); Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); b.parent!.getWorldQuaternion(b.quaternion).invert().multiply(Q); b.updateMatrixWorld(true) }
/** Shoulder, elbow, wrist (or hip, knee, ankle) to T, the middle one bent towards `pole`. */
function reach(b: THREE.Object3D[], i: number, T: V3, pole: V3, k: number) {
  b[i].getWorldPosition(A); const la = b[i + 1].position.length() * k, lb = b[i + 2].position.length() * k; D.subVectors(T, A); const d = clamp(D.length(), .05, (la + lb) * .995), t = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - t * t)); D.normalize(); pole.addScaledVector(D, -pole.dot(D)).normalize()
  E.copy(D).multiplyScalar(t).addScaledVector(pole, h); const low = D.clone().multiplyScalar(d).sub(E); aim(b[i], E, FW); aim(b[i + 1], low, FW)
}
function feet(p: Person, [x, y, z]: readonly [number, number, number], knee: number) { const H = p.look.height, b = p.bones; for (const [h, s] of LEGS) { reach(b, h, v3(s * x, y + .088 * H, z), v3(s * knee, .3, 1), H); aim(b[h + 2], v3(0, -1, 0), v3(s * .12, 0, 1)) } }

/** The rider: seat, back, both feet on the pegs, both hands on the grips. */
export function dudukkan(p: Person, m: Tunggangan) {
  const H = p.look.height, b = p.bones, low = m.duduk.tunduk ?? 0; p.g.position.set(0, m.duduk.y - .93 * H, m.duduk.z)
  if (low) { b[B.Hips].rotation.x += low * .35; b[B.Spine].rotation.x += low * .4; b[B.Chest].rotation.x += low * .25; b[B.Neck].rotation.x -= low * .4; b[B.Head].rotation.x -= low * .45 }
  p.g.updateWorldMatrix(true, true); feet(p, m.kaki.pijak, .16); const [gx, gy, gz] = m.setang.tangan
  for (const [h, s] of ARMS) { reach(b, h, v3(s * gx, gy + .035, gz - .075), v3(s * .55, -1, -.25), H); aim(b[h + 2], v3(-s * .05, -.35, 1), v3(0, 1, .3)) }
}
/** The one behind: closer to the rider on a small saddle, hands round their waist or on the own knees. */
export function boncengkan(p: Person, m: Tunggangan, at: NonNullable<Tunggangan['bonceng']>, seed: number) {
  const H = p.look.height, b = p.bones, low = (m.duduk.tunduk ?? 0) * .7, hold = low > 0 || seed % 5 < 3, turn = ((seed * 7) % 9 - 4) * .1; p.g.position.set(0, at.y - .93 * H, at.z)
  b[B.Hips].rotation.x += low * .35; b[B.Spine].rotation.x += low * .4 + (hold ? .05 : -.04); b[B.Chest].rotation.x += low * .25; b[B.Neck].rotation.x -= low * .4; b[B.Head].rotation.x -= low * .4; b[B.Neck].rotation.y = turn * .4; b[B.Head].rotation.y = turn; p.g.updateWorldMatrix(true, true); feet(p, at.pijak, .42)
  for (const [h, s] of ARMS) if (hold) { reach(b, h, v3(s * .165, m.duduk.y + .2, m.duduk.z + .03 + low * .1), v3(s * .8, -1, -.35), H); aim(b[h + 2], v3(-s * .55, -.1, 1), v3(s, .15, .4)) } else { reach(b, h, v3(s * .17, at.y + .115, at.z + .3), v3(s * .7, -.6, -.6), H); aim(b[h + 2], v3(-s * .1, -.45, 1), UP) }
}

const gone = (p: Person) => { p.g.removeFromParent(); (p as { dispose?(): void }).dispose?.() }
/** A mover of traffic.ts, as far as it matters here. */
type Mover = { g: THREE.Object3D; far: boolean; detail: THREE.Object3D[]; rider?: Person | null; belakang?: Person | null }
type Fell = { v: { x: number; y: number; z: number }; spin: { x: number; y: number; z: number }; down?: number }
export type Turunan = {
  scene: THREE.Object3D; h(x: number, z: number): number; collide(p: { x: number; z: number }, r: number): boolean
  /** falling right now, see Matter */ falling(p: Person): boolean; fall(p: Person, f: Fell, from: THREE.Object3D): unknown
  /** how the bike moves that they sat on */ speed(g: THREE.Object3D): { v: number; a: number; lean: number }
  /** back among the people on foot, right there; `scared`: and off they go */ walk(look: Look, at: { x: number; z: number; a: number }, scared: boolean): void
}
/** Everybody who rides behind. Once a frame: whoever has lost the rider in front gets off or falls. */
export class Bonceng {
  /** for checks */ readonly stats = { jatuh: 0, turun: 0 }
  private off: { p: Person; t: number; q: THREE.Quaternion[]; from: V3; to: V3; a: number }[] = []
  constructor(private L: Mover[], private h: Turunan) {}
  update(dt: number) {
    for (let i = this.L.length - 1; i >= 0; i--) {
      const m = this.L[i], p = m.belakang!, r = m.rider, on = r?.g.parent; if (r && on && on.type !== 'Scene' && (r.g.visible || !p.g.visible || m.far)) { if (p.g.parent !== on) on.add(p.g); if (!m.detail.includes(p.g)) { m.detail.push(p.g); p.g.visible = !m.far } continue }
      this.L.splice(i, 1); m.belakang = null; const j = m.detail.indexOf(p.g); if (j >= 0) m.detail.splice(j, 1); if (!m.g.parent) { gone(p); continue } p.g.visible = true; const w = this.h.speed(m.g), s = Math.sin(w.a), c = Math.cos(w.a)
      if (r && (this.h.falling(r) || Math.abs(w.lean) > .5 || Math.abs(w.v) > 3)) { const e = Math.sign(w.lean) || 1; this.stats.jatuh++; this.h.fall(p, { v: { x: s * w.v * .8 - c * e * 1.1, y: .5, z: c * w.v * .8 + s * e * 1.1 }, spin: { x: c * .7, y: 0, z: -s * .7 }, down: 1.4 }, m.g); continue }
      const from = p.g.getWorldPosition(v3()), to = v3(); for (const e of [-1, 1]) { to.set(m.g.position.x + c * e * .72 - s * .75, 0, m.g.position.z - s * e * .72 - c * .75); const q = { x: to.x, z: to.z }; if (!this.h.collide(q, .28) || Math.hypot(q.x - to.x, q.z - to.z) < .12) break } to.y = this.h.h(to.x, to.z)
      this.stats.turun++; this.off.push({ p, t: 0, q: p.bones.map(b => b.quaternion.clone()), from, to, a: w.a }); this.h.scene.add(p.g); p.sit = 0; p.g.position.copy(to); p.g.rotation.set(0, w.a, 0); p.heading = w.a; p.speed = 0; p.reset()
    }
    for (let i = this.off.length - 1; i >= 0 && dt > 0; i--) { // one leg over the back, and down
      const o = this.off[i], p = o.p; o.t += dt / .5; const e = smooth(0, 1, o.t); p.g.position.copy(o.to); p.update(dt); p.g.position.lerpVectors(o.from, o.to, e); p.g.position.y += Math.sin(Math.PI * e) * .12; p.bones.forEach((b, j) => { Q.copy(b.quaternion); b.quaternion.copy(o.q[j]).slerp(Q, e) })
      if (o.t >= 1) { this.off.splice(i, 1); gone(p); this.h.walk(p.look, { x: o.to.x, z: o.to.z, a: o.a }, true) }
    }
  }
}
