import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { Batch, P2, Rng, V3, chunks, clamp, lerp, resample, smooth, smoothLine, v3 } from '../util'
import { C, Goods, Home, HomeKind, Kit, MatName, Shop as FrontLook, W, ball, bench, cube, frame, home, lampGlobe, laundry, materials, plantPot, plate, railing, roofBox, sagLine, shop, stand, stool, table, tube } from '../buildings'
import { makeTextures } from '../textures'
import { Plant, Species, plantAll, wind } from '../trees'
import { Atmosphere } from '../sky'
import type { World } from '../world'
import { Car, SCOOTER, SPECS, carModel, helmetGeo, scooterGeo, scooterWheel, vmat } from '../vehicles'
import { Look, Person } from '../people'
import { Actor as Cast, PLAYER, castLook, randomCast } from '../cast'
import { OWN_HAT, casting } from './casting'
import { Player, Rig, Space } from '../player'
import { Area, Sound } from '../audio'
import { Actor, Bus, Drivers, Now, People, Place, Ride, Spot, XZ } from './types'
import { Bump, Rides, Solid } from './rides'
import { Qte } from './qte'
import { Cabins, cabinOf, warmCabins } from './cabin'
import { Poser, poseTime, seatLift, strike } from './poses'
import { BLOCKED, IDLE, Steps, Takeover, around, half, reach, shove, worth } from './takeover'
export { Steps, Takeover, around }
import { Heat } from './heat'
import { Hud } from './hud'
import { Life } from './life'
import { Stall, Trade, checkShop, frontOf, shopFromFront, stallAt } from './shops'

const { sin, cos, hypot, abs, min, max, floor, PI, atan2, sqrt } = Math, TAU = PI * 2
const wrap = (a: number) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI }

/* ------------------------------------------------------------------ *
 *  1. GROUND: a small block of streets, 120 x 90 m.                   *
 *  Main street along x, cross street along z, a turning circle at     *
 *  every end so traffic never has to leave.                           *
 * ------------------------------------------------------------------ */
type Box = [number, number, number, number]
const TOP = 2.4, KERB = .14, GRADE = .2, EX = 59, EZ = 44, MAIN: Box = [-50, -5, 50, 5], CROSS: Box = [10, -35, 18, 35], ENDS: XZ[] = [{ x: -50, z: 0 }, { x: 50, z: 0 }, { x: 14, z: -35 }, { x: 14, z: 35 }], OUT = 8, ISLE = 3
const toBox = (x: number, z: number, b: Box) => { const u = max(b[0] - x, x - b[2]), v = max(b[1] - z, z - b[3]); return u > 0 && v > 0 ? hypot(u, v) : max(u, v) }
/** Below 0 on the road. Round islands in the turning circles are not road. */
const roadAt = (x: number, z: number) => { let d = min(toBox(x, z, MAIN), toBox(x, z, CROSS)), i = -9; for (const e of ENDS) { const q = hypot(x - e.x, z - e.z); d = min(d, q - OUT); i = max(i, ISLE - q) } return max(d, i) }
/** Height without kerbs: flat, one slope of 20 percent up the cross street, and a terrace. */
/** Homes with a raised floor in front of the door; the others open straight onto the yard. */
const PORCH = new Set<string>(['limasan', 'pelana', 'gedek', 'kos', 'jengki', 'villa', 'kantor'])
const level = (x: number, z: number) => x > 20 ? (z > 11 ? TOP : 0) : x > 8 ? clamp((z - 11) * GRADE, 0, TOP) : x > 3 && z > 25 ? TOP : 0
/** Height at z for the square metre around (x, m): squares next to a wall keep their own height right up to the edge. */
const lift = (x: number, m: number, z: number) => x > 8 && x < 20 ? clamp((z - 11) * GRADE, 0, TOP) : level(x, m)
const inside = (x: number, z: number, b: Box) => x > b[0] && x < b[2] && z > b[1] && z < b[3]
/** What lies on the ground there: material, tint, metres per picture. `d` is the distance to the road: everything within SIDE of it is pavement. */
const SIDE = 2.3, cover = (x: number, z: number, d = roadAt(x, z)): [MatName, string, number] =>
  inside(x, z, [-26, -21, 8, -18]) || inside(x, z, [-26, -18, -23, -9]) || inside(x, z, [-38, 25, 3, 28]) || inside(x, z, [35, -21, 46, -9]) ? ['concrete', '#cfc9bc', 4]
    : inside(x, z, [-36, 7, 8, 25]) ? ['paving', '#fff6ea', 2.6] : d < SIDE && !ENDS.some(e => hypot(x - e.x, z - e.z) < ISLE) || inside(x, z, [-38, -9, 45, -5]) || inside(x, z, [18, 5, 45, 11]) ? ['pavingSlab', '#ffffff', 3]
      : inside(x, z, [20, 11, 24, 44]) ? ['concrete', '#cfc9bc', 4] : inside(x, z, [-38, -18, 45, -9]) ? ['concrete', '#c4beb0', 4] : ['grass', '#e6edd2', 5]

/** The part of a square where the field is not negative; the points on its zero line also go into `cut`. */
const clip = (p: P2[], f: number[], cut?: P2[]) => { const o: P2[] = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = f[i], b = f[j]; if (a >= 0) o.push(p[i]); if (cut && abs(a) < 1e-6) cut.push(p[i]); if (a * b < 0) { const t = a / (a - b), q: P2 = [lerp(p[i][0], p[j][0], t), lerp(p[i][1], p[j][1], t)]; o.push(q); cut?.push(q) } } return o }

export class Ground implements Place {
  boxes: Box[] = []; solids: Solid[] = []; lamps: V3[] = []; seats: (Spot & { y: number })[] = []; doors: Spot[] = []; shops: Stall[] = []; fronts: [number, number][] = []; mats: ReturnType<typeof materials>; tris = 0
  /** What the sky and the night light want to know about a world. */
  bulbs = new THREE.MeshStandardMaterial(); wheel = new THREE.Group(); map = { far: { radii: [] as number[] } }; farU = { uSun: { value: v3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uK: { value: 1 / 9000 }, uMist: { value: 0 } }
  hills!: THREE.Mesh; private cells: (Box | Solid)[][] = []; private fixed = 0
  constructor(scene: THREE.Scene) {
    const T = makeTextures(), k = new Kit(T.boards), F = k.fine, r = new Rng(31), plants: Plant[] = []; this.mats = materials(T)
    this.pave(k); this.houses(k, r); this.walls(k); this.street(k, r, plants); this.edge(k, r, plants, scene); this.seal(); this.trade(k, r)
    for (const p of plants) p.y = this.h(p.x, p.z) - .02; plantAll(scene, plants, T); T.boards.tex.needsUpdate = true
    const M = this.mats as Record<string, THREE.Material>; for (const [q, size, near] of [[k, 60, 0], [F, 30, 62]] as const) { const lods = new Map<string, THREE.LOD>(); for (const [n, b] of q.b) { this.tris += b.idx.length / 3; for (const c of chunks(b, size)) {
      const m = new THREE.Mesh(c.g, M[n]); m.castShadow = !/pane|sign|lamp|paint|asphalt|paving|grass|wire/.test(n); m.receiveShadow = n !== 'lamp'; if (n === 'pane') m.renderOrder = 2; if (!near) { m.position.set(c.x, 0, c.z); scene.add(m); continue }
      let l = lods.get(c.key); if (!l) { l = new THREE.LOD(); l.position.set(c.x, 1, c.z); const g = new THREE.Group(); g.position.y = -1; l.addLevel(g, 0); l.addLevel(new THREE.Object3D(), near, .05); lods.set(c.key, l); scene.add(l) } l.levels[0].object.add(m) } } }
    this.lamps.push(...k.lamps, ...F.lamps)
  }

  h = (x: number, z: number) => {
    const d = roadAt(x, z), y = level(x, z); if (d <= 0) return y; if (z < -8.55 && z > -12 && x > -23.4 && x < 7.6) return y + KERB + .3 // shop floors
    if (d > 1) for (const p of this.porches) if (inside(x, z, p.b)) return p.y; return y + KERB
  }
  road = (x: number, z: number) => ({ d: roadAt(x, z) })
  inside = (x: number, z: number) => this.boxes.some(b => b[2] - b[0] > 2 && b[3] - b[1] > 2 && inside(x, z, b))
  /** Everything fixed goes into 4 m squares. Parked scooters are added to `solids` later and stay in a short list of their own. */
  private seal() {
    this.fixed = this.solids.length; const put = (o: Box | Solid, x0: number, z0: number, x1: number, z1: number) => { for (let i = floor((x0 + 58.7) / 4); i <= floor((x1 + 61.3) / 4); i++) for (let j = floor((z0 + 58.7) / 4); j <= floor((z1 + 61.3) / 4); j++) (this.cells[i * 64 + j] ??= []).push(o) }
    for (const b of this.boxes) put(b, ...b); for (const s of this.solids) put(s, s.x - s.r, s.z - s.r, s.x + s.r, s.z + s.r)
  }
  collide = (p: XZ, r: number) => {
    let hit = false; const L = this.cells[floor((p.x + 60) / 4) * 64 + floor((p.z + 60) / 4)]; if (L) for (const o of L) { if ('r' in o) { if (this.round(p, r, o)) hit = true; continue }
      const a = p.x - o[0] + r, b = o[2] + r - p.x, c = p.z - o[1] + r, d = o[3] + r - p.z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) continue; const m = min(a, b, c, d); if (m === a) p.x -= a; else if (m === b) p.x += b; else if (m === c) p.z -= c; else p.z += d; hit = true }
    for (let i = this.fixed; i < this.solids.length; i++) if (this.round(p, r, this.solids[i])) hit = true
    const x = clamp(p.x, r - EX, EX - r), z = clamp(p.z, r - EZ, EZ - r); if (x !== p.x || z !== p.z) { p.x = x; p.z = z; hit = true } return hit
  }
  private round(p: XZ, r: number, s: Solid) { const x = p.x - s.x, z = p.z - s.z, m = r + s.r, q = x * x + z * z; if (m <= 0 || q >= m * m || q < 1e-8) return false; const d = sqrt(q); p.x += (x / d) * (m - d); p.z += (z / d) * (m - d); return true }
  private solid(x: number, z: number, r: number) { this.solids.push({ x, z, r }) }

  /** Roads and pavements on one metre squares; squares the kerb runs through are cut along it. */
  private pave(k: Kit) {
    const up = v3(0, 1, 0), flat = (m: MatName, p: V3[], c: THREE.Color, s: number) => { const b = k.get(m), i = p.map(q => b.vert(q, up, q.x / s, -q.z / s, c)); for (let n = 1; n < i.length - 1; n++) b.idx.push(i[0], i[n], i[n + 1]) }
    const kerb = (a: P2, b: P2, y0: number, y1: number) => { // road on the left side of a to b
      const L = hypot(b[0] - a[0], b[1] - a[1]); if (L < .02) return; const f = frame(a, b, 0), q = k.get('concrete'), P = (u: number, y: number, d: number) => f.p(u, y + (u ? y1 : y0), d), c = C('#d9d6cb'); q.quad(P(0, -.05, 0), P(L, -.05, 0), P(L, KERB + .005, 0), P(0, KERB + .005, 0), [0, 0, L / 2, .1], c); q.quad(P(0, KERB + .005, 0), P(L, KERB + .005, 0), P(L, KERB + .005, -.17), P(0, KERB + .005, -.17), [0, 0, L / 2, .1], c) }
    for (let z = -45; z < 45; z++) { let run = null as { m: MatName; c: string; s: number; x0: number; lift: number; key: string } | null; const end = (x1: number) => { if (!run) return; const R = run, y = (_: number, q: number) => lift(R.x0 + .5, z + .5, q) + R.lift, col = C(R.c); flat(R.m, [v3(R.x0, y(R.x0, z + 1), z + 1), v3(x1, y(x1, z + 1), z + 1), v3(x1, y(x1, z), z), v3(R.x0, y(R.x0, z), z)], col, R.s); run = null }
      for (let x = -60; x < 60; x++) {
        const d = [roadAt(x, z + 1), roadAt(x + 1, z + 1), roadAt(x + 1, z), roadAt(x, z)], mid = roadAt(x + .5, z + .5), road = mid < 0 && d.every(q => q < 1e-6), pav = mid > 0 && d.every(q => q > -1e-6)
        const near = pav && min(...d) < SIDE && max(...d) > SIDE && cover(x + .5, z + .5, 0), far = near && cover(x + .5, z + .5, 9) // the outer edge of a round pavement
        if (near && far && near[0] !== far[0]) { end(x); const P: P2[] = [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]]; for (const [side, q] of [[1, near], [-1, far]] as const) { const o = clip(P, d.map(e => (SIDE - e) * side)); if (o.length > 2) flat(q[0], o.map(e => v3(e[0], lift(x + .5, z + .5, e[1]) + KERB, e[1])), C(q[1]), q[2]) } continue }
        if (road || pav) { const [m, c, s] = road ? (['asphalt', '#c9c9cb', 5] as [MatName, string, number]) : cover(x + .5, z + .5), key = m + c + road + (level(x + .5, z + .5) === level(x - .5, z + .5)); if (run?.key !== key || floor(x / 12) !== floor((x - 1) / 12)) { end(x); run = { m, c, s, x0: x, lift: road ? 0 : KERB, key } }
          if (road) for (const [ax, az, bx, bz, ox, oz] of [[0, 0, 1, 0, .5, -.5], [1, 1, 0, 1, .5, 1.5], [0, 1, 0, 0, -.5, .5], [1, 0, 1, 1, 1.5, .5]]) if (roadAt(x + ox, z + oz) > 0 && abs(roadAt(x + ax, z + az)) < 1e-6 && abs(roadAt(x + bx, z + bz)) < 1e-6) kerb([x + ax, z + az], [x + bx, z + bz], lift(x + .5, z + .5, z + az), lift(x + .5, z + .5, z + bz))
          continue }
        end(x); const P: P2[] = [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]], [m, c, s] = cover(x + .5, z + .5), y = (q: P2) => lift(x + .5, z + .5, q[1]), cut: P2[] = []; for (const side of [-1, 1]) { const o = clip(P, d.map(e => e * side), side > 0 ? cut : undefined); if (o.length > 2) flat(side < 0 ? 'asphalt' : m, o.map(q => v3(q[0], y(q) + (side < 0 ? 0 : KERB), q[1])), C(side < 0 ? '#c9c9cb' : c), side < 0 ? 5 : s) }
        if (cut.length > 1) { let a = cut[0], b = cut[1]; for (const p of cut) for (const q of cut) if (hypot(p[0] - q[0], p[1] - q[1]) > hypot(a[0] - b[0], a[1] - b[1])) { a = p; b = q } const n = frame(a, b, 0).n; if (roadAt((a[0] + b[0]) / 2 + n.x * .3, (a[1] + b[1]) / 2 + n.z * .3) > 0) [a, b] = [b, a]; kerb(a, b, y(a), y(b)) }
      } end(60) }
    // paint: middle lines, stop lines, one crossing and one at each arm of the junction
    const line = (x0: number, z0: number, x1: number, z1: number) => { const Y = (z: number) => level(14, z) * +(x0 > 9 && x1 < 19) + .012, n = z1 - z0 > 2 ? 2 : 1; for (let i = 0; i < n; i++) { const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n); flat('paint', [v3(x0, Y(b), b), v3(x1, Y(b), b), v3(x1, Y(a), a), v3(x0, Y(a), a)], C('#e9e6da'), 1) } }
    for (let x = -41; x < 40; x += 4) if (abs(x + 7) > 3 && (x < 4 || x > 22)) line(x, -.07, x + 2, .07); for (let z = -26; z < 26; z += 4) if (abs(z) > 8) line(13.93, z, 14.07, z + 2)
    for (let i = 0; i < 8; i++) { const q = -4.6 + i * 1.22; line(-8.5, q, -5.5, q + .62) } for (let i = 0; i < 6; i++) { const q = 10.5 + i * 1.22; line(q, 5.6, q + .62, 8.2); line(q, -8.2, q + .62, -5.6) } line(7.2, -4.8, 7.6, -.2); line(20.4, .2, 20.8, 4.8)
  }
  /** Closed outline (left front, right front, right back, left back as seen from outside) of a plot whose front faces s, n, w or e. */
  private plot([x0, z0, x1, z1]: Box, face: 's' | 'n' | 'w' | 'e'): P2[] { return face === 's' ? [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] : face === 'n' ? [[x1, z0], [x0, z0], [x0, z1], [x1, z1]] : face === 'w' ? [[x0, z0], [x0, z1], [x1, z1], [x1, z0]] : [[x1, z1], [x1, z0], [x0, z0], [x0, z1]] }
  private houses(k: Kit, r: Rng) {
    const ctx = { h: (x: number, z: number) => level(x, z) + KERB }, S = (n: string, goods: Goods, x0: number, x1: number, col: string, trim: string, o: Partial<FrontLook>) => { const b: Box = [x0, -18, x1, -9], p = this.plot(b, 's'); shop(k, 40 + floor(x0), p, { n, k: goods, w: x1 - x0, d: 9, fl: 1, g: 3.5, col, trim, front: 'open', top: 'flat', cov: 'tarp', cc: trim, sign: ['box', trim, '#fff6e4'], ...o }, ctx, [false, false]); this.boxes.push(b); return p }
    const ROW: [Goods, Trade, string, string, string, Partial<FrontLook>][] = [['food', 'bakso', 'BAKSO KUAH DULU', '#f3ead2', '#a93a32', { cov: 'stripe' }], ['coffee', 'kopi', 'WARKOP WACANA', '#cfe0cf', '#4b3526', { fl: 2, u: 3.1, up: ['louver'], top: 'tile' }], ['grocery', 'kelontong', 'TOKO ADA KOK', '#f0c9a4', '#2f6f96', { fl: 2, u: 3.1, up: ['balcony'] }], ['bakery', 'roti', 'ROTI KUKUS JAM TUJUH', '#fff3d8', '#d8792f', { top: 'curve', cov: 'stripe' }], ['phones', 'pulsa', 'KONTER DUA BAR', '#c9dbe4', '#3f8f6b', { fl: 2, u: 3, up: ['pairs'], top: 'step' }]]
    this.row = ROW.map(([goods, trade, n, col, trim, o], i) => { const x = -23.4 + i * 6.2; this.fronts.push([x, x + 6.2]); return { p: S(n, goods, x, x + 6.18, col, trim, o), goods, trade } })
    S('SALON TITIK KOMA', 'salon', -38, -32, '#e6c3cf', '#8c4a6e', { front: 'roll', fl: 2, u: 3, up: ['arches'], top: 'tile' }); S('FOTOKOPI LURUS', 'paper', -32, -26, '#e9dcb4', '#6f8f3a', { front: 'roll', cov: 'zinc' }); S('LAUNDRY BESOK KERING', 'laundry', 21, 28, '#a9c8cf', '#2f8c8a', { front: 'roll', fl: 2, u: 3.1, up: ['loggia'] }); S('PIGURA MIRING', 'frames', 28, 35, '#f2dc8c', '#a93a32', { front: 'roll', top: 'point', cov: 'zinc' })
    const H: [HomeKind, Box, 's' | 'n' | 'w' | 'e', string, string][] = [
      ['limasan', [-25.5, -33, -17.5, -23.4], 's', '#e9dcb4', '#7a3a1c'], ['kos', [-16.8, -33, -8, -23.4], 's', '#c9dbe4', '#35607c'], ['pelana', [-7.3, -33, .4, -23.4], 's', '#f0c9a4', '#14604a'], ['jengki', [1, -33, 7.4, -23.4], 's', '#cfe0cf', '#a93a32'],
      ['villa', [-57.5, -23, -47, -12.5], 's', '#fff3d8', '#7a3a1c'], ['kantor', [-46, -21, -39, -10.6], 's', '#e9ebe4', '#1d4f7a'],
      ['tingkat', [24.5, -28, 33.5, -19.6], 'w', '#e8b99a', '#14604a'], ['pelana', [24.5, -38, 33.5, -29], 'w', '#f2dc8c', '#8e2a2a'], ['modern', [46.6, -21, 57, -11.5], 's', '#e9ebea', '#3f3a36'], ['gedek', [36.4, -29.6, 44.6, -20.6], 's', '#d8c39c', '#7a3a1c'],
      ['tingkat', [25, 16.4, 33.5, 25], 'n', '#b8d0bb', '#8e2a2a'], ['limasan', [35, 16.4, 44.6, 25], 'n', '#f3ead2', '#35607c'], ['villa', [46.4, 16.4, 57, 26], 'n', '#f0c9a4', '#14604a'],
      ['joglo', [-36, 31, -26, 41], 'n', '#e9dcb4', '#7a3a1c'], ['pelana', [-24.6, 31, -16.4, 41], 'n', '#c9dbe4', '#a93a32'], ['dak', [-15.4, 31, -7, 41], 'n', '#f2dc8c', '#2f6f96'], ['limasan', [-6, 31, 2, 41], 'n', '#e8b99a', '#14604a'],
      ['gedek', [-57, 15.5, -49, 25], 'n', '#d8c39c', '#4b3526'], ['limasan', [-47.6, 15.5, -39.4, 25], 'n', '#cfe0cf', '#7a3a1c']]
    H.forEach(([kind, b, face, col, trim], i) => { const p = this.plot(b, face), q = home(k, 70 + i * 3, p, { k: kind, col, trim, roof: r.pick(['#f7dccb', '#d8bfb2', '#ffcfb2', '#c9a08c']) } as Home, ctx, [false, false]); this.boxes.push(b); const o = q.f.p(q.door, 0, q.porch + .7); this.doors.push({ x: o.x, z: o.z, a: atan2(q.f.n.x, q.f.n.z) }); if (PORCH.has(kind)) { const half = kind === 'limasan' && q.w > 7, left = q.door < q.w / 2, m = q.f.p(half && !left ? q.w * .4 : 0, 0, 0), n = q.f.p(half && left ? q.w * .6 : q.w, 0, q.porch); this.porches.push({ b: [min(m.x, n.x), min(m.z, n.z), max(m.x, n.x), max(m.z, n.z)], y: q.y }) } if (PORCH.has(kind)) for (const u of [.4, q.w - .4]) { const e = q.f.p(u, 0, q.porch - .1); this.solid(e.x, e.z, .16) } })
  }
  private row: { p: P2[]; goods: Goods; trade: Trade }[] = []; private porches: { b: Box; y: number }[] = []

  private wall(k: Kit, a: P2, b: P2, y: number, H: number, mat: MatName, col: string, cap = '#cfc9ba') { const f = frame(a, b, y), L = hypot(b[0] - a[0], b[1] - a[1]); cube(k, mat, f, -.12, L + .12, -.5, H, -.12, .12, C(col), .5); cube(k, 'concrete', f, -.16, L + .16, H, H + .09, -.17, .17, C(cap), .5) }
  private bar([x0, z0]: P2, [x1, z1]: P2) { this.boxes.push([min(x0, x1) - .15, min(z0, z1) - .15, max(x0, x1) + .15, max(z0, z1) + .15]) }
  private walls(k: Kit) {
    // the terrace is held by stone walls with a rail on top
    const hold = (a: P2, b: P2, y: number, H: number) => { this.wall(k, a, b, y, H, 'stone', '#d8d2c4'); const f = frame(a, b, y + H + .09); railing(k, f, 0, hypot(b[0] - a[0], b[1] - a[1]), 0, .02, '#3f6f5a', 3) }
    for (let z = 11; z < 23; z += 2) { hold([8, z], [8, z + 2], KERB, level(14, z + 2)); hold([20, z], [20, z + 2], level(14, z) + KERB, TOP - level(14, z)) } hold([8, 23], [8, 25], KERB, TOP); hold([3, 25], [8, 25], KERB, TOP); hold([3, 25], [3, 44], KERB, TOP); hold([20, 11], [58.9, 11], KERB, TOP)
    this.bar([8, 11.2], [8, 25]); this.bar([20, 11], [20, 23]); this.bar([3, 25], [8, 25]); this.bar([3, 25], [3, 44]); this.bar([20, 11], [59, 11])
    // the lane bends round the closed shops; low garden walls keep its other side
    for (const [a, b, H, c] of [[[-26, -18], [-26, -23], 1.7, '#e8b99a'], [[8.1, -21.2], [8.1, -33], 1.5, '#c9dbe4'], [[-26, -23], [-26, -33], 1.7, '#e8b99a'], [[45.6, -29], [45.6, -9.2], 1.2, '#d8c39c'], [[-38, 24.6], [-38, 10.4], 1.3, '#cfe0cf']] as [P2, P2, number, string][]) { this.wall(k, a, b, KERB, H, 'plaster', c); this.bar(a, b) }
    for (const [a, b] of [[[-59.2, -44.2], [59.2, -44.2]], [[59.2, -44.2], [59.2, 44.2]], [[59.2, 44.2], [-59.2, 44.2]], [[-59.2, 44.2], [-59.2, -44.2]]] as [P2, P2][]) { const n = Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 8); for (let i = 0; i < n; i++) { const p: P2 = [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)], q: P2 = [lerp(a[0], b[0], (i + 1) / n), lerp(a[1], b[1], (i + 1) / n)], y = max(level(p[0] * .99, p[1] * .99), level(q[0] * .99, q[1] * .99)), low = min(level(p[0] * .99, p[1] * .99), level(q[0] * .99, q[1] * .99)); this.wall(k, p, q, low + KERB, y - low + 2, i % 2 ? 'plasterOld' : 'plaster', '#e9e0c8', '#a8583c') } }
  }
  private street(k: Kit, r: Rng, plants: Plant[]) {
    const F = k.fine, tree = (sp: Species, x: number, z: number, s = 1, R = .24) => { plants.push({ sp, x, y: 0, z, s }); this.solid(x, z, R) }, y = (x: number, z: number) => level(x, z) + KERB
    // poles carry the street lamps and the cables
    const pole = (x: number, z: number, a: number, wires: boolean) => { const Y = y(x, z), f = stand(x, Y, z, a), H = wires ? 6.6 : 4.7; tube(k.get('concrete'), f.p(0, -.2, 0), f.p(0, H, 0), .13, .09, C('#c9c6bc'), 7); tube(k.get('metal'), f.p(0, 4.4, 0), f.p(0, 4.75, 1.25), .035, .03, C('#7d8386'), 5); const l = f.p(0, 4.68, 1.3); cube(F, 'metal', stand(l.x, l.y, l.z, a), -.16, .16, .02, .1, -.3, .3, C('#6c7275')); ball(k.get('lamp'), l, .12, W, 6, .5); k.lamps.push(l.clone().setY(l.y - .12)); this.solid(x, z, .17); if (wires) cube(k, 'wood', f, -.7, .7, H - .5, H - .38, -.06, .06, C('#7a5a3c')); return [f.p(-.6, H - .36, 0), f.p(.6, H - .36, 0)] }
    let last: V3[] | null = null; for (const x of [-41, -26.8, -11, 8.4, 22.4, 35.4]) { const now = pole(x, -5.6, 0, true); if (last) for (let i = 0; i < 2; i++) sagLine(F.get('wire'), last[i], now[i], .55, .014, C('#1d1d1f'), 7); last = now }
    for (const [x, z, a] of [[-36.4, 5.6, PI], [-1.5, 5.6, PI], [31, 5.6, PI], [9.4, -14, PI / 2], [18.6, -26, -PI / 2], [9.4, 16, PI / 2], [18.6, 27, -PI / 2]]) pole(x, z, a, false)
    // plaza: a big tree in a round bed, benches round it, pots, a hedge at the back
    const cx = -11, cz = 15.5, Y = KERB; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU, p: P2 = [cx + sin(b) * 2.3, cz + cos(b) * 2.3], q: P2 = [cx + sin(a) * 2.3, cz + cos(a) * 2.3]; cube(k, 'stone', frame(q, p, Y), -.03, hypot(p[0] - q[0], p[1] - q[1]) + .03, -.1, .44, -.26, 0, C('#cfc9ba'), .7); k.get('grass').tri(v3(q[0], Y + .36, q[1]), v3(p[0], Y + .36, p[1]), v3(cx, Y + .55, cz), [0, 0], [1, 0], [.5, 1], C('#dfe8c4')) } plants.push({ sp: 'shade', x: cx, y: 0, z: cz, s: 1.05 }); this.solid(cx, cz, 2.35)
    for (let i = 0; i < 10; i++) { const a = i * .63; F.get('flat'); plantPot(F, r, stand(cx + sin(a) * 1.7, Y + .4, cz + cos(a) * 1.7, a), 0, 0, 0, r.range(.4, .7)) }
    const seat = (x: number, z: number, a: number, w = 1.7, c = '#b98a58') => { const f = stand(x, y(x, z), z, a); bench(k, f, -w / 2, w / 2, 0, c); for (const u of [-w / 4 - .1, w / 4 + .1]) { const p = f.p(u, 0, 0); this.solid(p.x, p.z, .24); this.seats.push({ x: p.x, z: p.z, a, y: .47 }) } }
    for (let i = 0; i < 5; i++) { const a = .3 + i * 1.2566; seat(cx + sin(a) * 3.3, cz + cos(a) * 3.3, a) } for (const x of [-32, -27, -4, 1]) seat(x, 23.9, PI); seat(-35, 14, PI / 2); seat(5.4, 7.2, PI); seat(-21, 27.4, PI)
    for (let x = -35; x < 2.4; x += 1.55) if (abs(x + 16) > 2.4) { cube(k, 'leaf', stand(x + .77, KERB, 25, 0), -.8, .8, 0, .92, -.32, .32, C(r.pick(['#8fae5c', '#7f9f50', '#9ab866'])), 1.1); cube(k, 'flat', stand(x + .77, KERB, 25, 0), -.77, .77, 0, .84, -.27, .27, C('#3f5a2a')) } this.boxes.push([-35.1, 24.65, -18.3, 25.35], [-13.6, 24.65, 2.8, 25.35])
    // a small night watch post with a bench; whoever gets caught ends up here
    { const f = stand(-32.4, KERB, 9.6, PI); cube(k, 'ceramic', f, -1.5, 1.5, 0, .16, -1.3, 1.2, C('#d8a58c')); for (const u of [-1.38, 1.38]) for (const d of [-1.2, 1.1]) cube(k, 'wood', f, u - .06, u + .06, .16, 2.35, d - .06, d + .06, C('#8a5a3a')); for (const [u0, u1, d0, d1] of [[-1.38, 1.38, -1.22, -1.16], [-1.4, -1.34, -1.2, 1.1]]) cube(k, 'weave', f, u0, u1, .16, 1.15, d0, d1, C('#e2c998')); roofBox(k, f, -1.6, 1.6, 1.3, -1.4, 2.35, { col: '#d8bfb2', over: .35, slope: .5, hip: .9 }); bench(k, f, -1.1, 1.1, -.85); plate(k, 'sign', f, -.95, .95, 1.74, 2.08, 1.17, k.board('POS RONDA', 'plank', 5.4, '#14604a', '#fff6df')); cube(k, 'wood', f, 1.1, 1.2, 1.3, 1.95, .7, .8, C('#6a4428')); lampGlobe(k, f.p(0, 2.2, 0), .08); this.boxes.push([-33.9, 10.55, -30.9, 10.95]); for (const u of [-1.38, 1.38]) { const p = f.p(u, 0, 1.1); this.solid(p.x, p.z, .12) } this.seats.push({ ...{ x: -32.9, z: 10.45, a: PI }, y: .63 }, { ...{ x: -31.9, z: 10.45, a: PI }, y: .63 }) }
    // life in the lane: washing, gas bottles, crates, pots, a parked handcart
    for (const [x, z, w] of [[-20, -20.4, 3.4], [-4, -20.2, 3], [3.6, -20.4, 2.6]]) { const a = v3(x - w / 2, 2.3, z - 1.7), b = v3(x + w / 2, 2.3, z - 1.7); for (const q of [a, b]) tube(k.get('metal'), q.clone().setY(0), q, .03, .03, C('#7d8386'), 5); laundry(F, r, a, b) }
    for (const [x, z] of [[-22.6, -18.4], [-13, -18.4], [-11.9, -18.45], [-1.5, -18.4], [5.6, -18.45]]) { const f = stand(x, KERB, z, 0), c = r.pick(['#4f9a5a', '#2f6fae', '#d8a03a']); if (r.chance(.5)) { tube(F.get('flat'), f.p(0, 0, 0), f.p(0, .5, 0), .16, .16, C(c), 9); tube(F.get('flat'), f.p(0, .5, 0), f.p(0, .62, 0), .1, .06, C(c), 8, true) } else { cube(F, 'wood', f, -.3, .3, 0, .34, -.2, .2, C('#c99a62'), 1.5); cube(F, 'wood', f, -.28, .32, .34, .66, -.18, .22, C('#b98a58'), 1.5) } this.solid(x, z, .28) }
    for (const [x, z, a] of [[9.2, -9.6, PI / 2], [21.4, -8.7, 0], [34.4, -8.7, 0], [-38.6, -8.7, 0], [22, 13, 0], [-37, 6.6, 0], [4.6, 23.6, 0]]) { for (const u of [-.35, .3]) plantPot(F, r, stand(x, y(x, z), z, a), u, 0, 0) ; if (a) this.solid(x, z, .3) }
    for (const [sp, x, z, s] of [['street', -31, -6.2, .8], ['street', -16.6, 6.1, .85], ['street', 25.5, -6.4, .8], ['street', 41, 6.6, .9], ['bloom', 25, 7.6, .9], ['bloom', 36, 7.6, .85], ['bloom', -34, 20, .9], ['bloom', 5.4, 20.5, .9], ['street', -24.5, 21, .95], ['palm', -50, 0, .9], ['palm', 50, 0, .9], ['bloom', 14, -35, .9], ['street', 14, 35, .85]] as [Species, number, number, number][]) tree(sp, x, z, s, .26)
    for (const [x, z] of [[-29, -36], [-13, -36.5], [3, -36], [-41, -26], [-54, -30], [38, -38], [52, -30], [-44, -36]]) tree(r.pick(['apple', 'street', 'apple']), x, z, 1, .24)
    for (let x = 28; x < 58; x += 5.5) for (const z of [31, 36, 41]) tree('apple', x + r.range(-.5, .5), z + r.range(-.5, .5), .95, .22); for (const [x, z] of [[-55, 31], [-51, 38], [-46, 32], [-43, 40]]) tree('banana', x, z, 1, .2); for (const x of [-56, -52, -45, -41]) tree('apple', x, 28.4 + r.range(-1, 1), .8, .2)
  }
  /** Behind the outer wall: a belt of trees, fields and round hills, all of it cheap. */
  private edge(k: Kit, r: Rng, plants: Plant[], scene: THREE.Scene) {
    const g = k.get('grass'), Q = (x0: number, z0: number, x1: number, z1: number) => g.quad(v3(x0, .05, z1), v3(x1, .05, z1), v3(x1, .05, z0), v3(x0, .05, z0), [x0 / 9, -z1 / 9, x1 / 9, -z0 / 9], C('#d6dcc0')); for (const [a, b] of [[-420, -160], [-160, -60], [60, 160], [160, 420]]) Q(a, -420, b, 420); for (const [a, b] of [[-420, -45], [45, 420]]) Q(-60, a, 60, b)
    for (let i = 0; i < 46; i++) { const side = i % 4, t = r.range(-1, 1), o = r.range(3, 15); plants.push({ sp: r.pick(['pine', 'pine', 'cypress', 'shade'] as Species[]), x: side < 2 ? t * 66 : (side === 2 ? -1 : 1) * (EX + o), z: side < 2 ? (side ? -1 : 1) * (EZ + o) : t * 50, y: 0, s: r.range(.85, 1.3) }) }
    const b = new Batch(), N = 72, R = [96, 140, 200, 280, 390, 540, 760, 1050], P = (i: number, j: number) => { const a = (j / N) * TAU, q = R[i], n = sin(a * 3 + 1) * .5 + sin(a * 7 + i * .4) * .28 + sin(a * 13 + 2) * .14; return v3(sin(a) * q, max(0, smooth(110, 900, q) * (150 + 130 * n) + (i > 0 ? n * 7 : 0) - .5), cos(a) * q) }, col = (i: number, y: number) => C('#c3cf98').lerp(C('#9dbcc0'), clamp(i / 6 + y / 500))
    const id = R.map((_, i) => Array.from({ length: N + 1 }, (_, j) => { const p = P(i, j), n = v3().crossVectors(v3().subVectors(P(i, j + 1), P(i, j ? j - 1 : N - 1)), v3().subVectors(P(min(R.length - 1, i + 1), j), P(max(0, i - 1), j))).normalize(); if (n.y < 0) n.negate(); return b.vert(p, n, 0, 0, col(i, p.y)) })); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < N; j++) b.idx.push(id[i][j], id[i][j + 1], id[i + 1][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j])
    this.hills = new THREE.Mesh(b.build(), new THREE.ShaderMaterial({ uniforms: this.farU, vertexColors: true, side: THREE.DoubleSide, vertexShader: 'varying vec3 n,c;varying float d;void main(){n=normal;c=color;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'varying vec3 n,c;varying float d;uniform vec3 uSun,uSunC,uAmb,uHaze;uniform float uMist;void main(){float l=max(0.,dot(normalize(n),uSun))*.8+.2;vec3 k=c*c*(uSunC*l*.34+uAmb*.5);k=mix(k,uHaze,clamp(1.-exp(-d/900.),0.,.8)*.85+uMist*.5*smoothstep(80.,500.,d));gl_FragColor=vec4(k,1.);}' })); this.hills.userData.dynamic = true; scene.add(this.hills)
  }
  /** Shops and carts that Life can run. After `seal`, because the makers look for free ground. */
  private trade(k: Kit, r: Rng) {
    const F = k.fine, m = { place: this as Place, others: this.shops }
    for (const s of this.row) this.shops.push(shopFromFront({ ...frontOf(s.p[0], s.p[1]), top: 2.95, y: KERB + .3 }, s.goods, { ...m, trade: s.trade, awning: 1.6 }))
    const cart = (x: number, z: number, a: number, trade: Trade, name: string, bg: string, fg: string, cap: [string, string]) => {
      const f = stand(x, KERB, z, a), c = C(bg), b = F.get('flat'); cube(k, 'flat', f, -.82, .82, .34, .92, -.4, .42, c); cube(F, 'metal', f, -.88, .88, .92, .97, -.44, .46, C('#c9ccc9')); for (const s of [-1, 1]) tube(b, f.p(s * .84, .34, -.1), f.p(s * .92, .34, -.1), .34, .34, C('#2a2b2d'), 12, true); plate(k, 'signLit', f, -.78, .78, .42, .86, .43, k.board(name, 'paint', 3.5, bg, fg))
      for (const u of [-.8, .8]) for (const d of [-.38, .4]) tube(F.get('metal'), f.p(u, .95, d), f.p(u, 2.12, d), .02, .02, C('#d9dcdc'), 4); cube(k, 'zinc', f, -1.05, 1.05, 2.12, 2.18, -.62, .72, c); const l = f.p(-.45, 1.95, .2); ball(k.get('lamp'), l, .07, W, 6); k.lamps.push(l.clone())
      if (trade === 'susu') for (let q = 0; q < 6; q++) tube(b, f.p(-.6 + q * .2, .97, .25), f.p(-.6 + q * .2, 1.13, .25), .05, .06, C(q % 2 ? '#e8a0b4' : '#fbf8f0'), 6, true); else for (let q = 0; q < 10; q++) ball(b, f.p(-.62 + (q % 5) * .26, 1.0 + floor(q / 5) * .11, .15), .085, C(trade === 'es' ? r.pick(['#d8452f', '#a9cf3a', '#f2ede0']) : r.pick(['#d69a3e', '#c98330', '#e0b050'])), 6); if (trade !== 'es') { tube(b, f.p(.45, .97, -.15), f.p(.45, 1.27, -.15), .2, .23, C('#aeb3b6'), 10); tube(b, f.p(.45, 1.27, -.15), f.p(.45, 1.33, -.15), .24, .05, C('#c4c8ca'), 10) }
      const o = f.p(1.95, 0, -.1), G = stand(o.x, KERB, o.z, a); table(k, r, G, 0, 0, .8, .6); for (const [u, d] of [[-.7, .1], [.7, 0], [0, .65]]) stool(k, G, u, d, cap[0]); tube(k.get('metal'), G.p(0, 0, -.45), G.p(0, 2.62, -.45), .025, .025, C('#d9dcdc'), 5)
      const P = (q: number) => { const t = (q / 12) * TAU; return G.p(cos(t) * 1.35, 2.16, -.45 + sin(t) * 1.35) }, t = G.p(0, 2.66, -.45); for (let q = 0; q < 12; q++) { const e = C(cap[q % 2]), A = P(q), B = P(q + 1), z = [0, 0], u = [1, 0], w = [.5, 1], M = A.clone().lerp(B, .5); M.y -= .18; k.get('flat').tri(B, A, t, z, u, w, e); k.get('flat').tri(A, B, t, z, u, w, e.clone().multiplyScalar(.6)); k.get('flat').tri(A, B, M, z, u, w, e); k.get('flat').tri(B, A, M, z, u, w, e) }
      this.shops.push(stallAt({ x, z, a }, trade, { ...m, parasol: true })); for (const u of [-.42, .42]) { const p = f.p(u, 0, 0); this.solid(p.x, p.z, .43) } this.solid(o.x, o.z, .34)
    }
    for (const c of CARTS) cart(...c)
  }
}
const CARTS: [number, number, number, Trade, string, string, string, [string, string]][] = [[-20.5, 11.2, PI, 'gorengan', 'TAHU ISI ISINYA TAHU', '#e0b032', '#5a2416', ['#d8452f', '#f6f0dc']], [-1.2, 11.2, PI, 'susu', 'SUSU ANGET', '#f6f2e8', '#2f6f96', ['#2f8c86', '#f6e7b0']], [-3.6, 19.4, PI, 'es', 'ES CAMPUR PIKIRAN', '#d8456a', '#fff6e4', ['#e8772c', '#f6f0dc']]]

/* ------------------------------------------------------------------ *
 *  2. TRAFFIC: a few vehicles on closed rounds, always on the left.   *
 * ------------------------------------------------------------------ */
type Path = { x: number[]; z: number[]; a: number[]; cap: number[]; n: number; /** stretches inside the junction, and which way they go through it */ box: [number, number, 'x' | 'z' | 'turn'][] }
const STEP = .5
/** Round the island of a turning circle, coming in with heading a and keeping left. */
const round = (c: XZ, a: number): P2[] => { const o: P2[] = [], s = sin(a), k = cos(a), at = (f: number, l: number): P2 => [c.x + s * f + k * l, c.z + k * f - s * l]; o.push(at(-11, 1.9), at(-7.2, 2.5)); for (let i = 0; i <= 12; i++) { const t = (46 + i * 22.33) * PI / 180; o.push(at(-cos(t) * 5.5, sin(t) * 5.5)) } o.push(at(-7.2, -2.5), at(-11, -1.9)); return o }
function route(p: P2[]): Path {
  const q = resample(smoothLine([...p, p[0]], .5), STEP), n = q.length - 1, P: Path = { x: [], z: [], a: [], cap: [], n, box: [] }; for (let i = 0; i < n; i++) { const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; P.x.push(q[i][0]); P.z.push(q[i][1]); P.a.push(atan2(b[0] - a[0], b[1] - a[1])) }
  for (let i = 0; i < n; i++) { const k = abs(wrap(P.a[(i + 3) % n] - P.a[(i + n - 3) % n])) / (6 * STEP); P.cap.push(clamp(sqrt(2.1 / max(k, .002)), 2.4, 20)) } for (let e = 0; e < 2; e++) for (let i = n; i--;) P.cap[i] = min(P.cap[i], sqrt(P.cap[(i + 1) % n] ** 2 + 2 * 2.2 * STEP))
  const mid = (i: number) => abs(P.x[i % n] - 14) < 7 && abs(P.z[i % n]) < 7.6; for (let i = 0; i < n; i++) if (mid(i) && !mid(i + n - 1)) { let j = i; while (mid(j)) j++; const t = abs(wrap(P.a[j % n] - P.a[i])) > .6; P.box.push([i * STEP, j * STEP, t ? 'turn' : abs(sin(P.a[i])) > .7 ? 'x' : 'z']) } return P
}
const [WEST, EAST, NORTH, SOUTH] = ENDS, ROUTES = () => [
  route([[-25, -1.9], [-8, -1.9], [10, -1.9], [26, -1.9], ...round(EAST, PI / 2), [26, 1.9], [10, 1.9], [-8, 1.9], [-25, 1.9], ...round(WEST, -PI / 2)]),
  route([[12.1, 14], [12.1, 0], [12.1, -14], ...round(NORTH, PI), [15.9, -14], [15.9, 0], [15.9, 14], ...round(SOUTH, 0)]),
  route([[-25, -1.9], [-8, -1.9], [5, -1.9], [8.6, -2], [11.2, -3.5], [12.1, -6.6], [12.1, -14], ...round(NORTH, PI), [15.9, -14], [15.9, -6.4], [16.8, -3.4], [19.4, -2], [23, -1.9], [30, -1.9], ...round(EAST, PI / 2), [26, 1.9], [10, 1.9], [-8, 1.9], [-25, 1.9], ...round(WEST, -PI / 2)]),
]
export type Mover = { r: Ride; car?: Car; rider?: Person; pose?: Poser; wheels: THREE.Object3D[]; path: Path; s: number; v: number; top: number; hl: number; hw: number; st: number; off: number; goal: number; wait: number; quiet: number; rush: number; held: boolean; box: number; /** what it waits for */ why: Thing | null; self: Thing }
/** Something a driver should not run over. `soft` is a person, `me` the player. */
export type Thing = XZ & { r: number; soft?: boolean; me?: boolean; own?: Mover }
let names = 5000

export class Loop implements Drivers {
  movers: Mover[] = []; cars: Car[] = []; things: Thing[] = []; private pool: Thing[] = []; private used = 0; private paths = ROUTES(); onHorn: ((m: Mover) => void) | null = null; private short = 0; private more: (away: XZ) => void
  constructor(private scene: THREE.Object3D, private place: Place, models: Record<string, ReturnType<typeof carModel>>) {
    const wheel = scooterWheel(), lids = ['#e4e2da', '#a5402f', '#2f4a66'].map(helmetGeo)
    const add = (path: number, share: number, top: number, hard: number, m: { car?: Car; seed?: number; paint?: string }) => {
      const g = m.car?.g ?? new THREE.Group(), P = this.paths[path], r: Ride = { id: names++, kind: m.car ? 'car' : 'scooter', name: m.car ? NAMES[m.car.m.spec === SPECS.angkot ? 'angkot' : m.car.m.spec === SPECS.mpv ? 'mpv' : 'hatch'] : 'Capung 110', g, car: m.car, x: 0, z: 0, heading: 0, speed: 0, lean: 0, owner: 'someone', hard, on: true, driver: null }
      const o: Mover = { r, car: m.car, wheels: [], path: P, s: share * P.n * STEP, v: 4, top, hl: m.car ? m.car.m.spec.L / 2 : .95, hw: m.car ? m.car.m.spec.W / 2 : .36, st: 0, off: 0, goal: 0, wait: 0, quiet: 3, rush: 0, held: false, box: -1, why: null, self: { x: 0, z: 0, r: 0 } }; o.self.own = o
      if (!m.car) { // the same build as the scooters in traffic.ts, so Rides can take it over
        const body = new THREE.Mesh(scooterGeo(m.paint!, false, false), vmat.bike), p = new Cast(casting.rider(true)); body.castShadow = body.receiveShadow = true; p.sit = 1; p.g.position.set(0, SCOOTER.seat - .93 * p.look.height, -.3); p.update(0); const lid = new THREE.Mesh(lids[m.seed! % 3], vmat.trim); lid.position.set(0, .088, .006); lid.scale.setScalar(p.look.head === 'hijab' ? 1.15 : 1.1); lid.castShadow = true; lid.name = 'lid'; if (!OWN_HAT.has((p as Cast).kind)) p.bones[4].add(lid)
        g.add(body, p.g); for (const z of [SCOOTER.zf, SCOOTER.zr]) { const w = new THREE.Mesh(wheel, vmat.trim), h = new THREE.Group(); w.castShadow = true; h.position.set(0, SCOOTER.R, z); h.add(w); g.add(h); o.wheels.push(w) } o.rider = r.driver = p; o.pose = new Poser(p) } else this.cars.push(m.car)
      this.movers.push(o); scene.add(g); this.show(o, 0)
    }
    // somebody else comes driving in, out of sight, for every vehicle that was taken
    let n = 0; const PAINT = ['#e9ebea', '#1f3f73', '#8e1f1f', '#5d6a55'], BIKE = ['#6f7a78', '#a5641f', '#3f6b58']; this.more = away => { const p = n % 3, P = this.paths[p]; let best = 0, bd = -1; for (let i = 0; i < 24; i++) { const k = floor((i / 24) * P.n), d = min(hypot(P.x[k] - away.x, P.z[k] - away.z), ...this.movers.map(m => 4 * hypot(P.x[k] - m.r.x, P.z[k] - m.r.z))); if (d > bd) { bd = d; best = i / 24 } } const hard = ((n * 37) % 100) / 100; n++; add(p, best, 7, hard, n % 2 ? { car: new Car(models[n % 4 === 1 ? 'mpv' : 'hatch'], PAINT[n % 4]) } : { seed: 600 + n * 31, paint: BIKE[n % 3] }) }
    add(0, .1, 7.5, .55, { car: new Car(models.mpv, '#d9d4c6') }); add(2, .55, 6.4, .3, { car: new Car(models.angkot, '#2f8f7a') }); add(1, .3, 6.8, .85, { car: new Car(models.hatch, '#c96a26') })
    add(0, .62, 8, .2, { seed: 340, paint: '#34557f' }); add(1, .8, 7.4, .75, { seed: 402, paint: '#8f2620' }); add(2, .16, 7.8, .5, { seed: 519, paint: '#e4e2da' })
  }
  /** Start a new list of things to watch out for. */
  clear() { this.things.length = this.used = 0 }
  see(x: number, z: number, r: number, soft = false, me = false) { const t = (this.pool[this.used++] ??= { x, z, r }); t.x = x; t.z = z; t.r = r; t.soft = soft; t.me = me; this.things.push(t) }
  private at(P: Path, s: number, off: number, o: XZ) { const u = (((s / STEP) % P.n) + P.n) % P.n, i = floor(u), j = (i + 1) % P.n, t = u - i, a = P.a[i]; o.x = lerp(P.x[i], P.x[j], t) - cos(a) * off; o.z = lerp(P.z[i], P.z[j], t) + sin(a) * off; return a + wrap(P.a[j] - a) * t }
  /** Metres of free road ahead when driving `off` metres right of the line. */
  private gap(m: Mover, far: number, off: number) {
    const q = Q0, R = far + 4; let best = far; m.why = null
    for (let k = 0; k < 2; k++) for (const o of k ? this.movers : this.things) {
      const mv = k ? (o as Mover) : null; if (mv === m) continue; const n = mv ? (mv.car ? 3 : 1) : 1; for (let i = 0; i < n; i++) {
        const f = n > 1 ? (i - 1) * (mv!.hl - mv!.hw) : 0, x = mv ? mv.r.x + sin(mv.r.heading) * f : (o as Thing).x, z = mv ? mv.r.z + cos(mv.r.heading) * f : (o as Thing).z, r = mv ? mv.hw : (o as Thing).r, dx = x - m.r.x, dz = z - m.r.z; if (dx * dx + dz * dz > (R + r) * (R + r)) continue
        for (let s = m.hl; s < best + m.hl; s += .8) { this.at(m.path, m.s + s, lerp(m.off, off, clamp((s - m.hl) / 5)), q); const w = r + m.hw + ((o as Thing).soft ? .4 : .2); if (abs(q.x - x) < w && abs(q.z - z) < w && hypot(q.x - x, q.z - z) < w) { best = max(0, s - m.hl); m.why = mv ? mv.self : (o as Thing); break } } } }
    return best
  }
  /** The junction: vehicles on the same street go together, somebody turning goes alone. */
  private may(m: Mover, way: string) { for (const o of this.movers) if (o !== m && o.box >= 0 && (o.path.box[o.box][2] !== way || way === 'turn')) return false; return true }
  update(dt: number, player: XZ) {
    if (this.movers.length < 6 && (this.short += dt) > 25) { this.short = 0; this.more(player) }
    for (const m of this.movers) {
      const L = m.path.n * STEP, P = m.path, far = 5 + m.v * m.v / 5 + m.v, free = this.gap(m, far, m.goal); let want = m.top * (m.rush > 0 ? 1.7 : 1); m.rush -= dt; m.quiet -= dt
      want = min(want, P.cap[floor(m.s / STEP) % P.n] * (m.rush > 0 ? 1.3 : 1)); if (free < far) want = min(want, sqrt(max(0, 2 * 3.2 * (free - 1.2))))
      for (let i = 0; i < P.box.length; i++) { const [a, b, way] = P.box[i], d = (((a - m.s - m.hl) % L) + L) % L; if (m.box === i) { if ((((m.s - m.hl - b) % L) + L) % L < 6) m.box = -1; continue } if (m.box < 0 && d < 2.5 + m.v * m.v / 6 + m.v * .3) { if (!(m.why?.own && free < d + 1) && this.may(m, way)) m.box = i; /* not while somebody else is still in front of us */ else want = min(want, sqrt(max(0, 2 * 3 * (d - .4)))) } }
      if (m.held) want = 0; const acc = clamp((want - m.v) / max(dt, .004), m.held ? -9 : -7.5, m.rush > 0 ? 4.5 : 2.3); m.v = max(0, m.v + acc * dt)
      if (m.v < .3 && !m.held && m.why) { m.wait += dt; if (m.wait > 2.4 && m.quiet < 0 && (m.why.me || m.why.soft || !m.why.own)) { m.quiet = 5; this.onHorn?.(m) } if (m.wait > 4 && !m.why.soft && !m.why.me) for (const g of [1.3, 2.3, 3.3, -1.1]) if (this.gap(m, 11, g) >= 11) { m.goal = g; m.wait = 0; break } } else if (m.v > 1) m.wait = 0
      if (m.goal && m.v > 1 && this.gap(m, 9, 0) >= 9) m.goal = 0; m.off += clamp(m.goal - m.off, -m.v * .3 * dt, m.v * .3 * dt); m.s = (m.s + m.v * dt) % L; this.show(m, dt, player)
    }
  }
  private show(m: Mover, dt: number, player?: XZ) {
    const r = m.r, was = r.heading, h = this.place.h, a = this.at(m.path, m.s, m.off, Q0) - (m.goal - m.off ? Math.sign(m.goal - m.off) * .22 : 0); r.x = Q0.x; r.z = Q0.z; r.speed = m.v; r.heading += dt ? wrap(a - r.heading) * (1 - Math.exp(-dt * 9)) : wrap(a - r.heading); const turn = dt ? wrap(r.heading - was) / dt : 0
    if (m.car) { const c = m.car; c.heading = r.heading; c.speed = m.v; if (m.v > .3) m.st += (clamp(Math.atan(turn * 2.6 / m.v), -.6, .6) - m.st) * min(1, dt * 8); c.st = m.st; c.pose(r.x, r.z, h, dt); return }
    r.lean += (clamp(-Math.atan(turn * m.v / 9.8), -.5, .5) - r.lean) * min(1, dt * 7); const s = sin(r.heading), c = cos(r.heading), f = h(r.x + s * SCOOTER.zf, r.z + c * SCOOTER.zf), b = h(r.x + s * SCOOTER.zr, r.z + c * SCOOTER.zr); r.g.position.set(r.x, lerp(b, f, .48), r.z); r.g.rotation.set(-atan2(f - b, SCOOTER.zf - SCOOTER.zr), r.heading, r.lean, 'YXZ'); for (const w of m.wheels) w.rotation.x += m.v * dt / SCOOTER.R
    if (m.rider && dt && player && hypot(r.x - player.x, r.z - player.z) < 34) { m.rider.update(dt); const q = m.pose!; q.set('ride'); q.move = m.v; q.tilt = r.lean; q.update(dt) }
  }
  near(x: number, z: number, r: number) { const o: Ride[] = []; for (const m of this.movers) if (reach(m.r, x, z) < r) o.push(m.r); return o }
  hold(r: Ride, on: boolean, rush = 0) { const m = this.movers.find(q => q.r === r); if (m) { m.held = on; m.rush = rush; m.wait = 0 } }
  detach(r: Ride) { const i = this.movers.findIndex(m => m.r === r); if (i < 0) return; const [m] = this.movers.splice(i, 1); if (m.car) this.cars.splice(this.cars.indexOf(m.car), 1); else { m.pose!.dispose(); m.rider!.g.removeFromParent() } r.driver = null }
}
const Q0: XZ = { x: 0, z: 0 }, NAMES = { angkot: 'Angkot Hijau', mpv: 'Mobil Keluarga', hatch: 'Hatchback Oranye' }
const grown = (seed: number): Look => ({ ...randomCast(seed, { only: c => !c.kid }), carry: 'none' })

/* ------------------------------------------------------------------ *
 *  3. PEOPLE: walkers on the pavements, sitters, talkers. Any module  *
 *     may borrow one through take() and give them back later.         *
 * ------------------------------------------------------------------ */
type Man = Actor & { role: 'walk' | 'sit' | 'talk' | 'guest'; from: number; to: number; side: number; pace: number; rest: number; stuck: number; lx: number; lz: number; dodge: number; dir: number; /** seconds until they are on their feet again */ down: number; hard: boolean; seat: number; mate: Man | null; /** hours of getting up and going home */ up: number; bed: number; /** at home: where they come back to */ home: Spot | null }
const NODES: P2[] = [[-44, -7.4], [-27.6, -6.6], [-21, -6], [-7, -6], [3, -6], [9, -6.6], [19.2, -6.6], [30, -6.8], [40, -7.2], [9, -19.6], [9, -27], [19, -19], [19, -27], [-24.6, -10], [-24.6, -19.6], [-10, -19.8], [-44, 7.4], [-33, 6.8], [-24, 7.6], [-7, 7], [4, 6.6], [9, 6.8], [19.2, 6.8], [30, 6.2], [40, 7.2], [-28, 14], [-17, 19.5], [-16, 26.4], [-6, 20.6], [0, 15.5], [-30, 26.6], [-2, 26.6], [9, 14], [9, 24], [19, 14], [19, 24.4], [22, 28], [22, 14.4], [40, 14], [6, 35], [-31, 20]]
const EDGES: P2[] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [6, 7], [7, 8], [5, 9], [9, 10], [6, 11], [11, 12], [1, 13], [13, 14], [14, 15], [15, 9], [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [22, 23], [23, 24], [17, 25], [18, 25], [25, 26], [26, 27], [26, 28], [28, 29], [29, 20], [29, 19], [27, 30], [27, 31], [25, 40], [40, 26], [21, 32], [32, 33], [22, 34], [34, 35], [35, 36], [36, 37], [37, 38], [33, 39], [3, 19], [5, 6], [21, 22], [5, 21], [6, 22]], LINKS = NODES.map((_, i) => EDGES.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])))
/** Pairs of points where people cross the road. */
const ACROSS = new Set(['3|19', '5|6', '21|22', '5|21', '6|22']), crossing = (a: number, b: number) => ACROSS.has(min(a, b) + '|' + max(a, b))

export class Folk implements People {
  all: Man[] = []; onHit: ((a: Actor, v: number) => void) | null = null
  constructor(private scene: THREE.Object3D, private ground: Ground, private traffic: Loop, private rng: Rng, walkers: number, sitters: number) {
    const r = rng; let seed = 60; const next = () => randomCast((seed += 17)), busy = new Set<number>()
    for (let i = 0; i < walkers; i++) { const n = (i * 7 + 3) % NODES.length, e = r.pick(LINKS[n]), t = r.next(), m = this.make(next(), { x: lerp(NODES[n][0], NODES[e][0], t), z: lerp(NODES[n][1], NODES[e][1], t), a: 0 }, 'walk'); if (crossing(n, e)) { m.x = NODES[n][0]; m.z = NODES[n][1] } m.from = n; m.to = e; m.p.heading = atan2(NODES[e][0] - m.x, NODES[e][1] - m.z) }
    for (let i = 0; i < sitters; i++) { const k = (i * 5) % ground.seats.length; if (busy.has(k)) continue; busy.add(k); const s = ground.seats[k], look = grown((seed += 17)), m = this.make(look, s, 'sit'); m.seat = s.y; m.p.sit = 1 }
    for (const [x, z, a] of [[-14.6, 8.6, .6], [29, -7.6, 2]]) { const p = [0, 1].map(i => this.make(next(), { x: x + sin(a) * (i ? .5 : -.5), z: z + cos(a) * (i ? .5 : -.5), a: a + (i ? PI : 0) }, 'talk')); p[0].mate = p[1]; p[1].mate = p[0]; p[1].up = p[0].up; p[1].bed = p[0].bed }
  }
  private make(look: Look, at: Spot, role: Man['role']): Man { const p = new Cast(look), r = this.rng; p.heading = at.a; p.g.position.set(at.x, this.ground.h(at.x, at.z), at.z); this.scene.add(p.g); const m: Man = { p, x: at.x, z: at.z, v: 0, by: null, brave: clamp(new Rng(look.seed * 7 + 3).range(-.05, 1)), role, from: 0, to: 0, side: r.range(-.5, .5), pace: r.range(1, 1.45) * (look.age > .75 ? .75 : 1), rest: 0, stuck: 0, lx: at.x, lz: at.z, dodge: 0, dir: 1, down: 0, hard: false, seat: 0, mate: null, up: look.kid ? 6.2 : r.range(4.6, 6.5), bed: look.kid ? r.range(17.5, 19) : look.age > .75 ? r.range(19.5, 21) : r.chance(.14) ? 29 : r.range(20.5, 23.8), home: null }; this.all.push(m); return m }
  /** True when nobody would see somebody turn up or vanish there. Set by the page. */
  hid: (x: number, z: number) => boolean = () => false; private hour = -1; private roll = 0
  /** walls and whatever is parked. Set by the page. */ block: ((p: XZ, r: number) => boolean) | null = null
  private collide(m: Man) { this.block?.(m, .25); this.ground.collide(m, .25) }
  /** At night most people are at home. They go and come back where the player is not looking; a clock that was moved does it at once. */
  private night(dt: number, hour: number) {
    const jump = this.hour >= 0 && abs(wrap((hour - this.hour) * TAU / 24)) > .06, first = this.hour < 0; this.hour = hour; if (!jump && !first && (this.roll -= dt) > 0) return; this.roll = .7
    for (const m of this.all) { if (m.by || m.role === 'guest' || m.down > 0) continue; const out = (hour < m.up ? hour + 24 : hour) < m.bed, now = jump || first
      if (!out && !m.home && (now || this.hid(m.x, m.z))) { m.home = { x: m.x, z: m.z, a: m.p.heading }; m.x = 9500 + this.all.indexOf(m) * 3; m.z = 9500; m.v = 0; m.p.g.visible = false; m.p.g.position.set(m.x, 0, m.z) }
      else if (out && m.home && (now || this.hid(m.home.x, m.home.z))) { m.x = m.home.x; m.z = m.home.z; m.p.heading = m.home.a; m.home = null; m.p.g.visible = true; m.p.reset(); m.p.g.position.set(m.x, this.ground.h(m.x, m.z), m.z) } }
  }
  near(x: number, z: number, r: number) { return this.all.filter(a => abs(a.x - x) < r && abs(a.z - z) < r && hypot(a.x - x, a.z - z) < r) }
  take(a: Actor, by: string) { if (a.by && a.by !== by) return false; a.by = by; return true }
  give(a: Actor) { a.by = null; const m = a as Man; if (m.role === 'guest') m.role = 'walk'; if (m.role === 'walk') { let b = 0, d = 1e9; NODES.forEach(([x, z], i) => { const q = hypot(x - a.x, z - a.z); if (q < d) { d = q; b = i } }); m.from = m.to = b; m.rest = 0 } }
  add(look: Look, at: Spot) { return this.make(look, at, 'guest') }
  remove(a: Actor) { const i = this.all.indexOf(a as Man); if (i >= 0) this.all.splice(i, 1); a.p.g.removeFromParent() }

  /** Everybody who is nobody's business but their own. */
  update(dt: number, P: Now['player'], hour: number) {
    this.night(dt, hour); const ride = P.ride, fast = ride && abs(ride.speed) > 2.2; for (const m of this.all) {
      if (m.by || m.home) continue; if (m.down > 0) { m.v = 0; continue }
      if (fast && !m.p.sit) { const s = sin(ride.heading) * Math.sign(ride.speed), c = cos(ride.heading) * Math.sign(ride.speed), dx = m.x - ride.x, dz = m.z - ride.z, f = dx * s + dz * c, l = dx * c - dz * s; if (f > -.5 && f < abs(ride.speed) * .95 + 1.6 && abs(l) < half(ride)[0] + .75 && m.dodge <= 0) { m.dodge = .55; m.dir = l > 0 ? 1 : -1 } }
      if (m.dodge > 0) { m.dodge -= dt; const h = ride ? ride.heading : 0, x = cos(h) * m.dir, z = -sin(h) * m.dir; m.v = 3.3; m.x += x * m.v * dt; m.z += z * m.v * dt; m.p.heading += wrap(atan2(x, z) - m.p.heading) * min(1, dt * 9); this.collide(m); continue }
      if (m.role === 'walk') this.walk(m, dt, P); else { m.v = 0; if (m.role === 'talk' && m.mate) m.p.lookYaw = m.mate.by || m.mate.home || m.mate.down > 0 ? null : atan2(m.mate.x - m.x, m.mate.z - m.z) } }
  }
  private walk(m: Man, dt: number, P: XZ) {
    if (m.rest > 0) { m.rest -= dt; m.v = max(0, m.v - 4 * dt); return } const [ax, az] = NODES[m.from], [bx, bz] = NODES[m.to], L = hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L, X = bx + nx * m.side, Z = bz + nz * m.side, dx = X - m.x, dz = Z - m.z, d = hypot(dx, dz)
    if (d < .55 || m.from === m.to) { const o = LINKS[m.to].filter(i => i !== m.from), n = o.length ? this.rng.pick(o) : m.from; if (crossing(m.to, n) && this.risky(m, n)) { m.rest = .5; m.p.lookYaw = null; return } m.from = m.to; m.to = n; m.p.lookYaw = null; if (!crossing(m.from, m.to) && this.rng.chance(.16)) { m.rest = this.rng.range(1.5, 5); m.p.lookYaw = m.p.heading + this.rng.range(-1.2, 1.2) } return }
    const gx = dx / d, gz = dz / d; let push = 0, slow = 1; const pass = (o: XZ) => { const ex = o.x - m.x, ez = o.z - m.z, e = hypot(ex, ez); if (e > 1.3 || e < .01 || ex * gx + ez * gz < e * .2) return; push += (ex * gz - ez * gx > 0 ? -1 : 1) * (1.3 - e) * 1.1; if (e < .6) slow = .5 } // whoever is on the left is passed on the right
    for (const o of this.all) if (o !== m) pass(o); pass(P); m.p.heading += clamp(wrap(atan2(gx + gz * push, gz - gx * push) - m.p.heading), -4 * dt, 4 * dt); m.v += clamp(m.pace * slow - m.v, -4 * dt, 2.5 * dt); m.x += sin(m.p.heading) * m.v * dt; m.z += cos(m.p.heading) * m.v * dt; const x0 = m.x, z0 = m.z; this.collide(m); if (hypot(m.x - x0, m.z - z0) > m.v * dt * .6) m.v = min(m.v, .5) // pushing against something: no walking on the spot
    if ((m.stuck += dt) > 2) { if (hypot(m.x - m.lx, m.z - m.lz) < .6) { m.side = this.rng.range(-.6, .6); m.to = this.rng.pick(LINKS[m.from]); if (crossing(m.from, m.to)) m.to = m.from } m.stuck = 0; m.lx = m.x; m.lz = m.z }
  }
  /** Is something coming while we want to cross to point n? */
  private risky(m: Man, n: number) { const x = (m.x + NODES[n][0]) / 2, z = (m.z + NODES[n][1]) / 2; for (const o of this.traffic.movers) { const r = o.r, f = (x - r.x) * sin(r.heading) + (z - r.z) * cos(r.heading); if (o.v > .5 && f > -2 && f < 4 + o.v * 3.4 && hypot(x - r.x, z - r.z) < 26) return true } return false }
  /** Somebody was run into: they stagger or sit down on the road for a moment, and get up again. */
  bump(a: Actor, v: number) { const m = a as Man; if (m.down > 0 || a.p.sit || (a.by && a.by !== 'heat')) return; m.hard = v > 5; m.down = m.hard ? poseTime('fall') + .5 + poseTime('getUp') : poseTime('stumble') }
  /** Puts everybody in the scene where they stand. Life and the takeover draw their own people. */
  draw(dt: number) {
    for (const m of this.all) { if (m.by === 'life' || m.by === 'jack' || m.home) continue; const p = m.p, g = p.g, y = this.ground.h(m.x, m.z); if (p.sit) { g.position.set(m.x, y + seatLift(p.look.height, m.seat), m.z); g.rotation.y = p.heading; p.update(dt); continue }
      g.position.set(m.x, abs(g.position.y - y) > .6 ? y : lerp(g.position.y, y, 1 - Math.exp(-dt * 14)), m.z); g.rotation.y = p.heading; p.speed = m.v; p.update(dt, m.role === 'talk' && !m.by && !!m.mate && !m.mate.by && !m.mate.home && m.down <= 0)
      strike(p, m.down <= 0 || (m.down -= dt) <= 0 ? '' : !m.hard ? 'stumble' : m.down > poseTime('getUp') ? 'fall' : 'getUp', dt) }
  }
}

/* ------------------------------------------------------------------ *
 *  4. THE PAGE                                                        *
 * ------------------------------------------------------------------ */
const START: Spot = { x: -7, z: 9.4, a: PI }, POST: Spot = { x: -32.4, z: 7.4, a: PI }, MINE: Spot = { x: -9.4, z: 7.6, a: PI * .9 }
const PARK: Spot[] = [[-20.4, -4.2, 3.0], [-19.2, -4.25, 3.1], [-18, -4.15, 3.2], [-3.7, -4.2, 3.05], [-2.6, -4.25, 3.14], [-1.5, -4.2, 3.2], [-.4, -4.15, 3.0], [3.4, -4.2, 3.1], [4.6, -4.2, 3.2], [-25.6, 8.6, PI], [-24.5, 8.7, PI], [-17.4, -18.75, PI / 2], [22.2, 26, .1]].map(([x, z, a]) => ({ x, z, a }))
const CARS: [string, string, number, number, number, string][] = [['mpv', '#e9ebea', -28.4, 4.1, -PI / 2, 'Mobil Keluarga Putih'], ['hatch', '#1f3f73', 25.2, -4.1, PI / 2, 'Hatchback Biru'], ['sedan', '#8e1f1f', 33.2, -4.1, PI / 2, 'Sedan Merah'], ['juragan', '#5d6a55', 38.4, -13.4, 0, 'Pikap Sayur'], ['mpv', '#2b2e33', 41.8, -13.2, PI, 'Mobil Keluarga Hitam'], ['hatch', '#d8b13a', 33, 4.1, -PI / 2, 'Hatchback Kunyit']]
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!

async function boot() {
  const t0 = performance.now(), renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('#app').append(renderer.domElement); const breath = () => new Promise(r => setTimeout(r, 8))
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(57, 1, .12, 24000), G = new Ground(scene); await breath()
  const M = G.mats as Record<string, THREE.Material>, some = (...n: string[]) => new Set(n.map(k => M[k])), space = new Space(scene, new Set([G.hills]), some('wire', 'leaf', 'water', 'lamp'), some('pane', 'glass'), level); Person.ground = (x, z, near) => { const h = level(x, z), g = space.floor(x, z, near + .4); return g > h - .6 ? g : h }; Person.eye = cam.position; await breath()
  const sky = new Atmosphere(renderer, scene, G as unknown as World), snd = new Sound(), bus = new Bus(), models = Object.fromEntries(Object.keys(SPECS).map(k => [k, carModel(k)])); sky.time = 16.4; await breath()

  const posts = [...G.solids], rides = new Rides(scene, G, bus, G.solids), qte = new Qte(() => snd.muted ? null : snd.c); rides.parkScooters(PARK, 11); const parked = CARS.map(([k, col, x, z, a, name]) => { const c = new Car(models[k], col); c.heading = a; c.pose(x, z, G.h, 0); scene.add(c.g); rides.addCar(c, { name }); return c })
  const own = (() => { const g = new THREE.Group(), b = new THREE.Mesh(scooterGeo('#e0a92a', false, false), vmat.bike), w = scooterWheel(); g.add(b); for (const z of [SCOOTER.zf, SCOOTER.zr]) { const h = new THREE.Group(); h.position.set(0, SCOOTER.R, z); h.add(new THREE.Mesh(w, vmat.trim)); g.add(h) } scene.add(g); const r: Ride = { id: 4999, kind: 'scooter', name: 'motor sendiri', g, x: MINE.x, z: MINE.z, heading: MINE.a, speed: 0, lean: 0, owner: 'player', hard: 0, on: false, driver: null }; return rides.adopt(r) })()
  const homes = new Map(rides.all.map(r => [r, { x: r.x, z: r.z, a: r.heading } as Spot]))
  const loop = new Loop(scene, G, models), folk = new Folk(scene, G, loop, new Rng(40), 11, 5); warmCabins(models); const foot: Place = { h: G.h, road: G.road, collide: (p, r) => { const a = rides.block(p, r); return G.collide(p, r) || a } }, cabins = new Cabins(4), life = new Life(scene, foot, folk, G.shops, bus, new Rng(5), 18); await breath()

  const me = new Cast(castLook(PLAYER)); scene.add(me.g)
  const hero = new Player(me, space, level, G.collide), rig = new Rig(cam, space, level, posts), pos: XZ = { x: START.x, z: START.z }; hero.put(START.x, START.z, START.a); rig.yaw = START.a + PI
  me.onStep = (_, hard) => snd.step(hard, G.road(pos.x, pos.z).d > 0 && cover(pos.x, pos.z)[0] === 'grass' ? 'soft' : 'hard'); hero.onLand = k => { rig.bump(k); snd.thud(k) }
  const eo = v3(), ed = v3(), eye = (ax: number, az: number, bx: number, bz: number) => { const y = G.h(ax, az) + 1.5; ed.set(bx - ax, G.h(bx, bz) + 1.3 - y, bz - az); const L = ed.length(); return L < .5 || space.ray(eo.set(ax, y, az), ed.divideScalar(L), L) > L - .4 }
  const block = (p: XZ, r: number) => { let hit = false; for (const m of loop.movers) if (m.v < 3 && abs(m.r.x - p.x) < 3.5 && abs(m.r.z - p.z) < 3.5 && shove(p, r, m.r)) hit = true; return hit }
  folk.block = (p, r) => { const a = rides.block(p, r); return block(p, r) || a }; const heat = new Heat(foot, folk, bus, new Rng(909), { drivers: loop, block, clear: eye, doors: (x, z, r) => G.doors.filter(d => hypot(d.x - x, d.z - z) < r), light: (x, z) => { let d = 1e9; for (const l of G.lamps) d = min(d, hypot(l.x - x, l.z - z)); return clamp(1.15 - d / 9) } }), hud = new Hud(bus, cam); hud.money = 150000; Heat.warm()

  let driving: Ride | null = null, seated = 9, busy: Ride | null = null, spill = 0; const keys = new Set<string>(), others: Bump[] = [], hands = new Steps(hero), now: Now = { hour: sky.time, rain: 0, player: { x: pos.x, z: pos.z, heading: START.a, speed: 0, ride: null, person: me } }
  /** Vehicles that came out of the traffic are cleared away again once a few of them stand about. */
  const tidy = () => { const L = rides.all.filter(r => !homes.has(r) && r !== driving && r.id >= 5000); if (L.length < 5) return; const r = L.find(q => hypot(q.x - pos.x, q.z - pos.z) > 25); if (!r) return; if (r.car) { cabinOf(r.car)?.close(); const i = parked.indexOf(r.car); if (i >= 0) parked.splice(i, 1) } rides.forget(r) }
  const aboard = (r: Ride) => { driving = r; if (r.car && !parked.includes(r.car)) parked.push(r.car); tidy(); seated = 0; busy = null; hero.hidden = !!r.car }, take = new Takeover({ scene, place: G, people: folk, drivers: loop, rides, cabins, bus, hero, door: () => snd.door(), got: aboard, hid: (x, z) => folk.hid(x, z) })
  const way = v3(); folk.hid = (x, z) => { const dx = x - cam.position.x, dz = z - cam.position.z, L = hypot(dx, dz); cam.getWorldDirection(way); return L > 9 && (dx * way.x + dz * way.z) / L < .4 }
  life.pose = strike; life.onStand = s => hero.put(s.x, s.z, s.a); life.onSay = (who, text) => bus.emit({ t: 'shout', who, text }); life.pay = p => hud.money >= p && ((hud.money -= p), true); loop.onHorn = m => { if (hypot(m.r.x - pos.x, m.r.z - pos.z) < 30) snd.horn() }
  rides.onSpill = (at, k) => { driving = null; hero.hidden = false; hero.put(at.x, at.z, at.a); spill = poseTime('fall') + .35 + poseTime('getUp'); rig.bump(1); snd.thud(k) }
  bus.on(e => {
    if (e.t === 'crime' && e.what === 'hit' && e.victim) folk.bump(e.victim, abs(driving?.speed ?? 0) + 2)
    if (e.t === 'crime' && e.what === 'alarm' && !e.ride?.driver) for (let i = 0; i < 3; i++) setTimeout(() => snd.horn(), i * 420)
    if (e.t === 'caught') { const b = heat.bill; hud.caught(b, 'Pos Polisi', () => { heat.reset(); hud.money = max(0, hud.money - b.fine); sky.time += b.hours; const r = driving ?? b.ride; if (driving) off(true); if (r) { const h = homes.get(r) ?? { x: 41.5, z: -10, a: PI }; if (rides.all.includes(r)) rides.put(r, h) } hero.put(POST.x, POST.z, POST.a); pos.x = POST.x; pos.z = POST.z; rig.yaw = POST.a + PI; rig.snap() }) }
  })

  /* ---- what E does here, in one place, so the line on the screen never lies ---- */
  type Offer = { k: '' | 'life' | 'jack' | 'ride' | 'off'; r: Ride | null }; const offer: Offer = { k: '', r: null }
  const look = () => {
    offer.k = ''; offer.r = null; if (take.active || qte.active || hands.on || hero.busy || hud.busy || heat.held || spill > 0) return offer; if (driving) { offer.k = 'off'; offer.r = driving; return offer } if (life.busy) { offer.k = 'life'; return offer }
    const a = me.heading, n = life.near(), h = !!n || life.hint().length > 0; let best = h ? (n ? worth(pos, a, n.s.keeper, .5) : .9) : 9; if (h) offer.k = 'life'
    const p = rides.nearest(pos.x, pos.z, 1.5, a); if (p) { const w = worth(pos, a, p, reach(p, pos.x, pos.z)); if (w < best) { best = w; offer.k = 'ride'; offer.r = p } }
    for (const j of loop.near(pos.x, pos.z, 2.1)) if (j.speed < 2.6) { const w = worth(pos, a, j, reach(j, pos.x, pos.z)); if (w < best) { best = w; offer.k = 'jack'; offer.r = j } } return offer
  }
  const hint = () => { const o = look(), r = o.r; if (o.k === 'off') hud.hint('', `${Math.round(abs(r!.speed) * 3.6)} km/jam`, 'E', 'turun', 'F', 'klakson'); else if (o.k === 'jack') hud.hint('E', `rebut ${r!.name}`); else if (o.k === 'ride') hud.hint('E', rides.locked(r!) ? `"pinjam" ${r!.name}` : `naik ${r!.name}`); else if (o.k === 'life') hud.hint(...life.hint()); else if (take.step === 'walk' || hands.on) hud.hint('Esc', 'batal'); else hud.hint() }
  const off = (force = false) => { const r = driving; if (!r) return; const s = rides.dismount(r, force); if (!s) { hud.note('Berhenti dulu, baru turun.'); return } driving = null; if (r.car) { cabins.alight(); if (!force) hero.leave({ x: r.x, z: r.z, heading: r.heading, w: r.car.m.spec.W, seatZ: .1, free: p => !G.collide({ x: p.x, z: p.z }, .3) }); snd.door() } hero.hidden = false; if (!r.car || force) hero.put(s.x, s.z, s.a) }
  /** Up to a parked vehicle, the mini game if it is not ours, and on. */
  const borrow = (r: Ride, other: 0 | 1 | -1 = 0) => {
    busy = r; const s = sin(r.heading), c = cos(r.heading), side: 1 | -1 = other || (r.car ? -1 : (pos.x - r.x) * c - (pos.z - r.z) * s > 0 ? 1 : -1), go = () => { if (r.car) hero.board({ x: r.x, z: r.z, heading: r.heading, w: r.car.m.spec.W, seatZ: .1 }, () => { rides.mount(r, me); cabins.board(r.car!, me); snd.door(); aboard(r) }); else { rides.mount(r, me); aboard(r) } }
    hands.go(around(r, pos, side, r.car ? .42 : .3, r.car ? .1 : 0), r.heading - side * PI / 2, ok => { if (!ok) { busy = null; if (hands.blocked) { if (!other && !r.car) borrow(r, side > 0 ? -1 : 1); else hud.note(BLOCKED) } return } if (!rides.locked(r)) return go(); heat.fiddle = r; void rides.unlock(r, qte).then(won => { heat.fiddle = null; if (won && !heat.held && !driving) go(); else busy = null }) })
  }
  const use = () => { if (take.active) { take.press(); return } const o = look(); snd.start(); if (o.k === 'off') off(); else if (o.k === 'jack') take.start(o.r!); else if (o.k === 'ride') borrow(o.r!); else if (o.k === 'life') { const t = life.use(); if (t) hud.note(t) } }
  const stop = () => { take.cancel(); hands.stop(); if (life.busy) life.quit() }

  const shots: Record<string, () => void> = { Digit1: () => (sky.time = 6.6), Digit2: () => (sky.time = 11.5), Digit3: () => (sky.time = 16.4), Digit4: () => (sky.time = 20), KeyR: () => (sky.rainTarget = sky.rainTarget ? 0 : 1), KeyM: () => (snd.muted = !snd.muted), KeyH: () => document.body.classList.toggle('clean'), KeyQ: () => life.browse(), Escape: stop }
  const play = () => { document.body.classList.add('play'); snd.start() }, WALK = /^(Key[WASD]|Arrow)/
  addEventListener('keydown', e => { if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat || !ready) return; if (!document.body.classList.contains('play')) { if (e.code === 'Enter' || e.code === 'Space' || WALK.test(e.code)) play(); else return } keys.add(e.code); if (hud.busy) return; shots[e.code]?.(); if (WALK.test(e.code)) { if (hands.on) hands.stop(); if (!driving) take.cancel() } if (e.code === 'KeyE') use(); if (e.code === 'KeyF' && driving) snd.horn(); if (e.code === 'Space' && !driving && !take.active && !qte.active && !life.busy && spill <= 0) hero.jump() })
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); document.querySelectorAll<HTMLElement>('[data-k]').forEach(b => b.addEventListener('click', () => { shots[b.dataset.k!]?.(); b.blur() }))
  const el = renderer.domElement; let drag = false, ready = false; el.addEventListener('pointerdown', () => { snd.start(); drag = true; try { void (el.requestPointerLock() as unknown as Promise<void>)?.catch?.(() => { }) } catch { /* drag still works */ } }); addEventListener('pointerup', () => (drag = false)); addEventListener('pointermove', e => { if (drag || document.pointerLockElement === el) rig.turn(e.movementX * .0029, e.movementY * .0023) }); addEventListener('wheel', e => rig.zoom(e.deltaY * .004), { passive: true })

  // the same picture chain as the town
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .5, 1.05), VS = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
  comp.addPass(new RenderPass(scene, cam)); comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 u;void main(){vec4 c=texture2D(tDiffuse,u);gl_FragColor=vec4(min(c.rgb,vec3(5.)),c.a);}' })); comp.addPass(bloom); comp.addPass(new OutputPass()); const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 u;void main(){vec3 c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.12);c=mix(c,c*c*(3.-2.*c),.06);c=pow(c,vec3(.93));c*=1.-.24*pow(length(u-.5)*1.25,2.6);gl_FragColor=vec4(c,1.);}' }); comp.addPass(grade)
  const fit = () => { const w = innerWidth, q = innerHeight, p = renderer.getPixelRatio(); renderer.setSize(w, q); comp.setPixelRatio(p); comp.setSize(w, q); bloom.setSize(w * p / 2, q * p / 2); cam.aspect = w / q; cam.updateProjectionMatrix() }; addEventListener('resize', fit); fit()
  // a soft dark patch under every shoe close by
  const patch = document.createElement('canvas'); patch.width = patch.height = 64; { const c = patch.getContext('2d')!, g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.45, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) }
  const under = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(patch), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 120), tmp = new THREE.Matrix4(); under.frustumCulled = false; under.renderOrder = 1; scene.add(under); let feet = 0
  const shoe = (p: Person) => { const e = p.g.position; if (!p.g.visible || p.sit > .5 || feet > 118 || hypot(e.x - cam.position.x, e.z - cam.position.z) > 26) return; for (const b of [13, 16]) { p.bones[b].updateWorldMatrix(true, false); const m = p.bones[b].matrixWorld.elements, a = p.g.rotation.y, x = m[12] + sin(a) * .06, z = m[14] + cos(a) * .06, y = Person.ground!(x, z, m[13]), up = clamp((m[13] - y - .1) / .5), k = (1 - up) * p.look.height; if (k < .05) continue; const w = .3 * k, l = .46 * k; tmp.set(cos(a) * w, 0, sin(a) * l, x, 0, 1, 0, y + .012, -sin(a) * w, 0, cos(a) * l, z, 0, 0, 0, 1); under.setMatrixAt(feet++, tmp) } }

  const head = v3(), area: Area = { square: .7, food: .6, kampung: .35, orchard: .15, field: 0, traffic: .4 }; let fixed: { p: number[]; t: number[] } | null = null, T = 0, fps = 60, uiT = 0, fov = 57, sat = false, open: number | null = null; const look3 = v3()
  /** Everything close that moves and that nobody walks through. */
  const bodies = () => {
    others.length = 0; if (hero.state !== 'door' && !driving) rides.bodies(pos.x, pos.z, 5, others); for (const m of loop.movers) if (abs(m.r.x - pos.x) < 8 && abs(m.r.z - pos.z) < 8) for (let i = -1; i < 2; i++) others.push({ x: m.r.x + sin(m.r.heading) * i * (m.hl - m.hw), z: m.r.z + cos(m.r.heading) * i * (m.hl - m.hw), r: m.hw })
    for (const a of folk.all) if (abs(a.x - pos.x) < 6 && abs(a.z - pos.z) < 6) others.push({ x: a.x, z: a.z, r: a.by === 'jack' ? .05 : a.down > 0 ? (driving ? .3 : .05) : .22, soft: true, who: a })
  }
  function tick(dt: number) {
    T += dt; wind.value = T; const free = !heat.held && !hud.busy, f = free ? +(keys.has('KeyW') || keys.has('ArrowUp')) - +(keys.has('KeyS') || keys.has('ArrowDown')) : 0, s = free ? +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')) : 0, run = keys.has('ShiftLeft') || keys.has('ShiftRight'), D = heat.drag; bodies(); seated += dt
    if (spill > 0) { spill -= dt; me.speed = 0; hero.update(dt, IDLE, rig.yaw, []); strike(me, spill <= 0 ? '' : spill > poseTime('getUp') ? 'fall' : 'getUp', dt); take.update(dt) }
    else if (take.update(dt)) { /* it moves the player */ } else if (driving) { const r = driving; rides.drive(r, { f: f * (1 - D), s, brake: !free || keys.has('Space') }, dt, others); const x = rides.fx; if (x.hit > .05 || x.bump > .25) snd.thud(max(x.hit, x.bump * .5)) }
    else if (hands.on) hands.update(dt); else if (life.busy) { hero.x = life.seat.x; hero.z = life.seat.z; if (!sat) { sat = true; open = G.shops.find(q => q.front && hypot(q.front.x - hero.x, q.front.z - hero.z) < 4.4)?.front?.a ?? null } if (open !== null) { const e = wrap(open + .45 - rig.yaw); rig.turn(-e * min(1, dt * 5), 0); if (abs(e) < .05) open = null } } // inside a shop there is only room for the camera on the street side
    else { sat = false; const still = qte.active; me.lookYaw = hero.busy || still ? null : rig.yaw + PI; me.lookPitch = rig.pitch - .15; hero.update(dt, still ? IDLE : { f, s, run: run && D < .2, jog: run && D < .45 }, rig.yaw, others); strike(me, still ? 'crouchWork' : '', dt) }
    pos.x = driving ? (driving as Ride).x : hero.x; pos.z = driving ? (driving as Ride).z : hero.z; const P = now.player; P.x = pos.x; P.z = pos.z; P.ride = driving; P.heading = driving ? (driving as Ride).heading : me.heading; P.speed = driving ? (driving as Ride).speed : hero.speed; now.hour = ((sky.time % 24) + 24) % 24; now.rain = sky.rain
    loop.clear(); for (const o of rides.obstacles()) loop.see(o.x, o.z, o.r); for (const a of folk.all) if (a.z < 100 && G.road(a.x, a.z).d < 1) loop.see(a.x, a.z, .25, true); loop.see(pos.x, pos.z, driving ? 1 : .35, !driving, true); loop.update(dt, pos)
    heat.update(dt, now); folk.update(dt, P, now.hour); life.update(dt, now); folk.draw(dt); heat.gesture(dt); qte.update(dt, busy ? hypot(busy.x - pos.x, busy.z - pos.z) - 1 : 0); cabins.update(dt, loop.cars, parked, pos, { night: sky.night, rain: sky.rain, player: driving ? null : pos }); rides.update(dt, { rain: sky.rain, player: pos }); sky.time += dt / 90
    feet = 0; shoe(me); for (const a of folk.all) if (a.z < 100) shoe(a.p); under.count = feet; under.instanceMatrix.needsUpdate = true
    const V = rides.view, r = driving as Ride | null, sp = r ? abs(r.speed) : hero.speed, y = r ? r.g.position.y : life.busy ? G.h(pos.x, pos.z) - .3 : hero.y; head.set(pos.x, y + (r ? V.height : 1.5 - (spill > 0 ? .75 : hero.state === 'stagger' || qte.active ? .35 : 0)), pos.z); if (r) { head.x += sin(r.heading) * V.ahead; head.z += cos(r.heading) * V.ahead }
    if (fixed) { cam.position.fromArray(fixed.p); cam.lookAt(look3.fromArray(fixed.t)); rig.snap() } else if (r) { rig.follow(dt, head, rig.dist - 4.1 + V.dist + V.ahead, { behind: (sp > 2 || seated < 1.6) && !drag ? r.heading + (r.speed > -1 ? 0 : PI) : null, speed: seated < 1.6 ? max(sp, 5) : sp, pull: seated < 1.6 ? 2.8 : 1.9, side: 0, round: true }); cam.rotateZ(V.roll) } else rig.follow(dt, head, rig.dist, { behind: f || s ? me.heading : null, speed: hero.speed, pull: f < 0 && !s ? 0 : .75, side: .3 })
    fov = lerp(fov, 57 + (r ? V.fov : smooth(3.8, 6.5, sp) * 5), 1 - Math.exp(-dt * 3)); if (abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix() } cam.updateMatrixWorld(); hud.update(dt, heat)
    sky.update(dt, cam.position, fixed ? look3 : head); snd.update(dt, { night: sky.night, rain: sky.rain, speed: sp, car: !!r, throttle: r ? rides.fx.throttle : 0, area }); if ((uiT -= dt) < 0) { uiT = .1; hint(); const h = now.hour; $('#clock').textContent = `${String(floor(h)).padStart(2, '0')}.${String(floor((h % 1) * 60)).padStart(2, '0')}`; $('#fps').textContent = `${Math.round(fps)} fps` }
  }
  let prev = performance.now(), odd = false, resT = 0, held = 9, holdT = 0; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false
  const paint = () => { renderer.shadowMap.needsUpdate = (odd = !odd) || !!fixed; bloom.strength = lerp(.12, .3, max(sky.night, sky.rain * .5)); renderer.info.reset(); comp.render() }
  const frame = (t: number) => { requestAnimationFrame(frame); const raw = (t - prev) / 1000; prev = t; if (raw > 0) fps = lerp(fps, 1 / raw, .05); if ((resT += raw) > 2.5) { resT = 0; const p = renderer.getPixelRatio(), top = min(devicePixelRatio, 1.5, T < holdT ? held : 9), n = fps < 45 ? max(.7, p - .15) : fps > 56 ? min(top, p + .1) : p; if (n < p) { held = n; holdT = T + 40 } if (abs(n - p) > .01) { renderer.setPixelRatio(n); fit(); if (paused) paint() /* a new size empties the canvas */ } } if (!paused) { if (raw > 0) tick(min(raw, .05)); paint() } }
  let paused = false; tick(1 / 60); paint(); ready = true

  /* ---- for testing: every situation can be started from the console ---- */
  const wait = async (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) { tick(1 / 60); await null } paint() }, tp = (x: number, z: number, a = me.heading) => { if (driving) off(true); stop(); qte.cancel(); spill = 0; strike(me, '', 0); hero.put(x, z, a); pos.x = x; pos.z = z; rig.yaw = a + PI; rig.snap() }
  const beside = (r: Ride, side: 1 | -1 = r.car ? -1 : 1, gap = .6) => { const s = sin(r.heading), c = cos(r.heading), l = side * (half(r)[0] + gap); tp(r.x + c * l, r.z - s * l, r.heading - side * PI / 2) }
  Object.assign(window, { __a: {
    step: wait, view: (p: number[] | null, t?: number[]) => { fixed = p ? { p, t: t! } : null }, tp, keys, pause: (on = true) => { paused = on }, G, scene, cam, renderer, sky, space, me, hero, rig, rides, loop, folk, life, heat, hud, qte, cabins, take, bus, own, pos, get time() { return sky.time }, set time(h: number) { sky.time = h }, hands, use, off, offer: () => ({ ...look() }), loaded: 0,
    state: () => ({ t: T, fps: Math.round(fps), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ratio: renderer.getPixelRatio(), pos: { ...pos }, hero: hero.state, ride: driving && { name: driving.name, speed: driving.speed, on: driving.on }, take: take.step, grip: take.grip, qte: qte.active, heat: heat.level, cool: heat.cool, held: heat.held, money: hud.money, life: life.busy, people: folk.all.length, near: folk.near(pos.x, pos.z, 40).length, movers: loop.movers.length, hint: document.querySelector('.gh-hint.on')?.textContent ?? '', note: document.querySelector('.gh-note.on')?.textContent ?? '' }),
    /** next to a parked scooter or car */ steal: (kind: Ride['kind'] = 'scooter', n = 0) => { const r = rides.all.filter(q => q.kind === kind && q.owner === 'someone' && rides.locked(q))[n]; beside(r); return r.name }, /** in front of somebody's vehicle, which stops */ jack: (n = 0) => { const m = loop.movers[n], s = sin(m.r.heading), c = cos(m.r.heading); m.v = 0; m.held = true; tp(m.r.x + s * (m.hl + 1.1) - c * .8, m.r.z + c * (m.hl + 1.1) + s * .8, m.r.heading + PI); m.held = false; return m.r.name },
    shop: (n = 0) => { const q = G.shops[n].serve; tp(q.x + sin(q.a + PI) * .5, q.z + cos(q.a + PI) * .5, q.a); return G.shops[n].name }, crime: (what: 'steal' | 'carjack' | 'alarm' = 'steal') => bus.emit({ t: 'crime', what, x: pos.x, z: pos.z, ride: driving ?? undefined }), mine: () => beside(own), checks: () => G.shops.map(q => ({ name: q.name, ...checkShop(q, G, G.shops), seats: q.seats.length, queue: q.queue.length })),
  } })
  requestAnimationFrame(t => { prev = t; frame(t); const b = $<HTMLButtonElement>('#go'); b.disabled = false; b.textContent = 'Main'; b.onclick = play; b.focus(); document.body.classList.add('ready'); (window as unknown as { __a: { loaded: number } }).__a.loaded = Math.round(performance.now() - t0) });
}
if (document.querySelector('#intro')) boot().catch(e => { console.error(e); $('#go').textContent = 'Gagal memuat: ' + e.message })
