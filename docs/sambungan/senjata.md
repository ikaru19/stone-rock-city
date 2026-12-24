# Sambungan senjata

Dari laporan penguji terakhir. Ini klaim agent, cocokkan dengan kode sebelum dipakai.

## Keputusan Claude
- Tangkis dan bidik: klik kanan, atau tombol Z untuk trackpad. C tetap lari kecil. fight.html masih memakai C dan Z.
- Angka rumah sakit ikut TUNE.hospital di state.ts, bukan angka di combat.ts, supaya cuma ada satu sumber.

## Dilihat Claude waktu mencoba
- Orang yang lewat dekat kamera bisa menutupi pemain waktu berantem. Buat orang di antara kamera dan pemain menyingkir atau tembus pandang.

## Cara pakai

TEST RING http://localhost:5199/fight.html. window.__f: step(sec, each?, show=true), run(), state(), view([x,y,z],[x,y,z]) or view(null), give(weaponId), start('tenang'|'panas'|'satu'|'tiga'|'ulang'), time(hour), put(x,z,a), areas(bool), slow(bool), probe(weapon,combo,heavy,d), reachOf(weapon,combo,heavy), strip([[weapon,combo,heavy,d],...]), bot(sec,skill,until?). Objects: combat, pistol, view3, folk, orang, pad, hero, rig, keys, sync, papan, botol, lapak, vantage, sky, snd, scene, cam, renderer, space, yard, draw. Weapon ids: fists knife golok bat beam pipe wrench broom helmet sandal pistol.

combat.ts: new Combat(place, people, bus, ray, rng, help); `people` is now public readonly, same signature. help (all optional): free, stall, rides, calm, friend, pocket, posts. Callbacks: onTrouble(kind,x,z,loud), onNoise(name,x,z,k), onJolt(k), onMoney(n), onBeaten({hours,fee,share}), onMedic(a), onHit(f,q|null,pain,shock,x,z) (blows only; bullets go through combat.shot, not onHit), onDent, onSnap. Calls: give(id,wear,rounds), hold(id), lay(id,x,z,wear,n), closest(p,r), stoop(), provoke(a), forget(a), has(a), recover(body), reset(), armed, lock, aiming, still, fit, reachOf(f). New: Fighter.crowd (how many are after this one), RULE.air, RULE.awe.
Pad: new Pad(el) listens itself; new Pad() is fed by pad.read(keys).
NEW class Vantage (camera help in a fight): new Vantage(combat, place, ray); vantage.update(dt, rig, on) every frame directly before Rig.follow; vantage.tense 0..1 for camera distance and side. It only turns when the view is bad, at most 2.1 rad/s, and the mouse wins for 0.7 s.
pistol.ts: new Pistol(combat, place, people, ray, rng, scene); aim, turn, spread, load(n), SHOULDER {dist 1.75, side .52, height .1, fov -11}; onBullet(from,to,dir,body) => true means the host dealt with it.
fightposes.ts: new FightView(combat, scene, {lying?, worn?}): update(dt,eye,dir), get(person), clear(), on(person,event), muzzle (pistol.muzzle = view.muzzle).

FRAME ORDER for a host: pad.read(keys) > pad.move(f,s,rig.yaw) > combat.update(dt,now,pad) > state.tie(combat) > move the player (combat.drive.own ? copy x,z,heading,v : hero.update) > pistol.update, rig.pitch -= turn.up, rig.yaw += turn.left > Person.update of all > view.update(dt,cam.position,dir) > vantage.update(dt,rig,on) > rig.follow > picture > pad.clear().

## Yang harus diubah di berkas lain

### (all of them, ready to apply)

**Tempat:** scripts in /private/tmp/claude-501/s/329762847992/scratchpad/fight/hooks-final/ : patch_base.py (heat, life, audio), patch_host.py (arena, traffic), patch_town.py (main), patch_people.py (people), patch_corelab.py (corelab)

```ts
Each script looks for its anchor, stops unless it is found exactly once, and replaces it in hook/src/ (a private copy). For the project, copy the scripts and change the prefix 'hook/src/' (variable B in patch_base.py, function run() in patch_host.py which patch_town.py uses too, first line of the other two). Order: base, host, town, people, corelab. At the end of my run all five were applied from scratch to a fresh copy of the project and `npx tsc --noEmit` gave exit 0. They were never run in a browser. The same code follows below, file by file; the scratchpad may be cleared.
```

### KEYS (decision, no code)

**Tempat:** arena.ts, main.ts, keys.ts

```ts
Collisions with the present test keys: R was rain, now reload (rain stays on the button in the bar). 1-4 were time of day, now weapon slots of vitals.ts (time stays on the buttons). Q in the arena was life.browse(), now next weapon; browse moves to T. C is jog in main.ts and keys.ts: the task said hold C to guard, keys.ts already chose Z for guard, so the hooks use Z and leave C as jog (fight.html accepts C and Z). F is horn only while driving and strikes on foot. Space jumps, but dodges while guarding. T is toDev() in main.ts and 'choose' in keys.ts, V is free camera in main.ts and 'snack' in keys.ts, M is mute in both hosts and the map in keys.ts: move those three test keys into the dev menu when keys.ts takes over completely.
```

### src/people.ts (NEW)

**Tempat:** replace `this.vis = lerp(this.vis, need, 1 - Math.exp(-dt * (need > this.vis ? 60 : 26))); H0.y -= clamp(Math.max(this.vis, need * .85), 0, .42)`

```ts
const sag = dt * (this.speed > .3 ? 7 : 2); this.vis += clamp(lerp(this.vis, need, 1 - Math.exp(-dt * (need > this.vis ? 60 : 26))) - this.vis, -sag, sag); H0.y -= clamp(this.vis, 0, .42)

Why: somebody who is pushed sideways or backwards plants a foot almost 1 m away and the hip drops up to 0.43 m in a single frame. Node test with standing people pushed from changing sides, 60 person-minutes: 261 jumps over 12 cm before, 0 after. Ordinary walking 0 before and after. On steps up to 32 cm, frames with a planted foot more than 3 cm short: 0.02 % before, 0.03 % after. NOT looked at in a browser.
```

### src/game/corelab.ts (NEW, only needed together with the traffic.ts hook)

**Tempat:** the Walker literal in `m.w ??= {...}`: replace `y: m.p.g.position.y, stuck: 0 }`

```ts
y: m.p.g.position.y, stuck: 0, by: null, brave: .5 }
```

### src/audio.ts

**Tempat:** directly before `  horn() {`

```ts
  /** Names from combat.ts, k = 0..1. */
  fight(n: string, k: number) {
    if (!this.c) return; const P = (f: number, q: number, l: number, v: number, t: BiquadFilterType = 'bandpass', w = 0) => this.puff(f, q, l, v * (.4 + k * .6), t, w), T = (a: number, b: number, l: number, v: number, t: OscillatorType = 'triangle', w = 0) => this.tone(a, b, l, v * (.4 + k * .6), t, w, 0, 0)
    switch (n) {
      case 'swish': P(900 + k * 500, 1.4, .16, .06); break
      case 'punch': T(150, 55, .1, .16); P(700, .8, .07, .16); break
      case 'thump': T(115, 40, .15, .2); P(380, .7, .12, .16); break
      case 'slap': P(2300, .9, .05, .34); P(900, .8, .09, .2); break
      case 'clang': T(610, 590, .3, .06, 'square'); T(1630, 1600, .42, .05, 'sine'); P(2600, 1.5, .05, .12); break
      case 'crack': P(1500, .8, .05, .24); P(700, 1, .1, .14, 'bandpass', .025); break
      case 'snap': P(1900, .7, .06, .34); P(1100, .8, .12, .22, 'bandpass', .05); T(210, 70, .16, .12); break
      case 'block': P(520, .8, .08, .16); T(170, 80, .07, .08); break
      case 'fall': T(90, 34, .2, .2); P(300, .6, .2, .14); break
      case 'draw': case 'pick': P(1700, .9, .11, .05); break
      case 'reload': P(2400, 3, .04, .14); P(1700, 3, .05, .16, 'bandpass', .75); P(2100, 3, .05, .18, 'bandpass', 1.4); break
      case 'empty': P(2900, 4, .03, .16); break
      case 'shell': T(3900, 3600, .06, .03, 'sine'); T(4300, 4000, .05, .02, 'sine', .11); break
      case 'chip': P(1800, .7, .1, .12); break
      case 'shot': P(900, .4, .09, 1.1, 'lowpass'); P(3200, .5, .05, .7); T(170, 40, .16, .5); P(420, .5, .9, .22, 'lowpass', .04); P(260, .5, 1.6, .1, 'lowpass', .3) // the echo comes back from the hills
    }
  }
```

### src/game/heat.ts

**Tempat:** 1) in `Help`, before `  /** 0 dark, 1 lit: street lamps`. 2) before `  /** The host calls this before it removes somebody we may be steering. */`. 3) in the reaction: replace `+ (m.owner ? .5 : 0); let pack = 0`

```ts
1)   /** 0..1, how frightening the thing in the player's hand is */ fear?(): number

2)   /** From combat.ts. A brawl gets looks, somebody on the ground gets shouts, and a shot skips the talking: the post heard it too. */
  trouble(kind: 'brawl' | 'armed' | 'shot' | 'down', x: number, z: number, loud: number) {
    const P = this.P; if (!P || this.held || hypot(P.x - x, P.z - z) > loud + 12) return
    this.on({ t: 'crime', what: 'hit', x, z }); if (kind === 'brawl') return
    this.spotted(); this.raise(kind === 'armed' ? 1 : kind === 'down' ? 2 : 3); if (kind === 'shot') this.cops = min(this.level < 4 && this.cops > this.t ? this.cops : 1e9, this.t + 6)
  }
  /** Officers do not get drawn into a fist fight: combat.ts may not steer them. */
  isCop(a: Actor) { return this.of.get(a)?.cop ?? false }

3) + (m.owner ? .5 : 0) - (this.help.fear?.() ?? 0) * .7; let pack = 0

Result: 'armed' raises to level 1, 'down' to 2, 'shot' to 3 at once with police on the way 6 s later. When police.ts is wired, also call police.trouble(k, x, z, loud) in combat.onTrouble; it has the same signature.
```

### src/game/life.ts

**Tempat:** 1) the job type line ending in `| 'close' | 'home'`. 2) `if (k.job === 'off') { if (k.a.p.g.visible) k.a.p.g.visible = false; return } k.t += dt;`. 3) before `  /** Lets go of a brave customer,`

```ts
1) | 'close' | 'home' | 'lent'

2) if (k.job === 'off') { if (k.a.p.g.visible) k.a.p.g.visible = false; return } if (k.job === 'lent') { if (k.a.by === null && this.people.take(k.a, ME)) { k.a.p.reset(); this.post(d) } return } k.t += dt;

3)   /** A fight needs this person: customers leave the line, a keeper leaves the counter and comes back when it is over. False on a seat, or when the shop is shut. */
  letGo(a: Actor): boolean {
    const g = this.guests.find(q => q.a === a && q.step !== 'gone'); if (g) { if (g.me || g.low > 0) return false; this.lend(g); return a.by === null }
    const d = this.desks.find(q => q.k?.a === a), k = d?.k; if (!d?.awake || !k || (k.job !== 'work' && k.job !== 'look' && k.job !== 'duck' && k.job !== 'out' && k.job !== 'in')) return false; if (a.p.acting) a.p.do('', 1, .1); k.act(''); k.yaw = null; k.chat = null; k.job = 'lent'; d.phase = 0; this.rest(a.p); this.people.give(a); return true
  }
  /** The stall this person keeps. */
  stallOf(a: Actor): XZ | null { return this.desks.find(d => d.awake && d.k?.a === a)?.s.keeper ?? null }
```

### src/game/arena.ts (1: setup)

**Tempat:** a) after the import from './shops'. b) replace `clamp(1.15 - d / 9) } }), hud = new Hud(bus, cam); hud.money = 150000; Heat.warm()`. c) replace `life.pay = p => hud.money >= p && ((hud.money -= p), true)`. d) in 'caught' replace `heat.reset(); hud.money = max(0, hud.money - b.fine); sky.time += b.hours; const r`

```ts
a) import { ARSENAL, Combat, Pad, Vantage } from './combat'
import { Pistol, SHOULDER } from './pistol'
import { FightView } from './fightposes'
import { Keys } from './keys'
import { State } from './state'
import { Vitals } from './vitals'

b) clamp(1.15 - d / 9) }, fear: () => ARSENAL[combat.me.hand].fear }), hud = new Hud(bus, cam); hud.money = 150000; Heat.warm()
  const table = new Keys(), pad = new Pad(), state = new State(), vitals = new Vitals(state, table), feel = (o: THREE.Vector3, d: THREE.Vector3, m: number) => space.ray(o, d, m), gaze = v3(); state.d.money = hud.money
  const combat: Combat = new Combat(G, folk, bus, feel, new Rng(77), { free: a => { if (a.by === 'heat') { if (heat.isCop(a)) return false; heat.lose(a); folk.give(a) } else if (a.by) life.letGo(a); return a.by === null }, stall: a => life.stallOf(a), rides: (x, z, r) => rides.all.filter(q => hypot(q.x - x, q.z - z) < r) }), pistol = new Pistol(combat, G, folk, feel, new Rng(78), scene), brawl = new FightView(combat, scene, { lying: true, worn: true }), vantage = new Vantage(combat, G, feel); pistol.muzzle = brawl.muzzle
  combat.onTrouble = (k, x, z, loud) => heat.trouble(k, x, z, loud); combat.onJolt = k => rig.bump(k * .8); combat.onMoney = n => state.earn(n, 'nemu'); combat.onBeaten = b => state.knockOut(b)
  combat.onNoise = (n, x, z, k) => { const R = n === 'shot' ? 110 : 26, d = hypot(x - cam.position.x, z - cam.position.z); if (d < R * 1.1) snd.fight(n, k * clamp(1.15 - d / R)) }
  state.on(c => { if (c.t === 'money') hud.money = c.v; else if (c.t === 'time') sky.time += c.skipped; else if (c.t === 'wake') { if (driving) off(true); heat.reset(); combat.recover(state.d.health / 100); brawl.clear(); hero.put(POST.x, POST.z, POST.a); pos.x = POST.x; pos.z = POST.z; rig.yaw = POST.a + PI; rig.snap() } })
  for (const [id, x, z] of [['bat', -9.8, 8.6], ['broom', -8.6, 9.6], ['wrench', -5.2, 9.2]] as const) combat.lay(id, x, z)

c) life.pay = p => state.pay(p, 'belanja')

d) heat.reset(); combat.recover(); brawl.clear(); state.pay(min(state.d.money, b.fine), 'denda'); sky.time += b.hours; const r

With pickups.ts in the arena: new Pickups(scene, G, state, bus, rng, [], combat.loose), leave out `lying: true`, and call `if (pad.pick && pickups.press()) pad.pick = false` before combat.update.
```

### src/game/arena.ts (2: keys)

**Tempat:** a) `if (hud.busy) return; shots[e.code]?.();`. b) `!life.busy && spill <= 0) hero.jump() })`. c) `const el = renderer.domElement; let drag`. d) end of hint(): `else if (take.step === 'walk' || hands.on) hud.hint('Esc', 'batal'); else hud.hint() }`

```ts
a) if (hud.busy) return; if (e.code === 'KeyT') life.browse(); if (!/^(Digit\d|KeyR|KeyQ)$/.test(e.code)) shots[e.code]?.();

b) !life.busy && spill <= 0 && table.where === 'foot' && !combat.drive.own) hero.jump() })

c) const el = renderer.domElement; table.listen(el); table.on('guard', () => { if (table.where === 'foot') table.where = 'aim' }); let drag

d) else if (take.step === 'walk' || hands.on) hud.hint('Esc', 'batal'); else { const l = combat.closest(hero, 1.5); if (l && combat.me.act === 'free') hud.hint('G', l.id === 'money' ? 'ambil uang receh' : `ambil ${ARSENAL[l.id].name.toLowerCase()}`); else if (combat.me.hand === 'pistol' && !combat.ammo.in && combat.ammo.spare) hud.hint('R', 'isi peluru'); else hud.hint() } }
```

### src/game/arena.ts (3: every frame)

**Tempat:** in tick(): a) `D = heat.drag; bodies(); seated += dt` + line break. b) before `    else { sat = false; const still = qte.active; me.lookYaw`. c) before `    loop.clear(); for (const o of rides.obstacles())`. d) `folk.draw(dt); heat.gesture(dt);`

```ts
a) D = heat.drag; bodies(); seated += dt
    const fists = free && !driving && spill <= 0 && !take.active && !hands.on && !life.busy && !qte.active && !vitals.busy, M = combat.drive; table.where = driving ? 'drive' : fists && (table.held('guard') || pistol.aim > .1) ? 'aim' : 'foot'; pad.on = fists && !hero.busy && hero.state !== 'air' && hero.state !== 'crouch'; pad.read(table); pad.move(pad.on ? f : 0, pad.on ? s : 0, rig.yaw); combat.update(dt, now, pad); state.tie(combat)

b)     else if (M.own) { sat = false; hero.x = M.x; hero.z = M.z; hero.y = Person.ground!(M.x, M.z, hero.y); me.heading = M.heading; me.g.position.set(hero.x, hero.y, hero.z); me.g.rotation.y = M.heading; hero.speed = max(0, combat.me.vx * sin(M.heading) + combat.me.vz * cos(M.heading)); me.speed = M.v; me.lookYaw = null; me.update(dt); strike(me, '', dt) }

c)     cam.getWorldDirection(gaze); pistol.update(dt, pad, cam.position, gaze); rig.pitch -= pistol.turn.up; rig.yaw += pistol.turn.left; state.update(dt, now, hero.y)

d) folk.draw(dt); heat.gesture(dt); brawl.update(dt, cam.position, gaze);
```

### src/game/arena.ts (4: camera and display)

**Tempat:** a) `fov = 57, sat = false,`. b) `const V = rides.view, r = driving as Ride | null,`. c) in head.set `hero.state === 'stagger' || qte.active ? .35 : 0)), pos.z);`. d) the last `else rig.follow(dt, head, rig.dist, { behind: f || s ? me.heading : null, speed: hero.speed, pull: f < 0 && !s ? 0 : .75, side: .3 })`. e) `fov = lerp(fov, 57 + (r ? V.fov : smooth(3.8, 6.5, sp) * 5), 1 - Math.exp(-dt * 3)); if (abs(cam.fov - fov) > .02) { cam.fov = fov;`. f) `cam.updateMatrixWorld(); hud.update(dt, heat)`. g) `state: () => ({ t: T,`

```ts
a) fov = 57, low = 0, sat = false,

b) const lens = smooth(0, 1, pistol.aim), V = rides.view, r = driving as Ride | null,

c) hero.state === 'stagger' || qte.active ? .35 : 0) - (low = lerp(low, combat.me.act === 'fall' || combat.me.act === 'lie' ? .95 : combat.me.act === 'rise' ? .4 : 0, 1 - Math.exp(-dt * 5))) + SHOULDER.height * lens), pos.z);

d) (CHANGED: camera help) else { vantage.update(dt, rig, fists && combat.me.hand !== 'pistol'); const tense = M.own || !!combat.lock, wide = vantage.tense; rig.follow(dt, head, lerp(rig.dist + wide * .25, SHOULDER.dist, lens), { behind: (f || s) && !tense ? me.heading : null, speed: hero.speed, pull: f < 0 && !s ? 0 : .75, side: lerp(lerp(.3, .5, wide), SHOULDER.side, lens) }) }

e) fov = lerp(fov, 57 + (r ? V.fov : smooth(3.8, 6.5, sp) * 5), 1 - Math.exp(-dt * 3)); const zoom = fov + SHOULDER.fov * lens; if (abs(cam.fov - zoom) > .02) { cam.fov = zoom;

f) cam.updateMatrixWorld(); hud.update(dt, heat); vitals.update(dt, rig.yaw + PI, r ? 'ride' : lens > .3 ? 'aim' : combat.lock || combat.still < 6 ? 'fight' : 'foot'); pad.clear(); table.flush()

g) combat, pistol, brawl, keysTable: table, you: state, vitals, state: () => ({ t: T,

Camera values: in a fight 0.25 m further back and side 0.5; aiming distance 1.75, side 0.52, 0.10 higher, field of view -11 degrees; lying 0.95 lower, getting up 0.40 lower.
```

### src/game/hud.ts

**Tempat:** no change needed

```ts
The weapon icon, rounds, wear ring and health already exist in vitals.ts and are fed by state.tie(combat); hud.ts keeps speech bubbles, notes, the key hint and money. Q (tap: next weapon, hold: strip) and 1-5 are answered by vitals.ts through state.choose(), so pad.next only matters in fight.html.
```

### src/traffic.ts (town: walkers as People)

**Tempat:** a) end of type Walker `/** time spent bumping into things */ lost?: number }`. b) in Crowd.constructor `back: 0, hurry: 0, y: 0, stuck: 0 };`. c) the parameter list `constructor(world: object, scene: THREE.Scene, private rng: Rng, count = 60) {`. d) in Crowd.update after `slow = d > 70 ? (d > 130 ? 6 : 3) : 1;`. e) before `  update(dt: number, player: At) {` of Crowd

```ts
a) /** time spent bumping into things */ lost?: number; /** steered by a game module, see game/types.ts Actor */ by: string | null; brave: number }

b) back: 0, hurry: 0, y: 0, stuck: 0, by: null, brave: clamp((((look.seed * 7919) % 97) + 97) % 97 / 97) };

c) constructor(world: object, private scene: THREE.Scene, private rng: Rng, count = 60) {

d) if (q.by) { onRoad.delete(q); q.vx = q.vz = 0; q.stuck = 0; if (q.far) { q.far = false; q.p.g.visible = true } q.p.speed = q.v; q.p.g.position.set(q.x, this.floor(q), q.z); q.p.g.rotation.y = q.p.heading; q.p.update(dt); continue }

e)   /* the same people for the game modules; a list of its own for every question, because they ask again while still reading the last answer */
  private lists: Walker[][] = Array.from({ length: 24 }, () => []); private li = 0
  near(x: number, z: number, r: number) { const l = this.lists[this.li = (this.li + 1) % this.lists.length]; l.length = 0; for (const q of this.walkers) { const dx = q.x - x, dz = q.z - z; if (dx * dx + dz * dz < r * r) l.push(q) } return l }
  take(a: { by: string | null }, by: string) { if (a.by && a.by !== by) return false; a.by = by; return true }
  give(a: { by: string | null }) { const q = a as Walker; q.by = null; q.v = 0; q.legs = []; q.hold = .6; if (q.role === 'street') q.back = 0 }
  add(look: Look, at: At & { a: number }) { const p = new Person(look), q: Walker = { p, x: at.x, z: at.z, vx: 0, vz: 0, pace: 1.2, v: 0, role: 'street', way: null, s: 0, dir: 1, lat: 0, side: 0, legs: [], after: null, t: 0, hold: 0, face: null, far: false, back: 0, hurry: 0, y: 0, stuck: 0, by: null, brave: .5 }; p.heading = at.a; cull(p); this.scene.add(p.g); this.walkers.push(q); return q }
  remove(a: { p: Person }) { const i = this.walkers.indexOf(a as Walker); if (i >= 0) this.walkers.splice(i, 1); onRoad.delete(a as Walker); a.p.g.removeFromParent() }
```

### src/main.ts (1: setup)

**Tempat:** a) after `import { Minimap } from './game/minimap'`. b) after `others: { x: number; z: number; r: number }[] = []` (the line with `let fixed`)

```ts
a) import { Bus } from './game/types'
import type { Now, Ride } from './game/types'
import { ARSENAL, Combat, Pad, Vantage } from './game/combat'
import { Pistol, SHOULDER } from './game/pistol'
import { FightView } from './game/fightposes'
import { Heat } from './game/heat'
import { Hud } from './game/hud'
import { Keys } from './game/keys'
import { State } from './game/state'
import { Vitals } from './game/vitals'

b)   const bus = new Bus(), table = new Keys(), pad = new Pad(), state = new State(), vitals = new Vitals(state, table), hud = new Hud(bus, cam), feel = (o: THREE.Vector3, d: THREE.Vector3, m: number) => space.ray(o, d, m), CALM = SITES.filter(s => s.id === 'mosque' || s.id === 'klenteng' || s.id === 'hospital').map(s => s.p), gaze = v3(), turf: Now = { hour: 12, rain: 0, player: { x: pos.x, z: pos.z, heading: me.heading, speed: 0, ride: null, person: me } }, cab: Ride = { id: 9001, kind: 'car', name: 'mobil', g: mine.g, x: 0, z: 0, heading: 0, speed: 0, lean: 0, owner: 'player', hard: 0, on: true, driver: me }; let low = 0, fov = cam.fov; table.listen(el); table.on('guard', () => { if (table.where === 'foot') table.where = 'aim' })
  const heat: Heat = new Heat(world, crowd, bus, new Rng(909), { fear: () => ARSENAL[combat.me.hand].fear }), combat: Combat = new Combat(world, crowd, bus, feel, new Rng(77), { free: a => { if (a.by !== 'heat' || heat.isCop(a)) return false; heat.lose(a); crowd.give(a); return a.by === null }, calm: (x, z) => CALM.some(p => inPoly(p, x, z)) }), pistol = new Pistol(combat, world, crowd, feel, new Rng(78), scene), brawl = new FightView(combat, scene, { lying: true, worn: true }), vantage = new Vantage(combat, world, feel); pistol.muzzle = brawl.muzzle; hud.money = state.d.money; Heat.warm()
  combat.onTrouble = (k, x, z, loud) => heat.trouble(k, x, z, loud); combat.onJolt = k => rig.bump(k * .8); combat.onMoney = n => state.earn(n, 'nemu'); combat.onBeaten = b => state.knockOut(b)
  combat.onNoise = (n, x, z, k) => { const R = n === 'shot' ? 110 : 26, d = Math.hypot(x - cam.position.x, z - cam.position.z); if (d < R * 1.1) snd.fight(n, k * clamp(1.15 - d / R)) }
  const wakeAt = (q: { x: number; z: number; a: number }) => { if (driving) { driving.speed = 0; driving = null } heat.reset(); combat.recover(state.d.health / 100); brawl.clear(); pos.x = q.x; pos.z = q.z; world.collide(pos, .35); hero.put(pos.x, pos.z, q.a); rig.yaw = q.a + Math.PI; rig.snap() }
  state.on(c => { if (c.t === 'money') hud.money = c.v; else if (c.t === 'time') sky.time += c.skipped; else if (c.t === 'wake') wakeAt(c.fate.at) }); bus.on(e => { if (e.t === 'caught') state.arrest(heat.bill) })
```

### src/main.ts (2: keys and every frame)

**Tempat:** a) `keys.add(e.code); shots[e.code]?.();`. b) `if (e.code === 'Space' && !driving && !free) hero.jump() })`. c) in tick `wind.value = now; bodies()` + line break. d) `else { if (free) hero.update(dt,`. e) `pos.x = hero.x; pos.z = hero.z }` before `traffic.obstacles.length = 0;`. f) `crowd.update(dt, { x: pos.x, z: pos.z, r: driving ? 1.3 : .35 }); patches()`

```ts
a) keys.add(e.code); if (!/^(Digit\d|KeyR)$/.test(e.code)) shots[e.code]?.();

b) if (e.code === 'Space' && !driving && !free && table.where === 'foot' && !combat.drive.own) hero.jump() })

c) wind.value = now; bodies()
    const fists = !free && !driving && !heat.held && !vitals.busy, D = combat.drive, P = turf.player; P.x = pos.x; P.z = pos.z; P.heading = me.heading; P.speed = driving ? driving.speed : hero.speed; if (driving) { P.heading = cab.heading = driving.heading; cab.g = driving.g; cab.car = driving; cab.x = pos.x; cab.z = pos.z; cab.speed = driving.speed } P.ride = driving ? cab : null; turf.hour = ((sky.time % 24) + 24) % 24; turf.rain = sky.rain
    table.where = driving ? 'drive' : fists && (table.held('guard') || pistol.aim > .1) ? 'aim' : 'foot'; pad.on = fists && !hero.busy && hero.state !== 'air' && hero.state !== 'crouch'; pad.read(table); pad.move(pad.on ? f : 0, pad.on ? s : 0, rig.yaw); combat.update(dt, turf, pad); state.tie(combat)

d) else { if (D.own) { hero.x = D.x; hero.z = D.z; hero.y = Person.ground ? Person.ground(D.x, D.z, hero.y) : world.h(D.x, D.z); me.heading = D.heading; me.g.position.set(hero.x, hero.y, hero.z); me.g.rotation.y = D.heading; hero.speed = Math.max(0, combat.me.vx * Math.sin(D.heading) + combat.me.vz * Math.cos(D.heading)); me.speed = D.v; me.lookYaw = null; me.update(dt) } else if (free) hero.update(dt,

e) pos.x = hero.x; pos.z = hero.z; cam.getWorldDirection(gaze); pistol.update(dt, pad, cam.position, gaze); rig.pitch -= pistol.turn.up; rig.yaw += pistol.turn.left }
    state.update(dt, turf, hero.y); heat.update(dt, turf)

f) crowd.update(dt, { x: pos.x, z: pos.z, r: driving ? 1.3 : .35 }); heat.gesture(dt); brawl.update(dt, cam.position, gaze); patches()
```

### src/main.ts (3: camera and display)

**Tempat:** a) `const y = driving ? driving.g.position.y : hero.y,`. b) in head.set `1.5 - (hero.state === 'stagger' ? .35 : 0)), pos.z)`. c) the last line `    else rig.follow(dt, head, rig.dist, { behind: f || s ? me.heading : null, speed: hero.speed, pull: f < 0 && !s ? 0 : .75, side: .3 })`

```ts
a) const lens = smooth(0, 1, pistol.aim), y = driving ? driving.g.position.y : hero.y,

b) 1.5 - (hero.state === 'stagger' ? .35 : 0) - (low = lerp(low, combat.me.act === 'fall' || combat.me.act === 'lie' ? .95 : combat.me.act === 'rise' ? .4 : 0, 1 - Math.exp(-dt * 5))) + SHOULDER.height * lens), pos.z)

c) (CHANGED: camera help)     else { vantage.update(dt, rig, fists && !fixed && combat.me.hand !== 'pistol'); const tense = D.own || !!combat.lock, wide = vantage.tense; rig.follow(dt, head, lerp(rig.dist + wide * .25, SHOULDER.dist, lens), { behind: (f || s) && !tense ? me.heading : null, speed: hero.speed, pull: f < 0 && !s ? 0 : .75, side: lerp(lerp(.3, .5, wide), SHOULDER.side, lens) }) }
    if (!fixed && Math.abs(cam.fov - fov - SHOULDER.fov * lens) > .02) { cam.fov = fov + SHOULDER.fov * lens; cam.updateProjectionMatrix() } hud.update(dt, heat); vitals.update(dt, rig.yaw + Math.PI, driving ? 'ride' : lens > .3 ? 'aim' : combat.lock || combat.still < 6 ? 'fight' : 'foot'); pad.clear(); table.flush()
```

### mission Host (whoever creates it)

**Tempat:** object passed to the mission runner

```ts
provoke: a => combat.provoke(a), free: a => { combat.forget(a); return true }, armed: () => combat.armed

Adjust the return types to mission.ts; this one entry was NOT type-checked.
```

## Masih lemah

- Arena and town hooks are type-checked only. Nobody has seen the fight in arena.ts or main.ts in a browser. State, Vitals, Keys, Heat, Hud and Bus must be created only once there.
- Helmet: 22 % of its hits are counted with more than 10 cm of air, mostly the first swing, because the helmet still points sideways at contact. Broom thrust: still 8 of 66. The broom shaft can also touch the opponent about 0.1 s before the hit counts.
- Hip dips: about 4 one-frame dips of up to 0.4 m in ten minutes with 12 people. The cause is in people.ts, which I may not edit. The hook removes them in node, but nobody has looked at it in the browser.
- Fists against three stay hard: a player who only presses buttons loses 67-78 % in node and lost 21 of 24 in the page. The game does not tell the player that late guarding and running are the answers.
- From five people on it gets unfair: against six the test player went down in 76-79 % of the fights, two may attack at once, and in the alley people come as close as 0.11 m for 0.02-0.14 % of the time.
- Skill bots are not people. Fairness was measured with bots; no human has played it.
- The child still stops at the table now and then (2 times in the last ten minutes, once for 5 s without moving), and people walking home can hang at a wall corner for 5-10 s before they give up on that path.
- Feet: 56-88 short slides in ten minutes, mostly at pushes and changes of pose. Average foot slip is 0.33-0.47 m/s in guard against 0.06 walking.
- Camera in the alley with three opponents: 7 % of the time the opponent is still behind the player's back, 3.8 % the camera is closer than 1.6 m, and a near wall can fill much of the picture (2.7-5 % of the time in the last measurement, 1.5-1.9 % before).
- Mouse look was not tested: the browser pane refuses to capture the mouse, so only the fallback without capture ran. The sounds were not listened to, only that they are triggered.
- Aimed pistol shots from standing are very accurate up to 16 m. If the pistol should feel more frightening than useful, a little more sway is the place to turn.
- Guard key: fight.html takes C and Z, the hooks use Z because C is jog. Please decide.
- Not decided: where pistol and rounds come from in the story; hospital numbers (Rp 60.000 plus 15-30 %, 3-7 h) against TUNE.hospital in state.ts; police.trouble is not connected; officers do not fight back.
- Beam, broom and helmet still vanish into the bag. Vehicle dents are counted but not shown. Rolling over before crawling still looks weak. In the lab Pak Rudi snaps up to 0.41 m onto his bench.
- For less than two minutes the project held a version of combat.ts of mine that crashed when a line was spoken before the first update. It was fixed right away; whoever saw an error in Combat.say at that time can ignore it.
