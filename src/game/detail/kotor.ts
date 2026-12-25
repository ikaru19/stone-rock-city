import * as THREE from 'three'
import { Rng, clamp, smooth, v3 } from '../../util'
import { GLOW } from '../../cast/mould'
import type { Actor } from '../types'
import { UP } from './alas'
import type { Asap, Mulut, Tuan } from './alas'
import { bebas } from './bersama'
/* ------------------------------------------------------------------ *
 *  DIRTY CLOTHES: a fall on soil or grass and the spray of a passing  *
 *  wheel leave mud on jacket and trousers. Keepers glance at it, and  *
 *  one of them says something, once. Rain, sleep or a new day wash    *
 *  it off. Kept with the player's own flags, so it is saved.          *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, max, atan2 } = Math
const KATA = {
  jatuh: ['Habis nyungsep, Mas?', 'Itu jaket apa sawah?', 'Tanahnya jangan dibawa pulang semua, Mas.', 'Jatuh? Yang penting nggak nabrak dagangan.'],
  ciprat: ['Kecipratan, ya? Sini memang kolamnya.', 'Celananya habis renang, Mas?', 'Yang bawa mobil nggak minta maaf, ya.'],
  lewat: ['Mas, belakangnya kotor, lho.', 'Aduh, eman jaketnya.', 'Direndam dulu, Mas, jangan langsung digiles.'],
}
const PASIR = '(fract(sin(dot(floor(p),vec3(127.1,311.7,74.7)))*43758.5453))'
export class Kotor {
  private u = { k: { value: 0 }, mud: { value: new THREE.Color('#5b4430') } }; private mat: THREE.Material | null = null; private down = false; private air = 0; private said = false; private lihat = new Map<object, number>(); private r = new Rng(55); private splash = 0; private t = 0; private day = 0; private who: { a: Actor; t: number } | null = null; /** a keeper looks down at you */ private tunduk: { a: Actor; t: number } | null = null; /** for tests */ stats = { jatuh: 0, ciprat: 0, lirik: 0, komentar: 0 }; private jalanan = false
  constructor(private T: Tuan, private asap: Asap, private mulut: Mulut) { T.state.on(c => { if (c.t === 'time') { if (c.skipped && c.skipped > 3) this.bersih(); else if (c.day !== this.day && this.day) this.bersih(); this.day = c.day } else if (c.t === 'load') { this.day = T.state.d.day; this.said = this.k > .05 } }) }
  /** 0 clean .. 1 covered. */
  get k() { const v = this.T.state.d.flags.kotor; return typeof v === 'number' ? v : 0 }
  set k(v: number) { const f = this.T.state.d.flags; if (v > .02) f.kotor = clamp(v); else delete f.kotor }
  bersih() { this.k = 0; this.said = false; this.lihat.clear() }
  /** Something wet or brown lands on you. */
  kena(n: number, street: boolean) { if (this.k < .05) { this.said = false; this.lihat.clear() } this.jalanan = street; this.k = clamp(this.k + n) }
  /** The mud is painted by the material of the player's own clothes, which nobody else wears. Done while the curtain is still closed. */
  private pasang() {
    const o = this.T.me['outfit'] as { mat: THREE.MeshStandardMaterial | null } | null, m = o?.mat; if (!m || m === this.mat) return; this.mat = m; const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m), U = this.u
    m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uKotor = U.k; s.uniforms.uTanah = U.mud; s.vertexShader = 'varying vec3 vTubuh;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTubuh=position;'); s.fragmentShader = `varying vec3 vTubuh;uniform float uKotor;uniform vec3 uTanah;float kH(vec3 p){return ${PASIR};}float kN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(kH(i),kH(i+vec3(1,0,0)),f.x),mix(kH(i+vec3(0,1,0)),kH(i+vec3(1,1,0)),f.x),f.y),mix(mix(kH(i+vec3(0,0,1)),kH(i+vec3(1,0,1)),f.x),mix(kH(i+vec3(0,1,1)),kH(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + s.fragmentShader.replace('#include <alphatest_fragment>', `if(uKotor>.01){vec3 b=vTubuh;float a=kN(b*vec3(8.,5.5,8.)+3.),c=kN(b*21.+9.),e=kN(b*70.),low=smoothstep(.95,.15,b.y)*.12+smoothstep(.95,1.05,b.y)*.05,n=a*.62+c*.3+e*.08+low;float t=mix(.93,.5,uKotor),s=smoothstep(t,t+.13,n)*smoothstep(1.47,1.4,b.y)*smoothstep(0.,.1,uKotor);diffuseColor.rgb=mix(diffuseColor.rgb,uTanah*${GLOW.toFixed(2)}*(.7+.55*c),s*.88);}\n#include <alphatest_fragment>`) }
    m.customProgramCacheKey = () => key + 'kotor'; m.needsUpdate = true
  }
  update(dt: number) {
    const T = this.T, P = T.pos, foot = !T.driving(); this.t += dt; if (!this.mat || (this.t % 3 < dt)) this.pasang(); this.u.k.value = this.k; this.splash -= dt; if (!this.day) this.day = T.state.d.day
    // a fall: only where there is something to bring along
    const low = foot && (T.jatuh() || T.combat.me.act === 'lie' || T.combat.me.act === 'fall'); if (low && !this.down) { this.down = true; this.air = 0 } if (low && (this.air += dt) > .35 && this.air < 9) { this.air = 99; const soft = T.soft(P.x, P.z), wet = T.sky.wet > .35; if (soft || wet) { this.stats.jatuh++; this.kena(soft ? this.r.range(.5, .75) + (wet ? .15 : 0) : .4, false) } } if (!low) this.down = false
    if (foot && T.sky.wet > .4 && this.splash < 0 && !T.sibuk()) this.lewat(); const V = T.driving(); if (V && !V.car && T.sky.wet > .5 && abs(V.speed) > 6 && this.k < .3) { this.jalanan = true; this.k = this.k + dt * .008 }
    // washed off by the rain, when nothing is overhead
    const k = this.k; if (k > 0 && T.sky.rain > .35 && !(V && V.car)) { if (this.t % .5 < dt) this.basah = T.space.ray(O.set(P.x, T.tanah(P.x, P.z) + 1.9, P.z), UP, 6) >= 6; if (this.basah) this.k = k - dt / 55 } else this.basah = false
    if (this.tunduk && (this.tunduk.t -= dt) < 0) { this.tunduk.a.p.lookPitch = 0; this.tunduk = null } if (this.who) { const w = this.who; if ((w.t -= dt) < 0) { w.a.p.lookYaw = null; this.who = null } else w.a.p.lookYaw = atan2(P.x - w.a.x, P.z - w.a.z) } if (k > .12 && foot && this.t % .25 < dt && !T.sibuk()) this.mata()
  }
  private basah = false
  /** A wheel goes through the wet right beside you. */
  private lewat() {
    const T = this.T, P = T.pos; for (const m of T.traffic.movers) {
      if (m.v < 5) continue; const dx = P.x - m.fx, dz = P.z - m.fz; if (abs(dx) > 7 || abs(dz) > 7) continue; const s = sin(m.heading), c = cos(m.heading), f = dx * s + dz * c, l = dx * c - dz * s, e = abs(l) - m.half; if (f < -m.back - .2 || f > m.front + .4 || e < .1 || e > 1.9) continue
      this.splash = this.r.range(12, 30); const side = Math.sign(l), y = T.tanah(m.fx, m.fz) + .08, k = smooth(1.9, .6, e); for (let i = 0; i < 46; i++) { const r = this.r, v = r.range(1.4, 4.6), x = m.fx - s * r.range(-.3, m.wb) + c * side * m.half, z = m.fz - c * r.range(-.3, m.wb) - s * side * m.half; this.asap.tambah(x, y, z, c * side * v + s * m.v * r.range(.1, .4), r.range(.8, 3.2), -s * side * v + c * m.v * r.range(.1, .4), r.range(.012, .04), r.range(.35, .7), .6, true) } T.snd.splash(1.5 * max(.5, T.near(m.fx, m.fz, 14))); this.stats.ciprat++; this.kena(.16 + .22 * k, true); return
    }
  }
  /** Who sees it: keepers look down at your trousers, and one person, once, has something to say. */
  private mata() {
    const T = this.T, P = T.pos; if (this.who) return; for (const d of T.life.desks) { const k = d.k; if (!k || d.dist > 5 || k.job !== 'work' || d.phase > 0 && d.line[0] && !d.line[0].me) continue; const last = this.lihat.get(d) ?? -99; if (this.t - last < 45) continue; if (T.space.ready(P.x, P.z) && hypot(k.a.x - P.x, k.a.z - P.z) > 4.6) continue; this.lihat.set(d, this.t); this.stats.lirik++; k.chat = null; k.act(''); k.idle = 3.2; k.yaw = atan2(P.x - k.a.x, P.z - k.a.z); if (this.tunduk) this.tunduk.a.p.lookPitch = 0; k.a.p.lookPitch = .5; this.tunduk = { a: k.a, t: 3.2 }; if (!this.said && this.mulut.kata(k.a, this.jalanan ? KATA.ciprat : KATA.jatuh, 6)) { this.said = true; T.life['sayT'] = max(T.life['sayT'], 2.4); this.stats.komentar++ } return }
    if (this.said || this.k < .3 || !this.r.chance(.05)) return; for (const a of T.people.near(P.x, P.z, 3.2)) { if (a.by !== null || a.p.look.kid || a.p.sit || !bebas(a.p)) continue; this.who = { a, t: 1.8 }; this.said = true; this.stats.komentar++; this.mulut.kata(a, KATA.lewat, 1.5); return }
  }
}
const O = v3()
