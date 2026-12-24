// Prints the height profile of roads: node scripts/peta/profil.mjs "Jalan Mantol" [step]
import { readFileSync } from 'node:fs'
const J = JSON.parse(readFileSync(new URL('../../public/peta/jalan.json', import.meta.url), 'utf8')), step = +(process.argv[3] ?? 150)
for (const n of process.argv[2].split(',')) { const r = J.roads.find(q => q.name === n); let s = 0, next = 0, o = ''; r.p.forEach((p, i) => { if (i) s += Math.hypot(p[0] - r.p[i - 1][0], p[2] - r.p[i - 1][2]); if (s >= next) { o += `${s | 0}m (${p[0] | 0},${p[2] | 0}) ${p[1].toFixed(0)}  `; next += step } }); console.log(n, r.bridge ?? '', '\n ', o) }
