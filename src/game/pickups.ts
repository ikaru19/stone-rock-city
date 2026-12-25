import * as THREE from 'three'
import type { Bus, Now, Place, XZ } from './types'
import type { Loose, WeaponId } from './combat'
import type { State } from './state'
import { ball, C } from '../buildings'
import { Person } from '../people'
import { Batch, Frame, Rng, box, clamp, smooth, v3 } from '../util'
import { WEAPONS, lying, weaponIcon } from './weapons'
import { GUN } from './pistol'
import { POP } from './petasan'

/* ------------------------------------------------------------------ *
 *  PICKUPS: small things lying about. Every one of them carries a pin *
 *  like the ones on the tourist map, so it reads from across the      *
 *  street, by day and by night. Nothing here has a body: nobody can   *
 *  stumble over it and no car has to go round.                        *
 *  Money, rounds and food are picked up by walking over them. For a   *
 *  weapon you press the key, because you may have to put one down.    *
 * ------------------------------------------------------------------ */
export type Arm = Exclude<WeaponId, 'fists'>
export type What = 'uang' | 'nasi' | 'apel' | 'peluru' | Arm
/** A place in town where something turns up. n: rupiah, rounds, firecrackers, or wear in percent. days: game days until there is a new one. */
export type Spawn = { id: string; what: What; x: number; z: number; n: number; days: number }
export type Thing = { /** it fell out of your own pocket: detail/uang-jatuh.ts */ milik?: boolean; what: What; n: number; wear: number; x: number; y: number; z: number; a: number; /** seconds it stays, for things somebody dropped */ left: number; spot: Spawn | null; /** it belongs to the fight, we only draw it */ src: Loose | null; g: THREE.Group | null; pin: THREE.Sprite | null; body: THREE.Object3D | null; grow: number; /** still has to be put where it belongs */ air: boolean }

/** Everything about finding things. Metres and seconds. */
export const FIND = {
  /** walking over it, and reaching for a weapon */ step: .95, reach: 1.7, /** the pin is there up to here, and the thing itself */ pin: 24, show: 45,
  /** nothing appears while you are closer than this */ hide: 42, /** a dropped thing stays this long */ stay: 240, /** most dropped things at a time */ most: 24,
}
const at = (id: string, what: What, x: number, z: number, n: number, days: number): Spawn => ({ id, what, x, z, n, days })
/** What lies where, and why there. `settle` moves each one to a free bit of ground close by, next to a road or a path and never on it. */
export const TOWN: readonly Spawn[] = [
  // small money where people pay, queue and take out their phone
  at('uang-munif', 'uang', 44, 43.5, 5000, 1), at('uang-loket', 'uang', -34, 33.6, 7000, 1), at('uang-gajahmada', 'uang', -96, -40.5, 10000, 1), at('uang-klenteng', 'uang', -188, -55, 5000, 1), at('uang-bank', 'uang', -250, -30, 20000, 2), at('uang-plaza', 'uang', 32, -61, 10000, 1), at('uang-panderman', 'uang', 146, -9.5, 5000, 1), at('uang-supratman', 'uang', -176, 121, 7000, 1), at('uang-semeru', 'uang', 90, -122, 5000, 2), at('uang-kenanga', 'uang', 111, 58, 2000, 1),
  // a wrapped meal somebody left over, and apples that fell over the fence
  at('nasi-rs', 'nasi', -230, 84, 1, 1), at('nasi-melati', 'nasi', -110, 66, 1, 1), at('nasi-kartini', 'nasi', -160, 9.5, 1, 1), at('nasi-kenanga', 'nasi', 116, 96, 1, 1), at('nasi-pos', 'nasi', 99, -62, 1, 1), at('apel-kaki', 'apel', -74, 158, 1, 1), at('apel-tengah', 'apel', -1, 224, 1, 1), at('apel-atas', 'apel', 12, 290, 1, 1), at('apel-puncak', 'apel', -26, 396, 1, 1),
  // tools and household things, each where it is used
  at('sapu-melati', 'broom', -104, 92, 10, 2), at('sandal-kenanga', 'sandal', 112, 40, 20, 1), at('helm-munif', 'helmet', -50, 34.5, 15, 2), at('kunci-bengkel', 'wrench', 24, 123.4, 10, 3), at('pipa-bengkel', 'pipe', -126, 132, 25, 3), at('balok-proyek', 'beam', 142, 131, 10, 2), at('tongkat-sudiro', 'bat', -60.1, -150, 20, 3), at('golok-kebun', 'golok', -56, 200, 15, 4), at('pisau-kuliner', 'knife', 66, 46, 20, 3),
  // left over from somebody's party
  at('petasan-melati', 'petasan', -118, 76, 3, 2), at('petasan-kenanga', 'petasan', 120, 84, 5, 3), at('petasan-loket', 'petasan', -30, 60, 2, 2),
  // rare, off the beaten track, and gone for a long time
  at('peluru-mawar', 'peluru', -112, -122, 4, 4), at('peluru-utara', 'peluru', -223, -196, 5, 4), at('peluru-kebun', 'peluru', -80, 338, 6, 5), at('pistol-puncak', 'pistol', -34, 403, 5, 12),
]
const FOUND = ['Nemu uang. Rezeki trotoar.', 'Uang jatuh. Yang jatuhkan sudah ikhlas, semoga.', 'Lumayan, buat parkir.'], OWN = ['Lho, ini kan uangku.', 'Uangku sendiri. Untung belum ada yang lihat.', 'Balik ke saku. Sakunya yang salah.'], MEAL: Partial<Record<What, string>> = { nasi: 'Nasi bungkus', apel: 'Apel jatuhan' }

/** A free spot near q: off the road, clear of walls and poles, with a straight way to the road. Null when there is none within `far`. */
export function settle(place: Place, q: XZ, far = 7): XZ | null {
  const p: XZ = { x: 0, z: 0 }, free = (x: number, z: number, r: number) => { p.x = x; p.z = z; return !place.collide(p, r) && Math.abs(p.x - x) + Math.abs(p.z - z) < .01 }
  const flat = (x: number, z: number) => { const y = place.h(x, z); return [[.3, 0], [-.3, 0], [0, .3], [0, -.3]].every(([a, b]) => Math.abs(place.h(x + a, z + b) - y) < .16) }
  const open = (x: number, z: number) => { let d = place.road(x, z).d; if (d < .45 || d > 14) return false; for (let i = 0; i < 40 && d > .1; i++) { let b = d, bx = x, bz = z; for (let k = 0; k < 8; k++) { const X = x + Math.sin(k * .785) * .5, Z = z + Math.cos(k * .785) * .5, e = place.road(X, Z).d; if (e < b) { b = e; bx = X; bz = Z } } if (b >= d || !free(bx, bz, .28)) return false; d = b; x = bx; z = bz } return d < .6 }
  for (let r = 0; r <= far; r += .6) for (let k = 0, n = Math.max(1, Math.round(r * 5)); k < n; k++) { const a = (k / n) * 6.283, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; if (free(x, z, .5) && flat(x, z) && open(x, z)) return { x, z } } return null
}

/* ---------------- how they look ---------------- */
let shared: THREE.MeshStandardMaterial | null = null; const shapes = new Map<What, THREE.BufferGeometry>(), pins = new Map<What, THREE.SpriteMaterial>()
/** Notes under a coin, a leaf parcel with a rubber band, three apples, an open box. */
function shape(w: What) {
  const old = shapes.get(w); if (old) return old; const b = new Batch(), F = (a: number, y = 0, x = 0, z = 0) => new Frame(v3(x, y, z), v3(Math.cos(a), 0, -Math.sin(a)), v3(Math.sin(a), 0, Math.cos(a)))
  if (w === 'uang') { for (const [a, y, c, x] of [[.2, 0, '#c9574a', -.02], [-.35, .012, '#4f86b8', .03], [.75, .024, '#5f9a5a', 0]] as [number, number, string, number][]) { box(b, F(a, y, x), -.13, .13, 0, .01, -.06, .06, C(c)); box(b, F(a, y + .0101, x), -.105, .105, 0, .001, -.04, .04, C('#f2ead2')) } for (const [x, z] of [[.1, .1], [-.13, .07]]) { ball(b, v3(x, .008, z), .036, C('#e3c25a'), 8, .28) } }
  else if (w === 'nasi') { const T = v3(0, .19, 0), L = [v3(-.13, 0, -.12), v3(.13, 0, -.12), v3(.14, 0, .12), v3(-.14, 0, .12)]; L.forEach((p, i) => { const q = L[(i + 1) % 4]; b.quad(q, p, T, T, [0, 0, 1, 1], C(i % 2 ? '#b98a4c' : '#cfa468')); const m = (e: THREE.Vector3, k: number) => e.clone().lerp(T, k).add(v3(e.x * .05, 0, e.z * .05)); b.quad(m(q, .42), m(p, .42), m(p, .52), m(q, .52), [0, 0, 1, 1], C('#d8432f')) }) }
  else if (w === 'apel') for (const [x, z, c] of [[-.07, .02, '#c93a2c'], [.075, .035, '#d8a03a'], [.01, -.08, '#b5c04a']] as [number, number, string][]) { ball(b, v3(x, .062, z), .068, C(c), 9, .92); box(b, F(.6, .118, x, z), -.005, .005, 0, .04, -.005, .005, C('#5a3a1c')) }
  else { box(b, F(.2), -.1, .1, 0, .085, -.065, .065, C('#b98a58')); box(b, F(.2, .086), -.088, .088, 0, .004, -.053, .053, C('#3a2c20')); box(b, F(.2, .02), -.101, .101, 0, .04, -.066, .066, C('#efe3c2')); for (let i = 0; i < 8; i++) ball(b, v3(-.066 + (i % 4) * .044, .093, i > 3 ? .024 : -.024), .017, C('#d9ab4a'), 6); box(b, F(1.1, 0, .17, .05), -.01, .01, 0, .02, -.03, .03, C('#d9ab4a')) }
  const g = b.build(); shapes.set(w, g); return g
}
/** The round sign of the tourist map, with a tail that points at the thing. */
function pin(w: What) {
  const old = pins.get(w); if (old) return old; const cv = document.createElement('canvas'); cv.width = 96; cv.height = 120; const c = cv.getContext('2d')!, cream = '#fffaf0', own: Partial<Record<What, [string, () => void]>> = {
    uang: ['#4b8a3f', () => { c.beginPath(); c.roundRect(-6, -3.2, 12, 6.4, .8); c.fill(); c.fillStyle = '#4b8a3f'; c.beginPath(); c.arc(0, 0, 1.9, 0, 7); c.fill(); for (const x of [-4.4, 4.4]) { c.beginPath(); c.arc(x, 0, .7, 0, 7); c.fill() } }],
    nasi: ['#b06a24', () => { c.fill(new Path2D('M0-5.4L5.8 4.2Q0 6-5.8 4.2z')); c.strokeStyle = '#d8432f'; c.lineWidth = 1.3; c.stroke(new Path2D('M-3.4.4Q0 2.2 3.4.4')) }], apel: ['#c43a2c', () => { c.fill(new Path2D('M0-2.4Q-4.8-4.2-4.6.8Q-3.6 5.4 0 4.4Q3.6 5.4 4.6.8Q4.8-4.2 0-2.4z')); c.strokeStyle = cream; c.lineWidth = 1.2; c.stroke(new Path2D('M0-2.4Q.2-4.6 1.9-5.4')) }],
    peluru: ['#7a5a2a', () => { for (const x of [-3.8, 0, 3.8]) c.fill(new Path2D(`M${x - 1.3} 4.6v-6q0-2.6 1.3-3.8q1.3 1.2 1.3 3.8v6z`)); c.fillStyle = '#7a5a2a'; c.fillRect(-6, 2.4, 12, .8) }],
  }, o = own[w], icon = o ? null : weaponIcon(w as Arm, 96), px = icon?.getContext('2d')!.getImageData(48, 13, 1, 1).data, col = o ? o[0] : `rgb(${px![0]},${px![1]},${px![2]})`
  c.lineJoin = 'round'; c.fillStyle = cream; c.beginPath(); c.moveTo(27, 82); c.lineTo(48, 117); c.lineTo(69, 82); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(36, 84); c.lineTo(48, 106); c.lineTo(60, 84); c.fill()
  if (o) { c.setTransform(4, 0, 0, 4, 48, 48); c.fillStyle = col; c.strokeStyle = cream; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 10.6, 0, 7); c.fill(); c.stroke(); c.fillStyle = cream; c.lineCap = 'round'; c.scale(1.15, 1.15); o[1]() } else c.drawImage(icon!, 0, 0)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.SpriteMaterial({ map: t, color: new THREE.Color(.68, .68, .68), /* with depth, or the lens gives it the blur of the street behind */ depthWrite: true, alphaTest: .3, fog: false, transparent: true }); pins.set(w, m); return m
}

export class Pickups {
  /** A weapon within reach, or food that does not fit in the bag any more. */ near: { what: What; text: string } | null = null
  readonly things: Thing[] = []; /** where the town's things ended up, for checking */ readonly spots: Spawn[] = []; /** spots without room */ readonly lost: string[] = []
  private root = new THREE.Group(); private t = 0; private turn = 0; private close: Thing | null = null; private full = 0; private still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches

  /** place.h must be the height feet stand on, pavement included. town: leave it empty for the arena. loose: Combat.loose, so that dropped weapons can be seen and taken here too. */
  constructor(scene: THREE.Object3D, private place: Place, private state: State, private bus: Bus, private rng: Rng, town: readonly Spawn[] = TOWN, private loose: Loose[] = []) {
    this.root.name = 'pickups'; this.root.userData.dynamic = true; scene.add(this.root); for (const s of town) { const p = settle(place, s); if (p) this.spots.push({ ...s, x: p.x, z: p.z }); else this.lost.push(s.id) }
    state.on(c => { if (c.t !== 'load') return; this.t = 0; for (let i = this.things.length - 1; i >= 0; i--) if (!this.things[i].src) this.remove(i) })
  }
  /** Draws every kind once while the town is loading, so the first find does not cause a hitch. */
  warm() { for (const s of this.spots) { pin(s.what); if (s.what in WEAPONS) lying(s.what as Arm); else shape(s.what) } }

  /** Somebody lost something. It rolls out of walls, and to the kerb when that is close. */
  drop(what: What, x: number, z: number, n = 1, wear = 0): Thing {
    const p: XZ = { x, z }; this.place.collide(p, .3); if (this.place.road(p.x, p.z).d < .3) { const q = settle(this.place, p, 3); if (q) { p.x = q.x; p.z = q.z } }
    let mine = 0, old = -1; for (let i = 0; i < this.things.length; i++) { const t = this.things[i]; if (!t.spot && !t.src) { mine++; if (old < 0 || t.left < this.things[old].left) old = i } } if (mine >= FIND.most) this.remove(old)
    const t: Thing = { what, n, wear, x: p.x, y: NaN, z: p.z, a: this.rng.range(0, 6.28), left: FIND.stay, spot: null, src: null, g: null, pin: null, body: null, grow: 0, air: false }; this.things.push(t); return t
  }
  /** Money that somebody lost, still lying there. */
  uang(): Thing[] { return this.things.filter(t => t.what === 'uang' && !t.spot) }
  /** Somebody else picks it up. False: too late. */
  angkat(t: Thing) { const i = this.things.indexOf(t); if (i < 0) return false; this.remove(i); return true }
  private remove(i: number) { const t = this.things[i]; if (t.g) this.root.remove(t.g); t.g = null; if (this.close === t) { this.close = null; this.near = null } this.things.splice(i, 1) }

  /** Once per frame, after the player has moved. */
  update(dt: number, now: Now) {
    this.t += dt; const P = now.player, foot = !P.ride && !this.state.out, T = this.things; if (this.full > 0) this.full -= dt; this.grow(P); this.follow()
    let best: Thing | null = null, bd = FIND.reach
    for (let i = T.length - 1; i >= 0; i--) {
      const t = T[i], d = Math.hypot(t.x - P.x, t.z - P.z); if (!t.spot && !t.src && (t.left -= dt) < 0 && (d > 12 || t.left < -60)) { this.remove(i); continue }
      if (d > FIND.show + 6) { if (t.g) { this.root.remove(t.g); t.g = t.pin = t.body = null } continue } if (d > FIND.show && !t.g) continue; if (!t.g) this.show(t); if (t.src?.fly) { t.air = true; this.pose(t, dt); continue } if (t.air) { t.air = false; this.pose(t, 0) }
      const k = smooth(FIND.pin, FIND.pin - 5, d); t.grow = Math.min(1, t.grow + dt * 4); if (t.pin!.visible = k > .02) { const e = Person.eye, s = .58 * clamp((e ? Math.hypot(e.x - t.x, e.y - t.y, e.z - t.z) : d + 4) / 9, .3, 2.1) * k * t.grow; // the same size on the screen, near and far
        t.pin!.scale.set(s * .8, s, 1); t.pin!.position.y = .3 + (this.still ? 0 : Math.sin(this.t * 2.2 + t.a) * .035) }
      if (!foot || d > FIND.reach || Math.abs(P.person.g.position.y - t.y) > 1.2) continue
      if (t.what in WEAPONS) { if (d < bd && this.wants(t)) { bd = d; best = t } } else if (d < FIND.step && this.collect(t)) this.remove(T.indexOf(t)); else if (d < FIND.step && t.what in MEAL && this.hungry && d < bd) { bd = d; best = t }
    }
    if (best !== this.close) { this.close = best; this.near = best && { what: best.what, text: this.words(best) } }
  }
  /** One spot per frame: has its time come, and is nobody looking? */
  private grow(P: XZ) {
    const S = this.spots; if (!S.length) return; const s = S[(this.turn = (this.turn + 1) % S.length)], due = this.state.d.taken[s.id]; if (due !== undefined && this.state.hours < due) return; for (const t of this.things) if (t.spot === s) return; if (this.t > 1.5 && Math.hypot(s.x - P.x, s.z - P.z) < FIND.hide) return
    if (due !== undefined) delete this.state.d.taken[s.id]; const arm = s.what in WEAPONS; this.things.push({ what: s.what, n: s.n, wear: arm && s.what !== 'pistol' && s.what !== 'petasan' ? s.n / 100 : 0, x: s.x, y: NaN, z: s.z, a: this.rng.range(0, 6.28), left: 0, spot: s, src: null, g: null, pin: null, body: null, grow: 0, air: false })
  }
  /** What fell in a fight. Weapons stay with the fight, where others may grab them too; money becomes ours. */
  private follow() {
    const L = this.loose, T = this.things; for (let i = L.length - 1; i >= 0; i--) { const l = L[i]; if (l.id === 'fists') continue; if (l.id === 'money') { if (!l.fly) { L.splice(i, 1); this.drop('uang', l.x, l.z, l.n) } continue } if (l.id === 'petasan') { L.splice(i, 1); this.drop('petasan', l.x, l.z, l.n || 1); continue } let has = false; for (const t of T) if (t.src === l) { has = true; break } if (!has) T.push({ what: l.id, n: l.n, wear: l.wear, x: l.x, y: l.y, z: l.z, a: l.a, left: 0, spot: null, src: l, g: null, pin: null, body: null, grow: 0, air: false }) }
    for (let i = T.length - 1; i >= 0; i--) { const t = T[i], l = t.src; if (!l) continue; if (!L.includes(l)) { this.remove(i); continue } if (l.x !== t.x || l.z !== t.z) { t.x = l.x; t.z = l.z; t.air = true } }
  }
  private show(t: Thing) {
    const g = (t.g = new THREE.Group()), p = (t.pin = new THREE.Sprite(pin(t.what))); p.center.set(.5, 0); p.renderOrder = 3; p.raycast = () => { }; let m: THREE.Object3D; if (t.what in WEAPONS) m = lying(t.what as Arm); else { m = new THREE.Mesh(shape(t.what), (shared ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }))); m.castShadow = m.receiveShadow = true; m.scale.setScalar(1.15) }
    t.body = m; g.add(m, p); this.pose(t, 0); this.root.add(g)
  }
  private pose(t: Thing, dt: number) { const l = t.src, h = this.place.h(t.x, t.z); if (l?.fly) { t.y = l.y; t.a += dt * 11; t.body!.rotation.set(t.a * .6, 0, 0); t.pin!.visible = false } else { t.y = h; t.body!.rotation.set(0, 0, 0) } t.g!.position.set(t.x, t.y + .012, t.z); t.body!.rotation.y = t.a }

  /* ---------------- taking ---------------- */
  private get hungry() { const d = this.state.d; return d.energy < 90 || d.health < 95 }
  /** A second one is only worth the trouble when it is in better shape. */
  private wants(t: Thing) { const s = this.state, id = t.what as Arm; return !s.owns(id) || (id === 'pistol' ? s.d.rounds.spare < GUN.pocket : id === 'petasan' ? s.d.petasan < POP.most : t.wear < s.wearOf(id) - .05) }
  private words(t: Thing) { if (!(t.what in WEAPONS)) return `makan ${MEAL[t.what]!.toLowerCase()} di sini`; const id = t.what as Arm, out = this.state.crowd(id), n = WEAPONS[id].name; return out ? `ambil ${n}, taruh ${WEAPONS[out].name}` : `ambil ${n}` }
  private note(text: string) { this.bus.emit({ t: 'note', text }) }
  /** Walked over it. False when it stays where it is. */
  private collect(t: Thing) {
    const s = this.state; if (t.what === 'uang') { s.earn(t.n, t.milik ? 'balik' : 'nemu'); this.note(this.rng.pick(t.milik ? OWN : FOUND)) } else if (t.what === 'peluru') { const k = s.addRounds(t.n); if (!k) { if (this.full <= 0) { this.full = 6; this.note('Saku peluru sudah penuh.') } return false } this.note(`${k} butir peluru.`) }
    else { const n = MEAL[t.what]!; if (!s.pack(n)) return false; this.note(`${n} masuk tas.`) } this.gone(t); return true
  }
  private gone(t: Thing) { const s = this.state; s.d.stats.found++; if (t.spot) s.d.taken[t.spot.id] = s.hours + t.spot.days * 24 * this.rng.range(.8, 1.3); if (t.src) { const i = this.loose.indexOf(t.src); if (i >= 0) this.loose.splice(i, 1) } }
  /** The key was pressed. True when there was something to take: then the key means nothing else. */
  press(): boolean {
    const t = this.close, s = this.state; if (!t || s.out || !this.things.includes(t)) return false; if (!(t.what in WEAPONS)) s.eat(MEAL[t.what]!); else { const id = t.what as Arm, left = s.give(id, t.wear, t.n); if (left) this.drop(left.id as Arm, t.x, t.z, 1, left.wear); this.note(id === 'pistol' ? `${WEAPONS[id].name}. Isinya ${t.n}. Jangan dipamerkan.` : id === 'petasan' ? `Petasan, ${t.n} biji. Yang kaget nanti bukan kamu saja.` : `${WEAPONS[id].name}${t.wear > .5 ? ', sudah tidak baru' : ''}.`) }
    this.gone(t); this.remove(this.things.indexOf(t)); return true
  }
}
