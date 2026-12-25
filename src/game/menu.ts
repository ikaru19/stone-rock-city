import { ACTIONS, ALL, Action, GESTURES, Group, Keys, Place, cap, pad } from './keys'
import type { Quality, Settings } from './settings'
import type { Card, Result, Saves, Slot, Why } from './save'

/* ------------------------------------------------------------------ *
 *  THE FRAME AROUND THE GAME: title, pause, big map, saves, settings, *
 *  keys, credits, and the small panel for developers. Signs of the    *
 *  town and forms of its offices. Pages are built when they open;     *
 *  while you play there is nothing here that costs time.              *
 * ------------------------------------------------------------------ */
/** The tourist map as one picture, with the places on it. */
export type Sheet = {
  /** where the picture of the town lies, when the sheet is larger than that; `under` draws everything around it */ town?: { x0: number; z0: number; x1: number; z1: number }; under?: { draw(c: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number, px: number): void; districts: { name: string; x: number; z: number }[] } | null
  image: CanvasImageSource; x0: number; z0: number; x1: number; z1: number
  marks: readonly { x: number; z: number; label: string; color: string; draw(c: CanvasRenderingContext2D): void }[]
  streets?: readonly { name: string; p: readonly (readonly [number, number])[] }[]
}
/** A place that matters now, for example the next goal of a mission. */
export type MapPin = { x: number; z: number; color: string; label: string }
export type DevItem = { /** takes name and key from the table in keys.ts */ id?: Action; name?: string; code?: string; run(): void; on?(): boolean }
export type Host = {
  canvas: HTMLElement; keys: Keys; settings: Settings; saves: Saves
  ground(x: number, z: number): number
  sheet(): Sheet
  you(): { x: number; z: number; /** heading */ a: number }
  pins?(): readonly MapPin[]
  /** Something else owns the screen and the keys right now: a bill from the post, a dialogue. No pause on top of that. */ busy?(): boolean
  /** The game itself let go of the mouse, because something with buttons is up. Losing the mouse is then no request for a pause. */ freed?(): boolean
  /** Why the game cannot be saved right now, '' when it can. One function, not a new one each time. */ hold?(): string
  /** The world stops or goes on: let sounds fade, end a mini game. */ still?(on: boolean): void
  /** The parts are back in place after a new game or a load, the screen is dark: put camera and player right. */ begin(how: 'new' | 'load'): void
  dev?: DevItem[]
}
type Page = 'title' | 'pause' | 'map' | 'saves' | 'settings' | 'keys' | 'credits' | 'ask' | 'import'
type Ask = { head: string; text: string; does: [string, () => void][]; /** something gets lost: Enter alone must not do it */ risky?: boolean }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e }
const rp = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`, clock = (h: number) => { const m = Math.floor((((h % 24) + 24) % 24) * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}` }
const long = (s: number) => { const m = Math.floor(s / 60); return m < 1 ? 'belum semenit' : m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} menit` : ''}` }
const ago = (t: number) => { const s = (Date.now() - t) / 1000; if (!t) return 'belum pernah'; if (s < 60) return 'barusan'; if (s < 86400) return `${long(s)} lalu`; return new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches
const SLOT: Record<Slot, string> = { auto: 'Otomatis', s1: 'Slot 1', s2: 'Slot 2', s3: 'Slot 3' }
const WHY: Record<Why, string> = { '': '', full: 'Penyimpanan browser penuh. Simpanan lama aman.', newer: 'Itu dari versi game yang lebih baru.', broken: 'Berkasnya rusak total. Tidak ada yang bisa diselamatkan.', empty: 'Slotnya kosong.', foreign: 'Itu bukan simpanan CunRaMor.', error: 'Gagal, dan game ini juga heran.' }
const REST = ['Kota berhenti dulu. Macetnya juga.', 'Semua diam. Tukang parkir tetap lihat.', 'Ngopi dulu. Kotanya nggak ke mana-mana.', 'Yang ngejar ikut istirahat.']

const CSS = `
#cm{position:fixed;inset:0;z-index:5;font:600 calc(clamp(16px,1.85vh,24px)*var(--text,1))/1.35 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0;user-select:none;-webkit-user-select:none;overflow:hidden}#cm[hidden]{display:none}
#cm *{box-sizing:border-box}#cm button{font:inherit;color:inherit;border:0;cursor:pointer}#cm button:focus,#cm [tabindex]:focus{outline:0}
.cm-open :is(.hud,#gh,#vt,#gm,#gt,#gx,#fps,#bar,#qte,#tarik){visibility:hidden!important}
#cm.title{background:linear-gradient(90deg,#0b2a24d9,#0b2a2494 27%,#0b2a2400 58%)}#cm.pause{background:linear-gradient(90deg,#0b2a24ec,#0b2a24b8 45%,#0b2a2470)}#cm.sheet{background:#0b2a24b3}
#cm .left{position:absolute;left:clamp(20px,6vw,90px);top:clamp(20px,8vh,84px);bottom:44px;display:flex;flex-direction:column;align-items:flex-start;gap:clamp(12px,3vh,30px)}
#cm h1{margin:0;font:900 clamp(46px,10.5vw,136px)/.86 "Arial Black","Trebuchet MS",sans-serif;letter-spacing:-.045em;color:#fff6df;-webkit-text-stroke:clamp(5px,.9vw,11px) #1d4f45;paint-order:stroke fill;text-shadow:0 .055em 0 #1d4f45}
#cm.title .left{top:clamp(24px,11vh,110px);gap:clamp(8px,2.4vh,26px)}#cm.title .tag{margin-top:.9em;font-size:clamp(16px,2vw,26px)}.cm-open #load .sign,.cm-open #step{visibility:hidden}#cm h1.small{font-size:clamp(40px,6vw,76px)}#cm .tag{display:inline-block;margin:.75em 0 0;padding:.28em .8em .34em;font-size:1.25em;line-height:1.2;background:#d8432f;border-radius:4px;transform:rotate(-1.6deg)}
#cm .post{position:relative;display:grid;gap:7px;padding:4px 0 0}#cm .post::before{content:"";position:absolute;left:30px;top:-6px;bottom:-60vh;width:9px;border-radius:4px;background:linear-gradient(90deg,#7d8784,#c9d0cb 45%,#6a7471)}
#cm .sign{position:relative;display:block;min-width:min(21em,80vw);padding:.52em 2.7em .58em 1.05em;text-align:left;font-size:1.13em;line-height:1.2;background:#14604a;border-radius:5px;box-shadow:inset 0 0 0 2px #14604a,inset 0 0 0 3.5px #f4f1e6,0 2px 7px #0006;transition:transform .14s,background .14s,color .14s}
#cm .sign small{display:block;margin-top:2px;font-size:max(14px,.78em);font-weight:400;opacity:.92}#cm .sign::after{content:"";position:absolute;right:1.05em;top:50%;width:.55em;height:.55em;border:solid;border-width:.2em .2em 0 0;transform:translate(0,-50%) rotate(45deg);opacity:.55}
#cm .sign:focus{background:#fff6df;color:#14604a;box-shadow:inset 0 0 0 2px #fff6df,inset 0 0 0 4px #d8432f,0 3px 12px #0008;transform:translateX(12px)}#cm .sign:focus::after{opacity:1;color:#d8432f}
#cm .foot{position:absolute;left:calc(clamp(20px,6vw,90px) + 54px);bottom:14px;font-size:max(14px,.88em);font-weight:400;text-shadow:0 1px 3px #000}#cm kbd{display:inline-block;min-width:1.7em;margin:0 .15em;padding:.02em .42em .1em;font:inherit;font-weight:700;font-size:max(14px,.88em);text-align:center;text-shadow:none;color:#1d3a33;background:#fff6df;border-radius:5px;box-shadow:0 2px 0 #b9ab86}
#cm .paper{position:absolute;left:50%;top:50%;width:min(53em,calc(100vw - 32px));max-height:calc(100vh - 56px);transform:translate(-50%,-50%);display:flex;flex-direction:column;padding:20px 28px 18px;background:#f7f0dc;color:#22312b;border-radius:3px;box-shadow:0 12px 40px #0009;font-weight:400}
#cm .paper>header{display:flex;align-items:flex-end;gap:16px;padding-bottom:10px;border-bottom:3px double #22312b}#cm .paper h2{margin:0;font:900 2em/1 "Arial Black","Trebuchet MS",sans-serif;letter-spacing:-.03em;color:#14604a}#cm .paper header p{margin:0 0 1px auto;text-align:right;font-size:max(14px,.88em);line-height:1.25;opacity:.8}
#cm .body{overflow:auto;margin:10px -10px 0;padding:2px 10px;scrollbar-width:thin;scrollbar-color:#9aa694 #0000}#cm .paper>footer{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;padding-top:12px}#cm .paper>footer p{flex:1 1 260px;margin:0;font-size:max(14px,.9em);min-height:1.3em}
#cm .btn{padding:.5em .95em .56em;font-weight:700;line-height:1.2;color:#fffaf0;background:#14604a;border-radius:6px;white-space:nowrap}#cm .btn:focus{background:#d8432f;box-shadow:0 0 0 3px #f7f0dc,0 0 0 6px #d8432f}#cm .btn[aria-disabled=true]{background:#c8c5b3;color:#5c6259}#cm .btn[aria-disabled=true]:focus{background:#8d9187;color:#fff}
#cm .line{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 18px;align-items:center;width:100%;padding:.55em .7em .6em;text-align:left;background:none;border-bottom:1px solid #22312b26;border-radius:4px}#cm .line b{display:block}#cm .line small{display:block;font-size:max(14px,.86em);font-weight:400;opacity:.82}
#cm .step{display:grid;grid-template-columns:2em minmax(8.6em,auto) 2em;align-items:center;text-align:center;font-weight:700;background:#e6dcbe;border-radius:6px;cursor:pointer}#cm .step i{font-style:normal;padding:.12em 0 .22em;font-size:1.5em;line-height:1}#cm .step i:hover{background:#d5c99f;border-radius:6px}#cm .step:focus,#cm .cell:focus{background:#14604a;color:#fffaf0;box-shadow:0 0 0 3px #f7f0dc,0 0 0 5px #14604a}#cm .step:focus i:hover{background:#d8432f}
#cm .acts{display:flex;gap:7px}#cm table{width:100%;border-collapse:collapse}#cm th{padding:1em .5em .3em;text-align:left;font-size:max(14px,.88em);color:#a8371f}#cm th:not(:first-child){font-weight:400;color:#22312b;opacity:.8;text-align:center}#cm td{padding:.16em .5em;border-bottom:1px solid #22312b1f}#cm td:not(:first-child){width:1%;text-align:center;white-space:nowrap}
#cm .cell{min-width:6.6em;padding:.24em .6em .3em;font-weight:700;background:#fffaf0;border-radius:5px;box-shadow:0 0 0 1px #22312b40}#cm .cell.none{font-weight:400;opacity:.6}#cm .cell.wait{background:#d8432f;color:#fff}#cm .cell.fix{background:none;box-shadow:none;display:inline-block}
#cm .card{position:absolute;right:clamp(20px,6vw,90px);top:clamp(20px,8vh,84px);width:min(22em,34vw);padding:16px 22px 14px;background:#f7f0dc;color:#22312b;border-radius:3px;box-shadow:0 8px 30px #0008;font-weight:400;transform:rotate(.7deg)}#cm .card header{padding-bottom:8px;margin-bottom:10px;border-bottom:3px double #22312b;text-align:center;font-weight:700}#cm dl{display:grid;grid-template-columns:auto 1fr;gap:5px 14px;margin:0}#cm dt{opacity:.75}#cm dd{margin:0;font-weight:700;text-align:right}
#cm .text p{margin:.55em 0;max-width:62ch}#cm .text a{color:#0f5c86}#cm .text a:focus{outline:3px solid #d8432f;outline-offset:3px;border-radius:2px}
#cm.sheet .foot{left:22px}#cm .chart{position:absolute;inset:18px 18px 40px;display:grid;grid-template-columns:minmax(0,1fr) auto;background:#14604a;border-radius:7px;box-shadow:inset 0 0 0 2px #14604a,inset 0 0 0 4px #f4f1e6,0 8px 34px #0009;padding:9px;gap:9px}#cm .chart canvas{display:block;width:100%;height:100%;border-radius:3px;cursor:grab;touch-action:none}#cm .chart canvas:active{cursor:grabbing}#cm .chart canvas:focus{box-shadow:0 0 0 3px #ffd25e}#cm .view{position:relative;min-width:0;min-height:0}
#cm .names{width:14.8em;padding:12px 8px 8px;background:#f7f0dc;color:#22312b;border-radius:3px;overflow:auto;scrollbar-width:thin}#cm .names h2{margin:0 8px 6px;font:900 1.3em/1.05 "Arial Black","Trebuchet MS",sans-serif;letter-spacing:-.03em;color:#14604a}#cm .names p{margin:12px 8px 3px;font-size:max(14px,.86em);color:#a8371f;font-weight:700}
#cm .spot{display:flex;gap:.6em;align-items:center;width:100%;padding:.34em .5em .4em;text-align:left;background:none;border-radius:5px;line-height:1.2}#cm .spot i{flex:none;width:.85em;height:.85em;border-radius:50%;box-shadow:0 0 0 2px #fffaf0,0 0 0 3px #22312b55}#cm .spot i.you{border-radius:0;box-shadow:none;clip-path:polygon(50% 0,100% 100%,50% 76%,0 100%)}#cm .spot:focus{background:#14604a;color:#fffaf0}
#cm-veil{position:fixed;inset:0;z-index:5;background:#0b1f1a;opacity:0;pointer-events:none;transition:opacity .32s}#cm-veil.on{opacity:1;pointer-events:auto}
#cm-tip{position:fixed;z-index:4;right:18px;bottom:24px;max-width:min(340px,calc(100vw - 36px));padding:6px 13px 7px;font:600 calc(15px*var(--text,1))/1.3 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0;background:#14604aee;border-radius:5px;opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s .3s;pointer-events:none}#cm-tip.on{opacity:1;visibility:visible;transition:opacity .3s}.clean #cm-tip:not(.bad){display:none}#cm-tip.bad{background:#b8371f}.cm-open #cm-tip{display:none}
#cm-dev{position:fixed;z-index:4;left:18px;top:96px;width:270px;padding:12px 14px;font:600 15px/1.3 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0;background:#0b2a24eb;border-radius:6px;box-shadow:0 0 0 2px #ffd25e}#cm-dev b{display:block;margin-bottom:7px;color:#ffd25e}#cm-dev button{display:flex;gap:10px;align-items:center;width:100%;padding:4px 6px;font:inherit;color:inherit;text-align:left;background:none;border:0;border-radius:4px;cursor:pointer}#cm-dev button:hover{background:#14604a}#cm-dev button.on{color:#ffd25e}#cm-dev kbd{min-width:1.9em;padding:0 .4em .1em;font:inherit;font-weight:700;text-align:center;color:#1d3a33;background:#fff6df;border-radius:4px}#cm-dev p{margin:8px 0 0;font-size:14px;font-weight:400}.cm-open #cm-dev{display:none}
@media (max-width:900px){#cm .card{display:none}}@media (max-height:640px){#cm .sign{font-size:1em;padding-top:.36em;padding-bottom:.42em}#cm .post{gap:4px}#cm .left{gap:10px}#cm h1.small{font-size:36px}}
@media (prefers-reduced-motion:reduce){#cm .sign,#cm-veil,#cm-tip{transition:none}#cm .sign:focus{transform:none}#cm .card,#cm .tag{transform:none}}
.big{--text:1.25}.big #place{font-size:24px}.big #plate small{font-size:15px}.big #clock{font-size:20px}.big #hint{font-size:21px}.big .gh-hint{font-size:20px}.big .gh-hint kbd{font-size:18px}.big .gh-say{font-size:18px;max-width:min(280px,60vw)}.big .gh-say.loud{font-size:20px}.big .gh-note{font-size:18px}.big .gh-cash{font-size:24px}.big .gh-cash i,.big .gh-word{font-size:17px}.big .gh-paper section{font-size:17px}.big #qte{font-size:17px}.big #qte b{font-size:22px}.big #qte div{font-size:15px}.big #cm-dev{font-size:18px}`

/** Slow camera walks behind the title: where it starts and ends, and what it looks at. Heights above the ground. */
type Shot = { p: [number, number, number, number, number, number]; t: [number, number, number, number, number, number]; sec: number }
const SHOTS: Shot[] = [
  { p: [-19, 3.4, 62, -9, 6.2, 47], t: [-17, 10, -8, -15, 13, -8], sec: 26 },
  { p: [38, 9, 52, 8, 6, 60], t: [-14, 6, 20, -14, 4, 30], sec: 24 },
  { p: [-20, 15, 330, 6, 13, 300], t: [-14, 2, 60, -14, 2, 40], sec: 26 },
]

export class Menu {
  /** Camera for the title, to be used like a fixed view: position and point to look at. Null while you play. */ shot: { p: number[]; t: number[] } | null = null
  /** The player's own flag on the map. */ mark: { x: number; z: number } | null = null
  private box = el('div'); private veil = el('div'); private tip = el('div'); private panel: HTMLElement | null = null; private pages: Page[] = []; private steps = new WeakMap<Element, (d: number) => void>(); private back = new Map<Page, string>(); private tipT = 0; private lastWhy: Why = ''
  private asked: Ask | null = null; private file: { text: string; card: Card } | null = null; private catching: { a: Action; p: Place; e: HTMLElement } | null = null; private moving = false; private quiet = false; private letting = false; private tries = 0; private drawn = true; private sec = 0; private cut = 0; private film = { p: [0, 0, 0], t: [0, 0, 0] }; private line = 0
  private cv: HTMLCanvasElement | null = null; private vx = 0; private vz = 0; private zoom = 1.7; private stale = false; private since = 0; private away = 0; private told = 0; private standing = ''; private drift = new Set<string>()

  constructor(private h: Host) {
    const css = el('style'); css.textContent = CSS; document.head.append(css); this.box.id = 'cm'; this.box.hidden = true; this.veil.id = 'cm-veil'; this.tip.id = 'cm-tip'; this.tip.setAttribute('role', 'status'); document.body.append(this.tip, this.box, this.veil)
    const { keys, settings, saves, canvas } = h; keys.on('pause', () => this.pause()); keys.on('map', () => this.openMap()); if (h.dev?.length) keys.on('dev', () => this.toggleDev())
    keys.on('mute', () => { settings.set('mute', !settings.now.mute); this.say(settings.now.mute ? 'Suara mati.' : 'Suara nyala.', 1.6) })
    addEventListener('keydown', this.key, true); addEventListener('keyup', e => this.drift.delete(e.code)); addEventListener('blur', () => this.drift.clear()); addEventListener('mousedown', this.button, true)
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { this.tries = 0; this.letting = false; if (this.open) this.release(); else this.hush() } else if (this.letting) this.letting = false; else if (!this.h.freed?.()) this.pause() })
    // out of sight nothing is drawn and nothing moves; only the sound would go on. Back after more than a moment: pause.
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.away = performance.now(); this.keep(); if (!this.paused) this.h.still?.(true) } else if (performance.now() - this.away > 1200) { if (!this.paused) this.h.still?.(false); this.pause() } else if (!this.paused) this.h.still?.(false) }); addEventListener('pagehide', () => this.keep()); addEventListener('resize', () => { this.drawn = false; this.size() })
    // nothing that happens on a page reaches the game behind it
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'wheel', 'click'] as const) this.box.addEventListener(t, e => e.stopPropagation()); this.box.addEventListener('pointermove', e => { if (!e.movementX && !e.movementY) return; const t = (e.target as Element).closest<HTMLElement>('[data-r]'); if (t && t !== document.activeElement && !this.catching && t.tagName !== 'CANVAS') t.focus({ preventScroll: true }) }); this.box.addEventListener('contextmenu', e => e.preventDefault())
    canvas.addEventListener('pointerdown', () => { if (!this.open) this.grab() })
    const big = () => { document.documentElement.classList.toggle('big', settings.now.big); this.size() }, latch = () => { keys.latch = settings.now.latch }; settings.on(w => { this.drawn = false; if (w === 'big') big(); if (w === 'latch') latch() }); big(); latch()
    saves.onWrite = (slot, r) => { if (r.ok) { if (slot === 'auto' && !this.open && !this.quiet) this.say('Tersimpan.', 1.6) } else if (r.why !== this.lastWhy && slot === 'auto') this.say(`Simpan otomatis gagal. ${WHY[r.why]} Buka Jeda, Simpanan, lalu ekspor.`, 9, true); if (slot === 'auto') this.lastWhy = r.why }
  }

  /* ---------------- what the host asks ---------------- */
  /** Any page is open. */ get open() { return this.pages.length > 0 }
  /** The town lives on behind the title, but nobody plays. */ get title() { return this.pages[0] === 'title' }
  /** The world stands still: no step of the game, and no drawing except when `redraw` says so. */ get paused() { return this.open && !this.title }
  /** True once after something changed the size or the look of the picture during the pause. */
  redraw() { if (this.drawn) return false; this.drawn = true; return true }
  /** Every frame, paused or not, with the real time since the last one. */
  update(raw: number) {
    const dt = Math.min(raw, .1); if (this.tipT > 0 && (this.tipT -= dt) <= 0) this.hush(); if (this.title) this.fly(dt); else if (!this.open) { this.h.saves.auto(dt, this.safe); if ((this.sec += dt) > .5) { this.sec = 0; this.devState(); this.arrive() } } else if (this.cv) this.glide(dt)
  }
  private arrive() { const m = this.mark; if (!m) return; const y = this.h.you(); if (Math.hypot(y.x - m.x, y.z - m.z) < 9) { this.mark = null; this.say('Sampai di tanda.', 2.4) } }
  /** Writes the automatic save now, quietly, when there is something new in it. */
  /** Saves in passing, if that is allowed right now. */ keep() { const s = this.h.saves; if (this.open || this.moving || Date.now() - s.last < 8000 || !this.safe()) return; this.quiet = true; s.write('auto'); this.quiet = false }
  private safe = () => !this.h.hold?.() && !this.h.busy?.()

  /** After loading: the title over the town. `straight`: right into the last game or a new one, for tests. */
  start(straight = false) { if (straight) { if (this.h.saves.newest()) this.h.saves.load(this.h.saves.newest()!.slot); else this.h.saves.fresh(); this.h.begin(this.h.saves.last ? 'load' : 'new'); return } this.show(['title']) }

  /* ---------------- mouse ---------------- */
  /** Takes the mouse for the camera. Browsers refuse for a second after Esc, so it tries a few times. */
  private grab() {
    const c = this.h.canvas, again = () => { if (this.open || document.pointerLockElement) return; if (++this.tries < 5) setTimeout(() => this.grab(), 380); else { this.tries = 0; if (this.told++ < 2) this.say('Klik layar untuk memutar kamera.', 5) } }
    if (document.pointerLockElement || this.open || document.body.classList.contains('sentuh') /* fingers turn the camera */) return; try { const p = c.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(again) } catch { again() }
  }
  private release() { if (!document.pointerLockElement) return; this.letting = true; document.exitPointerLock() }

  /* ---------------- opening and closing ---------------- */
  /** Pause, unless something else has the screen. */
  pause() { if (this.open || this.moving || this.h.busy?.()) return; this.line = (this.line + 1) % REST.length; this.since = performance.now(); this.keep(); this.show(['pause']) }
  openMap() { if (this.open || this.moving || this.h.busy?.()) return; this.keep(); this.show(['map']) }
  private show(pages: Page[]) {
    const was = this.paused, title = this.title; this.pages = pages; const now = this.paused; this.h.keys.off = this.open; document.body.classList.toggle('cm-open', this.open); if (this.open) this.release(); if (this.title && !title) { this.sec = 0; this.cut = 0 } if (!this.title) this.shot = null
    if (was !== now) this.h.still?.(now); this.build()
  }
  private into(p: Page) { const f = document.activeElement as HTMLElement | null; this.back.set(this.pages[this.pages.length - 1], f?.dataset.r ? `${f.dataset.r},${f.dataset.c}` : ''); this.show([...this.pages, p]) }
  /** One page back. From the first page back into the game; the title stays. */
  private leave() { if (this.moving) return; if (this.pages.length > 1) { const p = this.pages.slice(0, -1); this.show(p); const s = this.back.get(p[p.length - 1])?.split(','); if (s?.[0]) this.box.querySelector<HTMLElement>(`[data-r="${s[0]}"][data-c="${s[1]}"]`)?.focus() } else if (!this.title) this.resume() }
  private resume() { this.back.clear(); this.show([]); this.grab() }
  /** Dark, change everything, light again. */
  private go(f: () => string) {
    if (this.moving) return; this.moving = true; this.veil.classList.add('on'); setTimeout(() => {
      const err = f(); if (err) { this.moving = false; this.veil.classList.remove('on'); this.note(err); return } this.back.clear(); this.show([]); this.grab(); setTimeout(() => { this.moving = false; this.veil.classList.remove('on') }, 260) // a few frames for the town to come up around the new place
    }, calm() ? 30 : 340)
  }
  private fresh() { this.go(() => { this.mark = null; this.h.saves.fresh(); this.h.begin('new'); this.h.saves.soon(); return '' }) }
  private load(s: Slot) { this.go(() => { const old = this.h.saves.look(s).older, r = this.h.saves.load(s); if (!r.ok) return WHY[r.why]; this.mark = null; this.h.begin('load'); if (r.mended) this.say('Simpanannya agak rusak. Yang bisa dibenahi, dibenahi.', 6); else if (old) this.say('Simpanan terakhir rusak. Dipakai yang sebelumnya.', 6); return '' }) }

  /** One short line in the corner during play. */
  private say(text: string, sec: number, bad = false) { this.tip.textContent = text; this.tip.className = bad ? 'on bad' : 'on'; this.tipT = sec }
  private hush() { this.tipT = 0; this.tip.classList.remove('on') }
  /** One line at the foot of a page. */
  private note(text: string) { const p = this.box.querySelector('[role=status]'); if (p) p.textContent = text }

  /* ---------------- keyboard ---------------- */
  private spots() { return [...this.box.querySelectorAll<HTMLElement>('[data-r]')].filter(e => e.offsetParent) }
  private walk(dr: number, dc: number) {
    if (this.pages.length) this.note(this.standing);     const all = this.spots(), cur = document.activeElement as HTMLElement, r = Number(cur?.dataset?.r ?? -1), c = Number(cur?.dataset?.c ?? 0); if (!all.length) return; if (!all.includes(cur)) { all[0].focus(); return }
    if (dc) { const l = all.filter(e => Number(e.dataset.r) === r && Math.sign(Number(e.dataset.c) - c) === dc).sort((a, b) => Math.abs(Number(a.dataset.c) - c) - Math.abs(Number(b.dataset.c) - c)); l[0]?.focus(); return }
    const rows = [...new Set(all.map(e => Number(e.dataset.r)))].sort((a, b) => a - b), n = rows[(rows.indexOf(r) + dr + rows.length) % rows.length], l = all.filter(e => Number(e.dataset.r) === n).sort((a, b) => Math.abs(Number(a.dataset.c) - c) - Math.abs(Number(b.dataset.c) - c)); l[0].focus(); l[0].scrollIntoView({ block: 'nearest' })
  }
  private key = (e: KeyboardEvent) => {
    if (!this.open) { if (this.panel && !this.h.busy?.()) this.devKey(e); return } if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); const k = this.h.keys
    if (this.catching) { e.preventDefault(); if (!e.repeat) this.caught(e.code); return } if (this.moving) { e.preventDefault(); return }
    const page = this.pages[this.pages.length - 1], a = k.at(e.code, page === 'map' ? 'map' : 'menu'), f = document.activeElement as HTMLElement
    if (a === 'pause') { e.preventDefault(); if (!e.repeat && (e.code !== 'Escape' || performance.now() - this.since > 150)) this.leave(); return } // the Esc that let go of the mouse may still arrive as a key
    if (page === 'map') { this.mapKey(e, a); return }
    if (a === 'up' || a === 'down') { e.preventDefault(); this.walk(a === 'up' ? -1 : 1, 0) } else if (a === 'less' || a === 'more') { e.preventDefault(); const d = a === 'less' ? -1 : 1, s = this.steps.get(f); if (s) s(d); else this.walk(0, d) }
    else if (a === 'hop') { e.preventDefault(); const all = this.spots(), i = all.indexOf(f), n = all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]; n?.focus(); n?.scrollIntoView({ block: 'nearest' }) }
    else if (a === 'ok') { const s = this.steps.get(f); if (e.repeat || !this.box.contains(f)) { e.preventDefault(); if (!e.repeat) this.walk(1, 0) } else if (s) { e.preventDefault(); s(1) } } // buttons do the rest themselves
    else if ((e.code === 'Delete' || e.code === 'Backspace') && f?.dataset.a) { e.preventDefault(); this.changed(k.drop(f.dataset.a as Action, Number(f.dataset.p) as Place)) }
  }

  /* ---------------- pages ---------------- */
  private build() {
    const b = this.box, page = this.pages[this.pages.length - 1]; this.catching = null; this.standing = ''; this.cv = null; this.drift.clear(); b.hidden = !page; b.replaceChildren(); if (!page) { (document.activeElement as HTMLElement | null)?.blur?.(); return }
    b.className = page === 'title' || page === 'pause' ? page : 'sheet'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); const names: Record<Page, string> = { title: 'CunRaMor', pause: 'Jeda', map: 'Peta', saves: 'Simpanan', settings: 'Pengaturan', keys: 'Tombol', credits: 'Kredit', ask: this.asked?.head ?? '', import: 'Impor' }; b.setAttribute('aria-label', names[page])
    ;({ title: () => this.pTitle(), pause: () => this.pPause(), map: () => this.pMap(), saves: () => this.pSaves(), settings: () => this.pSettings(), keys: () => this.pKeys(), credits: () => this.pCredits(), ask: () => this.pAsk(), import: () => this.pImport() })[page](); (b.querySelector<HTMLElement>('[data-first]') ?? this.spots()[0])?.focus({ preventScroll: true })
  }
  private spot<T extends HTMLElement>(e: T, r: number, c = 0) { e.dataset.r = String(r); e.dataset.c = String(c); return e }
  private btn(text: string, r: number, c: number, f: () => void, off = '') { const e = this.spot(el('button', 'btn', text), r, c); e.type = 'button'; if (off) e.setAttribute('aria-disabled', 'true'); e.addEventListener('click', () => (off ? this.note(off) : f())); return e }
  private signs(items: [string, () => void, string?][]) { const p = el('nav', 'post'); items.forEach(([t, f, s], i) => { const e = this.spot(el('button', 'sign', t), i); e.type = 'button'; if (s) e.append(el('small', '', s)); e.addEventListener('click', f); p.append(e) }); return p }
  private foot(html: string) { const f = el('div', 'foot'); f.innerHTML = html; return f }
  private paper(head: string, side: string) { const p = el('section', 'paper'), h = el('header'), n = el('p'), body = el('div', 'body'), foot = el('footer'), say = el('p'); n.innerHTML = side; h.append(el('h2', '', head), n); say.setAttribute('role', 'status'); foot.append(say); p.append(h, body, foot); this.box.append(p); return { body, foot, say } }

  private pTitle() {
    const l = el('div', 'left'), head = el('div'), c = this.h.saves.newest(); head.append(el('h1', '', 'CunRaMor'), el('div', 'tag', 'Kota Steenberg')); const items: [string, () => void, string?][] = []
    if (c) items.push(['Lanjut', () => this.load(c.slot), `${c.about.place || 'Entah di mana'}, jam ${clock(c.about.hour)}`]); items.push(['Mulai baru', () => this.anew()], ['Simpanan', () => this.into('saves')], ['Pengaturan', () => this.into('settings')], ['Tombol', () => this.into('keys')], ['Kredit', () => this.into('credits')])
    l.append(head, this.signs(items)); this.box.append(l, this.foot('<kbd>↑</kbd><kbd>↓</kbd> pilih <kbd>Enter</kbd> buka'))
  }
  private pPause() {
    const l = el('div', 'left'), head = el('div'), s = this.h.saves, why = this.h.hold?.() ?? ''; head.append(el('h1', 'small', 'Jeda'), el('div', 'tag', REST[this.line])); l.append(head, this.signs([['Lanjut main', () => this.leave()], ['Peta', () => this.into('map')], ['Simpanan', () => this.into('saves')], ['Pengaturan', () => this.into('settings')], ['Tombol', () => this.into('keys')], ['Kredit', () => this.into('credits')], ['Ke layar judul', () => this.quit()]]))
    const c = el('aside', 'card'), d = el('dl'), a = s.here(), row = (k: string, v: string) => d.append(el('dt', '', k), el('dd', '', v)); c.append(el('header', '', 'Keterangan Sementara')); row('Tempat', a.place); row('Jam', clock(a.hour)); row('Uang', rp(a.money)); row('Sudah main', long(s.played)); row('Tersimpan', ago(s.last)); if (why) row('Catatan', why); c.append(d)
    this.box.append(l, c, this.foot(`<kbd>Esc</kbd> atau <kbd>P</kbd> lanjut main`))
  }
  private ask(a: Ask) { this.asked = a; this.into('ask') }
  private pAsk() { const a = this.asked!, { body, foot } = this.paper(a.head, 'Formulir Yakin?<br>1 lembar'); body.className = 'body text'; body.append(el('p', '', a.text)); a.does.forEach(([t, f], i) => foot.append(this.btn(t, 0, i, f))); const n = this.btn('Nggak jadi', 0, a.does.length, () => this.leave()); if (a.risky) n.dataset.first = ''; foot.append(n) }

  /** A new game writes over the automatic save, so the old one gets a place first. */
  private anew() {
    const s = this.h.saves, a = s.look('auto'); if (s.kept()) { this.fresh(); return } const free = s.cards().find(c => c.slot !== 'auto' && (c.state === 'empty' || c.state === 'broken'))?.slot, does: Ask['does'] = [], go = () => this.fresh()
    if (free) does.push([`Pindahkan ke ${SLOT[free]}, lalu mulai`, () => { const r = s.copy('auto', free); if (r.ok) go(); else this.note(WHY[r.why]) }]); does.push([free ? 'Timpa saja' : 'Timpa, lalu mulai', go])
    this.ask({ head: 'Mulai baru?', text: `Simpanan otomatis yang lama bakal tertimpa: ${a.about.place || 'entah di mana'}, sudah main ${long(a.played)}.${free ? '' : ' Tiga slotnya sudah penuh. Kalau sayang, taruh dulu lewat Simpanan.'}`, does, risky: !free })
  }
  private quit() {
    const s = this.h.saves, why = this.h.hold?.() ?? '', out = () => { this.back.clear(); this.show(['title']) }; let r: Result | null = null; if (!why) r = s.write('auto'); if (r?.ok) { out(); return }
    this.ask({ head: 'Ke layar judul?', text: `${why || WHY[r!.why]} Permainan sesudah simpanan terakhir (${ago(s.last)}) bakal hilang.`, does: [['Keluar saja', out]], risky: true })
  }

  private pSaves() {
    const s = this.h.saves, play = !this.title, why = play ? this.h.hold?.() ?? '' : '', { body, foot, say } = this.paper('Simpanan', 'Arsip Kegiatan Warga<br>disimpan di browser ini'), again = (t: string) => { const f = document.activeElement as HTMLElement, r = f?.dataset.r, c = f?.dataset.c; this.build(); (this.box.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`) ?? this.spots()[0])?.focus(); this.note(t) }
    s.cards().forEach((c, i) => {
      const l = el('div', 'line'), t = el('div'), acts = el('div', 'acts'), has = c.state === 'good' || c.state === 'mended', n = SLOT[c.slot]; t.append(el('b', '', c.state === 'empty' ? `${n}: kosong` : c.state === 'broken' ? `${n}: rusak` : `${n}: ${c.about.place || 'entah di mana'}`)); if (has) t.append(el('small', '', `Jam ${clock(c.about.hour)}, ${rp(c.about.money)}, main ${long(c.played)}. Disimpan ${ago(c.when)}.${c.state === 'mended' ? ' Agak rusak, nanti dibenahi.' : c.older ? ' Yang terakhir rusak, ini yang sebelumnya.' : ''}`)); else t.append(el('small', '', c.state === 'newer' ? WHY.newer : c.state === 'broken' ? 'Tidak bisa dibaca. Boleh ditimpa.' : c.slot === 'auto' ? 'Terisi sendiri tiap semenit.' : 'Belum ada isinya.'))
      acts.append(this.btn('Muat', i, 0, () => { const f = () => this.load(c.slot); if (play && Date.now() - s.last > 45e3) this.ask({ head: `Muat ${n}?`, text: `Permainan sekarang ditinggal. Terakhir disimpan ${ago(s.last)}.`, does: [['Muat', f]], risky: true }); else f() }, has ? '' : c.state === 'newer' ? WHY.newer : 'Belum ada yang bisa dimuat di situ.'))
      if (play && c.slot !== 'auto') acts.append(this.btn('Simpan', i, 1, () => { const f = () => { const r = s.write(c.slot); if (this.pages[this.pages.length - 1] === 'ask') this.leave(); again(r.ok ? `Tersimpan di ${n}.` : WHY[r.why]) }; if (has) this.ask({ head: `Timpa ${n}?`, text: `Isinya sekarang: ${c.about.place || 'entah di mana'}, main ${long(c.played)}, disimpan ${ago(c.when)}.`, does: [['Timpa', f]], risky: true }); else f() }, why || (c.state === 'newer' ? WHY.newer : '')))
      acts.append(this.btn('Ekspor', i, 2, () => { const x = s.export(c.slot); if (x) { this.give(x, c); this.note('Berkasnya sudah dibuat. Cek unduhan.') } }, c.state === 'empty' || c.state === 'broken' ? 'Tidak ada yang bisa diekspor.' : '')); l.append(t, acts); body.append(l)
    })
    const f = el('input'); f.type = 'file'; f.accept = '.txt,text/plain'; f.hidden = true; f.addEventListener('change', () => { const q = f.files?.[0]; f.value = ''; if (q) void this.take(q) }); if (play) foot.append(this.btn('Ekspor yang sekarang', 9, 0, () => { this.give(s.exportNow(), null); this.note('Berkasnya sudah dibuat. Cek unduhan.') }, why)); foot.append(this.btn('Impor dari berkas', 9, 1, () => f.click()), this.btn('Kembali', 9, 2, () => this.leave()), f)
    say.textContent = this.standing = !s.store.lasting ? 'Browser ini tidak mau menyimpan. Isinya hilang kalau halaman ditutup, jadi ekspor dulu.' : why && play ? why : ''
  }
  private give(text: string, c: Card | null) { const d = new Date(c?.when || Date.now()), p = (n: number) => String(n).padStart(2, '0'), a = el('a'), u = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.href = u; a.download = `cunramor-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000) }
  private async take(q: File) { if (q.size > 2e6) { this.note(WHY.foreign); return } const text = await q.text().catch(() => ''), r = this.h.saves.inspect(text); if (this.pages[this.pages.length - 1] !== 'saves') return; if (!r.ok || !r.card) { this.note(WHY[r.why]); return } this.file = { text, card: r.card }; this.into('import') }
  private pImport() {
    const s = this.h.saves, q = this.file!, { body, foot } = this.paper('Taruh di mana?', 'Berkas masuk<br>1 lembar'); const t = el('div', 'text'); t.append(el('p', '', `Isinya: ${q.card.about.place || 'entah di mana'}, jam ${clock(q.card.about.hour)}, ${rp(q.card.about.money)}, main ${long(q.card.played)}.${q.card.state === 'mended' ? ' Berkasnya agak rusak atau pernah diubah, nanti dibenahi.' : ''}`)); body.append(t)
    s.cards().filter(c => c.slot !== 'auto').forEach((c, i) => { const l = el('div', 'line'), d = el('div'); d.append(el('b', '', SLOT[c.slot]), el('small', '', c.state === 'empty' ? 'Kosong.' : c.state === 'broken' ? 'Rusak, boleh ditimpa.' : `Ada isinya: ${c.about.place || 'entah di mana'}, main ${long(c.played)}.`)); const free = c.state === 'empty' || c.state === 'broken', b = this.btn(free ? 'Taruh di sini' : 'Timpa', i, 0, () => { const r = s.keep(c.slot, q.text); this.leave(); this.build(); this.note(r.ok ? `Masuk ke ${SLOT[c.slot]}.` : WHY[r.why]) }, c.state === 'newer' ? WHY.newer : ''); if (free) b.dataset.first = ''; l.append(d, b); body.append(l) }); const n = this.btn('Nggak jadi', 9, 0, () => this.leave()); n.dataset.first = ''; foot.append(n)
  }

  private pSettings() {
    const s = this.h.settings, { body, foot } = this.paper('Pengaturan', 'Permohonan Perubahan<br>langsung disetujui'); let r = 0; const all: (() => void)[] = [], Q: Quality[] = ['otomatis', 'rendah', 'sedang', 'tinggi'], up = (t: string) => t[0].toUpperCase() + t.slice(1)
    const row = (name: string, small: string, show: () => string, step: (d: number) => void) => { const l = el('div', 'line'), t = el('div'), b = this.spot(el('div', 'step'), r++), v = el('span'), less = el('i', '', '‹'), more = el('i', '', '›'), draw = () => { v.textContent = show(); b.setAttribute('aria-valuetext', v.textContent) }, f = (d: number) => { step(d); for (const q of all) q() /* one row can change what another says */ }; all.push(draw); b.tabIndex = 0; b.setAttribute('role', 'spinbutton'); b.setAttribute('aria-label', name); t.append(el('b', '', name), el('small', '', small)); b.append(less, v, more); this.steps.set(b, f); b.addEventListener('click', e => f(e.target === less ? -1 : 1)); draw(); l.append(t, b); body.append(l) }
    row('Gambar', 'Otomatis turun sendiri kalau mulai patah-patah.', () => (s.now.quality === 'otomatis' ? `Otomatis: ${s.level}` : up(s.now.quality)), d => s.set('quality', Q[(Q.indexOf(s.now.quality) + d + 4) % 4]))
    row('Suara', `Tombol ${this.h.keys.name('mute')} mematikan semuanya.`, () => (s.now.mute || !s.now.volume ? 'Mati' : `${s.now.volume} dari 10`), d => { const was = s.now.mute; s.set('mute', false); s.set('volume', clamp(s.now.volume + (was ? 0 : d), 0, 10)) })
    row('Kecepatan mouse', 'Berlaku juga untuk trackpad. 10 itu biasa.', () => String(s.now.mouse), d => s.set('mouse', clamp(s.now.mouse + d, 1, 20)))
    row('Guncangan kamera', 'Waktu mendarat, tabrakan, dan kena pukul.', () => ['Mati', 'Sedikit', 'Setengah', 'Hampir penuh', 'Penuh'][s.now.shake], d => s.set('shake', clamp(s.now.shake + d, 0, 4)))
    row('Blur kamera', 'Yang jauh dan yang tidak penting jadi buram, kayak film.', () => ['Mati', 'Halus', 'Dramatis'][s.now.lens] + (s.now.lens && !s.picture.lens ? ', mati di gambar rendah' : ''), d => s.set('lens', (s.now.lens + d + 3) % 3))
    row('Silau matahari', 'Kalau kamera pas menghadap matahari.', () => (s.now.glare ? 'Nyala' : 'Mati'), () => s.set('glare', !s.now.glare))
    row('Tangkis dan bidik', 'Sekali tekan lebih enak untuk trackpad.', () => (s.now.latch ? 'Sekali tekan' : 'Tahan'), () => s.set('latch', !s.now.latch)); row('Tulisan', 'Untuk layar kecil atau mata yang capek.', () => (s.now.big ? 'Besar' : 'Biasa'), () => s.set('big', !s.now.big))
    foot.append(this.btn('Kembalikan semua', 9, 0, () => { s.reset(); this.build(); this.note('Kembali seperti awal. Tombol tidak ikut berubah.') }), this.btn('Kembali', 9, 1, () => this.leave()))
  }

  private pKeys() {
    const k = this.h.keys, { body, foot } = this.paper('Tombol', 'Enter atau klik untuk ganti<br>Delete untuk mengosongkan'), t = el('table'), groups: Group[] = ['Jalan', 'Berkelahi', 'Berkendara', 'Umum', 'Di menu dan peta']; let r = 0; if (this.h.dev?.length) groups.push('Menu pengembang')
    for (const g of groups) {
      const h = el('tr'); for (const n of [g, 'Tombol', 'Cadangan', 'Mouse', 'Trackpad']) h.append(el('th', '', n)); t.append(h); for (const q of GESTURES) if (q.group === g) { const l = el('tr'); for (const n of [q.name, '', '', q.mouse, q.pad]) l.append(el('td', '', n)); t.append(l) }
      for (const a of ALL) { const A = ACTIONS[a]; if (A.group !== g || (a === 'dev' && !this.h.dev?.length)) continue; const l = el('tr'); l.append(el('td', '', A.name)); for (const p of [0, 1, 2] as const) { const d = el('td'), c = k.get(a, p); if ('fixed' in A) { const f = p ? c : A.keys.length > 2 ? `${cap(A.keys[0])} sampai ${cap(A.keys[A.keys.length - 1])}` : cap(c); if (c && !(p === 1 && A.keys.length > 2)) d.append(el('span', 'cell fix', p ? cap(f) : f)) } else { const b = this.spot(el('button', c ? 'cell' : 'cell none', c ? cap(c) : '–'), r, p); b.type = 'button'; b.dataset.a = a; b.dataset.p = String(p); b.setAttribute('aria-label', `${A.name}, ${['tombol', 'cadangan', 'mouse'][p]}: ${c ? cap(c) : 'kosong'}`); b.addEventListener('click', () => this.catch(a, p, b)); d.append(b) } l.append(d) } l.append(el('td', '', pad(k.get(a, 2)))); t.append(l); if (!('fixed' in A)) r++ }
    }
    body.append(t); foot.append(this.btn('Kembalikan semua', 99, 0, () => { k.reset(); this.h.settings.set('keys', k.changed()); this.build(); this.note('Tombol kembali seperti awal.') }), this.btn('Kembali', 99, 1, () => this.leave()))
  }
  private catch(a: Action, p: Place, e: HTMLElement) { this.catching = { a, p, e }; e.className = 'cell wait'; e.textContent = p === 2 ? 'Klik...' : 'Tekan...'; this.note(p === 2 ? 'Klik tombol mouse yang baru. Esc untuk batal.' : 'Tekan tombol yang baru. Esc untuk batal.') }
  private caught(code: string) { const c = this.catching!; this.catching = null; if (code === 'Escape') { this.changed({ ok: false, text: 'Batal.' }); return } this.changed(this.h.keys.change(c.a, c.p, code)) }
  private changed(r: { ok: boolean; text: string }) { const f = document.activeElement as HTMLElement, top = this.box.querySelector('.body')?.scrollTop ?? 0, a = f?.dataset.a, p = f?.dataset.p; if (r.ok) this.h.settings.set('keys', this.h.keys.changed()); this.build(); const b = this.box.querySelector('.body'); if (b) b.scrollTop = top; this.box.querySelector<HTMLElement>(`[data-a="${a}"][data-p="${p}"]`)?.focus({ preventScroll: true }); this.note(r.text) }
  /** A mouse button while a new one is being asked for. */
  private button = (e: MouseEvent) => { if (!this.catching) return; e.preventDefault(); e.stopImmediatePropagation(); const stop = (q: Event) => { q.preventDefault(); q.stopImmediatePropagation() }; addEventListener('click', stop, { capture: true, once: true }); addEventListener('auxclick', stop, { capture: true, once: true }); addEventListener('mouseup', () => setTimeout(() => { removeEventListener('click', stop, true); removeEventListener('auxclick', stop, true) }, 60), { capture: true, once: true }); this.caught(`Mouse${e.button}`) }

  private pCredits() {
    const { body, foot } = this.paper('Kredit', 'Daftar Hadir<br>yang bertanggung jawab'); body.className = 'body text'; const p = (t: string) => { const e = el('p', '', t); body.append(e); return e }
    p('Kota Steenberg, warganya, usahanya, dan partainya karangan. Kalau ada yang mirip, itu namanya kota kecil.'); p('Model, gerakan, gambar, suara, dan tulisan dibuat sendiri lewat kode.'); const m = p('Data peta © OpenStreetMap contributors, lisensi ODbL. '), a = this.spot(el('a', '', 'openstreetmap.org/copyright'), 0); a.href = 'https://www.openstreetmap.org/copyright'; a.target = '_blank'; a.rel = 'noopener noreferrer'; m.append(a); p('Ketinggian: Mapzen/AWS Terrain Tiles.'); p('Digambar dengan three.js.'); const b = this.btn('Kembali', 9, 0, () => this.leave()); b.dataset.first = ''; foot.append(b)
  }

  /* ---------------- big map ---------------- */
  private pMap() {
    const chart = el('div', 'chart'), view = el('div', 'view'), cv = this.spot(el('canvas'), 0), names = el('div', 'names'), S = this.h.sheet(), you = this.h.you(), pins = this.h.pins?.() ?? []; cv.tabIndex = 0; cv.dataset.first = ''; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Peta Kota Steenberg. Panah untuk geser, plus dan minus untuk zoom, Enter untuk pasang tanda.'); view.append(cv)
    names.append(el('h2', '', 'Peta Wisata')); let r = 1; const at = (label: string, color: string, x: number, z: number) => { const b = this.spot(el('button', 'spot'), r++), i = el('i'); i.style.background = color; if (r === 2) i.className = 'you'; b.type = 'button'; b.append(i, el('span', '', label)); b.dataset.x = String(x); b.dataset.z = String(z); b.addEventListener('focus', () => this.look(x, z)); b.addEventListener('click', () => { this.look(x, z); this.flag(x, z) }); names.append(b) }
    at('Kamu di sini', '#d8432f', you.x, you.z); if (pins.length) { names.append(el('p', '', 'Misi')); for (const p of pins) at(p.label, p.color, p.x, p.z) } names.append(el('p', '', 'Tempat penting')); for (const m of S.marks) at(m.label, m.color, m.x, m.z); chart.append(view, names); const k = this.h.keys
    this.box.append(chart, this.foot(`<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> geser <kbd>+</kbd><kbd>−</kbd> zoom <kbd>Enter</kbd> tandai <kbd>C</kbd> posisimu <kbd>Tab</kbd> daftar <kbd>${k.name('map')}</kbd> tutup`)); this.cv = cv; this.vx = you.x; this.vz = you.z; this.size(); this.zoom = Math.max(this.least(), 1.9); this.look(you.x, you.z)
    let from: { x: number; y: number; far: number } | null = null; cv.addEventListener('pointerdown', e => { if (e.button) return; from = { x: e.clientX, y: e.clientY, far: 0 }; cv.setPointerCapture(e.pointerId); cv.focus() }); cv.addEventListener('pointermove', e => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; from.x = e.clientX; from.y = e.clientY; from.far += Math.hypot(dx, dy); this.look(this.vx - dx / this.zoom, this.vz - dy / this.zoom) })
    cv.addEventListener('pointerup', e => { if (from && from.far < 6) { const b = cv.getBoundingClientRect(); this.flag(this.vx + (e.clientX - b.left - b.width / 2) / this.zoom, this.vz + (e.clientY - b.top - b.height / 2) / this.zoom) } from = null }); cv.addEventListener('pointercancel', () => (from = null))
    cv.addEventListener('wheel', e => { e.preventDefault(); const b = cv.getBoundingClientRect(); this.scale(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? .012 : .0026)), e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) }, { passive: false })
  }
  private mapKey(e: KeyboardEvent, a: Action | null) {
    const list = document.activeElement?.classList.contains('spot'); if (a === 'map') { e.preventDefault(); if (!e.repeat) this.leave(); return } if (a === 'hop') { e.preventDefault(); (list ? this.cv : this.box.querySelector<HTMLElement>('.spot'))?.focus(); return }
    if (list && (a === 'up' || a === 'down')) { e.preventDefault(); const l = [...this.box.querySelectorAll<HTMLElement>('.spot')], n = l[(l.indexOf(document.activeElement as HTMLElement) + (a === 'up' ? -1 : 1) + l.length) % l.length]; n.focus(); n.scrollIntoView({ block: 'nearest' }); this.look(Number(n.dataset.x), Number(n.dataset.z)); return }
    if (a === 'up' || a === 'down' || a === 'less' || a === 'more' || a === 'near' || a === 'far') { e.preventDefault(); this.drift.add(e.code) } else if (a === 'me') { const y = this.h.you(); this.look(y.x, y.z) } else if (a === 'ok') { if (list) { if (e.repeat) e.preventDefault(); return } e.preventDefault(); if (!e.repeat) this.flag(this.vx, this.vz) }
  }
  private glide(dt: number) {
    if (this.drift.size) { const k = this.h.keys; let x = 0, z = 0, q = 0; for (const c of this.drift) { const a = k.at(c, 'map'); if (a === 'less') x--; else if (a === 'more') x++; else if (a === 'up') z--; else if (a === 'down') z++; else if (a === 'near') q++; else if (a === 'far') q-- } if (q) this.scale(Math.exp(q * dt * 1.5), 0, 0); const v = (560 * dt) / this.zoom; if (x || z) this.look(this.vx + x * v, this.vz + z * v) } if (this.stale) this.chart()
  }
  /** Zoom at which the whole sheet fits. */
  private least() { const c = this.cv!, S = this.h.sheet(); return Math.min(2, Math.max((c.clientWidth || 1) / (S.x1 - S.x0), (c.clientHeight || 1) / (S.z1 - S.z0))) }
  private look(x: number, z: number) { const S = this.h.sheet(), c = this.cv, w = c ? c.clientWidth / 2 / this.zoom : 0, h = c ? c.clientHeight / 2 / this.zoom : 0, mid = (v: number, a: number, b: number, m: number) => (b - a < 2 * m ? (a + b) / 2 : clamp(v, a + m, b - m)); this.vx = mid(x, S.x0, S.x1, w); this.vz = mid(z, S.z0, S.z1, h); this.stale = true }
  private scale(k: number, px: number, py: number) { const z = clamp(this.zoom * k, this.least(), 5), x = this.vx + px / this.zoom, y = this.vz + py / this.zoom; this.zoom = z; this.look(x - px / z, y - py / z) }
  /** Sets the flag, or takes it away when it stands there already. */
  private flag(x: number, z: number) { const m = this.mark, S = this.h.sheet(); this.mark = m && Math.hypot(m.x - x, m.z - z) * this.zoom < 14 ? null : { x: clamp(x, S.x0, S.x1), z: clamp(z, S.z0, S.z1) }; this.stale = true }
  private size() { const c = this.cv; if (!c) return; const r = Math.min(2, devicePixelRatio || 1), w = c.parentElement!.clientWidth, h = c.parentElement!.clientHeight; c.width = Math.round(w * r); c.height = Math.round(h * r); this.zoom = Math.max(this.zoom, this.least()); this.look(this.vx, this.vz) }
  private chart() {
    this.stale = false; const cv = this.cv!, c = cv.getContext('2d')!, S = this.h.sheet(), r = cv.width / (cv.clientWidth || 1), W = cv.clientWidth, H = cv.clientHeight, k = this.zoom, X = (x: number) => (x - this.vx) * k + W / 2, Y = (z: number) => (z - this.vz) * k + H / 2, big = this.h.settings.now.big ? 1.25 : 1, F = (px: number, w = 600) => `${w} ${Math.round(px * big)}px "Trebuchet MS",Verdana,sans-serif`
    c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = '#cfdaa6'; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high'; if (S.under) { c.save(); c.setTransform(r * k, 0, 0, r * k, r * X(0), r * Y(0)); S.under.draw(c, this.vx - W / 2 / k, this.vz - H / 2 / k, this.vx + W / 2 / k, this.vz + H / 2 / k, k); c.restore() } { const T = S.town ?? S; c.drawImage(S.image, X(T.x0), Y(T.z0), (T.x1 - T.x0) * k, (T.z1 - T.z0) * k) } c.lineJoin = c.lineCap = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'
    // names never lie on top of each other: whoever finds no room waits until you come closer
    const full: [number, number, number, number][] = [], room = (x: number, y: number, w: number, h: number) => !full.some(f => Math.abs(f[0] - x) < f[2] + w && Math.abs(f[1] - y) < f[3] + h), ink = (t: string, x: number, y: number, col: string) => { c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y) }
    const you = this.h.you(), pins = this.h.pins?.() ?? []; full.push([X(you.x), Y(you.z), 14, 14]); for (const p of pins) full.push([X(p.x), Y(p.z) - 12, 13, 16]); for (const m of S.marks) full.push([X(m.x), Y(m.z), 14, 14])
    const tag = (t: string, x: number, y: number, col: string, up = 0) => { c.font = F(14, 700); const w = c.measureText(t).width / 2 + 3, h = 9 * big; for (const [dx, dy] of [[0, 24 + up * 0], [0, -24 - up], [w + 17, -up / 2], [-w - 17, -up / 2]]) if (room(x + dx, y + dy, w, h)) { full.push([x + dx, y + dy, w, h]); ink(t, x + dx, y + dy, col); return } }
    if (S.under && k < .4) { c.font = F(15, 700); for (const d of S.under.districts) { const w = c.measureText(d.name).width / 2 + 3; if (room(X(d.x), Y(d.z), w, 10)) { full.push([X(d.x), Y(d.z), w, 10]); ink(d.name, X(d.x), Y(d.z), '#14604a') } } }
    for (const p of pins) tag(p.label, X(p.x), Y(p.z), '#9c2a18', 14); for (const m of S.marks) if (X(m.x) > -90 && X(m.x) < W + 90 && Y(m.z) > -40 && Y(m.z) < H + 40) tag(m.label, X(m.x), Y(m.z), '#22312b')
    c.font = F(14, 400); for (const s of S.streets ?? []) { // along the straightest stretch in view that is long enough
      const w = c.measureText(s.name).width + 10, n = s.p.length; let b: { x: number; y: number; a: number } | null = null, best = 9; for (let i = 0, j = 1; i < n - 1; i++) {
        const x0 = X(s.p[i][0]), y0 = Y(s.p[i][1]); if (x0 < -w || x0 > W + w || y0 < -w || y0 > H + w) continue; j = Math.max(j, i + 1); while (j < n - 1 && Math.hypot(X(s.p[j][0]) - x0, Y(s.p[j][1]) - y0) < w) j++; const x1 = X(s.p[j][0]), y1 = Y(s.p[j][1]), l = Math.hypot(x1 - x0, y1 - y0), x = (x0 + x1) / 2, y = (y0 + y1) / 2; if (l < w || x < 50 || x > W - 50 || y < 16 || y > H - 16) continue
        let bend = Math.hypot(x - W / 2, y - H / 2) * .004; for (let q = i + 1; q < j; q++) bend = Math.max(bend, Math.abs((X(s.p[q][0]) - x0) * (y1 - y0) - (Y(s.p[q][1]) - y0) * (x1 - x0)) / l); if (bend >= best) continue; let a = Math.atan2(y1 - y0, x1 - x0); if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI
        const cs = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)); if (room(x, y, (w * cs) / 2 + 8 * sn, (w * sn) / 2 + 8 * cs)) { best = bend; b = { x, y, a } }
      }
      if (!b) continue; const cs = Math.abs(Math.cos(b.a)), sn = Math.abs(Math.sin(b.a)); full.push([b.x, b.y, (w * cs) / 2 + 8 * sn, (w * sn) / 2 + 8 * cs]); c.save(); c.translate(b.x, b.y); c.rotate(b.a); ink(s.name, 0, 0, '#5b4a33'); c.restore()
    }
    for (const m of S.marks) { c.save(); c.translate(X(m.x), Y(m.z)); c.scale(1.35, 1.35); c.fillStyle = m.color; c.strokeStyle = '#fffaf0'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 9.5, 0, 7); c.fill(); c.stroke(); c.fillStyle = c.strokeStyle = '#fffaf0'; m.draw(c); c.restore() }
    for (const p of pins) { c.save(); c.translate(X(p.x), Y(p.z)); c.fillStyle = p.color; c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-4, -8, -10, -12, -10, -19); c.arc(0, -19, 10, Math.PI, 0); c.bezierCurveTo(10, -12, 4, -8, 0, 0); c.fill(); c.stroke(); c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(0, -19, 3.6, 0, 7); c.fill(); c.restore() }
    if (this.mark) { c.save(); c.translate(X(this.mark.x), Y(this.mark.z)); c.strokeStyle = '#22312b'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -27); c.stroke(); c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#ffc53d'; c.strokeStyle = '#22312b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(1, -27); c.lineTo(20, -21); c.lineTo(1, -14); c.closePath(); c.fill(); c.stroke(); c.restore() }
    c.save(); c.translate(X(you.x), Y(you.z)); c.rotate(Math.PI - you.a); c.fillStyle = '#d8432f'; c.strokeStyle = '#fffaf0'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -14); c.lineTo(9.5, 10); c.lineTo(0, 5); c.lineTo(-9.5, 10); c.closePath(); c.fill(); c.stroke(); c.restore()
    if (document.activeElement === cv) { c.strokeStyle = '#22312b'; c.lineWidth = 1.6; c.beginPath(); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.moveTo(W / 2 + a * 5, H / 2 + b * 5); c.lineTo(W / 2 + a * 13, H / 2 + b * 13) } c.stroke() }
    // north and a scale
    c.fillStyle = '#14604a'; c.strokeStyle = '#f4f1e6'; c.lineWidth = 2; c.beginPath(); c.arc(W - 32, 32, 17, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(W - 32, 11); c.lineTo(W - 27, 18); c.lineTo(W - 37, 18); c.closePath(); c.fill(); c.font = F(15, 700); c.fillText('U', W - 32, 34); const m = [20, 50, 100, 200, 500, 1000, 2000].find(q => q * k > 70) ?? 2000; c.strokeStyle = '#22312b'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(18, H - 24); c.lineTo(18, H - 18); c.lineTo(18 + m * k, H - 18); c.lineTo(18 + m * k, H - 24); c.stroke(); c.font = F(14, 700); ink(`${m} m`, 18 + (m * k) / 2, H - 32, '#22312b')
  }

  /* ---------------- behind the title ---------------- */
  private fly(dt: number) {
    const slow = calm(), q = SHOTS[slow ? 0 : this.cut], f = this.film, g = this.h.ground; if (!slow) { this.sec += dt; const left = q.sec - this.sec; if (!this.moving) this.veil.classList.toggle('on', left < .4 && left > 0); if (left <= 0) { this.sec = 0; this.cut = (this.cut + 1) % SHOTS.length; this.veil.classList.remove('on'); this.fly(0); return } }
    const u = slow ? .5 : this.sec / q.sec, e = u * u * (3 - 2 * u) * .5 + u * .5, m = (a: readonly number[], i: number) => a[i] + (a[i + 3] - a[i]) * e; for (const [o, a] of [[f.p, q.p], [f.t, q.t]] as const) { o[0] = m(a, 0); o[2] = m(a, 2); o[1] = g(o[0], o[2]) + m(a, 1) } this.shot = f
  }

  /* ---------------- developers ---------------- */
  private devCode(d: DevItem) { return d.code ?? (d.id ? ACTIONS[d.id].keys[0] : '') }
  private toggleDev() { if (this.panel) { this.panel.remove(); this.panel = null; document.body.classList.remove('cm-dev'); return } const p = (this.panel = el('section')); p.id = 'cm-dev'; p.append(el('b', '', 'Menu pengembang')); for (const d of this.h.dev!) { const b = el('button'); b.type = 'button'; b.append(el('kbd', '', cap(this.devCode(d))), d.name ?? (d.id ? ACTIONS[d.id].name : '')); b.addEventListener('click', e => { e.stopPropagation(); d.run(); b.blur(); this.devState() }); p.append(b) } p.append(el('p')); document.body.append(p); document.body.classList.add('cm-dev'); this.devState() }
  private devState() { const p = this.panel; if (!p) return; const s = this.h.settings; p.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', !!this.h.dev![i].on?.())); p.querySelector('p')!.textContent = `Gambar ${s.level}, ${s.ratio.toFixed(2).replace('.', ',')} piksel. ${this.h.keys.name('dev')} menutup ini.` }
  private devKey(e: KeyboardEvent) { if (e.metaKey || e.ctrlKey || e.altKey) return; const d = this.h.dev!.find(q => this.devCode(q) === e.code); if (!d) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { d.run(); this.devState() } }
}
