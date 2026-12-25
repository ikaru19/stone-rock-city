/* ------------------------------------------------------------------ *
 *  WARUNG SIDAK IN MEASURES. The building (patokan-batu-warung.ts,    *
 *  drawn in the worker) and the people in it (game/warung-sidak.ts)   *
 *  both read from here where the tables, the counter and the doors    *
 *  are: whoever moves a chair moves the guest on it as well.          *
 *  u to the right and d outwards, seen from the road; h and D: half   *
 *  the width and the depth of the plot, see lot().                    *
 * ------------------------------------------------------------------ */
export type Meja = { u: number; d: number; w: number }
export type Kursi = { u: number; d: number; /** 0 looks to the road, PI to the kitchen */ turn: number; /** middle of the table, in front of it */ meja: Meja }
/** Opening of a door between its posts. */
export type Lubang = { u0: number; u1: number; d: number; top: number }
export type DenahSidak = ReturnType<typeof denahSidak>
/** Chairs stand this far from the middle of the table, and their seats are this high. */
export const KURSI = { d: .66, y: .45, n: 3, meja: .78 }
export function denahSidak(h: number, D: number) {
  const s = Math.min(1.06, (h * 2) / 30), wl = -h + 12.4 * s, cw = 10.2 * s, wr = wl + cw, /** edge of the canopy, front wall, wall to the kitchen, back wall */ dF = -5.6, dW = -7.4, dB = -Math.min(18.4, D - 6.5), dK = -Math.min(23, D - 2.6)
  const /** floor */ y = .16, u0 = wl + .25, u1 = wr - .25, wide = u1 - u0, /** posts left and right of the door */ b1 = wl + cw * .37, b2 = wl + cw * .68, pw = .3
  // two rows of tables with a way through in the middle; where the first one on the right would stand is the counter
  const meja: Meja[] = [], step = 2.75, n = Math.max(2, Math.floor((dW - 1.9 - (dB + .6)) / step)); for (let i = 0; i < n; i++) { const d = dW - 2.15 - i * step; meja.push({ u: u0 + wide * .2, d, w: wide * .3 }); if (i > 0) meja.push({ u: u0 + wide * .8, d, w: wide * .28 }) }
  const kursi: Kursi[] = meja.flatMap(m => Array.from({ length: KURSI.n }, (_, i) => m.u - m.w / 2 + .35 + ((m.w - .7) * i) / (KURSI.n - 1)).flatMap(u => [{ u, d: m.d - KURSI.d, turn: 0, meja: m }, { u, d: m.d + KURSI.d, turn: Math.PI, meja: m }]))
  /** the till with its low top, next to the door, then the glass with the dishes */ const p = u0 + wide * .63, konter = { p, kasir: p + .85, q: u1 - .15, d0: dW - 1.65, d1: dW - .9 }
  const pintu: Lubang = { u0: b1 + pw / 2 + .08, u1: b2 - pw / 2 - .08, d: dW - .11, top: 2.1 }, belakang: Lubang = { u0: wr - 2.6, u1: wr - 1.6, d: dK + .075, top: 2.1 }
  return { s, wl, wr, cw, dF, dW, dB, dK, y, u0, u1, wide, b1, b2, pw, meja, kursi, konter, pintu, belakang, /** where BUKA or TUTUP hangs */ papan: { u0: b2 + .75, u1: b2 + 1.55, y0: 2.2, y1: 2.46, d: dW + .02 } }
}
