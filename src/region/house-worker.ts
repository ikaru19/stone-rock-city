import { buildSquare, jarang, netHeight, type HouseData, type Mesh, type Net } from './houses.ts'
import { SHEET, paintSigns } from './house-signs.ts'
import type { Square } from './square.ts'

// builds whole squares on another processor core; the game only receives finished lists
export type Order = { id: number; sq: Square; net: Net; /** for a phone: signs at half the size, and everything only in its simple form (`jauh`), together with the whole (`dua`), or the whole alone for a square that is there already (`dekat`) */ kecil?: 'jauh' | 'dua' | 'dekat' }
export type Reply = { id: number; data?: HouseData; sheet?: ImageBitmap; /** walls and leaves with everything, see `kecil` */ dekat?: { solid: Mesh; leaf: Mesh }; error?: string }
const meshes = (l: Mesh[]) => l.flatMap(m => [m.pos.buffer, m.nor.buffer, m.uv.buffer, m.col.buffer, m.idx.buffer, m.pieces.buffer]) as Transferable[], lists = (d: HouseData): Transferable[] => meshes([d.solid, d.leaf, d.signs]).concat([d.blocks.buffer, d.lamps.buffer, d.glow.buffer, d.doors.buffer, d.parks.buffer, d.mobil.buffer, d.smokes.buffer, d.sits.buffer] as Transferable[])
self.onmessage = (e: MessageEvent<Order>) => {
  const post = (r: Reply, t: Transferable[] = []) => (self as unknown as { postMessage(m: Reply, t: Transferable[]): void }).postMessage(r, t)
  try {
    const data = buildSquare(e.data.sq, netHeight(e.data.net)), { id, kecil } = e.data, dekat = kecil && kecil !== 'jauh' ? { solid: data.solid, leaf: data.leaf } : undefined, juga = dekat ? meshes([dekat.solid, dekat.leaf]) : []; let sheet: ImageBitmap | undefined
    if (kecil === 'dekat') { post({ id, dekat }, juga); return } if (kecil) { data.solid = jarang(data.solid); data.leaf = jarang(data.leaf) }
    if (data.boards.length && typeof OffscreenCanvas !== 'undefined') { const k = e.data.kecil ? .5 : 1, c = new OffscreenCanvas(SHEET * k, data.sheet * k), g = c.getContext('2d')!; g.scale(k, k); paintSigns(g, data.boards); sheet = c.transferToImageBitmap() } post({ id, data, sheet, dekat }, [...lists(data), ...juga, ...(sheet ? [sheet] : [])])
  } catch (x) { post({ id: e.data.id, error: x instanceof Error ? x.stack ?? x.message : String(x) }) }
}
