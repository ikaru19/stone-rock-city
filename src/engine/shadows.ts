import * as THREE from 'three'
import { Sight } from './sight'

/** What the sun sees, plus the middle of the area with shadows. */
export class SunSight extends Sight { cx = 0; cz = 0 }
/**
 * Somebody who throws shadows without being drawn by the normal shadow pass. `still` lists what stands still: it is asked only when the kept
 * shadows are made again, so raise `version` when something was moved, added or taken away. `moving` is asked every time. Both return meshes that need not be in the scene.
 * `userData.cost` on such a mesh is its number of triangles. `kept` is called when the last list of `still` has become part of the picture.
 */
export type Caster = { owner: THREE.Object3D; version: number; still?(s: SunSight): THREE.Object3D[]; kept?(): void; moving?(s: SunSight, seen: (x: number, y: number, z: number, r: number) => boolean): THREE.Object3D[] }
export const casters = new Set<Caster>()

type Pass = (lights: THREE.Light[], scene: THREE.Object3D, cam: THREE.Camera) => void
const NONE = new THREE.Group(), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3()
/** Skips moving things whose shadow cannot fall into the picture. */
class Seen extends THREE.Frustum {
  eye = new Sight(); sun = new SunSight(); /** only what the sun sees counts, not the picture */ half = false; dx = 0; dy = -1; dz = 0; floor = 0
  see = (x: number, y: number, z: number, r: number) => {
    if (!this.sun.ball(x, y, z, r)) return false; const p = this.eye.p, m = r + 3, L = Math.min(90, Math.max(0, (y + r - this.floor) / Math.max(-this.dy, .05))), X = x + this.dx * L, Y = y + this.dy * L, Z = z + this.dz * L
    for (let k = 0; k < 24; k += 4) if (p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3] < -m && p[k] * X + p[k + 1] * Y + p[k + 2] * Z + p[k + 3] < -m) return false; return true
  }
  override intersectsSphere(s: THREE.Sphere) { return this.half || this.see(s.center.x, s.center.y, s.center.z, s.radius) }
}

/**
 * Shadows end about 60 metres from the player. With a hard end, a tree or wall gets its whole shadow in one single frame when you walk towards it.
 * After this call they come in over the last five metres instead. Call it once, before the first material is used; it holds for the whole page.
 */
export const softEnd = () => { const C = THREE.ShaderChunk as Record<string, string>, k = 'shadowmap_pars_fragment', was = 'return mix( 1.0, shadow, shadowIntensity );'; C[k] = C[k].replace(was, 'vec2 toEdge = min( shadowCoord.xy, 1.0 - shadowCoord.xy ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0.0, 0.045, min( toEdge.x, toEdge.y ) ) );') }

type Pose = { from: THREE.Vector3; at: THREE.Vector3; dir: THREE.Vector3 }
type Map2 = THREE.WebGLRenderTarget | null
/** Work for one frame while the kept shadows are made again: about this many triangles, where one more draw call counts like EACH triangles. */
const SLICE = 90000, EACH = 3000

/**
 * Sun shadows in two parts. Houses, trees and parked vehicles go into a picture of their own that is kept until the sun has moved a little,
 * the player has walked a few metres or something was changed. A new one is made in small portions over a few frames, next to the old one, and then takes its place.
 * Every new shadow picture starts as a copy of the kept one, and only what moves is drawn on top.
 * Works behind the normal shadow switches of three.js: size, reach and `needsUpdate` mean the same as always.
 */
export class Shadows {
  /** For tests: how often the kept part was made, and in how many portions the last time. */ made = 0; portions = 0; /** how often everything had to be drawn in one single frame */ whole = 0
  private kept: Map2 = null; private next: Map2 = null; private pose: Pose = { from: new THREE.Vector3(), at: new THREE.Vector3(), dir: new THREE.Vector3() }; private job: { pose: Pose; todo: THREE.Object3D[][]; mine: Caster[] } | null = null; private stamp = -1; private reach = 0; private near = new Seen(); private list = new THREE.Group(); private all = new THREE.Group()
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private sun: THREE.DirectionalLight) {
    const M = r.shadowMap as THREE.WebGLRenderer['shadowMap'] & { render: Pass }, was = M.render; for (const g of [this.list, this.all]) g.matrixAutoUpdate = false
    M.render = (lights, scene, cam) => { if (!M.enabled || (!M.autoUpdate && !M.needsUpdate)) return; if (scene === this.scene && lights.length === 1 && lights[0] === sun) this.draw(was.bind(M), lights, cam); else { this.stamp = -1; was.call(M, lights, scene, cam) } }
  }
  private inside(o: THREE.Object3D) { let p: THREE.Object3D | null = o; while (p) { if (p === this.scene) return true; if (!p.visible) return false; p = p.parent } return false }
  /** Looks with the sun from a fixed place, without moving the light itself. */
  private aim(p: Pose) { const { sun } = this, a = sun.matrixWorld.elements, b = sun.target.matrixWorld.elements, A = [a[12], a[13], a[14]], B = [b[12], b[13], b[14]]; p.from.toArray(a, 12); p.at.toArray(b, 12); (Object.getPrototypeOf(sun.shadow) as THREE.DirectionalLightShadow).updateMatrices.call(sun.shadow, sun); for (let i = 0; i < 3; i++) { a[12 + i] = A[i]; b[12 + i] = B[i] } }
  private draw(pass: Pass, lights: THREE.Light[], cam: THREE.Camera) {
    const { r, sun, near: K } = this, M = r.shadowMap, h = sun.shadow as THREE.DirectionalLightShadow & { getFrustum(): THREE.Frustum; map: Map2 }, mine = [...casters].filter(c => this.inside(c.owner)), clear = r.clear
    const go = (what: THREE.Object3D, wipe: boolean) => { M.needsUpdate = true; if (!wipe) r.clear = () => {}; try { pass(lights, what, cam) } finally { r.clear = clear } }, into = (t: Map2, what: THREE.Object3D, wipe: boolean) => { const m = h.map; h.map = t; go(what, wipe); if (t) h.map = m }
    if (!Object.hasOwn(h, 'getFrustum')) { h.updateMatrices = () => {}; h.getFrustum = () => K }
    const from = A.setFromMatrixPosition(sun.matrixWorld), at = B.setFromMatrixPosition(sun.target.matrixWorld), dir = D.subVectors(from, at).normalize(), now = this.pose, stamp = mine.reduce((s, c) => s + c.version, mine.length * 1e6)
    // the first time, or when the settings changed the size: new pictures
    let all = !this.kept || !this.next || !h.map || h.map.width !== h.mapSize.x || this.kept.width !== h.map.width; if (all) { this.job = null; for (const t of [this.kept, this.next, h.map]) { t?.depthTexture?.dispose(); t?.dispose() } /* only the depth is ever read: the colours next to it get one byte for a dot instead of four */ const baru = () => { h.map = null; go(NONE, true); const t = h.map as unknown as THREE.WebGLRenderTarget; t.texture.format = THREE.RedFormat; t.dispose(); go(NONE, true); return t }; this.kept = baru(); this.next = baru(); h.map = baru() }
    all ||= h.camera.right !== this.reach || this.stamp < 0 || now.at.distanceTo(at) > 14 || now.dir.distanceTo(dir) > .06; if (all) { this.job = null; this.whole++ }
    // how far may the sun turn before the shadow of an eight metre house has moved by a fifth of a dot of the picture? More than that is seen as a small jerk by somebody who stands still
    if (all || (!this.job && (stamp !== this.stamp || !now.at.equals(at) || now.dir.distanceTo(dir) > Math.max(.0002, .04 * (h.camera.right / h.mapSize.x) * dir.y * dir.y)))) {
      const pose = { from: from.clone(), at: at.clone(), dir: dir.clone() }, s = K.sun, todo: THREE.Object3D[][] = []; let sum = 1e9; this.stamp = stamp; this.reach = h.camera.right; this.aim(pose); s.from(h.camera); s.cx = at.x; s.cz = at.z
      for (const o of mine.flatMap(c => c.still?.(s) ?? [])) { const c = EACH + ((o.userData.cost as number) ?? 0); if (!all && sum + c > SLICE) { todo.push([]); sum = 0 } else if (!todo.length) todo.push([]); todo[todo.length - 1].push(o); sum += c } if (!todo.length) todo.push([]); this.job = { pose, todo, mine }; this.portions = 0
    }
    if (this.job) {
      // somebody who drives fast leaves the kept shadows behind: then two or three portions in one frame, so that it never comes to drawing everything at once
      const j = this.job, far = now.at.distanceTo(at); this.aim(j.pose); K.half = true; for (let n = far > 10.5 ? 3 : far > 7 ? 2 : 1; n && j.todo.length; n--) { this.list.children = j.todo.shift()!; into(this.next, this.list, !this.portions++) } K.half = false
      if (!j.todo.length) { [this.kept, this.next] = [this.next, this.kept]; this.pose = j.pose; this.job = null; this.made++; for (const c of j.mine) c.kept?.() } this.aim(this.pose)
    }
    // what moves, on top of a copy
    const p = this.pose; K.sun.from(h.camera); K.eye.from(cam); K.dx = -p.dir.x; K.dy = -p.dir.y; K.dz = -p.dir.z; K.floor = p.at.y - 6
    this.all.children = [this.scene, ...mine.flatMap(c => c.moving?.(K.sun, K.see) ?? [])]; const before = r.getRenderTarget(); this.copy(this.kept!, h.map!); r.setRenderTarget(before); go(this.all, false)
  }
  private copy(from: { width: number }, to: { width: number }) {
    const gl = r2(this.r), P = this.r.properties as { get(o: object): { __webglFramebuffer: WebGLFramebuffer } }, S = this.r.state as unknown as { bindFramebuffer(t: number, f: WebGLFramebuffer | null): void }, n = from.width
    S.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(from).__webglFramebuffer); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.get(to).__webglFramebuffer); gl.disable(gl.SCISSOR_TEST); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); S.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
  }
}
const r2 = (r: THREE.WebGLRenderer) => r.getContext() as WebGL2RenderingContext
