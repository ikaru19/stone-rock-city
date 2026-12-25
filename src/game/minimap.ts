import type { World } from '../world'
import type { P2 } from '../util'
import { BLOCKS as CORE, QUARTERS, SITES } from '../layout'
import { Chart } from '../region/chart'
import { HEMAT } from '../engine/hemat'
import { HALF, TOWN_BOX } from '../region/land'

/** Round map in the corner, drawn like the free paper map a tourist office hands out. It turns with the view; up is where you look. */
export type Pin = { x: number; z: number; color: string; /** stays on the rim when out of range */ far?: boolean; pulse?: boolean; /** draws its own sign around 0,0 instead of a dot */ draw?(c: CanvasRenderingContext2D, t: number): void }
const X0 = -480, X1 = 420, Z0 = -320, Z1 = 520, K = HEMAT ? 1.4 : 2.5, TAU = Math.PI * 2
const LAND = { kampung: '#ead9b8', rumah: '#e6ddba', ruko: '#ecd2ad', kuliner: '#f0c99a', kebun: '#b5cf86', sawah: '#d3de94' } as Record<string, string>
const SITE: Record<string, string> = { square: '#93c572', klenteng: '#eab3a0', bank: '#bcd0dc', hospital: '#c9e2d8', mosque: '#cfe0b4', plaza: '#e3c6d6', police: '#b9cbe2', monument: '#93c572' }
type Draw = (c: CanvasRenderingContext2D) => void
const line = (c: CanvasRenderingContext2D, d: string) => c.stroke(new Path2D(d)), fill = (c: CanvasRenderingContext2D, d: string) => c.fill(new Path2D(d))
/** Little signs, white on a coloured dot, drawn inside a box of -6 to 6. */
export const ICON: Record<string, [string, Draw]> = {
  square: ['#d8432f', c => { c.lineWidth = 1.2; line(c, 'M-4.4-.8a4.4 4.4 0 1 0 8.8 0a4.4 4.4 0 1 0-8.8 0M-4.4-.8h8.8M0-5.2v8.8M-3.1-3.9L3.1 2.3M3.1-3.9L-3.1 2.3'); c.lineWidth = 1.6; line(c, 'M-2.8 5.4L0-.8 2.8 5.4') }],
  klenteng: ['#b3392c', c => { fill(c, 'M-5.4-1.2Q-3-1.6 0-4.6Q3-1.6 5.4-1.2L4.4.4h-8.8zM-3.4 1.2h1.8v3.4h-1.8zM1.6 1.2h1.8v3.4H1.6zM-3.4 1.2h6.8v1h-6.8z') }],
  bank: ['#35607c', c => { fill(c, 'M-5-1.8L0-4.9 5-1.8v.9H-5zM-4-.2h1.5v3.4H-4zM-.75-.2h1.5v3.4h-1.5zM2.5-.2H4v3.4H2.5zM-5 3.7H5v1.2H-5z') }],
  hospital: ['#1f8a78', c => { fill(c, 'M-1.5-4.6h3v3.1h3.1v3H1.5v3.1h-3V1.5h-3.1v-3h3.1z') }],
  mosque: ['#3c7a3f', c => { fill(c, 'M-3.4 1Q-4-2 0-4.8Q4-2 3.4 1zM-4 1.6h8v3h-8z') }],
  plaza: ['#8d4f78', c => { fill(c, 'M-4-1.6h8l.6 6.2h-9.2z'); c.lineWidth = 1.2; line(c, 'M-2-1.6v-.9a2 2 0 0 1 4 0v.9') }],
  police: ['#3a5a94', c => { fill(c, 'M0-5l4.2 1.5v3Q4 3 0 5Q-4 3-4.2-.5v-3z') }],
  monument: ['#c4572c', c => { fill(c, 'M0-2.2Q-4.6-3.8-4.2.6Q-3.4 5 0 4Q3.4 5 4.2.6Q4.6-3.8 0-2.2z'); c.lineWidth = 1.2; line(c, 'M0-2.4Q.2-4.4 1.8-5') }],
}

export class Minimap {
  pins: Pin[] = []; /** signs that other modules bring, on both maps; before the first look at `sheet` */ more: { x: number; z: number; label: string; color: string; draw: Draw }[] = []; wide = false; /** the ten kilometres around the town */ chart: Chart | null = null
  private box = document.createElement('div'); private cv = document.createElement('canvas'); private g = this.cv.getContext('2d')!; private base = document.createElement('canvas')
  private r = 62; private odd = false; private t = 0; private size = 0; /** Only what the player needs: where he wakes up, who catches him. Who sells and mends comes through `more`, jobs through `pins`. */ private marks = SITES.filter(s => s.id === 'hospital' || s.id === 'police').map(s => ({ id: s.id, x: s.id === 'square' ? -14 : s.id === 'hospital' ? -208 /* near the way in, where you wake up */ : s.p.reduce((a, p) => a + p[0], 0) / s.p.length, z: s.id === 'square' ? -8 : s.p.reduce((a, p) => a + p[1], 0) / s.p.length }))

  constructor(world: World) {
    if (world.region) this.chart = new Chart(world.region); this.paint(world); const css = document.createElement('style')
    css.textContent = '#mini{left:18px;bottom:70px;width:176px;height:176px;border-radius:50%;background:#14604a;box-shadow:0 0 0 3px #14604a,0 0 0 4.5px #f4f1e6,0 0 0 7px #14604a,0 3px 12px 5px #0005}#mini canvas{display:block;width:100%;height:100%;border-radius:50%;transition:filter .8s}@media (max-width:640px),(max-height:520px){#mini{width:124px;height:124px}}'
    document.head.append(css); this.box.id = 'mini'; this.box.className = 'hud'; this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', 'Peta kecil Kota Steenberg'); this.box.append(this.cv); document.body.append(this.box)
    const fit = () => { const bar = document.querySelector<HTMLElement>('#bar'), w = this.box.clientWidth || 176, n = Math.round(w * Math.min(2, devicePixelRatio || 1)); this.box.style.bottom = `${bar?.offsetHeight ? bar.offsetHeight + 32 : 30}px`; this.size = w; if (this.cv.width !== n) this.cv.width = this.cv.height = n }
    addEventListener('resize', fit); fit()
  }

  /** The same sheet and signs for the big map. */
  get sheet() { const B = this.chart ? HALF : 0; return { image: this.base, x0: B ? -B : X0, z0: B ? -B : Z0, x1: B || X1, z1: B || Z1, town: { x0: X0, z0: Z0, x1: X1, z1: Z1 }, marks: this.marks.filter(m => ICON[m.id]).map(m => ({ x: m.x, z: m.z, label: SITES.find(s => s.id === m.id)!.label, color: ICON[m.id][0], draw: ICON[m.id][1] })).concat(this.more), under: this.chart } }

  /** The whole town once, on a sheet of paper. */
  private paint(world: World) {
    const BLOCKS = this.chart ? [...QUARTERS, ...CORE] : CORE, b = this.base, c = b.getContext('2d')!; b.width = (X1 - X0) * K; b.height = (Z1 - Z0) * K; c.fillStyle = '#cfdaa6'; c.fillRect(0, 0, b.width, b.height); c.setTransform(K, 0, 0, K, -X0 * K, -Z0 * K); c.lineJoin = c.lineCap = 'round'
    const poly = (p: P2[], close = true) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); if (close) c.closePath() }
    // town ground between the blocks, then the blocks themselves
    c.fillStyle = '#efe5cb'; c.strokeStyle = '#efe5cb'; c.lineWidth = 26; for (const q of BLOCKS) if (q.use !== 'kebun' && q.use !== 'sawah') { poly(q.p); c.fill(); c.stroke() } for (const s of SITES) { poly(s.p); c.fill(); c.stroke() }
    for (const q of BLOCKS) { const now = q.use; c.fillStyle = LAND[now] ?? '#e8dcc0'; poly(q.p); c.fill(); if (now === 'kebun' || now === 'sawah') { c.save(); c.clip(); const xs = q.p.map(p => p[0]), zs = q.p.map(p => p[1]); c.lineWidth = 1; c.strokeStyle = q.use === 'kebun' ? '#94b566' : '#b7c878'; c.beginPath(); for (let z = Math.min(...zs); z < Math.max(...zs); z += 7) { c.moveTo(Math.min(...xs), z); c.lineTo(Math.max(...xs), z + 9) } c.stroke(); c.restore() } }
    for (const s of SITES) { c.fillStyle = SITE[s.id] ?? '#ddd'; poly(s.p); c.fill() }
    const W = world as unknown as { bh: Map<number, { p: P2[] }[]>; outer: { p: P2[]; w: number; kind: string }[]; ring: { p: P2[]; w: number; kind: string } }
    const roads = [...W.outer, ...world.roads, W.ring], order = (k: string) => (k === 'main' ? 2 : k === 'lane' ? 0 : 1), sorted = [...roads].sort((a, q) => order(a.kind) - order(q.kind))
    for (const edge of [true, false]) for (const r of sorted) { c.strokeStyle = edge ? '#a98f6b' : r.kind === 'main' ? '#ffe08a' : '#fffaf0'; c.lineWidth = Math.max(r.w, 4.5) + (edge ? 2.6 : 0); poly(r.p, false); c.stroke() }
    const seen = new Set<object>(); c.lineWidth = .6; c.strokeStyle = '#8d6b4c'; c.fillStyle = '#cfa27c'; for (const l of W.bh.values()) for (const o of l) { if (seen.has(o)) continue; seen.add(o); poly(o.p); c.fill(); c.stroke() }
    c.strokeStyle = '#7d8a86'; c.lineWidth = 1.1; for (const q of world.crossings) { const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1, x = (q.b[0] - q.a[0]) / L, z = (q.b[1] - q.a[1]) / L; c.beginPath(); for (let s = .6; s < L; s += 1.9) for (const e of [-1, 1]) c[e < 0 ? 'moveTo' : 'lineTo'](q.a[0] + x * s - z * e * q.w * .42, q.a[1] + z * s + x * e * q.w * .42); c.stroke() }
    if (this.chart) { c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; c.beginPath(); for (const q of TOWN_BOX) c.rect(q[0], q[1], q[2] - q[0], q[3] - q[1]); c.fill() }
  }

  /** view: heading the camera looks along. face: heading of the player or the vehicle. */
  update(dt: number, o: { x: number; z: number; view: number; face: number; speed: number; night: number; driving: boolean }) {
    this.t += dt; const want = (o.driving ? 82 + Math.min(1, Math.abs(o.speed) / 22) * 60 : 62) * (this.wide ? 2.3 : 1); this.r += (want - this.r) * (1 - Math.exp(-dt * 3)); if ((this.odd = !this.odd)) return
    const c = this.g, n = this.cv.width, h = n / 2, k = h / this.r, th = o.view + Math.PI, S = Math.sin(th), C = Math.cos(th), u = n / this.size, cy = o.driving ? h * 1.28 : h
    this.cv.style.filter = o.night > .5 ? 'brightness(.72) saturate(.85)' : ''
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#cfdaa6'; c.fillRect(0, 0, n, n); c.translate(h, cy); c.rotate(th); c.scale(k, k); c.translate(-o.x, -o.z); this.chart?.draw(c, o.x - this.r * 2.1, o.z - this.r * 2.1, o.x + this.r * 2.1, o.z + this.r * 2.1, k / u); c.drawImage(this.base, X0, Z0, X1 - X0, Z1 - Z0)
    const put = (x: number, z: number, pin: boolean, m: number) => { let a = ((x - o.x) * C - (z - o.z) * S) * k, b = ((x - o.x) * S + (z - o.z) * C) * k + cy - h; const d = Math.hypot(a, b), R = h - m * u; if (d > R) { if (!pin) return false; a *= R / d; b *= R / d } c.setTransform(u, 0, 0, u, h + a, h + b); return true }
    for (const p of this.pins) if (put(p.x, p.z, !!p.far, 25)) { if (p.draw) { p.draw(c, this.t); continue } if (p.pulse) { const q = (this.t * 1.3) % 1; c.globalAlpha = 1 - q; c.strokeStyle = p.color; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 5 + q * 11, 0, TAU); c.stroke(); c.globalAlpha = 1 } c.fillStyle = p.color; c.strokeStyle = '#fffaf0'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 4.6, 0, TAU); c.fill(); c.stroke() }
    for (const m of this.marks) { const [col, draw] = ICON[m.id] ?? []; if (!draw || !put(m.x, m.z, m.id === 'square', 30)) continue; c.fillStyle = col!; c.strokeStyle = '#fffaf0'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 9.5, 0, TAU); c.fill(); c.stroke(); c.fillStyle = c.strokeStyle = '#fffaf0'; c.lineCap = 'round'; draw(c) }
    for (const m of this.more) { if (!put(m.x, m.z, false, 30)) continue; c.fillStyle = m.color; c.strokeStyle = '#fffaf0'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 9.5, 0, TAU); c.fill(); c.stroke(); c.fillStyle = c.strokeStyle = '#fffaf0'; c.lineCap = 'round'; m.draw(c) }
    // you
    c.setTransform(u, 0, 0, u, h, cy); c.rotate(-(o.face - o.view)); c.fillStyle = '#d8432f'; c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 7.5); c.lineTo(0, 3.6); c.lineTo(-7, 7.5); c.closePath(); c.fill(); c.stroke()
    // north
    const R = h - 11 * u; c.setTransform(u, 0, 0, u, h + S * R, h - C * R); c.fillStyle = '#14604a'; c.strokeStyle = '#f4f1e6'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#fffaf0'; c.font = '700 10.5px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('U', 0, .6)
  }
}
