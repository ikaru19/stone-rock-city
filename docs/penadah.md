# Penadah: Cak Karat dan halaman "Barang Nemu"

Bagian 2 dari docs/mekanik-detail.md. Semua ditulis di salinan ini, proyek asli tidak disentuh.

## Berkas

| Berkas | Isi |
| --- | --- |
| `src/game/penadah.ts` (baru) | orangnya, taksiran, tawar-menawar, bayar, dorong, pasar, kepercayaan, buku 10 jenis, hadiah, warna baru di lalu lintas, pemilik lama, simpan dan muat |
| `src/game/penadah-halaman.ts` (baru) | halamannya: pagar seng, gerbang, gubuk, papan kapur, tumpukan pintu dan ban, anjing "Alarm", lampu, benda padat |
| `src/main.ts` | 11 sambungan pendek, lihat bawah |
| `src/game/combat.ts` | `purse`: berapa yang jatuh dari saku orang ini (2 potongan) |
| `src/game/minimap.ts` | `more`: tanda dari modul lain, tampil di peta kecil dan peta besar (3 baris) |
| `src/game/poses.ts` | `export type Clip` dan `morePoses(...)`: gerakan yang cuma dipakai satu modul (3 baris) |

## Sambungan di main.ts (cari teksnya, jangan nomor barisnya)

1. `import { Penadah } from './game/penadah'`
2. `loosen`: `else if (a.by === 'penadah' || a.by === 'pemilik') penadah.lose(a)` sebelum `else pol.lose(a)`
3. `see()`: `if (p && !p.driver && !penadah.milik(p))`, supaya yang sudah dijual tidak bisa dinaiki lagi
4. sesudah `missions.warm()`: `const penadah = new Penadah({...}); mini.more.push(penadah.tanda)`. Harus sebelum `const sheet = { ...mini.sheet ...}`
5. `Saves`: bagian `penadah`. Simpanan lama yang belum punya bagian ini tidak dianggap rusak
6. tombol klakson: `penadah.klakson()`
7. `tick`: `penadah.update(dt, now)` tepat sesudah `rides.update(dt, now)`
8. `tick`: `penadah.gesture(dt)` tepat sesudah `drivers.gesture(dt)`
9. `window.__c`: `penadah`
10. `tick`, baris `strike(me, ...)`: `penadah.tangan || hero.pose`, supaya tanganmu menadah waktu dibayar
11. `new Combat(...)`, bagian `help`, sesudah `stall`: `purse: a => penadah.dompet(a),`. Dia punya dompet sekecil itu sekali sehari; `undefined` untuk orang lain

Di dalam sambungan 4 ada lima fungsi yang harus ikut:

- `naik`: membatalkan naik ke kendaraan yang baru disepakati, dan bilang apakah pintunya masih bergerak
- `pandang`: arah kamera
- `layar`: titik di dunia jadi titik di layar, supaya kotak pertanyaan tidak menutupi mukanya
- `ditahan`: kamu sedang ditangkap, pingsan, atau ada surat di layar. Selama itu dia tidak berdagang
- `lawan`: orang ini sedang dipegang `combat`

## Untuk tim lain

**Cacat tambahan** (pintu copot, kaca pecah, spion). Dipanggil tiap kali dia mulai menaksir:

```ts
penadah.cacatLain(r => pintuHilang(r) ? [{
  di: [r.car!.m.spec.W / 2, .2, .8],   // meter dari tengah kendaraan: ke kiri, ke depan, ke atas
  teks: 'Lho, pintunya mana?',          // yang dia ucapkan
  catat: 'pintu hilang',                // dua tiga kata di buku catatan
  potong: .16,                          // bagian harga yang hilang, 0 sampai 1
  cara: 'lihat',                        // 'ketuk' | 'lampu' | 'lihat'
}] : [])
```

**Peta baru.** Taruh landmark di `nama.json` dengan `"penadah": true` (x, z = tengah halaman; boleh `a` = arah ke jalan, `w` 19 sampai 26, `d` 16.6 sampai 22). Tanpa `a` dia menghadap jalan terdekat sendiri. Kalau tidak ada landmark, dipakai satu tempat cadangan `CADANGAN` di `penadah-halaman.ts` (sisi barat Jalan Berantas). Tidak ada koordinat lain.

**Kendaraan baru** di `SPECS` ikut terjual: harganya dihitung dari ukurannya kalau belum ada di `JENIS`. Nama yang mengandung polisi, reksa, patroli, ambulan, damkar, pemadam ditolak dan tidak pernah muncul di papan.

**Angka** ada di dua tempat: `JENIS` (harga dasar) dan `DAGANG` (semua yang lain). Harga dasar sekarang 19 sampai 36 ribu, yang ada di papan 1.6 kalinya, untuk langganan 2.1 kalinya. Tawar menambah 8 sampai 16 persen.

**Kalau ada yang memotong pekerjaannya** (dipukul, tembakan, polisi, kamu pergi jauh, simpanan dimuat), semua lewat satu pintu: `henti()`. Barang yang sudah dibeli tetap di tempatnya (`beli`, `stok`), uang yang belum sampai jadi `d.utang`, dan `berikut()` meneruskannya nanti. Jangan menghapus kendaraan di luar `lepas()`.

## Mengetes

```sh
A=/private/tmp/claude-501/s/329762847992/scratchpad/penadah/alat
sh $A/server.sh nyala kerja 5401
sh $A/kerja/jl.sh p1     # curi motor, datang bawa polisi, ditaksir, ditawar, dibayar, didorong
sh $A/kerja/jl.sh p3     # naik lagi waktu sepakat, tembakan, dipukul waktu menghitung, utang besoknya
sh $A/kerja/jl.sh p4     # muat simpanan waktu dibayar, simpan sendiri, tawar lalu kabur, tengah malam, papan 37 hari
sh $A/kerja/jl.sh p6     # terkunci di belakang, menghalangi gerbang, stiker
sh $A/server.sh mati kerja
```

Putaran 2 memakai `sh $A/p2/jl.sh <nama>`: `q1` parkir dan berdiri menempel, `q2` ditangkap, `q3` dirampok, `q4` di tepi, dua kendaraan, salam pulang, `q5` halaman dan stiker, `q6` tawar, pemilik lama, sisi kotak, `q7` tempat sempit dan stiker tiap jenis, `q8` pintu lama ditabrak, `q9` stiker pikap dan biaya.

`p2` motor rebah, `p5` klakson dan ditabrak, `p7` sampai `p10` kotak pertanyaan, hadiah, ditangkap, pingsan, stiker semua mobil. Awalan bersama ada di `pra.js`. Gambarnya `alat/kerja/p*.jpg`.

## Yang belum

- Yang lewat besoknya adalah kendaraan sejenis di lalu lintas yang dicat ulang saat tidak terlihat, bukan benda yang sama.
- Dia buka 24 jam. Tidak ada jam tutup.
- Ambulans dan mobil polisi baru dites dengan kendaraan biasa yang diberi nama itu.
- Yang tersisa dari putaran ini ada di `SERAH.md`.
