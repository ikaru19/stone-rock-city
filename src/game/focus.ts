import type { Focus, Lens } from '../engine/lens'

/* ------------------------------------------------------------------ *
 *  FOCUS PULLER: decides what the lens looks at. The rule: what you   *
 *  play with stays sharp. Walking and driving get a soft distance,    *
 *  the big moments (a talk, a pistol, a car being taken, lying on     *
 *  the ground) a real cinema lens.                                    *
 * ------------------------------------------------------------------ */
export type Moment = {
  /** metres from the camera to the player or the vehicle */ body: number
  /** metres to what a fixed camera looks at (title), 0: none */ film: number
  /** metres to whom the talk camera looks at, 0: no talk */ talk: number; /** one face fills the picture */ close: boolean; /** a talk where the game camera stays, because there was no room for the other one */ face: boolean
  /** lying down, waiting for the ambulance */ out: boolean
  /** busy with somebody's vehicle or pockets */ grab: boolean
  /** 0..1 */ aim: number; /** metres to what the pistol points at */ point: number
  /** face to face with somebody */ fight: boolean
  /** speed of the vehicle in metres per second, -1 on foot */ ride: number
  sit: boolean
  /** on foot, no key and no mouse */ calm: boolean
}
const goal: Focus = { near: 1, far: 100, blur: 0 }, set = (near: number, far: number, blur: number) => { goal.near = near; goal.far = far; goal.blur = blur; return goal }

export class FocusPuller {
  /** which rule holds, for tests */ mood = ''
  private rest = 0; private was = 0
  constructor(private lens: Lens) {}
  /** Where the lens should go in this moment, and how quickly. */
  private want(m: Moment): [Focus, number, string] {
    if (m.film) return [set(m.film * .3, m.film * 1.25, 5), Infinity, 'judul']
    if (m.talk) return [m.close ? set(m.talk * .55, m.talk * 1.3, 15) : set(m.talk * .5, m.talk + 2.2, 11), 14, 'ngobrol']
    if (m.face) return [set(m.body * .45, m.body + 3, 9), 2.5, 'ngobrol dari belakang']
    if (m.out) return [set(m.body * .6, m.body * 1.15, 15), 1.1, 'tumbang']
    if (m.aim > .15) return [set(.55, Math.max(m.body + 7, m.point * 1.3), 7.5 * m.aim), 5, 'bidik']
    if (m.grab) return [set(m.body * .4, m.body + 2.6, 9), 2.4, 'rebut']
    if (m.ride >= 0) return [set(m.body * .3, 42 + m.ride * 2.4, 3.2), 2, 'nyetir']
    if (m.fight) return [set(m.body * .4, m.body + 8, 6), 2.5, 'berantem']
    if (m.sit) return [set(m.body * .4, m.body + 8, 6), 1.5, 'duduk']
    // standing about: the street behind slowly melts away, and is back at the first step
    const k = Math.min(1, Math.max(0, (this.rest - 2.5) / 3)); return k > 0 ? [set(m.body * .45, m.body + 5 + 20 * (1 - k), 3.6 + 4.6 * k), 1.6, 'diam'] : [set(m.body * .4, m.body + 25, 3.6), 3.5, 'jalan']
  }
  /** `look`: any number that changes when the camera is turned. */
  update(dt: number, m: Moment, look: number) {
    this.rest = m.calm && Math.abs(look - this.was) < .003 ? this.rest + dt : 0; this.was = look
    const [g, pace, mood] = this.want(m), jump = mood !== this.mood && (this.mood === 'judul' || this.mood === ''); this.mood = mood; this.lens.pull(g, dt, jump ? Infinity : pace)
  }
}
