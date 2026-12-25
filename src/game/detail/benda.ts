import { Rng } from '../../util'
import type { Actor } from '../types'
import { Asap, Bunyi, Gerak, Jalur, Mulut } from './alas'
import type { Tuan } from './alas'
import { Cuaca } from './cuaca'
import { Helm } from './helm'
import { Hujan } from './hujan'
import { Klakson } from './klakson'
import { Kotor } from './kotor'
import { Kucing } from './kucing'
import { Mesin } from './mesin'
import { Pengendara } from './pengendara'
/* ------------------------------------------------------------------ *
 *  SMALL DETAILS, team "benda": the horn, engines, the cat, dirty     *
 *  clothes, rain, riders and the pistol, the helmet. One object for   *
 *  main.ts, which only calls it at the right moments.                 *
 * ------------------------------------------------------------------ */
export class Benda {
  readonly gerak = new Gerak(); readonly jalur: Jalur; readonly mulut: Mulut; readonly asap: Asap; readonly suara: Bunyi
  readonly cuaca: Cuaca; readonly mesin: Mesin; readonly kucing: Kucing; readonly hujan: Hujan; readonly kotor: Kotor; readonly pengendara: Pengendara; readonly helm: Helm; readonly klakson: Klakson
  /** ms, smoothed: what all of it costs per step */ cost = 0; /** and each part, for tests */ readonly biaya: Record<string, number> = {}
  constructor(private T: Tuan, ditekan: () => boolean) {
    this.jalur = new Jalur(T); this.mulut = new Mulut(T.bus, new Rng(71)); this.asap = new Asap(T.scene); this.suara = new Bunyi(T.snd); this.cuaca = new Cuaca(T); this.mesin = new Mesin(T, this.asap, this.suara); this.kucing = new Kucing(T, this.jalur, this.mesin, this.suara)
    this.hujan = new Hujan(T, this.gerak, this.jalur, this.mulut, this.suara); this.kotor = new Kotor(T, this.asap, this.mulut); this.pengendara = new Pengendara(T, this.mulut); this.helm = new Helm(T, this.gerak, this.mulut); this.klakson = new Klakson(T, this.gerak, this.jalur, this.mulut, ditekan)
    T.state.on(c => { if (c.t === 'load') this.cuaca.muat() })
  }
  private ukur(n: string, f: () => void) { const t = performance.now(); f(); this.biaya[n] = (this.biaya[n] ?? 0) * .98 + (performance.now() - t) * .02 }
  /** Before people are drawn: who goes where. */
  update(dt: number) {
    const t = performance.now(), u = (n: string, f: () => void) => this.ukur(n, f); this.jalur.update(dt); u('cuaca', () => this.cuaca.update()); u('mesin', () => this.mesin.update(dt)); u('kucing', () => this.kucing.update(dt)); u('hujan', () => this.hujan.update(dt)); u('kotor', () => this.kotor.update(dt)); u('pengendara', () => this.pengendara.update(dt)); u('helm', () => this.helm.update(dt)); u('klakson', () => this.klakson.update(dt)); u('asap', () => this.asap.update(dt, 1 - this.T.sky.night)); this.lama = performance.now() - t
  }
  private lama = 0
  /** After they are drawn: poses, and what is in their hands. */
  gesture(dt: number) { const t = performance.now(); this.ukur('gerak', () => { this.klakson.gesture(dt); this.gerak.update(dt); this.pengendara.gesture(dt) }); this.ukur('gambar', () => this.hujan.draw()); this.cost = this.cost * .98 + (this.lama + performance.now() - t) * .02 }
  /** The horn key, in a vehicle. */
  tekan() { this.klakson.bunyi(); const V = this.T.driving(); if (V) this.kucing.kaget(V.x, V.z, 7) }
  /** A shot or a bang: nobody goes on with what they were doing. */
  tembak(x: number, z: number) { this.pengendara.calm(); this.kucing.kaget(x, z, 45) }
  /** Another module needs this person. */
  lose(a: Actor) { if (this.hujan.lose(a) || this.klakson.lose(a)) return; if (a.by === 'benda') this.T.people.give(a) }
  /** The player is put somewhere else, or another game begins: everybody is given back. */
  calm() { this.hujan.calm(); this.klakson.calm(); this.pengendara.calm(true); this.kucing.calm(); this.mesin.calm() }
}
