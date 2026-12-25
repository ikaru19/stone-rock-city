import { Rng } from '../../util'
import { morePoses } from '../poses'
import type { PoseName } from '../poses'
import type { Gerak, Mulut, Tuan } from './alas'
/* ------------------------------------------------------------------ *
 *  THE HELMET: ride past an officer on foot without one, and he       *
 *  points at his own head and shakes it. Once a day at most. There    *
 *  is no fine and nobody comes after you.                             *
 * ------------------------------------------------------------------ */
const { hypot, abs, sin, cos } = Math
const KATA = ['Helm, Mas. Helm.', 'Kepalanya cuma satu, Mas.', 'Rambutmu bagus, tapi ya helm.', 'Helmnya ditinggal di rumah, ya? Kepalanya enggak.']
morePoses({ helm: { in: .22, calm: .15, k: [[0, { iR: 1, xR: .135, yR: 1.63, zR: .17, fxR: -.75, fyR: .55, fzR: -.3, bxR: -.3, byR: -.6, bzR: -.7, gR: 62, pR: 34, uR: 3 }], [.3, { yR: 1.66, xR: .12 }], [.45, { yR: 1.62, xR: .145 }], [.6, { yR: 1.66, xR: .12 }], [.75, { yR: 1.62, xR: .145 }], [.95, { np: 5 }], [1.2, { ny: 21 }], [1.5, { ny: -21 }], [1.8, { ny: 19 }], [2.1, { ny: -14 }], [2.35, { ny: 0, np: 0 }], [2.5, { iR: 0, vR: 0 }], [2.7, {}]] } } as never)
export class Helm {
  private t = 0; private r = new Rng(8); private on: { p: object; t: number } | null = null; /** for tests */ stats = { kali: 0 }
  constructor(private T: Tuan, private gerak: Gerak, private mulut: Mulut) {}
  update(dt: number) {
    const T = this.T; if (this.on && (this.on.t -= dt) < 0) { this.gerak.pasang(this.on.p as never, ''); this.on = null } if ((this.t -= dt) > 0) return; this.t = .12; const V = T.driving(), D = T.state.d; if (!V || V.car || this.on || D.flags.helm === D.day || T.heat.level > 0 || T.sibuk() || abs(V.speed) < .4) return
    for (const o of T.pol.officers) { const a = o.a; if (o.lent || (o.role !== 'beat' && !o.home) || o.pose) continue; const dx = V.x - a.x, dz = V.z - a.z, d = hypot(dx, dz); if (d > 11 || d < 1.2) continue; const f = (dx * sin(a.p.heading) + dz * cos(a.p.heading)) / d; if (f < -.25 && d > 5) continue; if (T.space.ready(a.x, a.z) && !this.lihat(a, V)) continue
      D.flags.helm = D.day; o.fuss = T.pol['t'] + 3.4; this.on = { p: a.p, t: 3 }; this.gerak.pasang(a.p, 'helm' as PoseName); this.stats.kali++; if (this.r.chance(.75)) this.mulut.kata(a, KATA, 2); return }
  }
  private lihat(a: { x: number; z: number }, b: { x: number; z: number }) { const T = this.T, y = T.tanah(a.x, a.z) + 1.5, dx = b.x - a.x, dz = b.z - a.z, L = hypot(dx, dz); return T.space.ray({ x: a.x, y, z: a.z } as never, { x: dx / L, y: -.02, z: dz / L } as never, L) > L - .5 }
}
