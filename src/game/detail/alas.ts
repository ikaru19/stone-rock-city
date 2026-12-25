import * as THREE from 'three'
import { clamp, lerp, v3 } from '../../util'
import type { Rng, V3 } from '../../util'
import type { Person } from '../../people'
import type { Actor as Cast } from '../../cast'
import type { Crowd, Traffic, Walker } from '../../traffic'
import type { Atmosphere } from '../../sky'
import type { Sound } from '../../audio'
import type { Region } from '../../region/region'
import type { Space, Player } from '../../player'
import type { Aftermath } from '../aftermath'
import type { Combat } from '../combat'
import type { Heat } from '../heat'
import type { Life } from '../life'
import type { Police } from '../police'
import type { Rides } from '../rides'
import type { State } from '../state'
import type { Townsfolk } from '../town'
import { Nav } from '../shops'
import { strike } from '../poses'
import type { PoseName } from '../poses'
import type { Actor, Bus, Now, Place, Ride, XZ } from '../types'
import { giliran, jatah, lepaskan, pegang, type Giliran } from './bersama'
/* ------------------------------------------------------------------ *
 *  GROUND FOR THE SMALL DETAILS of vehicles, animals and weather:     *
 *  what they need from the game, how somebody borrowed from the       *
 *  street walks and speaks, and one cloud of soft puffs for all.      *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, min, max, PI, atan2, exp } = Math
export const AKU = 'benda', wrap = (a: number) => { a = (a + PI) % (PI * 2); return a < 0 ? a + PI : a - PI }, UP = v3(0, 1, 0)
/** What main.ts lends. */
export type Tuan = {
  scene: THREE.Scene; region: Region; space: Space; /** ground under shoes */ tanah(x: number, z: number): number; collide: Place['collide']; road(x: number, z: number): { d: number; r?: { kind: string } | null }; /** behind the camera */ hid(x: number, z: number): boolean; /** loudness 0..1 */ near(x: number, z: number, far: number): number; mata: V3
  rides: Rides; people: Townsfolk; crowd: Crowd; traffic: Traffic; drivers: Aftermath; life: Life; heat: Heat; pol: Police; combat: Combat; sky: Atmosphere; snd: Sound; bus: Bus; state: State; me: Cast; hero: Player
  driving(): Ride | null; /** the vehicle the player is getting on, or fiddling with */ naik(): Ride | null; /** 0 whole .. 1 a wreck */ rusak(r: Ride): number; /** lies on the ground after a crash */ jatuh(): boolean; /** a menu, a paper, a story scene or a blackout has the player */ sibuk(): boolean; /** a mission is running */ misi(): boolean; soft(x: number, z: number): boolean; pos: XZ
}

/** Would nobody notice if whoever stands here were gone? Behind your back and not close, or behind a wall. */
export const luput = (T: Tuan, x: number, z: number) => { const d = hypot(x - T.pos.x, z - T.pos.z); if (T.hid(x, z)) return d > 12; if (d < 7 || !T.space.ready(x, z)) return false; const X = x - T.mata.x, Z = z - T.mata.z, M = hypot(X, Z) || 1; for (const [l, y] of BADAN) { LO.copy(T.mata); LD.set(X + (Z / M) * l, T.tanah(x, z) + y - LO.y, Z - (X / M) * l); const L = LD.length(); if (T.space.ray(LO, LD.divideScalar(L), L) > L - .35) return false } return true }
const LO = v3(), LD = v3(), /** points on a person: metres to the side, metres up */ BADAN = [[0, 1.65], [.34, 1.2], [-.34, 1.2], [0, .7]] as const
/** Somebody taken from the crowd. The crowd's own record is `w`. */
export type Warga = Actor & { w?: Walker | null; out?: boolean }
/** What is said: a line that nobody has said lately, and one after the other, see bersama.ts. */
export class Mulut {
  private g: Giliran
  constructor(bus: Bus, private r: Rng) { this.g = giliran(bus) }
  /** `basi`: an answer to something you did, which waits this long for its turn. Without it, only when it is quiet. */
  kata(a: Actor, list: readonly string[], basi = 0) { if (!basi && !this.g.sepi) return false; const s = this.g.pilih(list, this.r, basi > 0); return !!s && this.g.kata(a, s, AKU, basi) }
}

/** One person who is steered here: a way to walk, a place to look, a pose. */
export class Orang {
  way: number[] = []; i = 0; v = 0; /** which way to stand at the end, NaN keeps it */ face = NaN; stuck = 0; pose: PoseName | '' = ''; mirror = false; private best = 1e9
  constructor(public a: Warga) {}
  go(way: number[], v: number, face = NaN) { this.way = way; this.i = 0; this.v = v; this.face = face; this.stuck = 0; this.best = 1e9 }
  get sampai() { return this.i * 2 >= this.way.length }
  /** One step. True when at the end and turned the right way. */
  step(dt: number, T: Tuan): boolean {
    const a = this.a; if (this.sampai) { a.v = max(0, a.v - dt * 7); if (!Number.isNaN(this.face)) { const e = wrap(this.face - a.p.heading); a.p.heading += e * min(1, dt * 6); return abs(e) < .25 && a.v < .3 } return a.v < .3 }
    const x = this.way[this.i * 2], z = this.way[this.i * 2 + 1], dx = x - a.x, dz = z - a.z, d = hypot(dx, dz), last = this.i * 2 + 2 >= this.way.length; if (d < (last ? .07 : .35)) { this.i++; this.best = 1e9; return false }
    const w = atan2(dx, dz), e = wrap(w - a.p.heading); a.p.heading += e * min(1, dt * 9); const want = min(this.v, last ? .35 + d * 2.4 : 9) * clamp(1.25 - abs(e) * .7, .25, 1); a.v = lerp(a.v, want, 1 - exp(-dt * 7)); const go = min(d, a.v * dt); a.x += (dx / d) * go; a.z += (dz / d) * go
    if (d > .5) { const q = Q; q.x = a.x; q.z = a.z; if (T.collide(q, .2)) { a.x = q.x; a.z = q.z } if (T.rides.block(q, .2)) { a.x = q.x; a.z = q.z } } if (d < this.best - .02) { this.best = d; this.stuck = 0 } else if ((this.stuck += dt) > .9) { this.stuck = 0; this.best = 1e9; this.i++ } return false
  }
  hadap(x: number, z: number, dt: number, k = 6) { const e = wrap(atan2(x - this.a.x, z - this.a.z) - this.a.p.heading); this.a.p.heading += e * min(1, dt * k); return abs(e) }
}
const Q: XZ = { x: 0, z: 0 }

/** Poses that this folder puts on people, also on those who still walk with the crowd. They fade out by themselves. */
export class Gerak {
  private now = new Map<Person, { n: PoseName | ''; t: number; mirror: boolean }>()
  pasang(p: Person, n: PoseName | '', mirror = false) { const q = this.now.get(p); if (q) { q.n = n; q.mirror = mirror; if (n) q.t = 0 } else if (n && pegang(p, AKU)) this.now.set(p, { n, t: 0, mirror }) }
  /** What they are doing for us right now. */
  apa(p: Person) { return this.now.get(p)?.n ?? '' }
  update(dt: number) { for (const [p, q] of this.now) { if (!p.g.parent) { this.now.delete(p); lepaskan(p, AKU); continue } /* gone home for good */ strike(p, q.n, dt, { mirror: q.mirror, bare: true }); if (!q.n && (q.t += dt) > .7) { this.now.delete(p); lepaskan(p, AKU) } } }
  /** Somebody else has this person from now on. */
  lupa(p: Person) { const q = this.now.get(p); if (!q) return; strike(p, '', 0); this.now.delete(p); lepaskan(p, AKU) }
}

/** Ways round things for people and cats. */
export class Jalur {
  nav: Nav; private t = 0
  constructor(private T: Tuan) { this.nav = new Nav({ h: T.tanah, collide: (p, r) => T.collide(p, r), road: T.road }); for (const d of T.life.desks) this.nav.add(d.s) }
  update(dt: number) { if ((this.t += dt) > 45) { this.t = 0; this.nav.forget() } }
  /** Is there a road between the two? */
  private jalanan(a: XZ, b: XZ, L: number) { for (let k = 3; k < L; k += 3) if (this.T.road(a.x + ((b.x - a.x) * k) / L, a.z + ((b.z - a.z) * k) / L).d < .2) return true; return false }
  /** Null: no way. Undefined: ask again next frame. */
  cari(a: XZ, b: XZ, max = 1400): number[] | null | undefined { const L = hypot(a.x - b.x, a.z - b.z); if (L < 40 && (L < 12 || !this.jalanan(a, b, L)) && this.nav.clear(b.x, b.z) && this.nav.free(a, b)) return [b.x, b.z] /* straight on costs next to nothing, a search does */; if (jatah.cari < 1) return undefined; jatah.cari--; const o: number[] = []; return this.nav.path(a, b, o, null, false, max) && o.length ? (o.push(b.x, b.z), o) : null }
}

const DOTS = 220
/** Soft puffs: exhaust, breath, spray. One draw, nothing while nobody breathes. */
export class Asap {
  private pos = new Float32Array(DOTS * 3); private look = new Float32Array(DOTS * 4); private vel = new Float32Array(DOTS * 3); private life = new Float32Array(DOTS); private span = new Float32Array(DOTS); private kind = new Uint8Array(DOTS); private next = 0; private busy = 0; private pts: THREE.Points; private tint = { value: .8 }
  constructor(scene: THREE.Object3D) {
    const g = new THREE.BufferGeometry(), px = { value: 400 }, size = new THREE.Vector2(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 4))
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uPx: px, uTint: this.tint },
      vertexShader: 'attribute vec4 look;uniform float uPx;varying vec4 k;void main(){k=look;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=look.y<=0.?0.:min(300.,look.x*uPx*projectionMatrix[1][1]/max(.4,-p.z));}',
      fragmentShader: 'uniform float uTint;varying vec4 k;void main(){vec2 q=(gl_PointCoord-.5)*2.;float d=length(q);float n=sin(q.x*4.+k.w)*sin(q.y*3.7-k.w*1.7)*.13+sin(q.x*8.-k.w*3.)*sin(q.y*7.+k.w)*.03;float a=k.y*(k.z>.5?smoothstep(1.,.55,d):smoothstep(1.,.05,d+n)*smoothstep(1.,.62,d));if(a<.004)discard;gl_FragColor=vec4(vec3(1.,.99,.97)*uTint*(.96-.16*q.y)*a,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    this.pts.onBeforeRender = r => { r.getDrawingBufferSize(size); px.value = size.y / 2 }; this.pts.frustumCulled = false; this.pts.renderOrder = 4; this.pts.visible = false; this.pts.userData.dynamic = true; scene.add(this.pts)
  }
  /** `air`: a drop of water that falls, instead of a puff that hangs. */
  tambah(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, k: number, air = false) { const i = this.next, q = i * 3, o = i * 4; this.next = (i + 1) % DOTS; this.pos[q] = x; this.pos[q + 1] = y; this.pos[q + 2] = z; this.vel[q] = vx; this.vel[q + 1] = vy; this.vel[q + 2] = vz; this.life[i] = this.span[i] = life; this.kind[i] = +air; this.look[o] = size; this.look[o + 1] = 0; this.look[o + 2] = +air; this.look[o + 3] = Math.random() * 40; this.sz[i] = size; this.k[i] = k; this.busy = max(this.busy, life) }
  private sz = new Float32Array(DOTS); private k = new Float32Array(DOTS)
  update(dt: number, light: number) {
    if (this.busy <= 0) { this.pts.visible = false; return } this.busy -= dt; this.tint.value = lerp(.16, .86, light); this.pts.visible = true; const { pos, vel, look, life, span } = this
    for (let i = 0; i < DOTS; i++) { const o = i * 4, q = i * 3; if (life[i] <= 0) { look[o + 1] = 0; continue } life[i] -= dt; const u = clamp(life[i] / span[i]); if (this.kind[i]) { vel[q + 1] -= 9 * dt; look[o + 1] = this.k[i] * min(1, u * 3) } else { const e = exp(-dt * 2.4); vel[q] = vel[q] * e + .05 * dt; vel[q + 2] *= e; vel[q + 1] = lerp(.16, vel[q + 1], e); look[o] = this.sz[i] * (2.7 - u * 1.9); look[o + 1] = this.k[i] * min(1, (1 - u) * 8) * u } pos[q] += vel[q] * dt; pos[q + 1] += vel[q + 1] * dt; pos[q + 2] += vel[q + 2] * dt }
    const a = this.pts.geometry.attributes; a.position.needsUpdate = a.look.needsUpdate = true
  }
}

/** Short sounds made of what audio.ts already has. */
export class Bunyi {
  constructor(private s: Sound) {}
  private get on() { return !!this.s.c && !this.s.muted }
  /** A cooling engine: a small hard click of metal. */
  tik(k: number) { if (!this.on || k < .02) return; const f = 2700 + Math.random() * 1500; this.s['tone'](f, f * .86, .035, .03 * k, 'triangle', 0, 0, 0); this.s['tone'](f * 2.31, f * 2.1, .018, .014 * k, 'sine', 0, 0, 0); this.s['puff'](f, 6, .02, .02 * k) }
  /** An annoyed cat. */
  meong(k: number, pan = 0) { if (!this.on || k < .02) return; const f = 610 + Math.random() * 90; this.s['tone'](f * .9, f * 1.18, .13, .06 * k, 'sawtooth', 0, 1250, pan); this.s['tone'](f * 1.17, f * .62, .34, .075 * k, 'sawtooth', .11, 980, pan) }
  /** It jumps down: soft paws, and a short purr of protest. */
  mrr(k: number, pan = 0) { if (!this.on || k < .02) return; for (let i = 0; i < 5; i++) this.s['tone'](330 + i * 34, 350 + i * 40, .034, .035 * k, 'sawtooth', i * .042, 760, pan) }
  /** A tarpaulin rolls down. */
  terpal(k: number) { if (!this.on || k < .03) return; for (let i = 0; i < 6; i++) this.s['puff'](900 + Math.random() * 1500, .7, .13, .035 * k, 'bandpass', i * .16) }
  /** An umbrella snaps open. */
  payung(k: number) { if (!this.on || k < .03) return; this.s['puff'](520, .8, .1, .06 * k); this.s['puff'](2200, 1.2, .05, .03 * k, 'bandpass', .05) }
  kresek(k: number) { if (!this.on || k < .03) return; for (let i = 0; i < 5; i++) this.s['puff'](4200 + Math.random() * 2600, 1.4, .05, .025 * k, 'bandpass', i * .07 + Math.random() * .04) }
}
