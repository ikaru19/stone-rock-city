import { buildSquare, netHeight, type HouseData, type Net } from './houses.ts'
import { SHEET, paintSigns } from './house-signs.ts'
import type { Square } from './square.ts'

// builds whole squares on another processor core; the game only receives finished lists
export type Order = { id: number; sq: Square; net: Net }
export type Reply = { id: number; data?: HouseData; sheet?: ImageBitmap; error?: string }
const lists = (d: HouseData): Transferable[] => [d.solid, d.leaf, d.signs].flatMap(m => [m.pos.buffer, m.nor.buffer, m.uv.buffer, m.col.buffer, m.idx.buffer, m.pieces.buffer]).concat([d.blocks.buffer, d.lamps.buffer, d.glow.buffer, d.doors.buffer, d.parks.buffer, d.smokes.buffer, d.sits.buffer]) as Transferable[]
self.onmessage = (e: MessageEvent<Order>) => {
  const post = (r: Reply, t: Transferable[] = []) => (self as unknown as { postMessage(m: Reply, t: Transferable[]): void }).postMessage(r, t)
  try {
    const data = buildSquare(e.data.sq, netHeight(e.data.net)); let sheet: ImageBitmap | undefined
    if (data.boards.length && typeof OffscreenCanvas !== 'undefined') { const c = new OffscreenCanvas(SHEET, data.sheet); paintSigns(c.getContext('2d')!, data.boards); sheet = c.transferToImageBitmap() } post({ id: e.data.id, data, sheet }, sheet ? [...lists(data), sheet] : lists(data))
  } catch (x) { post({ id: e.data.id, error: x instanceof Error ? x.stack ?? x.message : String(x) }) }
}
