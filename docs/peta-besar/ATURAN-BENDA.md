# Aturan benda di peta

**Permintaan user, 24 Des 2026, wajib:** waktu peta besar dibuat, masalah pagar pendek yang tidak bisa dilompati jangan sampai terjadi lagi.

**Yang dulu salah:** benda yang menghalangi disimpan sebagai lingkaran tanpa tinggi. Bibir taman 25 cm menahan pemain sama kuatnya dengan tembok 4 m. Dari 65 rintangan pendek di alun-alun, cuma 9 yang bisa dilewati.

## Tiap benda yang ditaruh harus menjawab tiga pertanyaan
1. **Setinggi apa?** Diambil dari gambar yang benar-benar ada di situ, bukan ditebak.
2. **Kalau dilewati orang, apa yang terjadi?** Dilangkahi, dilompati, dipanjat, atau tidak bisa. Batas tingginya di docs/rasa-lompat.md.
3. **Kalau ditabrak motor atau mobil, apa yang terjadi?** Mental, patah, goyang, atau menahan. Aturannya di docs/rasa-tabrakan.md.

Aturan dasarnya: **yang kelihatan harus sama dengan yang terasa.** Kalau kelihatan bisa dilewati, ya bisa. Kalau tidak bisa, harus kelihatan kenapa.

## Aturan menaruh pagar dan tembok
- Pagar pendek (sampai 1,15 m) boleh di mana saja, karena selalu bisa dilompati.
- Tempat yang memang tidak boleh dimasuki dijaga benda yang jelas: tembok di atas 2,1 m, pagar kawat tinggi, jurang, atau bangunan. Jangan pakai pagar pendek, dan jangan pernah pakai tembok yang tidak kelihatan.
- Di balik setiap pagar yang bisa dilompati ada tanah yang bisa diinjak dan jalan keluarnya.
- Beda tinggi tanah di dua sisi dihitung juga. Tembok 1 m di sisi jalan bisa jadi 3 m di sisi sawah.
- Jangan ada celah yang kelihatan muat orang tapi ternyata tidak: minimal 0,7 m, atau tutup sekalian.
- Tiap kawasan punya beberapa jalur kabur lewat pagar dan tembok, bukan cuma lewat jalan.

## Supaya tidak bisa lupa
- [ ] Di kode, tinggi wajib diisi waktu menambah penghalang. Kalau kosong, `npx tsc --noEmit` gagal. Jadi tidak bergantung pada ingatan.
- [ ] Skrip membandingkan tinggi yang tercatat dengan tinggi gambarnya untuk **semua** benda. Beda lebih dari 10 cm berarti gagal.
- [ ] Skrip menyuruh pemain melewati **semua jenis** rintangan sampai 1,15 m di tiap kawasan. Yang gagal harus nol, kecuali di baliknya memang ada benda lain. Awalnya dari `docs/ukur-lompat.js`.
- [ ] Skrip mencari tempat yang bisa dimasuki tapi tidak bisa ditinggalkan. Harus nol.
- [ ] Satu agent lari lurus melintasi kawasan seolah dikejar, lalu mencatat tiap kali dia merasa "orang beneran bisa lewat sini, kok aku nggak".

Kawasan belum dianggap selesai kalau salah satu di atas belum lolos.
