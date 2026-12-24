# Rasa naik motor dan nabrak tembok

**Kata user, 24 Des 2026:** motor feelnya aneh, beloknya aneh, dan fisika nabrak tembok aneh.

## Yang terukur (kode Rides dijalankan sendiri di jalan datar, gas ditahan, belok penuh)

| Kecepatan | Sampai separuh belokan | Sampai 90 persen | Lurus lagi setelah dilepas | Jari-jari belok |
|---|---|---|---|---|
| 15 km/jam | 0,17 dtk | 0,33 dtk | 0,30 dtk | 3,5 m |
| 30 km/jam | 0,35 dtk | 0,58 dtk | 0,52 dtk | 9,3 m |
| 45 km/jam | 0,42 dtk | 0,68 dtk | 0,60 dtk | 19,0 m |
| 60 km/jam | 0,50 dtk | 0,82 dtk | 0,70 dtk | 32,6 m |

**Kenapa terasa aneh:** ada tiga penunda yang berurutan, yaitu setang yang naik pelan (`m.turn`), badan yang miring dulu lewat per (`m.lean`), baru arahnya berubah (`m.om`). Di atas 7 m/s arah dihitung dari kemiringan, jadi tombol, miring, dan belok tidak barengan. Jalan kota lebarnya 8 sampai 14 m, jadi jari-jari 19 m di 45 km/jam tidak cukup untuk belok di simpang.

Nabrak tembok di 40 km/jam:

| Sudut datang | Kecepatan terendah | 1,5 dtk kemudian (gas tetap ditahan) |
|---|---|---|
| 10 sampai 30 derajat | 40 sampai 30 km/jam | jalan lagi, tapi arah motor dipaksa sejajar tembok |
| 45 derajat | 18 km/jam | cuma 20 km/jam, masih menggesek tembok |
| 70 derajat | 2 km/jam | cuma 4 km/jam, nempel di tembok |
| 90 derajat | 0 | berhenti mati, tidak terpental sama sekali |

Belum diukur: jatuh dari motor, dan semua ini untuk mobil. Skrip ukurnya di `docs/ukur-motor.js`, tempel di konsol halaman mana pun dari dev server.

## Target (usulan Claude, rasa waktu dimainkan yang menentukan)

| Kecepatan | Separuh belokan | 90 persen | Lurus lagi | Jari-jari |
|---|---|---|---|---|
| 15 km/jam | 0,08 dtk | 0,18 dtk | 0,15 dtk | 2,5 m |
| 30 km/jam | 0,10 dtk | 0,22 dtk | 0,18 dtk | 6 m |
| 45 km/jam | 0,13 dtk | 0,28 dtk | 0,22 dtk | 11 m |
| 60 km/jam | 0,17 dtk | 0,35 dtk | 0,28 dtk | 18 m |

- Tombol ditekan, motor langsung belok. Kemiringan mengikuti belokan, bukan menunggunya.
- Ketukan pendek berarti pindah lajur sedikit, tahan berarti belok beneran. Tidak goyang sendiri setelah dilepas.
- Rem tangan sambil belok bikin ban belakang geser dan motor berputar. Gas menangkapnya lagi.
- Kamera ikut belokan dengan luwes. Jangan sampai motornya terasa telat gara-gara kameranya.
- Terasa berat di kecepatan tinggi, lincah di gang.

## Sesudah diperbaiki (24 Des 2026, diukur dengan skrip yang sama)

| Motor | Separuh belokan | 90 persen | Lurus lagi | Jari-jari |
|---|---|---|---|---|
| 15 km/jam | 0,07 dtk | 0,15 dtk | 0,12 dtk | 2,5 m |
| 30 km/jam | 0,10 dtk | 0,20 dtk | 0,15 dtk | 5,7 m |
| 45 km/jam | 0,12 dtk | 0,25 dtk | 0,18 dtk | 11,0 m |
| 60 km/jam | 0,13 dtk | 0,30 dtk | 0,23 dtk | 18,2 m |

| Mobil kecil | 90 persen, dulu | 90 persen, sekarang | Jari-jari, dulu | Jari-jari, sekarang |
|---|---|---|---|---|
| 15 km/jam | 0,50 dtk | 0,18 dtk | 5,1 m | 4,1 m |
| 30 km/jam | 0,52 dtk | 0,22 dtk | 10,7 m | 7,7 m |
| 45 km/jam | 0,57 dtk | 0,23 dtk | 20,2 m | 13,8 m |
| 60 km/jam | 0,63 dtk | 0,27 dtk | 33,3 m | 22,1 m |

- Setang, miring, dan belok sekarang jalan bersamaan. Mobil sedikit geser di tikungan, sekitar 9 derajat.
- **Penyebab aneh yang baru ketemu:** di jalan turun 5 persen atau lebih, motor goyang terus dan badannya makin tenggelam ke aspal, sampai 2,6 m. Mobil juga tenggelam. Sudah dibenerin (class Axle di rides.ts).
- Rem tangan sambil belok 1 detik dari 45 km/jam memutar motor sekitar 125 derajat. Gas menangkapnya dalam 0,4 detik. Gas ditambah rem tangan ditambah belok dari diam bikin donat.
- Angkanya ada di BIKE dan FEEL di src/game/rides.ts. Polisi memakai angka yang sama lewat handling().
- Tabel tembok di atas belum berubah karena bagian ini. Itu dikerjakan tim tabrakan.

## Target nabrak tembok, untuk motor dan mobil
- **Di bawah 30 derajat:** meluncur di sepanjang tembok, hilang paling banyak 20 persen kecepatan, bisa langsung belok menjauh.
- **30 sampai 60 derajat:** terpental menjauh, oleng, hilang sekitar separuh kecepatan, lalu bisa langsung gas.
- **Di atas 60 derajat, kencang:** motor mental ke belakang dan orangnya terlempar. Mobil mental balik 1 sampai 2 m, moncongnya penyok, badannya mengangguk.
- **Di atas 60 derajat, pelan:** bunyi "duk", mundur sedikit, bisa langsung jalan lagi.
- Tidak pernah nempel, bergetar, atau dipaksa sejajar dalam sekejap. Dalam 1 detik setelah tabrakan pelan, pemain harus sudah bisa jalan lagi.

## Diukur ulang 24 Des 11.25 (versi pertama sudah di index.html)
- Separuh belokan: 0,07 / 0,10 / 0,12 / 0,13 dtk. Jari-jari: 2,5 / 5,7 / 11 / 18,2 m. Target tercapai.
- Tembok, 1,5 dtk kemudian: 45 derajat 38 km/jam (dulu 20), 70 derajat 19 km/jam (dulu 4).
- [ ] 90 derajat di 40 km/jam masih 0 lalu 2 km/jam. Cek apakah motornya mental dan orangnya terlempar.
