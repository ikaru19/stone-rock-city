import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Frame, Rng, V3, clamp, lerp, v3 } from './util'
import { SURFACES, Surface, VehicleLike, VehicleLook, applyVehicleLook, makeMaterials, surfaceMaterial, vehicleLamps, wetness } from './materials'
// Show room for materials.ts: one long wall, two sample shop houses, six cars, three scooters. Not part of the game.
const $ = (s: string) => document.querySelector<HTMLElement>(s)!, C = (s: string) => new THREE.Color(s), W = C('#fff')
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('#app').append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .05, 400), orbit = new OrbitControls(cam, renderer.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = 1.62; orbit.minDistance = .4; orbit.maxDistance = 120
const t0 = performance.now(), mats = { ...makeMaterials(), balok: surfaceMaterial('kayu', true) }, paintMs = Math.round(performance.now() - t0)

// ---------------------------------------------------------------- small builder: quads per material, each corner knows its height and the sill above it
type Mat = Surface | 'balok' | 'floor' | 'flat' | 'pane' | 'lit' | 'road' | 'door'
class Pile { pos: number[] = []; nor: number[] = []; col: number[] = []; wear: number[] = []; uv: number[] = [] }
const piles = new Map<Mat, Pile>(), pile = (m: Mat) => { let p = piles.get(m); if (!p) piles.set(m, (p = new Pile())); return p }
/** corners: bottom left, bottom right, top right, top left. sill = height water drips from, -1 for none. */
function quad(m: Mat, a: V3, b: V3, c: V3, d: V3, col = W, sill = -1, grime = 0) {
  const p = pile(m), n = v3().subVectors(b, a).cross(v3().subVectors(d, a)).normalize()
  for (const [q, u, v] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]] as [V3, number, number][]) { p.pos.push(q.x, q.y, q.z); p.nor.push(n.x, n.y, n.z); p.col.push(col.r, col.g, col.b); p.wear.push(q.y, sill < 0 ? -1 : sill - q.y, grime, 0); p.uv.push(u, v) }
}
function box(m: Mat, f: Frame, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, col = W, sill = -1) {
  const P = (u: number, y: number, d: number) => f.p(u, y, d)
  quad(m, P(u0, y0, d1), P(u1, y0, d1), P(u1, y1, d1), P(u0, y1, d1), col, sill); quad(m, P(u1, y0, d1), P(u1, y0, d0), P(u1, y1, d0), P(u1, y1, d1), col); quad(m, P(u0, y0, d0), P(u0, y0, d1), P(u0, y1, d1), P(u0, y1, d0), col)
  quad(m, P(u1, y0, d0), P(u0, y0, d0), P(u0, y1, d0), P(u1, y1, d0), col); quad(m, P(u0, y1, d1), P(u1, y1, d1), P(u1, y1, d0), P(u0, y1, d0), col); quad(m, P(u0, y0, d0), P(u1, y0, d0), P(u1, y0, d1), P(u0, y0, d1), col)
}
type Hole = { u0: number; u1: number; y0: number; y1: number; d: number; fill: (f: Frame, h: Hole) => void; drip?: boolean }
function wall(m: Mat, f: Frame, u0: number, u1: number, y0: number, y1: number, col = W, holes: Hole[] = [], ledge = -1) {
  const us = [u0, u1], ys = [y0, y1]; for (const h of holes) { us.push(h.u0, h.u1); ys.push(h.y0, h.y1) }
  const U = [...new Set(us)].filter(u => u >= u0 && u <= u1).sort((a, b) => a - b), Y = [...new Set(ys)].filter(y => y >= y0 && y <= y1).sort((a, b) => a - b)
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
    const u = (U[i] + U[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (holes.some(h => u > h.u0 && u < h.u1 && y > h.y0 && y < h.y1)) continue
    const over = holes.filter(h => h.drip !== false && u > h.u0 && u < h.u1 && y < h.y0).sort((a, b) => a.y0 - b.y0)[0]
    quad(m, f.p(U[i], Y[j], 0), f.p(U[i + 1], Y[j], 0), f.p(U[i + 1], Y[j + 1], 0), f.p(U[i], Y[j + 1], 0), col, over ? over.y0 : ledge)
  }
  const dk = col.clone().multiplyScalar(.8)
  for (const h of holes) {
    const P = (u: number, y: number, d: number) => f.p(u, y, d), d = -h.d
    quad(m, P(h.u0, h.y0, 0), P(h.u0, h.y0, d), P(h.u0, h.y1, d), P(h.u0, h.y1, 0), dk); quad(m, P(h.u1, h.y0, d), P(h.u1, h.y0, 0), P(h.u1, h.y1, 0), P(h.u1, h.y1, d), dk); quad(m, P(h.u0, h.y1, d), P(h.u1, h.y1, d), P(h.u1, h.y1, 0), P(h.u0, h.y1, 0), dk); if (h.y0 > y0) quad(m, P(h.u0, h.y0, 0), P(h.u1, h.y0, 0), P(h.u1, h.y0, d), P(h.u0, h.y0, d), col)
    h.fill(f, h)
  }
}
const front = (x: number, z: number) => new Frame(v3(x, 0, z), v3(1, 0, 0), v3(0, 0, 1))
/** glass, frame bars, and a sill that sticks out and throws a shadow */
const pane = (col: string, nu: number, nv = 1, sill: Mat | null = 'beton', lit = false, bar = .055) => (f: Frame, h: Hole) => {
  const d = -h.d, c = C(col); quad(lit ? 'lit' : 'pane', f.p(h.u0, h.y0, d), f.p(h.u1, h.y0, d), f.p(h.u1, h.y1, d), f.p(h.u0, h.y1, d))
  for (let i = 0; i <= nu; i++) { const u = lerp(h.u0, h.u1 - bar, i / nu); box('flat', f, u, u + bar, h.y0, h.y1, d, d + .05, c) }
  for (let i = 0; i <= nv; i++) { const y = lerp(h.y0, h.y1 - bar, i / nv); box('flat', f, h.u0, h.u1, y, y + bar, d, d + .055, c) }
  if (sill) box(sill, f, h.u0 - .09, h.u1 + .09, h.y0 - .07, h.y0, -.02, .09)
}

// ---------------------------------------------------------------- the long wall
const BAY = 3.3, ORDER: Surface[] = ['kamprot', 'plester', 'bata', 'batuKali', 'keramik', 'beton', 'aluminium', 'kayu', 'seng', 'genteng'], X0 = -41, WZ = -6
const TINT: Partial<Record<Surface, string>> = { kamprot: '#d9d5c9', plester: '#f0dfae', keramik: '#f1f6f3', aluminium: '#e9edf0' }, bayX = (i: number) => X0 + i * BAY
const labels: THREE.Object3D[] = []
function plaque(text: string, w: number, h: number, bg: string, fg: string) {
  const e = document.createElement('canvas'); e.width = 512; e.height = Math.round((512 * h) / w); const c = e.getContext('2d')!; c.fillStyle = bg; c.fillRect(0, 0, e.width, e.height); let s = e.height * .62; do c.font = `bold ${s}px "Trebuchet MS", Verdana, sans-serif`; while (c.measureText(text).width > 480 && (s -= 2) > 10)
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, e.height * .54); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .6 }))
}
ORDER.forEach((s, i) => {
  const x = bayX(i), f = front(x, WZ), c = C(TINT[s] ?? '#fff'), a = .16, b = BAY - .16
  if (s === 'genteng') { // a real little roof, so the tiles hang the way they should
    const y0 = .75, y1 = 2.95, dz = 2.7; quad('genteng', f.p(a - .12, y0, dz + .2), f.p(b + .12, y0, dz + .2), f.p(b + .12, y1, .05), f.p(a - .12, y1, .05)); quad('kayu', f.p(b + .12, y0 - .05, dz + .2), f.p(a - .12, y0 - .05, dz + .2), f.p(a - .12, y1 - .05, .05), f.p(b + .12, y1 - .05, .05), C('#b8a08a'))
    box('balok', f, a - .12, b + .12, y0 - .15, y0 - .02, dz + .1, dz + .16, C('#a08872')); for (const u of [a, b - .12]) box('kayu', f, u, u + .12, 0, y0, dz, dz + .12, C('#a08872')); wall('plester', f, a, b, 0, 3.2, C('#e9e2d2'))
  } else {
    const win = ['kamprot', 'plester', 'bata', 'beton', 'keramik', 'kayu'].includes(s), h: Hole[] = win ? [{ u0: 1.95, u1: 2.75, y0: 1.65, y1: 2.55, d: .13, fill: pane(s === 'kayu' ? '#e8e2d2' : s === 'beton' ? '#3a3f42' : '#6b4a30', 2, 1, s === 'kayu' ? 'balok' : 'beton') }] : []
    wall(s, f, a, b, 0, 3.2, c, h)
  }
  box('beton', f, -.16, .16, 0, 3.32, -.1, .1, C('#e6e2da')); if (i === ORDER.length - 1) box('beton', f, BAY - .16, BAY + .16, 0, 3.32, -.1, .1, C('#e6e2da'))
  const l = plaque(SURFACES[s].label, 2.3, .4, '#1f3a33', '#fff4d6'); l.position.set(x + BAY / 2, 3.62, WZ + .03); scene.add(l); labels.push(l)
})
{ const f = front(X0, WZ), L = BAY * ORDER.length; box('beton', f, -.2, L + .2, 3.2, 3.36, -.16, .16, C('#d8d4cb')); wall('plester', new Frame(v3(X0 + L, 0, WZ - .1), v3(-1, 0, 0), v3(0, 0, -1)), 0, L, 0, 3.2, C('#dcd8cc')) }

// ---------------------------------------------------------------- shop house one: rough plaster, tiles, metal panels
function shopOne(x: number, z: number) {
  const f = front(x, z), w = 6.6, D = 6.5, cream = C('#d9c79a'), trim = C('#f6f0de'), tile = C('#eef4ee')
  // rolling door: slats made of real strips
  const roll = (g: Frame, h: Hole) => { const c = C('#4f7f78'); for (let y = h.y0; y < h.y1 - .3; y += .11) { const t = Math.min(y + .11, h.y1 - .3), q = lerp(y, t, .3); quad('door', g.p(h.u0, y, -h.d), g.p(h.u1, y, -h.d), g.p(h.u1, q, -h.d + .035), g.p(h.u0, q, -h.d + .035), c.clone().multiplyScalar(.6)); quad('door', g.p(h.u0, q, -h.d + .035), g.p(h.u1, q, -h.d + .035), g.p(h.u1, t, -h.d), g.p(h.u0, t, -h.d), c) } box('door', g, h.u0, h.u1, h.y1 - .3, h.y1, -h.d, -h.d + .22, c.clone().multiplyScalar(.8)); box('flat', g, h.u0, h.u1, h.y0, h.y0 + .07, -h.d, -h.d + .06, C('#59605f')); box('flat', g, (h.u0 + h.u1) / 2 - .12, (h.u0 + h.u1) / 2 + .12, h.y0 + .1, h.y0 + .14, -h.d, -h.d + .09, C('#c9ced0')) }
  const shop = (g: Frame, h: Hole) => { pane('#d9dee0', 3, 1, null, true, .06)(g, h); box('flat', g, lerp(h.u0, h.u1, .36), lerp(h.u0, h.u1, .36) + .04, 1, 1.45, -h.d + .05, -h.d + .1, C('#2a2d2e')) }
  wall('keramik', f, 0, w, 0, 3.05, tile, [{ u0: .55, u1: 3.05, y0: .12, y1: 2.7, d: .28, fill: roll, drip: false }, { u0: 3.6, u1: 6.05, y0: .12, y1: 2.7, d: .22, fill: shop, drip: false }])
  box('beton', f, -.05, w + .05, 0, .12, 0, .55, C('#dcd8ce'))
  // metal sign band, stands out from the wall
  box('aluminium', f, -.02, w + .02, 3.05, 4.05, -.1, .22, C('#c9543a')); const s = plaque('TOKO LERENG PAGI', 3.9, .62, '#f7efdc', '#8f2f1d'); s.position.set(x + w / 2, 3.55, z + .235); scene.add(s)
  // upper floor: rough field between smooth corner strips, smooth frames around the windows
  const win = [1.15, 3.95].map((u): Hole => ({ u0: u, u1: u + 1.5, y0: 5, y1: 6.35, d: .16, fill: pane('#f1ece0', 2, 1, null) })), y1 = 7.15
  wall('kamprot', f, .32, w - .32, 4.05, y1, cream, win); for (const u of [0, w - .32]) box('plester', f, u, u + .32, 4.05, y1, -.05, .05, trim)
  for (const h of win) { const t = .15; box('plester', f, h.u0 - t, h.u0, h.y0 - t, h.y1 + t, 0, .045, trim); box('plester', f, h.u1, h.u1 + t, h.y0 - t, h.y1 + t, 0, .045, trim); box('plester', f, h.u0, h.u1, h.y1, h.y1 + t, 0, .045, trim); box('plester', f, h.u0 - t - .06, h.u1 + t + .06, h.y0 - t, h.y0, 0, .11, trim); box('beton', f, h.u0 - .3, h.u1 + .3, h.y1 + .32, h.y1 + .4, 0, .55, C('#e4e0d6')) }
  box('plester', f, -.03, w + .03, y1, y1 + .16, -.2, .1, trim); wall('kamprot', f, 0, w, y1 + .16, y1 + .8, cream, [], y1 + .8); box('beton', f, -.05, w + .05, y1 + .8, y1 + .9, -.24, .08, C('#d6d2c8'))
  const R = new Frame(v3(x + w, 0, z), v3(0, 0, -1), v3(1, 0, 0)), Lf = new Frame(v3(x, 0, z - D), v3(0, 0, 1), v3(-1, 0, 0)), side: Hole[] = [{ u0: 2.4, u1: 3.5, y0: 4.9, y1: 6.1, d: .13, fill: pane('#f1ece0', 2) }]
  for (const g of [R, Lf]) { wall('plester', g, 0, D, 0, y1 + .8, C('#e4dcc2'), g === R ? side : []); box('beton', g, -.05, D, y1 + .8, y1 + .9, -.2, .06, C('#d6d2c8')) }
  quad('beton', v3(x, y1 + .3, z), v3(x + w, y1 + .3, z), v3(x + w, y1 + .3, z - D), v3(x, y1 + .3, z - D), C('#c8c4ba')); wall('plester', new Frame(v3(x + w, 0, z - D), v3(-1, 0, 0), v3(0, 0, -1)), 0, w, 0, y1 + .8, C('#d8d0b8'))
  // small zinc awning over the shop window
  quad('seng', f.p(3.45, 2.72, 1.25), f.p(6.3, 2.72, 1.25), f.p(6.3, 3.02, .24), f.p(3.45, 3.02, .24)); quad('seng', f.p(6.3, 2.715, 1.25), f.p(3.45, 2.715, 1.25), f.p(3.45, 3.015, .24), f.p(6.3, 3.015, .24), C('#8a8a8a')); for (const u of [3.62, 6.1]) for (const [y0, d0, y1, d1] of [[2.7, 1.18, 2.99, .24], [2.45, .23, 2.84, .78]]) { const c = C('#4b5052'), P = (o: number, y: number, d: number) => f.p(u + o, y, d), t = .035; quad('flat', P(0, y0 - t, d0), P(t, y0 - t, d0), P(t, y1 - t, d1), P(0, y1 - t, d1), c); quad('flat', P(t, y0 - t, d0), P(0, y0 - t, d0), P(0, y1 - t, d1), P(t, y1 - t, d1), c); for (const o of [0, t]) { quad('flat', P(o, y0 - t, d0), P(o, y1 - t, d1), P(o, y1, d1), P(o, y0, d0), c); quad('flat', P(o, y1 - t, d1), P(o, y0 - t, d0), P(o, y0, d0), P(o, y1, d1), c) } }
}
// ---------------------------------------------------------------- shop house two: river stone, brick, boards, clay roof
function shopTwo(x: number, z: number) {
  const f = front(x, z), w = 7, D = 7, dark = '#5b3b25', y1 = 3.25
  const door = (g: Frame, h: Hole) => { const m = (h.u0 + h.u1) / 2; box('kayu', g, h.u0, m - .01, h.y0, h.y1, -h.d - .04, -h.d, C('#b98a62')); box('kayu', g, m + .01, h.u1, h.y0, h.y1, -h.d - .04, -h.d, C('#b98a62')); for (const y of [.35, 1.1, 1.85]) box('flat', g, h.u0 + .05, h.u1 - .05, h.y0 + y, h.y0 + y + .09, -h.d, -h.d + .03, C(dark)); box('flat', g, m - .09, m - .06, h.y0 + .95, h.y0 + 1.2, -h.d, -h.d + .07, C('#c7a64f')) }
  const holes: Hole[] = [{ u0: .9, u1: 2.35, y0: 1.1, y1: 2.45, d: .16, fill: pane(dark, 3, 1, 'balok', true) }, { u0: 3.05, u1: 4.45, y0: .16, y1: 2.5, d: .2, fill: door, drip: false }, { u0: 5.15, u1: 6.4, y0: 1.1, y1: 2.45, d: .16, fill: pane(dark, 2, 2, 'balok', true) }]
  wall('bata', f, 0, w, .82, y1, W, holes.map(h => ({ ...h, y0: Math.max(h.y0, .82) === .82 ? .82 : h.y0, fill: h.y0 < .82 ? () => {} : h.fill }))); wall('batuKali', new Frame(v3(x, 0, z + .09), f.r, f.n), -.06, 3.05, 0, .82); wall('batuKali', new Frame(v3(x, 0, z + .09), f.r, f.n), 4.45, w + .06, 0, .82); door(f, holes[1])
  for (const [a, b] of [[-.1, 3.05], [4.45, w + .1]]) { quad('beton', f.p(a, .82, .1), f.p(b, .82, .1), f.p(b, .83, -.02), f.p(a, .83, -.02), C('#dedacf')); box('beton', f, a, b, .8, .86, .05, .13, C('#dedacf')) }
  for (const u of [3.05, 4.45]) quad('batuKali', f.p(u, 0, u < 4 ? .09 : -.2), f.p(u, 0, u < 4 ? -.2 : .09), f.p(u, .82, u < 4 ? -.2 : .09), f.p(u, .82, u < 4 ? .09 : -.2))
  box('beton', f, 2.9, 4.6, 0, .16, 0, .6, C('#d2cec4')); for (const [a, b] of [[.9, 2.35], [5.15, 6.4]]) for (const [u, s] of [[a - .5, 0], [b + .04, 1]]) { box('kayu', f, u, u + .46, 1.08, 2.47, .015, .06, C('#7fa08a')); void s }
  box('beton', f, -.04, w + .04, y1, y1 + .28, -.1, .05, C('#cfcbc2'))
  // boarded gable under a clay roof
  const top = y1 + .28, ridge = top + 2.55, mid = w / 2; const g = pile('kayu'); for (const p of [f.p(0, top, 0), f.p(w, top, 0), f.p(mid, ridge, 0)]) { g.pos.push(p.x, p.y, p.z); g.nor.push(0, 0, 1); g.col.push(.93, .86, .78); g.wear.push(p.y, -1, 0, 0); g.uv.push(0, 0) }
  box('flat', f, mid - .75, mid + .75, top + .5, top + 1.5, .005, .03, C(dark)); quad('lit', f.p(mid - .67, top + .58, .04), f.p(mid + .67, top + .58, .04), f.p(mid + .67, top + 1.42, .04), f.p(mid - .67, top + 1.42, .04)); for (const u of [-.25, .2]) box('flat', f, mid + u, mid + u + .05, top + .55, top + 1.45, .04, .07, C(dark)); box('balok', f, mid - .85, mid + .85, top + .42, top + .5, 0, .14, C('#c9a07c'))
  const o = .55, drop = (o * 2.55) / mid; for (const s of [0, 1]) { const e = s ? w + o : -o, E = (d: number) => f.p(e, top - drop + .06, d), M = (d: number) => f.p(mid, ridge + .06, d), a = .6, b = -D - .4; s ? quad('genteng', E(a), E(b), M(b), M(a)) : quad('genteng', E(b), E(a), M(a), M(b)); const lo = v3(0, -.09, 0), P = (q: V3) => q.add(lo); s ? quad('kayu', P(E(b)), P(E(a)), P(M(a)), P(M(b)), C('#9a8470')) : quad('kayu', P(E(a)), P(E(b)), P(M(b)), P(M(a)), C('#9a8470')); const B = (p: V3, q: V3) => { const l = v3(0, -.24, 0); quad('flat', p.clone().add(l), q.clone().add(l), q, p, C('#6e4a30')) }; s ? B(M(a + .01), E(a + .01)) : B(E(a + .01), M(a + .01)) }
  for (let d = .55; d > -D - .3; d -= .34) { const n = 7, R = .16; for (let i = 0; i < n; i++) { const A = (q: number, r: number, dd: number) => { const t = (q / n) * Math.PI; return f.p(mid + Math.cos(t) * r, ridge + Math.sin(t) * r + .02, dd) }; quad('flat', A(i + 1, R + .025, d), A(i, R + .025, d), A(i, R, d - .36), A(i + 1, R, d - .36), C('#a85a3c').multiplyScalar(.85 + .3 * Math.abs(Math.sin(d * 41)))) } }
  for (const [g2, t] of [[new Frame(v3(x + w, 0, z), v3(0, 0, -1), v3(1, 0, 0)), 0], [new Frame(v3(x, 0, z - D), v3(0, 0, 1), v3(-1, 0, 0)), 1]] as [Frame, number][]) { wall('bata', g2, 0, D, .82, top, W, t ? [] : [{ u0: 2.6, u1: 3.8, y0: 1.2, y1: 2.4, d: .15, fill: pane(dark, 2, 1, 'balok') }]); wall('batuKali', new Frame(g2.o.clone().addScaledVector(g2.n, .06), g2.r, g2.n), t ? 0 : -.09, t ? D + .09 : D, 0, .82); box('beton', g2, t ? 0 : -.13, t ? D + .13 : D, .8, .86, -.02, .1, C('#dedacf')) }
}
shopOne(-4.4, WZ + 1); shopTwo(6, WZ + .6)
quad('floor', v3(X0 - 4, 0, WZ + 6.2), v3(X0 + 64, 0, WZ + 6.2), v3(X0 + 64, 0, WZ - 14), v3(X0 - 4, 0, WZ - 14)); quad('road', v3(X0 - 22, -.12, 40), v3(48, -.12, 40), v3(48, -.12, .1), v3(X0 - 22, -.12, .1)); box('beton', front(X0 - 4, .2), 0, 68, -.3, .02, 0, .16, C('#b9b5aa'))

const picture = (n: number, draw: (c: CanvasRenderingContext2D) => void) => { const e = document.createElement('canvas'); e.width = e.height = n; draw(e.getContext('2d')!); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const rr = new Rng(3), road = picture(512, c => { c.fillStyle = '#6b6b6c'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { const v = rr.int(60, 150); c.fillStyle = `rgba(${v},${v},${v - 3},.5)`; c.fillRect(rr.range(0, 512), rr.range(0, 512), rr.range(1, 2.4), rr.range(1, 2.4)) } }); road.repeat.set(36, 14)
const slabs = picture(512, c => { c.fillStyle = '#5f5a52'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) for (const o of [0, -512]) { const v = rr.int(0, 22); c.fillStyle = rr.chance(.16) ? `rgb(${168 + v},${112 + v},${92 + v})` : `rgb(${150 + v},${143 + v},${131 + v})`; c.fillRect(x * 128 + (y % 2) * 64 + o + 2, y * 64 + 2, 124, 60) } for (let i = 0; i < 20000; i++) { const v = rr.int(40, 210); c.fillStyle = `rgba(${v},${v},${v - 8},.16)`; c.fillRect(rr.range(0, 512), rr.range(0, 512), 2, 2) } }); slabs.repeat.set(42, 12)
const glassPic = (lit: boolean) => picture(256, c => { const g = c.createLinearGradient(0, 0, 90, 256); g.addColorStop(0, '#8ea6b1'); g.addColorStop(.4, '#42525a'); g.addColorStop(1, '#1c2427'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = lit ? 'rgba(240,222,184,.55)' : 'rgba(214,208,192,.4)'; c.fillRect(0, 0, 52, 256); c.fillRect(208, 0, 48, 256); c.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 6; i++) { c.fillRect(i * 9, 0, 3, 256); c.fillRect(210 + i * 8, 0, 3, 256) } c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(110, 0); c.lineTo(165, 0); c.lineTo(85, 256); c.lineTo(30, 256); c.fill() })
const roomPic = () => picture(256, c => { const g = c.createRadialGradient(128, 40, 6, 128, 90, 210); g.addColorStop(0, '#fff0cc'); g.addColorStop(.35, '#c98f4c'); g.addColorStop(1, '#4a2f18'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(40,24,12,.55)'; for (const [x, y, w, h] of [[70, 150, 44, 106], [126, 178, 60, 78], [84, 118, 90, 6]]) c.fillRect(x, y, w, h); c.fillStyle = 'rgba(225,170,105,.75)'; c.fillRect(0, 0, 52, 256); c.fillRect(208, 0, 48, 256); c.fillStyle = 'rgba(80,45,20,.4)'; for (let i = 0; i < 6; i++) { c.fillRect(i * 9, 0, 3, 256); c.fillRect(210 + i * 8, 0, 3, 256) } })
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
const extra: Record<string, THREE.MeshStandardMaterial> = { flat: std({ roughness: .55 }), door: std({ roughness: .45, metalness: .3 }), pane: std({ map: glassPic(false), roughness: .1, metalness: .3 }), lit: std({ map: glassPic(true), roughness: .12, metalness: .2, emissive: '#ffb868', emissiveMap: roomPic(), emissiveIntensity: 0 }), road: std({ map: road, roughness: .93 }), floor: std({ map: slabs, roughness: .9 }) }
const plain = std({ roughness: .8 }), built: { m: THREE.Mesh; real: THREE.Material; surface: boolean }[] = [], AVG: Record<string, string> = { balok: '#94683f', kamprot: '#c4c1b8', plester: '#ebe8e0', bata: '#a5583f', batuKali: '#7a7d7c', keramik: '#e4e8e6', beton: '#9a9892', aluminium: '#b9bcbf', kayu: '#94683f', seng: '#a3a6a9', genteng: '#a05a3e' }
for (const [k, p] of piles) {
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', p.pos, 3], ['normal', p.nor, 3], ['color', p.col, 3], ['wear', p.wear, 4], ['uv', p.uv, 2]] as [string, number[], number][]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s))
  const surface = k in mats, real = surface ? mats[k as keyof typeof mats] : extra[k], m = new THREE.Mesh(g, real); m.castShadow = m.receiveShadow = true; m.name = k; scene.add(m); built.push({ m, real, surface })
}

// ---------------------------------------------------------------- vehicles: read-only guests from vehicles.ts, which may change at any time
const rides: { car: VehicleLike; root: THREE.Object3D; seed: number; look: Partial<VehicleLook>; before: Map<THREE.Mesh, THREE.Material>; after?: Map<THREE.Mesh, THREE.Material> }[] = []
const note = (s: string) => { $('#note').textContent = s }
function ride(car: VehicleLike, seed: number, look: Partial<VehicleLook>) {
  const root = car instanceof THREE.Object3D ? car : car.g, before = new Map<THREE.Mesh, THREE.Material>(); scene.add(root); root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) before.set(m, m.material as THREE.Material) })
  applyVehicleLook(car, seed, look); const after = new Map<THREE.Mesh, THREE.Material>(); before.forEach((_, m) => after.set(m, m.material as THREE.Material)); rides.push({ car, root, seed, look, before, after })
}
async function vehicles() {
  let V: any; try { V = await import('./vehicles') } catch (e) { note('Kendaraan belum bisa dimuat: ' + e); return }
  const bad: string[] = [], names = Object.keys(V.SPECS ?? {}), pick = (want: string, i: number) => (names.includes(want) ? want : names[i % Math.max(1, names.length)])
  const row: [string, string, number, number, Partial<VehicleLook>][] = [
    ['mpv', '#eceeec', .62, 3, { dirt: .16, dull: 0, rust: 0 }], ['sedan', '#7d1d1f', .55, 5, { dirt: .3, dull: .45, rust: .12 }], ['angkot', '#6f4a99', .7, 8, { dirt: .62, dull: .3, rust: .3 }],
    ['juragan', '#e4e0d2', .6, 11, { dirt: .95, dull: .75, rust: .95 }], ['hatch', '#c8a02c', 3.75, 14, { dirt: .42, dull: .08, rust: 0 }], ['mpv', '#20344f', 3.7, 17, { dirt: .8, dull: .1, rust: 0 }]]
  const models = new Map<string, any>()
  row.forEach(([want, color, turn, seed, look], i) => { const n = pick(want, i); try { if (!models.has(n)) models.set(n, V.carModel(n)); const c = new V.Car(models.get(n), color); c.g.position.set(-31.4 + i * 4.7, -.12, 5.2); c.g.rotation.y = turn; ride(c, seed, look) } catch (e) { bad.push(n + ': ' + e) } })
  ;[['#b3221d', false, .9, .2, 21], ['#e9e7de', true, 1, .55, 22], ['#24508a', false, 3.9, .95, 23]].forEach(([color, sport, turn, dirt, seed], i) => { try { const g = V.scooterGeo(color, sport), m = new THREE.Mesh(g, V.vmat?.bike ?? std({})); m.castShadow = m.receiveShadow = true; m.position.set(6.4 + i * 2.1, -.12, 4.2); m.rotation.y = turn as number; ride(m, seed as number, { dirt: dirt as number, dull: i === 2 ? .5 : 0, rust: 0 }) } catch (e) { bad.push('motor: ' + e) } })
  if (bad.length) note('Sebagian kendaraan gagal dibuat: ' + bad.join('; '))
}

// ---------------------------------------------------------------- light, close to the game sky around 08:30, 17:30 and 20:00
type Light = { zen: string; hor: string; sun: string; si: number; sky: string; gnd: string; hi: number; ex: number; dir: [number, number, number]; night: number }
const LIGHT: Record<string, Light> = {
  Pagi: { zen: '#3c84d3', hor: '#e2e4d8', sun: '#ffe2b4', si: 3.7, sky: '#c3dcf5', gnd: '#a48f74', hi: 1.33, ex: .95, dir: [-.86, .62, .62], night: 0 },
  Sore: { zen: '#5f93cf', hor: '#ffbd80', sun: '#ffb070', si: 3.5, sky: '#d6d0d2', gnd: '#b8967a', hi: 1.75, ex: 1.12, dir: [.92, .34, .5], night: 0 },
  Malam: { zen: '#070d24', hor: '#1a2342', sun: '#8fb0ff', si: .35, sky: '#30437a', gnd: '#201d26', hi: .8, ex: 1.08, dir: [-.4, .8, .5], night: 1 },
}
const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#888', 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 2048); Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 18, bottom: -18, near: 1, far: 120 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target, hemi)
const lamps: THREE.SpotLight[] = [], bulbs: THREE.MeshStandardMaterial[] = [], poleMat = std({ color: '#5d6668', vertexColors: false, roughness: .5, metalness: .4 })
for (const x of [-37, -26, -15, -1, 10]) {
  const l = new THREE.SpotLight('#ffbf7a', 0, 30, 1.12, .7, 1.5), b = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc98a', emissiveIntensity: 0 }); l.position.set(x, 5.4, .6); l.target.position.set(x, .8, WZ + 2.4); scene.add(l, l.target); lamps.push(l); bulbs.push(b)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, 5.5, 8), poleMat), arm = new THREE.Mesh(new THREE.BoxGeometry(.16, .09, .5), poleMat), glow = new THREE.Mesh(new THREE.BoxGeometry(.12, .03, .36), b); pole.position.set(x, 2.7, .95); arm.position.set(x, 5.5, .72); glow.position.set(x, 5.44, .68); pole.castShadow = true; scene.add(pole, arm, glow)
}
const fills = [-30, -17, -4, 10].map(x => { const l = new THREE.PointLight('#ffcf98', 0, 26, 1.3); l.position.set(x, 4.6, 11.5); scene.add(l); return l })
const skyU = { a: { value: C('#fff') }, b: { value: C('#fff') }, s: { value: v3(0, 1, 0) }, sc: { value: C('#000') }, r: { value: 0 } }
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 a,b,s,sc;uniform float r;void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(b,a,pow(smoothstep(0.,.62,y),.62));float q=max(dot(n,s),0.);c+=sc*(pow(q,7.)*.16+pow(q,60.)*.3)*(1.-r);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })
const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), skyMat); dome.renderOrder = -1; scene.add(dome)
const envScene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), gd = new THREE.MeshBasicMaterial({ color: '#77705f' }); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), skyMat), new THREE.Mesh(new THREE.CircleGeometry(9, 20).rotateX(-Math.PI / 2).translate(0, -.6, 0), gd)); let env: THREE.WebGLRenderTarget | undefined
const drops = (() => { const n = 5200, p = new Float32Array(n * 6), r = new Rng(9); for (let i = 0; i < n; i++) { const x = r.range(-46, 26), y = r.range(0, 11), z = r.range(-4, 15); p.set([x, y, z, x + .03, y + .42, z], i * 6) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dfe8ee', transparent: true, opacity: .26 })); m.frustumCulled = false; return m })(); scene.add(drops)
const st = { light: 'Pagi', rain: false, labels: true, real: true, shade: false }
function relight() {
  const k = LIGHT[st.light], R = st.rain ? 1 : 0, grey = C('#8f9ca6').multiplyScalar(lerp(1, .12, k.night)); skyU.a.value.set(k.zen).lerp(grey, R * .8); skyU.b.value.set(k.hor).lerp(grey.clone().multiplyScalar(1.15), R * .85); skyU.sc.value.set(k.sun); skyU.r.value = R; skyU.s.value.set(...k.dir).normalize(); if (st.shade) skyU.s.value.z *= -1
  sun.color.set(k.sun); sun.intensity = k.si * lerp(1, .13, R); hemi.color.set(k.sky).lerp(C('#aebac2').multiplyScalar(lerp(1, .3, k.night)), R * .6); hemi.groundColor.set(k.gnd); hemi.intensity = k.hi * lerp(.72, .95, R); renderer.toneMappingExposure = k.ex; gd.color.set('#77705f').multiplyScalar(lerp(1, .12, k.night))
  lamps.forEach(l => (l.intensity = k.night * 120)); bulbs.forEach(b => (b.emissiveIntensity = k.night * 5)); fills.forEach(l => (l.intensity = k.night * 30)); extra.lit.emissiveIntensity = Math.max(k.night, R * .4) * .9; vehicleLamps.value.set(lerp(.1, 2.4, Math.max(k.night, R * .45)), lerp(.14, 1.3, Math.max(k.night, R * .45)))
  wetness.value = R; extra.road.roughness = lerp(.93, .3, R); extra.road.color.setScalar(lerp(1, .5, R)); extra.floor.roughness = lerp(.9, .32, R); extra.floor.color.setScalar(lerp(1, .6, R)); drops.visible = !!R
  const e = pm.fromScene(envScene, .02, .1, 30); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = .62
}
function dress() { for (const b of built) if (b.surface) { b.m.material = st.real ? b.real : flat(b.m.name) } for (const r of rides) (st.real ? r.after! : r.before).forEach((mat, m) => (m.material = mat)); labels.forEach(l => (l.visible = st.labels)) }
const flats = new Map<string, THREE.Material>(), flat = (s: string) => { let m = flats.get(s); if (!m) { const c = plain.clone(); c.color.set(AVG[s]); flats.set(s, (m = c)) } return m }

// ---------------------------------------------------------------- camera and buttons
const VIEWS: Record<string, [number[], number[]]> = { Semua: [[-15, 4.6, 21], [-14, 2.1, -3]], Dinding: [[-31, 1.75, 1.6], [-33, 1.7, WZ]], Ruko: [[7.6, 2.4, 8.4], [3.6, 3.2, WZ]], Mobil: [[-19.6, 3.2, 21.6], [-19.6, 1.5, 4]], Motor: [[9, 1.5, 8.2], [8.5, .55, 4.2]] }
function view(p?: number[] | null, t?: number[]) { if (p && t) { cam.position.set(p[0], p[1], p[2]); orbit.target.set(t[0], t[1], t[2]) } orbit.enableDamping = false; orbit.update(); orbit.enableDamping = true; frame(0) }
const buttons: (() => void)[] = [], btn = (box: string, text: string, on: () => boolean | undefined, act: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { act(); buttons.forEach(f => f()) }; $(box).append(b); const f = () => { const v = on(); if (v !== undefined) b.setAttribute('aria-pressed', String(v)) }; buttons.push(f); f() }
for (const k of Object.keys(LIGHT)) btn('#light', k, () => st.light === k, () => { st.light = k; relight() })
btn('#light', 'Hujan', () => st.rain, () => { st.rain = !st.rain; relight() }); for (const k of Object.keys(VIEWS)) btn('#look', k, () => undefined, () => view(...VIEWS[k]))
btn('#opt', 'Label', () => st.labels, () => { st.labels = !st.labels; dress() }); btn('#opt', 'Bahan baru', () => st.real, () => { st.real = !st.real; dress() })
function size() { const w = innerWidth || 1280, h = innerHeight || 720; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() } addEventListener('resize', size); size()
let last = 0
function frame(dt: number) {
  orbit.update(); const t = orbit.target; sun.target.position.set(clamp(t.x, -30, 8), 0, 0); sun.position.copy(sun.target.position).addScaledVector(skyU.s.value, 60); dome.position.copy(cam.position)
  if (drops.visible) { const p = drops.geometry.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array; for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 12; if (a[i + 1] < 0) a[i + 1] += 11; a[i + 4] = a[i + 1] + .42 } p.needsUpdate = true }
  renderer.render(scene, cam)
}
await vehicles(); relight(); dress(); view(...VIEWS.Semua); document.body.classList.add('ready')
renderer.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000); last = now; frame(dt) })
/** for checks: __lab.set({light, rain, labels, real, shade}); __lab.view([x,y,z],[tx,ty,tz]) */
Object.assign(window, { __lab: { set(o: Partial<typeof st>) { Object.assign(st, o); relight(); dress(); buttons.forEach(f => f()); frame(.016) }, view, st, scene, cam, renderer, mats, rides, paintMs, VIEWS, frame } })
