/* A short stamp of the land and the roads. The squares carry it in daftar.json: when it differs, the plots were made for an older land and must be made again. */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { muat } from './muat.mjs'
export const cap = () => { const h = createHash('sha1'); for (const f of ['../../public/peta/jalan.json', '../../public/peta/tanah.bin', '../../src/layout.ts']) h.update(readFileSync(new URL(f, import.meta.url))); /* and the heights themselves, beside every road: land.ts can change them without a new file */ const L = muat(), J = JSON.parse(readFileSync(new URL('../../public/peta/jalan.json', import.meta.url))); let t = ''; for (const r of J.roads) for (let i = 0; i < r.p.length; i += 5) for (const e of [0, 14]) t += L.h(r.p[i][0] + e, r.p[i][2] + e, false).toFixed(2) + ','; h.update(t); return h.digest('hex').slice(0, 10) }
