import { segDist, type P2 } from '../util'
import type { Kind, Props } from './props'
import type { Stall } from './shops'
import type { XZ } from './types'

/* ------------------------------------------------------------------ *
 *  THINGS ON THE PAVEMENT that can be knocked over. Every one of them *
 *  belongs to somebody: chairs are stacked at the food stall, crates  *
 *  stand at the fruit shop, the gas bottle at the corner shop, cones  *
 *  where a workshop needs its place at the kerb. They stand against   *
 *  the front, never before a door, a queue or a seat, never on the    *
 *  line where people walk, and never on the road. No room, no thing.  *
 * ------------------------------------------------------------------ */
type Town = { road(x: number, z: number): { d: number }; collide(p: XZ, r: number): boolean; h(x: number, z: number): number }
/** What a shop puts out: which thing, how many on top of each other, and the room it takes. */
type Wish = { kind: Kind; n?: number; r: number; /** at the kerb instead of the front */ kerb?: boolean }
const WISH: [RegExp, Wish[]][] = [
  [/BUAH|JUS|SAYUR|APEL/, [{ kind: 'peti', n: 2, r: .3 }, { kind: 'peti', r: .3 }, { kind: 'peti', n: 3, r: .3 }]],
  [/BUNGA|SEKAR/, [{ kind: 'pot', r: .22 }, { kind: 'pot', r: .22 }, { kind: 'pot', r: .22 }]],
  [/BENGKEL|TAMBAL|CUCI|LAS /, [{ kind: 'cone', r: .2, kerb: true }, { kind: 'cone', r: .2, kerb: true }, { kind: 'tong', r: .28 }]],
  [/KOPI|SUSU|ROTI|BROWNIES|ES |WEDANG/, [{ kind: 'papan', r: .3 }, { kind: 'galon', r: .18 }]],
  [/MEBEL|FOTOKOPI|PAKU|MAINAN|HELM|SANDAL|LAMPU|PONSEL|CASING/, [{ kind: 'kardus', n: 3, r: .28 }, { kind: 'kardus', r: .28 }]],
  [/MAKMUR|KELONTONG|TOKO|KEDAI/, [{ kind: 'galon', r: .18 }, { kind: 'galon', r: .18 }, { kind: 'gas', r: .18 }]],
]
const FOOD: Wish[] = [{ kind: 'kursi', n: 4, r: .3 }, { kind: 'kursi', r: .3 }, { kind: 'gas', r: .18 }]

export function putOut(props: Props, shops: readonly Stall[], w: Town, ways: readonly { p: P2[]; offs: readonly number[] }[]): number {
  const taken: (XZ & { r: number })[] = []; let count = 0; const spots: (XZ & { r: number })[] = [], PT: XZ = { x: 0, z: 0 }
  for (const s of shops) { const add = (q: XZ | null | undefined, r: number) => { if (q) spots.push({ x: q.x, z: q.z, r }) }; add(s.keeper, .7); add(s.serve, .85); add(s.door, 1.15); s.queue.forEach(q => add(q, .75)); s.seats.forEach(q => add(q, .8)); s.shelter?.forEach(q => add(q, .6)); s.out?.forEach(q => add(q, .6)) }
  const clear = (x: number, z: number, r: number, y: number, kerb: boolean) => {
    const d = w.road(x, z).d; if (kerb ? d < .22 || d > .7 : d < 1) return false; if (Math.abs(w.h(x, z) - y) > .22) return false; PT.x = x; PT.z = z; if (w.collide(PT, r) && Math.hypot(PT.x - x, PT.z - z) > .02) return false
    for (const q of spots) if (Math.hypot(q.x - x, q.z - z) < q.r + r) return false; for (const q of taken) if (Math.hypot(q.x - x, q.z - z) < q.r + r + .12) return false
    for (const l of ways) { const band = Math.max(0, ...l.offs) + .28 + r; for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i]; if (Math.min(Math.abs(a[0] - x), Math.abs(b[0] - x)) > 14 || Math.min(Math.abs(a[1] - z), Math.abs(b[1] - z)) > 14) continue; if (segDist(x, z, a, b).d < band) return false } } return true
  }
  shops.forEach((s, id) => {
    if (s.kind === 'gerobak' || !s.front) return; const F = s.front, sn = Math.sin(F.a), cs = Math.cos(F.a), y = w.h(F.x + sn * .6, F.z + cs * .6), list = [...(s.kind === 'warung' ? FOOD : WISH.find(q => q[0].test(s.name))?.[1] ?? []), ...(id % 4 === 1 ? [{ kind: 'tong', r: .28 } as Wish] : [])]
    for (const g of list) {
      const half = F.w / 2 - g.r, at: [number, number][] = []; if (g.kerb) for (let o = 1; o < 7; o += .25) for (const u of [-half, half, 0]) at.push([u, o]); else for (const o of [g.r + .12, g.r + .3, g.r + .55]) for (let u = 0; u <= half; u += .3) for (const e of id % 2 ? [1, -1] : [-1, 1]) at.push([(half - u) * e, o])
      for (const [u, o] of at) { const x = F.x + cs * u + sn * o, z = F.z - sn * u + cs * o; if (!clear(x, z, g.r, y, !!g.kerb)) continue; const p = { x, z, a: F.a + ((id * 7 + count * 3) % 5 - 2) * .06 }; if (g.n) count += props.stack(g.kind, p, g.n).length; else if (props.add(g.kind, p)) count++; taken.push({ x, z, r: g.r }); break }
    }
  }); return count
}
