import { HEMAT } from '../engine/hemat'
import { HALF, UN } from './land'
import type { Region } from './region'
/* ------------------------------------------------------------------ *
 *  CHART: the ten kilometres on paper, for the round map and for the  *
 *  big one. The land is one picture; the roads are drawn as lines, so *
 *  they stay sharp however close you come.                            *
 * ------------------------------------------------------------------ */
const PAPER: Record<string, string> = { hutan: '#a9c98a', pinus: '#9dc08c', bambu: '#b4cf8c', sawah: '#d3de94', 'kebun-sayur': '#cfd88e', jagung: '#d8dc8a', 'kebun-apel': '#b5cf86', teh: '#a4cc8e', bawang: '#cdb7d0', 'kebun-bunga': '#e6b9c4', 'tepi-sungai': '#b9d59a', permukiman: '#ecdcb8', halaman: '#ecdcb8', lapangan: '#a9d487', padang: '#c6d79a', kolam: '#9fc8d6', batu: '#d6cfba' }
const ORDER = { path: 0, farm: 1, lane: 2, hill: 3, street: 4, main: 5 } as const
export class Chart {
  paper: HTMLCanvasElement; private lines: { p: Path2D; w: number; k: number; box: [number, number, number, number] }[] = []; private river = new Path2D(); private rounds: { x: number; z: number; r: number; w: number }[]; districts: Region['names']['districts']
  constructor(private R: Region) {
    const n = HEMAT ? 800 : 1250, c = (this.paper = document.createElement('canvas')); c.width = c.height = n; const g = c.getContext('2d')!, im = g.createImageData(n, n), L = R.land, rgb = Object.fromEntries(Object.entries(PAPER).map(([k, h]) => [k, [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))])), s = (2 * HALF) / n
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { const x = (i + .5) * s - HALF, z = (j + .5) * s - HALF, q = rgb[L.zone(x, z, 0)] ?? rgb.hutan, gi = Math.min(799, Math.floor((x + HALF) / 12.5)), gj = Math.min(799, Math.floor((z + HALF) / 12.5)), G = L.grid, o = gj * 801 + gi, f = 1 + Math.max(-.16, Math.min(.12, (G[o + 1] - G[o] + G[o + 801] - G[o]) * .004)); im.data[k] = q[0] * f; im.data[k + 1] = q[1] * f; im.data[k + 2] = q[2] * f; im.data[k + 3] = 255 }
    g.putImageData(im, 0, 0); for (const v of L.river) v.p.forEach((q, i) => (i ? this.river.lineTo(q[0], q[2]) : this.river.moveTo(q[0], q[2])))
    for (const r of L.roads) { const p = new Path2D(); let b: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9]; r.p.forEach((q, i) => { i ? p.lineTo(q[0], q[2]) : p.moveTo(q[0], q[2]); b = [Math.min(b[0], q[0]), Math.min(b[1], q[2]), Math.max(b[2], q[0]), Math.max(b[3], q[2])] }); this.lines.push({ p, w: r.w, k: ORDER[r.kind], box: b }) } this.lines.sort((a, b) => a.k - b.k)
    this.rounds = L.rounds.map(m => ({ x: m.x, z: m.z, r: m.r + m.road / 2, w: m.road })); this.districts = R.names.districts; void UN; if (R.alleys.length) this.lanes(); else R.onAlleys = () => this.lanes(); void this.homes(R.root)
  }
  /** Every house as a small box, and the ground of a village round it: what stands there now decides the colour, not what the land was meant for. From jauh.bin, which scripts/peta/jauh.mjs writes after the squares. */
  private houses: { p: Path2D; box: [number, number, number, number] }[] = []
  private async homes(root: string) {
    try {
      const r = await fetch(root + 'jauh.bin'); if (!r.ok) return; const v = new DataView(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = Math.floor(v.byteLength / 16), g = this.paper.getContext('2d')!, k = this.paper.width / (2 * HALF), T = new Map<string, { p: Path2D; box: [number, number, number, number] }>()
      g.fillStyle = PAPER.permukiman; for (let i = 0, o = 0; i < n; i++, o += 16) {
        const x = v.getInt16(o, true) / 6, z = v.getInt16(o + 2, true) / 6, a = (v.getUint8(o + 6) / 256) * Math.PI * 2, w = v.getUint8(o + 7) / 12, d = v.getUint8(o + 8) / 12, s = Math.sin(a), c = Math.cos(a); g.fillRect((x + HALF - 17) * k, (z + HALF - 17) * k, 34 * k, 34 * k)
        const t = `${Math.floor(x / 125)}|${Math.floor(z / 125)}`; let l = T.get(t); if (!l) T.set(t, (l = { p: new Path2D(), box: [1e9, 1e9, -1e9, -1e9] })); const b = l.box; b[0] = Math.min(b[0], x - 9); b[1] = Math.min(b[1], z - 9); b[2] = Math.max(b[2], x + 9); b[3] = Math.max(b[3], z + 9)
        const P = (e: number, f: number): [number, number] => [x + e * w * c + f * d * s, z - e * w * s + f * d * c]; l.p.moveTo(...P(-1, -1)); l.p.lineTo(...P(1, -1)); l.p.lineTo(...P(1, 1)); l.p.lineTo(...P(-1, 1)); l.p.closePath()
      } this.houses = [...T.values()]
    } catch { /* the map does without houses */ }
  }
  /** The alleys, a few hundred metres of them in one line each, so that a full kampung stays cheap to draw. */
  private lanes() {
    const T = new Map<string, { p: Path2D; w: number; k: number; box: [number, number, number, number] }>(); for (const a of this.R.alleys) {
      const wide = a.w > 2.6, t = `${Math.floor(a.p[0][0] / 200)}|${Math.floor(a.p[0][1] / 200)}|${wide}`; let l = T.get(t); if (!l) T.set(t, (l = { p: new Path2D(), w: wide ? 3.6 : 2.2, k: 1.5, box: [1e9, 1e9, -1e9, -1e9] })); const b = l.box
      a.p.forEach((q, i) => { i ? l.p.lineTo(q[0], q[1]) : l.p.moveTo(q[0], q[1]); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]) }) }
    this.lines.push(...T.values()); this.lines.sort((a, b) => a.k - b.k)
  }
  /** Draws what lies in the box (metres). The canvas must already be turned and scaled to metres; `px` = dots per metre. */
  draw(c: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number, px: number) {
    c.imageSmoothingEnabled = true; c.drawImage(this.paper, -HALF, -HALF, 2 * HALF, 2 * HALF); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#7fb2c6'; c.lineWidth = Math.max(5, 2.2 / px); c.stroke(this.river)
    const see = this.lines.filter(l => l.box[0] < x1 && l.box[2] > x0 && l.box[1] < z1 && l.box[3] > z0 && (px > .11 || l.k > 2) && (px > .3 || l.k !== 1.5)), wide = (l: { w: number; k: number }) => Math.max(l.k > 2 ? Math.max(l.w, 4.5) : l.w, (l.k === 5 ? 3 : l.k > 2 ? 2 : 1) / px)
    if (px > .45) { c.fillStyle = '#cfa27c'; c.strokeStyle = '#8d6b4c'; c.lineWidth = Math.max(.6, .5 / px); for (const h of this.houses) if (h.box[0] < x1 && h.box[2] > x0 && h.box[1] < z1 && h.box[3] > z0) { c.fill(h.p); if (px > .8) c.stroke(h.p) } }
    c.strokeStyle = '#a98f6b'; for (const l of see) if (l.k > 1) { c.lineWidth = wide(l) + Math.max(2.6, 1.6 / px) * (l.k > 2 ? 1 : .6); c.stroke(l.p) } for (const m of this.rounds) { c.lineWidth = Math.max(m.w, 3 / px) + Math.max(2.6, 1.6 / px); c.beginPath(); c.arc(m.x, m.z, m.r, 0, 7); c.stroke() }
    for (const l of see) { c.strokeStyle = l.k === 5 ? '#ffe08a' : l.k > 1 ? '#fffaf0' : '#a98f6b'; c.setLineDash(l.k ? [] : [4, 3.4]); c.lineWidth = wide(l); c.stroke(l.p) } c.setLineDash([]); c.strokeStyle = '#ffe08a'; for (const m of this.rounds) { c.lineWidth = Math.max(m.w, 3 / px); c.beginPath(); c.arc(m.x, m.z, m.r, 0, 7); c.stroke() }
  }
}
