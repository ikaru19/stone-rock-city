/**
 * Draws cheap shapes into packed lists, without three.js and without a page, so it runs in a worker and in node.
 * One corner takes 20 bytes: place (3 x 16 bit, steps of 5 mm), direction, picture place, colour and the number of the surface.
 * Every shape says in which distances it is seen: `to` = NEAR (up to about 90 m), FINE (only the last 45 m), MID (beyond 90 m), FAR (one block for the whole square).
 */
export type P2 = [number, number]
export type V = readonly [number, number, number]
export type Col = readonly [number, number, number]
/** Reach of a packed corner to each side of the middle of the square, in metres; a square with a plot that sticks out further gets a longer one (Pen.reach, HouseData.reach). */
export const REACH = 160, UVS = 64
/** Surfaces, in the order of the picture stack made in house-view.ts. */
export const SKIN = ['flat', 'plaster', 'plasterOld', 'tile', 'zinc', 'concrete', 'wood', 'stone', 'brick', 'weave', 'shutter', 'glass', 'glassLit', 'louver', 'roster', 'ceramic', 'slab', 'ground', 'grass', 'rows', 'paddy', 'water', 'far', 'lamp', 'goods', 'tarp', 'metal', 'kitchen', 'workshop', 'bark', 'paving', 'snacks'] as const
export type Skin = (typeof SKIN)[number]
/** Pictures for things that are cut out along their edge: leaves, nets. */
export const LEAF = ['broad', 'fine', 'pine', 'apple', 'bamboo', 'bloom', 'net', 'blade', 'rice', 'petal', 'corn', 'mesh'] as const
export type Leaf = (typeof LEAF)[number]
const SN = Object.fromEntries(SKIN.map((k, i) => [k, i])) as Record<Skin, number>, LN = Object.fromEntries(LEAF.map((k, i) => [k, i])) as Record<Leaf, number>
/** WIRE: seen like NEAR, but throws no shadow. A cable is thinner than a dot of the shadow picture and would leave a row of specks on the road. */
export const NEAR = 1, FINE = 2, MID = 4, FAR = 8, WIRE = 16

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lin = (v: number) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
const known = new Map<string, Col>()
/** '#rrggbb' to light values, the same as THREE.Color does. */
export const C = (s: string): Col => { let c = known.get(s); if (!c) { const n = parseInt(s.slice(1), 16); known.set(s, (c = [lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)])) } return c }
export const mul = (c: Col, k: number): Col => [c[0] * k, c[1] * k, c[2] * k], mix = (a: Col, b: Col, t: number): Col => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const W = C('#ffffff')

/** Seeded random, the same as in util.ts: the same place always looks the same. */
export class Rng {
  private s: number
  constructor(seed: number) { this.s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0 }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  range(a: number, b: number) { return a + (b - a) * this.next() }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)) }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)] }
  chance(p: number) { return this.next() < p }
}
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }

/** Local space of a wall or a thing: u = to the right, y = up, d = towards the viewer. */
export class Fr {
  ox: number; oy: number; oz: number; rx: number; rz: number; nx: number; nz: number
  constructor(ox: number, oy: number, oz: number, rx: number, rz: number) { this.ox = ox; this.oy = oy; this.oz = oz; this.rx = rx; this.rz = rz; this.nx = -rz; this.nz = rx }
  /** Standing at a place and looking along heading a (0 = south). */
  static at(x: number, y: number, z: number, a: number) { return new Fr(x, y, z, Math.cos(a), -Math.sin(a)) }
  /** Wall from a (left) to b (right), seen from outside. */
  static wall(a: P2, b: P2, y: number) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3; return new Fr(a[0], y, a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L) }
  x(u: number, d: number) { return this.ox + this.rx * u + this.nx * d }
  z(u: number, d: number) { return this.oz + this.rz * u + this.nz * d }
  xz(u: number, d: number): P2 { return [this.x(u, d), this.z(u, d)] }
  /** The same space, moved and turned (turn > 0: to the left, seen from above). */
  sub(u: number, y: number, d: number, turn = 0) { const c = Math.cos(turn), s = Math.sin(turn); return new Fr(this.x(u, d), this.oy + y, this.z(u, d), this.rx * c + this.nx * -s, this.rz * c + this.nz * -s) }
  /** Heading. */
  get a() { return Math.atan2(this.nx, this.nz) }
  /** From the world back to u and d. */
  back(x: number, z: number): P2 { const X = x - this.ox, Z = z - this.oz; return [X * this.rx + Z * this.rz, X * this.nx + Z * this.nz] }
}

class List { a = new Uint32Array(1024); n = 0; push(x: number) { if (this.n === this.a.length) { const b = new Uint32Array(this.n * 2); b.set(this.a); this.a = b } this.a[this.n++] = x } }
/** Sides of a box: front, back, left, right, top, underside. */
export const SF = 1, SB = 2, SL = 4, SR = 8, ST = 16, SU = 32, ALL = 63, OPEN = SF | SL | SR | ST, SIDES = SF | SB | SL | SR | ST
export type Box = readonly [u0: number, u1: number, y0: number, y1: number, d0: number, d1: number]
/** Where each piece of a square starts in the list of faces, and the box around it. */
export type Piece = { box: number[]; at: number[] /* near, fine, mid, wire: start and count each */ }

export class Pen {
  pos = new Int16Array(4096); nor = new Int8Array(4096); uvs = new Int16Array(2048); col = new Uint8Array(4096); n = 0
  lists = [new List(), new List(), new List(), new List(), new List()]; pieces: Piece[] = []
  /** Seen from where: NEAR, FINE, MID, FAR, added together. */ to = NEAR
  /** 0..1: when a window goes dark in the evening and which colour its light has. */ phase = 0
  private from = [0, 0, 0, 0]; private first = 0; private cx: number; private cy: number; private cz: number; private names: Record<string, number>
  /** see REACH */ reach: number
  constructor(cx: number, cy: number, cz: number, leafy = false, reach = REACH) { this.reach = reach; this.cx = cx; this.cy = cy; this.cz = cz; this.names = leafy ? LN : SN }
  /** Only for these distances. */
  seen(to: number, go: () => void) { const was = this.to; this.to = to; go(); this.to = was }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: Col, skin: number) {
    const i = this.n++, q = i * 4; if (q + 4 > this.pos.length) { const N = this.pos.length * 2; const a = new Int16Array(N); a.set(this.pos); this.pos = a; const b = new Int8Array(N); b.set(this.nor); this.nor = b; const e = new Int16Array(N / 2); e.set(this.uvs); this.uvs = e; const f = new Uint8Array(N); f.set(this.col); this.col = f }
    const K = 32767 / this.reach, U = 32767 / UVS; this.pos[q] = clamp(Math.round((x - this.cx) * K), -32767, 32767); this.pos[q + 1] = clamp(Math.round((y - this.cy) * K), -32767, 32767); this.pos[q + 2] = clamp(Math.round((z - this.cz) * K), -32767, 32767); this.pos[q + 3] = 0
    this.nor[q] = Math.round(nx * 127); this.nor[q + 1] = Math.round(ny * 127); this.nor[q + 2] = Math.round(nz * 127); this.nor[q + 3] = Math.round(this.phase * 127)
    this.uvs[i * 2] = clamp(Math.round(u * U), -32767, 32767); this.uvs[i * 2 + 1] = clamp(Math.round(v * U), -32767, 32767)
    this.col[q] = Math.round(Math.sqrt(clamp(c[0])) * 255); this.col[q + 1] = Math.round(Math.sqrt(clamp(c[1])) * 255); this.col[q + 2] = Math.round(Math.sqrt(clamp(c[2])) * 255); this.col[q + 3] = skin; return i
  }
  id(s: string) { return this.names[s] }
  /** Where corner i is in the world. */
  where(i: number): V { const K = this.reach / 32767, q = i * 4; return [this.pos[q] * K + this.cx, this.pos[q + 1] * K + this.cy, this.pos[q + 2] * K + this.cz] }
  face3(a: number, b: number, c: number) { for (let i = 0; i < 5; i++) if (this.to & (1 << i)) { const l = this.lists[i]; l.push(a); l.push(b); l.push(c) } }
  /** Four corners in local space: bottom left, bottom right, top right, top left, seen from outside. */
  quad(f: Fr, a: V, b: V, c: V, d: V, s: Skin | Leaf, col: Col = W, uv: readonly [number, number, number, number] = [0, 0, 1, 1], n?: V) {
    if (Math.abs(uv[0]) > 48 || Math.abs(uv[2]) > 48) { const e = Math.floor(Math.min(uv[0], uv[2]) / 16) * 16; uv = [uv[0] - e, uv[1], uv[2] - e, uv[3]] } // a wall of a hundred metres: the numbers for its picture would not fit any more (UVS) and the stones smear out into ribs
    let nu: number, ny: number, nd: number; if (n) [nu, ny, nd] = n; else {
      const ux = c[0] - a[0], uy = c[1] - a[1], ud = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vd = d[2] - b[2]; nu = uy * vd - ud * vy; ny = ud * vx - ux * vd; nd = ux * vy - uy * vx; const L = Math.hypot(nu, ny, nd); if (L < 1e-9) return; nu /= L; ny /= L; nd /= L }
    const X = f.rx * nu + f.nx * nd, Z = f.rz * nu + f.nz * nd, k = this.names[s], P = (p: V, u: number, v: number) => this.vert(f.x(p[0], p[2]), f.oy + p[1], f.z(p[0], p[2]), X, ny, Z, u, v, col, k)
    const i = P(a, uv[0], uv[1]); P(b, uv[2], uv[1]); P(c, uv[2], uv[3]); P(d, uv[0], uv[3]); this.face3(i, i + 1, i + 2); this.face3(i, i + 2, i + 3)
  }
  tri(f: Fr, a: V, b: V, c: V, s: Skin | Leaf, col: Col = W, k = .25) {
    const ux = b[0] - a[0], uy = b[1] - a[1], ud = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vd = c[2] - a[2]; let nu = uy * vd - ud * vy, ny = ud * vx - ux * vd, nd = ux * vy - uy * vx; const L = Math.hypot(nu, ny, nd); if (L < 1e-9) return; nu /= L; ny /= L; nd /= L
    const X = f.rx * nu + f.nx * nd, Z = f.rz * nu + f.nz * nd, q = this.names[s], flat = Math.abs(ny) > .7, P = (p: V) => this.vert(f.x(p[0], p[2]), f.oy + p[1], f.z(p[0], p[2]), X, ny, Z, (Math.abs(nu) > Math.abs(nd) && !flat ? p[2] : p[0]) * k, (flat ? p[2] : p[1]) * k, col, q), i = P(a); P(b); P(c); this.face3(i, i + 1, i + 2)
  }
  /** Upright board that looks outwards. Without `uv` the picture is laid on in metres (`k` = pictures per metre). */
  plate(f: Fr, u0: number, u1: number, y0: number, y1: number, d: number, s: Skin | Leaf, col: Col = W, uv?: readonly [number, number, number, number], k = .25) { this.quad(f, [u0, y0, d], [u1, y0, d], [u1, y1, d], [u0, y1, d], s, col, uv ?? [u0 * k, y0 * k, u1 * k, y1 * k], [0, 0, 1]) }
  /** Level surface, seen from above. */
  level(f: Fr, u0: number, u1: number, d0: number, d1: number, y: number, s: Skin, col: Col = W, k = .25) { this.quad(f, [u0, y, d1], [u1, y, d1], [u1, y, d0], [u0, y, d0], s, col, [u0 * k, d1 * k, u1 * k, d0 * k], [0, 1, 0]) }
  box(f: Fr, b: Box, s: Skin, col: Col = W, sides = SIDES, k = .5) {
    const [u0, u1, y0, y1, d0, d1] = b, w = (u1 - u0) * k, h = (y1 - y0) * k, t = (d1 - d0) * k
    if (sides & SF) this.quad(f, [u0, y0, d1], [u1, y0, d1], [u1, y1, d1], [u0, y1, d1], s, col, [0, 0, w, h], [0, 0, 1]); if (sides & SB) this.quad(f, [u1, y0, d0], [u0, y0, d0], [u0, y1, d0], [u1, y1, d0], s, col, [0, 0, w, h], [0, 0, -1])
    if (sides & SR) this.quad(f, [u1, y0, d1], [u1, y0, d0], [u1, y1, d0], [u1, y1, d1], s, col, [0, 0, t, h], [1, 0, 0]); if (sides & SL) this.quad(f, [u0, y0, d0], [u0, y0, d1], [u0, y1, d1], [u0, y1, d0], s, col, [0, 0, t, h], [-1, 0, 0])
    if (sides & ST) this.quad(f, [u0, y1, d1], [u1, y1, d1], [u1, y1, d0], [u0, y1, d0], s, col, [0, 0, w, t], [0, 1, 0]); if (sides & SU) this.quad(f, [u0, y0, d0], [u1, y0, d0], [u1, y0, d1], [u0, y0, d1], s, mul(col, .7), [0, 0, w, t], [0, -1, 0])
  }
  /** Both sides of a thin sheet; the second side a little darker. */
  sheet(f: Fr, a: V, b: V, c: V, d: V, s: Skin | Leaf, col: Col = W, uv: readonly [number, number, number, number] = [0, 0, 1, 1], under = .7) {
    this.quad(f, a, b, c, d, s, col, uv)
    // a quad is cut along a-c: one that is hollow at a or c would fold over when its back is cut along b-d
    const e = [0, 1, 2].map(i => [b[i] - a[i], c[i] - b[i], d[i] - c[i], a[i] - d[i], c[i] - a[i], d[i] - b[i]]), x = (p: number, q: number) => [e[1][p] * e[2][q] - e[2][p] * e[1][q], e[2][p] * e[0][q] - e[0][p] * e[2][q], e[0][p] * e[1][q] - e[1][p] * e[0][q]], n = x(4, 5), side = (p: number, q: number) => { const m = x(p, q); return m[0] * n[0] + m[1] * n[1] + m[2] * n[2] }
    if (side(1, 2) < 0 || side(3, 0) < 0) this.quad(f, a, d, c, b, s, mul(col, under), uv); else this.quad(f, b, a, d, c, s, mul(col, under), [uv[2], uv[1], uv[0], uv[3]])
  }
  /** Round bar from a to b. `n` sides; `cap` closes the end at b. */
  tube(f: Fr, a: V, b: V, r0: number, r1: number, n: number, s: Skin, col: Col = W, cap = false) {
    const X = b[0] - a[0], Y = b[1] - a[1], D = b[2] - a[2], L = Math.hypot(X, Y, D) || 1, dx = X / L, dy = Y / L, dd = D / L, up = Math.abs(dy) > .9, sx = up ? 1 : 0, sy = up ? 0 : 1; let ex = sy * dd, ey = -sx * dd, ed = sx * dy - sy * dx; const l = Math.hypot(ex, ey, ed) || 1; ex /= l; ey /= l; ed /= l
    const gx = dy * ed - dd * ey, gy = dd * ex - dx * ed, gd = dx * ey - dy * ex, k = this.names[s], v0 = this.n
    for (let i = 0; i <= n; i++) { const t = (i / n) * 6.283185, c = Math.cos(t), q = Math.sin(t), nu = ex * c + gx * q, ny = ey * c + gy * q, nd = ed * c + gd * q, WX = f.rx * nu + f.nx * nd, WZ = f.rz * nu + f.nz * nd; for (const [p, r, v] of [[a, r0, 0], [b, r1, 1]] as const) { const u = p[0] + nu * r, d = p[2] + nd * r; this.vert(f.x(u, d), f.oy + p[1] + ny * r, f.z(u, d), WX, ny, WZ, (i / n) * 2, v, col, k) } }
    for (let i = 0; i < n; i++) { const q = v0 + i * 2; this.face3(q, q + 2, q + 3); this.face3(q, q + 3, q + 1) }
    if (cap && r1 > 0) { const WX = f.rx * dx + f.nx * dd, WZ = f.rz * dx + f.nz * dd, c0 = this.n; for (let i = 0; i < n; i++) { const t = (i / n) * 6.283185, c = Math.cos(t), q = Math.sin(t), u = b[0] + (ex * c + gx * q) * r1, d = b[2] + (ed * c + gd * q) * r1; this.vert(f.x(u, d), f.oy + b[1] + (ey * c + gy * q) * r1, f.z(u, d), WX, dy, WZ, .5 + c * .3, .5 + q * .3, col, k) } for (let i = 1; i < n - 1; i++) this.face3(c0, c0 + i, c0 + i + 1) }
  }
  /** Upright post or bucket. */
  post(f: Fr, u: number, y0: number, y1: number, d: number, r0: number, r1: number, n: number, s: Skin, col: Col = W, cap = false) { this.tube(f, [u, y0, d], [u, y1, d], r0, r1, n, s, col, cap) }
  /** Cheap lump: fruit, stones, heaps. Four or five sides that meet in a point. */
  lump(f: Fr, u: number, y: number, d: number, r: number, h: number, s: Skin, col: Col, n = 5, turn = 0) { const P = (i: number): V => { const t = turn + (i / n) * 6.283185; return [u + Math.cos(t) * r, y, d - Math.sin(t) * r] }; for (let i = 0; i < n; i++) this.tri(f, P(i), P(i + 1), [u, y + h, d], s, i < n / 2 ? col : mul(col, .86)) }
  /** Two crossed cards or one card of leaves, middle at the given height. Their light comes from above, like one soft clump. */
  card(x: number, y: number, z: number, s: number, h: number, a: number, tilt: number, leaf: Leaf, col: Col, uv: readonly [number, number, number, number] = [0, 0, 1, 1]) {
    const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt) * h, st = Math.sin(tilt) * h, L = Math.hypot(sa * .4, 1, ca * .4), k = this.names[leaf], i = this.n
    for (const [e, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.vert(x + ca * s * e + sa * st * g, y + ct * g, z - sa * s * e + ca * st * g, (sa * .4) / L, 1 / L, (ca * .4) / L, uv[e < 0 ? 0 : 2], uv[g < 0 ? 1 : 3], col, k); this.face3(i, i + 1, i + 2); this.face3(i, i + 2, i + 3)
  }
  /** Flat shape seen from above. Any outline without holes, in world x and z; heights from a number or a function. */
  area(p: P2[], y: number | ((x: number, z: number) => number), s: Skin, col: Col = W, k = .25, turn = 0) {
    const t = ears(p), id = this.names[s], H = typeof y === 'number' ? () => y : y, v0 = this.n, c = Math.cos(turn), q = Math.sin(turn), ox = Math.floor(p[0][0] * k) / k, oz = Math.floor(p[0][1] * k) / k
    for (const [x, z] of p) { const X = x - ox, Z = z - oz; this.vert(x, H(x, z), z, 0, 1, 0, (X * c - Z * q) * k, -(X * q + Z * c) * k, col, id) } for (let i = 0; i < t.length; i += 3) this.face3(v0 + t[i], v0 + t[i + 1], v0 + t[i + 2])
  }

  /* ---------- pieces ---------- */
  start() { this.from = [this.lists[0].n, this.lists[1].n, this.lists[2].n, this.lists[4].n]; this.first = this.n }
  /** Closes a piece (a house with its yard, a field): it is chosen and left out as a whole. */
  end() {
    const at: number[] = []; for (let i = 0; i < 4; i++) at.push(this.from[i], this.lists[i < 3 ? i : 4].n - this.from[i]); if (at[1] + at[3] + at[5] + at[7] === 0) return
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], K = this.reach / 32767, o = [this.cx, this.cy, this.cz]; for (let i = this.first; i < this.n; i++) for (let e = 0; e < 3; e++) { const v = this.pos[i * 4 + e] * K + o[e]; if (v < b[e]) b[e] = v; if (v > b[e + 3]) b[e + 3] = v } this.pieces.push({ box: b, at })
  }
  /** Box around everything drawn since corner number `v`, in the space f: u0, u1, y0, y1, d0, d1. */
  span(f: Fr, v: number): Box | null {
    if (v >= this.n) return null; const K = this.reach / 32767, b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = v; i < this.n; i++) { const x = this.pos[i * 4] * K + this.cx, y = this.pos[i * 4 + 1] * K + this.cy - f.oy, z = this.pos[i * 4 + 2] * K + this.cz, [u, d] = f.back(x, z); b[0] = Math.min(b[0], u); b[1] = Math.max(b[1], u); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); b[4] = Math.min(b[4], d); b[5] = Math.max(b[5], d) } return b as unknown as Box
  }
}
/** Cuts an outline into triangles that look up. Returns corner numbers. */
export function ears(p: P2[]): number[] {
  const n = p.length, out: number[] = []; if (n < 3) return out; let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  // seen from above with x to the right and z down, a positive area runs clockwise; faces must run the other way to look up
  const id = Array.from({ length: n }, (_, i) => A > 0 ? n - 1 - i : i), X = (a: number, b: number, c: number) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); let guard = n * n
  while (id.length > 3 && guard--) {
    let cut = false; for (let i = 0; i < id.length; i++) {
      const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length], s = X(a, b, c); if (s > -1e-9) { if (s < 1e-9) { id.splice(i, 1); cut = true; break } continue }
      if (id.some(q => q !== a && q !== b && q !== c && X(a, b, q) < 1e-9 && X(b, c, q) < 1e-9 && X(c, a, q) < 1e-9)) continue; out.push(a, b, c); id.splice(i, 1); cut = true; break
    } if (!cut) break
  }
  for (let i = 1; i < id.length - 1; i++) out.push(id[0], id[i], id[i + 1]); return out
}
export const inPoly = (p: P2[], x: number, z: number) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r }
export const segGap = (x: number, z: number, a: P2, b: P2) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) }
