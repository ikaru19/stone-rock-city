import type { Change, Fate, Harm, State } from './state'
import type { WeaponId } from './combat'
import { WEAPONS, weaponIcon } from './weapons'
import { GUN } from './pistol'
import { POP } from './petasan'
import { clamp } from '../util'

/* ------------------------------------------------------------------ *
 *  VITALS: the sign next to the round map. Health is a flower with    *
 *  ten petals from the flower gardens up the hill, and it loses them  *
 *  one by one. Energy is a glass of ginger tea: it empties, and when  *
 *  the cold bites there is no steam on it. Next to them whatever is   *
 *  in the hand. Money and the neighbours' mood live in hud.ts.        *
 * ------------------------------------------------------------------ */

/** What the player is doing: it decides which keys choose a weapon. */
export type Mode = 'foot' | 'fight' | 'aim' | 'ride'
/** The two keys of this display. `Keys` from keys.ts fits as soon as it knows `snack`; without it they are Q and V. */
export type Caps = { is(a: 'next' | 'snack', code: string): boolean; name(a: 'next' | 'snack'): string; /** a menu is open */ readonly off?: boolean }
const PLAIN: Caps = { is: (a, c) => c === (a === 'next' ? 'KeyQ' : 'KeyV'), name: a => (a === 'next' ? 'Q' : 'V') }
const COMPLAINT: Record<Harm, string> = { pukul: 'Memar di tempat yang tidak mau disebutkan', tembak: 'Kena tembak, katanya salah paham', tabrak: 'Ditabrak atau menabrak. Versinya ada dua', jatuh: 'Turun lewat jalur yang tidak ada tangganya', petasan: 'Petasan di tangan sendiri. Jarinya lengkap, wibawanya kurang satu' }
const ADVICE = ['Kurangi ribut, perbanyak sayur.', 'Istirahat tiga hari. Kami tahu tidak akan.', 'Kalau pusing, duduk. Kalau tidak pusing, duduk juga.', 'Jaketnya dicuci. Bukan saran medis.']
const rp = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`
const el = (cls: string, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e }

const PETAL = 'M0-6C5.6-10 7.6-18.6 0-25.6C-7.6-18.6-5.6-10 0-6z', TEN = Array.from({ length: 10 }, (_, i) => i * 36)
const FLOWER = `<svg class="vt-flower" viewBox="-27 -27 54 54"><g fill="#0b3a2c">${TEN.map(a => `<path d="${PETAL}" transform="rotate(${a})"/>`).join('')}</g><g class="p" stroke="#0f4837" stroke-width=".9">${TEN.map(() => `<path d="${PETAL}"/>`).join('')}</g><path class="drop" d="${PETAL}"/><circle r="6.6" fill="#ffd25e" stroke="#0f4837"/><g fill="#a8681c"><circle cx="-2" cy="-1.6" r="1"/><circle cx="2.2" cy="-1.2" r="1"/><circle cx="-.2" cy="2.2" r="1"/></g></svg>`
const GLASS = `<svg class="vt-glass" viewBox="0 0 42 54"><clipPath id="vt-in"><path d="M6.6 14h28.8l-3 33.4q-.2 1.6-1.8 1.6H11.4q-1.6 0-1.8-1.6z"/></clipPath><path d="M6.6 14h28.8l-3 33.4q-.2 1.6-1.8 1.6H11.4q-1.6 0-1.8-1.6z" fill="#0b3a2c"/><g clip-path="url(#vt-in)"><g class="tea"><path class="t" d="M0 2.6H42V50H0z"/><ellipse class="s" cx="21" cy="2.6" rx="21" ry="2.6"/></g></g><path d="M15.2 18l1.2 27M26.8 18l-1.2 27" stroke="#fffaf0" stroke-opacity=".34" stroke-width="1.6" stroke-linecap="round"/><path class="g" d="M5.6 13h30.8l-3.2 35.4q-.2 2-2.2 2H11q-2 0-2.2-2z" fill="none" stroke="#fffaf0" stroke-width="2" stroke-linejoin="round"/><path class="hot" d="M16 10q-3-3 0-5.5t0-4.5M26 10q-3-3 0-5.5t0-4.5" fill="none" stroke="#fffaf0" stroke-width="1.9" stroke-linecap="round"/><path class="ice" d="M21 .6v10M16.7 3.1l8.6 5M25.3 3.1l-8.6 5" stroke="#a9dcf5" stroke-width="1.9" stroke-linecap="round"/></svg>`
const PACK = `<svg viewBox="0 0 34 30"><path d="M17 2L31.5 23.5Q17 31 2.5 23.5z" fill="#c9a063" stroke="#fffaf0" stroke-width="1.6" stroke-linejoin="round"/><path d="M17 2l-4.5 24.3M17 2l5.5 24" stroke="#8d6433" stroke-width="1.2"/><path d="M8.6 15q8.4 4.6 16.8 0" fill="none" stroke="#d8432f" stroke-width="2.2"/></svg>`

const CSS = `
#vt{position:fixed;inset:0;z-index:3;pointer-events:none;font:600 calc(14px*var(--text,1))/1.3 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0}
.clean #vt>:not(.vt-dark){display:none}.cm-open #vt{visibility:hidden}body:has(.gh-paper) #vt>:not(.vt-dark){visibility:hidden}
.vt-plate{position:absolute;left:18px;bottom:18px;display:flex;align-items:center;gap:9px;height:72px;padding:0 13px 0 9px;background:#14604a;border-radius:6px;box-shadow:inset 0 0 0 2px #14604a,inset 0 0 0 3.5px var(--rim,#f4f1e6),0 2px 7px #0006;transition:box-shadow .4s}
.vt-plate svg{display:block}.vt-flower{width:56px;height:56px;overflow:visible}.vt-glass{width:42px;height:54px;overflow:visible}
.vt-flower .p{fill:#ee5a40}.vt-flower .drop{fill:#ee5a40;opacity:0}
.vt-glass .t{fill:#dc8d2c}.vt-glass .s{fill:#f7c066}.vt-glass .hot,.vt-glass .ice{opacity:0;transition:opacity .8s}.vt-glass.warm .hot{opacity:.85}.vt-glass.cold .ice{opacity:1}.vt-glass.cold .hot{opacity:0}.vt-glass.cold .g{stroke:#c4e8f8}.vt-glass.low .t{fill:#a9844f}.vt-glass.low .s{fill:#c9a878}
.vt-bag{display:none;grid-template-columns:auto auto;align-items:center;gap:0 4px;margin-left:2px}.vt-bag.on{display:grid}.vt-bag svg{width:32px;height:28px}.vt-bag b{font-size:calc(16px*var(--text,1));font-variant-numeric:tabular-nums}.vt-bag kbd{grid-column:1/3;justify-self:center}
#vt kbd{display:inline-block;min-width:1.5em;text-align:center;padding:0 .35em .06em;font:inherit;font-size:calc(14px*var(--text,1));line-height:1.2;color:#1d3a33;background:#fff6df;border-radius:4px;box-shadow:0 1.5px 0 #b9ab86}
.vt-arm{position:relative;display:flex;align-items:center;gap:8px;margin-left:3px;padding-left:13px}.vt-arm::before{content:"";position:absolute;left:0;top:4px;bottom:4px;width:1.5px;background:#f4f1e6;opacity:.45}
.vt-arm>span{position:relative;display:block;width:52px;height:52px}.vt-arm canvas{position:absolute;left:5px;top:5px;width:42px;height:42px}.vt-arm svg{position:absolute;inset:0;transform:rotate(-90deg)}.vt-arm circle{fill:none;stroke-width:3.2;stroke:#0b3a2c}.vt-arm circle+circle{stroke:var(--w,#f4f1e6);stroke-linecap:round}
.vt-arm p{margin:0;font-size:calc(22px*var(--text,1));line-height:1;font-variant-numeric:tabular-nums}.vt-arm p i{display:block;margin-top:4px;font-size:calc(14px*var(--text,1));font-style:normal;opacity:.85}.vt-arm p.none{color:#ffb59f}.vt-arm p:empty{display:none}
.vt-word{position:absolute;left:18px;bottom:98px;max-width:min(calc(330px*var(--text,1)),calc(100vw - 230px));font-size:calc(15px*var(--text,1));text-shadow:0 1px 3px #000c,0 0 8px #0007;opacity:0;transition:opacity .35s}.vt-word.on{opacity:1}#vt:has(.vt-strip.on) .vt-word{opacity:0}
.vt-strip{position:absolute;left:50%;bottom:calc(var(--bar,16px) + 58px);transform:translate(-50%,8px);display:grid;justify-items:center;gap:6px;opacity:0;transition:opacity .12s,transform .12s}.vt-strip.on{opacity:1;transform:translate(-50%,0)}
.vt-strip ol{display:flex;gap:6px;margin:0;padding:8px 10px 7px;list-style:none;background:#14604aee;border-radius:7px;box-shadow:inset 0 0 0 1.5px #14604a,inset 0 0 0 3px #f4f1e6cc,0 2px 8px #0006}.vt-strip li{display:grid;justify-items:center;gap:4px;padding:5px 6px 4px;border-radius:6px}.vt-strip li canvas{width:48px;height:48px;opacity:.82}.vt-strip li.on{background:#fff6df}.vt-strip li.on canvas{opacity:1}#vt .vt-strip li.on kbd{background:#d8432f;color:#fff8e6;box-shadow:0 1.5px 0 #8f2618}
body:has(#gt.side.on) .vt-strip{bottom:330px}.vt-strip p{margin:0;font-size:calc(16px*var(--text,1));text-shadow:0 1px 4px #000c,0 0 8px #0008}
.vt-hit{position:absolute;left:50%;top:50%;width:120px;height:30px;margin:-15px -60px;opacity:0;will-change:transform,opacity}.vt-hit svg{width:100%;height:100%;overflow:visible}
.vt-edge{position:absolute;inset:0;opacity:0;box-shadow:inset 0 0 130px 26px #6d1a10;will-change:opacity}
.vt-dark{position:absolute;inset:0;background:#0d2a22;opacity:0;visibility:hidden;display:grid;place-items:center;padding:16px;overflow:auto;transition:opacity .8s,visibility 0s .8s}.vt-dark.on{opacity:1;visibility:visible;transition:opacity 1.6s 1.3s,visibility 0s 1.3s}.vt-dark.now{transition:none}.vt-dark.sign{pointer-events:auto}
.vt-paper{position:relative;width:min(470px,100%);padding:26px 30px 24px;background:#eef4ee;color:#22312b;border-radius:3px;border-top:9px solid #1f8a78;box-shadow:0 12px 40px #0008;font-weight:400;line-height:1.4;animation:vt-in .4s both}@keyframes vt-in{from{opacity:0;transform:translateY(10px)}}
.vt-paper header{text-align:center;line-height:1.3;padding-bottom:10px;border-bottom:1.5px dashed #22312b}.vt-paper header b{display:block;font-size:calc(16px*var(--text,1))}.vt-paper h2{margin:16px 0 0;font:900 38px/1 "Arial Black","Trebuchet MS",sans-serif;letter-spacing:-.03em;color:#1f6f62}.vt-paper h2+p{margin:5px 0 14px}
.vt-paper dl{display:grid;grid-template-columns:auto 1fr;gap:7px 14px;margin:0 0 18px}.vt-paper dt{opacity:.75}.vt-paper dd{margin:0;font-weight:600}
.vt-paper button{display:block;width:100%;padding:11px 14px;font:inherit;font-weight:600;font-size:calc(15px*var(--text,1));color:#fffaf0;background:#14604a;border:0;border-radius:6px;cursor:pointer}.vt-paper button:hover{background:#a8482c}.vt-paper button:focus-visible{outline:3px solid #e2a33a;outline-offset:2px}
/* the line with keys at the bottom keeps clear of the plate, however wide that is */
@media (min-width:641px){body .gh-hint{left:calc(var(--vt-right,0px) + 14px);right:calc(var(--vt-right,0px) + 14px);transform:none;max-width:none;display:flex;justify-content:safe center;white-space:nowrap}}
@media (max-width:640px){.vt-plate{height:60px;gap:6px;padding:0 9px 0 6px}.vt-flower{width:44px;height:44px}.vt-glass{width:33px;height:43px}.vt-arm{padding-left:8px}.vt-word{max-width:calc(100vw - 170px)}.vt-paper{padding:20px 18px 18px}.vt-paper h2{font-size:30px}}
@media (prefers-reduced-motion:reduce){.vt-paper{animation:none}.vt-strip{transition:none;transform:translate(-50%,0)}}`
const HIT = '<svg viewBox="0 0 120 30"><path d="M4 27Q60-17 116 27Q60 9 4 27z" fill="#e8452e" stroke="#fff1e0" stroke-width="1.6" stroke-linejoin="round"/></svg>', RING = 2 * Math.PI * 23.4

export class Vitals {
  /** Switch off while a menu, a shop or a cutscene has the keys. */ on = true
  private root = el(''); private plate = el('vt-plate', `${FLOWER}${GLASS}<div class="vt-bag">${PACK}<b></b><kbd></kbd></div><div class="vt-arm"><span><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23.4"/><circle cx="26" cy="26" r="23.4" stroke-dasharray="${RING}"/></svg></span><p></p></div>`)
  private word = el('vt-word'); private strip = el('vt-strip', '<p></p><ol></ol>'); private edge = el('vt-edge'); private dark = el('vt-dark'); private hits: { e: HTMLElement; x: number; z: number; t: number }[] = []
  private petals: SVGElement[]; private drop: SVGElement; private tea: SVGElement; private glass: Element; private bag: HTMLElement; private ring: SVGElement; private arm: HTMLElement; private rounds: HTMLElement; private list: HTMLElement; private name: HTMLElement; private icon: HTMLCanvasElement | null = null
  private icons = new Map<WeaponId, HTMLCanvasElement>(); private calm = matchMedia('(prefers-reduced-motion:reduce)')
  private hp = -1; private hpAt = -1; private en = -1; private enAt = -1; private wearAt = -1; private inAt = -1; private spareAt = -1; private tag = ''; private hurtT = 0; private edgeAt = 0; private low = false
  private wordT = 0; private stripT = 0; private held = 0; private holding = false; private open = false; private sel = 0; private roll = 0; private rollT = 0; private mode: Mode = 'foot'; private paper: HTMLElement | null = null; private count = 41; private age = 0

  constructor(private s: State, private keys: Caps = PLAIN) {
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); this.root.id = 'vt'; this.plate.setAttribute('role', 'img'); this.word.setAttribute('role', 'status')
    const q = <T extends Element>(c: string) => this.plate.querySelector<T>(c)!; this.petals = [...this.plate.querySelectorAll<SVGElement>('.p path')]; this.drop = q('.drop'); this.tea = q('.tea'); this.glass = q('.vt-glass'); this.bag = q('.vt-bag'); this.arm = q('.vt-arm>span'); this.ring = q('.vt-arm circle+circle'); this.rounds = q('.vt-arm p'); this.list = this.strip.querySelector('ol')!; this.name = this.strip.querySelector('p')!
    for (let i = 0; i < 3; i++) { const e = el('vt-hit', HIT); this.hits.push({ e, x: 0, z: 0, t: 0 }); this.root.append(e) } this.root.append(this.edge, this.plate, this.word, this.strip, this.dark); document.body.append(this.root)
    s.on(this.hear); addEventListener('keydown', this.key, true); addEventListener('keyup', this.up, true); addEventListener('wheel', this.wheel, { capture: true, passive: true }); addEventListener('blur', () => { this.holding = false; this.shut() }); addEventListener('resize', () => requestAnimationFrame(this.fit)); new ResizeObserver(this.edgeOf).observe(this.plate); this.hand(); this.fit()
  }
  /** Sits next to the round map. Call it again when the map, the bar at the bottom or the keys change. */
  fit = () => {
    const m = document.querySelector('#mini')?.getBoundingClientRect(), b = document.querySelector<HTMLElement>('#bar'), left = m?.width ? m.right + 20 : 18, low = m?.width ? innerHeight - m.bottom : 18; this.root.style.setProperty('--bar', `${b?.offsetHeight ? b.offsetHeight + 16 : 16}px`)
    this.plate.style.left = this.word.style.left = `${left}px`; this.plate.style.bottom = `${low}px`; this.word.style.bottom = `${low + 80}px`; this.food(); this.edgeOf()
  }
  /** True while the screen is dark or the bill is open: no controls. */
  get busy() { return this.s.out || !!this.paper }
  /** One short line above the sign. A new one replaces the old one. */
  say(text: string, sec = 1.8 + text.length * .05) { this.word.textContent = text; this.word.classList.add('on'); this.wordT = sec }

  /* ================= what happened ================= */
  private hear = (c: Change) => {
    const d = this.s.d
    if (c.t === 'hurt') { this.hurtT = 1; if (c.from) { const h = this.hits.reduce((a, b) => (b.t < a.t ? b : a)); h.x = c.from.x; h.z = c.from.z; h.t = 1.1 } }
    else if (c.t === 'hand') this.hand(); else if (c.t === 'weapons') { this.hand(); if (d.weapons.length && !d.flags.tahuQ) { d.flags.tahuQ = true; const q = this.keys.name('next'); this.say(`${q} ganti senjata. Tahan ${q} buat milih.`, 5) } } else if (c.t === 'food') this.food()
    else if (c.t === 'weak' && c.on) this.say(d.food.length ? `Lemas. Masih ada bekal, tekan ${this.keys.name('snack')}.` : 'Lemas. Cari makan atau duduk dulu.', 5)
    else if (c.t === 'cold') { this.glass.classList.toggle('cold', c.on); if (c.on) this.say('Dingin. Tenaga cepat habis.', 4) }
    else if (c.t === 'strength') this.say(c.d > 0 ? 'Badan makin kuat.' : 'Kemarin kurang makan. Badan mulai kendor.', 5)
    else if (c.t === 'clothes') this.say(c.got === 'payung' ? 'Payung dibawa. Hujannya jadi urusan orang lain.' : 'Langsung dipakai.')
    else if (c.t === 'down') { this.shut(); this.holding = false; this.dark.classList.remove('now'); this.dark.classList.add('on') } else if (c.t === 'wake') this.woke(c.fate)
    else if (c.t === 'load') { this.hp = this.en = -1; this.hand(); this.food(); this.close(); this.glass.classList.remove('cold') }
  }
  private food() { const n = this.s.d.food.length; this.bag.classList.toggle('on', n > 0); this.bag.querySelector('b')!.textContent = String(n); this.bag.querySelector('kbd')!.textContent = this.keys.name('snack') }
  private pic(id: WeaponId) { let i = this.icons.get(id); if (!i) this.icons.set(id, (i = weaponIcon(id, 104))); return i }
  private hand() { const id = this.s.d.hand, i = this.pic(id); if (this.icon !== i) { this.icon?.remove(); this.arm.append((this.icon = i)) } this.wearAt = this.inAt = -1; if (this.open || this.stripT > 0) this.fill() }

  /* ================= every frame ================= */
  /** view: heading the camera looks along. */
  update(dt: number, view: number, mode: Mode = 'foot') {
    const d = this.s.d, first = this.hp < 0, k = 1 - Math.exp(-dt * 9); this.mode = mode; this.age += dt
    if (this.age > 5 && !d.flags.tahuHud) { d.flags.tahuHud = true; this.say('Bunga itu nyawa. Gelas itu tenaga.', 7) }
    this.hp = first || Math.abs(d.health - this.hp) < .3 ? d.health : this.hp + (d.health - this.hp) * k; this.en = first || Math.abs(d.energy - this.en) < .3 ? d.energy : this.en + (d.energy - this.en) * k
    if (Math.abs(this.hp - this.hpAt) > .25 || first) this.flower(first); if (Math.abs(this.en - this.enAt) > .5 || first) this.drink()
    const low = d.health < 25; if (low !== this.low) { this.low = low; this.plate.style.setProperty('--rim', low ? '#ff6a4d' : ''); if (low && !this.s.out) this.say(d.food.length ? `Luka parah. Makan bekalnya, tekan ${this.keys.name('snack')}.` : 'Luka parah. Cari makan atau duduk dulu.', 5) }
    this.hurtT = Math.max(0, this.hurtT - dt * 2); const edge = Math.round(Math.min(.8, (low ? .3 + (1 - d.health / 25) * .25 : 0) + this.hurtT * .3) * 50) / 50; if (edge !== this.edgeAt) { this.edgeAt = edge; this.edge.style.opacity = String(edge) }
    for (const h of this.hits) { if (h.t <= 0) continue; h.t -= dt; const a = view - Math.atan2(h.x - d.at.x, h.z - d.at.z); h.e.style.opacity = clamp(h.t * 1.8).toFixed(2); if (h.t > 0) h.e.style.transform = `rotate(${a.toFixed(3)}rad) translateY(-26vh)` }
    this.weapon()
    if (this.wordT > 0 && (this.wordT -= dt) <= 0) this.word.classList.remove('on'); if (this.holding && !this.open && (this.held += dt) > .22) this.reveal()
    if (this.stripT > 0 && (this.stripT -= dt) <= 0 && !this.open) this.strip.classList.remove('on'); if (this.rollT > 0) this.rollT -= dt
    if (this.open && (mode === 'ride' || !this.on)) { this.holding = false; this.shut() }
  }
  private flower(first: boolean) {
    const h = this.hp, was = this.hpAt; this.hpAt = h; for (let i = 0; i < 10; i++) { const a = clamp(h / 10 - i), p = this.petals[i]; if (!first && a === clamp(was / 10 - i)) continue; p.setAttribute('transform', `rotate(${i * 36}) scale(${(.42 + a * .58).toFixed(3)})`); p.style.display = a < .04 ? 'none' : '' } this.label()
    const i = Math.ceil(h / 10); if (!first && i < Math.ceil(was / 10) && !this.calm.matches) this.drop.animate([{ transform: `rotate(${i * 36}deg)`, opacity: 1 }, { transform: `translate(${i < 5 ? 9 : -9}px,34px) rotate(${i * 36 + 150}deg) scale(.6)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.3,0,.8,1)' })
  }
  private drink() { const e = this.en; this.enAt = e; this.tea.setAttribute('transform', `translate(0 ${(46.5 - e * .32).toFixed(1)})`); this.glass.classList.toggle('warm', e > 30); this.glass.classList.toggle('low', e < 22); this.label() }
  private label() { const t = `Nyawa ${Math.ceil(this.hp / 5) * 5}, tenaga ${Math.ceil(this.en / 5) * 5}`; if (t !== this.tag) { this.tag = t; this.plate.setAttribute('aria-label', t) } }
  private weapon() {
    const d = this.s.d, r = d.rounds, gun = d.hand === 'pistol', pop = d.hand === 'petasan'; let wear = 0; for (const w of d.weapons) if (w.id === d.hand) wear = w.wear; const left = d.hand === 'fists' ? 0 : gun ? r.in / GUN.mag : pop ? Math.min(1, d.petasan / POP.pack) : 1 - wear
    if (Math.abs(left - this.wearAt) > .004) { this.wearAt = left; this.ring.style.strokeDashoffset = String(RING * (1 - left)); this.ring.style.visibility = left > .01 ? '' : 'hidden'; this.ring.style.setProperty('--w', left < .3 ? '#ff8a6b' : '#f4f1e6'); (this.ring.parentNode as SVGElement).style.display = d.hand === 'fists' ? 'none' : '' }
    if (gun ? r.in !== this.inAt || r.spare !== this.spareAt : this.inAt !== (pop ? d.petasan : -2)) { this.inAt = gun ? r.in : pop ? d.petasan : -2; this.spareAt = r.spare; this.rounds.textContent = pop ? String(d.petasan) : ''; if (gun) { this.rounds.append(String(r.in), el('', `+${r.spare}`, 'i')) } this.rounds.classList.toggle('none', gun && !r.in) }
  }

  /* ================= choosing a weapon ================= */
  private get free() { return this.on && !this.keys.off && !this.busy && this.mode !== 'ride' && !document.querySelector('.gh-paper') }
  private key = (e: KeyboardEvent) => {
    if (!this.free || e.metaKey || e.ctrlKey || e.altKey) return; const n = /^Digit([1-9])$/.exec(e.code), stop = () => { e.stopImmediatePropagation(); e.preventDefault() }
    if (this.keys.is('next', e.code)) { stop(); if (e.repeat) return; this.holding = true; this.held = 0 } else if (this.keys.is('snack', e.code)) { stop(); if (!e.repeat) this.eat() } else if (n) { stop(); if (e.repeat) return; const i = +n[1] - 1, id = this.s.slot(i); if (!id) return; if (this.open) { this.sel = i; this.mark() } else { this.s.choose(id); this.flash() } }
    else if (this.open && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { stop(); this.step(e.code === 'ArrowLeft' ? -1 : 1) }
  }
  private up = (e: KeyboardEvent) => {
    if (!this.holding || !this.keys.is('next', e.code)) return; e.stopImmediatePropagation(); this.holding = false; if (!this.free) { this.shut(); return } if (this.open) { const id = this.s.slot(this.sel); if (id) this.s.choose(id); this.shut(); return }
    if (!this.s.d.weapons.length) { this.say('Cuma punya tangan.'); return } this.sel = this.now(); this.step(1, true)
  }
  /** One notch of a wheel or a short two-finger swipe is one weapon, however far the trackpad glides on. */
  private wheel = (e: WheelEvent) => {
    if (!this.free || !(this.open || this.mode === 'aim')) return; e.stopImmediatePropagation(); if (this.rollT > 0 && Math.abs(e.deltaY) < 30) return; this.roll = this.roll * e.deltaY < 0 ? e.deltaY : this.roll + e.deltaY * (e.deltaMode ? 30 : 1); if (Math.abs(this.roll) < 40 || this.rollT > 0) return; const s = Math.sign(this.roll); this.roll = 0; this.rollT = .16; if (!this.s.d.weapons.length) return; if (!this.open) this.sel = this.now(); this.step(s, !this.open)
  }
  private now() { return Math.max(0, this.s.d.weapons.findIndex(w => w.id === this.s.d.hand) + 1) }
  private step(k: number, take = false) { const n = this.s.d.weapons.length + 1; this.sel = (this.sel + k + n) % n; if (take) { this.s.choose(this.s.slot(this.sel)!); this.flash() } else this.mark() }
  /** Shows the strip for a moment, without holding anything. */
  private flash() { this.sel = this.now(); this.fill(); this.strip.classList.add('on'); this.stripT = 1.3 }
  private reveal() { this.open = true; this.sel = this.now(); this.fill(); this.strip.classList.add('on') }
  private shut() { this.open = false; this.stripT = 0; this.strip.classList.remove('on') }
  private fill() {
    this.list.replaceChildren(); for (let i = 0, id = this.s.slot(0); id; id = this.s.slot(++i)) { const li = el('', '', 'li'), src = this.pic(id), cv = document.createElement('canvas'); cv.width = cv.height = src.width; cv.getContext('2d')!.drawImage(src, 0, 0); const k = el('', String(i + 1), 'kbd'); li.append(cv, k); this.list.append(li) } if (!this.open) this.sel = this.now(); this.mark(); this.stand()
  }
  /** In the middle, or just right of the sign when that is long, or above it when the window is narrow. */
  /** Where the plate ends, for everything that stands next to it. */
  private edgeOf = () => document.documentElement.style.setProperty('--vt-right', `${this.plate.offsetLeft + this.plate.offsetWidth}px`)
  private stand() { const w = this.strip.offsetWidth, S = this.strip.style, x = Math.max((innerWidth - w) / 2, this.plate.offsetLeft + this.plate.offsetWidth + 12), fits = x + w + 8 <= innerWidth; S.left = fits ? `${x + w / 2}px` : ''; S.bottom = fits ? '' : `${innerHeight - this.plate.offsetTop + 46}px` }
  private mark() {
    const n = this.list.children.length; this.sel = Math.min(this.sel, n - 1); for (let i = 0; i < n; i++) this.list.children[i].classList.toggle('on', i === this.sel); const id = this.s.slot(this.sel) ?? 'fists', w = this.s.wearOf(id), r = this.s.d.rounds
    this.name.textContent = WEAPONS[id].name + (id === 'fists' ? '' : id === 'pistol' ? (r.in + r.spare ? `, ${r.in + r.spare} peluru` : ', kosong') : id === 'petasan' ? `, ${this.s.d.petasan} biji` : w > .7 ? ', hampir rusak' : w > .35 ? ', sudah sering dipakai' : '')
  }
  private eat() { const n = this.s.d.food[0], r = this.s.snack(); this.say(r === 'ok' ? `${n}. Lumayan.` : r === 'empty' ? 'Tidak ada bekal.' : r === 'full' ? 'Masih kenyang.' : 'Nanti dulu, lagi ribut.') }

  /* ================= a bad day ================= */
  private woke(f: Fate) {
    this.dark.classList.add('now', 'on'); if (f.kind === 'police') { requestAnimationFrame(() => requestAnimationFrame(() => this.close())); return }
    this.paper?.remove(); const rows = [['Keluhan', COMPLAINT[f.why]], ['Dirawat', `${Math.round(f.hours)} jam di ${f.at.nama}, sebagian besar antre`], ['Biaya', f.cost ? `${rp(f.cost)}, sudah termasuk parkir yang tidak dipakai` : 'Digratiskan. Petugasnya tidak tega'], ['Pesan dokter', ADVICE[this.count % ADVICE.length]]]
    const p = (this.paper = el('vt-paper', `<header><b>${f.at.nama}</b>Loket Pulang</header><h2 id="vt-t">Siuman</h2><p>Kuitansi nomor ${String(++this.count).padStart(3, '0')}/IGD/2026</p><dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl><button type="button">${f.cost ? 'Bayar' : 'Bilang terima kasih'}, lalu pulang</button>`, 'section')); p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-labelledby', 'vt-t')
    const t = performance.now(), key = (e: KeyboardEvent) => { if (this.paper !== p) { removeEventListener('keydown', key, true); return } e.stopImmediatePropagation(); if (!e.repeat && t + 600 < performance.now() && ['Enter', 'KeyE', 'Space'].includes(e.code)) { e.preventDefault(); end() } }, end = () => { removeEventListener('keydown', key, true); this.close() }
    addEventListener('keydown', key, true); this.dark.classList.add('sign'); this.dark.append(p); document.exitPointerLock?.(); const b = p.querySelector('button')!; b.addEventListener('click', e => { e.stopPropagation(); if (t + 600 < performance.now()) end() }); b.focus({ preventScroll: true })
  }
  private close() { this.paper?.remove(); this.paper = null; this.dark.classList.remove('now', 'on', 'sign') }
}
