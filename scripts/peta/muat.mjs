// The land for tools: import { muat } from './muat.mjs'; const L = muat(); L.h(x, z), L.road(x, z), L.zone(x, z), L.water(x, z), L.roads
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Land } from '../../src/region/land.ts'
import { unpack } from '../../src/region/land.ts'
import { height } from '../../src/layout.ts'
export const muat = (dir = new URL('../../public/peta/', import.meta.url)) => { const f = n => readFileSync(new URL(n, dir)), raw = n => { const b = gunzipSync(f(n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; return new Land(JSON.parse(f('jalan.json')), unpack(raw('tanah.bin')), new Uint8Array(raw('guna.bin')), height) }
