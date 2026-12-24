# Sambungan arena (motor, mobil, QTE, sopir, warga, toko)

Dari laporan penguji terakhir. Ini klaim agent, cocokkan dengan kode sebelum dipakai.

## files

- /Users/syafrizal/Projects/rock-stone-city/src/game/takeover.ts
- /Users/syafrizal/Projects/rock-stone-city/src/game/arena.ts
- /Users/syafrizal/Projects/rock-stone-city/src/game/heat.ts
- /Users/syafrizal/Projects/rock-stone-city/src/game/life.ts
- /Users/syafrizal/Projects/rock-stone-city/src/game/rides.ts
- /Users/syafrizal/Projects/rock-stone-city/src/game/shops.ts
- /Users/syafrizal/Projects/rock-stone-city/arena.html

## api

takeover.ts (new, moved out of arena.ts; arena.ts still re-exports Steps, Takeover, around because corelab.ts imports them from there):
- half(r: Ride): [halfWidth, halfLength]; reach(r, x, z): metres from a point to the body; worth(at, heading, to, gap): number, lowest wins the E key; shove(p, r, ride): boolean, pushes a person out of a vehicle
- around(r, from, side: 1 | -1, gap, ahead): XZ[]; const BLOCKED: string; const IDLE
- class Steps(hero) { on; blocked; go(points, face, end: (ok) => void); stop(); update(dt) }
- class Takeover(host: TakeoverHost) { step; ride; grip; active; start(ride); press(); cancel(); update(dt): boolean }. TakeoverHost has a new optional hid?(x, z): boolean, true where nobody sees somebody vanish
rides.ts: Rides.nearest(x, z, r, face?) prefers the vehicle you look at; Rides.block(p, r): boolean pushes people on foot out of parked or moved vehicles
heat.ts: HeatHelp has a new optional block?(p, r): boolean for slow traffic. shops.ts: new Nav(place, flat = false), nav.free(a, b)
life.ts: no new public calls. Adults who sit or queue, and up to 2 keepers, can join a chase; a counter blocked by a vehicle takes no customers until it is free.

const take = new Takeover({ scene, place, people, drivers, rides, cabins, bus, hero, door, got: aboard, hid })
const p = rides.nearest(x, z, 1.5, heading); if (p && worth(pos, heading, p, reach(p, x, z)) < best) borrow(p)

## Yang harus diubah di berkas lain

### src/player.ts

**Tempat:** class Rig, options of follow(): replace `side: number; round?: boolean }) {`

```ts
side: number; round?: boolean; /** extra degrees of view */ fov?: number }) {
```

### src/player.ts

**Tempat:** class Rig, near the end of follow(): replace `const fov = 57 + smooth(3.8, 6.5, o.speed) * 5;`

```ts
const fov = 57 + (o.fov ?? smooth(3.8, 6.5, o.speed) * 5);
```

### src/buildings.ts

**Tempat:** home(), porch posts (the middle post of a 'limasan' stands in front of its door): replace `const u = lerp(u0 + .1, u1 - .1, i / n); if (s.k === 'villa' || s.k === 'langgar') post(`

```ts
const u = lerp(u0 + .1, u1 - .1, i / n); if (i && i < n && Math.abs(u - door) < .75) { /* keep the way to the door free */ } else if (s.k === 'villa' || s.k === 'langgar') post(
```

### src/world.ts

**Tempat:** class World, fields: replace `carts: Spot[] = []; stats = ''`

```ts
carts: (Spot & { name?: string; what?: string; parasol?: boolean; seats?: (Spot & { y: number })[] })[] = []; /** open shop fronts, left to right as seen from the street, for the people who work and buy there */ fronts: { a: P2; b: P2; set: number; goods: string; name: string; top: number; kind: 'open' | 'half' }[] = []; stats = ''
```

### src/world.ts

**Tempat:** row(), branch it.t === 'shop': insert between `const st = it.s.set ?? 0; ` and `this.w.addBuilding([at(0, -st), at(L, -st), p[2], p[3]], m.top); return }`

```ts
if (it.s.front === 'open' || it.s.front === 'half') this.w.fronts.push({ a: p[0], b: p[1], set: st, goods: it.s.k, name: it.s.n, top: Math.min(it.s.g - .55, 3), kind: it.s.front }); 
```

### src/world.ts

**Tempat:** timur(), end of the helper c(...): insert before `this.w.addBuilding([at(-w / 2, -(S.set ?? 0)), at(w / 2, -(S.set ?? 0)), p[2], p[3]], m.top) }`

```ts
if (S.front === 'open' || S.front === 'half') this.w.fronts.push({ a: p[0], b: p[1], set: S.set ?? 0, goods: S.k, name: S.n, top: Math.min(S.g - .55, 3), kind: S.front }); 
```

### src/world.ts

**Tempat:** private cart(), the parasol: replace `if (what === 'pot' || what === 'grill' || what === 'ice') { const o = F.p(1.95, 0, -.1); if (this.i.free(o.x, o.z, .5, .4)) {`

```ts
let parasol = false; if (what === 'pot' || what === 'grill' || what === 'ice') { const o = F.p(1.95, 0, -.1); if (this.i.free(o.x, o.z, .5, .4)) { parasol = true;
```

### src/world.ts

**Tempat:** private cart(), last line: replace `this.w.carts.push({ x, z, a })` (only the one directly before the closing brace of cart())

```ts
this.w.carts.push({ x, z, a, name, what, parasol })
```

### src/landmarks.ts

**Tempat:** cart(), the stools: replace the whole `for (let q = 0; q < 3; q++) { const u = -1 + q * .9 + r.range(-.15, .15), d = 1.25 + r.range(0, .4); if (q !== i % 3) stool(F, f, u, d, r.pick(['#c8372c', '#2f6db0', '#3f9a5a', '#e0b030']), .4) }`

```ts
const seats: { x: number; z: number; a: number; y: number }[] = []; for (let q = 0; q < 3; q++) { const u = -1 + q * .9 + r.range(-.15, .15), d = 1.25 + r.range(0, .4); if (q !== i % 3) { stool(F, f, u, d, r.pick(['#c8372c', '#2f6db0', '#3f9a5a', '#e0b030']), .4); const e = f.p(u, 0, d); seats.push({ x: e.x, z: e.z, a: a + Math.PI, y: .4 }) } }
```

### src/landmarks.ts

**Tempat:** cart(), last line: replace `w0.carts.push({ x, z, a }); solid(x - .35, z, .5)`

```ts
w0.carts.push({ x, z, a, name, what: food, seats }); solid(x - .35, z, .5)
```

### src/traffic.ts

**Tempat:** imports, directly after `import { Look, Person, randomLook } from './people'`

```ts
import { poseTime, strike } from './game/poses'
import type { Actor, Drivers, People, Ride } from './game/types'
```

### src/traffic.ts

**Tempat:** type Mover, new line after `look?: Look; busAt: number`

```ts
  /** the same vehicle as the game modules know it */ ride?: Ride; /** stands still: somebody is at the door */ kept?: boolean; /** seconds left of hurrying away */ rush?: number
```

### src/traffic.ts

**Tempat:** replace `export class Traffic {`

```ts
const NAMES: Record<string, string> = { mpv: 'Mobil Keluarga', angkot: 'Angkot', hatch: 'Hatchback', sedan: 'Sedan', pickup: 'Pikap', scooter: 'Capung 110' }
export class Traffic implements Drivers {
```

### src/traffic.ts

**Tempat:** Traffic constructor, helmet of the scooter riders (Takeover needs the name to leave the helmet on the person): replace `e.scale.setScalar(k); e.castShadow = true; p.bones[4]?.add(e)`

```ts
e.scale.setScalar(k); e.name = 'lid'; e.castShadow = true; p.bones[4]?.add(e)
```

### src/traffic.ts

**Tempat:** Traffic.think(), first line: replace `lim = Math.min(m.max * (onto.ring ? .7 : 1)`

```ts
lim = Math.min(m.max * (m.rush ? 1.4 : 1) * (onto.ring ? .7 : 1)
```

### src/traffic.ts

**Tempat:** Traffic.think(), new line just before `    m.stop = hard ? 1 : 0; m.v = Math.max(0,`

```ts
    if (m.rush) m.rush = Math.max(0, m.rush - dt); if (m.kept) { want = 0; hard = m.v > 2 }
```

### src/traffic.ts

**Tempat:** Traffic.update(), last line (CHANGED, the file moved on at 06:10): replace `for (const m of M) this.draw(m, dt); this.folk.end()`

```ts
for (const m of M) { this.draw(m, dt); if (m.ride) this.rideOf(m) } this.folk.end()
```

### src/traffic.ts

**Tempat:** class Traffic, before `  private aside = (m: Mover) =>` (CHANGED: rideOf is public now, main.ts uses it)

```ts
  /* ---- for the game modules (Drivers in game/types.ts) ---- */
  private nth = 0
  rideOf(m: Mover): Ride {
    const zf = m.car ? m.car.m.spec.zf : SCOOTER.zf, q = (m.ride ??= { id: 5000 + this.nth++, kind: m.car ? 'car' : 'scooter', name: NAMES[m.name] ?? 'Mobil', g: m.g, car: m.car, x: 0, z: 0, heading: 0, speed: 0, lean: 0, owner: 'someone', hard: .1 + ((m.g.id * 37) % 85) / 100, on: true, driver: m.rider ?? null })
    q.x = m.fx - Math.sin(m.heading) * zf; q.z = m.fz - Math.cos(m.heading) * zf; q.heading = m.heading; q.speed = m.v; q.lean = m.lean; return q
  }
  /** Vehicles whose body is within r metres. */
  near(x: number, z: number, r: number) { const o: Ride[] = []; for (const m of this.movers) { const dx = x - m.fx, dz = z - m.fz; if (Math.abs(dx) > r + 7 || Math.abs(dz) > r + 7) continue; const s = Math.sin(m.heading), c = Math.cos(m.heading), f = dx * s + dz * c; if (hyp(Math.max(0, Math.abs(dx * c - dz * s) - m.half), Math.max(0, f - m.front, -m.back - f)) < r) o.push(this.rideOf(m)) } return o }
  /** Stop and wait, or drive on; rush = seconds of hurrying away. */
  hold(r: Ride, on: boolean, rush = 0) { const m = this.movers.find(q => q.ride === r); if (m) { m.kept = on; m.rush = rush; m.block = m.jam = m.wait = 0 } }
  /** The player has it now: out of the traffic, with all its parts showing and nobody on it. */
  detach(r: Ride) {
    const i = this.movers.findIndex(m => m.ride === r); if (i < 0) return; const [m] = this.movers.splice(i, 1), j = m.path.q.indexOf(m); this.rideOf(m); if (j >= 0) m.path.q.splice(j, 1); for (const n of this.net.nodes) n.held.delete(m)
    for (const o of m.detail) o.visible = true; m.rider?.g.removeFromParent(); r.driver = null
  }
```

### src/traffic.ts

**Tempat:** type Walker, end: replace `stuck: number; /** time spent bumping into things */ lost?: number }`

```ts
stuck: number; /** time spent bumping into things */ lost?: number; /** game module that steers them now */ by: string | null; /** 0 runs away, 1 steps in */ brave: number; /** seconds until back on their feet */ down?: number; hard?: boolean }
```

### src/traffic.ts

**Tempat:** replace `export class Crowd {`

```ts
export class Crowd implements People {
```

### src/traffic.ts

**Tempat:** Crowd constructor, first two lines: replace `constructor(world: object, scene: THREE.Scene, private rng: Rng, count = 60) {` and, one line below, `this.folk = new Folk(scene, count);`

```ts
constructor(world: object, private scene: THREE.Scene, private rng: Rng, count = 60) {
// and one line below:
this.folk = new Folk(scene, count + 60 /* the modules add people */);
```

### src/traffic.ts

**Tempat:** Crowd constructor, helper add(): replace `back: 0, hurry: 0, y: 0, stuck: 0 }; cull(p); scene.add(p.g); this.walkers.push(q); return q }`

```ts
back: 0, hurry: 0, y: 0, stuck: 0, by: null, brave: ((look.seed * 13) % 100) / 100 }; cull(p); scene.add(p.g); this.walkers.push(q); return q }
```

### src/traffic.ts

**Tempat:** Crowd constructor: the three lines starting with `    // people chatting and buying at the stalls`, then `const spots: ...`, then `for (const s of spots) ...`

```ts
(delete all three; Life runs the carts and brings its own guests)
```

### src/traffic.ts

**Tempat:** Crowd.update(): replace `if (q.role !== 'talk' && q.role !== 'sit' && (slow === 1 || (this.frame + i) % slow === 0)) this.step(q, dt * slow, d); this.show(q, dt, d) }`

```ts
if (!q.by && !q.down && q.role !== 'talk' && q.role !== 'sit' && (slow === 1 || (this.frame + i) % slow === 0)) this.step(q, dt * slow, d); if (q.by !== 'life' && q.by !== 'jack') this.show(q, dt, d) /* those two draw their own people */ }
```

### src/traffic.ts

**Tempat:** Crowd.show(), new line after its last statement `... if (q.face) lotus(p) } else p.update(dt, q.role === 'talk')`, before the closing brace of show()

```ts
    if (q.down) { q.down = Math.max(0, q.down - dt); strike(p, !q.down ? '' : !q.hard ? 'stumble' : q.down > poseTime('getUp') ? 'fall' : 'getUp', dt) }
```

### src/traffic.ts

**Tempat:** class Crowd, directly after show()

```ts
  /* ---- for the game modules (People in game/types.ts) ---- */
  near(x: number, z: number, r: number): Actor[] { const o: Actor[] = []; for (const q of this.walkers) { const dx = q.x - x, dz = q.z - z; if (dx * dx + dz * dz < r * r) o.push(q) } return o }
  take(a: Actor, by: string) { const q = a as Walker; if (q.by) return q.by === by; if (q.role === 'talk' || q.role === 'sit' || q.down || q.legs[0]?.cross) return false; q.by = by; q.vx = q.vz = 0; onRoad.delete(q); return true }
  /** Lets them walk on from wherever they are now. */
  give(a: Actor) {
    const q = a as Walker; q.by = null; q.hold = .4; q.face = null; q.stuck = q.vx = q.vz = 0; onRoad.delete(q); if (q.role === 'talk' || q.role === 'sit') return
    if (q.role !== 'street' && this.yard.ok && this.yard.has(q.x, q.z)) { q.legs = []; q.after = null; q.way = null; return }
    let y: Way | null = null, b = { d: 1e9, s: 0, x: q.x, z: q.z }; for (const w of this.ways) { const n = near(w.p, q.x, q.z); if (n.d < b.d) { b = n; y = w } } if (!y) return; const way: Way = y
    q.role = 'street'; q.way = null; q.legs = b.d > 1 ? [{ x: b.x, z: b.z }] : []; q.after = () => { q.way = way; q.s = b.s; q.lat = 0 }
  }
  add(look: Look, at: { x: number; z: number; a: number }): Actor { const p = new Person(look), q: Walker = { p, x: at.x, z: at.z, vx: 0, vz: 0, pace: 1.3, v: 0, role: 'street', way: null, s: 0, dir: 1, lat: 0, side: .3, legs: [], after: null, t: 0, hold: 0, face: null, far: false, back: 0, hurry: 0, y: this.w.h(at.x, at.z), stuck: 0, by: null, brave: ((look.seed * 13) % 100) / 100 }; p.heading = p.g.rotation.y = at.a; p.g.position.set(at.x, q.y, at.z); cull(p); this.scene.add(p.g); this.walkers.push(q); return q }
  remove(a: Actor) { const i = this.walkers.indexOf(a as Walker); if (i >= 0) this.walkers.splice(i, 1); onRoad.delete(a as Walker); a.p.g.removeFromParent() }
  /** Somebody was run into: they stagger, or sit down on the road for a moment and get up again. */
  bump(a: Actor, v: number) { const q = a as Walker; if (q.down || a.p.sit || (q.by && q.by !== 'heat')) return; q.hard = v > 5; q.down = q.hard ? poseTime('fall') + .5 + poseTime('getUp') : poseTime('stumble') }
```

### src/game/corelab.ts

**Tempat:** (NEW, needed once Walker has the new fields) object literal `m.w ??= {...}`, around line 73: replace `y: m.p.g.position.y, stuck: 0 })`

```ts
y: m.p.g.position.y, stuck: 0, by: null, brave: .5 })
```

### index.html

**Tempat:** style, #fps (the money stands top right now): replace `#fps{position:fixed;right:18px;top:16px;opacity:.65;`

```ts
#fps{position:fixed;right:18px;bottom:20px;opacity:.65;
```

### index.html

**Tempat:** body: replace `<div id="fps"></div><div id="hint" class="hud"></div>` (Hud draws the hint line itself)

```ts
<div id="fps"></div>
```

### index.html

**Tempat:** #bar, help text: replace `WASD jalan, C lari kecil, Shift lari, Spasi lompat, mouse putar kamera, E naik mobil, N lebarkan peta, H sembunyikan menu`

```ts
WASD jalan, C lari kecil, Shift lari, Spasi lompat atau rem tangan, E pakai, Q menu lain, F klakson, Esc batal, N lebarkan peta, H sembunyikan menu
```

### src/main.ts

**Tempat:** imports, after `import { Minimap } from './game/minimap'`. (The older hook that replaced the ./vehicles import is DROPPED: that line stays as it is today.)

```ts
import { Bump, Rides } from './game/rides'
import { Qte } from './game/qte'
import { Cabins, cabinOf, warmCabins } from './game/cabin'
import { poseTime, strike } from './game/poses'
import { Heat } from './game/heat'
import { Hud } from './game/hud'
import { Life } from './game/life'
import { Stall, Trade, checkShop, frontOf, shopFromFront, stallAt, tradeOf } from './game/shops'
import { BLOCKED, Steps, Takeover, around, reach, shove, worth } from './game/takeover'
import { Bus, Now, Place, Ride, Spot } from './game/types'
```

### src/main.ts

**Tempat:** new line after `import { P2, Rng, clamp, inPoly, lerp, segDist, smooth, v3 } from './util'` (or below the last import)

```ts
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), IDLE = { f: 0, s: 0, run: false, jog: false }
```

### src/main.ts

**Tempat:** boot(): replace the two lines `  const bikes = ['#8f2620', ...` and `  groups.forEach((g, i) => ...` (CHANGED: keeps Fleet for the cars; Rides owns and draws the parked scooters)

```ts
  const land: Place = { h: roadY, collide: (p, q) => world.collide(p, q), road: (x, z) => world.road(x, z) }, bus = new Bus(), rides = new Rides(scene, land, bus, world.solids), qte = new Qte(() => snd.muted ? null : snd.c), fleet = Fleet.of(scene); for (const c of cars) fleet.addCar(c)
  rides.parkScooters(world.scooters.filter(s => !ahead(s)), 2026); for (const c of cars) rides.addCar(c, c === mine ? { owner: 'player', name: 'Mobil sendiri' } : {}); const homes = new Map(rides.all.map(q => [q, { x: q.x, z: q.z, a: q.heading } as Spot]))
```

### src/main.ts

**Tempat:** boot(): new lines after `await step('Memanggil warga'); const traffic = new Traffic(world, scene, new Rng(71)), crowd = new Crowd(world, scene, new Rng(40))` (CHANGED: foot)

```ts
  const shops: Stall[] = [], open = (s: Stall) => { if (checkShop(s, land, shops).ok) shops.push(s) } // a shop without a free way to its counter stays scenery
  for (const f of world.fronts) if (tradeOf(f.goods)) open(shopFromFront({ ...frontOf(f.a, f.b, f.set, f.kind), top: f.top }, f.goods, { name: f.name, place: land, others: shops })); const SELLS: Record<string, Trade> = { pot: 'bakso', ice: 'es', grill: 'nasi', corn: 'jagung', candy: 'oleh', fruit: 'buah', fry: 'gorengan', tea: 'jahe', glass: 'es' }; for (const c of world.carts) if (c.what && SELLS[c.what]) open(stallAt(c, tradeOf(c.name ?? '') ?? SELLS[c.what], { name: c.name, parasol: c.parasol, seats: c.seats, place: land, others: shops }))
  warmCabins(models); const cabins = new Cabins(5), rolling = traffic.movers.flatMap(m => (m.car ? [m.car] : [])), foot: Place = { h: roadY, road: land.road, collide: (p, r) => { const a = rides.block(p, r); return land.collide(p, r) || a } }, life = new Life(scene, foot, crowd, shops, bus, new Rng(5)); Heat.warm()
```

### src/main.ts

**Tempat:** boot(): new block after the line `me.onStep = ...; hero.onLand = ...` (CHANGED: dir/hid, block, foot, `got: aboard, hid`)

```ts
  // what the player can get into, and what comes of it
  const eo = v3(), ed = v3(), clear = (ax: number, az: number, bx: number, bz: number) => { for (let i = 0; i < 5; i++) if (!space.ready(ax + (bx - ax) * i / 4, az + (bz - az) * i / 4)) return null; const y = surface(ax, az) + 1.5; ed.set(bx - ax, surface(bx, bz) + 1.3 - y, bz - az); const D = ed.length(); return D < .5 || space.ray(eo.set(ax, y, az), ed.divideScalar(D), D) > D - .4 }
  const dir = v3(), hid = (x: number, z: number) => { const dx = x - cam.position.x, dz = z - cam.position.z, D = Math.hypot(dx, dz); cam.getWorldDirection(dir); return D > 9 && (dx * dir.x + dz * dir.z) / D < .4 }
  const block = (p: { x: number; z: number }, r: number) => { let hit = false; for (const m of traffic.movers) { const g = m.g.position; if (m.v < 3 && Math.abs(g.x - p.x) < 4 && Math.abs(g.z - p.z) < 4 && shove(p, r, traffic.rideOf(m))) hit = true } return hit }
  const heat = new Heat(foot, crowd, bus, new Rng(909), { drivers: traffic, block, clear, light: (x, z) => clamp(1.1 - Math.max(0, world.road(x, z).d) / 14) }), hud = new Hud(bus, cam); hud.money = 150000
  let driving: Ride | null = null, seated = 9, free = false, jog = false, busy: Ride | null = null, spill = 0, sat = false, aim: number | null = null; const others: Bump[] = [], hands = new Steps(hero), ctx: Now = { hour: sky.time, rain: 0, player: { x: pos.x, z: pos.z, heading: 0, speed: 0, ride: null, person: me } }
  /** Vehicles taken out of the traffic are cleared away once a few of them stand about, far from the player. */
  const tidy = () => { const q = rides.all.filter(o => !homes.has(o) && o !== driving); if (q.length < 7) return; const o = q.find(e => Math.hypot(e.x - pos.x, e.z - pos.z) > 90); if (!o) return; if (o.car) { cabinOf(o.car)?.close(); const i = cars.indexOf(o.car); if (i >= 0) cars.splice(i, 1) } rides.forget(o) }
  const aboard = (o: Ride) => { driving = o; if (o.car && !cars.includes(o.car)) { cars.push(o.car); const i = rolling.indexOf(o.car); if (i >= 0) rolling.splice(i, 1) } tidy(); seated = 0; busy = null; hero.hidden = !!o.car }, take = new Takeover({ scene, place: land, people: crowd, drivers: traffic, rides, cabins, bus, hero, door: () => snd.door(), got: aboard, hid })
  const POST: Spot = { x: 100, z: -65, a: -.64 } // free spot in front of the police post
  life.pose = strike; life.onStand = s => hero.put(s.x, s.z, s.a); life.onSay = (who, text) => bus.emit({ t: 'shout', who, text }); life.pay = p => hud.money >= p && ((hud.money -= p), true)
  rides.onSpill = (at, k) => { driving = null; hero.hidden = false; hero.put(at.x, at.z, at.a); spill = poseTime('fall') + .35 + poseTime('getUp'); rig.bump(1); snd.thud(k) }
  bus.on(e => {
    if (e.t === 'crime' && e.what === 'hit' && e.victim) crowd.bump(e.victim, Math.abs(driving?.speed ?? 0) + 2)
    if (e.t === 'crime' && e.what === 'alarm' && !e.ride?.driver) for (let i = 0; i < 3; i++) setTimeout(() => snd.horn(), i * 420)
    if (e.t === 'caught') { const b = heat.bill; hud.caught(b, () => { heat.reset(); hud.money = Math.max(0, hud.money - b.fine); sky.time += b.hours; const o = driving ?? b.ride, h = o && homes.get(o); if (driving) off(true); if (o && rides.all.includes(o)) { if (h) rides.put(o, h); else { if (o.car) { cabinOf(o.car)?.close(); const i = cars.indexOf(o.car); if (i >= 0) cars.splice(i, 1) } rides.forget(o) } } hero.put(POST.x, POST.z, POST.a); pos.x = POST.x; pos.z = POST.z; rig.yaw = POST.a + Math.PI; rig.snap() }) }
  })
```

### src/main.ts

**Tempat:** replace the line `  const toDev = () => { ...` (DEV-HAPUS)

```ts
  const toDev = () => { if (hero.busy) return; const q = dev.jump(pos.x, pos.z, driving ? driving.heading : me.heading); pos.x = q.x; pos.z = q.z; if (driving) rides.put(driving, q); else hero.put(q.x, q.z, q.a); rig.yaw = q.a + Math.PI; rig.snap() } // DEV-HAPUS
```

### src/main.ts

**Tempat:** the line starting with `  const used = new Set<Car>([mine]);`

```ts
(delete; driving, seated, free and jog are made in the block above)
```

### src/main.ts

**Tempat:** replace the one line starting with `  addEventListener('keydown', e => {` (it also holds keyup and blur)

```ts
  Object.assign(shots, { KeyQ: () => life.browse(), Escape: () => stop() }); const WALK = /^(Key[WASD]|Arrow)/
  addEventListener('keydown', e => { if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (hud.busy) return; shots[e.code]?.(); if (WALK.test(e.code) && !free) { if (hands.on) hands.stop(); if (!driving) take.cancel() } if (e.code === 'KeyE' && !free) use(); if (e.code === 'KeyF' && driving) snd.horn(); if (e.code === 'Space' && !driving && !free && !take.active && !qte.active && !life.busy && spill <= 0) hero.jump() }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
```

### src/main.ts

**Tempat:** replace the 6 lines starting with `  const nearest = (d: number) => {` (that line and the whole function enter() below it) (CHANGED: see(), borrow())

```ts
  /* ---- what E does here, decided in one place, so the line on the screen never lies ---- */
  type Offer = { k: '' | 'life' | 'jack' | 'ride' | 'off'; r: Ride | null }; const offer: Offer = { k: '', r: null }
  const see = () => {
    offer.k = ''; offer.r = null; if (take.active || qte.active || hands.on || hero.busy || hud.busy || heat.held || spill > 0) return offer; if (driving) { offer.k = 'off'; offer.r = driving; return offer } if (life.busy) { offer.k = 'life'; return offer }
    const a = me.heading, n = life.near(), h = !!n || life.hint().length > 0; let best = h ? (n ? worth(pos, a, n.s.keeper, .5) : .9) : 9; if (h) offer.k = 'life'
    const p = rides.nearest(pos.x, pos.z, 1.5, a); if (p) { const w = worth(pos, a, p, reach(p, pos.x, pos.z)); if (w < best) { best = w; offer.k = 'ride'; offer.r = p } }
    for (const j of traffic.near(pos.x, pos.z, 2.1)) if (j.speed < 2.6) { const w = worth(pos, a, j, reach(j, pos.x, pos.z)); if (w < best) { best = w; offer.k = 'jack'; offer.r = j } } return offer
  }
  const hint = () => { if (free) { hud.hint(); return } const o = see(), q = o.r; if (o.k === 'off') hud.hint('', `${Math.round(Math.abs(q!.speed) * 3.6)} km/jam`, 'E', 'turun', 'F', 'klakson'); else if (o.k === 'jack') hud.hint('E', `rebut ${q!.name}`); else if (o.k === 'ride') hud.hint('E', rides.locked(q!) ? `"pinjam" ${q!.name}` : `naik ${q!.name}`); else if (o.k === 'life') hud.hint(...life.hint()); else if (take.step === 'walk' || hands.on) hud.hint('Esc', 'batal'); else hud.hint() }
  const off = (force = false) => { const o = driving; if (!o) return; const s = rides.dismount(o, force); if (!s) { hud.note('Berhenti dulu, baru turun.'); return } driving = null; if (o.car) { cabins.alight(); if (!force) hero.leave({ x: o.x, z: o.z, heading: o.heading, w: o.car.m.spec.W, seatZ: .1, free: p => !world.collide({ x: p.x, z: p.z }, .3) }); snd.door() } hero.hidden = false; if (!o.car || force) hero.put(s.x, s.z, s.a) }
  /** Up to a parked vehicle, the mini game if it is not ours, and on. */
  const borrow = (o: Ride, other: 0 | 1 | -1 = 0) => {
    busy = o; const s = Math.sin(o.heading), c = Math.cos(o.heading), side: 1 | -1 = other || (o.car ? -1 : (pos.x - o.x) * c - (pos.z - o.z) * s > 0 ? 1 : -1), go = () => { if (o.car) hero.board({ x: o.x, z: o.z, heading: o.heading, w: o.car.m.spec.W, seatZ: .1 }, () => { rides.mount(o, me); cabins.board(o.car!, me); snd.door(); aboard(o) }); else { rides.mount(o, me); aboard(o) } }
    hands.go(around(o, pos, side, o.car ? .42 : .3, o.car ? .1 : 0), o.heading - side * Math.PI / 2, ok => { if (!ok) { busy = null; if (hands.blocked) { if (!other && !o.car) borrow(o, side > 0 ? -1 : 1); else hud.note(BLOCKED) } return } if (!rides.locked(o)) return go(); heat.fiddle = o; void rides.unlock(o, qte).then(won => { heat.fiddle = null; if (won && !heat.held && !driving) go(); else busy = null }) })
  }
  const use = () => { if (take.active) { take.press(); return } const o = see(); snd.start(); if (o.k === 'off') off(); else if (o.k === 'jack') take.start(o.r!); else if (o.k === 'ride') borrow(o.r!); else if (o.k === 'life') { const t = life.use(); if (t) hud.note(t) } }
  const stop = () => { take.cancel(); hands.stop(); if (life.busy) life.quit() }
```

### src/main.ts

**Tempat:** replace the line starting with `  let fixed: null | {` (others is made earlier now)

```ts
  let fixed: null | { p: number[]; t: number[] } = null, fps = 60, uiT = 0, spot = '', spotT = 0; const look = v3(), head = v3()
```

### src/main.ts

**Tempat:** replace the 10 lines starting with `  function bodies() {` (bodies() and the whole function drive(...) below it)

```ts
  function bodies() {
    others.length = 0; if (hero.state !== 'door' && !driving) rides.bodies(pos.x, pos.z, 5, others)
    for (const m of traffic.movers) { const g = m.g.position; if (Math.abs(g.x - pos.x) > 9 || Math.abs(g.z - pos.z) > 9) continue; const a = m.heading, hw = m.car ? m.car.m.spec.W / 2 : .34, hl = m.car ? m.car.m.spec.L / 2 : .95; for (let i = -1; i < 2; i++) others.push({ x: g.x + Math.sin(a) * i * (hl - hw), z: g.z + Math.cos(a) * i * (hl - hw), r: hw }) }
    for (const q of crowd.walkers) if (Math.abs(q.x - pos.x) < 6 && Math.abs(q.z - pos.z) < 6) others.push({ x: q.x, z: q.z, r: q.by === 'jack' ? .05 : q.down ? (driving ? .3 : .05) : .22, soft: true, who: q })
  }
```

### src/main.ts

**Tempat:** tick(): replace its first 4 lines, from `    const f = +(keys.has('KeyW')...` to `traffic.obstacles.length = 0; ... patches()`

```ts
    const ok = !heat.held && !hud.busy && !free, f0 = +(keys.has('KeyW') || keys.has('ArrowUp')) - +(keys.has('KeyS') || keys.has('ArrowDown')), s0 = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')), f = ok || free ? f0 : 0, s = ok || free ? s0 : 0, run = keys.has('ShiftLeft') || keys.has('ShiftRight'), D = heat.drag; wind.value = now; bodies(); seated += dt
    if (spill > 0) { spill -= dt; me.speed = 0; hero.update(dt, IDLE, rig.yaw, []); strike(me, spill <= 0 ? '' : spill > poseTime('getUp') ? 'fall' : 'getUp', dt); take.update(dt) }
    else if (take.update(dt)) { /* it moves the player */ } else if (driving) { rides.drive(driving, free ? { f: 0, s: 0, brake: true } : { f: f * (1 - D), s, brake: !ok || keys.has('Space') }, dt, others); const x = rides.fx; if (x.hit > .05 || x.bump > .25) snd.thud(Math.max(x.hit, x.bump * .5)) }
    else if (hands.on) hands.update(dt); else if (life.busy) { // inside a shop there is only room for the camera on the street side
      hero.x = life.seat.x; hero.z = life.seat.z; if (!sat) { sat = true; aim = shops.find(q => q.front && Math.hypot(q.front.x - hero.x, q.front.z - hero.z) < 4.4)?.front?.a ?? null } if (aim !== null) { const e = wrap(aim + .45 - rig.yaw); rig.turn(-e * Math.min(1, dt * 5), 0); if (Math.abs(e) < .05) aim = null }
    } else { sat = false; const still = qte.active || free; me.lookYaw = hero.busy || still ? null : rig.yaw + Math.PI; me.lookPitch = rig.pitch - .15; hero.update(dt, still ? IDLE : { f, s, run: run && D < .2, jog: (jog || run) && D < .45 }, rig.yaw, others); strike(me, qte.active ? 'crouchWork' : '', dt) }
    { const o = driving as Ride | null, q = ctx.player; pos.x = o ? o.x : hero.x; pos.z = o ? o.z : hero.z; q.x = pos.x; q.z = pos.z; q.ride = o; q.heading = o ? o.heading : me.heading; q.speed = o ? o.speed : hero.speed; ctx.hour = ((sky.time % 24) + 24) % 24; ctx.rain = sky.rain }
    traffic.obstacles = rides.obstacles(); for (const q of crowd.walkers) if ((q.by || q.down) && Math.abs(q.x - pos.x) < 60 && Math.abs(q.z - pos.z) < 60 && world.road(q.x, q.z).d < 1) traffic.obstacles.push({ x: q.x, z: q.z, r: .25, soft: true })
    { const q = { x: pos.x, z: pos.z, r: driving ? 1.3 : .35 }; traffic.update(dt, q); heat.update(dt, ctx); crowd.update(dt, q); life.update(dt, ctx); heat.gesture(dt) }
    qte.update(dt, busy ? Math.hypot(busy.x - pos.x, busy.z - pos.z) - 1 : 0); cabins.update(dt, rolling, cars, pos, { night: sky.night, rain: sky.rain, player: driving ? null : pos }); rides.update(dt, { rain: sky.rain, player: pos }); patches()
```

### src/main.ts

**Tempat:** tick(): replace the line starting with `    const y = driving ? driving.g.position.y : hero.y,` (it sets head)

```ts
    const o = driving as Ride | null, V = rides.view, y = o ? o.g.position.y : hero.y, sp = o ? Math.abs(o.speed) : hero.speed; head.set(pos.x, y + (o ? V.height : 1.5 - (spill > 0 ? .75 : hero.state === 'stagger' || life.busy || qte.active ? .35 : 0)), pos.z); if (o) { head.x += Math.sin(o.heading) * V.ahead; head.z += Math.cos(o.heading) * V.ahead }
```

### src/main.ts

**Tempat:** tick(): replace the line starting with `    else if (driving) rig.follow(dt, head, rig.dist + 2.6,`

```ts
    else if (o) { rig.follow(dt, head, rig.dist - 4.1 + V.dist + V.ahead, { fov: V.fov, behind: (sp > 2 || seated < 1.6) && !drag ? o.heading + (o.speed > -1 ? 0 : Math.PI) : null, speed: seated < 1.6 ? Math.max(sp, 5) : sp, pull: seated < 1.6 ? 2.8 : 1.9, side: 0, round: true }); cam.rotateZ(V.roll) }
```

### src/main.ts

**Tempat:** tick(), snd.update: replace `car: !!driving, throttle: driving ? Math.max(0, f) : 0, area })`

```ts
car: !!driving, throttle: driving ? rides.fx.throttle : 0, area }); cam.updateMatrixWorld(); hud.update(dt, heat)
```

### src/main.ts

**Tempat:** tick(): replace `mini.pins = driving === mine ? []`

```ts
mini.pins = o?.car === mine ? []
```

### src/main.ts

**Tempat:** tick(): replace `    if ((uiT -= dt) < 0) {`

```ts
    hint(); if ((uiT -= dt) < 0) {
```

### src/main.ts

**Tempat:** tick(), slow part: delete `$('#hint').textContent = driving ? ... : hero.state !== 'door' && nearest(3.4) ? 'E naik mobil' : ''; ` and keep the `$('#fps')...` after it

```ts
(delete; hint() draws the line now)
```

### src/main.ts

**Tempat:** window.__g (CHANGED, it holds fleet now): replace `__g: { world, sky, fleet, me,`, and at its end `rig.snap() }, enter } })`

```ts
__g: { rides, bus, qte, heat, hud, life, cabins, take, shops, use, off, keysDown: keys, world, sky, fleet, me,
// and at the end:
rig.snap() }, enter: use } })
```

## checked

- Method: my own headless Chrome (1280x800), driven with key events and the page's step helper, plus many screenshots. Final tsc --noEmit on the project: clean. No console error or exception in any run. Both my browsers are closed; the dev server on 5199 still answers.
- SCOOTER: 12 m/s after 4 s, 15.3 m/s after 5.9 s. Braking from 15.25 m/s takes 1.83 s and 13.7 m. It leans 38 to 40 degrees in fast bends. The camera follows the turn 8 to 19 degrees late and barely tilts. It feels heavy but quick.
- PARKED VEHICLES: all 20 can be taken (13 scooters, your own one, 6 cars), tried from 4 sides each. Where one side failed, a neighbouring vehicle was simply closer. It takes 2.7 to 8.1 s including 4 or 5 hits in the mini game. The mini game is clear at first sight.
- FIXED, taking vehicles: a slowly passing angkot could steal the E key from the scooter beside you. The walk to a scooter in a narrow gap ended silently; it now tries the other side, then says so. You could stand inside parked scooters (21 of 48 walks before, 0 after).
- PEOPLE IN CARS: easy to see from the pavement by day (11:13) and by night (20:24).
- TAKEOVER looks physical: walk, door, tug, the driver is dragged out and falls, you get in. About 5 to 6 s for a car, 3.3 s for a scooter. FIXED: car lines shouted at scooters, and a speech bubble left over the empty seat. Angkot passengers used to vanish; now they get out on the kerb side. Pulled-out drivers used to stay forever (46 people grew to 57); now the number stays at 46 or 47.
- NEIGHBOURS, the biggest fault: in the full square almost nobody came, and chasers ran on the spot against a hedge. Now they find a way round, and diners, queueing customers and up to 2 keepers join in. A ring of 3 to 5 people forms on different sides while others film, point, phone or run away. Keepers went back to work after about 6 s in the case I followed.
- ESCAPE, final tuning, with my key-driven test rider: standing still on the stolen scooter = caught 6 of 6 (after 5 to 11 s). Circling the blocks from the shop row = escaped 4 of 10 (5 of 10 one version earlier). Hiding in the car park = 0 of 6. Lane behind the shops = 1 of 13.
- NIGHT: at 02:30 all 6 test thefts stayed at heat 0. At 23:30 three of six stayed at 0 and the others reached level 1 or 2. At noon and 20:00 the shop row reached level 2 or 3 every time, while the two scooters away from the square stayed at 0. FIXED for this: most people now go home at night (39 outside at 16:24, 2 at 23:30), and closed shops no longer have invisible witnesses.
- POLICE, never watched before: with level 3 forced, 2 or 3 officers arrive and hold you, by day (14:04) and by night (21:04). The letter shows the fine and is readable.
- SHOPS, 10 simulated minutes from 11:00 with one fixed player position: 108 served, 13 turned away, 0 gave up, 0 forced, 0 stuck. Nobody floated. The takeover clean-up, the passenger change and the new start page tip came after this run.
- FIXED, walking through things: people walked through parked and waiting cars. If you block a counter with a car, its customers now leave and nobody stands inside the car.
- RANDOM PLAYER: 6 seeds on the last or second last version, 40 simulated minutes, no crash and nothing stuck.
- TEXT: all lines I read are natural Indonesian with some East Javanese. I changed the start page tip from the lane to 'jangan berhenti. Muter terus sampai mereka capek.', because that is what works.
- ARENA SPEED: fps display 46 to 48 while the graphics chip was shared with other programs. 321 to 346 draw calls, 397k to 440k triangles. Step + draw + reading one pixel: median 31.5 ms, best 21.1, worst 125.5; the CPU part about 4 ms. A steady 60 fps is not shown.
- HOOKS re-tested on a scratch copy of today's town (source files as of about 07:20): every anchor matched, type-check clean, no console errors. Worked there: own car, parked scooter, angkot and scooter takeover, food and seat, arrest, 90 customers served, no invalid positions.
- TOWN SPEED at 4 places, with hooks against today: 24.7/25.1/28.7/28.0 ms against 24.8/27.7/26.8/23.6 ms, with 10 to 78 more draw calls. Loading as an equal bundle: 5.6 to 7.0 s with hooks, 6.3 to 7.8 s without, so no measurable cost.

## open

- Escape rates come from a clumsy test rider that sometimes clips a lamp post or the wall at the lane corner, and from 6 to 13 rides per route. A person should do better. The lane is passable but hard; a human should play it before more tuning.
- Hiding in the car park never worked (0 of 6). Going out of sight helps less than simply outrunning people.
- If you are caught at the very start of the shop row, it is often within 3 to 8 s. Fair for the full square, but it may feel harsh to a new player.
- Police were only seen with the level forced; I never reached level 4 by normal play.
- In 10 minutes the watcher still counted 21 short moments of walking on the spot, 14 overlaps of two people (mostly guests passing people who stand and talk) and 1 stroller inside a car driving at 6 m/s.
- Customers can appear or vanish in plain view 50 to 66 m away along the street. Closer than that I found none.
- Traffic queues for as long as you stand in the junction.
- The quieter night exists only in the arena. The town's Crowd keeps its own numbers, so careful theft at night there is untested. Ordinary town strollers can still walk through vehicles that were moved; only shop guests and chasers are stopped.
- In the town, Rides draws the parked scooters itself instead of the new Fleet, which costs some draw calls (up to 78 more). At the shops the frame was 4.4 ms slower. Letting Fleet draw them would be the next step.
- The hooks match the files of about 07:20 only. Other people are still editing: match the quoted text, not line numbers. I did not check how these hooks fit with police.ts, chase.ts, physics.ts, state.ts or mission.ts, which may do the same jobs a second time.
- Not re-checked, from the colleague's report: the police building is not clearly in view from the release spot (100, -65), and vehicles taken out of the town traffic are not replaced. Sound was only checked for errors, not listened to.
