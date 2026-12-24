import * as THREE from 'three'

const M = new THREE.Matrix4()
/** Six planes and the point they are looked at from: tells quickly whether a box or a ball can be in the picture. */
export class Sight {
  p = new Float64Array(24); x = 0; y = 0; z = 0
  from(cam: THREE.Camera) { const e = cam.matrixWorld.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; return this.planes(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)) }
  private planes(m: THREE.Matrix4) {
    const e = m.elements, p = this.p; for (let i = 0; i < 6; i++) { const r = i >> 1, s = i & 1 ? -1 : 1; let a = e[3] + s * e[r], b = e[7] + s * e[4 + r], c = e[11] + s * e[8 + r], d = e[15] + s * e[12 + r]; const l = Math.hypot(a, b, c) || 1; p[i * 4] = a / l; p[i * 4 + 1] = b / l; p[i * 4 + 2] = c / l; p[i * 4 + 3] = d / l } return this
  }
  /** Box number i of a list with x0, y0, z0, x1, y1, z1 each. */
  box(b: ArrayLike<number>, i: number) { const p = this.p, o = i * 6; for (let k = 0; k < 24; k += 4) if (p[k] * b[p[k] > 0 ? o + 3 : o] + p[k + 1] * b[p[k + 1] > 0 ? o + 4 : o + 1] + p[k + 2] * b[p[k + 2] > 0 ? o + 5 : o + 2] + p[k + 3] < 0) return false; return true }
  ball(x: number, y: number, z: number, r: number) { const p = this.p; for (let k = 0; k < 24; k += 4) if (p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3] < -r) return false; return true }
  /** Distance over the ground from the eye to the nearest edge of box i. */
  gap(b: ArrayLike<number>, i: number) { const o = i * 6, dx = Math.max(b[o] - this.x, 0, this.x - b[o + 3]), dz = Math.max(b[o + 2] - this.z, 0, this.z - b[o + 5]); return Math.sqrt(dx * dx + dz * dz) }
}
