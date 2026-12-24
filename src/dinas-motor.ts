import * as THREE from 'three'
import { Shell, vmat } from './vehicles'
import { Tukang } from './dinas-bodi'
import type { Suara } from './dinas-data'
import { perlengkapan } from './game/police'
import { Rng, v3 } from './util'
/* ------------------------------------------------------------------ *
 *  SCOOTERS WITH A JOB: the ordinary scooter, with what is strapped   *
 *  to it. rides.addScooter keeps the two together.                    *
 * ------------------------------------------------------------------ */
export type Motor = { name: string; paint: string; sport: boolean; hard: number; sirene?: Suara; /** what is strapped to it, in the space of the scooter */ kit(): THREE.Object3D }
const RED = '#b3201c', cache = new Map<string, THREE.BufferGeometry>()
const solid = (k: string, f: (t: Tukang) => void) => { let g = cache.get(k); if (!g) { const b = new Shell(); f(new Tukang(b)); cache.set(k, (g = b.build(1, 1, 1).trim!.geo())) } const o = new THREE.Mesh(g, vmat.trim); o.castShadow = true; return o }
/** A board with our own words on it, one texture for all of them. */
let papan: THREE.MeshStandardMaterial | null = null
const board = () => { if (papan) return papan; const e = document.createElement('canvas'); e.width = 256; e.height = 160; const c = e.getContext('2d')!; c.fillStyle = '#f3e6bd'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#5a3a78'; c.fillRect(8, 8, 240, 144); c.fillStyle = '#f3e6bd'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 78px "Trebuchet MS",Verdana,sans-serif'; c.fillText('OJEK', 128, 62); c.font = '700 27px "Trebuchet MS",Verdana,sans-serif'; c.fillText('jauh dekat, nego', 128, 122); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (papan = new THREE.MeshStandardMaterial({ map: t, roughness: .6 })) }
/** Red plate with white marks, as on everything that is paid for by everybody. */
const plate = (t: Tukang) => { t.box(-.105, .105, .44, .56, -.944, -.932, RED); for (const x of [-.06, -.02, .02, .06]) t.box(x - .012, x + .012, .483, .533, -.95, -.943, '#f6f5ee') }
export const MOTOR: Record<string, Motor> = {
  'reksa-motor': { name: 'Motor Reksa', paint: '#dcdbd1', sport: false, hard: .85, sirene: 'reksa', kit: () => { const k = perlengkapan(), g = new THREE.Group(), add = (q: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(q, m); o.castShadow = true; g.add(o); return o }; add(k.pole.foot, k.plain); add(k.box, k.sign).position.set(0, .99, -.8); add(k.pole.left, k.amber[0]); add(k.pole.right, k.white[0]); return g } },
  'dinas-motor': { name: 'Motor Dinas', paint: '#7d1f1c', sport: false, hard: .35, kit: () => solid('dinas', t => { plate(t); t.box(-.16, .16, .81, .84, -.93, -.6, '#26282a'); t.box(-.15, .15, .84, .9, -.9, -.62, '#c9a878'); t.box(-.145, .145, .9, .925, -.89, -.63, '#f1efe6'); t.box(-.02, .02, .835, .932, -.905, -.615, '#b3201c') }) }, // a file that has to be on somebody's desk
  ojek: { name: 'Motor Ojek', paint: '#5a3a78', sport: false, hard: .2, kit: () => { const g = new THREE.Group(); g.add(solid('ojek', t => { t.box(-.14, .14, .8, .83, -.95, -.72, '#26282a'); for (const x of [-.12, .12]) t.box(x - .012, x + .012, .82, 1.2, -.935, -.915, '#26282a'); t.box(-.2, .2, 1.13, 1.39, -.93, -.915, '#f3e6bd'); t.ball(0, .93, -.82, .125, .115, '#f2c33c', 9); t.box(-.09, .09, .9, .95, -.71, -.695, '#1a1c1e') })); const s = new THREE.Mesh(new THREE.PlaneGeometry(.4, .25), board()); s.position.set(0, 1.26, -.936); s.rotation.y = Math.PI; g.add(s); return g } },
  'motor-bakul': { name: 'Motor Bakul', paint: '#8f2620', sport: false, hard: .15, kit: () => solid('bakul', t => {
    const r = new Rng(23), kol = ['#7fae57', '#94c069', '#6c9c4c']; t.box(-.3, .3, .79, .82, -.86, -.5, '#8a6a42')
    for (const e of [-1, 1]) { // a basket on both sides, woven in rings
      const x = e * .37, z = -.66; for (let i = 0; i < 6; i++) { const w = .135 + i * .008; t.box(x - w, x + w, .34 + i * .085, .42 + i * .085, z - .25 - i * .012, z + .25 + i * .012, i % 2 ? '#b98f55' : '#a27c4c') } t.box(x - .16, x + .16, .85, .87, z - .3, z + .3, '#5c6a38')
      for (let i = 0; i < 8; i++) t.ball(x + r.range(-.07, .07), .89 + r.range(0, .05), z - .22 + (i % 4) * .145, r.range(.075, .1), .07, i > 5 ? '#d9632b' : r.pick(kol), 7, r.range(0, 1))
    }
    for (let i = 0; i < 6; i++) { const a = v3(-.3 + r.range(0, .1), .86 + i * .012, -.78 + i * .035); t.bar(a, v3(.32, .9 + r.range(0, .05), a.z + r.range(-.04, .04)), .014, i % 2 ? '#5e9a46' : '#4f8a3c', 5, .024) }
  }) },
}
