import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Person } from './people'
import { Actor, CAST, CastLook, Crowd, GROUPS, Group, KINDS, Kind, PLAYER, VARIANTS, castAs, castLook, costs, wardrobe } from './cast'
import { NEWCOMERS } from './cast/kinds'
import { paintsOf } from './cast/loom'
import { Atmosphere } from './sky'
import { Rng, clamp, v3 } from './util'
import type { World } from './world'
// Show room for cast.ts: every type in rows by group, one of them up close with all the people it can be, and a street full of them. Not part of the game.
const t0 = performance.now(), $ = (s: string) => document.querySelector<HTMLElement>(s)!
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('#app').append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 400), orbit = new OrbitControls(cam, renderer.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = 1.62; orbit.minDistance = .4; orbit.maxDistance = 60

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
const groundMap = stone.clone(); groundMap.repeat.set(183, 183); const ground = put(new THREE.PlaneGeometry(220, 220).rotateX(-Math.PI / 2), std({ map: groundMap }), 0, 0, 0); const wallMap = paint.clone(); wallMap.repeat.set(6, 1); put(new THREE.BoxGeometry(36, 3, .3), std({ map: wallMap }), 0, 1.5, 2.5, true); put(new THREE.BoxGeometry(36.2, .14, .46), std({ color: '#b5593c' }), 0, 3.06, 2.5, true)
for (const x of [-7.2, 7.2]) { put(new THREE.CylinderGeometry(.3, .22, .5, 8), std({ color: '#a8583a', flatShading: true }), x, .25, 1.9, true); for (let i = 0; i < 7; i++) { const l = put(new THREE.ConeGeometry(.16, 1.1, 4), std({ color: i % 2 ? '#4d8a45' : '#6da24c', flatShading: true }), x + Math.cos(i * .9) * .18, .85 + (i % 3) * .12, 1.9 + Math.sin(i * .9) * .18, true); l.rotation.set(Math.sin(i * .9) * .5, i, -Math.cos(i * .9) * .5) } }

// ---------------------------------------------------------------- the terraces for the picture of everybody
const RISE = 1.74, DEEP = 2.45, steps = new THREE.Group(); scene.add(steps); const stepWall = paint.clone(); stepWall.repeat.set(6, .42); stepWall.offset.y = 0
function terraces(n: number) { while (steps.children.length < n) { const k = steps.children.length + 1, m = new THREE.Mesh(new THREE.BoxGeometry(40, RISE, 14), [groundTop, groundTop, groundTop, groundTop, groundTop, riser]); m.position.set(0, k * RISE - RISE / 2, k * DEEP - .75 + 7); m.receiveShadow = m.castShadow = true; steps.add(m) } steps.children.forEach((c, i) => { c.visible = i < n }) }
const topMap = stone.clone(); topMap.repeat.set(33, 11); const groundTop = std({ map: topMap }), riser = std({ map: stepWall, color: '#e6dcc4' })
const wall = scene.children.filter(o => (o as THREE.Mesh).isMesh && o.position.z > 1.5)

// ---------------------------------------------------------------- people on small moving walkways
type Spot = { p: Actor; hold: THREE.Group; disc: THREE.Group; map: THREE.Texture; x: number; y: number; z: number; tag: HTMLElement; turn: number; v: number }
const spots: Spot[] = [], more: Spot[] = []
function stand(k: CastLook, text: string, v = 0): Spot {
  const p = new Actor(k), hold = new THREE.Group(), map = stone.clone(), R = .5; map.repeat.set(1, 1); const g = new THREE.CircleGeometry(R, 28).rotateX(-Math.PI / 2), uv = g.attributes.uv, pos = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 1.2, -pos.getZ(i) / 1.2)
  const disc = new THREE.Group(); disc.add(put(g, std({ map, color: '#ffe9c8' }), 0, .024, 0), put(new THREE.CylinderGeometry(R + .03, R + .05, .022, 28), std({ color: '#a8482c' }), 0, .011, 0)); scene.add(disc); hold.add(p.g); scene.add(hold); p.g.position.set(0, .024, 0); p.heading = p.g.rotation.y = Math.PI
  const tag = document.createElement('i'); tag.textContent = text.replace(/[a-z]{8,}/gi, w => w.replace(/(..[aiueo])(?=(?:ng|ny|[b-df-hj-np-tv-z])[aiueo][a-z])/g, '$1\u00ad')); $('#tags').append(tag); return { p, hold, disc, map, x: 0, y: 0, z: 0, tag, turn: Math.PI, v }
}
/** The same place, somebody else of the same type. */
function change(s: Spot, kind: Kind, v: number) { const old = s.p; s.hold.remove(old.g); s.p = new Actor(v ? castAs(kind, v, v * 7 + 1, (v * 5 % 12) / 11) : castLook(kind)); s.v = v; s.hold.add(s.p.g); s.p.g.position.copy(old.g.position); s.p.heading = s.p.g.rotation.y = s.turn }
/** Everybody from the street, and the player at the end. */
const LIST: Kind[] = [...KINDS, PLAYER]
for (const k of LIST) spots.push(stand(castLook(k), CAST[k].label))
const groups = [...GROUPS, 'Pemain' as Group].filter(g => LIST.some(k => CAST[k].group === g)), signs = groups.map(g => { const t = document.createElement('i'); t.className = 'g'; t.textContent = g; $('#tags').append(t); return { g, t, x: 0, y: 0, z: 0 } })
/** One of a group, or one of those who came last. */
const within = (k: Kind, g: string) => (g === 'Baru' ? NEWCOMERS.includes(k) : CAST[k].group === g)
const made = Math.round(performance.now() - t0)

// ---------------------------------------------------------------- state
const HOURS: Record<string, number> = { Pagi: 8.2, Sore: 17.15, Malam: 20 }, PACE: Record<string, number> = { Diam: 0, Jalan: 1.25, Lari: 3.5 }, VIEW: Record<string, number> = { Depan: 0, Samping: -Math.PI / 2, Belakang: Math.PI, Wajah: 0, 'Jarak main': 0 }
const st = { hour: 8.2, light: 'Pagi', view: 'Depan', who: -1, group: '' as Group | 'Baru' | '', pose: 'Diam', labels: true, angle: 0, all: false, ramai: false }
function size() { const w = innerWidth || 1280, h = innerHeight || 720; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() }
const tall = () => cam.aspect < .9, gap = () => (tall() ? 1.36 : 1.26), /** the part of the screen above the buttons */ room = () => clamp(1 - ($('#bar').offsetHeight + 24) / (innerHeight || 720), .5, 1), T15 = Math.tan(15 * Math.PI / 180), pitchOf = (rows: number) => (rows > 1 ? .36 : .09)
/** How far back the camera has to stand to see `rows` terraces of `n` people. */
const back = (n: number, rows: number) => { const p = pitchOf(rows), w = n * gap() + .5, high = (rows - 1) * (RISE * Math.cos(p) + DEEP * Math.sin(p)) + 2.35; return Math.max(w / 2 / T15 / cam.aspect, high / 2 / T15 / (room() - .08)) + (rows - 1) * DEEP * .42 }
const lampsOn: THREE.MeshStandardMaterial[] = [], bulbs: THREE.Mesh[] = []
let rowsOf: number[][] = [], wide = 13
/** Everybody on terraces, group after group. Small groups share a terrace. One group alone, or all people of one type, stand on the ground. */
function arrange() {
  if (st.who >= 0) { const s = spots[st.who]; s.x = s.y = s.z = 0; const n = more.length, c = tall() ? 4 : 6; more.forEach((m, i) => { const row = i / c | 0, len = Math.min(c, n - row * c); m.x = ((len - 1) / 2 - (i % c)) * gap(); m.z = row * DEEP; m.y = row * RISE }); wide = Math.min(n, c); return }
  const list: string[] = st.group === 'Baru' ? ['Baru'] : groups.filter(g => !st.group || g === st.group), title = st.group ? 0 : 1.45
  const lay = (C: number) => { const place: { row: number; at: number; i: number }[] = [], heads: { g: string; at: number; row: number }[] = []; let row = 0, at = 0; for (const g of list) { const m = LIST.map((k, i) => (within(k, g) ? i : -1)).filter(i => i >= 0); if (at && at + title + m.length > C + 1) { row++; at = 0 } heads.push({ g, at, row }); at += title; for (const i of m) { if (at + 1 > C + 1.01) { row++; at = title } place.push({ row, at, i }); at += 1 } at += .35 } return { place, heads, far: back(Math.max(...place.map(p => p.at)) + 1, row + 1) } }
  // rows as long as they have to be for everybody to stand as close to the camera as possible, on a phone as on a wide screen
  let best = lay(3); for (let C = 4; C < 26; C++) { const l = lay(C); if (l.far < best.far - .01) best = l } const place = best.place; for (const h of best.heads) { const sign = signs.find(s => s.g === h.g); if (sign) { sign.x = h.at; sign.y = h.row } }
  const rows = Math.max(...place.map(p => p.row)) + 1; wide = Math.max(...place.map(p => p.at)) + 1; rowsOf = Array.from({ length: rows }, () => []); /* each row in the middle */ const len = rowsOf.map((_, r) => Math.max(...place.filter(p => p.row === r).map(p => p.at)) + 1); for (const { row, at, i } of place) { const s = spots[i]; s.x = (len[row] / 2 - at - .5) * gap(); s.y = row * RISE; s.z = row * DEEP; rowsOf[row].push(i) } for (const s of signs) { s.z = s.y * DEEP; s.x = ((len[s.y] ?? wide) / 2 - s.x - .62) * gap(); s.y = s.y * RISE }
}
/** Where the camera goes for the chosen person (or everybody) and view. The bar at the bottom covers part of the picture. */
function aim() {
  if (st.ramai) return; if (st.view === 'Wajah' && st.who < 0) st.who = 0; if (st.who < 0 || !st.all) for (const m of more.splice(0)) { scene.remove(m.hold, m.disc); m.tag.remove() } arrange(); const many = st.who < 0 || st.all, me = st.who < 0 ? null : spots[st.who], k = me ? me.p.g.scale.y : 1, rows = many ? (st.who < 0 ? rowsOf.length : Math.ceil(more.length / Math.max(1, wide))) : 1; terraces(rows - 1); for (const w of wall) w.visible = rows === 1; for (const b of bulbs) b.visible = rows === 1; ground.visible = true
  const free = room(), at = v3(0, .92, 0), D = v3(0, .1, -1), t = T15; let d = 4.6, fov = 30
  if (many) { const pitch = pitchOf(rows); D.set(0, Math.sin(pitch), -Math.cos(pitch)); d = back(wide, rows); at.set(0, .84 + (rows - 1) * RISE / 2 - (1 - free) * t * d * .92, (rows - 1) * DEEP / 2) }
  else if (st.view === 'Jarak main') { fov = 57; d = 6; at.y = 1.5; D.set(0, Math.sin(.15), -Math.cos(.15)) }
  else if (st.view === 'Wajah') { const kid = me && CAST[LIST[st.who]].kid ? 1.02 : 1; fov = 26; d = Math.max(1.3, .5 / 2 / Math.tan(13 * Math.PI / 180) / cam.aspect); at.y = 1.63 * k * kid - (1 - free) * Math.tan(13 * Math.PI / 180) * d; D.set(-.12, .03, -1) }
  else { d = Math.max(2.1 / 2 / t / free, 1.2 / 2 / t / cam.aspect); at.y = .95 - (1 - free) * t * d }
  st.angle = VIEW[st.view]; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(at).addScaledVector(D.normalize(), d); orbit.target.copy(at); orbit.enableDamping = false; orbit.update(); orbit.enableDamping = true
  // a name may be as wide as the space between two people in its own row
  cam.updateMatrixWorld(); for (const s of spots) { const a = v3(0, s.y, s.z - .62).project(cam).x, b = v3(gap(), s.y, s.z - .62).project(cam).x; const w = Math.abs(a - b) / 2 * innerWidth; s.tag.style.setProperty('hyphens', w > 61 ? 'none' : 'manual'); s.tag.style.maxWidth = `${Math.max(33, w - 3) | 0}px`; s.tag.style.fontSize = `${clamp(w / 7, 8.5, 12.5).toFixed(1)}px` }
  const c = me ? CAST[LIST[st.who]] : null; $('#who').innerHTML = c ? `<b>${c.label}</b><span>${c.note}</span>` : `<b>${st.group || 'Warga Steenberg'}</b><span>${st.group ? '' : `${KINDS.length} jenis orang, masing-masing ${VARIANTS} versi, dan satu pemain. `}${tall() && !st.group ? 'Pilih kelompok untuk melihat nama mereka.' : 'Pilih satu untuk melihat dari dekat.'}</span>`
}
const P0 = v3(), show = (i: number) => !st.ramai && (st.who < 0 ? !st.group || within(LIST[i], st.group) : i === st.who && !st.all)
const shown = () => [...spots.filter((_, i) => show(i)), ...(st.ramai ? [] : more)]
function live(dt: number) {
  if (st.ramai) { street(dt); return }
  for (const s of shown()) {
    const want = Math.PI + st.angle, g = s.p.g; let e = want - s.turn; e = Math.atan2(Math.sin(e), Math.cos(e)); s.turn += Math.abs(e) < .002 ? e : e * (1 - Math.exp(-dt * 7)); s.p.heading = g.rotation.y = s.turn; s.p.lookYaw = st.who >= 0 && !st.all && (st.view === 'Wajah' || st.view === 'Jarak main' || st.view === 'Depan') ? Math.atan2(cam.position.x - s.x, cam.position.z - s.z) : null; const v = PACE[st.pose] * (.45 + .55 * g.scale.y); s.p.calm = st.view === 'Wajah'
    g.position.x += Math.sin(s.turn) * v * dt; g.position.z += Math.cos(s.turn) * v * dt; s.p.update(dt); s.hold.position.set(s.x - g.position.x, s.y, s.z - g.position.z); s.disc.position.set(s.x, s.y, s.z); s.map.offset.set((g.position.x / 1.2) % 1, (-g.position.z / 1.2) % 1)
  }
}
const tagAt = (t: HTMLElement, x: number, y: number, z: number, drop = '-50%') => { P0.set(x, y, z).project(cam); t.style.transform = `translate(${((P0.x + 1) / 2) * innerWidth}px,${((1 - P0.y) / 2) * innerHeight}px) translate(-50%,${drop})` }
function frame(dt: number) {
  live(dt); orbit.update(); sky.time = st.hour; const S = sky.sun.shadow.camera, R = st.ramai ? 26 : st.who >= 0 && !st.all ? 5 : 11; if (S.right !== R) { Object.assign(S, { left: -R, right: R, top: R, bottom: -R }); S.updateProjectionMatrix() } sky.update(dt, cam.position, st.ramai ? P0.set(17, 0, -3) : P0.set(orbit.target.x, 0, orbit.target.z)); for (const l of lampsOn) l.emissiveIntensity = .1 + sky.night * 5
  spots.forEach((s, i) => { const v = show(i); s.hold.visible = s.disc.visible = v; const on = v && st.labels && st.who < 0 && /* all the names do not fit on a phone: there they come with the group */ !(tall() && !st.group); s.tag.style.display = on ? '' : 'none'; if (on) tagAt(s.tag, s.x, s.y - (rowsOf.length > 1 ? .14 : .12), s.z - .62, '-11px') })
  for (const s of signs) { const on = !st.ramai && st.who < 0 && st.labels && !st.group; s.t.style.display = on ? '' : 'none'; if (on) tagAt(s.t, s.x, s.y + 1, s.z) }
  renderer.render(scene, cam)
}
for (const l of lamps) { const b = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffc98a', emissiveIntensity: 0 }); lampsOn.push(b); bulbs.push(put(new THREE.SphereGeometry(.13, 10, 8), b, l.x, l.y, l.z)); bulbs.at(-1)!.visible = rowsOf.length === 1 }

// ---------------------------------------------------------------- "Ramai": a street with sixty people of any mixture
type Walker = { p: Actor; look: CastLook; dir: number; lane: number; pace: number; run: number; stay: number; talk: number; face: number; phase: number }
const crew: Walker[] = [], walls = new THREE.Group(); scene.add(walls); walls.visible = false; let crowd = new Crowd(new Rng(5)), pr = new Rng(77), worst = 0, own = 0, frames = 0
{ // two plain rows of houses, so the street has a scale
  const cols = ['#e8d3a4', '#c9dcd2', '#e6bfa0', '#d7d0b8', '#b9cfc6', '#e9dcc0', '#d9a88a'], doors = ['#6b3a2c', '#2f5f5b', '#7a5230', '#40506e'], box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std({ color: c })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; walls.add(m) }
  for (const s of [1, -1]) for (let x = -14, i = 0; x < 78; i++) { const w = 5 + (i * 7 % 4), h = 3.4 + (i * 5 % 3) * .7, z = -3 + s * 7.6; box(w - .1, h, 2, cols[(i * 3 + (s > 0 ? 0 : 2)) % 7], x + w / 2, h / 2, z); box(w - .1, .9, 2.04, '#8c8472', x + w / 2, .45, z); box(w + .2, .16, 2.9, '#a8583a', x + w / 2, h + .06, z - s * .3); box(1.05, 2.1, .1, doors[i % 4], x + w * .3, 1.05, z - s * 1.03); box(1.5, 1.05, .1, '#33424a', x + w * .68, 1.62, z - s * 1.02); box(1.8, .1, .9, i % 2 ? '#c2553a' : '#3f7f78', x + w * .68, 2.4, z - s * 1.4); x += w }
}
const END = [-10, 66], near = (w: Walker) => crew.filter(o => o !== w && Math.abs(o.p.g.position.x - w.p.g.position.x) < 5)
/** Somebody new on the street: a new person every time, never the same one twice at the same moment. */
function enter(w: Walker, x: number) {
  if (w.p) { scene.remove(w.p.g); crowd.gone(w.look) } w.look = crowd.next({ hour: st.hour }, near({ p: { g: { position: { x } } } } as unknown as Walker)); const c = CAST[w.look.kind], old = c.age > .75 || w.look.age > .75; w.p = new Actor(w.look); w.p.g.position.set(x, 0, w.lane); w.run = pr.chance(.07) && !old ? 1 : 0; w.pace = (w.run ? pr.range(3, 3.8) : pr.range(.95, 1.5) * (old ? .62 : 1)) * (.45 + .55 * w.p.g.scale.y); scene.add(w.p.g)
}
function fill(n = 60) {
  for (const w of crew.splice(0)) scene.remove(w.p.g); crowd = new Crowd(new Rng(pr.int(1, 9999)))
  for (let i = 0; i < n; i++) { const w = { dir: i % 2 ? 1 : -1, lane: -3 + pr.range(-5.6, 5.6), stay: 0, talk: 0, face: 0, phase: pr.next() * 9 } as Walker, x = 1.5 + (i / n) * 46 * (i % 3 ? 1 : .55) + pr.range(-.8, .8); enter(w, x); crew.push(w); w.p.heading = w.p.g.rotation.y = (w.dir * Math.PI) / 2 }
  // some stand together and talk, on the sides
  for (let i = 0; i < 9; i++) { const a = crew[i * 6], b = crew[i * 6 + 1], x = 4 + i * 5 + pr.range(-1, 1), z = -3 + (i % 2 ? 1 : -1) * pr.range(4.2, 5.6); a.p.g.position.set(x, 0, z); b.p.g.position.set(x + .5, 0, z + .85); a.lane = z; b.lane = z + .85; a.stay = b.stay = pr.range(14, 40); a.face = Math.atan2(.5, .85); b.face = a.face + Math.PI; a.run = b.run = 0 }
}
function street(dt: number) {
  const t = performance.now(); for (const w of crew) {
    const g = w.p.g, P = g.position; let want = (w.dir * Math.PI) / 2, talk = false
    if (w.stay > 0) { w.stay -= dt; want = w.face; w.phase += dt; talk = Math.sin(w.phase * .9) > .2 }
    else { for (const o of crew) { if (o === w) continue; const dx = (o.p.g.position.x - P.x) * w.dir, dz = o.p.g.position.z - P.z; if (dx > 0 && dx < 1.7 && Math.abs(dz) < .62) w.lane += (dz > 0 ? -1 : 1) * dt * 1.3 } w.lane = clamp(w.lane, -8.8, 2.8); P.z += (w.lane - P.z) * Math.min(1, dt * 1.6); P.x += w.dir * w.pace * dt; if (w.dir > 0 ? P.x > END[1] : P.x < END[0]) { w.lane = -3 + pr.range(-5.6, 5.6); enter(w, w.dir > 0 ? END[0] : END[1]); w.p.heading = w.p.g.rotation.y = want } }
    let e = want - w.p.g.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); w.p.heading = w.p.g.rotation.y += e * (1 - Math.exp(-dt * 5)); w.p.update(dt, talk)
  }
  own += performance.now() - t; frames++
}
function ramai(on: boolean) {
  if (st.ramai === on) return; st.ramai = on; walls.visible = on; for (const w of wall) w.visible = !on; steps.visible = !on; Person.eye = on ? cam.position : null; wardrobe.live = on; document.body.classList.toggle('ramai', on)
  if (on) { st.who = -1; for (const m of more.splice(0)) { scene.remove(m.hold, m.disc); m.tag.remove() } fill(); cam.fov = 57; cam.updateProjectionMatrix(); const up = tall(); cam.position.set(up ? -4.6 : -3.4, up ? 2.7 : 2.25, -3.2); orbit.target.set(9, 1.05, -3); orbit.update(); worst = own = frames = 0 }
  else { for (const w of crew.splice(0)) scene.remove(w.p.g); aim() }
}
let lastText = 0
function report(now: number) { if (now - lastText < 500) return; lastText = now; const c = wardrobe.count, seen = crew.filter(w => w.p.ready).length; $('#who').innerHTML = `<b>Jalan ramai</b><span>${seen < crew.length ? `Menjahit baju, ${seen} dari ${crew.length} orang siap.` : `${crew.length} orang. Tekstur ${(wardrobe.bytes / 1048576).toFixed(0)} MB untuk ${c.near} orang dekat, gerak ${(own / Math.max(1, frames)).toFixed(1)} ms, ${renderer.info.render.calls} gambar.`}</span>`; own = frames = 0 }

// ---------------------------------------------------------------- buttons
const buttons: (() => void)[] = [], btn = (box: string, text: string, on: () => boolean | undefined, act: () => void, name?: string) => { const b = document.createElement('button'); b.textContent = text; if (name) b.setAttribute('aria-label', name); b.onclick = () => { act(); refresh() }; $(box).append(b); const f = () => { const v = on(); if (v !== undefined) b.setAttribute('aria-pressed', String(v)) }; buttons.push(f); f() }, refresh = () => { buttons.forEach(f => f()); document.body.classList.toggle('one', st.who >= 0) }
const pick = (i: number) => { ramai(false); const n = LIST.length; st.who = i < -1 ? n - 1 : i >= n ? -1 : i; if (st.who < 0) { st.all = false; st.group = ''; if (st.view === 'Wajah') st.view = 'Depan' } if (st.all) kinfolk(); refresh(); aim() }, view = (n: string) => { ramai(false); st.view = n; if (n === 'Wajah') st.all = false; aim(); refresh() }, time = (h: number | string) => { st.light = typeof h === 'string' ? h : ''; st.hour = typeof h === 'string' ? HOURS[h] : h; refresh() }, pose = (n: string) => { st.pose = n; refresh() }
/** All the people one type can be, side by side. */
function kinfolk() { for (const m of more.splice(0)) { scene.remove(m.hold, m.disc); m.tag.remove() } const k = LIST[st.who]; for (let v = 0; v < VARIANTS; v++) { const s = stand(v ? castAs(k, v, v * 7 + 1, (v * 5 % 12) / 11) : castLook(k), '', v); s.tag.style.display = 'none'; more.push(s) } }
const other = (v: number) => { const s = spots[Math.max(0, st.who)]; change(s, LIST[Math.max(0, st.who)], ((v % VARIANTS) + VARIANTS) % VARIANTS) }
const only = (g: Group | 'Baru' | '') => { ramai(false); st.who = -1; st.all = false; st.group = g; if (st.view === 'Wajah') st.view = 'Depan'; aim(); refresh() }
btn('#pick', '◀', () => undefined, () => pick(st.who - 1), 'Jenis sebelumnya'); btn('#pick', 'Semua', () => st.who < 0 && !st.group && !st.ramai, () => only('')); btn('#pick', '▶', () => undefined, () => pick(st.who + 1), 'Jenis berikutnya')
for (const g of [...groups, 'Baru'] as (Group | 'Baru')[]) btn('#group', g, () => !st.ramai && st.group === g && st.who < 0, () => only(g)); btn('#group', 'Ramai', () => st.ramai, () => { if (st.ramai) { ramai(false) } else ramai(true) })
for (const k of Object.keys(VIEW)) btn('#look', k, () => !st.ramai && st.view === k, () => view(k)); for (const k of Object.keys(PACE)) btn('#move', k, () => st.pose === k, () => pose(k)); for (const k of Object.keys(HOURS)) btn('#light', k, () => st.light === k, () => time(k))
btn('#opt', 'Ganti orang', () => undefined, () => { if (st.all) { st.all = false; aim() } other(spots[st.who].v + 1) }); { const b = $('#opt').lastElementChild!; buttons.push(() => { b.textContent = LIST[st.who] === PLAYER ? 'Ganti baju' : 'Ganti orang' }) } btn('#opt', `${VARIANTS} versi`, () => st.all, () => { st.all = !st.all; if (st.all) { if (st.view === 'Wajah') st.view = 'Depan'; kinfolk() } aim() })
addEventListener('keydown', e => { if (e.key === 'ArrowLeft') pick(st.who - 1); else if (e.key === 'ArrowRight') pick(st.who + 1); else return; e.preventDefault() }); addEventListener('resize', () => { size(); aim() }); size(); refresh(); aim()
// click or tap a person to pick them
{ let sx = 0, sy = 0; const ray = new THREE.Raycaster(), el = renderer.domElement; el.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY }); el.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 6 || st.who >= 0 || st.ramai) return; ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), cam); let best = -1, bd = .5; LIST.forEach((_, i) => { if (!show(i)) return; const s = spots[i], d = ray.ray.distanceToPoint(P0.set(s.x, s.y + .95, s.z)); if (d < bd) { bd = d; best = i } }); if (best >= 0) pick(best) }) }
for (let i = 0; i < 40; i++) live(.03); frame(.016); document.body.classList.add('ready'); const ready = Math.round(performance.now())
let last = performance.now(), paused = false; renderer.setAnimationLoop(now => { const dt = clamp((now - last) / 1000, 0, .05), t = performance.now(); last = now; if (!paused) { frame(dt); if (st.ramai) { worst = Math.max(worst, performance.now() - t); report(now) } } })
/** for checks: __c.pick(-1..), __c.view('Wajah'), __c.time(20 or 'Sore'), __c.pose('Jalan'), __c.other(3), __c.ramai(true), __c.step(.5) runs that many seconds and draws; __c.pause(true) stops the clock in between */
Object.assign(window, { __c: { view, time, pick, pose, other, only, ramai, change, all(v: boolean) { st.all = v; if (v) kinfolk(); aim(); refresh() }, step(sec = .016) { for (let t = 0; t < sec; t += 1 / 60) { live(1 / 60) } frame(1e-4); return true }, pause(v = true) { paused = v }, turn(a: number) { st.angle = a }, eye(p: number[], t: number[], fov = 30) { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.fromArray(p); orbit.target.fromArray(t); orbit.update(); frame(1e-4) }, st, scene, cam, renderer, spots, crew, sky, costs, wardrobe, KINDS: LIST, CAST, Actor, Person, castAs, paintsOf, Crowd, get worst() { return worst }, set worst(v: number) { worst = v }, info: () => ({ made, ready, costs, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) } })
