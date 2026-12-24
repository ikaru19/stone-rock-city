// Menyuruh pemain melompati rintangan pendek di alun-alun. Tempel di konsol http://localhost:5199/ saat masih di layar judul.
const c = window.__c, H = c.hero, W = c.world, S = c.space, dt = 1 / 60, V = () => c.cam.position.clone(); c.live(false)
const tinggi = (x, z) => { let top = 0; for (const [a, b] of [[0, 0], [.1, 0], [-.1, 0], [0, .1], [0, -.1], [.2, 0], [-.2, 0], [0, .2], [0, -.2]]) { const t = S.ray(V().set(x + a, W.base(x, z) + 3, z + b), V().set(0, -1, 0), 3.2); if (t < 3.1) top = Math.max(top, 3 - t) } return top }
const bebas = (x, z) => !W.collide({ x, z }, .32), L = W.solids.filter(s => Math.abs(s.x) < 66 && Math.abs(s.z) < 44), n = Math.max(1, Math.floor(L.length / 220)), gagal = []; let coba = 0, lolos = 0
for (const s of L.filter((_, i) => i % n === 0)) { const t = tinggi(s.x, s.z); if (t < .25 || t > 1.1) continue
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, sn = Math.sin(a), cs = Math.cos(a), x = s.x - sn * 3.2, z = s.z - cs * 3.2; if (!bebas(x, z) || !bebas(s.x + sn * 1.6, s.z + cs * 1.6) || !bebas(s.x - sn * 2, s.z - cs * 2)) continue
    coba++; H.put(x, z, a); let ok = false; for (let i = 0; i < 150 && !ok; i++) { const maju = (H.x - x) * sn + (H.z - z) * cs; if (maju > 1.6 && maju < 1.9) H.jump(); H.update(dt, { f: 1, s: 0, run: true, jog: false }, a + Math.PI, []); ok = maju > 4.4 } ok ? lolos++ : gagal.push({ x: +s.x.toFixed(1), z: +s.z.toFixed(1), tinggi: +t.toFixed(2) }); break } }
console.log(`terlewati ${lolos} dari ${coba}`); console.table(gagal.slice(0, 20))
