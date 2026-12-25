import { DINAS } from '../dinas-data'
import { BODI, KULIT, Tukang } from '../dinas-bodi'
import type { Spec } from '../vehicles'
import { angka, kunci } from './angka'
import { klaksonnya } from './berat'
import type { Mobil, Motor } from './jenis'
import { MOTOR2 } from './motor'
import { NIAGA } from './niaga'
import { PRIBADI } from './pribadi'
/* ------------------------------------------------------------------ *
 *  THE LIST: all vehicles from all families, borrowed things filled   *
 *  in. Everybody else asks here: "what shape, what seat, which paints *
 *  does this key have". Nobody lists names of cars any more.          *
 * ------------------------------------------------------------------ */
export { angka, kunci, ANGKA, beban, PENGENDARA } from './angka'
/** Cars of the people and vehicles that work, without those of the services. */
export const MOBIL: Record<string, Mobil> = { ...PRIBADI, ...NIAGA }
export const KUNCI_MOBIL = Object.keys(MOBIL), KUNCI_MOTOR = Object.keys(MOTOR2)

type Bentuk = Mobil & { spec: Spec; /** the key whose body this is, when it has none of its own */ badanDari: string }
const siap = new Map<string, Bentuk>(), buat = (s: Spec): Spec => ({ ...s })
/** Everything about a car, with what it borrows filled in. */
export function bentuk(id: string): Bentuk {
  const k = kunci(id), old = siap.get(k); if (old) return old; let o: Bentuk; const d = DINAS[k]
  if (d) { const s = d.spec(new Proxy({} as Record<string, Spec>, { get: (_, q: string) => bentuk(q).spec })), from = s.like ? bentuk(s.like) : null; o = { cat: ['#e9ebea'], sopir: ['bapak'], ikut: ['bapak'], suara: s.truk || k === 'minibus' ? 'truk' : from?.suara ?? 'diesel', rias: from?.rias, bangun: from?.bangun, roda: from?.roda, isi: from?.isi, spec: s, lay: d.lay ?? from?.lay, bodi: BODI[k] && ((_t, q, b) => { from?.bodi?.(_t, q, b); BODI[k](b, q) }), kulit: q => KULIT[k]?.(q) /* police.ts adds its own later */, badanDari: k } }
  else { const m = MOBIL[k] ?? MOBIL.mpv, p = m.pinjam ? bentuk(m.pinjam) : null, sendiri = !p || !!(m.spec || m.rias || m.bodi || m.bangun || m.roda); o = { ...(p && { rias: p.rias, lay: p.lay, bodi: p.bodi, bangun: p.bangun, roda: p.roda, isi: p.isi, kulit: p.kulit }), ...m, spec: buat(m.spec ?? p!.spec), badanDari: sendiri ? k : p!.badanDari } }
  siap.set(k, o); return o
}
/** Sizes of all cars by key, for SPECS in vehicles.ts. */
export const semuaSpec = () => Object.fromEntries([...KUNCI_MOBIL, ...Object.keys(DINAS)].map(k => [k, bentuk(k).spec]))

export type Tunggangan = Motor & Required<Pick<Motor, 'roda' | 'duduk' | 'setang' | 'kaki' | 'standar' | 'tinggi' | 'lampu'>> & { id: string; badanDari: string }
const roda2 = new Map<string, Tunggangan>()
/** Everything about a motorbike. The ones with a job are the ordinary scooter with something strapped to it. */
export function motor(id: string): Tunggangan {
  const old = roda2.get(id); if (old) return old; const k = id in MOTOR2 ? id : 'capung', m = MOTOR2[k], p = m.pinjam ? motor(m.pinjam) : k === 'capung' ? null : motor('capung'), sendiri = !m.pinjam || !!(m.badan || m.roda || m.velg)
  const o = { ...p, ...m, id: k, badanDari: sendiri ? k : p!.badanDari } as Tunggangan; if (m.badan) o.lama = undefined; roda2.set(id, o); return o
}
/** Which kind this is: the key of a car or of a motorbike, whoever drives it. */
export const jenisKendaraan = (r: { car?: { m: { id: string } }; jenis?: string }) => (r.car ? r.car.m.id : r.jenis ?? 'capung')
/** The engine it has, for audio.ts. */
export const mesin = (r: { car?: { m: { id: string } }; jenis?: string }) => (r.car ? bentuk(r.car.m.id).suara : motor(r.jenis ?? 'capung').suara)
/** And its horn. */
export const klakson = (r: { car?: { m: { id: string } }; jenis?: string }) => klaksonnya(mesin(r), r.car?.m.id === 'bis')
/** Food for the schools: kept out of everything rough. */
export const tenang = (k: string) => !!MOBIL[k]?.tenang
/** As the player reads it. */
export const nama = (k: string) => angka(k).nama
export { Tukang }
