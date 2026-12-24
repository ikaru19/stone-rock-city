import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Look, Person } from './people'
import { Actor, CAST, KINDS, Kind, castLook, costs } from './cast'
import { Atmosphere } from './sky'
import { Rng, clamp, v3 } from './util'
import type { World } from './world'
// Show room for cast.ts: the six new people in a row, each with today's model of a similar person beside them. Not part of the game.
const t0 = performance.now(), $ = (s: string) => document.querySelector<HTMLElement>(s)!
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('#app').append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 400), orbit = new OrbitControls(cam, renderer.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = 1.62; orbit.minDistance = .4; orbit.maxDistance = 40

// ---------------------------------------------------------------- the game sky itself, in an empty town with a few street lamps
const spare = new Map<string, THREE.MeshStandardMaterial>(), mats = new Proxy({}, { get: (_, k: string) => { let m = spare.get(k); if (!m) spare.set(k, (m = new THREE.MeshStandardMaterial())); return m }, ownKeys: () => [] })
const lamps = [-6.5, 7.5].map(x => v3(x, 5.8, -1.2)), town = { mats, lamps, h: () => 0, inside: () => false, wheel: new THREE.Object3D(), map: null, bulbs: new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc98a' }), farU: { uSun: { value: v3() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uK: { value: 0 }, uMist: { value: 0 } } }
const sky = new Atmosphere(renderer, scene, town as unknown as World); Object.assign(sky.sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8 }); sky.sun.shadow.normalBias = .075; sky.sun.shadow.bias = -.0007; /* as soft on faces as in the game */ sky.sun.shadow.camera.updateProjectionMatrix()
// the game tones the whole picture at the end; here every material does it for itself, so the sky has to as well
{ const dome = (sky as unknown as { dome?: THREE.Mesh }).dome, m = dome?.material as THREE.ShaderMaterial | undefined; if (m?.fragmentShader) { m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'); m.needsUpdate = true } }

// ---------------------------------------------------------------- ground, wall and a little greenery
const pic = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const r = new Rng(12), stone = pic(256, 256, c => { c.fillStyle = '#8f8878'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) for (const o of [0, -256]) { const v = r.int(-9, 9); c.fillStyle = `rgb(${186 + v},${176 + v},${156 + v})`; c.fillRect(x * 128 + (y % 2) * 64 + o + 2, y * 64 + 2, 124, 60); c.fillStyle = 'rgba(255,248,228,.16)'; c.fillRect(x * 128 + (y % 2) * 64 + o + 2, y * 64 + 2, 124, 3) } for (let i = 0; i < 1500; i++) { c.fillStyle = i % 2 ? 'rgba(90,80,64,.12)' : 'rgba(255,250,236,.12)'; c.fillRect(r.range(0, 256), r.range(0, 256), 3, 2) } })
const paint = pic(512, 256, c => { c.fillStyle = '#e8d3a4'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 70; i++) { c.fillStyle = i % 2 ? 'rgba(255,244,214,.14)' : 'rgba(190,150,96,.09)'; c.fillRect(r.range(-60, 512), r.range(0, 256), r.range(40, 160), r.range(8, 40)) } c.fillStyle = '#3f7f78'; c.fillRect(0, 176, 512, 80); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(0, 176, 512, 4); for (let i = 0; i < 40; i++) { c.fillStyle = i % 2 ? 'rgba(20,50,48,.12)' : 'rgba(160,220,206,.08)'; c.fillRect(r.range(-40, 512), r.range(180, 256), r.range(20, 120), r.range(4, 18)) } const g = c.createLinearGradient(0, 226, 0, 256); g.addColorStop(0, 'rgba(60,48,34,0)'); g.addColorStop(1, 'rgba(60,48,34,.5)'); c.fillStyle = g; c.fillRect(0, 226, 512, 30) })
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: .9, ...o }), put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cast = false) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = cast; scene.add(o); return o }
const groundMap = stone.clone(); groundMap.repeat.set(60, 60); put(new THREE.PlaneGeometry(72, 72).rotateX(-Math.PI / 2), std({ map: groundMap }), 0, 0, 0); const wallMap = paint.clone(); wallMap.repeat.set(6, 1); put(new THREE.BoxGeometry(36, 3, .3), std({ map: wallMap }), 0, 1.5, 2.5, true); put(new THREE.BoxGeometry(36.2, .14, .46), std({ color: '#b5593c' }), 0, 3.06, 2.5, true)
for (const x of [-7.2, 7.2]) { put(new THREE.CylinderGeometry(.3, .22, .5, 8), std({ color: '#a8583a', flatShading: true }), x, .25, 1.9, true); for (let i = 0; i < 7; i++) { const l = put(new THREE.ConeGeometry(.16, 1.1, 4), std({ color: i % 2 ? '#4d8a45' : '#6da24c', flatShading: true }), x + Math.cos(i * .9) * .18, .85 + (i % 3) * .12, 1.9 + Math.sin(i * .9) * .18, true); l.rotation.set(Math.sin(i * .9) * .5, i, -Math.cos(i * .9) * .5) } }

// ---------------------------------------------------------------- people on small moving walkways
const base: Look = { seed: 11, female: false, age: .4, skin: '#b67b52', hair: '#15110f', top: '#2f6da8', bottom: '#27324a', head: 'short', hijab: '#d9c3b0', pattern: 0, jacket: false, sarong: false, shorts: false, build: 1, height: 1, moustache: false, glasses: false, carry: 'none' }
/** The closest thing today's generator can make. */
const TODAY: Record<Kind, Partial<Look>> = {
  jawara: { age: .84, build: 1.24, height: .99, outfit: 'jacket', jacket: true, top: '#5b3321', inner: '#2b2d33', bottom: '#4a5f7a', hair: '#5a5552', moustache: true, shoe: '#2a2422', head: 'side' }, bapak: { seed: 24, age: .62, build: 1.24, height: .97, outfit: 'polo', pattern: 1, top: '#2f6da8', bottom: '#6b5a44', sandals: true, moustache: true },
  warung: { seed: 31, female: true, age: .6, build: 1.12, height: .93, outfit: 'gamis', pattern: 2, top: '#8b4a7d', hijab: '#c98a4a', head: 'hijab', bottom: '#3a3a3d', sandals: true }, wisata: { seed: 42, female: true, age: .2, build: .92, height: .95, outfit: 'jacket', jacket: true, top: '#e8875a', inner: '#efeadd', bottom: '#34465f', head: 'long', shoe: '#d9d5ca', carry: 'phone' },
  ojol: { seed: 53, age: .45, build: 1.04, height: .99, outfit: 'jacket', jacket: true, top: '#7a2e5a', inner: '#2b2d33', bottom: '#1e1f22', head: 'short' }, tongkrong: { seed: 64, age: .15, build: .88, height: 1.0, outfit: 'jacket', jacket: true, top: '#c9c1ad', inner: '#2b2d33', bottom: '#1e1f22', head: 'side', sandals: true, carry: 'pocket' },
}
type Spot = { p: Person; hold: THREE.Group; disc: THREE.Group; map: THREE.Texture; x: number; z: number; tag: HTMLElement; old: boolean; turn: number }
const spots: Spot[] = []
function stand(p: Person, text: string, old: boolean): Spot {
  const hold = new THREE.Group(), map = stone.clone(), R = old ? .36 : .5; map.repeat.set(1, 1); const g = new THREE.CircleGeometry(R, 28).rotateX(-Math.PI / 2), uv = g.attributes.uv, pos = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 1.2, -pos.getZ(i) / 1.2)
  const disc = new THREE.Group(); disc.add(put(g, std({ map, color: old ? '#a9aaa4' : '#ffe9c8' }), 0, .024, 0), put(new THREE.CylinderGeometry(R + .03, R + .05, .022, 28), std({ color: old ? '#777a76' : '#a8482c' }), 0, .011, 0)); scene.add(disc); hold.add(p.g); scene.add(hold); p.g.position.set(0, .024, 0); p.heading = p.g.rotation.y = Math.PI
  const tag = document.createElement('i'); tag.textContent = text; if (old) tag.className = 'old'; $('#tags').append(tag); const s = { p, hold, disc, map, x: 0, z: 0, tag, old, turn: Math.PI }; spots.push(s); return s
}
for (const k of KINDS) { stand(new Actor(castLook(k)), CAST[k].label, false); stand(new Person({ ...base, ...TODAY[k] }), 'model lama', true) }
const made = Math.round(performance.now() - t0)

// ---------------------------------------------------------------- state
const HOURS: Record<string, number> = { Pagi: 8.2, Sore: 17.15, Malam: 20 }, PACE: Record<string, number> = { Diam: 0, Jalan: 1.25, Lari: 3.5 }, VIEW: Record<string, number> = { Depan: 0, Samping: -Math.PI / 2, Belakang: Math.PI, Wajah: 0, 'Jarak main': 0 }
const st = { hour: 8.2, light: 'Pagi', view: 'Depan', who: -1, pose: 'Diam', old: true, labels: true, angle: 0 }
function size() { const w = innerWidth || 1280, h = innerHeight || 720; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() }
/** Wide screens get one row, upright phones two short rows. Today's model stands behind its successor, or cheek to cheek for the face view. */
const tall = () => cam.aspect < .9, gap = () => (cam.aspect < 1.35 ? 1.1 : 1.26)
function arrange() { const n = KINDS.length, two = tall(); spots.forEach((s, j) => { const i = j >> 1, face = st.view === 'Wajah'; s.x = two ? (1 - (i % 3)) * 1.02 + (i < 3 ? -.26 : .26) : ((n - 1) / 2 - i) * gap(); s.z = two ? (i < 3 ? .8 : -1.3) : 0; if (s.old) { s.x -= face ? .46 : gap() * .47; s.z += face ? .06 : 1 } s.disc.position.set(s.x, 0, s.z) }) }
/** Where the camera goes for the chosen person (or the whole row) and view. The bar at the bottom covers part of the picture. */
function aim() {
  if (st.view === 'Wajah' && st.who < 0) st.who = 0; arrange(); const all = st.who < 0, me = all ? null : spots[st.who * 2], k = me ? me.p.look.height : 1, x = me?.x ?? 0, z = me?.z ?? 0, free = clamp(1 - ($('#bar').offsetHeight + 24) / (innerHeight || 720), .5, 1), at = v3(x, .92, z), D = v3(0, .1, -1), t = Math.tan(15 * Math.PI / 180); let d = 4.6, fov = 30
  if (st.view === 'Jarak main') { fov = 57; d = 6; at.y = 1.5; D.set(0, Math.sin(.15), -Math.cos(.15)) }
  else if (st.view === 'Wajah') { fov = 26; const w = st.old ? .82 : .5; d = Math.max(1.3, w / 2 / Math.tan(13 * Math.PI / 180) / cam.aspect); at.y = 1.63 * k - (1 - free) * Math.tan(13 * Math.PI / 180) * d; if (st.old) at.x -= .2; D.set(-.12, .03, -1) }
  else if (all) { const w = tall() ? 3.45 : KINDS.length * gap() + .25; d = Math.max(w / 2 / t / cam.aspect, 2.15 / 2 / t / free); at.y = .95 - (1 - free) * t * d; if (tall()) { D.set(0, .52, -1); d += 1.3; at.z = -.5 } }
  else { d = Math.max(2.1 / 2 / t / free, (st.old ? 1.9 : 1.2) / 2 / t / cam.aspect); at.y = .95 - (1 - free) * t * d; at.x -= st.old ? .24 : 0 }
  st.angle = VIEW[st.view]; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(at).addScaledVector(D.normalize(), d); orbit.target.copy(at); orbit.enableDamping = false; orbit.update(); orbit.enableDamping = true
  const c = me ? CAST[KINDS[st.who]] : null; $('#who').innerHTML = c ? `<b>${c.label}</b><span>${c.note}</span>` : `<b>Enam orang Steenberg</b><span>${tall() && st.old ? 'Pilih satu untuk melihatnya di samping model lama.' : 'Pilih satu untuk melihat dari dekat.'}</span>`
}
const P0 = v3(), show = (s: Spot, i: number) => (st.old ? !(s.old && st.who < 0 && tall()) : !s.old) && (st.who < 0 || i >> 1 === st.who)
function live(dt: number) {
  for (const s of spots) {
    const want = Math.PI + st.angle, g = s.p.g; let e = want - s.turn; e = Math.atan2(Math.sin(e), Math.cos(e)); s.turn += Math.abs(e) < .002 ? e : e * (1 - Math.exp(-dt * 7)); s.p.heading = g.rotation.y = s.turn; s.p.lookYaw = st.who >= 0 && (st.view === 'Wajah' || st.view === 'Jarak main' || st.view === 'Depan') ? Math.atan2(cam.position.x - s.x, cam.position.z - s.z) : null; const v = PACE[st.pose]; if (s.p instanceof Actor) s.p.calm = st.view === 'Wajah'
    g.position.x += Math.sin(s.turn) * v * dt; g.position.z += Math.cos(s.turn) * v * dt; s.p.update(dt); s.hold.position.set(s.x - g.position.x, 0, s.z - g.position.z); s.map.offset.set((g.position.x / 1.2) % 1, (-g.position.z / 1.2) % 1)
  }
}
function frame(dt: number) {
  live(dt); orbit.update(); sky.time = st.hour; sky.update(dt, cam.position, P0.set(orbit.target.x, 0, 0)); for (const l of lampsOn) l.emissiveIntensity = .1 + sky.night * 5
  spots.forEach((s, i) => { const v = show(s, i); s.p.g.visible = s.disc.visible = v; const on = v && st.labels && st.view !== 'Wajah' && (s.old ? st.view !== 'Jarak main' : st.who < 0); s.tag.style.display = on ? '' : 'none'; if (on) { P0.set(s.x, s.old ? .1 : 2 * s.p.look.height + (s.p.look.height < .97 ? .03 : 0), s.old ? s.z - .36 : s.z).project(cam); s.tag.style.transform = `translate(${((P0.x + 1) / 2) * innerWidth}px,${((1 - P0.y) / 2) * innerHeight}px) translate(-50%,-50%)` } })
  renderer.render(scene, cam)
}
const lampsOn: THREE.MeshStandardMaterial[] = []; for (const l of lamps) { const b = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc98a', emissiveIntensity: 0 }); lampsOn.push(b); put(new THREE.SphereGeometry(.13, 10, 8), b, l.x, l.y, l.z) }

// ---------------------------------------------------------------- buttons
const buttons: (() => void)[] = [], btn = (box: string, text: string, on: () => boolean | undefined, act: () => void, name?: string) => { const b = document.createElement('button'); b.textContent = text; if (name) b.setAttribute('aria-label', name); b.onclick = () => { act(); refresh() }; $(box).append(b); const f = () => { const v = on(); if (v !== undefined) b.setAttribute('aria-pressed', String(v)) }; buttons.push(f); f() }, refresh = () => buttons.forEach(f => f())
const pick = (i: number) => { const n = KINDS.length; st.who = i < -1 ? n - 1 : i >= n ? -1 : i; if (st.who < 0 && st.view === 'Wajah') st.view = 'Depan'; aim(); refresh() }, view = (n: string) => { st.view = n; aim(); refresh() }, time = (h: number | string) => { st.light = typeof h === 'string' ? h : ''; st.hour = typeof h === 'string' ? HOURS[h] : h; refresh() }, pose = (n: string) => { st.pose = n; refresh() }
btn('#pick', '◀', () => undefined, () => pick(st.who - 1), 'Orang sebelumnya'); btn('#pick', 'Semua', () => st.who < 0, () => pick(-1)); btn('#pick', '▶', () => undefined, () => pick(st.who + 1), 'Orang berikutnya')
for (const k of Object.keys(VIEW)) btn('#look', k, () => st.view === k, () => view(k)); for (const k of Object.keys(PACE)) btn('#move', k, () => st.pose === k, () => pose(k)); for (const k of Object.keys(HOURS)) btn('#light', k, () => st.light === k, () => time(k))
btn('#opt', 'Model lama', () => st.old, () => { st.old = !st.old; aim() }); btn('#opt', 'Label', () => st.labels, () => { st.labels = !st.labels })
addEventListener('keydown', e => { if (e.key === 'ArrowLeft') pick(st.who - 1); else if (e.key === 'ArrowRight') pick(st.who + 1); else return; e.preventDefault() }); addEventListener('resize', () => { size(); aim() }); size(); aim()
// click or tap a person to pick them
{ let sx = 0, sy = 0; const ray = new THREE.Raycaster(), el = renderer.domElement; el.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY }); el.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 6 || st.who >= 0) return; ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), cam); let best = -1, bd = .5; KINDS.forEach((_, i) => { const d = ray.ray.distanceToPoint(P0.set(spots[i * 2].x, 1, spots[i * 2].z)); if (d < bd) { bd = d; best = i } }); if (best >= 0) pick(best) }) }
for (let i = 0; i < 40; i++) live(.03); frame(.016); document.body.classList.add('ready'); const ready = Math.round(performance.now())
let last = performance.now(), paused = false; renderer.setAnimationLoop(now => { const dt = clamp((now - last) / 1000, 0, .05); last = now; if (!paused) frame(dt) })
/** for checks: __c.pick(-1..5), __c.view('Wajah'), __c.time(20 or 'Sore'), __c.pose('Jalan'), __c.step(.5) runs that many seconds and draws; __c.pause(true) stops the clock in between */
Object.assign(window, { __c: { view, time, pick, pose, step(sec = .016) { for (let t = 0; t < sec; t += 1 / 60) { live(1 / 60) } frame(1e-4); return true }, pause(v = true) { paused = v }, old(v: boolean) { st.old = v; aim(); refresh() }, turn(a: number) { st.angle = a }, eye(p: number[], t: number[], fov = 30) { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.fromArray(p); orbit.target.fromArray(t); orbit.update(); frame(1e-4) }, st, scene, cam, renderer, spots, sky, costs, info: () => ({ made, ready, costs, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) } })
