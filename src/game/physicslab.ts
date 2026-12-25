import * as THREE from 'three'
import { Actor as Cast, PLAYER, castLook } from '../cast'
import { Person } from '../people'
import { Player, Rig, Space } from '../player'
import { Batch, Rng, V3, clamp, lerp, smooth, v3 } from '../util'
import { Car, SPECS, carModel } from '../vehicles'
import { cabinOf, openCabin } from './cabin'
import { BANGS, Matter, type Back, type Bang, type Lender } from './crash'
import { Fighter } from './fightposes'
import type { Env, Touch } from './physics'
import { strike } from './poses'
import { NOISES, envFrom, type Kind, type Noise } from './props'
import type { Fall } from './ragdoll'
import { Rides, type Bump } from './rides'
import { Bus, type Actor, type People, type Place, type Ride, type Spot, type XZ } from './types'

// Test ground for physics.ts, props.ts, ragdoll.ts and crash.ts, with the real rides.ts and player.ts. Not part of the game.
// The part HOST shows what a game page does with `Matter`; arena.ts and the town need the same lines.
const { sin, cos, hypot, abs, min, max, PI } = Math, wrap = (a: number) => a - PI * 2 * Math.round(a / (PI * 2)), $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!

/* ------------------------------------------------------------------ *
 *  THE YARD: everything is a block or a slope. Wheels read `h`, the   *
 *  rest reads the drawn triangles through Space, as in the town.      *
 * ------------------------------------------------------------------ */
/** Along x: up over `up` metres, level for `top`, down over `down`. */
type Ramp = { x: number; z0: number; z1: number; H: number; up: number; top: number; down: number }
const SLOPE: Ramp = { x: -37, z0: -26, z1: -21, H: 2, up: 10, top: 4, down: 10 }, JUMP: Ramp = { x: -8, z0: -17, z1: -12, H: 1.1, up: 6, top: .6, down: 0 }, RAMPS = [SLOPE, JUMP]
/** x0, x1, z0, z1, height */
type Block = [number, number, number, number, number]
const STAIRS: Block[] = [...[0, 1, 2, 3, 4].map(i => [-8 + i * .32, -8 + (i + 1) * .32, -26, -21, .16 * (i + 1)] as Block), [-6.4, -3.4, -26, -21, .96], ...[0, 1, 2, 3, 4].map(i => [-3.4 + i * .32, -3.4 + (i + 1) * .32, -26, -21, .16 * (5 - i)] as Block)]
const KERBS: Block[] = [[3, 6, -26, -21, .08], [9, 12, -26, -21, .15], [15, 18, -26, -21, .25]], EDGE = { x: 40, z: 28 }
const WALLS: [...Block, string][] = [[36, 36.35, -7, 7, 2.4, '#d9c7a4'], [30, 30.3, -18.5, -11, .72, '#c9d6c4'], [23, 34, -26.2, -26, 2.4, '#e3b98c'], [23, 34, -24.5, -24.3, 2.4, '#e3b98c'],
  [-EDGE.x, EDGE.x, -EDGE.z, -EDGE.z + .25, 1, '#e6a23a'], [-EDGE.x, EDGE.x, EDGE.z - .25, EDGE.z, 1, '#e6a23a'], [-EDGE.x, -EDGE.x + .25, -EDGE.z, EDGE.z, 1, '#e6a23a'], [EDGE.x - .25, EDGE.x, -EDGE.z, EDGE.z, 1, '#e6a23a']]
const rise = (r: Ramp, s: number) => (s < 0 || s > r.up + r.top + r.down ? 0 : s < r.up ? (r.H * s) / r.up : s <= r.up + r.top ? r.H : r.H * (1 - (s - r.up - r.top) / r.down)), land = () => 0
class Yard implements Place {
  g = new THREE.Group(); marks = new THREE.Group(); private solid: [number, number, number, number][] = WALLS.map(w => [w[0], w[1], w[2], w[3]])
  constructor() {
    const b = new Batch(), C = (s: string) => new THREE.Color(s), P = v3, cube = ([x0, x1, z0, z1, y]: Block, col: string, y0 = 0) => {
      const c = C(col), d = C(col).multiplyScalar(.86); b.quad(P(x0, y, z1), P(x1, y, z1), P(x1, y, z0), P(x0, y, z0), [0, 0, 1, 1], c); for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]) b.quad(P(ax, y0, az), P(bx, y0, bz), P(bx, y, bz), P(ax, y, az), [0, 0, 1, 1], d) }
    b.quad(P(-EDGE.x, 0, EDGE.z), P(EDGE.x, 0, EDGE.z), P(EDGE.x, 0, -EDGE.z), P(-EDGE.x, 0, -EDGE.z), [0, 0, EDGE.x / 4, EDGE.z / 4])
    const floor = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ map: paving(), roughness: .94 })); floor.receiveShadow = true; b.pos = []; b.nor = []; b.uv = []; b.col = []; b.idx = []
    for (const r of RAMPS) { // a kerb runs along both sides where it gets high, so nobody drives off sideways
      const pts = [[0, 0], [r.up, r.H], [r.up + r.top, r.H], [r.up + r.top + r.down, r.down ? 0 : r.H]]; for (let i = 0; i < 3; i++) { const [a, ya] = pts[i], [e, ye] = pts[i + 1]; if (e - a < .01) continue; const A = r.x + a, E = r.x + e; b.quad(P(A, ya, r.z1), P(E, ye, r.z1), P(E, ye, r.z0), P(A, ya, r.z0), [0, 0, 1, 1], C('#e8e2d2')); for (const [z, s] of [[r.z1, 1], [r.z0, -1]]) s > 0 ? b.quad(P(A, 0, z), P(E, 0, z), P(E, ye, z), P(A, ya, z), [0, 0, 1, 1], C('#c4603c')) : b.quad(P(E, 0, z), P(A, 0, z), P(A, ya, z), P(E, ye, z), [0, 0, 1, 1], C('#c4603c')) }
      const end = r.x + r.up + r.top + r.down; if (!r.down) b.quad(P(end, 0, r.z1), P(end, 0, r.z0), P(end, r.H, r.z0), P(end, r.H, r.z1), [0, 0, 1, 1], C('#a8482c')); const s0 = (.34 / r.H) * r.up, s1 = r.up + r.top + (r.down ? r.down * (1 - .34 / r.H) : 0)
      for (const z of [r.z0, r.z1 - .12]) { for (let s = s0; s < s1 - .01; s += .5) { const e = min(s + .5, s1), y0 = min(rise(r, s), rise(r, e)); cube([r.x + s, r.x + e, z, z + .12, max(rise(r, s), rise(r, e)) + .2], Math.round((s - s0) * 2) % 2 ? '#f6f1e4' : '#c4603c', y0 - .02) } this.solid.push([r.x + s0, r.x + s1, z, z + .12]) } }
    for (const s of STAIRS) cube(s, s[4] > .9 ? '#e8e2d2' : '#d8cfb9'); for (const s of KERBS) cube(s, '#e8e2d2'); for (const [x0, x1, z0, z1, y, c] of WALLS) { cube([x0, x1, z0, z1, y], c); cube([x0 - .04, x1 + .04, z0 - .04, z1 + .04, y + .07], '#4a4f4c', y) }
    const m = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 })); m.castShadow = m.receiveShadow = true; this.g.add(floor, m)
    // paint on the floor: only colour, nothing to trip over
    const flat = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material, y: number) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), mat); q.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); q.receiveShadow = true; q.renderOrder = -1; this.marks.add(q) }, mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), road = mat('#7d8284'), line = mat('#f4f0e2'); line.polygonOffsetFactor = line.polygonOffsetUnits = -2
    flat(-38, 35.8, -6.4, 6.4, road, .002); flat(-38, 38, -17.4, -11.6, road, .002); for (let x = -36; x < 34; x += 4) flat(x, x + 2, -.07, .07, line, .004); for (const z of [-6.2, 6.1, -17.3, -11.8]) flat(-38, z < -10 ? 38 : 35.8, z, z + .1, line, .004); for (let i = 0; i < 6; i++) flat(-37.4 + i * 3.7, -37.3 + i * 3.7, 19.4, 24.6, line, .004)
    const words: [string, number, number][] = [['TANJAKAN 20%', -31, -19.9], ['TANGGA', -4.9, -19.9], ['UNDAKAN 8 CM', 4.5, -19.9], ['15 CM', 10.5, -19.9], ['25 CM', 16.5, -19.9], ['GANG 1,5 M', 28.5, -22.9], ['LOMPAT', -5, -10.6], ['TEMBOK', 33.4, 7.4], ['TEMBOK RENDAH', 27, -10.6], ['MOBIL', -28.2, 25.6], ['MOTOR', -15, 25.6]], cv = document.createElement('canvas'); cv.width = 512; cv.height = 64 * words.length; const c = cv.getContext('2d')!; c.fillStyle = '#1f4a3f'; c.font = '700 44px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; words.forEach(([w], i) => c.fillText(w, 256, 64 * i + 34)); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    const wm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); words.forEach(([, x, z], i) => { const q = new THREE.PlaneGeometry(5.6, .7).rotateX(-PI / 2), u = q.attributes.uv; for (let k = 0; k < 4; k++) u.setY(k, 1 - (i + 1 - u.getY(k)) / words.length); const o = new THREE.Mesh(q, wm); o.position.set(x, .006, z); this.marks.add(o) })
  }
  /** What wheels stand on. */
  h = (x: number, z: number) => { let y = 0; for (const r of RAMPS) if (z >= r.z0 && z <= r.z1) y = max(y, rise(r, x - r.x)); if (z > -26 && z < -21) { for (const s of STAIRS) if (x >= s[0] && x <= s[1]) y = max(y, s[4]); for (const s of KERBS) if (x >= s[0] && x <= s[1]) y = max(y, s[4]) } return y }
  /** Walls seen from above, for the driving model only: people, things and wrecks take the drawn ones, so they can fly over a low wall. */
  collide = (p: XZ, r: number) => {
    let hit = false; for (const [x0, x1, z0, z1] of this.solid) { const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d = hypot(dx, dz); if (d >= r) continue; hit = true; if (d > 1e-6) { p.x += (dx / d) * (r - d); p.z += (dz / d) * (r - d); continue } const a = p.x - x0, b = x1 - p.x, c = p.z - z0, e = z1 - p.z, m = min(a, b, c, e); if (m === a) p.x = x0 - r; else if (m === b) p.x = x1 + r; else if (m === c) p.z = z0 - r; else p.z = z1 + r }
    const X = EDGE.x - .25 - r, Z = EDGE.z - .25 - r; if (abs(p.x) > X) { p.x = Math.sign(p.x) * X; hit = true } if (abs(p.z) > Z) { p.z = Math.sign(p.z) * Z; hit = true } return hit // the outer wall has only one side
  }
  road = () => ({ d: 9 })
}
/** The wall around the yard is low, the net above it is not: nothing leaves. */
const netted = (e: Env): Env => ({ ...e, wall: (p, y, r) => { let hit = e.wall!(p, y, r); const X = EDGE.x - .25 - r, Z = EDGE.z - .25 - r; if (abs(p.x) > X) { p.x = Math.sign(p.x) * X; hit = true } if (abs(p.z) > Z) { p.z = Math.sign(p.z) * Z; hit = true } return hit } })
function net() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d')!; c.strokeStyle = 'rgba(38,66,58,.75)'; c.lineWidth = 2.4; c.beginPath(); for (const [x0, y0, x1, y1] of [[0, 0, 64, 64], [64, 0, 0, 64]]) { c.moveTo(x0, y0); c.lineTo(x1, y1) } c.stroke(); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: .8 }), post = new THREE.MeshStandardMaterial({ color: '#26423a', roughness: .7 }), rod = new THREE.CylinderGeometry(.045, .045, 3.4, 6).translate(0, 1.7, 0)
  for (const [w, x, z, a] of [[EDGE.x * 2, 0, -EDGE.z + .12, 0], [EDGE.x * 2, 0, EDGE.z - .12, 0], [EDGE.z * 2, -EDGE.x + .12, 0, PI / 2], [EDGE.z * 2, EDGE.x - .12, 0, PI / 2]]) { const q = new THREE.PlaneGeometry(w, 2.4), u = q.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w * 3, u.getY(i) * 7.2); const o = new THREE.Mesh(q, m); o.position.set(x, 2.2, z); o.rotation.y = a; g.add(o); const n = Math.round(w / 8), p = new THREE.InstancedMesh(rod, post, n + 1); for (let i = 0; i <= n; i++) p.setMatrixAt(i, new THREE.Matrix4().makeTranslation(a ? x : -w / 2 + .12 + (i * (w - .24)) / n, 0, a ? -w / 2 + .12 + (i * (w - .24)) / n : z)); g.add(p) } return g
}
/** Paving with a joint every metre: a ruler to look at. */
function paving() {
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d')!, r = new Rng(5); c.fillStyle = '#a49b86'; c.fillRect(0, 0, n, n); const s = n / 8; for (let i = 0; i < 64; i++) { const v = r.int(-7, 7); c.fillStyle = `rgb(${212 + v},${204 + v},${186 + v})`; c.fillRect((i % 8) * s + 1, (i >> 3) * s + 1, s - 2, s - 2) } for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? 'rgba(90,80,64,.07)' : 'rgba(255,250,236,.1)'; c.fillRect(r.range(0, n), r.range(0, n), 3, 2) }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
}

/* ------------------------------------------------------------------ *
 *  SOUND: short and dry, made on the spot like everything in audio.ts *
 * ------------------------------------------------------------------ */
class Knocks {
  c: AudioContext | null = null; muted = false; private out!: GainNode; private hiss!: AudioBuffer; private t = -1; private n = 0; private r = new Rng(4)
  start() { if (this.c) { void this.c.resume(); return } const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = 1.5; const soft = c.createDynamicsCompressor(); this.out.connect(soft).connect(c.destination); this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  /** k = 0..1. At most seven in a tenth of a second: a falling stack is one noise, not forty. */
  play(n: Bang, k: number) {
    const c = this.c; if (!c || this.muted || k < .02 || c.state !== 'running') return; const t = c.currentTime; if (t - this.t > .1) { this.t = t; this.n = 0 } if (++this.n > 7) return; const own = n in BANGS ? BANGS[n as keyof typeof BANGS] : null, puffs = own ? own.puff : [NOISES[n as Noise].puff], [f0, f1, len, v, type] = own ? own.tone : NOISES[n as Noise].tone, r = this.r.range(.92, 1.08)
    for (const [f, q, l, a] of puffs) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; b.type = 'bandpass'; b.frequency.value = f * r; b.Q.value = q; g.gain.setValueAtTime(a * k, t); g.gain.exponentialRampToValueAtTime(.0005, t + l); s.connect(b).connect(g).connect(this.out); s.start(t, this.r.range(0, .7), l + .03) }
    const o = c.createOscillator(), g = c.createGain(); o.type = type as OscillatorType; o.frequency.setValueAtTime((f0 as number) * r, t); o.frequency.exponentialRampToValueAtTime((f1 as number) * r, t + (len as number)); g.gain.setValueAtTime((v as number) * k, t); g.gain.exponentialRampToValueAtTime(.0005, t + (len as number)); o.connect(g).connect(this.out); o.start(t); o.stop(t + (len as number) + .02)
  }
}

/* ------------------------------------------------------------------ *
 *  LENDING: what `Matter` asks of rides.ts.             As soon as    *
 *  rides.ts has these methods itself, nothing is added here.          *
 * ------------------------------------------------------------------ */
function lending(rides: Rides): Rides & Lender {
  const R = rides as any; if (R.lend) return R; R.guide = R.gone = null; const lent = new Set<any>(), of: Map<Ride, any> = R.of, LIE = 1.22, UP = new THREE.Quaternion().setFromUnitVectors(v3(.07, -.21, .12).normalize(), v3(.03, -.03, -1).normalize()), FLAT = new THREE.Quaternion()
  const from = { x: 0, z: 0, a: 0, v: 0, dt: 0 }, press = R.press.bind(R), drive = R.drive.bind(R), mount = R.mount.bind(R), near = R.around.bind(R), park = R.park.bind(R), update = R.update.bind(R)
  R.lend = (r: Ride) => { const m = of.get(r); if (!m || lent.has(m)) return; const { x, z, heading } = r; if (!m.awake) R.wake(m); r.x = x; r.z = z; r.heading = heading; m.settle = m.tip = m.ox = m.oz = m.oa = 0; m.fell = m.loose = false; m.moved = true; lent.add(m); R.dirty = true }
  R.regain = (r: Ride, s: Back) => {
    const m = of.get(r); if (!m || !lent.delete(m)) return; r.x = m.sx = m.px = m.qx = s.x; r.z = m.sz = m.pz = m.qz = s.z; r.heading = m.sa = s.heading; r.speed = s.speed; m.lean.set(s.lean); r.lean = s.lean; m.acc = m.lock = m.trap = 0; m.dip.set(0); m.roll.set(0); m.heave.set(0); R.hs(m); m.tip = s.lying ? Math.sign(s.lean) * LIE : 0; m.fell = s.lying; m.stand = r.driver || s.lying ? 0 : 1; R.dirty = true
    if (s.still && !r.driver) { R.rest(m); return } m.vx = s.vx; m.vz = s.vz; m.om = s.om; m.wob = max(m.wob, s.wob); m.settle = r.driver ? 0 : 1 }
  R.unseat = (r: Ride) => { const m = of.get(r); r.driver = null; r.on = false; if (m) m.on = 1; if (R.riding === r) R.riding = null }
  // put() leaves an awake one drawn at the old place and a fallen one on its side
  R.put = (r: Ride, at: Spot) => { const m = of.get(r); if (!m) return; R.gone?.(r); const i = R.slack.indexOf(m); if (i >= 0) R.slack.splice(i, 1); R.unwall(m); r.x = at.x; r.z = at.z; r.heading = at.a; m.moved = true; m.fell = false; m.tip = m.settle = m.acc = m.st = m.hill = m.turn = m.thr = m.clock = 0; m.side = 1; m.dip.set(0); m.roll.set(0); m.heave.set(0); if (!r.car) { m.lean.set(r.driver ? 0 : -.1); r.lean = m.lean.x; m.stand = r.driver ? 0 : 1 } if (r.driver) R.wake(m); else R.rest(m) }
  R.jolt = (r: Ride, dx: number, dz: number, turn = 0) => { const m = of.get(r); if (!m || !(m.awake || m.loose)) return; m.vx += dx; m.vz += dz; m.om += turn }
  // wedged between two others it would be pushed out over metres in one frame: at most 3 m/s on top of its own speed
  const shove = R.shove.bind(R); R.shove = (q: any, dx: number, dz: number) => { const k = min(1, .08 / (hypot(dx, dz) || 1)), y = yard.h(q.r.x, q.r.z); if (!shove(q, dx * k, dz * k)) return false; if (yard.h(q.r.x, q.r.z) - y < .36) return true; q.r.x -= dx * k; q.r.z -= dz * k; R.circles(q); q.fixed = true; q.vx = q.vz = 0; return false }
  const fall = R.fall.bind(R); R.fall = (dt: number) => { const L = R.slack.map((m: any) => [m, m.r.x, m.r.z, yard.h(m.r.x, m.r.z)]); fall(dt); for (const [m, x, z, y] of L) if (yard.h(m.r.x, m.r.z) - y > .36) { m.r.x = x; m.r.z = z; m.vx = m.vz = 0; R.circles(m); R.hs(m); if (m.loose) R.show(m, 0); else R.rest(m) } }
  R.press = (m: any, o: unknown) => { const any = press(m, o), r = m.r, dx = r.x - from.x, dz = r.z - from.z, d = hypot(dx, dz), most = (max(from.v, hypot(m.vx, m.vz)) + 3) * from.dt + .01; if (from.dt && d > most) { const k = most / d; r.x = from.x + dx * k; r.z = from.z + dz * k } const da = r.heading - from.a, turn = (abs(m.om) + 2) * from.dt + .01; if (from.dt && abs(da) > turn) r.heading = from.a + Math.sign(da) * turn; return any }
  // out of a wall at once, but the picture follows gently
  const relax = R.relax.bind(R); R.relax = (m: any) => { const r = m.r, { x, z } = r, ok = relax(m), d = hypot(x - r.x, z - r.z); if (ok) { if (d > .12 && hypot(r.x - m.sx, r.z - m.sz) > d) { m.ox += x - r.x; m.oz += z - r.z } } else { r.x = x; r.z = z } return ok }
  // a wedged one is put where there is room, but not on the other side of a wall
  const release = R.free.bind(R); R.free = (m: any, far?: number) => { const r = m.r, { x, z, heading } = r, { ox, oz, oa } = m; release(m, far); const d = hypot(r.x - x, r.z - z), n = Math.ceil(d / .2); let out = false; for (let i = 1; i < n; i++) if (!yard.collide({ x: lerp(x, r.x, i / n), z: lerp(z, r.z, i / n) }, .06)) out = true; else if (out) { r.x = m.sx = x; r.z = m.sz = z; r.heading = m.sa = heading; m.ox = ox; m.oz = oz; m.oa = oa; return } }
  const forget = R.forget.bind(R); R.forget = (r: Ride) => { R.gone?.(r); forget(r) }
  R.drive = (r: Ride, i: unknown, dt: number, o?: unknown) => { if (R.guide) i = R.guide(r, i); if (lent.has(of.get(r))) return; from.x = r.x; from.z = r.z; from.a = r.heading; from.v = abs(r.speed); from.dt = dt; drive(r, i, dt, o); from.dt = 0; if (R.spare?.(r, from.x, from.z, from.a)) { const m = of.get(r); r.x = m.sx = from.x; r.z = m.sz = from.z; r.heading = m.sa = from.a; m.vx = m.vz = m.om = r.speed = 0; R.show(m, 0) } }; R.mount = (r: Ride, p: Person, player = true) => !lent.has(of.get(r)) && mount(r, p, player); R.around = (m: unknown) => { near(m); for (const q of R.near) if (lent.has(q)) q.fixed = true }; R.park = (m: unknown, dt: number) => { if (!lent.has(m)) park(m, dt) }
  R.update = (dt: number, n: unknown) => { update(dt, n); if (dt > 0) for (const m of lent) { const r = m.r, t = m.kit, q = Math.exp(-dt * 9); m.lean.x = r.lean; R.hs(m); R.circles(m); if (t) { m.dip.x = t.frame.rotation.x *= q; m.heave.x = t.frame.position.y *= q; m.st *= q; t.bars.rotation.y = t.fork.rotation.y = -m.st; t.front.rotation.x += (r.speed * dt) / m.k.R; t.stand.quaternion.slerpQuaternions(UP, FLAT, smooth(0, 1, m.stand)); if (r.driver) R.pose(m, r.driver, dt) } if (r === R.riding) R.lookAt(m, 1 - Math.exp(-3.2 * dt)) } }
  return R
}

/* ------------------------------------------------------------------ *
 *  PICTURE                                                            *
 * ------------------------------------------------------------------ */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }); renderer.setPixelRatio(min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; $('#app').append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(57, 1, .1, 400), sun = new THREE.DirectionalLight('#ffe9c4', 3.1), yard = new Yard(); scene.add(yard.g, yard.marks, net(), sun, sun.target, new THREE.HemisphereLight('#cfe4f6', '#a39070', 1.15)); scene.fog = new THREE.Fog('#dfe9ea', 60, 190)
{ // sky, and the same sky in paint and glass
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256; const c = cv.getContext('2d')!, g = c.createLinearGradient(0, 0, 0, 256); for (const [k, s] of [[0, '#3f86cf'], [.3, '#8bbbe2'], [.49, '#e9ecdf'], [.5, '#b9b48f'], [1, '#8d8262']] as const) g.addColorStop(k, s); c.fillStyle = g; c.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; scene.background = t; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; scene.environmentIntensity = .55; pm.dispose()
  const grass = new THREE.Mesh(new THREE.CircleGeometry(190, 40).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#9fb36a', roughness: 1 })); grass.position.y = -.06; grass.receiveShadow = true; scene.add(grass)
}
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0004

/* ------------------------------------------------------------------ *
 *  HOST: who is there, and what happens each frame                    *
 * ------------------------------------------------------------------ */
yard.g.updateMatrixWorld(true); const space = new Space(yard.g, new Set(), new Set(), new Set(), land), base = netted(envFrom(space, () => false, land)), snd = new Knocks(), bus = new Bus()
Person.ground = (x, z, near) => { const g = space.floor(x, z, near + .4); return g > -.6 ? g : 0 }; Person.eye = cam.position
const models = Object.fromEntries(Object.keys(SPECS).map(k => [k, carModel(k)])), rides = lending(new Rides(scene, yard, bus)), PAINT: Record<string, string> = { hatch: '#d8453a', mpv: '#e9ebea', sedan: '#2f5f95', angkot: '#2f8f7a', juragan: '#e0a92a' }, NAMES: Record<string, string> = { hatch: 'Kutilang', mpv: 'Arisan', sedan: 'Pejabat', angkot: 'Angkot', juragan: 'Juragan' }
const homes = new Map<Ride, Spot>(), byName = Object.fromEntries(Object.keys(NAMES).map((k, i) => { const c = new Car(models[k], PAINT[k]), at: Spot = { x: -35.5 + i * 3.7, z: 22, a: PI }; c.heading = at.a; c.pose(at.x, at.z, yard.h, 0); scene.add(c.g); const r = rides.addCar(c, { name: NAMES[k], owner: 'player' }); homes.set(r, at); return [k, r] })) as Record<string, Ride>
{ const at: Spot[] = [{ x: -15.8, z: 22, a: PI }, { x: -14.2, z: 22, a: PI }], n = rides.all.length; rides.parkScooters(at, 23); rides.all.slice(n).forEach((r, i) => { r.owner = 'player'; homes.set(r, at[i]) }) } const bikes = rides.all.filter(r => !r.car)

/** Somebody of the yard. `way`: corners to walk along; without it they stay where they are. */
type Man = Actor & { home: Spot; way: XZ[]; i: number; pace: number; mate: number; /** a scene decides what they do */ act: ((m: Man, dt: number) => void) | null }
const LAPS: XZ[] = [{ x: -31, z: 11.2 }, { x: 30, z: 11.2 }, { x: 30, z: 14.6 }, { x: -31, z: 14.6 }], kid = castLook('bocah', 900)
const folk: Man[] = [], anew = (p: Person) => new Cast(p.look), person = (p: Person, x: number, z: number, a: number, o: Partial<Man> = {}) => { p.heading = a; p.g.position.set(x, 0, z); p.g.rotation.y = a; scene.add(p.g); folk.push({ p, x, z, v: 0, by: null, brave: .5, home: { x, z, a }, way: [], i: 0, pace: 1.35, mate: -1, act: null, ...o }) }
person(new Cast(castLook('warung')), 15.2, 21.6, PI); person(new Cast(castLook('tongkrong')), 14.4, 18.2, .3); person(new Cast(castLook('bapak')), -8.8, 9.4, 1.4, { mate: 3 }); person(new Cast(castLook('ojol')), -7.8, 9.6, -1.7, { mate: 2 })
person(new Cast(castLook('wisata')), 6, 11.2, PI / 2, { way: LAPS, i: 1 }); person(new Cast(kid), 6.4, 12, PI / 2, { way: LAPS.map(q => ({ x: q.x, z: q.z + .8 })), i: 1, pace: 1.35 }); person(new Cast(castLook('jawara')), 20, 14.6, -PI / 2, { way: LAPS, i: 3, pace: 1.2 }); person(new Cast(castLook('tongkrong', 3)), -20, 14.6, -PI / 2, { way: LAPS, i: 3, pace: 1.55 })

const me = new Cast(castLook(PLAYER)); scene.add(me.g)
const START: Spot = { x: -11, z: 16.5, a: PI }, hero = new Player(me, space, land, () => false), rig = new Rig(cam, space, land, []), pos: XZ = { x: START.x, z: START.z }, self: Actor = { p: me, x: 0, z: 0, v: 0, by: 'player', brave: 1 }; hero.onLand = k => { rig.bump(k); if (k > .3) snd.play('badan', k * .5) }
let driving: Ride | null = null, sim = 0
const eye: XZ = { x: START.x, z: START.z }, manOf = new Map<Person, Man>(folk.map(m => [m.p, m])), heard = (x: number, z: number) => clamp(1.15 - hypot(x - focus.x, z - focus.z) / 40), focus = v3(START.x, 1.4, START.z)
/** Vehicles that a scene drives. */
type Bot = { r: Ride; v: number; stop: boolean; /** seconds from now on until it brakes by itself */ until: number; /** steers about */ wild?: number }; const bots: Bot[] = [], flash: { x: number; y: number; z: number; t: number; k: number; who: keyof typeof TINT }[] = []; let hits = 0
/** Both sides of a crash report it; it is counted once. */
const seen = (x: number, y: number, z: number, k: number, who: keyof typeof TINT) => { if (flash.some(e => !e.t && hypot(e.x - x, e.y - y, e.z - z) < .02)) return; hits++; flash.push({ x, y, z, t: 0, k, who }); if (flash.length > 24) flash.shift() }
// vehicles must find the same walls as the driving model does, or the two hand them to and fro
const people: People = { near: () => folk, take: (a, by) => { if (a.by) return false; a.by = by; (a as Man).act = null; return true }, give: a => { a.by = null }, add: () => { throw new Error('nobody new in the yard') }, remove: () => { } }
const matter = new Matter({
  scene, ground: base, road: { ...base, wall: (p, y, r) => { const a = yard.collide(p, r); return base.wall!(p, y, r) || a } }, rides, people, hero, eye, mine: () => driving, off: () => { driving = null },
  up: p => { const m = manOf.get(p); if (m) { m.x = p.g.position.x; m.z = p.g.position.z; m.v = 0 } return true }, sound: (n, k) => snd.play(n, k), shake: k => rig.bump(k), seen,
  knock: k => { if (k.what !== 'ground' && k.dv > 1.5) for (const b of bots) if (b.r === k.ride || b.r === k.other) b.stop = true },
}), { crash, dolls, props } = matter
/** One of the yard goes down without a vehicle. */
const fall = (m: Man, f: Fall) => { people.take(m, 'jatuh'); return matter.fall(m.p, f, m) }

const keys = new Set<string>(), others: Bump[] = [], cost = { now: 0, avg: 0, peak: 0, t: 0 }
function stroll(m: Man, dt: number) {
  const q = m.way[m.i % m.way.length]; if (!q) { m.v = max(0, m.v - 5 * dt); if (hypot(m.home.x - m.x, m.home.z - m.z) > .25 && !script.name) { walkTo(m, m.home, dt); return } m.p.heading += wrap(m.home.a - m.p.heading) * min(1, dt * 4); return } if (hypot(q.x - m.x, q.z - m.z) < .5) m.i = (m.i + 1) % m.way.length; walkTo(m, q, dt)
}
function walkTo(m: Man, q: XZ, dt: number, pace = m.pace) {
  let dx = q.x - m.x, dz = q.z - m.z; const L = hypot(dx, dz) || 1; dx /= L; dz /= L; let side = 0, slow = 1; for (const o of [...folk, self]) { if (o === m || (o as Man).p === m.p) continue; const ex = o.x - m.x, ez = o.z - m.z, e = hypot(ex, ez), f = ex * dx + ez * dz; if (e > 1.5 || f < .1) continue; side += (ex * dz - ez * dx > 0 ? -1 : 1) * (1.5 - e); if (e < .6) slow = .3 }
  for (const r of rides.all) { const ex = r.x - m.x, ez = r.z - m.z, f = ex * dx + ez * dz, l = ex * dz - ez * dx; if (f > 0 && f < 4 && abs(l) < 1.6) { side += (l > 0 ? -1 : 1) * 1.2; if (abs(r.speed) > 1.5 && f < 3) slow = 0 } }
  m.p.heading += clamp(wrap(Math.atan2(dx + dz * side, dz - dx * side) - m.p.heading), -4 * dt, 4 * dt); m.v += clamp(pace * slow - m.v, -5 * dt, 3 * dt); m.x += sin(m.p.heading) * m.v * dt; m.z += cos(m.p.heading) * m.v * dt; space.push(m, 0, .27)
}
/** People fidget by chance, and who falls starts from the pose they are in: the same dice after every reset, so that a scene repeats itself exactly. */
let dice = new Rng(1); const dicey = (f: () => void) => { const was = Math.random; Math.random = () => dice.next(); try { f() } finally { Math.random = was } }, tick = (dt: number) => dicey(() => slice(dt))
/** One slice of time. */
function slice(dt: number) {
  sim += dt; step = dt; const f = +(keys.has('KeyW') || keys.has('ArrowUp')) - +(keys.has('KeyS') || keys.has('ArrowDown')), s = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')), run = keys.has('ShiftLeft') || keys.has('ShiftRight')
  while (script.todo.length && script.todo[0][0] <= sim - script.t0) script.todo.shift()![1]()
  // 1. the player
  const lying = matter.begin(); others.length = 0; if (!driving) { rides.bodies(hero.x, hero.z, 4, others as { x: number; z: number; r: number }[]); props.solids(hero.x, hero.z, 3, others); for (const m of folk) if (!matter.falling(m.p) && !m.p.sit) others.push({ x: m.x, z: m.z, r: .22 }) }
  if (lying) { /* matter moves them */ } else if (driving) rides.drive(driving, { f, s, brake: keys.has('Space') }, dt); else { me.lookYaw = hero.busy ? null : rig.yaw + PI; me.lookPitch = rig.pitch - .15; hero.update(dt, { f, s, run, jog: false }, rig.yaw, others) }
  // 2. whoever a scene has put behind the wheel
  for (const b of bots) { if (!b.r.driver) continue; if ((b.until -= dt) < 0) b.stop = true; rides.drive(b.r, { f: b.stop ? 0 : clamp((min(b.v, crash.care(b.r).max) - b.r.speed) * 1.5, -1, 1), s: b.wild ?? 0, brake: b.stop && abs(b.r.speed) > .1 }, dt) }
  // 3. people on foot
  for (const m of folk) { if (matter.falling(m.p) || m.p.sit) continue; if (m.act) m.act(m, dt); else stroll(m, dt) }
  rides.update(dt, { rain: 0, player: eye }); for (const r of rides.all) if (r.car) cabinOf(r.car)?.update(dt, { steer: r.car.st, speed: r.speed, player: null, night: 0 })
  for (const m of folk) { if (matter.falling(m.p) || m.p.sit) continue; const g = m.p.g, y = base.ground(m.x, m.z, g.position.y + .45); g.position.set(m.x, abs(g.position.y - y) > .6 ? y : lerp(g.position.y, y, 1 - Math.exp(-dt * 14)), m.z); g.rotation.y = m.p.heading; m.p.speed = m.v; m.p.update(dt, m.mate >= 0 && !m.act && !matter.falling(folk[m.mate].p)); m.act?.(m, 0) }
  // 4. physics, once everybody has moved
  pos.x = driving ? driving.x : hero.x; pos.z = driving ? driving.z : hero.z; if (script.name) { eye.x = focus.x; eye.z = focus.z } else { eye.x = pos.x; eye.z = pos.z }
  const t0 = performance.now(); matter.update(dt); cost.now = performance.now() - t0; cost.avg = lerp(cost.avg, cost.now, .08); cost.peak = max(cost.peak, cost.now)
}

/* ------------------------------------------------------------------ *
 *  TOUCHES: every point that carries a push, drawn where the picture  *
 *  has it. The number on the screen is the number of dots.            *
 * ------------------------------------------------------------------ */
const DOTS = 420, dots = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.032), new THREE.MeshBasicMaterial({ depthTest: false, toneMapped: false, transparent: true }), DOTS), sticks = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, toneMapped: false, transparent: true })), rings = new THREE.InstancedMesh(new THREE.RingGeometry(.82, 1, 28), new THREE.MeshBasicMaterial({ color: '#fff6df', depthTest: false, toneMapped: false, transparent: true, side: THREE.DoubleSide }), 24), TINT = { benda: new THREE.Color('#ffd23f'), mobil: new THREE.Color('#ff5a3c'), orang: new THREE.Color('#3fd0ff') }
dots.setColorAt(0, TINT.benda); for (const o of [dots, sticks, rings]) { o.frustumCulled = false; o.renderOrder = 20; o.visible = false; scene.add(o) } dots.count = rings.count = 0; const SP = new Float32Array(DOTS * 6), SC = new Float32Array(DOTS * 6); sticks.geometry.setAttribute('position', new THREE.BufferAttribute(SP, 3)); sticks.geometry.setAttribute('color', new THREE.BufferAttribute(SC, 3))
const M4 = new THREE.Matrix4(), count = { benda: 0, mobil: 0, orang: 0, all: 0 }; let tint = TINT.benda
const dot = (t: Touch) => { const i = count.all++; if (i >= DOTS) return; const k = clamp(.7 + t.push / 9000, .7, 2); M4.makeScale(k, k, k).setPosition(t.x, t.y, t.z); dots.setMatrixAt(i, M4); dots.setColorAt(i, tint); const L = .1 + min(.5, t.push / 5000); SP.set([t.x, t.y, t.z, t.x + t.nx * L, t.y + t.ny * L, t.z + t.nz * L], i * 6); for (let e = 0; e < 2; e++) SC.set([tint.r, tint.g, tint.b], i * 6 + e * 3) }
const spotted = (e: XZ & { y: number }) => { for (let i = 0; i < min(count.all, DOTS); i++) if (hypot(SP[i * 6] - e.x, SP[i * 6 + 1] - e.y, SP[i * 6 + 2] - e.z) < .3) return true; return false }
function touches(dt: number) {
  count.all = 0; tint = TINT.benda; props.phys.touching(dot); count.benda = count.all; tint = TINT.mobil; crash.touching(dot); count.mobil = count.all - count.benda; tint = TINT.orang; dolls.touching(dot); count.orang = count.all - count.benda - count.mobil
  for (const e of flash) if (!e.t && !spotted(e)) { tint = TINT[e.who]; dot({ x: e.x, y: e.y, z: e.z, nx: 0, ny: 1, nz: 0, push: e.k * 9000 }); count[e.who]++ } // a blow shorter than one step: they are apart again, but the picture shows them touching
  dots.visible = sticks.visible = rings.visible = st.touch; for (const e of flash) e.t += dt; while (flash.length && flash[0].t > .35) flash.shift(); if (!st.touch) return; const n = min(count.all, DOTS); dots.count = n; dots.instanceMatrix.needsUpdate = true; dots.instanceColor!.needsUpdate = true; sticks.geometry.setDrawRange(0, n * 2); sticks.geometry.attributes.position.needsUpdate = sticks.geometry.attributes.color.needsUpdate = true
  flash.forEach((e, i) => { const k = (.1 + .5 * e.k) * (.35 + smooth(0, .35, e.t)); M4.makeRotationFromQuaternion(cam.quaternion).scale(T3.set(k, k, k)).setPosition(e.x, e.y, e.z); rings.setMatrixAt(i, M4) }); rings.count = flash.length; rings.instanceMatrix.needsUpdate = true
}
const T3 = v3()

/* ------------------------------------------------------------------ *
 *  SCENES: each one starts from a clean yard, so it always runs the   *
 *  same way.                                                          *
 * ------------------------------------------------------------------ */
type Shot = { x: number; z: number; y?: number; yaw: number; pitch: number; dist: number; /** once this one is past the middle, the picture goes along with it */ on?: Ride }
const script: { name: string; t0: number; todo: [number, () => void][]; shot: Shot | null } = { name: '', t0: 0, todo: [], shot: null }, later = (t: number, f: () => void) => { script.todo.push([t, f]); script.todo.sort((a, b) => a[0] - b[0]) }
/** Loose things of the yard. */
function furnish() {
  props.row('motor', { x: -3, z: 21, a: PI }, 10, .88); props.row('kursi', { x: 7.6, z: 20, a: PI }, 6, .72); props.add('bangku', { x: 7, z: 22.2, a: 0 }); props.add('bangku', { x: 8.4, z: 22.3, a: .1 })
  // fruit stall
  props.add('gerobak', { x: 14.6, z: 20, a: 0 }); for (let i = 0; i < 4; i++) props.stack('peti', { x: 16.6 + (i % 2) * .62, z: 19 + (i >> 1) * .5, a: .02 * i }, i < 2 ? 3 : 2); props.stack('peti', { x: 12.7, z: 19, a: PI / 2 }, 2); props.stack('peti', { x: 12.7, z: 19.7, a: PI / 2 }, 1); props.add('papan', { x: 13.4, z: 17.6, a: .2 }); props.add('galon', { x: 16.4, z: 20.7 }); props.add('gas', { x: 12.8, z: 20.6 }); props.add('gas', { x: 12.5, z: 20.9 }); props.add('tong', { x: 18.4, z: 20.2 }, 0)
  props.stack('kardus', { x: 22.4, z: 20 }, 5); props.stack('kardus', { x: 23, z: 20.1, a: .1 }, 4); props.stack('kardus', { x: 22.7, z: 20.6, a: -.1 }, 3); props.stack('peti', { x: 24.4, z: 20.2 }, 5); for (let i = 0; i < 4; i++) props.add('pot', { x: 26.4 + i * .8, z: 20 }); props.add('helm', { x: 26, z: 21.4 }, 0); props.add('helm', { x: 26.5, z: 21.6 }, 1); props.add('tong', { x: 30, z: 20 }, 1)
  for (const x of [-24, -12, 14, 24]) for (const z of [-7, 7]) props.add('cone', { x, z }); props.stack('kardus', { x: 28.5, z: -25.6 }, 3); props.add('galon', { x: 31, z: -24.9 }); props.add('cone', { x: -9.4, z: -11.4 }); props.add('cone', { x: -9.4, z: -17.6 })
}
const reset = () => { dice = new Rng(1); dicey(clean) }
function clean() {
  script.name = ''; script.todo.length = 0; script.shot = null; bots.length = flash.length = hits = 0; script.t0 = sim = 0; if (driving) off(true); matter.clear(); for (const r of rides.all) { if (r.car) cabinOf(r.car)?.close(); if (r.driver) rides.unseat(r); r.driver = null; rides.put(r, homes.get(r)!) }
  for (const m of folk) { const old = m.p, p = (m.p = anew(old)); dolls.stop(old); strike(old, null, 0); for (const l of [manOf, fighters]) l.delete(old); old.g.removeFromParent(); old.g.traverse(o => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose() }); manOf.set(p, m); scene.add(p.g); m.x = m.home.x; m.z = m.home.z; m.v = 0; m.act = m.by = null; m.i = m.way.length ? (m.home.a > 0 ? 1 : 3) : 0; p.heading = m.home.a; p.g.position.set(m.x, 0, m.z); p.g.rotation.set(0, m.home.a, 0); p.reset() }
  scene.add(me.g); me.sit = 0; hero.hidden = false; me.g.rotation.set(0, START.a, 0); hero.put(START.x, START.z, START.a); pos.x = START.x; pos.z = START.z; rig.yaw = START.a + PI; rig.pitch = .24; rig.dist = 4.6; rig.snap(); furnish()
}
const fighters = new Map<Person, Fighter>()
/** Puts a vehicle on the road, already rolling, with somebody at the wheel. */
function go(r: Ride, x: number, z: number, a: number, v: number, until = 99, who?: Man) {
  rides.put(r, { x, z, a }); if (r.car) rides.mount(r, openCabin(r.car, { seed: 3 + r.id }).driver!, false); else { const m = who!; m.act = null; m.x = x; m.z = z; m.p.g.position.set(x - cos(a) * .5, 0, z + sin(a) * .5); m.p.g.rotation.set(0, a, 0); rides.mount(r, m.p, false); for (let i = 0; i < 20; i++) rides.drive(r, { f: 0, s: 0, brake: true }, .05) }
  rides.lend(r); rides.regain(r, { x, z, heading: a, vx: sin(a) * v, vz: cos(a) * v, om: 0, speed: v, lean: 0, still: false, lying: false, wob: 0 }); const b: Bot = { r, v, stop: v === 0, until }, i = bots.findIndex(q => q.r === r); if (i >= 0) bots.splice(i, 1); bots.push(b); return b
}
const { hatch, mpv, sedan, angkot, juragan: pickup } = byName, E = PI / 2, body = (m: Man) => m.p.bones
/** Walks up, pushes with both hands; `then` runs in the frame in which the hands are on the other one's chest. */
function shove(m: Man, v: Man, wait: number, then: (dx: number, dz: number, at: V3) => void) {
  let t = -wait, done = false; m.act = (_, dt) => {
    const dx = sin(m.p.heading), dz = cos(m.p.heading); if (dt) { t += dt; m.v = max(0, m.v - 4 * dt); return } if (t < 0) return; strike(m.p, t < 1.15 ? 'shove' : '', step); if (done || t > .5) return; m.p.g.updateMatrixWorld(true); v.p.g.updateMatrixWorld(true); const c = body(v)[2].getWorldPosition(v3()), h = body(m)[7].getWorldPosition(v3()).add(body(m)[10].getWorldPosition(T3)).multiplyScalar(.5)
    if ((c.x - h.x) * dx + (c.z - h.z) * dz > .19 || t < .15) return; done = true; h.addScaledVector(T3.set(dx, 0, dz), .07); snd.play('badan', .5 * heard(h.x, h.z)); seen(h.x, h.y, h.z, .5, 'orang'); then(dx, dz, h)
  }
}
/** Time slice of this frame, for poses that a scene plays. */
let step = 1 / 60
const SCENES: Record<string, [string, () => Shot]> = {
  depan: ['Tabrak depan', () => { go(hatch, -15, .3, E, 12); go(mpv, 15, -.35, -E, 12); return { x: 0, z: 0, y: .9, yaw: .5, pitch: .24, dist: 8.5 } }],
  samping: ['Tabrak samping', () => { go(pickup, -17, 0, E, 13); go(sedan, 4, 8.6, PI, 6); return { x: 4.5, z: .5, y: .9, yaw: .75, pitch: .32, dist: 10 } }],
  lompat: ['Lompat', () => { go(hatch, -29, -13.6, E, 16.5, 2.6); go(bikes[0], -25, -16, E, 15.5, 2.5, folk[6]); return { x: 1.5, z: -14.5, y: 1.2, yaw: .42, pitch: .16, dist: 11.5, on: hatch } }],
  jatuh: ['Jatuh dari motor', () => { go(bikes[0], 12, -15.4, E, 11, 99, folk[6]); go(bikes[1], 5, -12.7, E, 10.5, 99, folk[7]); later(1.15, () => { if (bikes[1].driver) crash.slide(bikes[1], 1) }); return { x: 27.5, z: -13.8, y: .8, yaw: .3, pitch: .28, dist: 13 } }],
  dorong: ['Dorong orang', () => {
    const pairs: [number, number, number, number, number][] = [[2, 3, -5, 2.2, 1.1], [0, 1, -.8, 2.6, 2.5], [6, 7, 3.6, 1.8, 3.9]]; pairs.forEach(([a, b, x, z, t], k) => { const m = folk[a], v = folk[b]; for (const [q, X, A] of [[m, x, E], [v, x + .8, -E]] as const) { q.x = X; q.z = z; q.v = 0; q.p.heading = A; q.p.g.position.set(X, 0, z); q.p.g.rotation.y = A; q.p.reset(); q.act = () => { } }
      shove(m, v, t, (dx, dz, at) => { if (!k) { let w = 0; v.act = (_, dt) => { if (dt) { w += dt; const s = 1.5 * smooth(.75, .1, w); v.x += dx * s * dt; v.z += dz * s * dt; v.v = 0 } else strike(v.p, w < 1.45 ? 'shoved' : '', step) }; return } const s = k > 1 ? 3.1 : 1.9; fall(v, { v: { x: dx * s, y: .4, z: dz * s }, spin: { x: dz * s * .7, y: 0, z: -dx * s * .7 }, at, push: { x: dx * 2.4, y: .2, z: dz * 2.4 }, tone: k > 1 ? .6 : 1, down: .8 }) }) })
    props.row('kursi', { x: 1.55, z: 2.6, a: -E }, 4, .56); props.add('tong', { x: 6.6, z: 1.5 }, 2); props.stack('kardus', { x: 6.7, z: 2.1 }, 4); props.stack('kardus', { x: 7.1, z: 1.6 }, 3); return { x: .9, z: 2, y: .9, yaw: .1, pitch: .2, dist: 9.8 } }],
  domino: ['Domino motor', () => {
    const m = folk[7]; m.x = 2.05; m.z = 20.95; m.p.heading = -E; m.p.g.position.set(m.x, 0, m.z); m.p.g.rotation.y = -E; m.p.reset(); let f = fighters.get(m.p); if (!f) fighters.set(m.p, (f = new Fighter(m.p))); f.reset(); const F = f; let t = 0, went = false; F.on = e => { if (e.t !== 'contact') return; const d = 1.6, x = m.x, z = m.z, far = props.strike(x, .72, z, -1, 0, 0, d, 150, m.p); if (far < d) { F.land(.9); seen(x - far, .72, z, .8, 'benda') } else F.miss() }
    m.act = (_, dt) => { if (dt) { t += dt; if (t > 1 && !went) { went = true; F.do('kick') } return } F.range = .8; F.update(step); m.x += F.step.x; m.z += F.step.z }; return { x: -2.2, z: 20.6, y: .6, yaw: PI - .38, pitch: .3, dist: 8.2 } }],
  kardus: ['Tumpukan kardus', () => { for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) props.stack('kardus', { x: 5 + r * .5, z: -1.25 + i * .5 + r * .25, a: E }, 5 - r); go(hatch, -14, 0, E, 11.5, 1.6); return { x: 7.5, z: 0, y: .8, yaw: .7, pitch: .32, dist: 11 } }],
  hujan: ['Hujani barang', () => { const all: Kind[] = ['kursi', 'bangku', 'cone', 'tong', 'peti', 'gas', 'galon', 'pot', 'papan', 'helm', 'kardus', 'kardus'], q = new Rng(8); for (let i = 0; i < 60; i++) later(.3 + i * .055, () => { const a = i * 2.4, d = 3.4 * Math.sqrt(((i * 7) % 60) / 60), t = props.add(all[i % 12], { x: sin(a) * d, z: cos(a) * d, a: q.range(0, 6), y: 6.5 + q.range(0, 1.5) }, i); if (t?.body) props.phys.toss(t.body, 0, -2, 0, q.range(-4, 4), q.range(-4, 4), q.range(-4, 4)) }); return { x: 0, z: 0, y: 1.2, yaw: .5, pitch: .3, dist: 9.5 } }],
}
function play(name: string) { const s = SCENES[name]; if (!s) return false; reset(); script.name = name; script.t0 = sim; const h = (script.shot = s[1]()); focus.set(h.x, h.y ?? 1, h.z); rig.yaw = h.yaw; rig.pitch = h.pitch; rig.dist = h.dist; rig.snap(); refresh(); return true }

/* ------------------------------------------------------------------ *
 *  HANDS ON                                                           *
 * ------------------------------------------------------------------ */
const st = { rate: 1, touch: false, paused: false }
function off(force = false) { const r = driving; if (!r) return; const at = rides.dismount(r, force); if (!at) return; if (r.car) cabinOf(r.car)?.close(); driving = null; hero.hidden = false; scene.add(me.g); me.sit = 0; hero.put(at.x, at.z, at.a) }
function use() { snd.start(); if (matter.floored || hero.busy) return; if (driving) { off(); return } const r = rides.nearest(hero.x, hero.z, 1.6); if (!r || r.driver || crash.holds(r)) return; const i = bots.findIndex(b => b.r === r); if (i >= 0) bots.splice(i, 1); if (!rides.mount(r, me)) return; driving = r; if (r.car) openCabin(r.car, { driver: me }) }
const free = () => { if (script.shot) { script.shot = null; script.name = ''; rig.snap(); rig.yaw = (driving ? driving.heading : me.heading) + PI; rig.pitch = .2; rig.dist = 4.6; refresh() } }, names = Object.keys(SCENES)
const ACT: Record<string, () => void> = { KeyE: use, KeyX: () => { st.rate = st.rate === 1 ? .25 : st.rate === .25 ? .1 : 1 }, KeyK: () => { st.touch = !st.touch }, KeyR: () => { reset() }, KeyM: () => { snd.muted = !snd.muted }, KeyP: () => { st.paused = !st.paused } }; names.forEach((n, i) => (ACT['Digit' + (i + 1)] = () => { play(n) }))
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; snd.start(); keys.add(e.code); if (/^(Key[WASDE]|Arrow)/.test(e.code)) free(); if (e.code === 'Space' && !driving && !matter.floored) hero.jump(); ACT[e.code]?.(); refresh() }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
const el = renderer.domElement; let drag = false; el.addEventListener('pointerdown', e => { snd.start(); drag = true; el.setPointerCapture(e.pointerId) }); el.addEventListener('pointerup', () => { drag = false }); el.addEventListener('pointermove', e => { if (drag) rig.turn(e.movementX * .005, e.movementY * .004) }); el.addEventListener('wheel', e => { e.preventDefault(); rig.dist = clamp(rig.dist + e.deltaY * .006, 1.7, 26) }, { passive: false })
const marks: (() => void)[] = [], refresh = () => marks.forEach(f => f()), button = (box: string, text: () => string, is: () => boolean | null, act: () => void) => { const b = document.createElement('button'); b.onclick = () => { snd.start(); act(); b.blur(); refresh() }; $(box).append(b); marks.push(() => { b.textContent = text(); const v = is(); if (v !== null) b.setAttribute('aria-pressed', String(v)) }) }
names.forEach((n, i) => button('#scenes', () => `${i + 1} ${SCENES[n][0]}`, () => script.name === n, () => play(n))); button('#tools', () => (st.rate === 1 ? 'X Gerak lambat' : `X Gerak lambat ${st.rate === .25 ? '1/4' : '1/10'}`), () => st.rate < 1, ACT.KeyX); button('#tools', () => 'K Lihat sentuhan', () => st.touch, ACT.KeyK); button('#tools', () => 'R Ulang dari awal', () => null, ACT.KeyR); button('#tools', () => 'M Suara', () => !snd.muted, ACT.KeyM)

const said = new Map<string, string>(), say = (id: string, t: string) => { if (said.get(id) === t) return; said.set(id, t); $(id).textContent = t }, num = (v: number, d = 2) => v.toFixed(d).replace('.', ','); let fps = 60, uiT = 0
const awake = () => { let k = 0, o = 0; for (const r of rides.all) if (crash.holds(r)) k++; for (const r of dolls.list) if (!r.asleep) o++; return { benda: props.phys.stats.awake, orang: o, kendaraan: k } }
/** Numbers that belong to a picture change in the same frame as the picture; the clockwork ones four times a second. */
function readout(dt: number) {
  const a = awake(); say('#n-awake', String(a.benda + a.orang + a.kendaraan)); say('#n-kinds', `${a.benda} benda, ${a.orang} orang, ${a.kendaraan} kendaraan`); say('#n-touch', String(count.all)); say('#n-hits', String(hits)); cost.t += dt
  if ((uiT -= dt) < 0) { uiT = .25; say('#n-ms', num(cost.avg)); say('#n-peak', num(cost.peak)); if (cost.t > 2) { cost.t = 0; cost.peak = cost.now } say('#n-fix', String(props.phys.stats.fixes + crash.stats.fixes)); say('#n-fps', String(Math.round(fps))); const r = driving ? null : matter.floored || script.shot ? null : rides.nearest(hero.x, hero.z, 1.6); say('#hint', driving ? `${Math.round(abs(driving.speed) * 3.6)} km/jam   E turun   Spasi rem tangan` : r ? `E naik ${r.name}` : '') }
}
let fixed: { p: number[]; t: number[] } | null = null; const head = v3(), aim = v3()
/** Camera, sun and one picture. */
function draw(dt: number) {
  const h = script.shot, r = driving, V = rides.view, sp = r ? abs(r.speed) : hero.speed; if (h) focus.x = h.on ? max(h.x, h.on.x) : h.x; else { const y = r ? r.g.position.y : matter.floored ? me.g.position.y - .3 : hero.y; focus.set(pos.x, y + (r ? V.height : 1.45), pos.z) } head.copy(focus)
  if (fixed) { cam.position.fromArray(fixed.p); cam.lookAt(aim.fromArray(fixed.t)); rig.snap() } else if (h) rig.follow(dt, head, rig.dist, { behind: null, speed: 0, pull: 0, side: 0 }); else if (r) rig.follow(dt, head, rig.dist + V.dist - 3.4, { behind: sp > 2 && !drag ? r.heading + (r.speed > -1 ? 0 : PI) : null, speed: sp, pull: 1.9, side: 0, round: true }); else rig.follow(dt, head, rig.dist, { behind: keys.size && !drag ? me.heading : null, speed: hero.speed, pull: .75, side: .3 })
  cam.updateMatrixWorld(); const c = fixed ? aim : focus; sun.target.position.set(Math.round(c.x / 2) * 2, 0, Math.round(c.z / 2) * 2); sun.position.copy(sun.target.position).add(T3.set(-17, 32, 14)); touches(dt); readout(dt); renderer.render(scene, cam)
}
const fit = () => { renderer.setSize(innerWidth || 1280, innerHeight || 720); cam.aspect = (innerWidth || 1280) / (innerHeight || 720); cam.updateProjectionMatrix() }; addEventListener('resize', fit)

/* ---- start ---- */
fit(); reset(); tick(1 / 60); draw(1 / 60); refresh(); document.body.classList.add('ready'); const loaded = Math.round(performance.now()); say('#n-load', num(loaded / 1000, 1)); let prev = performance.now()
renderer.setAnimationLoop(now => { const raw = max(0, (now - prev) / 1000); prev = now; if (raw > 0) fps = lerp(fps, 1 / raw, .06); if (st.paused) return; const dt = min(raw, .05); if (dt > 0) tick(dt * st.rate); draw(dt) })

/* ---- for checks ---- */
/** Runs every scene, then `n` rounds of all seven vehicles driving about at random, without drawing, and says where a rule was broken. Takes a few seconds. */
function audit(n = 6, sec = 14, first = 0) {
  const was = st.paused, out: Record<string, unknown>[] = [], dt = 1 / 60, small = folk.find(m => m.p.look.kid)!, look = (name: string, prepare: () => void, each?: (i: number, N: number) => void) => {
    prepare(); const bad: string[] = [], N = Math.round(sec / dt), ms: number[] = []; let vThing = 0, vBody = 0, most = 0, rest: number | null = null; const last = new Map<object, V3>(), hop = (o: object, p: V3, i: number, what: string) => { const q = last.get(o); if (!q) { last.set(o, p.clone()); return } const d = q.distanceTo(p); if (d > 26 * dt + .12) say(i, `${what} pindah ${near(d)} m ke ${spot(p)}`); q.copy(p) }; const say = (i: number, w: string) => { if (bad.length < 8) bad.push(`${near(i * dt)} s: ${w}`) }, spot = (p: { x: number; y: number; z: number }) => `${near(p.x)} ${near(p.y)} ${near(p.z)}`, inWall = (x: number, y: number, z: number) => abs(x) > EDGE.x - .2 || abs(z) > EDGE.z - .2 || WALLS.some(w => x > w[0] && x < w[1] && z > w[2] && z < w[3] && y < w[4])
    for (let i = 0; i < N || (rest === null && i < N + 12 / dt); i++) { // twelve more seconds for whatever is still settling
      each?.(i, N); tick(dt); ms.push(cost.now); const a = awake(); most = max(most, a.benda); if (a.benda + a.orang + a.kendaraan) rest = null; else rest ??= near(i * dt)
      for (const t of props.things) { const b = t.body; if (!b) continue; vThing = max(vThing, b.speed); if (!(b.speed <= 25.01)) say(i, `${t.kind} ${b.speed} m/s`); if (b.y < -.02) say(i, `${t.kind} di bawah tanah ${near(b.y, 3)}`); if (inWall(b.x, b.y, b.z)) say(i, `${t.kind} di dalam tembok ${spot(b)}`) }
      for (const r of dolls.list) { const p = r.at; if (r.p.look.kid) say(i, 'anak kecil jatuh'); vBody = max(vBody, hypot(r.vx, r.vy, r.vz)); if (p.y < yard.h(p.x, p.z) - .06) say(i, `orang di bawah tanah ${near(p.y - yard.h(p.x, p.z), 3)} ${spot(p)} ${r.phase}`); if (inWall(p.x, p.y, p.z)) say(i, `orang di dalam tembok ${spot(p)} ${r.phase}`) }
      for (const m of folk) hop(m, m.p.bones[0].getWorldPosition(T3), i, `orang ${folk.indexOf(m)} ${dolls.get(m.p)?.phase ?? (m.p.sit ? 'naik' : 'jalan')}`)
      for (const r of rides.all) { const g = r.g.position, c = cos(r.heading), s = sin(r.heading), dx = small.x - r.x, dz = small.z - r.z; if (g.y < -.35) say(i, `${r.name} di bawah tanah`); hop(r, g, i, r.name); const o = r.car ? 0 : -.35 * sin(r.lean); if (!crash.holds(r) && inWall(g.x + c * o, g.y, g.z - s * o)) say(i, `${r.name} di dalam tembok ${spot(g)} ${crash.get(r)?.mode}`); if (abs(r.speed) > .4 && abs(dx * s + dz * c) < (r.car ? 2 : .9) && abs(dx * c - dz * s) < (r.car ? .8 : .3) && g.y < 1) say(i, `${r.name} kena anak kecil, ${near(r.speed)} m/s`) }
    }
    if (rest === null) { for (const t of props.things) if (t.body?.awake) bad.push(`masih bangun: ${t.kind} ${spot(t.body)} ${near(t.body.speed, 3)} m/s ${near(t.body.spin, 3)} rad/s`); for (const r of dolls.list) if (!r.asleep) bad.push(`masih bangun: orang ${r.phase} ${spot(r.at)}`); for (const r of rides.all) if (crash.holds(r)) bad.push(`masih bangun: ${r.name} ${crash.get(r)!.mode} ${near(crash.get(r)!.speed, 3)} m/s`) }
    ms.sort((a, b) => a - b); const mean = ms.reduce((a, b) => a + b, 0) / ms.length; out.push({ name, bad, fixes: props.phys.stats.fixes + crash.stats.fixes, fast: near(max(vThing, vBody), 1), awake: most, rest, ms: near(mean, 3), p99: near(ms[Math.floor(ms.length * .99)], 2) })
  }
  st.paused = true; if (!first) for (const s of names) look(s, () => play(s)); for (let k = first || 1; k < (first || 1) + n; k++) {
    const q = new Rng(k * 101), men = [2, 3, 6, 7], turn = new Map<Ride, number>(); look(`acak ${k}`, () => { reset(); script.name = 'acak'; rides.all.forEach((r, i) => { let x = 0, z = 0; do { x = q.range(-34, 28); z = q.range(-17, 13) } while (hypot(x - small.x, z - small.z) < 7 || [-2.6, 2.6].some(e => yard.h(x + e, z) + yard.h(x, z + e) > 0) || bots.some(b => hypot(b.r.x - x, b.r.z - z) < 5)); go(r, x, z, q.range(0, 6.28), q.range(7, 17), 99, folk[men[i - 5]]) }); for (let i = 0; i < 25; i++) props.add((['peti', 'kardus', 'pot', 'tong', 'kursi'] as Kind[])[i % 5], { x: q.range(-20, 20), z: q.range(-9, 9), a: q.range(0, 6) }, i) },
      (i, N) => { for (const b of bots) { if (q.chance(.03)) turn.set(b.r, q.range(-1, 1)); b.wild = turn.get(b.r) ?? 0; b.stop = i > N * .6 || (b.stop && !q.chance(.01)) } })
  } reset(); refresh(); st.paused = was; return out
}
const near = (n: number, d = 2) => +n.toFixed(d)
Object.assign(window, { __p: {
  /** Runs `sec` seconds in steps of 1/60 without waiting, draws once and leaves the clock standing; `play()` lets it run again. */
  step(sec = 1 / 60) { st.paused = true; const n = max(1, Math.round(sec * 60)), dt = 1 / 60; for (let i = 0; i < n; i++) { tick(dt); if (i < n - 1) for (const e of flash) e.t += dt } uiT = 0; draw(dt); return this.state() }, play() { st.paused = false; prev = performance.now() },
  state: () => { const a = awake(); return { t: near(sim), scene: script.name, sceneT: near(sim - script.t0), paused: st.paused, rate: st.rate, awake: a, contacts: { ...count }, shown: st.touch ? dots.count : 0, hits, fixes: props.phys.stats.fixes + crash.stats.fixes, ms: near(cost.avg, 3), msNow: near(cost.now, 3), peak: near(cost.peak, 3), fps: Math.round(fps), loaded, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, things: props.things.length, player: { x: near(pos.x), z: near(pos.z), state: matter.floored ? 'jatuh' : hero.state, driving: driving?.name ?? null }, vehicles: rides.all.map(r => ({ name: r.name, x: near(r.x), y: near(r.g.position.y), z: near(r.z), speed: near(r.speed), lean: near(r.lean), held: crash.get(r)?.held ? crash.get(r)!.mode : '', driver: !!r.driver })), people: folk.map((m, i) => { const g = m.p.g.getWorldPosition(T3); return { i, kid: !!m.p.look.kid, x: near(g.x), y: near(g.y), z: near(g.z), is: dolls.get(m.p)?.phase ?? (m.p.sit ? 'naik' : 'jalan') } }) } },
  view(p: number[] | null, t?: number[]) { fixed = p ? { p, t: t ?? [0, 1, 0] } : null; draw(1 / 60) }, scene: play, scenes: names, reset, audit, touch(on = true) { st.touch = on; refresh(); draw(1 / 60) }, slow(k = .25) { st.rate = k; refresh() }, keys, use, off, st, script, tick, draw, rides, matter, crash, dolls, props, folk, hero, me, rig, cam, renderer, space, yard, base, byName, bikes, bots, go, fall, snd, get driving() { return driving },
} })
