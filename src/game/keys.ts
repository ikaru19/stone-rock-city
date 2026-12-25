/* ------------------------------------------------------------------ *
 *  KEYS. One table with everything the player can press, by keyboard, *
 *  mouse or trackpad. Nothing is used twice within one situation, and *
 *  the player may change it. The rest of the game asks for an action  *
 *  (`keys.held('forward')`) and never for a key.                      *
 * ------------------------------------------------------------------ */
/** The situations. aim: guard up or pistol raised. map: the big map. dev: the developer panel. */
export type Where = 'foot' | 'aim' | 'drive' | 'menu' | 'map' | 'dev'
export type Group = 'Jalan' | 'Berkelahi' | 'Berkendara' | 'Umum' | 'Di menu dan peta' | 'Menu pengembang'
type Row = { name: string; group: Group; where: readonly Where[]; /** one or two keyboard keys; a fixed row may have more */ keys: readonly string[]; mouse?: string; /** cannot be changed */ fixed?: true; /** works as long as it is down */ hold?: true }
const row = (group: Group, name: string, where: readonly Where[], keys: readonly string[], o: { mouse?: string; fixed?: true; hold?: true } = {}): Row => ({ name, group, where, keys, ...o })
const PLAY = ['foot', 'aim', 'drive'] as const, FIGHT = ['foot', 'aim'] as const, LISTS = ['menu', 'map'] as const, FIX = { fixed: true } as const, HOLD = { hold: true } as const

export const ACTIONS = {
  forward: row('Jalan', 'Maju, atau gas', PLAY, ['KeyW', 'ArrowUp'], HOLD),
  back: row('Jalan', 'Mundur, atau rem', PLAY, ['KeyS', 'ArrowDown'], HOLD),
  left: row('Jalan', 'Kiri', PLAY, ['KeyA', 'ArrowLeft'], HOLD),
  right: row('Jalan', 'Kanan', PLAY, ['KeyD', 'ArrowRight'], HOLD),
  run: row('Jalan', 'Lari, tahan', ['foot'], ['ShiftLeft', 'ShiftRight'], HOLD),
  jog: row('Jalan', 'Lari kecil, atau jalan lagi', ['foot'], ['KeyC']),
  jump: row('Jalan', 'Lompat', ['foot'], ['Space']),
  use: row('Jalan', 'Naik, turun, pesan, duduk', ['foot', 'drive'], ['KeyE']),
  choose: row('Jalan', 'Pilihan lain di warung', ['foot'], ['KeyT']),
  snack: row('Jalan', 'Makan bekal', FIGHT, ['KeyV']),
  strike: row('Berkelahi', 'Pukul, ayun, atau tembak', FIGHT, ['KeyF'], { mouse: 'Mouse0', hold: true }),
  guard: row('Berkelahi', 'Tangkis, atau bidik', FIGHT, ['KeyZ'], { mouse: 'Mouse2', hold: true }),
  dodge: row('Berkelahi', 'Menghindar, sambil menangkis', ['aim'], ['Space']),
  next: row('Berkelahi', 'Ganti senjata, tahan untuk memilih', FIGHT, ['KeyQ']),
  slots: row('Berkelahi', 'Pilih senjata langsung', FIGHT, ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'], FIX),
  away: row('Berkelahi', 'Simpan senjata', FIGHT, ['KeyX']),
  pick: row('Berkelahi', 'Ambil, atau taruh', FIGHT, ['KeyG']),
  reload: row('Berkelahi', 'Isi peluru', FIGHT, ['KeyR']),
  brake: row('Berkendara', 'Rem tangan', ['drive'], ['Space'], HOLD),
  horn: row('Berkendara', 'Klakson', ['drive'], ['KeyF']),
  map: row('Umum', 'Peta besar', [...PLAY, 'map'], ['KeyM']),
  radar: row('Umum', 'Lebarkan peta kecil', PLAY, ['KeyN']),
  yield: row('Umum', 'Menyerah ke petugas, tahan', PLAY, ['KeyJ'], HOLD),
  mute: row('Umum', 'Suara mati, atau nyala', PLAY, ['KeyB']),
  hide: row('Umum', 'Sembunyikan tampilan', PLAY, ['KeyH']),
  pause: row('Umum', 'Jeda, atau mundur di menu', [...PLAY, ...LISTS, 'dev'], ['Escape', 'KeyP'], FIX),
  dev: row('Umum', 'Menu pengembang', [...PLAY, 'dev'], ['Backquote', 'F2']),
  up: row('Di menu dan peta', 'Ke atas', LISTS, ['ArrowUp', 'KeyW'], FIX),
  down: row('Di menu dan peta', 'Ke bawah', LISTS, ['ArrowDown', 'KeyS'], FIX),
  less: row('Di menu dan peta', 'Ke kiri, atau kurangi', LISTS, ['ArrowLeft', 'KeyA'], FIX),
  more: row('Di menu dan peta', 'Ke kanan, atau tambah', LISTS, ['ArrowRight', 'KeyD'], FIX),
  ok: row('Di menu dan peta', 'Pilih. Di peta: pasang tanda', LISTS, ['Enter', 'Space'], { mouse: 'Mouse0', fixed: true }),
  hop: row('Di menu dan peta', 'Pindah bagian', LISTS, ['Tab'], FIX),
  near: row('Di menu dan peta', 'Peta: dekatkan', ['map'], ['Equal', 'NumpadAdd'], FIX),
  far: row('Di menu dan peta', 'Peta: jauhkan', ['map'], ['Minus', 'NumpadSubtract'], FIX),
  me: row('Di menu dan peta', 'Peta: ke posisimu', ['map'], ['KeyC'], FIX),
  dawn: row('Menu pengembang', 'Pagi', ['dev'], ['Digit1'], FIX),
  noon: row('Menu pengembang', 'Siang', ['dev'], ['Digit2'], FIX),
  dusk: row('Menu pengembang', 'Sore', ['dev'], ['Digit3'], FIX),
  night: row('Menu pengembang', 'Malam', ['dev'], ['Digit4'], FIX),
  rain: row('Menu pengembang', 'Hujan', ['dev'], ['KeyR'], FIX),
  fly: row('Menu pengembang', 'Kamera bebas', ['dev'], ['KeyV'], FIX),
} satisfies Record<string, Row>
export type Action = keyof typeof ACTIONS
export const ALL = Object.keys(ACTIONS) as Action[]
const A: Record<Action, Row> = ACTIONS
/** What moves instead of being pressed: mouse, trackpad. Shown on the help page, cannot be changed. */
export const GESTURES: readonly { name: string; group: Group; mouse: string; pad: string }[] = [{ name: 'Putar kamera', group: 'Jalan', mouse: 'Gerakkan', pad: 'Geser satu jari' }, { name: 'Kamera dekat, jauh', group: 'Jalan', mouse: 'Roda', pad: 'Geser dua jari' }, { name: 'Ganti senjata sambil membidik', group: 'Berkelahi', mouse: 'Roda', pad: 'Geser dua jari' }, { name: 'Geser peta', group: 'Di menu dan peta', mouse: 'Seret', pad: 'Tekan, geser' }, { name: 'Peta dekat, jauh', group: 'Di menu dan peta', mouse: 'Roda', pad: 'Cubit' }]

/* ---------------- names on the caps ---------------- */
const CAPS: Record<string, string> = {
  Space: 'Spasi', Enter: 'Enter', Tab: 'Tab', Escape: 'Esc', Backspace: 'Hapus', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', ShiftLeft: 'Shift kiri', ShiftRight: 'Shift kanan', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Backquote: '`', Minus: '−', Equal: '+', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '<', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num /', NumpadDecimal: 'Num ,', NumpadEnter: 'Num Enter',
  Mouse0: 'Klik kiri', Mouse1: 'Klik roda', Mouse2: 'Klik kanan', Mouse3: 'Tombol samping', Mouse4: 'Tombol samping 2',
}
/** The same button on a trackpad; the others do not exist there. */
const PADS: Record<string, string> = { Mouse0: 'Klik', Mouse2: 'Klik dua jari' }
/** What is printed on a key. '' when we do not know it. */
export const cap = (code: string) => CAPS[code] ?? (/^Key[A-Z]$/.test(code) ? code[3] : /^Digit\d$/.test(code) ? code[5] : /^Numpad\d$/.test(code) ? `Num ${code[6]}` : /^F([1-9]|1\d)$/.test(code) ? code : '')
export const pad = (code: string) => PADS[code] ?? ''
/** Belongs to the browser or behaves differently on every computer. */
const TAKEN = /^(Escape|Meta.*|OS.*|Control.*|Alt.*|CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Pause|F1|F3|F5|F6|F7|F1[0-9])$/
/** The first word or two of a name, for messages. */
const brief = (a: Action) => A[a].name.split(',')[0]
const isMouse = (c: string) => c.startsWith('Mouse')

/** 0 and 1: keyboard, 2: mouse. */
export type Place = 0 | 1 | 2
export type Change = { ok: boolean; /** for the player */ text: string }
type Bound = [string, string, string]
const start = (a: Action): Bound => [A[a].keys[0] ?? '', A[a].keys[1] ?? '', A[a].mouse ?? '']
const share = (a: Action, b: Action) => A[a].where.some(w => A[b].where.includes(w))

export class Keys {
  /** Physically down right now, by code. Tests may add to it. */ readonly down = new Set<string>()
  /** Set by the host every frame. */ where: Where = 'foot'
  /** Guard and aim: press once for on, once more for off. */ latch = false
  /** True while the mouse belongs to the game, so that the click that catches the mouse is not a punch. */ caught: () => boolean = () => !!document.pointerLockElement
  /** Hears every key first, already turned into the standard key of its action. True: it was for somebody else, for example a conversation. */ first: ((code: string) => boolean) | null = null
  /** Names of the buttons on a touch screen, while there are any: sentuh.ts */ sebut: Partial<Record<Action, string>> | null = null
  private on2 = false; private asleep = false; private bound = {} as Record<Action, Bound>; private by = new Map<string, Action[]>(); private fresh = new Set<Action>(); private ears = new Map<Action, (() => void)[]>()
  constructor(saved?: unknown) { this.restore(saved) }

  /** Starts listening. `el`: the picture; the right mouse button must not open the browser's menu there. */
  listen(el: HTMLElement) {
    addEventListener('keydown', this.press); addEventListener('keyup', e => { this.down.delete(e.code); if (e.code.startsWith('Meta')) this.clear() }); addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => this.clear())
    // mouse events, not pointer events: with one button already down a second one only shows up here
    addEventListener('mousedown', e => { if (this.asleep || !this.caught()) return; if (e.button) e.preventDefault(); this.push(`Mouse${e.button}`, false) }); addEventListener('mouseup', e => { if (e.button > 2 && this.down.has(`Mouse${e.button}`)) e.preventDefault(); this.down.delete(`Mouse${e.button}`) })
    addEventListener('contextmenu', e => { if (e.target === el || document.pointerLockElement) e.preventDefault() })
  }
  private press = (e: KeyboardEvent) => {
    if (e.code.startsWith('Meta')) { this.clear(); return } // on a Mac the other keys never report back while Cmd is down
    if (this.asleep || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as Element | null)?.tagName ?? '')) return; if (!e.repeat && this.first?.(this.plain(e.code))) { e.preventDefault(); return } if (this.push(e.code, e.repeat)) e.preventDefault()
  }
  /** Also for a gamepad or a test. True when the key means something here. */
  push(code: string, repeat = false) {
    this.down.add(code); const a = this.at(code); if (!a) return false; if (repeat) return true; if (a === 'guard' && this.latch) this.on2 = !this.on2; if (a === 'away') this.on2 = false; this.fresh.add(a); const f = this.ears.get(a); if (f) for (const g of f) g(); return true
  }
  /** The action a key has in this situation. */
  at(code: string, where = this.where): Action | null { const l = this.by.get(code); if (l) for (const a of l) if (A[a].where.includes(where)) return a; return null }
  /** Is this key one of those for the action, whatever the situation? */
  is(a: Action, code: string) { return !!code && this.bound[a].includes(code) }

  /** Down right now. */
  held(a: Action) { if (this.asleep || !A[a].where.includes(this.where)) return false; if (a === 'guard' && this.latch) return this.on2; const b = this.bound[a], d = this.down; return d.has(b[0]) || (b[1] !== '' && d.has(b[1])) || (b[2] !== '' && d.has(b[2])) }
  /** Pressed since the last `flush`. */
  pressed(a: Action) { return this.fresh.has(a) }
  /** At the very end of a frame. */
  flush() { if (this.fresh.size) this.fresh.clear() }
  /** Lets go of everything. */
  clear() { this.down.clear(); this.fresh.clear(); this.on2 = false }
  /** Runs at the moment of the press. */
  on(a: Action, f: () => void) { const l = this.ears.get(a) ?? []; l.push(f); this.ears.set(a, l); return () => { l.splice(l.indexOf(f), 1) } }
  /** While a menu is open nothing gets through. */
  get off() { return this.asleep }
  set off(v: boolean) { if (v !== this.asleep) { this.asleep = v; this.clear() } }

  /* ---------------- names for hints ---------------- */
  /** Cap of the first key that is set: keys.name('use') is 'E'. */
  name(a: Action) { const s = this.sebut?.[a]; if (s) return s; const b = this.bound[a]; return cap(b[0] || b[1] || b[2]) }
  /** For texts that still say the key itself: turns the cap from the standard table into the one the player chose. */
  swap(c: string) { for (const a of ALL) if (A[a].where.includes(this.where) && cap(A[a].keys[0]) === c) return this.name(a); return c }
  /** The other way round, for modules that listen for a standard key: what the player pressed as the key it would be in the standard table. '' when that key means nothing any more. */
  plain(code: string) { const a = this.at(code); if (a) { const p = A[a].fixed ? A[a].keys.indexOf(code) : this.bound[a].indexOf(code); return A[a].keys[p] ?? A[a].keys[0] } for (const b of ALL) if (A[b].where.includes(this.where) && A[b].keys.includes(code)) return ''; return code }
  get(a: Action, p: Place) { return this.bound[a][p] }

  /* ---------------- changing them ---------------- */
  private sort() { this.by.clear(); for (const a of ALL) for (const c of A[a].fixed ? [...A[a].keys, A[a].mouse ?? ''] : this.bound[a]) if (c) { const l = this.by.get(c); if (l) l.push(a); else this.by.set(c, [a]) } }
  /** Other actions that already use this key in a situation where `a` works too. */
  clash(a: Action, code: string) { return (this.by.get(code) ?? []).filter(b => b !== a && share(a, b)) }
  /** Gives an action another key. Whoever had it gets the old one in return when that fits. */
  change(a: Action, p: Place, code: string): Change {
    const r = A[a], c = cap(code), old = this.bound[a][p]; if (r.fixed) return { ok: false, text: `${brief(a)} tidak bisa diganti.` }; if (!c) return { ok: false, text: 'Tombol itu tidak dikenal.' }; if (TAKEN.test(code)) return { ok: false, text: `${c || 'Tombol itu'} sudah dipakai browser.` }
    if (isMouse(code) !== (p === 2)) return { ok: false, text: p === 2 ? 'Kolom ini untuk tombol mouse.' : 'Kolom ini untuk tombol keyboard.' }; if (old === code) return { ok: true, text: 'Tetap.' }; const own = this.bound[a].indexOf(code); if (own >= 0) { this.bound[a][own as Place] = old; this.bound[a][p] = code; this.sort(); return { ok: true, text: 'Ditukar tempat.' } }
    const others = this.clash(a, code), moves: [Action, number, string][] = []
    for (const b of others) {
      if (A[b].fixed) return { ok: false, text: `${c} dipakai untuk ${brief(b)}.` }; const i = this.bound[b].indexOf(code), fits = !!old && !others.some(o => o !== b && share(o, b)) && this.clash(b, old).every(o => o === a)
      if (!fits && this.bound[b].filter(Boolean).length < 2) return { ok: false, text: `${c} satu-satunya tombol untuk ${brief(b)}. Ganti yang itu dulu.` }; moves.push([b, i, fits ? old : ''])
    }
    this.bound[a][p] = code; for (const [b, i, k] of moves) this.bound[b][i as Place] = k; this.sort(); const [b, , k] = moves[0] ?? []; return { ok: true, text: !b ? `${brief(a)}: ${c}.` : k ? `${brief(a)}: ${c}. ${brief(b)} pindah ke ${cap(k)}.` : `${brief(a)}: ${c}. ${brief(b)} tinggal ${this.name(b)}.` }
  }
  /** Takes a key away, as long as one is left. */
  drop(a: Action, p: Place): Change { const b = this.bound[a]; if (A[a].fixed) return { ok: false, text: `${brief(a)} tidak bisa diganti.` }; if (!b[p]) return { ok: false, text: 'Memang kosong.' }; if (b.filter(Boolean).length < 2) return { ok: false, text: 'Sisakan satu tombol.' }; b[p] = ''; this.sort(); return { ok: true, text: `${brief(a)}: tinggal ${this.name(a)}.` } }
  reset() { this.restore(null) }
  /** Only what differs from the standard table: this goes into the settings. */
  changed(): Record<string, string[]> { const o: Record<string, string[]> = {}; for (const a of ALL) if (this.bound[a].join() !== start(a).join()) o[a] = [...this.bound[a]]; return o }
  /** Reads what `changed` wrote. Anything unknown, forbidden or double falls back to the standard keys. Returns how many did. */
  restore(v: unknown) {
    for (const a of ALL) this.bound[a] = start(a); let bad = 0; const o = typeof v === 'object' && v && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
    for (const k of Object.keys(o)) { const a = k as Action, l = o[k]; if (!Object.hasOwn(A, k) || A[a].fixed || !Array.isArray(l) || l.length !== 3 || !l.some(Boolean) || l.some((c, i) => c !== '' && (typeof c !== 'string' || !cap(c) || TAKEN.test(c) || isMouse(c) !== (i === 2)))) { bad++; continue } this.bound[a] = [l[0], l[1], l[2]] }
    for (let n = 0; n < ALL.length; n++) { this.sort(); const a = ALL.find(q => this.bound[q].join() !== start(q).join() && this.bound[q].some(c => c && this.clash(q, c).length)); if (!a) break; this.bound[a] = start(a); bad++ } this.sort(); return bad
  }
}
