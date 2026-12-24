import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { Lens, OPTICS } from './lens'
import { FLARE, Glare } from './glare'

const VERT = 'attribute vec3 position;attribute vec2 uv;varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'
const X = new THREE.Vector2(1, 0), Y = new THREE.Vector2(0, 1)
/** Light above this is cut before the glow is made, so one very bright spot cannot wash over the picture. */
const TOP = '5.'

/** The usual glow, but it leaves its result in a texture of its own instead of drawing over the big smooth-edged picture. */
class Glow extends UnrealBloomPass {
  constructor() {
    super(new THREE.Vector2(4, 4), .2, .5, 1.05)
    // four neighbours, each cut first and mixed afterwards: a tiny lamp must not glow more because it was read between two pixels
    this.materialHighPassFilter.fragmentShader = this.materialHighPassFilter.fragmentShader.replace('void main() {', `vec3 cut(vec2 p,vec2 s){return clamp(texture2D(tDiffuse,(p+.5)/s).rgb,0.,${TOP});} void main() {`).replace(/vec4 texel = .*;.*\n/, 'vec2 sz=vec2(textureSize(tDiffuse,0)),q=vUv*sz-.5,i=floor(q),f=q-i; vec4 texel=vec4(mix(mix(cut(i,sz),cut(i+vec2(1.,0.),sz),f.x),mix(cut(i+vec2(0.,1.),sz),cut(i+1.,sz),f.x),f.y),1.);\n')
  }
  get result() { return this.renderTargetsHorizontal[0].texture }
  make(r: THREE.WebGLRenderer, from: THREE.Texture) {
    const q = (this as unknown as { _fsQuad: FullScreenQuad })._fsQuad, put = (to: THREE.WebGLRenderTarget, m: THREE.Material) => { q.material = m; r.setRenderTarget(to); q.render(r) }, H = this.renderTargetsHorizontal, V = this.renderTargetsVertical, auto = r.autoClear; r.autoClear = false
    ;(this.highPassUniforms as Record<string, { value: unknown }>).tDiffuse.value = from; put(this.renderTargetBright, this.materialHighPassFilter)
    let last = this.renderTargetBright; this.separableBlurMaterials.forEach((m, i) => { const u = m.uniforms; u.colorTexture.value = last.texture; u.direction.value = X; put(H[i], m); u.colorTexture.value = H[i].texture; u.direction.value = Y; put(V[i], m); last = V[i] })
    const u = this.compositeMaterial.uniforms; u.bloomStrength.value = this.strength; u.bloomRadius.value = this.radius; u.bloomTintColors.value = this.bloomTintColors; put(H[0], this.compositeMaterial); r.autoClear = auto
  }
}

/**
 * From the scene to the screen: the world with smooth edges into one big buffer, the glow at a quarter of the size,
 * the lens at half the size (lens.ts), the sun in the glass (glare.ts), then exposure, tone, colour and grain in a single last step. Only the first step pays for smooth edges.
 */
export class Picture {
  /** Both names point to the one big buffer: settings.ts changes its smoothness through them. */
  renderTarget1: THREE.WebGLRenderTarget; renderTarget2: THREE.WebGLRenderTarget; bloom = new Glow(); /** Off until somebody gives it power. */ lens = new Lens(); /** Off until somebody gives it power. */ glare = new Glare()
  private w = 4; private h = 4; private pr = 1; private last: THREE.RawShaderMaterial; private quad: FullScreenQuad
  constructor(private r: THREE.WebGLRenderer, public scene: THREE.Scene, public cam: THREE.Camera, samples = 4) {
    this.renderTarget1 = this.renderTarget2 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, resolveDepthBuffer: false, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
    this.last = new THREE.RawShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tDiffuse: { value: null }, tGlow: { value: null }, uGlow: { value: 1 }, uT: { value: 0 }, toneMappingExposure: { value: 1 }, tLens: { value: null }, tDepth: { value: null }, uLens: { value: 0 }, uDot: { value: new THREE.Vector2() }, ...this.lens.uniforms, uGlare: { value: 0 }, ...this.glare.uniforms }, vertexShader: VERT, fragmentShader: `precision highp float;uniform highp sampler2D tDepth;uniform sampler2D tDiffuse,tGlow,tLens;uniform float uT,uGlow,uLens,uGlare;uniform vec2 uDot;varying vec2 u;
${OPTICS}
${FLARE}
float M(vec2 p){return smoothstep(.3,1.2,K(texture2D(tDepth,p).r));}
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
float H(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23))+uT)*43758.5);}
void main(){vec3 c=min(texture2D(tDiffuse,u).rgb,vec3(${TOP}));if(uLens>.5){vec2 x=vec2(uDot.x,0.),y=vec2(0.,uDot.y);float k=(M(u)*2.+M(u+x)+M(u-x)+M(u+y)+M(u-y))/6.;vec4 b=texture2D(tLens,u);c=mix(c,b.rgb,b.a+k*(1.-b.a));}c+=texture2D(tGlow,u).rgb*uGlow;if(uGlare>.5){float z;vec3 g=glare(u,z);c=c*(1.-.16*z)+g;}c=sRGBTransferOETF(vec4(ACESFilmicToneMapping(c),1.)).rgb;
float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.12);c=mix(c,c*c*(3.-2.*c),.06);c=pow(c,vec3(.93));c*=1.-.24*pow(length(u-.5)*1.25,2.6);c+=(H(u*900.)-.5)*.018;gl_FragColor=vec4(c,1.);}` })
    this.quad = new FullScreenQuad(this.last)
  }
  /** Hands the shaders of everything now in the scene to the browser, which translates them on its own time while loading goes on. */
  prepare() { const r = this.r, t = r.getRenderTarget(); r.setRenderTarget(this.renderTarget1); r.compile(this.scene, this.cam); r.setRenderTarget(t) }
  /**
   * Draws one of every kind of thing once, also what is hidden or out of sight. The first use of a shader or picture stops the game for up to a third of a second;
   * this puts those moments behind the loading curtain. Everything is put back as it was. Hidden lights stay dark: their number is part of every shader.
   */
  sweep() {
    const undo: (() => void)[] = [], seen = new Set<string>(), picks: THREE.Object3D[] = [], dark: THREE.Object3D[] = [], probes = new THREE.Group(), bit = new THREE.PlaneGeometry(.01, .01), used: THREE.Material[] = []
    const set = <O extends object, K extends keyof O>(o: O, k: K, v: O[K]) => { const was = o[k]; if (was !== v) { undo.push(() => { o[k] = was }); o[k] = v } }, on = (o: THREE.Object3D | null) => { while (o) { if (!o.visible) return false; o = o.parent } return true }
    this.scene.traverse(o => {
      if ((o as THREE.Light).isLight && !on(o)) dark.push(o); if ((o as THREE.LOD).isLOD) set(o as THREE.LOD, 'autoUpdate', false); const m = o as THREE.InstancedMesh & THREE.SkinnedMesh; if (!m.material || !(m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite)) return
      const key = `${[m.material].flat().map(q => q.uuid)} ${!!m.isInstancedMesh} ${!!m.instanceColor} ${!!m.isSkinnedMesh} ${m.castShadow} ${Object.keys(m.geometry?.attributes ?? {})}`; if (!seen.has(key)) { seen.add(key); picks.push(o) }
    })
    for (const l of dark) set(l, 'visible', false); for (const o of picks) { set(o, 'frustumCulled', false); for (let q: THREE.Object3D | null = o; q; q = q.parent) set(q, 'visible', true) }
    for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide] as const) { const m = new THREE.MeshStandardMaterial({ side }); used.push(m); for (const o of [new THREE.Mesh(bit, m), new THREE.InstancedMesh(bit, m, 1)]) { o.castShadow = true; o.frustumCulled = false; probes.add(o) } }
    this.scene.add(probes); this.r.shadowMap.needsUpdate = true; this.render(); this.scene.remove(probes); bit.dispose(); for (const m of used) m.dispose(); for (const f of undo.reverse()) f(); return picks.length
  }
  /** Seed of the film grain. */
  set grain(t: number) { this.last.uniforms.uT.value = t }
  setPixelRatio(p: number) { this.pr = p; this.setSize(this.w, this.h) }
  setSize(w: number, h: number) { this.w = w; this.h = h; const x = Math.max(1, Math.floor(w * this.pr)), y = Math.max(1, Math.floor(h * this.pr)); this.renderTarget1.setSize(x, y); this.bloom.setSize(x / 2, y / 2); this.lens.setSize(x, y); (this.last.uniforms.uDot.value as THREE.Vector2).set(1 / x, 1 / y) }
  render() {
    const r = this.r, u = this.last.uniforms, t = this.renderTarget1, lens = this.lens.on; t.resolveDepthBuffer = lens /* smooth edges keep their depth to themselves until somebody asks */; r.setRenderTarget(t); r.render(this.scene, this.cam)
    if (this.bloom.enabled) this.bloom.make(r, this.renderTarget1.texture)
    if (lens) { this.lens.make(r, t.texture, t.depthTexture!, this.cam as THREE.PerspectiveCamera); u.tLens.value = this.lens.result; u.tDepth.value = t.depthTexture } u.uLens.value = +lens
    u.uGlare.value = +(this.glare.on && this.glare.make(r, t.texture, this.cam as THREE.PerspectiveCamera))
    u.tDiffuse.value = this.renderTarget1.texture; u.tGlow.value = this.bloom.result; u.uGlow.value = this.bloom.enabled ? 1 : 0; u.toneMappingExposure.value = r.toneMappingExposure; r.setRenderTarget(null); this.quad.render(r)
  }
}
