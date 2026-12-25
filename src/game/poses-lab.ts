import { KUNCI_MOBIL, bentuk, nama } from '../kendaraan/daftar'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Look, Person } from '../people'
import { Actor as Cast, PLAYER, castLook, randomCast } from '../cast'
import { Car, SCOOTER, carModel, helmetGeo, scooterGeo, vmat } from '../vehicles'
import { lerp, v3 } from '../util'
import { POSES, PoseName, Poser, poseTime, seatLift } from './poses'
import { Cabin, ceiling, openCabin, seatOf } from './cabin'
// Show room for poses.ts and cabin.ts. Not part of the game.
const Q = new URLSearchParams(location.search), app = document.querySelector<HTMLElement>('#app')!
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; app.append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 300), sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(sun, sun.target, hemi)
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 }); sun.shadow.bias = -.0009; sun.shadow.normalBias = .03
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8c8a82', roughness: .95 })); ground.receiveShadow = true; scene.add(ground); const grid = new THREE.GridHelper(40, 80, '#5b5a55', '#77756e'); grid.position.y = .001; scene.add(grid)
/** The same light as in the game at four moments (numbers from sky.ts). */
type Light = 'siang' | 'senja' | 'malam' | 'hujan'
const LIGHT: Record<Light, { zen: string; hor: string; sun: string; si: number; sky: string; gnd: string; hi: number; ex: number; dir: [number, number, number]; env: number; L: number }> = {
  siang: { zen: '#2a76d0', hor: '#cde6f6', sun: '#fff0d4', si: 3.9, sky: '#bfdcf8', gnd: '#a89a7c', hi: 1.35, ex: .88, dir: [.6, .9, .55], env: .62, L: 0 },
  senja: { zen: '#5a8fd0', hor: '#ffb877', sun: '#ffa65c', si: 3.4, sky: '#dccfd0', gnd: '#b8967a', hi: 1.65, ex: 1.08, dir: [-.9, .3, .45], env: .62, L: .1 },
  malam: { zen: '#0b1a3a', hor: '#253c66', sun: '#a9c0ff', si: .55, sky: '#48639f', gnd: '#2f2c38', hi: 1.05, ex: 1.12, dir: [.4, .9, .3], env: .7, L: 1 },
  hujan: { zen: '#6c7d8b', hor: '#98a5ae', sun: '#dfe6ea', si: .5, sky: '#aebac2', gnd: '#8a8578', hi: 1.3, ex: .9, dir: [.4, .9, .4], env: .62, L: .45 } }
export let night = 0
function light(n: Light) {
  const l = LIGHT[n], pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), z = new THREE.Color(l.zen), h = new THREE.Color(l.hor), g = new THREE.SphereGeometry(10, 24, 16), col: number[] = [], t = new THREE.Color()
  for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i) / 10; if (y < -.02) t.set('#77705f').multiplyScalar(n === 'malam' ? .1 : 1); else t.copy(h).lerp(z, Math.pow(Math.min(1, y / .62), .62)); col.push(t.r, t.g, t.b) } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })))
  scene.environment = pm.fromScene(s, .02, .1, 30).texture; scene.environmentIntensity = l.env; scene.background = h.clone().lerp(z, .25); sun.color.set(l.sun); sun.intensity = l.si; sun.position.set(...l.dir).multiplyScalar(20); hemi.color.set(l.sky); hemi.groundColor.set(l.gnd); hemi.intensity = l.hi; renderer.toneMappingExposure = l.ex; night = l.L; vmat.head.emissiveIntensity = .1 + l.L * 2.6; vmat.tail.emissiveIntensity = .15 + l.L * .9
}
light((Q.get('light') as Light) ?? 'siang'); Person.ground = () => 0; Person.eye = cam.position
const me: Look = castLook(PLAYER), grown = (s: number): Look => (s ? { ...randomCast(s, { only: c => !c.kid }), carry: 'none' } : me)

const SHOP = new Set<PoseName>(['lean', 'serve', 'wipe', 'stir']), SIT = new Set<PoseName>(['eat', 'drink', 'sitTalk']), RIDE = new Set<PoseName>(['ride', 'mount', 'dismount'])
class Actor {
  p: Person; o: Poser; root = new THREE.Group(); extra: THREE.Object3D[] = []; go = 0; name: PoseName
  constructor(name: PoseName, look: Look, public target: THREE.Vector3 | null = null) {
    this.name = name; this.p = new Cast(look); this.o = new Poser(this.p); const add = (o: THREE.Object3D) => { this.extra.push(o); scene.add(o); return o }, g = this.p.g, k = look.height
    if (RIDE.has(name)) { const s = new THREE.Group(), m = new THREE.Mesh(scooterGeo('#8f2620', false), vmat.bike); m.castShadow = m.receiveShadow = true; s.add(m, g); add(s); this.p.sit = 1; g.position.set(0, SCOOTER.seat - .93 * k, -.3); if (name === 'ride' && Q.get('lid')) { const h = new THREE.Mesh(helmetGeo('#2b5d9a'), vmat.trim); h.position.set(0, .075, .012); h.scale.setScalar(1.06); this.p.bones[4].add(h) } }
    else { add(g); if (SIT.has(name)) { this.p.sit = 1; g.position.y = seatLift(k, .45); const b = add(new THREE.Mesh(new THREE.CylinderGeometry(.16, .17, .45, 14).translate(0, .225, -.04), new THREE.MeshStandardMaterial({ color: '#a8482c', roughness: .7 }))) as THREE.Mesh; b.castShadow = b.receiveShadow = true } }
    if (SHOP.has(name)) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(1.5, .92, .4).translate(0, .46, .42), new THREE.MeshStandardMaterial({ color: '#7fa79a', roughness: .8 }))) as THREE.Mesh; m.castShadow = m.receiveShadow = true }
    if (name === 'stir') { const m = add(new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 8, 0, 7, 1.6, 1.6).translate(.0, .02 + 1.06, .5), new THREE.MeshStandardMaterial({ color: '#2b2c2e', side: THREE.DoubleSide, metalness: .5, roughness: .5 }))); m.position.set(0, 0, 0) }
    if (name === 'scared' || name === 'chase') this.go = +(Q.get('go') ?? 4.6); if (/^carry/.test(name)) this.go = 1.3
  }
  step(dt: number) { const g = this.p.g; if (this.go) { g.position.x += Math.sin(g.rotation.y) * this.go * dt; g.position.z += Math.cos(g.rotation.y) * this.go * dt; this.p.speed = this.go } this.p.update(dt); this.o.update(dt) }
  /** Lowest point of the skin above the ground. */
  low() { this.p.g.updateMatrixWorld(true); let y = 9, w = ''; this.p.g.traverse(o => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const v = v3(), P = m.geometry.attributes.position; m.skeleton.update(); for (let i = 0; i < P.count; i += 1) { v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); if (v.y < y) { y = v.y; w = m.skeleton.bones[m.geometry.attributes.skinIndex.getX(i)].name } } }); return `${(y * 100).toFixed(1)} ${w}` }
  private rest = 0
  /** Waits a moment at the end before a movement starts again. */
  held(dt: number) { this.rest += dt; if (this.rest < 1.1) return true; this.rest = 0; return false }
  drop() { for (const e of this.extra) e.removeFromParent(); this.o.dispose() }
}
const label = (x: number, y: number, s: string) => { const d = document.createElement('div'); d.textContent = s; d.style.cssText = `position:fixed;left:${x + 3}px;top:${y + 2}px;font:600 11px/1.1 monospace;color:#111;background:#fffc;padding:1px 3px;white-space:pre`; document.body.append(d) }
const VIEW: Record<string, [number, number]> = { f: [0, .12], q: [.7, .16], l: [1.5708, .08], r: [-1.5708, .08], b: [3.14, .16], t: [.4, 1.2], w: [-.8, .16] }

/** Contact sheet: every row is one movement, every column a moment. */
function sheet() {
  const list = (Q.get('list') === 'all' ? POSES : Q.get('list')!.split(',')) as PoseName[], n = +(Q.get('n') ?? 8), views = (Q.get('view') ?? 'q').split(''), W = innerWidth, H = innerHeight, rows = list.length * views.length, w = Math.floor(W / n), h = Math.floor(H / rows), seed = +(Q.get('seed') ?? 0), dist = +(Q.get('d') ?? 4.6), from = +(Q.get('from') ?? 0), upto = +(Q.get('to') ?? 0)
  renderer.setSize(W, H); renderer.setScissorTest(true); renderer.autoClear = true
  const T = Q.get('at')?.split(',').map(Number), target = T ? v3(T[0], T[1], T[2]) : null
  list.forEach((name, r) => {
    const a = new Actor(name, grown(seed + (Q.get('mix') ? r * 11 : 0)), target); if (name === 'ride') a.o.move = +(Q.get('v') ?? 8); a.step(0); for (let i = 0; i < 50; i++) a.step(1 / 60); a.o.set(name, { target, mirror: !!Q.get('mirror') }); let len = poseTime(name); if (!isFinite(len)) len = 3.2; if (upto) len = upto; let now = 0
    for (let i = 0; i < n; i++) {
      const at = from + ((len - from) * i) / Math.max(1, n - (upto || isFinite(poseTime(name)) ? 1 : 0)); while (now < at - 1e-6) { a.step(1 / 60); now += 1 / 60 } if (name === 'ride' && i === n >> 1) a.o.move = 0; if (name === 'ride') a.o.tilt = +(Q.get('tilt') ?? 0), a.extra[0].rotation.z = a.o.tilt
      scene.updateMatrixWorld(true); const g = RIDE.has(name) ? a.extra[0].position : a.p.g.position
      views.forEach((e, j) => { const [ya, el] = VIEW[e], y = (r * views.length + j) * h, ty = SIT.has(name) ? .85 : +(Q.get('y') ?? .9); cam.aspect = w / h; cam.fov = 26; cam.updateProjectionMatrix(); cam.position.set(g.x + Math.sin(ya) * Math.cos(el) * dist, ty + Math.sin(el) * dist, g.z + Math.cos(ya) * Math.cos(el) * dist); cam.lookAt(g.x, ty, g.z); sun.target.position.copy(g); sun.position.copy(g).add(v3(...LIGHT[(Q.get('light') as Light) ?? 'siang'].dir).multiplyScalar(20)); renderer.setViewport(i * w, H - y - h, w, h); renderer.setScissor(i * w, H - y - h, w, h); renderer.render(scene, cam); if (!j) label(i * w, y, `${i ? '' : name + ' '}${at.toFixed(2)}\nlow ${a.low()} r${(a.o.probe.reach * 100).toFixed(0)}`) })
    } a.drop()
  }); document.title = 'ok'
}
/** Two people and a car: one pulls the other out. */
function pair() {
  const n = +(Q.get('n') ?? 9), views = (Q.get('view') ?? 'w').split(''), W = innerWidth, H = innerHeight, w = Math.floor(W / n), h = Math.floor(H / views.length), name = Q.get('pair') || 'mpv'; renderer.setSize(W, H); renderer.setScissorTest(true)
  const m = carModel(name), car = new Car(m, '#d9d4c6'); scene.add(car.g); const seat = seatOf(name), hip = v3(seat.x, seat.y, seat.z), side = -(m.spec.W / 2), V = new Actor('pulled', grown(23)), P = new Actor('pull', grown(0)), grab = v3(), open = +(Q.get('open') ?? 1)
  const cab = openCabin(car, { empty: true }), sp = cab.spots(); P.p.g.position.set(sp.puller.x, 0, sp.puller.z); P.p.g.rotation.y = P.p.heading = sp.puller.a; V.p.g.position.set(sp.pulled.x, 0, sp.pulled.z); V.p.g.rotation.y = V.p.heading = sp.pulled.a; cab.door(open); for (let i = 0; i < 40; i++) { cab.update(1 / 60, { steer: 0, speed: 0 }); P.step(1 / 60); V.p.update(1 / 60) }
  V.o.set('pulled', { target: hip }); P.o.set('pull', { target: grab }); let now = 0; const len = poseTime('pull')
  for (let i = 0; i < n; i++) { const t = (len * i) / (n - 1); while (now < t - 1e-6) { V.step(1 / 60); V.p.g.updateMatrixWorld(true); V.p.bones[2].getWorldPosition(grab); grab.y += .1; P.step(1 / 60); now += 1 / 60 } scene.updateMatrixWorld(true); views.forEach((e, j) => shoot(e, i * w, j * h, w, h, v3(side - .7, 0, hip.z), 6.2, .75, j ? '' : `${t.toFixed(2)}\nlow ${V.low()} r${(P.o.probe.reach * 100).toFixed(0)}`)) } document.title = 'ok'
}
function shoot(view: string, x: number, y: number, w: number, h: number, at: THREE.Vector3, dist: number, ty: number, text = '', fov = 26) {
  const [ya, el] = VIEW[view]; cam.aspect = w / h; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(at.x + Math.sin(ya) * Math.cos(el) * dist, ty + Math.sin(el) * dist, at.z + Math.cos(ya) * Math.cos(el) * dist); cam.lookAt(at.x, ty, at.z); sun.target.position.copy(at); sun.position.copy(at).add(v3(...LIGHT[(Q.get('light') as Light) ?? 'siang'].dir).multiplyScalar(20)); const H = innerHeight; renderer.setViewport(x, H - y - h, w, h); renderer.setScissor(x, H - y - h, w, h); renderer.render(scene, cam); if (text) label(x, y, text)
}
/** Cars with their inside: one row per model, one column per view. */
const CARV: Record<string, [number, number, number, number]> = { // angle, height angle, distance, field of view
  a: [-.75, .16, 5.2, 30], z: [-.9, .22, 2.7, 26], y: [-2.3, .3, 3.2, 34], s: [-1.5708, .1, 2.6, 34], f: [-.12, .2, 3.4, 30], c: [-1.1, .12, 1.9, 40], l: [1.5708, .1, 2.8, 34], b: [2.5, .18, 5.2, 30], t: [-1.2, .62, 2.6, 40], n: [-.55, .3, 2.4, 36], i: [3.1, .28, 0, 60] }
function cars() {
  const list = Q.get('cars')!.split(','), views = (Q.get('view') ?? 'ascfb').split(''), W = innerWidth, H = innerHeight, w = Math.floor(W / views.length), h = Math.floor(H / list.length), L = (Q.get('light') as Light) ?? 'siang', secs = +(Q.get('t') ?? .5), steer = +(Q.get('steer') ?? 0), speed = +(Q.get('v') ?? 0), who = +(Q.get('who') ?? 0); renderer.setSize(W, H); renderer.setScissorTest(true)
  list.forEach((name, r) => {
    const m = carModel(name), car = new Car(m, ['#d9d4c6', '#8e1f1f', '#1f3f73', '#2f8f7a', '#e9ebea'][r % 5]); scene.add(car.g); car.st = steer; const cab = openCabin(car, { look: Q.has('look') ? grown(+Q.get('look')!) : undefined, seed: who + r, passengers: +(Q.get('pas') ?? 0) }); cab.door(+(Q.get('door') ?? 0)); const pl = Q.has('pl') ? { x: +Q.get('pl')!.split(',')[0], z: +Q.get('pl')!.split(',')[1] } : null
    for (let t = 0; t < secs; t += 1 / 60) cab.update(1 / 60, { steer: steer * Math.min(1, t * 2), speed, player: pl, night, rain: L === 'hujan' ? 1 : 0 }); for (const st of car.steer) st.rotation.y = steer; const hip = cab.hip(v3()), over = headroom(cab); if (Q.has('bare')) car.g.children.forEach(c => { if (c.name !== 'cabin' && (c as THREE.Mesh).isMesh) c.visible = false })
    views.forEach((e, j) => { const [ya, el, d, fov] = CARV[e]; cam.aspect = w / h; cam.fov = fov; cam.updateProjectionMatrix(); const c = e === 'a' || e === 'b' ? v3(0, m.spec.H * .5, 0) : v3(e === 'f' || e === 'n' ? -.15 : hip.x * .6, hip.y + .42, hip.z - .1); if (e === 'i') { cam.position.set(.25, hip.y + .7, hip.z - .75); cam.lookAt(-.2, hip.y + .25, hip.z + .8) } else { cam.position.set(c.x + Math.sin(ya) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(ya) * Math.cos(el) * d); cam.lookAt(c) } sun.target.position.set(0, 0, 0); sun.position.set(...LIGHT[L].dir).multiplyScalar(20); const x = j * w, y = r * h; scene.updateMatrixWorld(true); renderer.setViewport(x, H - y - h, w, h); renderer.setScissor(x, H - y - h, w, h); renderer.render(scene, cam); if (!j) label(x, y, `${name} atap ${over}\nlean ${cab.pose?.seat.recline.toFixed(0)} calls ${renderer.info.render.calls}`) }); cab.close(); car.g.removeFromParent()
  }); document.title = 'ok'
}
/** Smallest gap between a head and the roof, measured on the real skin. */
let who = ''
function headroom(cab: ReturnType<typeof openCabin>) { let best = 9; const c = ceiling(cab.car.m); cab.car.g.updateMatrixWorld(true); const inv = cab.car.g.matrixWorld.clone().invert(); for (const p of cab.people) p.g.traverse(o => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; m.skeleton.update(); const v = v3(), P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { if (P.getY(i) < 1.6) continue; v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); const d = c(v.x, v.z, 0) - v.y; if (d < best) { best = d; who = `#${cab.people.indexOf(p)} ${p.look.head} h${p.look.height.toFixed(2)} at ${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}` } } }); return (best * 100).toFixed(1) + 'cm' }
/** Numbers instead of eyes: does any of the inside show on the outside, are there holes, do heads clear the roof. */
function outside() {
  const V = Q.get('out')!.split(','), n = V.length, w = Math.floor(innerWidth / n), H = Math.floor(innerHeight / 5), red = new THREE.MeshBasicMaterial({ vertexColors: true }), grey = new THREE.MeshStandardMaterial({ color: '#777', side: THREE.DoubleSide }); red.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = vColor.r < .0068 ? vec3(0., 0., .4) : vec3(1., 0., 0.);\n#include <opaque_fragment>') }; renderer.setSize(innerWidth, innerHeight); renderer.setScissorTest(true); ground.visible = grid.visible = false
  ;KUNCI_MOBIL.slice(+(Q.get('mulai') ?? 0)).slice(0, 5).forEach((name, r) => { const car = new Car(carModel(name), '#fff'); scene.add(car.g); const cab = openCabin(car, { seed: 2, passengers: 4 }); cab.update(1 / 60, { steer: 0, speed: 0 }); car.g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; let q: THREE.Object3D | null = m, isIn = false, per = false; while (q) { if (q.name === 'cabin') isIn = true; if (cab.people.some(p => p.g === q)) per = true; q = q.parent } m.material = isIn ? (per ? new THREE.MeshBasicMaterial({ color: '#0f0' }) : red) : grey })
    V.forEach((v, i) => { const [a, el] = v.split('/').map(Number), ya = a / 57.3; cam.aspect = w / H; cam.fov = 22; cam.updateProjectionMatrix(); cam.position.set(Math.sin(ya) * Math.cos(el) * 8, .8 + Math.sin(el) * 8, Math.cos(ya) * Math.cos(el) * 8); cam.lookAt(0, .8, 0); renderer.setViewport(i * w, innerHeight - (r + 1) * H, w, H); renderer.setScissor(i * w, innerHeight - (r + 1) * H, w, H); renderer.render(scene, cam) }); car.g.removeFromParent() })
}
if (Q.has('out')) outside()
function measure() {
  const S = 256, rt = new THREE.WebGLRenderTarget(S, S), buf = new Uint8Array(S * S * 4), red = new THREE.MeshBasicMaterial({ vertexColors: true }), blk = new THREE.MeshBasicMaterial({ color: '#000', side: THREE.DoubleSide }), bg = scene.background; red.color.setScalar(40); ground.visible = grid.visible = false; const out: string[] = []
  const paintAll = (car: Car, inner: THREE.Material, outer: THREE.Material) => { const old: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []; car.g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; let q: THREE.Object3D | null = m, isIn = false; while (q) { if (q.name === 'cabin') isIn = true; q = q.parent } old.push([m, m.material]); m.material = isIn ? inner : outer }); return () => old.forEach(([m, x]) => (m.material = x)) }, count = () => { renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf); renderer.setRenderTarget(null); let n = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] > 70) n++; return n }
  for (const name of KUNCI_MOBIL) {
    const m = carModel(name), car = new Car(m, '#fff'); scene.add(car.g); let gap = 99, worst = '', n = 0; const bad: string[] = []; const seen = new Set<string>()
    for (let i = 0; i < 24; i++) { const cab = openCabin(car, { seed: i, passengers: 4 }); for (const p of cab.people) seen.add('' + p.look.seed); cab.update(1 / 60, { steer: 0, speed: 5, night: 0 }); const h = parseFloat(headroom(cab)); n += cab.people.length; if (h < gap) { gap = h; worst = `seed ${i} ${who}` } if (h < 3) bad.push(`${i}${who.slice(0, 2)}:${h}`); cab.close() }
    const cab = openCabin(car, { seed: 2, passengers: 4 }); cab.update(1 / 60, { steer: 0, speed: 0 }); scene.background = new THREE.Color('#000'); let back = paintAll(car, red, blk), most = 0, where = '', px = 0; cam.aspect = 1; cam.fov = 34; cam.updateProjectionMatrix()
    for (let a = 0; a < 24; a++) for (const el of [-.05, .15, .6, 1.3]) { const ya = a / 24 * Math.PI * 2; if (name === 'angkot' && Math.sin(ya) > .05) continue; cam.position.set(Math.sin(ya) * Math.cos(el) * 8, .8 + Math.sin(el) * 8, Math.cos(ya) * Math.cos(el) * 8); cam.lookAt(0, .8, 0); const c = count(); px += c; if (c > most) { most = c; where = `${(ya * 57.3).toFixed(0)}/${el}` } } back()
    // from the driver's eyes, windows blocked: every lit pixel is a hole
    back = paintAll(car, blk, blk); scene.background = new THREE.Color('#f00'); for (const p of cab.people) p.g.visible = false; const e = cab.hip(v3()); let hole = 0, hw = ''; cam.fov = 90; cam.near = .02; cam.updateProjectionMatrix(); cam.position.set(e.x + .1, e.y + .55, e.z); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, .01], [0, -1, .01]]) { cam.lookAt(cam.position.x + x, cam.position.y + y, cam.position.z + z); const c = count(); hole += c; if (c) hw += ` ${x},${y.toFixed(0)},${z.toFixed(0)}:${c}` } back(); cam.near = .05
    const tris = cab.car.g.getObjectByName('cabin')!.children.filter(c => (c as THREE.Mesh).isMesh).reduce((a, c) => a + (c as THREE.Mesh).geometry.index!.count / 3, 0); cab.close(); out.push(`${name}: head gap ${gap}cm (${worst}) over ${n} seats, ${seen.size} looks | outside ${px}px, worst ${most} at ${where} | holes ${hole}${hw} | ${tris} tris | ${bad.join(' ')}`); car.g.removeFromParent()
  } scene.background = bg; ground.visible = grid.visible = true; out.forEach(l => console.log(l))
}
if (Q.has('measure')) measure(); if (Q.get('list')) sheet(); if (Q.get('cars')) cars(); if (Q.has('pair')) pair()

/** The page itself: pick a movement or a car, turn it round with the mouse. */
const NAMES: Record<PoseName, string> = { vault: 'melompati pagar (vault.ts)', ride: 'naik motor', drive: 'nyetir', passenger: 'penumpang', mount: 'naik ke motor', dismount: 'turun dari motor', pull: 'narik orang', pulled: 'ditarik keluar', stumble: 'kesandung', fall: 'jatuh', getUp: 'bangun', handsUp: 'angkat tangan', point: 'nunjuk', shout: 'teriak', scared: 'lari takut', chase: 'ngejar', grab: 'nyekel', shove: 'dorong', shoved: 'didorong', struggle: 'berontak', crouchWork: 'jongkok ngoprek', lean: 'nyender meja', serve: 'ngelayanin', wipe: 'ngelap', stir: 'aduk wajan', count: 'ngitung duit', phone: 'main hape', yawn: 'nguap', shutter: 'tutup toko', look: 'lihat barang', order: 'pesan', payCash: 'bayar tunai', payPhone: 'bayar hape', takeBag: 'ambil kresek', carryBag: 'bawa kresek', carryPlate: 'bawa piring', carryGlass: 'bawa gelas', eat: 'makan', drink: 'minum', sitTalk: 'duduk ngobrol' }
function live() {
  const css = document.createElement('style'); css.textContent = 'body{font:13px system-ui;color:#f2efe6}#ui{position:fixed;left:0;top:0;bottom:0;width:250px;overflow:auto;background:#1c1d1fe8;padding:12px;box-sizing:border-box}#ui h1{font-size:15px;margin:0 0 4px}#ui h2{font-size:11px;letter-spacing:.06em;margin:14px 0 6px;color:#d9b04a}#ui button{font:12px system-ui;color:inherit;background:#33353a;border:0;border-radius:4px;padding:5px 7px;margin:0 4px 4px 0;cursor:pointer}#ui button.on{background:#c9532c}#ui label{display:block;margin:6px 0}#ui input{width:100%}#info{position:fixed;right:10px;top:10px;background:#1c1d1fcc;padding:6px 9px;border-radius:4px;white-space:pre;font:12px ui-monospace,monospace}'; document.head.append(css)
  const ui = document.createElement('div'), info = document.createElement('div'); ui.id = 'ui'; info.id = 'info'; document.body.append(ui, info); ui.innerHTML = '<h1>Ruang gaya</h1>Klik gerakan atau mobil, putar pakai mouse.'
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; let seed = 0, actor: Actor | null = null, cab: Cabin | null = null, car: Car | null = null, pas = 2, open = 0, mirror = false, steer = 0, speed = 0, rain = 0
  const group = (t: string) => { const h = document.createElement('h2'); h.textContent = t; ui.append(h) }, btn = (t: string, f: (b: HTMLButtonElement) => void, set = '') => { const b = document.createElement('button'); b.textContent = t; b.dataset.set = set; b.onclick = () => { if (set) ui.querySelectorAll(`button[data-set="${set}"]`).forEach(o => o.classList.remove('on')); if (set) b.classList.add('on'); f(b) }; ui.append(b); return b }, slide = (t: string, a: number, b: number, f: (v: number) => void, v = 0) => { const l = document.createElement('label'), i = document.createElement('input'); l.textContent = t; Object.assign(i, { type: 'range', min: '' + a, max: '' + b, step: '.01', value: '' + v }); i.oninput = () => f(+i.value); l.append(i); ui.append(l) }
  const clear = () => { actor?.drop(); actor = null; cab?.close(); cab = null; car?.g.removeFromParent(); car = null }, aim = (x: number, y: number, z: number, d: number) => { ctl.target.set(x, y, z); cam.position.set(x - d * .62, y + d * .22, z + d * .75) }
  let pose: PoseName = (Q.get('pose') as PoseName) || 'handsUp', body = Q.get('car') ?? ''
  const showPose = (n: PoseName) => { clear(); pose = n; body = ''; actor = new Actor(n, grown(seed)); actor.step(0); actor.o.set(n, { mirror }); aim(0, SIT.has(n) || n === 'fall' ? .7 : .95, 0, 3.6) }
  const showCar = (n: string) => { clear(); body = n; car = new Car(carModel(n), bentuk(n).cat[0]); scene.add(car.g); const t = performance.now(); cab = openCabin(car, { seed, passengers: pas }); took = performance.now() - t; cab.door(open); aim(-.2, .95, .1, 6.2) }; let took = 0
  group('CAHAYA'); for (const l of ['siang', 'senja', 'malam', 'hujan'] as Light[]) { const b = btn(l, () => { light(l); sunAt = l; rain = l === 'hujan' ? 1 : 0 }, 'light'); if (l === ((Q.get('light') as Light) ?? 'siang')) b.classList.add('on') } let sunAt: Light = (Q.get('light') as Light) ?? 'siang'; rain = sunAt === 'hujan' ? 1 : 0
  group('ORANG'); btn('ganti orang', () => { seed = 1 + Math.floor(Math.random() * 900); if (body) showCar(body); else showPose(pose) }); btn('kebalik', b => { mirror = !mirror; b.classList.toggle('on', mirror); if (!body) showPose(pose) }); btn('ulang', () => { if (body) showCar(body); else showPose(pose) })
  group('MOBIL'); for (const n of KUNCI_MOBIL) btn(nama(n), () => showCar(n), 'what'); slide('pintu', 0, 1, v => { open = v; cab?.door(v) }); slide('setir', -.55, .55, v => (steer = v)); slide('kecepatan', 0, 16, v => (speed = v)); slide('penumpang', 0, 4, v => { if (Math.round(v) !== pas) { pas = Math.round(v); if (body) showCar(body) } }, 2)
  group('GERAKAN'); for (const n of POSES) if (n !== 'drive' && n !== 'passenger') btn(NAMES[n], () => showPose(n), 'what')
  if (body) showCar(body); else showPose(pose); const size = () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = 34; if (innerWidth > 700) cam.setViewOffset(innerWidth, innerHeight, -125, 0, innerWidth, innerHeight); cam.updateProjectionMatrix() }; size(); addEventListener('resize', size); let cost = 0, wait = 0, last = performance.now()
  renderer.setAnimationLoop(() => {
    const t = performance.now(), dt = Math.min(.05, (t - last) / 1000); last = t
    if (actor) { const g = RIDE.has(actor.name) ? actor.extra[0] : actor.p.g; if (actor.go) { const a = Math.atan2(g.position.x, g.position.z); if (Math.hypot(g.position.x, g.position.z) > 9 && Math.cos(a - g.rotation.y) > 0) g.rotation.y += Math.PI; ctl.target.x = g.position.x; ctl.target.z = g.position.z } if (actor.name === 'ride') { actor.o.move = speed; actor.o.tilt = g.rotation.z = -steer * .7 } actor.step(dt); if (actor.o.done && !actor.held(dt)) { actor.o.set(actor.name, { mirror }) } }
    if (cab && car) { car.st = steer; for (const s of car.steer) s.rotation.y = steer; for (const w of car.wheels) w.rotation.x += (speed * dt) / car.m.spec.R; cab.update(dt, { steer, speed, player: { x: cam.position.x, z: cam.position.z }, night, rain }) }
    cost = lerp(cost, performance.now() - t, .05); sun.target.position.copy(ctl.target); sun.position.copy(ctl.target).add(v3(...LIGHT[sunAt].dir).multiplyScalar(20)); ctl.update(); renderer.render(scene, cam); if ((wait -= dt) < 0) { wait = .3; info.textContent = body ? `${body}\norang ${cab!.people.length}  gambar ${renderer.info.render.calls}\nbuka ${took.toFixed(1)} ms  gerak ${cost.toFixed(2)} ms` : `${NAMES[pose]}\ngerak ${cost.toFixed(2)} ms` }
  })
}
if (!['list', 'cars', 'pair', 'measure', 'out'].some(k => Q.has(k))) live()
