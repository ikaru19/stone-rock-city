import * as THREE from 'three'
import type { Person } from '../people'
import { Batch, Rng, V3, clamp, lerp, v3 } from '../util'

/* ------------------------------------------------------------------ *
 *  WEAPONS: what they look like, how they sit in a hand, on a belt,   *
 *  on a back and on the ground. No rules about damage in here.        *
 *                                                                     *
 *  Model space: the origin is the middle of the right hand, +y runs   *
 *  to the tip (thumb side), +z is where the knuckles, a cutting edge  *
 *  or a barrel point, x is the thickness.                             *
 * ------------------------------------------------------------------ */
export type WeaponId = 'fists' | 'knife' | 'golok' | 'bat' | 'beam' | 'pipe' | 'wrench' | 'broom' | 'helmet' | 'sandal' | 'pistol' | 'petasan'
export type Weapon = {
  id: WeaponId; name: string; kind: 'fists' | 'melee' | 'pistol'
  /** two = both hands on it when fighting */ two: boolean
  /** metres from the grip to the tip */ reach: number; /** metres behind the grip */ below: number
  /** 0 light .. 1 heavy: slows the wind-up and the way back */ heft: number
  /** where the left hand holds, metres along the axis from the right hand */ lead: number
  /** the axis leans this far towards the knuckles, radians */ tilt: number
  /** radius of what the fingers close around */ thick: number; /** how far the fingers close, degrees */ curl: number
  /** where it goes when put away. hand = stays in the hand, held low */ stow: 'belt' | 'hand' | 'back'
}
const W = (id: WeaponId, name: string, o: Partial<Weapon> = {}): Weapon => ({ id, name, kind: 'melee', two: false, reach: .1, below: .06, heft: 0, lead: -.11, tilt: .2, thick: .014, curl: 104, stow: 'belt', ...o })
export const WEAPONS: Record<WeaponId, Weapon> = {
  fists: W('fists', 'Tangan kosong', { kind: 'fists', reach: .09, below: 0 }),
  knife: W('knife', 'Pisau dapur', { reach: .235, heft: .05, tilt: .62 }),
  golok: W('golok', 'Golok', { reach: .43, below: .085, heft: .38, tilt: .24, thick: .016 }),
  bat: W('bat', 'Tongkat bisbol', { two: true, reach: .6, below: .2, heft: .5, lead: -.105, tilt: .22, stow: 'back' }),
  beam: W('beam', 'Balok kayu', { two: true, reach: .82, below: .2, heft: .9, lead: -.125, tilt: .16, thick: .023, curl: 88, stow: 'hand' }),
  pipe: W('pipe', 'Pipa besi', { two: true, reach: .56, below: .19, heft: .66, lead: -.11, tilt: .2, thick: .015, stow: 'back' }),
  wrench: W('wrench', 'Kunci pas gede', { reach: .33, below: .1, heft: .48, tilt: .22, thick: .015 }),
  broom: W('broom', 'Gagang sapu', { two: true, reach: .98, below: .3, heft: .22, lead: -.23, tilt: .16, thick: .0125, stow: 'hand' }),
  helmet: W('helmet', 'Helm', { reach: .34, below: .02, heft: .46, tilt: 0, thick: .006, curl: 128, stow: 'hand' }),
  sandal: W('sandal', 'Sandal jepit', { reach: .2, below: .06, heft: 0, tilt: .1, thick: .009, curl: 112 }),
  pistol: W('pistol', 'Pistol', { kind: 'pistol', reach: .13, below: .07, heft: .14, tilt: 0, thick: .015, curl: 100 }),
  petasan: W('petasan', 'Petasan', { reach: .14, below: .015, tilt: .3, thick: .012, curl: 116 }),
}
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[]

/* ------------------------------------------------------------------ *
 *  1. ONE PAINTED SHEET, ONE MATERIAL for all of them                 *
 * ------------------------------------------------------------------ */
const enum T { Plain, Wood, Rough, Steel, Rust, Tape, Rubber, Paint }
const CELL = 128
function sheet() {
  const cv = document.createElement('canvas'); cv.width = CELL * 4; cv.height = CELL * 2; const c = cv.getContext('2d')!, r = new Rng(77)
  const cell = (i: T, base: string, draw: () => void) => { c.save(); c.translate((i % 4) * CELL, i > 3 ? CELL : 0); c.beginPath(); c.rect(0, 0, CELL, CELL); c.clip(); c.fillStyle = base; c.fillRect(0, 0, CELL, CELL); draw(); c.restore() }
  const dots = (n: number, col: string, a: number, b: number) => { c.fillStyle = col; for (let i = 0; i < n; i++) { const s = r.range(a, b); c.fillRect(r.range(-4, CELL), r.range(-4, CELL), s, s * r.range(.5, 1.6)) } }
  const grain = (n: number, dark: number, wob: number) => { for (let i = 0; i < n; i++) { const x = r.range(0, CELL), a = r.range(.25, 1) * dark; c.strokeStyle = r.chance(.3) ? `rgba(255,244,214,${a})` : `rgba(74,38,14,${a})`; c.lineWidth = r.range(.6, 2.4); c.beginPath(); c.moveTo(x, -4); c.bezierCurveTo(x + r.range(-wob, wob), 40, x + r.range(-wob, wob), 90, x + r.range(-wob, wob), CELL + 4); c.stroke() } }
  const scratch = (n: number, col: string, len: number) => { c.strokeStyle = col; for (let i = 0; i < n; i++) { const x = r.range(0, CELL), y = r.range(0, CELL), a = r.range(0, 6.28), l = r.range(4, len); c.lineWidth = r.range(.5, 1.4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke() } }
  cell(T.Plain, '#f4f2ee', () => { dots(90, 'rgba(60,50,40,.08)', 2, 7); scratch(14, 'rgba(255,255,255,.4)', 20) })
  cell(T.Wood, '#f3e7d2', () => { grain(46, .3, 5); dots(9, 'rgba(70,36,14,.28)', 2, 5); scratch(9, 'rgba(255,248,226,.5)', 22) })
  cell(T.Rough, '#efdfc4', () => { grain(64, .46, 9); for (const [x, y] of [[34, 40], [92, 96]]) for (let k = 5; k > 0; k--) { c.strokeStyle = `rgba(82,42,16,${.2 + .1 * (5 - k)})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, k * 2, k * 4.6, .1, 0, 7); c.stroke() } c.strokeStyle = 'rgba(48,24,10,.7)'; for (let i = 0; i < 4; i++) { const x = r.range(8, 120), y = r.range(0, 90); c.lineWidth = 1.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r.range(-3, 3), y + 16); c.lineTo(x + r.range(-3, 3), y + 36); c.stroke() } })
  cell(T.Steel, '#e9edef', () => { const g = c.createLinearGradient(0, 0, CELL, 0); g.addColorStop(0, 'rgba(70,84,96,.42)'); g.addColorStop(.36, 'rgba(255,255,255,.55)'); g.addColorStop(.62, 'rgba(90,104,116,.2)'); g.addColorStop(1, 'rgba(255,255,255,.35)'); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL); scratch(60, 'rgba(255,255,255,.55)', 26); scratch(38, 'rgba(50,60,70,.35)', 20); dots(12, 'rgba(120,66,34,.35)', 2, 5) })
  cell(T.Rust, '#ddd8d2', () => { for (let i = 0; i < 46; i++) { const x = r.range(-6, CELL), y = r.range(-6, CELL), R = r.range(4, 17); c.fillStyle = `rgba(${r.int(132, 178)},${r.int(66, 96)},${r.int(30, 50)},${r.range(.14, .42)})`; c.beginPath(); c.ellipse(x, y, R, R * r.range(.5, 1.5), r.range(0, 3), 0, 7); c.fill() } dots(60, 'rgba(66,32,18,.4)', 1.5, 5); scratch(26, 'rgba(255,250,240,.5)', 18) })
  cell(T.Tape, '#efece6', () => { for (let y = -40; y < CELL + 30; y += 15) { c.strokeStyle = 'rgba(30,26,24,.55)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-4, y + 26); c.lineTo(CELL + 4, y); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, y + 29); c.lineTo(CELL + 4, y + 3); c.stroke() } dots(50, 'rgba(40,30,20,.16)', 3, 9) })
  cell(T.Rubber, '#efeeea', () => { c.fillStyle = 'rgba(30,34,40,.22)'; for (let y = 0; y < 16; y++) for (let x = 0; x < 17; x++) { c.beginPath(); c.arc(x * 8 + (y % 2) * 4, y * 8 + 4, 1.8, 0, 7); c.fill() } const g = c.createRadialGradient(64, 82, 4, 64, 82, 52); g.addColorStop(0, 'rgba(70,56,40,.4)'); g.addColorStop(1, 'rgba(70,56,40,0)'); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL) })
  cell(T.Paint, '#f6f5f2', () => { const g = c.createLinearGradient(0, 0, 0, CELL); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(30,30,50,.2)'); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL); scratch(34, 'rgba(255,255,255,.7)', 18); scratch(22, 'rgba(30,28,30,.45)', 14); dots(18, 'rgba(40,36,34,.35)', 1.5, 5) })
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
let shared: THREE.MeshStandardMaterial | null = null
/** The one material of every weapon in the game. */
export const weaponMaterial = () => (shared ??= new THREE.MeshStandardMaterial({ vertexColors: true, map: sheet(), roughness: .58, metalness: 0, side: THREE.DoubleSide }))

/* ------------------------------------------------------------------ *
 *  2. WORKSHOP: a few ways to make low-poly parts                     *
 * ------------------------------------------------------------------ */
type Tint = string | ((t: number, j: number) => string)
const COL = new THREE.Color(), tint = (c: Tint, t: number, j: number) => new THREE.Color(typeof c === 'string' ? c : c(t, j))
const uvOf = (i: T, u: number, v: number): [number, number] => { const m = 5; return [((i % 4) * CELL + lerp(m, CELL - m, u)) / (CELL * 4), 1 - ((i > 3 ? CELL : 0) + lerp(CELL - m, m, v)) / (CELL * 2)] }
class Shop {
  b = new Batch()
  private face(p: V3[], uv: [number, number][], c: THREE.Color[], from: V3) {
    const n = v3().subVectors(p[1], p[0]).cross(v3().subVectors(p[2], p[0])); if (n.lengthSq() < 1e-14 && p[3]) n.subVectors(p[2], p[0]).cross(v3().subVectors(p[3], p[0])); if (n.lengthSq() < 1e-14) return; n.normalize(); const m = v3(); for (const q of p) m.add(q); m.divideScalar(p.length).sub(from); const flip = n.dot(m) < 0; if (flip) n.negate()
    const id = p.map((q, i) => this.b.vert(q, n, uv[i][0], uv[i][1], c[i])); for (let i = 1; i < p.length - 1; i++) flip ? this.b.idx.push(id[0], id[i + 1], id[i]) : this.b.idx.push(id[0], id[i], id[i + 1])
  }
  /** Bar along y. Rows: y, half width x, half depth z, shift x, shift z. */
  bar(rows: number[][], n: number, tile: T, c: Tint, o: { turn?: number; open?: boolean; bend?: (p: V3) => V3 } = {}) {
    const y0 = rows[0][0], y1 = rows[rows.length - 1][0], turn = o.turn ?? .5, at = ([y, rx, rz, ox = 0, oz = 0]: number[], j: number) => { const a = ((j + turn) / n) * 6.283185, p = v3(ox + Math.cos(a) * rx, y, oz + Math.sin(a) * rz); return o.bend ? o.bend(p) : p }, mid = (r: number[]) => { const p = v3(r[3] ?? 0, r[0], r[4] ?? 0); return o.bend ? o.bend(p) : p }
    for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1], ta = (a[0] - y0) / (y1 - y0 || 1), tb = (b[0] - y0) / (y1 - y0 || 1), m = mid(a).add(mid(b)).multiplyScalar(.5); for (let j = 0; j < n; j++) { const u = Math.abs((j / n) * 2 - 1), w = Math.abs(((j + 1) / n) * 2 - 1); this.face([at(a, j), at(a, j + 1), at(b, j + 1), at(b, j)], [uvOf(tile, u, ta), uvOf(tile, w, ta), uvOf(tile, w, tb), uvOf(tile, u, tb)], [tint(c, ta, j), tint(c, ta, j), tint(c, tb, j), tint(c, tb, j)], m) } }
    if (!o.open) for (const [r, s] of [[rows[0], -1], [rows[rows.length - 1], 1]] as const) { const p = Array.from({ length: n }, (_, j) => at(r, j)); this.face(p, p.map((_, j) => uvOf(tile, .5 + .4 * Math.cos((j / n) * 6.28), s > 0 ? .96 : .04)), p.map(() => tint(c, s > 0 ? 1 : 0, 0).multiplyScalar(1.12)), mid(r).add(v3(0, -s * .01, 0))) }
  }
  /** Blade. Rows: y, z of the back, z where the bevel starts, z of the edge. h = half thickness. */
  blade(rows: number[][], h: number, face: Tint, edge: string) {
    const y0 = rows[0][0], L = rows[rows.length - 1][0] - y0
    for (let i = 0; i < rows.length - 1; i++) { const [a, b] = [rows[i], rows[i + 1]], ta = (a[0] - y0) / L, tb = (b[0] - y0) / L, m = v3(0, (a[0] + b[0]) / 2, (a[1] + a[3] + b[1] + b[3]) / 4), P = (r: number[], k: number, x: number) => v3(x, r[0], r[k])
      for (const s of [-1, 1]) { const f = [tint(face, ta, 0), tint(face, ta, 0), tint(face, tb, 0), tint(face, tb, 0)], e = new THREE.Color(edge); this.face([P(a, 1, s * h), P(a, 2, s * h), P(b, 2, s * h), P(b, 1, s * h)], [uvOf(T.Steel, 0, ta), uvOf(T.Steel, .7, ta), uvOf(T.Steel, .7, tb), uvOf(T.Steel, 0, tb)], f, m); this.face([P(a, 2, s * h), P(a, 3, 0), P(b, 3, 0), P(b, 2, s * h)], [uvOf(T.Steel, .3, ta), uvOf(T.Steel, .42, ta), uvOf(T.Steel, .42, tb), uvOf(T.Steel, .3, tb)], [e, e, e, e], m) }
      const k = tint(face, ta, 0).multiplyScalar(.7); this.face([P(a, 1, -h), P(a, 1, h), P(b, 1, h), P(b, 1, -h)], [uvOf(T.Steel, 0, ta), uvOf(T.Steel, .1, ta), uvOf(T.Steel, .1, tb), uvOf(T.Steel, 0, tb)], [k, k, k, k], m) }
  }
  /** Flat outline in the z-y plane with a thickness, for shapes that are not a simple bar. */
  plate(s: THREE.Shape, h: number, tile: T, c: Tint, bevel = 0, seg = 3) {
    const g = new THREE.ExtrudeGeometry(s, { depth: h * 2 - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: seg }).translate(0, 0, -h + bevel).rotateY(Math.PI / 2); g.computeVertexNormals(); g.computeBoundingBox()
    // the shape was drawn with x = z of the model; the turn above made it -z, so mirror it back
    g.scale(1, 1, -1); const p = g.attributes.position, n = g.attributes.normal, B = g.boundingBox!, L = B.max.y - B.min.y || 1, w = Math.max(-B.min.z, B.max.z) || 1
    for (let i = 0; i < p.count; i += 3) { const id = [0, 2, 1].map(q => { const y = (p.getY(i + q) - B.min.y) / L, [u, v] = uvOf(tile, clamp(.5 + p.getZ(i + q) / w / 2), y); COL.copy(tint(c, y, 0)); if (Math.abs(n.getX(i + q)) < .5) COL.multiplyScalar(.8); return this.b.vert(v3(p.getX(i + q), p.getY(i + q), p.getZ(i + q)), v3(n.getX(i + q), n.getY(i + q), n.getZ(i + q)), u, v, COL.clone()) }); this.b.idx.push(...id) }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, tile: T, c: Tint, m?: THREE.Matrix4) {
    const M = m ?? new THREE.Matrix4(), P = (a: number, b: number, e: number) => v3(x + a * w / 2, y + b * h / 2, z + e * d / 2).applyMatrix4(M), o = v3(x, y, z).applyMatrix4(M), q = [uvOf(tile, 0, 0), uvOf(tile, 1, 0), uvOf(tile, 1, 1), uvOf(tile, 0, 1)], lo = tint(c, 0, 0), hi = tint(c, 1, 0)
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.face(a ? [P(a, -1, -1), P(a, -1, 1), P(a, 1, 1), P(a, 1, -1)] : [P(-1, -1, b), P(1, -1, b), P(1, 1, b), P(-1, 1, b)], q, [lo, lo, hi, hi], o)
    for (const s of [-1, 1]) this.face([P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1)], q, s > 0 ? [hi, hi, hi, hi] : [lo, lo, lo, lo], o)
  }
  /** Where hands and years have been: darker around the grip, a little uneven everywhere. */
  done(grime = .22) { const { pos, col } = this.b; for (let i = 0; i < pos.length; i += 3) { const y = pos.at(i + 1), k = (1 - grime * Math.exp(-((y / .075) ** 2))) * (.95 + .1 * (.5 + .5 * Math.sin(pos.at(i) * 210 + y * 47 + pos.at(i + 2) * 160))); [k, k * .985, k * .96].forEach((q, e) => col.ganti(i + e, col.at(i + e) * q)) } const g = this.b.build(); g.computeBoundingBox(); g.computeBoundingSphere(); return g }
}

/* ------------------------------------------------------------------ *
 *  3. THE MODELS                                                      *
 * ------------------------------------------------------------------ */
export type Variant = '' | 'broken' | 'piece' | 'sheathed' | 'sheath' | 'flat'
const STEEL = '#aab4ba', EDGE = '#eef3f4', RATTAN = '#d9b06a'
const KNIFE = [[.056, -.013, .004, .016], [.075, -.0135, .006, .027], [.12, -.013, .006, .0265], [.165, -.0125, .004, .0235], [.2, -.012, 0, .016], [.224, -.0105, -.0065, .0035], [.236, -.009, -.0085, -.0075]]
const GOLOK = [[.07, -.012, .006, .015], [.1, -.0135, .008, .02], [.18, -.0165, .012, .0265], [.27, -.017, .017, .035], [.34, -.013, .021, .041], [.385, -.006, .02, .038], [.415, .005, .017, .028], [.432, .014, .0165, .0185]]
const twist = (x: number, y: number, z: number, m: THREE.Matrix4) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(m)
type Build = (s: Shop, v: Variant) => void
const MAKE: Record<Exclude<WeaponId, 'fists'>, Build> = {
  // kitchen knife from the market: wooden handle, thin blade sharpened too often
  knife: (s, v) => {
    if (v !== 'sheath') {
      s.bar([[-.062, .008, .012, 0, .002], [-.056, .0105, .0155, 0, .002], [-.02, .0095, .0135], [.02, .0095, .0135, 0, -.001], [.05, .0085, .014, 0, 0], [.058, .006, .0115]], 6, T.Wood, t => (t > .9 ? '#4a2c1a' : '#8a4f2b')); for (const y of [-.03, .028]) s.bar([[-.0115, .0035, .0035], [.0115, .0035, .0035]], 5, T.Plain, '#d8c48c', { bend: p => p.set(p.y, y + p.x, p.z) })
      s.blade(KNIFE, .0011, t => (t > .75 ? '#c3ccd0' : '#a7b1b7'), EDGE)
    }
    if (v === 'sheath' || v === 'sheathed') { s.bar([[.064, .0055, .024, 0, .006], [.07, .0065, .0265, 0, .006], [.2, .006, .0235, 0, .003], [.243, .004, .012, 0, -.003]], 4, T.Plain, t => (t < .1 ? '#a5773f' : '#c79a5c')); for (const y of [.085, .17]) s.bar([[y - .003, .0078, .0275, 0, .005], [y + .003, .0078, .0275, 0, .005]], 4, T.Plain, '#e9dfc4') } },
  golok: (s, v) => {
    if (v !== 'sheath') {
      s.bar([[-.098, .009, .012, 0, .021], [-.092, .013, .018, 0, .02], [-.07, .0135, .017, 0, .012], [-.03, .0125, .0145, 0, .001], [.02, .0125, .0145, 0, -.002], [.052, .012, .0155, 0, 0], [.062, .0125, .0165]], 6, T.Wood, t => (t < .12 ? '#5a3118' : '#7a4524')); s.bar([[.06, .0135, .0175], [.076, .0125, .0165]], 6, T.Steel, '#b98a44')
      s.blade(GOLOK, .002, t => (t < .3 ? '#7f888c' : t > .8 ? '#a9b3b8' : '#959fa4'), EDGE)
    }
    if (v === 'sheath' || v === 'sheathed') { const R = [.082, .14, .22, .3, .37, .42, .458], c = [.004, .004, .007, .011, .015, .018, .02], d = [.026, .027, .031, .035, .034, .028, .012]; s.bar(R.map((y, i) => [y, i < 6 ? .0125 : .007, d[i], 0, c[i]]), 6, T.Wood, t => (t < .1 ? '#8a5526' : '#a8682f')); for (const i of [1, 2, 4]) s.bar([[R[i] - .008, .0145, d[i] + .002, 0, c[i]], [R[i] + .008, .0145, d[i] + .003, 0, c[i]]], 6, T.Tape, RATTAN) } },
  bat: s => {
    s.bar([[-.202, .019, .019], [-.196, .025, .025], [-.182, .024, .024], [-.174, .0145, .0145]], 8, T.Wood, '#b77a3e'); s.bar([[-.176, .0142, .0142], [.03, .0145, .0145], [.1, .0155, .0155]], 8, T.Tape, t => (t > .97 ? '#2a2726' : '#3a3634'))
    s.bar([[.1, .0152, .0152], [.2, .0185, .0185], [.31, .0255, .0255], [.42, .0315, .0315], [.55, .034, .034], [.585, .032, .032], [.6, .022, .022]], 8, T.Wood, t => (t > .3 && t < .36 ? '#f0e2bd' : t < .32 ? '#cf9550' : t > .93 ? '#a56a33' : '#d9a05a')); s.bar([[.262, .0232, .0232], [.29, .0252, .0252]], 8, T.Paint, '#b3392c'); s.bar([[.3, .0258, .0258], [.31, .0265, .0265]], 8, T.Paint, '#b3392c') },
  // a length of roof beam: rough sawn, one corner split
  beam: (s, v) => {
    const c = (t: number, j: number) => (j % 2 ? '#c8955a' : t > .5 ? '#b98549' : '#bf8b50'), spike = (y: number, up: number, n: number) => { const r = new Rng(9 + n); for (let i = 0; i < 7; i++) { const x = r.range(-.019, .019), z = r.range(-.024, .024), h = r.range(.04, .12) * up, w = r.range(.004, .008); s.bar([[y - .012 * up, w, w, x, z], [y + h * .6, w * .7, w * .6, x * 1.1, z * 1.1], [y + h, .001, .001, x * 1.2, z * 1.2]], 4, T.Rough, '#f0cf96') } }
    const box = (rows: number[]) => rows.map((y, i) => [y, .0325, .0405, i % 2 ? .001 : 0, i % 3 ? 0 : .0015])
    if (v === 'broken') { s.bar(box([-.2, 0, .14, .24]), 4, T.Rough, c); spike(.24, 1, 1) } else if (v === 'piece') { s.bar(box([-.29, -.1, .1, .29]), 4, T.Rough, c); spike(-.29, -1, 4) }
    else { s.bar(box([-.2, 0, .2, .41, .62, .82]), 4, T.Rough, c); s.box(.0225, .56, .003, .004, .3, .006, T.Plain, '#6b431f'); s.bar([[.7, .0235, .0292], [.735, .0235, .0292]], 4, T.Plain, '#8a5a2e', { turn: .5, open: true }) } },
  // water pipe with a coupling and a stub still screwed on
  pipe: s => {
    s.bar([[-.19, .0145, .0145], [.1, .0148, .0148], [.3, .015, .015], [.5, .0148, .0148]], 8, T.Rust, t => (t < .3 ? '#8f8f8a' : t > .8 ? '#8b7f74' : '#9b9c98')); for (let i = 0; i < 3; i++) s.bar([[-.186 + i * .008, .016, .016], [-.182 + i * .008, .016, .016]], 8, T.Steel, '#b9bdbb')
    s.bar([[.478, .0215, .0215], [.486, .024, .024], [.532, .024, .024], [.54, .0215, .0215]], 8, T.Rust, '#7d6e63'); s.bar([[.54, .015, .015], [.56, .0145, .0145]], 8, T.Rust, '#a59f96') },
  // oversized spanner: open jaw one side, ring the other
  wrench: s => {
    const h = new THREE.Shape(); h.moveTo(-.014, .2); h.lineTo(-.021, .232); h.quadraticCurveTo(-.046, .25, -.045, .283); h.quadraticCurveTo(-.043, .315, -.026, .336); h.lineTo(-.012 - .004, .322); h.lineTo(-.018, .281); h.lineTo(-.002, .262); h.lineTo(.018, .268); h.lineTo(.03, .305); h.lineTo(.044, .31); h.quadraticCurveTo(.052, .284, .043, .26); h.quadraticCurveTo(.035, .24, .02, .23); h.lineTo(.014, .2); h.closePath(); s.plate(h, .0105, T.Steel, t => (t > .7 ? '#c6ced1' : '#a3adb2'), .002)
    s.bar([[-.055, .0082, .0135], [-.03, .0088, .0145], [.12, .0088, .0145], [.21, .0095, .016]], 6, T.Steel, t => (t > .85 ? '#a9b3b8' : '#97a2a8')); s.box(0, .09, 0, .0185, .1, .012, T.Steel, '#7f8b92')
    const r = new THREE.Shape(); r.absarc(0, -.078, .031, 0, Math.PI * 2, false); const o = new THREE.Path(); o.absarc(0, -.078, .0175, 0, Math.PI * 2, true); r.holes.push(o); s.plate(r, .0105, T.Steel, '#aeb8bd', .002, 6) },
  // striped plastic sleeve, metal socket where the brush used to be
  broom: (s, v) => {
    // it breaks a little above the hands; the piece is centred on its own middle
    const n = 26, a = -.3, b = .93, cut = 14, off = v === 'piece' ? .67 : 0, tear = (y: number, up: number) => { for (let i = 0; i < 4; i++) { const w = i * 1.6, x = Math.cos(w) * .009, z = Math.sin(w) * .009; s.bar([[y - .01 * up, .0035, .0035, x, z], [y + (.018 + (i % 3) * .014) * up, .0008, .0008, x * 1.3, z * 1.3]], 3, T.Rough, i % 2 ? '#dfe7e6' : '#2f7f9a') } }
    if (v === 'broken') tear(lerp(a, b, cut / n), 1); else if (v === 'piece') tear(lerp(a, b, cut / n) - off, -1)
    for (let i = v === 'piece' ? cut : 0; i < (v === 'broken' ? cut : n); i++) { const y0 = lerp(a, b, i / n) - off, y1 = lerp(a, b, (i + 1) / n) - off; s.bar([[y0, .0122, .0122], [y1, .0122, .0122]], 6, T.Paint, i % 4 === 0 ? '#f2ead6' : i % 4 === 2 ? '#e0a63a' : '#2f7f9a', { open: i > 0 && i !== cut }) }
    if (v !== 'piece') s.bar([[-.325, .006, .006], [-.318, .0135, .0135], [-.29, .0135, .0135]], 6, T.Paint, '#c9472f'); if (v !== 'broken') s.bar([[.925 - off, .0145, .0145], [.965 - off, .0145, .0145], [.98 - off, .011, .011]], 6, T.Steel, '#b7bfc1') },
  // open-face helmet. Held by the chin strap it hangs upside down: the dome is the heavy end, below
  helmet: (s, v) => {
    const cy = -.235, C = '#d7672c', F = s as unknown as { face(p: V3[], uv: [number, number][], c: THREE.Color[], from: V3): void }, R = [[-.105, .112, .134], [-.07, .121, .143], [-.02, .124, .146], [.035, .115, .136], [.08, .09, .107], [.108, .052, .06], [.117, .012, .014]], n = 14
    // drawn the right way up, then turned over
    const V = (x: number, y: number, z: number) => v3(x, cy - y, z), low = (z: number, y: number) => .085 * clamp((z - .45) / .3) * clamp((.03 - y) / .1), dome = (g: number, tile: T, col: Tint) => { const rows = R.map(([y, a, b]) => Array.from({ length: n }, (_, j) => { const w = ((j + .5) / n) * 6.283185, z = Math.sin(w); return V(Math.cos(w) * a * g, y * g + low(z, y), z * b * g) })); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, t = i / (R.length - 1), u = Math.abs((j / n) * 2 - 1), w = Math.abs(((j + 1) / n) * 2 - 1); F.face([rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]], [uvOf(tile, u, t), uvOf(tile, w, t), uvOf(tile, w, t + .16), uvOf(tile, u, t + .16)], [0, 0, 1, 1].map(q => tint(col, (i + q) / (R.length - 1), j)), g < 1 ? V(0, 3, 0).setY(cy + 9) : V(0, 0, 0)) } }
    dome(1, T.Paint, (t, j) => ((j === 3 || j === 10) && t > .2 ? '#f1ead8' : t < .1 ? '#26282b' : C)); dome(.88, T.Rubber, '#3a3633')
    // rim that closes the shell, dark lining
    { const [y, a, b] = R[0]; for (let j = 0; j < n; j++) { const P = (q: number, g: number) => { const w = ((q + .5) / n) * 6.283185, z = Math.sin(w); return V(Math.cos(w) * a * g, y * (g < 1 ? .9 : 1) + low(z, y), z * b * g) }; F.face([P(j, 1), P(j + 1, 1), P(j + 1, .88), P(j, .88)], [uvOf(T.Rubber, .1, .1), uvOf(T.Rubber, .4, .1), uvOf(T.Rubber, .4, .3), uvOf(T.Rubber, .1, .3)], [0, 1, 2, 3].map(() => new THREE.Color('#1f2022')), V(0, 0, 0)) } }
    // clear visor pushed up over the forehead, with its two studs
    for (let i = 0; i < 6; i++) { const w = (k: number) => lerp(.35, Math.PI - .35, k / 6), P = (k: number, u: number) => V(Math.cos(w(k)) * (.128 - u * .012), .03 + u * .066, Math.sin(w(k)) * (.151 - u * .024)); F.face([P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)], [uvOf(T.Paint, .2, .4), uvOf(T.Paint, .8, .4), uvOf(T.Paint, .8, 1), uvOf(T.Paint, .2, 1)], [0, 0, 1, 1].map(q => new THREE.Color(q ? '#55707d' : '#a9c3cc')), V(0, 0, 0)) }
    for (const e of [-1, 1]) s.box(e * .125, cy - .045, .03, .008, .022, .022, T.Steel, '#c3c9ca')
    // chin strap: from both sides of the rim up into the fist
    if (v === 'flat') for (const e of [-1, 1]) s.box(e * .052, cy + .07, .01, .1, .0045, .02, T.Tape, '#34343a') // tucked in when it lies somewhere
    else for (const e of [-1, 1]) { const A = V(e * .104, -.085, .01), B = v3(e * .008, -.002, 0), q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3().subVectors(B, A).normalize()), L = A.distanceTo(B); s.box(0, L / 2, 0, .0045, L, .02, T.Tape, '#34343a', twist(A.x, A.y, A.z, new THREE.Matrix4().makeRotationFromQuaternion(q))) } if (v !== 'flat') s.box(0, 0, 0, .026, .014, .024, T.Plain, '#c9472f') },
  // held by the heel: the sole is the business end
  sandal: s => {
    const o = new THREE.Shape(); o.moveTo(-.024, -.066); o.quadraticCurveTo(-.036, -.03, -.031, .02); o.quadraticCurveTo(-.03, .07, -.043, .12); o.quadraticCurveTo(-.05, .175, -.02, .198); o.quadraticCurveTo(.012, .206, .036, .178); o.quadraticCurveTo(.053, .14, .044, .085); o.quadraticCurveTo(.034, .03, .034, -.02); o.quadraticCurveTo(.034, -.062, .006, -.072); o.quadraticCurveTo(-.012, -.075, -.024, -.066); s.plate(o, .0072, T.Rubber, '#f2efe4', 0, 4)
    const e = new THREE.Shape(); e.setFromPoints(o.getPoints(4).map(p => new THREE.Vector2(p.x * 1.012, p.y * 1.004))); const low = new Shop(); low.plate(e, .0035, T.Rubber, '#2c6fb0', 0, 1); for (let i = 0; i < low.b.pos.length; i += 3) low.b.pos.ganti(i, low.b.pos.at(i) - .0062); s.b.geom(low.b.build(), new THREE.Matrix4())
    const strap = (a: V3, m: V3, b: V3) => { let p = a; for (let k = 1; k <= 4; k++) { const t = k / 4, q = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t), L = p.distanceTo(q), Q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3().subVectors(q, p).normalize()); s.box(0, L / 2, 0, .005, L * 1.08, .0115, T.Rubber, '#2f7cc4', twist(p.x, p.y, p.z, new THREE.Matrix4().makeRotationFromQuaternion(Q))); p = q } }; const top = v3(.02, .142, -.002); strap(v3(.007, .16, -.003), v3(.018, .156, -.003), top); strap(top, v3(.046, .1, -.03), v3(.007, .045, -.03)); strap(top, v3(.046, .1, .03), v3(.007, .045, .032)) },
  // our own stubby thing: rounded roof, hump at the back, wooden cheeks
  pistol: s => {
    const f = new THREE.Shape(); f.moveTo(-.035, -.068); f.lineTo(-.018, .03); f.lineTo(-.034, .045); f.lineTo(-.034, .053); f.lineTo(.108, .053); f.lineTo(.108, .036); f.lineTo(.066, .033); f.lineTo(.066, .008); f.quadraticCurveTo(.05, -.004, .033, .004); f.lineTo(.026, .004); f.lineTo(.012, -.07); f.quadraticCurveTo(-.012, -.078, -.035, -.068); const g = new THREE.Path(); g.moveTo(.03, .029); g.lineTo(.0305, .012); g.quadraticCurveTo(.045, .004, .058, .012); g.lineTo(.058, .029); g.closePath(); f.holes.push(g); s.plate(f, .0125, T.Paint, t => (t < .5 ? '#3f4a45' : '#4c5851'), .002)
    const w = new THREE.Shape(); w.moveTo(-.027, -.056); w.lineTo(-.012, .024); w.lineTo(.017, .024); w.lineTo(.006, -.058); w.closePath(); s.plate(w, .0162, T.Wood, '#8f5a30', .002); s.box(0, .017, .043, .006, .02, .005, T.Steel, '#a7b0b0', new THREE.Matrix4().makeRotationX(0)) },
  // a red paper roll with twisted ends and our own label: a cream band with a wide-eyed face, brand Cap Kaget. 'flat' is the bundle of five the stall sells
  petasan: (s, v) => {
    const one = (x: number, y: number, z: number, k: number) => {
      const R = k % 2 ? '#c8322a' : '#d13d2f', r = .0135; s.bar([[y - .052, .004, .004, x, z], [y - .045, .0075, .0075, x, z], [y - .04, r, r, x, z], [y + .058, r, r, x, z], [y + .064, .0075, .0075, x, z], [y + .071, .0045, .0045, x, z]], 8, T.Paint, t => (t < .1 || t > .9 ? '#a8231e' : R))
      s.bar([[y - .012, r + .0007, r + .0007, x, z], [y + .034, r + .0007, r + .0007, x, z]], 8, T.Plain, '#f6ecd0', { open: true }); for (const h of [-.014, .034]) s.bar([[y + h, r + .001, r + .001, x, z], [y + h + .0035, r + .001, r + .001, x, z]], 8, T.Plain, '#e3b53c', { open: true })
      for (const e of [-1, 1]) for (const f of [-1, 1]) { s.box(x + e * .0045, y + .016, z + f * (r + .0004), .0048, .0085, .0014, T.Plain, '#2a2320'); } for (const f of [-1, 1]) s.box(x, y + .0005, z + f * (r + .0004), .005, .007, .0014, T.Plain, '#c8322a')
      const w = k * 1.3; s.bar([[y + .068, .0016, .0016, x, z], [y + .082, .0015, .0015, x + .002 * Math.cos(w), z + .003], [y + .096, .0014, .0014, x + .008 * Math.cos(w), z + .008 * Math.sin(w)], [y + .106, .001, .001, x + .014 * Math.cos(w), z + .013 * Math.sin(w)]], 4, T.Tape, t => (t > .85 ? '#4a4038' : '#d9cfa8')) }
    if (v !== 'flat') { one(0, .04, 0, 0); return } // held low down, so it looks out of the fist
    ;[[-.0275, 0], [0, 0], [.0275, 0], [-.0137, .0236], [.0137, .0236]].forEach(([z, x], i) => one(x, (i % 2) * .004, z, i)); for (const y of [-.03, .046]) s.bar([[y, .0275, .0425, .0118, 0], [y + .005, .0275, .0425, .0118, 0]], 8, T.Rough, '#8d6a3c', { open: true }) },
}
/** The part of the pistol that jumps back with each shot. */
const slide: Build = s => { const f = new THREE.Shape(); f.moveTo(-.038, .053); f.lineTo(-.04, .079); f.lineTo(-.026, .089); f.lineTo(-.006, .083); f.lineTo(.094, .081); f.quadraticCurveTo(.113, .078, .112, .06); f.lineTo(.11, .053); f.closePath(); s.plate(f, .0135, T.Steel, t => (t > .7 ? '#5d6970' : '#4a555c'), .003); for (let i = 0; i < 4; i++) s.box(0, .067, -.03 + i * .0065, .029, .02, .0026, T.Steel, '#39434a'); s.bar([[.108, .0072, .0072], [.1175, .0066, .0066]], 7, T.Steel, '#22282c', { bend: p => p.set(p.x, .066 + p.z, p.y) }); s.box(0, .084, .1, .004, .007, .007, T.Plain, '#e8c25a') }

const GEO = new Map<string, THREE.BufferGeometry>()
const geometry = (id: WeaponId | 'slide', v: Variant = '') => { const k = `${id}|${v}`; let g = GEO.get(k); if (!g) { const s = new Shop(); if (id === 'slide') slide(s, ''); else if (id !== 'fists') MAKE[id](s, v); g = s.done(id === 'helmet' || id === 'slide' ? 0 : id === 'pistol' || id === 'petasan' ? .08 : .24); GEO.set(k, g) } return g }
/** A mesh of one weapon in model space (see the top of this file). Geometry and material are shared, so throw the mesh away freely. */
export function weaponMesh(id: Exclude<WeaponId, 'fists'>, v: Variant = '') { const m = new THREE.Mesh(geometry(id, v), weaponMaterial()); m.castShadow = m.receiveShadow = true; m.name = id; if (id === 'pistol') { const s = new THREE.Mesh(geometry('slide'), weaponMaterial()); s.castShadow = true; s.name = 'slide'; m.add(s) } return m }
/** Build everything during loading, so the first fight does not hitch. */
export function warmWeapons() { for (const id of WEAPON_IDS) if (id !== 'fists') geometry(id); geometry('slide'); geometry('helmet', 'flat'); geometry('petasan', 'flat'); for (const id of ['beam', 'broom'] as const) { geometry(id, 'broken'); geometry(id, 'piece') } for (const id of ['knife', 'golok'] as const) { geometry(id, 'sheath'); geometry(id, 'sheathed') } return weaponMaterial() }

/* ------------------------------------------------------------------ *
 *  4. BODIES: how wide and deep somebody is, measured from the skin   *
 * ------------------------------------------------------------------ */
/** Half width, front and back of the trunk at heights .8, .9 .. 1.4 in rest pose. */
export type Girth = { x: Float32Array; f: Float32Array; b: Float32Array }
const GIRTH = new WeakMap<THREE.BufferGeometry, Girth>()
export function girth(p: Person): Girth {
  const mesh = p.g.children.find(o => (o as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh | undefined, g = mesh?.geometry, had = g && GIRTH.get(g); if (had) return had
  const N = 7, o: Girth = { x: new Float32Array(N).fill(.15), f: new Float32Array(N).fill(.11), b: new Float32Array(N).fill(.11) }; if (!g?.attributes.skinIndex) return o
  const P = g.attributes.position, I = g.attributes.skinIndex, Q = g.attributes.skinWeight, X = new Float32Array(N), F = new Float32Array(N), B = new Float32Array(N)
  for (let i = 0; i < P.count; i++) { let w = 0; for (let e = 0; e < 4; e++) { const j = I.getComponent(i, e); if (j < 3) w += Q.getComponent(i, e) } if (w < .55) continue; const y = P.getY(i), k = Math.round((y - .8) * 10); if (k < 0 || k >= N) continue; for (const q of [k - 1, k, k + 1]) { if (q < 0 || q >= N || Math.abs(y - .8 - q * .1) > .085) continue; X[q] = Math.max(X[q], Math.abs(P.getX(i))); F[q] = Math.max(F[q], P.getZ(i)); B[q] = Math.max(B[q], -P.getZ(i)) } }
  for (let k = 0; k < N; k++) if (X[k] > .05) { o.x[k] = Math.min(.24, X[k]); o.f[k] = clamp(F[k], .06, .26); o.b[k] = clamp(B[k], .06, .24) } GIRTH.set(g, o); return o
}

/* ------------------------------------------------------------------ *
 *  5. IN THE HAND, PUT AWAY, ON THE GROUND                            *
 * ------------------------------------------------------------------ */
const HAND_R = 10, HAND_L = 7
/** Middle of the closed hand seen from the wrist joint; x is towards the palm. */
export const PALM = { x: .021, y: -.06 }
const A = v3(), B = v3(), C = v3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), DOWN = v3(0, -1, 0)
/** A weapon in somebody's right hand. */
export class Held {
  readonly spec: Weapon; readonly g = new THREE.Group(); mesh: THREE.Mesh | null = null; broken = false
  private slide: THREE.Object3D | null = null; private back = 0; private pos = v3(NaN, 0, 0); private old = v3(); private hand: THREE.Object3D | null = null; private trunk: THREE.Object3D[] = []; private wide = .14
  constructor(readonly id: WeaponId) { this.spec = WEAPONS[id]; if (id !== 'fists') { this.mesh = weaponMesh(id); this.g.add(this.mesh); this.slide = this.mesh.getObjectByName('slide') ?? null } }
  /** Put it into the hand (right unless told otherwise). */
  take(p: Person, left = false) { const s = left ? -1 : 1; this.hand = p.bones[left ? HAND_L : HAND_R]; if (this.id === 'helmet') { const w = girth(p); this.trunk = [p.bones[0], p.bones[4]]; this.wide = Math.max(w.x[3], w.f[2], w.b[2]) * .5 + (w.f[2] + w.b[2]) * .25 } this.hand.add(this.g); this.g.position.set(s * (PALM.x + this.spec.thick), PALM.y, .002); this.g.rotation.set(Math.PI / 2 + this.spec.tilt, 0, 0); this.pos.x = NaN; return this }
  /** Out of the hand; the caller decides what happens to it. */
  drop() { this.g.removeFromParent(); this.hand = null }
  /** Beam or broom gives up: a stump stays in the hand. Returns the end that flies off, placed where it broke, or null. */
  snap(scene: THREE.Object3D): THREE.Mesh | null {
    const id = this.id; if ((id !== 'beam' && id !== 'broom') || this.broken || !this.mesh) return null; this.broken = true; this.mesh.geometry = geometry(id, 'broken'); const m = weaponMesh(id, 'piece'); this.g.updateWorldMatrix(true, false); m.position.set(0, id === 'beam' ? .53 : .67, 0).applyMatrix4(this.g.matrixWorld); this.g.getWorldQuaternion(m.quaternion); this.g.getWorldScale(m.scale); scene.add(m); return m }
  /** Metres from the grip to the tip as it is now. */
  get reach() { return this.broken ? .36 : this.spec.reach }
  /** World place on the axis, s metres from the grip. */
  at(s: number, out: V3) { this.g.updateWorldMatrix(true, false); if (this.id === 'helmet' && this.mesh) { this.mesh.updateWorldMatrix(false, false); return out.set(0, -s, 0).applyMatrix4(this.mesh.matrixWorld) } return out.set(0, s, 0).applyMatrix4(this.g.matrixWorld) }
  tip(out: V3) { return this.at(this.reach, out) }
  /** End of the barrel and where it points. */
  muzzle(out: V3, dir: V3) { this.g.updateWorldMatrix(true, false); out.set(0, .066, .13).applyMatrix4(this.g.matrixWorld); dir.set(0, 0, 1).transformDirection(this.g.matrixWorld); return out }
  /** One shot: the slide jumps back. */
  fire() { this.back = 1 }
  /** 0 closed, 1 open and staying open (magazine empty, or halfway a reload). */
  open = 0
  /** The swinging helmet goes round its owner, not through him. */
  private off(L: number) {
    if (!this.trunk.length) return; const k = L / .25, p = this.pos, lo = C.setFromMatrixPosition(this.trunk[0].matrixWorld), up = V.setFromMatrixPosition(this.trunk[1].matrixWorld).sub(lo), u = clamp(B.copy(p).sub(lo).dot(up) / up.lengthSq(), -1, 1.05); B.copy(p).sub(lo).addScaledVector(up, -u); const d = B.length(), R = (this.wide + .115) * k; if (d < R && d > 1e-4) p.addScaledVector(B, (R - d) / d)
  }
  /** After Fighter.update. Moves the slide and lets the helmet swing on its strap. */
  update(dt: number) {
    if (this.slide) { this.back = this.back > .01 ? this.back * Math.exp(-dt * 26) : 0; this.slide.position.z = -.034 * Math.max(this.back, this.open) }
    if (this.id !== 'helmet' || !this.mesh || !this.hand || dt <= 0) return
    // a weight on a cord: free to swing, held at the length of the strap
    this.g.updateWorldMatrix(true, false); const a = A.setFromMatrixPosition(this.g.matrixWorld), L = .25 * B.setFromMatrixScale(this.g.matrixWorld).x, n = Math.min(4, Math.ceil(dt / .009)), h = Math.min(dt, .05) / n
    if (Number.isNaN(this.pos.x) || this.pos.distanceTo(a) > 1.2) { this.pos.copy(a).addScaledVector(DOWN, L); this.old.copy(this.pos) }
    for (let i = 0; i < n; i++) { B.copy(this.pos).sub(this.old).multiplyScalar(Math.exp(-h * 2.2)); this.old.copy(this.pos); this.pos.add(B); this.pos.y -= 9.8 * h * h; B.copy(this.pos).sub(a); const d = B.length() || 1; this.pos.copy(a).addScaledVector(B, L / d); this.off(L) }
    B.copy(a).sub(this.pos).normalize(); this.g.getWorldQuaternion(Q1); C.set(1, 0, 0).applyQuaternion(Q1); C.addScaledVector(B, -C.dot(B)); if (C.lengthSq() < 1e-4) C.set(0, 0, 1).cross(B); C.normalize(); M.makeBasis(C, B, V.crossVectors(C, B)); this.mesh.quaternion.copy(Q1.invert()).multiply(Q2.setFromRotationMatrix(M))
  }
}
const M = new THREE.Matrix4(), V = v3()

/** Where a weapon hangs when it is put away. bone, side and height in rest pose, which way the tip and the edge point. */
type Rest = { bone: number; side: number; y: number; back: number; tip: [number, number, number]; edge: [number, number, number]; v?: Variant; slip?: number }
const REST: Partial<Record<WeaponId, Rest>> = {
  knife: { bone: 0, side: -.55, y: 1.03, back: 1, tip: [.38, -.92, 0], edge: [.92, .38, 0], v: 'sheathed', slip: .02 },
  golok: { bone: 0, side: 1.04, y: .99, back: .1, tip: [.1, -.8, -.6], edge: [0, -.6, .8], v: 'sheathed', slip: .1 },
  bat: { bone: 2, side: .1, y: 1.27, back: 1, tip: [.42, .9, 0], edge: [0, 0, -1], slip: .1 },
  pipe: { bone: 2, side: .1, y: 1.27, back: 1, tip: [-.42, -.9, 0], edge: [0, 0, -1], slip: .12 },
  wrench: { bone: 0, side: -1.02, y: .98, back: .25, tip: [0, .98, -.18], edge: [0, .18, .98], slip: 0 },
  sandal: { bone: 0, side: .1, y: 1.02, back: 1, tip: [.12, .99, 0], edge: [-.99, .12, 0], slip: .03 },
  pistol: { bone: 0, side: .02, y: .975, back: -1, /** barrel down in the waistband, only the grip looks out */ tip: [.8, -.55, .1], edge: [-.52, -.8, -.33], slip: 0 },
  petasan: { bone: 0, side: .62, y: .985, back: 1, tip: [-.1, .99, 0], edge: [.99, .1, 0], v: 'flat', slip: -.01 },
}
/** Hangs the weapon on belt or back. Returns the object to remove later, or null when it stays in the hand. */
export function stowed(p: Person, id: WeaponId): THREE.Object3D | null {
  const r = REST[id]; if (!r || id === 'fists') return null; const o = new THREE.Group(), m = weaponMesh(id, r.v ?? ''), G = girth(p), k = clamp((r.y - .8) * 10, 0, 5.99), i = k | 0, t = k - i, at = (a: Float32Array) => lerp(a[i], a[i + 1], t), sx = clamp(r.side, -1, 1), out = Math.sqrt(1 - sx * sx * .96), bend = 1.02 + Math.max(0, Math.abs(r.side) - 1)
  // straight up the axis first, then onto the outline of this body
  const y = v3(...r.tip).normalize(), z = v3(...r.edge); z.addScaledVector(y, -z.dot(y)).normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3().crossVectors(y, z), y, z))
  const thick = id === 'bat' ? .03 : id === 'pistol' ? -.016 : id === 'golok' ? .014 : .012, d = r.back > 0 ? -(at(G.b) + thick) * Math.max(out, r.back > .5 ? 0 : 1) * (Math.abs(r.side) > 1 ? r.back : 1) : at(G.f) * out + thick, bp = v3(0, r.bone ? 1.235 : .93, r.bone ? -.022 : 0)
  m.position.set(sx * at(G.x) * bend + (Math.abs(r.side) > 1 ? Math.sign(sx) * thick : 0), r.y, d).addScaledVector(y, r.slip ?? 0); if (id === 'golok') m.position.addScaledVector(y, -.12)
  if (r.bone === 2) { // a cord over the shoulder holds it
    const s = new THREE.Mesh(cord(G), weaponMaterial()); s.castShadow = true; s.position.copy(bp).negate(); if (id === 'pipe') s.scale.x = -1; o.add(s) }
  m.position.sub(bp); o.add(m); p.bones[r.bone].add(o); return o
}
/** Diagonal cord around chest and back, as wide as this body. */
const CORD = new WeakMap<Girth, THREE.BufferGeometry>()
function cord(g: Girth) {
  const had = CORD.get(g); if (had) return had; const s = new Shop(), n = 18, P = (j: number) => { const a = (j / n) * 6.283185, y = 1.24 + Math.cos(a) * .185, k = clamp((y - .8) * 10, 0, 5.99), i = k | 0, t = k - i, w = lerp(g.x[i], g.x[i + 1], t), f = lerp(g.f[i], g.f[i + 1], t), b = lerp(g.b[i], g.b[i + 1], t), x = Math.cos(a) * -.118, q = Math.sqrt(Math.max(0, 1 - (x / (w + .01)) ** 2)), z = Math.sin(a); return v3(x, y, Math.sign(z) * Math.min(Math.abs(z) * 2.4, 1) * (z > 0 ? f + .012 : b + .012) * lerp(.86, 1, q)) }
  for (let j = 0; j < n; j++) { const a = P(j), b = P(j + 1), L = a.distanceTo(b); s.box(0, L / 2, 0, .017, L * 1.08, .007, T.Tape, '#d8cba6', twist(a.x, a.y, a.z, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3().subVectors(b, a).normalize())))) } const o = s.done(0); CORD.set(g, o); return o
}

/** The weapon lying flat; the group's origin is on the ground under the middle, so place and turn it like anything else. */
export function lying(id: Exclude<WeaponId, 'fists'>, v: Variant = ''): THREE.Group {
  const g = new THREE.Group(), m = weaponMesh(id, id === 'helmet' || id === 'petasan' ? 'flat' : v); if (id === 'helmet') m.rotation.set(Math.PI + .16, .4, .1); else m.rotation.set(0, 0, Math.PI / 2 + (id === 'bat' ? .012 : 0)); m.updateMatrix(); const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrix); m.position.set(-(b.min.x + b.max.x) / 2, -b.min.y + .001, -(b.min.z + b.max.z) / 2); g.add(m); return g
}

/* ------------------------------------------------------------------ *
 *  6. ICONS: the same little signs as on the tourist map              *
 * ------------------------------------------------------------------ */
type Draw = (c: CanvasRenderingContext2D, dark: string) => void
const fill = (c: CanvasRenderingContext2D, d: string, s?: string) => { if (s) c.fillStyle = s; c.fill(new Path2D(d)) }, CREAM = '#fffaf0'
const along = (f: Draw, a = -Math.PI / 4): Draw => (c, k) => { c.save(); c.rotate(a); f(c, k); c.restore() }
/** Drawn in a box of -6 to 6, cream on a coloured dot. Long things run from handle (left) to tip (right) before they are turned. */
const ICON: Record<WeaponId, [string, Draw]> = {
  fists: ['#c4572c', (c, k) => { c.fillStyle = CREAM; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-4.6 + i * 2.25, -4.3 + (i === 0 || i === 3 ? .5 : 0), 2, 5.4, .95); c.fill() } c.beginPath(); c.roundRect(-4.6, -.6, 8.75, 5, 1.7); c.fill(); c.fillStyle = CREAM; c.strokeStyle = k; c.lineWidth = .75; c.beginPath(); c.roundRect(-5.2, -.2, 6.2, 2.3, 1.15); c.fill(); c.stroke() }],
  knife: ['#35607c', along((c, k) => { fill(c, 'M-1.4-1.1L5.9-1.1Q4.8 1.9 1.6 2L-1.4 1.7z', CREAM); fill(c, 'M-6.2-1.1h4.2v2.3h-4.2q-.9-1.1 0-2.3z', '#f0c98a'); c.fillStyle = k; for (const x of [-5, -3.1]) { c.beginPath(); c.arc(x, 0, .45, 0, 7); c.fill() } })],
  golok: ['#3c7a3f', along((c, k) => { fill(c, 'M-2.4-1L3.4-1.5Q5.6-1.2 6.4-.1Q5.2 2.6 3 2.7Q.6 1.6-2.4 1.1z', CREAM); fill(c, 'M-2.6-1.1v2.3h-2.3q-1.4.9-1.6 1.9q-1.1-.8-.8-2.2q.4-1.9 2-2z', '#f0c98a'); c.strokeStyle = k; c.lineWidth = .5; c.stroke(new Path2D('M-2.2 .3Q1.6.7 3.6 1.5')) })],
  bat: ['#b3392c', along((c, k) => { fill(c, 'M-6.4-1.1q.9-.5 1 .4L-.6-.9Q2.6-2 5.4-1.8Q6.9-1.2 6.9 0Q6.9 1.2 5.4 1.8Q2.6 2-.6.9L-5.4.7q-.1.9-1 .4z', CREAM); c.fillStyle = k; c.fillRect(-5, -.8, .7, 1.6); c.fillRect(-3.6, -.8, .7, 1.6); c.fillRect(1, -1.5, .8, 3) })],
  beam: ['#8a5a24', along((c, k) => { fill(c, 'M-6.6-1.5L6.4-1.7L6.8 1.6L-6.4 1.5z', CREAM); c.strokeStyle = k; c.lineWidth = .55; c.stroke(new Path2D('M-5.2-.5L-.4-.6M1.4-.7L5.4-.7M-4 .7L2.2.5M3.6.6L5.6.6')); c.beginPath(); c.ellipse(.5, -.1, .95, .6, 0, 0, 7); c.stroke() })],
  pipe: ['#6a5f7c', along((c, k) => { c.fillStyle = CREAM; c.fillRect(-6.8, -.85, 11, 1.7); c.beginPath(); c.roundRect(3.2, -1.65, 2.5, 3.3, .5); c.fill(); c.fillRect(5.6, -.85, 1.3, 1.7); c.fillStyle = k; for (const x of [-6, -5.2, -4.4]) c.fillRect(x, -.85, .35, 1.7) })],
  wrench: ['#2f6f86', along((c, k) => { fill(c, 'M-3.4-.95H2.2Q2.9-2.7 4.9-2.7L6.6-2.3L4.6-.9V.7L6.8 1.8Q5.8 2.9 4.5 2.7Q2.8 2.5 2.2.95H-3.4z', CREAM); c.strokeStyle = CREAM; c.lineWidth = 1.35; c.beginPath(); c.arc(-4.7, 0, 1.45, 0, 7); c.stroke(); c.fillStyle = k; c.fillRect(-1.9, -.35, 3.2, .7) })],
  broom: ['#1f8a78', along((c, k) => { c.fillStyle = CREAM; c.beginPath(); c.roundRect(-7.2, -.8, 14.4, 1.6, .7); c.fill(); c.fillStyle = k; for (let i = 0; i < 5; i++) fill(c, `M${-5 + i * 2.3}-.8h.95l-.6 1.6h-.95z`) })],
  helmet: ['#c98a1e', (c, k) => { fill(c, 'M-5.3 1.6Q-5.6-4.4 .2-4.5Q5.4-4.4 5.5.2L5.4 1L2.1 1.1Q1.6 3.4-.6 3.5H-4.3Q-5.2 3.2-5.3 1.6z', CREAM); fill(c, 'M.9-1.9L5.7-1.7Q6.3-.4 5.7.9L1.3.8Q.6-.6.9-1.9z', k); c.strokeStyle = CREAM; c.lineWidth = .8; c.stroke(new Path2D('M-3 3.4Q-2 5.8.4 5.3Q1.5 4.8 1.2 3.2')) }],
  sandal: ['#2c6fb0', along((c, k) => { fill(c, 'M-5.9 0Q-5.9-1.9-4-1.9Q-1.6-1.4.8-2Q4.6-3 6 -.9Q6.7.5 5.4 1.8Q3.6 2.9.6 2.2Q-1.8 1.5-4 1.9Q-5.9 1.9-5.9 0z', CREAM); c.strokeStyle = k; c.lineWidth = .95; c.lineCap = 'round'; c.stroke(new Path2D('M4 0Q1.6-.3-.9-1.5M4 0Q1.6.4-.9 1.6')); c.fillStyle = k; c.beginPath(); c.arc(4.1, 0, .75, 0, 7); c.fill() }, -Math.PI / 3)],
  pistol: ['#1d3a33', (c, k) => { fill(c, 'M-5.2-3.5l1.5-.7L5.7-3.6V-.6L1.8-.4Q1.8 1.5-.4 1.4L-.9 1.3-.2 4.7H-3.5L-4.3-.3-5.3-1.2z', CREAM); fill(c, 'M-.9-.2H.9Q.9.7-.3.7H-1.1z', k); c.strokeStyle = k; c.lineWidth = .5; c.stroke(new Path2D('M-4.8-1.4H5.7M-3.9-3.2v1M-3-3.3v1')) }],
  petasan: ['#d13d2f', along((c, k) => { fill(c, 'M-6-1.1L-5-.9V-2H2.6V-.9L3.6-1.1V1.1L2.6.9V2H-5V.9L-6 1.1z', CREAM); c.fillStyle = k; c.fillRect(-3.4, -2, .8, 4); c.fillRect(.6, -2, .8, 4); c.strokeStyle = '#ffd98a'; c.lineWidth = .7; c.stroke(new Path2D('M3.6 0Q4.8-.9 5.3.4')); c.lineWidth = .6; c.stroke(new Path2D('M5.6 1.2L5.8 2.6M6.4.6L7.6.9M6.3-.3L7.3-1.1')) })],
}
/** Icon for the weapon display. `off` = greyed out, for something broken or empty. */
export function weaponIcon(id: WeaponId, px = 64, off = false): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d')!, [col, draw] = ICON[id], q = px / 24; c.setTransform(q, 0, 0, q, px / 2, px / 2); c.lineJoin = 'round'; c.lineCap = 'round'
  const bg = off ? '#7d8a86' : col; c.fillStyle = bg; c.strokeStyle = CREAM; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 10.4, 0, 7); c.fill(); c.stroke(); c.scale(1.18, 1.18); c.fillStyle = CREAM; draw(c, bg); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', WEAPONS[id].name); return cv
}
