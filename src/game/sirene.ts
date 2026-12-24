import * as THREE from 'three'
import { LAMPU } from '../dinas-bodi'
import { DINAS, type Suara } from '../dinas-data'
import { MOTOR } from '../dinas-motor'
import type { Ride } from './types'
/* ------------------------------------------------------------------ *
 *  SIREN AND FLASHING LAMPS of whatever the player drives. The horn   *
 *  key: a tap is the horn, holding it switches the siren on or off.   *
 *  Whoever drives nearby hears it and makes room, see traffic.ts.     *
 * ------------------------------------------------------------------ */
const { sin, cos } = Math, HOLD = .4
/** What kind of vehicle is this? The patrols of police.ts are ordinary models in our paint, and are known by their name. */
const jenis = (r: Ride) => r.dinas ?? (r.name === 'Mobil Reksa' ? 'reksa-mobil' : r.name === 'Motor Reksa' ? 'reksa-motor' : '')
/** Frequency of each siren at this moment, 0 = silent for a moment. All three are tunes of our own. */
const LAGU: Record<Suara, (t: number) => number> = {
  ambulans: t => { const q = (t % 1.5) / 1.5; return q < .5 ? 640 + 560 * q * 2 : 1200 - 560 * (q - .5) * 2 },
  damkar: t => { const q = t % 4.2; return q < 3.2 ? 330 + 420 * sin((q / 3.2) * Math.PI) : q < 3.65 ? 523 : 392 },
  reksa: t => { const q = t % 1.5; return q < .22 ? 988 : q < .44 ? 880 : q < .8 ? 740 : 0 },
}
const boxes = (l: number[][]) => { const p: number[] = [], n: number[] = []; for (const [x, y, z, w, h, d] of l) { const g = new THREE.BoxGeometry(w * 1.05, h * 1.08, d * 1.1).translate(x, y, z).toNonIndexed(); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); g.dispose() } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return o }
/** The two posts at the back of the scooter. */
const TIANG = { a: [[.21, 1.49, -.84, .08, .1, .08]], b: [[-.21, 1.49, -.84, .08, .1, .08]], ca: '#ffae3a', cb: '#f4f7ff' }
type Lampu = { g: THREE.Group; a: THREE.Mesh; b: THREE.Mesh; ca: THREE.Color; cb: THREE.Color; y: number }

export class Sirene {
  /** the vehicle that sounds it, for traffic.ts */ on: { x: number; z: number; a: number; by: Ride } | null = null
  private t = 0; private held = 0; private done = false; private lamps = new Map<string, Lampu>(); private now: Lampu | null = null; private glow: THREE.Mesh; private shine: THREE.MeshBasicMaterial; private s: { a: OscillatorNode; b: OscillatorNode; g: GainNode } | null = null
  constructor(private scene: THREE.Object3D, private snd: { c?: AudioContext; muted: boolean; volume: number }) {
    const e = document.createElement('canvas'); e.width = e.height = 64; const c = e.getContext('2d')!, g = c.createRadialGradient(32, 32, 3, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#777'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64)
    this.shine = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(e), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.glow = new THREE.Mesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), this.shine); this.glow.renderOrder = 2
  }
  /** Does this one have a siren? */
  static of(r: Ride | null): Suara | undefined { const j = r ? jenis(r) : ''; return DINAS[j]?.sirene ?? MOTOR[j]?.sirene }
  /** What the horn key does, for the line at the bottom of the screen. */
  hint(r: Ride) { return !Sirene.of(r) ? 'klakson' : this.on ? 'klakson, tahan: matikan sirene' : 'klakson, tahan: sirene' }
  private make(r: Ride): Lampu {
    const j = jenis(r); let l = this.lamps.get(j); if (l) return l; const k = r.car ? LAMPU[j](r.car.m.spec) : TIANG, mesh = (b: number[][]) => new THREE.Mesh(boxes(b), new THREE.MeshBasicMaterial()), a = mesh(k.a), b = mesh(k.b), g = new THREE.Group(); g.add(a, b); l = { g, a, b, ca: new THREE.Color(k.ca), cb: new THREE.Color(k.cb), y: k.a[0][1] }; this.lamps.set(j, l); return l
  }
  /** `r`: what the player drives, `held`: the horn key is down. */
  update(dt: number, r: Ride | null, held: boolean, night: number) {
    const kind = Sirene.of(r); if (!held) { this.held = 0; this.done = false } else if (kind && !this.done && (this.held += dt) > HOLD) { this.done = true; if (this.on) this.off(); else { this.on = { x: r!.x, z: r!.z, a: r!.heading, by: r! }; this.t = 0; this.now = this.make(r!); r!.g.add(this.now.g); this.scene.add(this.glow) } }
    if (this.on && (this.on.by !== r || !kind)) this.off(); this.t += dt; if (this.on && r) {
      const o = this.on, l = this.now!, q = (this.t * 1.7) % 1, left = q < .5, lit = (q * 2) % 1 < .3 || ((q * 2) % 1 > .42 && (q * 2) % 1 < .72), A = left && lit ? 1 : 0, B = !left && lit ? 1 : 0; o.x = r.x; o.z = r.z; o.a = r.heading
      ;(l.a.material as THREE.MeshBasicMaterial).color.copy(l.ca).multiplyScalar(A ? 2.6 : .16); (l.b.material as THREE.MeshBasicMaterial).color.copy(l.cb).multiplyScalar(B ? 2.6 : .16); const G = this.glow; G.visible = night > .12 && A + B > 0; if (G.visible) { const e = left ? 1.4 : -1.4; G.position.copy(r.g.position); G.position.y += .07; G.quaternion.copy(r.g.quaternion); G.position.x += cos(r.heading) * e; G.position.z -= sin(r.heading) * e; this.shine.color.copy(A ? l.ca : l.cb).multiplyScalar(.24 * night) }
    }
    this.sound(kind); return this.on
  }
  off() { this.on = null; this.now?.g.removeFromParent(); this.now = null; this.glow.removeFromParent() }
  private sound(k?: Suara) {
    const c = this.snd.c; if (!c || (!this.on && !this.s)) return; if (!this.s) { const a = c.createOscillator(), b = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), h = c.createGain(); a.type = 'triangle'; b.type = 'square'; h.gain.value = .22; f.type = 'lowpass'; f.frequency.value = 2300; g.gain.value = 0; a.connect(f); b.connect(h).connect(f); f.connect(g).connect(c.destination); a.start(); b.start(); this.s = { a, b, g } }
    const S = this.s, t = c.currentTime, n = this.on && k ? LAGU[k](this.t) : 0; if (n) { S.a.frequency.setTargetAtTime(n, t, .012); S.b.frequency.setTargetAtTime(n * 1.004, t, .012) } S.g.gain.setTargetAtTime(n && !this.snd.muted ? this.snd.volume * .06 : 0, t, .02)
  }
}
