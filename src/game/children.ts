import { careful } from './crash'
import type { Rides } from './rides'
import type { Actor, Ride } from './types'

/** CHILDREN. Nothing on wheels ever touches one: whoever drives slows down early, and as a last resort a move that would bring a vehicle within arm's length is not made at all. */
export const ARM = .35
/** Metres between the body of a vehicle standing at (x, z) with heading a and the nearest child; 9 when nobody is near. */
export function gapTo(kids: readonly Actor[], x: number, z: number, a: number, hw: number, hl: number) {
  let g = 9; const s = Math.sin(a), c = Math.cos(a); for (const k of kids) { const X = k.x - x, Z = k.z - z; if (X * X + Z * Z < 40) g = Math.min(g, Math.hypot(Math.max(0, Math.abs(X * c - Z * s) - hw), Math.max(0, Math.abs(X * s + Z * c) - hl))) } return g
}
export const sizeOf = (r: Ride): [number, number] => r.car ? [r.car.m.spec.W / 2, r.car.m.spec.L / 2] : [.36, .95]
/** Everything that Rides drives: the player, the police, and what rolls or slides on by itself. `kids` is asked every time, so give the list that is kept up to date. crash.ts sets the same two hooks itself once it is joined, and then this is no longer needed. */
export function protect(rides: Rides, kids: () => readonly Actor[]) {
  const o = { f: 0, s: 0, brake: false }, care = { max: 99, side: 0 }
  rides.guide = (r, i) => {
    const K = kids(); if (!K.length) return i; const [hw, hl] = sizeOf(r), sn = Math.sin(r.heading) * r.speed, cs = Math.cos(r.heading) * r.speed; careful(r.x, r.z, sn, cs, hw, hl, K, care); if (care.max > 90 && !care.side) return i
    o.f = r.speed > care.max ? -1 : i.f; o.brake = i.brake; o.s = Math.max(-1, Math.min(1, i.s + care.side)); const over = Math.abs(r.speed) - care.max - .4; if (over > 0) { const k = -Math.sign(r.speed) * over; rides.jolt(r, Math.sin(r.heading) * k, Math.cos(r.heading) * k) } return o
  }
  rides.spare = (r, x, z, a) => { const K = kids(); if (!K.length) return false; const [hw, hl] = sizeOf(r), g = gapTo(K, r.x, r.z, r.heading, hw, hl); return g < ARM && g < gapTo(K, x, z, a, hw, hl) - 1e-4 }
}
