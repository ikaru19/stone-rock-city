import type { Look } from '../people'
import type { Noise } from './combat'
import type { Kind } from './blows'
import { clamp } from '../util'

/* ------------------------------------------------------------------ *
 *  FIGHT SOUNDS, made on the spot like everything in audio.ts. One    *
 *  blow is a few thin layers on top of each other: skin, the weight   *
 *  below it, cloth, and the breath of whoever took it. Every layer    *
 *  is a little different each time, so no two blows are the same.     *
 *    combat.onNoise = (n, x, z, k, how, who) =>                       *
 *      snd.fight.hear(n, x, z, k, cam.position, rig.yaw, how, look)   *
 * ------------------------------------------------------------------ */
/** What audio.ts lends us: its clock, its mixer and three seconds of noise. `c` is empty until the player has touched something. */
export type Desk = { c?: BaseAudioContext; out: AudioNode; noise: AudioBuffer }
/** skin: pitch, sharpness, seconds, loudness. low: from pitch to pitch, seconds, loudness. cloth: pitch, seconds, loudness. voice: chance, seconds, loudness, and how much of it is only air. */
type Layers = { skin: readonly [number, number, number, number][]; low: readonly [number, number, number, number]; cloth: readonly [number, number, number]; bone?: number; boom?: number; voice: readonly [number, number, number, number] }
const HIT: Record<Kind, Layers> = {
  jab: { skin: [[2700, .9, .024, .62], [1250, .8, .042, .34]], low: [185, 82, .07, .42], cloth: [620, .05, .16], voice: [.5, .1, .16, .7] },
  gut: { skin: [[760, .7, .06, .46]], low: [112, 40, .17, .95], cloth: [390, .13, .5], voice: [1, .26, .34, .82] },
  hook: { skin: [[1900, .7, .034, .85], [860, .8, .07, .52]], low: [150, 44, .17, .92], cloth: [520, .08, .28], bone: .5, voice: [.85, .16, .26, .35] },
  heavy: { skin: [[1500, .6, .045, 1], [640, .7, .1, .7]], low: [122, 31, .28, 1.3], cloth: [340, .16, .5], bone: .75, boom: .5, voice: [1, .3, .32, .3] },
  kick: { skin: [[1200, .9, .028, .4], [520, .7, .09, .62]], low: [104, 35, .2, 1.1], cloth: [330, .14, .55], voice: [1, .22, .3, .7] },
  swing: { skin: [[900, .7, .05, .5]], low: [120, 38, .18, .9], cloth: [420, .1, .4], voice: [.9, .2, .28, .35] },
  poke: { skin: [[1100, .8, .03, .3]], low: [135, 60, .1, .5], cloth: [800, .09, .4], voice: [.8, .16, .24, .5] },
  slap: { skin: [[2300, .8, .05, .95], [950, .7, .09, .5]], low: [210, 110, .05, .15], cloth: [900, .05, .1], voice: [.6, .1, .14, .5] },
}
const R = Math.random, near = (x: number, by = .09) => x * (1 - by + 2 * by * R())

export class FightSound {
  private c!: BaseAudioContext; private to!: AudioNode; private noise!: AudioBuffer; private since = 0; private n = 0
  constructor(private desk: () => Desk) {}

  /** A sound at a place in the world; eye and yaw say from where one listens. */
  hear(n: Noise, x: number, z: number, k: number, eye: { x: number; z: number }, yaw: number, how?: Kind, who?: Look) {
    const dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz), far = n === 'shot' ? 110 : 26; if (d < far * 1.1) this.play(n, k, clamp(1.15 - d / far), clamp(((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(5, d)) * .8, -.8, .8), how, who)
  }
  /** k: how hard, 0..1. far: what the distance leaves of it. pan: -1 left, 1 right. */
  play(n: Noise, k: number, far = 1, pan = 0, how?: Kind, who?: Look) {
    const D = this.desk(), c = D.c; if (!c || far <= .01) return; if (c.currentTime - this.since > .08) { this.since = c.currentTime; this.n = 0 } if (++this.n > 8) return // a brawl of twenty is a noise, not a wall
    this.c = c; this.noise = D.noise; const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = (.45 + k * .55) * far * near(.58, .07); p.pan.value = pan; g.connect(p).connect(D.out); this.to = g
    const body = n === 'punch' || n === 'slap' || n === 'thump' || n === 'clang' || n === 'crack' || n === 'tin'
    if (body && how) { if (n === 'clang' || n === 'crack') this.thing(n); this.blow(HIT[n === 'slap' ? 'slap' : how], k, who); return }
    if (n === 'swish') { const v = how === 'heavy' || how === 'swing' ? 1 : how === 'hook' || how === 'kick' ? .75 : .5; this.air(near(520), near(1500 + k * 700, .15), 1.1, near(.11 + v * .08), .2 + v * .34, 0, .5); if (who && (how === 'heavy' || how === 'hook' || how === 'kick') && R() < v) this.voice(who, .13, .13 * v, .02, .85); return } // the effort can be heard
    this.thing(n, k)
  }

  /* ---- a blow on a body ---- */
  /** Without `who` it is a thing that was hit: the same skin and weight, but nobody to groan. What the sheet of a car adds comes from smash.ts. */
  private blow(H: Layers, k: number, who?: Look) {
    const skip = R() < .3 ? 1 : 0; H.skin.forEach(([f, q, len, v], i) => this.air(near(f, .13), near(f * .72, .1), q, near(len, .2), near(v, i === skip ? .28 : .12), R() * .004))
    const [a, b, len, v] = H.low, t = near(1, .1); this.drum(a * t, b * t, near(len, .15), near(v, .1)); if (len > .1) this.drum(a * t * 1.9, b * t * 2.2, len * .35, v * .28, 0, 'triangle') // small speakers have no bottom: this is what they hear of it
    this.air(near(H.cloth[0]), near(H.cloth[0] * .6), .6, near(H.cloth[1], .2), near(H.cloth[2], .2), .002, .02, 'lowpass')
    if (H.bone) for (let i = 0, w = 0; i < 2 + (R() < .5 ? 1 : 0); i++, w += .004 + R() * .009) this.air(near(2300, .25), 1500, 4, .011, H.bone * near(.7, .3), w)
    if (H.boom) { this.air(230, 90, .5, near(.4), H.boom * .5, .012, .03, 'lowpass'); this.air(near(1250, .2), 700, .8, .1, H.boom * .12, near(.1, .2)); this.air(near(900, .2), 500, .8, .14, H.boom * .06, near(.19, .2)) } // the houses answer
    if (who && R() < H.voice[0]) this.voice(who, near(H.voice[1], .18), H.voice[2] * (.6 + k * .5), near(.045, .3), H.voice[3])
  }
  /** What is heard of a person: mostly air, and a short "uh" through the throat. */
  private voice(who: Look, len: number, v: number, when: number, air: number) {
    const f = near((who.female ? 212 : 122) / Math.max(.8, who.height) * (who.age > .75 ? .92 : 1), .1), vow = near(who.female ? 720 : 580, .16), c = this.c, t = c.currentTime + when, mix = c.createGain(); mix.gain.setValueAtTime(0, t); mix.gain.linearRampToValueAtTime(v, t + .014); mix.gain.setValueAtTime(v * .8, t + len * .35); mix.gain.exponentialRampToValueAtTime(.0004, t + len)
    for (const [m, q, g] of [[1, 5, 1], [1.95, 6, .55], [4.1, 5, .22]]) { const b = c.createBiquadFilter(), l = c.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(vow * m, t); b.frequency.linearRampToValueAtTime(vow * m * .78, t + len); b.Q.value = q; l.gain.value = g * 2.2; b.connect(l).connect(mix)
      const s = c.createBufferSource(), a = c.createGain(); s.buffer = this.noise; a.gain.value = air * 1.5; s.connect(a).connect(b); s.start(t, R() * 2.4, len + .05); const o = c.createOscillator(), h = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.18, t); o.frequency.exponentialRampToValueAtTime(f * .72, t + len); h.gain.value = 1 - air * .85; o.connect(h).connect(b); o.start(t); o.stop(t + len + .02) }
    mix.connect(this.to)
  }

  /* ---- everything else that combat.ts reports ---- */
  private thing(n: Noise, k = 1) {
    switch (n) {
      case 'punch': case 'thump': case 'tin': this.drum(near(130), 42, .15, .7); this.air(near(420), 260, .7, .1, .5); if (n === 'thump') this.air(near(1300), 800, .8, .05, .22); break // a wall, a post, a sack
      case 'slap': this.air(near(2300), 1500, .8, .05, .9); break
      case 'clang': for (const [f, len, v] of [[611, .3, .2], [1630, .42, .16], [2710, .22, .09]]) this.drum(near(f, .03), f * .985, len, v, 0, 'triangle'); this.air(near(2600), 1800, 1.4, .05, .4); break
      case 'crack': this.air(near(1500), 1000, .8, .05, .7); this.air(near(720), 500, 1, .1, .42, .02); break
      case 'snap': this.air(near(1900), 1200, .7, .06, 1); this.air(1100, 700, .8, .13, .65, .05); this.drum(210, 70, .16, .4); break
      case 'block': this.air(near(620), 380, .7, .07, .6); this.drum(near(165), 78, .09, .5); this.air(near(1500, .2), 900, .9, .02, .3); break
      case 'fall': this.drum(near(92), 32, .24, .9 * k); this.air(near(300), 160, .6, .2, .6 * k, 0, .02, 'lowpass'); this.air(near(1700, .2), 1000, .6, .15, .16, .05); this.drum(near(120), 52, .1, .32 * k, near(.13, .25)); this.air(near(2400, .2), 1500, .6, .2, .07, .16); break // the back, the grit, the heels
      case 'draw': case 'pick': this.air(near(1700), 2300, .9, .11, .14, 0, .3); break
      case 'reload': this.air(2400, 2200, 3, .04, .36); this.air(1700, 1600, 3, .05, .42, .75); this.air(2100, 2000, 3, .05, .46, 1.4); break
      case 'empty': this.air(2900, 2800, 4, .03, .4); break
      case 'shell': this.drum(3900, 3600, .06, .08); this.drum(4300, 4000, .05, .05, .11); break
      case 'chip': this.air(near(1800), 1200, .7, .1, .34); break
      case 'shot': this.air(900, 500, .4, .1, 2.8, 0, .01, 'lowpass'); this.air(3200, 2000, .5, .05, 1.7); this.drum(170, 40, .17, 1.3); this.air(420, 300, .5, .9, .55, .04, .02, 'lowpass'); this.air(260, 180, .5, 1.6, .26, .3, .1, 'lowpass') // the echo comes back from the hills
    }
  }

  /* ---- two tools ---- */
  /** A breath of noise; the filter glides from f0 to f1. rise: how much of its length it takes to get loud. */
  private air(f0: number, f1: number, q: number, len: number, v: number, when = 0, rise = .02, type: BiquadFilterType = 'bandpass') {
    const c = this.c, t = c.currentTime + when, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), up = Math.max(.0008, len * rise); s.buffer = this.noise; s.playbackRate.value = near(1, .12); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0004, t); g.gain.exponentialRampToValueAtTime(Math.max(.0005, v * 1.6), t + up); g.gain.exponentialRampToValueAtTime(.0004, t + up + len); s.connect(b).connect(g).connect(this.to); s.start(t, R() * 2.4, len * 1.3 + up + .03)
  }
  /** A skin that is struck: the pitch falls at once, the rest rings out. */
  private drum(f0: number, f1: number, len: number, v: number, when = 0, type: OscillatorType = 'sine') {
    const c = this.c, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * .55); g.gain.setValueAtTime(.0004, t); g.gain.exponentialRampToValueAtTime(Math.max(.0005, v), t + .0025); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g).connect(this.to); o.start(t); o.stop(t + len + .02)
  }
}
