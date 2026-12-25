# Peta baru: jalan asli Batu, dipadatkan seperti kota di game GTA

Berlaku sejak 24 Des 2026, 20.10. **Mengalahkan `rencana.json` bagian jalan dan kawasan.** Peta karangan yang lama dibuang.

## Kata user
- "kotanya minimal bikin mirip kek batu ya jangan kek gini jujur kecewa saya dengan hasil yang sekarang mengenai map"
- "buat cara seperti bagaimana gta melakukan memadatkan area tapi terasa nyambung, ini map masih kecil 10x10 harusnya mudah. yang penting mereka bangun apa yang bikin gua terasa nyetir di batu. landmarknya banyakin gapapa, lu liat di batu apa aja yang menarik, 3 kecamatan aja" (Batu, Bumiaji, Junrejo)
- Ingatan user selalu menang atas riset.

- **"gambar peta padat sebenernya udah oke, gak mirip 100% gapapa, yang penting rasa" (24 Des 20.30, sesudah melihat `peta-jalan-asli.png`).** Artinya:
  - Bentuk jaringan di gambar itu disetujui. Jangan menunggu persetujuan lagi, langsung lanjut ke tanah dan jalan.
  - Yang dinilai RASA nyetir di Batu: urutan tempat, tanjakan, belokan khas, gunung di arah yang benar, isi pinggir jalan, ramai dan sepinya, patokannya. Bukan selisih meter atau sudut.
  - Boleh menggeser, memendekkan, atau membuang jalan kecil kalau hasilnya lebih enak dinaiki. Yang tetap: jalan besar ketemu jalan besar yang benar, dan tidak ada simpang karangan di jalan besar.
  - Pemeriksa hanya menolak kalau orang Batu jadi bingung atau rasanya hilang. Beda kecil dicatat saja, tidak diulang.
  - Waktu yang tersisa dipakai untuk isi: patokan, pinggir jalan, tanjakan, suasana.

## Kenapa yang lama gagal
Cuma pusat kota yang ikut jalan asli. Jalan di luarnya karangan. Lihat `peta-jalan-asli.png`: kiri karangan, kanan asli.

## Cara memadatkan
1. **Bentuk jaringan jalan tetap asli.** Urutan jalan, urutan simpang, arah belokan, satu arah, dan jalan mana ketemu jalan mana. Tidak ada simpang karangan di jalan besar.
2. **Panjangnya yang dipotong.** Tempat khas mendapat ukuran hampir asli (0,8 sampai 1). Ruas yang isinya itu-itu saja dipendekkan (0,3 sampai 0,5). Bumiaji utara (Selecta sampai Sumber Brantas dan Cangar) aslinya 15 km, jadi dipotong paling banyak.
3. **Kampung diwakili, bukan disalin.** Satu kampung jadi 3 sampai 8 blok yang punya semua ciri kampung itu, dengan pola gang dari `GANG-BATU.md`.
4. **Jarak disembunyikan.** Belokan, puncak tanjakan, jembatan, pohon besar, dan gedung menutup pandangan, jadi dua kawasan tidak kelihatan sekaligus dari jalan. Jangan ada ruas lurus lebih dari 400 m tanpa sesuatu di ujungnya.
5. **Pergantian kawasan jelas tapi tidak patah.** 100 sampai 150 m peralihan, dengan penanda: gapura desa, jembatan, tanjakan, ganti pohon, ganti isi pinggir jalan.
6. **Setiap 150 sampai 250 m di jalan besar ada sesuatu yang diingat** (8 sampai 12 detik naik motor), dan selalu ada satu patokan tinggi atau gunung yang kelihatan.
7. **Gunung di arah yang benar** dilihat dari jalan: Panderman, Arjuno-Welirang, dan yang lain (`kenal/gunung.md`).
8. Tetap rapat. Tidak ada tanah kosong tanpa alasan, dan tiap rumah punya jalan masuk (`ATURAN-RUMAH.md`, `ATURAN-BENDA.md`).
9. Tidak boleh terasa kecil: pusat kota ke tiap ujung 3 sampai 6 menit naik motor.

## Yang tetap
Pusat kota di `TOWN_BOX` (`src/region/land.ts`), putaran satu arah, bianglala, Bank Arga, klenteng, semua mekanik. Titik kota lama cocok dengan yang asli; pasangan titiknya ada di `scripts/peta/asli/lipat.py`.

## Gunung dan bukit karangan: HAPUS SEMUA (user, 24 Des 2026: "itu gunung deket alun alun bakal dihapus kan?" Jawabannya: ya)
- **Bukit Kebun Apel di selatan alun-alun dihapus.** Itu karangan: `natural()` di `src/layout.ts` menambah `46 * sm(138, 430, z)`. Diukur 24 Des: tanah kita 30 m di z 300, 41 sampai 51 m di z 350 sampai 400, 60 m di puncaknya. Aslinya 10 m di 300 m, 24 m di 600 m, 39 m di 1 km ke selatan, naik pelan tanpa puncak. Buang tambahan 46 m itu, juga `knoll` kalau tidak ada di data, dan ambil tinggi dari data ketinggian asli lewat pasangan titik yang sama. "Tinggi di kota lama tetap" hanya berlaku di utara Jalan Biola (dulu WR Supratman) dan di jalan itu sendiri.
- **Jalan Kebun Apel** (`kb` di layout.ts) juga karangan: cabut, bersama dinding batu, tangga, kebun, dan gardu pandangnya. Gantinya jalan dan kampung asli di antara Supratman dan Sultan Agung, dan terusan Agus Salim.
- Bukit palsu di timur laut (2700 sampai 3000, -1700) dan gunung palsu di timur-tenggara juga dihapus. Daftarnya di `kenal/gunung.md`.
- **Yang tetap karena memang ada:** Gunung Caping (Panderman) di barat daya, Gunung Kemul (Arjuno dan Welirang) di utara sampai timur laut, Bukit Ngalamun (Gunung Banyak) di barat, bukit bulat di dataran timur. Arah dan besarnya seperti dari kota yang asli.
- Uji sebelum dipasang: dari tengah alun-alun ke selatan, tanah paling tinggi 4 derajat di atas cakrawala (tanpa gunung yang memang ada). Kirim angkanya di laporan dan satu foto.

## Data dan alat
- `data/asli/*.json`: semua jalan, sungai, dan lahan asli (peta terbuka, ODbL, sudah disebut di layar). Bagian utara di atas lintang -7,82 belum diambil: ambil dari Overpass, kotak kecil-kecil, `out body geom`, nama program umum.
- `scripts/peta/asli/muat.py` membaca datanya. `lipat.py` memindahkan titik asli ke titik game dengan pasangan titik (tanpa lipatan, sudah dicek). **Memadatkan = menambah pasangan titik untuk tiap tempat khas.** `gambar.py` menggambar petanya.
- Riset yang sudah ada: `kenal/rute-utama.md`, `kenal/jalan-lain.md`, `kenal/gunung.md`, `riset.json`, `GANG-BATU.md`, `ELEVASI.md`.
- Pembuat kavling dan gang: `scripts/peta/{gang,kawasan,kavling,warga,tulis,cek}.mjs`. Versi terakhirnya sudah ada di proyek (20.03) tapi dibuat untuk jalan karangan. Folder kerja lama: `scratchpad/gang`, `scratchpad/land/copy` (empat ujung peta), `scratchpad/garis`, `scratchpad/timur`, `scratchpad/barat`, semuanya di `/private/tmp/claude-501/s/329762847992/`.

## Nama
**SEMUA nama disamarkan, juga jalan besar** (user 24 Des 2026: "namanya semua gangnya samarkan ya", lalu "samarkan aja semua"). Tidak ada nama asli jalan, gang, kampung, desa, sungai, atau gunung yang terbaca di game: papan, gapura, peta, halte, misi, obrolan warga.
- Daftar nama asli ke nama kita: `scripts/peta/asli/samaran.json`. **Pakai nama dari situ** supaya semua tim sama. Kalau belum ada, tambahkan dulu ke situ.
- Nama asli hanya boleh ada di kolom sumber (misalnya `asli` di peta.json), di `data/`, dan di `docs/`. Tidak di berkas yang dibaca game.
- Orang Batu harus masih bisa menebak: bunyinya dekat (Bromo jadi Bromocorah), atau hal yang lekat dengan tokohnya (WR Supratman jadi Biola, Pattimura jadi Seribuan). Pahlawan dan orang tidak dijadikan ejekan.
- Warga bernama Bu Kartini atau Pak Salim boleh, itu nama orang biasa.
- Pemeriksa: `python3 scripts/peta/asli/cek_nama.py [folder peta] [folder src]` harus menulis "0 nama sama persis, 0 kata terlarang" sebelum apa pun dipasang.
- Di gambar peta untuk user (`peta-padat.png`) tulis nama kita, dengan nama asli kecil di dalam kurung, supaya dia bisa mencocokkan.
**Tempat usaha, taman wisata, hotel, bank, dan kantor memakai nama karangan** dengan bentuk dan leluconnya sendiri. Tidak ada merek, logo, atau orang nyata. Tempat ibadah dihormati. Bencana dan kecelakaan nyata yang memakan korban tidak dipakai.

## Ujung peta (user)
Barat ke arah Pujon: longsor, polisi menutup jalan, selalu macet. Utara: mobil nabrak UFO, tidak pernah dijelaskan. Timur dan tenggara: truk galon melintang, macet satu arah ke dalam kota. Selatan: dataran rendah dengan siluet kota besar.

## Pembagian
- **Tim peta** (workflow `cunramor-peta-padat`): garis jalan, tanah, kavling, sambungan kota lama, uji nyetir.
- **Tim patokan** (workflow `cunramor-patokan`): bentuk semua tempat khas di `src/region/patokan*.ts`, daftarnya di `docs/peta-besar/patokan.json` (nama, inspirasi, titik asli, ukuran tapak, arah depan, terlihat dari mana). Tim peta membaca daftar itu untuk menaruh tapaknya.
- Browser uji: paling banyak dua untuk semua tim. `scratchpad/slot/slot.sh ambil <nama>` sebelum membuka, `lepas <nama>` sesudahnya.

## Selesai kalau
`cek_nama.py` lulus. Orang Batu diturunkan di jalan besar mana pun tanpa papan nama dan tahu itu di mana, dan rute oleh-oleh sampai jalan bunga terasa seperti nyetir di Batu.

## Templat yang sudah bisa dinaiki (24 Des 20.45)
User: "ini udah oke sebenernya jadi kalo mo bikin gapapa dibikin template dulu sambil gua ngerasain jalan di dalem nya". Alamatnya `http://localhost:5199/?peta=templat` (`&mulai=1` sampai `15` memilih titik mulai). **Dia sedang mencobanya: jangan mengubah `public/peta-templat/`, `src/region/templat.ts`, dan cabang `MODE.templat` tanpa perlu, dan jangan membuat halamannya rusak.**
- Pembuat: `python3 scripts/peta/asli/templat_data.py <mentah>` (2 detik) lalu `node scripts/peta/asli/templat.mjs <mentah> <keluar>` (30 detik). Isinya: jaringan asli skala 0,78 tanpa dipotong, tinggi asli tanpa bukit karangan, sungai asli, dua jalur jadi satu jalan, sambungan ke kota lama, gang asli, 85 ribu kavling sederhana, titik nama dari patokan/*.json.
- **Pakai lagi untuk peta yang sebenarnya**: `balik()` (titik game ke titik asli), sambungan ujung kota lama, `relax()` untuk tinggi jalan, lembar tanah terpakai 1 m, dan penempatan rumah. Yang belum: jarak dipadatkan, satu arah, bundaran, isi pinggir jalan khas, bentuk patokan, warga dengan cerita, empat ujung peta, dan pemeriksa `cek.mjs`.
- Sudah diuji: 117 km jalan besar tanpa patahan tinggi, rute oleh-oleh sampai jalan bunga 7.116 titik tanpa penghalang, muat dan kecepatan sama dengan peta lama.

## Catatan 24 Des 21.00
- Daftar tempat khas selesai: patokan/batu.json (73), bumiaji.json (66), junrejo.json (65). Nama tempatnya sudah disamarkan semua (13 nama dibetulkan). Kalau nama masih ikut nama asli, ganti sebelum dipakai di papan. Lebih banyak dari yang muat: utamakan `importance` 5 lalu 4.
- **Foto jalan hanya dilihat, tidak disimpan.** Alat browser diam-diam menyimpan tiap tangkapan layar di folder tool-results sesi. Sesudah melihat foto jalan, hapus tangkapanmu sendiri dengan nama persis. Yang lama sudah dihapus semua.
- "Bejo" sekarang "Mbejo" (ada Jalan Bejo sungguhan).


# Jalan yang masih harus dibetulkan (catatan 24 Des 22.45, dari pembanding ke-2)
Pembanding ke-2 memberi "good", jadi perbaikannya terlewat: `peta.json` dan `jalan.json` di salinan BELUM berisi ini. Kerjakan di peta.json, jalankan ulang tanah, lalu kavling di sekitarnya.
1. WAJIB. Jalan Lewat Sini Saja (`alternatif`) kehilangan mulutnya. Perpanjang dari (3493, 2401.6) ke simpang baru di Jalan Koperasi (`hatta`) dekat (3776, 2498.5), sekitar 300 m: ke timur hampir datar, belok ke tenggara lewat jembatan kecil, ketemu `hatta` hampir tegak lurus, 48 m sebelum Jembatan Buk Dowo. `k546` boleh menyambung ke situ.
2. WAJIB. Simpang Hadap Kanan di `hatta` (4101, 2447) harus simpang empat. Utara: jalan 7 m, arah sekitar 8 derajat, di sisi barat Barak Hadap Kanan, gerbangnya di situ. Selatan: 120 m, menyambung ujung `k139` di (4103, 2565).
3. Kecil. Jalan Truna Jaya sisi kiri (naik) meter 340 sampai 530: dua atau tiga mulut jalan dengan vila di belakangnya; sawah di depannya tetap.
4. Kecil. Simpang Papat Mlengkung (996, 2733): tambah jalan kampung 80 sampai 100 m ke selatan barat daya.
5. Kecil. Ujung Jalan Bu Guru (287, 883): jalan sempit lurus ke barat 200 sampai 250 m, sampai Museum Masuk Angin atau Jalan Lintang.
6. Kecil. Lampu Kesepian geser ke mulut `k35` (meter 1309 `kembang`); Simpang Sumber Wangi ke mulut aslinya (meter 47 `punten`).
7. Kecil. Jalan Gerilya sisi utara: mulut gang dekat meter 116, 191, dan 335.
8. WAJIB, sudah diputuskan. Jalan miring dari pojok tenggara alun-alun ke Jalan Pangeran (aslinya Diponegoro) DIBUKA, satu arah KELUAR kota, sekitar 240 m, kelas jalan utama. Asli (meter dari alun-alun): (204, 28) lalu (207, 42) sampai (334, 208), way 762767320 dan 1081112159. Di kota lama: dari pojok alun-alun dekat (84, 60) ke Jalan Pangeran (320, 104). Gang Kenangan boleh terpotong dan beberapa rumah lama di garisnya dibuang; sisa gang harus tetap punya jalan keluar.
9. WAJIB, ikut nomor 8. Jalan Biola (aslinya WR Supratman) SATU ARAH ke barat dari simpang Jalan Pangeran, seperti aslinya (way 143240062, 1301941673, 805223051). Yang masuk kota dari Jalan Pangeran dibelokkan ke kiri ke Biola, tidak bisa lurus ke alun-alun. Lampu, panah, rambu, lalu lintas, dan garis bantu ikut disesuaikan.
10. WAJIB, permintaan user 24 Des sekitar 23.40. Landmark baru `warung-sidak` (Warung Sidak), letaknya harus pas: sisi TIMUR Jalan Agustusan Ngisor (`agus-salim-ngisor`, meter 99, sisi kanan), tengah kavling (326.9, 785.5), 30 x 26 m, sisi depan 2 m dari aspal. Sudah ada di `peta.json` proyek dan di `patokan/batu.json`; salinan peta yang dibuat sebelum 23.53 belum punya. Ambil lagi `peta.json`, buat ulang `tapak.json` dan kavling di sekitarnya. Letaknya jangan digeser; kalau bentrok, yang lain yang pindah. Bentuknya di `src/region/patokan-batu-warung.ts` (daftar di `patokan.ts`, ukuran di `patokan-batu-ukuran.ts`). Kalau `padat.py` dijalankan lagi, cek titik ini masih sama. Tetangga selatan aslinya bangunan tinggi pucat lalu satu pohon trembesi tua yang sangat besar: bagus kalau ada.
Yang mengerjakan nomor 8 dan 9: tim sambungan kota lama (tahap Join), di salinan, lalu dites naik motor dan mobil dua kali.

## Kata user, 24 Des sekitar 23.00
"mirip aja kek batu intinya". Artinya: kalau ragu antara pilihan kita sendiri dan yang asli di Batu, pilih yang asli, juga di kota lama. Jangan tanya user untuk hal seperti itu. Yang dicari tetap rasa mirip, bukan hitungan meter. Ingatan user tetap menang atas riset. Nama tetap disamarkan.

## Terlalu banyak bengkel (diukur 24 Des 23.05, waktu user bertanya jumlahnya)
Salinan peta baru punya 654 bengkel dari 47.438 bangunan. Ijo Rejo 188 bengkel, satu tiap 21 bangunan, dan paling rapat 17 bengkel lain dalam 100 m dekat (2695, 3197). Kampung lain sekitar satu tiap 90, itu wajar. Batasi: Ijo Rejo ikut sekitar satu tiap 90, bengkel sejenis tidak lebih rapat dari 100 m kecuali sengaja (deretan las di satu jalan), tambal ban di jalan besar, las dan bengkel motor boleh di mulut gang. Periksa juga usaha lain di Ijo Rejo, mungkin salah hitung di jenis yang sama.
Bengkel akan bisa dipakai pemain dan dipisah dua jenis (user, docs/BENGKEL.md):
- Bengkel motor: yang sekarang ada, sisakan tempat berhenti satu motor di depannya.
- Bengkel mobil: jenis BARU, belum ada di data. Satu sampai tiga per kampung, di jalan yang muat mobil, pintu minimal 3 m lebar dan 2,6 m tinggi, dalam minimal 6 m, halaman satu mobil di depannya. Pakai jatah dari bengkel yang dikurangi di Ijo Rejo, jangan menambah jumlah total.

## Pesan dari tim landmark untuk tim peta (24 Des 23.31)
- Tinggi kavling landmark harus sama dengan tinggi jalan di depan pintunya. Sekarang gerbang Negeri Turu 0,58 m di atas jalan dan motor tertahan; Jagad Antri juga.
- Kavling yang diuruk lebih dari 0,4 m sekarang padat untuk motor (aturan tinggi di src/main.ts, src/world.ts, src/region/holds.ts, blocks.ts, homes.ts berubah 24 Des malam): ambil versi terbaru sebelum memasang, jangan menimpa dengan salinan lama.
- Kabel antara dua menara Dua Menara Setrum (jarak 412 m) digambar tim jalan.
- Kavling dengan nama yang tidak punya rancangan jadi halaman kosong (contoh Gudang Beku). Hitung sebelum memasang: tidak boleh ada landmark tanpa bentuk.
- Rancangan baru untuk 104 landmark sisa datang bertahap (run cunramor-landmark-sisa). Nama kavling harus persis sama dengan ourName.

### Pesan soal kamera (25 Des 00.18)
src/main.ts, src/engine/picture.ts, src/game/{talk,pistol,settings,menu}.ts berubah dan ada tiga berkas baru: src/engine/lens.ts, src/game/focus.ts (blur kamera), src/engine/glare.ts (silau matahari), permintaan user. Sebelum memasang peta, ambil versi proyek dari semua berkas ini, lalu pasang lagi hanya baris pemuatan peta milik tim peta. Jangan menimpa main.ts proyek dengan salinan lama. Setelah peta terpasang, periksa juga tiga kamera layar judul (SHOTS di src/game/menu.ts): kamera ketiga sekarang berdiri di belakang atap.

## Kendaraan yang nyambung dengan tempatnya (user, 25 Des 00.33)
Kata user: "kabari pembuat peta naruh mobilnya yang nyambung misal polisi harusnya ada mobil polisi, ambulance harusnya ada ambulance dan semua bisa dinaiki."
Bagi tugasnya:
- **Tim peta: tempat parkirnya.** Tiap titik landmark di bawah dapat kunci `parkirDinas` di `peta.json`: daftar `{"x":..,"z":..,"a":..,"jenis":".."}` dalam meter dunia, `a` arah hadap mobil. Taruh di halaman depan kavling, bukan di aspal, tidak menutup pintu atau jalan masuk, dan bisa keluar ke jalan tanpa mentok. Ukuran tempat: mobil 2,6 x 5,2 m, ambulans dan minibus 2,8 x 6 m, truk 3 x 7,5 m, motor 1 x 2,2 m.
- **Tim kendaraan** (workflow cunramor-pukulan) membuat modelnya dan menaruhnya di titik itu, semua bisa dinaiki. Kalau `parkirDinas` kosong, tempatnya dicari sendiri di halaman kavling.
Jenis per tempat:
- `reksa-mobil`, `reksa-motor`: polres-ngisor (3 mobil, 4 motor), polsek-junrejo (1, 2), pos polisi kota lama (1, 1).
- `ambulans`: rs-sabar (3), rs-lereng (3), puskesmas-dele (1), puskesmas-ngisor (1), dan puskesmas atau klinik lain (1).
- `damkar`: belum ada kantornya di peta. Beri tempat 2 truk. Kalau di Batu yang asli ada di sekitar balai kota, ikut yang asli; kalau tidak ketemu, halaman gedung-setuju.
- `dinas-mobil`, `dinas-motor`: gedung-setuju (4, 6), semua balai desa dan balai-pandan (1, 2).
- `angkot`, `minibus`: terminal-wetan (6, 3). `ojek`: limo-dalan, pos-jambu, terminal-wetan (3).
- `pikap-sayur`: pasar-wetan, pasar-sayur, pasar-sumuk, pasar-kembang-anyar (2 sampai 4).
- `minibus`: hotel dan tempat wisata besar (1 sampai 2). `truk-sampah`: gunung-resik (2). `truk-hijau`: barak-hadap-kanan (3).
Rancangan lengkap: docs/rasa-pukulan.md bagian 4.

## Jalan terasa kosong (user, 25 Des 00.42)
Kata user: "masih terasa kosong si terutama di jalan jalan bawah jarang pedestrian dan mobil spawn." Terukur dan benar, lihat docs/rasa-ramai.md: sebab, target, dan alat ukurnya. Untuk tim yang memasang lalu lintas dan pejalan kaki di peta baru:
- Ambil src/traffic.ts, src/region/streets.ts, src/region/walks.ts, src/game/settings.ts versi terbaru dari proyek sebelum memasang.
- Target di docs/rasa-ramai.md berlaku di peta baru, terutama jalan oleh-oleh, Junrejo, Beji, dan semua jalan bawah. Ukur dengan cara yang sama sebelum bilang selesai.
- Tiap jalan harus punya tempat orang muncul dengan wajar: teras, mulut gang, warung, halte, dan tempat parkir di pinggir jalan.

## Pesan tambahan dari tim landmark untuk tim peta (25 Des 03.15, semua bentuk sudah jadi)
- Semua landmark di peta.json sekarang punya bentuk sendiri, kecuali enam yang digambar kota lama (src/world.ts). Bentuk hanya muncul kalau petaknya `what: 'landmark'` dan namanya PERSIS. `node hitung.mjs` di scratchpad/contoh menghitung ulang; pemasangan peta harus berakhir dengan nol petak landmark tanpa bentuk.
- Nama persis: 'Balai Pandan' dan 'Balai Mawar' (bukan 'Balai Desa ...').
- Melintang di atas jalan (kind 'atas'): Gapura Tapel Wates Wetan (petak sekitar 3,5 m lebih lebar dari jalan), Gapura Mawar, Gapura Mlebu Alon-Alon.
- Deret, ulangi petak dengan nama sama: Alas Mantol (60x12, dua sisi), Wit Kaos Kaki (58x4), Wit Papan Pengumuman (30x3), Dalan Ciut (36x5), Deret Nuwun Sewu (48x10). Pasar Cilik: tembok 0, 60x11 tiap sisi jalan.
- Dua bagian, dua-duanya harus ada: Buk Tapel Wates dan Buk Tapel Wates Seberang (bahu berseberangan); Pagar Barak Ijo diulang dengan satu Pagar Barak Ijo Gerbang; Ladang Jagung Nanjak lalu Ladang Jagung Nanjak Terus; Simpang Papat Mlengkung dan tokonya di dua pojok.
- Warung Ngisor Nongko dan Warung Pemanasan harus jadi petak landmark, bukan warung biasa.
- Tugu Jempol: kalau petaknya dipasang, thumb() kasar di build.ts harus hilang, kalau tidak ada dua patung.
- Hotel Kastil Basah minimal 82 x 78 m. Toko Serba Hampir di pojok jalan, sisi bulat di kiri depan. Gang Warna Temu Mas butuh gang atau tanah kosong di belakangnya.
- Lebih bagus dengan tanah turun di belakangnya: Gardu Angin Gratis, Kafe Sapi Ngelamun, Pagar Belang, Wit Kaos Kaki, Warung Undak-Undakan.

## Pesan dari penadah dan kendaraan dinas untuk tim peta (25 Des 06.55, dua-duanya sudah terpasang di game)
- **Penadah Cak Karat** butuh satu landmark di `nama.json` dengan `"penadah": true`: x dan z = tengah halaman, boleh `a` (arah ke jalan), `w` 19 sampai 26, `d` 16,6 sampai 22. Taruh di pinggir jalan Berantas yang agak ke luar kota, tanah rata, mobil bisa masuk. Tanpa itu dipakai titik cadangan `CADANGAN` di `src/game/penadah-halaman.ts`, yang di peta baru bisa jatuh di tengah rumah orang.
- **Kendaraan dinas** dibaca dari `parkirDinas` per landmark; `node scripts/peta/dinas.mjs` membantu memindahkannya. Gerbang kantor polisi harus bisa dilewati mobil (sekarang ada undakan 60 cm). Ambulans menghadap keluar.
- Titik pos polisi untuk petugas yang keluar pintu ada di `main.ts` (`post: { x: 98.6, z: -84.8 }`). Kalau posnya pindah, titik ini ikut pindah.
- Berkas baru di game yang tidak boleh hilang waktu peta dipasang: `src/game/{smash,law,petasan,blows,fightsound,impact,sirene,penadah,penadah-halaman}.ts`, `src/dinas-*.ts`, `src/region/dinas.ts`. Untuk menggabung `main.ts` pakai `scripts/gabung_kata.py`.

## Tempat yang ditambah belakangan: RS Nuwun Sewu dan Polsek Bumi Adem

- Data: `scripts/peta/asli/tambah_tempat.mjs` menulis keduanya ke `peta.json` (langkah `tempat` di `padat.py`, sesudah `tambah`), juga `parkirDinas` untuk rumah sakit, puskesmas, dan polsek lain dari `parkir_tetap.json`. Tanahnya tetap (`PAS` di `tapak.mjs`), `pintu` = jalan masuk dalam meter dari tengah depan.
- Ke kotak yang sudah jadi: `scripts/peta/sisip.mjs`. Hanya kavling di bawah tapaknya yang hilang, sisanya jadi kebun, dan pagar pinggir jalan di depan pintu dibuka. Boleh dijalankan ulang.
- Tempat bangun sesudah pingsan atau ditangkap: `scripts/peta/bangun.mjs` menulis `bangun` ke `nama.json`. Tanpa kerb, bahu selebar `walk` dicat seperti aspal, jadi tempatnya di belakang bahu itu.
- Urutan: tapak, wilayah, tulis, gabung, penadah, sisip, jauh, parkir, dinas, bangun (sudah di `semua.sh`).
- Letak RS menurut OpenStreetMap; letak asli polsek tidak ditemukan di peta umum, jadi dipilih yang paling mungkin di jalan raya.
