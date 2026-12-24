# Laporan gabungan pertama, 24 Des 2026

Klaim agent, cocokkan dengan kode sebelum dipakai.

Everything from this step now runs in the real town: index.html on port 5199, both from the title screen and with ?langsung. Working in town and in the test yard: taking parked vehicles, taking over traffic, visible drivers, poses, heat on the round map, life in the streets, and shops through the one shared template. I started writing only after BOLEH-TULIS.md existed. The project's src, scripts, index.html, README.md and public were still identical to my starting point, so the merge had no clashes. The speed team's trees.ts, engine/cells.ts and engine/shadows.ts are byte for byte unchanged; main.ts and engine/fleet.ts carry their repairs plus my work.

Speed is about the same as before (alternating runs: average 80 and 97 fps before, 100 and 93 after). Loading takes about 2 s longer.

The core join also brought in fighting, pistol, police, menus, saves and missions. I tested those only lightly, so the next steps must check them in depth. Undo copy: /private/tmp/claude-501/s/329762847992/scratchpad/snap/join1-merge-before/ (src, public, scripts, index.html, core.html, README.md).

## changed

- src/main.ts: rewritten around the joined modules. One function, see(), decides what E does, so the hint matches the action. It keeps Picture, softEnd and the shared models of the speed team.
- New src/game/town.ts (links people and traffic to the game modules) and src/game/children.ts (nothing on wheels may touch a child). src/traffic.ts now brakes for children too.
- src/traffic.ts: fixed a roundabout deadlock that was already in the old project. Vehicles waited for others that were not allowed to enter either.
- Shops: src/game/shops.ts, life.ts, state.ts, world.ts and landmarks.ts. Shop fronts, carts, food street tents, hall kitchens and mall kiosks use the one template, with menus per sign. The food hall floor is now level for people and player.
- Takeover, vehicles and display: src/game/takeover.ts, rides.ts, cabin.ts, heat.ts, police.ts, poses.ts, hud.ts, minimap.ts, src/player.ts (the camera rises over vehicles behind the player), src/buildings.ts, src/engine/fleet.ts.
- Pauses: during loading the game now makes a short hidden tour of the town and draws one of every kind of thing once (sweep() in src/engine/picture.ts). The sound device is prepared then too (src/audio.ts).
- src/dev/yard.ts: small props are merged into bigger pieces to save draw calls; the sample figures are solid. scripts/hapus_area_dev.py updated.
- src/game/missions/contoh-antar-titipan.ts: Bu Sri moved 1.9 m because she blocked a stall.
- index.html and README.md updated (key table, file list, test hooks).
- Removed as unused: src/game/corelab.ts and core.html. The old 'chatting at the stalls' role in traffic.ts is gone because life.ts replaces it. Some files in docs/ still mention corelab or core.html.

## checked

- PROJECT: npx tsc --noEmit is clean. The yard removal script works on a copy of the final state, and tsc is clean afterwards with no DEV-HAPUS left.
- PROJECT, title screen: 'Mulai baru' and walking work without errors. The pages arena, physics, fight, cast, lab and poses-lab open and run at about 61 fps; the only error is a missing favicon.
- PROJECT, frame time, old and new alternating twice (1440x900, ratio 1, no frame limit, 8 places, day and rain 20:00): average 80 and 97 fps before, 100 and 93 after. Lowest place average 58 and 72 before, 74 and 71 after. No frame over 50 ms in either.
- PROJECT, one earlier full run including dry 20:00: average 105 fps, lowest place average 68, no frame over 50 ms. The 1% low was under 45 at three rainy places (food street 38, kampung 42, yard 36); the old version was also under 45 at the food street (38 and 42).
- Pauses: my first joined version had about ten stops of 130 to 330 ms from late shaders. On my copy, after the fix, one 50 ms frame was left in the tour and one 55 ms frame in a real-time playthrough (car, scooter, fists, bat, pistol, police, shop, map, pause menu, night rain).
- PROJECT, simulation step: median 0.9 to 2.5 ms, 99% under 6 ms, single worst 14.8 ms.
- PROJECT, memory after cleanup: 541 MB at the start, 548 MB after three rounds past all 83 shops and still 548 MB two minutes later. In a separate old/new comparison with another reading: about 830 MB old, 903 MB new.
- Loading: about 4.2 to 4.5 s before and 5 to 6.6 s now when the Mac is fairly quiet. Under heavy outside load it took 8 to 25 s, over the 8 s target.
- PROJECT, parked vehicles: 28 of 28 tries ended with a vehicle, 3 of them with the neighbour in a tight row. Lost or cancelled mini game: 20 of 20 stayed locked. Yard: 15 of 15 cars taken.
- PROJECT, takeovers with tough drivers: won 9 of 9, lost 10 of 10 and cancelled 10 of 10 went as they should. Meek drivers give the vehicle up at once, by design.
- PROJECT, children: 6 minutes of traffic, closest moving vehicle 0.56 m. A child put 7 to 17 m in front of traffic 96 times: closest 0.40 m, no contact. In a first run 15 contact frames showed up. A repeat with a check found 4 of 100 placements on top of another vehicle, so I count that as a test fault. Player at full gas towards a child 22 times: closest 1.58 m, no contact.
- PROJECT, arrest: 12 of 14 caught, all with letter signed, vehicle returned and release at the police post. Arrest during a takeover, arrest while sitting, being knocked off a scooter and a new game during a takeover all ended cleanly.
- Shops: on my copy all 83 sold at least once. In the project I read the last 38 results: 32 sold; the other 6 had a full queue (4), were closed (1) or were in a conversation (1).
- PROJECT: 10 simulated minutes at 8 places and 6 minutes of random keys without errors or impossible states.
- COPY, traffic: at the roundabout the average speed went from 0.85 m/s (old project 1.02) to 4.58 m/s. In 40 simulated minutes at 8 places there was one stop longer than 60 s.
- Draw budget in the project: at most 443 draw calls (limit 450). Triangles peak at 1.35 million in the rainy test yard.

## open

- Triangles in the test yard in the rain peak at 1.35 million, over the 1.3 million limit (average 1.25). The other places stay at or below 1.23 million.
- The targets 'slowest 1% at least 45 fps' and 'no pause over 50 ms' are not proven. Other programs were loading the Mac heavily at the end (load average up to 42). The 60 Hz run then averaged 60 fps at 23 of 24 views, but had 1% lows of 29 to 52 and two frames over 50 ms at the food street at night (worst 282 ms). Two repeats showed stops at other places and no slow draw call, so I suspect the load. Please measure again on a quiet machine.
- Fighting, pistol, police, menus, saves and missions came in with the core join and were tested only lightly here.
- children.ts sets rides.guide and rides.spare. When crash.ts takes over contacts it sets the same two hooks, and then protect() in children.ts must go.
- 3 of 488 parked scooters in very tight rows (#396, #406, #425) can't be chosen; the player always gets the neighbour.
- 3 stalls are not open as shops because they can't be reached properly: SATE GULE KAMBING, TEH ANGET and BATAGOR CAK DI. BALON CERIA has no goods defined yet.
- In the 10-minute run, walkers were logged about 0.35 m above the calculated ground 48 times, mostly near Gajah Mada, and an officer once. I did not look into it.
- Escaping by scooter was hard for my test bot (1 of 8, on my copy). A person should judge whether that is fair.
- After one lost takeover the scooter had not driven on after 9 s; I did not look further.
- The test yard now opens through the developer menu (` or F2) and then T, because T alone means 'menu lain' at a stall.
- I tested in my own separate headless browser instead of a tab in the shared pane, so the user's saved game was not touched. My browser and both of my servers are stopped; the server on 5199 was left alone.
