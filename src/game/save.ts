/* ------------------------------------------------------------------ *
 *  SAVES. One automatic place and three slots in the browser's own    *
 *  storage. Every place keeps two copies and always writes over the   *
 *  older one, so a write that goes wrong never costs a working save.  *
 *  A save is plain text, one line per part, each line with its own    *
 *  check sum: a damaged line costs that part and not the whole game.  *
 * ------------------------------------------------------------------ */

/** Raise it when the shape of a part changes, and add a step to MOVES. */
export const VERSION = 1
/** How to bring parts from version n to n + 1: `{ 1: p => { p.player.money ??= 0 } }`. */
export const MOVES: Moves = {}
export type Moves = Record<number, (parts: Record<string, any>) => void>

/* ---------------- what may be in a part ---------------- */
/** Takes anything, always gives back something usable, and reports what had to be mended. */
export type Check<T> = (v: unknown, bad: () => void) => T
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** A number between lo and hi. Out of range is pulled back in, anything else becomes `def`. */
export const num = (def: number, lo = -Infinity, hi = Infinity): Check<number> => (v, bad) => { if (typeof v !== 'number' || !Number.isFinite(v)) { bad(); return def } if (v < lo || v > hi) { bad(); return Math.min(hi, Math.max(lo, v)) } return v }
export const whole = (def: number, lo = 0, hi = 2 ** 53): Check<number> => { const f = num(def, lo, hi); return (v, bad) => { const n = f(v, bad), r = Math.round(n); if (r !== n) bad(); return r } }
export const yes = (def = false): Check<boolean> => (v, bad) => { if (typeof v === 'boolean') return v; bad(); return def }
export const text = (def = '', max = 200): Check<string> => (v, bad) => { if (typeof v === 'string' && v.length <= max) return v; bad(); return def }
/** One of a fixed set of words. */
export const one = <T extends string>(def: T, all: readonly T[]): Check<T> => (v, bad) => { if (all.includes(v as T)) return v as T; bad(); return def }
/** Null stays null, and anything unusable becomes null as well. */
export const maybe = <T>(of: Check<T>): Check<T | null> => (v, bad) => { if (v === null) return null; if (v === undefined) { bad(); return null } let ok = true; const r = of(v, () => (ok = false)); if (!ok) bad(); return ok ? r : null }
/** Entries that cannot be used are left out. */
export const list = <T>(of: Check<T>, max = 500): Check<T[]> => (v, bad) => { if (!Array.isArray(v)) { bad(); return [] } if (v.length > max) bad(); const o: T[] = []; for (const e of v.slice(0, max)) { let ok = true; const r = of(e, () => (ok = false)); if (ok) o.push(r); else bad() } return o }
/** Free names with one kind of value, for example what happened in the story. */
export const book = <T>(of: Check<T>, max = 2000): Check<Record<string, T>> => (v, bad) => { const o: Record<string, T> = {}; if (!obj(v)) { bad(); return o } let n = 0; for (const k of Object.keys(v)) { if (k === '__proto__' || ++n > max) { bad(); continue } let ok = true; const r = of(v[k], () => (ok = false)); if (ok) o[k] = r; else bad() } return o }
/** A set of named fields. Missing ones get their own default, unknown ones are dropped. */
export const rec = <T extends object>(f: { [K in keyof T]: Check<T[K]> }): Check<T> => (v, bad) => { const s = obj(v) ? v : {}, o = {} as T; if (!obj(v)) bad(); for (const k in f) o[k] = f[k](s[k], bad); return o }

/** For a module that looks after its own record: whatever was written, or null for a new game. */
export const raw: Check<unknown> = (v, bad) => { if (v === undefined) { bad(); return null } return v }

/** What one module wants to keep. The defaults of `check` are also how a new game starts. `set` may answer false: could not use it. */
export type Part<T = any> = { check: Check<T>; get(): T; set(v: T): unknown }
export const part = <T>(check: Check<T>, get: () => T, set: (v: T) => unknown): Part<T> => ({ check, get, set })

/* ---------------- where it is kept ---------------- */
export type Store = { get(k: string): string | null; /** false when there was no room */ set(k: string, v: string): boolean; remove(k: string): void; /** false: only until this page closes */ lasting: boolean }
export const memory = (max = Infinity): Store => { const m = new Map<string, string>(), size = (but: string) => { let n = 0; for (const [k, v] of m) if (k !== but) n += k.length + v.length; return n }; return { lasting: false, get: k => m.get(k) ?? null, set: (k, v) => { if (size(k) + k.length + v.length > max) return false; m.set(k, v); return true }, remove: k => { m.delete(k) } } }
/** The browser's storage, or plain memory when the browser does not allow it. */
export const browser = (): Store => {
  try { const s = localStorage, k = 'cunramor:tes'; let room = true; try { s.setItem(k, '1'); s.removeItem(k) } catch (e) { if (!s.length) throw e; room = false } // full is not the same as forbidden
    void room; return { lasting: true, get: q => { try { return s.getItem(q) } catch { return null } }, set: (q, v) => { try { s.setItem(q, v); return s.getItem(q) === v } catch { return false } }, remove: q => { try { s.removeItem(q) } catch { /* nothing to lose */ } } } } catch { return memory() }
}

/* ---------------- the text ---------------- */
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const sum = (s: string) => { let c = 0xffffffff; for (let i = 0; i < s.length; i++) { const u = s.charCodeAt(i); c = TABLE[(c ^ u) & 255] ^ (c >>> 8); c = TABLE[(c ^ (u >> 8)) & 255] ^ (c >>> 8) } return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0') }
const HEAD = 'CunRaMor simpanan', LINE = /^#([\w-]{1,40}) ([0-9a-f]{8}) (.*)$/
export type About = { place: string; /** 0 to 24 */ hour: number; money: number }
type Info = { /** counts up with every write */ n: number; /** ms */ when: number; /** which new game this belongs to */ run: string; /** seconds */ played: number; about: About }
const INFO = rec<Info>({ n: whole(0), when: whole(0), run: text('', 40), played: num(0, 0, 1e9), about: rec<About>({ place: text('Entah di mana', 80), hour: num(7, 0, 24), money: num(0) }) })
type Raw = { v: number; info: Info; parts: Record<string, unknown>; /** every line is exactly as it was written */ whole: boolean }
const compose = (v: number, info: Info, parts: Record<string, unknown>) => { const l = [`${HEAD} ${v}`], put = (k: string, o: unknown) => { const s = JSON.stringify(o); l.push(`#${k} ${sum(k + s)} ${s}`) }; put('info', info); for (const k in parts) put(k, parts[k]); l.push(`#selesai ${l.length - 1} ${sum(l[0])}`); return l.join('\n') + '\n' }
function dissect(s: string | null): Raw | null {
  if (!s) return null; const l = s.replace(/^\uFEFF/, '').split(/\r?\n/), h = l[0].match(/^CunRaMor simpanan (\d{1,6})\s*$/); if (!h) return null
  const parts: Record<string, unknown> = {}; let ok = true, n = 0, end = false, info: unknown; for (const q of l.slice(1)) { if (!q) continue; const e = q.match(/^#selesai (\d+) (\w+)$/); if (e) { end = +e[1] === n && e[2] === sum(l[0].trimEnd()); continue } n++; const m = q.match(LINE); if (!m) { ok = false; continue } if (sum(m[1] + m[3]) !== m[2]) ok = false; try { const o = JSON.parse(m[3]); if (m[1] === 'info') info = o; else if (m[1] !== '__proto__') parts[m[1]] = o } catch { ok = false } }
  const fine = INFO(info, () => (ok = false)); return { v: +h[1], info: fine, parts, whole: ok && end }
}

/* ---------------- the saves ---------------- */
export const SLOTS = ['auto', 's1', 's2', 's3'] as const
export type Slot = typeof SLOTS[number]
/** good: complete. mended: some of it was damaged and gets repaired. newer: written by a later version of the game. broken: nothing usable left. */
export type State = 'empty' | 'good' | 'mended' | 'newer' | 'broken'
export type Card = { slot: Slot; state: State; when: number; played: number; about: About; run: string; /** the last write was damaged, this is the one before it */ older: boolean }
export type Why = '' | 'full' | 'newer' | 'broken' | 'empty' | 'foreign' | 'error'
export type Result = { ok: boolean; why: Why; /** parts that had to be repaired or replaced */ mended: number }
export type Taken = Result & { text: string; card: Card | null }
const NOWHERE: About = { place: '', hour: 0, money: 0 }, done = (mended = 0): Result => ({ ok: true, why: '', mended }), no = (why: Why): Result => ({ ok: false, why, mended: 0 })
export type SaveOptions = { store?: Store; version?: number; moves?: Moves; now?: () => number }

export class Saves {
  /** seconds of play in this game; the menu counts them */ played = 0
  /** when this game was last written or read, ms, 0 for never */ last = 0
  /** told about every write: for the small notice in the corner */ onWrite: ((slot: Slot, r: Result) => void) | null = null
  readonly store: Store; private v: number; private moves: Moves; private clock: () => number; private run = ''; private t = 0
  constructor(private parts: Record<string, Part>, private about: () => About, o: SaveOptions = {}) { this.store = o.store ?? browser(); this.v = o.version ?? VERSION; this.moves = o.moves ?? MOVES; this.clock = o.now ?? Date.now; this.run = this.name() }
  private name() { return this.clock().toString(36) + Math.floor(Math.random() * 1e6).toString(36) }
  private key(s: Slot, copy: 'a' | 'b') { return `cunramor:${s}:${copy}` }
  /** Both copies, the one to use first: complete before damaged, then the newest. */
  private copies(s: Slot) { const c = (['a', 'b'] as const).map(k => { const text = this.store.get(this.key(s, k)); return { k, text, raw: dissect(text) } }), rank = (r: Raw | null) => (r ? (r.whole ? 2 : Object.keys(r.parts).length ? 1 : 0) : -1); return c.sort((p, q) => rank(q.raw) - rank(p.raw) || (q.raw?.info.n ?? 0) - (p.raw?.info.n ?? 0)) }
  private card(slot: Slot, r: Raw | null, any: boolean, older = false): Card { const bare = r && !Object.keys(r.parts).length, state: State = !r || bare ? (any ? 'broken' : 'empty') : r.whole ? (r.v > this.v ? 'newer' : 'good') : 'mended'; return { slot, state, when: r?.info.when ?? 0, played: r?.info.played ?? 0, about: r?.info.about ?? NOWHERE, run: r?.info.run ?? '', older } }
  /** Where the running game is, for the pause page. */
  here() { return this.about() }
  look(slot: Slot): Card { const [a, b] = this.copies(slot); return this.card(slot, a.raw, !!(a.text || b.text), !!b.raw && !b.raw.whole && b.raw.info.n > (a.raw?.info.n ?? 0)) }
  cards() { return SLOTS.map(s => this.look(s)) }
  /** The newest one that can be played. */
  newest(): Card | null { let b: Card | null = null; for (const c of this.cards()) if ((c.state === 'good' || c.state === 'mended') && (!b || c.when > b.when)) b = c; return b }
  /** Is the automatic save also in one of the slots, so that it may be written over? */
  kept() { const a = this.look('auto'); if (a.state === 'empty' || a.state === 'broken') return true; return SLOTS.some(s => { if (s === 'auto') return false; const c = this.look(s); return c.state === 'good' && c.run === a.run && c.played >= a.played - 1 }) }

  /** Text of the game as it is right now. What a module cannot deliver is taken from the last save. */
  private compose(n: number) {
    const o: Record<string, unknown> = {}; let old: Raw | null | undefined; for (const k in this.parts) { const p = this.parts[k]; try { let hurt = false; o[k] = p.check(JSON.parse(JSON.stringify(p.get()) ?? 'null'), () => (hurt = true)); if (hurt) console.warn(`Simpan: isi bagian ${k} aneh, sudah dibenahi`) } catch (e) { console.warn(`Simpan: bagian ${k} dilewati`, e); old ??= this.copies('auto')[0].raw; o[k] = p.check(old?.parts[k], () => {}) } }
    return compose(this.v, { n, when: this.clock(), run: this.run, played: Math.round(this.played), about: this.about() }, o)
  }
  private put(slot: Slot, make: (n: number) => string): Result {
    const [best, other] = this.copies(slot); if (best.raw && best.raw.v > this.v && best.raw.whole) return no('newer') // a later version wrote this: hands off
    // over the copy we can do without; the best one stays until the new one is really there
    const n = Math.max(best.raw?.info.n ?? 0, other.raw?.info.n ?? 0) + 1, s = make(n); return this.store.set(this.key(slot, best.raw ? other.k : best.k), s) ? done() : no('full')
  }
  /** Writes the game as it is now. */
  write(slot: Slot): Result { let r: Result; try { r = this.put(slot, n => this.compose(n)) } catch (e) { console.warn('Simpan gagal', e); r = no('error') } if (r.ok) this.last = this.clock(); this.onWrite?.(slot, r); return r }
  /** Call every frame while the game runs. Writes by itself once a minute, as soon as `safe` is true. Costs nothing in between. */
  auto(dt: number, safe: () => boolean) { this.played += dt; if ((this.t += dt) < 60 || !safe()) return; this.t = 0; this.write('auto') }
  /** Does the automatic save soon, at the next safe moment: after a mission, a night's sleep, a hospital. */
  soon() { this.t = 60 }

  private apply(r: Raw): number {
    let bad = 0; const p = r.parts; try { for (let v = r.v; v < this.v; v++) this.moves[v]?.(p) } catch (e) { bad++; console.warn('Simpanan lama tidak bisa dibawa penuh', e) }
    for (const k in this.parts) { const q = this.parts[k]; let hurt = false; const v = q.check(p[k], () => (hurt = true)); try { if (q.set(v) === false) hurt = true }  catch (e) { hurt = true; console.warn(`Muat: bagian ${k} gagal, mulai dari awal`, e); try { q.set(q.check(undefined, () => {})) } catch { /* the module cannot even start: nothing more to do here */ } } if (hurt) bad++ } return bad
  }
  /** Puts a saved game back. */
  load(slot: Slot): Result {
    const [a, b] = this.copies(slot), r = a.raw; if (!r || !Object.keys(r.parts).length) return no(a.text || b.text ? 'broken' : 'empty'); if (r.whole && r.v > this.v) return no('newer')
    const bad = this.apply(r); this.run = r.info.run || this.name(); this.played = r.info.played; this.last = r.info.when; this.t = 0; return done(bad)
  }
  /** A new game: every part gets its own defaults. */
  fresh() { this.run = this.name(); this.played = this.last = this.t = 0; this.apply({ v: this.v, info: INFO(null, () => {}), parts: {}, whole: true }) }

  /** Copies one place to another, for example the automatic save to a slot. */
  copy(from: Slot, to: Slot): Result { const s = this.export(from); return s ? this.keep(to, s) : no('empty') }
  /** The text to write into a file. */
  export(slot: Slot): string | null { const a = this.copies(slot)[0]; return a.raw ? a.text : null }
  /** The running game as text, also when the storage is full. */
  exportNow() { return this.compose(1) }
  /** Reads a file and says what is in it. Nothing is written yet. */
  inspect(s: string): Taken { const r = s.length < 2e6 ? dissect(s) : null, card = r && this.card('s1', r, true), why: Why = !r ? 'foreign' : card!.state === 'newer' ? 'newer' : card!.state === 'broken' ? 'broken' : ''; return { ok: !why, why, mended: r && !r.whole ? 1 : 0, text: s, card } }
  /** Puts the text of a file into a slot. */
  keep(slot: Slot, s: string): Result {
    const r = dissect(s); if (!r) return no('foreign'); if (r.whole && r.v > this.v) return no('newer'); if (!Object.keys(r.parts).length) return no('broken')
    const w = this.put(slot, n => compose(Math.min(r.v, this.v), { ...r.info, n }, r.parts)); this.onWrite?.(slot, w); return w
  }
}
