/* THE FACE OF EVERY BIG ROAD: what stands in the front row, metre by metre. Written by hand after docs/peta-besar/kenal/*.md (what people see from the saddle) and the first test drive (kenal/uji-1.md: 73 of 100 buildings were the same shop, so nobody knew where he was).
 * Shops stand where people get off: at a junction of big roads and round a market. Everywhere else families live there, with a yard, a wall to the knee and a tree. kavling.mjs asks `wajah` for every front plot, gabung.mjs asks `DAGANG` which goods belong to a road. */
import * as G from './geo.mjs'
/** Mixes in percent. rumah = house with a yard, gudang = store with a big door, kebun = open ground between the houses, omah = old villa with a deep garden. */
const RAMAI = { toko: 58, warung: 9, kos: 5, rumah: 14, bengkel: 3, parkir: 6, gudang: 5 }
/** One entry per road: list of stretches [from, to (share of the length), left, right?]. Left and right as in peta.json, seen in the direction of the line. `mundur` = yard in front of a house, `toko` = paved yard in front of a shop, `lebar` = front of a house, `dalam` = depth of the front row, `tipe` = kinds of houses, `ladang` = what grows on open ground. */
export const JALAN = {
  // Panglima Sudirman: old villas behind deep gardens, schools, offices, under trees with white feet
  sudirman: { mundur: [5.5, 9], lebar: [12, 18], dalam: 19, tipe: { 'joglo-desa': 5, vila: 3, tumbuh: 1 }, ladang: ['kebun-bunga', 'halaman'], ruas: [[0, 1, { rumah: 64, omah: 14, toko: 8, kos: 3, kebun: 5, parkir: 4, warung: 2 }]] },
  // Hasanuddin: short, quiet, walls and big trees, boarding houses for pupils
  hasanudin: { mundur: [4, 7], lebar: [10, 15], dalam: 17, tipe: { 'joglo-desa': 4, tumbuh: 3, vila: 2 }, ladang: ['halaman', 'kebun-bunga'], ruas: [[0, 1, { rumah: 66, omah: 10, kos: 10, toko: 5, kebun: 7, warung: 2 }]] },
  // Suropati: climbs between river stone walls, small houses close to the road, a food stall at every bend
  suropati: { mundur: [2.4, 4.4], lebar: [7, 10], dalam: 14, tipe: { kampung: 5, tumbuh: 3, 'joglo-desa': 2 }, ladang: ['kebun-sayur', 'halaman'], ruas: [[0, .5, { rumah: 58, kos: 8, toko: 16, warung: 9, bengkel: 3, kebun: 6 }], [.5, 1, { rumah: 62, warung: 8, toko: 8, kos: 4, kebun: 16, gudang: 2 }]] },
  trunojoyo: { mundur: [4, 7], lebar: [10, 16], dalam: 17, tipe: { vila: 4, 'joglo-desa': 3, tumbuh: 3 }, ladang: ['sawah', 'kebun-sayur', 'kebun-bunga'], ruas: [[0, .35, { rumah: 50, vila: 12, toko: 13, warung: 8, kebun: 12, parkir: 3 }], [.35, 1, { vila: 34, rumah: 28, warung: 8, kebun: 26, toko: 4 }]] },
  payung: { mundur: [2.4, 4], lebar: [8, 11], ladang: ['kebun-sayur'], ruas: [[0, 1, { rumah: 45, warung: 20, kebun: 35 }]] },
  pujon: { mundur: [3, 5], lebar: [9, 12], ladang: ['kebun-sayur', 'jagung'], ruas: [[0, 1, { rumah: 55, warung: 10, toko: 5, kebun: 30 }]] },
  brantas: { mundur: [2.4, 4.5], lebar: [8, 11], dalam: 15, tipe: { tumbuh: 4, 'joglo-desa': 3, kampung: 2 }, ladang: ['halaman', 'kebun-bunga'], ruas: [[0, 1, { rumah: 52, toko: 24, kos: 8, warung: 6, parkir: 4, kebun: 6 }]] },
  // Bukit Berbunga: nurseries; the shops there sell what grows
  kembang: { mundur: [4, 7], lebar: [10, 14], dalam: 17, ladang: ['kebun-bunga', 'kebun-bunga', 'kebun-sayur'], ruas: [[0, .6, { rumah: 38, toko: 18, kebun: 26, warung: 6, omah: 6, parkir: 4 }], [.6, 1, { rumah: 44, kebun: 34, toko: 8, warung: 6, vila: 6 }]] },
  // Punten to Junggo: farmers, stores of vegetables with a truck in front, apple gardens down to the asphalt
  punten: { mundur: [4, 7], lebar: [10, 14], dalam: 17, ladang: ['kebun-apel', 'kebun-sayur'], ruas: [[0, 1, { rumah: 50, gudang: 9, toko: 9, warung: 8, kebun: 24 }]] },
  tulungrejo: { mundur: [4, 7], lebar: [10, 14], dalam: 17, ladang: ['kebun-apel', 'kebun-sayur'], ruas: [[0, 1, { rumah: 46, gudang: 11, toko: 6, warung: 9, vila: 4, kebun: 24 }]] },
  cangar: { mundur: [3, 6], lebar: [9, 13], ladang: ['kebun-sayur', 'kebun-sayur', 'kebun-apel'], ruas: [[0, 1, { rumah: 44, gudang: 13, warung: 7, toko: 4, kebun: 32 }]] },
  sumberbrantas: { mundur: [2.6, 5], lebar: [9, 12], ladang: ['kebun-sayur'], ruas: [[0, 1, { rumah: 50, gudang: 14, warung: 6, toko: 4, kebun: 26 }]] },
  // Diponegoro: the one road that really is shops, shoulder to shoulder, with a strip of paving
  diponegoro: { mundur: [3, 5], lebar: [8, 12], toko: [1.6, 3.4], ruas: [[0, 1, { toko: 64, kos: 5, rumah: 12, warung: 6, bengkel: 4, parkir: 6, gudang: 3 }]] },
  'imam-bonjol': { mundur: [3, 6], lebar: [9, 13], ruas: [[0, 1, { toko: 32, rumah: 32, omah: 8, warung: 12, kos: 8, parkir: 8 }]] },
  'pattimura-atas': { mundur: [3, 5], lebar: [9, 12], ruas: [[0, 1, { toko: 44, rumah: 24, warung: 10, kos: 8, bengkel: 6, parkir: 8 }]] },
  pattimura: { mundur: [3.5, 6], lebar: [9, 13], ruas: [[0, 1, { rumah: 38, toko: 26, bengkel: 6, warung: 9, kos: 6, gudang: 6, parkir: 4, kebun: 5 }]] },
  'dewi-sartika': { mundur: [3, 5], lebar: [8, 12], ruas: [[0, .5, { toko: 46, gudang: 16, warung: 12, rumah: 14, parkir: 8, bengkel: 4 }], [.5, 1, { rumah: 44, toko: 22, kos: 8, warung: 10, gudang: 8, kebun: 8 }]] },
  'sultan-agung': { mundur: [5, 8], lebar: [12, 17], dalam: 18, tipe: { vila: 4, tumbuh: 3, 'joglo-desa': 2 }, ladang: ['halaman', 'kebun-bunga'], ruas: [[0, 1, { rumah: 44, omah: 14, toko: 14, warung: 12, parkir: 8, kebun: 8 }]] },
  // Abdul Gani: down along garden walls first, cypresses and a black stone wall further on
  'gani-bawah': { mundur: [3.5, 6], lebar: [10, 14], dalam: 16, tipe: { tumbuh: 4, 'joglo-desa': 3, vila: 2 }, ladang: ['halaman', 'kebun-bunga'], ruas: [[0, 1, { rumah: 58, kos: 14, toko: 10, warung: 8, kebun: 10 }]] },
  'gani-atas': { mundur: [4, 7], lebar: [10, 15], dalam: 17, tipe: { vila: 4, 'joglo-desa': 3, tumbuh: 2 }, ladang: ['kebun-apel', 'kebun-bunga'], ruas: [[0, 1, { rumah: 44, vila: 18, warung: 6, toko: 5, kebun: 27 }]] },
  'agus-salim': { mundur: [2.6, 4.5], lebar: [8, 11], dalam: 15, ruas: [[0, .4, { toko: 40, rumah: 34, kos: 10, warung: 10, parkir: 6 }], [.4, 1, { rumah: 52, toko: 18, kos: 12, warung: 8, kebun: 10 }]] },
  'agus-salim-ngisor': { mundur: [3, 5], lebar: [9, 12], ruas: [[0, 1, { toko: 34, rumah: 34, warung: 12, parkir: 10, kos: 10 }]] },
  // Ir. Soekarno: coach parks and big shops, rice fields between them, never two rows of shutters
  soekarno: { mundur: [5, 9], lebar: [11, 16], dalam: 19, toko: [4.5, 7.5], tipe: { tumbuh: 4, kampung: 3, 'joglo-desa': 2 }, ladang: ['sawah', 'sawah', 'kebun-sayur', 'jagung'], ruas: [[0, .3, { rumah: 26, toko: 36, kebun: 16, parkir: 8, gudang: 6, bengkel: 6, warung: 8 }], [.3, .62, { toko: 58, parkir: 14, rumah: 12, kebun: 12, warung: 8, gudang: 5, bengkel: 3 }], [.62, 1, { rumah: 24, toko: 18, kebun: 34, gudang: 8, parkir: 6, bengkel: 4, warung: 6 }]] },
  'kota-besar': { mundur: [5, 8], lebar: [10, 15], dalam: 18, toko: [4, 7], ladang: ['sawah', 'kebun-sayur'], ruas: [[0, 1, { toko: 28, gudang: 18, rumah: 24, bengkel: 8, warung: 8, kebun: 14 }]] },
  // Hatta, Pendem: wide open rice land, houses in clusters, trucks
  hatta: { mundur: [4.5, 8], lebar: [10, 15], dalam: 18, toko: [3.5, 6.5], tipe: { tumbuh: 3, kampung: 4, 'joglo-desa': 2 }, ladang: ['sawah', 'sawah', 'jagung'], ruas: [[0, 1, { rumah: 36, kebun: 32, toko: 12, gudang: 8, warung: 7, bengkel: 5 }]] },
  // Oro-Oro Ombo: a level road along the hip of the mountain. Right: families, a stable, a villa. Left: open, the valley
  'oro-oro-ombo': { mundur: [4, 7], lebar: [10, 14], dalam: 16, tipe: { kampung: 4, tumbuh: 3, 'joglo-desa': 2 }, ladang: ['jagung', 'kebun-sayur', 'kebun-bunga'], ruas: [[0, .16, { rumah: 40, toko: 22, warung: 12, kos: 8, kebun: 18 }], [.16, .36, { kebun: 40, warung: 24, parkir: 20, rumah: 16 }], [.36, 1, { kebun: 58, rumah: 24, warung: 14, toko: 4 }, { rumah: 58, toko: 9, warung: 8, vila: 6, kandang: 4, gudang: 3, kebun: 12 }]] },
  tlekung: { mundur: [3.5, 6], lebar: [10, 14], ladang: ['jagung', 'kebun-sayur'], ruas: [[0, 1, { kebun: 52, rumah: 34, warung: 8, toko: 3, kandang: 3 }]] },
  'hasanudin-kidul': { mundur: [3.5, 6], lebar: [10, 14], ladang: ['jagung', 'sawah', 'kebun-sayur'], ruas: [[0, 1, { rumah: 44, kebun: 38, warung: 6, toko: 4, kandang: 4, gudang: 4 }]] },
  // Junrejo: a village of rice, bamboo and stone cutters; the mortars stand in one row only
  junrejo: { mundur: [3.5, 6.5], lebar: [10, 14], dalam: 17, tipe: { 'joglo-desa': 5, kampung: 4, tumbuh: 1 }, ladang: ['sawah', 'sawah', 'jagung'], ruas: [[0, .4, { rumah: 50, kebun: 32, warung: 7, gudang: 5, toko: 4, kandang: 2 }], [.4, .62, { toko: 30, rumah: 36, warung: 10, kebun: 14, bengkel: 4, gudang: 6 }], [.62, 1, { rumah: 56, kebun: 26, warung: 7, toko: 5, gudang: 6 }]] },
  'junrejo-kidul': { mundur: [3.5, 6], lebar: [10, 14], tipe: { 'joglo-desa': 4, kampung: 4, tumbuh: 1 }, ladang: ['sawah', 'jagung'], ruas: [[0, 1, { rumah: 46, kebun: 38, warung: 6, gudang: 5, toko: 5 }]] },
  'lingkar-kidul': { mundur: [4, 7], lebar: [10, 15], ladang: ['jagung', 'kebun-sayur'], ruas: [[0, 1, { rumah: 32, gudang: 14, kebun: 36, warung: 8, bengkel: 5, toko: 5 }]] },
  // Pandanrejo: strawberry and orange gardens behind bamboo, houses on river stone
  pandanrejo: { mundur: [3.5, 6], lebar: [10, 14], dalam: 16, tipe: { 'joglo-desa': 4, kampung: 4, tumbuh: 2 }, ladang: ['kebun-apel', 'kebun-sayur', 'kebun-apel'], ruas: [[0, .55, { kebun: 40, rumah: 44, warung: 7, toko: 4, gudang: 5 }], [.55, 1, { rumah: 50, kebun: 30, warung: 7, gudang: 6, toko: 7 }]] },
  // Giripurno: corn hung up to dry, stables, stores
  giripurno: { mundur: [3.5, 6], lebar: [10, 14], dalam: 16, tipe: { 'joglo-desa': 4, kampung: 5, tumbuh: 1 }, ladang: ['jagung', 'jagung', 'kebun-sayur'], ruas: [[0, 1, { rumah: 48, kebun: 32, warung: 6, gudang: 6, kandang: 4, toko: 4 }]] },
}
const LAIN = { mundur: [3.5, 6], lebar: [9, 13], ladang: ['kebun-sayur'], ruas: [[0, 1, { rumah: 50, toko: 14, warung: 8, kebun: 20, kos: 4, gudang: 4 }]] }
/** Which goods belong to a road; the rest sells what everybody needs. Souvenirs are for the coaches on the big road only (kenal/uji-1.md, number 4). */
export const DAGANG = { soekarno: 'oleh', kembang: 'kembang', junrejo: 'batu', 'dewi-sartika': 'pasar', sudirman: 'kantor', hasanudin: 'kantor', hatta: 'sopir', 'kota-besar': 'sopir', punten: 'desa', tulungrejo: 'desa', cangar: 'desa', sumberbrantas: 'desa', giripurno: 'desa', pandanrejo: 'desa', tlekung: 'desa', 'hasanudin-kidul': 'desa', 'junrejo-kidul': 'desa', payung: 'desa', pujon: 'desa' }
/** What a front plot at (x, z) beside main road r becomes: { mix, ...the measures of that road }. `ramai`: places where shops belong, see tempatRamai. */
export function wajah(r, x, z, ramai) {
  const J = JALAN[r.id] ?? LAIN, q = G.onLine(r.p, x, z), t = q.s / (r.len || 1), c = G.pointOn(r.p, q.s), kiri = (x - c.x) * -c.tz + (z - c.z) * c.tx < 0, [, , a, b] = J.ruas.find(e => t >= e[0] && t <= e[1]) ?? J.ruas[0]; let mix = kiri ? a : b ?? a, sibuk = 0
  for (const m of ramai) sibuk = Math.max(sibuk, 1 - G.clamp((Math.hypot(m.x - x, m.z - z) - m.R * .6) / (m.R * .4), 0, 1)); if (sibuk > 0) { const o = {}; for (const k of new Set([...Object.keys(mix), ...Object.keys(RAMAI)])) o[k] = (mix[k] ?? 0) * (1 - sibuk) + (RAMAI[k] ?? 0) * sibuk; mix = o }
  return { ...LAIN, ...J, mix, sibuk, s: q.s }
}
/** Junctions of two big roads and markets: shops for so many metres round about. */
export function tempatRamai(D, sites) { const o = [], main = D.roads.filter(r => r.kind === 'main' && !r.old), ujung = main.flatMap(r => [[r, r.p[0]], [r, r.p[r.p.length - 1]]]); for (const [r, p] of ujung) { const n = main.filter(q => q !== r && G.onLine(q.p, ...p).d < 12); if (n.length && !o.some(e => Math.hypot(e.x - p[0], e.z - p[1]) < 40) && (n.length > 1 || G.onLine(n[0].p, ...p).s > 60 && G.onLine(n[0].p, ...p).s < n[0].len - 60)) o.push({ x: p[0], z: p[1], R: 80 }) }
  for (const s of sites) if (/^(pasar-(wetan|sayur|sumuk)|terminal|mal-)/.test(s.id) && !o.some(e => e.id === s.id)) { const c = G.centroid(s.p); o.push({ id: s.id, x: c[0], z: c[1], R: 140 }) } return o }
