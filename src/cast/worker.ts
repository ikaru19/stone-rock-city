import { make } from './loom'
import type { Kind } from './kinds'
/** Runs beside the page: people are cut and painted here, so the picture never waits for them. */
const port = self as unknown as { onmessage: (e: MessageEvent<{ id: number; kind: Kind; v: number; px: number }>) => void; postMessage(m: unknown, t: Transferable[]): void }
port.onmessage = ({ data: { id, kind, v, px } }) => { const m = make(kind, v, px), t = [m.skin, m.far].flatMap(s => [s.pos, s.nor, s.uv, s.col, s.si, s.sw, s.idx].flatMap(a => (a ? [a.buffer] : []))); port.postMessage({ id, m }, [...t, m.image]) }
