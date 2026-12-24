import { SPOTS } from '../region/templat'
import type { Ride } from './types'
import type { WeaponId } from './weapons'

/* ------------------------------------------------------------------ *
 *  ADMIN. For the maker of the game only: a panel on the \ key. It is *
 *  not in the list of keys, in no hint and in no help page. Leave it  *
 *  that way. Money, weapons and the place you jump to are saved like  *
 *  everything else; flying, weather tricks and being safe are not.    *
 * ------------------------------------------------------------------ */

type Spot = { x: number; z: number; a: number }
type XZ = { x: number; z: number }
export type AdminHost = {
  canvas: HTMLCanvasElement
  cam: { position: { x: number; y: number; z: number } }
  /** Where the camera looks: heading and pitch, as in the camera rig. */ rig: { yaw: number; pitch: number }
  sky: { time: number; rain: number; rainTarget: number; mistUp: number }
  /** The free camera of the game loop. */ free: { get(): boolean; set(on: boolean): void }
  /** Everything stops and the player stands (or their vehicle) there. */ put(at: Spot): void
  you(): XZ; ground(x: number, z: number): number; placeName(x: number, z: number): string
  roads(): readonly { name: string; p: readonly (readonly [number, number])[] }[]
  /** The flag on the big map. */ mark(): XZ | null
  /** The hour made a jump: other people are out now. */ hour(): void
  state: { heal(n: number): void; earn(n: number, why?: string): void; give(id: WeaponId): unknown; addRounds(n: number): number; choose(id: WeaponId): boolean; d: { energy: number } }
  law: { level(): number; report(n: 1 | 2 | 3 | 4): void; reset(): void }
  rides: { all: Ride[]; put(r: Ride, at: Spot): void }; driving(): Ride | null
  /** False on a menu page or behind the title. */ awake(): boolean
}
type Btn = { name: string; run: () => void; on?: () => boolean }
type Row = { head: string; does: Btn[] }

const HOURS: [string, number][] = [['Subuh', 4.6], ['Pagi', 7.2], ['Siang', 12], ['Sore', 17.2], ['Malam', 21]]
const FLY: [string, number][] = [['Pelan', 1], ['Cepat', 4], ['Kilat', 14]]
const ARMS: [string, WeaponId][] = [['Pistol', 'pistol'], ['Golok', 'golok'], ['Pisau', 'knife'], ['Pemukul', 'bat'], ['Balok', 'beam'], ['Pipa', 'pipe'], ['Kunci', 'wrench'], ['Petasan', 'petasan']]
/** Places all over the map. The nearest road decides where exactly. */
const PLACES: [string, number, number][] = [
  ['Alun-alun', -14, 42], ['Bank Arga', -236, -46], ['Jalan Bromocorah', -90, -166], ['Rumah sakit', -244, 60], ['Pasar', 950, 150], ['Balai kota', -960, 20], ['Jembatan Berantas', -238, -600], ['Jalan Kembang', 190, -1450],
  ['Oleh-oleh', 420, 760], ['Nduwur', 100, -2800], ['Pucuk Adem', 0, -4050], ['Gerbang Ngisor', 3500, 2600], ['Tanjakan Mantol', -3100, -60], ['Wetan Kali', 2000, -550], ['Kidul', 300, 1650],
  ['Ujung barat', -4560, -600], ['Ujung utara', 600, -4800], ['Ujung timur', 4760, 20], ['Ujung tenggara', 4800, 3040],
]
const CSS = `#ad{position:fixed;z-index:6;left:18px;top:84px;width:318px;max-height:calc(100vh - 250px);overflow:auto;padding:10px 12px 12px;font:600 14px/1.3 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0;background:#0b2a24f0;border-radius:8px;box-shadow:0 0 0 2px #ffd25e;scrollbar-width:thin}
#ad h3{margin:9px 0 4px;font:inherit;font-size:12px;color:#ffd25e}#ad h3:first-child{margin-top:0}#ad div{display:flex;flex-wrap:wrap;gap:4px}
#ad button{padding:4px 9px 5px;font:inherit;color:inherit;background:#14604a;border:0;border-radius:5px;cursor:pointer}#ad button:hover{background:#1d7d61}#ad button:active{transform:translateY(1px)}#ad button.on{color:#1d3a33;background:#ffd25e}
#ad button:focus-visible{outline:2px solid #fffaf0;outline-offset:1px}#ad input{flex:1;min-width:0;accent-color:#ffd25e}#ad p{margin:9px 0 0;font-size:12px;font-weight:400;color:#dcebe2;user-select:text}.cm-open #ad{display:none}.big #ad{width:380px;font-size:17px}.big #ad h3,.big #ad p{font-size:15px}`

export class Admin {
  /** The panel hangs on the screen, with a free mouse. */ open = false
  /** Flying through walls. The town lives around the camera meanwhile. */ clip = false
  /** Nothing hurts and nobody gets tired. */ god = false
  private box = document.createElement('section'); private info = document.createElement('p'); private slide = document.createElement('input'); private btns: [HTMLButtonElement, Btn][] = []
  private fast = 1; private hold: number | null = null; private lawless = false; private down = new Set<string>(); private t = 0; private said = 0

  constructor(private h: AdminHost) {
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); this.box.id = 'ad'; this.box.hidden = true
    const S = h.sky, rows: Row[] = [
      { head: 'Gerak', does: [{ name: 'Tembus tembok', run: () => this.fly(!this.clip), on: () => this.clip }, ...FLY.map(([name, v]): Btn => ({ name, run: () => (this.fast = v), on: () => this.fast === v }))] },
      { head: 'Jam', does: [...HOURS.map(([name, v]): Btn => ({ name, run: () => this.clock(v) })), { name: 'Waktu berhenti', run: () => (this.hold = this.hold === null ? S.time : null), on: () => this.hold !== null }] },
      { head: 'Cuaca', does: ([['Cerah', 0, 0], ['Gerimis', .35, 0], ['Hujan deras', 1, 0], ['Kabut', 0, 1]] as const).map(([name, r, m]): Btn => ({ name, run: () => { S.rain = S.rainTarget = r; S.mistUp = m }, on: () => S.rainTarget === r && S.mistUp === m })) },
      { head: 'Badan', does: [{ name: 'Kebal', run: () => (this.god = !this.god), on: () => this.god }, { name: 'Sembuh', run: () => this.well() }, { name: 'Uang 100 ribu', run: () => h.state.earn(100000) }] },
      { head: 'Senjata', does: ARMS.map(([name, id]): Btn => ({ name, run: () => { h.state.give(id); if (id === 'pistol') h.state.addRounds(60); h.state.choose(id) } })) },
      { head: 'Polisi', does: [{ name: 'Bersih', run: () => h.law.reset() }, ...([1, 2, 3, 4] as const).map((n): Btn => ({ name: `Dicari ${n}`, run: () => { this.lawless = false; h.law.report(n) }, on: () => h.law.level() === n })), { name: 'Polisi libur', run: () => (this.lawless = !this.lawless), on: () => this.lawless }] },
      { head: 'Kendaraan', does: [{ name: 'Motor ke sini', run: () => this.bring('scooter') }, { name: 'Mobil ke sini', run: () => this.bring('car') }] },
      { head: 'Pergi ke', does: [...(SPOTS.length ? SPOTS.map(([name, x, z, a]): Btn => ({ name, run: () => this.h.put({ x, z, a }) })) : PLACES.map(([name, x, z]): Btn => ({ name, run: () => this.go(x, z, 900) }))), { name: 'Tanda di peta', run: () => { const m = h.mark(); if (m) this.go(m.x, m.z); else this.say('Belum ada tanda. Buka peta (M), klik satu tempat.') } }] },
    ]
    for (const r of rows) {
      const t = document.createElement('h3'), d = document.createElement('div'); t.textContent = r.head; for (const b of r.does) { const e = document.createElement('button'); e.type = 'button'; e.textContent = b.name; e.addEventListener('click', () => { b.run(); e.blur(); this.show() }); d.append(e); this.btns.push([e, b]) } this.box.append(t, d)
      if (r.head === 'Jam') { const s = this.slide, w = document.createElement('div'); s.type = 'range'; s.min = '0'; s.max = '23.9'; s.step = '.1'; s.setAttribute('aria-label', 'Jam'); s.addEventListener('input', () => { S.time = +s.value; if (this.hold !== null) this.hold = S.time }); s.addEventListener('change', () => { h.hour(); s.blur() }); w.style.marginTop = '6px'; w.append(s); this.box.append(w) }
    }
    const c = document.createElement('div'), copy = document.createElement('button'); copy.type = 'button'; copy.textContent = 'Salin posisi'; copy.addEventListener('click', () => { const s = this.where(); copy.blur(); void navigator.clipboard?.writeText(s).then(() => this.say('Sudah disalin.'), () => this.say(s)) }); c.style.marginTop = '9px'; c.append(copy); this.box.append(this.info, c); document.body.append(this.box)
    // nothing that happens on the panel reaches the game behind it
    for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel', 'click', 'contextmenu'] as const) this.box.addEventListener(t, e => e.stopPropagation())
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; this.down.add(e.code); if (e.code !== 'Backslash' && !(e.code === 'IntlBackslash' && e.key === '\\')) return; if (!this.open && !h.awake()) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.toggle() }, true)
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => this.down.clear()); h.canvas.addEventListener('pointerdown', () => { if (this.open) this.toggle() }, true)
  }

  toggle(on = !this.open) { this.open = on; this.box.hidden = !on; if (on) { if (document.pointerLockElement) document.exitPointerLock(); this.show() } }
  /** Off by itself: a new game, a load, the hospital. */
  calm() { this.clip = false; this.h.free.set(false) }

  /** The one way in and out of flying: whoever stops, stands on the ground right under the camera. */
  fly(on: boolean) { if (on === this.clip) return; const { cam, rig, free } = this.h; this.clip = on; free.set(on); if (!on) this.h.put({ x: cam.position.x, z: cam.position.z, a: rig.yaw + Math.PI }) }
  /** On the nearest road, looking along it. */
  go(x: number, z: number, far = 60) {
    let best = 1e9, at: Spot = { x, z, a: 0 }; for (const r of this.h.roads()) for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; if (!L) continue; const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / L)), X = ax + dx * t, Z = az + dz * t, d = Math.hypot(x - X, z - Z); if (d < best) { best = d; at = { x: X, z: Z, a: Math.atan2(dx, dz) } } }
    if (best > far) at = { x, z, a: this.h.rig.yaw + Math.PI }; if (this.clip) { this.clip = false; this.h.free.set(false) } this.h.put(at)
  }
  private clock(v: number) { this.h.sky.time = v; if (this.hold !== null) this.hold = v; this.h.hour() }
  private well() { this.h.state.heal(100); this.h.state.d.energy = 100 }
  /** The own car, or a scooter that nobody sits on. It comes to stand in front of the player and starts for them. */
  private bring(kind: 'car' | 'scooter') {
    if (this.clip) this.fly(false); if (this.h.driving()) { this.say('Turun dulu.'); return } const y = this.h.you(), d = (r: Ride) => Math.hypot(r.x - y.x, r.z - y.z), l = this.h.rides.all.filter(r => r.kind === kind && !r.driver); const own = l.find(r => r.owner === 'player'), r = own ?? l.filter(q => d(q) > 25).sort((p, q) => d(p) - d(q))[0] ?? l[0]; if (!r) { this.say('Tidak ada yang kosong.'); return }
    const a = this.h.rig.yaw + Math.PI, f = kind === 'car' ? 2.5 : 1.35; r.owner = 'player'; this.h.rides.put(r, { x: y.x + Math.sin(a) * f, z: y.z + Math.cos(a) * f, a: a + Math.PI / 2 })
  }
  private where() { const p = this.clip ? this.h.cam.position : this.h.you(); return `${Math.round(p.x)}, ${Math.round(p.z)}  ${this.h.placeName(p.x, p.z)}` }
  private say(s: string) { this.info.textContent = s; this.said = 2.6 }
  private show() { for (const [e, b] of this.btns) if (b.on) { const on = b.on(); e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)) } if (document.activeElement !== this.slide) this.slide.value = String(((this.h.sky.time % 24) + 24) % 24); if (this.said <= 0) this.info.textContent = this.where() }

  /** While flying, the town lives where the camera is: `p` is the place the game takes for the player's. */
  carry(p: XZ) { if (this.clip) { p.x = this.h.cam.position.x; p.z = this.h.cam.position.z } }
  /** Right after the camera has moved. `f` and `s`: how much forward and sideways, `v`: metres the loop has already flown. */
  update(dt: number, f: number, s: number, v: number) {
    if (this.clip && !this.h.free.get()) this.clip = false
    if (this.clip) { const c = this.h.cam.position, { yaw, pitch } = this.h.rig, w = v * (this.fast - 1), up = (+this.down.has('Space') - +this.down.has('KeyC')) * v * this.fast; c.x += (-Math.sin(yaw) * Math.cos(pitch) * f + Math.cos(yaw) * s) * w; c.z += (-Math.cos(yaw) * Math.cos(pitch) * f - Math.sin(yaw) * s) * w; c.y += -Math.sin(pitch) * f * w + up; const g = this.h.ground(c.x, c.z) + .4; if (c.y < g) c.y = g }
    if (this.hold !== null) this.h.sky.time = this.hold
    if (this.god || this.clip) this.well(); if ((this.lawless || this.clip) && this.h.law.level()) this.h.law.reset()
    this.said -= dt; if (this.open && (this.t -= dt) < 0) { this.t = .25; this.show() }
  }
  /** Damage counts for nothing now. */ get safe() { return this.god || this.clip }
}
