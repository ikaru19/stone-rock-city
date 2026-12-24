import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

/* ------------------------------------------------------------------ *
 *  LENS: what is not in focus melts away, as through a real lens.     *
 *  Between `near` and `far` everything stays sharp. Behind it the     *
 *  blur grows the way optics does it: strength * (1 - far / metres).  *
 *  Works at half the size: gather once, smooth once. picture.ts lays  *
 *  the result under the sharp picture in its last step.               *
 * ------------------------------------------------------------------ */
const VERT = 'in vec3 position;in vec2 uv;out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', HEAD = 'precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;'
/** Shared with the last step of picture.ts. Z: metres from what the depth buffer says. K: radius of the blur in dots of the half picture, behind the focus positive, in front of it negative. */
export const OPTICS = `uniform vec2 uClip,uBand;uniform float uBlur,uSky;
float Z(float d){return uClip.x*uClip.y/(uClip.y-(uClip.y-uClip.x)*d);}
float K(float d){float z=Z(d);return uBlur*max(0.,1.-uBand.y/z)*(z>uClip.y*.8?uSky:1.)-uBlur*min(1.3,max(0.,uBand.x/z-1.));}`
/** Radius in dots of the half picture that is never passed: wider needs more samples than it is worth. */
const WIDEST = 16

/** Everything the lens has to know. Distances in metres from the camera. */
export type Focus = { near: number; far: number; /** radius of a far away light, in thousandths of the height of the picture */ blur: number }

export class Lens {
  /** Focus wished for right now. Goes there by itself with update(). */ now: Focus = { near: .1, far: 400, blur: 0 }
  /** 0 off .. 1 full, the choice of the player and of the picture quality. */ power = 0
  private a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); private b = this.a.clone(); private h = 4
  /** the same objects also stand in the last step of picture.ts */
  readonly uniforms = { uClip: { value: new THREE.Vector2(.1, 1000) }, uBand: { value: new THREE.Vector2(.1, 400) }, uBlur: { value: 0 }, uSky: { value: 1 } }
  private take = this.pass({ tC: { value: null }, tD: { value: null }, ...this.uniforms }, `uniform sampler2D tC,tD;${OPTICS}
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2,m=textureSize(tC,0)-1;float q[4],k=1e9,w=0.;vec3 s=vec3(0.);
for(int i=0;i<4;i++){q[i]=K(texelFetch(tD,min(p+ivec2(i&1,i>>1),m),0).r);k=min(k,q[i]);}
for(int i=0;i<4;i++){float e=exp(-abs(q[i]-k));s+=e*min(texelFetch(tC,min(p+ivec2(i&1,i>>1),m),0).rgb,vec3(5.));w+=e;}
s/=w;s*=1.+1.6*smoothstep(1.3,4.,max(s.r,max(s.g,s.b)))*clamp(k/8.,0.,1.);o=vec4(s,k);}`)
  // the wider the blur the more samples, otherwise a small lamp falls apart into their dots. first loop: what lies behind, never wider than the blur of this dot, so that a sharp person has no glowing edge. second loop: what stands close to the camera and spreads over everything
  private melt = this.pass({ t: { value: null }, uBlur: this.uniforms.uBlur, uFront: { value: 0 } }, `uniform sampler2D t;uniform float uBlur,uFront;
void main(){vec2 px=1./vec2(textureSize(t,0));vec4 c=texelFetch(t,ivec2(gl_FragCoord.xy),0);bool hard=c.a<.5;float R=hard?3.:c.a+.5,f=0.,g=0.;vec3 F=vec3(0.),G=vec3(0.);
if(!hard){F=c.rgb;f=1.;}
int n=hard?7:R<2.6?9:R<5.?16:int(clamp(R*R*.6,30.,92.)),m=uFront<4.?8:16;
for(int i=0;i<n;i++){float r=sqrt((float(i)+.5)/float(n))*R,e=float(i)*2.39996323;vec4 q=texture(t,u+vec2(cos(e),sin(e))*r*px);float w=hard?step(.5,q.a):clamp(q.a-r+1.,0.,1.);F+=q.rgb*w;f+=w;}
if(uFront>.5)for(int i=0;i<m;i++){float r=sqrt((float(i)+.5)/float(m))*uFront,e=float(i)*2.39996323+.7;vec4 q=texture(t,u+vec2(cos(e),sin(e))*r*px);float s=-q.a,w=clamp(s-r+1.,0.,1.)*min(uFront*uFront/max(s*s,1.),9.);G+=q.rgb*w;g+=w;}
vec3 back=f>.001?F/f:c.rgb,front=g>.001?G/g:back;float a=clamp(g/float(m),0.,1.),k=(1.-a)*smoothstep(.2,1.,c.a);o=vec4(a+k>.001?(front*a+back*k)/(a+k):back,a);}`)
  private soft = this.pass({ t: { value: null } }, 'uniform sampler2D t;void main(){vec2 p=.5/vec2(textureSize(t,0));o=(texture(t,u+p)+texture(t,u-p)+texture(t,u+vec2(p.x,-p.y))+texture(t,u+vec2(-p.x,p.y)))*.25;}')
  private quad = new FullScreenQuad(this.take)
  private pass(uniforms: Record<string, THREE.IUniform>, body: string) { return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms, vertexShader: VERT, fragmentShader: HEAD + body }) }

  get on() { return this.power > 0 && this.now.blur * this.power > .15 }
  get result() { return this.a.texture }
  setSize(w: number, h: number) { this.h = Math.max(1, Math.ceil(h / 2)); const x = Math.max(1, Math.ceil(w / 2)); this.a.setSize(x, this.h); this.b.setSize(x, this.h) }
  /** Pulls the focus towards `goal`. Distances move as 1/metres, like the ring on a lens: quick near by, slow far away. `pace` per second, Infinity jumps. */
  pull(goal: Focus, dt: number, pace = 3) { const n = this.now, k = pace === Infinity ? 1 : 1 - Math.exp(-dt * pace), m = (a: number, b: number) => 1 / (1 / a + (1 / b - 1 / a) * k); n.near = m(Math.max(.05, n.near), Math.max(.05, goal.near)); n.far = m(n.far, goal.far); n.blur += (goal.blur - n.blur) * k }
  /** Melts the picture; the result has the same framing at half the size, alpha: how much of the front covers it. */
  make(r: THREE.WebGLRenderer, colour: THREE.Texture, depth: THREE.Texture, cam: THREE.PerspectiveCamera) {
    const U = this.uniforms, q = this.quad, blur = Math.min(WIDEST, this.now.blur * this.power * .001 * this.h), put = (m: THREE.RawShaderMaterial, to: THREE.WebGLRenderTarget) => { q.material = m; r.setRenderTarget(to); q.render(r) }
    U.uClip.value.set(cam.near, cam.far); U.uBand.value.set(this.now.near, this.now.far); U.uBlur.value = blur; U.uSky.value = Math.min(1, .2 + this.now.blur * this.power * .05)
    this.take.uniforms.tC.value = colour; this.take.uniforms.tD.value = depth; put(this.take, this.a); this.melt.uniforms.t.value = this.a.texture; this.melt.uniforms.uFront.value = Math.min(WIDEST, blur * 1.3); put(this.melt, this.b); this.soft.uniforms.t.value = this.b.texture; put(this.soft, this.a)
  }
}
