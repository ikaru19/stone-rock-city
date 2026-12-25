import * as THREE from 'three'
import { paintsOf } from '../../cast/loom'
import type { CastLook } from '../../cast'
import { v3 } from '../../util'
import { morePoses } from '../poses'
import type { Actor, Ride } from '../types'
import { lying } from '../weapons'
import { Gaya, KAMI, Panggung, dari, jarak, sela, ukuran, type Jalan } from './panggung'
/* ------------------------------------------------------------------ *
 *  THE OWNER'S SANDAL. You ride off on somebody's scooter before his  *
 *  eyes and he cannot catch you any more: off comes the sandal, and   *
 *  it flies. On your back it only says plak. He goes home on one.     *
 *  game/heat.ts hands him over the moment the chase is lost.          *
 * ------------------------------------------------------------------ */
const { sin, cos, max, min, atan2, PI } = Math
const KATA = {
  copot: ['Awas kamu!', 'Nih! Sandalku!', 'Tak lempar, kowe!'], kena: ['KENA! Rasakno!', 'Nah! Kena!', 'Plak! Itu baru yang kanan!'], luput: ['Yah. Luput.', 'Sandalku... Ikut pergi juga.', 'Meleset. Anginnya itu lho.'],
  capek: ['Hah... hah... motor hilang, sandal hilang.', 'Hah... cicilannya masih setahun...', 'Hah... besok beli yang ada talinya.'], mobil: ['Hah... hah... mobil hilang, sandal hilang.', 'Hah... cicilannya masih tiga tahun...'], pulang: ['Pulang jalan kaki. Sebelah.', 'Aspalnya anget, rek.', 'Tinggal sebelah. Mau dijual ya nggak laku.'], hujan: ['Udan pisan. Lengkap.', 'Motor nggak ada, sandal sebelah, sekarang udan.', 'Untung yang sebelah masih kering.'],
}
morePoses({
  // the foot comes up behind, the hand takes what is on it, and over the shoulder it goes
  lemparSandal: { feet: true, in: .12, calm: .3, k: [[0, { sp: 6, sr: -8, ZR: -.12, YR: .3, PR: -60, X: .1, iR: 1, xR: .16, yR: .56, zR: -.14, fxR: -.3, fyR: -1, fzR: 0, bxR: -.6, byR: 0, bzR: -.6, gR: 20, vL: 1, aL: 40, oL: 50, eL: 20 }], [.16, { gR: 66, yR: .5 }], [.36, { YR: .02, ZR: -.2, PR: 0, sp: -10, sr: 0, cy: -22, xR: .24, yR: 1.62, zR: -.2, fxR: 0, fyR: .7, fzR: -.7, bxR: 0, byR: .6, bzR: .8, aL: 60, oL: 20 }], [.44, { cy: -26, sp: -13, zR: -.26 }], [.55, { sp: 14, cy: 16, zR: .42, yR: 1.5, xR: .08, fyR: .2, fzR: 1, ZR: .16 }], [.6, { gR: 10 }], [.85, { sp: 20, cy: 22, zR: .4, yR: 1.0, xR: -.06, fyR: -.8 }], [1.4, { sp: 4, cy: 0, sr: 0, ZR: 0, YR: 0, X: 0, iR: 0, gR: 20, vL: 0 }]] },
  // hands on the knees
  ngos: { loop: true, own: true, feet: true, in: .4, calm: .4, k: [[0, { py: -.1, pz: -.08, hp: 32, sp: 26, cp: 8, np: -14, X: .13, i: 1, x: .16, y: .58, z: .16, fx: 0, fy: -.8, fz: .5, bx: 0, by: -.4, bz: -1, g: 24 }], [.55, { sp: 31, cp: 12, u: 2 }], [1.1, {}]] },
  // one side is lower than the other now
  pincang: { loop: true, in: .3, calm: .8, k: [[0, {}], [.28, { py: -.022, sr: 5, hr: 3 }], [.62, { py: 0, sr: -1, hr: 0 }], [.95, {}]] },
})
/** A bare foot, a little larger than any shoe that may be under it. Right foot, from the ankle. */
let telapak: THREE.BufferGeometry | null = null
function kaki(skin: string, bawah: number) {
  const m = new THREE.MeshStandardMaterial({ color: skin, roughness: .75 }), g = new THREE.Group(); if (!telapak) telapak = new THREE.SphereGeometry(1, 12, 9)
  const b = (w: number, h: number, l: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(telapak!, m); o.scale.set(w, h, l); o.position.set(x, y - bawah, z); o.castShadow = true; o.userData.role = 'none'; g.add(o) }
  b(.056, .066, .072, 0, .055, -.03); b(.061, .056, .115, 0, .048, .07); b(.064, .034, .075, 0, .032, .15); for (const [x, r, z] of [[.04, .021, .207], [.017, .017, .214], [-.004, .016, .211], [-.024, .015, .203], [-.043, .014, .191]]) b(r, r * .9, r * 1.25, x, r * .9, z); g.userData.role = 'none'; return g
}
type Adegan = { a: Actor; w: Jalan; g: Gaya; r: Ride; kerja: Generator<void, void, void>; kaki: THREE.Group | null; step: string }

export class Sandal {
  list: Adegan[] = []; /** thrown, and landed on a back: for tests */ readonly catat = { lempar: 0, kena: 0 }; private sudah = new WeakSet<Actor>(); private polos: { a: Actor; kaki: THREE.Group }[] = []
  constructor(private p: Panggung) {}
  /** Heat asks for every owner on every step of the chase. `lepas` takes him out of its hands. True: he is ours now. */
  minta(a: Actor, r: Ride, lepas: () => void) {
    const p = this.p, d = jarak(a, r), v = Math.abs(r.speed); if (this.list.length || this.sudah.has(a) || a.p.look.kid || d < 4.5 || d > 24 /* what you notice is where it comes down, not where it comes from */ || v < 3 || v < min(a.v, 5) - (d > 9 ? .8 : 0) || !p.melihat(a, r.x, r.z, .3)) return false; this.sudah.add(a); lepas(); if (!p.h.people.take(a, KAMI)) return true
    const A = { a, w: p.jalan(a), g: new Gaya(), r, kaki: null, step: 'lempar' } as unknown as Adegan; (a.p as { gear?: boolean }).gear = false; A.kerja = this.main(A); this.list.push(A); return true
  }
  update() { for (let i = this.list.length - 1; i >= 0; i--) { const A = this.list[i]; if (A.a.by !== KAMI) { if (A.kaki) { this.polos.push({ a: A.a, kaki: A.kaki }); A.kaki = null } this.list.splice(i, 1); continue } if (A.kerja.next().done || jarak(A.a, this.p.P) > 85) this.lepas(A) } for (let i = this.polos.length - 1; i >= 0; i--) { const { a, kaki } = this.polos[i]; if (!a.p.g.parent || jarak(a, this.p.P) > 60 || !this.p.tampak(a.x, a.z)) { kaki.removeFromParent(); this.polos.splice(i, 1) } } }
  gesture(dt: number) { for (const A of this.list) A.g.pasang(A.a.p, dt) }
  private telanjang(A: Adegan, on: boolean) { if (on && !A.kaki) { const k = A.a.p.look as CastLook, b = A.a.p.bones[16]; b.updateWorldMatrix(true, false); A.kaki = kaki(k.kind ? paintsOf(k.kind, k.variant).skin : '#a9744f', PERGELANGAN); b.add(A.kaki) } else if (!on && A.kaki) { A.kaki.removeFromParent(); A.kaki = null } }

  private *main(A: Adegan): Generator<void, void, void> {
    const p = this.p, { a, w, r } = A; a.p.lookYaw = null; A.g.set('lemparSandal'); p.kata(a, KATA.copot); let o: THREE.Object3D | null = null, kena = 0; const v0 = r.speed
    for (let t = 0; t < 1.4; t += p.dt) {
      a.v = max(0, a.v - p.dt * 14); const x = { x: a.x + sin(a.p.heading) * a.v * p.dt, z: a.z + cos(a.p.heading) * a.v * p.dt }; p.keluar(x); a.x = x.x; a.z = x.z; w.v = 0; const e = atan2(r.x - a.x, r.z - a.z); a.p.heading += ((e - a.p.heading + PI * 3) % (PI * 2) - PI) * min(1, p.dt * 9); p.tatap(a, r.x, r.z)
      if (!o && t > .15) { o = lying('sandal'); o.userData.sandal = true; o.scale.setScalar(1.2); o.position.set(-.03, -.06, 0); a.p.bones[10].add(o); this.telanjang(A, true) } if (o && !A.step.startsWith('t') && t > .55) { A.step = 'terbang'; this.catat.lempar++; this.terbang(A, o, (r.speed - v0) / t, k => (kena = k)) } yield
    }
    A.g.set(''); for (let t = 0; t < 1.5 && !kena; t += p.dt) { p.diam(w, r.x, r.z, 5); p.tatap(a, r.x, r.z); yield } p.kata(a, kena > 0 ? KATA.kena : KATA.luput); for (let t = 0; t < 1.1; t += p.dt) { p.diam(w, r.x, r.z); yield }
    A.step = 'ngos'; A.g.set('ngos'); a.p.lookYaw = null; let said = false; for (let t = 0; t < 3.2; t += p.dt) { a.v = 0; if (!said && t > 1) { said = true; p.kata(a, r.car ? KATA.mobil : KATA.capek) } yield }
    A.step = 'pulang'; const basah = p.now.rain > .25; A.g.set(basah ? 'tutupKepala' : 'pincang'); let kata = 3; const g = p.pergi(w, basah ? 2 : 1.15); for (;;) { if ((kata -= p.dt) < 0) { kata = 99; if (jarak(a, p.P) < 35) p.kata(a, basah ? KATA.hujan : KATA.pulang) } if (g.next().done) return; yield }
  }
  /** Aimed at where your back will be, `gas`: how much faster you get per second. Too far away and it falls short. */
  private terbang(A: Adegan, o: THREE.Object3D, gas: number, hasil: (k: number) => void) {
    const p = this.p, r = A.r, f = o.getWorldPosition(v3()), H = r.car ? r.car.m.spec.H : 1.2, /* half of them sail past your ear and land on the road just in front of you: you see it come down and ride past it */ lewat = p.r.chance(.5), luput = lewat ? (ukuran(r)[0] + p.r.range(.45, .8)) * (dari(r, A.a.x, A.a.z)[0] < 0 ? -1 : 1) /* on his side, not across you */ : 0, back = lewat ? p.r.range(2.2, 3.6) : r.car ? -r.car.m.spec.L * .3 : -.05, cepat = lewat ? 32 : 25
    /** where your back is in t seconds */ const di = (t: number) => { const s = r.speed * t + .5 * max(0, gas) * t * t + back, c = cos(r.heading), n = sin(r.heading); return { x: r.x + n * s + c * luput, z: r.z + c * s - n * luput } }
    let T = .4; for (let i = 0; i < 8; i++) { const q = di(T); T = min(1.5, Math.hypot(q.x - f.x, q.z - f.z) / (lewat ? 24 : 23)) } const q = di(T), y = p.h.place.h(q.x, q.z) + (lewat ? .1 : H * .95), k = min(1, cepat * T / Math.hypot(q.x - f.x, q.z - f.z))
    p.nada(f.x, f.z, 30, (_, puff, v) => puff(900, 1.2, .16, .05 * v)); let kabar = false, a = 0
    p.jatuh(o, { x: (q.x - f.x) / T * k, y: (y - f.y) / T + 4.9 * T, z: (q.z - f.z) / T * k }, v3(9, 6, 4), new THREE.Euler(0, p.r.range(0, 6), 0), .012, { tahan: 45, plak: j => {
      const s = j.o.position, h = s.y - p.h.place.h(s.x, s.z), sisa = T - j.t; if (h < .25 && j.t > .3) { if (!kabar) { kabar = true; hasil(-1); if (lewat) { j.vx *= .3; j.vz *= .3 } } return false } if (kabar) return false
      if (sisa > .08 && k === 1) { const e = di(sisa), m = 16 * p.dt, X = (e.x - s.x) / sisa - j.vx, Z = (e.z - s.z) / sisa - j.vz, L = Math.hypot(X, Z) || 1; a = min(m, L); j.vx += X / L * a; j.vz += Z / L * a } // the wind helps a little
      if (sela(r, s.x, s.z) > .16 || h > H + .55 || h < .35) return false; kabar = true; hasil(1); this.catat.kena++; p.h.plak(s.x, s.z, !!r.car); return true } })
  }
  private lepas(A: Adegan) { const i = this.list.indexOf(A), a = A.a; if (i >= 0) this.list.splice(i, 1); if (A.kaki && this.p.tampak(a.x, a.z)) { this.polos.push({ a, kaki: A.kaki }); A.kaki = null } else this.telanjang(A, false); A.g.set(''); A.g.pasang(a.p, 0); a.p.lookYaw = null; if (a.by === KAMI) this.p.h.people.give(a) }
  lose(a: Actor) { const A = this.list.find(q => q.a === a); if (!A) return false; for (const b of a.p.bones[10].children) if (!(b as THREE.Bone).isBone && b.userData.sandal) b.removeFromParent(); this.lepas(A); return true }
  calm() { for (const A of [...this.list]) this.lepas(A); for (const q of this.polos) q.kaki.removeFromParent(); this.polos.length = 0 }
}
/** how high the ankle is over the sole */ const PERGELANGAN = .078
