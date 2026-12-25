import * as THREE from 'three'
import { Picture } from './engine/picture'
import { softEnd } from './engine/shadows'
import { Fleet } from './engine/fleet'
import { P2, Rng, clamp, inPoly, lerp, segDist, smooth, v3 } from './util'
import { BLOCKS, SITES, SPAWN, Use } from './layout'
import { makeTextures } from './textures'
import { MapData, World, DRY, WADE } from './world'
import { Ends } from './region/ends'
import { Parking } from './region/parking'
import { Region, inTown } from './region/region'
import { Jarak } from './region/jarak'
import { Walks, kindOf } from './region/walks'
import { Pembeli } from './region/pembeli'
import { outsideOf } from './region/outside'
import { skyline } from './skyline'
import { FIRST as MULAI, MAP, TEMPLAT } from './region/templat'
import { Parkiran, halaman } from './region/dinas'
import { Sirene } from './game/sirene'
import { Veil } from './region/veil'
import { Atmosphere } from './sky'
import { bentuk, jenisKendaraan, klakson, mesin, tenang } from './kendaraan/daftar'
import { RemBerat } from './kendaraan/berat'
import { buatMobil } from './kendaraan/buat'
import { WAKTU, pilihMobil, pilihMotor } from './kendaraan/campur'
import { tanah } from './kendaraan/tanah'
import { MotorHidup } from './kendaraan/motor-hidup'
import { Car, SPECS, doorOf, sharedModel } from './vehicles'
import { Person } from './people'
import { Actor as Cast, PLAYER, castLook, wardrobe } from './cast'
import { Throng } from './cast/throng'
import { casting } from './game/casting'
import { patch as lamplit } from './nightlight'
import { Player, Rig, Space } from './player'
import { Sapaan } from './game/ucapan'
import { Bara } from './game/bara'
import { Hops, Manners, PERCH, STEP, Tops } from './game/vault'
import { Crowd, Traffic } from './traffic'
import { Unseen, wallOf } from './engine/unseen'
import { Area, Sound } from './audio'
import { wind } from './trees'
import { Actor, Bus, Now, Place, Ride, Spot, XZ } from './game/types'
import { Roads, Townsfolk } from './game/town'
import { Bump, Rides, Solid } from './game/rides'
import { Qte } from './game/qte'
import { BLOCKED, Steps, Takeover, around, half, reach, shove, worth } from './game/takeover'
import { Matter } from './game/crash'
import { envFrom } from './game/props'
import { Gunfire } from './game/gunfire'
import { Smash } from './game/smash'
import { Law } from './game/law'
import { Aftermath } from './game/aftermath'
import { putOut } from './game/barang'
import { Cabins, cabinOf, doorless, warmCabins } from './game/cabin'
import { Life } from './game/life'
import { Ramai, seeing } from './game/ramai'
import { Rest } from './region/rest'
import { Stall, Trade, checkShop, frontOf, shopFromFront, sold, stallAt } from './game/shops'
import { warungSidak } from './game/warung-sidak'
import { poseTime, smallThings, strike } from './game/poses'
import { Heat, PHONE } from './game/heat'
import { Hud } from './game/hud'
import { ICON, Minimap, Pin } from './game/minimap'
import { Combat, Pad, Vantage } from './game/combat'
import { Pistol, SHOULDER } from './game/pistol'
import { Petasan, quietPlaces } from './game/petasan'
import { Sentuh } from './game/sentuh'
import { Seragam, Tempat, carer, heart, peaceful, temper, unarmed } from './game/seragam'
import { FightView, warmFight } from './game/fightposes'
import { warmWeapons } from './game/weapons'
import { State, tidy } from './game/state'
import { Vitals } from './game/vitals'
import { Pickups, TOWN, settle } from './game/pickups'
import { Police } from './game/police'
import { Keys } from './game/keys'
import { Menu } from './game/menu'
import { Saves, memory, num, part, raw, rec } from './game/save'
import { Settings, dress } from './game/settings'
import { jagaGambar } from './engine/hilang'
import { FocusPuller } from './game/focus'
import { MissionView, Missions } from './game/mission'
import { bekasPukulan, Penadah } from './game/penadah'
import { KAMI, Orang } from './game/detail/orang'
import { Admin } from './game/admin'
import { Benda } from './game/detail/benda'
import { giliran, sambung } from './game/detail/bersama'
import { Hangouts } from './game/hangout'

/* ------------------------------------------------------------------ *
 *  THE GAME: loads the town, puts every module of game/ to work in it *
 *  and runs one step per frame. What a key means, who may move the    *
 *  player and who tells whom is decided here and nowhere else.        *
 * ------------------------------------------------------------------ */
const { sin, cos, hypot, abs, max, min, PI, atan2, exp, floor, round } = Math
const wrap = (a: number) => { a = (a + PI) % (PI * 2); return a < 0 ? a + PI : a - PI }

const TOUR: Spot[] = [{ x: 18, z: 62, a: 0 }, { x: -106, z: 62, a: PI }, { x: 58, z: -41, a: 2.5 }, { x: -228, z: -42, a: PI / 2 }, { x: -100, z: -43, a: -PI / 2 }, { x: -50, z: 34, a: 0 }, { x: 6, z: 4, a: -PI / 2 }, { x: -14, z: 42, a: PI }]
const START: Spot = MULAI ?? { x: SPAWN.x, z: SPAWN.z, a: SPAWN.heading }, HOUR = 7.4, IDLE = { f: 0, s: 0, run: false, jog: false }, NONE: Bump[] = []
const $ = (s: string) => document.querySelector<HTMLElement>(s)!; softEnd()

async function boot() {
  let stepN = 0; const step = async (s: string) => { $('#step').textContent = s; $('#fill').style.width = `${round((1 - .88 ** ++stepN) * 100)}%`; await new Promise(r => setTimeout(r, 4)) }
  const t0 = performance.now(), renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('#app').append(renderer.domElement); let titip = () => {}; jagaGambar(renderer.domElement, () => titip())
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(57, 1, .12, 24000), el = renderer.domElement
  wardrobe.finish = m => void lamplit(m); casting.hour = HOUR; void casting.warm(); Cast.throng = new Throng(cam); scene.add(Cast.throng) // people are cut and painted beside the page while the town is built
  await step('Membuka peta Kota Steenberg'); const [map, region]: [MapData, Region] = await Promise.all([fetch(MAP + 'terrain.json').then(r => (r.ok ? r : fetch('/terrain.json'))).then(r => r.json()).catch(() => fetch('/terrain.json').then(r => r.json())) /* every map brings the mountains around it */, Region.load(MAP)]), tex = makeTextures(), world = new World(map, tex, scene, region); await world.build(step)
  const sidak = warungSidak(MAP, scene, () => region?.homes?.all.get('1_3')?.state === 'there'); await step('Meraba jalan dan trotoar'); const M = world.mats as Record<string, THREE.Material>, some = (...n: string[]) => new Set(n.map(k => M[k]).filter(Boolean)), space = new Space(scene, new Set<THREE.Object3D>([world.wheel, ...world.cabins]), some('wire', 'leaf', 'water', 'lamp', 'rows', 'paddy'), some('pane', 'glass'), world.h, some('leaf')); world.measure((x, z, r) => space.tall(x, z, r, world.base(x, z)))
  await step('Membuka sepuluh kilometer'); space.out = outsideOf(region); await region.dress(world.mats, tex, world.farU, map.far); scene.add(region.group); const veil = new Veil(region)

  /* ---- the ground, twice: exact for things that stay, and quick for everything that moves far away ---- */
  const exact = (x: number, z: number, near = world.base(x, z)) => { const h = world.h(x, z), g = space.floor(x, z, near + .4); return g > h - .6 ? g : h }, roadY = (x: number, z: number) => exact(x, z)
  Object.assign(world, { floor: roadY }); Person.ground = (x, z, near) => (space.ready(x, z) || hypot(x - cam.position.x, z - cam.position.z) < 55 ? exact(x, z, near) : world.h(x, z) + world.lift(x, z, world.road(x, z).d > 0 ? .24 : .1)); Person.eye = cam.position
  const road = (x: number, z: number) => world.road(x, z), ground: Place = { h: (x, z) => Person.ground!(x, z, world.base(x, z)), collide: (p, r) => world.collide(p, r), road }, /** for wheels: the edge of a low floor is a wall to them */ wheels: Place = { ...ground, collide: (p, r) => { const a = world.collide(p, r), b = space.ledge(p, roadY(p.x, p.z), r), c = world.rim(p, r); return a || b || c } }, solid: Place = { h: roadY, collide: (p, r) => { const a = world.collide(p, r), b = space.push(p, roadY(p.x, p.z), r); return a || b }, road }
  const eo = v3(), ed = v3(), eye = (ax: number, az: number, bx: number, bz: number) => { if (!space.ready(ax, az) || !space.ready(bx, bz)) return null; const y = ground.h(ax, az) + 1.5; ed.set(bx - ax, ground.h(bx, bz) + 1.3 - y, bz - az); const L = ed.length(); return L < .5 || space.ray(eo.set(ax, y, az), ed.divideScalar(L), L) > L - .4 }, ray = (o: THREE.Vector3, d: THREE.Vector3, m: number) => space.ray(o, d, m)

  await step('Memarkir kendaraan'); const set = new Settings(), sky = new Atmosphere(renderer, scene, world), snd = new Sound(), bus = new Bus(), rnd = new Rng(2026), comp = new Picture(renderer, scene, cam), bloom = comp.bloom; scene.add(skyline(map.far, world.farU, sky.u)); sky.update(0, cam.position, v3(START.x, 0, START.z)); comp.prepare()
  const models = Object.fromEntries(Object.keys(SPECS).map(k => [k, sharedModel(k)])), rides = new Rides(scene, wheels, bus, world.solids), parked: Car[] = []; rides.exact = roadY
  const stand = (k: string, paint: string, at: Spot, o: { name?: string; owner?: Ride['owner']; /** what it carries: 0 to 1 */ isi?: number; rupa?: Parameters<typeof buatMobil>[3] } = {}) => { const c = buatMobil(k, paint, o.isi, o.rupa); c.heading = at.a; c.pose(at.x, at.z, roadY, 0); scene.add(c.g); parked.push(c); return rides.addCar(c, o) }
  const TEPI = { jalan: 'street', daerah: 'Alun-Alun', parkir: true }, bays = [...world.parked], racks = [...world.scooters], tetap = halaman(bays, racks) /* the hospital and the police have vehicles of their own */, lots = bays.sort((a, b) => hypot(a.x - START.x, a.z - START.z) - hypot(b.x - START.x, b.z - START.z)), garage = MULAI ? { x: MULAI.x + sin(MULAI.a) * 2.6, z: MULAI.z + cos(MULAI.a) * 2.6, a: MULAI.a } : lots.shift() ?? { x: -46, z: -46.4, a: -1.58 }, ahead = (o: XZ) => { const dx = o.x - garage.x, dz = o.z - garage.z, f = dx * sin(garage.a) + dz * cos(garage.a); return f > .5 && f < 9 && abs(dx * cos(garage.a) - dz * sin(garage.a)) < 1.9 } /* room in front to pull out */, mine = stand('hatch', '#d8b13a', garage, { name: 'mobilmu', owner: 'player' }); for (const p of lots) if (!ahead(p)) { const k = pilihMobil(TEPI, rnd.next()); stand(k, rnd.pick(bentuk(k).cat), p, { isi: abs(p.x * 7.13 + p.z * 3.77) % 1 }) }
  rides.parkScooters(racks.filter(s => !ahead(s)), 11, s => pilihMotor({ ...TEPI, kafe: BLOCKS.some(b => b.use === 'kuliner' && b.p.some((a, i) => segDist(s.x, s.z, a, b.p[(i + 1) % b.p.length]).d < 9)) }, abs(s.x * 5.17 + s.z * 9.31) % 1)); const homes = new Map(rides.all.map(r => [r, { x: r.x, z: r.z, a: r.heading } as Spot]))

  await step('Memanggil warga'); const traffic = new Traffic(world, scene, new Rng(71), { cars: set.picture.cars, scooters: set.picture.scooters }), crowd = new Crowd(world, scene, new Rng(40), set.picture.people), folk = new Townsfolk(crowd, scene, set.picture.people), roads = new Roads(traffic), hid = (x: number, z: number) => { const dx = x - cam.position.x, dz = z - cam.position.z, L = hypot(dx, dz); return L > 9 && (dx * dirV.x + dz * dirV.z) / L < .4 }, near = (x: number, z: number, far: number) => clamp(1.1 - hypot(x - pos.x, z - pos.z) / far)
  /** Vehicles in the traffic, and those that were knocked out of it. */
  crowd.hidden = hid; const unseen = (traffic.eyes = new Unseen(cam, wallOf(world), world.h)); const ends = region && new Ends(region, rides, homes, hid), walks = region && new Walks(region, crowd as never, ends), pembeli = region && new Pembeli(region, crowd), parking = new Parking({ world, net: traffic.net, rides, fleet: Fleet.of(scene), eyes: unseen, models, homes, crowd, stand: (k, paint, at, rupa) => stand(k, paint, at, { rupa }), scrap: r => scrap(r), stray: r => stray(r), hurt: r => { const d = matter.crash.damage(r); return d.smoke > 0 || d.lamps.some(l => l) || Object.values(d).some(v => typeof v === 'number' && v > .02) } }), rest = new Rest(scene, region, { free: (x, z, r) => crowd.free(x, z, r), stand: (x, z, r, y) => !world.inside(x, z) && !world.collide({ x, z }, r, y + .42) && !crowd.parks?.(x, z, r), busy: (x, z, r) => traffic.flow.near(x, z, r) || parking.plan.at(x, z, .24) || rides.all.some(v => { if (!v.car || abs(v.x - x) > 7 || abs(v.z - z) > 7) return false; const m = v.car.m.spec, S = sin(v.heading), C = cos(v.heading), X = x - v.x, Z = z - v.z; return abs(X * S + Z * C) < m.L / 2 + .3 && abs(X * C - Z * S) < m.W / 2 + .3 }) /* whoever put it there, a bus is as long as it is */, behind: hid, road }, world as never), ramai = new Ramai(crowd, seeing(cam, world, region?.held ?? null), road, rest, new Rng(83)), /** footpaths by place: the old town as one, then the squares round it */ paths = function* (): Generator<[string, typeof crowd.ways]> { yield ['kota', crowd.ways]; if (walks) yield* walks.done() as Iterable<[string, typeof crowd.ways]> }; ramai.height = rest.height = world.base; ramai.served = (x, z) => shops.reduce((n, s) => n + (abs(s.serve.x - x) < 20 && abs(s.serve.z - z) < 20 ? 1 : 0), 0); ramai.busy = () => !!region && (!region.settled(pos.x, pos.z) || !walks || walks.stats.wait > 0 || rest.busy); ramai.covered = () => veil.on; crowd.guide = ramai; crowd.others = () => folk.all.filter(m => !m.w); crowd.calm = rest; casting.around = (x, z) => traffic.flow.round(x, z); if (region) { casting.beyond = (x, z) => kindOf(region, x, z, ends); scene.add(ends.group) } const drivers: Aftermath = new Aftermath(scene, roads, traffic, { flee: (a, x, z) => combat.flee(a, x, z), rides, place: ground, people: folk, bus, held: r => matter.crash.holds(r), damage: r => matter.crash.damage(r), mend: g => matter.crash.mend(g), mine: () => driving, afoot: () => !driving && spill <= 0 && hero.state !== 'door', foot: { ...ground, collide: (p, r) => { const a = world.collide(p, r), b = rides.block(p, r); return a || b } }, provoke: a => combat.provoke(a), hid: (x, z) => hid(x, z) || hypot(x - pos.x, z - pos.z) > 210, horn: (x, z) => snd.horn(near(x, z, 45)), tick: k => snd.tick(k), taken: r => stray(r) }); warmCabins(models); Heat.warm(); const remBerat = new RemBerat(), cabins = new Cabins(5), qte = new Qte(() => (snd.muted ? null : snd.c))
  const dinas = new Parkiran(region, { rides, mobil: (k, cat, at) => stand(k, cat, at, { isi: abs(at.x * 7.13 + at.z * 3.77) % 1 }), collide: wheels.collide, h: roadY, road, mata: cam.position, ray: (o, d, m) => space.ray(eo.copy(o), ed.copy(d), m), dekat: (x, z) => space.ready(x, z), belakang: hid, gelap: () => !away || veil.on, lepas: r => stray(r), pulih: r => matter.crash.mend(r) }, tetap), sirene = new Sirene(scene, snd); veil.also = t => !dinas.sibuk && (t > 5 || !(ramai.filling || ramai.busy() || parking.busy))
  // every open front and every cart that sells something becomes a shop, all from the one template in shops.ts. One without a free way to its counter stays scenery
  const land: Place = { h: roadY, collide: (p, r) => world.collide(p, r), road }, shops: Stall[] = [], turned: string[] = [], close = (p: XZ) => shops.filter(q => hypot(q.serve.x - p.x, q.serve.z - p.z) < 24), open = (s: Stall) => { const c = checkShop(s, land, close(s.serve)); if (c.ok) shops.push(s); else turned.push(`${s.name}: ${c.bad.join(', ')}`) }, SELLS: Record<string, Trade> = { pot: 'bakso', ice: 'es', grill: 'nasi', corn: 'jagung', candy: 'oleh', fruit: 'buah', fry: 'gorengan', tea: 'jahe', glass: 'es' }
  for (const f of world.fronts) { const s = sold(f.name, f.goods); if (s) open(shopFromFront({ ...frontOf(f.a, f.b, f.set, f.kind), top: f.top }, f.goods, { ...s, name: f.name, seats: f.seats, place: land, others: close({ x: f.a[0], z: f.a[1] }) })) }
  for (const c of world.carts) { const s = sold(c.name, c.what && SELLS[c.what]); if (s) open(stallAt(c, s.trade, { ...s, name: c.name, line: world.carts.some(o => o !== c && hypot(o.x - c.x, o.z - c.z) < 4) ? 1 : 3, parasol: c.parasol, seats: c.seats, place: land, others: close(c) })) }
  const sd = await sidak; if (sd) { shops.push(sd); world.pintu = (p, r, over) => sd.daun.collide(p, r, over) } // the one shop outside the old town that has people of its own
  /** Doors are open to them, and whoever looks for a way through the new land (r > .2) keeps off garden walls: those are thinner than a step and only count from below. */ const jalan: Place = { ...land, collide: (p, r) => { if (r < .2 || inTown(p.x, p.z) || sd?.daun.porch(p)) return world.collide(p, r, undefined, true); const a = world.collide(p, r + .2, undefined, true); return world.rim(p, r + .14) || a } }
  const life = new Life(scene, jalan, folk, shops, bus, new Rng(5)), bara = new Bara(scene); life.hid = (x, z, wide = .4) => unseen.cut || unseen.hid(x, z, wide, 1.7)
  const me = new Cast(castLook(PLAYER)); scene.add(me.g)
  const hero = new Player(me, space, world.base, (p, q, over) => world.collide(p, q, over)), tops = new Tops((x, z, r, into) => { for (const q of rides.all) if (q.car && abs(q.x - x) < r && abs(q.z - z) < r) into.push(q); for (const q of drivers.near(x, z, r)) into.push(q) }), flat = Person.ground!, rig = new Rig(cam, space, world.h, world.solids), pos: XZ = { x: START.x, z: START.z }, now: Now = { hour: HOUR, rain: 0, player: { x: 0, z: 0, heading: START.a, speed: 0, ride: null, person: me } }

  hero.climbs(tops); Person.ground = (x, z, near) => { const y = flat(x, z, near); if (!tops.any) return y; const c = tops.at(x, z); return c > y && c <= near + .4 ? c : y } /* shoes on a bonnet */
  comp.prepare() /* vehicles and people */; await step('Memanggil Reksa Kota'); let clock = 0, shotT = -99
  const lamp = (x: number, z: number) => { let d = 1e9; for (const l of world.lamps) d = min(d, abs(l.x - x) + abs(l.z - z)); return max(clamp(1.15 - d / 11), region.lamps?.lit(x, z) ?? 0) }
  /** People who come after you walk round vehicles too, parked ones and those in traffic. */
  const wade = (p: XZ, r: number) => world.collide(p, r, hero.wet > .04 ? WADE : DRY) /* no basin saves you from people who are after you */, foot: Place = { h: ground.h, collide: (p, r) => { const a = wade(p, r), b = rides.block(p, r); return a || b }, road }, block = (p: XZ, r: number) => { let hit = false; for (const q of drivers.near(p.x, p.z, r + .4)) hit = shove(p, r, q) || hit; return hit }
  rest.alarm = (q, side, t) => { if (!driving || t > 1.1 || side > (driving.car ? driving.car.m.spec.W / 2 : .4) + .35) return false; /* somebody who runs past on foot frightens nobody, and neither does a vehicle that only passes */ const a = folk.all.find(m => m.w === q); if (!a || a.by) return false; combat.flee(a, pos.x, pos.z, 'awas', 2.5); return true }
  const eyes = hero.finder(), hops = new Hops(eyes, (p, r, y) => world.collide(p, r, y), (x, z, y) => exact(x, z, y), (x, z) => space.ready(x, z), a => folk.give(a)), over = (a: Actor, x: number, z: number) => hops.over(a, x, z), sapaan = new Sapaan(folk, bus, () => sky.night), manners = new Manners(folk, bus); eyes.taken = (x, z, r) => { const q = { x, z }; return hypot(x - pos.x, z - pos.z) < r + .3 || wade(q, .27) /* they stay there: the way they walk, everything holds */ || rides.block(q, r) || block(q, r) }
  const heat = new Heat(foot, folk, bus, new Rng(77), { drivers, clear: eye, light: lamp, patrol: true, block, over, sandal: (a, r, lepas) => orang.sandal.minta(a, r, lepas) })
  const tempat = new Tempat(region.squares), worship = quietPlaces(region.squares, world['homes'].filter(h => h.k === 'langgar').map(h => ({ x: h.x, z: h.z, r: 9 }))), quiet = (x: number, z: number) => worship(x, z) || tempat.near(x, z, 45) === 'sekolah' /* houses of worship, the hospital and the school: nobody fights there, nothing burns there */
  const counters = life.desks.map(d => ({ trade: d.trade as string, get open() { return d.state !== 'shut' }, serve: d.s.serve, keeper: d.s.keeper })), hang = new Hangouts({ scene, crowd, folk, bus, place: ground, rides, shops: () => counters, hid, calm: quiet, suits: (k, x, z) => casting.belongs(k, x, z), count: k => casting.came(k) }); life.settled = a => hang.has(a)
  warmFight(); warmWeapons(); const state = new State(); { const all = region.names.bangun ?? [], net = new Jarak([...world.roads /* the streets of the old town are not in region.roads */, ...region.roads]); state.places(all); state.jauh = (a, l) => net.dari(a, l) } const loosen = (a: Actor) => { if (a.by === 'heat') { heat.lose(a); folk.give(a) } else if (a.by === 'life') life.letGo(a); else if (a.by === 'sopir') drivers.lose(a); else if (a.by === 'penadah' || a.by === 'pemilik') penadah.lose(a); else if (a.by === KAMI) orang.lose(a); else if (a.by === 'benda') benda.lose(a); else if (a.by === 'seragam') seragam.lose(a); else pol.lose(a); return !a.by || missions.lend(a) }, combat = new Combat({ ...ground, collide: (p, r) => { const a = world.collide(p, r, abs(p.x - hero.x) < 1 && abs(p.z - hero.z) < 1 ? hero.y + (hero.y > world.base(hero.x, hero.z) + .3 ? PERCH : STEP) : undefined), b = rides.block(p, r), c = block(p, r); return a || b || c } } /* a fight on a bench, on a wall or in the fountain stays there */, folk, bus, ray, new Rng(31), { posts: (x, z, r, low) => matter.posts(x, z, r, low), part: (f, reach, arc) => smash.near(f, reach, arc), calm: quiet, free: loosen, stall: a => life.stallOf(a), purse: a => penadah.dompet(a) ?? orang.dompet(a), tough: a => a.by === 'penadah', pocket: unarmed, temper, heart, peaceful, carer, rides: (x, z, r) => rides.all.filter(q => hypot(q.x - x, q.z - z) < r) }), pistol = new Pistol(combat, ground, folk, ray, new Rng(32), scene), view = new FightView(combat, scene, { worn: true }), vantage = new Vantage(combat, ground, ray), pad = new Pad(); pistol.muzzle = view.muzzle
  /* soldier, doctor, school kitchen, priest and monks at work */ const seragam: Seragam = new Seragam({ folk, bus, collide: foot.collide, h: ground.h, edge: (x, z) => road(x, z).d, rides, held: r => rides.riding === r || matter.crash.holds(r), quiet: () => combat.still, busy: () => frozen() || state.out }); casting.close = (x, z) => tempat.near(x, z, 100)
  const pol: Police = new Police(scene, { ...ground, collide: (p, r) => (r < .4 ? wade(p, r) : world.collide(p, r)) }, traffic.net, rides, folk, bus, heat, new Rng(88), { drivers, over, post: { x: 98.6, z: -84.8, a: -.64 } /* landmarks.ts, police() */, mend: r => matter.crash.mend(r), sirene: () => traffic.sirene, models, clear: eye, light: lamp, armed: () => (combat.me.hand !== 'pistol' ? 0 : clock - shotT < 4 ? 2 : 1), hurt: (n, from) => state.hurt(n, 'tembak', from), shot: (a, b) => { combat.noise('shot', a, 1); pistol['fx']?.shot(a, b, atan2(b.x - a.x, b.z - a.z), rnd) } })

  await step('Menaruh barang jatuh'); const keys = new Keys(set.now.keys), hud = new Hud(bus, cam), mini = new Minimap(world), vitals = new Vitals(state, keys), pickups = new Pickups(scene, solid, state, bus, new Rng(5), TOWN, combat.loose); pickups.warm(); state.listen(bus)

  /* ---- what the player sits on, walks to or fiddles with ---- */
  let beaten: Parameters<State['knockOut']>[0] | null = null, driving: Ride | null = null, seated = 9, busy: Ride | null = null, spill = 0, jog = false, free = false, drag = false, sat = false, street: number | null = null; const hands = new Steps(hero), others: Bump[] = []
  const held = () => !!heat.held || pol.held, frozen = () => vitals.busy || hud.busy || missions.freeze || held() || veil.on
  const off = (force = false) => {
    const r = driving; if (!r) return; const s = rides.dismount(r, force); if (!s) { hud.note('Berhenti dulu, baru turun.'); return } driving = null; hero.hidden = false
    if (r.car) { cabins.alight(); if (!force) hero.leave({ x: r.x, z: r.z, heading: r.heading, w: r.car.m.spec.W, seatZ: doorOf(r.car), free: p => !ground.collide({ x: p.x, z: p.z }, .3) }); if (!doorless(r.car)) snd.door() } if (!r.car || force) hero.put(s.x, s.z, s.a)
  }
  /** Vehicles out of the traffic that you left somewhere: they have no parking place of their own. A few may stand about, the others are towed away while nobody is near. */
  const strays: Ride[] = [], scrap = (r: Ride) => { const i = strays.indexOf(r); if (i >= 0) strays.splice(i, 1); if (r.car) { cabinOf(r.car)?.close(); const k = parked.indexOf(r.car); if (k >= 0) parked.splice(k, 1) } rides.forget(r) }, stray = (r: Ride) => { if (homes.has(r) || strays.includes(r)) return; strays.push(r); if (r.car && !parked.includes(r.car)) parked.push(r.car); if (strays.length > 6) { const o = strays.find(q => q !== driving && hypot(q.x - pos.x, q.z - pos.z) > 90); if (o) scrap(o) } }
  const aboard = (r: Ride) => { driving = r; seated = 0; busy = null; jog = false; hero.hidden = !!r.car }
  /** Room to stand right beside it? In a tight row of scooters there is none, and you pull it out from the end. */
  const room = (r: Ride, side: number) => { const [hw] = half(r), l = side * (hw + .3), x = r.x + cos(r.heading) * l, z = r.z - sin(r.heading) * l, p = { x, z }; if (world.collide(p, .25) && hypot(p.x - x, p.z - z) > .06) return false; lumps.length = 0; return !rides.bodies(x, z, 2, lumps).some(o => hypot(o.x - x, o.z - z) < o.r + .24) }, lumps: Solid[] = []
  /** Up to a parked vehicle, the mini game if it is not ours, and on. `tried`: how many ways round have failed already. */
  const borrow = (r: Ride, tried = 0) => {
    busy = r; const s = sin(r.heading), c = cos(r.heading), dx = pos.x - r.x, dz = pos.z - r.z, l = dx * c - dz * s > 0 ? 1 : -1, f = dx * s + dz * c > 0 ? 1 : -1, ways: [number, number][] = r.car ? [[-1, 0]] : [...[l, -l].filter(q => room(r, q)).map(q => [q, 0] as [number, number]), [0, f], [0, -f]], [side, end] = ways[tried], e = end * (half(r)[1] + .42)
    const go = () => { if (r.car) hero.board({ x: r.x, z: r.z, heading: r.heading, w: r.car.m.spec.W, seatZ: doorOf(r.car) }, () => { rides.mount(r, me); cabins.board(r.car!, me); if (!doorless(r.car)) snd.door(); aboard(r) }); else { rides.mount(r, me); aboard(r) } }
    hands.go(end ? [{ x: r.x + s * e, z: r.z + c * e }] : around(r, pos, side as 1 | -1, r.car ? .42 : .3, r.car ? doorOf(r.car) : 0), end ? r.heading + (end > 0 ? PI : 0) : r.heading - side * PI / 2, ok => { if (!ok && (r.car || !hands.blocked || reach(r, hero.x, hero.z) > .45) /* right against it is near enough */) { busy = null; if (hands.blocked) { if (tried + 1 < ways.length) borrow(r, tried + 1); else hud.note(BLOCKED) } return } if (!rides.locked(r)) return go(); heat.fiddle = r; void rides.unlock(r, qte).then(won => { heat.fiddle = null; if (won && !frozen() && !driving && !state.out) go(); else busy = null }) })
  }
  const take = new Takeover({ scene, place: ground, people: folk, drivers, rides, cabins, bus, hero, door: () => { if (!doorless(take.ride?.car)) snd.door() }, got: r => { aboard(r); stray(r) }, key: () => keys.name('use'), hid })
  life.pose = strike; life.keys = { use: () => keys.name('use'), choose: () => keys.name('choose') }; life.onStand = s => hero.put(s.x, s.z, s.a); life.onSay = (who, text) => { if (giliran(bus).boleh(who, text)) bus.emit({ t: 'shout', who, text }) }; life.segar = s => giliran(bus).segar(s); life.pay = p => state.pay(p, 'belanja'); life.onMeal = m => state.eat(m.item)
  /** Breaks off whatever you were doing with your hands. */
  const stop = () => { qte.cancel(); take.cancel(); hands.stop() }
  /** Put down somewhere, on foot, with nothing in progress. */
  const calm = () => { stop(); const left = take.stop(); if (left) stray(left); if (life.busy) life.quit(); busy = null; if (driving) off(true); matter.calm(); petasan.clear(); spill = 0; strike(me, '', 0); hero.hidden = false; jog = false; admin.calm(); seragam.reset(); benda.calm(); heat.reset(); pol.reset(); orang.calm(); keys.clear() }
  /** Woken up in front of a hospital or a police post: somebody may have parked there meanwhile. The nearest free spot along the pavement, never on the asphalt; null when it is free as it is. */
  let bangun: Spot | null = null; const lega = (s: Spot): Spot | null => { const S = sin(s.a), C = cos(s.a); for (const u of [0, .7, -.7, 1.4, -1.4, 2.2, -2.2, 3.2, -3.2, 4.4, -4.4, 6, -6, 8, -8]) for (const v of [0, .35, -.35, .8]) { const x = s.x + C * u + S * v, z = s.z - S * u + C * v, p = { x, z }, q = world.road(x, z); if (q.d < (q.r && !inTown(x, z) && region.land.kerb(x, z) <= 0 ? q.r.walk + .1 : .3) /* without a kerb the strip beside the road is painted like the road */ || world.collide(p, .35) || rides.block(p, .4)) continue; return u || v ? { x, z, a: s.a } : null } return null }
  let tiba: Spot | null = null; /* just put down there: as soon as the ground is there, look whether that is inside somebody's house */ let away = false; /* true once the game has begun: from then on whoever is put down far away waits until it is drawn there */ const place = (at: Spot) => { const far = hypot(at.x - pos.x, at.z - pos.z) > 40; matter.calm(); pos.x = at.x; pos.z = at.z; world.collide(pos, .35); hero.put(pos.x, pos.z, at.a); const P = now.player; P.x = pos.x; P.z = pos.z; P.heading = at.a; P.speed = 0; P.ride = null; state.d.at.x = pos.x; state.d.at.z = pos.z; state.d.at.a = at.a; combat.drive.own = false; rig.yaw = at.a + PI; rig.pitch = .15; rig.snap(); seated = 9; tiba = { x: at.x, z: at.z, a: at.a }; if (away) veil.arrive(pos.x, pos.z, far) }
  traffic.standing = (x, z, r, into) => rides.bodies(x, z, r, into as Solid[]); rig.veil = life.veil; rig.over = (x, z) => { let y = -Infinity; const at = (r: Ride) => { if (r.car && r !== driving) y = max(y, r.car.g.position.y + r.car.m.spec.H + .75 - max(0, reach(r, x, z)) * .9) }; for (const r of drivers.near(x, z, .8)) at(r); for (const r of rides.all) if (r.car && !r.driver && abs(r.x - x) < 4 && abs(r.z - z) < 4 && reach(r, x, z) < .8) at(r); return max(y, driving ? y : smash.peek(pos, x, z)) }
  /** Both hands free for whatever E means here. */
  const idle = () => !frozen() && !state.out && !qte.active && !hands.on && !take.active && !hero.busy && hero.state !== 'air' && spill <= 0 && !combat.drive.own
  /* ---- what E does here, decided in one place, so the line on the screen never lies ---- */
  type Offer = { k: '' | 'off' | 'pick' | 'life' | 'jack' | 'ride'; r: Ride | null }; const offer: Offer = { k: '', r: null }, FIRST = .35
  const see = () => {
    offer.k = ''; offer.r = null; if (!idle()) return offer; if (driving) { offer.k = 'off'; offer.r = driving; return offer } if (life.busy) { offer.k = 'life'; return offer }
    const a = me.heading, n = life.near(), shop = !!n || life.hint().length > 0; let best = 9; if (shop) { best = n ? n.state === 'open' ? worth(pos, a, n.s.keeper, .5) : 8.9 /* closed: only when there is nothing else */ : .9; offer.k = 'life' } if (pickups.near && best > FIRST) { best = FIRST; offer.k = 'pick' }
    const hit = smash.mine, p = hit && rides.all.includes(hit) && reach(hit, pos.x, pos.z) < 2.2 && sin(a) * (hit.x - pos.x) + cos(a) * (hit.z - pos.z) > 0 ? hit : rides.nearest(pos.x, pos.z, 1.5, a); if (p && !p.driver && !hang.on(p) && !penadah.milik(p)) { const w = worth(pos, a, p, reach(p, pos.x, pos.z)); if (w < best) { best = w; offer.k = 'ride'; offer.r = p } }
    for (const j of drivers.near(pos.x, pos.z, 2.1)) if (j.speed < 2.6 && !tenang(jenisKendaraan(j))) { const w = worth(pos, a, j, reach(j, pos.x, pos.z)); if (w < best) { best = w; offer.k = 'jack'; offer.r = j } } return offer
  }
  const use = () => {
    snd.start(); if (take.active) { take.press(); return } const o = see(); if (o.k === 'off') off(); else if (o.k === 'pick') pickups.press(); else if (o.k === 'jack') take.start(o.r!); else if (o.k === 'ride') borrow(o.r!); else if (o.k === 'life') { const t = life.use(); if (t) hud.note(t) }
  }

  /* ---- missions ---- */
  /** Whatever is parked in the very place where a story needs its own vehicle goes. */
  const lapang = (at: Spot, car: boolean, r?: Ride) => { for (const q of [...rides.all]) if (q !== r && !q.driver && q !== driving && q !== mine && q.owner === 'someone' && hypot(q.x - at.x, q.z - at.z) < (car || q.car ? 2.9 : 1.3) && !missions.titipan(q)) scrap(q) }
  const missions: Missions = new Missions({
    place: solid, people: folk, money: () => state.d.money, pay: n => { if (n < 0) state.pay(-n, 'misi'); else state.earn(n, 'misi') }, heat: () => heat.level, chase: n => pol.call(clamp(n, 1, 4) as 1 | 2 | 3 | 4), calm: () => { heat.reset(); pol.reset() },
    busy: () => menu.open || vitals.busy || hud.busy || held() || qte.active, put: at => { calm(); place(at) }, day: () => (state.d.day - 1) % 7, skipTo: h => state.skip((h - state.d.hour + 24) % 24),
    ride: (kind, at, name, o) => { const owner = o?.curian ? 'someone' : 'player'; lapang(at, kind === 'car'); if (kind === 'car') return stand(o?.model ?? 'hatch', o?.warna ?? '#7f8590', at, { name, owner }); rides.parkScooters([at], [...name].reduce((n, c) => n + c.charCodeAt(0), 0), undefined, o?.model ? { jenis: o.model, paint: o.warna ?? '#8f2620' } : undefined); /* the name decides the colour, so it is the same one after loading */ const r = rides.all[rides.all.length - 1]; r.name = name; r.owner = owner; return r },
    sold: () => (penadah['nota'] && hypot(pos.x - penadah.di.x, pos.z - penadah.di.z) < 40 ? null : penadah['beli']) /* once he has counted out the money, or you did not wait for it */,
    moveRide: (r, at) => { lapang(at, !!r.car, r); rides.put(r, at) }, dropRide: r => { if (driving === r) off(true); scrap(r) },
    mood: a => { const f = combat.has(a); return !f ? 'biasa' : f.ko ? 'tumbang' : f.role === 'plead' || f.role === 'run' || f.role === 'slip' || f.role === 'back' || f.role === 'duck' || f.role === 'crawl' ? 'takut' : 'biasa' }, provoke: a => { missions.lend(a); combat.provoke(a) }, free: a => { heat.lose(a); pol.lose(a); combat.forget(a); folk.give(a) }, armed: () => combat.armed, eat: n => state.eat(n), heal: n => state.heal(n), clear: eye, save: () => saves.soon(),
  }, bus), missionView = new MissionView(scene, missions, roadY, { audio: () => (snd.muted ? null : snd.c) }); missions.talk.ray = ray; missions.warm()
  /* ---- the man who buys vehicles, see game/penadah.ts ---- */
  const penadah: Penadah = new Penadah({
    scene, region, h: roadY, tanah: world.h, collide: solid.collide, hid, near, rides, people: folk, traffic, bus, state, talk: missions.talk, snd, homes, damage: r => matter.crash.damage(r), mend: g => matter.crash.mend(g), held: r => matter.crash.holds(r), driving: () => driving, mine, heat: () => heat.level, jaga: r => pol.owns(r),
    titipan: r => missions.titipan(r), buang: scrap, sibuk: () => frozen() || menu.open || !!state.out || qte.active, night: () => sky.night, note: s => hud.note(s), simpan: () => saves.soon(),
    naik: r => { if (busy === r && hands.on) stop(); return busy === r || hero.busy }, pandang: () => rig.yaw + PI, layar: p => p.project(cam), ditahan: () => held() || hud.busy || vitals.busy || !!state.out, lawan: a => combat.has(a),
  }); mini.more.push(penadah.tanda, ...(region.names.bangun ?? []).map(b => { const [color, draw] = ICON[b.jenis === 'sakit' ? 'hospital' : 'police']; return { x: b.tx, z: b.tz, label: b.nama, color, draw } })); penadah.cacatLain(r => bekasPukulan(smash.wear(r)))
  /* ---- small details of rain, engines, the horn and one cat, see game/detail/benda.ts ---- */
  const benda: Benda = new Benda({
    scene, region, space, tanah: ground.h, collide: solid.collide, road, hid, near, mata: cam.position, rides, people: folk, crowd, traffic, drivers, life, heat, pol, combat, sky, snd, bus, state, me, hero, pos,
    driving: () => driving, naik: () => busy, rusak: r => { const d = matter.crash.damage(r); return max(d.front, d.smoke) }, jatuh: () => spill > 0, sibuk: () => frozen() || menu.open || !!state.out, misi: () => !!missions.running, soft: (x, z) => hero.green > 0 || soil(x, z) === 'soft' || (road(x, z).d > 1.4 && space.floor(x, z, world.h(x, z) + .6) < world.h(x, z) + .02),
  }, () => !!driving && keys.held('horn'))

  /* ---- people who remember you, see game/detail/orang.ts ---- */
  const orang: Orang = new Orang({
    scene, cam, place: foot, land, block, people: folk, rides, life, shops, pickups, state, bus, snd, ray, siap: (x, z) => space.ready(x, z), nama: (x, z) => world.placeName(x, z), gang: (x, z, tepi = 2.5) => { const q = world.road(x, z); return q.r?.kind === 'lane' && q.d < tepi ? q.r.name : region.alleyAt(x, z) },
    naik: () => driving, menuju: () => busy, sibuk: () => frozen() || !!state.out || qte.active || spill > 0 || hero.busy, jatuh: () => spill > 0, plak: (x, z, body) => { snd.fight.hear('slap', x, z, body ? .6 : 1, cam.position, rig.yaw, 'slap'); if (body) snd.knock('kardus', near(x, z, 30) * .3); rig.bump(.12 * set.shake) }, gawat: () => heat.level > 0 || held() || !!state.out || combat.still < 6 || missions.freeze || missions.asking, me, kaki: hero, near, pandang: () => rig.yaw + PI,
  }); sambung(orang, benda)

  /* ---- saves and menu ---- */
  const hourNow = () => ((sky.time % 24) + 24) % 24
  const saves = new Saves({
    kota: part(rec({ hujan: num(0, 0, 1) }), () => ({ hujan: sky.rainTarget }), v => { sky.rain = sky.rainTarget = v.hujan }),
    pemain: { check: tidy, get: () => state.toJSON(), set: v => state.load(v) },
    mobil: part(rec({ x: num(garage.x, -5000, 5000), z: num(garage.z, -5000, 5000), a: num(garage.a) }), () => ({ x: mine.x, z: mine.z, a: mine.heading }), v => { if (driving === mine) off(true); rides.put(mine, v) }),
    misi: part(raw, () => missions.save(), v => missions.load(v)),
    penadah: part((v: unknown) => v ?? null /* games from before he came have none, and that is no damage */, () => penadah.save(), v => penadah.load(v)),
    orang: orang.bagian(),
  }, () => ({ place: world.placeName(pos.x, pos.z), hour: hourNow(), money: state.d.money }), TEMPLAT ? { store: memory() /* a try-out never touches the real saved game */ } : {})
  const sheet = { ...mini.sheet, streets: [...world.roads, ...region.roads].filter(r => r.name) }
  const menu: Menu = new Menu({
    canvas: el, keys, settings: set, saves, ground: world.h, sheet: () => sheet, you: () => ({ x: pos.x, z: pos.z, a: driving ? driving.heading : me.heading }), pins: () => missions.marks,
    busy: () => hud.busy || vitals.busy || missions.freeze, freed: () => admin.open || hud.busy || vitals.busy || missions.freeze || !!missions.card, hold: () => (state.out || held() ? 'Nanti dulu, lagi kacau.' : heat.level > 0 ? 'Masih dicari orang. Tunggu reda.' : hero.busy || hero.state === 'air' || qte.active || hands.on || take.active ? 'Sebentar, badannya belum diam.' : life.busy ? 'Berdiri dulu.' : ''),
    still: on => { if (on) stop(); snd.hush(on) },
    begin: how => { snd.start(); calm(); smash.clear(); combat.reset(); view.clear(); sky.time = how === 'new' ? HOUR : state.d.hour; place(how === 'new' ? START : awake(state.d.at)); casting.hour = hourNow(); crowd.renew(); vitals.fit() },
    dev: [{ id: 'dawn', run: () => (sky.time = 6.2) }, { id: 'noon', run: () => (sky.time = 10.5) }, { id: 'dusk', run: () => (sky.time = 17.2) }, { id: 'night', run: () => (sky.time = 20) }, { id: 'rain', run: () => (sky.rainTarget = sky.rainTarget ? 0 : 1), on: () => !!sky.rainTarget }, { id: 'fly', run: () => (free = !free), on: () => free },
    ],
  })
  /** Saved in the saddle or in the middle of the road: you go on at the side of it. */
  const awake = (at: Spot): Spot => { const q = road(at.x, at.z).d < .4 ? settle(solid, at, 14) : null; return q ? { ...q, a: at.a } : at }

  const admin: Admin = new Admin({
    canvas: el, cam, rig, sky, free: { get: () => free, set: on => (free = on) }, you: () => pos, ground: world.h, placeName: (x, z) => world.placeName(x, z), roads: () => sheet.streets, mark: () => menu.mark, state, rides, driving: () => driving, awake: () => !menu.open && !state.out,
    put: at => { const V = driving as Ride | null; if (V) { const q = { x: at.x, z: at.z }; world.collide(q, 1); at = { ...q, a: at.a }; rides.put(V, at); pos.x = at.x; pos.z = at.z; rig.yaw = at.a + PI; rig.pitch = .15; rig.snap(); veil.arrive(at.x, at.z) } else { stop(); if (life.busy) life.quit(); place(at) } },
    hour: () => { casting.hour = hourNow(); crowd.renew() }, law: { level: () => heat.level, report: n => heat.report(n, pos.x, pos.z), reset: () => { heat.reset(); pol.reset() } },
  })
  /* ---- who tells whom ---- */
  /** Shows the money without the little sum next to it: nothing was earned by loading a game. */
  const purse = () => { (hud as unknown as { purse: number }).purse = NaN; hud.money = state.d.money }
  state.on(c => {
    if (c.t === 'money') hud.money = c.v; else if (c.t === 'time' && c.skipped) { sky.time = c.hour; casting.hour = hourNow(); crowd.renew() } else if (c.t === 'load') purse()
    else if (c.t === 'down') { stop(); if (life.busy) life.quit(); missions.died(); seragam.fell() } else if (c.t === 'wake') { const r = driving ?? heat.bill.ride; calm(); if (r && c.fate.kind === 'police') { const h = homes.get(r); if (h) rides.put(r, h); else if (strays.includes(r)) scrap(r) } combat.recover(state.d.health / 100); view.clear(); place(c.fate.at); bangun = c.fate.at; if (c.fate.kind === 'hospital') seragam.woke(c.fate.at); saves.soon() }
  })
  bus.on(e => { if (e.t === 'caught') { const di = state.nearest('police'); hud.caught(heat.bill, di.nama, () => state.arrest(heat.bill, di)) } if (e.t === 'crime' && e.what === 'alarm' && !e.ride?.driver) for (let i = 0; i < 3; i++) setTimeout(() => { if (!menu.paused) snd.horn() }, i * 420) })
  const law = new Law({ bus, heat, pol })
  combat.onBeaten = b => (beaten = b); /* the fight is still in its update: you are carried off right after it */ combat.onTrouble = (kind, x, z, loud) => { if (hud.busy || state.out) return; if (kind === 'shot') { shotT = clock; drivers.scare(x, z); life.gunshot({ x, z }); benda.tembak(x, z) } law.trouble(kind, x, z, loud); orang.tetangga.ribut(x, z) }; combat.onJolt = (k, x, z, lift) => rig.bump(k * (x || z ? 1 : .8) * set.shake, x, z, lift); combat.onNoise = (n, x, z, k, how, who) => snd.fight.hear(n, x, z, k, cam.position, rig.yaw, how, who?.p.look)
  me.onStep = (_, hard) => (hero.wet > .04 ? snd.splash(hard > 0 ? 1.6 : 1) : snd.step(hard, hero.green ? 'soft' : soil(pos.x, pos.z))); hero.onLand = k => { rig.bump(k * set.shake); snd.thud(k); state.fall(k) }
  /* ---- crashes, falls and loose things: everything with weight ---- */
  const base = envFrom(space, (p, r) => world.collide(p, r), world.h), matter: Matter = new Matter({ // vehicles get the walls that rides.ts knows, people and things the drawn ones too
    scene, ground: base, road: { ...base, wall: (p, _, r) => wheels.collide(p, r) }, rides, people: folk, drivers: roads, hero, bus, kids: () => folk.kids, mine: () => driving, off: () => { const r = driving; if (r) { hero.x = pos.x = r.x; hero.z = pos.z = r.z; hero.y = r.g.position.y } /* or the picture jumps for a frame to where you got on */ driving = null; cabins.alight() }, can: () => !frozen() && !state.out && !qte.active && !hands.on && !take.active && !combat.me.down && !pol.yielded && !free,
    knocked: r => drivers.knocked(r), knock: k => drivers.knock(k), stray, free: a => { if (combat.has(a)?.down) return; loosen(a); if (a.by === 'combat') { combat.forget(a); folk.give(a) } }, up: (p, r) => pol.stood(p) || drivers.up(p, r),
    sound: (n, k) => snd.knock(n, k), shake: k => rig.bump(k * set.shake), hurt: (k, how) => { if (how === 'fall') state.hurt(k * 38, 'jatuh'); else state.crash(k, how) },
  }), { props } = matter; combat.onHit = (f, q, _, shock, x, z) => { if (!q) matter.blow(f, x, z, shock) }; pistol.onBullet = (from, to, dir) => matter.shot(from, to, dir)
  const gunfire = new Gunfire({ rides, drivers, tip: (r, side, sec) => matter.tip(r, side, sec), police: r => pol.owns(r), alight: r => pol.release(r), shot: (a, zone, x, z) => combat.shot(a, zone, x, z), crime: (q, ride) => law.hit(q, ride), sound: (n, k, q) => snd.knock(n, near(q.x, q.z, 50) * k) }); pistol.cars = gunfire; bus.on(e => { if (e.t === 'crime' && e.what === 'carjack' && e.victim) gunfire.hauled(e.victim, e.ride) })
  const smash = new Smash({ scene, rides, matter, drivers, people: folk, bus, list: (x, z, r) => [...rides.all.filter(q => abs(q.x - x) < r && abs(q.z - z) < r), ...drivers.near(x, z, r)].filter(q => !tenang(jenisKendaraan(q))), sound: (n, k, q) => snd.knock(n, near(q.x, q.z, 45) * k), horn: q => snd.horn(near(q.x, q.z, 45), klakson(q as Ride)), shake: k => rig.bump(k * set.shake), seen: (r, x, z) => law.broke(r, x, z), hit: r => law.hit(r, r), hop: (f, x, z) => combat.leap(f, x, z) }); combat.onDent = smash.blow; if (ends) ends.lend = r => matter.crash.mend(r);
  const motorHidup = new MotorHidup({ scene, rides, matter, traffic, h: ground.h, collide: (p, r) => world.collide(p, r), walk: (look, at) => { const a = folk.add(look, at); folk.give(a); combat.flee(a, at.x, at.z) } }); penadah.cacatLain(motorHidup.luka.cacat)
  const petasan = new Petasan({ scene, combat, view, state, folk, rides, bus, snd, place: ground, ray, floor: (x, z, y) => Person.ground!(x, z, y), quiet, alarm: r => smash.startle(r), loud: near, look: () => atan2(dirV.x, dirV.z), shake: k => rig.bump(k * set.shake), night: () => sky.night, key: () => keys.name('strike') }) // a prank: nobody touched means nothing happened
  putOut(props, shops, land, (crowd as unknown as { ways: Parameters<typeof putOut>[3] }).ways) // chairs, crates and cones, each at the shop it belongs to, and the bicycles at the snack carts

  /* ---- keys and mouse ---- */
  addEventListener('keydown', e => { if (!menu.open && !hud.busy && e.code === 'Escape' && (hands.on || take.step === 'walk' || take.step === 'tug')) { stop(); e.preventDefault(); e.stopImmediatePropagation(); return } if (!menu.open && missions.key(e.code, keys.is('use', e.code))) { e.preventDefault(); e.stopImmediatePropagation() } }, true)
  keys.listen(el); keys.on('use', use); keys.on('horn', () => { snd.horn(1, driving ? klakson(driving) : undefined); penadah.klakson(); benda.tekan() }); keys.on('choose', () => { if (!driving && !frozen()) life.browse() }); keys.on('jump', () => { if (!free && !frozen() && !state.out && !qte.active && !hands.on && !take.active && !life.busy && !combat.drive.own && spill <= 0) hero.jump() }); keys.on('jog', () => (jog = !jog)); keys.on('radar', () => (mini.wide = !mini.wide)); keys.on('hide', () => document.body.classList.toggle('clean'))
  el.addEventListener('pointerdown', () => { snd.start(); drag = true }); addEventListener('pointerup', () => (drag = false)); addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && !menu.open && (drag || document.pointerLockElement === el)) rig.turn(e.movementX * .0029 * set.mouse, e.movementY * .0023 * set.mouse) }); addEventListener('wheel', e => { if (!menu.open) rig.zoom(e.deltaY * .004) }, { passive: true })

  const sentuh = new Sentuh({ keys, canvas: el, turn: (x, y) => { if (!menu.open) rig.turn(x * set.mouse, y * set.mouse) }, zoom: d => { if (!menu.open) rig.zoom(d) }, mulai: () => snd.start(), driving: () => !!driving, pilih: () => !driving && !!life.near(), aim: () => combat.me.hand === 'pistol' })

  /* ---- the picture ---- */
  // a soft dark patch under every shoe nearby: the sun's shadow alone leaves people hovering a little
  const patch = document.createElement('canvas'); patch.width = patch.height = 64; { const c = patch.getContext('2d')!, g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.45, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) }
  const under = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(patch), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 120), tmp = new THREE.Matrix4(); under.frustumCulled = false; under.renderOrder = 1; scene.add(under)
  let shoes = 0; const shoe = (p: Person) => { const e = p.g.position; if (!p.g.visible || p.sit > .5 || shoes > 118 || hypot(e.x - cam.position.x, e.z - cam.position.z) > 32) return; for (const b of [13, 16]) { p.bones[b].updateWorldMatrix(true, false); const m = p.bones[b].matrixWorld.elements, a = p.g.rotation.y, x = m[12] + sin(a) * .06, z = m[14] + cos(a) * .06, y = exact(x, z, m[13]), up = clamp((m[13] - y - .1) / .5), k = (1 - up) * p.look.height; if (k < .05) continue; const w = .3 * k, l = .46 * k; tmp.set(cos(a) * w, 0, sin(a) * l, x, 0, 1, 0, y + .012, -sin(a) * w, 0, cos(a) * l, z, 0, 0, 0, 1); under.setMatrixAt(shoes++, tmp) } }
  const patches = () => { shoes = 0; if (!driving) shoe(me); for (const m of folk.all) shoe(m.p); under.count = shoes; under.instanceMatrix.needsUpdate = true }
  // where you are, for the sounds and for what your shoes sound like
  const edge = (p: P2[], x: number, z: number) => { if (inPoly(p, x, z)) return 0; let d = 1e9; p.forEach((a, i) => (d = min(d, segDist(x, z, a, p[(i + 1) % p.length]).d))); return d }, square = SITES.find(s => s.id === 'square')!.p, use2 = (u: Use, x: number, z: number, f: number) => max(0, ...BLOCKS.filter(b => b.use === u).map(b => smooth(f, 0, edge(b.p, x, z))))
  const area: Area = { square: 0, food: 0, kampung: 0, orchard: 0, field: 0, traffic: 0 }, hear = (x: number, z: number) => { const rd = world.road(x, z); area.square = smooth(38, 0, edge(square, x, z)); area.food = use2('kuliner', x, z, 26); area.kampung = use2('kampung', x, z, 26); area.orchard = use2('kebun', x, z, 30); area.field = use2('sawah', x, z, 40); area.traffic = rd.r ? smooth(34, 0, rd.d) * (rd.r.kind === 'main' ? 1 : rd.r.kind === 'street' ? .5 : .12) : 0 }
  const soil = (x: number, z: number): 'hard' | 'soft' => road(x, z).d > 3.4 && (area.orchard > .9 || area.field > .9) ? 'soft' : 'hard'; rides.earth = tanah(region, (x, z) => soil(x, z) === 'soft')
  const fit = () => { const w = innerWidth, q = innerHeight, p = renderer.getPixelRatio(); renderer.setSize(w, q); comp.setPixelRatio(p); comp.setSize(w, q); cam.aspect = w / q; cam.updateProjectionMatrix() }; let dressed = false; addEventListener('resize', () => { set.screen(devicePixelRatio); fit() }); fit(); set.on(w => { if (w === 'picture') dressed = false; if (w === 'big' || w === 'keys') vitals.fit() })

  /* ---- one step of the game ---- */
  const head = v3(), look3 = v3(), dirV = v3(), pins: Pin[] = [], carPin: Pin = { x: 0, z: 0, color: '#e0a92a', far: true }, flag: Pin = { x: 0, z: 0, color: '#ffc53d', far: true }, cost = { inti: 0, layar: 0, polisi: 0 }
  const puller = new FocusPuller(comp.lens); let uiT = 0, slowT = 0, lookT = 0, spot = '', spotT = 0, fps = 60, fov = 57, lift = 0, fixed: { p: number[]; t: number[] } | null = null, chasers = 0
  const mark = (x: number, z: number, vehicle: boolean, sees: boolean) => { const p = (polPins[chasers++] ??= { x, z, color: '' }); p.x = x; p.z = z; p.color = sees ? '#c8372d' : '#3d535e'; p.pulse = sees && vehicle; pins.push(p) }, polPins: Pin[] = [], neighbour = (a: { x: number; z: number }, _: boolean, sees: boolean) => { mark(a.x, a.z, false, sees); polPins[chasers - 1].color = sees ? '#e8792d' : '#8d7a5c' }
  const hint = () => {
    const m = missions.hint(), o = see(), r = o.r, E = keys.name('use'), quit: string[] = pol.canYield ? [keys.name('yield'), 'menyerah'] : []; if (qte.active || frozen() || state.out || free) hud.hint(...(missions.freeze ? [] : m)); else if (m.length) hud.hint(...m)
    else if (take.active || hands.on) hud.hint(...(hands.on || take.step === 'walk' ? ['Esc', 'batal'] : [])); else if (o.k === 'off') hud.hint('', `${round(abs(r!.speed) * 3.6)} km/jam`, E, 'turun', ...(quit.length ? quit : [keys.name('horn'), sirene.hint(r!)])); else if (pol.yielded) hud.hint('', 'Angkat tangan. Diam dulu.')
    else if (o.k === 'pick') hud.hint(E, pickups.near!.text, ...quit); else if (o.k === 'jack') hud.hint(E, `rebut ${r!.name}`, ...quit); else if (o.k === 'ride') hud.hint(E, rides.locked(r!) ? `"pinjam" ${r!.name}` : `naik ${r!.name}`, ...quit); else if (quit.length) hud.hint(quit[0], 'tahan buat menyerah'); else if (o.k === 'life') hud.hint(...life.hint()); else hud.hint()
  }
  const bodies = () => {
    others.length = 0; if (hero.state !== 'door' && !driving) { rides.bodies(pos.x, pos.z, 5, others); props.solids(pos.x, pos.z, 3, others) } if (!driving) for (const r of roads.near(pos.x, pos.z, 9)) { const L = r.car ? r.car.m.spec.L / 2 : .95, W = r.car ? r.car.m.spec.W / 2 : .34; for (let i = -1; i < 2; i++) others.push({ x: r.x + sin(r.heading) * i * (L - W), z: r.z + cos(r.heading) * i * (L - W), r: W }) }
    if (!driving) for (const a of folk.near(pos.x, pos.z, 6)) others.push({ x: a.x, z: a.z, r: a.by === 'jatuh' || a.by === 'jack' || combat.has(a)?.down ? .05 : .22, soft: true, who: a }); hang.solids(pos.x, pos.z, 6, others); pol.solids(pos.x, pos.z, 7, others)
  }
  function tick(dt: number) {
    clock += dt; wind.value = clock; const play = !menu.open && !frozen() && !state.out && !free, foot = !driving; keys.where = driving ? 'drive' : 'foot'; if (foot && keys.held('guard')) keys.where = 'aim'
    const f = play || free ? +keys.held('forward') - +keys.held('back') : 0, s = play || free ? +keys.held('right') - +keys.held('left') : 0, run = keys.held('run'), D = max(heat.drag, pol.drag); hero.pace = state.run; bodies(); seated += dt; spill = +matter.begin(); combat.me.felled = spill > 0; if (driving) space.warm(pos.x, pos.z) // hero.update does this on foot; without it a crash works out a whole block of houses in one frame
    // the fight goes first: it may move the player
    pad.on = play && foot && !qte.active && !hands.on && !take.active && !life.busy && !hero.busy && spill <= 0 && hero.state !== 'air' && hero.state !== 'crouch'; pad.read(keys); pad.move(pad.on ? f : 0, pad.on ? s : 0, rig.yaw); const P = now.player; combat.update(dt, now, pad); if (beaten) { const b = beaten; beaten = null; state.knockOut(b) } const own = combat.drive.own && foot; if (own) { if (hero.drop()) { const q = combat.drive; q.x = combat.me.x = hero.x; q.z = combat.me.z = hero.z } take.cancel(); if (life.busy) life.quit() } if (keys.pressed('forward') || keys.pressed('back') || keys.pressed('left') || keys.pressed('right')) { hands.stop(); if (foot) take.cancel() }
    if (spill <= 0 && take.update(dt)) { /* it walks the player to the door and pulls */ }
    else if (driving) { const r: Ride = driving; rides.drive(r, { f: free ? 0 : f * (1 - D), s: free ? 0 : s, brake: !play || keys.held('brake') }, dt, others); const x = rides.fx; if (x.bump > .25) snd.thud(x.bump * .5); snd.scrape(max(x.scrape, matter.crash.fx.scrape)) }
    else if (own) { const Q = combat.drive; hero.x = Q.x; hero.z = Q.z; { const g = hero.ground(Q.x, Q.z, hero.y); hero.y = hero.y - g < 1.6 ? max(g, hero.y - dt * 4.5) : g } /* hit half way over a fence: down, not gone */ me.heading = Q.heading; hero.slip.multiplyScalar(exp(-dt * 11)); me.g.position.set(Q.x + hero.slip.x, hero.y, Q.z + hero.slip.z); me.g.rotation.y = Q.heading; hero.speed = me.speed = Q.v; me.lookYaw = null; me.update(dt) }
    else if (spill > 0) take.update(dt) // on the ground: matter moves the player
    else if (hands.on) hands.update(dt)
    else if (life.busy) { hero.x = life.seat.x; hero.z = life.seat.z; if (!sat) { sat = true; street = shops.find(q => q.front && hypot(q.front.x - hero.x, q.front.z - hero.z) < 4.4)?.front?.a ?? null } if (street !== null) { const e = wrap(street + .45 - rig.yaw); rig.turn(-e * min(1, dt * 5), 0); if (abs(e) < .05) street = null } } // inside a shop there is only room for the camera on the street side
    else { sat = false; const still = qte.active || !play; me.lookYaw = hero.busy || still ? null : rig.yaw + PI; me.lookPitch = rig.pitch - .15; hero.update(dt, still ? IDLE : { f, s, run: run && D < .2, jog: jog && D < .45 }, rig.yaw, others); strike(me, qte.active ? 'crouchWork' : pol.yielded || held() ? 'handsUp' : penadah.tangan || hero.pose, dt) }
    const V = driving as Ride | null; pos.x = V ? V.x : hero.x; pos.z = V ? V.z : hero.z; P.x = pos.x; P.z = pos.z; P.ride = V; P.heading = V ? V.heading : me.heading; P.speed = V ? V.speed : hero.speed; now.hour = casting.hour = hourNow(); now.rain = sky.rain
    cam.getWorldDirection(dirV); gunfire.update(dt); pistol.update(dt, pad, cam.position, dirV); rig.pitch -= pistol.turn.up; rig.yaw += pistol.turn.left

    admin.carry(pos); if (admin.clip) { P.x = pos.x; P.z = pos.z } state.immune = admin.safe
    // the town
    folk.tally(); traffic.kids = folk.kids; const O = traffic.obstacles as Solid[]; O.length = 0; for (const o of rides.obstacles()) O.push(o); folk.onRoad(O, road, pos); rest.beside(O, pos.x, pos.z); pol.solids(pos.x, pos.z, 400, O); unseen.update(dt); traffic.sirene = sirene.update(dt, V, play && keys.held('horn'), sky.night); traffic.update(dt, { x: pos.x, z: pos.z, r: V ? 1.3 : .35 }); drivers.update(dt, pos); ends?.update(dt, pos.x, pos.z, now.hour); if (ends) sky.near = ends.fog; walks?.update(dt, pos.x, pos.z, ramai.covered()); pembeli?.update(dt, pos.x, pos.z, now.hour); parking.update(dt, pos.x, pos.z, now.hour); rest.rain = sky.rain; rest.update(dt, pos.x, pos.z, ramai.vx, ramai.vz, paths(), ramai.covered()); ramai.update(dt, pos.x, pos.z, dirV.x, dirV.z); dinas.update(dt, pos.x, pos.z); crowd.update(dt, { x: pos.x, z: pos.z, r: V ? 1.3 : .35 })
    let a = performance.now(); if (!hud.busy) { heat.update(dt, now); pol.update(dt, now); pol.giveUp(play && keys.held('yield'), dt) } hops.update(dt); if (play && !driving) { manners.update(dt, hero); sapaan.update(dt, P) } hang.update(dt, pos, now.hour); cost.polisi = performance.now() - a; // nobody starts a new chase while you sign the paper
    life.update(dt, now); bara.update(dt, pos, life.panggang, sky.night, sky.rain); rides.update(dt, now); penadah.update(dt, now); seragam.update(dt, { x: pos.x, z: pos.z, hour: now.hour, ride: V, gas: play && f > 0 }); orang.update(dt, now); benda.update(dt)
    folk.draw(dt, pos); hops.draw(dt); heat.gesture(dt); pol.gesture(dt); drivers.gesture(dt); penadah.gesture(dt); orang.gesture(dt); seragam.gesture(dt); view.update(dt, cam.position, dirV); matter.update(dt, sky.rain); patches(); qte.update(dt, busy ? hypot(busy.x - pos.x, busy.z - pos.z) - 1 : 0); cabins.update(dt, drivers.cars as Car[], parked, pos, { night: sky.night, rain: sky.rain, player: V ? null : pos }); benda.gesture(dt); smash.update(dt, pos); motorHidup.update(dt, pos, sky.night); world.update(clock); sky.time += dt / 90
    petasan.update(dt, pad) // after view.update: it reads where the hand is, and lays the arms of whoever covers their ears

    // the record, the finds and the missions
    a = performance.now(); state.tie(combat); state.update(dt, now, V ? V.g.position.y : hero.y); pickups.update(dt, now); missions.tombol = keys.name('use'); missions.update(dt, now); cost.inti = performance.now() - a

    // the camera
    const film = fixed ?? menu.shot, W = rides.view, sp = V ? abs(V.speed) : hero.speed, m = combat.me, low = m.act === 'fall' || m.act === 'lie' ? .95 : m.act === 'rise' ? .4 : spill > 0 ? .75 : qte.active || hero.state === 'stagger' ? .35 : 0, aim = smooth(0, 1, max(pistol.aim, petasan.aim)), fight = own || !!combat.lock; lift = lerp(lift, low, 1 - exp(-dt * 5)); vantage.update(dt, rig, foot && play && m.hand !== 'pistol')
    head.set(pos.x, (V ? V.g.position.y + W.height : (life.busy ? ground.h(pos.x, pos.z) - .3 : hero.y) + 1.5 - lift) + SHOULDER.height * aim, pos.z); if (V) { head.x += sin(V.heading) * W.ahead; head.z += cos(V.heading) * W.ahead }
    if (film) { cam.position.fromArray(film.p); cam.lookAt(look3.fromArray(film.t)); rig.snap() }
    else if (free) { rig.snap(); const d = look3.set(-sin(rig.yaw) * cos(rig.pitch), -sin(rig.pitch), -cos(rig.yaw) * cos(rig.pitch)), v = (run ? 34 : 9) * dt; cam.position.addScaledVector(d, f * v); cam.position.x += cos(rig.yaw) * s * v; cam.position.z -= sin(rig.yaw) * s * v; cam.lookAt(look3.add(cam.position)) }
    else if (V) { rig.follow(dt, head, rig.dist - 4.1 + W.dist + W.ahead, { behind: drag ? null : W.yaw, speed: seated < 1.6 ? max(sp, 5) : sp, pull: seated < 1.6 ? 2.8 : W.pull, side: 0, ride: W.hill }); cam.rotateZ(W.roll * set.shake) }
    else rig.follow(dt, head, lerp(rig.dist + vantage.tense * .25, SHOULDER.dist, aim), { behind: (f || s) && !fight ? me.heading : null, speed: hero.speed, pull: f < 0 && !s ? 0 : .75, side: lerp(lerp(.3, .5, vantage.tense), SHOULDER.side, aim) })
    admin.update(dt, f, s, (run ? 34 : 9) * dt)
    fov = lerp(fov, 57 + (V ? W.fov : smooth(3.8, 6.5, sp) * 5) + SHOULDER.fov * aim, 1 - exp(-dt * (aim ? 9 : 3))); if (abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix() } if (missions.talk.shoot(cam)) rig.snap(); cam.updateMatrixWorld(); cam.getWorldDirection(dirV); region.update(dt, film || free ? cam.position.x : pos.x, film || free ? cam.position.z : pos.z, cam, now.hour, el.height / (2 * Math.tan((cam.fov * PI) / 360))); if (tiba && region.settled(pos.x, pos.z)) { const q = driving ? null : (bangun && lega(bangun)) ?? region.homes?.keluar(tiba.x, tiba.z) ?? region.homes?.keluar(pos.x, pos.z); tiba = null; if (q) { place(q); tiba = null } if (!veil.on) bangun = null } else if (bangun && !tiba && !veil.on) { const q = driving || hypot(pos.x - bangun.x, pos.z - bangun.z) > 9 ? null : rides.block({ x: pos.x, z: pos.z }, .3) ? lega(bangun) : null; bangun = null; if (q) { place(q); tiba = null } } veil.update(dt, pos.x, pos.z, at => { const r = driving; if (r) { rides.put(r, at); pos.x = at.x; pos.z = at.z; rig.yaw = at.a + PI; rig.snap() } else place(at) }, !!film || free)

    // what is sharp and what melts away
    puller.update(dt, { body: hypot(cam.position.x - head.x, cam.position.y - head.y, cam.position.z - head.z), film: film ? hypot(film.p[0] - film.t[0], film.p[1] - film.t[1], film.p[2] - film.t[2]) : 0, talk: missions.talk.focus, close: missions.talk.close, face: missions.talk.on && missions.freeze, out: state.out, grab: take.active || qte.active || hands.on, aim, point: pistol.point, mark: !!pistol.on || pistol.seat, fight, ride: V ? sp : -1, sit: life.busy, calm: foot && !f && !s && hero.speed < .1 && !hero.busy && !heat.level && combat.still > 6 && !combat.folk.some(q => q.role === 'fight' && q.foe === combat.me) }, rig.yaw, rig.pitch)

    // what is written on the screen
    a = performance.now(); if ((uiT -= dt) < 0) {
      uiT = .1; hint(); if ((slowT -= .1) < 0) { slowT = .3; hear(pos.x, pos.z); if ((lookT -= .3) < 0) { lookT = 3; tempat.look(); casting.monks = tempat.far('vihara', pos.x, pos.z) < 700 } crowd.limit(Math.round(set.picture.people * casting.busy())); WAKTU.jam = now.hour; WAKTU.hari = (state.d.day - 1) % 7; WAKTU.rusuh = heat.level > 0; traffic.limit(set.picture.cars, set.picture.scooters) } const h = now.hour, t = `${String(floor(h)).padStart(2, '0')}.${String(floor((h % 1) * 60)).padStart(2, '0')}`, C = $('#clock'); if (C.textContent !== t) C.textContent = t; const name = world.placeName(pos.x, pos.z)
      if (name !== spot) { spot = name; spotT = 0 } else if ((spotT += .1) > .35 && $('#place').textContent !== name) { $('#place').textContent = name; $('#plate small').textContent = world.areaName(pos.x, pos.z); state.place(name); const b = $('#plate'); b.classList.remove('new'); void b.offsetWidth; b.classList.add('new') } $('#fps').textContent = `${round(fps)} fps`
    }
    hud.update(dt, pol.grip > heat.grip ? pol as unknown as Heat : heat); vitals.on = !menu.open; vitals.update(dt, atan2(dirV.x, dirV.z), V || missions.asking ? 'ride' : pistol.aim > .3 ? 'aim' : combat.still < 6 ? 'fight' : 'foot'); missionView.update(dt, cam)
    pins.length = chasers = 0; if (heat.level) { heat.each(neighbour); pol.each(mark) } for (const q of missions.marks) pins.push(q); if (V !== mine) { carPin.x = mine.x; carPin.z = mine.z; pins.push(carPin) } if (menu.mark) { flag.x = menu.mark.x; flag.z = menu.mark.z; pins.push(flag) } mini.pins = pins
    mini.update(dt, { x: pos.x, z: pos.z, view: atan2(dirV.x, dirV.z), face: P.heading, speed: sp, night: sky.night, driving: !!V }); cost.layar = performance.now() - a
    sky.update(dt, cam.position, film || free ? look3.copy(cam.position).setY(world.h(cam.position.x, cam.position.z)) : head); comp.glare.update(dt, sky.sunDir, sky.u.uSC.value, sky.u.uG.value * (1 - sky.rain)); snd.muted = !set.volume; snd.volume = set.volume; snd.update(dt, { night: sky.night, rain: sky.rain, speed: sp, car: !!V, mesin: V ? mesin(V) : undefined, skid: V ? rides.fx.skid : 0, throttle: V ? rides.fx.throttle : 0, area }); if (!snd.muted) remBerat.update(dt, V, traffic.movers, o => mesin(o) === 'truk', (x, z) => near(x, z, 45), snd); pol.sound(snd.c, snd.muted ? 0 : set.volume, dt, rig.yaw + PI); keys.flush()
  }

  /* ---- frames ---- */
  let prev = performance.now(), turn = 0; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false
  const draw = () => { renderer.shadowMap.needsUpdate = menu.paused || ++turn % set.picture.shadow.every === 0; comp.grain = clock % 10; comp.lens.power = fixed || free ? 0 /* a view for looking at things, not a scene */ : set.lens; comp.glare.power = !fixed && !free && set.now.glare ? 1 : 0; bloom.strength = lerp(.12, .3, max(sky.night, sky.rain * .5)); renderer.info.reset(); comp.render() }
  const suit = () => { if (!dressed) { dressed = true; dress({ renderer, composer: comp, bloom, sun: sky.sun, root: scene, fit }, set.picture, set.ratio) } }
  /** One frame of `raw` real seconds, the same for the browser and for tests. */
  const frame = (raw: number, show = true) => {
    menu.update(raw); const still = menu.paused; if (still) { if (!menu.redraw()) return } suit(); if (!still && raw > 0) tick(min(raw, .05)); if (show) draw()
  }
  // a quick look round town behind the curtain: whatever is drawn for the first time costs a moment, and that moment belongs here and not in the game
  await step('Menjahit baju warga'); await wardrobe.dressed(); suit(); comp.prepare(); for (const at of TOUR) { await step('Keliling kota sebentar'); place(at); for (let i = 0; i < 4; i++) { rig.yaw += PI / 2; rig.snap(); tick(1 / 60); draw() } }
  snd.prepare(); { const away = [...pol.away(), ...smallThings(), new THREE.Mesh(PHONE.g, PHONE.m)]; for (const g of away) scene.add(g); const old = rides.all.find(r => r.car && r.owner === 'someone' && !r.dinas); if (old) smash.warm(old); sky.update(0, cam.position, v3(pos.x, hero.y, pos.z)); comp.sweep(); for (const g of away) g.removeFromParent(); smash.clear() }
  await step('Menyalakan matahari'); sky.time = 17.05; place(START); sky.update(0, cam.position, v3(pos.x, hero.y, pos.z)); hud.money = state.d.money; $('#fill').style.width = '100%'; menu.start(new URLSearchParams(location.search).has('langsung')); frame(1 / 60); vitals.fit()
  away = true; veil.note = s => hud.note(s); wardrobe.rush = false; casting.spare(); let live = true; const loop = (t: number) => { requestAnimationFrame(loop); const r = (t - prev) / 1000; prev = t; if (!live) return; if (r > 0) { fps = lerp(fps, 1 / r, .05); if (!menu.paused) set.tick(r) } frame(r) }

  /* ---- for tests: everything that a player can do, without waiting for the screen ---- */
  const beside = (r: Ride, side: 1 | -1 = r.car ? -1 : 1) => { const s2 = sin(r.heading), c = cos(r.heading), l = side * ((r.car ? r.car.m.spec.W / 2 : .36) + .6); place({ x: r.x + c * l, z: r.z - s2 * l, a: r.heading - side * PI / 2 }) }
  const hit = (type: string, code: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }))
  Object.assign(window, { __c: {
    world, region, ends, walks, pembeli, rest, ramai, parking, unseen, dinas, sirene, veil, space, scene, cam, renderer, sky, snd, hero, me, rig, pos, now, bus, rides, traffic, crowd, folk, drivers, heat, pol, combat, pistol, view, state, vitals, pickups, keys, hud, mini, missions, missionView, penadah, orang, benda, seragam, tempat, casting, qte, hands, hang, sentuh, matter, smash, petasan, motorHidup, roads, saves, set, menu, mine, cost, use, place, beside, settle, solid, life, take, shops, turned, hops, cabins, comp, puller, strays, homes, see, off, fleet: Fleet.of(scene), loaded: round(performance.now() - t0),
    /** the page's own clock on or off */ live: (on: boolean) => { live = on; prev = performance.now() }, frame, draw,
    /** runs this many seconds in steps of 1/60 and draws the last one; `each` may end it with false */ run: (sec: number, each?: (i: number) => unknown) => { live = false; const n = round(sec * 60); let i = 0; for (; i < n; i++) { if (each?.(i) === false) break; frame(1 / 60, false) } draw(); return i / 60 },
    press: (code: string) => { hit('keydown', code); hit('keyup', code) }, down: (code: string) => hit('keydown', code), up: (code: string) => hit('keyup', code),
    eyeAt: (p: number[] | null, t?: number[]) => { fixed = p ? { p, t: t! } : null }, look: () => ({ pos: { x: +pos.x.toFixed(1), z: +pos.z.toFixed(1) }, hour: +hourNow().toFixed(2), ride: driving?.name ?? null, hero: hero.state, level: heat.level, held: held(), hp: round(state.d.health), en: round(state.d.energy), money: state.d.money, out: state.out, take: take.step, grip: take.grip, qte: qte.active, sit: life.busy, hand: state.d.hand, mission: missions.running, step: missions.step, aim: missions.aim.teks, talk: missions.talk.baris?.teks ?? null, card: missions.card, hint: document.querySelector('.gh-hint.on')?.textContent ?? '', note: document.querySelector('.gh-note.on')?.textContent ?? '', page: menu.open ? menu.title ? 'judul' : 'menu' : '', fps: round(fps), tris: renderer.info.render.triangles, calls: renderer.info.render.calls }),
  } })
  { const c = (window as unknown as { __c: Record<string, unknown> }).__c; Object.assign(window, { __g: { ...c, view: c.eyeAt, step: (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60, false); draw() } } }) } // the names used in README.md and docs/menulis-misi.md
  titip = () => menu.keep()
  document.body.classList.add('ready'); requestAnimationFrame(t => { prev = t; loop(t) })
}
boot().catch(e => { console.error(e); $('#step').textContent = 'Gagal memuat: ' + e.message })
