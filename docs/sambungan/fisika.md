# Sambungan fisika

Dari laporan penguji terakhir. Ini klaim agent, cocokkan dengan kode sebelum dipakai.

## Cara pakai

One class joins everything to a game: `Matter` in crash.ts. The lab, the arena copy and the town copy all use it.

new Matter(stage), where stage = { scene, ground (envFrom from props.ts), road? (walls for vehicles), rides, people, drivers?, hero, bus?, mine(), off(r), can?(), free?(a), up?(p, r), stray?(r), sound?(n, k), shake?(k), hurt?(k, how: 'car' | 'scooter' | 'fall'), eye?, seen?, knock? }.

Every frame: begin(): boolean at the start (true = the player is on the ground, so give no input), and update(dt, wet) after everything has been moved and drawn.
Other calls: fall(p, f, a?, r?), falling(p), calm(), clear(), posts(x, z, r), blow(who, x, z, shock), shot(from, to, dir). Fields: props, dolls, crash, fx, floored, hit.
Loose things: matter.props.add(kind, { x, z, a }, look?), .stack(kind, at, n up to 5), .row(kind, at, n, gap?), .solids(x, z, r, out).

Vehicles: rides.ts gets lend / regain / unseat / jolt and the fields guide / gone / spare (step 1). NEW is `spare(r, x, z, a)`: rides.ts asks it after every move, with the place where the vehicle was. True means take the move back, because a child is closer than 35 cm. Matter sets guide, gone and spare by itself. Children are now looked up within 160 m of the player (Matter does that itself, every 0.4 s), not 45 m.
Somebody on the ground has Actor.by === 'jatuh': nobody else may move or pose them.

Replacing the inside: only Physics (physics.ts), Ragdolls and Crash calculate. Matter and the hooks stay the same if a ready-made engine is chosen later.

Test page http://localhost:5199/physics.html: window.__p has step(sec), state(), view(), scene(name), audit(rounds, sec, first), go(ride, x, z, a, v), plus scenes, touch(on), tick, draw, matter and bots (new). Scene names: depan, samping, lompat, jatuh, dorong, domino, kardus, hujan. Keys: 1 to 8 scenes, X slow motion (1/4, 1/10, off), K contacts, R reset, M sound, P pause, E get in or out.

## Yang harus diubah di berkas lain

### src/game/rides.ts

**Tempat:** 1a. rides.ts, impor

```ts
SESUDAH
import type { Qte } from './qte'
TAMBAH
import type { Back } from './crash'
```

### src/game/rides.ts

**Tempat:** 1b. rides.ts, class Rides, di bawah onSpill (BERUBAH: spare baru)

```ts
SESUDAH
onSpill: ((at: Spot, hard: number) => void) | null = null
TAMBAH
  /** Everybody who drives passes through here: crash.ts slows them near children and has to know what they want. */ guide: ((r: Ride, i: DriveInput) => DriveInput) | null = null
  /** Called first when a vehicle is put elsewhere or leaves the game. */ gone: ((r: Ride) => void) | null = null
  /** Asked after every move, with where it was: true = take it back, a child is too close. */ spare: ((r: Ride, x: number, z: number, a: number) => boolean) | null = null
```

### src/game/rides.ts

**Tempat:** 1c. rides.ts, blok baru sebelum bagian driving

```ts
SEBELUM
  /* ---------------- driving ---------------- */
TAMBAH
  /* ---------------- lent to crash.ts ---------------- */
  private lent = new Set<Mind>()
  /** Somebody else moves it for a while: it becomes a full model, and nothing here touches it until `regain`. */
  lend(r: Ride) { const m = this.of.get(r); if (!m || this.lent.has(m)) return; const { x, z, heading } = r; if (!m.awake) this.wake(m); r.x = x; r.z = z; r.heading = heading; m.settle = m.tip = m.ox = m.oz = m.oa = 0; m.fell = m.loose = false; m.moved = true; this.lent.add(m); this.dirty = true }
  /** Back again, moving or at rest exactly as it is now. */
  regain(r: Ride, s: Back) {
    const m = this.of.get(r); if (!m || !this.lent.delete(m)) return; r.x = m.sx = m.px = m.qx = s.x; r.z = m.sz = m.pz = m.qz = s.z; r.heading = m.sa = s.heading; r.speed = s.speed; m.lean.set(s.lean); r.lean = s.lean; m.acc = m.lock = m.trap = 0; m.dip.set(0); m.roll.set(0); m.heave.set(0); this.hs(m); m.tip = s.lying ? Math.sign(s.lean) * LIE : 0; m.fell = s.lying; m.stand = r.driver || s.lying ? 0 : 1; this.dirty = true
    if (s.still && !r.driver) { this.rest(m); return } m.vx = s.vx; m.vz = s.vz; m.om = s.om; m.wob = Math.max(m.wob, s.wob); m.settle = r.driver ? 0 : 1
  }
  /** The rider is gone, thrown off: no gliding to the ground, the fall takes over the person as they are. */
  unseat(r: Ride) { const m = this.of.get(r); r.driver = null; r.on = false; if (m) m.on = 1; if (this.riding === r) this.riding = null }
  /** Speed lost by hitting loose things: m/s along x and z, rad/s of turning. */
  jolt(r: Ride, dx: number, dz: number, turn = 0) { const m = this.of.get(r); if (!m || !(m.awake || m.loose)) return; m.vx += dx; m.vz += dz; m.om += turn }
  /** Pushed out of several things at once it would jump over metres in one frame: at most 3 m/s on top of its own speed. */
  private tame(m: Mind, x: number, z: number, a: number, v: number, dt: number) { const r = m.r, dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz), most = (Math.max(v, Math.hypot(m.vx, m.vz)) + 3) * dt + .01, da = r.heading - a, turn = (Math.abs(m.om) + 2) * dt + .01; if (d > most) { r.x = x + (dx * most) / d; r.z = z + (dz * most) / d } if (Math.abs(da) > turn) r.heading = a + Math.sign(da) * turn }
```

### src/game/rides.ts

**Tempat:** 1d. rides.ts, put(): hari ini yang masih menyala tetap digambar di tempat lama dan yang rebah tetap rebah

```ts
GANTI
  put(r: Ride, at: Spot) { const m = this.of.get(r); if (!m) return; this.unwall(m); r.x = at.x; r.z = at.z; r.heading = at.a; m.moved = true; if (m.awake) this.wake(m); else this.rest(m) }
DENGAN
  put(r: Ride, at: Spot) {
    const m = this.of.get(r); if (!m) return; this.gone?.(r); const i = this.slack.indexOf(m); if (i >= 0) this.slack.splice(i, 1); this.unwall(m); r.x = at.x; r.z = at.z; r.heading = at.a; m.moved = true; m.fell = false; m.tip = m.settle = m.acc = m.st = m.hill = m.turn = m.thr = m.clock = 0; m.side = 1; m.dip.set(0); m.roll.set(0); m.heave.set(0)
    if (!r.car) { m.lean.set(r.driver ? 0 : STAND); r.lean = m.lean.x; m.stand = r.driver ? 0 : 1 } if (r.driver) this.wake(m); else this.rest(m)
  }
```

### src/game/rides.ts

**Tempat:** 1e. rides.ts, forget()

```ts
GANTI
  forget(r: Ride) { const m = this.of.get(r); if (!m) return; this.unwall(m);
DENGAN
  forget(r: Ride) { const m = this.of.get(r); if (!m) return; this.gone?.(r); this.unwall(m);
```

### src/game/rides.ts

**Tempat:** 1f. rides.ts, drive(), baris pertama

```ts
GANTI
const m = this.of.get(r); if (!m || dt <= 0) return; dt = Math.min(dt, .05);
DENGAN
const m = this.of.get(r); if (!m || dt <= 0) return; if (this.guide) i = this.guide(r, i); if (this.lent.has(m)) return; dt = Math.min(dt, .05);
```

### src/game/rides.ts

**Tempat:** 1g. rides.ts, drive(), lingkaran langkah kecil: tidak boleh meloncat

```ts
GANTI
    const n = clamp(Math.ceil(Math.max(Math.hypot(m.vx, m.vz), Math.abs(m.om) * k.hl) * dt / .14), 1, 14), q = dt / n; for (let j = 0; j < n; j++) { r.x += m.vx * q; r.z += m.vz * q; r.heading += m.om * q; for (let e = 0; e < 3; e++) if (!this.press(m, others)) break }
DENGAN
    const x0 = r.x, z0 = r.z, a0 = r.heading, n = clamp(Math.ceil(Math.max(Math.hypot(m.vx, m.vz), Math.abs(m.om) * k.hl) * dt / .14), 1, 14), q = dt / n; for (let j = 0; j < n; j++) { r.x += m.vx * q; r.z += m.vz * q; r.heading += m.om * q; for (let e = 0; e < 3; e++) { const any = this.press(m, others); this.tame(m, x0, z0, a0, v, dt); if (!any) break } }
```

### src/game/rides.ts

**Tempat:** 1h. rides.ts, mount()

```ts
GANTI
const m = this.of.get(r); if (!m || (r.driver && r.driver !== p)
DENGAN
const m = this.of.get(r); if (!m || this.lent.has(m) || (r.driver && r.driver !== p)
```

### src/game/rides.ts

**Tempat:** 1i. rides.ts, around()

```ts
GANTI
q.fixed = q.r.driver !== null;
DENGAN
q.fixed = q.r.driver !== null || this.lent.has(q);
```

### src/game/rides.ts

**Tempat:** 1j. rides.ts, relax(): keluar dari tembok seketika, gambarnya menyusul pelan; gagal berarti kembali

```ts
GANTI
private relax(m: Mind) { const r = m.r; for (let e = 0; e < 10; e++) {
DENGAN
private relax(m: Mind) { const r = m.r, X = r.x, Z = r.z; for (let e = 0; e < 10; e++) {
```

### src/game/rides.ts

**Tempat:** 1j. rides.ts, relax(), akhir baris yang sama (BERUBAH: gambar hanya menyusul bila lompatannya nyata, kalau tidak ia terdorong 36 cm ke dalam tembok)

```ts
GANTI
r.x += dx; r.z += dz; if (this.clear(m)) return true } return false }
DENGAN
r.x += dx; r.z += dz; if (this.clear(m)) { const d = Math.hypot(X - r.x, Z - r.z); if (d > .12 && Math.hypot(r.x - m.sx, r.z - m.sz) > d) { m.ox += X - r.x; m.oz += Z - r.z } return true } } r.x = X; r.z = Z; return false }
```

### src/game/rides.ts

**Tempat:** 1k. rides.ts, shove(): paling jauh 8 cm sekali dorong, dan tidak naik ke undakan

```ts
GANTI
    const d = Math.hypot(dx, dz); q.r.x += dx; q.r.z += dz; this.circles(q); for (const l of q.lumps) { PT.x = l.x; PT.z = l.z; if (this.place.collide(PT, l.r) && Math.hypot(PT.x - l.x, PT.z - l.z) > d * .4 + .002) { q.r.x -= dx; q.r.z -= dz; this.circles(q); q.fixed = true; q.vx = q.vz = 0; return false } } this.loosen(q); return true
DENGAN
    const all = Math.hypot(dx, dz) || 1, k = Math.min(1, .08 / all), d = all * k, y = this.place.h(q.r.x, q.r.z), no = () => { q.r.x -= dx; q.r.z -= dz; this.circles(q); q.fixed = true; q.vx = q.vz = 0; return false }; dx *= k; dz *= k; q.r.x += dx; q.r.z += dz; this.circles(q)
    for (const l of q.lumps) { PT.x = l.x; PT.z = l.z; if (this.place.collide(PT, l.r) && Math.hypot(PT.x - l.x, PT.z - l.z) > d * .4 + .002) return no() } if (this.place.h(q.r.x, q.r.z) - y > .36) return no(); this.loosen(q); return true
```

### src/game/rides.ts

**Tempat:** 1l. rides.ts, fall(): motor yang meluncur tidak naik ke undakan

```ts
GANTI
      if (v > .03) { const x = r.x, z = r.z; r.x += m.vx * dt; r.z += m.vz * dt;
DENGAN
      if (v > .03) { const x = r.x, z = r.z, y = this.place.h(x, z); r.x += m.vx * dt; r.z += m.vz * dt;
```

### src/game/rides.ts

**Tempat:** 1l. rides.ts, fall(), akhir baris yang sama

```ts
GANTI
r.x += dx; r.z += dz; m.vx *= .5; m.vz *= .5 } } this.circles(m) }
DENGAN
r.x += dx; r.z += dz; m.vx *= .5; m.vz *= .5 } } if (this.place.h(r.x, r.z) - y > .36) { r.x = x; r.z = z; m.vx = m.vz = 0 } this.circles(m) }
```

### src/game/rides.ts

**Tempat:** 1n. (BARU) rides.ts, free(): tempat kosong di balik tembok bukan jalan keluar

```ts
GANTI
if (d > .5 && Math.abs(this.place.h(X, Z) - y) > .8) continue;
DENGAN
if (d > .5 && (Math.abs(this.place.h(X, Z) - y) > .8 || !this.past(x, z, X, Z))) continue;
```

### src/game/rides.ts

**Tempat:** 1n. (BARU) rides.ts, tepat sebelum free()

```ts
SEBELUM
  private free(
TAMBAH
  /** No wall between two places: what is stuck never gets out on the far side of it. */
  private past(x: number, z: number, X: number, Z: number) { const n = Math.ceil(Math.hypot(X - x, Z - z) / .2); let out = false; for (let i = 1; i < n; i++) { PT.x = x + ((X - x) * i) / n; PT.z = z + ((Z - z) * i) / n; if (!this.place.collide(PT, .06)) out = true; else if (out) return false } return true }
```

### src/game/rides.ts

**Tempat:** 1o. (BARU) rides.ts, drive(), sesudah lingkaran dari 1g (memakai x0, z0, a0): tidak naik ke undakan tinggi sambil merayap atau berputar, dan tidak mendekati anak

```ts
SEBELUM
    if (this.touched && !this.clear(m) && !this.relax(m)) {
TAMBAH
    if (this.climbs(m, x0, z0, a0) || this.spare?.(r, x0, z0, a0)) { r.x = x0; r.z = z0; r.heading = a0; m.vx = m.vz = m.om = 0 }
```

### src/game/rides.ts

**Tempat:** 1o. (BARU) rides.ts, tepat sebelum hs()

```ts
SEBELUM
  private hs(m: Mind)
TAMBAH
  /** Did a wheel get onto something in this step that is too high to climb? Creeping or turning on the spot it would end up on top. */
  private climbs(m: Mind, x: number, z: number, a: number) { const r = m.r, k = m.k, h = this.place.h, w = r.car ? k.hw - .14 : 0, s = Math.sin(r.heading), c = Math.cos(r.heading), S = Math.sin(a), C = Math.cos(a), most = .36 + .5 * Math.hypot(r.x - x, r.z - z); for (const f of [k.zf, k.zr]) for (let e = w ? -1 : 0; e <= 1; e += 2) if (h(r.x + s * f + c * w * e, r.z + c * f - s * w * e) - h(x + S * f + C * w * e, z + C * f - S * w * e) > most) return true; return false }
```

### src/game/rides.ts

**Tempat:** 1p. (BARU) rides.ts, update(), baris pertama: model penuh dibuat di muka, satu per satu

```ts
GANTI
    this.rain = n.rain; this.quiet -= dt;
DENGAN
    this.prepare(dt); this.rain = n.rain; this.quiet -= dt;
```

### src/game/rides.ts

**Tempat:** 1p. (BARU) rides.ts, tepat sebelum park()

```ts
SEBELUM
  /** Nobody on it: rolls out, gets its stand down
TAMBAH
  private made = 0; private wait = 0
  /** The full model of every paint, one every third of a second from the start. Made only when they are hit, a row of eight scooters costs 40 to 60 ms in a single frame. */
  private prepare(dt: number) { if ((this.wait -= dt) > 0) return; this.wait = .3; while (this.made < this.list.length) { const m = this.list[this.made++]; if (m.r.kind !== 'scooter' || bodies.has(m.paint + m.sport)) continue; takeApart(bodyOf(m.paint, m.sport)); return } }
```

### src/game/rides.ts

**Tempat:** 1m. rides.ts, update()

```ts
GANTI
this.step(dt); for (const m of this.list) if (m.awake && m.settle) this.park(m, dt) }
DENGAN
this.step(dt); for (const m of this.list) if (m.awake && m.settle && !this.lent.has(m)) this.park(m, dt)
      for (const m of this.lent) { const r = m.r, t = m.kit, q = Math.exp(-dt * 9); m.lean.x = r.lean; this.hs(m); this.circles(m); if (t) { m.dip.x = t.frame.rotation.x *= q; m.heave.x = t.frame.position.y *= q; m.st *= q; t.bars.rotation.y = t.fork.rotation.y = -m.st; t.front.rotation.x += (r.speed * dt) / m.k.R; t.stand.quaternion.slerpQuaternions(UP, FLAT, smooth(0, 1, m.stand)); if (r.driver) this.pose(m, r.driver, dt) } if (r === this.riding) this.lookAt(m, ease(3.2, dt)) } }
```

### src/audio.ts

**Tempat:** 2a. audio.ts, impor

```ts
SESUDAH
import { clamp, lerp } from './util'
TAMBAH
import { BANGS, type Bang } from './game/crash'
import { NOISES, type Noise } from './game/props'
```

### src/audio.ts

**Tempat:** 2b. audio.ts, class Sound, sebelum door()

```ts
SEBELUM
  door() { if (this.c) {
TAMBAH
  private knockT = 0; private knockN = 0
  /** Loose things, vehicles and bodies: short and dry, k from 0 to 1. At most seven in a tenth of a second, so a falling stack is one noise and not forty. */
  knock(n: Bang, k: number) {
    if (!this.c || k < .02) return; const t = this.c.currentTime; if (t - this.knockT > .1) { this.knockT = t; this.knockN = 0 } if (++this.knockN > 7) return
    const r = .92 + Math.random() * .16, own = n in BANGS ? BANGS[n as keyof typeof BANGS] : null, q = own ? own.tone : NOISES[n as Noise].tone; for (const p of own ? own.puff : [NOISES[n as Noise].puff]) this.puff(p[0] * r, p[1], p[2], p[3] * k); this.tone(q[0] * r, q[1] * r, q[2], q[3] * k, q[4])
  }
```

### src/game/combat.ts

**Tempat:** 3a. combat.ts, class Fighter

```ts
GANTI
  get safe() { return this.kid || this.act
DENGAN
  /** crash.ts has them on the ground right now: nobody hits them and nobody poses them */ felled = false
  get safe() { return this.kid || this.felled || this.act
```

### src/game/combat.ts

**Tempat:** 3b. combat.ts, update()

```ts
GANTI
    if (P.ride || P.person.sit) {
DENGAN
    if (P.ride || P.person.sit || me.felled) {
```

### src/game/combat.ts

**Tempat:** 3c. combat.ts, update(), Drive.own

```ts
GANTI
R.own = !P.ride && !P.person.sit && (
DENGAN
R.own = !P.ride && !P.person.sit && !me.felled && (
```

### src/game/combat.ts

**Tempat:** 3d. combat.ts, each(), supaya FightView tidak ikut menggerakkan badannya

```ts
GANTI
each(f: (q: Fighter) => void) { f(this.me);
DENGAN
each(f: (q: Fighter) => void) { if (!this.me.felled) f(this.me);
```

### src/game/police.ts

**Tempat:** 3e. police.ts, class Police, sebelum lose()

```ts
SEBELUM
  lose(a: Actor) { const o = this.officers
TAMBAH
  /** A policeman who was thrown off is on their feet again: from here on they are an officer on foot. */
  stood(p: Person) { const u = this.units.find(q => q.rider === p); if (!u) return false; if (u.out && !u.ride.driver) this.standUp(u); else p.g.visible = false; return true }
```

### src/game/life.ts

**Tempat:** 3f. life.ts, class Life, sebelum lend()

```ts
SEBELUM
  /** Lets go of a brave customer, so that
TAMBAH
  /** Lets go of a customer because something hits them. Whoever sits stays seated. */
  lose(a: Actor) { const g = this.guests.find(q => q.a === a && !q.me && q.step !== 'gone' && q.low <= 0); if (g) this.lend(g); return !!g }
```

### src/game/arena.ts

**Tempat:** 4a. arena.ts, impor

```ts
SESUDAH
import { Bump, Rides, Solid } from './rides'
TAMBAH
import { Matter } from './crash'
import { envFrom } from './props'
```

### src/game/arena.ts

**Tempat:** 4b. arena.ts, Folk.draw(): yang jatuh digambar oleh Matter (BERUBAH: arena.ts punya m.home sejak 06:17)

```ts
GANTI
if (m.by === 'life' || m.by === 'jack' || m.home) continue; const p = m.p
DENGAN
if (m.by === 'life' || m.by === 'jack' || m.by === 'jatuh' || m.home) continue; const p = m.p
```

### src/game/arena.ts

**Tempat:** 4c. arena.ts, boot(): baris rides.onSpill hilang, diganti Matter

```ts
GANTI seluruh baris yang mulai dengan
  rides.onSpill = (at, k) => {
DENGAN
  /* ---- crashes, falls and loose things ---- */
  const wrecks: Car[] = [], base = envFrom(space, G.collide, level), matter = new Matter({
    scene, ground: base, road: { ...base, wall: (p, _, r) => G.collide(p, r) }, rides, people: folk, drivers: loop, hero, bus, mine: () => driving, off: () => { driving = null }, can: () => !take.active && !hands.on && !life.busy && !qte.active && !heat.held && !hud.busy,
    free: a => { life.lose(a); heat.lose(a); if (a.by === 'heat') folk.give(a) }, stray: r => { if (r.car) wrecks.push(r.car) }, sound: (n, k) => snd.knock(n, k), shake: k => rig.bump(k),
  }), { props } = matter
  props.row('kursi', { x: START.x + 3, z: START.z + 2 }, 4, .7); props.stack('kardus', { x: START.x + 6, z: START.z + 2 }, 4); props.stack('peti', { x: START.x + 7, z: START.z + 2 }, 3); props.add('cone', { x: START.x + 8.2, z: START.z + 2 }); props.add('tong', { x: START.x + 9, z: START.z + 2 })
```

### src/game/arena.ts

**Tempat:** 4d. arena.ts, bus 'caught'

```ts
GANTI
if (rides.all.includes(r)) rides.put(r, h) } hero.put(POST.x, POST.z, POST.a);
DENGAN
if (rides.all.includes(r)) rides.put(r, h) } matter.calm(); hero.put(POST.x, POST.z, POST.a);
```

### src/game/arena.ts

**Tempat:** 4e. arena.ts, bodies(): di atas kendaraan orang ditangani Matter (rides.brush ikut mendorong anak-anak)

```ts
GANTI
for (const a of folk.all) if (abs(a.x - pos.x) < 6 && abs(a.z - pos.z) < 6) others.push({ x: a.x, z: a.z, r: a.by === 'jack' ? .05
DENGAN
if (!driving) props.solids(pos.x, pos.z, 3, others); for (const a of folk.all) if (!driving && abs(a.x - pos.x) < 6 && abs(a.z - pos.z) < 6) others.push({ x: a.x, z: a.z, r: a.by === 'jack' || a.by === 'jatuh' ? .05
```

### src/game/arena.ts

**Tempat:** 4f. arena.ts, tick(): cabang spill

```ts
GANTI
    if (spill > 0) { spill -= dt; me.speed = 0; hero.update(dt, IDLE, rig.yaw, []); strike(me, spill <= 0 ? '' : spill > poseTime('getUp') ? 'fall' : 'getUp', dt); take.update(dt) }
DENGAN
    spill = +matter.begin(); if (spill) take.update(dt) // on the ground: matter moves the player
```

### src/game/arena.ts

**Tempat:** 4g. arena.ts, tick(): sesudah rides.update

```ts
GANTI
rides.update(dt, { rain: sky.rain, player: pos }); sky.time += dt / 90
DENGAN
rides.update(dt, { rain: sky.rain, player: pos }); matter.update(dt, sky.rain); sky.time += dt / 90
```

### src/game/arena.ts

**Tempat:** 4h. arena.ts, tick(): sopir mobil yang ditabrak tetap kelihatan

```ts
GANTI
cabins.update(dt, loop.cars, parked, pos,
DENGAN
cabins.update(dt, wrecks.length ? [...loop.cars, ...wrecks.filter(c => c.g.parent && !parked.includes(c))] : loop.cars, parked, pos,
```

### src/game/arena.ts

**Tempat:** 4i. arena.ts, tp() dan __a, untuk uji

```ts
GANTI
if (driving) off(true); stop(); qte.cancel(); spill = 0;
DENGAN
if (driving) off(true); stop(); qte.cancel(); matter.calm(); spill = 0;
```

### src/game/arena.ts

**Tempat:** 4i. arena.ts, __a (baris baru di bawahnya)

```ts
GANTI
  Object.assign(window, { __a: {

DENGAN
  Object.assign(window, { __a: {
    matter,

```

### src/game/corelab.ts

**Tempat:** 5a. corelab.ts (pola untuk main.ts), impor

```ts
SESUDAH
import { Bump, Rides, Solid } from './rides'
TAMBAH
import { Matter } from './crash'
import { envFrom } from './props'
```

### src/game/corelab.ts

**Tempat:** 5b. corelab.ts, Townsfolk.draw()

```ts
GANTI
if (m.by === 'life' || m.by === 'jack') continue; const p = m.p
DENGAN
if (m.by === 'life' || m.by === 'jack' || m.by === 'jatuh') continue; const p = m.p
```

### src/game/corelab.ts

**Tempat:** 5c. corelab.ts, boot(): baris rides.onSpill hilang, diganti Matter

```ts
GANTI seluruh baris yang mulai dengan
  rides.onSpill = (at, k) => {
DENGAN
  /* ---- crashes, falls and loose things ---- */
  const base = envFrom(space, (p, r) => world.collide(p, r), world.h), matter = new Matter({ // vehicles get the walls that rides.ts knows, people and things the drawn ones too
    scene, ground: base, road: { ...base, wall: (p, _, r) => world.collide(p, r) }, rides, people: folk, drivers, hero, bus, mine: () => driving, off: () => { driving = null }, can: () => !frozen() && !state.out && !qte.active && !hands.on && !combat.me.down && !pol.yielded,
    free: a => { if (combat.has(a)?.down) return; heat.lose(a); pol.lose(a); combat.forget(a); missions.lend(a); if (a.by === 'heat' || a.by === 'combat') folk.give(a) }, up: p => pol.stood(p),
    sound: (n, k) => snd.knock(n, k), shake: k => rig.bump(k * set.shake), hurt: (k, how) => { if (how === 'fall') state.hurt(k * 38, 'jatuh'); else state.crash(k, how) },
  }), { props } = matter
  help.posts = (x, z, r) => matter.posts(x, z, r); combat.onHit = (f, q, _, shock, x, z) => { if (!q) matter.blow(f, x, z, shock) }; pistol.onBullet = (from, to, dir) => matter.shot(from, to, dir)
```

### src/game/corelab.ts

**Tempat:** 5d. corelab.ts, Help dari Combat perlu nama supaya posts bisa diisi belakangan

```ts
GANTI
combat = new Combat(ground, folk, bus, ray, new Rng(31), { free: a => { heat.lose(a); pol.lose(a); return !a.by || missions.lend(a) } }), pistol
DENGAN
help: Help = { free: a => { heat.lose(a); pol.lose(a); return !a.by || missions.lend(a) } }, combat = new Combat(ground, folk, bus, ray, new Rng(31), help), pistol
```

### src/game/corelab.ts

**Tempat:** 5d. corelab.ts, impor Help

```ts
GANTI
import { Combat, Pad, Vantage } from './combat'
DENGAN
import { Combat, Help, Pad, Vantage } from './combat'
```

### src/game/corelab.ts

**Tempat:** 5e. corelab.ts, calm() dan place()

```ts
GANTI
if (driving) off(true); spill = 0; strike(me, '', 0);
DENGAN
if (driving) off(true); matter.calm(); spill = 0; strike(me, '', 0);
```

### src/game/corelab.ts

**Tempat:** 5e. corelab.ts, place()

```ts
GANTI
const place = (at: Spot) => { pos.x = at.x;
DENGAN
const place = (at: Spot) => { matter.calm(); pos.x = at.x;
```

### src/game/corelab.ts

**Tempat:** 5f. corelab.ts, bodies()

```ts
GANTI
    for (const a of folk.near(pos.x, pos.z, 6)) others.push({ x: a.x, z: a.z, r: combat.has(a)?.down ? .05 : .22, soft: true, who: a });
DENGAN
    if (!driving) { props.solids(pos.x, pos.z, 3, others); for (const a of folk.near(pos.x, pos.z, 6)) others.push({ x: a.x, z: a.z, r: combat.has(a)?.down || a.by === 'jatuh' ? .05 : .22, soft: true, who: a }) }
```

### src/game/corelab.ts

**Tempat:** 5g. corelab.ts, tick(): paling awal, sebelum pad dan combat.update (cari teks ini sampai akhir baris)

```ts
GANTI
bodies(); seated += dt

DENGAN
bodies(); seated += dt; spill = +matter.begin(); combat.me.felled = spill > 0; if (driving) space.warm(pos.x, pos.z) // hero.update does this on foot; without it a crash works out a whole block of houses in one frame

```

### src/game/corelab.ts

**Tempat:** 5h. corelab.ts, tick(): cabang spill

```ts
GANTI
    else if (spill > 0) { spill -= dt; hero.update(dt, IDLE, rig.yaw, NONE); strike(me, spill <= 0 ? '' : spill > poseTime('getUp') ? 'fall' : 'getUp', dt) }
DENGAN
    else if (spill > 0) { /* on the ground: matter moves the player */ }
```

### src/game/corelab.ts

**Tempat:** 5i. corelab.ts, tick(): sesudah semua orang digambar, juga sesudah FightView

```ts
GANTI
pol.gesture(dt); view.update(dt, cam.position, dirV);
DENGAN
pol.gesture(dt); view.update(dt, cam.position, dirV); matter.update(dt, sky.rain);
```

### src/game/corelab.ts

**Tempat:** 5j. corelab.ts, __c, untuk uji (baris baru di bawahnya)

```ts
GANTI
  Object.assign(window, { __c: {

DENGAN
  Object.assign(window, { __c: {
    matter,

```

### src/main.ts

**Tempat:** 6a. main.ts (kota), baru saat tim sambung memindahkan susunan corelab.ts ke main.ts, sesudah cunramor-speed selesai

```ts
main.ts hari ini belum punya Rides, Folk, Drivers, Combat, dan bus: mobilnya cars[] dengan drive() sederhana, motornya InstancedMesh. Jadi Matter tidak bisa ditempel sendirian. Pindahkan susunan boot(), bodies(), dan tick() dari corelab.ts; langkah 5a sampai 5j ikut apa adanya. Yang hilang dari main.ts: function drive(), body() untuk cars, dan InstancedMesh motor (parkir jadi milik rides.ts).
```

### src/main.ts

**Tempat:** 6b. main.ts, lapangan uji, tepat sesudah blok Matter dari 5c (DEV-HAPUS)

```ts
TAMBAH
  for (const [i, k] of (['kursi', 'kursi', 'bangku', 'cone', 'tong', 'gas', 'galon', 'pot', 'papan', 'helm', 'kardus'] as const).entries()) props.add(k, { x: 274 + (i % 6) * .9, z: 69.8 + Math.floor(i / 6) * 1.1, a: 3 + (i % 3) * .3 }, i) // DEV-HAPUS
  props.stack('peti', { x: 271, z: 70.5, a: .1 }, 5); props.add('gerobak', { x: 284, z: 70.4, a: .5 }); props.row('motor', { x: 291, z: 70.4, a: Math.PI }, 8) // DEV-HAPUS
```

## Masih lemah

- MY OPINION: our own solver is good enough for this game. Crashes, falls, rows of scooters, clutter and stacks of up to 5 look heavy, come to rest and cost a tenth to a third of a millisecond. I would not replace it now. Take a ready-made engine (Rapier, the reserve in docs/arah-game.md) only if the game needs vehicles lying on top of each other, tall towers, ropes, or cars resting properly on stairs and edges. Matter and the hooks could stay.
- Nothing is wired in yet. Order: 1 rides, 2 audio, 3 combat, police and life, 4 arena, 5 corelab, 6 main. Steps 4 and 5 need 1 to 3. Step 6 was never tried, because main.ts has no Rides yet.
- Hooks changed since the last list: 1b (new field spare), 1j second part, 4b (arena.ts now has m.home), and new 1n, 1o and 1p. 1o uses x0, z0 and a0 from 1g, so put 1g in first. Other teams still edit these files, so check that every search text still matches once.
- Without the hooks, today's rides.ts can still climb a ledge by creeping. The stand-in in the lab does not cover that.
- WEAK: the underside of a car is not solid for the driving model. On stairs or half over an edge the steps cut through the car, sometimes for a minute if the driver stays there. A car that hangs on a ledge is moved off it within about 2 s, and its wheels float for a moment.
- WEAK: a vehicle that is really stuck is moved up to about 2.6 m by rides.ts after 6 s. The picture glides there, which can be seen from close by.
- WEAK: a scooter lying in a corner can have its wheels up to about 13 cm inside the wall for a second or two. Small shards can lie 1 cm in a wall.
- Do not stack chairs: they do not nest, and a stack of 5 falls over. Side by side (row) is fine.
- The arena test drove 5 of 6 rounds clean; in one the test script did not manage to get on the scooter. My town runs were fairly calm: only a few people were knocked over.
- Children near vehicles that follow a lane by themselves (traffic.ts) are not covered by this work. Those need their own care for children.
- Somebody who falls more than about 75 m from the player is simply put back on their feet. That is on purpose.
- Still true from before: Matter replaces rides.onSpill and the old spill timer, so do not keep both. The loose 'motor' is decoration only; real parked scooters belong to rides.ts. Hooks 4e and 5f keep people out of `others` while driving, because rides.brush pushes children. help.posts, combat.onHit and pistol.onBullet each hold one function, and fightlab uses them too. Do not add loose things to world.solids.
- Known limits, not changed: no visible dents; falling people pass through each other; cars drive over somebody who lies there after a fight; a body can ride along on a bonnet for a while. Traffic that was hit stays until it is more than 90 m away and is not refilled.
- Sound: I pressed M and there was no error, but nobody has listened to it.
