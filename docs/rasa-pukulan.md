# Rasa memukul, petasan, dan kendaraan dinas

**Kata user, 25 Des 2026 sekitar 00.27:** "tambahkan workflow buat feeling memukul soalnya kurang satisfiying sekarang, apalagi kalo kita mukul mobil atau sepeda berjejer harusnya sih bisa. bahkan gta 3 kita bisa mukul pintu sampe copot gitu gitu sih hal yang membuat menarik." "tambah senjata petasan, harusnya mekaniknya kalo gak kena orang gaakan dikerja polisi, dan ketika kena orang baru orang orang pada lari." "kabari pembuat peta naruh mobilnya yang nyambung misal polisi harusnya ada mobil polisi, ambulance harusnya ada ambulance dan semua bisa dinaiki."

## Yang ada sekarang (dicek di kode 25 Des 00.33)
- `Combat.dent()` (src/game/combat.ts) sudah tahu kapan pukulan kena kendaraan, menghitung angka penyok di `combat.dents`, lalu memanggil `onDent`. TIDAK ADA yang memasang `onDent` di main.ts. Jadi mukul mobil cuma bunyi "clang" dan kamera goyang .3.
- Tangan kosong menambah sekitar .012 per pukulan. Butuh lebih dari 80 pukulan, dan hasilnya tetap tidak kelihatan.
- `Rides.topple()` dan `Rides.domino()` sudah bisa merobohkan motor berjejer, tapi cuma dipanggil dari tabrakan, tidak pernah dari pukulan.
- `Dents.hit()` (dents.ts) dan `Bits` sudah bisa melekukkan bodi dan melempar serpihan. `cabin.ts` sudah bisa membuka pintu sopir (`split`, `hinge`), jadi potongan pintunya sudah ada.
- Hit-stop (jeda sekejap waktu kena) .022 sampai .075 detik. Goyang kamera .15 + shock x .6.

## 1. Memukul orang
Berat, jelas, dan cepat selesai. Bukan film silat.
- Ancang-ancang terbaca, tangan sampai tepat waktu kena, badan ikut berputar, lalu ada sisa gerak.
- Yang kena bereaksi sesuai arah dan kerasnya: kepala terlempar untuk pukulan lurus, badan melipat untuk pukulan ke perut, terhuyung dua langkah untuk pukulan ketiga, dan benar-benar terlempar untuk pukulan berat.
- Tiga pukulan berurutan terasa naik: ketiganya beda bunyi, beda goyang, dan yang ketiga paling mantap.
- Bunyi berlapis: tamparan kulit, bunyi berat di bawahnya, napas. Tiap pukulan sedikit beda, tidak pernah dua kali sama persis.
- Kamera menendang ke arah pukulan, bukan sekadar bergetar. Hormati pengaturan goyang kamera.
- Tombol terasa langsung: gerak dimulai di gambar pertama setelah ditekan. Pukulan berikutnya boleh ditekan lebih awal.
- Meleset juga ada rasanya: badan terbawa maju sedikit.
- Tidak ada darah berlebihan. Anak kecil tetap tidak bisa kena.

## 2. Memukul kendaraan (ini yang paling ditunggu user)
| Yang dipukul | Yang terjadi |
|---|---|
| Bodi mobil | Mobil goyang di pernya, penyok di titik yang kena, bunyi seng. Tangan kosong kelihatan penyok setelah 2 sampai 3 pukulan, pipa atau tongkat sekali pukul |
| Kaca | Retak dulu, lalu pecah berhamburan. Tongkat, pipa, dan kunci lebih cepat |
| Lampu dan spion | Lampu pecah dan mati. Spion copot dan menggantung atau jatuh |
| Pintu | Longgar, lalu terbuka menggantung, lalu COPOT dan jatuh ke jalan sebagai benda yang bisa ditendang atau ditabrak. Tangan kosong sekitar 6 sampai 8 pukulan, tendangan 4, senjata berat 3. Mobil tanpa pintu tetap bisa dinaiki dan sopirnya kelihatan |
| Kap mesin, bagasi, bumper | Terbuka atau copot juga kalau dipukul terus. Boleh setelah pintu beres |
| Motor | Satu tendangan atau dua pukulan sudah roboh. Yang berjejer roboh berurutan seperti domino, dengan jeda sekitar .12 detik per motor dan bunyi yang makin rame. Bisa dari kedua ujung dan dari tengah |
| Sepeda | Sama seperti motor tapi lebih enteng. Cek dulu apa sudah ada sepeda di dunia. Kalau belum ada, buat satu sepeda jengki dan satu deret parkir. "Sepeda" di Jawa Timur juga berarti motor, jadi motor berjejer yang utama |

- Alarm: mobil parkir yang dipukul berbunyi dan lampunya berkedip sebentar.
- Reaksi: pemiliknya keluar atau teriak, sopir di dalamnya kaget, tancap gas, atau turun marah. Warga menoleh dan komentar. Merusak barang orang itu gangguan kecil: polisi yang melihat langsung menegur atau mengejar tingkat satu, tidak lebih.
- Kerusakan ikut mobilnya: tetap ada waktu dinaiki, waktu ditinggal sebentar, dan hilang setelah Benerin (docs/BENGKEL.md, dibuat di bagian 2; sediakan satu fungsi `beres(ride)` untuk itu).
- Tabrakan juga boleh membuat pintu copot, dengan aturan yang sama.

## 3. Petasan
Senjata baru, satu jenis saja. Ini kejutan dan kenakalan, bukan bom.
- Dilempar. Tekan sebentar: lempar dekat. Tahan: sumbu menyala di tangan, garis lempar kelihatan, dilepas jadi terlempar lebih jauh. Ditahan kelamaan meledak di tangan sendiri (sakit sedikit dan malu).
- Meledak sekitar 1,6 detik setelah sumbu menyala: kilat, asap putih tipis, serpihan kertas merah, bunyi keras yang memantul, lalu telinga berdenging sebentar kalau dekat.
- **TIDAK kena orang: polisi TIDAK mengejar.** Tidak ada bintang, tidak dihitung kejahatan, walau meledak di depan polisi. Orang cuma kaget, menoleh, nutup kuping, ngomel, atau ketawa, lalu lanjut lagi. Tidak ada yang lari.
- **Kena orang (dalam sekitar 1,6 m, tidak terhalang tembok): baru jadi masalah.** Yang kena loncat dan jatuh, bajunya berasap, mukanya cemong. Orang di sekitar lari. Dihitung menyerang orang, jadi polisi datang dengan aturan yang sama seperti memukul.
- Anak kecil: tidak pernah kena. Kalau ada anak dalam 6 m dari tempat jatuhnya, petasannya melempem (cuma "pssst"). Anak nutup kuping dari jauh lalu tertawa.
- Tempat ibadah dan rumah sakit: tidak bisa dinyalakan, tokoh kita bilang "Jangan di sini."
- Mainan kecilnya: burung terbang, alarm mobil dan motor bunyi, motor yang sudah miring roboh, petasan di bawah mobil bikin mobilnya goyang. Tidak merusak mobil atau bangunan.
- Dijual di lapak dan warung tertentu, murah, isi 5. Bisa ditemukan juga. Dipakai di roda senjata, HUD, simpanan, dan panel admin seperti senjata lain. Gambar dan bungkusnya rancangan sendiri, tanpa merek asli.
- Permainannya tidak pernah menjelaskan cara membuat petasan.

## 4. Kendaraan dinas: mobil yang nyambung dengan tempatnya
Semua kendaraan ini bisa dinaiki, dicuri, ditabrak, dan dipukul seperti yang lain.
| Tempat | Yang parkir di situ |
|---|---|
| Kantor polisi (Polres, Polsek, pos) | Mobil Reksa dan motor Reksa. Pakai rancangan yang sudah ada di police.ts |
| Rumah sakit dan puskesmas | Ambulans. Rumah sakit dua atau tiga, puskesmas satu |
| Damkar | Mobil damkar kecil (truk). Kantornya belum ada di peta: titip satu di halaman balai kota sampai tim peta memberi tempat |
| Balai kota, balai desa, kantor dinas | Mobil dinas putih atau hitam berpelat merah, motor dinas |
| Terminal dan pangkalan | Angkot, minibus, ojek |
| Pasar | Pikap sayur, motor dengan keranjang |
| Hotel dan tempat wisata | Mobil keluarga, minibus tamu |
| Tempat sampah | Truk sampah kecil |
| Barak | Truk hijau polos, tanpa lambang asli. Mencurinya langsung tingkat dua |
- Kelakuan: lampu dan sirene ambulans, damkar, dan mobil Reksa bisa dinyalakan (tombol yang sama dengan klakson, ditahan). Lalu lintas menepi kalau sirene bunyi. Mencuri mobil Reksa lebih berat daripada mencuri mobil biasa.
- Nama dan lambang rancangan sendiri, tidak ada lambang instansi atau merek asli.
- Tempat parkir dibaca dari kavling: kunci `parkirDinas` di titik landmark `peta.json` (dari tim peta), atau kalau belum ada, dicari sendiri di halaman depan kavling. Kendaraan tidak boleh menutup pintu, jalan masuk, atau berdiri di aspal.
- Kendaraan hanya dibuat dekat pemain dan tidak pernah muncul atau hilang di depan mata.

## Yang langsung ditolak
- Pukulan yang kena tapi tidak ada akibat yang kelihatan
- Pintu yang hilang begitu saja, pintu yang melayang, atau kaca yang pecah lalu utuh lagi
- Motor roboh serentak seperti satu benda, atau menembus motor sebelahnya
- Polisi mengejar karena petasan yang tidak kena siapa-siapa
- Orang satu alun-alun lari karena petasan yang tidak kena siapa-siapa
- Gambar jadi lebih berat dari 1 milidetik di keadaan biasa
