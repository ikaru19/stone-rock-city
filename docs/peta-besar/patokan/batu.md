# Patokan Kecamatan Batu

Ditulis 24 Des 2026. Datanya di `batu.json`: 73 tempat, 10 tempat kecil, 68 ruas jalan, 21 bau dan suara. Ingatan user selalu menang.
Letak dicek di peta terbuka dan data ketinggian. Foto jalan cuma dilihat. Nama asli di berkas ini cuma untuk menunjuk tempat, tidak boleh masuk game.

## Sepuluh yang paling penting
Kalau cuma sepuluh yang sempat dibangun, ini urutannya.

| no | tempat | kenapa orang Batu langsung tahu | versi kita |
|---|---|---|---|
| 1 | **Jalan kembar Sultan Agung** | Lurus 1 km, taman tengah 10 m, dua menara listrik berdiri di taman itu | Dua Menara Setrum, bangkunya "DUDUK DI SINI BIKIN SEGAR" |
| 2 | **Warung Payung** | Deretan warung kayu gelap di tikungan, tebing kiri, jurang kanan, lampu kota di bawah | Mantol Loro |
| 3 | **Tanjakan pasar** | Tanjakan 13 persen, lalu pasar beratap tiga segitiga di kiri dan terminal di kanan | Pasar Wetan dan Terminal Wetan |
| 4 | **Jalan bunga Sidomulyo** | Kios seng rendah berjaring hitam di dua sisi, pot sampai trotoar, cemara kurus berjajar | Kembang Sakdalan |
| 5 | **Turun Brantas, jembatan, gapura akar** | Jalan turun di antara dua tembok, jembatan kuning hitam, lalu naik lagi lewat gapura | Jembatan Kali Turu dan Gapura Oyot |
| 6 | **Perempatan bank** | Kaca biru melengkung, dua palem, klenteng di seberangnya | Bank Arga |
| 7 | **Mulut Songgoriti** | Pohon raksasa di atas jalan, jalan kecil satu arah, bapak bertopi rajut menyapa lalu menawarkan vila | Gerbang Vila-Pak-Vila |
| 8 | **Roket di ujung jalan kembar** | Roket putih dan lingkaran merah, di situ belok kanan dan turun | Museum Ngetem |
| 9 | **Taman bermain Oro-Oro Ombo** | Jalan pecah dua, huruf kuning besar, burung besi, hotel berbentuk pohon, Panderman di belakangnya | Jagad Antri dan Hotel Wit Palsu |
| 10 | **Perempatan Patih** | Ujung barat jalan besar, hotel tinggi, Gunung Banyak dengan parasut di atasnya | Simpang Kates |

## Yang baru ketahuan dari foto jalan
- **Panglima Sudirman itu jalan berpohon.** Dua sisi, batang bercat putih, tajuknya hampir ketemu. Satu cemara tinggi lancip berdiri tepat sebelum jalannya pecah dua. Median di depan balai kota cuma 1 m, isinya semak daun merah.
- **Depan pasar malam ada lorong pohon trembesi tua** sekitar 380 m, dengan lampu melintang di atas jalan.
- **Awal Oro-Oro Ombo** ditandai patung-patung perempuan bergaun merah muda di pulau jalan.
- **Sumberejo**: jalan kecil turun ke kali, lalu masjid hijau muda bermenara dua tepat di ujung jalan.
- **Pasar wisata Songgoriti**: satu bangunan rendah panjang, hampir semua pintu kayunya tutup.
- **Pinggir jalan Payung** pakai pagar besi hitam putih, dan pinusnya kurus tinggi.

## Aturan pinggir jalan
Kerb hitam putih. Batang pohon dicat putih. Kabel hitam berlapis. Tembok batu kali di tiap lereng. Rumah dan toko mundur 4 sampai 8 m dari aspal. Brantas tanpa pohon (kata user).
Angkot tiga warna menurut arah: oranye ke utara, hijau ke tengah dan barat, ungu muda ke timur.

## Cara baca `batu.json`
- `side`: kiri atau kanan untuk sopir yang menghadap `drivingTowardsSquareHeading` (derajat kompas). Di `roads`, kiri dan kanan menurut arah `from` ke `to`.
- `keep` dan `scale`: `signature` dibuat hampir ukuran asli, `filler` dipendekkan. Angkanya usulan saya.
- `ground`: ukuran asli dalam meter, sebagian perkiraan. Lahan besar punya `build`, yaitu bagian yang perlu dibuat penuh.
- `sure`: baca sebelum meniru bentuk. Tinggi hotel dan bentuk beberapa bangunan masih perkiraan.

## Tanya user
1. Bekas pasar sayur grosir persisnya di mana: di belakang pasar besar atau di sebelahnya?
2. Koperasi susu di Diponegoro: sisi mana, dan masih kelihatan dari jalan?
3. Ujung barat itu kamu sebut Patih, Orchid, atau yang lain?
4. Dari Jalan Wukir dulu kelihatan sawah atau sayur?
5. Dari daftar ini, mana yang tidak pernah kamu pakai untuk menunjukkan jalan?

## Belum dicek
- Patung raksasa di museum tubuh, menara di hotel kolam renang, dan pintu burung hantu di taman burung: dari ingatan, tidak ketemu fotonya.
- Letak Pos Caping, Menara Susu, dan Candi Lembah bisa meleset 50 sampai 100 m.
- Jalan lingkar barat ada di peta tapi tidak bernama. Rupanya dari berita, bukan foto.

Skrip pembuatnya: `/private/tmp/claude-501/s/329762847992/scratchpad/patokan-batu/` (`tempat.py`, `ruas.py`, `rasa.py`, `bangun.py`). Folder itu bisa hilang, `batu.json` yang dipakai.
