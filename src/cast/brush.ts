import { Rng, clamp, lerp, smooth } from '../util'
import { Frame, SHEET, XY } from './mould'

/* ------------------------------------------------------------------ *
 *  2. BRUSH                                                           *
 * ------------------------------------------------------------------ */
export const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = (c: number[]) => '#' + c.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('')
export const blend = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(p.map((x, i) => lerp(x, q[i], t))) }
/** Darker goes cool and deep, lighter goes warm: the way a painter mixes, not a grey filter. */
export const tone = (c: string, t: number) => { if (t >= 0) return blend(c, '#fff3d6', t); const p = rgb(c), k = 1 + t; return hex([p[0] * k * (1 + t * .06), p[1] * k * (1 + t * .1), p[2] * k * (1 - t * .12)]) }
/** Skin never goes grey in the shade: it goes red-brown. */
export const flesh = (c: string, t: number) => { if (t >= 0) return blend(c, '#ffe3bd', t); const p = rgb(c); return blend(c, hex([p[0] * .46, p[1] * .27, p[2] * .22]), Math.min(1, -t * 1.1)) }
/** Smooth curve through points. */
export function bow(p: number[], m: number) { const n = p.length / 2, o: number[] = [], g = (i: number, k: number) => p[clamp(i, 0, n - 1) * 2 + k]; for (let i = 0; i < n - 1; i++) for (let s = 0; s < m; s++) { const t = s / m, t2 = t * t, t3 = t2 * t; for (const k of [0, 1]) o.push(.5 * (2 * g(i, k) + (g(i + 1, k) - g(i - 1, k)) * t + (2 * g(i - 1, k) - 5 * g(i, k) + 4 * g(i + 1, k) - g(i + 2, k)) * t2 + (3 * g(i, k) - g(i - 1, k) - 3 * g(i + 1, k) + g(i + 2, k)) * t3)) } o.push(p[p.length - 2], p[p.length - 1]); return o }
/** All painting happens on canvases that live in ordinary memory, so it works the same in a worker. */
export type Sheet = OffscreenCanvas
type Pen = OffscreenCanvasRenderingContext2D
const pen = (c: Sheet) => c.getContext('2d', { willReadFrequently: true })!
let SCRATCH: Sheet | undefined
export class Brush {
  c: Pen; base = '#888888'; private f!: Frame; private sx = 1; private sy = 1
  /** k = sheet pixels for one unit of the plan (1 = 512 px). */
  constructor(public cv: Sheet, public r: Rng, public k = 1) { this.c = pen(cv); this.c.scale(k, k) }
  /** Work inside one piece of the sheet, with its ruler. The base colour bleeds a little over the edge. */
  on(f: Frame, base: string, draw: () => void, pad = 2.5) {
    const c = this.c, [a, b, d, e] = f.r; this.f = f; this.base = base; c.save(); c.beginPath(); c.rect(a - pad, b - pad, d - a + pad * 2, e - b + pad * 2); c.clip(); c.fillStyle = base; c.fillRect(a - pad, b - pad, d - a + pad * 2, e - b + pad * 2)
    this.sx = (d - a) / (f.x1 - f.x0); this.sy = (e - b) / (f.y1 - f.y0); c.translate(a - f.x0 * this.sx, e + f.y0 * this.sy); c.scale(this.sx, -this.sy); draw(); c.restore()
  }
  poly(p: number[], col: string, a = 1) { const c = this.c; c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.globalAlpha = 1 }
  box(x0: number, y0: number, x1: number, y1: number, col: string, a = 1) { this.poly([x0, y0, x1, y0, x1, y1, x0, y1], col, a) }
  oval(x: number, y: number, rx: number, ry: number, col: string, a = 1, rot = 0) { const c = this.c; c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); c.globalAlpha = 1 }
  soft(x: number, y: number, rx: number, ry: number, col: string, a = .5, rot = 0) { const c = this.c, [r, g, b] = rgb(col); c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry); const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${r},${g},${b},${a})`); q.addColorStop(.5, `rgba(${r},${g},${b},${a * .55})`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); c.fillStyle = q; c.fillRect(-1, -1, 2, 2); c.restore() }
  /** Even wash that fades along y (or x). */
  fade(x0: number, y0: number, x1: number, y1: number, col: string, a0: number, a1: number, side = false) { const c = this.c, [r, g, b] = rgb(col), q = side ? c.createLinearGradient(x0, 0, x1, 0) : c.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, `rgba(${r},${g},${b},${a0})`); q.addColorStop(1, `rgba(${r},${g},${b},${a1})`); c.fillStyle = q; c.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)) }
  private curve(p: number[]) { return bow(p, 6) }
  /** One brush mark along a curve: starts thin, swells, ends thin. */
  mark(p: number[], w: number, col: string, a = 1, ta = .25, tb = .35) {
    const q = this.curve(p), n = q.length / 2, l: number[] = [], r: number[] = []
    for (let i = 0; i < n; i++) { const u = Math.max(0, i - 1) * 2, v = Math.min(n - 1, i + 1) * 2, dx = q[v] - q[u], dy = q[v + 1] - q[u + 1], L = Math.hypot(dx, dy) || 1, t = i / (n - 1), k = w * .5 * Math.max(.1, Math.min(ta ? smooth(0, ta, t) : 1, tb ? smooth(1, 1 - tb, t) : 1)); l.push(q[i * 2] - (dy / L) * k, q[i * 2 + 1] + (dx / L) * k); r.push(q[i * 2] + (dy / L) * k, q[i * 2 + 1] - (dx / L) * k) }
    for (let i = n - 1; i >= 0; i--) l.push(r[i * 2], r[i * 2 + 1]); this.poly(l, col, a)
  }
  haze(p: number[], w: number, col: string, a = .5) { for (const [k, q] of [[1.9, .16], [1.35, .22], [.85, .28], [.45, .34]]) this.mark(p, w * k, col, a * q * 1.6) }
  /** A fold in cloth: soft valley, crisp dark core, and a lit ridge above it. Pale cloth gets paler shadows. */
  fold(p: number[], w: number, k = 1, up = 1) { const c = rgb(this.base), d = tone(this.base, -lerp(.74, .4, (c[0] + c[1] + c[2]) / 765)), l = tone(this.base, .34), q = p.map((v, i) => (i % 2 ? v + w * .75 * up : v)); this.haze(p, w * 1.7, d, .5 * k); this.mark(q, w * .75, l, .38 * k); this.mark(p, w * .5, d, .62 * k) }
  /** Broad, thin strokes that break up a flat colour. Few and large on purpose. */
  dabs(n: number, x0: number, y0: number, x1: number, y1: number, cols: string[], len: number, w: number, a = .12, ang = 1.4) { const r = this.r; for (let i = 0; i < n; i++) { const x = r.range(x0, x1), y = r.range(y0, y1), t = ang + r.range(-.4, .4), l = len * r.range(.5, 1.2), dx = Math.cos(t) * l * .5, dy = Math.sin(t) * l * .5; this.mark([x - dx, y - dy, x + r.range(-.1, .1) * l, y, x + dx, y + dy], w * r.range(.6, 1.3), r.pick(cols), a * r.range(.6, 1.3), .4, .4) } }
  /** Large soft patches of colour: no cloth and no skin is one colour. */
  wash(n: number, x0: number, y0: number, x1: number, y1: number, cols: string[], size: number, a = .3) { const r = this.r; for (let i = 0; i < n; i++) { const s = size * r.range(.6, 1.3); this.soft(r.range(x0, x1), r.range(y0, y1), s, s * r.range(.7, 1.6), r.pick(cols), a * r.range(.6, 1.1), r.range(-.6, .6)) } }
  seam(p: number[], col: string, w: number, a = .8, dash = 0) { const c = this.c, q = this.curve(p); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = dash ? 'butt' : 'round'; c.setLineDash(dash ? [dash, dash * .8] : []); c.beginPath(); c.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1 }
  /** Sewn edge: dark groove, lit lip, thread. */
  stitch(p: number[], w: number, thread?: string, up = 1) { this.seam(p, tone(this.base, -.6), w, .7); this.seam(p.map((v, i) => (i % 2 ? v + w * up : v)), tone(this.base, .35), w * .7, .4); if (thread) this.seam(p.map((v, i) => (i % 2 ? v - w * 1.6 * up : v)), thread, w * .55, .8, w * 1.8) }
  /** Everything drawn inside comes out soft, as if brushed while still wet. n = how many sheet pixels melt together. */
  wet(n: number, draw: () => void, a = 1) {
    const f = this.f, w = f.r[2] - f.r[0], h = f.r[3] - f.r[1], big = new OffscreenCanvas(w, h), small = new OffscreenCanvas(Math.ceil(w / n), Math.ceil(h / n)), main = this.c, x = pen(big), y = pen(small)
    x.setTransform(this.sx, 0, 0, -this.sy, -f.x0 * this.sx, f.y1 * this.sy); this.c = x; draw(); this.c = main; y.imageSmoothingQuality = 'high'; y.drawImage(big, 0, 0, small.width, small.height)
    main.save(); main.setTransform(this.k, 0, 0, this.k, 0, 0); main.globalAlpha = a; main.imageSmoothingEnabled = true; main.imageSmoothingQuality = 'high'; main.drawImage(small, f.r[0], f.r[1], small.width * n, small.height * n); main.restore()
  }
  /** Lay modelled folds over whatever is painted here already: shade by multiplying with a deeper, richer version of the cloth, light by screening. */
  drape(c: Cloth, k = 1, base = this.base, lit = 1) {
    const f = this.f.r, w = f[2] - f[0] + 4, h = f[3] - f[1] + 4, p = rgb(base), m = Math.max(...p, 1), L = (p[0] * .3 + p[1] * .55 + p[2] * .15) / 255, d = lerp(.34, .56, smooth(.25, .9, L)), t = (SCRATCH ??= new OffscreenCanvas(8, 8)), x = pen(t), q = this.c, K = c.k, W = Math.ceil(w * K), H = Math.ceil(h * K)
    const put = (src: Sheet, col: string, op: GlobalCompositeOperation, a: number) => { t.width = W; t.height = H; x.drawImage(src, Math.round(f[0] * K) - 2 * K, Math.round(f[1] * K) - 2 * K, w * K, h * K, 0, 0, w * K, h * K); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, W, H); q.save(); q.setTransform(this.k, 0, 0, this.k, 0, 0); q.globalCompositeOperation = op; q.globalAlpha = Math.min(1, a); q.drawImage(t, 0, 0, w * K, h * K, f[0] - 2, f[1] - 2, w, h); q.restore() }
    put(c.dark, hex(p.map((v, i) => 255 * d * (.62 + .38 * v / m) * [1.02, .93, 1.1][i])), 'multiply', k); put(c.lit, blend(base, '#fff0cf', .42), 'screen', k * lit * lerp(.62, .34, L))
  }
  text(s: string, x: number, y: number, h: number, col: string, a = 1, font = '900', rot = 0) { const c = this.c; c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, -this.sx / this.sy); c.font = `${font} ${h}px "Trebuchet MS",Verdana,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = a; c.fillStyle = col; c.fillText(s, 0, 0); c.restore() }
  clip(p: number[], draw: () => void) { const c = this.c; c.save(); c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.clip(); draw(); c.restore() }
}

/* ------------------------------------------------------------------ *
 *  CLOTH. Folds are first modelled as a small landscape, then lit    *
 *  from above in a few flat steps, the way a brush would lay them    *
 *  down. One landscape per type: every colour set reuses it.         *
 * ------------------------------------------------------------------ */
export type Land = { f: Frame; w: number; h: number; ax: number; ay: number; H: Float32Array }
export class Cloth {
  readonly dark: Sheet; readonly lit: Sheet; private g!: Land; private grid = new Float32Array(4096)
  constructor(public r: Rng, public k = 1) { this.dark = new OffscreenCanvas(SHEET * k, SHEET * k); this.lit = new OffscreenCanvas(SHEET * k, SHEET * k); for (let i = 0; i < 4096; i++) this.grid[i] = r.range(-1, 1) }
  private noise(x: number, y: number) { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const G = this.grid, i = a & 63, k = (a + 1) & 63, m = (b & 63) * 64, n = ((b + 1) & 63) * 64; return (G[i + m] * (1 - u) + G[k + m] * u) * (1 - v) + (G[i + n] * (1 - u) + G[k + n] * u) * v }
  /** Model one piece of the sheet, then light it. slack = broad unevenness in cm, grain = brush texture, crisp = how flat the steps of light are. */
  on(f: Frame, draw: () => void, o: { slack?: number; grain?: number; crisp?: number; cave?: number } = {}) {
    const w = Math.round((f.r[2] - f.r[0]) * this.k), h = Math.round((f.r[3] - f.r[1]) * this.k), g: Land = (this.g = { f, w, h, ax: w / (f.x1 - f.x0), ay: h / (f.y1 - f.y0), H: new Float32Array(w * h) }), H = g.H, sl = o.slack ?? .5
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const X = x / g.ax, Y = y / g.ay; H[i] = sl * (this.noise(X / 8 + 3, Y / 13) + .35 * this.noise(X / 3.4 + 9, Y / 6 + 20)) }
    draw(); this.light(o.grain ?? .05, o.crisp ?? .55, o.cave ?? 1)
  }
  /** A fold along a curve, in the units of the frame. w = width of its gentle upper side, k = height, cut = how steep the lower side is (small = sharp shadow). */
  ridge(p: number[], w: number, k: number, cut = .55, ta = .3, tb = .3) {
    const { f, w: W, h: Q, ax, ay, H } = this.g, q = bow(p, 3), n = q.length / 2 - 1; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i <= n; i++) { x0 = Math.min(x0, q[i * 2]); x1 = Math.max(x1, q[i * 2]); y0 = Math.min(y0, q[i * 2 + 1]); y1 = Math.max(y1, q[i * 2 + 1]) }
    const tx = q[n * 2] - q[0], ty = q[n * 2 + 1] - q[1], up = Math.abs(tx) > Math.abs(ty) * .4 ? Math.sign(tx) : -Math.sign(ty), a = Math.floor((x0 - w - f.x0) * ax), b = Math.ceil((x1 + w - f.x0) * ax), c = Math.max(0, Math.floor((f.y1 - y1 - w) * ay)), d = Math.min(Q - 1, Math.ceil((f.y1 - y0 + w) * ay))
    const S = new Float64Array(n * 5), far = w * w; for (let i = 0; i < n; i++) { const dx = q[i * 2 + 2] - q[i * 2], dy = q[i * 2 + 3] - q[i * 2 + 1]; S.set([q[i * 2], q[i * 2 + 1], dx, dy, 1 / (dx * dx + dy * dy || 1)], i * 5) }
    for (let y = c; y <= d; y++) { const Y = f.y1 - (y + .5) / ay, row = y * W; for (let x = a; x <= b; x++) {
      const X = f.x0 + (x + .5) / ax; let best = far, t = -1, s = 1
      for (let i = 0, o = 0; i < n; i++, o += 5) { const u = X - S[o], v = Y - S[o + 1], dx = S[o + 2], dy = S[o + 3]; let e = (u * dx + v * dy) * S[o + 4]; e = e < 0 ? 0 : e > 1 ? 1 : e; const px = u - dx * e, py = v - dy * e, D2 = px * px + py * py; if (D2 < best) { best = D2; t = (i + e) / n; s = dx * py - dy * px } }
      if (t < 0) continue; const l = Math.min(ta ? smooth(-.05, ta, t) : 1, tb ? smooth(1.05, 1 - tb, t) : 1), z = best / (w * (s * up >= 0 ? 1 : cut) * (.35 + .65 * l)) ** 2; if (z < 1) H[row + (((x % W) + W) % W)] += k * l * (1 - z) * (1 - z)
    } }
  }
  /** A round swelling, or a hollow when k is negative. */
  bump(x: number, y: number, rx: number, ry: number, k: number) { const { f, w: W, h: Q, ax, ay, H } = this.g; for (let b = Math.max(0, Math.floor((f.y1 - y - ry) * ay)); b < Math.min(Q, (f.y1 - y + ry) * ay); b++) for (let a = Math.floor((x - rx - f.x0) * ax); a < (x + rx - f.x0) * ax; a++) { const u = (f.x0 + (a + .5) / ax - x) / rx, v = (f.y1 - (b + .5) / ay - y) / ry, m = 1 - u * u - v * v; if (m > 0) H[b * W + (((a % W) + W) % W)] += k * m * m } }
  /** Down chambers between rows of stitches (heights in frame units, bottom to top), puckered along the thread. */
  quilt(ys: number[], k: number) { const { f, w: W, h: Q, ax, ay, H } = this.g; for (let y = 0; y < Q; y++) { const Y = f.y1 - (y + .5) / ay; let i = -1; while (i < ys.length - 1 && ys[i + 1] <= Y) i++; const lo = i < 0 ? 2 * ys[0] - ys[1] : ys[i], hi = i >= ys.length - 1 ? 2 * ys[ys.length - 1] - ys[ys.length - 2] : ys[i + 1], u = ((Y - lo) / (hi - lo)) * 2 - 1, e = Math.pow(Math.abs(u), 2.4), pil = k * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6))); for (let x = 0; x < W; x++) H[y * W + x] += pil * (1 + .16 * this.noise(x / ax / 7, i * 5.3)) + e * k * .75 * this.noise(x / ax / 1.5, i * 3.7 + (u > 0 ? 1.4 : 0)) } }
  /** Same drawing on the left and on the right. */
  both(d: (s: number) => void) { d(1); d(-1) }
  private light(grain: number, crisp: number, cave: number) {
    const { f, w, h, ax, ay, H } = this.g, B = blur(H, w, h, Math.round(2.6 * ax)), C = blur(H, w, h, Math.round(1.1 * ax)), P = 2, a = new ImageData(w + P * 2, h + P * 2), b = new ImageData(w + P * 2, h + P * 2)
    for (let y = -P; y < h + P; y++) for (let x = -P; x < w + P; x++) {
      const yy = clamp(y, 0, h - 1), xx = clamp(x, 0, w - 1), i = yy * w + xx, gx = (H[yy * w + ((xx + 1) % w)] - H[yy * w + ((xx + w - 1) % w)]) * ax * .5, gy = (H[Math.max(0, yy - 1) * w + xx] - H[Math.min(h - 1, yy + 1) * w + xx]) * ay * .5
      let v = (-gx * .12 - gy * .7 + .7) / Math.sqrt(1 + gx * gx + gy * gy) / .7 - 1 + ((H[i] - B[i]) * .34 + (H[i] - C[i]) * .3) * cave + grain * this.noise(xx / 2.2 + yy * .05, yy / 9)
      // a few flat steps with soft edges: paint, not a photograph
      const q = v * 4.5, e = Math.floor(q); v = lerp(v, (e + smooth(.28, .72, q - e)) / 4.5, crisp); const o = ((y + P) * (w + P * 2) + x + P) * 4; a.data[o + 3] = clamp(-v * 1.3) ** .85 * 225; b.data[o + 3] = clamp(v * 1.15) * 255
    }
    const X = Math.round(f.r[0] * this.k) - P, Y = Math.round(f.r[1] * this.k) - P; pen(this.dark).putImageData(a, X, Y); pen(this.lit).putImageData(b, X, Y)
  }
}
/** Box blur, twice, wrapping round the body from left to right. */
export function blur(H: Float32Array, w: number, h: number, r: number) {
  let A = H; const n = 2 * r + 1; for (let k = 0; k < 2; k++) { const T = new Float32Array(w * h), O = new Float32Array(w * h); for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = -r; x <= r; x++) s += A[o + ((x + w * 4) % w)]; for (let x = 0; x < w; x++) { T[o + x] = s / n; s += A[o + ((x + r + 1) % w)] - A[o + ((x - r + w * 4) % w)] } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += T[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { O[y * w + x] = s / n; s += T[Math.min(h - 1, y + r + 1) * w + x] - T[Math.max(0, y - r) * w + x] } } A = O }
  return A
}
/** Sunlight on cloth, whatever its colour. */
export const LIT = '#ffefc8', TAU = Math.PI * 2
/* ---- how cloth falls. x and y are the same centimetres the painters use ---- */
/** Folds never run round a limb like rings: they fan out from the place where the cloth is caught. */
export function fan(c: Cloth, x: number, y: number, ends: XY[], w: number, k: number, sag = .8, cut = .55) { for (const [u, v] of ends) { const a = c.r.range(.8, 1.2), e = c.r.range(-.8, .8); c.ridge([x, y + (v - y) * .08, lerp(x, u, .5), lerp(y, v, .5) - sag * a, u, v + e], w * a, k * a, cut, .12, .65) } }
export type Fall = { loose?: number; cuff?: number }
/** Sleeve: pulled from the shoulder, crushed in the crook, a bag at the elbow, piled up over the cuff. Front of the arm is x = -8, the elbow x = +8. */
export function sleeveFolds(c: Cloth, o: Fall = {}) {
  const k = o.loose ?? 1, cu = o.cuff ?? 90; c.bump(1, 139, 12, 11, .8 * k); fan(c, -17, 131, [[-4, 134], [1, 127]], 3.4, .7 * k); fan(c, 17, 130, [[5, 133], [3, 123.5]], 3.2, .65 * k); c.ridge([-9, 139, -4, 130, 3, 123], 3.4, .4 * k, .8, .4, .6)
  if (cu > 108) { c.ridge([-15, cu + 5, -6, cu + 3, 3, cu + 5], 2.8, .55 * k); c.ridge([14, cu + 3.4, 7, cu + 2, 0, cu + 2.6], 2.4, .5 * k); return }
  c.bump(9, 112.4, 5.6, 6.6, 1.15 * k); fan(c, -13, 113, [[3, 126], [6, 119.4], [4, 113.6], [6, 106], [1, 99.6]], 3, 1.05 * k); fan(c, 17, 113.5, [[8, 121], [9, 104.6]], 2.8, .75 * k); if (cu > 100) return
  c.ridge([14, 103, 7, 98, -4, 96.6], 3, .65 * k, .55, .2, .6); c.ridge([-15, cu + 7, -5, cu + 4, 6, cu + 6.2], 2.8, .85 * k, .5, .2, .5); c.ridge([15, cu + 4.6, 6, cu + 2, -6, cu + 2.6], 2.6, .85 * k, .5, .2, .5)
}
/** Shirt or jacket: pulled from under the arms, slack in the back, caught at the waist (w). */
export function bodyFolds(c: Cloth, o: { w?: number; loose?: number; squeeze?: number; chest?: number; back?: number } = {}) {
  const k = o.loose ?? 1, q = (o.squeeze ?? 1) * k, w = o.w ?? 101, bk = (o.back ?? 1) * k
  c.both(s => {
    c.bump(s * 13, 131, 12, 10, (o.chest ?? .8) * k); c.bump(s * 45, 131, 12, 13, .9 * k); c.bump(s * 30, 136, 5, 12, -1 * k); fan(c, s * 29, 132, [[s * 9, 131], [s * 7, 122], [s * 13, 111]], 3.7, .95 * k, 1.4); fan(c, s * 32, 132, [[s * 51, 127], [s * 55, 114], [s * 46, 105]], 3.8, 1 * bk, 1.4)
    fan(c, s * 31, w + 2, [[s * 13, w + 10], [s * 5, w + 2.4], [s * 15, w - 5]], 3.3, .95 * q, .9); fan(c, s * 31, w + 1, [[s * 46, w + 9], [s * 57, w + 2], [s * 47, w - 5]], 3.3, .95 * q, .9); c.ridge([s * 16, 122, s * 12, 112, s * 15, 101], 3.6, .4 * k, .8)
  })
}
/** Trousers. x = 0 front, -13.5 outside seam, 13.5 inside seam, 27 back; knee at 49, crotch at 78. */
export function legFolds(c: Cloth, o: { loose?: number; knee?: number; pile?: number; drop?: number; pull?: number } = {}) {
  const k = o.loose ?? 1, kn = (o.knee ?? 1) * k, pi = (o.pile ?? 1) * k, dr = (o.drop ?? 1) * k, pu = (o.pull ?? 1) * k
  // pulled out of the crotch across the thigh, and round to the seat
  c.bump(-1, 67, 10, 16, .9 * k); fan(c, 15, 79, [[-6, 83], [-9, 73], [-3, 62]], 3.6, .85 * pu, 1.6); fan(c, 15, 77, [[33, 74], [30, 64]], 3.4, .75 * pu, 1.4); c.ridge([-14, 76, -9, 66, -2, 57], 4.4, .5 * dr, .8, .3, .5)
  // the knee is a bag with short creases beside it, never a ring
  c.bump(0, 51, 7.5, 7, 1.1 * kn); fan(c, 15, 50, [[4, 57.4], [5, 44.6]], 3, .8 * kn, .6); fan(c, -15, 47, [[-5, 43.6], [-7, 55]], 3, .7 * kn, .6); fan(c, 19, 50, [[30, 55], [33, 49.6], [30, 44.6]], 2.8, .95 * kn, .5)
  // long twist on the shin, slack at the calf, then the hem breaks over the shoe
  c.ridge([-12, 41, -6, 30, 3, 20], 4.6, .6 * dr, .8, .3, .5); c.ridge([12, 38, 9, 27, 2, 15], 4, .5 * dr, .8, .3, .5); c.ridge([20, 40, 26, 29, 24, 17], 4.4, .6 * dr, .8, .3, .5)
  c.ridge([-15, 15.6, -7, 12, 4, 13.8], 3.2, .95 * pi, .5, .15, .6); c.ridge([15, 12.4, 6, 8.8, -7, 9.6], 3.2, 1.05 * pi, .5, .15, .6); c.ridge([-17, 8.4, -10, 6.8, -2, 7.4], 2.4, .8 * pi, .5, .2, .6); c.ridge([18, 15.4, 26, 12, 36, 13.4], 3, .85 * pi, .5, .2, .5)
}
