/* A LANDMARK THAT CAME LATER, PUT INTO THE FINISHED SQUARES: node scripts/peta/sisip.mjs [public/peta]
 * For every place in PASTI (tambah_tempat.mjs, fixed ground in tapak.json) that is not in the squares yet: the few plots under it go, a plot that is only touched keeps its house and is cut along the new fence, what is left over is a garden,
 * and the landmark gets its plot. Nothing else is touched: no alley, no other house. After a full build (gabung.mjs) the places are there already; then it only opens the roadside strips in front of the way in, which is always done.
 * Afterwards: jauh.mjs (the roofs far away), parkir.mjs, dinas.mjs, bangun.mjs. Running it twice changes nothing. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as G from './geo.mjs'
import { Dunia, OUT, ROOT, pintuDiJalan, tapak } from './dunia.mjs'
import { nama } from './asli/nama_peta.mjs'
const PETA = process.argv[2] ?? OUT, PASTI = ['rs-nuwun-sewu', 'polsek-bumi-adem'], Q = 250, D = new Dunia({ polos: true }), TP = tapak(), P = JSON.parse(readFileSync(join(ROOT, 'docs/peta-besar/peta.json'), 'utf8')), buka = new Map(), ubah = new Set(), r2 = G.r2
const kotak = k => { if (!buka.has(k)) { const f = join(PETA, k + '.json'); buka.set(k, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null) } return buka.get(k) }
/** Part of p on one side of the line through a with direction n pointing to what is kept. */
const sisi = (p, a, n) => { const f = q => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1], o = []; p.forEach((q, i) => { const r = p[(i + 1) % p.length], d = f(q), e = f(r); if (d >= 0) o.push(q); if ((d > 0 && e < 0) || (d < 0 && e > 0)) { const u = d / (d - e); o.push([r2(q[0] + (r[0] - q[0]) * u), r2(q[1] + (r[1] - q[1]) * u)]) } }); return o }
const luas = p => (p.length < 3 ? 0 : Math.abs(G.area(p)))
for (const id of PASTI) {
  const l = P.landmarks.find(q => q.id === id), s = TP.sites.find(q => q.id === id); if (!l || !s) { console.log('NOT in peta.json or tapak.json:', id); continue }
  const R = s.p, c = G.centroid(R), I = Math.floor(c[0] / Q), J = Math.floor(c[1] / Q), dekat = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = I + i + '_' + (J + j), q = kotak(k); if (q) dekat.push([k, q]) }
  /** The four sides of the ground, each with its direction to the outside. */ const tepi = R.map((a, i) => { const b = R[(i + 1) % R.length], t = G.norm(b[0] - a[0], b[1] - a[1]); let n = [t[1], -t[0]]; if ((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1] > 0) n = [-n[0], -n[1]]; return { a, n } })
  const luar = (p, g = 0) => { const o = []; let sisa = p; for (const { a, n } of tepi) { const A = [a[0] + n[0] * g, a[1] + n[1] * g], k = sisi(sisa, A, n); if (luas(k) > .05) o.push(k); sisa = sisi(sisa, A, [-n[0], -n[1]]); if (luas(sisa) < .05) break } return { luar: o, dalam: luas(sisa) < .05 ? 0 : luas(sisa) } }
  if (!dekat.some(([, q]) => q.plots.some(p => p.id === 's-' + id))) {
    let hilang = [], potong = [], kebun = 0, barang = 0; for (const [k, q] of dekat) {
      const tanah = []; q.plots = q.plots.filter(p => {
        const x = luar(p.p); if (x.dalam < .3) return true; if (p.id.startsWith('s-')) { console.log('!! another landmark lies under it:', p.id, p.name, x.dalam.toFixed(1), 'm2'); return true } const h = p.home, sudut = h ? [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => [h.x + u * h.w / 2 * Math.cos(h.a) + v * h.d / 2 * Math.sin(h.a), h.z - u * h.w / 2 * Math.sin(h.a) + v * h.d / 2 * Math.cos(h.a)]) : null
        ubah.add(k); if (h ? luar(sudut).dalam < .01 : x.dalam < luas(p.p) * .5 && !p.what) { // the house stands free: one straight cut along the fence that keeps the most and keeps the way in
          let b = null; for (const { a, n } of tepi) { const o = sisi(p.p, a, n); if (luas(o) < 6 || (h && sudut.some(e => (e[0] - a[0]) * n[0] + (e[1] - a[1]) * n[1] < -.01)) || (p.door && Math.min(...o.map((e, i) => G.segDist(p.door[0], p.door[1], e, o[(i + 1) % o.length]).d)) > 1.6) || (b && luas(o) <= luas(b.o))) continue; b = { o, a, n } }
          if (b) { const w = b.o.map((e, i) => { const f = b.o[(i + 1) % b.o.length], on = v => Math.abs((v[0] - b.a[0]) * b.n[0] + (v[1] - b.a[1]) * b.n[1]) < .02; if (on(e) && on(f)) return 0 /* the fence of the landmark */; const m = [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2]; let best = 0, bd = 1e9; p.p.forEach((u, j) => { const d = G.segDist(m[0], m[1], u, p.p[(j + 1) % p.p.length]).d; if (d < bd) { bd = d; best = j } }); return p.wall?.[best] ?? 0 }), rest = sisi(p.p, b.a, [-b.n[0], -b.n[1]])
            if (p.gate) { const [g0, gw, ge] = p.gate, A = p.p[ge], B = p.p[(ge + 1) % p.p.length], t = G.norm(B[0] - A[0], B[1] - A[1]), G0 = [A[0] + t[0] * g0, A[1] + t[1] * g0], e = b.o.findIndex((u, i) => { const v = b.o[(i + 1) % b.o.length]; return G.segDist(G0[0], G0[1], u, v).d < .05 && G.segDist(G0[0] + t[0] * gw, G0[1] + t[1] * gw, u, v).d < .05 }); if (e < 0) { delete p.gate } else p.gate = [r2(G.dist(b.o[e], G0)), gw, e] }
            p.p = b.o; p.wall = w; for (const o of luar(rest).luar) tanah.push(o); potong.push(p.id); return true } }
        hilang.push(p.id + (h ? ':' + h.type : '')); for (const o of x.luar) tanah.push(o); return false })
      const L = []; for (const t of q.land) { const x = luar(t.p); if (x.dalam < .05) { L.push(t); continue } ubah.add(k); for (const p of x.luar) if (luas(p) > .8) L.push({ ...t, p }) } for (const p of tanah) if (luas(p) > 1.2) { L.push({ use: luas(p) > 9 ? 'kebun-bunga' : 'halaman', p, milik: 'tetangga sebelah' }); kebun++ } q.land = L
      const n = q.things.length; q.things = q.things.filter(t => !G.inPoly(R, t.x, t.z)); barang += n - q.things.length; if (n !== q.things.length) ubah.add(k)
    }
    const [door, road] = pintuDiJalan(D, s.door, s.road), y = r2(D.h(...door) + .04), o = kotak(I + '_' + J); o.plots.push({ id: 's-' + id, use: s.use, p: R, y, door, road, name: s.name, what: 'landmark', wall: R.map(() => 0), milik: 'pengelola' }); ubah.add(I + '_' + J)
    console.log(s.name, 'y', y, 'door', door, road, '\n  gone:', hilang.join(' '), '\n  cut:', potong.join(' ') || '-', '\n  pieces of garden', kebun, 'things taken away', barang)
  }
  // the strips beside the road stay clear of the way in: rails along the whole front, trees too, they would hide the front, the rest only at the gate
  const ca = Math.cos(l.a), sa = Math.sin(l.a), X0 = l.x + sa * l.d / 2, Z0 = l.z + ca * l.d / 2, gu = l.pintu ?? 0, DEPAN = new Set(['rel', 'pagar', 'pagar-tanaman', 'tembok', 'selokan', 'poster']), GERBANG = new Set(['pohon', 'umbul', 'lampu', 'baliho', 'papan-arah'])
  const kena = (k, x, z) => { const u = ca * (x - X0) - sa * (z - Z0), v = sa * (x - X0) + ca * (z - Z0); return v > -1 && v < 4.5 && (DEPAN.has(k) ? Math.abs(u) < l.w / 2 + .3 : GERBANG.has(k) && (Math.abs(u - gu) < 5 || (k === 'pohon' && Math.abs(u) < l.w / 2))) }
  const LANGKAH = { araukaria: 16, trembesi: 15, cemara: 4.5, palem: 7, kelapa: 9, pinus: 6, bugenvil: 3.4, pakis: 6, pisang: 6, bambu: 8 }
  for (const [k, q] of dekat) { if (!q.pinggir) continue; let ganti = false; const L = []; for (const e of q.pinggir) {
    if (!DEPAN.has(e.k) && !GERBANG.has(e.k)) { L.push(e); continue } const S = [0]; for (let i = 1; i < e.p.length; i++) S.push(S[i - 1] + Math.hypot(e.p[i][0] - e.p[i - 1][0], e.p[i][2] - e.p[i - 1][2])); const len = S.at(-1), at = s2 => { let i = 1; while (i < S.length - 1 && S[i] < s2) i++; const t = (s2 - S[i - 1]) / (S[i] - S[i - 1] || 1); return e.p[i - 1].map((v, j) => r2(v + (e.p[i][j] - v) * t)) }
    // rails are looked at every quarter of a metre; a row of trees goes tree by tree, so the others stay exactly where they are (they stand in the middle of equal pieces, see tanam in pinggir-alat.ts)
    const baris = GERBANG.has(e.k), n = baris ? Math.max(1, Math.round(len / (+(e.o?.jarak ?? 0) || LANGKAH[e.o?.jenis] || 8.5))) : Math.max(1, Math.round(len * 4)), sel = len / n, bebas = []; let a = null, utuh = true
    for (let i = 0; i < n; i++) { const p = at((i + .5) * sel); if (kena(e.k, p[0], p[2])) { utuh = false; if (a !== null) { bebas.push([a, i * sel]); a = null } } else a ??= i * sel } if (utuh) { L.push(e); continue } if (a !== null) bebas.push([a, len]); ganti = true
    for (const [x, y] of bebas) { if (y - x < 1.6) continue; const o = { ...e, p: [at(x), ...e.p.filter((_, i) => S[i] > x + .3 && S[i] < y - .3), at(y)] }; if (e.buka) { const B = e.buka.map(([u, v]) => [r2(Math.max(0, u - x)), r2(Math.min(y, v) - x)]).filter(([u, v]) => v - u > .05); if (B.length) o.buka = B; else delete o.buka } if (baris) o.o = { ...e.o, jarak: r2(sel) }; L.push(o) } }
    if (ganti) { q.pinggir = L; ubah.add(k); console.log('  strips opened in', k) } }
}
const N = join(PETA, 'nama.json'), Jn = JSON.parse(readFileSync(N, 'utf8')); for (const p of nama(P).places) if (PASTI.some(id => P.landmarks.find(l => l.id === id)?.ourName === p.name) && !Jn.places.some(q => q.name === p.name)) { const i = Jn.places.findIndex(q => q.r > p.r); Jn.places.splice(i < 0 ? Jn.places.length : i, 0, p); console.log('name on the map:', p.name, p.x, p.z, p.r) } writeFileSync(N, JSON.stringify(Jn))
for (const k of ubah) writeFileSync(join(PETA, k + '.json'), JSON.stringify(buka.get(k))); console.log('squares changed:', [...ubah].join(' ') || 'none')
