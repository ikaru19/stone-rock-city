# Sambungan inti

Dari laporan penguji terakhir. Ini klaim agent, cocokkan dengan kode sebelum dipakai.

## Cara pakai

core.html boots src/game/corelab.ts, which joins World, Player, Rig, Space, Rides, Traffic, Crowd, Combat, Pistol, Heat, Hud, Minimap and Qte with State, Vitals, Pickups, Police, Keys, Menu, Saves, Settings and Missions. ?langsung skips the title.

Exports to keep (sections 1 and 2 of corelab.ts, they become town.ts):
- class Townsfolk implements People: constructor(crowd, scene, most); near, take, give, add, remove, draw(dt, P), onRoad(into, road, P).
- class Roads implements Drivers: constructor(traffic); near, detach. It has NO hold(), which takeover.ts asks for.

Frame order: menu.update (nothing below runs while paused), keys and pad, combat.update and then the postponed knock-out, player or ride, pistol, obstacles + traffic + crowd, heat, police, rides, folk.draw, gestures, fight view, shoe patches, qte + cabins + world, state.tie + state.update, pickups, missions, camera (missions.talk.shoot first), hint + hud + vitals + missionView + minimap, sky + sound, keys.flush.

Rules found by playing, all of them already in corelab.ts:
1. combat.onBeaten fires inside combat.update: keep the bill and call state.knockOut(bill) right after it, otherwise the old place comes back.
2. Whoever moves the player also sets now.player, state.d.at and combat.drive.own = false at once (see place()).
3. While hud.busy: no heat.update, no pol.update, ignore combat.onTrouble; otherwise a new chase starts while you sign.
4. Menu host needs busy() (no pause on top) and freed() (the game itself let go of the mouse).
5. The save part 'misi' comes last.
6. After loading, settle(solid, at, 14) moves the player off the road or out of a saddle.
7. missions.key listens in capture before Keys and Vitals.

New calls: pol.call(1..4) lets a mission start a chase; Menu host freed?(): boolean; keys action 'yield' (J).

Test helper: window.__c with run(seconds, each), frame, draw, live(on), press, down, up, look, place, beside, eyeAt and every module. In the joined main.ts the old name window.__g also works, with view(p, t), view(null), step(n) and run(s).

## Yang harus diubah di berkas lain

### (order)

**Tempat:** read first

```ts
Apply in the order of this list. All of it was applied together to a copy by /private/tmp/claude-501/s/329762847992/scratchpad/core/join/build.sh, type checked and played. The script stops with an assertion when a place in a file has changed since. The scratch folder can be cleared, so copy join.py and main_changes.py if you want to keep them. This list replaces the hook lists of the four builders.
```

### src/game/heat.ts

**Tempat:** type Help, after the line `  riders?: Riders`

```ts
add line: `  /** game/police.ts sends its own officers: level 4 only raises the level here */ patrol?: boolean`
```

### src/game/heat.ts

**Tempat:** fade(), branch level >= 3

```ts
`this.raise(4); this.sent = this.police();` becomes `this.raise(4); this.sent = this.help.patrol || this.police();`
```

### src/game/heat.ts

**Tempat:** directly before `  private spotted() {`

```ts
add:
  /** One of theirs has the player in sight right now. */
  spot() { if (this.level && this.P) this.spotted() }
  /** Somebody else saw or heard it: the level goes to n at once. */
  report(n: 1 | 2 | 3 | 4, x: number, z: number) { if (!this.P || this.held) return; const was = this.level; this.eyes = this.t; this.lx = x; this.lz = z; this.raise(n); if (n === 4) this.sent = true; else if (n === 3 && was < 3) this.cops = this.t + TUNE.arrive }
```

### src/game/rides.ts

**Tempat:** drive(), the only `vf = m.vx * S + m.vz * C; r.speed = vf`

```ts
append `; this.circles(m)`
```

### src/game/rides.ts

**Tempat:** class Rides, before `  all: Ride[] = []; /** what the player sits on or in */`

```ts
add line: `  /** never drawn in the plain way down the street: police cars keep their stripes and lamps */ readonly marked = new Set<Ride>()`
```

### src/game/rides.ts

**Tempat:** sort()

```ts
`const still = !m.awake && !m.loose && !r.driver, far` becomes `const still = !m.awake && !m.loose && !r.driver && !this.marked.has(r), far`
```

### src/player.ts

**Tempat:** class Player, first line after `export class Player {`

```ts
add line: `  /** 1 is normal; hunger makes running slower */ pace = 1`
```

### src/player.ts

**Tempat:** update(), `let want = ...` (line 144)

```ts
`i.run ? lerp(PACE.jog, PACE.sprint, smooth(.35, 1.5, this.held)) : i.jog ? PACE.jog : PACE.walk` becomes `i.run ? lerp(PACE.jog, PACE.sprint, smooth(.35, 1.5, this.held)) * this.pace : i.jog ? PACE.jog * this.pace : PACE.walk`
```

### src/game/minimap.ts

**Tempat:** type Pin

```ts
`pulse?: boolean }` becomes `pulse?: boolean; /** draws its own sign around 0,0 instead of a dot */ draw?(c: CanvasRenderingContext2D, t: number): void }`
```

### src/game/minimap.ts

**Tempat:** `for (const p of this.pins) if (put(p.x, p.z, !!p.far, 25)) { `

```ts
add directly after that brace: `if (p.draw) { p.draw(c, this.t); continue } `
```

### src/game/minimap.ts

**Tempat:** fit()

```ts
`${(bar?.offsetHeight ?? 34) + 32}px` (inside its backticks) becomes `${bar?.offsetHeight ? bar.offsetHeight + 32 : 30}px`
```

### src/game/minimap.ts

**Tempat:** before the comment `  /** The whole town once, on a sheet of paper. */`

```ts
add:
  /** The same sheet and signs for the big map. */
  get sheet() { return { image: this.base, x0: X0, z0: Z0, x1: X1, z1: Z1, marks: this.marks.filter(m => ICON[m.id]).map(m => ({ x: m.x, z: m.z, label: SITES.find(s => s.id === m.id)!.label, color: ICON[m.id][0], draw: ICON[m.id][1] })) } }
```

### src/audio.ts

**Tempat:** `private due: Record<string, number> = {}; muted = false`

```ts
becomes:
private due: Record<string, number> = {}; private rest = 0; muted = false
  /** 0 to 1, from the settings. */ volume = 1
  /** Pause: everything fades out and then the sound stands still too. Afterwards `update` fades it in again. */
  hush(on: boolean) { const c = this.c; clearTimeout(this.rest); if (!c) return; if (on) { this.out.gain.cancelScheduledValues(c.currentTime); this.out.gain.setTargetAtTime(0, c.currentTime, .09); this.rest = window.setTimeout(() => void c.suspend(), 500) } else void c.resume() }
```

### src/audio.ts

**Tempat:** update()

```ts
`this.out.gain.setTargetAtTime(this.muted ? 0 : 1.7, t, .1)` becomes `this.out.gain.setTargetAtTime(this.muted ? 0 : 1.7 * this.volume, t, .1)`
```

### src/traffic.ts

**Tempat:** class Traffic, `  private w: Ground` directly above `  private carOk`

```ts
replace the line `  private w: Ground` by:
  private w: Ground; private rest: Mover[] = []
  /** How much is on the road, from the settings. Vehicles come and go only where the player does not see it. Call it now and then. */
  limit(cars: number, scooters: number) {
    const M = this.movers, P = this.player; for (const car of [true, false]) {
      const max = car ? cars : scooters; let n = 0; for (const m of M) if (!!m.car === car) n++
      for (let i = M.length; i-- > 0 && n > max;) { const m = M[i]; if (!!m.car !== car || !m.far || hyp(m.fx - P.x, m.fz - P.z) < 100) continue; for (const k of this.net.nodes) k.held.delete(m); const q = m.path.q.indexOf(m); if (q >= 0) m.path.q.splice(q, 1); M.splice(i, 1); this.rest.push(m); n-- }
      while (n < max) { const i = this.rest.findIndex(m => !!m.car === car); if (i < 0 || !this.place(this.rest[i], 100)) break; M.push(this.rest.splice(i, 1)[0]); n++ }
    }
  }
```

### src/traffic.ts

**Tempat:** class Crowd, before `  private free(x: number, z: number, r: number) { return !this.w.inside(x, z)`

```ts
add:
  private rest: Walker[] = []
  /** How many people are about, from the settings: passers-by go first, and nobody comes or goes in sight of the player. Call it now and then. */
  limit(n: number) {
    const W = this.walkers, P = this.player, away = (q: Walker) => hyp(q.x - P.x, q.z - P.z) > 60
    for (const street of [true, false]) for (let i = W.length; i-- > 0 && W.length > n;) { const q = W[i]; if ((q.role === 'street') !== street || !away(q)) continue; onRoad.delete(q); q.p.g.visible = false; q.gone = true; W.splice(i, 1); this.rest.push(q) }
    for (let i = this.rest.length; i-- > 0 && W.length < n;) { const q = this.rest[i]; if (q.role === 'street' ? this.drop(q, 60) : away(q)) { this.rest.splice(i, 1); q.gone = false; W.push(q) } }
  }
```

### src/traffic.ts

**Tempat:** type Walker, `hurry: number; y: number; stuck: number;`

```ts
append ` /** put away by `limit` */ gone?: boolean;`
```

### src/traffic.ts

**Tempat:** Crowd constructor

```ts
`this.folk = new Folk(scene, count); let seed = 400` becomes `this.folk = new Folk(scene, count + 8); let seed = 400` (more people are made than the far mesh holds, which gives a GL_INVALID_OPERATION)
```

### src/game/hud.ts

**Tempat:** the CSS: `.gh-cash i`, `.gh-word`, `.gh-paper h2+p`, `.gh-stamp`, and in the 640 px block `.gh-say` and `.gh-stamp`

```ts
every `font-size:13px` (5 times) and `font-size:11px` (once) becomes `font-size:14px`
```

### index.html

**Tempat:** <head>

```ts
after `<title>CunRaMor</title>` add `<link rel="icon" href="data:,">` (no 404 in the console)
```

### index.html

**Tempat:** CSS

```ts
Remove the rules `#hint{...}`, `#bar{...}`, `#bar button{...}`, `#bar button:hover`, `#bar button:focus-visible`, `#bar span`. `.clean .hud,.clean #bar,.clean #fps{display:none}` becomes `.clean .hud,.clean #fps{display:none}`. The #fps rule becomes `#fps{position:fixed;right:18px;top:16px;display:none;opacity:.8;text-shadow:0 1px 3px #000}.cm-dev #fps{display:block}`. In #credit `font-size:10px;opacity:.7` becomes `opacity:.75`. In `#plate small` `font-size:11px;font-weight:400;opacity:.85` becomes `font-size:14px;font-weight:400;opacity:.9`. In #step 13px becomes 14px. The source text in #credit must stay.
```

### index.html

**Tempat:** <body>

```ts
Remove `<div id="hint" class="hud"></div>` and the whole `<div id="bar">...</div>`. REPLACED DISPLAYS: #hint by hud.hint(); #bar by the developer menu (key ` or F2: 1-4 time of day, R rain, V free camera, T test yard) and the page 'Tombol'; #fps shows only with the developer menu; the key switches in main.ts by Keys; the loading picture is followed by the title of Menu. KEPT: #tl with #plate, #place, #clock, and #credit, #load, #step, #fill.
```

### src/game/town.ts

**Tempat:** new file

```ts
Move sections 1 (TOWNSFOLK) and 2 (ROADS) of src/game/corelab.ts here unchanged, below these lines:
import * as THREE from 'three'
import { P2, Rng, clamp, lerp } from '../util'
import { Look, Person } from '../people'
import { Crowd, Mover, Traffic, Walker } from '../traffic'
import type { Actor, Drivers, People, Place, Ride, Spot, XZ } from './types'
const { hypot, abs, exp } = Math
In Townsfolk `const w = m.w as (Walker & { /** put away by Crowd.limit */ gone?: boolean }) | null;` becomes `const w = m.w;`
```

### src/main.ts

**Tempat:** whole file, step 1

```ts
Replace the file by what is left of src/game/corelab.ts. Imports: `'../x'` becomes `'./x'` and `'./x'` becomes `'./game/x'`. Then `import { Crowd, Mover, Traffic, Walker } from './traffic'` becomes `import { Crowd, Traffic } from './traffic'`; `{ Look, Person }` becomes `{ Person }`; the types line becomes `import { Bus, Now, Place, Ride, Spot, XZ } from './game/types'` plus `import { Roads, Townsfolk } from './game/town'`; `{ Law, Police }` becomes `{ Police }`; `{ Menu, Sheet }` becomes `{ Menu }`; `{ PACE, Player, Rig, Space }` becomes `{ Player, Rig, Space }`; after the mission import add `import { Dev } from './dev/yard' // DEV-HAPUS` and `import { inDev } from './dev/plan' // DEV-HAPUS`.
```

### src/main.ts

**Tempat:** step 2, the modules now know it themselves

```ts
- delete the block from `  { // what heat.ts still has to learn` up to, not including, `  warmFight(); warmWeapons();`
- `{ drivers, clear: eye, light: lamp }), law = heat as Heat & Required<Law>` becomes `{ drivers, clear: eye, light: lamp, patrol: true })`
- `rides, folk, bus, law, new Rng(88)` becomes `rides, folk, bus, heat, new Rng(88)`
- `PACE.jog = 3.5 * state.run; PACE.sprint = 6.1 * state.run;` becomes `hero.pace = state.run;`
- replace everything from `  const m2 = mini as unknown as` up to, not including, `  const menu: Menu = new Menu({` by `  const sheet = { ...mini.sheet, streets: world.roads.filter(r => r.name) }`
- `still: on => { if (on) { qte.cancel(); hands.stop(); void snd.c?.suspend() } else void snd.c?.resume() },` becomes `still: on => { if (on) { qte.cancel(); hands.stop() } snd.hush(on) },`
- `snd.muted = !set.volume; snd.update(` becomes `snd.muted = !set.volume; snd.volume = set.volume; snd.update(`
- `slowT = .3; hear(pos.x, pos.z) }` becomes `slowT = .3; hear(pos.x, pos.z); crowd.limit(set.picture.people); traffic.limit(set.picture.cars, set.picture.scooters) }`
```

### src/main.ts

**Tempat:** step 3, the test yard

```ts
- after `await world.build(step)` a new line `  const dev = new Dev(world, scene) // DEV-HAPUS`
- after the line that ends with `rnd.pick(PAINT), p)` in the loop over lots, a new line `  for (const q of dev.cars) stand(q.n, q.c, q) // DEV-HAPUS`
- the line ending with `qte = new Qte(() => (snd.muted ? null : snd.c))` gets `; dev.people(scene) // DEV-HAPUS: dev.people`
- before `  /* ---- who tells whom ---- */` a new line `  const toDev = () => { const V = driving as Ride | null, q = dev.jump(pos.x, pos.z, V ? V.heading : me.heading); if (V) rides.put(V, q); else place(q); rig.yaw = q.a + PI; rig.snap() } // DEV-HAPUS`
- in the menu's dev list, after the entry `fly`, on its own line: `      { code: 'KeyT', name: 'Area dev', run: () => toDev() }, // DEV-HAPUS`, and put the closing `],` on the next line
- `name = world.placeName(pos.x, pos.z)` becomes `name = inDev(pos.x, pos.z) ? 'Area Dev' /* DEV-HAPUS */ : world.placeName(pos.x, pos.z)`
- before `    // the record, the finds and the missions` a new line `    dev.update(dt, free ? cam.position.x : pos.x, free ? cam.position.z : pos.z) // DEV-HAPUS`
```

### src/main.ts

**Tempat:** step 4, the end of the file

```ts
- before `  document.body.classList.add('ready'); requestAnimationFrame(t => {` add `  { const c = (window as unknown as { __c: Record<string, unknown> }).__c; Object.assign(window, { __g: { ...c, view: c.eyeAt, step: (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60, false); draw() } } }) } // the names used in README.md and docs/menulis-misi.md`
- `if (document.querySelector('#core')) boot().catch(` becomes `boot().catch(`
```

### scripts/hapus_area_dev.py

**Tempat:** EDITS

```ts
In 'src/main.ts' remove the pair `(r", KeyT: \(\) => toDev\(\) /\* DEV-HAPUS \*/", ''), `. Remove the whole 'index.html' entry. Tested on the joined copy: it removes the yard and the type check stays clean.
```

### core.html, src/game/corelab.ts

**Tempat:** after main.ts works

```ts
Delete both. main.ts then does the same, and two copies would drift apart.
```

### README.md

**Tempat:** table 'Tombol' and the sentence 'Belum ada misi dan cerita'

```ts
Write the table again from ACTIONS in src/game/keys.ts. Mention: ` or F2 opens the developer menu (time of day, rain, free camera, test yard), and `/?langsung` skips the title. Two example missions exist now. Not part of the tested copy.
```

### src/game/life.ts

**Tempat:** only when the shops are joined: hint(), `'Q', 'menu lain'` (line 148 today)

```ts
`'Q', 'menu lain'` becomes `'T', 'menu lain'`, and in main.ts add `keys.on('choose', () => life.browse())`; Q belongs to the weapons. Check that life.browse exists by then: my search did not find it. Also not part of the tested copy.
```

## Masih lemah

- Mouse capture: the hidden browser does not grant it, so the pause fix was tested with a simulated capture. Please try once by hand: click into the game, get arrested or fail a mission, and see that the card stays in front.
- Not tried by hand: a trackpad, other browsers, and how the sounds sound.
- Frame time with drawing was 25-31 ms (median) in my hidden browser at low quality while other work ran on this Mac. That says little about the real game; measure it in a normal window.
- Left out on purpose, not finished as a whole: shops (life.ts), taking a vehicle from its driver (takeover.ts needs Drivers.hold(ride, on, rush), which Roads does not have) and the new physics files (crash, props, ragdoll).
- Combat makes no sound yet: combat.onNoise is not connected. That belongs to the combat team's hooks.
- src/player.ts: Rig.blocked leaves about 175 KB of garbage per frame, far more than all our modules together. Worth fixing by its owner.
- src/player.ts: with a wall close behind, the camera moves right up to the player's head.
- The mission text 'Ada razia' has no visible checkpoint in the street. The police arrive a few seconds later.
- heat.ts, combat.ts and the physics files were still being changed while I worked. The hooks applied cleanly to the state of about 05:50; run join.py again before joining.
