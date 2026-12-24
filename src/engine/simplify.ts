/** A shape as plain lists, so it can travel to a worker and back. `rest` holds the other values of every corner, such as colour, with their number per corner. */
export type Shape = { pos: Float32Array; idx: Uint32Array; rest: { a: Float32Array; n: number }[]; nor?: Float32Array }

/**
 * Coarser copies of a shape for further away, by pulling corners together, cheapest first, until something would move more than the allowed error (metres).
 * One copy per entry of `errors`, small to large. An error that is less than a pixel at the distance where the copy is used cannot be seen.
 * Every face keeps its colour and material, borders between colours are held in place, and small closed parts vanish once they are smaller than the error.
 */
export function simplify(g: Shape, errors: number[]): Shape[] {
  const P = g.pos, G = g.rest, I = g.idx, F = I.length / 3, C = P.length / 3, at = new Map<string, number>(), X: number[] = [], own = new Int32Array(C)
  for (let v = 0; v < C; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], k = `${Math.round(x * 5e3)},${Math.round(y * 5e3)},${Math.round(z * 5e3)}`; let i = at.get(k); if (i === undefined) { at.set(k, (i = X.length / 3)); X.push(x, y, z) } own[v] = i }
  const V = X.length / 3, f = new Int32Array(F * 3), look = new Int32Array(F), looks = new Map<string, number>(), first: number[] = [], live = new Uint8Array(F), of: number[][] = Array.from({ length: V }, () => []), Q = new Float64Array(V * 10), age = new Int32Array(V), dead = new Uint8Array(V), n = [0, 0, 0]
  for (let t = 0; t < F; t++) { const c = I[t * 3], k = G.map(({ a, n }) => { let s = ''; for (let e = 0; e < n; e++) s += Math.round(a[c * n + e] * 200) + ','; return s }).join(); let l = looks.get(k); if (l === undefined) { looks.set(k, (l = first.length)); first.push(c) } look[t] = l; for (let e = 0; e < 3; e++) f[t * 3 + e] = own[I[t * 3 + e]]; const [a, b, d] = [f[t * 3], f[t * 3 + 1], f[t * 3 + 2]]; if (a !== b && b !== d && a !== d) { live[t] = 1; of[a].push(t); of[b].push(t); of[d].push(t) } }
  const normal = (a: number, b: number, c: number, o: number[]) => { const ux = X[b * 3] - X[a * 3], uy = X[b * 3 + 1] - X[a * 3 + 1], uz = X[b * 3 + 2] - X[a * 3 + 2], vx = X[c * 3] - X[a * 3], vy = X[c * 3 + 1] - X[a * 3 + 1], vz = X[c * 3 + 2] - X[a * 3 + 2]; o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; const l = Math.hypot(o[0], o[1], o[2]); if (l < 1e-14) return 0; o[0] /= l; o[1] /= l; o[2] /= l; return l }
  const plane = (v: number, a: number, b: number, c: number, d: number, w: number) => { const o = v * 10; Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * c; Q[o + 3] += w * a * d; Q[o + 4] += w * b * b; Q[o + 5] += w * b * c; Q[o + 6] += w * b * d; Q[o + 7] += w * c * c; Q[o + 8] += w * c * d; Q[o + 9] += w * d * d }
  const edges = new Map<number, number[]>(), key = (a: number, b: number) => a < b ? a * V + b : b * V + a
  for (let t = 0; t < F; t++) if (live[t]) { const v = [f[t * 3], f[t * 3 + 1], f[t * 3 + 2]]; if (normal(v[0], v[1], v[2], n)) { const d = -(n[0] * X[v[0] * 3] + n[1] * X[v[0] * 3 + 1] + n[2] * X[v[0] * 3 + 2]); for (const q of v) plane(q, n[0], n[1], n[2], d, 1) } for (let e = 0; e < 3; e++) { const k = key(v[e], v[(e + 1) % 3]), l = edges.get(k); l ? l.push(t) : edges.set(k, [t]) } }
  // hold open edges and borders between two colours with a wall standing on them
  for (const [k, l] of edges) if (l.length !== 2 || look[l[0]] !== look[l[1]]) for (const t of l) { const a = Math.floor(k / V), b = k % V; if (!normal(f[t * 3], f[t * 3 + 1], f[t * 3 + 2], n)) continue; const ex = X[b * 3] - X[a * 3], ey = X[b * 3 + 1] - X[a * 3 + 1], ez = X[b * 3 + 2] - X[a * 3 + 2]; let x = ey * n[2] - ez * n[1], y = ez * n[0] - ex * n[2], z = ex * n[1] - ey * n[0]; const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L; const d = -(x * X[a * 3] + y * X[a * 3 + 1] + z * X[a * 3 + 2]); plane(a, x, y, z, d, .5); plane(b, x, y, z, d, .5) }
  const cost = (a: number, b: number, x: number, y: number, z: number) => { let s = 0; for (const v of [a, b]) { const o = v * 10; s += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9] } return Math.max(0, s) }
  // a heap of edges, cheapest on top; entries that are out of date are skipped when they come up
  type E = { c: number; a: number; b: number; s: number; w: number }; const H: E[] = [], limit = errors[errors.length - 1] ** 2
  const push = (a: number, b: number) => { const A = a * 3, B = b * 3; let c = 1e9, w = 0; for (const k of [0, 1, .5]) { const q = cost(a, b, X[A] + (X[B] - X[A]) * k, X[A + 1] + (X[B + 1] - X[A + 1]) * k, X[A + 2] + (X[B + 2] - X[A + 2]) * k); if (q < c - 1e-12) { c = q; w = k } } if (c > limit) return; c += 1e-7 * Math.hypot(X[A] - X[B], X[A + 1] - X[B + 1], X[A + 2] - X[B + 2]); const e = { c, a, b, s: age[a] + age[b], w }; let i = H.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (H[p].c <= c) break; H[i] = H[p]; i = p } H[i] = e }
  const pop = () => { const top = H[0], l = H.pop()!; if (H.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1].c < H[k].c) k++; if (H[k].c >= l.c) break; H[i] = H[k]; i = k } H[i] = l } return top }
  for (const k of edges.keys()) push(Math.floor(k / V), k % V); const o0 = [0, 0, 0], o1 = [0, 0, 0]
  const turns = (v: number, other: number, x: number, y: number, z: number) => { for (const t of of[v]) { if (!live[t]) continue; const a = f[t * 3], b = f[t * 3 + 1], c = f[t * 3 + 2]; if (a === other || b === other || c === other) continue; if (!normal(a, b, c, o0)) continue; const s = [X[v * 3], X[v * 3 + 1], X[v * 3 + 2]]; X[v * 3] = x; X[v * 3 + 1] = y; X[v * 3 + 2] = z; const l = normal(a, b, c, o1); X[v * 3] = s[0]; X[v * 3 + 1] = s[1]; X[v * 3 + 2] = s[2]; if (!l || o0[0] * o1[0] + o0[1] * o1[1] + o0[2] * o1[2] < .25) return true } return false }
  const out: Shape[] = []
  for (const err of errors) {
    while (H.length && H[0].c <= err * err) {
      const { a, b, s, w } = pop(); if (dead[a] || dead[b] || s !== age[a] + age[b]) continue; const x = X[a * 3] + (X[b * 3] - X[a * 3]) * w, y = X[a * 3 + 1] + (X[b * 3 + 1] - X[a * 3 + 1]) * w, z = X[a * 3 + 2] + (X[b * 3 + 2] - X[a * 3 + 2]) * w; if (turns(a, b, x, y, z) || turns(b, a, x, y, z)) continue
      X[a * 3] = x; X[a * 3 + 1] = y; X[a * 3 + 2] = z; for (let e = 0; e < 10; e++) Q[a * 10 + e] += Q[b * 10 + e]; dead[b] = 1; age[a] = Math.max(age[a], age[b]) + 1; const next = new Set<number>()
      for (const t of of[b]) { if (!live[t]) continue; for (let e = 0; e < 3; e++) if (f[t * 3 + e] === b) f[t * 3 + e] = a; if (f[t * 3] === f[t * 3 + 1] || f[t * 3 + 1] === f[t * 3 + 2] || f[t * 3] === f[t * 3 + 2]) live[t] = 0; else of[a].push(t) } of[b] = []; of[a] = of[a].filter(t => live[t])
      for (const t of of[a]) for (let e = 0; e < 3; e++) if (f[t * 3 + e] !== a) next.add(f[t * 3 + e]); for (const v of next) { age[v]++; } for (const v of next) push(a, v); for (const v of next) for (const t of of[v]) if (live[t]) for (let e = 0; e < 3; e++) { const q = f[t * 3 + e]; if (q !== v && q !== a && (v < q || !next.has(q))) push(v, q) }
    }
    out.push(build())
  }
  return out

  /** Corners share a normal with the faces around them that have the same look and roughly the same direction. */
  function build(): Shape {
    const N = new Float64Array(F * 3), area = new Float64Array(F), pos: number[] = [], nor: number[] = [], rest: number[][] = G.map(() => []), idx: number[] = [], ids = new Map<string, number>(); for (let t = 0; t < F; t++) if (live[t]) { area[t] = normal(f[t * 3], f[t * 3 + 1], f[t * 3 + 2], n); N.set(n, t * 3); if (!area[t]) N.fill(0, t * 3, t * 3 + 3) }
    for (let t = 0; t < F; t++) if (live[t] && area[t]) for (let e = 0; e < 3; e++) {
      const v = f[t * 3 + e]; let x = 0, y = 0, z = 0; for (const u of of[v]) if (live[u] && look[u] === look[t] && N[u * 3] * N[t * 3] + N[u * 3 + 1] * N[t * 3 + 1] + N[u * 3 + 2] * N[t * 3 + 2] > .64) { x += N[u * 3] * area[u]; y += N[u * 3 + 1] * area[u]; z += N[u * 3 + 2] * area[u] } const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l
      const k = `${v}|${look[t]}|${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)}`; let i = ids.get(k); if (i === undefined) { ids.set(k, (i = pos.length / 3)); pos.push(X[v * 3], X[v * 3 + 1], X[v * 3 + 2]); nor.push(x, y, z); G.forEach(({ a, n }, q) => { for (let c = 0; c < n; c++) rest[q].push(a[first[look[t]] * n + c]) }) } idx.push(i)
    }
return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), idx: Uint32Array.from(idx), rest: rest.map((r, i) => ({ a: Float32Array.from(r), n: G[i].n })) }
  }
}
