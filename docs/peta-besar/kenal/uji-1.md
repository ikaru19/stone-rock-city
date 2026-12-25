# Uji jalan 1: apakah orang Batu tahu dia ada di mana?

Ditulis 25 Des 2026, 07.50. **Hasil: belum lulus.** Dari 24 tempat acak, 11 dikenali penuh (46 persen, targetnya 80). Masih ada tiga kerusakan yang langsung terasa waktu naik motor.

**Yang diuji bukan game di port 5199.** Peta padat belum dipasang di proyek. Uji ini memakai salinan sendiri: `padat/salin` ditambah berkas proyek terbaru. Tidak ada berkas game yang diubah.

- **Terbukti**: diukur atau diulang. **Dilihat**: cuma dari gambar. **Dugaan**: ditulis begitu.
- Penebaknya bukan orang Batu, tapi pembaca `patokan/*.md` dan `kenal/*.md`. Ingatan user tetap menang.
- x ke timur, z ke selatan. Arah: 0 = utara, 90 = timur.

## Tiga yang rusak, kerjakan dulu

### 1. Waktu jatuh dari motor, layar berkedip ke tempat lain (terbukti)
Tabrakan sampai jatuh membuat pemain pindah satu atau dua gambar ke **tempat dia naik motor tadi**, lalu balik lagi. Diukur di Limo Dalan (2677, 2927): loncat 26 m karena baru naik di situ. Sesudah perjalanan jauh loncatnya bisa berkilo-kilometer: layar sempat di langit, lalu muncul "Sebentar, kabutnya turun."

- **Sebab:** `src/main.ts`, `off: () => { driving = null; cabins.alight() }`. `hero.x` dan `hero.z` masih berisi tempat naik motor.
- **Perbaikan:** sebelum `driving = null`, salin `x` dan `z` kendaraan ke `hero` dan `pos`, dan sesuaikan `hero.y`. Bagian x dan z sudah dicoba di salinan: gambar yang meloncat dari 2 jadi 0. `hero.y` belum dicoba.
- Baris yang sama ada di `src/main.ts` proyek, jadi kemungkinan game yang sekarang juga kena.
- Gambar: `gambar-uji-1/1-kilas-jatuh.jpg`

### 2. Semak, bunga, pohon, dan palem tumbuh di aspal (terbukti)
Tanaman taman tengah lebarnya tetap, padahal tamannya menyempit di ujung. Sisanya jatuh ke lajur motor.

| jalan | tempat | keluar ke aspal |
|---|---|---|
| Jalan Raya Jembar | (463, 1348), (462, 1338), (361, 1105), (514, 1427) | sampai 7,0 m |
| Jalan Sultan | timur (188, 666), barat (-453, 476) | sampai 4,5 m |
| Jalan Bu Guru | (742, 809) dan (510, 859) | 2,0 m |
| Jalan Gerilya | (-1347, -383) | 2,0 m |
| Jalan Lingkar Kidul | (-489, 1567) | 1,5 m |
| Jalan Pattimura | (1200, 1006) | 1,5 m |

Motor uji jatuh atau menabrak di (179, 668), (-449, 483), (457, 1339), (450, 1314), dan (354, 1105).

- **Perbaikan:** lebar tanaman ikut lebar taman di titik itu, dan berhenti kalau tamannya kurang dari 1 m. Satu tempat: `ruasDari` untuk `median` di `src/region/pinggir-rencana.ts`.
- Gambar: `gambar-uji-1/2-taman-di-aspal.jpg`

### 3. Lantai gang dan gapura gang ada di lajur jalan kembar (terbukti)
Gang dimulai dari garis tengah jalan besar. Di jalan kembar, garis tengah itu ada di taman, jadi gangnya melintasi satu lajur.

- (450, 1314): lantai jalan masuk Jagad Antri melintang di Raya Jembar. Motor terhentak 0,27 sampai 0,38 m, dan jatuh.
- (371, 1212): gapura beratap "GANG JEMBAR V" berdiri di tepi lajur.
- (310, 1038) dan (1249, 2667): lantai pucat menjorok ke aspal. Cuma dilihat, tidak bikin jatuh.
- **Perbaikan:** potong pangkal gang dan geser gapuranya sampai ke luar trotoar: setengah taman + setengah jalan + trotoar.

## Tebak buta
Skrip memilih 24 titik di jalan utama (acak dengan nomor 1307), dua gambar per titik dari mata pengendara, tulisan dan peta dimatikan (kecuali satu, lihat di bawah). Tebakan disimpan dan dikunci sebelum jawaban dibuka. "Bisa di mana saja" dihitung meleset.

**Benar 11, setengah 3, meleset 10.** Kalau yang setengah dihitung separuh: 52 persen.

| no | tempat sebenarnya | (x, z) arah | tebakan | hasil |
|---|---|---|---|---|
| 1 | Barak Pendem, Jalan Koperasi, sebelum Simpang Telu | (3733, 2568) 210 | barak Pendem, tapi "bisa di mana saja" | salah |
| 2 | Ir. Soekarno, Taman Nyicil Permai | (3105, 2538) 100 | sama | benar |
| 3 | Dewi Sartika, sebelum pasar | (868, 775) 252 | jalan dan arah benar, bagian salah | setengah |
| 4 | Payung, turun | (-3015, -293) 173 | sama | benar |
| 5 | Trunojoyo, dekat gerbang Songgoriti | (-2139, -551) 253 | Payung atas | setengah |
| 6 | Hasanuddin, Pasar Cilik | (-1337, -179) 349 | Panglima Sudirman | salah |
| 7 | Barak Pendem, pagar barak | (4447, 2405) 52 | sama | benar |
| 8 | Junggo, Simpang Rukun | (1, -3291) 7 | sama | benar |
| 9 | Suropati | (-1001, 100) 266 | Panglima Sudirman | salah |
| 10 | Abdul Gani bawah | (-470, 321) 175 | Oro-Oro Ombo | salah |
| 11 | Barak Pendem, Simpang Hadap Kanan | (4005, 2441) 102 | Ir. Soekarno | salah |
| 12 | Agus Salim, sisi timur alun-alun | (75, -4) 172 | alun-alun, tapi Gajah Mada | setengah |
| 13 | Pandanrejo | (1413, -411) 268 | Diponegoro | salah |
| 14 | Junrejo, balai desa | (2656, 3081) 164 | Giripurno | salah |
| 15 | Tikungan wortel | (31, -3844) 5 | sama | benar |
| 16 | Turunan Brantas | (-72, -397) 33 | sama | benar |
| 17 | Bawah Dadaprejo | (4497, 3320) 320 | Ir. Soekarno di Beji | salah |
| 18 | Ahmad Yani | (-242, 99) 357 | sama | benar |
| 19 | Payung 2 ke Payung 1 | (-2636, -252) 62 | sama | benar |
| 20 | Ir. Soekarno, SMP beratap biru | (1549, 1323) 311 | sama | benar |
| 21 | Sumber Brantas, balai desa | (137, -4154) 286 | sama, sedikit kejauhan | benar, lemah |
| 22 | Oro-Oro Ombo, pasar malam | (735, 2047) 157 | Giripurno | salah |
| 23 | Oro-Oro Ombo, lorong trembesi | (603, 1707) 158 | Pattimura | salah |
| 24 | Ir. Soekarno, belokan kampus | (3993, 2767) 134 | sama | benar |

**Nomor 18 tidak sepenuhnya buta:** tulisan "RUMAH SAKIT STEENBERG" di jembatannya masih terbaca. Tanpa nomor itu hasilnya 10 dari 23 (43 persen).

Di `gambar-uji-1/buta-24.jpg` hijau = benar, kuning = setengah, merah = salah.

**Polanya jelas.** Yang benar selalu punya bentuk atau alam sendiri: warung tebing, pagar barak, atap biru, tikungan wortel, turunan Brantas. Yang salah isinya ruko, dan rukonya sama di mana-mana. **Oro-Oro Ombo, Junrejo, Hasanuddin, dan Suropati belum punya wajah.**

## Yang bikin tidak terasa Batu

### 4. Jalan besar masih jadi lorong ruko (terbukti)
73 persen bangunan di tepi jalan utama adalah ruko (2.593 dari 3.550). Muka bangunan 6 sampai 9 m dari tengah jalan, aslinya 9 sampai 20 m dengan halaman paving. Kepadatannya sendiri sudah jauh lebih baik dari peta lama.

| jalan | ada bangunan, kita / asli | muka dari tengah jalan, kita / asli | ruko di antara bangunannya |
|---|---|---|---|
| Panglima Sudirman | 54% / 31% | 9,8 m / 9 sampai 15 m | 93 dari 132 |
| Ir. Soekarno | 57% / 4 sampai 27% | 8,9 m / 10 sampai 20 m | 362 dari 462 |
| Bukit Berbunga | 32% / 27% | 6,9 m / 10 sampai 15 m | 72 dari 103 |
| Junrejo | 77% / tidak diukur | 6,5 m / tidak diukur | 115 dari 150 |
| Oro-Oro Ombo | 67% / tidak diukur | 8,0 m / tidak diukur | 179 dari 248 |

Angka asli dari `gunung.md`, dan itu batas bawah. Cara mengukurnya tidak persis sama, jadi bacalah sebagai perbandingan kasar.

- Enam toko "ALAT TULIS" berderet di Jalan Gerilya. Toko cobek dan gantungan kunci berulang di Junrejo, (3234, 2758) sampai (2754, 2853) dan (1874, 2774), juga di Tulungrejo (128, -2572) sampai (98, -2874), padahal itu desa.
- **Perbaikan:** di luar simpang dan pasar, ganti separuh lebih ruko dengan rumah berhalaman, gudang sayur, bengkel, dan kebun. Mundurkan 4 sampai 8 m. Toko oleh-oleh cuma di Raya Oleh-Oleh. Dagangan yang sama tidak boleh dua kali dalam 150 m.
- Gambar: `gambar-uji-1/4-ruko.jpg`

### 5. Dua landmark terbesar Oro-Oro Ombo ketutup rumah (terbukti)
Antara Raya Jembar dan **Jagad Antri** ada 7 rumah dan toko. Di depan **Hotel Wit Palsu** ada 8. Dari motor keduanya tidak kelihatan, padahal aslinya itulah yang dilihat orang di sana.

- **Perbaikan:** kosongkan depannya jadi parkiran dan taman sampai tepi jalan. Untuk Jagad Antri mulai dari kavling z18-139 sampai 141, 200, 228, dan 230 sampai 236 (dihitung di jalur pandang yang lebih lebar, jadi lebih dari 7).
- **Roket Museum Ngetem** cuma kelihatan ujungnya dari jalan kembar (-391, 500). Pandangannya berhenti di pagar seng cokelat di (-448, 484). Dari Jalan Gending Atas roketnya sudah jelas.
- Gambar: `gambar-uji-1/3-ketutup-rumah.jpg`

### 6. Tidak ada kabel di tiang (terbukti)
Kabel hitam berlapis di dua sisi adalah ciri hampir semua jalan di Batu. `pinggir.json` sudah merencanakannya di 32 jalan, tapi tidak satu pun sampai ke peta. `rencanaPinggir` melewatkannya karena mengira `build.ts` yang menggambar, sedangkan `build.ts` cuma memasang tiang.

- **Perbaikan:** jangan lewatkan `kabel` (`dibangun.tiang`), lalu matikan tiang bawaan di ruas itu supaya tidak dobel. Hitung lagi beratnya.

### 7. Panglima Sudirman bukan jalan pohon tua (dilihat)
Dari (-427, -82) sampai (-1297, -361) pohonnya jarang. Aslinya pohon tua berbatang putih di dua sisi, rumah lama dengan halaman dalam, sekolah, gereja, kantor. Akibatnya jalan ini tertukar dengan Hasanuddin dan Suropati.

### 8. Kota gedung tinggi ada di selatan alun-alun (terbukti)
Dua puncaknya di arah 151 dan 177. Malang yang asli di sekitar 135. Orang Batu jadi salah kira arah (nomor 12). Gedungnya sendiri bagian dari cerita, jadi jangan dibuang tanpa tanya user. Cukup geser puncaknya ke sekitar 135, atau tipiskan kabutnya di siang hari.

### 9. Yang kecil (dilihat)
- **Pasar**: ladang sayur menempel di Pasar Wetan (638, 835) dan (540, 857), dan jam 9 pagi tidak ada keramaian pasar.
- **Payung**: warungnya kosong. Rata-rata cuma 0,6 orang dalam 60 m.
- **Songgoriti**: (-2150, -627) sampai (-2656, -444) isinya tembok dan ladang, sedikit vila.
- **Lorong pohon Dadaprejo** (4121, 3030): pohonnya kecil dan tegak, tidak menutup jalan.
- **Motor parkir miring** di tanah landai: (98, -2874), (-2146, -547), (2560, 2924), (1052, 2709).

## Naik motor, pakai tombol sungguhan
Empat rute, sekitar 28 km, jam 08.30 sampai 09.17 di game, di tengah lalu lintas. **Semua sambungan jalan bisa dilewati dan tidak ada jalan yang putus.** Rumah belum siap digambar di 0,6 sampai 1,6 persen waktu.

| rute | kendaraan dalam 90 m | orang dalam 60 m | kejadian |
|---|---|---|---|
| Jalan oleh-oleh ke jalan bunga | 4 sampai 13 | 9 sampai 11 | jatuh di (179, 668) dan (-34, -515); antre 34 detik di (2517, 2183); hentak 0,6 m di (-35, -532) |
| Alun-alun ke Songgoriti dan Payung | 5 sampai 13 | 0,6 sampai 10 | antre 40 detik di (-337, -62); jatuh di belakang mobil berhenti (-1868, -600) |
| Jalan bunga ke Selecta dan Sumber Brantas | 14 | 5 sampai 11 | antre 21 dan 19 detik di (19, -2568) dan (115, -2536); 28 detik di jembatan (-59, -3615); hentak 0,63 m di (-55, -3630) |
| Junrejo lewat Tlekung ke Oro-Oro Ombo | 9 | 12 sampai 13 | tiga kali jatuh di Raya Jembar, sebabnya nomor 2 dan 3 |

- Sebagian jatuh salah pengendara ujinya, bukan peta: di Limo Dalan dia sengaja lurus menabrak tugu, dan di (-139, -2770) dia kurang belok.
- Dua hentak besar di (-35, -532) dan (-55, -3630) belum dicari sebabnya.

## Yang sudah terasa Batu
- Kota lama: alun-alun, pojok bank, klenteng, Ahmad Yani.
- Turunan Brantas dengan Arjuno di depan, jembatan, Gapura Oyot.
- Jalan bunga: kios berjaring, cemara, Hotel Palem Baris, Lapak Kantong Kuning.
- Naik ke Selecta: cemara, batu hitam, taman bunga bertingkat, pohon berkaus kaki, tikungan wortel, kabut Sumber Brantas.
- Payung: warung di tebing. Dua menara listrik di jalan kembar. Jembatan Muter. Atap biru SMP.
- **Panderman di Mojorejo sudah benar**: tepat di depan jalan dari (3520, 2661), 8,8 derajat. Aslinya 10.
- Mulut Songgoriti punya pohon raksasa dan bapak penawar vila, dari (-1930, -538).

## Batas uji ini
- Cuma cuaca cerah jam 9 pagi. Malam, hujan, dan kabut tebal tidak diuji.
- 24 titik itu sedikit: satu titik = 4 persen.
- Suara tidak diuji.

## Urutan kerja
1. Nomor 1, 2, dan 3. Kecil, dan langsung terasa waktu main.
2. Nomor 5 dan 6. Data dan rencananya sudah ada.
3. Nomor 4 dan 7. Paling besar, dan paling menentukan angka tebakan.
4. Nomor 8 dan 9, lalu uji lagi dengan 24 titik **baru**.
