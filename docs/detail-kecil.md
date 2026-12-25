# Detail kecil

Bagian 3 dari docs/mekanik-detail.md, dua tim digabung 25 Des 2026. Semua ada di `src/game/detail/`. Tidak ada tombol baru dan tidak ada pesan penjelasan: pemain menemukan sendiri.

## Apa saja

| Detail | Yang terjadi | Berkas |
| --- | --- | --- |
| Juru parkir | Datang dari balik sesuatu waktu kamu kembali atau berdiri lama di dekat kendaraan. Peluit, aba-aba, dua ribu. Jalan keluarnya dilihat dulu: lurus, mundur, belok kiri atau kanan, atau "sempit". Dia minggir sebelum bilang kosong. Pergi tanpa bayar dicatat per jalan, ditagih lain kali. Langganan: kardus di jok. Hujan: kepalanya pakai kresek | `juru-parkir.ts` |
| Uang jatuh | Habis belanja atau habis jatuh, uangmu bisa tercecer. Yang jujur memanggil dulu ("Mas! Uangnya jatuh!"), baru memungut dan mengantar. Yang tidak jujur jalan cepat sambil pura-pura menelepon. Kalau yang jujur terganggu, uangnya kembali ke tanah atau ke sakumu, tidak hilang | `uang-jatuh.ts` |
| Senggol jajan | Yang lewat dekat gerobak bawa tusukan, gelas es, atau kresek. Ditabrak sambil lari: jatuh ke samping, orangnya mundur satu langkah supaya kelihatan. Diam di dekatnya ganti lima ribu, dia beli lagi | `jajan.ts` |
| Warung ingat | Penjual menawarkan pesananmu yang terakhir, lengkap dengan caranya. Ganti pesanan dikomentari | `warung.ts` |
| Tetangga | Gang yang sama: hari pertama dilihat, kedua diangguki, ketiga disapa. Bikin ribut di gang: orang masuk, pintu ditutup sampai besoknya | `tetangga.ts` |
| Sandal pemilik | Motornya kamu bawa di depan matanya: dia mengejar, lalu sandalnya melayang. Separuhnya kena punggung, separuhnya lewat di samping, jatuh dekat di depanmu, lalu kamu lewati. Pulang dengan satu kaki telanjang | `sandal.ts` |
| Klakson | Di gang orang minggir ke tembok, motor melintang digeser yang punya. Pelan sekali: "Monggo". Terus-terusan: ada yang keluar rumah, marah, lalu masuk lagi lewat pintunya | `klakson.ts` |
| Mesin | Habis jalan lebih dari 350 m mesin berbunyi tik-tik 20 detik. Pagi dingin (jam 4 sampai 8) knalpot berasap, napas orang kelihatan | `mesin.ts` |
| Kucing | Tidur di kap yang masih hangat atau di jok yang kena matahari, termasuk punyamu. Didekati angkat kepala, dinaiki lompat turun | `kucing.ts`, `kucing-bentuk.ts` |
| Baju kotor | Jatuh di tanah atau kecipratan: bercak di jaket dan celana. Penjual melirik, satu orang komentar. Hilang karena hujan, tidur, ganti hari | `kotor.ts` |
| Hujan | Langit redup dulu, tetes pertama, ada yang menengadah atau menadahkan tangan. Sekitar 10 detik kemudian baru deras. Orang lari ke emperan dan berjejer, sebagian buka payung, sebagian pakai kresek di kepala, penjual menurunkan terpal. Yang sedang makan di kursi terbuka memakai kresek. Reda juga pelan, lalu semua keluar satu-satu | `hujan.ts` |
| Pengendara dan pistol | Yang berhenti di dekatmu melihat, lalu pura-pura tidak lihat, lalu jalan pelan atau putar balik. Selama putar balik dia tetap bagian dari lalu lintas: mengerem untuk orang, bisa ditabrak, bisa direbut motornya | `pengendara.ts` |
| Helm | Naik motor lewat petugas jalan kaki: dia menunjuk kepala dan geleng. Sekali sehari, tanpa denda | `helm.ts` |
| Hujan datang sendiri | Tambahan, tidak ada di rancangan: sebelum ini hujan tidak pernah turun sendiri. Sekitar separuh hari ada hujan sore atau petang, 2,5 sampai 4 menit main | `cuaca.ts`, matikan dengan `HUJAN_SENDIRI = false` |

Pusatnya `orang.ts` (enam yang atas) dan `benda.ts` (sisanya). `panggung.ts` dan `alas.ts` alat bersama tiap tim.

## Supaya tidak saling ganggu: `bersama.ts`

- **Satu orang satu urusan.** `pegang`, `lepaskan`, `bebas` mencatat siapa yang tangannya sudah dipakai: payung, jajan, anggukan. Yang dipinjam penuh memakai `by = 'orang'` atau `by = 'benda'`.
- **Bicara bergiliran.** `Giliran` mendengar semua ucapan di dekat pemain. Kalimat adegan menunggu yang lain selesai, obrolan ringan cuma keluar waktu sepi, dan obrolan warung diam selama ada yang bicara denganmu. Semua ucapan dari sini `santai: true`, jadi penjual tidak keluar dari lapaknya.
- **Kalimat yang sama tidak diulang.** `Giliran` mengingat 150 detik dan memilih yang belum terdengar, balon di `hud.ts` menahan kalimat sama dari orang lain selama 20 detik, dan paling banyak dua balon menumpuk di satu tempat.
- **Satu pencarian jalan per frame** untuk semuanya (`jatah`).
- **`sambung(orang, benda)`**: kucing dan juru parkir saling tahu.

Yang jadi dari pertemuan dua detail:

- Kucing tidur di jok yang dijaga juru parkir: kardusnya tidak jadi ditaruh. "Ada yang tidur, Mas. Nggak tega aku." Jok yang sudah ada kardusnya tidak dipilih kucing.
- Yang bawa jajan waktu hujan ikut lari ke emperan dengan jajan di tangan, dan tidak membuka payung.
- Yang memegang payung minggir karena klakson tanpa melepas payungnya.
- Pemilik motor pulang waktu hujan: satu sandal, tangan di kepala. "Udan pisan. Lengkap."
- Pesananmu yang lama dan bajumu yang kotor disebut satu-satu, tidak bersamaan.

## Sambungan di luar folder ini

- `main.ts`: tiga import; `sandal:` di pilihan `Heat`; dua cabang di `loosen`; `purse`; `life.onSay`; `benda.calm()` dan `orang.calm()` di `calm`; dua konstruktor lalu `sambung`; `orang: orang.bagian()` di `Saves`; `onTrouble` (`benda.tembak`, `orang.tetangga.ribut`); `benda.tekan()` di tombol klakson; di `tick` `orang.update` lalu `benda.update` sesudah `penadah.update`, `orang.gesture` sesudah `penadah.gesture`, `benda.gesture` sesudah `cabins.update`; keduanya di `window.__c`.
- `heat.ts` 2 baris (`sandal`), `life.ts` (`sapa`, `tawarkan`, `beliLagi`, `santai`, `segar`, tamu gerobak waktu hujan, pesanan terakhir sebelum tutup), `pickups.ts` (`uang`, `angkat`, `milik`), `poses.ts` (dua ekspor), `types.ts` (`santai`).
- `traffic.ts` (`lend` dan `self`: kendaraan yang disetir sebentar oleh `pengendara.ts`, tetap di `movers`), `penadah.ts` 1 baris, `sky.ts` (naik turunnya hujan, cahaya lebih dulu), `hud.ts` (balon).
- `main.ts`, tambahan perbaikan: `life.onSay` membawa kalimatnya, `life.segar`, dan lapak tutup selalu kalah dari kendaraan di pilihan tombol E.
- Tersimpan: buku parkir, warung, dan gang di bagian `orang`; kotor dan helm di `flags`. Simpanan lama tetap bisa dimuat.

## Mengetes, masing-masing setengah menit

Di konsol peramban waktu dev, `c = __c`. Tanpa `pasti` dan sejenisnya kemunculannya acak.

| Detail | Caranya |
| --- | --- |
| Juru parkir | `c.orang.parkir.pasti = true`. Turun dari motor di Jalan Manut, jalan 15 m, kembali, naik. Diam 3 detik = bayar, langsung pergi = utang. Utang: ulangi |
| Kardus | Sesudah bayar sekali, lewat dua jam game, parkir lagi siang hari, tunggu 15 detik |
| Uang jatuh | `c.orang.uang.pasti = true; c.orang.uang.paksa = 1` (jujur) atau `0` (kabur), lalu `c.orang.uang.rontok(.1)` dan jalan terus |
| Senggol jajan | Siang di dekat gerobak, cari yang bawa tusukan atau gelas, lari (Shift) menabraknya. Diam, atau pergi |
| Warung ingat | Beli, `c.state.skip(4)`, datang lagi ke lapak yang sama |
| Tetangga | Jalan 20 m di gang, `c.state.skip(24)`, ulangi tiga kali. Marah: `c.orang.tetangga.ribut(c.pos.x, c.pos.z)` lalu jalan |
| Sandal | Curi motor yang pemiliknya dekat, kabur pelan waktu dia 5 sampai 24 m di belakangmu. Lebih pasti: `c.orang.sandal.minta(orang, motor, () => {})` sambil jalan di atas 3 m/detik |
| Klakson | Masuk gang naik motor, F sekali, lalu tahan F lima detik |
| Mesin | Jalan 400 m, turun, berdiri di dekatnya. Pagi: `c.sky.time = 6` |
| Kucing | `c.benda.kucing.coba(motor)` dengan `motor` dari `c.rides.all`, lalu dekati dan naik |
| Baju kotor | `c.benda.kotor.kena(.6, false)`, lalu dekati penjual |
| Hujan | `c.sky.rainTarget = 1`, tunggu 30 detik. Langsung deras: `c.sky.rain = 1` juga. Reda: `0`, 28 detik |
| Pengendara dan pistol | `c.state.give('pistol')`, berdiri di dekat lampu atau kendaraan yang berhenti |
| Helm | Naik motor pelan melewati petugas yang jalan kaki. Ulang: `delete c.state.d.flags.helm` |

Hitungan untuk tes: `c.orang.biaya`, `c.benda.cost`, `c.orang.p.giliran.catat`, `c.orang.tetangga.catat`, dan `stats` di tiap detail tim benda.

## Seberapa sering

Dicoba 25 Des 2026 dengan pemain otomatis yang memakai tombol asli, di peta lama: pagi 205 detik, siang 161 detik, sore hujan 204 detik, dan jalan kaki 98 detik. Jumlahnya 11 menit main, bukan 15 menit sekali jalan.

| Detail | Yang ketemu | Setelan sekarang |
| --- | --- | --- |
| Juru parkir | Pagi sekali, siang sekali, dua-duanya dibayar. Yang sore dipaksa muncul oleh tes | `PARKIR.datang` .7 (tadinya .8), langganan .9 (tadinya .95), `PARKIR.jalan` .75 |
| Pembawa jajan di bawah 13 m | Pagi 2, siang 1, jalan kaki 3 | tidak diubah |
| Kucing di dekatmu | Pagi 1, siang 0, jalan kaki 1. Sebelum diubah: 1 dalam sekitar 1.000 detik | di kendaraanmu tiap 260 sampai 560 detik, motor orang dipilih dari 9 yang terdekat |
| Tawaran pesanan lama | Sekali tiap datang. Sebelum diubah, terulang 75 detik sesudah beli | `KENYANG` 2,5 jam game |
| Uang jatuh habis belanja | Sekali dalam semua putaran tanpa paksaan | tidak diubah |
| Hujan sendiri | Hari 1 sampai 16: hujan di 10 hari, kering di 6 hari. Yang pertama sekitar menit ke-12 | `cuaca.ts` |

Angkanya kecil, satu putaran per waktu. Anggap sebagai kira-kira.

## Ongkos

Waktu prosesor semua detail bersama per frame, gambar tidak dihitung. Batasnya rata-rata 0,4 ms.

| Keadaan | Rata-rata, setelan sedang |
| --- | --- |
| Kering, 15 detik | 0,20 |
| Hujan mulai, 35 detik | 0,26 |
| Hujan reda, 35 detik | 0,22 |

Diukur sesudah perbaikan, waktu laptop sedang penuh oleh tim lain (beban sekitar 22 di 11 inti). Sebelum perbaikan, waktu laptop lebih sepi: 0,08 kering dan 0,21 di awal hujan. Dengan juru parkir aktif pernah 0,36 kering dan 0,50 di awal hujan. Itu di atas batas 0,4. Sesudah itu tempat berdirinya cuma dihitung dua kali sedetik, tapi keadaan dengan juru parkir aktif belum diukur ulang. Setelan rendah dan tinggi juga belum. Puncak satu frame sekitar 5 ms di awal hujan.

## Perbaikan 25 Des 2026

Dua penguji menemukan 20 hal. Yang diperiksa lagi di permainan yang jalan, dengan tombol asli:

| Hal | Sebelum | Sesudah |
| --- | --- | --- |
| Rebut motor dengan pistol | Motor yang sama ada di dua tempat, bergeser 2 sampai 2,8 m | 6 dari 6 tidak dobel, bergeser paling jauh 0,4 m |
| Rebut mobil dengan pistol | Mobil jalan terus waktu sopirnya ditarik | 4 dari 4 diam. Tanpa pistol 1 dari 2 masih bergeser 0,7 m waktu sopirnya ditarik, sebabnya belum dicari |
| Pengendara yang putar balik | Tembus, tidak bisa ditembak atau direbut | Mengerem 1,6 m di depanmu, kena tembak jatuh, direbut 2 dari 2 |
| Tetangga pulang | Hilang di depan mata, 7,5 m | Hilang sesudah tertutup rumah, atau jadi pejalan biasa |
| Uang dari yang jujur | 8.000 hilang kalau dia terganggu | Kembali ke saku, atau tergeletak lagi |
| Hujan | Penuh dalam 4 detik | Tetes pertama 1,4 detik, deras mulai 11 detik, penuh 29 detik. Reda 28 detik, emperan kosong 15 detik sesudahnya |
| Aba-aba juru parkir diikuti | Menyuruh maju ke pohon | 0 tabrakan dari 10. Di putaran kedua 2 dari 10, dua-duanya mobil yang ada sopirnya |
| Pose orang yang sudah tidak ada | 12 sampai 20 | 0 |
| Juru parkir dobel | Kembar, 11,6 m | Orang yang sama kembali |
| Kalimat sama dalam 25 detik | Ada | 0 dari 22 kalimat dalam 80 detik, balon tidak bertindihan |
| Pesan sebelum lapak tutup | Ditinggal | Dilayani: "Terakhir ini, Mas, terus tutup." |

## Yang belum ada atau belum dilihat

- Belum dicoba di peta besar yang baru. Tidak ada koordinat tetap di kode, tapi emperan, gang, dan jalan parkir harus dilihat lagi di sana.
- Suaranya (peluit, tik-tik mesin, sandal, kucing) belum pernah didengar orang.
- Pintu rumah tidak bergerak waktu tetangga masuk.
- Pengendara tidak menepi untuk memakai jas hujan.
- Pemain tidak punya helm, jadi teguran petugas tidak bisa dituruti.
- Uang yang masih tergeletak di jalan tidak ikut tersimpan. Simpan lalu muat pada saat itu: uangnya hilang.
- Sandal: di pencurian sungguhan belum pernah terlempar. Dicoba 3 kali sampai naik, pemiliknya keluar terlambat atau terlalu jauh. Terbang dan jatuhnya dilihat dari adegan yang dipanggil tes.
- Pemain pindah jauh tepat waktu uangnya diserahkan: uangnya tidak kembali ke saku. Apakah tergeletak di tempat itu belum diperiksa.
- Juru parkir melihat kendaraan yang ada di tempatnya sekarang, tidak memperkirakan yang sedang datang.
- Pejalan biasa (bukan dari folder ini) masih bisa menembus pot dan kursi plastik.
- Klakson gang waktu hujan dilihat di tes sendiri. Di putaran sore pemain otomatis tidak sampai ke dalam gang.
- Aba-aba kiri dan kanan waktu mundur belum diperiksa. Belok dan stop waktu maju sudah.
- Ditabrak kendaraan lain (bukan pemain) di tengah adegan belum dicoba.
- Juru parkir kadang memberi aba-aba baru 0,9 detik sesudah yang lama, jadi balonnya cepat berganti. Orang yang sama memang boleh menyambung ucapannya sendiri.
- Hujan yang datang sendiri tidak diminta di rancangan. Perlu diputuskan tetap atau dimatikan.
