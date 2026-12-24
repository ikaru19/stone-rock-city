import { height } from '../layout'
import { build } from './build'
import type { Built } from './build'
import { HALF, Land, MODE, N, STEP, unpack } from './land'
import type { RegionRoads } from './land'
import type { Square } from './square'
/* Works out the squares on another processor core, so that riding never waits for them. */
type Job = { t: 'start'; roads: RegionRoads; land: ArrayBuffer; use: ArrayBuffer; squares: string[]; root: string; v: number } | { t: 'square'; ix: number; iz: number; lite: boolean; id: number } | { t: 'sheet' }
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage(m, t)
/** Tops of the woods above the ground, for the distant land. */
const CROWN: Record<string, number> = { hutan: 9, pinus: 10, bambu: 7, 'tepi-sungai': 6, 'kebun-apel': 2 }
let L: Land | null = null, root = '', v = 0; const has = new Set<string>(), kept = new Map<string, Promise<Square | null>>()
/** What people built in a square. The last eighty stay in memory. */
const built = (key: string): Promise<Square | null> => { if (!has.has(key)) return Promise.resolve(null); let q = kept.get(key); if (q) { kept.delete(key); kept.set(key, q); return q } q = fetch(`${root}${key}.json?v=${v}`).then(r => (r.ok ? (r.json() as Promise<Square>) : null)).catch(() => null); kept.set(key, q); if (kept.size > 80) kept.delete(kept.keys().next().value!); return q }
self.onmessage = async (e: MessageEvent<Job>) => {
  const j = e.data
  if (j.t === 'start') { MODE.templat = j.root.includes('templat'); L = new Land(j.roads, unpack(j.land), new Uint8Array(j.use), height); root = j.root; v = j.v; for (const k of j.squares) has.add(k); post({ t: 'ready' }) }
  else if (j.t === 'sheet') { const o = new Float32Array(N * N * 2); for (let b = 0, k = 0; b < N; b++) for (let a = 0; a < N; a++) { const x = a * STEP - HALF, z = b * STEP - HALF; o[k++] = L!.h(x, z, false); o[k++] = CROWN[L!.zone(x, z)] ?? 0 } post({ t: 'sheet', o }, [o.buffer]) }
  else { let b: Built; try { const near: Promise<Square | null>[] = []; for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) near.push(built(j.ix + a + '_' + (j.iz + c))); b = build(L!, j.ix, j.iz, j.lite, (await Promise.all(near)).filter(q => q !== null)) } catch (e) { post({ t: 'fail', key: j.ix + '_' + j.iz, why: String((e as Error).stack ?? e) }); return } const t: Transferable[] = [b.grid.buffer, b.flag.buffer, b.splat.buffer, b.trees.buffer, b.tiles.buffer, b.lamps.buffer, ...Object.values(b.solids).map(a => a.buffer)] as Transferable[]; for (const m of [b.ground, ...b.meshes]) if (m) t.push(m.pos.buffer, m.nor.buffer, m.uv.buffer, m.col.buffer, m.idx.buffer); if (b.coarse) t.push(b.coarse.buffer); if (b.net) t.push(b.net.h.buffer); post({ t: 'square', id: j.id, b }, [...new Set(t)]) }
}
