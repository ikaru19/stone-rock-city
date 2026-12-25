import { angka, bentuk, motor, KUNCI_MOTOR } from './daftar'
import type { Tadah } from './jenis'
/** What the fence calls it, pays for it and writes about it. An empty board: he never takes it. */
export function sifatTadah(k: string): Tadah { const t = (KUNCI_MOTOR.includes(k) ? motor(k) : bentuk(k)).tadah; return t ?? { sebut: angka(k).nama, harga: 27e3, papan: [] } }
