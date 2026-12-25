import type * as THREE from 'three'
import type { Matter } from '../game/crash'
import type { Rides } from '../game/rides'
import type { Ride, XZ } from '../game/types'
import type { Look, Person } from '../people'
import type { Traffic } from '../traffic'
import { vmat } from '../vehicles'
import { Asap } from './asap'
import { Bonceng } from './duduk'
import { lampuMenyala } from './lampu-motor'
import { LukaMotor } from './luka-motor'
/* ------------------------------------------------------------------ *
 *  MOTORBIKES IN THE GAME: who sits behind, who smokes, what a fall   *
 *  leaves behind. One thing for main.ts to make and one line a frame. *
 * ------------------------------------------------------------------ */
type Tuan = {
  scene: THREE.Object3D; rides: Rides; matter: Matter; traffic: Traffic; h(x: number, z: number): number; collide(p: XZ, r: number): boolean
  /** back among the people on foot, frightened */ walk(look: Look, at: XZ & { a: number }): void
}
export class MotorHidup {
  readonly bonceng: Bonceng; readonly asap: Asap; readonly luka: LukaMotor
  constructor(private o: Tuan) {
    const { rides, matter, traffic, scene } = o, C = matter.crash, harm = C.onHarm, mend = C.mend.bind(C), of = (g: THREE.Object3D) => rides.all.find(r => r.g === g)
    lampuMenyala(vmat.bike); this.asap = new Asap(scene); this.bonceng = new Bonceng(traffic.berdua, {
      scene, h: o.h, collide: o.collide, falling: p => matter.falling(p as Person), fall: (p, f, g) => matter.fall(p as Person, { ...f, off: of(g) }), walk: (look, at) => o.walk(look, at),
      speed: g => { const r = of(g), m = r ? null : traffic.moverOf(g); return { v: r?.speed ?? m?.v ?? 0, a: r?.heading ?? m?.heading ?? g.rotation.y, lean: r?.lean ?? 0 } },
    })
    this.luka = new LukaMotor({ kit: r => rides.kit(r), tampil: r => rides.tampil(r), ada: r => rides.all.includes(r), damage: r => C.damage(r), pecah: (x, y, z, vx, vz) => matter.fx.bits.burst(6, x, y, z, vx, vz, ['#e9ecec', '#d98a2b', '#202225']),
      lepas: (x, y, z, vx, vz, colour, r) => { matter.props.piece('spion', { x, y, z, a: r.heading }, [vx, 1.6, vz], [4.2, -3.1, 5.3], colour, undefined, r) } })
    C.onHarm = (b, side, lx, ly, lz, dv) => { harm?.(b, side, lx, ly, lz, dv); this.luka.kena(b.r, side, dv) }; C.mend = q => { mend(q); this.luka.heal('g' in q ? q.g : q) }
    const fell = rides.onFall; rides.onFall = (r, k, how) => { fell?.(r, k, how); if (how === 'jatuh') this.luka.jatuh(r, k) }; rides.utuh = this.luka.utuh; const back = rides.regain.bind(rides); rides.regain = (r, s) => { back(r, s); if (s.lying) this.luka.jatuh(r, Math.min(1, .35 + Math.hypot(s.vx, s.vz) * .1)) }
  }
  /** After everybody has moved. */
  update(dt: number, p: XZ, night: number) {
    const { rides, traffic } = this.o; this.bonceng.update(dt); this.luka.update(p.x, p.z)
    this.asap.update(dt, p.x, p.z, night, add => { for (const m of traffic.movers) if (!m.car) add(m.jenis, m.g, m.v); for (const r of rides.all) if (!r.car && r.driver) add(r.jenis ?? 'capung', r.g, r.speed) })
  }
}
