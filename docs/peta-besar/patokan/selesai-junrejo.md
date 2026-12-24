# Finished landmarks of the south-east

56 plot names for 50 places of `junrejo.json` in the first round, and 28 names for 24 more places in the second (section "The small ones"). Every one is installed.

**How to place one.** A plot with `use: 'khusus'`, `what: 'landmark'`, no `home`, no wall of its own (`wall` none: the designs draw their fences) and `name` exactly as in the first column. The plot is level; the front is the edge at the way in (`door`), and everything turns with it. The gate is made where `door` meets the front.

**Size.** Wanted ground is width along the road x depth. All designs were built at 0.8, 1 and 1.25 of it without errors. A plot wider than about 60 m must lie well inside its 250 m square: collision of a square is only looked up to 26 m outside it.

Test tools (triangles per place, walk test, pictures) were left in the scratch folder `pjunrejo` of the session of 24 Dec 2026; they are not part of the project.

**Shapes** are in `src/region/patokan-junrejo-jalan.ts` (roadside), `-gedung.ts` (buildings), `-taman.ts` (parks and land), `-kantor.ts` (offices), tools in `-alat.ts`, list in `patokan-junrejo.ts`. `-contoh.ts` holds the wanted grounds as data (`TAPAK`) and a sample square; the game does not load it.

Triangles are near (with small things) / middle / far, at the wanted size.

| Name on the plot | Place (importance) | Ground m | Front | Triangles | Picture | For the map |
|---|---|---|---|---|---|---|
| Gapura Separo | gapura-separo (5) | 7 x 6.5 | spans the road, faces south-east (towards the arriving rider) | 348 / 226 / 124 | [1.jpg](gambar-junrejo/1.jpg) row 1, 1 | left verge; its flat side at the front edge is the cut through the gate |
| Gapura Separo Belum | gapura-separo (5) | 7 x 6 | spans the road, faces south-east (towards the arriving rider) | 429 / 315 / 62 | [1.jpg](gambar-junrejo/1.jpg) row 1, 2 | opposite verge of the same gate |
| Lorong Wit | lorong-wit (5) | 64 x 3.5 | both sides of the road | 946 / 494 / 156 | [1.jpg](gambar-junrejo/1.jpg) row 1, 3 | strip on the verge, any length; one on each side makes the tunnel (branches reach about 8 m over the road) |
| Wit Gedhe | wit-gedhe (5) | 13 x 12 | left verge, crown over the road | 1147 / 236 / 28 | [1.jpg](gambar-junrejo/1.jpg) row 1, 4 |  |
| Halte Nangka | halte-nangka (5) | 7.5 x 5 | on the pavement | 1462 / 124 / 10 | [1.jpg](gambar-junrejo/1.jpg) row 2, 2 |  |
| Halte Terong | halte-nangka (5) | 7.5 x 5 | on the pavement | 622 / 126 / 10 | [1.jpg](gambar-junrejo/1.jpg) row 2, 3 |  |
| Halte Lombok | halte-nangka (5) | 7.5 x 4.6 | on the pavement | 598 / 122 / 10 | [1.jpg](gambar-junrejo/1.jpg) row 2, 4 |  |
| Halte Belum | halte-nangka (5) | 7.5 x 5 | on the pavement | 738 / 464 / 10 | [1.jpg](gambar-junrejo/1.jpg) row 3, 1 |  |
| Simpang Telu | simpang-telu (5) | 16 x 12 | open junction | 572 / 422 / 61 | [1.jpg](gambar-junrejo/1.jpg) row 3, 3 |  |
| Pertelon Mlipir | pertelon-kremasi (5) | 16 x 11 | open junction, south arm | 788 / 382 / 148 | [1.jpg](gambar-junrejo/1.jpg) row 4, 1 |  |
| Papan Disponsori | papan-disponsori (5) | 11 x 8 | east, towards the rider | 296 / 98 / 22 | [1.jpg](gambar-junrejo/1.jpg) row 4, 2 | name + " Kiri" when it stands on the left of the rider it faces |
| Limo Dalan | limo-dalan (5) | 13 x 13 round | open junction, monument in the middle | 968 / 382 / 41 | [1.jpg](gambar-junrejo/1.jpg) row 4, 3 | round island, plot is a polygon |
| Limo Dalan Pojok | limo-dalan (5) | 15 x 7 | open junction, monument in the middle | 512 / 252 / 0 | [1.jpg](gambar-junrejo/1.jpg) row 4, 4 | one corner of the five roads |
| Masjid Kubah Ijo | masjid-menara-kembar (5) | 36 x 40 | south, forecourt on the road | 2494 / 1214 / 118 | [2.jpg](gambar-junrejo/2.jpg) row 1, 1 |  |
| Vihara Stupa Emas | stupa-emas (5) | 62 x 78 | north, lane from the main road | 3184 / 1444 / 199 | [2.jpg](gambar-junrejo/2.jpg) row 1, 2 |  |
| Kripik Sak Gudang | kripik-gudang (5) | 74 x 60 | west, parking for 20 buses | 2850 / 620 / 118 | [2.jpg](gambar-junrejo/2.jpg) row 1, 3 |  |
| Cerobong Dele | cerobong-dele (5) | 40 x 34 | lane into the village | 2946 / 1466 / 82 | [2.jpg](gambar-junrejo/2.jpg) row 1, 4 |  |
| Jembatan Muter | jembatan-muter (5) | 22 x 10 | spans the road | 1526 / 510 / 200 | [2.jpg](gambar-junrejo/2.jpg) row 2, 1 | verge plot; the bridge reaches 11.5 m over the road. A number at the end of the name sets another reach (8 to 18), e.g. "Jembatan Muter 14". Deck 5.5 m up |
| Taman Kala Wingi | kala-wingi (5) | 124 x 100 | north-east, gate and parking on the road | 5009 / 1535 / 243 | [4.jpg](gambar-junrejo/4.jpg) row 1, 1 | large: middle of the plot within 40 m of the middle of its 250 m square |
| Ladang Brambang | brambang (5) | 58 x 46 | both sides of the field road | 7496 / 1366 / 18 | [5.jpg](gambar-junrejo/5.jpg) row 1, 2 |  |
| Gumuk Endhog | gumuk-endhog (5) | 18 x 18 | west foot at the field road | 661 / 313 / 28 | [5.jpg](gambar-junrejo/5.jpg) row 1, 4 | plot on the summit; the hill is terrain |
| Wit Ndoyong | wit-ndoyong (4) | 8 x 7 | over the road from the left | 428 / 264 / 53 | [1.jpg](gambar-junrejo/1.jpg) row 2, 1 | trunk leans over the road, clear height above 4.5 m from the middle of the lane |
| Pos Jambu | pos-jambu (4) | 5 x 5 | south-east, towards arriving traffic | 652 / 130 / 18 | [1.jpg](gambar-junrejo/1.jpg) row 3, 2 |  |
| Simpang Hadap Kanan | simpang-hadap-kanan (4) | 15 x 11 | open junction | 562 / 400 / 46 | [1.jpg](gambar-junrejo/1.jpg) row 3, 4 |  |
| Jembatan Buk Dowo | jembatan-pendem (4) | 12 x 4 | in the road | 180 / 90 / 0 | [1.jpg](gambar-junrejo/1.jpg) row 5, 1 | parapet strip only; the bridge deck itself is road and terrain |
| Jembatan Gentenan | jembatan-gentenan (4) | 5 x 4 | in the road | 236 / 108 / 0 | [1.jpg](gambar-junrejo/1.jpg) row 5, 2 | one bridge head |
| Jembatan Gentenan Seberang | jembatan-gentenan (4) | 5 x 4 | in the road | 236 / 108 / 0 | [1.jpg](gambar-junrejo/1.jpg) row 5, 3 | the other bridge head |
| Jembatan Pamit | jembatan-cilik (4) | 9 x 3.5 | in the road | 138 / 84 / 0 | [1.jpg](gambar-junrejo/1.jpg) row 5, 4 | parapet strip only, one per side |
| RM Nambah Maneh | nambah-maneh (4) | 48 x 42 | south, bus parking in front | 2530 / 840 / 72 | [3.jpg](gambar-junrejo/3.jpg) row 1, 1 |  |
| Warung Lawuh Gunung | warung-lawuh (4) | 34 x 30 | south-west, parking in front | 1910 / 310 / 28 | [3.jpg](gambar-junrejo/3.jpg) row 1, 2 |  |
| Kendi Gedhe | kendi-gedhe (4) | 22 x 22 | south-west | 1025 / 328 / 126 | [3.jpg](gambar-junrejo/3.jpg) row 1, 3 |  |
| Deretan Asli | asli-dewe (4) | 60 x 12 | both sides, parking in front | 2694 / 888 / 48 | [3.jpg](gambar-junrejo/3.jpg) row 1, 4 | any length from 12 m, one shop per 5 m |
| Kampung Ulek | kampung-ulek (4) | 36 x 24 | both sides of the back road | 4439 / 1116 / 61 | [3.jpg](gambar-junrejo/3.jpg) row 2, 1 |  |
| Puskesmas Dele | puskesmas-dele (4) | 22 x 27 | north-east | 874 / 176 / 16 | [3.jpg](gambar-junrejo/3.jpg) row 2, 2 |  |
| Taman Gigit | taman-gigit (4) | 84 x 62 | south-east, gate on the road | 2652 / 1276 / 176 | [4.jpg](gambar-junrejo/4.jpg) row 1, 2 |  |
| Gunung Resik | gunung-resik (4) | 92 x 74 | north, own road from the village | 1795 / 1077 / 114 | [5.jpg](gambar-junrejo/5.jpg) row 1, 1 | the hill is part of the design, plot stays level |
| Ladang Lanjaran | ladang-lanjaran (4) | 54 x 34 | open to the road | 4056 / 642 / 6 | [5.jpg](gambar-junrejo/5.jpg) row 1, 3 |  |
| Sawah Jembar | sawah-pendem (4) | 15 x 12 | both sides of the back road | 629 / 405 / 18 | [5.jpg](gambar-junrejo/5.jpg) row 2, 1 | small plot between paddy fields |
| Sekolah Tinggi Ilmu Antre | kampus-antre (4) | 96 x 74 | south-west, green gate at the road | 2080 / 744 / 96 | [6.jpg](gambar-junrejo/6.jpg) row 1, 1 |  |
| Gardu Sabar | gardu-sabar (4) | 64 x 50 | south to the main road and north to the barracks road | 3051 / 1473 / 200 | [6.jpg](gambar-junrejo/6.jpg) row 1, 2 | two pylons with wires inside the plot; no wires leave it |
| Gedung Setuju | gedung-setuju (4) | 50 x 44 | west, on the office street | 4271 / 1149 / 142 | [6.jpg](gambar-junrejo/6.jpg) row 1, 3 |  |
| Kantor Ngisor | polres-ngisor (4) | 62 x 50 | west, on the office street north of the back road | 1880 / 668 / 52 | [6.jpg](gambar-junrejo/6.jpg) row 1, 4 |  |
| Barak Hadap Kanan | barak-hadap-kanan (4) | 124 x 70 | south and west: walls along two roads | 3494 / 1082 / 188 | [7.jpg](gambar-junrejo/7.jpg) row 1, 1 | closed on purpose, nobody goes in |
| Rumah Sakit Lereng | rs-lereng (4) | 92 x 74 | west, avenue from the road | 6062 / 1388 / 198 | [7.jpg](gambar-junrejo/7.jpg) row 1, 2 |  |
| SMP Ngisor Dalan | smp-atap-biru (4) | 60 x 46 | north-east, yellow and black railing on the road | 1948 / 926 / 36 | [8.jpg](gambar-junrejo/8.jpg) row 1, 1 | level the plot 4 m BELOW the road; stairs and retaining wall come by themselves |
| Pom Ngos Ngisor | pom-ngarep (3) | 46 x 38 | north | 1549 / 722 / 152 | [3.jpg](gambar-junrejo/3.jpg) row 2, 3 |  |
| Pom Kurang Sithik | pom-kurang-sithik (3) | 44 x 36 | south-west | 1766 / 948 / 144 | [3.jpg](gambar-junrejo/3.jpg) row 2, 4 |  |
| Hotel Kipas Angin | hotel-kipas (3) | 28 x 24 | north, wide parking | 1171 / 363 / 44 | [7.jpg](gambar-junrejo/7.jpg) row 1, 3 |  |
| Balai Desa Rukun | balai-mojorejo (3) | 24 x 22 | south | 1083 / 520 / 28 | [8.jpg](gambar-junrejo/8.jpg) row 1, 2 |  |
| Balai Desa Dele | balai-beji (3) | 24 x 22 | south-west | 1308 / 360 / 28 | [8.jpg](gambar-junrejo/8.jpg) row 1, 3 |  |
| Balai Desa Brambang | balai-torongrejo (3) | 24 x 22 | south-west | 1722 / 700 / 50 | [8.jpg](gambar-junrejo/8.jpg) row 1, 4 |  |
| Puskesmas Ngisor | puskesmas-ngisor (3) | 24 x 26 | west | 1512 / 686 / 108 | [8.jpg](gambar-junrejo/8.jpg) row 3, 1 |  |
| Balai Desa Gabah | balai-pendem (2) | 24 x 22 | south to the main road | 884 / 532 / 82 | [8.jpg](gambar-junrejo/8.jpg) row 2, 1 |  |
| Balai Desa Pilah | balai-tlekung (2) | 24 x 22 | east | 1470 / 411 / 157 | [8.jpg](gambar-junrejo/8.jpg) row 2, 2 |  |
| Pom Turah Sithik | pom-turah-sithik (2) | 44 x 36 | east | 1512 / 568 / 146 | [8.jpg](gambar-junrejo/8.jpg) row 2, 3 |  |
| Pom Ngampir Gigit | pom-junrejo (2) | 44 x 36 | north-west | 2666 / 755 / 200 | [8.jpg](gambar-junrejo/8.jpg) row 2, 4 |  |

By night: [malam-1](gambar-junrejo/malam-1.jpg), [malam-2](gambar-junrejo/malam-2.jpg), [malam-3](gambar-junrejo/malam-3.jpg).

## The small ones (second round, 25 December)

28 plot names for the 24 places of this district in `belum.json`. Every one is a new design; none was only another name for a finished one. Shapes in `src/region/patokan-junrejo-kecil-jalan.ts`, `-lahan.ts`, `-tenang.ts`, `-warung.ts`, `-besar.ts`, tools in `-alat.ts`, list in `patokan-junrejo-kecil.ts`. Wanted grounds: `TAPAK`, groups 9 to 18. Tested at 0.87, 1 and 1.15 of the wanted size.

| Name on the plot | Place (importance) | Ground m | Front | Triangles | Picture | For the map |
|---|---|---|---|---|---|---|
| Gapura Mlebu Alon-Alon | gapura-kidul (4) | 14 x 1.2 | spans the road | 1534 / 546 / 150 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 1, 1 | `at: atas`: one plot across the road, no second leg plot. Stone legs, letters ALON-ALON |
| Papan Dalan Kantor | papan-dalan-kantor (4) | 9 x 3 | faces the arriving rider | 503 / 174 / 38 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 1, 2 | green office sign on two poles, small garden under it; the arrow points into the office road |
| Pagar Barak Ijo | pagar-barak (4) | 60 x 5 | along the road | 2656 / 894 / 118 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 1, 4 | fence strip, any length, repeat it; trees with white and green feet |
| Pagar Barak Ijo Gerbang | pagar-barak (4) | 44 x 18 | gate on the road | 2456 / 832 / 146 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 2, 1 | once in the row of fences; closed on purpose, the clock tower is the thing seen from far |
| Ladang Jagung Nanjak | jagung-nanjak (4) | 56 x 32 | open to the road | 4013 / 766 / 100 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 2, 2 | once, with scarecrow and hut; the field climbs away from the road (slope of 12 m in the show room) |
| Ladang Jagung Nanjak Terus | jagung-nanjak (4) | 48 x 32 | open to the road | 3231 / 471 / 24 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 2, 3 | repeat it after the first one to fill the 190 m |
| Sekolah Ngarep Lapangan | sekolah-lapangan (4) | 92 x 56 | village field on the road, school behind it | 2381 / 976 / 72 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 2, 4 | the field is the front yard; school with red roof and gable in the middle |
| Buk Tapel Wates | buk-wates (3) | 10 x 3.5 | on the verge | 526 / 366 / 6 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 1, 3 | parapet of the small border bridge; `at: dua` |
| Buk Tapel Wates Seberang | buk-wates (3) | 10 x 3.5 | on the opposite verge | 492 / 366 / 6 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 1, 3 | the other parapet, with the fishing rod |
| Gereja Kecil Nanjak | gereja-nanjak (3) | 22 x 26 | gable to the road | 1722 / 802 / 84 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 3, 1 | white, blue doors, two cypresses; quiet, no joke |
| Musala Mudhun | musala-mudhun (3) | 14 x 14 | porch to the road | 1416 / 636 / 26 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 3, 2 | turquoise roof in two layers; quiet, no joke |
| Vihara Ujung Gang | vihara-gang (3) | 18 x 22 | gate at the end of the lane | 1696 / 908 / 58 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 3, 3 | small red roof with raised corners, one big tree; quiet, no joke. The large golden one is another place |
| Watu Lungguh | watu-lungguh (3) | 8 x 8 | open on all sides | 642 / 393 / 18 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 3, 4 | seated stone under a roof, between paddy fields; respectful |
| Sumber Jeding | sumber-jeding (3) | 24 x 24 | steps from the road | 1095 / 584 / 62 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 4, 1 | old bathing pool, terraces of .2 and .44 m, one big tree |
| Makam Dadar Rejo | makam-dadaprejo (3) | 60 x 60 | gate on the main road | 4948 / 1070 / 136 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 4, 2 | white wall, two kapok trees taller than everything around; quiet |
| Warung Ngisor Nongko | warung-nongko (3) | 14 x 10 | open to the road | 1956 / 1186 / 33 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 1, 1 | must be a landmark plot, not `use: warung`; a jackfruit tree through the roof |
| Warung Pemanasan | warung-pemanasan (3) | 14 x 10 | open to the road | 1972 / 446 / 27 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 1, 2 | must be a landmark plot, not `use: warung`; big green teapot on the roof |
| Simpang Papat Mlengkung | simpang-patang-dalan (3) | 18 x 14 | corner of the junction | 1297 / 676 / 54 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 1, 3 | pole with all arrows to the same place, fruit stall |
| Simpang Papat Mlengkung Toko | simpang-patang-dalan (3) | 16 x 15 | corner of the junction | 1116 / 196 / 34 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 1, 4 | the shop on another corner of the same junction |
| Hotel Transit Sebentar | hotel-transit (3) | 46 x 48 | yard open to the road | 2482 / 1028 / 70 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 2, 2 | U of low rooms round one very tall cypress |
| Grojogan Kembar Siji | grojogan-kembar (3) | 56 x 66 | car park and gate on the road | 4477 / 1373 / 188 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 2, 3 | rock of 18 m at the back is part of the design, plot stays level; one fall runs, one is dry |
| SMA Gelora | sma-gelora (3) | 78 x 86 | long side on the road | 3212 / 1020 / 150 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 3, 1 | green roof on two floors, running track behind the wall DISIPLIN |
| Taman Nyicil Permai | perum-nyicil (3) | 100 x 82 | big gate on the road | 4038 / 1532 / 206 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 3, 2 | houses are closed on purpose; half a fountain |
| Puri Prasasti Anyar | puri-prasasti (3) | 96 x 84 | split brick gate on the road | 3304 / 1494 / 190 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 3, 3 | three palace roofs, slope of 9 m behind |
| Makam Dele | makam-beji (2) | 58 x 60 | low bamboo fence on the road | 4964 / 1182 / 100 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 4, 3 | three terraces with bamboo round it; quiet |
| Masjid Dadar Rejo | masjid-mts (2) | 58 x 58 | forecourt on the road | 4769 / 1211 / 151 | [kecil-1.jpg](gambar-junrejo/kecil-1.jpg) row 4, 4 | blue dome, one minaret, school building behind; quiet, no joke |
| Lapangan Wetan | lapangan-dadaprejo (2) | 88 x 64 | fence on the road | 1720 / 543 / 58 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 2, 4 | football field, small stand, goats |
| Polsek Ndeso | polsek-junrejo (2) | 28 x 26 | yard on the road | 1641 / 584 / 22 | [kecil-2.jpg](gambar-junrejo/kecil-2.jpg) row 2, 1 | low house, tall radio mast, a car without wheels in the yard |

By night: [kecil-malam](gambar-junrejo/kecil-malam.jpg).

**Over the budget of 4,000 / 1,500 / 200 for small ones**

- Near: Makam Dele 4964, Makam Dadar Rejo 4948, Masjid Dadar Rejo 4769, Grojogan Kembar Siji 4477. All four are grounds of about 60 m.
- Middle: Taman Nyicil Permai 1532.
- Far: Taman Nyicil Permai 206.

**For the map team**

- The shape only appears on a plot with `what: 'landmark'` and the exact name. Several of these places are planned smaller than the wanted ground above, or as `use: 'warung'`.
- Some grounds are smaller than in `belum.json` (the resort 96 x 84 for 180 x 140, the estate 100 x 82 for 120 x 90, the cemeteries about 60 x 60). The rest there is ordinary land.
- Plots wider than about 60 m must lie well inside their 250 m square.

**Checked, and what the checks still say**

- `tsc` clean, `cek_nama.py` 0 and 0. A copy of `cek_rumah.mjs` that can load these sample squares was run on groups 9 to 18.
- Grojogan Kembar Siji: on the rock the picture is in places higher than what holds (mostly .2 to .8 m, single spots up to 1.9 m).
- **Not solved: narrow gaps on top of that rock.** The walk test can get up there, and at some sizes it finds crevices between two bands of what holds that it cannot leave: none at the wanted size, 4 cells of 25 cm at 0.87, about 20 at 0.9, 14 at 1.03, 20 at 1.1, 7 at 1.15. They come from `tebing()` in `patokan-alam.ts`, which other designs use too: at the wanted size the same test counts 78 cells at Grojogan Nguping and 31 at Watu Ngadeg. The repair belongs in that tool. Until then place Grojogan Kembar Siji at 56 x 66.
- Makam Dele: bamboo is drawn higher than what holds, above the hedge.
- Water jets and thin pipes have no solid.
- All seen on the flat sample road only, not on the real spot in the map.

## Over the budget of 9,000 / 1,500 / 200

- Taman Kala Wingi: 5009 / 1535 / 243 (a big park; 25,000 near is allowed, the other two are slightly over)

## Not built

All places of this district in `belum.json` have a shape now. Median Cekak and Kampung Anggrek Manja have theirs in `src/region/pinggir.ts`, by the roadside team.

## Checked

- A walk from the road on foot (steps of at most 47 cm, hops of about 1 m) at 0.8, 1 and 1.25 of the wanted size, turned, and with the way in off centre: every open room is reached and there is no pocket one falls into and cannot leave. The test still names a few single cells right at the edge of a ramp of Gunung Resik; I take them for rounding of the test, nobody has walked them in the game.
- `cek_rumah.mjs`: nothing solid to the eye that a body walks through. Its remaining notes are about branches, roots and cladding drawn higher than what holds.
- Pictures by day, some at dusk and dawn, by night for the places in malam-1 to 3. All on a flat sample square: none has been seen on its real spot in the map yet.

## Repairs after the two checks (24 December)

The triangle counts in the table are the counts after the repairs. The pictures above are still the old ones.

- **Light**: `c.lamps` = a lamp whose bulb can be seen (light on the ground and a halo). `c.glow` (new) = light whose bulb cannot be seen: it lights the ground and walls, no halo. A lamp from `lamp()` finds the nearest pole, wall or roof by itself (`gantung.ts`).
- **Slopes, rocks**: `patokan-alam.ts`. What is drawn and what holds lie in the same plane.
- Gunung Resik: ramp and slopes can be walked as drawn, headlights on the bulldozer. Jembatan Muter: new stairs. Simpang Kates: a papaya tree that looks like one.
- Halte Lombok ends in a point that curls up, Halte Terong is fat at one end: they no longer look alike.
- Kendi Gedhe, Vihara Stupa Emas, Lorong Trembesi, the village halls, the four petrol stations and Gedung Setuju: solids, boards or lamps put right.
- A yard that was filled up is now solid ground for wheels as well; its edge above 0.55 m is a wall to them (1 m within 4 m of `door`). So for the map: `y` of the plot = height of the road at the door.

## Third round (25 December)

The triangle counts in all tables are the new ones. Picture: [halls and petrol stations](gambar-junrejo/perbaikan-balai-pom.jpg).

Twelve village halls, four petrol stations and the health post shared one shape before. Each has its own now (`patokan-balai.ts`, `patokan-pom.ts`), and two places are new (`patokan-tambah-tenang.ts`).

| name of the plot | ground | near / middle / far | what one remembers |
|---|---|---|---|
| Balai Desa Ijo Rejo | 24 x 22 | 1314 / 474 / 70 | long low hall, number 040 on the queue board |
| Balai Desa Dele | 24 x 22 | 1308 / 360 / 28 | two floors, soybean pods and tempeh on the gable |
| Balai Desa Bumi Adem | 24 x 22 | 1986 / 632 / 82 | joglo, cart with round concrete apples |
| Balai Desa Jembar | 24 x 22 | 1089 / 506 / 48 | very long roof, the suggestion box is locked |
| Balai Desa Rukun | 24 x 22 | 1083 / 520 / 28 | white front with columns, two loudspeakers like horns, bench under the mango tree |
| Balai Desa Nuwun Sewu | 24 x 22 | 800 / 376 / 32 | low square roof, notice board that hangs crooked |
| Balai Desa Kembang | 24 x 22 | 1887 / 475 / 76 | eight corners with petals, tower of flower pots |
| Balai Desa Brambang | 24 x 22 | 1722 / 700 / 50 | giant shallot on the roof, scale, drying racks |
| Balai Desa Sumber Wangi | 24 x 22 | 1639 / 1013 / 102 | tiny hall, huge stage with loudspeakers |
| Balai Desa Gabah | 24 x 22 | 884 / 532 / 82 | roof in three steps, rice barn on legs |
| Balai Desa Sumber Kabar | 24 x 22 | 673 / 268 / 22 | sports hall beside a sloping pitch |
| Balai Desa Pilah | 24 x 22 | 1470 / 411 / 157 | roofs that lean inwards, eleven bins and a twelfth |
| Pom Kurang Sithik | 44 x 36 | 1766 / 948 / 144 | green wave, a coin with a bite out of it |
| Pom Turah Sithik | 44 x 36 | 1512 / 568 / 146 | red butterfly roof, a sweet on a pole |
| Pom Ngampir Gigit | 44 x 36 | 2666 / 755 / 200 | orange jaw with teeth, trucks |
| Pom Ngos Ngisor | 46 x 38 | 1549 / 722 / 152 | round stadium roof, giant tyre, prayer room |
| Puskesmas Ngisor | 24 x 26 | 1512 / 686 / 108 | two floors, a kind giant scale, bay for the ambulance |
| Masjid Limo Dalan | 36 x 34 | 2648 / 1238 / 122 | three-step roof, tall white minaret; quiet |
| Gereja Pojok Limo Dalan | 24 x 24 | 1114 / 361 / 70 | steep roof down to the ground, bell tower; quiet |

- SMA Gelora: brick red, the gate is in line with the way in. Polsek Ndeso: the board "BARANG HILANG" stands beside the path, not on it. Sumber Jeding: brick wall with three spouts, overflow and a small stream to the road. Makam Dele, Puri Prasasti Anyar, Taman Nyicil Permai, Hotel Transit Sebentar: gates follow the way in.
- Grojogan Kembar Siji: what holds follows the drawn rock. The walk test still finds a few spots on the very top that it cannot leave: three single ones at the wanted size, groups of 8, 6 and 1 at 0.87, four groups of 1 to 3 at 1.15 (one spot is 0.25 m).
- Real key presses (walk in, wander, ride in at full speed) in 51 places on a test map: nobody stuck for good, apart from the fall described below.

**For the map team**: halls 24 x 22, petrol stations 44 x 36 or 46 x 38, Puskesmas Ngisor 24 x 26, Masjid Limo Dalan 36 x 34, Gereja Pojok Limo Dalan 24 x 24. Makam Dele: a `landmark` plot. Pagar Barak Ijo Gerbang: way in in the middle.

**Found in the game itself, not changed**: whoever gets up after a fall is put on the land under him, not on the floor he fell on (`src/game/crash.ts` calls `H.put(g.x, g.z, ...)` when the fall is over, and `put()` in `src/player.ts` looks for a floor only up to `h(x, z) + .3`; the height of the body, `g.y`, is not used). On stairs, dikes and terraces he then stands up to 1.35 m inside them (tried at Kali Karet and Warung Undak-Undakan) and only gets out by jumping.
