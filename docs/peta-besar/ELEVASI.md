# Naik turun jalan, aslinya dan punya kita (24 Des 2026)

Perintah user: "elevasinya ngikutin batu aja, gapapa dikecilin, tapi naik turunnya ikutin di batu yang asli". Angka = meter terhadap alun-alun, diambil tiap seperlima panjang jalan, searah titik di `src/layout.ts`. Asli = data ketinggian terbuka (`data/raw/dem_13_*`), dihaluskan supaya atap rumah tidak ikut.

| Jalan | Asli | Kita |
|---|---|---|
| Gajah Mada (timur ke barat) | -2 0 1 3 5 6 | 0 0 1 2 5 9 |
| Ahmad Yani (ke selatan) | 6 10 13 17 22 26 | 9 10 10 11 12 13 |
| Brantas (ke utara) | 6 1 -3 -7 -10 -12 | 9 7 4 1 -2 -5 |
| Bromo (ke Semeru) | -12 -13 -14 -12 -11 -12 | -5 -6 -6 -4 -3 -2 |
| Semeru (ke bundaran) | -12 -11 -10 -9 -7 -5 | -2 -2 -1 -1 -1 0 |
| Kartini (barat ke timur) | 14 12 9 7 4 2 | 10 10 9 7 4 2 |
| Sudiro (ke selatan) | 1 2 4 5 7 8 | 1 1 2 3 4 5 |
| Agus Salim (ke selatan) | -2 -2 -1 0 1 2 | 0 0 0 1 1 2 |
| WR Supratman (barat ke timur) | 26 22 17 11 8 2 | 13 11 7 4 3 2 |
| Panderman (ke timur) | -3 -5 -7 -8 -10 -13 | 0 -2 -3 -4 -5 -6 |

Pengecualian yang diminta user: ujung Bromo di Semeru tetap naik (di data aslinya turun 1 m di 60 m terakhir), dan perempatan bank sengaja lebih tinggi.

## Di luar kota lama: sekarang dari data ketinggian asli (24 Des 2026, malam)

`scripts/peta/tanah.mjs` tidak lagi memakai titik tinggi karangan (`FIX`). Caranya (`scripts/peta/asli/bumi.mjs`):
- Tiap titik peta dibalikkan lewat `lipatan.json` ke tempat aslinya, lalu tingginya dibaca dari `data/raw/dem_*.png`. Nol = alun-alun (893 m di atas laut).
- Tinggi dikecilkan sebanding jaraknya ke alun-alun. Jadi **sudut gunung dari alun-alun sama dengan aslinya**: Panderman 13,4 derajat (kita 13,5), Arjuno 9,9 (kita 9,3), Banyak 4,7 (kita 4,5).
- **Jalan memakai kemiringan aslinya**, bukan selisih tingginya. Tanjakan 8 persen di Batu tetap 8 persen di sini, cuma lebih pendek. Selisih yang tidak ketemu di jalan melingkar dibagi rata.
- Batas tercuram: jalan besar 10 persen, jalan 13, kampung menanjak 18, gang 15, tani 16. Boleh lebih: Mantol 12, Banyu Umeb dan Sumber Berantas 13, Lingkar Kidul 12, Gending Atas 11, Lingkar Kulon, Srebet, dan Kungkum 15. Aslinya sampai 25 persen di Mantol.
- Tinggi di dalam kota lama tidak berubah. Bukit karangan di selatan alun-alun sudah dibuang (`natural()` di `src/layout.ts`).
- Ke selatan dari alun-alun (kompas 140 sampai 188) tidak ada tanah yang lebih dari 3,7 derajat di atas cakrawala. Yang mulai naik sesudah itu kaki Gunung Caping dan gunung di belakangnya, memang ada di situ.

Persen. "Curam" = 60 m tercuram. "Mirip" = 1 kalau naik turunnya persis sama urutannya.

| Jalan (id) | Panjang m | Rata asli | Rata kita | Curam asli | Curam kita | Mirip |
|---|---|---|---|---|---|---|
| sudirman | 1018 | 2.8 | 2.2 | 4.9 | 4.4 | 0.82 |
| trunojoyo | 1087 | 5.1 | 5.7 | 12.6 | 9.8 | 0.90 |
| payung | 2557 | 4.0 | 4.3 | 24.1 | 11.8 | 0.14 |
| pujon | 300 | -2.3 | -3.0 | 3.2 | 4.2 | 0.92 |
| brantas | 434 | -0.7 | -1.3 | 8.3 | 8.8 | 0.97 |
| kembang | 1453 | 4.6 | 5.0 | 7.6 | 8.2 | 0.69 |
| punten | 364 | 7.9 | 8.2 | 9.9 | 9.8 | 0.89 |
| tulungrejo | 769 | 7.6 | 8.5 | 9.3 | 9.8 | 0.29 |
| cangar | 2112 | 5.2 | 5.6 | 12.8 | 12.6 | 0.74 |
| sumberbrantas | 691 | -4.7 | -5.2 | 15.6 | 11.2 | 0.79 |
| suropati | 918 | 2.6 | 3.5 | 5.9 | 8.0 | 0.74 |
| hasanudin | 502 | 3.2 | 3.0 | 4.7 | 4.5 | 0.94 |
| gani-bawah | 273 | 5.1 | 5.5 | 6.8 | 7.3 | 0.96 |
| sultan-agung | 688 | 4.1 | 3.6 | 7.4 | 6.5 | 0.99 |
| jempol-kulon | 105 | 4.9 | 4.1 | 5.0 | 4.4 | 1.00 |
| jempol-lor | 159 | -6.1 | -5.6 | 6.8 | 6.3 | 0.95 |
| gani-atas | 768 | 6.8 | 7.0 | 8.5 | 9.5 | 0.52 |
| agus-salim | 586 | 2.2 | 1.6 | 5.8 | 5.0 | 0.99 |
| agus-salim-ngisor | 186 | -1.3 | -1.3 | 3.1 | 2.9 | 1.00 |
| diponegoro | 627 | -1.6 | -2.1 | 3.4 | 4.0 | 0.64 |
| imam-bonjol | 465 | -6.6 | -6.1 | 9.4 | 8.2 | 0.97 |
| pattimura-atas | 271 | -3.6 | -3.4 | 4.2 | 4.7 | 0.91 |
| pattimura | 702 | -4.0 | -4.0 | 7.0 | 8.0 | 0.84 |
| dewi-sartika | 646 | 6.7 | 6.2 | 10.3 | 9.3 | 0.94 |
| soekarno | 3605 | -4.2 | -4.1 | 7.6 | 7.8 | 0.91 |
| kota-besar | 399 | -2.5 | -2.5 | 3.4 | 3.7 | 0.97 |
| hatta | 1358 | -0.7 | -0.4 | 7.9 | 7.7 | 0.57 |
| oro-oro-ombo | 1728 | -0.5 | -0.5 | 7.4 | 5.6 | 0.64 |
| tlekung | 460 | -3.5 | -3.5 | 4.8 | 5.7 | 0.93 |
| hasanudin-kidul | 1750 | -7.3 | -7.2 | 11.4 | 9.8 | 0.93 |
| junrejo | 869 | 4.1 | 4.0 | 5.8 | 6.8 | 0.94 |
| junrejo-kidul | 1077 | -1.5 | -1.6 | 6.6 | 4.7 | 0.21 |
| lingkar-kidul | 1383 | 9.2 | 8.6 | 15.2 | 11.8 | 0.55 |
| pandanrejo | 1718 | -2.4 | -2.2 | 13.5 | 9.8 | 0.93 |
| giripurno | 2353 | -2.2 | -2.3 | 20.2 | 9.8 | 0.64 |
| wukir | 1220 | -4.3 | -4.3 | 8.5 | 8.1 | 0.98 |
| alternatif | 3131 | -3.4 | -3.3 | 19.0 | 12.7 | 0.81 |
| mojowarno | 1219 | 4.6 | 4.6 | 9.1 | 8.7 | 0.78 |
| locari | 2474 | 4.9 | 5.1 | 9.0 | 9.6 | 0.92 |
| dadaprejo | 636 | 0.7 | 1.1 | 6.8 | 6.5 | 0.84 |
| lingkar-kulon | 619 | 7.1 | 6.4 | 15.5 | 14.7 | 0.99 |
| punggung | 2470 | -5.1 | -5.4 | 14.1 | 13.3 | 0.97 |
| selecta | 217 | -3.5 | -3.4 | 5.2 | 5.0 | 0.81 |
| kungkuk | 1447 | -3.7 | -3.6 | 14.2 | 13.6 | 0.42 |
| gunungsari | 722 | 1.2 | 1.3 | 6.8 | 5.8 | 0.96 |
| wongso | 703 | -1.9 | -1.8 | 6.2 | 6.0 | 0.40 |
| sumberejo | 1061 | -1.4 | -1.2 | 12.8 | 10.0 | 0.40 |
| indragiri | 592 | 2.4 | 2.5 | 6.5 | 6.5 | 0.99 |

**Aturan:** titik tinggi kota lama ada di `POINTS` (`src/layout.ts`). Di luar itu jangan mengarang titik tinggi: ubah garis jalannya di `peta.json`, atau batas curamnya (`SLOPE`, `STEEP` di `tanah.mjs`). Sesudah itu: `node scripts/peta/tanah.mjs`, `python3 scripts/peta/warna.py public/peta/warna.raw public/peta/warna.webp`, `node scripts/peta/asli/uji_tanah.mjs`, `node scripts/peta/asli/uji_tembus.mjs`, lalu kavling dibuat ulang.
