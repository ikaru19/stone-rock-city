import * as THREE from 'three'
import type { Sound } from '../audio'
import { SITES } from '../layout'
import { Person } from '../people'
import { P2, Rng, V3, clamp, inPoly, lerp, segGap, smooth, v3 } from '../util'
import type { Combat, FightInput } from './combat'
import type { FightView } from './fightposes'
import type { Rides } from './rides'
import type { State } from './state'
import type { Actor, Bus, People, Place, Ride, XZ } from './types'
import { weaponMesh } from './weapons'

/* ------------------------------------------------------------------ *
 *  FIRECRACKERS. A prank, never a bomb.                               *
 *  The rule everything hangs on: nobody touched, nothing happened. No *
 *  crime, no police, nobody runs; people jump, cover their ears,      *
 *  grumble or laugh and go on. Only when it goes off right beside     *
 *  somebody does it count, and then it counts as a beating: that one  *
 *  door is Combat.burst.                                              *
 *  Host, each frame, after FightView.update: petasan.update(dt, pad). *
 * ------------------------------------------------------------------ */
/** Metres and seconds. */
export const POP = {
  /** in one packet, and what fits in the pocket */ pack: 5, most: 50, /** from the first spark to the bang */ fuse: 1.6,
  /** closer than this to somebody, and nothing solid in between: touched */ hit: 1.6, /** a child this close to where it lies: nothing but a hiss */ kid: 6,
  /** how far a tap throws, and holding the key; how long the key has to be held for all of it */ short: 4.6, far: 12, full: .6, /** and this far to the right: the middle of the picture, not behind your own back */ side: .6,
  /** hands go to the ears up to here, heads turn up to here */ ears: 9, turn: 18, /** ears ring up to here */ ring: 7, /** alarms go off up to here */ alarm: 9,
  /** hurts yourself this much when it goes off in your hand, or lies at your own feet */ hand: 6, foot: 4, /** seconds a face stays black */ soot: 45,
}
const { sin, cos, atan2, hypot, min, max, abs, exp, sqrt, PI, random } = Math, TAU = PI * 2, wrap = (a: number) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI }
const SAY = {
  scold: ['Kaget aku, rek!', 'Jantungku sudah tua, Mas!', 'Kupingku masih dipakai, Mas!', 'Tahun barunya masih lama, Mas!', 'Wis gedhe kok mainan petasan.'], laugh: ['Hahaha! Lagi, Mas!', 'Kaget beneran aku. Hahaha.', 'Kopiku tumpah. Hahaha!', 'Tak kira ban meletus. Hahaha.'],
  kid: ['Lagi! Lagi!', 'Dor! Hahaha!', 'Lho, kok Om itu yang kaget.'], cop: ['Oh, petasan. Tak kira apa.', 'Main yang jauh, Mas. Kopi saya tumpah.', 'Saya catat. Di kepala saja.'], hurt: ['Kupingku! Kupingku!', 'Bajuku baru, Mas!', 'Heh! Alisku mana?'],
  self: ['Aduh. Jangan ada yang lihat, ya.', 'Yang ini nggak usah diceritakan.', 'Panas. Panas. Panas.'], fail: ['Yah, melempem!', 'Kok nggak bunyi, Om?'],
}
type Line = keyof typeof SAY

/** Houses of worship and hospitals, in the old town and around it: here it cannot be lit, and one that lands here stays silent. `more`: single buildings of the old town. */
export function quietPlaces(squares: ReadonlyMap<string, unknown>, more: readonly (XZ & { r: number })[] = []) {
  type Zone = { p: P2[]; x0: number; z0: number; x1: number; z1: number }; const M = 3, zone = (p: P2[]): Zone => { const X = p.map(q => q[0]), Z = p.map(q => q[1]); return { p, x0: min(...X) - M, z0: min(...Z) - M, x1: max(...X) + M, z1: max(...Z) + M } }
  const old = SITES.filter(s => s.id === 'hospital' || s.id === 'mosque' || s.id === 'klenteng').map(s => zone(s.p)), kept = new WeakMap<object, Zone[]>(), KIND = /langgar|vihara|pura|puskesmas|gereja|masjid|klenteng/, NAME = /biara|kapel|gereja|mushola|musala|langgar|masjid|vihara|\bpura\b|klenteng|puskesmas|rumah sakit|\brs\b/i
  const inside = (l: readonly Zone[], x: number, z: number) => { for (const q of l) { if (x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue; if (inPoly(q.p, x, z)) return true; for (let i = 0; i < q.p.length; i++) if (segGap(x, z, q.p[i], q.p[(i + 1) % q.p.length]) < M) return true } return false }
  return (x: number, z: number) => {
    if (inside(old, x, z)) return true; for (const q of more) if (hypot(q.x - x, q.z - z) < q.r) return true
    for (const s of squares.values()) { let l = kept.get(s as object); if (!l) { const sq = (s as { b?: { sq?: { plots?: { p: P2[]; what?: string; name?: string; home?: { type?: string } }[] } } }).b?.sq?.plots; if (!sq) continue; l = sq.filter(q => KIND.test(q.what ?? '') || KIND.test(q.home?.type ?? '') || NAME.test(q.name ?? '')).map(q => zone(q.p)); kept.set(s as object, l) } if (l.length && inside(l, x, z)) return true } return false
  }
}

/* ================================================================== *
 *  1. WHAT IT LOOKS LIKE. All of it is made once and hidden at rest.  *
 * ================================================================== */
const DOTS = 300, PAPER = 220, BIRDS = 14, STEPS = 30, HIDE = new THREE.Matrix4().makeScale(0, 0, 0), UP = v3(0, 1, 0)
const paint = (w: number, draw: (c: CanvasRenderingContext2D) => void) => { const cv = document.createElement('canvas'); cv.width = cv.height = w; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t }
class Fx {
  private pos = new Float32Array(DOTS * 3); private look = new Float32Array(DOTS * 4); private vel = new Float32Array(DOTS * 3); private life = new Float32Array(DOTS); private span = new Float32Array(DOTS); private size = new Float32Array(DOTS); private next = 0; private dots: THREE.Points; private tint = { value: .8 }; private busy = 0
  private paper: THREE.InstancedMesh; private bits = Array.from({ length: PAPER }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, w: 0, t: 99, h: NaN, s: 1, down: true })); private pi = 0; private flying = 0
  private flash: THREE.Sprite; private glow: THREE.Mesh; private ft = 9; private birds: THREE.InstancedMesh; private flock = Array.from({ length: BIRDS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 99, f: 0, s: 1 })); private airborne = false
  private arc: THREE.InstancedMesh; private ring: THREE.Mesh; private ringM: THREE.MeshBasicMaterial; readonly rolls: THREE.Object3D[] = []; readonly soot: THREE.MeshLambertMaterial
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = v3(); private s = v3(); readonly root = new THREE.Group()
  constructor(scene: THREE.Object3D, private floor: (x: number, z: number, near: number) => number, private r: Rng) {
    const g = new THREE.BufferGeometry(), size = new THREE.Vector2(), px = { value: 400 }, inst = (geo: THREE.BufferGeometry, m: THREE.Material, n: number) => { const i = new THREE.InstancedMesh(geo, m, n); i.frustumCulled = false; for (let k = 0; k < n; k++) i.setMatrixAt(k, HIDE); return i }
    // smoke and sparks in one draw: smoke covers what is behind it, sparks only add light
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 4)); this.dots = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uPx: px, uTint: this.tint },
      vertexShader: 'attribute vec4 look;uniform float uPx;varying vec4 k;void main(){k=look;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=look.y<=0.?0.:min(420.,look.x*uPx*projectionMatrix[1][1]/max(.4,-p.z));}',
      fragmentShader: 'uniform float uTint;varying vec4 k;void main(){vec2 q=(gl_PointCoord-.5)*2.;float d=length(q);if(k.z>.5){if(d>1.)discard;gl_FragColor=vec4(vec3(5.,2.4,.7)*k.y*(1.-d)*(1.-d),0.);}else{float n=sin(q.x*4.+k.w)*sin(q.y*3.7-k.w*1.7)*.2+sin(q.x*8.-k.w*3.)*sin(q.y*7.+k.w)*.07;float a=k.y*smoothstep(1.,.05,d+n)*smoothstep(1.,.62,d);if(a<.004)discard;gl_FragColor=vec4(vec3(1.,.985,.95)*uTint*(.95-.2*q.y)*a,a);}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    this.dots.onBeforeRender = r => { r.getDrawingBufferSize(size); px.value = size.y / 2 }; this.dots.frustumCulled = false; this.dots.renderOrder = 4
    const star = paint(128, c => { const f = c.createRadialGradient(64, 64, 0, 64, 64, 60); f.addColorStop(0, '#fff'); f.addColorStop(.16, '#fff2cf'); f.addColorStop(.42, 'rgba(255,170,70,.35)'); f.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = f; c.fillRect(0, 0, 128, 128); c.translate(64, 64); c.fillStyle = 'rgba(255,246,220,.9)'; for (let i = 0; i < 11; i++) { c.rotate(.5712 + (i % 3) * .11); c.beginPath(); c.moveTo(0, -4); c.lineTo(30 + (i * 17) % 30, 0); c.lineTo(0, 4); c.fill() } }), pool = paint(64, c => { const f = c.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, '#ffe8c0'); f.addColorStop(.14, 'rgba(255,205,130,.62)'); f.addColorStop(.32, 'rgba(255,186,104,.26)'); f.addColorStop(.58, 'rgba(255,170,90,.08)'); f.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = f; c.fillRect(0, 0, 64, 64) }), light = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, color: new THREE.Color(7, 6, 4.2), ...light })); this.flash.renderOrder = 5; this.flash.raycast = () => { }; this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: pool, color: new THREE.Color(2.2, 1.7, 1), ...light, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.glow.renderOrder = 2
    this.paper = inst(new THREE.PlaneGeometry(.032, .046), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), PAPER); const C = ['#c8322a', '#d8412f', '#a8231e', '#e0563c', '#f3e7ca'].map(c => new THREE.Color(c)); for (let i = 0; i < PAPER; i++) this.paper.setColorAt(i, C[i % 9 === 8 ? 4 : i % 4]); this.paper.receiveShadow = true
    // a small brown bird: the wing tips stand up, and squeezing the model up and down is the beat of the wings
    { const b = new THREE.BufferGeometry(), P = [0, 0, .1, .024, .012, 0, -.024, .012, 0, 0, 0, -.12, .02, .012, .045, .17, .1, -.02, .02, .012, -.05, -.02, .012, .045, -.02, .012, -.05, -.17, .1, -.02]; b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 7, 8, 9]); b.computeVertexNormals(); this.birds = inst(b, new THREE.MeshLambertMaterial({ color: '#4b3a2c', side: THREE.DoubleSide }), BIRDS) }
    this.ringM = new THREE.MeshBasicMaterial({ color: '#ffd25e', vertexColors: true, transparent: true, opacity: .92, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const tone = (g: THREE.BufferGeometry, f: (i: number) => number) => g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 3 }, (_, i) => f(i / 3 | 0)), 3)); this.arc = inst(tone(new THREE.SphereGeometry(1, 8, 6), () => 1), this.ringM, STEPS)
    this.ring = new THREE.Mesh(tone(new THREE.RingGeometry(.4, .6, 36, 5).rotateX(-PI / 2), i => (i < 37 || i >= 37 * 4 ? .06 : 1)), this.ringM); this.ring.renderOrder = this.arc.renderOrder = 3; for (let i = 0; i < 5; i++) { const o = weaponMesh('petasan'); o.castShadow = o.receiveShadow = false; this.rolls.push(o) }
    this.soot = new THREE.MeshLambertMaterial({ color: '#15110e', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: paint(64, c => { const q = new Rng(12); for (let i = 0; i < 46; i++) { const a = q.range(0, TAU), d = q.next() * 21, x = 32 + cos(a) * d, y = 32 + sin(a) * d, R = q.range(3, 9) * (1.15 - d / 30), f = c.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, 'rgba(255,255,255,.5)'); f.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = f; c.fillRect(0, 0, 64, 64) } }) })
    const probe = new THREE.Mesh(new THREE.PlaneGeometry(.01, .01), this.soot); probe.visible = false; this.root.name = 'petasan'; this.root.userData.dynamic = true; for (const o of [this.dots, this.paper, this.flash, this.glow, this.birds, this.arc, this.ring, ...this.rolls]) { o.visible = false; this.root.add(o) } this.root.add(probe); scene.add(this.root)
  }
  /** kind 1 is a spark, 0 a puff of smoke. */
  dot(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) { const i = this.next, q = i * 3; this.next = (i + 1) % DOTS; this.pos[q] = x; this.pos[q + 1] = y; this.pos[q + 2] = z; this.vel[q] = vx; this.vel[q + 1] = vy; this.vel[q + 2] = vz; this.size[i] = size; this.life[i] = this.span[i] = life; this.look[i * 4 + 2] = kind; this.look[i * 4 + 3] = this.r.range(0, 40); this.busy = max(this.busy, life) }
  /** The burning end. */
  spark(p: V3, n = 1) { const r = this.r; for (; n > 0; n--) this.dot(1, p.x, p.y, p.z, r.range(-.9, .9), r.range(-.2, 1.5), r.range(-.9, .9), r.range(.02, .045), r.range(.1, .26)); if (r.chance(.35)) this.dot(0, p.x, p.y, p.z, r.range(-.1, .1), .35, r.range(-.1, .1), r.range(.05, .09), .5) }
  /** under: beneath a car, so the smoke comes out along the sides. */
  bang(p: V3, ground: number, under: boolean) {
    const r = this.r; this.flash.position.copy(p); this.flash.material.rotation = r.range(0, 6); this.glow.position.set(p.x, ground + .03, p.z); this.ft = 0; const low = p.y - ground < .5
    for (let i = 0; i < 26; i++) { const a = r.range(0, TAU), u = r.range(low ? .05 : -.6, 1), h = sqrt(max(0, 1 - u * u)), v = r.range(3, 9); this.dot(1, p.x, p.y + .03, p.z, cos(a) * h * v, u * v, sin(a) * h * v, r.range(.02, .05), r.range(.12, .34)) }
    for (let i = 0; i < 17; i++) { const a = r.range(0, TAU), v = r.range(.5, 2.6) * (under ? 2.3 : 1); this.dot(0, p.x + cos(a) * .08, p.y + r.range(.02, .2), p.z + sin(a) * .08, cos(a) * v, r.range(.25, 1.7), sin(a) * v, r.range(.42, .85), r.range(1.2, 3.3)) }
    for (let i = 0; i < 58; i++) { const b = this.bits[this.pi = (this.pi + 1) % PAPER], a = r.range(0, TAU), v = r.range(1.6, 7); b.x = p.x; b.y = p.y + .04; b.z = p.z; b.vx = cos(a) * v; b.vz = sin(a) * v; b.vy = r.range(1.2, 6.4); b.a = r.range(0, 6); b.b = r.range(0, 6); b.w = r.range(5, 15); b.t = 0; b.h = NaN; b.s = r.range(.6, 1.35); b.down = false } this.flying = 6
  }
  /** Sparrows that sat about, up and away. */
  scatter(p: XZ, free: (x: number, z: number) => boolean) {
    const r = this.r, side = r.range(0, TAU); this.flock.forEach((b, i) => { const a = side + (i % 2) * 2.1 + r.range(-.5, .5), d = r.range(5.5, 13), x = p.x + sin(a) * d, z = p.z + cos(a) * d; b.t = 99; if (!free(x, z)) return; const v = r.range(4.4, 6.6); b.x = x; b.z = z; b.y = this.floor(x, z, 1e3) + .05; b.vx = sin(a + r.range(-.5, .5)) * v; b.vz = cos(a + r.range(-.5, .5)) * v; b.vy = r.range(2.6, 4.4); b.t = -r.range(.06, .4); b.f = r.range(0, 6); b.s = r.range(.85, 1.2) }); this.airborne = true
  }
  /** Where it would go: dots along the way and a ring where it comes to lie. hot: 0..1, how soon it goes off in your hand. */
  line(P: readonly V3[], n: number, hot: number) {
    const on = n > 1; if (this.arc.visible !== on) this.arc.visible = this.ring.visible = on; if (!on) return; this.ringM.color.setRGB(1, lerp(.64, .07, hot), lerp(.11, .03, hot)); for (let i = 0; i < STEPS; i++) { if (i >= n || i < 1) this.arc.setMatrixAt(i, HIDE); else { const s = lerp(.022, .06, i / n); this.arc.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(P[i])) } } this.arc.instanceMatrix.needsUpdate = true; const e = P[n - 1]; this.ring.position.set(e.x, this.floor(e.x, e.z, e.y) + .035, e.z); this.ring.scale.setScalar(hot > 0 ? 1 + .12 * sin(hot * 40) : 1)
  }
  /** light: 1 by day, near 0 at night, for the smoke. */
  update(dt: number, light: number) {
    if (this.ft < .16) { const u = this.ft; this.ft += dt; const f = u < .075 ? 1 : 0, g = 1 - u / .16; this.flash.visible = f > 0; this.flash.scale.setScalar(1.25 + u * 11); this.glow.visible = true; this.glow.scale.setScalar(10); (this.glow.material as THREE.MeshBasicMaterial).opacity = g * g * lerp(1, .42, light) } else if (this.glow.visible) this.glow.visible = this.flash.visible = false
    if (this.busy > 0) {
      this.busy -= dt; this.tint.value = lerp(.2, .92, light) + (this.ft < .1 ? 1.4 : 0); const { pos, vel, look, life, span, size } = this; for (let i = 0; i < DOTS; i++) {
        const q = i * 3, o = i * 4; if (life[i] <= 0) { look[o + 1] = 0; continue } life[i] -= dt; const u = clamp(life[i] / span[i]), spark = look[o + 2] > .5; if (spark) { vel[q + 1] -= 9 * dt; look[o] = size[i]; look[o + 1] = u } else { const k = exp(-dt * 3.2); vel[q] = vel[q] * k + .22 * dt; vel[q + 1] = lerp(.28, vel[q + 1], k); vel[q + 2] *= k; look[o] = size[i] * (1.35 - u * .85); look[o + 1] = .5 * smooth(0, .75, u) * smooth(1, .93, u) }
        pos[q] += vel[q] * dt; pos[q + 1] += vel[q + 1] * dt; pos[q + 2] += vel[q + 2] * dt }
      const g = this.dots.geometry; g.attributes.position.needsUpdate = g.attributes.look.needsUpdate = true; this.dots.visible = this.busy > 0 }
    if (this.flying > 0) { // scraps shoot up, brake at once and come down swaying; then they lie there until newer ones take their place
      this.flying -= dt; this.paper.visible = true; for (let i = 0; i < PAPER; i++) {
        const b = this.bits[i]; if (b.down) continue; b.t += dt; const k = exp(-dt * 3.6); b.vx *= k; b.vz *= k; b.vy = lerp(-.95 - (i % 5) * .13, b.vy, exp(-dt * 2.6)); b.x += (b.vx + sin(b.t * b.w * .5 + b.a) * .35) * dt; b.z += (b.vz + cos(b.t * b.w * .42 + b.b) * .35) * dt; b.y += b.vy * dt; if (Number.isNaN(b.h) && b.vy < 0) b.h = this.floor(b.x, b.z, b.y + .2); if (b.y < b.h + .008) { b.y = b.h + .006 + (i % 7) * .0008; b.down = true }
        this.paper.setMatrixAt(i, this.m.compose(this.v.set(b.x, b.y, b.z), this.q.setFromEuler(b.down ? this.e.set(-PI / 2 + ((i % 5) - 2) * .06, 0, b.a, 'YXZ') : this.e.set(b.a + b.t * b.w, b.b + b.t * b.w * .7, b.t * 3)), this.s.setScalar(b.s))) } this.paper.instanceMatrix.needsUpdate = true }
    if (this.airborne) { let any = false; this.flock.forEach((b, i) => { b.t += dt; const on = b.t > 0 && b.t < 6; if (b.t < 6) any = true; if (on) { b.vy = lerp(1.3, b.vy, exp(-dt * .8)); b.vx *= 1 + dt * .12; b.vz *= 1 + dt * .12; b.x += (b.vx + sin(b.t * 3 + i) * .8) * dt; b.z += (b.vz + cos(b.t * 2.6 + i) * .8) * dt; b.y += b.vy * dt; b.f += dt * 62; const s = b.s * smooth(6, 4.6, b.t) * smooth(0, .05, b.t); this.m.compose(this.v.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(-.3, atan2(b.vx, b.vz), sin(b.t * 2 + i) * .3, 'YXZ')), this.s.set(s, s * sin(b.f), s)) } this.birds.setMatrixAt(i, on ? this.m : HIDE) }); this.airborne = any; this.birds.visible = any; this.birds.instanceMatrix.needsUpdate = true }
  }
  clear() { this.life.fill(0); this.busy = .01; this.ft = 9; for (const b of this.bits) b.down = true; for (let i = 0; i < PAPER; i++) this.paper.setMatrixAt(i, HIDE); this.paper.instanceMatrix.needsUpdate = true; this.paper.visible = false; this.flying = 0; for (const b of this.flock) b.t = 99; this.airborne = false; this.birds.visible = false; for (const o of this.rolls) o.visible = false; this.line([], 0, 0) }
}

/** Black smudges cut to somebody's own face or chest: little patches laid on the skin and hung on the bone. Null when there is nothing to lay them on. */
function smudge(p: Person, mat: THREE.Material, bone: 2 | 4, n: number, r: Rng): THREE.Mesh | null {
  const g = (p.g.children.find(o => (o as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh | undefined)?.geometry, P = g?.attributes.position, N = g?.attributes.normal, I = g?.attributes.skinIndex, W = g?.attributes.skinWeight; if (!P || !N || !I || !W) return null
  const [y0, y1, rest, wide] = bone === 4 ? [1.545, 1.7, 1.525, .03] : [1.12, 1.4, 1.235, .055], z0 = bone === 4 ? .006 : -.022, at: number[] = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < y0 || y > y1 || N.getZ(i) < .3) continue; let w = 0; for (let e = 0; e < 4; e++) if (I.getComponent(i, e) === bone) w += W.getComponent(i, e); if (w > .55) at.push(i) } if (at.length < 4) return null
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], a = v3(), t = v3(), b = v3(), c = v3(), put: V3[] = []; for (let k = 0, tries = 0; k < n && tries < 60; tries++) {
    const i = r.pick(at); a.set(P.getX(i), P.getY(i), P.getZ(i)); if (put.some(q => q.distanceTo(a) < wide * .8)) continue; put.push(a.clone()); k++; const m = v3(N.getX(i), N.getY(i), N.getZ(i)).normalize(), s = wide * r.range(.75, 1.5), w = r.range(0, TAU), o = pos.length / 3; t.crossVectors(UP, m); if (t.lengthSq() < .01) t.set(1, 0, 0); t.normalize().applyAxisAngle(m, w); b.crossVectors(m, t)
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.copy(a).addScaledVector(m, .006).addScaledVector(t, x * s).addScaledVector(b, y * s); c.z -= .25 * (x * x + y * y) * s * s * 6; pos.push(c.x, c.y - rest, c.z - z0); nor.push(m.x, m.y, m.z); uv.push(x * .5 + .5, y * .5 + .5) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); const mesh = new THREE.Mesh(o, mat); mesh.name = 'cemong'; p.bones[bone].add(mesh); return mesh
}

/* ================================================================== *
 *  2. WHAT IT SOUNDS LIKE                                             *
 * ================================================================== */
type Raw = { out: GainNode; noise: AudioBuffer; tone(f0: number, f1: number, len: number, v: number, type?: OscillatorType, when?: number, form?: number, pan?: number): void; puff(f: number, q: number, len: number, v: number, type?: BiquadFilterType, when?: number): void }
class Noises {
  private fizz: GainNode | null = null; private was = 0
  constructor(private snd: Sound) {}
  private get raw() { return this.snd as unknown as Raw } private get on() { return !!this.snd.c && !this.snd.muted }
  private burst(type: BiquadFilterType, f0: number, f1: number, len: number, v: number, when: number, pan: number) {
    const c = this.snd.c!, t = c.currentTime + when, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.raw.noise; b.type = type; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); p.pan.value = clamp(pan, -1, 1); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b).connect(g).connect(p).connect(this.raw.out); s.start(t, random() * 2.4, len + .05)
  }
  /** k: 0..1 how near. ring: 0..1 how much the ears suffer. The street answers a few times, duller each time and from the other side. */
  bang(k: number, pan: number, ring: number) {
    if (!this.on || k < .02) return; const r = .92 + random() * .16; this.burst('highpass', 1500 * r, 2600, .045, .85 * k * k, 0, pan * .7); this.burst('lowpass', 2600 * r, 260, .2, .95 * k, 0, pan * .7); this.raw.tone(170 * r, 42, .17, .5 * k, 'triangle', 0, 0, pan * .4)
    let w = .09 + random() * .03, v = .34, f = 1500, s = pan > 0 ? -1 : 1; for (let i = 0; i < 5; i++) { this.burst('lowpass', f * r, f * .3, .2 + i * .07, v * k, w, s * (.75 - i * .1)); w += .1 + i * .045 + random() * .03; v *= .6; f *= .66; s = -s } this.burst('bandpass', 520, 180, 1.5, .07 * k, .12, 0)
    if (ring > 0) { const c = this.snd.c!, t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045 * ring, t + .06); g.gain.setTargetAtTime(0, t + .35, .55 + ring * .3); g.connect(this.raw.out); for (const [q, a] of [[5650, 1], [5673, .7]]) { const o = c.createOscillator(), h = c.createGain(); o.frequency.value = q; h.gain.value = a; o.connect(h).connect(g); o.start(t); o.stop(t + 3.6) } }
  }
  dud(k: number, pan: number) { if (!this.on || k < .02) return; this.burst('highpass', 5200, 1900, .75, .2 * k, 0, pan); this.burst('bandpass', 900, 300, .12, .12 * k, .62, pan) }
  hop(k: number) { if (this.on && k > .05) this.raw.puff(2100 + random() * 500, 2.4, .035, .1 * k) }
  lighter() { if (this.on) { this.raw.puff(4600, 1.5, .03, .1); this.raw.tone(2600, 1700, .02, .03, 'square', .012, 0, .1) } }
  wings(k: number) { if (this.on && k > .05) for (let i = 0; i < 9; i++) this.raw.puff(1300 + random() * 900, 1.6, .035, .05 * k * (1 - i / 12), 'bandpass', .1 + i * .055 + random() * .02) }
  /** One steady hiss for whatever burns; k = how near the loudest one is. */
  hiss(k: number) {
    const c = this.snd.c; if (!c || this.snd.muted) k = 0; if (k === this.was || !c) return; if (!this.fizz) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = (this.fizz = c.createGain()); s.buffer = this.raw.noise; s.loop = true; b.type = 'highpass'; b.frequency.value = 4300; g.gain.value = 0; s.connect(b).connect(g).connect(this.raw.out); s.start() } this.was = k; this.fizz.gain.setTargetAtTime(k * .055, c.currentTime, .02)
  }
}

/* ================================================================== *
 *  3. HANDS TO THE EARS: arms laid over a pose that is already drawn  *
 * ================================================================== */
const N = v3(), W = v3(), U = v3(), F = v3(), T = v3(), H = v3(), QU = new THREE.Quaternion(), QE = new THREE.Quaternion(), QH = new THREE.Quaternion(), DOWN = v3(0, -1, 0), AX = v3(1, 0, 0), UPPER = .28, FORE = .253
/** Puts a wrist at `to` (in the space of the chest), elbow outwards. s: 1 left, -1 right. k: how much of it. */
function lay(p: Person, s: 1 | -1, to: V3, k: number, out = 1) {
  const B = p.bones, [sh, el, ha] = s > 0 ? [B[5], B[6], B[7]] : [B[8], B[9], B[10]]; N.subVectors(to, sh.position); const l = clamp(N.length(), .16, .525); N.normalize(); const ca = clamp((UPPER * UPPER + l * l - FORE * FORE) / (2 * UPPER * l), -1, 1)
  W.set(s * out, -.6, -.15); W.addScaledVector(N, -W.dot(N)).normalize(); U.copy(N).multiplyScalar(ca).addScaledVector(W, sqrt(1 - ca * ca)); F.copy(N).multiplyScalar(l).addScaledVector(U, -UPPER).normalize(); QU.setFromUnitVectors(DOWN, U); F.applyQuaternion(QE.copy(QU).invert()); QU.multiply(QE.setFromAxisAngle(UP, atan2(F.x, F.z)))
  sh.quaternion.slerp(QU, k); el.quaternion.slerp(QE.setFromAxisAngle(AX, -atan2(hypot(F.x, F.z), -F.y)), k); ha.quaternion.slerp(QH.identity(), k)
}
const nod = (b: THREE.Object3D, x: number, y: number, z: number) => b.quaternion.multiply(QH.setFromEuler(EU.set(x, y, z))), EU = new THREE.Euler()
/** Somebody who heard it. `then`: what they make of it once their hands come down again. */
type React = { a: Actor; t: number; x: number; z: number; ears: number; then: '' | 'laugh' | 'scold'; len: number; say: Line | null }
/** Somebody it went off beside. */
type Burnt = { p: Person; a: XZ; t: number; hop: number; puff: number; soot: THREE.Mesh[] }
type Fly = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; spin: number; a: number; dud: string; down: boolean; mesh: THREE.Object3D | null }

export type PopHost = {
  scene: THREE.Object3D; combat: Combat; view: FightView; state: State; folk: People & { readonly kids: Actor[] }; rides: Rides; bus: Bus; snd: Sound; place: Place
  /** distance to the first wall */ ray(o: V3, d: V3, max: number): number
  /** height of the floor that something at height `near` falls on */ floor(x: number, z: number, near: number): number
  /** places of worship and hospitals */ quiet(x: number, z: number): boolean
  /** 0..1, how loud something is that happens there and carries `far` metres; and which way the player looks */ loud(x: number, z: number, far: number): number; look(): number
  /** Smash.startle: the alarm of a parked vehicle, true when it goes off */ alarm(r: Ride): boolean; /** a jolt for the camera, 0..1 */ shake(k: number): void; /** 0 day .. 1 night */ night(): number; /** what the throwing key is called */ key(): string
}
const DIM = (r: Ride): [number, number] => (r.car ? [r.car.m.spec.W / 2, r.car.m.spec.L / 2] : [.3, .95])
/** Metres to the left and ahead of its middle, and how far outside of it. */
const gapTo = (r: Ride, p: XZ): [number, number, number] => { const s = sin(r.heading), c = cos(r.heading), dx = p.x - r.x, dz = p.z - r.z, a = dx * c - dz * s, b = dx * s + dz * c, [hw, hl] = DIM(r); return [a, b, hypot(max(0, abs(a) - hw), max(0, abs(b) - hl))] }
export class Petasan {
  /** burning in the hand: seconds since it was lit, how far it will go (0..1), and has the key been let go? */ lit: { t: number; k: number; go: boolean } | null = null
  /** For checks: lit, bangs, duds, how often in the hand, people who went down, people who only jumped. */ stats = { lit: 0, bangs: 0, duds: 0, hand: 0, touched: 0, startled: 0 }
  private fx: Fx; private ear: Noises; private rng = new Rng(4242); private fly: Fly[] = []; private react: React[] = []; private burnt: Burnt[] = []; private self: Actor | null = null
  private want = 0; private hide = 0; /** 0..1: the camera leans over the shoulder this much, so the back is not in the way of the line */ aim = 0; private nagT = 0; private birdT = 0; private told = false; private path = Array.from({ length: STEPS }, () => v3()); private o = v3(); private d = v3(); private h = v3(); private g: Fly = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, spin: 0, a: 0, dud: '', down: false, mesh: null }
  constructor(private w: PopHost) { this.fx = new Fx(w.scene, w.floor, this.rng); this.ear = new Noises(w.snd) }
  /** Is one burning, in the hand or on the ground? */ get hot() { return !!this.lit || this.fly.length > 0 }

  /** Before a teleport, a new game, hospital: nothing burns any more and all faces are clean. */
  clear() { this.lit = null; this.want = this.hide = this.watch = 0; this.fly.length = this.react.length = 0; for (const b of this.burnt) this.wash(b); this.burnt.length = 0; this.fx.clear(); this.ear.hiss(0) }
  /** Once per frame, after everybody has been drawn. */
  update(dt: number, inp: FightInput) {
    const c = this.w.combat, me = c.me; this.nagT -= dt; this.birdT -= dt; this.want -= dt; if (dt <= 0) return; this.aim = lerp(this.aim, (this.lit && !this.lit.go && this.lit.t > .15) || ((this.watch -= dt) > 0 && abs(wrap(this.w.look() - this.way)) < .9) ? .62 : 0, 1 - exp(-dt * 9)) /* and past your own shoulder until the smoke is gone, as long as you look that way */; if (this.aim < .002) this.aim = 0; if (me.hand === 'petasan' || this.lit) this.hand(dt, inp); else if (this.told) this.told = false
    // no second one in the hand until the arm has come back
    if (this.hide > 0) { this.hide -= dt; const h = this.held(); if (h) h.g.visible = false }
    let near = this.lit ? 1 : 0; for (let i = this.fly.length - 1; i >= 0; i--) { const f = this.fly[i]; near = max(near, this.w.loud(f.x, f.z, 16)); this.step(f, dt, true); f.t += dt; if (f.mesh) { f.mesh.position.set(f.x, f.y, f.z); f.mesh.rotation.set(f.down ? PI / 2 : f.a, f.spin, 0, 'YXZ'); this.fx.spark(this.o.set(0, .145, 0).applyEuler(f.mesh.rotation).add(f.mesh.position), 2) } if (f.t < POP.fuse) continue; this.fly.splice(i, 1); if (f.mesh) f.mesh.visible = false; this.bang(this.h.set(f.x, f.y, f.z), f.dud, false) }
    this.ear.hiss(near); if (this.react.length) this.act(dt); if (this.burnt.length) this.smoke(dt); this.fx.update(dt, 1 - this.w.night())
  }
  /** seconds left to look on after a throw, and which way it went */ private watch = 0; private way = 0
  private held() { return this.w.view.get(this.w.combat.me.p)?.held ?? null }
  private who(): Actor { const m = this.w.combat.me; const s = (this.self ??= { p: m.p, x: 0, z: 0, v: 0, by: 'player', brave: 1 }); s.p = m.p; s.x = m.x; s.z = m.z; return s }
  private say(a: Actor, l: Line) { this.w.bus.emit({ t: 'shout', text: this.rng.pick(SAY[l]), who: a }) }

  /* ---------------- in the hand ---------------- */
  private hand(dt: number, inp: FightInput) {
    const { combat: c, state, bus } = this.w, me = c.me, L = this.lit; if (!this.told) { this.told = true; if (!state.d.flags.tahuPetasan) { state.d.flags.tahuPetasan = true; bus.emit({ t: 'note', text: `${this.w.key()} buat lempar. Tahan biar jauh, tapi jangan kelamaan.` }) } }
    if (inp.struck && !L) this.want = .4
    if (!L) {
      if (this.want <= 0 || me.act !== 'free' || this.hide > 0 || state.d.petasan < 1 || state.out) return; this.want = 0; if (this.w.quiet(me.x, me.z)) { if (this.nagT <= 0) { this.nagT = 2.5; bus.emit({ t: 'shout', text: 'Jangan di sini.', who: this.who() }) } return }
      c['set'](me, 'busy', 'throw', .8); this.lit = { t: 0, k: 0, go: false }; this.stats.lit++; this.ear.lighter(); c.aiming = true; return
    }
    // knocked over, into a car, arrested: it slips out of the hand
    if (me.act !== 'busy' || me.move !== 'throw') { this.toss(this.grip(), me.heading, 0, true); return }
    const T = this.w.view.get(me.p)?.timing('throw'), k = T ? min(1, .8 / T.end) : .74, top = (T?.wind ?? .3) * k, let_ = (T?.hit ?? .47) * k; L.t += dt; c.aiming = true; me.heading += clamp(wrap(inp.yaw - me.heading), -dt * 11, dt * 11)
    if (!L.go && !inp.strike) L.go = true; if (!L.go) { L.k = clamp((L.t - .16) / (POP.full - .16)); if (me.mt >= top) me.hold = dt * 2 + .001 /* the arm waits behind the head */ } else me.hold = 0
    const p = this.grip(); this.fx.spark(p, 2); if (L.t >= POP.fuse) { this.lit = null; this.fx.line([], 0, 0); this.spent(); this.stats.hand++; this.bang(this.h.copy(p), this.child(p) ? 'kid' : '', true); return }
    if (L.go && me.mt >= let_) { this.toss(p, inp.yaw, L.k); return }
    if (L.t > .2 && !L.go) this.trace(p, inp.yaw, L.k, L.t); else this.fx.line([], 0, 0)
  }
  /** Where the hand is, or about there. */
  private grip() { const h = this.held(), m = this.w.combat.me; if (h?.id === 'petasan') return h.at(.145, this.o); return this.o.set(m.x + sin(m.heading) * .3 - cos(m.heading) * .2, m.p.g.position.y + 1.5 * m.size, m.z + cos(m.heading) * .3 + sin(m.heading) * .2) }
  private spent() { this.hide = .55; this.w.state.burn(); if (!this.w.state.d.petasan) this.w.bus.emit({ t: 'note', text: 'Petasannya habis.' }) }
  /** The throw that comes down `D` metres in front of the player, flat enough to land before the fuse is out. */
  private send(f: Fly, p: V3, yaw: number, k: number) { const m = this.w.combat.me, D = lerp(POP.short, POP.far, k), t = lerp(.72, .84, k), x = m.x + sin(yaw) * D - cos(yaw) * POP.side, z = m.z + cos(yaw) * D + sin(yaw) * POP.side, y = clamp(this.w.floor(x, z, p.y), p.y - 5, p.y + 1); f.x = p.x; f.y = p.y; f.z = p.z; f.vx = (x - p.x) / t; f.vz = (z - p.z) / t; f.vy = (y - p.y + 4.9 * t * t) / t; f.down = false }
  private toss(p: V3, yaw: number, k: number, slip = false) {
    const L = this.lit!, f: Fly = { ...this.g, t: L.t, spin: yaw, a: 0, dud: '', mesh: this.fx.rolls.find(o => !o.visible) ?? null }; this.lit = null; this.fx.line([], 0, 0); if (slip) { f.x = p.x; f.y = p.y; f.z = p.z; f.vx = sin(yaw) * .6; f.vz = cos(yaw) * .6; f.vy = .4 } else { this.send(f, p, yaw, k); this.way = yaw; this.watch = POP.fuse - L.t + 1.5; this.w.combat.noise('swish', this.w.combat.me, .5) }
    if (f.mesh) f.mesh.visible = true; this.fly.push(f); this.spent()
  }
  /** The same steps as the real flight, only faster. */
  private trace(p: V3, yaw: number, k: number, t: number) { const g = this.g, P = this.path; g.t = t + .14; this.send(g, p, yaw, k); let n = 0; for (; n < STEPS && g.t < POP.fuse; n++) { P[n].set(g.x, g.y, g.z); if (g.down && hypot(g.vx, g.vz) < .4) { n++; break } this.step(g, .05, false); g.t += .05 } this.fx.line(P, n, smooth(1.05, 1.5, t)) }

  /* ---------------- in the air and on the ground ---------------- */
  private step(f: Fly, dt: number, real: boolean) {
    const W = this.w; for (let n = Math.ceil(dt / .026), h = dt / n; n > 0; n--) {
      const v = hypot(f.vx, f.vz); if (f.down) { const k = exp(-h * 5.5); f.vx *= k; f.vz *= k; f.spin += v * h * 6; if (v < .05) return } else { f.vy -= 9.8 * h; f.a += h * 14 }
      if (v > .05) { const l = v * h + .05; if (W.ray(this.o.set(f.x, f.y + .02, f.z), this.d.set(f.vx / v, 0, f.vz / v), l) < l) { f.vx *= -.28; f.vz *= -.28; if (real) this.ear.hop(W.loud(f.x, f.z, 22)) } }
      const was = f.y; f.x += f.vx * h; f.z += f.vz * h; if (!f.down) f.y += f.vy * h; this.beside(f, was, real)
      const y = W.floor(f.x, f.z, max(was, f.y)) + .016; if (f.y > y + .1) { f.down = false; continue } if (f.y > y && !f.down) continue; f.y = y; if (f.down) continue
      if (real && !f.dud) f.dud = this.child(f) ? 'kid' : W.quiet(f.x, f.z) ? 'quiet' : ''; if (real) this.ear.hop(W.loud(f.x, f.z, 22) * clamp(-f.vy / 5)); if (f.vy < -1.4) { f.vy *= -.3; f.vx *= .42; f.vz *= .42 } else { f.vy = 0; f.down = true }
    }
  }
  /** Bounces off parked vehicles, or rolls under them. */
  private beside(f: Fly, was: number, real: boolean) {
    for (const r of this.w.rides.all) {
      if (abs(r.x - f.x) > 3 || abs(r.z - f.z) > 3 || r.driver) continue; const s = sin(r.heading), c = cos(r.heading), dx = f.x - r.x, dz = f.z - r.z, a = dx * c - dz * s, b = dx * s + dz * c, [hw, hl] = DIM(r); if (abs(a) > hw || abs(b) > hl) continue; const S = r.car?.m.spec, y = f.y - r.g.position.y, top = S ? (abs(b) > hl * .55 ? S.belt : S.H) : .8, low = S ? .24 : .3; if (y < low || y > top) continue
      if (was - r.g.position.y >= top && f.vy < 0) { f.y = r.g.position.y + top; f.vy = -f.vy * .3; f.vx *= .7; f.vz *= .7 } else { const u = hw - abs(a), v = hl - abs(b), k = .3; if (u < v) { const e = a < 0 ? -1 : 1, vn = f.vx * c - f.vz * s; f.x += c * e * u; f.z -= s * e * u; if (vn * e < 0) { f.vx -= c * vn * (1 + k); f.vz += s * vn * (1 + k) } } else { const e = b < 0 ? -1 : 1, vn = f.vx * s + f.vz * c; f.x += s * e * v; f.z += c * e * v; if (vn * e < 0) { f.vx -= s * vn * (1 + k); f.vz -= c * vn * (1 + k) } } f.vx *= .6; f.vz *= .6 }
      if (real) this.ear.hop(this.w.loud(f.x, f.z, 22)); return
    }
  }
  private child(p: XZ) { for (const k of this.w.folk.kids) if (hypot(k.x - p.x, k.z - p.z) < POP.kid) return true; return false }

  /* ---------------- the bang ---------------- */
  /** Adults on foot who stand close enough, with nothing solid between them and the bang. */
  private touched(p: V3) {
    const out: Actor[] = []; for (const a of this.w.folk.near(p.x, p.z, POP.hit, true)) {
      if (a.p.look.kid || a.by === 'jatuh' || a.by === 'jack') continue; const y = a.p.g.position.y, tall = (a.p.sit ? .75 : 1) * a.p.look.height; if (p.y > y + 2.2 || p.y < y - 1.2 || this.w.combat.has(a)?.safe) continue
      const o = this.o.set(p.x, p.y + .22, p.z), d = this.d.set(a.x - p.x, y + tall - o.y, a.z - p.z), L = d.length(); if (L > .3 && this.w.ray(o, d.divideScalar(L), L) < L - .2) continue; out.push(a)
    } return out
  }
  private bang(p: V3, dud: string, hand: boolean) {
    const W = this.w, me = W.combat.me, dx = p.x - me.x, dz = p.z - me.z, far = hypot(dx, dz), pan = far < .5 ? 0 : clamp(-sin(atan2(dx, dz) - W.look()) * min(1, far / 6), -1, 1); if (!dud) dud = this.child(p) ? 'kid' : W.quiet(p.x, p.z) ? 'quiet' : ''
    if (dud) { // pssst
      this.stats.duds++; this.ear.dud(W.loud(p.x, p.z, 26), pan); for (let i = 0; i < 7; i++) this.fx.dot(0, p.x, p.y + .03, p.z, this.rng.range(-.25, .25), this.rng.range(.4, 1.1), this.rng.range(-.25, .25), this.rng.range(.1, .2), this.rng.range(.6, 1.3)); W.bus.emit({ t: 'note', text: dud === 'kid' ? 'Melempem. Ada anak kecil di dekatnya.' : 'Melempem. Bukan tempatnya.' })
      if (dud === 'kid') { let k: Actor | null = null, b = 13; for (const a of W.folk.kids) { const d = hypot(a.x - p.x, a.z - p.z); if (d < b) { b = d; k = a } } if (k && this.rng.chance(.8)) this.say(k, 'fail') } return }
    this.stats.bangs++; const y = W.floor(p.x, p.z, p.y); this.fx.bang(p, y, W.rides.all.some(q => q.car && abs(q.x - p.x) < 3 && abs(q.z - p.z) < 3 && gapTo(q, p)[2] <= 0)); this.ear.bang(W.loud(p.x, p.z, 90), pan, clamp(1.15 - far / POP.ring)); W.shake(clamp(.95 - far / 13) * .8); const hit = this.touched(p), own = hand || (far < POP.hit && abs(p.y - me.p.g.position.y) < 1.6 && !me.down && !me.felled)
    if (own) this.oops(p, hand); if (hit.length && W.combat.burst(hit, p.x, p.z)) { this.stats.touched += hit.length; hit.forEach((a, i) => { this.singe(a.p, a, .34); if (i < 2) this.say(a, 'hurt') }) } else this.startle(p, own)
    this.things(p)
  }
  /** In your own hand, or at your own feet. */
  private oops(p: V3, hand: boolean) {
    const W = this.w, me = W.combat.me; this.singe(me.p, me, 0); W.state.hurt(hand ? POP.hand : POP.foot, 'petasan', p); if (me.act === 'free' || me.act === 'busy') { W.combat['set'](me, 'reel', 'stagger', .95, .8); if (!hand) { const d = hypot(me.x - p.x, me.z - p.z) || 1; me.px += ((me.x - p.x) / d) * 1.6; me.pz += ((me.z - p.z) / d) * 1.6 } } this.say(this.who(), 'self')
  }
  private singe(p: Person, a: XZ, hop: number) { const old = this.burnt.find(b => b.p === p); if (old) { old.t = 0; old.hop = hop; return } if (this.burnt.length > 7) this.wash(this.burnt.shift()!); const soot = [smudge(p, this.fx.soot, 4, 15, this.rng), smudge(p, this.fx.soot, 2, 8, this.rng)].filter(m => !!m); this.burnt.push({ p, a, t: 0, hop, puff: 0, soot }) }
  private wash(b: Burnt) { for (const m of b.soot) { m.removeFromParent(); m.geometry.dispose() } }
  /** They leave the ground for a moment, their clothes smoke for a while, and the face stays black for longer. */
  private smoke(dt: number) {
    for (let i = this.burnt.length - 1; i >= 0; i--) {
      const b = this.burnt[i], g = b.p.g; b.t += dt; if (b.t > POP.soot || !g.parent) { this.wash(b); this.burnt.splice(i, 1); continue } if (b.t < b.hop) g.position.y = this.w.floor(b.a.x, b.a.z, g.position.y) + sin((b.t / b.hop) * PI) * .42
      if (b.t < 7 && g.visible && (b.puff -= dt) < 0) { b.puff = lerp(.07, .4, b.t / 7); const r = this.rng; b.p.bones[r.chance(.7) ? 2 : 4].getWorldPosition(this.h); this.fx.dot(0, this.h.x + r.range(-.14, .14), this.h.y + r.range(-.05, .15), this.h.z + r.range(-.14, .14), r.range(-.12, .12), r.range(.3, .7), r.range(-.12, .12), r.range(.12, .26), r.range(.9, 1.7)) } }
  }

  /* ---------------- everybody else: a fright, a laugh, and on they go ---------------- */
  private startle(p: V3, mine: boolean) {
    const W = this.w, r = this.rng; let said = 0, cop = false, child = false; for (const a of W.folk.near(p.x, p.z, POP.turn, true).map(a => ({ a, d: hypot(a.x - p.x, a.z - p.z) })).sort((q, s) => q.d - s.d)) {
      const { a: m, d } = a; if (this.react.length > 23) break; if (W.combat.has(m) || m.by === 'jatuh' || m.by === 'jack' || m.v > 2.4 || !m.p.g.visible || this.react.some(q => q.a === m)) continue; const kid = !!m.p.look.kid, police = m.by === 'police', close = d < POP.ears, then = kid ? 'laugh' : police ? (r.chance(.5) ? 'scold' : '') : close || r.chance(.4) ? (mine || r.chance(.45) ? 'laugh' : 'scold') : ''
      let say: Line | null = null; if (said < 3) { if (kid) { if (!child) { child = true; say = 'kid' } } else if (police) { if (!cop && d < 14) { cop = true; say = 'cop' } } else if (then && d < 13 && r.chance(said ? .5 : .95)) say = then; if (say) said++ }
      const ears = close || kid ? r.range(.75, 1.35) : 0; this.react.push({ a: m, t: -(d / 90 + r.range(.05, .2)), x: p.x, z: p.z, ears, then, len: r.range(1.3, 2.4), say }); this.stats.startled++
      const w = (m as Actor & { w?: { hold: number; face: number | null; legs: { cross?: unknown }[]; role: string } | null }).w; if (m.by || m.p.sit || !w || w.role === 'sit' || w.legs[0]?.cross || w.hold > .5) continue; w.hold = ears + r.range(.7, 1.9); w.face = atan2(p.x - m.x, p.z - m.z) // a moment, then on with the day
    }
  }
  private act(dt: number) {
    for (let i = this.react.length - 1; i >= 0; i--) {
      const q = this.react[i], p = q.a.p, B = p.bones; q.t += dt; if (q.t < 0) continue; const end = q.ears + .2 + (q.then ? q.len : .8); if (q.t > end || this.w.combat.has(q.a)) { this.react.splice(i, 1); continue } if (q.say && q.t > q.ears + .1) { this.say(q.a, q.say); q.say = null } if (!p.g.visible) continue
      const start = smooth(0, .07, q.t) * smooth(.5, .12, q.t), e = q.ears ? smooth(.03, .17, q.t) * smooth(q.ears + .25, q.ears, q.t) : 0, m = q.then ? smooth(q.ears + .1, q.ears + .4, q.t) * smooth(end, end - .35, q.t) : 0, turn = clamp(wrap(atan2(q.x - q.a.x, q.z - q.a.z) - p.g.rotation.y), -.9, .9) * smooth(.12, .4, q.t) * smooth(end, end - .4, q.t)
      nod(B[1], start * .2 + e * .1, 0, 0); nod(B[3], start * .16 + e * .22, turn * .7, 0); const chest = this.chest(p)
      if (e > .01) for (const s of [1, -1] as const) lay(p, s, T.set(s * .118, .03, .035).applyQuaternion(B[4].quaternion).applyQuaternion(B[3].quaternion).add(chest), e)
      if (m > .01) { if (q.then === 'laugh') { const h = sin(q.t * 21) * .05; nod(B[1], m * (.2 + h), 0, 0); nod(B[3], m * (-.24 + h * 2), 0, 0); lay(p, -1, T.set(-.05, -.16, .17), m * .92, .8) } else { nod(B[3], 0, sin(q.t * 9) * .16 * m, 0); lay(p, -1, T.set(-.2 + sin(q.t * 11) * .07, .2, .36), m * .95, .5) } }
    }
  }
  /** Middle of the head's root seen from the chest. */
  private chest(p: Person) { const B = p.bones; return H.copy(B[4].position).applyQuaternion(B[3].quaternion).add(B[3].position) }

  /* ---------------- birds, alarms and things that wobble ---------------- */
  private things(p: V3) {
    const W = this.w, r = this.rng; if (W.night() < .55 && this.birdT <= 0) { this.birdT = 18; this.fx.scatter(p, (x, z) => { const q = { x, z }; return !W.place.collide(q, .3) && abs(q.x - x) + abs(q.z - z) < .01 }); this.ear.wings(W.loud(p.x, p.z, 30)) }
    let n = 0, near: Ride | null = null, nd = .9; const all = [...W.rides.all].filter(o => abs(o.x - p.x) < 12 && abs(o.z - p.z) < 12); for (const q of all) if (!q.car && !q.driver && abs(q.lean) < .6) { const g = gapTo(q, p)[2] + hypot(q.x - p.x, q.z - p.z) * .01; if (g < nd) { nd = g; near = q } }
    for (const q of all) {
      if (q.driver) continue; const [a, b, gap] = gapTo(q, p), k = 1 - gap * .7
      if (q.car && gap < 1) W.rides.rock(q, (b > 0 ? 1 : -1) * .8 * k, (a < 0 ? 1 : -1) * 1.5 * k * (abs(a) > .25 ? 1 : .4), -1.15 * k) // it only rocks on its springs
      else if (!q.car && gap < .9 && abs(q.lean) < .6) W.rides.tumble(q, q.lean > 0 ? 1 : -1, q === near ? 1 : .5) // the nearest goes over, to the side of its stand; the others only rock, until the row reaches them
      if (n < 4 && gap < POP.alarm && (q.car ? gap < 4 || r.chance(.5) : q.id % 3 === 0 && gap < 5) && W.alarm(q)) n++ }
  }
}
