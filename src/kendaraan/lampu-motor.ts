import * as THREE from 'three'
import { LAMPU, MERAH } from './badan-alat'
import { motor } from './daftar'
/* ------------------------------------------------------------------ *
 *  LAMPS OF THE MOTORBIKES: whatever is painted in the two lamp       *
 *  colours of badan-alat.ts glows after dark. The ones in the traffic *
 *  are marked corner by corner for fleet.ts, the one somebody rides   *
 *  finds its lamps in the shader. Capung and Belalang use other       *
 *  colours, so nothing changes for them, and parked ones are dark.    *
 * ------------------------------------------------------------------ */
/** How bright, set by fleet.ts for every picture: front and back. */
export const TERANG = { depan: { value: 0 }, belakang: { value: 0 } }
const sama = (c: readonly number[], k: THREE.Color) => Math.abs(c[0] - k.r) + Math.abs(c[1] - k.g) + Math.abs(c[2] - k.b) < .004
/** The number fleet.ts writes on a corner: 2 a headlight, 3 a tail light. */
export const jenisLampu = (c: readonly number[]) => (sama(c, LAMPU) ? 2 : sama(c, MERAH) ? 3 : 0)
/** For nightlight.ts: where the beam and the red point behind start on this body, and whether the headlamp is broken. Null: today's scooter, or no motorbike at all. */
export function letakLampu(g: THREE.BufferGeometry) { const k = (g.userData.lampuDari ?? g.userData.jenis) as string | undefined, D = k ? motor(k) : null; if (!D?.badan) return null; const { depan, belakang } = D.lampu; return { y: depan[1], z: depan[2], ty: belakang[1], tz: belakang[2], mati: !!g.userData.mati } }
/** The same for bodies that are drawn by themselves. */
export function lampuMenyala(m: THREE.MeshStandardMaterial) {
  if (m.userData.lampu) return; m.userData.lampu = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey(), v = (c: THREE.Color) => `vec3(${c.toArray().map(x => x.toFixed(4)).join()})`
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uDepan = TERANG.depan; s.uniforms.uBelakang = TERANG.belakang; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDepan; uniform float uBelakang;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif (distance(vColor.rgb, ${v(LAMPU)}) < .004) totalEmissiveRadiance += vec3(1., .8879, .6584) * uDepan; else if (distance(vColor.rgb, ${v(MERAH)}) < .004) totalEmissiveRadiance += vec3(1., .0116, .0052) * uBelakang;`) }
  m.customProgramCacheKey = () => key + 'lampu'; m.needsUpdate = true
}
