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
  /** 0..1 */ aim: number; /** metres to what the pistol points at */ point: number; /** and that is a person */ mark: boolean
  /** face to face with somebody */ fight: boolean
  /** speed of the vehicle in metres per second, -1 on foot */ ride: number
  sit: boolean
  /** on foot, no key pressed, nobody after you */ calm: boolean
}
const goal: Focus = { near: 1, far: 100, blur: 0 }, set = (near: number, far: number, blur: number) => { goal.near = near; goal.far = far; goal.blur = blur; return goal }

export class FocusPuller {
  /** which rule holds, for tests */ mood = ''
  private rest = 0; private yaw = 0; private pitch = 0; private talk = 0; private held = 0; private to = 0
  constructor(private lens: Lens) {}
  /** Where the lens should go in this moment, and how quickly. */
  private want(m: Moment): [Focus, number, string] {
    if (m.film) return [set(Math.min(m.film * .3, 30), m.film * 1.25, 5), Infinity, 'judul']
    if (m.talk) return [m.close ? set(m.talk * .55, m.talk * 1.3, 15) : set(m.talk * .5, m.talk + 2.2, 11), 14, 'ngobrol']
    if (m.face) return [set(m.body * .45, m.body + 3, 9), 2.5, 'ngobrol dari belakang']
    if (m.out) return [set(m.body * .6, m.body * 1.15, 15), 1.1, 'tumbang']
    if (m.aim > .15) return [this.held > 0 ? set(.55, Math.max(m.body + 1, this.to + 1.5), 10 * m.aim) /* only you and him */ : set(.55, Math.max(m.body + 7, m.point * 1.3), 7.5 * m.aim), 5, 'bidik']
    if (m.grab) return [set(m.body * .4, m.body + 2.6, 9), 2.4, 'rebut']
    if (m.ride >= 0) { const k = Math.min(1, Math.max(0, (m.ride - 7) / 9)); return [set(m.body * .3, 44 - 8 * k, 3.2 + 3 * k), 2, 'nyetir'] } // the faster, the more the end of the street melts; the next two seconds of road stay sharp
    if (m.fight) return [set(m.body * .4, m.body + 8, 6), 2.5, 'berantem']
    if (m.sit) return [set(m.body * .4, m.body + 8, 6), 1.5, 'duduk']
    // standing about: the street behind slowly melts away, and is back at the first step
    const k = Math.min(1, Math.max(0, (this.rest - 2.5) / 3)); return k > 0 ? [set(m.body * .45, m.body + 5 + 20 * (1 - k), 3.6 + 4.6 * k), 1.6, 'diam'] : [set(m.body * .4, m.body + 25, 3.6), 3.5, 'jalan']
  }
  /** `yaw` and `pitch`: where the player looks, in radians. */
  update(dt: number, m: Moment, yaw: number, pitch: number) {
    // measured from where the rest began, so a slow look round counts as well, and a trembling hand does not
    const was = this.mood, turned = Math.abs(yaw - this.yaw) > .02 || Math.abs(pitch - this.pitch) > .02; if (turned || !this.rest) { this.yaw = yaw; this.pitch = pitch }
    this.rest = m.calm && !turned && (was === 'jalan' || was === 'diam') ? this.rest + dt : 0
    // sweeping past a shoulder must not make the focus pump
    if (m.mark) { this.held = .4; this.to = m.point } else this.held -= dt
    // where the camera cuts the lens cuts too: the title, every new place of the talk camera, the way back from it, and waking up somewhere else
    const cut = was === '' || was === 'judul' || m.talk !== this.talk || (was === 'tumbang' && !m.out), [g, pace, mood] = this.want(m); this.talk = m.talk; this.mood = mood; this.lens.pull(g, dt, cut ? Infinity : pace)
  }
}
