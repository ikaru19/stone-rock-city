import * as THREE from 'three'
import { Lights, PALE, QUAD, WARM, haloMat, nightUniforms as U, phase } from '../nightlight'
import { Rng, clamp } from '../util'
import { FLOOR, ROUND, STRIDE } from './blocks.ts'
import type { Homes } from './homes'
import { HEMAT } from '../engine/hemat'
import type { Region } from './region'
/* ------------------------------------------------------------------ *
 *  LAMPS: the light of street lamps and front doors outside the old   *
 *  town. A second light map, eight hundred metres wide, goes along    *
 *  with the player; it is worked out a little in every frame.         *
 * ------------------------------------------------------------------ */
/** On a phone six hundred metres, a little coarser. */ const N = HEMAT ? 250 : 400, CELL = HEMAT ? 2.4 : 2, WIDE = N * CELL, STEP = 100, LAYERS = 4, GN = 101, GC = 8
type Lamp = { x: number; y: number; z: number; /** no bulb to be seen: light, no halo */ bare?: boolean }
export class Lamps {
  group = new THREE.Group(); private halos = new Lights(...QUAD, 5200); private job: Generator<void> | null = null; private cx = 1e9; private cz = 1e9; private seen = -1; private wait = 0; private tex: THREE.DataArrayTexture[] = []; private turn = 0; private c = new THREE.Color()
  private wall = new Uint8Array(N * N); private sum = new Float32Array(N * N * 3); private side = new Float32Array(N * N * 4); private hy = new Float32Array(N * N); private hw = new Float32Array(N * N); private ph = new Float32Array(N * N); private g = new Float32Array(GN * GN); private near = new Map<number, Lamp[]>()
  /** raised when a village comes or goes */ version = 0; /** for tests */ stats = { lamps: 0, bakes: 0, longest: 0 }
  constructor(private R: Region, private homes: () => Homes | null) { const m = new THREE.Mesh(this.halos.g, haloMat()); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); this.group.visible = false; this.group.matrixAutoUpdate = false }
  /** How bright a lamp makes this place, 0..1: who stands in the light is seen from further away. */
  lit(x: number, z: number) { let d = 1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of this.near.get((Math.floor(x / 16) + a) * 65536 + Math.floor(z / 16) + b) ?? []) d = Math.min(d, Math.abs(l.x - x) + Math.abs(l.z - z)); return clamp(1.15 - d / 11) }
  /** `hour` 0..24. By day nothing has to be done. */
  update(dt: number, x: number, z: number, hour: number) {
    const dark = hour > 16.7 || hour < 5.8; this.group.visible = dark && U.nlOn.value.w > 0; if (!dark) return; const t = performance.now()
    if (!this.job && (this.wait -= dt) <= 0) { this.wait = 1.2; const v = this.R.version * 1000 + this.version, far = Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)); if (far > STEP || v !== this.seen) { this.seen = v; this.cx = Math.round(x / STEP) * STEP; this.cz = Math.round(z / STEP) * STEP; this.job = this.bake() } }
    if (this.job) { while (performance.now() - t < 2.2) if (this.job.next().done) { this.job = null; break } this.stats.longest = Math.max(this.stats.longest, performance.now() - t) }
  }
  private *bake(): Generator<void> {
    const x0 = this.cx - WIDE / 2, z0 = this.cz - WIDE / 2, { wall, sum, side, hy, hw, ph, g, R } = this, all: Lamp[] = []; for (const a of [sum, side, hy, hw, ph, wall]) a.fill(0); yield
    for (let j = 0; j < GN; j++) { for (let i = 0; i < GN; i++) g[j * GN + i] = R.land.h(x0 + i * GC, z0 + j * GC, false); if (j % 6 === 5) yield }
    const ground = (x: number, z: number) => { const u = clamp((x - x0) / GC, 0, GN - 1.001), v = clamp((z - z0) / GC, 0, GN - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * GN + i; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + GN] * (1 - a) + g[k + GN + 1] * a) * b }, take = (p: Float32Array, bare = false) => { for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - this.cx) < WIDE / 2 - 3 && Math.abs(p[i + 2] - this.cz) < WIDE / 2 - 3) all.push({ x: p[i], y: p[i + 1], z: p[i + 2], bare }) }
    for (const s of R.squares.values()) take(s.lamps); for (const h of this.homes()?.all.values() ?? []) if (h.view) { take(h.view.data.lamps); take(h.view.data.glow, true) } yield
    // walls stop light: everything of a house that is large and higher than a man
    for (const h of [...(this.homes()?.all.values() ?? [])]) { if (!h.view) continue; const s = (h.view.blocks as unknown as { s: Float32Array }).s; for (let o = 0, q = 0; o < s.length; o += STRIDE, q++) { if (q % 900 === 899) yield; if (s[o + 8] & (FLOOR | ROUND) || s[o + 3] * s[o + 4] < 2.2 || s[o + 6] < s[o + 5] + 2.2) continue; const x = s[o], z = s[o + 1], w = s[o + 3], d = s[o + 4], c = Math.cos(s[o + 2]), e = Math.sin(s[o + 2]), r = Math.hypot(w, d); if (Math.abs(x - this.cx) > WIDE / 2 - r - 2 || Math.abs(z - this.cz) > WIDE / 2 - r - 2) continue; for (let j = Math.floor((z - r - z0) / CELL); j <= (z + r - z0) / CELL; j++) for (let i = Math.floor((x - r - x0) / CELL); i <= (x + r - x0) / CELL; i++) { const X = x0 + (i + .5) * CELL - x, Z = z0 + (j + .5) * CELL - z; if (Math.abs(X * c - Z * e) < w && Math.abs(X * e + Z * c) < d) wall[j * N + i] = 1 } } yield }
    const H0 = this.halos, c = this.c, near = new Map<number, Lamp[]>(); H0.n = 0; let q = 0; for (const L of all) {
      if (++q % 10 === 0) yield; { const k = Math.floor(L.x / 16) * 65536 + Math.floor(L.z / 16), l = near.get(k); l ? l.push(L) : near.set(k, [L]) }
      // the same three sorts of lamps as in the old town, see nightlight.ts
      const H = clamp(L.y - ground(L.x, L.z), 1, 16), f = phase(L.x, L.z), r = new Rng(Math.floor(L.x * 31 + L.z * 71)), door = H < 3.1, garden = !door && H < 4.4, far = door ? 9 : clamp(H * 4.7, 14, 34), str = r.range(.86, 1.12) * (door ? .32 : garden ? .72 : 1); c.copy(WARM).lerp(PALE, door ? r.range(0, .5) : garden ? r.range(.5, 1) : r.range(0, .7)); const top = Math.max(c.r, c.g, c.b); c.multiplyScalar(1 / top); if (!L.bare) H0.add(L.x, L.y, L.z, f, c, door ? .5 : garden ? .62 : 1, door ? .42 : garden ? .75 : 1.25)
      const li = (L.x - x0) / CELL, lj = (L.z - z0) / CELL, i0 = Math.max(2, Math.floor(li - far / CELL)), i1 = Math.min(N - 3, Math.ceil(li + far / CELL)), j0 = Math.max(2, Math.floor(lj - far / CELL)), j1 = Math.min(N - 3, Math.ceil(lj + far / CELL)), R4 = far ** 4
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const X = x0 + (i + .5) * CELL, Z = z0 + (j + .5) * CELL, dx = L.x - X, dz = L.z - Z, d2 = dx * dx + dz * dz; if (d2 > far * far) continue; const k = j * N + i, dy = Math.max(L.y - ground(X, Z), .6), win = 1 - (d2 * d2) / R4, e0 = (str * win * win * Math.pow((H * H) / (d2 + dy * dy), 1.15)) / H; if (e0 * dy < .002 && e0 * Math.sqrt(d2) < .002) continue
        const di = i + .5 - li, dj = j + .5 - lj, steps = Math.ceil(Math.hypot(di, dj)); let block = 0; for (let s = 1; s < steps; s++) { const t = s / steps; block += wall[Math.floor(lj + dj * t) * N + Math.floor(li + di * t)] } const e = e0 * Math.exp(-block * CELL * .75); if (e * H < .002) continue
        const u = e * dy; sum[k * 3] += u * c.r; sum[k * 3 + 1] += u * c.g; sum[k * 3 + 2] += u * c.b; if (dx > 0) side[k * 4] += e * dx; else side[k * 4 + 1] -= e * dx; if (dz > 0) side[k * 4 + 2] += e * dz; else side[k * 4 + 3] -= e * dz; const v = (u + e * Math.sqrt(d2) * .3) ** 2; hw[k] += v; hy[k] += v * L.y; ph[k] += v * f
      }
    }
    // two sheets take turns: one is drawn while the other is written
    let tex = this.tex[this.turn]; if (!tex) { tex = this.tex[this.turn] = new THREE.DataArrayTexture((HEMAT && this.tex[this.turn ^ 1]?.image.data as Uint16Array<ArrayBuffer> /* the other one is on the graphics card long since */) || new Uint16Array(N * N * 4 * LAYERS), N, N, LAYERS); tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter } this.turn ^= 1
    const data = tex.image.data as unknown as Uint16Array, hf = THREE.DataUtils.toHalfFloat, n = N * N, half = hf(.5); for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const k = j * N + i, v = hw[k], a = k * 4, b = (n + k) * 4, d = (2 * n + k) * 4, y = ground(x0 + (i + .5) * CELL, z0 + (j + .5) * CELL); if (v > 1e-9) { data[a] = hf(sum[k * 3]); data[a + 1] = hf(sum[k * 3 + 1]); data[a + 2] = hf(sum[k * 3 + 2]); data[a + 3] = hf(hy[k] / v); for (let s = 0; s < 4; s++) data[b + s] = hf(side[k * 4 + s]); data[d + 1] = hf(ph[k] / v) } else { data[a] = data[a + 1] = data[a + 2] = data[b] = data[b + 1] = data[b + 2] = data[b + 3] = 0; data[a + 3] = hf(y + 6); data[d + 1] = half } data[d] = hf(y); data[d + 2] = wall[k] ? 15360 : 0 } if (j % 8 === 7) yield }
    tex.needsUpdate = true; U.nlMapB.value = tex; U.nlBoxB.value.set(x0, z0, 1 / WIDE, 1 / WIDE); H0.done(); this.near = near; this.stats.lamps = all.length; this.stats.bakes++
  }
}
