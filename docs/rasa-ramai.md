# Rasa ramai: orang dan kendaraan di semua jalan

**Kata user, 25 Des 2026 sekitar 00.36:** "jujur saya ngetest masih terasa kosong si terutama di jalan jalan bawah jarang pedestrian dan mobil spawn."

## Yang terukur (jam 10, gambar sedang, lewat 30 km/jam, `scratchpad/ramai/ukur.mjs`)
Bagian waktu tanpa seorang pun atau tanpa satu kendaraan pun di depan mata (orang sampai 70 m, kendaraan sampai 100 m):
| Jalan | Orang, sebelum | Orang, sesudah tambalan | Kendaraan, sebelum | Kendaraan, sesudah tambalan |
|---|---|---|---|---|
| Gajah Madang | 41% | 0% | 0% | 0% |
| Biola (bawah) | 49% | 19% | 19% | 0% |
| Kebun Apel (bawah) | 100% | 62% | 100% | 95% |
| Bromocorah | 64% | 16% | 84% | 57% |
| Agustusan | 24% | 2% | 5% | 2% |
| 9 jalan di luar kota | 100% | 100% | 54 sampai 100% | 35 sampai 100% |

Tambalan pertama terpasang di game utama 25 Des dini hari: jumlah orang 56 jadi 90, kendaraan 36 jadi 74 (gambar sedang), dan yang tertinggal di belakang lebih cepat dipakai lagi di dekat pemain. Kendaraan dua kali lipat cuma menambah sekitar 1 milidetik.

## Sebabnya (src/traffic.ts, src/region/walks.ts, streets.ts)
1. Sekitar 46 orang pertama tetap di alun-alun (duduk, ngobrol, bolak-balik ke plaza), walau pemain di ujung kota yang lain. Sisanya dibagi ke semua jalan.
2. `HOT` cuma memberi bobot besar di sekitar alun-alun. Jalan bawah dapat nilai paling kecil.
3. Di luar kota orang baru boleh muncul lebih dari 135 m dari pemain atau di belakang kamera, lalu butuh lebih dari semenit jalan kaki. Pemain yang naik motor sudah lewat duluan. Trotoar juga baru dihitung setelah pemain dekat.
4. Kendaraan di luar kota dibatasi hitungan panjang jalan, dan mobil parkir hampir tidak ada.

## Target
Yang dinilai: apa yang ada di depan mata pemain, bukan jumlah total. Jam sibuk 7 sampai 21.
| Jenis jalan | Orang terlihat | Kendaraan jalan terlihat | Yang diam |
|---|---|---|---|
| Pusat kota, pasar, jalan oleh-oleh | 8 sampai 15 | 6 sampai 12 | motor dan mobil parkir rapat, pedagang, tukang parkir |
| Jalan utama lain | 3 sampai 8 | 4 sampai 8 | orang di warung, ojek mangkal, truk bongkar |
| Jalan biasa, jalan bawah | 2 sampai 5 | 1 sampai 4 | orang duduk di teras, menyapu, ngobrol di gardu |
| Gang dan kampung | 1 sampai 4 | sesekali motor | anak main (aturan anak tetap), ibu belanja sayur, ayam, jemuran |
| Sawah, kebun, lereng | 0 sampai 2 | 1 tiap 10 sampai 20 detik | petani, pikap sayur, motor bawa rumput |
- Paling lama 5 detik nyetir di jalan berumah tanpa melihat siapa pun. Di jalan sawah paling lama 20 detik.
- Malam lebih sepi tapi tidak mati: warung kopi, ronda, motor lewat. Lewat jam 23 boleh kosong.
- Ada alasannya: orang keluar dari rumah, antre, menunggu, pulang sekolah, belanja. Bukan mondar-mandir.
- Tidak pernah muncul atau hilang di depan mata, juga waktu ngebut 80 km/jam dan waktu tiba-tiba balik badan.
- Tidak ada kembar yang berdekatan. Macet paling lama 15 detik, kecuali di ujung peta yang memang macet.
- Anak-anak tetap terlindungi. Laju gambar tidak lebih dari 2 milidetik lebih berat dari versi sekarang. Orang jauh harus lebih murah digambar, bukan dihapus.
- Tidak bergantung pada koordinat peta sekarang. Peta baru akan dipasang, dan semuanya harus jalan juga di sana.
