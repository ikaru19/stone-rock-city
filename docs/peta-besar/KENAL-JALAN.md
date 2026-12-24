# Orang Batu harus langsung tahu dia ada di mana

Perintah user, 24 Des 2026, 19.07: "jujur saya dari jalan oleh oleh sebagai orang batu ga ngenalin saya ada di bagian mana".
Ukuran berhasil: orang Batu diturunkan di sembarang titik jalan besar, tanpa papan nama dan tanpa peta, lalu tahu itu jalan mana, bagian mana, dan menghadap ke mana.
Ingatan user tentang Batu selalu menang atas riset.

## Yang ditemukan di Jalan Raya Oleh-Oleh (aslinya Jalan Ir. Soekarno)
| | asli | game sebelum 19.40 |
|---|---|---|
| panjang | 5,2 km | 3,7 km |
| lurus (jarak ujung dibagi panjang) | 0,95, dengan tiga arah yang jelas beda | 0,998, seperti penggaris |
| isi pinggir jalan | toko oleh-oleh besar, rumah makan, hotel, pom, balai desa, sekolah, puskesmas, taman wisata dinosaurus, perumahan | 740 ruko sempit yang sama |
| papan toko | oleh-oleh | acak: sembako, fotokopi, penjahit |
| patokan | banyak | tanah kosong. Dari 51 patokan di rencana.json, cuma tugu di bundaran yang berbentuk |
| gunung | kelihatan dari jalan | tertutup ruko 3 lantai yang rapat |

Bentuk asli dari bawah ke kota (peta terbuka, x timur, z selatan, meter dari alun-alun): (6143, 4404) Dadaprejo, naik ke barat laut sampai (5285, 3746), **lalu lurus ke barat** lewat Mojorejo sampai (4180, 3564), lalu ke barat laut lagi lewat Beji (3122, 2728) sampai pertigaan (1978, 1800).
Bagian yang menghadap ke barat itu penting: menurut hitungan arah, Gunung Panderman tepat di depan mata.

Urutan patokan asli dari bawah ke atas yang ada di peta terbuka: kampus, makam desa, pom bensin, masjid, perumahan di kiri, hotel, minimarket, balai desa Mojorejo, belokan, taman wisata dinosaurus dengan parkir besar di kiri, pom kedua, warung makan besar, balai desa Beji, puskesmas dan SMP di dekat pertigaan atas.

## Sudah dibereskan 24 Des 19.40
- Papan dan isi toko mengikuti pekerjaan pemiliknya di data (`TRADES` di `src/region/house-types.ts`). Toko untuk tamu: papan besar mencolok, barang digantung di depan, sebagian punya papan kedua di atap.
- 1.006 papan tanpa tulisan (29 kotak) jadi nol (`src/region/house-signs.ts`).
- Papan nama di pojok: nama jalan sama dengan di peta, baris bawah sebutan warga dan nama kampung.

## Belum
1. Patokan di `rencana.json` belum punya bentuk.
2. Garis jalan belum berbelok seperti yang asli. Menunggu tim gang selesai, karena kavling harus dihitung ulang.
3. Jalan besar lain belum diperiksa dengan cara yang sama.

## Rute yang dipakai user untuk menguji: dari oleh-oleh sampai jalan bunga
User, 24 Des 19.20: "mapnya kurang kerasa batu, gua jalan dari oleh oleh sampe jalan bunga kurang oke gua bingung".

**Asli** (rute mobil di peta terbuka, mengikuti jalan satu arah): Ir. Soekarno ke barat laut (sampai 1978, 1800), Pattimura 1 km ke barat laut (1262, 1140), Dewi Sartika 870 m ke barat, melewati pasar (416, 1312), Agus Salim 260 m ke utara, Sultan Agung 1 km ke barat (-553, 814), Abdul Gani Bawah 400 m ke utara, Untung Suropati 300 m ke timur laut, Ahmad Yani 400 m ke utara sampai perempatan bank, Brantas 860 m ke utara, lalu Bukit Berbunga 2 km ke utara.

**Game sebelum 19.35**: Oleh-Oleh, Tugu Jempol, Pasar Wetan, Kali Pinggir, Bantaran, "Raya Semeru", jalan bunga. Tidak masuk kota sama sekali dan lewat jalan yang tidak ada. Jalan karangannya sudah dihapus. Urutan jalan di antara Tugu Jempol dan perempatan bank masih harus dicocokkan.

