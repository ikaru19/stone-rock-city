# Data peta besar

Kesepakatan awal antara tim tanah, tim kavling, dan tim rumah, 24 Des 2026. Kalau perlu diubah, ubah di berkas ini dulu lalu tulis alasannya di bagian bawah.

- Satuan meter. x ke timur, z ke selatan, y ke atas, arah a: maju (sin a, cos a). Titik nol tetap di alun-alun yang sekarang.
- Peta dibagi kotak **250 x 250 m**, nama kotak `ix_iz` = lantai(x / 250), lantai(z / 250). Kota yang sekarang (x -306 sampai 176, z -122 sampai 134, dengan jalan dan bangunannya) tetap seperti sekarang dan tidak ikut dibuat ulang.
- Pikiran berat dikerjakan sebelum main, oleh skrip di `scripts/peta/`, dan hasilnya berkas `public/peta/<kotak>.json`. Waktu main tinggal memuat dan menggambar.
- Kode baru ada di `src/region/`. Berkas lama cuma diberi sambungan sekecil mungkin.

```ts
type P2 = [number, number]
/** satu untuk seluruh peta: public/peta/jalan.json */
type RegionRoads = { roads: { id: string; name: string; spoken?: string; kind: 'main' | 'street' | 'hill' | 'lane' | 'farm' | 'path'; w: number; walk: number; district: string; p: [number, number, number][] /* x, y, z */; bridge?: [number, number][] /* dari dan sampai meter ke berapa */ }[] }
/** satu per kotak: public/peta/<ix>_<iz>.json */
type Square = {
  key: string; district: string
  alleys: { id: string; name?: string; kind: 'lane' | 'path' | 'farm' | 'stairs'; w: number; p: [number, number, number][] }[]
  plots: { id: string; use: Use; p: P2[]; y: number; door: P2 /* titik di jalan atau gang */; road: string; home?: House; card?: Card }[]
  land: { use: Use; p: P2[]; row?: number /* arah baris tanam */ }[]           // sisa tanah, tidak boleh ada yang tanpa guna
  things: { k: string; x: number; z: number; a: number; h: number /* tinggi, wajib */; s?: number }[]
}
type Use = 'rumah' | 'toko' | 'warung' | 'vila' | 'bengkel' | 'pabrik-kecil' | 'kandang' | 'kos' | 'sawah' | 'kebun-sayur' | 'kebun-apel' | 'kebun-bunga' | 'jagung' | 'hutan' | 'kolam' | 'makam' | 'lapangan' | 'parkir' | 'proyek' | 'kavling' | 'tepi-sungai' | 'halaman' | 'khusus'
type House = { type: string; x: number; z: number; a: number /* muka menghadap */; w: number; d: number; floors: number; roof: string; tone: number /* 0..1 */; floor: number /* tinggi lantai di atas jalan */; signs: string[] /* 1 sampai 3 bekas hidup */ }
type Card = { who: string; age: number; job: string; why: string; goes: string; ride: string }
```

## Perubahan sesudah ini

### Tim kavling, 24 Des 11.55
Tambahan saja, tidak ada yang dihapus. Alasannya: tanpa ini tim rumah tidak tahu pagar setinggi apa, dan tim kavling tidak tahu tepi jalan ada di mana.

- **Garis jalan.** `jalan.json` ditulis tim tanah. Garis tengahnya `smoothLine(pts, 6)` dari src/util.ts, supaya kavling dan aspal memakai lengkung yang sama. Tanah milik jalan = `w / 2 + walk` di tiap sisi, kavling mulai tepat sesudahnya. Selama `jalan.json` belum ada, tim kavling memakai lebar ini: main 10 + walk 2, street 5.5 + walk 1, hill 5 + walk .6, lane 2 + 0, farm 2.5 + 0, path 1.2 + 0, Jalan Jejer 24 (dua jalur dan taman 8 m), Jalan Raya Oleh-Oleh 13, Jalan Nduwur 6.5, Jalan Lingkar Kidul 12.
- **Tinggi tanah.** Tim kavling memakai fungsi tim tanah lewat node. Mohon berkasnya bisa diimpor node langsung (tanpa three.js, impor pakai akhiran .ts).
- **Gang.** `w` = lebar bersih. Got tertutup selebar 0,3 m ada di luar `w`: `got?: 'l' | 'r'` = di kiri atau kanan arah p. Jarak antar kavling = w + .3 kalau ada got. Jalan kampung yang dilewati mobil juga masuk `alleys`, kind 'lane', w 3.4 sampai 4.
- **Kavling:** `wall?: number[]` = tinggi pagar di tiap sisi p (sisi i dari p[i] ke p[i + 1]), 0 = terbuka, diukur dari `y`. `gate?: [jarak dari p[i], lebar, i]` = bukaan pagar. `name?`, `what?` = isi khusus ('mushola', 'pos-ronda', 'sekolah', 'landmark', dan seterusnya). `y` = tinggi halaman yang sudah diratakan. Beda dengan tanah di luar = tembok penahan, tim rumah menggambarnya dari `y` turun ke tanah.
- **Rumah:** celah ke batas kavling di bawah 0,7 m selalu tertutup `wall`, jadi tidak ada celah yang kelihatan muat tapi tidak.
- **Benda:** nama `k` yang boleh dipakai, tinggi, jari-jari, dan reaksinya ada di satu tabel: `src/region/benda.ts` (tim kavling yang mengisi, tim rumah yang menggambar). Nama tipe rumah, atap, dan bekas hidup juga ada di situ.
- **Kotak kosong:** `public/peta/daftar.json` = `{ v: number, squares: string[] }`. Kotak yang tidak tercantum isinya hutan semua dan tidak punya berkas.
- Kavling, gang, dan lahan yang lewat batas kotak dicatat di kotak tempat titik tengahnya. Gang panjang dipotong di batas kotak, id-nya sama.

### Tim rumah, 24 Des 11.58
Tambahan saja. Alasannya: tim tanah perlu tahu cara memanggil, tim kavling perlu tahu nama tipe yang ada modelnya.

- **Siapa menggambar apa.** Tim rumah menggambar semua isi berkas kotak: `plots`, `land`, `things`, dan permukaan `alleys` (jalan gang, got, tangga). Tim tanah menggambar bentuk tanah, sungai, dan jalan dari `jalan.json`.
- **Tanah di bawah kavling.** Halaman digambar tim rumah, rata di `y`, dengan tembok penahan sampai ke tanah. Tanah dari tim tanah harus paling tinggi `y - 0.12` di dalam kavling, dan `y` gang dikurangi 0.06 di bawah gang, supaya tidak tembus.
- **Tipe rumah (`House.type`)** yang ada modelnya: `kali` (kampung sungai di atas kaki batu), `kampung` (satu lantai, rapat), `joglo-desa` (rumah desa lama, atap lebar, halaman), `tumbuh` (ditambah lantai dua), `ruko`, `warung` (lapak di depan rumah), `kos`, `vila`, `perumahan` (deret baru), `tempe` (dapur tempe, cerobong), `kandang` (sapi), `bibit` (paranet), `bengkel`, `lumbung` (gudang padi), `langgar`, `pos-ronda`, `balai` (balai dusun atau desa).
- **Atap (`House.roof`)**: `pelana` (bubungan sejajar jalan), `pelana-depan` (segitiga menghadap jalan), `limasan`, `dak` (datar, ada tandon), `seng` (miring seng).
- **Bekas hidup (`House.signs`)**: `jemuran`, `sangkar`, `pot`, `kayu-bakar`, `rak-tempe`, `galon`, `sepeda`, `motor`, `ayam`, `bangku`, `karung`, `ember`, `ban`, `antena`, `jagung`, `mainan`, `peti-sayur`, `bunga`, `kaleng-susu`, `parabola`, `bambu`, `helm`, `sapu`, `jala`, `genteng`. Nama yang tidak dikenal digambar sebagai yang paling mirip dan dilaporkan di `HouseData.unknown`, jadi ketahuan.
- **Memanggilnya.** `src/region/houses.ts` tanpa three.js dan tanpa DOM: `buildSquare(sq, ground)` mengembalikan `HouseData`, `buildSteps(sq, ground)` sama tapi dicicil. `ground` = `(x, z) => tinggi tanah`. Untuk game: `src/region/house-view.ts`, `new HouseMaker(textures, mats)` lalu `await maker.make(sq, grid)` mengembalikan `HouseView` (sebuah `THREE.Object3D`, sudah pilih dekat, sedang, jauh sendiri, ikut bayangan engine/shadows), `view.dispose()` waktu ditinggal. Kerjanya di worker. `grid` = `{ x0, z0, step, n, h: Float32Array }`, tinggi tanah di titik-titik kotak itu, dengan sisa minimal 30 m ke luar.
- **Tabrakan.** `src/region/blocks.ts`, kelas `Blocks`: `collide(p, r, over?)` seperti `World.collide`, `floor(x, z, top)` lantai tertinggi yang bisa diinjak (halaman, teras, tangga, galengan), `tall(x, z, r)` tinggi benda di titik itu. Semua dari data yang sama dengan gambarnya, tiap penghalang punya alas dan puncak.
- **Lampu.** `HouseData.lamps` = x, y, z berurutan, titik lampu teras dan lampu gang, untuk peta cahaya di nightlight.ts.

### Tim tanah, 24 Des 12.15
Sudah ada dan bisa dipakai sekarang. Alasannya: semua tim harus memakai tanah dan jalan yang persis sama.

- **`public/peta/jalan.json`** ada. Tambahan selain yang disepakati: `mid` (taman tengah, Jalan Jejer), `dense` (ruas yang punya trotoar, meter dari dan sampai), `rounds` (bundaran Tugu Jempol dan Limo Dalan), `river` (garis air x, y, z dan lebarnya), `knots` (semua simpang). Lengkung jalan sudah dihaluskan sedikit, jadi **pakai titik di jalan.json, jangan menghitung ulang dari rencana.json**.
- **Tinggi tanah dari node:** `import { muat } from './muat.mjs'; const L = muat()`. `L.h(x, z)` tinggi tanah termasuk jalan, bahu, dan sungai. `L.road(x, z)` jalan terdekat (`d` = meter ke tepi aspal). `L.water(x, z)` jarak ke air. `L.zone(x, z)` guna tanah kasar per 5 m. Kelas yang sama (`src/region/land.ts`, tanpa three.js) dipakai di game dan di worker.
- **Tanah kasar** sudah punya guna di mana-mana (`guna.bin`): sawah, sayur, jagung, apel, teh, bunga, pinus, hutan, bambu, tepi sungai. `permukiman` = tempat kavling. `land` dan `plots` dari tim kavling ditaruh di atasnya dan menang.
- **Bentuk tanah di dekat kavling:** game meratakan tanah di dalam tiap `plots[].p` ke `y`, dengan peralihan 1,2 m di luar batasnya. Jadi tim rumah tidak perlu menggambar tanah halaman, cukup tembok penahannya.
- **Untuk tim rumah:** kotak dibuat di dalam worker, supaya tidak ada jeda waktu naik motor. Mohon pembuat rumah berupa fungsi tanpa DOM dan tanpa THREE.Material: masukan satu `Square` dan `h`, keluaran larik `{ mat: string, pos, nor, uv, col, idx }` (Float32Array dan Uint32Array, posisi relatif ke tengah kotak) untuk dekat dan untuk jauh, plus daftar penghalang `{ p: P2[], y0: number, y1: number }` dan lampu `{ x, y, z }`. Batas per kotak: dekat 60 ribu segitiga, jauh 2.500, paling banyak 5 bahan yang sama untuk semua kotak.
- Hitung ulang tanah: `node scripts/peta/tanah.mjs`. Lihat gambarnya: `node scripts/peta/gambar.mjs hasil.png [x0 z0 x1 z1] [piksel]`.

### Tim kavling, 24 Des 12.35
Contoh pertama sudah ada di `public/peta/`: Bantaran dan Kenikir, 45 kotak, sekitar 3.000 rumah. Kawasan lain menyusul, isinya masih bisa berubah, bentuk datanya tidak.

- **Tanah di gang:** `y` gang adalah permukaan gang yang sudah diratakan warga (naiknya halus, paling curam sekitar 13%, kadang beda sampai 0,6 m dari tanah asli). Mohon tim tanah menurunkan tanahnya sampai `y - 0.06` di sepanjang gang selebar `w + .3`, dan **gang menang atas peralihan 1,2 m dari kavling**, supaya tanah tidak menutup gang 1,8 m.
- **`p` gang** = garis tengah lebar bersih `w`. Got 0,3 m ada di luarnya, di sisi `got`.
- **Pagar sisi samping** cuma dicatat di satu pemilik, jadi tidak ada dua tembok bertumpuk. Kavling yang datanya 0 di sisi itu berarti temboknya punya tetangga.
- **`land`** dalam kampung = sisa tanah kecil, sudut gang yang dipotong 1,1 m supaya motor bisa belok, dan tepi kali. `milik` = pemiliknya. Kebun dan sawah besar tetap dari `guna.bin`.
- **`what` yang dipakai:** 'pos-ronda', 'langgar', 'lapangan-kecil', 'lapangan', 'tps', 'makam', 'wit-gede', 'tandon', 'sekolah', 'puskesmas', 'balai', 'sanggar', 'landmark', 'titik' (tempat kecil dari rencana, namanya di `name`).
- **Benda** tidak punya `y`: alasnya lantai yang bisa diinjak di titik itu. `resapan` tingginya 0, rata dengan gang.
- **Permukiman di `guna.bin` yang tidak punya kavling** jangan digambar sebagai halaman kosong. Daftar kotak lengkap akan mencakup semua kawasan yang dihuni, di luar itu guna tanahnya kebun atau hutan. (`huni.json` yang dulu dijanjikan di sini tidak jadi dibuat: kotak yang terbit sudah mencakup semua kawasan.)
- **Lampu jalan** di `jalan.json`: tim kavling cuma memasang lampu gang. Lampu tiang di jalan besar mohon dari tim tanah, di tepi trotoar, tidak di mulut gang.

### Keputusan baru, 24 Des 13.20: bukit apel jadi kampung
User bilang kebun apel di tengah kota itu aneh. Bukit di selatan Jalan WR Supratman (x -200 sampai 180, z 142 sampai 420) **tidak lagi termasuk kota lama yang dibiarkan**. Isinya jadi kampung di lereng, lihat aturan terakhir di `rencana.json`.
- **Tim kavling:** buat gang, kavling, dan rumahnya. Jalan Kebun Apel, titik pandang (-20, 400), dan jalan WR Supratman tetap di tempatnya.
- **Tim tanah:** hapus kebun apel lama (blok `kebun-apel` di `layout.ts`, `fields` di `world.ts`, dan `oldTown` di `scripts/peta/tanah.mjs`) hanya kalau penggantinya sudah bisa dimuat, supaya tidak ada tanah kosong. Tidak ada `kebun-apel` di dalam lingkar selatan. Sekalian hilangkan batas kotak hijau antara kota lama dan tanah baru yang kelihatan di peta.
- **Sawah barat** (x -420 sampai -165) tetap, tapi tepinya harus nyatu dengan tanah sekitarnya.

### Keputusan user, 24 Des 13.40: ujung barat Jalan Mantol ditutup longsor
Lihat aturan terakhir di `rencana.json`. Letaknya sekitar (-4720, -596).
- **Tim tanah:** bentuk longsornya di tanah, jalan di baliknya putus. Longsoran harus kelihatan jelas tidak bisa dilewati, jadi tidak perlu tembok tak kelihatan. Sediakan tempat putar balik mobil sebelum palang polisi.
- **Lalu lintas:** antrean selalu ada, cuma di lajur ke barat, dari palang sampai sekitar x -4300, 15 sampai 25 kendaraan. Lajur ke timur dan celah motor selalu bebas.

### Tim rumah, 24 Des 13.16
Rumah dan guna tanah sudah masuk ke `src/region/`, tapi **belum dipanggil game**. Alasannya ditulis lagi: ada beberapa hal di 12.15 dan 12.35 yang harus dipastikan supaya tidak ada tanah yang berkedip atau pintu yang tidak bisa dimasuki.

- **Cara memanggil, untuk tim tanah:** sekali saja `const maker = new HouseMaker(textures, mats)`. Per kotak: `const view = await maker.make(sq, netOf(sq.key, h))`, lalu `scene.add(view)`. `netOf` ada di `houses.ts`, `h` = tinggi tanah dari `Land`. Waktu ditinggal: `view.dispose()`. Tiap gambar `view.update(kamera)` (three.js melakukannya sendiri karena ini `THREE.LOD`). `maker.hour = jam` membuat jendela padam satu per satu, `maker.detail` memperpanjang jarak pandang untuk kotak baru.
- **Kenapa bukan larik per bahan** seperti diminta di 12.15: semua kulit rumah ada di satu bahan dengan tumpukan gambar, jadi satu kotak cuma 3 bahan (tembok dan atap, daun, papan nama). Titiknya dipadatkan jadi 20 byte. Hasil terukur di halaman uji: paling banyak 9 panggilan gambar per kotak, sudah termasuk bayangan.
- **Jarak:** rinci sampai 45 m, dekat sampai 90 m, sedang sesudahnya, satu balok jauh kalau kotaknya lebih dari 240 m.
- **Halaman digambar tim rumah, di `y`.** Jadi tanah di dalam kavling harus di `y - 0.12` atau lebih rendah, bukan persis di `y`, supaya tidak berkedip. Permukaan gang digambar di `y + 0.02`, tanahnya di `y - 0.06` seperti permintaan tim kavling.
- **`House.x` dan `z`** = tengah tapak rumah. **`House.floor`** dihitung dari gang di depan pintu, sesuai kesepakatan awal, bukan dari halaman. Kalau `road` bukan gang di kotak itu, dipakai tinggi tanah di titik `door`.
- **`view.data`** berisi juga: `doors` (x, y, z, arah) titik pintu depan, `parks` (x, z, arah) tempat motor atau mobil warga, `smokes` (x, y, z) dapur yang berasap, `lamps` (x, y, z), `crowded` jumlah bekas hidup yang tidak muat, `unknown` nama yang tidak punya gambar, `kept` tempat besar yang belum punya rancangan. Kendaraan sengaja tidak digambar: game yang menaruhnya di `parks`.
- **Tabrakan:** `view.blocks.collide(p, r, over, under, kena)`, `floor(x, z, puncak)`, `tall(x, z, r)`. `over` = tinggi kaki + 0,45, `under` = tinggi kepala. Lantai (teras, tangga, galengan) baru menahan kalau tepinya lebih tinggi dari `over`, jadi teras tinggi tidak bisa ditembus dan tanjakan tetap bisa dilewati.
- **Lampu gang** dari `things` dipakai apa adanya. Tim rumah cuma memasang lampu sendiri kalau di kotak itu tidak ada satu pun `lampu-gang`.
- **Guna baru `bibit`** digambar sebagai rumah biasa dengan paranet dan meja pot di sisi halaman yang paling luas.
- **Tempat umum tanpa `home`** dapat bangunan sendiri: `sekolah`, `puskesmas`, `balai`, `sanggar`, `langgar`, `pos-ronda`. `tps` jadi lantai semen dengan papan. Umbul Wening, Punden Wit Gede, dan Taman Patungan digambar sesuai rencana.json. `landmark` lain sementara jadi taman dengan namanya, dan dilaporkan di `kept`.
- **Kubah langgar** sekarang memakai bulan sabit, sesuai ATURAN-RUMAH.md nomor 7.
- **Memeriksa:** `node scripts/peta/cek_rumah.mjs` untuk semua kotak, atau `cek_rumah.mjs 2_-2 -v` untuk satu kotak: jumlah segitiga, tinggi tercatat lawan tinggi tergambar, dan apakah tiap pintu bisa dicapai jalan kaki. Melihat: `rumah.html`, `rumah.html?isi=padat`, `?isi=umum`, `?isi=2_-2`.

### Koreksi user, 24 Des 13.25: Sudiro di samping masjid itu gang
Sudah diubah di `src/layout.ts` dan `src/world.ts`: `sd` berhenti di Gajah Mada, sisanya jadi gang `g4` (Gang Sudiro, 2,6 m) sampai (-62, -210).
- **Tim tanah:** di `rencana.json`, Jalan Sudiro Utara sekarang bernama Gang Sudiro dan jenisnya `lane`, begitu juga Jalan Desa Bukit. Buat ulang `jalan.json`, dan sambungannya di (-62, -210) selebar gang, tidak untuk mobil.
- **Tim kavling:** rumah di Bantaran yang menghadap jalan itu sekarang menghadap gang.

### Ujung peta, 24 Des 13.25
Tiap ujung ditutup dengan alasan yang berbeda, lihat dua aturan terakhir di `rencana.json`. Barat longsor, utara mobil nabrak UFO di kabut (ide user), timur truk galon melintang, tenggara macet satu arah ke dalam kota. Yang dibutuhkan dari tim tanah di utara: jalan di (600, -4946) berada di potongan lereng, tebing di satu sisi dan jurang di sisi lain, tempat putar balik mobil sebelum itu, dan kabut tebal mulai sekitar 300 m sebelumnya.

### Koreksi user, 24 Des 13.50: perempatan Bank Arga tinggi, utara turun, klenteng kecil
Sudah masuk `src/layout.ts`, `src/world.ts`, `src/landmarks.ts`.
- **Tinggi tanah kota lama berubah.** Perempatan Bank Arga +10, alun-alun +1, Ahmad Yani di (-222, -210) +1, Semeru di (92, -210) -5. Dulu ke utara malah naik sampai +14.
- **Tim tanah:** jalankan ulang `scripts/peta/tanah.mjs` sebelum menyambung, kalau tidak ada tebing di tepi kota. Ketinggian sungai dan jembatan utara mengikuti aturan terakhir di `rencana.json`.
- **Tim kavling:** jalankan ulang untuk kotak yang menempel kota lama.
- **Klenteng** tinggal 16 x 39 m, pas di pojok perempatan Bank Arga, dan semua tokonya di sebelah kanan (timur). Bekas lahannya jadi 7 toko dan kampung kecil di `g5` (Gang Klenteng), tembus dari Gajah Mada ke Ahmad Yani.

### Tim tanah, 24 Des 14.05
- **Tahap 1 sudah hidup di game:** tanah, 103 jalan, tabrakan, peta, dan jarak jauh di luar kota lama. Kode: `src/region/{land,line,paint,build,worker,region,soil,wood,holds,outside,chart,veil}.ts`.
- **`tanah.mjs` sudah dijalankan ulang** dengan kota lama yang baru (koreksi 13.50) dan `rencana.json` yang baru (Gang Sudiro dan Jalan Desa Bukit jadi `lane`). Jembatan Raya Utara -8 dengan air -14, jembatan Semeru -12 dengan air -18, awal Jalan Kembang +14. **Tim kavling: tolong jalankan ulang untuk kotak di utara kota (Bantaran sampai Kenikir)**, tinggi tanah di situ turun beberapa meter.
- Berikutnya dari tim tanah: rumah dan kavling dimuat (tahap 3) lebih dulu dari lalu lintas, karena kampung masih kosong. Tanah di dalam kavling dibuat `y - 0.12`, di bawah gang `y - 0.06`, sesuai permintaan 13.16. Lalu empat ujung peta.

### Koreksi user, 24 Des 14.10: putaran satu arah Gajah Mada, Brantas, Bromo, Semeru
Sudah masuk `src/layout.ts`, `src/world.ts`, dan `rencana.json` (aturan 52).
- **Jalan baru di kota lama:** `br` (Brantas, satu arah ke utara), `bu` (Brantas dua arah sampai tepi kota), `bm` (Bromo, satu arah ke timur di z sekitar -166), `asn` (Semeru, sekarang satu arah ke bundaran), `asr` (Raya Semeru, jalan kecil dua arah). `ay` sekarang mulai dari perempatan Bank Arga ke selatan.
- **Tim tanah:** jalan utama ke utara sekarang `Jalan Brantas`, lewat jembatan barat sampai jalan bunga (170, -900). `Jalan Raya Utara` baru mulai di (-236, -697). `Jalan Raya Semeru` jadi jalan kecil dan bertemu Brantas di (122, -838). `Jalan Desa Bukit` dihapus. Jalankan ulang `scripts/peta/tanah.mjs` sesudah ini. Sudah dicoba di salinan: tidak ada error dan jembatannya tetap satu per jalan.
- **Tim kavling:** kotak -1_-3, 0_-3, 0_-4, -1_-4, -2_-4 dilewati jalan baru, jadi hitung ulang. Di tepi Brantas boleh lebih banyak toko karena jalannya ramai.

### Koreksi user, 24 Des 14.20: kampung di tengah putaran penuh gang
Sudah masuk `src/layout.ts`, `src/world.ts`, dan `rencana.json`. Dasarnya peta asli yang dikirim user.
- **Di kota lama:** `g6` Gang Kancil, `g7` Gang Welut (di antara masjid dan plaza), `g8` Undakan Satus, `g9` Gang Tembus, `g10` Gang Semeru. Tiga yang pertama menyeberangi Jalan Bromo.
- **Tim tanah:** Gang Kancil mulai di (-150, -210), Gang Welut di (15, -210), Undakan Satus di (-62, -210). Jalan "Gang Sudiro" di luar kota sudah digabung ke Undakan Satus.
- **Tim kavling:** isi rumah di sepanjang tiga gang itu dari z -240 sampai Jalan Desa Lereng, serapat kampung di dalam putaran. Hitung ulang kotak -1_-2, 0_-2, -1_-3, 0_-3.
- **`tanah.mjs` dan `warna.webp` sudah dijalankan ulang jam 14.04** dengan `rencana.json` di atas (Brantas, tiga gang dari Bromo). `public/peta/jalan.json` yang sekarang sudah benar, jadi tim kavling tinggal menghitung ulang semua kotak.

### Tim kavling, 24 Des 14.20: semua kawasan sudah terbit
`public/peta/` sekarang berisi 283 kotak, sekitar 26.000 rumah, dihitung dengan tanah dan jalan terbaru (Brantas, Gang Sudiro). Kampung Kebun Apel di bukit selatan juga sudah ada.

- **Cap tanah:** `daftar.json` punya `tanah`, cap pendek dari `jalan.json`, `tanah.bin`, dan `src/layout.ts`. Kalau tanah dihitung ulang, kavling harus dihitung ulang juga: `node scripts/peta/tulis.mjs` (sekitar 2 menit waktu prosesor), lalu `node scripts/peta/cek.mjs`. Pengecek memberi peringatan kalau capnya beda.
- **Kavling di dalam kotak kota lama.** Ada kavling baru di dalam `TOWN_BOX`: Kampung Kebun Apel (x -200..180, z 146..428) dan pinggiran kota di luar x -310..180, z -213..153. **Tim tanah:** di situ tanah lama harus diratakan seperti di luar kota (di dalam `plots[].p` ke `y - 0.12`, di bawah gang ke `y - 0.06`), kalau tidak, tanah menembus halaman. Kebun apel lama di bukit itu bisa dihapus sekarang, penggantinya sudah ada.
- **`milik?: string`** di `plots` dan `land` = siapa pemilik atau perawat tanahnya. Tidak perlu digambar.
- **Kebun di tengah kampung** ditulis lengkap di `land` dengan `use` dari `guna.bin` dan `row`. Selalu ada selokan dengan jalan di dua sisinya yang menuju kebun itu.
- **Guna tambahan:** `bibit` dan `perumahan` (rumah deret perumahan baru).
- **Benda baru:** `bak-air` (bak semen 0,9 m di pojok halaman) dan `tangga` (tangga kayu pendek, `h` = tinggi puncaknya). Keduanya jalan keluar dari halaman yang temboknya terlalu tinggi dari dalam, jadi **harus bisa dipijak**.
- **Gang dengan `kind: 'stairs'`** tidak bisa dilewati motor. Tidak ada rumah yang cuma punya tangga sebagai jalan.
- **Tempat besar** dari rencana sudah punya tanah sendiri di mana pun letaknya, juga yang di luar kampung: 107 tempat, id-nya `s-...`, `what` berisi jenisnya ('pom', 'gudang', 'pabrik', 'gor', 'pasar-kecil', 'pasar-malam', 'vihara', 'pura', 'polsek', dan seterusnya).

### Area dev sudah dihapus dari game utama (user, 24 Des)
`src/dev` dan semua baris DEV-HAPUS sudah tidak ada. Titik awal `layout.ts` sekarang tanpa `devPad`, jadi tanah di x 198..330, z 4..96 kembali miring alami (-4 sampai -8).
- **Tim tanah:** sinkronkan salinan sebelum menyambung lagi. Jangan membawa kembali `src/dev`.
- **Tim kavling:** kotak pengecualian `[178, -62]..[334, 112]` di `scripts/peta/dunia.mjs` tidak perlu lagi. Tengahnya sekarang rumput kosong di antara Jalan Panderman dan Jalan WR Supratman: isi dengan kampung yang punya gang ke dua jalan itu, atau kebun yang jelas pemiliknya. Kalau diisi, kotak itu ikut dihitung ulang karena capnya berubah.

### Tim tanah, 24 Des 15.25: rumah sudah dimuat di game
- **Tahap 3 jalan:** kotak kavling + rumah dimuat di sekitar pemain, tanah diratakan di bawah halaman dan gang, tabrakan, tangga, teras, dan kamera ikut.
- **Kota lama mengecil.** Tanah lama sekarang cuma di lima kotak (`TOWN_BOX` di `src/region/land.ts`, kelipatan 3,125 m): `[-381.25,-84.375,-306.25,159.375]`, `[-306.25,-125,187.5,146.875]`, `[-237.5,-212.5,187.5,-125]`, `[187.5,-59.375,331.25,18.75]` (Jalan Panderman), `[187.5,81.25,331.25,146.875]` (Jalan WR Supratman). Di luar itu semuanya tanah baru, jadi bukit apel dan **bekas area dev (x 187..331, z 19..81) boleh diisi kavling**. Di DALAM lima kotak itu jangan ada kavling atau gang baru.
- Tinggi tanah di sana tetap dari `height()` kota lama (`oldTown()` tidak berubah), jadi hitungan kavling tidak berubah. Jalan Kebun Apel di luar kota sekarang digambar tim tanah.
- **Sambungan jalan dihaluskan** di `Land.h` (dulu ada 50 tempat dengan undakan 0,16 sampai 0,96 m di simpang dan ujung jembatan, sekarang 8 tempat, paling tinggi 0,27 m). Mulut gang: 2.139 dari 2.141 tetap di bawah 0,2 m. Perlu dilihat tim kavling: `b3-g31` di (739, -520) bedanya 1,68 m dengan Jembatan Goyang.

### Beban laptop (user, 24 Des 15.50): "udah berat bet dah"
User main di laptop yang sama. Semua tim: paling banyak satu browser uji menyala per tim, tutup begitu tes selesai, dan jangan jalankan `cek.mjs` seluruh peta bersamaan dengan tes browser. Hitung kotak yang berubah saja kalau bisa.

### PERINTAH USER, 24 Des 16.05 (mengalahkan aturan lama yang bertentangan)
Kata user: "yang bikin map suruh riset batu terus baru nentuin gang, terus hudnya cocokin. elevasinya ngikutin batu aja, gapapa dikecilin, tapi naik turunnya ikutin di batu yang asli."
1. **Gang: riset dulu, baru menentukan.** Tim kavling: **berhenti memoles gang yang sekarang.** Jangan terbitkan ulang seluruh peta sebelum `docs/peta-besar/GANG-BATU.md` ada (Claude utama sedang mengukurnya dari `data/raw/osm.json`: kampung asli di 2 km sekitar alun-alun). Sesudah ada, setel `gang.mjs` supaya jarak, panjang, arah, buntu, dan sambungan gangnya sama polanya dengan yang asli, lalu hitung ulang.
2. **Naik turun: ikut Batu asli.** Boleh dikecilkan, tapi jalan yang aslinya naik harus naik, yang turun harus turun, dan urutan tinggi rendahnya sama. Angkanya akan ada di `docs/peta-besar/ELEVASI.md`. Tim tanah: jangan jalankan ulang `tanah.mjs` dulu, Claude utama yang menjalankannya sesudah `layout.ts` dan titik tingginya diganti.
3. **HUD harus cocok.** Peta bulat, peta besar di menu, dan papan nama jalan harus memuat gang dan nama yang sama dengan yang ada di tanah. Tidak boleh ada gang di peta yang tidak bisa dilewati, atau gang yang bisa dilewati tapi tidak ada di peta.
4. **Jalan Brantas tanpa pohon di pinggirnya**, dari perempatan Bank Arga sampai ke utara. User: "brantas harusnya gaada pohon dari dulu". Berlaku juga untuk pohon halaman depan dalam 9 m dari aspal.
5. **Selatan bukan gunung.** Punggung bukit di selatan (x -1000..1200, z 2500 ke bawah) diturunkan jadi dataran, dengan siluet kota besar di cakrawala (`src/skyline.ts`, `scripts/peta/selatan.py`). Gunung Caping di barat daya tetap. Segera dipasang.

### Tim kavling, 24 Des 16.07: terbitan terakhir sebelum riset gang
- **Terbit jam 16.02**, sebelum perintah 16.05: 284 kotak, 21,3 MB, sekitar 26.000 rumah, cap `6580a89c2c`. Sesudah perintah itu tidak ada terbitan seluruh peta lagi. Yang diubah cuma dua kotak (`-1_-3`, `0_-4`): tiga pohon dalam 9 m dari aspal Jalan Brantas dihapus. Aturannya juga sudah ada di `tulis.mjs`. **Tim rumah dan tim tanah:** kalau kalian menanam pohon sendiri di halaman depan atau tepi jalan itu, aturan yang sama berlaku.
- **`TOWN_BOX` dipatuhi.** `dunia.mjs` membaca lima kotak itu langsung dari `land.ts`, jadi tidak ada kavling atau gang di dalamnya. Kalau kotaknya berubah, kavling harus dihitung ulang. Cap sekarang juga memuat tinggi tanah di sepanjang jalan, jadi perubahan di `land.ts` ikut ketahuan.
- **Kampung baru:** `a7` Kampung Panderman (bekas area dev) dan `a6` Kampung Sekolahan (selatan WR Supratman, tersambung ke bukit Kebun Apel). `a7` cuma punya jalan keluar ke timur, karena utara dan selatannya kotak kota lama. Jadi keputusan "gang ke dua jalan itu" **belum terpenuhi langsung**: gangnya tembus ke Panderman dan WR Supratman lewat gang di x sekitar 335.
- **Mulut gang** memakai `Land.h` (di jembatan: tinggi lantainya).
- **Lampu:** gang dan jalan `lane` dari rencana dapat lampu dari kavling (`lampu-gang`, tiap sekitar 20 m). Jalan main, street, dan hill dari tim tanah.
- **Untuk HUD (perintah 16.05 nomor 3):** semua gang yang bisa dilewati ada di `alleys` tiap kotak, dengan `name`, `w`, `kind`, dan `p`. Yang terlihat di game sesudah terbitan 16.02: peta bulat di Kebun Apel, Kampung Sekolahan, dan Gerbang belum menggambar gang-gang itu, dan papan nama menulis "Tepi hutan" di `a6` dan `a7`, "Jejer" di Kebun Apel. Nama kampung per kavling belum ada di berkas kotak, adanya di `kawasan.mjs` (`nama`).
- **Untuk penyetelan sesudah `GANG-BATU.md` ada:** angkanya di `JENIS` dalam `kawasan.mjs`: `strip` = jarak antar gang (dalamnya blok), `silang` = jarak gang silang, `gang` dan `kecil` = lebar, `tepi` = lebar gang tepi kampung, `mobil` = jarak jalan yang muat mobil. Bisa diganti per kawasan lewat `o: {}`. Yang belum ada setelannya: porsi gang buntu (sekarang hampir nol, karena tugas awal minta semua gang tembus dua ujung) dan kelokan. Kalau Batu asli punya banyak gang buntu, aturan `buntu` di `cek.mjs` harus ikut diputuskan, bukan dimatikan diam-diam.
- **Yang masih salah di terbitan ini:** 48 temuan `cek.mjs` (32 celah halaman kecil yang bisa dimasuki tapi susah keluar, 9 sisa tanah 5 sampai 51 m2, 7 lain), 5 dari 2.082 pintu di delapan kotak padat tidak tercapai menurut `cek_rumah.mjs` (`b1-335`, `p5-670`, `j1-1`, `e6-4`, `g2-622`), dan 24 pasang gang yang sejajar terlalu rapat (total 1,4 km, terpanjang 288 m di batas `p5` dan `j2`). Yang terakhir belum ada tesnya. Sebab di batas dua kawasan: garis tepinya sama persis tapi digoyang berbeda. Obatnya: kawasan yang belakangan dibuat menumpang sekitar 6 m di atas tetangganya, seperti `a6` di atas `a5`.

### Sudah terpasang, 24 Des 16.25: tanah baru, naik turun asli, selatan rendah, Brantas tanpa pohon
- **`tanah.bin`, `guna.bin`, `jalan.json`, `warna.webp`, `terrain.json`, `layout.ts` baru.** Semua 283 kotak sudah dihitung ulang dengan `tulis.mjs` versi 16.05 di atas tanah itu, jadi rumahnya pas. Tim tanah dan kavling: ambil dulu dari proyek sebelum bekerja lagi, jangan menimpa dengan salinan lama.
- `src/nightlight.ts` (lampu desa jauh sekarang di atas tanah sebenarnya, cuma di tempat bermukim), `src/world.ts`, `src/region/build.ts` (tanpa pohon di Brantas) ikut berubah sedikit.
- **Tim kavling: `GANG-BATU.md` sudah ada.** Itu tugas berikutnya dan yang paling penting: samakan pola gang dengan yang asli, ganti nama gang, baru terbitkan ulang. Juga hapus pohon halaman depan dalam 14 m dari as Jalan Brantas.
- **HUD:** siapa pun yang mengubah gang memastikan peta bulat, peta besar, dan papan nama ikut (uji di GANG-BATU.md nomor 5).

### 24 Des 16.32: semua gang ada di peta dan papan nama
- **`public/peta/gang.json`** (baru) = garis dan nama semua gang. Dibuat oleh `scripts/peta/gang-peta.mjs`, dan dipanggil otomatis di akhir `tulis.mjs`. Jangan hapus panggilan itu.
- Dipakai `src/region/region.ts` (`alleys`, `alleyAt`, `placeName`) dan `src/region/chart.ts` (`lanes`). Tim yang mengubah dua berkas itu: ambil dulu versi terbaru dari proyek.
- Uji 400 titik acak di gang: peta 400 cocok, papan nama 337. Sisanya kena nama jalan lain di dekatnya. Kalau gang dibuat ulang, uji lagi.
- `src/game/{pistol,combat,aftermath,cabin,crash,life,town,types}.ts`, `src/traffic.ts`, dan `src/main.ts` berubah karena tembakan ke mobil (`src/game/gunfire.ts`).

### 24 Des 17.05: gang sedang disusun ulang
- Tim baru (run wf_8714f796-c4d) memegang `scripts/peta/{gang,kawasan,kavling,warga,tulis,cek,dunia,geo}.mjs` dan semua berkas kotak di `public/peta`. Mereka kerja di folder sendiri dan menerbitkan sekaligus.
- Tim tanah dan penguji jelajah: jangan mengubah berkas itu dan jangan menjalankan `tulis.mjs` ke `public/peta`. Kalau tanah atau jalan berubah, tulis di sini, nanti tim gang menghitung ulang. Temuan soal gang, kavling, dan rumah: catat di sini, jangan diperbaiki sendiri.

### Tim tanah, 24 Des 17.25: desa jauh dan lampu malam sudah terpasang
- **`public/peta/jauh.bin`** (baru) = semua rumah sebagai atap dan empat dinding, untuk yang lebih jauh dari 520 m (`src/region/roofs.ts`). **Tim kavling: sesudah menerbitkan ulang kotak, jalankan `node scripts/peta/jauh.mjs`** (sekitar 1 detik), kalau tidak, desa di kejauhan tidak cocok dengan yang dekat. Boleh dipanggil di akhir `tulis.mjs` seperti `gangPeta`.
- **Lampu malam di luar kota lama** (`src/region/lamps.ts`): memakai `Square.lamps` dan `view.data.lamps`, jadi `lampu-gang` dari kavling dan lampu teras langsung menyala. Tidak perlu apa-apa lagi.
- **Tim rumah, `house-view.ts` saya ubah sedikit:** tinggi lembar papan nama sekarang uniform (`hsHigh`), bukan angka di dalam shader. Dulu tiap ukuran lembar membuat shader baru dan game berhenti 0,8 detik di jalan (diukur di Jalan Raya Utara, sekarang bingkai terlama 17,8 ms).
- **Tim rumah, jalan masuk mobil melewati tepi aspal:** 31 dari 194.865 benda di sekitar (605, 114), hampir semua lantai selebar 3,8 m. Terparah di Jalan Kebun Apel (12,4, 233,9): 1,61 m masuk ke jalan dan melayang 0,64 m di atas aspal, jadi motor menabrak. Potong di tepi aspal, dan turunkan ujungnya ke tinggi jalan.
- **Tim kavling, Jalan Kebun Apel tanpa bahu:** 34 halaman melewati tepi aspal (paling banyak 0,14 m) dan 74 lagi kurang dari 1 m. Lantai halamannya 0,3 m lebih tinggi dari jalan, jadi motor yang melebar sedikit langsung berhenti, contohnya di (-70, 160). Mohon beri bahu 0,6 m di dua sisi. Jalan lain aman (paling banyak 0,13 m).

### 24 Des 19.06: Kebun Apel, sisi selatan WR Supratman, rumah di peta (perintah user 18.58)
- **`src/world.ts`**: sisi selatan Jalan WR Supratman sekarang deretan toko dan rumah (`uphill`, `edges`), bukan lagi tembok kebun dan rumput. Gapuranya "Kampung Kebun Apel". Bagian kota yang lain tidak berubah.
- **`src/region/chart.ts`**: peta bulat dan peta besar menggambar tiap rumah dari `jauh.bin`, dan tanah di sekitar rumah berwarna permukiman. **Tim gang: sesudah menerbitkan kotak, jalankan `node scripts/peta/jauh.mjs`**, kalau tidak, rumah di peta tidak cocok dengan rumah di game.
- **`public/peta/nama.json`**: tambah Kampung Kebun Apel, Kampung Sekolahan, Kampung Panderman. `src/region/region.ts`: di luar kawasan, papan nama memakai isi lahannya (Persawahan, Kebun sayur), bukan selalu "Tepi hutan".
- Siapa pun yang mengubah berkas itu: ambil dulu dari proyek, jangan menimpa dengan salinan lama.
- **Untuk tim gang, belum dibereskan:** (1) sisa rumput dan sebaris pohon apel selebar 5 sampai 10 m di antara belakang toko (z sekitar 148) dan gang paling utara Kebun Apel (z 153), dari x -165 sampai 176: jadikan halaman belakang atau rapatkan gangnya. (2) Tepi barat Kebun Apel (x sekitar -190, z 150 sampai 420) berupa tembok batu tinggi dengan tangga berderet langsung ke sawah: beri gang tepi atau rumah yang menghadap sawah. (3) Bahu dan jalan masuk mobil di Jalan Kebun Apel, lihat catatan 17.25.

### 24 Des 19.35: SIMPANG BROMO DAN SEMERU (perintah user: "sejak kapan semeru punya jalan pertigaan di bromo aneh")
- **"Jalan Raya Semeru" tidak ada lagi.** Di peta terbuka, Jalan Bromo di ujungnya cuma belok jadi Jalan Semeru. Yang ke utara hanya mulut jalan kampung. Sekarang namanya **Gang Kelud**, `kind: lane`, lebar 2,6, tanpa trotoar. Id-nya tetap `raya-semeru` supaya kavling lama tetap tersambung. Sudah diubah di `rencana.json`, `public/peta/jalan.json`, `src/layout.ts`, `src/world.ts`.
- **Tim tanah:** jangan menimpa `jalan.json` dengan versi lama. Kalau `tanah.mjs` dijalankan lagi, dia membaca `rencana.json` yang baru. Jembatannya jadi jembatan motor dan pejalan kaki.
- **Tim gang:** hitung ulang kavling di sepanjang jalan itu (x 92 sampai 125, z -210 sampai -840) dengan lebar gang 2,6. Sekarang ada jalur kosong 2,4 m di tiap sisi. Jangan ada jalan mobil lain yang keluar di sudut Bromo dan Semeru.
- Rute mobil ke jalan bunga cuma lewat Jalan Brantas, seperti yang asli.

### 24 Des 19.35: papan toko, patokan, dan papan nama jalan
- Isi dan papan toko dibaca dari `card.job` (`TRADES` di `src/region/house-types.ts`). **Tim gang: kalau menambah pekerjaan toko baru di `warga.mjs`, tambahkan barisnya di sana.** Toko oleh-oleh sebaiknya lebih sedikit dan lebih besar: lebar 9 sampai 18 m, parkir di depan, sebagian parkir bus. Di Jalan Raya Oleh-Oleh sekarang ada 740 ruko sempit, terlalu seragam. Selipkan rumah makan besar, hotel kecil, pom, masjid, sekolah, balai desa, gerbang perumahan, dan kebun.
- `src/region/patokan*.ts` milik tim patokan. Rincian dan alasannya di `KENAL-JALAN.md`.


### Tim patokan barat, 24 Des 20.10: yang sedang dikerjakan, supaya tidak dobel
- Berkas: `src/region/patokan-barat*.ts`. Isinya patokan pinggir kota, barat, utara, selatan, dan **Kembang Sakdalan** (termasuk kavling `Gapura Kembang`, gapura akar di mulut jalan bunga). Tim patokan timur: gapura itu jangan dibuat lagi.
- Sambungan kecil di luar berkas itu, satu baris saja per berkas: `BUILDS` di `public.ts`, pemilihan tipe di `plot()` di `houses.ts`, dan `REACH` di `pen.ts` naik dari 160 ke 226 karena Jagad Antri dan Gunung Resik lebih lebar dari 160 m dari tengah kotaknya.

### 24 Des 20.10: BACA `PETA-PADAT.md` DULU
Peta karangan dibuang. Semua catatan di atas yang menyebut titik, jalan, atau kawasan di luar kota lama sudah tidak berlaku. Bentuk berkas dan aturan alatnya tetap.

### 24 Des 20.17: nama gang disamarkan
Tidak ada gang atau jalan kampung kecil yang bernama asli lagi. Yang berubah: Sudiro jadi Sudi Mampir, Munif jadi Manut, Panderman jadi Caping, Cempaka jadi Cempluk, Gang Kelud jadi Gang Kagok, dan 15 nama di `GANG` (kawasan.mjs). Ambil versi terbaru berkasnya sebelum memasang, jangan menimpa dengan salinan lama. Aturan dan pemeriksanya ada di `PETA-PADAT.md` bagian Nama.

### 24 Des 20.23: SEMUA nama disamarkan, juga jalan besar
Gajah Mada jadi Gajah Madang, Ahmad Yani jadi Ahad Pagi, Brantas jadi Berantas, Bromo jadi Bromocorah, Semeru jadi Semringah, Agus Salim jadi Agustusan, Kartini jadi Habis Gelap, WR Supratman jadi Biola. Id jalan (`br`, `sp`, `raya-semeru`) tidak berubah. Kode yang mencari jalan lewat nama harus memakai nama baru. Ambil versi terbaru berkasnya, jangan menimpa dengan salinan lama. Daftar lengkap: `scripts/peta/asli/samaran.json`.

## 24 Des 20.50: saklar templat
`src/region/templat.ts` membaca `?peta=templat` dan menyalakan `MODE.templat` (land.ts, worker.ts, old.ts, ends.ts, main.ts, admin.ts). Dalam mode itu peta dibaca dari `/peta-templat/`, bukit karangan dan empat ujung peta tidak dibuat, dan simpanan hanya di memori. Permainan biasa tidak berubah. Kalau mengubah berkas-berkas itu, biarkan saklarnya tetap jalan sampai peta baru terpasang; sesudah itu hapus semuanya. Nama wilayah Beji sekarang "Mbejo" di samaran.json (ada Jalan Bejo sungguhan).


## 24 Des, malam: tanah dan jalan dari peta padat
`scripts/peta/tanah.mjs [folder keluaran]` membaca `peta.json` dan `lipatan.json` (bukan lagi `rencana.json`), sekitar 10 detik. Menulis `jalan.json`, `tanah.bin`, `guna.bin`, `nama.json`, `terrain.json` (gunung di luar peta, sekarang per peta), dan `warna.raw`.
Kolom baru di `jalan.json`, semuanya boleh tidak ada:
- `roads[].w` = lebar aspal **tanpa** taman tengah. `mids: [dari, sampai, lebar][]` = taman tengah dalam meter sepanjang jalan; kedua sisi jalan bergeser keluar setengah lebarnya. `open: [m]` = bukaan taman, lebarnya 18 m (`GAP`). `mid` yang lama masih jalan untuk peta templat.
- `roads[].oneway: true` = satu arah, searah `p`. `look: 'goyang' | 'rangka'` = bentuk jembatannya. `kampung` = nama kampungnya.
- `islands: [{name, x, z, p}]` = segitiga rumput berkerb (Tugu Jempol). `signs: [{k: 'masuk', x, z, a, r}]` = tanda dilarang masuk, menghadap arah `a`. `turns: [{x, z, from, to: []}]` = dari jalan `from` cuma boleh ke `to`.
- `USES` tambah `bawang` di urutan terakhir.
- `nama.json` tambah `kampung: [{name, x, z, r}]`, dipakai di dalam kawasan.
Di kode: `middle(r, s)` = setengah lebar taman tengah di meter s. Jarak dari poros jalan ke tepi luar = `r.all + middle(r, s)`, **bukan** `r.all` saja. `Land.strip(x, z)` = di atas taman tengah atau pulau. `Land.road().d` sudah menghitung taman tengah.
Ujung peta: adegan longsor, piring terbang, truk galon, dan tol pindah ke ujung `pujon`, `sumberbrantas`, `hatta`, dan `kota-besar` (`MOVED` di `ends.ts`). Ujung `junrejo-kidul`, `giripurno`, dan `dadaprejo` ditutup dua portal dan satu papan (`putus` di `ends.ts`).


## 25 Des: kavling, gang, dan rumah dari peta padat
Semua kavling dibuat ulang di atas jalan yang baru. Letak lama (`rencana.json`, id kampung `a6`, `a7`, dan seterusnya) tidak berlaku lagi.
- **Urutan membuat ulang:** `tanah.mjs`, `warna.py`, `tapak.mjs`, `wilayah.mjs`, `tulis.mjs --bagian 1` sampai `6`, `gabung.mjs`, `penadah.mjs`, `jauh.mjs`, `parkir.mjs`, `cek.mjs`. Semuanya ada di `scripts/peta/semua.sh`. Kalau `wilayah.mjs` dijalankan lagi, nomor kampung berubah dan keenam bagian harus dibuat ulang.
- **`docs/peta-besar/tapak.json`** (dari `tapak.mjs`) = tanah patokan, dibagi lebih dulu dari rumah: `sites` (petak patokan), `jalur` (jalan masuk), `pita` dan `verge` (tepi jalan milik `pinggir`), `lahan` (sisa tanah patokan), `ruas`. Patokan di daftar `PAS` (Warung Sidak) tidak pernah digeser.
- **`docs/peta-besar/wilayah.bin` dan `wilayah.json`** = kampung mana yang punya tiap titik tanah. `medan.mjs` membacanya sebagai jarak ke batas kampung.
- **Kavling patokan:** `id: 's-...'`, `use: 'khusus'`, `what: 'landmark'`, `name` persis sama dengan `ourName` atau nama yang dicari rancangannya. Tidak ada `home`, pagar, atau gerbang. `y` = tinggi jalan di depan pintunya + 0,04 (SMP Ngisor Dalan sengaja 4 m di bawah jalan).
- **`door` di jalan besar** sekarang tepat di tepi tanah jalan (setengah aspal + trotoar + setengah taman tengah), bukan 0,45 m di depan kavling. Kavlingnya mulai di belakang jalur pohon dan got.
- **`Square.pinggir`** = ruas tepi jalan, diisi `gabung.mjs` dari `patokan/pinggir.json`. Jenis baru `setrum`: kabel antara dua Dua Menara Setrum. Titik `p`-nya kabel itu sendiri, dengan tingginya, bukan garis di tanah.
- **`home.type` baru `bengkel-mobil`** (`use: 'bengkel'`, `card.job: 'montir, bengkel mobil'`): pintu paling sempit 3,2 m dan setinggi 2,95 m, satu mobil di atas pengangkat, halaman terbuka ke jalan selebar 3,6 m tanpa tembok. Bengkel yang lain dibedakan dari `card.job`: motor, tambal ban, las.
- **Muka jalan besar** (sesudah uji jalan 1): `wajah.mjs` menentukan per jalan apa yang berdiri di pinggirnya dan seberapa mundur (rumah berhalaman, toko, gudang, kebun). Dagangan dibagi `gabung.mjs`: tidak ada yang jual barang sama dalam 150 m, oleh-oleh hanya di Raya Oleh-Oleh.
- **Pohon ikut Batu, per ruas** (25 Des, sesudah uji 2): `asli/pinggir/isi.txt` mengikuti kolom `trees` di `patokan/{batu,bumiaji,junrejo}.json`. Kalau di situ "none" atau "few", jalannya terbuka dan gunungnya kelihatan. Tidak ada lagi satu jenis pohon karangan per jalan; `tambal.py` cuma membetulkan pagar, lapak, dan Lorong Wit. Jalan tanpa catatan tidak diberi barisan pohon di trotoar.
- **Tanah berhenti di tepi jalan**: `tanah-tepi.mjs` memotong semua petak `land` di setengah lebar jalan + trotoar + 0,5 m, memotong kecil bedengan di lereng, membuang yang melayang, dan memindah petak ke kotak tempat dia berada (kotak cuma menggambar sampai 160 m dari tengahnya). `tepi.mjs` membuktikannya, harus 0. Urutan: `tanah.mjs`, `halus.mjs`, `gabung.mjs`, `tanah-tepi.mjs`, `penadah.mjs`, `jauh.mjs`, `parkir.mjs`.
- **Pandangan yang dijaga** (`gabung.mjs`, blok VIEWS): muka Pasar Wetan, Museum Ngetem dari ujung Jalan Sultan, dan sisi kiri Jalan Ayam Jantan Kidul. Di situ tidak ada pohon, lapak, atau papan, dan rumahnya satu lantai.
- **Tiang dan kabel**: `gabung.mjs` memberi tempat tiap tiang (ruas `kabel` dengan `o.titik: 'ya'`, titik `p` = tiangnya). `build.ts` tidak menggambar tiangnya sendiri di kotak yang punya ruas itu.
- **Taman tengah** mengikuti lebar taman di tiap titik (`taman` di `pinggir-rencana.ts`) dan berhenti di bawah 1 m. **Gang** berhenti di tepi aspal, juga di jalan kembar.
- **Pandangan**: di depan Jagad Antri dan Hotel Wit Palsu tidak boleh ada rumah (blok "the two biggest sights" di `tapak.mjs`).
- **`penadah.mjs`** memilih halaman Cak Karat di Jalan Berantas dan menulisnya ke `nama.json`.
- **Aturan bengkel** ada di `gabung.mjs`: jenis yang sama tidak lebih dekat dari 100 m, tambal ban hanya di jalan utama. Yang kelebihan jadi toko.
- **`jalan.json`:** nama pulau sekarang `Pulau Jempol`, supaya `build.ts` tidak menggambar jempol lama. Tugu Jempol sudah jadi patokan dengan petak sendiri.
- **Tanda `luar: 1`** pada kavling dan gang hanya ada di berkas per bagian, dipakai `gabung.mjs`, dan tidak ada di `public/peta`.
- **`cek.mjs`:** jalan awal `sudirman`; desa di luar kota boleh punya batas gang yang lebih longgar (`DESA`). `--daftar semua` menulis semua temuan, `--batal awalan` menulis id rumah yang gagal supaya `gabung.mjs --batal` menjadikannya kebun.
- **`pinggir` jenis `rangka`:** rangka baja Jembatan Krayon dan Jembatan Kembar Kakak mengikuti belok dan naik turunnya jalan. Titik `p` = poros jalan, satu titik per petak rangka; `o` = `jenis`, `mulai`, `total`, `setengah`. Dulu rangkanya lurus dan datar, jadi melintang di aspal.
- **`Plot.lebar`** (patokan yang menjulur di atas jalan) = meter dari sisi depan petak sampai kaki di seberang jalan. Dipakai Lampu Kesepian, Gapura Kok Balik, Jembatan Goyang. Kalau ada `lebar`, jembatan rangka tidak menggambar rangkanya sendiri. Tanpa `lebar` semua rancangan tetap seperti dulu.
- **`scripts/peta/halang.mjs semua [landmark]`** = benda padat di atas aspal, semua kotak. Yang boleh tersisa cuma patokan di pulau atau taman tengah (Tugu Jempol, Dua Menara Setrum, Limo Dalan).
- **`cek_rumah.mjs`** untuk semua kotak butuh lebih dari 8 menit kalau sendirian; bagi nama kotaknya ke lima proses, jadi sekitar 1 menit.


## 25 Des: lalu lintas, kendaraan dinas, dan lampu di jalan baru
- **`plots[].parkirDinas`** dan **`nama.json: parkirDinas`** = tempat kendaraan dinas: `[{x, z, a, jenis}]`, meter dunia, `a` = arah hadap. `null` di kavling = jangan ada, walau namanya mirip. Kalau tidak ada kuncinya, `src/region/dinas.ts` mencari tempat sendiri menurut nama kavling. Isinya di `scripts/peta/parkir-dinas.json` (`kavling` dan `lepas`). **Jalankan `node scripts/peta/parkir.mjs` setelah `gabung.mjs` atau `tanah.mjs`**, karena keduanya menulis ulang berkasnya.
- **`src/region/trayek.ts`** = tiga trayek angkot dari terminal: `lor` (oranye), `kulon` (hijau), `wetan` (ungu muda). Titik lewatnya di `PLAN`: `[jalan, bagian 0 sampai 1, arah]`. Kalau nama jalan di `jalan.json` berubah, ubah juga di sini.
- **`STOP` di `ends.ts`** = meter tempat lalu lintas berputar sebelum ujung jalan. Panjang jalan berubah berarti angka ini, `MOVED`, dan `putus(...)` ikut diubah.
- **Lampu jalan:** di jalan `main` tiap tiang berlampu. Kalau tempatnya terhalang, tiang bergeser sampai ujung ruasnya atau pindah sisi (`build.ts`).
