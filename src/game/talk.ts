import * as THREE from 'three'
import type { XZ } from './types'

/* ------------------------------------------------------------------ *
 *  TALK: conversations written as plain text.                         *
 *                                                                     *
 *    # catatan, tidak dibaca game                                     *
 *    == nama-bagian                                                   *
 *    [kamera dekat]                                                   *
 *    Bu Sri (capek): Kalimat yang diucapkan.                          *
 *    ? Jawaban pemain -> bagian-lain                                  *
 *    ? Jawaban pemain => hasil                                        *
 *                                                                     *
 *  `->` goes on to another part, `=>` ends the talk with a result     *
 *  that the mission can branch on. How to write it: docs/menulis-misi *
 * ------------------------------------------------------------------ */

export const KAMERA = ['dua', 'dekat', 'jauh', 'tetap'] as const
export type Kamera = (typeof KAMERA)[number]
export type Baris = { siapa: string; suasana: string; teks: string; /** '' lets the game choose */ kamera: Kamera | '' }
export type Jawaban = { teks: string; ke: string; /** true: `ke` is a result, not a part */ hasil: boolean }
export type Bagian = { baris: Baris[]; jawaban: Jawaban[]; lanjut: Jawaban | null }
/** A text file that has been read. `salah`: what is wrong with it, in words a writer understands. */
export type Naskah = { bagian: Map<string, Bagian>; pertama: string; salah: string[] }

/** Reads a text. It never throws: a mistake is reported and the rest still works. */
export function bacaNaskah(teks: string): Naskah {
  const bagian = new Map<string, Bagian>(), salah: string[] = []; let b: Bagian | null = null, pertama = '', kamera: Kamera | '' = ''
  teks.split(/\r?\n/).forEach((mentah, i) => {
    const s = mentah.trim(), di = `baris ${i + 1}`; if (!s || s.startsWith('#')) return
    if (s.startsWith('==')) { const n = s.replace(/=+/g, '').trim(); if (!n) { salah.push(`${di}: nama bagian kosong`); return } if (bagian.has(n)) salah.push(`${di}: bagian "${n}" sudah ada`); b = { baris: [], jawaban: [], lanjut: null }; bagian.set(n, b); pertama ||= n; kamera = ''; return }
    if (!b) { salah.push(`${di}: tulis nama bagian dulu, contoh "== mulai"`); return }
    if (s.startsWith('[')) { const k = s.replace(/[[\]:]/g, ' ').trim().split(/\s+/).pop() as Kamera; if (KAMERA.includes(k)) kamera = k; else salah.push(`${di}: kamera "${k}" tidak ada. Pilih ${KAMERA.join(', ')}`); return }
    const j = /^(\?\s*(.*?)\s*)?(->|=>)\s*(\S*)$/.exec(s)
    if (j) { const q: Jawaban = { teks: j[2] ?? '', ke: j[4], hasil: j[3] === '=>' }; if (!q.ke) salah.push(`${di}: setelah ${j[3]} belum ada tujuannya`); else if (j[1] && !q.teks) salah.push(`${di}: jawabannya kosong`); else if (j[1]) b.jawaban.push(q); else b.lanjut = q; return }
    if (s.startsWith('?')) { salah.push(`${di}: jawaban harus diakhiri "-> bagian" atau "=> hasil"`); return }
    const m = /^([^:()]{1,28}?)\s*(?:\(([^)]*)\))?\s*:\s*(.+)$/.exec(s), akhir = b.baris[b.baris.length - 1]
    if (m) { b.baris.push({ siapa: m[1].trim(), suasana: (m[2] ?? '').trim(), teks: m[3].trim(), kamera }); kamera = '' }
    else if (akhir) akhir.teks += ' ' + s; else salah.push(`${di}: tulis siapa yang bicara, contoh "Bu Sri: Halo."`)
  })
  for (const [n, q] of bagian) for (const j of [...q.jawaban, ...(q.lanjut ? [q.lanjut] : [])]) if (!j.hasil && !bagian.has(j.ke)) salah.push(`bagian "${n}": tidak ada bagian "${j.ke}". Kalau maksudnya hasil, pakai "=> ${j.ke}"`)
  if (!pertama) salah.push('belum ada bagian. Mulai dengan "== mulai"')
  return { bagian, pertama, salah }
}
/** Every result a talk can end with, starting from one part. '' means it simply ends. */
export function akhirNaskah(n: Naskah, dari: string) {
  const lihat = new Set<string>(), hasil = new Set<string>(), jalan = (k: string) => { if (lihat.has(k)) return; lihat.add(k); const b = n.bagian.get(k); if (!b) return; const L = b.jawaban.length ? b.jawaban : b.lanjut ? [b.lanjut] : null; if (!L) hasil.add(''); else for (const j of L) if (j.hasil) hasil.add(j.ke); else jalan(j.ke) }
  jalan(dari); return { hasil, bagian: lihat }
}

/** Somebody who can be looked at. y is the ground they stand on, tall their size (1 is average). */
export type Tubuh = XZ & { y: number; tall: number; seed: number; female: boolean }
export type Ray = (o: THREE.Vector3, d: THREE.Vector3, max: number) => number
export type Mulai = {
  /** true: over the shoulder, the player keeps moving and the camera stays */ jalan: boolean
  who(nama: string): Tubuh | null
  /** runs once, with the result, when the talk has ended by itself */ done(hasil: string): void
}
const CLOSE = ['dekat'] as const, WIDE = [0, .22, -.22], H = new THREE.Vector3(), HEAD = 1.56, UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), O = new THREE.Vector3(), Z = new THREE.Vector3()
/** Seconds a line stays: enough to read it twice as fast as most people do. */
export const lama = (teks: string) => Math.min(9, 1.5 + teks.length * .06)

/** The running conversation. It knows nothing about the screen; TalkView draws it. */
export class Talker {
  on = false; /** over the shoulder */ jalan = false; baris: Baris | null = null; jawaban: readonly Jawaban[] = []; /** highlighted answer, -1 none yet */ pilih = -1
  /** goes up with every change, so the screen knows when to redraw */ rev = 0; /** false: lines wait for a key instead of moving on */ otomatis = true; /** printed on the key that does things */ tombol = 'E'
  /** set by the host: Space.ray from player.ts fits as it is */ ray: Ray | null = null
  private n: Naskah | null = null; private o: Mulai | null = null; private b: Bagian | null = null; private i = 0; private t = 0; private len = 0; private hops = 0; private cam = new THREE.Vector3(); private look = new THREE.Vector3(); private cut = false; private side = 1; private seen = new Set<string>()

  /** True while the player should stand still and listen. */
  get freeze() { return this.on && !this.jalan }
  /** The person speaking, or null. */
  get who() { return this.baris && this.o ? this.o.who(this.baris.siapa) : null }
  start(n: Naskah, bagian: string, o: Mulai) { this.n = n; this.o = o; this.on = true; this.jalan = o.jalan; this.hops = 0; this.cut = false; this.seen.clear(); this.go(n.bagian.has(bagian) ? bagian : n.pertama) }
  /** Just a question with answers; `done` gets the number of the answer as text. */
  ask(siapa: string, teks: string, jawaban: string[], o: Mulai) {
    const b: Bagian = { baris: [{ siapa, suasana: '', teks, kamera: 'tetap' }], jawaban: jawaban.map((t, i) => ({ teks: t, ke: String(i), hasil: true })), lanjut: null }
    this.start({ bagian: new Map([['tanya', b]]), pertama: 'tanya', salah: [] }, 'tanya', o); this.i = 1; this.t = 0; this.jawaban = b.jawaban; this.rev++
  }
  /** Ends it at once without a result: arrested, knocked down, loaded another game. */
  stop() { if (!this.on) return; this.on = this.cut = false; this.baris = null; this.jawaban = []; this.o = null; this.n = null; this.b = null; this.rev++ }
  private end(hasil: string) { const d = this.o; this.stop(); d?.done(hasil) }
  private go(k: string) { const b = this.n!.bagian.get(k); if (!b || ++this.hops > 80) { this.end(''); return } this.b = b; this.i = -1; this.next() }
  private next() {
    const b = this.b!; this.t = 0; this.rev++; this.pilih = -1
    if (++this.i < b.baris.length) { this.baris = b.baris[this.i]; this.jawaban = []; this.len = lama(this.baris.teks); this.frame(); return }
    if (b.jawaban.length) { this.jawaban = b.jawaban; return } // the last line stays up while you think
    if (b.lanjut) this.follow(b.lanjut); else this.end('')
  }
  private follow(j: Jawaban) { if (j.hasil) this.end(j.ke); else this.go(j.ke) }
  /** Chooses an answer, for clicks and keys. */
  pick(i: number) { const j = this.jawaban[i]; if (!this.on || !j || this.t < .3) return false; this.follow(j); return true }
  /** Straight to the next question, or to the end. */
  skip() { for (let k = 0; k < 400 && this.on && !this.jawaban.length; k++) this.next() }

  /** True when the key belonged to the conversation. */
  key(code: string): boolean {
    if (!this.on) return false; const n = this.jawaban.length, d = /^(?:Digit|Numpad)([1-9])$/.exec(code)
    if (n && d) { this.pick(+d[1] - 1); return true } if (this.jalan) return false
    const use = code === 'KeyE' || code === 'Enter' || code === 'NumpadEnter'; if (code === 'KeyX') { if (this.t > .15) this.skip(); return true }
    if (!n) { if (use || code === 'Space') { if (this.t > .2) this.next(); return true } return false }
    if (code === 'ArrowDown' || code === 'KeyS' || code === 'ArrowUp' || code === 'KeyW') { const up = code === 'ArrowUp' || code === 'KeyW'; this.pilih = this.pilih < 0 ? (up ? n - 1 : 0) : (this.pilih + (up ? n - 1 : 1)) % n; this.rev++; return true }
    if (use) { if (this.t < .3) return true; if (this.pilih < 0) { this.pilih = 0; this.rev++ } else this.pick(this.pilih); return true } // the first press only shows what the second one will choose
    return code === 'Space'
  }
  update(dt: number) { if (!this.on) return; this.t += dt; if (!this.jawaban.length && (this.otomatis || this.jalan) && this.t > this.len) this.next() }

  /* ---------------- camera ---------------- */
  /** One place per line, chosen when the line starts. When walls are in the way the game camera simply stays. */
  private frame() {
    const L = this.baris!, o = this.o!; this.cut = false; if (this.jalan || L.kamera === 'tetap') return
    const a = o.who(L.siapa), you = o.who('Kamu'); if (!a || !you) return; let b = a === you ? this.other(L.siapa) : you; if (!b || b === a) return
    const first = !this.seen.size, want: Kamera = L.kamera || (first ? 'dua' : 'dekat'); this.seen.add(L.siapa)
    A.set(a.x, a.y + HEAD * a.tall, a.z); B.set(b.x, b.y + HEAD * b.tall, b.z); D.subVectors(B, A); D.y = 0; const gap = D.length(); if (gap < .4 || gap > 9) return; D.divideScalar(gap); S.crossVectors(D, UP)
    for (const kind of want === 'dekat' ? CLOSE : [want, 'dekat'] as const) for (const side of [this.side, -this.side]) for (const near of [1, .72]) {
      if (kind === 'dekat') { this.look.copy(A); this.look.y -= .15; this.cam.copy(A).addScaledVector(D, Math.max(.8, Math.min(1.45, gap - .3)) * near).addScaledVector(S, side * .6); this.cam.y += .07 }
      else { const w = kind === 'jauh'; this.look.addVectors(A, B).multiplyScalar(.5); this.look.y -= w ? .5 : .22; this.cam.copy(this.look).addScaledVector(S, side * (w ? 5.6 : 2 + gap * .55) * near).addScaledVector(D, w ? -1.2 : -.35); this.cam.y += w ? 1.5 : .3 }
      if (this.free(this.look) && this.free(A) && (kind === 'dekat' || this.free(B))) { this.side = side; this.cut = true; this.close = kind === 'dekat'; return }
    }
  }
  /** The person the player is talking to, when it is the player's own line. */
  private other(not: string): Tubuh | null { for (const b of this.n!.bagian.values()) for (const l of b.baris) if (l.siapa !== not && l.siapa !== 'Kamu') { const w = this.o!.who(l.siapa); if (w) return w } return null }
  /** Nothing between this point and the camera, and a hand's width to spare on both sides of the line. */
  private free(p: THREE.Vector3) {
    if (!this.ray) return true; Z.subVectors(this.cam, p); const d = Z.length(); Z.divideScalar(d); H.crossVectors(Z, UP).normalize()
    for (const w of WIDE) { O.copy(p).addScaledVector(H, w); if (this.ray(O, Z, d + .3) < d + .25) return false } return true
  }
  /** Puts the camera there. True when it did: then call Rig.snap(), so the normal view starts fresh afterwards. */
  /** Metres from the talk camera to what it looks at, 0 while the game camera stays. */ get focus() { return this.on && this.cut ? this.cam.distanceTo(this.look) : 0 }
  /** One face fills the picture. */ close = false
  shoot(cam: THREE.Camera) { if (!this.on || !this.cut) return false; cam.position.copy(this.cam); cam.lookAt(this.look); return true }
}

/* ------------------------------------------------------------------ *
 *  On the screen: a name plate like a street sign, the line under it  *
 *  and the answers. Over the shoulder it is only one quiet line.      *
 * ------------------------------------------------------------------ */
const CSS = `
#gt{position:fixed;left:50%;bottom:72px;z-index:4;width:min(640px,calc(100vw - 440px));min-width:min(420px,calc(100vw - 24px));transform:translateX(-50%);font:600 calc(18px*var(--text,1))/1.4 "Trebuchet MS",Verdana,sans-serif;color:#fffaf0;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .16s,visibility .16s}
#gt.on{opacity:1;visibility:visible}.clean #gt{display:none}.cm-open #gt{visibility:hidden}
#mini,#tl,.vt-plate,.gh-side{transition:opacity .2s}.gt-stop #mini,.gt-stop #tl,.gt-stop .vt-plate,.gt-stop .gh-side,.gt-stop .gh-hint{opacity:0!important}
#gt .who{display:inline-block;position:relative;z-index:1;margin:0 0 -9px 16px;padding:4px 13px 5px;font-size:.89em;line-height:1.25;background:#14604a;border-radius:5px;box-shadow:inset 0 0 0 2px #14604a,inset 0 0 0 3.5px #f4f1e6}#gt .who.you{background:#a8482c;box-shadow:inset 0 0 0 2px #a8482c,inset 0 0 0 3.5px #f4f1e6}#gt .who:empty{display:none}
#gt .who small{margin-left:.5em;font-size:.88em;font-weight:400}
#gt .box{padding:18px 20px 13px;background:#10241eeb;border-radius:8px;text-wrap:pretty}
#gt p{margin:0}#gt ol{list-style:none;margin:11px 0 0;padding:0;display:grid;gap:6px}#gt ol:empty{display:none}
#gt button{display:flex;gap:.65em;align-items:baseline;width:100%;padding:7px 12px 8px;font:inherit;font-size:.89em;line-height:1.3;text-align:left;color:#20342d;background:#fff6df;border:0;border-radius:6px;cursor:pointer;pointer-events:auto}
#gt button b{flex:none;color:#a8482c}#gt button:hover,#gt button.at{background:#ffd98a}#gt button:focus-visible{outline:3px solid #e2a33a;outline-offset:2px}
#gt .foot{margin-top:7px;font-size:.78em;font-weight:400;color:#d9e2d2;text-align:right}#gt .foot:empty{display:none}
#gt.side{bottom:170px}#gt.side .box{padding:15px 18px 11px;background:#10241ecc}
@media (max-width:900px){#gt,#gt.side{width:calc(100vw - 24px);font-size:calc(16px*var(--text,1))}#gt.side{bottom:250px}#gt .foot{font-size:.88em}}
@media (prefers-reduced-motion:reduce){#gt{transition:none}}`
const el = (tag: string, cls = '') => { const e = document.createElement(tag); e.className = cls; return e }

export class TalkView {
  private root = el('div'); private who = el('div', 'who'); private line = document.createElement('p'); private list = document.createElement('ol'); private foot = el('div', 'foot'); private rev = -1; private last: Baris | null = null
  /** `audio`: the running AudioContext, or nothing while the sound is off. */
  constructor(private talk: Talker, private audio: () => AudioContext | null | undefined = () => null) {
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); this.root.id = 'gt'; this.line.setAttribute('aria-live', 'polite'); const box = el('div', 'box'); box.append(this.line, this.list, this.foot); this.root.append(this.who, box); document.body.append(this.root)
  }
  update() {
    const T = this.talk; if (T.rev === this.rev) return; this.rev = T.rev; this.root.classList.toggle('on', T.on); document.body.classList.toggle('gt-stop', T.freeze); if (!T.on) { this.last = null; return }
    const L = T.baris; this.root.classList.toggle('side', T.jalan)
    if (L && L !== this.last) { this.last = L; this.line.textContent = L.teks; this.who.textContent = L.siapa; this.who.classList.toggle('you', L.siapa === 'Kamu'); if (L.suasana) { const s = document.createElement('small'); s.textContent = L.suasana; this.who.append(s) } const w = T.who; if (w) this.voice(w, L) }
    const n = T.jawaban.length; if (n !== this.list.childElementCount || !n) { this.list.replaceChildren(...T.jawaban.map((j, i) => { const li = document.createElement('li'), b = document.createElement('button'), k = document.createElement('b'); b.type = 'button'; k.textContent = String(i + 1); b.append(k, j.teks); b.addEventListener('click', e => { e.stopPropagation(); T.pick(i) }); li.append(b); return li })); if (n) { if (!T.jalan) document.exitPointerLock?.() } }
    else T.jawaban.forEach((j, i) => { const b = this.list.children[i].firstElementChild!; if (b.lastChild!.textContent !== j.teks) b.lastChild!.textContent = j.teks })
    for (let i = 0; i < n; i++) this.list.children[i].firstElementChild!.classList.toggle('at', i === T.pilih)
    this.foot.textContent = T.jalan ? (n ? 'Tekan angkanya' : '') : n ? 'Tekan angkanya, atau klik' : `${T.tombol} lanjut, X lewati`
  }
  /** Not words, only the tune of somebody talking: a few soft syllables in their own pitch. */
  private voice(w: Tubuh, L: Baris) {
    const c = this.audio(); if (!c || c.state !== 'running') return; const up = /marah|kesal|takut|panik|kaget/i.test(L.suasana) ? 1.18 : /capek|sedih|pelan|malu/i.test(L.suasana) ? .9 : 1, f0 = (w.female ? 205 : 122) * (.88 + (w.seed % 13) / 50) * up, n = Math.min(9, 2 + Math.round(L.teks.length / 11)), t0 = c.currentTime + .03
    for (let i = 0; i < n; i++) { const o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(), t = t0 + i * .125 / up, f = f0 * (1 + Math.sin(i * 2.1 + L.teks.length) * .13) * (i === n - 1 ? (L.teks.endsWith('?') ? 1.22 : .84) : 1); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * .94, t + .1); b.type = 'bandpass'; b.Q.value = 2.6; b.frequency.value = 520 + ((L.teks.charCodeAt(i * 3 % L.teks.length) * 37) % 700); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .025); g.gain.linearRampToValueAtTime(0, t + .115); o.connect(b).connect(g).connect(c.destination); o.start(t); o.stop(t + .13) }
  }
}
