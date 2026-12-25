import * as THREE from 'three'
import { materials } from '../buildings'
import { Picture } from '../engine/picture'
import { Atmosphere } from '../sky'
import { makeTextures } from '../textures'
import { v3 } from '../util'
import type { World } from '../world'
import { HouseMaker, type HouseView } from './house-view.ts'
import { netOf } from './houses.ts'
import { UKURAN_BATU } from './patokan-batu-ukuran.ts'
import { UKURAN } from './patokan-bumiaji.ts'
import { TAPAK } from './patokan-junrejo-contoh.ts'
import { inPoly, segGap, type P2 } from './pen.ts'
import type { Ruas } from './pinggir-alat.ts'
import type { Plot, Square } from './square.ts'

/* ------------------------------------------------------------------ *
 *  Show room for the landmarks: landmark.html. One place at a time on *
 *  a road of 9 metres, to walk around. Not part of the game.          *
 * ------------------------------------------------------------------ */
type Part = { name: string; w: number; d: number; at?: 'utara' | 'selatan' | 'atas' | 'tengah'; up?: number; round?: boolean; dx?: number; /** how far the way in lies from the middle */ pintu?: number }
type Item = { n: string; group: number; parts: Part[]; /** how much the land behind it lies higher or lower */ back: number }
type Hint = { mirip?: string; penting?: number }
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!, ROAD = 9, MID = 150
const SLOPE: Record<string, number> = { 'Mantol Loro': -14, 'Lapak Kelip': -14, 'Bukit Ngalamun': -16, 'Balkon Kulon': -12, 'Punthuk Kabut': -12, 'Jurang Mak Tratap': -16, 'Plataran Cemara': -12, 'Watu Ngadeg': 14, 'Ladang Miring': 14, 'Pemandian Sumuk': 8, 'Kelokan Kethek': 10, 'Makam Pinggir Kutha': 6, 'Ladang Jagung Nanjak': 12, 'Ladang Jagung Nanjak Terus': 12, 'Grojogan Kembar Siji': 18, 'Makam Dele': 7, 'Puri Prasasti Anyar': 9, 'Sawah Undak Ukir': 12, 'Grojogan Ondo': 15, 'Gua Tentara': 8, 'Hotel Ijo Royo': 16 }
const items: Item[] = []
for (const u of UKURAN_BATU) { const q: Part = { name: u.name, w: u.w, d: u.d, at: u.at === 'atas' ? 'atas' : u.at === 'tengah' ? 'tengah' : 'utara' }, parts = [q]; if (u.at === 'pagar') parts.push({ ...q, at: 'selatan' }); if (u.name === 'Dua Menara Setrum') { q.dx = -13; parts.push({ ...q, dx: 13 }) } items.push({ n: u.name, group: 0, parts, back: SLOPE[u.name] ?? 0 }) }
for (const [name, w, d] of UKURAN) { const parts: Part[] = [{ name, w, d, pintu: name === 'Polsek Bumi Adem' ? -5 : undefined }]; if (name === 'Lorong Seragam') parts.push({ name, w, d, at: 'selatan' }); items.push({ n: name, group: 1, parts, back: SLOPE[name] ?? 0 }) }
for (const t of TAPAK) { if (t.name === 'Gapura Separo Belum' || / Seberang$/.test(t.name)) continue; const parts: Part[] = [{ name: t.name, w: t.w, d: t.d, up: t.up, round: t.round, at: t.round ? 'tengah' : t.at === 'atas' ? 'atas' : 'utara' }]; if (t.name === 'Gapura Separo') parts.push({ name: 'Gapura Separo Belum', w: 7, d: 6, at: 'selatan' }); if (t.name === 'Jembatan Gentenan') parts.push({ name: 'Jembatan Gentenan Seberang', w: 5, d: 4, at: 'selatan' }); if (t.at === 'dua') parts.push({ name: t.name + ' Seberang', w: t.w, d: t.d, at: 'selatan' }); if (/Lorong Wit|Buk Dowo|Pamit/.test(t.name)) parts.push({ name: t.name, w: t.w, d: t.d, at: 'selatan' }); items.push({ n: t.name, group: 2, parts, back: SLOPE[t.name] ?? 0 }) }
/** Which real place it nods to. Lives with the notes of the map, never in the game. */
const notes: { kelompok?: string[]; tempat?: Record<string, Hint> } = await fetch('/docs/peta-besar/patokan/pamer.json').then(r => r.json()).catch(() => ({})), hints = notes.tempat ?? {}, GROUPS = notes.kelompok ?? ['Kota', 'Utara', 'Tenggara']

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false; $('#app').append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .1, 3000), t = makeTextures(), mats = materials(t), lamps: THREE.Vector3[] = [], maker = new HouseMaker(t, mats)
let sq: Square = { key: '0_0', district: 'Kenikir', alleys: [], plots: [], land: [], things: [] }, view: HouseView | null = null, ground: THREE.Mesh | null = null, back = 0, isl = 0, now: Item = items[0], turn = 0
const raw = (x: number, z: number) => .012 * x + Math.sin(x * .03) * .3 + (z < 143 ? back * Math.min(1, (143 - z) / 60) : 0)
const h = (x: number, z: number) => { let y = raw(x, z), w = 0, s = 0; for (const p of sq.plots) { if (inPoly(p.p, x, z)) return p.y; let d = 9; for (let i = 0; i < p.p.length; i++) d = Math.min(d, segGap(x, z, p.p[i], p.p[(i + 1) % p.p.length])); if (d < 1.2) { const k = 1 - d / 1.2; w += k; s += p.y * k } } if (w) y = y * (1 - Math.min(1, w)) + (s / w) * Math.min(1, w); return y }
function soil() {
  ground?.removeFromParent(); ground?.geometry.dispose(); const N = 220, w0 = 90, st = 430 / N, pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [], c = new THREE.Color(), dry = new THREE.Color('#d8c8a0')
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) { const x = -w0 + i * st, z = -w0 + j * st; let y = h(x, z) - .03; for (const p of sq.plots) if (inPoly(p.p, x, z)) y = p.y - .16; const g = Math.abs(z - MID); if (g < ROAD / 2 + isl + 1.6 && (!isl || g > isl - 1)) y -= .14; pos.push(x, y, z); uv.push(x / 7, z / 7); c.set('#bcd884').lerp(dry, .5 + .5 * Math.sin(x * .13) * Math.sin(z * .17)); col.push(c.r, c.g, c.b); if (i < N && j < N) idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); ground = new THREE.Mesh(g, mats.grass); ground.receiveShadow = true; scene.add(ground)
}
const mock = { map: { far: { an: 1, radii: [], h: [] } }, mats, lamps, h, inside: () => false, wheel: new THREE.Object3D(), bulbs: new THREE.MeshStandardMaterial({ emissive: '#ffd27a' }), farU: { uSun: { value: v3() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uK: { value: 1 }, uMist: { value: 0 } } } as unknown as World
const sky = new Atmosphere(renderer, scene, mock), pic = new Picture(renderer, scene, cam), eye = v3(), look = v3(0, 0, -1), UP = v3(0, 1, 0); sky.time = 9.5

function square(it: Item): Square {
  back = it.back; isl = 0; const N = MID - ROAD / 2 - 1.5, S = MID + ROAD / 2 + 1.5, plots: Plot[] = [], pinggir: Ruas[] = [], line = (z: number) => { const p: [number, number, number][] = []; for (let x = -80; x <= 330; x += 6) p.push([x, raw(x, MID) + .03, z]); return p }
  const mid = it.parts.find(p => p.at === 'tengah'); if (mid) { isl = mid.d / 2 + .4; for (const e of [-1, 1]) pinggir.push({ k: 'aspal', p: line(MID + e * (isl + ROAD / 2)), d: ROAD }) } else pinggir.push({ k: 'aspal', p: line(MID), d: ROAD })
  for (const q of it.parts) {
    const x = 125 + (q.dx ?? 0), { w, d } = q; let p: P2[], door: P2, y = raw(x, MID) + .12 + (q.up ?? 0)
    if (q.at === 'atas') { p = [[x - d / 2, MID - w / 2], [x + d / 2, MID - w / 2], [x + d / 2, MID + w / 2], [x - d / 2, MID + w / 2]]; door = [x - d / 2 - .6, MID]; y = raw(x, MID) + .03 }
    else if (q.at === 'tengah') { p = q.round ? Array.from({ length: 14 }, (_, i): P2 => [x + Math.cos(i * .4488) * w / 2, MID + Math.sin(i * .4488) * d / 2]) : [[x - w / 2, MID - d / 2], [x + w / 2, MID - d / 2], [x + w / 2, MID + d / 2], [x - w / 2, MID + d / 2]]; door = [x, MID + d / 2 + .5] }
    else if (q.at === 'selatan') { p = [[x + w / 2, S + d], [x - w / 2, S + d], [x - w / 2, S], [x + w / 2, S]]; door = [x, S - .6] }
    else { p = [[x - w / 2, N - d], [x + w / 2, N - d], [x + w / 2, N], [x - w / 2, N]]; door = [x + (q.pintu ?? 0), N + .8] }
    plots.push({ id: 'pamer-' + plots.length, use: 'khusus', p, y, door, road: 'jalan', what: 'landmark', name: q.name, wall: [0, 0, 0, 0] })
  }
  return { key: '0_0', district: 'Kenikir', alleys: [], plots, land: [], things: [], pinggir }
}
/** Eye and target in the square: x, z, metres above the ground. */
const EYES: Record<string, (w: number, d: number, at: string) => [number[], number[]]> = {
  'Dari jalan': (w, d, at) => at === 'atas' ? [[96, MID + 1.8, 1.7], [125, MID, 3.4]] : at === 'tengah' ? [[125 - w / 2 - 20, MID + d / 2 + 5, 1.7], [125, MID, 2.4]] : [[125 - Math.min(w / 2 + 10, 58), MID + 2, 1.7], [125 - Math.min(w * .1, 6), MID - 6 - d * .3, 3]],
  'Dari depan': (w, d, at) => at === 'atas' ? [[78, MID + 1.8, 1.7], [125, MID, 3]] : [[125, MID + Math.max(12, Math.min(w * .62, 74)), 2.2], [125, MID - 6 - d * .3, 3]],
  'Dari jauh': (w, _, at) => [[at === 'atas' ? 10 : 125 - w / 2 - 95, MID + 2.4, 1.7], [125, MID - 4, 5]],
  'Dari atas': (w, d) => [[125 - w * .55 - 14, MID + 24, 22 + Math.max(w, d) * .36], [125, MID - 6 - d * .45, 0]],
}
function go(name: string) { const p = now.parts[0], [e, a] = EYES[name](p.w, p.d, p.at ?? 'utara'); eye.set(e[0], h(e[0], e[1]) + e[2], e[1]); look.set(a[0], raw(125, MID) + a[2], a[1]).sub(eye).normalize(); press('#look', name) }
const press = (at: string, n: string) => { for (const c of $(at).querySelectorAll('button')) c.setAttribute('aria-pressed', String(c.dataset.n === n)) }
async function show(it: Item) {
  const me = ++turn; now = it; const s = square(it), old = sq; sq = s; const net = netOf(s.key, h); sq = old; const r = await maker.build(s, net); if (me !== turn) return; if (r.error) { $('#note span').textContent = 'Gagal dibangun: ' + r.error; return }
  back = it.back; sq = s; soil(); view?.dispose(); view = maker.show(r.data!, r.sheet ?? null); scene.add(view); const had = lamps.length; lamps.length = 0; const L = view.data.lamps; for (let i = 0; i < L.length; i += 3) lamps.push(v3(L[i], L[i + 1], L[i + 2])); if (lamps.length && lamps.length === had) lamps.push(lamps[0].clone()) // the light is worked out again when their number changes
  const q = hints[it.n]; $('#note b').textContent = it.n; $('#note span').textContent = q?.mirip ? `Terinspirasi dari: ${q.mirip}` : GROUPS[it.group]; press('#list', it.n); $('#list [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); go('Dari jalan'); history.replaceState(null, '', '?nama=' + encodeURIComponent(it.n))
}
const button = (at: HTMLElement, n: string, f: () => void, small = '') => { const b = document.createElement('button'); b.textContent = n; b.dataset.n = n; if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s) } b.onclick = () => { f(); b.blur() }; at.append(b); return b }
const rank = (i: Item) => -(hints[i.n]?.penting ?? 0); items.sort((a, b) => a.group - b.group || rank(a) - rank(b) || a.n.localeCompare(b.n))
GROUPS.forEach((g, k) => { const box = document.createElement('section'), h2 = document.createElement('h2'), all = items.filter(i => i.group === k); h2.textContent = `${g} (${all.length})`; box.append(h2); $('#list').append(box); for (const i of all) button(box, i.n, () => void show(i), hints[i.n]?.mirip) })
$<HTMLInputElement>('#find').oninput = e => { const q = (e.target as HTMLInputElement).value.toLowerCase(); for (const s of $('#list').querySelectorAll('section')) { let n = 0; for (const b of s.querySelectorAll('button')) { b.hidden = !b.textContent!.toLowerCase().includes(q); b.style.display = b.hidden ? 'none' : ''; n += +!b.hidden } s.style.display = n ? '' : 'none' } }
const step = (d: number) => void show(items[(items.indexOf(now) + d + items.length) % items.length]); button($('#step'), 'Sebelumnya', () => step(-1)); button($('#step'), 'Berikutnya', () => step(1))
for (const n of Object.keys(EYES)) button($('#look'), n, () => go(n)); for (const [n, T] of [['Pagi', 7.2], ['Siang', 11], ['Sore', 16.9], ['Malam', 19.6]] as const) button($('#light'), n, () => { sky.time = T; press('#light', n) })

const keys = new Set<string>(); addEventListener('keydown', e => { if (e.target === $('#find')) return; keys.add(e.code); if (e.code === 'ArrowRight') step(1); if (e.code === 'ArrowLeft') step(-1) }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
let drag = false; renderer.domElement.addEventListener('pointerdown', e => { drag = true; $('#find').blur(); renderer.domElement.setPointerCapture(e.pointerId) }); addEventListener('pointerup', () => (drag = false)); addEventListener('pointermove', e => { if (!drag) return; look.applyAxisAngle(UP, -e.movementX * .004); const r = v3().crossVectors(look, UP).normalize(), l = look.clone().applyAxisAngle(r, -e.movementY * .004); if (Math.abs(l.y) < .97) look.copy(l) })
function size() { renderer.setSize(innerWidth, innerHeight); pic.setPixelRatio(renderer.getPixelRatio()); pic.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.setViewOffset(innerWidth, innerHeight, -136, 0, innerWidth, innerHeight); cam.updateProjectionMatrix() } size(); addEventListener('resize', size)
function draw(dt = .016) { cam.position.copy(eye); cam.lookAt(look.clone().add(eye)); cam.updateMatrixWorld(); maker.hour = sky.time; const at = eye.clone().addScaledVector(look, 25); at.y = h(at.x, at.z); sky.update(dt, eye, at); renderer.info.reset(); pic.render() }
const want = new URLSearchParams(location.search).get('nama'); press('#light', 'Pagi'); await show(items.find(i => i.n === want) ?? items[0]); document.body.classList.add('ready'); let last = performance.now()
renderer.setAnimationLoop(n => {
  const dt = Math.min(.05, (n - last) / 1000), v = v3(), f = look.clone().setY(0).normalize(), r = v3().crossVectors(f, UP), s = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 22 : 6) * dt; last = n; const up = eye.y - h(eye.x, eye.z)
  if (keys.has('KeyW')) v.add(f); if (keys.has('KeyS')) v.sub(f); if (keys.has('KeyD')) v.add(r); if (keys.has('KeyA')) v.sub(r); const lift = +keys.has('KeyE') - +keys.has('KeyQ')
  if (v.lengthSq()) { eye.addScaledVector(v.normalize(), s); eye.x = Math.max(-60, Math.min(310, eye.x)); eye.z = Math.max(-60, Math.min(310, eye.z)) } if (v.lengthSq() || lift) eye.y = h(eye.x, eye.z) + Math.max(1.2, Math.min(120, up + lift * s)); draw(dt)
})
Object.assign(window, { pamer: { show, go, items, draw, sky, eye, look, renderer, get view() { return view } } })
