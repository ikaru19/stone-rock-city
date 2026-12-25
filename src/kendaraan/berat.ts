import type { Suara } from './jenis'
/* ------------------------------------------------------------------ *
 *  LORRIES AND COACHES in the traffic: where they may go, how they    *
 *  take a corner, and how it sounds when all that weight comes to a   *
 *  stand.                                                             *
 * ------------------------------------------------------------------ */
type Jalan = { car: boolean; ring: boolean; road: { kind: string; w?: number }; to: { kind: string }; outs: { b: Jalan }[] }
const { abs, max, min, PI, sin } = Math
/** All lanes on which a big one never comes to a place where only an alley goes on. */
export function jalanBesar<L extends Jalan>(lanes: readonly L[]) {
  const ok = new Set<Jalan>(lanes.filter(l => l.car && (l.ring || l.road.kind === 'main' || (l.road.kind !== 'lane' && (l.road.w ?? 0) >= 5.2)))); let n = -1
  while (n !== ok.size) { n = ok.size; for (const l of ok) if (l.to.kind !== 'exit' && !l.outs.some(c => ok.has(c.b))) ok.delete(l) } return ok
}
type Belokan = { len: number; turn?: number; road?: { w: number; oneway?: boolean }; ring?: boolean; b?: { ring: boolean } }
/** Metres that it swings out before a bend, left is positive: away from the corner first, so that the back wheels do not take the kerb along. `s`: how far along P, `lanjut`: the bend that comes next. */
export function ancang(half: number, P: Belokan, s: number, lanjut: Belokan | null) {
  const di = P.turn !== undefined, b = di ? P : lanjut; if (!b || abs(b.turn!) < .55 || (di ? P.b?.ring : P.ring || b.b?.ring)) return 0
  const k = di ? max(0, 1 - s / (P.len * .55)) : max(0, 1 - (P.len - s) / 13), ruang = di ? .5 : P.road?.oneway ? .5 : max(.12, min(.65, (P.road?.w ?? 6) / 4 - half + .12)); return (b.turn! > 0 ? -ruang : min(.35, ruang)) * sin(min(1, k * 1.6) * PI / 2)
}
type Bunyi = { c?: AudioContext; nada(f0: number, f1: number, len: number, v: number, type?: OscillatorType, when?: number): void; desis(f: number, q: number, len: number, v: number, when?: number): void }
type Yang = { v?: number; speed?: number; fx?: number; fz?: number; x?: number; z?: number }
/** Brakes of the big ones close by: they moan while it slows down, and blow off when it stands. */
export class RemBerat {
  private dulu = new WeakMap<object, { v: number; atas: number; t: number }>()
  /** `own`: the player drives a big one. `berat`: is it one? `dekat`: how loud from there, 0 to 1. */
  update(dt: number, own: Yang | null, all: readonly (Yang & { car?: unknown })[], berat: (o: object) => boolean, dekat: (x: number, z: number) => number, snd: Bunyi) {
    if (!snd.c || dt <= 0) return; if (own && berat(own)) this.satu(dt, own, abs(own.speed ?? 0), 1, snd); for (const m of all) if (m.car && berat(m)) { const k = dekat(m.fx!, m.fz!); if (k > .06) this.satu(dt, m, abs(m.v ?? 0), k * .7, snd) }
  }
  private satu(dt: number, o: object, v: number, k: number, snd: Bunyi) {
    let q = this.dulu.get(o); if (!q) this.dulu.set(o, (q = { v, atas: v, t: 0 })); const rem = (q.v - v) / dt; q.t -= dt; q.atas = v > q.atas ? v : q.atas; q.v = v
    if (rem > 1.4 && v > .7 && v < 7 && q.t <= 0) { q.t = .22; const f = 300 + v * 26; snd.nada(f, f * .93, .26, .011 * k * min(2, rem / 2), 'sawtooth'); snd.desis(1500, 3, .24, .012 * k) }
    if (v < .25 && q.atas > 2.2) { q.atas = 0; snd.desis(3400, .7, .5, .075 * k); snd.desis(1500, .8, .22, .05 * k); snd.nada(74, 46, .16, .05 * k, 'triangle') } else if (v < .25) q.atas = 0
  }
}
/** Horns: from, to (Hz), seconds, how loud, when. The small ones have two notes, a lorry has air, and a coach has more notes than sense. */
export type Nada = [number, number, number, number, number]
export const KLAKSON = {
  biasa: [[415, 414, .35, .07, 0], [523, 522, .35, .06, 0]], besar: [[147, 146, .62, .085, 0], [185, 184, .62, .075, 0], [294, 292, .62, .03, .02]],
  bis: [[311, 311, .16, .055, 0], [392, 392, .16, .055, .17], [466, 466, .16, .055, .34], [392, 392, .16, .055, .51], [523, 522, .42, .06, .68], [208, 207, .42, .05, .68]],
} satisfies Record<string, Nada[]>
export const klaksonnya = (s: Suara, bis: boolean): keyof typeof KLAKSON => (bis ? 'bis' : s === 'truk' ? 'besar' : 'biasa')
