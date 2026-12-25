import type * as THREE from 'three'
/* ------------------------------------------------------------------ *
 *  THRIFT. A phone closes a page that takes too much memory ("A       *
 *  problem repeatedly occurred"), long before a laptop would notice.  *
 *  Everything that is made smaller for phones asks here. What costs   *
 *  nothing to look at is given back on every machine.                 *
 * ------------------------------------------------------------------ */
const mq = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches
/** Is this a machine without mouse and keyboard? */
export const layarSentuh = () => /[?&]sentuh\b/.test(location.search) || mq('(hover: none) and (pointer: coarse)') || (navigator.maxTouchPoints > 0 && !mq('(any-pointer: fine)'))
/** Decided once, before anything is built. Workers do not know it by themselves: whoever starts one tells it. */
export const HEMAT = typeof document !== 'undefined' && layarSentuh()

/** Leaves the numbers to the graphics card once it has them. Only for what nobody reads, changes or merges afterwards. */
export function lepas<T extends THREE.BufferAttribute>(a: T): T { a.onUpload(buang); return a }
function buang(this: THREE.BufferAttribute) { this.array = new (this.array.constructor as new (n: number) => Uint8Array<ArrayBuffer>)(0) }
/** The same for a whole shape. `kecuali`: what somebody still reads. */
export function lepasBentuk(g: THREE.BufferGeometry, kecuali: string[] = []) { for (const [n, a] of Object.entries(g.attributes)) if (!kecuali.includes(n) && !(a as unknown as { isInterleavedBufferAttribute?: true }).isInterleavedBufferAttribute) lepas(a as THREE.BufferAttribute); if (g.index && !kecuali.includes('index')) lepas(g.index) }
/** How many pictures still wait for this canvas, and what a big one became when it was made smaller. */
const tunggu = new WeakMap<object, number>(), jadi = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
/** A painted canvas is a second copy of its picture. Once the graphics card has it, only a stamp of it stays, for whoever wants to know its colours. Not for pictures that are painted again. */
export function lepasKanvas<T extends THREE.Texture>(t: T): T {
  const c = t.image as HTMLCanvasElement | ImageBitmap; tunggu.set(c, (tunggu.get(c) ?? 0) + 1)
  t.onUpdate = () => { t.onUpdate = null; const n = tunggu.get(c)! - 1; tunggu.set(c, n); if (c instanceof HTMLCanvasElement) { t.image = kecilkan(c, Math.min(1, 64 / Math.max(c.width, c.height))); if (!n) c.width = c.height = 0 } else if (!n) c.close() }; return t
}
const kecilkan = (c: HTMLCanvasElement, k: number) => { const e = document.createElement('canvas'); e.width = Math.max(1, Math.round(c.width * k)); e.height = Math.max(1, Math.round(c.height * k)); const g = e.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, e.width, e.height); return e }
/** On a phone a finished picture of 512 dots and more is kept at half its size (its screen has few dots anyway), and its canvas goes once it is on the graphics card. */
export function hematGambar<T extends THREE.Texture>(t: T): T { if (!HEMAT) return t; const c = t.image as HTMLCanvasElement; if (jadi.has(c)) t.image = jadi.get(c); else if (c.width >= 512 || c.height >= 512) { const k = kecilkan(c, .5); jadi.set(c, k); t.image = k; c.width = c.height = 0 } return lepasKanvas(t) }

/** A growing list of numbers in typed blocks. A plain list takes eight bytes for each number, and up to three times that while it grows; this one is never copied once it is big. `k`: whole numbers instead of fractions, so many steps to 1. */
type Wadah = Float32Array | Uint32Array | Int8Array | Uint8Array | Uint8ClampedArray
const BLOK = 49152
export class Kolom<T extends Wadah = Wadah> {
  length = 0; private penuh: T[] = []; private kini: T; private n = 0
  constructor(private make: new (n: number) => T, readonly k = 1) { this.kini = new make(96) }
  private add(v: number) { if (this.n === this.kini.length) this.lagi(); this.kini[this.n++] = this.k === 1 ? v : Math.round(v * this.k); this.length++ }
  private lagi() { const a = this.kini; if (a.length < BLOK) { this.kini = new this.make(Math.min(BLOK, a.length * 4)); this.kini.set(a) } else { this.penuh.push(a); this.kini = new this.make(BLOK); this.n = 0 } }
  push(...v: number[]) { for (let i = 0; i < v.length; i++) this.add(v[i]) }
  put2(a: number, b: number) { this.add(a); this.add(b) }
  put3(a: number, b: number, c: number) { this.add(a); this.add(b); this.add(c) }
  /** One number, as it was put in. */ at(i: number) { const p = this.penuh.length * BLOK; return (i < p ? this.penuh[Math.floor(i / BLOK)][i % BLOK] : this.kini[i - p]) / this.k }
  *[Symbol.iterator]() { for (let i = 0; i < this.length; i++) yield this.at(i) }
  /** Copies everything into one long array. `raw`: the whole numbers as they are. */
  salin(to: { set(a: ArrayLike<number>, at?: number): void }, at = 0, raw = false) { for (const a of [...this.penuh, this.kini.subarray(0, this.n) as T]) { to.set(this.k === 1 || raw ? a : Array.from(a, v => v / this.k), at); at += a.length } return to }
  /** The same in threes with a gap after each: the graphics card wants every corner to start at a multiple of four bytes. */
  renggang(to: Wadah, at = 0) { let e = 0; for (const a of [...this.penuh, this.kini.subarray(0, this.n) as T]) for (let i = 0; i < a.length; i++) { to[at++] = a[i]; if (++e === 3) { e = 0; at++ } } }
  /** Another number in this place. */ ganti(i: number, v: number) { const p = this.penuh.length * BLOK, a = i < p ? this.penuh[Math.floor(i / BLOK)] : this.kini; a[i < p ? i % BLOK : i - p] = this.k === 1 ? v : Math.round(v * this.k) }
  /** Takes the last `n` numbers off again. */
  cabut(n: number) { const o = Array.from({ length: n }, (_, i) => this.at(this.length - n + i)); this.length -= n; for (let k = n; k > 0;) { if (!this.n) { this.kini = this.penuh.pop()!; this.n = BLOK } const c = Math.min(k, this.n); this.n -= c; k -= c } return o }
  /** Everything as fractions in an array of its own. */ floats() { return this.salin(new Float32Array(this.length)) as Float32Array<ArrayBuffer> }
}
