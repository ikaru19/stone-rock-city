import * as THREE from 'three'
import { V3, v3 } from '../util'
import { GLOW, SHEET, Skin } from './mould'
import { Made, make } from './loom'
import { HEMAT } from '../engine/hemat'
import { CAST, KINDS, Kind, VARIANTS } from './kinds'

/* ------------------------------------------------------------------ *
 *  THE WARDROBE: who is made, who is worn, and how much memory that   *
 *  takes. Sheets are 416 px for passers-by and 512 px for the main    *
 *  person of a type. Whoever is not drawn for a while loses the big   *
 *  version and keeps the small one, which needs no texture.           *
 * ------------------------------------------------------------------ */
const MB = 1048576, sizeOf = (px: number) => Math.round((px * px * 16) / 3), PASSER = HEMAT ? 288 : 416, SMALL = HEMAT ? 192 : 256, /** enough paint for the version that is only seen from far away: made in 15 ms instead of 40 */ THIN = 128, HANDS = (globalThis.navigator?.hardwareConcurrency ?? 4) > 7 && !HEMAT ? 2 : 1
export type Wearer = { wear(o: Outfit): void }
/** Paint time and size of what was made, for checks. */
export const costs: Record<string, { shape: number; paint: number; tris: number; verts: number; far: number }> = {}

function geometry(s: Skin) {
  const g = new THREE.BufferGeometry(), put = (n: string, a: THREE.TypedArray, k: number, norm: boolean) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm)); put('position', s.pos, 3, false); put('normal', s.nor, 4, true); if (s.uv) put('uv', s.uv, 2, true); put('color', s.col, 4, true); put('skinIndex', s.si, 4, false); put('skinWeight', s.sw, 4, true)
  g.setIndex(new THREE.BufferAttribute(s.idx, 1)); g.userData.tris = s.idx.length / 3; return g
}
const cloth = (map: THREE.Texture) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: .84, metalness: 0, side: THREE.DoubleSide }); m.color.setScalar(GLOW); wardrobe.finish?.(m); return m }
let FAR: THREE.MeshStandardMaterial | undefined
/** One material for everybody far away. It looks like the others to the graphics card, so nothing has to be compiled for it. */
export function farMaterial() { if (FAR) return FAR; const t = new THREE.DataTexture(new Uint8Array(64).fill(255), 4, 4); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; FAR = cloth(t); FAR.name = 'far'; return FAR }

/** One person's body and clothes, shared by everybody who looks exactly like that. */
export class Outfit {
  near: THREE.BufferGeometry | null = null; far: THREE.BufferGeometry | null = null; mat: THREE.MeshStandardMaterial | null = null; lid: V3 | null = null
  bytes = 0; /** last time the big version was drawn, ms */ used = 0; /** last time it was drawn at all */ seen = 0; /** ordered: 1 the small version, 2 all of it */ asked = 0; /** how many people in town look like this */ people = 0; /** never gives its sheet back: the player */ keep = false; readonly worn = new Set<Wearer>()
  constructor(readonly kind: Kind, readonly v: number) {}
  /** Put a finished person into the cupboard. */
  store(m: Made) {
    const id = `${this.kind}|${this.v}`, g = (this.near = geometry(m.skin)); this.far ??= geometry(m.far); this.lid = v3(...m.lid); const t = new THREE.Texture(m.image); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true
    t.onUpdate = () => { m.image.close(); t.onUpdate = null } // the graphics card has it now
    if (this.mat) this.mat.map = t; else { this.mat = cloth(t); this.mat.name = id } this.bytes = sizeOf(m.px); this.used = performance.now(); this.asked = 0; costs[this.kind] = { shape: m.shape, paint: m.paint, tris: g.userData.tris, verts: m.skin.pos.length / 3, far: this.far.userData.tris }; for (const w of this.worn) w.wear(this)
  }
  /** Only the small version, for whoever is not close to anybody yet. */
  thin(m: Made) { m.image.close(); this.far ??= geometry(m.far); this.lid = v3(...m.lid); if (this.asked === 1) this.asked = 0; for (const w of this.worn) w.wear(this) }
  /** Give the big version back; whoever still wears it changes to the small one. */
  drop() { if (!this.near) return; this.near.dispose(); this.near = null; this.mat!.map!.dispose(); (this.mat!.map!.image as ImageBitmap).close?.(); this.bytes = 0; for (const w of [...this.worn]) w.wear(this); this.worn.clear() }
}
class Wardrobe {
  /** Textures of people never take more than this. */
  limit = (HEMAT ? 26 : 62) * MB
  /** false = whoever is needed is made on the spot (loading, test pages). true = made beside the game, and shown when ready. Set it when play begins. */
  live = false
  /** Loading: whatever the worker has finished goes into the cupboard at once instead of one person for each frame. */
  rush = false
  /** Done to every new material before anybody sees it, for example the light of the street lamps. */
  finish: ((m: THREE.Material) => void) | null = null
  private all = new Map<string, Outfit>(); private hands: { w: Worker; busy: number }[] | null | undefined; private jobs = new Map<number, { o: Outfit; near: boolean; by: { busy: number } }>(); private queue: Outfit[] = []; private no = 0; private inbox: [Outfit, Made, boolean][] = []; /** only without a worker */ private todo: Outfit[] = []; private wait: (() => void)[] = []; private wait2: (() => void)[] = []; private last = 0
  get(kind: Kind, v: number) { const id = `${kind}|${v}`; let o = this.all.get(id); if (!o) this.all.set(id, (o = new Outfit(kind, v))); return o }
  /** Bytes of texture alive now, with mipmaps. */
  get bytes() { let n = 0; for (const o of this.all.values()) n += o.bytes; return n }
  /** For checks: how many people have the big version, the small one, and how many are being made. */
  get count() { let near = 0, far = 0; for (const o of this.all.values()) { near += +!!o.near; far += +!!o.far } return { near, far, making: this.jobs.size + this.queue.length + this.inbox.length + this.todo.length } }
  /** Make room by dropping whoever has not been drawn for longest. Returns the size of sheet that fits, 0 = none. */
  private room(px: number, seen = true) {
    const now = performance.now(); let have = this.bytes; for (const j of this.jobs.values()) if (j.near) have += sizeOf(PASSER); for (const q of this.inbox) if (q[2]) have += sizeOf(PASSER)
    if (seen && have + sizeOf(px) > this.limit) for (const o of [...this.all.values()].filter(o => o.near && !o.keep && now - o.used > 400).sort((a, b) => a.used - b.used)) { have -= o.bytes; o.drop(); if (have + sizeOf(px) <= this.limit) break }
    return have + sizeOf(px) <= this.limit ? px : have + sizeOf(SMALL) <= this.limit + 1.5 * MB ? SMALL : 0
  }
  /** Several can be ordered before the first arrives: whatever is too much goes at once, the newcomer last. It keeps its small version. */
  private trim(o: Outfit) { const max = this.limit + 1.5 * MB; let have = this.bytes; if (have <= max) return; const now = performance.now(); for (const q of [...this.all.values()].filter(q => q.near && !q.keep && q !== o && now - q.used > 400).sort((a, b) => a.used - b.used)) { have -= q.bytes; q.drop(); if (have <= max) return } o.drop() }
  /** Whoever nobody has seen for a while gives its sheet back. */
  sweep(now: number) { if (now - this.last < 2000) return; this.last = now; for (const o of this.all.values()) if (o.near && !o.keep && now - o.used > 20000) o.drop() }
  private size(o: Outfit) { return o.v ? PASSER : SHEET }
  /** Right now, on the page. About 40 ms. */
  now(o: Outfit) { if (o.near) return; const px = this.room(this.size(o)); o.store(make(o.kind, o.v, px || SMALL)) }
  /** The same for a page without a worker, and it keeps to the limit too: no room means the small version stays. */
  private alone(o: Outfit) { o.asked = 0; if (o.near || (o.far && !this.room(this.size(o)))) return; this.now(o); if (this.live) this.trim(o) }
  /** As soon as a worker has time. Without `near` only the version for far away. */
  ask(o: Outfit, near = true) {
    if (o.near || o.asked >= (near ? 2 : 1) || (!near && o.far)) return; const W = this.workers(); /** nobody loses a sheet for somebody behind the camera */ if (near && o.far && !this.room(this.size(o), performance.now() - o.seen < 1000)) return
    const had = o.asked; o.asked = near ? 2 : 1; if (!W) { this.todo.push(o); if (this.todo.length === 1 && !this.inbox.length) this.unpack(); return } if (!had) this.queue.push(o); this.pump()
  }
  /** Hands out work: first whoever stands there and cannot be shown yet, then who is close, and those for later at the end. */
  private pump() {
    const W = this.hands; if (!W) return; for (;;) {
      const h = W.reduce((a, b) => (b.busy < a.busy ? b : a)); /** while the town is built the page has no time to hand out more, so then they get a long list */ if (h.busy >= (this.rush ? 90 : 2) || !this.queue.length) return; let at = 0, best = 9; this.queue.forEach((o, i) => { const p = o.people && !o.far ? (o.keep || o.asked > 1 ? 0 : 1) : o.asked > 1 ? 2 : 3; if (p < best) { best = p; at = i } })
      const o = this.queue.splice(at, 1)[0], near = o.asked > 1, px = near ? this.room(this.size(o), !o.far || performance.now() - o.seen < 1000) || SMALL : THIN, id = ++this.no; this.jobs.set(id, { o, near, by: h }); h.busy++; h.w.postMessage({ id, kind: o.kind, v: o.v, px })
    }
  }
  private workers() {
    if (this.hands !== undefined) return this.hands; try {
      const got = (e: MessageEvent<{ id: number; m: Made }>) => { const j = this.jobs.get(e.data.id); if (!j) return; this.jobs.delete(e.data.id); j.by.busy--; this.inbox.push([j.o, e.data.m, j.near]); this.pump(); if (this.rush) this.unload(); else if (this.inbox.length === 1) this.unpack() }
      // no worker on this browser: carry on without
      const lost = () => { if (!this.hands) return; this.hands = null; const left = [...[...this.jobs.values()].map(j => j.o), ...this.queue]; this.jobs.clear(); this.queue = []; for (const o of left) { o.asked = 0; this.ask(o) } }
      this.hands = Array.from({ length: HANDS }, () => { const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); w.onmessage = got; w.onerror = lost; return { w, busy: 0 } })
    } catch { this.hands = null } return this.hands
  }
  private put([o, m, near]: [Outfit, Made, boolean]) { if (near) { o.store(m); this.trim(o) } else { o.thin(m); if (o.asked > 1) { this.queue.push(o); this.pump() } } } // somebody came close in the meantime: now the whole of it
  private unload() { for (const q of this.inbox.splice(0)) this.put(q); this.idle() }
  private idle() { if (!this.jobs.size && !this.queue.length && !this.inbox.length && !this.todo.length) { for (const r of this.wait) r(); this.wait = [] } if (this.wait2.length && this.shown) { for (const r of this.wait2) r(); this.wait2 = [] } }
  /** One person for each frame, so the picture never waits for a pile of them. */
  private unpack() { /** a sleeping screen draws no frames, but the work still has to end */ const next = (g: () => void) => { let done = false; const h = () => { if (done) return; done = true; g() }; requestAnimationFrame(h); setTimeout(h, 150) }, f = () => { const q = this.inbox.shift(), o = q ? undefined : this.todo.shift(); if (q) this.put(q); else if (o) this.alone(o); if (this.inbox.length || this.todo.length) next(f); this.idle() }; next(f) }
  /** Have these people ready, for example while the game is loading. Without a list: `each` people of every type. */
  warm(list?: { kind: Kind; variant: number }[] | null, each = 2, near = !this.live): Promise<void> {
    for (const k of list ?? KINDS.flatMap(kind => Array.from({ length: Math.min(each, VARIANTS - 1) }, (_, i) => ({ kind, variant: i + 1 })))) { const o = this.get(k.kind, k.variant); if (!o.far) this.ask(o, near) }
    return this.done()
  }
  /** Everything that has been asked for so far is ready. */
  done(): Promise<void> { return this.jobs.size || this.queue.length || this.inbox.length || this.todo.length ? new Promise(r => this.wait.push(r)) : Promise.resolve() }
  private get shown() { for (const o of this.all.values()) if (o.people && !(o.keep ? o.near : o.far)) return false; return true }
  /** Everybody who is in town now can be shown. What is made for later goes on. */
  dressed(): Promise<void> { return this.shown ? Promise.resolve() : new Promise(r => this.wait2.push(r)) }
  /** Can this person be shown at once? */
  ready(k: { kind: Kind; variant: number }) { return !!this.get(k.kind, k.variant).far }
}
export const wardrobe = new Wardrobe()
export { CAST }
