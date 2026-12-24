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

Di luar kota: Brantas turun terus sampai jembatan (-12), lalu naik ke Jalan Kembang (13), Nduwur (98 sampai 265), sama urutannya dengan jalan asli ke utara (-25 di jembatan, lalu naik sampai 98 di 2,7 km). Barat naik (12 sampai 38), timur dan tenggara turun terus sampai -170 ke arah kota besar.

**Aturan:** titik tinggi kota lama ada di `POINTS` (`src/layout.ts`), jalan luar di `FIX` (`scripts/peta/tanah.mjs`). Sesudah mengubah salah satunya: `tanah.mjs`, `warna.py`, `tulis.mjs`, `cek.mjs`.
