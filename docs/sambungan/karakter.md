# Sambungan karakter

Dari laporan penilai terakhir. Ini klaim agent, cocokkan dengan kode sebelum dipakai.

## Cara pakai dan perubahan di berkas lain

EXPORTS of src/cast.ts (all earlier ones still work): CAST, KINDS, PLAYER, VARIANTS (12), GROUPS, castLook(kind, seed), castAs(kind, variant, seed?, height 0..1?), randomCast(seed, where?), whoFits({hour, place, groups, kids, only}), together(kind, n, seed), Crowd(rng).next(where, near) and .gone(look), wardrobe (live, limit, warm(list|null, each), ready, bytes, count), costs, castParts, Actor; types Kind, Group, Place, Recipe, CastLook, Where.
CAST[kind] has group, label, note, hours, places, brave, keeps, share, kid, gear. Actor has gear, busy.L/R, habit, calm, lids, ready.

CHANGES NEEDED ELSEWHERE (none made, those files belong to other teams; line numbers as of now):
1. While loading: `await wardrobe.warm(null, 2)` and `await wardrobe.warm([{ kind: PLAYER, variant: 0 }])`.
2. When play begins: `wardrobe.live = true`. From then on people are made in a worker.
3. Once: `Person.eye = camera.position`. The far version depends on it.
4. Player: replace `new Person({ seed: 7, ... })` by `new Actor(castLook(PLAYER))` in src/main.ts:44, src/game/arena.ts:351, corelab.ts:145, fightlab.ts:230, physicslab.ts:146.
5. Passers-by: src/traffic.ts:295 and src/game/life.ts:97 use `randomLook` and `new Person`. Use `crowd.next({ hour, place }, near)` with `new Actor(look)`, and call `crowd.gone(look)` when somebody leaves. Use `together()` for couples, families and tour groups. Riders are at src/traffic.ts:137.
6. Officers: police.ts and heat.ts:117: `new Actor(castAs('polisi', n))`; also medis, damkar, tertib, satpam.
7. Shopkeepers: `whoFits({ only: c => c.keeps.includes(trade) })`.
8. Everything violent must leave out people with `look.kid` (bocah and sma).
9. No longer needed: setting `p.gear = false` around hands up, fleeing or riding. Actor now does this itself whenever another system moves the arm more than about 7 degrees.

## Tipe

- Jalanan: ojol (Abang Siput), angkot (Sopir angkot), parkir (Juru parkir), pengamen (Pengamen), becak (Tukang becak), kurir (Kurir paket)
- Pasar dan toko: warung (Ibu warung), pasar (Ibu pasar), bakso (Penjual bakso), jagung (Penjual jagung bakar), mart (Pegawai minimarket), petani (Petani apel), bunga (Penjual bunga)
- Warga: tongkrong (Anak tongkrongan), ibu (Ibu rumah tangga), sarung (Bapak sarungan), nenek (Nenek), kakek (Kakek), bocah (Anak kecil, kid), sma (Anak SMA, kid), mahasiswa (Mahasiswa), tukang (Tukang bangunan), montir (Montir)
- Pendatang: bapak (Bapak-bapak), wisata (Turis healing), keluarga (Keluarga turis), rombongan (Rombongan), pendaki (Pendaki), pasangan (Pasangan muda)
- Dunia hitam: jawara (Jagoan lama), anakbuah (Anak buah), bandar (Bandar rapi), calon (Calon pejabat), pengawal (Pengawal pejabat)
- Petugas: polisi (Polisi Reksa Kota), medis (Petugas ambulans), perawat (Perawat), damkar (Pemadam), pns (Pegawai negeri), tertib (Petugas tertib), ronda (Penjaga kampung), satpam (Satpam)
- Pemain, not one of the 42 street types: perantau (Anak yang pulang)

## Angka

Measured on a busy Mac (load 11 to 16, other teams working), in a private Chrome window of 1100x700 at double pixel density.

FIVE MINUTES, 60 people, changing mixture and hour, with the worker: 258 new arrivals, 139 different people.
- Textures: at most 63.4 MB (limit 64). Without a worker it was 64.4 MB before the repair and 62.4 MB in a 40-second run after it.
- Extra time in a frame when a new person appears, against the frames just before: median 1.5 ms, 95% under 5.2 ms, worst 8.7 ms. 2 of 256 were over 8 ms (0.8%); among ordinary frames 0.1% were.
- When a finished sheet arrives: worst 5.3 ms extra, none of 381 over 8 ms.
- new Actor: median 0.1 ms, worst 2.3 ms.
- Update per person: 0.009 ms near, 0.008 ms far (limit 0.03).
- Draw calls: 388 with the crowd and 280 without, so 108 for the crowd including shadows, for those in view.
The far version was improved after this run; it uses no textures. On the live page a shorter simulated run then gave at most 62.7 MB.

TRIANGLES, all 43 types x 12 versions: at most 2,500 near (petani and ronda are exactly at the limit) and 1,240 far.
MAKING ONE PERSON: about 4 ms shape and 17 ms paint, in the worker. A street of 60 was ready in 2 to 4 s.
TWINS, 10 streets x 60 people x 4 moments: 0 identical people within 8 m in 11,638 pairs. 247 pairs were of the same type, 14 of them looked alike (nearly all drivers in the same company jacket).
RECOGNITION from the back at 15 m: 42 of 42 in game view while walking; 35 of 42 as pure black silhouettes.

## Masih lemah

- The game does not show these people yet. The changes under api have to be made by the teams that own those files.
- The 8 ms rule is not met every time: 2 of 256 new people cost slightly more (worst 8.7 ms) on a busy Mac. Not measured on a quiet Mac or a slower computer.
- Memory has little room: 63.4 of 64 MB with 60 people. petani and ronda have no triangles left for anything extra.
- By outline alone 7 of 42 were confused: pns, mahasiswa, mart, parkir, bakso, rombongan and ojol, in some versions. They need colour or movement to be recognised.
- I did the recognition test myself and already knew the parts, so 42 of 42 is a mild test. Somebody who has never seen them should try it.
- The situations were checked closely only for the main version of each type, not for all 12 versions.
- The far version is a soft blur of colours. The firefighter's jacket is still paler than up close and small patterns disappear. I compared still pictures, not the change in motion.
- On sunny faces one cheek triangle under the eye can light up with a hard edge. It comes from the angular style, and I left it.
- The coat of bandar stands out stiffly when he sits, and the blouse hem of pasar shows small zigzags from behind.
- In a browser without a worker people are painted on the page itself, which gives short hitches: 1 frame in 100 took about 40 ms, against about 18 ms with the worker.
- Phone: only the width was imitated on this Mac. Speed and touch on a real phone are untested.
