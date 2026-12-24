# Patokan utara dan timur: yang sudah jadi

47 rancangan, semua sudah terpasang di game (`src/region/patokan-bumiaji*.ts`). Peta tinggal menaruh tapak dengan **nama yang persis sama** dan `what: 'landmark'`; bentuknya muncul sendiri.
Daftar ukuran yang bisa dibaca skrip: `UKURAN` di `src/region/patokan-bumiaji.ts`.

## Cara menaruh tapak

1. **Ukuran** = lebar sepanjang jalan x dalam ke belakang, dalam meter. Tapak boleh miring, boleh lebih besar atau lebih kecil. Sudah dicoba dari 0,7 kali ukuran terkecil sampai 1,4 kali ukuran yang diminta.
2. **Muka** selalu ke jalan tempat pintu tapak (`door`) berada. Pintu di tengah sisi depan paling bagus.
3. **Tinggi tanah** tapak samakan dengan jalan di depannya. Kalau tapak jauh lebih tinggi, muncul tembok penahan dan orang naik tangga; truk, bus, dan jip di gambar jadi tidak masuk akal. Bukit di belakang boleh.
4. **Tanpa pagar**: `wall: [0, 0, 0, 0]`. Pagar yang perlu sudah ada di rancangannya.
5. **Yang menyeberang jalan** (lampu, loket, gapura, jembatan): tapaknya cukup di SATU sisi jalan. Palangnya menjulur sendiri sejauh angka di kolom catatan (`BENTANG` di `patokan-bumiaji-jalan.ts`).
6. **Batas petak**: game hanya menemukan benda padat sampai 26 m di luar petak 250 m milik tapak. Rancangan saya berhenti sendiri di 25 m, jadi tidak ada lantai tembus, tapi sisa tapak di luar itu kosong. Taruh tapak besar di dalam satu petak.

## Daftar

Anggaran = segitiga dekat / sedang / jauh pada ukuran yang diminta (batas 9.000 / 1.500 / 200, taman besar 25.000 dekat). Angka sudah termasuk jalan uji di depannya.
Gambar: siang dari mata pengendara, malam dari depan, dari atas.

| Penting | Nama tapak | Diminta (m) | Terkecil (m) | Anggaran | Gambar | Catatan letak |
|---|---|---|---|---|---|---|
| 5 | Lampu Kesepian | 7 x 5 | 5 x 4 | 684 / 596 / 0 | [a1](gambar-bumiaji/a1.jpg) | tiang kedua 9 m di seberang jalan |
| 5 | Jembatan Krayon | 14 x 6 | 8 x 4 | 2214 / 1086 / 80 | [a1](gambar-bumiaji/a1.jpg) | satu tapak di TIAP ujung jembatan; rangka 90 m ikut jalan |
| 5 | Jembatan Kembar Kakak | 8 x 5 | 6 x 3,4 | 750 / 600 / 48 | [a2](gambar-bumiaji/a2.jpg) | di ujung jembatan; rangka 35 m |
| 5 | Jembatan Kembar Adik | 8 x 5 | 6 x 3,4 | 590 / 464 / 32 | [a2](gambar-bumiaji/a2.jpg) | di ujung jembatan; rangka 26 m |
| 5 | Lapak Kantong Kuning | 28 x 6,5 | 9 x 4,5 | 3626 / 888 / 8 | [a2](gambar-bumiaji/a2.jpg) |  |
| 5 | Tikungan Mudhun | 20 x 20 | 9,5 x 12 | 1042 / 454 / 20 | [a2](gambar-bumiaji/a2.jpg) | di sisi luar tikungan turun |
| 5 | Watu Ngadeg | 44 x 10 | 16 x 6 | 2364 / 651 / 80 | [a3](gambar-bumiaji/a3.jpg) | punggungnya harus menempel ke bukit |
| 5 | Lorong Seragam | 48 x 3 | 14 x 2,4 | 740 / 300 / 66 | [a3](gambar-bumiaji/a3.jpg) | jalur tipis di tepi jalan; boleh disambung beberapa tapak |
| 5 | Tikungan Pitu | 34 x 12 | 14 x 4 | 3396 / 572 / 40 | [b1](gambar-bumiaji/b1.jpg) | di sisi dalam tikungan |
| 5 | Tugu Wortel | 16 x 15 | 11 x 8 | 858 / 388 / 44 | [b1](gambar-bumiaji/b1.jpg) | di mulut simpang |
| 5 | Jurang Mak Tratap | 36 x 9 | 10 x 3 | 1526 / 920 / 38 | [b3](gambar-bumiaji/b3.jpg) | di sisi jurang, pagar ke arah jalan |
| 5 | Hotel Palem Baris | 62 x 44 | 40 x 32 | 4492 / 1404 / 120 | [b3](gambar-bumiaji/b3.jpg) |  |
| 5 | Balai Nduwur | 26 x 26 | 16 x 19 | 2343 / 623 / 22 | [b3](gambar-bumiaji/b3.jpg) |  |
| 5 | Masjid di Cabang Jalan | 26 x 26 | 16 x 17 | 2208 / 1080 / 34 | [c1](gambar-bumiaji/c1.jpg) | di pucuk cabang, menghadap yang naik |
| 5 | Gudang Pucuk | 26 x 30 | 17 x 19 | 3837 / 507 / 14 | [c2](gambar-bumiaji/c2.jpg) |  |
| 5 | Plataran Cemara | 80 x 60 | 48 x 40 | 4836 / 1342 / 124 | [c4](gambar-bumiaji/c4.jpg) | belakangnya lembah; dua pintu masuk dari jalan yang sama |
| 5 | Taman Patungan | 100 x 100 | 56 x 62 | 5326 / 1496 / 190 | [d1](gambar-bumiaji/d1.jpg) |  |
| 5 | Kebon Apel Tumpuk | 50 x 48 | 28 x 28 | 4163 / 1306 / 150 | [d1](gambar-bumiaji/d1.jpg) |  |
| 5 | Tuk Kricik | 46 x 46 | 28 x 30 | 2372 / 788 / 14 | [d1](gambar-bumiaji/d1.jpg) |  |
| 5 | Ladang Miring | 60 x 60 | 32 x 34 | 3284 / 246 / 28 | [d1](gambar-bumiaji/d1.jpg) | lerengnya ikut tinggi tanah di belakang tapak |
| 5 | Banyu Umeb | 40 x 38 | 28 x 30 | 2118 / 1304 / 24 | [d2](gambar-bumiaji/d2.jpg) |  |
| 5 | Mawar Sewu | 52 x 48 | 28 x 28 | 5944 / 891 / 66 | [d2](gambar-bumiaji/d2.jpg) |  |
| 4 | Loket Payung Loreng | 8 x 4 | 6,5 x 3,4 | 382 / 292 / 54 | [a1](gambar-bumiaji/a1.jpg) | atap membentang 11 m di atas jalan |
| 4 | Gapura Kok Balik | 3 x 3 | 2,4 x 2,4 | 338 / 280 / 16 | [a1](gambar-bumiaji/a1.jpg) | palang membentang 9,5 m di atas jalan |
| 4 | Juragan Kol | 27 x 12 | 10 x 9,5 | 5828 / 574 / 0 | [b1](gambar-bumiaji/b1.jpg) |  |
| 4 | Tanjakan Kopling | 24 x 5 | 7 x 3,6 | 904 / 418 / 76 | [b1](gambar-bumiaji/b1.jpg) |  |
| 4 | Halte Wortel | 6 x 4 | 4,4 x 3,4 | 312 / 148 / 20 | [b2](gambar-bumiaji/b2.jpg) |  |
| 4 | Kelok Kabut | 30 x 6 | 10 x 4,6 | 1630 / 596 / 56 | [b2](gambar-bumiaji/b2.jpg) | jalur tepi jalan, boleh disambung |
| 4 | Balkon Kulon | 30 x 4 | 9 x 2,8 | 679 / 403 / 36 | [b2](gambar-bumiaji/b2.jpg) | di sisi barat, belakangnya lembah |
| 4 | Huruf Gede | 24 x 6 | 16 x 4 | 476 / 434 / 20 | [b2](gambar-bumiaji/b2.jpg) |  |
| 4 | Kelokan Kethek | 24 x 12 | 12 x 8 | 1409 / 796 / 28 | [b3](gambar-bumiaji/b3.jpg) |  |
| 4 | Menara Putih | 26 x 24 | 17 x 15 | 1484 / 724 / 50 | [c1](gambar-bumiaji/c1.jpg) |  |
| 4 | Masjid Menara Loro | 27 x 36 | 20 x 28 | 2404 / 1298 / 94 | [c1](gambar-bumiaji/c1.jpg) |  |
| 4 | Simpang Rukun | 44 x 20 | 30 x 14 | 1545 / 665 / 72 | [c2](gambar-bumiaji/c2.jpg) |  |
| 4 | Garasi Jip Ijo | 14 x 16 | 11 x 12 | 798 / 201 / 0 | [c2](gambar-bumiaji/c2.jpg) |  |
| 4 | Mi Suwe | 8 x 8 | 6,5 x 6,5 | 741 / 313 / 87 | [c2](gambar-bumiaji/c2.jpg) |  |
| 4 | Empok Isuk | 10 x 14 | 8 x 10 | 560 / 190 / 12 | [c3](gambar-bumiaji/c3.jpg) |  |
| 4 | Punggung Dingin | 28 x 24 | 16 x 17 | 1417 / 566 / 68 | [c3](gambar-bumiaji/c3.jpg) |  |
| 4 | Petik Apel Wis Dipetik | 32 x 32 | 18 x 20 | 2875 / 766 / 72 | [d2](gambar-bumiaji/d2.jpg) |  |
| 4 | Negeri Turu | 84 x 72 | 48 x 44 | 3679 / 1205 / 30 | [d2](gambar-bumiaji/d2.jpg) |  |
| 4 | Grojogan Nguping | 66 x 66 | 44 x 46 | 5279 / 1415 / 102 | [d3](gambar-bumiaji/d3.jpg) |  |
| 4 | Punthuk Kabut | 30 x 24 | 17 x 15 | 2570 / 442 / 36 | [d3](gambar-bumiaji/d3.jpg) | belakangnya lembah |
| 4 | Stroberi Sak Kebon | 36 x 34 | 18 x 20 | 6333 / 708 / 32 | [d3](gambar-bumiaji/d3.jpg) |  |
| 4 | Bukit Ora Spesial | 34 x 30 | 24 x 24 | 1538 / 556 / 88 | [d3](gambar-bumiaji/d3.jpg) |  |
| 4 | Jembatan Goyang | 3,4 x 3 | 3 x 2,4 | 532 / 348 / 16 | [d4](gambar-bumiaji/d4.jpg) | satu di tiap ujung; jembatannya sendiri sudah digambar jalan |
| 3 | Menara Susu | 26 x 28 | 14 x 18 | 2457 / 758 / 32 | [c3](gambar-bumiaji/c3.jpg) | nama ini dipakai dua tempat, lihat bawah |
| 3 | Balai Sumber Berantas | 22 x 22 | 16 x 15 | 544 / 230 / 14 | [c3](gambar-bumiaji/c3.jpg) | pakai nama ini, bukan "Balai Desa Sumber" |

Gambar lain: dari 105 m siang dan malam ([1](gambar-bumiaji/jauh-k1.jpg), [2](gambar-bumiaji/jauh-s1.jpg), [3](gambar-bumiaji/jauh-s2.jpg)), dari dalam ([1](gambar-bumiaji/dalam-m1.jpg), [2](gambar-bumiaji/dalam-o1.jpg), [kucing](gambar-bumiaji/dalam-kucing.jpg)), senja ([1](gambar-bumiaji/sore-p1.jpg)), dengan bukit di belakang ([1](gambar-bumiaji/bukit-n1.jpg)).
Di gambar "dari dalam", Taman Patungan tampak melayang karena kameranya ada di dalam teras, di bawah lantai. Di game orang berdiri di atasnya.

## Nama yang bertabrakan

- **Gapura Oyot** dan **Kembang Sakdalan** juga ada di daftar kecamatan kota. Rancangan mereka yang dipakai, jadi pakai ukuran mereka (`patokan-batu-ukuran.ts`: 16 x 1,2 di atas jalan, dan 48 x 10). Dengan ukuran saya, gapuranya jadi rusak.
- **Balai Desa Sumber**: semua nama yang mulai dengan "Balai Desa" jatuh ke kantor desa umum milik tim timur-selatan. Supaya termometernya muncul, namai tapaknya **Balai Sumber Berantas**.
- **Menara Susu** dipakai untuk dua tempat yang berjarak sekitar 4 km (daftar kota dan daftar utara). Keduanya sekarang tampil sama. Sebaiknya salah satu diganti nama.

## Sudah dicek

- `npx tsc --noEmit` bersih; `cek_nama.py`: 0 nama sama persis, 0 kata terlarang.
- `cek_rumah.mjs` di enam petak peta sekarang yang sudah memuat nama-nama ini: tidak ada dinding tembus baru dari rancangan ini. Lima temuan batu di petak Taman Patungan (1_-11) sudah ada sebelumnya: tapaknya melewati batas petak 35 m.
- Uji terjebak: jalan, lompat 1,15 m, dan jatuh di setiap tapak, dua ukuran biasa dan empat ukuran aneh. Tidak ada tempat yang bisa dimasuki tapi tidak bisa ditinggalkan. Ujinya sendiri dicoba dengan jebakan buatan dan ketemu.
- Uji itu untuk orang jalan kaki. **Kendaraan belum diuji.**

## Yang masih kurang

- Kucing di Negeri Turu bulat, benda padatnya kotak bertingkat. Diukur dari 90 arah pada tiga tinggi: beda rata-rata 0,10 m. Dua dari 270 pengukuran meleset lebih dari 0,35 m (terbesar 1,25 m), di lengkung atas ekor dan pinggul.
- Uap Banyu Umeb dan Grojogan Nguping dipasang lewat `c.smokes`; ruang uji tidak menggambarnya, jadi belum pernah saya lihat.
- Hotel Palem Baris pada 1,5 kali ukuran: 2.030 segitiga sedang (batas 1.500). Pada ukuran yang diminta masih masuk.
- Belum dinaiki motor di game sungguhan. Semua gambar dari ruang uji.

## Belum dibuat

Yang dulu tertulis di sini sudah dibuat, lihat bagian berikutnya. Yang tersisa memakai rancangan lain:

- Balai Desa Nuwun Sewu dan Balai Desa Bumi Adem (penting 3): sementara memakai kantor desa umum
- Pom Ngos dan Warung Tutup Sak Deret (penting 3): sudah ada rancangan tim lain dengan nama itu

## Tempat kecil: 27 tempat dari belum.json (25 Desember)

Semua tempat kecamatan bumiaji di `belum.json` sekarang punya bentuk sendiri. Berkas: `src/region/patokan-bumiaji-kecil.ts` (daftar nama dan ukuran), `-kecil-jalan.ts`, `-kecil-air.ts`, `-kecil-rumah.ts`, `-kecil-taman.ts`, alat di `-kecil-alat.ts` (pohon raksasa, prau karet, huruf berdiri lengkap, gapura melintang). Anggaran = segitiga dekat / sedang / jauh pada ukuran yang diminta. Tiap baris gambar: siang, dekat, malam atau senja.

| Penting | Nama tapak | Diminta (m) | Terkecil (m) | Anggaran | Gambar | Catatan letak |
|---|---|---|---|---|---|---|
| 4 | Gapura Tapel Wates Wetan | 3 x 3 | 2,4 x 2,4 | 1486 / 1158 / 24 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | **melintang** (jenis `atas`): lebar tapak = jalan + 3,5 m, dalam 1,8 sampai 3 m; lebar bersih = lebar tapak - 2,4 m, tinggi bersih 5,1 m. Sisi SUGENG RAWUH otomatis menghadap timur. Kalau ditaruh di tepi (3 x 3) gapuranya menjangkau ke seberang |
| 4 | Pangkalan Prau Oren | 34 x 24 | 28 x 20 | 3362 / 1014 / 110 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | dua dayung raksasa bersilang di jalan masuk; di sisi sungai, tangga turun muncul sendiri kalau tanah di belakang lebih rendah |
| 4 | Umbul Wening | 50 x 40 | 38 x 32 | 8837 / 1472 / 145 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | mengganti bentuk lama di public.ts; mata air di teras batu, empat puluh pipa biru, satu pipa kembali sendiri |
| 4 | Wit Papan Pengumuman | 30 x 3 | 10 x 2,2 | 1766 / 458 / 124 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | deret: ulangi tapak 30 x 3 di dua sisi; tulisan papan berganti per tapak |
| 3 | Apel Terakhir | 40 x 40 | 32 x 32 | 4221 / 1492 / 36 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | pohon berumur 61 di tengah kebun jeruk |
| 3 | Balai Pandan | 60 x 40 | 48 x 34 | 2626 / 1038 / 46 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | **nama tapak harus "Balai Pandan"**, bukan "Balai Desa Pandan" (nama itu tertangkap kantor desa umum) |
| 3 | Balkon Adu Dhuwur | 26 x 14 | 21 x 10,5 | 3365 / 722 / 40 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | empat rumah menempel; dinding samping bersih |
| 3 | Dalan Ciut | 36 x 5 | 18 x 3 | 414 / 232 / 20 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | deret: ulangi tapak 36 x 5, temboknya bersambung. Sisi lembah (tanah di belakang lebih dari 1 m lebih rendah) otomatis menjadi patok merah putih dan bedengan kubis |
| 3 | Deret Nuwun Sewu | 48 x 10 | 15 x 8 | 3440 / 1192 / 148 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | deret: 15 sampai 50 m per tapak, ruko 5 m; hanya satu toko menyala malam hari |
| 3 | Gapura Mawar | 3 x 3 | 2,4 x 2,4 | 1601 / 367 / 37 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | **melintang** seperti Wates Wetan; tapak 8 x 3 memberi lebar bersih 6,6 m, tinggi bersih 5,3 m |
| 3 | Hotel Ijo Royo | 45 x 60 | 34 x 34 | 5512 / 1492 / 70 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | lima lantai mundur seperti sawah; tangga luar bisa dinaiki sampai atap. Kolam renang di belakang hanya muncul kalau dalamnya di atas sekitar 53 m |
| 3 | Kali Karet | 50 x 60 | 40 x 46 | 3443 / 1230 / 137 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | prau berdiri dengan sabuk pengaman; kali ada di dalam tapak, di balik tanggul |
| 3 | Kandang Sapi Pinggir Dalan | 20 x 14 | 17 x 11 | 3275 / 1421 / 32 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | enam sapi menghadap jalan, masing-masing dengan pendapat |
| 3 | Kebon Biru | 120 x 100 | 90 x 74 | 4512 / 1473 / 101 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | bukit tiga tingkat 6,8 m dibuat di dalam tapak; empat belas bingkai foto, nomor 7 pemiliknya |
| 3 | Kolam Iwak Antri | 48 x 54 | 32 x 34 | 2650 / 900 / 56 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | dua puluh kolam di tanggul 0,6 m; ikan berbaris ke loket |
| 3 | Omah Jagung Gantung | 16 x 14 | 13,8 x 11,8 | 2563 / 237 / 22 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | tirai jagung di tiga sisi, kandang satu sapi |
| 3 | Omah Rosok | 25 x 30 | 20 x 23 | 3406 / 906 / 12 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | lantai bawah bisa dimasuki |
| 3 | Pasar Kembang Anyar | 90 x 120 | 72 x 84 | 6548 / 1340 / 100 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | enam lorong menghadap jalan, parkir di depan; paling berat di daftar ini |
| 3 | Punden Wit Gede | 40 x 50 | 32 x 40 | 2018 / 777 / 61 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | mengganti bentuk lama di public.ts; tenang, tanpa lelucon, makam tanpa nama |
| 3 | Rangka Iklan Kosong | 14 x 5 | 11,5 x 4,4 | 1220 / 608 / 36 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | tangga bisa dinaiki sampai jalan kucing 6,2 m; yang berdiri di situ jadi iklannya |
| 3 | Taman Kembang Aksara | 150 x 120 | 118 x 92 | 4519 / 1472 / 210 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | BAYAR DULU hanya terbaca dari atas; dari jalan terlihat pagar hijau dan bunga raksasa |
| 3 | Warung Ngadem | 14 x 12 | 11,5 x 10 | 882 / 370 / 36 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | bisa dimasuki; kipas tua di pojok kanan depan |
| 2 | Balai Mawar | 30 x 30 | 26 x 25 | 1662 / 676 / 26 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | nama tapak "Balai Mawar" atau "Balai Desa Mawar" |
| 2 | Grojogan Ondo | 40 x 50 | 30 x 36 | 2976 / 1118 / 192 | [kecil-2](gambar-bumiaji/kecil-2.jpg) | tebing di sisi belakang; tangga batunya memang kurang satu, jadi tidak bisa dipanjat sampai atas |
| 2 | Gua Tentara | 20 x 20 | 17 x 17 | 738 / 451 / 38 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | dua lubang kiri tersambung dan bisa dilewati; tanpa lelucon |
| 2 | Omah Waca | 25 x 30 | 20 x 23 | 1740 / 596 / 20 | [kecil-3](gambar-bumiaji/kecil-3.jpg) | tanpa lelucon, tidak menunjuk siapa pun |
| 2 | Simpang Sumber Wangi | 12 x 12 | 10 x 9 | 566 / 310 / 20 | [kecil-1](gambar-bumiaji/kecil-1.jpg) | pangkalan ojek; tidak menggambar mulut gang palsu, jadi taruh tepat di sebelah cabang yang asli |

Untuk tim peta:

- **Gapura Tapel Wates Wetan** dan **Gapura Mawar** digambar melintang kalau lebar tapaknya lebih dari dua kali dalamnya. Pasang sebagai `atas`, bukan gerbang umum. Tiangnya berdiri 0,7 sampai 0,8 m di luar tapak supaya jalannya tetap bebas.
- **Balai Pandan** dan **Balai Mawar** sekarang juga ketemu dengan nama "Balai Desa Pandan" dan "Balai Desa Mawar".
- Tiga deret (Wit Papan Pengumuman, Dalan Ciut, Deret Nuwun Sewu) dipecah menjadi beberapa tapak dengan nama yang sama.

Sudah dicek: `npx tsc --noEmit` bersih; `cek_nama.py` 0 nama sama persis, 0 kata terlarang; uji bentuk, benda padat, dan terjebak pada 0,87, 1, dan 1,15 kali ukuran; gambar siang dan malam atau senja dari mata pengendara, semuanya saya lihat.

Yang masih kurang:

- Lebih dari 4.000 segitiga dekat: Pasar Kembang Anyar, Hotel Ijo Royo, Taman Kembang Aksara, Kebon Biru, Apel Terakhir (angka di tabel). Semuanya masih di bawah 9.000.
- Di atas batas: Taman Kembang Aksara 210 segitiga jauh (batas 200).
- Kandang Sapi: satu belang sapi bisa berkedip (2 mm dari badan). Belang itu dari alat bersama `cow()` di `house-life.ts`, yang tidak saya ubah.
- Grojogan Ondo dibentuk ulang tanggal 25 Desember, lihat bagian terakhir.
- Di tapak tepi, kaki Gapura Tapel Wates Wetan dan Gapura Mawar yang jauh berdiri di seberang jalan, di luar tapak.
- Benda yang bisa ditembus orang: kelopak hortensia di Kebon Biru, daun bunga raksasa di Taman Kembang Aksara, tirai jagung, pipa tipis dan ujung akar di Umbul Wening dan Punden Wit Gede.
- Tiga tempat sudah ada di peta (Umbul Wening, Punden Wit Gede, Apel Terakhir). Di sana hanya `cek_rumah.mjs` yang dijalankan (29 temuan di tiga petak, termasuk rumah tim lain); belum saya lihat di game dan belum dinaiki motor. Dua puluh empat tempat lain belum punya tapak di `public/peta`.

## Melanjutkan

Satu rancangan = satu fungsi `(c, g) => void` di `patokan-bumiaji-rumah.ts` (bangunan), `-taman.ts` (taman, ladang, air) atau `-jalan.ts` (tepi dan atas jalan), lalu satu baris di daftar nama dan satu baris di daftar ukuran di akhir berkas itu. Alat gambar ada di `patokan-bumiaji-alat.ts`. Jangan mengimpor `public.ts` dari berkas ini: itu membuat lingkaran impor dan bisa gagal muat.

## Perbaikan setelah dua pemeriksaan (24 Desember)

Angka segitiga di tabel sudah angka sesudah perbaikan. Foto di atas masih foto lama.

- **Cahaya**: `c.lamps` = lampu yang bolanya kelihatan (cahaya di tanah + pendar di udara). `c.glow` (baru) = cahaya dari lampu yang tidak kelihatan: hanya menerangi tanah dan dinding, tanpa pendar. Lampu yang digantung `lamp()` mencari sendiri tiang, dinding, atau atap terdekat (`gantung.ts`).
- **Batu, air terjun, lereng**: `patokan-alam.ts`. Gambar dan benda padatnya memakai bidang yang sama.
- **Tanda tinggi** supaya tempat kecil dikenali dari 150 m: `patokan-tanda.ts`.
- Watu Ngadeg dan Grojogan Nguping dibentuk ulang; batu yang dilihat = batu yang dipegang. Watu Ngadeg diberi lampu sorot.
- Jembatan Kembar: lebar bersih **7,4 m**, tinggi bersih 5,3 m. Jembatan Goyang: menara oranye melintasi lajurnya, lebar bersih 3,6 m.
- Tanda tinggi baru: Kelok Kabut (mercusuar), Kelokan Kethek, Tikungan Pitu, Mi Suwe, Punthuk Kabut, Tanjakan Kopling, Balkon Kulon, Jurang Mak Tratap, Punggung Dingin.
- Halaman petak yang ditinggikan sekarang padat untuk roda; aturannya di `selesai-batu.md`.

## Perbaikan ketiga (25 Desember)

Angka segitiga di tabel sudah angka baru. Gambar: [perbaikan](gambar/perbaikan-tiga-kawasan.jpg).

- **Grojogan Ondo** dibentuk ulang: tebing gelap dengan tangga batu yang dilewati air, loket di depan. **Kali Karet** punya sungai setinggi pinggang di antara dua tanggul, dan tangga ke bawah.
- **`tebing()` dan `undak()` di `patokan-alam.ts`**: yang dirasakan kaki sekarang mengikuti rumput dan batu yang digambar (selisih biasanya di bawah 0,3 m, di beberapa titik 0,5 m; dulu sampai beberapa meter). Ikut membaik: Grojogan Nguping, Watu Ngadeg, Taman Patungan, Gunung Resik. Kelompok titik jebakan di semua rancangan lama turun dari 30 ke 14; sisanya kecil, di punggung tebing yang curam.
- **Gua Tentara**: lorongnya lebih terang. **Hotel Ijo Royo**: hurufnya terbaca di malam hari. **Omah Rosok**: rak jajannya berdiri di lemari, tidak melayang. **Warung Ngadem**: papan kipasnya tidak tertutup lagi.
- Pinus dan araukaria satu gaya di semua kawasan (`pinusGunung`).

Untuk tim peta: tanah naik di belakang Grojogan Ondo, Gua Tentara dan Hotel Ijo Royo. Apel Terakhir: tapak `landmark`. Pintu di tengah; kalau digeser 30%, Balai Pandan, Pangkalan Prau Oren, Omah Jagung Gantung dan Taman Kembang Aksara terhalang.
