# 17 orang baru: siapa, di mana, kapan, seberapa sering

42 jenis orang yang lama tidak berubah. Yang baru ada 17, semuanya dewasa, masing-masing punya 12 variasi baju, wajah, dan rambut.
Lihat semuanya di `cast.html`, tombol **Baru**.

## Tabel

"Paling banyak" adalah batas orang yang jalan kaki pada saat yang sama. Dekat tempatnya sendiri boleh lebih satu.

| Kunci | Siapa | Biasanya di mana | Jam | Seberapa sering | Paling banyak |
|---|---|---|---|---|---|
| `paklek` | warga lokal, bapak-bapak yang tidak gendut | di mana saja, juga menjaga warung kopi, toko, bengkel | 5 sampai 24 | sangat sering | 14 |
| `bulik` | ibu-ibu tanpa kerudung | gang, pasar, toko, taman | 5 sampai 21.30 | sangat sering | 12 |
| `bola` | warga pakai baju bola | alun-alun, gang, taman, kafe | 6 sampai 9, 15 sampai 24 | sering | 7 |
| `sate` | Cak Sate, bapak Madura | di belakang gerobak sate, tidak jalan-jalan | 15 sampai 1 | satu di tiap gerobak sate | tidak dihitung |
| `skena` | bocah skena | jalan kafe, alun-alun, toko | 10 sampai 1 | kadang, suka nongkrong bertiga | 3 |
| `anakmotor` | anak motor | jalan, bengkel, deretan motor parkir | 6 sampai 9, 16 sampai 2 | kadang, nongkrong mulai jam 18 | 3 |
| `offroad` | offroader | tepi hutan, kebun, tambal ban | 5 sampai 11, 13 sampai 22 | kadang | 3 |
| `gym` | gym rat | jalan, alun-alun, taman | 6 sampai 10, 15 sampai 22 | jarang | 2 |
| `punk` | anak punk | jalan, terminal, pasar | 10 sampai 2 | jarang | 2 |
| `okb` | OKB | tempat wisata, kafe, toko | 9 sampai 23 | jarang | 2 |
| `kopdes` | pegawai kopdes | kantor, gang, pasar | 7 sampai 17 | jarang | 2 |
| `pnshijau` | PNS baju hijau | balai desa, kantor | 6 sampai 16 | jarang, kecuali di balai | 2 |
| `mbg` | pegawai MBG | sekolah, gang | 3 sampai 13 | jarang, kecuali di sekolah | 2 |
| `dokter` | dokter | rumah sakit, puskesmas | 6 sampai 23 | jarang, tapi selalu ada waktu kamu siuman | 1 |
| `tentara` | tentara | jalan besar, terminal, kantor | 5 sampai 22 | jarang | 1 |
| `pastur` | pastur | sekitar gereja, gang | 6 sampai 11, 15 sampai 20 | sangat jarang | 1 |
| `biksu` | biksu | dekat vihara atau klenteng, berjalan bertiga | 5 sampai 9 | hanya pagi | satu rombongan |

Aturan tambahan supaya jalan tidak jadi karnaval: semua orang yang bikin menoleh digabung paling banyak satu dari delapan orang di jalan.

## Apa yang mereka lakukan

- **Menyapa.** Lewat pelan di dekat mereka, berdiri di depannya, atau menabrak sedikit: mereka menjawab dengan kalimat sendiri dan menoleh. Satu orang tidak menyapa dua kali berturut-turut.
- **Kena pukul atau ditodong.** Semua punya kalimat sendiri. Tentara melawan. Pastur dan biksu tetap tenang dan tidak pernah membalas.
- **Nongkrong.** Skena, anak motor, punk, offroader, dan gym rat berkumpul di tempat yang cocok. Paling banyak dua kelompok sekaligus. Motor yang diduduki tidak ditawarkan ke pemain.
- **Sate.** Arangnya menyala dan berasap waktu ada penjualnya. Gerobak di alun-alun sekarang bernama SATE KLOPO CAK LAN (dulu MAK SITI), supaya penjualnya memang bapak-bapak.
- **Dokter.** Berdiri di depanmu waktu kamu siuman, bicara tiga kalimat, lalu pergi.
- **Tentara, dapur MBG, biksu, pastur.** Tentara membantu menegakkan motor dan mendorong mobil, dapur MBG menurunkan kotak, orang menunduk kalau berpapasan dengan pastur atau biksu.

## Siapa naik apa

Daftarnya di `src/game/kemudi.ts`. Kunci kendaraan yang belum ada di game dilewati dengan aman.

| Kendaraan | Pengemudi |
|---|---|
| motor biasa | ojol dan paklek paling banyak, lalu mahasiswa, kurir, bola, bulik, dan lain-lain |
| `mia` | ojol, paklek, bulik, mahasiswa, kurir, bola |
| `tawon`, `tawon-lawas`, `tawon-metik` | skena, mahasiswa, pasangan |
| `jangkrik` (cross) | anakmotor, offroad, petani, montir |
| `siluman` (sport) | anakmotor paling banyak |
| `menang` | petani, paklek, kakek, tukang, pnshijau, sesekali pastur |
| `jip` | offroad (sebelum jip ada: sebagian naik pickup) |
| `suv`, `sedan` | okb, calon, bandar, pengawal, bapak |
| `kopdes`, `mbg`, `truk-hijau` | pegawai kopdes, pegawai MBG, tentara |
| `dinas-mobil` | pnshijau dan pns |
| `hatch`, `gt`, `reborn`, `karib`, `mpv` | keluarga dan warga biasa, dengan paklek dan bulik |
| `angkot` | sopir angkot, penumpangnya warga biasa |

Yang memakai rok atau jubah tidak pernah ditaruh di atas motor (dicoba 3.000 kali, 0 salah).

## Di mana kodenya

| Isi | Berkas |
|---|---|
| paklek, bulik, sate, bola, okb, kopdes | `src/cast/warga-baru.ts` |
| gym, skena, anakmotor, punk, offroad | `src/cast/gaya.ts` |
| tentara, dokter, pnshijau, mbg, pastur, biksu | `src/cast/seragam.ts` |
| urutan semua jenis (yang baru harus selalu di ujung) | `src/cast/kinds.ts` |
| seberapa sering: `share` di resep, batasnya `MANY`, `ODD`, `DUTY`, `LURE` | `src/game/casting.ts` |
| siapa naik apa | `src/game/kemudi.ts` |
| semua sapaan dan kalimat | `src/game/ucapan.ts`, kalimatnya di resep masing-masing |
| nongkrong | `src/game/hangout.ts` |
| dokter, tentara, dapur MBG, pastur, biksu | `src/game/seragam.ts` |
| arang dan asap sate | `src/game/bara.ts` |

**Waktu digabung dengan tim kendaraan:** di `casting.ts` pakai `seats(car, back)`, `riders(motor)`, dan `mounted(L)` dari `kemudi.ts`. Jangan pakai `bentuk(car).sopir` dan `motor(jenis).naik`, supaya daftar orangnya cuma satu. Panggilan `casting.rider(helm, jenis)` sudah cocok.

## Hasil hitungan di game

Berdiri di delapan tempat, lima jam yang berbeda (40 kombinasi), radius 60 meter:

- Yang selalu paling banyak: paklek, bulik, ibu, bola, dan warga lama.
- Yang khusus biasanya 0 sampai 3 orang, dan muncul di tempatnya: pnshijau 3 di balai desa jam 9, mbg 2 di sekolah jam 6, skena 3 sampai 5 di jalan kafe.
- Balai desa jam 6 sempat terlalu ramai (8 orang khusus dari 30). Setelah aturan satu dari delapan: 0 dari 14.
- Gang kecil dan jalan samping rumah sakit sepi, kadang tidak ada orang sama sekali.

## Yang belum ada

- Mobil dan motor baru belum ada di salinan ini, jadi pengemudinya baru dicoba lewat daftar, belum di jalan. Dapur MBG belum bisa menurunkan kotak karena mobilnya belum ada.
- Bulik belum bisa jadi boncengan motor.
- Kotak MBG hanya terlihat di setengah variasi, dan tidak ada tumpukan kotak di tanah.
- Tali derek menutupi sebagian tulisan di punggung offroader.
- Gedung kopdes belum ada, jadi pegawainya jalan di kantor dan gang.
- Orang yang duduk langsung berdiri tanpa gerakan bangun.
- Setelah pemain dipindah jauh secara tiba-tiba, alun-alun butuh lebih dari satu menit untuk ramai lagi. Versi sebelum orang baru juga begitu.
