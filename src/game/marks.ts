import * as THREE from 'three'

/* ------------------------------------------------------------------ *
 *  MARKS: black stripes that a sliding tyre leaves on the road.       *
 *  One mesh and one draw call, always the same memory: the oldest     *
 *  stripe makes room for the newest.                                  *
 * ------------------------------------------------------------------ */
const MOST = 360, STEP = .22
type Track = { on: boolean; x: number; z: number; /** the two corners at the end of the last piece */ lx: number; ly: number; lz: number; rx: number; ry: number; rz: number; k: number }
export class Marks {
  private p = new Float32Array(MOST * 12); private c = new Float32Array(MOST * 16); private at = 0; private mesh: THREE.Mesh; /** the newest stripe; far from it nothing is drawn */ private last = { x: 1e9, z: 0 }; private tracks: Track[] = [0, 1].map(() => ({ on: false, x: 0, z: 0, lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, k: 0 }))
  constructor(scene: THREE.Object3D) {
    const g = new THREE.BufferGeometry(), ix = new Uint16Array(MOST * 6); for (let i = 0; i < MOST; i++) ix.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6)
    for (const [n, a, s] of [['position', this.p, 3], ['color', this.c, 4]] as const) { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b) } g.setIndex(new THREE.BufferAttribute(ix, 1))
    const m = (this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0c0b0d', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))); m.frustumCulled = false; m.renderOrder = 1; g.setDrawRange(0, 0) /* drawn from the start, so its shader is ready before the first slide */; m.userData.ghost = m.userData.dynamic = true; scene.add(m)
  }
  /** Wheel `n` touches the road at (x, y, z). `k`: how hard it slides, 0 to 1; 0 ends the stripe. `h`: height of the road there. */
  slide(n: number, x: number, z: number, k: number, half: number, h: (x: number, z: number) => number) {
    const t = this.tracks[n]; if (k < .12) { t.on = false; if (this.mesh.visible && Math.hypot(x - this.last.x, z - this.last.z) > 120) this.mesh.visible = false; return } this.mesh.visible = true; if (!t.on) { t.on = true; t.x = x; t.z = z; t.k = -1; return }
    const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz); if (d < STEP) return; if (d > 2) { t.on = false; return }
    const ax = (dz / d) * half, az = (-dx / d) * half, y = .018; if (t.k < 0) { t.lx = t.x + ax; t.lz = t.z + az; t.rx = t.x - ax; t.rz = t.z - az; t.ly = h(t.lx, t.lz) + y; t.ry = h(t.rx, t.rz) + y; t.k = 0 }
    const lx = x + ax, lz = z + az, rx = x - ax, rz = z - az, ly = h(lx, lz) + y, ry = h(rx, rz) + y, i = this.at, a = Math.min(.62, k * .7); this.at = (i + 1) % MOST
    this.p.set([t.lx, t.ly, t.lz, t.rx, t.ry, t.rz, lx, ly, lz, rx, ry, rz], i * 12); this.c.set([1, 1, 1, t.k, 1, 1, 1, t.k, 1, 1, 1, a, 1, 1, 1, a], i * 16); t.x = x; t.z = z; t.lx = lx; t.ly = ly; t.lz = lz; t.rx = rx; t.ry = ry; t.rz = rz; t.k = a; this.last.x = x; this.last.z = z
    const g = this.mesh.geometry; for (const [b, s] of [[g.attributes.position, 12], [g.attributes.color, 16]] as const) { const e = b as THREE.BufferAttribute; e.addUpdateRange(i * s, s); e.needsUpdate = true } if (g.drawRange.count < MOST * 6) g.setDrawRange(0, Math.max(g.drawRange.count, (i + 1) * 6))
  }
}
