/** Rows of plots that share a name: a street of shops, a line of trees, a fence. The joke of a row is told once per stretch of road, and what is
 *  written on the pieces goes on where the last piece stopped. Remembers a place by its corner, so building it again gives the same answer. */
const baris = new Map<string, { x: number; z: number; mulai: number; utama: boolean }[]>()
/** nama: name of the row; x, z: a fixed point of the plot; n: how many pieces it uses up; jauh: metres after which the joke may come again. */
export function urutan(nama: string, x: number, z: number, n = 1, jauh = 420): { utama: boolean; mulai: number } {
  const L = baris.get(nama) ?? []; baris.set(nama, L); const ada = L.find(e => Math.abs(e.x - x) < .5 && Math.abs(e.z - z) < .5); if (ada) return ada
  const e = { x, z, mulai: L.length * n, utama: !L.some(q => q.utama && Math.hypot(q.x - x, q.z - z) < jauh) }; L.push(e); return e
}
