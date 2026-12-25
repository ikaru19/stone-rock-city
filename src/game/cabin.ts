import * as THREE from 'three'
import { Look, Person } from '../people'
import { Actor } from '../cast'
import { casting } from './casting'
import { Car, Model, SPECS, Shell, vmat } from '../vehicles'
import { P2, Rng, V3, clamp, lerp, smooth, v3 } from '../util'
import { Poser, STAND } from './poses'
import { DINAS } from '../dinas-data'
import type { Spot } from './types'

/* ------------------------------------------------------------------ *
 *  A car you can look into. The body from vehicles.ts stays as it is; *
 *  an opened car gets see-through glass, an inside, and people.       *
 *  Car space: left is +x, so the driver (right-hand drive) sits at -x. *
 * ------------------------------------------------------------------ */
/** hz, hy = hips of the driver; rec = how far the seat leans back (degrees); wz, wy = steering wheel seen from the hips; pedal = heels ahead of the hips; rows = hips of the seats behind. */
type Lay = { hz: number; hy: number; rec: number; wz: number; wy: number; tilt: number; r: number; pedal: number; rows: number[]; bench?: boolean; cloth: string; insert: string; card: string; dash: string }
const LAY: Record<string, Lay> = {
  mpv: { hz: .22, hy: .67, rec: 17, wz: .42, wy: .32, tilt: .45, r: .185, pedal: .76, rows: [-.66, -1.33], cloth: '#6d6557', insert: '#8a806d', card: '#7a7160', dash: '#34322f' },
  hatch: { hz: .1, hy: .555, rec: 21, wz: .43, wy: .32, tilt: .42, r: .18, pedal: .8, rows: [-.68], cloth: '#3a3d42', insert: '#7a2f2c', card: '#45484d', dash: '#26282b' },
  sedan: { hz: .06, hy: .49, rec: 25, wz: .44, wy: .325, tilt: .4, r: .185, pedal: .84, rows: [-.72], cloth: '#7b654c', insert: '#94795a', card: '#806a52', dash: '#2c2826' },
  angkot: { hz: .92, hy: .8, rec: 7, wz: .37, wy: .3, tilt: .72, r: .2, pedal: .56, rows: [], bench: true, cloth: '#7b2f35', insert: '#8d3b40', card: '#6d6257', dash: '#3a3734' },
  pickup: { hz: .5, hy: .73, rec: 10, wz: .4, wy: .31, tilt: .55, r: .2, pedal: .68, rows: [], cloth: '#4a4640', insert: '#5d584f', card: '#5a564e', dash: '#2f2e2c' },
}
for (const k in DINAS) LAY[k] = DINAS[k].lay ?? LAY[SPECS[k].like ?? 'mpv']
const SX = .37, HIP = .93, hw = (m: Model) => m.spec.W / 2
/** Hips of the driver in car space. */
export const seatOf = (q: string | Car) => { const l = LAY[typeof q === 'string' ? q : nameOf(q.m)] ?? LAY.mpv; return v3(-SX, l.hy, l.hz) }
/** Shot where they sat: cars whose driver hangs over the wheel, and passengers who do not look up any more. */
export const limp = { cars: new Set<Car>(), people: new Set<Person>() }
const nameOf = (m: Model) => { for (const k in SPECS) if (SPECS[k] === m.spec) return k; return 'mpv' }
const col = (s: string, m = 1) => new THREE.Color(s).multiplyScalar(m), X = v3(1, 0, 0), Y = v3(0, 1, 0), D = Math.PI / 180

/* ---- materials, shared by every opened car ---- */
const U = { uRain: { value: 0 }, uDark: { value: 0 }, uClock: { value: 0 } }
/** Tinted glass: what is behind gets darker, what is in front is reflected at full strength. The windscreen is the clearest, the rear window the darkest. */
const clear = new THREE.MeshStandardMaterial({ color: '#070a0a', roughness: .05, metalness: 0, envMapIntensity: 1.5, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
clear.name = 'cabin-glass'; clear.onBeforeCompile = s => {
  Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vCP; varying vec3 vCN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCP = position; vCN = normal;')
  s.fragmentShader = 'varying vec3 vCP; varying vec3 vCN; uniform float uRain, uDark, uClock;\nfloat cHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float cFront = smoothstep(.2, .55, vCN.z), cBack = smoothstep(.2, .55, -vCN.z); diffuseColor.a = mix(mix(.32, .2, cFront), .5, cBack); float cBead = 0.;
  if (uRain > .02) { // drops sit on the glass, a few run down
    vec2 p = (abs(vCN.x) > .6 ? vCP.zy : vCP.xy); for (int i = 0; i < 2; i++) { float k = i == 0 ? 34. : 63.; vec2 q = p * k; float run = i == 0 ? step(.82, cHash(vec2(floor(q.x), 3.))) : 0.; q.y += run * uClock * (3. + 5. * cHash(vec2(floor(q.x), 9.))); vec2 c = floor(q), f = fract(q) - .5; float h = cHash(c + float(i) * 17.); vec2 o = vec2(fract(h * 7.3), fract(h * 13.7)) - .5; float d = length((f - o * .45) * vec2(1., mix(1., .6, run))); cBead += step(1. - (i == 0 ? .2 : .26) * uRain, h) * smoothstep(.12 + .2 * fract(h * 31.), .07, d) * (.55 + .9 * clamp(f.y - o.y * .45 + .2, 0., .5)); }
    float cNear = smoothstep(11., 3.5, length(vViewPosition)); cBead = cBead * cNear + .045 * uRain * (1. - cNear); diffuseColor.a = min(.8, diffuseColor.a + .07 * uRain); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.42, .47, .5) * cBead * .42 * mix(1., .1, uDark);')
}
clear.customProgramCacheKey = () => 'steenberg-cabin-glass-2'
/** 0 nothing, 1 gauges, 2 screen, 3 warning light. The place in this strip is stored in the uv of each part. */
const strip = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 255, 190, 118, 255, 52, 84, 104, 255, 255, 60, 36, 255]), 4, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t })()
const inside = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, envMapIntensity: .4, emissive: '#fff', emissiveMap: strip, emissiveIntensity: .25 }); inside.name = 'cabin'

/* ---- building the inside once per model ---- */
type Sheets = Record<'paint' | 'trim' | 'glass', THREE.BufferGeometry>
/** The doors of a model: z where they begin and end, and the hinge. 0 is the driver's, 1 the one across, 2 and 3 are behind them. */
export type Door = { side: 1 | -1; z0: number; z1: number; hinge: V3; /** its own faces, `lining` is the inside */ look(): Sheets & { lining: THREE.BufferGeometry } }
type Made = { doors: Door[]; /** the body without some of its doors, one bit each */ bare(mask: number): Sheets & { main: THREE.BufferGeometry }; main: THREE.BufferGeometry; door: THREE.BufferGeometry; wheel: THREE.BufferGeometry; trim: THREE.BufferGeometry; split: Record<'paint' | 'trim' | 'glass', [THREE.BufferGeometry, THREE.BufferGeometry]> | null; ceil: (x: number, z: number, r: number) => number; floor: number; hinge: V3 }
const made = new Map<string, Made>()
const oval = (c: V3, x: V3, y: V3, rx: number, ry: number, n = 12, sq = 3.2) => { const e = 2 / sq; return Array.from({ length: n }, (_, i) => { const t = ((i + .5) / n) * Math.PI * 2, a = Math.cos(t), b = Math.sin(t); return c.clone().addScaledVector(x, Math.sign(a) * Math.pow(Math.abs(a), e) * rx).addScaledVector(y, Math.sign(b) * Math.pow(Math.abs(b), e) * ry) }) }
/** Closed shape with the same outline [z, y] all along x. */
function prism(b: Shell, p: P2[], x0: number, x1: number, c: THREE.Color, deg = 32) { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[1] * r[0] - r[1] * q[0] }); const o = a > 0 ? p : [...p].reverse(); b.part(deg); b.loft([x0, x1].map(x => o.map(([z, y]) => v3(x, y, z))), 'trim', c) }
const block = (b: Shell, x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.Color, taper = 1) => { b.part(20); b.block(v3(x, y, z), X, Y, w, h, d, 'trim', c, taper) }
/** Seat: cushion, back that leans, side bolsters, middle panel, head rest. */
function seat(b: Shell, x: number, y: number, z: number, w: number, rec: number, l: Lay, rest = true, len = .46) {
  const c = col(l.cloth), k = col(l.insert), top = y - .095, r = (rec + 3) * D, d = v3(0, Math.cos(r), -Math.sin(r)), n = v3(0, Math.sin(r), Math.cos(r)), foot = v3(x, y - .1, z).addScaledVector(n, -.165), up = (t: number, o = 0) => foot.clone().addScaledVector(d, t).addScaledVector(n, o), yy = n.clone().negate()
  const cush = (hx: number, dy: number, cc: THREE.Color, m = 1) => { b.part(50); b.loft([[-.16, .82, .05], [-.12, 1, .068], [.1, 1, .07], [len - .16, 1, .076], [len - .1, .95, .06], [len - .075, .8, .03]].map(([q, a, h]) => oval(v3(x, top - .066 + dy + Math.max(0, q) * .06, z + q * m), X, Y, hx * a, h, 12, 3.4)), 'trim', cc) }; cush(w / 2, 0, c); cush(w * .3, .008, k, .94)
  const back = (hx: number, o: number, cc: THREE.Color, h: number) => { b.part(50); b.loft([[-.02, .9, .045], [.04, 1, .062], [.3, 1, .062], [h - .08, .9, .052], [h - .02, .74, .04], [h, .5, .02]].map(([t, a, q]) => oval(up(t, o), X, yy, hx * a, q, 12, 3.2)), 'trim', cc) }; back(w / 2, 0, c, .6); back(w * .29, .008, k, .55)
  if (rest) for (const e of w > .7 ? [-w * .28, w * .28] : [0]) { for (const s of [-.05, .05]) { b.part(40); b.tube(up(.56).add(v3(e + s, 0, 0)), up(.66).add(v3(e + s, 0, 0)), .006, .006, 'trim', col('#8b8f92'), 4) } b.part(50); b.loft([[.62, .8, .03], [.645, 1, .042], [.73, .96, .042], [.765, .7, .024]].map(([t, a, q]) => oval(up(t, -.012).add(v3(e, 0, 0)), X, yy, .125 * a, q, 10, 3)), 'trim', c) }
}
type Piece = { g: THREE.BufferGeometry; glow?: number }
function join(list: Piece[]) {
  const pos: number[] = [], nor: number[] = [], cl: number[] = [], uv: number[] = [], ix: number[] = []
  for (const { g, glow = 0 } of list) { const b = pos.length / 3, n = g.attributes.position.count; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); cl.push(...g.attributes.color.array); for (let i = 0; i < n; i++) uv.push((glow + .5) / 4, .5); for (let i = 0; i < g.index!.count; i++) ix.push(b + g.index!.getX(i)) }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(ix); o.computeBoundingSphere(); return o
}
/** The same corners with only some of the faces. Later additions to the original (dirt, wear) are picked up when a car is opened. */
function part(g: THREE.BufferGeometry, keep: (a: V3, b: V3, c: V3, i: number) => boolean) { const o = new THREE.BufferGeometry(), P = g.attributes.position, I = g.index!, ix: number[] = [], a = v3(), b = v3(), c = v3(); for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)); c.fromBufferAttribute(P, I.getX(i + 2)); if (keep(a, b, c, i)) ix.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)) } o.setIndex(ix); o.userData.from = g; follow(o); return o }
function follow(o: THREE.BufferGeometry) { const g = o.userData.from as THREE.BufferGeometry | undefined; if (g) for (const k in g.attributes) if (o.attributes[k] !== g.attributes[k]) o.setAttribute(k, g.attributes[k]); if (g && !o.boundingSphere) { if (!g.boundingSphere) g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere!.clone() } }

function make(m: Model): Made {
  const name = nameOf(m), old = made.get(name); if (old) return old
  const s = m.spec, l = LAY[name], h = s.L / 2, W = hw(m), [b0, b1, r0, r1] = s.g, hatch = !s.boot && !s.bed, floor = s.sill + .05, xc = W - .085, van = !!s.van, open = name === 'angkot' /* its side door */, zb = -(h - .045 - s.rlb), zBack = s.bed ? b0 + .02 : s.boot ? -1.12 : zb + .06
  const squeeze = (z: number) => 1 - (s.van || s.bed ? .025 : .055) * Math.pow(clamp((Math.abs(z) - h * .3) / (h * .7)), 2), top = (z: number) => { if (s.bed) return s.belt; const t = clamp((b1 - z) / (b1 - (hatch ? zb : b0))); return lerp(s.belt, s.boot ? lerp(s.belt, s.tail, .6) : s.tail, t * t) }
  // the angkot has a closed box behind its side door; it makes way for a real passenger space
  const T = m.trim.attributes.color, boxy = ['#6d6257', '#3b3a38', '#4a4540', '#7b2f35', '#17181a', '#c4c8cb'].map(k => new THREE.Color(k)), inBox = (a: V3, b: V3, c: V3, i: number) => { const e = m.trim.index!.getX(i); return [a, b, c].every(p => p.x > -.3 && p.x < .82 && p.z > -.34 && p.z < .52 && p.y > .3) && boxy.some((q, n) => Math.abs(q.r - T.getX(e)) + Math.abs(q.g - T.getY(e)) + Math.abs(q.b - T.getZ(e)) < .004 && (n < 4 || Math.max(a.x, b.x, c.x) < .68)) }
  const trim = open ? part(m.trim, (a, b, c, i) => !inBox(a, b, c, i)) : m.trim
  // ---- which faces belong to the driver's door
  const zEnd = hatch ? zb : b0, len = b1 - zEnd, bow = (q: number) => Math.max(1, Math.min(3.4, (.8 * len) / Math.max(.01, Math.abs(q)))), la = r1 - .02 - b1, le = r0 + (hatch ? .07 : .03) - zEnd, lean = (z: number) => { const t = clamp((b1 - z) / len); return z + la * Math.pow(1 - t, bow(la)) + le * Math.pow(t, bow(le)) } // where a window post ends at the roof, as in vehicles.ts
  const [g0, g1] = s.gaps, w0 = s.win[0], zMid = (a: V3, b: V3, c: V3) => (a.z + b.z + c.z) / 3, ofDoor = (a: V3, b: V3, c: V3) => { const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = zMid(a, b, c); if (x > -W * .7 || y < s.sill + .07) return false; if (Math.min(a.x, b.x, c.x) < -W - .02) return z < g0 + .3 && z > g1 + .05 && y > s.belt - .3; const t = top(z); if (y < t + .004) return z < g0 - .004 && z > g1 + .004; const f = (y - t) / (s.H - .075 - t); return f < .95 && z < lerp(w0[0] + .015, lean(w0[0] + .014), f) && z > lerp(w0[1] - .015, lean(w0[1] - .014), f) }
  // ---- lining: the back of every outer face around the cabin, so there is never a hole to look through
  const upper = col('#4b4741', .8), lower = col('#232325'), zf = b1 + .05, line = (door: boolean): Piece => {
    const pos: number[] = [], nor: number[] = [], cl: number[] = [], ix: number[] = [], a = v3(), b = v3(), c = v3(), n = v3()
    for (const g of [m.paint, trim]) { const P = g.attributes.position, N = g.attributes.normal, I = g.index!; for (let i = 0; i < I.count; i += 3) {
      const e = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; a.fromBufferAttribute(P, e[0]); b.fromBufferAttribute(P, e[1]); c.fromBufferAttribute(P, e[2]); if (ofDoor(a, b, c) !== door) continue
      if (Math.max(a.z, b.z, c.z) > zf || Math.min(a.z, b.z, c.z) < (s.bed ? b0 - .02 : s.boot ? b0 - .14 : -h - .02) || Math.min(a.y, b.y, c.y) < s.sill - .005 || Math.max(a.y, b.y, c.y) > s.H + .03 || Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x)) > W + .012) continue
      const k = pos.length / 3; for (const [q, j] of [[a, e[0]], [c, e[2]], [b, e[1]]] as [V3, number][]) { n.fromBufferAttribute(N, j).negate(); pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); const u = q.y > top(q.z) + .03 ? upper : lower; cl.push(u.r, u.g, u.b) } ix.push(k, k + 1, k + 2)
    } }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); o.setIndex(ix); return { g: o }
  }
  const b = new Shell(), dr = new Shell(), gauge = new Shell(), screen = new Shell(), red = new Shell(), card = col(l.card, .8), cardLow = col(l.dash), dash = col(l.dash), dark = col('#151618'), steel = col('#8b8f92')
  // ---- floor and doors
  const zFront = b1 - .03, zF = Math.min(h - .3, l.hz + l.pedal + .22); const AR = s.R + .069, xi = W - (van ? .3 : .33), arch = (z: number) => { for (const q of s.bed ? [s.zf] : [s.zf, s.zr]) { const d = Math.abs(z - q) / AR; if (d < 1) return s.sill + (s.R + AR - s.sill) * Math.sqrt(1 - d * d) } return 0 }, rug = col('#1c1c1e')
  prism(b, [[zF, floor - .03], [zF, floor + .16], [zF - .12, floor], [zBack, floor], [zBack, floor - .03]], -xi, xi, rug); { const z0 = s.bed ? zBack : s.zr + AR, z1 = s.zf - AR; for (const sd of [1, -1]) block(b, sd * (xi + xc + .02) / 2, floor - .015, (z0 + z1) / 2, xc + .02 - xi, .03, z1 - z0, rug); if (hatch) for (const sd of [1, -1]) block(b, sd * (xi + xc) / 2, floor - .015, (zBack + s.zr - AR) / 2, xc - xi, .03, Math.max(.02, s.zr - AR - zBack), rug) }
  if (!s.bed) block(b, 0, floor + .04, lerp(l.hz, zBack, .4), .2, .1, l.hz - zBack, col('#1a1a1c'), 1) // tunnel
  const cards = (o: Shell, z0: number, z1: number) => { if (z1 - z0 < .02) return; const n = Math.max(1, Math.round((z1 - z0) / .1)), S = Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n)); o.part(25); o.sheet(S.map(z => { const t = top(z), q = squeeze(z), y0 = Math.max(floor - .02, Math.min(arch(z) + .012, lerp(floor, t, .41))); return [v3(xc * q, y0, z), v3(xc * q, lerp(floor, t, .42), z), v3((xc - .012) * q, lerp(floor, t, .5), z), v3((xc - .012) * q, t - .045, z), v3((xc + .004) * q, t - .02, z), v3((W - .046) * q, t + .004, z)] }), (_i, j) => ({ m: 'trim', c: j < 2 ? cardLow : j < 3 ? dash : card })) }
  const arm = (o: Shell, z: number, y: number) => { o.part(40); o.loft([-.16, -.13, .1, .15].map((q, i) => oval(v3(xc - .035, y, z + q), X, Y, i % 3 ? .04 : .026, i % 3 ? .024 : .014, 8, 3)), 'trim', dash); o.part(30); o.block(v3(xc - .024, y + .13, z + .12), v3(0, 0, 1), Y, .1, .02, .016, 'trim', steel) }
  const zc = s.bed ? b0 + .03 : hatch ? zb + .02 : -1.2
  for (const sd of [1, -1]) {
    const f = b.f.length, fd = dr.f.length, target = sd < 0 ? dr : b; if (open && sd > 0) { cards(b, zc, -.33); cards(b, .505, zFront) } else { cards(b, zc, g1); cards(target, g1, g0); cards(b, g0, zFront) }
    if (!van || sd < 0) arm(target, l.hz + .04, l.hy + .17); else arm(b, l.hz + .04, l.hy + .15); for (const z of l.rows.slice(0, 1)) arm(b, z + .1, l.hy + .2)
    if (sd < 0) { b.mirror(f); dr.mirror(fd) }
  }
  // ---- walls around the wheels, so nobody's feet can be seen through the arches
  for (const z of s.bed ? [s.zf] : [s.zf, s.zr]) for (const sd of [1, -1]) { const n = 12, P = (i: number, x: number) => { const t = (i / n) * Math.PI; return v3(sd * x, s.sill + .004 + (s.R + AR - s.sill) * Math.sin(t), z + AR * Math.cos(t)) }, blk = col('#121213'); b.part(50); for (let i = 0; i < n; i++) { const q = [P(i, xi), P(i + 1, xi), P(i + 1, W - .05), P(i, W - .05)]; if (sd > 0) q.reverse(); b.quad(q[0], q[1], q[2], q[3], 'trim', blk); b.quad(q[3], q[2], q[1], q[0], 'trim', blk) } b.part(20); for (let i = 0; i < n; i++) { const a = P(i, xi), c = P(i + 1, xi), o = v3(sd * xi, s.sill + .004, z); b.tri(o, a, c, 'trim', blk); b.tri(o, c, a, 'trim', blk) } }
  // ---- dashboard: one long shape, a hood over the gauges, a screen in the middle
  const dz = l.hz + l.wz + .13, dy = s.belt + (van ? .0 : .015), xd = xc * squeeze(b1) - .004, fall = Math.min(.3, dy - floor - .3)
  prism(b, [[b1 + .02, dy - .02], [lerp(dz, b1, .55), dy + .012], [dz + .02, dy + .004], [dz, dy - .03], [dz + .015, dy - fall * .55], [dz + .08, dy - fall], [b1 + .02, dy - fall * .8]], -xd, xd, dash, 40)
  prism(b, [[dz + .004, dy - fall * .5], [dz - .006, dy - fall * .48], [dz - .002, dy - .05], [dz + .008, dy - .045]], -xd + .01, xd - .01, card)
  const gy = Math.min(dy + .035, l.hy + l.wy + .1); b.part(45); b.loft([[dz + .15, .5, .3], [dz + .05, .95, .9], [dz - .035, 1, 1], [dz - .04, .92, .86]].map(([z, a, q]) => oval(v3(-SX, gy, z), X, Y, .165 * a, .062 * q, 12, 2.8)).reverse(), 'trim', dark)
  for (const [x, r] of [[-.075, .042], [.075, .042], [0, .024]]) { b.part(40); b.lens(v3(-SX + x, gy - .002, dz - .042), v3(0, .12, -1), r, .003, 'trim', col('#0b0b0c'), 12); gauge.part(20); const n = r > .03 ? 7 : 4; for (let i = 0; i <= n; i++) { const a = lerp(-2.2, 2.2, i / n), q = v3(-SX + x - Math.sin(a) * r * .74, gy + Math.cos(a) * r * .74, dz - .047); gauge.block(q, v3(Math.cos(a), Math.sin(a), 0), v3(-Math.sin(a), Math.cos(a), 0), .004, r * .24, .002, 'trim', col('#cfc6b2')) } gauge.block(v3(-SX + x + r * .2, gy + r * .2, dz - .048), v3(.7, -.7, 0), v3(.7, .7, 0), .004, r * .8, .002, 'trim', col('#d9532c')) }
  red.part(20); red.block(v3(-SX, gy - .036, dz - .044), X, Y, .012, .006, .003, 'trim', col('#401010')); if (!van && !s.bed) { block(b, .02, dy + .03, dz + .02, .24, .13, .02, dark); screen.part(20); screen.block(v3(.02, dy + .03, dz + .008), X, Y, .21, .105, .004, 'trim', col('#2c3d46')); gauge.part(20); for (const [x, y, w, h] of [[-.03, .0, .01, .1], [.02, .018, .1, .006], [.045, -.016, .05, .006]]) gauge.block(v3(.02 + x, dy + .03 + y, dz + .004), X, Y, w, h, .003, 'trim', col('#c9b98c')) } else { block(b, .02, dy - .1, dz - .006, .2, .06, .02, dark); screen.part(20); screen.block(v3(.035, dy - .095, dz - .018), X, Y, .07, .018, .003, 'trim', col('#24343a')) }
  for (const x of [-xd + .07, -.14, .18, xd - .07]) { block(b, x, dy - .085, dz - .008, .1, .05, .014, dark); for (const o of [-.012, .004]) block(b, x, dy - .085 + o, dz - .016, .09, .004, .006, col('#3c3e41')) } block(b, SX, dy - fall * .62, dz - .004, .34, .006, .01, dark)
  // little things people keep on the dashboard
  if (name === 'mpv') { block(b, .3, dy + .05, dz + .15, .2, .075, .11, col('#4f8f86')); block(b, .3, dy + .09, dz + .15, .08, .03, .03, col('#f1efe6')) } if (van) { block(b, .22, dy + .022, dz + .1, .3, .02, .12, col('#d9b04a')); block(b, .26, dy + .036, dz + .1, .2, .014, .11, col('#c9432f')) } if (s.bed) block(b, .16, dy + .02, dz + .14, .2, .012, .15, col('#e6e2d2'))
  // column, stalks, gear lever, hand brake, pedals
  const wc = v3(-SX, l.hy + l.wy, l.hz + l.wz), wn = v3(0, Math.sin(l.tilt), -Math.cos(l.tilt)); b.part(45); b.tube(wc.clone().addScaledVector(wn, -.03), wc.clone().addScaledVector(wn, -.24), .036, .048, 'trim', dark, 8); for (const x of [-1, 1]) { b.part(30); b.tube(wc.clone().addScaledVector(wn, -.055), wc.clone().addScaledVector(wn, -.05).add(v3(x * .15, .03, 0)), .008, .006, 'trim', dark, 5) }
  const gz = l.hz + .3, gyy = van || s.bed ? floor + .02 : floor + .16; if (!van && !s.bed) prism(b, [[dz + .06, floor], [dz + .03, dy - fall + .04], [gz + .12, gyy + .06], [gz - .1, gyy], [l.hz - .22, gyy], [l.hz - .24, floor]], -.095, .095, dash); b.part(40); b.tube(v3(van ? -.08 : 0, gyy, gz + .03), v3(van ? -.1 : -.01, l.hy + .05, gz - .02), .011, .008, 'trim', steel, 6); b.part(50); b.lens(v3(van ? -.1 : -.01, l.hy + .06, gz - .02), Y, .026, .03, 'trim', dark, 8)
  for (const [x, w] of [[-SX - .1, .05], [-SX + .02, .07], [-SX + .13, .06]]) { b.part(20); b.block(v3(x, floor + .13, l.hz + l.pedal + .14), X, v3(0, .8, .6), w, .075, .014, 'trim', dark) }
  // seats
  const row = (z: number, rec: number, y: number) => { const w = xc * 2 * squeeze(z) - .06; seat(b, 0, y, z, w, rec, l, true, .44) }
  if (van || s.bed) { seat(b, -SX, l.hy, l.hz, .44, l.rec, l, false, .4); seat(b, .3, l.hy, l.hz, .7, l.rec, l, false, .4) } else for (const x of [-SX, SX]) seat(b, x, l.hy, l.hz, .5, l.rec, l)
  for (const z of l.rows) row(z, l.rec + 3, l.hy + .02)
  if (l.bench) { // two long benches facing each other, a rail along the roof, the partition behind the driver
    const B = (x: number, z0: number, z1: number) => { const o = Math.sign(x), c = col(l.cloth), n = (z1 - z0) / 2, z = (z0 + z1) / 2, y = l.hy - .24; b.part(40); b.loft([-n, -n + .03, n - .03, n].map((q, i) => oval(v3(x - o * .02, y, z + q), X, Y, i % 3 ? .19 : .17, i % 3 ? .055 : .035, 10, 3.4)), 'trim', c); block(b, x - o * .1, (floor + y - .05) / 2, z, .03, y - .05 - floor, n * 2 - .02, col('#2b2927')); b.part(40); b.loft([-n, -n + .03, n - .03, n].map((q, i) => oval(v3(o * (xc - .035), y + .3, z + q), X, Y, .03, i % 3 ? .15 : .13, 10, 3.4)), 'trim', c) }
    B(-.51, -1.5, .47); B(.51, -1.5, -.36); block(b, -.36, l.hy - .02, l.hz - .33, .66, .56, .03, card); block(b, .3, l.hy - .1, l.hz - .33, .62, .4, .03, card); for (const x of [-.3, .3]) { b.part(40); b.tube(v3(x, s.H - .13, .45), v3(x, s.H - .13, -1.45), .012, .012, 'trim', steel, 6) } b.part(40); b.tube(v3(.6, floor, .46), v3(.62, s.H - .16, .42), .014, .014, 'trim', steel, 6)
  }
  if (name === 'ambulans') { // behind the driver: a wall with a hatch, a stretcher, a bench for whoever comes along, a cupboard and a bottle
    block(b, 0, l.hy + .02, l.hz - .36, xc * 2 - .1, .72, .03, card); const e = col('#e9ecea'), m = col('#4f8590'); block(b, .42, floor + .46, -.95, .56, .09, 1.85, m); block(b, .42, floor + .53, -1.72, .4, .07, .26, e); block(b, .42, floor + .4, -.95, .6, .03, 1.9, steel); for (const z of [-1.7, -.2]) for (const x of [.2, .64]) block(b, x, floor + .2, z, .04, .4, .04, steel); block(b, -.52, floor + .36, -1, .4, .08, 1.4, m); block(b, -.6, floor + .16, -1, .22, .32, 1.36, card); block(b, -.62, s.belt + .42, -1.1, .3, .42, 1.3, e); b.part(45); b.tube(v3(.66, floor + .05, .2), v3(.66, floor + .75, .2), .07, .07, 'trim', col('#e9ecea'), 9) }
  if (s.bed) prism(b, [[b0 + .01, floor], [b0 + .01, s.belt + .02], [b0 + .05, s.belt], [b0 + .06, floor]], -xc, xc, card)
  if (s.boot) { const z = l.rows[0] - .33; prism(b, [[z, l.hy + .3], [z, s.belt + .015], [b0 - .02, s.tail - .0], [b0 - .02, l.hy + .3]], -xc, xc, col('#2a2725')); block(b, .3, s.belt + .05, z - .16, .2, .07, .1, col('#c9b48a')) } else if (name === 'hatch') prism(b, [[-1.02, s.belt - .04], [-1.02, s.belt - .02], [zb - .05, s.belt], [zb - .05, s.belt - .03]], -xc, xc, dark)
  // ---- overhead: mirror with a small charm, visors, grab handles; everything hangs from the measured roof
  const ceil = roof(m, trim), yv = ceil(0, r1 - .03, .05) - .02, glassAt = (y: number) => lerp(b1, r1, clamp((y - s.belt) / (s.H - .06 - s.belt))), mz = Math.min(r1 + .07, glassAt(yv - .04) - .05); block(b, 0, yv - .075, mz, .2, .055, .02, dark); b.part(20); b.block(v3(0, yv - .075, mz - .012), X, Y, .18, .042, .003, 'trim', col('#8fa0a6')); b.part(30); b.tube(v3(0, yv - .05, mz), v3(0, ceil(0, mz - .05, .015) - .004, mz - .05), .007, .007, 'trim', dark, 4); b.part(30); b.tube(v3(0, yv - .1, mz), v3(0, yv - .16, mz), .0025, .0025, 'trim', col('#c9432f'), 4); block(b, 0, yv - .175, mz, .026, .034, .012, col('#d9b04a'))
  for (const x of [-SX, SX]) { const y = Math.min(ceil(x, r1 - .08, .1), ceil(x, r1 - .02, .06)) - .012; b.part(20); b.block(v3(x, y - .012, r1 - .08), X, v3(0, .25, .97).normalize(), .34, .13, .014, 'trim', col('#5a554d')) }
  // ---- steering wheel, drawn around its own middle, looking at the driver
  const wh = new Shell(), R = l.r, rr = .0145, N = 28, ex = X, ey = v3(0, Math.cos(l.tilt), Math.sin(l.tilt)); void ey; const ringAt = (i: number) => { const a = (i / N) * Math.PI * 2, d = v3(Math.sin(a), Math.cos(a), 0); return Array.from({ length: 7 }, (_, j) => { const t = (j / 7) * Math.PI * 2; return d.clone().multiplyScalar(R + Math.cos(t) * rr).add(v3(0, 0, Math.sin(t) * rr)) }) }; void ex
  wh.part(60); for (let i = 0; i < N; i++) { const p = ringAt(i), q = ringAt(i + 1); for (let j = 0; j < 7; j++) { const k = (j + 1) % 7; wh.quad(p[j], q[j], q[k], p[k], 'trim', col('#1b1b1d')) } }
  wh.part(45); wh.loft([[.03, .7], [.0, 1], [-.02, .96], [-.032, .6]].map(([z, a]) => oval(v3(0, -.005, z), X, Y, .062 * a, .052 * a, 10, 2.6)).reverse(), 'trim', col('#232427')); for (const a of van ? [1.2, -1.2, Math.PI] : [1.45, -1.45, Math.PI]) { wh.part(20); const d = v3(Math.sin(a), Math.cos(a), 0); wh.block(d.clone().multiplyScalar(R * .62), v3(d.y, -d.x, 0), d, .034, R * .74, .014, 'trim', col(van ? '#3a3b3d' : '#4b4d50')) }
  const g = (q: Shell) => q.build(1, 1, 1).trim?.geo(), list: Piece[] = [line(false), { g: g(b)! }]; for (const [q, n] of [[gauge, 1], [screen, 2], [red, 3]] as const) { const e = g(q); if (e) list.push({ g: e, glow: n }) }
  const splitOf = (q: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry] => [part(q, (a, c, d) => !ofDoor(a, c, d)), part(q, (a, c, d) => ofDoor(a, c, d))]
  // ---- the other doors are cut out only when somebody breaks them: the same faces, and what is behind them on the inside
  const main = join(list), lining = join([line(true), { g: g(dr)! }]), split = { paint: splitOf(m.paint), trim: splitOf(trim), glass: splitOf(m.glass) }, blk = col('#121213'), tone = main.attributes.color, arched = (i: number) => { const e = main.index!.getX(i); return Math.abs(tone.getX(e) - blk.r) + Math.abs(tone.getY(e) - blk.g) + Math.abs(tone.getZ(e) - blk.b) < .003 }
  const doors = (van || s.bed ? [0, 1] : [0, 1, 2, 3]).map((i): Door & { mine: typeof ofDoor } => {
    const side = i % 2 ? 1 : -1, n = i >> 1, z0 = s.gaps[n], z1 = s.gaps[n + 1], w = s.win[n]; let own: (Sheets & { lining: THREE.BufferGeometry }) | null = null
    const mine: typeof ofDoor = i ? (a, b, c) => { const x = side * (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = zMid(a, b, c); if (x < W * .7 || y < s.sill + .07) return false; if (Math.max(side * a.x, side * b.x, side * c.x) > W + .02) return z < z0 + (n ? -.02 : .3) && z > z1 + .05 && y > s.belt - .3; const t = top(z); if (y < t + .004) return z < z0 - .004 && z > z1 + .004; const f = (y - t) / (s.H - .075 - t); return f < .95 && z < lerp(w[0] + .015, lean(w[0] + .014), f) && z > lerp(w[1] - .015, lean(w[1] - .014), f) } : ofDoor
    return { side, z0, z1, hinge: v3(side * (W * squeeze(z0) - .02), 0, z0), mine, look: () => (own ??= i ? { paint: part(m.paint, mine), trim: part(trim, mine), glass: part(m.glass, mine), lining: part(main, (a, b, c, e) => mine(a, b, c) && !arched(e)) } : { paint: split.paint[1], trim: split.trim[1], glass: split.glass[1], lining }) } })
  const cuts = new Map<number, Sheets & { main: THREE.BufferGeometry }>(), bare = (mask: number) => { let q = cuts.get(mask); if (q) return q; const L = doors.filter((_, i) => mask >> i & 1), keep = (a: V3, b: V3, c: V3) => !L.some(d => d.mine(a, b, c)); q = mask > 1 ? { paint: part(m.paint, keep), trim: part(trim, keep), glass: part(m.glass, keep), main: part(main, (a, b, c, i) => keep(a, b, c) || arched(i)) } : mask ? { paint: split.paint[0], trim: split.trim[0], glass: split.glass[0], main } : { paint: m.paint, trim, glass: m.glass, main }; cuts.set(mask, q); return q }
  const o: Made = { doors, bare, main, door: lining, wheel: join([{ g: g(wh)! }]), trim, split, ceil, floor, hinge: v3(-W * squeeze(g0) + .02, 0, g0) }
  made.set(name, o); return o
}
export const doorsOf = (m: Model): readonly Door[] => make(m).doors
/** A door that has been hit too often: how far it hangs open (as in Cabin.door), how far it sags in radians, or gone. Smash.ts decides, this file only draws it, whoever sits in the car and whether or not one can look inside. */
export type Leaf = { gone: boolean; open: number; sag: number }
const broken = new Map<Car, (Leaf | null)[]>(), husks = new Map<Car, () => void>(), sheets = new Map<Car, THREE.Mesh[]>()
export const leafOf = (car: Car, i: number) => broken.get(car)?.[i] ?? null
/** No driver's door any more: nothing to open, nothing to slam. */
export const doorless = (car: Car | undefined) => !!car && !!broken.get(car)?.[0]?.gone
/** Call it again after changing the Leaf. */
export function setLeaf(car: Car, i: number, l: Leaf) { let b = broken.get(car); if (!b) broken.set(car, (b = [null, null, null, null])); b[i] = l; const c = open.get(car); if (c) c.fit(); else openCabin(car, { empty: true }).close() }
/** Doors as good as new. */
export function healDoors(car: Car) { if (!broken.delete(car)) return; husks.get(car)?.(); open.get(car)?.fit() }
/** The sheets of doors that stand open right now, for the dents. */
export const sheetsOf = (car: Car): readonly THREE.Mesh[] => sheets.get(car) ?? NONE
const NONE: THREE.Mesh[] = []
/** Lowest point of the roof or the glass above a spot, measured on the real body. */
export const ceiling = (m: Model) => make(m).ceil
function roof(m: Model, trim: THREE.BufferGeometry) {
  const tri: number[] = [], a = v3(), b = v3(), c = v3(); for (const g of [m.paint, m.glass, trim]) { const P = g.attributes.position, I = g.index!; for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)); c.fromBufferAttribute(P, I.getX(i + 2)); if (Math.min(a.y, b.y, c.y) > m.spec.belt + .1 && Math.max(a.y, b.y, c.y) < m.spec.H + .03) tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z) } }
  const one = (x: number, z: number) => { let best = m.spec.H; for (let i = 0; i < tri.length; i += 9) { const ax = tri[i], az = tri[i + 2], bx = tri[i + 3] - ax, bz = tri[i + 5] - az, cx = tri[i + 6] - ax, cz = tri[i + 8] - az, d = bx * cz - cx * bz; if (Math.abs(d) < 1e-9) continue; const px = x - ax, pz = z - az, u = (px * cz - cx * pz) / d, v = (bx * pz - px * bz) / d; if (u < 0 || v < 0 || u + v > 1) continue; best = Math.min(best, tri[i + 1] + (tri[i + 4] - tri[i + 1]) * u + (tri[i + 7] - tri[i + 1]) * v) } return best }
  return (x: number, z: number, r: number) => { let y = one(x, z); for (let i = 0; i < 8; i++) y = Math.min(y, one(x + Math.sin(i * .785) * r, z + Math.cos(i * .785) * r)); return y }
}

/* ---- people for the seats: a small cast, used again and again ---- */
type Cast = { p: Person; o: Poser }
const free = new Map<Look, Cast[]>()
/** Who drives this car, or sits in it. The same number gives the same person, and they are only made once. */
export const driverLook = (seed: number, car = 'mpv', back = false): Look => casting.driver(seed, car, back)
const fetchCast = (l: Look): Cast => { const f = free.get(l)?.pop(); if (f) return f; const p = new Actor(l); p.gear = p.casts = false; p.g.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) { o.castShadow = false; o.userData.role = 'none' } }); return { p, o: new Poser(p) } }
const giveBack = (c: Cast) => { limp.people.delete(c.p); c.o.set(null); c.o.snap(); c.p.sit = 0; const l = c.p.look; (free.get(l) ?? free.set(l, []).get(l)!).push(c) }
/** Faint warm light from the gauges on faces and hands: 0 none .. 1 strong. Only brightens their own colours, so no extra lamp is needed. */
const lit = (p: Person, k: number) => (p as Partial<Actor>).lit?.(k)
const crown = (l: Look) => (l.head === 'peci' || l.head === 'beanie' || l.head === 'cap' ? .272 : l.head === 'side' ? .262 : l.head === 'hijab' ? .255 : .245)

/** Builds the shapes and a few drivers ahead of time, so the first car you walk up to does not make the game stutter. Call while loading. */
export function warmCabins(models: Record<string, Model>, drivers = 8) { for (const k in models) make(models[k]); for (let i = 0; i < drivers; i++) driverLook(i * 3) }

export type CabinOpts = { /** who drives; left out: somebody who fits the seed */ look?: Look; /** seat this person instead (the player, for example); they go back to where they were on close() */ driver?: Person; /** a number, or who exactly */ passengers?: number | Look[]; seed?: number; /** nobody inside */ empty?: boolean }
export type CabinNow = { /** angle of the front wheels, as in Car.st */ steer: number; /** m/s */ speed: number; player?: { x: number; z: number } | null; /** 0 day .. 1 night; left out: read from the tail lamps */ night?: number; rain?: number }
export interface Cabin {
  car: Car; driver: Person | null; pose: Poser | null; look: Look | null; people: Person[]
  update(dt: number, now: CabinNow): void
  /** Back to the cheap version with dark glass. */ close(): void
  /** The driver is gone (pulled out, or got out); returns who it was. */ leave(): Look | null
  /** Every grown passenger who still can gets out in a hurry; returns who they are. */ bail(): Look[]
  /** 0 shut .. 1 open: the driver's door. */ door(open: number): void
  /** Looks again at which doors are broken, see Leaf. */ fit(): void
  /** Hips of the driver in the scene, for poses that need a target. */ hip(out: V3): V3
  /** Where the two people stand for the poses 'pull' and 'pulled' (who pulls, who is pulled out). */ spots(): { puller: Spot; pulled: Spot }
}
const open = new Map<Car, Cabin>()
export const cabinOf = (car: Car) => open.get(car)
type Mind = { phone: number; sing: number; still: number; scan: number; look: number; lookT: number; v: number; gas: number; t: number; p: number; s: number; r: Rng }

export function openCabin(car: Car, o: CabinOpts = {}): Cabin {
  const was = open.get(car); if (was && !o.driver) return was; was?.close(); husks.get(car)?.() // the player takes the place of whoever was in there
  const m = car.m, k = make(m), l = LAY[nameOf(m)], name = nameOf(m), g = new THREE.Group(), meshOf = (q: THREE.BufferGeometry) => car.g.children.find(e => (e as THREE.Mesh).geometry === q) as THREE.Mesh | undefined, glass = meshOf(m.glass), paint = meshOf(m.paint), trim = meshOf(m.trim), old = glass?.material, seed = o.seed ?? Math.floor(Math.abs(car.g.id * 7))
  const add = (q: THREE.BufferGeometry, to: THREE.Object3D, cast = true) => { const e = new THREE.Mesh(q, inside); e.castShadow = cast; e.receiveShadow = true; e.userData.role = 'none'; to.add(e); return e }
  g.name = 'cabin'; const inner = add(k.main, g), pivot = new THREE.Group(), back = new THREE.Group(), wheel = new THREE.Group(); pivot.position.copy(k.hinge); back.position.copy(k.hinge).negate(); pivot.add(back); add(k.door, back); g.add(pivot)
  wheel.position.set(-SX, l.hy + l.wy, l.hz + l.wz); wheel.rotation.x = l.tilt; const spin = add(k.wheel, wheel, false); g.add(wheel); car.g.add(g)
  if (glass) { glass.material = clear; glass.castShadow = false; glass.renderOrder = 2 } if (trim && k.trim !== m.trim) { follow(k.trim); trim.geometry = k.trim }
  const crew: (Cast & { mind: Mind; own: boolean; at: V3; turn: number })[] = [], home = o.driver ? { p: o.driver.g.parent, at: o.driver.g.position.clone(), a: o.driver.g.rotation.y, sit: o.driver.sit } : null
  const put = (c: Cast, x: number, y: number, z: number, turn: number, wheelAt: V3 | null, rec: number, pedal: number, own = false) => {
    const p = c.p, h = p.look.height, r = new Rng(p.look.seed + seed), s = c.o.seat; p.sit = 1; p.g.visible = true; p.g.position.set(x, y - HIP * h, z); p.g.rotation.set(0, turn, 0); g.add(p.g)
    // lean back until the head clears the roof; whoever is still too tall sits lower
    const top = (R: number, drop: number): [number, number] => { let yy = y - drop, zz = 0; for (const [q, e] of [[.13, -R], [.175, 3 - R], [.217, 10 - R], [.073, 6 - R * .5]]) { yy += q * h * Math.cos(e * D); zz += q * h * Math.sin(e * D) } return [yy + crown(p.look) * h, zz + .02 * h] }; let R = rec, drop = 0
    for (; ;) { const [yy, zz] = top(R, drop), cx = x + Math.sin(turn) * zz, cz = z + Math.cos(turn) * zz; if (yy < k.ceil(cx, cz, .1) - .035 || (R > rec + 16 && drop > .1)) break; if (R < rec + 9) R += 1.5; else { drop += .01; R += .5 } } p.g.position.y -= drop
    s.wheel = wheelAt; s.r = l.r; s.tilt = l.tilt; s.floor = k.floor; s.pedal = pedal; s.recline = R; s.phone = s.sing = s.tap = s.gas = s.yaw = s.pitch = s.turn = s.sway = 0; s.side = turn ? 0 : -Math.sign(x) * (l.bench ? .085 : .05); p.update(0); c.o.set(wheelAt ? 'drive' : 'passenger'); c.o.snap()
    crew.push({ ...c, own, at: p.g.position.clone(), turn, mind: { phone: r.next(), sing: r.next(), still: 0, scan: r.range(0, 9), look: 0, lookT: r.range(0, 5), v: 0, gas: 0, t: r.range(0, 9), p: 0, s: 0, r } })
  }
  if (!o.empty) put(o.driver ? { p: o.driver, o: new Poser(o.driver) } : fetchCast(o.look ?? driverLook(seed, name)), -SX, l.hy, l.hz, 0, wheel.position.clone(), l.rec, l.pedal, !!o.driver)
  const spots: [number, number, number, number, number, number][] = l.bench ? [[-.5, l.hy - .075, .1, Math.PI / 2, 4, .4], [.5, l.hy - .075, -.7, -Math.PI / 2, 4, .4], [-.5, l.hy - .075, -.95, Math.PI / 2, 4, .4], [SX - .06, l.hy, l.hz, 0, l.rec, l.pedal], [.5, l.hy - .075, -1.25, -Math.PI / 2, 4, .4]] : [[SX, l.hy, l.hz, 0, l.rec, l.pedal - .06], ...l.rows.slice(0, 1).flatMap(z => [[-.36, l.hy + .02, z, 0, l.rec + 3, .44], [.36, l.hy + .02, z, 0, l.rec + 3, .44]] as [number, number, number, number, number, number][])], who = o.passengers ?? 0
  spots.slice(0, typeof who === 'number' ? who : who.length).forEach(([x, y, z, a, rec, ped], i) => put(fetchCast(typeof who === 'number' ? driverLook(seed * 5 + 7 + i * 11, name, true) : who[i]), x, y, z, a, null, rec, ped))
  car.g.parent?.dispatchEvent({ type: 'childadded', child: g } as never) // new clothes get the night light before they are first drawn, not a second later
  let gone = false, ajar = 0, mask = 0, doors: THREE.Mesh[] | null = null; const swing: (THREE.Group | null)[] = [null, null, null, null], lit4: THREE.Mesh[] = []
  const cab: Cabin = {
    car, driver: o.empty ? null : crew[0].p, pose: o.empty ? null : crew[0].o, look: o.empty ? null : crew[0].p.look, people: crew.map(c => c.p),
    update(dt, now) {
      if (gone) return; const L = now.night ?? clamp((vmat.tail.emissiveIntensity - .15) / .9), v = Math.abs(now.speed); g.visible = !glass || glass.visible; if (!g.visible) return; if (paint) { g.rotation.copy(paint.rotation); g.position.y = paint.position.y } // the body leans on its springs
      U.uClock.value += dt; U.uDark.value = L; if (now.rain !== undefined) U.uRain.value = now.rain; inside.emissiveIntensity = lerp(.22, 1.5, L); if (cab.driver) spin.rotation.z = -now.steer * 4.4; const px = now.player ? now.player.x - car.g.position.x : 1e9, pz = now.player ? now.player.z - car.g.position.z : 1e9, S = Math.sin(car.g.rotation.y), C = Math.cos(car.g.rotation.y), lx = px * C - pz * S, lz = px * S + pz * C
      for (const c of crew) {
        const s = c.o.seat, q = c.mind, drives = !!s.wheel; q.t += dt; lit(c.p, .08 + L * (drives ? .3 : .18) + s.phone * L * .3); c.p.sit = 1; c.p.g.visible = true; c.p.update(dt); c.p.g.position.copy(c.at); c.p.g.rotation.set(0, c.turn, 0)
        q.gas = lerp(q.gas, clamp((v - q.v) / Math.max(dt, .004) / 2.5, -1, 1), 1 - Math.exp(-dt * 5)); q.v = v; q.still = v < .35 ? q.still + dt : 0; s.gas = q.gas; s.sway = lerp(s.sway, clamp(-now.steer * v * v * .16, -7, 7) * Math.cos(c.turn), 1 - Math.exp(-dt * 4)); s.turn = drives ? now.steer * 4.4 : 0
        if (drives ? limp.cars.has(car) : limp.people.has(c.p)) { const k = 1 - Math.exp(-dt * 7); s.recline = lerp(s.recline, drives ? -34 : -20, k); s.pitch = lerp(s.pitch, 46, k); s.yaw = lerp(s.yaw, drives ? 26 : -18, k); s.phone = s.sing = s.tap = s.gas = 0; c.o.update(dt); continue }
        // where to look: into the turn, both ways at a junction, now and then at somebody standing close
        let yaw = drives ? clamp(now.steer * 75, -46, 46) : 0, pitch = 0; const slow = v < 3.2 && q.still < 3.4, ax = lx - c.p.g.position.x, az = lz - c.p.g.position.z, d = Math.hypot(ax, az), dir = Math.atan2(ax, az) / D - c.turn / D, a = ((dir + 540) % 360) - 180
        if (drives && slow && Math.abs(now.steer) < .12) { const w = Math.sin((q.scan += dt) * 2.1); yaw += (w > .25 ? 38 : w < -.25 ? -38 : 0) }
        if ((q.lookT -= dt) < 0) { q.look = q.look ? 0 : d < 11 && Math.abs(a) < 112 ? 1 : 0; q.lookT = q.look ? q.r.range(.9, 2.2) + (v < 1 && d < 3.5 ? 2.5 : 0) : q.r.range(d < 4 ? 1 : 3, d < 4 ? 3 : 8) } if (q.look && d < 13) { yaw = clamp(a, -78, 78); pitch = d < 3 ? -7 : -3 } else if (!drives) yaw = Math.sin(q.t * .31 + q.scan) * 46
        // a phone while waiting; singing on the open road
        const call = q.phone < (drives ? .34 : .5) && (drives ? q.still > 2.2 && q.still < 14 : Math.sin(q.t * .21 + q.scan) > .1) && !q.look; q.p = clamp(q.p + (call ? dt * 1.8 : -dt * (v > .6 ? 4 : 2.2))); s.phone = q.p; if (q.p > .3) yaw *= .15
        const song = drives && q.sing > .7 && q.p < .1 && !q.look && v > 2; q.s = clamp(q.s + (song ? dt : -dt * 2)); s.sing = q.s; s.tap = drives && q.sing > .45 && q.p < .1 ? smooth(.2, .8, Math.sin(q.t * .4)) : 0
        s.yaw = yaw; s.pitch = pitch; c.o.update(dt)
      }
    },
    leave() { const c = crew[0]; if (!cab.driver || !c) return null; crew.shift(); const w = cab.look; out(c); cab.driver = cab.pose = cab.look = null; cab.people = crew.map(q => q.p); return w },
    bail() { const L: Look[] = []; for (let i = crew.length - 1; i >= 0; i--) { const c = crew[i]; if (c.mind && (c.p === cab.driver || c.own || c.p.look.kid || limp.people.has(c.p))) continue; L.push(c.p.look); crew.splice(i, 1); out(c) } cab.people = crew.map(q => q.p); return L },
    door(q) {
      q = clamp(q); if (q === ajar || !k.split || !paint || !trim || !glass) return; ajar = q; cab.fit()
    },
    fit() {
      if (!k.split || !paint || !trim || !glass) return; const B = broken.get(car), L = B?.[0], q = L?.gone ? 0 : Math.max(ajar, L?.open ?? 0), skins = (i: number, to: THREE.Object3D) => { const D = k.doors[i].look(); return (['paint', 'trim', 'glass'] as const).map((n, j) => { const src = [paint, trim, glass][j], e = new THREE.Mesh(D[n], src.material); follow(D[n]); e.castShadow = n !== 'glass'; e.receiveShadow = true; e.renderOrder = src.renderOrder; e.userData.role = 'none'; e.userData.leaf = i; to.add(e); return e }) }
      if (q > 0 && !doors) doors = skins(0, back); pivot.visible = !L?.gone; pivot.rotation.set(-(L?.sag ?? 0), q * 1.24, 0, 'YXZ'); let now = q > 0 || L?.gone ? 1 : 0
      for (let i = 1; i < k.doors.length; i++) {
        const l = B?.[i], on = !!l && !l.gone && l.open > 0, d = k.doors[i]; if (l && (l.gone || on)) now |= 1 << i; if (on && !swing[i]) { const p = (swing[i] = new THREE.Group()), h = new THREE.Group(); p.position.copy(d.hinge); h.position.copy(d.hinge).negate(); p.add(h); skins(i, h); add(d.look().lining, h); g.add(p) }
        const p = swing[i]; if (p) { p.visible = on; if (on) p.rotation.set(-l!.sag, -d.side * l!.open * 1.24, 0, 'YXZ') } }
      if (now !== mask) { mask = now; const b = k.bare(now); for (const n of ['paint', 'trim', 'glass'] as const) follow(b[n]); paint.geometry = b.paint; trim.geometry = b.trim; glass.geometry = b.glass; inner.geometry = b.main; for (const e of doors ?? []) e.visible = q > 0
        lit4.length = 0; if (q > 0) lit4.push(...doors!); swing.forEach(p => { if (p?.visible) for (const e of p.children[0].children) if (e.userData.leaf !== undefined) lit4.push(e as THREE.Mesh) }); if (lit4.length) sheets.set(car, lit4); else sheets.delete(car) }
    },
    spots() { const a = car.heading, s = Math.sin(a), c = Math.cos(a), at = (q: { side: number; ahead: number; turn: number }): Spot => { const x = -(hw(m) + q.side), z = l.hz + q.ahead; return { x: car.g.position.x + x * c + z * s, z: car.g.position.z - x * s + z * c, a: a + q.turn } }; return { puller: at(STAND.puller), pulled: at(STAND.pulled) } },
    hip(out) { car.g.updateWorldMatrix(true, false); return out.set(-SX, l.hy, l.hz).applyMatrix4(car.g.matrixWorld) },
    close() {
      if (gone) return; cab.door(0); gone = true; open.delete(car); crew.splice(0).forEach(out); cab.driver = cab.pose = cab.look = null; cab.people = []
      if (glass) { if (old) glass.material = old; glass.castShadow = true; glass.renderOrder = 0 }
      // broken doors stay broken when nobody looks inside any more: the empty cabin stays with the body until the car is opened again or mended
      const whole = () => { if (paint) paint.geometry = m.paint; if (trim) trim.geometry = m.trim; if (glass) glass.geometry = m.glass; g.removeFromParent(); sheets.delete(car); husks.delete(car) }; if (mask && broken.has(car) && glass) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.visible = true; glass.add(g); husks.set(car, whole) } else whole()
    },
  }
  /** Somebody who was brought along goes back to where they came from, unless the host has already taken them out. */
  function out(c: Cast & { own: boolean }) {
    const p = c.p; lit(p, 0); const here = p.g.parent === g; if (here) p.g.removeFromParent(); if (!c.own) return giveBack(c)
    c.o.dispose(); if (!here || !home) return; p.sit = home.sit; home.p?.add(p.g); p.g.position.copy(home.at); p.g.rotation.set(0, home.a, 0); p.g.visible = true; p.reset()
  }
  open.set(car, cab); if (broken.has(car)) cab.fit(); return cab
}

/** Metres: from here one can look into a car that stands empty. */
const EMPTY = 11
/** Opens the nearest cars and closes them again. `cars` have a driver, `parked` are empty. One new car per frame at most, so nothing stutters. */
export class Cabins {
  private list: Cabin[] = []; private hot = new Set<Car>()
  constructor(public max = 5, public range = 26) { }
  /** Keep this car open whatever happens, for example while somebody is being pulled out. */ hold: Car | null = null
  /** The car the player sits in. */ mine: Cabin | null = null
  /** Puts the player behind the wheel, where everybody can see them. */
  board(car: Car, p: Person) { this.alight(); return (this.mine = openCabin(car, { driver: p })) }
  /** Lets go of the player again: they are back in the scene, ready to be placed next to the car. */
  alight() { this.mine?.close(); this.mine = null }
  update(dt: number, cars: readonly Car[], parked: readonly Car[], eye: { x: number; z: number }, now: { night: number; rain: number; player?: { x: number; z: number } | null }) {
    const far = (c: Car) => Math.hypot(c.g.position.x - eye.x, c.g.position.z - eye.z) - (broken.has(c) ? 12 : 0) /* one without a door shows its inside: these first */, L = this.list; let room = this.max - L.length, worst = -1, wd = 0
    for (let i = L.length - 1; i >= 0; i--) { const c = L[i].car, d = far(c); if (c !== this.hold && (d > (parked.includes(c) ? EMPTY + 5 : this.range + 5) || !c.g.parent || cabinOf(c) !== L[i])) { L[i].close(); L.splice(i, 1); this.hot.delete(c); worst = -1; wd = 0; room++; continue } const k = d + (parked.includes(c) ? 30 : 0) /* there is nobody in it: it makes room first */; if (c !== this.hold && k > wd) { wd = k; worst = i } }
    let best: Car | null = null, bd = this.range, empty = false; for (const q of [cars, parked]) for (const c of q) { if (this.hot.has(c) || open.has(c)) continue; let d = far(c); if (q === parked) { if (d > EMPTY) continue; d += 6 } if (d < bd) { bd = d; best = c; empty = q === parked } }
    if (best && empty) { const E = L.filter(q => parked.includes(q.car) && q.car !== this.hold).sort((a, b) => far(b.car) - far(a.car)); if (E.length) { const w = E[0]; if (far(w.car) > far(best) + 3) { this.hot.delete(w.car); w.close(); L.splice(L.indexOf(w), 1); room++; worst = -1 } else best = null } else if (room <= 0) best = null } // one at a time is enough: there is nobody in them
    if (best && room <= 0 && worst >= 0 && worst < L.length && bd < wd - (bd < 15 ? 1.5 : 4)) { this.hot.delete(L[worst].car); L[worst].close(); L.splice(worst, 1); room++ }
    if (best && room > 0) { const id = best.g.id * 7, n = nameOf(best.m); L.push(openCabin(best, { seed: id, empty, passengers: empty ? 0 : n === 'angkot' ? id % 5 : id % 3 === 0 ? 1 + (id % 2) : 0 })); this.hot.add(best) }
    this.mine?.update(dt, { steer: this.mine.car.st, speed: this.mine.car.speed, player: null, night: now.night, rain: now.rain })
    for (const c of L) c.update(dt, { steer: c.car.st, speed: c.car.speed, player: now.player, night: now.night, rain: now.rain })
  }
}
