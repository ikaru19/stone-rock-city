import * as THREE from 'three'
import type { Kind } from '../cast'
import { casting } from '../game/casting'
import type { Crowd, Walker } from '../traffic'
import type { P2 } from '../util'
import type { Region } from './region'
import type { Ruas } from './pinggir-alat.ts'
/* ------------------------------------------------------------------ *
 *  BUYERS AND PORTERS. The crowd (traffic.ts) follows the player, so  *
 *  a market is empty until he stops in front of it. This sends some   *
 *  of its people ahead: they stand at the stalls, go from one to the  *
 *  next and cross the road before the great market, long before he    *
 *  arrives. They stay people of the crowd: it walks, draws and hides  *
 *  them, drivers brake for them, and afterwards the crowd gets them back.   *
 *  Two hooks there: `borrow` and `busy`.                              *
 * ------------------------------------------------------------------ */
type Spot = { x: number; z: number; a: number }
type Stand = { q: Ruas; x: number; z: number; r: number; n: number; ramai: boolean; spots: Spot[]; over: [P2, P2][]; ready: boolean }
type Guest = { q: Walker; at: Stand; porter: boolean; load: THREE.Mesh | null }
/** Who comes, how many metres of stall one of them needs, and the hours it is open. */
const WHO: Record<string, { per: number; hours: [number, number]; kinds: Kind[] }> = {
  'muka-pasar': { per: 4, hours: [3, 18], kinds: ['pasar', 'ibu', 'petani', 'nenek', 'warung', 'bapak'] }, 'lapak-sayur': { per: 20, hours: [4, 18], kinds: ['petani', 'ibu', 'pasar', 'bapak'] }, 'lapak-apel': { per: 22, hours: [7, 21], kinds: ['wisata', 'ibu', 'mahasiswa', 'bapak'] },
  'lapak-jagung': { per: 14, hours: [8, 24], kinds: ['wisata', 'mahasiswa', 'tongkrong', 'bapak', 'ibu'] }, 'warung-lembah': { per: 15, hours: [7, 24], kinds: ['wisata', 'mahasiswa', 'tongkrong', 'bapak', 'ibu', 'ojol'] }, 'kios-bunga': { per: 34, hours: [7, 17], kinds: ['ibu', 'wisata', 'nenek', 'bapak'] }, 'pkl-malam': { per: 16, hours: [17, 24], kinds: ['mahasiswa', 'tongkrong', 'ibu', 'bapak', 'wisata'] },
}
/** At most so many at once, from how far they are there, and where they go back to the crowd. */
const MOST = 20, IN = 345, OUT = 400, SEEN = 165
const hyp = Math.hypot
export class Pembeli {
  guests: Guest[] = []; stands = new Map<string, Stand[]>(); private t = 0; private px = 1e9; private pz = 0; private cut = 0; private sack: THREE.BufferGeometry | null = null; private skin = [new THREE.MeshStandardMaterial({ color: '#d9ccab', roughness: .95 }), new THREE.MeshStandardMaterial({ color: '#b8cf8e', roughness: .95 })]; private n = 0
  constructor(private R: Region, private C: Crowd) {}
  update(dt: number, x: number, z: number, hour: number) {
    if ((this.t -= dt) > 0) return; this.t = .25; if (hyp(x - this.px, z - this.pz) > 90) this.cut = 2.5 /* somewhere else all at once: nobody sees who comes in */; this.cut -= .25; this.px = x; this.pz = z
    for (const [k, h] of this.R.homes?.all ?? []) if (h.view && !this.stands.has(k)) { this.stands.set(k, (h.sq.pinggir ?? []).filter(q => WHO[q.k] && q.o?.tutup !== 'ya').map(q => { const a = q.p[0], b = q.p[q.p.length - 1], L = hyp(b[0] - a[0], b[2] - a[2]); return { q, x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, r: L / 2, n: Math.max(1, Math.round(L / WHO[q.k].per)), ramai: q.k === 'muka-pasar', spots: [], over: [], ready: false } })) } for (const k of [...this.stands.keys()]) if (!this.R.homes?.all.get(k)?.view) this.stands.delete(k)
    const far = (s: Stand) => Math.max(0, hyp(s.x - x, s.z - z) - s.r), open = (s: Stand) => { const [a, b] = WHO[s.q.k].hours; return hour >= a && hour < b }
    for (let i = this.guests.length; i-- > 0;) { const g = this.guests[i], q = g.q; if (q.away || q.gone || !q.busy) { this.free(g); this.guests.splice(i, 1); continue } if (g.load && g.load.parent === null) g.load = null; const d = hyp(q.x - x, q.z - z); if (d > OUT || (!open(g.at) && d > 60 && this.C.hidden?.(q.x, q.z))) { this.free(g); this.guests.splice(i, 1) } }
    if (this.guests.length >= MOST) return; const near = [...this.stands.values()].flat().map(s => ({ s, d: far(s) })).filter(e => e.d < IN && open(e.s)).sort((a, b) => a.d - b.d); let sent = 0
    for (const { s } of near) { if (!s.ready) { this.look(s); if (++sent > 1) return; continue } let have = 0; for (const g of this.guests) if (g.at === s) have++; if (have >= s.n || !s.spots.length) continue; if (this.send(s, x, z)) { if (++sent > 1 || this.guests.length >= MOST) return } }
  }
  /** Finds where somebody can stand and where the road can be crossed. */
  private look(s: Stand) {
    s.ready = true; const land = this.R.land, p = s.q.p, S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])); const L = S[S.length - 1]
    const at = (u: number, d: number): Spot => { let i = 1; while (i < S.length - 1 && S[i] < u) i++; const t = (u - S[i - 1]) / (S[i] - S[i - 1] || 1), a = p[i - 1], b = p[i], l = hyp(b[0] - a[0], b[2] - a[2]) || 1, rx = (b[0] - a[0]) / l, rz = (b[2] - a[2]) / l; return { x: a[0] + (b[0] - a[0]) * t - rz * d, z: a[2] + (b[2] - a[2]) * t + rx * d, a: Math.atan2(rz, -rx) } }
    for (let u = 1.2; u < L - 1; u += s.ramai ? 1.7 : 2.4) for (const d of s.ramai ? [-.45, -3.9, -6.6] : [.18, .45]) { const q = at(u, d); if (land.road(q.x, q.z).d < .1 || !this.C.free(q.x, q.z, .26)) continue; s.spots.push(q); if (!s.ramai) break }
    if (!s.ramai) return; for (let u = 1; u < L && s.over.length < 5; u += 1.5) { // over both halves of the road and the flowers in between
      let t0 = -1, t1 = -1; for (let t = 0; t < 34; t += .5) { const q = at(u, t); if (land.road(q.x, q.z).d < -.1) { if (t0 < 0) t0 = t; t1 = t } } if (t0 < 0) continue; const a = at(u, t0 - .6), b = at(u, t1 + 1.1); let ok = this.C.free(a.x, a.z, .3) && this.C.free(b.x, b.z, .3); for (let t = t0; ok && t < t1; t += .8) { const q = at(u, t); ok = this.C.free(q.x, q.z, .3) } if (!ok) continue; s.over.push([[a.x, a.z], [b.x, b.z]]); u += 9 }
  }
  private send(s: Stand, x: number, z: number) {
    const r = Math.random, o = s.spots[Math.floor(r() * s.spots.length)], d = hyp(o.x - x, o.z - z); if (this.guests.some(g => hyp(g.q.x - o.x, g.q.z - o.z) < 1.3) || (d < SEEN && !(d > 12 && this.C.hidden?.(o.x, o.z)) && !(this.cut > 0 && d > 5))) return false
    let load = 0; for (const g of this.guests) if (g.porter && g.at.ramai) load++; const porter = s.ramai && load < 6, kinds = (porter ? ['tukang', 'angkot', 'petani'] as Kind[] : WHO[s.q.k].kinds).filter(k => casting.about(k)), kind = kinds.length ? kinds[this.n++ % kinds.length] : 'bapak'
    const q = this.C.borrow(casting.one(kind), o.x, o.z, o.a); if (!q) return false; const g: Guest = { q, at: s, porter, load: null }; q.pace = porter ? 1.15 + r() * .25 : .85 + r() * .4; if (porter) this.carry(g); this.guests.push(g); q.hold = r() * (porter ? 3 : 14); q.face = o.a; q.after = () => this.next(g); return true
  }
  /** What they do now: look at the next stall, or go over the road and come back. */
  private next(g: Guest) {
    const { q, at: s } = g, r = Math.random, here = q.x, there = q.z, cross = s.over.length && r() < (g.porter ? .8 : .3) && this.guests.filter(o => o !== g && o.at.ramai && o.q.legs.some(l => l.cross)).length < 4
    if (cross) { let best = s.over[0], b = 1e9; for (const e of s.over) { const d = Math.min(hyp(e[0][0] - here, e[0][1] - there), hyp(e[1][0] - here, e[1][1] - there)) + r() * 14; if (d < b) { b = d; best = e } } const back = hyp(best[1][0] - here, best[1][1] - there) < hyp(best[0][0] - here, best[0][1] - there), [A, B] = back ? [best[1], best[0]] : best, k = (r() - .5) * 1.2, l = hyp(B[0] - A[0], B[1] - A[1]) || 1, ox = -(B[1] - A[1]) / l * k, oz = (B[0] - A[0]) / l * k, a: P2 = [A[0] + ox, A[1] + oz], c: P2 = [B[0] + ox, B[1] + oz]
      q.legs = [{ x: a[0], z: a[1] }, { x: c[0], z: c[1], cross: { a, b: c } }]; q.after = () => { q.hold = 1 + r() * 5; q.face = null; if (g.porter && g.load) g.load.visible = !back ? g.load.visible : !g.load.visible; q.after = () => (back ? this.browse(g) : this.next(g)) }; return }
    this.browse(g)
  }
  private browse(g: Guest) {
    const { q, at: s } = g, r = Math.random; let o: Spot | null = null; for (let i = 0; i < 12 && !o; i++) { const e = s.spots[Math.floor(r() * s.spots.length)], d = hyp(e.x - q.x, e.z - q.z); if (d > 1.5 && d < 26 && !this.guests.some(k => k !== g && hyp(k.q.x - e.x, k.q.z - e.z) < 1.1)) o = e }
    const e = o ?? { x: q.x, z: q.z, a: q.p.heading }; q.legs = o ? [{ x: e.x, z: e.z }] : []; q.after = () => { q.hold = g.porter ? 2 + r() * 4 : 5 + r() * 16; q.face = e.a; if (g.porter && g.load) g.load.visible = true; q.after = () => this.next(g) }
  }
  /** A sack on the shoulder. */
  private carry(g: Guest) { if (!this.sack) { const b = new THREE.CapsuleGeometry(.17, .42, 3, 8); b.scale(1, 1, .8); b.rotateX(Math.PI / 2 - .12); this.sack = b } const m = new THREE.Mesh(this.sack, this.skin[this.n % 2]); m.castShadow = true; m.position.set(-.17, .3, -.02); m.userData.dynamic = true; g.q.p.bones[2]?.add(m); g.load = m }
  /** Back into the crowd. */
  private free(g: Guest) { const q = g.q; g.load?.removeFromParent(); q.busy = false; if (q.away || q.gone) return; q.role = 'street'; q.way = null; q.legs = []; q.after = null; q.hold = 0 }
}
