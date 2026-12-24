/* ------------------------------------------------------------------ *
 *  BLOWS: what each blow feels like, one row per blow. The rules      *
 *  (combat.ts), the sounds (fightsound.ts) and the camera (Rig.bump)  *
 *  all read this table, so a blow looks, sounds and shakes as one.    *
 * ------------------------------------------------------------------ */
export type Kind = 'jab' | 'gut' | 'hook' | 'heavy' | 'kick' | 'swing' | 'poke' | 'slap'
export type Feel = {
  /** seconds both bodies stand still at the contact */ stop: number
  /** 0..1 for the camera */ cam: number
  /** how far the force leaves the straight line, towards the side the arm swings to (radians) */ aside: number
  /** the camera is knocked up (+) or down (-) */ lift: number
  /** the player's wind-up against the time in ARSENAL */ snap: number
  /** metres the weight carries the attacker on */ on: number
  /** bare hands: metres between the two when it arrives, the feet see to that (0: see TOUCH in combat.ts) */ stand: number
}
export const FEEL: Record<Kind, Feel> = {
  //        stop   cam  aside lift  snap  on  stand
  jab: { stop: .045, cam: .3, aside: .12, lift: .25, snap: .75, on: .03, stand: .94 }, // quick, stings
  gut: { stop: .065, cam: .46, aside: .1, lift: .8, snap: .84, on: .06, stand: .94 }, // from below into the belly, folds them
  hook: { stop: .1, cam: .78, aside: 1.05, lift: .1, snap: .96, on: .12, stand: .8 }, // round the side: turns the head, two steps
  heavy: { stop: .12, cam: 1, aside: .4, lift: -1, snap: .8, on: .2, stand: .96 }, // everything he has: off their feet
  kick: { stop: .09, cam: .8, aside: 0, lift: .3, snap: .84, on: .05, stand: 1.12 },
  swing: { stop: .08, cam: .7, aside: .9, lift: 0, snap: .94, on: .08, stand: 0 }, poke: { stop: .05, cam: .4, aside: 0, lift: 0, snap: .94, on: .04, stand: 0 }, slap: { stop: .03, cam: .25, aside: 1.1, lift: 0, snap: .9, on: .02, stand: 0 },
}
export const kindOf = (f: { hand: string; move: string; heavy: boolean; low: boolean }): Kind =>
  f.move === 'kick' ? 'kick' : f.move === 'stab' ? 'poke' : f.hand === 'sandal' ? 'slap' : f.hand !== 'fists' && f.hand !== 'pistol' ? 'swing' : f.heavy ? 'heavy' : f.move === 'hook' ? 'hook' : f.low ? 'gut' : 'jab'
/** Left (+1) or right (-1): where the arm carries the force. The left hand swings to the right. */
export const swayOf = (move: string) => (move === 'jab' || move === 'hook' || move === 'swingL' ? -1 : 1)
