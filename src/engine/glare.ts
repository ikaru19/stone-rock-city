import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

/* ------------------------------------------------------------------ *
 *  GLARE: what the sun does to the glass of a camera. How much of     *
 *  the sun can be seen is measured in the picture itself: a few dots  *
 *  on its face, averaged into one single dot. A wire takes a little   *
 *  of it, a leaf some, a roof or a cloud all, and driving under trees *
 *  makes it flicker. Nothing is read back from the graphics card.     *
 * ------------------------------------------------------------------ */
/** For the last step of picture.ts: vec3 glare(vec2 u) is the light to add, `dazzle` how far the rest of the picture steps back. */
export const FLARE = `uniform sampler2D tSun;uniform vec4 uSunAt;uniform vec3 uSunC;
float hex(vec2 q){q=abs(q);return max(q.x*.866+q.y*.5,q.y);}
vec3 ghost(vec2 p,vec2 s,float k,float R,vec3 c,float six){vec2 q=p+s*k;float r=mix(length(q),hex(q),six)/R;return c*.6*(1.-smoothstep(.74,1.,r))*(.45+.55*smoothstep(.2,.9,r));}
vec3 glare(vec2 u,out float dazzle){float v=texture2D(tSun,vec2(.5)).r*uSunAt.z;dazzle=0.;if(v<.004)return vec3(0.);
vec2 a=vec2(uSunAt.w,1.),p=(u-.5)*a,s=uSunAt.xy*a,d=p-s;float r=length(d),t=atan(d.y,d.x),mid=1.-smoothstep(.1,.75,length(s));dazzle=v*(.45+.55*mid);
float g=2.4*exp(-r*r*1500.)+.95*exp(-r*17.)+.40*exp(-r*7.)+.17*exp(-r*2.6);
g+=.42*pow(abs(cos(t*3.+.35)),70.)*exp(-r*5.5)+.18*pow(abs(cos(t*4.-.5)),40.)*exp(-r*8.);
g+=.10*(.5+.5*sin(t*37.+3.*sin(t*9.)))*exp(-r*7.);
vec3 c=uSunC*g+uSunC*vec3(1.,.86,.72)*.13*exp(-abs(d.y)*85.)*exp(-abs(d.x)*1.9);
vec3 h=clamp(1.-abs((r-vec3(.375,.36,.345))*22.),0.,1.);c+=h*h*.030*(.6+.4*sin(t*13.));
c+=ghost(p,s,.34,.045,vec3(.13,.09,.03),1.)+ghost(p,s,.62,.085,vec3(.035,.07,.045),1.)+ghost(p,s,.78,.028,vec3(.16,.07,.04),0.)+ghost(p,s,1.16,.15,vec3(.030,.040,.070),1.)+ghost(p,s,1.34,.055,vec3(.09,.05,.08),0.)+ghost(p,s,-.42,.03,vec3(.06,.09,.05),0.);
return c*v;}`

export class Glare {
  /** 0 off .. 1 full. */ power = 0
  /** the same objects stand in the last step of picture.ts. uSunAt: place on the screen from the middle, strength, width / height */
  readonly uniforms = { tSun: { value: null as THREE.Texture | null }, uSunAt: { value: new THREE.Vector4() }, uSunC: { value: new THREE.Color() } }
  private dot = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); private late = 1; private dir = new THREE.Vector3(0, 1, 0); private p = new THREE.Vector4(); private there = false
  private look = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.NormalBlending, uniforms: { tC: { value: null }, uAt: { value: new THREE.Vector4() }, uK: { value: 1 } }, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float;uniform sampler2D tC;uniform vec4 uAt;uniform float uK;out vec4 o;
void main(){float s=0.;for(int i=0;i<24;i++){float r=sqrt((float(i)+.5)/24.),e=float(i)*2.39996323;vec2 q=uAt.xy+vec2(cos(e),sin(e))*r*uAt.zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)s+=clamp((dot(texture(tC,q).rgb,vec3(.3,.6,.1))-2.6)/2.2,0.,1.);}o=vec4(vec3(s/24.),uK);}` })
  private quad = new FullScreenQuad(this.look)
  constructor() { this.uniforms.tSun.value = this.dot.texture }
  /** Every step of the game: where the sun stands and what colour its light has. */
  update(dt: number, dir: THREE.Vector3, colour: THREE.Color, much = 1) { this.late += dt; this.dir.copy(dir); this.uniforms.uSunC.value.copy(colour).multiplyScalar(much) }
  get on() { return this.power > 0 }
  /** Looks for the sun in the finished picture. False: it is not in front of the camera. */
  make(r: THREE.WebGLRenderer, picture: THREE.Texture, cam: THREE.PerspectiveCamera): boolean {
    const p = this.p.set(this.dir.x, this.dir.y, this.dir.z, 0).applyMatrix4(cam.matrixWorldInverse), f = cam.projectionMatrix.elements, w = -p.z; if (w < .05) return (this.there = false)
    const x = (p.x * f[0] - p.z * -f[8]) / w, y = (p.y * f[5] - p.z * -f[9]) / w, out = Math.max(Math.abs(x), Math.abs(y)), U = this.uniforms.uSunAt.value; if (out > 1.03) return (this.there = false)
    U.set(x / 2, y / 2, this.power * Math.min(1, Math.max(0, (1.03 - out) / .13)), cam.aspect)
    const m = this.look.uniforms, auto = r.autoClear; m.tC.value = picture; (m.uAt.value as THREE.Vector4).set(x / 2 + .5, y / 2 + .5, .015 * f[0] / 2, .015 * f[5] / 2); m.uK.value = this.there ? 1 - Math.exp(-Math.min(1, this.late) * 10) : 1; this.late = 0; this.there = true
    r.autoClear = false; r.setRenderTarget(this.dot); this.quad.render(r); r.autoClear = auto; return true
  }
}
