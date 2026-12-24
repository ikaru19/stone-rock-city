import { clamp, lerp } from '../util'

/**
 * Timing mini game on an old market scale: press while the needle is in the green, a few times in a row. Nothing here is a real technique.
 * Host: `start()` when the player wants a locked vehicle, `update(dt, metresAway)` every frame, and leave the walking keys alone while `active`.
 */
export type QteEnd = 'ok' | 'fail' | 'cancel'
const EDGE = 76, SLACK = 2.5, MOVE = /^(Key[WASD]|Arrow\w+)$/
/** The numbers of one attempt. Window = how long the needle stays in the green. */
export const qteLevel = (hard: number, hits: number) => { const speed = lerp(118, 200, hard) * (1 + hits * .07), half = (lerp(46, 31, hard) * Math.pow(.89, hits)) / 2; return { need: 3 + Math.round(hard * 2), speed, half, window: ((half + SLACK) * 2) / speed } }
const pt = (r: number, a: number) => { const t = (a * Math.PI) / 180; return `${(120 + Math.sin(t) * r).toFixed(1)} ${(116 - Math.cos(t) * r).toFixed(1)}` }, arc = (r: number, a: number, b: number) => `M${pt(r, a)}A${r} ${r} 0 0 1 ${pt(r, b)}`
const CSS = `#qte{position:fixed;z-index:4;left:50%;bottom:clamp(116px,19vh,190px);width:min(264px,calc(100vw - 32px));margin:0;padding:12px 14px 13px;transform:translate(-50%,10px) scale(.97);opacity:0;visibility:hidden;transition:opacity .16s,transform .16s,visibility 0s .16s;background:#14604a;color:#fffaf0;border-radius:9px;box-shadow:inset 0 0 0 2px #14604a,inset 0 0 0 3.5px #f4f1e6,0 4px 16px #0007;font:600 14px/1.3 "Trebuchet MS",Verdana,sans-serif;text-align:center;user-select:none;-webkit-user-select:none;touch-action:none;cursor:pointer}
#qte.on{opacity:1;visibility:visible;transform:translate(-50%,0);transition:opacity .12s,transform .16s cubic-bezier(.2,.9,.3,1.2)}#qte.end{transition-delay:.55s,.55s,.75s}
#qte b{display:block;font-size:18px;line-height:1.15}#qte svg{display:block;width:100%;height:auto;margin:5px 0 1px}#qte p{margin:0;min-height:1.3em}
#qte .face{fill:#f7f2e2;stroke:#0f4536;stroke-width:4}#qte .rail{fill:none;stroke:#ddd3b8;stroke-width:20}#qte .rim,#qte .ok{fill:none}#qte .rim{stroke:#0f4536;stroke-width:23}#qte .ok{stroke:#43b878;stroke-width:19}#qte .tick{stroke:#3a3f3b;stroke-width:2.4;stroke-linecap:round}
#qte .pin{fill:#d8432f;stroke:#7d2015;stroke-width:1.2;stroke-linejoin:round}#qte .cap{fill:#26302c}#qte .lamp{fill:#c9bfa3;stroke:#8b8168;stroke-width:1.5}#qte .lamp.lit{fill:#ffc53d;stroke:#a8741a}#qte .slip{fill:none;stroke:#c9bfa3;stroke-width:3.4;stroke-linecap:round}#qte .slip.bad{stroke:#d8432f}
#qte.hit .face{fill:#e2f4d4}#qte.miss .face{fill:#fbd9cf}#qte.miss{animation:qte-shake .22s}@keyframes qte-shake{25%{translate:-6px 0}60%{translate:5px 0}}
#qte div{display:flex;gap:7px;justify-content:center;align-items:center;margin-top:7px;font-size:12px;font-weight:400}#qte kbd{font:inherit;font-weight:700;background:#f4f1e6;color:#14604a;border-radius:4px;padding:1px 8px 2px}#qte .tap{display:none}#qte.touch .tap{display:flex}#qte button{flex:1;min-height:46px;font:inherit;font-size:15px;font-weight:700;color:#3a2a08;background:#ffd25e;border:0;border-radius:7px}#qte button.no{flex:.55;color:#fffaf0;background:#0f4536}#qte button:focus-visible{outline:2px solid #ffd27a;outline-offset:2px}
#qte .keys span{margin-left:8px;opacity:.85}#qte.touch .keys{display:none}
@media (min-width:760px){#qte{left:calc(50% + min(22vw,300px))}}
@media (max-height:460px){#qte{bottom:12px;width:220px}}@media (prefers-reduced-motion:reduce){#qte,#qte.on{transition:none;transform:translate(-50%,0)}#qte.miss{animation:none}}`

export class Qte {
  active = false
  private el: HTMLElement | null = null; private part: Record<string, Element> = {}; private lamps: Element[] = []; private slips: Element[] = []; private done: ((e: QteEnd) => void) | null = null
  private hard = 0; private hits = 0; private bad = 0; private t = 0; private wait = 0; private swing = 0; private a = 0; private mid = 0; private half = 20; private speed = 120; private calm = false; private inside = false; private flash = 0
  /** `audio`: the game's running AudioContext, or a function that returns it (or nothing while muted). Without it the game is silent. */
  constructor(private audio: AudioContext | (() => AudioContext | null | undefined) | null = null) {}

  start(o: { hard: number; label: string }): Promise<QteEnd> {
    if (this.active) this.finish('cancel'); this.build(); this.hard = clamp(o.hard); this.hits = this.bad = 0; this.t = this.wait = this.flash = 0; this.swing = -Math.PI / 2; this.a = -EDGE; this.inside = false; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.active = true
    const n = qteLevel(this.hard, 0).need, x0 = 120 - (n - 1) * 6.5; this.part.lamps.innerHTML = Array.from({ length: n }, (_, i) => `<circle class="lamp" cx="${x0 + i * 13}" cy="75" r="4.4"/>`).join(''); this.lamps = [...this.part.lamps.children]; for (const s of this.slips) s.classList.remove('bad')
    this.part.name.textContent = o.label; this.say('Tekan pas jarumnya di hijau'); this.next(); this.draw(); this.el!.className = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 760) ? 'on touch' : 'on'; addEventListener('keydown', this.key, true); addEventListener('pointerdown', this.tap, true); addEventListener('blur', this.gone)
    return new Promise(r => (this.done = r))
  }
  /** `away`: how far the player has walked from the vehicle, in metres. */
  update(dt: number, away = 0) {
    if (!this.active) return; if (away > 2.6) { this.finish('cancel'); return } this.t += dt; this.wait -= dt; if (this.flash > 0 && (this.flash -= dt) <= 0) this.el!.classList.remove('hit', 'miss')
    this.swing += ((dt * this.speed) / EDGE) * (Math.PI / 2); this.a = EDGE * (2 / Math.PI) * Math.asin(.988 * Math.sin(this.swing)); const now = Math.abs(this.a - this.mid) <= this.half; if (now && !this.inside) this.beep(1500, 1300, .018, .012, 'square'); this.inside = now; this.draw()
  }
  /** The one and only move. The host may call it for a gamepad. */
  press() {
    if (!this.active || this.wait > 0 || this.t < .12) return; this.wait = .15; const el = this.el!, good = Math.abs(this.a - this.mid) <= this.half + SLACK; this.flash = .2; el.classList.remove('hit', 'miss')
    if (good) { this.lamps[this.hits]?.classList.add('lit'); this.hits++; el.classList.add('hit'); this.beep(520 + this.hits * 90, 760 + this.hits * 110, .07, .05, 'triangle'); if (this.hits >= this.lamps.length) { this.say('Nyala.'); this.finish('ok'); return } this.say(this.hits === this.lamps.length - 1 ? 'Satu lagi.' : 'Pas.'); this.next() }
    else { this.slips[this.bad]?.classList.add('bad'); this.bad++; void el.offsetWidth; el.classList.add('miss'); this.beep(170, 95, .13, .07, 'square'); if (this.bad >= 2) { this.say('Gagal. Berisik lagi.'); this.finish('fail'); return } this.say('Meleset. Jangan sampai dua kali.') }
  }
  cancel() { if (this.active) this.finish('cancel') }

  private next() { const q = qteLevel(this.hard, this.hits), room = EDGE - q.half - 3; this.half = q.half; this.speed = q.speed * (this.calm ? .72 : 1); let m = 0; for (let i = 0; i < 20; i++) { m = (Math.random() * 2 - 1) * room; if (Math.abs(m - this.a) > this.half + 26) break } this.mid = m; this.inside = false; this.part.ok.setAttribute('d', arc(80, m - this.half, m + this.half)); this.part.rim.setAttribute('d', arc(80, m - this.half - 1.6, m + this.half + 1.6)) }
  private draw() { this.part.pin.setAttribute('transform', `rotate(${this.a.toFixed(2)} 120 116)`) }
  private say(s: string) { this.part.line.textContent = s }
  private finish(e: QteEnd) {
    this.active = false; removeEventListener('keydown', this.key, true); removeEventListener('pointerdown', this.tap, true); removeEventListener('blur', this.gone); const el = this.el!; el.classList.toggle('end', e !== 'cancel'); el.classList.remove('on')
    if (e === 'ok') { this.beep(62, 118, .34, .09, 'sawtooth', .05); this.beep(980, 1300, .1, .035, 'triangle', .02) } else if (e === 'fail') this.beep(120, 70, .3, .07, 'sawtooth', .1); const f = this.done; this.done = null; f?.(e)
  }
  private key = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.press() } else if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.cancel() } else if (!e.repeat && this.t > .3 && MOVE.test(e.code)) this.cancel() // walking away; the host still gets the key
  }
  /** On the card, or anywhere while the mouse is captured by the camera. */
  private tap = (e: PointerEvent) => { const on = this.el!.contains(e.target as Node); if (!on && !document.pointerLockElement) return; e.preventDefault(); e.stopImmediatePropagation(); if (on && (e.target as Element).closest('.no')) this.cancel(); else this.press() }
  private gone = () => this.cancel()

  private build() {
    if (this.el) return; const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); const el = (this.el = document.createElement('section')); el.id = 'qte'; el.setAttribute('aria-label', 'Hidupkan kendaraan')
    const ticks = Array.from({ length: 13 }, (_, i) => { const a = -EDGE + (i / 12) * EDGE * 2; return `<path class="tick" d="M${pt(i % 3 ? 62 : 57, a)}L${pt(66, a)}"/>` }).join('')
    el.innerHTML = `<b></b><svg viewBox="0 0 240 134" aria-hidden="true"><path class="face" d="M14 128V116A106 106 0 0 1 226 116V128Z"/><path class="rail" d="${arc(80, -EDGE, EDGE)}"/><path class="rim"/><path class="ok"/>${ticks}<g class="lamps"></g><path class="slip" d="M183 112l9 9m0-9l-9 9"/><path class="slip" d="M200 112l9 9m0-9l-9 9"/><path class="pin" d="M115.5 121L118.7 27L121.3 27L124.5 121Z"/><circle class="cap" cx="120" cy="116" r="11"/><circle cx="120" cy="116" r="3.5" fill="#f7f2e2"/></svg><p role="status"></p><div class="keys"><kbd>Spasi</kbd> atau <kbd>E</kbd><span>Esc batal</span></div><div class="tap"><button type="button">Tekan</button><button type="button" class="no">Batal</button></div>`
    document.body.append(el); const q = (s: string) => el.querySelector(s)!; this.part = { name: q('b'), line: q('p'), ok: q('.ok'), rim: q('.rim'), pin: q('.pin'), lamps: q('.lamps') }; this.slips = [...el.querySelectorAll('.slip')]
  }
  private beep(f0: number, f1: number, len: number, v: number, type: OscillatorType, when = 0) {
    const c = typeof this.audio === 'function' ? this.audio() : this.audio; if (!c || c.state !== 'running') return; const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0006, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02)
  }
}
