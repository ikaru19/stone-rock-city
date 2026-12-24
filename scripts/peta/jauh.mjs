/* The villages from far away: node scripts/peta/jauh.mjs [folder]. Reads all squares of public/peta and writes jauh.bin: sixteen bytes per house, enough for a roof and four walls in the right colours.
 * Run it again whenever squares were made again. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { styleOf } from '../../src/region/house-style.ts'
const DIR = process.argv[2] ?? new URL('../../public/peta', import.meta.url).pathname, rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), pack = c => ((c[0] >> 3) << 11) | ((c[1] >> 2) << 5) | (c[2] >> 3), hash = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v) }
const out = []; for (const f of readdirSync(DIR)) { if (!/^-?\d+_-?\d+\.json$/.test(f)) continue; const s = JSON.parse(readFileSync(join(DIR, f), 'utf8')), st = styleOf(s.district); for (const q of s.plots) if (q.home) out.push([q.home, q.y, st]) }
const b = Buffer.alloc(out.length * 16), RED = [150, 82, 62], ZINC = [176, 172, 166], FLAT = [168, 164, 156]
out.forEach(([h, y, st], i) => {
  const o = i * 16, turn = h.roof === 'pelana-depan', w = turn ? h.d : h.w, d = turn ? h.w : h.d, a = ((((h.a + (turn ? Math.PI / 2 : 0)) / (Math.PI * 2)) % 1) + 1) % 1, r = hash(h.x, h.z), flat = h.roof === 'dak', t = rgb(st.roofs[Math.floor(r * st.roofs.length)]), k = .84 + .26 * hash(h.z, h.x), tile = flat ? FLAT : h.roof === 'seng' ? ZINC : RED.map((v, j) => Math.min(255, v * t[j] / 225 * k)), wall = rgb(st.walls[Math.min(st.walls.length - 1, Math.floor((h.tone ?? r) * st.walls.length))]).map(v => v * .9)
  b.writeInt16LE(Math.round(h.x * 6), o); b.writeInt16LE(Math.round(h.z * 6), o + 2); b.writeInt16LE(Math.round(y * 64), o + 4); b[o + 6] = Math.round(a * 255.99) & 255; b[o + 7] = Math.min(255, Math.round(w * 6)); b[o + 8] = Math.min(255, Math.round(d * 6)); b[o + 9] = Math.min(255, Math.round((h.floor + h.floors * 3.05) * 12))
  b[o + 10] = flat ? 0 : Math.min(255, Math.round((d / 2 + .5) * (h.roof === 'seng' ? .22 : st.slope) * 30)); b[o + 11] = h.roof === 'limasan' ? 1 : 0; b.writeUInt16LE(pack(tile), o + 12); b.writeUInt16LE(pack(wall), o + 14)
})
writeFileSync(join(DIR, 'jauh.bin'), gzipSync(b, { level: 9 })); console.log(out.length, 'houses,', b.length >> 10, 'KB,', gzipSync(b).length >> 10, 'KB packed')
