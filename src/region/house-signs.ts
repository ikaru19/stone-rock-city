import { C, type Col, Fr, MID, NEAR, Pen, hash } from './pen.ts'
/** One painted board. x, y, w, h: its place on the sheet of this square, in dots. wide: how many dots it would be with round letters; it is painted narrower and pulled out on the wall. */
export type Board = { x: number; y: number; w: number; h: number; wide: number; text: string; sub: string; style: 'cat' | 'cetak' | 'papan' | 'besi'; bg: string; fg: string }
export const SHEET = 1024, ROW = 48, DEEP = 2048
/** How the words of a board are broken into lines, and how high the letters are, in dots. */
export type Susun = { main: string[]; sub: string[]; s: number; q: number }
/** Breaks words into n lines of about the same length. */
function patah(t: string, n: number, wide: (s: string) => number): string[] | null {
  if (n === 1) return [t]; if (/\s{2}/.test(t)) return null; const W = t.split(' '); if (W.length < n) return null
  let best: string[] | null = null, bw = 1e9; const go = (i: number, out: string[]) => { if (out.length === n - 1) { const o = [...out, W.slice(i).join(' ')], w = Math.max(...o.map(wide)); if (w < bw) { bw = w; best = o } return } for (let j = i + 1; j <= W.length - (n - 1 - out.length); j++) go(j, [...out, W.slice(i, j).join(' ')]) }; go(0, []); return best
}
/** The largest letters that fit: one, two or three lines for the name and for the small words. Nothing is ever cut off at the edge. `wide`: width of a text in letters of one dot. */
export function susun(text: string, sub: string, w: number, h: number, wide: (t: string, small: boolean) => number): Susun {
  const room = w - Math.min(16, w * .1), H = h * .9; let best: Susun = { main: [text], sub: sub ? [sub] : [], s: 1, q: 1 }, top = -1
  for (let n = 1; n <= 3; n++) { const A = patah(text, n, t => wide(t, false)); if (!A) break; const wa = Math.max(...A.map(t => wide(t, false)), .01); for (let m = sub ? 1 : 0; m <= (sub ? 3 : 0); m++) {
    const B = m ? patah(sub, m, t => wide(t, true)) : []; if (!B) break; const wb = Math.max(...B.map(t => wide(t, true)), .01)
    for (const share of m ? [.38, .48, .58] : [0]) { const s = Math.min(room / wa, (H * (1 - share)) / (n * 1.06), h * (m ? .5 : .62)), q = m ? Math.min(room / wb, (H * share) / (m * 1.12), s * .82, h * .3) : 0, v = (m ? Math.min(s, q * 1.75) + s * .3 + q * .3 : s) * (1 - .035 * (n + m - 1)); if (v > top) { top = v; best = { main: A, sub: B, s, q } } } } } return best
}
/** About how wide letters are, for whoever has no canvas. */
const kira = (t: string, small: boolean) => t.length * (small ? .74 : .7)
/** Words of one square: every board gets a place on one small sheet, which is painted later. */
export class Signs {
  list: Board[] = []; private same = new Map<string, Board>(); /** boards without words, because the sheet was full */ lost = 0; pen: Pen; private main: Pen; /** rows of one and of two heights */ private rows: Record<number, { x: number; y: number }> = {}; private low = 0
  constructor(pen: Pen, main: Pen) { this.pen = pen; this.main = main }
  /** Height of the sheet in dots, a power of two. */
  get height() { return this.list.length ? Math.min(DEEP, 2 ** Math.ceil(Math.log2(this.low))) : 0 }
  add(f: Fr, u0: number, u1: number, y0: number, y1: number, d: number, text: string, bg: string, fg: string, sub = '', style?: Board['style']) {
    const L = u1 - u0, H = y1 - y0; let h = ROW, wide = Math.max(ROW, (ROW * L) / H); this.main.seen(MID, () => this.main.plate(f, u0, u1, y0, y1, d + .04, 'flat', C(bg))) /* far away the board stands a little further out, or it flickers with the wall behind it */
    const key = [text, sub, bg, style, Math.round(wide / 24)].join('|'); let b = this.same.get(key); if (!b) { // two boards with the same words share one place
      const q = susun(text, sub, wide, h, kira); if (H > .34 && (q.s < 17 || sub && q.q < 10.5)) { h = ROW * 2; wide *= 2 } const w = Math.round(Math.min(h > ROW ? 384 : 248, Math.max(ROW, wide * (h > ROW ? .56 : .68)))), r = (this.rows[h] ??= { x: SHEET, y: 0 })
      if (r.x + w > SHEET) { if (this.low + h > DEEP) { this.lost++; return this.main.seen(NEAR, () => this.main.plate(f, u0, u1, y0, y1, d, 'flat', C(bg))) } r.x = 0; r.y = this.low; this.low += h }
      b = { x: r.x, y: r.y, w, h, wide, text, sub, style: style ?? (['cat', 'cetak', 'papan'] as const)[hash(text) % 3], bg, fg }; r.x += w; this.list.push(b); this.same.set(key, b)
    }
    // place on the sheet in steps of 32 dots, so that it fits the packed corners
    this.pen.quad(f, [u0, y0, d], [u1, y0, d], [u1, y1, d], [u0, y1, d], 'flat', [1, 1, 1] as Col, [(b.x + 1) / 32, (b.y + b.h - 1) / 32, (b.x + b.w - 1) / 32, (b.y + 1) / 32], [0, 0, 1])
  }
}
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
const FONT = { cat: '"Trebuchet MS", Verdana, sans-serif', cetak: 'Verdana, Arial, sans-serif', papan: '"Marker Felt", "Trebuchet MS", sans-serif', besi: 'Georgia, serif' }
/** Paints all boards. Works on a page and in a worker. */
export function paintSigns(c: Ctx, list: Board[]) {
  c.textAlign = 'center'; c.textBaseline = 'middle'
  for (const b of list) {
    const x = 0, y = 0, w = b.wide, h = b.h, k = hash(b.text + b.bg); c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, h); c.clip(); c.translate(b.x, b.y); c.scale(b.w / w, 1); c.fillStyle = b.bg; c.fillRect(x, y, w, h)
    if (b.style === 'papan') for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(40,20,8,.28)'; c.fillRect(x, y + (h * i) / 3, w, 2) } else if (b.style === 'besi') { c.strokeStyle = b.fg; c.lineWidth = 3; c.strokeRect(x + 4, y + 4, w - 8, h - 8) } else if (b.style === 'cetak') { c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(x + w * .72, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); c.lineTo(x + w * .6, y + h); c.fill() }
    const face = FONT[b.style], small = 'Verdana, Arial, sans-serif', wide = (t: string, l: boolean) => { c.font = `bold 20px ${l ? small : face}`; return c.measureText(t).width / 20 }, q = susun(b.text, b.sub, w, h, wide), A = q.main.length * q.s * 1.06, B = q.sub.length * q.q * 1.12, gap = b.sub ? Math.min(h * .06, (h * .94 - A - B) * .4) : 0
    let Y = (h - A - B - gap) / 2 + q.s * .56; c.fillStyle = b.fg; c.font = `bold ${q.s}px ${face}`; for (const t of q.main) { c.fillText(t, x + w / 2, y + Y); Y += q.s * 1.06 }
    if (b.sub) { Y += gap - q.s * .56 + q.q * .58; c.globalAlpha = .92; c.font = `bold ${q.q}px ${small}`; for (const t of q.sub) { c.fillText(t, x + w / 2, y + Y); Y += q.q * 1.12 } c.globalAlpha = 1 }
    // sun, rain and dust: none of these boards is new
    for (let i = 0; i < w / 14; i++) { c.fillStyle = 'rgba(70,52,34,.13)'; c.fillRect(x + ((k * (i + 3) * 7919) % w), y + ((k * (i + 1) * 104729) % h), 2, 3 + ((k >> i % 8) & 7)) } const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(50,38,24,.2)'); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore()
  }
}
