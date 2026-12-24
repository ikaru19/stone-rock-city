# Rasa lompat dan melewati pagar

**Kata user, 24 Des 2026:** di daerah seperti alun-alun, pagarnya kan pendek, harusnya bisa dilompati, tapi karakternya tidak bisa. Itu bikin perasaan yang mengganggu.

## Yang terukur
- Di alun-alun ada 618 titik penghalang. Dari 309 yang diperiksa, 237 tingginya di bawah 1,1 m.
- 65 rintangan setinggi 0,25 sampai 1,1 m dicoba dilompati sambil lari. **Cuma 9 yang terlewati.**
- Lompat di tempat cuma 0,66 m.

**Penyebab:** `world.solids` dan `world.collide()` tidak menyimpan tinggi. Bibir taman 25 cm menahan sama kuatnya dengan tembok 4 m, setinggi apa pun kaki pemain. Pagar tulip tingginya 0,89 m dan tembok utara 0,78 m, jadi lompatannya juga kurang tinggi. Skrip ukurnya di `docs/ukur-lompat.js`.

## Aturan rasa
Kalau di dunia nyata orang sehat bisa melewatinya, pemain juga bisa. Kalau tidak bisa, harus kelihatan sekali kenapa.

| Tinggi rintangan | Yang terjadi (usulan Claude) |
|---|---|
| sampai 0,45 m | Dilangkahi sambil jalan, tanpa tombol. Contoh: bibir taman, trotoar |
| 0,45 sampai 1,15 m | Spasi: tangan bertumpu, badan melewati atasnya, kecepatan tetap terjaga kalau sambil lari. Contoh: pagar tulip, tembok rendah, kursi, meja, pot |
| 1,15 sampai 2,1 m | Spasi: pegang tepi, tarik badan, naik ke atas atau turun di sisi lain. Lebih lambat, sekitar 1 sampai 1,4 detik. Contoh: tembok kampung |
| di atas 2,1 m | Tidak bisa. Karakternya tidak menempel atau bergetar di tembok |

- Spasi di tempat terbuka tetap lompat biasa. Arah jalan yang menentukan mau melewati apa.
- Tidak ada adegan yang mengunci pemain lebih dari 1,4 detik. Pas dikejar, melompati pagar harus terasa keren dan menolong.
- Kaki dan tangan pas di tepi rintangan, tidak mengambang dan tidak menembus.
- Kursi, meja, dan kap mobil boleh diinjak. Kepala tidak menembus atap atau tenda.
- Tidak bisa masuk ke tempat tanpa jalan keluar. Kalau pemain bisa masuk, dia harus bisa keluar.
- Warga dan polisi yang mengejar juga bisa melewati pagar rendah, lebih lambat dari pemain. Kalau tidak, pagar jadi tempat curang.
- Warga yang cuma jalan santai tetap lewat gerbang. Kendaraan tetap tertahan pagar.
- Air mancur, kolam, dan tanaman hias: boleh dilewati, tapi ada bunyi atau komentar warga.

## Supaya tidak terulang (permintaan user)
Tinggi wajib diisi di tipe penghalang, jadi benda tanpa tinggi membuat tsc gagal. Skrip cek untuk semua benda dan syarat peta besar ada di docs/peta-besar/ATURAN-BENDA.md.

## Diukur ulang 24 Des 11.25 (versi pertama sudah di index.html)
45 dari 65 rintangan pendek terlewati, dulu 9.
- [ ] Yang masih gagal, contohnya (x, z, tinggi): (-7.2, 0.1, 0.73) (32.5, -19, 0.54) (38.5, -23.4, 0.54) (34, 19.1, 0.86) (42.9, 13.1, 0.72) (43, 16.6, 0.72) (-5.6, 14.6, 0.82) (-9.6, -15.8, 0.82).
