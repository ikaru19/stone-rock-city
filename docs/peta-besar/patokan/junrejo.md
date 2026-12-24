# Patokan Kecamatan Junrejo

Data lengkapnya di `junrejo.json`: 65 tempat, 43 ruas pinggir jalan, 10 bau dan suara. Ditulis 24 Des 2026.
Ingatan user selalu menang. Meter dihitung di jalan asli, searah ke alun-alun.

## Sepuluh yang paling penting
1. **Gapura dan lorong pohon di Dadaprejo.** Jalan Ir. Soekarno m 0 sampai 600. Pohon tua miring berkaki putih memayungi jalan. Kita: Gapura Separo dan Lorong Wit.
2. **Pertigaan Pendem**, m 1178. Semua orang menyebutnya kalau bicara macet. Kita: Simpang Telu.
3. **Panderman tepat di atas aspal**, m 1200 sampai 1600, dengan masjid kubah hijau bermenara kembar di kanan. Sumbu jalannya harus kosong.
4. **Belok kiri di krematorium**, m 1629. Jalan belakang yang dipakai orang waktu macet. Kita: Pertelon Mlipir.
5. **Stupa emas dan vihara di Mojorejo**, kiri, m 2516. Ujung emasnya kelihatan di atas pohon. Tenang, tanpa lelucon.
6. **Toko oleh-oleh besar, jembatan penyeberangan gelap, dan taman hewan purba**, m 3100 sampai 3800. Kita: Kripik Sak Gudang, Jembatan Muter, Taman Kala Wingi.
7. **Pohon raksasa dan kampung tempe Beji**, m 4250 sampai 4800. Uap kedelai sebelum subuh. Kita: Wit Gedhe dan Cerobong Dele.
8. **Proliman Junrejo dengan tugu gentong.** Lima jalan bertemu. Kita: Limo Dalan dengan Tugu Dandang.
9. **Tanjakan Hasanuddin ke Tlekung.** Panderman di depan mata sejauh 1,5 km, naik 7 sampai 10 persen. Belum ada di catatan jalan sebelumnya.
10. **Bukit bulat dan ladang bawang merah Torongrejo.** Datar, langit lepas, Panderman dan Arjuno kelihatan utuh. Kita: Gumuk Endhog dan Ladang Brambang.

## Jalan yang jangan dipendekkan terlalu banyak
- **Ir. Soekarno** m 0 sampai 600, 1000 sampai 1660, dan 2280 sampai 3800.
- **Jalan barak Pendem** m 1000 sampai 1900: lurus ke barat dan Panderman pas di depan. Lalu turun 9 m ke jembatan Brantas dan naik lagi ke lampu merah.
- **Hasanuddin** m 1950 sampai 3700.
- **Torongrejo** m 0 sampai 460: turun ke jembatan dengan Arjuno di depan. Di m 1600 bukitnya menjulang di kiri.

Yang boleh dipotong banyak bertanda `filler` di JSON.

## Seberapa yakin letaknya
Kolom `position` di JSON:
- `map`: 44 tempat, titiknya dari peta terbuka.
- `near`: 19 tempat, bagian jalannya benar, titik persisnya kira-kira.
- `guess`: 2 tempat, cuma desanya yang pasti: Watu Lungguh (arca di Klerek) dan Sumber Jeding.

Lebar jalan semuanya perkiraan. Isi pinggir jalan Ir. Soekarno memakai catatan foto dari tim rute. Untuk jalan lain dasarnya peta terbuka dan data ketinggian, jadi pohon, tembok, dan warna di sana banyak yang perkiraan.

## Yang tidak ketemu
- **Perajin gerabah.** Tidak ada sumber yang menyebutnya di Junrejo. Yang ada: Dusun Rejoso, perajin cobek batu dan alat dapur kayu sejak 1960-an. Itu yang dipakai (Kampung Ulek).
- **Letak gedung krematorium.** Cuma belokannya yang pasti.

## Pertanyaan untuk user
1. Tugu gentong di Proliman: di tengah simpang atau di pojok? Bentuknya gentong tanah atau yang lain?
2. Pos apel di Dadaprejo: persisnya di mana, dan masih ada?
3. Bangunan putih bulat di seberang taman hewan purba itu apa?
4. Letak kolam tua Jeding, arca di Klerek, batu di Pendem, dan goa Jepang di Tlekung?
5. Pohon raksasa di Beji jenisnya apa, dan orang menyebutnya apa?
6. Waktu kamu kecil, dari Junrejo ke kota lewat Hasanuddin atau lewat jalan besar?

## Nama
Semua tempat usaha dan taman memakai nama karangan. Jalan kantor di Junrejo aslinya memakai nama orang, jadi di game pakai **Jalan Kantoran**.
"Pom Sisa Setengah" sudah dipakai tim Batu. Dua pom di jalan oleh-oleh jadi **Pom Turah Sithik** dan **Pom Kurang Sithik**.

## Sumber
- Peta terbuka (OpenStreetMap, ODbL) dan `data/raw/dem_*`, diambil dan dihitung 24 Des 2026.
- Titik tunggu angkutan (pos apel, tugu gentong, simpang barak): https://jatimtimes.com/baca/311523/20240506/144500/privacy
- Jalan belakang lewat krematorium dan Proliman: https://www.detik.com/jatim/berita/d-8284303/libur-tahun-baru-ini-jalur-alternatif-hindari-macet-di-kota-batu
- Rejoso: https://jatimtimes.com/baca/284343/20230224/201400/privacy dan https://malang-post.com/?p=40301
- Halte buah: https://kumparan.com/tugumalang/halte-bentuk-buah-dan-sayur-di-kota-batu-kian-kusam-1yKlIjKFr1t
- Tempe Beji, vihara, arca, kolam Jeding, bawang merah, TPA: tautannya di `riset.json`.

Hitung ulang: `buat.py` di `/private/tmp/claude-501/s/329762847992/scratchpad/junrejo/`, catatannya di `CATATAN.md`.
