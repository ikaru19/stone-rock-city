import { CAST } from '../cast'
import type { CastLook } from '../cast'
import type { Look } from '../people'
import type { Actor, Bus, People } from './types'

/* ------------------------------------------------------------------ *
 *  OWN WORDS. Some types bring their own lines (`says` in src/cast).  *
 *  Heat, fights and shops ask here first; whoever has none, or has    *
 *  just used them up, speaks like the rest of the town.               *
 * ------------------------------------------------------------------ */
const said: string[] = []
/** They never borrow the words of the street: rather the same quiet line twice. */
const TENANG = new Set<string>(['pastur', 'biksu', 'tentara'])
/** One moment, several names: which of their own lists fits it, the best one first. */
const LIKE: Record<string, readonly string[]> = { hit: ['hit', 'tabrak'], plead: ['plead', 'blow'], todong: ['todong', 'plead', 'blow'], grateful: ['grateful', 'thanks'] }
/** A line of this type for this moment that was not heard lately, or null. `often` = how likely the own words are. */
export function ucap(look: Look, saat: string | undefined, often = .75): string | null {
  const k = 'kind' in look ? (look as CastLook).kind : '', W = k && CAST[k]?.says; if (!W || !saat) return null; const calm = TENANG.has(k), /* nobody jokes about a blade in front of them */ own = calm || saat === 'todong', at = (LIKE[saat] ?? [saat]).find(s => W[s]), L = at ? W[at] : calm ? W.freeze : undefined; if (!L || (!own && Math.random() > often)) return null
  let left = L.filter(s => !said.includes(s)); if (!left.length) { if (!own) return null; left = [...L] } const s = left[Math.floor(Math.random() * left.length)]; said.push(s); if (said.length > 9) said.shift(); return s
}
const { sin, cos, hypot } = Math
/** On foot: the neighbours say hello, whoever you stop in front of has something to say, and whoever is run into says something about that. Said, not shouted: nobody turns round for it. */
export class Sapaan {
  private quiet = 9; private bump = 0; private look = 0; private stood = 0; private met = new WeakMap<Look, number>(); private t = 0
  constructor(private people: People, private bus: Bus, private night: () => number) { /* whoever has just had their say need not greet as well */ bus.on(e => { if (e.t === 'shout') this.met.set(e.who.p.look, this.t) }) }
  update(dt: number, me: { x: number; z: number; speed: number; heading: number }) {
    this.t += dt; this.quiet -= dt; this.bump -= dt; if ((this.look -= dt) > 0) return; this.look = .16; const v = me.speed, still = v < .5
    let hit: Actor | null = null, pass: Actor | null = null, ask: Actor | null = null, a0 = v > 1.9 ? .88 : .72, b0 = 3, c0 = 1.8; for (const a of this.people.near(me.x, me.z, 3, true)) {
      const l = a.p.look, dx = a.x - me.x, dz = a.z - me.z, d = hypot(dx, dz); if (l.kid || a.by !== null || !('kind' in l) || !CAST[(l as CastLook).kind].says || ((a.p as { lids?: number }).lids ?? 0) > .5) continue; const at = (sin(me.heading) * dx + cos(me.heading) * dz) / (d || 1), last = this.t - (this.met.get(l) ?? -999)
      if (v > .8 && this.bump <= 0 && d < a0 && at > .35 && !a.p.sit) { a0 = d; hit = a } if (still && d < c0 && at > .55 && last > 24) { c0 = d; ask = a }
      if (v <= 1.9 && this.quiet <= 0 && d < b0 && last > 90 && !a.p.sit && -(sin(a.p.heading) * dx + cos(a.p.heading) * dz) > d * .2) { b0 = d; pass = a } }
    // half a glance is not a visit: only whoever stays gets an answer
    if (!still || !ask) this.stood = 0; else if ((this.stood += .16) < .9) ask = null; const who = hit ?? (still ? ask : null) ?? pass; if (!who) return
    const text = ucap(who.p.look, hit ? 'tabrak' : 'hai', 1); this.met.set(who.p.look, this.t); if (hit) this.bump = 7; else { this.stood = 0; this.quiet = 16 + Math.random() * 16 + this.night() * 8 } if (text) this.bus.emit({ t: 'shout', who, text, soft: true })
  }
}
