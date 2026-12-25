// Tempat parkir kendaraan dinas: menyalin `parkirDinas` dari semua landmark di peta.json ke nama.json, tempat game membacanya (src/region/dinas.ts).
// Tempat lepas dari parkir-dinas.json (tidak punya landmark) ikut ditulis, jadi urutannya dengan parkir.mjs tidak penting.
// node scripts/peta/dinas.mjs [peta.json] [nama.json]   Boleh dijalankan berulang kali.
import { readFileSync, writeFileSync } from 'node:fs'
const [, , PETA = 'docs/peta-besar/peta.json', NAMA = 'public/peta/nama.json'] = process.argv, peta = JSON.parse(readFileSync(PETA, 'utf8')), nama = JSON.parse(readFileSync(NAMA, 'utf8'))
const JENIS = new Set(['reksa-mobil', 'reksa-motor', 'ambulans', 'damkar', 'dinas-mobil', 'dinas-motor', 'angkot', 'minibus', 'ojek', 'pikap-sayur', 'motor-bakul', 'truk-sampah', 'truk-hijau', 'tamu']), out = [], salah = []
out.push(...JSON.parse(readFileSync(new URL('./parkir-dinas.json', import.meta.url), 'utf8')).lepas); for (const l of peta.landmarks ?? []) for (const s of l.parkirDinas ?? []) { if (![s.x, s.z, s.a].every(Number.isFinite) || !JENIS.has(s.jenis)) { salah.push(`${l.id ?? l.ourName}: ${JSON.stringify(s)}`); continue } out.push({ x: +s.x.toFixed(2), z: +s.z.toFixed(2), a: +s.a.toFixed(3), jenis: s.jenis }) }
if (out.length) nama.parkirDinas = out; else delete nama.parkirDinas
writeFileSync(NAMA, JSON.stringify(nama)); console.log(`${out.length} tempat parkir ditulis ke ${NAMA}`); for (const s of salah) console.log('DILEWATI ' + s); if (salah.length) process.exitCode = 1
