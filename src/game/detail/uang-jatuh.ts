import * as THREE from 'three'
import { v3 } from '../../util'
import { morePoses } from '../poses'
import type { Thing } from '../pickups'
import type { Actor, XZ } from '../types'
import { bebas } from './bersama'
import { Gaya, KAMI, Panggung, jarak, type Jalan } from './panggung'
/* ------------------------------------------------------------------ *
 *  MONEY ON THE GROUND. Somebody who comes by sees it, stops, looks   *
 *  left and right. One runs after you with it. Another walks off      *
 *  rather quickly, and when you come closer he is on the phone.       *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, max, min, atan2, floor, round, PI } = Math
export const UANG = { /** how often your own money finds an honest person */ jujur: .55, /** how often a purchase ends with a note beside the pocket, and a fall */ belanja: .2, jatuh: .5, /** seconds between two losses */ jeda: 260, /** scenes at the same time */ paling: 2 }
const KATA = {
  mas: ['Mas, uangnya jatuh!', 'Mas! Mas! Uangnya jatuh!', 'Mas, jatuh, Mas! Uangnya!'], kejar: ['Mas! Tunggu, Mas!', 'Uangnya, Mas! Hoi!', 'Pelan, Mas! Kakiku pendek!'], ini: ['Ini, Mas. Utuh, tak itung tadi.', 'Nih. Sakunya dijahit, Mas.', 'Ini, Mas. Bukan rezekiku kok.', 'Utuh, Mas. Aku cuma lihat gambarnya.'], jauh: ['Yah. Yo wis, tak taruh sini!', 'Hah... kencang amat. Tak taruh sini, Mas!'],
  nih: ['Mas, ini, Mas!', 'Sik, Mas. Ini uangnya.', 'Lho, Mas, ini ketinggalan.'],
  sapa: ['Uange sopo iki?', 'Lho. Uang siapa ini?'], sepi: ['Nggak ada yang punya. Yo wis.', 'Rezeki anak saleh.', 'Alhamdulillah, dapat beras.'], telepon: ['Halo? Iya, iya. Ini lagi di jalan.', 'Halo, Buk? Iya, beli telur. Iya.', 'Halo? Putus-putus. Nggak dengar apa-apa.', 'Iya, Pak. Nggak lihat apa-apa, Pak.'], ngaku: ['Oh, ini punya Mas, ta? Kirain punyaku.', 'Eh, Mas. Ini lho, mau tak kejar tadi.', 'Aduh. Tak amankan dulu, Mas, maksudku.'], bagi: ['Nemu di jalan kok, Mas. Yo wis, bagi dua.', 'Sst. Bagi dua, ya, Mas.'], itu: ['Itu lho, Mas, uangnya.', 'Uangnya jatuh, Mas. Itu.'], sudah: ['Nah. Hampir tak kejar, Mas.', 'Ati-ati, Mas. Di sini tangannya cepat-cepat.'], batal: ['Lho. Punya Mas, ta?', 'Tak kira daun.'],
}
morePoses({
  // down on one knee, two fingers on the note, up again and a look at it
  pungut: { own: true, feet: true, in: .28, R: ['cash', .72, 1.9], k: [[0, { hp: 6, sp: 8, np: 14 }], [.42, { py: -.42, pz: -.12, hp: 40, sp: 26, cp: 12, np: -8, X: .13, ZL: .17, ZR: -.2, PR: -34, SL: 12, SR: 8, W: 9, iR: 1, xR: .09, yR: .16, zR: .44, fxR: -.2, fyR: -.8, fzR: .6, bxR: -.8, byR: 0, bzR: -.3, gR: 14, vL: 1, iL: 1, xL: .15, yL: .56, zL: .24, fxL: 0, fyL: -.4, fzL: 1, bxL: 0, byL: -1, gL: 26 }], [.62, { yR: .07, py: -.46 }], [.8, { gR: 58 }], [1.25, { py: -.04, pz: 0, hp: 6, sp: 5, cp: 4, np: 16, yR: 1.12, zR: .3, xR: .06, fyR: .1, fzR: 1, PR: 0, ZL: .04, ZR: -.05, iL: 0 }], [1.55, { np: 20 }], [1.95, { yR: .98, zR: .1, xR: .2, fyR: -1, fzR: .1, np: 2, py: 0, hp: 0, sp: 0, cp: 0 }], [2.2, { iR: 0, gR: 20, ZL: 0, ZR: 0 }]] },
  // the telephone at his ear, whoever is there or not
  telepon: { loop: true, in: .3, calm: .35, R: ['phone', 0, 99], say: t => max(0, sin(t * 9) + sin(t * 5.7) * .6) * (t % 3.4 < 2 ? .35 : 0), k: [[0, { sp: 2, np: 6, nr: -8, uR: 1.5, iR: 1, xR: .125, yR: 1.52, zR: .035, fxR: -.12, fyR: 1, fzR: -.12, bxR: -1, byR: 0, bzR: .1, gR: 46, pR: 20 }], [1.1, { np: 9, ny: 8 }], [2.3, { np: 3, ny: -6, nr: -10 }], [3.4, {}]] },
  // holds it out to you
  serah: { in: .2, calm: .4, R: ['cash', 0, 1.35], k: [[0, { sp: 5, np: 2, iR: 1, xR: .1, yR: 1.12, zR: .34, fxR: -.15, fyR: .2, fzR: 1, bxR: -.6, byR: -.7, bzR: 0, gR: 58 }], [.4, { zR: .5, yR: 1.16, sp: 8 }], [1.3, { gR: 58 }], [1.45, { gR: 14 }], [1.9, { iR: 0, sp: 0 }]] },
  // carries it openly while he runs after you
  bawaUang: { loop: true, in: .2, calm: .7, R: ['cash', 0, 99], k: [[0, { iR: 1, xR: .26, yR: 1.42, zR: .3, fxR: 0, fyR: 1, fzR: .3, bxR: 0, byR: 0, bzR: 1, gR: 56 }], [.22, { xR: .34, yR: 1.5 }], [.44, {}]] },
})

type Adegan = { a: Actor; w: Jalan; g: Gaya; kerja: Generator<void, void, void>; /** what he carries */ n: number; /** it was yours */ mu: boolean; /** and he means to give it back, so it never disappears with him */ jujur: boolean; step: string }

export class UangJatuh {
  list: Adegan[] = []; /** for tests: everybody is honest (1) or nobody (0) */ paksa: number | null = null; /** next chance that you lose something, and always when `pasti` */ pasti = false
  private lahir = new WeakMap<Thing, number>(); private cek = 0; private rugi = -999; private jatuhan = false; private longgar = 0; private dari: XZ = { x: 0, z: 0 }
  constructor(private p: Panggung) { p.h.bus.on(e => { if (e.t === 'sale' && e.player && (this.pasti || p.r.chance(UANG.belanja))) { this.longgar = 40; this.dari = { ...p.P } } }) }

  update() {
    const p = this.p, h = p.h; this.hilang()
    if ((this.cek -= p.dt) < 0) { this.cek = .4; if (!h.gawat() && this.list.length < UANG.paling) this.lihat() }
    for (let i = this.list.length - 1; i >= 0; i--) { const A = this.list[i]; if (A.a.by !== KAMI) { this.list.splice(i, 1); continue } if (h.gawat() || jarak(A.a, p.P) > 75 || A.kerja.next().done) this.lepas(A) }
  }
  gesture(dt: number) { for (const A of this.list) A.g.pasang(A.a.p, dt) }

  /* ---- how you lose some ---- */
  private hilang() {
    const p = this.p, h = p.h, down = h.jatuh(); if (down && !this.jatuhan && !h.gawat() && (this.pasti || p.r.chance(UANG.jatuh))) this.rontok(p.r.range(.05, .14), true); this.jatuhan = down
    if (this.longgar > 0 && !h.naik() && !h.life.busy) { this.longgar -= p.dt; if (jarak(this.dari, p.P) > 3.5 && h.kaki.speed > 1.1 && !h.sibuk()) { this.longgar = 0; this.rontok(p.r.range(.03, .08)) } }
  }
  /** A note works its way out of the pocket. It is yours again when you turn round. `jauh`: you came down hard and it sails on without you. */
  rontok(bagian: number, jauh = false) {
    const p = this.p, h = p.h, m = h.state.d.money, n = min(20, max(2, round((m * bagian) / 1000))) * 1000; if (m < 9000 || (!this.pasti && p.t - this.rugi < UANG.jeda) || !h.state.pay(n, 'jatuh')) return; this.rugi = p.t
    const a = h.me.heading, o = new THREE.Mesh(LEMBAR, KERTAS); o.position.set(h.kaki.x - sin(a) * .22 - cos(a) * .14, h.kaki.y + .92, h.kaki.z - cos(a) * .22 + sin(a) * .14); o.rotation.set(.4, a, .3)
    const b = jauh ? ([0, .7, -.7, 1.5, -1.5, 2.3, PI].map(q => a + q).find(q => [1.2, 2.2, 3.2].every(d => p.nav.clear(o.position.x + sin(q) * d, o.position.z + cos(q) * d))) ?? a) : a + PI, v = jauh ? 3.9 : .9
    p.jatuh(o, { x: sin(b) * v + p.r.range(-.3, .3), y: jauh ? 2.6 : .5, z: cos(b) * v + p.r.range(-.3, .3) }, v3(3, 1.5, 2), new THREE.Euler(0, a, 0), .015, { tahan: 0, bunyi: () => { const { x, z } = o.position; o.visible = false; p.ambil(o); h.pickups.drop('uang', x, z, n).milik = true } })
  }

  /* ---- who sees it ---- */
  private lihat() {
    const p = this.p; for (const t of p.h.pickups.uang()) {
      if (!this.lahir.has(t)) this.lahir.set(t, p.t); const mu = !!t.milik, usia = p.t - this.lahir.get(t)!, d = jarak(t, p.P); if (d > 45 || usia < (mu ? 1 : 3) || d < (mu ? 2.4 : 5) || this.list.some(A => A.step === 'lihat' && jarak(A.a, t) < 12)) continue; const R = p.h.land.road(t.x, t.z); if (R.d < -1.1 && !p.h.gang(t.x, t.z)) continue // nobody walks between the cars for it
      /* a note that has been lying there for a while catches the eye from further off */ const luas = usia > 5 ? min(22, 11 + (usia - 5) * 2) : 11; let b: Actor | null = null, bd = luas; for (const a of p.h.people.near(t.x, t.z, luas)) { const w = (a as { w?: { party?: unknown; lead?: unknown; role?: string } | null }).w, e = jarak(a, t); if (e < bd && a.by === null && bebas(a.p) && !a.p.look.kid && !a.p.sit && w && !w.party && !w.lead && w.role !== 'sit' && p.melihat(a, t.x, t.z, usia > 8 ? -1 : .1)) { b = a; bd = e } }
      if (!b || !p.r.chance(.8) || !p.h.people.take(b, KAMI)) continue; const jujur = mu && (this.paksa ?? +p.r.chance(UANG.jujur)) > 0, A = { a: b, w: p.jalan(b), g: new Gaya(), n: 0, mu, jujur, step: 'lihat' } as Adegan; (b.p as { gear?: boolean }).gear = false; A.kerja = this.main(A, t, jujur); this.list.push(A); return
    }
  }
  private *main(A: Adegan, t: Thing, jujur: boolean): Generator<void, void, void> {
    const p = this.p, { a, w } = A, ada = () => p.h.pickups.uang().includes(t), didahului = () => !ada() || jarak(p.P, t) < 1.5
    for (let s = p.r.range(.7, 1.1); s > 0; s -= p.dt) { p.diam(w, t.x, t.z, 3); p.tatap(a, t.x, t.z, .5); yield } // is that what I think it is
    const P = p.P, sini = () => jarak(a, P) < 15 && p.bebas(a, P); if (jujur && sini()) { p.kata(a, KATA.mas); for (let s = .7; s > 0; s -= p.dt) { p.diam(w, P.x, P.z, 6); p.tatap(a, P.x, P.z); yield } } // you hear it before he has bent down
    const h0 = a.p.heading; for (const [s, l] of jujur ? [[1, .35], [-1, .35]] : [[1, .55], [-1, .75], [1, .4]]) for (let q = l; q > 0; q -= p.dt) { a.v = w.v = 0; a.p.lookYaw = h0 + s * 1.15; a.p.lookPitch = 0; yield }
    if (!A.mu && p.r.chance(.5)) p.kata(a, KATA.sapa, undefined, 0)
    // and at you, when you stand there and watch. Not everybody dares then
    if (!jujur && !p.h.naik() && sini() && jarak(t, P) < 13) { for (let s = 1.1; s > 0; s -= p.dt) { p.diam(w, P.x, P.z, 4); p.tatap(a, P.x, P.z); yield } if (A.mu && p.r.chance(.4)) { yield* this.keduluan(A, t); return } }
    const dx = t.x - a.x, dz = t.z - a.z, L = hypot(dx, dz) || 1, to = { x: t.x - (dx / L) * .42, z: t.z - (dz / L) * .42 }; for (let q = 0; q < 17; q += p.dt) { if (didahului()) { yield* this.keduluan(A, t); return } p.tatap(a, t.x, t.z, .4); if (p.ke(w, to.x, to.z, jujur ? 1.7 : 1.35) < .1) break; yield }
    while (p.diam(w, t.x, t.z, 6) > .2) yield; if (didahului()) { yield* this.keduluan(A, t); return }
    A.g.set('pungut'); a.p.lookYaw = null; let got = false; for (let q = 0; q < 2.15; q += p.dt) { p.diam(w, t.x, t.z); if (!got && q > .7) { got = p.h.pickups.angkat(t); if (!got) { yield* this.keduluan(A, t); return } A.n = t.n } yield } A.g.set('')
    if (jujur) yield* this.kembalikan(A); else yield* this.ngacir(A)
  }
  /** You were quicker. */
  private *keduluan(A: Adegan, t: Thing): Generator<void, void, void> { const p = this.p, { a, w } = A, ada = p.h.pickups.uang().includes(t); A.g.set(ada && A.mu ? 'point' : ''); if (jarak(a, p.P) < 8) p.kata(a, !A.mu ? KATA.batal : ada ? KATA.itu : KATA.sudah); for (let s = 1.5; s > 0; s -= p.dt) { p.diam(w, p.P.x, p.P.z); p.tatap(a, p.P.x, p.P.z); yield } A.g.set('') }
  /** Runs after you and gives back every rupiah. */
  private *kembalikan(A: Adegan): Generator<void, void, void> {
    const p = this.p, { a, w } = A; A.step = 'kejar'; p.kata(a, jarak(a, p.P) < 7 ? KATA.nih : KATA.kejar); A.g.set('bawaUang'); let kata = 3, di: XZ | null = null, diT = 0; const laju = 3.7 + p.r.next() * .7
    for (let t = 0; t < 26; t += p.dt) {
      const r = p.h.naik(), d = jarak(a, p.P) - (r?.car ? 1 : r ? .3 : 0), v = abs(p.now.player.speed); p.tatap(a, p.P.x, p.P.z); if (v < 1.5 && d < 5 && !r) { if ((diT -= p.dt) < 0 || !di) { diT = .5; di = p.samping(a, 1.15) } } else di = null /* you stand still: he comes round to where you can see him */; if ((di ? jarak(a, di) < .3 : d < 1.15) && v < 2.5 && !p.h.sibuk()) { yield* this.serah(A, KATA.ini, A.n); return }
      if ((v > 8 && d > 14) || (d > 34 && t > 3) || t > 24) break; if ((kata -= p.dt) < 0) { kata = 4; p.kata(a, KATA.kejar) } p.ke(w, di?.x ?? p.P.x, di?.z ?? p.P.z, d < 2.2 ? max(1.4, v + .8) : laju); yield
    }
    A.g.set(''); p.kata(a, KATA.jauh); for (let s = 1.2; s > 0; s -= p.dt) { p.diam(w, p.P.x, p.P.z); yield } A.g.set('pungut'); for (let s = 0, down = false; s < 1.4; s += p.dt) { if (!down && s > .75) { down = true; this.taruh(A) } a.v = 0; yield } A.g.set('')
  }
  /** On the ground in front of his feet. */
  private taruh(A: Adegan) { if (!A.n) return; const a = A.a, t = this.p.h.pickups.drop('uang', a.x + sin(a.p.heading) * .45, a.z + cos(a.p.heading) * .45, A.n); if (A.mu) t.milik = true; A.n = 0 }
  private *serah(A: Adegan, L: readonly string[], n: number): Generator<void, void, void> {
    const p = this.p, { a, w } = A; A.step = 'serah'; while (p.diam(w, p.P.x, p.P.z, 8) > .35) yield; p.kata(a, L); A.g.set('serah'); let done = false
    for (let t = 0; t < 1.9; t += p.dt) { p.diam(w, p.P.x, p.P.z, 6); p.tatap(a, p.P.x, p.P.z); if (jarak(a, p.P) > 2.3 && !done) p.ke(w, p.P.x, p.P.z, 3); if (!done && t > 1.35) { done = true; p.h.state.earn(n, 'balik'); A.n = 0; p.nada(a.x, a.z, 14, (_, puff, k) => puff(3200, .8, .08, .05 * k)) } yield } A.g.set(''); for (let t = 0; t < .8; t += p.dt) { p.diam(w, p.P.x, p.P.z); yield }
  }
  /** Finders, keepers. He does not run, he only walks as if it had started to rain. */
  private *ngacir(A: Adegan): Generator<void, void, void> {
    const p = this.p, { a, w } = A, P = p.P; A.step = 'ngacir'; if (!A.mu && jarak(a, P) < 20 && p.r.chance(.6)) p.kata(a, KATA.sepi, undefined, 0)
    const g = p.sembunyi(a, 14, 34, false, 45); let to: XZ | null = null, dekat = 0, nempel = 0, kata = 0, telpon = 0, lirik = 0, gone = 0
    for (let t = 0; t < 70; t += p.dt) {
      if (!to) { const q = g.next(); if (q.done) to = q.value ?? { x: a.x + (a.x - P.x) * 3, z: a.z + (a.z - P.z) * 3 } } const d = jarak(a, P), foot = !p.h.naik()
      dekat = foot && d < 6 ? 1.6 : dekat - p.dt; const ge = dekat > 0; if (ge) { A.g.set('telepon'); telpon += p.dt; if ((kata -= p.dt) < 0) { kata = 4.2; p.kata(a, KATA.telepon) } } else if (telpon > 0) { telpon = 0; A.g.set('') }
      nempel = foot && d < 2 && p.h.kaki.speed < 5 ? nempel + p.dt : max(0, nempel - p.dt * .7); if (nempel > 2.6 && A.n) { A.g.set(''); if (A.mu) yield* this.serah(A, KATA.ngaku, A.n); else { yield* this.serah(A, KATA.bagi, floor(A.n / 2000) * 1000 || 1000) } A.step = 'pulang'; return }
      if ((lirik -= p.dt) < 0) lirik = 2.6; if (ge) a.p.lookYaw = null; else if (lirik < .5) { a.p.lookYaw = atan2(P.x - a.x, P.z - a.z); a.p.lookPitch = 0 } else a.p.lookYaw = null // a look back now and then
      const x = to?.x ?? a.x + (a.x - P.x), z = to?.z ?? a.z + (a.z - P.z); if (p.ke(w, x, z, ge ? 1.25 : 2.1) < .6 && to) break; gone = d > 12 && !p.tampak(a.x, a.z) ? gone + p.dt : 0; if (gone > 1.5 || d > 50) break; yield
    }
  }

  /** What falls out of his pocket in a fight: the money he has just found, all of it. */
  dompet(a: Actor) { const A = this.list.find(q => q.a === a); if (!A?.n) return undefined; const n = A.n; A.n = 0; return n }
  private lepas(A: Adegan) { const i = this.list.indexOf(A); if (i >= 0) this.list.splice(i, 1); A.g.set(''); A.g.pasang(A.a.p, 0); A.a.p.lookYaw = null; A.a.p.lookPitch = 0; (A.a.p as { gear?: boolean }).gear = true; if (A.jujur && A.n) this.taruh(A); if (A.a.by === KAMI) this.p.h.people.give(A.a) }
  /** `kantong`: the fight asks for the money first, right after this. */
  lose(a: Actor) { const A = this.list.find(q => q.a === a); if (!A) return false; if (A.n && A.jujur) this.taruh(A); else if (A.n) this.tersisa.set(a, A.n); A.n = 0; this.lepas(A); return true }
  /** he has it on him still, whoever has him now */ private tersisa = new WeakMap<Actor, number>()
  sisa(a: Actor) { const n = this.tersisa.get(a); if (n) this.tersisa.delete(a); return n }
  /** `lain`: another game begins, nothing of this one goes with you. */
  calm(lain = false) { for (const A of [...this.list]) { if (!lain && A.n && A.jujur) this.p.h.state.earn(A.n, 'balik'); A.n = 0; this.lepas(A) } this.longgar = 0; this.jatuhan = false }
}
const LEMBAR = new THREE.BoxGeometry(.15, .004, .07), KERTAS = new THREE.MeshStandardMaterial({ color: '#c9574a', roughness: .8 })
