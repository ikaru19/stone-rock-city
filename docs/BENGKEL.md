# Bengkel: benerin dan ngecat (perintah user 24 Des 2026, sekitar 23.15)
Kata user: "tambahin ke mekanik ada 2 aja, benerin sama ngecat". CUMA dua layanan. Jangan tambah modifikasi, mesin, atau ban.
Susulan user: "di bagi dua bengkel motor dan mobil sendiri sendiri". Jadi ada DUA JENIS bengkel, masing-masing dengan dua layanan yang sama:
- **Bengkel motor**: cuma menerima motor. Kecil, boleh di gang.
- **Bengkel mobil**: cuma menerima mobil. Pintu lebar, halaman, selalu di jalan yang muat mobil.
Salah bawa kendaraan: montirnya menolak dengan satu kalimat dan menunjuk bengkel jenis lain yang terdekat (tandanya muncul di peta bulat).
Dikerjakan di bagian 2 (mekanik), sesudah peta baru terpasang.

## Cara main
1. Bawa motor atau mobil ke mulut bengkel, berhenti, tekan tombol pakai. Muncul dua pilihan: Benerin, Ngecat, masing-masing dengan harganya.
2. Layar gelap sebentar dengan suara bengkel, lalu kendaraan keluar menghadap jalan. Pemain tidak pernah terjebak di dalam.
3. Benerin: penyok, lampu, asap, dan jalan pincang hilang semua. Warnanya tetap. Harga ikut parahnya. Kalau tidak ada yang rusak, montirnya bilang begitu dan tidak menagih.
4. Ngecat: pilih warna dari deretan pendek, langsung kelihatan di kendaraannya. Penyok IKUT hilang (user 24 Des: "penyoknya benerin juga"): bodi mulus lagi dengan warna baru. Lampu mati, asap, dan jalan pincang tetap butuh Benerin, supaya dua layanan ini tetap ada bedanya.
5. Ngecat juga bikin polisi kehilangan jejak, asal tidak ada polisi yang melihat waktu masuk (usulan Claude, gaya game kriminal kota lama; user boleh menolak).
6. Uang kurang: ditolak dengan satu kalimat lucu. Kendaraan polisi, ambulans, damkar: ditolak.

## Di mana
- Bengkel motor: semua yang buka, di kampung dan di kota lama. Tukang las dan tambal ban tetap pemandangan saja.
- Bengkel mobil: BELUM ADA di data peta (jenis yang ada cuma motor, ban/oli, las). Tambah jenis baru, satu sampai tiga per kampung, di jalan besar atau jalan sedang. Kota lama: Bengkel Mas Dul (11 x 18 m) dan Bengkel Mesin Abadi (10 x 11 m) jadi bengkel mobil kalau pintunya muat.
- Harus bisa dibedakan dari jauh tanpa membaca papan: motor = deretan motor dan satu bukaan kecil; mobil = pintu lebar, mobil di atas dongkrak, halaman.
- Menu lama jenis `bengkel` di src/game/shops.ts (tambal ban, ganti oli, setel rem, dengerin bunyi) diganti dua ini.
- Peta jangan penuh ikon: di peta besar satu ikon motor dan satu ikon mobil per kampung, di peta bulat cuma yang dekat.
- Tim peta menyisakan tempat berhenti di depannya, tidak menutup jalan: satu motor untuk bengkel motor, satu mobil untuk bengkel mobil.

## Yang sudah ada di kode
- Kerusakan: src/game/crash.ts (`mend`), src/game/dents.ts (`mend`), src/game/aftermath.ts (`limp.cars`). Sekarang cuma dipakai waktu mobil lalu lintas muncul baru, pemain belum punya jalan ke situ.
- Uang: src/game/state.ts `pay(n, why)`. Uang awal 75.000, jadi benerin motor ringan harus terjangkau dari awal.
- Polisi: src/game/heat.ts (tingkat kejaran, siapa yang melihat).
- Belum ada: ganti warna kendaraan yang sudah muncul, dan menyimpan warna serta kerusakan di simpanan game.

## Selesai kalau
Diuji dengan tombol sungguhan: mobil penyok dan berasap dicat (penyok hilang, asap masih ada) lalu dibenerin (semua hilang), motor di bengkel motor, mobil di bengkel mobil, dan keduanya ditolak di bengkel yang salah, siang dan malam (tutup), uang cukup dan kurang, dikejar polisi terlihat dan tidak terlihat, simpan lalu muat lagi (warna tetap), dan sepuluh kali berturut-turut tanpa kendaraan nyangkut.
