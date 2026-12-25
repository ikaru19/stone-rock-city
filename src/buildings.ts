import * as THREE from 'three'
import { Batch, Frame, P2, Rng, V3, box, centroid, clamp, inPoly, lerp, v3 } from './util'
import { BoardStyle, Boards, Room, TexSet, UV, roomUV } from './textures'
import { evenLeaves } from './trees'
import { HEMAT } from './engine/hemat'

export type MatName = 'mural' | 'plaster' | 'plasterOld' | 'shutter' | 'glass' | 'glassLit' | 'pane' | 'goods' | 'room' | 'sign' | 'signLit' | 'tile' | 'zinc' | 'concrete' | 'wood' | 'louver' | 'roster' | 'tarp' | 'flat' | 'metal' | 'far' | 'paving' | 'pavingSlab' | 'ceramic' | 'stone' | 'brick' | 'weave' | 'asphalt' | 'ground' | 'grass' | 'rows' | 'paddy' | 'water' | 'leaf' | 'lamp' | 'wire' | 'paint'
export const C = (s: string) => new THREE.Color(s)
export const W = C('#fff')
const INK = C('#2a2b2d'), STEEL = C('#8d9296'), CREAM = C('#efe9da')
export const WALL = ['#f3ead2', '#e9dcb4', '#cfe0cf', '#f0c9a4', '#c9dbe4', '#e8b99a', '#f2dc8c', '#b8d0bb', '#e2a58d', '#a9c8cf', '#fff9ec', '#d8c39c', '#c7d79a', '#e6c3cf', '#bfc8dd']
export const BOLD = ['#3f8f6b', '#d8792f', '#a93a32', '#2f6f96', '#e0b032', '#6f8f3a', '#8c4a6e', '#2f8c8a']
export const ROOF = ['#ffffff', '#f7dccb', '#d8bfb2', '#ffcfb2', '#a89a90', '#e8c6a8', '#c9a08c']
const FRUIT = ['#c02c1f', '#9fb836', '#e58a21', '#e3c23a', '#c9432a', '#7a2f58']

/** Collects geometry by material. `fine` holds small things that are only drawn near the camera. */
export class Kit {
  b = new Map<MatName, Batch>(); lamps: V3[] = []; private small?: Kit
  constructor(public boards?: Boards) {}
  get(n: MatName) { let x = this.b.get(n); if (!x) this.b.set(n, (x = new Batch())); return x }
  get fine(): Kit { return (this.small ??= new Kit(this.boards)) }
  board(text: string, style: BoardStyle, aspect: number, bg: string, fg: string, sub = '', icon = ''): UV { return this.boards?.add(text, style, aspect, bg, fg, sub, icon) ?? [0, 0, 1, 1] }
}

/* ================= basic shapes ================= */
/** Frame for a wall running from a (left) to b (right) as seen from outside. */
export const frame = (a: P2, b: P2, y: number) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3, x = (b[0] - a[0]) / L, z = (b[1] - a[1]) / L; return new Frame(v3(a[0], y, a[1]), v3(x, 0, z), v3(-z, 0, x)) }
/** Frame standing at a point and looking along heading a (0 = south, as for people and cars). */
export const stand = (x: number, y: number, z: number, a: number) => new Frame(v3(x, y, z), v3(Math.cos(a), 0, -Math.sin(a)), v3(Math.sin(a), 0, Math.cos(a)))
const sub = (f: Frame, u: number, y: number, d: number, turn = 0) => { const o = f.p(u, y, d), a = Math.atan2(f.n.x, f.n.z) + turn; return stand(o.x, o.y, o.z, a) }
export const cube = (k: Kit, m: MatName, f: Frame, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c = W, s = 1) => box(k.get(m), f, u0, u1, y0, y1, d0, d1, c, s)
/** Flat board facing outwards. */
export const plate = (k: Kit, m: MatName, f: Frame, u0: number, u1: number, y0: number, y1: number, d: number, uv: UV = [0, 0, 1, 1], c = W) => k.get(m).quad(f.p(u0, y0, d), f.p(u1, y0, d), f.p(u1, y1, d), f.p(u0, y1, d), uv, c)
const plateBack = (k: Kit, m: MatName, f: Frame, u0: number, u1: number, y0: number, y1: number, d: number, uv: UV = [0, 0, 1, 1], c = W) => k.get(m).quad(f.p(u1, y0, d), f.p(u0, y0, d), f.p(u0, y1, d), f.p(u1, y1, d), uv, c)
const two = (b: Batch, A: V3, B: V3, D: V3, E: V3, c: THREE.Color, uv: UV = [0, 0, 1, 1], under = .72) => { b.quad(A, B, D, E, uv, c); b.quad(B, A, E, D, [uv[2], uv[1], uv[0], uv[3]], under === 1 ? c : c.clone().multiplyScalar(under)) }
/** Cheap rounded lump: fruit, pots, tank tops. */
export function blob(b: Batch, c: V3, R: number, col: THREE.Color) {
  if (HEMAT) return selongsong(b, [v3(c.x, c.y, c.z), v3(c.x, c.y + R, c.z)], [R, 0], UP, col, 5, R * 2)
  const t = v3(c.x, c.y + R, c.z), q = [0, 1, 2, 3, 4].map(i => v3(c.x + Math.cos(i * 1.2566) * R, c.y, c.z - Math.sin(i * 1.2566) * R)), dark = col.clone().multiplyScalar(.86)
  b.open(R * 2); for (let i = 0; i < 5; i++) b.tri(q[i], q[(i + 1) % 5], t, [0, 0], [1, 0], [.5, 1], i < 2 ? col : dark); b.close()
}
/** Rounder ball for balloons, domes and lamp globes. */
export function ball(b: Batch, c: V3, R: number, col: THREE.Color, n = 8, sy = 1, half = false) {
  if (HEMAT && R < 1.2) { const m = half ? 3 : 4, J = Array.from({ length: m + 1 }, (_, j) => 1 - (j / m) * (half ? 1 : 2)).map(q => q * Math.PI / 2).reverse(); return selongsong(b, J.map(a => v3(c.x, c.y + Math.sin(a) * R * sy, c.z)), J.map(a => Math.cos(a) * R), UP, col, Math.min(n, 7), R * 2) }
  const m = half ? 4 : 6, P = (i: number, j: number) => { const t = (j / m) * (half ? Math.PI / 2 : Math.PI), a = (i / n) * 6.28318; return v3(c.x + Math.sin(t) * Math.cos(a) * R, c.y + Math.cos(t) * R * sy, c.z - Math.sin(t) * Math.sin(a) * R) }
  b.open(R * 2); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (j) b.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), [i / n, 0, (i + 1) / n, 1], col); else b.tri(P(i, 1), P(i + 1, 1), P(i, 0), [0, 0], [1, 0], [.5, 1], col); b.close()
}
const UP = v3(0, 1, 0)
/** The light version for phones of everything round: one skin along a line, its corners shared and shaded smoothly, a sixth of the corners. `r`: how thick at every point, 0 closes it to a tip. `axis`: it leans with its profile like a ball. */
function selongsong(b: Batch, p: V3[], r: number[], axis: V3 | null, col: THREE.Color, n: number, wide: number, loop = false) {
  const N = p.length, d = v3(), x = v3(), y = v3(), q = v3(), m = v3(), e = v3(), base = b.pos.length / 3, w = wide < .12 ? n : n + 1 /* thick ones may carry a picture: its edge needs corners of its own */; b.open(wide)
  for (let j = 0; j < N; j++) {
    e.subVectors(p[loop ? (j + 1) % N : Math.min(N - 1, j + 1)], p[loop ? (j + N - 1) % N : Math.max(0, j - 1)]); if (e.lengthSq() > 1e-12) d.copy(e).normalize(); if (j) x.addScaledVector(d, -x.dot(d)).normalize(); else x.crossVectors(Math.abs(d.y) > .9 ? X1 : UP, d).normalize(); y.crossVectors(d, x)
    const a = Math.max(0, j - 1), c = Math.min(N - 1, j + 1), lean = axis ? Math.atan2(p[c].distanceTo(p[a]), r[a] - r[c]) : j > 1 && !loop && p[j].equals(p[j - 1]) ? 0 : Math.PI / 2, s = Math.sin(lean), k = Math.cos(lean)
    for (let i = 0; i < w; i++) { const t = (i / n) * 6.28318; m.copy(x).multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); q.copy(p[j]).addScaledVector(m, r[j]); m.multiplyScalar(s).addScaledVector(d, k).normalize(); b.vert(q, m, i / n * 2, j / Math.max(1, N - 1), col) }
  }
  for (let j = 0; j < (loop ? N : N - 1); j++) { const J = (j + 1) % N, A = base + j * w, B = base + J * w; if (p[j].equals(p[J]) && r[j] === r[J]) continue; for (let i = 0; i < n; i++) { const e = (i + 1) % w; if (r[j] > 1e-6) b.idx.put3(A + i, A + e, B + e); if (r[J] > 1e-6) b.idx.put3(A + i, B + e, B + i) } } b.close()
}
const X1 = v3(1, 0, 0)
export function tube(b: Batch, a: V3, c: V3, r0: number, r1: number, col: THREE.Color, n = 6, cap = false) {
  if (HEMAT) { const R = Math.max(r0, r1), k = Math.min(n, R < .035 ? 3 : R < .09 ? 4 : R < .25 ? 6 : 10); return cap ? R < .06 ? selongsong(b, [a, c, c], [r0, r1, 0], null, col, k, R * 2) : selongsong(b, [a, c, c, c], [r0, r1, r1, 0], null, col, k, R * 2) : selongsong(b, [a, c], [r0, r1], null, col, k, R * 2) }
  const d = v3().subVectors(c, a).normalize(), s = Math.abs(d.y) > .9 ? v3(1, 0, 0) : v3(0, 1, 0), x = v3().crossVectors(s, d).normalize(), y = v3().crossVectors(d, x)
  const P = (o: V3, R: number, i: number) => { const t = (i / n) * 6.28318; return o.clone().addScaledVector(x, Math.cos(t) * R).addScaledVector(y, Math.sin(t) * R) }
  b.open(Math.max(r0, r1) * 2); for (let i = 0; i < n; i++) {
    b.quad(P(a, r0, i), P(a, r0, i + 1), P(c, r1, i + 1), P(c, r1, i), [i / n * 2, 0, (i + 1) / n * 2, 1], col)
    if (cap) b.tri(P(c, r1, i), P(c, r1, i + 1), c, [0, 0], [1, 0], [.5, .5], col)
  } b.close()
}
const post = (k: Kit, m: MatName, f: Frame, u: number, y0: number, y1: number, d: number, R: number, c: THREE.Color, n = 6, cap = false, R1 = R) => tube(k.get(m), f.p(u, y0, d), f.p(u, y1, d), R, R1, c, n, cap)
const ring = (b: Batch, f: Frame, u: number, y: number, d: number, R: number, t: number, c: THREE.Color, n = 12) => { if (HEMAT) { const m = Math.min(n, 10); return selongsong(b, Array.from({ length: m }, (_, q) => f.p(u + Math.cos((q / m) * 6.2832) * R, y + Math.sin((q / m) * 6.2832) * R, d)), Array(m).fill(t), null, c, 3, t * 2, true) } for (let q = 0; q < n; q++) { const A = (q / n) * 6.2832, B = ((q + 1) / n) * 6.2832; tube(b, f.p(u + Math.cos(A) * R, y + Math.sin(A) * R, d), f.p(u + Math.cos(B) * R, y + Math.sin(B) * R, d), t, t, c, 4) } }
/** Hanging line between two points. */
export function sagLine(b: Batch, a: V3, c: V3, sag: number, r = .017, col = C('#1d1d1f'), n = 8) { if (HEMAT) { const m = Math.min(n, 6); return selongsong(b, Array.from({ length: m + 1 }, (_, i) => { const q = a.clone().lerp(c, i / m); q.y -= Math.sin((i / m) * Math.PI) * sag; return q }), Array(m + 1).fill(r), null, col, 3, r * 2) } let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = a.clone().lerp(c, t); q.y -= Math.sin(t * Math.PI) * sag; tube(b, p, q, r, r, col, 3); p = q } }
/** One leafy card. Normals lean up so the leaves catch the sky like a soft clump. */
export function leafCard(b: Batch, c: V3, s: number, a: number, tilt: number, tint: THREE.Color, sy = s) {
  const x = v3(Math.cos(a) * s, 0, -Math.sin(a) * s), y = v3(Math.sin(a) * Math.sin(tilt) * sy, Math.cos(tilt) * sy, Math.cos(a) * Math.sin(tilt) * sy), n = v3(Math.sin(a) * .4, 1, Math.cos(a) * .4).normalize(), i = b.pos.length / 3
  for (const [e, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.vert(v3(c.x + x.x * e + y.x * g, c.y + x.y * e + y.y * g, c.z + x.z * e + y.z * g), n, (e + 1) / 2, (g + 1) / 2, tint)
  b.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
}
const GREENS = ['#b7d27a', '#8fbf63', '#d4dd84', '#77a85a', '#a8c98a']
export function bush(k: Kit, r: Rng, x: number, y: number, z: number, s: number, flower?: string) {
  const b = k.get('leaf'), n = 3 + Math.round(s * 2), a0 = r.range(0, 3)
  for (let i = 0; i < n; i++) leafCard(b, v3(x + r.range(-.25, .25) * s, y + s * r.range(.5, .75), z + r.range(-.25, .25) * s), s * r.range(.55, .8), a0 + (i / n) * 3.14, r.range(-.5, .5), C(r.pick(GREENS)))
  if (flower) for (let i = 0; i < 8 * s; i++) blob(k.get('flat'), v3(x + r.range(-.6, .6) * s, y + s * r.range(.5, 1.25), z + r.range(-.6, .6) * s), .055 + .03 * r.next(), C(flower).multiplyScalar(r.range(.8, 1.15)))
}
/** Clipped hedge along a line. */
export function hedge(k: Kit, r: Rng, a: V3, b: V3, h: number, tint = '#9cc46a') { const L = a.distanceTo(b), n = Math.ceil(L / .7), an = Math.atan2(b.x - a.x, b.z - a.z), m = k.get('leaf'); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); leafCard(m, p.clone().setY(p.y + h * .55), h * .72, an + Math.PI / 2, r.range(-.15, .15), C(tint).multiplyScalar(r.range(.8, 1.1))); leafCard(m, p.clone().setY(p.y + h * .55), h * .55, an, r.range(-.3, .3), C(tint).multiplyScalar(r.range(.7, 1))); if (i % 2) leafCard(m, p.clone().setY(p.y + h * .95), .45, an, 1.35, C(tint)) } }

/* ================= walls with real openings ================= */
export type Hole = { u0: number; u1: number; y0: number; y1: number; d: number; arch?: boolean; fill: (f: Frame, h: Hole) => void }
/** A wall with real openings: windows and shutters sit back in the wall and catch shadow. */
export function wall(k: Kit, f: Frame, mat: MatName, u0: number, u1: number, y0: number, y1: number, col: THREE.Color, holes: Hole[] = []) {
  const b = k.get(mat), us = [u0, u1], ys = [y0, y1], brick = mat === 'brick' || mat === 'stone' || mat === 'weave' ? 2 : 4
  holes = holes.filter(h => h.u1 - h.u0 > .25 && h.u0 >= u0 - .001 && h.u1 <= u1 + .001 && h.y1 <= y1 + .001)
  for (const h of holes) { us.push(h.u0, h.u1); ys.push(h.y0, h.y1) }
  const U = [...new Set(us)].sort((a, c) => a - c), Y = [...new Set(ys)].sort((a, c) => a - c), H = y1 - y0, V = (y: number) => brick === 2 ? (y - y0) / 2 : (y - y0) / H
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
    const mu = (U[i] + U[i + 1]) / 2, my = (Y[j] + Y[j + 1]) / 2
    if (holes.some(h => mu > h.u0 && mu < h.u1 && my > h.y0 && my < h.y1)) continue
    b.quad(f.p(U[i], Y[j], 0), f.p(U[i + 1], Y[j], 0), f.p(U[i + 1], Y[j + 1], 0), f.p(U[i], Y[j + 1], 0), [U[i] / brick, V(Y[j]), U[i + 1] / brick, V(Y[j + 1])], col)
  }
  const dark = col.clone().multiplyScalar(.72)
  for (const h of holes) {
    const d = -h.d, R = (h.u1 - h.u0) / 2, m = (h.u0 + h.u1) / 2, ya = h.arch ? h.y1 - R : h.y1
    b.quad(f.p(h.u0, h.y0, 0), f.p(h.u0, h.y0, d), f.p(h.u0, ya, d), f.p(h.u0, ya, 0), [0, .3, .1, .8], dark)
    b.quad(f.p(h.u1, h.y0, d), f.p(h.u1, h.y0, 0), f.p(h.u1, ya, 0), f.p(h.u1, ya, d), [0, .3, .1, .8], dark)
    if (h.arch) for (let i = 0; i < 8; i++) { const P = (q: number): [number, number] => { const t = Math.PI - (q / 8) * Math.PI; return [m + Math.cos(t) * R, ya + Math.sin(t) * R] }, [a0, b0] = P(i), [a1, b1] = P(i + 1), cu = i < 4 ? h.u0 : h.u1; b.tri(f.p(cu, h.y1, 0), f.p(a0, b0, 0), f.p(a1, b1, 0), [0, .8], [0, .6], [.2, .6], col); b.quad(f.p(a0, b0, d), f.p(a1, b1, d), f.p(a1, b1, 0), f.p(a0, b0, 0), [0, .3, 1, .4], dark) }
    else b.quad(f.p(h.u0, h.y1, d), f.p(h.u1, h.y1, d), f.p(h.u1, h.y1, 0), f.p(h.u0, h.y1, 0), [0, .3, 1, .4], dark)
    b.quad(f.p(h.u0, h.y0, 0), f.p(h.u1, h.y0, 0), f.p(h.u1, h.y0, d), f.p(h.u0, h.y0, d), [0, .3, 1, .4], col)
    h.fill(f, h)
  }
}
const panel = (k: Kit, m: MatName, f: Frame, h: Hole, d: number, c: THREE.Color, su = 1, sv = 1) => plate(k, m, f, h.u0, h.u1, h.y0, h.y1, d, [0, 0, su, sv], c)
export const hole = (u0: number, u1: number, y0: number, y1: number, d: number, fill: Hole['fill'], arch = false): Hole => ({ u0, u1, y0, y1, d, fill, arch })
export function windowFill(k: Kit, r: Rng, fr: THREE.Color, panes: number, transom = false, bars = false) {
  const lit = r.chance(.5)
  return (f: Frame, h: Hole) => {
    const d = -h.d; panel(k, lit ? 'glassLit' : 'glass', f, h, d, W, panes)
    const b = k.fine.get('flat'), t = .055, y1 = h.arch ? h.y1 - (h.u1 - h.u0) * .1 : h.y1
    box(b, f, h.u0, h.u1, h.y0, h.y0 + t, d, d + .06, fr); box(b, f, h.u0, h.u1, h.y1 - t, h.y1, d, d + .06, fr)
    for (let i = 0; i <= panes; i++) { const u = h.u0 + ((h.u1 - h.u0 - t) * i) / panes; box(b, f, u, u + t, h.y0, y1, d, d + .06, fr, 1, false) }
    if (transom) box(b, f, h.u0, h.u1, h.y1 - .5, h.y1 - .45, d, d + .06, fr)
    if (bars) for (let y = h.y0 + .15; y < h.y1 - .05; y += .2) box(b, f, h.u0, h.u1, y, y + .02, -.05, -.03, fr, 1, false)
  }
}
const shutterFill = (k: Kit, col: THREE.Color, lift = 0) => (f: Frame, h: Hole) => { const y = lerp(h.y0, h.y1 - .3, lift); plate(k, 'shutter', f, h.u0, h.u1, y, h.y1, -h.d, [0, 0, (h.u1 - h.u0) / 1.6, (h.y1 - y) / 1.6], col); cube(k, 'metal', f, h.u0, h.u1, h.y1 - .28, h.y1, -h.d, -h.d + .2, col.clone().multiplyScalar(.75)); if (lift) cube(k, 'metal', f, h.u0, h.u1, y, y + .07, -h.d - .02, -h.d + .05, STEEL) }
export const matFill = (k: Kit, m: MatName, c: THREE.Color, n = 1, v = 1) => (f: Frame, h: Hole) => panel(k, m, f, h, -h.d, c, n, v)
/** Panel door with rails, handle and a small light above. */
export const doorFill = (k: Kit, c: THREE.Color, leaves = 1) => (f: Frame, h: Hole) => {
  const d = -h.d, w = (h.u1 - h.u0) / leaves; panel(k, 'wood', f, h, d, c, leaves, 1.4); const s = k.fine, dk = c.clone().multiplyScalar(.7)
  for (let i = 0; i < leaves; i++) { const a = h.u0 + i * w; for (const [y0, y1] of [[.12, .85], [1, h.y1 - h.y0 - .15]]) { cube(s, 'flat', f, a + .1, a + w - .1, h.y0 + y0, h.y0 + y0 + .03, d, d + .025, dk); cube(s, 'flat', f, a + .1, a + w - .1, h.y0 + y1 - .03, h.y0 + y1, d, d + .025, dk) } cube(s, 'metal', f, a + (i ? .06 : w - .12), a + (i ? .12 : w - .06), h.y0 + .92, h.y0 + 1.04, d, d + .06, C('#c9b26a')) }
}
/** Wooden shutter leaves folded open against the wall on both sides of a window. */
function openLeaves(k: Kit, f: Frame, h: Hole, c: THREE.Color) { const w = (h.u1 - h.u0) / 2; for (const [a, b] of [[h.u0 - w - .02, h.u0 - .02], [h.u1 + .02, h.u1 + w + .02]]) { cube(k, 'louver', f, a, b, h.y0, h.y1 - (h.arch ? w : 0), .02, .07, c) } }

/* ================= shop contents ================= */
export type Goods = 'clothes' | 'batik' | 'snacks' | 'fruit' | 'food' | 'coffee' | 'phones' | 'hardware' | 'pharmacy' | 'salon' | 'photo' | 'paper' | 'fabric' | 'bakery' | 'workshop' | 'electric' | 'shoes' | 'flowers' | 'gold' | 'toys' | 'frames' | 'hotel' | 'bikes' | 'herbs' | 'milk' | 'laundry' | 'grocery'
const ROOM: Record<Goods, Room> = { clothes: 'clothes', batik: 'folded', snacks: 'snacks', fruit: 'fruit', food: 'kitchen', coffee: 'lobby', phones: 'phones', hardware: 'hardware', pharmacy: 'pharmacy', salon: 'salon', photo: 'frames', paper: 'paper', fabric: 'fabric', bakery: 'bakery', workshop: 'workshop', electric: 'electric', shoes: 'shoes', flowers: 'flowers', gold: 'gold', toys: 'toys', frames: 'frames', hotel: 'lobby', bikes: 'workshop', herbs: 'pharmacy', milk: 'kitchen', laundry: 'folded', grocery: 'snacks' }
export function crate(k: Kit, r: Rng, f: Frame, u: number, y: number, d: number, col = r.pick(FRUIT), n = r.int(1, 2)) {
  for (let i = 0; i < n; i++) cube(k, 'wood', f, u, u + .56, y + i * .3, y + i * .3 + .27, d, d + .38, C('#d9b88c'), 1.5)
  heap(k, r, f, u + .28, y + n * .3 - .03, d + .19, .22, .14, col, 4, 3)
}
function heap(k: Kit, r: Rng, f: Frame, u: number, y: number, d: number, hw: number, hd: number, col: string, n = 4, m = 3, R = .066) { const b = k.get('flat'); for (let a = 0; a < n; a++) for (let q = 0; q < m; q++) { const e = 1 - Math.abs((a + .5) / n - .5) - Math.abs((q + .5) / m - .5); blob(b, f.p(u - hw + ((a + .5) / n) * 2 * hw, y + e * .09, d - hd + ((q + .5) / m) * 2 * hd), R, C(col).multiplyScalar(r.range(.8, 1.15))) } }
export function stool(k: Kit, f: Frame, u: number, d: number, c: string, h = .42) { post(k, 'flat', f, u, 0, h, d, .19, C(c), 7, true, .14) }
export function table(k: Kit, r: Rng, f: Frame, u: number, d: number, w = 1.2, t = .66, cloth?: string, set = true) {
  const s = k; cube(s, cloth ? 'tarp' : 'wood', f, u - w / 2, u + w / 2, .7, .74, d - t / 2, d + t / 2, C(cloth ?? '#ffffff')); for (const a of [-1, 1]) for (const b of [-1, 1]) cube(s, 'flat', f, u + a * (w / 2 - .07) - .025, u + a * (w / 2 - .07) + .025, 0, .7, d + b * (t / 2 - .07) - .025, d + b * (t / 2 - .07) + .025, C('#5b4635'), 1)
  if (set) { post(s, 'flat', f, u - .1, .74, .92, d, .03, C(r.pick(['#c8372c', '#e0b030'])), 5, true); post(s, 'flat', f, u + .05, .74, .88, d + .05, .035, C('#e9e6da'), 5, true); cube(s, 'flat', f, u + .2, u + .34, .74, .84, d - .08, d + .02, C('#5c97b5')) }
}
export function bench(k: Kit, f: Frame, u0: number, u1: number, d: number, c = '#b98a58') { cube(k, 'wood', f, u0, u1, .42, .47, d - .16, d + .16, C(c)); for (const u of [u0 + .1, u1 - .15]) cube(k, 'wood', f, u, u + .06, 0, .42, d - .13, d + .13, C(c)) }
/** One piece of clothing hanging from a rail or line: shirt, trousers, sarong or towel. P gives a point from (across, down, out). */
function cloth(b: Batch, P: (u: number, v: number, o: number) => V3, w: number, h: number, kind: number, c: THREE.Color, o = 0) {
  const q = (p: [number, number][], uv: UV = [0, 0, 1, 1]) => two(b, P(p[0][0], p[0][1], o), P(p[1][0], p[1][1], o), P(p[2][0], p[2][1], 0), P(p[3][0], p[3][1], 0), c, uv, .82)
  if (kind === 0) { const H = Math.min(h, w * 1.45), s = w * .3; q([[-s, H], [s, H], [s, .02], [-s, .02]]); q([[-w * .56, H * .34], [-w * .42, H * .44], [-s, .1], [-s, .01]]); q([[w * .42, H * .44], [w * .56, H * .34], [s, .01], [s, .1]]) }
  else if (kind === 1) { const s = w * .3; q([[-s, h * .3], [s, h * .3], [s * .92, 0], [-s * .92, 0]]); q([[-s * 1.08, h], [-s * .2, h], [-s * .02, h * .3], [-s, h * .3]]); q([[s * .2, h], [s * 1.08, h], [s, h * .3], [s * .02, h * .3]]) }
  else q([[-w * .48, h], [w * .48, h * .97], [w * .5, 0], [-w * .5, 0]])
}
function garment(k: Kit, f: Frame, u: number, y: number, d: number, w: number, h: number, c: THREE.Color, kind = 0) { cloth(k.get('flat'), (a, v, o) => f.p(u + a, y - v, d + o), w * 1.25, h, kind, c); tube(k.get('flat'), f.p(u, y, d), f.p(u, y + .07, d), .008, .008, STEEL, 3) }
const RAGS = ['#f2efe6', '#e8e4da', '#27406b', '#1f2a3a', '#a3302f', '#c9502f', '#e0b84a', '#4a7a52', '#7fa8c4', '#d98aa4', '#6b4a7a', '#8a6a48', '#c9c2b4', '#3f8f8a', '#e8d8b0', '#b8c98a']
const rag = (r: Rng) => C(r.pick(RAGS)).multiplyScalar(r.range(.85, 1.08))
const dish = (k: Kit, f: Frame, u: number, y: number, d: number, R: number, c: THREE.Color) => tube(k.get('metal'), f.p(u, y, d), f.p(u, y + .09, d), R * .7, R, c, 8)
/** The things you see inside and just in front of an open shop. y = 0 is the shop floor, d = 0 the shop front. */
export function stock(k: Kit, r: Rng, f: Frame, u0: number, u1: number, top: number, kind: Goods) {
  const w = u1 - u0, m = (u0 + u1) / 2, fl = k.get('flat'), each = (step: number, go: (u: number, i: number) => void, pad = .25) => { const n = Math.max(1, Math.floor((w - pad * 2) / step)); for (let i = 0; i < n; i++) go(u0 + pad + ((i + .5) * (w - pad * 2)) / n, i) }
  const counter = (a: number, b: number, d: number, c: string, glass = false) => { cube(k, 'wood', f, a, b, 0, glass ? .5 : .92, d - .28, d + .28, C(c)); if (glass) { cube(k, 'flat', f, a, b, .5, .53, d - .28, d + .28, C('#f4f1e6')); plate(k, 'pane', f, a, b, .53, .98, d + .28); cube(k, 'flat', f, a, b, .98, 1.01, d - .28, d + .29, C('#cfd8da')) } }
  const seller = (u: number, d: number) => { cube(k, 'flat', f, u - .16, u + .16, 0, .46, d - .16, d + .16, C('#7a4a2c')) }
  switch (kind) {
    case 'clothes': case 'laundry': {
      for (const d of [-.45, -1.7]) { const a = u0 + .35, b = u1 - .35; tube(k.get('metal'), f.p(a, 1.45, d), f.p(b, 1.45, d), .018, .018, STEEL, 4); for (const u of [a, b]) post(k, 'metal', f, u, 0, 1.45, d, .018, STEEL, 4); if (d < -1 || kind === 'clothes') for (let u = a + .15; u < b - .1; u += r.range(.13, .2)) garment(k, sub(f, u, 0, d, r.range(.9, 1.3)), 0, 1.42, 0, r.range(.4, .5), r.range(.7, 1.05), rag(r)) }
      if (kind === 'clothes') each(.62, u => garment(k, f, u, top - .12, .12, .5, r.range(.6, .8), rag(r)), .1)
      else { for (const u of [u0 + .7, u0 + 1.6]) if (u < u1 - .4) { cube(k, 'flat', f, u - .34, u + .34, 0, .95, -2.9, -2.3, C('#eef0ee')); ring(fl, f, u, .5, -2.28, .2, .03, C('#59646b'), 10) } counter(m, u1 - .2, -.9, '#8fb0c8'); for (let i = 0; i < 4; i++) cube(k, 'flat', f, m + .2 + i * .42, m + .55 + i * .42, .94, 1.12, -1.05, -.75, rag(r)) }
      break }
    case 'batik': counter(u0 + .2, u1 - .9, -1.1, '#7a4a28'); each(.5, u => { for (let q = 0; q < 3; q++) cube(k, 'flat', f, u - .2, u + .2, .93 + q * .06, .98 + q * .06, -1.3, -.95, C(r.pick(['#5a2f1c', '#8c5a2b', '#223a5c', '#7d1f2a', '#caa65a', '#2f4a3a']))) }, .4); for (const u of [u0 + .5, u1 - .5]) { post(k, 'flat', f, u, 0, .75, -.2, .025, INK, 5); post(k, 'flat', f, u, .75, 1.35, -.2, .15, C(r.pick(['#8a4a22', '#27406b', '#a3302f'])), 8, true, .19); blob(fl, f.p(u, 1.45, -.2), .1, C('#c99b74')); garment(k, sub(f, u, 0, -.02), 0, 1.3, 0, .5, .75, C(r.pick(['#8a4a22', '#27406b', '#a3302f']))) } break
    case 'snacks': case 'grocery': {
      const hue = [4, 24, 44, 96, 130, 205, 330]
      each(1.15, u => { for (let t = 0; t < 3; t++) { cube(k, 'wood', f, u - .52, u + .52, 0, .32 + t * .26, -.55 - t * .34, -.24 - t * .34, C('#c9a06a')); for (let q = 0; q < 5; q++) { const h = r.pick(hue), c = C(`hsl(${h},${r.int(60, 88)}%,${r.int(42, 60)}%)`); cube(k, 'flat', f, u - .5 + q * .205, u - .31 + q * .205, .32 + t * .26, .32 + t * .26 + r.range(.14, .24), -.48 - t * .34, -.34 - t * .34, c) } } }, .2)
      each(.36, u => { for (let q = 0; q < 4; q++) cube(k, 'flat', f, u - .1, u + .1, top - .32 - q * .2, top - .16 - q * .2, .02, .05, C(`hsl(${r.pick(hue)},80%,55%)`)) }, .1); counter(u1 - 1.5, u1 - .3, -2.2, '#b5894f')
      if (kind === 'grocery') { for (let i = 0; i < 3; i++) { post(k, 'flat', f, u0 + .35 + i * .36, 0, .5, .3, .15, C(['#4f9a48', '#58a852', '#4a9a86'][i]), 8, true, .13); post(k, 'metal', f, u0 + .35 + i * .36, .5, .6, .3, .06, STEEL, 6, true) } for (let i = 0; i < 2; i++) { post(k, 'flat', f, u1 - .4 - i * .36, 0, .4, .3, .14, C('#a9cfe2'), 8, true, .14); post(k, 'flat', f, u1 - .4 - i * .36, .4, .5, .3, .05, C('#3f78a8'), 6, true) } }
      break }
    case 'fruit': each(.6, (u, i) => { for (let t = 0; t < 2; t++) crate(k, r, f, u - .28, t * .28, -.35 - t * .42, FRUIT[(i * 2 + t * 3) % FRUIT.length], 1 + t) ; if (i % 2 === 0) for (let q = 0; q < 6; q++) tube(fl, f.p(u, top - .45, .05), f.p(u - .16 + q * .065, top - .78, .1 + (q % 2) * .08), .03, .022, C('#e6c43a'), 4) }, .15); crate(k, r, f, u0 + .1, 0, .12, '#c02c1f', 1); crate(k, r, f, u1 - .7, 0, .12, '#e58a21', 2); counter(m - .5, m + .6, -2, '#8f6a3c'); dish(k, f, m, .95, -2, .16, STEEL); break
    case 'food': counter(u0 + .15, u0 + Math.min(2.1, w * .5), -.45, '#3f7f8d', true); for (let i = 0; i < 4; i++) dish(k, f, u0 + .4 + i * .42, 1.02, -.45, .15, C(r.pick(['#d8d3c4', '#c98a3a', '#b9402a', '#6d8a3a']))); each(1.7, (u, i) => { if (u < u0 + Math.min(2.3, w * .52) && i === 0) return; table(k, r, sub(f, u, 0, -1.6), 0, 0, 1.3, .7, r.pick([undefined, '#c8e0c0', '#ffd9a0'])); for (const [a, b] of [[-.35, .55], [.35, .55], [-.35, -.55], [.35, -.55]]) stool(k, sub(f, u, 0, -1.6), a, b, r.pick(['#d8392e', '#2f74bd', '#3d9c55'])) }, .3); break
    case 'coffee': counter(u0 + .2, u0 + w * .5, -1.8, '#5b3a22'); post(k, 'metal', f, u0 + .6, .94, 1.5, -1.8, .2, C('#a8552c'), 9, true); for (let i = 0; i < 5; i++) post(k, 'pane', f, u0 + 1.1 + i * .2, .94, 1.2, -1.75, .07, C('#7a4a22'), 6, true); each(1.6, u => { table(k, r, sub(f, u, 0, -.55), 0, 0, .7, .7); for (const a of [-.6, .6]) cube(k, 'wood', sub(f, u, 0, -.55), a - .18, a + .18, 0, .44, -.18, .18, C('#6b4628')) }, .3); for (let i = 0; i < 3; i++) { cube(k, 'weave', f, u1 - .8, u1 - .3, i * .32, i * .32 + .3, -2.7, -2.1, C('#e2cfa2')) } break
    case 'phones': counter(u0 + .2, u1 - .2, -.7, '#e6edf2', true); for (let u = u0 + .4; u < u1 - .4; u += .19) cube(k, 'flat', f, u, u + .1, .54, .72, -.7, -.67, C(r.pick(['#15171b', '#27456f', '#d9dde0', '#7a2f58']))); each(1.2, u => plate(k, 'signLit', f, u - .4, u + .4, 1.7, 2.3, -2.9, k.board('PAKET DATA', 'neon', 1.5, r.pick(['#1b2f66', '#5a1840', '#0f4a4a']), '#ffe27a', 'ISI ULANG 24 JAM'))); seller(m, -1.6); break
    case 'hardware': each(.42, (u, i) => { const c = C(['#d6452f', '#2f6db0', '#e3b32e', '#3f8f5a'][i % 4]); post(k, 'flat', f, u, top - .55, top - .25, .1, .1, c, 7, false, .15) }, .15); for (let i = 0; i < 7; i++) tube(fl, f.p(u0 + .2 + i * .06, 0, -.5), f.p(u0 + .12 + i * .05, 2.3, -.9), .025, .025, C(i % 2 ? '#d9d9d4' : '#c98f3a'), 5); each(.45, u => { const n = r.int(1, 3); for (let q = 0; q < n; q++) post(k, 'metal', f, u, q * .24, q * .24 + .22, -.5, .13, C(r.pick(['#e8e4d8', '#4a7aa5', '#c9502f'])), 8, true) }, .7); for (let i = 0; i < 4; i++) ring(fl, f, u1 - .45, .3 + i * .05, -.2 + i * .07, .26, .03, C('#3f8f5a'), 10); for (let i = 0; i < 4; i++) cube(k, 'weave', f, u1 - 1.6, u1 - 1, i * .17, i * .17 + .16, -.6, -.15, C('#d9d6cc')); counter(m - 1, m + .4, -2, '#8a8d8c'); break
    case 'pharmacy': counter(u0 + .2, u1 - .2, -1.1, '#dfeeea', true); each(.24, u => cube(k, 'flat', f, u - .08, u + .08, .54, .68, -1.1, -.95, C(r.pick(['#fff', '#c2332c', '#2d6fa8', '#7fc098']))), .3); for (let i = 0; i < 3; i++) cube(k, 'flat', f, u0 + .4 + i * .5, u0 + .85 + i * .5, 0, .44, -.45, -.1, C('#4f8f9d')); break
    case 'salon': each(1.4, u => { const g = sub(f, u, 0, -1.4); cube(k, 'flat', g, -.27, .27, .4, .52, -.27, .27, C('#7a2f48')); cube(k, 'flat', g, -.27, .27, .52, 1.1, .2, .29, C('#7a2f48')); post(k, 'metal', g, 0, 0, .4, 0, .05, STEEL, 6); post(k, 'metal', g, 0, 0, .04, 0, .24, STEEL, 9, true) }, .3); break
    case 'photo': case 'frames': each(.75, (u, i) => { const h = r.range(.6, 1), y = i % 2 ? 0 : .95, c = C(r.pick(['#8a5a2a', '#caa24a', '#2d2926', '#f0ead9'])); if (y) cube(k, 'wood', f, u - .4, u + .4, 0, y, -.7, -.2, C('#a07a50')); cube(k, 'flat', f, u - .3, u + .3, y, y + h, -.35, -.3, c); plate(k, 'room', f, u - .25, u + .25, y + .05, y + h - .05, -.29, roomUV('frames', .1 * (i % 6), .1 * (i % 6) + .1)) }, .2); counter(u0 + .4, m, -1.9, '#9a7550'); break
    case 'paper': cube(k, 'flat', f, u0 + .4, u0 + 1.4, 0, 1, -1.2, -.6, C('#d9dcd6')); cube(k, 'flat', f, u0 + .5, u0 + 1.3, 1, 1.08, -1.15, -.65, C('#555b60')); counter(u0 + 1.7, u1 - .3, -.8, '#6d8fa8', true); for (let u = u0 + 1.9; u < u1 - .5; u += .16) cube(k, 'flat', f, u, u + .12, .54, .8, -.8, -.75, rag(r)); break
    case 'fabric': counter(u0 + .3, u1 - .3, -1, '#b08a5a'); each(.3, (u, i) => { const c = rag(r); tube(fl, f.p(u, .98 + (i % 2) * .14, -1.3), f.p(u, .98 + (i % 2) * .14, -.6), .085, .085, c, 7, true); post(k, 'flat', f, u, 0, r.range(1.1, 1.6), -.25, .075, rag(r), 7, true) }, .2); break
    case 'bakery': for (const y of [0, .62]) { cube(k, 'wood', f, u0 + .2, u1 - .2, y, y + .08, -.75, -.15, C('#d9b07a')); each(.27, u => { blob(fl, f.p(u, y + .09, -.3), .1, C(r.pick(['#c98a45', '#a8622c', '#e2b26a']))); blob(fl, f.p(u, y + .09, -.55), .1, C(r.pick(['#d8a05a', '#b57238', '#f0d8a0']))) }, .3) } plate(k, 'pane', f, u0 + .2, u1 - .2, 0, 1.25, -.13); cube(k, 'flat', f, u0 + .2, u1 - .2, 1.25, 1.3, -.78, -.12, C('#7a4a28')); break
    case 'workshop': { for (let q = 0; q < 2; q++) for (let i = 0; i < 4; i++) tube(fl, f.p(u0 + .45 + q * .66, i * .13, -.35), f.p(u0 + .45 + q * .66, i * .13 + .12, -.35), .3, .3, INK, 11, true); cube(k, 'metal', f, m - .2, m + .5, .38, .46, -2.2, -.5, C('#b43a2a')); for (const d of [-2, -.8]) cube(k, 'metal', f, m + .05, m + .25, 0, .38, d - .1, d + .1, INK); tube(k.get('metal'), f.p(u1 - .9, .38, -.7), f.p(u1 - .2, .38, -.7), .22, .22, C('#c8402c'), 9, true); cube(k, 'metal', f, u1 - .75, u1 - .4, .58, .82, -.8, -.6, INK); for (let i = 0; i < 6; i++) cube(k, 'flat', f, u0 + .3 + i * .16, u0 + .42 + i * .16, 1.2, 1.42, -2.8, -2.7, C(r.pick(['#d8382c', '#e9b62e', '#2f6db0']))); break }
    case 'electric': each(.75, (u, i) => { if (i % 2) { cube(k, 'flat', f, u - .33, u + .33, .7, 1.15, -.6, -.5, INK); plate(k, 'glassLit', f, u - .29, u + .29, .74, 1.11, -.49); cube(k, 'wood', f, u - .36, u + .36, 0, .7, -.85, -.3, C('#8f7a5c')) } else { post(k, 'flat', f, u, 0, .9, -.45, .025, C('#dfe3e4'), 5); post(k, 'flat', f, u, 0, .04, -.45, .2, C('#dfe3e4'), 9, true); for (const R of [.08, .16, .24]) ring(fl, f, u, 1.1, -.42, R, .012, C('#3f6f9c'), 10) } }, .2); for (let i = 0; i < 3; i++) cube(k, 'wood', f, u1 - .85, u1 - .25, i * .5, i * .5 + .48, -1.7, -1.1, C('#cda673')); break
    case 'shoes': for (let t = 0; t < 4; t++) { cube(k, 'wood', f, u0 + .2, u1 - .2, t * .36, t * .36 + .04, -.4 - t * .26, -.12 - t * .26, C('#d9c3a0')); each(.3, u => { const c = rag(r); for (const o of [-.06, .06]) { cube(k, 'flat', f, u + o - .045, u + o + .045, t * .36 + .04, t * .36 + .08, -.38 - t * .26, -.14 - t * .26, C('#efece2')); cube(k, 'flat', f, u + o - .045, u + o + .045, t * .36 + .08, t * .36 + .13, -.34 - t * .26, -.22 - t * .26, c) } }, .25) } break
    case 'flowers': each(.46, (u, i) => { for (const d of [.25, -.35, -.95]) { const h = .32 + (d < 0 ? .22 : 0) + (d < -.5 ? .2 : 0); post(k, 'flat', f, u, 0, h, d, .13, C(r.pick(['#3b7f9a', '#d8d4c8', '#6d9b4c', '#c96f3a'])), 7, false, .17); const o = f.p(u, h, d), c = ['#d9304a', '#f3c93a', '#f7f2e6', '#e77fb0', '#e8722a', '#9a5cc0'][(i + Math.round(d * 2) + 6) % 6]; for (let q = 0; q < 7; q++) blob(fl, v3(o.x + r.range(-.16, .16), o.y + r.range(.12, .36), o.z + r.range(-.16, .16)), .06, C(c)); leafCard(k.get('leaf'), v3(o.x, o.y + .12, o.z), .2, r.range(0, 3), 0, C('#8fbf63')) } }, .1); break
    case 'gold': counter(u0 + .15, u1 - .15, -.6, '#8c1c2a', true); each(.3, u => { cube(k, 'flat', f, u - .12, u + .12, .54, .6, -.75, -.45, C('#a81e30')); ring(k.get('metal'), f, u, .7, -.5, .06, .012, C('#ffcf4a'), 8) }, .3); cube(k, 'metal', f, u0 + .15, u1 - .15, 1.02, 1.05, -.88, -.3, C('#d8a93a')); for (let u = u0 + .2; u < u1; u += .14) cube(k, 'metal', f, u, u + .015, 1.05, top, -.34, -.32, C('#d8b45a'), 1); break
    case 'toys': each(.4, u => { for (let q = 0; q < 3; q++) ball(fl, f.p(u + r.range(-.08, .08), top - .35 - q * .27, .12 + r.range(-.05, .1)), r.range(.11, .16), C(r.pick(['#e0362c', '#f2c22e', '#2f9a52', '#2f74c4', '#e06fae'])), 7) }, .1); each(.42, u => { const n = r.int(3, 7), c = C(r.pick(['#e0508a', '#2f9ac4', '#f0b02e', '#57b05a', '#e8e4d8'])); for (let q = 0; q < n; q++) post(k, 'flat', f, u, q * .07, q * .07 + .2, -.4, .13, c, 8, false, .18) }, .2); for (let i = 0; i < 5; i++) { post(k, 'flat', f, u1 - .3 - i * .09, 0, 1.3, .08, .015, C('#d9b98a'), 4); cube(k, 'flat', f, u1 - .36 - i * .09, u1 - .25 - i * .09, 1.3, 1.55, .05, .11, C(r.pick(['#e0362c', '#2f9a52', '#2f74c4']))) } break
    case 'hotel': counter(m - 1, m + 1, -2.4, '#6b4326'); for (const u of [u0 + .7, u1 - .7]) { cube(k, 'flat', f, u - .5, u + .5, .15, .42, -1.3, -.6, C('#8f3a34')); cube(k, 'flat', f, u - .5, u + .5, .42, .85, -1.42, -1.25, C('#8f3a34')) } plantPot(k, r, f, u0 + .3, 0, -.25, .8); plantPot(k, r, f, u1 - .3, 0, -.25, .8); break
    case 'bikes': each(1.15, (u, i) => bicycle(k, sub(f, u, 0, i % 2 ? -1.1 : .1, 1.25 + r.range(-.1, .1)), r.pick(['#2b2d30', '#7a1f22', '#1f4a3a', '#2f5f8f'])), .2); each(.62, u => ring(fl, f, u, top - .5, -.2, .29, .022, INK, 14), .2); break
    case 'herbs': counter(u0 + .2, u1 - .2, -.6, '#6b4a2a'); each(.24, (u, i) => { post(k, 'pane', f, u, .94, 1.2, -.6, .085, W, 7, true); post(k, 'flat', f, u, .94, 1.1, -.6, .075, C(['#c98a2a', '#7a5a2a', '#a8402a', '#6d8a3a', '#e0c67a'][i % 5]), 7, true); post(k, 'flat', f, u, 1.2, 1.25, -.6, .06, C('#a8392c'), 6, true) }, .3); each(.7, u => { cube(k, 'weave', f, u - .25, u + .25, 0, .35, -.05, .35, C('#e4cf9c')); heap(k, r, f, u, .33, .15, .2, .16, r.pick(['#c98f3a', '#8a5a2c', '#b7a04a']), 3, 3) }, .3); break
    case 'milk': counter(u0 + .2, u1 - .2, -1.2, '#e9f0f2'); each(.7, u => stool(k, f, u, -.4, '#3f8fb0', .62), .3); for (let i = 0; i < 3; i++) { post(k, 'metal', f, u0 + .5 + i * .42, .92, 1.3, -1.2, .14, C('#d9dee0'), 9); post(k, 'metal', f, u0 + .5 + i * .42, 1.3, 1.42, -1.2, .14, C('#d9dee0'), 9, true, .08) } break
  }
}
/** Room behind an open front: back wall picture that fits the trade, tiled floor, ceiling lamp, then the goods. */
export function shopRoom(k: Kit, r: Rng, kind: Goods, D = 3.2, tint = W) {
  return (f: Frame, h: Hole) => {
    const w = h.u1 - h.u0, n = Math.max(1, Math.round(w / 4.2)), room = ROOM[kind], p = k.get('flat'), g = new Frame(f.p(0, h.y0, 0), f.r, f.n), T = h.y1 - h.y0
    for (let i = 0; i < n; i++) { const a = w / n < 3.4 ? .02 : 0; plate(k, 'room', f, h.u0 + (w * i) / n, h.u0 + (w * (i + 1)) / n, h.y0, h.y1, -D, i % 2 ? [roomUV(room)[2], roomUV(room)[1], roomUV(room)[0], roomUV(room)[3]] : roomUV(room, a, a + Math.min(1 - a, (w / n) / 3.6))) }
    for (const s of [0, 1]) { const u = s ? h.u1 : h.u0, A = (y: number, d: number) => f.p(u, y, d), q = (m: MatName, y0: number, y1: number, uv: UV, c: THREE.Color) => s ? k.get(m).quad(A(y0, -D), A(y0, -h.d), A(y1, -h.d), A(y1, -D), uv, c) : k.get(m).quad(A(y0, -h.d), A(y0, -D), A(y1, -D), A(y1, -h.d), uv, c); const [x0, v0, x1, v1] = roomUV(room, .04 + s * .1, .04 + s * .1 + Math.min(.84, D / 3.8)); q('room', h.y0, h.y1, s ? [x0, v0, x1, v1] : [x1, v0, x0, v1], C('#ded6ca')) }
    k.get('ceramic').quad(f.p(h.u0, h.y0 + .01, 0), f.p(h.u1, h.y0 + .01, 0), f.p(h.u1, h.y0 + .01, -D), f.p(h.u0, h.y0 + .01, -D), [0, 0, w / 1.6, D / 1.6], tint)
    p.quad(f.p(h.u0, h.y1 - .01, -D), f.p(h.u1, h.y1 - .01, -D), f.p(h.u1, h.y1 - .01, 0), f.p(h.u0, h.y1 - .01, 0), [0, .4, 1, .8], tint)
    for (let i = 0; i < n; i++) { const u = h.u0 + (w * (i + .5)) / n; cube(k, 'lamp', f, u - .5, u + .5, h.y1 - .1, h.y1 - .05, -1.5, -1.42) }
    stock(k.fine, r, g, h.u0, h.u1, T, kind)
  }
}

/* ================= parts on buildings and in yards ================= */
type Cover = 'none' | 'zinc' | 'tarp' | 'slab' | 'tile' | 'stripe'
export function awning(k: Kit, f: Frame, u0: number, u1: number, y: number, kind: Cover, col: string, D = 1.6, drop = .4, legs = false) {
  if (kind === 'none') return; const w = u1 - u0, c = C(col), n = f
  if (kind === 'slab') { cube(k, 'concrete', n, u0, u1, y - .08, y + .1, 0, D * .8, c, .4); return }
  const m: MatName = kind === 'zinc' ? 'zinc' : kind === 'tile' ? 'tile' : 'tarp', b = k.get(m), a = n.p(u0, y, .02), e = n.p(u1, y, .02), g = n.p(u1, y - drop, D), h = n.p(u0, y - drop, D), us = kind === 'tile' ? w / 3 : kind === 'tarp' ? w / 60 : w / 1.5
  b.quad(h, g, e, a, [0, 0, us, kind === 'tile' ? .7 : 1], c); b.quad(g, h, a, e, [0, 0, us, 1], c.clone().multiplyScalar(.55))
  if (kind === 'stripe' || kind === 'tarp') { const h2 = n.p(u0, y - drop - .26, D), g2 = n.p(u1, y - drop - .26, D); two(b, h2, g2, g, h, c, [0, 0, us, .3], .7) }
  const mt = k.fine.get('metal'), gr = C('#6b6e70'); if (kind === 'tile') { cube(k, 'flat', n, u0, u1, y - drop - .07, y - drop + .03, D - .05, D, C('#8a5a3a')) }
  for (let i = 0, q = Math.max(1, Math.round(w / 3)); i <= q; i++) { const u = u0 + .08 + ((w - .16) * i) / q; tube(mt, n.p(u, y - .8, .02), n.p(u, y - drop, D - .05), .02, .02, gr, 4); if (legs) tube(k.get('metal'), n.p(u, 0, D - .05), n.p(u, y - drop, D - .05), .035, .035, gr, 5) }
}
export function railing(k: Kit, f: Frame, u0: number, u1: number, y: number, d: number, col: string, s: number) {
  const c = C(col), b = k.get('flat'); box(b, f, u0, u1, y + .86, y + .93, d - .05, d + .02, c)
  if (s === 0) for (let u = u0; u < u1; u += .17) box(b, f, u, u + .035, y, y + .86, d - .03, d, c, 1, false)
  else if (s === 1) { for (let u = u0 + .1; u < u1; u += .3) tube(k.get('concrete'), f.p(u, y, d - .02), f.p(u, y + .86, d - .02), .075, .05, c, 6) }
  else if (s === 2) { box(b, f, u0, u1, y + .1, y + .14, d - .03, d, c); for (let u = u0; u < u1 - .3; u += .55) { tube(b, f.p(u, y + .12, d), f.p(u + .5, y + .86, d), .016, .016, c, 4); tube(b, f.p(u + .5, y + .12, d), f.p(u, y + .86, d), .016, .016, c, 4) } }
  else { for (const e of [.3, .58]) box(b, f, u0, u1, y + e, y + e + .035, d - .03, d, c); for (let u = u0; u < u1; u += .9) { box(b, f, u, u + .05, y, y + .86, d - .04, d, c); ring(b, f, u + .47, y + .46, d - .015, .13, .012, c, 8) } }
}
export function plantPot(k: Kit, r: Rng, f: Frame, u: number, y: number, d: number, s = r.range(.45, .8), flower = r.chance(.3) ? r.pick(['#d6305a', '#f0b83a', '#f4efe4', '#c05ac0']) : undefined) {
  const p = s * r.range(.28, .36); post(k, 'flat', f, u, y, y + p * 1.5, d, p * .7, C(r.pick(['#a8573a', '#e9e5da', '#2f3336', '#3f7c9a', '#c9a23a', '#7a8a86'])), 7, true, p); const o = f.p(u, y + p * 1.35, d); bush(k, r, o.x, o.y - s * .15, o.z, s * .8, flower)
}
export function ac(k: Kit, f: Frame, u: number, y: number) { const s = k.fine; cube(s, 'flat', f, u, u + .8, y, y + .55, .08, .38, C('#e6e4dc')); cube(s, 'flat', f, u + .08, u + .5, y + .07, y + .48, .38, .39, C('#55595a')); tube(s.get('flat'), f.p(u + .7, y, .1), f.p(u + .7, y - 1.4, .05), .02, .02, C('#d8d5cc'), 4) }
export function laundry(k: Kit, r: Rng, a: V3, c: V3, sag = .12) {
  const b = k.get('flat'), L = a.distanceTo(c), n = v3(-(c.z - a.z) / L, 0, (c.x - a.x) / L); sagLine(b, a, c, sag, .01, C('#dddddd'), 5)
  for (let s = .35; s < L - .45; s += r.range(.42, .78)) { const t = s / L, kind = r.pick([0, 0, 0, 1, 1, 2, 3]), w = kind > 1 ? r.range(.42, .7) : r.range(.44, .58), at = a.clone().lerp(c, t); at.y -= Math.sin(t * Math.PI) * sag; const ux = (c.x - a.x) / L, uz = (c.z - a.z) / L, o = r.range(-.07, .07); cloth(b, (u, v, e) => v3(at.x + ux * u + n.x * e, at.y - v, at.z + uz * u + n.z * e), w, r.range(.55, .95), kind, rag(r), o); if (kind > 1) s += .12 }
}
export function tank(k: Kit, r: Rng, x: number, y: number, z: number, col = r.pick(['#e8792b', '#2d6fae', '#d9d9d4', '#e8792b'])) {
  const c = C(col), b = k.get('flat'), h = r.range(.6, 1.9), m = k.get('metal')
  for (const [a, e] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) tube(m, v3(x + a, y, z + e), v3(x + a, y + h, z + e), .04, .04, C('#777'), 4)
  tube(b, v3(x, y + h, z), v3(x, y + h + 1.25, z), .55, .55, c, 10); tube(b, v3(x, y + h + 1.25, z), v3(x, y + h + 1.5, z), .55, .2, c, 10, true)
  for (let i = 1; i < 4; i++) tube(k.fine.get('flat'), v3(x, y + h + i * .32, z), v3(x, y + h + i * .32 + .05, z), .575, .575, c.clone().multiplyScalar(.8), 10)
}
export function antenna(k: Kit, r: Rng, x: number, y: number, z: number, dishToo = r.chance(.4)) {
  const m = k.fine.get('metal'), c = C('#8d9092'), h = r.range(2, 4.5); tube(m, v3(x, y, z), v3(x, y + h, z), .025, .02, c, 4)
  for (let i = 0; i < 5; i++) tube(m, v3(x - .5 + i * .06, y + h - i * .13, z), v3(x + .5 - i * .06, y + h - i * .13, z), .012, .012, c, 3)
  if (dishToo) { const d = k.get('flat'); for (let i = 0; i < 10; i++) { const a = i * .628, e = a + .628, R = .62, o = v3(x, y + .75, z), P = (t: number) => v3(x + Math.cos(t) * R, y + .98 + Math.sin(t) * R * .8, z + .3 - Math.sin(t) * .3); d.tri(o, P(a), P(e), [0, 0], [1, 0], [1, 1], C('#d9d9d2')); d.tri(o, P(e), P(a), [0, 0], [1, 0], [1, 1], C('#a4a4a0')) } }
}
export function bicycle(k: Kit, f: Frame, col: string) { const b = k.get('flat'), c = C(col), R = .33; for (const u of [-.52, .52]) { ring(b, f, u, R, 0, R, .022, INK, 14); for (let i = 0; i < 4; i++) { const a = i * .785; tube(b, f.p(u + Math.cos(a) * R, R + Math.sin(a) * R, 0), f.p(u - Math.cos(a) * R, R - Math.sin(a) * R, 0), .006, .006, STEEL, 3) } } const P = (u: number, y: number) => f.p(u, y, 0), T = (a: [number, number], e: [number, number], t = .018) => tube(b, P(...a), P(...e), t, t, c, 5); T([-.52, R], [-.08, .3]); T([-.08, .3], [-.2, .82]); T([-.52, R], [-.17, .72]); T([-.17, .72], [.38, .74]); T([-.08, .3], [.38, .68]); T([.52, R], [.36, .92]); tube(b, f.p(.36, .95, -.25), f.p(.36, .95, .25), .014, .014, STEEL, 4); cube(k, 'flat', f, -.34, -.08, .82, .87, -.07, .07, INK) }
export function birdCage(k: Kit, f: Frame, u: number, y: number, d: number, col: string) { const b = k.get('flat'), c = C(col); post(k, 'flat', f, u, y, y + .04, d, .2, c, 9, true); post(k, 'flat', f, u, y + .42, y + .62, d, .2, c, 9, false, .03); for (let i = 0; i < 9; i++) { const a = i * .698; tube(b, f.p(u + Math.cos(a) * .19, y + .04, d + Math.sin(a) * .19), f.p(u + Math.cos(a) * .19, y + .42, d + Math.sin(a) * .19), .008, .008, c, 3) } blob(b, f.p(u, y + .16, d), .05, C('#d8b03a')) }
export function hen(k: Kit, x: number, y: number, z: number, a: number, col: string, s = 1) { const f = stand(x, y, z, a), b = k.get('flat'), c = C(col); const P = (u: number, yy: number, d: number) => f.p(u * s, yy * s, d * s); for (const u of [-.05, .05]) tube(b, P(u, 0, 0), P(u, .15, 0), .008 * s, .01 * s, C('#d9a03a'), 3); blob(b, P(0, .15, 0), .13 * s, c); blob(b, P(0, .17, .07), .1 * s, c); tube(b, P(0, .2, .1), P(0, .36, .15), .05 * s, .04 * s, c, 5); blob(b, P(0, .34, .15), .05 * s, c); b.tri(P(-.01, .36, .19), P(.02, .36, .19), P(0, .35, .24), [0, 0], [1, 0], [0, 1], C('#e0a030')); b.tri(P(0, .4, .11), P(0, .4, .19), P(0, .46, .15), [0, 0], [1, 0], [0, 1], C('#c22a20')); b.tri(P(0, .4, .19), P(0, .4, .11), P(0, .46, .15), [0, 0], [1, 0], [0, 1], C('#c22a20')); for (const t of [-.04, 0, .04]) two(b, P(t, .2, -.08), P(t, .16, -.14), P(t * 2, .34, -.24), P(t * 2, .36, -.18), c.clone().multiplyScalar(.6)) }
export function well(k: Kit, x: number, y: number, z: number, a: number) { const f = stand(x, y, z, a), c = k.get('concrete'); tube(c, f.p(0, 0, 0), f.p(0, .75, 0), .62, .6, C('#c9c4b6'), 12); tube(c, f.p(0, .75, 0), f.p(0, .751, 0), .6, .46, C('#b5b0a2'), 12); tube(k.get('flat'), f.p(0, .55, 0), f.p(0, .56, 0), .5, .01, C('#1c2526'), 10); for (const u of [-.72, .72]) cube(k, 'wood', f, u - .06, u + .06, 0, 1.9, -.06, .06, C('#8f6b45')); tube(k.get('wood'), f.p(-.8, 1.82, 0), f.p(.8, 1.82, 0), .05, .05, C('#a98256'), 6); const g = k.fine; ring(g.get('metal'), f, 0, 1.66, 0, .13, .025, INK, 9); tube(g.get('flat'), f.p(.12, 1.66, 0), f.p(.2, .8, .1), .01, .01, C('#d8d0b8'), 3); post(g, 'flat', f, .2, .76, .98, .1, .09, C('#2f6fae'), 7, false, .12); post(g, 'flat', f, .95, 0, .28, .3, .2, C('#c9402f'), 9, false, .26); for (const s of [-1, 1]) { const A = f.p(-1, 2.05, 0), B = f.p(1, 2.05, 0), D = f.p(1, 1.75, s * .7), E = f.p(-1, 1.75, s * .7); s > 0 ? two(k.get('zinc'), E, D, B, A, W, [0, 0, 2, 1]) : two(k.get('zinc'), D, E, A, B, W, [0, 0, 2, 1]) } }
export function lampGlobe(k: Kit, p: V3, R: number) { ball(k.get('lamp'), p, R, W, 8); k.lamps.push(p.clone().setY(p.y - R - .05)) }

/* ================= roofs ================= */
export function flatRoof(b: Batch, p: P2[], y: number, c: THREE.Color, s = .25) {
  const t = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), [])
  for (const [i, j, k] of t) {
    let A = p[i], B = p[j], D = p[k]; if ((B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0) [B, D] = [D, B]
    b.tri(v3(A[0], y, A[1]), v3(B[0], y, B[1]), v3(D[0], y, D[1]), [A[0] * s, A[1] * s], [B[0] * s, B[1] * s], [D[0] * s, D[1] * s], c)
  }
}
export type RoofOpt = { mat?: 'tile' | 'zinc'; col: string; over?: number; slope?: number; hip?: number; turn?: boolean; gable?: MatName; gableCol?: string; fascia?: string; finial?: boolean }
/** Sloped roof over a box of w x d in a frame (front-left corner at u = 0, d from 0 back to -dep). `turn` puts the gable to the street. Returns the ridge height. */
export function roofBox(k: Kit, f: Frame, u0: number, u1: number, d0: number, d1: number, y: number, o: RoofOpt) {
  const over = o.over ?? .5, sl = o.slope ?? .55, m = o.mat ?? 'tile', b = k.get(m), col = C(o.col), dark = col.clone().multiplyScalar(.45), g = o.gable ?? 'plaster', gc = C(o.gableCol ?? '#e9e2d2'), fa = C(o.fascia ?? '#6a4630')
  // local axes: a = along the ridge, c = across it
  const [a0, a1, c0, c1] = o.turn ? [d1, d0, u0, u1] : [u0, u1, d1, d0], P = (a: number, c: number, yy: number) => o.turn ? f.p(c, yy, a) : f.p(a, yy, c), half = (c1 - c0) / 2, cm = (c0 + c1) / 2, top = y + half * sl, hip = Math.min((o.hip ?? 0) * half, (a1 - a0) / 2 - .05), A0 = a0 - over, A1 = a1 + over, C0 = c0 - over, C1 = c1 + over, e = y - over * sl
  const s = o.turn ? -1 : 1, face = (A: V3, B: V3, D: V3, E: V3) => { if (s < 0) [A, B, D, E] = [B, A, E, D]; const w = A.distanceTo(B), h = A.distanceTo(E); b.quad(A, B, D, E, [0, 0, w / 3, Math.max(.2, h / 3)], col); b.quad(B, A, E, D, [0, 0, w / 3, .4], dark) }
  const R0 = P(hip ? A0 + hip + over : A0, cm, top), R1 = P(hip ? A1 - hip - over : A1, cm, top), F0 = P(A0, C1, e), F1 = P(A1, C1, e), B0 = P(A0, C0, e), B1 = P(A1, C0, e)
  face(F0, F1, R1, R0); face(B1, B0, R0, R1)
  if (hip) { face(F1, B1, R1, R1.clone()); face(B0, F0, R0, R0.clone()) }
  else for (const [a, w] of [[a0, 0], [a1, 1]] as const) { const S = P(a, c1, y), T = P(a, c0, y), U = P(a, cm, top); const t = (A: V3, B: V3) => k.get(g).tri(A, B, U, [0, 0], [half / 2, 0], [half / 4, half * sl / 2], gc); if ((w === 1) !== (s < 0)) t(S, T); else t(T, S) }
  const h = k.fine.get('flat'), rc = C(m === 'tile' ? '#8a4a33' : '#8a8d8c'); tube(k.get('flat'), R0, R1, .11, .11, m === 'tile' ? rc.multiply(col) : rc, 5)
  if (hip) for (const [A, B] of [[R0, F0], [R0, B0], [R1, F1], [R1, B1]]) tube(k.get('flat'), A, B, .08, .08, rc, 4)
  for (const [A, B] of [[F0, F1], [B0, B1], ...(hip ? [[F0, B0], [F1, B1]] : [])]) tube(h, A, B, .07, .07, fa, 4); if (!hip) for (const [A, B] of [[F0, R0], [B0, R0], [F1, R1], [B1, R1]]) tube(h, A, B, .07, .07, fa, 4)
  if (o.finial) for (const R of [R0, R1]) tube(k.get('flat'), R, R.clone().setY(top + .7), .09, .02, C('#8a4a33'), 5)
  return top
}
/** Roof line of an old shop front, drawn as points from left to right: curved, stepped or pointed gable. */
export function parapet(k: Kit, f: Frame, w: number, y: number, kind: 'curve' | 'step' | 'point' | 'deco' | 'flat', h: number, col: THREE.Color, trim: THREE.Color, mat: MatName = 'plasterOld', plaque = '') {
  const P: [number, number][] = []
  if (kind === 'curve') { P.push([0, h * .35], [w * .1, h * .38]); for (let i = 0; i <= 5; i++) { const t = i / 5; P.push([w * (.1 + .16 * t), h * (.38 + .34 * (1 - Math.cos(t * 1.57)))]) } for (let i = 1; i <= 12; i++) { const t = (i / 13) * Math.PI; P.push([w * (.5 - .24 * Math.cos(t)), h * (.72 + .28 * Math.sin(t))]) } for (let i = 5; i >= 0; i--) { const t = i / 5; P.push([w * (.9 - .16 * t), h * (.38 + .34 * (1 - Math.cos(t * 1.57)))]) } P.push([w * .9, h * .38], [w, h * .35]) }
  else if (kind === 'step') for (const [a, b] of [[0, .3], [.14, .3], [.14, .55], [.3, .55], [.3, .8], [.42, .8], [.42, 1], [.58, 1], [.58, .8], [.7, .8], [.7, .55], [.86, .55], [.86, .3], [1, .3]]) P.push([a * w, b * h])
  else if (kind === 'point') P.push([0, h * .3], [w * .12, h * .3], [w * .5, h], [w * .88, h * .3], [w, h * .3])
  else if (kind === 'deco') for (const [a, b] of [[0, .45], [.32, .45], [.32, .62], [.38, .62], [.38, .78], [.44, .78], [.44, 1], [.56, 1], [.56, .78], [.62, .78], [.62, .62], [.68, .62], [.68, .45], [1, .45]]) P.push([a * w, b * h])
  else P.push([0, h], [w, h])
  const b = k.get(mat), th = .22; for (let i = 0; i < P.length - 1; i++) { const [a, p] = P[i], [c, q] = P[i + 1]; if (c - a > .001) { b.quad(f.p(a, y, 0), f.p(c, y, 0), f.p(c, y + q, 0), f.p(a, y + p, 0), [a / 4, .3, c / 4, .8], col); b.quad(f.p(c, y, -th), f.p(a, y, -th), f.p(a, y + p, -th), f.p(c, y + q, -th), [0, 0, 1, .6], col) } tube(k.get('flat'), f.p(a, y + p + .03, -th / 2), f.p(c, y + q + .03, -th / 2), .1, .1, trim, 5) }
  cube(k, 'concrete', f, -.03, w + .03, y - .1, y + .06, -.02, .16, trim, .5)
  if (plaque) { const s = Math.min(w * .3, 1.7), yy = kind === 'flat' ? y + h * .25 : y + h * .42; plate(k, 'sign', f, w / 2 - s / 2, w / 2 + s / 2, yy, yy + s * .4, .03, k.board(plaque, 'old', 2.5, '#efe6cd', '#5a3a22')) }
}

/* ================= shops ================= */
export type Upper = 'pairs' | 'bands' | 'arches' | 'louver' | 'balcony' | 'loggia' | 'board' | 'fins' | 'screen' | 'bay' | 'wood'
export type Shop = {
  n: string; k: Goods; w: number; d: number; fl: number; g: number; u?: number; col: string; trim: string
  front: 'open' | 'half' | 'roll' | 'glass' | 'fold' | 'window' | 'arcade'; up?: Upper[]; top: 'flat' | 'curve' | 'step' | 'point' | 'deco' | 'tile' | 'front' | 'zinc' | 'deck' | 'bare'
  cov: Cover; cc?: string; cd?: number; old?: boolean; mat?: MatName; sign: [BoardStyle, string, string, string?, string?]; at?: 'over' | 'roof' | 'cover' | 'wall'; blade?: string; set?: number; year?: string; side?: string; rail?: number; k2?: Goods
  /** Corner shop: 0 = the left side also faces a street, 1 = the right side. */
  wrap?: 0 | 1
}
export type Ctx = { h: (x: number, z: number) => number }
/** One shop or shop-house, built from a hand-written description. p = front left, front right, back right, back left as seen from the street. */
export function shop(k: Kit, seed: number, p: P2[], s: Shop, ctx: Ctx, open: [boolean, boolean] = [false, false]) {
  const r = new Rng(seed), L0 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), n0 = frame(p[0], p[1], 0).n, set = s.set ?? 0
  const A: P2 = [p[0][0] - n0.x * set, p[0][1] - n0.z * set], B: P2 = [p[1][0] - n0.x * set, p[1][1] - n0.z * set], hs = [A, B, p[2], p[3], p[0], p[1]].map(q => ctx.h(q[0], q[1])), y = Math.max(hs[0], hs[1], hs[4], hs[5]) + .3, base = y - Math.min(...hs) + .5
  const f = frame(A, B, y), w = L0, col = C(s.col), trim = C(s.trim), mat: MatName = s.mat ?? (s.old ? 'plasterOld' : 'plaster'), m = Math.min(.3, w * .06), top = Math.min(s.g - .55, 3), fine = k.fine, fr = trim
  const a = m, b = w - m, holes: Hole[] = [], room = (kind: Goods, D = 3.2) => shopRoom(k, r, kind, Math.min(D, s.d - 1.2))
  // ---- ground floor
  switch (s.front) {
    case 'open': { const n = w > 7.5 ? 2 : 1; for (let i = 0; i < n; i++) holes.push(hole(a + ((b - a) * i) / n + (i ? .14 : 0), a + ((b - a) * (i + 1)) / n - (i < n - 1 ? .14 : 0), 0, top, .3, room(i && s.k2 ? s.k2 : s.k))); break }
    case 'half': { const c = a + (b - a) * .62; holes.push(hole(a, c, 0, top, .3, room(s.k)), hole(c + .22, b, 0, top, .2, shutterFill(k, C(r.pick(['#6f9c86', '#5d86a8', '#c9ccc9', '#b5564a'])), r.chance(.5) ? .18 : 0))); break }
    case 'roll': holes.push(hole(a, b, 0, top, .22, shutterFill(k, trim))); break
    case 'glass': { const dw = 1.7, c = a + (b - a) * .62; const show = (f2: Frame, h: Hole) => { room(s.k, 2.6)(f2, h); plate(k, 'pane', f2, h.u0, h.u1, h.y0, h.y1, -.12, [0, 0, (h.u1 - h.u0) / 3, 1]); for (let q = 0, n = Math.max(1, Math.round((h.u1 - h.u0) / 1.5)); q <= n; q++) { const u = h.u0 + ((h.u1 - h.u0 - .06) * q) / n; cube(k, 'flat', f2, u, u + .06, h.y0, h.y1, -.16, -.08, fr) } cube(k, 'flat', f2, h.u0, h.u1, h.y1 - .5, h.y1 - .44, -.16, -.08, fr); cube(k, 'flat', f2, h.u0, h.u1, h.y0, h.y0 + .08, -.16, -.08, fr) }; holes.push(hole(a, c - dw / 2 - .15, .35, top, .2, show), hole(c - dw / 2, c + dw / 2, 0, top, .3, (f2, h) => { room(s.k, 2.6)(f2, h); cube(k, 'flat', f2, h.u0, h.u1, h.y0 + 2.15, h.y0 + 2.22, -.16, -.08, fr); plate(k, 'pane', f2, h.u0, (h.u0 + h.u1) / 2, h.y0, h.y0 + 2.15, -.12); cube(fine, 'metal', f2, (h.u0 + h.u1) / 2 - .1, (h.u0 + h.u1) / 2 - .05, h.y0 + .8, h.y0 + 1.3, -.1, -.02, STEEL) })); if (b - c - dw / 2 > .6) holes.push(hole(c + dw / 2 + .15, b, .35, top, .2, show)); break }
    case 'fold': { const lw = .42; holes.push(hole(a, b, 0, top, .32, (f2, h) => { const mid0 = h.u0 + (h.u1 - h.u0) * .28, mid1 = h.u1 - (h.u1 - h.u0) * .28; room(s.k)(f2, h); for (let u = h.u0; u < h.u1 - .05; u += lw) if (u + lw < mid0 + .1 || u > mid1 - .1) cube(k, 'wood', f2, u + .01, Math.min(u + lw - .01, h.u1), h.y0, h.y1 - .45, -.3, -.24, trim, .9); cube(k, 'wood', f2, h.u0, h.u1, h.y1 - .45, h.y1 - .38, -.32, -.18, trim); plate(k, 'roster', f2, h.u0, h.u1, h.y1 - .38, h.y1, -.24, [0, 0, (h.u1 - h.u0) / 1.2, .5], C('#e9e0cc')) })); break }
    case 'window': holes.push(hole(a + .1, a + 1.15, 0, 2.2, .15, doorFill(k, trim)), hole(a + 1.5, b - .1, .75, top - .1, .16, windowFill(k, r, fr, Math.max(2, Math.round((b - a - 1.6) / .85)), true))); break
    case 'arcade': { const n = Math.max(2, Math.round((b - a) / 2.6)), g = (b - a) / n; for (let i = 0; i < n; i++) { const u0 = a + g * i + .2, u1 = a + g * (i + 1) - .2; holes.push(hole(u0, u1, 0, Math.min(s.g - .35, 2.1 + (u1 - u0) / 2), .4, (f2, h) => room(i === n - 1 && s.k2 ? s.k2 : s.k)(f2, { ...h, arch: false }), true)) } }
  }
  wall(k, f, mat, 0, w, -base, s.g, col, holes)
  if (set) { const q = frame(p[0], p[1], y); k.get('ceramic').quad(q.p(0, -.02, 0), q.p(w, -.02, 0), q.p(w, -.02, -set), q.p(0, -.02, -set), [0, 0, w / 1.6, set / 1.6], C('#d8a58c')); cube(k, 'concrete', q, 0, w, -base, -.02, -set, 0, C('#b9b3a6'), .5) } else cube(k, 'ceramic', f, 0, w, -base, 0, 0, .45, C(r.pick(['#d8a58c', '#cfc9bc', '#b7c4bd', '#d9c79a'])), .6)
  if (s.old) for (const u of [0, w - .34]) cube(k, mat, f, u, u + .34, -base, s.g, 0, .1, trim.clone().lerp(col, .55), .3) // pilasters
  awning(k, f, .05, w - .05, s.g - .12, s.cov, s.cc ?? '#ffffff', s.cd ?? 1.6, s.cov === 'tile' ? .7 : .42, !!s.cd && s.cd > 2.1)
  // ---- upper floors
  let yy = s.g; const U = s.u ?? 3
  for (let i = 1; i < s.fl; i++) {
    const t = s.up?.[Math.min(i - 1, s.up.length - 1)] ?? 'pairs', h2: Hole[] = [], lo = yy + .9, hi = yy + Math.min(2.35, U - .55), n = Math.max(1, Math.round(w / 2.7)), mids = Array.from({ length: n }, (_, q) => (w * (q + .5)) / n)
    if (t === 'pairs') for (const c of mids) { h2.push(hole(c - .65, c + .65, lo, hi, .16, windowFill(k, r, fr, 2, true))); cube(k, 'concrete', f, c - .85, c + .85, hi + .08, hi + .17, 0, .5, C('#dad5c8'), .5); cube(k, 'concrete', f, c - .75, c + .75, lo - .1, lo, 0, .12, C('#dad5c8'), .5) }
    else if (t === 'bands') { h2.push(hole(a, b, lo, hi, .2, windowFill(k, r, fr, Math.max(3, Math.round(w / 1.1))))); cube(k, 'concrete', f, 0, w, hi + .05, hi + .18, 0, .65, trim, .5); cube(k, 'concrete', f, 0, w, lo - .22, lo - .08, 0, .3, trim, .5) }
    else if (t === 'arches') for (const c of mids) { const g = hole(c - .55, c + .55, yy + .55, hi + .15, .18, matFill(k, 'louver', trim, 1, 1.4), true); h2.push(g); for (let q = 0; q < 8; q++) { const e = (z: number) => { const v = Math.PI - (z / 8) * Math.PI; return f.p(c + Math.cos(v) * .66, g.y1 - .55 + Math.sin(v) * .66, .03) }; tube(k.fine.get('flat'), e(q), e(q + 1), .06, .06, CREAM, 4) } cube(k, 'concrete', f, c - .8, c + .8, yy + .42, yy + .52, 0, .22, CREAM, .5) }
    else if (t === 'louver') for (const c of mids) { const g = hole(c - .5, c + .5, yy + .5, hi, .16, windowFill(k, r, CREAM, 2, true)); h2.push(g); openLeaves(k, f, g, trim) }
    else if (t === 'balcony') { const D = 1.15; h2.push(hole(a + .15, a + 1.1, yy + .04, yy + 2.15, .14, doorFill(k, trim)), hole(a + 1.45, b - .15, lo, hi, .14, windowFill(k, r, fr, Math.max(2, Math.round((w - 1.8) / .9))))); cube(k, 'concrete', f, .02, w - .02, yy - .14, yy + .02, 0, D, C('#d5d0c4'), .5); railing(k, f, .06, w - .06, yy, D - .04, s.trim, s.rail ?? r.int(0, 3)); if (r.chance(.6)) laundry(fine, r, f.p(.4, yy + 2, D - .3), f.p(w * .7, yy + 2, D - .3)); for (let q = 0; q < 3; q++) plantPot(fine, r, f, r.range(.4, w - .4), yy, D - .3, .5) }
    else if (t === 'loggia') { h2.push(hole(a, b, yy + .02, hi + .25, 1.5, (f2, h) => { plate(k, mat, f2, h.u0, h.u1, h.y0, h.y1, -1.5, [0, .3, w / 4, .8], col.clone().multiplyScalar(.85)); for (const c of mids) plate(k, r.chance(.5) ? 'glassLit' : 'glass', f2, c - .5, c + .5, h.y0 + .05, h.y0 + 2, -1.48); for (let q = 1; q < n; q++) post(k, 'concrete', f2, (w * q) / n, h.y0, h.y1, -.14, .13, CREAM, 8); railing(k, f2, h.u0, h.u1, h.y0, -.06, s.trim, s.rail ?? 1); plantPot(fine, r, f2, h.u0 + .5, h.y0, -.5, .6) })) }
    else if (t === 'board') { const H = Math.min(U - .5, w * .34); cube(k, 'metal', f, .15, w - .15, yy + .25, yy + .25 + H, .05, .22, C('#7b7e80')); plate(k, 'signLit', f, .2, w - .2, yy + .3, yy + .2 + H, .235, k.board(s.n, s.sign[0], (w - .4) / (H - .1), s.sign[1], s.sign[2], s.sign[3], s.sign[4])); for (let q = 0; q < 3; q++) { const u = (w * (q + .5)) / 3; tube(fine.get('metal'), f.p(u, yy + .35 + H, .1), f.p(u, yy + .6 + H, .9), .02, .02, INK, 4); cube(fine, 'lamp', f, u - .12, u + .12, yy + .52 + H, yy + .6 + H, .8, .95) } }
    else if (t === 'fins') { h2.push(hole(a, b, yy + .5, yy + U - .45, .3, windowFill(k, r, fr, Math.round(w / .8)))); for (let u = a; u <= b + .01; u += (b - a) / Math.round(w / .8)) cube(k, 'concrete', f, u - .06, u + .06, yy + .2, yy + U - .2, 0, .42, trim, .5) }
    else if (t === 'screen') { h2.push(hole(a, b, yy + .4, yy + U - .5, .25, (f2, h) => { panel(k, 'glass', f2, h, -.25, C('#8a8f90'), 3); const b2 = k.get('concrete'), g = .52; for (let u = h.u0; u < h.u1 - .1; u += g) for (let v = h.y0; v < h.y1 - .1; v += g) { const x1 = Math.min(u + g, h.u1), y1 = Math.min(v + g, h.y1); box(b2, f2, u, u + .06, v, y1, -.14, .02, trim, 1, false); box(b2, f2, u, x1, v, v + .06, -.14, .02, trim, 1, false); if ((Math.round(u / g) + Math.round(v / g)) % 2) tube(fine.get('flat'), f2.p(u, v, -.06), f2.p(x1, y1, -.06), .025, .025, trim, 4) } })) }
    else if (t === 'bay') { const c = w * .5, q = Math.min(w * .34, 1.9); for (const [f3, u0, u1] of [[f, c - q, c + q]] as const) { cube(k, mat, f3, u0, u1, yy + .3, yy + .85, 0, .8, trim, .3); cube(k, 'concrete', f3, u0 - .1, u1 + .1, hi + .1, hi + .25, 0, .95, trim, .5); plate(k, 'glassLit', f3, u0 + .08, u1 - .08, yy + .85, hi + .1, .74, [0, 0, 3, 1]); for (let e = 0; e <= 4; e++) { const u = lerp(u0, u1 - .08, e / 4); cube(k, 'flat', f3, u, u + .08, yy + .85, hi + .1, .7, .8, CREAM) } for (const u of [u0, u1]) { const g = u === u0 ? frame([f3.p(u, 0, 0).x, f3.p(u, 0, 0).z], [f3.p(u, 0, .75).x, f3.p(u, 0, .75).z], y) : frame([f3.p(u, 0, .75).x, f3.p(u, 0, .75).z], [f3.p(u, 0, 0).x, f3.p(u, 0, 0).z], y); plate(k, 'glass', g, 0, .75, yy + .85, hi + .1, 0) } } if (w > 6) for (const c2 of [w * .1, w * .9]) h2.push(hole(c2 - .35, c2 + .35, lo, hi, .15, windowFill(k, r, fr, 1, true))) }
    else if (t === 'wood') { for (const c of mids) h2.push(hole(c - .5, c + .5, lo, hi - .2, .1, windowFill(k, r, CREAM, 2, false, true))); cube(k, 'wood', f, 0, w, yy - .02, yy + .14, 0, .5, trim); railing(k, f, .05, w - .05, yy + .1, .48, s.trim, 0) }
    wall(k, f, t === 'wood' ? 'wood' : mat, 0, w, yy, yy + U, t === 'wood' ? trim : i > 1 && !s.old ? col.clone().lerp(W, .3) : col, h2)
    cube(k, 'concrete', f, 0, w, yy - .06, yy + .08, 0, .09, s.old ? trim : C('#e5e0d5'), .5); if (s.old) for (const u of [0, w - .34]) cube(k, mat, f, u, u + .34, yy, yy + U, 0, .1, trim.clone().lerp(col, .55), .3)
    if (t !== 'balcony' && t !== 'loggia' && !s.old && r.chance(.5)) ac(k, f, r.range(.2, w - 1.2), yy + .12)
    yy += U
  }
  const D = s.d - set, H = yy, back: P2[] = [A, B, p[2], p[3]]
  // ---- other three walls
  const sides: [P2, P2, boolean][] = [[p[3], A, open[0]], [B, p[2], open[1]], [p[2], p[3], true]]
  sides.forEach(([q0, q1, free], i) => { const g = frame(q0, q1, y), L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]), hs2: Hole[] = []
    if (s.wrap === i) { // second front around the corner
      const u = (v: number) => i ? v : L - v, [u0, u1] = [Math.min(u(4.3), u(L - 1)), Math.max(u(4.3), u(Math.min(L - 1, 9.6)))], add = (v: number, y0: number, ww: number, hh: number) => { const c = u(v); hs2.push(hole(c - ww / 2, c + ww / 2, y0, y0 + hh, .15, windowFill(k, r, fr, 2, true))); cube(k, 'concrete', g, c - ww / 2 - .15, c + ww / 2 + .15, y0 + hh + .06, y0 + hh + .14, 0, .4, trim, .5) }
      hs2.push(hole(Math.min(u0, u1), Math.max(u0, u1), 0, top, .3, room(s.k2 ?? s.k, 2.6))); add(2, .9, 1.5, 1.4); for (let e = 1; e < s.fl; e++) for (let v = 1.8; v < L - 1; v += 2.7) add(v, s.g + (e - 1) * U + .9, 1.3, 1.4)
      awning(k, g, Math.min(u0, u1) - .2, Math.max(u0, u1) + .2, s.g - .12, s.cov === 'none' ? 'tarp' : s.cov, s.cc ?? '#ffffff', 1.4, .42); const sw = Math.abs(u1 - u0), sc = (u0 + u1) / 2; cube(k, 'metal', g, sc - sw / 2, sc + sw / 2, s.g + .1, s.g + 1.1, 0, .14, STEEL); plate(k, 'signLit', g, sc - sw / 2 + .03, sc + sw / 2 - .03, s.g + .13, s.g + 1.07, .155, k.board(s.n, s.sign[0], sw, s.sign[2], s.sign[1], s.sign[3], s.sign[4]))
    } else if (free) for (let e = 0; e < s.fl; e++) for (let u = 1.6; u < L - 1.5; u += r.range(2.8, 4.4)) if (r.chance(i === 2 ? .7 : .45) && !(s.side && i < 2)) { const y0 = e ? s.g + (e - 1) * U + 1 : 1.1; hs2.push(hole(u - .5, u + .5, y0, y0 + 1.15, .13, r.chance(.3) ? matFill(k, 'roster', CREAM) : windowFill(k, r, fr, 2, false, e === 0))) } wall(k, g, i === 2 || !free ? 'plasterOld' : mat, 0, L, -base, H, col.clone().multiplyScalar(i === 2 ? .92 : 1), hs2)
    if (s.side && i < 2 && free) { const W2 = Math.min(L - 1.6, 7), y0 = Math.max(1.4, H - W2 * .4 - .9); plate(k, 'sign', g, (L - W2) / 2, (L + W2) / 2, y0, y0 + W2 * .36, .02, k.board(s.side, 'paint', 2.78, s.sign[1], s.sign[2], 'KOTA STEENBERG', s.sign[4])) }
    if (i === 2) { tube(k.fine.get('flat'), g.p(.4, -base, .07), g.p(.4, H, .07), .05, .05, C('#c9c6bd'), 5); if (free && r.chance(.6)) ac(k, g, L * .6, 2.4) } })
  // ---- roof
  const cen = centroid(back), up = y + H, tc = r.pick(ROOF); let ridge = up
  const flat = (pa: number) => { flatRoof(k.get('concrete'), back, up - .04, C('#a9a59b')); for (const [q0, q1] of sides) { const g = frame(q0, q1, y), L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]); wall(k, g, 'plasterOld', 0, L, H, H + pa, col); plateBack(k, 'plasterOld', g, 0, L, H, H + pa, -.16, [0, 0, L / 4, 1], col); cube(k, 'concrete', g, -.02, L + .02, H + pa, H + pa + .08, -.18, .04, C('#cbc6ba'), .5) } }
  if (s.top === 'tile' || s.top === 'front') ridge = roofBox(k, f, 0, w, 0, -D, up - y, { col: tc, over: .55, slope: s.top === 'front' ? .6 : .5, turn: s.top === 'front', gable: s.top === 'front' ? 'wood' : mat, gableCol: s.top === 'front' ? s.trim : s.col, hip: s.old && s.top === 'tile' ? .9 : 0 })
  else if (s.top === 'zinc') { const b2 = k.get('zinc'), y1 = H + 1.5, P = (u: number, d: number, v: number) => f.p(u, v, d); two(b2, P(-.2, .5, H + .02), P(w + .2, .5, H + .02), P(w + .2, -D - .3, y1), P(-.2, -D - .3, y1), C('#dfe3e2'), [0, 0, w / 1.4, 3], .5); for (const [u, e] of [[0, 0], [w, 1]]) { const T = [P(u, 0, H), P(u, -D, H), P(u, -D, y1)] as const; const g = k.get(mat); e ? g.tri(T[0], T[1], T[2], [0, 0], [1, 0], [1, 1], col) : g.tri(T[1], T[0], T[2], [0, 0], [1, 0], [0, 1], col) } wall(k, frame(p[2], p[3], y), 'plasterOld', 0, Math.hypot(p[2][0] - p[3][0], p[2][1] - p[3][1]), H, y1, col); ridge = y + y1 }
  else {
    flat(.6)
    if (s.top === 'curve' || s.top === 'step' || s.top === 'point' || s.top === 'deco') parapet(k, f, w, H, s.top, s.top === 'deco' ? 2.6 : 2.1, col, trim, mat, s.year ?? '')
    else parapet(k, f, w, H, 'flat', s.top === 'bare' ? .15 : .8, col, trim, mat, s.year ?? '')
    if (s.top === 'deck') { railing(k, f, .1, w - .1, H + .8, -.1, s.trim, s.rail ?? 0); awning(k, new Frame(f.p(0, 0, -2.4), f.r, f.n), w * .3, w - .3, H + 2.9, 'zinc', '#dfe3e2', 2.2, .3); for (const u of [w * .3 + .1, w - .4]) for (const d of [-2.5, -.35]) post(k, 'metal', f, u, H, H + 2.7, d, .04, STEEL, 5); laundry(fine, r, f.p(w * .35, H + 2.1, -1.4), f.p(w - .5, H + 2.1, -1.4)); for (let i = 0; i < 4; i++) plantPot(fine, r, f, .6 + i * .8, H, -.5, .7) }
    if (s.top === 'bare') { for (const [q, e] of [[.3, -.3], [w - .3, -.3], [w / 2, -.3], [.3, -D + .3], [w - .3, -D + .3]]) { cube(k, 'concrete', f, q - .13, q + .13, H, H + 1.1, e - .13, e + .13, C('#b9b4a8')); for (const [o, z] of [[-.08, -.08], [.08, -.08], [-.08, .08], [.08, .08]]) tube(fine.get('metal'), f.p(q + o, H + 1.1, e + z), f.p(q + o * 1.6, H + r.range(1.6, 2.1), e + z * 1.6), .012, .012, C('#8a4a2c'), 3) } cube(k, 'brick', f, .2, w * .5, H, H + .6, -D * .5, -D * .5 + .14); for (let i = 0; i < 3; i++) cube(fine, 'brick', f, w * .6 + i * .3, w * .6 + .28 + i * .3, H, H + .3, -D * .6, -D * .6 + .5) }
    if (inPoly(back, cen[0], cen[1]) && s.top !== 'deck') { if (r.chance(.75)) tank(k, r, cen[0] + r.range(-1, 1), up, cen[1] + r.range(-1, 1)); if (r.chance(.5)) antenna(k, r, cen[0] + 1.6, up, cen[1] - 1) }
  }
  // ---- signs
  if (!s.up?.includes('board')) {
    const at = s.at ?? 'over', t0 = s.fl > 1 ? s.up?.[0] ?? 'pairs' : 'pairs', cd = s.cd ?? 1.6, c = w / 2, lit: MatName = s.old || s.sign[0] === 'plank' || s.sign[0] === 'paint' ? 'sign' : 'signLit'
    // free wall between the opening and the first floor sills
    const lim = s.fl === 1 ? .5 : { pairs: .74, bands: .62, arches: .38, louver: .44, balcony: -.18, loggia: -.02, fins: .46, screen: .8, bay: .26, wood: -.06, board: .2 }[t0], under = s.cov === 'none' || at === 'wall', y0 = at === 'roof' ? H + (s.top === 'flat' ? 1 : .2) + .5 : at === 'cover' || (t0 === 'balcony' && !under) ? s.g - .56 : under ? top + .07 : s.g + .02, roomy = at === 'roof' ? 1.7 : at === 'cover' ? 1.05 : t0 === 'balcony' && !under ? .72 : s.g + lim - y0
    const sw = Math.min(w * .92, at === 'roof' ? 8 : 9), sh = Math.max(.42, Math.min(roomy, at === 'roof' ? 1.7 : 1.1, sw * .24)), d = at === 'roof' ? -.2 : at === 'cover' || (t0 === 'balcony' && !under) ? Math.max(cd + .06, t0 === 'balcony' ? 1.2 : 0) : at === 'wall' ? .1 : t0 === 'fins' && !under ? .5 : .18, uv = k.board(s.n, s.sign[0], sw / sh, s.sign[1], s.sign[2], s.sign[3], s.sign[4])
    cube(k, 'metal', f, c - sw / 2, c + sw / 2, y0, y0 + sh, d - .12, d, C(s.old ? '#6b5138' : '#8b8b88')); plate(k, lit, f, c - sw / 2 + .03, c + sw / 2 - .03, y0 + .03, y0 + sh - .03, d + .012, uv)
    if (at === 'roof') for (const u of [c - sw * .35, c + sw * .35]) { post(k, 'metal', f, u, H - .2, y0 + sh, -.36, .04, INK, 5); tube(fine.get('metal'), f.p(u, H, -1.4), f.p(u, y0 + sh, -.36), .03, .03, INK, 4) }
  }
  if (s.blade) { const u = r.chance(.5) ? .25 : w - .25, tall = s.blade.length < 9, bw = tall ? .75 : 1.3, bh = tall ? 2 : .55, y0 = s.g + .7, uv = k.board(s.blade, tall ? 'neon' : 'box', bw / bh, s.sign[1], s.sign[2]); cube(k, 'metal', f, u - .07, u + .07, y0, y0 + bh, .35, .35 + bw, C('#77777a')); cube(k, 'metal', f, u - .02, u + .02, y0 + bh * .5, y0 + bh * .5 + .05, 0, .35, INK); const q = k.get('signLit'); q.quad(f.p(u + .08, y0, .35 + bw), f.p(u + .08, y0, .35), f.p(u + .08, y0 + bh, .35), f.p(u + .08, y0 + bh, .35 + bw), uv, W); q.quad(f.p(u - .08, y0, .35), f.p(u - .08, y0, .35 + bw), f.p(u - .08, y0 + bh, .35 + bw), f.p(u - .08, y0 + bh, .35), uv, W) }
  const lp = f.p(w / 2, s.g - .75, Math.min(1.1, (s.cd ?? 1.6) * .6)); if (s.cov !== 'none' && s.front !== 'roll') { ball(k.fine.get('lamp'), lp, .09, W, 6); k.lamps.push(lp) }
  tube(k.fine.get('flat'), f.p(w - .06, -base, .07), f.p(w - .06, H, .07), .045, .045, C('#c9c6bd'), 5)
  return { top: ridge, f, w, y }
}

/* ================= homes ================= */
export type HomeKind = 'limasan' | 'pelana' | 'dak' | 'jengki' | 'gedek' | 'warung' | 'kos' | 'tingkat' | 'villa' | 'modern' | 'joglo' | 'langgar' | 'kantor' | 'gubuk'
/** Every village shop has its own name and its own menu: no sign appears twice in town. */
const WARUNG = ['PAK SLAMET', 'BU YATI', 'MBAK TITIK', 'CAK NO', 'LEK PAR', 'MAK TEMU', 'BU SUMI', 'PAK DHE RI', 'MBAH KROMO', 'YU GINAH', 'CAK SOL', 'BU WIWIK', 'MAS BEJO', 'BU LASTRI', 'PAK TOMO', 'MBAK ENDANG', 'LEK MUN', 'BU ROMLAH', 'WAK KAJI', 'BU DARMI', 'CAK PRI', 'MBOK JUM', 'PAK SENO', 'BU ANIK', 'MAS GEMBUL', 'YU TRI', 'BU KASIH', 'PAK LURAH LAMA', 'MBAK SUS', 'CAK HAR', 'BU MURTI', 'LEK GIMAN'].map((n, i) => (i % 5 === 2 ? 'TOKO ' : i % 5 === 4 ? 'KEDAI ' : 'WARUNG ') + n)
const MENU = ['KOPI  MIE  GORENGAN', 'PECEL  LODEH  TEMPE', 'ES  KOPI  ROKOK ECER', 'SEMBAKO  GAS  GALON', 'NASI JAGUNG  SAYUR ASEM', 'RUJAK  TAHU  LONTONG', 'PULSA  TOKEN  JAJAN', 'SOTO  NASI  TEH HANGAT', 'BUBUR  KOLAK  KETAN', 'JAMU  KOPI  TELUR']; const warungs = new Set<string>()
function warungSign(n?: string): [string, string] { let t = n && !warungs.has(n) ? n : WARUNG.find(q => !warungs.has(q)) ?? n ?? 'WARUNG'; const i = warungs.size; warungs.add(t); return [t, MENU[(i * 3) % MENU.length]] }
export type Home = { k: HomeKind; col: string; trim: string; roof: string; n?: string; porch?: number }
/** Village and garden homes. p as in shop(). The house fills the box; porches reach forward into the yard. */
export function home(k: Kit, seed: number, p: P2[], s: Home, ctx: Ctx, near: [boolean, boolean] = [true, true]) {
  const r = new Rng(seed), hs = p.map(q => ctx.h(q[0], q[1])), y = Math.max(...hs) + .34, base = y - Math.min(...hs) + .4, f = frame(p[0], p[1], y), w = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), D = Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1]), col = C(s.col), trim = C(s.trim), fine = k.fine
  const worn = r.chance(.45), mat: MatName = s.k === 'gedek' || s.k === 'gubuk' ? 'weave' : worn ? 'plasterOld' : 'plaster', two2 = s.k === 'dak' || s.k === 'tingkat' || (s.k === 'villa' && w > 11) || s.k === 'modern', H1 = s.k === 'gubuk' ? 2.3 : s.k === 'joglo' ? 2.7 : r.range(2.75, 3.1), H = two2 ? H1 + 2.9 : H1, porch = s.porch ?? 1.7
  const sidesP: [P2, P2, boolean][] = [[p[3], p[0], near[0]], [p[1], p[2], near[1]], [p[2], p[3], true]], win = (u: number, y0: number, ww = 1.15, hh = 1.2) => hole(u - ww / 2, u + ww / 2, y0, y0 + hh, .13, r.chance(.25) ? matFill(k, 'louver', trim) : windowFill(k, r, r.chance(.6) ? trim : CREAM, ww > 1.3 ? 3 : 2, false, r.chance(.4)))
  // ---- front
  const holes: Hole[] = []; let door = w * .32
  if (s.k === 'kos') { const n = Math.max(3, Math.round(w / 2.6)); for (let i = 0; i < n; i++) { const c = (w * i) / n + .75; holes.push(hole(c - .42, c + .42, 0, 2.05, .12, doorFill(k, trim)), win(c + 1.05, .95, .7, 1)) } }
  else if (s.k === 'warung') { holes.push(hole(.35, 1.25, 0, 2.1, .14, doorFill(k, trim)), hole(1.65, w - .35, .85, 2.35, .35, (f2, h) => { shopRoom(k, r, 'snacks', 2.2)(f2, { ...h }); cube(k, 'wood', f2, h.u0 - .05, h.u1 + .05, h.y0 - .06, h.y0, -.3, .45, C('#c99a62')); for (let u = h.u0 + .15; u < h.u1 - .1; u += .24) { post(fine, 'pane', f2, u, h.y0, h.y0 + .2, .25, .08, W, 7, true); post(fine, 'flat', f2, u, h.y0, h.y0 + .13, .25, .07, C(r.pick(['#e2b24a', '#c9502f', '#f0e6cc', '#8a5a2c'])), 7, true) } })); door = .8 }
  else if (s.k === 'langgar') { for (const c of [w * .2, w * .5, w * .8]) holes.push(hole(c - w * .11, c + w * .11, 0, 2.45, .3, c === w * .5 ? doorFill(k, trim, 2) : (f2, h) => { windowFill(k, r, trim, 2)(f2, h); cube(k, 'plaster', f2, h.u0, h.u1, h.y0, h.y0 + .7, -.3, -.05, col) }, true)); door = w * .5 }
  else if (s.k === 'joglo') { holes.push(hole(w * .5 - .9, w * .5 + .9, 0, 2.2, .14, doorFill(k, C('#8a5a30'), 2)), win(w * .2, .8, 1.3, 1.3), win(w * .8, .8, 1.3, 1.3)); door = w * .5 }
  else if (s.k === 'modern') { holes.push(hole(w * .62, w * .62 + 1.3, 0, 2.3, .16, doorFill(k, trim)), hole(.6, w * .52, .25, 2.4, .2, windowFill(k, r, INK, 3))); door = w * .62 + .65 }
  else { door = r.chance(.5) ? w * .3 : w * .68; holes.push(hole(door - .48, door + .48, 0, 2.12, .13, doorFill(k, trim, 1))); for (let u = .95; u < w - .7; u += 1.75) if (Math.abs(u - door) > 1.15) holes.push(win(u, .85, r.chance(.4) ? 1.5 : 1.1)) }
  const stoneBase = s.k === 'villa' || s.k === 'limasan' && r.chance(.4) || s.k === 'jengki'
  wall(k, f, mat, 0, w, -base, H1, col, holes); if (stoneBase) cube(k, 'stone', f, -.04, w + .04, -base, .62, 0, .07, W, .5); else if (r.chance(.5)) cube(fine, 'flat', f, 0, door - .5, -base, .5, 0, .02, trim)
  sidesP.forEach(([a, b, free], i) => { const g = frame(a, b, y), L = Math.hypot(b[0] - a[0], b[1] - a[1]), q: Hole[] = []; if (free) for (let fl2 = 0; fl2 < (two2 ? 2 : 1); fl2++) for (let u = 1.3; u < L - 1; u += r.range(2.2, 3.4)) if (r.chance(.6)) q.push(win(u, (fl2 ? H1 : 0) + .95, 1, 1)); if (i === 2 && L > 3) q.unshift(hole(L * .7, L * .7 + .85, 0, 2, .12, doorFill(k, C('#8c7a5c')))); wall(k, g, mat === 'plaster' ? 'plasterOld' : mat, 0, L, -base, H, col, q.filter((h, j) => !q.some((e, z) => z < j && e.u0 < h.u1 + .1 && e.u1 > h.u0 - .1 && e.y0 < h.y1 && e.y1 > h.y0))); if (stoneBase) cube(k, 'stone', g, 0, L, -base, .62, 0, .07, W, .5) })
  // ---- upper floor front
  if (two2) { const q: Hole[] = [], D2 = 1.25; q.push(hole(w * .2, w * .2 + .9, H1 + .03, H1 + 2.1, .13, doorFill(k, trim))); for (let u = w * .2 + 2; u < w - .7; u += 1.9) q.push(win(u, H1 + .85, 1.3)); wall(k, f, mat, 0, w, H1, H, s.k === 'tingkat' ? trim.clone().lerp(W, .55) : col, q); if (s.k !== 'modern') { cube(k, 'concrete', f, 0, w, H1 - .12, H1 + .02, 0, D2, C('#d5d0c4'), .5); railing(k, f, .05, w - .05, H1, D2 - .04, r.pick(['#f3f1ea', '#39424a', '#7c4a2c', s.trim]), r.int(0, 3)); if (r.chance(.6)) laundry(fine, r, f.p(.3, H1 + 2, D2 - .2), f.p(w - .3, H1 + 2, D2 - .2)); for (let i = 0; i < 2; i++) plantPot(fine, r, f, r.range(.4, w - .4), H1, D2 - .3, .5) } else { cube(k, 'plaster', f, w * .54, w + .6, H1 - .1, H + .6, -.02, 1.1, trim, .3); plate(k, 'glassLit', f, w * .6, w - .2, H1 + .8, H1 + 2.1, 1.12, [0, 0, 3, 1]); cube(k, 'wood', f, w * .56, w * .59, 0, H1, .9, 1, C('#a5774c')) } }
  // ---- roof
  let top = y + H; const o: RoofOpt = { col: s.roof, over: .6, slope: .55, gable: mat === 'weave' ? 'weave' : 'plaster', gableCol: s.col, fascia: r.pick(['#f1ece0', '#6a4630', s.trim]) }
  switch (s.k) {
    case 'limasan': case 'kos': case 'villa': top = roofBox(k, f, 0, w, 0, -D, H, { ...o, hip: 1, slope: s.k === 'villa' ? .85 : .5, finial: s.k !== 'kos' }); break
    case 'pelana': case 'warung': case 'gedek': case 'tingkat': top = roofBox(k, f, 0, w, 0, -D, H, { ...o, turn: s.k === 'pelana' || s.k === 'gedek' && r.chance(.5), slope: .6, mat: s.k === 'gedek' && r.chance(.4) ? 'zinc' : 'tile' }); if (s.k === 'pelana') plate(k, 'roster', f, w * .4, w * .6, H + .25, H + .95, .02, [0, 0, 1.4, .7], CREAM); break
    case 'jengki': { // two roof planes of different height, the odd angled look of 1960s homes
      const c = w * .6, y1 = H + 2, P = (u: number, d: number, v: number) => f.p(u, v, d), b = k.get('tile'), q = C(s.roof); for (const [u0, y0, u1, y2] of [[-.7, H - .35, c + .3, y1 + .15], [c - .2, H + 1.35, w + .8, H - .1]] as const) two(b, P(u0, .8, y0), P(u1, .8, y2), P(u1, -D - .5, y2), P(u0, -D - .5, y0), q, [0, 0, 3, 3], .5); for (const d of [0, -D]) { const T = k.get(d ? 'plasterOld' : mat), g = [P(0, d, H), P(c, d, H), P(c, d, y1 - .06), P(w, d, H), P(c, d, H + 1.2)]; d ? T.tri(g[1], g[0], g[2], [1, 0], [0, 0], [1, 1], col) : T.tri(g[0], g[1], g[2], [0, 0], [1, 0], [1, 1], col); d ? T.tri(g[3], g[1], g[4], [1, 0], [0, 0], [0, 1], col) : T.tri(g[1], g[3], g[4], [0, 0], [1, 0], [0, 1], col) } for (let i = 0; i < 5; i++) cube(fine, 'flat', f, c - 1.9 + i * .36, c - 1.65 + i * .36, H + .15, H + .4 + i * .16, 0, .03, i % 2 ? trim : CREAM); cube(k, 'stone', f, w - .5, w + .02, -base, H + .3, -.2, .35, W, .5); top = y + y1; break }
    case 'dak': case 'modern': { flatRoof(k.get('concrete'), p, y + H - .03, C('#a9a59b')); for (const [a, b] of [[p[0], p[1]], ...sidesP] as [P2, P2][]) { const g = frame(a, b, y), L = Math.hypot(b[0] - a[0], b[1] - a[1]); wall(k, g, mat, 0, L, H, H + .55, col); plateBack(k, 'plasterOld', g, 0, L, H, H + .55, -.14, [0, 0, L / 4, 1], col); cube(k, 'concrete', g, -.03, L + .03, H + .55, H + .63, -.17, .05, trim, .5) } tank(k, r, f.p(w * .7, 0, -D * .6).x, y + H, f.p(w * .7, 0, -D * .6).z); if (s.k === 'dak') { laundry(fine, r, f.p(.6, H + 1.9, -1.6), f.p(w - .6, H + 1.9, -1.6)); for (const u of [.6, w - .6]) post(k, 'metal', f, u, H, H + 1.95, -1.6, .025, STEEL, 4) } top += .6; break }
    case 'joglo': { roofBox(k, f, -.3, w + .3, .3 + porch, -D - .3, H - .2, { ...o, hip: 1, slope: .3, over: .5 }); const q = w * .24, dq = D * .22; top = roofBox(k, f, q, w - q, -dq + .4, -D + dq, H + 1.15, { ...o, hip: .75, slope: 1.05, over: .3, finial: true }); break }
    case 'langgar': { const t2 = roofBox(k, f, 0, w, 0, -D, H, { ...o, hip: 1, slope: .5 }); cube(k, 'plaster', f, w / 2 - .8, w / 2 + .8, t2 - y - .9, t2 - y - .1, -D / 2 - .8, -D / 2 + .8, col); ball(k.get('metal'), f.p(w / 2, t2 - y - .1, -D / 2), .85, C('#3f9a6a'), 12, 1.15, true); post(k, 'metal', f, w / 2, t2 - y + .8, t2 - y + 1.7, -D / 2, .03, C('#e0c04a'), 5); ball(k.get('metal'), f.p(w / 2, t2 - y + 1.3, -D / 2), .1, C('#e0c04a'), 6); top = t2 + 1.7; break }
    case 'gubuk': top = roofBox(k, f, 0, w, 0, -D, H, { ...o, over: .8, mat: 'zinc', slope: .5 }); break
    case 'kantor': top = roofBox(k, f, 0, w, 0, -D, H, { ...o, hip: .8 }); break
  }
  // ---- porch and yard things that belong to the house
  if (s.k === 'limasan' || s.k === 'pelana' || s.k === 'gedek' || s.k === 'kos' || s.k === 'jengki' || s.k === 'langgar' || s.k === 'villa' || s.k === 'kantor' || s.k === 'warung') {
    const [u0, u1] = s.k === 'limasan' && w > 7 ? [door < w / 2 ? 0 : w * .4, door < w / 2 ? w * .6 : w] : [0, w], n = Math.max(1, Math.round((u1 - u0) / 2.8)), pc = r.pick([s.trim, '#f1ece0']), low = s.k !== 'kos' && s.k !== 'warung' && s.k !== 'langgar' && s.k !== 'kantor' && r.chance(.6)
    k.get('ceramic').quad(f.p(u0, 0, porch), f.p(u1, 0, porch), f.p(u1, 0, 0), f.p(u0, 0, 0), [0, 0, (u1 - u0) / 1.6, porch / 1.6], C(r.pick(['#d8a58c', '#cfd8c8', '#d6cfc0', '#a8c0c8']))); cube(k, 'concrete', f, u0, u1, -base, -.01, 0, porch, C('#bdb7aa'), .5); cube(k, 'concrete', f, door - .7, door + .7, -base, -.15, porch, porch + .32, C('#bdb7aa'), .5)
    awning(k, f, u0 - .15, u1 + .15, H1 - .12, s.k === 'warung' || r.chance(.3) ? 'zinc' : 'tile', s.k === 'warung' ? r.pick(['#cfe0d8', '#e0c0a8', '#ffffff']) : s.roof, porch + .3, .55)
    for (let i = 0; i <= n; i++) { const u = lerp(u0 + .1, u1 - .1, i / n); if (i && i < n && Math.abs(u - door) < .75) { /* keep the way to the door free */ } else if (s.k === 'villa' || s.k === 'langgar') post(k, 'concrete', f, u, 0, H1 - .6, porch - .12, .13, C(pc), 8); else cube(k, mat === 'weave' ? 'wood' : 'plaster', f, u - .08, u + .08, 0, H1 - .6, porch - .2, porch - .04, C(pc)); if (low && i < n) { const a = lerp(u0 + .1, u1 - .1, i / n), b = lerp(u0 + .1, u1 - .1, (i + 1) / n); if (door < a || door > b) { cube(k, 'plaster', f, a, b, 0, .55, porch - .18, porch - .06, col); cube(k, 'concrete', f, a - .02, b + .02, .55, .61, porch - .22, porch - .02, C(pc)) } } }
    const lp = f.p(door + .7, H1 - .55, .35); ball(fine.get('lamp'), lp, .08, W, 6); k.lamps.push(lp)
    if (s.k !== 'langgar') { const side = door < (u0 + u1) / 2 ? u1 - 1.2 : u0 + 1.2; if (r.chance(.6)) { for (const e of [-.45, .45]) { cube(fine, 'wood', f, side + e - .22, side + e + .22, .3, .36, .25, .7, C('#b07a48')); cube(fine, 'wood', f, side + e - .22, side + e + .22, .36, .85, .2, .25, C('#b07a48')); for (const q of [-.18, .18]) cube(fine, 'wood', f, side + e + q - .02, side + e + q + .02, 0, .3, .28, .66, C('#8f6038')) } } else bench(fine, f, side - .8, side + .8, .45); if (r.chance(.4)) birdCage(fine, f, clamp(door + 1.3, u0 + .4, u1 - .4), H1 - 1.35, porch * .6, r.pick(['#c98f3a', '#3f7a5a', '#8a3a2a'])); for (let i = 0; i < 3; i++) if (r.chance(.8)) plantPot(fine, r, f, r.range(u0 + .2, u1 - .2), 0, porch + .3) }
  } else { if (s.k === 'dak' || s.k === 'tingkat') { const lp = f.p(door + .7, 2.3, .15); ball(fine.get('lamp'), lp, .08, W, 6); k.lamps.push(lp) } for (let i = 0; i < 4; i++) plantPot(fine, r, f, r.range(.3, w - .3), -.1, r.range(.4, .7)) }
  if (s.k === 'langgar') { plate(k, 'sign', f, w / 2 - 1.5, w / 2 + 1.5, H1 - .52, H1 - .02, .03, k.board(s.n ?? 'LANGGAR NUR MELATI', 'gate', 6, '#1f6b4a', '#f7efc8')); const g = sub(f, w * .9, 0, porch * .5, Math.PI / 2); tube(k.get('wood'), g.p(-.5, .75, 0), g.p(.5, .75, 0), .3, .3, C('#8a5a30'), 12, true); for (const u of [-.35, .35]) cube(k, 'wood', g, u - .04, u + .04, 0, .55, -.3, .3, C('#6b4326')); for (let i = 0; i < 4; i++) { post(fine, 'metal', f, .4 + i * .4, .8, .86, porch + .5, .02, STEEL, 4); } cube(k, 'concrete', f, 0, 2, -base, .2, porch + .3, porch + .9, C('#9fc0b8'), .5) }
  if (s.k === 'warung') { const [title, menu] = warungSign(s.n), uv = k.board(title, 'paint', 4.5, s.trim, '#fff6da', menu); plate(k, 'sign', f, 1.7, Math.min(w - .2, 4.9), 2.45, 3.05, .04, uv); bench(fine, f, 1.7, w - .4, .95); for (let i = 0; i < 3; i++) post(fine, 'flat', f, w - .2 - i * .32, 0, .48, .35, .14, C('#58a852'), 8, true, .12) }
  if (s.k === 'kantor') plate(k, 'sign', f, w / 2 - 2.2, w / 2 + 2.2, H1 - .1, H1 + .65, porch + .36, k.board(s.n ?? 'KOPERASI TANI', 'gate', 5.8, '#1d4f7a', '#ffffff', 'KOTA STEENBERG'))
  if (s.k === 'villa') { cube(k, 'stone', f, w * .82, w * .82 + .8, -base, H + D * .5, -D * .45, -D * .45 + .7, W, .5); cube(k, 'concrete', f, w * .82 - .06, w * .82 + .86, H + D * .5, H + D * .5 + .12, -D * .45 - .06, -D * .45 + .76, C('#cfc9ba')) }
  if (r.chance(.3) && !two2 && s.k !== 'langgar' && s.k !== 'gubuk') { const q = f.p(w * .75, 0, -D * .5); antenna(k, r, q.x, y + H + .6, q.z) }
  return { top, f, w, y, door, porch }
}
/** Very cheap house for the town around the town. */
export function simple(k: Kit, p: P2[], seed: number, h: (x: number, z: number) => number) {
  const r = new Rng(seed), hs = p.map(q => h(q[0], q[1])), y0 = Math.min(...hs) - .5, fl = r.chance(.22) ? 2 : 1, H = Math.max(...hs) + .2 - y0 + fl * 3, c = C(r.chance(.12) ? r.pick(BOLD) : r.pick(WALL)), f = frame(p[0], p[1], y0), b = k.get('far'), w = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), d = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1])
  p.forEach((a, i) => {
    const q = p[(i + 1) % 4], L = Math.hypot(q[0] - a[0], q[1] - a[1]), g = frame(a, q, y0), n = Math.max(2, Math.round(L / 3.6)), door = i ? -1 : r.int(0, n - 1), Y = H - fl * 3, u = (e: number) => (L * e) / n; b.quad(g.p(0, 0, 0), g.p(L, 0, 0), g.p(L, Y, 0), g.p(0, Y, 0), [.52, .01, .56, .1], c)
    for (let e = 0; e < fl; e++) for (let j = 0; j < n; j++) { const cell = !e && j === door ? 1 : r.chance(i ? .5 : .12) ? 2 : r.chance(.25) ? 3 : 0; b.quad(g.p(u(j), Y + e * 3, 0), g.p(u(j + 1), Y + e * 3, 0), g.p(u(j + 1), Y + e * 3 + 3, 0), g.p(u(j), Y + e * 3 + 3, 0), [cell / 4 + .002, .005, cell / 4 + .248, .995], c) }
    if (!i && r.chance(.75)) { const x0 = r.chance(.5) ? -.2 : Math.max(-.2, u(door) - 1.4), x1 = x0 < 0 && r.chance(.6) ? L + .2 : Math.min(L + .2, u(door + 1) + 1.4), T = k.get('tile'), cc = C(r.pick(ROOF)); T.quad(g.p(x0, Y + 2.35, 1.7), g.p(x1, Y + 2.35, 1.7), g.p(x1, Y + 2.95, 0), g.p(x0, Y + 2.95, 0), [0, 0, (x1 - x0) / 3, .6], cc); T.quad(g.p(x1, Y + 2.33, 1.7), g.p(x0, Y + 2.33, 1.7), g.p(x0, Y + 2.9, 0), g.p(x1, Y + 2.9, 0), [0, 0, 1, .2], C('#6a5a4c')); for (const x of [x0 + .2, x1 - .3]) cube(k, 'far', g, x, x + .13, 0, Y + 2.4, 1.45, 1.58, c, .001) }
  })
  const m: MatName = r.chance(.85) ? 'tile' : 'zinc', col = C(r.pick(ROOF)), o = .5, half = d / 2, top = H + half * .55, hip = r.chance(.5) ? half : 0, P = (u: number, e: number, v: number) => f.p(u, v, e), F0 = P(-o, o, H - .2), F1 = P(w + o, o, H - .2), B0 = P(-o, -d - o, H - .2), B1 = P(w + o, -d - o, H - .2), R0 = P(-o + hip, -half, top), R1 = P(w + o - hip, -half, top), t = k.get(m), uv: UV = [0, 0, w / 3, half / 3]
  t.quad(F0, F1, R1, R0, uv, col); t.quad(B1, B0, R0, R1, uv, col); if (hip) { t.tri(F1, B1, R1, [0, 0], [2, 0], [1, 1], col); t.tri(B0, F0, R0, [0, 0], [2, 0], [1, 1], col) } else { b.tri(P(0, -d, H), P(0, 0, H), P(0, -half, top), [.53, .5], [.56, .5], [.54, .55], c); b.tri(P(w, 0, H), P(w, -d, H), P(w, -half, top), [.53, .5], [.56, .5], [.54, .55], c) }
}

export function materials(t: TexSet) {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, ...o }), words = t.boards.tex
  const m: Record<MatName, THREE.MeshStandardMaterial> = {
    plaster: std({ map: t.plaster }), plasterOld: std({ map: t.plasterOld }), shutter: std({ map: t.shutter, roughness: .55, metalness: .25 }),
    glass: std({ map: t.glass, roughness: .12, metalness: .35 }), glassLit: std({ map: t.glassLit, roughness: .16, metalness: .2, emissive: '#ffb765', emissiveMap: t.lit, emissiveIntensity: 0 }), pane: std({ color: '#dcecee', transparent: true, opacity: .2, roughness: .06, metalness: .3, depthWrite: false }),
    goods: std({ map: t.goods, emissive: '#ffdca0', emissiveMap: t.goods, emissiveIntensity: .12 }), room: std({ map: t.rooms, emissive: '#ffe2b0', emissiveMap: t.rooms, emissiveIntensity: .16 }), sign: std({ map: words, roughness: .5 }), mural: std({ map: t.mural }), signLit: std({ map: words, roughness: .4, emissive: '#fff', emissiveMap: words, emissiveIntensity: 0 }),
    tile: std({ map: t.tile, roughness: .85 }), zinc: std({ map: t.zinc, roughness: .5, metalness: .4 }), concrete: std({ map: t.concrete }), wood: std({ map: t.wood, roughness: .75 }), louver: std({ map: t.louver }), roster: std({ map: t.roster }), stone: std({ map: t.stone }), brick: std({ map: t.brick }), weave: std({ map: t.weave }), ceramic: std({ map: t.ceramic, roughness: .45 }),
    tarp: std({ map: t.tarp, roughness: .7 }), flat: std({ roughness: .65 }), metal: std({ roughness: .45, metalness: .5 }), far: std({ map: t.far, emissive: '#ffb765', emissiveMap: t.farLit, emissiveIntensity: 0 }), leaf: std({ map: t.leafy, alphaTest: .42, side: THREE.DoubleSide, roughness: .75, emissive: '#5d7a1c', emissiveIntensity: .05 }),
    paving: std({ map: t.paving }), pavingSlab: std({ map: t.slab }), asphalt: std({ map: t.asphalt }), ground: std({ map: t.ground, roughness: 1, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 12 }), grass: std({ map: t.grass }), rows: std({ map: t.rows, roughness: 1 }), paddy: std({ map: t.paddy }), water: std({ map: t.ripple, roughness: .08, metalness: .35 }), wire: std({ roughness: .8 }), paint: std({ roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), lamp: std({ emissive: '#fff0cf', emissiveIntensity: .6 }),
  }
  m.leaf.onBeforeCompile = evenLeaves
  return m
}
export { clamp }
