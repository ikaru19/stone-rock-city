# Aturan pemilik rumah

**Keputusan user, 24 Des 2026, wajib:** peta tidak boleh sekadar ditabur. Tiap tempat dipikirkan secara detail dari sudut pandang "gimana kalau saya yang punya rumah di situ".

Aturan akses dan tanah kosong di docs/rasa-kota.md tetap berlaku. Untuk pagar, tembok, dan benda lain, baca ATURAN-BENDA.md. Berkas ini menambah cara berpikirnya. Angka di bawah adalah usulan Claude, boleh diubah user.

## 1. Mulai dari orangnya, bukan dari rumahnya
Tiap rumah punya kartu pendek di data peta sebelum digambar:

| Isi kartu | Contoh |
|---|---|
| Siapa yang tinggal | Bu Tin, 54, bikin tempe, tinggal dengan dua anak |
| Kenapa rumahnya di sini | Tanah warisan, dekat saluran air |
| Berangkat ke mana, lewat mana | Pasar, jam 3 pagi, lewat gang ke jalan besar |
| Kendaraannya dan parkirnya | Satu motor, malam masuk teras |
| Bekas hidupnya yang kelihatan | Rak kedelai di samping, tumpukan kayu, asap subuh |

Kartu boleh dibuat dari pola per kawasan, tapi isinya harus cocok dengan kawasannya. Kampung tempe tidak berisi pegawai semua.

## 2. Pertanyaan saya sebagai pemilik rumah
Kalau ada satu saja yang jawabannya "tidak bisa", rumahnya belum boleh berdiri.

**Pulang dan pergi**
1. Motor saya bisa sampai depan pintu dari jalan besar tanpa lewat tanah orang?
2. Bisa putar balik, atau setidaknya keluar dari ujung yang lain?
3. Kalau berpapasan dengan motor lain, ada tempat minggir?
4. Malam hari motornya ditaruh di mana?
5. Kalau hujan atau malam, jalannya masih aman? Ada lampu, tangganya tidak curam?

**Barang dan tamu**
6. Kulkas atau kasur bisa masuk? Mobil pikap berhenti di mana?
7. Tamu parkir di mana? Kalau saya hajatan, tendanya di mana?
8. Galon, gas, dan paket diantar lewat mana? Sampah diambil di mana?

**Air, matahari, dan tetangga**
9. Air hujan dari atap dan halaman mengalir ke mana? Tidak boleh ke rumah tetangga.
10. Air bersih dari mana: sumur, tandon, atau pipa?
11. Jemuran saya kena matahari?
12. Jendela saya menghadap sesuatu, atau langsung tembok?
13. Lantainya lebih tinggi dari jalan? Kalau di lereng, ada tembok penahan?
14. Siapa tetangga kiri, kanan, dan belakang, dan batas tanahnya di mana?

**Hidup sehari-hari**
15. Warung paling dekat berapa langkah? Usul: paling jauh 200 m di daerah padat.
16. Anak saya jalan ke sekolah lewat mana, dan main di mana?
17. Tempat ibadah, pos ronda, dan jalan angkot terjangkau jalan kaki?

**Hari buruk**
18. Saya sakit malam hari: ambulans berhenti sejauh apa? Usul: paling jauh 100 m dari pintu di daerah padat.
19. Kebakaran: selang damkar sampai?
20. Keranda bisa lewat gangnya sampai ke jalan?

## 3. Tanah punya sejarah
Bangun kawasan sesuai urutan tumbuhnya, bukan sekaligus:
1. Mata air, sungai, atau jalan lama yang bikin orang datang
2. Rumah tua di pinggir jalan, kavlingnya lebar
3. Anak-anaknya bangun di belakang, jadi muncul gang
4. Tanah dijual sedikit-sedikit, jadi kavling makin sempit
5. Depan rumah jadi warung, lantai dua ditambah, kos-kosan muncul
6. Sisa tanah jadi kebun, kandang, parkiran, atau sengketa

Karena itu ukuran dan arah rumah boleh beda-beda, tapi tiap beda ada alasannya.

## 4. Yang langsung ditolak
- Rumah yang cuma bisa dicapai lewat rumput
- Pintu menghadap tembok, jurang, atau belakang rumah orang
- Rumah sama persis berderet, kecuali perumahan baru
- Rumah di jalur air, kecuali memang kampung pinggir sungai
- Tiang, pohon, kursi, atau pot di depan pintu, gerbang, atau jalur motor
- Tanah sisa yang tidak ada pemiliknya

## 5. Cara mengecek
**Pakai skrip, untuk semua rumah:** jalur motor dari pintu ke jalan besar, lebar bersih gang minimal 1,5 m, arah pintu, beda tinggi lantai dan jalan, jarak ke warung dan ke titik ambulans, serta sisa tanah tanpa fungsi. Yang gagal harus nol.

**Jadi pemiliknya, minimal 10 rumah acak per kawasan:** agent menjalani satu hari di dalam game. Bangun, buang sampah, belanja ke warung, berangkat kerja naik motor, pulang malam waktu hujan, lalu terima tamu. Dia menulis apa yang bikin repot. Rumahnya dipilih acak oleh skrip, bukan oleh pembuatnya.

**Pertanyaan terakhir:** "Kalau rumah ini dijual, ada yang mau beli? Kenapa?" Rumah jelek boleh, asal ada alasannya, misalnya murah karena dekat tempat sampah.

## 6. Supaya tetap ringan
Sebagian besar aturan ini soal letak, bukan jumlah benda. Letak yang benar tidak menambah beban gambar. Bekas hidup di depan rumah cukup satu sampai tiga benda, diambil dari kumpulan benda yang sama.

## 7. Rumah ibadah
Tandanya harus benar dan langsung terbaca dari jauh: ujung kubah langgar dan masjid berupa **bulan sabit**, salib hanya di gereja. Contoh langgar buatan 24 Des siang ujung kubahnya terbaca seperti salib dari kejauhan, jadi harus diganti sebelum masuk game.

