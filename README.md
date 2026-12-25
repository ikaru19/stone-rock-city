# Steenberg

Game open world 3D orisinal di browser. Judul di layar saat ini CunRaMor. Latarnya Steenberg, kota pegunungan fiktif yang terinspirasi Kota Batu, Jawa Timur. Denahnya karangan sendiri dan sengaja dipadatkan: jarak dan toko kembar dipendekkan, sedangkan alun-alun, delapan landmark, simpang, dan pintu masuk dibuat utuh. Ini bukan peta tiruan kota aslinya.

Semua model, gerakan, tekstur, suara, tulisan, dan nama usaha dibuat sendiri. Tidak ada merek nyata dan tidak ada isi dari game lain.

Tahap sekarang: pusat kota bisa dijelajahi jalan kaki, naik motor, atau menyetir. Semua kendaraan bisa dipinjam atau direbut, warung dan toko melayani pembeli, warga ikut mengejar kalau melihat. Misi baru dua contoh, cerita utamanya belum ada. Arah game ada di `docs/arah-game.md`, aturan rasa kotanya di `docs/rasa-kota.md`.

## Menjalankan

    npm install
    npm run dev      # buka http://localhost:5199
    npm run build    # cek tipe, lalu buat folder dist

Halaman kedua: `http://localhost:5199/lab.html` untuk melihat bahan dinding dan cat kendaraan. Bahan di situ belum dipakai di game.

## Tombol

| Tombol | Fungsi |
|---|---|
| W A S D atau panah | jalan, atau menyetir |
| Shift, C, Spasi | lari, lari kecil (nyala atau mati), lompat (rem tangan saat menyetir) |
| Mouse, roda mouse | putar kamera, jauh dekat |
| E | satu tombol untuk yang ada di depanmu: naik, "pinjam", rebut, turun, pesan, duduk, ambil barang |
| T | menu lain di warung |
| Klik kiri atau F, klik kanan atau Z | pukul (klakson saat menyetir), tangkis atau bidik |
| Q, 1 sampai 5, X, G, R | ganti senjata, pilih langsung, simpan, ambil atau taruh, isi peluru |
| V, J | makan bekal, menyerah ke petugas (tahan) |
| M, N, H, B | peta besar, lebarkan peta kecil, sembunyikan tampilan, suara |
| Esc | jeda, atau batal saat sedang membuka kendaraan |
| ` lalu 1 2 3 4, R, V, T | menu pengembang: pagi, siang, sore, malam, hujan, kamera bebas, area dev |

Hampir semua tombol bisa diganti di menu Pengaturan. Daftar aslinya ada di `src/game/keys.ts`.

## Isi `src`

- `layout.ts` denah kota: jalan, delapan landmark, blok, tinggi tanah. Semua bagian lain membaca dari sini, jadi mulai dari file ini
- `world.ts` tanah, jalan, trotoar, zebra cross, kampung, toko, kebun, sawah, dan tabrakan dengan dinding
- `landmarks.ts` alun-alun, masjid, plaza, klenteng, bank, rumah sakit, pos polisi, tugu
- `buildings.ts`, `trees.ts`, `textures.ts` ruko dan rumah, pohon, tekstur dan papan nama yang dilukis lewat kode
- `player.ts` gerak pemain, kamera, dan `Space`: kisi semua benda padat yang dipakai kaki, badan, dan kamera
- `people.ts` badan dan gerak orang
- `vehicles.ts`, `traffic.ts` model kendaraan, lalu lintas, dan pejalan kaki
- `sky.ts`, `nightlight.ts` jam, cuaca, dan lampu malam
- `audio.ts` suara, `main.ts` merangkai semuanya
- `engine/` mesin gambar: gambar akhir, bayangan, kendaraan parkir
- `game/` semua mekanik. `town.ts` menghubungkan warga dan lalu lintas ke modul lain, `rides.ts` kendaraan, `takeover.ts` merebut, `shops.ts` denah dan menu warung, `life.ts` penjual dan pembeli, `heat.ts` warga yang mengejar, `police.ts` petugas
- `materials.ts`, `lab.ts` bahan baru dan halaman contohnya

Untuk mengetes dari konsol browser ada `window.__g`: `view([x,y,z],[x,y,z])` memasang kamera, `view(null)` mengembalikannya, `sky.time` jamnya, `step(n)` memajukan n langkah, `run(detik)` memajukan dan menggambar, `live(true)` menjalankan lagi, `press('KeyE')` menekan tombol, `look()` keadaan sekarang. Alamat dengan `?langsung` melewati layar judul.

Satuannya meter. x ke timur, z ke selatan, y ke atas.

## Data gunung

`public/terrain.json` hanya berisi bentuk gunung di kejauhan, turunan dari data ketinggian. Denah kota tidak memakai data peta lagi. `scripts/build_map.py`, skrip lain di `scripts` yang membaca `data/raw`, dan `npm run map` berasal dari versi lama: hasilnya `public/map.json`, yang tidak dibaca game.

## Sumber data

- Data peta (c) OpenStreetMap contributors, lisensi ODbL (https://www.openstreetmap.org/copyright). Bentuk jaringan jalan di `public/peta` dan `docs/peta-besar` diturunkan dari data ini, lalu dipadatkan dan diganti namanya. Data mentahnya sebagian ada di `data`.
- Ketinggian: Mapzen Terrain Tiles lewat AWS (terrarium, zoom 11 dan 13).

Tulisan sumber di layar harus tetap ada.
