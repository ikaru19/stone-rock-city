# Arah game Steenberg

Game orisinal. Kota Batu jadi sumber rasa dan cerita, bukan contekan yang harus cocok.

## Keputusan user
- Desain karakter di cast.html disetujui. Semua orang di game memakai gaya itu.
- Nama game: **CunRaMor**. Nama kotanya tetap Steenberg.
- Targetnya paket dasar game kriminal dunia terbuka yang lengkap dan mateng. Daftar fiturnya di bawah.
- Intinya: rasa main game kriminal awal 2000-an, dengan warna modern yang cerah dan hangat. Isi, peta, dan tokohnya orisinal.
- Prioritas: performa dan mekanik dulu. Setelah itu peta tanpa lubang dan tanpa hal yang tidak masuk akal.
- Yang utama: cerita, mekanik, dan rasa imersif. Detail gedung tidak dikejar lagi. (Alun-alun pernah diminta tetap detail.)
- Cerita: preman lama (OG), gangster, narkoba, dan politik, dengan pendekatan satir tentang kehidupan Indonesia.
- Warna kota yang cerah dan imut dipertahankan sebagai kontras dengan ceritanya. (Usul Claude: warna cerah adalah topeng kotanya. Belum dikonfirmasi.)
- Makanan memengaruhi tenaga dan badan. Warung legend jadi tempat penting.
- Ukuran dunia: 10 x 10 km, dikerjakan nanti. Mekanik didahulukan.
- Game kriminal aksi. Semua motor dan mobil bisa dinaiki dan dicuri.
- Orang di dalam mobil kelihatan dari luar, dan mobilnya bisa direbut.
- Kendaraan parkir dihidupkan lewat QTE.
- Warga punya kegiatan: duduk, datang membeli, lalu pergi. Toko punya penjaga.
- Ada fisika: tabrakan kendaraan, orang jatuh, dan barang yang bisa kepental.
- Senjata: tangan kosong, senjata jarak dekat yang umum di Indonesia (pisau, tongkat baseball, dan sejenisnya), dan pistol. Tidak ada senjata api lain. Ditambah petasan (user, 25 Des 2026): tidak kena orang berarti polisi tidak mengejar, aturannya di docs/rasa-pukulan.md.
- Fokus sekarang mekanik. Pakai peta yang ada, detail kota dan pinggiran ditunda.
- Toko pakai satu template, bukan logika per toko. Warga yang memutuskan: butuh sesuatu, lihat ada toko yang menyediakan, beli ke kasir, lalu pergi.

## Rancangan otak warga (dikerjakan setelah arena selesai)
- Tiap tempat cuma data: apa yang disediakan, harga, jam buka, titik kasir, antre, dan duduk. Tidak ada kode khusus per toko.
- Tiap warga punya kebutuhan yang naik pelan: lapar, haus, dingin, capek, belanja, plus uang dan waktu luang.
- Tiap beberapa detik warga menilai tempat di sekitarnya: seberapa butuh, jarak, antrean, harga, ramai atau ribut. Yang paling cocok dipilih, kalau tidak ada ya lanjut jalan.
- Template yang sama dipakai untuk bangku, bengkel, musholla, dan tempat menunggu.
- Kondisi sekarang di life.ts: template toko sudah ada, tapi toko yang memanggil pembeli. Harus dibalik jadi warga yang memilih.
- Warga jauh dihitung kasar saja supaya ringan.
- Patokan waktu: Batu 2026.

## Usul Claude, belum dikonfirmasi user
- Nada satir gelap.
- Tokoh utama anak lokal yang pulang, bapaknya dulu salah satu OG.
- Lima kawasan: pusat kota (politik), pasar dan terminal (OG), lereng vila (gangster baru), kebun atas (jalur truk sayur), gerbang bawah (perumahan baru, barang masuk dan keluar).
- Tetap pakai three.js, tidak pindah engine. Fisika dibuat sendiri dulu karena kota sudah punya data tabrakan sendiri. Rapier jadi cadangan kalau hasilnya kurang.
- QTE dibuat abstrak (tekan saat jarum pas), bukan cara nyata menghidupkan kendaraan curian.
- Saksi berteriak, lalu warga dan polisi bereaksi.
- POC "antar titipan": motor, pilih jalan, dikejar, tenaga dan makan, akibat. Dinilai dengan main tiga kali.

## Pembagian dunia 10 x 10 km
- Kota padat sekitar 5 km2. Desa, kebun, dan vila sekitar 15 km2. Sisanya gunung dan hutan yang dibuat otomatis.
- Jarak pusat kota sekitar 70% dari asli. Kawasan lain dan hutan dipangkas lebih banyak.
- Peta dimuat per potongan di sekitar pemain. Yang jauh cuma bentuk kasar.
- Tes dulu dalam bentuk kasar: tanah, jalan utama, pohon. Kalau perjalanannya membosankan, dikecilkan sebelum diisi.

## Batas isi
- Tokoh, partai, geng, dan merek karangan. Bukan menyindir agama, suku, atau orang kecil.
- Narkoba ditunjukkan lewat uang dan korbannya, bukan cara membuatnya.
- Usul Claude: kekerasan tanpa darah berlebihan. Orang tumbang, menyerah, atau pingsan. Pistol langka, pelurunya sedikit, dan sekali bunyi satu kawasan panik.
- Usul Claude: anak kecil tidak ikut mekanik kriminal. Tidak bisa ditabrak, dilukai, atau ada di mobil yang direbut, dan tidak ikut mengejar. Kalau ada ribut, mereka lari ke orang dewasa.
- Usul Claude: anak kecil lebih banyak di taman bermain dan berjalan bareng orang tua, bukan sendirian di jalan.

## Area dev
Sudah dihapus 24 Des 2026 atas permintaan user.

## Paket dasar CunRaMor
Yang sudah dikerjakan tim lain: jalan, lari, lompat, motor, mobil, curi kendaraan, QTE, reaksi warga, toko, senjata, fisika, siang malam, hujan, peta kecil.

Yang dikerjakan tim inti:
- **Nyawa dan tenaga:** berkurang, pulih lewat makan dan istirahat, tumbang lalu bangun di rumah sakit, ditangkap lalu keluar dari pos polisi.
- **HUD:** nyawa, tenaga, uang, tingkat buronan, senjata di tangan, peluru, ganti senjata, tujuan misi.
- **Polisi:** patroli, mengejar jalan kaki dan naik kendaraan, bisa kehilangan jejak.
- **Menu:** layar judul, jeda, peta besar, pengaturan grafis, suara, dan tombol.
- **Simpan dan lanjut:** otomatis dan di titik aman.
- **Sistem misi:** misi ditulis sebagai data, dengan penanda, tujuan, dialog, gagal, dan ulang. Ini yang membuat cerita bisa langsung ditulis.
- **Benda ambil:** uang, makanan, senjata, peluru.

Tidak masuk paket dasar: main bareng, pesawat, renang, renovasi rumah, radio penuh.

## Daftar karakter
Gayanya sudah disetujui user, tapi enam contoh terlalu sedikit. Target: 40 tipe. Tiap tipe diacak lagi badan, wajah, rambut, umur, dan bajunya. Ukuran lolos: 60 orang di satu jalan, tidak ada yang kembar berdekatan. Daftar ini usul Claude, user boleh mengubahnya.

- **Jalanan:** ojek online, sopir angkot, juru parkir, pengamen, tukang becak, kurir paket
- **Pasar dan toko:** ibu pasar, penjual bakso, penjaga warung, penjual jagung bakar, pegawai minimarket, petani apel, penjual bunga
- **Warga:** anak tongkrongan, ibu rumah tangga, bapak sarungan, nenek, kakek, anak kecil, anak SMA, mahasiswa, tukang bangunan, montir
- **Pendatang:** keluarga turis, rombongan pakai kaus seragam, pendaki, pasangan muda
- **Dunia hitam dan kuasa:** preman tua, anak buah, bandar yang rapi, calon pejabat, pengawal pejabat
- **Petugas:** polisi, kru ambulans, perawat, damkar, PNS, satpol PP, hansip, satpam

### Kerjaan petugas
User minta polisi, medis, damkar, dan PNS. Rincian di bawah ini usul Claude. Semua seragam, lambang, dan nama instansi rancangan sendiri.

- **Polisi:** patroli, mengejar, menangkap. Sudah dikerjakan tim inti.
- **Medis:** ambulans datang ke orang yang pingsan, menolong, lalu membawanya pergi. Pemain yang tumbang bangun di rumah sakit.
- **PNS:** apel pagi, kerja di kantor, makan siang ramai-ramai di warung, pulang sore. Punya hari dan jam sendiri. Kantornya belum ada di peta sekarang, jadi sementara pakai satu gedung yang ada. Kantor pemerintah dan pos damkar dibangun di peta besar.
- **Satpol PP dan hansip:** satpol PP menertibkan lapak liar dan pedagangnya bubar. Hansip ronda malam di kampung.
- **Damkar:** dipanggil untuk hal kecil seperti kucing di atap, ular di rumah, atau cincin yang tidak bisa dilepas. Kebakaran belum ada di paket dasar.

## Rasa tabrakan (keputusan user, 24 Des 2026)
Tabrakan harus luwes dan bertenaga, mobil NPC harus ikut terdorong, melintir, dan bereaksi. Rinciannya di docs/rasa-tabrakan.md.
Motor harus langsung belok begitu tombol ditekan, dan nabrak tembok tidak boleh nempel atau berhenti mati. Rinciannya di docs/rasa-motor.md.
Pagar pendek harus bisa dilompati, tembok sedang bisa dipanjat, dan pengejar juga bisa. Rinciannya di docs/rasa-lompat.md.

## Keputusan user, 24 Des 2026 siang
- **Ukuran selesai: setara game kriminal kota generasi awal 2000-an, bukan game modern beranggaran besar.** Lengkap, enak dimainkan, dan tidak ada bug parah sudah cukup. Jangan memoles tanpa ujung.
- Mekanik sejauh ini oke menurut user. Kalau ada yang aneh, dia yang akan bilang.
- User cukup dikabari lagi kalau sudah siap dibuatkan cerita. Kabar lain cuma yang penting.
- **Peta besar sekarang nomor satu.** Waktu dites, jelajah bebasnya kurang memuaskan karena kotanya kecil. Mekanik dirapikan sambil jalan.
- **Ucapan warga nanti pakai suara AI yang natural**, menggantikan balon tulisan. Dikerjakan nanti, setelah peta. Sekitar 280 kalimat, sebagian logat Jawa Timur. Sebelum memilih: dengarkan contohnya, cek logat Jawa-nya, dan cek izin pakai untuk game yang dirilis. Dialog misi tetap ada teksnya, teks warga jadi pilihan di Pengaturan (saran Claude, belum dijawab user).
