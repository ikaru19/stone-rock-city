import type { P2 } from './util'
/**
 * Steenberg town plan: our own fictional town. It is condensed on purpose and is NOT a survey of a real place.
 * What is condensed: the distance between places, repeated shops, empty lots. What is NOT condensed: the square, landmarks, junctions, entrances.
 * Metres, x = east, z = south, y = up. The square sits at the origin. Every builder reads positions from here.
 */
export type RoadKind = 'main' | 'street' | 'lane' | 'hill'
export type RoadPlan = { id: string; name: string; kind: RoadKind; w: number; walk: number; oneway: boolean; parking: 'none' | 'south' | 'north' | 'both'; pts: P2[]; feel: string }
export const ROUNDABOUT = { x: 71, z: -52, r: 9, road: 9 }
export const ROADS: RoadPlan[] = [
  { id: 'gm', name: 'Jalan Gajah Madang', kind: 'main', w: 11, walk: 2.5, oneway: true, parking: 'south', pts: [[57, -52], [0, -51], [-71, -50], [-125, -45], [-180, -47], [-236, -52], [-300, -58], [-380, -72]], feel: 'busy heart of town: old shops, motorbikes, cables, striped kerbs' },
  { id: 'ay', name: 'Jalan Ahad Pagi', kind: 'main', w: 10, walk: 2.5, oneway: false, parking: 'none', pts: [[-236, -52], [-245, 20], [-243, 80], [-240, 128]], feel: 'wide and calmer: big trees, hospital, offices. Starts at the bank corner; north of it the street is called Berantas' },
  // The one-way round the user knows from the real town, on purpose shorter: Gajah Madang, Berantas, Bromocorah, Semringah and back to the roundabout. Points run WITH the traffic.
  { id: 'br', name: 'Jalan Berantas', kind: 'main', w: 10, walk: 2.5, oneway: true, parking: 'none', pts: [[-236, -52], [-230, -120], [-226.2, -166]], feel: 'from the bank corner steeply down to the north, one way' },
  { id: 'bu', name: 'Jalan Berantas', kind: 'main', w: 10, walk: 2.5, oneway: false, parking: 'none', pts: [[-222, -210], [-226.2, -166]], feel: 'the main road out to the river and the north, both ways' },
  { id: 'bm', name: 'Jalan Bromocorah', kind: 'main', w: 9, walk: 2, oneway: true, parking: 'none', pts: [[-226.2, -166], [-170, -162.5], [-116, -165], [-61.5, -168], [10, -170.5], [85.8, -168]], feel: 'one way from Berantas to Semringah: homes, small shops, food carts in the evening. Gang Mawas and Gang Sudi Mampir come out here' },
  { id: 'sd', name: 'Jalan Sudi Mampir', kind: 'street', w: 8, walk: 2, oneway: false, parking: 'none', pts: [[-71, -50], [-73, 15], [-71, 70], [-68, 128]], feel: 'beside the square: snack stalls, families on foot. Ends at Gajah Madang: beside the mosque it is only an alley, see g4 (user, from memory)' },
  { id: 'asn', name: 'Jalan Semringah', kind: 'main', w: 9, walk: 2.2, oneway: true, parking: 'none', pts: [[85.8, -168], [80, -130], [72, -67]], feel: 'one way from Bromocorah back up to the roundabout' },
  { id: 'asr', name: 'Gang Kagok', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[92, -210], [85.8, -168]], feel: 'the mouth of an alley in the corner where Bromocorah turns into Semringah. Never a third street: the user, 24 Dec 2026' },
  { id: 'as', name: 'Jalan Agustusan', kind: 'main', w: 9, walk: 2.2, oneway: false, parking: 'none', pts: [[72, -37], [75, 0], [81, 38], [86, 90], [84, 128]], feel: 'shady side of the square, gentle bend' },
  { id: 'kt', name: 'Jalan Habis Gelap', kind: 'street', w: 6.5, walk: 1.5, oneway: false, parking: 'none', pts: [[-245, 20], [-190, 19], [-150, 13], [-110, 15], [-73, 15]], feel: 'small slightly crooked street: homes, warungs, school fence' },
  { id: 'mn', name: 'Jalan Manut', kind: 'street', w: 6, walk: 1.5, oneway: false, parking: 'both', pts: [[-72, 38], [-20, 39], [35, 38], [81, 38]], feel: 'food street behind the square, best in the evening' },
  { id: 'pd', name: 'Jalan Caping', kind: 'street', w: 6, walk: 1.2, oneway: false, parking: 'none', pts: [[75, 0], [120, -5], [170, -4], [240, -22], [320, -30]], feel: 'tight homes with small shops, mountain view west' },
  { id: 'sp', name: 'Jalan Biola', kind: 'main', w: 9, walk: 2, oneway: false, parking: 'none', pts: [[-380, 150], [-300, 138], [-240, 128], [-150, 126], [-68, 128], [84, 128], [170, 122], [320, 104]], feel: 'southern edge: workshops, garden walls, then open fields' },
  { id: 'kb', name: 'Jalan Kebun Apel', kind: 'hill', w: 6, walk: 0, oneway: false, parking: 'none', pts: [[-68, 128], [-72, 165], [-50, 200], [-5, 218], [30, 245], [15, 285], [-45, 305], [-85, 335], [-70, 375], [-20, 400]], feel: 'winding climb through orchards to a viewpoint over the town' },
  { id: 'g1', name: 'Gang Melar', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-108, 15], [-106, 45], [-112, 72], [-104, 98], [-106, 126]], feel: 'kampung alley: laundry, pots, chickens, prayer house' },
  { id: 'g2', name: 'Gang Kenangan', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[112, -4], [116, 30], [108, 62], [118, 92], [114, 126]], feel: 'kampung alley with steps and garden walls' },
  { id: 'g3', name: 'Gang Mawas', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-112, -46], [-114, -80], [-108, -112], [-116, -150], [-116, -165]], feel: 'narrow passage between old shops, through to Bromocorah' },
  { id: 'g4', name: 'Gang Sudi Mampir', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-61.5, -168], [-62.3, -118], [-61.9, -68], [-64.5, -50]], feel: 'small alley along the wall of the mosque: homes on one side, sandals and prayer calls on the other. Through to Bromocorah' },
  { id: 'g5', name: 'Gang Lampion', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-177.3, -47.2], [-177.5, -62], [-177.6, -92], [-181, -101], [-190, -103.4], [-231.6, -104]], feel: 'short cut from Gajah Madang behind the temple to Berantas' },
  // The kampung inside the one-way round is full of alleys, and three of them come out on Bromocorah (the user, with a map of the real town).
  { id: 'g6', name: 'Gang Kancil', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-150, -210], [-154, -188], [-160, -163], [-158, -138], [-160, -111]], feel: 'from the kampung over Bromocorah and on down to the river' },
  { id: 'g7', name: 'Gang Welut', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[15, -210], [13, -190], [9, -170.4], [10, -150], [5.4, -125], [5.4, -92], [5.4, -51.1]], feel: 'between the mosque and the plaza, over Bromocorah and on down to the river' },
  { id: 'g8', name: 'Undakan Satus', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-62, -210], [-61.5, -168]], feel: 'straight on from Gang Sudi Mampir: down to the hundred steps' },
  { id: 'g9', name: 'Gang Tembus', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-181, -101], [-160, -111], [-133, -113.5], [-108, -112], [-84, -114.5], [-62.3, -118]], feel: 'across the kampung, from behind the temple to the mosque' },
  { id: 'g10', name: 'Gang Semriwing', kind: 'lane', w: 2.6, walk: 0, oneway: false, parking: 'none', pts: [[-62.3, -118], [-48, -124.5], [-20, -126], [5.4, -125], [36, -124], [79.4, -126]], feel: 'behind the mosque and the plaza, out to Semringah' },
]
export type SiteId = 'square' | 'hospital' | 'police' | 'monument' | 'bank' | 'mosque' | 'plaza' | 'klenteng'
export type Site = { id: SiteId; label: string; p: P2[]; front: P2; note: string }
const box = (x0: number, z0: number, x1: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
/** The eight landmarks. `front` points from the site towards its street. */
export const SITES: Site[] = [
  { id: 'square', label: 'Alun-Alun Steenberg', p: [[-52, -40], [26, -38], [40, -30], [49, -17], [61, 15], [64, 23], [62, 27], [57, 29], [-52, 30], [-57, 29], [-60, 25], [-61, -23], [-55, -39]], front: [0, 1], note: 'FULL SIZE, never condensed. TWO MAIN ENTRANCES, north from the plaza and south facing the wheel, see SQUARE. Fountain, playground, lawns, snack kiosks; small side entrances east and west' },
  { id: 'klenteng', label: 'Klenteng', p: box(-224.1, -99.6, -208.3, -60.2), front: [0, 1], note: 'SMALL and right on the corner of the bank junction, the shops stand to its right (the user, from memory): a gate, a court and one hall' },
  { id: 'bank', label: 'Bank Arga', p: box(-304, -42, -257, 2), front: [0.7, -0.7], note: 'corner building at the west junction' },
  { id: 'hospital', label: 'Rumah Sakit Steenberg', p: box(-226, 30, -142, 114), front: [-1, 0], note: 'several low wings, covered walkways, emergency entrance on Ahad Pagi' },
  { id: 'mosque', label: 'Masjid Agung', p: box(-58, -118, 2, -62), front: [0, 1], note: 'across the road from the square, dome and minaret visible from everywhere' },
  { id: 'plaza', label: 'Plaza Steenberg', p: box(9, -118, 57, -66), front: [0, 1], note: 'small ageing shopping centre; its front doors line up with the north entrance of the square, steady stream of people crossing' },
  { id: 'police', label: 'Pos Polisi', p: box(90, -104, 132, -68), front: [-0.6, 0.8], note: 'neutral blue post by the roundabout' },
  { id: 'monument', label: 'Tugu', p: Array.from({ length: 16 }, (_, i): P2 => [71 + Math.cos((i / 16) * 6.28319) * 8.6, -52 + Math.sin((i / 16) * 6.28319) * 8.6]), front: [-1, 0], note: 'our own fruit monument on the roundabout island' },
]
/**
 * Confirmed by the user from memory, and stronger than any other note. Two main entrances with different roles:
 * - north: the public one. People come out of the plaza, cross Jalan Gajah Madang on a zebra crossing and walk in. Widest and busiest.
 * - south: the one the user always takes from Jalan Manut. The first thing you see is the big wheel, straight ahead.
 * Keep `openView` free: no tree crown, kiosk, sign, lamp, parked car, stall, banner or cable pole may cover the wheel from the south gate.
 */
export const SQUARE = {
  north: { x: 22, z: -38, w: 13, crossing: { x: 22, z0: -57, z1: -45 }, from: 'plaza' },
  south: { x: -14, z: 30, w: 9, crossing: { x: -14, z0: 35, z1: 42 }, from: 'food street' },
  wheel: { x: -14, z: -8 },
  openView: { x0: -21, x1: -7, z0: -8, z1: 48 },
}
export type Use = 'ruko' | 'kuliner' | 'kampung' | 'rumah' | 'kebun' | 'sawah'
export type Block = { id: string; use: Use; p: P2[]; note: string }
export const BLOCKS: Block[] = [
  { id: 'ruko-selatan', use: 'ruko', p: box(-228, -36, -81, 7), note: 'the short shop row; about 14 shopfronts on Gajah Madang, all different; back side faces Habis Gelap with homes and warungs' },
  { id: 'ruko-tua', use: 'ruko', p: box(-148, -120, -78, -58), note: 'about 7 old two-storey shops, colonial-era fronts, a gap for Gang Mawas' },
  { id: 'ruko-klenteng', use: 'ruko', p: box(-208, -74, -156, -58), note: 'small shops to the right of the temple' },
  { id: 'kampung-klenteng', use: 'kampung', p: box(-226, -121, -150, -74), note: 'homes behind them along Gang Lampion' },
  { id: 'ruko-timur', use: 'ruko', p: box(92, -58, 176, -12), note: 'about 8 small shops and homes' },
  { id: 'kuliner', use: 'kuliner', p: box(-60, 46, 72, 118), note: 'food hall roof, warungs, tent stalls, motorbike parking; leave SQUARE.openView clear opposite the south gate' },
  { id: 'kampung-barat', use: 'kampung', p: box(-136, 24, -80, 118), note: 'dense kampung around Gang Melar' },
  { id: 'kampung-timur', use: 'kampung', p: box(95, 6, 176, 113), note: 'dense kampung around Gang Kenangan' },
  { id: 'rumah-barat', use: 'rumah', p: box(-306, 14, -258, 116), note: 'larger homes with gardens' },
  { id: 'rumah-utara', use: 'rumah', p: box(-306, -122, -246, -72), note: 'larger homes, one small office' },
  { id: 'kebun-apel', use: 'kebun', p: [[-160, 142], [150, 142], [180, 420], [-200, 420]], note: 'apple rows, vegetable terraces, farm huts, viewpoint at the end of the road' },
  { id: 'sawah-barat', use: 'sawah', p: [[-380, 160], [-165, 142], [-205, 420], [-420, 420]], note: 'terraced fields with small water channels' },
]
export const VIEWPOINT = { x: -20, z: 400 }
/** Start on the pavement across Jalan Manut, facing north through the gate to the wheel. */
export const SPAWN = { x: -14, z: 42.4, heading: Math.PI }
export const TOWN = { x0: -306, x1: 176, z0: -122, z1: 134 }
const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Small rise under the east kampung, so Gang Kenangan needs its steps. Zero on every street around it. */
const knoll = (x: number, z: number) => 3.8 * sm(6, 46, z) * (1 - sm(64, 106, z)) * sm(94, 116, x) * (1 - sm(168, 215, x))
/**
 * Heights of the old town: x, z, metres above the square. The order of high and low is that of the real town, measured from the open
 * height data at the matching junctions (docs/peta-besar/ELEVASI.md) and made smaller, because our streets are shorter (user, 24 Dec 2026):
 * the bank corner is high; Ahad Pagi climbs on to the south, Biola to the west; Gajah Madang and Habis Gelap run down to the square;
 * Berantas drops steeply to the north; Bromocorah dips a little and then climbs to Semringah, and Semringah climbs on to the roundabout; everything east of the square falls.
 */
const POINTS: [number, number, number][] = [
  [57, -52, .1], [0, -51, .4], [-71, -50, 1], [-125, -45, 2.2], [-180, -47, 5.2], [-236, -52, 8.8], [-300, -58, 9.8], [-380, -72, 11.6], // Gajah Madang
  [0, -5, .3], [60, 0, 0], [-55, 30, 1.1], [0, 30, .4], [60, 28, .1], [71, -52, 0], // square
  [72, -37, -.2], [75, 0, -.2], [81, 38, .1], [86, 90, 1.1], [84, 128, 1.8], [-20, 39, .8], [35, 38, .3], // Agustusan, Manut
  [-73, 15, 1.7], [-72, 38, 2.2], [-71, 70, 3.1], [-68, 128, 5], [-110, 15, 4.6], [-150, 13, 7], [-190, 19, 8.9], [-245, 20, 10.2], [-243, 80, 12], [-240, 128, 13.4], // Sudi Mampir, Habis Gelap, Ahad Pagi
  [-146, 45, 10.2], [-142, 72, 11.2], [-145, 106, 11.2], [-106, 45, 5.6], [-112, 72, 6.6], [-104, 98, 6.4], [-106, 126, 6.7], [-280, -20, 9.7], [-300, 60, 12.6], [-400, 0, 13.5], [-400, 70, 15], [-460, 100, 17.4], // hospital, Gang Melar, bank
  [-380, 150, 17.4], [-300, 138, 15.4], [-200, 127, 11.7], [-150, 126, 9.4], [0, 128, 3.2], [170, 122, -.6], [320, 104, -4.2], [410, 96, -6.2], // Biola
  [-400, 350, 17], [-200, 300, 10.5], [-72, 300, 5.4], [100, 300, 2], [270, 300, -2.5], [0, 500, 4], [-300, 500, 14], // under the hill
  [120, -5, -1.4], [170, -4, -2.9], [240, -22, -4.6], [320, -30, -6.2], [410, -34, -7.8], [240, 60, -3.4], [130, 60, .2], // Caping
  [-234, -75, 6.6], [-232, -97, 3.7], [-230, -120, .7], [-228, -143, -2.4], [-226.2, -166, -5.2], // Berantas
  [-170, -162.5, -5.8], [-116, -165, -5.8], [-61.5, -168, -5], [10, -170.5, -3.4], [50, -169, -2.6], [85.8, -168, -2], [82, -130, -1.2], [76, -98, -.7], [72, -67, -.2], // Bromocorah, Semringah
  [-212, -64, 7.9], [-212, -97, 4.7], [-178, -100, 1.9], [-160, -111, -.7], [-108, -112, -1.7], [-62, -118, -1], [-28, -118, -.8], [5, -120, -.8], [36, -124, -.8], // alleys inside the round
  [-222, -210, -7.6], [-150, -210, -7.6], [-62, -210, -6.6], [15, -210, -5], [92, -210, -3.4], [200, -200, -5.6], [330, -180, -8], [-306, -210, -5], [-306, -130, 2.5], [-310, -90, 8], [-400, -200, 4], [-460, -290, 0], [-220, -300, -9.6], [0, -300, -8.6], [200, -300, -8], [410, -290, -9.6]]
/** The smoothest sheet through all points, worked out once on a net of 8 m. */
const SHEET = (() => {
  const n = POINTS.length, m = n + 3, U = (r2: number) => (r2 > 1e-9 ? r2 * Math.log(r2) : 0), A = POINTS.map((p, i) => [...POINTS.map((q, j) => (i === j ? 260 : U((p[0] - q[0]) ** 2 / 1e4 + (p[1] - q[1]) ** 2 / 1e4) * 1e4)), 1, p[0], p[1], p[2]]); for (let k = 0; k < 3; k++) A.push([...POINTS.map(p => (k ? p[k - 1] : 1)), 0, 0, 0, 0])
  for (let c = 0; c < m; c++) { let b = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[b][c])) b = r; [A[c], A[b]] = [A[b], A[c]]; for (let r = 0; r < m; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let k = c; k <= m; k++) A[r][k] -= f * A[c][k] } }
  const w = A.map((r, i) => r[m] / r[i]), x0 = -536, z0 = -344, S = 8, nx = 124, nz = 112, g = new Float64Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S; let y = w[n] + w[n + 1] * x + w[n + 2] * z; for (let k = 0; k < n; k++) y += w[k] * U((x - POINTS[k][0]) ** 2 / 1e4 + (z - POINTS[k][1]) ** 2 / 1e4) * 1e4; g[j * nx + i] = y }
  const cub = (a: number, b: number, c: number, d: number, t: number) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  return (x: number, z: number) => { const u = Math.min(nx - 3.001, Math.max(1, (x - x0) / S)), v = Math.min(nz - 3.001, Math.max(1, (z - z0) / S)), i = Math.floor(u), j = Math.floor(v), t = u - i, q = (k: number) => cub(g[k * nx + i - 1], g[k * nx + i], g[k * nx + i + 1], g[k * nx + i + 2], t); return cub(q(j - 1), q(j), q(j + 1), q(j + 2), v - j) }
})()
/** Natural ground: the sheet above, the hill in the south and the little rise under Kampung Kenangan. */
const natural = (x: number, z: number) => SHEET(x, z) + 46 * sm(138, 430, z) * (1 + 0.12 * Math.sin(x * 0.02)) + knoll(x, z)
const boxOf = (p: P2[]) => ({ x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) })
const pads = SITES.map(s => { const b = boxOf(s.p); return { ...b, y: natural((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) } })
/** Ground height. Landmark sites are level pads that blend into the slope over 5 m inside their own edge. */
export function height(x: number, z: number) {
  const n = natural(x, z)
  for (const b of pads) { const d = Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z); if (d > 0) return n + (b.y - n) * sm(0, 5, d) }
  return n
}
