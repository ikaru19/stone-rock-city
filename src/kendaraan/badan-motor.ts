import * as THREE from 'three'
import { v3 } from '../util'
import { motorBagian, motorGeo, motorWheel, rodaBelakang } from '../vehicles'
import { motor } from './daftar'
import type { Tunggangan } from './daftar'
/* ------------------------------------------------------------------ *
 *  A MOTORBIKE THAT IS RIDDEN: body, bars and fork move apart, and    *
 *  every kind has its own steering head, hub, stand and grips. Made   *
 *  once per kind; any paint is mixed from the black and the white one.*
 * ------------------------------------------------------------------ */
export type Parts = { frame: THREE.BufferGeometry; bars: THREE.BufferGeometry | null; fork: THREE.BufferGeometry | null }
/** Where things turn. HEAD, RAKE: the steering head; `UNTURN` takes a place on the bike into its space. */
export type Poros = { d: Tunggangan; RAKE: number; HEAD: THREE.Vector3; UNTURN: THREE.Matrix4; HUB: THREE.Vector3; FOOT: THREE.Vector3; /** wrists, left and right, in the space of the bars */ grip: [THREE.Vector3, THREE.Vector3]; /** size of the back wheel beside the front one */ belakang: number; readonly wheel: THREE.BufferGeometry }
const ONE = v3(1, 1, 1), semua = new Map<string, Poros>()
export function poros(jenis: string): Poros {
  let o = semua.get(jenis); if (o) return o; const d = motor(jenis), RAKE = d.setang.miring, HEAD = v3(...d.setang.kepala), UNTURN = new THREE.Matrix4().compose(HEAD, new THREE.Quaternion().setFromEuler(new THREE.Euler(RAKE, 0, 0)), ONE).invert(), [gx, gy, gz] = d.setang.tangan, grip = (s: number) => v3(s * gx, gy + .035, gz - .075).applyMatrix4(UNTURN); let w: THREE.BufferGeometry | null = null
  o = { d, RAKE, HEAD, UNTURN, HUB: v3(0, d.roda.R, d.roda.zf).applyMatrix4(UNTURN), FOOT: v3(...d.standar), grip: [grip(1), grip(-1)], belakang: rodaBelakang(jenis), get wheel() { return d.badanDari === d.id ? (w ??= motorWheel(d.id)) : poros(d.badanDari).wheel } }; semua.set(jenis, o); return o
}
function pick(g: THREE.BufferGeometry, tris: number[], M?: THREE.Matrix4) {
  if (!tris.length) return null; const id = new Map<number, number>(), src: number[] = [], ix = tris.map(v => { let n = id.get(v); if (n === undefined) { id.set(v, (n = src.length)); src.push(v) } return n }), o = new THREE.BufferGeometry()
  for (const k of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[k] as THREE.BufferAttribute; if (!a) continue; const s = a.itemSize, d = new Float32Array(src.length * s); src.forEach((v, q) => { for (let e = 0; e < s; e++) d[q * s + e] = a.array[v * s + e] }); o.setAttribute(k, new THREE.BufferAttribute(d, s)) }
  o.setIndex(ix); if (M) o.applyMatrix4(M); return o
}
const cuts = new WeakMap<THREE.BufferGeometry, Parts>()
/** The three pieces. New kinds build them one by one; in today's scooter every piece is a closed solid of its own, so bars, fork and folded stand can be told apart by where they are. */
export function takeApart(g: THREE.BufferGeometry): Parts {
  const old = cuts.get(g); if (old) return old; const jenis = (g.userData.jenis as string | undefined) ?? 'capung', d = motor(jenis), { UNTURN } = poros(jenis)
  if (d.badan) { const cat = g.userData.cat as string, one = (q: 'rangka' | 'setang' | 'garpu', M?: THREE.Matrix4) => { const e = motorBagian(d.badanDari, cat, [q]); return e && M ? e.applyMatrix4(M) : e }, o = { frame: one('rangka')!, bars: one('setang', UNTURN), fork: one('garpu', UNTURN) }; cuts.set(g, o); return o }
  const P = g.attributes.position, I = g.index!, up = Array.from({ length: P.count }, (_, i) => i), top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, at = new Map<string, number>()
  for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`, o = at.get(k); if (o === undefined) at.set(k, i); else up[top(i)] = top(o) }
  for (let t = 0; t < I.count; t += 3) { const a = top(I.getX(t)); up[top(I.getX(t + 1))] = a; up[top(I.getX(t + 2))] = a }
  const box = new Map<number, THREE.Box3>(), p = v3(), c = v3(); for (let i = 0; i < P.count; i++) { const r = top(i); let b = box.get(r); if (!b) box.set(r, (b = new THREE.Box3())); b.expandByPoint(p.fromBufferAttribute(P, i)) }
  const kind = new Map<number, number>(); for (const [r, b] of box) { b.getCenter(c); kind.set(r, b.min.y > .86 && c.z > .1 ? 1 : c.z > .5 && b.max.y < .72 ? 2 : b.max.y < .28 && b.min.y > .15 && c.z < -.1 && c.z > -.5 && c.x > .05 ? 3 : 0) }
  const t: number[][] = [[], [], [], []]; for (let i = 0; i < I.count; i++) t[kind.get(top(I.getX(i)))!].push(I.getX(i))
  const o = { frame: pick(g, t[0])!, bars: pick(g, t[1], UNTURN), fork: pick(g, t[2], UNTURN) }; cuts.set(g, o); return o
}
const HITAM = '#000000', PUTIH = '#ffffff', bodies = new Map<string, THREE.BufferGeometry>()
/** The body in black and in white: every other paint lies exactly between the two, and mixing it takes a tenth of the time that building it takes. */
const plains = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry]>()
export const plain = (jenis: string) => { const k = motor(jenis).badanDari; let p = plains.get(k); if (!p) { plains.set(k, (p = [motorGeo(k, HITAM, false), motorGeo(k, PUTIH, false)])); p.forEach(takeApart) } return p }
function tint(a: THREE.BufferGeometry, b: THREE.BufferGeometry, c: string) { const g = new THREE.BufferGeometry(), A = a.attributes.color, B = b.attributes.color, s = A.itemSize, P = A.array, Q = B.array, d = new Float32Array(P.length), k = new THREE.Color(c).toArray(); for (let i = 0; i < d.length; i++) d[i] = i % s > 2 ? P[i] : P[i] + (Q[i] - P[i]) * k[i % s]; for (const n of Object.keys(a.attributes)) g.setAttribute(n, n === 'color' ? new THREE.BufferAttribute(d, s) : a.attributes[n]); g.setIndex(a.index); return g }
/** The ridden body of this kind in this paint, the same object for everybody who asks. */
export function bodyOf(jenis: string, c: string) {
  const k = jenis + c; let g = bodies.get(k); if (g) return g; const [a, b] = plain(jenis), p = takeApart(a), q = takeApart(b); g = tint(a, b, c); g.userData = { jenis: motor(jenis).id, cat: c }; bodies.set(k, g); cuts.set(g, { frame: tint(p.frame, q.frame, c), bars: p.bars && tint(p.bars, q.bars!, c), fork: p.fork && tint(p.fork, q.fork!, c) }); cuts.get(g)!.frame.userData.lampuDari = jenis; return g
}
/** How it lies on its side: how far over, and how much the line of the road through its middle lifts off. `side` 1: on its right. Worked out from the shape: a wide one rests on its cheeks, a slim one on the peg and the grip. Today's scooter keeps the numbers it always had. */
const LAMA = [1.22, .07] as const, baring = new Map<string, readonly (readonly [number, number])[]>()
export function rebah(jenis: string, side: number): readonly [number, number] {
  const d = motor(jenis); if (!d.badan) return LAMA; let o = baring.get(d.badanDari)
  if (!o) {
    const P = plain(jenis)[0].attributes.position, W = poros(jenis).wheel.attributes.position, low = (A: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, y: number, s: number, a: number) => { let m = 1e9; for (let i = 0; i < A.count; i++) m = Math.min(m, s * A.getX(i) * Math.sin(a) + (y + A.getY(i)) * Math.cos(a)); return m }
    o = [1, -1].map(s => { let a = .6; while (a < 1.2 && low(P, 0, s, a) > low(W, d.roda.R, s, a)) a += .01; a = Math.min(1.22, a + .1); return [a, -low(P, 0, s, a)] as const }); baring.set(d.badanDari, o)
  }
  return o[side < 0 ? 1 : 0]
}
export const hasBody = (jenis: string, c: string) => bodies.has(jenis + c)
