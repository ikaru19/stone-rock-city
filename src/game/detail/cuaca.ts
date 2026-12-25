import { Rng } from '../../util'
import type { Tuan } from './alas'
/* ------------------------------------------------------------------ *
 *  WEATHER: on some days a shower comes over the hills, mostly in     *
 *  the afternoon. The day decides, so nothing has to be saved. It     *
 *  only acts when a shower begins or ends: rain that somebody else    *
 *  has ordered stays as it is.                                        *
 * ------------------------------------------------------------------ */
/** Switch it off here and it only rains when somebody asks for it. */
export const HUJAN_SENDIRI = true
const SERING = .55, /** hours of the day, 1 h = 90 s of play */ LAMA = [1.7, 2.9] as const
/** The shower of this day, or null: from, to and how hard. */
export function jadwal(day: number) { const r = new Rng(day * 7919 + 13); r.next(); if (day < 1 || !r.chance(SERING)) return null; const h = r.chance(.75) ? r.range(12.8, 16.6) : r.range(17.5, 20.5), n = r.range(...LAMA); return { dari: h, sampai: h + n, k: r.range(.75, 1) } }
export class Cuaca {
  private was: boolean | null = null
  constructor(private T: Tuan) {}
  update() {
    if (!HUJAN_SENDIRI) return; const T = this.T, h = ((T.sky.time % 24) + 24) % 24, q = jadwal(T.state.d.day), on = !!q && h > q.dari && h < q.sampai; if (this.was === null) { this.was = on; return } if (on === this.was) return
    if (on && T.misi()) return // no shower begins in the middle of a job
    this.was = on; T.sky.rainTarget = on ? q!.k : 0
  }
  /** Another game was loaded: what the sky does now is right. */
  muat() { this.was = null }
}
