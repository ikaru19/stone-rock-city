import * as THREE from 'three'
import type { Person } from '../people'
import { Rng, clamp, lerp, smooth } from '../util'

/* ------------------------------------------------------------------ *
 *  BARA: the charcoal of a sate cart. Smoke goes up in the rhythm of  *
 *  the fan, the coals breathe, and in the dark they light the man who *
 *  keeps them alive. One draw call for the two nearest grills, none   *
 *  while nobody grills close by.                                      *
 * ------------------------------------------------------------------ */
/** A grill at work: `Life.panggang` finds them by what the shop sells. a = the way the seller looks. */
export type Panggang = { x: number; z: number; a: number; y: number; on: boolean; p: Person | null }
const { sin, cos, hypot, abs, min } = Math, COAL = 14, PUFF = 30, EACH = COAL + PUFF, N = EACH * 2, FAR = 75
/** Where the coals lie, seen from the seller: metres ahead and to the side, height, and how large the grate is. */
const AT = { f: .83, u: -.14, h: 1.17, w: .36, d: .13 }
export class Bara {
  private pos = new Float32Array(N * 3); private look = new Float32Array(N * 4); private vel = new Float32Array(N * 3); private life = new Float32Array(N); private span = new Float32Array(N); private seed = new Float32Array(N); private pts: THREE.Points; private tint = { value: .8 }; private r = new Rng(717); private t = 0; private near: (Panggang | null)[] = [null, null]; private due = [0, 0]; private pick = 0; private warm: Person | null = null
  constructor(scene: THREE.Object3D) {
    const g = new THREE.BufferGeometry(), size = new THREE.Vector2(), px = { value: 400 }; g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 4))
    // look = size, strength, kind (1 = glowing), and the shape of this puff. Smoke covers, coals only add light.
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uPx: px, uTint: this.tint },
      vertexShader: 'attribute vec4 look;uniform float uPx;varying vec4 k;void main(){k=look;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=look.y<=0.?0.:min(420.,look.x*uPx*projectionMatrix[1][1]/max(.4,-p.z));}',
      fragmentShader: 'uniform float uTint;varying vec4 k;void main(){vec2 q=(gl_PointCoord-.5)*2.;float d=length(q);if(k.z>.5){if(d>1.)discard;gl_FragColor=vec4(vec3(2.6,.72,.12)*k.y*(1.-d)*(1.-d),0.);}else{float n=sin(q.x*4.+k.w)*sin(q.y*3.7-k.w*1.7)*.2+sin(q.x*8.-k.w*3.)*sin(q.y*7.+k.w)*.07;float a=k.y*smoothstep(1.,.05,d+n)*smoothstep(1.,.62,d);if(a<.004)discard;gl_FragColor=vec4(vec3(1.,.985,.95)*uTint*(.95-.2*q.y)*a+vec3(1.,.42,.12)*k.z*a,a);}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    this.pts.onBeforeRender = r => { r.getDrawingBufferSize(size); px.value = size.y / 2 }; this.pts.frustumCulled = false; this.pts.renderOrder = 4; this.pts.name = 'bara'; this.pts.userData.dynamic = true; this.pts.visible = false; scene.add(this.pts)
  }
  update(dt: number, eye: { x: number; z: number }, list: readonly Panggang[], night: number, rain: number) {
    const r = this.r; this.t += dt; if ((this.pick -= dt) < 0) { this.pick = .7; const far = (g: Panggang) => hypot(g.x - eye.x, g.z - eye.z), L = list.filter(g => g.on && far(g) < FAR).sort((a, b) => far(a) - far(b)).slice(0, 2); for (const i of [0, 1]) if (this.near[i] && !L.includes(this.near[i]!)) this.near[i] = null; for (const g of L) if (!this.near.includes(g)) { const i = this.near.indexOf(null); if (i >= 0) { this.near[i] = g; this.due[i] = 0 } } }
    const wind = sin(this.t * .13) * .5 + sin(this.t * .37 + 1) * .3; this.tint.value = lerp(.78, .16, night); let any = false
    for (const i of [0, 1]) {
      const g = this.near[i], s = g ? sin(g.a) : 0, c = g ? cos(g.a) : 0, beat = .5 + .5 * sin(this.t * 11 + i), at = i * EACH
      for (let k = 0; k < COAL; k++) { const q = at + k, e = q * 3, l = q * 4; if (!g) { this.look[l + 1] = 0; continue } any = true; const u = AT.u + ((k % 7) / 6 - .5) * 2 * AT.w, v = (k > 6 ? 1 : -1) * AT.d * .5; this.pos[e] = g.x + s * (AT.f + v) + c * u; this.pos[e + 1] = g.y + AT.h; this.pos[e + 2] = g.z + c * (AT.f + v) - s * u; const f = .5 + .3 * sin(this.t * (1.7 + (k * 5 % 7) * .31) + k * 2.1) + .35 * beat; this.look[l] = .16 + .05 * f; this.look[l + 1] = f * lerp(.16, .85, night) * (1 - rain * .3); this.look[l + 2] = 1; this.look[l + 3] = k }
      if (g && (this.due[i] -= dt * (.55 + beat * .9)) < 0) { this.due[i] += .15; for (let k = COAL; k < EACH; k++) { const q = at + k, e = q * 3; if (this.life[q] > 0) continue; const u = AT.u + r.range(-AT.w, AT.w), v = r.range(-AT.d, AT.d); this.pos[e] = g.x + s * (AT.f + v) + c * u; this.pos[e + 1] = g.y + AT.h + .05; this.pos[e + 2] = g.z + c * (AT.f + v) - s * u; const w = r.range(.12, .42); this.vel[e] = s * w + c * (wind + r.range(-.14, .14)); this.vel[e + 1] = r.range(.6, 1); this.vel[e + 2] = c * w - s * (wind + r.range(-.14, .14)); this.life[q] = this.span[q] = r.range(2.6, 4.4); this.seed[q] = r.range(0, 6); break } }
      for (let k = COAL; k < EACH; k++) { const q = at + k, e = q * 3, l = q * 4; if (this.life[q] <= 0) { this.look[l + 1] = 0; continue } any = true; this.life[q] -= dt; const u = 1 - clamp(this.life[q] / this.span[q]); this.vel[e + 1] *= 1 - dt * .22; for (let n = 0; n < 3; n++) this.pos[e + n] += this.vel[e + n] * dt * (n === 1 ? 1 - rain * .3 : 1); this.look[l] = .2 + u * 1.15; this.look[l + 1] = smooth(0, .12, u) * (1 - u) * .34; this.look[l + 2] = night * smooth(.22, 0, u) * .45; this.look[l + 3] = this.seed[q] + u }
    }
    this.pts.visible = any; if (any) { const g = this.pts.geometry; g.attributes.position.needsUpdate = g.attributes.look.needsUpdate = true }
    // the glow on his shirt and face: only the nearest one, only when it is dark
    const n = this.near.find(g => g?.p && hypot(g.x - eye.x, g.z - eye.z) < 18), p = night > .35 ? n?.p ?? null : null; if (this.warm && this.warm !== p) (this.warm as { lit?(k: number): void }).lit?.(0); this.warm = p; if (p) (p as { lit?(k: number): void }).lit?.(night * (.24 + .1 * min(1, abs(sin(this.t * 5.5)))))
  }
}
