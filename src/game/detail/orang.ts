import { part, rec, type Part } from '../save'
import type { Actor, Now } from '../types'
import { Jajan } from './jajan'
import { JuruParkir, cekParkir, type BukuParkir } from './juru-parkir'
import { Panggung, type Tuan } from './panggung'
import { Sandal } from './sandal'
import { Tetangga, cekGang, type BukuGang } from './tetangga'
import { UangJatuh } from './uang-jatuh'
import { Warung, cekWarung, type BukuWarung } from './warung'
export { KAMI } from './panggung'
/* ------------------------------------------------------------------ *
 *  PEOPLE WHO REMEMBER YOU: the small scenes of this folder, together. *
 *  Host, each frame: update(dt, now) after penadah.update, gesture(dt) *
 *  after folk.draw. Everybody they borrow has by = 'orang'.            *
 * ------------------------------------------------------------------ */
type Simpanan = { parkir: BukuParkir; warung: BukuWarung; gang: BukuGang }

export class Orang {
  readonly p: Panggung; readonly parkir: JuruParkir; readonly uang: UangJatuh; readonly jajan: Jajan; readonly sandal: Sandal; readonly warung: Warung; readonly tetangga: Tetangga
  /** mean and worst cost, ms, for tests */ readonly biaya = { n: 0, rata: 0, puncak: 0 }; private ms = 0
  constructor(h: Tuan) { this.p = new Panggung(h); this.parkir = new JuruParkir(this.p); this.uang = new UangJatuh(this.p); this.jajan = new Jajan(this.p); this.sandal = new Sandal(this.p); this.warung = new Warung(this.p); this.tetangga = new Tetangga(this.p); h.bus.on(e => { if (e.t === 'crime') this.tetangga.ribut(e.x, e.z) }) }
  update(dt: number, now: Now) { const t = performance.now(); this.p.mulai(dt, now); if (dt > 0) { this.parkir.update(); this.uang.update(); this.jajan.update(); this.sandal.update(); this.warung.update(); this.tetangga.update() } this.ms = performance.now() - t }
  gesture(dt: number) { const t = performance.now(), b = this.biaya; this.parkir.gesture(dt); this.uang.gesture(dt); this.jajan.gesture(dt); this.sandal.gesture(dt); this.tetangga.gesture(dt); this.ms += performance.now() - t; b.n++; b.rata += (this.ms - b.rata) / Math.min(b.n, 600); b.puncak = Math.max(b.puncak, this.ms) }
  /** A fight, a fall or a shot needs somebody of ours. */
  lose(a: Actor) { if (!this.parkir.lose(a) && !this.uang.lose(a) && !this.jajan.lose(a) && !this.sandal.lose(a) && !this.tetangga.lose(a)) this.p.h.people.give(a) }
  /** What falls out of the pocket of somebody who carries your money. Undefined for everybody else. */
  dompet(a: Actor) { return this.uang.dompet(a) ?? this.uang.sisa(a) }
  /** Another place, another game: everything back in its box. */
  calm(lain = false) { this.parkir.calm(); this.uang.calm(lain); this.jajan.calm(); this.sandal.calm(); this.warung.calm(); this.tetangga.calm(); this.p.bersih() }
  /** For the saved game. */
  bagian(): Part<Simpanan> { const cek = rec<Simpanan>({ parkir: (v, bad) => cekParkir(v ?? {}, bad), warung: (v, bad) => cekWarung(v ?? {}, bad), gang: (v, bad) => cekGang(v ?? {}, bad) }); return part((v, bad) => cek(v ?? {} /* games from before have none, and that is no damage */, bad), () => ({ parkir: this.parkir.buku, warung: this.warung.buku, gang: this.tetangga.buku }), v => { this.calm(true); this.parkir.buku = v.parkir; this.warung.muat(v.warung); this.tetangga.buku = v.gang }) }
}
