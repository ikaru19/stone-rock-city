# Kelengkapan pinggir jalan: selesai dan cara memakainya

Dibuat 24 Des 2026. Isinya semua yang berdiri di sepanjang jalan besar dan membuat orang tahu dia sedang di Batu.
Gambar: `foto-jalan/siang.jpg`, `foto-jalan/malam.jpg`, dan `foto-jalan/rute-oleh-oleh-ke-kembang.jpg` (rute uji user, urut dari kiri atas; rumah dan patokan belum ada di gambar itu).
Ruang pamer: `http://localhost:5199/rumah.html?isi=pinggir`

## Untuk tim peta: tiga langkah
1. **Panggil rencananya sebelum kavling rumah dihitung.**
   ```js
   import { rencana } from './scripts/peta/asli/pinggir/rencana.mjs'
   const plan = rencana({ tinggi: (x, z) => ..., bebas: (x, z) => ... })
   ```
   `tinggi` = tinggi tanah baru. `bebas` = tanah lain yang sudah terpakai (sungai, kota lama). Aspal dan tapak patokan dari `peta.json` sudah diperhitungkan sendiri.
2. **`plan.kotak["0_-3"]` ditulis ke berkas kotak itu sebagai `pinggir`.** Game sudah bisa menggambarnya (`Square.pinggir`). Anggap jalurnya terpakai: garis `p`, sedalam `d` ke arah menjauhi jalan. Kavling rumah mulai di belakangnya. `buka` adalah celah di deretan itu.
3. **`plan.tapak`** = toko oleh-oleh, hotel, dan vila yang butuh kavling sendiri. Buat kavling `use: 'khusus'`, `what: 'landmark'`, dengan `name` persis seperti di situ. Bentuknya ditemukan sendiri lewat `patokan.ts`.

Yang juga keluar dari situ: `plan.deret` (patokan yang bentuknya deretan ini, jangan dibuatkan tapak) dan satu gapura di mulut tiap gang bernama yang keluar dari jalan besar (matikan dengan `gerbang: false`).
Uji tanpa peta: `node scripts/peta/asli/pinggir/rencana.mjs`. Harus berakhir "tidak ada galat". Lalu `node scripts/peta/asli/pinggir/cek.mjs` untuk memastikan tidak ada yang berdiri di aspal.

## Mengubah isi satu jalan
Ubah `scripts/peta/asli/pinggir/isi.txt`, lalu `python3 scripts/peta/asli/pinggir/buat.py`. Itu menulis ulang `pinggir.json`. **Kalau garis jalan di `peta.json` berubah, jalankan lagi juga.** Jangan mengubah `pinggir.json` langsung, nanti tertimpa.
- Meter di `pinggir.json` adalah meter asli. Pelipatan ke meter peta dilakukan `rencana.mjs`.
- `dariRuas: rekaan` = jalan yang tidak ada risetnya, disusun menurut watak jalan sebelahnya.
- `tanpaPohon: brantas`: user bilang jalan itu memang tidak pernah ada pohonnya. Pohon jalan lain pun dilarang dalam 9 m dari aspalnya.

## Yang perlu diperhatikan
- **Tiang dan kabel.** `build.ts` sudah menaruh tiang di jalan besar, jadi `kabel` dilewati supaya tidak dobel. Kabel kita lebih semrawut dan lebih mirip. Kalau mau dipakai, matikan tiang di `build.ts` dan panggil `rencana({ ..., dibangun: { aspal: true, tiang: false } })`.
- **Pagar jalan.** `build.ts` juga menaruh pagar besi di jalan utama kalau tanah di sampingnya turun lebih dari 2,6 m. Di ruas yang punya `rel`, pagar itu sebaiknya tidak digambar.
- **Taman tengah** cuma dipasang kalau masih ada 4,5 m aspal di tiap sisi atau `peta.json` memberi `tengah`. Yang terlewat dilaporkan di `plan.sempit` (sekarang: Lingkar Kulon).
- Rancangan patokan milik tim lain selalu menang. Deretan kita memberi jalan pada tapaknya.

## Jenis, tanah yang diminta, dan beban
Kedalaman = paling sedikit / paling enak, dalam meter. Segitiga = deretan contoh sepanjang kolom "contoh". Semua yang berdiri sendiri di bawah batas 9.000 / 1.500 / 200 per patokan, kecuali gapura buah selebar jalan besar (248 jauh). Deretan panjang dihitung per meter.
Gambar tiap jenis ada di `foto-jalan/siang.jpg`.

| jenis | apa | dalam | contoh, m | dekat | rinci | sedang | jauh | pilihan |
|---|---|---|---|---|---|---|---|---|
| `kios-bunga` | kios bunga berderet, tiap kios beda pemilik dan papan | 3.4 / 9 | 64 | 5648 | 3500 | 3404 | 108 | nama sub mulai lebar |
| `bibit` | persemaian: rak bibit di bawah paranet | 4 / 10 | 40 | 2768 | 2430 | 1794 | 60 | nama sub mulai |
| `lapak-apel` | lapak apel dan oleh-oleh kecil, terpal bergerigi | 2.6 / 4 | 36 | 4648 | 3288 | 1856 | 32 | nama sub mulai |
| `lapak-sayur` | los sayur beton, gunungan kol, wortel, tomat | 4.5 / 10 | 46 | 5141 | 320 | 810 | 10 | nama sub mulai |
| `warung-lembah` | warung jagung bakar dan sate kelinci, lantai panggung di atas lembah | 3.6 / 6 | 50 | 2924 | 965 | 1380 | 120 | nama sub mulai tutup:ya |
| `lapak-jagung` | payung dan tungku jagung, jarang-jarang | 2.4 / 3 | 30 | 668 | 18 | 114 | 0 | jarak |
| `pkl-malam` | tenda kaki lima, bohlam di malam hari | 2.6 / 3.8 | 36 | 1904 | 315 | 596 | 28 | mulai lampu:tidak |
| `calo-vila` | orang melambaikan papan "ada kamar", bangku, payung | 2.4 / 3 | 70 | 414 | 18 | 126 | 0 | jarak |
| `pohon` | pohon peneduh per jalan | .9 / 2 | 227 (kaki-putih) | 2304 | 0 | 816 | 480 | jenis: kaki-putih gelang trembesi peneduh payung flamboyan muda cemara palem kelapa pinus araukaria bugenvil pakis pisang bambu; jarak besar miring cat:tidak paku:tidak |
| `median` | isi taman tengah | .5 / 2 | 56 (taman) | 2650 | 24 | 2450 | 40 | isi: merah pot bunga kuning rumput taman; bibir:tidak |
| `ladang` | ladang sampai aspal | 5 / 40 | 53 (bawang) | 791 | 402 | 153 | 0 | isi: sawah sayur bawang bunga apel jagung; papan:tidak |
| `pagar-tanaman` | pagar hidup | .8 / 1 | 28 | 88 | 0 | 64 | 0 | jenis:liar tinggi warna |
| `tembok` | tembok penahan | .6 / 3 | 34 (kali) | 416 | 0 | 96 | 64 | jenis: kali hitam lumut semen bata; tinggi tanaman:tidak |
| `pagar` | pagar panjang | .4 / 1 | 28 (barak) | 760 | 0 | 240 | 0 | jenis: barak biara kampus seng kawat bambu; tinggi warna kaki |
| `rel` | pagar jalan | .4 / .6 | 24 (kuning-hitam) | 552 | 0 | 552 | 0 | jenis: hitam-putih kuning-hitam patok kayu |
| `tikungan` | panah tikungan, cermin cembung, papan | .8 / 1.5 | 16 | 224 | 0 | 204 | 0 | arah nama sub |
| `selokan` | saluran sawah dengan pintu air, atau got | .8 / 1.3 | 67 (got) | 1148 | 0 | 1148 | 0 | jenis: sawah got |
| `kerb` | bibir trotoar bercat | .1 / .3 | 36 | 156 | 0 | 156 | 0 | warna: hitam biru kuning |
| `gapura` | gapura kampung | .5 / 1 | 14 (buah) | 728 | 24 | 656 | 248 | jenis: bata batu besi bambu tembok buah atap; nama sub tinggi balik |
| `halte` | halte bentuk buah | 3.6 / 4.6 | 8 (nanas) | 624 | 6 | 426 | 150 | buah: apel apel-ijo stroberi jeruk tomat jambu nangka nanas jagung labu wortel semangka; nama sub |
| `baliho` | papan iklan besar | .8 / 1.5 | 10 | 114 | 12 | 30 | 30 | lebar tinggi kaki nama sub dasar huruf |
| `spanduk` | spanduk melintang jalan | .1 / 1 | 10 | 60 | 0 | 60 | 0 | lapis |
| `poster` | poster calon, orangnya karangan | .7 / 1 | 20 | 402 | 0 | 240 | 0 | jarak |
| `umbul` | umbul-umbul | .5 / 1 | 36 | 360 | 0 | 360 | 0 | jarak |
| `papan-arah` | papan arah hijau | .9 / 1.5 | 6 | 43 | 0 | 34 | 12 | lurus kiri kanan ("-" = tidak ada) |
| `kabel` | tiang dan kabel semrawut | .7 / 1 | 116 | 962 | 0 | 408 | 0 | jarak lapis |
| `pos-polisi` | pos kosong, "keluar sebentar" | 3.6 / 4 | 6 | 435 | 30 | 174 | 28 | - |
| `lampu` | lampu jalan | .6 / 1 | 68 (antik) | 712 | 0 | 600 | 0 | jenis: lengkung apel antik; jarak |

Kalau satu jenis punya beberapa bentuk, yang ditulis yang paling berat.

## Yang memakai kavling sendiri
Nama kavling: `jenis: tulisan besar / tulisan kecil`. Muat di kavling lain ukuran juga, asal tidak kurang dari kedalaman paling sedikit.

| nama kavling | muka, m | dalam | dekat | rinci | sedang | jauh |
|---|---|---|---|---|---|---|
| `oleh-oleh: Oleh-Oleh Keluarga / Keluarga siapa, belum jelas` | 32 | 9 / 30 | 2218 | 168 | 1054 | 44 |
| `hotel: Hotel Kabut / View sesuai cuaca` | 26 | 13 / 24 | 2530 | 708 | 716 | 40 |
| `hotel: Wisma Betah / Sarapan sampai jam tujuh` | 16 | 13 / 24 | 1526 | 410 | 454 | 38 |
| `vila: Vila Murah / Murahnya hari Selasa` | 13 | 13 / 19 | 1026 | 196 | 494 | 13 |
| `vila` | 13 | 13 / 19 | 1000 | 376 | 490 | 13 |
| `oleh-oleh: Toko Paling Asli / Yang sebelah juga` | 22 | 9 / 30 | 1086 | 152 | 300 | 20 |
| `kios-bunga: Kembang Mbak Yu` | 8 | 3.4 / 9 | 542 | 480 | 342 | 10 |

## Hasil uji, 24 Des 2026
- Seluruh jalan besar di peta: 53 jalan, 634 baris, jadi 2.982 potongan di 249 kotak, termasuk 194 gapura gang. Tidak ada galat, tidak ada jalan yang tak dikenal.
- Kotak paling berat dari pinggir jalan saja: `-1_-4` dan `-1_-5` (jalan bunga), sekitar 33 ribu segitiga dekat, 25 ribu rinci, 21 ribu sedang, seribu jauh.
- `node scripts/peta/asli/pinggir/cek.mjs`: 40.197 penghalang diuji terhadap aspal seperti yang digambar game. Satu pohon masuk 46 cm ke tepi gang selebar 5 m (x 2512, z 2189), sisanya bersih. Jalankan lagi kalau garis jalan berubah.
- `cek_rumah.mjs pinggir`: 8 temuan, semuanya "tak terlihat" pada batang bambu dan batang miring. Penghalangnya bulat, batangnya sedikit lebih kecil. Tidak ada lubang, tidak ada tempat tersangkut yang ditemukan.
- `cek_nama.py`: 0 nama sama persis, 0 kata terlarang.

**Belum diuji:** dinaiki motor di dalam game dengan tanah yang sebenarnya, karena peta barunya belum jadi. Di lereng curam lihat dulu `warung-lembah`, `lapak-sayur`, dan `ladang`.
