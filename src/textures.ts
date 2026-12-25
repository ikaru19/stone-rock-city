import * as THREE from 'three'
import { Rng, clamp } from './util'
import { HEMAT, hematGambar, lepasKanvas } from './engine/hemat'
// Every texture is painted here in code: small, grainy, hand-made on purpose.
type Ctx = CanvasRenderingContext2D
export function canvas(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void) {
  const e = document.createElement('canvas'); e.width = w; e.height = h
  draw(e.getContext('2d', { willReadFrequently: true })!, w, h); return e
}
export function tex(cv: HTMLCanvasElement, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(cv)
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8; return hematGambar(t)
}
const r = new Rng(77)
function grain(c: Ctx, w: number, h: number, amt: number) {
  const d = c.getImageData(0, 0, w, h), a = d.data
  for (let i = 0; i < a.length; i += 4) { const n = (r.next() - .5) * amt; a[i] = clamp(a[i] + n, 0, 255); a[i + 1] = clamp(a[i + 1] + n, 0, 255); a[i + 2] = clamp(a[i + 2] + n, 0, 255) }
  c.putImageData(d, 0, 0)
}
function blot(c: Ctx, w: number, h: number, n: number, cols: string[], r0: number, r1: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const x = r.range(0, w), y = r.range(0, h), R = r.range(r0, r1), col = r.pick(cols)
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R)
      g.addColorStop(0, col); g.addColorStop(1, col.startsWith('#') ? col + '00' : 'rgba(0,0,0,0)'); c.globalAlpha = alpha * r.range(.4, 1); c.fillStyle = g
      c.fillRect(x + ox - R, y + oy - R, R * 2, R * 2)
    }
  }
  c.globalAlpha = 1
}
const fill = (c: Ctx, w: number, h: number, s: string) => { c.fillStyle = s; c.fillRect(0, 0, w, h) }

function plaster(dirt: number) {
  return canvas(256, 256, (c, w, h) => {
    fill(c, w, h, '#f6f4ef'); blot(c, w, h, 26, ['#ffffff', '#ddd7cb', '#e6e0d4'], 14, 60, .4)
    // rain streaks from the top, moss and splash dirt at the bottom
    for (let i = 0; i < 26 * dirt; i++) {
      const x = r.range(0, w), l = r.range(20, 150) * dirt, ww = r.range(.6, 2.6), g = c.createLinearGradient(0, 0, 0, l)
      g.addColorStop(0, 'rgba(92,86,70,.34)'); g.addColorStop(1, 'rgba(72,68,56,0)'); c.fillStyle = g; c.fillRect(x, 0, ww, l)
    }
    const g = c.createLinearGradient(0, h, 0, h - 62); g.addColorStop(0, `rgba(78,76,58,${.42 * dirt})`); g.addColorStop(1, 'rgba(78,76,58,0)'); c.fillStyle = g; c.fillRect(0, h - 62, w, 62)
    if (dirt > .8) { c.strokeStyle = 'rgba(60,55,48,.45)'; for (let i = 0; i < 4; i++) { let x = r.range(0, w), y = r.range(20, 150); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += r.range(-9, 9); y += r.range(4, 13); c.lineTo(x, y) } c.stroke() } }
    grain(c, w, h, 16)
  })
}
/* ---------- words: every sign, board and banner in town is painted into one big sheet ---------- */
export type UV = [number, number, number, number]
export type BoardStyle = 'box' | 'paint' | 'cloth' | 'street' | 'gate' | 'plank' | 'old' | 'neon' | 'print'
const FACES: Record<BoardStyle, string[]> = { box: ['Arial Black, Arial', 'Verdana, Arial', 'Trebuchet MS, Arial'], paint: ['Trebuchet MS, Arial', 'Marker Felt, Trebuchet MS'], cloth: ['Arial Black, Arial', 'Impact, Arial Black'], street: ['Arial, Helvetica'], gate: ['Georgia, serif', 'Trebuchet MS'], plank: ['Marker Felt, Trebuchet MS'], old: ['Georgia, serif', 'Times New Roman, serif'], neon: ['Trebuchet MS, Arial'], print: ['Trebuchet MS, Arial', 'Verdana, Arial'] }
/** Dark letters need a light rim, light letters a dark one. */
const dark = (c: string) => { const n = parseInt(c.slice(1), 16); return c.length === 7 && ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) < 130 }
/** Height of that sheet. It was 2048 and full: whatever came last, the street names on the corners, stayed blank. */ const BOARDS_H = 3072
export class Boards {
  /** on a phone everything is painted at three eighths of the size, and the canvas goes when the town is up */ cv = canvas(HEMAT ? 1536 : 4096, HEMAT ? BOARDS_H * .375 : BOARDS_H, (c, w, h) => { fill(c, w, h, '#b9b4a8'); if (HEMAT) c.scale(.375, .375) }); tex = (() => { const t = new THREE.CanvasTexture(this.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return HEMAT ? lepasKanvas(t) : t })()
  private c = this.cv.getContext('2d')!; private y = 0; private rows = new Map<number, { x: number; y: number }>(); private map = new Map<string, UV>()
  /** Paint one board and get its place on the sheet. `aspect` = width / height of the board in the world. */
  add(text: string, style: BoardStyle = 'box', aspect = 4, bg = '#b3211d', fg = '#fff4d6', sub = '', icon = ''): UV {
    const key = [text, style, aspect.toFixed(1), bg, fg, sub].join('|'), old = this.map.get(key); if (old) return old
    const H = aspect < 1 ? 160 : aspect > 7 ? 48 : 72, W = Math.round(Math.max(32, Math.min(500, H * aspect))), c = this.c
    let row = this.rows.get(H); if (!row || row.x + W + 4 > 4096) { if (this.y + H > BOARDS_H) { console.warn('sign sheet is full:', text); return [0, 0, .01, .01] } this.rows.set(H, (row = { x: 0, y: this.y })); this.y += H + 4 } // one open row per height, so nothing is wasted
    const X = row.x, Y = row.y; row.x += W + 4
    c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip(); c.translate(X, Y); this.paint(c, W, H, text, style, bg, fg, sub, icon); c.restore()
    const uv: UV = [(X + .8) / 4096, 1 - (Y + H - .8) / BOARDS_H, (X + W - .8) / 4096, 1 - (Y + .8) / BOARDS_H]; this.map.set(key, uv); return uv
  }
  private paint(c: Ctx, W: number, H: number, text: string, style: BoardStyle, bg: string, fg: string, sub: string, icon: string) {
    const n = text.length + bg.charCodeAt(2), v = n % 4; fill(c, W, H, bg)
    if (style === 'box') {
      if (v === 0) { c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(W * .7, 0); c.lineTo(W, 0); c.lineTo(W, H); c.lineTo(W * .55, H); c.fill() }
      if (v === 1) { c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(5, 5, W - 10, H - 10) }
      if (v === 2) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, H * .8, W, H * .2) }
      if (v === 3) { c.fillStyle = fg; c.globalAlpha = .85; c.fillRect(0, 0, W, 5); c.fillRect(0, H - 5, W, 5); c.globalAlpha = 1 }
    } else if (style === 'plank' || style === 'paint') {
      if (style === 'plank') for (let y = 0; y < H; y += H / 3) { c.fillStyle = 'rgba(40,20,8,.4)'; c.fillRect(0, y, W, 2) }
      for (let i = 0; i < W / 5; i++) { c.fillStyle = r.pick(['rgba(255,255,255,.13)', 'rgba(60,40,20,.13)']); c.fillRect(r.range(0, W), r.range(0, H), r.range(4, 40), r.range(1, 3)) }
    } else if (style === 'cloth') { c.fillStyle = fg; c.globalAlpha = .9; c.fillRect(0, 0, W, 6); c.fillRect(0, H - 6, W, 6); c.globalAlpha = 1; for (let x = 0; x < W; x += 34) { c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(x, 0, 12, H) } }
    else if (style === 'street') { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.strokeRect(4, 4, W - 8, H - 8) }
    else if (style === 'old') { const g = c.createRadialGradient(W / 2, H / 2, H * .2, W / 2, H / 2, W * .6); g.addColorStop(0, 'rgba(255,255,240,.25)'); g.addColorStop(1, 'rgba(90,60,30,.4)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 2; c.strokeRect(6, 6, W - 12, H - 12) }
    else if (style === 'gate') { c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(3, 3, W - 6, H - 6) }
    let left = 8; if (icon && W > H * 2) { this.icon(c, icon, H * .5, H * .5, H * .33, fg, bg); left = H * .98 }
    const face = FACES[style][n % FACES[style].length], tall = W < H, words = tall ? text.split(' ') : text.length > 15 && W < H * 3.4 ? this.halves(text) : [text], rows = words.length + (sub ? .62 : 0), lh = (H - 14) / rows
    c.textAlign = 'center'; c.textBaseline = 'middle'; const cx = left + (W - left - 8) / 2
    words.forEach((s, i) => { let f = Math.min(lh * .92, 54); do { c.font = `bold ${f}px ${face}`; f -= 1 } while (c.measureText(s).width > W - left - 12 && f > 8); const y = 7 + lh * (i + .54); c.save(); c.translate(cx, y); if (style === 'plank' || style === 'paint') c.rotate(r.range(-.02, .02)); if (style === 'cloth' || (style === 'box' && v === 0)) { c.lineWidth = f * .16; c.strokeStyle = dark(fg) ? '#fff8e6' : style === 'cloth' ? '#1f2f6a' : 'rgba(0,0,0,.45)'; c.lineJoin = 'round'; c.strokeText(s, 0, 0) } if (style === 'neon') { c.shadowColor = fg; c.shadowBlur = 9 } c.fillStyle = fg; c.fillText(s, 0, 0); c.restore() })
    if (sub) { let f = Math.min(lh * .5, 22); do { c.font = `bold ${f}px Arial`; f -= .5 } while (c.measureText(sub).width > W - left - 12 && f > 6); c.fillStyle = fg; c.globalAlpha = .92; c.fillText(sub, cx, H - 5 - lh * .3); c.globalAlpha = 1 }
    if (style !== 'neon' && style !== 'print') { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(50,38,24,.26)'); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let i = 0; i < W / 9; i++) { c.fillStyle = 'rgba(70,52,34,.16)'; c.fillRect(r.range(0, W), r.range(0, H), r.range(1, 3), r.range(2, 14)) } }
  }
  private halves(t: string) { const w = t.split(' '); let best = [t], d = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), q = Math.abs(a.length - b.length); if (q < d) { d = q; best = [a, b] } } return best }
  /** Small emblems, all our own simple shapes. */
  private icon(c: Ctx, k: string, x: number, y: number, R: number, fg: string, bg: string) {
    c.save(); c.translate(x, y); c.fillStyle = fg; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.fillStyle = bg; c.strokeStyle = bg; c.lineWidth = R * .16; c.lineCap = 'round'; const L = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] * R, p[i + 1] * R); c.stroke() }, B = (a: number, b: number, w: number, h: number) => c.fillRect(a * R, b * R, w * R, h * R), O = (a: number, b: number, s: number, t = s) => { c.beginPath(); c.ellipse(a * R, b * R, s * R, t * R, 0, 0, 7); c.fill() }
    switch (k) {
      case 'fruit': O(-.2, .12, .36, .4); O(.2, .12, .36, .4); L(0, -.2, .14, -.6); break
      case 'cup': B(-.45, -.2, .7, .6); L(.3, -.05, .52, .05, .3, .22); L(-.25, -.35, -.18, -.6); L(.05, -.35, .12, -.6); break
      case 'bowl': c.beginPath(); c.arc(0, -.02 * R, .58 * R, 0, Math.PI); c.fill(); L(-.3, -.2, -.22, -.55); L(.05, -.2, .13, -.55); L(.35, -.2, .43, -.5); break
      case 'shirt': c.beginPath(); for (const [a, b] of [[-.25, -.55], [.25, -.55], [.62, -.2], [.4, .02], [.3, -.08], [.3, .58], [-.3, .58], [-.3, -.08], [-.4, .02], [-.62, -.2]]) c.lineTo(a * R, b * R); c.fill(); break
      case 'cross': B(-.16, -.55, .32, 1.1); B(-.55, -.16, 1.1, .32); break
      case 'tool': L(-.45, .45, .25, -.25); O(.35, -.35, .26); c.fillStyle = fg; O(.45, -.47, .13); break
      case 'phone': B(-.28, -.6, .56, 1.2); c.fillStyle = fg; B(-.2, -.46, .4, .8); break
      case 'wheel': c.beginPath(); c.arc(0, 0, .52 * R, 0, 7); c.stroke(); L(-.5, 0, .5, 0); L(0, -.5, 0, .5); break
      case 'bread': O(0, .05, .58, .36); c.strokeStyle = fg; L(-.25, -.15, -.12, .2); L(.05, -.18, .18, .2); break
      case 'ring': c.beginPath(); c.arc(0, .16 * R, .36 * R, 0, 7); c.stroke(); O(0, -.38, .18); break
      case 'shoe': c.beginPath(); for (const [a, b] of [[-.6, -.3], [-.2, -.3], [.1, 0], [.6, .1], [.6, .32], [-.6, .32]]) c.lineTo(a * R, b * R); c.fill(); break
      case 'leaf': c.beginPath(); c.ellipse(0, 0, .28 * R, .6 * R, .6, 0, 7); c.fill(); break
      case 'milk': B(-.26, -.2, .52, .75); B(-.14, -.55, .28, .3); break
      case 'bed': B(-.6, 0, 1.2, .25); B(-.6, -.35, .14, .75); B(.46, 0, .14, .4); O(-.25, -.12, .16); break
      case 'needle': L(-.5, .5, .35, -.35); O(.4, -.4, .14); L(-.5, .5, -.1, .55, .3, .2, .55, .5); break
      default: O(0, 0, .45)
    }
    c.restore()
  }
}

/* ---------- shop rooms: one sheet, 5 x 4 back walls, so no two kinds of shop look the same inside ---------- */
export const ROOMS = ['clothes', 'folded', 'snacks', 'fruit', 'kitchen', 'phones', 'hardware', 'pharmacy', 'salon', 'paper', 'fabric', 'bakery', 'workshop', 'electric', 'shoes', 'flowers', 'gold', 'toys', 'frames', 'lobby'] as const
export type Room = (typeof ROOMS)[number]
export const roomUV = (k: Room, a = 0, b = 1): UV => { const i = ROOMS.indexOf(k), x = (i % 5) / 5, y = 1 - (Math.floor(i / 5) + 1) / 4; return [x + (.004 + a * .992) / 5, y + .001, x + (.004 + b * .992) / 5, y + .249] }
function rooms() {
  const S = 256
  return canvas(S * 5, S * 4, (c) => {
    const hs = (h: number, s: number, l: number) => `hsl(${h},${s}%,${l}%)`
    ROOMS.forEach((k, i) => {
      c.save(); c.translate((i % 5) * S, Math.floor(i / 5) * S); c.beginPath(); c.rect(0, 0, S, S); c.clip()
      const box = (x: number, y: number, w: number, h: number, s: string) => { c.fillStyle = s; c.fillRect(x, y, w, h) }, dot = (x: number, y: number, R: number, s: string, q = R) => { c.fillStyle = s; c.beginPath(); c.ellipse(x, y, R, q, 0, 0, 7); c.fill() }
      const shelf = (y: number, s = '#8a6a45') => { box(0, y, S, 6, s); box(0, y + 6, S, 3, 'rgba(0,0,0,.35)') }
      const wall = (s: string, dado?: string) => { box(0, 0, S, S, s); if (dado) box(0, 170, S, 86, dado) }
      switch (k) {
        case 'clothes': wall('#d9cdb6'); for (let q = 0; q < 2; q++) { const y = 26 + q * 118; box(0, y, S, 4, '#6b6b6e'); for (let x = 4; x < S; x += r.range(11, 19)) { const h = r.range(58, 92), col = hs(r.range(0, 360), r.range(18, 68), r.range(28, 72)); c.fillStyle = col; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x + 7, y + 3); c.lineTo(x + 15, y + 8); c.lineTo(x + 17, y + h); c.lineTo(x - 2, y + h); c.fill(); box(x + 12, y + 9, 3, h - 10, 'rgba(0,0,0,.22)') } } break
        case 'folded': wall('#6f4a2c'); for (let y = 34; y < S; y += 44) { for (let x = 6; x < S - 20; x += 42) for (let q = 0; q < 4; q++) { const h = r.pick([18, 28, 34, 205, 350, 45]); box(x, y - 8 - q * 8, 36, 7, hs(h, r.range(25, 60), r.range(22, 60))); for (let e = 0; e < 5; e++) dot(x + 4 + e * 7, y - 5 - q * 8, 1.6, 'rgba(255,240,200,.6)') } shelf(y, '#a77b4c') } break
        case 'snacks': wall('#c9a56b'); for (let y = 50; y < S + 10; y += 52) { let x = 3; while (x < S - 10) { const w = r.range(16, 26), h = r.range(26, 42), a = r.pick([4, 18, 40, 52, 95, 130, 300]); for (let q = 0; q < 2 && x < S - 8; q++, x += w + 1) { box(x, y - h, w, h, hs(a, r.range(65, 90), r.range(42, 60))); box(x + 2, y - h * .72, w - 4, h * .34, 'rgba(255,255,240,.86)'); dot(x + w / 2, y - h * .2, 4, hs((a + 90) % 360, 60, 45)); box(x, y - h, w, 3, 'rgba(255,255,255,.5)') } } shelf(y) } break
        case 'fruit': wall('#4f5a3a'); for (let y = 54; y < S + 20; y += 48) { for (let x = 0; x < S; x += 64) { box(x + 1, y - 14, 62, 22, '#a98253'); const a = r.pick([4, 12, 32, 44, 72, 88, 300]); for (let e = 0; e < 15; e++) dot(x + 6 + (e % 8) * 7.3 + (e > 7 ? 4 : 0), y - 15 - Math.floor(e / 8) * 8, 5.4, hs(a + r.range(-5, 5), 70, r.range(36, 54))); box(x + 22, y - 6, 20, 11, '#fff6d8') } } break
        case 'kitchen': wall('#e8e6dc', '#4f7f8d'); for (let y = 100; y < 170; y += 14) for (let x = 0; x < S; x += 14) box(x + 1, y + 1, 12, 12, r.chance(.8) ? '#dfe9e8' : '#c4dbd8'); box(16, 16, 96, 72, '#a02a22'); for (let q = 0; q < 6; q++) { box(24, 25 + q * 10, r.range(40, 62), 4, '#fff3cf'); box(92, 25 + q * 10, 14, 4, '#ffd75a') } for (let q = 0; q < 6; q++) { box(140 + q * 18, 30, 2, 12, '#555'); dot(141 + q * 18, 50, 7, q % 2 ? '#3a3c40' : '#b9bec2') } box(0, 166, S, 7, '#9aa3a6'); for (let q = 0; q < 7; q++) dot(18 + q * 36, 158, 13, r.pick(['#c0c6c9', '#d8d3c4', '#e0a03a']), 10); break
        case 'phones': wall('#eef4f7', '#1f3a66'); for (let q = 0; q < 4; q++) { const x = 8 + q * 62; box(x, 14, 54, 84, hs(r.pick([200, 265, 340, 20]), 80, 50)); box(x + 15, 26, 22, 46, '#111722'); box(x + 17, 29, 18, 38, hs(r.pick([180, 210, 300, 40]), 80, 68)); box(x + 8, 80, 38, 6, '#fff') } for (let y = 128; y < S; y += 30) { for (let x = 6; x < S - 8; x += 15) { box(x, y - 18, 10, 17, '#17191d'); box(x + 1.5, y - 16, 7, 12, hs(r.range(180, 300), 60, 62)) } box(0, y, S, 3, '#bcd4e6') } break
        case 'hardware': wall('#b78c55'); for (let y = 8; y < 150; y += 12) for (let x = 6; x < S; x += 12) dot(x, y, 1.1, 'rgba(60,34,14,.7)'); for (let x = 12; x < S - 14; x += 22) { const y = r.range(14, 28), t = r.int(0, 3); if (t === 0) { box(x + 5, y, 4, 60, '#7a4b22'); box(x - 2, y, 18, 10, '#4a4d52') } else if (t === 1) { box(x + 4, y, 5, 32, '#c4402a'); box(x + 5, y + 32, 3, 40, '#b8bdc2') } else if (t === 2) { c.strokeStyle = '#53575c'; c.lineWidth = 5; c.beginPath(); c.arc(x + 7, y + 14, 8, 1, 5.4); c.stroke(); box(x + 5, y + 20, 5, 48, '#7d8389') } else { c.strokeStyle = r.pick(['#d6582c', '#2c6fb0', '#e8c63a']); c.lineWidth = 6; c.beginPath(); c.arc(x + 8, y + 40, 11, 0, 7); c.stroke() } } for (let y = 176; y < S; y += 38) { for (let x = 4; x < S - 12; x += 17) box(x, y - 20, 14, 20, r.pick(['#d9d4c6', '#4a7aa5', '#c9502f', '#e3b53c', '#6c8f4e'])); shelf(y, '#5a5e62') } break
        case 'pharmacy': wall('#f2f6f4'); for (let y = 36; y < S; y += 32) { let x = 4; while (x < S - 8) { const w = r.range(6, 15), h = r.range(12, 24); box(x, y - h, w, h, r.pick(['#ffffff', '#d9e8f2', '#7db6cf', '#e8a0a0', '#8fc7a0', '#f0dc8a'])); box(x + 1, y - h * .6, w - 2, 3, r.pick(['#c2332c', '#2d6fa8', '#2f8f5a'])); x += w + 1.5 } box(0, y, S, 4, '#cfd9d6') } break
        case 'salon': wall('#f3d9dc', '#b0647a'); for (let q = 0; q < 3; q++) { const x = 14 + q * 82; box(x - 4, 26, 68, 104, '#fff7e8'); const g = c.createLinearGradient(x, 30, x + 60, 126); g.addColorStop(0, '#c3d6da'); g.addColorStop(.5, '#eef6f6'); g.addColorStop(1, '#93a9ad'); c.fillStyle = g; c.fillRect(x, 30, 60, 96); for (let e = 0; e < 6; e++) { dot(x - 1, 36 + e * 17, 3.4, '#ffeab0'); dot(x + 61, 36 + e * 17, 3.4, '#ffeab0') } for (let e = 0; e < 6; e++) box(x + 4 + e * 9, 142, 6, 18, hs(r.range(280, 380) % 360, 60, 60)); box(x - 6, 160, 72, 6, '#6e3b47') } break
        case 'paper': wall('#dfe2d2'); for (let y = 40; y < S; y += 36) { let x = 3; while (x < S - 6) { const w = r.range(4, 9), h = r.range(20, 30); box(x, y - h, w, h, hs(r.range(0, 360), r.range(30, 70), r.range(35, 68))); x += w + .5; if (r.chance(.1)) { for (let e = 0; e < 5; e++) box(x + 2, y - 4 - e * 4, 26, 3, '#fbfaf3'); x += 32 } } shelf(y, '#8c8f86') } break
        case 'fabric': wall('#5e4634'); for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) { const h = r.range(0, 360), s = r.range(25, 70), l = r.range(30, 66); dot(x + 16, y + 16, 15, hs(h, s, l)); dot(x + 16, y + 16, 10, hs(h, s, l + 10)); dot(x + 16, y + 16, 5, hs(h, s, l - 8)); dot(x + 16, y + 16, 2.4, '#e9dcc0') } break
        case 'bakery': wall('#f3dfb8', '#7a4a28'); for (let y = 52; y < S; y += 46) { for (let x = 14; x < S; x += 27) { const t = r.int(0, 2), l = r.range(40, 58); if (t) { dot(x, y - 9, 12, hs(30, 62, l), 9); dot(x - 3, y - 12, 5, hs(36, 70, l + 16), 3) } else { box(x - 11, y - 20, 22, 19, hs(28, 58, l)); dot(x, y - 20, 11, hs(26, 58, l - 6), 6) } } shelf(y, '#b98a55') } break
        case 'workshop': wall('#6f7272', '#4b4e50'); for (let x = 22; x < S; x += 46) { dot(x, 38, 20, '#1d1e20'); dot(x, 38, 11, '#6f7272'); dot(x + 4, 80, 19, '#232426'); dot(x + 4, 80, 10, '#5f6262') } for (let x = 6; x < S - 8; x += 16) { box(x, 122, 11, 22, r.pick(['#d8382c', '#e9b62e', '#2f6db0', '#e8e6de', '#1f7a4a'])); box(x + 3, 116, 5, 6, '#222') } shelf(144, '#8e9396'); for (let q = 0; q < 26; q++) { c.save(); c.translate(r.range(6, 250), r.range(166, 220)); c.rotate(r.range(-.3, .3)); box(0, 0, 4, r.range(18, 34), '#b8bdc0'); c.restore() } blot(c, S, S, 14, ['#1b1a18'], 14, 40, .3); break
        case 'electric': wall('#cfd6dc'); for (let y = 66; y < S; y += 64) { let x = 6; while (x < S - 30) { const t = r.int(0, 2); if (t === 0) { box(x, y - 40, 56, 38, '#16181b'); box(x + 3, y - 37, 50, 31, hs(r.range(190, 260), 50, 42)); x += 62 } else if (t === 1) { c.strokeStyle = '#3f6f9c'; c.lineWidth = 2; for (let e = 5; e < 19; e += 4) { c.beginPath(); c.arc(x + 19, y - 28, e, 0, 7); c.stroke() } box(x + 17, y - 10, 4, 10, '#4a4f55'); x += 42 } else { box(x, y - 46, 32, 46, '#c9a36a'); box(x + 5, y - 34, 22, 14, '#fff8e4'); x += 36 } } shelf(y, '#7d868d') } break
        case 'shoes': wall('#e7dfd2'); for (let y = 32; y < S; y += 30) { for (let x = 6; x < S - 22; x += 26) { const s = hs(r.pick([0, 20, 30, 210, 340, 45]), r.range(20, 70), r.range(18, 62)); for (const o of [0, 11]) { c.fillStyle = s; c.beginPath(); c.moveTo(x + o, y - 14); c.lineTo(x + o + 5, y - 13); c.lineTo(x + o + 10, y - 5); c.lineTo(x + o + 10, y); c.lineTo(x + o, y); c.fill(); box(x + o, y - 1.5, 10, 2, '#f4f1e6') } } box(0, y, S, 3, '#a88d6b') } break
        case 'flowers': wall('#3c5a40'); for (let i = 0; i < 420; i++) { const y = r.range(4, 200), a = r.pick([350, 335, 48, 28, 280, 0]), l = r.range(50, 82); dot(r.range(0, S), y, r.range(3, 8), hs(a, 75, l)); dot(r.range(0, S), y + 5, r.range(2, 6), hs(r.range(90, 130), 45, r.range(20, 40))) } for (let x = 4; x < S; x += 32) box(x, 200, 26, 56, r.pick(['#3b7f9a', '#d8d4c8', '#6d9b4c'])); break
        case 'gold': wall('#7c1420'); box(0, 0, S, 22, '#d8a52c'); for (let q = 0; q < 4; q++) { const x = 8 + q * 62; box(x, 36, 54, 120, '#a71c2c'); for (let y = 48; y < 150; y += 18) for (let e = 0; e < 5; e++) { c.strokeStyle = '#ffd457'; c.lineWidth = 2.4; c.beginPath(); c.arc(x + 9 + e * 9, y, 3.4, 0, 7); c.stroke() } } box(0, 170, S, 6, '#e8c25a'); break
        case 'toys': wall('#f0e2b8'); for (let i = 0; i < 26; i++) { const x = r.range(8, 248), y = r.range(10, 92), R = r.range(8, 16), h = r.pick([0, 48, 130, 210, 310]); dot(x, y, R, hs(h, 80, 54)); dot(x - R * .3, y - R * .3, R * .34, 'rgba(255,255,255,.65)') } for (let y = 150; y < S + 20; y += 48) { for (let x = 5; x < S - 24; x += 30) { const h = r.pick([350, 45, 140, 205, 290]); c.fillStyle = hs(h, 72, 52); c.beginPath(); c.moveTo(x, y - 32); c.lineTo(x + 26, y - 32); c.lineTo(x + 21, y); c.lineTo(x + 5, y); c.fill(); box(x - 1, y - 34, 28, 5, hs(h, 72, 66)) } shelf(y, '#9a7c56') } break
        case 'frames': wall('#d8cbb4'); for (let i = 0; i < 26; i++) { const x = (i % 6) * 43 + 3, y = Math.floor(i / 6) * 50 + 6, h = r.range(28, 44); if (i % 7 === 3) { dot(x + 18, y + 20, 18, '#4a3422'); dot(x + 18, y + 20, 14, '#fbf6e4'); box(x + 17, y + 10, 2, 11, '#222'); box(x + 17, y + 19, 9, 2, '#222'); continue } box(x, y, 37, h, r.pick(['#7a4e26', '#c8a045', '#2f2a26', '#efe9da'])); box(x + 4, y + 4, 29, h - 8, hs(r.range(20, 220), 40, r.range(45, 75))); box(x + 4, y + h * .55, 29, h * .45 - 4, hs(r.range(80, 140), 35, 38)) } break
        default: wall('#8d6540', '#6d4a2c'); for (let x = 0; x < S; x += 32) box(x, 0, 2, 170, 'rgba(40,20,8,.45)'); box(30, 34, 74, 50, '#caa25a'); box(36, 40, 62, 38, '#6d8f7c'); box(140, 26, 90, 66, '#4c3420'); for (let q = 0; q < 12; q++) box(147 + (q % 4) * 20, 34 + Math.floor(q / 4) * 18, 12, 11, '#d9c08a'); box(0, 166, S, 6, '#a77c4d')
      }
      const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(255,240,205,.16)'); g.addColorStop(.75, 'rgba(20,10,5,.12)'); g.addColorStop(1, 'rgba(20,10,5,.5)'); c.fillStyle = g; c.fillRect(0, 0, S, S); c.restore()
    })
    grain(c, S * 5, S * 4, 12)
  })
}
/** Mixed shop shelf for the side walls: jars, tins, boxes and sacks. */
function goods() {
  return canvas(256, 256, (c, w, h) => {
    fill(c, w, h, '#8a7458')
    for (let row = 0; row < 5; row++) {
      const y = (row + 1) * 51; let x = 3
      while (x < w - 10) {
        const t = r.int(0, 3), a = r.pick([4, 24, 42, 98, 150, 205, 335]), s = r.range(35, 75), l = r.range(42, 68), n = r.int(2, 4)
        for (let i = 0; i < n && x < w - 10; i++) {
          if (t === 0) { c.fillStyle = `hsl(${a},${s}%,${l}%)`; c.beginPath(); c.ellipse(x + 8, y - 13, 8, 13, 0, 0, 7); c.fill(); c.fillStyle = '#c9402f'; c.fillRect(x + 3, y - 30, 10, 5); x += 18 }
          else if (t === 1) { c.fillStyle = '#c9ced0'; c.fillRect(x, y - 24, 14, 24); c.fillStyle = `hsl(${a},${s}%,${l}%)`; c.fillRect(x, y - 19, 14, 14); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x + 3, y - 15, 8, 5); x += 16 }
          else if (t === 2) { c.fillStyle = `hsl(${a},${s}%,${l}%)`; c.fillRect(x, y - 34, 26, 34); c.fillStyle = 'rgba(255,250,235,.75)'; c.fillRect(x + 4, y - 26, 18, 11); x += 28 }
          else { c.fillStyle = `hsl(40,${r.range(14, 30)}%,${r.range(66, 82)}%)`; c.beginPath(); c.ellipse(x + 14, y - 12, 15, 13, 0, 0, 7); c.fill(); c.fillStyle = `hsl(${a},45%,45%)`; c.fillRect(x + 7, y - 15, 14, 6); x += 30 }
        }
        x += r.range(2, 8)
      }
      c.fillStyle = '#6d5538'; c.fillRect(0, y, w, 5); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, y + 5, w, 4)
    }
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,235,190,.2)'); g.addColorStop(1, 'rgba(20,10,5,.4)'); c.fillStyle = g; c.fillRect(0, 0, w, h); grain(c, w, h, 14)
  })
}
function glass(lit: boolean) {
  return canvas(128, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w * .4, h); g.addColorStop(0, '#93a9b3'); g.addColorStop(.45, '#4b5b62'); g.addColorStop(1, '#262e31'); c.fillStyle = g; c.fillRect(0, 0, w, h)
    c.fillStyle = lit ? 'rgba(236,222,190,.6)' : 'rgba(205,200,186,.35)'; c.fillRect(0, 0, 30, h); c.fillRect(w - 26, 0, 26, h)
    for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(i * 5, 0, 2, h); c.fillRect(w - i * 5, 0, 2, h) }
    c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(48, 0); c.lineTo(78, 0); c.lineTo(38, h); c.lineTo(8, h); c.fill(); grain(c, w, h, 9)
  })
}
function litMask() {
  return canvas(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 30, 4, 64, 50, 100); g.addColorStop(0, '#ffe2a0'); g.addColorStop(1, '#8a5a24'); c.fillStyle = g; c.fillRect(0, 0, w, h) })
}
type LeafKind = 'broad' | 'fine' | 'pine' | 'apple' | 'bamboo' | 'bloom'
function leaves(kind: LeafKind) {
  return canvas(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    const n = { broad: 330, fine: 620, pine: 420, apple: 260, bamboo: 230, bloom: 420 }[kind]
    for (let i = 0; i < n; i++) {
      const a = r.range(0, 7), R = Math.sqrt(r.next()) * 112 * (1 - .2 * Math.abs(Math.sin(a * 2.5))), x = 128 + Math.cos(a) * R, y = 128 + Math.sin(a) * R, k = i / n
      const L = 20 + k * 27 + r.range(-6, 8) + (1 - y / h) * 10, H = kind === 'pine' ? r.range(120, 142) : r.range(74, 104)
      c.save(); c.translate(x, y); c.rotate(kind === 'pine' ? Math.atan2(y - 128, x - 128) + r.range(-.5, .5) : r.range(0, 7)); c.fillStyle = kind === 'bloom' && r.chance(.72) ? `hsl(${r.range(332, 350)},${r.range(55, 80)}%,${L + 24}%)` : `hsl(${H},${kind === 'pine' ? 30 : 42}%,${L}%)`
      const [a1, b1] = { broad: [13, 6.5], fine: [7, 3.6], pine: [17, 1.7], apple: [11, 6], bamboo: [24, 3], bloom: [8, 5] }[kind]
      c.beginPath(); c.ellipse(0, 0, a1, b1, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,210,.13)'; c.fillRect(-a1 * .8, -.6, a1 * 1.6, 1.2); c.restore()
    }
    if (kind === 'apple') for (let i = 0; i < 9; i++) { const x = r.range(60, 196), y = r.range(70, 206); c.fillStyle = r.pick(['#c22b1e', '#d8482a', '#a9c03c']); c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x - 3, y - 3, 2.6, 0, 7); c.fill() }
  })
}
/** Whole trees painted flat, for the ones far away. Same leaf shapes and colours as the real ones. */
export type TreeKind = 'shade' | 'street' | 'pine' | 'cypress' | 'apple' | 'palm' | 'banana' | 'bamboo' | 'bloom'
/** Order of the painted flat trees on their shared sheet, 3 by 3. */
export const FLAT: TreeKind[] = ['shade', 'street', 'pine', 'cypress', 'apple', 'palm', 'banana', 'bamboo', 'bloom']
function flatTree(k: TreeKind, L: Record<LeafKind, HTMLCanvasElement>) {
  return canvas(128, 160, (c, w, h) => {
    c.clearRect(0, 0, w, h); const trunk = (x0: number, w0: number, x1: number, w1: number, y1: number, s = '#7d7364') => { c.fillStyle = s; c.beginPath(); c.moveTo(x0 - w0, h); c.lineTo(x0 + w0, h); c.lineTo(x1 + w1, y1); c.lineTo(x1 - w1, y1); c.fill() }, puff = (kind: LeafKind, x: number, y: number, s: number) => c.drawImage(L[kind], x - s, y - s, s * 2, s * 2)
    const blade = (x: number, y: number, a: number, len: number, wd: number, droop: number, col: string) => { c.strokeStyle = col; c.lineWidth = wd; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * len * .6, y + Math.sin(a) * len * .8, x + Math.cos(a) * len, y + Math.sin(a) * len * .5 + droop); c.stroke() }
    if (k === 'shade') { trunk(64, 6, 64, 4, 70); for (let i = 0; i < 16; i++) puff('fine', 64 + r.range(-38, 38), 48 + r.range(-26, 26), 27) }
    else if (k === 'street' || k === 'bloom') { trunk(64, 4, 64, 3, 80); for (let i = 0; i < 11; i++) puff(k === 'bloom' ? 'bloom' : 'broad', 64 + r.range(-28, 28), 56 + r.range(-34, 32), 32) }
    else if (k === 'apple') { trunk(64, 5, 64, 4, 100); for (let i = 0; i < 12; i++) puff('apple', 64 + r.range(-36, 36), 68 + r.range(-34, 40), 30) }
    else if (k === 'pine' || k === 'cypress') { trunk(64, 4, 64, 1, 10); for (let i = 0; i < 15; i++) { const t = i / 14, W = (k === 'pine' ? 44 : 20) * (t + .12); for (const s of [-1, 0, 1]) puff('pine', 64 + s * W * .5, 14 + t * (k === 'pine' ? 98 : 134), 7 + W * .42) } }
    else if (k === 'palm') { trunk(58, 4, 64, 2.4, 44); for (let i = 0; i < 13; i++) blade(64, 42, Math.PI + (i / 12) * Math.PI, 56, 7, 26, `hsl(${r.range(80, 100)},45%,${r.range(24, 40)}%)`) }
    else if (k === 'banana') for (let q = 0; q < 3; q++) { const x = 36 + q * 28, y = 78 + r.range(-20, 24); trunk(x, 5, x, 4, y, '#93a25f'); for (let i = 0; i < 7; i++) blade(x, y, Math.PI + (i / 6) * Math.PI, 38, 11, 18, `hsl(${r.range(78, 96)},52%,${r.range(30, 48)}%)`) }
    else for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + r.range(-.5, .5); blade(64 + r.range(-10, 10), h, a, 130, 2.4, 0, '#8d9c55'); puff('bamboo', 64 + Math.cos(a) * r.range(50, 130), h + Math.sin(a) * r.range(60, 130), 19) }
  })
}
export type TexSet = ReturnType<typeof makeTextures>
export function makeTextures() {
  const asphalt = canvas(512, 512, (c, w, h) => {
    fill(c, w, h, '#6a6a6b'); blot(c, w, h, 60, ['#7d7c7a', '#545456', '#606062'], 20, 100, .5)
    for (let i = 0; i < 2; i++) { c.fillStyle = 'rgba(52,52,55,.28)'; c.fillRect(r.range(0, 420), r.range(0, 420), r.range(30, 90), r.range(20, 70)) }
    c.strokeStyle = 'rgba(38,38,40,.5)'; for (let i = 0; i < 12; i++) { let x = r.range(0, w), y = r.range(0, h); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 16; k++) { x += r.range(-14, 14); y += r.range(-4, 16); c.lineTo(x, y) } c.stroke() }
    grain(c, w, h, 20)
  })
  const LEAF = Object.fromEntries((['broad', 'fine', 'pine', 'apple', 'bamboo', 'bloom'] as const).map(k => [k, leaves(k)])) as Record<LeafKind, HTMLCanvasElement>
  return {
    plaster: tex(plaster(.45)), plasterOld: tex(plaster(1)), asphalt: tex(asphalt), boards: new Boards(), rooms: tex(rooms(), false), goods: tex(goods()),
    glass: tex(glass(false)), glassLit: tex(glass(true)), lit: tex(litMask()),
    shutter: tex(canvas(128, 128, (c, w, h) => { fill(c, w, h, '#c9c9c6'); for (let y = 0; y < h; y += 8) { c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, y, w, 2); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, y + 6, w, 2) } blot(c, w, h, 12, ['#7a5a3c', '#8d8a80'], 5, 24, .4); grain(c, w, h, 14) })),
    tile: tex(canvas(256, 256, (c, w, h) => {
      fill(c, w, h, '#7d5443')
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const L = r.range(30, 46), X = x * 16 + (y % 2) * 8; for (const o of [0, -w]) { c.fillStyle = `hsl(${r.range(11, 24)},${r.range(20, 36)}%,${L + 4}%)`; c.fillRect(X + o, y * 16, 15, 16); c.fillStyle = 'rgba(255,220,190,.18)'; c.fillRect(X + o + 3, y * 16, 4, 14); c.fillStyle = 'rgba(20,8,4,.5)'; c.fillRect(X + o, y * 16 + 13, 16, 3) }
      }
      blot(c, w, h, 22, ['#39402c', '#2f2a22', '#6d7a4b'], 10, 44, .5); grain(c, w, h, 18)
    })),
    zinc: tex(canvas(128, 128, (c, w, h) => { for (let x = 0; x < w; x++) { const s = 150 + Math.sin((x / 16) * 6.283) * 46; c.fillStyle = `rgb(${s},${s + 2},${s + 3})`; c.fillRect(x, 0, 1, h) } blot(c, w, h, 24, ['#7b4326', '#8f5a35', '#5d5b55'], 5, 34, .5); grain(c, w, h, 16) })),
    concrete: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#b3aea4'); blot(c, w, h, 46, ['#8e897e', '#cbc6bb', '#777567'], 12, 60, .45); grain(c, w, h, 26) })),
    paving: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#6d655c'); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const o = (y % 2) * 16; for (const k of [0, -w]) { c.fillStyle = r.pick(['#a99c8c', '#b3a595', '#9a8f82', '#b08878', '#a57c6c']); c.fillRect(x * 32 + o + k + 1, y * 16 + 1, 30, 14) } } blot(c, w, h, 26, ['#5d5a4c', '#6c6f4f'], 10, 40, .35); grain(c, w, h, 20) })),
    ground: tex(canvas(512, 512, (c, w, h) => { fill(c, w, h, '#8c8574'); blot(c, w, h, 110, ['#6f7a48', '#7d8a50', '#9a8f7a', '#756a58'], 16, 74, .6); grain(c, w, h, 34) })),
    grass: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#5f8a3a'); blot(c, w, h, 50, ['#7aa648', '#4a722e', '#8fae52'], 10, 46, .5); for (let i = 0; i < 2600; i++) { c.fillStyle = `hsl(${r.range(78, 108)},48%,${r.range(24, 48)}%)`; c.fillRect(r.range(0, w), r.range(0, h), 1.3, r.range(2, 6)) } })),
    wood: tex(canvas(128, 128, (c, w, h) => { fill(c, w, h, '#a5794f'); for (let x = 0; x < 4; x++) { c.fillStyle = `rgba(${r.pick(['60,34,16', '210,160,110'])},.2)`; c.fillRect(x * 32, 0, 32, h); c.fillStyle = 'rgba(30,16,8,.6)'; c.fillRect(x * 32, 0, 2, h) } for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(50,26,12,.24)'; c.fillRect(r.range(0, w), r.range(0, h), 1, r.range(10, 50)) } grain(c, w, h, 14) })),
    louver: tex(canvas(64, 128, (c, w, h) => { fill(c, w, h, '#b9a285'); for (let y = 6; y < h - 6; y += 9) { c.fillStyle = 'rgba(25,14,8,.62)'; c.fillRect(6, y, w - 12, 4); c.fillStyle = 'rgba(255,240,215,.4)'; c.fillRect(6, y + 4, w - 12, 2) } c.fillStyle = 'rgba(25,14,8,.6)'; c.fillRect(w / 2 - 1, 0, 2, h) })),
    roster: tex(canvas(128, 128, (c, w, h) => { fill(c, w, h, '#d8cfbf'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = '#2f2a25'; c.beginPath(); c.moveTo(x * 32 + 16, y * 32 + 4); c.lineTo(x * 32 + 28, y * 32 + 16); c.lineTo(x * 32 + 16, y * 32 + 28); c.lineTo(x * 32 + 4, y * 32 + 16); c.fill(); c.fillStyle = '#c3b8a6'; c.fillRect(x * 32 + 14, y * 32 + 4, 4, 24) } grain(c, w, h, 12) })),
    tarp: tex(canvas(128, 64, (c, w, h) => { fill(c, w, h, '#f1ede2'); c.fillStyle = '#7d7d7d'; for (let i = 0; i < 4; i++) c.fillRect(i * 32, 0, 16, h); blot(c, w, h, 8, ['#8f8570'], 5, 22, .3); grain(c, w, h, 10) })),
    bark: tex(canvas(64, 128, (c, w, h) => { fill(c, w, h, '#8a8072'); for (let i = 0; i < 130; i++) { c.fillStyle = r.pick(['rgba(40,28,18,.5)', 'rgba(170,150,125,.35)', 'rgba(95,110,70,.3)']); c.fillRect(r.range(0, w), r.range(0, h), r.range(1, 4), r.range(6, 32)) } })),
    // cheap houses far out: four wall bays side by side (window, door, blank, shutters), each 4 m wide and one floor high
    far: tex(canvas(512, 128, (c, w, h) => {
      fill(c, w, h, '#f1eee7'); const pane = (x: number, y: number, a: number, b: number) => { c.fillStyle = '#fbf8f1'; c.fillRect(x - 4, y - 4, a + 8, b + 8); c.fillStyle = '#4a5a64'; c.fillRect(x, y, a, b); c.fillStyle = 'rgba(190,215,225,.35)'; c.fillRect(x, y, a, b * .4); c.fillStyle = '#fbf8f1'; for (let q = 1; q < Math.round(a / 16); q++) c.fillRect(x + (a * q) / Math.round(a / 16) - 1.5, y, 3, b); c.fillStyle = 'rgba(60,55,45,.3)'; c.fillRect(x - 6, y + b + 4, a + 12, 3) }
      pane(40, 40, 50, 42); c.fillStyle = '#6b4a34'; c.fillRect(154, 40, 30, 82); c.fillStyle = '#573a28'; c.fillRect(159, 48, 20, 28); c.fillRect(159, 84, 20, 30); pane(206, 44, 30, 38); c.fillStyle = '#8a8272'; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) c.fillRect(300 + x * 12, 22 + y * 9, 8, 5)
      c.fillStyle = '#fbf8f1'; c.fillRect(416, 36, 64, 50); for (let e = 0; e < 2; e++) { c.fillStyle = '#7d6a52'; c.fillRect(420 + e * 29, 40, 27, 42); for (let y = 44; y < 80; y += 6) { c.fillStyle = 'rgba(30,20,10,.45)'; c.fillRect(422 + e * 29, y, 23, 3) } }
      const g = c.createLinearGradient(0, h, 0, 84); g.addColorStop(0, 'rgba(96,88,66,.5)'); g.addColorStop(1, 'rgba(96,88,66,0)'); c.fillStyle = g; c.fillRect(0, 84, w, 44); grain(c, w, h, 12)
    })),
    farLit: tex(canvas(512, 128, (c, w, h) => { fill(c, w, h, '#000'); c.fillStyle = '#ffc877'; c.fillRect(40, 40, 50, 42); c.fillRect(206, 44, 30, 38) })),
    // the school wall: hills, orchards, kites and children, in big simple shapes
    mural: tex(canvas(2048, 160, (c, w, h) => {
      fill(c, w, h, '#a8dcec'); const hill = (col: string, y: number, a: number, f: number, o: number) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, y - Math.sin((x / w) * 6.2832 * f + o) * a - Math.sin((x / w) * 6.2832 * (f + 3) + o * 2) * a * .3); c.lineTo(w, h); c.fill() }
      hill('#6fb8a8', 74, 34, 3, 0); hill('#5aa05a', 100, 18, 5, 2); hill('#8cc152', 124, 10, 4, 1); c.fillStyle = '#ffd34a'; c.beginPath(); c.arc(210, 44, 26, 0, 7); c.fill(); c.strokeStyle = '#ffd34a'; c.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = i * .5236; c.beginPath(); c.moveTo(210 + Math.cos(a) * 32, 44 + Math.sin(a) * 32); c.lineTo(210 + Math.cos(a) * 42, 44 + Math.sin(a) * 42); c.stroke() }
      for (const x of [420, 1130, 1700]) { c.fillStyle = '#fbfdfc'; for (const [a, b, q] of [[0, 0, 17], [20, -7, 21], [42, 1, 16]]) { c.beginPath(); c.arc(x + a, 34 + b, q, 0, 7); c.fill() } }
      for (let i = 0; i < 11; i++) { const x = 60 + i * 186 + (i % 3) * 14; c.fillStyle = '#7a4a2a'; c.fillRect(x - 4, 92, 8, 44); c.fillStyle = i % 2 ? '#2f8a4a' : '#3f9f4a'; for (const [a, b] of [[-14, 0], [14, 0], [0, -15], [0, 6]]) { c.beginPath(); c.arc(x + a, 82 + b, 18, 0, 7); c.fill() } c.fillStyle = '#e23b2c'; for (const [a, b] of [[-16, -2], [6, -16], [15, 6], [-3, 8]]) { c.beginPath(); c.arc(x + a, 82 + b, 5, 0, 7); c.fill() } }
      for (let i = 0; i < 22; i++) { const x = 120 + i * 88 + (i % 2) * 10, col = ['#e8413a', '#f5b82e', '#2f6fc0', '#e06fae', '#f07a2a', '#7a4fb0'][i % 6], y = 112; c.strokeStyle = '#8a5a3a'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 20, y + 4 + (i % 3) * 4); c.lineTo(x, y + 12); c.lineTo(x + 20, y + 2 + ((i + 1) % 3) * 4); c.moveTo(x - 5, y + 28); c.lineTo(x - 7, y + 44); c.moveTo(x + 5, y + 28); c.lineTo(x + 7, y + 44); c.stroke(); c.fillStyle = col; c.beginPath(); c.moveTo(x - 7, y + 4); c.lineTo(x + 7, y + 4); c.lineTo(x + 12, y + 31); c.lineTo(x - 12, y + 31); c.fill(); c.fillStyle = '#b9825a'; c.beginPath(); c.arc(x, y - 5, 9, 0, 7); c.fill(); c.fillStyle = i % 3 ? '#2a1c16' : '#f4f1ea'; c.beginPath(); c.arc(x, y - 7, 9.5, 3.1, 6.3); c.fill() }
      for (const [x, y, col] of [[560, 30, '#e8413a'], [880, 42, '#f07a2a'], [1420, 28, '#7a4fb0'], [1900, 40, '#e06fae']] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 20); c.lineTo(x + 15, y); c.lineTo(x, y + 22); c.lineTo(x - 15, y); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 22); c.quadraticCurveTo(x + 18, y + 40, x - 4, y + 62); c.stroke() }
      blot(c, w, h, 26, ['#8a8468', '#c9c3ae'], 8, 40, .22); grain(c, w, h, 14)
    })),
    // town ground covers
    slab: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#aaa69c'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = r.pick(['#b4b0a6', '#a8a498', '#bcb8ad', '#9f9b90']); c.fillRect(x * 64 + 1, y * 64 + 1, 62, 62) } blot(c, w, h, 30, ['#6c6a5c', '#8a8c70', '#cfcbc0'], 10, 48, .35); grain(c, w, h, 22) })),
    ceramic: tex(canvas(128, 128, (c, w, h) => { fill(c, w, h, '#a9a39a'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = r.pick(['#f1ede4', '#e8e3d8', '#ece7dd']); c.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x * 32 + 3, y * 32 + 3, 12, 4) } grain(c, w, h, 9) })),
    stone: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#4a4740'); for (let y = 0; y < 8; y++) for (let x = 0; x < 7; x++) { const X = (x + (y % 2) * .5) * 36.57 + r.range(-3, 3), Y = y * 32 + 16 + r.range(-3, 3), l = r.range(38, 62), a = r.range(14, 19), b = r.range(12, 16), t = r.range(-.5, .5); for (const o of [0, -w]) { c.fillStyle = `hsl(${r.range(25, 60)},${r.range(3, 12)}%,${l}%)`; c.beginPath(); c.ellipse(X + o, Y, a, b, t, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.ellipse(X + o - 4, Y - 4, a * .5, b * .4, t, 0, 7); c.fill() } } blot(c, w, h, 16, ['#55683a'], 8, 30, .35); grain(c, w, h, 22) })),
    brick: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#a89a86'); for (let y = 0; y < 16; y++) for (let x = 0; x < 9; x++) { const X = x * 32 - (y % 2) * 16; c.fillStyle = `hsl(${r.range(10, 20)},${r.range(34, 52)}%,${r.range(36, 52)}%)`; c.fillRect(X + 1, y * 16 + 1, 29, 13); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(X + 1, y * 16 + 11, 29, 3) } grain(c, w, h, 24) })),
    weave: tex(canvas(128, 128, (c, w, h) => { fill(c, w, h, '#8d7044'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const up = (x + y) % 2; c.fillStyle = `hsl(${r.range(34, 42)},${r.range(30, 46)}%,${r.range(48, 66)}%)`; c.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); c.fillStyle = 'rgba(60,36,12,.35)'; for (let q = 0; q < 3; q++) up ? c.fillRect(x * 16 + 4 + q * 4, y * 16 + 1, 1, 14) : c.fillRect(x * 16 + 1, y * 16 + 4 + q * 4, 14, 1) } grain(c, w, h, 14) })),
    rows: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#5b4432'); blot(c, w, h, 40, ['#46331f', '#74573c'], 8, 30, .5); for (let y = 0; y < 4; y++) { const g = c.createLinearGradient(0, y * 64, 0, y * 64 + 64); g.addColorStop(0, 'rgba(20,12,6,.55)'); g.addColorStop(.5, 'rgba(255,220,170,.14)'); g.addColorStop(1, 'rgba(20,12,6,.55)'); c.fillStyle = g; c.fillRect(0, y * 64, w, 64) } grain(c, w, h, 30) })),
    paddy: tex(canvas(256, 256, (c, w, h) => { fill(c, w, h, '#7d8f56'); blot(c, w, h, 30, ['#8fa45c', '#6a7f4a'], 14, 50, .5); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) for (let q = 0; q < 7; q++) { c.strokeStyle = `hsl(${r.range(72, 98)},${r.range(42, 62)}%,${r.range(34, 62)}%)`; c.lineWidth = 1.4; const X = x * 16 + 8 + r.range(-2, 2), Y = y * 16 + 13; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + r.range(-6, 6), Y - r.range(6, 13)); c.stroke() } grain(c, w, h, 14) })),
    ripple: tex(canvas(128, 128, (c, w, h) => { fill(c, w, h, '#7f9a9a'); blot(c, w, h, 26, ['#a9bfbc', '#5b7674', '#93a98f'], 6, 34, .5) })),
    leafy: tex(LEAF.broad, false), leaf: Object.fromEntries(Object.entries(LEAF).map(([k, c]) => [k, tex(c, false)])) as Record<LeafKind, THREE.CanvasTexture>,
    flatTrees: tex(canvas(384, 480, (c, w, h) => { c.clearRect(0, 0, w, h); FLAT.forEach((k, i) => c.drawImage(flatTree(k, LEAF), (i % 3) * 128, Math.floor(i / 3) * 160)) }), false),
  }
}
export { grain, blot, fill }
