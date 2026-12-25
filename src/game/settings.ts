import { layarSentuh } from './sentuh'
import type * as THREE from 'three'
import { Store, book, browser, list, num, one, rec, text, whole, yes } from './save'

/* ------------------------------------------------------------------ *
 *  SETTINGS. What the player may choose, kept in the browser. The     *
 *  automatic picture quality watches the real frame rate: resolution  *
 *  first, then the level, and it gives back what did not help.        *
 * ------------------------------------------------------------------ */
export const LEVELS = ['rendah', 'sedang', 'tinggi'] as const
export type Level = typeof LEVELS[number]
export type Quality = 'otomatis' | Level

/** Everything the host has to apply for one level. `dress` below does all of it except people, vehicles and `shadow.every`. */
export type Picture = {
  /** Pixels per CSS pixel. Fixed at `sharp` when the player picks the level, between `soft` and `sharp` in automatic mode. Never more than the screen has. */ sharp: number; soft: number
  /** Samples for smooth edges in the main render target. */ samples: 0 | 2 | 4
  /** Shadow map side in pixels, half the width of the lit square in metres, and drawn every n-th frame. */ shadow: { size: number; reach: number; every: number }
  /** The glow pass. The colour grade always stays: it carries the look of the town. */ bloom: boolean; /** what is out of focus melts away (engine/lens.ts) */ lens: boolean
  /** Factor on every distance at which small things and full trees give way to the simple version (standard: 98 m, 200 m, 92 m). */ detail: number
  /** Townspeople about (the first 46 belong to the square, but go elsewhere while nobody can see it; ramai.ts sends everybody where the player looks), cars and scooters in traffic. */ people: number; cars: number; scooters: number
}
export const PICTURE: Record<Level, Picture> = {
  rendah: { sharp: .85, soft: .65, samples: 0, shadow: { size: 1024, reach: 44, every: 3 }, bloom: false, lens: false, detail: .62, people: 76, cars: 21, scooters: 33 },
  sedang: { sharp: 1, soft: .75, samples: 2, shadow: { size: 2048, reach: 62, every: 2 }, bloom: true, lens: true, detail: .82, people: 98, cars: 32, scooters: 50 },
  tinggi: { sharp: 1.5, soft: .85, samples: 4, shadow: { size: 2048, reach: 62, every: 2 }, bloom: true, lens: true, detail: 1, people: 120, cars: 38, scooters: 62 },
}

export type Values = { quality: Quality; /** 0 to 10 */ volume: number; mute: boolean; /** 1 to 20, 10 is normal */ mouse: number; /** 0 to 4, 4 is full */ shake: number; /** blur of the lens: 0 off, 1 soft (standard), 2 full */ lens: number; /** the sun dazzles the camera */ glare: boolean; /** 2: saved since the soft lens is the standard. Older records were written with 2 for everybody, so their lens does not count */ v: number; /** large text */ big: boolean; /** press once instead of holding for guard and aim */ latch: boolean; /** keys that differ from the standard table */ keys: Record<string, string[]>; /** where the automatic quality ended up last time */ found: Level | '' }
const LOOK = matchMediaSafe('(prefers-reduced-motion:reduce)')
function matchMediaSafe(q: string) { return typeof matchMedia === 'function' && matchMedia(q).matches }
const SHAPE = rec<Values>({ quality: one<Quality>('otomatis', ['otomatis', ...LEVELS]), volume: whole(8, 0, 10), mute: yes(), mouse: whole(10, 1, 20), shake: whole(LOOK ? 0 : 4, 0, 4), lens: whole(1, 0, 2), glare: yes(true), v: whole(2, 2, 2), big: yes(), latch: yes(), keys: book(list(text('', 20), 3), 80), found: one<Level | ''>('', ['', ...LEVELS]) })
const KEY = 'cunramor:atur'
export type Machine = { /** devicePixelRatio */ dpr: number; cores: number; /** GB, as far as the browser tells */ memory: number; /** a phone or tablet: stays light unless the player picks a level, and more pixels because the screen is small and close */ touch?: boolean }
const machine = (): Machine => { const n = navigator as Navigator & { deviceMemory?: number }; return { dpr: devicePixelRatio || 1, cores: n.hardwareConcurrency || 8, memory: n.deviceMemory ?? 8, touch: layarSentuh() } }

export class Settings {
  now: Values; /** in force right now, also in automatic mode */ level: Level = 'tinggi'; /** pixels per CSS pixel to use right now */ ratio = 1
  private ears = new Set<(what: keyof Values | 'picture') => void>(); private sum = 0; private n = 0; private clock = 0; private wait = 0; private good = 0; private last = 0; private skip = false; private top: { fps: number; level: number; ratio: number } | null = null; private rest = 0; private up = -99; private bar = [0, 0, 0]; private patience = [120, 120, 120]; private soft = 0; private raised = -99; private hold = 40; private pause = 180
  constructor(private store: Store = browser(), private pc: Machine = machine()) {
    let v: unknown = null; try { v = JSON.parse(store.get(KEY) ?? '{}') } catch { /* damaged: start from the standard */ } if (typeof v === 'object' && v && !('v' in v)) delete (v as { lens?: number }).lens; this.now = SHAPE({ ...SHAPE({}, () => {}), ...(typeof v === 'object' && v ? v : {}) }, () => {}); this.settle(false)
  }
  get picture() { return PICTURE[this.level] }
  /** Factor for the sound, 0 to 1. Loudness is not linear for the ear. */ get volume() { return this.now.mute ? 0 : (this.now.volume / 10) ** 1.6 }
  /** Factor for mouse movement, 1 is normal. */ get mouse() { return this.now.mouse <= 10 ? this.now.mouse / 10 : 1 + (this.now.mouse - 10) * .2 }
  /** Factor for every jolt of the camera, 0 to 1. */ get shake() { return this.now.shake / 4 }
  /** Strength of the lens right now, 0 to 1. */ get lens() { return this.picture.lens ? this.now.lens / 2 : 0 }

  /** Told about every change. 'picture': apply the picture again. */
  on(f: (what: keyof Values | 'picture') => void) { this.ears.add(f); return () => this.ears.delete(f) }
  private tell(w: keyof Values | 'picture') { for (const f of this.ears) f(w) }
  set<K extends keyof Values>(k: K, v: Values[K]) { if (this.now[k] === v) return; this.now[k] = v; this.now = SHAPE(this.now, () => {}); this.save(); if (k === 'quality') this.settle(true); this.tell(k) }
  /** Back to the standard. The keys stay as they are unless you ask. */
  reset(keys = false) { const k = this.now.keys; this.now = SHAPE({}, () => {}); if (!keys) this.now.keys = k; this.save(); this.settle(true); for (const w of ['volume', 'mouse', 'shake', 'lens', 'big', 'latch', 'keys'] as const) this.tell(w) }
  private save() { return this.store.set(KEY, JSON.stringify(this.now)) }

  /* ---------------- picture ---------------- */
  private band(l: Level) { const p = PICTURE[l], k = this.pc.touch ? 1.6 : 1, hi = Math.min(this.pc.dpr, p.sharp * k); return { lo: Math.min(hi, p.soft * (this.pc.touch ? 1.25 : 1)), hi } }
  /** Starts again from the choice of the player. */
  private settle(tell: boolean) {
    const q = this.now.quality, weak = this.pc.cores <= 4 || this.pc.memory <= 4; this.level = q !== 'otomatis' ? q : this.pc.touch ? 'rendah' /* and it stays there by itself: the next level takes a hundred megabytes more, and a phone closes the page for that */ : this.now.found || (weak ? 'sedang' : 'tinggi'); const b = this.band(this.level); this.ratio = q === 'otomatis' ? Math.min(b.hi, Math.max(b.lo, 1)) : b.hi
    this.sum = this.n = this.good = this.last = 0; this.wait = 1; this.top = null; this.skip = false; if (tell) this.tell('picture')
  }
  /** Call it when the window moves to another screen. */
  screen(dpr: number) { if (dpr === this.pc.dpr) return; this.pc.dpr = dpr; const b = this.band(this.level); this.ratio = this.now.quality === 'otomatis' ? Math.min(b.hi, Math.max(b.lo, this.ratio)) : b.hi; this.tell('picture') }
  private go(level: number, ratio: number) { const l = LEVELS[level], b = this.band(l); if (l !== this.level) { this.level = l; this.now.found = l; this.save() } this.ratio = Math.round(Math.min(b.hi, Math.max(b.lo, ratio)) * 100) / 100; this.wait = 1; this.good = 0; this.tell('picture') }
  /** Every drawn frame with its real length in seconds, but not while the game stands still. */
  tick(raw: number) {
    if (this.now.quality !== 'otomatis' || raw <= 0 || raw > .25) return; this.sum += raw; this.n++; if (this.sum < 2.5) return
    const fps = this.n / this.sum, i = LEVELS.indexOf(this.level), b = this.band(this.level); this.clock += this.sum; this.sum = this.n = 0; if (this.wait > 0) { this.wait--; return } // the stretch right after a change still holds the hitch of the change
    if (fps < 52) {
      this.good = 0; if (this.clock < this.rest) return; this.top ??= { fps, level: i, ratio: this.ratio }
      if (this.last && fps < this.last * 1.03) this.skip = true // fewer pixels did not help, so do not try even fewer
      if (this.clock - this.up < 45) { if (i > 0) { this.bar[i] = this.clock + this.patience[i]; this.patience[i] = Math.min(1800, this.patience[i] * 2) } this.up = -99 } this.last = fps
      if (this.ratio > b.lo + .01 && !this.skip) { this.hold = this.clock - this.raised < 40 ? Math.min(600, this.hold * 2) : 40; this.soft = this.clock + this.hold; this.go(i, this.ratio - .15) } else if (i > 0) { this.skip = false; this.go(i - 1, this.ratio) }
      else { const t = this.top; this.rest = this.clock + this.pause; this.top = null; this.last = 0; this.skip = false; if (fps < t.fps * 1.08 && (t.level > 0 || t.ratio > this.ratio + .01)) { this.pause = Math.min(3600, this.pause * 3); this.go(t.level, t.ratio) } } // nothing helped: the picture was not the reason (saving battery, or a busy computer)
      return
    }
    this.top = null; this.last = 0; this.skip = false; if (fps < 57) { this.good = 0; return } this.good++
    if (this.ratio < b.hi - .01) { if (this.good >= 2 && this.clock > this.soft) { this.raised = this.clock; this.go(i, this.ratio + .1) } } else if (i < (this.pc.touch ? 0 : 2) && this.good >= 8 && this.clock > this.bar[i + 1]) { this.up = this.clock; this.go(i + 1, this.ratio) }
  }
}

/** The parts of the renderer that a picture level touches. */
export type Stage = {
  renderer: THREE.WebGLRenderer; composer: { renderTarget1: THREE.WebGLRenderTarget; renderTarget2: THREE.WebGLRenderTarget }; bloom: { enabled: boolean }; sun: THREE.DirectionalLight
  /** everything that has a simple version for far away */ root: THREE.Object3D; /** sets the size of the renderer, the composer and the camera again */ fit(): void
}
const base = new WeakMap<object, number>()
/** Applies a picture level: resolution, smooth edges, shadows, glow and distances. Only when something changed, never every frame. */
export function dress(s: Stage, p: Picture, ratio: number) {
  s.renderer.setPixelRatio(ratio); for (const t of [s.composer.renderTarget1, s.composer.renderTarget2]) if (t.samples !== p.samples) { t.samples = p.samples; t.dispose() } s.bloom.enabled = p.bloom
  const h = s.sun.shadow, c = h.camera; if (h.mapSize.x !== p.shadow.size) { h.mapSize.set(p.shadow.size, p.shadow.size); h.map?.depthTexture?.dispose(); h.map?.dispose(); h.map = null } if (c.right !== p.shadow.reach) { c.left = c.bottom = -p.shadow.reach; c.right = c.top = p.shadow.reach; c.updateProjectionMatrix() }
  h.normalBias = .09 * Math.max(1, (p.shadow.reach / p.shadow.size) / (62 / 2048)); s.renderer.shadowMap.needsUpdate = true // coarser shadows need more room
  s.root.traverse(o => { const l = o as THREE.LOD; if (l.isLOD) for (const v of l.levels) { let d = base.get(v); if (d === undefined) base.set(v, (d = v.distance)); v.distance = d * p.detail } }); s.fit()
}
