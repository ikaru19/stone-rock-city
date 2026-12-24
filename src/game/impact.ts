import * as THREE from 'three'
import { Rng, clamp, smooth } from '../util'

/* ------------------------------------------------------------------ *
 *  IMPACT: what flies off a body at the moment of a blow. Dust out of  *
 *  the clothes, a few drops of sweat off a face, and for the heavy     *
 *  ones a short pale flash. No blood. One draw call, and none at all   *
 *  while nothing is in the air.                                        *
 * ------------------------------------------------------------------ */
const N = 72, DUST = 0, DROP = 1, FLASH = 2
export class Impact {
  private pos = new Float32Array(N * 3); private look = new Float32Array(N * 3); private vel = new Float32Array(N * 3); private life = new Float32Array(N); private span = new Float32Array(N); private kind = new Uint8Array(N); private size = new Float32Array(N); private next = 0; private r = new Rng(909); private pts: THREE.Points
  constructor(scene: THREE.Object3D) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 3)); this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 look;varying vec3 k;void main(){k=look;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(130.,look.x*projectionMatrix[1][1]*430./max(.4,-p.z));}',
      fragmentShader: 'varying vec3 k;void main(){vec2 q=(gl_PointCoord-.5)*2.;float d=length(q);if(d>1.||k.y<=0.)discard;if(k.z>1.5){float a=atan(q.y,q.x),s=.62+.38*cos(a*5.+1.3);gl_FragColor=vec4(vec3(1.05,.98,.85),k.y*smoothstep(s,s*.25,d));}else if(k.z>.5)gl_FragColor=vec4(vec3(.82,.88,.92),k.y*(1.-d*d));else gl_FragColor=vec4(vec3(.62,.57,.5),k.y*pow(1.-d,1.5)*.5);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    this.pts.frustumCulled = false; this.pts.visible = false; this.pts.name = 'impact'; this.pts.userData.dynamic = true; scene.add(this.pts)
  }
  private add(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number) { const i = this.next; this.next = (i + 1) % N; this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.life[i] = this.span[i] = life; this.kind[i] = kind; this.size[i] = size; this.pts.visible = true }
  /** p: the skin where it lands, (ux, uz): which way the force goes, k: 0..1, face: sweat instead of dust. */
  burst(p: THREE.Vector3, ux: number, uz: number, k: number, face: boolean) {
    const r = this.r, R = (a: number, b: number) => r.range(a, b); if (k > .62) this.add(FLASH, p.x, p.y, p.z, 0, 0, 0, .07, .16 + k * .14)
    for (let i = 0, n = Math.round((face ? 1 : 3) + k * 3); i < n; i++) this.add(DUST, p.x + R(-.07, .07), p.y + R(-.07, .07), p.z + R(-.07, .07), ux * R(.2, 1.6) * k + R(-.9, .9), R(-.3, .9), uz * R(.2, 1.6) * k + R(-.9, .9), R(.2, .36), R(.07, .12) + k * .05)
    if (face) for (let i = 0, n = Math.round(1 + k * 7); i < n; i++) this.add(DROP, p.x, p.y + R(0, .07), p.z, ux * R(.8, 3.4) * k + R(-.7, .7), R(.3, 1.9), uz * R(.8, 3.4) * k + R(-.7, .7), R(.22, .42), R(.012, .022))
  }
  update(dt: number) {
    if (!this.pts.visible) return; let on = false; for (let i = 0; i < N; i++) { const q = i * 3; if (this.life[i] <= 0) { this.look[q + 1] = 0; continue } on = true; const u = clamp(this.life[i] / this.span[i]), n = this.kind[i]; this.life[i] -= dt; if (n === 1) this.vel[q + 1] -= 9 * dt; else for (let e = 0; e < 3; e++) this.vel[q + e] *= 1 - Math.min(1, dt * 7); for (let e = 0; e < 3; e++) this.pos[q + e] += this.vel[q + e] * dt
      this.look[q] = this.size[i] * (n === 0 ? 1 + (1 - u) * 1.3 : n === 2 ? .7 + (1 - u) * .8 : 1); this.look[q + 1] = n === 2 ? u * .75 : u * smooth(1, .9, u) + (n ? .2 : 0); this.look[q + 2] = n }
    this.pts.visible = on; const g = this.pts.geometry; g.attributes.position.needsUpdate = g.attributes.look.needsUpdate = true
  }
}
