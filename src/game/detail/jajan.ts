import * as THREE from 'three'
import { lerp, v3 } from '../../util'
import { geoOf, morePoses, poseTime, propMat } from '../poses'
import { isOpen, type Stall } from '../shops'
import type { Actor, XZ } from '../types'
import { bebas, lepaskan, pegang } from './bersama'
import { Gaya, KAMI, Panggung, jarak, type Jalan } from './panggung'
/* ------------------------------------------------------------------ *
 *  SNACKS. Some passers-by near the carts have something in the hand: *
 *  a skewer, a cup of ice, a plastic bag. Run into them and it lies   *
 *  on the ground. They look at the snack first and at you second.     *
 *  Stay and it costs five thousand, and they queue at the same cart   *
 *  again; walk off and you hear about it.                             *
 * ------------------------------------------------------------------ */
const { sin, cos, max, min, PI } = Math
type Jenis = 'tusuk' | 'es' | 'kresek'
export const JAJAN = { ganti: 5000, /** how many carry something at a time */ paling: 4, /** how fast you have to run */ laju: 3.1, jam: [7, 22] as const }
/** What people walk about with after they were at this kind of shop. */
const DARI: Record<string, Jenis[]> = { bakso: ['tusuk'], gorengan: ['tusuk', 'kresek'], jagung: ['tusuk'], es: ['es', 'es'], susu: ['es'], kopi: ['es'], buah: ['kresek'], kelontong: ['kresek', 'es'], roti: ['kresek'], oleh: ['kresek'], nasi: ['kresek'] }
const KATA: Record<string, string[]> = {
  tusuk: ['Cilokku...', 'Baru satu gigitan, lho...', 'Tusuknya aja yang selamat.'], es: ['Esku...', 'Yah. Es batunya masih utuh, lho.', 'Belum sempat dingin tenggorokanku.'], kresek: ['Belanjaanku...', 'Tahunya jadi tempe...', 'Telurnya... Untung nggak beli telur.'],
  mas: ['Mas.', 'Mas? Itu tadi jajanku.', 'Lihat itu. Lihat.', 'Mas, tolong dilihat hasil karyanya.'], ganti: ['Nah, gitu. Suwun, Mas.', 'Lima ribu, pas. Suwun.', 'Orang baik. Larinya aja yang nggak.', 'Yo wis, damai. Tak beli lagi.'], miskin: ['Nggak punya? Yo wis. Aku ikhlas. Dikit.', 'Dompetmu lebih kasihan dari jajanku.'],
  omel: ['Jalan itu pakai mata, Mas!', 'Larinya ke lapangan sana!', 'Woi! Jajanku belum kamu ganti!', 'Mas! Tanggung jawab, Mas!'], omel2: ['Tak doakan sandalmu putus!', 'Lima ribu, Mas! LIMA RIBU!', 'Woalah. Jajan nggak salah apa-apa.', 'Pantes cuaca panas. Orangnya begitu.'],
}
morePoses({
  // something on a stick, held upright in front
  bawaTusuk: { loop: true, in: .3, calm: .9, k: [[0, { iR: 1, xR: .14, yR: 1.1, zR: .27, fxR: -.35, fyR: .05, fzR: 1, bxR: -1, byR: .05, bzR: -.3, gR: 64 }], [1, {}]] },
  gigitTusuk: { in: .3, calm: .4, say: t => (t > .5 && t < .85 ? .7 : t > .95 && t < 2.2 ? max(0, sin(t * 10)) * .16 : 0), k: [[0, { iR: 1, xR: .14, yR: 1.1, zR: .27, fxR: -.35, fyR: .05, fzR: 1, bxR: -1, byR: .05, bzR: -.3, gR: 64 }], [.55, { xR: .07, yR: 1.36, zR: .26, fxR: -.7, fyR: .3, fzR: .5, bxR: -.6, byR: -.3, bzR: -.8, np: 9 }], [.85, { yR: 1.35, np: 12 }], [1.05, { yR: 1.32, xR: .1, zR: .29, np: 2 }], [1.7, { xR: .14, yR: 1.12, zR: .27, fxR: -.35, fyR: .05, fzR: 1, bxR: -1, byR: .05, bzR: -.3 }], [2.3, { yR: 1.1 }]] },
  // both hands still where the snack was, and the eyes on the ground
  lihatJajan: { loop: true, in: .3, calm: .2, k: [[0, { sp: 7, cp: 7, np: 24, u: 1, i: 1, x: .25, y: .98, z: .27, fx: .2, fy: -.2, fz: 1, bx: -.2, by: 1, bz: .1, g: 16 }], [.9, { np: 27, nr: 5 }], [1.8, { nr: -4 }], [2.6, {}]] },
})

const warna = (c: string, r = .7) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), KAYU = warna('#c9a066'), BOLA = [warna('#b8763a'), warna('#8f5426'), warna('#c98a48')], GELAS = new THREE.MeshStandardMaterial({ color: '#dfe9ea', roughness: .25, transparent: true, opacity: .55 }), TEH = warna('#a8622a', .35), SEDOT = warna('#d9443a'), BUAH = [warna('#c0392b'), warna('#d98a2b')], BASAH = new THREE.MeshStandardMaterial({ color: '#4a3220', roughness: .25, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.userData.role = 'none'; return o }
/** Made along z: in the hand that is the side of the thumb, and up. */
function buat(j: Jenis) {
  const g = new THREE.Group(); g.userData.role = 'none'; if (j === 'tusuk') { g.add(mesh(new THREE.CylinderGeometry(.0032, .0032, .25, 5).rotateX(PI / 2), KAYU, 0, 0, .075)); for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(.0215, 9, 7), BOLA[i], 0, 0, .1 + i * .042)) }
  else if (j === 'es') { g.add(mesh(new THREE.CylinderGeometry(.042, .031, .12, 12, 1, true).rotateX(PI / 2), GELAS, 0, 0, .03), mesh(new THREE.CylinderGeometry(.038, .03, .085, 12).rotateX(PI / 2), TEH, 0, 0, .018), mesh(new THREE.CylinderGeometry(.004, .004, .17, 5).rotateX(PI / 2 + .2), SEDOT, .008, .012, .075)) }
  else { const b = mesh(geoOf('bag'), propMat); b.position.y = .2; g.add(b) } return g
}
/** how far from you he comes to stand */ const JARAK = 1.35
type Pembawa = { a: Actor; j: Jenis; g: Gaya; o: THREE.Object3D | null; /** until the next bite, and how long this one still takes */ gigit: number; makan: number; asal: string }
type Adegan = { a: Actor; w: Jalan; g: Gaya; j: Jenis; asal: string; kerja: Generator<void, void, void>; beli: boolean; /** the snack, where it is now */ jatuh: XZ; /** you see him on this side of you: 1 left, -1 right */ sisi: 1 | -1 }

export class Jajan {
  bawa: Pembawa[] = []; list: Adegan[] = []; private cek = 1; private habis = new WeakMap<Actor, number>()
  constructor(private p: Panggung) {}
  update() {
    const p = this.p, h = p.h; if ((this.cek -= p.dt) < 0) { this.cek = 1.1; this.atur() }
    if (!h.naik() && h.kaki.speed > JAJAN.laju && this.list.length < 2 && !h.gawat()) for (const B of this.bawa) { const a = B.a, dx = a.x - p.P.x, dz = a.z - p.P.z, d = Math.hypot(dx, dz), k = h.me.heading; if (d < .66 && (dx * sin(k) + dz * cos(k)) / (d || 1) > .25 && a.by === null) { this.senggol(B); break } }
    for (let i = this.bawa.length - 1; i >= 0; i--) {
      const B = this.bawa[i]; if (B.a.by !== null && B.a.by !== 'benda' /* runs for the eaves or steps aside for a horn, with the snack in his hand */) { this.jatuhkan(B, 0, 0); continue } // scared, hit or called away: it falls
      if (B.j === 'kresek') continue; if (B.makan > 0) { if ((B.makan -= p.dt) <= 0) B.g.set('bawaTusuk') } else if ((B.gigit -= p.dt) < 0) { B.gigit = p.r.range(5, 11); if (jarak(B.a, p.P) < 30) { B.makan = 2.25; B.g.set('gigitTusuk') } }
    }
    for (let i = this.list.length - 1; i >= 0; i--) { const A = this.list[i]; if (A.a.by !== KAMI) { this.list.splice(i, 1); continue } if (h.gawat() || jarak(A.a, p.P) > 60 || A.kerja.next().done) this.lepas(A) }
  }
  gesture(dt: number) { for (const B of this.bawa) if (B.a.p.g.visible && jarak(B.a, this.p.P) < 48) B.g.pasang(B.a.p, dt); for (const A of this.list) A.g.pasang(A.a.p, dt) }

  /* ---- who carries what ---- */
  private atur() {
    const p = this.p, h = p.h, H = p.now.hour; for (let i = this.bawa.length - 1; i >= 0; i--) { const B = this.bawa[i], d = jarak(B.a, p.P); if (d > 62 || !h.people.all.includes(B.a as never)) this.simpan(B) }
    if (this.bawa.length >= JAJAN.paling || H < JAJAN.jam[0] || H > JAJAN.jam[1] || p.now.rain > .15) return; const near: Stall[] = h.shops.filter(s => DARI[s.trade!] && Math.abs(s.serve.x - p.P.x) < 55 && Math.abs(s.serve.z - p.P.z) < 55 && isOpen(s, H)), D = (s: Stall) => DARI[s.trade!]; if (!near.length) return
    for (const a of h.people.near(p.P.x, p.P.z, 46)) { const w = (a as { w?: { party?: unknown; lead?: unknown; role?: string } | null }).w, d = jarak(a, p.P); if (a.by !== null || !bebas(a.p) || a.p.look.kid || a.p.sit || !w || w.role === 'sit' || w.lead || d < 16 || (this.habis.get(a) ?? 0) > p.t || this.bawa.some(B => B.a === a) || (a.p as unknown as { things: { hand?: string }[] }).things?.some(g => g.hand) || !p.r.chance(.3) || (d < 34 && p.tampak(a.x, a.z))) continue
      const s = near.filter(s => jarak(s.serve, a) < 32); if (!s.length) continue; const S = p.r.pick(s), j = p.r.pick(D(S)), B: Pembawa = { a, j, g: new Gaya(), o: null, gigit: p.r.range(3, 9), makan: 0, asal: S.id }; if (j !== 'kresek') { B.o = buat(j); B.o.position.set(.028, -.075, .004); a.p.bones[10].add(B.o) } B.g.set(j === 'kresek' ? 'carryBag' : 'bawaTusuk'); pegang(a.p, 'jajan'); this.bawa.push(B); return }
  }
  /** Out of sight: finished, thrown away. */
  private simpan(B: Pembawa) { this.bawa.splice(this.bawa.indexOf(B), 1); B.o?.removeFromParent(); B.g.set(''); B.g.pasang(B.a.p, 0); lepaskan(B.a.p, 'jajan'); this.habis.set(B.a, this.p.t + 40) }

  /* ---- run into ---- */
  /** Out of the hand and onto the ground, where it stays. */
  private jatuhkan(B: Pembawa, vx: number, vz: number): XZ {
    const p = this.p, a = B.a, r = p.r, M4 = a.p.bones[10]; const o = B.o ?? buat('kresek'), v = { x: vx + r.range(-.25, .25), y: 1.5, z: vz + r.range(-.25, .25) }; if (!B.o) { M4.updateWorldMatrix(true, false); o.position.setFromMatrixPosition(M4.matrixWorld); o.position.y -= .25 } const at = r.range(0, 6.28); this.simpan(B)
    if (B.o) { M4.add(o); M4.updateWorldMatrix(true, false) } const rest = B.j === 'kresek' ? new THREE.Euler(1.25, at, 0, 'YXZ') : new THREE.Euler(0, at, 0), basah = B.j === 'es', bunyi = () => { const { x, z } = o.position; p.nada(x, z, 16, (tone, puff, k) => { puff(basah ? 1500 : 500, .8, basah ? .2 : .1, .08 * k, 'bandpass'); if (basah) tone(2400, 1500, .06, .02 * k) }); if (basah) this.genangan(x, z); else if (B.j === 'kresek') for (const i of [0, 1]) { const b = mesh(new THREE.SphereGeometry(.036, 10, 8), BUAH[i]); b.position.set(x, p.h.place.h(x, z) + .12, z); const q = at + i * 2.2; p.jatuh(b, { x: sin(q) * 1.1, y: 1, z: cos(q) * 1.1 }, v3(cos(q) * 9, 0, -sin(q) * 9), new THREE.Euler(), .034, { tahan: 25 }) } }
    p.jatuh(o, v, v3(r.range(-6, 6), r.range(-3, 3), r.range(-6, 6)), rest, B.j === 'kresek' ? .075 : B.j === 'es' ? .04 : .022, { tahan: 25, bunyi }); return o.position
  }
  private genangan(x: number, z: number) { const o = new THREE.Mesh(new THREE.CircleGeometry(.3, 18).rotateX(-PI / 2), BASAH); o.position.set(x, this.p.h.place.h(x, z) + .013, z); o.scale.set(1, 1, .7); o.rotation.y = this.p.r.range(0, 6); o.receiveShadow = true; this.p.letak(o, 40) }
  private senggol(B: Pembawa) {
    const p = this.p, a = B.a, k = p.h.me.heading; if (!p.h.people.take(a, KAMI)) return; const sisi = (a.x - p.P.x) * cos(k) - (a.z - p.P.z) * sin(k) < 0 ? -1 : 1, s = k + sisi * 1.3 /* it flies to the side, not between your feet */, jatuh = this.jatuhkan(B, sin(s) * 1.7, cos(s) * 1.7), A = { a, w: p.jalan(a), g: new Gaya(), j: B.j, asal: B.asal, beli: false, jatuh, sisi } as Adegan; A.kerja = this.main(A, k); this.list.push(A)
  }
  private *main(A: Adegan, arah: number): Generator<void, void, void> {
    const p = this.p, { a, w } = A, h = p.h, T = min(1.1, poseTime('stumble')); a.p.lookYaw = null; A.g.set('stumble'); p.nada(a.x, a.z, 14, (_, puff, k) => puff(300, .7, .1, .12 * k, 'lowpass'))
    // back and a little sideways, until there is a good metre between you and you see him past your own shoulder
    const x0 = a.x, z0 = a.z, X = p.P.x + sin(arah) * .5, Z = p.P.z + cos(arah) * .5, to = [.62, .95, .35, -.62, -.95].map(q => ({ x: X + sin(arah + A.sisi * q) * JARAK, z: Z + cos(arah + A.sisi * q) * JARAK })).find(q => p.nav.clear(q.x, q.z) && p.nav.free(a, q)) ?? { x: x0 + sin(arah) * .5, z: z0 + cos(arah) * .5 }
    for (let t = 0; t < T; t += p.dt) { const k = 1 - (1 - min(1, t / T)) ** 2, q = { x: lerp(x0, to.x, k), z: lerp(z0, to.z, k) }; p.keluar(q); a.x = q.x; a.z = q.z; a.v = 0; yield }
    // the snack first
    A.g.set('lihatJajan'); for (let t = 0, said = false; t < 1.8; t += p.dt) { p.diam(w, A.jatuh.x, A.jatuh.z, 5); p.mundur(w, 1.15); p.tatap(a, A.jatuh.x, A.jatuh.z, .7); if (!said && t > .7) { said = true; p.kata(a, KATA[A.j]) } yield }
    // then you
    A.g.set(''); let dekat = 0, said = false, d = 0; for (let t = 0; t < 9; t += p.dt) { d = jarak(a, p.P); p.diam(w, p.P.x, p.P.z, 3.4); p.mundur(w, 1.15); p.tatap(a, p.P.x, p.P.z); if (!said && t > .5) { said = true; if (d < 9) p.kata(a, KATA.mas) } if (h.naik() || d > 6.5) break; dekat = d < 3.4 && h.kaki.speed < .7 && !h.sibuk() ? dekat + p.dt : max(0, dekat - p.dt); if (dekat > 1.5 && said) { yield* this.ganti(A); return } yield }
    // you just go on
    if (d < 38) { A.g.set('shout'); p.kata(a, KATA.omel); for (let t = 0; t < 1.7; t += p.dt) { p.diam(w, p.P.x, p.P.z, 6); p.tatap(a, p.P.x, p.P.z); yield } if (jarak(a, p.P) < 30) p.kata(a, KATA.omel2); for (let t = 0; t < 1.3; t += p.dt) yield } A.g.set('geleng'); for (let t = 0; t < 1.4; t += p.dt) { p.diam(w, A.jatuh.x, A.jatuh.z, 3); p.tatap(a, A.jatuh.x, A.jatuh.z, .6); yield }
  }
  private *ganti(A: Adegan): Generator<void, void, void> {
    const p = this.p, { a, w } = A, h = p.h; const q = p.samping(a, 1.25); for (let t = 0; t < 4 && jarak(a, p.P) > 1.55; t += p.dt) { p.ke(w, q.x, q.z, 1.5); p.tatap(a, p.P.x, p.P.z); if (jarak(a, p.P) > 5) return; yield } if (jarak(a, p.P) > 2) return
    A.g.set('tadah'); let bayar = false; for (let t = 0; t < 3.05; t += p.dt) { p.diam(w, p.P.x, p.P.z, 6); p.mundur(w, 1); p.tatap(a, p.P.x, p.P.z); if (!bayar && t > 1) { if (jarak(a, p.P) > 2.6) { A.g.set(''); return } bayar = true; if (!h.state.pay(JAJAN.ganti, 'jajan')) { A.g.set('abaUsah'); p.kata(a, KATA.miskin); for (let q = 0; q < 1.3; q += p.dt) { p.diam(w, p.P.x, p.P.z); yield } A.g.set(''); return } A.beli = true; p.nada(a.x, a.z, 14, (_, puff, k) => puff(3200, .8, .08, .05 * k)) } yield } A.g.set(''); p.kata(a, KATA.ganti); for (let t = 0; t < .8; t += p.dt) { p.diam(w, p.P.x, p.P.z); yield }
  }
  /** Back among the others, or straight to the cart with your five thousand. */
  private lepas(A: Adegan) { const i = this.list.indexOf(A), a = A.a; if (i >= 0) this.list.splice(i, 1); A.g.set(''); A.g.pasang(a.p, 0); a.p.lookYaw = null; a.p.lookPitch = 0; if (a.by !== KAMI) return; this.p.h.people.give(a); if (A.beli) this.p.h.life.beliLagi(a, A.asal, Object.keys(DARI).filter(k => DARI[k].includes(A.j))) }
  lose(a: Actor) { const A = this.list.find(q => q.a === a); if (!A) return false; A.beli = false; this.lepas(A); return true }
  calm() { for (const A of [...this.list]) { A.beli = false; this.lepas(A) } for (const B of [...this.bawa]) this.simpan(B); this.cek = 1 }
}
