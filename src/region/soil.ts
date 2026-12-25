import * as THREE from 'three'
import { DOTS } from './build'
import { HEMAT } from '../engine/hemat'
import { HALF, N, STEP, TOWN_BOX, MODE } from './land'
/* ------------------------------------------------------------------ *
 *  SOIL: the ground close by, with one painted dot per metre and the  *
 *  rows, tufts and litter drawn between them; and FAR: everything     *
 *  beyond, out to the mountains, as one single net that follows the   *
 *  eye and reads its heights from a sheet.                            *
 * ------------------------------------------------------------------ */
/** Where the forest ends and the bare mountain begins. On the map with the real heights the two in the north are bare from about 2900 m, the ones in the south-west are green to the top. */
const BARE = (a: number, b: number) => (MODE.templat ? `smoothstep(${a}.,${b}.,vP.y)` : 'smoothstep(880.,1100.,vP.y+270.*smoothstep(200.,-900.,vP.z))')
/** So many squares can be close by at the same time. */
export const LAYERS = 24
/** On a phone every second dot is enough. */ const HALUS = HEMAT ? 2 : 1, D = DOTS / HALUS
export class Soil {
  tex: THREE.DataArrayTexture; mat: THREE.MeshStandardMaterial; private free = Array.from({ length: LAYERS }, (_, i) => LAYERS - 1 - i)
  constructor(map: THREE.Texture | null) {
    const t = (this.tex = new THREE.DataArrayTexture(new Uint8Array(D * D * 4 * LAYERS), D, D, LAYERS)); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
    const m = (this.mat = new THREE.MeshStandardMaterial({ map, roughness: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 })); m.customProgramCacheKey = () => 'soil'
    m.onBeforeCompile = s => {
      s.uniforms.uSoil = { value: t }; s.vertexShader = 'attribute float aL; varying vec3 vSoil; varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoil = vec3(uv, aL); vXZ = (modelMatrix * vec4(position, 1.)).xz;')
      s.fragmentShader = 'uniform mediump sampler2DArray uSoil; varying vec3 vSoil; varying vec2 vXZ; float soilWet;\n' + s.fragmentShader.replace('#include <map_fragment>', /* glsl */`
        vec3 fine = texture2D(map, vXZ / 7.).rgb, wide = texture2D(map, vXZ / 41. + .37).rgb; vec2 stray = (vec2(fine.r - wide.g, texture2D(map, vXZ.yx / 3.1).r - .3) * 9.) * (1. / 250.); // edges between two uses wander, so that nobody sees the dots
        vec3 soilAt = vec3(vSoil.xy + clamp(stray, -.0045, .0045), vSoil.z); vec4 sp = texture(uSoil, soilAt); float a8 = floor(texelFetch(uSoil, ivec3(clamp(ivec2(soilAt.xy * ${D}.), 0, ${D - 1}), int(vSoil.z + .5)), 0).a * 255. + .5), kind = floor(a8 / 32.), ang = (a8 - kind * 32. + .5) / 32. * 3.14159;
        vec2 ac = vec2(cos(ang), -sin(ang)), al = vec2(sin(ang), cos(ang)); float w = dot(vXZ, ac), v = dot(vXZ, al), px = length(fwidth(vXZ)); float g = dot(fine, vec3(.333)) / .27, q = dot(wide, vec3(.333)) / .27, k = 1.; soilWet = 0.;
        if (kind == 1.) { float s = .5 + .5 * cos(w * 6.2832 / .95), on = 1. - smoothstep(.22, .55, px); k = mix(.9, mix(.55, 1.2, smoothstep(.15, .85, s)), on); }
        else if (kind == 2.) { float s = .5 + .5 * cos(w * 6.2832 / .32), u = .5 + .5 * cos(v * 6.2832 / .32), on = 1. - smoothstep(.07, .2, px); k = mix(.93, .62 + .62 * s * u + .12 * s, on); }
        else if (kind == 3.) { float s = .5 + .5 * cos(w * 6.2832 / .8), on = 1. - smoothstep(.2, .5, px); k = mix(.88, mix(.5, 1.15, smoothstep(.2, .8, s)), on); }
        else if (kind == 4.) { k = mix(1., .62 + .5 * q, .8) * mix(1., g, .5); }
        else if (kind == 5.) { soilWet = 1.; k = .82; }
        else if (kind == 6.) { k = mix(1., g * g, .55 * (1. - smoothstep(.05, .3, px))); }
        diffuseColor.rgb *= sp.rgb * k * mix(1., g, .55) * mix(1., q, .35) * .62;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .16, soilWet);')
    }
  }
  /** Puts the colours of a square on the pile and tells which sheet it got; -1 when all are taken. */
  add(dots: Uint8Array) { const i = this.free.pop(); if (i === undefined) return -1; const data = this.tex.image.data as Uint8Array, at = i * D * D * 4; if (HALUS === 1) data.set(dots, at); else { const a = new Uint32Array(dots.buffer, dots.byteOffset, DOTS * DOTS), b = new Uint32Array(data.buffer, at, D * D); for (let z = 0; z < D; z++) for (let x = 0; x < D; x++) b[z * D + x] = a[z * HALUS * DOTS + x * HALUS] } this.tex.addLayerUpdate(i); this.tex.needsUpdate = true; return i }
  drop(i: number) { this.free.push(i) }
}

const LV = 5, CELLS = 80, AREA = 40
type FarU = { uSun: { value: THREE.Vector3 }; uSunC: { value: THREE.Color }; uAmb: { value: THREE.Color }; uHaze: { value: THREE.Color }; uK: { value: number }; uMist: { value: number } }
const NOISE = 'float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}'
const HAZE = 'float d=length(vP-cameraPosition),z=1.-exp(-d*uK),mist=uMist*(1.-smoothstep(60.,620.,vP.y+120.-N(vP.xz*.004)*200.))*smoothstep(150.,900.,d);z=max(z,mist);gl_FragColor=vec4(mix(c,uHaze,clamp(z,0.,.97)),1.);'
export class Far {
  group = new THREE.Group(); private near = new Uint8Array(AREA * AREA); private mask: THREE.DataTexture; private u: Record<string, { value: unknown }>; private at = new THREE.Vector4(0, 0, 0, 0)
  /** `farH`: heights beyond the ten kilometres. */
  constructor(sheet: Float32Array, colours: THREE.Texture, farU: FarU, roads: { p: [number, number, number][]; w: number; kind: string }[], farH: (x: number, z: number) => number, sea: (x: number, z: number) => number) {
    const hT = new THREE.DataTexture(sheet, N, N, THREE.RGFormat, THREE.FloatType); hT.needsUpdate = true; hT.onUpdate = () => { hT.image.data = null as unknown as Float32Array<ArrayBuffer>; hT.onUpdate = null } /* only the graphics card reads it */; this.mask = new THREE.DataTexture(this.near, AREA, AREA, THREE.RedFormat); this.mask.unpackAlignment = 1; this.mask.needsUpdate = true; colours.colorSpace = THREE.SRGBColorSpace; colours.flipY = false; colours.generateMipmaps = true; colours.minFilter = THREE.LinearMipmapLinearFilter; colours.anisotropy = 8; colours.needsUpdate = true
    this.u = { ...farU, uH: { value: hT }, uC: { value: colours }, uM: { value: this.mask }, uAt: { value: this.at } }
    // a square within a square within a square: the same number of cells each time, twice as large
    const p: number[] = [], id: number[] = []; for (let l = 0; l < LV; l++) { const b = p.length / 4; for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) p.push(i - CELLS / 2, j - CELLS / 2, l, (i === 0 || i === CELLS) && j % 2 ? 2 : (j === 0 || j === CELLS) && i % 2 ? 1 : 0); for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const a = b + j * (CELLS + 1) + i, c = a + CELLS + 1; id.push(a, c, a + 1, a + 1, c, c + 1) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((p.length / 4) * 3), 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(p, 4)); g.setIndex(id)
    const CUT = `uniform sampler2D uM;void cut(vec2 w){ivec2 q=ivec2(floor(w/250.))+${AREA / 2};if(q.x>=0&&q.y>=0&&q.x<${AREA}&&q.y<${AREA}&&texelFetch(uM,q,0).r>.5)discard;${TOWN_BOX.map(b => `if(w.x>${b[0].toFixed(1)}&&w.y>${b[1].toFixed(1)}&&w.x<${b[2].toFixed(1)}&&w.y<${b[3].toFixed(1)})discard;`).join('')}}`
    const net = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u as never, vertexShader: `attribute vec4 aP;uniform sampler2D uH;uniform vec4 uAt;varying vec3 vP;varying vec3 vN;varying float vL;varying float vW;${NOISE}
      vec2 S(vec2 w){return texelFetch(uH,ivec2(clamp(floor((w+${HALF}.)/${STEP}+.5),0.,${N - 1}.)),0).rg;}
      float E(vec2 w,float r){vec2 s=S(w);float d=distance(w,cameraPosition.xz);vW=s.g;return s.r+s.g*smoothstep(560.,760.,d)*(.55+.75*N(w*.021))-r*.0;}
      void main(){float c=${STEP}*exp2(aP.z);vec2 w=floor(uAt.xy/(c*2.)+.5)*c*2.+aP.xy*c;w=clamp(w,-${HALF}.,${HALF}.);vec2 o=aP.w>1.5?vec2(0.,c):aP.w>.5?vec2(c,0.):vec2(0.);float y=aP.w>.5?.5*(E(w-o,0.)+E(w+o,0.)):E(w,0.);
      vN=normalize(vec3(S(w-vec2(c,0.)).r-S(w+vec2(c,0.)).r,2.*c,S(w-vec2(0.,c)).r-S(w+vec2(0.,c)).r));vP=vec3(w.x,y,w.y);vL=aP.z;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: `varying vec3 vP;varying vec3 vN;varying float vL;varying float vW;uniform vec4 uAt;uniform sampler2D uC;uniform vec3 uSun,uSunC,uAmb,uHaze;uniform float uK,uMist;${NOISE}${CUT}
      void main(){cut(vP.xz);if(vL>.5){float f=${STEP}*exp2(vL-1.);vec2 m=floor(uAt.xy/(f*2.)+.5)*f*2.;if(all(lessThan(abs(vP.xz-m),vec2(f*${CELLS / 2}.-.01))))discard;}
      vec3 n=normalize(vN),c=texture2D(uC,(vP.xz+${HALF}.)/${HALF * 2}.).rgb*.58;float r=N(vP.xz*.09),q=N(vP.xz*.023);c*=.72+.34*r+.24*q;c*=1.-.28*smoothstep(3.,9.,vW)*smoothstep(.35,.8,N(vP.xz*.16));c=mix(c,vec3(.30,.26,.20),${BARE(780, 1080)}*.6);c*=uAmb+uSunC*max(dot(n,uSun),0.);${HAZE}}` })); net.frustumCulled = false; net.renderOrder = -2
    // every road, thin and simple, so that you see from a hill where they lead
    const rp: number[] = [], rc: number[] = [], ri: number[] = []; for (const r of roads) { if (r.kind === 'path') continue; const P = r.p, col = new THREE.Color(r.kind === 'farm' ? '#c9c2ae' : r.kind === 'lane' ? '#cfc7b6' : '#8f9090'); for (let i = 0; i < P.length; i += i + 2 < P.length || i === P.length - 1 ? 2 : 1) { const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, w = Math.max(r.w, 4) / 2, x = -(b[2] - a[2]) / l * w, z = (b[0] - a[0]) / l * w, k = rp.length / 3; rp.push(P[i][0] - x, P[i][1], P[i][2] - z, P[i][0] + x, P[i][1], P[i][2] + z); rc.push(col.r, col.g, col.b, col.r, col.g, col.b); if (i) ri.push(k - 2, k, k - 1, k - 1, k, k + 1) } }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); rg.setIndex(ri)
    const lines = new THREE.Mesh(rg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u as never, vertexShader: 'attribute vec3 color;varying vec3 vP;varying vec3 vC;void main(){vP=position+vec3(0.,.3,0.);vC=color;vec3 d=vP-cameraPosition;float l=length(d);gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+d*(1.-clamp(4./l+.0025*smoothstep(400.,1500.,l)*4.,0.,.05)),1.);}', fragmentShader: `varying vec3 vP;varying vec3 vC;uniform vec3 uSun,uSunC,uAmb,uHaze;uniform float uK,uMist;${NOISE}${CUT}void main(){cut(vP.xz);vec3 c=vC*(uAmb+uSunC*max(uSun.y,0.));${HAZE}}` })); lines.frustumCulled = false; lines.renderOrder = -1
    // the mountains around, from the edge of the ten kilometres outwards
    const mp: number[] = [], mi: number[] = [], A = 288, R = 15; for (let j = 0; j < R; j++) for (let a = 0; a < A; a++) { const t = (a / A) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = HALF / Math.max(Math.abs(c), Math.abs(s)), q = j / (R - 1), r = j === 0 ? e - 60 : THREE.MathUtils.lerp(e, 10000, q ** 1.25), x = c * r, z = s * r; mp.push(x, (j === 0 ? sea(x, z) - 12 : j === 1 ? farH(x, z) : farH(x, z)) + 0, z) } for (let j = 0; j < R - 1; j++) for (let a = 0; a < A; a++) { const q = j * A + a, e = j * A + ((a + 1) % A); mi.push(q, e, q + A, e, e + A, q + A) }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setIndex(mi); mg.computeVertexNormals()
    const rim = new THREE.Mesh(mg, new THREE.ShaderMaterial({ uniforms: this.u as never, vertexShader: 'varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vP;varying vec3 vN;uniform vec3 uSun,uSunC,uAmb,uHaze;uniform float uK,uMist;${NOISE}void main(){vec3 n=normalize(vN);float a=N(vP.xz*.004)*.6+N(vP.xz*.017)*.4;vec3 field=mix(vec3(.15,.25,.07),vec3(.28,.30,.12),smoothstep(.35,.7,a)),forest=mix(vec3(.05,.13,.045),vec3(.10,.20,.07),a);float f=smoothstep(170.,520.,vP.y+a*260.);vec3 c=mix(field,forest,f);c=mix(c,vec3(.30,.26,.20),${BARE(1750, 2300)}*.7);c*=.75+.5*N(vP.xz*.05);c*=uAmb+uSunC*max(dot(n,uSun),0.);${HAZE}}` })); rim.frustumCulled = false; rim.renderOrder = -2
    for (const o of [net, lines, rim]) { o.matrixAutoUpdate = false; this.group.add(o) } this.group.matrixAutoUpdate = false
  }
  /** These squares are drawn close up now: the net leaves them out. */
  covered(ix: number, iz: number, on: boolean) { const a = ix + AREA / 2, b = iz + AREA / 2; if (a < 0 || b < 0 || a >= AREA || b >= AREA) return; this.near[b * AREA + a] = on ? 255 : 0; this.mask.needsUpdate = true }
  update(x: number, z: number) { this.at.set(x, z, 0, 0) }
}
