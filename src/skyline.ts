import * as THREE from 'three'
import { Rng } from './util'
/* ------------------------------------------------------------------ *
 *  SKYLINE: the big city, far down in the lowland. It lies from the   *
 *  south to the south-east on the horizon, outside the map: a low     *
 *  band in the haze by day, a carpet of lit windows by night. Seen    *
 *  from town nothing in it is higher than a degree and a half, and    *
 *  the volcano beside it (2.6 degrees) is higher than any tower.      *
 *  No building is a real one. One mesh, one draw call.                *
 * ------------------------------------------------------------------ */
type U<T> = { value: T }
type FarU = { uSun: U<THREE.Vector3>; uSunC: U<THREE.Color>; uAmb: U<THREE.Color>; uHaze: U<THREE.Color>; uK: U<number>; uMist: U<number> }
type SkyU = { uN: U<number>; uT: U<number>; uR: U<number> }
type Ring = { an: number; radii: number[]; h: number[] }
const RAD = Math.PI / 180, bell = (a: number, m: number, w: number) => Math.exp(-(((a - m) / w) ** 2))
/** What the towers keep of the height they were drawn with. */
const LOW = .2
/** How tall the city is in a direction (degrees, 0 = east, 90 = south): the towers in the south-east, where the real big city lies (compass 135 and 148), low roofs from there round to the south. Whoever knows the town finds his way by it. */
const crown = (a: number) => Math.min(1, .8 * bell(a, 45, 8.5) + .62 * bell(a, 58, 8) + .26 * bell(a, 71, 11) + .1 * bell(a, 90, 9))

export function skyline(ring: Ring, far: FarU, sky: SkyU): THREE.Mesh {
  const r = new Rng(3107), P: number[] = [], N: number[] = [], F: number[] = [], K: number[] = [], id: number[] = []
  /** Upright box or taper: centre, half sizes, foot, top, turned by a. `k` = [seed, haze of the layer, kind]; kind 0 windows, 1 bare mast, 2 red lamp. */
  const box = (x: number, z: number, w: number, d: number, y0: number, y1: number, a: number, k: [number, number, number], t = 1, lift = 0) => {
    const c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number, y: number, e = 1): [number, number, number] => [x + (u * w * c - v * d * s) * e, y, z + (u * w * s + v * d * c) * e]
    const face = (q: [number, number, number][], n: [number, number, number], W: number) => { const b = P.length / 3; q.forEach((p, i) => { P.push(...p); N.push(...n); F.push(i === 1 || i === 2 ? W : 0, p[1]); K.push(...k) }); id.push(b, b + 1, b + 2, b, b + 2, b + 3) }
    for (const [u0, v0, u1, v1, nx, nz, W] of [[-1, 1, 1, 1, 0, 1, w * 2], [1, 1, 1, -1, 1, 0, d * 2], [1, -1, -1, -1, 0, -1, w * 2], [-1, -1, -1, 1, -1, 0, d * 2]]) face([at(u0, v0, y0), at(u1, v1, y0), at(u1, v1, y1 + (lift ? lift * u1 : 0), t), at(u0, v0, y1 + (lift ? lift * u0 : 0), t)], [nx * c - nz * s, 0, nx * s + nz * c], W)
    face([at(-1, 1, y1 - lift, t), at(1, 1, y1 + lift, t), at(1, -1, y1 + lift, t), at(-1, -1, y1 - lift, t)], [0, 1, 0], 0)
  }
  const FOOT = -1500
  const tower = (x: number, z: number, H: number, w: number, haze: number, a: number) => {
    const s = r.next(), k: [number, number, number] = [s, haze, 0], mast: [number, number, number] = [s, haze, 1], lamp = (y: number) => box(x, z, 9, 9, y, y + 14, a, [s, haze, 2]), d = w * r.range(.7, 1), form = H < 420 * LOW ? r.int(0, 2) : r.int(0, 8)
    if (form <= 1) { box(x, z, w, d, FOOT, H, a, k); if (r.next() < .5) box(x, z, w * .4, d * .4, H, H + 12, a, mast) } // a plain slab with its lift house
    else if (form === 2) { box(x, z, w * 1.15, d * 1.15, FOOT, H * .62, a, k); box(x, z, w * .72, d * .72, H * .62, H, a, k) } // one step
    else if (form === 3) { let y = FOOT; for (const [q, e] of [[.5, 1.2], [.74, .92], [.9, .64], [1, .38]]) { box(x, z, w * e, d * e, y, H * q, a, k); y = H * q } box(x, z, 5, 5, H, H * 1.2, a, mast, .3); if (H > 700 * LOW) lamp(H * 1.2) } // wedding cake with a needle
    else if (form === 4) box(x, z, w, d, FOOT, H * .93, a, k, 1, H * .07) // roof cut off at a slant
    else if (form === 5) { const e = w * .78, c = Math.cos(a), q = Math.sin(a); for (const o of [-1, 1]) box(x + c * e * o, z + q * e * o, w * .5, d * .6, FOOT, H * (o > 0 ? 1 : .94), a, k); box(x, z, w * .4, d * .3, H * .5, H * .56, a, k) } // two sisters holding hands
    else if (form === 6) { box(x, z, w * 1.05, d, FOOT, H, a, k, .5); box(x, z, 6, 6, H, H * 1.14, a, mast, .3); if (H > 700 * LOW) lamp(H * 1.14) } // narrows towards the top
    else if (form === 7) { box(x, z, w * .9, d * .9, FOOT, H * .86, a, [s, haze, 1]); const g = H * 1.04; box(x, z, 6, 6, H * .86, g, a, mast); const c = Math.cos(a), q = Math.sin(a); box(x + c * w * .9, z + q * w * .9, w * 1.7, 5, g - 7, g, a, mast); lamp(g) } // never finished: bare floors and a crane that has not moved for years
    else { box(x, z, w, d, FOOT, H, a, k); for (const u of [-.6, .6]) box(x + Math.cos(a) * w * u, z + Math.sin(a) * w * u, 5, 5, H, H + 24, a, mast) }
  }
  // near rows first: what stands behind them is then left out by the depth test, so the see-through haze never shows two houses at once
  const farH = (a: number, R: number) => { let j = 0; while (j < ring.radii.length - 2 && ring.radii[j + 1] < R) j++; const q = (a / 360) * ring.an; return ring.h[j * ring.an + (Math.round(q) % ring.an)] }
  for (let i = 0; i < 250; i++) { const a = 38 + 62 * r.next(), R = 7600 + 2300 * r.next() ** .7, y = farH(a, R); if (y > -60) continue; const h = r.range(12, 30) * (1 + .5 * crown(a) * (R > 9000 ? 1 : .3)); box(Math.cos(a * RAD) * R, Math.sin(a * RAD) * R, r.range(28, 90), r.range(24, 60), y - 130, y + h, r.range(0, 3.1), [r.next(), .12, 0]) }
  for (const [R, n, hi, haze] of [[12300, 120, .62, .24], [13300, 110, .86, .32], [14500, 96, 1, .4]] as const) {
    for (let i = 0; i < n; i++) { const a = 34 + ((i + r.range(.1, .9)) / n) * 72, q = crown(a), low = 120 + 150 * r.next(), H = (low + (q ** 1.25) * hi * 1640 * r.range(.32, 1) ** 1.15) * LOW - 60, x = Math.cos(a * RAD) * R + r.range(-160, 160), z = Math.sin(a * RAD) * R + r.range(-160, 160); tower(x, z, H, r.range(40, 84) * (1 + .3 * q), haze, a * RAD + r.pick([0, .5, -.4, 1.2])) }
  }
  { // the highest mountain of the island, far off in the east-south-east: small, blue, always a little smoke in the mind
    const a0 = 31 * RAD, R = 15000, cx = Math.cos(a0) * R, cz = Math.sin(a0) * R, ux = -Math.sin(a0), uz = Math.cos(a0), prof = [[-1, -260], [-.62, 40], [-.36, 270], [-.17, 500], [-.05, 660], [.04, 680], [.13, 560], [.33, 300], [.6, 60], [1, -260]], b = P.length / 3
    prof.forEach(([u, y]) => { for (const h of [-900, y]) { P.push(cx + ux * u * 1500, h, cz + uz * u * 1500); N.push(-Math.cos(a0), .3, -Math.sin(a0)); F.push(0, h); K.push(.7, .24, 1) } }); for (let i = 1; i < prof.length; i++) id.push(b + i * 2 - 2, b + i * 2, b + i * 2 - 1, b + i * 2 - 1, b + i * 2, b + i * 2 + 1)
  }
  { // light over the roofs at night, behind everything
    const n = 30, b = P.length / 3; for (let i = 0; i <= n; i++) { const a = (22 + (i / n) * 98) * RAD; for (const y of [-900, 5200]) { P.push(Math.cos(a) * 15800, y, Math.sin(a) * 15800); N.push(0, 0, 0); F.push(i / n, y); K.push(0, 0, 3) } if (i) id.push(b + i * 2 - 2, b + i * 2, b + i * 2 - 1, b + i * 2 - 1, b + i * 2, b + i * 2 + 1) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('f', new THREE.Float32BufferAttribute(F, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(id)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...far, uN: sky.uN, uT: sky.uT, uR: sky.uR } as never,
    vertexShader: `attribute vec2 f;attribute vec3 k;varying vec3 vN;varying vec2 vF;varying vec3 vK;varying float vY;
      void main(){vN=normal;vF=f;vK=k;vY=position.y;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*viewMatrix*vec4(cameraPosition+(position-cameraPosition)*.985,1.);p.z=q.z/q.w*p.w;if(k.z>2.5)p.z=p.w;gl_Position=p;}`, // its depth lies a little closer, so the ground at its feet does not flicker through. The light over the roofs is sky: at the very back, or the lens takes it for a wall and melts the stars in it
    fragmentShader: `varying vec3 vN;varying vec2 vF;varying vec3 vK;varying float vY;uniform vec3 uSun,uSunC,uAmb,uHaze;uniform float uK,uMist,uN,uT,uR;
      float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      void main(){float clear=exp(-4300.*uK)*(1.-vK.y);clear=min(clear*1.06,.62)*(1.-uR*.85);clear*=1.-uMist*(1.-smoothstep(-250.,650.,vY));
      if(vK.z>2.5){float e=sin(3.14159*vF.x);float y=(vY+300.)/5500.;gl_FragColor=vec4(vec3(.40,.25,.13)*uN*e*e*exp(-max(y,0.)*4.6)*.62*(1.-uR*.5)*(1.-uMist*.7)*clamp(exp(-2500.*uK)*1.5,0.,1.),0.);return;}
      vec3 n=normalize(vN),wall=mix(vec3(.17,.21,.26),vec3(.36,.33,.30),step(.62,vK.x))*(.8+.45*fract(vK.x*7.3));if(vK.z>.5)wall=vec3(.16,.16,.17);
      vec3 c=wall*(uAmb*1.05+uSunC*max(dot(n,uSun),0.)*.8);
      vec2 cell=vec2(44.,30.),w=vF/cell,px=fwidth(w)+1e-4,id=floor(w),q=abs(fract(w)-.5);float win=(1.-smoothstep(.30-px.x*.5,.30+px.x*.5,q.x))*(1.-smoothstep(.27-px.y*.5,.27+px.y*.5,q.y)),blur=smoothstep(.45,1.1,max(px.x,px.y));
      float pick=H(id+floor(vK.x*911.)),lit=step(1.-mix(.30,.62,fract(vK.x*3.7)),pick);float on=mix(win*lit,.16,blur)*step(vK.z,.5)*step(.0,abs(n.x)+abs(n.z)-.5);
      c=mix(c,c*vec3(.80,.90,1.02),win*(1.-blur)*.6*step(vK.z,.5));
      vec3 lamp=mix(vec3(1.,.66,.33),mix(vec3(.95,.92,.82),vec3(.55,.80,1.),step(.86,fract(pick*17.))),step(.55,fract(vK.x*5.1+pick*.35)));
      vec3 glow=lamp*on*uN*1.25;if(vK.z>1.5)glow=vec3(1.7,.10,.06)*uN*(.35+.65*smoothstep(-.2,.9,sin(uT*1.5+vK.x*6.28)));
      float a=clear;gl_FragColor=vec4(c*a+glow*min(1.,a*2.3),a);}`,
  }))
  m.frustumCulled = false; m.renderOrder = -1; m.matrixAutoUpdate = false; m.name = 'kota besar'; return m
}
