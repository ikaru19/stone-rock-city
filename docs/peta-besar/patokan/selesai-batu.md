# Patokan kota (Batu) yang sudah jadi

Berkas: `src/region/patokan-batu.ts` (daftar nama), `patokan-batu-jalan.ts`, `patokan-batu-besar.ts`, `patokan-batu-tenang.ts`, `patokan-batu-kota.ts`, alat di `patokan-batu-alat.ts`. Ukuran untuk skrip peta: `patokan-batu-ukuran.ts` (`UKURAN_BATU`).

## Cara menaruh

- Petak: `use: "khusus"`, `name` persis seperti di tabel. Nama itu yang mencari bentuknya.
- Lebar = sepanjang jalan, dalam = menjauh dari jalan. Boleh 13% lebih kecil sampai 15% lebih besar (sudah dicoba); bentuknya menyesuaikan diri.
- `door` di sisi depan (sisi jalan). Sisi depan = sisi terdekat ke `door`, sisi yang lebih pendek dari 5 m tidak dihitung.
- `wall` semua 0 dan tanpa `gate`: pagar dan pintu digambar oleh bentuknya sendiri. Petak harus rata; `y` = tinggi jalan di pintu.
- Petak besar ditaruh di tengah satu kotak 250 m. Benda padat hanya dicari sampai 26 m di luar kotaknya sendiri.
- "melintang": petak 1,2 m x lebar jalan, `y` = tinggi jalan di tengahnya. Kaki gapura berdiri di luar petak itu.
- "jalur": petak tipis di samping jalan, satu di tiap sisi.

Batas: 9.000 segitiga dekat, 1.500 tengah, 200 jauh; taman besar sampai 25.000 dekat. Jumlah patokan jadi: **40**.

| Nama petak | Tanah (lebar x dalam, m) | Letak | Depan menghadap | Segitiga dekat / tengah / jauh | Catatan |
|---|---|---|---|---|---|
| Dua Menara Setrum | 9 x 9 | pulau di tengah jalan | dua arah jalan | 3069 / 702 / 144 | pulau di tengah jalan atau taman kecil; dua petak (satu menara per petak), jarak kira-kira 25 m; tangga bisa dinaiki sampai 11 m |
| Mantol Loro | 60 x 10 | tepi jalan | tenggara | 3804 / 1338 / 108 | belakangnya jurang atau lembah; jangan ada rumah di belakang |
| Kembang Sakdalan | 48 x 10 | tepi jalan | jalan, kios 6 m dari tepi | 2056 / 988 / 108 | boleh dipasang beberapa kali berderet |
| Gapura Oyot | 16 x 1.2 | melintang di atas jalan | dua arah jalan | 5652 / 932 / 124 | melintang jalan, y petak = tinggi jalan di tengahnya |
| Gapura Sewa | 16 x 1.2 | melintang di atas jalan | dua arah jalan | 378 / 280 / 106 | melintang jalan, y petak = tinggi jalan di tengahnya |
| Jembatan Kali Turu | 22 x 1.2 | jalur sepanjang tepi jalan | jalan, dari kedua sisi | 652 / 524 / 30 | dua petak, satu di tiap sisi jalan, di titik paling rendah |
| Lorong Trembesi | 52 x 3.4 | jalur sepanjang tepi jalan | jalan, dari kedua sisi | 1736 / 1106 / 108 | dua petak, satu di tiap sisi jalan, supaya daunnya bertemu di atas |
| Simpang Kates | 9 x 9 | pulau di tengah jalan | empat arah | 1246 / 748 / 22 | pulau di tengah simpang; pasang bersama Pos Simpang Kates |
| Pos Simpang Kates | 7 x 6 | tepi jalan | tengah simpang | 368 / 172 / 22 | di pojok simpang yang sama |
| Putri Tetep Senyum | 12 x 10 | pulau di tengah jalan | utara, ke arah kendaraan dari kota | 886 / 615 / 86 | pulau di pertigaan |
| Gerbang Vila-Pak-Vila | 34 x 17 | tepi jalan | jalan besar di selatannya | 994 / 424 / 138 | di mulut jalan vila |
| Ketan Antre | 9 x 14 | tepi jalan | utara | 1085 / 154 / 38 | menempel toko lain boleh |
| Pakan Burung, Oli, dan Rujak | 11 x 14 | tepi jalan | barat laut | 1827 / 405 / 40 | menempel toko lain boleh |
| Cemara Peng-pengan | 9 x 8 | tepi jalan | utara | 570 / 170 / 26 | tinggi 20 m, jangan di bawah kabel |
| Pasar Wetan | 112 x 92 | tepi jalan | utara | 9155 / 1351 / 66 | pagar belakang terbuka untuk pasar malam; jalur naik parkir atap di sisi kanan |
| Museum Ngetem | 140 x 96 | tepi jalan | timur | 4659 / 1481 / 198 | roket 32 m ada di kiri; parkir bis di kanan |
| Jagad Antri | 112 x 100 | tepi jalan | timur | 5471 / 1396 / 196 | butuh jalan lebar di depannya |
| Hotel Wit Palsu | 60 x 48 | tepi jalan | timur laut | 4947 / 1452 / 162 | tinggi 37 m, terlihat jauh |
| Pasar Malam Ora Prei | 130 x 112 | tepi jalan | barat | 5877 / 1453 / 196 | jamur 36 m; jangan dekat makam atau masjid |
| Bukit Ngalamun | 104 x 76 | tepi jalan | barat | 3483 / 1007 / 197 | BELAKANG petak harus menghadap lembah; hurufnya dibaca dari bawah |
| Lapak Kelip | 72 x 27 | tepi jalan | selatan | 8714 / 1336 / 144 | belakangnya lereng turun, pemandangan kota |
| Gereja Pojok | 36 x 44 | tepi jalan | selatan | 1362 / 520 / 106 | tempat tenang |
| Makam Pahlawan | 56 x 62 | tepi jalan | selatan | 3760 / 722 / 134 | tempat tenang, tidak ada misi di dalamnya |
| Kompleks Biara dan Sekolah | 76 x 70 | tepi jalan | utara | 2376 / 982 / 197 | tempat tenang; murid tidak ikut kejahatan apa pun |
| Makam Pinggir Kutha | 90 x 70 | tepi jalan | timur laut | 7468 / 1002 / 40 | tempat tenang; sisi belakang bagus kalau terbuka ke gunung |
| Masjid Putih | 32 x 32 | tepi jalan | timur laut | 1861 / 787 / 100 | tepat di pinggir jalan, boleh di pertigaan |
| Masjid Menara Kembar | 36 x 36 | tepi jalan | timur | 1799 / 987 / 184 | di perempatan desa |
| SMA Negeri 2 Steenberg | 84 x 70 | tepi jalan | timur | 1676 / 676 / 148 | murid tidak ikut kejahatan apa pun |
| Graha Paripurna | 130 x 110 | tepi jalan | selatan | 4703 / 1343 / 175 | alun-alunnya sengaja tanpa pohon; jangan ditambahi pohon |
| Hotel Sirep | 84 x 74 | tepi jalan | utara | 2512 / 996 / 146 | menara bundar di pojok kanan depan |
| Hotel Anggrek Plastik | 74 x 60 | tepi jalan | barat | 4228 / 1180 / 110 | 8 lantai; kolam di belakang |
| Sawah Ndak Didol | 90 x 80 | tepi jalan | utara | 4847 / 1102 / 51 | di tengah kota, rumah di sekelilingnya |
| Pemandian Sumuk | 90 x 80 | tepi jalan | barat daya | 2484 / 979 / 128 | bukit hijau di belakang lebih bagus |
| Agro Cap Wis Kepethik | 116 x 104 | tepi jalan | barat daya | 5607 / 1432 / 195 | gerbang tepat di tengah sisi depan |
| Omah Krisan Ora Turu | 60 x 80 | tepi jalan | timur | 4176 / 1186 / 134 | terang malam hari; bagus dilihat dari atas |
| Ladang Sawi Baris | 90 x 70 | tepi jalan | barat | 3824 / 1228 / 31 | boleh dipasang dua kali berdampingan |
| Stadion Embun | 104 x 124 | tepi jalan | selatan | 1834 / 766 / 186 | pintu di sisi pendek; petak dalam, jangan melewati 26 m di luar kotaknya |
| Terminal Wetan | 100 x 84 | tepi jalan | selatan | 4550 / 1386 / 90 | pintu angkot di kiri depan |
| Mal Lumayan | 96 x 74 | tepi jalan | barat daya | 4292 / 1296 / 158 | pojok kaca di kiri depan: taruh di pojok jalan; jalur naik di kanan |
| Museum Masuk Angin | 54 x 46 | tepi jalan | barat laut | 2949 / 1094 / 189 | menghadap serong ke kanan; punggungnya (garis kerokan) terlihat dari kiri |

Semua patokan ada di dalam batas. Terbesar: dekat 8898, tengah 1452, jauh 198.

Sudah dicoba: orang berjalan dari jalan ke semua tempat yang bisa dicapai (petak hitung 14 cm), memakai aturan langkah pemain: naik 0,46 m, lompat 1,15 m, panjat 2,1 m. Hasil: tidak ada tempat terjebak, pada ukuran di tabel, 13% lebih kecil, 15% lebih besar, dan pada 13 petak yang sudah ada di peta.

## Sudah ada di peta (13 petak, 24 Desember 21.40)

| Nama petak | Kotak | Petak di peta | Yang perlu diperbaiki tim peta |
|---|---|---|---|
| Pemandian Sumuk | -10_-2 | 60 x 54 | tidak ada |
| Gereja Pojok | -2_0 | 24 x 44 | tidak ada |
| Hotel Sirep | -3_-1 | 60 x 60 | 2 benda padat tidak terasa (bisa ditembus). Geser 4 m ke barat |
| Makam Pahlawan | -3_0 | 70 x 67 | pagar peta ikut tergambar di luar pagar patokan: isi `wall` dengan 0 dan hapus `gate` |
| Graha Paripurna | -4_-1 | 120 x 90 | 7 benda padat tidak terasa (bisa ditembus). Geser 20 m ke barat dan 12 m ke selatan |
| Pasar Malam Ora Prei | 0_5 | 130 x 90 | tidak ada |
| SMA Negeri 2 Steenberg | 1_1 | 90 x 131 | pagar peta ikut tergambar di luar pagar patokan: isi `wall` dengan 0 dan hapus `gate` |
| Stadion Embun | 2_3 | 170 x 130 | 6 benda padat tidak terasa (bisa ditembus). Geser 22 m ke timur |
| Jagad Antri | 2_7 | 220 x 200 | 36 benda padat tidak terasa (bisa ditembus). Geser 65 m ke timur dan 52 m ke selatan |
| Terminal Wetan | 3_0 | 100 x 90 | 1 benda padat tidak terasa (bisa ditembus). Geser 17 m ke barat |
| Pasar Wetan | 3_1 | 150 x 144 | 10 benda padat tidak terasa (bisa ditembus). Geser 17 m ke timur dan 5 m ke selatan |
| Lapak Kelip | 3_2 | 70 x 49 | tidak ada |
| Mal Lumayan | 5_2 | 80 x 60 | tidak ada |

Penyebab: game mencari benda padat hanya sampai 26 m di luar kotak 250 m milik petak itu. Petak yang keluar lebih jauh tetap terlihat, tetapi bagian luarnya bisa ditembus.

## Yang belum

- Lebih jauh dari 520-640 m patokan hilang, karena `jauh.bin` hanya berisi rumah. Roket, orang masuk angin, menara setrum, Hotel Wit, jamur dan Hotel Anggrek sebaiknya dapat gambar jauh sendiri (tugas tim peta).
- Belum dicoba dengan pemain sungguhan di dalam game; semua uji di ruang pamer dan dengan hitungan.
- Sudah ada di kota lama, tidak dibuat lagi: Bianglala, Masjid Agung, Bank Arga, Tugu Jempol, Klenteng, Plaza Steenberg, RS Sabar Waras.
- Tingkat 3 di `batu.json` belum dibuat (Toko Serba Hampir, Griya Lapak Tertata, Pasar Sore Telat, Menara Susu, Hotel Kastil Basah, dan lain-lain).

## Gambar

Siang, sore, malam, dari mata pengendara.

**Dua Menara Setrum**

![Dua Menara Setrum](gambar-batu/dua-menara-setrum.jpg)

**Mantol Loro**

![Mantol Loro](gambar-batu/mantol-loro.jpg)

**Kembang Sakdalan**

![Kembang Sakdalan](gambar-batu/kembang-sakdalan.jpg)

**Gapura Oyot**

![Gapura Oyot](gambar-batu/gapura-oyot.jpg)

**Gapura Sewa**

![Gapura Sewa](gambar-batu/gapura-sewa.jpg)

**Jembatan Kali Turu**

![Jembatan Kali Turu](gambar-batu/jembatan-kali-turu.jpg)

**Lorong Trembesi**

![Lorong Trembesi](gambar-batu/lorong-trembesi.jpg)

**Simpang Kates**

![Simpang Kates](gambar-batu/simpang-kates.jpg)

**Pos Simpang Kates**

![Pos Simpang Kates](gambar-batu/pos-simpang-kates.jpg)

**Putri Tetep Senyum**

![Putri Tetep Senyum](gambar-batu/putri-tetep-senyum.jpg)

**Gerbang Vila-Pak-Vila**

![Gerbang Vila-Pak-Vila](gambar-batu/gerbang-vila-pak-vila.jpg)

**Ketan Antre**

![Ketan Antre](gambar-batu/ketan-antre.jpg)

**Pakan Burung, Oli, dan Rujak**

![Pakan Burung, Oli, dan Rujak](gambar-batu/pakan-burung-oli-dan-rujak.jpg)

**Cemara Peng-pengan**

![Cemara Peng-pengan](gambar-batu/cemara-peng-pengan.jpg)

**Pasar Wetan**

![Pasar Wetan](gambar-batu/pasar-wetan.jpg)

**Museum Ngetem**

![Museum Ngetem](gambar-batu/museum-ngetem.jpg)

**Jagad Antri**

![Jagad Antri](gambar-batu/jagad-antri.jpg)

**Hotel Wit Palsu**

![Hotel Wit Palsu](gambar-batu/hotel-wit-palsu.jpg)

**Pasar Malam Ora Prei**

![Pasar Malam Ora Prei](gambar-batu/pasar-malam-ora-prei.jpg)

**Bukit Ngalamun**

![Bukit Ngalamun](gambar-batu/bukit-ngalamun.jpg)

**Lapak Kelip**

![Lapak Kelip](gambar-batu/lapak-kelip.jpg)

**Gereja Pojok**

![Gereja Pojok](gambar-batu/gereja-pojok.jpg)

**Makam Pahlawan**

![Makam Pahlawan](gambar-batu/makam-pahlawan.jpg)

**Kompleks Biara dan Sekolah**

![Kompleks Biara dan Sekolah](gambar-batu/kompleks-biara-dan-sekolah.jpg)

**Makam Pinggir Kutha**

![Makam Pinggir Kutha](gambar-batu/makam-pinggir-kutha.jpg)

**Masjid Putih**

![Masjid Putih](gambar-batu/masjid-putih.jpg)

**Masjid Menara Kembar**

![Masjid Menara Kembar](gambar-batu/masjid-menara-kembar.jpg)

**SMA Negeri 2 Steenberg**

![SMA Negeri 2 Steenberg](gambar-batu/sma-negeri-2-steenberg.jpg)

**Graha Paripurna**

![Graha Paripurna](gambar-batu/graha-paripurna.jpg)

**Hotel Sirep**

![Hotel Sirep](gambar-batu/hotel-sirep.jpg)

**Hotel Anggrek Plastik**

![Hotel Anggrek Plastik](gambar-batu/hotel-anggrek-plastik.jpg)

**Sawah Ndak Didol**

![Sawah Ndak Didol](gambar-batu/sawah-ndak-didol.jpg)

**Pemandian Sumuk**

![Pemandian Sumuk](gambar-batu/pemandian-sumuk.jpg)

**Agro Cap Wis Kepethik**

![Agro Cap Wis Kepethik](gambar-batu/agro-cap-wis-kepethik.jpg)

**Omah Krisan Ora Turu**

![Omah Krisan Ora Turu](gambar-batu/omah-krisan-ora-turu.jpg)

**Ladang Sawi Baris**

![Ladang Sawi Baris](gambar-batu/ladang-sawi-baris.jpg)

**Stadion Embun**

![Stadion Embun](gambar-batu/stadion-embun.jpg)

**Terminal Wetan**

![Terminal Wetan](gambar-batu/terminal-wetan.jpg)

**Mal Lumayan**

![Mal Lumayan](gambar-batu/mal-lumayan.jpg)

**Museum Masuk Angin**

![Museum Masuk Angin](gambar-batu/museum-masuk-angin.jpg)

## Perbaikan setelah dua pemeriksaan (24 Desember)

Angka segitiga di tabel sudah angka sesudah perbaikan. Foto di atas masih foto lama.

- **Cahaya**: `c.lamps` = lampu yang bolanya kelihatan (cahaya di tanah + pendar di udara). `c.glow` (baru) = cahaya dari lampu yang tidak kelihatan: hanya menerangi tanah dan dinding, tanpa pendar. Lampu yang digantung `lamp()` mencari sendiri tiang, dinding, atau atap terdekat (`gantung.ts`).
- **Batu, air terjun, lereng**: `patokan-alam.ts`. Gambar dan benda padatnya memakai bidang yang sama.
- **Tanda tinggi** supaya tempat kecil dikenali dari 150 m: `patokan-tanda.ts`.
- Mal Lumayan: gapura masuk oranye. Graha Paripurna: muka surat pos udara dengan segel lilin. Pasar Wetan: langit-langit tertutup.
- Hotel Sirep: satu jalur masuk saja. Ketan Antre dan Pakan Burung, Oli, dan Rujak dapat tanda tinggi.
- Dua Menara Setrum: kabelnya turun ke tanah di petaknya sendiri. Kabel antara dua menara belum ada.
- Terminal Wetan dan Hotel Sirep: gerbangnya sekarang ikut `door` petak (dulu di tempat tetap, jadi jalan masuk dari peta berakhir di tembok). Gerobak Mal Lumayan tidak lagi berdiri di jalan masuk.
- **Roda di halaman yang ditinggikan** (berlaku untuk semua petak, bukan hanya patokan): halaman petak sekarang padat untuk motor dan mobil (`yard` di `blocks.ts`, `world.base`). Dulu, kalau tanah di bawah petak turun lebih dari 0,4 m, motor tenggelam menembus halaman. Tepi halaman yang lebih tinggi dari 0,55 m = tembok untuk roda; dalam 4 m dari `door` boleh naik sampai 1 m. Jadi untuk peta: `y` petak = tinggi jalan di pintu, selisih di bawah 0,5 m.

<!-- sisa: awal -->
## Sisa patokan kota, bagian besar (penting 5, 4, dan 3 dari P sampai Z)

Berkas: `patokan-batu-sisa.ts` (daftar nama dan yang besar), `patokan-batu-sisa-jalan.ts`, `patokan-batu-sisa-pasar.ts`, `patokan-batu-sisa-luas.ts`, alat di `patokan-batu-sisa-alat.ts`. Cara menaruh sama seperti di atas.

| Nama petak | Tanah (lebar x dalam, m) | Letak | Depan menghadap | Segitiga dekat / tengah / jauh | Catatan |
|---|---|---|---|---|---|
| Tugu Jempol | 22 x 22 | pulau di tengah jalan | jalan di sisi pintu petak | 3820 / 1388 / 168 | apel hijau raksasa yang mengepal, ibu jarinya jadi tangkai; tinggi 18 m, layar kuku 99% PUAS; menggantikan jempol kasar dari `thumb()` di build.ts |
| Pertelon Trabasan | 16 x 9 | tepi jalan | Jalan Mantol | 1139 / 536 / 56 | tepat di mulut Trabasan; tangan tripleks 6,7 m "OJO, LE" |
| Alas Mantol | 60 x 12 | jalur sepanjang tepi jalan | jalan, dari kedua sisi | 2626 / 924 / 154 | satu petak = 60 m di SATU sisi; pasang berderet di dua sisi sampai 600 m. Tiap petak memilih isinya sendiri (papan hutan, tiang satu bar sinyal, pohon rebah, polos) dari letaknya |
| Gardu Angin Gratis | 30 x 14 | tepi jalan | jalan | 1188 / 678 / 113 | belakangnya turun, pemandangan kota; layangan besar terbang 6 m keluar petak di sisi kanan, 17 m di atas tanah |
| Hotel Jangkung Kurus | 46 x 36 | tepi jalan | Jalan Lingkar Kulon | 4664 / 1430 / 172 | menara 11 lantai, 35 m, huruf JANGKUNG di atap dan KURUS turun di sudut; satu huruf mati |
| Kafe Sapi Ngelamun | 42 x 30 | tepi jalan | Jalan Mantol | 3466 / 1376 / 196 | BELAKANG petak menghadap lembah; sapi 4 m berdiri di kiri depan dan melihat ke lembah |
| Pagar Belang | 36 x 4 | tepi jalan | jalan | 1651 / 750 / 0 | belakangnya jurang; jangan ada rumah di belakang |
| Papan Gigi Siji | 8 x 3 | tepi jalan | jalan | 682 / 400 / 122 | di kaki tanjakan; papan kuning 6,5 m |
| Papan Puncak Sementara | 8 x 3 | tepi jalan | jalan | 802 / 388 / 152 | sebelum tikungan terakhir |
| Portal Penyok | 12 x 6 | tepi jalan | jalan | 710 / 612 / 196 | mulut jalan buntu: aspal rusak masuk ke dalam petak; sepeda motor lewat celah di antara beton |
| Pos Rem Adem | 22 x 7 | tepi jalan | jalan | 1395 / 479 / 5 | tempat menepi di jalan turun; piramida jeriken biru 4,3 m |
| Warung Rem Tangan | 8 x 6 | tepi jalan | jalan | 901 / 376 / 100 | di ujung atas tanjakan; tuas rem tangan 5 m |
| Warung Undak-Undakan | 12 x 10 | tepi jalan | jalan | 986 / 382 / 12 | tiga teras naik ke belakang; paling bagus kalau belakangnya sungai atau lembah |
| Toko Jas Hujan Sak Dunya | 12 x 12 | tepi jalan | jalan | 1940 / 638 / 178 | menempel toko lain boleh; jas kuning kosong 5 m berdiri di atap |
| Wit Kaos Kaki | 58 x 4 | tepi jalan | jalan | 2084 / 1302 / 66 | satu petak = 58 m, pasang tiga kali berderet untuk 175 m; pohonnya condong 3 sampai 5 m ke BELAKANG petak, di atas jurang |
| Pasar Cilik | 60 x 11 | tepi jalan | jalan | 3942 / 1132 / 52 | satu petak di tiap sisi jalan: yang menghadap selatan jadi lapak kayu terpal biru, yang menghadap utara jadi ruko dengan meja dan tukang leker |
| Pasar Sayur Lawas | 48.5 x 53.9 | tepi jalan | jalan | 3020 / 1160 / 129 | tiga atap genting memanjang ke belakang; tiang bertuliskan jurusan truk |
| Pasar Sumuk | 90 x 30 | tepi jalan | jalan | 3199 / 845 / 92 | dekat Pemandian Sumuk; huruf beton di atap sebagian hilang |
| Pasar Sore Telat | 30 x 14 | tepi jalan | jalan | 3120 / 602 / 118 | gerobak di bawah terpal oranye; boleh menempel bangunan di belakang |
| Pom Sisa Setengah | 45 x 35 | tepi jalan | jalan | 1537 / 691 / 116 | saluran kali kecil lewat di sisi kanan petak |
| Pom Terakhir Katanya | 42 x 29 | tepi jalan | jalan | 3139 / 1022 / 80 | menara ban di kiri depan; kanopi payung satu tiang |
| Pos Caping | 60 x 40 | tepi jalan | jalan | 4058 / 1373 / 160 | gerbang bertopi caping 8 m; pintu belakang petak = awal jalan setapak ke gunung |
| Rest Area Angin dan Trek Blethok | 90 x 40 | tepi jalan | jalan | 3342 / 768 / 30 | trek tanah merah bisa dinaiki motor, tiga gundukan loncat; pintu trek di kanan |
| Rumah Dinas Lampu Nyala | 60 x 60 | tepi jalan | jalan | 3015 / 1265 / 119 | pagar tertutup, gerbang di pintu petak; semua lampu menyala malam hari |
| Sawah Undak Ukir | 90 x 64 | tepi jalan | jalan | 3008 / 838 / 136 | sawah bertingkat naik ke belakang; petak 90 x 64 ini potongan yang bisa diulang, sisa 300 x 250 m tetap sawah biasa di lereng |
| Taman Ngilmu Banter | 80 x 70 | tepi jalan | jalan | 5066 / 1460 / 200 | gerbang sempoa raksasa; ayunan berputar 14 m |
| Toko Serba Hampir | 23 x 21 | tepi jalan | pojok simpang, lengkung di kiri depan | 1180 / 682 / 28 | untuk pojok simpang bank di kota lama; tanahnya belum ada |

Tidak digambar lagi karena sudah ada di kota lama (`src/landmarks.ts`): Bank Arga, Bianglala Alun-Alun, Masjid Agung, Klenteng, Plaza Steenberg, RS Sabar Waras.
<!-- sisa: akhir -->

<!-- kecil A-O: awal -->
## Sisa patokan kota, bagian kecil (penting 3 dari A sampai O, dan semua penting 2)

Berkasnya `src/region/patokan-batu-kecil*.ts`. Semua diuji pada 0,87 sampai 1,15 kali ukuran di bawah; yang di peta lebih kecil lagi diuji juga pada ukuran itu (lihat catatan).

| Nama petak | Tanah (lebar x dalam, m) | Letak | Depan menghadap | Segitiga dekat / tengah / jauh | Catatan |
|---|---|---|---|---|---|
| Alas Cilik | 64.6 x 108.6 | tepi jalan | jalan | 2720 / 900 / 168 | petak bersudut banyak boleh, pohon hanya tumbuh di dalam petak; rumah baca beratap buku telungkup |
| Bengkel Melek Bengi | 16 x 14 | tepi jalan | jalan | 1630 / 676 / 146 | mata 6 m di atap menyala malam; menempel bangunan lain boleh |
| Candi Lembah | 22 x 22 | tepi jalan | jalan | 2243 / 626 / 40 | tempat tenang, tanpa lelucon; beri ruang kosong di sekelilingnya |
| Gang Warna Temu Mas | 16 x 6 | tepi jalan | jalan | 984 / 464 / 66 | tiga mulut gang tembus ke belakang: di belakang petak harus ada gang atau tanah kosong, jangan pagar |
| Gardu Ronda Mlaku-Mlaku | 8 x 7 | tepi jalan | jalan | 960 / 532 / 56 | gardu beroda; bagus di pertigaan kampung |
| Gereja Lereng | 85.6 x 68.5 | tepi jalan | jalan | 1739 / 773 / 166 | tempat tenang; muat juga di 34 x 30 |
| Griya Lapak Tertata | 68 x 67 | tepi jalan | jalan | 1768 / 820 / 136 | muat juga di 40 x 26 (sudah ada di kotak -2_-1); landai di tengah bisa dilewati motor |
| Hotel Bintang Setengah | 70 x 45 | tepi jalan | jalan | 3967 / 1140 / 108 | sampai 41 m tinggi, terlihat dari jauh; tangga darurat di sisi kiri |
| Hotel Kastil Basah | 95 x 90 | tepi jalan | jalan | 3888 / 1469 / 148 | kolam dan perosotan di kiri depan; di bawah 80 x 75 mulai sempit |
| Jalan Sepi Ayam Jantan | 90 x 90 | tepi jalan | jalan | 2810 / 838 / 127 | tempat tenang; di 50 x 40 jadi dua rumah dan satu kapel |
| Kantor Pos Nyusul | 30 x 30 | tepi jalan | jalan | 1495 / 548 / 100 | kotak surat jingga 4,5 m di kiri atau kanan pintu masuk |
| Kios Siji-Sijine | 10 x 8 | tepi jalan | jalan | 908 / 340 / 22 | sendirian di jalan kosong; lampu kuning 6 m |
| Koperasi Susu Seger | 60 x 50 | tepi jalan | jalan | 3002 / 1223 / 128 | di bawah 40 m lebar warung susunya hilang, sapinya tetap |
| Gedung Seni Kosong Tengah | 60 x 50 | tepi jalan | jalan | 1297 / 560 / 88 | muat juga di 40 x 34 |
| Madrasah Ngarep Pasar | 90 x 70 | tepi jalan | jalan | 5326 / 1380 / 166 | tempat tenang; muat juga di 60 x 44; tangga sampai lantai tiga bisa dinaiki |
| Masjid Halaman Kota | 45 x 45 | tepi jalan | jalan | 1986 / 808 / 114 | tempat tenang; muat juga di 18 x 18; atap tajug tiga lapis, satu menara |
| Masjid Ngarep Sekolah | 93.3 x 49.3 | tepi jalan | jalan | 2412 / 1050 / 194 | tempat tenang; di bawah 48 m lebar hanya masjidnya, tanpa sekolah |
| Pasar Kembang Pindahan | 90 x 70 | tepi jalan | jalan | 3797 / 1322 / 92 | parkir kosong di depan memang disengaja |
| Pondok Lereng | 200 x 150 | tepi jalan | jalan | 4202 / 1490 / 224 | tempat tenang; dua undak 2,4 m di dalam petak, jadi tanah petaknya datar saja; di 64 x 46 satu asrama tanpa undak |
| Rujak Judes | 8 x 8 | tepi jalan | jalan | 709 / 218 / 20 | pohonnya 8 m, jangan di bawah kabel |
<!-- kecil A-O: akhir -->

## Perbaikan ketiga (25 Desember)

Angka segitiga di tabel sudah angka baru. Gambar: [perbaikan](gambar/perbaikan-tiga-kawasan.jpg).

- Dibentuk ulang: **Tugu Jempol** (dua muka), **Pasar Kembang Pindahan** (atap sayap kupu-kupu, papan kedatangan), **Toko Serba Hampir** (atap, papan), **Rest Area Angin dan Trek Blethok** (dua bagian yang jelas terpisah). Tempat yang terdiri dari beberapa tapak tidak mengulang leluconnya lagi (`patokan-baris.ts`).
- **Pom Ngos** sekarang di `patokan-pom.ts`: satu atap di atas dua tiang, pompa capek, botol angin raksasa. Muat di 18 x 20 dan 44 x 36.
- **Sawah Undak Ukir**: tangga dan undaknya padat persis seperti gambarnya.
- Papan nama dari jauh berdiri 4 cm lebih maju (`house-signs.ts`), jadi tidak berkedip lagi dengan dinding di belakangnya.
- Payung penjual: tiangnya sampai ke pucuk.
- `patokan-selubung.ts`: alat bersama tanpa impor lain. Berkas Bumiaji jangan mengimpor `patokan-batu-alat.ts` atau `patokan-batu-sisa-alat.ts`, nanti urutan muatnya berputar.

Untuk tim peta:

- Pasar Cilik: `wall` 0, 60 x 11 di tiap sisi jalan.
- Tanah lebih tinggi di belakang cocok untuk: Toko Jas Hujan Sak Dunya, Bengkel Melek Bengi, Warung Pemanasan, Warung Undak-Undakan, Pos Rem Adem, Kios Siji-Sijine, Sawah Undak Ukir.
- Pintu di tengah sisi depan. Kalau digeser 30% ke samping, yang masih terhalang: Koperasi Susu Seger, Jalan Sepi Ayam Jantan, Pos Caping, Rumah Dinas Lampu Nyala. Di draf peta sekarang semuanya di tengah.
- Alas Mantol dan ragamnya: pakai `ourName` persis.

Masih kurang: Pondok Lereng punya 224 segitiga jauh (batas 200).
