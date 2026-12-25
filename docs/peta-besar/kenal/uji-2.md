# Uji jalan 2: apakah orang Batu tahu dia ada di mana?

Ditulis 25 Des 2026, 12.30. **Hasil: belum lulus.** Dari 24 tempat acak, 13 dikenali penuh (54 persen, targetnya 80). Uji 1 dapat 46 persen. Jalannya sendiri sudah nyambung: 28 km dinaiki, tidak ada yang putus. Yang masih salah adalah **isi tepi jalannya**, terutama pohon.

- Yang diuji: salinan beku dari peta yang sudah terpasang (commit 20fbf30). Berkas game tidak diubah.
- **Terbukti**: diukur atau diulang. **Dilihat**: cuma dari gambar. **Perkiraan**: ditulis begitu.
- Penebaknya bukan orang Batu, tapi pembaca `patokan/*.md` dan `kenal/*.md`. Ingatan user tetap menang.
- x ke timur, z ke selatan. Arah: 0 = utara, 90 = timur.

## Yang berat, kerjakan dulu

### 1. Pohon tiap jalan dikarang, bukan dari Batu (terbukti)
Sesudah uji 1, `scripts/peta/asli/pinggir/tambal.py` memberi satu jenis pohon per jalan supaya jalannya gampang dibedakan. Itu menolong orang yang hafal game, bukan orang Batu. Ini kemungkinan besar sebabnya pembuat jalan dapat 96 persen, sedangkan penebak lain 54.

| jalan | aslinya | di game | tebakan yang meleset |
|---|---|---|---|
| Hasanuddin Kidul | pohon sedikit, Panderman terbuka di depan | pohon peneduh 99 persen, dua sisi | 5, 6 |
| Oro-Oro Ombo | trembesi tua besar | palem 45 persen, trembesi 1 persen | (lihat nomor 2) |
| Agus Salim | satu pohon besar di kanan, Arjuno kelihatan | pohon peneduh 100 persen | 20 |
| Untung Suropati | teduh cuma 100 m pertama | pohon peneduh 100 persen | 9 |
| Raya Junrejo | pohon halaman dan bambu | pisang 70 persen, bambu menutup Panderman | 13 |
| Giripurno | kelapa sedikit, pisang dan bambu di belakang | kelapa 63 persen | 15 |
| Raya Tlekung | pinus dekat rumah sakit | pohon payung 94 persen | - |

- **Perbaikan:** isi pohon per ruas dari kolom `trees` di `patokan/batu.json`, `bumiaji.json`, dan `junrejo.json`. Kalau di situ tertulis "none" atau "few", ya kosongkan. Hapus tabel "satu wajah per jalan".

### 2. Lorong Trembesi tidak ada pohonnya (terbukti)
Dari (670, 1888) sampai (605, 1717) di Jalan Raya Jembar, papan namanya ada tapi trembesinya nol. Yang ada cuma lampu dan kabel. Aslinya 390 m terowongan pohon tua di depan pasar malam, salah satu tanda paling kuat di Oro-Oro Ombo.

- **Perbaikan:** trembesi besar rapat di dua sisi, tajuknya bertemu di atas aspal. Tambah juga di m 0 sampai 440 dari jalan yang sama. Palem bergelang hitam putih cukup di depan Hotel Palem Baris.
- Gambar: `gambar-uji-2/1-trembesi.jpg`

### 3. Panderman hilang dari jalan gunung terbaik di Junrejo (terbukti)
Hasanuddin Kidul, (2513, 2917) sampai (1150, 2690). Aslinya jalan ini naik 7 sampai 10 persen lurus ke Panderman, 3 sampai 9 derajat dari arah jalan. Di game tanjakannya benar, tapi gunungnya 21 sampai 27 derajat di kiri dan ada di balik pohon. Tidak satu pun gambar perjalanan memperlihatkannya bebas di depan.

- **Perbaikan:** buang pohon sisi kiri dulu. Lalu putar ruas m 478 sampai 1270 sekitar 15 derajat ke kiri kalau lahannya cukup.
- Gambar: `gambar-uji-2/2-gunung-ketutup.jpg`

### 4. Pasar induk tidak kelihatan dari jalan (dilihat)
Dewi Sartika, (621, 837) sampai (532, 857). Aslinya: tiga atap segitiga, tembok berlukis, gerobak, kuli, orang menyeberang di mana-mana. Di game yang kelihatan deretan lapak gelap dan pohon. Bangunan pasarnya di (586, 910) tinggal ujung atap merah. Jam 9 pagi, waktu lewat naik motor cuma ada 0 sampai 10 orang di sekitar pasar. Kalau berhenti di situ, jadi 10 sampai 29. Jadi orangnya muncul terlambat.

- **Perbaikan:** buka lapak dan pohon di depan muka pasar selebar bangunannya, pindahkan lapak ke samping. Tambah gerobak, kuli, dan penyeberang, dan munculkan lebih awal.
- Gambar: `gambar-uji-2/3-pasar.jpg`

### 5. Bunga dan tanah melayang di tepi jalan (terbukti)
| tempat | yang kelihatan |
|---|---|
| (-2446, -532), jalan masuk Songgoriti | petak bunga berdasar merah melayang miring dari lereng sampai ke tepi jalan |
| (442, 875), Dewi Sartika | lempeng tanah cokelat dan rumput di atas trotoar dan aspal |
| (820, -430), Pandanrejo | lempeng tanah menekuk di tepi aspal |

**Sebab:** petak `land` di `public/peta/<x>_<z>.json` tidak dipotong di tepi jalan. Hitungannya: 58 petak menempel atau masuk ke jalan utama, 27 di antaranya masuk aspal, paling jauh 1,5 m. Kebanyakan tertutup aspal, jadi tidak kelihatan. Petak bunga di Songgoriti tidak masuk aspal; dia terentang di lereng yang curam.

- **Perbaikan:** potong semua petak di setengah lebar jalan + trotoar + 0,5 m. Petak bunga di lereng: ikuti tanahnya, atau hapus kalau beda tingginya lebih dari 2 m.
- Gambar: `gambar-uji-2/4-tanah-dan-bunga.jpg`

## Yang sedang

6. **Gapura kota di tengah kota (terbukti).** "SELAMAT DATANG KOTA STEENBERG" dan "SAMPAI JUMPA LAGI" berdiri di (-330, -62), (-318, 140), (-224, -190), dan (268, 111). Ini sisa peta lama; sekarang rasanya seperti sambungan peta. Perbaikan: hapus daftar gapura di `src/world.ts` baris 813 kalau peta besar dipakai.
7. **Kota pencakar langit di cakrawala (dilihat).** Dari Oro-Oro Ombo (343, 1075) dan (640, 1800), Ir. Soekarno, dan Pandanrejo, menaranya setinggi sekitar 7 derajat, dua kali Semeru (perkiraan dari gambar). Aslinya kota di bawah cuma hamparan rendah berkabut. Perbaikan: `src/skyline.ts`, tinggi jadi seperlima dan kabutnya ditebalkan. Lampu malamnya biarkan.
8. **Barak Pendem (dilihat).** Di (4500, 2350) pagar hijau, kerb hitam putih, dan pohonnya sudah persis. Di baliknya malah kampung dengan jemuran dan tandon. Aslinya bangsal hijau pucat berjajar. Perbaikan: ganti rumah 40 m pertama di balik pagar.
9. **Papan bunga berulang (terbukti).** Bukit Berbunga dari (-45, -705) sampai (12, -1344) cuma punya 10 nama, jadi "BUNGA PAK SENO" muncul lagi tiap sekitar 100 m. Perbaikan: 40 nama di `KIOS`, `src/region/pinggir-tanam.ts`, dan jangan ulang dalam 600 m.
10. **Museum roket tidak kelihatan** dari ujung Jalan Sultan, (-441, 490) (dilihat). Pohon besar dan tembok batu menutupnya. Perbaikan: buang tiga pohon di tengah pandangan dan turunkan temboknya.
11. **Bayangan kabel jadi titik-titik (dilihat).** Di hampir semua jalan berkabel ada baris bintik gelap di aspal, misalnya (640, 1800) dan (135, -2721). Kelihatan rusak. Perbaikan: kabel jangan ikut membuat bayangan.

## Yang kecil
- Jalan Mantol: warung jagung buka, tapi rata-rata cuma 0 sampai 0,8 orang di 1,8 km. Pembelinya belum ada.
- Hentakan: (-235, -83) 0,17 m, (-229, -166) 0,23 m, (178, 669) 0,16 m, (354, 1100) 0,2 m, (-2523, -498) 0,14 m.
- Gapura desa bata merah yang sama muncul tiga kali di jalur selatan: m 500, 2900, 3200.
- Motor menyenggol benda di tepi jalan di (-138, -2770) dan (-1828, -588).
- **Macet di barat Limo Dalan, (2549, 2917):** satu dari tiga percobaan. Waktu pemain berdiri di tepi jalan, 14 dari 61 kendaraan diam, paling lama 103 detik. Waktu pemain berdiri 45 m dari jalan, dua kali 150 detik, tidak macet. Jadi lalu lintasnya tidak mengunci sendiri; pemicunya kemungkinan pemain.

## Tebak buta
24 titik acak di jalan utama (nomor acak 4211), dua gambar per titik dari mata pengendara, tulisan dan peta dimatikan. Aturan nilai ditulis sebelum gambar dibuka. Tebakan dikunci sebelum jawaban dibuka. "Bisa di mana saja" dihitung meleset.

**Benar 13, setengah 3, meleset 8.** Kalau cuma tebakan pertama yang dihitung: 11 (46 persen). Nomor 21 masuk benar walau titiknya 93 m di seberang batas nama jalan; kalau dihitung ketat, 12 (50 persen).

| no | tempat sebenarnya | (x, z) arah | tebakan (yakin) | hasil |
|---|---|---|---|---|
| 1 | Raya Mulyoagung, di bawah gerbang | (4476, 3296) 141 | Ir. Soekarno paling bawah (75) | setengah |
| 2 | Ir. Soekarno paling atas | (1507, 1288) 129 | sama (60) | benar |
| 3 | Ir. Soekarno, Beji | (1935, 1655) 124 | sama (40) | benar |
| 4 | Pandanrejo, balai desa | (893, -423) 98 | jalan timur Bumiaji, tapi sesudah jembatan (45) | setengah |
| 5 | Hasanuddin Kidul | (2038, 2834) 287 | Ir. Soekarno, Mojorejo (65) | salah |
| 6 | Hasanuddin Kidul | (1652, 2704) 286 | Ir. Soekarno m 3300 (50) | salah |
| 7 | Moh. Hatta, pagar barak | (4601, 2255) 224 | trembesi Oro-Oro Ombo (60) | salah |
| 8 | Pandanrejo, taman bunga | (1219, -410) 270 | sama (65) | benar |
| 9 | Untung Suropati, barat | (-1028, 102) 86 | Panglima Sudirman (55) | salah |
| 10 | Pattimura, ujung atas pot | (1121, 930) 312 | sama (85) | benar |
| 11 | Giripurno, ke jembatan warna | (1753, -425) 267 | sama (80) | benar |
| 12 | Raya Tulungrejo | (140, -2697) 175 | Raya Punten, sedikit di bawahnya (50) | setengah |
| 13 | Raya Junrejo | (2816, 2811) 245 | jalan timur Bumiaji (30) | salah |
| 14 | Junggo, tikungan kebun apel | (-147, -3419) 96 | sama (55) | benar |
| 15 | Giripurno | (2468, -268) 298 | Ir. Soekarno dekat kampus (50) | salah |
| 16 | Bukit Berbunga | (18, -1387) 185 | sama (95) | benar |
| 17 | Simpang Pendem | (3670, 2669) 94 | sama (92) | benar |
| 18 | Abdul Gani bawah | (-471, 310) 357 | sama (80) | benar |
| 19 | Pandanrejo barat | (88, -572) 99 | Giripurno (40) | salah |
| 20 | Agus Salim | (178, 395) 8 | Oro-Oro Ombo (45) | salah |
| 21 | Raya Tlekung | (836, 2417) 346 | Oro-Oro Ombo selatan dekat Tlekung (45) | benar |
| 22 | Pandanrejo, bugenvil | (447, -532) 274 | sama (65) | benar |
| 23 | Raya Pujon, ujung longsor | (-3561, -1525) 311 | sama (75) | benar |
| 24 | Sumber Brantas, dekat jembatan besi | (185, -4706) 120 | sama (60) | benar |

- Semua titik di jalan belakang Junrejo dan Pendem (5, 6, 7, 13) meleset. Kawasan itu paling lemah.
- Nomor 7 sebagian salah penebak: isinya cocok dengan `junrejo.json`, tapi tidak tertulis di berkas `.md`.
- Nomor 15 terkecoh papan foto wisuda, yang harusnya cuma ada dekat kampus.
- Nomor 24: bagian dan arah jalannya tidak diperiksa ulang.
- Gambar: `gambar-uji-2/buta-24.jpg` (hijau benar, kuning setengah, merah salah)

## Naik motor pakai tombol sungguhan
| jalur | panjang | nyambung? | catatan |
|---|---|---|---|
| Oleh-oleh ke jalan bunga | 9,5 km | ya | pasar, roket, gapura tengah kota, papan berulang |
| Alun-alun ke Songgoriti dan Payung | 8,3 km | ya | bunga melayang di jalan masuk Songgoriti |
| Jalan bunga ke Selecta dan Sumber Brantas | 5,1 km | ya | paling mirip Batu dari semua jalur |
| Junrejo lewat Tlekung ke Oro-Oro Ombo | 5,6 km | ya | Panderman ketutup, trembesi kosong |

Waktu menunggu rumah muncul: 0,3 sampai 3,2 persen. Ujung barat (longsor) dan ujung utara (di jembatan besi) memang adegan penutup peta, jadi tidak dihitung salah.

Di alun-alun arah barat, motor uji menabrak orang di (-189, -47) lalu ditangkap warga. Potongan m 311 sampai 401 jadi cuma dilihat dari awal potongan berikutnya. Ini salah alat, bukan salah peta.

## Yang sudah terasa Batu
- Lorong pohon Dadaprejo, Jembatan Muter, dan pot hitam Pattimura.
- Gajah Mada: bianglala, masjid, bank, dan kelenteng dalam satu tarikan.
- Panglima Sudirman: pohon kaki putih dan taman tengah merah.
- Turunan Brantas dengan Arjuno di depan, lalu jalan bunga dengan cemara.
- Lapak apel, cemara Selecta, menara putih Junggo, kebun apel, tugu wortel, sampai kabut di Sumber Brantas.
- Payung: warung kayu di tepi jurang, dinding berbunga, dan pinus.
- Yang dibetulkan sesudah uji 1 memang hilang: kilas waktu jatuh, lorong ruko, dan Jagad Antri yang ketutup rumah.

## Batas uji ini
- Penebaknya membaca catatan, bukan tinggal di Batu.
- Semua gambar jam 8.30 sampai 9.20 pagi, cerah. Malam dan hujan tidak diuji.
- Nomor acak 1307 dan 4211 sudah dibuka jawabannya, jangan dipakai lagi.

## Urutan kerja yang disarankan
1. Pohon dari catatan asli (nomor 1, 2, 3). Ini menyentuh 7 dari 8 tebakan yang salah kalau barak (nomor 8) ikut dikerjakan.
2. Pasar, lalu petak tanah dan bunga yang melayang.
3. Gapura lama, kota di cakrawala, dan bayangan kabel: tiga perubahan kecil yang terasa di mana-mana.
4. Papan bunga dan pandangan ke roket.
5. Uji 3 dengan nomor acak baru dan penebak yang belum membaca berkas ini.
