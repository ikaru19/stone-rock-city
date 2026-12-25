import { lerp } from './util'
import { BANGS, type Bang } from './game/crash'
import { NOISES, type Noise } from './game/props'
import { FightSound } from './game/fightsound'
import { SUARA } from './kendaraan/suara'
import { KLAKSON } from './kendaraan/berat'
import type { Suara } from './kendaraan/jenis'
/** How much of each part of town you can hear, 0..1. */
export type Area = { square: number; food: number; kampung: number; orchard: number; field: number; traffic: number }
type Now = { night: number; rain: number; speed: number; car: boolean; /** which engine, see kendaraan/suara.ts */ mesin?: Suara; /** tyres sliding, 0 to 1 */ skid?: number; throttle: number; area: Area }
/** All sounds are synthesised live, so there are no audio files. */
export class Sound {
  c?: AudioContext; private box?: AudioContext; private g: Record<string, GainNode> = {}; private eng?: OscillatorNode[]; private ef?: BiquadFilterNode; /** the shaking of an engine: how fast, how deep */ private shake?: [OscillatorNode, GainNode]; /** belt and gears of a motorbike */ private whine?: [OscillatorNode, GainNode]; private mesin?: Suara; private out!: GainNode; private noise!: AudioBuffer; private t = 0; private due: Record<string, number> = {}; private rest = 0; private made = false; muted = false
  /** 0 to 1, from the settings. */ volume = 1
  /** blows, weapons and bodies: combat.onNoise */ readonly fight: FightSound = new FightSound(() => ({ c: this.c, out: this.out, noise: this.noise }))
  /** Pause: everything fades out and then the sound stands still too. Afterwards `update` fades it in again. */
  hush(on: boolean) { const c = this.c; clearTimeout(this.rest); if (!c) return; if (on) { this.out.gain.cancelScheduledValues(c.currentTime); this.out.gain.setTargetAtTime(0, c.currentTime, .09); this.rest = window.setTimeout(() => void c.suspend(), 500) } else void c.resume() }
  start() { if (!this.made) this.prepare(); this.c = this.box; void this.c!.resume() }
  /** Builds everything while the town is loading: opening the sound device stops the game for a quarter of a second. Until `start` nobody hears or plays anything (`c` stays empty). */
  prepare() {
    if (this.made) return; this.made = true; const c = (this.box = new AudioContext()), out = (this.out = c.createGain()); out.gain.value = 0; const soft = c.createDynamicsCompressor(); out.connect(soft).connect(c.destination); const buf = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const bed = (n: string, type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random() * 2); this.g[n] = g }
    bed('wind', 'lowpass', 320, .4); bed('rain', 'highpass', 1500, .3); bed('town', 'bandpass', 180, .7); bed('crowdLow', 'bandpass', 430, 1.6); bed('crowdHigh', 'bandpass', 1150, 2.2); bed('sizzle', 'highpass', 4200, .4); bed('leaves', 'bandpass', 2600, .5); bed('skid', 'bandpass', 1180, 7); bed('scrub', 'bandpass', 620, 1.2)
    const g = (this.g.eng = c.createGain()); g.gain.value = 0; const f = (this.ef = c.createBiquadFilter()); f.type = 'lowpass'; const beat = c.createGain(), lfo = c.createOscillator(), deep = c.createGain(); deep.gain.value = 0; lfo.connect(deep).connect(beat.gain); lfo.start(); this.shake = [lfo, deep]; f.connect(beat).connect(g).connect(out); this.eng = [1, .5, 1.51].map((m, i) => { const o = c.createOscillator(); o.type = i === 2 ? 'square' : 'sawtooth'; o.frequency.value = 40 * m; o.connect(f); o.start(); return o }); const w = c.createOscillator(), wg = c.createGain(); w.type = 'triangle'; wg.gain.value = 0; w.connect(wg).connect(g); w.start(); this.whine = [w, wg]
  }
  /** One gliding note. `form` > 0 sends it through a voice-like filter. */
  private tone(f0: number, f1: number, len: number, v: number, type: OscillatorType = 'sine', when = 0, form = 0, pan = Math.random() * 1.6 - .8) {
    const c = this.c!, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .2); g.gain.linearRampToValueAtTime(0, t + len)
    if (form) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = form; b.Q.value = 3; o.connect(b).connect(g) } else o.connect(g); g.connect(p).connect(this.out); o.start(t); o.stop(t + len + .02)
  }
  /** Short burst of filtered noise. */
  private puff(f: number, q: number, len: number, v: number, type: BiquadFilterType = 'bandpass', when = 0) { const c = this.c!, t = c.currentTime + when, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random() * 2.5, len + .05) }
  /** Now and then: `every` seconds on average, only when `on` is loud enough. */
  private chance(n: string, every: number, on: number, f: (k: number) => void) { if (on < .08) return; if (this.due[n] === undefined) this.due[n] = this.t + Math.random() * every; if (this.t >= this.due[n]) { this.due[n] = this.t + every * (.5 + Math.random()); f(on) } }

  update(dt: number, s: Now) {
    this.t += dt; if (!this.c) return; const t = this.c.currentTime, A = s.area, day = 1 - s.night, dry = 1 - s.rain, set = (n: string, v: number) => this.g[n].gain.setTargetAtTime(v, t, .35), wave = .5 + .5 * Math.sin(this.t * .7) * Math.sin(this.t * .23 + 1), talk = Math.max(A.square, A.food * .9) * lerp(1, .8, s.night) * (1 - s.rain * .7)
    this.out.gain.setTargetAtTime(this.muted ? 0 : 1.7 * this.volume, t, .1); set('wind', .035 + s.rain * .06 + Math.max(A.orchard, A.field) * .05 * (.4 + wave)); set('rain', s.rain * .11); set('town', lerp(.012, lerp(.085, .04, s.night), A.traffic)); set('leaves', A.orchard * .012 * wave); set('crowdLow', .003 + talk * .038 * (.7 + .5 * wave)); set('crowdHigh', talk * .012 * (.5 + wave)); set('sizzle', A.food * .006 * dry); const M = SUARA[s.mesin ?? 'bensin']; set('eng', s.car ? M.keras[0] + s.throttle * M.keras[1] : 0)
    { const k = s.car ? s.skid ?? 0 : 0; this.g.skid.gain.setTargetAtTime(k * k * .2 * lerp(1, .2, s.rain), t, .035); this.g.scrub.gain.setTargetAtTime(k * .07, t, .05) } // tyres: a squeal on dry road, only a rush on wet
    if (s.car) { const f = M.f(s.throttle, Math.abs(s.speed)); this.eng!.forEach((o, i) => o.frequency.setTargetAtTime(f * M.nada[i], t, .06)); this.ef!.frequency.setTargetAtTime(M.terang[0] + f * M.terang[1] + s.throttle * M.terang[2], t, .08); const [e, d] = this.shake!, [w, wg] = this.whine!, S = M.siul, v = Math.abs(s.speed); if (M.getar) e.frequency.setTargetAtTime(M.letup ? f * M.letup : M.getar[0] * (1 + f / 90), t, .1); d.gain.setTargetAtTime(M.getar?.[1] ?? 0, t, .1)
      if (S) w.frequency.setTargetAtTime(S[0] + v * S[1] + s.throttle * S[2], t, .1); wg.gain.setTargetAtTime(S ? S[3] * (.3 + .7 * Math.min(1, v / 6)) : 0, t, .12); if (this.mesin !== (s.mesin ?? 'bensin')) { this.mesin = s.mesin ?? 'bensin'; this.eng!.forEach((o, i) => (o.type = M.rupa?.[i] ?? (i === 2 ? 'square' : 'sawtooth'))); e.type = M.pukul ?? 'sine'; this.ef!.Q.setTargetAtTime(M.dering ?? 1, t, .1) } }
    const R = Math.random
    // square and food street: scraps of talk, children, a food cart tapping its bowl
    this.chance('talk', .9, talk, k => { const f = 120 + R() * 130, form = 500 + R() * 900, pan = R() * 1.6 - .8; for (let i = 0, n = 2 + (R() * 4 | 0); i < n; i++) this.tone(f * (.9 + R() * .3), f * (.8 + R() * .3), .07 + R() * .08, .02 * k, 'sawtooth', i * .13, form * (.8 + R() * .5), pan) })
    this.chance('child', 7, A.square * day * dry, k => { const f = 520 + R() * 260, pan = R() * 1.6 - .8; for (let i = 0; i < 3 + R() * 3; i++) this.tone(f * (1 + R() * .4), f * .9, .1, .009 * k, 'triangle', i * .15, 1700, pan) })
    this.chance('bowl', 9, Math.max(A.food, A.square * .5) * dry, k => { const pan = R() * 1.4 - .7; for (let i = 0; i < 4; i++) this.tone(2480, 2400, .09, .012 * k, 'sine', i * .17 + (i > 2 ? .1 : 0), 0, pan) })
    // kampung: hens scratching about, a rooster now and then, someone sweeping
    this.chance('hen', 2.6, A.kampung * day * dry, k => { const f = 380 + R() * 120, pan = R() * 1.6 - .8, n = 2 + (R() * 4 | 0); for (let i = 0; i < n; i++) this.tone(f, f * 1.12, .05, .022 * k, 'sawtooth', i * (.14 + R() * .06), 1150, pan); if (R() < .3) this.tone(f * 1.1, f * 1.9, .24, .024 * k, 'sawtooth', n * .17, 1350, pan) })
    this.chance('rooster', s.night > .3 && s.night < .9 ? 9 : 26, Math.max(A.kampung, A.orchard * .5) * dry, k => { const f = 560 + R() * 90, pan = R() * 1.6 - .8, v = .016 * k; this.tone(f * .8, f, .16, v, 'sawtooth', 0, 1500, pan); this.tone(f, f * 1.15, .13, v, 'sawtooth', .2, 1700, pan); this.tone(f * 1.2, f * 1.5, .3, v * 1.2, 'sawtooth', .36, 1900, pan); this.tone(f * 1.45, f * .85, .62, v, 'sawtooth', .64, 1600, pan) })
    this.chance('broom', 11, A.kampung * day * dry, k => { for (let i = 0; i < 5; i++) this.puff(3000, .8, .2, .012 * k, 'bandpass', i * .5) })
    // orchard and fields: several kinds of birds, frogs after dark
    this.chance('bird', lerp(3.2, 1.1, A.orchard), (.25 + A.orchard * .75) * day * dry, k => { const kind = R() * 3 | 0, f = 2200 + R() * 1900, pan = R() * 1.8 - .9, v = .015 * (.5 + k * .6); if (kind === 0) for (let i = 0; i < 3 + R() * 4; i++) this.tone(f * (1 + R() * .2), f * .8, .09, v, 'sine', i * .13, 0, pan); else if (kind === 1) { this.tone(f * .7, f * .95, .28, v, 'sine', 0, 0, pan); this.tone(f * .95, f * .62, .34, v, 'sine', .34, 0, pan) } else for (let i = 0; i < 9; i++) this.tone(f * 1.2, f * 1.05, .035, v * .8, 'triangle', i * .055, 0, pan) })
    this.chance('dove', 12, Math.max(A.orchard, A.kampung * .5) * day * dry, k => { const pan = R() * 1.6 - .8; for (const [w, l] of [[0, .16], [.24, .4], [.74, .22]]) this.tone(520, 470, l, .014 * k, 'sine', w, 0, pan) })
    this.chance('cricket', .8, s.night * dry * (.35 + Math.max(A.orchard, A.field, A.kampung * .6) * .65), k => { const f = 4100 + R() * 500, pan = R() * 1.8 - .9; for (let i = 0; i < 6; i++) this.tone(f, f * .99, .035, .012 * k, 'sine', i * .055, 0, pan) })
    this.chance('frog', 1.6, Math.max(A.field, A.orchard * .35) * Math.max(s.night, s.rain * .7), k => { const f = 150 + R() * 90, pan = R() * 1.8 - .9; for (let i = 0; i < 2 + R() * 4; i++) this.tone(f, f * .8, .11, .024 * k, 'square', i * .2, 620, pan) })
    // a scooter somewhere down the road
    this.chance('scoot', 6, A.traffic * dry, k => { const f = 90 + R() * 60, L = 1.6 + R(); this.tone(f, f * 1.5, L, .012 * k, 'sawtooth', 0, 380) })
  }
  /** A foot on the ground. `hard`: below 0 = shuffle, 0 = normal step, above 0 = landing. */
  step(hard: number, on: 'hard' | 'soft') { if (!this.c) return; const v = hard < 0 ? .03 : hard > 0 ? .1 : .055; if (on === 'soft') { this.puff(700, .7, .11, v * .9); this.puff(2600, .5, .07, v * .35) } else { this.puff(1500 + Math.random() * 500, 1.1, .035, v); this.tone(150 + Math.random() * 30, 60, .06, v, 'triangle', 0, 0, 0) } }
  /** A foot in shallow water. */
  splash(k = 1) { if (!this.c) return; this.puff(900 + Math.random() * 500, .8, .16, .1 * k); this.puff(3200, .6, .1, .05 * k); this.tone(420 + Math.random() * 260, 900, .07, .02 * k, 'sine', .05) }
  thud(k: number) { if (!this.c) return; this.tone(110, 38, .16, .13 * k, 'triangle', 0, 0, 0); this.puff(420, .7, .13, .11 * k); if (k > .95) this.puff(1300, .8, .2, .07) }
  private knockT = 0; private knockN = 0
  /** Loose things, vehicles and bodies: short and dry, k from 0 to 1. At most seven in a tenth of a second, so a falling stack is one noise and not forty. */
  knock(n: Bang, k: number) {
    if (!this.c || k < .02) return; const t = this.c.currentTime; if (t - this.knockT > .1) { this.knockT = t; this.knockN = 0 } if (++this.knockN > 7) return
    const r = .92 + Math.random() * .16, own = n in BANGS ? BANGS[n as keyof typeof BANGS] : null, q = own ? own.tone : NOISES[n as Noise].tone; for (const p of own ? own.puff : [NOISES[n as Noise].puff]) this.puff(p[0] * r, p[1], p[2] * (own ? .8 + k * .9 : 1), p[3] * k); this.tone(q[0] * r, q[1] * r, q[2], q[3] * k, q[4])
  }
  /** Metal along a wall or a car, k from 0 to 1. Call it every frame while it lasts. */
  scrape(k: number) { if (!this.c || k < .05) return; const t = this.c.currentTime; if (t - this.rubT < .07) return; this.rubT = t; this.puff(1500 + Math.random() * 900 + k * 900, 1.6, .13, .05 + .09 * k) }
  private rubT = 0
  door() { if (this.c) { this.tone(120, 45, .14, .25, 'triangle'); this.tone(900, 300, .04, .04, 'square') } }
  /** Hazard lights of a car close by, k from 0 to 1. */
  tick(k: number) { if (this.c && k > .03) { this.tone(1900, 1500, .018, .045 * k, 'square'); this.tone(1200, 1000, .016, .03 * k, 'square', .34) } }
  /** `k`: how loud, for somebody else's further away. */
  horn(k = 1, j: keyof typeof KLAKSON = 'biasa') { if (this.c && k > .03) for (const [a, b, len, v, at] of KLAKSON[j]) this.tone(a, b, len, v * k, 'square', at) }
  /** For sounds that are made elsewhere, see kendaraan/berat.ts. */ nada(f0: number, f1: number, len: number, v: number, type?: OscillatorType, when = 0) { this.tone(f0, f1, len, v, type, when) } desis(f: number, q: number, len: number, v: number, when = 0) { this.puff(f, q, len, v, 'bandpass', when) }
}
