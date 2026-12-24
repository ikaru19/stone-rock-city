# Mekanik yang detail

**Kata user, 25 Des 2026 sekitar 00.45:** "iya itu tambahin, mekanik yang detail kek simple aja dulu misal reaksi orang orang ngeliat kita bawa pistol npc panik kurang natural sih menurut ku tapi 3 itu yang paling bagus sebenernya nomor 2. mekanik mekanik yang attention to detail"

Artinya: yang sederhana dulu, tapi detailnya kerasa. Dari tiga tambahan, **jual kendaraan curian yang paling bagus**. Urutannya:
1. Reaksi orang ke pistol (dikerjakan sesi utama)
2. Penadah: jual kendaraan curian (workflow cunramor-penadah)
3. Detail kecil di bawah
4. Kerja sampingan dan menyerang dari atas motor (sesudah pukulan dan mobil dinas jadi, karena memakai kode yang sama)

## 1. Reaksi orang ke pistol
**Yang salah sekarang (combat.ts, `scan` dan `panic`):** semua orang dalam 14 m bereaksi di hitungan yang sama, langsung lari atau angkat tangan. Tidak ada tahap sadar, tidak ada yang ragu, dan orang yang tidak lihat pistolnya tidak heran kenapa yang lain lari.

**Yang benar: lihat, cerna, baru bertindak.**
- **Sadar.** Harus kelihatan dan menghadap. Dekat cepat sadar (sekitar 0,4 detik), jauh lambat (sampai 1,6 detik). Kepalanya menoleh dulu, langkahnya melambat.
- **Pistol dipegang ke bawah.** Kebanyakan mundur pelan sambil terus melihat, lalu jalan cepat menjauh sambil menoleh. Yang penakut lari. Yang berani menegur. Ada yang mengira mainan. Penjual merunduk di balik lapaknya.
- **Pistol diangkat.** Yang di depan laras merunduk atau angkat tangan. Yang di samping lari.
- **Bunyi tembakan.** Kaget dan merunduk dulu, baru lari. Yang dekat bisa membeku. Yang jauh cuma berhenti dan nengok, ada yang mengira petasan. Tembakan kedua baru semua lari.
- **Menular.** Yang tidak lihat apa-apa ikut curiga waktu orang di dekatnya lari, seperti gelombang.
- **Reda pelan-pelan.** Pistol disimpan, orang tidak langsung biasa lagi. Mengintip dulu, lalu lanjut.
- Anak-anak tetap dijauhkan ke orang dewasa, tidak pernah jadi sasaran.

**Terpasang 25 Des dini hari** (combat.ts: `gunSeen`, `react`, `spread`, peran see, back, slip, duck). Diuji di Jalan Manut: dalam 5 detik reaksinya enam macam dan mulainya tidak bareng; sesudah tembakan orang merunduk dulu, baru lari; tenang lagi sekitar 30 detik. Belum: pengendara motor yang berhenti di depanmu masih cuek waktu pistol cuma dipegang.

## 2. Penadah: jual motor dan mobil curian
Bukan tombol jual. Orang yang kerjanya menilai barang.
- **Tempat:** halaman rongsokan di pinggir jalan yang bisa dimasuki mobil. Pagar seng, tumpukan pintu dan ban, satu anjing malas. Peta baru akan dipasang, jadi letaknya dibaca dari data dengan satu titik cadangan untuk peta sekarang.
- **Papan pesanan:** tiap hari tiga jenis yang dicari, ditulis kapur di papan. Contoh: "PIKAP. ANGKOT, JANGAN YANG BAU. MOTOR BEBEK." Yang dicari dibayar sekitar dua kali.
- **Menilai:** kamu masuk, berhenti, turun atau tetap duduk. Dia keliling kendaraannya, mengetuk bodi, melihat lampu, lalu menyebut cacat yang BENAR-BENAR ada: penyok di sisi mana, lampu mana yang mati, asap, pintu yang hilang. Tiap cacat memotong harga. Yang mulus dipuji setengah hati.
- **Tawar:** terima, tawar sekali (bisa naik, bisa dia tersinggung), atau pergi.
- **Setelah laku:** uangnya dihitung di tangan. Kendaraan didorong masuk ke balik pagar dan tidak pernah hilang di depan mata. **Besoknya kendaraan yang sama bisa terlihat di jalan, sudah ganti warna.**
- **Menolak:** waktu kamu masih dicari ("Jangan bawa polisi ke sini!"), mobil polisi, ambulans ("Dosanya nggak kuat, Mas"), dan mobilmu sendiri ("Lho, ini kan mobilmu?").
- **Pasar jenuh:** jual jenis yang sama terus, harganya turun, pulih beberapa hari.
- **Langganan:** makin sering jual barang bagus, makin percaya: harga naik sedikit, ada pesanan khusus. Lengkap sepuluh jenis berbeda dapat hadiah.
- **Pemilik asli** kadang mengenali motornya yang sudah dicat dan teriak.
- Harga masuk akal terhadap harga lain di game. Mencuri untuk dijual tidak boleh jadi cara kaya yang membosankan: satu perjalanan setara satu misi kecil.
- Semua tersimpan. Tidak ada merek asli.

## 3. Detail kecil yang murah tapi kerasa (cek dulu mana yang sudah ada)
- Juru parkir muncul waktu kamu mau pergi, padahal tadi tidak ada. Kasih dua ribu atau ditinggal, dia ingat.
- Hujan: orang lari berteduh, payung dibuka, motor menepi pakai jas hujan.
- Motor tanpa helm lewat depan polisi: ditegur.
- Uang jatuh dipungut orang. Ada yang mengembalikan, ada yang kabur.
- Klakson di gang: orang minggir sambil ngomel. Klakson pelan sekali: dibalas "Monggo".
- Pemilik motor lari mengejar dan melempar sandal.
- Warung ingat pesananmu yang terakhir.
- Senggol orang yang bawa jajan: jajannya jatuh, dia minta ganti.
- Mesin yang baru dimatikan berbunyi tik-tik. Knalpot berasap waktu pagi dingin.
- Kucing tidur di kap mobil yang baru parkir, lompat waktu kamu naik.
- Baju kotor habis jatuh ke got atau tanah, bersih lagi waktu hujan.
- Tetangga menyapa kalau kamu sering lewat gang yang sama.

### Cara membuatnya (25 Des 07.00, dua tim, satu workflow: cunramor-detail)
Aturan untuk semuanya: **terjadi di dunia, bukan di layar.** Tidak ada tombol baru, tidak ada pesan penjelasan. Orang menemukan sendiri lalu cerita ke temannya. Jarang tapi pas lebih bagus daripada sering. Tiap detail punya awal, tengah, akhir, dan berhenti rapi kalau dipotong (polisi, tembakan, pemain pergi). Tidak ada yang menghalangi jalan atau misi. Anak-anak tidak ikut dalam yang kasar. Yang sudah ada dipakai, bukan dibuat dua kali.

**Tim orang**
1. **Juru parkir.** Waktu kendaraan dititip di depan toko atau di deretan parkir, tidak ada siapa-siapa. Waktu kamu naik lagi, peluit bunyi dan dia sudah berdiri di belakang memberi aba-aba mundur ("Terus, terus, kiri dikit, yak!"). Dia datang jalan kaki dari balik sesuatu, tidak pernah muncul dari udara. Diam sebentar atau pelan di dekatnya = dua ribu dibayar. Langsung pergi = dia geleng, dan orang yang sama mengingatnya lain kali ("Yang kemarin belum, Mas."). Sudah bayar: lain kali motormu dijaga, kardus ditaruh di jok biar tidak panas.
2. **Uang jatuh.** Orang yang lewat melihat, berhenti, tengok kiri kanan. Sebagian mengambil lalu jalan cepat. Sebagian mengejarmu: "Mas, uangnya jatuh!" dan mengembalikan utuh. Kalau kamu mendekati yang kabur, dia pura-pura menelepon.
3. **Senggol jajan.** Sebagian orang memang membawa jajan (tusukan, gelas es, kresek). Ditabrak sambil lari: jatuh ke tanah dan tetap di situ sebentar. Dia lihat jajannya dulu, baru lihat kamu. Berhenti di dekatnya = ganti lima ribu dan dia beli lagi di gerobak yang sama. Pergi = diomeli.
4. **Warung ingat.** Penjual ingat pesanan terakhirmu dan menawarkannya duluan ("Rawon lagi, Mas? Nggak pakai kecambah, ya."). Berubah pesanan dikomentari. Tersimpan.
5. **Tetangga.** Lewat gang yang sama beberapa hari: mula-mula dilihat, lalu diangguki, lalu disapa. Pernah bikin ribut di gang itu: pintu ditutup.
6. **Pemilik motor.** Motornya kamu bawa di depan matanya: dia lari mengejar, dan kalau sudah tidak terkejar, sandalnya dilempar. Kena punggung cuma bunyi plak, tidak sakit. Dia pulang pakai sandal sebelah.

**Tim benda**
1. **Klakson.** Di gang: orang minggir ke tembok sambil ngomel, motor yang diparkir melintang digeser yang punya. Klakson pendek sekali waktu pelan: dibalas "Monggo". Klakson terus-terusan: ada yang keluar rumah.
2. **Mesin.** Baru dimatikan sesudah jalan jauh: bunyi tik-tik yang makin jarang, sekitar 20 detik. Pagi dingin: knalpot berasap tipis, napas orang juga.
3. **Kucing.** Tidur di kap mobil yang mesinnya masih hangat atau di jok motor yang kena matahari. Didekati: angkat kepala. Kamu naik atau mesinnya nyala: lompat turun, jalan dengan muka kesal. Tidak pernah terluka, tidak bisa dipukul atau ditabrak.
4. **Baju kotor.** Jatuh di tanah atau rumput, kecipratan genangan: ada bekasnya di jaket dan celana. Penjual melirik, ada yang komentar sekali. Bersih karena hujan, tidur, atau ganti hari.
5. **Hujan.** Yang jalan kaki lari ke emperan terdekat dan menunggu berjejer di sana, sebagian membuka payung, sebagian menutup kepala pakai kresek. Penjual menurunkan terpal. Hujan reda: yang di emperan keluar satu per satu sambil lihat langit.
6. **Pengendara dan pistol.** Motor atau mobil yang berhenti di dekatmu waktu kamu memegang pistol: lihat, lalu pura-pura tidak lihat, lalu jalan pelan-pelan, atau putar balik. Tidak lagi cuek.
7. **Helm.** Naik motor lewat depan petugas tanpa helm: dia menunjuk kepalanya sendiri dan geleng, paling banyak sekali sehari. Tidak ada denda, tidak ada tingkat.

## 4. Kerja sampingan dan menyerang dari atas motor (menyusul)
- **Ojek:** pakai motor apa saja plus jaket. Penumpang komentar soal caramu nyetir, dan itu menentukan bayarannya.
- **Ambulans, damkar, mobil Reksa:** naik kendaraannya, nyalakan sirene, dapat panggilan.
- **Dari motor:** tendang motor sebelah, pukul pakai pipa sambil jalan, tembak dari mobil, lempar petasan. Tidak ada yang mengenai anak-anak.
