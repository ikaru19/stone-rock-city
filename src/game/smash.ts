import { angka } from '../kendaraan/angka'
import * as THREE from 'three'
import { Rng, clamp, lerp, v3 } from '../util'
import type { Car, Model } from '../vehicles'
import type { Fighter, Part, WeaponId } from './combat'
import type { Actor, Bus, People, Ride, XZ } from './types'
import type { Bang, Damage, Matter, Side } from './crash'
import type { Rides } from './rides'
import type { Thing } from './props'
import { Hazards, type Aftermath } from './aftermath'
import { Form } from './physics'
import { refine } from './dents'
import { patch as lamplit } from '../nightlight'
import { cabinOf, doorsOf, healDoors, leafOf, setLeaf, sheetsOf, type Door } from './cabin'

/* ------------------------------------------------------------------ *
 *  SMASH: what a fist, a boot or a pipe does to other people's        *
 *  vehicles. The sheet rocks and dents, windows crack and then fall,  *
 *  lamps die, mirrors drop, a door gets loose, hangs, and comes off.  *
 *  Parked scooters go over and take the row along (rides.ts).         *
 *                                                                     *
 *  Host: combat.help.part = smash.near, combat.onDent = smash.blow,   *
 *  and once a frame `update`, after matter and the cabins.            *
 *  Everything goes with the vehicle until `beres(ride)`.              *
 *  Car space: left is +x. Doors: 0 the driver's (right), 1 left,      *
 *  2 and 3 behind them, as in cabin.ts.                               *
 * ------------------------------------------------------------------ */
const { abs, min, max, sin, cos, atan2, hypot, PI } = Math, wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI))
export type SmashHost = {
  scene: THREE.Object3D; rides: Rides; matter: Matter; drivers: Aftermath; people: People; bus: Bus
  /** every vehicle around a point, the traffic too */ list(x: number, z: number, r: number): readonly Ride[]
  sound(n: Bang, k: number, at: XZ): void; horn(at: XZ): void; shake(k: number): void
  /** Law.broke: true when somebody in uniform sees it */ seen(r: Ride, x: number, z: number): boolean; /** Law.hit: the rider went down with it */ hit(r: Ride): void
  /** Combat.leap: out of the way of something heavy, towards (x, z) */ hop(f: Fighter, x: number, z: number): void
}
/** What one blow is worth. door, glass, lamp and mirror break at 1; dv is how deep the dent gets, in the terms of dents.ts, and wide how many metres it reaches; push: 1 sends a scooter over. */
type Tool = { door: number; glass: number; dv: number; wide: number; lamp: number; mirror: number; rock: number; push: number }
const tool = (door: number, glass: number, dv: number, wide: number, lamp: number, mirror: number, rock: number, push: number): Tool => ({ door, glass, dv, wide, lamp, mirror, rock, push })
const KICK = tool(.26, 0, 5.2, .36, 1, 0, .62, 1.35), TOOLS: Partial<Record<WeaponId, Tool>> & { fists: Tool } = { // a weapon that is not in here counts as bare hands
  fists: tool(.145, .36, 2.9, .24, .5, .5, .24, .5), bat: tool(.34, .62, 5.6, .32, 1, 1, .46, 1.2), beam: tool(.34, .7, 6, .38, 1, 1, .55, 1.4), pipe: tool(.34, .66, 5.6, .3, 1, 1, .46, 1.2), wrench: tool(.34, .8, 5.2, .26, 1, 1, .4, 1.05),
  golok: tool(.3, .5, 4.4, .24, 1, 1, .36, 1), helmet: tool(.25, .55, 4.4, .3, 1, 1, .36, 1), broom: tool(.12, .34, 2.4, .22, .5, 1, .2, .5), knife: tool(.08, .34, 2.2, .16, .5, .5, .14, .34), sandal: tool(.04, .12, 1.9, .2, .25, .34, .1, .26), pistol: tool(.16, .4, 2.9, .22, .5, .5, .2, .5),
}
/** Long enough to reach over a bonnet. */
const LONG = new Set<WeaponId>(['bat', 'beam', 'pipe', 'broom'])
/** How much a door has to take before it is loose, hangs open, and comes off. One step per blow at most, so nobody misses any of it. */
const STEPS = [.3, .64, 1], CRACK = .3
const SHARDS = ['#cfe6e2', '#eaf5f2', '#9fc2bc'] as const
const SAY = {
  owner: ['Heh! Mobilku iku!', 'Mas! Itu masih nyicil!', 'Lho, lho! Salah mobilku opo?', 'Mobilku dudu samsak, Mas!'],
  door: ['Copot tenan pintune, rek!', 'Pintunya pamit duluan.', 'Lawange copot! Lawange!', 'Wah, jadi mobil terbuka.'],
  look: ['Lho, mobile wong iku!', 'Rekam, rek. Rekam.', 'Ada masalah apa sama mobil itu?', 'Bengkel depan seneng iki.', 'Sabar, Mas. Mobil gak isa mbales.'],
  glass: ['Kacane pecah, rek!', 'Awas, beling!', 'Kaca film-nya baru itu.'],
  bike: ['Motorku! Motorku!', 'Heh! Sing nendang sopo?', 'Itu motor kreditan, Mas!'], row: ['Siji disenggol, sak deret roboh.', 'Lha kok kayak domino!', 'Tukang parkire nangis iki.'],
}
type Pane = { v: Set<number>; tris: number[]; mid: THREE.Vector3; /** door it belongs to, -1 = the body */ leaf: number }
type Fallen = { t: Thing; /** the car that is on it right now */ over: Ride | null }
type DoorState = { k: number; step: number; v: number; was: number; turn: number }
/** A place on a vehicle, in its own space, handed to combat.ts and back. */
type Hit = Part & { side: Side; lx: number; lz: number }
type Wound = {
  r: Ride; car: Car | null; doors: DoorState[]; panes: Map<string, { k: number; x: number; y: number; z: number }>; lamps: number[]; mirrors: number[]; spots: { x: number; y: number; z: number; n: number }[]
  glaze: Map<number, THREE.Mesh>; fallen: Fallen[]; /** blows so far */ n: number; push: number; pushT: number; alarm: number; roused: number; told: boolean; lost: number; /** seconds the player has been far from it */ away: number
}

/* ---- what each model is made of, worked out once ---- */
const known = new Map<Model, { panes: Map<string, Pane>; mirror: { paint: Set<number>; trim: Set<number> }[]; pieces: Map<string, Leafed> }>(); let models = 0
type Leafed = { name: string; form: Form; geo: () => THREE.BufferGeometry; mid: THREE.Vector3 }
function anatomy(m: Model) {
  let o = known.get(m); if (o) return o; const s = m.spec, W = s.W / 2, D = doorsOf(m), panes = new Map<string, Pane>(), P = m.glass.attributes.position, N = m.glass.attributes.normal, I = m.glass.index!
  for (let i = 0; i < I.count; i += 3) {
    const e = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], x = (P.getX(e[0]) + P.getX(e[1]) + P.getX(e[2])) / 3, z = (P.getZ(e[0]) + P.getZ(e[1]) + P.getZ(e[2])) / 3, nx = N.getX(e[0]), nz = N.getZ(e[0]); let id = nz > 0 ? 'F' : 'B', leaf = -1
    if (abs(nx) > abs(nz)) { let n = 0, b = 9; s.win.forEach(([a, c], j) => { const d = abs(z - (a + c) / 2) / (a - c); if (d < b) { b = d; n = j } }); id = (x > 0 ? 'L' : 'R') + n; const q = n * 2 + (x > 0 ? 1 : 0); if (q < D.length) leaf = q }
    let q = panes.get(id); if (!q) panes.set(id, (q = { v: new Set(), tris: [], mid: v3(), leaf })); for (const k of e) q.v.add(k); q.tris.push(...e)
  }
  for (const q of panes.values()) { for (const k of q.v) q.mid.add(new THREE.Vector3().fromBufferAttribute(P, k)); q.mid.divideScalar(q.v.size) }
  const far = (g: THREE.BufferGeometry, side: number) => { const o = new Set<number>(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) * side > W + .03 && p.getY(i) > s.belt - .1) o.add(i); return o }
  o = { panes, mirror: [1, -1].map(q => ({ paint: far(m.paint, q), trim: far(m.trim, q) })), pieces: new Map() }; known.set(m, o); models++; return o
}
/** The picture on a vehicle with a job, small enough to read colours from: lying on the road, a door has no picture of its own, so its corners take the colours along. */
const read = new WeakMap<THREE.Texture, Uint8ClampedArray>(), PX = 256
const dye = (t: THREE.Texture, u: number, v: number, out: THREE.Color) => { let d = read.get(t); if (!d) { const c = document.createElement('canvas'); c.width = c.height = PX; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(t.image as HTMLCanvasElement, 0, 0, PX, PX); read.set(t, (d = g.getImageData(0, 0, PX, PX).data)) } const i = (clamp(Math.floor((1 - v) * PX), 0, PX - 1) * PX + clamp(Math.floor(u * PX), 0, PX - 1)) * 4; return out.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace) }
const HUE = new THREE.Color()
/** The door as a thing of its own, for props.ts: the sheet, the frame and the card inside, already bent, without its window. */
function pieceOf(c: Car, i: number): Leafed {
  const m = c.m, skin = ((c.g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).map, A = anatomy(m), key = i + (skin?.uuid ?? ''), old = A.pieces.get(key); if (old) return old; const s = m.spec, D = doorsOf(m)[i], mid = new THREE.Vector3(D.side * (s.W / 2 - .05), s.sill + .07, (D.z0 + D.z1) / 2), name = `pintu${[...known.keys()].indexOf(m)}_${key}`, wide = (D.z0 - D.z1) / 2, tall = (s.H - .12 - mid.y) / 2
  const geo = () => {
    const L = D.look(), T = L.trim.attributes.position; let lean = 0, top = s.belt + .2, far = 0; for (let k = 0; k < T.count; k++) { const y = T.getY(k); if (y > top + .01) { top = y; far = 0 } if (y > top - .01) far = max(far, abs(T.getX(k))) } if (far) lean = clamp((s.W / 2 - far) / (top - s.belt), 0, 1) // the window leans in on the car; off it, the frame is bent back in line, or the door would lie there with its sheet in the air
    const pos: number[] = [], col: number[] = [], ix: number[] = []; const coat = skin ? refine(L.paint, .05, true) : L.paint; for (const [g, white] of [[coat, true], [L.trim, false], [L.lining, false]] as const) {
      const P = g.attributes.position, C = g.attributes.color, UV = g.attributes.uv, I = g.index!, id = new Map<number, number>(); for (let q = 0; q < I.count; q += 3) {
        const e = [I.getX(q), I.getX(q + 1), I.getX(q + 2)]; if (e.some(k => P.getX(k) * D.side > s.W / 2 + .032)) continue // the mirror goes its own way
        for (const k of e) { let n = id.get(k); if (n === undefined) { n = pos.length / 3; id.set(k, n); const x = P.getX(k), y = P.getY(k), z = P.getZ(k), low = y < s.belt + .05 ? 1 : .3, bow = (.055 * Math.exp(-((z - mid.z - .1) ** 2) * 9 - (y - .7) ** 2 * 14) + .02 * sin(z * 13 + y * 9) + .03 * ((z - mid.z) / wide) ** 2) * low; pos.push(x - mid.x - D.side * bow + (y > s.belt ? D.side * lean * (y - s.belt) : 0), y - mid.y, z - mid.z); if (white && skin) { dye(skin, UV.getX(k), UV.getY(k), HUE); col.push(HUE.r, HUE.g, HUE.b) } else if (white) col.push(1, 1, 1); else col.push(C.getX(k), C.getY(k), C.getZ(k)) } ix.push(n) } } }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setIndex(ix); o.computeVertexNormals(); return o
  }
  const made: Leafed = { name, mid, geo, form: new Form({ kg: 19, parts: [{ t: 'box', x: 0, y: tall, z: 0, w: .05, h: tall, d: wide }], grip: .5, bounce: .1 }) }; A.pieces.set(key, made); return made
}

/* ---- cracks and what is left standing in the frame: one picture, one material, one mesh per car or loose door ---- */
let WEB: THREE.MeshStandardMaterial | null = null; const PATCH = .02
function web() {
  if (WEB) return WEB; const n = 256, c = document.createElement('canvas'), r = new Rng(91); c.width = c.height = n; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); const ray = Array.from({ length: 15 }, (_, i) => ({ a: ((i + r.range(-.32, .32)) / 15) * 2 * PI, l: r.range(62, 122) })), at = (i: number, d: number) => { const q = ray[(i + 15) % 15], w = .05 * sin(d * .11 + i * 2.1); return [n / 2 + cos(q.a + w) * d, n / 2 + sin(q.a + w) * d] }
  const f = g.createRadialGradient(n / 2, n / 2, 1, n / 2, n / 2, 24); f.addColorStop(0, '#fff'); f.addColorStop(.35, '#8c8c8c'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(n / 2 - 24, n / 2 - 24, 48, 48)
  ray.forEach((q, i) => { g.beginPath(); for (let d = 4; d < q.l; d += 9) { const [x, y] = at(i, d); if (d > 4) g.lineTo(x + r.range(-1, 1), y + r.range(-1, 1)); else g.moveTo(x, y) } g.lineWidth = r.range(1.3, 2.3); g.strokeStyle = '#f2f2f2'; g.stroke() })
  for (const d of [13, 25, 40, 58, 80]) ray.forEach((q, i) => { if (r.chance(d > 50 ? .5 : .16)) return; const a = d + r.range(-4, 4); if (a > q.l) return; const [x, y] = at(i, a), [X, Y] = at(i + 1, d + r.range(-4, 4)); g.beginPath(); g.moveTo(x, y); g.lineTo((x + X) / 2 + (n / 2 - (x + X) / 2) * .06, (y + Y) / 2 + (n / 2 - (y + Y) / 2) * .06); g.lineTo(X, Y); g.lineWidth = r.range(.9, 1.7); g.strokeStyle = '#d2d2d2'; g.stroke() })
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 14, 14); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; WEB = new THREE.MeshStandardMaterial({ color: '#e6f1ee', alphaMap: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .3, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); WEB.name = 'kaca-retak'; lamplit(WEB) /* at once, or it is made twice */; return WEB
}

export class Smash {
  /** for checks */ stats = { blows: 0, dents: 0, cracked: 0, shattered: 0, lamps: 0, mirrors: 0, loose: 0, open: 0, off: 0, scooters: 0 }
  private of = new Map<THREE.Object3D, Wound>(); private rng = new Rng(733); private t = 0; private sayT = 0; private copT = 0; /** the last blow of the player on a car */ private beatT = -99; private chain = 0; private chainT = 0; private lamps: Hazards; private loud: Ride[] = []; private later: { t: number; f: () => void }[] = []; private used: string[] = []
  constructor(private h: SmashHost) {
    this.lamps = new Hazards(h.scene); const C = h.matter.crash, harm = C.onHarm, mend = C.mend.bind(C)
    C.onHarm = (b, side, lx, ly, lz, dv) => { harm?.(b, side, lx, ly, lz, dv); if (b.r.car) this.crash(b.r, side, lx, lz, dv) }
    C.mend = q => { mend(q); this.heal('g' in q ? q.g : q) } // whoever makes a car whole again, here or elsewhere, gets the doors and the glass with it
    h.rides.ajar = r => { const w = this.of.get(r.g); return !!w?.car && (w.doors.some(d => d.step > 1) || (w.panes.get('R0')?.k ?? 0) >= 1 || (w.panes.get('L0')?.k ?? 0) >= 1) }
    h.rides.onFall = (r, k, how) => { this.chain = this.t - this.chainT < .8 ? this.chain + 1 : 1; this.chainT = this.t; h.sound('motor', clamp((how === 'kena' ? .3 : .45) * (.55 + k * .6) + this.chain * .035), r); if (how === 'kena') { h.sound('seng', clamp(.2 + this.chain * .05), r); this.stats.scooters++; if (this.chain === 5) this.later.push({ t: .9, f: () => this.say(r, 'row') }) } }
  }
  /** Whole again: doors, glass, lamps, mirrors and dents, and a scooter back on its stand. For the workshop: what fell off goes with it. */
  beres(r: Ride) { this.sweep(this.of.get(r.g)?.fallen ?? []); this.h.matter.crash.mend(r); if (!r.car && !r.driver && abs(r.lean) > .5) this.h.rides.put(r, { x: r.x, z: r.z, a: r.heading }) }
  /** What is broken, for a price or a test. */
  state(r: Ride) { const w = this.of.get(r.g); return { doors: w?.doors.map(d => d.step) ?? [], panes: w ? Object.fromEntries([...w.panes].map(([k, p]) => [k, +p.k.toFixed(2)])) : {}, lamps: w?.lamps.map(k => k >= 1) ?? [], mirrors: w?.mirrors.map(k => k >= 1) ?? [], alarm: w ? w.alarm > 0 : false, fallen: w?.fallen.length ?? 0, blows: w?.n ?? 0 } }
  private dead = (r: Ride) => this.h.matter.crash.damage(r)
  /** What is missing or broken, for whoever looks the car over. `at`: metres to its left, forward and up. */
  wear(r: Ride) {
    const w = this.of.get(r.g), o: { what: 'lepas' | 'gantung' | 'kaca' | 'spion'; side: number; at: [number, number, number] }[] = []; if (!w || !r.car) return o; const S = r.car.m.spec, D = doorsOf(r.car.m), gone = D.filter((_, i) => w.doors[i]?.step >= 3)
    D.forEach((d, i) => { const n = w.doors[i]?.step ?? 0; if (n >= 2) o.push({ what: n >= 3 ? 'lepas' : 'gantung', side: d.side, at: [d.side * S.W / 2, (d.z0 + d.z1) / 2, S.belt * .7] }) })
    for (const p of w.panes.values()) if (p.k >= 1 && !gone.some(d => d.side * p.x > .3 && p.z > min(d.z0, d.z1) - .1 && p.z < max(d.z0, d.z1) + .1)) o.push({ what: 'kaca', side: Math.sign(p.x), at: [p.x, p.z, p.y] })
    w.mirrors.forEach((k, i) => { if (k >= 1) o.push({ what: 'spion', side: i ? -1 : 1, at: [(i ? -1 : 1) * S.W / 2, S.g[1], S.belt] }) }); return o
  }
  private wound(r: Ride): Wound { let w = this.of.get(r.g); if (!w) this.of.set(r.g, (w = { r, car: r.car ?? null, doors: r.car ? doorsOf(r.car.m).map(() => ({ k: 0, step: 0, v: 0, was: 0, turn: r.heading })) : [], panes: new Map(), lamps: [0, 0, 0, 0], mirrors: [0, 0], spots: [], glaze: new Map(), fallen: [], n: 0, push: 0, pushT: 0, alarm: 0, roused: -99, told: false, lost: 0, away: 0 })); w.r = r; return w }
  private heal(g: THREE.Object3D) {
    const w = this.of.get(g); if (!w) return; this.of.delete(g); for (const m of w.glaze.values()) { m.removeFromParent(); m.geometry.dispose() } if (w.car) { healDoors(w.car); this.h.matter.fx.dents.mend(w.car) } this.sweep(w.fallen.filter(q => hypot(q.t.x - this.eye.x, q.t.z - this.eye.z) > 45 || !this.stray.push(q))) // traffic makes an old car new again somewhere else: its door stays lying in front of the player
  }
  private sweep(L: Fallen[]) { for (const { t } of L) if (t.id >= 0 && this.h.matter.props.things.includes(t)) this.h.matter.props.remove(t) }
  /** what still lies about from cars that are whole again */ private stray: Fallen[] = []; private eye: XZ = { x: 0, z: 0 }
  /** Behind the loading curtain: the first dent, crack and loose door of a game cost a moment to build. `clear` afterwards. */
  warm(r: Ride) { if (!r.car) return; const w = this.wound(r), S = r.car.m.spec, n = this.normal(r, 'left'), z = (S.g[1] + S.g[0]) / 2; this.dent(w, 'left', S.W / 2, S.belt - .15, z, 3, .24); this.glass(w, 'R0', .4, -S.W / 2, S.belt + .2, z, this.normal(r, 'right')) /* not that of the door that comes off */; for (let i = 0; i < 3; i++) this.door(w, 1, 1, n) }
  /** A new game or a loaded one: nothing is broken any more, anywhere. */
  clear() { for (const w of [...this.of.values()]) this.beres(w.r); for (const r of this.h.rides.all) this.h.matter.crash.mend(r); this.sweep(this.stray); for (const k in this.stats) this.stats[k as 'blows'] = 0; this.stray.length = this.later.length = 0; this.copT = this.sayT = 0; this.beatT = -99 }

  private beat: Ride | null = null
  /** The car the player has just been beating, for E: the hop back from a falling door must not hand over the neighbour's. */
  get mine() { return this.beat && this.t - this.beatT < 8 && !this.beat.driver ? this.beat : null }

  /** Beating a car in a full car park: how high the camera at (x, z) has to be to see over the one that stands behind the player. */
  peek(p: XZ, x: number, z: number) {
    let y = -Infinity; const D = hypot(x - p.x, z - p.z); if (this.t - this.beatT > 6 || D < 1.2) return y
    for (const r of this.h.list(p.x, p.z, D + 3)) { if (!r.car) continue; const S = r.car.m.spec, top = S.bed ? S.belt + .15 : S.H, s = sin(r.heading), c = cos(r.heading), dx = p.x - r.x, dz = p.z - r.z, at = [dx * c - dz * s, dx * s + dz * c], go = [((x - p.x) * c - (z - p.z) * s) / D, ((x - p.x) * s + (z - p.z) * c) / D], half = [S.W / 2 + .3, S.L / 2 + .3]; let a = 0, b = D; for (const i of [0, 1]) { const u = (-half[i] - at[i]) / (go[i] || 1e-6), v = (half[i] - at[i]) / (go[i] || 1e-6); a = max(a, min(u, v)); b = min(b, max(u, v)) } if (b > a && b > .9) y = max(y, r.g.position.y + .6 + ((top - .55) * D) / max(.9, a + .3)) }
    return y
  }

  /* ---------------- where a blow goes ---------------- */
  /** For Help.part of combat.ts: where this person would hit a vehicle. What they look at if that is in reach, otherwise the nearest bit of it. */
  near = (f: Fighter, reach: number, arc: number): Part | null => {
    let best: Hit | null = null, top = 1e9; const fx = sin(f.heading), fz = cos(f.heading); for (const r of this.h.list(f.x, f.z, reach + 3)) {
      if (r.driver?.look.kid || (r.driver && !r.car && abs(r.speed) > 2.5)) continue; const s = sin(r.heading), c = cos(r.heading), dx = f.x - r.x, dz = f.z - r.z, down = !r.car && abs(r.lean) > .6, mx = down ? -.42 * Math.sign(r.lean) : 0, lx = dx * c - dz * s - mx, lz = dx * s + dz * c, hw = r.car ? r.car.m.spec.W / 2 : down ? .4 : .2, hl = r.car ? r.car.m.spec.L / 2 : .84, inset = r.car ? .2 : .1, ux = fx * c - fz * s, uz = fx * s + fz * c
      const inside = abs(lx) < hw && abs(lz) < hl, cx = clamp(lx, -hw, hw), cz = clamp(lz, -hl, hl), gap = hypot(lx - cx, lz - cz); if (!inside && gap > reach) continue
      let px = cx, pz = cz, flank = inside ? hw - abs(lx) < hl - abs(lz) : abs(lx) - hw > abs(lz) - hl; if (inside) { if (flank) px = hw * Math.sign(lx || 1); else pz = hl * Math.sign(lz) } else {
        // where the eyes go
        const tx = lx > hw ? (hw - lx) / ux : lx < -hw ? (-hw - lx) / ux : -1, tz = lz > hl ? (hl - lz) / uz : lz < -hl ? (-hl - lz) / uz : -1, hitX = tx > 0 && abs(lz + uz * tx) < hl, hitZ = tz > 0 && abs(lx + ux * tz) < hw, t = hitX ? tx : hitZ ? tz : 9
        if (t < min(reach - .15, gap + .4)) { px = lx + ux * t; pz = lz + uz * t; flank = hitX }
      }
      const nx = flank ? Math.sign(px || 1) : 0, nz = flank ? 0 : Math.sign(pz || 1); let out = 0
      if (r.car) { if (flank) { pz = clamp(pz, -hl + .1, hl - .1); for (const [i, d] of doorsOf(r.car.m).entries()) { if (d.side !== nx || pz > d.z0 || pz < d.z1) continue; const l = leafOf(r.car, i); if (l?.gone) { pz = pz - d.z1 < d.z0 - pz ? d.z1 - .1 : d.z0 + .1 /* only air where the door was: the post next to it */ } else if (l) out = min(.6, sin(l.open * 1.24) * (d.z0 - pz)) } } else px = clamp(px, -hw + .12, hw - .12) }
      const ax = px + nx * (out - inset) + mx, az = pz - nz * inset, x = r.x + ax * c + az * s, z = r.z - ax * s + az * c, d = hypot(x - f.x, z - f.z), e = abs(wrap(atan2(x - f.x, z - f.z) - f.heading)); if (d > reach || (e > (arc > 1.2 && gap < .8 ? 1.8 /* right beside it, looking along it: choosing a target turns them to the sheet */ : arc) && d > .35)) continue; const q = d + e * .35 + (down ? .8 : 0); if (q >= top) continue
      top = q; const side: Side = flank ? (nx > 0 ? 'left' : 'right') : nz > 0 ? 'front' : 'back', S = r.car?.m.spec, high = !!S && this.high(r, side, pz); best = { ride: r, x, z, side, lx: flank ? nx * hw : px, lz: flank ? pz : nz * hl, h: !S ? (down ? .22 : .86) : flank || S.van || (side === 'back' && !S.boot && !S.bed) ? S.belt + (high ? .17 : -.12) : S.hood - .02 }
    } return best
  }
  /** Fists go for the window and for the sheet in turn, as long as there is a window. */
  private high(r: Ride, side: Side, z: number) { const w = this.of.get(r.g); return !((w?.n ?? 0) % 2) && !!this.paneAt(r.car!, side, z) && (w?.panes.get(this.paneAt(r.car!, side, z)!)?.k ?? 0) < 1 }
  private paneAt(c: Car, side: Side, z: number): string | null {
    const s = c.m.spec, P = anatomy(c.m).panes; if (side === 'front') return s.van ? 'F' : null; if (side === 'back') return P.has('B') && !s.boot && !s.bed ? 'B' : null; if (z > s.win[0][0] + .02) return z < s.g[1] + .3 && !s.van ? 'F' : null
    const n = s.win.findIndex(([a, b]) => z < a + .06 && z > b - .06), id = (side === 'left' ? 'L' : 'R') + n; if (n >= 0 && P.has(id)) return id; return z < s.g[0] + .35 && z > s.g[0] - .3 && P.has('B') ? 'B' : null
  }

  /* ---------------- the moment of contact ---------------- */
  /** For Combat.onDent. */
  blow = (r: Ride, _: number, x: number, z: number, f: Fighter, at: Part | null) => {
    const hit = at as Hit | null; if (!hit) return; const kick = f.move === 'kick', T = kick ? KICK : TOOLS[f.hand] ?? TOOLS.fists, more = f.heavy && !kick ? 1.5 : 1, w = this.wound(r), bare = f.hand === 'fists' || f.hand === 'sandal'; this.stats.blows++; w.n++
    this.rouse(w); this.law(r, x, z); if (r.car && f.me) { this.beatT = this.t; this.beat = r } if (!r.car) { this.scooter(w, hit, T.push * more, f); return }
    const S = r.car.m.spec, soft = max(.3, 1 / angka(r.car.m.id).kuat) /* thick old sheet gives less */, flank = hit.side === 'left' || hit.side === 'right', over = f.move === 'overhead', long = (over || f.heavy) && LONG.has(f.hand), pane = kick ? null : this.paneAt(r.car, hit.side, hit.lz) ?? (long && hit.side === 'front' ? 'F' : null) /* from above, over the bonnet */, high = !!pane && (w.panes.get(pane)?.k ?? 0) < 1 && (!bare || !((w.n - 1) % 2)), y = kick ? (flank ? .66 : .58) : high ? S.belt - .06 : over ? S.belt - .02 : bare ? max(.82, S.belt - .2) : S.belt - .16
    this.dent(w, hit.side, hit.lx, y, hit.lz, T.dv * soft * (more > 1 ? 1.25 : 1) * (flank ? 1 : .85), T.wide); this.rock(r, hit.side, hit.lz, T.rock * more)
    const p = this.world(r, hit.lx, high ? S.belt + .16 : y, hit.lz), n = this.normal(r, hit.side); this.h.sound('seng', clamp((kick ? .85 : bare ? .42 : .8) * more), p); if (kick) this.h.sound('bodi', .4, p); this.bits(p, n, bare && !kick ? 2 : 5, [this.paint(r.car), '#8d9092', '#3a3d40'])
    if (flank) { const i = doorsOf(r.car.m).findIndex(d => d.side === (hit.side === 'left' ? 1 : -1) && hit.lz < d.z0 + .03 && hit.lz > d.z1 - .03); if (i >= 0) { const was = w.doors[i].step; this.door(w, i, T.door * more * soft, n); if (was < 3 && w.doors[i].step > 2) this.later.push({ t: .02, f: () => this.h.hop(f, n.x, n.z) }) /* mind your toes */ } const k = hit.side === 'left' ? 0 : 1, mz = S.g[1] - (S.van ? .13 : .21); if (T.mirror && abs(hit.lz - mz) < .34 && w.mirrors[k] < 1 && (w.mirrors[k] += T.mirror * more) >= 1) this.mirror(w, k, n) }
    if (high) this.glass(w, pane!, T.glass * more, hit.lx, S.belt + .2, hit.lz, n); this.lamp(w, hit.lx, hit.lz, T.lamp * more * soft)
    this.alarm(w); this.gossip(w, x, z)
  }
  /** The same rules when it is not a person but a wall or another car. */
  private crash(r: Ride, side: Side, lx: number, lz: number, dv: number) {
    if (dv < 3) return; const w = this.wound(r), S = r.car!.m.spec, k = clamp((dv - 4) / 9), n = this.normal(r, side), D = doorsOf(r.car!.m)
    if (side === 'left' || side === 'right') { const q = side === 'left' ? 1 : -1; if (dv > 4.5) { const z = clamp(lz, D[D.length - 1].z1 + .05, D[0].z0 - .05); D.forEach((d, i) => { if (d.side !== q || abs(lz - z) > .7 || z > d.z0 || z < d.z1) return; this.door(w, i, .34 + k * .5, n, .8 + k * 2); for (const hard of [7, 9]) if (dv > hard) this.door(w, i, .4, n, 2) }) /* a real broadside takes it clean off */ } const m = q > 0 ? 0 : 1; if (dv > 2.5 && w.mirrors[m] < 1 && abs(lz - S.g[1] + .2) < .7) { w.mirrors[m] = 1; this.mirror(w, m, n) } }
    else if (side === 'front' && dv > 9) for (const i of [0, 1]) this.door(w, i, .32 + k * .25, this.normal(r, i ? 'left' : 'right'), 1)
    const pane = side === 'front' ? 'F' : this.paneAt(r.car!, side, lz); if (pane && dv > (side === 'front' ? 6 : 4)) this.glass(w, pane, .4 + k * .9, side === 'front' ? clamp(lx, -.4, .4) : lx, S.belt + .25, lz, n)
  }

  /* ---------------- one part each ---------------- */
  private world(r: Ride, x: number, y: number, z: number) { r.g.updateMatrixWorld(); return new THREE.Vector3(x, y, z).applyMatrix4(r.g.matrixWorld) }
  private normal(r: Ride, side: Side) { const s = sin(r.heading), c = cos(r.heading), q = side === 'left' || side === 'front' ? 1 : -1; return side === 'left' || side === 'right' ? { x: c * q, z: -s * q } : { x: s * q, z: c * q } }
  private paint(c: Car) { return c.cat ?? '#' + ((c.g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString() }
  private bits(p: XZ & { y: number }, n: XZ, many: number, colours: readonly string[], v = 1.4) { this.h.matter.fx.bits.burst(many, p.x + n.x * .06, p.y, p.z + n.z * .06, n.x * v, n.z * v, colours) }
  /** Every blow counts for the shape, but after a handful on the same spot the sheet is as deep as it will go. */
  private dent(w: Wound, side: Side, x: number, y: number, z: number, dv: number, wide: number) {
    const D = this.h.matter.crash.damage(w.r) as Damage; if (D[side] < .35) D[side] = min(.35, D[side] + .012 * dv); let s = w.spots.find(q => hypot(q.x - x, q.y - y, q.z - z) < .22); if (!s) w.spots.push((s = { x, y, z, n: 0 })); if ((s.n += dv) > 20) return
    this.h.matter.fx.dents.hit(w.car!, side, x, y, z, dv, wide); this.stats.dents++; if (w.panes.size) this.glaze(w)
  }
  /** On its springs, away from the blow. */
  private rock(r: Ride, side: Side, z: number, k: number) { const f = r.car ? z / (r.car.m.spec.L / 2) : 0; this.h.rides.rock(r, side === 'front' ? -k * .55 : side === 'back' ? k * .55 : f * k * .18, side === 'left' ? k : side === 'right' ? -k : 0, k * .12) }
  private lamp(w: Wound, x: number, z: number, k: number) {
    const L = w.car!.m.lampAt; for (let i = 0; i < 4; i++) { const a = i < 2 ? L.head : L.tail, ax = i % 2 ? -a.x : a.x; if (w.lamps[i] >= 1 || hypot(ax - x, a.z - z) > .42 || (w.lamps[i] += k) < 1) continue; (this.h.matter.crash.damage(w.r) as Damage).lamps[i] = true; this.h.matter.fx.dents.lamp(w.car!, i, true); const p = this.world(w.r, ax, a.y, a.z), n = this.normal(w.r, i < 2 ? 'front' : 'back'); this.bits(p, n, 9, i < 2 ? SHARDS : ['#8e1a16', '#c8372d', '#d98a2b']); this.h.sound('kaca', .55, p); this.stats.lamps++ }
  }
  private mirror(w: Wound, k: number, n: XZ) {
    const c = w.car!, s = c.m.spec, side = k ? -1 : 1, z = s.g[1] - (s.van ? .13 : .21), p = this.world(w.r, side * (s.W / 2 + .16), s.belt + .14, z), M = anatomy(c.m).mirror[k], F = this.h.matter.fx.dents, r = this.rng; w.mirrors[k] = 1; F.cut(c, c.m.paint, M.paint, false); F.cut(c, c.m.trim, M.trim, false); (this.h.matter.crash.damage(w.r) as Damage)[k ? 'right' : 'left'] ||= .02
    const t = this.h.matter.props.piece('spion', { x: p.x + n.x * .08, y: p.y, z: p.z + n.z * .08, a: w.r.heading }, [n.x * 1.6 + r.range(-.4, .4), 1.7, n.z * 1.6 + r.range(-.4, .4)], [r.range(-7, 7), r.range(-6, 6), r.range(-7, 7)], s.van || s.arch === 'black' ? '#2a2c2f' : this.paint(c), undefined, w.r); if (t) w.fallen.push({ t, over: null }); this.bits(p, n, 4, SHARDS); this.h.sound('retak', .7, p); this.stats.mirrors++
  }
  private glass(w: Wound, id: string, k: number, x: number, y: number, z: number, n: XZ) {
    const c = w.car!, P = anatomy(c.m).panes.get(id); if (!P || (P.leaf >= 0 && leafOf(c, P.leaf)?.gone)) return; let g = w.panes.get(id); if (!g) w.panes.set(id, (g = { k: 0, x, y, z })); if (g.k >= 1) return; const was = g.k; g.k = was < CRACK ? min(.95, was + k) : was + k; if (was < CRACK) { g.x = x; g.y = y; g.z = z }
    const p = this.world(w.r, abs(P.mid.x) < .3 ? x : P.mid.x, P.mid.y, P.mid.z); if (g.k >= 1) this.shatter(w, id, n); else if (g.k >= CRACK) { if (was < CRACK) this.stats.cracked++; this.h.sound('retak', .85, p); this.bits(this.world(w.r, x, y, z), n, 3, SHARDS); this.glaze(w) } else this.h.sound('retak', .3, p)
  }
  private shatter(w: Wound, id: string, n: XZ) {
    const c = w.car!, P = anatomy(c.m).panes.get(id)!, g = w.panes.get(id) ?? { k: 1, x: P.mid.x, y: P.mid.y, z: P.mid.z }; g.k = 1; w.panes.set(id, g); const p = this.world(w.r, P.mid.x, P.mid.y, P.mid.z); this.h.matter.fx.dents.cut(c, c.m.glass, P.v, true); (this.h.matter.crash.damage(w.r) as Damage).left ||= .02
    this.bits(p, n, 12, SHARDS, 1.7); this.bits(p, { x: -n.x, z: -n.z }, 6, SHARDS, .9); this.h.sound('kaca', 1, p); this.h.shake(.18); this.stats.shattered++; this.glaze(w); this.later.push({ t: .5, f: () => this.say(w.r, 'glass') })
  }
  /** Loose, then hanging, then off. */
  private door(w: Wound, i: number, k: number, n: XZ, speed = 1) {
    const d = w.doors[i], c = w.car!; if (!d || d.step > 2) return; d.k += k; const p = this.world(w.r, doorsOf(c.m)[i].hinge.x, .8, doorsOf(c.m)[i].hinge.z); (this.h.matter.crash.damage(w.r) as Damage)[i % 2 ? 'left' : 'right'] ||= .02; d.v += d.step ? 1.6 : 0
    if (d.k < STEPS[d.step]) { if (d.step) this.h.sound('engsel', .4, p); return } d.step++; if (d.step === 1) { setLeaf(c, i, { gone: false, open: .055, sag: .014 }); d.v = .5; this.h.sound('engsel', .9, p); this.stats.loose++ }
    else if (d.step === 2) { setLeaf(c, i, { gone: false, open: .12, sag: .05 }); d.v = 2.6; this.h.sound('engsel', 1, p); this.h.sound('copot', .45, p); this.h.shake(.2); this.stats.open++ } else this.off(w, i, n, speed)
    if (w.panes.size) this.glaze(w)
  }
  private off(w: Wound, i: number, n: XZ, speed: number) {
    const r = w.r, c = w.car!, D = doorsOf(c.m)[i], l = leafOf(c, i), q = pieceOf(c, i), th = -D.side * (l?.open ?? 0) * 1.24, rx = q.mid.x - D.hinge.x, rz = q.mid.z - D.hinge.z, x = D.hinge.x + rx * cos(th) + rz * sin(th) + D.side * .07, z = D.hinge.z - rx * sin(th) + rz * cos(th), p = this.world(r, x, q.mid.y, z), a = r.heading + th, R = this.rng, vx = sin(r.heading) * r.speed * .8, vz = cos(r.heading) * r.speed * .8, s = sin(a), k = cos(a), up = R.chance(.75) /* paint to the sky, most of the time */, roll = D.side * (up ? 2.6 + speed * .4 : -1.5 - speed * .8), blow = speed === 1, out = blow ? .75 : .9 + speed * .5 + (up ? .8 : 0), aft = blow ? 1.7 : 0 /* torn off by hand it swings round to the rear, not into the shins */
    const pane = [...anatomy(c.m).panes].find(([, P]) => P.leaf === i); if (pane && (w.panes.get(pane[0])?.k ?? 0) < 1) this.shatter(w, pane[0], n); if (i < 2 && w.mirrors[i ? 0 : 1] < 1) this.mirror(w, i ? 0 : 1, n)
    setLeaf(c, i, { gone: true, open: 0, sag: 0 }); const t = this.h.matter.props.piece('pintu', { x: p.x, y: p.y, z: p.z, a }, [n.x * out + vx - s * aft, .9 + speed * .35, n.z * out + vz - k * aft], [s * roll, R.range(-.9, .9), k * roll], this.paint(c), q, r); if (t) w.fallen.push({ t, over: null })
    this.h.sound('copot', 1, p); this.h.shake(.5); this.bits(p, n, 8, [this.paint(c), '#26282a', '#8d9092']); this.stats.off++; this.glaze(w); this.sayT = min(this.sayT, this.t + .5); this.later.push({ t: .8, f: () => this.say(r, 'door') })
  }
  private scooter(w: Wound, hit: Hit, k: number, f: Fighter) {
    const r = w.r, s = sin(r.heading), c = cos(r.heading), px = sin(f.heading), pz = cos(f.heading), across = px * c - pz * s, lx = (f.x - r.x) * c - (f.z - r.z) * s, side: 1 | -1 = (abs(across) > .3 ? -across : lx || 1) > 0 ? 1 : -1, p = { x: hit.x, z: hit.z }, up = this.world(r, 0, .7, 0)
    this.h.sound('motor', clamp(.35 + k * .35), p); this.bits(up, { x: -px, z: -pz }, k > 1 ? 4 : 2, ['#8d9092', '#d98a2b', '#202225']); if (r.driver) { this.h.matter.tip(r, side, 1.2); this.h.hit(r); return }
    w.push = (this.t - w.pushT > 4 ? 0 : w.push) + k; w.pushT = this.t; if (this.h.rides.tumble(r, side, w.push >= 1 ? max(1, k + .15) : w.push, px, pz) && w.push >= 1) { w.push = 0; this.h.shake(.15); this.later.push({ t: .7, f: () => this.say(r, 'bike') }) } this.gossip(w, hit.x, hit.z)
  }

  /* ---------------- cracks and splinters ---------------- */
  private host(c: Car, leaf: number): THREE.Mesh | null { return leaf < 0 ? (c.g.children[2] as THREE.Mesh) : (sheetsOf(c).find(m => m.userData.leaf === leaf && !m.castShadow) ?? null) }
  /** Everything there is to see on this car's glass: one mesh on the body, one on every door that hangs open. */
  private glaze(w: Wound) {
    const c = w.car!, A = anatomy(c.m), S = this.h.matter.fx.dents.shape(c, c.m.glass), P = S.attributes.position, N = S.attributes.normal, out = new Map<number, { p: number[]; n: number[]; u: number[] }>()
    for (const [id, g] of w.panes) {
      if (g.k < CRACK) continue; const q = A.panes.get(id)!, l = q.leaf >= 0 ? leafOf(c, q.leaf) : null; if (l?.gone) continue; const key = l ? q.leaf : -1; let o = out.get(key); if (!o) out.set(key, (o = { p: [], n: [], u: [] })); const flat = id === 'F' || id === 'B'
      if (g.k < 1) { const size = 1 / lerp(1.15, 1.75, g.k); for (const e of q.tris) { const x = P.getX(e), y = P.getY(e), z = P.getZ(e), nx = N.getX(e), ny = N.getY(e), nz = N.getZ(e); o.p.push(x + nx * .007, y + ny * .007, z + nz * .007); o.n.push(nx, ny, nz); o.u.push(.5 + ((flat ? x - g.x : z - g.z) * size), .5 + (y - g.y) * size) } continue }
      // broken: teeth along the rim, pointing at the middle
      const edge = new Map<string, [number, number]>(), name = (e: number) => `${Math.round(P.getX(e) * 1e3)},${Math.round(P.getY(e) * 1e3)},${Math.round(P.getZ(e) * 1e3)}`, r = new Rng(q.tris.length + id.charCodeAt(0) * 7), a = v3(), b = v3(), t = v3(), m = v3(), N0 = v3().fromBufferAttribute(N, q.tris[0]); for (const e of q.v) m.add(t.fromBufferAttribute(P, e)); m.divideScalar(q.v.size)
      for (let i = 0; i < q.tris.length; i += 3) for (let j = 0; j < 3; j++) { const e = q.tris[i + j], f = q.tris[i + ((j + 1) % 3)], x = name(e), y = name(f), k = x < y ? x + '|' + y : y + '|' + x; if (edge.has(k)) edge.delete(k); else edge.set(k, [e, f]) }
      for (const [e, f] of edge.values()) { a.fromBufferAttribute(P, e); b.fromBufferAttribute(P, f); const len = a.distanceTo(b), n = max(1, Math.round(len / .075)); for (let i = 0; i < n; i++) { if (r.chance(.22)) continue; const u = i / n, v = (i + 1) / n; t.lerpVectors(a, b, (u + v) / 2 + r.range(-.3, .3) / n); const d = t.distanceTo(m); t.lerp(m, min(.5, r.range(.02, r.chance(.2) ? .17 : .09) / d)); for (const h of [a.clone().lerp(b, u), a.clone().lerp(b, v), t]) { o.p.push(h.x, h.y, h.z); o.n.push(N0.x, N0.y, N0.z); o.u.push(PATCH, 1 - PATCH) } } }
    }
    for (const [k, m] of w.glaze) if (!out.get(k)?.p.length) { m.removeFromParent(); m.geometry.dispose(); w.glaze.delete(k) }
    for (const [k, o] of out) { if (!o.p.length) continue; let m = w.glaze.get(k); if (!m) { w.glaze.set(k, (m = new THREE.Mesh(new THREE.BufferGeometry(), web()))); m.renderOrder = 3; m.receiveShadow = true; m.userData.role = 'none'; m.name = 'retak' } m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.u, 2]] as const) m.geometry.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); this.host(c, k)?.add(m) }
  }

  /* ---------------- who minds ---------------- */
  private armed(r: Ride) { return r.owner === 'someone' && !r.driver && !this.h.drivers.manned(r) && this.h.rides.locked(r) }
  private alarm(w: Wound) { if (this.armed(w.r)) w.alarm = max(w.alarm, 5.2) }
  /** Something loud right beside it, a firecracker: the same alarm as after a blow, and nothing broken. False when it has none to give, or howls already. */
  startle(r: Ride) { if (!this.armed(r) || (this.of.get(r.g)?.alarm ?? 0) > 0) return false; this.wound(r).alarm = 5.2 + this.rng.next(); return true }
  /** Somebody is sitting in it: off with a squeal, or out of the car. */
  private rouse(w: Wound) {
    const D = this.h.drivers, r = w.r; if (!r.car || !D.manned(r) || this.t < w.roused) return; w.roused = this.t + 7; if (!this.h.rides.all.includes(r)) D.knocked(r); const c = D.cases.find(q => q.r === r); if (!c || c.step === 'out' || c.step === 'gone' || c.step === 'slump') return
    this.h.horn(r); if (this.rng.chance(.42)) { this.later.push({ t: .35, f: () => D.bolt(r, 6) }) } else { c.mine = true; c.mood = max(c.mood, .74); c.wait = min(c.wait, .6) } const at = nearest(this.h.people.near(r.x, r.z, 9), r); if (at) this.say(r, 'look')
  }
  private law(r: Ride, x: number, z: number) { if (this.t < this.copT) return; this.copT = this.t + .8; if (this.h.seen(r, x, z)) this.copT = this.t + 1.5 }
  private gossip(w: Wound, x: number, z: number) { this.h.drivers.gawk(x, z); if (!w.told && w.r.owner === 'someone' && !w.r.driver) { w.told = true; const r = w.r; this.later.push({ t: this.rng.range(1, 1.8), f: () => { this.sayT = 0; this.say(r, r.car ? 'owner' : 'bike') } }) } else if (this.rng.chance(.35)) this.say(w.r, 'look') }
  private say(r: Ride, how: keyof typeof SAY) {
    if (this.t < this.sayT) return; const a = nearest(this.h.people.near(r.x, r.z, 16), r); if (!a) return; const L = SAY[how]; let s = this.rng.pick(L); for (let i = 0; i < 5 && this.used.includes(s); i++) s = this.rng.pick(L); this.used.push(s); if (this.used.length > 7) this.used.shift(); this.sayT = this.t + 2.6 + this.rng.next() * 1.6; this.h.bus.emit({ t: 'shout', text: s, who: a })
  }

  /* ---------------- every frame ---------------- */
  update(dt: number, eye: XZ) {
    if (dt <= 0) return; this.t += dt; this.eye.x = eye.x; this.eye.z = eye.z; if (this.stray.length) this.trample(this.stray); for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i].t -= dt) <= 0) { const [q] = this.later.splice(i, 1); q.f() } this.loud.length = 0
    for (const [g, w] of this.of) {
      const r = w.r, c = w.car; if (!g.parent && c) { if ((w.lost += dt) > 40) this.heal(g); continue } w.lost = 0; if (w.alarm > 0) { w.alarm -= dt; if (r.driver) w.alarm = 0; this.loud.push(r) } if (!c) continue; const d = hypot(r.x - eye.x, r.z - eye.z); if (d > 70) { if (d > 170 && r.owner === 'someone' && !r.driver && this.h.rides.locked(r) && (w.away += dt) > 150) this.beres(r) /* its owner has been to the workshop; what the player took stays as it is */; continue } w.away = 0
      if (cabinOf(c)) w.doors.forEach((q, i) => { if (q.step === 1 || q.step === 2) this.swing(w, q, i, dt, eye) }); for (const [k, m] of w.glaze) { const h = this.host(c, k); if (h && m.parent !== h) h.add(m) } if (w.fallen.length) this.trample(w.fallen)
    }
    if (this.lamps.update(dt, this.loud, this.dead)) for (const r of this.loud) this.h.horn(r)
  }
  /** A door that hangs from one hinge: it swings when it is hit, when the car brakes, and to the outside in a bend. */
  private swing(w: Wound, q: DoorState, i: number, dt: number, eye: XZ) {
    const c = w.car!, l = leafOf(c, i)!, r = w.r, v = r.speed, pull = clamp((v - q.was) / dt, -20, 20), om = clamp(wrap(r.heading - q.turn) / dt, -4, 4), rest = q.step === 1 ? .055 : .5, side = i % 2 ? 1 : -1; q.was = v; q.turn = r.heading; if (abs(q.v) < .01 && abs(l.open - rest) < .004 && abs(pull) < .3 && abs(om * v) < .3) return
    q.v += ((rest - l.open) * (q.step === 1 ? 60 : 14) - q.v * 1.9 - pull * .22 * (q.step === 1 ? .4 : 1) - side * om * v * .16) * dt; l.open += q.v * dt; const lo = q.step === 1 ? .02 : .08; let hi = q.step === 1 ? .15 : .92
    { const D = doorsOf(c.m)[i], s = sin(r.heading), k = cos(r.heading), dx = eye.x - r.x, dz = eye.z - r.z, o = (dx * k - dz * s) * side - c.m.spec.W / 2, b = D.z0 - (dx * s + dz * k), d = hypot(o, b); if (o > 0 && b > 0 && d < D.z0 - D.z1 + .25) hi = clamp((atan2(o, b) - .26 / d) / 1.24, lo, hi) } // never through somebody who stands there
    if (l.open < lo || l.open > hi) { if (abs(q.v) > 1.1) this.h.sound('seng', clamp(abs(q.v) * .16), r); l.open = clamp(l.open, lo, hi); q.v *= -.35 } l.sag = (q.step === 1 ? .014 : .05) + abs(q.v) * .004; cabinOf(c)?.fit()
  }
  /** Over a door that lies on the road: the wheels throw it up, and everybody hears it. */
  private trample(L: Fallen[]) {
    const P = this.h.matter.props; for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i], t = q.t, b = t.body; if (t.id < 0 || !b) { L.splice(i, 1); continue } if (t.kind !== 'pintu') continue; let on: Ride | null = null; for (const r of this.h.list(t.x, t.z, 3.1)) { if (abs(r.speed) < 1) continue; const s = sin(r.heading), c = cos(r.heading), dx = t.x - r.x, dz = t.z - r.z; if (abs(dx * c - dz * s) < (r.car ? r.car.m.spec.W / 2 + .2 : .4) && abs(dx * s + dz * c) < (r.car ? r.car.m.spec.L / 2 : .9)) on = r }
      if (on && on !== q.over && b.y < on.g.position.y + .6) { const v = min(9, abs(on.speed)), R = this.rng; this.h.sound('copot', clamp(.35 + v * .07), t); P.phys.impulse(b, t.x + R.range(-.4, .4), b.y, t.z + R.range(-.4, .4), sin(on.heading) * v * 6, 12 + v * 4, cos(on.heading) * v * 6); this.h.rides.rock(on, R.range(-.12, .12), R.range(-.25, .25), .12); if (on.speed > 0) this.h.shake(on.driver ? .12 : 0) } q.over = on
    }
  }
}
/** Somebody grown up who can say something. */
const nearest = (L: readonly Actor[], at: XZ) => { let b: Actor | null = null, d = 1e9; for (const a of L) { if (a.p.look.kid || !a.p.g.visible) continue; const e = hypot(a.x - at.x, a.z - at.z); if (e < d) { d = e; b = a } } return b }
