import * as THREE from 'three'
import { Car, type Model, sharedModel, vmat } from '../vehicles'
import { KUNCI_MOBIL, bentuk, kunci } from './daftar'
import { bentukMuatan, beratMuatan } from './muatan'
/* ------------------------------------------------------------------ *
 *  MAKING ONE: a car of any kind with paint and load, ready for       *
 *  rides.addCar or fleet.addCar.                                      *
 * ------------------------------------------------------------------ */
/** Puts something on the load floor, before the car is handed to the fleet. */
export function muati(c: Car, what: string) {
  c.muatan?.mesh.removeFromParent(); c.muatan = null; if (!what) return c; const s = c.m.spec, mesh = new THREE.Mesh(bentukMuatan(c.m.id, s, what), vmat.trim); mesh.name = 'muatan'; mesh.castShadow = mesh.receiveShadow = true; c.g.add(mesh); c.muatan = { jenis: what, kg: beratMuatan(s, what), mesh }; return c
}
/** The same body with another painting on it: no two lorries say the same. All of them are painted the first time somebody asks, while the town is still being built. */
const lain = new Map<string, Model[]>(), warna = (k: string) => [...new Set(bentuk(k).cat)]; let giliran = 0
function lukisan(k: string) { if (!lain.size) for (const q of KUNCI_MOBIL) { const D = bentuk(q), n = D.lukis ? warna(q).length : D.ragam ?? 1; if (n > 1) { const o = sharedModel(q); lain.set(q, Array.from({ length: n }, (_, i) => (i ? { ...o, skin: D.kulit!(o.spec, i) } : o))) } } return lain.get(kunci(k)) }
/** Another coat for a car whose colour is in its painting: it gets the painting that goes with that colour. Take it out of the fleet first. */
export function lukisUlang(c: Car, cat: string) { const L = lukisan(c.m.id); if (!L || !bentuk(c.m.id).lukis) return false; const W = warna(c.m.id), i = W.indexOf(cat) < 0 ? giliran++ % L.length : W.indexOf(cat); c.m = L[i]; c.cat = W[i]; ((c.g.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial).map = L[i].skin!; return true }
/** `q`: a throw of the dice, 0 to 1, decides what it carries; left out it is empty. */
export function buatMobil(id: string, cat: string, q?: number, /** a certain painting, see rupa() */ tentu?: Model, model = tentu ?? sharedModel(id)) {
  const D = bentuk(id), L = !tentu && model === sharedModel(id) ? lukisan(id) : undefined, c = new Car(L && !D.lukis ? L[giliran++ % L.length] : model, D.lukis ? '#ffffff' : cat); if (D.lukis) lukisUlang(c, cat); return D.muatan && q !== undefined ? muati(c, D.muatan[Math.floor(q * D.muatan.length)]) : c
}
/** The body with one certain painting, for a car that is drawn from afar first and becomes a real one when somebody comes near: both look the same. `u`: 0 to 1. */
export function rupa(k: string, cat: string, u: number): Model { const L = lukisan(k); if (!L) return sharedModel(k); return bentuk(k).lukis ? L[Math.max(0, warna(k).indexOf(cat))] : L[Math.floor(u * 97) % L.length] }
/** The paint that goes with it: white where the colour is in the painting. */
export const polos = (k: string, cat: string) => (bentuk(k).lukis ? '#ffffff' : cat)
