import * as THREE from 'three'
import type { Actor, People, Place } from './types'
import type { Combat, FightInput, Ray } from './combat'
import { isChild } from './combat'
import type { Aim } from './gunfire'
import { Rng, clamp, lerp } from '../util'

/* ------------------------------------------------------------------ *
 *  PISTOL: one invented compact without a maker. Rare, loud and empty    *
 *  sooner than you like. Taking it out is usually more than enough.   *
 *  Rounds never touch children or anybody who is down or gave up.     *
 * ------------------------------------------------------------------ */
export const GUN = {
  /** rounds in the grip, and the most spares that fit in a pocket */ mag: 8, pocket: 16, range: 70, /** seconds: raise, between shots, reload */ raise: .24, gap: .3, load: 1.85,
  /** half opening of the cone in radians: standing, extra at walking pace, added by one shot, extra when out of breath, extra before the arms are steady */ steady: .015, walk: .034, shot: .026, puffed: .02, hasty: .045,
  /** the view jumps up and a little aside, and comes back this fast */ up: .034, aside: .012, back: 2.6,
}
/** For the camera while aiming, to be mixed in by `aim`: distance, metres to the right, extra height, change of field of view in degrees. */
export const SHOULDER = { dist: 1.75, side: .52, height: .1, fov: -11 }
const { sin, cos, atan2, hypot, min, max, abs, exp, PI } = Math, wrap = (a: number) => { a = (a + PI) % (PI * 2); return a < 0 ? a + PI : a - PI }
const O = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1)
type Hit = { a: Actor | null; zone: 'chest' | 'leg' | 'arm'; t: number; /** a vehicle, or somebody in it */ car: Aim | null }
/** Vehicles and who sits in them: gunfire.ts. */
export type Cars = { look(eye: THREE.Vector3, dir: THREE.Vector3, far: number): void; trace(o: THREE.Vector3, d: THREE.Vector3, from: number, far: number): Aim | null; struck(a: Aim, dx: number, dz: number, at: { x: number; z: number }): void; threaten(a: Aim): void }

export class Pistol {
  /** 0 at the hip, 1 on target. Mix SHOULDER into the camera with it. */ aim = 0; /** metres to what the barrel points at, for the lens */ point = 40
  /** Add to the view each frame: `up` lifts it, `left` turns it left (rig.pitch -= up, rig.yaw += left). */ readonly turn = { up: 0, left: 0 }
  /** half opening of the cone right now, radians */ spread = GUN.steady
  /** 1 at the shot, gone within a few frames */ flash = 0
  /** what the sights rest on */ on: Actor | null = null
  /** Where the muzzle is, if the weapon model knows better. */ muzzle: ((out: THREE.Vector3) => void) | null = null
  /** Every shot: where it left, where it stopped, which way, and whether that was a person. For things that are not in the collision mesh, bottles for example. Copy what you keep. */
  onBullet: ((from: THREE.Vector3, to: THREE.Vector3, dir: THREE.Vector3, body: boolean) => boolean | void) | null = null
  /** Leave it out and rounds fly through cars. */ cars: Cars | null = null
  stats = { shots: 0, hits: 0 }
  private kick = 0; private back = 0; private wait = 0; private want = 0; private queued = false; private scanT = 0; private kids: Actor[] = []; private near: Actor[] = []; private stare = 0; private fx: Effects | null = null; private cross: Cross | null = null; private hit: Hit = { a: null, zone: 'chest', t: 0, car: null }; /** they rest on somebody in a car */ seat = false; private loading = false
  /** scene: leave it out for tests without a screen. */
  constructor(private c: Combat, private place: Place, private people: People, private ray: Ray, private rng: Rng, scene?: THREE.Object3D) { if (scene) this.fx = new Effects(scene, place, () => this.c.noise('shell', this.c.me, .3)); if (scene && typeof document !== 'undefined') this.cross = new Cross() }

  /** After Combat.update. eye and dir: the camera and the unit vector it looks along; both are only read. */
  update(dt: number, inp: FightInput, eye: THREE.Vector3, dir: THREE.Vector3) {
    dt = min(dt, .06); const c = this.c, me = c.me, r = this.rng, out = me.hand === 'pistol' && (me.act === 'free' || me.act === 'busy'); this.turn.up = this.turn.left = 0; this.wait -= dt; this.flash = max(0, this.flash - dt * 20)
    if (this.loading && (me.move !== 'reload' || me.act !== 'busy')) { this.loading = false; if (out) { const n = min(GUN.mag - c.ammo.in, c.ammo.spare); c.ammo.in += n; c.ammo.spare -= n } }
    this.want = out ? max(this.want - dt, inp.guard ? .05 : 0) : 0; if (out && inp.struck && !this.loading) { this.queued = true; this.want = max(this.want, .7) } if (!out) this.queued = false
    const up = this.want > 0 && !this.loading && me.move !== 'draw'; this.aim = clamp(this.aim + (up ? dt / GUN.raise : -dt / .3)); c.aiming = up
    if (out && inp.reload && !this.loading) this.reload()
    // spread: walking, being out of breath and the last shot open it, standing still closes it again
    this.kick *= exp(-dt * 3.4); const goal = GUN.steady + GUN.walk * clamp(me.v / 1.3) + GUN.puffed * clamp(1 - me.breath * 1.6) + GUN.hasty * (1 - this.aim) + this.kick; this.spread = goal > this.spread ? goal : lerp(this.spread, goal, 1 - exp(-dt * 6))
    if (this.back > 1e-4) { const b = this.back * (1 - exp(-dt * GUN.back)); this.back -= b; this.turn.up -= b }
    if (this.aim > 0 || this.queued) {
      if ((this.scanT -= dt) <= 0) this.look(eye, dir)
      D.copy(dir); this.slide(eye, dt); const h = this.trace(eye, GUN.range, hypot(me.x - eye.x, me.z - eye.z)); this.on = h.a; this.point = h.t; this.seat = !!h.car && h.car.who !== 'body'; if ((h.a || (this.seat && h.t < 18)) && up && this.aim > .7) { this.stare += dt; if (this.stare > .12) { this.stare = -.5; if (h.a) c.threaten(h.a); else this.cars!.threaten(h.car!) } } else this.stare = 0
      if (this.queued && this.aim > .8 && this.wait <= 0) { this.queued = false; if (c.ammo.in > 0) this.fire(eye, r); else { this.wait = .3; c.noise('empty', me, .6); if (c.ammo.spare > 0) this.reload() } }
    } else { this.on = null; this.seat = false }
    this.fx?.update(dt); this.cross?.draw(this.aim, this.spread, !!this.on || this.seat, c.ammo.in)
  }
  private reload() { const c = this.c, me = c.me; if (c.ammo.in >= GUN.mag || c.ammo.spare <= 0 || me.act !== 'free') return; me.act = 'busy'; me.move = 'reload'; me.t = me.mt = 0; me.len = GUN.load; me.k = 1; this.loading = true; this.queued = false; c.noise('reload', me, .6) }
  /** Found ammunition. Returns how many rounds fitted. */
  load(n: number) { const k = min(n, GUN.pocket - this.c.ammo.spare); this.c.ammo.spare += k; return k }

  private look(eye: THREE.Vector3, dir: THREE.Vector3) {
    this.scanT = .15; this.kids.length = this.near.length = 0; const a = atan2(dir.x, dir.z); for (const q of this.people.near(eye.x, eye.z, GUN.range * .75, true)) { const dx = q.x - eye.x, dz = q.z - eye.z, d = hypot(dx, dz); if (d > 2 && abs(wrap(atan2(dx, dz) - a)) > .7) continue; if (isChild(q.p.look)) this.kids.push(q); else this.near.push(q) } this.cars?.look(eye, dir, GUN.range)
  }
  /** The sights will not stay on a child: they slip off to the nearer side, or behind one who is running, and the view goes along a little. */
  private slide(eye: THREE.Vector3, dt: number, close = false) {
    const a = atan2(D.x, D.z); let s = 0; for (const q of this.kids) { const dx = q.x - eye.x, dz = q.z - eye.z, d = hypot(dx, dz); if (d < .6 && !close) continue; const e = wrap(a - atan2(dx, dz)), half = Math.asin(min(.9, .42 / d)) + .012; if (abs(e) < half) { const run = q.v > .8 ? -Math.sign(sin(q.p.heading - atan2(dx, dz))) : 0, o = run ? run * half - e : (e < 0 ? -1 : 1) * (half - abs(e)); if (abs(o) > abs(s)) s = o } }
    if (!s) return; D.applyAxisAngle(A.set(0, 1, 0), s); this.turn.left += s * min(1, dt * 9)
  }
  /** Along D from `o`: walls first, then whoever stands in front of the wall. Children and people who gave up are not there. */
  private trace(o: THREE.Vector3, far: number, from = 0): Hit {
    const h = this.hit, flat = hypot(D.x, D.z) || 1e-6, me = this.c.me; h.a = null; h.t = this.ray(o, D, far); if (D.y < -.001) { let g = h.t; for (let i = 0; i < 3; i++) g = min(h.t, max(0, (o.y - this.place.h(o.x + D.x * g, o.z + D.z * g)) / -D.y)); h.t = g } // the ground
    for (const q of this.near) {
      const dx = q.x - o.x, dz = q.z - o.z, k = (dx * D.x + dz * D.z) / (flat * flat); if (k < .2 || k > h.t) continue; if (this.c.has(q)?.safe || isChild(q.p.look) || (abs(q.x - me.x) < .05 && abs(q.z - me.z) < .05)) continue; const off = abs(dx * D.z - dz * D.x) / flat, size = q.p.look.height, y = (o.y + D.y * k - this.place.h(q.x, q.z)) / size
      if (q.p.sit) { const Y = o.y + D.y * k - q.p.g.position.y - .93 * size /* from the hips up */; if (off > .33 * size || Y < -.25 || Y > .9 * size) continue; h.a = q; h.t = k; h.zone = Y < .04 ? 'leg' : off > .22 * size ? 'arm' : 'chest'; continue }
      if (off > .3 * size || y < 0 || y > 1.74 || (y < .86 && off > .2)) continue; h.a = q; h.t = k; h.zone = y < .86 ? 'leg' : off > .19 * size ? 'arm' : 'chest'
    }
    if ((h.car = this.cars?.trace(o, D, from, h.t) ?? null)) { h.a = null; h.t = h.car.t } return h
  }
  private fire(eye: THREE.Vector3, r: Rng) {
    const c = this.c, me = c.me; c.ammo.in--; this.wait = GUN.gap; this.stats.shots++; me.act = 'busy'; me.move = 'fire'; me.t = me.mt = 0; me.len = .28; me.k = 1; this.flash = 1
    // from the eye to find the point under the crosshair, then from the muzzle to that point, so a corner between them counts
    const h0 = this.trace(eye, GUN.range, hypot(me.x - eye.x, me.z - eye.z)); P.copy(eye).addScaledVector(D, h0.t); this.tip(M); D.subVectors(P, M); const L = D.length(); let hit = h0.a !== null || h0.car !== null, far = L; if (L > .3) D.divideScalar(L); else D.set(sin(me.heading), 0, cos(me.heading))
    // the unsteady hand comes last: bent before, a near miss would run on to whatever stands far behind
    if (!hit || L > .6) { const s = this.spread * Math.sqrt(r.next()), w = r.range(0, PI * 2), e = atan2(D.x, D.z); D.x += cos(e) * cos(w) * s; D.z += -sin(e) * cos(w) * s; D.y += sin(w) * s; D.normalize(); this.slide(M, 0, true) /* a stray round does not go through a child either */; const h = this.trace(M, GUN.range); hit = h.a !== null || h.car !== null; far = h.t }
    P.copy(M).addScaledVector(D, far); const a = this.hit.a, car = this.hit.car, zone = this.hit.zone, dx = D.x, dy = D.y, dz = D.z; const mine = this.onBullet?.(M, P, D, hit) || hit; if (this.fx) { this.fx.shot(M, P, me.heading, r); if (!mine && far < GUN.range - .5) { this.normal(M, far); this.fx.mark(P, N, r) } } if (!mine && far < GUN.range - .5) c.noise('chip', { x: P.x, z: P.z }, .5)
    c.noise('shot', me, 1); c.onJolt?.(.5); this.kick = min(.075, this.kick + GUN.shot); const u = GUN.up * r.range(.85, 1.15) * lerp(1.15, .85, me.might); this.turn.up += u; this.back += u * .72; this.turn.left += r.range(-1, 1) * GUN.aside
    if (hit && (a || car)) { const f = hypot(dx, dz) || 1; if (a) { this.stats.hits++; c.shot(a, zone, dx / f, dz / f) } else { if (car!.who !== 'body') this.stats.hits++; this.cars!.struck(car!, dx / f, dz / f, { x: M.x + dx * far, z: M.z + dz * far }) } } c.panic(me.x, me.z); D.set(dx, dy, dz)
  }
  private tip(o: THREE.Vector3) { if (this.muzzle) { this.muzzle(o); return } const m = this.c.me, s = sin(m.heading), k = cos(m.heading); o.set(m.x + s * .62 - k * .16, this.place.h(m.x, m.z) + 1.4 * m.size, m.z + k * .62 + s * .16) }
  /** Two more feelers tell which way the wall faces. */
  private normal(o: THREE.Vector3, t: number) {
    if (P.y < this.place.h(P.x, P.z) + .05) { N.set(0, 1, 0); return } A.set(-D.z, 0, D.x).normalize(); B.crossVectors(A, D); const x = D.x, y = D.y, z = D.z, e = .012; O.copy(D); D.addScaledVector(A, e).normalize(); const a = this.ray(o, D, t + 2); M.copy(o).addScaledVector(D, a); D.set(x, y, z).addScaledVector(B, e).normalize(); const b = this.ray(o, D, t + 2); N.copy(o).addScaledVector(D, b); D.copy(O)
    A.subVectors(M, P); B.subVectors(N, P); N.crossVectors(A, B); if (N.lengthSq() < 1e-10 || A.length() > .6 || B.length() > .6) N.copy(D).negate(); N.normalize(); if (N.dot(D) > 0) N.negate()
  }
}

/* ---- what you see: flat, cream and quick, like the rest of the town ---- */
const CREAM = '#ffe9a0', DUST = '#d9cdb8', BRASS = '#c9a04a', HIDE = new THREE.Matrix4().makeScale(0, 0, 0)
class Effects {
  private flash: THREE.Mesh; private line: THREE.Mesh; private puffs: THREE.InstancedMesh; private marks: THREE.InstancedMesh; private cases: THREE.InstancedMesh; private ft = 0; private lt = 0; private mi = 0; private ci = 0; private pi = 0; private busy = 0; private line0 = 1
  private p = Array.from({ length: 14 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 9, s: .1 })); private s = Array.from({ length: 10 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 99, a: 0, down: false }))
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private one = new THREE.Vector3(); private at = new THREE.Vector3()
  constructor(scene: THREE.Object3D, private place: Place, private clink: () => void) {
    const star = new THREE.Shape(); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, r = i % 2 ? .028 : i % 4 ? .06 : .095; i ? star.lineTo(cos(a) * r, sin(a) * r) : star.moveTo(cos(a) * r, sin(a) * r) } star.closePath()
    const flat = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, side: THREE.DoubleSide, depthWrite: o === 1, fog: false }), inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; for (let k = 0; k < n; k++) i.setMatrixAt(k, HIDE); return i }
    this.flash = new THREE.Mesh(new THREE.ShapeGeometry(star), flat(CREAM)); this.line = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, 1), flat(CREAM, .75)); this.flash.visible = this.line.visible = false
    this.puffs = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: DUST, transparent: true, opacity: .5, depthWrite: false }), 14); this.marks = inst(new THREE.CircleGeometry(.032, 9), new THREE.MeshLambertMaterial({ color: '#857b69', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 32); this.cases = inst(new THREE.CylinderGeometry(.006, .006, .022, 6), new THREE.MeshLambertMaterial({ color: BRASS }), 10)
    const g = new THREE.Group(); g.userData.dynamic = true; g.name = 'pistol'; g.add(this.flash, this.line, this.puffs, this.marks, this.cases); scene.add(g)
  }
  private puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number) { const p = this.p[this.pi = (this.pi + 1) % this.p.length]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.t = 0; this.busy = 1.2 }
  shot(m: THREE.Vector3, to: THREE.Vector3, heading: number, r: Rng) {
    this.flash.position.copy(m); this.flash.rotation.set(0, heading, r.range(0, 1)); this.flash.scale.setScalar(r.range(.8, 1.25)); this.ft = .045; this.flash.visible = true; const d = m.distanceTo(to), a = min(1.2, d * .2)
    this.line.position.copy(m).lerp(to, .5 + a / d / 2); this.line.lookAt(to); this.line0 = max(.01, d - a); this.line.scale.set(1, 1, this.line0); this.lt = .07; this.line.visible = true
    const s = sin(heading), k = cos(heading); this.puff(m.x + s * .06, m.y + .02, m.z + k * .06, s * .5, .35, k * .5, .022); const c = this.s[this.ci = (this.ci + 1) % this.s.length]; c.x = m.x - s * .16; c.y = m.y + .03; c.z = m.z - k * .16; const o = r.range(1.1, 1.8); c.vx = -k * o - s * .3; c.vz = s * o - k * .3; c.vy = r.range(1.4, 2.1); c.t = 0; c.a = r.range(0, 6); c.down = false; this.busy = 1.2
  }
  mark(p: THREE.Vector3, n: THREE.Vector3, r: Rng) {
    this.m.compose(this.at.copy(p).addScaledVector(n, .006), this.q.setFromUnitVectors(Z, n), this.one.setScalar(r.range(.7, 1.15))); this.marks.setMatrixAt(this.mi = (this.mi + 1) % 32, this.m); this.marks.instanceMatrix.needsUpdate = true
    for (let i = 0; i < 3; i++) this.puff(p.x + n.x * .04, p.y + n.y * .04, p.z + n.z * .04, n.x * r.range(.3, 1) + r.range(-.3, .3), n.y * .5 + r.range(.1, .6), n.z * r.range(.3, 1) + r.range(-.3, .3), r.range(.016, .034))
  }
  update(dt: number) {
    if (this.ft > 0 && (this.ft -= dt) <= 0) this.flash.visible = false; if (this.lt > 0) { this.lt -= dt; const w = max(0, this.lt / .07); this.line.scale.set(w, w, this.line0); if (this.lt <= 0) this.line.visible = false } if (this.busy <= 0) return; this.busy -= dt
    this.p.forEach((p, i) => { if (p.t > 1) return; p.t += dt * 1.6; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 3; p.vz *= 1 - dt * 3; const s = p.t > 1 ? 0 : p.s * (1 + p.t * 1.8) * (1 - p.t * p.t); this.m.makeScale(s, s, s).setPosition(p.x, p.y, p.z); this.puffs.setMatrixAt(i, this.m) }); this.puffs.instanceMatrix.needsUpdate = true
    this.s.forEach((c, i) => { if (c.t > 1.1) return; c.t += dt; const h = this.place.h(c.x, c.z) + .008; if (c.y > h || c.vy > 0) { c.vy -= 9.8 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.a += dt * 22; if (c.y < h) { c.y = h; c.vy = abs(c.vy) > .6 ? -c.vy * .32 : 0; c.vx *= .5; c.vz *= .5; if (!c.down) { c.down = true; this.clink() } } } this.m.compose(this.at.set(c.x, c.y, c.z), this.q.setFromEuler(this.e.set(PI / 2, c.a, 0)), this.one.set(1, 1, 1)); this.cases.setMatrixAt(i, this.m) }); this.cases.instanceMatrix.needsUpdate = true
  }
}
/** Drawn crosshair: a dot, two feet and a short roof, like the outline of a house. It opens with the spread. */
class Cross {
  private el: SVGSVGElement; private g: SVGGElement[]; private dot: SVGCircleElement; private was = ''
  constructor() {
    const d = document.createElement('div'); d.innerHTML = '<svg id="gx" viewBox="-60 -60 120 120" aria-hidden="true" style="position:fixed;left:50%;top:50%;width:120px;height:120px;margin:-60px 0 0 -60px;z-index:3;pointer-events:none;opacity:0"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g data-m><path d="M-6 0L0 -5L6 0"/></g><g data-m><path d="M0 0v7"/></g><g data-m><path d="M0 0v7"/></g></g><circle r="1.7" stroke-width="1.6"/></svg>'
    this.el = d.firstElementChild as SVGSVGElement; this.g = [...this.el.querySelectorAll<SVGGElement>('[data-m]')]; this.dot = this.el.querySelector('circle')!; for (const g of this.g) { const p = g.firstElementChild!, q = p.cloneNode() as SVGElement; q.setAttribute('stroke', '#1d3a33'); q.setAttribute('stroke-width', '4.6'); p.setAttribute('stroke', '#fff6df'); p.setAttribute('stroke-width', '2.2'); g.prepend(q) } this.dot.setAttribute('stroke', '#1d3a33')
    const css = document.createElement('style'); css.textContent = '.clean #gx{display:none}'; document.head.append(css); document.body.append(this.el)
  }
  draw(aim: number, spread: number, on: boolean, left: number) {
    const o = clamp((aim - .3) / .6), r = 6 + spread * 520, c = !left ? '#b9ab86' : on ? '#ffb35c' : '#fff6df', key = `${o.toFixed(2)}|${r.toFixed(1)}|${c}`; if (key === this.was) return; this.was = key; this.el.style.opacity = String(o); this.dot.setAttribute('fill', c)
    this.g[0].setAttribute('transform', `translate(0 ${-r})`); this.g[1].setAttribute('transform', `translate(${-r} ${-2})`); this.g[2].setAttribute('transform', `translate(${r} ${-2})`)
  }
}
