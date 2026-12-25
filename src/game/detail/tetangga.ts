import { v3 } from '../../util'
import { morePoses } from '../poses'
import { book, rec, whole } from '../save'
import type { Actor, XZ } from '../types'
import { bebas, lepaskan, pegang } from './bersama'
import { Gaya, KAMI, Panggung, jarak, type Jalan } from './panggung'
/* ------------------------------------------------------------------ *
 *  THE NEIGHBOURS. Take the same alley a few days running: first they *
 *  look, then they nod, then they say hello. Make trouble there and   *
 *  the doors are shut before you get to them.                         *
 * ------------------------------------------------------------------ */
const { sin, cos, max, atan2, abs } = Math
type Gang = { /** days on which you came through */ hari: number; /** the last one */ akhir: number; /** the doors stay shut until this day */ tutup: number }
export type BukuGang = Record<string, Gang>
export const cekGang = book(rec<Gang>({ hari: whole(0, 0, 9999), akhir: whole(0), tutup: whole(0) }), 200)
export const GANG = { /** metres in the alley that count as coming through */ lewat: 20, /** from this day on: a nod, a word, a chat */ angguk: 2, sapa: 3, akrab: 6, /** how many days they stay cross */ marah: 2 }
const KATA = {
  pagi: ['Pagi, Mas.', 'Pagi, Mas. Berangkat?', 'Monggo, Mas.'], siang: ['Siang, Mas. Panas, ya.', 'Monggo, Mas.', 'Dari mana, Mas?'], sore: ['Sore, Mas. Pulang?', 'Mari, Mas.', 'Sore, Mas. Sudah makan?'], malam: ['Malam, Mas. Ati-ati, gelap.', 'Monggo, Mas. Kok malam?', 'Malam, Mas. Pagarnya tolong ditutup.'],
  akrab: ['Mampir, Mas! Tehnya masih anget.', 'Lho, Mas! Kok kurusan?', 'Mas, kerja bakti Minggu, lho. Jangan pura-pura lupa.', 'Eh, Mas. Paketmu nyasar ke rumahku lagi.', 'Sudah kayak warga sini, Mas. Tinggal iurannya.'],
  tutup: ['Masuk, masuk. Orangnya lewat lagi.', 'Pintunya, Buk. Pintunya.', 'Bukan. Nggak ada orang di rumah.', 'Aduh, itu lagi.'],
}
morePoses({
  angguk: { in: .16, calm: .4, k: [[0, {}], [.22, { np: -7 }], [.46, { np: 17, sp: 3 }], [.74, { np: -2 }], [.98, { np: 9 }], [1.3, { np: 0, sp: 0 }]] },
  sapaTangan: { in: .22, calm: .35, k: [[0, { iR: 1, xR: .22, yR: 1.2, zR: .3, fxR: .1, fyR: 1, fzR: .3, bxR: 0, byR: 0, bzR: 1, gR: 10, pR: 20 }], [.3, { yR: 1.42, xR: .28, np: -4 }], [.5, { xR: .2 }], [.7, { xR: .31 }], [.9, { xR: .2, np: 8 }], [1.1, { xR: .29, np: 0 }], [1.5, { iR: 0 }]] },
})
const GANG_INI = 'gang'
type Sikap = { a: Actor; g: Gaya; t: number; lama: number; hal: 'lihat' | 'angguk' | 'sapa'; said: boolean }
type Masuk = { a: Actor; w: Jalan; g: Gaya; kerja: Generator<void, void, void> }

export class Tetangga {
  buku: BukuGang = {}; /** the alley you are in */ di: string | null = null; private jauh = 0; private last: XZ = { x: 0, z: 0 }; private cek = 0; private sikap: Sikap[] = []; private masuk: Masuk[] = []; private temu = new WeakMap<Actor, number>(); private pintuT = 0; private sapaT = 0; /** for tests */ readonly catat = { pintu: 0, lihat: 0, angguk: 0, sapa: 0, masuk: 0 }
  constructor(private p: Panggung) {}
  marah(n: string) { return (this.buku[n]?.tutup ?? 0) >= this.p.h.state.d.day }
  /** Something bad happened here: a brawl, a shot, a theft. */
  ribut(x: number, z: number) { const n = this.p.h.gang(x, z, 7); if (!n || !this.p.h.siap(x, z)) return; const G = (this.buku[n] ??= { hari: 0, akhir: 0, tutup: 0 }); G.tutup = this.p.h.state.d.day + GANG.marah - 1 }

  update() {
    const p = this.p, h = p.h, P = p.P; if ((this.cek -= p.dt) < 0) { this.cek = .25; this.lihat() }
    for (let i = this.sikap.length - 1; i >= 0; i--) { const S = this.sikap[i], a = S.a, w = (a as { w?: { hold: number; face: number | null } | null }).w; if ((S.t += p.dt) > S.lama || a.by !== null || jarak(a, P) > 16 || h.gawat()) { this.sudah(S); if (w && S.hal === 'sapa') w.face = null; this.sikap.splice(i, 1); continue }
      p.tatap(a, P.x, P.z); if (S.hal === 'sapa' && w) { w.hold = max(w.hold, .3); w.face = atan2(P.x - a.x, P.z - a.z) } if (!S.said && S.t > (S.hal === 'lihat' ? 99 : .45)) { S.said = true; S.g.set(S.hal === 'angguk' ? 'angguk' : 'sapaTangan'); if (S.hal === 'sapa') { const H = p.now.hour, G = this.buku[this.di ?? '']; p.kata(a, G && G.hari >= GANG.akrab && p.r.chance(.6) ? KATA.akrab : H < 4 || H > 18.3 ? KATA.malam : H < 10.5 ? KATA.pagi : H < 14.8 ? KATA.siang : KATA.sore, undefined, 0) } } if (S.said && S.t > 2) S.g.set('') }
    for (let i = this.masuk.length - 1; i >= 0; i--) { const M = this.masuk[i]; if (M.a.by !== KAMI) { this.masuk.splice(i, 1); continue } if (M.kerja.next().done) this.lepas(M) }
  }
  gesture(dt: number) { for (const S of this.sikap) if (S.a.by === null) S.g.pasang(S.a.p, dt); for (const M of this.masuk) M.g.pasang(M.a.p, dt) }

  private lihat() {
    const p = this.p, h = p.h, P = p.P, n = h.gang(P.x, P.z), step = jarak(P, this.last); this.last.x = P.x; this.last.z = P.z; this.pintuT -= .25; this.sapaT -= .25
    if (n !== this.di) { this.di = n; this.jauh = 0 } if (!n) return; const day = h.state.d.day, G = this.buku[n], v = abs(p.now.player.speed); if (step < 5) this.jauh += step
    if (this.jauh > GANG.lewat && (!G || G.akhir !== day) && !this.marah(n)) this.buku[n] = { hari: (G?.hari ?? 0) + 1, akhir: day, tutup: G?.tutup ?? 0 }
    if (v > 7 || h.gawat() || h.sibuk()) return; const marah = this.marah(n); if (marah && step > .15 && this.pintuT < 0) this.pintu()
    // days you came before today, and today as soon as it counts
    const k = marah ? 0 : G ? G.hari + (G.akhir === day ? 0 : 1) : 1; if (this.sikap.length > 1 || this.masuk.length > 1) return
    for (const a of h.people.near(P.x, P.z, marah ? 15 : 9)) {
      const w = (a as { w?: { party?: unknown; lead?: unknown; role?: string } | null }).w, d = jarak(a, P); if (a.by !== null || a.p.look.kid || a.p.sit || !w || w.role === 'sit' || w.lead || h.gang(a.x, a.z) !== n || !bebas(a.p) || (this.temu.get(a) ?? 0) > p.t || !p.melihat(a, P.x, P.z, marah ? -.5 : .05)) continue
      if (marah) { if (d < 4 || !h.people.take(a, KAMI)) continue; this.temu.set(a, p.t + 60); this.catat.masuk++; const M = { a, w: p.jalan(a), g: new Gaya() } as Masuk; M.kerja = this.pulang(M); this.masuk.push(M); return }
      if (d < 1.6 || this.sapaT > 0 || !pegang(a.p, GANG_INI)) continue; this.temu.set(a, p.t + 90); const hal = k >= GANG.sapa ? 'sapa' : k >= GANG.angguk ? 'angguk' : 'lihat'; this.sapaT = hal === 'sapa' ? 5 : 2; this.catat[hal]++; this.sikap.push({ a, g: new Gaya(), t: 0, lama: hal === 'lihat' ? 2.8 : 2.4, hal, said: false }); return
    }
  }
  /** Looked, nodded, said hello: on with the day. */
  private sudah(S: Sikap) { S.g.set(''); S.g.pasang(S.a.p, 0); lepaskan(S.a.p, GANG_INI); if (S.a.by === null) S.a.p.lookYaw = null }
  /** Sees you, turns round, goes in. */
  private *pulang(M: Masuk): Generator<void, void, void> {
    const p = this.p, { a, w } = M; for (let t = 0; t < .9; t += p.dt) { p.diam(w, p.P.x, p.P.z, 3); p.tatap(a, p.P.x, p.P.z); yield } if (jarak(a, p.P) < 18) p.kata(a, KATA.tutup); a.p.lookYaw = null; yield* p.pergi(w, 2.2); if (!p.tampak(a.x, a.z)) { this.blam(a.x, a.z, true); for (let t = 0; t < 14 && !p.tampak(a.x, a.z); t += p.dt) { a.v = 0; yield } }
  }
  /** Somewhere beside you, a little ahead: a door, and the bolt after it. */
  private pintu() {
    const p = this.p, h = p.h, a = p.now.player.heading, s = p.r.chance(.5) ? 1 : -1, x = p.P.x + sin(a) * p.r.range(2, 7), z = p.P.z + cos(a) * p.r.range(2, 7), A = v3(x, h.place.h(x, z) + 1.3, z), D = v3(cos(a) * s, 0, -sin(a) * s), L = h.ray(A, D, 7); if (L > 6.5) { this.pintuT = .8; return } this.pintuT = p.r.range(3.5, 7); this.blam(x + D.x * L, z + D.z * L, p.r.chance(.6))
  }
  private blam(x: number, z: number, grendel: boolean) { this.catat.pintu++; this.p.nada(x, z, 24, (tone, puff, k, pan) => { tone(420, 330, .12, .012 * k, 'sawtooth', 0, 900, pan); puff(180, .8, .2, .34 * k, 'lowpass', .16); puff(1400, 1, .05, .09 * k, 'bandpass', .16); if (grendel) { tone(1900, 1500, .03, .03 * k, 'square', .52, 0, pan); tone(1300, 900, .04, .035 * k, 'square', .6, 0, pan) } }) }
  private lepas(M: Masuk) { const i = this.masuk.indexOf(M); if (i >= 0) this.masuk.splice(i, 1); M.g.set(''); M.g.pasang(M.a.p, 0); M.a.p.lookYaw = null; if (M.a.by === KAMI) this.p.h.people.give(M.a) }
  lose(a: Actor) { const M = this.masuk.find(q => q.a === a); if (!M) return false; this.lepas(M); return true }
  calm() { for (const M of [...this.masuk]) this.lepas(M); for (const S of this.sikap) this.sudah(S); this.sikap.length = 0; this.di = null; this.jauh = 0 }
}
