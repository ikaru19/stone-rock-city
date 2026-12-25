// PLACES FOR VEHICLES WITH A JOB, written into the finished squares and into nama.json: node scripts/peta/parkir.mjs [public/peta]
// scripts/peta/parkir-dinas.json holds them: `kavling` by the id of a plot (null = none here, although the name sounds like it), `lepas` for places without a plot, such as the closed ends of the big roads.
// Run it after gabung.mjs and after nama.json was written. Running it twice changes nothing.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const SINI = dirname(fileURLToPath(import.meta.url)), PETA = process.argv[2] ?? join(SINI, '../../public/peta'), D = JSON.parse(readFileSync(join(SINI, 'parkir-dinas.json'), 'utf8')), Q = 256
let n = 0; const sisa = new Set(Object.keys(D.kavling)), kotak = JSON.parse(readFileSync(join(PETA, 'daftar.json'), 'utf8')), nama = Array.isArray(kotak) ? kotak : kotak.kotak ?? kotak.squares ?? Object.keys(kotak)
for (const k of nama) { const f = join(PETA, (k.key ?? k) + '.json'); let t; try { t = readFileSync(f, 'utf8') } catch { continue } if (![...sisa].some(id => t.includes(`"${id}"`))) continue; const s = JSON.parse(t); let ganti = false
  for (const p of s.plots) if (p.id in D.kavling) { p.parkirDinas = D.kavling[p.id]; sisa.delete(p.id); n++; ganti = true } if (ganti) writeFileSync(f, JSON.stringify(s)) }
const N = join(PETA, 'nama.json'), J = JSON.parse(readFileSync(N, 'utf8')); const sama = q => D.lepas.some(e => e.x === q.x && e.z === q.z); J.parkirDinas = [...D.lepas, ...(J.parkirDinas ?? []).filter(q => !sama(q))] /* those of the landmarks stay, dinas.mjs writes them anew */; writeFileSync(N, JSON.stringify(J))
console.log('plots', n, 'places without a plot', D.lepas.length, sisa.size ? 'NOT FOUND: ' + [...sisa].join(', ') : '')
