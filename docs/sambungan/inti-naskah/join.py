"""Builds a joined copy of the project from the real files. Usage: join.py <project> <copy>"""
import sys, os, re, shutil
P, C = sys.argv[1], sys.argv[2]
if os.path.exists(C): shutil.rmtree(C)
os.makedirs(C); shutil.copytree(P + '/src', C + '/src'); shutil.copytree(P + '/scripts', C + '/scripts'); shutil.copy(P + '/index.html', C); shutil.copy(P + '/tsconfig.json', C); shutil.copy(P + '/README.md', C); os.symlink(P + '/node_modules', C + '/node_modules'); os.symlink(P + '/public', C + '/public')
rd = lambda f: open(os.path.join(C, f), encoding='utf-8').read()
def wr(f, s): open(os.path.join(C, f), 'w', encoding='utf-8').write(s)
H = []
def r(f, a, b, n=1):
    s = rd(f); assert s.count(a) == n, (f, s.count(a), a[:110]); wr(f, s.replace(a, b)); H.append((f, a, b))

# 1 ---- heat.ts: officers come from police.ts, and a report may come from outside
r('src/game/heat.ts', "  riders?: Riders\n", "  riders?: Riders\n  /** game/police.ts sends its own officers: level 4 only raises the level here */ patrol?: boolean\n")
r('src/game/heat.ts', "this.raise(4); this.sent = this.police();", "this.raise(4); this.sent = this.help.patrol || this.police();")
r('src/game/heat.ts', "  private spotted() {", """  /** One of theirs has the player in sight right now. */
  spot() { if (this.level && this.P) this.spotted() }
  /** Somebody else saw or heard it: the level goes to n at once. */
  report(n: 1 | 2 | 3 | 4, x: number, z: number) { if (!this.P || this.held) return; const was = this.level; this.eyes = this.t; this.lx = x; this.lz = z; this.raise(n); if (n === 4) this.sent = true; else if (n === 3 && was < 3) this.cops = this.t + TUNE.arrive }
  private spotted() {""")
# 2 ---- rides.ts
r('src/game/rides.ts', "vf = m.vx * S + m.vz * C; r.speed = vf", "vf = m.vx * S + m.vz * C; r.speed = vf; this.circles(m)")
r('src/game/rides.ts', "  all: Ride[] = []; /** what the player sits on or in */", "  /** never drawn in the plain way down the street: police cars keep their stripes and lamps */ readonly marked = new Set<Ride>()\n  all: Ride[] = []; /** what the player sits on or in */")
r('src/game/rides.ts', "const still = !m.awake && !m.loose && !r.driver, far", "const still = !m.awake && !m.loose && !r.driver && !this.marked.has(r), far")
# 3 ---- player.ts
s = rd('src/player.ts'); m = re.search(r"i\.run \? lerp\(PACE\.jog, PACE\.sprint, smooth\(\.35, 1\.5, this\.held\)\) : i\.jog \? PACE\.jog : PACE\.walk", s); assert m
r('src/player.ts', m.group(0), "i.run ? lerp(PACE.jog, PACE.sprint, smooth(.35, 1.5, this.held)) * this.pace : i.jog ? PACE.jog * this.pace : PACE.walk")
m = re.search(r"export class Player \{\n", s); assert m
r('src/player.ts', m.group(0), m.group(0) + "  /** 1 is normal; hunger makes running slower */ pace = 1\n")
# 4 ---- minimap.ts
r('src/game/minimap.ts', "pulse?: boolean }", "pulse?: boolean; /** draws its own sign around 0,0 instead of a dot */ draw?(c: CanvasRenderingContext2D, t: number): void }")
r('src/game/minimap.ts', "for (const p of this.pins) if (put(p.x, p.z, !!p.far, 25)) { ", "for (const p of this.pins) if (put(p.x, p.z, !!p.far, 25)) { if (p.draw) { p.draw(c, this.t); continue } ")
r('src/game/minimap.ts', "`${(bar?.offsetHeight ?? 34) + 32}px`", "`${bar?.offsetHeight ? bar.offsetHeight + 32 : 30}px`")
r('src/game/minimap.ts', "  /** The whole town once, on a sheet of paper. */", """  /** The same sheet and signs for the big map. */
  get sheet() { return { image: this.base, x0: X0, z0: Z0, x1: X1, z1: Z1, marks: this.marks.filter(m => ICON[m.id]).map(m => ({ x: m.x, z: m.z, label: SITES.find(s => s.id === m.id)!.label, color: ICON[m.id][0], draw: ICON[m.id][1] })) } }

  /** The whole town once, on a sheet of paper. */""")
# 5 ---- audio.ts
r('src/audio.ts', "private due: Record<string, number> = {}; muted = false\n", """private due: Record<string, number> = {}; private rest = 0; muted = false
  /** 0 to 1, from the settings. */ volume = 1
  /** Pause: everything fades out and then the sound stands still too. Afterwards `update` fades it in again. */
  hush(on: boolean) { const c = this.c; clearTimeout(this.rest); if (!c) return; if (on) { this.out.gain.cancelScheduledValues(c.currentTime); this.out.gain.setTargetAtTime(0, c.currentTime, .09); this.rest = window.setTimeout(() => void c.suspend(), 500) } else void c.resume() }
""")
r('src/audio.ts', "this.out.gain.setTargetAtTime(this.muted ? 0 : 1.7, t, .1)", "this.out.gain.setTargetAtTime(this.muted ? 0 : 1.7 * this.volume, t, .1)")
# 6 ---- traffic.ts
r('src/traffic.ts', "  private w: Ground\n  private carOk", """  private w: Ground; private rest: Mover[] = []
  /** How much is on the road, from the settings. Vehicles come and go only where the player does not see it. Call it now and then. */
  limit(cars: number, scooters: number) {
    const M = this.movers, P = this.player; for (const car of [true, false]) {
      const max = car ? cars : scooters; let n = 0; for (const m of M) if (!!m.car === car) n++
      for (let i = M.length; i-- > 0 && n > max;) { const m = M[i]; if (!!m.car !== car || !m.far || hyp(m.fx - P.x, m.fz - P.z) < 100) continue; for (const k of this.net.nodes) k.held.delete(m); const q = m.path.q.indexOf(m); if (q >= 0) m.path.q.splice(q, 1); M.splice(i, 1); this.rest.push(m); n-- }
      while (n < max) { const i = this.rest.findIndex(m => !!m.car === car); if (i < 0 || !this.place(this.rest[i], 100)) break; M.push(this.rest.splice(i, 1)[0]); n++ }
    }
  }
  private carOk""")
r('src/traffic.ts', "  private free(x: number, z: number, r: number) { return !this.w.inside(x, z)", """  private rest: Walker[] = []
  /** How many people are about, from the settings: passers-by go first, and nobody comes or goes in sight of the player. Call it now and then. */
  limit(n: number) {
    const W = this.walkers, P = this.player, away = (q: Walker) => hyp(q.x - P.x, q.z - P.z) > 60
    for (const street of [true, false]) for (let i = W.length; i-- > 0 && W.length > n;) { const q = W[i]; if ((q.role === 'street') !== street || !away(q)) continue; onRoad.delete(q); q.p.g.visible = false; q.gone = true; W.splice(i, 1); this.rest.push(q) }
    for (let i = this.rest.length; i-- > 0 && W.length < n;) { const q = this.rest[i]; if (q.role === 'street' ? this.drop(q, 60) : away(q)) { this.rest.splice(i, 1); q.gone = false; W.push(q) } }
  }
  private free(x: number, z: number, r: number) { return !this.w.inside(x, z)""")
r('src/traffic.ts', "hurry: number; y: number; stuck: number;", "hurry: number; y: number; stuck: number; /** put away by `limit` */ gone?: boolean;")
r('src/traffic.ts', "this.folk = new Folk(scene, count); let seed = 400", "this.folk = new Folk(scene, count + 8); let seed = 400")
# 7 ---- hud.ts: nothing below 14 px
s = rd('src/game/hud.ts'); small = sorted(set(re.findall(r"font-size:1[0-3](?:\.\d+)?px", s))); print('hud small', small, [len(re.findall(re.escape(q), s)) for q in small])
s2 = re.sub(r"font-size:1[0-3](?:\.\d+)?px", "font-size:14px", s); wr('src/game/hud.ts', s2)
# 8 ---- index.html
s = rd('index.html'); n0 = len(s)
s, a = re.subn(r"#hint\{left:0;[^}]*\}", "", s); s, b = re.subn(r"#bar\{position:fixed;[^}]*\}", "", s); s, c = re.subn(r"#bar button\{[^}]*\}#bar button:hover\{[^}]*\}#bar button:focus-visible\{[^}]*\}#bar span\{[^}]*\}\n", "", s); assert (a, b, c) == (1, 1, 1), (a, b, c)
s, a = re.subn(r'<div id="hint" class="hud"></div>', '', s); s, b = re.subn(r'<div id="bar">.*?</div>\n', '', s, flags=re.S); assert (a, b) == (1, 1), (a, b)
for x, y in [(".clean .hud,.clean #bar,.clean #fps{display:none}", ".clean .hud,.clean #fps{display:none}"), ("#fps{position:fixed;right:18px;top:16px;opacity:.65;font-size:12px;text-shadow:0 1px 3px #000}", "#fps{position:fixed;right:18px;top:16px;display:none;opacity:.8;text-shadow:0 1px 3px #000}.cm-dev #fps{display:block}"), ("z-index:6;font-size:10px;opacity:.7;", "z-index:6;opacity:.75;"), ("#plate small{display:block;font-size:11px;font-weight:400;opacity:.85}", "#plate small{display:block;font-size:14px;font-weight:400;opacity:.9}"), ("bottom:9px;margin:0;font-size:13px}", "bottom:9px;margin:0;font-size:14px}")]:
    assert s.count(x) == 1, (s.count(x), x); s = s.replace(x, y)
assert s.count('<title>CunRaMor</title>') == 1; s = s.replace('<title>CunRaMor</title>', '<title>CunRaMor</title><link rel="icon" href="data:,">')
assert not re.search(r'font-size:(1[0-3]|[0-9])px', s), re.findall(r'font-size:(?:1[0-3]|[0-9])px', s); wr('index.html', s)
# 9 ---- the script that removes the test yard
r('scripts/hapus_area_dev.py', r"""(r", KeyT: \(\) => toDev\(\) /\* DEV-HAPUS \*/", ''), """, "")
r('scripts/hapus_area_dev.py', """  'index.html': [(r'<button data-k="KeyT">T Area dev</button><!-- DEV-HAPUS: tombol T -->', '')],\n""", "")
# 10 ---- town.ts from sections 1 and 2 of corelab.ts
L = rd('src/game/corelab.ts'); i = L.index("/* ====", 0); i = L.index("/* ================================================================== *\n *  1. TOWNSFOLK"); j = L.index("/* ================================================================== *\n *  3. THE PAGE")
town = """import * as THREE from 'three'
import { P2, Rng, clamp, lerp } from '../util'
import { Look, Person } from '../people'
import { Crowd, Mover, Traffic, Walker } from '../traffic'
import type { Actor, Drivers, People, Place, Ride, Spot, XZ } from './types'
const { hypot, abs, exp } = Math

""" + L[i:j].rstrip() + '\n'
town = town.replace("const w = m.w as (Walker & { /** put away by Crowd.limit */ gone?: boolean }) | null;", "const w = m.w;"); wr('src/game/town.ts', town)
L = L[:i] + L[j:]; L = L.replace("import { Crowd, Mover, Traffic, Walker } from '../traffic'\n", "import { Crowd, Traffic } from '../traffic'\n").replace("import { Look, Person } from '../people'", "import { Person } from '../people'").replace("import { Actor, Bus, Drivers, Now, People, Place, Ride, Spot, XZ } from './types'", "import { Bus, Now, Place, Ride, Spot, XZ } from './types'\nimport { Roads, Townsfolk } from './town'")
os.remove(os.path.join(C, 'src/game/corelab.ts'))
# 11 ---- main.ts is corelab.ts with the town's own things
M = L; k = 0
def m(a, b):
    global M, k
    assert M.count(a) == 1, ('main', M.count(a), a[:120]); M = M.replace(a, b); k += 1; H.append(('src/main.ts', a, b))
M = re.sub(r"from '\./([a-z]+)'", r"from './game/\1'", M); M = re.sub(r"from '\.\./([a-z]+)'", r"from './\1'", M)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'main_changes.py'), encoding='utf-8').read())
wr('src/main.ts', M)
print('joined', len(H), 'edits,', k, 'in main.ts')
