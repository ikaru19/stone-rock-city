import { HALF } from './land'
import type { Region } from './region'
/**
 * A dark cloth in front of the picture, for the two moments when the land needs it: somebody is put down far away and the squares there are not drawn yet,
 * and somebody drives out of the world. The world has no wall: at its edge you are turned round, and told why.
 */
export class Veil {
  private el = document.createElement('div'); private text = document.createElement('p'); private t = 0; /** for how long nothing has been missing */ private calm = 0; private step: '' | 'wait' | 'close' | 'open' = ''; private warned = false; /** what is told at the edge, by exit */ note: (s: string) => void = () => {}
  /** Nobody can do anything while it hangs. */ get on() { return this.step === 'wait' || this.step === 'close' }
  /** Others who need a moment before the picture is complete: it waits for them too. `t`: the seconds it has hung. */ also: (t: number) => boolean = () => true
  constructor(private R: Region) {
    const css = document.createElement('style'); css.textContent = '#tirai{position:fixed;inset:0;z-index:4;background:#0b1f1a;opacity:0;pointer-events:none;transition:opacity .35s;display:grid;place-items:center}#tirai.on{opacity:1}#tirai p{color:#fffaf0;font:600 22px "Trebuchet MS",Verdana,sans-serif;letter-spacing:.01em;margin:0;text-align:center;padding:0 24px}@media (prefers-reduced-motion:reduce){#tirai{transition:none}}'
    document.head.append(css); this.el.id = 'tirai'; this.el.setAttribute('role', 'status'); this.el.append(this.text); document.body.append(this.el)
  }
  private show(s: string) { this.text.textContent = s; this.el.classList.add('on') }
  /** Put down here: hangs only if something is missing, or for a moment after a long jump, until everybody in the street is where they belong. */
  arrive(x: number, z: number, far = false) { if (!far && this.R.settled(x, z) && this.also(0)) return; this.step = 'wait'; this.t = this.calm = 0; this.show('') }
  /** `turn` puts the player and whatever they ride back on the road, facing home. */
  update(dt: number, x: number, z: number, turn: (at: { x: number; z: number; a: number }) => void, film = false) {
    if (film) { if (this.step) { this.step = ''; this.el.classList.remove('on') } return } this.t += dt; if (this.step === 'wait') { this.calm = this.R.settled(x, z) && this.also(this.t) ? this.calm + dt : 0; if (this.calm > .35 || this.t > 9) { this.step = 'open'; this.el.classList.remove('on') } else if (this.t > 2.2 && !this.text.textContent) this.text.textContent = 'Sebentar, kabutnya turun.'; return }
    const out = this.R.edge(x, z); if (this.step === 'close') { if (this.t > .42) { turn(this.home(x, z)); this.step = 'open'; this.t = 0; this.arrive(x, z); if (this.step === 'open') this.el.classList.remove('on') } return }
    if (out > 38) { this.step = 'close'; this.t = 0; this.show('Kamu belum pamit.') } else if (out > 0 && !this.warned) { this.warned = true; this.note(this.reason(x, z)) } else if (!out) this.warned = false
  }
  private reason(x: number, z: number) { const r = this.R.land.road(x, z), id = r.d < 12 ? r.r?.id : ''; return id === 'mantol' || id === 'pujon' ? 'Di depan ada pemeriksaan. Yang diperiksa kamera TV-nya dulu.' : id === 'raya-kota-besar' || id === 'kota-besar' ? 'Jalan tolnya belum jadi. Yang sudah jadi baru spanduknya.' : id === 'wetan-kali' || id === 'hatta' ? 'Garis jalannya habis di sini. Catnya juga.' : id === 'pucuk-adem' || id === 'sumberbrantas' ? 'Lewat sini sudah kabupaten orang.' : id === 'wates' ? 'Portalnya terbuka. Penjaganya pulang sejak 2019.' : 'Di sana sudah hutan orang.' }
  /** The nearest good place inside, on the road if there is one. */
  private home(x: number, z: number) {
    const L = this.R.land, q = L.road(x, z), lim = HALF - 130; if (q.r && q.d < 14) { const r = q.r, P = r.p; let i = 0; while (i < P.length - 2 && r.s[i + 1] < q.s) i++; const dir = Math.max(Math.abs(P[0][0]), Math.abs(P[0][2])) < Math.max(Math.abs(P[P.length - 1][0]), Math.abs(P[P.length - 1][2])) ? -1 : 1; while (i > 0 && i < P.length - 1 && Math.max(Math.abs(P[i][0]), Math.abs(P[i][2])) > lim) i += dir; const j = Math.min(P.length - 1, Math.max(0, i + dir)), a = Math.atan2(P[j][0] - P[i][0], P[j][2] - P[i][2]), o = r.w > 4 ? r.w / 4 : 0; return { x: P[i][0] + Math.cos(a) * o, z: P[i][2] - Math.sin(a) * o, a } }
    const X = Math.max(-lim, Math.min(lim, x)), Z = Math.max(-lim, Math.min(lim, z)); return { x: X, z: Z, a: Math.atan2(-x, -z) }
  }
}
