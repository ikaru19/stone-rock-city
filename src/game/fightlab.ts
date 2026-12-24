import * as THREE from 'three'
import { Look, Person } from '../people'
import { Actor as Cast, Kind, PLAYER, castLook } from '../cast'
import { C, Kit, awning, ball, bench, crate, cube, home, laundry, materials, plantPot, plate, sagLine, shop, stand, stool, table, tube } from '../buildings'
import { makeTextures } from '../textures'
import { Atmosphere } from '../sky'
import { Sound } from '../audio'
import { Player, Rig, Space } from '../player'
import { P2, Rng, chunks, clamp, lerp, smooth, v3 } from '../util'
import type { World } from '../world'
import { Actor, Bus, Now, People, Place, Spot, XZ } from './types'
import { ARSENAL, Combat, Fighter, Help, Loose, Noise, Pad, RULE, Vantage, WeaponId, isChild } from './combat'
import { GUN, Pistol, SHOULDER } from './pistol'
import { FightView, warmFight } from './fightposes'
import { WEAPON_IDS, lying, stowed, warmWeapons, weaponIcon } from './weapons'
// Test ring for the fight: an alley, a yard, a dozen people. Not part of the game, and nothing in here is needed by the game.
const t0 = performance.now(), $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!, { sin, cos, atan2, hypot, min, max, abs, PI } = Math
const wrap = (a: number) => { a = (a + PI) % (PI * 2); return a < 0 ? a + PI : a - PI }
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('#app').append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(57, 1, .08, 400), el = renderer.domElement; let stepN = 0
const step = async (s: string) => { $('#step').textContent = s; $('#wait i b').style.width = `${++stepN * 17}%`; await new Promise(r => setTimeout(r, 0)) }

/* ------------------------------------------------------------------ *
 *  1. THE PLACE. Flat. Yard in the south, one block of houses with an *
 *  alley all the way round it, so nobody is ever cornered.            *
 * ------------------------------------------------------------------ */
type Box = [number, number, number, number]
const EDGE: Box = [-11, -19, 11, 9], BLOCK: Box = [-8.3, -16.3, 8.3, -6], POST = { x: -7.1, z: 4.4 }, SHELF = { x0: 3.4, x1: 9, z: 7.5, y: .92 }, STALL = { x: 5.2, z: -3.3 }, TILT = { a: .46, y: (x: number) => .55 + (-9.94 - x) * Math.tan(.46) }, START: Spot = { x: -1.2, z: 3.4, a: PI }
class Yard implements Place {
  boxes: Box[] = []; rounds: { x: number; z: number; r: number }[] = []; lamps: THREE.Vector3[] = []; wheel = new THREE.Object3D(); map = null; bulbs = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc98a' }); farU = { uSun: { value: v3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uK: { value: 0 }, uMist: { value: 0 } }; mats!: ReturnType<typeof materials>
  h = () => 0; road = () => ({ d: 9 }); inside = (x: number, z: number) => x > BLOCK[0] && x < BLOCK[2] && z > BLOCK[1] && z < BLOCK[3]
  collide = (p: XZ, r: number) => {
    let hit = false; for (const [x0, z0, x1, z1] of this.boxes) { const qx = clamp(p.x, x0, x1), qz = clamp(p.z, z0, z1), dx = p.x - qx, dz = p.z - qz, d = hypot(dx, dz); if (d >= r) continue; hit = true; if (d > 1e-6) { p.x = qx + (dx / d) * r; p.z = qz + (dz / d) * r } else { const w = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], i = w.indexOf(min(...w)); if (i === 0) p.x = x0 - r; else if (i === 1) p.x = x1 + r; else if (i === 2) p.z = z0 - r; else p.z = z1 + r } }
    for (const o of this.rounds) { const dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz) || 1e-4; if (d < o.r + r) { p.x = o.x + (dx / d) * (o.r + r); p.z = o.z + (dz / d) * (o.r + r); hit = true } }
    const [x0, z0, x1, z1] = EDGE; if (p.x < x0 + r || p.x > x1 - r || p.z < z0 + r || p.z > z1 - r) { p.x = clamp(p.x, x0 + r, x1 - r); p.z = clamp(p.z, z0 + r, z1 - r); hit = true } return hit
  }
  build() {
    const T = makeTextures(), k = new Kit(T.boards), r = new Rng(19), F = stand(0, 0, 0, 0), ctx = { h: this.h }, M = (this.mats = materials(T)), flat = k.get('flat'); this.boxes.push(BLOCK, [-8.3, -6, 8.3, -5.52]) /* the kerb of the shops is not level with the yard */
    const floor = (m: 'paving' | 'concrete' | 'grass' | 'asphalt', x0: number, z0: number, x1: number, z1: number, y: number, s: number, c = '#ffffff') => { for (let x = x0; x < x1 - .01; x += 6) for (let z = z0; z < z1 - .01; z += 6) { const X = min(x1, x + 6), Z = min(z1, z + 6); k.get(m).quad(v3(x, y, Z), v3(X, y, Z), v3(X, y, z), v3(x, y, z), [x / s, -Z / s, X / s, -z / s], C(c)) } }
    floor('grass', -44, -46, 44, 40, -.03, 5, '#e6edd2'); floor('paving', -11, -6, 11, 9, 0, 2.6, '#fff6ea'); for (const b of [[-11, -19, 11, -16.3], [-11, -16.3, -8.3, -6], [8.3, -16.3, 11, -6]] as Box[]) floor('concrete', ...b, 0, 4, '#c4beb0'); floor('asphalt', -44, 9.2, 44, 15.4, -.01, 6); floor('concrete', -8.3, -16.3, 8.3, -6, -.005, 4)
    // walls with a cap, a gate to the street, and the neighbours' houses looking over them
    const wall = (x0: number, z0: number, x1: number, z1: number, H: number, c: string, base = '#7f9a86') => { cube(k, 'plasterOld', F, x0, x1, 0, H, z0, z1, C(c), .4); cube(k, 'concrete', F, x0 - .04, x1 + .04, H, H + .09, z0 - .04, z1 + .04, C('#b9b2a2'), .5); cube(k, 'flat', F, x0 - .012, x1 + .012, 0, .62, z0 - .012, z1 + .012, C(base)) }
    wall(-11.2, -19.2, -11, 9.2, 2.35, '#e9dcb4'); wall(11, -19.2, 11.2, 9.2, 2.35, '#cfe0cf', '#8a6b4c'); wall(-11, -19.2, 11, -19, 2.35, '#e8c9a0', '#6b7f8f'); wall(-11, 9, -3.4, 9.2, 2.35, '#e9dcb4'); wall(.6, 9, 11, 9.2, 2.35, '#e9dcb4')
    for (const x of [-3.4, .4]) cube(k, 'plaster', F, x, x + .2, 0, 2.6, 8.92, 9.28, C('#d9c79a')); for (const x of [-3.2, -1.38]) { cube(k, 'flat', F, x, x + 1.78, .07, 2.2, 9.07, 9.12, C('#3b7a63')); for (let i = 0; i < 9; i++) cube(k, 'flat', F, x + .06 + i * .2, x + .1 + i * .2, .1, 2.17, 9.04, 9.07, C('#2f6b56')); for (const y of [.07, 1.08, 2.12]) cube(k, 'flat', F, x, x + 1.78, y, y + .07, 9.03, 9.07, C('#28594a')) } cube(k, 'metal', F, -1.5, -1.3, 1.12, 1.24, 9, 9.04, C('#b9bdbd')) // sheet steel, padlocked: the street is behind it
    const H = (seed: number, x0: number, z0: number, x1: number, z1: number, a: 's' | 'n' | 'e' | 'w', kind: 'limasan' | 'pelana' | 'tingkat' | 'dak' | 'warung', col: string, trim: string, roof: string) => { const p: P2[] = a === 's' ? [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] : a === 'n' ? [[x1, z0], [x0, z0], [x0, z1], [x1, z1]] : a === 'e' ? [[x1, z1], [x1, z0], [x0, z0], [x0, z1]] : [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; home(k, seed, p, { k: kind, col, trim, roof, porch: 1 }, ctx) }
    H(5, -10, -29, -1.5, -21.5, 's', 'pelana', '#cfe0cf', '#7a4a22', '#e8c6a8'); H(8, 1, -30, 10, -21.6, 's', 'tingkat', '#f0c9a4', '#2f6b46', '#d8bfb2'); H(11, -21, -12, -13, -3, 'e', 'limasan', '#c9dbe4', '#8a3b22', '#ffcfb2'); H(14, 13, -9, 21, 1, 'w', 'tingkat', '#f2dc8c', '#1f5f6d', '#ffffff'); H(17, -11, 19, -2, 27, 'n', 'warung', '#e8b99a', '#2f7a8a', '#f7dccb'); H(21, 1.5, 19, 10.5, 27, 'n', 'limasan', '#b8d0bb', '#6b3a22', '#c9a08c')
    shop(k, 41, [[-8.3, -6], [.2, -6], [.2, -16.3], [-8.3, -16.3]], { n: 'LAS MEPET', k: 'workshop', w: 8.5, d: 10.3, fl: 1, g: 3.7, col: '#d8c39c', trim: '#2f6b46', front: 'half', top: 'zinc', cov: 'zinc', cc: '#cfd6d0', cd: 1.1, old: true, sign: ['paint', '#2f6b46', '#fff3c4', 'PAGAR  TERALIS  KANDANG BURUNG', 'wheel'] }, ctx); shop(k, 47, [[.2, -6], [8.3, -6], [8.3, -16.3], [.2, -16.3]], { n: 'TOKO MAJU MUNDUR', k: 'grocery', w: 8.1, d: 10.3, fl: 1, g: 3.5, col: '#cfe0cf', trim: '#b5472a', front: 'roll', top: 'tile', cov: 'none', sign: ['box', '#b5322a', '#fff4d6', 'SEMBAKO  TUTUP KALAU HUJAN'] }, ctx)
    // the one lamp, between the two shops
    tube(k.get('metal'), v3(.2, 0, -5.55), v3(.2, 4.9, -5.55), .06, .045, C('#5d6a66'), 7); tube(k.get('metal'), v3(.2, 4.85, -5.55), v3(.2, 5.15, -4.1), .03, .025, C('#5d6a66'), 6); ball(k.get('lamp'), v3(.2, 5.08, -4), .13, C('#ffffff'), 8, .7); this.lamps.push(v3(.2, 5, -4)); this.rounds.push({ x: .2, z: -5.55, r: .1 })
    sagLine(k.get('wire'), v3(.2, 4.8, -5.55), v3(-11.1, 4.2, 3), .5); sagLine(k.get('wire'), v3(.2, 4.8, -5.55), v3(11.1, 4.4, -1), .45)
    // food cart, a table, a bench
    const S = stand(STALL.x, 0, STALL.z, 0), red = C('#b5322a'); cube(k, 'flat', S, -.85, .85, .34, .92, -.4, .4, red); cube(k, 'metal', S, -.9, .9, .92, .97, -.44, .44, C('#c9ccc9')); for (const s of [-1, 1]) tube(flat, S.p(s * .86, .33, -.05), S.p(s * .94, .33, -.05), .33, .33, C('#2a2b2d'), 12, true); plate(k, 'signLit', S, -.8, .8, .42, .86, .41, k.board('BAKSO WIS TA LAH', 'paint', 3.6, '#b5322a', '#fff4d6'))
    for (const u of [-.82, .82]) for (const d of [-.38, .38]) tube(k.get('metal'), S.p(u, .95, d), S.p(u, 2.12, d), .02, .02, C('#d9dcdc'), 4); cube(k, 'zinc', S, -1.1, 1.1, 2.12, 2.18, -.62, .74, C('#e0a060')); tube(k.get('metal'), S.p(.42, .97, -.05), S.p(.42, 1.32, -.05), .24, .27, C('#aeb3b6'), 12); tube(k.get('metal'), S.p(.42, 1.32, -.05), S.p(.42, 1.38, -.05), .28, .05, C('#c4c8ca'), 12, true); for (let i = 0; i < 6; i++) tube(flat, S.p(-.66 + (i % 3) * .2, .97 + (i / 3 | 0) * .06, .1), S.p(-.66 + (i % 3) * .2, 1.02 + (i / 3 | 0) * .06, .1), .05, .085, C('#fbf8f0'), 8, true); const bulb = S.p(-.4, 1.98, .25); ball(k.get('lamp'), bulb, .06, C('#ffffff'), 6); this.lamps.push(bulb)
    for (const u of [-.42, .42]) this.rounds.push({ x: STALL.x + u, z: STALL.z, r: .45 }); const G = stand(3.6, 0, -.9, 0); table(k, r, G, 0, 0, 1.2, .66, '#d8b04a'); this.boxes.push([3, -1.23, 4.2, -.57]); bench(k, G, -.6, .6, .78); this.boxes.push([3, -.28, 4.2, .04]); stool(k, G, -1.05, .05, '#2f74bd'); this.rounds.push({ x: 2.55, z: -.85, r: .19 })
    awning(k, stand(-4.4, 0, -6, 0), -.1, .1, 3, 'none', '#fff')
    // the stall with second-hand tools: this is where the weapons are
    { const P = (x: number, z: number, o = 0) => v3(x, TILT.y(x) + o, z), q = (m: 'tarp' | 'wood', c: string, z0: number, z1: number, o: number) => k.get(m).quad(P(-9.94, z1, o), P(-9.94, z0, o), P(-10.86, z0, o), P(-10.86, z1, o), [0, 0, m === 'wood' ? 6 : .001, m === 'wood' ? 1 : .001], C(c)); q('tarp', '#efe6cf', -4.72, 4.02, 0); cube(k, 'wood', F, -10, -9.93, .1, TILT.y(-9.94) - .01, -4.75, 4.05, C('#e2bd8c'), 1.2); for (const z of [-4.75, 4.0]) for (let i = 0; i < 5; i++) cube(k, 'wood', F, -10.86 + i * .184, -10.86 + (i + 1) * .184, .1, TILT.y(-10.86 + (i + 1) * .184) - .01, z, z + .05, C('#e2bd8c'), 1.2); for (let z = -4.6; z < 4; z += 1.68) cube(k, 'wood', F, -10.84, -9.95, 0, .1, z, z + .1, C('#b98a58')) }
    this.boxes.push([-10.85, -4.75, -9.92, 4.05]); plate(k, 'signLit', stand(-10.98, 0, -.4, PI / 2), -1.3, 1.3, 1.5, 2.1, .02, k.board('LAPAK LOAK', 'paint', 4.3, '#f4ecd2', '#1f5f6d', 'BOLEH PEGANG, JANGAN KABUR'))
    // bottles and the pistol
    cube(k, 'plasterOld', F, SHELF.x0, SHELF.x1, 0, .84, SHELF.z - .13, SHELF.z + .13, C('#d9b28c'), .5); cube(k, 'concrete', F, SHELF.x0 - .04, SHELF.x1 + .04, .84, .92, SHELF.z - .17, SHELF.z + .17, C('#b9b2a2'), .5); this.boxes.push([SHELF.x0, SHELF.z - .15, SHELF.x1, SHELF.z + .15]); plate(k, 'sign', stand(6.2, 0, 8.98, PI), -1.5, 1.5, 1.35, 2.05, .02, k.board('SASARAN: BOTOL', 'paint', 4.3, '#f4ecd2', '#8a1f16', 'BUKAN TETANGGA'))
    cube(k, 'wood', F, 9.7, 10.7, 0, .72, -4.6, -3.9, C('#c9a06a'), 1.4); this.boxes.push([9.7, -4.6, 10.7, -3.9])
    // crates and plants along the walls
    const heap = (x: number, z: number, n: number) => { const f = stand(x, 0, z, 0); crate(k, r, f, -.6, 0, -.2, undefined, n); crate(k, r, f, .04, 0, -.16, undefined, max(1, n - 1)); this.boxes.push([x - .6, z - .2, x + .6, z + .22]) }
    heap(10.2, 3.2, 3); heap(-9.6, 7.9, 2); heap(-10.1, -17.9, 2); heap(9.9, -9.2, 3); for (const [x, z, s] of [[-7.9, -5.4, .7], [8, -5.35, .8], [2.2, 8.5, .7], [10.4, 7.2, .8], [-10.4, 5.6, .6]]) { plantPot(k, r, F, x, 0, z, s); this.rounds.push({ x, z, r: .24 }) }
    laundry(k, r, v3(-8.3, 2.5, -13), v3(-11, 2.5, -13.4)); laundry(k, r, v3(-8.3, 2.55, -10.4), v3(-11, 2.5, -10.2)); laundry(k, r, v3(8.3, 2.6, -13.2), v3(11, 2.55, -13))
    // training post: a trunk with rope round it, and a chalk board behind it
    tube(k.get('wood'), v3(POST.x, 0, POST.z), v3(POST.x, 1.78, POST.z), .13, .12, C('#a5774a'), 10, true); for (let i = 0; i < 13; i++) tube(flat, v3(POST.x, .82 + i * .046, POST.z), v3(POST.x, .862 + i * .046, POST.z), .15, .15, C(i % 2 ? '#d8c49a' : '#c7ae7e'), 12, true); tube(flat, v3(POST.x, .8, POST.z), v3(POST.x, 1.43, POST.z), .147, .147, C('#9a845c'), 12, true); this.rounds.push({ ...POST, r: .15 })
    for (const u of [-.85, .85]) tube(k.get('wood'), v3(POST.x + u, 0, POST.z + 2.32), v3(POST.x + u, 2.02, POST.z + 2.2), .035, .03, C('#8a5f38'), 5); this.boxes.push([POST.x - .95, POST.z + 2.15, POST.x + .95, POST.z + 2.4])
    T.boards.tex.needsUpdate = true; for (const n of k.fine.b.keys()) { const a = k.fine.b.get(n)!, b = k.get(n), o = b.pos.length / 3; for (const [from, to] of [[a.pos, b.pos], [a.nor, b.nor], [a.uv, b.uv], [a.col, b.col]]) for (const v of from) to.push(v); for (const i of a.idx) b.idx.push(i + o) }
    let tris = 0; for (const [n, b] of k.b) { if (!b.idx.length) continue; tris += b.idx.length / 3; for (const c of chunks(b, 24)) { const m = new THREE.Mesh(c.g, (M as Record<string, THREE.Material>)[n]); m.position.set(c.x, 0, c.z); m.castShadow = !/pane|sign|lamp|asphalt|paving|grass|wire/.test(n); m.receiveShadow = n !== 'lamp'; if (n === 'pane') m.renderOrder = 2; scene.add(m) } } return tris
  }
}

/* ------------------------------------------------------------------ *
 *  2. THE PEOPLE. They stand about, talk, walk round the block. Once  *
 *  something happens combat.ts takes them over and gives them back.   *
 * ------------------------------------------------------------------ */
type Job = 'diri' | 'jalan' | 'duduk' | 'jaga'
type Warga = Actor & { nama: string; job: Job; at: Spot; calm: number; angry: number; fierce: boolean; leg: number; t: number; pal: Warga | null; tag: THREE.Object3D | null }
/** Once round the block. */
const ROUND: P2[] = [[-9.4, -5.4], [-9.6, -17.6], [9.6, -17.6], [9.6, -5.4], [7.4, 1.6], [1.6, 2.4], [-5.6, -1.6]]
class Folk implements People {
  all: Warga[] = []; private lists: Actor[][] = Array.from({ length: 24 }, () => []); private i = 0
  constructor(private place: Yard) {}
  /** A list of its own for every question, taken in turn: the rules ask again while they are still reading the last answer. */
  near(x: number, z: number, r: number) { const l = this.lists[this.i = (this.i + 1) % this.lists.length]; l.length = 0; for (const a of this.all) if (abs(a.x - x) < r && abs(a.z - z) < r && hypot(a.x - x, a.z - z) < r) l.push(a); return l }
  take(a: Actor, by: string) { if (a.by && a.by !== by) return false; a.by = by; return true }
  give(a: Actor) { a.by = null; a.v = 0; (a as Warga).t = 0 }
  add(look: Look, at: Spot): Warga { const p = new Cast(look), a: Warga = { p, x: at.x, z: at.z, v: 0, by: null, brave: .5, nama: '', job: 'diri', at, calm: .5, angry: .5, fierce: false, leg: 0, t: 0, pal: null, tag: null }; p.heading = at.a; scene.add(p.g); this.all.push(a); this.put(a); return a }
  remove(a: Actor) { a.p.g.removeFromParent(); this.all.splice(this.all.indexOf(a as Warga), 1) }
  put(a: Warga, at = a.at) { a.x = at.x; a.z = at.z; a.v = 0; a.by = null; a.leg = 0; a.t = 0; a.p.heading = at.a; a.p.lookYaw = null; a.p.sit = a.job === 'duduk' ? 1 : 0; a.p.do('', 1, .01); a.p.reset(); this.show(a) }
  private show(a: Warga) { const g = a.p.g; g.position.set(a.x, a.p.sit ? .47 - .93 * a.p.look.height : 0, a.z); g.rotation.y = a.p.heading; a.p.speed = a.v }
  /** lying on the ground, set by the page */ busy: (a: Warga) => boolean = () => false
  /** Walking and waiting of everybody the rules leave alone. */
  update(dt: number, me: XZ) {
    for (const a of this.all) {
      if (a.by) continue; a.t += dt; let tx = a.at.x, tz = a.at.z, want = 1.2; if (a.job === 'jalan') { const q = ROUND[a.leg % ROUND.length]; tx = q[0]; tz = q[1] }
      const dx = tx - a.x, dz = tz - a.z, d = hypot(dx, dz); if (a.job === 'jalan' && (d < .6 || a.t > 26)) { a.leg++; a.t = 0; continue }
      if (a.p.sit) continue; for (const o of this.all) { if (o === a || o.p.sit || this.busy(o)) continue; const ex = a.x - o.x, ez = a.z - o.z, e = hypot(ex, ez) || .01; if (e < .62) { const q = { x: a.x + (ex / e) * dt * .25, z: a.z + (ez / e) * dt * .25 }; this.place.collide(q, .27); a.x = q.x; a.z = q.z } }
      if (d < (a.job === 'jalan' ? .6 : .32) || (a.job !== 'jalan' && a.t > 22)) { a.v = max(0, a.v - dt * 5); a.p.heading += clamp(wrap(a.at.a - a.p.heading), -dt * 3, dt * 3); if (a.job === 'duduk' && d < .62) { a.x = a.at.x; a.z = a.at.z; a.p.heading = a.at.a; a.p.sit = 1; a.p.reset() } continue }
      let ux = dx / d, uz = dz / d; for (const o of [me, ...this.all]) { if (o === a) continue; const ex = a.x - o.x, ez = a.z - o.z, e = hypot(ex, ez); if (e < 1.1 && e > .01) { const k = (1.1 - e) * 1.5 / e; ux += ex * k + ez * k * .5; uz += ez * k - ex * k * .5 } }
      const w = atan2(ux, uz), e = wrap(w - a.p.heading); a.p.heading += clamp(e, -dt * 5, dt * 5); if (hypot(me.x - a.x, me.z - a.z) < .75) want = 0; a.v += clamp(want * clamp(cos(e)) - a.v, -dt * 5, dt * 3); const q = { x: a.x + sin(a.p.heading) * a.v * dt, z: a.z + cos(a.p.heading) * a.v * dt }; this.place.collide(q, .27); a.x = q.x; a.z = q.z
    }
  }
  draw(dt: number, now: number) { for (const a of this.all) { this.show(a); a.p.update(dt, !a.by && !!a.pal && !a.v && (now * .22 + (a.pal.nama > a.nama ? .5 : 0)) % 1 < .5) } }
}

/* ------------------------------------------------------------------ *
 *  3. SOUND. Made on the spot with the tools of audio.ts, dull and    *
 *  short. This is the same `fight` that the hook adds to audio.ts.    *
 * ------------------------------------------------------------------ */
type Tools = { c?: AudioContext; tone(f0: number, f1: number, len: number, v: number, type?: OscillatorType, when?: number, form?: number, pan?: number): void; puff(f: number, q: number, len: number, v: number, type?: BiquadFilterType, when?: number): void }
const heard = new Map<string, number>()
/** k = 0..1 how hard, far = 0..1 what the distance leaves of it. */
function bunyi(snd: Sound, n: Noise | 'glass', k: number, far: number) {
  heard.set(n, (heard.get(n) ?? 0) + 1); const s = snd as unknown as Tools; if (!s.c) return; const g = (.4 + k * .6) * far, P = (f: number, q: number, l: number, v: number, t: BiquadFilterType = 'bandpass', w = 0) => s.puff(f, q, l, max(.0006, v * g), t, w), T = (a: number, b: number, l: number, v: number, t: OscillatorType = 'triangle', w = 0) => s.tone(a, b, l, v * g, t, w, 0, 0)
  switch (n) {
    case 'swish': P(900 + k * 500, 1.4, .16, .06); break
    case 'punch': T(150, 55, .1, .16); P(700, .8, .07, .16); break
    case 'thump': T(115, 40, .15, .2); P(380, .7, .12, .16); break
    case 'slap': P(2300, .9, .05, .34); P(900, .8, .09, .2); break
    case 'clang': T(610, 590, .3, .06, 'square'); T(1630, 1600, .42, .05, 'sine'); P(2600, 1.5, .05, .12); break
    case 'crack': P(1500, .8, .05, .24); P(700, 1, .1, .14, 'bandpass', .025); break
    case 'snap': P(1900, .7, .06, .34); P(1100, .8, .12, .22, 'bandpass', .05); T(210, 70, .16, .12); break
    case 'block': P(520, .8, .08, .16); T(170, 80, .07, .08); break
    case 'fall': T(90, 34, .2, .2); P(300, .6, .2, .14); break
    case 'draw': case 'pick': P(1700, .9, .11, .05); break
    case 'reload': P(2400, 3, .04, .14); P(1700, 3, .05, .16, 'bandpass', .75); P(2100, 3, .05, .18, 'bandpass', 1.4); break
    case 'empty': P(2900, 4, .03, .16); break
    case 'shell': T(3900, 3600, .06, .03, 'sine'); T(4300, 4000, .05, .02, 'sine', .11); break
    case 'chip': P(1800, .7, .1, .12); break
    case 'shot': P(900, .4, .09, 1.1, 'lowpass'); P(3200, .5, .05, .7); T(170, 40, .16, .5); P(420, .5, .9, .22, 'lowpass', .04); P(260, .5, 1.6, .1, 'lowpass', .3); break // the echo comes back from the hills
    case 'glass': P(4300, 1.2, .07, .2); T(3100, 2900, .09, .03, 'sine'); T(4700, 4400, .12, .02, 'sine', .03); P(5200, 2, .16, .06, 'bandpass', .06)
  }
}

/* ------------------------------------------------------------------ *
 *  4. THINGS TO TAKE AND TO BREAK                                     *
 * ------------------------------------------------------------------ */
type Ware = { id: Exclude<WeaponId, 'fists'>; x: number; y: number; z: number; g: THREE.Group; back: number }
/** Everything on the second-hand stall comes back a few seconds after it was taken. */
class Lapak {
  wares: Ware[] = []
  constructor() {
    let z = -4.45; const set: [Exclude<WeaponId, 'fists'>, number][] = [['knife', .3], ['golok', .55], ['bat', .82], ['beam', 1.06], ['pipe', .78], ['wrench', .46], ['broom', 1.3], ['helmet', .34], ['sandal', .3]]
    for (const [id, L] of set) { this.put(id, -10.4, TILT.y(-10.4) + .004, z + L / 2, PI / 2 + .1 * (this.wares.length % 3 - 1), TILT.a); z += L + .27 } this.put('pistol', 10.15, .72, -4.25, .4)
  }
  private put(id: Exclude<WeaponId, 'fists'>, x: number, y: number, z: number, a: number, tilt = 0) { const g = new THREE.Group(), w = lying(id); w.rotation.y = a; g.add(w); g.position.set(x, y, z); g.rotation.z = -tilt; g.userData.dynamic = true; scene.add(g); this.wares.push({ id, x, y, z, g, back: 0 }) }
  near(p: XZ, r = 1.25) { let b: Ware | null = null; for (const w of this.wares) { if (w.back > 0) continue; const d = hypot(w.x - p.x, w.z - p.z); if (d < r) { r = d; b = w } } return b }
  update(dt: number) { for (const w of this.wares) if (w.back > 0 && (w.back -= dt) <= 0) w.g.visible = true }
  take(w: Ware) { w.back = 5; w.g.visible = false }
}
/** Bottles on the wall. Not in the collision mesh, so the bullet tells where it went. */
class Botol {
  x: number[] = []; back: number[] = []; hits = 0; private m: THREE.InstancedMesh; private bits: THREE.InstancedMesh; private b = Array.from({ length: 48 }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, a: 0, t: 9 })); private n = 0; private M = new THREE.Matrix4(); private E = new THREE.Euler(); private Q = new THREE.Quaternion(); private S = v3(1, 1, 1); private P = v3(); private busy = 0
  constructor(private r: Rng) {
    const glass = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .18, metalness: .1, transparent: true, opacity: .82 }), prof = [[0, 0], [.036, 0], [.038, .02], [.038, .15], [.033, .18], [.015, .215], [.014, .26], [.017, .265], [.017, .28], [0, .28]].map(([a, b]) => new THREE.Vector2(a, b))
    this.m = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 10), glass, 7); this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.019), glass, 48); for (const m of [this.m, this.bits]) { m.userData.dynamic = true; m.frustumCulled = false; m.castShadow = true; scene.add(m) }
    for (let i = 0; i < 7; i++) { this.x.push(SHELF.x0 + .5 + i * .77); this.back.push(0); this.m.setColorAt(i, C(['#3f7a4a', '#7a4a22', '#9fc4b4'][i % 3])) } for (let i = 0; i < 48; i++) this.bits.setColorAt(i, C(['#3f7a4a', '#7a4a22', '#9fc4b4'][i % 3])); this.draw(); this.reset()
  }
  reset() { this.back.fill(0); this.draw() }
  get left() { return this.back.filter(b => b <= 0).length }
  private draw() { this.x.forEach((x, i) => { this.M.makeScale(...(this.back[i] > 0 ? [0, 0, 0] : [1, 1, 1]) as [number, number, number]).setPosition(x, SHELF.y, SHELF.z); this.m.setMatrixAt(i, this.M) }); this.m.instanceMatrix.needsUpdate = true }
  /** Distance to the first bottle, or m. */
  ray(o: THREE.Vector3, d: THREE.Vector3, m: number) { const f = d.x * d.x + d.z * d.z || 1; for (let i = 0; i < this.x.length; i++) { if (this.back[i] > 0) continue; const t = ((this.x[i] - o.x) * d.x + (SHELF.z - o.z) * d.z) / f, y = o.y + d.y * t - SHELF.y; if (t > .1 && t < m && y > 0 && y < .28 && hypot(o.x + d.x * t - this.x[i], o.z + d.z * t - SHELF.z) < (y > .2 ? .02 : .04)) m = t } return m }
  /** The line of a shot, from a to b and on in direction d. True when glass broke. */
  shot(a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) {
    const L = a.distanceTo(b) + .2; let hit = false; for (let i = 0; i < this.x.length; i++) { if (this.back[i] > 0) continue; const k = (this.x[i] - a.x) * d.x + (SHELF.z - a.z) * d.z, f = d.x * d.x + d.z * d.z || 1, t = k / f; if (t < 0 || t > L) continue; const off = hypot(a.x + d.x * t - this.x[i], a.z + d.z * t - SHELF.z), y = a.y + d.y * t - SHELF.y; if (off > (y > .2 ? .035 : .055) || y < -.01 || y > .3) continue; this.smash(i, d); hit = true } return hit
  }
  smash(i: number, d: { x: number; z: number }) {
    this.back[i] = 6; this.hits++; this.busy = 3; this.draw(); const r = this.r; for (let n = 0; n < 9; n++) { const c = this.b[this.n = (this.n + 1) % 48]; c.x = this.x[i] + r.range(-.03, .03); c.y = SHELF.y + r.range(.02, .26); c.z = SHELF.z; c.vx = d.x * r.range(.4, 2.4) + r.range(-1, 1); c.vz = d.z * r.range(.4, 2.4) + r.range(-1, 1); c.vy = r.range(.4, 2.2); c.a = r.range(0, 6); c.t = 0 }
  }
  update(dt: number) {
    let back = false; for (let i = 0; i < this.back.length; i++) if (this.back[i] > 0 && (this.back[i] -= dt) <= 0) back = true; if (back) this.draw(); if (this.busy <= 0) return; this.busy -= dt
    this.b.forEach((c, i) => { c.t += dt; if (c.y > .012 || c.vy > 0) { c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y = max(.012, c.y + c.vy * dt); c.z += c.vz * dt; c.a += dt * 11 } const s = c.t > 2.6 ? 0 : 1; this.M.compose(this.P.set(c.x, c.y, c.z), this.Q.setFromEuler(this.E.set(c.a, c.a * .7, 0)), this.S.setScalar(s)); this.bits.setMatrixAt(i, this.M) }); this.bits.instanceMatrix.needsUpdate = true
  }
}
/** Chalk board behind the training post. */
class Papan {
  last: { arm: string; force: number; hurt: number; time: number; heavy: boolean }[] = []; private c: CanvasRenderingContext2D; private t: THREE.CanvasTexture
  constructor() { const e = document.createElement('canvas'); e.width = 512; e.height = 288; this.c = e.getContext('2d')!; this.t = new THREE.CanvasTexture(e); this.t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.01), new THREE.MeshStandardMaterial({ map: this.t, roughness: .95 })), b = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.13, .04), new THREE.MeshStandardMaterial({ color: '#8a5f38', roughness: .8 })); m.position.z = .023; m.receiveShadow = b.castShadow = true; g.add(m, b); g.position.set(POST.x, 1.45, POST.z + 2.2); g.rotation.set(.05, PI, 0); g.userData.dynamic = true; scene.add(g); this.draw() }
  add(arm: string, force: number, hurt: number, time: number, heavy: boolean) { this.last.unshift({ arm, force, hurt, time, heavy }); this.last.length = min(this.last.length, 4); this.draw() }
  word(f: number) { return f < .3 ? 'pelan' : f < .55 ? 'lumayan' : f < .9 ? 'keras' : 'bikin duduk' }
  clear() { this.last.length = 0; this.draw() }
  private draw() {
    const c = this.c, n = (x: number, d = 0) => x.toFixed(d).replace('.', ','); c.fillStyle = '#26443a'; c.fillRect(0, 0, 512, 288); c.fillStyle = '#ffffff0c'; for (let i = 0; i < 26; i++) c.fillRect((i * 97) % 512, (i * 53) % 288, 130, 7); c.fillStyle = '#f4efdf'; c.font = '600 27px "Trebuchet MS",sans-serif'; const h = this.last[0]
    if (!h) { c.fillText('TIANG LATIHAN', 28, 58); c.font = '500 25px "Trebuchet MS",sans-serif'; c.fillText('Pukul tiangnya. Dia tidak', 28, 126); c.fillText('akan lapor siapa-siapa.', 28, 160) } else {
      c.fillText(h.arm + (h.heavy ? ', berat' : ''), 28, 46); c.fillStyle = '#ffd27a'; c.font = '700 64px "Trebuchet MS",sans-serif'; c.fillText(n(h.force * 100), 28, 112); const w = c.measureText(n(h.force * 100)).width; c.font = '600 25px "Trebuchet MS",sans-serif'; c.fillText(this.word(h.force), 42 + w, 110); c.fillStyle = '#f4efdf'; c.fillText(`${n(h.time, 2)} detik`, 340, 110); c.font = '500 22px "Trebuchet MS",sans-serif'; c.fillStyle = '#f4efdfb0'
      this.last.slice(1).forEach((q, i) => { c.fillText(q.arm + (q.heavy ? ', berat' : ''), 28, 166 + i * 38); c.fillText(n(q.force * 100), 300, 166 + i * 38); c.fillText(`${n(q.time, 2)} dtk`, 380, 166 + i * 38) }) } this.t.needsUpdate = true
  }
}

/* ------------------------------------------------------------------ *
 *  5. HIT AREAS on the ground: a blow lands when the round body       *
 *  touches the slice, exactly as gauge() in combat.ts works it out.   *
 * ------------------------------------------------------------------ */
class Daerah {
  on = false; private g = new THREE.Group(); private pool: { slice: THREE.Mesh; body: THREE.Mesh }[] = []; private geo = new Map<string, THREE.BufferGeometry>(); private dots: { m: THREE.Mesh; t: number }[] = []; private ring = new THREE.RingGeometry(RULE.girth - .025, RULE.girth, 28).rotateX(-PI / 2)
  private mat = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }); private M = { rest: this.mat('#ffe9a0', .13), wind: this.mat('#ffb02e', .38), hit: this.mat('#ff4326', .62), body: this.mat('#ffffff', .85), safe: this.mat('#46b4ff', .95), dot: this.mat('#ff4326', .95) }
  constructor() { this.g.userData.dynamic = true; this.g.visible = false; scene.add(this.g); for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), this.M.dot); m.visible = false; m.renderOrder = 6; this.g.add(m); this.dots.push({ m, t: 0 }) } }
  show(v: boolean) { this.on = this.g.visible = v }
  dot(p: THREE.Vector3) { let b = this.dots[0]; for (const d of this.dots) if (d.t < b.t) b = d; b.t = 1.1; b.m.position.copy(p); b.m.visible = true }
  private slice(reach: number, arc: number) { const k = `${reach.toFixed(2)}|${arc.toFixed(2)}`; let g = this.geo.get(k); if (!g) this.geo.set(k, (g = new THREE.CircleGeometry(reach, 24, -PI / 2 - arc / 2, arc).rotateX(-PI / 2))); return g }
  update(dt: number, folk: Warga[], combat: Combat) {
    for (const d of this.dots) if (d.m.visible && (d.t -= dt) <= 0) d.m.visible = false; if (!this.on) return; let n = 0; const one = (x: number, z: number, a: number, f: Fighter | null, kid: boolean) => {
      const q = this.pool[n] ?? (this.pool[n] = { slice: new THREE.Mesh(this.ring, this.M.rest), body: new THREE.Mesh(this.ring, this.M.body) }); if (!q.slice.parent) { q.slice.renderOrder = 4; q.body.renderOrder = 5; this.g.add(q.slice, q.body) } n++; q.body.visible = true; q.body.position.set(x, .035, z); q.body.scale.setScalar(kid ? .8 : 1); q.body.material = kid || f?.safe ? this.M.safe : this.M.body
      const live = f && !f.safe && f.hand !== 'pistol' && (f.me || f.role === 'fight'); q.slice.visible = !!live; if (!live) return; const W = ARSENAL[f.hand], kick = f.move === 'kick', reach = f.act === 'wind' || f.act === 'hit' ? combat.reachOf(f) : W.reach * f.size, P = f.phase; q.slice.geometry = this.slice(reach, kick ? .9 : W.arc); q.slice.position.set(x, .03, z); q.slice.rotation.y = a; q.slice.material = P >= 1 && P < 2 ? this.M.hit : P > 0 && P < 1 ? this.M.wind : this.M.rest }
    const me = combat.me; one(me.x, me.z, me.heading, me, false); for (const a of folk) one(a.x, a.z, a.p.heading, combat.has(a), isChild(a.p.look)); for (let i = n; i < this.pool.length; i++) this.pool[i].slice.visible = this.pool[i].body.visible = false
  }
}

/* ------------------------------------------------------------------ *
 *  6. EVERYTHING TOGETHER                                             *
 * ------------------------------------------------------------------ */
async function boot() {
  await step('Buka gembok gang'); const yard = new Yard(), tris = yard.build()
  await step('Nyalakan lampu'); const sky = new Atmosphere(renderer, scene, yard as unknown as World); Object.assign(sky.sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.shadow.normalBias = .06; sky.sun.shadow.bias = -.0006; sky.time = 15.4
  // the game tones the whole picture at the end; here every material does it for itself, so the sky has to as well
  { const m = (sky as unknown as { dome?: THREE.Mesh }).dome?.material as THREE.ShaderMaterial | undefined; if (m?.fragmentShader) { m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'); m.needsUpdate = true } }
  const Ms = yard.mats as Record<string, THREE.Material>, some = (...n: string[]) => new Set(n.map(k => Ms[k])), space = new Space(scene, new Set(), some('wire', 'leaf', 'lamp'), some('pane'), yard.h); Person.ground = () => 0; Person.eye = cam.position
  await step('Panggil warga'); const folk = new Folk(yard), bus = new Bus(), rng = new Rng(2026), orang: Record<string, Warga> = {}
  const mk = (id: string, nama: string, look: Look, x: number, z: number, a: number, brave: number, o: Partial<Warga> = {}) => { const w = folk.add(look, { x, z, a }); Object.assign(w, { nama, calm: brave, brave, angry: max(brave, .8) }, o); if (w.job === 'duduk') folk.put(w); orang[id] = w; return w }, who = (k: Kind, s: number) => castLook(k, s)
  mk('cak', 'Cak Birun', who('jawara', 0), -5.4, -3.4, .5, .97, { fierce: true }); const bg = mk('bagas', 'Bagas', who('tongkrong', 0), 8.6, 1.2, -1.9, .7, { fierce: true }), dm = mk('dimas', 'Dimas', who('tongkrong', 4), 7.6, .6, 1.2, .72, { fierce: true }); bg.pal = dm; dm.pal = bg
  mk('lastri', 'Bu Lastri', who('warung', 0), STALL.x, STALL.z - .85, 0, .6, { job: 'jaga' }); mk('rudi', 'Pak Rudi', who('bapak', 0), 3.35, -.1, PI, .3, { job: 'duduk' }); mk('eko', 'Mas Eko', who('ojol', 0), 6.4, -1.9, -2.6, .45); mk('nadia', 'Nadia', who('wisata', 0), 1.3, 1.1, 2.4, .15); mk('gilang', 'Gilang', who('tongkrong', 9), -2.4, -3, .4, .88, { fierce: true })
  mk('tio', 'Mas Tio', who('ojol', 5), -9.6, -12, PI, .62, { job: 'jalan', leg: 1, fierce: true }); mk('seno', 'Pak Seno', who('bapak', 7), 9.6, -12, 0, .4, { job: 'jalan', leg: 3 }); const ibu = mk('yanti', 'Bu Yanti', who('wisata', 6), -1.6, -1.2, 1.1, .35), kid = castLook('bocah', 3); const ucil = mk('ucil', 'Ucil', kid, -.9, -1.5, .7, .1); ibu.pal = null
  const friends = new Map<Actor, Actor>([[bg, dm], [dm, bg], [ibu, ucil]])
  // the pipe on his back is there for all to see, before anybody asks for it
  orang.cak.tag = stowed(orang.cak.p, 'pipe')

  const me = new Cast(castLook(PLAYER)); scene.add(me.g)
  const hero = new Player(me, space, yard.h, yard.collide), rig = new Rig(cam, space, yard.h, []), snd = new Sound(); hero.put(START.x, START.z, START.a); rig.yaw = START.a + PI; me.onStep = (_, hard) => snd.step(hard, 'hard'); hero.onLand = k => { rig.bump(k); snd.thud(k) }

  await step('Asah gerakan'); warmFight(); warmWeapons(); const lapak = new Lapak(), botol = new Botol(rng), papan = new Papan(), daerah = new Daerah(), pad = new Pad(el), ray = (o: THREE.Vector3, d: THREE.Vector3, m: number) => space.ray(o, d, m), posts: XZ[] = [POST], none: XZ[] = []
  const help: Help = { stall: a => (a === orang.lastri ? STALL : null), friend: (a, b) => friends.get(a) === b, pocket: a => (a === orang.cak ? 'pipe' : a === orang.lastri ? 'broom' : null), posts: (x, z, r) => (hypot(x - POST.x, z - POST.z) < r + .5 ? posts : none) }
  const combat = new Combat(yard, folk, bus, ray, rng, help), pistol = new Pistol(combat, yard, folk, (o, d, m) => botol.ray(o, d, ray(o, d, m)), rng, scene), view = new FightView(combat, scene, { lying: true, worn: true }); pistol.muzzle = view.muzzle; folk.busy = a => !!combat.has(a)?.down; const vantage = new Vantage(combat, yard, ray)

  /* ---- what the rules report ---- */
  const far = (x: number, z: number, n: string) => clamp(1.15 - hypot(x - cam.position.x, z - cam.position.z) / (n === 'shot' ? 110 : 26), .08, 1); let frame = 0, blowAt = 0, blowNo = 0, kalah = 0, mode = 'tenang', wave = 0, slow = false, kejut = 0
  const sync = { blows: 0, same: 0, other: 0, gapMean: 0, gapWorst: 0, list: [] as { who: string; arm: string; move: string; frames: number; gap: number; d: number }[] }, due = new Map<Person, { frame: number; q: Fighter | null; f: Fighter; d: number }>(), arrived = new Map<Person, number>()
  combat.onNoise = (n, x, z, k, how, who) => { heard.set(n, (heard.get(n) ?? 0) + 1); snd.fight.play(n, k, far(x, z, n), 0, how, who?.p.look) }; combat.onJolt = (k, x, z, lift) => { rig.bump(k * (x || z ? 1 : .8), x, z, lift); kejut = max(kejut, k) }; combat.onMoney = () => { }
  combat.onHit = (f, q, pain, shock) => { if (due.get(f.p)?.frame !== frame) due.set(f.p, { frame, q, f, d: q ? hypot(q.x - f.x, q.z - f.z) : 0 }); if (f.me && !q) { const W = ARSENAL[f.hand], near = hypot(f.x - POST.x, f.z - POST.z) < 2.4; if (near) { const t = combat.t - blowAt; papan.add(f.move === 'kick' ? 'Tendangan' : W.name, shock, pain, t, f.heavy); shown = 4; $('#post').innerHTML = `${f.move === 'kick' ? 'Tendangan' : W.name}${f.heavy ? ', berat' : ''}<b>${papan.word(shock)}</b>Dorongan <span>${Math.round(shock * 100)}</span><br>Sakit <span>${Math.round(pain * 100)}</span><br>Sampai <span>${t.toFixed(2).replace('.', ',')} detik</span>` } } }
  combat.onBeaten = b => { kalah = 1e-3; $('#down').innerHTML = `Kamu tumbang.<br>Bangun ${b.hours} jam lagi, dompet lebih tipis.`; $('#down').classList.add('on') }; combat.onMedic = () => note('Ada yang menelepon ambulans.'); pistol.onBullet = (a, b, d) => { if (!botol.shot(a, b, d)) return false; bunyi(snd, 'glass', 1, far(b.x, b.z, '')); return true }
  view.on = (p, e) => { if (e.t === 'thud' && p !== me) return; if (e.t === 'contact') arrived.set(p, frame) }
  let shown = 0; const notes = $('#note'); const note = (t: string) => { const p = document.createElement('p'); p.textContent = t; notes.append(p); while (notes.children.length > 3) notes.firstChild!.remove(); setTimeout(() => p.remove(), 3600) }
  const bubs = Array.from({ length: 5 }, () => { const d = document.createElement('div'); d.className = 'bub'; document.body.append(d); return { d, a: null as Actor | null, t: 0 } }), W3 = v3()
  bus.on(e => { if (e.t === 'note') note(e.text); if (e.t === 'shout') { let b = bubs.find(q => q.a === e.who) ?? bubs[0]; if (b.a !== e.who) for (const q of bubs) if (q.t < b.t) b = q; b.a = e.who; b.t = 2.6; b.d.textContent = e.text } })

  /* ---- situations ---- */
  const DUEL = ['gilang', 'cak', 'tio']; let turn = 0; const spotted = (d: number, a: number) => { const q = { x: hero.x + sin(hero.me.heading + a) * d, z: hero.z + cos(hero.me.heading + a) * d }; yard.collide(q, .35); return q }
  function reset(keep = false) {
    const had = keep ? combat.bag.map(b => b.id) : [], hand = keep ? combat.me.hand : 'fists', am = keep ? { ...combat.ammo } : { in: 0, spare: 0 }; view.clear(); combat.reset(); for (const w of folk.all) { folk.put(w); w.brave = mode === 'panas' && w.fierce ? w.angry : w.calm; if (w.job === 'jalan') w.leg = w === orang.tio ? 1 : 3 } hero.put(START.x, START.z, START.a); rig.yaw = START.a + PI; rig.pitch = .15; rig.snap(); botol.reset(); for (const w of lapak.wares) { w.back = 0; w.g.visible = true } take = null; kalah = 0; $('#down').classList.remove('on'); due.clear(); for (const id of had) if (id !== hand) combat.give(id); if (hand !== 'fists') combat.give(hand); else combat.me.hand = 'fists'; Object.assign(combat.ammo, am); me.lookYaw = null; for (const b of bubs) { b.t = 0; b.d.style.opacity = '0' }; tagged()
  }
  /** Cak Birun shows his pipe until FightView takes over with what the rules say he has. */
  const tagged = () => { const w = orang.cak, f = combat.has(w); if (w.tag) w.tag.visible = !f && !view.get(w.p) }
  function start(s: string) {
    if (s === 'tenang' || s === 'panas') { mode = s; for (const w of folk.all) w.brave = s === 'panas' && w.fierce ? w.angry : w.calm; wave = .6; if (s === 'tenang') for (const f of [...combat.folk]) if (f.role === 'fight') f.anger = 0 }
    else if (s === 'ulang') { mode = 'tenang'; reset(); papan.clear() }
    else if (s === 'satu' || s === 'tiga') { mode = 'tenang'; reset(true); const ids = s === 'satu' ? [DUEL[turn++ % 3]] : DUEL; hero.put(-1, 2.2, PI); rig.yaw = 2 * PI; rig.snap(); ids.forEach((id, i) => { const w = orang[id], q = spotted(3.4, (i - (ids.length - 1) / 2) * .8); folk.put(w, { ...q, a: atan2(hero.x - q.x, hero.z - q.z) }); if (w.p.sit) w.p.sit = 0; combat.provoke(w) }); note(s === 'satu' ? `${orang[ids[0]].nama} mau bicara. Pakai tangan.` : 'Tiga orang. Punggungmu ke tembok, jangan ke mereka.') }
    else return false; press(); return state()
  }
  /** Angry street: up to four at a time, one after another. */
  function director(dt: number) {
    if (mode !== 'panas' || kalah || (wave -= dt) > 0) return; wave = 1.1; let n = 0; for (const f of combat.folk) if (f.role === 'fight' && f.foe === combat.me) n++; if (n >= 3) return
    let b: Warga | null = null, d = 99; for (const w of folk.all) { if (!w.fierce || w.by) continue; const e = hypot(w.x - hero.x, w.z - hero.z); if (e < d) { d = e; b = w } } if (b) combat.provoke(b)
  }

  /* ---- keys, mouse, buttons ---- */
  const keys = new Set<string>(); let locked = false, loose = false, take: { w: Ware; t: number } | null = null; pad.caught = () => locked || loose
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space' && !pad.guard && combat.me.act === 'free' && !combat.aiming && !kalah) hero.jump(); if (e.code === 'KeyH') document.body.classList.toggle('clean') }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); pad.drop() })
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === el; if (!locked) pad.drop() }); el.addEventListener('mousedown', () => { snd.start(); if (!locked) try { void (el.requestPointerLock() as unknown as Promise<void>)?.catch?.(() => { loose = true }) } catch { loose = true } }); el.addEventListener('mousemove', e => { if (locked || loose) rig.turn(e.movementX * .0029, e.movementY * .0023) }); addEventListener('wheel', e => rig.zoom(e.deltaY * .004), { passive: true })
  const btn = (box: HTMLElement, text: string, f: () => void, on?: () => boolean) => { const b = document.createElement('button'); b.textContent = text; b.type = 'button'; b.addEventListener('click', () => { snd.start(); f(); press(); b.blur() }); box.append(b); if (on) pressed.push([b, on]); return b }, pressed: [HTMLElement, () => boolean][] = [], press = () => { for (const [b, on] of pressed) b.setAttribute('aria-pressed', String(on())) }
  const box = (t: string) => { const d = document.createElement('div'), h = document.createElement('h2'); h.textContent = t; d.append(h); $('#menu').append(d); return d }
  const dark = () => { const h = sky.time % 24; return h < 5.5 || h > 18 }
  { const a = box('Waktu'); btn(a, 'Siang', () => { sky.time = 15.4 }, () => !dark()); btn(a, 'Malam', () => { sky.time = 20.6 }, dark); const b = box('Warga'); btn(b, 'Tenang', () => start('tenang'), () => mode === 'tenang'); btn(b, 'Marah', () => start('panas'), () => mode === 'panas'); const c = box('Lawan'); btn(c, 'Satu lawan satu', () => start('satu')); btn(c, 'Tiga lawan satu', () => start('tiga')); btn(c, 'Ulang dari awal', () => start('ulang')); const d = box('Bantu lihat'); btn(d, 'Gerak lambat', () => { slow = !slow }, () => slow); btn(d, 'Lihat area kena', () => daerah.show(!daerah.on), () => daerah.on); btn(d, 'Suara', () => { snd.muted = !snd.muted }, () => !snd.muted); btn(d, 'Tombol', () => { $('#keys').hidden = !$('#keys').hidden }, () => !$('#keys').hidden) }
  /** Puts it in the hand, with rounds when it is the pistol. */
  function give(id: WeaponId) { const m = combat.me; if (m.down) return false; if (id === 'fists') return m.hand === 'fists' || combat.hold('fists'); if (m.hand === id) { if (id === 'pistol') pistol.load(8); return true } if (combat.bag.some(b => b.id === id)) return combat.hold(id); combat.give(id); if (id === 'pistol') pistol.load(8); return true }
  const armBtn = new Map<WeaponId, HTMLElement>(); for (const id of WEAPON_IDS) { const b = btn($('#arms'), '', () => give(id), () => combat.me.hand === id); b.append(weaponIcon(id, 92)); b.title = ARSENAL[id].name; b.setAttribute('aria-label', ARSENAL[id].name); armBtn.set(id, b) }
  const icons = new Map<string, HTMLCanvasElement>(), icon = (id: WeaponId, off: boolean) => { const k = id + off; let c = icons.get(k); if (!c) icons.set(k, (c = weaponIcon(id, 108, off))); return c }, ringEl = $('#me .ring'), bars = [$('#me .breath b'), $('#me .body b')]; let wasHud = '', wasHint = ''
  function hud() {
    const m = combat.me, off = m.hand === 'pistol' ? !combat.ammo.in : m.wear > .7, k = `${m.hand}|${off}|${combat.ammo.in}|${combat.ammo.spare}|${Math.round(m.wear * 50)}|${Math.round(m.breath * 60)}|${Math.round(m.body * 60)}`; if (k !== wasHud) { const same = wasHud.startsWith(`${m.hand}|${off}|`); wasHud = k; if (!same) { ringEl.replaceChildren(icon(m.hand, off)); $('#arm').textContent = ARSENAL[m.hand].name; press() } ringEl.style.setProperty('--w', m.hand === 'pistol' ? String(combat.ammo.in / GUN.mag) : String(1 - m.wear)); $('#load').textContent = m.hand === 'pistol' ? `${combat.ammo.in} peluru, cadangan ${combat.ammo.spare}` : m.hand === 'fists' ? 'tidak bisa habis' : m.wear > .7 ? 'sudah retak' : m.wear > .02 ? `awet ${Math.round((1 - m.wear) * 100)}%` : 'masih bagus'; bars[0].style.transform = `scaleX(${clamp(m.breath / lerp(.6, 1, combat.fit.stamina))})`; bars[1].style.transform = `scaleX(${clamp(m.body)})` }
    const w = lapak.near(hero), l = combat.closest(hero, 1.5), h = kalah || m.act !== 'free' ? '' : w ? `<kbd>G</kbd>Ambil ${ARSENAL[w.id].name.toLowerCase()}` : l ? `<kbd>G</kbd>Ambil ${l.id === 'money' ? 'uang receh' : ARSENAL[l.id].name.toLowerCase()}` : m.hand === 'pistol' && !combat.ammo.in && combat.ammo.spare ? '<kbd>R</kbd>Isi peluru' : ''; if (h !== wasHint) { wasHint = h; if (h) $('#hint').innerHTML = h; $('#hint').classList.toggle('on', !!h) }
  }

  /* ---- one frame ---- */
  const now: Now = { hour: 15, rain: 0, player: { x: 0, z: 0, heading: 0, speed: 0, ride: null, person: me } }, others: { x: number; z: number; r: number }[] = [], dir = v3(), head = v3(), area = { square: 0, food: .25, kampung: .5, orchard: 0, field: 0, traffic: .12 }, idle = { f: 0, s: 0, run: false, jog: false }, A = v3(), B = v3(), H = v3(), best = v3(); let T = 0, lift = 0, fixed: { p: number[]; t: number[] } | null = null, fps = 60
  /** Closest distance between the striking hand, foot or weapon and the trunk of the one who was hit, measured on the drawn bones. */
  function gapOf(f: Fighter, q: Fighter) {
    const b = view.get(f.p), J = q.p.bones; if (!b) return NaN; f.p.g.updateMatrixWorld(true); q.p.g.updateMatrixWorld(true); let g = 9; const test = (p: THREE.Vector3, r: number) => { for (const [i, j, w] of [[0, 1, .13], [1, 2, .15], [2, 3, .14], [3, 4, .09], [4, 4, .1], [5, 6, .05], [8, 9, .05], [6, 7, .045], [9, 10, .045]]) { A.setFromMatrixPosition(J[i].matrixWorld); B.setFromMatrixPosition(J[j].matrixWorld).sub(A); const t = clamp(H.copy(p).sub(A).dot(B) / (B.lengthSq() || 1)), d = H.copy(A).addScaledVector(B, t).distanceTo(p) - w - r; if (d < g) { g = d; best.copy(p) } } H.set(0, .12, .01).applyMatrix4(J[4].matrixWorld); const d = H.distanceTo(p) - .1 - r; if (d < g) { g = d; best.copy(p) } }
    const m = f.move, P = v3(); if (b.held && b.held.id !== 'pistol') for (let s = 0; s <= 30; s++) test(b.held.at((b.held.reach * s) / 30, P), b.held.id === 'helmet' ? (s > 14 ? .11 : .01) : .02); else if (m === 'kick') for (const i of [14, 15, 12, 13, 17, 18]) test(P.setFromMatrixPosition(f.p.bones[i].matrixWorld), .05); else for (const i of [7, 10]) test(P.set(0, -.07, 0).applyMatrix4(f.p.bones[i].matrixWorld), .045); return g
  }
  function tick(dt: number) {
    frame++; T += dt; const f = +(keys.has('KeyW') || keys.has('ArrowUp')) - +(keys.has('KeyS') || keys.has('ArrowDown')), s = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')), m = combat.me, D = combat.drive
    if (kalah && (kalah += dt) > 3) { combat.recover(.9); view.clear(); hero.put(START.x, START.z, START.a); rig.yaw = START.a + PI; rig.snap(); kalah = 0; $('#down').classList.remove('on'); if (mode === 'panas') { mode = 'tenang'; for (const w of folk.all) w.brave = w.calm; press() } }
    pad.on = !kalah && hero.state !== 'air' && hero.state !== 'crouch'; pad.move(f, s, rig.yaw); director(dt)
    // the stall hands out its own things, after the player has bent down for them
    if (take && (take.t -= dt) <= 0) { lapak.take(take.w); const id = take.w.id; take = null; if (id === 'pistol') { combat.give(id); pistol.load(8) } else combat.give(id); combat.noise('pick', hero, .5) } if (pad.pick && !take && m.act === 'free') { const w = lapak.near(hero); if (w) { pad.pick = false; combat.stoop(); take = { w, t: .42 }; m.heading = atan2(w.x - hero.x, w.z - hero.z) } } if (take && m.act !== 'busy') take = null
    const P = now.player; P.x = hero.x; P.z = hero.z; P.heading = me.heading; P.speed = hero.speed; now.hour = sky.time % 24; combat.update(dt, now, pad); if (m.blow !== blowNo) { blowNo = m.blow; blowAt = combat.t - m.t }
    if (D.own) { hero.x = D.x; hero.z = D.z; hero.y = 0; me.heading = D.heading; me.g.position.set(D.x, 0, D.z); me.g.rotation.y = D.heading; hero.speed = max(0, m.vx * sin(D.heading) + m.vz * cos(D.heading)); me.speed = D.v; me.lookYaw = null; me.update(dt) }
    else { others.length = 0; for (const a of folk.all) if (!combat.has(a)?.down) others.push({ x: a.x, z: a.z, r: .22 }); me.lookYaw = rig.yaw + PI; me.lookPitch = rig.pitch - .15; if (kalah) hero.update(dt, idle, rig.yaw, others); else hero.update(dt, { f, s, run: keys.has('ShiftLeft') || keys.has('ShiftRight'), jog: false }, rig.yaw, others) }
    cam.getWorldDirection(dir); pistol.update(dt, pad, cam.position, dir); rig.pitch -= pistol.turn.up; rig.yaw += pistol.turn.left
    folk.update(dt, hero); folk.draw(dt, T); view.update(dt, cam.position, dir); tagged()
    // proof that arm and rule agree: the arm has to arrive in the frame in which the blow was counted
    for (const [p, d] of due) { const at = arrived.get(p), n = at === undefined ? 99 : at - d.frame; if (n === 99 && frame - d.frame < 12) continue; due.delete(p); if (d.f.move === 'throw') continue; sync.blows++; if (n === 0) sync.same++; else sync.other++; const g = d.q ? gapOf(d.f, d.q) : NaN; if (d.q && n === 0) { sync.gapWorst = max(sync.gapWorst, g); sync.gapMean += (g - sync.gapMean) / sync.blows; daerah.dot(best) } if (sync.list.push({ who: d.f.me ? 'pemain' : (d.f.a as Warga | null)?.nama ?? '', arm: d.f.hand, move: d.f.move, frames: n, gap: +g.toFixed(3), d: d.q ? +d.d.toFixed(2) : 0 }) > 400) sync.list.shift() } arrived.clear()
    lapak.update(dt); botol.update(dt); daerah.update(dt, folk.all, combat); pad.clear()
    // camera: a little wider and further out in a fight, over the shoulder with the pistol, low when lying down
    const low = m.act === 'fall' || m.act === 'lie' ? .95 : m.act === 'rise' ? .4 : 0, busy = D.own || !!combat.lock, aim = smooth(0, 1, pistol.aim); lift = lerp(lift, low, 1 - Math.exp(-dt * 5)); vantage.update(dt, rig, !fixed && m.hand !== 'pistol' && !kalah); const cams = vantage.tense; kejut *= Math.exp(-dt * 9); head.set(hero.x, hero.y + 1.5 - lift + SHOULDER.height * aim, hero.z)
    if (fixed) { cam.position.fromArray(fixed.p); cam.lookAt(A.fromArray(fixed.t)); rig.snap() } else { rig.follow(dt, head, lerp(rig.dist + cams * .25, SHOULDER.dist, aim), { behind: (f || s) && !busy ? me.heading : null, speed: hero.speed, pull: f < 0 && !s ? 0 : .75, side: lerp(lerp(.3, .5, cams), SHOULDER.side, aim) }); const fov = 57 + SHOULDER.fov * aim; if (abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix() } if (kejut > .02) cam.rotateZ(sin(T * 71) * kejut * .011) }
    sky.update(dt, cam.position, H.set(0, 0, -3)); snd.update(dt, { night: sky.night, rain: 0, speed: 0, car: false, throttle: 0, area }); hud(); if (shown > 0) $('#post').classList.toggle('on', (shown -= dt) > 0)
    for (const b of bubs) { if (!b.a || b.t <= 0) continue; b.t -= dt; W3.set(b.a.x, 1.95 * b.a.p.look.height - (combat.has(b.a)?.down ? 1.2 : 0), b.a.z).project(cam); const vis = b.t > 0 && W3.z < 1, over = pistol.aim > .5 && abs(W3.x) < .3 && abs(W3.y) < .3; b.d.style.opacity = vis ? (over ? '.3' : '1') : '0'; if (vis) b.d.style.transform = `translate(${((W3.x + 1) / 2) * innerWidth}px,${((1 - W3.y) / 2) * innerHeight}px) translate(-50%,-100%)` }
  }
  const fit = () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }; addEventListener('resize', fit); fit()

  /* ---- the running game, and the same thing by hand for tests ---- */
  await step('Pagar dibuka'); let prev = performance.now(), hold = false, ms = 0; const draw = () => renderer.render(scene, cam); tick(1 / 60); draw(); hud(); press()
  const loop = (t: number) => { requestAnimationFrame(loop); const raw = (t - prev) / 1000; prev = t; if (hold) return; if (raw > 0) fps = lerp(fps, 1 / raw, .05); const a = performance.now(); tick(min(raw, .05) * (slow ? .25 : 1)); draw(); ms = lerp(ms, performance.now() - a, .1) }
  const state = () => ({
    load: loaded, fps: Math.round(fps), ms: +ms.toFixed(2), mode, night: sky.night > .5, slow, areas: daerah.on, beaten: kalah > 0, tris, calls: renderer.info.render.calls,
    me: { x: +hero.x.toFixed(2), z: +hero.z.toFixed(2), a: +me.heading.toFixed(2), hand: combat.me.hand, bag: combat.bag.map(b => b.id), ammo: { ...combat.ammo }, act: combat.me.act, move: combat.me.move, body: +combat.me.body.toFixed(2), breath: +combat.me.breath.toFixed(2), wear: +combat.me.wear.toFixed(2), lock: (combat.lock instanceof Fighter ? (combat.lock.a as Warga)?.nama : (combat.lock as Warga | null)?.nama) ?? null, aim: +pistol.aim.toFixed(2) },
    people: folk.all.map(a => { const q = combat.has(a); return { name: a.nama, x: +a.x.toFixed(2), z: +a.z.toFixed(2), kid: isChild(a.p.look), brave: a.brave, role: q?.role ?? 'free', act: q?.act ?? '', move: q?.move ?? '', hand: q?.hand ?? 'fists', body: q ? +q.body.toFixed(2) : 1, foe: q?.foe ? (q.foe.me ? 'pemain' : (q.foe.a as Warga).nama) : null, safe: !!q?.safe } }),
    loose: combat.loose.map(l => ({ id: l.id, x: +l.x.toFixed(2), z: +l.z.toFixed(2) })), bottles: botol.left, broken: botol.hits, post: papan.last.slice(), stats: { ...combat.stats, ...pistol.stats }, sync: { blows: sync.blows, sameFrame: sync.same, otherFrame: sync.other, gapMean: +sync.gapMean.toFixed(3), gapWorst: +sync.gapWorst.toFixed(3) }, sounds: Object.fromEntries(heard),
  })
  let loaded = 0
  /* one blow against somebody who stands still at exactly d metres: does the arm reach as far as the rule says? */
  const probe = (w: WeaponId, combo: number, heavy: boolean, d: number, id = 'gilang') => {
    const m = combat.me, t = orang[id], c = combat.stats; hold = true; for (const f of [...combat.folk]) combat.forget(f.a!); for (const a of folk.all) { a.by = null; if (a !== t) { a.x = 9; a.z = -17 } } view.clear(); combat.still = 99; hero.put(-2, 2, PI); rig.yaw = 2 * PI; folk.put(t, { x: -2, z: 2 - d, a: 0 }); if (w === 'fists') m.hand = 'fists'; else if (m.hand !== w) combat.give(w); const ready = () => Object.assign(m, { combo, linger: 9 }); Object.assign(m, { wear: 0, act: 'free', move: '', breath: 1, body: 1, poise: 0 }); ready()
    const pin = () => { if (m.act !== 'wind' && m.act !== 'free') return; const f = combat.has(t); t.x = m.x = hero.x = -2; t.z = 2 - d; m.z = hero.z = 2; if (f) { f.x = -2; f.z = t.z } else t.p.heading = 0; m.lunge = 0 }, go = (n: number, on = () => true) => { for (let i = 0; i < n && on(); i++) { pin(); tick(1 / 60) } }
    go(12); ready(); const n = sync.blows, b = c.blows; pad.strike = pad.struck = true; go(heavy ? 27 : 3); pad.strike = false; go(100, () => c.blows === b); tick(1 / 60); return sync.blows > n ? sync.list[sync.list.length - 1] : null }
  /** Gap in centimetres between weapon and body for d = 0.7, 0.8 ... until the rule says no. */
  const reachOf = (w: WeaponId, combo: number, heavy = false) => { const by: Record<string, number[]> = {}; for (let d = .7; d < 2.1; d += .1) { const r = probe(w, combo, heavy, d); if (r) (by[r.move] ??= []).push(Math.round(r.gap * 100)) } return by }
  /** A plain player without mouse: walks up, hits, covers now and then. For long runs. */
  const bot = (sec: number, skill = .7, until?: () => boolean) => {
    hold = true; const r = new Rng(frame + 5), m = combat.me; let next = 0, up = 0; for (let i = 0; i < sec * 60 && !kalah; i++) { keys.clear(); let b: Fighter | null = null, d = 99; for (const f of combat.folk) if (f.role === 'fight' && f.foe === m && !f.safe) { const e = hypot(f.x - hero.x, f.z - hero.z); if (e < d) { d = e; b = f } }
      pad.strike = false; pad.guard = up > 0; up -= 1 / 60; if (b) { rig.yaw = atan2(b.x - hero.x, b.z - hero.z) + PI; const W = ARSENAL[m.hand]; if (d > W.reach + .25) keys.add('KeyW'); if (b.act === 'wind' && up <= 0 && m.act === 'free' && r.chance(skill * .12)) up = .4; else if (up <= 0 && i >= next && d < W.reach + .3) { pad.strike = pad.struck = true; next = i + Math.round(r.range(12, 34)) } } tick(1 / 60); if (until?.()) break } keys.clear(); pad.drop(); draw() }
  /** Pictures of the moment of contact, side by side. */
  const strip = (L: [WeaponId, number, boolean, number][]) => { const W = 300, H = 330, cv = document.createElement('canvas'); cv.width = W * L.length; cv.height = H; const g = cv.getContext('2d')!; L.forEach(([w, c, h, d], i) => { const q = probe(w, c, h, d); cam.position.set(.7, 1.35, 2 - d / 2); cam.lookAt(-2, 1.05, 2 - d / 2); draw(); const s = min(el.width / W, el.height / H) * .72; g.drawImage(el, (el.width - W * s) / 2, (el.height - H * s) / 2, W * s, H * s, i * W, 0, W, H); g.fillStyle = '#fff'; g.font = '600 15px sans-serif'; g.fillText(q ? `${w} ${q.move} ${d} m, celah ${Math.round(q.gap * 100)} cm` : `${w} ${d} m: tidak kena`, i * W + 8, 20) }); let o = document.querySelector<HTMLImageElement>('#strip'); if (!o) { o = document.createElement('img'); o.id = 'strip'; o.style.cssText = 'position:fixed;left:0;top:0;width:100%;z-index:99'; document.body.append(o) } o.src = cv.toDataURL('image/jpeg', .85) }
  Object.assign(window, { __f: {
    /** Runs the game this many seconds, in steps of 1/60, and draws once. `each` is called before every step and ends it with false; show = false leaves out the picture. The clock of the page stands still from then on; `run()` starts it again. */
    step: (sec = 1 / 60, each?: (i: number) => void | boolean, show = true) => { hold = true; for (let i = 0, n = Math.round(sec * 60); i < n; i++) { if (each?.(i) === false) break; tick(1 / 60) } if (show) draw(); return state().me }, run: () => { hold = false; prev = performance.now() },
    state, /** Camera at p looking at t; null gives it back to the player. */ view: (p: number[] | null, t?: number[]) => { fixed = p ? { p, t: t ?? [hero.x, 1.1, hero.z] } : null; if (fixed) { cam.position.fromArray(fixed.p); cam.lookAt(v3().fromArray(fixed.t)) } draw() }, give: (id: WeaponId) => { const ok = give(id); press(); return ok }, start,
    /** 'tenang' 'panas' 'satu' 'tiga' 'ulang' */ time: (h: number) => { sky.time = h; press() }, put: (x: number, z: number, a = 0) => { hero.put(x, z, a); combat.drive.own = false; rig.yaw = a + PI; rig.pitch = .15; rig.snap() }, areas: (v: boolean) => { daerah.show(v); press() }, slow: (v: boolean) => { slow = v; press() },
    probe, reachOf, strip, bot, combat, pistol, view3: view, folk, orang, pad, hero, rig, keys, sync, papan, botol, lapak, vantage, sky, snd, scene, cam, renderer, space, yard, draw,
  } })
  loaded = Math.round(performance.now()); console.info(`gang siap: ${loaded} ms sejak halaman dibuka, ${Math.round(performance.now() - t0)} ms sejak kode jalan, ${Math.round(tris)} segitiga`); requestAnimationFrame(t => { prev = t; loop(t); document.body.classList.add('ready') })
}
boot().catch(e => { console.error(e); $('#step').textContent = 'Gagal memuat: ' + e.message })
