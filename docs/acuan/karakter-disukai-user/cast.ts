import * as THREE from 'three'
import { Rng, clamp, lerp, smooth, v3, V3 } from './util'
import { Look, Person, randomLook } from './people'

/**
 * THE CAST: six hand-shaped, hand-painted people for Steenberg, on the skeleton and movement of people.ts.
 *
 *   1. MOULD    turns rows of points into one skinned mesh with crisp planes
 *   2. BRUSH    paints one 512 px sheet per type and colour set: folds, seams, light from above
 *   3. HEAD, HANDS, LIMBS, SHOES shared by everybody, bent by numbers
 *   4. THE SIX  body, clothes and face of each type
 *   5. LOOKS    which colours, hair, build and print a seed gives
 *   6. ACTOR    a Person with this body, its own stance, gait and habits
 */
const enum J { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR, ToL, ToR, FiL, FiR }
const D = Math.PI / 180, SHEET = 512

/* ------------------------------------------------------------------ *
 *  1. MOULD                                                           *
 * ------------------------------------------------------------------ */
type W4 = number[] // bone, weight, bone, weight, ... (up to four pairs)
type XY = [number, number]
type Rect = [number, number, number, number]
const pair = (a: number, b: number, t: number): W4 => [a, 1 - t, b, t]
/** A piece of the sheet with its own ruler: x to the right, y up, in centimetres (or any unit that suits the part). */
class Frame { constructor(public r: Rect, public x0: number, public x1: number, public y0: number, public y1: number) {} at(x: number, y: number): XY { const [a, b, c, d] = this.r; return [lerp(a, c, clamp((x - this.x0) / (this.x1 - this.x0), -.004, 1.004)), lerp(d, b, clamp((y - this.y0) / (this.y1 - this.y0), -.004, 1.004))] } }
type LoftO = { uv: (i: number, j: number, p: V3) => XY; w: (p: V3, i: number, j: number) => W4; ao?: (i: number, j: number, p: V3) => number; open?: boolean; a?: XY; b?: XY; crease?: number; round?: number }
class Mould {
  private P: V3[] = []; private W: W4[] = []; private A: number[] = []; private T: { v: number[]; u: XY[]; part: number }[] = []; private S: XY[] = []
  /** Faces that meet at more than `crease` degrees keep a hard edge; `round` = how soft the rest is (0 flat facets, 1 smooth). */
  part(crease = 48, round = .6) { this.S.push([Math.cos(crease * D), round]) }
  v(p: V3, w: W4, ao = 1) { this.P.push(p.clone()); this.W.push(w); this.A.push(ao); return this.P.length - 1 }
  /** Polygon as a fan, turned so that it looks away from `from`. */
  face(v: number[], u: XY[], from: V3) {
    const a = this.P[v[0]], n = v3(), q = v3(), e = v3(), m = v3(); for (let i = 1; i < v.length - 1; i++) n.add(q.subVectors(this.P[v[i]], a).cross(e.subVectors(this.P[v[i + 1]], a))); for (const i of v) m.add(this.P[i]); m.divideScalar(v.length).sub(from)
    if (n.dot(m) < 0) { v = [...v].reverse(); u = [...u].reverse() } for (let i = 1; i < v.length - 1; i++) this.T.push({ v: [v[0], v[i], v[i + 1]], u: [u[0], u[i], u[i + 1]], part: this.S.length - 1 })
  }
  /** Rows of points become a skin. Closed rows do not repeat their first point. a, b = close the first or last row, with that spot of the sheet. */
  loft(rows: V3[][], o: LoftO) {
    this.part(o.crease, o.round); const n = rows[0].length, m = rows.length, c = o.open ? n - 1 : n, id = rows.map((r, i) => r.map((p, j) => this.v(p, o.w(p, i, j), o.ao ? o.ao(i, j, p) : 1))), t: { v: number[]; u: XY[] }[] = []
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < c; j++) {
      const k = (j + 1) % n, a = id[i][j], b = id[i][k], d = id[i + 1][j], e = id[i + 1][k], ua = o.uv(i, j, rows[i][j]), ub = o.uv(i, j + 1, rows[i][k]), ud = o.uv(i + 1, j, rows[i + 1][j]), ue = o.uv(i + 1, j + 1, rows[i + 1][k])
      // the shorter diagonal gives cleaner planes
      if (rows[i][k].distanceToSquared(rows[i + 1][j]) <= rows[i][j].distanceToSquared(rows[i + 1][k])) t.push({ v: [a, b, d], u: [ua, ub, ud] }, { v: [d, b, e], u: [ud, ub, ue] }); else t.push({ v: [a, b, e], u: [ua, ub, ue] }, { v: [a, e, d], u: [ua, ue, ud] })
    }
    for (const [uv, i] of [[o.a, 0], [o.b, m - 1]] as const) if (uv) { const q = v3(); rows[i].forEach(p => q.add(p)); q.divideScalar(n); const z = this.v(q, o.w(q, i, 0), o.ao ? o.ao(i, 0, q) : 1); for (let j = 0; j < c; j++) { const a = id[i][j], b = id[i][(j + 1) % n], ua = o.uv(i, j, rows[i][j]), ub = o.uv(i, j + 1, rows[i][(j + 1) % n]); t.push(i ? { v: [a, b, z], u: [ua, ub, uv] } : { v: [b, a, z], u: [ub, ua, uv] }) } }
    // the whole skin must look outwards: compare with the middle of each row
    const mid = rows.map(r => { const q = v3(); for (const p of r) q.add(p); return q.divideScalar(n) }), base = id[0][0], A = v3(), B = v3(), M = v3(); let sum = 0
    for (const { v } of t) { const [a, b, d] = v.map(i => this.P[i]), row = Math.min(m - 1, Math.floor((v[0] - base) / n)); A.subVectors(b, a).cross(B.subVectors(d, a)); sum += A.dot(M.copy(a).add(b).add(d).divideScalar(3).sub(mid[row])) }
    for (const f of t) { if (sum < 0) { f.v.reverse(); f.u.reverse() } this.T.push({ ...f, part: this.S.length - 1 }) }
  }
  get tris() { return this.T.length }
  done() {
    const fn = this.T.map(({ v: [a, b, c] }) => v3().subVectors(this.P[b], this.P[a]).cross(v3().subVectors(this.P[c], this.P[a]))), un = fn.map(n => n.clone().normalize()), at: number[][] = this.P.map(() => []); this.T.forEach((t, i) => t.v.forEach(q => at[q].push(i)))
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], made: number[][] = this.P.map(() => []), n = v3()
    this.T.forEach((t, i) => { if (fn[i].lengthSq() < 1e-14) return; const [cut, round] = this.S[t.part]; for (let e = 0; e < 3; e++) {
      const q = t.v[e]; n.set(0, 0, 0); for (const k of at[q]) if (un[k].dot(un[i]) > cut) n.add(fn[k]); n.normalize().lerp(un[i], 1 - round).normalize()
      // corners that agree in direction and place on the sheet share one vertex
      const x = t.u[e][0] / SHEET, y = 1 - t.u[e][1] / SHEET; let k = -1; for (const c of made[q]) if (Math.abs(uv[c * 2] - x) + Math.abs(uv[c * 2 + 1] - y) < 3e-4 && nor[c * 3] * n.x + nor[c * 3 + 1] * n.y + nor[c * 3 + 2] * n.z > .997) { k = c; break }
      if (k < 0) {
        k = pos.length / 3; made[q].push(k); const p = this.P[q], w = this.W[q], a = this.A[q]; let s = 0; for (let g = 1; g < w.length; g += 2) s += w[g]; s ||= 1; pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(x, y)
        // painted light: planes that look up are a little lighter and warmer, planes that look down darker and cooler
        const L = (.97 + .1 * n.y + (n.y < 0 ? .1 * n.y : 0)) * a, h = n.y * .035 + (a - 1) * .1; col.push(L * (1 + h), L, L * (1 - h * 1.3)); for (let g = 0; g < 4; g++) { si.push(w[g * 2] ?? 0); sw.push((w[g * 2 + 1] ?? 0) / s) }
      } idx.push(k) } })
    const g = new THREE.BufferGeometry(), f = (k: string, a: number[], s: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('color', col, 3); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); f('skinWeight', sw, 4); g.setIndex(idx); g.userData.tris = this.T.length; return g
  }
}

/* ------------------------------------------------------------------ *
 *  2. BRUSH                                                           *
 * ------------------------------------------------------------------ */
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = (c: number[]) => '#' + c.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('')
const blend = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(p.map((x, i) => lerp(x, q[i], t))) }
/** Darker goes cool and deep, lighter goes warm: the way a painter mixes, not a grey filter. */
const tone = (c: string, t: number) => { if (t >= 0) return blend(c, '#fff3d6', t); const p = rgb(c), k = 1 + t; return hex([p[0] * k * (1 + t * .06), p[1] * k * (1 + t * .1), p[2] * k * (1 - t * .12)]) }
/** Skin never goes grey in the shade: it goes red-brown. */
const flesh = (c: string, t: number) => { if (t >= 0) return blend(c, '#ffe3bd', t); const p = rgb(c); return blend(c, hex([p[0] * .46, p[1] * .27, p[2] * .22]), Math.min(1, -t * 1.1)) }
class Brush {
  c: CanvasRenderingContext2D; base = '#888888'; private f!: Frame; private sx = 1; private sy = 1
  constructor(public cv: HTMLCanvasElement, public r: Rng) { this.c = cv.getContext('2d')! }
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
  private curve(p: number[]) { const n = p.length / 2, o: number[] = [], g = (i: number, k: number) => p[clamp(i, 0, n - 1) * 2 + k]; for (let i = 0; i < n - 1; i++) for (let s = 0; s < 6; s++) { const t = s / 6, t2 = t * t, t3 = t2 * t; for (const k of [0, 1]) o.push(.5 * (2 * g(i, k) + (g(i + 1, k) - g(i - 1, k)) * t + (2 * g(i - 1, k) - 5 * g(i, k) + 4 * g(i + 1, k) - g(i + 2, k)) * t2 + (3 * g(i, k) - g(i - 1, k) - 3 * g(i + 1, k) + g(i + 2, k)) * t3)) } o.push(p[p.length - 2], p[p.length - 1]); return o }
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
  seam(p: number[], col: string, w: number, a = .8, dash = 0) { const c = this.c, q = this.curve(p); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = dash ? 'butt' : 'round'; c.setLineDash(dash ? [dash, dash * .8] : []); c.beginPath(); c.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1 }
  /** Sewn edge: dark groove, lit lip, thread. */
  stitch(p: number[], w: number, thread?: string, up = 1) { this.seam(p, tone(this.base, -.6), w, .7); this.seam(p.map((v, i) => (i % 2 ? v + w * up : v)), tone(this.base, .35), w * .7, .4); if (thread) this.seam(p.map((v, i) => (i % 2 ? v - w * 1.6 * up : v)), thread, w * .55, .8, w * 1.8) }
  text(s: string, x: number, y: number, h: number, col: string, a = 1, font = '900', rot = 0) { const c = this.c; c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, -this.sx / this.sy); c.font = `${font} ${h}px "Trebuchet MS",Verdana,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = a; c.fillStyle = col; c.fillText(s, 0, 0); c.restore() }
  clip(p: number[], draw: () => void) { const c = this.c; c.save(); c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.clip(); draw(); c.restore() }
}

/* ------------------------------------------------------------------ *
 *  3. PARTS EVERYBODY HAS                                             *
 * ------------------------------------------------------------------ */
/** One sheet plan for all six, so painters and shapes always agree. */
const F = {
  face: new Frame([2, 2, 254, 212], -14.6, 14.6, -2.6, 21.8), hair: new Frame([260, 2, 372, 98], 0, 12, 0, 5), neck: new Frame([378, 2, 438, 50], -10, 10, 0, 12), ear: new Frame([444, 2, 474, 50], -3.4, 1.4, 7.6, 14.4),
  back: new Frame([260, 104, 304, 184], -5.6, 6.6, -21, 1), palm: new Frame([310, 104, 354, 184], -5.6, 6.6, -21, 1), shoe: new Frame([360, 104, 470, 150], -10, 22, 0, 13), x1: new Frame([360, 156, 470, 212], 0, 100, 0, 50), x2: new Frame([480, 2, 510, 212], 0, 10, 0, 70),
  torso: new Frame([2, 218, 278, 404], -58, 58, 76, 154), arm: new Frame([284, 218, 366, 404], -17, 17, 84, 148), leg: new Frame([372, 218, 510, 452], -27, 27, 2, 94),
  low: new Frame([2, 410, 278, 510], 0, 100, 0, 36), sq: new Frame([284, 410, 366, 510], 0, 30, 0, 36), sw: new Frame([372, 458, 510, 510], 0, 80, 0, 30),
}
/** Flat colours for small things (buckles, rings, laces): 8 x 3 patches in the last corner. */
const swatch = (i: number) => (): XY => F.sw.at((i % 8) * 10 + 5, (i >> 3) * 10 + 5)
const swatches = (b: Brush, cols: string[]) => b.on(F.sw, cols[0], () => cols.forEach((c, i) => b.box((i % 8) * 10, (i >> 3) * 10, (i % 8) * 10 + 10, (i >> 3) * 10 + 10, c)))

/* ---- head: every corner has a name, so shapes can be bent and the painter knows where the eyes are ---- */
type HeadShape = { wide?: number; long?: number; jaw?: number; chinW?: number; chinZ?: number; chinY?: number; cheek?: number; bone?: number; brow?: number; noseW?: number; noseZ?: number; noseY?: number; eye?: number; tilt?: number; mouth?: number; lips?: number; hollow?: number; smile?: number; z?: number }
type P3 = [number, number, number]
const HEAD: Record<string, P3> = {
  c00: [0, 3.4, -1], c0: [0, .9, 3.8], c1: [0, 0, 8.2], c2: [0, 1.6, 9.8], c3: [0, 3.2, 9.35], c4: [0, 4.3, 10.2], c5: [0, 5.1, 9.8], c6: [0, 6, 10.5], c7: [0, 7.2, 10.2], c8: [0, 7.7, 12.3], c9: [0, 8.8, 13], c10: [0, 11.2, 11.8], c11: [0, 13, 10.4], c12: [0, 14.6, 11], c13: [0, 17.7, 10.7], c14: [0, 20.8, 9.1],
  a1: [2.4, .2, 7.7], a2: [2.2, 1.7, 9.05], a3: [5.1, 1.5, 4.7], a4: [7.1, 3.9, .8], a5: [7.7, 8, -.4], m1: [4.6, 3.8, 8], m2: [2.8, 5.1, 9], m3: [1.5, 4.2, 9.8], m4: [1.1, 6.15, 10.3], m5: [1.9, 3.1, 9.05], n1: [3.1, 7.2, 9.2], n2: [1.6, 7.4, 10.2], n3: [2, 8.3, 10.3], n4: [1, 8.5, 12.3], n5: [1.6, 10.2, 10], n6: [.75, 11.2, 11.3], n7: [.95, 13, 10],
  e0: [3.2, 12.4, 9.75], e1: [1.6, 12.3, 9.15], e2: [2.6, 13.1, 9.6], e3: [4, 13.1, 9.25], e4: [5, 12.45, 8.3], e5: [4, 11.65, 9.05], e6: [2.6, 11.6, 9.4], b1: [1.35, 14.3, 10.7], b2: [3.5, 14.9, 10.3], b3: [5.8, 14.1, 8.6],
  k1: [3.3, 9.9, 9.7], k2: [5.7, 10.3, 8.5], k3: [7.4, 11, 5.5], k4: [5.6, 6.9, 7.5], k5: [7.2, 7.3, 3.8], t1: [6.9, 14, 6.1], t2: [8, 12.5, 1], t3: [7.1, 17.6, 4.7], f1: [4.1, 17.7, 9.6], h1: [3.8, 20.6, 8], h2: [6.5, 19.7, 4.7], h3: [8, 15.6, 1.4],
}
const POLY = 'c0 c1 a1 a3|c0 a3 c00|a3 a4 c00|c1 c2 a2 a1|a1 a2 m1 a3|a3 m1 k4|a3 k4 k5|a3 k5 a4|k5 a5 a4|k5 k3 t2 a5|c2 c3 m5 a2|a2 m5 m1|c3 c4 m3 m5|m5 m3 m2 m1|c4 c5 m2 m3|c5 c6 m4 m2|c6 c7 n2 m4|m4 n2 n1 m2|m2 n1 k4 m1|c7 c8 n2|c8 n4 n2|n4 n3 n2|c8 c9 n4|c9 c10 n6 n4|n4 n6 n5 n3|n3 n5 k1 n1|n2 n3 n1|c10 c11 n7 n6|n6 n7 e1 n5|n5 e1 e6 k1|k1 e6 e5 k2|k2 e5 e4|k2 e4 k3|n1 k1 k2 k4|k4 k2 k3 k5|e0 e1 e2|e0 e2 e3|e0 e3 e4|e0 e4 e5|e0 e5 e6|e0 e6 e1|c11 c12 b1 n7|n7 b1 e2 e1|b1 b2 e3 e2|b2 b3 e4 e3|b3 t1 k3 e4|k3 t1 h3 t2|c12 c13 f1 b1|b1 f1 b2|b2 f1 b3|b3 f1 t3 t1|c13 c14 h1 f1|f1 h1 h2 t3|t3 h2 h3|t1 t3 h3'.split('|').map(s => s.split(' '))
const CHIN_Y = 1.497, EAR_Z = .02
/** Flat map of the head: straight from the front, then unrolled along the cheek. */
const flat = ([x, y, z]: P3): XY => { const a = Math.abs(x); return [Math.sign(x) * (a + Math.max(0, 8.8 - z) * .68 * smooth(1.5, 5, a)), y - Math.max(0, 7.8 - z) * .75 * smooth(3.6, .4, y)] }
type Marks = Record<string, P3>
function shapeHead(o: HeadShape): Marks {
  const L: Marks = {}, { wide = 1, long = 1, jaw = 1, chinW = 1, chinZ = 0, chinY = 0, cheek = 0, bone = 0, brow = 0, noseW = 1, noseZ = 0, noseY = 0, eye = 1, tilt = 0, mouth = 1, lips = 1, hollow = 0, smile = 0, z = 0 } = o
  for (const [k, [x0, y0, z0]] of Object.entries(HEAD)) {
    let x = x0, y = y0, q = z0
    if (/^(a3|a4|a5|k5)$/.test(k)) x *= k === 'a5' ? lerp(1, jaw, .4) : k === 'k5' ? lerp(1, jaw, .6) : jaw; if (/^(a1|a2)$/.test(k)) x *= chinW; if (/^(c1|c2|a1|a2)$/.test(k)) { q += chinZ; y += chinY }
    if (/^(m1|k4)$/.test(k)) { x += cheek * .8 - hollow * .7; q += cheek * .5 - hollow * .5 } if (k === 'k5') x += cheek * .6 - hollow * .5; if (/^(k2|k3)$/.test(k)) { x += bone * .5; q += bone * .45 } if (k === 'k1') q += bone * .2 + cheek * .3
    if (/^(b1|b2|b3|c12)$/.test(k)) q += brow * (k === 'b3' ? .7 : 1); if (/^(n2|n3|n4)$/.test(k)) x *= noseW; if (/^(n5|n6)$/.test(k)) x *= lerp(1, noseW, .5); if (/^(c8|c9|n4)$/.test(k)) { q += noseZ; y += noseY } if (/^(c10|n6)$/.test(k)) q += noseZ * .45
    if (/^e[2-6]$/.test(k) && k !== 'e4') y = 12.4 + (y - 12.4) * eye; if (k === 'e4') y += tilt; if (k === 'b3') y += tilt * .8; if (/^(m2|m3)$/.test(k)) x *= mouth; if (/^(c4|c6|m3|m4)$/.test(k)) q += (lips - 1) * .6
    if (smile) { if (k === 'm2') { y += smile * .5; x += smile * .25; q -= smile * .1 } if (k === 'k1') { y += smile * .25; q += smile * .25 } if (k === 'n1') { x += smile * .25; q += smile * .15 } if (/^e[56]$/.test(k)) y += smile * .1 }
    L[k] = [x * wide, y * long, q + z]
  }
  return L
}
const HEADW: W4 = [J.Head, 1], hp3 = ([x, y, z]: P3, s = 1) => v3(s * x * .01, CHIN_Y + y * .01, EAR_Z + z * .01)
function head(m: Mould, L: Marks, ear = 1) {
  m.part(56, .82); const mid = v3(0, CHIN_Y + .125, EAR_Z + .012), id = new Map<string, number>(), dark: Record<string, number> = { c0: .74, c00: .62, a3: .92, c7: .86, n2: .9, e1: .82, e2: .9, e3: .92, n7: .92, m5: .95, c3: .93 }
  const at = (k: string, s: number) => { const c = k[0] === 'c', q = c ? k : k + s; let i = id.get(q); if (i === undefined) id.set(q, (i = m.v(hp3(L[k], c ? 1 : s), k === 'c00' || k === 'c0' ? pair(J.Neck, J.Head, .7) : HEADW, (dark[k] ?? 1) * 1.06))); return i }
  for (const s of [1, -1]) for (const p of POLY) m.face(p.map(k => at(k, s)), p.map(k => { const [x, y, z] = L[k]; return F.face.at(...flat([s * x, y, z])) }), mid)
  if (!ear) return; const w = L.t2[0] - 8
  for (const s of [1, -1]) {
    m.part(30, .4); const f0: P3 = [7.9 + w, 12.9, .7], f1: P3 = [7.7 + w, 8.5, .3], r0: P3 = [9.2 + w, 13.9, -1.5], r1: P3 = [9.5 + w, 11.4, -2.4], r2: P3 = [8.4 + w, 8.3, -.7], b0: P3 = [7.8 + w, 12.8, -2], b1: P3 = [7.6 + w, 9, -1.4], V = (p: P3, a = 1) => m.v(hp3(p, s), HEADW, a), U = (p: P3) => F.ear.at(p[2], p[1]), i = [V(f0), V(r0), V(r1), V(r2), V(f1)], j = [V(b0, .8), V(b1, .8)]
    m.face(i, [f0, r0, r1, r2, f1].map(U), v3(s * .03, CHIN_Y + .11, EAR_Z - .06)); m.face([i[1], j[0], j[1], i[3], i[2]], [r0, b0, b1, r2, r1].map(U), v3(0, CHIN_Y + .11, EAR_Z + .08))
  }
}
/** Hair, hoods and hats: rows of seven points from the back centre round to the forehead, mirrored. */
const crown = (rows: P3[][], open = false) => rows.map(r => (open ? [...r.slice(1).reverse().map(p => hp3(p, -1)), ...r.map(p => hp3(p, 1))] : [...r.map(p => hp3(p, 1)), ...r.slice(1, -1).reverse().map(p => hp3(p, -1))]))
function cap(m: Mould, rows: P3[][], o: { f?: Frame; pole?: boolean; ao?: (i: number) => number; w?: (p: V3) => W4; crease?: number; round?: number; open?: boolean } = {}) {
  const f = o.f ?? F.hair, R = crown(rows, o.open), n = R.length - 1, w = o.w ?? (() => HEADW), y = (i: number) => f.y0 + (f.y1 - f.y0) * (i / (n + (o.pole ? .8 : 0)))
  m.loft(R, { uv: (i, j) => f.at(f.x0 + (f.x1 - f.x0) * (j / (R[0].length - (o.open ? 1 : 0))), y(i)), w, ao: o.ao, open: o.open, b: o.pole ? f.at((f.x0 + f.x1) / 2, f.y1) : undefined, crease: o.crease ?? 42, round: o.round ?? .5 })
}
const octo = (n: number, x: number, y: number, z: number, rx: number, rf: number, rb: number, sq = .78, turn = 0): V3[] => Array.from({ length: n }, (_, j) => { const a = ((j + turn) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 + (sq / .7071 - 1) * Math.abs(Math.sin(2 * a)); return v3(x + s * rx * k, y, z - c * (c > 0 ? rb : rf) * k) })
function neck(m: Mould, r: number, o: { r1?: number; y0?: number; back?: number } = {}) {
  const r1 = o.r1 ?? r * .93, rows = [[o.y0 ?? 1.42, r * 1.12, -.03], [1.475, r, -.014], [1.545, r1, .006], [1.6, r1 * .96, .012]]; m.loft(rows.map(([y, q, z]) => octo(8, 0, y, z, q, q * .95, q * (1 + (o.back ?? .08)))), { uv: (i, j) => F.neck.at(10 - (j / 8) * 20, i * 4), w: p => pair(J.Neck, J.Head, smooth(1.47, 1.56, p.y)), ao: i => [.86, .96, .86, .7][i] })
}
/** Four square fingers, a thumb and a broad palm. z0 = where the arm hangs, H = size. */
function hand(m: Mould, s: number, ax: number, H: number, o: { ring?: number; watch?: number; fist?: number } = {}) {
  const z0 = -.02, ha = s > 0 ? J.HaL : J.HaR, fi = s > 0 ? J.FiL : J.FiR, el = s > 0 ? J.ElL : J.ElR, Y = (y: number) => .867 + y * H, hw = (p: V3): W4 => p.y > .868 ? pair(el, ha, smooth(.9, .855, p.y)) : pair(ha, fi, smooth(.803, .778, p.y)), uv = (p: V3): XY => { const out = (p.x * s - ax) * 100, z = ((p.z - z0) / H) * 100, y = ((p.y - .867) / H) * 100; return (out > -.15 ? F.back : F.palm).at(z, y) }
  const P = (x: number, y: number, z: number) => v3(s * (ax + x * H), Y(y), z0 + z * H), box = (c: P3, dx: number, dz: number) => [P(c[0] - dx, c[1], c[2] - dz), P(c[0] + dx, c[1], c[2] - dz * .9), P(c[0] + dx, c[1], c[2] + dz * .9), P(c[0] - dx, c[1], c[2] + dz)]
  // palm: thin at the wrist, broad at the knuckles, a raised heel of the thumb
  const palm: [number, number, number, number, number][] = [[.024, .019, .027, 0, 0], [-.012, .018, .032, 0, .002], [-.045, .0175, .043, .001, .004], [-.082, .0145, .044, .003, .004]]
  m.loft(palm.map(([y, x, z, ox, oz]) => [[-1, -.55], [-.35, -1], [.75, -.85], [1.05, 0], [.75, .85], [-.35, 1], [-1, .55]].map(([a, b]) => P(ox + a * x, y, oz + b * z))), { uv: (i, j, p) => uv(p), w: hw, b: F.palm.at(0, -8), crease: 40, round: .6 })
  const curl = o.fist ?? 1
  ;[[.0345, .072, .0108], [.0125, .081, .0112], [-.0098, .075, .0106], [-.0308, .059, .0095]].forEach(([z, L, r]) => m.loft([box([.003, -.074, z], r * .92, r), box([.0015 - .002 * curl, -.076 - L * .45, z * .985], r * .9, r * .95), box([-.016 * curl, -.076 - L * .82, z * .96], r * .82, r * .86), box([-.0285 * curl, -.076 - L * 1.02, z * .94], r * .5, r * .62)], { uv: (i, j, p) => uv(p), w: () => [fi, 1], b: F.back.at(z * 100, -7.4 - L * 100), crease: 35, round: .35, ao: (i, j) => (j === 0 || j === 3 ? .9 : 1) }))
  m.loft([box([-.006, -.012, .026], .0135, .012), box([-.014, -.04, .05], .0135, .013), box([-.021, -.07, .0605], .0115, .0115), box([-.0245, -.095, .058], .007, .008)], { uv: (i, j, p) => uv(p), w: () => [ha, 1], b: F.back.at(5.8, -9.5), crease: 35, round: .4 })
  if (o.ring !== undefined) { const c = P(.0015, -.098, .0125), a = .0145 * H; m.loft([.0062, -.0062].map(d => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => v3(c.x + x * a, c.y + d, c.z + z * a))), { uv: swatch(6), w: () => [fi, 1], round: .2 }); const g = v3(c.x + s * a, c.y, c.z); m.loft([[0, .0125], [.007, .0105]].map(([d, r]) => octo(6, 0, 0, 0, r, r, r, .75).map(q => v3(g.x + s * d, g.y + q.x, g.z + q.z))), { uv: swatch(o.ring), w: () => [fi, 1], b: swatch(o.ring + 1)(), round: .1 }) }
  if (o.watch !== undefined) { const y = .895; m.loft([.013, .013, -.013, -.013].map((d, i) => octo(8, s * ax, y + d, z0, i % 3 ? .036 : .029, i % 3 ? .038 : .03, i % 3 ? .038 : .03)), { uv: swatch(o.watch), w: () => pair(el, ha, .5), round: .3 }); m.loft([[.035, .017], [.044, .015]].map(([d, r]) => octo(6, 0, 0, 0, r, r, r, .72).map(q => v3(s * (ax + d), y + q.x, z0 + q.z))), { uv: swatch(o.watch), w: () => pair(el, ha, .5), b: swatch(o.watch + 1)(), round: .1 }) }
}
/* ---- arms and legs: rows of [height, half width, front, back, outward shift, forward shift] ---- */
type Row = number[]
const armW = (s: number, ax: number) => { const sh = s > 0 ? J.ShL : J.ShR, el = s > 0 ? J.ElL : J.ElR, ha = s > 0 ? J.HaL : J.HaR; return (p: V3): W4 => p.y > 1.27 ? pair(J.Chest, sh, smooth(ax - .1, ax - .012, Math.abs(p.x)) * smooth(1.475, 1.33, p.y)) : p.y > .98 ? pair(sh, el, smooth(1.165, 1.075, p.y)) : pair(el, ha, smooth(.9, .86, p.y)) }
/** Round the arm: inside of the arm at both edges of the sheet, outside in the middle, front on the left. */
function arm(m: Mould, s: number, ax: number, rows: Row[], o: { f?: Frame; inner?: XY; crease?: number; round?: number; n?: number; ao?: (i: number) => number; sq?: number } = {}) {
  const n = o.n ?? 8, f = o.f ?? F.arm; m.loft(rows.map(([y, x, a, b, dx = 0, dz = 0]) => octo(n, 0, y, 0, 1, 1, 1, o.sq ?? .74).map(q => v3(s * (ax + dx + q.z * x), y, -.022 + dz + q.x * (q.x > 0 ? a : b)))), { uv: (i, j, p) => f.at(lerp(f.x0, f.x1, j / n), p.y * 100), w: armW(s, ax), b: o.inner, crease: o.crease ?? 50, round: o.round ?? .7, ao: (i, j) => (o.ao ? o.ao(i) : 1) * (j === 0 ? .78 : j === 1 || j === n - 1 ? .9 : 1) })
}
const legW = (s: number) => { const hp = s > 0 ? J.HpL : J.HpR, kn = hp + 1, an = hp + 2; return (p: V3): W4 => { if (p.y > .74) { const t = smooth(.97, .8, p.y); return [J.Hips, 1 - t, hp, t] } return p.y > .25 ? pair(hp, kn, smooth(.565, .425, p.y)) : pair(kn, an, smooth(.13, .04, p.y) * .45) } }
/** Round the leg: front in the middle of the sheet, outside on the left half, inside on the right half. */
function leg(m: Mould, s: number, rows: Row[], o: { f?: Frame; inner?: XY; crease?: number; round?: number; ao?: (i: number) => number; w?: (p: V3) => W4 } = {}) {
  const f = o.f ?? F.leg; m.loft(rows.map(([y, x, a, b, dx = 0, dz = 0]) => octo(8, 0, y, dz, x, a, b, .75).map(q => v3(s * (.09 + dx + q.x), y, q.z))), { uv: (i, j, p) => f.at(lerp(f.x0, f.x1, j / 8), p.y * 100), w: o.w ?? legW(s), b: o.inner, crease: o.crease ?? 58, round: o.round ?? .8, ao: (i, j) => (o.ao ? o.ao(i) : 1) * (j === 6 ? .84 : j === 5 || j === 7 ? .93 : 1) })
}
/** Shoes and feet from the side: stations of [z, half width, height], ruler in centimetres along the foot and up the side. */
function shoe(m: Mould, s: number, st: Row[], sole: number, o: { lip?: number; foot?: boolean } = {}) {
  const an = s > 0 ? J.AnL : J.AnR, to = s > 0 ? J.ToL : J.ToR, lip = o.lip ?? .003, w = (p: V3): W4 => pair(an, to, smooth(.09, .128, p.z)), rows = st.map(([z, x, h, dx = 0, lift = 0]) => { const c = s * (.09 + dx), q = [[-x * .96, lift], [-x - lip, sole + lift], [-x, sole + lift + .001], [-x * .93, lerp(sole, h, .55)], [-x * .5, h * .98]]; return [...q.map(([a, y]) => v3(c + a, y, z)), ...q.reverse().map(([a, y]) => v3(c - a, y, z))] }), hs = [0, sole * 100, sole * 100 + .1]
  m.loft(rows, { uv: (i, j, p) => { const k = j > 9 ? 0 : j > 4 ? 9 - j : j; return F.shoe.at(p.z * 100, k < 3 ? hs[k] : k === 3 ? p.y * 100 : p.y * 100 + 3.2) }, w, a: F.shoe.at(st[0][0] * 100, st[0][2] * 60), b: F.shoe.at(st[st.length - 1][0] * 100, 2), crease: 35, round: .5, ao: (i, j) => (j === 0 || j === 9 ? .5 : j === 2 || j === 7 ? .8 : 1) })
}
/* ---- trunk: rows of [height, half width, front, back, forward shift] through a fixed cross-section ---- */
const HALF: XY[] = [[0, -.95], [.4, -1], [.8, -.76], [1, -.1], [.93, .48], [.61, .9], [.24, 1], [0, .975]], AROUND = [58, 49.7, 40.5, 30.3, 21.8, 12.6, 5, 0]
const trunkW = (p: V3): W4 => { if (p.y < 1.1) { const t = smooth(.97, 1.1, p.y), l = smooth(.97, .8, p.y) * .95, q = smooth(-.07, .07, p.x); return [J.Hips, (1 - t) * (1 - l), J.Spine, t, J.HpL, (1 - t) * l * q, J.HpR, (1 - t) * l * (1 - q)] } return p.y < 1.36 ? pair(J.Spine, J.Chest, smooth(1.12, 1.29, p.y)) : pair(J.Chest, J.Neck, smooth(1.44, 1.52, p.y) * .8) }
/** Height on the sheet: straight up the body, then along the slope of the shoulders. */
const rise = (rows: Row[]) => { let v = rows[0][0] * 100; return rows.map((r, i) => (i ? (v += r[0] > 1.35 ? Math.max((r[0] - rows[i - 1][0]) * 100, Math.hypot((r[0] - rows[i - 1][0]) * 100, (rows[i - 1][1] - r[1]) * 62)) : (r[0] - rows[i - 1][0]) * 100) : v)) }
type TrunkO = { f?: Frame; mod?: (p: V3, i: number, j: number, s: number) => void; ao?: (i: number, j: number) => number; w?: (p: V3) => W4; crease?: number; round?: number; from?: number; to?: number; a?: XY; b?: XY; up?: number[]; half?: XY[] }
function trunk(m: Mould, rows: Row[], o: TrunkO = {}) {
  const f = o.f ?? F.torso, h = o.half ?? HALF, up = o.up ?? rise(rows), from = o.from ?? 0, to = o.to ?? 7, full = from === 0 && to === 7, js = Array.from({ length: to - from + 1 }, (_, i) => from + i), rev = [...js].reverse()
  // which corner of the cross-section, on which side: all the way round, the front only, or everything but the front
  const path: [number, number][] = full ? [...js.map(j => [j, 1] as [number, number]), ...rev.slice(1, -1).map(j => [j, -1] as [number, number])] : to === 7 ? [...js.map(j => [j, 1] as [number, number]), ...rev.slice(1).map(j => [j, -1] as [number, number])] : [...rev.map(j => [j, 1] as [number, number]), ...js.slice(1).map(j => [j, -1] as [number, number])]
  const R = rows.map(([y, x, a, b, z = 0], i) => path.map(([j, s]) => { const [u, k] = h[j], p = v3(s * u * x, y, z + k * (k > 0 ? a : b)); o.mod?.(p, i, j, s); return p }))
  // the back seam: a shell passes it in the middle of a row, so each half keeps its own edge of the sheet
  const U = (j: number) => (j >= path.length ? -58 : path[j][1] * AROUND[path[j][0]])
  if (full || to === 7) { m.loft(R, { uv: (i, j) => f.at(U(j), up[i]), w: o.w ?? trunkW, open: !full, ao: o.ao && ((i, j) => o.ao!(i, path[j][0])), a: o.a, b: o.b, crease: o.crease, round: o.round ?? .55 }); return }
  const mid = rev.length - 1; for (const s of [1, -1]) m.loft(R.map(r => (s > 0 ? r.slice(0, mid + 1) : r.slice(mid))), { uv: (i, j) => f.at(s > 0 ? U(j) : j === 0 ? -58 : U(j + mid), up[i]), w: o.w ?? trunkW, open: true, ao: o.ao && ((i, j) => o.ao!(i, path[s > 0 ? j : j + mid][0])), crease: o.crease, round: o.round ?? .55 })
}
/** Small box, straight or tilted: buckles, pouches, pockets, phones. */
function brick(m: Mould, c: V3, half: V3, w: W4, o: { rot?: THREE.Euler; uv?: (f: number, x: number, y: number) => XY; taper?: number; round?: number }) {
  m.part(30, o.round ?? .15); const q = new THREE.Quaternion().setFromEuler(o.rot ?? new THREE.Euler()), P: [number, number, number][] = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], id = P.map(([x, y, z]) => { const t = z > 0 ? 1 - (o.taper ?? .08) : 1; return m.v(v3(x * half.x * t, y * half.y * t, z * half.z).applyQuaternion(q).add(c), w, y < 0 ? .85 : 1) }), uv = o.uv ?? swatch(0)
  ;[[4, 5, 6, 7], [0, 1, 2, 3], [0, 4, 7, 3], [1, 5, 6, 2], [0, 1, 5, 4], [3, 2, 6, 7]].forEach((f, i) => m.face(f.map(k => id[k]), [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => uv(i, x, y)), c))
}

/* ---- skin, faces and hands: painted the same way for everybody, steered by numbers ---- */
type FaceLook = {
  skin: string; hair: string; brow: string; browW: number; browY?: number; browIn?: number; open?: number; iris?: string; lash?: number; lip: string; age?: number; stubble?: number; blush?: number; smile?: number; bags?: number
  tache?: 'walrus' | 'thin' | 'fuzz' | ''; goatee?: number; burn?: number; frame?: 'hood' | 'none'; liner?: number; mole?: boolean; soft?: number
}
function paintFace(b: Brush, L: Marks, o: FaceLook) {
  const K = o.skin, T = (t: number) => flesh(K, t), red = blend(K, '#c4452c', .5), X = (k: string, s = 1): XY => { const [x, y] = flat(L[k]); return [x * s, y] }, P = (s: number, ...k: string[]) => k.flatMap(n => X(n, s)), { age = 0, smile = 0, open = 1, soft = 1 } = o
  b.on(F.face, K, () => {
    b.dabs(26, -14, -2, 14, 21, [T(.12), T(-.1), red], 5, 2.6, .1); b.soft(0, 9, 5, 6, red, .16); for (const s of [1, -1]) b.soft(s * 6, 9.4, 4, 3, red, .2 + (o.blush ?? 0)); if (o.stubble) { b.soft(0, 2.5, 8, 4.2, '#30303a', o.stubble); for (const s of [1, -1]) b.soft(s * 9, 4.5, 4, 5, '#30303a', o.stubble * .8) }
    for (const s of [1, -1]) {
      const p = (c: string, t: number, a: number, ...k: string[]) => b.poly(P(s, ...k), c || T(t), a * (t < 0 ? soft : 1))
      // big planes first: dark sides, lit cheekbones, deep eye sockets
      p('', -.3, .55, 'b3', 't1', 'k3', 'k5', 'a4', 'a5', 't2', 'h3', 't3'); p('', -.24, .5, 'k2', 'k3', 'k5', 'a3', 'm1', 'k4'); p('', -.55, .6, 'c0', 'c1', 'a1', 'a3', 'a4', 'c00'); p('', -.2, .5, 'a1', 'a2', 'm1', 'a3')
      p('', -.42, .6, 'b1', 'b2', 'b3', 'e4', 'e3', 'e2', 'e1', 'n7'); p('', -.2, .5, 'e1', 'e6', 'e5', 'e4', 'k2', 'k1', 'n5'); p('', .2, .42, 'k1', 'k2', 'k3', 'k4'); p('', -.28, .6, 'n7', 'n6', 'n4', 'n3', 'n5', 'e1')
      p('', .26, .55, 'c11', 'c10', 'c9', 'n4', 'n6', 'n7'); p('', -.62, .7, 'c7', 'c8', 'n4', 'n3', 'n2'); p('', -.16, .5, 'c6', 'c7', 'n2', 'n1', 'm2', 'm4'); p('', .16, .4, 'c12', 'c13', 'f1', 'b2', 'b1'); p('', .12, .4, 'c1', 'c2', 'a2'); p('', -.34, .5, 'c3', 'c4', 'm3', 'm5'); p('', -.22, .5, 'm5', 'm3', 'm2', 'm1'); p('', -.14, .5, 'a2', 'm5', 'm1')
      const [n1x, n1y] = X('n1', s), [m2x, m2y] = X('m2', s), [n3x, n3y] = X('n3', s), [k1x, k1y] = X('k1', s)
      // fold from the nose to the corner of the mouth, wing of the nose, nostril
      b.haze([n3x, n3y + .5, n1x, n1y, m2x + s * .7, m2y + .3, m2x + s * .8, m2y - 1.1], 1.1, T(-.55), .22 + age * .5 + smile * .2); b.mark([n3x, n3y + .4, n1x, n1y + .1, m2x + s * .8, m2y + .4], .32, T(-.6), .2 + age * .55 + smile * .15)
      b.mark([n3x - s * .3, n3y + .9, n3x + s * .25, n3y + .1, n3x - s * .5, n3y - .8], .5, T(-.55), .7); const [nx, ny] = X('n2', s); b.oval(nx * .62, ny + .35, .62, .3, '#2a120e', .85, s * .35)
      if (age > .3) { b.haze([k1x - s * 1.4, k1y + 1.3, k1x + s * .2, k1y + .7, k1x + s * 2, k1y + 1.2], .8, T(-.5), age * .5); const [ex, ey] = X('e4', s); for (const q of [-.8, 0, .8]) b.mark([ex + s * .5, ey + q * .5, ex + s * 1.8, ey + q * 1.1], .17, T(-.55), age * .55) }
      eye(s)
      const [x1, y1] = X('b1', s), [x2, y2] = X('b2', s), [x3, y3] = X('b3', s), W = o.browW, up = o.browY ?? 0, fall = o.browIn ?? 0, B = [x1 - s * .25, y1 + .1 + fall + up, x1 + s * .9, y1 + .45 + fall * .5 + up, x2 + s * .2, y2 + .35 + up, x3 + s * .5, y3 + up]
      b.haze(B, W * 1.5, tone(o.brow, -.3), .4); b.mark(B, W, o.brow, 1, .1, .55); for (let i = 0; i < 7; i++) { const t = i / 7, x = lerp(x1, x3, t), y = lerp(y1 + fall + .1, y3, t) + Math.sin(t * 3.1) * .55 + up; b.mark([x, y - W * .3, x + s * .8, y + W * .42], .2, i % 3 ? tone(o.brow, .2) : tone(o.brow, -.35), .7) }
      if (o.burn) { const [hx, hy] = X('h3', s), [tx, ty] = X('t2', s); b.poly([hx + s * 3, hy + 2.5, hx - s * .6, hy + 2, hx - s * 1, hy - .6, tx - s * 1.9, ty - o.burn * .5, tx - s * 1.5, ty - o.burn, tx + s * .2, ty - o.burn + .3, tx + s * 1.6, ty + 1], o.hair, .95); for (let i = 0; i < 9; i++) { const y = lerp(hy + 1.5, ty - o.burn + .6, i / 8); b.mark([tx + s * .3, y + .4, tx - s * b.r.range(1.4, 2), y - .5], .3, tone(o.hair, i % 2 ? .3 : -.4), .8) } }
    }
    if (o.frame !== 'hood') { const e = ['c14', 'h1', 'h2', 'h3'].map(k => X(k)), up = [...e.map(([x, y]) => [x, y + 3] as XY)].reverse().flat(); b.poly([...e.map(([x, y]) => [x, y - .25] as XY).flat(), ...up], o.hair, .9); b.poly([...e.map(([x, y]) => [-x, y - .25] as XY).flat(), ...e.map(([x, y]) => [-x, y + 3] as XY).reverse().flat()], o.hair, .9); for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const t = i / 11 * 2.99, k = Math.floor(t), x = lerp(e[k][0], e[Math.min(3, k + 1)][0], t - k), y = lerp(e[k][1], e[Math.min(3, k + 1)][1], t - k); b.mark([s * x, y + 1, s * (x + .1), y - b.r.range(.4, 1)], .45, o.hair, .55, 0, .9) } }
    // ridge of the nose, mouth, chin
    const [, y9] = X('c9'), [, y5] = X('c5'), [, y4] = X('c4'), [, y3] = X('c3'), [mx, my] = X('m2'); b.mark([0, X('c11')[1], -.1, X('c10')[1], 0, y9 + .3], .55, T(.42), .5); b.soft(0, y9 + .1, .9, .7, T(.6), .55); b.haze([-1, X('c7')[1] - .1, 0, X('c7')[1] - .35, 1, X('c7')[1] - .1], .9, T(-.6), .6)
    const lip = o.lip; b.poly([-mx, my, -1.1, y5 + 1.02, -.45, y5 + .82, 0, y5 + .9, .45, y5 + .82, 1.1, y5 + 1.02, mx, my, 0, y5 - .1], tone(lip, -.16), .9); b.poly([-mx, my, 0, y5, mx, my, 1.6, y4 - .55, 0, y4 - .85, -1.6, y4 - .55], tone(lip, .08), .85); b.soft(0, y4 - .15, 1.3, .42, tone(lip, .55), .6)
    b.mark([-mx - .35, my + .14, -mx * .5, lerp(y5, my, .22) - .02, 0, y5 + .06, mx * .5, lerp(y5, my, .22) - .02, mx + .35, my + .14], .42, blend(T(-.82), '#3a0d0c', .5), .95, .12, .12); for (const s of [1, -1]) b.soft(s * (mx + .3), my, .8, .7, T(-.6), .5); b.haze([-1.7, y3 + .1, 0, y3 - .15, 1.7, y3 + .1], .9, T(-.5), .6)
    if (age > .4) for (let i = 0; i < 3; i++) { const y = X('c13')[1] - 1.7 + i * 1.25; b.mark([-3.9 + i * .2, y + .1, -1.6, y + .35, 0, y + .15, 1.8, y + .38, 3.8 - i * .2, y + .05], .24, T(-.5), age * .55); b.mark([-3.5, y + .4, 0, y + .5, 3.5, y + .4], .2, T(.3), age * .3) } if (age > .5) for (const s of [1, -1]) b.mark([s * .55, X('c12')[1] + .9, s * .7, X('c12')[1] - .6], .26, T(-.6), age * .7)
    const [, y6] = X('c6'), [, y7] = X('c7'), ty = (y6 + y7) / 2 + .15
    if (o.tache === 'walrus') { b.poly([-.2, y7 - .1, -2.6, y7 - .1, -mx - 1.3, y5 + .3, -mx - 1.1, y5 - .9, -mx + .1, y5 + .35, 0, y5 + .75, mx - .1, y5 + .35, mx + 1.1, y5 - .9, mx + 1.3, y5 + .3, 2.6, y7 - .1, .2, y7 - .1], o.hair, 1); for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, x = b.r.range(.2, 3); b.mark([s * x, y7 - .2, s * (x + .7), y5 + .3], .2, i % 3 ? tone(o.hair, .35) : tone(o.hair, -.4), .7) } }
    if (o.tache === 'thin') { b.mark([-mx - .1, y5 + .75, -1.3, ty, 0, ty + .1, 1.3, ty, mx + .1, y5 + .75], .72, o.hair, .85, .3, .3); b.mark([-mx, y5 + .9, 0, ty + .25, mx, y5 + .9], .2, tone(o.hair, .3), .5) } if (o.tache === 'fuzz') for (const s of [1, -1]) b.haze([s * .35, ty, s * 1.6, ty - .05, s * (mx + .1), y5 + .6], .6, o.hair, .6)
    if (o.goatee) { b.soft(0, X('c2')[1] + .2, 2.1, 1.5, o.hair, o.goatee); for (let i = 0; i < 9; i++) { const x = b.r.range(-1.3, 1.3); b.mark([x, X('c2')[1] + 1, x * 1.1, X('c2')[1] - .9], .22, o.hair, o.goatee) } } if (o.mole) b.oval(3.9, 6.2, .24, .24, T(-.75), .9)
    b.fade(-15, 1, 15, -2.7, T(-.6), 0, .6)
  })
  /** Eyes: warm white, big dark iris, a heavy upper lash line and a lid with its own fold. That is what still reads from across the street. */
  function eye(s: number) {
    const [ix, iy] = X('e1', s), [ox, oy] = X('e4', s), [, uy] = X('e2', s), [, ly] = X('e6', s), top = lerp(iy, uy, open) + .12, low = lerp(iy, ly, .85), mx = (ix + ox) / 2, A = [ix, iy, lerp(ix, ox, .3), top, lerp(ix, ox, .68), top + .05, ox, oy, lerp(ix, ox, .7), low, lerp(ix, ox, .3), low - .02]
    b.poly([ix - s * .2, iy, lerp(ix, ox, .25), uy + .55, lerp(ix, ox, .7), uy + .55, ox + s * .4, oy + .1, lerp(ix, ox, .6), oy], T(-.12), .8); b.poly(A, '#e9dfd0')
    b.clip(A, () => { const cx = mx + s * -.05, cy = lerp(low, top, .56); b.oval(cx, cy, .86, .86, '#160b08'); b.oval(cx, cy, .74, .74, o.iris ?? '#3b2114'); b.oval(cx, cy - .22, .5, .4, tone(o.iris ?? '#3b2114', .3), .7); b.oval(cx, cy, .36, .36, '#050303'); b.fade(-9, top + .1, 9, top - .5, '#1c0f0c', .75, 0); b.soft(ix, iy, .6, .5, red, .5) })
    b.oval(mx - .33, lerp(low, top, .72), .2, .18, '#fffaf0', .95); const w = o.lash ?? .36; b.mark([ix - s * .15, iy - .05, lerp(ix, ox, .3), top + .02, lerp(ix, ox, .68), top + .08, ox + s * (.2 + (o.liner ?? 0) * .7), oy + (o.liner ?? 0) * .35], w, '#140a08', 1, .22, .3)
    b.mark([lerp(ix, ox, .15), lerp(iy, low, .8), mx, low - .06, ox, oy - .05], .17, T(-.68), .8); b.mark([ix + s * .1, uy + .35, lerp(ix, ox, .35), uy + .78, lerp(ix, ox, .72), uy + .7, ox + s * .5, oy + .55], .24, T(-.62), .75); if (o.bags) { b.mark([ix + s * .3, low - .55, mx, low - 1.05, ox - s * .1, low - .45], .3, T(-.5), o.bags); b.mark([ix + s * .4, low - .3, mx, low - .75, ox - s * .3, low - .3], .3, T(.25), o.bags * .6) }
  }
}
function paintSkin(b: Brush, K: string, o: { hair?: number; nail?: string; vein?: number; neck?: string } = {}) {
  const T = (t: number) => flesh(K, t); b.on(F.ear, T(-.12), () => { b.poly([.7, 12.9, -1.5, 13.9, -2.4, 11.4, -.7, 8.3, .3, 8.5], blend(K, '#c4553c', .22)); b.mark([.4, 12.4, -1.2, 13.2, -1.9, 11.4, -.7, 9.2], .5, T(.25), .7); b.oval(-.5, 11, .75, 1.3, T(-.6), .85); b.oval(-.1, 9.2, .5, .6, T(.12), .6) })
  b.on(F.neck, K, () => { b.fade(-10, 0, 10, 12, T(-.55), 0, .75); b.fade(-10, 0, 10, 3, T(-.4), .5, 0); for (const s of [1, -1]) b.haze([s * 3.4, 8, s * 2, 4, s * .6, 0], 1, T(-.45), .5); if (o.neck) b.fade(-10, 0, 10, 12, o.neck, .2, .5) })
  // back of the hand: knuckles, gaps between the fingers, nails
  for (const back of [true, false]) b.on(back ? F.back : F.palm, back ? K : blend(T(.16), '#d98a70', .25), () => {
    b.fade(-6, 1, 7, -4, T(-.4), .4, 0); b.dabs(8, -5, -20, 6, 0, [T(.14), T(-.12)], 5, 1.6, .16, 1.55); if (back) { b.fade(-6, -5, 7, -8.5, T(.3), 0, .4); for (const z of [3.45, 1.25, -.98, -3.08]) { b.soft(z, -7.6, 1, .8, T(-.45), .6); b.soft(z, -7, .9, .6, T(.5), .7); b.haze([z, -2, z, -6.4], .7, T(.3), .35); b.haze([z + 1.1, -3, z + 1.1, -7], .7, T(-.4), .3) } }
    for (const [z, L] of [[2.35, 15.5], [.14, 16], [-2.03, 15]]) { b.mark([z, -7.2, z * .98, -L - 1.5], .42, T(-.75), .85, .1, .1); b.mark([z - .4, -8, z - .4, -L], .3, T(-.3), .4) } for (const [z, L] of [[3.4, 7.2], [1.2, 8.1], [-1, 7.5], [-3, 5.9]]) { for (const t of [.45, .8]) b.mark([z - .8, -7.5 - L * t, z + .8, -7.5 - L * t], .3, T(-.5), .55); if (back) b.oval(z, -7.6 - L * .95, .5, .62, o.nail ?? T(.45), .9) } b.fade(-6, -13, 7, -21, T(-.35), 0, .4)
  })
}
/** Blue cotton, chinos or canvas: one leg, front in the middle, wear on the thigh and the knee. */
function paintTrousers(b: Brush, c: string, o: { denim?: boolean; wear?: number; dust?: number; crease?: boolean; top?: number; stripe?: string; patch?: boolean } = {}) {
  const T = (t: number) => tone(c, t), wear = o.wear ?? .5, h = o.top ?? 94; b.on(F.leg, c, () => {
    b.dabs(34, -26, 2, 26, h, [T(.14), T(-.14), T(.07)], 16, 3.6, .16, 1.55); b.fade(-27, 0, -15, 0, T(-.5), .55, 0, true); b.fade(27, 0, 11, 0, T(-.55), .7, 0, true); b.fade(-27, 94, 27, 74, T(-.5), .5, 0)
    // worn, sun-bleached planes
    b.soft(-1, 66, 9, 17, T(.55), .55 * wear); b.soft(0, 50, 7.5, 6.5, T(.7), .75 * wear); b.soft(0, 30, 6, 11, T(.4), .3 * wear); b.soft(-13, 62, 5, 20, T(.4), .25 * wear)
    // drag lines from the crotch, slack beside the knee, long soft shins, cloth that breaks on the shoe
    b.fold([12, 80, 4, 75, -7, 73], 1.5, .7); b.fold([14, 74, 7, 68, -3, 65], 1.4, .5); b.fold([-13, 85, -5, 81.6, 3, 82.6], 1.4, .5); for (const q of [[-17, 60, -11, 55.6, -4, 54], [16, 58.6, 10.4, 54.6, 5, 53.6], [-16, 45, -10, 43, -3, 43.8], [15, 43, 9, 41.4, 2, 42.6]]) { b.haze(q, 2.2, T(-.6), .5); b.mark(q, .5, T(-.6), .3, .5, .5); b.mark(q.map((v, i) => (i % 2 ? v + 1.5 : v)), 1, T(.4), .22, .4, .4) }
    b.haze([-7.5, 42, -6, 28, -9, 14], 3.4, T(-.5), .24); b.haze([7.4, 40, 8.4, 26, 6, 14], 3.2, T(-.5), .22); b.haze([-3.6, 39, -2.4, 28, -3.6, 18], 1.8, T(.45), .35 * wear + .1); b.fold([-13, 15, -4, 11.4, 5, 12.6], 1.4, .8); b.fold([12, 11.6, 4, 7.6, -6, 8.2], 1.4, .8); b.fold([-15, 21, -9, 18, -2, 18.6], 1.2, .5); b.fold([17, 70, 21, 63, 24, 54], 1.4, .5)
    for (const s of [1, -1]) { b.haze([s * 14, 51, s * 20, 48.6, s * 27.5, 48.4], 2.2, T(-.6), .6); b.haze([s * 15, 45, s * 21, 45.6, s * 27.5, 46], 1.6, T(-.6), .4); b.soft(s * 27, 52.5, 6, 2.6, T(.4), .4); b.haze([s * 27.5, 79, s * 20, 76.6, s * 14, 78], 2, T(-.6), .5) } if (o.crease) { b.seam([0, 78, 0, 6], T(.4), .7, .6); b.seam([.9, 78, .9, 6], T(-.4), .6, .4) }
    if (o.stripe) { b.box(-15.4, 0, -11.8, 94, o.stripe, .95); b.fade(-15.4, 0, -11.8, 60, T(-.6), .4, 0) } else { b.seam([-13.5, 94, -13.5, 2], T(-.6), .8, .75); b.seam([-12.6, 94, -12.6, 2], o.denim ? '#c08a4a' : T(.3), .35, .7, o.denim ? .9 : 0) } b.seam([13.5, 94, 13.5, 2], T(-.55), .8, .6)
    if (o.patch) { b.poly([-4, 53, 3.4, 53.6, 4.2, 46, -3.6, 45.4], T(.6), .5); for (let i = 0; i < 12; i++) { const y = 46 + i * .6; b.mark([-3.4, y, 0, y - .2, 3.6, y + .1], .28, i % 3 ? '#efe6d2' : T(-.5), .6, .1, .1) } }
    b.box(-27, 2, 27, 5.2, T(-.2), .5); b.seam([-27, 5.2, 27, 5.2], o.denim ? '#c08a4a' : T(-.5), .4, .7, o.denim ? .9 : 0); if (o.dust) { b.fade(-27, 2, 27, 17, '#b59a72', o.dust, 0); b.dabs(12, -26, 2, 26, 12, ['#c9b083', '#8d7350'], 5, 1.6, o.dust * .6, 1.5) }
  })
}
function paintShoe(b: Brush, c: string, sole: string, o: { hs: number; laces?: string; band?: string; toe?: string; dust?: number; high?: boolean; boot?: boolean }) {
  const T = (t: number) => tone(c, t), h = o.hs; b.on(F.shoe, c, () => {
    b.dabs(10, -9, 3, 21, 12, [T(.2), T(-.2)], 5, 1.6, .2, .2); b.fade(-10, h, 22, h + 2.6, T(-.55), .6, 0); b.fade(-10, 13, 22, 9, T(.35), .5, 0); b.poly([12.5, h, 14, h + 4.2, 17, 8, 22, 8, 22, h], o.toe ?? T(-.14), .9); b.seam([12.5, h, 14, h + 4.2, 17, 8.4], T(-.6), .4, .8); b.poly([-10, h, -10, 9, -6, 9, -4.4, h], T(-.25), .8); b.seam([-6, 9.5, -4.4, h], T(-.6), .35, .7)
    if (o.band) b.poly([-1, h, 3.2, 8, 6.4, 8, 5.6, h], o.band, .95); b.fold([9, 10, 10.5, 7, 9.5, 4.8], .8, .8); b.fold([7, 9.6, 8, 7.4], .6, .6)
    if (o.laces) { b.box(5, 9.4, 14, 13, T(-.35), .8); for (let i = 0; i < 5; i++) b.mark([5.6 + i * 1.7, 9.2, 6.4 + i * 1.7, 13], .7, o.laces, 1, .05, .05) } b.box(-10, 0, 22, h, sole); b.fade(-10, 0, 22, h, tone(sole, -.6), .8, 0); b.seam([-10, h, 22, h], tone(sole, -.7), .35, .9); if (!o.boot) b.seam([-10, h * .62, 22, h * .62], tone(sole, -.4), .25, .7)
    if (o.dust) { b.fade(-10, 0, 22, 7, '#bfa275', o.dust, 0); b.soft(19, 5, 4, 3, '#cdb386', o.dust * .8) }
  })
}

/* ------------------------------------------------------------------ *
 *  4. THE SIX                                                         *
 * ------------------------------------------------------------------ */
export type Kind = 'jawara' | 'bapak' | 'warung' | 'wisata' | 'ojol' | 'tongkrong'
/** Colours of one variant. a = main garment, b = second, c = trousers, d = accent; print = which drawing. */
type Paints = { skin: string; hair: string; a: string; b: string; c: string; d: string; shoe: string; print: number; cut: number }
type Stance = Partial<{ stride: number; arms: number; sway: number; stoop: number; wide: number; bounce: number; toe: number; crouch: number }>
type Recipe = { label: string; note: string; female: boolean; age: number; height: [number, number]; ax: number; head: Look['head']; outfit: NonNullable<Look['outfit']>; paints: Paints[]; more: { skin: string[]; hair: string[]; a: string[]; b: string[]; c: string[]; d: string[]; shoe: string[]; prints: number; cuts: number }; shape(m: Mould, q: Paints, fat: number): void; paint(b: Brush, q: Paints): void; style: Required<Stance> }
const pelvis = new Frame(F.low.r, -58, 58, 72, 100)
const seatW = (p: V3): W4 => { const t = smooth(.93, .78, p.y) * .75, l = smooth(-.05, .05, p.x); return [J.Hips, 1 - t, J.HpL, t * l, J.HpR, t * (1 - l)] }
/** Seat of the trousers. Only its top rows are given: below them a narrow wedge fills the space between the legs. */
function seat(m: Mould, top: Row[], fat = 0) {
  const g = 1 + fat * .06, rows = ([[.728, .016, .03, .04], [.77, .05, .05, .076], [.84, .125, .084, .118], ...top] as Row[]).map(([y, x, a, b, z = 0]) => [y, x * g, a * g, b * g, z])
  trunk(m, rows, { f: pelvis, w: seatW, a: pelvis.at(0, 73), up: rows.map(r => r[0] * 100), ao: i => [.7, .8, .92, 1, 1, 1][i] ?? 1, round: .7, crease: 55 })
}
/** Collar as an open strip: half columns from the back to the front, each with its rows of points. */
function collar(m: Mould, cols: P3[][], f: Frame, w: (p: V3) => W4 = () => pair(J.Chest, J.Neck, .4), round = .4) {
  const n = cols[0].length, half = (s: number) => cols.map(c => c.map(([x, y, z]) => v3(s * x, y, z))), all = [...half(1).reverse(), ...half(-1).slice(1)], rows = Array.from({ length: n }, (_, i) => all.map(c => c[i]))
  m.loft(rows, { uv: (i, j) => f.at(lerp(f.x0, f.x1, j / (all.length - 1)), lerp(f.y1, f.y0, i / (n - 1))), w, open: true, crease: 30, round })
  // the vote for "outside" fails on folded cloth, so both sides are drawn (the material is double sided)
}
const gap = (o: [number, number][], y: number) => { let i = 0; while (i < o.length - 2 && o[i + 1][0] < y) i++; return lerp(o[i][1], o[i + 1][1], clamp((y - o[i][0]) / (o[i + 1][0] - o[i][0]))) }
const grow = (rows: Row[], fat: number, belly = 0): Row[] => rows.map(([y, x, a, b, ...r]) => { const t = smooth(1.42, 1.3, y), w = smooth(.9, 1.02, y) * smooth(1.28, 1.12, y); return [y, x * (1 + fat * .07 * t), a * (1 + fat * .08 * t) + belly * w, b * (1 + fat * .06 * t), ...r] })
const thick = (rows: Row[], k: number): Row[] => rows.map(([y, x, a, b, ...r]) => [y, x * k, a * k, b * k, ...r])

/** A rooster drawn with a few straight cuts: our own shirt print. x, y = middle, k = size. */
function rooster(b: Brush, x: number, y: number, k: number, body: string, comb: string, sun?: string) {
  const p = (q: number[]) => q.map((v, i) => (i % 2 ? y : x) + v * k); if (sun) b.oval(x, y + .5 * k, 5.6 * k, 5.6 * k, sun, .95)
  b.poly(p([-1.6, 3.2, .4, 1.2, 2.2, .9, 3.4, 3.4, 5.6, 4.4, 4.6, 1.6, 5.8, .4, 3.8, -.8, 2.4, -2.8, -.6, -3, -2.6, -1.2, -3, 1.4]), body); b.poly(p([-3, 1.4, -1.4, 3.4, -1.8, 5.2, -3, 5.6, -3.8, 4.6, -5, 4.2, -3.8, 3.8]), body); b.poly(p([-1.5, 5, -1.2, 6.4, -2, 5.9, -2.4, 6.9, -2.9, 6, -3.6, 6.5, -3.4, 5.3]), comb); b.poly(p([-3.9, 3.8, -3.3, 2.4, -2.9, 3.6]), comb)
  for (const s of [-.4, 1]) b.poly(p([s, -2.9, s + .5, -2.9, s + .3, -5, s + 1.3, -5.4, s - .9, -5.4, s, -5]), comb); b.mark(p([-1.4, .8, 1, -.4, 3, .6]), .5 * k, comb, .9); b.mark(p([-1.2, -.4, .8, -1.5, 2.6, -.6]), .4 * k, comb, .9)
}

/** Strands from the hairline to the crown, with one soft band of light. */
function paintHair(b: Brush, h: string, shine = .3, n = 44) {
  b.on(F.hair, tone(h, -.12), () => { b.dabs(20, 0, 0, 12, 5, [tone(h, .16), tone(h, -.4)], 3, 1.1, .4, 1.57); for (let i = 0; i < n; i++) { const x = b.r.range(-.2, 12.2), y = b.r.range(-.4, 3), l = b.r.range(1.6, 3); b.mark([x, y, x + b.r.range(-.16, .16), y + l / 2, x + b.r.range(-.24, .24), y + l], b.r.range(.12, .3), b.r.pick([tone(h, .28), tone(h, -.55), tone(h, -.4), tone(h, .12)]), .55, .3, .3) } b.fade(0, 1.3, 12, 2.3, tone(h, .6), 0, shine); b.fade(0, 3.4, 12, 2.3, tone(h, .6), 0, shine); b.fade(0, -.1, 12, 1.1, tone(h, -.6), .6, 0); for (let i = 0; i < 26; i++) { const x = b.r.range(0, 12); b.mark([x, -.1, x + .06, .5, x + .1, 1.4], .16, tone(h, b.r.range(-.2, .3)), .5, .1, .5) } })
}
/** Sunlight on cloth, whatever its colour. */
const LIT = '#fff3d6'
/** Cotton shirt front, sides and back: light from above, valleys under the arms and round the waist. */
function paintTop(b: Brush, c: string, o: { k?: number; under?: () => void; over?: () => void; waist?: number; belly?: number; light?: number } = {}) {
  const T = (t: number) => tone(c, t), k = o.k ?? 1, w = o.waist ?? 101; b.on(F.torso, c, () => {
    b.dabs(40, -58, 76, 58, 154, [T(.2), T(-.22), T(.1)], 17, 4.4, .15, 1.3); o.under?.(); b.fade(-58, 76, 58, 100, T(-.55), .4, 0); b.fade(-58, 154, 58, 132, LIT, (o.light ?? .3), 0)
    for (const s of [1, -1]) {
      b.soft(s * 30, 114, 8, 30, T(-.7), .55); b.soft(s * 30.3, 133, 7, 9, T(-.8), .75); b.soft(s * 13, 129, 8, 7, LIT, .24); b.soft(s * 44, 131, 9, 9, LIT, .26); b.soft(s * 51, 102, 6, 11, T(-.5), .3)
      b.fold([s * 27, 131, s * 20, 126, s * 11, 124], 1.7, .85 * k); b.fold([s * 27, 124.5, s * 20, 117, s * 13, 113.5], 1.5, .7 * k); b.fold([s * 32, 131, s * 39, 122.5, s * 47, 119], 1.8, .85 * k); b.fold([s * 33, 122, s * 41, 113.5, s * 52, 112], 1.4, .55 * k)
      b.fold([s * 32, w - 2, s * 40, w, s * 52, w - 2.4], 1.8, .8 * k); b.fold([s * 30, w + 5, s * 39, w + 7.6, s * 50, w + 6], 1.5, .6 * k); b.fold([s * 30, w + 1, s * 21, w - 2, s * 11, w - .6], 1.6, .6 * k)
    }
    if (o.belly) { b.soft(0, o.belly + 3, 19, 13, LIT, .28); b.fade(-30, o.belly - 14, 30, o.belly - 4, T(-.65), .65, 0); b.fold([-24, o.belly - 6, -9, o.belly - 10, 8, o.belly - 9.4], 1.3, .6 * k); b.fold([25, o.belly - 4, 14, o.belly - 8, 2, o.belly - 8.4], 1.1, .5 * k) }
    b.seam([30.3, 76, 30.3, 131], T(-.6), .5, .55); b.seam([-30.3, 76, -30.3, 131], T(-.6), .5, .55); o.over?.()
  })
}
/** Sleeve with folds at the elbow; below `hem` the arm is bare. */
function paintArm(b: Brush, c: string, o: { k?: number; hem?: number; skin?: string; cuff?: string; cuffAt?: number; under?: () => void; over?: () => void; strong?: number } = {}) {
  const T = (t: number) => tone(c, t), k = o.k ?? 1, hem = o.hem ?? 0; b.on(F.arm, c, () => {
    o.under?.(); b.dabs(20, -17, 84, 17, 148, [T(.18), T(-.2)], 13, 3.4, .16, 1.5); for (const s of [1, -1]) b.fade(s * 17, 0, s * 10, 148, T(-.65), .65, 0, true); b.soft(0, 141, 11, 8, T(.55), .55); b.soft(0, 126, 5, 11, T(.4), .35); b.stitch([-17, 140.5, -8, 144.4, 0, 145, 8, 144.4, 17, 140.5], .5)
    b.fold([-12, 134, -6, 129.5, 1, 128.4], 1.5, .75 * k); b.fold([12, 135, 6, 129, 0, 125.4], 1.4, .6 * k)
    if (hem < 106) { for (const [y, q] of [[117, .7], [113, 1], [109.4, .9], [105.6, .6]]) b.fold([-14.5, y + 1.7, -9, y, -2.5, y + 1.4], 1.5, q * k); b.soft(8.6, 112, 4.2, 5.5, T(.42), .5); b.fold([14, 117.5, 9, 119.3, 3, 118], 1.2, .7 * k); b.fold([14, 106, 9, 104.6, 3, 106], 1.2, .7 * k, -1); b.fold([-11, 97, -3, 95, 6, 96], 1.2, .55 * k); b.fold([-13, 101, -7, 99.8, 0, 100.8], 1, .45 * k) }
    if (o.cuff) { const y = o.cuffAt ?? 90; b.box(-17, 84, 17, y, o.cuff); for (let x = -16; x < 17; x += 1.5) b.seam([x, 84, x, y], tone(o.cuff, -.5), .4, .5); b.stitch([-17, y, 0, y, 17, y], .6) }
    if (o.skin) { const S = (t: number) => flesh(o.skin!, t), g = o.strong ?? .5; b.box(-17, 82, 17, hem, o.skin); b.dabs(10, -16, 85, 16, hem, [S(.14), S(-.14)], 10, 3, .2, 1.5); for (const s of [1, -1]) b.fade(s * 17, 82, s * 10, hem, S(-.55), .7, 0, true); b.fade(-17, hem, 17, hem - 7, S(-.75), .85, 0); b.soft(0, 105, 5, 10, S(.4), .5); b.soft(-7, 103, 3.4, 8, S(.32), .4 * g + .1); b.haze([-11, 112, -8.5, 110.5, -5, 112], 1.2, S(-.5), .6); b.haze([-4, 111, -3.4, 101, -4.6, 92], 1.3, S(-.45), .45 * g + .15); b.haze([4, 110, 3.8, 100, 3, 91], 1.3, S(-.45), .4 * g + .1); b.soft(8.5, 112, 3, 3, S(-.4), .5); b.soft(8.5, 113, 2, 1.4, S(.3), .5); b.fade(-17, 89, 17, 84, S(-.3), 0, .4) }
    if (hem) { b.seam([-17, hem + 2, 17, hem + 2], T(-.5), .45, .7); b.box(-17, hem - .1, 17, hem + .5, T(-.5)) } o.over?.()
  })
}
/** Bare foot in a sandal: toes, strap and sole, seen from the side. */
function paintSandal(b: Brush, K: string, strap: string, sole: string, hs: number, o: { dust?: number; slide?: boolean; thong?: boolean } = {}) {
  const S = (t: number) => flesh(K, t); b.on(F.shoe, K, () => {
    b.dabs(8, -9, 3, 21, 12, [S(.16), S(-.18)], 5, 1.6, .2, .2); b.fade(-10, hs, 22, hs + 2.4, S(-.6), .7, 0); b.fade(-10, 13, 22, 9, S(.3), .5, 0); b.soft(-4, 6, 2.5, 2, S(-.3), .5); for (let i = 0; i < 4; i++) b.mark([14.6 + i * .3, hs + 2 + i * 1.7, 19, hs + 1.4 + i * 1.9], .35, S(-.65), .8, .1, .3); b.oval(17.4, 9.4, .9, .7, S(.5), .8)
    if (o.thong) { b.poly([4, hs, 6, hs, 13.6, 10.4, 14.6, 13, 12.4, 13, 11.6, 11], strap); b.mark([5, hs + .5, 13, 11.6], .5, tone(strap, .4), .7) } else { b.poly(o.slide ? [3, hs, 3.6, 13, 13, 13, 12.4, hs] : [7, hs, 6, 13, 12, 13, 12.6, hs], strap); b.seam(o.slide ? [4, hs, 4.6, 13] : [7.8, hs, 7, 13], tone(strap, .4), .4, .8); b.seam(o.slide ? [12, hs, 12.4, 13] : [11.8, hs, 11.2, 13], tone(strap, -.5), .4, .8); if (!o.slide) { b.poly([-9, 5.4, -9, 7.4, 4, 9.6, 5, 7.8], strap); b.mark([-9, 7, 4, 9.2], .3, tone(strap, .4), .7) } }
    b.box(-10, 0, 22, hs, sole); b.fade(-10, 0, 22, hs, tone(sole, -.6), .7, 0); b.seam([-10, hs, 22, hs], tone(sole, .3), .3, .7); if (o.dust) b.fade(-10, 0, 22, 7, '#bfa275', o.dust, 0)
  })
}
const FOOT: Row[] = [[-.078, .024, .066], [-.052, .034, .086], [0, .035, .088], [.062, .038, .07], [.122, .045, .046], [.168, .041, .036], [.19, .024, .026]]
/** One round of a hat or hood in head centimetres: seven points from the back to the front. */
const hoop = (y: number, rx: number, rf: number, rb: number, z = 0, front = 0): P3[] => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI, c = Math.cos(a); return [Math.sin(a) * rx * (i === 2 || i === 4 ? 1.03 : 1), y + (c < 0 ? -c * front : 0), z - c * (c > 0 ? rb : rf)] as P3 })
/** Skirts and long shirts follow both legs. */
const skirtW = (p: V3): W4 => { const l = smooth(-.11, .11, p.x), t = smooth(.98, .74, p.y), q = smooth(.6, .36, p.y); return q <= 0 ? [J.Hips, 1 - t, J.HpL, t * l, J.HpR, t * (1 - l)] : [J.HpL, (1 - q) * l, J.HpR, (1 - q) * (1 - l), J.KnL, q * l, J.KnR, q * (1 - l)] }

const jawara: Recipe = {
  label: 'Jagoan lama', note: 'Sudah lama tidak perlu mengangkat suara.', female: false, age: .84, height: [.965, 1.0], ax: .205, head: 'side', outfit: 'jacket',
  paints: [{ skin: '#b57b52', hair: '#5d5853', a: '#5b3321', b: '#2a2a30', c: '#56687f', d: '#b98a3c', shoe: '#4a2e1f', print: 0, cut: 0 }],
  more: { skin: ['#b57b52', '#a36c46', '#c08860', '#93603e'], hair: ['#5d5853', '#8b8782', '#3a3532', '#aaa6a0'], a: ['#5b3321', '#33302f', '#6e4a2a', '#4a2622'], b: ['#2a2a30', '#6d2b26', '#d8d0be', '#3d4a3c'], c: ['#56687f', '#3c4250', '#6f6a5c'], d: ['#b98a3c', '#a9aeb2'], shoe: ['#4a2e1f', '#26221f'], prints: 2, cuts: 2 },
  style: { stride: .93, arms: .85, sway: 1.7, stoop: 2, wide: .042, bounce: .75, toe: 14, crouch: .004 },
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead({ wide: 1.13, long: .98, jaw: 1.13, chinW: 1.3, chinZ: .35, cheek: .75, bone: .5, brow: .75, noseW: 1.32, noseZ: .25, noseY: -.25, eye: .92, mouth: 1.12, tilt: -.15 }); L.h1[1] += .5; L.h1[0] -= .3; L.h2[1] += .7; L.c14[1] -= .1
    head(m, L); neck(m, .079, { r1: .074, back: .16 })
    // hair combed straight back, thin over the temples, a little long at the nape
    cap(m, [
      [[0, 3.6, -7.6], [6.2, 4.4, -5.9], [8.7, 10.6, -2.8], [8.95, 15.7, 1.2], [7.1, 20.4, 4.5], [3.8, 21, 7.6], [0, 20.4, 8.7]],
      [[0, 3.4, -9.6], [7, 4.3, -7.6], [9.7, 10.2, -3.8], [9.5, 15.2, .9], [7.6, 20.9, 4.6], [4.1, 21.9, 8], [0, 21.5, 9.4]],
      [[0, 9, -11.5], [6.6, 9.6, -9.4], [9.9, 14.2, -5], [9.5, 18.6, -1.6], [7.6, 23.2, 1.8], [4.1, 25, 5], [0, 25.4, 5.8]],
      [[0, 16, -11.6], [5, 16.4, -10.2], [8, 18.4, -6.4], [7.8, 21.6, -3.6], [5.8, 24.8, -1.4], [3, 26.2, .4], [0, 26.6, .8]],
      [[0, 21.6, -8.6], [2.6, 21.8, -8.2], [4.2, 22.8, -6.6], [4.2, 24, -5.2], [3, 25.1, -4.2], [1.4, 25.7, -3.6], [0, 25.9, -3.4]]], { pole: true, crease: 34, round: .45 })
    // moustache with a real edge, it carries the face from far away
    if (q.cut === 0) { m.part(30, .2); const tw = 1.13; for (const s of [1, -1]) { const pt = ([x, y, z]: P3) => m.v(hp3([x * tw, y * .98, z], s), HEADW), U = (p: P3) => F.face.at(...flat([s * p[0] * tw, p[1] * .98, p[2]])), A: P3[] = [[0, 7.1, 10.7], [2.4, 6.9, 10.1], [4.3, 5.3, 8.5], [4.2, 4.2, 8.4], [2.7, 5.1, 9.9], [0, 5.5, 11]], M: P3[] = [[0, 6.4, 11.7], [2.5, 6, 10.9]], i = A.map(pt), j = M.map(pt), from = v3(0, CHIN_Y + .06, EAR_Z + .05); m.face([i[0], i[1], j[1], j[0]], [A[0], A[1], M[1], M[0]].map(U), from); m.face([j[0], j[1], i[4], i[5]], [M[0], M[1], A[4], A[5]].map(U), from); m.face([i[1], i[2], j[1]], [A[1], A[2], M[1]].map(U), from); m.face([j[1], i[2], i[3], i[4]], [M[1], A[2], A[3], A[4]].map(U), from) } }
    // shirt over a proud belly, open leather jacket around it
    const shirt = new Frame(F.sq.r, -13.5, 13.5, 92, 150), belly = .012 + fat * .014, open: [number, number][] = [[.81, .124], [.95, .1], [1.08, .092], [1.2, .07], [1.34, .052], [1.46, .05]]
    trunk(m, grow([[.945, .17, .132, .12], [1.0, .182, .15, .12], [1.07, .188, .158, .12], [1.16, .186, .148, .12], [1.26, .186, .13, .12, .002], [1.35, .17, .112, .12, -.004], [1.42, .12, .083, .1, -.012], [1.462, .08, .06, .08, -.012]], fat, belly), { f: shirt, from: 5, to: 7, up: [94.5, 100, 107, 116, 126, 135, 143, 149], round: .7, ao: i => [.7, .85, 1, 1, 1, .95, .8, .6][i] })
    trunk(m, grow([[.815, .202, .148, .16], [.87, .205, .153, .164], [.915, .196, .148, .156], [1.02, .2, .158, .138], [1.12, .21, .156, .142, -.002], [1.22, .22, .148, .15, -.004], [1.31, .218, .136, .153, -.006], [1.385, .204, .114, .14, -.012], [1.432, .172, .09, .118, -.018], [1.47, .105, .068, .092, -.02]], fat, belly), {
      from: 0, to: 6, crease: 34, round: .5, ao: (i, j) => (j === 3 && i > 3 && i < 8 ? .72 : i === 0 ? .8 : 1),
      mod(p, i, j, s) { if (j === 6) { p.x = s * gap(open, p.y) * (1 + fat * .08); p.z += .004 } if (j === 5 && p.y < 1.4) p.x = s * Math.max(Math.abs(p.x), gap(open, p.y) + .03); if (i === 2 && j < 3) p.z += .004 } })
    collar(m, [[[0, 1.462, -.1], [0, 1.512, -.092], [0, 1.44, -.152]], [[.052, 1.46, -.09], [.05, 1.51, -.082], [.085, 1.434, -.138]], [[.09, 1.452, -.04], [.085, 1.5, -.036], [.142, 1.424, -.054]], [[.084, 1.436, .028], [.076, 1.482, .032], [.142, 1.392, .05]], [[.052, 1.41, .082], [.044, 1.446, .09], [.112, 1.332, .134]]], F.x1)
    seat(m, [[.905, .178, .118, .14], [.935, .184, .132, .14], [.972, .178, .138, .13]], fat); brick(m, v3(0, .948, .14 + fat * .008), v3(.031, .021, .008), [J.Hips, 1], { uv: (f, x, y) => F.x2.at(f ? 5 : x * 10, f ? 30 : 30 + y * 14) })
    const sleeve = thick([[1.436, .02, .03, .03, -.075], [1.42, .056, .064, .068, -.036], [1.384, .078, .082, .088, -.014], [1.33, .084, .09, .092, -.002], [1.26, .08, .087, .086, .004], [1.175, .072, .076, .078, .004], [1.13, .068, .062, .084, .002], [1.085, .07, .072, .072, .002], [1.0, .068, .072, .066, .002], [.915, .057, .06, .058], [.893, .062, .065, .062], [.858, .058, .061, .058], [.864, .036, .038, .036]], 1 + fat * .05)
    const jeans = thick([[.9, .076, .1, .11, .002], [.82, .1, .12, .13, .002], [.755, .101, .116, .122, 0], [.68, .097, .106, .104, .002], [.6, .087, .095, .09], [.535, .082, .094, .08], [.49, .081, .087, .078], [.44, .077, .077, .08], [.34, .076, .074, .086], [.2, .073, .074, .08], [.115, .076, .082, .076], [.07, .07, .078, .07], [.028, .078, .098, .078, 0, .006]], 1 + fat * .04)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { inner: swatch(1)() }); hand(m, s, ax, 1.2, s < 0 ? { ring: 2 } : { watch: 4 }); leg(m, s, jeans, { ao: i => (i > 9 ? .85 : i === 0 ? .8 : 1) }); shoe(m, s, [[-.088, .03, .075], [-.06, .044, .1], [0, .046, .105], [.07, .051, .086], [.14, .056, .066], [.19, .046, .052], [.212, .024, .036]], .026, { lip: .005 }) }
  },
  paint(b, q) {
    const L = shapeHead({ wide: 1.13, long: .98, jaw: 1.13, chinW: 1.3, chinZ: .35, cheek: .75, bone: .5, brow: .75, noseW: 1.32, noseZ: .25, noseY: -.25, eye: .92, mouth: 1.12, tilt: -.15 }); L.h1[1] += .5; L.h1[0] -= .3; L.h2[1] += .7; L.c14[1] -= .1; const A = q.a, T = (t: number) => tone(A, t), shine = blend(A, '#e2a873', .62)
    paintFace(b, L, { skin: q.skin, hair: q.hair, brow: tone(q.hair, -.35), browW: 1.35, browIn: -.35, open: .4, lip: blend(q.skin, '#7c3a30', .5), age: .85, stubble: .32, tache: q.cut ? 'thin' : 'walrus', goatee: q.cut ? .9 : 0, burn: 3.2, bags: .8, lash: .42, mole: true }); paintSkin(b, q.skin)
    paintHair(b, q.hair, .3)
    // old leather: dark in the valleys, rubbed to ochre on every edge
    const hide = (n: number, x0: number, y0: number, x1: number, y1: number) => { b.dabs(n, x0, y0, x1, y1, [T(.2), T(-.3), T(-.2), blend(A, '#a5653a', .4)], 15, 4, .22, 1.2); b.dabs(n >> 1, x0, y0, x1, y1, [shine], 7, .8, .22, .6) }, rub = (p: number[], w = .8, a = .6) => { b.mark(p, w, shine, a, .2, .2); b.mark(p, w * .4, tone(shine, .4), a * .7, .3, .3) }
    b.on(F.torso, A, () => {
      hide(46, -58, 76, 58, 154); b.fade(-58, 76, 58, 108, T(-.5), .45, 0); b.fade(-58, 154, 58, 134, T(.4), .42, 0); for (const s of [1, -1]) {
        b.soft(s * 30, 118, 8, 34, T(-.75), .7); b.soft(s * 30.3, 134, 7, 9, T(-.85), .8); b.soft(s * 14, 128, 8, 9, T(.4), .4); b.soft(s * 44, 130, 9, 10, T(.42), .42); b.soft(s * 50, 100, 7, 12, T(-.5), .4)
        // front edge with a brass zip, chest pocket, hand pocket
        b.box(s * 4.9, 84, s * 8, 150, T(-.42), .75); b.seam([s * 5.7, 84, s * 5.7, 146], tone(q.d, -.3), .9, 1); b.seam([s * 5.7, 84, s * 5.7, 146], tone(q.d, .45), .8, 1, .9); b.stitch([s * 8.4, 84, s * 8.6, 118, s * 8.2, 150], .5, undefined, 0); rub([s * 7.4, 90, s * 7.6, 112, s * 7.2, 140], .7, .6)
        b.mark([s * 22, 126, s * 12, 130.5], 1.8, T(-.8), .95, .06, .06); b.seam([s * 21.4, 126.4, s * 12.4, 130.4], q.d, .55, 1, .7); rub([s * 22.4, 127.8, s * 12, 132.2], .8, .55); b.mark([s * 25, 104, s * 17.5, 95], 2, T(-.8), .95, .06, .06); rub([s * 26, 105, s * 18.8, 96], .9, .7)
        // folds: pulled from the armpit, squeezed at the waist
        b.fold([s * 27, 130, s * 21, 124, s * 12, 121], 1.9, 1); b.fold([s * 27, 124, s * 20, 116, s * 11, 112], 1.7, .9); b.fold([s * 30, 108, s * 21, 104.5, s * 12, 106], 1.7, .8); b.fold([s * 31, 99, s * 39, 101.5, s * 50, 99], 1.9, .95); b.fold([s * 30, 105, s * 40, 108, s * 52, 106], 1.6, .75); b.fold([s * 33, 131, s * 40, 122, s * 48, 117], 2, 1); b.fold([s * 33, 124, s * 41, 114, s * 52, 111], 1.5, .7)
        b.stitch([s * 34, 138.5, s * 46, 136.5, s * 58, 137], .65); rub([s * 35, 139.6, s * 46, 137.8, s * 57, 138.2], .8, .6); b.stitch([s * 47, 136, s * 45, 112, s * 46.5, 92], .55); b.seam([s * 30.3, 92, s * 30.3, 130], T(-.7), .6, .7)
      }
      b.box(-58, 76, 58, 91, T(-.18), .6); b.stitch([-58, 91.4, 0, 91.4, 58, 91.4], .8); rub([-52, 92.6, -30, 92.4, -12, 92.8], .7, .5); rub([10, 92.6, 34, 92.5, 54, 92.8], .7, .5); rub([-58, 84.3, 0, 84.3, 58, 84.3], 1, .55); for (const s of [1, -1]) { b.box(s * 33, 85.5, s * 40, 89.5, T(-.45), .8); b.oval(s * 38.6, 87.5, .9, 1, q.d) }
    })
    b.on(F.arm, A, () => {
      hide(26, -17, 84, 17, 148); b.fade(-17, 84, -10, 84, T(-.7), .75, 0, true); b.fade(17, 84, 11, 84, T(-.7), .75, 0, true); b.soft(0, 141, 11, 8, T(.55), .6); b.soft(0, 126, 5, 12, T(.4), .4); b.soft(0, 100, 5, 9, T(.35), .35); b.stitch([-17, 141, -8, 145, 0, 145.6, 8, 145, 17, 141], .6)
      // elbow: valleys in front, a polished patch behind
      for (const [y, k] of [[117, .9], [113.4, 1.1], [109.6, 1.1], [106, .8]]) b.fold([-14.5, y + 1.6, -9, y, -2.5, y + 1.4], 1.6, k); b.soft(8.6, 112, 4.6, 6.5, shine, .75); b.fold([14, 117.5, 9, 119.5, 3, 118], 1.3, .8); b.fold([14, 106, 9, 104.4, 3, 106], 1.3, .8, -1); b.fold([-12, 133, -6, 128, 1, 127], 1.6, .8); b.fold([12, 134, 6, 128, 0, 124], 1.5, .65); b.fold([-11, 96, -3, 93.6, 6, 95], 1.3, .7); b.fold([-13, 101, -7, 99.6, 0, 100.6], 1.1, .5)
      b.box(-17, 84, 17, 90, T(-.3), .75); b.stitch([-17, 90.4, 0, 90.4, 17, 90.4], .7); rub([-12, 85.8, 0, 85.8, 12, 85.8], .9, .75); b.seam([2.4, 85, 2.4, 95], q.d, .7, .95, .8); rub([-6, 138, 0, 139.8, 6, 138], .9, .5)
    })
    b.on(F.x1, T(-.08), () => { b.dabs(14, 0, 0, 100, 50, [T(.25), T(-.3)], 20, 6, .3, .2); b.fade(0, 0, 100, 22, T(.4), .5, 0); b.fade(0, 50, 100, 26, T(-.7), .8, 0); b.mark([2, 3, 50, 4, 98, 3], 3.4, shine, .85, .05, .05); b.seam([2, 8, 50, 9, 98, 8], T(-.6), 1.2, .7); b.fold([20, 6, 24, 20], 3, .7); b.fold([78, 6, 74, 20], 3, .7) })
    const shirt = new Frame(F.sq.r, -13.5, 13.5, 92, 150), S = (t: number) => tone(q.b, t); b.on(shirt, S(.06), () => {
      b.dabs(16, -13, 92, 13, 148, [S(.16), S(-.25)], 14, 3.5, .25, 1.5); b.soft(0, 112, 9, 10, S(.3), .5); b.soft(0, 134, 11, 7, S(.22), .45); if (q.print < 1) rooster(b, .2, 124, 1.12, blend('#e8d6ae', q.b, .12), blend('#c2432c', q.b, .1)); else { b.text('STEENBERG', 0, 127, 3.4, blend('#e8d6ae', q.b, .15)); b.box(-8.6, 123.6, 8.6, 124.4, blend('#c2432c', q.b, .1)) }
      b.dabs(16, -9, 114, 9, 132, [q.b], 4, .8, .5, .5); b.fold([-12, 106, -4, 103.4, 5, 104.6], 1.3, .8); b.fold([12, 100, 4, 98, -4, 99.4], 1.2, .8); b.fold([-11, 119, -5, 113.6], 1.2, .6); b.fold([11, 118, 6, 112.6], 1.2, .6); for (const s of [1, -1]) b.fade(s * 13.5, 92, s * 5.5, 150, '#0b0a10', .75, 0, true); b.fade(-14, 92, 14, 100, S(-.7), .8, 0); b.poly([-7, 150, -5, 145.4, 0, 143.6, 5, 145.4, 7, 150], S(-.4)); b.seam([-7, 149, -5, 145, 0, 143.2, 5, 145, 7, 149], S(.3), .5, .8)
    })
    paintTrousers(b, q.c, { denim: true, wear: .85, dust: .35 }); const Q = (t: number) => tone(q.c, t)
    b.on(pelvis, q.c, () => { b.dabs(20, -58, 72, 58, 94, [Q(.15), Q(-.18)], 8, 3, .25, 1.4); b.fade(-58, 72, 58, 80, Q(-.4), .5, 0); for (const s of [1, -1]) { b.soft(s * 44, 86, 9, 6, Q(.45), .5); b.stitch([s * 13, 93, s * 19, 88.6, s * 26, 87.6], .5, '#c08a4a'); b.poly([s * 38, 90.4, s * 51, 90.4, s * 50.4, 80, s * 44.5, 77.6, s * 38.6, 80], Q(.1), .8); b.seam([s * 38, 90.4, s * 51, 90.4, s * 50.4, 80, s * 44.5, 77.6, s * 38.6, 80, s * 38, 90.4], '#c08a4a', .4, .8); b.fold([s * 5, 80, s * 12, 84, s * 20, 85], 1.4, .9) } b.stitch([0, 92, .4, 84, 0, 76], .6); b.box(-58, 92.6, 58, 97.4, '#3a2317'); b.fade(-58, 97.4, 58, 95, '#8a5c3a', .7, 0); b.seam([-58, 93.2, 58, 93.2], '#c9a36a', .3, .7, .8); b.fade(-58, 92.6, 58, 90.6, '#0d0b12', .6, 0); for (const x of [-46, -26, -13, 13, 26, 46]) b.box(x - .9, 91.8, x + .9, 98.2, Q(-.1)) })
    paintShoe(b, q.shoe, '#2b2320', { hs: 2.6, boot: true, dust: .4, toe: tone(q.shoe, .1) })
    b.on(F.x2, tone(q.d, -.1), () => { b.box(0, 30, 10, 44, tone(q.d, -.35)); b.box(.6, 30.8, 9.4, 43.2, q.d); b.box(1.6, 32.2, 8.4, 41.8, tone(q.d, -.55)); b.oval(5, 37, 2.6, 3.6, tone(q.d, .35)); b.oval(5, 37, 1.4, 2, '#7d2a22'); b.box(.6, 42, 9.4, 43.2, tone(q.d, .6)) })
    swatches(b, ['#808080', '#120d0c', '#2f6b4c', '#6fc79a', '#8f979c', '#e9e4d2', '#b9bcc0', '#1a1412'])
  },
}

const bapakHead: HeadShape = { wide: 1.1, long: .96, jaw: 1.12, chinW: 1.2, chinZ: -.1, chinY: .2, cheek: 1.5, bone: .1, brow: .15, noseW: 1.3, noseZ: -.1, noseY: -.1, eye: .95, mouth: 1.15, lips: 1.15, smile: .75 }
const bapakMarks = () => { const L = shapeHead(bapakHead); L.c14[1] += .9; L.h1[1] += 1.4; L.h2[1] += .5; L.h2[2] -= .6; return L }
const bapak: Recipe = {
  label: 'Bapak-bapak', note: 'Sebentar lagi berangkat, katanya, satu jam yang lalu.', female: false, age: .62, height: [.93, .98], ax: .184, head: 'short', outfit: 'polo',
  paints: [{ skin: '#c18a60', hair: '#25201d', a: '#1f8f8c', b: '#f2e6c6', c: '#a48c63', d: '#e0a030', shoe: '#6b4027', print: 0, cut: 0 }],
  more: { skin: ['#c18a60', '#b0774e', '#cd9a70', '#996643'], hair: ['#25201d', '#4a4542', '#7d7873'], a: ['#1f8f8c', '#c9502f', '#3c5fa3', '#d9a02c', '#7a2f4c', '#e8e2d2'], b: ['#f2e6c6', '#26324a', '#e8d9a8'], c: ['#a48c63', '#4b4a4d', '#5f6b52', '#3a4256'], d: ['#e0a030', '#c94f33', '#2c4a7a'], shoe: ['#6b4027', '#2e2723'], prints: 3, cuts: 2 },
  style: { stride: .9, arms: 1.05, sway: 1.5, stoop: -3, wide: .034, bounce: .9, toe: 19, crouch: 0 },
  shape(m, q, fat) {
    const ax = this.ax, L = bapakMarks(); head(m, L); neck(m, .066, { r1: .068, back: .1 })
    if (q.cut === 1) { cap(m, [[[0, 4, -7.4], [6, 4.8, -6], [8.4, 10.6, -3], [8.7, 15.6, 1], [7, 18, 5], [4, 18.6, 8.4], [0, 18.8, 9.6]], [[0, 4, -9], [6.6, 4.8, -7.4], [9.2, 10.4, -4], [9.2, 15, .8], [7.4, 18.6, 5], [4.2, 19, 8.6], [0, 19.2, 9.8]], [[0, 16, -11], [6, 16, -9.4], [9, 16.6, -4.6], [8.8, 17, 0], [7.4, 18.4, 4], [4, 19, 7.4], [0, 19.2, 8.6]]], { crease: 34, round: .5 }); cap(m, [hoop(16.4, 9.6, 11, 11.6, .2, 2.4), hoop(24.6, 9.2, 10.6, 11.2, .2, .4), hoop(25, 8.6, 10, 10.6, .2, .3)], { f: new Frame(F.x2.r, 0, 10, 0, 10), pole: true, crease: 30, round: .4 }) }
    else cap(m, [
      [[0, 4.2, -7.4], [6, 5, -6], [8.5, 10.6, -2.8], [8.8, 15.2, 1.1], [7.2, 20.2, 4], [4, 21.8, 7.2], [0, 21.5, 8.8]],
      [[0, 4, -9], [6.6, 4.9, -7.4], [9.3, 10.2, -3.8], [9.3, 14.9, .8], [7.7, 20.6, 4], [4.3, 22.6, 7.4], [0, 22.2, 9.2]],
      [[0, 10, -11], [6.4, 10.6, -9], [9.5, 14.4, -4.8], [9.1, 18.8, -1.4], [7.4, 23, 1.6], [4, 25, 4.4], [0, 25, 5]],
      [[0, 17, -10.8], [4.8, 17.4, -9.4], [7.6, 19.2, -6], [7.2, 22, -3.2], [5.2, 24.6, -1.2], [2.6, 25.8, .2], [0, 25.8, .4]]], { pole: true, crease: 36, round: .5 })
    if (q.cut !== 1) { m.part(30, .3); const s = 1, p = ([x, y, z]: P3) => m.v(hp3([x * s, y, z]), HEADW), A: P3[] = [[-6.2, 21.3, 5.6], [-2, 23.4, 8.4], [2.8, 23.2, 8.2], [5.2, 22, 6.4], [3.4, 26.4, 3.4], [-2.6, 26.8, 3.6], [-6.4, 24.4, 2.2]], M: P3 = [-1, 25.6, 6.6], c = p(M), i = A.map(p); i.forEach((v, k) => { const n = (k + 1) % 7; m.face([v, i[n], c], [F.hair.at(8 + k * .5, 1), F.hair.at(8.5 + k * .5, 1), F.hair.at(8.2 + k * .5, 3)], v3(0, CHIN_Y + .18, 0)) }) }
    const belly = .012 + fat * .02, k = 1 + fat * .04; trunk(m, grow([[.945, .162, .142, .122], [.985, .176, .18, .124], [1.045, .186, .214, .124, .002], [1.11, .186, .216, .122, .002], [1.175, .178, .19, .122], [1.25, .174, .158, .124, -.002], [1.32, .18, .134, .124, -.006], [1.385, .178, .114, .12, -.012], [1.432, .15, .09, .106, -.018], [1.474, .098, .07, .088, -.02]], fat, belly), { round: .75, crease: 50, ao: (i, j) => (i === 0 ? .7 : j === 3 && i > 4 && i < 8 ? .76 : 1) })
    collar(m, [[[0, 1.468, -.086], [0, 1.512, -.08], [0, 1.470, -.112]], [[.046, 1.467, -.076], [.044, 1.510, -.07], [.066, 1.464, -.1]], [[.074, 1.462, -.03], [.07, 1.504, -.028], [.1, 1.452, -.036]], [[.068, 1.452, .026], [.062, 1.488, .03], [.098, 1.428, .044]], [[.026, 1.430, .064], [.022, 1.454, .074], [.07, 1.382, .106]]], F.x1)
    seat(m, [[.9, .164, .11, .126], [.935, .17, .13, .13], [.972, .17, .15, .13]], fat)
    // belt things: phone pouch on the left, keys on the right, watch, buckle
    brick(m, v3(.168 * k, .915, .07), v3(.042, .058, .02), [J.Hips, 1], { rot: new THREE.Euler(0, 1.05, 0), uv: (f, x, y) => F.x2.at(f ? 1 + x * 3 : x * 10, f ? 4 + y * 12 : 16 + y * 22) }); brick(m, v3(0, .95, .146), v3(.024, .016, .007), [J.Hips, 1], { uv: swatch(2) }); brick(m, v3(-.17 * k, .885, .052), v3(.012, .034, .005), [J.Hips, 1], { rot: new THREE.Euler(0, -1.1, .2), uv: swatch(3) }); brick(m, v3(-.172 * k, .878, .068), v3(.01, .028, .005), [J.Hips, 1], { rot: new THREE.Euler(0, -1.0, -.25), uv: swatch(2) })
    const sleeve = thick([[1.438, .02, .03, .03, -.07], [1.421, .052, .058, .062, -.034], [1.38, .071, .075, .08, -.014], [1.31, .074, .08, .08, -.002], [1.24, .074, .08, .078, .003], [1.165, .078, .085, .082, .006], [1.172, .052, .054, .054]], k), fore = thick([[1.21, .05, .052, .052], [1.14, .047, .046, .054], [1.09, .047, .05, .048], [1.02, .045, .048, .044], [.94, .036, .038, .036], [.865, .028, .033, .032]], k)
    const chino = thick([[.9, .076, .098, .108, .002], [.82, .094, .112, .118, .002], [.75, .096, .11, .112, 0], [.66, .09, .1, .098], [.56, .082, .09, .082], [.49, .079, .084, .076], [.42, .076, .075, .078], [.3, .073, .072, .078], [.16, .07, .072, .073], [.08, .068, .074, .068], [.048, .072, .084, .072, 0, .003], [.056, .05, .055, .05]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 6 ? .3 : 1) }); arm(m, s, ax, fore); hand(m, s, ax, 1.12, s > 0 ? { watch: 4 } : {}); leg(m, s, chino, { ao: i => (i === 11 ? .3 : 1) }); shoe(m, s, FOOT, .02, { lip: .006 }) }
  },
  paint(b, q) {
    const c = q.a; paintFace(b, bapakMarks(), { skin: q.skin, hair: q.hair, brow: tone(q.hair, -.1), browW: .95, browY: .35, open: .72, lip: blend(q.skin, '#8a4034', .5), age: .5, smile: .75, stubble: .12, tache: q.cut === 1 ? '' : 'thin', burn: 1.6, bags: .7, lash: .34 }); paintSkin(b, q.skin); paintHair(b, q.hair, .34)
    // a polo from somebody's big reunion, worn with pride ever since
    paintTop(b, c, { belly: 108, waist: 100, under: () => { if (q.print === 0) { b.box(-58, 116, 58, 126, q.b); b.box(-58, 112.6, 58, 114.6, q.d); b.box(-58, 127.4, 58, 128.6, q.d) } else if (q.print === 1) for (let y = 80; y < 150; y += 7) b.box(-58, y, 58, y + 2.6, q.b, .9); else for (const s of [1, -1]) b.poly([s * 22, 76, s * 26, 154, s * 40, 154, s * 40, 76], q.b) }, over: () => {
      b.box(-3, 128, 3, 150, tone(c, -.16)); b.stitch([-3, 150, -3, 128, 3, 128, 3, 150], .4, undefined, 0); for (const y of [131, 137, 143]) { b.oval(0, y, .85, .85, '#efe8d4'); b.oval(.15, y - .25, .5, .4, tone(c, -.6), .6) }
      b.oval(12.4, 132, 2.7, 2.9, q.d); b.poly([10.6, 131, 12.4, 134, 14.2, 131], q.print === 1 ? '#5a2a20' : c); for (const x of [58, -58]) { b.text('REUNI AKBAR', x, 133.5, 4.6, q.print ? q.d : q.b); b.text("ANGKATAN '94", x, q.print ? 128 : 121, 5.2, q.print ? q.d : tone(c, -.4)) } } })
    paintArm(b, c, { hem: 116, skin: q.skin, strong: .35, under: () => { if (q.print !== 2) { b.box(-17, 118.6, 17, 122, q.b); b.box(-17, 123, 17, 124, q.d) } } }); b.on(F.x1, tone(c, -.1), () => { b.dabs(10, 0, 0, 100, 50, [tone(c, .2), tone(c, -.3)], 20, 6, .3, .2); b.fade(0, 50, 100, 26, tone(c, -.7), .8, 0); b.seam([0, 3, 100, 3], q.d, 2, .8); b.seam([0, 7, 100, 7], tone(c, -.5), .8, .7) })
    paintTrousers(b, q.c, { wear: .28, crease: true, dust: .12 }); const Q = (t: number) => tone(q.c, t); b.on(pelvis, q.c, () => { b.dabs(16, -58, 72, 58, 94, [Q(.15), Q(-.18)], 8, 3, .2, 1.4); b.fade(-58, 72, 58, 80, Q(-.4), .5, 0); b.fade(-30, 95, 30, 86, Q(-.6), .7, 0); for (const s of [1, -1]) { b.stitch([s * 15, 93, s * 22, 84], .5); b.soft(s * 46, 86, 8, 6, Q(.35), .4); b.mark([s * 40, 88, s * 51, 88], .8, Q(-.6), .8, .05, .05); b.fold([s * 4, 80, s * 11, 85, s * 19, 86.4], 1.4, .8) } b.stitch([0, 92, .4, 84, 0, 76], .5); b.box(-58, 92.8, 58, 97.2, '#2d211b'); b.fade(-58, 97.2, 58, 95, '#7a5a44', .6, 0); for (const x of [-44, -22, 22, 44]) b.box(x - .8, 92, x + .8, 98, Q(-.1)) })
    paintSandal(b, q.skin, q.shoe, '#2a211c', 2, { dust: .25 }); b.on(F.x2, '#2a2a2e', () => { b.box(0, 14, 10, 40, '#2a2a2e'); b.soft(4, 34, 5, 5, '#6a6a72', .5); b.seam([.8, 15, .8, 37, 9.2, 37, 9.2, 15, .8, 15], '#8d8d92', .35, .9, .9); b.poly([0, 40, 10, 40, 9.4, 27, 5, 24.4, .6, 27], '#3a3a40'); b.seam([.6, 27, 5, 24.4, 9.4, 27], '#0e0e12', .5, .9); b.oval(5, 26.6, .9, 1, q.d); if (q.cut === 1) { b.box(0, 0, 10, 10, '#1b1b20'); b.fade(0, 10, 10, 3, '#4b4b58', .7, 0); b.dabs(14, 0, 0, 10, 10, ['#34343c', '#0e0e12'], 4, .9, .5, 1.5) } })
    swatches(b, ['#808080', '#120d0c', '#c3b27a', '#9aa0a4', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const warungHead: HeadShape = { wide: 1.08, long: .93, jaw: 1.0, chinW: 1.0, chinZ: -.2, chinY: .1, cheek: 1.35, bone: .45, brow: -.35, noseW: 1.12, noseZ: -.55, eye: 1.02, tilt: .12, mouth: 1.12, lips: 1.25, smile: 1 }
const bib = new Frame(F.sq.r, -22, 22, 56, 130), hem = new Frame(F.low.r, -58, 58, 46, 100), drape = new Frame(F.x1.r, -58, 58, 116, 156)
const drapeW = (p: V3): W4 => (p.y > 1.45 ? pair(J.Neck, J.Head, smooth(1.45, 1.54, p.y) * .7) : Math.abs(p.x) > .11 && p.y > 1.3 ? [J.Chest, .7, p.x > 0 ? J.ShL : J.ShR, .3] : [J.Chest, 1])
const warung: Recipe = {
  label: 'Ibu warung', note: 'Ingat pesananmu, dan utangmu.', female: true, age: .56, height: [.9, .95], ax: .17, head: 'hijab', outfit: 'gamis',
  paints: [{ skin: '#c78f66', hair: '#1a1412', a: '#8a3f6d', b: '#e2a63a', c: '#39424f', d: '#3d8a63', shoe: '#c9452f', print: 0, cut: 0 }],
  more: { skin: ['#c78f66', '#b37c54', '#d39f77', '#a26d48'], hair: ['#1a1412'], a: ['#8a3f6d', '#2f6f86', '#b5533a', '#4d6a3c', '#5a4a8a'], b: ['#e2a63a', '#e9d9c0', '#3f7f7a', '#d0607a', '#33405c'], c: ['#39424f', '#4a3a34', '#2d2d33'], d: ['#3d8a63', '#c9402f', '#2f62a0', '#d98a2c'], shoe: ['#c9452f', '#2f74a8', '#3a3a3e'], prints: 3, cuts: 2 },
  style: { stride: .92, arms: .95, sway: 1.55, stoop: 2, wide: .014, bounce: .95, toe: 8, crouch: 0 },
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(warungHead), k = 1 + fat * .05; head(m, L, 0); neck(m, .058)
    // hood: from the edge round the face back over the head, then a soft cape over the shoulders
    cap(m, [
      [[0, .5, 8.8], [4.6, 2, 7.2], [7.5, 6.8, 4.8], [8.3, 11.6, 4.4], [7.6, 16.8, 5.2], [4.4, 20, 8.3], [0, 20.4, 9.3]],
      [[0, -.7, 9.4], [5.4, .9, 8], [8.6, 6.4, 5.3], [9.4, 11.8, 4.8], [8.5, 17.8, 5.5], [5, 21.4, 8.7], [0, 21.9, 9.8]],
      [[0, -2.4, 5], [6, -1.4, 3.6], [9.8, 5, .6], [10.6, 12, 0], [9.6, 19.4, 1], [5.6, 24.6, 3.4], [0, 25.9, 4.2]],
      [[0, -2.6, -6], [6, -2, -6.4], [9.8, 5, -6.6], [10.4, 12, -6.6], [9, 19, -6.2], [5, 24, -5], [0, 25.4, -4.6]],
      [[0, 2, -11.6], [4.4, 3, -11.4], [7.6, 7, -11.2], [8, 12, -11.2], [6.6, 17, -10.8], [3.6, 20.4, -10.2], [0, 21.4, -10]]], { pole: true, crease: 50, round: .75, w: p => (p.y < 1.5 ? pair(J.Neck, J.Head, .8) : HEADW), ao: i => [.86, 1, 1, 1, 1][i] })
    trunk(m, ([[1.2, .23, .194, .168, .004], [1.262, .235, .186, .164], [1.335, .228, .164, .152, -.006], [1.398, .202, .134, .13, -.012], [1.442, .142, .116, .112, -.012], [1.486, .1, .102, .096, -.004], [1.525, .088, .094, .092, .004]] as Row[]).map(([y, x, ...r]) => [y, x * k, ...r]), { f: drape, w: drapeW, round: .72, crease: 46, ao: (i, j) => (i === 0 ? .92 : i > 4 ? .8 : 1), mod(p, i, j) { const f = i === 0 ? 1 : i === 1 ? .55 : i === 2 ? .2 : 0; p.y += f * (j === 7 ? -.075 : j === 6 ? -.062 : j === 5 ? -.03 : j === 3 ? .012 : j < 2 ? -.045 : 0); if (i === 0 && j % 2) p.z += .006 } })
    // tunic: bodice, then a wide skirt to the knee
    trunk(m, grow([[.95, .188, .15, .152], [1.01, .178, .148, .132], [1.08, .176, .15, .126, .002], [1.16, .18, .158, .126, .004], [1.23, .182, .16, .128, .002], [1.3, .172, .14, .124, -.004], [1.37, .16, .108, .114, -.012], [1.42, .12, .08, .094, -.018]], fat, .006 + fat * .014), { round: .75, crease: 50, ao: (i, j) => (j === 3 && i > 3 && i < 7 ? .76 : 1) })
    trunk(m, ([[.47, .23, .178, .19], [.6, .224, .172, .192, -.002], [.72, .222, .168, .194, -.004], [.83, .218, .164, .19, -.004], [.91, .206, .158, .176], [.962, .188, .15, .152]] as Row[]).map(([y, x, a, c, z = 0]) => [y, x * k, a * k, c * k, z]), { f: hem, w: skirtW, round: .75, crease: 50, ao: i => [.85, 1, 1, 1, 1, 1][i], mod(p, i, j) { if (i < 3) { const f = [1, .7, .35][i], w = [0, .012, -.008, .01, -.01, .012, -.008, .006][j]; p.z += w * f * Math.sign(p.z || 1); p.x += w * f * Math.sign(p.x) * .8 } } })
    // at work: apron with bib, waistband and a deep pocket, tied at the back. On the street she leaves it at the stall
    if (q.cut === 0) {
      trunk(m, ([[.58, .232, .184, 0], [.72, .23, .182, 0, -.004], [.83, .226, .178, 0, -.004], [.93, .208, .17, 0], [.995, .186, .16, 0], [1.02, .184, .16, 0], [1.09, .184, .162, 0, .002], [1.17, .188, .17, 0, .004], [1.225, .186, .17, 0, .002]] as Row[]).map(([y, x, a, c, z = 0]) => [y, x * k + .006, a * k + .008 + fat * .006, c, z]), { f: bib, from: 4, to: 7, up: [58, 72, 83, 93, 99.5, 102, 109, 117, 122.5], w: p => (p.y < .985 ? skirtW(p) : trunkW(p)), round: .7, crease: 46, mod(p, i, j) { if (i > 5 && j === 4) p.x *= .8 } })
      trunk(m, [[.985, .192 * k, .16 * k, .15 * k], [1.03, .19 * k, .162 * k, .146 * k]], { f: new Frame(F.sq.r, -400, 400, 101, 104), from: 0, to: 4, up: [102, 103] })
      for (const s of [1, -1]) { brick(m, v3(s * .038, 1.012, -.158 * k), v3(.032, .018, .01), [J.Spine, 1], { rot: new THREE.Euler(0, 0, s * .35), uv: swatch(2) }); brick(m, v3(s * .024, .93, -.178 * k), v3(.012, .07, .004), [J.Hips, 1], { rot: new THREE.Euler(.1, 0, s * .16), uv: swatch(2) }) }
    }
    // the cloth on her shoulder goes everywhere she goes
    if (q.cut === 0) { const P = [[1.15, .206, .012], [1.26, .2, .01], [1.35, .178, .006], [1.425, .125, 0], [1.452, .04, -.002], [1.43, -.06, 0], [1.35, -.142, .006], [1.24, -.178, .01], [1.15, -.186, .012]]; m.loft(P.map(([y, z, o]) => [-.166, -.13, -.092].map((x, j) => v3(x + o * (j - 1), y + (j === 0 ? -.03 : j === 1 ? -.008 : .012) * smooth(1.3, 1.45, y), z + (j === 1 ? .008 * Math.sign(z) : 0)))), { uv: (i, j) => F.x2.at(j * 5, i * 8), w: p => pair(J.Chest, J.ShR, p.y > 1.38 ? .28 : .15), open: true, crease: 40, round: .5 }) }
    const sleeve = thick([[1.418, .02, .03, .03, -.07], [1.402, .05, .056, .062, -.036], [1.364, .068, .072, .078, -.016], [1.3, .071, .076, .078, -.004], [1.2, .067, .07, .072, .002], [1.13, .065, .062, .076, .002], [1.09, .067, .068, .07, .003], [1.06, .065, .067, .067, .003], [1.03, .07, .072, .07, .004], [1.037, .046, .048, .046]], k), fore = thick([[1.08, .051, .055, .053], [1.01, .053, .058, .052, .002], [.95, .046, .05, .046, .001], [.9, .034, .038, .036], [.865, .03, .035, .034]], k)
    const wide = thick([[.62, .088, .095, .094], [.5, .086, .09, .088], [.36, .085, .086, .088], [.2, .086, .088, .09], [.075, .09, .096, .094], [.083, .055, .06, .06]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 9 ? .3 : 1) }); arm(m, s, ax, fore); hand(m, s, ax, 1.12); if (s < 0) for (const y of [.885, .897]) m.loft([.0035, -.0035].map(d => octo(8, s * ax, y + d, -.022, .039, .042, .042)), { uv: swatch(3), w: armW(s, ax), round: .3 }); leg(m, s, wide, { ao: i => (i === 5 ? .3 : 1) }); shoe(m, s, FOOT.map(([z, x, h]) => [z * .94, x * .95, h]), .02, { lip: .007 }) }
  },
  paint(b, q) {
    const c = q.a, H = (t: number) => tone(q.b, t), leaf = tone(q.d, .25), petal = blend('#f4c9a0', c, .12); paintFace(b, shapeHead(warungHead), { skin: q.skin, hair: q.hair, brow: '#2a1812', browW: .72, browY: .2, browIn: -.15, open: 1, lash: .44, liner: .7, lip: '#b0413c', age: .32, smile: .85, blush: .2, frame: 'hood', mole: true, bags: .35, soft: .68 }); paintSkin(b, q.skin, { neck: H(-.4) })
    /** Hand-cut flowers and leaves, one of our own prints. */
    const bloom = (x: number, y: number, k: number) => { if (q.print === 0) { for (let i = 0; i < 5; i++) { const a = i * 1.257 + x; b.oval(x + Math.cos(a) * k, y + Math.sin(a) * k, k * .72, k * .5, petal, .95, a) } b.oval(x, y, k * .5, k * .5, q.b); b.mark([x + k * 1.4, y - k, x + k * 2.6, y - k * 1.9], k * .8, leaf, .9, .4, .4) } else if (q.print === 1) { b.poly([x, y + k * 1.7, x + k, y, x, y - k * 1.7, x - k, y], petal, .9); b.oval(x, y, k * .4, k * .6, c) } else { b.mark([x - k * 1.6, y - k, x, y + k * .5, x + k * 1.6, y - k], k * .6, petal, .85); b.oval(x, y + k * 1.3, k * .35, k * .35, q.b) } }
    const field = (x0: number, y0: number, x1: number, y1: number) => { let i = 0; for (let y = y0; y < y1; y += 8.5, i++) for (let x = x0 + (i % 2) * 5; x < x1; x += 10) bloom(x + b.r.range(-1.2, 1.2), y + b.r.range(-1.2, 1.2), b.r.range(1.2, 1.7)) }
    paintTop(b, c, { waist: 103, under: () => field(-58, 78, 58, 152) }); paintArm(b, c, { hem: 103.5, skin: q.skin, strong: 1, under: () => field(-17, 100, 17, 148), over: () => { for (const [y, k] of [[110, .9], [106.8, 1]]) b.fold([-14, y, -4, y - 1, 5, y + .4, 14, y - .6], 1.1, k) } })
    b.on(hem, c, () => { field(-58, 47, 58, 98); const T = (t: number) => tone(c, t); b.dabs(26, -58, 46, 58, 98, [T(.2), T(-.25)], 20, 4, .18, 1.55); b.fade(-58, 100, 58, 86, T(-.4), .4, 0); for (const x of [-54, -46, -39, -30, -23, 23, 30, 39, 46, 54, -14, 14, 2]) b.fold([x * .92, 94, x * 1.01, 72, x * 1.03 + b.r.range(-1, 1), 47], 2, b.r.range(.5, .9)); for (const x of [-50, -34, 34, 50]) b.haze([x, 80, x, 48], 3, T(.45), .5); b.box(-58, 46, 58, 49, T(-.3), .7); b.box(-58, 49, 58, 50.4, q.b, .85) })
    // scarf: soft folds falling from under the chin
    b.on(F.hair, q.b, () => { b.dabs(20, 0, 0, 12, 5, [H(.25), H(-.2)], 2.4, .8, .22, 1.2); b.fade(0, 0, 12, .9, H(-.35), .7, 0); b.seam([0, .95, 12, .95], H(-.55), .1, .6); b.seam([0, 1.05, 12, 1.05], H(.45), .1, .6); for (const [x, k] of [[.7, .8], [1.7, .9], [2.6, .7], [3.7, .5], [8.3, .5], [9.4, .7], [10.3, .9], [11.3, .8]]) b.fold([x, 1, lerp(x, 6, .12), 2.4, lerp(x, 6, .3), 4.2], .2, k); b.fade(0, 1.6, 12, 3, H(.4), 0, .25) })
    b.on(drape, q.b, () => { b.dabs(20, -58, 116, 58, 154, [H(.25), H(-.22)], 14, 5, .2, 1.3); b.fade(-58, 156, 58, 144, H(-.6), .75, 0); b.fade(-58, 134, 58, 146, H(.45), 0, .35); for (const s of [1, -1]) { for (const p of [[2, 146, 5, 134, 3, 121], [5, 147, 14, 136, 17, 122], [9, 148, 24, 139, 31, 126], [58, 148, 56, 134, 57, 118], [44, 146, 42, 134, 44, 121]]) b.fold(p.map((v, i) => (i % 2 ? v : v * s)), 2, .85); b.soft(s * 12, 133, 5, 5, H(.5), .5) } b.fold([-7, 141, 0, 138, 7, 141], 1.4, .8); b.box(-58, 116, 58, 119.4, H(-.22), .7); b.seam([-58, 119.6, 58, 119.6], H(.4), .5, .7); b.oval(0, 142, 1, 1.1, '#f2ead6') })
    const A = q.d, P = (t: number) => tone(A, t); b.on(bib, A, () => { b.dabs(22, -22, 56, 22, 130, [P(.2), P(-.22)], 14, 4, .2, 1.5); for (let x = -21; x < 22; x += 5.2) b.box(x, 56, x + 1.5, 130, P(.42), .55); b.fade(-22, 130, 22, 114, P(-.6), .55, 0); b.soft(0, 88, 14, 9, P(.4), .35); b.box(-13, 66, 13, 84, P(-.1)); for (let y = 68; y < 84; y += 5.2) b.box(-13, y, 13, y + 1.5, P(.42), .55); b.fade(-13, 84, 13, 79, P(-.7), .6, 0); b.stitch([-13, 84, -13, 66, 13, 66, 13, 84], .6, '#f2ead6'); b.stitch([0, 84, 0, 66], .5); b.box(-13, 83, 13, 85, '#f2ead6', .9); b.box(-22, 100.5, 22, 104.5, P(-.25)); b.fold([-18, 96, -8, 93, 2, 95], 1.6, .7); b.fold([18, 95, 9, 91, 0, 92.6], 1.4, .6); b.fold([-19, 76, -16, 62], 1.6, .7); b.fold([18, 78, 16.4, 62], 1.6, .7); for (const [x, y, r] of [[-7, 90, 2.2], [9, 108, 1.4], [5, 73, 1.8], [-15, 70, 1.2]]) b.soft(x, y, r * 1.6, r, '#5a3418', .55); b.stitch([-21, 58.4, 21, 58.4], .6, '#f2ead6') })
    paintTrousers(b, q.c, { wear: .15, dust: .2 }); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.45), 2, { thong: true, dust: .25 }); b.on(F.x2, '#efe6d2', () => { for (let x = 0; x < 10; x += 2.6) b.box(x, 0, x + .9, 70, '#c9402f', .8); for (let y = 0; y < 70; y += 6) b.box(0, y, 10, y + 2, '#c9402f', .5); b.fade(0, 0, 10, 14, '#6a4a34', .4, 0); b.fade(0, 70, 10, 52, '#6a4a34', .4, 0); b.fold([3, 4, 3.6, 30, 3, 62], 1.2, .6); b.fold([7, 8, 6.6, 34, 7.2, 60], 1, .5) })
    swatches(b, ['#808080', '#120d0c', P(-.05), '#e0b04a', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const wisataHead: HeadShape = { wide: .99, long: .95, jaw: .86, chinW: .82, chinZ: -.05, cheek: .75, bone: .2, brow: -.7, noseW: .88, noseZ: -.95, noseY: .4, eye: 1.24, tilt: .2, mouth: .92, lips: 1.2, smile: .3 }
/** Down jacket: every row of stitches pulls the cloth in, every chamber swells out again. */
const puff = (rows: Row[], out: number): Row[] => rows.flatMap((r, i) => { if (i === rows.length - 1) return [r]; const n = rows[i + 1], m = r.map((v, e) => (v + (n[e] ?? 0)) / 2); return [r, [m[0] - .004, m[1] + out, m[2] + out, m[3] + out, ...m.slice(4)]] })
const [gx0, gy0, gx1, gy1] = F.x1.r, roll = new Frame([gx0, gy0, gx0 + 62, gy1], 0, 100, 0, 50), gadget = new Frame([gx0 + 66, gy0, gx1, gy1], 0, 40, 0, 26)
const wisata: Recipe = {
  label: 'Turis healing', note: 'Pulang dua hari lagi, lelahnya ikut pulang.', female: true, age: .22, height: [.92, .98], ax: .163, head: 'long', outfit: 'jacket',
  paints: [{ skin: '#dcab84', hair: '#3a2219', a: '#f0b3a6', b: '#f4ead4', c: '#8fa7b8', d: '#5d8f86', shoe: '#f6f3ea', print: 0, cut: 0 }],
  more: { skin: ['#dcab84', '#c9956c', '#e5bb97', '#b27e57'], hair: ['#3a2219', '#17110f', '#5b3520', '#7a4a2a'], a: ['#f0b3a6', '#a9c4a0', '#b7a6d8', '#f1d58a', '#8fbcd6', '#e9e2d2'], b: ['#f4ead4', '#d9cdb8', '#c9d6c4'], c: ['#8fa7b8', '#2e3138', '#d8cbb0', '#5a6f86'], d: ['#5d8f86', '#c8664a', '#6d5a9a'], shoe: ['#f6f3ea', '#e9dcc8', '#dfe6ea'], prints: 3, cuts: 2 },
  style: { stride: .96, arms: .9, sway: 1.35, stoop: 2, wide: -.012, bounce: 1.15, toe: 4, crouch: 0 },
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(wisataHead), k = 1 + fat * .05; head(m, L, q.cut === 0 ? 0 : .5); neck(m, .049)
    // hair to the shoulders: a curtain behind, two locks in front
    const nape = (p: V3): W4 => (p.y > CHIN_Y + .03 ? HEADW : pair(J.Head, J.Chest, .55 * smooth(CHIN_Y + .03, CHIN_Y - .1, p.y))); if (q.cut === 0) {
      cap(m, [
        [[0, -9.5, -9.4], [5.4, -10, -8.6], [8.6, -9.4, -4.4], [8.5, -8, .6], [8, -7.4, 3.4], [7.2, -6.4, 4.8], [6.6, -5.8, 5]],
        [[0, -3, -11.2], [6.2, -3, -10.2], [9.9, -2.4, -5.4], [10, -1.6, 0], [9.2, -1, 3.6], [8.2, 0, 5.6], [7.4, .4, 5.6]],
        [[0, 6, -12.2], [6.4, 6, -10.8], [9.8, 6.4, -5.8], [9.9, 7.4, 0], [9.4, 8, 3.6], [8.6, 8.4, 5.6], [7.7, 8.6, 5.4]],
        [[0, 14, -12], [6.2, 14, -10.4], [9.4, 14.4, -5.4], [9.5, 15, 0], [8.8, 15.4, 3.8], [7.4, 16, 6.8], [6.4, 16.2, 7]],
        [[0, 20, -10], [5.4, 20, -8.8], [8.4, 20, -4.4], [8.6, 20, 0], [7.6, 20, 4], [5, 20.4, 7.8], [3.2, 20.6, 8.6]]], { open: true, crease: 46, round: .65, w: nape, ao: i => [.85, 1, 1, .9, .7][i] })
      const f = new Frame(F.x2.r, 0, 12, 0, 40); cap(m, [hoop(14.6, 13.4, 15.6, 14.6, .4, 1.2), hoop(15.6, 13.2, 15.4, 14.4, .4, 1.2), hoop(19.2, 9.6, 11, 11.4, .2, .4), hoop(20.2, 9.4, 10.8, 11.2, .2, .4), hoop(26, 8.4, 9.6, 10, 0), hoop(27, 7.2, 8.2, 8.6, 0)], { f, pole: true, crease: 34, round: .5, ao: i => [.7, 1, .92, 1, 1, 1][i] })
    } else {
      cap(m, [
        [[0, 3.6, -7.4], [5.6, 4.4, -5.8], [7.9, 10.6, -2.6], [8.2, 15.4, 1.2], [6.6, 19.8, 4.6], [3.8, 20.8, 7.8], [0, 20.4, 9]], [[0, 3.6, -9], [6.2, 4.4, -7.4], [8.8, 10.2, -3.8], [8.8, 15, .8], [7.2, 20.8, 4.8], [4.2, 22.6, 8.2], [0, 21.6, 9.8]],
        [[0, 10, -11.6], [6.2, 10.6, -9.4], [9.2, 14.6, -5], [8.9, 19, -1.4], [7.2, 23.4, 1.6], [4, 25.4, 4.6], [0, 25, 5.4]], [[0, 18, -11.4], [4.6, 18.4, -9.8], [7.2, 20, -6], [6.8, 22.8, -3.2], [4.8, 25.2, -1], [2.4, 26.4, .6], [0, 26.4, .8]]], { pole: true, crease: 36, round: .5 })
      cap(m, [hoop(23, 2, 2, 2, -8.6), hoop(25, 5, 4.6, 5, -8.8), hoop(28.4, 5.4, 5, 5.2, -9), hoop(31, 3, 2.8, 3, -9)], { pole: true, crease: 40, round: .5 })
    }
    const coat = puff([[.872, .174, .13, .14], [.97, .183, .141, .146], [1.072, .188, .15, .147], [1.175, .192, .152, .149, -.001], [1.28, .189, .141, .148, -.006], [1.37, .166, .112, .128, -.014], [1.432, .118, .084, .1, -.018]], .013)
    trunk(m, grow([[.866, .15, .11, .12], ...coat], fat, .004 + fat * .008), { round: .8, crease: 40, up: [87.2, ...coat.map(r => r[0] * 100 + (r[0] > 1.37 ? 3 : 0))], ao: (i, j) => (i === 0 ? .45 : (i % 2 ? .84 : 1.03) * (j === 3 && i > 4 && i < 11 ? .8 : 1)) })
    // stand-up collar, soft like a pillow
    m.loft([[1.436, .094, .076, .086], [1.462, .112, .094, .104], [1.5, .11, .096, .1], [1.516, .094, .084, .086], [1.49, .074, .07, .068]].map(([y, x, a, c], i) => octo(10, 0, y, -.012, x * k, a, c, .74).map((p, j) => { if (j === 5 && i > 1) p.y -= .03; return p })), { uv: (i, j) => roll.at(j * 10, i * 12.5), w: () => pair(J.Chest, J.Neck, .5), round: .7, crease: 45, ao: i => [.8, 1, 1, .95, .5][i] })
    seat(m, [[.905, .166, .108, .136], [.935, .164, .112, .134], [.972, .152, .11, .12]], fat)
    const sleeve = thick(puff([[1.4, .05, .056, .064, -.032], [1.33, .07, .076, .08, -.008], [1.23, .07, .073, .078, .002], [1.115, .067, .068, .073, .003], [.995, .06, .066, .062, .003], [.89, .046, .049, .047]], .0125), k), jeans = thick([[.9, .074, .1, .112, .002], [.82, .09, .114, .124, .002], [.75, .09, .108, .116], [.65, .084, .098, .1], [.54, .078, .088, .082], [.47, .077, .082, .078], [.35, .08, .078, .084], [.2, .084, .084, .088], [.105, .088, .092, .092], [.112, .055, .06, .06]], k)
    for (const s of [1, -1]) {
      arm(m, s, ax, [[1.424, .02, .03, .03, -.07], ...sleeve, [.862, .042, .044, .042], [.868, .028, .03, .028]], { round: .8, crease: 40, ao: i => (i === 13 ? .3 : i === 0 || i % 2 ? .86 : 1.03) }); hand(m, s, ax, 1.02); leg(m, s, jeans, { ao: i => (i === 9 ? .3 : 1) })
      shoe(m, s, [[-.092, .032, .088, 0, .008], [-.064, .046, .112], [0, .047, .118], [.066, .05, .098], [.132, .054, .074], [.182, .047, .062, 0, .004], [.206, .026, .046, 0, .012]].map(([z, x, h, d = 0, l = 0]) => [z * .95, x * .95, h, d, l]), .036, { lip: .006 })
    }
    // cotton bag on the left shoulder, phone in the right hand
    const w: W4 = [J.Hips, .55, J.Spine, .45], bx = .232 * k, sack = (y: number, a: number, c: number) => [v3(bx - a, y, -c), v3(bx + a * .8, y, -c * .9), v3(bx + a, y, 0), v3(bx + a * .8, y, c * .9), v3(bx - a, y, c)]; const tote = new Frame(F.sq.r, 0, 30, 0, 36)
    m.loft([sack(.7, .02, .15), sack(.72, .036, .165), sack(.88, .034, .165), sack(1.01, .018, .158), sack(1.0, .008, .148)].map(r => r.map(p => p.add(v3(0, 0, -.03)))), { uv: (i, j) => tote.at([30, 27, 15, 3, 0][j] ?? 30, [0, 3, 20, 34, 36][i]), w: () => w, round: .4, crease: 34, a: tote.at(15, 1), ao: i => [.7, .9, 1, 1, .5][i] })
    for (const z of [.055, -.1]) m.loft([[1.0, bx], [1.16, .222 * k], [1.32, .19 * k], [1.425, .13 * k], [1.456, .112 * k]].map(([y, x], i) => { const zz = lerp(z, -.02 + Math.sign(z) * .012, smooth(0, 4, i)) + Math.sign(z) * [0, .05, .066, .04, 0][i]; return [v3(x, y, zz - .013), v3(x + .006, y + .004, zz), v3(x, y, zz + .013)] }), { uv: (i, j) => tote.at(1 + j * .8, 4 + i * 5), w: p => (p.y > 1.3 ? [J.Chest, 1] : p.y > 1.1 ? pair(J.Spine, J.Chest, .5) : w), open: true, round: .4 })
    brick(m, v3(-ax + .03, .775, .034), v3(.0055, .078, .037), [J.HaR, 1], { rot: new THREE.Euler(1.98, 1.09, .9), uv: (f, x, y) => gadget.at(f === 3 ? 1 + x * 18 : f === 2 ? 21 + x * 18 : 20, f === 2 || f === 3 ? 1 + y * 24 : 25) })
  },
  paint(b, q) {
    const c = q.a, T = (t: number) => tone(c, t); paintFace(b, shapeHead(wisataHead), { skin: q.skin, hair: q.hair, brow: tone(q.hair, -.15), browW: .62, browY: .25, open: 1.05, iris: '#54301b', lash: .46, liner: 1, lip: '#c9574f', blush: .3, smile: .4, soft: .5, frame: q.cut === 0 ? 'hood' : undefined }); paintSkin(b, q.skin, { nail: '#d9665c', neck: T(-.5) }); paintHair(b, q.hair, .3, 60)
    // chambers: lit on top, dark in the seam, small puckers along the thread
    const rows = [87.2, 97, 107.2, 117.5, 128, 140], baffle = (x0: number, x1: number, ys: number[], g: number) => { ys.forEach((y, i) => { const h = (ys[i + 1] ?? y + g) - y; b.fade(x0, y + h, x1, y + h * .5, T(.55), .2, .5); b.fade(x0, y + h * .5, x1, y + .3, T(-.3), 0, .55); b.seam([x0, y, x1, y], T(-.42), .7, .75); b.seam([x0, y + .8, x1, y + .8], T(.55), .5, .6); for (let x = x0 + 1; x < x1; x += b.r.range(4, 9)) { b.haze([x, y + .2, x + b.r.range(-.8, .8), y + b.r.range(2.4, 4.6)], 1.8, T(-.32), .26); b.haze([x + 2.6, y - .3, x + 2.6 + b.r.range(-.8, .8), y - b.r.range(1.8, 3.6)], 1.6, T(-.32), .2) } }) }
    b.on(F.torso, c, () => { baffle(-58, 58, rows, 9); b.fade(-58, 154, 58, 140, T(.5), .4, 0); for (const s of [1, -1]) { b.soft(s * 30, 118, 7, 26, T(-.65), .55); b.mark([s * 22, 104, s * 17, 94], 1.7, T(-.7), .9, .06, .06); b.mark([s * 23, 104.6, s * 18, 94.6], .6, T(.6), .6) } b.box(-1.7, 76, 1.7, 154, T(-.2)); b.seam([0, 76, 0, 154], '#f6f0e0', 1.1, 1, .8); b.seam([1.9, 76, 1.9, 154], T(-.6), .4, .7); b.seam([-1.9, 76, -1.9, 154], T(-.6), .4, .7); b.poly([-1, 141, 1, 141, .8, 136, -.8, 136], q.d); b.box(-58, 88, 58, 90, T(-.4)); b.box(9, 128, 15.5, 131.6, q.d); b.mark([10, 129.2, 11.8, 130.8, 14.6, 129], .5, '#f6f0e0', .9) })
    b.on(F.arm, c, () => { baffle(-17, 17, [89, 99.5, 111.5, 123, 133, 140], 8); for (const s of [1, -1]) b.fade(s * 17, 0, s * 11, 148, T(-.6), .55, 0, true); b.box(-17, 82, 17, 88.4, T(-.3)); for (let x = -16; x < 17; x += 1.6) b.seam([x, 82, x, 88], T(-.6), .4, .5) })
    b.on(roll, c, () => { b.fade(0, 0, 100, 25, T(-.35), .5, 0); b.fade(0, 40, 100, 20, T(.5), .5, 0); b.seam([0, 12.5, 100, 12.5], T(-.45), 1.6, .7); for (let x = 4; x < 100; x += 11) b.haze([x, 13, x + 1, 24], 2.4, T(-.4), .5); b.box(47, 0, 53, 50, T(-.2)); b.seam([50, 0, 50, 40], '#f6f0e0', 2, 1, 1.4) })
    b.on(gadget, '#20222a', () => { b.box(2, 2, 18, 24, '#dfeff4'); b.box(2, 13, 18, 24, '#79b8d6'); b.poly([2, 13, 7, 20, 11, 15, 14, 18, 18, 13], '#4d8a63'); b.oval(14, 21, 1.4, 1.2, '#ffe08a'); b.box(4, 8, 16, 9.4, '#93a5ad'); b.box(4, 5, 12, 6.2, '#c0594a'); b.box(20, 0, 40, 26, q.d); b.oval(24.4, 21.6, 1.7, 1.5, '#101216'); b.oval(24.4, 17.4, 1.7, 1.5, '#101216'); b.oval(31, 9, 4.4, 4, '#f6f0e0'); b.oval(29.6, 10, .8, .8, '#20222a'); b.oval(32.4, 10, .8, .8, '#20222a'); b.mark([28.6, 7.6, 31, 6.4, 33.4, 7.6], .7, '#20222a') })
    paintTrousers(b, q.c, { denim: true, wear: .55 }); b.on(pelvis, q.c, () => { b.dabs(14, -58, 72, 58, 100, [tone(q.c, .2), tone(q.c, -.2)], 8, 3, .2, 1.4); b.fade(-58, 96, 58, 84, tone(q.c, -.7), .8, 0); b.fade(-58, 72, 58, 80, tone(q.c, -.4), .5, 0); b.stitch([0, 92, .4, 84, 0, 76], .6) })
    paintShoe(b, q.shoe, '#fbf8f0', { hs: 3.6, laces: '#e4ddcc', band: q.d, toe: tone(q.shoe, -.08) })
    b.on(F.sq, q.b, () => { const B = (t: number) => tone(q.b, t); b.dabs(16, 0, 0, 30, 36, [B(.3), B(-.12)], 10, 3, .25, 1.5); b.fade(0, 0, 30, 8, B(-.4), .5, 0); b.fade(0, 36, 30, 29, B(-.3), .4, 0); b.stitch([0, 32, 30, 32], .4, q.d); const x = 15; b.oval(x, 22, 4.6, 4.6, blend('#f0a35a', q.b, .1)); b.poly([x - 9, 16, x - 3.4, 23, x - .6, 19.6, x + 3, 24.4, x + 9.4, 16], q.d); b.poly([x - 3.4, 23, x - 1.8, 21.2, x - 3.6, 20.6, x - 4.8, 21.3], q.b); b.text('butuh libur', x, 13, 3.6, tone(q.d, -.3)); b.text('dari liburan', x, 9.2, 3.6, tone(q.d, -.3)); b.fold([3, 30, 5, 22, 4, 12], .8, .7); b.fold([27, 29, 25.6, 20, 26.6, 10], .8, .7) })
    b.on(F.x2, q.b, () => { const B = (t: number) => tone(q.b, t); b.dabs(16, 0, 0, 10, 70, [B(.25), B(-.16)], 12, 1.6, .25, .1); for (let y = 6; y < 22; y += 4.4) b.seam([0, y, 10, y], B(-.35), .5, .6); b.box(0, 27, 10, 36, q.d, .95); b.fade(0, 37, 10, 30, B(-.6), .5, 0); b.fade(0, 58, 10, 40, B(.4), .4, 0) })
    swatches(b, ['#808080', '#120d0c', q.d, '#e0b04a', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const ojolHead: HeadShape = { wide: 1.06, long: .97, jaw: 1.02, chinW: 1.05, chinZ: .15, cheek: .35, bone: .55, brow: .3, noseW: 1.2, noseZ: .05, eye: .95, tilt: .05, mouth: 1.06, lips: 1.1 }
/**
 * SIPUT, the ride company of Steenberg ("pelan asal sampai"): a snail shell with a road for a spiral. Plum, cream and lagoon blue.
 */
function siput(b: Brush, x: number, y: number, k: number, ink: string, road: string, glow: string) {
  const p = (q: number[]) => q.map((v, i) => (i % 2 ? y : x) + v * k); b.poly(p([-5.6, -3, 5, -3, 7, -1.6, 7.4, .8, 6.4, 2.8, 6.8, 4.6, 6, 4.8, 5.2, 3, 4.4, 1, 3.4, -1.2, -5.6, -1.6]), ink); b.oval(x - .6 * k, y + .9 * k, 4.3 * k, 4.2 * k, glow)
  const q: number[] = []; for (let i = 0; i <= 15; i++) { const a = i * .62 + 5.4, r = lerp(3.5, .5, i / 15); q.push(-.6 + Math.cos(a) * r, .9 + Math.sin(a) * r) } b.mark(p(q), 1.05 * k, ink, 1, 0, .1); b.seam(p(q), road, .28 * k, 1, .5 * k); for (const [u, l] of [[1.8, 3.4], [.4, 4.6], [-1, 3.2]]) b.mark(p([-6 - l, u, -5.6, u]), .6 * k, ink, 1, .4, .05)
}
const ojol: Recipe = {
  label: 'Abang Siput', note: 'Pelan asal sampai. Biasanya hujan duluan.', female: false, age: .46, height: [.95, 1.0], ax: .19, head: 'short', outfit: 'jacket',
  paints: [{ skin: '#b07850', hair: '#1a1512', a: '#7c2558', b: '#f3e7cb', c: '#30343d', d: '#37b3b4', shoe: '#3b3d45', print: 0, cut: 0 }],
  // the uniform stays the same for everybody: only the rider, trousers and shoes change
  more: { skin: ['#b07850', '#9e6942', '#bf885d', '#8d5c3b'], hair: ['#1a1512', '#4d4743'], a: ['#7c2558'], b: ['#f3e7cb'], c: ['#30343d', '#4a5a70', '#5d5444', '#23242a'], d: ['#37b3b4'], shoe: ['#3b3d45', '#7a4b30', '#c9c4b6'], prints: 1, cuts: 2 },
  style: { stride: 1, arms: 1, sway: 1.15, stoop: 5, wide: .02, bounce: 1, toe: 12, crouch: .003 },
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(ojolHead), k = 1 + fat * .05, lid = new Frame(F.hair.r, 0, 12, 0, 5); head(m, L, 0); neck(m, .062)
    // open helmet: dark lining, round shell, visor pushed up, strap under the chin
    cap(m, [
      [[0, 4.6, -9], [6.4, 4.8, -7.6], [8.2, 4.4, -2.4], [8.5, 5.2, 3], [8.6, 11.6, 4.8], [7.2, 17.4, 7], [0, 19.4, 10.6]].map(p => p as P3),
      [[0, 3.6, -11.6], [7.6, 3.8, -9.8], [10.4, 3.4, -3], [10.6, 4.2, 4], [10.3, 11.4, 6.2], [8.4, 18.6, 8.8], [0, 20.6, 12.4]],
      [[0, 7.6, -13.4], [8.6, 8, -10.8], [12, 9, -3.6], [12.2, 12, 1.6], [11, 18.8, 4.4], [7.4, 24, 8.2], [0, 24.8, 10.8]],
      [[0, 16.6, -13.4], [7.8, 17, -10.8], [11.4, 18, -4.4], [11, 21.4, -.4], [9.2, 25.4, 2.2], [5.4, 28, 4.8], [0, 28.6, 5.8]],
      [[0, 24, -9.8], [4.8, 24.4, -8.2], [7.4, 25.6, -4.4], [7, 27.6, -2], [5.4, 29.4, -.4], [2.8, 30.4, .8], [0, 30.6, 1.2]]], { f: lid, pole: true, crease: 46, round: .8, ao: i => [.45, .9, 1, 1, 1][i] })
    if (q.cut === 0) { const P: P3[][] = [[[11.7, 19.4, 5], [8.6, 21.6, 11], [0, 23, 14.6]], [[11.4, 24.4, 3.4], [8.2, 27.4, 9], [0, 29, 12]], [[10, 27.6, .6], [6.8, 30.6, 5.4], [0, 32, 7.8]]]; m.loft(P.map(r => [...r.map(p => hp3(p, 1)), ...r.slice(0, 2).reverse().map(p => hp3(p, -1))]), { uv: (i, j) => F.x2.at(j * 2.5, i * 10), w: () => HEADW, open: true, round: .8, crease: 60 }); for (const s of [1, -1]) brick(m, hp3([12, 20.4, .6], s), v3(.005, .014, .014), HEADW, { uv: swatch(2) }) }
    m.loft([[8.8, 5, .5], [7.6, 1.6, 2.6], [4, -1, 6.2], [0, -1.6, 7.6], [-4, -1, 6.2], [-7.6, 1.6, 2.6], [-8.8, 5, .5]].map(([x, y, z]) => [hp3([x, y, z - .9]), hp3([x, y, z + .9])]), { uv: swatch(1), w: () => HEADW, open: true, round: .5 })
    trunk(m, grow([[.845, .16, .12, .13], [.84, .188, .14, .152], [.885, .186, .139, .15], [.93, .175, .135, .142], [1.03, .184, .15, .134], [1.12, .188, .15, .132, .002], [1.21, .194, .146, .14], [1.3, .198, .136, .146, -.006], [1.375, .186, .112, .134, -.012], [1.422, .148, .086, .11, -.018], [1.46, .094, .066, .086, -.02]], fat, .008 + fat * .014), { round: .62, crease: 44, up: [84, 84.4, 88.5, 93, 103, 112, 121, 130, 137.6, 143.4, 149], ao: (i, j) => (i === 0 ? .4 : j === 3 && i > 5 && i < 9 ? .74 : 1) })
    m.loft([[1.442, .088, .072, .084], [1.5, .078, .074, .074], [1.506, .068, .064, .064], [1.46, .066, .06, .062]].map(([y, x, a, c], i) => octo(10, 0, y, -.014, x * k, a, c, .74).map((p, j) => { if (j === 5 && (i === 1 || i === 2)) p.y -= .026; return p })), { uv: (i, j) => F.x1.at(j * 10, i * 16), w: () => pair(J.Chest, J.Neck, .5), round: .55, crease: 40, ao: i => [.8, 1, .9, .5][i] })
    seat(m, [[.905, .17, .114, .134], [.935, .172, .122, .134], [.972, .16, .12, .124]], fat)
    const sleeve = thick([[1.43, .02, .03, .03, -.075], [1.414, .054, .062, .066, -.036], [1.378, .076, .08, .084, -.014], [1.32, .08, .086, .086, -.002], [1.24, .073, .08, .078, .003], [1.165, .066, .068, .072, .002], [1.12, .064, .057, .078, .002], [1.075, .066, .068, .067, .002], [.99, .062, .065, .061, .002], [.915, .051, .053, .051], [.89, .053, .056, .053], [.852, .049, .052, .049], [.858, .033, .036, .034]], k), pants = thick([[.9, .076, .1, .112, .002], [.82, .096, .114, .124, .002], [.75, .096, .11, .116], [.66, .09, .1, .1, .001], [.545, .078, .09, .08], [.49, .076, .082, .076], [.43, .073, .074, .078], [.32, .071, .068, .08], [.18, .067, .068, .074], [.1, .068, .074, .07], [.052, .074, .09, .074, 0, .004], [.06, .05, .056, .05]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 12 ? .3 : 1) }); hand(m, s, ax, 1.12); leg(m, s, pants, { ao: i => (i === 11 ? .3 : 1) }); shoe(m, s, [[-.088, .03, .078], [-.06, .043, .1], [0, .044, .106], [.066, .049, .088], [.134, .052, .064], [.184, .045, .052, 0, .003], [.206, .024, .038, 0, .01]], .028, { lip: .005 }) }
    // phone holder on the forearm, small bag across the chest is painted; the bag itself sits on the hip
    brick(m, v3(-ax - .058, .985, -.018), v3(.008, .062, .034), [J.ElR, 1], { uv: (f, x, y) => F.x2.at(f === 3 ? 1 + x * 8 : 0, f === 3 ? 34 + y * 30 : 32) })
  },
  paint(b, q) {
    const c = q.a, T = (t: number) => tone(c, t), ink = tone(c, -.45); paintFace(b, shapeHead(ojolHead), { skin: q.skin, hair: q.hair, brow: '#1b1411', browW: 1.08, open: .74, lip: blend(q.skin, '#84392f', .5), age: .42, stubble: .24, smile: .5, tache: 'thin', goatee: .55, bags: .85, lash: .36, frame: 'hood' }); paintSkin(b, q.skin, { neck: '#20131c' })
    paintTop(b, c, {
      waist: 101, k: .95, under: () => {
        // cream yoke with a slanted edge, a thin lagoon line, reflective tape round the body
        b.poly([-58, 154, -58, 128, -30, 122, -14, 130, 0, 127, 14, 130, 30, 122, 58, 128, 58, 154], q.b); b.seam([-58, 126.4, -30, 120.4, -14, 128.4, 0, 125.4, 14, 128.4, 30, 120.4, 58, 126.4], q.d, 2, 1); b.box(-58, 96, 58, 100.4, '#dfe3dc'); b.box(-58, 95, 58, 96, ink); b.box(-58, 100.4, 58, 101.4, ink)
      }, over: () => {
        b.seam([0, 76, 0, 154], ink, 2.2, .9); b.seam([0, 76, 0, 154], '#cfd4cf', .8, 1, .8); siput(b, 13.6, 133.6, .56, c, q.b, q.d); b.box(-18, 132, -8, 136, ink); b.text('BUDI', -13, 134, 3, q.b)
        for (const x of [58, -58]) { siput(b, x + .8, 117, 1.55, q.b, c, q.d); b.text('SIPUT', x, 106.6, 7.4, q.b); b.text('pelan asal sampai', x, 134.6, 3.5, c) }
        for (const s of [1, -1]) { b.mark([s * 24, 111, s * 16, 103], 1.4, ink, .95, .06, .06); b.mark([s * 25, 111.8, s * 17, 103.8], .5, T(.5), .7) } b.box(-58, 76, 58, 88.4, T(-.25), .8); for (let x = -57; x < 58; x += 1.9) b.seam([x, 82, x, 88], T(-.6), .5, .5); b.stitch([-58, 88.6, 58, 88.6], .6); b.fade(-58, 128, 58, 120, '#c9a878', 0, .12)
      } })
    paintArm(b, c, { cuff: T(-.25), cuffAt: 89.5, under: () => { b.poly([-17, 148, -17, 134, 0, 128, 17, 134, 17, 148], q.b); b.seam([-17, 132.6, 0, 126.6, 17, 132.6], q.d, 1.8, 1); b.poly([-2.6, 128, 2.6, 128, 2.2, 89, -2.2, 89], q.b); b.seam([3.2, 128, 2.8, 89], q.d, .8, 1); b.box(-17, 119, 17, 122, '#dfe3dc') } }); b.on(F.x1, q.b, () => { b.fade(0, 0, 100, 30, tone(q.b, -.4), .4, 0); b.box(0, 14, 100, 18, q.d); b.box(47, 0, 53, 50, ink); b.seam([50, 0, 50, 30], '#cfd4cf', 1.4, 1, 1.2) })
    // helmet: plum shell, cream stripe over the top, the mark on both sides, road scratches
    b.on(F.hair, c, () => { b.box(5.1, 0, 6.9, 5, q.b); b.box(4.9, 0, 5.1, 5, q.d); b.box(6.9, 0, 7.1, 5, q.d); b.box(-.2, 1, .6, 5, q.b); b.box(11.4, 1, 12.2, 5, q.b); b.fade(0, 2, 12, 4.4, T(.6), 0, .4); b.box(0, 0, 12, .55, '#17131a'); b.box(0, .8, 12, 1.05, q.b); for (const x of [2.7, 9.3]) { b.oval(x, 2.3, 1.1, .46, q.b); b.oval(x, 2.3, .82, .34, q.d); b.mark([x + .62, 2.16, x + .2, 2.02, x - .44, 2.2, x - .1, 2.5, x + .34, 2.32, x, 2.22], .1, c, 1, 0, .2) } for (let i = 0; i < 12; i++) { const x = b.r.range(0, 12), y = b.r.range(1.2, 4); b.mark([x, y, x + b.r.range(.2, .7), y + b.r.range(-.1, .2)], .05, T(.7), .5) } b.fade(0, 1, 12, 1.9, T(-.6), .5, 0) })
    paintTrousers(b, q.c, { wear: .5, dust: .5, denim: true }); b.on(pelvis, q.c, () => { b.fade(-58, 98, 58, 86, tone(q.c, -.6), .7, 0); b.fade(-58, 72, 58, 80, tone(q.c, -.4), .5, 0); b.stitch([0, 92, .4, 84, 0, 76], .6) }); paintShoe(b, q.shoe, '#d9d4c6', { hs: 2.8, laces: '#d9d4c6', dust: .5, toe: tone(q.shoe, .15) })
    b.on(F.x2, '#3b4a58', () => { b.fade(0, 0, 10, 20, '#a9d3dc', .1, .75); b.poly([1, 2, 3, 2, 5, 20, 2.6, 20], '#e9f6f6', .55); b.poly([6.4, 2, 7.2, 2, 9, 20, 8, 20], '#e9f6f6', .4); b.box(0, 0, 10, 1.6, '#1b2028'); b.box(0, 30, 10, 70, '#16171c'); b.box(1.4, 37, 8.6, 61, '#e8efe6'); b.mark([2, 40, 4, 46, 3.4, 52, 7, 58], 1.2, q.d, 1, .05, .05); b.oval(7, 58, .9, 1.6, c); b.box(1.4, 37, 8.6, 41, c) }); swatches(b, ['#808080', '#17131a', '#2a2730', '#e0b04a', '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

const anakHead: HeadShape = { wide: .97, long: .99, jaw: .9, chinW: .85, chinZ: .1, cheek: -.1, bone: .5, brow: .1, noseW: 1.05, noseZ: 0, eye: 1.02, tilt: 0, mouth: .98, lips: 1.15, hollow: .55 }
const tongkrong: Recipe = {
  label: 'Anak tongkrongan', note: 'Otw. Dari tadi juga otw.', female: false, age: .16, height: [.97, 1.03], ax: .166, head: 'side', outfit: 'jacket',
  paints: [{ skin: '#bd865d', hair: '#15110f', a: '#d2612f', b: '#efe3c4', c: '#2c2f38', d: '#2b4f8c', shoe: '#2c62b0', print: 0, cut: 0 }],
  more: { skin: ['#bd865d', '#a8724b', '#cd9a71', '#94623f'], hair: ['#15110f', '#3a2418', '#7a4a22'], a: ['#d2612f', '#3b3e48', '#4f7f6c', '#c9b48a', '#6a4a86', '#2f6f9f'], b: ['#efe3c4', '#1f2128', '#f0c24a'], c: ['#2c2f38', '#5b6a4c', '#6b6252', '#34486a'], d: ['#2b4f8c', '#c23f2c', '#1f2128'], shoe: ['#2c62b0', '#2f8a50', '#c23f2c', '#2a2a2e'], prints: 3, cuts: 2 },
  style: { stride: .97, arms: .7, sway: 1.35, stoop: 15, wide: .004, bounce: 1.2, toe: 9, crouch: .008 },
  shape(m, q, fat) {
    const ax = this.ax, L = shapeHead(anakHead), k = 1 + fat * .05; head(m, L); neck(m, .05, { back: .04 })
    if (q.cut === 0) {
      cap(m, [
        [[0, 5, -7.4], [5.4, 6, -6.2], [7.6, 11, -2.8], [7.85, 15.4, 1.2], [6.5, 19.6, 4.6], [3.8, 20.6, 7.8], [0, 20.4, 9]],
        [[0, 5, -8.4], [6, 6, -7], [8.3, 11, -3.4], [8.4, 15.2, .9], [7.4, 19.8, 5], [4.6, 20.6, 8.8], [0, 20, 10.4]],
        [[0, 12, -10.6], [6.2, 12.4, -8.8], [9, 16, -4.4], [9.4, 19, -.4], [8.8, 22.8, 3.6], [5.2, 24.6, 7.8], [0, 25, 9]],
        [[0, 19.6, -11.4], [5.6, 20, -9.4], [8.8, 22.2, -5], [8.6, 24.8, -1.6], [7, 27, 1.4], [3.8, 28.4, 4], [0, 28.8, 4.6]],
        [[0, 24.6, -8.2], [2.8, 25, -7.4], [4.8, 26.2, -5], [4.6, 27.6, -3], [3.4, 28.8, -1.4], [1.7, 29.4, -.4], [0, 29.6, -.2]]], { pole: true, crease: 30, round: .3 })
      // fringe in heavy tufts, blown to one side
      const tuft = (a: P3, b2: P3, tip: P3, top: P3, u: number) => { m.part(26, .15); const p = (q: P3, s = 0) => m.v(hp3([q[0], q[1] + s, q[2]]), HEADW), i = [p(a), p(b2), p(tip), p(top)], U = [F.hair.at(u, 2.2), F.hair.at(u + .8, 2.2), F.hair.at(u + .4, .7), F.hair.at(u + .4, 3)], c = hp3([lerp(a[0], b2[0], .5), a[1], a[2] - 5]); m.face([i[0], i[1], i[3]], [U[0], U[1], U[3]], c); m.face([i[0], i[2], i[3]], [U[0], U[2], U[3]], c); m.face([i[1], i[2], i[3]], [U[1], U[2], U[3]], c); m.face([i[0], i[1], i[2]], [U[0], U[1], U[2]], hp3([0, 24, 12])) }
      tuft([-7, 21, 5.6], [-3.4, 21.4, 9], [-6.8, 15.6, 9.4], [-5.2, 24.6, 7.8], 4); tuft([-4.4, 21.2, 8.6], [-.4, 21.2, 10.2], [-3.4, 15.6, 12], [-2.2, 25, 9.6], 5); tuft([-1.4, 21, 10], [2.8, 21, 9.6], [.2, 16.8, 12.2], [1, 25.2, 9.4], 6); tuft([2, 21, 9.6], [6.4, 20.6, 6.2], [3.2, 17.4, 11.2], [4.4, 24.6, 7.6], 7); tuft([5.4, 20.6, 7], [8.2, 19, 2.6], [7.6, 15.4, 6.6], [7.6, 23.4, 4], 8)
    } else {
      cap(m, [[[0, 5, -7.4], [5.4, 6, -6.2], [7.6, 11, -2.8], [7.85, 15.4, 1.2], [6.6, 18, 4.8], [3.8, 18.6, 8.2], [0, 18.8, 9.6]], [[0, 5, -8.6], [6, 6, -7.2], [8.4, 11, -3.6], [8.4, 15.2, .8], [7.2, 18.4, 5], [4.2, 19, 8.8], [0, 19.2, 10.2]], [[0, 14, -10.8], [6, 14.4, -9], [8.8, 15.4, -4.4], [8.6, 16.6, .4], [7, 19, 4.4], [4, 19.6, 7.6], [0, 19.8, 9]]], { crease: 30, round: .35 })
      cap(m, [hoop(14.6, 9.4, 10.6, 11.6, .2, 3.2), hoop(18.6, 9.7, 11, 11.8, .2, 2.4), hoop(19, 9.1, 10.3, 11.2, .2, 2.4), hoop(25, 7.6, 8.6, 9.4, -.6, .6), hoop(28.6, 4, 4.4, 5, -1.6)], { f: new Frame(F.x2.r, 0, 10, 0, 10), pole: true, crease: 34, round: .55 })
    }
    // hoodie two sizes too big, hood asleep on the back, one deep pocket
    trunk(m, grow([[.81, .15, .112, .118], [.802, .174, .128, .138], [.858, .17, .125, .136], [.93, .183, .138, .142], [1.02, .178, .132, .132], [1.11, .172, .125, .13], [1.2, .171, .123, .136, -.002], [1.29, .172, .116, .139, -.006], [1.365, .166, .102, .13, -.012], [1.412, .13, .08, .106, -.018], [1.45, .084, .062, .084, -.02]], fat), { round: .68, crease: 46, up: [80, 80.6, 86.2, 93, 102, 111, 120, 129, 136.6, 142, 147.6], ao: (i, j) => (i === 0 ? .4 : j === 3 && i > 5 && i < 9 ? .74 : 1) })
    const hood: P3[][] = [[[0, 1.436, -.082], [0, 1.5, -.074], [0, 1.52, -.12], [0, 1.45, -.196], [0, 1.352, -.178]], [[.058, 1.434, -.072], [.06, 1.502, -.062], [.082, 1.518, -.106], [.098, 1.442, -.176], [.08, 1.358, -.166]], [[.082, 1.43, -.03], [.088, 1.492, -.024], [.128, 1.498, -.05], [.146, 1.43, -.106], [.12, 1.376, -.132]], [[.074, 1.42, .03], [.08, 1.466, .036], [.112, 1.462, .034], [.136, 1.42, -.004], [.13, 1.39, -.05]], [[.02, 1.4, .07], [.03, 1.424, .086], [.052, 1.416, .1], [.086, 1.4, .076], [.1, 1.386, .03]]]
    collar(m, hood, F.x1, p => pair(J.Chest, J.Neck, p.z > -.1 ? .35 : .12), .6); const wt = trunkW
    m.part(34, .3); { const P: P3[] = [[-.105, .905, .15], [.105, .905, .15], [.12, .955, .147], [.075, 1.045, .15], [-.075, 1.045, .15], [-.12, .955, .147]], i = P.map(([x, y, z]) => { const p = v3(x, y, z); return m.v(p, wt(p)) }), O: P3[] = [[-.112, .9, .13], [.112, .9, .13], [.128, .955, .128], [.08, 1.052, .13], [-.08, 1.052, .13], [-.128, .955, .128]], o = O.map(([x, y, z]) => { const p = v3(x, y, z); return m.v(p, wt(p), .7) }), U = (p: P3) => F.torso.at(p[0] * 100, p[1] * 100); m.face(i, P.map(U), v3(0, 1, 0)); for (let e = 0; e < 6; e++) { const n = (e + 1) % 6; m.face([o[e], o[n], i[n], i[e]], [O[e], O[n], P[n], P[e]].map(U), v3(0, .97, .05)) } }
    for (const s of [1, -1]) m.loft([[1.414, .09], [1.33, .128], [1.262, .138], [1.256, .134]].map(([y, z], i) => octo(4, s * (.03 + i * .004), y, z, .0055, .0055, .0055, .7071)), { uv: swatch(3), w: trunkW, round: .3 })
    seat(m, [[.905, .162, .108, .122], [.935, .165, .112, .124], [.972, .15, .11, .115]], fat)
    const sleeve = thick([[1.42, .02, .03, .03, -.07], [1.404, .052, .058, .064, -.036], [1.366, .067, .071, .077, -.016], [1.29, .068, .072, .076, -.004], [1.2, .063, .067, .07, .002], [1.13, .061, .055, .075, .002], [1.08, .064, .067, .067, .003], [.99, .064, .07, .062, .003], [.925, .059, .065, .057, .002], [.895, .046, .05, .046], [.848, .043, .047, .043], [.854, .029, .032, .03]], k)
    const short = thick([[.9, .076, .1, .108, .002], [.8, .1, .112, .12, .004], [.7, .104, .11, .116, .004], [.58, .102, .108, .108, .004], [.47, .104, .112, .11, .006], [.445, .104, .112, .11, .006], [.46, .06, .064, .064]], k), shin = thick([[.56, .051, .055, .051], [.505, .05, .058, .046], [.45, .046, .049, .05], [.37, .047, .043, .06], [.27, .039, .037, .05], [.16, .031, .032, .036], [.09, .032, .036, .038], [.055, .034, .046, .04]], k)
    for (const s of [1, -1]) { arm(m, s, ax, sleeve, { ao: i => (i === 11 ? .3 : 1) }); hand(m, s, ax, 1.06); leg(m, s, short, { ao: i => (i === 6 ? .3 : 1) }); leg(m, s, shin, { f: F.leg }); shoe(m, s, FOOT, .022, { lip: .008 }) }
  },
  paint(b, q) {
    const c = q.a, T = (t: number) => tone(c, t); paintFace(b, shapeHead(anakHead), { skin: q.skin, hair: q.hair, brow: tone(q.hair, -.2), browW: .98, browIn: .12, open: .7, lip: blend(q.skin, '#93443a', .5), smile: .1, tache: 'fuzz', lash: .4, bags: .3, burn: .8, soft: .8 }); paintSkin(b, q.skin); paintHair(b, q.hair, .26); if (q.cut === 0) { b.c.save(); b.on(new Frame(F.hair.r, 0, 12, 0, 5), 'rgba(0,0,0,0)', () => { b.fade(3.6, .4, 9.2, 1.7, '#b8793a', .85, 0) }); b.c.restore() }
    paintTop(b, c, { waist: 100, k: 1.1, over: () => {
      b.box(-58, 76, 58, 87, T(-.14), .8); for (let x = -57; x < 58; x += 1.8) b.seam([x, 80, x, 86.6], T(-.5), .5, .5); b.stitch([-58, 87.4, 58, 87.4], .6); b.stitch([-10.5, 90.5, 10.5, 90.5], .5); b.stitch([-12, 95.5, -7.5, 104.5, 7.5, 104.5, 12, 95.5], .6, tone(c, .5)); b.fade(-12, 90, 12, 97, T(-.5), .4, 0); for (const s of [1, -1]) b.mark([s * 12, 95.5, s * 7.6, 104], 1.2, T(-.75), .9, .05, .05)
      // front and back prints
      if (q.print === 0) { b.text('GANG', 0, 124, 8.6, q.b); b.text('BUNTU', 0, 115.4, 8.6, q.b); b.dabs(26, -14, 110, 14, 129, [c], 5, .7, .55, .4) } else if (q.print === 1) { b.oval(0, 120, 8, 8, q.b); b.mark([-4, 122, -2.6, 122], 1.6, c); b.mark([2.6, 122, 4, 122], 1.6, c); b.mark([-4, 116.6, 0, 116.2, 4, 117], 1, c) } else for (let i = 0; i < 4; i++) b.box(-15 + i * 1.4, 111 + i * 4.6, 15 - i * 2.4, 113.6 + i * 4.6, i % 2 ? q.d : q.b)
      for (const x of [58, -58]) { b.oval(x, 119, 11.6, 11.6, q.b); b.oval(x, 119, 9.8, 9.8, q.d); b.poly([x - 9, 115, x - 3, 124, x, 120.4, x + 4, 126, x + 9, 115], q.b); b.poly([x - 1.7, 109.8, x + 1.7, 109.8, x + .5, 119, x - .3, 119], T(-.1)); b.text('SAMPAI PAGI', x, 103.6, 5, q.b) } b.dabs(40, -58, 104, -46, 131, [c], 6, .6, .4, .4); b.dabs(40, 46, 104, 58, 131, [c], 6, .6, .4, .4) } })
    paintArm(b, c, { k: 1.15, cuff: T(-.16), cuffAt: 89.5, over: () => { b.fold([-13, 93, -4, 91.6, 6, 93], 1.4, .9); b.fold([13, 95, 4, 94, -4, 95.6], 1.3, .8) } })
    b.on(F.x1, T(-.03), () => { b.dabs(16, 0, 0, 100, 50, [T(.2), T(-.25)], 18, 6, .3, .3); b.fade(0, 50, 100, 30, T(-.75), .9, 0); b.fade(0, 0, 100, 16, T(-.4), .5, 0); b.fade(0, 14, 100, 30, T(.4), .4, 0); for (const x of [20, 34, 50, 66, 80]) b.fold([x, 30, x + (50 - x) * .1, 18, x + (50 - x) * .16, 5], 3, .7); b.stitch([2, 33, 50, 34, 98, 33], 1.2) })
    // wide shorts, thin shins, one old football scar
    const Q = (t: number) => tone(q.c, t), S = (t: number) => flesh(q.skin, t); b.on(F.leg, q.c, () => {
      b.dabs(22, -27, 44, 27, 94, [Q(.18), Q(-.2)], 14, 4, .2, 1.5); for (const s of [1, -1]) b.fade(s * 27, 0, s * 15, 94, Q(-.55), .6, 0, true); b.fade(-27, 94, 27, 76, Q(-.5), .5, 0); b.soft(0, 66, 9, 14, Q(.4), .5); b.fold([-14, 78, -4, 74, 8, 79], 1.6, .8); b.fold([-16, 68, -8, 58, -6, 47], 1.8, .8); b.fold([12, 70, 8, 58, 10, 47], 1.8, .8); b.fold([-2, 60, 1, 52, 0, 46], 1.4, .5); b.box(-17, 44, -11, 94, q.b, .9); b.box(-15.4, 44, -12.6, 94, q.d, .9); b.stitch([-27, 47.6, 27, 47.6], .5); b.box(-27, 43.4, 27, 45.4, Q(-.35))
      b.box(-27, 0, 27, 44, q.skin); b.dabs(14, -26, 4, 26, 45, [S(.15), S(-.15)], 10, 3, .2, 1.5); for (const s of [1, -1]) b.fade(s * 27, 0, s * 13, 45, S(-.55), .6, 0, true); b.fade(-27, 44, 27, 37, S(-.75), .85, 0); b.haze([-1.5, 38, -1, 24, -.4, 12], 3, S(.42), .8); b.haze([4, 38, 5, 24, 4, 12], 2.4, S(-.4), .5); b.soft(0, 43, 6, 3, S(.3), .5); b.mark([2, 30, 5, 28], .7, S(.5), .7); for (let i = 0; i < 26; i++) { const x = b.r.range(-20, 20), y = b.r.range(12, 36); b.mark([x, y, x + .4, y - 1.6], .22, S(-.7), .35) } b.fade(-27, 3, 27, 9, S(-.3), .4, 0) })
    b.on(pelvis, q.c, () => { b.fade(-58, 100, 58, 82, Q(-.6), .7, 0); b.fade(-58, 72, 58, 80, Q(-.4), .5, 0) }); paintSandal(b, q.skin, q.shoe, tone(q.shoe, -.3), 2.2, { slide: true, dust: .3 })
    b.on(F.x2, tone(q.d, -.1), () => { for (let x = 0; x < 10; x += .8) b.seam([x, 0, x, 70], tone(q.d, -.5), .3, .7); b.fade(0, 0, 10, 14, tone(q.d, .5), .4, 0) }); swatches(b, ['#808080', '#120d0c', q.b, tone(q.b, -.05), '#a8a18c', '#f0ead8', '#b9bcc0', '#1a1412'])
  },
}

/* ------------------------------------------------------------------ *
 *  5. LOOKS                                                           *
 * ------------------------------------------------------------------ */
export type CastLook = Look & { kind: Kind; /** 0 = the character itself, 1.. = passers-by in other colours */ variant: number; fat: number }
export const CAST: Record<Kind, Recipe> = { jawara, bapak, warung, wisata, ojol, tongkrong }
export const KINDS = Object.keys(CAST) as Kind[]
/** Colour sets per type. Each one costs one 512 px sheet, shared by everybody who wears it. */
export const VARIANTS = 6
const paintsOf = (kind: Kind, v: number): Paints => { const c = CAST[kind], h = c.paints[v]; if (h) return h; const r = new Rng(KINDS.indexOf(kind) * 97 + v * 13 + 5), m = c.more; return { skin: r.pick(m.skin), hair: r.pick(m.hair), a: m.a[v % m.a.length], b: r.pick(m.b), c: r.pick(m.c), d: r.pick(m.d), shoe: r.pick(m.shoe), print: v % m.prints, cut: v % m.cuts } }
/** A person of one type. seed 0 = the character itself; any other seed = a passer-by with other colours, build and height. */
export function castLook(kind: Kind, seed = 0): CastLook {
  const c = CAST[kind], r = new Rng(seed * 31 + KINDS.indexOf(kind) * 7 + 3), variant = seed ? r.int(0, VARIANTS - 1) : 0, fat = seed ? r.int(-1, 1) : 0, q = paintsOf(kind, variant)
  return { seed, kind, variant, fat, female: c.female, age: c.age, kid: false, skin: q.skin, hair: q.hair, top: q.a, inner: q.b, bottom: q.c, head: c.head, hijab: q.b, pattern: q.print, jacket: c.outfit === 'jacket', outfit: c.outfit, sarong: false, shorts: false, build: 1 + fat * .1, height: seed ? r.range(...c.height) : (c.height[0] + c.height[1]) / 2, moustache: false, glasses: false, shoe: q.shoe, carry: 'none' }
}
/** How often each type turns up in the street. */
const SHARE: [Kind, number][] = [['bapak', .23], ['wisata', .2], ['warung', .2], ['tongkrong', .18], ['ojol', .1], ['jawara', .09]]
/** Drop-in for randomLook(seed): somebody from the cast. Children keep the model of people.ts until they get their own shape. */
export function randomCast(seed: number): Look | CastLook { const k = randomLook(seed); if (k.kid) return k; let p = new Rng(seed * 13 + 9).next(); for (const [kind, s] of SHARE) if ((p -= s) < 0) return castLook(kind, seed || 1); return castLook('bapak', seed || 1) }

/* ---- how each of them stands, waits and walks: hands were placed with a small solver, then written down as angles ---- */
type Pose = Record<string, number>
/** arm forward, out, turned in, elbow, wrist, grip */
type Limb = [number, number, number, number, number, number]
const limb = (q: Pose, n: 'L' | 'R', p: Limb, k: number) => { const c = ['a', 'o', 't', 'e', 'w', 'g']; for (let i = 0; i < 6; i++) q[c[i] + n] = lerp(q[c[i] + n], p[i], k) }
/** len = seconds. e goes 0, 1, 0 over that time. */
type Habit = { len: number; play(q: Pose, t: number, e: number): void }
type Air = { /** what the hands and back do all the time; k = how free the hands are (0 while talking) */ base(q: Pose, t: number, k: number): void; /** walking; p = steps, k fades out when running */ walk(w: Pose, p: number, k: number): void; habits: Habit[]; /** seconds between habits */ wait: [number, number]; phone?: boolean }
const TAU = Math.PI * 2, flick = (t: number, a: number, b: number) => smooth(a, a + .12, t) * smooth(b, b - .2, t)
const AIR: Record<Kind, Air> = {
  // calm, heavy, takes the space he stands in: one thumb in the belt, chin up
  jawara: {
    base(q, t, k) { q.hp -= 1; q.sp -= 3; q.cp -= 4; q.np += 5; q.px *= .6; q.uL -= .5; q.uR -= .5; limb(q, 'R', [9, 26, 61, 65, 6, 34], k); limb(q, 'L', [-5, 17, 26, 24, 0, 44], k) },
    walk(w, p, k) { const r = Math.sin(p * TAU); w.cr += r * 2.6 * k; w.sp -= 2 * k; w.cp -= 2.5 * k; w.np += 4 * k; for (const n of ['L', 'R']) { w['o' + n] += 7 * k; w['t' + n] += 20 * k; w['g' + n] = lerp(w['g' + n], 46, k) } w.uL += r * .7 * k; w.uR -= r * .7 * k },
    habits: [{ len: 3.6, play(q, t, e) { limb(q, 'R', [44, -1 + Math.sin(t * 5) * 2, 42, 134 - Math.sin(t * 5) * 4, -9, 24], e); q.np += 2 * e; q.nr -= 3 * e } }, { len: 3, play(q, t, e) { q.nr += Math.sin(t * 2.1) * 17 * e; q.np += Math.cos(t * 2.1) * 7 * e; q.uL += 1 * e; q.uR += 1 * e } }, { len: 1.8, play(q, t, e) { q.np -= Math.sin(clamp(t / 1.5) * Math.PI) * 9 * e; q.cp -= 2 * e } }], wait: [2.5, 6],
  },
  // hands behind the back, belly first
  bapak: {
    base(q, t, k) { q.hp -= 2; q.sp -= 6; q.cp -= 1; q.np += 8; limb(q, 'L', [-20, 18, 97, 70, -2, 46], k); limb(q, 'R', [-21, 22, 99, 80, -2, 46], k) },
    walk(w, p, k) { w.sp -= 5 * k; w.cp -= 1 * k; w.np += 6 * k; for (const n of ['L', 'R']) { w['a' + n] -= 6 * k; w['o' + n] += 7 * k; w['t' + n] -= 14 * k } w.hr *= 1 + .3 * k },
    habits: [{ len: 3, play(q, t, e) { const tap = Math.max(0, Math.sin(t * 7)); limb(q, 'R', [16 - tap * 3, 26 + tap * 5, 49, 86, 14, 12], e); q.np += 5 * e } }, { len: 3.4, play(q, t, e) { limb(q, 'L', [-20, 25, 35, 77, -5, 34], e); q.np += 15 * e; q.ny += 30 * e; q.cy += 6 * e; q.sr -= 4 * e } }, { len: 3, play(q, t, e) { limb(q, 'R', [45, 12 + Math.sin(t * 4) * 1.5, 32, 137 + Math.sin(t * 4) * 3, -3, 26], e); q.np += 3 * e; q.nr += 5 * e } }, { len: 3.2, play(q, t, e) { limb(q, 'R', [48 + Math.sin(t * 3) * 5, 9, -21, 66 + Math.sin(t * 3) * 12, 4, 66], e); q.ny -= 14 * e; q.cy -= 5 * e } }], wait: [2, 5],
  },
  // one fist on the hip, eyes on every customer
  warung: {
    base(q, t, k) { q.hr *= 1.35; q.sr *= 1.3; q.np += 2; limb(q, 'L', [-15, 49, 66, 92, -11, 60], k); q.oR += 5 * k; q.eR += 10 * k; q.tR += 12 * k },
    walk(w, p, k) { for (const n of ['L', 'R']) { w['e' + n] += 22 * k; w['o' + n] += 6 * k; w['g' + n] += 14 * k } w.hr *= 1 + .25 * k; w.cp += 2 * k },
    habits: [{ len: 3.6, play(q, t, e) { const s = Math.sin(t * 8) * 6; limb(q, 'L', [14 + s, 23, 57, 73 - s, 13, 22], e); limb(q, 'R', [14 - s, 22, 55, 71 + s, 13, 22], e); q.np += 9 * e; q.cp += 4 * e } }, { len: 3.8, play(q, t, e) { limb(q, 'R', [54, 95, -60, 119, 7, 6], e); q.ny += Math.sin(t * 1.5) * 26 * e; q.cy += Math.sin(t * 1.5) * 8 * e; q.hp += 3 * e } }, { len: 2.8, play(q, t, e) { limb(q, 'R', [39, 34, -17, 86, 22 + Math.sin(t * 9) * 16, 22 + Math.sin(t * 9) * 20], e); q.np += Math.sin(t * 4.5) * 4 * e; q.nr += 5 * e } }], wait: [1.5, 4.5],
  },
  // the phone never goes away
  wisata: {
    phone: true,
    base(q, t, k) { q.sp += 1; q.np += 13; q.nr += Math.sin(t * .5) * 3; limb(q, 'R', [17 + Math.sin(t * 1.3) * 1.2, 8, 25, 114, 0, 40], 1); limb(q, 'L', [-6, 16, 20, 26, 0, 30], k) },
    walk(w, p, k) { limb(w, 'R', [17 + Math.sin(p * TAU * 2) * 1.6, 8, 25, 112, 0, 40], k); w.np += 11 * k; w.cp += 2 * k; w.oL += 6 * k; w.aL *= lerp(1, .6, k) },
    habits: [{ len: 3.8, play(q, t, e) { const s = Math.max(0, Math.sin(t * 6.5)); limb(q, 'L', [14 + s * 4, 26, 31, 117 - s * 7, 3, 44], e) } }, { len: 4.6, play(q, t, e) { limb(q, 'R', [63, 87, -62, 59, 33, 40], e); q.np -= 20 * e; q.nr += Math.sin(t * 1.4) * 8 * e + 6 * e; q.ny -= (18 + Math.sin(t * 1.1) * 10) * e; q.hr += 3 * e; q.cy -= 6 * e; q.uL += e } }, { len: 3.4, play(q, t, e) { const s = Math.sin(clamp(t / 3.4) * Math.PI); q.np -= 21 * e; q.cp -= 6 * s * e; q.uL += 2 * s * e; q.uR += 1.4 * s * e; q.ny += Math.sin(t * 1.3) * 24 * e } }], wait: [1.5, 4],
  },
  // shoulders a little round from the handlebar, always one eye on the next order
  ojol: {
    base(q, t, k) { q.sp += 1.5; q.np -= 1; q.uL += .3; q.uR += .3; limb(q, 'L', [-8, 34, 60, 78, -9, 52], k); q.oR += 4 * k; q.tR += 14 * k; q.gR = lerp(q.gR, 46, k) },
    walk(w, p, k) { w.sp += 1.5 * k; for (const n of ['L', 'R']) { w['t' + n] += 10 * k; w['o' + n] += 4 * k; w['g' + n] += 16 * k } },
    habits: [{ len: 5, play(q, t, e) { const s = flick(t % 1.3, .5, .85); limb(q, 'R', [26, -2, 55, 77, 4, 54], e); limb(q, 'L', [26 + s * 4, 19, 48, 95 - s * 6, 3, 58], smooth(.9, 1.5, t) * smooth(4.6, 4, t)); q.np += 17 * e; q.ny += 4 * e; q.cp += 3 * e } }, { len: 3.4, play(q, t, e) { const s = Math.sin(clamp(t / 3.4) * Math.PI); limb(q, 'L', [-22, 35, 95, 84, 1, 40], e); limb(q, 'R', [-22, 35, 95, 84, 1, 40], e); q.sp -= 13 * s * e; q.cp -= 9 * s * e; q.np -= 4 * s * e } }, { len: 2.6, play(q, t, e) { limb(q, 'L', [44, 9 + Math.sin(t * 6) * 1.5, 34, 136, -3, 46], e); q.nr += 7 * e; q.np -= 6 * e } }, { len: 3.4, play(q, t, e) { q.ny += Math.sin(t * 1.9) * 40 * e; q.cy += Math.sin(t * 1.9) * 9 * e; q.np -= 3 * e } }], wait: [1.5, 4],
  },
  // both hands asleep in one pocket, weight on one leg, chin in front of the toes
  tongkrong: {
    base(q, t, k) { q.hp -= 4; q.pz += .012; q.sp += 2; q.np -= 3; q.hr *= 1.5; q.sr *= 1.4; q.uL += .6; q.uR += .6; limb(q, 'L', [-7, 20, 46, 78, 15, 40], k); limb(q, 'R', [-7, 20, 46, 78, 15, 40], k) },
    walk(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [r * 3 - 7, 20, 46, 78, 15, 40], k); limb(w, 'R', [-r * 3 - 7, 20, 46, 78, 15, 40], k); w.cr += r * 3 * k; w.sp += 1 * k; w.np -= 2 * k; w.py += Math.abs(r) * .006 * k },
    habits: [{ len: 3.2, play(q, t, e) { limb(q, 'R', [137, -8, 27, 146, 45 + Math.sin(t * 11) * 6, 24], e); q.np += 9 * e; q.nr -= 5 * e } }, { len: 1.1, play(q, t, e) { const s = Math.sin(clamp((t - .15) / .6) * Math.PI); q.nr -= 13 * s * e; q.ny += 20 * s * e; q.np -= 7 * s * e } }, { len: 3.6, play(q, t, e) { q.py += Math.abs(Math.sin(t * 10)) * .007 * e; q.np += 3 * e } }, { len: 1.3, play(q, t, e) { q.np -= Math.sin(clamp((t - .2) / .7) * Math.PI) * 15 * e } }], wait: [2, 5],
  },
}

/* ------------------------------------------------------------------ *
 *  6. ACTOR                                                           *
 * ------------------------------------------------------------------ */
/** The parts of Person this class reaches into. They are private there only for the type checker. */
type Inner = { rest: V3[]; t: number; style: Required<Stance> & { carry: string }; hipSide: number; shift: number; nextShift: number; idle(dt: number, talk: boolean): void; holding(w: Pose, jog: number, p: number): void; q: Pose; still: number; act: string }
const GEO = new Map<string, THREE.BufferGeometry>(), MAT = new Map<string, THREE.MeshStandardMaterial>()
/** People.ts builds its own body in the constructor. One plain look for everybody keeps that to a single small, never drawn model. */
const PLAIN: Look = { ...randomLook(1), seed: 1, female: false, kid: false, sarong: false, shorts: false, outfit: 'tee', head: 'short', build: 1, height: 1, carry: 'none', jacket: false }
const PLAIN_AX = .182 * lerp(.9, 1.1, clamp((1 - .85) / .4))
/** Paint time and size of what was made, for checks. */
export const costs: Record<string, { shape: number; paint: number; tris: number; verts: number }> = {}
export function castParts(k: CastLook) {
  const c = CAST[k.kind], q = paintsOf(k.kind, k.variant), gk = `${k.kind}|${k.fat}|${q.cut}`, mk = `${k.kind}|${k.variant}`; let g = GEO.get(gk), m = MAT.get(mk); const cost = (costs[k.kind] ??= { shape: 0, paint: 0, tris: 0, verts: 0 })
  if (!g) { const t = performance.now(), o = new Mould(); c.shape(o, q, k.fat); GEO.set(gk, (g = o.done())); cost.shape = performance.now() - t; cost.tris = g.userData.tris; cost.verts = g.attributes.position.count }
  if (!m) {
    const t = performance.now(), cv = document.createElement('canvas'); cv.width = cv.height = SHEET; const b = new Brush(cv, new Rng(k.variant * 17 + KINDS.indexOf(k.kind) * 5 + 2)); b.c.fillStyle = '#777'; b.c.fillRect(0, 0, SHEET, SHEET); c.paint(b, q)
    const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; MAT.set(mk, (m = new THREE.MeshStandardMaterial({ vertexColors: true, map: x, roughness: .84, metalness: 0, side: THREE.DoubleSide }))); m.name = mk; cost.paint = performance.now() - t
  } return { g, m }
}
/** A Person with a body from this file. With an ordinary Look (children, police, the player) it is exactly the Person of people.ts. */
export class Actor extends Person {
  kind: Kind | '' = ''
  constructor(look: Look | CastLook) {
    const cast = 'kind' in look ? look : null; super(cast ? PLAIN : look); if (!cast) return
    const c = CAST[cast.kind], me = this as unknown as Inner, r = new Rng(cast.seed * 7 + 11), { g, m } = castParts(cast); this.kind = cast.kind; this.look = cast
    // shoulders as wide as this body, then a fresh rest pose for the new skin
    for (const [i, s] of [[J.ShL, 1], [J.ShR, -1]]) { me.rest[i].x += s * (c.ax - PLAIN_AX); this.bones[i].position.copy(me.rest[i]) }
    this.g.scale.setScalar(1); this.bones[J.Head].scale.setScalar(1); const old = this.g.children.find(o => (o as THREE.SkinnedMesh).isSkinnedMesh); if (old) this.g.remove(old); this.g.updateMatrixWorld(true)
    const mesh = new THREE.SkinnedMesh(g, m); mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = new THREE.Sphere(v3(0, .95, 0), 1.35); this.g.add(mesh); this.bones[J.Head].scale.setScalar(cast.kind === 'ojol' ? 1.04 : 1.08); this.g.scale.setScalar(cast.height)
    me.t = r.range(0, 40); this.phase = r.next(); me.hipSide = me.shift = r.chance(.5) ? 1 : -1; me.nextShift = r.range(1, 6)
    const S = c.style; me.style = { ...S, stride: S.stride * r.range(.96, 1.04), arms: S.arms * r.range(.92, 1.08), sway: S.sway * r.range(.92, 1.08), carry: 'own' }
    // its own way of standing, waiting and walking goes in before the angles reach the bones, so jumps, landings and car doors still blend
    const A = AIR[cast.kind], idle = me.idle; let free = 1, inside = false, n = -1, last = 0, T = 0, wait = r.range(...A.wait) * .5
    me.idle = (dt, talk) => {
      me.style.carry = talk ? 'none' : A.phone ? 'phone' : 'own'; inside = true; idle.call(this, dt, talk); inside = false; free += (+!talk - free) * (1 - Math.exp(-dt * 5)); const q = me.q; A.base(q, me.t, free)
      if (talk || this.calm || me.still < .8 || me.act) { n = -1; wait = Math.max(wait, .6); return }
      if (this.habit === null ? n < 0 && (wait -= dt) > 0 : false) return; if (n < 0 || this.habit !== null) { n = this.habit ?? (last + 1 + r.int(0, A.habits.length - 2)) % A.habits.length; last = n; this.habit = null; T = 0 } const h = A.habits[n]; T += dt; h.play(q, T, smooth(0, Math.min(.55, h.len * .3), T) * smooth(h.len, h.len - Math.min(.55, h.len * .3), T)); if (T >= h.len) { n = -1; wait = r.range(...A.wait) }
    }
    me.holding = (w, jog, p) => { if (!inside) A.walk(w, p, 1 - smooth(.05, .55, jog)) }
  }
  /** Ask for one of its habits (0, 1, 2 ...) as the next thing to do while standing. */
  habit: number | null = null
  /** True holds the habits back: a portrait, a cutscene, somebody listening. */
  calm = false
}
