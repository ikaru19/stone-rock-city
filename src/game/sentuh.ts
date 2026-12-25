import { ALL, ACTIONS, type Action, type Keys } from './keys'
/* ------------------------------------------------------------------ *
 *  TOUCH. On a phone or tablet the game draws its own buttons: a      *
 *  stick on the left, buttons on the right, and anywhere else a       *
 *  finger turns the camera. It presses the same keys as a keyboard,   *
 *  so nothing else in the game has to know about it.                  *
 *  Which kind of machine: no mouse and a coarse pointer = touch from  *
 *  the start. A laptop with a touch screen changes over with the      *
 *  first finger and back with the first key. `?sentuh` forces it.     *
 * ------------------------------------------------------------------ */
const mq = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches
/** Is this a machine without mouse and keyboard? */
export const layarSentuh = () => /[?&]sentuh\b/.test(location.search) || mq('(hover: none) and (pointer: coarse)') || (navigator.maxTouchPoints > 0 && !mq('(any-pointer: fine)'))
type Tuan = { keys: Keys; canvas: HTMLElement; turn(dx: number, dy: number): void; zoom(d: number): void; /** first finger: sound may start now */ mulai(): void; driving(): boolean; /** at a stall with something to choose */ pilih(): boolean; aim(): boolean }
/** [action, what it says, where: j on foot, k driving, both; size; from the right, from the bottom, in button sizes] */
type Tombol = { a: Action; teks: string; di: 'jalan' | 'kendaraan' | 'semua'; r: number; b: number; besar?: true; kecil?: true; atas?: true }
const T: Tombol[] = [
  { a: 'strike', teks: 'Pukul', di: 'jalan', r: 0, b: 0, besar: true }, { a: 'jump', teks: 'Lompat', di: 'jalan', r: 1.5, b: 0 }, { a: 'use', teks: 'Pakai', di: 'jalan', r: 0, b: 1.45 }, { a: 'guard', teks: 'Tangkis', di: 'jalan', r: 1.25, b: 1.15 }, { a: 'pick', teks: 'Ambil', di: 'jalan', r: 2.6, b: 0, kecil: true }, { a: 'next', teks: 'Senjata', di: 'jalan', r: 2.4, b: 1, kecil: true }, { a: 'choose', teks: 'Pilihan', di: 'jalan', r: 0, b: 2.55, kecil: true },
  { a: 'forward', teks: 'Gas', di: 'kendaraan', r: 0, b: 0, besar: true }, { a: 'back', teks: 'Rem', di: 'kendaraan', r: 1.5, b: 0 }, { a: 'use', teks: 'Turun', di: 'kendaraan', r: 0, b: 1.45 }, { a: 'brake', teks: 'Rem tangan', di: 'kendaraan', r: 1.25, b: 1.15, kecil: true }, { a: 'horn', teks: 'Tin!', di: 'kendaraan', r: 2.6, b: 0, kecil: true },
  { a: 'map', teks: 'Peta', di: 'semua', r: 1.1, b: 0, atas: true, kecil: true }, { a: 'pause', teks: 'Jeda', di: 'semua', r: 0, b: 0, atas: true, kecil: true },
]
/** What hints call a key when there are buttons instead. */
const NAMA: Partial<Record<Action, string>> = { use: 'Pakai', strike: 'Pukul', guard: 'Tangkis', jump: 'Lompat', dodge: 'Lompat', pick: 'Ambil', next: 'Senjata', choose: 'Pilihan', forward: 'Gas', back: 'Rem', brake: 'Rem tangan', horn: 'Tin!', map: 'Peta', pause: 'Jeda', run: 'Analog penuh' }
const CSS = `#st{position:fixed;inset:0;z-index:4;display:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font:800 13px/1.1 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0;--u:clamp(52px,15.5vmin,86px)}
body.sentuh #st{display:block}body.sentuh.cm-open #st,body.sentuh:not(.ready) #st{display:none}.sentuh,.sentuh body{overscroll-behavior:none;touch-action:manipulation}.sentuh canvas{touch-action:none}
#st button{position:absolute;display:grid;place-items:center;width:var(--u);height:var(--u);margin:0;padding:2px;border:2px solid #fffaf0b0;border-radius:50%;background:#14604a99;color:inherit;font:inherit;text-shadow:0 1px 2px #000a;touch-action:none;right:calc(16px + env(safe-area-inset-right) + var(--r)*var(--u)*1.14);bottom:calc(16px + env(safe-area-inset-bottom) + var(--b)*var(--u)*1.14)}
#st button.besar{width:calc(var(--u)*1.3);height:calc(var(--u)*1.3);background:#d8432f99;font-size:16px}#st button.kecil{width:calc(var(--u)*.8);height:calc(var(--u)*.8);font-size:11px}#st button.atas{top:calc(10px + env(safe-area-inset-top));bottom:auto;border-radius:10px;height:34px;width:58px;right:calc(12px + env(safe-area-inset-right) + var(--r)*60px)}#st button.on{background:#ffd25ecc;color:#22312b;text-shadow:none}#st button[hidden]{display:none}
#st .gagang{position:absolute;width:calc(var(--u)*2);height:calc(var(--u)*2);margin:calc(var(--u)*-1) 0 0 calc(var(--u)*-1);border-radius:50%;border:2px solid #fffaf080;background:#0b2a2455;pointer-events:none}#st .gagang i{position:absolute;left:50%;top:50%;width:var(--u);height:var(--u);margin:calc(var(--u)*-.5) 0 0 calc(var(--u)*-.5);border-radius:50%;background:#fffaf0b0;box-shadow:0 1px 5px #0006}#st .gagang.lari i{background:#ffd25ecc}
#st p{position:absolute;left:50%;top:44%;margin:0;transform:translateX(-50%);padding:8px 14px;border-radius:8px;background:#14604aee;font-size:15px;display:none}@media (orientation:portrait){#st p{display:block}}
body.sentuh #mini{left:calc(12px + env(safe-area-inset-left))!important;top:112px!important;right:auto!important;bottom:auto!important}body.sentuh .vt-plate{left:50%!important;bottom:12px!important;transform:translateX(-50%)}body.sentuh .vt-word{left:50%!important;bottom:92px!important;transform:translateX(-50%);text-align:center}body.sentuh .vt-strip{bottom:150px}body.sentuh .gh-hint{bottom:122px}body.sentuh .gh-side{right:226px;top:14px}body.sentuh #cm .foot{display:none}body:has(.gh-paper) #st,body:has(.vt-dark.on) #st{display:none!important}
@media (max-height:560px),(max-width:560px){.sentuh #gh,.sentuh #vt,.sentuh #gm{zoom:.62}.sentuh #tl{zoom:.66}.sentuh #mini{zoom:.62}.sentuh #credit{font-size:9px}.sentuh #qte,.sentuh #tarik,.sentuh #gt{zoom:.75}}`

export class Sentuh {
  /** Buttons on the screen right now. */ on = false
  private box = document.createElement('div'); private knob = document.createElement('div'); private tb: { t: Tombol; el: HTMLButtonElement; id: number | null }[] = []; private stick: { id: number; x: number; y: number } | null = null; private look = new Map<number, { x: number; y: number }>(); private gap = 0; private down = new Set<Action>(); private asked = false
  constructor(private h: Tuan) {
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); this.box.id = 'st'; this.knob.className = 'gagang'; this.knob.append(document.createElement('i')); const p = document.createElement('p'); p.textContent = 'Miringkan HP-nya biar lega'; this.box.append(this.knob, p)
    for (const t of T) { const el = document.createElement('button'); el.type = 'button'; el.tabIndex = -1; el.textContent = t.teks; el.className = [t.besar && 'besar', t.kecil && 'kecil', t.atas && 'atas'].filter(Boolean).join(' '); el.style.setProperty('--r', String(t.r)); el.style.setProperty('--b', String(t.b)); const o = { t, el, id: null as number | null }; this.tb.push(o); this.box.append(el)
      el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.first(); o.id = e.pointerId; try { el.setPointerCapture(e.pointerId) } catch { /* a test */ } el.classList.add('on'); this.key(t.a, true) }); const up = (e: PointerEvent) => { if (o.id !== e.pointerId) return; o.id = null; el.classList.remove('on'); this.key(t.a, false) }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up) }
    document.body.append(this.box); this.rest(); const B = this.box
    B.addEventListener('pointerdown', e => { e.preventDefault(); this.first(); if (!this.stick && e.clientX < innerWidth * .42 && e.clientY > innerHeight * .28) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.knob.style.left = e.clientX + 'px'; this.knob.style.top = e.clientY + 'px' } else this.look.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { B.setPointerCapture(e.pointerId) } catch { /* a test */ } })
    B.addEventListener('pointermove', e => { if (this.stick?.id === e.pointerId) { this.push(e.clientX - this.stick.x, e.clientY - this.stick.y); return } const q = this.look.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY
      if (this.look.size === 1) this.h.turn(dx * .0062, dy * .0046); else { const [a, b] = [...this.look.values()], g = Math.hypot(a.x - b.x, a.y - b.y); if (this.gap) this.h.zoom((this.gap - g) * .02); this.gap = g } })
    const up = (e: PointerEvent) => { if (this.stick?.id === e.pointerId) { this.stick = null; this.push(0, 0); this.rest() } this.look.delete(e.pointerId); this.gap = 0 }; B.addEventListener('pointerup', up); B.addEventListener('pointercancel', up); B.addEventListener('contextmenu', e => e.preventDefault())
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.show(true) }, true); addEventListener('keydown', e => { if (e.isTrusted && !layarSentuh()) this.show(false) }, true); addEventListener('blur', () => this.letGo()); setInterval(() => this.frame(), 120); this.show(layarSentuh())
  }
  private show(v: boolean) { if (v === this.on) return; this.on = v; document.documentElement.classList.toggle('sentuh', v); document.body.classList.toggle('sentuh', v); this.h.keys.sebut = v ? NAMA : null; if (!v) this.letGo() }
  /** Browsers only allow sound and the whole screen after a finger. An iPhone has no whole screen for pages: then nothing happens. */
  private first() { this.h.mulai(); if (this.asked) return; this.asked = true; const d = document.documentElement; try { void d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => {}) } catch { /* not here */ } }
  private rest() { const s = this.knob.style; s.left = 'calc(28px + env(safe-area-inset-left) + var(--u))'; s.top = 'calc(100% - 26px - env(safe-area-inset-bottom) - var(--u))'; (this.knob.firstChild as HTMLElement).style.transform = ''; this.knob.classList.remove('lari') }
  /** The stick, in pixels from where the finger came down. Driving it only steers. */
  private push(dx: number, dy: number) {
    const R = this.knob.offsetWidth / 2 || 60, l = Math.hypot(dx, dy), k = l > R ? R / l : 1, x = dx / R, y = dy / R, d = l / R, drive = this.h.driving(), full = !drive && d > .92; (this.knob.firstChild as HTMLElement).style.transform = `translate(${dx * k}px,${drive ? 0 : dy * k}px)`; this.knob.classList.toggle('lari', full)
    const live = d > .22, side = drive ? .24 : Math.max(.2, d * .38); this.key('left', live && x < -side); this.key('right', live && x > side); if (!drive) { this.key('forward', live && y < -side); this.key('back', live && y > side); this.key('run', full) }
  }
  /** Presses or lets go of the key that belongs to the action, like a finger on a keyboard. */
  private key(a: Action, v: boolean) { if (v === this.down.has(a)) return; if (v) this.down.add(a); else this.down.delete(a); const code = this.h.keys.get(a, 0) || ACTIONS[a].keys[0]; dispatchEvent(new KeyboardEvent(v ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true })) }
  private letGo() { for (const a of ALL) this.key(a, false); this.stick = null; this.look.clear(); this.gap = 0; for (const o of this.tb) { o.id = null; o.el.classList.remove('on') } this.rest() }
  private was = false
  private frame() {
    if (!this.on) return; const drive = this.h.driving(), aim = this.h.aim(); if (drive !== this.was) { this.was = drive; this.letGo() }
    for (const { t, el } of this.tb) { const hide = (t.di === 'jalan' && drive) || (t.di === 'kendaraan' && !drive) || (t.a === 'choose' && !this.h.pilih()); if (el.hidden !== hide) el.hidden = hide; const s = t.a === 'strike' && aim ? 'Tembak' : t.a === 'guard' && aim ? 'Bidik' : t.teks; if (el.textContent !== s) el.textContent = s }
    if (document.body.classList.contains('cm-open') && this.down.size) this.letGo()
  }
}
