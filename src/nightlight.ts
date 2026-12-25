import * as THREE from 'three'
import { Rng, clamp, lerp, smooth, v3 } from './util'
import { World } from './world'
import { HEMAT } from './engine/hemat'
import { vmat } from './vehicles'
import { letakLampu } from './kendaraan/lampu-motor'

/**
 * All town lights at once, at any distance, for the price of a few texture reads.
 *
 * Every lamp is summed once into a world-space light map. Every lit material then reads that map by its own world position,
 * so a road 300 m away is exactly as bright as the road under the player's feet. The map is one array texture with 4 layers:
 *   0  rgb = lamp light falling straight down on the ground, a = height of the lamp that gives it (world y)
 *   1  lamp light arriving sideways, from +x, -x, +z, -z: gives walls, cars and people a lit side and a dark side
 *   2  r = height of the walkable surface, g = switch-on moment (0..1), b = building here, a = how wet it can get (road 1, paving .8)
 *   3  rgb = coloured light spilling out of shops, signs and the big wheel, a = height of that source (world y)
 */
const CELL = HEMAT ? 1.4 : 1, MAX = 1024, LAYERS = 4, SWITCH = .06
/** Dusk and dawn switching in game hours. Each lamp has its own small fixed delay inside this window. */
const ON = 17.5, ON_LEN = .5, OFF = 5.25, OFF_LEN = .4
const WARM = new THREE.Color('#ffae57'), PALE = new THREE.Color('#ffd49a')

type Emitter = { x: number; y: number; z: number; nx: number; nz: number; a: number; r: number; g: number; b: number }
type Box = { x0: number; z0: number; w: number; h: number }
export type NightState = { dt: number; time: number; night: number; rain: number; wet: number; mist: number; fog: number; eye: THREE.Vector3; sunDir: THREE.Vector3; glow: THREE.Color }
export type NightLight = { update(s: NightState): void; bake(): void; uniforms: typeof U; ms: number; stats: string }

const empty = () => { const t = new THREE.DataArrayTexture(new Uint16Array(4 * LAYERS), 1, 1, LAYERS); t.type = THREE.HalfFloatType; t.needsUpdate = true; return t }
/** Shared by every patched material, so one change reaches the whole town. */
const U = {
  nlMap: { value: empty() as THREE.DataArrayTexture }, nlBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** the same outside the old town: a sheet that goes along with the player, see region/lamps.ts */ nlMapB: { value: empty() as THREE.DataArrayTexture }, nlBoxB: { value: new THREE.Vector4(1e6, 1e6, 1, 1) },
  /** x = dusk progress, y = dawn progress, z = shop spill strength, w = lamp strength */
  nlOn: { value: new THREE.Vector4(-1, -1, 0, 0) },
  /** x = ground mist, y = time, z = wet, w = fog density */
  nlMist: { value: new THREE.Vector4() },
  /** hub of the big wheel and its turn, then the direction the wheel faces along */
  nlWheel: { value: new THREE.Vector4(0, -999, 0, 0) }, nlWheelX: { value: new THREE.Vector2(1, 0) },
  nlSunD: { value: v3(0, 1, 0) }, nlSunC: { value: new THREE.Color(0, 0, 0) },
}

// ---------------------------------------------------------------- shader pieces
const PARS = /* glsl */`
#ifndef NL_PARS
#define NL_PARS
uniform highp sampler2DArray nlMap, nlMapB; uniform vec4 nlBox, nlBoxB, nlOn, nlMist; uniform vec3 nlSunD, nlSunC; uniform vec4 nlWheel; uniform vec2 nlWheelX;
bool nlIn(vec2 q){ return min(q.x, q.y) > 0. && max(q.x, q.y) < 1.; }
vec4 nlTex(vec2 p, float layer){ vec2 q = (p - nlBox.xy) * nlBox.zw, r = (p - nlBoxB.xy) * nlBoxB.zw; return !nlIn(q) && nlIn(r) ? textureLod(nlMapB, vec3(r, layer), 0.) : textureLod(nlMap, vec3(q, layer), 0.); }
float nlLit(float f){ return smoothstep(0., ${SWITCH}, nlOn.x - f) * (1. - smoothstep(0., ${SWITCH}, nlOn.y - f)); }
#endif
`
const LIGHT = /* glsl */`
/** Light on a surface at P facing N. dir and full give the main direction and strength for the shiny part. */
vec3 nlSum(vec4 a, vec4 b, vec4 c, vec4 d, vec3 P, vec3 N, out vec3 dir, out vec3 full){
  float up = max(a.r, max(a.g, a.b)), lat = b.x + b.y + b.z + b.w; vec3 tint = a.rgb / max(up, 1e-4);
  float H = max(a.a - c.x, 1.), dy = a.a - P.y, D = H * lat / max(up, 1e-3), dc = max(dy, 0.);
  // the map stores the light at ground level: move it up or down the wall, and cut it above the lamp hood
  float k = min(pow((D * D + H * H) / (D * D + dy * dy + 2.), 1.15), 2.3) * mix(.1, 1., smoothstep(-.9, .7, dy)) * nlLit(c.y) * nlOn.w;
  vec2 side = vec2(N.x > 0. ? b.x : b.y, N.z > 0. ? b.z : b.w);
  float e = up * max(N.y, 0.) * dc / H + dot(abs(N.xz), side) + up * (.07 + .13 * max(-N.y, 0.)); // last part: light bounced off the road
  dir = normalize(vec3(b.x - b.y, max(up * dy / H, .02), b.z - b.w)); full = tint * (up + lat) * k;
  // shop light: soft, strongest low down, still catching awnings and balconies just above
  float s = nlOn.z * (.62 + .38 * N.y * sign(d.a - P.y + .4)) * (1. - smoothstep(.2, 3.4, P.y - d.a));
  return tint * e * k + d.rgb * s;
}
vec3 nlLight(vec3 P, vec3 N, out vec3 dir, out vec3 full){
  vec2 q = P.xz + N.xz * .75, u = (q - nlBox.xy) * nlBox.zw, v = (q - nlBoxB.xy) * nlBoxB.zw; // look just outside the wall, so a facade reads the street and not its own inside
  vec3 L = vec3(0.), e, f; dir = vec3(0., 1., 0.); full = vec3(0.);
  if (nlIn(u)) L = nlSum(textureLod(nlMap, vec3(u, 0.), 0.), textureLod(nlMap, vec3(u, 1.), 0.), textureLod(nlMap, vec3(u, 2.), 0.), textureLod(nlMap, vec3(u, 3.), 0.), P, N, dir, full);
  if (nlIn(v)) { L += nlSum(textureLod(nlMapB, vec3(v, 0.), 0.), textureLod(nlMapB, vec3(v, 1.), 0.), textureLod(nlMapB, vec3(v, 2.), 0.), vec4(0.), P, N, e, f); if (dot(f, f) > dot(full, full)) { dir = e; full = f; } }
  return L;
}`
const ADD = /* glsl */`
#if defined( RE_IndirectDiffuse )
if (nlOn.w + nlOn.z > .001) {
  mat3 nlV = mat3(viewMatrix); vec3 nlP = cameraPosition - vViewPosition * nlV, nlN = normalize(geometryNormal * nlV), nlD, nlF;
  irradiance += nlLight(nlP, nlN, nlD, nlF);
  #ifdef STANDARD
  if (material.roughness < .7) {
    vec3 nlH = normalize(normalize(cameraPosition - nlP) + nlD); float nh = max(dot(nlN, nlH), 0.), r = max(material.roughness, .16), a2 = r * r * r * r, q = nh * nh * (a2 - 1.) + 1.;
    reflectedLight.directSpecular += min(nlF * max(dot(nlN, nlD), 0.) * material.specularColor * a2 / (12.6 * q * q), vec3(2.5));
  }
  #endif
}
#endif`
/** Fog keeps the scene's own density, then adds mist lying on the ground and a warm glow towards a low sun. */
const FOG = /* glsl */`
#ifdef USE_FOG
{
  vec3 fP = cameraPosition - vViewPosition * mat3(viewMatrix), fV = fP - cameraPosition; float fL = length(fV); vec3 fC = fogColor;
  #ifdef FOG_EXP2
  float fF = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  float fF = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  if (nlMist.x > .004) {
    float g = nlTex(fP.xz, 2.).x, t = nlMist.y, w = .5 + .28 * sin(fP.x * .043 + t * .11) * cos(fP.z * .057 - t * .08) + .22 * sin(fP.x * .017 - fP.z * .021 + t * .05);
    fF = 1. - (1. - fF) * (1. - nlMist.x * w * (1. - exp(-fL * .011)) * exp(-max(fP.y - g, 0.) * .13));
  }
  float fS = max(dot(fV / max(fL, .01), nlSunD), 0.); fC += nlSunC * (pow(fS, 5.) * .55 + pow(fS, 28.) * .7);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fC, fF);
}
#endif`
const LENS = /* glsl */`
{ vec3 lP = cameraPosition - vViewPosition * mat3(viewMatrix); vec4 lC = nlTex(lP.xz, 2.);
  float lF = smoothstep(2.2, 2.8, lP.y - lC.x); totalEmissiveRadiance *= mix(1., mix(.05, 1., nlLit(lC.y)), lF); }`

/** Our own light show for the wheel bulbs: gold rings, then red and green petals, then a slow colour wash. Changes every 16 seconds. */
const BULB = /* glsl */`
{ vec3 q = cameraPosition - vViewPosition * mat3(viewMatrix) - nlWheel.xyz; float R = length(q), A = atan(q.y, dot(q.xz, nlWheelX)) - nlWheel.w, t = nlMist.y, m = mod(t / 16., 3.), f = smoothstep(.9, 1., fract(m));
  vec3 a = mix(vec3(1., .72, .34), vec3(1., .3, .2), smoothstep(-.2, .8, sin(R * .62 - t * 1.5))), b = mix(vec3(.45, 1., .4), vec3(1., .28, .3), smoothstep(-.25, .25, sin(A * 8. + R * .25 - t * .8))), c = .55 + .45 * cos(A * 2. + R * .22 + t * .7 + vec3(0., 2.1, 4.2));
  vec3 p = m < 1. ? mix(a, b, f) : m < 2. ? mix(b, c, f) : mix(c, a, f); totalEmissiveRadiance *= p * (1.3 + .7 * sin(R * 1.7 - t * 2.6)); }`

type Hook = (this: THREE.Material, s: THREE.WebGLProgramParametersWithUniforms, r: THREE.WebGLRenderer) => void
const mine = new WeakMap<THREE.Material, Hook>()
const lit = (m: THREE.Material) => { const k = m as unknown as Record<string, boolean>; return k.isMeshStandardMaterial || k.isMeshLambertMaterial || k.isMeshPhongMaterial || k.isMeshToonMaterial }
/** Add the light map to a material and keep whatever hook it already had (trees sway through theirs). */
export function patch(m: THREE.Material, extra?: 'lens' | 'bulb') {
  if (!lit(m) || m.onBeforeCompile === mine.get(m)) return false
  const before = m.onBeforeCompile as Hook, own = m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey : null, tag = 'nl' + (extra ?? '') + '|'
  const hook: Hook = function (s, r) {
    before.call(this, s, r); if (s.fragmentShader.includes('NL_PARS')) return
    Object.assign(s.uniforms, U)
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + LIGHT).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + ADD).replace('#include <fog_fragment>', FOG)
    if (extra) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (extra === 'lens' ? LENS : BULB))
    s.fragmentShader = f
  }
  m.onBeforeCompile = hook as THREE.Material['onBeforeCompile']; m.customProgramCacheKey = () => tag + (own ? own.call(m) : before.toString()); mine.set(m, hook); m.needsUpdate = true; return true
}

/** for region/lamps.ts */
export { Lights, PALE, QUAD, U as nightUniforms, WARM, haloMat, phase }
const TINY = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const additive = (o: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o })

/** Glow around each light. Far lamps keep a minimum size on screen, so a street reads as a string of lights. */
const haloMat = () => additive({
  uniforms: U, vertexShader: PARS + /* glsl */`
  attribute vec4 iPos; attribute vec4 iCol; attribute vec3 iDir; varying vec2 vQ; varying vec3 vK; varying float vCore;
  void main(){ vQ = position.xy; vCore = iDir.z > .5 && iDir.z < 1.5 ? 0. : 1.5; vec4 mv = viewMatrix * vec4(iPos.xyz, 1.); float d = -mv.z, on = iDir.z < .5 ? nlLit(iPos.w) : iDir.z < 1.5 ? nlOn.z * .5 : iPos.w; vec2 to = normalize(cameraPosition.xz - iPos.xz);
    if (iDir.z > 1.5) on *= pow(max(dot(to, iDir.xy), 0.), 3.); // head and tail lights only shine one way
    float haze = 1. + nlMist.x * 1.1 + nlMist.w * 60., s = max(iCol.a * haze, d * .0075); mv.xyz *= 1. - min(.5 / max(d, .1), .5); mv.xy += position.xy * s * (1. - min(.5 / max(d, .1), .5));
    vK = iCol.rgb * on * min(nlOn.w * .5, 1.) * mix(1., .55, smoothstep(40., 260., d)) * exp(-pow(d * nlMist.w * .7, 2.)); gl_Position = on > .003 && d > .1 ? projectionMatrix * mv : vec4(2., 2., 2., 1.); }`,
  fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vK; varying float vCore; void main(){ float r = length(vQ), g = max(1. - r, 0.); gl_FragColor = vec4(vK * (pow(g, 3.) * .34 + (1. - smoothstep(.02, .17, r)) * vCore), 1.); ${TINY} }`,
})
/**
 * Long reflections on a wet road. Each light gets a strip on the ground between it and the eye, exactly where a rough mirror would show it.
 * The strip is solved from the reflection angle, so it is short under your feet and long far away, and it is hidden when a building is in between.
 */
const streakMat = () => additive({
  uniforms: U, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: PARS + /* glsl */`
  attribute vec4 iPos; attribute vec4 iCol; attribute vec3 iDir; varying vec3 vP; varying vec3 vL; varying vec3 vK; varying vec2 vS;
  void main(){ gl_Position = vec4(2., 2., 2., 1.); vP = vL = vK = vec3(0.); vS = vec2(0.); vec3 L = iPos.xyz; vec2 D = cameraPosition.xz - L.xz; float Dc = length(D), wet = nlMist.z;
    float on = (iDir.z < .5 ? nlLit(iPos.w) : iDir.z < 1.5 ? nlOn.z : iPos.w) * wet; if (on < .01 || Dc < 1.5 || Dc > (iDir.z > .5 ? 130. : 300.)) return; vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); if (dot(ahead, L - cameraPosition) < -4.) return; // behind the eye
    vec2 dir = D / Dc; float gL = nlTex(L.xz, 2.).x, gC = nlTex(cameraPosition.xz, 2.).x, hL = max(L.y - gL, .2), hC = max(cameraPosition.y - gC, .25), sig = mix(.07, .15, wet), want = (1. - 2. * position.y) * 1.7 * sig * 2., x0 = .02, x1 = Dc - .02;
    // too weak to see from here: skip it before doing any work
    float k = hL / (hL + hC), m2 = Dc * Dc * k * k + hL * hL, nv = hC / length(vec2(hC, Dc * (1. - k))), fr = .025 + .975 * pow(1. - nv, 5.); if (max(iCol.r, iCol.g) * on * hL * hL * fr / (m2 * nv * sig * sig * 12.6) < .02) return;
    for (int i = 0; i < 9; i++) { float m = (x0 + x1) * .5; if (atan(hL, m) - atan(hC, Dc - m) > want) x0 = m; else x1 = m; }
    float x = (x0 + x1) * .5, y = Dc - x, w = 1.7 * sig * (hL / length(vec2(hL, x)) + hC / length(vec2(hC, y))) / (1. / x + 1. / y); w = clamp(w, .06, 9.);
    vec2 p = L.xz + dir * x + vec2(-dir.y, dir.x) * w * position.x; vec4 c = nlTex(p, 2.); vP = vec3(p.x, c.x + .035 + length(cameraPosition.xz - p) * .0004, p.y); vL = L; vS = dir * (gC - gL) / Dc;
    if (iDir.z > .5) { on *= smoothstep(.0, .5, dot(normalize(p - L.xz), iDir.xy)); }
    float wall = 0., n = 8.; vec2 stp = (L.xz - p) / (n + 1.); for (float i = 1.; i <= n; i++) wall += nlTex(p + stp * i, 2.).b; on *= exp(-wall * length(stp) * .7);
    vK = iCol.rgb * on * hL * hL * exp(-pow(Dc * nlMist.w, 2.)) * (1. - smoothstep(220., 300., Dc)); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  fragmentShader: PARS + /* glsl */`varying vec3 vP; varying vec3 vL; varying vec3 vK; varying vec2 vS;
  float R(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float Nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(R(i), R(i + vec2(1, 0)), f.x), mix(R(i + vec2(0, 1)), R(i + 1.), f.x), f.y); }
  void main(){ float wet = nlMist.z, m = nlTex(vP.xz, 2.).a * wet; if (m < .02) discard; vec3 to = vL - vP, V = normalize(cameraPosition - vP); float d2 = dot(to, to);
    vec3 h0 = normalize(to) + V; if (dot(h0, h0) / (h0.y * h0.y) - 1. > 4.6 * .0225 * wet + .02) discard;
    float pud = Nz(vP.xz * .55 + 3.), rip = Nz(vP.xz * 5.); vec3 N = normalize(vec3(-vS.x + (rip - .5) * .05, 1., -vS.y + sin(rip * 6.3 + pud * 5.) * .02)), h = h0;
    float hn = dot(h, N), sl = max(dot(h, h) / (hn * hn) - 1., 0.), sig = mix(.07, .15, wet) * mix(1.15, .7, pud), D = exp(-sl / (sig * sig)) / (3.1416 * sig * sig), F = .025 + .975 * pow(1. - clamp(dot(V, normalize(h)), 0., 1.), 5.);
    vec3 c = vK / d2 * F * D * .25 / max(dot(N, V), .04) * m * mix(.4, 1.1, pud) * nlOn.w * .66; c *= 1. - smoothstep(1.9, 2.9, sl / (sig * sig)); gl_FragColor = vec4(min(c, vec3(2.2)), 1.); ${TINY} }`,
})
/** Headlights: a soft double pool on the road, plus a faint beam that shows only in rain or mist. */
const beamMat = () => additive({
  uniforms: U, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: THREE.DoubleSide, vertexShader: PARS + /* glsl */`
  attribute vec4 iPos; attribute vec4 iCol; attribute vec3 iDir; varying vec3 vQ; varying float vA; varying float vW;
  void main(){ vW = iCol.a; vA = iPos.w * min(nlOn.w * .5, 1.); gl_Position = vec4(2., 2., 2., 1.); vQ = position; if (vA < .01) return; vec2 f = iDir.xy, s = vec2(f.y, -f.x); float v = position.y; vec3 P;
    if (position.z < .5) { vec2 p = iPos.xz + f * (.4 + v * 15.) + s * position.x * (1.1 + v * 3.); P = vec3(p.x, nlTex(p, 2.).x + .05, p.y); }
    else { vec3 a = iPos.xyz, F = vec3(f.x, -.045, f.y), c = normalize(cross(F, cameraPosition - a)); P = a + F * v * 9. + c * position.x * (.1 + v * 1.15); vA *= min(nlMist.x * .5 + nlMist.w * 22., 1.); }
    gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
  fragmentShader: /* glsl */`varying vec3 vQ; varying float vA; varying float vW; void main(){ float v = clamp(vQ.y, 0., 1.), x = min(abs(vQ.x), 1.), k; if (vQ.z < .5) { float q = (x - vW * .32) / .36; k = exp(-q * q) * (1. - smoothstep(.75, 1., x)) * smoothstep(0., .16, v) * (1. - v) * (1. - v) * .2; } else k = (1. - x) * (1. - x) * (1. - v) * (1. - v) * .16; gl_FragColor = vec4(vec3(1., .86, .62) * k * vA, 1.); ${TINY} }`,
})

/** One quad (or strip) drawn many times, with a position, colour and direction per light. */
class Lights {
  g = new THREE.InstancedBufferGeometry(); pos: THREE.InstancedBufferAttribute; col: THREE.InstancedBufferAttribute; dir: THREE.InstancedBufferAttribute; n = 0
  constructor(shape: number[], idx: number[], public max: number) {
    this.g.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3)); this.g.setIndex(idx); const a = (k: number) => new THREE.InstancedBufferAttribute(new Float32Array(max * k), k)
    this.pos = a(4); this.col = a(4); this.dir = a(3); this.g.setAttribute('iPos', this.pos); this.g.setAttribute('iCol', this.col); this.g.setAttribute('iDir', this.dir); this.g.instanceCount = 0
  }
  add(x: number, y: number, z: number, on: number, c: THREE.Color, k: number, size: number, dx = 0, dz = 0, kind = 0) { const i = this.n; if (i >= this.max) return; this.pos.setXYZW(i, x, y, z, on); this.col.setXYZW(i, c.r * k, c.g * k, c.b * k, size); this.dir.setXYZ(i, dx, dz, kind); this.n++ }
  done() { this.g.instanceCount = this.n; for (const a of [this.pos, this.col, this.dir]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true } }
}
const QUAD: [number[], number[]] = [[-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]]
const strip = (nx: number, ny: number, z = 0, base = 0): [number[], number[]] => { const p: number[] = [], id: number[] = [], w = nx + 1; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push((i / nx) * 2 - 1, j / ny, z); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * w + i; id.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) } return [p, id] }

const phase = (x: number, z: number) => new Rng(Math.floor(x * 53 + z * 197)).next() * (1 - SWITCH)

/** Reads the finished world once and builds the light map, glows and reflections. Call after world.build(). */
export function installNightLight(scene: THREE.Scene, world: World): NightLight {
  const group = new THREE.Group(); group.name = 'nightlight'
  const st = strip(2, 15), b0 = strip(8, 8), b1 = strip(4, 1, 1, b0[0].length / 3), halos = new Lights(...QUAD, 2400), streaks = new Lights(st[0], st[1], 2000), beams = new Lights([...b0[0], ...b1[0]], [...b0[1], ...b1[1]], 60), carHalo = new Lights(...QUAD, 180), carStreak = new Lights(st[0], st[1], 60)
  const hm = haloMat(), sm = streakMat(), show = (l: Lights, m: THREE.Material, order: number) => { const x = new THREE.Mesh(l.g, m); x.frustumCulled = false; x.renderOrder = order; group.add(x); return x }
  const wetA = show(streaks, sm, 3), wetB = show(carStreak, sm, 3), beam = show(beams, beamMat(), 4), glowA = show(halos, hm, 5), glowB = show(carHalo, hm, 5), far = farLights(world); if (far) group.add(far)
  scene.add(group)

  let count = -1, box: Box = { x0: 0, z0: 0, w: 1, h: 1 }
  const out: NightLight = { update, bake, uniforms: U, ms: 0, stats: '' }

  function bake() {
    const t0 = performance.now(), lamps = world.lamps; count = lamps.length; scene.updateMatrixWorld()
    const X = lamps.map(l => l.x), Z = lamps.map(l => l.z), pad = 44, x0 = Math.floor((X.length ? Math.min(...X) : -300) - pad), x1 = (X.length ? Math.max(...X) : 200) + pad, z0 = Math.floor((Z.length ? Math.min(...Z) : -120) - pad), z1 = (Z.length ? Math.max(...Z) : 150) + pad
    const cell = Math.max(CELL, (x1 - x0) / MAX, (z1 - z0) / MAX), w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell), n = w * h, wall = new Uint8Array(n), gnd = new Float32Array(n), surf = new Float32Array(n), wet = new Float32Array(n)
    box = { x0, z0, w: w * cell, h: h * cell }; const at = (x: number, z: number) => { const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i }
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const x = x0 + (i + .5) * cell, z = z0 + (j + .5) * cell; surf[k] = gnd[k] = world.h(x, z); if (world.inside(x, z)) wall[k] = 1 }
    const meshes: THREE.Mesh[] = []; scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && m.geometry.attributes.position?.array.length /* gone to the graphics card */) meshes.push(m) })
    // the real road and pavement surface: height for the reflections, and what gets wet
    const M = world.mats as unknown as Record<string, THREE.MeshStandardMaterial>, soak = new Map<THREE.Material, number>(); for (const k of Object.keys(M)) { if (/asphalt|road/i.test(k)) soak.set(M[k], 1); else if (/paving|walk|kerb|brick/i.test(k)) soak.set(M[k], .8) }
    for (const m of meshes) { const s = soak.get(m.material as THREE.Material); if (s) raster(m, (k, y) => { if (y >= surf[k] - .02) { surf[k] = Math.max(surf[k], y); wet[k] = s } }) }
    function raster(m: THREE.Mesh, hit: (k: number, y: number) => void) {
      const p = m.geometry.attributes.position, ix = m.geometry.index, c = ix ? ix.count : p.count, A = v3(), B = v3(), C = v3()
      for (let i = 0; i < c; i += 3) {
        const g = (v: THREE.Vector3, q: number) => v.fromBufferAttribute(p, ix ? ix.getX(i + q) : i + q).applyMatrix4(m.matrixWorld); g(A, 0); g(B, 1); g(C, 2)
        const d = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z); if (Math.abs(d) < 1e-3) continue
        const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x, C.x) - x0) / cell)), i1 = Math.min(w - 1, Math.floor((Math.max(A.x, B.x, C.x) - x0) / cell)), j0 = Math.max(0, Math.floor((Math.min(A.z, B.z, C.z) - z0) / cell)), j1 = Math.min(h - 1, Math.floor((Math.max(A.z, B.z, C.z) - z0) / cell))
        for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const x = x0 + (q + .5) * cell, z = z0 + (j + .5) * cell, u = ((B.z - C.z) * (x - C.x) + (C.x - B.x) * (z - C.z)) / d, v = ((C.z - A.z) * (x - C.x) + (A.x - C.x) * (z - C.z)) / d; if (u > -.02 && v > -.02 && u + v < 1.02) hit(j * w + q, u * A.y + v * B.y + (1 - u - v) * C.y) }
      }
    }
    // lamps: sum of all pools, with buildings throwing soft shadows
    const sum = new Float32Array(n * 3), side = new Float32Array(n * 4), hy = new Float32Array(n), hw = new Float32Array(n), ph = new Float32Array(n), c = new THREE.Color()
    halos.n = streaks.n = 0
    // reflections: lights that hang close together (twin globes, strings of bulbs) share one strip
    const wetGroups = new Map<string, { x: number; y: number; z: number; f: number; k: number; n: number; r: number; g: number; b: number; nx: number; nz: number; kind: number }>()
    const mirror = (x: number, y: number, z: number, f: number, c: THREE.Color, k: number, nx = 0, nz = 0, kind = 0) => { const id = `${kind}|${Math.floor(x / 5.5)}|${Math.floor(z / 5.5)}|${kind ? Math.round(Math.atan2(nz, nx) * 1.3) : Math.round((y - world.h(x, z)) / 1.6)}`, q = wetGroups.get(id); if (!q) { wetGroups.set(id, { x, y, z, f, k, n: 1, r: c.r, g: c.g, b: c.b, nx, nz, kind }); return } const t = 1 / ++q.n; q.x += (x - q.x) * t; q.y += (y - q.y) * t; q.z += (z - q.z) * t; q.r += (c.r - q.r) * t; q.g += (c.g - q.g) * t; q.b += (c.b - q.b) * t; q.k = Math.min(q.k + k * .35, Math.max(q.k, k) * 1.7) }
    for (const L of lamps) {
      const k0 = at(L.x, L.z), g0 = k0 < 0 ? world.h(L.x, L.z) : gnd[k0], H = clamp(L.y - g0, 1, 16), f = phase(L.x, L.z), r = new Rng(Math.floor(L.x * 31 + L.z * 71))
      // three sorts by height: street lamps, garden globes, and the small bulb above a front door
      const door = H < 3.1, garden = !door && H < 4.4, R = door ? 9 : clamp(H * 4.7, 14, 34), str = r.range(.86, 1.12) * (door ? .32 : garden ? .72 : 1); c.copy(WARM).lerp(PALE, door ? r.range(0, .5) : garden ? r.range(.5, 1) : r.range(0, .7)); const m = Math.max(c.r, c.g, c.b); c.multiplyScalar(1 / m)
      halos.add(L.x, L.y, L.z, f, c, door ? .5 : garden ? .62 : 1, door ? .42 : garden ? .75 : 1.25); mirror(L.x, L.y, L.z, f, c, .62 * str)
      const i0 = Math.max(0, Math.floor((L.x - R - x0) / cell)), i1 = Math.min(w - 1, Math.ceil((L.x + R - x0) / cell)), j0 = Math.max(0, Math.floor((L.z - R - z0) / cell)), j1 = Math.min(h - 1, Math.ceil((L.z + R - z0) / cell)), li = (L.x - x0) / cell, lj = (L.z - z0) / cell
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = L.x - (x0 + (i + .5) * cell), dz = L.z - (z0 + (j + .5) * cell), d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const k = j * w + i, dy = Math.max(L.y - surf[k], .6), win = 1 - (d2 * d2) / (R * R * R * R)
        const e0 = str * win * win * Math.pow((H * H) / (d2 + dy * dy), 1.15) / H; if (e0 * dy < .002 && e0 * Math.sqrt(d2) < .002) continue
        const di = i + .5 - li, dj = j + .5 - lj, len = Math.hypot(di, dj), steps = Math.ceil(len); let block = 0; for (let s = 1; s < steps; s++) { const t = s / steps; block += wall[Math.floor(lj + dj * t) * w + Math.floor(li + di * t)] | 0 } const T = Math.exp(-block * cell * .75), e = e0 * T; if (e * H < .002) continue
        const u = e * dy; sum[k * 3] += u * c.r; sum[k * 3 + 1] += u * c.g; sum[k * 3 + 2] += u * c.b; if (dx > 0) side[k * 4] += e * dx; else side[k * 4 + 1] -= e * dx; if (dz > 0) side[k * 4 + 2] += e * dz; else side[k * 4 + 3] -= e * dz
        const q = (u + e * Math.sqrt(d2) * .3) ** 2; hw[k] += q; hy[k] += q * L.y; ph[k] += q * f
      }
    }
    // shop fronts, signs, lit windows and the wheel
    const sp = new Float32Array(n * 3), sy = new Float32Array(n), sw = new Float32Array(n), em = emitters(world, meshes, at, wall)
    for (const e of em) {
      const g0 = world.h(e.x, e.z), hs = clamp(e.y - g0, .5, 30), big = hs > 7, R = big ? 26 : 9.5, i0 = Math.max(0, Math.floor((e.x - R - x0) / cell)), i1 = Math.min(w - 1, Math.ceil((e.x + R - x0) / cell)), j0 = Math.max(0, Math.floor((e.z - R - z0) / cell)), j1 = Math.min(h - 1, Math.ceil((e.z + R - z0) / cell)), omni = !e.nx && !e.nz
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = x0 + (i + .5) * cell - e.x, dz = z0 + (j + .5) * cell - e.z, d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const k = j * w + i, r2 = d2 + hs * hs, r = Math.sqrt(r2), front = omni ? .7 : (dx * e.nx + dz * e.nz + .35) / r, win = (1 - d2 / (R * R)) ** 2
        const s = e.a * win * (front > 0 ? .15 + .85 * front : .15 * Math.exp(front * 4)) * (hs / r) / (r2 + (big ? 0 : 1.1)); if (s < .002) continue; sp[k * 3] += s * e.r; sp[k * 3 + 1] += s * e.g; sp[k * 3 + 2] += s * e.b; sw[k] += s; sy[k] += s * e.y
      }
      if (!big && e.a > .9 && !omni) { c.setRGB(e.r, e.g, e.b); mirror(e.x, e.y, e.z, 1, c, Math.min(e.a, 5) * .19 / Math.max(hs * hs, .8), e.nx, e.nz, 1) }
    }
    const wp = world.wheel.position; if (wp.lengthSq() > 1) { halos.add(wp.x, wp.y, wp.z, 1, c.set('#ff9fb4'), .16, 24, 0, 0, 1) }
    for (const q of wetGroups.values()) streaks.add(q.x, q.y, q.z, q.f, c.setRGB(q.r, q.g, q.b), q.k, 1, q.nx, q.nz, q.kind)
    halos.done(); streaks.done()
    // pack into half floats
    const data = new Uint16Array(n * 4 * LAYERS), hf = THREE.DataUtils.toHalfFloat, put = (l: number, k: number, a: number, b: number, d: number, e: number) => { const o = (l * n + k) * 4; if (a) data[o] = hf(a); if (b) data[o + 1] = hf(b); if (d) data[o + 2] = hf(d); if (e) data[o + 3] = hf(e) }
    const soft = (a: Float32Array, i: number) => 1.7 * (1 - Math.exp(-a[i] / 1.7)) // many shops side by side must not burn out the pavement
    for (let k = 0; k < n; k++) { const q = hw[k]; put(0, k, sum[k * 3], sum[k * 3 + 1], sum[k * 3 + 2], q > 1e-9 ? hy[k] / q : gnd[k] + 6); put(1, k, side[k * 4], side[k * 4 + 1], side[k * 4 + 2], side[k * 4 + 3]); put(2, k, surf[k], q > 1e-9 ? ph[k] / q : .5, wall[k], wet[k]); put(3, k, soft(sp, k * 3), soft(sp, k * 3 + 1), soft(sp, k * 3 + 2), sw[k] > 1e-6 ? sy[k] / sw[k] : gnd[k] + 2) }
    const tex = new THREE.DataArrayTexture(data, w, h, LAYERS); tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; tex.onUpdate = () => { tex.image.data = null as unknown as Uint16Array<ArrayBuffer>; tex.onUpdate = null } /* the graphics card has it now */; U.nlMap.value.dispose(); U.nlMap.value = tex; U.nlBox.value.set(x0, z0, 1 / box.w, 1 / box.h)
    out.ms = Math.round(performance.now() - t0); out.stats = `${lamps.length} lampu, ${em.length} sumber toko, ${streaks.n} pantulan, peta ${w}x${h}, ${out.ms} ms`
  }

  // vehicles are found by their materials, so this keeps working when traffic code changes
  type Ride = { o: THREE.Object3D; y: number; z: number; w: number; x0: number; z0: number; moved: number; bike: boolean; heads: THREE.Mesh[]; /** a motorbike with lamps of its own */ sendiri?: ReturnType<typeof letakLampu> }
  const rides = new Map<THREE.Object3D, Ride>(), white = new THREE.Color('#ffe9c4'), red = new THREE.Color('#ff2a16'), dark = vmat.head.clone(), P = v3(), F = v3(); dark.emissiveIntensity = .03; let scanT = 0, clock = 0
  function scan() {
    const seen = new Set<THREE.Material>(), live = new Set<THREE.Object3D>(), lamp = world.mats.lamp as THREE.Material
    scene.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (!seen.has(x)) { seen.add(x); patch(x, x === lamp ? 'lens' : x === world.bulbs ? 'bulb' : undefined) }
      if ((m as THREE.InstancedMesh).isInstancedMesh || !m.parent) return; const head = m.material === vmat.head || m.material === dark, bike = m.material === vmat.bike; if (!head && !bike) return
      const g = m.parent; let r = rides.get(g); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; if (bike && b.max.z - b.min.z < 1.2) return // a wheel, not the scooter
      live.add(g); if (!r) { r = { o: g, y: bike ? 1 : (b.min.y + b.max.y) / 2, z: bike ? .47 : b.max.z, w: bike ? 0 : (b.max.x - b.min.x) * .4, x0: g.position.x, z0: g.position.z, moved: -99, bike, heads: [] }; rides.set(g, r) } if (bike && (r.sendiri = letakLampu(m.geometry))) { r.y = r.sendiri.y; r.z = r.sendiri.z }
      if (head && !r.heads.includes(m)) r.heads.push(m)
    })
    for (const k of rides.keys()) if (!live.has(k)) rides.delete(k)
  }
  function cars(dt: number, eye: THREE.Vector3, dark01: number) {
    beams.n = carHalo.n = carStreak.n = 0; if (U.nlOn.value.w > .01) for (const r of rides.values()) {
      const e = r.o.matrixWorld.elements, x = e[12], z = e[14]; if (dt > 0 && Math.hypot(x - r.x0, z - r.z0) > .2 * dt) r.moved = clock; r.x0 = x; r.z0 = z
      const on = clock - r.moved < 40 && r.o.visible, mat = on ? vmat.head : dark; for (const h of r.heads) if (h.material !== mat) h.material = mat
      if (!on || Math.hypot(x - eye.x, z - eye.z) > 260) continue; F.set(e[8], e[9], e[10]).normalize(); const L = Math.hypot(F.x, F.z) || 1, dx = F.x / L, dz = F.z / L; P.set(0, r.y, r.z + .05).applyMatrix4(r.o.matrixWorld)
      if (!r.sendiri?.mati) { beams.add(P.x, P.y, P.z, dark01, white, 1, r.w ? 1 : 0, dx, dz); carStreak.add(P.x, P.y, P.z, 1, white, 5, 1, dx, dz, 2); for (const s of r.w ? [-1, 1] : [0]) { carHalo.add(P.x + dz * s * r.w, P.y, P.z - dx * s * r.w, 1, white, 1.1, .7, dx, dz, 2) } }
      P.set(0, r.sendiri?.ty ?? (r.bike ? .66 : r.y), r.sendiri?.tz ?? (r.bike ? -.95 : -r.z)).applyMatrix4(r.o.matrixWorld); for (const s of r.w ? [-1, 1] : [0]) carHalo.add(P.x + dz * s * r.w, P.y, P.z - dx * s * r.w, 1, red, .3, .4, -dx, -dz, 2)
    }
    for (const l of [beams, carHalo, carStreak]) l.done()
  }

  function update(s: NightState) {
    clock += s.dt; if (world.lamps.length !== count) bake(); if ((scanT -= s.dt) <= 0) { scan(); scanT = 1 }
    const T = s.time, on = T >= 12 ? (T - ON) / ON_LEN : 9, off = T < 12 ? (T - OFF) / OFF_LEN : -1, late = 1 - .45 * smooth(22.4, 23.8, T >= 12 ? T : T + 24), shop = Math.max(smooth(17.1, 18.4, T) + 1 - smooth(5, 6, T), s.rain * .45)
    U.nlOn.value.set(on, off, shop * late * 1.25, on > 0 && off < 1 ? 3.6 : 0); U.nlMist.value.set(s.mist, clock, s.wet, s.fog); U.nlSunD.value.copy(s.sunDir); U.nlSunC.value.copy(s.glow)
    const dark = U.nlOn.value.w > 0; glowA.visible = shop > .02 || dark; glowB.visible = beam.visible = dark; wetA.visible = glowA.visible && s.wet > .03; wetB.visible = dark && s.wet > .03; if (far) far.visible = dark; { const m = world.wheel.matrixWorld.elements, L = Math.hypot(m[8], m[10]) || 1, x = m[10] / L, z = -m[8] / L; U.nlWheelX.value.set(x, z); U.nlWheel.value.set(m[12], m[13], m[14], Math.atan2(m[1], m[0] * x + m[2] * z)) }
    cars(s.dt, s.eye, s.night)
  }
  scene.addEventListener('childadded', () => (scanT = 0)); bake(); scan(); return out
}

/** Finds what glows in the finished town: open shops, light boxes and street-level windows. Close pieces are merged. */
function emitters(world: World, meshes: THREE.Mesh[], at: (x: number, z: number) => number, wall: Uint8Array) {
  const M = world.mats as Record<string, THREE.MeshStandardMaterial>, kinds = new Map<THREE.Material, { k: number; c: THREE.Color; img?: ImageData }>([[M.goods, { k: 1, c: new THREE.Color('#ffd092') }], ...(M.room ? [[M.room, { k: 1, c: new THREE.Color('#ffd9a0') }] as [THREE.Material, { k: number; c: THREE.Color }]] : []), [M.signLit, { k: 1.5, c: new THREE.Color('#ffffff') }], [M.glassLit, { k: .42, c: new THREE.Color('#ffb765') }]])
  { const s = kinds.get(M.signLit)!, im = M.signLit.emissiveMap?.image as HTMLCanvasElement | undefined; if (im?.width) { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, 32, 128); s.img = x.getImageData(0, 0, 32, 128) } }
  const map = new Map<string, Emitter>(), A = v3(), B = v3(), C = v3(), N = v3(), col = new THREE.Color()
  for (const m of meshes) {
    const q = kinds.get(m.material as THREE.Material); if (!q) continue; const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv, ix = m.geometry.index, n = ix ? ix.count : p.count
    for (let i = 0; i < n; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; A.fromBufferAttribute(p, a).applyMatrix4(m.matrixWorld); B.fromBufferAttribute(p, b).applyMatrix4(m.matrixWorld); C.fromBufferAttribute(p, c).applyMatrix4(m.matrixWorld)
      N.copy(B).sub(A).cross(C.sub(A)); const area = N.length() / 2; if (!(area >= .02)) continue; N.divideScalar(area * 2); if (Math.abs(N.y) > .6) continue; C.add(A); const x = (A.x + B.x + C.x) / 3, y = (A.y + B.y + C.y) / 3, z = (A.z + B.z + C.z) / 3; if (y - world.h(x, z) > 6) continue
      col.copy(q.c); if (q.img && uv) { const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3, w = 1 - (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3, o = (clamp(Math.floor(w * 128), 0, 127) * 32 + clamp(Math.floor(u * 32), 0, 31)) * 4; col.setRGB(q.img.data[o] / 255, q.img.data[o + 1] / 255, q.img.data[o + 2] / 255, THREE.SRGBColorSpace); const t = Math.max(col.r, col.g, col.b, .05); col.multiplyScalar(lerp(1, 1 / t, .6)) }
      const dir = Math.round((Math.atan2(N.z, N.x) / 6.2832) * 8), key = `${Math.floor(x / 2.4)}|${Math.floor(z / 2.4)}|${dir}|${q.k}`, w = area * q.k; let e = map.get(key); if (!e) map.set(key, (e = { x: 0, y: 0, z: 0, nx: 0, nz: 0, a: 0, r: 0, g: 0, b: 0 })); e.a += w; e.x += x * w; e.y += y * w; e.z += z * w; e.nx += N.x * w; e.nz += N.z * w; e.r += col.r * w; e.g += col.g * w; e.b += col.b * w
    }
  }
  const list: Emitter[] = []
  for (const e of map.values()) {
    for (const k of ['x', 'y', 'z', 'r', 'g', 'b'] as const) e[k] /= e.a; const L = Math.hypot(e.nx, e.nz) || 1; e.nx /= L; e.nz /= L; e.a = Math.min(e.a, 9); if (e.a < .25) continue
    let t = .1, k = at(e.x + e.nx * t, e.z + e.nz * t); while (t < 4 && k >= 0 && wall[k]) { t += .35; k = at(e.x + e.nx * t, e.z + e.nz * t) } if (t >= 4) continue; e.x += e.nx * (t + .15); e.z += e.nz * (t + .15); list.push(e)
  }
  // the big wheel: coloured light from the lower half of the rim falls on the square
  const w = world.wheel.position; if (w.lengthSq() > 1) { const b = new THREE.Box3().setFromObject(world.wheel), R = clamp((b.max.y - b.min.y) / 2 || 12, 4, 20), cs = ['#ff6f7d', '#ffc466', '#7fe0c0', '#86b8ff', '#ff9ad0']; cs.forEach((h, i) => { const a = Math.PI * (1 + (i + .5) / 5), c = new THREE.Color(h), along = b.max.x - b.min.x > b.max.z - b.min.z; list.push({ x: w.x + (along ? Math.cos(a) * R : 0), y: Math.max(w.y + Math.sin(a) * R, world.h(w.x, w.z) + 7.5), z: w.z + (along ? 0 : Math.cos(a) * R), nx: 0, nz: 0, a: 34, r: c.r, g: c.g, b: c.b }) }) }
  return list
}

/** Village lights, seen from everywhere in town at night: inside the ten kilometres only where people live and on the real ground, outside them scattered over the lower slopes. */
function farLights(world: World) {
  const f = world.map?.far; if (!f?.radii?.length) return null; const r = new Rng(77), p: number[] = [], k: number[] = [], H = (a: number, R: number) => { let i = 0; while (i < f.radii.length - 2 && f.radii[i + 1] < R) i++; const t = clamp((R - f.radii[i]) / (f.radii[i + 1] - f.radii[i])), q = (a / 6.28319) * f.an, j = Math.floor(q), u = q - j, h = (n: number) => lerp(f.h[n * f.an + (j % f.an)], f.h[n * f.an + ((j + 1) % f.an)], u); return lerp(h(i), h(i + 1), t) }
  const R0 = Math.max(f.radii[0], 700), R1 = Math.min(f.radii[f.radii.length - 1], 7500)
  const L = world.region?.land, E = 5000; if (L) for (let i = 0; i < 42000; i++) { const x = r.range(-E, E), z = r.range(-E, E); if (Math.hypot(x, z) > 420 && L.zone(x, z) === 'permukiman') { p.push(x, L.base(x, z) + r.range(3, 7), z); k.push(r.next() * .9, r.range(.5, 1.3), r.next()) } }
  for (let v = 0; v < 120; v++) { const a = r.range(0, 6.28319), R = lerp(R0, R1, r.next() ** 1.2), road = r.range(0, 3.14), n = r.int(5, 26), wide = 60 + R * .07; if (H(a, R) > 760) continue; for (let i = 0; i < n; i++) { const t = r.range(-1, 1) * wide, e = () => (r.next() + r.next() - 1) * wide * .55, x = Math.cos(a) * R + Math.cos(road) * t + e(), z = Math.sin(a) * R + Math.sin(road) * t + e(), A = (Math.atan2(z, x) + 6.28319) % 6.28319, D = Math.hypot(x, z); if (D < R0 || D > R1 || (L && Math.max(Math.abs(x), Math.abs(z)) < E)) continue; p.push(x, H(A, D) + 9, z); k.push(r.next() * .9, r.range(.5, 1.4), r.next()) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 3))
  const m = new THREE.Points(g, additive({ uniforms: U, vertexShader: PARS + 'attribute vec3 k;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=1.7+k.y*1.3;vC=mix(vec3(1.,.62,.28),vec3(.95,.9,.8),step(.74,k.z))*k.y*nlLit(k.x)*(.8+.2*sin(nlMist.y*(1.+k.z*2.)+k.x*40.))*exp(-pow(-mv.z*nlMist.w*.12,2.))' + (L ? '*smoothstep(620.,900.,-mv.z)' : '') + ';}', fragmentShader: `varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*(1.-smoothstep(.1,1.,r))*1.3,1.);${TINY}}` })); m.frustumCulled = false; m.renderOrder = -1; return m
}
