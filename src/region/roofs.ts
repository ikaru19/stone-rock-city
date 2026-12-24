import * as THREE from 'three'
import { HALF, SQUARE } from './land'
/* ------------------------------------------------------------------ *
 *  ROOFS: every house of the ten kilometres seen from far away, as    *
 *  four walls and a roof, and at night a lit window. Where the real   *
 *  houses stand (house-view.ts) these step aside.                     *
 * ------------------------------------------------------------------ */
const CELL = 500, N = (HALF * 2) / CELL, AREA = (HALF * 2) / SQUARE, BYTES = 16
/** Metres from the eye to the edge of a cell: further than FLAT only roofs are left, further than FEW every second one, a little wider, and further than END nothing but the colour of the land. */
const FLAT = 420, FEW = 1700, END = 5200
const five = (v: number, s: number, n: number) => ((v >> s) & ((1 << n) - 1)) / ((1 << n) - 1)
export class Roofs {
  group = new THREE.Group(); count = 0; private cells: { n: number; m: THREE.Mesh; g: THREE.InstancedBufferGeometry; x: number; y: number; z: number }[] = []; private here = new Uint8Array(AREA * AREA); private mask: THREE.DataTexture; private glow: THREE.Points | null = null; private lit = { uNight: { value: 0 }, uPx: { value: 700 } }
  constructor() { this.mask = new THREE.DataTexture(this.here, AREA, AREA, THREE.RedFormat); this.mask.needsUpdate = true; this.group.matrixAutoUpdate = false }
  /** The real houses of a square are there, or gone again. */
  there(ix: number, iz: number, on: boolean) { const a = ix + AREA / 2, b = iz + AREA / 2; if (a < 0 || b < 0 || a >= AREA || b >= AREA) return; this.here[b * AREA + a] = on ? 255 : 0; this.mask.needsUpdate = true }
  /** Do the real houses stand in the whole cell? */
  private all(x: number, z: number) { const n = CELL / SQUARE, a = Math.round((x - CELL / 2) / SQUARE) + AREA / 2, b = Math.round((z - CELL / 2) / SQUARE) + AREA / 2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!this.here[(b + j) * AREA + a + i]) return false; return true }
  fill(buf: ArrayBuffer) {
    const v = new DataView(buf), n = (this.count = Math.floor(buf.byteLength / BYTES)), by: number[][] = Array.from({ length: N * N }, () => []), X = (i: number) => v.getInt16(i * BYTES, true) / 6, Z = (i: number) => v.getInt16(i * BYTES + 2, true) / 6
    for (let i = 0; i < n; i++) by[Math.min(N - 1, Math.floor((Z(i) + HALF) / CELL)) * N + Math.min(N - 1, Math.floor((X(i) + HALF) / CELL))].push(i)
    // one house: roof first, walls after it, so that far cells simply draw less. x: along the ridge, y: 0 foot, 1 eaves, 2 ridge
    const P = [-1, 1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1, -1, 2, 0, 1, 2, 0, -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1], roof = [3, 2, 5, 3, 5, 4, 1, 0, 4, 1, 4, 5, 0, 3, 4, 2, 1, 5], walls = [9, 8, 12, 9, 12, 13, 7, 6, 10, 7, 10, 11, 6, 9, 13, 6, 13, 10, 8, 7, 11, 8, 11, 12], pos = new THREE.Float32BufferAttribute(P, 3), idx = new THREE.Uint16BufferAttribute([...roof, ...walls], 1)
    const mat = new THREE.MeshLambertMaterial({ flatShading: true }), mask = this.mask; mat.onBeforeCompile = s => {
      s.uniforms.uHere = { value: mask }; s.vertexShader = `attribute vec4 iA; attribute vec4 iB; attribute float iC; attribute vec3 iR; attribute vec3 iW; uniform sampler2D uHere; varying vec3 vT;\n` + s.vertexShader.replace('#include <begin_vertex>', `
        ivec2 q = ivec2(floor(iA.xz / ${SQUARE.toFixed(1)})) + ${AREA / 2}; float gone = texelFetch(uHere, q, 0).r; bool top = gl_VertexID < 6; vT = top ? iR : iW;
        vec2 h = iB.xy * (distance(cameraPosition.xz, iA.xz) > ${(FEW + CELL * .7).toFixed(1)} ? .7 : .5) + (top ? .45 : 0.), o = position.xz * h; if (position.y > 1.5) o.x = position.x * (iC > .5 ? max(h.x - h.y, .3) : h.x); float c = cos(iA.w), e = sin(iA.w);
        vec3 transformed = gone > .5 ? vec3(0., -900., 0.) : vec3(iA.x + o.x * c + o.y * e, iA.y + (position.y < .5 ? -1.5 : iB.z + (position.y > 1.5 ? iB.w : 0.)), iA.z - o.x * e + o.y * c);`)
      s.fragmentShader = 'varying vec3 vT;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vT;')
    }; mat.side = THREE.DoubleSide
    const col = new THREE.Color(), lights: number[] = []
    by.forEach((list, k) => {
      if (!list.length) return; list.sort((a, b) => ((a * 7919) % 1009) - ((b * 7919) % 1009)) /* any first half is spread evenly */; const m = list.length, A = new Float32Array(m * 4), B = new Float32Array(m * 4), K = new Float32Array(m), R = new Float32Array(m * 3), W = new Float32Array(m * 3); let y0 = 1e9, y1 = -1e9
      list.forEach((i, j) => { const o = i * BYTES, y = v.getInt16(o + 4, true) / 64, h = v.getUint8(o + 9) / 12; A.set([X(i), y, Z(i), (v.getUint8(o + 6) / 256) * Math.PI * 2], j * 4); B.set([v.getUint8(o + 7) / 6, v.getUint8(o + 8) / 6, h, v.getUint8(o + 10) / 30], j * 4); K[j] = v.getUint8(o + 11); for (const [t, p] of [[R, 12], [W, 14]] as const) { const c = v.getUint16(o + p, true); col.setRGB(five(c, 11, 5), five(c, 5, 6), five(c, 0, 5), THREE.SRGBColorSpace); t.set([col.r, col.g, col.b], j * 3) } y0 = Math.min(y0, y); y1 = Math.max(y1, y + h); if ((i * 7919) % 100 < 46) lights.push(X(i), y + 2, Z(i)) })
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pos); g.setIndex(idx); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(K, 1)); g.setAttribute('iR', new THREE.InstancedBufferAttribute(R, 3)); g.setAttribute('iW', new THREE.InstancedBufferAttribute(W, 3)); g.instanceCount = m
      const x = -HALF + ((k % N) + .5) * CELL, z = -HALF + (Math.floor(k / N) + .5) * CELL, y = (y0 + y1) / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), Math.hypot(CELL * .72, (y1 - y0) / 2)); const M = new THREE.Mesh(g, mat); M.matrixAutoUpdate = false; M.visible = false; this.cells.push({ n: m, m: M, g, x, y, z }); this.group.add(M)
    })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3)); const p = (this.glow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...this.lit, uHere: { value: mask } }, vertexShader: `uniform sampler2D uHere;uniform float uNight,uPx;varying float vK;varying float vT;void main(){ivec2 q=ivec2(floor(position.xz/${SQUARE.toFixed(1)}))+${AREA / 2};vec4 m=viewMatrix*vec4(position,1.);float d=-m.z,r=fract(sin(dot(position.xz,vec2(12.9,78.2)))*43758.5);vT=r;vK=uNight*smoothstep(0.,.25,uNight-r*.7)*(1.-smoothstep(3800.,6200.,d))*mix(.95,.38,smoothstep(500.,2600.,d));gl_PointSize=clamp(uPx*1.5/max(d,1.),1.6,4.);gl_Position=d<2.||vK<.01||texelFetch(uHere,q,0).r>.5?vec4(2.,2.,2.,1.):projectionMatrix*m;}`, fragmentShader: 'varying float vK;varying float vT;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.66,.3),vec3(1.,.86,.62),fract(vT*7.))*vK*max(0.,1.-r*r),1.);}' }))); p.frustumCulled = false; p.visible = false; p.matrixAutoUpdate = false; p.renderOrder = 4; this.group.add(p); this.group.updateMatrixWorld(true)
  }
  /** `night`: 0..1, how many people have the light on. */
  update(cam: THREE.Camera, night: number, px: number) { const e = cam.position; for (const c of this.cells) { const d = Math.hypot(c.x - e.x, c.z - e.z); c.m.visible = d < END && !this.all(c.x, c.z); if (!c.m.visible) continue; const q = d - CELL * .7, n = q > FLAT ? 18 : 42, k = q > FEW ? Math.ceil(c.n / 2) : c.n; if (c.g.drawRange.count !== n) c.g.setDrawRange(0, n); if (c.g.instanceCount !== k) c.g.instanceCount = k } if (this.glow) { this.glow.visible = night > .02; this.lit.uNight.value = night; this.lit.uPx.value = px } }
  dispose() { for (const c of this.cells) c.g.dispose(); this.mask.dispose() }
}
