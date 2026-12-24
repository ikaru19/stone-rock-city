/* Geometry for the plot tools. Plain node, no packages. Metres, x east, z south. A polygon is { p: [x, z][], t: tag[] }; t[i] says what lies behind side i (p[i] to p[i + 1]). */
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const r2 = v => Math.round(v * 100) / 100
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Random numbers that depend only on a name, so a change in one place moves nothing anywhere else. */
export class Rng {
  constructor(name) { let h = 2166136261; for (const c of String(name)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } this.s = h >>> 0; for (let i = 0; i < 4; i++) this.next() }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  range(a, b) { return a + (b - a) * this.next() }
  int(a, b) { return Math.floor(this.range(a, b + 1)) }
  chance(p) { return this.next() < p }
  pick(a) { return a[Math.floor(this.next() * a.length)] }
  /** pick by weight: { name: weight } */
  weigh(o) { const e = Object.entries(o).filter(q => q[1] > 0); let s = e.reduce((a, q) => a + q[1], 0) * this.next(); for (const [k, v] of e) { s -= v; if (s <= 0) return k } return e[e.length - 1][0] }
  shuffle(a) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [o[i], o[j]] = [o[j], o[i]] } return o }
}

/* ---------- lines ---------- */
export function smoothLine(p, step) {
  const o = [], at = i => i < 0 ? [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]] : i >= p.length ? [2 * p[p.length - 1][0] - p[p.length - 2][0], 2 * p[p.length - 1][1] - p[p.length - 2][1]] : p[i]
  for (let i = 0; i < p.length - 1; i++) {
    const a = at(i - 1), b = p[i], c = p[i + 1], d = at(i + 2), n = Math.max(1, Math.round(dist(b, c) / step)), T = (u, v) => Math.sqrt(dist(u, v)) || 1e-3, t1 = T(a, b), t2 = t1 + T(b, c), t3 = t2 + T(c, d)
    const mix = (u, v, s0, s1, t) => { const w = (t - s0) / (s1 - s0); return [u[0] + (v[0] - u[0]) * w, u[1] + (v[1] - u[1]) * w] }
    for (let q = 0; q < n; q++) { const t = t1 + ((t2 - t1) * q) / n, A = mix(a, b, 0, t1, t), B = mix(b, c, t1, t2, t), D = mix(c, d, t2, t3, t); o.push(mix(mix(A, B, 0, t2, t), mix(B, D, t1, t3, t), t1, t2, t)) }
  }
  o.push(p[p.length - 1]); return o
}
export const lineLen = p => { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i], p[i - 1]); return s }
/** Point at distance s; (tx, tz) = direction of travel, right hand = (-tz, tx). */
export function pointOn(p, s) { s = Math.max(0, s); for (let i = 0; ; i++) { const a = p[i], b = p[i + 1], L = dist(a, b) || 1e-6; if (s <= L || i === p.length - 2) { const t = Math.min(1, s / L), X = (b[0] - a[0]) / L, Z = (b[1] - a[1]) / L; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: X, tz: Z } } s -= L } }
export const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return { d: Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t, x: a[0] + dx * t, z: a[1] + dz * t } }
export function onLine(p, x, z) { let best = { d: 1e9, s: 0 }, s = 0; for (let i = 0; i < p.length - 1; i++) { const q = segDist(x, z, p[i], p[i + 1]), L = dist(p[i], p[i + 1]); if (q.d < best.d) best = { d: q.d, s: s + q.t * L, x: q.x, z: q.z }; s += L } return best }
export function resample(p, step) { const L = lineLen(p), n = Math.max(1, Math.round(L / step)), o = []; for (let i = 0; i <= n; i++) { const q = pointOn(p, (L * i) / n); o.push([q.x, q.z]) } return o }
/** Line moved sideways: positive = to the right of travel. Mitred at the bends. */
export function offsetLine(p, d) {
  const n = p.length, o = []
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(n - 1, i + 1)], u = i ? norm(b[0] - a[0], b[1] - a[1]) : norm(c[0] - b[0], c[1] - b[1]), v = i < n - 1 ? norm(c[0] - b[0], c[1] - b[1]) : u, m = norm(u[0] + v[0], u[1] + v[1]), k = Math.max(.5, m[0] * u[0] + m[1] * u[1]); o.push([b[0] - (m[1] * d) / k, b[1] + (m[0] * d) / k]) }
  return o
}
export const norm = (x, z) => { const l = Math.hypot(x, z) || 1e-9; return [x / l, z / l] }

/* ---------- polygons ---------- */
export const area = p => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1] } return s / 2 }
export const centroid = p => { const A = area(p); if (Math.abs(A) < 1e-6) return p[0]; let x = 0, z = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; z += (a[1] + b[1]) * c } return [x / (6 * A), z / (6 * A)] }
export const inPoly = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r }
/** Signed distance to the outline, positive inside. */
export const sdPoly = (p, x, z) => { let d = 1e9; for (let i = 0; i < p.length; i++) { const q = segDist(x, z, p[i], p[(i + 1) % p.length]).d; if (q < d) d = q } return inPoly(p, x, z) ? d : -d }
export const bbox = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of p) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z } return [a, b, c, d] }
/** Smallest turned box: { u: long direction, v: across, L, S, o: middle }. */
export function obb(p) {
  let best = null
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length]; if (dist(a, b) < .8) continue
    const [ux, uz] = norm(b[0] - a[0], b[1] - a[1]); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9
    for (const [x, z] of p) { const u = x * ux + z * uz, v = -x * uz + z * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) { const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, long = u1 - u0 >= v1 - v0; best = { A, u: long ? [ux, uz] : [-uz, ux], v: long ? [-uz, ux] : [-ux, -uz], L: Math.max(u1 - u0, v1 - v0), S: Math.min(u1 - u0, v1 - v0), o: [cu * ux - cv * uz, cu * uz + cv * ux] } }
  }
  return best
}
/** Turns the polygon so that its signed area is positive. */
export function orient(g) { if (area(g.p) >= 0) return g; const n = g.p.length, p = g.p.slice().reverse(), t = g.t.slice(); return { ...g, p, t: p.map((_, i) => t[(2 * n - 2 - i) % n]) } }
/** Drops points that lie on top of each other and points in the middle of a straight side with the same tag. */
export function clean(g, eps = .03) {
  let p = g.p.slice(), t = g.t.slice(), again = true
  while (again && p.length > 3) { again = false; for (let i = 0; i < p.length && p.length > 3; i++) { const n = p.length, a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n]; if (dist(b, c) < .05) { if (i === n - 1) { p.shift(); t[n - 1] = t[0]; t.shift() } else { p.splice(i + 1, 1); t.splice(i, 1) } again = true; break } if (t[(i + n - 1) % n] === t[i] && segDist(b[0], b[1], a, c).d < eps) { p.splice(i, 1); t.splice(i, 1); again = true; break } } }
  return { ...g, p, t }
}
/** Where a line (any number of bends) runs through a polygon: every crossing with the outline, in the order of the line. */
function crossings(g, line) {
  const o = []; let s = 0
  for (let k = 0; k < line.length - 1; k++) {
    const a = line[k], b = line[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz)
    for (let i = 0, n = g.p.length; i < n; i++) { const c = g.p[i], d = g.p[(i + 1) % n], ex = d[0] - c[0], ez = d[1] - c[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / den; if (t < 0 || t >= 1 || u < 0 || u >= 1) continue; o.push({ s: s + t * L, k, i, u, p: [a[0] + dx * t, a[1] + dz * t] }) }
    s += L
  }
  return o.sort((a, b) => a.s - b.s)
}
/** The stretch of the line inside the polygon around distance `mid` along the line: [from, to] crossings, or null. */
export function chord(g, line, mid) {
  const c = crossings(g, line); let best = null
  for (let i = 0; i + 1 < c.length; i++) { const A = c[i], B = c[i + 1]; if (B.s - A.s < .4) continue; const q = pointOn(line, (A.s + B.s) / 2); if (!inPoly(g.p, q.x, q.z)) continue; const e = mid === undefined ? -(B.s - A.s) : mid < A.s ? A.s - mid : mid > B.s ? mid - B.s : 0; if (!best || e < best.e) best = { e, A, B } }
  return best && [best.A, best.B]
}
/** Cuts a polygon along the stretch of `line` inside it. Returns [right side, left side] as seen along the line. New sides get `tag`. */
export function cut(g, line, tag, mid) {
  const c = chord(g, line, mid); if (!c) return null; const [A, B] = c, n = g.p.length, inner = line.slice(A.k + 1, B.k + 1)
  const walk = (S, E, back) => { const p = [S.p], t = [g.t[S.i]]; let i = S.i; if (S.i === E.i && E.u > S.u) { p.push(E.p); t.push(tag) } else { do { i = (i + 1) % n; p.push(g.p[i]); t.push(g.t[i]) } while (i !== E.i); p.push(E.p); t.push(tag) } for (const q of back) { p.push(q); t.push(tag) } return clean({ ...g, p, t }) }
  const one = walk(A, B, inner.slice().reverse()), two = walk(B, A, inner)
  return one.p.length < 3 || two.p.length < 3 ? null : [two, one]
}
/** Straight cut through point o in direction d. */
export const cutStraight = (g, o, d, tag, R = 400) => cut(g, [[o[0] - d[0] * R, o[1] - d[1] * R], [o[0] + d[0] * R, o[1] + d[1] * R]], tag, R)
/** Do two convex outlines overlap by more than eps? */
export function overlap(a, b, eps = 0) {
  for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.length; i++) {
    const c = p[i], d = p[(i + 1) % p.length], [nx, nz] = norm(d[1] - c[1], c[0] - d[0]); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9
    for (const [x, z] of p) { const v = x * nx + z * nz; a0 = Math.min(a0, v); a1 = Math.max(a1, v) }
    for (const [x, z] of q) { const v = x * nx + z * nz; b0 = Math.min(b0, v); b1 = Math.max(b1, v) }
    if (a1 <= b0 + eps || b1 <= a0 + eps) return false
  }
  return true
}
/** How far the inside gets from the outline at most (half the width of a strip), and where. */
export function inradius(p, step = 2) { const [a, b, c, d] = bbox(p); let best = 0, at = centroid(p); for (let x = a + step / 2; x < c; x += step) for (let z = b + step / 2; z < d; z += step) { const q = sdPoly(p, x, z); if (q > best) { best = q; at = [x, z] } } return { r: best, at } }
/** Fewer points, no further than eps from the old line. Keeps the ends. */
export function simplify(p, eps) {
  if (p.length < 3) return p.slice(); const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]]
  while (st.length) { const [i, j] = st.pop(); let m = -1, D = eps; for (let k = i + 1; k < j; k++) { const d = segDist(p[k][0], p[k][1], p[i], p[j]).d; if (d > D) { D = d; m = k } } if (m > 0) { keep[m] = 1; st.push([i, m], [m, j]) } }
  return p.filter((_, i) => keep[i])
}

/* ---------- areas from a function: f > 0 is inside ---------- */
/** Closed outlines of f > 0 on a grid of size s over the box. Straight edges come out exact because the crossing is worked out between the grid points. */
export function contour(f, [x0, z0, x1, z1], s) {
  const nx = Math.ceil((x1 - x0) / s) + 2, nz = Math.ceil((z1 - z0) / s) + 2, V = new Float32Array(nx * nz)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const edge = !i || !j || i === nx - 1 || j === nz - 1; let v = edge ? -1 : f(x0 + (i - .5) * s, z0 + (j - .5) * s); V[j * nx + i] = v === 0 ? 1e-5 : v }
  const X = i => x0 + (i - .5) * s, Z = j => z0 + (j - .5) * s, next = new Map(), pts = new Map()
  const put = (i, j, e) => { const h = e === 0 || e === 2, a = h ? i : e === 1 ? i + 1 : i, b = h ? (e === 0 ? j : j + 1) : j, k = (b * nx + a) * 2 + (h ? 0 : 1); if (!pts.has(k)) { const va = V[b * nx + a], vb = h ? V[b * nx + a + 1] : V[(b + 1) * nx + a], t = clamp(va / (va - vb), .001, .999); pts.set(k, h ? [X(a) + t * s, Z(b)] : [X(a), Z(b) + t * s]) } return k }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v0 = V[j * nx + i] > 0, v1 = V[j * nx + i + 1] > 0, v2 = V[(j + 1) * nx + i + 1] > 0, v3 = V[(j + 1) * nx + i] > 0; if (v0 === v1 && v1 === v2 && v2 === v3) continue
    const pos = [v0, v1, v2, v3], out = [], inn = []; for (let e = 0; e < 4; e++) { const a = pos[e], b = pos[(e + 1) % 4]; if (a && !b) out.push(e); if (!a && b) inn.push(e) }
    out.forEach((e, q) => { const g = out.length === 2 ? inn[inn[0] === (e + 1) % 4 ? 0 : 1] : inn[q]; next.set(put(i, j, g), put(i, j, e)) })
  }
  const res = [], used = new Set(); for (const k0 of next.keys()) { if (used.has(k0)) continue; const l = []; let k = k0; while (!used.has(k) && next.has(k)) { used.add(k); l.push(pts.get(k)); k = next.get(k) } if (l.length > 3) res.push(l) }
  return res
}

/** Things by place: a grid of cells with lists. */
export class Hash {
  constructor(c = 16) { this.c = c; this.m = new Map(); this.n = 0 }
  key(i, j) { return (i + 4096) * 8192 + j + 4096 }
  add([x0, z0, x1, z1], v) { const c = this.c; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const k = this.key(i, j); let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push(v) } this.n++ }
  at(x, z) { return this.m.get(this.key(Math.floor(x / this.c), Math.floor(z / this.c))) ?? none }
  /** every thing in the cells that touch the box, each once */
  box([x0, z0, x1, z1]) { const c = this.c, o = new Set(); for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) for (const v of this.m.get(this.key(i, j)) ?? none) o.add(v); return o }
}
const none = []
