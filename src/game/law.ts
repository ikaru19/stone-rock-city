import type { Trouble } from './combat'
import type { Bus, Ride } from './types'

/* ------------------------------------------------------------------ *
 *  LAW: the one place that says what a deed counts for. Whoever does  *
 *  something (combat, smash, gunfire, petasan) only tells it here.    *
 *    somebody is hit, shot, or burnt by a firecracker                 *
 *                 an attack: `hit`, and `trouble` for the uniforms    *
 *    a firecracker that touched nobody: nothing, whoever saw it       *
 *    a vehicle is damaged: told off first, then level 1, never more   *
 *    a theft: whoever sees it, see heat.ts and police.ts. Vehicles of *
 *                 the Reksa and green lorries: level 2, seen or not   *
 * ------------------------------------------------------------------ */
export type Bench = {
  bus: Bus; heat: { report(n: 1 | 2 | 3 | 4, x: number, z: number): void }
  pol: { trouble(kind: Trouble, x: number, z: number, loud: number): void; nuisance(x: number, z: number): boolean }
}
/** Not to be taken, not even when nobody looks. The patrols of police.ts are known by their name only. */
const THEIRS = (r?: Ride) => !!r && (/^(reksa|truk-hijau)/.test(r.dinas ?? '') || /^(Mobil|Motor) Reksa$/.test(r.name))
export class Law {
  constructor(private b: Bench) { b.bus.on(e => { if (e.t === 'crime' && e.what === 'steal' && THEIRS(e.ride)) b.heat.report(2, e.x, e.z) }) }
  /** A brawl, a drawn blade, a shot: for whoever wears a uniform and hears it. */
  trouble(kind: Trouble, x: number, z: number, loud: number) { this.b.pol.trouble(kind, x, z, loud) }
  /** Somebody on or in a vehicle was hit on purpose. */
  hit(at: { x: number; z: number }, ride?: Ride) { this.b.bus.emit({ t: 'crime', what: 'hit', x: at.x, z: at.z, ride }) }
  /** Something of this vehicle gave way. What you do to your own car is nobody's business. True when an officer saw it. */
  broke(r: Ride, x: number, z: number) { return r.owner === 'someone' && this.b.pol.nuisance(x, z) }
}
