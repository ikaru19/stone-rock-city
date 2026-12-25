import * as THREE from 'three'
import { Rng, clamp, lerp } from '../util'
import { motor } from './daftar'
/* ------------------------------------------------------------------ *
 *  OIL IN THE PETROL: the thin blue smoke of an old two-stroke, a     *
 *  puff now and then at rest and more when it pulls away. One draw    *
 *  call, and none at all when no such engine runs nearby.             *
 * ------------------------------------------------------------------ */
const M = 90, SEE = 45
/** An engine that smokes: where it stands, which way it looks, how fast it goes. */
type Mesin = { jenis: string; g: THREE.Object3D; v: number; /** its speed the last time, and the smoke still to come */ was: number; due: number }
export class Asap {
  /** for checks */ puffs = 0
  private pos = new Float32Array(M * 3); private look = new Float32Array(M * 3); private vel = new Float32Array(M * 3); private life = new Float32Array(M); private span = new Float32Array(M); private next = 0; private busy = false; private rng = new Rng(77); private L: Mesin[] = []; private t = 0; private pts: THREE.Points; private dark = { value: 1 }; private at = new THREE.Vector3()
  constructor(scene: THREE.Object3D) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 3))
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { terang: this.dark }, vertexShader: 'attribute vec3 look;varying float k;void main(){k=look.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(190.,look.x*700./max(.5,-p.z));}',
      fragmentShader: 'uniform float terang;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||k<=0.)discard;float q=1.-d*d;gl_FragColor=vec4(vec3(.42,.48,.57)*terang,k*q*q);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.pts.frustumCulled = false; this.pts.visible = false; this.pts.name = 'asap-motor'; scene.add(this.pts)
  }
  /** `all`: every motorbike whose engine runs, asked for twice a second. */
  update(dt: number, x: number, z: number, night: number, all: (add: (jenis: string, g: THREE.Object3D, v: number) => void) => void) {
    if (dt <= 0) return; const r = this.rng; this.dark.value = lerp(1, .09, night)
    if ((this.t -= dt) < 0) { this.t = .5; const old = this.L; this.L = []; all((jenis, g, v) => { if (!motor(jenis).asap || !g.visible || Math.hypot(g.position.x - x, g.position.z - z) > SEE) return; const o = old.find(q => q.g === g); this.L.push(o ?? { jenis, g, v, was: v, due: r.next() }); if (o) { o.was = o.v; o.v = v } }) }
    for (const o of this.L) { const D = motor(o.jenis), k = D.asap!, [a, b, c] = D.knalpot ?? [-.16, .2, -.6], gas = clamp((o.v - o.was) * .9 + (o.v < .3 ? .12 : .3)); if ((o.due -= dt * k * (3 + 15 * gas)) > 0) continue; o.due += 1
      const s = Math.sin(o.g.rotation.y), q = Math.cos(o.g.rotation.y), i = this.next, p = o.g.localToWorld(this.at.set(a, b, c)); this.next = (i + 1) % M; this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([s * (o.v * .35 - .7) + r.range(-.15, .15), r.range(.1, .3), q * (o.v * .35 - .7) + r.range(-.15, .15)], i * 3); this.life[i] = this.span[i] = r.range(.9, 1.7) * (.7 + k * .5); this.busy = true; this.puffs++ }
    if (!this.busy) { this.pts.visible = false; return } this.busy = false
    for (let i = 0; i < M; i++) { const e = i * 3; if (this.life[i] <= 0) { this.look[e + 1] = 0; continue } this.busy = true; this.life[i] -= dt; const u = clamp(this.life[i] / this.span[i]); for (let j = 0; j < 3; j++) this.pos[e + j] += this.vel[e + j] * dt; this.vel[e] *= 1 - dt * 1.4; this.vel[e + 2] *= 1 - dt * 1.4; this.look[e] = .16 + (1 - u) * .95; this.look[e + 1] = u * .26 * Math.min(1, (1 - u) * 9 + .3) }
    this.pts.visible = this.busy; const g = this.pts.geometry; g.attributes.position.needsUpdate = g.attributes.look.needsUpdate = true
  }
}
