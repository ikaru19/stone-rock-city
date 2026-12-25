import type { Person } from '../../people'
import { clamp, type Rng } from '../../util'
import type { Actor, Bus, XZ } from '../types'
import type { Benda } from './benda'
import type { Orang } from './orang'
/* ------------------------------------------------------------------ *
 *  WHAT ALL DETAILS SHARE, so that they do not fight: whose hands are *
 *  taken, who may speak now, and one search for a way per frame.      *
 * ------------------------------------------------------------------ */

/* ---------------- hands ---------------- */
const tangan = new WeakMap<Person, string>()
/** This detail wants somebody who still walks with the crowd. False: another one has them already. */
export const pegang = (p: Person, siapa: string) => { const o = tangan.get(p); if (o !== undefined && o !== siapa) return false; tangan.set(p, siapa); return true }
export const lepaskan = (p: Person, siapa: string) => { if (tangan.get(p) === siapa) tangan.delete(p) }
/** An umbrella, a snack, a nod: nothing of ours is going on with them, or only something of `siapa`. */
export const bebas = (p: Person, siapa = '') => { const o = tangan.get(p); return o === undefined || o === siapa }

/* ---------------- ways ---------------- */
/** Searches left in this frame, for all of us together. */
export const jatah = { cari: 1 }

/* ---------------- words ---------------- */
type Antre = { a: Actor; s: string; dari: string; t: number; basi: number }
/** One after the other. It listens to everybody in the game who opens his mouth near you, not only to us. */
export class Giliran {
  private p: Person | null = null; private dari = ''; private t = 99; private lama = 0; private antre: Antre[] = []; private P: XZ = { x: 0, z: 0 }; /** for tests */ readonly catat = { langsung: 0, nunggu: 0, batal: 0 }; /** when each line was last heard, whoever said it */ private kapan = new Map<string, number>(); private jam = 0
  constructor(private bus: Bus) { bus.on(e => { if (e.t === 'shout' && this.dekat(e.who)) { this.kapan.set(e.text, this.jam); this.p = e.who.p; this.dari = ''; this.t = 0; this.lama = clamp(.8 + e.text.length * .034, 1.1, 2.4) } }) }
  /** Nobody has said this for a while. */
  segar(s: string, lama = 150) { return this.jam - (this.kapan.get(s) ?? -1e9) > lama }
  /** One of these that has not been heard for a while. When all of them have: the oldest one if it `harus` be said, otherwise nothing. */
  pilih(L: readonly string[], r: Rng, harus = true): string | null { const q = L.filter(s => this.segar(s)); if (!q.length && !harus) return null; const s = q.length ? r.pick(q) : [...L].sort((a, b) => this.kapan.get(a)! - this.kapan.get(b)!)[0]; this.kapan.set(s, this.jam); return s }
  private dekat(a: XZ) { return Math.abs(a.x - this.P.x) < 24 && Math.abs(a.z - this.P.z) < 24 }
  update(dt: number, P: XZ) {
    this.P.x = P.x; this.P.z = P.z; this.t += dt; this.jam += dt; const L = this.antre; if (!L.length) return; for (let i = L.length; i-- > 0;) if ((L[i].t += dt) > L[i].basi) { L.splice(i, 1); this.catat.batal++ }
    const i = L.findIndex(q => this.giliranku(q.a, q.dari)); if (i >= 0) { const [q] = L.splice(i, 1); this.catat.nunggu++; this.ucap(q.a, q.s, q.dari) }
  }
  /** The last line has been read, or it was his own a moment ago. */
  private giliranku(a: Actor, dari: string) { return this.t > (this.p === a.p && this.dari === dari ? .9 : this.lama) }
  /** May this person say something in passing? Not into the middle of a line of ours. */
  boleh(a: Actor, s = '') { if (s && this.dekat(a) && !this.segar(s, 25)) return false; return this.t > this.lama || !this.dari || this.p === a.p || !this.dekat(a) }
  /** Is it quiet enough for small talk? */
  get sepi() { return this.t > this.lama + 1 && !this.antre.length }
  /** `basi`: seconds after which it makes no sense any more; 0 is small talk, which is only said when it is quiet. True: said, or it will be. */
  kata(a: Actor, s: string, dari: string, basi = 3): boolean {
    if (!this.dekat(a)) { this.ucap(a, s, dari); return true } if (!basi) { if (!this.sepi) return false; this.catat.langsung++; this.ucap(a, s, dari); return true }
    const i = this.antre.findIndex(q => q.a.p === a.p && q.dari === dari); if (i >= 0) this.antre.splice(i, 1); if (this.giliranku(a, dari)) { this.catat.langsung++; this.ucap(a, s, dari); return true }
    this.antre.push({ a, s, dari, t: 0, basi }); return true
  }
  private ucap(a: Actor, s: string, dari: string) { this.bus.emit({ t: 'shout', who: a, text: s, santai: true }); if (this.p === a.p) this.dari = dari }
  /** Whoever was still waiting to say something has left. */
  bersih() { this.antre.length = 0; this.t = 99 }
}
const satu = new WeakMap<Bus, Giliran>()
/** The same one for everybody who asks with the same bus. */
export const giliran = (b: Bus) => { let g = satu.get(b); if (!g) satu.set(b, (g = new Giliran(b))); return g }

/** What the people here want to know about the cat and the rain, and the other way round. main.ts calls it once. */
export function sambung(o: Orang, b: Benda) {
  o.parkir.kucing = r => b.kucing.di(r); b.kucing.dipakai = r => o.parkir.diJok(r); o.p.topi = (a, mau, kini) => b.hujan.topi(a, mau, kini)
}
