import * as THREE from 'three'
import { Rng, clamp, lerp, smooth, v3, V3 } from './util'
import { Look, Person } from './people'
import { J } from './cast/mould'
import { TAU } from './cast/brush'
import { Pose } from './cast/air'
import { BUILDS, bodyOf } from './cast/mix'
import { BARE, extraOf, paintsOf } from './cast/loom'
import { CAST, KINDS, Kind, PLAYER, VARIANTS, noOf } from './cast/kinds'
import { Outfit, costs, farMaterial, wardrobe } from './cast/wardrobe'
import { GLOW } from './cast/mould'
import type { Standing, Throng } from './cast/throng'
import type { Gear, Group, Place, Recipe, Stance } from './cast/types'

/**
 * THE CAST: hand-shaped, hand-painted people for Steenberg, on the skeleton and movement of people.ts.
 *
 *   cast/mould.ts     turns rows of points into one skinned mesh with crisp planes
 *   cast/brush.ts     paints the sheet: folds, seams, light from above
 *   cast/body.ts      head, hands, limbs, shoes shared by everybody, bent by numbers
 *   cast/paint.ts     skin, faces and clothes
 *   cast/mix.ts       the box of parts: builds, faces, ages, and who gets which
 *   cast/manes.ts     hair and head coverings
 *   cast/dress.ts     clothes that fit every build
 *   cast/gear.ts      things to carry; kit.ts has those of visitors and uniforms
 *   cast/six.ts       the first six types, made by hand
 *   cast/street.ts, market.ts, folk.ts, visitors.ts, power.ts, service.ts   the other types, by group
 *   cast/warga-baru.ts, gaya.ts, seragam.ts   the seventeen who came later: neighbours; gym, coffee, bikes, punk and mud; uniforms and robes
 *   cast/player.ts    the player: in CAST, never in KINDS, so nobody meets himself on the street
 *   cast/air.ts       how each type stands, waits and walks
 *   cast/loom.ts      makes one person; runs in a worker during play
 *   cast/wardrobe.ts  keeps what is made within a fixed amount of memory
 *   cast/throng.ts    draws everybody far away in one go
 *   this file         looks, who turns up where, and Actor: a Person with this body
 */
export { CAST, KINDS, PLAYER, VARIANTS, costs, wardrobe }
export { GROUPS } from './cast/types'
export type { Kind, Group, Place, Recipe }

/* ------------------------------------------------------------------ *
 *  LOOKS                                                              *
 * ------------------------------------------------------------------ */
export type CastLook = Look & { kind: Kind; /** 0 = the character itself, 1.. = passers-by, each with its own build, face, hair and clothes */ variant: number; fat: number }
/** Somebody of one type and one variant. `height` 0..1 inside what the type allows. */
export function castAs(kind: Kind, variant: number, seed = 0, height = .5): CastLook {
  const c = CAST[kind], q = paintsOf(kind, variant), b = BUILDS[q.build], tall = c.mix ? b.tall * (q.female && !c.kid && c.mix.women < 1 ? .945 : 1) : 1, phone = !!c.air.phone
  return { seed, kind, variant, fat: q.fat, female: q.female, age: q.age, kid: !!c.kid, skin: q.skin, hair: q.hair, top: q.a, inner: q.b, bottom: q.c, head: c.head, hijab: q.b, pattern: q.print, jacket: c.outfit === 'jacket', outfit: c.outfit, sarong: false, shorts: false, build: c.mix ? b.look : 1 + q.fat * .1, height: lerp(c.height[0], c.height[1], height) * tall, moustache: q.tache === 'thin' || q.tache === 'walrus', glasses: q.glasses, shoe: q.shoe, carry: phone ? 'phone' : 'none' }
}
/** The same person ready for a helmet: no hat, flat hair. */
export const underHelmet = (k: CastLook): CastLook => (k.variant >= BARE ? k : { ...k, variant: k.variant + BARE, head: k.female && paintsOf(k.kind, k.variant + BARE).mane === 'hijab' ? 'hijab' : 'short' })
/** A person of one type. seed 0 = the character itself; any other seed = a passer-by with another build, face, hair, age, clothes and height. */
export function castLook(kind: Kind, seed = 0): CastLook { const r = new Rng(seed * 31 + noOf(kind) * 7 + 3); return seed ? castAs(kind, r.int(1, VARIANTS - 1), seed, r.next()) : castAs(kind, 0) }

/** Is this type out and about at this hour? */
export const isOut = (kind: Kind, hour: number) => inHours(CAST[kind], hour)
const inHours = (c: Recipe, h: number) => c.hours.some(([a, b]) => { const len = (b - a + 24) % 24 || 24; return (h - a + 24) % 24 <= len })
export type Where = { /** hour of the day */ hour?: number; place?: Place; groups?: Group[]; /** false = no children */ kids?: boolean; /** anything else, for example "can keep a shop" */ only?: (c: Recipe, kind: Kind) => boolean; /** how much more or less often than usual */ much?: (kind: Kind) => number }
/** Which types fit here and now, and how often each should turn up (adds up to 1). */
export function whoFits(w: Where = {}): [Kind, number][] {
  const list = KINDS.filter(k => { const c = CAST[k]; return (w.hour === undefined || inHours(c, w.hour)) && (w.place === undefined || c.places.includes(w.place)) && (!w.groups || w.groups.includes(c.group)) && (w.kids !== false || !c.kid) && (!w.only || w.only(c, k)) }).map((k): [Kind, number] => [k, CAST[k].share * (w.much?.(k) ?? 1)]), sum = list.reduce((s, q) => s + q[1], 0) || 1
  return list.map(([k, s]) => [k, s / sum])
}
/** Somebody from the cast; the same seed is always the same person. */
export function randomCast(seed: number, w: Where = {}): CastLook { const fit = whoFits(w); let p = new Rng(seed * 13 + 9).next(); for (const [kind, s] of fit) if ((p -= s) < 0) return castLook(kind, seed || 1); return castLook(fit[fit.length - 1]?.[0] ?? 'bapak', seed || 1) }
/** People who came together, as castAs would make them: a couple, a family with a child, four of a bus in the same shirt, three monks. Everybody else comes alone. n = which of them. */
export function together(kind: Kind, n = 0, seed = 1): CastLook[] {
  const r = new Rng(seed * 17 + 5), one = (k: Kind, v: number) => castAs(k, v % VARIANTS, r.int(1, 99999), r.next()), by = (step: number) => (n * step) % VARIANTS
  if (kind === 'pasangan') return [one(kind, by(2)), one(kind, by(2) + 1)]; if (kind === 'keluarga') return [one(kind, by(2)), one(kind, by(2) + 1), one('bocah', r.int(1, VARIANTS - 1))]; if (kind === 'rombongan') return [0, 1, 2, 3].map(i => one(kind, by(4) + i)); if (kind === 'biksu') return [0, 1, 2].map(i => one(kind, by(3) + i)); return [castLook(kind, seed)]
}
/** Fills a street: keeps count of who is out, so the same person never comes twice as long as others are free. */
export class Crowd {
  private out = new Map<string, number>()
  constructor(private r: Rng) {}
  /** Somebody who fits. `near` = people standing close by: nobody of the same type if it can be helped, never the same person. `far` = only the second. */
  next(w: Where = {}, near: { look: Look; far?: boolean }[] = []): CastLook {
    const fit = whoFits(w), close = new Set(near.filter(p => !p.far).map(p => ('kind' in p.look ? (p.look as CastLook).kind : ''))); let kind: Kind = fit[0]?.[0] ?? 'bapak'; for (let i = 0; i < 6; i++) { let p = this.r.next(); for (const [k, s] of fit) if ((p -= s) < 0) { kind = k; break } if (!close.has(kind)) break }
    let v = 1, best = 1e9; const o = this.r.int(0, VARIANTS - 2); for (let i = 0; i < VARIANTS - 1; i++) { const n = 1 + ((i + o) % (VARIANTS - 1)), c = (near.some(p => (p.look as CastLook).kind === kind && (p.look as CastLook).variant === n) ? 1000 : 0) + (this.out.get(`${kind}|${n}`) ?? 0) * 10 + +!wardrobe.ready({ kind, variant: n }); if (c < best) { best = c; v = n } }
    const id = `${kind}|${v}`; this.out.set(id, (this.out.get(id) ?? 0) + 1); return castAs(kind, v, this.r.int(1, 99999), this.r.next())
  }
  /** This one is back. */
  came(k: CastLook) { const id = `${k.kind}|${k.variant}`; this.out.set(id, (this.out.get(id) ?? 0) + 1) }
  /** This one has gone home. */
  gone(k: CastLook) { const id = `${k.kind}|${k.variant}`; this.out.set(id, Math.max(0, (this.out.get(id) ?? 0) - 1)) }
}

/* ------------------------------------------------------------------ *
 *  ACTOR                                                              *
 * ------------------------------------------------------------------ */
/** The parts of Person this class reaches into. They are private there only for the type checker. */
type Inner = { rest: V3[]; t: number; /** time saved up by people far away, 0 = the bones were set just now */ acc: number; style: Required<Stance> & { carry: string }; hipSide: number; shift: number; nextShift: number; idle(dt: number, talk: boolean): void; holding(w: Pose, jog: number, p: number): void; q: Pose; still: number; act: string; swap(q: Pose): void }
/** People.ts builds its own body in the constructor. One plain look for everybody keeps that to a single small, never drawn model. */
const PLAIN: Look = { seed: 1, age: .625, skin: '#b67b52', hair: '#15110f', top: '#ffffff', bottom: '#ffffff', hijab: '#ffffff', pattern: 0, moustache: false, glasses: false, female: false, kid: false, sarong: false, shorts: false, outfit: 'tee', head: 'short', build: 1, height: 1, carry: 'none', jacket: false }
const PLAIN_AX = .182 * lerp(.9, 1.1, clamp((1 - .85) / .4)), EMPTY = new THREE.BufferGeometry(), WARM = new THREE.Color()
/** The finished body and material of one person, made on the spot if need be. */
export function castParts(k: CastLook) { const o = wardrobe.get(k.kind, k.variant); wardrobe.now(o); return { g: o.near!, m: o.mat! } }
/** Beyond this many metres people wear the version without a texture; a little hysteresis keeps them from changing to and fro. */
const FAR_AT = 37, NEAR_AT = 34
/** A Person with a body from this file. With an ordinary Look (police, the player) it is exactly the Person of people.ts. */
export class Actor extends Person {
  /** Set by a page with many people: whoever is far away is drawn there, all of them together. */ static throng: Throng | null = null
  kind: Kind | '' = ''
  constructor(look: Look | CastLook) {
    super(PLAIN); const cast: CastLook = 'kind' in look ? look : randomCast(look.seed || 1, { only: c => !!c.kid === !!look.kid }) // whoever is only described gets somebody of the cast
    const c = CAST[cast.kind], q = paintsOf(cast.kind, cast.variant), me = this as unknown as Inner, r = new Rng(cast.seed * 7 + 11), ax = c.mix ? bodyOf(q).ax : c.ax, o = (this.outfit = wardrobe.get(cast.kind, cast.variant)); o.people++; if (cast.kind === PLAYER) o.keep = true; this.kind = cast.kind; this.look = cast; this.things = (c.gear ?? []).filter(g => !g.if || g.if(q))
    // shoulders as wide as this body, then a fresh rest pose for the new skin
    for (const [i, s] of [[J.ShL, 1], [J.ShR, -1]]) { me.rest[i].x += s * (ax - PLAIN_AX); this.bones[i].position.copy(me.rest[i]) }
    this.g.scale.setScalar(1); this.bones[J.Head].scale.setScalar(1); const old = this.g.children.find(o => (o as THREE.SkinnedMesh).isSkinnedMesh); if (old) this.g.remove(old); this.g.updateMatrixWorld(true)
    const more = (this.more = extraOf(c, q).map(([p, x, y, z]) => this.bone(p, x, y, z))), lid = (this.lid = this.bone(J.Head, 0, 1.6, .1)); this.g.updateMatrixWorld(true)
    const mesh = (this.skin = new THREE.SkinnedMesh(EMPTY, farMaterial())); mesh.bind(new THREE.Skeleton([...this.bones, ...more, lid]), new THREE.Matrix4()); this.seat = { g: this.g, bones: mesh.skeleton.bones, rest: mesh.skeleton.boneInverses, shown: n => { o.seen = n }, lost: () => { this.joined = false; mesh.castShadow = this.casts; mesh.visible = true }, near: false, casts: true }; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; mesh.boundingSphere = new THREE.Sphere(v3(0, .95, 0), 1.35); mesh.onBeforeRender = () => { o.seen = performance.now(); if (this.close) o.used = o.seen }; this.g.add(mesh); this.bones[J.Head].scale.setScalar(c.headScale ?? 1.13); this.g.scale.setScalar(cast.height)
    // loose cloth and things to carry are placed at the last moment, so they also follow poses that other parts of the game put on the bones
    // whoever cannot be seen, or keeps still far away, costs no arithmetic for thirty bones. Whoever comes into view or was put somewhere else is worked out in full first: otherwise half of the bones would still be in the old place, and the body is drawn all the way between the two
    { const g = this.g, base = g.updateMatrixWorld, at = v3(); let whole = false; g.updateMatrixWorld = force => { if (!g.visible) { whole = false; if (g.matrixAutoUpdate) g.updateMatrix(); return } if (whole && this.frozen && at.distanceToSquared(g.position) < .2) return; if (this.things.length) this.stow(); c.hang?.(this.bones, more, this.swing, me.t); base.call(g, force || !whole); whole = true; at.copy(g.position) } }
    me.t = r.range(0, 40); this.phase = r.next(); me.hipSide = me.shift = r.chance(.5) ? 1 : -1; me.nextShift = r.range(1, 6)
    const S = c.style, A = c.air, old2 = q.years === 'tua' && c.mix ? 1 : 0; me.style = { ...S, stride: S.stride * r.range(.96, 1.04) * (1 - .08 * old2), arms: S.arms * r.range(.92, 1.08), sway: S.sway * r.range(.92, 1.08) * (q.female && c.mix && c.mix.women < 1 ? 1.2 : 1), stoop: S.stoop + old2 * 3, carry: 'own' }
    // its own way of standing, waiting and walking goes in before the angles reach the bones, so jumps, landings and car doors still blend
    const H = this.hold, idle = me.idle, left = cast.seed > 0 && !A.phone && !this.things.some(g => g.hand) && r.chance(.5), /** half of the passers-by are left-handed: the same habits, mirrored */ hand = (q: Pose, f: () => void) => { if (left) me.swap(q); f(); if (left) me.swap(q) }; let free = 1, inside = false, n = -1, last = 0, T = 0, wait = r.range(...A.wait) * .5
    me.idle = (dt, talk) => {
      me.style.carry = talk ? 'none' : A.phone ? 'phone' : 'own'; inside = true; idle.call(this, dt, talk); inside = false; const ease = 1 - Math.exp(-dt * 5); free += (+!talk - free) * ease; H.L += (+this.has('L') - H.L) * ease; H.R += (+this.has('R') - H.R) * ease; const q = me.q; hand(q, () => {
        A.base(q, me.t, free, H); if (talk || this.calm || me.still < .8 || me.act) { n = -1; wait = Math.max(wait, .6); return }
        if (this.habit === null ? n < 0 && (wait -= dt) > 0 : false) return; if (n < 0 || this.habit !== null) { n = this.habit ?? (last + 1 + r.int(0, A.habits.length - 2)) % A.habits.length; last = n; this.habit = null; T = 0 } const h = A.habits[n]; T += dt; h.play(q, T, smooth(0, Math.min(.55, h.len * .3), T) * smooth(h.len, h.len - Math.min(.55, h.len * .3), T), H); if (T >= h.len) { n = -1; wait = r.range(...A.wait) }
      })
    }
    me.holding = (w, jog, p) => { if (!inside) hand(w, () => { const k = smooth(.35, .95, jog); A.walk(w, p, 1 - smooth(.05, .55, jog), H); if (k > 0) A.run(w, p, k, H) }) }
    H.belly = +(q.build === 'gempal'); H.L = +this.has('L'); H.R = +this.has('R'); if (wardrobe.live) { if (!o.far || o.keep) wardrobe.ask(o, o.keep) } else wardrobe.now(o); this.wear(o)
  }
  /** Nothing moved since the last picture: the bones stay as they are. */ frozen = false
  private things: Gear[] = []; private outfit: Outfit | null = null; private more: THREE.Bone[] = []; private lid: THREE.Bone | null = null; private close = true; private hold = { L: 0, R: 0, belly: 0 }
  private skin: THREE.SkinnedMesh | null = null; private swing = 0; private wink = Math.random() * 3
  private bone(p: number, x: number, y: number, z: number) { const b = new THREE.Bone(); b.position.set(x, y, z).sub(this.bones[p].getWorldPosition(v3())); this.bones[p].add(b); return b }
  /** 0 = eyes open, 1 = closed: asleep, knocked out. Blinking goes on by itself. */
  lids = 0
  /** Things this person carries (guitar, basket, stick ...). false = put away, both hands free. `busy` = only that hand is needed for something. They also go away by themselves while a pose from elsewhere moves that arm. */
  gear = true; busy = { L: false, R: false }
  /** True as soon as there is something to see. Only during play can this take a moment. */
  get ready() { return !this.outfit || !!this.outfit.far }
  /** The arms as this class left them: shoulder and elbow, left and right. */
  private mine = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
  private note() { const B = this.bones, m = this.mine; m[0].copy(B[J.ShL].quaternion); m[1].copy(B[J.ElL].quaternion); m[2].copy(B[J.ShR].quaternion); m[3].copy(B[J.ElR].quaternion) }
  /** Somebody else moves this arm (hands up, falling, driving, fighting): more than about 7 degrees away from its own pose. */
  private taken(s: 0 | 2) { const B = this.bones, m = this.mine, e = s ? J.ShR : J.ShL; return Math.abs(m[s].dot(B[e].quaternion)) < .998 || Math.abs(m[s + 1].dot(B[e + 1].quaternion)) < .998 }
  /** Is there something of its own in this hand right now? Whatever the game puts into the hand comes first. */
  private has(s: 'L' | 'R') { return this.gear && !this.sit && this.things.some(g => (g.hand === s || g.hand === 'both') && this.shown(g.hand)) }
  /** Knocked over: whatever was in the hands is gone until the person stands again. */
  private get lying() { return Math.abs(this.bones[J.Hips].quaternion.w) < .8 }
  private shown(hand: string) { const full = (i: number) => this.bones[i].children.some(o => !(o as THREE.Bone).isBone && o.visible); return this.gear && !this.sit && !(hand && this.lying) && !((hand === 'L' || hand === 'both') && (this.busy.L || full(J.HaL) || this.taken(0))) && !((hand === 'R' || hand === 'both') && (this.busy.R || full(J.HaR) || this.taken(2))) }
  private stow() { for (const g of this.things) { const k = this.shown(g.hand) ? 1 : .001; for (const i of g.bones) this.more.at(i)!.scale.setScalar(k) } }
  /* ---- a seat among those far away, see throng.ts ---- */
  private seat: Standing | null = null; private joined = false; private tries = 0
  /** False for those who sit in a closed car. */ casts = true
  /** Milliseconds since somebody dressed like this was in the picture. */
  get unseen() { return this.outfit ? performance.now() - this.outfit.seen : 0 }
  /** They leave the town for good: nothing keeps a hold of them. */
  dispose() { if (this.seat) Actor.throng?.leave(this.seat); this.joined = false; if (this.outfit) { this.outfit.worn.delete(this); this.outfit.people-- } this.own?.dispose(); this.own = null; this.skin?.skeleton.dispose() }
  /* ---- a warm light on this person alone, from the gauges of a car or a phone ---- */
  private own: THREE.MeshStandardMaterial | null = null; 
  /** 0 = none. Their clothes are shared with others who look the same, so for this they get a copy. */
  lit(k: number) {
    const o = this.outfit; if (!o) return; if (!k) { if (this.own) { this.own.dispose(); this.own = null; this.wear(o) } return } if (!o.near) return
    if (!this.own) { this.own = o.mat!.clone(); wardrobe.finish?.(this.own); this.wear(o) } this.own.color.copy(WARM.setRGB(1 + k * 1.7, 1 + k * 1.05, 1 + k * .4)).multiplyScalar(GLOW)
  }
  /** Change into the version that fits the distance, as far as it is made. */
  wear(o: Outfit) {
    const m = this.skin!; if (o.lid && this.lid && this.lid.userData.at !== o) { const b = this.bones[J.Head]; this.lid.userData.at = o; this.lid.position.copy(o.lid).sub(REST_HEAD); void b; const s = m.skeleton, i = s.bones.indexOf(this.lid); s.boneInverses[i].makeTranslation(-o.lid.x, -o.lid.y, -o.lid.z) }
    const S = this.seat!, T = Actor.throng, far = !!o.far && !(this.close && o.near); S.near = this.close; S.casts = this.casts
    if (T) { if (o.far && (!this.close || (o.near && this.casts))) this.joined = T.join(S, o.far); else if (this.joined) { this.joined = false; T.leave(S) } } m.castShadow = this.casts && !this.joined
    if (!far && o.near) { m.geometry = o.near; if (this.own) this.own.map = o.mat!.map; m.material = this.own ?? o.mat!; m.visible = true; o.worn.add(this) } else if (o.far) { m.geometry = o.far; m.material = farMaterial(); if (!this.close) o.worn.delete(this); else o.worn.add(this); m.visible = !this.joined } else { m.visible = false; o.worn.add(this) }
  }
  update(dt: number, talk = false) {
    this.frozen = false; super.update(dt, talk); const o = this.outfit; if (!o || !this.lid) return; if (this.things.length && !(this as unknown as Inner).acc) this.note(); this.dressed()
    const v = this.sit ? 0 : (this as unknown as { v: number }).v; this.swing += (Math.sin(this.phase * TAU - .7) * Math.min(.17, v * .05) - this.swing) * (1 - Math.exp(-dt * 9)); if (!this.close) return
    if ((this.wink -= dt) < -.17) this.wink = Math.random() < .15 ? .12 : 1.6 + Math.random() * 4.2; const shut = Math.max(this.lids, this.wink < 0 ? Math.sin((-this.wink / .17) * Math.PI) : 0); this.lid.scale.set(1, 1 - .94 * shut, 1 - .75 * shut)
  }
  /** Only the clothes that fit the distance, for somebody whose pose stays as it is (a rider in the traffic). `update` does this too. */
  dressed() {
    const o = this.outfit, eye = Person.eye; let by = 0; if (!o || !this.lid) return; if (eye) { const e = this.g.matrixWorld.elements, P = this.g.position, own = this.g.parent?.type === 'Scene', d = Math.hypot((own ? P.x : e[12]) - eye.x, (own ? P.z : e[14]) - eye.z), was = this.close; by = d; this.close = d < (was ? FAR_AT : NEAR_AT); if (this.close !== was || (Actor.throng && !this.joined && o.far && (this.close ? this.casts && o.near : true) && ++this.tries % 12 === 0)) this.wear(o) }
    const now = performance.now(); if (this.close && !o.near && !(wardrobe.rush && !o.keep) && (!o.far || !wardrobe.live || by < 14 /* one quick turn of the camera and there they are */ || now - o.seen < 1000)) { o.worn.add(this) /* first, or a sheet that is ready at once finds nobody to dress */; if (wardrobe.live) wardrobe.ask(o); else wardrobe.now(o) } wardrobe.sweep(now)
  }
  /** Ask for one of its habits (0, 1, 2 ...) as the next thing to do while standing. */
  habit: number | null = null
  /** True holds the habits back: a portrait, a cutscene, somebody listening. */
  calm = false
}
/** The head joint in the rest pose of people.ts. */
const REST_HEAD = v3(0, 1.525, .006)
