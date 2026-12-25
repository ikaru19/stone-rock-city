import type { RegionRoad } from './region'
/* ------------------------------------------------------------------ *
 *  HOW FAR IT IS ALONG THE ROADS, for whoever has to be carried off:  *
 *  one walk over the net of all roads, a few milliseconds, only when  *
 *  somebody asks. One-way signs do not count, an ambulance goes in.   *
 * ------------------------------------------------------------------ */
type XZ = { x: number; z: number }
/** Metres between the ends of two roads that meet without a shared point (the seam of the old town). */
const SEAM = 14, WILD = 1.6 /* a metre across the fields counts as this many on the road */, { hypot, min, round, floor } = Math
export class Jarak {
  private X: number[] = []; private Z: number[] = []; private to: number[][] = [] /* point, metres, point, metres .. */
  private build() {
    const id = new Map<string, number>(), cell = new Map<string, number[]>(), at = (x: number, z: number) => { const k = round(x * 20) + '_' + round(z * 20); let n = id.get(k); if (n === undefined) { id.set(k, (n = this.X.length)); this.X.push(x); this.Z.push(z); this.to.push([]); const c = floor(x / SEAM) + '_' + floor(z / SEAM), l = cell.get(c); if (l) l.push(n); else cell.set(c, [n]) } return n }, tie = (a: number, b: number) => { const d = hypot(this.X[a] - this.X[b], this.Z[a] - this.Z[b]); this.to[a].push(b, d); this.to[b].push(a, d) }, ends: number[] = []
    for (const r of this.roads) { let o = -1; for (const q of r.p) { const n = at(q[0], q[1]); if (o >= 0 && n !== o) tie(o, n); if (o < 0) ends.push(n); o = n } ends.push(o) }
    for (const n of ends) { if (n < 0 || this.to[n].length > 2) continue; const x = this.X[n], z = this.Z[n]; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const m of cell.get(floor(x / SEAM + i) + '_' + floor(z / SEAM + j)) ?? []) if (m !== n && m !== this.to[n][0] && hypot(this.X[m] - x, this.Z[m] - z) < SEAM) tie(n, m) }
  }
  constructor(private roads: readonly Pick<RegionRoad, 'p'>[]) {}
  /** Metres from a to each of the places, in their order; only what no road leads to is measured straight, and dearer. */
  dari(a: XZ, ke: readonly XZ[]): number[] {
    if (!this.X.length) this.build(); const { X, Z, to } = this, N = X.length, D = new Float64Array(N).fill(1e9), hd: number[] = [], hn: number[] = [], out = ke.map(() => 1e9)
    const push = (d: number, n: number) => { let i = hd.length; hd.push(d); hn.push(n); while (i) { const p = (i - 1) >> 1; if (hd[p] <= d) break; hd[i] = hd[p]; hn[i] = hn[p]; i = p } hd[i] = d; hn[i] = n }, pop = () => { const n = hn[0], d = hd.pop()!, m = hn.pop()!, L = hd.length; if (L) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && hd[c + 1] < hd[c]) c++; if (hd[c] >= d) break; hd[i] = hd[c]; hn[i] = hn[c]; i = c } hd[i] = d; hn[i] = m } return n }
    // from where he lies to every road close by, and from the nearest one if there is none
    let near = 0, b = 1e9; for (let i = 0; i < N; i++) { const d = hypot(X[i] - a.x, Z[i] - a.z); if (d < b) { b = d; near = i } if (d < 60) { D[i] = d * WILD; push(D[i], i) } } if (b >= 60) { D[near] = b * WILD; push(D[near], near) }
    while (hd.length) { const d = hd[0], n = pop(); if (d > D[n]) continue; const l = to[n]; for (let i = 0; i < l.length; i += 2) { const e = d + l[i + 1]; if (e < D[l[i]]) { D[l[i]] = e; push(e, l[i]) } } }
    ke.forEach((k, j) => { for (let i = 0; i < N; i++) { const d = hypot(X[i] - k.x, Z[i] - k.z); if (d < 40) out[j] = min(out[j], D[i] + d) } if (out[j] >= 1e9) out[j] = hypot(k.x - a.x, k.z - a.z) * WILD }); return out
  }
}
