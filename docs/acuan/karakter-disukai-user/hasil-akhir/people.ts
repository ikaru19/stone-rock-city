import * as THREE from 'three'
import { Rng, clamp, lerp, smooth, v3, V3 } from './util'

/* ------------------------------------------------------------------ *
 *  1. SKELETON. Rest pose of a 1.72 m adult facing +z, limbs hanging  *
 *     straight down so every joint angle below reads as a real angle. *
 * ------------------------------------------------------------------ */
const enum J { Hips, Spine, Chest, Neck, Head, ShL, ElL, HaL, ShR, ElR, HaR, HpL, KnL, AnL, HpR, KnR, AnR, ToL, ToR, FiL, FiR }
const THIGH = .41, SHIN = .41, SOLE = .085, HIP_Y = .905, HIP_X = .09, UPPER = .28, FORE = .253, LEGS = THIGH + SHIN
const TOE = v3(0, -.057, .108) // toe joint seen from the ankle
const HEEL_Z = -.07, TOE_TIP = .085
type Joint = [string, number, number, number, number]
function rig(k: Look): Joint[] {
  const w = shoulder(k), e = 1.4 - UPPER, h = e - FORE
  return [
    ['hips', -1, 0, .93, 0], ['spine', 0, 0, 1.06, -.012], ['chest', 1, 0, 1.235, -.022], ['neck', 2, 0, 1.452, -.024], ['head', 3, 0, 1.525, .006],
    ['shL', 2, w, 1.4, -.022], ['elL', 5, w, e, -.022], ['haL', 6, w, h, -.022], ['shR', 2, -w, 1.4, -.022], ['elR', 8, -w, e, -.022], ['haR', 9, -w, h, -.022],
    ['hipL', 0, HIP_X, HIP_Y, 0], ['knL', 11, HIP_X, HIP_Y - THIGH, 0], ['anL', 12, HIP_X, SOLE, 0], ['hipR', 0, -HIP_X, HIP_Y, 0], ['knR', 14, -HIP_X, HIP_Y - THIGH, 0], ['anR', 15, -HIP_X, SOLE, 0],
    ['toL', 13, HIP_X, SOLE + TOE.y, TOE.z], ['toR', 16, -HIP_X, SOLE + TOE.y, TOE.z], ['fiL', 7, w, .782, -.018], ['fiR', 10, -w, .782, -.018]]
}

export type Outfit = 'tee' | 'shirt' | 'batik' | 'jacket' | 'polo' | 'uniform' | 'vest' | 'gamis'
export type Carry = 'none' | 'pocket' | 'behind' | 'bag' | 'phone'
export type Look = {
  seed: number; female: boolean; age: number; skin: string; hair: string; top: string; bottom: string; head: 'short' | 'side' | 'bun' | 'hijab' | 'peci' | 'cap' | 'beanie' | 'long'; hijab: string; pattern: number; jacket: boolean; sarong: boolean; shorts: boolean; build: number; height: number; moustache: boolean; glasses: boolean
  outfit?: Outfit; inner?: string; sandals?: boolean; shoe?: string; kid?: boolean; carry?: Carry; fine?: boolean
}
const shoulder = (k: Look) => (k.female ? .158 : .182) * lerp(.9, 1.1, clamp((k.build - .85) / .4)) * (k.kid ? .9 : 1)
export function randomLook(seed: number): Look {
  const r = new Rng(seed), f = r.chance(.5), age = r.next(), kid = r.chance(.1), old = age > .72 && !kid
  const outfit: Outfit = kid ? r.pick(['uniform', 'uniform', 'tee'] as const) : f ? r.pick(['gamis', 'gamis', 'shirt', 'tee', 'jacket', 'batik'] as const) : r.pick(['tee', 'tee', 'polo', 'shirt', 'batik', 'jacket', 'jacket', old ? 'batik' : 'tee', 'vest'] as const)
  const school = r.pick(['#8e2a2a', '#26335c', '#7f8590']), sarong = !f && !kid && age > .5 && r.chance(.32), shorts = !f && !sarong && (kid || (age < .45 && r.chance(.45)))
  const look: Look = {
    seed, female: f, age: kid ? .1 : age, kid, outfit, jacket: outfit === 'jacket', sarong, shorts, pattern: r.int(0, 4),
    skin: r.pick(['#c68e63', '#b67b52', '#d6a37a', '#a26a45', '#dbb08a', '#8f5c3c']), hair: old ? r.pick(['#8d8a86', '#5a5552', '#2b2624']) : r.pick(['#15110f', '#1f1713', '#2b1d15']),
    top: outfit === 'uniform' ? '#f3f1ea' : r.pick(['#d8523e', '#2f6da8', '#f0ede4', '#2d2f35', '#e2aa35', '#4a8a5a', '#8b4a7d', '#e8875a', '#7fb4c9', '#7a2e2e', '#c9c1ad', '#3f7f7a', '#b4577a']),
    bottom: outfit === 'uniform' ? school : r.pick(['#27324a', '#3a3a3d', '#6b5a44', '#4a5f7a', '#1e1f22', '#8a7a62', '#34465f']), inner: r.pick(['#efeadd', '#2b2d33', '#c9502e', '#d9b04a']),
    head: kid ? (f ? r.pick(['hijab', 'bun', 'long'] as const) : r.pick(['short', 'side', 'cap'] as const)) : f ? r.pick(['hijab', 'hijab', 'hijab', 'bun', 'long'] as const) : sarong ? r.pick(['peci', 'peci', 'short'] as const) : r.pick(['short', 'side', 'short', 'peci', 'cap', 'beanie', 'side'] as const),
    hijab: outfit === 'uniform' ? '#f3f1ea' : r.pick(['#d9c3b0', '#6f8f86', '#a3476a', '#2e3a55', '#c9bba4', '#c98a4a', '#7a6a8f', '#e6dfd2']), sandals: sarong || (shorts && !kid) || r.chance(.18), shoe: r.pick(['#2a2422', '#d9d5ca', '#7a4b30', '#35506e', '#3b3c40', '#8a2f2a']),
    build: kid ? r.range(.84, 1) : r.range(.88, 1.24), height: kid ? r.range(.72, .84) : f ? r.range(.89, .96) : r.range(.94, 1.03), moustache: !f && !kid && r.chance(.33), glasses: r.chance(.16),
    carry: r.pick(['none', 'none', 'none', 'none', 'bag', 'phone', !f ? 'pocket' : 'bag', old ? 'behind' : 'none'] as const),
  }
  // the green jacket with the yellow shirt belongs to the player alone
  if (look.jacket) { if (look.top === '#4a8a5a' || look.top === '#3f7f7a') look.top = '#5b6470'; if (look.inner === '#d9b04a') look.inner = '#efeadd' }
  return look
}

/* ------------------------------------------------------------------ *
 *  2. BODY. One low-poly skin, one painted sheet, one draw call.      *
 * ------------------------------------------------------------------ */
type W4 = number[] // bone, weight, bone, weight, ... (up to four pairs)
type Reg = [number, number, number, number]
const SHEET = 512, FACE: Reg = [0, 0, 512, 256], TORSO: Reg = [3, 259, 253, 445], SLEEVE: Reg = [259, 259, 349, 445], LEG: Reg = [355, 259, 445, 445], SHOE: Reg = [451, 259, 509, 317], WHITE: Reg = [456, 392, 504, 440], WAIST: Reg = [3, 451, 253, 509], CLOTH: Reg = [259, 451, 509, 509]
const pair = (a: number, b: number, t: number): W4 => [a, 1 - t, b, t]
class Skin {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = []
  /** Rows of points become a skin. Closed rows repeat their first point at the end, so the painted seam stays clean. */
  add(rows: V3[][], reg: Reg, col: THREE.Color, w: (p: V3, row: number) => W4, o: { a?: boolean; b?: boolean; open?: boolean; us?: number[]; vs?: number[] } = {}) {
    const n = rows[0].length - 1, m = rows.length - 1, base = this.pos.length / 3, id: number[] = [], P: V3[] = rows.flat(), W: W4[] = [], uv: number[] = []
    rows.forEach((r, i) => r.forEach((p, j) => { const u = o.us ? o.us[j] : j / n, v = o.vs ? o.vs[i] : i / m; W.push(w(p, i)); uv.push(lerp(reg[0], reg[2], u) / SHEET, 1 - lerp(reg[3], reg[1], v) / SHEET) }))
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; id.push(a, a + 1, b, b, a + 1, b + 1) }
    for (const [on, i] of [[o.a, 0], [o.b, m]] as const) if (on) { const c = P.length, q = v3(); for (let j = 0; j < n; j++) q.add(rows[i][j]); P.push(q.divideScalar(n)); W.push(w(q, i)); uv.push((reg[0] + reg[2]) / 2 / SHEET, 1 - lerp(reg[3], reg[1], i / m) / SHEET); for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; i ? id.push(a, a + 1, c) : id.push(a + 1, a, c) } }
    // make sure faces look outwards: compare with the middle of each row
    let sum = 0; const A = v3(), B = v3(), mid = rows.map(r => { const q = v3(); for (const p of r) q.add(p); return q.divideScalar(r.length) }), rowOf = (i: number) => Math.min(m, Math.floor(i / (n + 1)))
    for (let t = 0; t < id.length; t += 3) { const a = P[id[t]], b = P[id[t + 1]], c = P[id[t + 2]]; A.subVectors(b, a).cross(B.subVectors(c, a)); sum += A.dot(B.copy(a).add(b).add(c).divideScalar(3).sub(mid[rowOf(id[t])])) }
    if (sum < 0) for (let t = 0; t < id.length; t += 3) { const q = id[t]; id[t] = id[t + 1]; id[t + 1] = q }
    const N = P.map(() => v3()); for (let t = 0; t < id.length; t += 3) { const a = P[id[t]], b = P[id[t + 1]], c = P[id[t + 2]]; A.subVectors(b, a).cross(B.subVectors(c, a)); for (let q = 0; q < 3; q++) N[id[t + q]].add(A) }
    if (!o.open) for (let i = 0; i <= m; i++) { const a = N[i * (n + 1)], b = N[i * (n + 1) + n]; a.add(b); b.copy(a) }
    P.forEach((p, i) => { N[i].normalize(); this.pos.push(p.x, p.y, p.z); this.nor.push(N[i].x, N[i].y, N[i].z); this.col.push(col.r, col.g, col.b); const q = W[i]; for (let e = 0; e < 4; e++) { this.si.push(q[e * 2] ?? 0); this.sw.push(q[e * 2 + 1] ?? 0) } })
    this.uv.push(...uv); for (const i of id) this.idx.push(base + i)
  }
  done() { const g = new THREE.BufferGeometry(), f = (n: string, a: number[], s: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.pos, 3); f('normal', this.nor, 3); f('uv', this.uv, 2); f('color', this.col, 3); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); g.setIndex(this.idx); return g }
}
/** Horizontal ring, starts at the back so the painted front is in the middle. rf/rb = front and back depth. */
const ring = (n: number, x: number, y: number, z: number, rx: number, rf: number, rb = rf, sq = 2.2): V3[] => Array.from({ length: n + 1 }, (_, j) => { const a = ((j % n) / n) * 6.283185, e = 2 / sq, c = Math.cos(a), s = Math.sin(a); return v3(x + Math.sign(s) * Math.pow(Math.abs(s), e) * rx, y, z - Math.sign(c) * Math.pow(Math.abs(c), e) * (c > 0 ? rb : rf)) })
/** Ring around a free axis, for fingers and thumbs. */
const knob = (n: number, c: V3, r: number, dir: V3): V3[] => { const a = v3(0, 0, 1).cross(dir); if (a.lengthSq() < 1e-9) a.set(1, 0, 0); a.normalize(); const b = dir.clone().normalize().cross(a); return Array.from({ length: n + 1 }, (_, j) => { const t = ((j % n) / n) * 6.283185; return c.clone().addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r) }) }
const HO = v3(0, .008, .02) // where the head sits: slightly in front of the chest
const HX = (u: number, v: number, k: Look, grow = 0) => { // head surface: u around (0.5 = front), v bottom..top
  const a = (u - .5) * 6.28318, ph = (v - .5) * Math.PI, cy = Math.cos(ph), y = Math.sin(ph), jaw = clamp(-y), f = Math.cos(a), sd = Math.sin(a), man = !k.female && !k.kid
  const rx = (man ? .084 : .081) * (1 - (man ? .2 : .3) * jaw * jaw), rz = .098 * (1 - .1 * jaw), fr = clamp(f), G = (cu: number, cv: number, su: number, sv: number) => Math.exp(-(((u - cu) / su) ** 2) - ((v - cv) / sv) ** 2)
  let x = sd * cy * rx, z = f * cy * rz
  if (f > 0) z -= .011 * smooth(.2, 1, fr) * smooth(.28, .5, v) * smooth(.78, .55, v)
  z += (man ? .021 : .017) * G(.5, .43, .026, .05) + .011 * G(.5, .5, .017, .07) + .011 * G(.5, .33, .045, .035) + (man ? .016 : .011) * G(.5, .21, .055, .05) + (man ? .011 : .006) * G(.5, .605, .11, .04)
  for (const s of [-1, 1]) { z -= .009 * G(.5 + s * .068, .53, .034, .035); x += s * .006 * G(.5 + s * .13, .44, .05, .07); z += .006 * G(.5 + s * .028, .425, .012, .02); x += s * .016 * G(.5 + s * .255, .48, .022, .06) }
  if (jaw > .3 && f > 0) z += .013 * (jaw - .3) * fr
  const g = 1 + grow; return v3(x * g, 1.605 + y * .118 * g, .012 + z * g).add(HO)
}
/** More rows and columns around the nose, eyes and mouth, few at the back of the head. */
const faceU = Array.from({ length: 27 }, (_, i) => { const t = i / 13 - 1; return .5 + Math.sign(t) * Math.pow(Math.abs(t), 1.55) * .5 }), faceV = [0, .1, .17, .23, .29, .335, .38, .42, .455, .49, .53, .57, .61, .66, .73, .81, .9, 1]
const srgb = (c: THREE.Color, m = 1, a = 1) => { const q = c.clone().multiplyScalar(m).convertLinearToSRGB(); return `rgba(${(clamp(q.r) * 255) | 0},${(clamp(q.g) * 255) | 0},${(clamp(q.b) * 255) | 0},${a})` }

/** The painted sheet of one person: face, torso, sleeve, trouser leg, shoe. Everything is made up from the look and a random number. */
function sheet(k: Look, px: number) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d')!, r = new Rng(k.seed + 5); c.scale(px / SHEET, px / SHEET); c.fillStyle = '#fff'; c.fillRect(0, 0, SHEET, SHEET)
  const sk = new THREE.Color(k.skin), S = (m: number, a = 1) => srgb(sk, m, a)
  const area = (g: Reg, f: (w: number, h: number) => void) => { c.save(); c.beginPath(); c.rect(g[0] - 3, g[1] - 3, g[2] - g[0] + 6, g[3] - g[1] + 6); c.clip(); c.translate(g[0], g[1]); f(g[2] - g[0], g[3] - g[1]); c.restore() }
  const soft = (x: number, y: number, rx: number, ry: number, col: string) => { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore() }
  const line = (p: number[], col: string, w = 1.5) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke() }
  area(FACE, (w, h) => {
    c.fillStyle = S(1); c.fillRect(-3, -3, w + 6, h + 6); const X = 256, ey = 123, ex = 33 + r.range(-1.5, 2), L = 512
    // neck side of the sheet is darker, forehead and cheekbones catch light
    const g = c.createLinearGradient(0, 150, 0, h); g.addColorStop(0, S(1, 0)); g.addColorStop(1, S(.62, .75)); c.fillStyle = g; c.fillRect(0, 150, w, h)
    soft(X, 82, 62, 28, S(1.18, .4)); soft(X, 206, 40, 14, S(1.12, .3)); soft(X, 192, 26, 5, S(.62, .5))
    for (const s of [-1, 1]) { soft(X + s * 38, 146, 24, 16, k.female ? 'rgba(208,96,80,.26)' : S(1.16, .3)); soft(X + s * 66, 168, 32, 44, S(.66, .45)); soft(X + s * ex, ey - 6, 25, 14, S(.56, .55)); soft(X + s * 9, 138, 7, 24, S(.66, .4)); soft(X + s * 128, 134, 16, 26, S(.7, .5)); soft((X + s * 250 + L) % L, 160, 50, 60, S(.7, .3)) }
    soft(X, 136, 5, 26, S(1.28, .4)); soft(X, 160, 15, 6, S(.42, .55)); for (const s of [-1, 1]) { c.fillStyle = S(.26, .75); c.beginPath(); c.ellipse(X + s * 5.5, 159.5, 3, 1.5, s * .3, 0, 7); c.fill() }
    const sq = r.range(.82, 1), lid = r.range(.55, .8)
    for (const s of [-1, 1]) {
      const x = X + s * ex, eh = 7.4 * sq, eye = () => { c.beginPath(); c.moveTo(x - 13.5, ey + 1.5); c.quadraticCurveTo(x - s, ey - eh * 1.25, x + 13.5, ey - .5); c.quadraticCurveTo(x, ey + eh * 1.05, x - 13.5, ey + 1.5) }
      c.fillStyle = '#d3cabd'; eye(); c.fill(); c.save(); eye(); c.clip(); c.fillStyle = '#2a170e'; c.beginPath(); c.arc(x + s * .4, ey - 1.2, 6.6, 0, 7); c.fill(); c.fillStyle = '#050303'; c.beginPath(); c.arc(x + s * .4, ey - 1.2, 3.4, 0, 7); c.fill(); c.fillStyle = 'rgba(20,10,6,.55)'; c.fillRect(x - 15, ey - 9, 30, 9 * lid - 2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(x - 2.6, ey - 3.6, 2, 2); c.restore()
      c.lineCap = 'round'; c.strokeStyle = '#1a0f0a'; c.lineWidth = k.female ? 2.6 : 2; c.beginPath(); c.moveTo(x - 14, ey + 1.5); c.quadraticCurveTo(x - s, ey - eh * 1.3, x + 14, ey - .5); c.stroke(); c.strokeStyle = S(.48, .65); c.lineWidth = 1.1; c.beginPath(); c.moveTo(x - 13, ey - 4.5); c.quadraticCurveTo(x, ey - 10.5, x + 13, ey - 5.5); c.stroke(); c.strokeStyle = S(.55, .5); c.beginPath(); c.moveTo(x - 11, ey + 6.5); c.quadraticCurveTo(x, ey + 9.5, x + 11, ey + 6); c.stroke()
      c.strokeStyle = k.age > .8 ? '#6d6660' : '#1b120d'; c.lineWidth = k.female ? 2.8 : 5; c.globalAlpha = .88; c.beginPath(); c.moveTo(X + s * (ex - 15), ey - 12.5); c.quadraticCurveTo(X + s * (ex + 2), ey - (k.female ? 20 : 18), X + s * (ex + 18), ey - 11.5); c.stroke(); c.globalAlpha = 1
      if (k.age > .6) { line([X + s * 14, 156, X + s * 23, 165, X + s * 24, 178], S(.5, .45), 1.3); line([x - 9, ey + 11, x, ey + 14, x + 9, ey + 10], S(.55, .4), 1.1) }
    }
    const lip = k.female ? r.pick(['#a3473f', '#ad5a4c', '#8f3a3a']) : srgb(sk.clone().lerp(new THREE.Color('#7a2f26'), .42), .8), lw = r.range(21, 26); c.fillStyle = lip; c.beginPath(); c.moveTo(X - lw, 178); c.quadraticCurveTo(X - 7, 172, X, 174.5); c.quadraticCurveTo(X + 7, 172, X + lw, 178); c.quadraticCurveTo(X, 187, X - lw, 178); c.fill(); c.strokeStyle = 'rgba(45,16,12,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X - lw - 1, 177.5); c.quadraticCurveTo(X, 180.5, X + lw + 1, 177.5); c.stroke()
    if (k.moustache) { c.strokeStyle = 'rgba(25,17,13,.75)'; c.lineWidth = 5; c.beginPath(); c.moveTo(X - 24, 172); c.quadraticCurveTo(X, 164, X + 24, 172); c.stroke() } else if (!k.female && !k.kid) { soft(X, 196, 50, 22, 'rgba(28,24,24,.14)'); soft(X, 168, 26, 6, 'rgba(28,24,24,.12)') }
    if (k.age > .7) for (let i = 0; i < 3; i++) line([X - 28, 84 + i * 7, X, 81 + i * 7, X + 28, 84 + i * 7], S(.6, .4), 1)
    if (k.glasses) { c.strokeStyle = '#17181a'; c.lineWidth = 2.6; for (const s of [-1, 1]) c.strokeRect(X + s * ex - 18, ey - 10, 36, 22); line([X - 15, ey - 3, X + 15, ey - 3], '#17181a', 2.6); for (const s of [-1, 1]) line([X + s * (ex + 18), ey - 4, X + s * 122, ey - 2], '#17181a', 2) }
  })
  const top = new THREE.Color(k.top), T = (m: number, a = 1) => srgb(top, m, a), dark = 'rgba(12,12,20,', kind = k.outfit ?? (k.jacket ? 'jacket' : 'tee')
  /** woven or printed patterns, all our own drawings */
  const pattern = (w: number, h: number) => {
    if (kind === 'batik') { const a = r.pick(['#3b2312', '#1f2c4a', '#4b1c22']), b = r.pick(['#e8c98a', '#f0e2c0', '#d99a4a']); for (let y = 0; y < h / 24; y++) for (let x = 0; x <= w / 24; x++) { const X = x * 24 + (y % 2) * 12, Y = y * 24 + 12; c.fillStyle = a; c.beginPath(); c.moveTo(X, Y - 11); c.quadraticCurveTo(X + 10, Y - 2, X, Y + 10); c.quadraticCurveTo(X - 10, Y - 2, X, Y - 11); c.fill(); c.fillStyle = b; c.beginPath(); c.moveTo(X, Y - 6); c.quadraticCurveTo(X + 5, Y, X, Y + 6); c.quadraticCurveTo(X - 5, Y, X, Y - 6); c.fill(); for (const s of [-1, 1]) { c.fillRect(X + s * 9 - 1, Y + 6, 2, 2); c.fillRect(X + s * 11 - 1, Y + 1, 2, 2) } } return }
    if (kind === 'shirt' && k.pattern % 2) { for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(20,24,40,.28)'; c.fillRect(x, 0, 7, h); c.fillStyle = 'rgba(255,250,235,.35)'; c.fillRect(x + 11, 0, 1.5, h) } for (let y = 0; y < h; y += 16) { c.fillStyle = 'rgba(20,24,40,.28)'; c.fillRect(0, y, w, 7); c.fillStyle = 'rgba(255,250,235,.35)'; c.fillRect(0, y + 11, w, 1.5) } }
    if (kind === 'polo' && k.pattern % 2) for (let y = 40; y < 110; y += 26) { c.fillStyle = 'rgba(250,246,235,.8)'; c.fillRect(0, y, w, 9) }
    if (kind === 'tee' && k.pattern === 1) for (let y = 6; y < h; y += 22) { c.fillStyle = 'rgba(28,30,42,.6)'; c.fillRect(0, y, w, 9) }
  }
  const folds = (w: number, h: number, n: number) => { for (let i = 0; i < n; i++) { const x = r.range(0, w), y = r.range(h * .2, h); c.save(); c.translate(x, y); c.rotate(r.range(-.5, .5)); soft(0, 0, 4, r.range(10, 34), dark + r.range(.1, .22).toFixed(2) + ')'); soft(5, 0, 3, r.range(8, 26), 'rgba(255,255,255,.12)'); c.restore() } }
  area(TORSO, (w, h) => { // front is the middle (128), sides at 64 and 192, top edge is the neck
    c.fillStyle = T(1); c.fillRect(-3, -3, w + 6, h + 6); pattern(w, h); folds(w, h, 14); const F = w / 2
    for (const x of [62, 194]) soft(x, 96, 16, 92, dark + '.22)'); soft(F, 60, 46, 34, 'rgba(255,255,255,.14)'); for (const x of [4, 252]) soft(x, 74, 30, 60, dark + '.1)'); soft(F, h - 16, 120, 18, dark + '.16)')
    if (kind === 'tee') { c.fillStyle = T(.62); c.fillRect(0, 0, w, 7); if (k.pattern === 3) { c.fillStyle = 'rgba(250,244,228,.9)'; c.beginPath(); c.moveTo(F - 26, 84); c.lineTo(F - 6, 56); c.lineTo(F + 4, 68); c.lineTo(F + 12, 60); c.lineTo(F + 27, 84); c.fill(); c.fillStyle = 'rgba(226,120,50,.95)'; c.beginPath(); c.arc(F + 14, 50, 6, 0, 7); c.fill(); c.fillStyle = 'rgba(250,244,228,.9)'; c.fillRect(F - 26, 88, 53, 4) } }
    if (kind === 'shirt' || kind === 'batik' || kind === 'uniform' || kind === 'vest') { line([F, 0, F, h], dark + '.42)', 1.6); for (let y = 20; y < h; y += 27) { c.fillStyle = 'rgba(245,240,226,.95)'; c.beginPath(); c.arc(F + 3.5, y, 1.8, 0, 7); c.fill() } c.strokeStyle = dark + '.38)'; c.lineWidth = 1.4; c.strokeRect(F + 17, 52, 22, 25); line([F + 17, 58, F + 39, 58], dark + '.3)', 1) }
    if (kind === 'uniform') { c.fillStyle = srgb(new THREE.Color(k.bottom)); c.beginPath(); c.moveTo(F - 5, 4); c.lineTo(F + 5, 4); c.lineTo(F + 7, 84); c.lineTo(F, 94); c.lineTo(F - 7, 84); c.fill(); c.fillStyle = 'rgba(224,170,60,.9)'; c.fillRect(F + 20, 62, 15, 9) }
    if (kind === 'polo') { c.fillStyle = T(.7); c.fillRect(F - 6, 0, 12, 40); for (const y of [12, 27]) { c.fillStyle = '#efe9da'; c.beginPath(); c.arc(F, y, 1.8, 0, 7); c.fill() } }
    if (kind === 'vest') { c.fillStyle = '#ef6a1f'; for (const [a, b] of [[F - 58, F - 9], [F + 9, F + 58]]) c.fillRect(a, 8, b - a, h); c.fillRect(-1, 8, 72, h); c.fillRect(w - 70, 8, 71, h); c.fillStyle = '#e9efc9'; c.fillRect(-1, 104, F - 8, 11); c.fillRect(F + 9, 104, F, 11); for (const x of [F - 44, F + 34]) c.fillRect(x, 8, 9, 98); line([F - 9, 8, F - 9, h], dark + '.5)', 2); line([F + 9, 8, F + 9, h], dark + '.5)', 2) }
    if (kind === 'gamis') { c.fillStyle = T(1.45, .55); c.fillRect(F - 8, 0, 16, 84); for (let y = 8; y < 82; y += 9) { c.fillStyle = T(.5, .8); c.beginPath(); c.arc(F, y, 2, 0, 7); c.fill() } }
    if (kind === 'jacket') {
      const inn = srgb(new THREE.Color(k.inner ?? '#efeadd')); c.fillStyle = inn; c.beginPath(); c.moveTo(F - 21, -1); c.lineTo(F + 21, -1); c.lineTo(F + 3, 58); c.lineTo(F - 3, 58); c.fill(); soft(F, 0, 24, 14, dark + '.35)'); for (const s of [-1, 1]) line([F + s * 21, -1, F + s * 2, 58], dark + '.6)', 3)
      line([F, 58, F, h], dark + '.75)', 3); line([F, 58, F, h], 'rgba(214,210,196,.8)', 1); c.fillStyle = '#d8d3c2'; c.fillRect(F - 1.6, 56, 3.2, 8); for (const s of [-1, 1]) { line([F + s * 24, 128, F + s * 40, 164], dark + '.6)', 2.4); line([F + s * 26, 128, F + s * 42, 164], T(1.6, .6), 1) } line([-3, 60, 58, 46], dark + '.3)', 1.4); line([w + 3, 60, w - 58, 46], dark + '.3)', 1.4); line([F - 62, 46, F - 14, 46], dark + '.28)', 1.3); line([F + 62, 46, F + 14, 46], dark + '.28)', 1.3)
      c.fillStyle = T(.62); c.fillRect(0, h - 15, w, 16); for (let x = 0; x < w; x += 4) { c.fillStyle = dark + '.25)'; c.fillRect(x, h - 15, 1.4, 16) }
    } else line([0, h - 6, w, h - 6], dark + '.25)', 1.2)
  })
  area(SLEEVE, (w, h) => {
    c.fillStyle = T(1); c.fillRect(-3, -3, w + 6, h + 6); pattern(w, h); folds(w, h, 9); soft(0, h / 2, 20, h * .6, dark + '.2)'); soft(w, h / 2, 20, h * .6, dark + '.2)'); soft(w / 2, h * .53, 40, 14, dark + '.16)'); soft(w / 2, h * .53 + 16, 30, 12, 'rgba(255,255,255,.05)')
    if (kind === 'jacket') { c.fillStyle = T(.62); c.fillRect(0, h - 14, w, 15) } else line([0, h - 4, w, h - 4], dark + '.3)', 1.4)
    if (kind === 'vest') { c.fillStyle = '#ef6a1f'; c.fillRect(-1, -1, w + 2, 20) }
  })
  const pants = new THREE.Color(k.bottom), Q = (m: number, a = 1) => srgb(pants, m, a), denim = !k.sarong && k.outfit !== 'uniform' && k.pattern % 3 !== 1
  area(LEG, (w, h) => { // top = hip, bottom = hem, middle = front
    c.fillStyle = Q(1); c.fillRect(-3, -3, w + 6, h + 6); if (denim) { soft(w / 2, 48, 26, 58, Q(2.3, .42)); soft(w / 2, 112, 22, 24, Q(2.2, .36)); soft(2, 60, 20, 50, Q(1.8, .3)); soft(w, 60, 20, 50, Q(1.8, .3)); for (let i = 0; i < 200; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; c.fillRect(r.range(0, w), r.range(0, h), 1, r.range(2, 9)) } }
    for (const x of [w * .25, w * .75]) { line([x, 0, x, h], dark + '.4)', 2); if (denim) line([x + 2.5, 0, x + 2.5, h], 'rgba(214,160,84,.45)', 1) } folds(w, h, 7); for (const [y, a] of [[102, .13], [116, .09], [170, .24], [180, .18]]) line([w * .25, y, w * .5, y + 5, w * .74, y - 1], dark + a + ')', 3); line([0, h - 7, w, h - 7], denim ? 'rgba(214,160,84,.5)' : dark + '.3)', 1.2)
  })
  area(WAIST, (w, h) => { // seat, pockets and belt
    c.fillStyle = Q(1); c.fillRect(-3, -3, w + 6, h + 6); if (denim) soft(128, 40, 70, 24, Q(1.7, .3)); c.fillStyle = k.outfit === 'uniform' ? '#1c1a1a' : '#33231a'; c.fillRect(0, 0, w, 10); c.fillStyle = '#c9b67c'; c.fillRect(121, 1, 14, 8); c.fillStyle = '#33231a'; c.fillRect(124, 3, 8, 4); line([128, 12, 128, 54], dark + '.45)', 1.6); for (const s of [-1, 1]) { line([128 + s * 30, 12, 128 + s * 50, 34], dark + '.45)', 2); const X = 128 + s * 98; c.strokeStyle = dark + '.45)'; c.lineWidth = 1.6; c.strokeRect(X - 13, 24, 26, 26) }
  })
  if (wrapped(k) && !k.sarong) area(CLOTH, (w, h) => { c.fillStyle = Q(1); c.fillRect(-3, -3, w + 6, h + 6); for (let x = 0; x < w; x += 14) { c.fillStyle = dark + '.3)'; c.fillRect(x, 0, 3, h); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x + 5, 0, 5, h) } })
  if (k.sarong) area(CLOTH, (w, h) => { const S0 = new THREE.Color(r.pick(['#6b2f3a', '#2f5a4a', '#34456f', '#5b4a2f'])); c.fillStyle = srgb(S0); c.fillRect(-3, -3, w + 6, h + 6); for (let x = 0; x < w; x += 18) { c.fillStyle = 'rgba(255,240,210,.26)'; c.fillRect(x, 0, 3, h); c.fillStyle = dark + '.28)'; c.fillRect(x + 6, 0, 8, h) } for (let y = 0; y < h; y += 13) { c.fillStyle = 'rgba(255,240,210,.22)'; c.fillRect(0, y, w, 2); c.fillStyle = dark + '.25)'; c.fillRect(0, y + 5, w, 5) } soft(w * .5, h * .5, 12, h, dark + '.4)') })
  area(SHOE, (w, h) => { const s = new THREE.Color(k.shoe ?? '#d9d5ca'); c.fillStyle = srgb(s); c.fillRect(-2, -2, w + 4, h + 4); soft(w / 2, h, 40, 14, dark + '.3)'); c.fillStyle = srgb(s, 1.6, .8); c.fillRect(w * .36, h * .34, w * .28, h * .34); for (let i = 0; i < 4; i++) line([w * .36, h * .36 + i * 5, w * .64, h * .38 + i * 5], 'rgba(245,242,230,.95)', 1.7); line([4, h * .3, w * .3, h * .62], srgb(s, .5, .7), 2.4); line([w - 4, h * .3, w * .7, h * .62], srgb(s, .5, .7), 2.4) })
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

const trunkRows = (k: Look) => { // y, half width, front, back, z of the ring centre
  const B = k.build, belly = (k.age > .5 ? .02 : .004) * clamp((B - .85) * 3, .3, 1.4), o = k.outfit === 'jacket' || k.jacket ? .012 : k.outfit === 'gamis' ? .009 : .004, s = shoulder(k), kid = k.kid ? .9 : 1
  const rows = k.female
    ? [[.85, .178, .115, .138, 0], [.92, .17, .11, .132, 0], [1.0, .15, .1, .112, -.004], [1.08, .128, .092, .094, -.006], [1.16, .132, .098, .094, -.006], [1.23, .146, .122, .1, -.008], [1.285, .152, .132, .102, -.01], [1.34, s - .008, .112, .102, -.014], [1.385, s - .016, .086, .094, -.018], [1.418, s * .78, .066, .078, -.022], [1.444, .088, .054, .064, -.022], [1.464, .06, .05, .054, -.018]]
    : [[.85, .176, .114, .13, 0], [.92, .167, .11, .122, 0], [1.0, .152, .106, .104, -.004], [1.08, .148, .104, .097, -.008], [1.16, .156, .108, .102, -.012], [1.23, .168, .118, .11, -.014], [1.295, s - .004, .122, .116, -.016], [1.345, s + .006, .114, .118, -.02], [1.388, s, .092, .108, -.024], [1.422, s * .82, .07, .088, -.028], [1.45, .1, .058, .07, -.028], [1.472, .066, .054, .058, -.022]]
  const tuck = k.outfit === 'uniform' && k.female ? .024 : k.sarong ? -.013 : 0 // school shirts go in, a shirt over a sarong hangs out
  return rows.map(([y, x, a, b, z], i) => { if (y < 1.05) { x -= tuck; a -= tuck; b -= tuck } const q = i > rows.length - 4 ? .35 : 1, w = (1 + (B - 1) * .7 * q) * (y > 1.3 ? 1 : kid); return [y, x * w + o * q, a * (1 + (B - 1) * .8 * q) * kid + o * q + belly * smooth(.9, 1.04, y) * smooth(1.26, 1.1, y), b * (1 + (B - 1) * .7 * q) * kid + o * q, z] })
}
/** Sarongs and the long school skirt share one shape. */
const wrapped = (k: Look) => k.sarong || (k.outfit === 'uniform' && k.female)
/** Which leg a point follows, soft in the middle so skirts and hems follow both. */
const sideMix = (x: number, soft = .07) => smooth(-soft, soft, x)
function body(k: Look) {
  const S = new Skin(), white = new THREE.Color(1, 1, 1), C = (s: string, m = 1) => new THREE.Color(s).multiplyScalar(m), sk = C(k.skin), kind = k.outfit ?? (k.jacket ? 'jacket' : 'tee'), B = k.build, limb = .72 + B * .28, slim = k.kid ? .86 : k.female ? .9 : 1
  const long = k.female || kind === 'jacket' || (kind === 'batik' && k.pattern > 1) || (kind === 'shirt' && k.pattern > 2)
  const trunk = (p: V3): W4 => { if (p.y < 1.1) { const t = smooth(.97, 1.1, p.y), leg = smooth(.97, .8, p.y) * .95, l = sideMix(p.x); return [J.Hips, (1 - t) * (1 - leg), J.Spine, t, J.HpL, (1 - t) * leg * l, J.HpR, (1 - t) * leg * (1 - l)] } return p.y < 1.36 ? pair(J.Spine, J.Chest, smooth(1.12, 1.29, p.y)) : pair(J.Chest, J.Neck, smooth(1.44, 1.52, p.y) * .8) }
  const T = trunkRows(k), span = (R: number[][]) => R.map(q => (q[0] - R[0][0]) / (R[R.length - 1][0] - R[0][0])); S.add(T.map(([y, x, a, b, z]) => ring(16, 0, y, z, x, a, b, y > 1.4 ? 2 : 2.35)), TORSO, white, trunk, { vs: span(T) })
  // neck, with a collar for clothes that have one
  const nk = k.female || k.kid ? .84 : 1.06; S.add([[1.43, .064, -.022], [1.468, .056, -.014], [1.5, .052, -.004], [1.545, .054, .008], [1.575, .056, .014]].map(([y, q, z]) => ring(10, 0, y, z, q * nk, q * nk, q * nk * 1.05)), WHITE, sk, p => pair(J.Neck, J.Head, smooth(1.47, 1.55, p.y)))
  if (/jacket|shirt|batik|polo|uniform|vest/.test(kind) && k.head !== 'hijab') { const h = kind === 'jacket' ? .042 : .032, q = kind === 'jacket' ? .08 : .075, col = C(k.top, kind === 'polo' ? .7 : .86); S.add([[1.448, q + .012], [1.448 + h, q], [1.442 + h, q - .008], [1.45, q - .01]].map(([y, a], i) => ring(12, 0, y, -.02, a, a * (i === 1 || i === 2 ? .86 : .95), a).map((p, j) => { const f = 1 - Math.abs((j % 12) / 6 - 1); if (i === 1 || i === 2) p.y -= .024 * smooth(.6, 1, f); return p })), WHITE, col, () => pair(J.Chest, J.Neck, .45)) }
  for (const s of [1, -1]) {
    const [sh, el, ha, fi, hp, kn, an, to] = s > 0 ? [J.ShL, J.ElL, J.HaL, J.FiL, J.HpL, J.KnL, J.AnL, J.ToL] : [J.ShR, J.ElR, J.HaR, J.FiR, J.HpR, J.KnR, J.AnR, J.ToR], ax = shoulder(k), z0 = -.022
    const aw = (p: V3): W4 => p.y > 1.27 ? pair(J.Chest, sh, smooth(ax - .1, ax - .01, Math.abs(p.x)) * smooth(1.465, 1.32, p.y)) : p.y > .98 ? pair(sh, el, smooth(1.18, 1.07, p.y)) : pair(el, ha, smooth(.9, .855, p.y))
    const arm = (R: number[][], reg: Reg, col: THREE.Color, add: number, b = false) => S.add(R.map(([y, q, x = 0]) => ring(9, s * (ax + x), y, z0, (q + add) * limb * slim, (q * 1.06 + add) * limb * slim, (q * 1.08 + add) * limb * slim, 2.1)), reg, col, aw, { b, vs: span(R) })
    // rows run from the cuff up to the shoulder, so the sheet reads top = shoulder
    const cap = [[1.265, .058, .004], [1.31, .063, .006], [1.352, .065, .004], [1.385, .06, -.006], [1.412, .046, -.02], [1.43, .022, -.036]]
    if (long) arm([[.868, .035], [.9, .041], [.96, .045], [1.03, .048], [1.09, .05], [1.12, .051], [1.15, .051], [1.205, .054], ...cap], SLEEVE, white, .005, true)
    else { arm([[1.165, .056], [1.205, .056], ...cap], SLEEVE, white, .008, true); arm([[.862, .027], [.9, .03], [.96, .036], [1.03, .041], [1.075, .041], [1.12, .042], [1.165, .045], [1.21, .048]], WHITE, sk, 0) }
    // hand: palm, four fingers with a relaxed curl, thumb
    const H = (k.female ? .92 : 1.1) * (k.kid ? .9 : 1), hx = s * ax, P = (x: number, y: number, z: number) => v3(hx + s * x * H, .867 + (y - .867) * H, z0 + z * H), hs = C(k.skin, .97), hw = (p: V3): W4 => pair(ha, fi, smooth(.8, .775, p.y))
    S.add([[.885, .021, .026, 0], [.855, .019, .031, .002], [.822, .017, .04, .005], [.79, .0145, .042, .006], [.772, .011, .037, .006]].map(([y, x, z, o]) => ring(8, hx, .867 + (y - .867) * H, z0 + o * H, x * H, z * H, z * H, 2.7)), WHITE, hs, p => p.y > .87 ? pair(el, ha, smooth(.9, .855, p.y)) : hw(p), { b: true })
    const digit = (q: V3[], R: number[], n: number, w: W4) => S.add(q.map((c, i) => knob(n, c, R[i] * H, v3().subVectors(q[Math.min(3, i + 1)], q[Math.max(0, i - 1)]))), WHITE, hs, () => w, { b: true })
    for (const [z, L] of [[.036, .07], [.0145, .082], [-.0075, .077], [-.0285, .06]]) digit([P(0, .79, z), P(-.002, .79 - L * .42, z * .98), P(-.013, .79 - L * .76, z * .95), P(-.03, .79 - L, z * .92)], [.0108, .0102, .0092, .0055], 5, [fi, 1])
    digit([P(-.004, .85, .024), P(-.012, .822, .046), P(-.018, .79, .055), P(-.021, .768, .054)], [.014, .0135, .0115, .006], 6, [ha, 1])
    // legs
    const lw = (p: V3): W4 => { if (p.y > .74) { const t = smooth(.97, .8, p.y); return [J.Hips, 1 - t, hp, t] } return p.y > .25 ? pair(hp, kn, smooth(.565, .425, p.y)) : pair(kn, an, smooth(.13, .04, p.y) * .45) }
    const leg = (R: number[][], reg: Reg, col: THREE.Color, add: number) => S.add(R.map(([y, x, f, b, o = 0, z = 0]) => ring(10, s * (HIP_X + o), y, z, (x + add) * limb * slim, (f + add) * limb * slim, (b + add) * limb * slim, 2.15)), reg, col, lw, { vs: span(R) })
    const calf = [[.09, .031, .033, .036], [.16, .035, .035, .044], [.25, .044, .04, .058], [.34, .051, .045, .062], [.42, .05, .05, .054], [.49, .052, .057, .05], [.55, .056, .06, .054]]
    if (wrapped(k)) leg(calf.slice(0, 5), WHITE, k.sarong ? sk : C('#e9e6dd'), 0)
    else if (k.shorts) { leg(calf, WHITE, sk, 0); leg([[.47, .078, .084, .082], [.53, .078, .084, .082], [.62, .081, .087, .088], [.72, .085, .091, .1], [.81, .088, .095, .112, -.004], [.89, .084, .09, .108, -.012]], LEG, white, .004) }
    else leg([[.036, .062, .078, .062, 0, .006], [.075, .06, .074, .064, 0, .004], [.13, .056, .06, .062], [.22, .056, .054, .066], [.32, .06, .057, .071], [.41, .061, .062, .065], [.455, .061, .067, .06], [.495, .062, .069, .06], [.535, .064, .069, .063], [.61, .07, .074, .072], [.7, .078, .082, .084], [.79, .086, .091, .106, -.002], [.865, .083, .09, .108, -.01], [.915, .066, .076, .09, -.02]], LEG, white, k.female ? .007 : 0)
    // shoes or sandals: the front part bends with the toes
    const fw = (p: V3): W4 => pair(an, to, smooth(.09, .126, p.z)), fx = s * HIP_X, F = k.kid ? .92 : k.female ? .93 : 1
    const plan = [[-.078, .02], [-.066, .034], [-.025, .038], [.03, .038], [.075, .045], [.115, .049], [.15, .045], [.178, .033], [.193, .013]].map(([z, w]) => [z * F, w * F]), toeIn = (z: number) => s * -.006 * smooth(.06, .19, z)
    const slab = (y0: number, y1: number, e: number, col: THREE.Color) => S.add(plan.map(([z, w]) => { const x = fx + toeIn(z), q = w + e; return [v3(x - q, y0, z), v3(x - q, y1, z), v3(x + q, y1, z), v3(x + q, y0, z), v3(x - q, y0, z)] }), WHITE, col, fw, { a: true, b: true })
    const upper = (top: number[], reg: Reg, col: THREE.Color, thin = 0) => S.add(plan.map(([z, w0], i) => { const x = fx + toeIn(z), h = top[i], w = w0 - thin; return [[0, .016], [-1, .018], [-.98, .55], [-.56, .95], [0, 1], [.56, .95], [.98, .55], [1, .018], [0, .016]].map(([a, b]) => v3(x + a * w, b < .02 ? b : b * h, z)) }), reg, col, fw, { a: true, b: true, us: [0, .1, .25, .38, .5, .62, .75, .9, 1] })
    if (k.sandals) { upper([.05, .072, .084, .08, .062, .046, .037, .032, .026], WHITE, sk, .007); slab(0, .017, .001, C('#2b2a2c')); const st = C(new Rng(k.seed).pick(['#2f74bd', '#3d9c55', '#d8392e', '#2b2a2c'])); for (const e of [-1, 1]) S.add([[.118, 0, .046], [.09, e * .024, .068], [.058, e * .042, .05], [.04, e * .043, .022]].map(([z, x, y]) => knob(4, v3(fx + x * F, y * F + .004, z * F), .0065, v3(e, .2, -1))), WHITE, st, fw) }
    else { upper([.058, .08, .092, .09, .074, .058, .048, .04, .028], SHOE, white); slab(0, .024, .003, C(k.shoe === '#d9d5ca' ? '#b9a27e' : '#d8d3c5')) }
  }
  // seat of the trousers
  const kd = k.kid ? .88 : 1; if (!wrapped(k)) S.add([[.78, .045, .04, .05], [.8, .11, .07, .086], [.85, .154, .094, .112], [.92, .156, .1, .114], [.98, .15, .098, .106]].map(([y, x, f, b]) => ring(16, 0, y, -.002, x * (.55 + B * .45) * kd, f * (.4 + B * .6) * kd, b * (.4 + B * .6) * kd, 2.4)), WAIST, white, p => { const t = smooth(.93, .78, p.y) * .75, l = sideMix(p.x, .05); return [J.Hips, 1 - t, J.HpL, t * l, J.HpR, t * (1 - l)] }, { a: true })
  const skirt = (p: V3): W4 => { const l = sideMix(p.x, .11), t = smooth(.98, .74, p.y), q = smooth(.6, .36, p.y); if (q <= 0) return [J.Hips, 1 - t, J.HpL, t * l, J.HpR, t * (1 - l)]; return [J.HpL, (1 - q) * l, J.HpR, (1 - q) * (1 - l), J.KnL, q * l, J.KnR, q * (1 - l)] }
  if (wrapped(k)) S.add([[.16, .176, .128, .142], [.3, .17, .122, .142], [.45, .168, .122, .142], [.58, .17, .124, .142], ...(k.sarong ? [[.72, .17, .12, .134], [.8, .163, .108, .12], [.87, .15, .092, .1], [.94, .134, .078, .08]] : [[.72, .174, .124, .142], [.85, .172, .12, .138], [.96, .16, .112, .12], [1.0, .154, .106, .112]])].map(([y, x, f, b]) => ring(18, 0, y, 0, x * kd, f * kd, b * kd, 2.3)), CLOTH, white, skirt)
  else if (kind === 'gamis') { const low = k.pattern % 2 ? .13 : .6; S.add([0, .25, .5, .75, 1, 1.12].map(t => low + (.9 - low) * t).map(y => { const f = smooth(1, .13, y) * .05; return ring(18, 0, y, -.002, (.168 + f) * (.5 + B * .5), (.112 + f) * (.5 + B * .5), (.134 + f) * (.5 + B * .5), 2.2) }), TORSO, white, skirt, { vs: [0, .02, .04, .06, .08, .14] }) }
  // head
  const hw: W4 = [J.Head, 1], surf = (us: number[], vs: number[], f: (u: number, v: number) => V3, reg: Reg, col: THREE.Color) => S.add(vs.map(v => us.map(u => f(u, v))), reg, col, () => hw, { us, vs })
  surf(faceU, faceV, (u, v) => HX(u, v, k), FACE, white)
  const H = C(k.hair), fd = (u: number) => Math.abs(u - .5) * 2, U = Array.from({ length: 25 }, (_, i) => i / 24), V = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n), up = (y: number, x: number, f: number, b = f, z = 0, n = 14) => ring(n, 0, y, .012 + z, x, f, b, 2.1).map(p => p.add(HO))
  const edge = (side: number, front: number) => (u: number) => lerp(front + .006 * Math.sin(u * 60) + (u - .5) * .1, side, smooth(.24, .5, fd(u))), above = (e: (u: number) => number, f: (u: number, v: number) => V3) => (u: number, v: number) => f(u, lerp(e(u), 1, v))
  if (k.head === 'hijab') {
    const hc = C(k.hijab), w = shoulder(k), hood = (u: number, v: number) => { return HX(u, v, k, .17) }, arch = (u: number) => Math.sqrt(Math.max(0, 1 - ((u - .5) / .168) ** 2)), U2 = Array.from({ length: 33 }, (_, i) => i / 32)
    surf(U2, V(8), above(u => .47 + arch(u) * .2, hood), WHITE, hc); surf(U2, V(5), (u, v) => hood(u, lerp(.1, .47 - arch(u) * .3, v)), WHITE, hc.clone().multiplyScalar(.93))
    S.add([[1.55, .09, .086, .03], [1.51, .098, .094, .026], [1.475, .112, .11, .012], [1.428, w + .012, .114, -.006], [1.385, w + .07, .14, -.01], [1.32, w + .078, .163, -.007], [1.24, w + .042, .18, -.004]].map(([y, x, z, o], i) => ring(18, 0, y, o, x, z, z * .92, i > 3 ? 2.5 : 2.1).map((p, j) => { if (i < 2) p.y += lerp(.02, i ? -.036 : -.056, smooth(.35, .95, 1 - Math.abs(j / 9 - 1))); return p })), WHITE, hc, p => p.y > 1.45 ? pair(J.Neck, J.Head, smooth(1.45, 1.54, p.y) * .7) : Math.abs(p.x) > .1 && p.y > 1.3 ? [J.Chest, .72, p.x > 0 ? J.ShL : J.ShR, .28] : [J.Chest, 1])
  } else {
    surf(U, V(9), above(edge(k.female ? .3 : .33, k.head === 'side' ? .665 : .69), (u, v) => { const q = HX(u, v, k, .035 + smooth(.5, .8, v) * (k.head === 'side' ? .085 : .05)); if (k.head === 'side' && v > .6 && fd(u) < .5) { q.y += .012 + .008 * Math.sin(u * 22); q.z += .009 } return q }), WHITE, H)
    if (k.head === 'bun') S.add([[1.71, .01], [1.695, .034], [1.655, .046], [1.62, .034], [1.605, .01]].map(([y, q]) => up(y, q, q, q, -.115, 9)), WHITE, H, () => hw)
    if (k.head === 'long') S.add([[1.68, .07, .05, -.05], [1.58, .088, .05, -.066], [1.46, .092, .045, -.1], [1.36, .08, .034, -.146], [1.29, .05, .02, -.162]].map(([y, x, z, o]) => up(y, x, z, z, o, 12)), WHITE, H, p => p.y > 1.5 ? hw : pair(J.Head, J.Chest, .55), { a: true, b: true })
    if (k.head === 'peci') S.add([[1.652, .094, .114], [1.725, .092, .111], [1.752, .085, .103]].map(([y, x, z]) => up(y, x, z)), WHITE, C('#17171b'), () => hw, { b: true })
    if (k.head === 'cap' || k.head === 'beanie') { const cc = C(k.outfit === 'uniform' ? k.bottom : k.top, .8); surf(U, V(8), (u, v) => HX(u, lerp(.655, 1, v), k, k.head === 'beanie' ? .16 : .12), WHITE, cc); if (k.head === 'cap') S.add([1.645, 1.655].map(y => ring(12, 0, y, .13, .07, .078, .07, 2.6).map(p => { p.y -= smooth(.12, .2, p.z) * .014; return p.add(HO) })), WHITE, cc, () => hw, { a: true, b: true }); else S.add([[1.622, .096, .114], [1.66, .1, .118], [1.672, .09, .108]].map(([y, x, z]) => up(y, x, z, z, -.006, 16)), WHITE, cc.clone().multiplyScalar(.75), () => hw) }
  }
  // things people carry
  if (k.carry === 'bag') { const bc = C(new Rng(k.seed + 3).pick(['#c9472f', '#e6e2d6', '#2f6fae', '#2d8a57', '#6b4a33'])), x = -shoulder(k) - .012, w: W4 = [J.HaR, 1]; S.add([[.38, .035, .1], [.4, .052, .13], [.56, .05, .125], [.62, .022, .11]].map(([y, a, b]) => ring(8, x, y, -.02, a, b, b, 3)), WHITE, bc, () => w, { a: true, b: true }); for (const z of [-.05, .05]) S.add([v3(x, .6, z - .02), v3(x, .7, z * .7 - .02), v3(x, .765, z * .3 - .02)].map(p => knob(4, p, .006, v3(0, 1, 0))), WHITE, bc.clone().multiplyScalar(.7), () => w) }
  if (k.carry === 'phone') S.add([.7, .702, .835, .837].map((y, i) => ring(4, -shoulder(k) + .022, y, .022, i % 3 ? .007 : .004, i % 3 ? .036 : .033, i % 3 ? .036 : .033, 6)), WHITE, C('#15171b'), () => [J.HaR, 1], { a: true, b: true })
  return S.done()
}

/* ------------------------------------------------------------------ *
 *  3. MOTION TABLES. Our own keys: [part of the cycle 0..1, value].   *
 *     0 = the heel of that leg touches the ground. Degrees or metres. *
 * ------------------------------------------------------------------ */
type Key = [number, number]
const N = 128
/** Periodic keyed curve, eased with limited tangents so it never overshoots a key, baked to a small table. */
function curve(keys: Key[]) {
  const n = keys.length, t = new Float32Array(N + 1), at = (i: number) => keys[((i % n) + n) % n], X = (i: number) => at(i)[0] + Math.floor(i / n)
  const slope = (i: number) => { const a = (at(i)[1] - at(i - 1)[1]) / (X(i) - X(i - 1)), b = (at(i + 1)[1] - at(i)[1]) / (X(i + 1) - X(i)); if (a * b <= 0) return 0; const m = (a + b) / 2; return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(a), Math.abs(b))) }
  for (let s = 0; s <= N; s++) { const p = s / N; let i = -1; while (X(i + 1) <= p) i++; const h = X(i + 1) - X(i), u = (p - X(i)) / h, u2 = u * u, u3 = u2 * u; t[s] = (2 * u3 - 3 * u2 + 1) * at(i)[1] + (u3 - 2 * u2 + u) * h * slope(i) + (3 * u2 - 2 * u3) * at(i + 1)[1] + (u3 - u2) * h * slope(i + 1) }
  return t
}
const read = (t: Float32Array, p: number) => { const q = (p - Math.floor(p)) * N, i = q | 0; return t[i] + (t[i + 1] - t[i]) * (q - i) }
/** Same shape on every step (keys cover half a cycle). */
const both = (k: Key[]) => curve([...k, ...k.map(([p, v]): Key => [p + .5, v])])
/** Mirrored on the other step (keys cover half a cycle). */
const flip = (k: Key[]) => curve([...k, ...k.map(([p, v]): Key => [p + .5, -v])])
const WALK = {
  duty: .6, front: .42, wide: .06,
  //           contact     loading      passing      heel rise    toe-off      knee drive   mid swing    reach
  hip: curve([[0, 25], [.12, 20], [.30, 3], [.48, -13], [.60, -4], [.70, 15], [.82, 29], [.93, 28]]),
  knee: curve([[0, 3], [.12, 17], [.30, 8], [.46, 6], [.60, 40], [.70, 60], [.82, 34], [.94, 4]]),
  foot: curve([[0, 22], [.09, 1], [.12, 0], [.34, 0], [.46, -13], [.60, -52], [.68, -46], [.79, -8], [.90, 14], [.97, 22]]),
  clear: curve([[0, 0], [.60, 0], [.70, .02], [.80, .024], [.90, .03], [.97, .012]]),
  bob: both([[0, -.026], [.07, -.038], [.29, -.004], [.40, -.01]]), sway: flip([[0, .002], [.12, .013], [.27, .024], [.42, .012]]),
  drop: flip([[0, 0], [.10, 3.4], [.22, 4.4], [.40, 1.2]]), yaw: flip([[0, -8], [.14, -5], [.32, 2.5], [.44, 7]]), chest: flip([[0, 15], [.10, 14], [.32, -2], [.44, -13]]), tilt: flip([[0, -.5], [.12, -4], [.26, -4.6], [.42, -1]]), nod: both([[0, .5], [.10, 2.2], [.30, -.6]]),
  arm: curve([[0, -19], [.07, -21], [.30, -3], [.50, 19], [.58, 22], [.80, 3]]), elbow: curve([[0, 11], [.18, 8], [.48, 22], [.60, 27], [.82, 18]]), out: curve([[0, 9], [.30, 8], [.56, 5]]), turn: curve([[0, -2], [.55, 6]]), wrist: curve([[.05, -6], [.6, 8]]), grip: curve([[0, 26], [.5, 30]]), shrug: curve([[0, 0], [.55, .5]]),
  lean: [1.5, 1.5, 2.5, -4],
}
type Gait = typeof WALK
const JOG: Gait = {
  duty: .335, front: .4, wide: .042,
  hip: curve([[0, 32], [.13, 22], [.335, -23], [.45, -16], [.62, 18], [.80, 46], [.91, 42]]),
  knee: curve([[0, 20], [.14, 42], [.335, 20], [.48, 78], [.62, 102], [.80, 72], [.92, 26]]),
  foot: curve([[0, 9], [.05, 0], [.17, 0], [.26, -24], [.335, -56], [.44, -62], [.62, -40], [.80, -6], [.92, 9]]),
  clear: curve([[0, 0], [.335, 0], [.45, .05], [.62, .10], [.80, .10], [.93, .05]]),
  bob: both([[0, -.052], [.13, -.10], [.30, -.05], [.42, -.018]]), sway: flip([[0, .003], [.14, .015], [.34, .008]]),
  drop: flip([[0, 0], [.12, 4.6], [.26, 3], [.42, -1]]), yaw: flip([[0, -10], [.16, -4], [.34, 8], [.44, 11]]), chest: flip([[0, 25], [.10, 22], [.30, -8], [.42, -24]]), tilt: flip([[0, 0], [.14, -4.5], [.34, -1]]), nod: both([[0, 0], [.14, 3.4], [.34, -1.4]]),
  arm: curve([[0, -39], [.06, -42], [.28, -14], [.50, 13], [.57, 16], [.80, -13]]), elbow: curve([[0, 86], [.20, 78], [.50, 98], [.60, 100], [.82, 90]]), out: curve([[0, 15], [.55, 9]]), turn: curve([[0, 4], [.55, 22]]), wrist: curve([[0, 2], [.5, 6]]), grip: curve([[0, 58], [.5, 62]]), shrug: curve([[0, .5], [.55, 1.2]]),
  lean: [5, 6, 5, -12],
}
const SPRINT: Gait = {
  duty: .245, front: .42, wide: .03,
  hip: curve([[0, 36], [.10, 20], [.245, -25], [.36, -20], [.52, 16], [.70, 60], [.80, 66], [.92, 48]]),
  knee: curve([[0, 20], [.10, 36], [.245, 14], [.38, 84], [.52, 122], [.70, 106], [.82, 62], [.93, 22]]),
  foot: curve([[0, 2], [.05, -4], [.12, -10], [.245, -60], [.36, -68], [.52, -44], [.72, -8], [.90, 5]]),
  clear: curve([[0, 0], [.245, 0], [.36, .08], [.55, .18], [.75, .18], [.92, .06]]),
  bob: both([[0, -.07], [.10, -.105], [.26, -.055], [.38, -.028]]), sway: flip([[0, .002], [.12, .01], [.3, .004]]),
  drop: flip([[0, 0], [.10, 4.5], [.24, 3], [.40, -2]]), yaw: flip([[0, -13], [.14, -4], [.28, 10], [.42, 14]]), chest: flip([[0, 32], [.08, 28], [.26, -10], [.42, -31]]), tilt: flip([[0, 0], [.12, -4], [.32, 0]]), nod: both([[0, 0], [.12, 2.6], [.32, -1.2]]),
  arm: curve([[0, -47], [.05, -50], [.26, -10], [.48, 44], [.55, 48], [.78, -6]]), elbow: curve([[0, 86], [.14, 70], [.28, 80], [.52, 110], [.62, 108], [.82, 96]]), out: curve([[0, 17], [.52, 9]]), turn: curve([[0, 2], [.52, 15]]), wrist: curve([[0, -4], [.5, 8]]), grip: curve([[0, 50], [.5, 56]]), shrug: curve([[0, 1], [.55, 1.6]]),
  lean: [11, 10, 5, -19],
}
/** Length of a full cycle (two steps) for a speed, both in body units. */
const STRIDE: Key[] = [[0, .55], [.6, .95], [1.1, 1.24], [1.7, 1.47], [2.4, 1.86], [3.4, 2.44], [4.6, 2.98], [6.2, 3.52], [8, 3.8]]
const strideAt = (v: number) => { let i = 0; while (i < STRIDE.length - 2 && STRIDE[i + 1][0] < v) i++; return lerp(STRIDE[i][1], STRIDE[i + 1][1], clamp((v - STRIDE[i][0]) / (STRIDE[i + 1][0] - STRIDE[i][0]))) }

/** Whole-body pose. a = arm forward, o = arm out, t = arm turned in, e = elbow, w = wrist, g = grip, u = shoulder up (cm); h, k, f = hip, knee, foot of a leg in the air. */
const CH = ['px', 'py', 'pz', 'hp', 'hy', 'hr', 'sp', 'sr', 'cp', 'cy', 'cr', 'np', 'ny', 'nr', 'aL', 'oL', 'tL', 'eL', 'wL', 'gL', 'uL', 'aR', 'oR', 'tR', 'eR', 'wR', 'gR', 'uR', 'hL', 'kL', 'fL', 'hR', 'kR', 'fR'] as const
type Ch = typeof CH[number]
type Pose = Record<Ch, number>
const ZERO = Object.fromEntries(CH.map(c => [c, 0])) as Pose
/** Short names without L/R set both sides. */
const pose = (p: Partial<Pose> & Partial<Record<'a' | 'o' | 't' | 'e' | 'w' | 'g' | 'u' | 'h' | 'k' | 'f', number>>): Pose => { const z = { ...ZERO }; for (const n of ['a', 'o', 't', 'e', 'w', 'g', 'u', 'h', 'k', 'f'] as const) if (p[n] !== undefined) z[`${n}L`] = z[`${n}R`] = p[n]!; for (const c of CH) if (p[c] !== undefined) z[c] = p[c]!; return z }
const mixInto = (o: Pose, a: Pose, b: Pose, t: number) => { for (const c of CH) o[c] = a[c] + (b[c] - a[c]) * t; return o }
type Clip = [number, Pose][]
const ease = (t: number) => t * t * (3 - 2 * t)
const play = (c: Clip, t: number, out: Pose) => { let i = 0; while (i < c.length - 2 && c[i + 1][0] <= t) i++; const [a, A] = c[i], [b, B] = c[i + 1]; return mixInto(out, A, B, ease(clamp((t - a) / (b - a)))) }

const STAND = pose({ py: 0, hp: 1, sp: 1, cp: 2.5, np: -3, a: -3, o: 7.5, t: 8, e: 14, g: 26, w: 2 })
/** Before a jump the arms load back and the knees sink. Seconds. */
const CROUCH: Clip = [[0, STAND], [.12, pose({ py: -.2, pz: -.045, hp: 20, sp: 13, cp: 9, np: -22, a: -52, o: 14, e: 22, g: 44, u: -1 })]]
const CROUCH_RUN: Clip = [[0, STAND], [.075, pose({ py: -.13, pz: -.02, hp: 9, sp: 8, cp: 6, np: -14, a: -40, o: 18, e: 58, g: 56 })]]
/** In the air the key axis is vertical speed: 1 = just left the ground, 0 = highest point, -1 = falling as fast as it rose. */
const AIR: Clip = [
  [-1.9, pose({ hp: 4, sp: 3, cp: 2, np: 6, a: 26, o: 64, e: 32, g: 16, u: 2.5, hL: 26, kL: 30, fL: 4, hR: 14, kR: 28, fR: -4 })],
  [-1, pose({ hp: 6, sp: 5, cp: 3, np: 2, a: 30, o: 44, t: 4, e: 36, g: 20, u: 1.6, hL: 25, kL: 30, fL: 2, hR: 18, kR: 28, fR: -4 })],
  [-.25, pose({ hp: 12, sp: 9, cp: 5, np: -5, a: 50, o: 30, t: 8, e: 50, g: 26, u: 2, hL: 50, kL: 74, fL: -14, hR: 40, kR: 70, fR: -20 })],
  [.2, pose({ hp: 9, sp: 6, cp: 1, np: -5, a: 72, o: 24, t: 10, e: 52, g: 30, u: 3, hL: 40, kL: 72, fL: -32, hR: 30, kR: 64, fR: -36 })],
  [.72, pose({ hp: 2, sp: -1, cp: -4, np: 0, a: 78, o: 18, t: 9, e: 40, g: 32, u: 3.4, hL: 6, kL: 24, fL: -56, hR: 1, kR: 22, fR: -58 })],
  [1, pose({ py: .015, hp: -1, sp: -4, cp: -6, np: 3, a: 62, o: 15, t: 8, e: 34, g: 34, u: 3, hL: -4, kL: 12, fL: -56, hR: -6, kR: 12, fR: -58 })]]
/** Running jump: one knee drives, the other leg trails, arms opposite. Written for the left knee in front. */
const LEAP: Clip = [
  [-1.9, pose({ hp: 6, sp: 5, cp: 3, np: 2, aL: 10, oL: 58, eL: 40, aR: 36, oR: 52, eR: 44, g: 18, u: 2, hL: 34, kL: 22, fL: 6, hR: 4, kR: 48, fR: -26 })],
  [-1, pose({ hp: 8, sp: 6, cp: 4, np: -4, cy: 4, aL: -14, oL: 40, eL: 48, aR: 34, oR: 34, eR: 56, g: 26, u: 1.5, hL: 35, kL: 18, fL: 8, hR: -8, kR: 56, fR: -34 })],
  [-.1, pose({ hp: 9, sp: 7, cp: 4, np: -9, cy: 12, aL: -38, oL: 30, eL: 58, aR: 54, oR: 18, tR: 18, eR: 66, g: 40, u: 2, hL: 62, kL: 58, fL: -4, hR: -20, kR: 70, fR: -48 })],
  [1, pose({ py: .01, hp: 5, sp: 3, cp: 0, np: -6, hy: 8, cy: 18, aL: -52, oL: 22, eL: 64, aR: 62, oR: 12, tR: 22, eR: 84, g: 52, uL: 1, uR: 3, hL: 58, kL: 84, fL: -14, hR: -27, kR: 14, fR: -62 })]]
/** Landing: 0 = touch down, 1 = fully absorbed, 2 = standing again. Depth is scaled by how hard it was. */
const ABSORB: Clip = [
  [0, pose({ py: -.03, hp: 6, sp: 5, cp: 3, a: 26, o: 38, t: 4, e: 34, g: 22, u: 1 })],
  [1, pose({ py: -.27, pz: -.05, hp: 27, sp: 17, cp: 10, np: -26, a: -4, o: 27, t: 6, e: 26, g: 24, u: -2 })],
  [1.16, pose({ py: -.25, pz: -.045, hp: 25, sp: 17, cp: 11, np: -24, a: 2, o: 20, t: 8, e: 28, g: 26, u: -1.6 })],
  [2, STAND]]
/** After a high fall: down on the haunches with a hand out, sway, push up through one knee. Seconds. */
const STAGGER: Clip = [
  [0, ABSORB[0][1]],
  [.1, pose({ py: -.36, pz: -.06, hp: 36, sp: 24, cp: 14, np: -20, a: 30, o: 30, e: 20, g: 18, w: -20 })],
  [.24, pose({ py: -.44, pz: -.03, hp: 44, sp: 28, cp: 18, np: -14, hr: 4, aL: 40, oL: 26, eL: 34, aR: 52, oR: 20, eR: 8, gR: 6, wR: -50, gL: 20 })],
  [.5, pose({ py: -.4, pz: .02, hp: 42, sp: 26, cp: 16, np: 4, hr: -5, sr: -4, aL: 28, oL: 30, eL: 46, aR: 44, oR: 22, eR: 18, gR: 10, wR: -30, gL: 24 })],
  [.86, pose({ py: -.24, hp: 30, sp: 20, cp: 14, np: -4, hr: 5, sr: 4, aL: 30, oL: 8, tL: 18, eL: 28, wL: -20, aR: 4, oR: 26, eR: 34, g: 24 })],
  [1.15, pose({ py: -.09, hp: 12, sp: 11, cp: 9, np: 6, hr: -2, aL: 14, oL: 10, eL: 26, aR: -4, oR: 16, eR: 26, g: 26 })],
  [1.5, STAND]]
/** Door side of a car: reach, dip under the roof line, sit. Written for a door on the person's left hand (nose of the car ahead). */
const BOARD: Clip = [
  [0, STAND],
  [.22, pose({ py: -.03, hp: 5, sp: 5, cp: 4, np: 8, cy: 16, ny: 24, aL: 46, oL: 34, eL: 24, gL: 50, aR: -8, oR: 12, eR: 22 })],
  [.42, pose({ py: -.06, hp: 8, sp: 7, cp: 5, np: 6, cy: 10, ny: 20, aL: 30, oL: 40, eL: 50, gL: 58, aR: 24, oR: 16, eR: 40 })],
  [.78, pose({ py: -.33, pz: -.05, hp: 26, hr: -10, sp: 28, sr: -8, cp: 14, np: -6, aL: 52, oL: 14, eL: 52, gL: 50, aR: 40, oR: 26, eR: 44 })],
  [.98, pose({ py: -.44, pz: -.12, hp: 6, hr: -5, sp: 16, sr: -4, cp: 8, np: -6, aL: 50, oL: 10, eL: 60, gL: 56, aR: 46, oR: 10, eR: 56 })]]

/* ------------------------------------------------------------------ *
 *  4. THE PERSON: tables in, joint angles out.                        *
 * ------------------------------------------------------------------ */
/** on = planted; x, y, z, yaw = planted spot in the world; st = progress of a small standing step (-1 = none); a = ankle now, body space; e.. = fading leftover of the previous rule. */
type Foot = { s: number; on: boolean; x: number; y: number; z: number; yaw: number; slope: number; st: number; sd: number; sx: number; sy: number; sz: number; sp: number; syaw: number; a: V3; av: V3; pv: number; pitch: number; toe: number; fy: number; e: V3; ep: number; ey: number; et: number; ed: number; raw: boolean; gy: number; gt: number; free: boolean; ph: number; du: number }
const mkFoot = (s: number): Foot => ({ s, on: true, x: 0, y: 0, z: 0, yaw: 0, slope: 0, st: -1, sd: .3, sx: 0, sy: 0, sz: 0, sp: 0, syaw: 0, a: v3(s * .1, SOLE, 0), av: v3(), pv: 0, pitch: 0, toe: 0, fy: 0, e: v3(), ep: 0, ey: 0, et: 1, ed: 1, raw: false, gy: 0, gt: 0, free: false, ph: 0, du: .6 })
type Style = { stride: number; arms: number; sway: number; stoop: number; wide: number; bounce: number; toe: number; crouch: number; carry: Carry }
const D = Math.PI / 180, wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI }, frac = (x: number) => x - Math.floor(x)
/** Where the ankle is when the foot is pitched: rolls over the heel (toes up) or over the ball (heel up). Forward and up, from the ground point under the flat ankle. */
const roll = (deg: number, o: { f: number; u: number }) => { const a = deg * D, c = Math.cos(a), s = Math.sin(a); if (deg >= 0) { const f = -HEEL_Z, u = SOLE; o.f = HEEL_Z + f * c - u * s; o.u = f * s + u * c } else { const f = -TOE.z, u = -TOE.y; o.f = TOE.z + f * c - u * s; o.u = SOLE + TOE.y + f * s + u * c } return o }
/** Lowest point of the sole for an ankle height, a foot pitch and a toe bend. */
const soleLow = (y: number, pitch: number, toe: number) => { const c = Math.cos(pitch * D), s = Math.sin(pitch * D), t = (pitch + toe) * D, jy = y + TOE.z * s + TOE.y * c; return Math.min(y + HEEL_Z * s - SOLE * c, jy - .028, jy + TOE_TIP * Math.sin(t) - .028 * Math.cos(t)) }
/** Damped spring in small steps: [value, speed]. */
const spring = (x: number, v: number, to: number, w: number, z: number, dt: number): [number, number] => { let n = Math.max(1, Math.ceil(dt / .017)); const h = dt / n; for (; n > 0; n--) { v += ((to - x) * w * w - 2 * z * w * v) * h; x += v * h } return [x, v] }
const M4 = new THREE.Matrix4(), X = v3(), Y = v3(), Z = v3(), dv = v3(), H0 = v3(), T0 = v3(), T1 = v3(), T2 = v3(), T3 = v3(), qH = new THREE.Quaternion(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qF = new THREE.Quaternion(), eu = new THREE.Euler(), O = { f: 0, u: 0 }
const SHARED = new WeakMap<Look, { g: THREE.BufferGeometry; m: THREE.Material }>()

/**
 * A walking, running, standing person. Move `g.position`, set `heading` and `g.rotation.y`, then call `update(dt)`:
 * the steps follow the distance really covered, so feet stay where they are planted. `sit = 1` is the scooter pose.
 */
export class Person {
  /** Set once by the game: ground height for foot placement, and the camera, so far people cost less. */
  static ground: ((x: number, z: number, near: number) => number) | null = null
  static eye: V3 | null = null
  g = new THREE.Group(); bones: THREE.Bone[] = []; phase = 0; heading = 0; speed = 0; sit = 0
  /** Extra controls used by the player; walkers can ignore them. */
  air = false; vy = 0; rise = 4.5; leap = false; mirror = false; toLand = 9; lookYaw: number | null = null; lookPitch = 0; onStep: ((foot: number, hard: number) => void) | null = null
  /** For checking: lowest sole point above the body's ground height, and how far a planted leg is too short. */
  probe = { low: 0, short: 0, planted: [true, true] }
  private rest: V3[] = []; private seatAt = NaN; private seatY = 0; private t: number; private f = [mkFoot(1), mkFoot(-1)]; private style: Style
  private c: Pose = { ...STAND }; private q: Pose = { ...STAND }; private w: Pose = { ...STAND }; private last: Pose = { ...STAND }; private off: Pose = { ...ZERO }; private offT = 1; private offD = .2; private pend = false
  private act = ''; private actT = 0; private actK = 1
  private lx = NaN; private ly = 0; private lz = 0; private lh = 0; private v = 0; private dirX = 0; private dirZ = 1; private om = 0; private accel = 0; private yo = 0; private vis = 0; private moving = false; private still = 0; private acc = 0; private near = true
  private lean = [0, 0]; private bank = [0, 0]; private jolt = [0, 0]
  private gz = { y: 0, v: 0, want: 0, next: 1, p: 0 }; private hipSide = 1; private shift = 1; private nextShift = 3; private fid = ''; private fidT = 0; private nextFid = 9
  constructor(public look: Look) {
    const k = look, r = new Rng(k.seed * 7 + 1), old = clamp((k.age - .68) / .3), big = clamp((k.build - 1.02) / .22); this.t = r.range(0, 40); this.phase = r.next(); this.hipSide = this.shift = r.chance(.5) ? 1 : -1; this.nextShift = r.range(1, 6)
    this.style = {
      stride: (wrapped(k) ? .82 : k.outfit === 'gamis' && k.pattern % 2 ? .86 : 1) * lerp(1, .84, old) * r.range(.94, 1.05), arms: lerp(1, .6, old) * r.range(.75, 1.25) * (k.sarong ? .8 : 1), sway: (k.female ? 1.35 : 1) * lerp(1, 1.5, big) * r.range(.8, 1.25),
      stoop: old * r.range(4, 13) + (k.female ? 0 : r.range(-1, 3)), wide: big * .03 + old * .012 + (k.female ? -.014 : 0), bounce: (k.kid ? 1.5 : 1) * lerp(1, .7, old) * r.range(.85, 1.2), toe: r.range(3, 11) + old * 5 + big * 5, crouch: old * .022, carry: k.carry ?? 'none' }
    rig(k).forEach(([n, p, x, y, z], _, all) => { const b = new THREE.Bone(); b.name = n; if (p < 0) b.position.set(x, y, z); else { b.position.set(x - all[p][2], y - all[p][3], z - all[p][4]); this.bones[p].add(b) } this.bones.push(b); this.rest.push(b.position.clone()) })
    this.g.add(this.bones[0]); this.g.updateMatrixWorld(true); let s = SHARED.get(k); if (!s) SHARED.set(k, (s = { g: body(k), m: new THREE.MeshStandardMaterial({ vertexColors: true, map: sheet(k, k.fine ? 1024 : 384), roughness: .8, side: THREE.DoubleSide }) }))
    const m = new THREE.SkinnedMesh(s.g, s.m); m.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(v3(0, .95, 0), 1.35); this.g.add(m)
    this.bones[J.Head].scale.setScalar(k.kid ? 1.27 : 1.06); this.g.scale.setScalar(k.height)
  }
  get acting() { return this.act }
  /** Start a one-off action ('' = none). The old pose fades out over `blend` seconds while the new one plays. */
  do(name: '' | 'crouch' | 'crouchRun' | 'land' | 'landRun' | 'stagger' | 'board' | 'leave', k = 1, blend = .08) { this.act = name; this.actT = 0; this.actK = k; this.offD = blend; this.pend = true }
  /** Forget planted feet, for example after being moved by code. */
  reset() { this.lx = NaN }
  private ground(x: number, z: number) { const b = this.g.position.y; return this.near && Person.ground ? Person.ground(x, z, b) : b }

  update(dt: number, talk = false) {
    if (this.sit) { this.seated(dt); return }
    const P = this.g.position, k = this.look.height; if (Number.isNaN(this.lx) || Math.hypot(P.x - this.lx, P.z - this.lz) > 1.6) { this.lx = P.x; this.lz = P.z; this.ly = P.y; this.lh = this.g.rotation.y; this.v = 0; this.yo = 0; this.vis = 0; for (const f of this.f) { const sp = this.standAt(f); this.plantAt(f, sp[0], sp[1], sp[2]); f.et = 1; f.raw = false } }
    // people far away move in bigger time steps
    const eye = Person.eye, far = eye ? Math.hypot(P.x - eye.x, P.z - eye.z) : 0; this.near = far < 38; this.acc += dt; if (far > 70 && this.acc < (far > 130 ? .1 : .05)) return
    dt = clamp(this.acc, 1e-4, .12); this.acc = 0; this.t += dt; const hd = this.g.rotation.y, sn = Math.sin(hd), cs = Math.cos(hd)

    // 1. what really happened since the last frame: distance, speed, turning, slope
    const mx = P.x - this.lx, mz = P.z - this.lz, dist = Math.hypot(mx, mz); this.lx = P.x; this.lz = P.z
    const v0 = this.v; this.v = lerp(this.v, dist / dt, 1 - Math.exp(-dt * 22)); this.accel = lerp(this.accel, clamp((this.v - v0) / dt, -14, 14), 1 - Math.exp(-dt * 10)); this.om = lerp(this.om, wrap(hd - this.lh) / dt, 1 - Math.exp(-dt * 10)); this.lh = hd
    if (dist > 1e-4) { const t = 1 - Math.exp(-dt * 12); this.dirX = lerp(this.dirX, (mx * cs - mz * sn) / dist, t); this.dirZ = lerp(this.dirZ, (mx * sn + mz * cs) / dist, t); const L = Math.hypot(this.dirX, this.dirZ) || 1; this.dirX /= L; this.dirZ /= L }
    // kerbs and steps move the body smoothly; the feet find the real height themselves
    const dy = P.y - this.ly; this.ly = P.y; if (!this.air) { this.yo -= dy; if (Math.abs(this.yo) > .7) this.yo = 0 } this.yo *= Math.exp(-dt * (this.air ? 20 : 11))
    const v = this.v / k, S = this.style, ground = !this.air, mv = smooth(.12, .8, v), jog = smooth(2.1, 2.9, v), spr = smooth(4.3, 5.9, v), mix = (f: (g: Gait) => number) => { const a = jog < 1 ? f(WALK) : 0, b = jog > 0 ? f(JOG) : 0, c = lerp(a, b, jog); return spr > 0 ? lerp(c, f(SPRINT), spr) : c }
    const was = this.moving; this.moving = ground && (v > .28 || (was && v > .12)); const stride = strideAt(v) * lerp(S.stride, 1, jog) * (1 - .2 * smooth(.5, 3, Math.abs(this.om)) * (1 - jog)), duty = mix(g => g.duty), amp = clamp((duty * stride) / mix(g => g.duty * (g === WALK ? 1.47 : g === JOG ? 2.44 : 3.52)), .25, 1.1)
    if (this.moving && !was && !this.skipStart) { // first step: swing the foot that is further back, or the unloaded one
      const [a, b] = this.f, i = a.st >= 0 || b.st >= 0 ? (a.st >= 0 ? 0 : 1) : Math.abs(a.a.z - b.a.z) > .05 ? (a.a.z < b.a.z ? 0 : 1) : this.hipSide > 0 ? 1 : 0; this.phase = Math.floor(this.phase) + 1 + duty + (i ? .5 : 0) - .02
    } this.skipStart = false
    if (this.moving) this.phase += (dist / k / stride) * (this.dirZ < -.5 ? -1 : 1); const p = this.phase; this.still = this.moving ? 0 : this.still + dt

    // 2. base pose: standing, blended with the three gaits
    const q = this.q, w = this.w, G = (f: Exclude<keyof Gait, 'duty' | 'front' | 'wide' | 'lean'>, ph: number) => mix(g => read(g[f], ph)), Ln = (i: number) => mix(g => g.lean[i]); this.idle(dt, talk)
    if (mv > 0) {
      const A = lerp(amp, 1, .25), b = S.bounce, arm = lerp(A * S.arms, 1, jog)
      w.py = G('bob', p) * lerp(.4, 1, amp) * b - S.crouch; w.px = G('sway', p) * S.sway; w.pz = 0; w.hp = Ln(0) + S.stoop * .15; w.hy = G('yaw', p) * A; w.hr = G('drop', p) * S.sway * lerp(.6, 1, amp); w.sp = Ln(1) + S.stoop * .5; w.sr = -w.hr * .6
      w.cp = Ln(2) + G('nod', p) * b + S.stoop * .5; w.cy = G('chest', p) * A * lerp(.6, 1, S.arms); w.cr = G('tilt', p) * .7; w.np = Ln(3) - S.stoop * .9 - G('nod', p) * .7; w.ny = -(w.hy + w.cy) * .92; w.nr = -(w.hr + w.sr + w.cr) * .8
      for (const [L, o] of [['L', 0], ['R', .5]] as const) { const ph = p + o; w[`a${L}`] = lerp(-2, G('arm', ph), arm); w[`o${L}`] = G('out', ph) + S.wide * 60; w[`t${L}`] = G('turn', ph); w[`e${L}`] = lerp(13, G('elbow', ph), lerp(arm, 1, .3)); w[`w${L}`] = G('wrist', ph); w[`g${L}`] = G('grip', ph); w[`u${L}`] = G('shrug', ph) }
      this.holding(w, jog, p); mixInto(w, q, w, mv)
    } else Object.assign(w, q)

    // 3. actions on top: jump, landing, stagger, car door
    this.actions(dt, w)

    // 4. weight: the body tips with speed changes, banks into turns and settles after impacts
    this.lean = spring(this.lean[0], this.lean[1], ground ? clamp(this.accel * 1.05, -13, 11) : 0, 13, .62, dt); this.bank = spring(this.bank[0], this.bank[1], ground ? clamp(-this.om * this.v * .95, -15, 15) : 0, 11, .75, dt); this.jolt = spring(this.jolt[0], this.jolt[1], 0, 19, .45, dt)
    const L = this.lean[0], bk = this.bank[0], jo = this.jolt[0]
    w.hp += L * .55; w.sp += L * .4; w.cp += L * .15 + jo * 40; w.np += -L * .6 + jo * 60; w.py -= Math.max(0, -L) * .0045; w.hr += bk * .55; w.sr += bk * .35; w.nr -= bk * .65; w.uL += jo * 30; w.uR += jo * 30; w.cy += clamp(this.om * 2.2, -9, 9); w.ny += clamp(this.om * 5, -22, 22)
    this.gaze(dt, w, mv)

    // 5. hide the switch between actions: the leftover of the old pose fades out
    if (this.pend) { this.pend = false; this.offT = 0; for (const c of CH) this.off[c] = this.last[c] - w[c] } if (this.offT < 1) { const e = 1 - ease(this.offT); this.offT = Math.min(1, this.offT + dt / this.offD); for (const c of CH) w[c] += this.off[c] * e } Object.assign(this.last, w)

    // 6. hips first, then feet, then the rest of the body
    H0.set(w.px + (ground ? Math.sin(-bk * .55 * D) * .5 : 0), this.rest[0].y + w.py + this.yo / k, w.pz + Math.sin(L * .55 * D) * .3); qH.setFromEuler(eu.set(w.hp * D, w.hy * D, w.hr * D, 'YZX'))
    this.feet(dt, w, duty, stride, amp, G, mix(g => g.front), lerp(mix(g => g.wide), .1, S.wide * 6), S.toe * lerp(1, .5, jog))
    let need = 0; for (const f of this.f) { const j = this.hipJoint(f, T0), hx = f.a.x - j.x, hz = f.a.z - j.z, R = LEGS * .9965, on = f.on || f.st > .7 ? 1 : this.moving ? smooth(.8, .99, f.gt) : 0; if (on && ground) need = Math.max(need, (j.y - (f.a.y + Math.sqrt(Math.max(.02, R * R - hx * hx - hz * hz)))) * on) }
    this.vis = lerp(this.vis, need, 1 - Math.exp(-dt * (need > this.vis ? 60 : 26))); H0.y -= clamp(Math.max(this.vis, need * .85), 0, .42)
    const B = this.bones; B[J.Hips].position.copy(H0); B[J.Hips].quaternion.copy(qH); this.probe.low = 9; this.probe.short = 0; this.f.forEach((f, i) => { this.leg(f, i); this.probe.planted[i] = f.on })
    const rot = (i: number, x: number, y: number, z: number) => B[i].rotation.set(x * D, y * D, z * D, 'YZX'); rot(J.Spine, w.sp, w.cy * .4, w.sr); rot(J.Chest, w.cp, w.cy * .6, w.cr); rot(J.Neck, w.np * .45, w.ny * .4, w.nr * .4); rot(J.Head, w.np * .55, w.ny * .6, w.nr * .6)
    for (const [s, n, sh, el, ha, fi] of [[1, 'L', J.ShL, J.ElL, J.HaL, J.FiL], [-1, 'R', J.ShR, J.ElR, J.HaR, J.FiR]] as const) { const R = this.rest[sh], a = w[`a${n}`]; B[sh].position.set(R.x, R.y + w[`u${n}`] * .01, R.z + clamp(a, -60, 90) * .00028); const tw = w[`t${n}`], up = clamp(tw, -40, 34); B[sh].rotation.set(-a * D, -s * up * D, s * w[`o${n}`] * D, 'ZXY'); B[el].rotation.set(-w[`e${n}`] * D, -s * (tw - up) * D, 0, 'YXZ'); B[ha].rotation.set(-w[`w${n}`] * .4 * D, 0, -s * w[`w${n}`] * D); B[fi].rotation.set(0, 0, -s * w[`g${n}`] * D) }
  }
  private skipStart = false

  /** Arms of people with something to hold, or a habit. */
  private holding(w: Pose, jog: number, p: number) {
    const c = this.style.carry; if (c === 'none' || jog > .5) return
    if (c === 'pocket') for (const [L, o] of [['L', 0], ['R', .5]] as const) { w[`a${L}`] = -12 + Math.sin((p + o) * 6.28) * 2; w[`o${L}`] = 16; w[`t${L}`] = 30; w[`e${L}`] = 42; w[`g${L}`] = 30; w[`u${L}`] = .8 }
    if (c === 'behind') { w.aL = -20; w.oL = w.oR = 15; w.tL = 118; w.eL = 58; w.aR = -18; w.tR = 124; w.eR = 66; w.gL = w.gR = 40 }
    if (c === 'bag') { w.aR *= .35; w.oR = 9; w.eR = 9 + (w.eR - 13) * .3; w.gR = 74; w.uR = -.8 }
    if (c === 'phone') { w.aR = 26 + Math.sin(p * 12.57) * 1.2; w.oR = 6; w.tR = 34; w.eR = 104; w.gR = 34; w.np += 15; w.aL *= .7 }
  }
  /** Standing: weight on one leg, slow swaps, breathing, small habits, talking hands. */
  private idle(dt: number, talk: boolean) {
    const q = this.q, t = this.t, S = this.style, br = Math.sin(t * 1.55), fem = this.look.female; Object.assign(q, STAND); if ((this.nextShift -= dt) < 0) { this.hipSide *= -1; this.nextShift = talk ? 2 + Math.random() * 3 : 3.5 + Math.random() * 5 } this.shift = lerp(this.shift, this.hipSide, 1 - Math.exp(-dt * 2.6))
    const h = this.shift, a = smooth(.1, .9, Math.abs(h)) * Math.sign(h)
    q.px = a * .036 * (fem ? 1.15 : 1); q.py = .003 - (1 - Math.abs(a)) * .004 - S.crouch + br * .0015; q.hr = a * (fem ? 5 : 3.8); q.hy = -a * 4; q.sr = -a * 4.6; q.cr = -a * 1.6; q.nr = a * 1.4; q.sp = 1.5 + S.stoop * .5; q.cp = 3 + br * .9 + S.stoop * .5; q.np = -3.5 - br * .5 - S.stoop * .8
    q.uL = br * .35 - a * .5; q.uR = br * .35 + a * .5; q.aL = -3 + a * 2 + br * .4; q.aR = -3 - a * 2 + br * .4; q.oL = q.oR = 7.5 + S.wide * 60 + br * .3; q.eL = 15 + a * 3; q.eR = 15 - a * 3; this.holding(q, 0, 0)
    if (talk) {
      const say = smooth(-.25, .25, Math.sin(t * .42) + Math.sin(t * .17) * .6), b = Math.sin(t * 3.1) * .6 + Math.sin(t * 4.7 + 1) * .4
      if (S.carry === 'none' || S.carry === 'bag') { q.aL = lerp(q.aL, 26 + b * 9, say); q.oL = lerp(q.oL, 12 + b * 5, say); q.eL = lerp(q.eL, 82 + Math.sin(t * 2.3) * 20, say); q.tL = lerp(q.tL, 12 + b * 14, say); q.gL = lerp(q.gL, 10, say) }
      if (S.carry === 'none') { q.aR = lerp(q.aR, 18 - b * 8, say * .7); q.eR = lerp(q.eR, 74 + Math.sin(t * 2.7 + 2) * 18, say * .7); q.tR = lerp(q.tR, 18, say) }
      q.np += lerp(Math.max(0, Math.sin(t * 2.2)) * 5, b * 3, say); q.nr += Math.sin(t * 1.3) * 3; q.cp += say * 2; return
    }
    if (this.still < 1 || this.act || S.carry !== 'none') { this.fid = ''; return }
    if (!this.fid) { if ((this.nextFid -= dt) < 0) { this.fid = Math.random() < .5 ? 'watch' : 'roll'; this.fidT = 0; this.nextFid = 9 + Math.random() * 14 } return }
    this.fidT += dt; const T = this.fidT, len = this.fid === 'watch' ? 2.6 : 1.9, e = smooth(0, .45, T) * smooth(len, len - .5, T)
    if (this.fid === 'watch') { q.aL = lerp(q.aL, 34, e); q.oL = lerp(q.oL, 10, e); q.tL = lerp(q.tL, 62, e); q.eL = lerp(q.eL, 96, e); q.np += 16 * e; q.ny += 14 * e; q.cp += 3 * e }
    else { const s = Math.sin(T * 6) * e; q.uL += s * 2.2 + e; q.uR += s * 2.2 + e; q.nr += Math.sin(T * 3.3) * 11 * e; q.cp -= 4 * e; q.aL -= 8 * e; q.aR -= 8 * e }
    if (T > len) this.fid = ''
  }
  private actions(dt: number, w: Pose) {
    const a = this.act, c = this.c
    if (this.air) { play(this.leap ? LEAP : AIR, clamp(this.vy / this.rise, -1.9, 1), c); if (this.leap && this.mirror) this.swap(c); Object.assign(w, c); return }
    if (!a) return; const T = this.actT; this.actT += dt; const add = (clip: Clip, t: number, k: number) => { play(clip, t, c); for (const n of CH) w[n] += (c[n] - STAND[n]) * k }
    if (a === 'crouch') Object.assign(w, play(CROUCH, T, c))
    else if (a === 'crouchRun') add(CROUCH_RUN, T, .9)
    else if (a === 'land') { const t = T < .1 ? Math.sqrt(T / .1) : 1 + (T - .1) / lerp(.28, .46, this.actK); play(ABSORB, Math.min(2, t), c); const e = smooth(2, 1.5, t) * (1 - smooth(.6, 1.6, this.v) * .5); for (const n of CH) w[n] = lerp(w[n], STAND[n] + (c[n] - STAND[n]) * this.actK, e); if (t >= 2) this.act = '' }
    else if (a === 'landRun') { const t = T < .08 ? T / .08 : 1 + (T - .08) / .3; add(ABSORB, Math.min(2, t), .42 * this.actK); if (t >= 2) this.act = '' }
    else if (a === 'stagger') { Object.assign(w, play(STAGGER, T, c)); w.py *= lerp(.8, 1, this.actK); if (T > 1.5) this.act = '' }
    else if (a === 'board' || a === 'leave') { play(BOARD, a === 'board' ? T : .98 - T * 1.15, c); if (this.mirror) this.swap(c); Object.assign(w, c); if (a === 'leave' && T > .84) this.act = '' }
  }
  private swap(c: Pose) { for (const n of ['a', 'o', 't', 'e', 'w', 'g', 'u', 'h', 'k', 'f'] as const) { const t = c[`${n}L`]; c[`${n}L`] = c[`${n}R`]; c[`${n}R`] = t } for (const n of ['px', 'hy', 'hr', 'sr', 'cy', 'cr', 'ny', 'nr'] as const) c[n] *= -1 }
  /** Head and chest follow what the person is interested in. */
  private gaze(dt: number, w: Pose, mv: number) {
    const L = this.gz; if (this.lookYaw !== null) { const a = wrap(this.lookYaw - this.g.rotation.y) / D; L.want = Math.abs(a) > 125 ? 0 : clamp(a, -62, 62) * lerp(1, .55, mv); L.p = lerp(L.p, clamp(this.lookPitch / D, -25, 25) * .6, 1 - Math.exp(-dt * 6)) } else if ((L.next -= dt) < 0) { L.want = Math.random() < .4 ? 0 : (Math.random() * 2 - 1) * lerp(52, 26, mv); L.next = 1.4 + Math.random() * 3.6 }
    ;[L.y, L.v] = spring(L.y, L.v, L.want, 7.5, .95, dt); const fade = this.act === 'stagger' || this.act === 'crouch' || this.style.carry === 'phone' ? .15 : 1; w.ny += L.y * .78 * fade; w.cy += L.y * .2 * fade * (1 - mv * .6); w.np += L.p * fade; w.nr -= L.y * .05 * fade
  }

  /* ---- feet ---- */
  private hipJoint(f: Foot, out: V3) { return out.copy(this.rest[f.s > 0 ? J.HpL : J.HpR]).applyQuaternion(qH).add(H0) }
  private toWorld(x: number, z: number): [number, number] { const k = this.look.height, h = this.g.rotation.y, s = Math.sin(h), c = Math.cos(h); return [this.g.position.x + (x * c + z * s) * k, this.g.position.z + (-x * s + z * c) * k] }
  private toLocal(f: Foot, out: V3) { const k = this.look.height, h = this.g.rotation.y, s = Math.sin(h), c = Math.cos(h), dx = (f.x - this.g.position.x) / k, dz = (f.z - this.g.position.z) / k; return out.set(dx * c - dz * s, (f.y - this.g.position.y) / k, dx * s + dz * c) }
  /** Plant a foot at a body-space spot; reads the ground under heel and ball. */
  private plantAt(f: Foot, x: number, z: number, yaw: number) { const [wx, wz] = this.toWorld(x, z), k = this.look.height, h = this.g.rotation.y + yaw, s = Math.sin(h) * k, c = Math.cos(h) * k, ya = this.ground(wx + s * .1, wz + c * .1), yb = this.ground(wx - s * .055, wz - c * .055), d = ya - yb; f.x = wx; f.z = wz; f.yaw = h; f.slope = Math.abs(d) < .05 ? Math.atan2(d, .155 * k) / D : 0; f.y = f.slope ? lerp(yb, ya, .055 / .155) : Math.max(ya, yb); f.on = true; f.st = -1 }
  private standAt(f: Foot): [number, number, number] { const free = f.s * this.shift < 0 ? Math.abs(this.shift) : 0, S = this.style; return [f.s * (.098 + S.wide + free * .022), free * .045 - .012 - (1 - free) * .012, f.s * (S.toe + 2 + free * 9) * D] }
  /** Keep the current ankle place and fade to the new rule over `d` seconds, so nothing ever jumps. */
  private fade(f: Foot, d: number) { f.raw = true; f.et = 0; f.ed = d; f.e.copy(f.a).add(f.av); f.ep = f.pitch + f.pv; f.ey = f.fy }
  private lift(f: Foot) { f.on = false; f.st = 0; f.sx = f.a.x; f.sy = f.a.y; f.sz = f.a.z; f.sp = f.pitch; f.syaw = f.fy }
  /** How badly a standing foot wants to step. */
  private want(f: Foot) { const [sx, sz, sy] = this.standAt(f); this.toLocal(f, dv); const er = Math.hypot(dv.x - sx, dv.z - sz), ea = Math.abs(wrap(f.yaw - this.g.rotation.y - sy)); return { er, go: Math.max(er / (this.still > .5 ? .11 : .17), ea / .55) } }
  private feet(dt: number, w: Pose, duty: number, stride: number, amp: number, G: (f: 'hip' | 'knee' | 'foot' | 'clear', p: number) => number, front: number, wide: number, toeOut: number) {
    const k = this.look.height, base = this.g.position.y, back = this.dirZ < -.5 ? -1 : 1, t = T1, j = T2
    const land = (f: Foot, rem: number): [number, number] => { const a = duty * stride * front + rem * stride; return [f.s * (wide + this.style.wide) + this.dirX * a, this.dirZ * a] }
    this.f.forEach((f, i) => {
      const ph = frac(this.phase + (i ? .5 : 0)); let pitch = 0, yaw = 0, toe = 0, fresh = 0, lift = 0, gnd = -99; this.hipJoint(f, j)
      if (this.air) { // legs follow the pose table
        if (f.on || f.st >= 0) { f.on = false; f.st = -1; fresh = .13 } const L = i ? 'R' : 'L', a = w[`h${L}`] * D, b = a - w[`k${L}`] * D; t.set(lerp(j.x, f.s * .11, .5), j.y - THIGH * Math.cos(a) - SHIN * Math.cos(b), j.z + THIGH * Math.sin(a) + SHIN * Math.sin(b)); pitch = w[`f${L}`]; yaw = f.s * toeOut * D; toe = pitch < -20 ? (-20 - pitch) * .6 : 0; f.gt = 0
      } else if (this.moving) {
        if (ph >= duty) f.free = false; const wrapped = ph < f.ph - .5 || ph < .1 || back < 0, want = ph < duty && !f.free && (f.on || wrapped); f.ph = ph; if (f.st >= 0) { f.st = -1; f.on = false; f.gy = 0; fresh = .1 }
        if (want && !f.on) { const L = land(f, -ph); this.plantAt(f, L[0], L[1], f.s * toeOut * D * .8); fresh = .05; this.onStep?.(i, 0) } else if (!want && f.on) { f.on = false; f.du = Math.min(ph, duty); f.gy = (f.y - base) / k; fresh = Math.min(.24, ((1 - duty) * stride * .6 * k) / Math.max(.3, this.v)) }
        if (f.on) pitch = G('foot', ph) * lerp(.55, 1, amp) + f.slope * smooth(0, .1, ph) * smooth(duty, duty * .7, ph)
        else { // swing: joint-angle table, bent so that it ends exactly on the next planted spot
          const u = clamp((ph - f.du) / (1 - f.du)), qh = duty + (1 - duty) * u, a = lerp(6, G('hip', qh), lerp(amp, 1, .15)) * D, b = a - lerp(8, G('knee', qh), lerp(amp, 1, .3)) * D, [lx, lz] = land(f, 1 - ph), e1 = smooth(.42, 1, u); f.gt = u; pitch = G('foot', qh) * lerp(.6, 1, amp); roll(pitch, O)
          const [wx, wz] = this.toWorld(...land(f, 0)), G1 = (this.ground(wx, wz) - base) / k; gnd = lerp(f.gy, G1, G1 > f.gy + .03 ? smooth(.02, .45, u) : smooth(.55, 1, u))
          t.set(lerp(j.x * .8, lx, smooth(.1, .8, u)), lerp(j.y - THIGH * Math.cos(a) - SHIN * Math.cos(b), gnd + O.u, e1), lerp(j.z + (THIGH * Math.sin(a) + SHIN * Math.sin(b)) * back, lz + O.f, e1)); lift = G('clear', qh) * lerp(.7, 1, amp); yaw = f.s * toeOut * D * lerp(.5, .8, u) }
      } else { // standing: feet stay planted; when the body has moved or turned too far, take a small step
        const [sx, sz, sy] = this.standAt(f), o = this.f[1 - i]; if (!f.on && f.st < 0) { this.lift(f); f.sd = .24 }
        else if (f.on && o.on && !(this.act === 'land' || this.act === 'crouch' || (this.act === 'stagger' && this.actT < .4))) { const m = this.want(f); if (m.go > 1 && m.go >= this.want(o).go) { this.lift(f); f.sd = clamp(.24 + m.er * .35, .22, .4) } }
        if (f.st >= 0) {
          f.st = Math.min(1, f.st + dt / f.sd); const u = f.st, e = smooth(.08, .92, u), over = clamp(this.om * .06, -.25, .25), [wx, wz] = this.toWorld(sx, sz), gy = (this.ground(wx, wz) - base) / k; pitch = lerp(f.sp, 0, smooth(0, .5, u)) - 24 * Math.sin(Math.PI * clamp(u * 1.5)) * (1 - u) + 9 * smooth(.6, .85, u) * smooth(1, .9, u); roll(pitch, O)
          t.set(lerp(f.sx, sx, e), lerp(f.sy, gy + O.u, e) + Math.sin(Math.PI * u) * (.045 + Math.hypot(sx - f.sx, sz - f.sz) * .16), lerp(f.sz, sz + O.f, e)); yaw = lerp(f.syaw, sy + over, e); gnd = Math.min(gy, f.sy - SOLE); if (u >= 1) { this.plantAt(f, sx, sz, sy + over); fresh = .05; this.onStep?.(i, -.6) } }
        if (f.on) pitch = f.slope + (this.act === 'crouch' ? -Math.min(1, this.actT / .12) * 14 : this.act === 'stagger' ? -26 * smooth(.05, .2, this.actT) * smooth(1.2, .8, this.actT) : 0)
      }
      if (f.on) { // the heel lifts by itself when the leg would be too short, by just as much as needed
        this.toLocal(f, t); yaw = wrap(f.yaw - this.g.rotation.y); const sy = Math.sin(yaw), cy = Math.cos(yaw), short = (p: number) => { roll(p, O); const az = t.z + cy * O.f; return az < j.z && Math.hypot(t.x + sy * O.f - j.x, az - j.z, j.y - .03 - t.y - O.u) > LEGS * .994 }
        if (short(pitch)) { let a = pitch, b = -66; if (short(b)) { a = b; if (this.moving) f.free = true } else for (let n = 0; n < 9; n++) { const m = (a + b) / 2; short(m) ? (a = m) : (b = m) } pitch = b < a ? b : a }
        roll(pitch, O); toe = Math.max(0, f.slope - pitch); gnd = t.y; t.x += sy * O.f; t.z += cy * O.f; t.y += O.u
      } else if (!this.air) toe = pitch < 0 ? -pitch * smooth(.55, .1, this.moving ? f.gt : f.st) : 0
      if (fresh) this.fade(f, fresh); let q = 0; if (f.raw) { f.raw = false; f.e.sub(t); f.ep -= pitch; f.ey = wrap(f.ey - yaw); q = 1 } else if (f.et < 1) { f.et = Math.min(1, f.et + dt / f.ed); q = 1 - ease(f.et) }
      f.av.copy(f.a).negate(); f.pv = -f.pitch; f.a.copy(t).addScaledVector(f.e, q); f.pitch = pitch + f.ep * q; f.fy = yaw + f.ey * q; f.toe = clamp(toe, 0, 62)
      // never let any part of the sole go under the ground it is over
      if (gnd > -50) { const low = soleLow(f.a.y, f.pitch, f.toe) - gnd, min = f.on ? 0 : lift; if (low < min) f.a.y += min - low } f.av.add(f.a); f.pv += f.pitch
    })
  }
  /** Two-bone leg: hip and ankle are known, the knee bends forward in the plane of the leg. */
  private leg(f: Foot, i: number) {
    const [hp, kn, an, to] = i ? [J.HpR, J.KnR, J.AnR, J.ToR] : [J.HpL, J.KnL, J.AnL, J.ToL], B = this.bones, j = this.hipJoint(f, T0), d = dv.subVectors(f.a, j); let L = d.length(); const max = LEGS * .9994; if (L > max) { if (f.on) this.probe.short = Math.max(this.probe.short, L - max); L = max } else if (L < .2) L = .2; d.normalize()
    const kneeYaw = f.fy * .55 + f.s * .05, ca = clamp((THIGH * THIGH + L * L - SHIN * SHIN) / (2 * THIGH * L), -1, 1), sa = Math.sqrt(1 - ca * ca); X.set(Math.cos(kneeYaw), 0, -Math.sin(kneeYaw)); X.addScaledVector(d, -X.dot(d)).normalize(); Z.crossVectors(T3.copy(d).negate(), X).negate() // Z points where the knee goes
    const knee = T1.copy(j).addScaledVector(d, THIGH * ca).addScaledVector(Z, THIGH * sa), foot = T2.copy(j).addScaledVector(d, L), set = (q: THREE.Quaternion, a: V3, b: V3) => { Y.subVectors(a, b).normalize(); Z.crossVectors(X, Y); return q.setFromRotationMatrix(M4.makeBasis(X, Y, Z)) }
    set(qA, j, knee); set(qB, knee, foot); B[hp].quaternion.copy(qF.copy(qH).invert().multiply(qA)); B[kn].quaternion.copy(qF.copy(qA).invert().multiply(qB)); qF.setFromEuler(eu.set(-f.pitch * D, f.fy, 0, 'YXZ')); B[an].quaternion.copy(qB.invert().multiply(qF)); B[to].rotation.set(-f.toe * D, 0, 0)
    this.probe.low = Math.min(this.probe.low, soleLow(foot.y, f.pitch, f.toe))
  }
  /** Touch down after a jump. `run`: one foot lands and the stride goes on; otherwise both feet plant. */
  touch(run: boolean, k: number) {
    this.air = false; this.jolt[1] = -lerp(.25, .9, k)
    if (run) { const i = this.mirror ? 1 : 0, o = this.f[1 - i]; this.phase = Math.floor(this.phase) + 1 + (i ? .5 : 0) + .01; this.moving = this.skipStart = true; for (const f of this.f) { f.on = false; f.st = -1; f.gy = 0; f.gt = .2 } this.fade(o, .16) }
    else for (const f of this.f) { this.fade(f, .05); this.plantAt(f, clamp(f.a.x, -.2, .2), clamp(f.a.z, -.14, .26), f.s * 10 * D) }
    this.onStep?.(0, .5 + k)
  }
  /** `sit = 1`. Part of a scooter: seat, bars and footboard fit the scooter in vehicles.ts (person placed at 0, .82 - .93 * height, -.3). Placed straight into the scene: sitting on a bench or a step, hands on the lap. */
  private seated(dt: number) {
    this.t += dt; const B = this.bones, t = this.t, rot = (i: number, x: number, y = 0, z = 0) => B[i].rotation.set(x, y, z, 'YZX'), n = Math.sin(t * 1.4) * .012, ride = !this.g.parent || this.g.parent.type !== 'Scene'; B[0].position.copy(this.rest[0])
    if (ride) { rot(J.Hips, .06); rot(J.Spine, .1 + n); rot(J.Chest, .07); rot(J.Neck, -.06); rot(J.Head, -.1, Math.sin(t * .31) * .16) }
    else { if ((this.gz.next -= dt) < 0) { this.gz.want = Math.random() < .35 ? 0 : Math.random() * 1.7 - .85; this.gz.next = 1.5 + Math.random() * 4 } [this.gz.y, this.gz.v] = spring(this.gz.y, this.gz.v, this.gz.want, 6, .95, dt); const y = this.gz.y, s = this.hipSide; rot(J.Hips, -.1); rot(J.Spine, .2 + n, y * .1, s * .03); rot(J.Chest, .16 + n, y * .18); rot(J.Neck, -.08, y * .3); rot(J.Head, -.1 + Math.sin(t * .23) * .06, y * .42) }
    // on a seat the thighs tilt until the soles rest on the ground, whatever the height of the bench
    let T = 1.54; if (!ride && Person.ground) { const g = this.g, k = g.scale.y, a = g.rotation.y, key = g.position.x + g.position.y * 7 + g.position.z * 31; if (key !== this.seatAt) { this.seatAt = key; this.seatY = Person.ground(g.position.x + Math.sin(a) * .5 * k, g.position.z + Math.cos(a) * .5 * k, g.position.y + .4) } const hip = this.rest[0].y + this.rest[J.HpL].y, thigh = this.rest[J.HpL + 1].length(), shin = this.rest[J.HpL + 2].length(); T = Math.acos(clamp((hip - (this.seatY - g.position.y) / k - .088 - shin) / thigh, -.42, .55)) }
    for (const [h, s, to] of [[J.HpL, 1, J.ToL], [J.HpR, -1, J.ToR]]) { const a = !ride && s === this.hipSide ? .16 : 0; rot(h, ride ? -1.42 : .1 - T, 0, s * (ride ? .12 : .1)); rot(h + 1, ride ? 1.5 : T - .02 - a); rot(h + 2, ride ? -.14 : .02 + a * .6, s * .1); rot(to, 0) }
    for (const [a, s, fi] of [[J.ShL, 1, J.FiL], [J.ShR, -1, J.FiR]]) { B[a].position.copy(this.rest[a]); if (ride) { B[a].rotation.set(-.92, -s * .25, s * .2, 'ZXY'); rot(a + 1, -.5); rot(a + 2, .1, 0, -s * .1); rot(fi, 0, 0, -s * 1.15) } else { B[a].rotation.set(-.42 + n, -s * .3, s * .14, 'ZXY'); rot(a + 1, -.98 - (s === this.hipSide ? .12 : 0)); rot(a + 2, .3, 0, -s * .15); rot(fi, 0, 0, -s * .35) } }
  }
}
