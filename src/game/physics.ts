/**
 * Small rigid body world: boxes, short cylinders and balls against the ground, walls, vehicles, people and each other.
 * It knows nothing about three.js or the town. The host hands in the ground and the walls (see Env), calls `update` once a frame and reads
 * positions back with `matrix`. Everything another file may use is public at the top of the class, so a ready-made engine could take its place.
 *
 * How it works: fixed steps of 1/60 s, each cut into four short ones. Touching points are found once per step and solved as soft contacts
 * with the push of the step before as first guess; that is what keeps a pile of boxes standing with so little work.
 * Units: metres, kilograms, seconds, radians. A model has its origin at the foot, y up, forward is +z at heading 0.
 */
export type Env = {
  /** Highest surface at or below `top`; the terrain itself when there is nothing else. */ ground(x: number, z: number, top: number): number
  /** Pushes a circle at height y out of anything upright. True when it touched something. */ wall?(p: { x: number; z: number }, y: number, r: number): boolean
  /** Distance along a ray to the first upright thing, or `max`. Keeps fast things from flying through thin walls. */ ray?(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number
}
/** x, y, z = centre in model space. Box: half width, half height, half depth. Cylinder (upright): radius, half height. Ball: radius. */
export type Part = { t: 'box' | 'cyl' | 'ball'; x?: number; y?: number; z?: number; w: number; h?: number; d?: number }
export type Shape = {
  parts: Part[]; kg: number
  /** where the weight sits, in model space; left out: the middle */ com?: [number, number, number]
  /** points that touch the ground and walls, when corners of the boxes would look wrong (table legs, wheels) */ feet?: [number, number, number][]
  /** grip, 0 to 1 */ grip?: number; /** bounce, 0 to 1 */ bounce?: number; /** steepest slope (rise / run) on which it does not roll away */ roll?: number
  /** harder (above 1) or easier to spin than a solid block */ spin?: number
}
export type Hit = {
  a: Body; /** the other thing; null for ground and walls */ b: Body | null; mover: Mover | null; wall: boolean
  x: number; y: number; z: number; /** closing speed in m/s */ speed: number; /** kg m/s */ push: number
}
/** A point that carries weight or push right now, where it is drawn. The normal points at the thing. */
export type Touch = { x: number; y: number; z: number; nx: number; ny: number; nz: number; /** newton */ push: number }
export type Cast = { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }

export const STEP = 1 / 60, GRAVITY = 13, TOP_SPEED = 25
const SUB = 4, h = STEP / SUB, TOP_SPIN = 20, SLOP = .002, PUSH = 3, CELL = 2.5, HASH = 4096, MAXC = 4096, S = 64, FEET = 14, MOVERS = 48
const BOX = 0, CYL = 1, BALL = 2, GROUND = 1, WALL = 2
// soft contact: how fast an overlap is closed (hertz), very strongly damped. Ground and walls are twice as stiff as things.
const soft = (hz: number) => { const w = 2 * Math.PI * hz, a = 20 + h * w, b = h * w * a, c = 1 / (1 + b); return [w / a, b * c, c] }
const [RATE, MASS, KEEP] = soft(30), [RATE0, MASS0, KEEP0] = soft(60)
// offsets inside one contact: normal, two directions along the surface, lever arms, 3 x (turning parts), masses, pushes, ...
const T1 = 3, T2 = 6, RA = 9, RB = 12, TURN = 15, MN = 51, M1 = 52, M2 = 53, JN = 54, J1 = 55, J2 = 56, SEP = 57, MU = 58, BO = 59, VN = 60, CAP = 61, MAXJ = 62, SUM = 63

/** A shape worked out once and shared by all things of that kind. */
export class Form {
  n: number; t: Uint8Array; c: Float64Array; e: Float64Array; br: Float64Array; feet: Float64Array; nf: number; round: number; balls: Float64Array; com: [number, number, number]; im: number; ii: [number, number, number]; r = 0; low: number; /** outline: middle (from the centre of weight) and half sizes */ mid: number[]; half: number[]; mu: number; bounce: number; roll: number; kg: number
  constructor(s: Shape) {
    const P = s.parts, vol = P.map(p => p.t === 'box' ? 8 * p.w * (p.h ?? p.w) * (p.d ?? p.w) : p.t === 'cyl' ? 2 * Math.PI * p.w * p.w * (p.h ?? p.w) : 4.19 * p.w ** 3), all = vol.reduce((a, b) => a + b, 0), mid = (k: 'x' | 'y' | 'z') => P.reduce((q, p, i) => q + (p[k] ?? 0) * vol[i], 0) / all
    this.com = s.com ?? [mid('x'), mid('y'), mid('z')]; this.n = P.length; this.t = new Uint8Array(P.map(p => p.t === 'box' ? BOX : p.t === 'cyl' ? CYL : BALL)); this.c = new Float64Array(this.n * 3); this.e = new Float64Array(this.n * 3); this.br = new Float64Array(this.n); this.kg = s.kg; this.im = 1 / s.kg; this.mu = s.grip ?? .5; this.bounce = s.bounce ?? .15; this.roll = s.roll ?? .02
    const I = [0, 0, 0], lo = [9, 9, 9], hi = [-9, -9, -9], pts: number[] = []
    P.forEach((p, i) => {
      const w = p.w, H = p.t === 'ball' ? w : p.h ?? w, d = p.t === 'box' ? p.d ?? w : w, c = [(p.x ?? 0) - this.com[0], (p.y ?? 0) - this.com[1], (p.z ?? 0) - this.com[2]], m = (s.kg * vol[i]) / all; this.c.set(c, i * 3); this.e.set([w, H, d], i * 3)
      this.br[i] = p.t === 'box' ? Math.hypot(w, H, d) : p.t === 'cyl' ? Math.hypot(w, H) : w; this.r = Math.max(this.r, Math.hypot(...c) + this.br[i])
      const own = p.t === 'box' ? [(H * H + d * d) / 3, (w * w + d * d) / 3, (w * w + H * H) / 3] : p.t === 'cyl' ? [w * w / 4 + H * H / 3, w * w / 2, w * w / 4 + H * H / 3] : [.4 * w * w, .4 * w * w, .4 * w * w]
      for (let k = 0; k < 3; k++) { I[k] += m * (own[k] + c[(k + 1) % 3] ** 2 + c[(k + 2) % 3] ** 2); const e = [w, H, d][k]; lo[k] = Math.min(lo[k], c[k] - e); hi[k] = Math.max(hi[k], c[k] + e) }
      if (!s.feet && p.t === 'box') for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pts.push(c[0] + x * w, c[1] + y * H, c[2] + z * d)
    })
    this.round = this.n === 1 && !s.feet ? this.t[0] : 0; if (s.feet) for (const f of s.feet) for (let k = 0; k < 3; k++) pts.push(f[k] - this.com[k])
    this.feet = new Float64Array(pts.slice(0, FEET * 3)); this.nf = this.feet.length / 3; for (let i = 0; i < this.nf; i++) this.r = Math.max(this.r, Math.hypot(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]))
    // very long, thin things spin so easily about their length that they never calm down: leave them a little lazier
    const most = Math.max(...I), k = s.spin ?? 1; this.ii = I.map(v => 1 / (Math.max(v, most * .16) * k)) as [number, number, number]
    // one or two upright circles that stay out of walls; the exact corners are then measured against that wall
    const half = lo.map((v, i) => (hi[i] - v) / 2), c = lo.map((v, i) => (hi[i] + v) / 2), L = half.indexOf(Math.max(...half)), r = this.round === BALL ? half[0] : Math.hypot(half[(L + 1) % 3], half[(L + 2) % 3]), off = half[L] - r * .75, B: number[] = []; this.low = Math.min(...half); this.mid = c; this.half = half
    for (const q of off > .3 * r ? [1, -1] : [0]) { const p = [...c]; p[L] += q * off; B.push(...p, r) } this.balls = new Float64Array(B)
  }
}
/** One thing. Read it freely; change it through Physics. */
export class Body {
  alive = true; constructor(readonly w: Physics, readonly i: number, readonly form: Form, public tag: unknown) {}
  get x() { return this.w.X[this.i * 3] } get y() { return this.w.X[this.i * 3 + 1] } get z() { return this.w.X[this.i * 3 + 2] }
  get vx() { return this.w.V[this.i * 3] } get vy() { return this.w.V[this.i * 3 + 1] } get vz() { return this.w.V[this.i * 3 + 2] }
  get speed() { return Math.hypot(this.vx, this.vy, this.vz) } get spin() { const W = this.w.W, i = this.i * 3; return Math.hypot(W[i], W[i + 1], W[i + 2]) }
  get awake() { return this.w.on[this.i] === 1 }
  /** 1 upright, 0 on its side, -1 upside down */ get up() { return this.w.R[this.i * 9 + 4] }
}
/** A vehicle or a person: goes where the host says, and pushes things with its own weight. */
export class Mover {
  /** what it lost by pushing things, to be handed back to whoever steers it: m/s along x and z, rad/s */ lostX = 0; lostZ = 0; lostA = 0
  /** thing it ran into hardest since the last update, and how fast */ met: Body | null = null; metV = 0
  x = 0; y = 0; z = 0; a = 0; p = 0; tx = 0; ty = 0; tz = 0; ta = 0; tp = 0; vx = 0; vy = 0; vz = 0; om = 0; live = false; on = false; tag: unknown = null
  constructor(readonly i: number, public form: Form, public person: boolean) {}
  /** strongest push in newton, 0 = as much as its weight gives */ force = 0; /** a falling body: what it lands on from above is swept along instead of carrying it */ limp = false
}

/* ---------- scratch space, so that nothing is allocated while things move ---------- */
const A = new Float64Array(15), B = new Float64Array(15), BEST = new Float64Array(8), P0 = new Float64Array(96), P1 = new Float64Array(96), FACE = new Float64Array(12), PT = { x: 0, z: 0 }, N3 = new Float64Array(3), Q3 = new Float64Array(6), OCT = Array.from({ length: 8 }, (_, i) => [Math.cos((i + .5) * Math.PI / 4), Math.sin((i + .5) * Math.PI / 4)]).flat()
let ta = 0, tb = 0
/** How far a part reaches from its centre along a direction. */
const reach = (s: Float64Array, t: number, x: number, y: number, z: number) => {
  const u = Math.abs(s[6] * x + s[7] * y + s[8] * z); if (t === CYL) return s[13] * u + s[12] * Math.sqrt(Math.max(0, 1 - u * u))
  return s[12] * Math.abs(s[3] * x + s[4] * y + s[5] * z) + s[13] * u + s[14] * Math.abs(s[9] * x + s[10] * y + s[11] * z)
}
/** Tries one direction to keep A and B apart. False: there is a gap wider than `m`, so they do not touch. */
function apart(x: number, y: number, z: number, kind: number, i: number, j: number, m: number) {
  const l = x * x + y * y + z * z; if (l < 1e-5) return true; if (Math.abs(l - 1) > 1e-9) { const k = 1 / Math.sqrt(l); x *= k; y *= k; z *= k }
  const d = (A[0] - B[0]) * x + (A[1] - B[1]) * y + (A[2] - B[2]) * z, o = reach(A, ta, x, y, z) + reach(B, tb, x, y, z) - Math.abs(d); if (o < -m) return false
  if (o < BEST[0] - (kind > 1 ? .004 : 1e-4)) { const s = d < 0 ? -1 : 1; BEST[0] = o; BEST[1] = x * s; BEST[2] = y * s; BEST[3] = z * s; BEST[4] = kind; BEST[5] = i; BEST[6] = j } return true
}
/** Corners of the side of a part that looks along d. A cylinder on its side gives a line. */
function side(s: Float64Array, t: number, x: number, y: number, z: number, o: Float64Array) {
  if (t === CYL) {
    const a = s[6] * x + s[7] * y + s[8] * z, r = s[12], H = s[13]; if (Math.abs(a) > .5) { const e = a > 0 ? H : -H; for (let i = 0; i < 8; i++) { const c = OCT[i * 2] * r, q = OCT[i * 2 + 1] * r; for (let k = 0; k < 3; k++) o[i * 3 + k] = s[k] + s[6 + k] * e + s[3 + k] * c + s[9 + k] * q } return 8 }
    let ux = x - s[6] * a, uy = y - s[7] * a, uz = z - s[8] * a; const l = r / Math.sqrt(ux * ux + uy * uy + uz * uz); ux *= l; uy *= l; uz *= l
    for (let i = 0; i < 2; i++) { const e = i ? H : -H; o[i * 3] = s[0] + ux + s[6] * e; o[i * 3 + 1] = s[1] + uy + s[7] * e; o[i * 3 + 2] = s[2] + uz + s[8] * e } return 2
  }
  let i = 0, best = -1, g = 1; for (let k = 0; k < 3; k++) { const q = s[3 + k * 3] * x + s[4 + k * 3] * y + s[5 + k * 3] * z; if (Math.abs(q) > best + 1e-6) { best = Math.abs(q); i = k; g = q > 0 ? 1 : -1 } }
  const j = (i + 1) % 3, k = (i + 2) % 3, hi = s[12 + i] * g, hj = s[12 + j], hk = s[12 + k]
  for (let q = 0; q < 4; q++) { const a = q === 0 || q === 3 ? hj : -hj, b = q < 2 ? hk : -hk; for (let e = 0; e < 3; e++) o[q * 3 + e] = s[e] + s[3 + i * 3 + e] * hi + s[3 + j * 3 + e] * a + s[3 + k * 3 + e] * b } return 4
}
/** Cuts off what sticks out beyond the plane n.p = w. */
function clip(n: number, p: Float64Array, o: Float64Array, x: number, y: number, z: number, w: number) {
  let m = 0; for (let i = 0; i < n; i++) {
    const a = i * 3, b = ((i + 1) % n) * 3, da = p[a] * x + p[a + 1] * y + p[a + 2] * z - w, db = p[b] * x + p[b + 1] * y + p[b + 2] * z - w; if (da <= 1e-7) { o[m * 3] = p[a]; o[m * 3 + 1] = p[a + 1]; o[m * 3 + 2] = p[a + 2]; m++ }
    if ((da > 1e-7) !== (db > 1e-7) && !(n === 2 && i === 1)) { const t = da / (da - db); o[m * 3] = p[a] + (p[b] - p[a]) * t; o[m * 3 + 1] = p[a + 1] + (p[b + 1] - p[a + 1]) * t; o[m * 3 + 2] = p[a + 2] + (p[b + 2] - p[a + 2]) * t; m++ } }
  return m
}
/** Closest point on a part to (x, y, z) into Q3[0..2], the way out into Q3[3..5]. Returns the distance, negative inside. */
function closest(s: Float64Array, t: number, x: number, y: number, z: number) {
  const dx = x - s[0], dy = y - s[1], dz = z - s[2]; let lx = dx * s[3] + dy * s[4] + dz * s[5], ly = dx * s[6] + dy * s[7] + dz * s[8], lz = dx * s[9] + dy * s[10] + dz * s[11], nx = 0, ny = 0, nz = 0, d = 0, qx = lx, qy = ly, qz = lz; const H = s[13]
  if (t === BALL) { const l = Math.sqrt(lx * lx + ly * ly + lz * lz); if (l < 1e-6) ny = 1; else { nx = lx / l; ny = ly / l; nz = lz / l } d = l - s[12]; qx = nx * s[12]; qy = ny * s[12]; qz = nz * s[12] }
  else {
    const r = t === CYL ? Math.sqrt(lx * lx + lz * lz) : 0, out = t === CYL ? r > s[12] : Math.abs(lx) > s[12] || Math.abs(lz) > s[14]; qy = ly > H ? H : ly < -H ? -H : ly
    if (t === CYL) { if (r > s[12]) { qx = (lx / r) * s[12]; qz = (lz / r) * s[12] } } else { qx = lx > s[12] ? s[12] : lx < -s[12] ? -s[12] : lx; qz = lz > s[14] ? s[14] : lz < -s[14] ? -s[14] : lz }
    if (out || qy !== ly) { nx = lx - qx; ny = ly - qy; nz = lz - qz; d = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1e-6; nx /= d; ny /= d; nz /= d }
    else if (t === CYL) { const a = s[12] - r, b = H - Math.abs(ly); if (a < b && r > 1e-6) { nx = lx / r; nz = lz / r; d = -a } else { ny = ly < 0 ? -1 : 1; d = -b } }
    else { const a = s[12] - Math.abs(lx), b = H - Math.abs(ly), c = s[14] - Math.abs(lz); if (b <= a && b <= c) { ny = ly < 0 ? -1 : 1; d = -b } else if (a <= c) { nx = lx < 0 ? -1 : 1; d = -a } else { nz = lz < 0 ? -1 : 1; d = -c } }
  }
  for (let k = 0; k < 3; k++) { Q3[k] = s[k] + s[3 + k] * qx + s[6 + k] * qy + s[9 + k] * qz; Q3[3 + k] = s[3 + k] * nx + s[6 + k] * ny + s[9 + k] * nz } return d
}

/** The gentler of two slopes, 0 when they disagree about which way is up. */
const milder = (a: number, b: number) => (a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b)
export class Physics {
  /** Called for every knock worth hearing, in the frame whose picture shows the touch (the picture runs up to one step behind the sums, which matters in slow motion). The object is reused: copy what you want to keep. */ onHit: ((e: Hit) => void) | null = null
  /** 0 dry .. 1 soaked: less grip on the ground */ wet = 0
  /** things further than this from the player stand still */ range = 60
  /** How it went: awake things, points that really touch (the same ones `touching` gives), and how often something had to be put right by hand. */ stats = { awake: 0, contacts: 0, fixes: 0 }
  readonly movers: Mover[] = []
  // one row per thing: place, turn (x y z w), speed, spin, rotation (columns = own axes), pull of the last step
  readonly X: Float64Array; readonly V: Float64Array; readonly W: Float64Array; readonly R: Float64Array; readonly on: Uint8Array
  private Q: Float64Array; private X0: Float64Array; private Q0: Float64Array; private I: Float64Array; private D: Float64Array; private O: Float64Array; private im: Float64Array; private still: Float64Array; private age: Float64Array; private pin: Float64Array; private lone: Uint8Array; private E: Float64Array; private F: Float64Array; private quiet: Float64Array; private load: Float64Array; private tired: Float64Array; private was: Float64Array; private good: Float64Array; private jam: Uint8Array; /** how often it was put back since it woke up */ private tries: Uint8Array
  private root: Int32Array; private ring: Int32Array; private next: Int32Array; private cx: Int32Array; private cz: Int32Array; private stamp: Int32Array; private list: Int32Array; private n = 0; private body: (Body | null)[]; private forms: Form[]; private free: number[] = []; private head = new Int32Array(HASH).fill(-1)
  private ca = new Int32Array(MAXC); private cb = new Int32Array(MAXC); private ci = new Int32Array(MAXC); private C = new Float64Array(MAXC * S); private nc = 0
  // the contacts of the step before: key, id, own point, push
  private pk = new Int32Array(MAXC); private pi = new Int32Array(MAXC); private pv = new Float64Array(MAXC * 7); private np = 0; private hk = new Int32Array(HASH * 2); private hv = new Int32Array(HASH * 2)
  private fc: Float64Array; private wc: Float64Array; private acc = 0; private now = 0; private px = 0; private pz = 0
  private late = Array.from({ length: 48 }, () => ({ a: null, b: null, mover: null, wall: false, x: 0, y: 0, z: 0, speed: 0, push: 0, at: 0 }) as unknown as Hit & { at: number }); private nl = 0; private mark: Touch = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, push: 0 }

  constructor(readonly env: Env, readonly cap = 1024) {
    const N = cap + MOVERS, f = (k: number) => new Float64Array(N * k), i = () => new Int32Array(N).fill(-1); this.X = f(3); this.X0 = f(3); this.V = f(3); this.W = f(3); this.Q = f(4); this.Q0 = f(4); this.R = f(9); this.I = f(6); this.D = f(3); this.O = f(3); this.im = f(1); this.still = f(1); this.age = f(1); this.pin = f(1); this.E = f(1); this.F = f(1); this.quiet = f(1); this.load = f(1); this.tired = f(1); this.was = f(3); this.good = f(7).fill(1e9); this.jam = new Uint8Array(N); this.tries = new Uint8Array(N); this.fc = f(FEET * 7); this.wc = f(2 * 8)
    this.on = new Uint8Array(N); this.lone = new Uint8Array(N); this.root = i(); this.ring = i(); this.next = i(); this.cx = i(); this.cz = i(); this.stamp = i(); this.list = i(); this.body = new Array(N).fill(null); this.forms = new Array(N); for (let k = cap - 1; k >= 0; k--) this.free.push(k)
  }

  /* ---------------- for the host ---------------- */
  /** Puts a thing down with its foot at y (left out: on the ground), asleep. Null when the world is full. */
  add(form: Form, at: { x: number; z: number; a?: number; y?: number }, tag: unknown = null): Body | null {
    const i = this.free.pop(); if (i === undefined) return null; const b = new Body(this, i, form, tag); this.body[i] = b; this.forms[i] = form; this.next[i] = -1; this.cx[i] = 1 << 30; this.ring[i] = i; this.set(b, at); return b
  }
  /** Same as `add`, for a thing that is already there. Without y it stands on the ground, tilted along with the slope. `lean` = to the side, as on a side stand. */
  set(b: Body, at: { x: number; z: number; a?: number; y?: number; lean?: number }) {
    const i = b.i, f = b.form, G = this.env.ground, X = this.X, Q = this.Q, x = i * 3, q = i * 4, a = (at.a ?? 0) / 2, l = (at.lean ?? 0) / 2, sa = Math.sin(a), ca = Math.cos(a), sl = Math.sin(l), cl = Math.cos(l); if (this.on[i]) this.drop(i); this.forget(i); let px = sa * sl, py = sa * cl, pz = ca * sl, pw = ca * cl
    const g = at.y ?? G(at.x, at.z, G(at.x, at.z, -1e4) + .42); if (at.y === undefined) { const o = this.under(i, 0, at.x, at.z, g + .3), nx = this.fc[o + 3], ny = this.fc[o + 4], nz = this.fc[o + 5], w = Math.sqrt((1 + ny) / 2), ux = nz / (2 * w), uz = -nx / (2 * w), X1 = ux * pw + w * px - uz * py, Y1 = w * py + uz * px - ux * pz, Z1 = uz * pw + w * pz + ux * py, W1 = w * pw - ux * px - uz * pz; px = X1; py = Y1; pz = Z1; pw = W1 }
    Q[q] = px; Q[q + 1] = py; Q[q + 2] = pz; Q[q + 3] = pw; this.turn(i); this.rest(i); const R = this.R, r = i * 9, [cx, cy, cz] = f.com; for (let k = 0; k < 3; k++) X[x + k] = (k === 0 ? at.x : k === 1 ? g : at.z) + R[r + k * 3] * cx + R[r + k * 3 + 1] * cy + R[r + k * 3 + 2] * cz
    if (at.y === undefined && !f.round) { const d = this.lowest(i, g + .3); if (Math.abs(d) < .3) X[x + 1] -= d }
    this.X0.set(X.subarray(x, x + 3), x); this.Q0.set(Q.subarray(q, q + 4), q); this.age[i] = this.still[i] = this.pin[i] = this.quiet[i] = this.lone[i] = this.jam[i] = 0; this.good[i * 7] = 1e9; this.unring(i); this.forget(i); this.cell(i)
  }
  remove(b: Body) { if (!b.alive) return; const i = b.i; this.wake(b); if (this.on[i]) this.drop(i); this.unring(i); this.lift(i); this.body[i] = null; b.alive = false; this.stats.contacts = 0; this.free.push(i) }
  /** Empties the world and starts the clock anew: the same things put in in the same order then do exactly the same again. */
  clear() {
    for (let i = 0; i < this.cap; i++) { const b = this.body[i]; if (b) this.remove(b) } for (const m of this.movers) this.release(m); this.free.length = 0; for (let k = this.cap - 1; k >= 0; k--) this.free.push(k); for (const a of [this.load, this.tired, this.was, this.E, this.F, this.D, this.O]) a.fill(0); this.stamp.fill(-1)
    this.acc = this.now = this.nc = this.np = this.nl = 0; this.stats.contacts = this.stats.fixes = this.stats.awake = 0
  }
  /** Wakes a thing and everything that went to sleep leaning on it. */
  wake(b: Body) { this.rouse(b.i) }
  /** Two sleeping things that carry each other: when one wakes, so does the other. */
  tie(a: Body, b: Body) { let j = a.i; do { if (j === b.i) return; j = this.ring[j] } while (j !== a.i); const n = this.ring[a.i]; this.ring[a.i] = this.ring[b.i]; this.ring[b.i] = n }
  /** Calls f for everything that is moving. */
  moving(f: (b: Body) => void) { for (let q = this.n - 1; q >= 0; q--) f(this.body[this.list[q]]!) }
  /** Is there anything at all within reach of this spot? Quick and rough. */
  crowded(x: number, z: number, r: number) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL); for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) for (let j = this.head[this.key(cx, cz)]; j >= 0; j = this.next[j]) if (this.cx[j] === cx && this.cz[j] === cz) return true; return false
  }
  /** A knock of (jx, jy, jz) kg m/s at a point. */
  impulse(b: Body, x: number, y: number, z: number, jx: number, jy: number, jz: number) {
    if (!b.alive) return; const i = b.i, k = i * 3, X = this.X, V = this.V, W = this.W, I = this.I, q = i * 6, rx = x - X[k], ry = y - X[k + 1], rz = z - X[k + 2], tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx; if (!Number.isFinite(jx + jy + jz + x + y + z)) return; this.rouse(i); this.age[i] = 0; const m = this.im[i]
    V[k] += jx * m; V[k + 1] += jy * m; V[k + 2] += jz * m; W[k] += I[q] * tx + I[q + 1] * ty + I[q + 2] * tz; W[k + 1] += I[q + 1] * tx + I[q + 3] * ty + I[q + 4] * tz; W[k + 2] += I[q + 2] * tx + I[q + 4] * ty + I[q + 5] * tz; this.limit(i)
  }
  /** Speed (m/s) and spin (rad/s) straight away, for things that are thrown. */
  toss(b: Body, vx: number, vy: number, vz: number, wx = 0, wy = 0, wz = 0) { const k = b.i * 3; this.rouse(b.i); this.age[b.i] = 0; this.V[k] = vx; this.V[k + 1] = vy; this.V[k + 2] = vz; this.W[k] = wx; this.W[k + 1] = wy; this.W[k + 2] = wz; this.limit(b.i) }
  /** Calls f for every thing whose outline comes within r of a point; stops when f returns true. */
  near(x: number, y: number, z: number, r: number, f: (b: Body) => boolean | void) {
    const x0 = Math.floor((x - r) / CELL) - 1, x1 = Math.floor((x + r) / CELL) + 1, z0 = Math.floor((z - r) / CELL) - 1, z1 = Math.floor((z + r) / CELL) + 1, X = this.X
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) for (let j = this.head[this.key(cx, cz)]; j >= 0;) { const n = this.next[j]; if (this.cx[j] === cx && this.cz[j] === cz) { const k = j * 3, R = r + this.forms[j].r, dx = X[k] - x, dy = X[k + 1] - y, dz = X[k + 2] - z; if (dx * dx + dy * dy + dz * dz < R * R && this.gap(j, x, y, z) < r && f(this.body[j]!)) return } j = n }
  }
  /** First thing a ray (unit direction) meets, for bullets and swings. Details in `o`. */
  cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number, o?: Cast): Body | null {
    let best = max, who: Body | null = null, nx = 0, ny = 0, nz = 0; for (const b of this.body) {
      if (!b) continue; const k = b.i * 3, ex = this.X[k] - x, ey = this.X[k + 1] - y, ez = this.X[k + 2] - z, t = ex * dx + ey * dy + ez * dz, r = b.form.r; if (t < -r || t - r > best || ex * ex + ey * ey + ez * ez - t * t > r * r) continue
      for (let p = 0; p < b.form.n; p++) { // walk along the ray by the free distance: works for every shape
        this.part(b.i, p, A); let s = Math.max(0, t - r), d = 1; for (let g = 0; g < 40 && s < best; g++) { d = closest(A, b.form.t[p], x + dx * s, y + dy * s, z + dz * s); if (d < .003) break; s += d } if (d < .003 && s < best) { best = s; who = b; nx = Q3[3]; ny = Q3[4]; nz = Q3[5] } } }
    if (o) { o.t = best; o.x = x + dx * best; o.y = y + dy * best; o.z = z + dz * best; o.nx = nx; o.ny = ny; o.nz = nz } return who
  }
  /** A vehicle or person that pushes things about. Tell it every frame where it is with `lead`. */
  mover(form: Form, person: boolean, tag: unknown = null): Mover | null {
    let m = this.movers.find(q => !q.live); if (!m) { if (this.movers.length >= MOVERS) return null; m = new Mover(this.cap + this.movers.length, form, person); this.movers.push(m) } m.form = form; m.person = person; m.tag = tag; m.live = true; m.on = false; m.force = 0; m.vx = m.vy = m.vz = m.om = m.lostX = m.lostZ = m.lostA = 0; m.met = null; this.forms[m.i] = form
    this.im[m.i] = form.im; const q = m.i * 6; this.I.fill(0, q, q + 6); if (!person) this.I[q + 3] = form.ii[1]; return m
  }
  release(m: Mover) { m.live = m.on = false; m.tag = null; m.met = null }
  /** The same mover in another shape: somebody got on, or fell over. */
  reshape(m: Mover, form: Form) { if (m.form === form) return; m.form = this.forms[m.i] = form; this.im[m.i] = form.im; if (!m.person) this.I[m.i * 6 + 3] = form.ii[1] }
  /** Where it stands now; speed follows from where it was. p = nose up, radians. A jump of more than 3 m counts as being put somewhere else. */
  lead(m: Mover, dt: number, x: number, y: number, z: number, a: number, p = 0) {
    const dx = x - m.tx, dy = y - m.ty, dz = z - m.tz; let da = a - m.ta; da -= Math.PI * 2 * Math.round(da / (Math.PI * 2)); const far = .3 + 32 * dt; if (!m.on || dx * dx + dy * dy + dz * dz > far * far || dt <= 0) { /* put elsewhere, not driven there */ m.x = m.tx = x; m.y = m.ty = y; m.z = m.tz = z; m.a = m.ta = a; m.p = m.tp = p; m.vx = m.vy = m.vz = m.om = 0; m.on = true; return }
    const k = .65; m.vx += (dx / dt - m.vx) * k; m.vy += (Math.max(-6, Math.min(6, dy / dt)) - m.vy) * k; m.vz += (dz / dt - m.vz) * k; m.om += (Math.max(-6, Math.min(6, da / dt)) - m.om) * k; m.tx = x; m.ty = y; m.tz = z; m.ta = m.a + ((e: number) => e - Math.PI * 2 * Math.round(e / (Math.PI * 2)))(a - m.a); m.tp = p
  }
  /** Once a frame, after every `lead`. x, z = the player: far from there everything stands still. Returns how many steps were made. */
  update(dt: number, x: number, z: number) {
    this.px = x; this.pz = z; this.acc += Math.min(Math.max(dt, 0), .1); let n = Math.min(4, Math.floor(this.acc / STEP + 1e-6)); for (const m of this.movers) if (m.live) { m.lostX = m.lostZ = m.lostA = 0; m.met = null; m.metV = 0 } const all = n, ahead = Math.max(0, STEP - (this.acc - n * STEP)) // the last step is seen that much later, so vehicles and people are taken to where they will be by then
    for (; n > 0; n--) { this.acc -= STEP; for (const m of this.movers) if (m.on) this.follow(m, 1 / n, ahead); this.step() } if (this.acc > STEP * 1.5) this.acc = 0; this.stats.awake = this.n; this.tell(); return all
  }
  /** Place for drawing, blended between the last two steps: sixteen numbers, column by column, model origin at the foot. */
  matrix(b: Body, e: { [i: number]: number }, o = 0) {
    const i = b.i, k = i * 3, q = i * 4, X = this.X, Y = this.X0, Q = this.Q, P = this.Q0, t = this.on[i] ? Math.min(1, this.acc / STEP) : 1, u = 1 - t, s = Q[q] * P[q] + Q[q + 1] * P[q + 1] + Q[q + 2] * P[q + 2] + Q[q + 3] * P[q + 3] < 0 ? -u : u
    let x = Q[q] * t + P[q] * s, y = Q[q + 1] * t + P[q + 1] * s, z = Q[q + 2] * t + P[q + 2] * s, w = Q[q + 3] * t + P[q + 3] * s; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= l; y *= l; z *= l; w *= l
    const a = 1 - 2 * (y * y + z * z), c = 2 * (x * y + w * z), d = 2 * (x * z - w * y), f = 2 * (x * y - w * z), g = 1 - 2 * (x * x + z * z), m = 2 * (y * z + w * x), n = 2 * (x * z + w * y), r = 2 * (y * z - w * x), v = 1 - 2 * (x * x + y * y), f0 = b.form.com, cx = f0[0], cy = f0[1], cz = f0[2]
    e[o] = a; e[o + 1] = c; e[o + 2] = d; e[o + 3] = 0; e[o + 4] = f; e[o + 5] = g; e[o + 6] = m; e[o + 7] = 0; e[o + 8] = n; e[o + 9] = r; e[o + 10] = v; e[o + 11] = 0; e[o + 12] = X[k] * t + Y[k] * u - a * cx - f * cy - n * cz; e[o + 13] = X[k + 1] * t + Y[k + 1] * u - c * cx - g * cy - r * cz; e[o + 14] = X[k + 2] * t + Y[k + 2] * u - d * cx - m * cy - v * cz; e[o + 15] = 1
  }
  /** Calls f for every point that carried a push in the last step, at its place in the picture and as soon as the picture has got there. The object is reused. */
  touching(f: (t: Touch) => void) {
    if (!this.stats.contacts) return; const C = this.C, X = this.X, Y = this.X0, e = this.mark; for (let c = 0; c < this.nc; c++) { const o = c * S; if (C[o + MAXJ] === 0) continue; const i = this.ca[c], k = i * 3, u = this.on[i] ? 1 - Math.min(1, this.acc / STEP) : 0; if (C[o + SEP] > .002) continue; /* gets there at the end of this step, the picture is not that far yet */ e.x = X[k] - (X[k] - Y[k]) * u + C[o + RA]; e.y = X[k + 1] - (X[k + 1] - Y[k + 1]) * u + C[o + RA + 1]; e.z = X[k + 2] - (X[k + 2] - Y[k + 2]) * u + C[o + RA + 2]; e.nx = C[o]; e.ny = C[o + 1]; e.nz = C[o + 2]; e.push = C[o + SUM] / STEP; f(e) }
  }
  /** Moving, spinning and height energy of everything awake, in joule. For tests. */
  energy() { let e = 0; for (let q = 0; q < this.n; q++) e += this.joule(this.list[q]); return e }

  /* ---------------- book-keeping ---------------- */
  private key(x: number, z: number) { return ((Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) >>> 0) % HASH }
  private lift(i: number) { if (this.cx[i] === 1 << 30) return; const h = this.key(this.cx[i], this.cz[i]); let j = this.head[h]; if (j === i) this.head[h] = this.next[i]; else { while (this.next[j] !== i) j = this.next[j]; this.next[j] = this.next[i] } this.cx[i] = 1 << 30 }
  private cell(i: number) { const x = Math.floor(this.X[i * 3] / CELL), z = Math.floor(this.X[i * 3 + 2] / CELL); if (x === this.cx[i] && z === this.cz[i]) return; this.lift(i); const h = this.key(x, z); this.cx[i] = x; this.cz[i] = z; this.next[i] = this.head[h]; this.head[h] = i }
  private unring(i: number) { let j = i; while (this.ring[j] !== i) j = this.ring[j]; this.ring[j] = this.ring[i]; this.ring[i] = i }
  private rouse(i: number) { if (this.on[i]) return; let j = i; do { const n = this.ring[j]; this.ring[j] = j; if (!this.on[j]) { this.on[j] = 1; this.im[j] = this.forms[j].im; this.turn(j); this.still[j] = this.age[j] = this.jam[j] = this.tries[j] = 0; this.list[this.n++] = j; const k = j * 3, q = j * 4; for (let e = 0; e < 3; e++) this.X0[k + e] = this.X[k + e]; for (let e = 0; e < 4; e++) this.Q0[q + e] = this.Q[q + e] } j = n } while (j !== i) }
  private drop(i: number) { const L = this.list; for (let q = 0; q < this.n; q++) if (L[q] === i) { L.copyWithin(q, q + 1, this.n); this.n--; break } this.rest(i) }
  /** Asleep: no speed, and as heavy as the ground for anything that quietly leans on it. */
  private rest(i: number) { const k = i * 3, V = this.V, W = this.W, D = this.D, O = this.O; this.on[i] = 0; this.im[i] = 0; for (let e = 0; e < 3; e++) V[k + e] = W[k + e] = D[k + e] = O[k + e] = 0; for (let e = 0; e < 6; e++) this.I[i * 6 + e] = 0 }
  private forget(i: number) { for (let k = 0; k < FEET; k++) this.fc[(i * FEET + k) * 7] = 1e9; this.wc[i * 16] = this.wc[i * 16 + 8] = 1e9 }
  /** Rotation and spin resistance in the world, from the turn. */
  private turn(i: number) {
    const Q = this.Q, q = i * 4, x = Q[q], y = Q[q + 1], z = Q[q + 2], w = Q[q + 3], R = this.R, r = i * 9, I = this.I, k = i * 6, u = this.forms[i].ii, a = u[0], b = u[1], c = u[2]
    R[r] = 1 - 2 * (y * y + z * z); R[r + 1] = 2 * (x * y - w * z); R[r + 2] = 2 * (x * z + w * y); R[r + 3] = 2 * (x * y + w * z); R[r + 4] = 1 - 2 * (x * x + z * z); R[r + 5] = 2 * (y * z - w * x); R[r + 6] = 2 * (x * z - w * y); R[r + 7] = 2 * (y * z + w * x); R[r + 8] = 1 - 2 * (x * x + y * y)
    const A0 = R[r] * a, A1 = R[r + 1] * b, A2 = R[r + 2] * c, B0 = R[r + 3] * a, B1 = R[r + 4] * b, B2 = R[r + 5] * c; I[k] = A0 * R[r] + A1 * R[r + 1] + A2 * R[r + 2]; I[k + 1] = A0 * R[r + 3] + A1 * R[r + 4] + A2 * R[r + 5]; I[k + 2] = A0 * R[r + 6] + A1 * R[r + 7] + A2 * R[r + 8]; I[k + 3] = B0 * R[r + 3] + B1 * R[r + 4] + B2 * R[r + 5]; I[k + 4] = B0 * R[r + 6] + B1 * R[r + 7] + B2 * R[r + 8]; I[k + 5] = R[r + 6] * a * R[r + 6] + R[r + 7] * b * R[r + 7] + R[r + 8] * c * R[r + 8]
  }
  /** One part in the world: centre, three axes, half sizes. */
  private part(i: number, p: number, o: Float64Array) { const f = this.forms[i], R = this.R, r = i * 9, c = f.c, q = p * 3, x = i * 3; for (let k = 0; k < 3; k++) { const a = R[r + k * 3], b = R[r + k * 3 + 1], d = R[r + k * 3 + 2]; o[k] = this.X[x + k] + a * c[q] + b * c[q + 1] + d * c[q + 2]; o[3 + k] = a; o[6 + k] = b; o[9 + k] = d; o[12 + k] = f.e[q + k] } return f.t[p] }
  private gap(i: number, x: number, y: number, z: number) { let d = 1e9; for (let p = 0; p < this.forms[i].n; p++) { const t = this.part(i, p, A); d = Math.min(d, closest(A, t, x, y, z)) } return d }
  private limit(i: number) { const V = this.V, W = this.W, k = i * 3, v = V[k] * V[k] + V[k + 1] * V[k + 1] + V[k + 2] * V[k + 2], w = W[k] * W[k] + W[k + 1] * W[k + 1] + W[k + 2] * W[k + 2]; if (v > TOP_SPEED * TOP_SPEED) { const s = TOP_SPEED / Math.sqrt(v); V[k] *= s; V[k + 1] *= s; V[k + 2] *= s } if (w > TOP_SPIN * TOP_SPIN) { const s = TOP_SPIN / Math.sqrt(w); W[k] *= s; W[k + 1] *= s; W[k + 2] *= s } }
  private joule(i: number) {
    const k = i * 3, r = i * 9, V = this.V, W = this.W, R = this.R, f = this.forms[i], a = R[r] * W[k] + R[r + 3] * W[k + 1] + R[r + 6] * W[k + 2], b = R[r + 1] * W[k] + R[r + 4] * W[k + 1] + R[r + 7] * W[k + 2], c = R[r + 2] * W[k] + R[r + 5] * W[k + 1] + R[r + 8] * W[k + 2]; const m = .5 * f.kg * (V[k] * V[k] + V[k + 1] * V[k + 1] + V[k + 2] * V[k + 2]) + .5 * (a * a / f.ii[0] + b * b / f.ii[1] + c * c / f.ii[2]); this.F[i] = m; return m + f.kg * GRAVITY * this.X[k + 1]
  }
  private follow(m: Mover, k: number, ahead: number) {
    m.x += (m.tx + m.vx * ahead - m.x) * k; m.y += (m.ty + m.vy * ahead - m.y) * k; m.z += (m.tz + m.vz * ahead - m.z) * k; m.a += (m.ta + m.om * ahead - m.a) * k; m.p += (m.tp - m.p) * k; const i = m.i, x = i * 3, r = i * 9, R = this.R, s = Math.sin(m.a), c = Math.cos(m.a), u = Math.sin(m.p), v = Math.cos(m.p), q = m.form.com, cx = q[0], cy = q[1], cz = q[2]
    R[r] = c; R[r + 1] = -s * u; R[r + 2] = s * v; R[r + 3] = 0; R[r + 4] = v; R[r + 5] = u; R[r + 6] = -s; R[r + 7] = -c * u; R[r + 8] = c * v; const X = this.X; X[x] = m.x + R[r] * cx + R[r + 1] * cy + R[r + 2] * cz; X[x + 1] = m.y + R[r + 4] * cy + R[r + 5] * cz; X[x + 2] = m.z + R[r + 6] * cx + R[r + 7] * cy + R[r + 8] * cz
    const V = this.V, W = this.W; V[x] = m.vx + m.lostX; V[x + 1] = m.vy; V[x + 2] = m.vz + m.lostZ; W[x] = W[x + 2] = 0; W[x + 1] = m.om + m.lostA
  }

  /* ---------------- finding contacts ---------------- */
  /** A touching point. The normal pushes a away from b (-1: ground or wall). */
  private touch(a: number, b: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, sep: number, mu: number, bounce: number, id: number, cap = 0) {
    if (this.nc >= MAXC) return; const c = this.nc++, o = c * S, C = this.C, X = this.X, k = a * 3; this.ca[c] = a; this.cb[c] = b; this.ci[c] = id; C[o] = nx; C[o + 1] = ny; C[o + 2] = nz; C[o + RA] = x - X[k]; C[o + RA + 1] = y - X[k + 1]; C[o + RA + 2] = z - X[k + 2]; if (b >= 0) { const q = b * 3; C[o + RB] = x - X[q]; C[o + RB + 1] = y - X[q + 1]; C[o + RB + 2] = z - X[q + 2] } C[o + SEP] = sep; C[o + MU] = mu; C[o + BO] = bounce; C[o + CAP] = cap ? cap * h : 1e9
  }
  /** Ground under a foot, with its slope, remembered while the foot hardly moves. Returns the offset in fc. */
  private under(i: number, k: number, x: number, z: number, top: number) {
    const F = this.fc, o = (i * FEET + k) * 7, dx = x - F[o], dz = z - F[o + 1]; if (Math.abs(dx) + Math.abs(dz) < .02 && Math.abs(top - F[o + 6]) < .15 && F[o + 2] <= top) return o
    const G = this.env.ground, g = G(x, z, top), e = .1; let sx = milder(G(x + e, z, top) - g, g - G(x - e, z, top)) / e, sz = milder(G(x, z + e, top) - g, g - G(x, z - e, top)) / e; if (Math.abs(sx) > 1.2) sx = 0; if (Math.abs(sz) > 1.2) sz = 0
    const l = 1 / Math.sqrt(1 + sx * sx + sz * sz); F[o] = x; F[o + 1] = z; F[o + 2] = g; F[o + 3] = -sx * l; F[o + 4] = l; F[o + 5] = -sz * l; F[o + 6] = top; return o
  }
  private foot(i: number, k: number, x: number, y: number, z: number, top: number, m: number, mu: number) {
    const F = this.fc, o = this.under(i, k, x, z, top), nx = F[o + 3], ny = F[o + 4], nz = F[o + 5], g = F[o + 2] - (nx * (x - F[o]) + nz * (z - F[o + 1])) / ny, d = (y - g) * ny; if (d > m) return
    const f = this.forms[i]; if (d < -.045 && this.kerb(i, k, x, y, z, top, mu, g, nx / ny, nz / ny)) return; this.touch(i, -1, x, y, z, nx, ny, nz, d, mu, f.bounce, GROUND * 32 + k)
  }
  /** The foot is well inside something. If the ground drops away between it and the middle of the thing, it is a kerb, a step or a low wall met from the side: find its edge and push back flat. */
  private kerb(i: number, k: number, x: number, y: number, z: number, top: number, mu: number, g: number, sx: number, sz: number) {
    const G = this.env.ground, X = this.X, cx = X[i * 3], cz = X[i * 3 + 2], L = Math.sqrt((cx - x) ** 2 + (cz - z) ** 2); if (L < .02) return false; const c = G(cx, cz, top), level = g - sx * (cx - x) - sz * (cz - z); if (c > level - .05) return false; const ux = (cx - x) / L, uz = (cz - z) / L, half = (c + level) / 2
    const edge = (sx: number, sz: number) => { if (G(sx, sz, top) <= half) return -1; let a = 0, b = L; for (let q = 0; q < 6; q++) { const m = (a + b) / 2; if (G(sx + ux * m, sz + uz * m, top) > half) a = m; else b = m } return b }
    const e = edge(x, z); if (e < 0 || g - y < e * .7) return false // shorter way out is up
    let nx = ux, nz = uz, s = .06, f = edge(x - uz * s, z + ux * s); if (f < 0) { s = -.06; f = edge(x - uz * s, z + ux * s) } if (f >= 0) { const dx = -uz * s + ux * (f - e), dz = ux * s + uz * (f - e), l = Math.sqrt(dx * dx + dz * dz); let px = -dz / l, pz = dx / l; if (px * ux + pz * uz < 0) { px = -px; pz = -pz } if (px * ux + pz * uz > .3) { nx = px; nz = pz } }
    this.touch(i, -1, x, y, z, nx, 0, nz, -e * (ux * nx + uz * nz), mu, this.forms[i].bounce, WALL * 32 + k); return true
  }
  private ground(i: number, m: number) {
    const f = this.forms[i], X = this.X, R = this.R, x = i * 3, r = i * 9, cy = X[x + 1], top = Math.max(cy, this.X0[x + 1]) + .02, mu = f.mu * (1 - .35 * this.wet)
    if (f.round) { // round things touch where they face the ground, so look which way that is
      const t = this.part(i, 0, A), w = A[12], H = A[13], F = this.fc, o = i * FEET * 7; if (F[o] > 1e8) this.under(i, 0, A[0], A[2], top); const gx = F[o + 3], gy = F[o + 4], gz = F[o + 5]; if (t === BALL) { this.foot(i, 0, A[0] - gx * w, A[1] - gy * w, A[2] - gz * w, top, m, mu); return }
      const ux = A[6], uy = A[7], uz = A[8], u = ux * gx + uy * gy + uz * gz, l = w / Math.sqrt(Math.max(1e-6, 1 - u * u)), dx = (ux * u - gx) * l, dy = (uy * u - gy) * l, dz = (uz * u - gz) * l, flat = Math.abs(u) > .5
      for (let k = 0; k < 2; k++) { if (flat && (k === 1) === u > 0) continue; const s = k ? H : -H; this.foot(i, k, A[0] + ux * s + dx, A[1] + uy * s + dy, A[2] + uz * s + dz, top, m, mu) }
      if (flat) { const s = u > 0 ? -H : H; for (let k = 0; k < 6; k++) { const c = Math.cos(k * Math.PI / 3) * w, q = Math.sin(k * Math.PI / 3) * w; this.foot(i, 2 + k + (u > 0 ? 0 : 6), A[0] + ux * s + A[3] * c + A[9] * q, A[1] + uy * s + A[4] * c + A[10] * q, A[2] + uz * s + A[5] * c + A[11] * q, top, m, mu) } } return
    }
    let low = 1e9; const P = f.feet; for (let k = 0; k < f.nf; k++) low = Math.min(low, R[r + 3] * P[k * 3] + R[r + 4] * P[k * 3 + 1] + R[r + 5] * P[k * 3 + 2]); const most = low + .2 + f.r * .35
    for (let k = 0; k < f.nf; k++) { const a = P[k * 3], b = P[k * 3 + 1], c = P[k * 3 + 2], y = R[r + 3] * a + R[r + 4] * b + R[r + 5] * c; if (y <= most) this.foot(i, k, X[x] + R[r] * a + R[r + 1] * b + R[r + 2] * c, cy + y, X[x + 2] + R[r + 6] * a + R[r + 7] * b + R[r + 8] * c, y > 0 ? top + y : top, m, mu) }
  }
  private walls(i: number, m: number) {
    const E = this.env.wall; if (!E || this.jam[i] === 2) return; const f = this.forms[i], X = this.X, R = this.R, x = i * 3, r = i * 9, w = this.wc, nb = f.balls.length / 4; let fresh = false, tight = false
    for (let q = 0; q < nb; q++) {
      const a = f.balls[q * 4], b = f.balls[q * 4 + 1], c = f.balls[q * 4 + 2], x0 = X[x] + R[r] * a + R[r + 1] * b + R[r + 2] * c, y0 = X[x + 1] + R[r + 3] * a + R[r + 4] * b + R[r + 5] * c, z0 = X[x + 2] + R[r + 6] * a + R[r + 7] * b + R[r + 8] * c, o = i * 16 + q * 8, far = Math.abs(x0 - w[o]) + Math.abs(y0 - w[o + 1]) + Math.abs(z0 - w[o + 2])
      if (far > (w[o + 3] ? .015 : .1)) { // look again: a circle with some air around it gives the direction and distance of the nearest wall
        let rr = f.balls[q * 4 + 3] + .14; w[o] = x0; w[o + 1] = y0; w[o + 2] = z0; w[o + 3] = 0; fresh = true; for (let g = 0; g < 4; g++) {
          PT.x = x0; PT.z = z0; if (!E(PT, y0, rr)) break; const dx = PT.x - x0, dz = PT.z - z0, d = Math.sqrt(dx * dx + dz * dz); if (d < 1e-3) { rr *= .6; continue }
          if (d > rr) { PT.x = x0; PT.z = z0; if (E(PT, y0, .04)) { this.back(i, PT.x - x0, PT.z - z0); return } if (d > rr + .4) { rr *= .6; continue } } // really inside, or a wide circle squeezed between two walls?
          w[o + 3] = 1; w[o + 4] = dx / d; w[o + 5] = dz / d; w[o + 6] = (x0 * dx + z0 * dz) / d - (rr - d); if (rr - d < .05) tight = true; break } }
      if (!w[o + 3]) continue; const nx = w[o + 4], nz = w[o + 5], W = w[o + 6], mu = f.mu * .7
      if (f.round) { const t = this.part(i, 0, A), rad = A[12]; if (t === BALL) { const d = A[0] * nx + A[2] * nz - W - rad; if (d < m) this.touch(i, -1, A[0] - nx * rad, A[1], A[2] - nz * rad, nx, 0, nz, d, mu, f.bounce, WALL * 32 + 16); continue }
        const u = A[6] * nx + A[8] * nz, l = rad / Math.sqrt(Math.max(1e-4, 1 - u * u)); for (let k = 0; k < 2; k++) { const s = k ? A[13] : -A[13], X1 = A[0] + A[6] * s - (nx - A[6] * u) * l, Y1 = A[1] + A[7] * s + A[7] * u * l, Z1 = A[2] + A[8] * s - (nz - A[8] * u) * l, d = X1 * nx + Z1 * nz - W; if (d < m) this.touch(i, -1, X1, Y1, Z1, nx, 0, nz, d, mu, f.bounce, WALL * 32 + 16 + k) } continue }
      const L = nb > 1 ? (f.balls[0] !== f.balls[4] ? 0 : f.balls[1] !== f.balls[5] ? 1 : 2) : -1, mid = L < 0 ? 0 : (f.balls[L] + f.balls[4 + L]) / 2, P = f.feet; let n = 0
      for (let k = 0; k < f.nf && n < 6; k++) { if (L >= 0 && (P[k * 3 + L] > mid) !== (q === 0)) continue; const a = P[k * 3], b = P[k * 3 + 1], c = P[k * 3 + 2], X1 = X[x] + R[r] * a + R[r + 1] * b + R[r + 2] * c, Z1 = X[x + 2] + R[r + 6] * a + R[r + 7] * b + R[r + 8] * c, d = X1 * nx + Z1 * nz - W; if (d < m) { n++; this.touch(i, -1, X1, X[x + 1] + R[r + 3] * a + R[r + 4] * b + R[r + 5] * c, Z1, nx, 0, nz, d, mu, f.bounce, WALL * 32 + k) } }
    }
    if (!fresh || tight) return; const G = this.good, g = i * 7; for (let e = 0; e < 3; e++) G[g + e] = X[x + e]; for (let e = 0; e < 4; e++) G[g + 3 + e] = this.Q[i * 4 + e]
  }
  /** Its middle got into a building. Return to the last place where all was well, at rest; without one, take the shortest way out if that is close by, or stay put. */
  private back(i: number, dx: number, dz: number) {
    const X = this.X, G = this.good, k = i * 3, g = i * 7, d = (X[k] - G[g]) ** 2 + (X[k + 1] - G[g + 1]) ** 2 + (X[k + 2] - G[g + 2]) ** 2; this.stats.fixes++; if (++this.tries[i] > 5) { this.jam[i] = 2; return } if (d < 4) { for (let e = 0; e < 3; e++) X[k + e] = G[g + e]; for (let e = 0; e < 4; e++) this.Q[i * 4 + e] = G[g + 3 + e]; this.turn(i); G[g] = 1e9 }
    else { PT.x = X[k] + dx; PT.z = X[k + 2] + dz; if (dx * dx + dz * dz < 1.5 && !this.env.wall!(PT, X[k + 1], .03)) { X[k] += dx; X[k + 2] += dz } else this.jam[i] = 2 } const V = this.V, W = this.W; V[k] *= -.1; V[k + 2] *= -.1; for (let e = 0; e < 3; e++) { this.X0[k + e] = X[k + e]; W[k + e] *= .3 } this.forget(i); this.cell(i)
  }
  /** Every pair of parts of two things. */
  private pair(a: number, b: number, m: number, mu: number, bounce: number, mv: Mover | null) {
    const f = this.forms[a], g = this.forms[b]; for (let p = 0; p < f.n; p++) { ta = this.part(a, p, A); for (let q = 0; q < g.n; q++) { tb = this.part(b, q, B); const R = f.br[p] + g.br[q] + m, dx = A[0] - B[0], dy = A[1] - B[1], dz = A[2] - B[2]; if (dx * dx + dy * dy + dz * dz < R * R) this.meet(a, b, m, mu, bounce, mv) } }
  }
  private put(a: number, b: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, sep: number, mu: number, bounce: number, mv: Mover | null) {
    if (!mv) { this.touch(a, b, x, y, z, nx, ny, nz, sep, mu, bounce, -1); return }
    const V = this.V, X = this.X, k = a * 3, q = b * 3; if (mv.person) { if (Math.abs(ny) > .8) { const v = Math.sqrt(V[q] * V[q] + V[q + 2] * V[q + 2]); if (!mv.limp || v < .5) return; nx = V[q] / v; nz = V[q + 2] / v } else { const l = 1 / Math.sqrt(1 - ny * ny); nx *= l; nz *= l } ny = 0 } else if (ny < -.5) return // nobody gets pressed into the road
    const vn = (V[k] - V[q]) * nx + (V[k + 1] - V[q + 1]) * ny + (V[k + 2] - V[q + 2]) * nz; if (!mv.person && vn < -2.5 && ny < .5) { // a bumper hits low: things tip back over it and get lifted, light ones most
      const f = this.forms[a], t = Math.min(1, (-vn - 2.5) / 5); ny += t * Math.min(.38, 6 * f.im + .06); const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l; y = Math.min(y, X[k + 1] - f.r * .16 * t) }
    if (-vn > mv.metV && sep < -vn * STEP + .01) { mv.metV = -vn; mv.met = this.body[a] } if (sep < -.035) this.pin[a] += 1e-3; this.touch(a, b, x, y, z, nx, ny, nz, sep, mu, bounce, -1, mv.force)
  }
  private meet(a: number, b: number, m: number, mu: number, bounce: number, mv: Mover | null) {
    if (ta === BALL || tb === BALL) {
      const sw = ta !== BALL, s = sw ? B : A, o = sw ? A : B, r = s[12], d = closest(o, sw ? ta : tb, s[0], s[1], s[2]) - r; if (d > m) return; const g = sw ? -1 : 1; this.put(a, b, Q3[0], Q3[1], Q3[2], Q3[3] * g, Q3[4] * g, Q3[5] * g, d, mu, bounce, mv); return }
    BEST[0] = 1e9; for (let k = 0; k < 3; k++) { if (ta === BOX || k === 1) if (!apart(A[3 + k * 3], A[4 + k * 3], A[5 + k * 3], 0, k, 0, m)) return; if (tb === BOX || k === 1) if (!apart(B[3 + k * 3], B[4 + k * 3], B[5 + k * 3], 1, k, 0, m)) return }
    for (let i = 0; i < 3; i++) { if (ta === CYL && i !== 1) continue; const x = A[3 + i * 3], y = A[4 + i * 3], z = A[5 + i * 3]; for (let j = 0; j < 3; j++) { if (tb === CYL && j !== 1) continue; const u = B[3 + j * 3], v = B[4 + j * 3], w = B[5 + j * 3]; if (!apart(y * w - z * v, z * u - x * w, x * v - y * u, 2, i, j, m)) return } }
    if (ta === CYL || tb === CYL) { // from the axis of a cylinder straight to the nearest point of the other one
      for (let e = 0; e < 2; e++) { const s = e ? B : A, o = e ? A : B, t = e ? ta : tb; if ((e ? tb : ta) !== CYL) continue; let u = Math.max(-s[13], Math.min(s[13], (o[0] - s[0]) * s[6] + (o[1] - s[1]) * s[7] + (o[2] - s[2]) * s[8])), d = 0; for (let g = 0; g < 2; g++) { d = closest(o, t, s[0] + s[6] * u, s[1] + s[7] * u, s[2] + s[8] * u); u = Math.max(-s[13], Math.min(s[13], (Q3[0] - s[0]) * s[6] + (Q3[1] - s[1]) * s[7] + (Q3[2] - s[2]) * s[8])) }
        if (d > .002) { const c = BEST[0]; if (!apart(Q3[0] - s[0] - s[6] * u, Q3[1] - s[1] - s[7] * u, Q3[2] - s[2] - s[8] * u, 3, 0, 0, m)) return; if (BEST[0] !== c) { FACE[9] = Q3[0]; FACE[10] = Q3[1]; FACE[11] = Q3[2] } } } }
    const nx = BEST[1], ny = BEST[2], nz = BEST[3], kind = BEST[4]
    if (kind === 3) { this.put(a, b, FACE[9], FACE[10], FACE[11], nx, ny, nz, -BEST[0], mu, bounce, mv); return }
    if (kind === 2) { this.cross(BEST[5], BEST[6], nx, ny, nz); this.put(a, b, N3[0], N3[1], N3[2], nx, ny, nz, -BEST[0], mu, bounce, mv); return }
    // flat side against whatever faces it: cut one outline with the other
    const own = kind === 0, s = own ? A : B, t = own ? ta : tb, o = own ? B : A, g = own ? -1 : 1, ox = nx * g, oy = ny * g, oz = nz * g, i = BEST[5]; let n = side(o, own ? tb : ta, -ox, -oy, -oz, P0), p = P0, q = P1
    if (t === BOX) for (let e = 1; e < 3; e++) { const j = (i + e) % 3, x = s[3 + j * 3], y = s[4 + j * 3], z = s[5 + j * 3], c = s[0] * x + s[1] * y + s[2] * z; for (let w = -1; w < 2; w += 2) { n = clip(n, p, q, x * w, y * w, z * w, c * w + s[12 + j]); const u = p; p = q; q = u; if (!n) return } }
    else for (let e = 0; e < 8; e++) { const c = Math.cos(e * Math.PI / 4), w = Math.sin(e * Math.PI / 4), x = s[3] * c + s[9] * w, y = s[4] * c + s[10] * w, z = s[5] * c + s[11] * w; n = clip(n, p, q, x, y, z, s[0] * x + s[1] * y + s[2] * z + s[12]); const u = p; p = q; q = u; if (!n) return }
    const w = s[0] * ox + s[1] * oy + s[2] * oz + s[12 + i], jx = s[3 + ((i + 1) % 3) * 3], jy = s[4 + ((i + 1) % 3) * 3], jz = s[5 + ((i + 1) % 3) * 3], kx = s[3 + ((i + 2) % 3) * 3], ky = s[4 + ((i + 2) % 3) * 3], kz = s[5 + ((i + 2) % 3) * 3]
    let used = 0; for (let e = 0; e < 5; e++) { // the four outermost points and the deepest one are enough
      if (n <= 4 && e) break; let best = -1e9, at = -1; for (let c = 0; c < n; c++) { const x = p[c * 3], y = p[c * 3 + 1], z = p[c * 3 + 2], d = x * ox + y * oy + z * oz - w; if (n <= 4) { if (d < m) this.put(a, b, x - ox * d / 2, y - oy * d / 2, z - oz * d / 2, nx, ny, nz, d, mu, bounce, mv); continue } if (d > m) continue; const u = x * jx + y * jy + z * jz, v = x * kx + y * ky + z * kz, val = e === 0 ? -d * 1e3 : e === 1 ? u + v : e === 2 ? u - v : e === 3 ? -u + v : -u - v; if (val > best + 1e-7) { best = val; at = c } }
      if (at >= 0 && !(used & (1 << at))) { used |= 1 << at; const x = p[at * 3], y = p[at * 3 + 1], z = p[at * 3 + 2], d = x * ox + y * oy + z * oz - w; this.put(a, b, x - ox * d / 2, y - oy * d / 2, z - oz * d / 2, nx, ny, nz, d, mu, bounce, mv) } }
  }
  /** Where two crossing edges come closest, into N3. */
  private cross(i: number, j: number, nx: number, ny: number, nz: number) {
    for (let e = 0; e < 2; e++) { const s = e ? B : A, t = e ? tb : ta, k = e ? j : i, g = e ? 1 : -1, o = e * 3; if (t === CYL) { const a = s[6] * nx + s[7] * ny + s[8] * nz, l = (g * s[12]) / Math.sqrt(Math.max(1e-6, 1 - a * a)); Q3[o] = s[0] + (nx - s[6] * a) * l; Q3[o + 1] = s[1] + (ny - s[7] * a) * l; Q3[o + 2] = s[2] + (nz - s[8] * a) * l; continue }
      Q3[o] = s[0]; Q3[o + 1] = s[1]; Q3[o + 2] = s[2]; for (let q = 0; q < 3; q++) if (q !== k) { const x = s[3 + q * 3], y = s[4 + q * 3], z = s[5 + q * 3], f = (x * nx + y * ny + z * nz) * g > 0 ? s[12 + q] : -s[12 + q]; Q3[o] += x * f; Q3[o + 1] += y * f; Q3[o + 2] += z * f } }
    const a = 3 + i * 3, b = 3 + j * 3, rx = Q3[0] - Q3[3], ry = Q3[1] - Q3[4], rz = Q3[2] - Q3[5], ab = A[a] * B[b] + A[a + 1] * B[b + 1] + A[a + 2] * B[b + 2], c = A[a] * rx + A[a + 1] * ry + A[a + 2] * rz, f = B[b] * rx + B[b + 1] * ry + B[b + 2] * rz, d = 1 - ab * ab, ha = A[12 + i], hb = B[12 + j], s = d > 1e-6 ? Math.max(-ha, Math.min(ha, (ab * f - c) / d)) : 0, t = Math.max(-hb, Math.min(hb, ab * s + f))
    for (let k = 0; k < 3; k++) N3[k] = (Q3[k] + A[a + k] * s + Q3[3 + k] + B[b + k] * t) / 2
  }
  /** Contacts between two things; a sleeping one wakes only when it is really about to be touched. */
  private both(a: number, b: number) {
    if (b < a) { const t = a; a = b; b = t } const X = this.X, V = this.V, i = a * 3, j = b * 3, f = this.forms[a], g = this.forms[b], dx = X[i] - X[j], dy = X[i + 1] - X[j + 1], dz = X[i + 2] - X[j + 2], vx = V[i] - V[j], vy = V[i + 1] - V[j + 1], vz = V[i + 2] - V[j + 2], m = .012 + Math.min(.12, Math.sqrt(vx * vx + vy * vy + vz * vz) * STEP), R = f.r + g.r + m; if (dx * dx + dy * dy + dz * dz > R * R) return
    const n = this.nc; this.pair(a, b, m, Math.sqrt(f.mu * g.mu), Math.max(f.bounce, g.bounce), null); if (this.nc === n || (this.on[a] && this.on[b])) return
    const o = this.on[a] ? a : b, e = o * 3, W = this.W, w = this.forms[o].r; if (V[e] * V[e] + V[e + 1] * V[e + 1] + V[e + 2] * V[e + 2] < .02 && (W[e] * W[e] + W[e + 1] * W[e + 1] + W[e + 2] * W[e + 2]) * w * w < .03) return // leans on it quietly
    for (let c = n; c < this.nc; c++) if (this.C[c * S + SEP] + this.closing(c) * STEP < .003) { const t = this.age[o]; this.rouse(a); this.rouse(b); this.age[a] = this.age[b] = t; return } this.nc = n
  }
  private closing(c: number) {
    const o = c * S, C = this.C, V = this.V, W = this.W, a = this.ca[c] * 3, b = this.cb[c] * 3, ax = C[o + RA], ay = C[o + RA + 1], az = C[o + RA + 2]; let x = V[a] + W[a + 1] * az - W[a + 2] * ay, y = V[a + 1] + W[a + 2] * ax - W[a] * az, z = V[a + 2] + W[a] * ay - W[a + 1] * ax
    if (b >= 0) { const bx = C[o + RB], by = C[o + RB + 1], bz = C[o + RB + 2]; x -= V[b] + W[b + 1] * bz - W[b + 2] * by; y -= V[b + 1] + W[b + 2] * bx - W[b] * bz; z -= V[b + 2] + W[b] * by - W[b + 1] * bx } return x * C[o] + y * C[o + 1] + z * C[o + 2]
  }
  private shove(m: Mover) {
    const i = m.i, x = i * 3, X = this.X, V = this.V, f = m.form, v = Math.sqrt(m.vx * m.vx + m.vz * m.vz), move = v + Math.abs(m.om) * f.r > .06, R0 = f.r + v * STEP + .1, x0 = Math.floor((X[x] - R0) / CELL) - 1, x1 = Math.floor((X[x] + R0) / CELL) + 1, z0 = Math.floor((X[x + 2] - R0) / CELL) - 1, z1 = Math.floor((X[x + 2] + R0) / CELL) + 1
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) for (let j = this.head[this.key(cx, cz)]; j >= 0; j = this.next[j]) {
      if (this.cx[j] !== cx || this.cz[j] !== cz || (!move && !this.on[j])) continue; const g = this.forms[j]; if (m.person && ((g.kg > 60 && v < 3) || (g.kg < .6 && !g.round))) continue // nobody topples a scooter by strolling past, and shards are stepped over instead of being shoved along for ever
      const k = j * 3, dx = X[k] - X[x], dy = X[k + 1] - X[x + 1], dz = X[k + 2] - X[x + 2], ux = V[k] - V[x], uz = V[k + 2] - V[x + 2], mg = .02 + Math.sqrt(ux * ux + uz * uz) * STEP, R = f.r + g.r + mg; if (dx * dx + dy * dy + dz * dz > R * R) continue
      const n = this.nc, was = this.pin[j]; this.pair(j, i, mg, m.person ? Math.min(.25, g.mu) : Math.min(.4, g.mu), m.person ? 0 : Math.max(.2, g.bounce), m); if (this.nc === n) continue
      if (this.lone[j]) { this.nc = n; this.lone[j] = 2; continue } this.pin[j] = this.pin[j] > was ? was + STEP : Math.max(0, was - STEP); if (was > .3) { this.lone[j] = 2; this.pin[j] = 0; this.nc = n; continue } // squeezed against a wall: let the vehicle pass
      let any = false; for (let c = n; c < this.nc && !any; c++) any = this.C[c * S + SEP] + this.closing(c) * STEP < .003; if (!any && !this.on[j]) { this.nc = n; continue } if (any) { this.rouse(j); this.age[j] = 0 } }
  }

  /* ---------------- one step ---------------- */
  private step() {
    this.now++; this.nc = 0; const X = this.X, V = this.V, W = this.W, L = this.list, now = this.now; for (let q = 0; q < this.n; q++) if (this.lone[L[q]]) this.lone[L[q]]--
    for (const m of this.movers) if (m.on) this.shove(m)
    for (let q = 0; q < this.n; q++) { // the list may grow while we go through it
      const i = L[q], k = i * 3, dx = X[k] - this.px, dz = X[k + 2] - this.pz; if (dx * dx + dz * dz > this.range * this.range) { this.park(i); q--; continue } this.stamp[i] = now
      const f = this.forms[i], m = .01 + Math.min(.45, (Math.sqrt(V[k] * V[k] + V[k + 1] * V[k + 1] + V[k + 2] * V[k + 2]) + Math.sqrt(W[k] * W[k] + W[k + 1] * W[k + 1] + W[k + 2] * W[k + 2]) * f.r) * STEP); this.ground(i, m); this.walls(i, m)
      const cx = this.cx[i], cz = this.cz[i]; for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) for (let j = this.head[this.key(x, z)]; j >= 0; j = this.next[j]) if (j !== i && this.cx[j] === x && this.cz[j] === z && this.stamp[j] !== now) this.both(i, j)
    }
    this.stats.contacts = 0; const n = this.n, nc = this.nc; if (!n) { this.np = 0; return } this.prepare()
    for (let q = 0; q < n; q++) { const i = L[q]; this.E[i] = this.joule(i); this.root[i] = i; this.tired[i] = this.load[i] > 0 && this.age[i] > 5 ? Math.min(60, .25 * 2 ** (this.age[i] - 5)) : 0; this.load[i] = 0; for (let e = 0; e < 3; e++) { this.D[i * 3 + e] = this.O[i * 3 + e] = 0; this.X0[i * 3 + e] = X[i * 3 + e] } for (let e = 0; e < 4; e++) this.Q0[i * 4 + e] = this.Q[i * 4 + e] }
    for (const m of this.movers) if (m.on) for (let e = 0; e < 3; e++) this.D[m.i * 3 + e] = this.O[m.i * 3 + e] = 0
    for (let s = 0; s < SUB; s++) { this.fall(n); this.warm(nc); this.solve(nc, true); this.go(n); this.solve(nc, false) } this.rebound(nc)
    for (const m of this.movers) if (m.on) { const k = m.i * 3; m.lostX = V[k] - m.vx; m.lostZ = V[k + 2] - m.vz; m.lostA = W[k + 1] - m.om }
    this.settle(n, nc); this.keep(nc)
  }
  private prepare() {
    const C = this.C, I = this.I, im = this.im, N = this.cap + MOVERS
    for (let c = 0; c < this.nc; c++) {
      const o = c * S, a = this.ca[c], b = this.cb[c], nx = C[o], ny = C[o + 1], nz = C[o + 2]; let x = 0, y = 0, z = 0; if (Math.abs(ny) > .7) { const l = 1 / Math.sqrt(nx * nx + ny * ny); x = ny * l; y = -nx * l } else { const l = 1 / Math.sqrt(nx * nx + nz * nz); x = nz * l; z = -nx * l }
      C[o + T1] = x; C[o + T1 + 1] = y; C[o + T1 + 2] = z; C[o + T2] = ny * z - nz * y; C[o + T2 + 1] = nz * x - nx * z; C[o + T2 + 2] = nx * y - ny * x
      for (let d = 0; d < 3; d++) { const u = C[o + d * 3], v = C[o + d * 3 + 1], w = C[o + d * 3 + 2], t = o + TURN + d * 12; let k = im[a]; for (let e = 0; e < 2; e++) { const i = e ? b : a, r = o + (e ? RB : RA), q = t + e * 6; if (i < 0) { for (let g = 0; g < 6; g++) C[q + g] = 0; continue } const tx = C[r + 1] * w - C[r + 2] * v, ty = C[r + 2] * u - C[r] * w, tz = C[r] * v - C[r + 1] * u, j = i * 6, ix = I[j] * tx + I[j + 1] * ty + I[j + 2] * tz, iy = I[j + 1] * tx + I[j + 3] * ty + I[j + 4] * tz, iz = I[j + 2] * tx + I[j + 4] * ty + I[j + 5] * tz; C[q] = tx; C[q + 1] = ty; C[q + 2] = tz; C[q + 3] = ix; C[q + 4] = iy; C[q + 5] = iz; k += (e ? im[i] : 0) + tx * ix + ty * iy + tz * iz } C[o + MN + d] = 1 / k }
      C[o + VN] = this.closing(c); C[o + MAXJ] = C[o + SUM] = C[o + JN] = C[o + J1] = C[o + J2] = 0
      // start from the push of the step before
      const id = this.ci[c], key = a * N + (b < 0 ? a : b), R = this.R, r = a * 9, ax = C[o + RA], ay = C[o + RA + 1], az = C[o + RA + 2], lx = R[r] * ax + R[r + 3] * ay + R[r + 6] * az, ly = R[r + 1] * ax + R[r + 4] * ay + R[r + 7] * az, lz = R[r + 2] * ax + R[r + 5] * ay + R[r + 8] * az; C[o + VN] = this.closing(c)
      for (let p = this.find(key); p < this.np && this.pk[p] === key; p++) { const w = p * 7, P = this.pv; if (id >= 0 ? this.pi[p] !== id : this.pi[p] >= 0 || (P[w] - lx) ** 2 + (P[w + 1] - ly) ** 2 + (P[w + 2] - lz) ** 2 > 9e-4) continue; C[o + JN] = Math.min(P[w + 3], C[o + CAP]); C[o + J1] = P[w + 4] * C[o + T1] + P[w + 5] * C[o + T1 + 1] + P[w + 6] * C[o + T1 + 2]; C[o + J2] = P[w + 4] * C[o + T2] + P[w + 5] * C[o + T2 + 1] + P[w + 6] * C[o + T2 + 2]; if (id < 0) this.pi[p] = 0; break }
    }
  }
  private find(k: number) { let q = (Math.imul(k, 2654435761 | 0) >>> 0) % (HASH * 2); while (this.hv[q] > 0) { if (this.hk[q] === k) return this.hv[q] - 1; q = (q + 1) % (HASH * 2) } return MAXC }
  /** Remembers the pushes for the next step, grouped by pair. */
  private keep(nc: number) {
    const C = this.C, R = this.R, N = this.cap + MOVERS, P = this.pv; this.hv.fill(0); this.np = 0; let last = -1
    for (let c = 0; c < nc; c++) {
      const o = c * S, a = this.ca[c], b = this.cb[c], k = a * N + (b < 0 ? a : b), r = a * 9, p = this.np++, w = p * 7, x = C[o + RA], y = C[o + RA + 1], z = C[o + RA + 2]; this.pk[p] = k; this.pi[p] = this.ci[c]; P[w] = R[r] * x + R[r + 3] * y + R[r + 6] * z; P[w + 1] = R[r + 1] * x + R[r + 4] * y + R[r + 7] * z; P[w + 2] = R[r + 2] * x + R[r + 5] * y + R[r + 8] * z; P[w + 3] = C[o + JN]
      for (let e = 0; e < 3; e++) P[w + 4 + e] = C[o + T1 + e] * C[o + J1] + C[o + T2 + e] * C[o + J2]
      if (k !== last) { last = k; if (this.find(k) === MAXC) { let q = (Math.imul(k, 2654435761 | 0) >>> 0) % (HASH * 2); while (this.hv[q] > 0) q = (q + 1) % (HASH * 2); this.hk[q] = k; this.hv[q] = p + 1 } } }
  }
  /** Gravity, a little air, and the calm that comes over anything still rolling about after five seconds. */
  private fall(n: number) { const V = this.V, W = this.W; for (let q = 0; q < n; q++) { const i = this.list[q], k = i * 3, tired = this.tired[i], d = 1 / (1 + h * (.04 + tired)), w = 1 / (1 + h * (.35 + tired)); V[k + 1] -= GRAVITY * h; V[k] *= d; V[k + 1] *= d; V[k + 2] *= d; W[k] *= w; W[k + 1] *= w; W[k + 2] *= w } }
  private give(o: number, t: number, d: number, a: number, b: number, j: number) {
    const C = this.C, V = this.V, W = this.W, x = C[o + d] * j, y = C[o + d + 1] * j, z = C[o + d + 2] * j, m = this.im[a], k = a * 3; V[k] += x * m; V[k + 1] += y * m; V[k + 2] += z * m; W[k] += C[t + 3] * j; W[k + 1] += C[t + 4] * j; W[k + 2] += C[t + 5] * j
    if (b >= 0) { const m2 = this.im[b], q = b * 3; V[q] -= x * m2; V[q + 1] -= y * m2; V[q + 2] -= z * m2; W[q] -= C[t + 9] * j; W[q + 1] -= C[t + 10] * j; W[q + 2] -= C[t + 11] * j }
  }
  private speed(o: number, t: number, d: number, a: number, b: number) {
    const C = this.C, V = this.V, W = this.W, k = a * 3, x = C[o + d], y = C[o + d + 1], z = C[o + d + 2]; let v = V[k] * x + V[k + 1] * y + V[k + 2] * z + W[k] * C[t] + W[k + 1] * C[t + 1] + W[k + 2] * C[t + 2]; if (b >= 0) { const q = b * 3; v -= V[q] * x + V[q + 1] * y + V[q + 2] * z + W[q] * C[t + 6] + W[q + 1] * C[t + 7] + W[q + 2] * C[t + 8] } return v
  }
  private warm(nc: number) { const C = this.C; for (let c = 0; c < nc; c++) { const o = c * S, a = this.ca[c], b = this.cb[c], t = o + TURN; if (C[o + JN] === 0 && C[o + J1] === 0 && C[o + J2] === 0) continue; this.give(o, t, 0, a, b, C[o + JN]); this.give(o, t + 12, T1, a, b, C[o + J1]); this.give(o, t + 24, T2, a, b, C[o + J2]) } }
  private solve(nc: number, bias: boolean) {
    const C = this.C, D = this.D, O = this.O; for (let c = 0; c < nc; c++) {
      const o = c * S, a = this.ca[c], b = this.cb[c], t = o + TURN, max = C[o + MU] * C[o + JN]; let u = C[o + J1] - C[o + M1] * this.speed(o, t + 12, T1, a, b), v = C[o + J2] - C[o + M2] * this.speed(o, t + 24, T2, a, b); const l = Math.sqrt(u * u + v * v); if (l > max) { const k = max / l; u *= k; v *= k }
      if (u !== C[o + J1]) { this.give(o, t + 12, T1, a, b, u - C[o + J1]); C[o + J1] = u } if (v !== C[o + J2]) { this.give(o, t + 24, T2, a, b, v - C[o + J2]); C[o + J2] = v }
      const k = a * 3; let s = C[o + SEP] + D[k] * C[o] + D[k + 1] * C[o + 1] + D[k + 2] * C[o + 2] + O[k] * C[t] + O[k + 1] * C[t + 1] + O[k + 2] * C[t + 2]; if (b >= 0) { const q = b * 3; s -= D[q] * C[o] + D[q + 1] * C[o + 1] + D[q + 2] * C[o + 2] + O[q] * C[t + 6] + O[q + 1] * C[t + 7] + O[q + 2] * C[t + 8] }
      let e = 0, m = 1, g = 0; if (s > 0) e = s / h; else if (bias) { const z = b < 0; e = Math.max((z ? RATE0 : RATE) * Math.min(0, s + SLOP), -PUSH); m = z ? MASS0 : MASS; g = z ? KEEP0 : KEEP }
      const was = C[o + JN]; let j = was - C[o + MN] * m * (this.speed(o, t, 0, a, b) + e) - g * was; j = j < 0 ? 0 : j > C[o + CAP] ? C[o + CAP] : j; if (j !== was) { this.give(o, t, 0, a, b, j - was); C[o + JN] = j } if (j > C[o + MAXJ]) C[o + MAXJ] = j; if (!bias) C[o + SUM] += j
    }
  }
  private go(n: number) {
    const X = this.X, V = this.V, W = this.W, D = this.D, O = this.O, Q = this.Q; for (let q = 0; q < n; q++) { const i = this.list[q], k = i * 3, r = i * 4; this.limit(i); for (let e = 0; e < 3; e++) { const d = V[k + e] * h; X[k + e] += d; D[k + e] += d; O[k + e] += W[k + e] * h }
      const wx = W[k] * h / 2, wy = W[k + 1] * h / 2, wz = W[k + 2] * h / 2, x = Q[r], y = Q[r + 1], z = Q[r + 2], w = Q[r + 3]; Q[r] += wx * w + wy * z - wz * y; Q[r + 1] += wy * w + wz * x - wx * z; Q[r + 2] += wz * w + wx * y - wy * x; Q[r + 3] -= wx * x + wy * y + wz * z }
    for (const m of this.movers) if (m.on) { const k = m.i * 3; for (let e = 0; e < 3; e++) { D[k + e] += V[k + e] * h; O[k + e] += W[k + e] * h } }
  }
  private rebound(nc: number) { const C = this.C; for (let c = 0; c < nc; c++) { const o = c * S, v = C[o + VN]; if (v > -.9 || C[o + MAXJ] === 0 || C[o + BO] === 0) continue; const a = this.ca[c], b = this.cb[c], t = o + TURN, was = C[o + JN]; let j = was - C[o + MN] * (this.speed(o, t, 0, a, b) + C[o + BO] * v); j = Math.max(0, Math.min(C[o + CAP], j)); this.give(o, t, 0, a, b, j - was); C[o + JN] = j; C[o + SUM] += j - was } }
  private top(i: number) { const r = this.root; while (r[i] !== i) { r[i] = r[r[i]]; i = r[i] } return i }
  /** After the solving: put wrong things right, keep the energy honest, tell about knocks, let quiet groups fall asleep. */
  private settle(n: number, nc: number) {
    const X = this.X, V = this.V, W = this.W, Q = this.Q, L = this.list, C = this.C, E = this.E, F = this.F, pushed = this.stamp
    for (let q = 0; q < n; q++) { const i = L[q], r = i * 4; let l = Q[r] * Q[r] + Q[r + 1] * Q[r + 1] + Q[r + 2] * Q[r + 2] + Q[r + 3] * Q[r + 3]; const k = i * 3; if (!(l > .1 && l < 10) || !Number.isFinite(X[k] + X[k + 1] + X[k + 2] + V[k] + V[k + 1] + V[k + 2] + W[k] + W[k + 1] + W[k + 2])) { for (let e = 0; e < 3; e++) { X[k + e] = this.X0[k + e]; V[k + e] = W[k + e] = 0 } for (let e = 0; e < 4; e++) Q[r + e] = this.Q0[r + e]; this.stats.fixes++ } else { l = 1 / Math.sqrt(l); for (let e = 0; e < 4; e++) Q[r + e] *= l } this.limit(i); this.guard(i); this.turn(i); this.cell(i); this.age[i] += STEP }
    for (let c = 0; c < nc; c++) { const a = this.ca[c], b = this.cb[c], j = C[c * S + SUM]; if (C[c * S + MAXJ] === 0) continue; this.stats.contacts++; this.load[a] += j; if (b < 0 || !this.im[b] || !this.im[a]) continue; if (b >= this.cap) { pushed[a] = -9; continue } this.load[b] += j; const x = this.top(a), y = this.top(b); if (x !== y) this.root[x > y ? x : y] = x > y ? y : x }
    // rolling costs a little, in proportion to the weight on it
    for (let q = 0; q < n; q++) { const i = L[q], k = i * 3, w = Math.sqrt(W[k] * W[k] + W[k + 1] * W[k + 1] + W[k + 2] * W[k + 2]); if (w < 1e-6) continue; const f = this.forms[i], s = Math.max(0, 1 - f.roll * f.low * this.load[i] * f.ii[1] / w); W[k] *= s; W[k + 1] *= s; W[k + 2] *= s }
    this.knocks(nc)
    // per group: energy before and after, and how long it has been quiet
    for (let q = 0; q < n; q++) { const i = L[q], k = i * 3, v = V[k] * V[k] + V[k + 1] * V[k + 1] + V[k + 2] * V[k + 2], w = W[k] * W[k] + W[k + 1] * W[k + 1] + W[k + 2] * W[k + 2], r = this.forms[i].r; const lax = 1 + Math.max(0, this.age[i] - 6); this.still[i] = v < .005 * lax && w * r * r < .007 * lax ? this.still[i] + STEP : 0; if (this.stuck(i)) this.still[i] = Math.max(this.still[i], .5); this.quiet[i] -= STEP; E[i] = this.joule(i) - E[i] }
    for (let q = 0; q < n; q++) { const i = L[q], t = this.top(i); if (t !== i) { E[t] += E[i]; F[t] += F[i]; if (this.still[i] < this.still[t]) this.still[t] = this.still[i]; if (pushed[i] === -9) pushed[t] = -9 } }
    for (let q = 0; q < n; q++) { const i = L[q], t = this.top(i); if (pushed[t] === -9 || !(E[t] > 0)) continue; const s = F[t] > E[t] ? Math.sqrt(1 - E[t] / F[t]) : 0, k = i * 3; for (let e = 0; e < 3; e++) { V[k + e] *= s; W[k + e] *= s } }
    let m = 0; for (let q = 0; q < n; q++) { const i = L[q], t = this.top(i); if (this.still[t] < .5) { L[m++] = i; continue } this.rest(i); if (t !== i) { this.ring[i] = this.ring[t]; this.ring[t] = i } }
    this.n = m
  }
  /** Restless for eight seconds without getting anywhere (jammed between two walls, say), or for far too long: enough. */
  private stuck(i: number) {
    const a = this.age[i]; if (this.jam[i] === 2) return true; if (a < 8) { this.jam[i] = 0; return false } if (Math.floor(a / 1.5) !== Math.floor((a - STEP) / 1.5)) { const k = i * 3, X = this.X, P = this.was, d = Math.abs(X[k] - P[k]) + Math.abs(X[k + 1] - P[k + 1]) + Math.abs(X[k + 2] - P[k + 2]); for (let e = 0; e < 3; e++) P[k + e] = X[k + e]; if (d < .2 || a > 20) this.jam[i] = 1 } return this.jam[i] === 1
  }
  /** Nothing gets through a wall or below the ground, whatever pushed it. */
  private guard(i: number) {
    const X = this.X, Y = this.X0, V = this.V, k = i * 3, f = this.forms[i], dx = X[k] - Y[k], dy = X[k + 1] - Y[k + 1], dz = X[k + 2] - Y[k + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz), r = f.low, w = this.wc
    if (this.env.ray && l > 1e-3 && (l > r * .4 || w[i * 16 + 3] || w[i * 16 + 11])) { const t = this.env.ray(Y[k], Y[k + 1], Y[k + 2], dx / l, dy / l, dz / l, l + r * .5); if (t < l + r * .5) { const s = Math.max(0, t - r * .5) / l; X[k] = Y[k] + dx * s; X[k + 1] = Y[k + 1] + dy * s; X[k + 2] = Y[k + 2] + dz * s } }
    const g = this.env.ground(X[k], X[k + 2], Math.max(X[k + 1], Y[k + 1]) + .05), low = g + Math.min(.02, r * .5); if (X[k + 1] < low) { X[k + 1] = low; if (V[k + 1] < 0) V[k + 1] = 0; this.stats.fixes++ }
  }
  private knocks(nc: number) {
    if (!this.onHit) return; const C = this.C, X = this.X; for (let c = 0; c < nc && this.nl < this.late.length; c++) {
      const o = c * S, a = this.ca[c], b = this.cb[c], v = -C[o + VN]; if (v < .7 || C[o + SUM] <= 0 || this.quiet[a] > 0) continue; let best = c; for (let d = c + 1; d < nc && this.ca[d] === a; d++) if (C[d * S + VN] < C[best * S + VN] && C[d * S + SUM] > 0) best = d
      const p = best * S, q = this.cb[best]; this.quiet[a] = .12; if (q >= 0 && q < this.cap) this.quiet[q] = .12; if (!this.body[a]) continue; const e = this.late[this.nl++]; e.at = this.now - (C[p + SEP] > .002 ? 0 : 1); /* the step ends where they touch */ e.a = this.body[a]!; e.b = q >= 0 && q < this.cap ? this.body[q] : null; e.mover = q >= this.cap ? this.movers[q - this.cap] : null; e.wall = q < 0 && Math.abs(C[p + 1]) < .5; e.x = X[a * 3] + C[p + RA]; e.y = X[a * 3 + 1] + C[p + RA + 1]; e.z = X[a * 3 + 2] + C[p + RA + 2]; e.speed = -C[p + VN]; e.push = C[p + SUM] }
  }
  /** Passes on the knocks that the picture has reached. */
  private tell() {
    const L = this.late, seen = this.now - 1 + this.acc / STEP + 1e-6; let m = 0; for (let i = 0, n = this.nl; i < n; i++) { const e = L[i]; if (e.at > seen) { L[i] = L[m]; L[m++] = e; continue } if (e.a.alive) this.onHit?.(e) } this.nl = m
  }
  /** Air under the lowest foot; negative when one is in the ground. */
  private lowest(i: number, top: number) {
    const f = this.forms[i], X = this.X, k = i * 3, r = i * 9, R = this.R, G = this.env.ground; let d = 1e9; if (f.round) return X[k + 1] - f.low - G(X[k], X[k + 2], top)
    for (let q = 0; q < f.nf; q++) { const a = f.feet[q * 3], b = f.feet[q * 3 + 1], c = f.feet[q * 3 + 2], y = X[k + 1] + R[r + 3] * a + R[r + 4] * b + R[r + 5] * c; if (y < top + .5) d = Math.min(d, y - G(X[k] + R[r] * a + R[r + 1] * b + R[r + 2] * c, X[k + 2] + R[r + 6] * a + R[r + 7] * b + R[r + 8] * c, top)) } return d
  }
  /** Out of range: lay it down where it is and forget about it until the player comes back. */
  private park(i: number) {
    const X = this.X, k = i * 3, gap = this.lowest(i, X[k + 1] + .05)
    if (gap > .02 && gap < 50) X[k + 1] -= gap; for (let e = 0; e < 3; e++) this.X0[k + e] = X[k + e]; for (let e = 0; e < 4; e++) this.Q0[i * 4 + e] = this.Q[i * 4 + e]; this.drop(i); this.cell(i)
  }
}
