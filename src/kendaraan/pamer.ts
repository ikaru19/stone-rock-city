import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { materials } from '../buildings'
import { Actor as Cast, castLook } from '../cast'
import { DINAS } from '../dinas-data'
import { MOTOR } from '../dinas-motor'
import { Picture } from '../engine/picture'
import { casting } from '../game/casting'
import { Cabin, openCabin } from '../game/cabin'
import { Poser } from '../game/poses'
import { Atmosphere } from '../sky'
import { makeTextures } from '../textures'
import { v3 } from '../util'
import { Car, helmetGeo, motorGeo, vmat } from '../vehicles'
import type { World } from '../world'
import { bodyOf, poros } from './badan-motor'
import { buatMobil, muati } from './buat'
import { ANGKA, KUNCI_MOBIL, KUNCI_MOTOR, angka, bentuk, motor, nama } from './daftar'
import { SUARA } from './suara'
/* ------------------------------------------------------------------ *
 *  Show room for the vehicles: kendaraan.html. One at a time to turn  *
 *  and look at, or all of them side by side. Not part of the game.    *
 *  ?kunci=mia opens one, ?banding=mobil|motor|dinas a row.            *
 * ------------------------------------------------------------------ */
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!, Q = new URLSearchParams(location.search), renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false; $('#app').append(renderer.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .05, 3000), t = makeTextures(), mats = materials(t), lamps: THREE.Vector3[] = [], ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8c8a83', roughness: .95 })); ground.receiveShadow = true; scene.add(ground); ground.add(new THREE.GridHelper(40, 40, '#6f6d66', '#7d7b74')); ground.children[0].position.y = .004
const mock = { map: { far: { an: 1, radii: [], h: [] } }, mats, lamps, h: () => 0, inside: () => false, wheel: new THREE.Object3D(), bulbs: new THREE.MeshStandardMaterial({ emissive: '#ffd27a' }), farU: { uSun: { value: v3() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uK: { value: 1 }, uMist: { value: 0 } } } as unknown as World
const sky = new Atmosphere(renderer, scene, mock), pic = new Picture(renderer, scene, cam), ctl = new OrbitControls(cam, renderer.domElement); sky.time = 9.5; ctl.enableDamping = true; ctl.maxPolarAngle = 1.56; ctl.minDistance = 1; ctl.maxDistance = 70; Cast.ground = () => 0
type Jenis = 'mobil' | 'motor' | 'dinas'; const JUDUL: Record<Jenis, string> = { mobil: 'Mobil', motor: 'Motor', dinas: 'Dinas dan kerja' }
const DAFTAR: Record<Jenis, string[]> = { mobil: KUNCI_MOBIL, motor: KUNCI_MOTOR, dinas: [...Object.keys(DINAS), ...Object.keys(MOTOR)] }, SEMUA = [...DAFTAR.mobil, ...DAFTAR.motor, ...DAFTAR.dinas], dua = (k: string) => k in MOTOR || KUNCI_MOTOR.includes(k), cats = (k: string) => k in MOTOR ? [MOTOR[k].paint] : dua(k) ? motor(k).cat : bentuk(k).cat
const orang = castLook('bapak', 4), ada: { g: THREE.Object3D; tutup?: () => void }[] = []; let now = SEMUA[0], cat = '', putar = false, buka = false, isi = 0, naik = true, cab: Cabin | null = null, poser: Poser | null = null, car: Car | null = null, badan: THREE.Object3D | null = null, banding: Jenis | null = null
const pasang = (g: THREE.Object3D, tutup?: () => void) => { scene.add(g); ada.push({ g, tutup }) }, kosong = () => { for (const o of ada.splice(0)) { o.tutup?.(); o.g.removeFromParent() } cab = null; poser = null; car = badan = null }
/** Somebody to measure it by, 1.7 m or so. */
const berdiri = (x: number, z: number, a = 0) => { const p = new Cast(orang); p.g.position.set(x, 0, z); p.g.rotation.y = a; p.update(0); pasang(p.g, () => p.dispose?.()); return p }
/** A motorbike with somebody on it, or on its stand. */
function motorDi(k: string, c: string, x: number, orangnya: boolean) {
  const g = new THREE.Group(), D = motor(k), P = poros(k), job = MOTOR[k]; g.position.x = x; if (job) g.add(job.kit()); const mesh = (o: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(o, m); q.castShadow = q.receiveShadow = true; return q }
  if (!orangnya) { g.add(mesh(motorGeo(k, c, true), vmat.bike)); g.rotation.z = -.17; pasang(g); return { g, pose: null } }
  g.add(mesh(bodyOf(k, c), vmat.bike)); for (const b of [0, 1]) { const w = mesh(P.wheel, vmat.trim), e = b ? P.belakang : 1; w.position.set(0, b ? D.roda.Rb ?? D.roda.R : D.roda.R, b ? D.roda.zr : D.roda.zf); w.scale.set(1, e, e); g.add(w) }
  const p = new Cast(casting.rider(true, k)), H = p.look.height; p.sit = 1; p.g.position.set(0, D.duduk.y - .93 * H, D.duduk.z); g.add(p.g); const lid = mesh(helmetGeo('#e8e6df'), vmat.trim); lid.position.set(0, .088, .006); lid.scale.setScalar(1.1); p.bones[4].add(lid); const o = new Poser(p); o.jenis = k; o.set('ride'); o.move = 5; for (let i = 0; i < 90; i++) { p.update(1 / 60); o.update(1 / 60) } pasang(g); return { g, pose: o }
}
function data(k: string) {
  const A = angka(k), top = (f: keyof typeof A) => Math.max(...Object.keys(ANGKA).filter(q => dua(q) === dua(k)).map(q => +(ANGKA[q][f] as number))), n = (v: number, d = 1) => v.toLocaleString('id', { maximumFractionDigits: d }), row = (s: string, f: keyof typeof A, v: string) => `<p><span>${s}</span><i style="width:${Math.max(3, (100 * +(A[f] as number)) / top(f)).toFixed(0)}%"></i><b>${v}</b></p>`
  $('#data').innerHTML = row('Kencang', 'puncak', n(A.puncak * 3.6, 0) + ' km/jam') + row('Tarikan', 'tarik', n(A.tarik)) + row('Berat', 'berat', n(A.berat, 0) + ' kg') + row('Kuat', 'kuat', n(A.kuat, 2)) + row('Rem', 'rem', n(A.rem)) + row('Genggam', 'genggam', n(A.genggam, 2)) + row('Tanah', 'tanah', n(A.tanah, 2)) + row('Boros tanjakan', 'tanjak', n(A.tanjak, 2)) + row('Susah dicuri', 'maling', n(A.maling, 2)) + (A.muat ? row('Muatan', 'muat', n(A.muat, 0) + ' kg') : '')
}
function show(k: string, c = cats(k)[0]) {
  kosong(); now = k; cat = c; banding = null; document.body.classList.remove('banding'); let L = 2, W = .8, H = 1.2, tris = 0
  if (dua(k)) { const m = motorDi(k, c, 0, naik); poser = m.pose; badan = m.g; berdiri(1.35, .1, -.4) }
  else { car = buatMobil(k, c); const D = bentuk(k), s = car.m.spec; if (D.muatan?.length) muati(car, D.muatan[isi % D.muatan.length]); car.pose(0, 0, () => 0, 0); pasang(car.g, () => cab?.close()); if (s) { L = s.L; W = s.W; H = s.H } cab = openCabin(car, { seed: 3, passengers: 2 }); cab.door(buka ? 1 : 0); berdiri(W / 2 + .7, -L * .2, .4); badan = car.g }
  badan.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) { let q: THREE.Object3D | null = m; while (q) { if (q.name === 'cabin') return; q = q.parent } const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 } })
  const own = dua(k) ? motor(k).badanDari : bentuk(k).badanDari; $('#note b').textContent = nama(k); $('#note span').textContent = `${k}${own !== k && !(k in MOTOR) ? `, masih pinjam bentuk ${own}` : ''}. ${dua(k) ? '' : `Panjang ${L.toFixed(2)} m, lebar ${W.toFixed(2)} m, tinggi ${H.toFixed(2)} m. `}${Math.round(tris).toLocaleString('id')} segitiga. Suara ${dua(k) ? motor(k).suara : bentuk(k).suara}.`
  data(k); $('#cat').replaceChildren(); [...new Set(cats(k))].forEach((q, i) => { const b = button($('#cat'), '', () => show(k, q)); b.style.setProperty('background', q, 'important'); b.dataset.n = q + i; b.title = b.ariaLabel = `Warna ${i + 1}`; b.setAttribute('aria-pressed', String(q === c)) }); press('#list', k); $('#list [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); history.replaceState(null, '', '?kunci=' + k)
}
/** All of one sort next to each other, noses to the front, the person at the end. */
function sanding(j: Jenis) {
  kosong(); banding = j; document.body.classList.add('banding'); let x = 0; for (const k of DAFTAR[j]) { const w = dua(k) ? .8 : bentuk(k).spec.W + .15; x += w / 2; if (dua(k)) motorDi(k, cats(k)[0], x, false).g.rotation.y = 0; else { const c = buatMobil(k, cats(k)[0]); c.pose(x, -bentuk(k).spec.L / 2, () => 0, 0); pasang(c.g) } x += w / 2 + (dua(k) ? .35 : .55) }
  for (const o of ada) o.g.position.x -= x / 2; berdiri(x / 2 + .6, .2, -.2); $('#note b').textContent = JUDUL[j]; $('#note span').textContent = DAFTAR[j].map(nama).join(', '); press('#list', ''); $('#cat').replaceChildren(); history.replaceState(null, '', '?banding=' + j); ctl.target.set(0, .7, j === 'motor' ? 0 : -1.5); const d = (x / 2 / Math.tan((cam.fov * Math.PI) / 360) / cam.aspect) * (j === 'motor' ? 1.6 : 1.36) * (innerWidth / (innerWidth - 272)) * .84; cam.position.set(0, j === 'motor' ? 2.4 : 7, d); ctl.target.y = j === 'motor' ? .2 : -.6
}
const LIHAT: Record<string, [number, number]> = { Serong: [.62, .2], Depan: [0, .06], Samping: [Math.PI / 2, .06], Belakang: [Math.PI, .08], 'Serong belakang': [Math.PI - .62, .2], Atas: [.5, 1.1] }
function dari(n: string) { const [a, e] = LIHAT[n], s = dua(now) ? null : bentuk(now).spec, L = s ? Math.max(s.L, s.H * 2) : 2.1, d = L * 2.35 + 1; ctl.target.set(0, s ? s.H * .47 : .75, 0); cam.position.set(Math.sin(a) * Math.cos(e) * d, ctl.target.y + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d); press('#look', n) }
const press = (at: string, n: string) => { for (const c of $(at).querySelectorAll('button')) c.setAttribute('aria-pressed', String(c.dataset.n === n)) }
const button = (at: HTMLElement, n: string, f: (b: HTMLButtonElement) => void, small = '', key = n) => { const b = document.createElement('button'); b.textContent = n; b.dataset.n = key; if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s) } b.onclick = () => { f(b); b.blur() }; at.append(b); return b }, tekan = (b: HTMLButtonElement, on: boolean) => b.setAttribute('aria-pressed', String(on))
for (const j of Object.keys(JUDUL) as Jenis[]) { const box = document.createElement('section'), h = document.createElement('h2'); h.textContent = `${JUDUL[j]} (${DAFTAR[j].length})`; box.append(h); $('#list').append(box); for (const k of DAFTAR[j]) button(box, nama(k), () => { show(k); dari('Serong') }, k, k) }
$<HTMLInputElement>('#find').oninput = e => { const q = (e.target as HTMLInputElement).value.toLowerCase(); for (const s of $('#list').querySelectorAll('section')) { let n = 0; for (const b of s.querySelectorAll('button')) { b.hidden = !b.textContent!.toLowerCase().includes(q); b.style.display = b.hidden ? 'none' : ''; n += +!b.hidden } s.style.display = n ? '' : 'none' } }
const step = (d: number) => { show(SEMUA[(SEMUA.indexOf(now) + d + SEMUA.length) % SEMUA.length]); dari('Serong') }; button($('#step'), 'Sebelumnya', () => step(-1)); button($('#step'), 'Berikutnya', () => step(1)); for (const j of Object.keys(JUDUL) as Jenis[]) button($('#step'), `Jejer ${j}`, () => sanding(j))
for (const n of Object.keys(LIHAT)) button($('#look'), n, () => dari(n)); button($('#opsi'), 'Berputar', b => tekan(b, (putar = !putar))); button($('#opsi'), 'Buka pintu', b => { tekan(b, (buka = !buka)); cab?.door(buka ? 1 : 0) }); button($('#opsi'), 'Ganti muatan', () => { isi++; if (!banding) show(now, cat) }); tekan(button($('#opsi'), 'Pengendara', b => { tekan(b, (naik = !naik)); if (!banding) show(now, cat) }), naik)
let ac: AudioContext | null = null; button($('#opsi'), 'Dengar mesin', () => { const M = SUARA[dua(now) ? motor(now).suara : bentuk(now).suara], c = (ac ??= new AudioContext()), o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), T = c.currentTime; o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = M.terang[0] + M.terang[2] + 60 * M.terang[1]; o.frequency.setValueAtTime(M.f(0, 0), T); o.frequency.linearRampToValueAtTime(M.f(1, 18), T + 2.4); o.frequency.linearRampToValueAtTime(M.f(0, 0), T + 3.4); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(.12, T + .1); g.gain.linearRampToValueAtTime(0, T + 3.6); o.connect(f).connect(g).connect(c.destination); o.start(); o.stop(T + 3.7) })
for (const [n, T] of [['Pagi', 7.2], ['Siang', 11], ['Sore', 16.9], ['Malam', 19.6]] as const) button($('#light'), n, () => { sky.time = T; press('#light', n) }); addEventListener('keydown', e => { if (e.target === $('#find')) return; if (e.code === 'ArrowRight') step(1); if (e.code === 'ArrowLeft') step(-1) })
function size() { renderer.setSize(innerWidth, innerHeight); pic.setPixelRatio(renderer.getPixelRatio()); pic.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.setViewOffset(innerWidth, innerHeight, -136, 0, innerWidth, innerHeight); cam.updateProjectionMatrix() } size(); addEventListener('resize', size)
function draw(dt = .016) {
  if (putar && badan) badan.rotation.y += dt * .5; if (car) cab?.update(dt, { steer: 0, speed: 0, night: sky.night }); if (poser) { poser.p.update(dt); poser.update(dt) }
  ctl.update(); cam.updateMatrixWorld(); sky.update(dt, cam.position, ctl.target); if (car) (car.g.children[3] as THREE.Mesh).material = vmat.head /* the night light puts out the lamps of whatever stands still */; renderer.info.reset(); pic.render()
}
press('#light', 'Pagi'); sky.time = 7.2; const k0 = Q.get('kunci'), b0 = Q.get('banding') as Jenis | null; if (b0 && DAFTAR[b0]) sanding(b0); else { show(k0 && SEMUA.includes(k0) ? k0 : SEMUA[0]); dari('Serong') } document.body.classList.add('ready'); let last = performance.now()
renderer.setAnimationLoop(n => { const dt = Math.min(.05, (n - last) / 1000); last = n; draw(dt) })
Object.assign(window, { pamer: { show, sanding, dari, draw, sky, cam, ctl, renderer, scene, SEMUA, DAFTAR, pintu: (q: number) => cab?.door(q), set naik(v: boolean) { naik = v }, get car() { return car } } })
