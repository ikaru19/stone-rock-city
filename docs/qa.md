# Daftar cek QA Steenberg

Dijalankan setelah tim kota, arena, karakter, senjata, dan fisika selesai (keputusan user). Diulang singkat setelah semuanya disambung.

## Alur (keputusan user): QA, perbaikan, QA lagi, sampai matang
1. Lima tim selesai, lalu semua mekanik disambungkan ke kota.
2. Performa diukur sendirian supaya angkanya benar. Lalu tiga QA bermain seperti manusia: anak lokal naik motor, orang baru tanpa petunjuk, dan tukang rusuh. Mereka menulis catatan main, nilai seru, dan mau lanjut atau tidak.
3. Developer memperbaiki, urut: performa, mekanik, peta.
4. Ulang. Berhenti kalau lolos dua putaran berturut-turut dan ketiga pemain mau lanjut main.
5. Berhenti juga setelah 5 putaran, atau kalau tiga putaran tidak ada kemajuan, lalu lapor apa adanya.

## Arti "matang"
- **Performa:** rata-rata minimal 60 fps dan 1% terlambat minimal 45 fps, di 8 tempat, siang, malam, dan hujan. Tidak ada jeda di atas 50 ms. Siap main dalam 8 detik.
- **Mekanik:** tiap aksi dicoba 10 kali berturut-turut tanpa gagal.
- **Peta:** tidak ada lubang. Tidak ada barang yang menutup jalan, gang, pintu, tangga, atau zebra cross. Trotoar minimal 0,9 m dan gang minimal 1,5 m bersih. Semua pintu bisa didatangi. Rumah pinggiran menyusul di peta besar.
- **Warna:** cerah, hangat, tropis. Sore keemasan, malam berwarna, tidak kelabu.

## Cara kerja QA
- Penguji bukan pembuatnya. Laporan pembuat dianggap klaim, bukan bukti.
- QA cuma memeriksa dan melapor. Perbaikan dikerjakan developer terpisah, lalu dicek ulang.
- Tiap temuan punya: langkah mengulang, gambar atau angka, tingkat (parah, sedang, kecil), dan file terkait.
- Hasil per poin: LOLOS, GAGAL, atau BELUM BISA DICEK. Jangan menebak.
- Dites dengan tombol dan mouse sungguhan, bukan cuma dari kode.

## Kota
- [ ] Dari pintu selatan alun-alun, bianglala langsung di depan dan tidak tertutup apa pun.
- [ ] Pintu utara menyambung ke plaza lewat zebra cross.
- [ ] Bentuk dan isi alun-alun utuh. 8 landmark ada dan bisa dikenali.
- [ ] Lampu jauh menyala waktu malam dan tidak berubah saat didekati.
- [ ] Mobil tidak bolong dari sudut mana pun.
- [ ] Tidak ada tulisan "Kota Batu" di layar. Papan nama tidak terpotong.
- [ ] Bisa jalan 10 menit tanpa nyangkut atau masuk tembok.
- [ ] Rumah pinggiran diganti di tahap peta besar (docs/todo.md tahap 4). Jangan dilaporkan sebelum itu.

## Motor dan mobil
- [ ] Semua motor dan mobil parkir bisa dinaiki.
- [ ] QTE langsung dimengerti, adil, dan muncul hanya untuk kendaraan orang lain.
- [ ] Sopir kelihatan dari luar, siang dan malam.
- [ ] Merebut mobil kelihatan fisik, bukan berpindah tiba-tiba.
- [ ] Motor terasa berat tapi lincah. Miring, rem, tanjakan, dan hujan terasa bedanya.
- [ ] Motor bisa lewat gang 1,5 m.

## Warga dan toko
- [ ] Reaksi warga beda-beda. Pengejar mengepung, tidak menumpuk, dan bisa menyerah.
- [ ] Curi hati-hati malam hari bisa lolos. Curi di alun-alun ramai berisiko.
- [ ] Toko pakai satu template. Ada penjaga, antre, bayar, makan, lalu pergi.
- [ ] Catat: keputusan membeli masih di toko, belum di warga. Ini pekerjaan berikutnya.

## Orang
- [ ] Enam karakter bisa dikenali dari siluetnya.
- [ ] Baju kelihatan dilukis, bukan plastik polos. Wajah terbaca dari jarak main.
- [ ] Tiap tipe punya cara jalan sendiri. Kaki tidak meluncur.

## Senjata
- [ ] Hanya tangan kosong, senjata jarak dekat, dan pistol.
- [ ] Kena pukulan terlihat di saat yang sama dengan hitungannya.
- [ ] Tiap senjata terasa beda. Tiga lawan satu tegang tapi adil.
- [ ] Pistol langka, keras, dan bikin panik.

## Fisika
- [ ] Tidak ada barang bergetar terus, tembus tanah, atau terbang.
- [ ] Tabrakan, lompatan, dan jatuh terasa berat.
- [x] Pendapat penguji: fisika sendiri cukup. Rapier baru perlu kalau ada mobil bertumpuk, menara tinggi, atau tali.

## Berlaku untuk semua
- [ ] Anak kecil tidak bisa dibidik, dipukul, ditembak, atau ditabrak.
- [ ] Tidak ada darah berlebihan. Tidak menghina agama, suku, atau orang kecil.
- [ ] Orisinal: tidak ada nama, logo, atau desain dari game atau merek lain.
- [ ] Teks Indonesia terasa wajar.
- [ ] Tidak ada kedip. Sudah dibenerin: satu frame hitam tiap resolusi berganti (src/main.ts, resolusi sekarang diubah sebelum menggambar). Tes 24 detik, 4 kali ganti resolusi, 0 frame hitam dari 1.100.
- [ ] Sisa kedip kecil, sudah diukur di 4 tempat: paling banyak di jalan jam 21, 0,6% piksel saat kamera diam dan 1,0% saat kamera bergerak. Siang 0,01 sampai 0,1% saat diam, 0,15 sampai 0,34% saat bergerak. Belum tahu penyebabnya. Orang dan mobil yang lewat ikut terhitung.
- [ ] Bayangan merayap: tidak terlihat di tes pendek (8 frame), angkanya sama dengan waktu berhenti. Cek lagi sambil jalan kaki.
- [ ] Console bersih, tsc bersih, build berhasil.
- [ ] Fps diukur saat agent lain sudah berhenti: siang, malam, alun-alun, Gajah Mada. Target 60.
- [ ] Suara didengar atau diukur. Kalau tidak bisa, tulis BELUM BISA DICEK.
- [ ] Antar tim: tombol tidak bentrok, dan file tidak saling menimpa.

## Patokan performa sebelum dioptimalkan
Diukur 24 Des 2026 jam 04.55 saat laptop sepi, kanvas 1015 x 912, resolusi 1. Cara: gambar satu frame lalu baca satu piksel, jadi angkanya sedikit lebih berat dari main biasa. Untuk 60 fps harus di bawah 16 ms.

| Tempat | Siang | Malam |
|---|---|---|
| Gerbang selatan | 32,6 ms, 3,73 juta segitiga, 921 perintah gambar | 32,7 ms, 3,82 juta, 974 |
| Gajah Mada | 32,6 ms, 3,77 juta, 1.227 | 33,4 ms, 3,99 juta, 1.363 |
| Simpang barat | 33,3 ms, 4,01 juta, 1.432 | 34,1 ms, 4,02 juta, 1.512 |

Simulasi 0,3 sampai 0,9 ms per langkah. Waktu muat 4,6 detik.

## Temuan yang sudah diketahui dari tim kota
- [ ] Cuma 13 dari 253 tempat duduk terisi. Alas lesehan belum bisa diduduki.
- [ ] Mobil yang jalan kelihatan tanpa sopir. Dikerjakan tim arena.
- [ ] Mobil ditinggal di tengah jalan: dua motor kadang saling tembus sampai 0,69 m (9 dari 18 tes).
- [ ] 109 dari 2.614 titik trotoar masih menyentuh pohon atau tiang.
- [ ] Jalan Munif terlalu sempit untuk mobil lewat, karena motor parkir di dua sisi.
- [x] Waktu muat 4,6 detik saat laptop sepi. Target 8 detik, lolos.
- [ ] Ada tiang di depan tulisan plaza dan di dekat gerbang masjid.
- [ ] Belum pernah dicek: suara.

## Temuan yang sudah diketahui dari tim senjata
- [ ] Tangan kosong lawan tiga orang terlalu berat: pemain yang asal pencet kalah 67 sampai 78%. Game belum memberi tahu bahwa menangkis dan kabur itu jawabannya.
- [ ] Pukulan helm: 22% terhitung kena padahal masih ada jarak lebih dari 10 cm. Sapu 6%.
- [ ] Lawan lima orang ke atas jadi tidak adil.
- [ ] Balok, sapu, dan helm hilang begitu saja waktu disimpan.
- [ ] Orang lewat bisa menutupi kamera waktu berantem.
- [ ] Belum dites: putar kamera dengan mouse saat berantem, dan suaranya.
- [ ] Belum pernah dilihat jalan di kota, baru di halaman tes.

## Temuan yang sudah diketahui dari tim inti
- [ ] Kamera (Rig.blocked di src/player.ts) membuang sekitar 175 KB memori tiap frame. Bisa bikin patah-patah kecil.
- [ ] Kalau tembok dekat di belakang, kamera menempel ke kepala pemain.
- [ ] Berantem belum ada suaranya waktu digabung.
- [ ] Belum disambung: toko, merebut mobil dari sopirnya, dan fisika.
- [ ] Misi "Ada razia" belum punya pos razia yang kelihatan di jalan.
- [ ] Orang di dekat titik mulai berdiri menutupi pemain dan kamera.
- [ ] Coba dengan mouse sungguhan: klik ke game, lalu ditangkap atau gagal misi. Kartunya harus tetap di depan.

## Temuan yang sudah diketahui dari tim karakter
- [ ] Tekstur orang 63,4 dari batas 64 MB saat 60 orang berbeda. Hampir tidak ada sisa.
- [ ] Orang baru muncul: 2 dari 256 kali lewat batas 8 ms.
- [ ] Peralihan model jauh ke dekat (sekitar 40 m) belum pernah dilihat sambil bergerak.
- [ ] Jas bandar kaku waktu duduk.
- [ ] Belum dipakai di kota.

## Temuan yang sudah diketahui dari tim fisika
- [ ] Bagian bawah mobil tidak padat: di tangga atau tepi, anak tangga menembus mobil.
- [ ] Kendaraan yang nyangkut digeser sampai 2,6 m setelah 6 detik, dan itu kelihatan dari dekat.
- [ ] Motor yang tergeletak di pojok: roda bisa masuk tembok sampai 13 cm sebentar.
- [ ] Mobil lewat begitu saja di atas orang yang tergeletak habis berantem.
- [ ] Orang yang jatuh saling tembus.
- [ ] Penyok belum kelihatan di bodi mobil.
- [ ] Anak kecil di dekat lalu lintas otomatis (traffic.ts) belum dijaga oleh aturan fisika. Wajib dibereskan waktu menyambung.
- [ ] Suara benturan belum pernah didengar.

## Temuan yang sudah diketahui dari tim arena
- [ ] Sembunyi di parkiran tidak pernah berhasil (0 dari 6). Lolos dari warga lebih gampang dengan muter terus.
- [ ] Ketangkap di depan deretan toko sering terjadi dalam 3 sampai 8 detik. Bisa terasa kejam untuk pemain baru.
- [ ] Polisi tingkat 4 belum pernah tercapai lewat main biasa.
- [ ] Pembeli kadang muncul atau hilang 50 sampai 66 m dari pemain, dan itu kelihatan.
- [ ] Orang jalan kadang menembus kendaraan yang sudah dipindah.
- [ ] Malam yang sepi baru ada di arena, belum di kota.
- [ ] Motor parkir di kota belum memakai cara gambar yang hemat (Fleet).
- [ ] Kendaraan yang dicuri dari lalu lintas tidak diganti.

## Patokan performa baru, 24 Des 09.46 (kota tanpa mekanik)
Setelah semua mekanik disambung, angkanya dibandingkan dengan ini. Diukur di 1440 x 900, rasio 1, termasuk bayangan.

| | Dulu | Sekarang |
|---|---|---|
| Segitiga, gambar terberat | 4,25 juta | 1,29 juta (target 1,3) |
| Perintah gambar, terberat | 1.884 | 436 (target 450) |
| Rata-rata | 3,71 juta dan 1.071 | 0,63 juta dan 218 |
| Waktu per gambar, laptop agak tenang | 14,9 ms | 7,7 ms |
| 1 persen paling lambat waktu nyetir 5 menit | 30 fps | 60 fps |
| Waktu muat | 4,1 sampai 5,8 dtk | 3,4 sampai 4,75 dtk |

## Temuan yang sudah diketahui dari tim performa
- [ ] Tiga jeda di atas 50 ms dalam 5 menit. Terlama 0,2 detik saat pertama naik mobil, terutama karena suara baru dinyalakan.
- [ ] Area uji waktu hujan hampir tidak punya sisa: 1,29 juta dan 436.
- [x] Setelah dibuka, mobil memakai bentuk penuh selama 1,6 detik sampai bentuk ringannya siap. Dibiarkan.
- [ ] Setelah pindah tempat dan jam sekaligus (misalnya bangun di rumah sakit), satu gambar bisa 1,42 juta karena semua bayangan dibuat ulang.
- [ ] Pohon di jarak 75 sampai 95 m kadang kelihatan beda dari versi lama, paling jelas di gerbang selatan.
- [ ] core.html dan arena.html masih memakai cara gambar lama.
- [ ] Kota masih dimuat utuh. Peta 10 x 10 km butuh muat per potongan.

## Dicoba sesi utama di index.html, 24 Des 10.30, tepat setelah penggabungan pertama
Jalan: judul, tanya sebelum menimpa simpanan, mulai baru, nyawa dan tenaga, minimap, curi motor dengan QTE (4,3 detik, 4 pencetan), warga mengejar. Konsol bersih, 70 sampai 97 fps di jendela 1015 x 912.
- [ ] Waktu muat 13,2 detik, batasnya 8. Waktu itu tim lain juga sedang mengukur, jadi ukur ulang dalam keadaan tenang. Sebelum digabung 5 sampai 6 detik di laptop yang sama.
- [ ] Naik motor ke dalam tenda warung: kamera menempel di punggung dan dinding tenda jadi setengah tembus pandang.
- [ ] Motor bisa masuk sampai ke meja warung. Cek apakah kursi dan mejanya bereaksi atau setidaknya menahan.
- [ ] Game mulai jam 07.25 pagi, waktu kota masih sepi. Pertimbangkan sore, supaya kesan pertamanya ramai dan hangat.

## Masukan user setelah main di index.html, 24 Des 10.35. PALING PENTING
- [ ] Tabrakan mobil kaku dan mobil NPC tidak bereaksi. Target rasanya di docs/rasa-tabrakan.md.
- [ ] Motor terasa aneh dan beloknya aneh. Terukur telat 0,35 sampai 0,5 detik. Target di docs/rasa-motor.md. Sudah diganti 24 Des 11.15: sekarang 0,07 sampai 0,13 detik, semua target belok tercapai. Centang kalau user sudah coba dan enak.
- [ ] Nabrak tembok aneh: nempel di sudut 45 sampai 70 derajat, berhenti mati di 90 derajat. Target di docs/rasa-motor.md.
- [ ] Pagar pendek tidak bisa dilompati: 9 dari 65 yang terlewati. Penghalang tidak punya tinggi. Target di docs/rasa-lompat.md, dikerjakan workflow cunramor-lompat.
- [ ] Semua orang di kota harus memakai tampang src/cast.ts, dikerjakan cepat.
Dikerjakan oleh workflow terpisah (cunramor-tabrakan-orang). Langkah lain jangan mengerjakan ulang hal-hal ini.

## Temuan yang sudah diketahui dari gabungan pertama (docs/sambungan/gabung-1.md)
- [ ] Berantem, pistol, polisi, menu, simpan game, dan misi baru dites ringan di kota.
- [ ] Area uji waktu hujan 1,35 juta segitiga, batasnya 1,3. Perintah gambar tertinggi 443 dari 450.
- [ ] Muat 5 sampai 6,6 detik kalau laptop agak tenang, 8 sampai 25 detik kalau sibuk.
- [ ] 1 persen paling lambat belum terbukti di atas 45 fps. Terendah di kuliner, kampung, dan area uji waktu hujan malam.
- [ ] Tiga motor di deretan sangat rapat tidak bisa dipilih. Tiga lapak belum bisa dibuka karena tidak terjangkau, satu belum punya barang.
- [ ] Orang jalan tercatat sekitar 0,35 m di atas tanah 48 kali dalam 10 menit, kebanyakan di dekat Gajah Mada.
- [ ] Kabur naik motor terlalu susah untuk pemain uji (1 dari 8). Orang harus menilai apakah adil.

## Temuan dari kerja rasa motor dan mobil, 24 Des
- [ ] Motor bisa masuk ke bawah lantai toko yang tinggi, dekat x 25 sampai 32, z 135: tenggelam 0,3 sampai 0,45 m di 24 dari 36 tes. Versi lama 30 dari 36, jadi bukan hal baru. Roda memakai tinggi jalan, bukan lantai toko.
- [ ] Mobil melebar di tikungan siku kalau rem telat atau hujan. Pengemudi uji bersih di 60 km/jam kering dengan rem lebih awal, tapi 6 benturan di 45 km/jam hujan dan 8 di 70 km/jam.
- [ ] Game berhenti dengan error di Crowd.tag (src/traffic.ts), 2 kali, sekali tercatat jam 21.01. Penyebabnya satu orang memimpin dua rombongan: waktu keluarga pulang, pasangannya kehilangan jejak. Baris pemilihan pemimpin sudah dibenerin di proyek jam 11.47, tapi belum diuji lewat jam 21.

