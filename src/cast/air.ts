import { clamp, lerp, smooth } from '../util'
import { TAU } from './brush'

/* ---- how each of them stands, waits and walks: hands were placed with a small solver, then written down as angles ---- */
export type Pose = Record<string, number>
/** arm forward, out, turned in, elbow, wrist, grip */
export type Limb = [number, number, number, number, number, number]
export const limb = (q: Pose, n: 'L' | 'R', p: Limb, k: number) => { const c = ['a', 'o', 't', 'e', 'w', 'g']; for (let i = 0; i < 6; i++) q[c[i] + n] = lerp(q[c[i] + n], p[i], k) }
/** How much each hand still holds its own thing, 0..1 (a guitar, a stick). */
export type Holds = { L: number; R: number; /** 1 = a belly that arms cannot be folded in front of */ belly?: number }
/** len = seconds. e goes 0, 1, 0 over that time. */
export type Habit = { len: number; play(q: Pose, t: number, e: number, h: Holds): void }
export type Air = { /** what the hands and back do all the time; k = how free the hands are (0 while talking) */ base(q: Pose, t: number, k: number, h: Holds): void; /** walking; p = steps, k fades out when running */ walk(w: Pose, p: number, k: number, h: Holds): void; /** running, on top of the common stride; k fades it in */ run(w: Pose, p: number, k: number, h: Holds): void; habits: Habit[]; /** seconds between habits */ wait: [number, number]; phone?: boolean }
export const flick = (t: number, a: number, b: number) => smooth(a, a + .12, t) * smooth(b, b - .2, t)
export const AIR: Record<'jawara' | 'bapak' | 'warung' | 'wisata' | 'ojol' | 'tongkrong', Air> = {
  // calm, heavy, takes the space he stands in: one thumb in the belt, chin up
  jawara: {
    base(q, t, k) { q.hp -= 1; q.sp -= 3; q.cp -= 4; q.np += 5; q.px *= .6; q.uL -= .5; q.uR -= .5; limb(q, 'R', [9, 26, 61, 65, 6, 34], k); limb(q, 'L', [-5, 17, 26, 24, 0, 44], k) },
    walk(w, p, k) { const r = Math.sin(p * TAU); w.cr += r * 2.6 * k; w.sp -= 2 * k; w.cp -= 2.5 * k; w.np += 4 * k; for (const n of ['L', 'R']) { w['o' + n] += 7 * k; w['t' + n] += 20 * k; w['g' + n] = lerp(w['g' + n], 46, k) } w.uL += r * .7 * k; w.uR -= r * .7 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp -= 5 * k; w.cp -= 4 * k; w.np += 6 * k; w.cr += r * 5 * k; w.px += r * .012 * k; w.py -= .012 * k; for (const n of ['L', 'R']) { w['a' + n] = lerp(w['a' + n], 2, .3 * k); w['o' + n] += 14 * k; w['t' + n] += 8 * k; w['e' + n] -= 26 * k; w['g' + n] = lerp(w['g' + n], 74, k) } },
    habits: [{ len: 3.6, play(q, t, e) { limb(q, 'R', [44, -1 + Math.sin(t * 5) * 2, 42, 134 - Math.sin(t * 5) * 4, -9, 24], e); q.np += 2 * e; q.nr -= 3 * e } }, { len: 3, play(q, t, e) { q.nr += Math.sin(t * 2.1) * 17 * e; q.np += Math.cos(t * 2.1) * 7 * e; q.uL += 1 * e; q.uR += 1 * e } }, { len: 1.8, play(q, t, e) { q.np -= Math.sin(clamp(t / 1.5) * Math.PI) * 9 * e; q.cp -= 2 * e } }], wait: [2.5, 6],
  },
  // hands behind the back, belly first
  bapak: {
    base(q, t, k) { q.hp -= 2; q.sp -= 6; q.cp -= 1; q.np += 8; limb(q, 'L', [-20, 18, 97, 70, -2, 46], k); limb(q, 'R', [-21, 22, 99, 80, -2, 46], k) },
    walk(w, p, k) { w.sp -= 5 * k; w.cp -= 1 * k; w.np += 6 * k; for (const n of ['L', 'R']) { w['a' + n] -= 6 * k; w['o' + n] += 7 * k; w['t' + n] -= 14 * k } w.hr *= 1 + .3 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); w.hp -= 3 * k; w.sp -= 8 * k; w.cp -= 3 * k; w.np += 10 * k; w.hr *= 1 + .5 * k; w.nr += r * 4 * k; limb(w, 'L', [r * 3 - 17, 30, 40, 75, 3, 46], k); w.aR *= 1 - .35 * k; w.oR += 12 * k; w.eR -= 12 * k },
    habits: [{ len: 3, play(q, t, e) { const tap = Math.max(0, Math.sin(t * 7)); limb(q, 'R', [16 - tap * 3, 26 + tap * 5, 49, 86, 14, 12], e); q.np += 5 * e } }, { len: 3.4, play(q, t, e) { limb(q, 'L', [-20, 25, 35, 77, -5, 34], e); q.np += 15 * e; q.ny += 30 * e; q.cy += 6 * e; q.sr -= 4 * e } }, { len: 3, play(q, t, e) { limb(q, 'R', [45, 12 + Math.sin(t * 4) * 1.5, 32, 137 + Math.sin(t * 4) * 3, -3, 26], e); q.np += 3 * e; q.nr += 5 * e } }, { len: 3.2, play(q, t, e) { limb(q, 'R', [48 + Math.sin(t * 3) * 5, 9, -21, 66 + Math.sin(t * 3) * 12, 4, 66], e); q.ny -= 14 * e; q.cy -= 5 * e } }], wait: [2, 5],
  },
  // one fist on the hip, eyes on every customer
  warung: {
    base(q, t, k) { q.hr *= 1.35; q.sr *= 1.3; q.np += 2; limb(q, 'L', [-15, 49, 66, 92, -11, 60], k); q.oR += 5 * k; q.eR += 10 * k; q.tR += 12 * k },
    walk(w, p, k) { for (const n of ['L', 'R']) { w['e' + n] += 22 * k; w['o' + n] += 6 * k; w['g' + n] += 14 * k } w.hr *= 1 + .25 * k; w.cp += 2 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp += 2 * k; w.np += 2 * k; w.hr *= 1 + .5 * k; w.cy *= 1 - .3 * k; limb(w, 'L', [7 + r * 3, 26, 40, 113, 10, 44], k); w.oR += 16 * k; w.tR += 12 * k; w.eR += 4 * k; w.uR += .8 * k },
    habits: [{ len: 3.6, play(q, t, e) { const s = Math.sin(t * 8) * 6; limb(q, 'L', [14 + s, 23, 57, 73 - s, 13, 22], e); limb(q, 'R', [14 - s, 22, 55, 71 + s, 13, 22], e); q.np += 9 * e; q.cp += 4 * e } }, { len: 3.8, play(q, t, e) { limb(q, 'R', [54, 95, -60, 119, 7, 6], e); q.ny += Math.sin(t * 1.5) * 26 * e; q.cy += Math.sin(t * 1.5) * 8 * e; q.hp += 3 * e } }, { len: 2.8, play(q, t, e) { limb(q, 'R', [39, 34, -17, 86, 22 + Math.sin(t * 9) * 16, 22 + Math.sin(t * 9) * 20], e); q.np += Math.sin(t * 4.5) * 4 * e; q.nr += 5 * e } }], wait: [1.5, 4.5],
  },
  // the phone never goes away
  wisata: {
    phone: true,
    base(q, t, k) { q.sp += 1; q.np += 13; q.nr += Math.sin(t * .5) * 3; limb(q, 'R', [17 + Math.sin(t * 1.3) * 1.2, 8, 25, 114, 0, 40], 1); limb(q, 'L', [-29, 31, 8, 130, 14, 62], k) },
    walk(w, p, k) { limb(w, 'R', [17 + Math.sin(p * TAU * 2) * 1.6, 8, 25, 112, 0, 40], k); limb(w, 'L', [Math.sin(p * TAU) * 1.5 - 29, 31, 8, 130, 14, 62], k); w.np += 11 * k; w.cp += 2 * k },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp -= 2 * k; w.np += 5 * k; w.cy *= 1 - .35 * k; w.nr += r * 3 * k; w.uL += k; w.uR += k; limb(w, 'L', [r * 3 - 28, 32, 8, 130, 14, 66], k); limb(w, 'R', [18 - r * 13, 20, 30, 100, 0, 44], k) },
    habits: [{ len: 3.8, play(q, t, e) { const s = Math.max(0, Math.sin(t * 6.5)); limb(q, 'L', [14 + s * 4, 26, 31, 117 - s * 7, 3, 44], e) } }, { len: 4.6, play(q, t, e) { limb(q, 'R', [63, 87, -62, 59, 33, 40], e); q.np -= 20 * e; q.nr += Math.sin(t * 1.4) * 8 * e + 6 * e; q.ny -= (18 + Math.sin(t * 1.1) * 10) * e; q.hr += 3 * e; q.cy -= 6 * e; q.uL += e } }, { len: 3.4, play(q, t, e) { const s = Math.sin(clamp(t / 3.4) * Math.PI); q.np -= 21 * e; q.cp -= 6 * s * e; q.uL += 2 * s * e; q.uR += 1.4 * s * e; q.ny += Math.sin(t * 1.3) * 24 * e } }], wait: [1.5, 4],
  },
  // shoulders a little round from the handlebar, always one eye on the next order
  ojol: {
    base(q, t, k) { q.sp += 1.5; q.np -= 1; q.uL += .3; q.uR += .3; limb(q, 'L', [-8, 34, 60, 78, -9, 52], k); q.oR += 4 * k; q.tR += 14 * k; q.gR = lerp(q.gR, 46, k) },
    walk(w, p, k) { w.sp += 1.5 * k; for (const n of ['L', 'R']) { w['t' + n] += 10 * k; w['o' + n] += 4 * k; w['g' + n] += 16 * k } },
    run(w, p, k) { const r = Math.sin(p * TAU); w.sp += 5 * k; w.cp += 3 * k; w.np -= 7 * k; limb(w, 'L', [8 + r * 3, 22, 49, 66, 8, 52], k * .95); w.oR += 3 * k; w.eR += 6 * k; w.aR *= 1 + .1 * k },
    habits: [{ len: 5, play(q, t, e) { const s = flick(t % 1.3, .5, .85); limb(q, 'R', [26, -2, 55, 77, 4, 54], e); limb(q, 'L', [26 + s * 4, 19, 48, 95 - s * 6, 3, 58], smooth(.9, 1.5, t) * smooth(4.6, 4, t)); q.np += 17 * e; q.ny += 4 * e; q.cp += 3 * e } }, { len: 3.4, play(q, t, e) { const s = Math.sin(clamp(t / 3.4) * Math.PI); limb(q, 'L', [-22, 35, 95, 84, 1, 40], e); limb(q, 'R', [-22, 35, 95, 84, 1, 40], e); q.sp -= 13 * s * e; q.cp -= 9 * s * e; q.np -= 4 * s * e } }, { len: 2.6, play(q, t, e) { limb(q, 'L', [44, 9 + Math.sin(t * 6) * 1.5, 34, 136, -3, 46], e); q.nr += 7 * e; q.np -= 6 * e } }, { len: 3.4, play(q, t, e) { q.ny += Math.sin(t * 1.9) * 40 * e; q.cy += Math.sin(t * 1.9) * 9 * e; q.np -= 3 * e } }], wait: [1.5, 4],
  },
  // both hands asleep in one pocket, weight on one leg, chin in front of the toes
  tongkrong: {
    base(q, t, k) { q.hp -= 4; q.pz += .012; q.sp += 2; q.np -= 3; q.hr *= 1.5; q.sr *= 1.4; q.uL += .6; q.uR += .6; limb(q, 'L', [-7, 20, 46, 78, 15, 40], k); limb(q, 'R', [-7, 20, 46, 78, 15, 40], k) },
    walk(w, p, k) { const r = Math.sin(p * TAU); limb(w, 'L', [r * 3 - 7, 20, 46, 78, 15, 40], k); limb(w, 'R', [-r * 3 - 7, 20, 46, 78, 15, 40], k); w.cr += r * 3 * k; w.sp += 1 * k; w.np -= 2 * k; w.py += Math.abs(r) * .006 * k },
    run(w, p, k) { const r = Math.sin(p * TAU), q = Math.sin(p * TAU + 1.2); w.hp -= 3 * k; w.sp -= 5 * k; w.np -= 4 * k; w.cr += r * 4 * k; w.cy *= 1 + .25 * k; w.nr -= r * 5 * k; for (const [n, s] of [['L', 1], ['R', -1]] as const) { w['o' + n] += (15 + 9 * s * q) * k; w['e' + n] -= (36 - 12 * s * q) * k; w['t' + n] -= 10 * k; w['g' + n] = lerp(w['g' + n], 18, k); w['w' + n] += (8 + 10 * s * r) * k } },
    habits: [{ len: 3.2, play(q, t, e) { limb(q, 'R', [137, -8, 27, 146, 45 + Math.sin(t * 11) * 6, 24], e); q.np += 9 * e; q.nr -= 5 * e } }, { len: 1.1, play(q, t, e) { const s = Math.sin(clamp((t - .15) / .6) * Math.PI); q.nr -= 13 * s * e; q.ny += 20 * s * e; q.np -= 7 * s * e } }, { len: 3.6, play(q, t, e) { q.py += Math.abs(Math.sin(t * 10)) * .007 * e; q.np += 3 * e } }, { len: 1.3, play(q, t, e) { q.np -= Math.sin(clamp((t - .2) / .7) * Math.PI) * 15 * e } }], wait: [2, 5],
  },
}
