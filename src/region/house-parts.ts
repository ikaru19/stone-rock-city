import { ALL, type Box, C, type Col, FINE, Fr, type Leaf, MID, NEAR, OPEN, type P2, Pen, Rng, SB, SF, SIDES, SL, SR, ST, SU, type Skin, type V, W, clamp, lerp, mul } from './pen.ts'
import { FLOOR, FLY, SNAP, Solids } from './blocks.ts'
import type { Signs } from './house-signs.ts'

/** Everything a builder needs: where to draw, what holds, and the ground outside the plot. */
export type Ctx = {
  pen: Pen; leaf: Pen; signs: Signs; solid: Solids; /** x, y, z of each lamp */ lamps: number[]; /** the same for light that falls somewhere while its bulb cannot be seen: it lights the ground, no halo hangs in the air */ glow: number[]; /** x, y, z of the middle of each doorstep and the way the door looks */ doors: number[]; /** x, z, heading: where the household leaves its scooter or car, free of things */ parks: number[]; /** cars that stand there, see mobil-parkir.ts */ mobil: number[]; /** x, y, z of chimneys that smoke */ smokes: number[]; /** x, y, z, heading and kind (0 stool, 1 bench, 2 table) of what people sit at: see rest.ts */ sits: number[]
  /** height of the land */ g: (x: number, z: number) => number; r: Rng; unknown: Set<string>; /** signs of life that found no free place */ crowded: number; /** lamps that still have to find a holder, see gantung.ts: top x, y, z and which corners are theirs */ hang?: number[]
}
/** Colours of buildings.ts, so that the new quarters and the present town belong together. */
export const WALL = ['#f3ead2', '#e9dcb4', '#cfe0cf', '#f0c9a4', '#c9dbe4', '#e8b99a', '#f2dc8c', '#b8d0bb', '#e2a58d', '#a9c8cf', '#fff9ec', '#d8c39c', '#c7d79a', '#e6c3cf', '#bfc8dd']
export const BOLD = ['#3f8f6b', '#d8792f', '#a93a32', '#2f6f96', '#e0b032', '#6f8f3a', '#8c4a6e', '#2f8c8a']
export const ROOF = ['#ffffff', '#f7dccb', '#d8bfb2', '#ffcfb2', '#a89a90', '#e8c6a8', '#c9a08c']
export const RAGS = ['#f2efe6', '#e8e4da', '#27406b', '#1f2a3a', '#a3302f', '#c9502f', '#e0b84a', '#4a7a52', '#7fa8c4', '#d98aa4', '#6b4a7a', '#8a6a48', '#c9c2b4', '#3f8f8a', '#e8d8b0', '#b8c98a']
export const GREENS = ['#b7d27a', '#8fbf63', '#d4dd84', '#77a85a', '#a8c98a']
export const CREAM = C('#efe9da'), INK = C('#2a2b2d'), STEEL = C('#8d9296'), CEMENT = C('#bdb7aa'), WOODEN = C('#a98256'), PVC = C('#dfe3e0')
export const POTS = ['#a8573a', '#e9e5da', '#2f3336', '#3f7c9a', '#c9a23a', '#7a8a86'], FLOWERS = ['#d6305a', '#f0b83a', '#f4efe4', '#c05ac0', '#e8642c', '#f28fb0']

/** Draws something and remembers it as an obstacle with exactly the size that was drawn. Things lower than a kerb do not count. */
export function solid(c: Ctx, f: Fr, flags: number, go: () => void) { const v = c.pen.n; go(); const b = c.pen.span(f, v); if (b && b[3] - Math.max(b[2], 0) > .14) c.solid.box(f, b, flags) }

/* ================= walls ================= */
export type Hole = { u0: number; u1: number; y0: number; y1: number; /** how far the filling sits back */ d: number; mid: Skin; col: Col; fill: (f: Fr, h: Hole) => void }
/** A wall with real openings that catch shadow. From further away one smooth board with the same doors and windows on it. */
export function wall(c: Ctx, f: Fr, u0: number, u1: number, y0: number, y1: number, s: Skin, col: Col, holes: Hole[] = [], d = 0) {
  const k = c.pen, tile = s === 'brick' || s === 'stone' || s === 'weave' || s === 'wood' ? .5 : .25, H = y1 - y0, v = (y: number) => tile === .5 ? (y - y0) * .5 : (y - y0) / H
  const part = (a: number, b: number, lo: number, hi: number) => { if (b - a > .004 && hi - lo > .004) k.quad(f, [a, lo, d], [b, lo, d], [b, hi, d], [a, hi, d], s, col, [a * tile, v(lo), b * tile, v(hi)], [0, 0, 1]) }
  holes = holes.filter(h => h.u0 >= u0 - .001 && h.u1 <= u1 + .001 && h.y1 <= y1 + .001 && h.y0 >= y0 - .001 && h.u1 - h.u0 > .2)
  if (!holes.length) { k.seen(k.to & NEAR ? k.to | MID : k.to, () => part(u0, u1, y0, y1)); return }
  k.seen(MID, () => { part(u0, u1, y0, y1); for (const h of holes) k.plate(f, h.u0, h.u1, h.y0, h.y1, d + .05, h.mid, h.col, [0, 0, 1, 1]) })
  // bands from bottom to top; a free stretch that goes on above is drawn in one piece
  const Y = [...new Set([y0, y1, ...holes.flatMap(h => [h.y0, h.y1])])].sort((a, b) => a - b), run = new Map<string, [number, number, number]>()
  for (let j = 0; j < Y.length - 1; j++) {
    const m = (Y[j] + Y[j + 1]) / 2, cut = holes.filter(h => m > h.y0 && m < h.y1).sort((a, b) => a.u0 - b.u0), free: [number, number][] = []; let a = u0; for (const h of cut) { if (h.u0 - a > .004) free.push([a, h.u0]); a = Math.max(a, h.u1) } if (u1 - a > .004) free.push([a, u1])
    const now = new Set(free.map(([p, q]) => `${p.toFixed(3)}|${q.toFixed(3)}`)); for (const [key, [p, q, lo]] of run) if (!now.has(key)) { part(p, q, lo, Y[j]); run.delete(key) } for (const [p, q] of free) { const key = `${p.toFixed(3)}|${q.toFixed(3)}`; if (!run.has(key)) run.set(key, [p, q, Y[j]]) }
  }
  for (const [p, q, lo] of run.values()) part(p, q, lo, y1); const dark = mul(col, .72)
  for (const h of holes) {
    const e = d - h.d, U: [number, number, number, number] = [0, .3, .1, .8]; k.quad(f, [h.u0, h.y0, d], [h.u0, h.y0, e], [h.u0, h.y1, e], [h.u0, h.y1, d], s, dark, U, [1, 0, 0]); k.quad(f, [h.u1, h.y0, e], [h.u1, h.y0, d], [h.u1, h.y1, d], [h.u1, h.y1, e], s, dark, U, [-1, 0, 0])
    k.quad(f, [h.u0, h.y1, e], [h.u1, h.y1, e], [h.u1, h.y1, d], [h.u0, h.y1, d], s, dark, U, [0, -1, 0]); if (h.y0 > y0 + .01) k.quad(f, [h.u0, h.y0, d], [h.u1, h.y0, d], [h.u1, h.y0, e], [h.u0, h.y0, e], s, col, U, [0, 1, 0]); h.fill(f, h)
  }
}
/** Window: painted frame with panes a finger in front of it, and a ledge below. Half of them have light in the evening. */
export function win(c: Ctx, u: number, y: number, w: number, h: number, frame: Col, panes = w > 1.2 ? 3 : w > .75 ? 2 : 1, louver = false): Hole {
  const lit = c.r.chance(.7), ph = c.r.next(), s: Skin = louver ? 'louver' : lit ? 'glassLit' : 'glass'
  return { u0: u - w / 2, u1: u + w / 2, y0: y, y1: y + h, d: .13, mid: s, col: louver ? frame : W, fill: (f, q) => {
    const k = c.pen, d = -q.d, t = .055, g = (q.u1 - q.u0 - t) / panes; k.plate(f, q.u0, q.u1, q.y0, q.y1, d, 'flat', louver ? mul(frame, .8) : frame); k.phase = ph
    for (let i = 0; i < panes; i++) k.plate(f, q.u0 + t + i * g, q.u0 + (i + 1) * g, q.y0 + t, q.y1 - t, d + .025, s, louver ? frame : W, [i / panes, 0, (i + 1) / panes, 1]); k.phase = 0
    k.seen(FINE, () => k.box(f, [q.u0 - .07, q.u1 + .07, q.y0 - .07, q.y0, 0, .08], 'concrete', CREAM, SF | ST | SL | SR))
  } }
}
export function door(c: Ctx, u: number, w: number, h: number, col: Col, leaves = w > 1.2 ? 2 : 1): Hole {
  return { u0: u - w / 2, u1: u + w / 2, y0: 0, y1: h, d: .13, mid: 'wood', col, fill: (f, q) => {
    c.doors.push(f.x(u, .1), f.oy + q.y0, f.z(u, .1), f.a); const k = c.pen, d = -q.d, g = (q.u1 - q.u0) / leaves, dk = mul(col, .7); k.plate(f, q.u0, q.u1, q.y0, q.y1, d, 'wood', col, [0, 0, leaves, 1.4])
    k.seen(FINE, () => { for (let i = 0; i < leaves; i++) { const a = q.u0 + i * g; for (const [y0, y1] of [[.14, .86], [1.02, h - .16]]) k.plate(f, a + .12, a + g - .12, q.y0 + y0, q.y0 + y1, d + .02, 'wood', dk, [0, 0, .8, .5]); k.plate(f, a + (i ? .05 : g - .11), a + (i ? .11 : g - .05), q.y0 + .9, q.y0 + 1.06, d + .035, 'metal', C('#d8bf72')) } })
  } }
}
/** Opening with something painted at its back: shop shelves, kitchen, workshop. `deep` puts side walls, floor and ceiling around it. */
export function open(c: Ctx, u0: number, u1: number, y0: number, y1: number, d: number, back: Skin, deep = false, tint: Col = W, reps = 1): Hole {
  return { u0, u1, y0, y1, d, mid: back, col: tint, fill: (f, q) => { const k = c.pen; k.phase = .02; k.plate(f, q.u0, q.u1, q.y0, q.y1, -d, back, tint, [0, 0, reps, 1]); k.phase = 0; if (deep) k.level(f, q.u0, q.u1, -d, 0, q.y0 + .004, 'concrete', CEMENT, .5) } }
}
export const shutter = (c: Ctx, u0: number, u1: number, y1: number, col: Col): Hole => ({ u0, u1, y0: 0, y1, d: .22, mid: 'shutter', col, fill: (f, q) => { const k = c.pen; k.plate(f, q.u0, q.u1, 0, q.y1, -q.d, 'shutter', col, [0, 0, (u1 - u0) / 1.6, y1 / 1.6]); k.box(f, [q.u0, q.u1, q.y1 - .26, q.y1, -q.d, -.02], 'metal', mul(col, .75), SF | SU) } })

/* ================= roofs ================= */
export type Roof = { kind: string; /** how far it sticks out: front, back, left, right */ over: [number, number, number, number]; slope?: number; skin?: 'tile' | 'zinc'; col: Col; gable?: Skin; gableCol?: Col; trim?: Col; /** share of the half width that is hipped */ hip?: number; gutter?: boolean }
/** Roof over a box that starts at the front left corner of f and goes back D metres. y = top of the walls. Returns the height of the ridge. */
export function roof(c: Ctx, f: Fr, w: number, D: number, y: number, o: Roof): number {
  const k = c.pen, m: Skin = o.skin ?? 'tile', trim = o.trim ?? C('#6a4630'), dark = mul(o.col, m === 'tile' ? .42 : .5); let [of, ob, ol, or] = o.over
  if (o.kind === 'pelana-depan') { f = f.sub(w, 0, 0, Math.PI / 2); [w, D] = [D, w];[of, ob, ol, or] = [or, ol, of, ob] }
  const both = NEAR | MID, face = (a: V, b: V, e: V, g: V) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), h = Math.hypot(g[0] - a[0], g[1] - a[1], g[2] - a[2]); k.seen(both, () => k.quad(f, a, b, e, g, m, o.col, [0, 0, L / 3, Math.max(.2, h / 3)])); k.seen(NEAR, () => k.quad(f, b, a, g, e, m, dark, [0, 0, L / 3, .4])) }
  const board = (a: V, b: V, h = .13) => k.quad(f, [a[0], a[1] - h, a[2]], [b[0], b[1] - h, b[2]], b, a, 'flat', trim)
  if (o.kind === 'seng') { // one sheet that falls to the back
    const s = o.slope ?? .2, yf = y + D * s, F0: V = [-ol, yf + of * s, of], F1: V = [w + or, yf + of * s, of], B0: V = [-ol, y - ob * s, -D - ob], B1: V = [w + or, y - ob * s, -D - ob], gs = o.gable ?? 'plaster', gc = o.gableCol ?? CREAM
    face(F0, F1, B1, B0); k.seen(both, () => { k.plate(f, 0, w, y, yf, 0, gs, gc); k.tri(f, [w, y, 0], [w, y, -D], [w, yf, 0], gs, gc); k.tri(f, [0, y, -D], [0, y, 0], [0, yf, 0], gs, gc) }); board(F0, F1); k.seen(FINE, () => { board(F1, B1, .1); board(B0, F0, .1) }); if (o.gutter !== false) gutter(c, f.sub(w, 0, -D, Math.PI), w, ob, y - ob * s); return yf
  }
  const half = D / 2, s = o.slope ?? .55, top = y + half * s, hip = Math.min((o.hip ?? 1) * half, w / 2 - .05), isHip = o.kind === 'limasan' && hip > .2, yF = y - of * s, yB = y - ob * s
  if (isHip) {
    const e = Math.min(of, ob, ol, or) * s, A: V = [-ol, y - e, of], B: V = [w + or, y - e, of], E: V = [w + or, y - e, -D - ob], G: V = [-ol, y - e, -D - ob], R0: V = [hip, top, -half], R1: V = [w - hip, top, -half]
    face(A, B, R1, R0); face(E, G, R0, R1); for (const [p, q, t] of [[B, E, R1], [G, A, R0]] as [V, V, V][]) { const L = Math.hypot(q[0] - p[0], q[2] - p[2]); k.seen(both, () => k.quad(f, p, q, t, t, m, o.col, [0, 0, L / 3, half / 2.6])); k.quad(f, q, p, t, t, m, dark, [0, 0, 1, 1]) }
    // what is left open between wall and tiles
    const up = (g: number, run: number) => (g / (g + run)) * (top - y + e) - e, gs = o.gable ?? 'plaster', gc = o.gableCol ?? CREAM, along = (g: number, run: number, gn: number, rn: number) => Math.max(0, (g / (g + run)) * (gn + rn) - gn) // where the strip meets the neighbouring roof plane
    for (const [q, L, g, run, gl, gr, rn] of [[f, w, of, half, ol, or, hip], [f.sub(w, 0, -D, Math.PI), w, ob, half, or, ol, hip], [f.sub(w, 0, 0, Math.PI / 2), D, or, hip, of, ob, half], [f.sub(0, 0, -D, -Math.PI / 2), D, ol, hip, ob, of, half]] as [Fr, number, number, number, number, number, number][]) { const H = up(g, run); if (H < .04) continue; const tl = along(g, run, gl, rn), tr = along(g, run, gr, rn), Y = y + H - .01; k.seen(both, () => k.quad(q, [0, y - .02, 0], [L, y - .02, 0], [L - tr, Y, 0], [tl, Y, 0], gs, gc, [0, 0, L / 4, .2])); if (tl > .05) k.tri(q, [0, y - .02, 0], [tl, Y, 0], [0, y + Math.min(H, up(gl, rn)) - .01, 0], gs, gc); if (tr > .05) k.tri(q, [L, y - .02, 0], [L, y + Math.min(H, up(gr, rn)) - .01, 0], [L - tr, Y, 0], gs, gc) }
    cap(c, f, R0, R1, o.col, m); k.seen(FINE, () => { for (const [p, q] of [[A, R0], [B, R1], [E, R1], [G, R0]] as [V, V][]) k.tube(f, p, q, .07, .07, 3, 'flat', ridge(m, o.col)) }); board(A, B); board(E, G); board(B, E); board(G, A); if (o.gutter !== false) gutter(c, f, w, of, y - e); return top
  }
  const A: V = [-ol, yF, of], B: V = [w + or, yF, of], E: V = [w + or, yB, -D - ob], G: V = [-ol, yB, -D - ob], R0: V = [-ol, top, -half], R1: V = [w + or, top, -half], gs = o.gable ?? 'plaster', gc = o.gableCol ?? CREAM
  face(A, B, R1, R0); face(E, G, R0, R1); k.seen(both, () => { k.tri(f, [w, y, 0], [w, y, -D], [w, top, -half], gs, gc); k.tri(f, [0, y, -D], [0, y, 0], [0, top, -half], gs, gc) })
  cap(c, f, R0, R1, o.col, m); board(A, B); k.seen(FINE, () => { board(E, G); board(B, R1); board(R1, E); board(R0, A); board(G, R0) }); if (o.gutter !== false) gutter(c, f, w, of, yF); return top
}
const ridge = (m: Skin, col: Col): Col => m === 'tile' ? [col[0] * .254, col[1] * .07, col[2] * .033] : C('#8a8d8c')
const cap = (c: Ctx, f: Fr, a: V, b: V, col: Col, m: Skin) => { const x = ridge(m, col), P = (p: V, y: number, d: number): V => [p[0], p[1] + y, p[2] + d]; c.pen.quad(f, P(a, -.05, .17), P(b, -.05, .17), P(b, .08, 0), P(a, .08, 0), 'flat', x); c.pen.quad(f, P(b, -.05, -.17), P(a, -.05, -.17), P(a, .08, 0), P(b, .08, 0), 'flat', mul(x, .9)) }
/** Rain gutter along the front edge and its pipe down one corner to the drain. */
function gutter(c: Ctx, f: Fr, w: number, over: number, y: number) { if (over < .12) return; const k = c.pen; k.seen(FINE, () => { k.box(f, [0, w, y - .2, y - .1, over, over + .1], 'flat', PVC, SF | SL | SR | SU); const u = w - .12; k.tube(f, [u, y - .18, over + .02], [u, y - .5, .07], .035, .035, 3, 'flat', PVC); k.tube(f, [u, y - .5, .07], [u, -.1, .07], .035, .035, 4, 'flat', PVC) }) }
/** Flat concrete roof with a low wall around it. Things can stand on it: returns its height. */
export function deck(c: Ctx, f: Fr, w: number, D: number, y: number, s: Skin, col: Col, rim = .5) {
  const k = c.pen; k.seen(NEAR | MID, () => k.level(f, 0, w, -D, 0, y, 'concrete', C('#b9b4a8'))); k.seen(rim > .4 ? NEAR | MID : NEAR, () => { const g: [Fr, number][] = [[f, w], [f.sub(w, 0, 0, Math.PI / 2), D], [f.sub(w, 0, -D, Math.PI), w], [f.sub(0, 0, -D, -Math.PI / 2), D]]; for (const [q, L] of g) k.plate(q, 0, L, y - .02, y + rim, 0, s, col, [0, .6, L / 4, .9]) })
  const g: [Fr, number][] = [[f, w], [f.sub(w, 0, 0, Math.PI / 2), D], [f.sub(w, 0, -D, Math.PI), w], [f.sub(0, 0, -D, -Math.PI / 2), D]]; for (const [q, L] of g) { k.quad(q, [L - .12, y, -.12], [.12, y, -.12], [.12, y + rim, -.12], [L - .12, y + rim, -.12], 'plasterOld', col, [0, 0, L / 4, .5]); k.level(q, 0, L, -.13, .04, y + rim, 'concrete', CREAM) } return y
}

/* ================= things that belong to every house ================= */
export function tank(c: Ctx, f: Fr, u: number, y: number, d: number, tall = 1.1, /** stands where people walk */ low = false) {
  const k = c.pen, col = C(c.r.pick(['#e8792b', '#2d6fae', '#d9d9d4', '#e8792b'])), s = f.sub(u, y, d), base = c.r.chance(.45)
  if (tall > .3) { if (base) k.box(s, [-.5, .5, 0, tall, -.5, .5], 'brick', C('#d8c8b8'), SF | SB | SL | SR); else { for (const [a, e] of [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42]]) k.post(s, a, 0, tall, e, .045, .045, 3, 'metal', STEEL); k.box(s, [-.52, .52, tall - .06, tall, -.52, .52], 'concrete', CEMENT, SF | SB | SL | SR | SU) } } else tall = 0
  k.post(s, 0, tall, tall + 1.1, 0, .52, .52, 8, 'flat', col); k.post(s, 0, tall + 1.1, tall + 1.32, 0, .52, .18, 8, 'flat', col, true); k.seen(FINE, () => { for (const q of [.35, .72]) k.post(s, 0, tall + q, tall + q + .05, 0, .545, .545, 8, 'flat', mul(col, .8)); k.tube(s, [.3, tall + .06, -.3], [.3, tall - .5, -.55], .025, .025, 3, 'flat', PVC) })
  if (low) c.solid.box(s, [-.5, .5, 0, tall + 1.3, -.5, .5])
  k.seen(MID, () => k.box(s, [-.46, .46, tall, tall + 1.22, -.46, .46], 'flat', col, SF | SB | SL | SR))
}
/** Washing on a line between two points of f. */
export function laundry(c: Ctx, f: Fr, a: V, b: V, max = 9) {
  const k = c.pen, L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.min(max, Math.floor((L - .3) / .56)); if (n < 1) return; k.seen(FINE, () => k.tube(f, a, b, .012, .012, 3, 'flat', C('#dddddd'))); const ux = (b[0] - a[0]) / L, ud = (b[2] - a[2]) / L
  for (let i = 0; i < n; i++) {
    if (c.r.chance(.12)) continue; const t = ((i + .5) / n) * L, w = c.r.range(.36, .5), h = c.r.range(.5, .9), lean = c.r.range(-.08, .08), col = mul(C(c.r.pick(RAGS)), c.r.range(.85, 1.08)), y = lerp(a[1], b[1], t / L) - Math.sin((t / L) * Math.PI) * .1, P = (e: number, v: number): V => [a[0] + ux * (t + e) - ud * lean * v, y - v * h, a[2] + ud * (t + e) + ux * lean * v]
    const kind = c.r.int(0, 2); if (kind === 1) { const q = w * .5; for (const e of [-1, 1]) k.sheet(f, P(e * q * .5 - q * .46, 1), P(e * q * .5 + q * .46, 1), P(e * q * .5 + q * .5, 0), P(e * q * .5 - q * .5, 0), 'flat', col) } else k.sheet(f, P(-w * (kind ? .5 : .36), 1), P(w * (kind ? .5 : .36), 1), P(w * .5, 0), P(-w * .5, 0), 'flat', col)
  }
}
export function lamp(c: Ctx, f: Fr, u: number, y: number, d: number, real = true) { const k = c.pen, v0 = k.n; k.lump(f, u, y - .09, d, .07, -.08, 'lamp', W, 6); k.post(f, u, y - .1, y - .02, d, .13, .035, 6, 'metal', C('#3f5a50')); k.seen(FINE, () => k.post(f, u, y - .03, y + .06, d, .02, .02, 3, 'metal', C('#3f5a50'))); c.hang?.push(f.x(u, d), f.oy + y, f.z(u, d), v0, k.n); if (real) c.lamps.push(f.x(u, d), f.oy + y - .1, f.z(u, d)) }
export function clump(c: Ctx, f: Fr, u: number, y: number, d: number, s: number, leaf: Leaf = 'broad', col = C(c.r.pick(GREENS)), n = 2) { const a = c.r.range(0, 3); for (let i = 0; i < n; i++) c.leaf.card(f.x(u, d), f.oy + y + s * .62, f.z(u, d), s * .8, s * .7, a + (i / n) * 3.14, c.r.range(-.3, .3), leaf, mul(col, c.r.range(.8, 1.05))) }
export function blossoms(c: Ctx, f: Fr, u: number, y: number, d: number, s: number, col: string, n = 4) { for (let i = 0; i < n; i++) c.pen.lump(f, u + c.r.range(-.5, .5) * s, y + c.r.range(.4, 1.2) * s, d + c.r.range(-.5, .5) * s, .06, .07, 'flat', mul(C(col), c.r.range(.85, 1.15)), 4) }
export function pot(c: Ctx, f: Fr, u: number, y: number, d: number, s = c.r.range(.45, .8), flower = c.r.chance(.45)) {
  const p = s * .3, h = p * 1.5; c.pen.post(f, u, y, y + h, d, p * .72, p, 6, 'flat', C(c.r.pick(POTS)), true); c.solid.box(f, [u - p, u + p, y, y + h, d - p, d + p], FLY); clump(c, f, u, y + h - s * .1, d, s * .8); if (flower) c.pen.seen(FINE, () => blossoms(c, f, u, y + h, d, s * .7, c.r.pick(FLOWERS), 3))
}
const seat = (c: Ctx, f: Fr, u: number, y: number, d: number, k: 0 | 1 | 2) => c.sits.push(f.x(u, d), f.oy + y, f.z(u, d), f.a, k)
export const stool = (c: Ctx, f: Fr, u: number, d: number, col: string) => (seat(c, f, u, .42, d, 0), solid(c, f, FLY, () => c.pen.post(f, u, 0, .42, d, .19, .14, 6, 'flat', C(col), true)))
export function bench(c: Ctx, f: Fr, u0: number, u1: number, d: number, col = '#b98a58') { const k = c.pen, w = C(col), n = Math.max(1, Math.floor((u1 - u0) / .62)); for (let i = 0; i < n; i++) seat(c, f, lerp(u0, u1, (i + .5) / n), .46, d, 1); solid(c, f, FLY, () => { k.box(f, [u0, u1, .4, .46, d - .17, d + .17], 'wood', w); for (const u of [u0 + .12, u1 - .18]) k.box(f, [u, u + .06, 0, .4, d - .14, d + .14], 'wood', mul(w, .8), SF | SB | SL | SR) }) }
export function table(c: Ctx, f: Fr, u: number, d: number, w = 1.2, t = .66, cloth = '#ffffff', skin: Skin = 'wood') { const k = c.pen; seat(c, f, u, .75, d, 2); solid(c, f, FLY, () => { k.box(f, [u - w / 2, u + w / 2, .7, .75, d - t / 2, d + t / 2], skin, C(cloth), ALL); for (const a of [-1, 1]) k.box(f, [u + a * (w / 2 - .09) - .03, u + a * (w / 2 - .09) + .03, 0, .7, d - t / 2 + .05, d + t / 2 - .05], 'wood', C('#8a6a4c'), SF | SB | SL | SR) }) }
/** Trunk and a few crossed cards. The trunk holds, the crown does not. */
export function tree(c: Ctx, x: number, y: number, z: number, h: number, w: number, leaf: Leaf, tint = 1, bare = .45, cards = 6) {
  const k = c.pen, r = c.r, f = Fr.at(x, y, z, r.range(0, 6)), R = .05 + h * .022, lean = r.range(-.04, .04) * h; for (const [t, n] of bare < .32 ? [[NEAR, 4]] : [[NEAR, 4], [MID, 3]]) k.seen(t, () => k.tube(f, [0, -.2, 0], [lean, h * bare + w * .25, 0], R, R * .6, n, 'bark', C('#c9beae'))); c.solid.round(x, z, Math.max(.12, R), y, y + h * bare + w * .25)
  const cx = f.x(lean, 0), cz = f.z(lean, 0), cy = y + h * bare + (h * (1 - bare)) / 2, H = (h * (1 - bare)) / 2, L = c.leaf, col = (i: number) => mul(C(GREENS[Math.floor(r.next() * 5)]), tint * (.72 + .3 * i)), a0 = r.range(0, 3)
  L.seen(NEAR | MID, () => { for (let i = 0; i < 2; i++) L.card(cx, cy, cz, w / 2, H, a0 + i * 1.57, 0, leaf, col(.6)) }); L.seen(NEAR, () => { for (let i = 0; i < cards - 2; i++) { const a = a0 + i * 2.1, q = i % 2 ? .28 : .16; L.card(cx + Math.cos(a) * w * q, cy + H * r.range(-.25, .5), cz + Math.sin(a) * w * q, w * .36, H * .62, a + 1.2, r.range(-.6, .6), leaf, col((i + 1) / cards)) } })
}
/** Banana plant: thin stem and long leaves that hang over. */
export function banana(c: Ctx, x: number, y: number, z: number, h: number) {
  const r = c.r, k = c.pen, f = Fr.at(x, y, z, r.range(0, 6)); k.seen(NEAR | MID, () => k.post(f, 0, -.1, h, 0, .15, .09, 5, 'flat', C('#9cae62'))); c.solid.round(x, z, .15, y, y + h, SNAP); const L = c.leaf
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r.next() * .4, len = r.range(1.3, 2), up = r.range(.4, 1.2), g = Fr.at(x, y + h, z, a), col = C(r.pick(['#7fae3c', '#93bd48', '#6a9a34', '#a9c65a'])), P = (t: number): [number, number] => [up * t * len * .7 - t * t * len * .8, len * t * .85]; L.seen(i < 4 ? NEAR | MID : NEAR, () => { for (let q = 0; q < 2; q++) { const [y0, d0] = P(q / 2), [y1, d1] = P((q + 1) / 2), w0 = q ? .3 : .08, w1 = q ? .05 : .3; L.quad(g, [-w0, y0 - .02, d0], [w0, y0 - .02, d0], [w1, y1, d1], [-w1, y1, d1], 'blade', col, [0, q / 2, 1, (q + 1) / 2], [0, 1, 0]) } }) }
}

/* ================= terrace ================= */
export type Porch = { /** metres of free ground in front of the terrace */ free?: number; u0: number; u1: number; T: number; /** height above the yard */ h: number; door: number; H: number; kind: 'atap' | 'seng' | 'tanpa'; col: Col; post: Col; posts: 'bata' | 'kayu' | 'besi'; low: boolean; lowCol: Col; tile: Col; /** where the scooter goes in: middle of a strip that stays free */ bay?: number; /** where the steps are, when the fence is so close that they have to be right behind the gate; otherwise in front of the door */ step?: number; /** free ground in front of the terrace */ room?: number }
/** Floor, step, ramp for the scooter, posts, low wall, roof and lamp in front of a house. f: floor level, d = 0 at the front wall. */
export function porch(c: Ctx, f: Fr, o: Porch) {
  // high floor and little ground in front: the steps are let into the terrace instead of standing in the lane
  const k = c.pen, { u0, u1, T, h, H } = o, D = o.step ?? o.door, both = NEAR | MID, run = (Math.ceil(h / .19) - 1) * .28, free = o.free ?? 9, cut = h > .46 && free < run + .3, cw = .72, T0 = cut ? clamp(T + free - .3 - run, .14, T) : T, half = cut ? .8 : .62, near = (u: number, m: number) => cut && Math.abs(u - D) < .86 || Math.abs(u - D) < m || Math.abs(u - o.door) < m || (o.bay !== undefined && Math.abs(u - o.bay) < m)
  for (const [a, b, t] of cut ? [[u0, D - cw, T], [D - cw, D + cw, T0], [D + cw, u1, T]] : [[u0, u1, T]]) { if (b - a < .05) continue; k.seen(both, () => { k.level(f, a, b, 0, t, .002, 'ceramic', o.tile, .625); k.box(f, [a, b, -h - .25, 0, 0, t], 'concrete', CEMENT, SF) }); k.box(f, [a, b, -h - .25, 0, 0, t], 'concrete', CEMENT, SL | SR); c.solid.box(f, [a, b, -h, 0, -.1, t], h > .46 ? 0 : FLOOR) }
  if (o.step !== undefined && o.bay !== undefined && h <= .46) ramp(c, f, D, T, h, 1.15, o.room); else { stairs(c, f, D, T0, h, cut ? cw * 2 : 1.1); if (o.step === undefined && o.bay !== undefined && h <= .46) ramp(c, f, o.bay, T, h, .9) }
  const n = Math.max(1, Math.round((u1 - u0) / 2.7)), rail = h > .7, at = (i: number) => lerp(u0 + .09, u1 - .09, i / n), y1 = o.kind === 'tanpa' ? 0 : H - .62
  if (y1) for (let i = 0; i <= n; i++) { const u = at(i); if (i && i < n && near(u, .72)) continue; const r = o.posts === 'bata' ? .1 : .055, b: Box = [u - r, u + r, 0, y1 + .1, T - .1 - r, T - .1 + r]; k.box(f, b, o.posts === 'bata' ? 'plaster' : o.posts === 'kayu' ? 'wood' : 'metal', o.post, SF | SB | SL | SR); k.seen(MID, () => k.plate(f, b[0], b[1], 0, y1 + .1, T - .04, 'flat', o.post)); c.solid.box(f, b, o.posts === 'besi' ? SNAP : 0) }
  if (o.low || rail) for (let i = 0; i < n; i++) { let a = at(i), b = at(i + 1); if (D > a - half && D < b + half) { if (D - half > a + .5) b = D - half; else if (D + half < b - .5) a = D + half; else continue } if (o.bay !== undefined && o.bay > a - .5 && o.bay < b + .5) continue; const q: Box = [a, b, 0, rail ? .85 : .52, T - .17, T - .05]; k.seen(both, () => k.box(f, q, 'plaster', o.lowCol, SF)); k.box(f, q, 'plaster', o.lowCol, SB | ST); k.seen(FINE, () => k.box(f, [a - .02, b + .02, q[3], q[3] + .05, T - .21, T - .01], 'concrete', o.post, SF | SB | ST)); c.solid.box(f, [a, b, 0, q[3] + .05, T - .21, T - .01]) }
  if (o.kind !== 'tanpa') { // the small roof hangs on the wall and falls to the street
    const s: Skin = o.kind === 'seng' ? 'zinc' : 'tile', a: V = [u0 - .12, H - .62, T + .3], b: V = [u1 + .12, H - .62, T + .3], e: V = [u1 + .12, H - .08, .02], g: V = [u0 - .12, H - .08, .02], w = u1 - u0
    k.seen(both, () => k.quad(f, a, b, e, g, s, o.col, [0, 0, w / (s === 'tile' ? 3 : 1.5), s === 'tile' ? .65 : 1])); k.quad(f, b, a, g, e, s, mul(o.col, .5), [0, 0, 1, 1]); k.quad(f, [a[0], a[1] - .12, a[2]], [b[0], b[1] - .12, b[2]], b, a, 'flat', o.posts === 'kayu' ? C('#7a5236') : o.post); k.seen(FINE, () => { for (const [p, q] of [[g, a], [b, e]]) k.quad(f, [p[0], p[1] - .1, p[2]], [q[0], q[1] - .1, q[2]], q, p, 'flat', C('#8a5a3a')) })
  }
  lamp(c, f, clamp(o.door + .75, u0 + .2, u1 - .2), Math.min(H - .45, 2.35), .16)
}
/** Steps down from a floor to the yard. */
export function stairs(c: Ctx, f: Fr, u: number, d: number, h: number, w: number) {
  if (h < .24) return; const k = c.pen, n = Math.ceil(h / .19) - 1, t = .28; for (let i = 0; i < n; i++) { const y = -(h * (i + 1)) / (n + 1); k.box(f, [u - w / 2, u + w / 2, -h - .15, y, d + i * t, d + (i + 1) * t], 'concrete', C('#cbc5b8'), SF | SL | SR | ST) } c.solid.box(f, [u - w / 2, u + w / 2, -h, -h + (h * .5) / (n + 1), d, d + n * t], FLOOR, (-h * .5) / (n + 1)) // through the middle of the treads
}
export function ramp(c: Ctx, f: Fr, u: number, d: number, h: number, w: number, room = 1.3) { if (h < .05) return; const L = Math.min(clamp(h * 3.2, .3, 1.3), Math.max(room, h * 1.5, .3)), k = c.pen; k.quad(f, [u - w / 2, -h + .01, d + L], [u + w / 2, -h + .01, d + L], [u + w / 2, 0, d], [u - w / 2, 0, d], 'concrete', C('#cbc5b8')); k.tri(f, [u + w / 2, -h, d + L], [u + w / 2, -h, d], [u + w / 2, 0, d], 'concrete', CEMENT); k.tri(f, [u - w / 2, -h, d], [u - w / 2, -h, d + L], [u - w / 2, 0, d], 'concrete', CEMENT); c.solid.box(f, [u - w / 2, u + w / 2, -h, -h, d, d + L], FLOOR, 0) }
/** Railing with thin bars, for balconies and galleries. */
export function railing(c: Ctx, f: Fr, u0: number, u1: number, y: number, d: number, col: Col, kind = c.r.int(0, 2)) {
  const k = c.pen; c.solid.box(f, [u0, u1, y - .05, y + .91, d - .05, d + .02]); k.seen(NEAR | MID, () => k.box(f, [u0, u1, y + .84, y + .91, d - .05, d + .02], 'flat', col, SF | SB | ST)); if (kind === 2) { k.seen(NEAR | MID, () => k.sheet(f, [u0, y + .06, d - .02], [u1, y + .06, d - .02], [u1, y + .78, d - .02], [u0, y + .78, d - .02], 'roster', col, [0, 0, (u1 - u0) / 1.1, .65])) ; return }
  k.box(f, [u0, u1, y + .1, y + .14, d - .03, d], 'flat', col, SF | SB); k.seen(kind ? NEAR : FINE, () => { const g = kind ? .42 : .2, n = Math.round((u1 - u0) / g); for (let i = 0; i <= n; i++) { const u = lerp(u0 + .02, u1 - .02, i / n); k.sheet(f, [u - .02, y, d - .015], [u + .02, y, d - .015], [u + .02, y + .84, d - .015], [u - .02, y + .84, d - .015], 'flat', col) } })
}
/** Air conditioner outside, the sign that somebody can pay for it. */
export const ac = (c: Ctx, f: Fr, u: number, y: number) => c.pen.seen(NEAR, () => { c.pen.box(f, [u, u + .75, y, y + .5, .06, .34], 'flat', C('#e6e4dc'), OPEN | SU); c.pen.seen(FINE, () => c.pen.plate(f, u + .07, u + .47, y + .06, y + .44, .35, 'flat', C('#55595a'))) })
export function antenna(c: Ctx, f: Fr, u: number, y: number, d: number, h: number) { const k = c.pen, m = C('#8d9092'); k.tube(f, [u, y, d], [u, y + h, d], .025, .02, 3, 'metal', m); k.seen(FINE, () => { for (let i = 0; i < 4; i++) k.tube(f, [u - .5 + i * .07, y + h - i * .15, d], [u + .5 - i * .07, y + h - i * .15, d], .013, .013, 3, 'metal', m) }) }
export function dish(c: Ctx, f: Fr, u: number, y: number, d: number) { const k = c.pen; k.tube(f, [u, y, d], [u, y + .7, d], .03, .03, 3, 'metal', STEEL); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, b = ((i + 1) / 7) * 6.283, P = (t: number): V => [u + Math.cos(t) * .6, y + 1 + Math.sin(t) * .48, d + .32 - Math.sin(t) * .28]; k.tri(f, [u, y + .85, d + .02], P(a), P(b), 'flat', C('#d9d9d2')); k.tri(f, [u, y + .85, d + .02], P(b), P(a), 'flat', C('#a4a4a0')) } }
export { ALL, FINE, FLOOR, FLY, MID, NEAR, OPEN, SB, SF, SIDES, SL, SNAP, SR, ST, SU }
export type { P2 }
