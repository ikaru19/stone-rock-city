# Gunung dari jalan besar: Batu asli dan peta kita

Dihitung 24 Des 2026, 19.40, dari data ketinggian `data/raw/dem_*.png` di 45 titik jalan asli dan 44 titik yang sepadan di peta kita. Belum ada berkas game yang diubah.
Ingatan user tetap menang atas semua angka di sini.

## Kesimpulan
Ada lima hal yang bakal terasa salah buat orang Batu. Nomor 1 sampai 3 bisa dibereskan dengan satu rumus tinggi, tanpa memindahkan satu rumah pun. Urutannya dari yang paling mengganggu.

| no | yang salah di peta kita | yang asli | perbaikan terkecil |
|---|---|---|---|
| 1 | **Ada gunung besar palsu di timur-tenggara**, di (7900, 4100), tinggi 1.346 m. Kalau turun lewat Jalan Raya Oleh-Oleh, dia berdiri di depan mata setinggi 11 sampai 20 derajat, bentuknya mirip Panderman. | Di arah itu cuma dataran rendah. Yang kelihatan cuma Semeru, jauh dan kecil: 3 sampai 4 derajat, kalau pagi cerah. | Turunkan ke dataran. Semeru kecil digambar di cakrawala saja. |
| 2 | **Gunung besar 1,6 sampai 1,8 kali terlalu tinggi.** Dari kota, Arjuno (17 sampai 18 derajat) mengalahkan Panderman (14). | Dari kota, Panderman yang paling tinggi (14), Arjuno 10, Butak 10. | Rumus di bawah. |
| 3 | **Panderman bukan puncak.** Tanah di selatan dan baratnya naik terus dari 1.100 ke 1.280 m, lalu rata seluas 3,2 km2 seperti meja. | Panderman kerucut sendiri. Di belakangnya turun dulu, baru Butak. | Rumus di bawah. |
| 4 | **Jalan Raya Oleh-Oleh menghadap barat laut terus** (304 sampai 309 derajat, di ujung atas 299). Panderman selalu di kiri 41 sampai 58 derajat, di balik ruko. | Di Mojorejo jalannya menghadap barat (271), jadi **Panderman tepat di depan**, 10 derajat di atas cakrawala. | Belokkan bagian tengahnya, lihat di bawah. |
| 5 | **Gunung Banyak (Bukit Ngalamun) terlalu pendek**: dari jalan ke barat cuma 5 sampai 6 derajat. | Dari Sudirman 7 sampai 10 derajat di kanan depan, dari Trunojoyo 12 sampai 14. Ini patokan jalan ke barat. | Naikkan dari 223 ke sekitar 390 m. |

**Nomor 1 kemungkinan ikut bikin user bingung.** Orang Batu yang melihat kerucut besar di depan mengira dirinya menghadap Panderman, padahal dia sedang turun ke arah Malang. Ini dugaan, belum ditanyakan. Gambarnya sudah dilihat langsung di game dari (3170, 2113) menghadap tenggara jam 09.30: gunungnya memang memenuhi ujung jalan.

## Kenapa bisa begitu
- `public/terrain.json` memendekkan jarak dari 19 km jadi 10 km, tapi tingginya hampir tidak ikut dipendekkan. Arjuno aslinya 13,7 km dari alun-alun, di kita 7,3 km, dengan tinggi yang nyaris sama.
- Di `terrain.json` arah kompas 100 sampai 140, jarak 6.400 sampai 9.400, ada tonjolan yang tidak ada di data asli, sampai 1.488 m lebih tinggi.
- `tanah.bin` menyimpan tinggi sampai 32.000 x 0,04 = **1.280 m**. Semua yang lebih tinggi terpotong rata: 3,2 km2 di barat daya dan 0,5 km2 di kaki Arjuno.

## Resep nomor 1 sampai 3
Tidak ada kavling di atas 330 m (sudah dicek, 30.287 kavling). Jalan di atas 380 m cuma Jalur Caping. Jadi rumus yang bekerja di atas 380 m tidak menggeser rumah, gang, atau jalan mobil.

```js
// x timur, z selatan, y = tinggi sekarang, sebelum dibulatkan ke tanah.bin
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
function gunung(x, z, y) {
  // 1. gunung palsu di timur-tenggara, cuma di luar kotak 5 km
  const kompas = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360, tepi = Math.max(Math.abs(x), Math.abs(z))
  const w = sm(88, 98, kompas) * (1 - sm(140, 150, kompas)) * sm(5000, 5600, tepi)
  y += (Math.min(y, -150) - y) * w
  // 2. gunung besar ikut dipendekkan seperti jaraknya, Panderman tidak
  const r = Math.hypot(x + 3100, z - 3200), dekat = 1 - sm(200, 1000, r)
  if (y > 380) { const p = 380 + (y - 380) * .44; y = p + (y - p) * dekat }
  // 3. Panderman jadi puncak sendiri, dengan lembah di belakangnya
  if (r < 1700) y = Math.min(y, 1100 - .5 * Math.min(r, 700) + 600 * sm(1000, 1700, r))
  return y
}
```

**Dipasang di dua tempat:** di akhir `scripts/peta/tanah.mjs`, sebelum `Math.round(clamp(...))`, supaya tidak ada lagi yang terpotong di 1.280, dan di `farH` dalam `src/region/region.ts` untuk gunung di luar kotak 5 km.
**Ikut disesuaikan:**
- `warna.py` dijalankan lagi kalau warnanya bergantung tinggi. Cap tanah di `daftar.json` berubah, jadi `cek.mjs` memberi peringatan walaupun rumahnya tetap pas.
- Tinggi titik Jalur Caping di `jalan.json` yang di atas 380 m, dengan rumus yang sama.
- Warna batu di puncak. `src/region/soil.ts` baris 66 mulai mewarnai di 1.750 m dan baris 58 di 780 m. Sesudah rumus ini puncak tertinggi sekitar 1.230 m, jadi angka baris 66 perlu turun ke sekitar 950 sampai 1.200.
- `src/nightlight.ts`, `src/skyline.ts`, dan `src/world.ts` juga membaca `terrain.json`. Cek sesudahnya.

**Hasil hitungan sebelum dan sesudah** (rata-rata sudut puncak di 44 titik):

| gunung | asli | kita sekarang | sesudah resep |
|---|---|---|---|
| Panderman | 11,9° | 12,8° | 12,8° |
| Arjuno | 10,1° | 17,5° | 9,3° |
| Welirang | 8,0° | 13,8° | 7,4° |
| Butak | 9,3° | 15,0° | 8,3° |
| Anjasmoro | 6,5° | 10,7° | 6,3° |
| Gunung palsu di timur-tenggara | tidak ada | 9,0° | hilang |

Beda garis langit dengan yang asli turun dari 4,6 jadi 2,8 derajat, rata-rata ke semua arah.

Garis langit barat daya dari Jalan Gajah Mada, kompas 204 sampai 249, tiap 3 derajat:
```
asli      8  8  9 10 12 14 13 11 11 10 10 10 10  9  8  7
sekarang 10 12 15 16 15 16 14 14 14 14 15 15 15 14 13 10   rata seperti meja
resep     7  8  9 10 11 12 14 13 12 10  9 10 10  9  8  7
```

**Semeru yang benar:** kerucut kecil biru keabuan di `src/skyline.ts`, arah kompas 121 (31 derajat di hitungan game), jarak 15.000, puncak sekitar 680 m, setengah lebar 1.500 m. Dari alun-alun jadi 2,6 derajat dan dari gerbang bawah sekitar 4,8 (aslinya 2,9 dan 3,9). Letaknya di sebelah kiri siluet kota besar. Kelihatan pagi, hilang kalau siang berkabut.

## Resep nomor 4: belokan Jalan Raya Oleh-Oleh
Dengan ruko 7 m di dua sisi dan muka toko 9 m dari tengah jalan, gunung setinggi 11 derajat cuma kelihatan kalau letaknya **kurang dari sekitar 18 derajat** dari arah jalan. Kalau rukonya 3 lantai, kurang dari 12 derajat. Jadi memundurkan toko tidak cukup, jalannya harus menghadap gunung.

| bagian | asli menghadap | Panderman asli |
|---|---|---|
| gerbang bawah sampai kampus, 0 sampai 0,7 km | 300 sampai 335 | kiri 25 sampai 61 |
| **lurus ke barat lewat Mojorejo, 0,8 sampai 2,3 km** | **291, lalu 270, lalu 283** | **kiri 20, tepat di depan sejauh 500 m, lalu kiri 13** |
| sesudah belokan, ke Beji sampai atas | 295 sampai 333 | kiri 25 sampai 68, cuma kelihatan di sela bangunan |

Di peta kita, dari sekitar (3170, 2113) Panderman ada di kompas 260. Jadi cukup satu bagian sepanjang 700 sampai 900 m yang menghadap 255 sampai 270, lalu belok kanan lagi. Dikerjakan sekalian dengan garis jalan yang sudah menunggu di `KENAL-JALAN.md`, karena kavling di situ harus dihitung ulang.

## Resep nomor 5: Bukit Ngalamun
Di `FIX` dalam `tanah.mjs`, `[-2750, -1150, 230]` jadi sekitar 350. Jalannya jadi menanjak 16 persen, masih di bawah batas 18. Puncak tanpa jalan di sebelahnya dibuat 390 m. Ini mengubah tinggi Jalan Ngalamun dan awal Jalan Punggung, jadi kavling di sekitarnya dihitung ulang.

## Yang lebih kecil
- **Jalan bunga.** Aslinya lurus ke utara (4 sampai 12 derajat dari jembatan sampai Punten). Welirang hampir di depan (kanan 14 sampai 27) dan Arjuno di arah jam 1 (kanan 28 sampai 43). Jalan Kembang membelok ke barat laut (348 lalu 334), jadi Arjuno pindah ke arah jam 2, kanan 48 sampai 67. Kalau garisnya dihitung ulang, buat bagian atasnya menghadap utara.
- **Jalan Nduwur** berkelok dari 39 ke 308 derajat. Aslinya hampir lurus ke utara dari Punten sampai atas Tulungrejo (352 sampai 12).
- **Bukit palsu di timur laut** di (2700 sampai 3000, -1700), tinggi 318 sampai 379 m. Aslinya di arah itu sekitar 0 sampai 120 m. Dari jalan bunga dia berdiri 7 derajat di kanan, aslinya 1 sampai 4. Sumbernya juga `terrain.json`: tanah di jarak 2.700 sampai 4.000, arah kompas 40 sampai 165, dinaikkan sampai 546 m di atas data asli. Perbaikannya mengubah tanah di antara desa, jadi tunggu hitungan tanah berikutnya.
- **Bukit Kebun Apel** di selatan Jalan WR Supratman menutup langit selatan setinggi 7 sampai 10 derajat. Aslinya tanah di situ naik pelan, 1 sampai 4 derajat. **Sudah dijawab user 24 Des 20.25: hapus.** Caranya di `PETA-PADAT.md`.
- **Selatan tetap bukan gunung**, sesuai kata user. Resep ini tidak menaikkan apa pun di selatan.

## Tertutup rumah atau tidak
Rumah asli diambil dari garis bangunan di peta terbuka, dianggap dua lantai (7 m) kalau jumlah lantainya tidak tercatat. Rumah kita dari `jauh.bin`. Persen = bagian gunung yang tertutup rumah, rata-rata di jalan itu.

| jalan | Panderman asli / kita | Arjuno asli / kita | sisi jalan yang ada bangunannya, asli / kita | jarak muka bangunan dari tengah jalan, asli / kita |
|---|---|---|---|---|
| Ir. Soekarno / Raya Oleh-Oleh | 36 / 77 | 14 / 87 | 4 sampai 27% / 75% | 10 sampai 20 m / 9 m |
| Panglima Sudirman / Raya Barat | 48 / 100 | 37 / 89 | 31% / 77% | 9 sampai 15 m / 7 m |
| Bukit Berbunga / Kembang | 4 / 83 | 65 / 93 | 27% / 84% | 10 sampai 15 m / 7 m |
| Diponegoro, Imam Bonjol, WR Supratman / WR Supratman | 80 / 99 | 94 / 98 | 60% / 85% | 11 sampai 16 m / 7 m |

Jalan kecil di pusat kota aslinya juga rapat, jadi di sana gunung memang jarang kelihatan. Bedanya ada di jalan besar yang keluar kota: **aslinya terbuka, di kita seperti lorong**. Angka asli adalah batas bawah, karena tidak semua bangunan sudah digambar orang di peta terbuka, terutama di Ir. Soekarno. Jarak muka bangunan lebih bisa dipercaya daripada persennya.

## Semua titik
Isi kolom gunung: arah dari depan pengendara dalam derajat, tinggi puncak di atas cakrawala, dan persen yang tertutup rumah. "bukit" artinya puncaknya tertutup tanah yang lebih dekat. "depan" artinya kurang dari 7 derajat dari arah jalan.
Kalau jalannya dilewati ke arah sebaliknya, kiri jadi kanan dan sudutnya 180 dikurangi angka itu.

| titik | asli | kita | jalan menghadap (asli / kita) | Panderman asli | Panderman kita | Arjuno asli | Arjuno kita | Gn. Banyak asli | Gn. Banyak kita |
|---|---|---|---|---|---|---|---|---|---|
| 1 Ir. Soekarno ke kota 1 | 6013, 4321 | 3861, 2655 | BL 313 / BL 306 | kiri 38, 9°, 89% | kiri 41, 10°, 100% | kanan 52, 10°, 8% | kanan 53, 16°, 100% | kiri 8, 4°, 77% | depan, 3°, bukit |
| 2 Ir. Soekarno ke kota 2 | 5652, 3852 | 3512, 2389 | B 290 / BL 308 | kiri 19, 9°, 0% | kiri 45, 11°, 100% | kanan 75, 10°, 0% | kanan 54, 16°, 99% | kanan 13, 4°, 0% | kiri 9, 3°, bukit |
| 3 Ir. Soekarno ke kota 3 | 5050, 3742 | 3170, 2113 | B 271 / BL 309 | depan, 10°, 0% | kiri 49, 11°, 0% | kanan 97, 10°, 6% | kanan 55, 16°, 0% | kanan 34, 4°, 0% | kiri 10, 3°, 44% |
| 4 Ir. Soekarno ke kota 4 | 4502, 3638 | 2858, 1857 | B 284 / BL 309 | kiri 14, 10°, 35% | kiri 52, 11°, 100% | kanan 86, 10°, 0% | kanan 58, 17°, 100% | kanan 22, 4°, 0% | kiri 11, 3°, bukit |
| 5 Ir. Soekarno ke kota 5 | 3919, 3440 | 2514, 1584 | BL 300 / BL 308 | kiri 31, 11°, 67% | kiri 54, 11°, 100% | kanan 72, 10°, 0% | kanan 61, 17°, 100% | kanan 7, 4°, 0% | kiri 11, 3°, 74% |
| 6 Ir. Soekarno ke kota 6 | 3479, 3045 | 2169, 1312 | BL 332 / BL 309 | kiri 67, 11°, 100% | kiri 58, 12°, 12% | kanan 42, 10°, 100% | kanan 64, 17°, 100% | kiri 25, 4°, 70% | kiri 12, 3°, 73% |
| 7 Ir. Soekarno ke kota 7 | 2974, 2618 | 1788, 1026 | BL 307 / BL 304 | kiri 45, 12°, 0% | kiri 58, 12°, 100% | kanan 70, 10°, 0% | kanan 71, 18°, 100% | depan, 4°, 0% | kiri 9, 3°, 64% |
| 8 Ir. Soekarno ke kota 8 | 2377, 2127 | 1316, 745 | BL 312 / BL 299 | kiri 56, 12°, 0% | kiri 58, 13°, 100% | kanan 68, 10°, 0% | kanan 81, 18°, 100% | depan, 4°, 53% | depan, 3°, 70% |
| 9 Pattimura | 1654, 1489 | 903, 373 | BL 311 / U 348 | kiri 64, 13°, 93% | kiri 113, 13°, 100% | kanan 72, 10°, 62% | kanan 36, 18°, 79% | depan, 5°, 48% | kiri 55, 3°, 41% |
| 10 Dewi Sartika depan pasar | 830, 1242 | 913, 134 | B 256 / U 20 | kiri 17, 14°, 55% | kiri 147, 12°, 100% | kanan 130, 10°, 96% | depan, 19°, 41% | kanan 52, 5°, 100% | kiri 91, 4°, 100% |
| 11 Sultan Agung awal | 148, 988 | 710, 687 | B 283 / B 261 | kiri 50, 15°, 81% | kiri 24, 14°, 88% | kanan 106, 9°, 78% | kanan 123, 17°, 92% | kanan 29, 5°, 54% | kanan 37, 3°, bukit |
| 12 Sultan Agung ujung | -386, 856 | 185, 757 | B 284 / B 249 | kiri 58, 16°, 36% | kiri 15, 15°, bukit | kanan 107, 9°, 0% | kanan 139, 16°, 98% | kanan 32, 5°, 4% | kanan 54, 3°, 100% |
| 13 Abdul Gani Bawah | -546, 592 | - | U 5 / - | kiri 144, 16°, 99% | - | kanan 27, 9°, 90% | - | kiri 51, 6°, 90% | - |
| 14 Ahmad Yani | -230, -7 | -244, 38 | U 20 / U 2 | kiri 161, 14°, 58% | kiri 140, 14°, 100% | kanan 12, 10°, 51% | kanan 31, 17°, 94% | kiri 77, 7°, 37% | kiri 67, 4°, 100% |
| 15 Brantas atas | -110, -325 | -216, -273 | TL 24 / U 357 | kiri 166, 13°, 70% | kiri 137, 14°, 100% | kanan 8, 10°, 60% | kanan 37, 18°, 100% | kiri 86, 7°, 100% | kiri 68, 5°, 100% |
| 16 Brantas jembatan | 108, -750 | -158, -709 | U 12 / T 76 | kiri 155, 12°, 46% | kanan 140, 13°, 100% | kanan 21, 11°, 7% | kiri 41, 19°, 100% | kiri 83, 7°, 25% | kiri 157, 5°, bukit |
| 17 Bukit Berbunga 1 | 110, -1190 | 211, -979 | U 4 / TL 25 | kiri 149, 11°, 2% | kiri 166, 12°, 51% | kanan 30, 11°, 92% | kanan 10, 20°, 72% | kiri 82, 7°, 0% | kiri 111, 4°, bukit |
| 18 Bukit Berbunga 2 | 171, -1890 | 245, -1273 | U 7 / U 348 | kiri 156, 10°, 0% | kiri 131, 11°, 85% | kanan 28, 11°, 0% | kanan 48, 21°, 100% | kiri 98, 7°, 0% | kiri 80, 4°, bukit |
| 19 Bukit Berbunga 3 | 278, -2584 | 147, -1556 | U 5 / BL 337 | kiri 156, 9°, 12% | kiri 123, 10°, 100% | kanan 32, 12°, 100% | kanan 61, 21°, 100% | kiri 107, 6°, 0% | kiri 75, 3°, bukit |
| 20 Bukit Berbunga 4 | 256, -3313 | 57, -1854 | U 356 / BL 334 | kiri 150, 8°, 3% | kiri 122, 10°, 94% | kanan 43, 12°, 68% | kanan 67, 21°, 100% | kiri 110, 5°, 95% | kiri 78, 3°, bukit |
| 21 Punten | 308, -4158 | 140, -2203 | U 12 / TL 39 | kiri 168, 7°, 0% | kanan 171, 9°, 81% | kanan 30, 13°, 100% | depan, 22°, 59% | kiri 137, 4°, 0% | kiri 149, 2°, bukit |
| 22 Tulungrejo | 461, -5239 | 64, -2813 | U 7 / BL 308 | kiri 165, 6°, 0% | kiri 101, 8°, 0% | kanan 39, 13°, 19% | kanan 99, 23°, 0% | kiri 142, 2°, 5% | kiri 69, 1°, bukit |
| 23 Tulungrejo atas | 382, -6429 | -208, -3381 | U 352 / BL 316 | kiri 153, 5°, 0% | kiri 113, 7°, 0% | kanan 60, 14°, 100% | kanan 99, 23°, 100% | kiri 136, 1°, 0% | kiri 87, -1°, 0% |
| 24 Junggo | 167, -7463 | 37, -4046 | U 360 / U 342 | kiri 163, 4°, 72% | kiri 139, 6°, 76% | kanan 59, 14°, 100% | kanan 78, 25°, 99% | kiri 150, 0°, 94% | kiri 118, -1°, bukit |
| 25 Cangar | -434, -8808 | 436, -4640 | TL 24 / TL 39 | kanan 168, 3°, 0% | kanan 165, 5°, 40% | kanan 45, 13°, 23% | kanan 26, 28°, 0% | belakang, -1°, 0% | belakang, -1°, bukit |
| 26 Gajah Mada | -22, -77 | -118, -46 | B 286 / B 269 | kiri 66, 14°, 100% | kiri 47, 14°, 100% | kanan 105, 10°, 100% | kanan 123, 18°, 100% | kanan 14, 7°, 100% | kanan 23, 4°, 100% |
| 27 Panglima Sudirman 1 | -438, -199 | -533, -88 | B 286 / B 266 | kiri 70, 14°, 100% | kiri 48, 15°, 100% | kanan 107, 10°, 100% | kanan 129, 17°, 66% | kanan 17, 7°, 98% | kanan 29, 5°, 100% |
| 28 Panglima Sudirman 2 | -969, -347 | -890, -134 | B 282 / B 272 | kiri 73, 14°, 43% | kiri 59, 15°, 100% | kanan 114, 10°, 12% | kanan 125, 17°, 100% | kanan 24, 9°, 56% | kanan 26, 5°, 100% |
| 29 Panglima Sudirman 3 | -1505, -476 | -1249, -97 | B 283 / B 257 | kiri 81, 14°, 0% | kiri 47, 16°, 100% | kanan 114, 10°, 0% | kanan 143, 16°, 100% | kanan 29, 10°, 30% | kanan 48, 6°, bukit |
| 30 Trunojoyo awal | -2013, -644 | -1612, -39 | B 290 / B 273 | kiri 95, 14°, 68% | kiri 68, 17°, bukit | kanan 110, 9°, 18% | kanan 128, 16°, 100% | kanan 30, 12°, 25% | kanan 41, 6°, bukit |
| 31 Trunojoyo tengah | -2528, -700 | -2013, -50 | B 275 / BD 237 | kiri 87, 14°, 0% | kiri 38, 17°, bukit | kanan 126, 9°, 0% | kanan 167, 15°, 13% | kanan 61, 14°, 0% | kanan 89, 7°, bukit |
| 32 Trunojoyo turun ke Songgoriti | -2978, -529 | -2504, -10 | BD 223 / BL 306 | kiri 41, 14°, bukit | kiri 115, 17°, bukit | belakang, 9°, 0% | kanan 100, 14°, 0% | kanan 135, 12°, 0% | kanan 42, 6°, 0% |
| 33 Payung bawah | -3293, -477 | -2726, 136 | S 163 / S 194 | kanan 15, 14°, bukit | kiri 7, 17°, bukit | kiri 120, 9°, 0% | kiri 148, 14°, 0% | kiri 152, 11°, 0% | kanan 165, 4°, 0% |
| 34 Payung tengah | -3644, -42 | -2994, -185 | BD 242 / BL 319 | kiri 70, 15°, 0% | kiri 137, 15°, bukit | kanan 161, 8°, 0% | kanan 89, 13°, 0% | kanan 137, 6°, 19% | kanan 54, 2°, 0% |
| 35 Payung atas | -4029, -316 | -3359, 117 | U 5 / BL 321 | kanan 163, 13°, 0% | kiri 145, 16°, bukit | kanan 40, 8°, 0% | kanan 88, 12°, 0% | kanan 29, 6°, 0% | kanan 65, -0°, 0% |
| 36 Lewat Payung | -4381, -1553 | -4206, -571 | U 351 / B 261 | belakang, 9°, 100% | kiri 98, 12°, bukit | kanan 58, 8°, 100% | kanan 153, 12°, 0% | kanan 87, 4°, bukit | kanan 167, -1°, bukit |
| 37 Imam Bonjol ke timur | 673, 969 | 670, 127 | T 71 / T 98 | kanan 165, 14°, 60% | kanan 133, 13°, bukit | kiri 44, 10°, 95% | kiri 72, 18°, 95% | kiri 124, 5°, 100% | kiri 168, 4°, 94% |
| 38 Diponegoro ke kota 1 | 798, 705 | 728, 136 | BL 314 / B 281 | kiri 80, 13°, 100% | kiri 49, 13°, bukit | kanan 73, 10°, 79% | kanan 105, 18°, 98% | kiri 11, 5°, 78% | kanan 10, 4°, 90% |
| 39 Diponegoro ke kota 2 | 491, 376 | 466, 98 | BL 317 / B 277 | kiri 88, 14°, 59% | kiri 48, 13°, bukit | kanan 72, 10°, 100% | kanan 111, 18°, 100% | kiri 15, 6°, 92% | kanan 14, 4°, 100% |
| 40 WR Supratman ke barat | 15, 234 | 40, 128 | B 266 / B 270 | kiri 42, 14°, 100% | kiri 44, 14°, bukit | kanan 125, 10°, 100% | kanan 121, 17°, 100% | kanan 39, 6°, 100% | kanan 25, 4°, 100% |
| 41 Oro-Oro Ombo 1 | 437, 1540 | -411, 1461 | Tg 149 / S 190 | kanan 91, 15°, 0% | kanan 47, 18°, bukit | kiri 122, 9°, 96% | kiri 162, 14°, 0% | kanan 165, 5°, 6% | kanan 128, 3°, 0% |
| 42 Oro-Oro Ombo 2 | 780, 2357 | 383, 1840 | S 171 / S 168 | kanan 82, 15°, 75% | kanan 80, 16°, bukit | kiri 147, 9°, 73% | kiri 145, 15°, 0% | kanan 147, 4°, 0% | kanan 145, 3°, 31% |
| 43 Oro-Oro Ombo 3 | 1035, 3164 | 969, 2462 | BD 213 / Tg 113 | kanan 52, 15°, 99% | kanan 147, 14°, bukit | kanan 170, 9°, 91% | kiri 95, 14°, 0% | kanan 108, 3°, 0% | kiri 159, 2°, 0% |
| 44 Tlekung | 1206, 3837 | 1590, 2720 | S 160 / T 109 | kanan 113, 15°, 0% | kanan 155, 13°, 100% | kiri 139, 8°, 5% | kiri 95, 14°, 0% | kanan 163, 3°, bukit | kiri 158, 2°, bukit |
| 45 Untung Suropati ke kota | -1047, 235 | -816, 189 | T 106 / T 83 | kanan 106, 16°, 0% | kanan 134, 16°, 86% | kiri 72, 9°, 66% | kiri 47, 16°, 100% | kiri 150, 7°, 0% | kiri 138, 5°, 100% |

Tanda "b" artinya puncaknya tertutup tanah yang lebih dekat. Kolom terakhir: tinggi puncak di peta kita kalau resep di atas dipasang.

| no | Butak asli / kita | Welirang asli / kita | Anjasmoro asli / kita | Semeru asli | "Semeru" kita | Arjuno, Butak, Welirang kita sesudah resep |
|---|---|---|---|---|---|---|
| 1 | kiri 64, 9° / kiri 55, 14° | kanan 46, 7° / kanan 49, 12° b | kanan 12, 5° / kanan 16, 8° | kanan 167, 4° | kanan 163, 20° | 9°, 8°, 7° |
| 2 | kiri 44, 9° / kiri 60, 14° | kanan 69, 8° / kanan 48, 12° b | kanan 34, 5° / kanan 15, 8° | kiri 170, 4° | kanan 163, 18° | 9°, 9°, 7° |
| 3 | kiri 26, 10° / kiri 64, 14° | kanan 90, 8° / kanan 49, 12° b | kanan 56, 5° / kanan 15, 8° | kiri 151, 4° | kanan 163, 16° | 9°, 9°, 7° |
| 4 | kiri 41, 10° / kiri 66, 15° | kanan 78, 8° / kanan 51, 13° | kanan 43, 5° / kanan 16, 8° | kiri 164, 4° | kanan 165, 15° | 9°, 9°, 7° |
| 5 | kiri 59, 10° / kiri 68, 15° | kanan 65, 7° / kanan 54, 13° | kanan 29, 5° / kanan 17, 8° | belakang, 4° | kanan 167, 14° | 9°, 9°, 7° |
| 6 | kiri 94, 10° / kiri 72, 15° | kanan 34, 8° / kanan 56, 13° | depan, 5° / kanan 18, 9° | kanan 147, 4° | kanan 167, 13° | 10°, 9°, 7° |
| 7 | kiri 71, 10° / kiri 72, 15° | kanan 61, 8° / kanan 63, 13° | kanan 23, 6° / kanan 23, 9° | kanan 173, 3° | kanan 172, 12° | 10°, 9°, 8° |
| 8 | kiri 80, 10° / kiri 71, 15° | kanan 58, 8° / kanan 71, 13° | kanan 19, 6° / kanan 30, 9° | kanan 169, 3° | belakang, 11° | 10°, 9°, 8° |
| 9 | kiri 84, 10° / kiri 124, 15° | kanan 62, 8° / kanan 25, 14° | kanan 21, 6° / kiri 18, 10° | kanan 169, 3° | kanan 130, 10° | 10°, 9°, 8° |
| 10 | kiri 33, 10° / kiri 158, 15° | kanan 119, 8° / depan, 14° | kanan 78, 6° / kiri 51, 10° | kiri 136, 3° | kanan 100, 10° | 10°, 8°, 8° |
| 11 | kiri 63, 10° / kiri 37, 16° | kanan 95, 7° / kanan 113, 13° | kanan 55, 6° / kanan 72, 10° | kiri 163, 3° | kiri 146, 10° | 9°, 9°, 7° |
| 12 | kiri 67, 10° b / kiri 28, 17° | kanan 96, 7° / kanan 129, 13° | kanan 55, 6° / kanan 88, 10° | kiri 164, 3° | kiri 135, 9° | 9°, 9°, 7° |
| 13 | kiri 150, 10° b / - | kanan 15, 7° / - | kiri 26, 6° / - | kanan 115, 3° | - | - |
| 14 | kiri 165, 10° b / kiri 148, 16° | depan, 8° / kanan 19, 14° | kiri 43, 7° / kiri 25, 11° | kanan 100, 3° | kanan 114, 8° | 9°, 9°, 7° |
| 15 | kiri 170, 10° b / kiri 144, 16° | depan, 8° / kanan 25, 14° | kiri 48, 7° / kiri 21, 12° | kanan 97, 3° | kanan 122, 8° | 10°, 9°, 8° |
| 16 | kiri 158, 9° b / kanan 134, 15° | kanan 8, 8° / kiri 53, 15° | kiri 38, 7° / kiri 103, 12° | kanan 110, 3° | kanan 44, 8° | 10°, 8°, 8° |
| 17 | kiri 151, 9° b / kiri 172, 14° | kanan 17, 9° / depan, 16° | kiri 31, 7° / kiri 55, 12° | kanan 118, 3° | kanan 99, 8° | 11°, 8°, 9° |
| 18 | kiri 156, 8° b / kiri 137, 13° | kanan 14, 9° / kanan 34, 16° | kiri 36, 7° / kiri 20, 13° | kanan 115, 3° | kanan 137, 8° | 11°, 7°, 9° |
| 19 | kiri 154, 8° / kiri 128, 13° | kanan 17, 9° / kanan 46, 16° | kiri 36, 8° / kiri 10, 13° | kanan 119, 3° | kanan 149, 8° | 11°, 7°, 9° |
| 20 | kiri 147, 8° / kiri 126, 12° | kanan 27, 10° / kanan 51, 17° | kiri 30, 8° / kiri 8, 13° | kanan 128, 3° | kanan 153, 7° | 11°, 7°, 9° |
| 21 | kiri 164, 7° / kanan 168, 11° | kanan 13, 10° / kiri 14, 17° | kiri 49, 8° / kiri 77, 14° | kanan 113, 3° | kanan 90, 7° | 12°, 6°, 9° |
| 22 | kiri 161, 6° / kiri 103, 10° | kanan 19, 10° / kanan 81, 18° | kiri 49, 8° / kanan 11, 14° | kanan 119, 3° | belakang, 6° | 12°, 5°, 9° |
| 23 | kiri 148, 5° / kiri 114, 10° | kanan 37, 11° / kanan 78, 18° | kiri 40, 9° / depan, 16° | kanan 134, 2° | belakang, 6° | 11°, 5°, 9° |
| 24 | kiri 158, 5° / kiri 140, 9° | kanan 34, 11° / kanan 54, 20° | kiri 53, 9° / kiri 36, 16° | kanan 128, 2° | kanan 154, 5° | 12°, 4°, 10° |
| 25 | belakang, 4° / kanan 163, 8° | kanan 18, 12° / depan, 23° b | kiri 85, 10° b / kiri 105, 15° b | kanan 104, 2° | kanan 100, 5° | 14°, 4°, 11° |
| 26 | kiri 71, 10° b / kiri 55, 16° | kanan 93, 8° / kanan 112, 14° | kanan 50, 7° / kanan 67, 11° | kiri 165, 3° | kiri 152, 9° | 10°, 9°, 8° |
| 27 | kiri 73, 10° b / kiri 55, 16° | kanan 95, 8° / kanan 118, 14° | kanan 51, 7° / kanan 73, 11° | kiri 165, 3° | kiri 150, 8° | 9°, 9°, 7° |
| 28 | kiri 71, 10° b / kiri 65, 16° | kanan 101, 8° / kanan 114, 13° | kanan 58, 7° / kanan 70, 11° | kiri 161, 3° | kiri 157, 8° | 9°, 9°, 7° |
| 29 | kiri 75, 10° b / kiri 52, 17° | kanan 102, 8° / kanan 131, 13° | kanan 59, 7° / kanan 89, 12° | kiri 163, 3° | kiri 142, 7° | 9°, 9°, 7° |
| 30 | kiri 85, 10° b / kiri 71, 17° | kanan 97, 8° / kanan 117, 13° | kanan 54, 7° b / kanan 76, 12° | kiri 170, 3° | kiri 160, 7° | 8°, 10°, 7° |
| 31 | kiri 73, 10° / kiri 39, 17° | kanan 113, 7° / kanan 155, 12° | kanan 71, 7° b / kanan 116, 11° | kiri 155, 3° | kiri 124, 7° | 8°, 10°, 7° |
| 32 | kiri 22, 10° b / kiri 113, 18° b | kanan 167, 7° / kanan 89, 12° | kanan 126, 7° b / kanan 51, 11° | kiri 103, 3° | kanan 166, 6° | 7°, 10°, 6° |
| 33 | kanan 36, 10° b / depan, 18° b | kiri 133, 7° / kiri 159, 11° | kiri 173, 7° / kanan 166, 11° | kiri 44, 3° b | kiri 83, 6° b | 7°, 10°, 6° |
| 34 | kiri 44, 10° b / kiri 132, 17° b | kanan 149, 7° / kanan 78, 11° | kanan 110, 6° / kanan 43, 11° | kiri 123, 3° b | kanan 152, 6° | 7°, 9°, 6° |
| 35 | kiri 169, 10° b / kiri 137, 17° b | kanan 28, 7° / kanan 77, 10° | kiri 10, 6° / kanan 45, 10° | kanan 114, 3° | kanan 149, 5° | 6°, 9°, 5° |
| 36 | kiri 159, 9° / kiri 86, 15° b | kanan 45, 7° / kanan 143, 10° | depan, 7° / kanan 113, 10° | kanan 129, 2° b | kiri 150, 5° | 6°, 7°, 5° |
| 37 | kanan 151, 10° / kanan 123, 15° | kiri 55, 8° / kiri 83, 14° | kiri 96, 6° / kiri 127, 10° | kanan 49, 3° | kanan 21, 9° | 10°, 9°, 8° |
| 38 | kiri 93, 10° / kiri 59, 15° | kanan 62, 8° / kanan 95, 14° | kanan 20, 6° / kanan 50, 10° | kanan 166, 3° | kiri 162, 9° | 10°, 9°, 8° |
| 39 | kiri 98, 10° / kiri 58, 15° | kanan 60, 8° / kanan 100, 14° | kanan 17, 6° / kanan 55, 11° | kanan 164, 3° | kiri 159, 9° | 10°, 9°, 8° |
| 40 | kiri 49, 10° / kiri 54, 16° | kanan 113, 8° / kanan 110, 14° | kanan 70, 6° / kanan 65, 11° | kiri 145, 3° | kiri 153, 9° | 10°, 9°, 8° |
| 41 | kanan 73, 11° / kanan 31, 19° b | kiri 133, 7° / kiri 171, 11° | kiri 173, 6° / kanan 152, 9° | kiri 30, 3° | kiri 83, 8° | 8°, 11°, 6° |
| 42 | kanan 56, 11° / kanan 62, 19° | kiri 156, 7° / kiri 154, 12° | kanan 166, 5° / kanan 170, 8° | kiri 52, 3° | kiri 62, 10° | 8°, 10°, 6° |
| 43 | kanan 19, 11° / kanan 127, 18° | kanan 161, 7° / kiri 102, 11° | kanan 124, 5° / kiri 137, 8° | kiri 94, 3° | kiri 10, 10° | 7°, 10°, 6° |
| 44 | kanan 75, 12° / kanan 136, 17° | kiri 148, 7° / kiri 102, 11° | belakang, 5° / kiri 136, 8° | kiri 42, 3° | kiri 7, 12° | 8°, 10°, 6° |
| 45 | kanan 106, 10° b / kanan 127, 17° b | kiri 84, 8° / kiri 58, 13° | kiri 126, 6° / kiri 101, 11° | kanan 14, 3° | kanan 31, 8° | 9°, 10°, 7° |

## Cara menghitung, dan batasnya
- Mata 1,5 m di atas jalan. Garis langit dihitung tiap 1 derajat sampai 36 km, dengan lengkung bumi. Tanah di dekat jalan dihaluskan supaya atap rumah di data ketinggian tidak dikira bukit.
- Semeru ada di luar data ketinggian. Sudutnya dihitung dari letak dan tinggi puncaknya di peta terbuka (3.676 m, 51 km dari alun-alun).
- Pohon, papan reklame, dan kabut tidak dihitung, padahal Arjuno sering tertutup awan sejak siang.
- Titik di dalam kota lama (Gajah Mada, Ahmad Yani, WR Supratman) memakai deret dua lantai rapat untuk peta kita, karena rumahnya tidak ada di `jauh.bin`.
- Pasangan jalan di dalam kota tidak persis, karena urutan jalan kita antara Tugu Jempol dan perempatan bank belum sama dengan yang asli. Di titik 9 sampai 12 dan 37 sampai 40 yang dibandingkan cuma perannya.
- Yang dicek dengan mata cuma empat gambar game. Garis langit asli adalah hasil hitungan. Satu hal sudah cocok dengan foto yang dilihat tim rute utama (`rute-utama.md`): di Mojorejo Panderman tepat di depan. Di situ juga ada pohon besar di atas jalan, dan itu tidak ikut dihitung.
- Skripnya di `/private/tmp/claude-501/s/329762847992/scratchpad/gunung/`: `hitung.mjs` (45 titik), `akhir.mjs` (menguji resep), `dem.mjs` (membaca ketinggian). Folder itu bisa hilang kalau laptop dinyalakan ulang.
