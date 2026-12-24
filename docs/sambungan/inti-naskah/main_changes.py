m("import { MissionView, Missions } from './game/mission'\n", "import { MissionView, Missions } from './game/mission'\nimport { Dev } from './dev/yard' // DEV-HAPUS\nimport { inDev } from './dev/plan' // DEV-HAPUS\n")
m("await world.build(step)\n", "await world.build(step)\n  const dev = new Dev(world, scene) // DEV-HAPUS\n")
m("stand(rnd.pick(['mpv', 'mpv', 'hatch', 'sedan', 'pickup']), rnd.pick(PAINT), p)\n", "stand(rnd.pick(['mpv', 'mpv', 'hatch', 'sedan', 'pickup']), rnd.pick(PAINT), p)\n  for (const q of dev.cars) stand(q.n, q.c, q) // DEV-HAPUS\n")
m("cabins = new Cabins(4), qte = new Qte(() => (snd.muted ? null : snd.c))\n", "cabins = new Cabins(4), qte = new Qte(() => (snd.muted ? null : snd.c)); dev.people(scene) // DEV-HAPUS: dev.people\n")
# the modules know it themselves now
i = M.index("  { // what heat.ts still has to learn"); j = M.index("  warmFight(); warmWeapons();"); M = M[:i] + M[j:]; k += 1
m("{ drivers, clear: eye, light: lamp }), law = heat as Heat & Required<Law>", "{ drivers, clear: eye, light: lamp, patrol: true })")
m("rides, folk, bus, law, new Rng(88)", "rides, folk, bus, heat, new Rng(88)")
m("import { Law, Police } from './game/police'", "import { Police } from './game/police'")
m("PACE.jog = 3.5 * state.run; PACE.sprint = 6.1 * state.run;", "hero.pace = state.run;")
m("import { PACE, Player, Rig, Space } from './player'", "import { Player, Rig, Space } from './player'")
i = M.index("  const m2 = mini as unknown as"); j = M.index("  const menu: Menu = new Menu({"); M = M[:i] + "  const sheet = { ...mini.sheet, streets: world.roads.filter(r => r.name) }\n" + M[j:]; k += 1
m("import { Menu, Sheet } from './game/menu'", "import { Menu } from './game/menu'")
m("still: on => { if (on) { qte.cancel(); hands.stop(); void snd.c?.suspend() } else void snd.c?.resume() },", "still: on => { if (on) { qte.cancel(); hands.stop() } snd.hush(on) },")
m("snd.muted = !set.volume; snd.update(", "snd.muted = !set.volume; snd.volume = set.volume; snd.update(")
m("slowT = .3; hear(pos.x, pos.z) }", "slowT = .3; hear(pos.x, pos.z); crowd.limit(set.picture.people); traffic.limit(set.picture.cars, set.picture.scooters) }")
# the test yard
m("  /* ---- who tells whom ---- */\n", "  const toDev = () => { const V = driving as Ride | null, q = dev.jump(pos.x, pos.z, V ? V.heading : me.heading); if (V) rides.put(V, q); else place(q); rig.yaw = q.a + PI; rig.snap() } // DEV-HAPUS\n  /* ---- who tells whom ---- */\n")
m("{ id: 'fly', run: () => (free = !free), on: () => free }],", "{ id: 'fly', run: () => (free = !free), on: () => free },\n      { code: 'KeyT', name: 'Area dev', run: () => toDev() }, // DEV-HAPUS\n    ],")
m("name = world.placeName(pos.x, pos.z)\n", "name = inDev(pos.x, pos.z) ? 'Area Dev' /* DEV-HAPUS */ : world.placeName(pos.x, pos.z)\n")
m("    // the record, the finds and the missions\n", "    dev.update(dt, free ? cam.position.x : pos.x, free ? cam.position.z : pos.z) // DEV-HAPUS\n    // the record, the finds and the missions\n")
m("if (document.querySelector('#core')) boot().catch(", "boot().catch(")
m("  document.body.classList.add('ready'); requestAnimationFrame(t => {", "  { const c = (window as unknown as { __c: Record<string, unknown> }).__c; Object.assign(window, { __g: { ...c, view: c.eyeAt, step: (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60, false); draw() } } }) } // the names used in README.md and docs/menulis-misi.md\n  document.body.classList.add('ready'); requestAnimationFrame(t => {")
