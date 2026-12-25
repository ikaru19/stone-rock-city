import * as THREE from 'three'
import type { Actor, Bus, Ride } from './types'
import type { Bill } from './heat'
import { clamp } from '../util'

/** Everything written on the screen during play. Small and quiet: it only speaks up when something changes. */
const LEVEL = ['', 'Dilihatin orang', 'Dikejar warga', 'Sekampung sudah tahu', 'Polisi ikut nyari']
const FREE = ['Lolos. Jangan lewat situ dulu.', 'Sudah pada pulang. Kamu juga harusnya.', 'Lolos. Grup RT masih ramai.']
const CLOSING = ['Yang bersangkutan mengaku khilaf. Formulir khilafnya habis.', 'Saksi sebelas orang. Keterangannya dua belas.', 'Demikian surat ini dibuat dengan sebenarnya, karena printernya cuma satu.', 'Mohon tidak diulangi, terutama di jam istirahat.']
const rp = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`
const el = (cls: string, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e }

/** The sign of this town: a kentongan, the wooden slit drum that hangs at every neighbourhood post and wakes the street before any siren does. */
const DRUM = `<svg viewBox="0 0 46 52" aria-hidden="true"><path d="M23 1v8" stroke="#f4f1e6" stroke-width="2" stroke-linecap="round"/><g class="d"><path d="M15.5 12q7.5-5 15 0l1.6 31q-9.1 6.5-18.2 0z" fill="#c98f3c" stroke="#1d3a33" stroke-width="2" stroke-linejoin="round"/><path d="M18.4 13.4l-1 27.4" stroke="#e9bd6b" stroke-width="2.4" stroke-linecap="round"/><path d="M15.2 18.5h15.6M14.2 38h17.6" stroke="#8a5a24" stroke-width="1.6"/><rect x="20.9" y="21" width="4.4" height="14.6" rx="2.2" fill="#2b1a0c"/></g><g class="s"><path d="M43 15L32.4 27.6" stroke="#1d3a33" stroke-width="5.4" stroke-linecap="round"/><path d="M43 15L32.4 27.6" stroke="#f1dcae" stroke-width="3" stroke-linecap="round"/></g></svg>`

const CSS = `
#gh{position:fixed;inset:0;z-index:3;pointer-events:none;font:600 14px/1.35 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0}
.clean #gh>:not(.gh-paper){display:none}
.gh-side{position:absolute;right:18px;top:40px;display:grid;justify-items:end;gap:7px;text-align:right;text-shadow:0 1px 3px #000a}
.gh-cash{font-size:19px;line-height:1.15;font-variant-numeric:tabular-nums}.gh-cash:empty{display:none}
.gh-cash i{display:block;font-style:normal;font-size:14px;opacity:0;transition:opacity .5s}.gh-cash i.on{opacity:1}.gh-cash i.less{color:#ffb59f}.gh-cash i.more{color:#d6f0a4}
.gh-heat{display:grid;justify-items:end;gap:3px;opacity:0;transition:opacity .6s}.gh-heat.on{opacity:1}
.gh-heat svg{width:46px;height:52px;overflow:visible;filter:drop-shadow(0 1px 3px #0008)}.gh-heat .d{transform-origin:23px 9px}.gh-heat .s{transform-origin:43px 15px}
.gh-knock{display:grid;grid-template-columns:repeat(4,15px);gap:4px}.gh-knock b{height:5px;border-radius:2px;background:#10241ea8;overflow:hidden;box-shadow:0 1px 2px #0006}
.gh-knock b::after{content:"";display:block;height:100%;transform:scaleX(var(--v,0));transform-origin:0 0;background:var(--c)}
.gh-heat.hit .d{animation:gh-sway .7s ease-out}.gh-heat.hit .s{animation:gh-tap .175s ease-in-out 4 alternate}
@keyframes gh-sway{0%{transform:rotate(0)}18%{transform:rotate(9deg)}45%{transform:rotate(-6deg)}72%{transform:rotate(3deg)}}@keyframes gh-tap{to{transform:rotate(17deg)}}
.gh-word{font-size:14px;opacity:0;transition:opacity .5s}.gh-word.on{opacity:1}
.gh-note{position:absolute;left:50%;top:20px;max-width:min(420px,calc(100vw - 36px));transform:translate(-50%,-6px);padding:6px 14px 7px;background:#14604aee;border-radius:5px;text-align:center;text-wrap:balance;opacity:0;transition:opacity .35s,transform .35s}.gh-note.on{opacity:1;transform:translate(-50%,0)}
.gh-hint{position:absolute;left:50%;bottom:calc(var(--bar,16px) + 14px);transform:translateX(-50%);max-width:calc(100vw - 36px);text-align:center;font-size:16px;text-shadow:0 1px 4px #000c;opacity:0;transition:opacity .15s}.gh-hint.on{opacity:1}
.gh-hint span{display:inline-block;margin:0 .45em}.gh-hint kbd{display:inline-block;min-width:1.7em;margin-right:.45em;text-align:center;padding:.05em .4em .12em;font:inherit;font-size:14px;text-shadow:none;color:#1d3a33;background:#fff6df;border-radius:5px;box-shadow:0 2px 0 #b9ab86,0 2px 5px #0007}
.gh-say{position:absolute;left:0;top:0;width:max-content;max-width:min(230px,60vw);padding:5px 11px 6px;background:#fff8e6;color:#20342d;border-radius:6px;line-height:1.25;text-align:center;text-wrap:balance;box-shadow:0 1px 6px #0006;opacity:0;transition:opacity .16s;will-change:transform}
.gh-say.on{opacity:1}.gh-say::after{content:"";position:absolute;left:calc(50% + var(--t,0px));bottom:-6px;margin-left:-6px;border:6px solid #0000;border-top-color:#fff8e6;border-bottom:0}
.gh-say.off::after{display:none}.gh-say.loud{background:#d8432f;color:#fff8e6;font-size:16px}.gh-say.loud::after{border-top-color:#d8432f}
.gh-paper{position:absolute;inset:0;display:grid;place-items:center;padding:16px;overflow:auto;background:#0d2a22e0;pointer-events:auto;animation:gh-in .5s both}@keyframes gh-in{from{opacity:0}}
.gh-paper section{position:relative;width:min(470px,100%);padding:26px 30px 24px;background:#f7f0dc;color:#22312b;border-radius:3px;box-shadow:0 12px 40px #0008;font-weight:400}
.gh-paper header{padding-bottom:10px;border-bottom:3px double #22312b;text-align:center;line-height:1.3}.gh-paper header b{display:block;font-size:16px}
.gh-paper h2{margin:16px 0 0;font:900 38px/1 "Arial Black","Trebuchet MS",sans-serif;letter-spacing:-.03em;color:#14604a}.gh-paper h2+p{margin:5px 0 14px;font-size:14px}
.gh-paper dl{display:grid;grid-template-columns:auto 1fr;gap:7px 14px;margin:0}.gh-paper dt{opacity:.72}.gh-paper dd{margin:0;font-weight:600}
.gh-paper section>p:last-of-type{margin:16px 0 18px}
.gh-stamp{position:absolute;right:22px;top:88px;padding:5px 9px;color:#c4402c;border:2.5px solid;border-radius:4px;font-weight:700;font-size:14px;line-height:1.15;text-align:center;transform:rotate(7deg);opacity:.82}
.gh-paper button{display:block;width:100%;padding:11px 14px;font:inherit;font-weight:600;font-size:15px;color:#fffaf0;background:#14604a;border:0;border-radius:6px;cursor:pointer}.gh-paper button:hover{background:#a8482c}.gh-paper button:focus-visible{outline:3px solid #e2a33a;outline-offset:2px}
@media (max-width:640px){.gh-side{right:12px;top:36px}.gh-cash{font-size:16px}.gh-heat svg{width:38px;height:43px}.gh-note{top:104px}.gh-hint{font-size:15px;left:auto;right:12px;transform:none;max-width:calc(100vw - 150px);text-align:right}.gh-say{font-size:14px}.gh-say.loud{font-size:15px}.gh-paper section{padding:20px 18px 18px}.gh-paper h2{font-size:30px}.gh-stamp{right:12px;top:84px;font-size:14px}}
@media (prefers-reduced-motion:reduce){.gh-heat.hit .d,.gh-heat.hit .s,.gh-paper{animation:none}}`

type Bubble = { e: HTMLElement; who: Actor | null; t: number; age: number; w: number; h: number; x: number; y: number; d: number; loud: boolean; text: string }
const COLORS = ['#f4e6c0', '#ffd25e', '#f08a35', '#ef4b38'], V = new THREE.Vector3()

export class Hud {
  private root = el(''); private cash = el('gh-cash'); private box = el('gh-heat', `${DRUM}<div class="gh-knock"><b></b><b></b><b></b><b></b></div><div class="gh-word" role="status"></div>`); private bars: HTMLElement[]; private word: HTMLElement
  private line = el('gh-note'); private key = el('gh-hint'); private say: Bubble[] = []; private W = 1; private H = 1; private floor = 60
  private level = 0; private shown = -1; private wordT = 0; private noteT = 0; private deltaT = 0; private purse = NaN; private hintIs = ''; private count = 13; private open = false

  constructor(bus: Bus, private cam: THREE.Camera) {
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); this.root.id = 'gh'; this.line.setAttribute('role', 'status')
    const side = el('gh-side'); side.append(this.cash, this.box); this.root.append(side, this.line, this.key); this.bars = [...this.box.querySelectorAll<HTMLElement>('b')]; this.bars.forEach((b, i) => b.style.setProperty('--c', COLORS[i])); this.word = this.box.querySelector('.gh-word')!
    for (let i = 0; i < 3; i++) { const e = el('gh-say'); this.root.append(e); this.say.push({ e, who: null, t: 0, age: 0, w: 0, h: 0, x: 0, y: 0, d: 0, loud: false, text: '' }) }
    document.body.append(this.root); addEventListener('resize', this.fit); this.fit()
    bus.on(e => {
      if (e.t === 'shout') this.speak(e.who, e.text); else if (e.t === 'heat') this.heat(e.level); else if (e.t === 'note') this.note(e.text); else if (e.t === 'escaped') this.note(FREE[Math.floor(Math.random() * FREE.length)])
      else if (e.t === 'sale' && e.player) this.note(`${e.item}, ${rp(e.price)}`)
    })
  }
  /** Call it again when a menu bar at the bottom appears, disappears or wraps. */
  fit = () => { this.W = innerWidth; this.H = innerHeight; const b = document.querySelector<HTMLElement>('#bar'); this.floor = b?.offsetHeight ? b.offsetHeight + 16 : 16; this.root.style.setProperty('--bar', `${this.floor}px`) }

  get money() { return this.purse || 0 }
  /** Money in your pocket. A change is shown for a moment. */
  set money(n: number) {
    if (n === this.purse) return; const d = n - this.purse; this.purse = n; this.cash.textContent = rp(n); if (!d) return
    const i = el(`on ${d < 0 ? 'less' : 'more'}`, `${d < 0 ? '−' : '+'}${rp(Math.abs(d))}`, 'i'); this.cash.append(i); this.deltaT = 3
  }
  /** One short line, for example what just happened. A new one replaces the old one. */
  note(text: string, sec = 1.8 + text.length * .05) { this.line.textContent = text; this.line.classList.add('on'); this.noteT = sec }
  /** Keys that do something right now: hint('E', 'naik') or hint('E', 'turun', 'F', 'klakson'). Without arguments it is empty. */
  hint(...pairs: string[]) { const s = pairs.join('|'); if (s === this.hintIs) return; this.hintIs = s; this.key.classList.toggle('on', !!s); if (!s) return; this.key.replaceChildren(); for (let i = 0; i < pairs.length; i += 2) { const one = el('', '', 'span'); if (pairs[i]) { const k = el('', '', 'kbd'); k.textContent = pairs[i]; one.append(k) } one.append(pairs[i + 1] ?? ''); this.key.append(one, ' ') } }

  private heat(n: number) {
    const up = n > this.level; this.level = n; this.box.classList.toggle('on', n > 0); if (n) { this.word.textContent = up ? LEVEL[n] : 'Mulai reda'; this.word.classList.add('on'); this.wordT = 4 }
    if (up) { this.box.classList.remove('hit'); void this.box.offsetWidth; this.box.classList.add('hit') } this.shown = -1
  }
  /** the last lines, and when: nobody parrots somebody else */ private heard = new Map<string, { t: number; who: Actor }>(); private clock = 0
  private speak(who: Actor, text: string) {
    const c = this.cam.position, d = Math.hypot(who.x - c.x, who.z - c.z), loud = /[A-Z]{4}/.test(text); if (d > 40 || this.open ) return; const l = this.heard.get(text); if (l && l.who !== who && this.clock - l.t < 20) return; if (this.heard.size > 60) this.heard.clear(); this.heard.set(text, { t: this.clock, who })
    // the same person, then a free place, then the one that matters least
    let b = this.say.find(q => q.who === who) ?? this.say.find(q => !q.who); if (!b) { b = this.say[0]; const cost = (q: Bubble) => q.t + (q.loud ? 2 : 0) + (q.age < .9 ? 2.5 : 0) - q.d * .06; for (const q of this.say) if (cost(q) < cost(b)) b = q; if (!loud && b.age < .9) return }
    b.who = who; b.text = text; b.loud = loud; b.t = clamp(1.3 + text.length * .06, 1.9, 4.6); b.age = 0; b.e.textContent = text; b.e.classList.toggle('loud', loud); b.w = b.e.offsetWidth; b.h = b.e.offsetHeight; b.x = NaN
  }

  /** Once per frame, after the camera has moved. */
  update(dt: number, heat?: { level: number; cool: number; held: unknown }) {
    if (this.wordT > 0 && (this.wordT -= dt) <= 0) this.word.classList.remove('on'); if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.line.classList.remove('on'); if (this.deltaT > 0) { this.deltaT -= dt; const i = this.cash.querySelector('i'); if (this.deltaT < .5) i?.classList.remove('on'); if (this.deltaT <= 0) i?.remove() }
    if (heat?.held && this.word.textContent !== 'Dikepung') { this.word.textContent = 'Dikepung'; this.word.classList.add('on'); this.wordT = 9 }
    // the last lit mark drains while they lose track of you
    const L = this.level, v = L - (heat?.cool ?? 0) * .92; if (Math.abs(v - this.shown) > .02) { this.shown = v; this.bars.forEach((b, i) => b.style.setProperty('--v', clamp(v - i).toFixed(2))) }
    this.bubbles(dt)
  }
  private bubbles(dt: number) {
    this.clock += dt; const { W, H, cam } = this, k = 1 - Math.exp(-dt * 22), S = this.say; let any = false
    for (const b of S) {
      if (!b.who) continue; b.t -= dt; b.age += dt; if (b.t <= 0) { b.who = null; b.e.classList.remove('on'); continue } any = true; const a = b.who, g = a.p.g, M = g.matrixWorld.elements, in0 = !!g.parent && !(g.parent as THREE.Scene).isScene /* in or on a vehicle: where that is now */
      V.set(in0 ? M[12] : a.x, (in0 ? M[13] : g.position.y) + (a.p.sit ? 1.32 : 1.72) * a.p.look.height + .26, in0 ? M[14] : a.z).applyMatrix4(cam.matrixWorldInverse); b.d = V.length(); const back = V.z > -.4, side = V.x < 0 ? -1 : 1, near = V.x / (Math.abs(V.z) + .5)
      let x: number, y: number; if (back) { x = W / 2 + clamp(near, -1, 1) * W * .5; if (Math.abs(near) < .35) x = W / 2 + side * W * .3; y = H * .66 } else { V.applyMatrix4(cam.projectionMatrix); x = (V.x * .5 + .5) * W; y = (.5 - V.y * .5) * H }
      const hw = b.w / 2 + 10, cx = clamp(x, hw, Math.max(hw, W - hw)), cy = clamp(y - 9, b.h + 12, H - this.floor - 14); b.e.classList.toggle('off', back || Math.abs(cx - x) > b.w / 2 - 4 || cy < y - 60); b.e.style.setProperty('--t', `${clamp(x - cx, -b.w / 2 + 14, b.w / 2 - 14).toFixed(0)}px`)
      if (Number.isNaN(b.x)) { b.x = cx; b.y = cy } else { b.x += (cx - b.x) * k; b.y += (cy - b.y) * k } b.e.classList.add('on')
    }
    if (!any) return; { const [a, b, c] = S, dekat = (p: Bubble, q: Bubble) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < 130; if (a.who && b.who && c.who && +dekat(a, b) + +dekat(b, c) + +dekat(a, c) > 1) { const far = [a, b, c].sort((p, q) => q.d - p.d)[0]; far.who = null; far.e.classList.remove('on') } } // two in one place can be read, three cannot: the nearest ones stay
    for (let n = 0; n < 2; n++) for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { // never on top of each other: the farther one moves up
      const a = S[i], b = S[j]; if (!a.who || !b.who || Math.abs(a.x - b.x) > (a.w + b.w) / 2 + 5) continue; const o = a.d > b.d ? a : b, q = o === a ? b : a; if (o.y > q.y - q.h - 5 && o.y - o.h < q.y + 5) { const up = q.y - q.h - 8; o.y = up - o.h > 8 ? up : q.y + o.h + 8 } }
    for (const b of S) if (b.who) b.e.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px,${(b.y - b.h).toFixed(1)}px)`
  }

  get busy() { return this.open }
  /** The bill from the post `di`. `done` runs when the player signs (click, Enter or E). */
  caught(o: Bill, di: string, done: () => void) {
    if (this.open) return; this.open = true; for (const b of this.say) { b.who = null; b.e.classList.remove('on') } this.hint(); const kind: Record<Ride['kind'], string> = { car: 'mobil', scooter: 'sepeda motor' }, w = o.by === 'warga', less = !Number.isNaN(this.purse) && this.purse < o.fine
    const rows = [['Perihal', o.ride ? 'Kendaraan yang ternyata bukan miliknya' : 'Keributan yang tidak perlu'], ['Diantar oleh', w ? 'Warga sekitar, ramai-ramai' : 'Petugas, sambil jalan kaki'], ...(o.ride ? [['Barang', `1 (satu) ${kind[o.ride.kind]}, sudah pulang lebih dulu`]] : []), ['Biaya', `${rp(o.fine)} untuk administrasi, fotokopi, dan lain-lain${less ? '. Kurangnya dicatat.' : ''}`], ['Lama', `${o.hours} jam, termasuk menunggu petugasnya makan`]]
    const p = el('gh-paper', `<section role="dialog" aria-modal="true" aria-labelledby="gh-t"><header><b>${di}</b>Kota Steenberg, Bagian Tamu Tak Diundang</header><h2 id="gh-t">Tertangkap</h2><p>Surat Keterangan Pernah Diamankan di ${di}<br>Nomor ${String(++this.count).padStart(3, '0')}/POS/2026</p><span class="gh-stamp">SUDAH<br>DIINGATKAN</span><dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl><p>${CLOSING[this.count % CLOSING.length]}</p><button type="button">Tanda tangan, lalu pulang</button></section>`)
    const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); if (!e.repeat && t + 600 < performance.now() && ['Enter', 'KeyE', 'Space'].includes(e.code)) { e.preventDefault(); end() } }, t = performance.now(), end = () => { removeEventListener('keydown', key, true); p.remove(); this.open = false; done() }
    addEventListener('keydown', key, true); this.root.append(p); document.exitPointerLock?.(); const b = p.querySelector('button')!; b.addEventListener('click', e => { e.stopPropagation(); if (t + 600 < performance.now()) end() }); b.focus({ preventScroll: true })
  }
}
