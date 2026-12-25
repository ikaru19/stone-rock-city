import * as THREE from 'three'
import { clamp, lerp, smooth, v3 } from './util'
import { World } from './world'
import { vmat } from './vehicles'
import { windAmt } from './trees'
import { NightLight, installNightLight } from './nightlight'
import { Shadows } from './engine/shadows'

type K = { h: number; zen: string; hor: string; sun: string; si: number; sky: string; gnd: string; hi: number; fog: number; ex: number; haze: number; mist: number; glow: number }
/**
 * A day in the highlands: gold mist in the morning, clean blue noon, long orange dusk that cools to blue, a cool night that stays bright enough to enjoy.
 * zen / hor = sky overhead / at the horizon, si = sun strength, hi = sky light strength, ex = exposure, haze = metres to the haze wall,
 * mist = ground mist, glow = how strongly the low sun colours the haze around it.
 */
const KEYS: K[] = [
  { h: 0, zen: '#09142f', hor: '#1d3158', sun: '#a9c0ff', si: .55, sky: '#43609c', gnd: '#2c2a36', hi: 1.0, fog: .0006, ex: 1.1, haze: 6000, mist: .16, glow: 0 },
  { h: 4.6, zen: '#0f2046', hor: '#3a4d7a', sun: '#a9c0ff', si: .45, sky: '#4a629c', gnd: '#2f2c38', hi: 1.05, fog: .0010, ex: 1.1, haze: 5200, mist: .38, glow: 0 },
  { h: 5.5, zen: '#35589a', hor: '#f0a184', sun: '#ff9a68', si: .5, sky: '#8fa0cc', gnd: '#5c4d4e', hi: 1.1, fog: .0018, ex: 1.05, haze: 5000, mist: .62, glow: .35 },
  { h: 6.1, zen: '#4f80bd', hor: '#ffca88', sun: '#ffb45e', si: 2.8, sky: '#aebfd8', gnd: '#8a7050', hi: 1.1, fog: .0019, ex: 1.05, haze: 5000, mist: .7, glow: .8 },
  { h: 7.2, zen: '#4d90d8', hor: '#fbdda6', sun: '#ffcf86', si: 3.6, sky: '#c6dcf2', gnd: '#a48f6c', hi: 1.3, fog: .0012, ex: .95, haze: 5600, mist: .5, glow: .75 },
  { h: 8.6, zen: '#3681d4', hor: '#dcebf2', sun: '#ffe9c2', si: 3.9, sky: '#c2dcf6', gnd: '#a89a7c', hi: 1.35, fog: .0006, ex: .9, haze: 11000, mist: .14, glow: .15 },
  { h: 10, zen: '#2a76d0', hor: '#cde6f6', sun: '#fff0d4', si: 3.9, sky: '#bfdcf8', gnd: '#a89a7c', hi: 1.35, fog: .00042, ex: .88, haze: 13000, mist: 0, glow: .04 },
  { h: 14, zen: '#2c79d0', hor: '#d3e7f3', sun: '#fff0d0', si: 3.9, sky: '#c2dcf5', gnd: '#a89a7c', hi: 1.35, fog: .00042, ex: .88, haze: 13000, mist: 0, glow: .04 },
  { h: 16.2, zen: '#3f86cf', hor: '#ffe3b4', sun: '#ffcf8c', si: 3.8, sky: '#cfdcea', gnd: '#ad9474', hi: 1.45, fog: .0005, ex: .98, haze: 9500, mist: 0, glow: .25 },
  { h: 17.3, zen: '#5a8fd0', hor: '#ffb877', sun: '#ffa65c', si: 3.4, sky: '#dccfd0', gnd: '#b8967a', hi: 1.65, fog: .0006, ex: 1.08, haze: 6400, mist: .05, glow: .75 },
  { h: 17.95, zen: '#4a66a6', hor: '#fb9c6e', sun: '#ff8f5c', si: 1.5, sky: '#aaa6bf', gnd: '#83695f', hi: 1.55, fog: .0006, ex: 1.12, haze: 5600, mist: .08, glow: .7 },
  { h: 18.5, zen: '#22407a', hor: '#a78078', sun: '#a9abd0', si: .5, sky: '#6a82b4', gnd: '#474250', hi: 1.3, fog: .0006, ex: 1.12, haze: 5400, mist: .1, glow: .1 },
  { h: 19.3, zen: '#0b1a3a', hor: '#253c66', sun: '#a9c0ff', si: .55, sky: '#48639f', gnd: '#2f2c38', hi: 1.05, fog: .0006, ex: 1.12, haze: 6000, mist: .1, glow: 0 },
  { h: 24, zen: '#09142f', hor: '#1d3158', sun: '#a9c0ff', si: .55, sky: '#43609c', gnd: '#2c2a36', hi: 1.0, fog: .0006, ex: 1.1, haze: 6000, mist: .16, glow: 0 }]
type Num = 'si' | 'hi' | 'fog' | 'ex' | 'haze' | 'mist' | 'glow'

const DOME = `varying vec3 d;uniform vec3 uZ,uH,uS,uSC;uniform float uT,uN,uR,uG,uF;
float H(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
float F(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*N(p);p=p*2.03+7.1;a*=.5;}return s;}
float H3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
/** One layer of small round stars of mixed brightness; each twinkles on its own beat. */
float stars(vec3 n,float S,float cut){vec3 p=n*S,c=floor(p),o=c+.3+.4*vec3(H3(c+1.),H3(c+5.),H3(c+9.));float r=H3(c+13.),d=length(normalize(o)*S-p),m=H3(c+21.);return step(cut,r)*(.18+.82*m*m*m)*(1.-smoothstep(.015,.035+.075*m,d))*(.82+.18*sin(uT*(1.+m*3.)+r*80.));}
void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(uH,uZ,pow(smoothstep(0.,.62,y),.62));float s=max(dot(n,uS),0.),day=(1.-uN)*(1.-uR);
c+=uSC*uG*(pow(s,7.)*.16+pow(s,60.)*.34)*day;c+=uSC*smoothstep(.99966,.99984,s)*9.*day;
c+=uSC*uN*(1.-uR)*(smoothstep(.99986,.99991,s)*2.6*(.7+.5*N(n.xy*150.))+pow(s,900.)*.3+pow(s,90.)*.07+pow(s,14.)*.03);
c+=vec3(.060,.040,.022)*uN*exp(-y*13.);
if(n.y>.015){vec2 p=n.xz/(n.y+.16)*1.25+uT*.004;float f=F(p*1.3+F(p*.8)*.7),cv=mix(.53,.2,uR),k=smoothstep(cv,cv+.27,f);
float sh=F(p*1.3+uS.xz*.17+.3);vec3 cl=mix(mix(uH,vec3(uG),.62)+uSC*.14*uG,mix(uZ,uH,.55),smoothstep(.35,.75,sh));
cl=mix(cl,mix(uH,uZ,.3)*.75,uR*.8);cl=mix(cl,mix(uZ,uH,.35)*1.25+.01,uN);c=mix(c,cl,k*smoothstep(.015,.2,n.y)*mix(.9,.7,uN));
if(uN>.01)c+=vec3(.86,.92,1.)*(stars(n,34.,.9)*.8+stars(n,64.,.82)*.45)*smoothstep(.62,1.,uN)*(1.-k)*(1.-uR)*smoothstep(.03,.3,n.y);}
gl_FragColor=vec4(mix(c,uH,uF*.97),1.);}`

export class Atmosphere {
  time = 7.4; rain = 0; rainTarget = 0; /** extra mist, 0..1 */ mistUp = 0; /** thick fog that belongs to a place, 0..1: see region/ends.ts */ near = 0; wet = 0; night = 0; sunDir = v3(0, 1, 0)
  sun = new THREE.DirectionalLight('#fff', 3); hemi = new THREE.HemisphereLight('#fff', '#888', 1); drops: THREE.LineSegments; lights: NightLight; shadows: Shadows
  private pm: THREE.PMREMGenerator; private env?: THREE.WebGLRenderTarget; private last = -9; private lastR = -9; private dome: THREE.Mesh; private envScene = new THREE.Scene(); private glow = new THREE.Color()
  u = { uZ: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uS: { value: v3() }, uSC: { value: new THREE.Color() }, uT: { value: 0 }, uN: { value: 0 }, uR: { value: 0 }, uG: { value: 1 }, uF: { value: 0 } }

  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private w: World) {
    this.pm = new THREE.PMREMGenerator(r)
    // this three.js version dropped the 'soft' type: materials built before the first shadow pass would get the wrong sampler and vanish
    if (r.shadowMap.type === THREE.PCFSoftShadowMap) r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.needsUpdate = true
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p;}', fragmentShader: DOME })
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome)
    this.envScene.add(new THREE.Mesh(this.dome.geometry, mat), new THREE.Mesh(new THREE.CircleGeometry(9, 20).rotateX(-Math.PI / 2).translate(0, -.6, 0), new THREE.MeshBasicMaterial({ color: '#77705f' })))
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); const c = s.shadow.camera; c.left = c.bottom = -62; c.right = c.top = 62; c.near = 1; c.far = 320; s.shadow.bias = -.0009; s.shadow.normalBias = .09
    scene.add(s, s.target, this.hemi); scene.fog = new THREE.FogExp2('#fff', .001)
    this.shadows = new Shadows(r, scene, s); this.drops = this.makeRain(); scene.add(this.drops)
    this.lights = installNightLight(scene, w)
  }

  private makeRain() {
    const n = 4200, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 36, y = Math.random() * 18, z = Math.random() * 36; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1 }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1))
    const d = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, /* with depth, or the lens gives a drop the blur of the mountain behind it */ depthWrite: true, uniforms: { uT: this.u.uT, uC: { value: v3() }, uA: { value: 0 }, uL: { value: new THREE.Color() } }, vertexShader: 'attribute float e;uniform float uT;uniform vec3 uC;void main(){vec3 p=position;p.y-=uT*13.;p.x+=uT*1.2;p=mod(p-uC,vec3(36.,18.,36.))+uC-vec3(18.,7.,18.);p.y+=e*.42;p.x-=e*.04;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float uA;uniform vec3 uL;void main(){gl_FragColor=vec4(uL,uA);}' })); d.frustumCulled = false; d.renderOrder = 9; return d
  }

  update(dt: number, eye: THREE.Vector3, at: THREE.Vector3) {
    { const k = this.rain < .16 ? .015 : .045 /* first it gets dull and a few drops fall, about ten seconds, then it pours; and the same way back: half a minute in all */; this.rain += clamp(this.rainTarget - this.rain, -dt * k, dt * k) } this.wet = clamp(this.wet + (this.rain > .1 ? dt * .12 : -dt * .03))
    const T = ((this.time % 24) + 24) % 24; let i = 0; while (KEYS[i + 1].h < T) i++
    const a = KEYS[i], b = KEYS[i + 1], t = (T - a.h) / (b.h - a.h), R = this.rain, /* the light goes first: half of the grey is there before it really rains */ D = R < .16 ? R * 3 : lerp(.48, 1, (R - .16) / .84), n = (k: Num) => lerp(a[k], b[k], t), mix = (o: THREE.Color, k: 'zen' | 'hor' | 'sun' | 'sky' | 'gnd') => o.set(a[k]).lerp(tmp.set(b[k]), t)
    const N = (this.night = 1 - smooth(5.2, 6.3, T) + smooth(17.5, 18.7, T)), U = this.u, grey = new THREE.Color('#8f9ca6').multiplyScalar(lerp(1, .13, N))
    mix(U.uZ.value, 'zen').lerp(grey, D * .8); mix(U.uH.value, 'hor').lerp(grey.clone().multiplyScalar(1.15), D * .85); mix(U.uSC.value, 'sun'); U.uT.value += dt;
    // around noon all light is turned down and the exposure up by the same amount: same picture, but white paint no longer glows
    const G = lerp(1, .68, smooth(6.6, 8.6, T) - smooth(15.6, 17.2, T)); U.uZ.value.multiplyScalar(G); U.uH.value.multiplyScalar(G); U.uG.value = G
    U.uF.value = this.near; U.uN.value = N; U.uR.value = D

    // sun by day, moon by night, on the same arc
    const day = T > 5.4 && T < 18.5, g = day ? (T - 5.4) / 13.1 : ((T + 24 - 18.5) % 24) / 10.9, el = Math.sin(g * Math.PI) * (day ? 1.12 : .9) + .05
    this.sunDir.set(Math.cos(g * Math.PI), Math.max(el, .08), -.42).normalize(); U.uS.value.copy(this.sunDir); this.sun.color.copy(U.uSC.value)
    // the arc jumps from sunset to moonrise: fade the light out and in around that moment so shadows never snap
    const swap = Math.min(smooth(0, .22, Math.abs(T - 5.4)), smooth(0, .22, Math.abs(T - 18.5))); this.sun.intensity = n('si') * G * lerp(1, .13, D) * swap
    const q = 4, tx = Math.round(at.x / q) * q, tz = Math.round(at.z / q) * q; this.sun.target.position.set(tx, at.y, tz); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 150)
    mix(this.hemi.color, 'sky').lerp(tmp.set('#aebac2').multiplyScalar(lerp(1, .34, N)), D * .6); mix(this.hemi.groundColor, 'gnd'); this.hemi.intensity = n('hi') * G * lerp(.72, .95, D)

    const f = this.scene.fog as THREE.FogExp2, mist = Math.max(n('mist'), R * .3, this.mistUp, this.near); f.color.copy(U.uH.value).lerp(U.uZ.value, .12); f.density = n('fog') + R * .0032 + this.mistUp * .009 + this.near * .021; this.r.toneMappingExposure = n('ex') / G; this.dome.position.copy(eye)
    const F = this.w.farU; F.uSun.value.copy(this.sunDir); F.uSunC.value.copy(U.uSC.value).multiplyScalar(this.sun.intensity * .5); F.uAmb.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * .5); F.uHaze.value.copy(f.color).lerp(U.uZ.value, .08 * (1 - R)); F.uK.value = 1 / lerp(lerp(n('haze'), 1500, R), 100, Math.max(this.mistUp, this.near)); F.uMist.value = clamp(Math.max(n('mist') * 1.35, R * .8, this.mistUp, this.near), 0, .96); if (this.near) U.uZ.value.lerp(f.color, this.near * .96) /* in the thick of it there is no sky either */
    if (Math.abs(T - this.last) > .25 || Math.abs(D - this.lastR) > .15) { const e = this.pm.fromScene(this.envScene, .02, .1, 30); this.env?.dispose(); this.env = e; this.scene.environment = e.texture; this.last = T; this.lastR = D }
    this.scene.environmentIntensity = lerp(.62, .7, N)

    // things that shine by themselves. Lamp heads get their own on/off moment from the light map.
    const M = this.w.mats as Record<string, THREE.MeshStandardMaterial>, L = Math.max(N, R * .45), late = 1 - .4 * smooth(22.4, 23.8, T < 12 ? T + 24 : T)
    M.glassLit.emissiveIntensity = L * 1.25 * late; M.signLit.emissiveIntensity = L * .85 * late; M.goods.emissiveIntensity = .16 + L * .74 * late; M.far.emissiveIntensity = N * 1.3 * late; M.lamp.emissiveIntensity = .15 + Math.max(L, smooth(17.4, 17.9, T), 1 - smooth(5.5, 6, T)) * 3
    this.w.bulbs.emissiveIntensity = .1 + N * 5; vmat.head.emissiveIntensity = .1 + L * 2.6; vmat.tail.emissiveIntensity = .15 + L * .9

    const w = this.wet; M.asphalt.roughness = lerp(.93, .36, w); M.asphalt.color.setScalar(lerp(1, .5, w)); M.asphalt.envMapIntensity = 1 + w * 1.6; for (const m of [M.paving, M.pavingSlab]) if (m) { m.roughness = lerp(.92, .34, w); m.color.setScalar(lerp(1, .66, w)) } M.tile.roughness = lerp(.85, .45, w); windAmt.value = lerp(.6, 1.7, R)
    const d = this.drops.material as THREE.ShaderMaterial; d.uniforms.uC.value.copy(eye); d.uniforms.uA.value = R * .3; d.uniforms.uL.value.copy(f.color).lerp(tmp.set('#fff'), .35); this.drops.visible = R > .02
    this.lights.update({ dt, time: T, night: N, rain: R, wet: w, mist, fog: f.density, eye, sunDir: this.sunDir, glow: this.glow.copy(U.uSC.value).multiplyScalar(n('glow') * G * (1 - D) * swap) })
  }
}
const tmp = new THREE.Color()
