import { book, rec, text, whole } from '../save'
import type { Stall } from '../shops'
import type { Actor } from '../types'
import { Panggung, jarak } from './panggung'
/* ------------------------------------------------------------------ *
 *  THE WARUNG REMEMBERS. Whoever sold you something knows it the next *
 *  time, how you like it included, and has it ready on the board      *
 *  before you ask. Order something else and there is a word about it. *
 * ------------------------------------------------------------------ */
const { atan2 } = Math
type Ingat = { /** the last order */ item: string; /** how often in a row, and how often at all */ sama: number; kali: number; hari: number }
export type BukuWarung = Record<string, Ingat>
export const cekWarung = book(rec<Ingat>({ item: text('', 60), sama: whole(1, 0, 9999), kali: whole(1, 0, 9999), hari: whole(1, 0) }), 400)
/** How you like it. Nobody ever told them, and they are right all the same. */
const CARA: [RegExp, string[]][] = [
  [/bakso|pentol|cilok/i, ['Tanpa seledri, ya.', 'Kuahnya dibanyakin, ya.', 'Saosnya dikit aja, ya.']], [/rawon|soto|krengseng|pecel|nasi|lodeh|sup|gulai|urap/i, ['Nggak pakai kecambah, ya.', 'Sambalnya dipisah, ya.', 'Nasinya separuh, ya.', 'Kerupuknya dua, kan?']], [/mi\b|mie|bakmi/i, ['Telurnya setengah matang, ya.', 'Sayurnya yang banyak, ya.']],
  [/kopi/i, ['Gulanya satu sendok, ya.', 'Ampasnya biar turun dulu, ya.']], [/teh|jahe|stmj|susu|wedang|jeruk|air/i, ['Gulanya dikit, ya.', 'Nggak terlalu panas, ya.', 'Gelas yang besar, kan?']], [/es\b|yogurt/i, ['Esnya dikit, ya. Pilek kan?', 'Sirupnya jangan pelit, ya.']],
  [/weci|tahu|goreng|menjes|martabak|tempe/i, ['Cabainya lima, ya.', 'Yang pinggirnya garing, kan?', 'Dipotong-potong, ya.']], [/jagung/i, ['Pedasnya dikit, ya.', 'Yang agak gosong, kan?']], [/roti|donat|bolu|pisang|ketan|angsle/i, ['Yang masih anget, ya.', 'Kejunya dibanyakin, ya.']], [/sate/i, ['Bumbunya dibanyakin, ya.', 'Lontongnya satu, ya.']],
  [/apel|jeruk|stroberi|buah/i, ['Yang nggak penyok, ya.', 'Tak pilihkan yang manis.']], [/oli|ban|rem|bunyi/i, ['Bunyinya masih sama?', 'Kali ini semoga awet.']], [/data|pulsa/i, ['Nomornya masih yang itu, kan?', 'Sudah habis lagi?']],
]
const KATA = {
  lagi: ['{i} lagi, Mas? {c}', '{i} lagi, ya? {c}', 'Mas, {j} lagi? {c}'], biasa: ['Yang biasa, Mas? {i}. {c}', 'Sudah tak siapin separuh. {i}, kan? {c}', '{i}. {c} Hafal aku, Mas.'], lama: ['Lho, lama nggak kelihatan! {i}, ta? {c}', 'Ke mana aja, Mas? {i} masih ada, lho. {c}'],
  siap: ['Siap. Kayak biasanya.', 'Nah, kan. Tak bilang apa.', 'Siap, Mas. Nggak usah bilang.'], ganti: ['Lho, tumben {k}. {i}nya kenapa?', 'Ganti {k}? Yo wis. {i}nya tak simpan.', '{k}? Wah, lagi banyak pikiran, Mas?', 'Lho, nggak {j}? Yo wis, {k}.'], balik: ['Nah, balik ke {k}. Yang kemarin nggak cocok?'],
}
/** hours after an order in which he does not offer it again */ const KENYANG = 2.5
const kecil = (s: string) => s[0].toLowerCase() + s.slice(1), pendek = (s: string) => s.split(',')[0]

export class Warung {
  buku: BukuWarung = {}; private cek = 0; /** greeted, until you have gone away */ private disapa = new Set<Stall>(); private kunci = new Map<Stall, string>(); private lalu = new Map<Stall, string>(); /** the hour of your last order here, counted from the first day */ private jam = new Map<Stall, number>(); private toleh: { a: Actor; t: number } | null = null
  constructor(private p: Panggung) {
    const h = p.h; h.life.sapa = (s, item) => this.jawab(s as Stall, item); h.bus.on(e => { if (e.t !== 'sale' || !e.player) return; const s = h.shops.find(q => q.id === e.shop); if (!s) return; const k = this.nama(s), I = this.buku[k], hari = h.state.d.day; if (I && I.item !== e.item) this.lalu.set(s, I.item); this.buku[k] = { item: e.item, sama: I?.item === e.item ? I.sama + 1 : 1, kali: (I?.kali ?? 0) + 1, hari }; this.disapa.add(s); this.jam.set(s, h.state.hours) })
  }
  /** Name and street: stays the same when the map is made anew. */
  nama(s: Stall) { let k = this.kunci.get(s); if (!k) this.kunci.set(s, (k = `${s.name} @ ${this.p.h.nama(s.serve.x, s.serve.z)}`)); return k }
  /** How you like this one: the same shop always says the same. */
  cara(s: Stall, item: string) { const L = CARA.find(([r]) => r.test(item))?.[1]; if (!L) return ''; let h = 3; for (const c of s.name + item) h = (h * 33 + c.charCodeAt(0)) >>> 0; return L[h % L.length] }
  private isi(t: string, o: Record<string, string>) { return t.replace(/\{(\w)\}/g, (_, k: string) => o[k] ?? '').replace(/\s+/g, ' ').trim() }

  /** You come up to the counter: he starts. */
  update() {
    const p = this.p, h = p.h; if (this.toleh && (this.toleh.t -= p.dt) < 0) this.toleh = null; if ((this.cek -= p.dt) > 0) return; this.cek = .3
    for (const s of this.disapa) if (jarak(s.serve, p.P) > 15) this.disapa.delete(s); if (h.naik() || h.sibuk() || h.gawat() || h.life.busy || h.life.holding) return
    const d = h.life.near(4.6), s = d?.s; if (!d || !s || d.state !== 'open' || d.k?.job !== 'work' || this.disapa.has(s) || d.line.some(g => g.me) || d.phase === 1 || h.kaki.speed > 4.6) return
    const I = this.buku[this.nama(s)], n = I ? s.menu.findIndex(m => m.name === I.item) : -1; if (!I || n < 0 || h.state.hours - (this.jam.get(s) ?? -99) < KENYANG) return; this.disapa.add(s); h.life.tawarkan(s, n, I.kali)
    const o = { i: pendek(I.item), j: kecil(pendek(I.item)), c: this.cara(s, I.item) }, lama = h.state.d.day - I.hari >= 4; p.kata(d.k.a, this.isi(p.pilih(lama ? KATA.lama : I.sama > 2 ? KATA.biasa : KATA.lagi), o)); h.life['sayT'] = Math.max(h.life['sayT'], 2.4) /* and he does not chat with his neighbour in the same breath */; d.k.yaw = atan2(p.P.x - d.k.a.x, p.P.z - d.k.a.z); d.k.idle = Math.max(d.k.idle, 2.6)
  }
  /** What he says when he hears the order. */
  private jawab(s: Stall, item: { name: string }): readonly string[] | null {
    const I = this.buku[this.nama(s)]; if (!I) return null; const q = pendek(I.item) === pendek(item.name) ? (t: string) => t.replace(',', '') : pendek, o = { i: q(I.item), j: kecil(q(I.item)), k: kecil(q(item.name)) }; if (I.item === item.name) return KATA.siap; return [this.isi(this.p.pilih(this.lalu.get(s) === item.name ? KATA.balik : KATA.ganti), o)].map(t => t[0].toUpperCase() + t.slice(1))
  }
  calm() { this.disapa.clear(); this.toleh = null }
  muat(b: BukuWarung) { this.buku = b; this.lalu.clear(); this.jam.clear(); this.disapa.clear(); for (const s of this.p.h.shops) { const I = b[this.nama(s)]; this.p.h.life.tawarkan(s, -1, I?.kali ?? 0) } }
}
