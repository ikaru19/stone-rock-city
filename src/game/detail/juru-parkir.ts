import * as THREE from 'three'
import { castAs, wardrobe } from '../../cast'
import type { CastLook } from '../../cast'
import { SCOOTER } from '../../vehicles'
import { Rng, v3 } from '../../util'
import { morePoses, strike, type Clip, type PoseName } from '../poses'
import { book, num, rec, whole } from '../save'
import { isOpen } from '../shops'
import type { Actor, Ride, XZ } from '../types'
import { Gaya, KAMI, Panggung, dari, jarak, pada, sela, ukuran, type Jalan } from './panggung'
/* ------------------------------------------------------------------ *
 *  THE PARKING MAN. Nobody is there when you park. When you come back *
 *  he walks up from behind something, blows his whistle and waves you *
 *  out, and what he shouts fits what is really behind you. Stay a     *
 *  moment and he gets his two thousand. Drive off and he shakes his   *
 *  head and remembers. Whoever has paid finds the saddle under a      *
 *  piece of cardboard the next time. One man per street.              *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, max, min, atan2, PI } = Math
export const PARKIR = { tarif: 2000, /** most debts he counts */ buku: 3, jam: [7.5, 21.6] as const, /** share of the streets that have one */ jalan: .75, /** how often he comes at all, for you as a stranger */ datang: .7, /** hours in which one payment is enough */ lunas: 2, /** a shop this close, or this many parked vehicles in a row */ toko: 13, deret: 3 }
type Ingat = { /** times you left without paying */ utang: number; /** times you paid */ bayar: number; /** the hour of the last payment, counted from the first day */ jam: number }
export type BukuParkir = Record<string, Ingat>
export const cekParkir = book(rec<Ingat>({ utang: whole(0, 0, 9), bayar: whole(0, 0, 1e6), jam: num(-99, -99, 1e7) }), 300)
const RIBU = ['', 'Dua ribu', 'Empat ribu', 'Enam ribu', 'Delapan ribu']

const KATA = {
  datang: ['Sik, sik, Mas!', 'Lho, sudah mau pulang?', 'Bentar, Mas, tak bantu!', 'Mas! Mas! Tak pandu!'],
  mundur: ['Mundur, Mas. Kosong!', 'Ya, mundur pelan. Aman!', 'Mundur, Mas. Tak jagain.'], lurus: ['Lurus aja, Mas. Kosong!', 'Langsung maju, Mas. Aman!', 'Depan kosong, Mas. Monggo!'],
  terus: ['Terus... terus...', 'Terus, terus, terus...', 'Ya, terus... pelan...', 'Terus... masih jauh...'], kiri: ['Kiri dikit!', 'Kiri dikit, kiri!'], kanan: ['Kanan dikit!', 'Kanan, kanan dikit!'], op: ['Op! Op, op, op!', 'Stop! Sudah mentok!', 'Op! Rem, Mas, rem!'], belok: ['{S}, Mas! Lurus nabrak.', 'Depan mentok. {S} sini, Mas!', 'Banting {s}, Mas. Pelan aja.'], sempit: ['Maju nabrak, mundur nabrak. Sik, Mas.', 'Sempit, Mas. Tak pikir dulu.', 'Tadi masuknya gimana, Mas?'], tabrak: ['Nah. Itu yang tadi mau tak bilang.', 'Nggak apa-apa, Mas. Dari dulu sudah miring.', 'Bunyinya kok nggak enak, Mas.', 'Itu bukan tukang parkirnya yang salah, lho.'], yak: ['Yak!', 'Yak! Lanjut, Mas!', 'Yak, kosong! Monggo!', 'Yak! Balas kanan. Eh, kiri. Bebas.'],
  awas: ['Lho, lho! Kakiku, Mas!', 'Eh! Aku bukan tiang, Mas!'], tagih: ['Parkirnya, Mas. Dua ribu.', 'Dua ribu aja, Mas.', 'Seikhlasnya, Mas. Biasanya ikhlasnya dua ribu.'], utang: ['Yang kemarin belum, Mas. {H}, ya.', 'Yang kemarin belum, Mas. Jadi {h}.', 'Lho, ini kan yang kemarin. {H}, Mas.'],
  suwun: ['Suwun, Mas. Ati-ati.', 'Pas. Suwun, Mas!', 'Suwun. Lancar rezekinya.', 'Suwun, Mas. Yang kiri kosong.'], lunas: ['Nah, lunas. Kemarin tak kira lupa.', 'Lunas. Tak coret dari tembok.', 'Wis, bersih. Kita teman lagi.'], sebagian: ['Adanya segini? Yo wis, sisanya kapan-kapan.'], kosong: ['Nggak ada receh? Yo wis, doa aja.', 'Kosong? Yo wis, jalan. Aku pernah muda.'], sudah: ['Sudah, Mas. Tadi kan sudah.', 'Nggak usah. Yang tadi masih anget.'],
  kabur: ['Lho, Mas! Parkirnya!', 'Mas! Dua ribunya, Mas!', 'Woalah. Tak ingat-ingat {k}nya.'], lagi: ['Lagi? Wis hafal aku, Mas.', 'Tembokku penuh coretanmu, Mas!', 'Yo wis. Gratis terus, kayak udara.'], malas: ['Monggo. Mundur sendiri, ya.', 'Kalau yang ini, aku libur.'],
  jaga: ['Tak jagain, Mas. Tinggal aja.', 'Aman, Mas. Belanja sing tenang.', 'Beres. Nggak bakal ke mana-mana.'], adem: ['Aman, Mas. Joknya adem.', 'Nih, joknya masih adem.', 'Tak tutupi kardus. Nggak panas, kan?'], aman: ['Aman. Nggak ada yang nyenggol.', 'Aman, Mas. Tak pelototi terus.'], duduk: ['Kardusku, Mas!', 'Lho, kardusnya didudukin!'],
  kucing: ['Yang jaga bukan aku, Mas. Itu.', 'Ada yang tidur, Mas. Nggak tega aku.', 'Aman, Mas. Sudah ada yang nempati.'], basah: ['Aman, Mas. Cuma basah.', 'Tak lap, Mas. Percuma, tapi tak lap.', 'Udan tetap jaga, Mas. Kreseknya juga setia.'],
}

/* hands, in the units of poses.ts: x outwards, y up, z ahead; f where the fingers point, b where the palm looks */
/** a flat thing under the left arm */ const KEMPIT = { vL: 1, aL: -6, oL: 20, eL: 34, tL: 10, gL: 40 }
const TIUP = { iL: 1, xL: .03, yL: 1.52, zL: .19, fxL: -.7, fyL: .6, fzL: -.1, bxL: -.2, byL: .1, bzL: -1, gL: 66, pL: 40 }
const GERAK: Record<string, Clip> = {
  // come, come: both hands wave towards himself
  abaMundur: { loop: true, in: .2, calm: .5, k: [[0, { sp: 5, cp: 2, np: -4, i: 1, x: .2, y: 1.18, z: .46, fx: -.1, fy: .5, fz: .85, bx: 0, by: .85, bz: -.5, g: 14, p: 14 }], [.3, { y: 1.36, z: .27, fy: 1, fz: -.2, by: .15, bz: -1, sp: 1, np: -7 }], [.62, { y: 1.18, z: .46, fy: .5, fz: .85, by: .85, bz: -.5, sp: 5, np: -4 }], [.74, {}]] },
  // the left hand far out, sweeping: that way. The other way round for the right
  abaSisi: { loop: true, in: .18, calm: .4, k: [[0, { sr: 4, cy: 10, ny: 8, iL: 1, xL: .5, yL: 1.3, zL: .3, fxL: .9, fyL: .3, fzL: .3, bxL: -.2, byL: 0, bzL: 1, gL: 10, iR: 1, xR: .16, yR: 1.2, zR: .4, fxR: -.5, fyR: .7, fzR: .4, bxR: 1, byR: 0, bzR: 0, gR: 12 }], [.26, { xL: .62, yL: 1.26, zL: .16, sr: 8, xR: .02, zR: .43 }], [.52, { xL: .5, yL: 1.3, zL: .3, sr: 4, xR: .16, zR: .4 }], [.62, {}]] },
  // stop
  abaStop: { loop: true, in: .12, calm: .3, k: [[0, { sp: 4, np: -6, py: -.03, i: 1, x: .15, y: 1.32, z: .38, fx: 0, fy: 1, fz: .15, bx: 0, by: 0, bz: 1, g: 6, p: 40 }], [.16, { z: .5, sp: 9 }], [.32, { z: .38, sp: 4 }], [.44, {}]] },
  // off you go: one arm shows the way, the other holds back whoever comes
  abaYak: { loop: true, in: .2, calm: .4, k: [[0, { sr: -3, cy: -14, ny: -12, iR: 1, xR: .3, yR: 1.25, zR: .42, fxR: .5, fyR: .3, fzR: .8, bxR: -.3, byR: .9, bzR: .2, gR: 10, iL: 1, xL: .34, yL: 1.36, zL: .34, fxL: .1, fyL: 1, fzL: .1, bxL: .5, byL: 0, bzL: .9, gL: 6, pL: 36 }], [.34, { xR: .62, yR: 1.34, zR: .16, fxR: 1, fyR: .1, fzR: .1, cy: -24, ny: -26 }], [.7, { xR: .3, yR: 1.25, zR: .42, fxR: .5, fyR: .3, fzR: .8, cy: -14, ny: -12 }], [.84, {}]] },
  // the whistle at his lips, the right hand up: here I am
  abaPeluit: { in: .16, calm: .4, k: [[0, { sp: -3, cp: -2, np: -4, ...TIUP, iR: 1, xR: .3, yR: 1.62, zR: .2, fxR: .1, fyR: 1, fzR: .2, bxR: 0, byR: 0, bzR: 1, gR: 8, pR: 26 }], [.3, { xR: .4, yR: 1.66 }], [.55, { xR: .28 }], [.8, { xR: .4 }], [1.05, { xR: .3 }], [1.3, { iL: 0, iR: 0, sp: 0, cp: 0, np: 0 }]] },
  // an open hand, then two small notes in it, a look at them, and into the pocket
  tadah: { in: .25, calm: .5, R: ['cash', 1.05, 3.0], k: [[0, { sp: 4, cp: 2, np: 6, iR: 1, xR: .1, yR: 1.06, zR: .36, fxR: -.15, fyR: .1, fzR: 1, bxR: -.1, byR: 1, bzR: 0, gR: 10, pR: 12 }], [.6, { zR: .47, yR: 1.1, sp: 7 }], [1.05, { gR: 12 }], [1.25, { gR: 60, np: 14 }], [1.7, { zR: .28, yR: 1.18, xR: .06, np: 18, sp: 3 }], [2.3, { zR: .2, yR: 1.33, xR: .12, fxR: -.4, fyR: -.6, fzR: .2, np: 10 }], [2.8, { yR: 1.0, xR: .2, zR: .12, fyR: -1, fzR: 0, np: 4 }], [3.1, { iR: 0, gR: 20, np: 0, sp: 0, cp: 0 }]] },
  // no, never mind
  abaUsah: { in: .2, calm: .3, k: [[0, { np: 2, iR: 1, xR: .2, yR: 1.24, zR: .36, fxR: 0, fyR: 1, fzR: .15, bxR: 0, byR: 0, bzR: 1, gR: 10, pR: 30 }], [.2, { xR: .32, nr: 5 }], [.42, { xR: .14, nr: -5 }], [.64, { xR: .32, nr: 5 }], [.86, { xR: .14, nr: 0 }], [1.15, { iR: 0 }]] },
  // lays something flat on a saddle, or takes it off
  taruh: { in: .28, calm: .3, k: [[0, { sp: 8, np: 14, i: 1, x: .17, y: 1.0, z: .34, fx: -.2, fy: 0, fz: 1, bx: 0, by: 1, bz: 0, g: 26, p: 14 }], [.45, { sp: 17, cp: 6, y: .92, z: .56 }], [.75, { g: 6, by: -1, y: .96 }], [1.0, { y: .9 }], [1.15, { y: .97 }], [1.45, { sp: 2, cp: 0, i: 0, np: 2 }]] },
  bawaKardus: { loop: true, in: .3, calm: 1, k: [[0, { ...KEMPIT }], [1, {}]] },
  // over there, with the one hand that is free: in front of him to the left
  abaSeberang: { loop: true, in: .18, calm: .4, k: [[0, { cy: 14, ny: 14, iR: 1, xR: -.02, yR: 1.24, zR: .4, fxR: -.8, fyR: .3, fzR: .5, bxR: -.5, byR: 0, bzR: .8, gR: 10 }], [.26, { xR: -.16, zR: .34 }], [.52, { xR: -.02, zR: .4 }], [.62, {}]] },
}
morePoses(GERAK)
/** The same with something under the left arm: only the right one moves. */
for (const n of ['abaMundur', 'abaStop', 'abaYak', 'abaPeluit', 'tadah', 'abaUsah', 'abaSeberang']) { const c = GERAK[n]; morePoses({ [n + '1']: { ...c, k: c.k.map(([t, q]) => { const o: Record<string, number> = {}; for (const [k, v] of Object.entries(q as Record<string, number>)) { if (/^[a-z]+L$/.test(k)) continue; if (/^(i|x|y|z|f[xyz]|b[xyz]|g|p)$/.test(k)) o[k + 'R'] = v; else o[k] = v } return [t, t ? o : { ...o, ...KEMPIT }] as Clip['k'][number] }) } }) }

/** A piece of a noodle box, folded open once, with tape on it. */
function kardus() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#b98c57', roughness: .95 }), tape = new THREE.MeshStandardMaterial({ color: '#d9c08a', roughness: .5 }), tinta = new THREE.MeshStandardMaterial({ color: '#7a4a2c', roughness: .95 })
  const papan = (w: number, l: number, x: number, z: number, r: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, .012, l), m); o.position.set(x, -Math.abs(Math.sin(r)) * w * .5, z); o.rotation.z = r; o.castShadow = o.receiveShadow = true; g.add(o); return o }
  papan(.2, .62, 0, 0, 0); papan(.13, .62, .16, 0, -.62); papan(.13, .6, -.16, .01, .7); const t = new THREE.Mesh(new THREE.BoxGeometry(.045, .003, .63), tape); t.position.set(.015, .0075, 0); const k = new THREE.Mesh(new THREE.BoxGeometry(.09, .003, .13), tinta); k.position.set(-.045, .0075, .14); g.add(t, k); g.traverse(o => { o.userData.role = 'none' }); return g
}

/** how far he looks along your way, metres */ const JAUH = 5.5
/** One vehicle that you left somewhere he works. */
type Titip = { r: Ride; nama: string; t: number; /** the furthest you went away */ jauh: number; /** where it stood */ x: number; z: number }
type Kerja = Generator<void, void, void>

export class JuruParkir {
  /** a cat on this vehicle, see bersama.ts */ kucing: (r: Ride) => boolean = () => false
  buku: BukuParkir = {}; a: Actor | null = null; /** what he is doing, for tests */ step = ''; /** he always comes: for tests */ pasti = false
  private w: Jalan | null = null; private g = new Gaya(); private kerja: Kerja | null = null; private titip: Titip | null = null; private was: Ride | null = null; private kardus: THREE.Group | null = null; private kKe: Ride | null = null; private masih = new Map<string, number>(); /** who he is as long as he still walks about in his street */ private lama = new Map<string, { a: Actor; p: Actor['p'] }>();
  constructor(private p: Panggung) {}

  /* ---------------- him, for each street ---------------- */
  private kunci(n: string) { let h = 7; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
  /** Always the same man in the same street. */
  rupa(n: string): CastLook { const r = new Rng(this.kunci(n)); r.next(); return castAs('parkir', r.int(1, 11), r.int(1, 9999), r.next()) }
  ingat(n: string): Ingat { return this.buku[n] ?? { utang: 0, bayar: 0, jam: -99 } }
  /** Is this the sort of place where he makes a living? */
  cocok(r: Ride): string | null {
    const h = this.p.h, H = this.p.now.hour, n = h.nama(r.x, r.z); if (/^Pos Polisi/.test(n) || H < PARKIR.jam[0] || H > PARKIR.jam[1] || r.dinas || h.gang(r.x, r.z)) return null; if (!this.pasti && this.kunci(n) % 100 >= PARKIR.jalan * 100) return null
    if (h.shops.some(s => hypot(s.serve.x - r.x, s.serve.z - r.z) < PARKIR.toko && isOpen(s, H))) return n; let k = 0; for (const q of h.rides.all) if (q !== r && !q.driver && abs(q.x - r.x) < 9 && abs(q.z - r.z) < 9 && ++k >= PARKIR.deret) return n; return null
  }

  /* ---------------- every frame ---------------- */
  update() {
    const p = this.p, r = p.h.naik(); if (r !== this.was) { const w = this.was; this.was = r; if (w && !r) this.turun(w); else if (r && this.titip && r !== this.titip.r) this.bubar() }
    const T = this.titip; if (T) { T.t += p.dt; T.jauh = max(T.jauh, jarak(T.r, p.P)); if (!r && (hypot(T.r.x - T.x, T.r.z - T.z) > 4 || T.jauh > 260 && jarak(T.r, p.P) > 200)) { this.titip = null; if (!this.a) this.kerja = null } }
    if (this.kerja && ((p.h.gawat() && this.a) || (T && !p.h.rides.all.includes(T.r)))) this.bubar(); if (this.kerja?.next().done) this.selesai()
    if (this.kKe && this.kardus) this.jok()
    if (this.a && !this.bertopi && p.now.rain > .3 && (this.step === 'siap' || this.step === 'jaga') && !this.g.nama.startsWith('taruh')) { this.bertopi = true; if (this.kardus && !this.kKe) this.gusur(); this.pasangT = 1.35; p.topi(this.a, true) } if (this.pasangT > 0) this.pasangT -= p.dt
  }
  private bertopi = false; private pasangT = 0
  /** Our cardboard lies on this seat. */
  diJok(r: Ride) { return this.kKe === r }
  gesture(dt: number) { if (!this.a) return; if (this.pasangT > 0) strike(this.a.p, 'pasangKresek' as PoseName, dt); else this.g.pasang(this.a.p, dt) }
  /** You got off here. */
  private turun(r: Ride) {
    const n = this.cocok(r); if (this.a) { if (this.titip?.r === r && jarak(this.a, r) < 8) { this.titip.x = r.x; this.titip.z = r.z; return } this.titip = null; if (this.step !== 'geleng' && this.step !== 'pulang') this.kerja = this.pulang(); return } this.titip = null; this.kerja = null
    if (!n || this.p.h.gawat() || (this.masih.get(n) ?? 0) > this.p.t) return; const I = this.ingat(n); if (!this.pasti && !this.p.r.chance(I.utang || I.bayar ? .9 : PARKIR.datang)) return
    this.titip = { r, nama: n, t: 0, jauh: 0, x: r.x, z: r.z }; void wardrobe.warm([this.rupa(n)]); this.kerja = this.layani(this.titip)
  }
  /** With the cardboard under one arm everything is done with the other. */
  private act(n: string, mirror = false) { if (this.kardus && !this.kKe && n !== 'taruh') { if (n === 'abaSisi') { n = mirror ? 'abaYak1' : 'abaSeberang1'; mirror = false } else if (n === 'abaYak') { n = mirror ? 'abaSeberang1' : 'abaYak1'; mirror = false } else if (!n) n = 'bawaKardus'; else if (/^(aba|tadah)/.test(n) && !n.endsWith('1')) n += '1' } this.g.set(n, { mirror }) }
  private kata(k: keyof typeof KATA, o: Record<string, string> = {}) { if (this.a) this.p.kata(this.a, KATA[k], o, k === 'op' || k === 'awas' ? .5 /* now or never */ : 3) }
  private *tunggu(s: number): Kerja { for (; s > 0; s -= this.p.dt) yield }

  /** Where he stands: beside the back of the vehicle, in the picture and out of the way. */
  private pos(r: Ride): XZ | null { // asked every frame, looked at twice a second
    const L = this.posL; if (L && L.r === r && this.p.t - L.t < .5 && hypot(L.x - r.x, L.z - r.z) < .2 && abs(L.a - r.heading) < .1) return L.q; const q = this.cariPos(r); this.posL = { r, t: this.p.t, x: r.x, z: r.z, a: r.heading, q }; return q
  }
  private posL: { r: Ride; t: number; x: number; z: number; a: number; q: XZ | null } | null = null
  private cariPos(r: Ride): XZ | null {
    const [w, l] = ukuran(r), N = this.p.nav, R = this.p.h.land, e = R.road(pada(r, w + 1.2, -l).x, pada(r, w + 1.2, -l).z).d >= R.road(pada(r, -w - 1.2, -l).x, pada(r, -w - 1.2, -l).z).d ? 1 : -1; let best: XZ | null = null, top = 1e9
    for (const [i, [a, b]] of TEMPAT.entries()) for (const s of [e, -e]) { const q = pada(r, s * (w + a), b < 0 ? -l + b : b > 5 ? l + b - 5 : 0), d = R.road(q.x, q.z).d; if (!N.clear(q.x, q.z) || this.p.h.block({ ...q }, .5)) continue; const c = i * 1.1 + (s === e ? 0 : .8) + (d < 0 ? 3 + min(3, -d) * 1.5 : 0) + (this.p.bebas(q, r) ? 0 : 4) + (this.p.h.people.near(q.x, q.z, .75, true).some(o => o !== this.a) ? 2.5 : 0) /* not on somebody's toes, under the eaves in the rain */ - min(1.5, jarak(q, this.p.P) * .3); if (c < top) { top = c; best = q } } return best
  }

  /* ---------------- the scene ---------------- */
  private *layani(T: Titip): Kerja {
    const p = this.p, h = p.h, I = this.ingat(T.nama); this.step = 'menunggu'
    // whoever paid last time: he keeps an eye on it from the beginning
    if (!I.utang && I.bayar) { yield* this.tunggu(p.r.range(2.5, 5)); while (T.jauh < 5 && T.t < 16 && h.naik() !== T.r) yield; if (h.naik() !== T.r && (yield* this.datang(T, 1.35, this.panas(T.r)))) yield* this.jaga(T) }
    for (;;) {
      this.step = this.a ? this.step : 'menunggu'
      let dulu = 0; while (!this.a) { // you come back, or you have been standing there for a while
        const d = jarak(T.r, p.P), on = h.naik() === T.r; if (on || (d < 24 && d < dulu - .02 && T.jauh > 9.5 && d < T.jauh - 3 /* on your way back, not walking round a corner */) || (d < 9 && T.t > 16 && !h.life.busy)) { if (on && abs(T.r.speed) > 2.2) return; if (yield* this.datang(T, on ? 3.1 : 1.9)) break; if (h.naik() === T.r) { if (abs(T.r.speed) > 1.5) return } else yield* this.tunggu(1.2) } dulu = d; yield }
      let lama = 0; while (h.naik() !== T.r) { // beside it, waiting for you
        const q = this.pos(T.r); this.step = 'siap'; if (q && jarak(q, this.a!) > .5) p.ke(this.w!, q.x, q.z, 1.5); else p.diam(this.w!, p.P.x, p.P.z); p.tatap(this.a!, p.P.x, p.P.z); lama = jarak(p.P, T.r) > 24 ? lama + p.dt : 0; if (lama > 7) { this.act(''); yield* this.pulang(); break } yield }
      if (!this.a) { T.jauh = 0; T.t = 0; continue } if ((yield* this.pandu(T)) === 'turun') continue; return
    }
  }
  /** Sun on a saddle. */
  private panas(r: Ride) { const N = this.p.now; return !r.car && N.hour > 8.4 && N.hour < 16.8 && N.rain < .15 }

  /** From behind something to his place. False: no way, or you were gone before he got here. */
  private *datang(T: Titip, laju: number, kardusnya = false): Generator<void, boolean, void> {
    const p = this.p, q = this.pos(T.r), H = p.h.people; if (!q) return false; this.step = 'datang'; const o = this.lama.get(T.nama), ada = !!o && H.all.includes(o.a as never) && o.a.p === o.p && jarak(o.a, q) < 70; if (ada && o!.a.by !== null) return false; let S: { x: number; z: number; way: number[] } | null
    if (ada) { const W: number[] = []; let ok: boolean | null; while ((ok = p.cari(o!.a, q, W)) === null) yield; if (!ok || o!.a.by !== null) return false; S = { x: o!.a.x, z: o!.a.z, way: W } /* he has never left */ } else S = yield* p.sembunyi(q, 7, laju < 1.5 ? 24 : 17, laju < 1.5 && jarak(q, p.P) < 45); if (!S) return false; if (p.h.naik() === T.r && abs(T.r.speed) > 2.5) return false
    if (!ada && p.tampak(S.x, S.z)) return false; const a = ada ? o!.a : H.add(this.rupa(T.nama), { ...S, a: atan2((S.way[0] ?? q.x) - S.x, (S.way[1] ?? q.z) - S.z) }); (a.p as { gear?: boolean }).gear = false; H.take(a, KAMI); this.lama.set(T.nama, { a, p: a.p }); if (p.now.rain > .15) p.topi(a, true, true); this.a = a; this.bertopi = p.now.rain > .15; this.pasangT = 0; this.w = p.jalan(a); this.g = new Gaya(); if (kardusnya) this.pegang()
    this.w.way = S.way; this.w.gx = q.x; this.w.gz = q.z; this.w.look = 2.5; let t = 0, said = false, cek = 0, to = q
    for (; t < 26; t += p.dt) {
      const on = p.h.naik() === T.r, d = jarak(a, to); if (on) { if (!said && d > 2.5) { said = true; this.peluit(2); this.kata('datang') } if (d < 7 && p.melihat(a, T.r.x, T.r.z, .2) && t > .5) break; if (abs(T.r.speed) > 3 && d > 9) break }
      if ((cek -= p.dt) < 0) { cek = 1; const n = this.pos(T.r); if (n && jarak(n, to) > 1) to = n } if (p.ke(this.w, to.x, to.z, on ? 3.3 : jarak(p.P, T.r) < 9 ? max(laju, 2.7) : laju) < .25) break; if (this.kardus && !this.kKe) this.act('bawaKardus'); p.tatap(a, T.r.x, T.r.z); yield
    }
    if (this.kardus && !this.kKe) this.act('bawaKardus'); else this.act(''); return true
  }

  /** A regular: cardboard on the saddle, and he stands there until you come back. */
  private *jaga(T: Titip): Kerja {
    const p = this.p, h = p.h, a = this.a!, w = this.w!; this.step = 'jaga'; if (jarak(a, p.P) < 26) this.kata('jaga')
    if (this.kardus && !h.naik()) { const q = this.sebelah(T.r); if (q && (yield* this.ke(q, 1.2, () => !!h.naik() || h.menuju() === T.r))) { p.diam(w, T.r.x, T.r.z); while (p.diam(w, T.r.x, T.r.z, 5) > .3) yield; if (!this.kucing(T.r)) { this.act('taruh'); yield* this.tunggu(.62); if (!h.naik()) this.kKe = T.r; yield* this.tunggu(.85); this.act('') } } }
    for (let lirik = 3, L: XZ = p.P, t = 0; h.naik() !== T.r; t += p.dt) { // people walk by, he looks after them
      const d = jarak(p.P, T.r); if (d < 6.5 && t > 1 && (T.jauh > 9 || t > 14)) break; if (T.jauh > 90 && d > 90) { if (jarak(a, p.P) > 90 && !p.tampak(a.x, a.z)) { this.hilang(); while (jarak(p.P, T.r) > 70) yield; T.jauh = 60; return } }
      const q = this.pos(T.r); if (q && jarak(q, a) > .6) p.ke(w, q.x, q.z, 1.25); else { if ((lirik -= p.dt) < 0) { lirik = p.r.range(2.5, 6); const N = h.people.near(a.x, a.z, 12).filter(o => o !== a && !o.p.sit); L = N.length && p.r.chance(.7) ? p.r.pick(N) : T.r } p.diam(w, T.r.x, T.r.z, 2); p.tatap(a, L.x, L.z) } yield
    }
    if (h.naik() === T.r) return; const punya = !!this.kKe; this.kata(this.kucing(T.r) ? 'kucing' : p.now.rain > .25 ? 'basah' : punya ? 'adem' : 'aman'); if (punya) { const q = this.sebelah(T.r); if (q && (yield* this.ke(q, 2, () => h.naik() === T.r))) { while (p.diam(w, T.r.x, T.r.z, 7) > .3 && h.naik() !== T.r) yield; if (h.naik() !== T.r) { this.act('taruh'); yield* this.tunggu(.5); if (h.naik() !== T.r && this.kKe) { this.kKe = null; this.pegang() } yield* this.tunggu(.3); this.act('bawaKardus') } } }
  }
  /** Beside the saddle, on the side where there is room. */
  private sebelah(r: Ride): XZ | null { const [w] = ukuran(r), a = this.a!; return [1, -1].map(s => pada(r, s * (w + .52), -.3)).filter(q => this.p.nav.clear(q.x, q.z)).sort((q, s) => jarak(q, a) - jarak(s, a))[0] ?? null }
  private *ke(q: XZ, v: number, stop: () => boolean = () => false): Generator<void, boolean, void> { for (let t = 0; t < 9; t += this.p.dt) { if (stop()) return false; if (this.p.ke(this.w!, q.x, q.z, v) < .14) return true; yield } return false }

  /* ---- waving you out ---- */
  /** How much room there is behind (-1) or ahead (1), metres, on your left and on your right. `belok`: when you turn that way at once. What stops wheels counts, not only what stops feet. */
  private ruang(r: Ride, arah: 1 | -1, belok = 0): [number, number] {
    const h = this.p.h, roda = h.rides['place'], [w, l] = ukuran(r), o: [number, number] = [JAUH, JAUH], s = sin(r.heading + belok) * arah, c = cos(r.heading + belok) * arah; for (const i of [0, 1]) { const b = pada(r, (i ? -1 : 1) * w * .9, arah * l); for (let d = .4; d < JAUH; d += .4) { const x = b.x + s * d, z = b.z + c * d, q = { x, z }, kena = () => hypot(q.x - x, q.z - z) > .02; if (roda.collide(q, .2) && kena() || h.place.collide(q, .2) && kena() || h.block({ x, z }, .2)) { o[i] = max(0, d - .2); break } } } return o
  }
  /** The way out, looked at anew every time before he opens his mouth. `s`: 1 to your left, -1 to your right. */
  private arah(r: Ride, back: [number, number], fr: [number, number]): { k: 'lurus' | 'mundur' | 'belok' | 'sempit'; s: 1 | -1 } {
    const R = this.p.h.land, [w, l] = ukuran(r), jalan = (x: number, f: number) => { const q = pada(r, x, f); return R.road(q.x, q.z).d }, dp = min(...fr), bk = min(...back), s: 1 | -1 = jalan(w + 1.6, l + 1) < jalan(-w - 1.6, l + 1) ? 1 : -1; if (bk > 2.4 && (dp < 1 || jalan(0, -l - 2) < jalan(0, l + 2) - .6)) return { k: 'mundur', s }
    const trotoar = jalan(0, 0) > -.2 && jalan(0, l + 4.5) > -.2 /* straight on he stays on the pavement, and there is always a tree at the end of it: rather to the road */; if (dp > 4 && !trotoar) return { k: 'lurus', s }
    if (dp > 1.8) for (const q of (s > 0 ? [1, -1] : [-1, 1]) as (1 | -1)[]) if (jalan(q * (w + 1.6), l + 1.5) < (trotoar ? jalan(0, 0) - .5 : .3) && min(...this.ruang(r, 1, q * .7)) > 3) return { k: 'belok', s: q }
    if (dp > 4) return { k: 'lurus', s }
    return { k: bk > 1.4 ? 'mundur' : dp > 2.6 ? 'lurus' : 'sempit', s }
  }
  private *pandu(T: Titip): Generator<void, 'turun' | 'jalan', void> {
    const p = this.p, h = p.h, a = this.a!, w = this.w!, r = T.r, I = this.ingat(T.nama); this.step = 'pandu'; if (this.kKe) { this.gusur(); this.kata('duduk') }
    const malas = I.utang >= PARKIR.buku, gratis = !I.utang && h.state.hours - I.jam < PARKIR.lunas && I.bayar > 0; let back = this.ruang(r, -1), fr = this.ruang(r, 1), ke = this.arah(r, back, fr)
    if (malas) { this.kata('malas') } else { this.peluit(1); this.act('abaPeluit') } let t = 0, diam = 0, kataT = malas ? 2.4 : 1.05, cek = 0, bayar = gratis || false, minta = false, jalan = false, dijalan = false, said = '', henti = 0, /* he stands where it has to pass */ dijalur = () => { const [x, z] = dari(r, a.x, a.z), [W, H] = ukuran(r); return abs(x) < W + .85 && (ke.k === 'mundur' ? z < H * .6 : z > -H * .6) }, tuju: XZ | null = null, tempatT = 0, dulu = 0, nabrak = false; const sebut = (k: string) => this.kata(k as keyof typeof KATA, { s: ke.s > 0 ? 'kiri' : 'kanan', S: ke.s > 0 ? 'Kiri' : 'Kanan' })
    for (;; t += p.dt) {
      if (h.naik() !== r) { this.act(''); return 'turun' } const v = r.speed, d = sela(r, a.x, a.z); if (hypot(r.x - T.x, r.z - T.z) > .9) jalan = true
      // it went wrong all the same
      if (!nabrak && !malas && t > 1 && (abs(dulu) - abs(v) > 1.1 || abs(dulu) > 1 && h.rides.fx.bump > .3)) { nabrak = true; this.act('geleng'); this.kata('tabrak'); said = 'tabrak'; kataT = 2.8 } dulu = v
      // out of the way when it comes at him
      const [X, Z] = dari(r, a.x, a.z), [W, H] = ukuran(r); if (abs(v) > .35 && d < 1.15 + abs(v) * .45 && abs(X) < W + .85 && Z * v > -H * .6 * abs(v)) { const e = X < 0 ? -1 : 1, q = [pada(r, e * (W + 1.6), Z), pada(r, e * (W + 1.1), Z - Math.sign(v) * 1.2), pada(r, -e * (W + 1.6), Z)].find(q => p.nav.clear(q.x, q.z)) ?? pada(r, e * (W + 1), Z - Math.sign(v) * 1.4); p.ke(w, q.x, q.z, 3.4); if (d < .5 && kataT < .8) { this.kata('awas'); kataT = 1.6 } this.act(''); p.tatap(a, r.x, r.z); yield; continue }
      if (!jalan && !minta && (tempatT -= p.dt) < 0) { tempatT = .4; const q = this.pos(r); tuju = q && jarak(q, a) > (dijalur() ? .3 : 1) ? q : null } if (tuju && !jalan) { if (p.ke(w, tuju.x, tuju.z, 2.8) < .3) tuju = null; this.act(t < 1.05 ? this.g.nama : ''); p.tatap(a, r.x, r.z); kataT -= p.dt; if (kataT < 0 && !said && !malas && (!dijalur() || t > 4)) { ke = this.arah(r, this.ruang(r, -1), this.ruang(r, 1)); said = ke.k; sebut(said); kataT = 1.7 } yield; continue }
      p.diam(w, r.x, r.z, 3.4); p.tatap(a, r.x, r.z)
      // stay for a moment and he comes for his money
      diam = v > -.3 && v < 1.1 && d < 5.5 && t > 1.3 ? diam + p.dt : max(0, diam - p.dt * .6); if (!minta && diam > (jalan ? 1.3 : 2.4)) { if (gratis) { minta = true; this.act('abaUsah'); this.kata('sudah'); yield* this.tunggu(1.2); kataT = 1.4 } else { const o = yield* this.tagih(T); if (o === 'turun') return 'turun'; if (o === 'lunas') { bayar = minta = true; kataT = .9; diam = 0 } else if (o === 'kosong') { minta = bayar = true; kataT = 1 } else diam = 0 } }
      if (d > 8 || (abs(v) > 3.4 && d > 3.6)) { if (!bayar) yield* this.kabur(T); else { this.act(abs(v) > 1 ? 'abaYak' : ''); yield* this.tunggu(1.2) } this.act(''); this.selesaiSini(T); yield* this.pulang(); return 'jalan' }
      if (t > 40 && !jalan) { this.act(''); this.selesaiSini(T); yield* this.pulang(); return 'jalan' }
      if ((cek -= p.dt) < 0) { cek = abs(v) > .5 ? .1 : .3; back = this.ruang(r, -1); fr = this.ruang(r, 1); ke = this.arah(r, back, fr); dijalan ||= h.land.road(r.x, r.z).d < -.9 } kataT -= p.dt; henti = abs(v) < .25 ? henti + p.dt : 0
      if (malas) { if (kataT < 0) this.act(''); yield; continue }
      let k = said, pose = (this.g.nama as string).replace('1', ''), mir = false; const [L, R] = back, depan = min(...fr)
      if (v < -.25) { if (min(L, R) < .75) { k = 'op'; pose = 'abaStop' } else if (dijalan && depan > 4 && t > 1.5) { k = 'yak'; pose = 'abaYak' } else if (L < 2.6 && R > L + .7) { k = 'kanan'; pose = 'abaSisi'; mir = true } else if (R < 2.6 && L > R + .7) { k = 'kiri'; pose = 'abaSisi' } else { k = 'terus'; pose = 'abaMundur' } }
      else if (v > .3 || henti > .5 || t < 1.4) { // forward is only said when there is room for it
        if (v > .3 && depan < min(JAUH - .6, .8 + v * .7)) { k = 'op'; pose = 'abaStop' } else if (depan > 4 && dijalan) k = 'yak'; else k = v > .3 && ke.k === 'mundur' ? 'op' : v > .3 && said === 'belok' && ke.k === 'lurus' ? said /* he is just doing it */ : ke.k; if (k !== 'op') { pose = k === 'mundur' ? 'abaMundur' : k === 'belok' ? 'abaSisi' : k === 'sempit' ? 'abaStop' : 'abaYak'; mir = k === 'belok' ? ke.s < 0 : k !== 'mundur' && X > 0 } else pose = 'abaStop' }
      if (t > 1.05) { const beda = k !== said; if (kataT < 0 || (beda && k === 'op' && kataT < 1.3) || (beda && kataT < .7)) { if (beda || k === 'terus' || (k === 'op' && abs(v) > .3)) { sebut(k); said = k; kataT = k === 'terus' ? 2.1 : 1.7; if (k === 'yak' && beda) this.peluit(0) } else kataT = .4 } this.act(pose, mir) } yield
    }
  }
  /** Comes to the driver with an open hand. */
  private *tagih(T: Titip): Generator<void, 'lunas' | 'kosong' | 'pergi' | 'turun', void> {
    const p = this.p, h = p.h, a = this.a!, w = this.w!, r = T.r, I = this.ingat(T.nama), n = min(PARKIR.buku, I.utang) + 1, [hw] = ukuran(r); this.step = 'tagih'; this.act('')
    const pintu = () => { const c = r.car ? [-1] : [1, -1], z = r.car ? .1 : -.05; return c.map(s => pada(r, s * (hw + .62), z)).filter(q => p.nav.clear(q.x, q.z)).sort((q, s) => jarak(q, a) - jarak(s, a))[0] ?? pada(r, -hw - .62, -ukuran(r)[1] * .5) }; let q = pintu(); const lari = () => abs(r.speed) > 1.4 && sela(r, a.x, a.z) > 1.2
    this.p.kata(a, I.utang ? KATA.utang : KATA.tagih, { h: RIBU[n].toLowerCase(), H: RIBU[n] }); for (let t = 0; t < 7; t += p.dt) { if (h.naik() !== r) return 'turun'; if (lari() || sela(r, a.x, a.z) > 7) return 'pergi'; q = pintu(); p.tatap(a, r.x, r.z); if (p.ke(w, q.x, q.z, 1.7) < .2 || sela(r, a.x, a.z) < .5) break; yield }
    this.act('tadah'); let dapat = 0; for (let t = 0; t < 3.1; t += p.dt) { if (h.naik() !== r) { if (!dapat) return 'turun'; break } if (lari() && !dapat) { this.act(''); return 'pergi' } p.diam(w, r.x, r.z, 6); p.tatap(a, r.x, r.z); if (!dapat && t > 1) { // the notes change hands
        const m = h.state.d.money, k = min(n, Math.floor(m / PARKIR.tarif)); if (k < 1) { this.act('abaUsah'); this.kata('kosong'); yield* this.tunggu(1.3); this.act(''); return 'kosong' } dapat = k; h.state.pay(k * PARKIR.tarif, 'parkir'); p.nada(a.x, a.z, 16, (_, puff, v) => { puff(3400, .8, .07, .05 * v, 'bandpass'); puff(2600, .8, .09, .04 * v, 'bandpass', .09) }) } yield }
    const J = (this.buku[T.nama] = { utang: max(0, n - dapat), bayar: I.bayar + 1, jam: h.state.hours }); this.kata(J.utang ? 'sebagian' : I.utang ? 'lunas' : 'suwun'); this.act(''); const s = this.pos(r); if (s) yield* this.ke(s, 1.8, () => h.naik() !== r || abs(r.speed) > 1); this.step = 'pandu'; return 'lunas'
  }
  /** You are off, and he has nothing. */
  private *kabur(T: Titip): Kerja {
    const p = this.p, a = this.a!, w = this.w!, I = this.ingat(T.nama), r = T.r; this.step = 'geleng'; this.buku[T.nama] = { utang: min(9, I.utang + 1), bayar: I.bayar, jam: I.jam }
    // two steps after you, then he gives up
    for (let t = 0; t < .7; t += p.dt) { p.ke(w, r.x, r.z, 2.4); p.tatap(a, r.x, r.z); yield } p.kata(a, I.utang ? KATA.lagi : KATA.kabur, { k: r.car ? 'mobil' : 'motor' }); this.act('shout'); for (let t = 0; t < 1.1; t += p.dt) { p.diam(w, r.x, r.z, 6); p.tatap(a, r.x, r.z); yield }
    this.act('geleng'); for (let t = 0; t < 1.4; t += p.dt) { p.diam(w, r.x, r.z, 3); a.p.lookYaw = null; yield } this.act('')
    for (let t = 0, dekat = 0; t < 6; t += p.dt) { p.diam(w, r.x, r.z, 3); p.tatap(a, r.x, r.z); dekat = p.h.naik() === r && abs(r.speed) < 1 && sela(r, a.x, a.z) < 4.5 ? dekat + p.dt : 0; if (dekat > 1.1) { if ((yield* this.tagih(T)) !== 'pergi') return } yield } // second thoughts are welcome
  }
  private selesaiSini(T: Titip) { this.masih.set(T.nama, this.p.t + 25) }
  /** Back to wherever he came from. */
  private *pulang(): Kerja { this.step = 'pulang'; this.act(this.kardus && !this.kKe ? 'bawaKardus' : ''); const a = this.a; if (!a) return; yield* this.p.pergi(this.w!, 1.35); if (this.a !== a) return; if (jarak(a, this.p.P) > 9 && !this.p.tampak(a.x, a.z)) this.hilang(); else this.lepas() }

  /* ---------------- the end, in every way it can come ---------------- */
  private selesai() { this.kerja = null; if (this.a) this.lepas(); if (this.titip && this.p.h.naik() === this.titip.r) this.titip = null; this.step = '' }
  /** Out of the town; nobody sees it. */
  private hilang() { const a = this.a; if (!a) return; this.simpanKardus(); this.a = this.w = null; this.p.topi(a, false, true); this.p.h.people.remove(a) }
  /** From now on he is a passer-by like any other. */
  private lepas() { const a = this.a; if (!a) return; this.simpanKardus(); this.act(''); this.g.pasang(a.p, 0); a.p.lookYaw = null; this.a = this.w = null; if (a.by === KAMI) this.p.h.people.give(a); this.p.topi(a, false) }
  private simpanKardus() { if (this.kardus && !this.kKe) { if (this.a && this.p.bidang(this.a.x, this.a.z)) this.gusur(); else { this.kardus.removeFromParent(); this.kardus = null } } }
  /** Something bigger is going on. */
  bubar() { if (this.titip) this.masih.set(this.titip.nama, this.p.t + 12); this.kerja = null; this.titip = null; this.lepas(); this.step = '' }
  /** Somebody else needs him now: a fight, a fall, a shot. */
  lose(a: Actor) { if (a !== this.a) return false; if (this.titip) this.masih.set(this.titip.nama, this.p.t + 20); this.gusur(); this.kerja = null; this.titip = null; this.g.set(''); this.g.pasang(a.p, 0); a.p.lookYaw = null; this.a = this.w = null; this.step = ''; this.p.h.people.give(a); this.p.topi(a, false); return true }
  /** Everything from the start: a new place, another game. */
  calm() { this.kerja = null; this.titip = null; this.was = null; if (this.a) { const a = this.a; this.kardus?.removeFromParent(); this.kardus = null; this.kKe = null; this.a = this.w = null; this.g.set(''); this.g.pasang(a.p, 0); this.p.topi(a, false, true); this.p.h.people.remove(a) } if (this.kardus) { this.kardus.removeFromParent(); this.kardus = null; this.kKe = null } this.masih.clear(); this.lama.clear(); this.step = '' }

  /* ---------------- the cardboard ---------------- */
  /** Under his left arm. */
  private pegang() { if (this.kKe) this.gusur(); const k = (this.kardus ??= kardus()); k.position.set(.05, .06, .04); k.rotation.set(.1, 0, 1.45); k.scale.setScalar(1); this.a!.p.bones[7].add(k) }
  /** On the saddle, however the scooter leans. */
  private jok() { const r = this.kKe!, k = this.kardus!, m = this.p.h.rides['of'].get(r); if (!m || r.driver) { this.gusur(); return } if (k.parent !== this.p.h.scene) this.p.h.scene.add(k); if (r.g.parent) r.g.updateMatrix(); JOK.multiplyMatrices(m.mat, DUDUK).decompose(k.position, k.quaternion, k.scale) }
  /** It slides off and stays on the ground. */
  private gusur() { const k = this.kardus; if (!k) return; const r = this.kKe; this.kardus = this.kKe = null; const s = r ? r.heading + PI / 2 : this.p.r.range(0, 6); this.p.jatuh(k, { x: sin(s) * 1.1, y: .7, z: cos(s) * 1.1 }, v3(cos(s) * 2.5, .6, -sin(s) * 2.5), new THREE.Euler(0, s + .5, 0), .05, { tahan: 20, bunyi: () => this.p.nada(k.position.x, k.position.z, 18, (_, puff, v) => puff(700, .7, .12, .06 * v, 'lowpass')) }) }

  /** His whistle: 1 long and rolling, 2 two short ones, 0 one short. */
  private peluit(n: 0 | 1 | 2) { const a = this.a; if (!a) return; this.p.nada(a.x, a.z, 48, (tone, puff, k, pan) => { const s = (t: number, l: number, v: number) => { for (let i = 0, m = Math.round(l / .034); i < m; i++) { const f = 2820 + (i % 2) * 260 + Math.min(i, 5) * 22; tone(f, f * 1.015, .046, v * (i > m - 3 ? .6 : 1) * k, 'triangle', t + i * .034, 0, pan) } puff(3300, 2.5, l, v * .28 * k, 'bandpass', t) }; if (n === 1) s(0, .62, .05); else if (n === 2) { s(0, .16, .05); s(.27, .3, .05) } else s(0, .2, .042) }) }
}
/** [metres beside the body, behind it; 0: beside the middle; above 5: ahead of the nose] */
const TEMPAT: [number, number][] = [[1.4, -.55], [1.25, -1.5], [1.9, -.8], [1.1, -2.6], [2.3, -1.6], [1.5, 0], [.5, -3], [1.3, 6.3]]
const JOK = new THREE.Matrix4(), DUDUK = new THREE.Matrix4().compose(v3(0, SCOOTER.seat + .045, -.3), new THREE.Quaternion(), v3(1, 1, 1))
