// Every alley of the squares as a thin line with its name, for the round map, the big map and the street sign: public/peta/gang.json
// Runs by itself at the end of tulis.mjs, so what is on paper is what can be walked. By hand: node scripts/peta/gang-peta.mjs [folder]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export function gangPeta(dir = 'public/peta') {
  const names = [], no = new Map(), g = []
  const thin = p => { if (p.length < 3) return p; const [a, b] = [p[0], p[p.length - 1]], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1; let k = -1, far = .4; for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((p[i][0] - a[0]) * dz - (p[i][2] - a[2]) * dx) / L; if (d > far) { far = d; k = i } } return k < 0 ? [a, b] : [...thin(p.slice(0, k + 1)).slice(0, -1), ...thin(p.slice(k))] }
  for (const f of readdirSync(dir)) if (/^-?\d+_-?\d+\.json$/.test(f)) for (const a of JSON.parse(readFileSync(join(dir, f), 'utf8')).alleys) { if (!no.has(a.name)) { no.set(a.name, names.length); names.push(a.name) } g.push([no.get(a.name), Math.round(a.w * 10), a.kind === 'stairs' ? 1 : 0, ...thin(a.p).flatMap(q => [Math.round(q[0] * 2), Math.round(q[2] * 2)])]) }
  writeFileSync(join(dir, 'gang.json'), JSON.stringify({ v: 1, names, g })); return g.length
}
if (process.argv[1]?.endsWith('gang-peta.mjs')) console.log('alleys on the map:', gangPeta(process.argv[2]))
