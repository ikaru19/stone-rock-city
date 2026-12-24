import * as THREE from 'three'
import { Rng, clamp, lerp, smooth } from './util'
/**
 * Surfaces painted in code: ten wall and roof materials, plus the look of cars and scooters.
 * Nothing is loaded from a file. Used by lab.html only for now.
 *
 * Walls and roofs   makeMaterials() gives MeshStandardMaterials that measure themselves in metres from the world position,
 *                   so any existing wall works without new UVs. mergeIntoGame(old, new) swaps them into materials() of buildings.ts.
 * Dirt              markWear(geometry, ground, sills) tells a wall where the ground and the window sills are: moss, splash and water runs follow.
 * Cars, scooters    applyVehicleLook(car, seed) replaces the plain materials of a finished vehicle.
 * Rain              wetness.value = 0..1 darkens and polishes all of them.
 */
export const wetness = { value: 0 }

// ---------------------------------------------------------------- painting tools
const S = 512
type F = Float32Array
type RGB = [number, number, number]
const hex = (s: string): RGB => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] }
const fract = (x: number) => x - Math.floor(x)
const wrap = (i: number, n: number) => ((i % n) + n) % n

/** Soft random field that repeats without a seam. px, py = number of blobs across and up. */
function noise(seed: number, px: number, py = px, n = S): F {
  const r = new Rng(seed), g = new Float32Array(px * py), o = new Float32Array(n * n), X = new Int32Array(n), W = new Float32Array(n)
  for (let i = 0; i < g.length; i++) g[i] = r.next()
  for (let x = 0; x < n; x++) { const f = (x * px) / n, t = fract(f); X[x] = Math.floor(f); W[x] = t * t * (3 - 2 * t) }
  for (let y = 0; y < n; y++) {
    const f = (y * py) / n, j = Math.floor(f), t = fract(f), w = t * t * (3 - 2 * t), a = j * px, b = ((j + 1) % py) * px
    for (let x = 0; x < n; x++) { const i = X[x], k = (i + 1) % px, u = W[x], p = g[a + i] + (g[a + k] - g[a + i]) * u, q = g[b + i] + (g[b + k] - g[b + i]) * u; o[y * n + x] = p + (q - p) * w }
  }
  return o
}
/** Several noise fields on top of each other, stretched to use the whole 0..1 range. */
function cloud(seed: number, px: number, py = px, oct = 4, n = S): F {
  const o = new Float32Array(n * n); let amp = 1
  for (let k = 0; k < oct && px <= n && py <= n; k++, px *= 2, py *= 2, amp *= .5) { const a = noise(seed * 31 + k, px, py, n); for (let i = 0; i < o.length; i++) o[i] += a[i] * amp }
  let lo = 1e9, hi = -1e9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v }
  for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo)
  return o
}
/** One square of material while it is being painted. Row 0 is the bottom, so "down" is a smaller y. */
class Sheet {
  h = new Float32Array(S * S); r = new Float32Array(S * S); g = new Float32Array(S * S); b = new Float32Array(S * S)
  rough = new Float32Array(S * S).fill(.9); metal = new Float32Array(S * S).fill(1)
  set(i: number, c: RGB, k = 1) { this.r[i] = c[0] * k; this.g[i] = c[1] * k; this.b[i] = c[2] * k }
  mix(i: number, c: RGB, t: number) { this.r[i] += (c[0] - this.r[i]) * t; this.g[i] += (c[1] - this.g[i]) * t; this.b[i] += (c[2] - this.b[i]) * t }
  mul(i: number, k: number) { this.r[i] *= k; this.g[i] *= k; this.b[i] *= k }
  /** Visit pixels around a point, across the seam too. d = 0 in the middle, 1 on the rim. */
  dab(x: number, y: number, rx: number, ry: number, fn: (i: number, d: number, dx: number, dy: number) => void, turn = 0) {
    const R = Math.ceil(Math.max(rx, ry)), c = Math.cos(turn), s = Math.sin(turn)
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = (i * c + j * s) / rx, v = (j * c - i * s) / ry, d = Math.hypot(u, v); if (d < 1) fn(wrap(Math.round(y) + j, S) * S + wrap(Math.round(x) + i, S), d, u, v) }
  }
  /** A run of dirty water or rust that starts at a point and fades downwards. */
  run(x: number, y: number, len: number, w: number, c: RGB, a: number, metal = 1, r?: Rng) {
    let px = x
    for (let k = 0; k < len; k++) { const t = k / len, ww = w * (1 - t * .55); px += r ? r.range(-.22, .22) : 0; for (let i = -Math.ceil(ww); i <= ww; i++) { const q = wrap(Math.round(y) - k, S) * S + wrap(Math.round(px) + i, S), f = a * (1 - t) * (1 - Math.abs(i) / (ww + 1)); this.mix(q, c, f); this.metal[q] = Math.min(this.metal[q], lerp(1, metal, f)) } }
  }
  /**
   * Paint the light into the colour: small shadows below everything that sticks out, dark hollows, bright upper edges.
   * depth = metres between height 0 and 1, size = metres the square covers.
   */
  finish(size: [number, number], depth: number, o: { shadow: number; hollow: number; edge: number; reach?: number; bump?: number }) {
    const { h } = this, mx = size[0] / S, my = size[1] / S, A = new Uint8Array(S * S * 4), B = new Uint8Array(S * S * 4), reach = o.reach ?? 7, bump = o.bump ?? 1, soft = blur(h, 5)
    const at = (x: number, y: number) => h[wrap(y, S) * S + wrap(x, S)]
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, c = h[i], gx = ((at(x + 1, y) - at(x - 1, y)) * depth) / (2 * mx), gy = ((at(x, y + 1) - at(x, y - 1)) * depth) / (2 * my)
      let sh = 0; for (let k = 1; k <= reach; k++) { const v = (at(x - (k >> 1), y + k) - c) * depth - k * my * .55; if (v > sh) sh = v }
      const k = (1 - o.shadow * clamp(sh / (my * 2.2))) * (1 - o.hollow * clamp((soft[i] - c) * 3)) * (1 + o.edge * clamp(-gy - gx * .3, -1, 1))
      const nx = -gx * bump, ny = -gy * bump, l = Math.hypot(nx, ny, 1), q = i * 4
      A[q] = clamp(this.r[i] * k) * 255; A[q + 1] = clamp(this.g[i] * k) * 255; A[q + 2] = clamp(this.b[i] * k) * 255; A[q + 3] = clamp(this.metal[i]) * 255
      B[q] = (nx / l) * 127 + 128; B[q + 1] = (ny / l) * 127 + 128; B[q + 2] = clamp(this.rough[i]) * 255; B[q + 3] = clamp(c) * 255
    }
    return { color: data(A, S, S, true), relief: data(B, S, S, false) }
  }
}
function blur(a: F, r: number): F {
  const t = new Float32Array(a.length), o = new Float32Array(a.length), n = r * 2 + 1
  for (let y = 0; y < S; y++) { let s = 0; for (let k = -r; k <= r; k++) s += a[y * S + wrap(k, S)]; for (let x = 0; x < S; x++) { t[y * S + x] = s / n; s += a[y * S + wrap(x + r + 1, S)] - a[y * S + wrap(x - r, S)] } }
  for (let x = 0; x < S; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[wrap(k, S) * S + x]; for (let y = 0; y < S; y++) { o[y * S + x] = s / n; s += t[wrap(y + r + 1, S) * S + x] - t[wrap(y - r, S) * S + x] } }
  return o
}
function data(a: Uint8Array, w: number, h: number, srgb: boolean, repeat = true) {
  const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true; return t
}
const each = (fn: (x: number, y: number, i: number) => void) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) fn(x, y, y * S + x) }

// ---------------------------------------------------------------- the ten materials
export type Surface = 'kamprot' | 'plester' | 'bata' | 'batuKali' | 'keramik' | 'beton' | 'aluminium' | 'kayu' | 'seng' | 'genteng'
type Recipe = {
  label: string; size: [number, number]; depth: number; paint: (s: Sheet) => void; light: { shadow: number; hollow: number; edge: number; reach?: number; bump?: number }
  /** one piece (brick, tile, plank): width, height, shift of every other row, how much each piece differs */
  piece?: [number, number, number, number]
  /** how strongly big stains, moss and water runs show, and how much water it drinks */
  stain: number; moss: number; run: number; drink: number; metalness?: number; env?: number; rust?: number
}
export const SURFACES: Record<Surface, Recipe> = {
  // Cement thrown at the wall by hand: thick crumbs, deep little shadows, bald spots between them.
  kamprot: {
    label: 'Kamprot', size: [1.5, 1.5], depth: .015, light: { shadow: .6, hollow: .62, edge: .22, reach: 7 }, stain: .24, moss: 1, run: .8, drink: 1,
    paint(s) {
      const a = cloud(11, 6), f = cloud(12, 48, 48, 3), where = cloud(13, 11, 11, 3), mud = cloud(15, 7), r = new Rng(14)
      each((_, __, i) => { s.h[i] = .08 + a[i] * .08 + where[i] * .16 + f[i] * .1 })
      const crumbs = (n: number, r0: number, r1: number, tall: number, bare: number) => {
        for (let k = 0; k < n; k++) {
          const x = r.range(0, S), y = r.range(0, S); if (r.next() < bare * (1 - where[Math.floor(y) * S + Math.floor(x)])) continue
          const R = lerp(r0, r1, Math.pow(r.next(), 2.4)), base = s.h[Math.floor(y) * S + Math.floor(x)] * .55, H = tall * (.55 + (.6 * R) / r1), off = r.range(0, 9)
          s.dab(x, y, R * r.range(1, 1.7), R, (i, d, u, v) => { const q = d + Math.sin(Math.atan2(v, u) * 3 + off) * .13; if (q < 1) s.h[i] = Math.max(s.h[i], base + H * Math.sqrt(1 - q * q) + (f[i] - .5) * .16) }, r.range(0, 3.1))
        }
      }
      crumbs(900, 4, 9.5, .5, 1); crumbs(4200, 2, 5, .36, .7); crumbs(9000, 1, 2.4, .22, .2)
      each((_, __, i) => { const h = s.h[i], v = .82 + .13 * smooth(.15, .8, h) + (f[i] - .5) * .1 + (mud[i] - .5) * .07 + (where[i] - .5) * .1; s.set(i, [v * 1.005, v * .99, v * .955]); s.rough[i] = .97 })
      for (let k = 0; k < 2200; k++) { const c = r.chance(.6) ? .3 : 1, i = r.int(0, S * S - 1); s.mix(i, [c, c, c * .97], r.range(.25, .6)); if (r.chance(.5)) s.mix((i + 1) % (S * S), [c, c, c], .3) }
    },
  },
  // Flat wall: faint trowel arcs, one or two repairs, thin cracks.
  plester: {
    label: 'Plester halus', size: [3.2, 3.2], depth: .0035, light: { shadow: .2, hollow: .12, edge: .5 }, stain: .27, moss: .9, run: 1, drink: .7,
    paint(s) {
      const a = cloud(21, 4), b = cloud(22, 14), f = cloud(23, 128, 128, 2), r = new Rng(24)
      each((_, __, i) => { s.h[i] = .45 + (a[i] - .5) * .16 + (b[i] - .5) * .1 + (f[i] - .5) * .035; const v = .92 + (a[i] - .5) * .07 + (b[i] - .5) * .05 + (f[i] - .5) * .035; s.set(i, [v, v * .992, v * .968]); s.rough[i] = .8 + (b[i] - .5) * .16 })
      for (let k = 0; k < 46; k++) { // trowel arcs
        const cx = r.range(0, S), cy = r.range(0, S), R = r.range(40, 95), a0 = r.range(0, 6.3), up = r.chance(.5) ? 1 : -1
        for (let t = 0; t < R * 1.3; t++) { const q = a0 + t / R, fade = Math.sin((t / (R * 1.3)) * 3.14), i = wrap(Math.round(cy + Math.sin(q) * R), S) * S + wrap(Math.round(cx + Math.cos(q) * R), S); s.h[i] += up * .07 * fade; s.mul(i, 1 - .035 * up * fade) }
      }
      for (let k = 0; k < 3; k++) { const x = r.range(0, S), y = r.range(0, S), t = r.range(.94, 1.04), rx = r.range(26, 60), ry = r.range(16, 34); s.dab(x, y, rx, ry, (i, d) => { const e = d + (b[i] - .5) * .5; if (e < .8) { s.mul(i, t); s.h[i] += .05; s.rough[i] = .93 } }, r.range(0, 3)) }
      for (let k = 0; k < 6; k++) { let x = r.range(0, S), y = r.range(0, S), dir = r.range(-1.9, -1.2); for (let q = 0; q < r.int(40, 130); q++) { dir += r.range(-.35, .35); dir = lerp(dir, -1.57, .06); x += Math.cos(dir); y += Math.sin(dir); const i = wrap(Math.round(y), S) * S + wrap(Math.round(x), S); s.h[i] = .25; s.mix(i, [.46, .43, .38], .42) } }
    },
  },
  // Hand-made red brick: uneven edges, thick grey joints, some burnt dark, some pale with salt.
  bata: {
    label: 'Bata ekspos', size: [1.32, 1.26], depth: .012, light: { shadow: .6, hollow: .3, edge: .16, reach: 5 }, piece: [.22, .07, .5, .34], stain: .3, moss: 1, run: .6, drink: .95,
    paint(s) {
      const W = S / 6, H = S / 18, e = cloud(31, 26), f = cloud(32, 90, 90, 2), soot = cloud(33, 7), r = new Rng(34), pal = ['#ad5a40', '#a2503a', '#b8694b', '#93473a', '#b26a51', '#9d5642', '#b56247', '#774036', '#ba7c5f'].map(hex)
      const kind = Array.from({ length: 108 }, () => ({ c: r.pick(pal), k: r.range(.9, 1.08), h: r.range(-.12, .1), tx: r.range(-.12, .12), ty: r.range(-.16, .16), salt: r.chance(.14) ? r.range(.2, .5) : 0 }))
      each((x, y, i) => {
        const row = Math.floor(y / H), u = x / W + .5 * (row % 2), col = Math.floor(u), lx = (u - col) * W, ly = y - row * H, B = kind[row * 6 + (col % 6)], w = (e[i] - .5) * 3.6
        const ax = Math.max(4 - (Math.min(lx, W - lx) - 2.9 + w), 0), ay = Math.max(4 - (Math.min(ly, H - ly) - 3 + w), 0), on = smooth(4.6, 2.6, Math.hypot(ax, ay))
        const pit = f[i] > .74 ? .16 : 0, g = .66 + (f[i] - .5) * .2 + (e[i] - .5) * .1
        s.h[i] = lerp(.2 + f[i] * .16, .72 + B.h + B.tx * (lx / W - .5) + B.ty * (ly / H - .5) + (f[i] - .5) * .22 - pit, on)
        s.set(i, [g, g * .965, g * .89]); s.mix(i, B.c, on); if (on > .5) { s.mul(i, B.k * (.93 + f[i] * .2) * (1 - .22 * smooth(.6, .9, soot[i]))); s.mix(i, [.83, .78, .72], B.salt * smooth(.45, .8, e[i])) } s.rough[i] = .94
      })
    },
  },
  // Rounded river stones set in cement, blue-grey to brown, some nearly black.
  batuKali: {
    label: 'Batu kali', size: [2.2, 2.2], depth: .05, light: { shadow: .5, hollow: .34, edge: .22, reach: 9 }, stain: .26, moss: 1.2, run: .4, drink: .85,
    paint(s) {
      const N = 8, C = S / N, r = new Rng(41), e = cloud(42, 14), f = cloud(43, 80, 80, 3), pal = ['#6c7378', '#565d64', '#7f8486', '#8a7d6c', '#474c52', '#969a97', '#73695d', '#5f6d72', '#a39c8c'].map(hex)
      const st = Array.from({ length: N * N }, (_, i) => ({ x: ((i % N) + r.range(.08, .92)) * C, y: (Math.floor(i / N) + r.range(.08, .92)) * C, w: r.range(-1, 1) * C * C * .22, c: r.pick(pal), k: r.range(.88, 1.12), h: r.range(.62, .95), a: r.range(0, 3) }))
      each((x, y, i) => {
        const px = x + (e[i] - .5) * 13, py = y + (e[wrap(i + 9000, S * S)] - .5) * 13, cx = Math.floor(x / C), cy = Math.floor(y / C); let b1 = 1e9, id = 0; const near: [number, number, number][] = []
        for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const q = wrap(cy + j, N) * N + wrap(cx + k, N), o = st[q], X = o.x + (cx + k - wrap(cx + k, N)) * C, Y = o.y + (cy + j - wrap(cy + j, N)) * C, d = (px - X) ** 2 + (py - Y) ** 2 - o.w; near.push([d, X, Y]); if (d < b1) { b1 = d; id = near.length - 1 } }
        const me = near[id], O = st[wrap(cy + Math.floor(id / 5) - 2, N) * N + wrap(cx + (id % 5) - 2, N)]; let sum = 0
        near.forEach((o, k) => { if (k !== id) sum += Math.exp(-((o[0] - b1) / (2 * Math.hypot(o[1] - me[1], o[2] - me[2]))) / 5.5) })
        const edge = -Math.log(sum + 1e-9) * 5.5, on = smooth(1, 4.5, edge - 2.2), dome = 1 - Math.exp(-Math.max(edge - 2, 0) / 11), g = .64 + (f[i] - .5) * .24
        s.h[i] = lerp(.16 + f[i] * .1, .22 + dome * O.h * .72 + (e[i] - .5) * .1 + (f[i] - .5) * .06, on)
        s.set(i, [g, g * .975, g * .92]); s.mix(i, O.c, on); if (on > .4) { const vein = Math.sin((px * Math.cos(O.a) + py * Math.sin(O.a)) * .16 + e[i] * 9); s.mul(i, O.k * (.84 + .3 * f[i]) * (1 + .07 * vein) * (.82 + .26 * dome)) } s.rough[i] = lerp(.96, .68 + f[i] * .14, on)
      })
      for (let k = 0; k < 2400; k++) { const i = r.int(0, S * S - 1); if (s.h[i] > .45) s.mix(i, r.chance(.5) ? [.86, .86, .83] : [.16, .17, .18], r.range(.2, .5)) }
    },
  },
  // Glazed 20 cm wall tiles: bevelled rim, a white window reflection painted on each, dirty grout.
  keramik: {
    label: 'Keramik dinding', size: [1.6, 1.6], depth: .003, light: { shadow: .34, hollow: .1, edge: .12, reach: 3, bump: 1.4 }, piece: [.2, .2, 0, .07], stain: .1, moss: .5, run: .7, drink: .08, env: 1.35,
    paint(s) {
      const C = 64, r = new Rng(51), v = cloud(52, 9), f = cloud(53, 60, 60, 2), k = Array.from({ length: 64 }, () => ({ t: r.range(.96, 1.02), x: r.range(-1, 1), y: r.range(-1, 1), chip: r.chance(.07) }))
      each((x, y, i) => {
        const T = k[(y >> 6) * 8 + (x >> 6)], lx = x & 63, ly = y & 63, d = Math.min(lx, C - 1 - lx, ly, C - 1 - ly), on = smooth(.4, 1.6, d), g = .6 + (f[i] - .5) * .26 - .08 * v[i]
        s.h[i] = lerp(.1, .62 + .2 * smooth(1.5, 6, d) + ((T.x * (lx - 32) + T.y * (ly - 32)) / 32) * .1, on)
        const vein = Math.abs(v[i] - .5) < .018 ? .955 : 1, shine = .05 * smooth(10, 56, ly) + (Math.abs(lx - ly * .55 - 10) < 6 && ly > 14 && ly < 56 ? .055 : 0) + (Math.abs(lx - ly * .55 - 22) < 2 && ly > 14 && ly < 56 ? .055 : 0), c = (.86 * T.t + shine) * vein
        s.set(i, [g, g * .95, g * .86]); s.mix(i, [c * .985, c, c * .995], on); s.rough[i] = lerp(.95, .13 + .05 * f[i], on)
        if (T.chip && Math.hypot(lx - 6, ly - 5) < 6 + f[i] * 7) { s.set(i, [.7, .58, .48]); s.h[i] = .3; s.rough[i] = .95 }
      })
    },
  },
  // Cast concrete: prints of the formwork boards, tie holes with rust, air bubbles, pour lines.
  beton: {
    label: 'Beton cor', size: [2.4, 2.4], depth: .008, light: { shadow: .5, hollow: .3, edge: .3, reach: 5 }, piece: [1.2, 2.4, 0, .16], stain: .42, moss: 1, run: 1.1, drink: .9,
    paint(s) {
      const a = cloud(61, 4), b = cloud(62, 18), f = cloud(63, 128, 128, 2), low = noise(64, 3, 40), r = new Rng(65), seams = [0, 171, 342]
      each((x, y, i) => {
        const dx = Math.min(x & 255, 255 - (x & 255)), dy = Math.min(...seams.map(q => Math.min(Math.abs(y - q), S - Math.abs(y - q)))), v = .67 + (a[i] - .5) * .2 + (b[i] - .5) * .1 + (f[i] - .5) * .07 + (low[i] - .5) * .06, lap = y < 171 ? .02 : y < 342 ? -.03 : .01
        s.h[i] = .55 + (b[i] - .5) * .08 + lap * 2 + (f[i] - .5) * .04; s.set(i, [v + lap, (v + lap) * 1.0, (v + lap) * .975]); s.rough[i] = .84 + (b[i] - .5) * .2
        if (dx < 1.6 || dy < 1.4) { s.h[i] = .92; s.mul(i, 1.06) } else if (dx < 5 || dy < 4.5) s.mul(i, .84 + .1 * b[i])
      })
      for (let k = 0; k < 300; k++) { const R = r.next() < .08 ? r.range(1.8, 2.6) : r.range(.6, 1.3), x = r.range(0, S), y = r.range(0, S); if (a[Math.floor(y) * S + Math.floor(x)] < .5) s.dab(x, y, R, R, i => { s.h[i] = .3; s.mul(i, .74) }) }
      for (const y of [84, 256, 428]) for (const x of [52, 204, 308, 460]) { s.dab(x, y, 6.5, 6.5, (i, d) => { s.mul(i, d < .72 ? .45 : 1.1); s.h[i] = d < .72 ? .05 : .66 }); s.dab(x, y, 2, 2, i => s.set(i, [.4, .23, .13])); if (r.chance(.75)) s.run(x, y - 6, r.range(40, 120), r.range(2.4, 4.4), [.47, .27, .14], r.range(.3, .62), 1, r) }
      for (let k = 0; k < 16; k++) s.run(r.range(0, S), r.pick(seams) + S, r.range(50, 150), r.range(2, 7), [.27, .26, .23], r.range(.12, .34), 1, r)
    },
  },
  // Metal cladding: big flat sheets, black joints, bolts at the corners, every sheet mirrors the sky a little differently.
  aluminium: {
    label: 'Panel aluminium', size: [2.4, 1.8], depth: .009, light: { shadow: .4, hollow: .05, edge: .1, reach: 4 }, piece: [1.2, .9, 0, .16], stain: .1, moss: .15, run: .75, drink: .03, metalness: .82, env: 1.5,
    paint(s) {
      const r = new Rng(71), hair = noise(72, 512, 3), b = cloud(73, 5), T = Array.from({ length: 4 }, () => ({ x: r.range(-1, 1), y: r.range(-1, 1), k: r.range(.95, 1.03) }))
      each((x, y, i) => {
        const p = T[(y >> 8) * 2 + (x >> 8)], lx = (x & 255) / 255, ly = (y & 255) / 255, d = Math.min(x & 255, 255 - (x & 255), y & 255, 255 - (y & 255)), on = smooth(1.8, 3.4, d)
        s.h[i] = lerp(.02, .5 + .13 * Math.sin(lx * 3.14) * Math.sin(ly * 3.14) + p.x * .08 * lx + p.y * .08 * ly + (b[i] - .5) * .05, on)
        const v = (.7 + .16 * smooth(.1, 1, ly) + (hair[i] - .5) * .018 + (d < 7 ? .05 : 0) + (Math.abs(lx + ly * .35 - .5 - p.x * .12) < .07 ? .07 : 0) + (Math.abs(lx + ly * .35 - .66 - p.x * .12) < .018 ? .06 : 0)) * p.k; s.set(i, [.045, .045, .05]); s.mix(i, [v * .985, v, v * 1.015], on); s.rough[i] = lerp(.85, .27 + (hair[i] - .5) * .04, on); s.metal[i] = on
      })
      for (const cy of [0, 256]) for (const cx of [0, 256]) for (const [x, y] of [[14, 14], [242, 14], [14, 242], [242, 242], [128, 242], [128, 14]]) {
        if (r.chance(.6)) s.run(cx + x, cy + y - 3, r.range(16, 52), 2.2, [.5, .28, .13], r.range(.35, .7), .15, r)
        s.dab(cx + x, cy + y, 4.2, 4.2, (i, d, u, v) => { s.h[i] += d < .75 ? .3 : -.1; s.mul(i, d < .75 ? 1.06 + .3 * (v - u * .4) : .5) })
      }
      for (let k = 0; k < 22; k++) s.run(r.range(0, S), r.pick([253, 509]), r.range(20, 90), r.range(1.5, 4), [.3, .29, .26], r.range(.1, .28), .6, r)
    },
  },
  // Upright boards: every board its own tone, grain lines, knots, nail heads.
  kayu: {
    label: 'Papan kayu', size: [1.4, 2.4], depth: .009, light: { shadow: .5, hollow: .3, edge: .12, reach: 5 }, piece: [.175, 90, 0, .3], stain: .26, moss: .7, run: .7, drink: .8,
    paint(s) {
      const r = new Rng(81), g = noise(82, 170, 7), w = cloud(83, 10, 4, 3), f = noise(84, 256, 30), pal = ['#9c6b42', '#8a5a36', '#a97a4e', '#7b4e30', '#93663f', '#b0855a', '#86603f', '#9f7148'].map(hex)
      const P = pal.map(c => ({ c, joint: r.range(0, S), twist: r.range(0, 9), h: r.range(-.12, .12), knots: Array.from({ length: r.int(0, 2) }, () => [r.range(14, 50), r.range(0, S), r.range(3, 6)]) }))
      each((x, y, i) => {
        const p = P[x >> 6], lx = x & 63, d = Math.min(lx, 63 - lx), dj = Math.min(Math.abs(y - p.joint), S - Math.abs(y - p.joint)); let bend = 0, dark = 0
        for (const [kx, ky, kr] of p.knots) { const dy = Math.min(Math.abs(y - ky), S - Math.abs(y - ky)), q = Math.hypot((lx - kx) / kr, dy / (kr * 1.7)); bend += 3.4 * Math.exp(-q * .55); if (q < 1) dark = Math.max(dark, 1 - q * .5) }
        const ring = Math.pow(.5 + .5 * Math.sin(lx * .42 + w[i] * 9 + p.twist + bend * 2), 2.2), k = .9 + .22 * (g[i] - .5) + .12 * (f[i] - .5) - .2 * ring - .5 * dark, gap = d < 1.5 || dj < 1.2
        s.set(i, p.c, 1.12 * k); s.mix(i, [.56, .54, .49], .3 * smooth(.45, .85, w[i])); s.h[i] = gap ? .02 : .62 + p.h - .13 * ring + (g[i] - .5) * .12 - (d < 4 ? .14 : 0); s.rough[i] = .74 + .16 * ring; if (gap) s.mul(i, .22)
      })
      for (let b = 0; b < 8; b++) for (const y of [70, 326]) for (const o of [17, 47]) { const x = b * 64 + o; s.run(x, y - 1, r.range(10, 36), 1.8, [.2, .12, .08], .5, 1, r); s.dab(x, y, 2.6, 2.6, (i, _, __, v) => { s.set(i, [.3, .28, .27], 1 + v * .5); s.h[i] = .8 }) }
    },
  },
  // Corrugated zinc: waves, overlapping sheets, screw rows with rust below, bigger rust near the laps.
  seng: {
    label: 'Seng gelombang', size: [1.52, 2], depth: .017, light: { shadow: .3, hollow: .0, edge: .12, reach: 6 }, piece: [.76, 2, 0, .3], stain: .3, moss: .4, run: .6, drink: .12, metalness: .62, env: 1.25, rust: 1,
    paint(s) {
      const r = new Rng(91), rust = cloud(92, 6), f = cloud(93, 70, 70, 2), spots = Array.from({ length: 500 }, () => [r.range(0, S), r.range(0, S), r.range(-.05, .05)]), lap = 330, near = noise(94, 34)
      each((x, y, i) => {
        const t = x / S * 20, wv = .5 - .5 * Math.cos(t * 6.28318), over = y < lap && y > lap - 460 ? .06 : 0, side = Math.min(x & 255, 255 - (x & 255))
        s.h[i] = .1 + wv * .78 + over + (side < 2 ? .08 : 0); const v = .5 + .27 * wv + .05 * Math.sin(t * 6.28318) + (near[i] - .5) * .07 + (f[i] - .5) * .04; s.set(i, [v * .985, v, v * 1.02]); s.rough[i] = .4 + .14 * f[i]
        const dl = lap - y, edge = dl > 0 && dl < 70 ? 1 - dl / 70 : 0, R = smooth(.72, .95, rust[i] * .7 + edge * .42 + (f[i] - .5) * .3 + (side < 4 ? .12 : 0))
        if (R > 0) { s.mix(i, [.45 + .12 * f[i], .235 + .07 * f[i], .115], R * .88); s.rough[i] = lerp(s.rough[i], .95, R); s.metal[i] = 1 - R }
        if (dl >= 0 && dl < 2.5) s.mul(i, 1.12); if (dl < 0 && dl > -5) s.mul(i, .5); if (side < 1.2) s.mul(i, .55)
      })
      spots.forEach(([x, y, k]) => s.dab(x, y, 8, 8, i => s.mul(i, 1 + k)))
      for (const y of [lap - 22, 74]) for (let w = 1; w < 20; w += 3) { const x = (w + .5) * (S / 20); s.run(x, y - 2, r.range(26, 100), r.range(2.2, 4), [.42, .2, .09], r.range(.5, .9), 0, r); s.dab(x, y, 4.6, 4.6, (i, d, u, v) => { s.h[i] += .2 * (1 - d); s.set(i, d < .6 ? [.55, .54, .52] : [.2, .13, .1], 1 + (v - u) * .3) }) }
    },
  },
  // Clay roof tiles: each has a round roll and a hollow pan, lower lip over the next row, moss in the hollows.
  genteng: {
    label: 'Genteng tanah liat', size: [1.76, 2], depth: .05, light: { shadow: .66, hollow: .3, edge: .1, reach: 12, bump: .8 }, piece: [.22, .25, 0, .36], stain: .4, moss: 0, run: .0, drink: .9,
    paint(s) {
      const r = new Rng(101), f = cloud(102, 60, 60, 3), m = cloud(103, 7), e = cloud(104, 20), pal = ['#b2603c', '#a55638', '#bd6c46', '#984c35', '#8b4632', '#b66b4b', '#a86042', '#6d4236'].map(hex), T = Array.from({ length: 64 }, () => ({ c: r.pick(pal), k: r.range(.92, 1.07), h: r.range(-.05, .05), skew: r.range(-.05, .05) }))
      each((x, y, i) => {
        const u = (x & 63) / 64, pan = u > .4 ? Math.sin((3.14159 * (u - .4)) / .6) : 0, roll = u <= .4 ? Math.sin((3.14159 * u) / .4) : 0; let row = y >> 6, v = (y & 63) / 64 - .1 * pan
        let t = T[row * 8 + (x >> 6)]; v -= t.skew * (u - .5); if (v < 0) { row = wrap(row - 1, 8); t = T[row * 8 + (x >> 6)]; v += 1 }
        const lip = smooth(0, .07, v), side = u > .97 || u < .02
        s.h[i] = .16 + roll * .36 - pan * .1 + (1 - v) * .3 * lip + t.h + (f[i] - .5) * .04 - (side ? .1 : 0)
        s.set(i, t.c, t.k * (.92 + .22 * (f[i] - .5) + .1 * roll) * (v > .86 ? .8 : 1)); if (side) s.mul(i, .6); s.rough[i] = .84
        const moss = smooth(.56, .8, m[i] * .7 + pan * .2 + (v < .22 ? .16 : 0) + (f[i] - .5) * .3); s.mix(i, [.24, .26, .15], moss * .72); s.h[i] += moss * .03; s.mix(i, [.14, .11, .09], .45 * smooth(.62, .85, e[i]) * (.4 + pan))
      })
      for (let k = 0; k < 44; k++) s.dab(r.range(0, S), r.range(0, S), r.range(2, 6), r.range(2, 5), (i, d) => { if (d + f[i] * .5 < 1) s.mix(i, [.68, .68, .56], .5) })
    },
  },
}

// ---------------------------------------------------------------- walls and roofs on screen
let _noise: THREE.DataTexture | undefined
/** Four unrelated random fields in one picture: big stains, middle blotches, fine grain, thin columns for water runs. */
function noiseTex() {
  if (_noise) return _noise
  const n = 256, a = [cloud(201, 4, 4, 5, n), cloud(202, 9, 9, 4, n), cloud(203, 64, 64, 2, n), cloud(204, 40, 40, 3, n)], d = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = a[k][i] * 255
  return (_noise = data(d, n, n, false))
}
const inject = (s: string, at: string, code: string) => { if (!s.includes(at)) console.warn('materials: shader part missing', at); return s.replace(at, code) }

const WALL_VERT = /* glsl */`
#ifdef USE_INSTANCING
  mat4 suM = modelMatrix * instanceMatrix;
#else
  mat4 suM = modelMatrix;
#endif
vSuP = (suM * vec4(transformed, 1.)).xyz; vSuN = mat3(suM) * objectNormal; vWear = wear;`
const WALL_PARS = /* glsl */`
varying vec3 vSuP; varying vec3 vSuN; varying vec4 vWear;
uniform sampler2D uColorTex, uReliefTex, uNoiseTex; uniform vec2 uSize; uniform vec4 uPiece; uniform vec4 uDirt; uniform float uWet, uBump, uRust, uTurn;
float suHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`
const WALL_COLOR = /* glsl */`
// Lay the material out in metres: across the wall and up along it. Works for walls, slopes and floors.
vec3 suN = normalize(vSuN);
#ifdef DOUBLE_SIDED
  suN *= gl_FrontFacing ? 1. : -1.;
#endif
vec3 suT = abs(suN.y) > .97 ? vec3(1., 0., 0.) : normalize(vec3(suN.z, 0., -suN.x)), suB = cross(suN, suT);
if (uTurn > .5) { vec3 k = suT; suT = suB; suB = -k; } // grain along a beam
vec2 suV = vec2(dot(vSuP, suT), dot(vSuP, suB)), suQ = suV / uSize;
float suWall = 1. - smoothstep(.35, .8, abs(suN.y));
vec4 suC = texture2D(uColorTex, suQ), suR = texture2D(uReliefTex, suQ);
vec2 suO = (uTurn > .5 ? vec2(-suV.y, suV.x) : suV) + floor(suN.xz * 7.) * 3.7; // neighbours around a corner get other stains
vec4 suBig = texture2D(uNoiseTex, suO / 13.7), suMid = texture2D(uNoiseTex, suO.yx / 5.3 + .37), suFine = texture2D(uNoiseTex, suO / .9);
diffuseColor.rgb *= suC.rgb;`
const WALL_DIRT = /* glsl */`
{
  // every brick, tile or board gets its own tone, never repeating; fades out before it can shimmer
  vec2 c = suV / uPiece.xy, w = fwidth(c); c.x += uPiece.z * mod(floor(c.y), 2.);
  float tone = (suHash(floor(c) + floor(suN.xz * 5.) * 17.) - .5) * uPiece.w * (1. - smoothstep(.25, .8, max(w.x, w.y)));
  diffuseColor.rgb *= 1. + tone;
  // sandy grain for when you stand right in front of it; glazed and metal faces stay clean
  diffuseColor.rgb *= 1. + (texture2D(uNoiseTex, suO * 2.3).b - .5) * .34 * smoothstep(.55, .95, suR.b);
  // big soft stains, much larger than the texture, so its repeats do not show
  float big = suBig.r * .6 + suMid.g * .4;
  diffuseColor.rgb *= mix(1. - uDirt.x, 1. + uDirt.x * .35, smoothstep(.3, .66, big));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.93, .9, .8), smoothstep(.5, .75, suMid.r) * uDirt.x * 1.4);
  // long faint rain marks down the whole wall
  float col = texture2D(uNoiseTex, vec2(suO.x * .42, suO.y * .021)).a;
  diffuseColor.rgb *= 1. - suWall * uDirt.x * .55 * smoothstep(.55, .85, col);
}
float suKnown = 1. - step(.5, vWear.w), suMoss = 0., suRun = 0., suRust = 0.;
if (uRust > 0.) { // big rust patches that never come back in the same shape, running down a little
  float a = texture2D(uNoiseTex, suO / vec2(2.3, 3.4)).g * .5 + texture2D(uNoiseTex, suO / vec2(5.1, 7.7) + .31).r * .42 + suFine.r * .16 + texture2D(uNoiseTex, vec2(suO.x * 1.1, suO.y * .12)).a * .14;
  suRust = smoothstep(.66, .73, a) * uRust; float ring = smoothstep(.6, .67, a) * uRust;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.78, .6, .45), ring * .7); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.09, .032, .014), vec3(.26, .1, .032), suFine.b * .5 + suMid.g * .5) * (.7 + .5 * suR.a), suRust * .92);
}
if (suKnown > .5) {
  float up = max(vWear.x, 0.), n = suMid.g * .5 + suFine.b * .3 + suBig.g * .2;
  // earth splashed up by rain, then moss that sits in the hollows and creeps higher in damp spots
  float splash = (1. - smoothstep(.02, .42, up + (n - .5) * .35)) * uDirt.y * suWall;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .145, .095), clamp(splash * .5, 0., .6));
  float reach = mix(.1, .85, smoothstep(.34, .72, suBig.g * .6 + suMid.r * .4));
  suMoss = smoothstep(.42, .86, (1. - smoothstep(0., reach, up)) * .74 + (n - .5) * 1.15 + (.55 - suR.a) * .4) * uDirt.y * suWall;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.028, .036, .018), vec3(.1, .115, .045), suFine.b * .7 + suMid.g * .3) * (.65 + .8 * suR.a), clamp(suMoss, 0., 1.) * .82);
  // water runs below a sill: strongest right under it, broken into thin columns
  float d = vWear.y, a = texture2D(uNoiseTex, vec2(suO.x * 1.15, suO.y * .035)).a, b = texture2D(uNoiseTex, vec2(suO.x * .31 + .2, suO.y * .06)).r;
  suRun = step(0., d) * smoothstep(.4, .74, a * .72 + b * .42) * exp(-d * (.75 + a)) * smoothstep(-.01, .03, d) * uDirt.z;
  suRun = max(suRun, vWear.z * smoothstep(.35, .8, a * .7 + b * .5));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.3, .28, .235), clamp(suRun, 0., .95) * .85);
}
float suSoak = uWet * mix(1., .35 + .65 * smoothstep(.3, .62, texture2D(uNoiseTex, vec2(suO.x * .5, suO.y * .05)).a * .6 + suBig.r * .5), suWall);
diffuseColor.rgb *= mix(1., .46, suSoak * uDirt.w);`
const WALL_ROUGH = /* glsl */`
float roughnessFactor = roughness * mix(suR.b, .95, clamp(suMoss + suRust + suRun * .5, 0., 1.));
roughnessFactor = mix(roughnessFactor, mix(.1, .42, suR.b), suSoak * .85);`
const WALL_NORMAL = /* glsl */`
vec2 suG = (suR.rg * 255. - 128.) / 127.; vec3 suL = vec3(suG, sqrt(max(1. - dot(suG, suG), .05))); suL.xy *= uBump * (1. - .35 * suSoak);
normal = normalize((viewMatrix * vec4(normalize(suT * suL.x + suB * suL.y + suN * suL.z), 0.)).xyz);`

const paintCache = new Map<Surface, { color: THREE.DataTexture; relief: THREE.DataTexture }>()
/** The two painted pictures of a material: color (alpha = how metallic) and relief (tilt x, tilt y, roughness, height). */
export function surfaceTextures(name: Surface) {
  let t = paintCache.get(name); if (!t) { const q = SURFACES[name], s = new Sheet(); q.paint(s); paintCache.set(name, (t = s.finish(q.size, q.depth, q.light))) }
  return t
}
/** One wall or roof material. Vertex colours tint it, exactly like the present game materials. turn = lay it sideways, for beams and sills. */
export function surfaceMaterial(name: Surface, turn = false): THREE.MeshStandardMaterial {
  const q = SURFACES[name], t = surfaceTextures(name), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: q.metalness ?? 0, envMapIntensity: q.env ?? 1 }), p = q.piece ?? [9, 9, 0, 0]
  const u = { uColorTex: { value: t.color }, uReliefTex: { value: t.relief }, uNoiseTex: { value: noiseTex() }, uSize: { value: new THREE.Vector2(...q.size) }, uPiece: { value: new THREE.Vector4(...p) }, uDirt: { value: new THREE.Vector4(q.stain, q.moss, q.run, q.drink) }, uWet: wetness, uBump: { value: 1 }, uRust: { value: q.rust ?? 0 }, uTurn: { value: turn ? 1 : 0 } }
  m.name = name; m.userData.surface = u
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = 'attribute vec4 wear; varying vec3 vSuP; varying vec3 vSuN; varying vec4 vWear;\n' + inject(s.vertexShader, '#include <project_vertex>', '#include <project_vertex>\n' + WALL_VERT)
    let f = inject(s.fragmentShader, '#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + WALL_PARS)
    f = inject(f, '#include <map_fragment>', WALL_COLOR); f = inject(f, '#include <color_fragment>', '#include <color_fragment>\n' + WALL_DIRT)
    f = inject(f, '#include <roughnessmap_fragment>', WALL_ROUGH); f = inject(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * suC.a * (1. - clamp(suMoss + suRust + suRun, 0., 1.) * .9);')
    s.fragmentShader = inject(f, '#include <normal_fragment_maps>', WALL_NORMAL)
  }
  m.customProgramCacheKey = () => 'steenberg-surface-4'
  return m
}
/** All ten, painted once and shared. */
export function makeMaterials() {
  return Object.fromEntries((Object.keys(SURFACES) as Surface[]).map(k => [k, surfaceMaterial(k)])) as Record<Surface, THREE.MeshStandardMaterial>
}
/** Swap into the record that materials() of buildings.ts returns: same keys, better surfaces. Unknown keys stay as they are. */
export function mergeIntoGame<T extends Record<string, THREE.Material>>(old: T, now = makeMaterials()): T {
  const worn = surfaceMaterial('plester'); worn.userData.surface.uDirt.value.set(.55, 1.2, 1.2, .8)
  const swap: Record<string, THREE.Material> = { plaster: now.plester, plasterOld: worn, concrete: now.beton, wood: now.kayu, zinc: now.seng, tile: now.genteng, stone: now.batuKali, brick: now.bata, ceramic: now.keramik }
  const out: Record<string, THREE.Material> = { ...old, ...now }; for (const k in swap) if (k in old) out[k] = swap[k]
  return out as T
}
export type Sill = { x0: number; z0: number; x1: number; z1: number; y: number }
/**
 * Tell a finished wall mesh (world coordinates) where its ground is and where water drips from. Adds the attribute "wear":
 * x = metres above the ground, y = metres below a sill (-1 = none), z = extra grime 0..1, w = 0.
 * A builder that knows its own windows can write the same four numbers itself.
 */
export function markWear(g: THREE.BufferGeometry, ground: (x: number, z: number) => number, sills: Sill[] = []) {
  const p = g.attributes.position, w = new Float32Array(p.count * 4), cell = new Map<string, Sill[]>(), C = 6, key = (x: number, z: number) => Math.floor(x / C) + '|' + Math.floor(z / C)
  for (const s of sills) { const k = key((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2); let a = cell.get(k); if (!a) cell.set(k, (a = [])); a.push(s) }
  const n = g.index ? g.index.count : p.count, at = (i: number) => (g.index ? g.index.getX(i) : i)
  for (let i = 0; i < p.count; i++) { w[i * 4] = p.getY(i) - ground(p.getX(i), p.getZ(i)); w[i * 4 + 1] = -1 }
  if (sills.length) for (let i = 0; i < n; i += 3) {
    const q = [at(i), at(i + 1), at(i + 2)], top = Math.max(...q.map(k => p.getY(k))), cx = q.reduce((s, k) => s + p.getX(k), 0) / 3, cz = q.reduce((s, k) => s + p.getZ(k), 0) / 3
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of cell.get(key(cx + a * C, cz + b * C)) ?? []) {
      const dx = s.x1 - s.x0, dz = s.z1 - s.z0, L = Math.hypot(dx, dz) || 1, t = ((cx - s.x0) * dx + (cz - s.z0) * dz) / L, off = Math.abs((cx - s.x0) * dz - (cz - s.z0) * dx) / L
      if (off < .06 && t > 0 && t < L && Math.abs(top - s.y) < .06) for (const k of q) w[k * 4 + 1] = s.y - p.getY(k)
    }
  }
  g.setAttribute('wear', new THREE.BufferAttribute(w, 4)); return g
}

// ================================================================ cars and scooters
/** Lamp brightness of every vehicle at once: x = head lamps, y = tail lamps. */
export const vehicleLamps = { value: new THREE.Vector2(.12, .15) }
type Dim = { L: number; W: number; H: number; sill: number; belt: number; R: number; zf: number; zr: number; g: number[]; pillars: number[]; gaps: number[]; van: boolean; bed: boolean }
type Handle = { x: number; y: number; z: number }
/** Read the size of a car from its spec, or measure its body when a number is missing. */
function measure(spec: Record<string, unknown> | undefined, body: THREE.BufferGeometry): Dim {
  body.computeBoundingBox(); const b = body.boundingBox!, s = spec ?? {}, H = b.max.y, L = b.max.z - b.min.z, n = (k: string, d: number) => (typeof s[k] === 'number' ? (s[k] as number) : d), a = (k: string, d: number[]) => (Array.isArray(s[k]) && (s[k] as unknown[]).every(v => typeof v === 'number') ? (s[k] as number[]) : d)
  const l = n('L', L), g = a('g', [-l * .45, l * .26, -l * .4, l * .1])
  return { L: l, W: n('W', b.max.x - b.min.x), H: n('H', H), sill: n('sill', Math.max(.2, b.min.y)), belt: n('belt', H * .6), R: n('R', .31), zf: n('zf', l * .3), zr: n('zr', -l * .3), g: g.length >= 4 ? g : [-l * .45, l * .26, -l * .4, l * .1], pillars: a('pillars', [.03, .47, .96]), gaps: a('gaps', []), van: !!s.van, bed: !!s.bed }
}
type Skin = { tex: THREE.DataTexture; fit: THREE.Vector4 }
/**
 * The drawing on a car body, laid on from the sides, the top and the ends.
 * Four pictures in one: panel gaps, relief (creases, lips, recesses), where dirt lands, where rust starts.
 */
function paintSkin(D: Dim, body: THREE.BufferGeometry, handles: Handle[], seed: number): Skin {
  const N = 1024, r = new Rng(seed), hL = D.L / 2 + .12, hW = D.W / 2 + .05, H = D.H + .1, pad = 10, k = Math.min((N - pad) / (hL * 2 + hW), (N - pad * 2) / (H * 2 + hW)), AR = D.R + .07, [b0, b1, r0, r1] = D.g
  const layer = (base: string) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true })!; x.fillStyle = base; x.fillRect(0, 0, N, N); x.lineCap = x.lineJoin = 'round'; return x }
  const gap = layer('#000'), rel = layer('#808080'), dirt = layer('#000'), rust = layer('#000'), all = [gap, rel, dirt, rust]
  type Pt = [number, number]
  const region = (ox: number, oy: number, u0: number, w: number, h: number, draw: () => void) => { for (const c of all) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(ox, oy, w * k + pad * .8, h * k + pad * .8); c.clip(); c.setTransform(k, 0, 0, k, ox + u0 * k, oy) } draw(); for (const c of all) c.restore() }
  const path = (c: CanvasRenderingContext2D, p: Pt[], w: number, style: string, close = false) => { c.strokeStyle = style; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); if (close) c.closePath(); c.stroke() }
  const seam = (p: Pt[], w = .013, close = false) => { path(rel, p, w * 3, 'rgba(70,70,70,.55)', close); path(rel, p, w * 1.3, 'rgba(0,0,0,.9)', close); path(gap, p, w, 'rgba(255,255,255,.95)', close) }
  const soft = (c: CanvasRenderingContext2D, p: Pt[], w: number, a: number, rgb = '255,255,255') => { for (let i = 5; i > 0; i--) path(c, p, (w * i) / 5, `rgba(${rgb},${a / 3.2})`) }
  const glow = (c: CanvasRenderingContext2D, x: number, y: number, R: number, a: number) => { const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2) }
  /** a pressed crease: rises slowly from below, drops sharply above */
  const crease = (p: Pt[], up: number, a: number) => { for (let i = 0; i < 30; i++) path(rel, p.map(q => [q[0], q[1] - (up * i) / 30] as Pt), up / 4, `rgba(255,255,255,${a * (1 - i / 30) * .11})`); path(rel, p.map(q => [q[0], q[1] + .014] as Pt), .02, 'rgba(60,60,60,.7)') }
  const round = (x0: number, y0: number, x1: number, y1: number, q: number): Pt[] => { const o: Pt[] = []; for (const [cx, cy, a] of [[x1 - q, y1 - q, 0], [x0 + q, y1 - q, 1], [x0 + q, y0 + q, 2], [x1 - q, y0 + q, 3]]) for (let i = 0; i <= 4; i++) { const t = (a + i / 4) * 1.5708; o.push([cx + Math.cos(t) * q, cy + Math.sin(t) * q]) } return o }
  // height of the bonnet and boot along the car, measured on the real body
  const P = body.attributes.position, bins = new Float32Array(40); for (let i = 0; i < P.count; i++) { const q = clamp(Math.floor(((P.getZ(i) + D.L / 2) / D.L) * 40), 0, 39); bins[q] = Math.max(bins[q], P.getY(i)) }
  const topAt = (z: number) => bins[clamp(Math.floor(((z + D.L / 2) / D.L) * 40), 0, 39)] || D.belt
  const yb = D.belt - .03, yr = D.H - .07, edgeZ = (t: number, y: number) => { const j = clamp((y - yb) / (yr - yb)); return lerp(lerp(b0, r0, j), lerp(b1, r1, j), t) }
  const arch = (z: number, q: number): Pt[] => Array.from({ length: 21 }, (_, i): Pt => { const a = (-.12 + (i / 20) * 1.24) * Math.PI; return [z - Math.cos(a) * q, D.R + Math.sin(a) * q] })
  const span = (z0: number, z1: number, y: (z: number) => number, n = 24): Pt[] => Array.from({ length: n + 1 }, (_, i): Pt => { const z = lerp(z0, z1, i / n); return [z, y(z)] })
  const made = D.gaps.length > 1 // shut lines, seals and lamps are already modelled: only add what paint can add
  const ps = D.pillars, doors = made ? [] : ps.length > 3 ? [2, 1] : ps.length > 2 ? [1, 0] : [0]
  for (const side of [1, -1]) region(pad / 2, side > 0 ? pad / 2 : pad / 2 + H * k + pad, hL, hL * 2, H, () => {
    // creases first, so the gaps cut through them
    crease(span(-D.L / 2 + .12, D.L / 2 - .3, z => D.belt - .085 - .02 * smooth(0, D.L / 2, z)), .11, .5); crease(span(D.zr + AR + .04, D.zf - AR - .04, () => D.sill + .2), .07, .42)
    for (const z of [D.zf, D.zr]) { path(rel, arch(z, AR + .018), .04, 'rgba(255,255,255,.4)'); path(rel, arch(z, AR + .046), .012, 'rgba(50,50,50,.6)'); path(gap, arch(z, AR + .046), .01, 'rgba(255,255,255,.22)') }
    for (const [n, i] of doors.entries()) {
      const pa = ps[i], pb = ps[i + 1]; if (pb === undefined) continue
      const lo = D.sill + .1, cut = (z: number, y: number, c: number, s: number) => { const q = AR + .075, v = q * q - (y - D.R) ** 2; return v > 0 ? (s > 0 ? Math.max(z, c + Math.sqrt(v)) : Math.min(z, c - Math.sqrt(v))) : z }, a: Pt[] = [], b: Pt[] = []
      for (let q = 0; q <= 14; q++) { const y = lerp(yr - .01, lo, q / 14); a.push([cut(edgeZ(pa, y), y, D.zr, 1), y]); b.push([cut(edgeZ(pb, y), y, D.zf, -1), y]) }
      seam([...a.slice(0, -1), [a[14][0], lo + .045], [a[14][0] + .045, lo], [b[14][0] - .045, lo], [b[14][0], lo + .045], ...b.slice(0, -1).reverse()], .013, true)
      soft(rust, [[a[14][0], lo], [b[14][0], lo]], .13, .75); glow(rust, a[14][0], lo, .16, .8)
      // handle: use the modelled one when the body has it, else paint one
      const found = handles.filter(h => Math.sign(h.x) === side && h.z > Math.min(a[8][0], b[8][0]) - .3 && h.z < Math.max(a[8][0], b[8][0]) + .3), at: Pt = found[0] ? [found[0].z, found[0].y] : [edgeZ(pa, D.belt) + .17, D.belt - .14]
      path(rel, [[at[0] - .07, at[1]], [at[0] + .07, at[1]]], .075, 'rgba(40,40,40,.9)'); path(gap, [[at[0] - .07, at[1] - .008], [at[0] + .07, at[1] - .008]], .062, 'rgba(255,255,255,.42)')
      if (!found.length) { path(rel, [[at[0] - .085, at[1] + .012], [at[0] + .085, at[1] + .012]], .026, 'rgba(255,255,255,1)'); path(gap, [[at[0] - .085, at[1] - .01], [at[0] + .085, at[1] - .01]], .01, 'rgba(255,255,255,.8)') }
      if (n === 0) { path(rel, [[at[0] - .125, at[1]], [at[0] - .124, at[1]]], .022, 'rgba(0,0,0,.9)'); path(gap, [[at[0] - .125, at[1]], [at[0] - .124, at[1]]], .013, 'rgba(255,255,255,.9)') }
      if (D.van && n === 1) seam([[a[8][0] - .02, D.belt - .2], [Math.max(-D.L / 2 + .15, a[8][0] - .95), D.belt - .2]], .02) // slide rail
      // black rubber around the glass
      const q = (t: number, j: number): Pt => { const y = lerp(yb, yr, j); return [lerp(lerp(b0, r0, j), lerp(b1, r1, j), t), y] }; path(gap, [q(pa + .02, .1), q(pb - .02, .1), q(pb - .02, .92), q(pa + .02, .92)], .035, 'rgba(255,255,255,.75)', true)
    }
    if (made) {
      const lo = D.sill + .1, hi = D.belt - .04; D.gaps.forEach((z, i) => {
        const arc = [D.zf, D.zr].reduce((y, c) => { const v = (AR + .02) ** 2 - (z - c) ** 2; return v > 0 ? Math.max(y, D.R + Math.sqrt(v)) : y }, lo); soft(gap, [[z, arc + .02], [z, hi]], .09, .2); path(rel, [[z, arc + .02], [z, hi]], .03, 'rgba(60,60,60,.7)'); glow(rust, z, lo, .17, .85)
        const n = D.gaps[i + 1]; if (n !== undefined && !(D.bed && i > 0)) { const c = (q: number) => (Math.abs(q - D.zr) < AR + .06 ? D.zr + AR + .07 : Math.abs(q - D.zf) < AR + .06 ? D.zf - AR - .07 : q); seam([[c(z), lo], [c(n), lo]], .012); soft(rust, [[c(z), lo], [c(n), lo]], .13, .75) }
      })
      for (const h of handles.filter(h => Math.sign(h.x) === side && D.gaps.some(z => Math.abs(z - h.z) < .3))) { path(rel, [[h.z - .06, h.y], [h.z + .06, h.y]], .085, 'rgba(50,50,50,.9)'); soft(gap, [[h.z - .06, h.y - .012], [h.z + .06, h.y - .012]], .085, .55); if (h === handles.filter(q => Math.sign(q.x) === side).sort((a, b) => b.z - a.z)[0]) path(gap, [[h.z, h.y - .055], [h.z + .001, h.y - .055]], .02, 'rgba(255,255,255,.8)') }
    }
    if (!made && ps.length > 3) { const q = (t: number, j: number): Pt => { const y = lerp(yb, yr, j); return [lerp(lerp(b0, r0, j), lerp(b1, r1, j), t), y] }; path(gap, [q(ps[0] + .02, .1), q(ps[1] - .02, .1), q(ps[1] - .02, .92), q(ps[0] + .02, .92)], .035, 'rgba(255,255,255,.75)', true) }
    if (side < 0 && made) { glow(rust, D.zr - AR * .2, topAt(-1.5) - .27, .12, .6); glow(dirt, D.zr - AR * .2, topAt(-1.5) - .3, .16, .35) }
    if (side < 0 && (!made || D.bed)) { const z = D.bed ? Math.max(D.zr - AR - .16, -D.L / 2 + .3) : Math.max(D.zr - .1, -D.L / 2 + .42), y = D.bed ? D.belt - .2 : Math.min(D.belt - .2, D.R + AR + .16), f = round(z - .08, y - .075, z + .08, y + .075, .03); seam(f, .011, true); glow(rust, z, y - .08, .12, .55); path(rel, [[z + .05, y - .02], [z + .05, y + .02]], .02, 'rgba(0,0,0,.6)'); path(gap, [[z + .055, y - .02], [z + .055, y + .02]], .012, 'rgba(255,255,255,.6)') }
    const bumper = D.sill + .25; if (!made) seam([[D.zf + Math.sqrt(Math.max(AR * AR - (bumper - D.R) ** 2, 0)) + .02, bumper], [D.L / 2 + .1, bumper + .015]], .015); if (!made) seam([[D.zr - Math.sqrt(Math.max(AR * AR - (bumper - D.R) ** 2, 0)) - .02, bumper], [-D.L / 2 - .1, bumper + .015]], .015)
    if (!D.van && !made) { seam(span(b1 + .02, D.L / 2 - .22, z => Math.min(topAt(z), D.belt + .03) - .05), .013); if (b0 > -D.L / 2 + .3) seam(span(-D.L / 2 + .16, b0 - .02, z => Math.min(topAt(z), D.belt + .04) - .05), .012) }
    // dirt thrown up behind the wheels and along the sill
    const g = dirt.createLinearGradient(0, D.sill - .05, 0, D.belt * .92); g.addColorStop(0, 'rgba(255,255,255,.62)'); g.addColorStop(.35, 'rgba(255,255,255,.26)'); g.addColorStop(1, 'rgba(255,255,255,0)'); dirt.fillStyle = g; dirt.fillRect(-hL, 0, hL * 2, H)
    for (const z of [D.zf, D.zr]) { soft(dirt, arch(z, AR + .03), .24, .55); glow(dirt, z - AR - .12, D.sill + .06, .56, .85); glow(dirt, z - AR + .02, D.R + .2, .34, .45); soft(rust, arch(z, AR + .02), .16, .95); glow(rust, z - AR - .03, D.sill + .08, .2, .9) }
    soft(rust, [[D.zr + AR, D.sill + .02], [D.zf - AR, D.sill + .02]], .16, .8); for (let i = 0; i < 5; i++) glow(rust, r.range(-D.L * .45, D.L * .45), r.range(D.sill + .1, D.belt), r.range(.05, .16), r.range(.3, .75))
  })
  region(pad / 2, pad / 2 + (H * k + pad) * 2, hL, hL * 2, hW, () => {
    const w = D.W / 2, front = D.L / 2 - .17, rw = w * .8
    if (!D.van) {
      crease([[b1 + .1, w * .52], [front - .05, w * .34]], .05, .45); if (!made) seam([[b1 + .05, w * .84], [front - .14, w * .78], [front, w * .62], [front + .03, 0]], .014)
      if (!made) for (const c of [gap]) { path(c, [[b1 + .015, 0], [b1 - .02, w * .86]], .06, 'rgba(255,255,255,.7)'); for (let i = 0; i < 9; i++) path(c, [[b1 + .055, .1 + i * .045], [b1 + .085, .1 + i * .045]], .016, 'rgba(255,255,255,.8)') } path(rel, [[b1 + .16, w * .4], [b1 + .165, w * .4]], .03, 'rgba(255,255,255,.9)'); path(gap, [[b1 + .175, w * .4], [b1 + .18, w * .4]], .014, 'rgba(255,255,255,.7)')
      soft(rust, [[front, w * .6], [front + .03, 0]], .2, .75); glow(rust, front - .04, w * .5, .22, .7)
      if (b0 > -D.L / 2 + .3 && !made) { seam([[b0 - .06, 0], [b0 - .07, w * .74], [-D.L / 2 + .1, w * .72], [-D.L / 2 + .06, 0]], .014); glow(rust, -D.L / 2 + .15, w * .6, .16, .6) }
    } else if (!made) seam([[b1 + .03, w * .8], [b1 + .03, 0]], .012)
    path(rel, [[r0 + .05, rw * .86], [r1 - .04, rw * .86]], .05, 'rgba(60,60,60,.8)'); path(gap, [[r0 + .05, rw * .86], [r1 - .04, rw * .86]], .018, 'rgba(255,255,255,.7)'); for (const q of [.16, .42, .66]) crease([[r0 + .22, rw * q], [r1 - .22, rw * q]], .035, D.van || D.L < 4.4 ? .3 : .08)
    soft(rust, [[r1 - .06, rw * .9], [r1 - .02, 0]], .16, .6); glow(rust, r1 - .1, rw * .8, .24, .8); glow(rust, lerp(r0, r1, .4), rw * .5, .3, .4)
    dirt.fillStyle = 'rgba(255,255,255,.2)'; dirt.fillRect(-hL, 0, hL * 2, hW)
  })
  for (const e of [1, -1]) region(pad / 2 + hL * 2 * k + pad, e > 0 ? pad / 2 : pad / 2 + H * k + pad, 0, hW, H, () => {
    const w = D.W / 2, y = D.sill + .25; if (made) { soft(rust, [[0, y + .06], [w * .8, y + .06]], .14, .7); glow(rust, w * .55, D.belt - .06, .16, .6); if (e < 0) crease([[.0, y + .36], [w * .7, y + .34]], .05, .4) } else seam([[0, y], [w, y]], .016); if (!made) path(gap, [[0, y - .16], [w * .5, y - .16]], .03, 'rgba(255,255,255,.35)')
    if (made) void 0; else if (e > 0) { if (!D.van) seam([[0, topAt(D.L / 2 - .1) - .04], [w * .8, topAt(D.L / 2 - .1) - .055]], .012); else { seam([[w * .1, D.belt - .06], [w * .5, D.belt - .06]], .014); crease([[0, D.belt - .12], [w * .9, D.belt - .12]], .06, .4) } }
    else { const boot = b0 > -D.L / 2 + .3, hi = D.bed ? D.belt + .22 : boot ? D.belt : D.H - .1; seam([[0, y + .05], [w * .7, y + .05], [w * .78, y + .13], [w * (boot || D.bed ? .8 : .7), hi], [0, hi]], .014); path(gap, [[.0, y + .2], [.26, y + .2]], .16, 'rgba(255,255,255,.22)'); path(rel, [[0, y + .2], [.27, y + .2]], .17, 'rgba(70,70,70,.8)'); path(rel, [[.0, y + .335], [.12, y + .335]], .03, 'rgba(255,255,255,.9)'); path(gap, [[.0, y + .312], [.12, y + .312]], .012, 'rgba(255,255,255,.7)'); soft(rust, [[0, y + .06], [w * .7, y + .06]], .14, .8) }
    const g = dirt.createLinearGradient(0, D.sill, 0, e > 0 ? D.belt : D.belt * 1.15); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); dirt.fillStyle = g; dirt.fillRect(-.1, 0, hW + .1, H)
  })
  const img = all.map(c => c.getImageData(0, 0, N, N).data), out = new Uint8Array(N * N * 4); for (let i = 0; i < N * N * 4; i += 4) for (let q = 0; q < 4; q++) out[i + q] = img[q][i]
  return { tex: data(out, N, N, false, false), fit: new THREE.Vector4(k / N, hL, (H * k + pad) / N, (pad / 2 + hL * 2 * k + pad) / N) }
}

const BODY_VERT = /* glsl */`
#ifdef USE_INSTANCING
  vToView = normalMatrix * mat3(instanceMatrix);
#else
  vToView = normalMatrix;
#endif
vOP = position; vON = objectNormal;`
const PAINT_PARS = /* glsl */`
varying vec3 vOP; varying vec3 vON; varying mat3 vToView;
uniform sampler2D uSkin, uNoiseTex; uniform vec4 uFit, uLook, uDim; uniform float uWet; // uLook: dirt, rust, dullness, seed; uDim: sill, belt`
const PAINT_COLOR = /* glsl */`
vec3 paN = normalize(vON), paA = abs(paN), paX = dFdx(vOP), paY = dFdy(vOP), paU, paV; float paS = sign(vOP.x);
vec2 paM, paO, paGx, paGy; const float PAD = 5. / 1024.;
if (paA.x > max(paA.y * .8, paA.z)) { paM = vOP.zy; paGx = paX.zy; paGy = paY.zy; paU = vec3(0., 0., 1.); paV = vec3(0., 1., 0.); paO = vec2(PAD + uFit.y * uFit.x, PAD + (paS > 0. ? 0. : uFit.z)); }
else if (paA.y > paA.z) { paM = vec2(vOP.z, abs(vOP.x)); paGx = vec2(paX.z, paS * paX.x); paGy = vec2(paY.z, paS * paY.x); paU = vec3(0., 0., 1.); paV = vec3(paS, 0., 0.); paO = vec2(PAD + uFit.y * uFit.x, PAD + 2. * uFit.z); }
else { paM = vec2(abs(vOP.x), vOP.y); paGx = vec2(paS * paX.x, paX.y); paGy = vec2(paS * paY.x, paY.y); paU = vec3(paS, 0., 0.); paV = vec3(0., 1., 0.); paO = vec2(uFit.w, PAD + (vOP.z > 0. ? 0. : uFit.z)); }
vec2 paQ = paO + paM * uFit.x; paGx *= uFit.x; paGy *= uFit.x; const float PE = 1.2 / 1024.;
vec4 paK = textureGrad(uSkin, paQ, paGx, paGy);
vec2 paH = vec2(textureGrad(uSkin, paQ + vec2(PE, 0.), paGx, paGy).g, textureGrad(uSkin, paQ + vec2(0., PE), paGx, paGy).g) - paK.g;
vec2 paW = paM + uLook.w * vec2(1.37, 2.11) + paS * .4;
vec4 paN1 = texture2D(uNoiseTex, paW / 1.9), paN2 = texture2D(uNoiseTex, paW * 1.7);
float paMat = 0., paT = clamp((vOP.y - uDim.x) / (uDim.y - uDim.x), 0., 1.4);
{
  vec3 c = diffuseColor.rgb; float side = smoothstep(.35, .8, max(paA.x, paA.z)), up = max(paN.y, 0.);
  // light painted in: dark towards the road, a band of sky under the windows, pale roof and bonnet
  c *= mix(1., mix(.5, 1.04, smoothstep(-.1, .85, paT)), side); c *= 1. + .16 * up;
  c += (vec3(.05, .075, .1) + c * .22) * side * exp(-pow((paT - .86) / .1, 2.)); c = mix(c, c * .78, side * exp(-pow((paT - .5) / .13, 2.)) * .55);
  c = mix(c, vec3(.5, .62, .75), .1 * up * up);
  // age: paint loses colour, first where the sun hits
  float dull = uLook.z * (.45 + .55 * up) * (.65 + .7 * paN1.g); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * .85 + .055, clamp(dull * .62, 0., .8)); paMat = dull * .8;
  c *= 1. - .82 * paK.r;
  float rn = paN2.r * .5 + paN1.b * .16 + paN1.r * .34, ru = smoothstep(.0, .16, paK.a * uLook.y * .95 - rn * 1.02 + .12) * step(.02, uLook.y), halo = smoothstep(-.12, .1, paK.a * uLook.y * .95 - rn * 1.02 + .12) * step(.02, uLook.y);
  c = mix(c, c * vec3(.72, .5, .34), halo * .6); c = mix(c, mix(vec3(.11, .036, .014), vec3(.29, .105, .028), paN2.b * .6 + paN2.g * .4), ru); paMat = max(paMat, ru);
  // dust as a thin film, mud as hard splashes
  float film = uLook.x * (.05 + .55 * (1. - smoothstep(-.05, .72, paT)) + .26 * up + paK.b * .4) * (.55 + .8 * paN1.g), mn = paN2.g * .42 + paN1.b * .22 + paN2.b * .36;
  float mud = smoothstep(.0, .13, paK.b * uLook.x * 1.05 - mn * .98 + .06);
  c = mix(c, vec3(.34, .27, .185), clamp(film * .5, 0., .62)); c = mix(c, mix(vec3(.135, .092, .06), vec3(.215, .158, .105), paN1.g), mud * .88); paMat = max(paMat, clamp(max(film * 1.1, mud), 0., 1.));
  diffuseColor.rgb = c * (1. - .22 * uWet * paMat); paMat *= 1. - .6 * uWet;
}`
const PAINT_NORMAL = /* glsl */`
{ vec3 g = (paU * paH.x + paV * paH.y) * 1.9; g -= paN * dot(g, paN); vec3 q = normalize(vToView * normalize(paN - g));
  #ifdef DOUBLE_SIDED
    q *= faceDirection;
  #endif
  normal = q; nonPerturbedNormal = normalize(mix(nonPerturbedNormal, q, .8)); }`

/** Kinds of small part. The number travels with every corner, so one material can draw them all. */
const K = { plastic: 0, chrome: 1, tyre: 2, plate: 3, body: 4, lens: 5, red: 6, amber: 7, cast: 8, vinyl: 9, rubber: 10, rim: 11, glass: 12, shield: 13, cover: 14, enamel: 15, lampSmall: 16, bowl: 17, cap: 18 }
const PART_PARS = /* glsl */`
varying vec3 vOP; varying vec3 vON; varying vec4 vKit; varying mat3 vToView;
uniform sampler2D uNoiseTex; uniform float uGrime, uWet; uniform vec2 uLamps;`
const PART_COLOR = /* glsl */`
int pk = int(vKit.w + .5); vec3 l = vKit.xyz, oN = normalize(vON), pc = diffuseColor.rgb, glow = vec3(0.); float pr = .7, pm = 0., dusty = 1.; vec2 bend = vec2(0.);
vec4 pn = texture2D(uNoiseTex, (vOP.zy + vOP.x * vec2(.7, .3)) * .9), pf = texture2D(uNoiseTex, (vOP.zy + vOP.xx * .6) * 5.);
vec3 eye = normalize(vViewPosition), vn = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.); float sky = (vec4(reflect(-eye, vn), 0.) * viewMatrix).y;
const vec3 DUST = vec3(.3, .225, .14);
if (pk == ${K.plastic}) { pc = max(pc, vec3(.02)) * (.8 + .4 * pf.b); pc += .035 * smoothstep(.62, .8, pn.g) + .03 * max(oN.y, 0.); pr = .84; }
else if (pk == ${K.chrome}) { // sky above, hard dark horizon, ground below: reads as mirror metal in any light
  pc = mix(vec3(.33, .33, .335), vec3(.8, .87, .95), smoothstep(-.02, .5, sky)); pc *= 1. - .74 * smoothstep(.16, .02, abs(sky + .06)); pr = .12; pm = .55; dusty = .4; }
else if (pk == ${K.tyre}) {
  float r = length(l.yz), a = atan(l.z, l.y) / 6.28318; pc = vec3(.021, .0205, .02); pr = .93; dusty = 0.;
  if (r > .955) { float ch = fract(a * 34. + abs(l.x) * 1.1), g = max(step(ch, .3) * step(.3, abs(l.x)), smoothstep(.07, .03, abs(abs(l.x) - .27))); pc *= 1.5 - 1.25 * g; pc = mix(pc, DUST * .55, uGrime * .55 * (1. - g) * smoothstep(.2, .6, pn.g)); }
  else { pc *= 1. + 1.5 * smoothstep(.014, .004, abs(r - .905)) + 1.2 * smoothstep(.012, .003, abs(r - .74)) + .8 * step(.5, fract(a * 70.)) * step(.91, r) - .45 * smoothstep(.02, .005, abs(r - .88)); pc = mix(pc, DUST * .6, uGrime * (.25 + .5 * smoothstep(.35, .7, pn.g)) * smoothstep(.66, .95, r)); }
}
else if (pk == ${K.rim}) { float r = length(l.yz), a = atan(l.z, l.y); pc = pc * .9 + .03; pc *= .75 + .5 * smoothstep(-.3, .5, sky); pm = .6; pr = .34; dusty = 0.;
  float f = (fract(a / 1.2566 + .5) - .5) * 1.2566; if (r < .36) { pc = mix(pc, vec3(.035), smoothstep(.045, .03, length(vec2(f * r, r - .22)))); pc = mix(pc, vec3(.5, .52, .54), smoothstep(.115, .1, r)); pc *= 1. - .7 * smoothstep(.012, .004, abs(r - .12)); }
  pc = mix(pc, vec3(.055, .042, .032), (.25 + .55 * uGrime) * smoothstep(.62, .2, r) * smoothstep(.2, .7, pn.g + .15)); pc = mix(pc, DUST * .8, uGrime * .35 * pf.g); }
else if (pk == ${K.plate}) { vec2 q = abs(l.xy); pc = vec3(.8, .8, .76) * (.9 + .15 * pn.g); if (abs(oN.z) > .5) pc *= 1. - .85 * step(.86, max(q.x * .99, q.y * .82)) * step(max(q.x * .955, q.y * .955), .93); pr = .45; }
else if (pk == ${K.body} || pk == ${K.shield} || pk == ${K.cover}) { // painted scooter panels
  pc *= mix(.58, 1.05, smoothstep(.18, .85, vOP.y)); pc += (vec3(.03, .045, .06) + pc * .18) * max(oN.y, 0.); pr = .2; pm = .05; float cut = 0., low = 0.;
  if (pk == ${K.body}) { float s = l.y + .34, t = l.y - .3; low = smoothstep(.03, -.03, s); cut = max(smoothstep(.07, .025, abs(s)), smoothstep(.05, .018, abs(t)) * step(l.z, .45)); cut = max(cut, smoothstep(.022, .008, abs(l.z + .42 - .16 * l.y)) * step(0., s)); if (abs(oN.x) > .4) bend = vec2(0., .5 * smoothstep(.22, .0, abs(t - .14)) * sign(t - .14)); }
  if (pk == ${K.shield}) { low = step(l.y, -.62); cut = max(smoothstep(.03, .01, abs(abs(l.x) - (.62 - .22 * abs(l.y)))), smoothstep(.02, .006, abs(l.y + .62))); if (oN.z > .2 && abs(l.x) < .36 - .3 * abs(l.y + .12) && abs(l.y + .12) < .26) { low = 1.; cut = step(.5, fract(l.y * 11.)); } bend = vec2(-.35 * sign(l.x) * smoothstep(.25, .0, abs(l.x)), 0.); }
  if (pk == ${K.cover}) cut = smoothstep(.07, .02, abs(l.y + .55)) * .8;
  pc = mix(pc, vec3(.026, .027, .029) * (.8 + .5 * pf.b), low); pr = mix(pr, .8, low); pc *= 1. - .85 * cut; dusty = 1.3; }
else if (pk == ${K.bowl}) { float f = .5 + .5 * sin(vOP.x * 260.); pc = mix(vec3(.62, .66, .69), vec3(.16, .18, .2), smoothstep(-.7, .9, l.y + .3 * f)); pc *= 1. - .6 * smoothstep(.75, 1., abs(l.y)); glow = vec3(1., .9, .7) * .1 * uLamps.x; pr = .14; pm = .2; dusty = .5; }
else if (pk == ${K.lens}) { vec2 q = abs(oN.z) > .5 ? l.xy : l.zy; float r = length(q * vec2(.95, .9)), f = .5 + .5 * sin(q.x * 30.), rim = smoothstep(.9, .97, max(abs(q.x), abs(q.y)));
  pc = mix(vec3(.86, .9, .93), vec3(.17, .2, .225), smoothstep(-.75, .8, q.y + .25 * f * step(.36, r))); pc = mix(pc, vec3(.9, .94, .97), .75 * smoothstep(.16, .02, abs(r - .8))); pc = mix(pc, vec3(.04), smoothstep(.07, .025, abs(r - .36))); pc = mix(pc, vec3(1., .96, .82), smoothstep(.29, .16, r)); pc = pc * pc * .62; if (abs(oN.z) < .55 && abs(oN.x) < .9) { pc = vec3(.3, .32, .34); rim = 0.; } pc = mix(pc, vec3(.95), .9 * smoothstep(.17, .1, length((q - vec2(-.36, .5)) * vec2(1., 1.5))));
  glow = vec3(1., .91, .72) * (.35 + 1.5 * smoothstep(.85, .05, r) + .3 * f); pc *= 1. - .85 * rim; glow *= (1. - rim) * uLamps.x * step(0., vOP.z); bend = vec2(cos(q.x * 30.) * .25, 0.); pr = .06; pm = .1; dusty = .5; }
else if (pk == ${K.cap}) { float r = length(l.yz); pc = vec3(.33, .34, .35) * (1. - .7 * smoothstep(.06, .02, abs(r - .78))) * (1. - .75 * step(abs(l.y), .1) * step(abs(l.z), .42)); pr = .35; pm = .4; dusty = .55; }
else if (pk == ${K.enamel}) { pc *= mix(.62, 1.03, smoothstep(.2, 1., vOP.y)); pr = .3; dusty = 1.2; }
else if (pk == ${K.red} || pk == ${K.amber} || pk == ${K.lampSmall}) { bool red = pk != ${K.amber}; vec2 q = abs(oN.z) > .5 ? l.xy : l.zy, w = abs(oN.z) > .5 ? vOP.xy : vOP.zy; vec2 d = abs(fract(vec2(w.x + w.y, w.x - w.y) * 38.) - .5); float p = d.x + d.y, r = length(q * vec2(1., .8)), rim = smoothstep(.88, .96, max(abs(q.x), abs(q.y)));
  pc = red ? vec3(.62, .012, .012) : vec3(.86, .27, .015); pc *= .5 + .75 * p + .5 * smoothstep(.2, 1., q.y); if (pk == ${K.red} && abs(vOP.x) > .35) { if (q.y < -.55) pc = vec3(.72, .74, .74) * (.55 + .6 * fract(w.x * 60.)); pc *= 1. - .75 * smoothstep(.05, .02, abs(q.y + .55)) - .5 * smoothstep(.03, .01, abs(q.y - .2)); }
  glow = red ? vec3(1., .055, .03) * (.35 + 1.3 * smoothstep(.95, .1, r)) * (.6 + .8 * p) * (pk == ${K.red} ? step(-.55, q.y) : 1.) * uLamps.y : vec3(0.); pc *= 1. - .8 * rim; glow *= 1. - rim; bend = (d - .25) * 1.6; pr = .1; dusty = .8; }
else if (pk == ${K.cast}) { pc *= .7 + .6 * pf.g; pr = .55; pm = .5; pc = mix(pc, vec3(.09, .05, .025), smoothstep(.62, .8, pn.r) * .6); }
else if (pk == ${K.vinyl}) { float s = abs(fract(l.z * 3.5) - .5); pc = vec3(.024, .024, .026) * (.85 + .4 * pf.b); pc *= 1. - .5 * smoothstep(.06, .02, s) * step(.2, oN.y); pc = mix(pc, vec3(.16), smoothstep(.09, .03, abs(l.y + .1)) * .6); bend.y = .25 * (s - .25) * step(.2, oN.y); pr = .5; }
else if (pk == ${K.rubber}) { pc = min(pc, vec3(.02)); pr = .88; dusty = .55; }
else if (pk == ${K.glass}) { // dark tint, sky in the upper half, slanted shine, seats behind the side windows
  bool sideWin = abs(oN.x) > .5; float a = sideWin ? l.z : l.x, y = l.y, s = a * .85 + y * .6;
  pc = mix(vec3(.008, .013, .014), vec3(.03, .055, .06), smoothstep(-1., .6, y)); if (sideWin) { vec2 q = abs(vec2(a + .18, y + .62) / vec2(.46, .72)); float seat = smoothstep(1.02, .94, pow(pow(q.x, 4.) + pow(q.y, 4.), .25)); pc = mix(pc, vec3(.05, .046, .042), seat); }
  pc += vec3(.11, .16, .19) * smoothstep(.1, 1.1, y) * .8 + vec3(.13, .165, .18) * (smoothstep(.0, .03, s - .05) * smoothstep(.36, .33, s - .05) * .55 + smoothstep(.0, .03, s - .45) * smoothstep(.1, .07, s - .45) * .5);
  float e = max(max(abs(a), -y), y * .72), film = smoothstep(.62, 1.2, e + (pn.g - .5) * .6) * uGrime * .42; if (oN.z > .25) { float w = min(length(vec2((a - .42) * 1.15, y + 1.1)), length(vec2((a + .5) * 1.15, y + 1.1))); film = uGrime * (.35 + .5 * pn.g) * smoothstep(1.28, 1.34, w) + film * .3; } if (oN.z < -.25) film += uGrime * .28 * (.5 + pn.r);
  pc = mix(pc, DUST * .62, clamp(film * .85, 0., .8)); pr = mix(.05, .8, clamp(film * 1.3, 0., 1.)); pm = .3 * (1. - film); dusty = 0.; }
if (dusty > 0.) { float g = uGrime * dusty * smoothstep(1.05, .12, vOP.y) * smoothstep(.22, .72, pn.g * .6 + pf.g * .4); pc = mix(pc, DUST * mix(.55, 1., pn.b), clamp(g * .85, 0., .85)); pr = mix(pr, .92, clamp(g, 0., 1.)); }
pc *= 1. - .2 * uWet; pr = mix(pr, min(pr, .22), uWet * .7);
diffuseColor.rgb = pc;`
const PART_NORMAL = /* glsl */`
if (dot(bend, bend) > 1e-5) { vec3 bx = abs(oN.z) > .5 ? vec3(1., 0., 0.) : vec3(0., 0., 1.); vec3 q = normalize(vToView * normalize(oN - bx * bend.x - vec3(0., 1., 0.) * bend.y));
  #ifdef DOUBLE_SIDED
    q *= faceDirection;
  #endif
  normal = q; }`

const partCache = new Map<string, THREE.MeshStandardMaterial>()
/** Glass, chrome, tyres, lamps, plastic, seat: one material, in four steps of dirt. */
function partMaterial(grime: number, old?: THREE.Material) {
  const step = Math.round(clamp(grime) * 3), see = !!old?.transparent && old.opacity < .98, sd = old?.side ?? THREE.FrontSide, key = step + '/' + sd + (see ? '|' + old!.opacity.toFixed(2) : ''); let m = partCache.get(key); if (m) return m
  m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: sd, envMapIntensity: 1.25 }); if (see) { m.transparent = true; m.opacity = old!.opacity; m.depthWrite = old!.depthWrite }
  m.name = 'vehicle-parts'; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoiseTex: { value: noiseTex() }, uGrime: { value: step / 3 }, uWet: wetness, uLamps: vehicleLamps })
    s.vertexShader = 'attribute vec4 kit; varying vec3 vOP; varying vec3 vON; varying vec4 vKit; varying mat3 vToView;\n' + inject(s.vertexShader, '#include <project_vertex>', '#include <project_vertex>\n' + BODY_VERT + ' vKit = kit;')
    let f = inject(s.fragmentShader, '#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + PART_PARS); f = inject(f, '#include <color_fragment>', '#include <color_fragment>\n' + PART_COLOR)
    f = inject(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * pr;'); f = inject(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * pm;')
    f = inject(f, '#include <normal_fragment_maps>', PART_NORMAL); f = inject(f, '#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n if (pk == ${K.glass}) material.specularF90 = .42; // a dark window stays dark, even seen at a flat angle`); s.fragmentShader = inject(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;')
  }
  m.customProgramCacheKey = () => 'steenberg-parts-8'; partCache.set(key, m); return m
}
function paintMaterial(color: THREE.Color, side: THREE.Side, skin: Skin, D: Dim, look: VehicleLook) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .42, metalness: .08, clearcoat: lerp(.9, .15, look.dull), clearcoatRoughness: lerp(.1, .5, look.dull), side, envMapIntensity: 1.1 })
  m.name = 'vehicle-paint'; const u = { uSkin: { value: skin.tex }, uFit: { value: skin.fit }, uNoiseTex: { value: noiseTex() }, uLook: { value: new THREE.Vector4(look.dirt, look.rust, look.dull, look.shift) }, uDim: { value: new THREE.Vector4(D.sill, D.belt, D.L / 2, D.R) }, uWet: wetness }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vOP; varying vec3 vON; varying mat3 vToView;\n' + inject(s.vertexShader, '#include <project_vertex>', '#include <project_vertex>\n' + BODY_VERT)
    let f = inject(s.fragmentShader, '#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + PAINT_PARS); f = inject(f, '#include <color_fragment>', '#include <color_fragment>\n' + PAINT_COLOR)
    f = inject(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .95, clamp(paMat, 0., 1.)); roughnessFactor = mix(roughnessFactor, .16, uWet * .6);'); f = inject(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - clamp(paMat, 0., 1.));')
    f = inject(f, '#include <normal_fragment_maps>', PAINT_NORMAL); s.fragmentShader = inject(f, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= 1. - .95 * clamp(paMat, 0., 1.);\n#endif')
  }
  m.customProgramCacheKey = () => 'steenberg-paint-5'; return m
}

type Part = { a: THREE.Vector3; b: THREE.Vector3; area: number; c: RGB; v: number[] }
/** Find the loose pieces of a mesh (a bumper, one lamp, a tyre ring): faces that share corners and colour. */
function pieces(g: THREE.BufferGeometry): Part[] {
  const P = g.attributes.position, C = g.attributes.color, n = P.count, up = new Int32Array(n).map((_, i) => i), seen = new Map<string, number>(), find = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  const q = (v: number) => Math.round(v * 1000), at = (k: number) => (g.index ? g.index.getX(k) : k), m = g.index ? g.index.count : n
  for (let i = 0; i < n; i++) { const k = `${q(P.getX(i))},${q(P.getY(i))},${q(P.getZ(i))},` + (C ? `${Math.round(C.getX(i) * 99)},${Math.round(C.getY(i) * 99)},${Math.round(C.getZ(i) * 99)}` : ''), s = seen.get(k); if (s === undefined) seen.set(k, i); else up[find(i)] = find(s) }
  for (let k = 0; k < m; k += 3) { const a = find(at(k)); up[find(at(k + 1))] = a; up[find(at(k + 2))] = a }
  const out = new Map<number, Part>(), gm = (v: number) => Math.pow(clamp(v), 1 / 2.2), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3()
  for (let i = 0; i < n; i++) { const r = find(i); let o = out.get(r); if (!o) out.set(r, (o = { a: new THREE.Vector3(1e9, 1e9, 1e9), b: new THREE.Vector3(-1e9, -1e9, -1e9), area: 0, c: C ? [gm(C.getX(i)), gm(C.getY(i)), gm(C.getZ(i))] : [1, 1, 1], v: [] })); A.fromBufferAttribute(P, i); o.a.min(A); o.b.max(A); o.v.push(i) }
  for (let k = 0; k < m; k += 3) { A.fromBufferAttribute(P, at(k)); B.fromBufferAttribute(P, at(k + 1)).sub(A); D.fromBufferAttribute(P, at(k + 2)).sub(A); out.get(find(at(k)))!.area += B.cross(D).length() / 2 }
  return [...out.values()]
}
/** Door handles: small bars on the side of the body, whatever their colour. */
const grips = (ps: Part[]): Handle[] => ps.filter(p => { const s = new THREE.Vector3().subVectors(p.b, p.a); return s.z > .09 && s.z < .26 && s.y > .012 && s.y < .07 && s.x < .1 && Math.min(Math.abs(p.a.x), Math.abs(p.b.x)) > .55 && p.a.y > .5 && p.b.y < 1.25 }).map(p => ({ x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2, z: (p.a.z + p.b.z) / 2 }))
type Role = 'part' | 'glass' | 'head' | 'tail'
/** Work out what each loose piece is made of and store it in the geometry as "kit": place inside the piece (-1..1) and kind. */
function tag(g: THREE.BufferGeometry, role: Role): Handle[] {
  if (g.userData.handles) return g.userData.handles
  const ps = pieces(g), out = new Float32Array(g.attributes.position.count * 4), P = g.attributes.position, handles: Handle[] = [], size = (p: Part) => new THREE.Vector3().subVectors(p.b, p.a), mid = (p: Part) => new THREE.Vector3().addVectors(p.a, p.b).multiplyScalar(.5)
  const luma = (c: RGB) => c[0] * .3 + c[1] * .59 + c[2] * .11, sat = (c: RGB) => Math.max(...c) - Math.min(...c), put = (p: Part, k: number, m = mid(p), h = size(p).multiplyScalar(.5)) => { for (const i of p.v) { out[i * 4] = (P.getX(i) - m.x) / (h.x || 1); out[i * 4 + 1] = (P.getY(i) - m.y) / (h.y || 1); out[i * 4 + 2] = (P.getZ(i) - m.z) / (h.z || 1); out[i * 4 + 3] = k } }
  const isRed = (c: RGB) => c[0] > .5 && c[1] < c[0] * .4, isAmber = (c: RGB) => c[0] > .7 && c[1] > c[0] * .4 && c[1] < c[0] * .82 && c[2] < c[0] * .45
  if (role === 'glass') for (const p of ps) put(p, K.glass)
  else if (role === 'head') for (const p of ps) put(p, isAmber(p.c) ? K.amber : K.lens)
  else if (role === 'tail') for (const p of ps) { const s = size(p); put(p, isAmber(p.c) ? K.amber : luma(p.c) > .85 && sat(p.c) < .1 && ps.length > 2 ? K.lens : Math.max(s.x, s.y) < .16 || s.y < .05 ? K.lampSmall : K.red) }
  else {
    // wheels: thin round pieces around one axle
    const wheels: { m: THREE.Vector3; R: number; w: number }[] = []
    for (const p of ps) { const s = size(p), m = mid(p); if (s.y > .3 && Math.abs(s.y - s.z) < s.y * .06 && s.x < s.y * .7 && luma(p.c) < .3) { let w = wheels.find(q => q.m.distanceTo(new THREE.Vector3(q.m.x, m.y, m.z)) < .05 && Math.abs(q.m.x - m.x) < .25); if (!w) wheels.push((w = { m: m.clone(), R: 0, w: 0 })); if (s.y / 2 > w.R) w.R = s.y / 2; w.w = Math.max(w.w, s.x / 2) } }
    const inWheel = (p: Part) => { const m = mid(p), s = size(p); return wheels.find(w => Math.hypot(m.y - w.m.y, m.z - w.m.z) + Math.max(s.y, s.z) * .3 < w.R && Math.abs(m.x - w.m.x) + s.x / 2 < w.w * 1.35 + .012) }
    // a scooter carries its body colour in the corners: it is the colour that covers the most and is not black trim
    g.computeBoundingBox(); const all = g.boundingBox!.getSize(new THREE.Vector3()), bike = wheels.length > 1 || (all.x < 1 && all.y > .7 && all.z > 1.2 && all.z < 2.4), by = new Map<string, { a: number; c: RGB }>(); if (bike) for (const p of ps) if (!inWheel(p)) { const k = p.c.map(v => v.toFixed(2)).join(), o = by.get(k) ?? { a: 0, c: p.c }; o.a += p.area; by.set(k, o) }
    const big = [...by.values()].sort((a, b) => b.a - a.a), plain = (c: RGB) => luma(c) < .3 && sat(c) < .06 || luma(c) < .8 && luma(c) >= .3 && sat(c) < .045, body = (big.find(q => !plain(q.c) && q.a > big[0].a * .22) ?? big[0])?.c, same = (c: RGB) => !!body && c.every((v, i) => Math.abs(v - body[i]) < .012)
    if (!bike) handles.push(...grips(ps))
    for (const p of ps) {
      const s = size(p), m = mid(p), L = luma(p.c), w = inWheel(p)
      if (w) put(p, L < .3 ? (s.y < w.R * 1.32 ? K.rubber : K.tyre) : K.rim, w.m, new THREE.Vector3(w.w || .05, w.R, w.R))
      else if (bike && same(p.c) && Math.max(s.x, s.y, s.z) > .16) put(p, s.z > .6 ? K.body : s.y > .4 && m.z > .1 ? K.shield : K.cover)
      else if (isAmber(p.c)) put(p, K.amber); else if (isRed(p.c)) put(p, bike ? (m.z < -.7 ? K.lampSmall : K.enamel) : K.red)
      else if (L > .85) { const big = Math.max(s.x, s.y, s.z); put(p, bike ? (m.z > .15 && Math.abs(m.x) < .05 ? K.lens : m.z < -.7 && Math.abs(m.x) < .05 ? K.plate : K.enamel) : Math.abs(m.x) < .1 && s.x > .25 && s.x < .6 && s.z < .12 ? K.plate : Math.abs(m.x) > .3 && (m.z > 0 ? big < .15 : big < .45 && s.y > .06) ? K.lens : K.enamel) }
      else if (!bike && L > .45 && L < .65 && sat(p.c) < .08 && m.z > .6 && Math.abs(m.x) > .3 && m.y > .45 && m.y < 1.1) put(p, K.bowl) // reflector behind the head lamps
      else if (!bike && L > .4 && sat(p.c) < .08 && s.x < .04 && s.y > .08 && s.y < .22 && Math.abs(s.y - s.z) < .03 && Math.abs(m.x) > .6) put(p, K.cap)
      else if (bike && L < .3 && s.z > .5 && m.y > .6) put(p, K.vinyl)
      else if (L > .6) put(p, K.chrome)
      else put(p, L > .3 ? K.cast : L > .125 ? K.plastic : K.rubber)
    }
  }
  for (const p of ps) if (out[p.v[0] * 4 + 3] === K.body) { // measure height against the panel at that place, so seams follow its curve
    const n = 9, lo = new Array(n).fill(1e9), hi = new Array(n).fill(-1e9), at = (i: number) => ((P.getZ(i) - p.a.z) / (p.b.z - p.a.z)) * (n - 1); for (const i of p.v) { const q = Math.round(at(i)); lo[q] = Math.min(lo[q], P.getY(i)); hi[q] = Math.max(hi[q], P.getY(i)) }
    for (let q = 1; q < n; q++) if (hi[q] < lo[q]) { lo[q] = lo[q - 1]; hi[q] = hi[q - 1] } for (const i of p.v) { const q = Math.round(at(i)); out[i * 4 + 1] = clamp((P.getY(i) - (lo[q] + hi[q]) / 2) / Math.max(.02, (hi[q] - lo[q]) / 2), -1, 1) }
  }
  g.setAttribute('kit', new THREE.BufferAttribute(out, 4)); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3))
  g.userData.handles = handles; return handles
}

export type VehicleLook = { dirt: number; rust: number; dull: number; shift: number }
export type VehicleLike = THREE.Object3D | { g: THREE.Object3D; m?: unknown; wheels?: THREE.Object3D[] }
/** How worn a vehicle is, always the same for the same seed: most are fairly clean, a few old ones are dull or rusty. */
export function vehicleLook(seed: number): VehicleLook {
  const r = new Rng(seed * 7919 + 13), old = r.next(), dirt = .12 + .88 * Math.pow(r.next(), 1.5)
  return { dirt, dull: old > .86 ? r.range(.65, 1) : old > .6 ? r.range(.25, .6) : r.range(0, .1), rust: old > .86 ? r.range(.6, 1) : old > .72 ? r.range(.2, .45) : 0, shift: r.range(0, 9) }
}
const skins = new WeakMap<THREE.BufferGeometry, Skin>()
/**
 * Give a finished car or scooter real surfaces. Takes a Car from vehicles.ts, any group of meshes, or one (instanced) scooter mesh.
 * It looks at the meshes, not at names or colours it would have to know beforehand, so vehicles.ts can go on changing.
 * Call it again with another seed or look to change the wear. The paint colour is kept.
 */
export function applyVehicleLook(car: VehicleLike, seed: number, look: Partial<VehicleLook> = {}): VehicleLook {
  const L = { ...vehicleLook(seed), ...look }, root = car instanceof THREE.Object3D ? car : car.g, model = (car instanceof THREE.Object3D ? {} : car.m ?? {}) as Record<string, unknown>, part = (old?: THREE.Material) => partMaterial(L.dirt, old), meshes: THREE.Mesh[] = []
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material)) meshes.push(m) })
  const role = (m: THREE.Mesh): Role | 'paint' | 'none' => {
    if (m.userData.role) return m.userData.role; for (const k of ['paint', 'glass', 'head', 'tail'] as const) if (model[k] === m.geometry) return k; for (const k of ['trim', 'wheel']) if (model[k] === m.geometry) return 'part'
    const q = m.material as THREE.MeshPhysicalMaterial; if (!(q instanceof THREE.MeshStandardMaterial) || q.map) return 'none'; const e = q.emissive
    if (e && e.r > .5 && q.emissiveIntensity > 0) return e.g < .4 ? 'tail' : 'head'; if (q.vertexColors) return 'part'; if (q.metalness > .7 && q.roughness < .25 || q.transparent) return 'glass'; return q.isMeshPhysicalMaterial ? 'paint' : 'none'
  }
  const roles = meshes.map(role), found = meshes.flatMap((m, i) => (roles[i] === 'part' ? tag(m.geometry, 'part') : []))
  meshes.forEach((m, i) => {
    const k = roles[i]; m.userData.role = k; if (k === 'none') return
    if (k !== 'paint') { tag(m.geometry, k); if (!m.userData.first) m.userData.first = m.material; m.material = part(m.userData.first); return }
    const old = m.material as THREE.MeshStandardMaterial, D = measure(model.spec as Record<string, unknown> | undefined, m.geometry); let s = skins.get(m.geometry); if (!s) skins.set(m.geometry, (s = paintSkin(D, m.geometry, [...found, ...grips(pieces(m.geometry))], 5)))
    m.material = paintMaterial(old.color.clone(), old.side, s, D, L); if (old.name === 'vehicle-paint') old.dispose()
  })
  return L
}
