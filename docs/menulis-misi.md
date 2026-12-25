# Menulis misi CunRaMor

Panduan ini untuk yang menulis cerita. Tidak perlu mengerti mesin gamenya. Satu misi adalah satu berkas berisi data dan obrolan.

Misi yang enak ditiru: `antar-bunga` (pendek, pakai batas waktu) dan `nagih-utang` (dua jalan keluar, dan kotanya ingat pilihanmu).

## Mulai dari sini

1. Buka folder `src/game/missions/`.
2. Salin salah satu misi itu, lalu ganti nama berkasnya. Contoh: `kunci-pos.ts`. Pakai huruf kecil dan tanda hubung.
3. Ganti `id`, orang, langkah, dan obrolannya.
4. Simpan. Game memuat ulang sendiri dan misinya langsung ada. Tidak ada daftar yang perlu diisi.
5. Datangi orangnya di kota. Misi yang siap diambil punya umbul-umbul hijau putih dan tanda di peta.

Kalau ada yang salah tulis, misinya tidak muncul dan game yang lain tetap jalan. Lihat bagian [Kalau misinya tidak muncul](#kalau-misinya-tidak-muncul).

## Satu contoh lengkap

Salin semuanya ke `src/game/missions/kunci-pos.ts`, dan misinya bisa langsung dimainkan. Ini juga cuma contoh.

```ts
import type { Misi } from '../mission'

const misi: Misi = {
  id: 'kunci-pos', judul: 'Kunci pos ronda', contoh: true,
  pemberi: 'pak-rt',
  kapan: { jam: [6, 21], panas: 0 },

  orang: {
    'pak-rt': { nama: 'Pak RT', di: 'gang-mawar', rupa: { seed: 12, female: false, age: .7, head: 'peci', outfit: 'batik' } },
    'mas-dul': { nama: 'Mas Dul', di: 'gang-kenanga', rupa: { seed: 31, female: false, age: .3, head: 'cap', outfit: 'tee' } },
  },

  langkah: [
    { id: 'minta', jenis: 'bicara', dengan: 'pak-rt', obrolan: 'minta', tujuan: 'Ngobrol sama Pak RT', cabang: { mau: 'cari', nanti: 'batal' } },
    { id: 'cari', titik: 'Dari Gang Mawas', jenis: 'bicara', dengan: 'mas-dul', obrolan: 'tanya', tujuan: 'Cari Mas Dul di Gang Kenangan', cabang: { kopi: 'kopi', nunggu: 'nunggu' } },

    // cara pertama: keluar uang, cepat
    { id: 'kopi', jenis: 'beli', barang: 'kopi', harga: 5000, di: { x: 114, z: 30 }, tujuan: 'Belikan Mas Dul kopi', hasil: { pandangan: { 'mas-dul': 1 } }, lanjut: 'kunci' },
    // cara kedua: gratis, tapi nunggu
    { id: 'nunggu', jenis: 'tunggu', detik: 20, di: 'gang-kenanga', sambil: 'ingat', tujuan: 'Tunggu Mas Dul ingat-ingat' },

    { id: 'kunci', titik: 'Dari Gang Kenangan', jenis: 'ambil', barang: 'kunci', di: { x: 112, z: 33 }, tujuan: 'Ambil kunci di bawah pot' },
    { id: 'balik', jenis: 'serahkan', barang: 'kunci', ke: 'pak-rt', obrolan: 'beres', tujuan: 'Balikin kunci ke Pak RT', lanjut: 'selesai' },
  ],

  hasil: { uang: 20000, dunia: { 'pos-buka': true }, pandangan: { warga: 1 } },
  sesudah: [{ siapa: 'pak-rt', kalau: { dunia: { 'pos-buka': true } }, sapa: ['Posnya sudah buka. Yang jaga belum ada.'] }],

  obrolan: `
== minta
[kamera dua]
Pak RT (bingung): Mas, kunci pos ronda hilang. Malingnya nanti nggak ada yang nangkap.
Kamu: Lho, yang jaga siapa, Pak?
Pak RT: Mas Dul. Kuncinya juga dia yang bawa.
? Saya carikan -> pamit
? Lagi repot, Pak => nanti

== pamit
Pak RT: Orangnya di Gang Kenangan. Jangan dimarahi, dia gampang ngantuk.
=> mau

== tanya
Mas Dul (ngantuk): Kunci? Sebentar, tak ingat-ingat dulu.
? Tak belikan kopi, biar melek => kopi
? Ya sudah, tak tunggu => nunggu

== ingat
Mas Dul: Bukan di saku. Bukan di sarung.
Mas Dul (senang): Oh, di bawah pot! Biar nggak hilang.

== beres
Pak RT (lega): Nah, ini. Ketemu di mana?
Kamu: Di bawah pot, Pak.
Pak RT: Pot yang mana? Oh, nggak usah. Nanti hilang lagi potnya.
`,
}
export default misi
```

Baris terakhir, `export default misi`, wajib ada.

## Isi satu misi

| Bagian | Isinya |
|---|---|
| `id` | Nama unik, sama dengan nama berkas. Jangan diganti setelah game dipakai main, karena simpanan pemain mengingat nama ini. |
| `judul` | Judul yang dilihat pemain. |
| `contoh` | `true` kalau bukan cerita. Di layar muncul tulisan "(contoh)". Untuk cerita asli, hapus baris ini. |
| `pemberi` | Siapa yang memberi misi. Harus ada di `orang`. |
| `kapan` | Syarat supaya misinya ditawarkan. Lihat [Syarat](#syarat). |
| `ulang` | Boleh dikerjakan lagi setelah sekian jam di game. Tanpa ini, misi cuma sekali. |
| `tempat` | Nama tempat khusus misi ini. |
| `orang` | Semua orang di misi ini. |
| `kendaraan` | Kendaraan yang disiapkan untuk misi ini. |
| `langkah` | Urutan yang dikerjakan pemain. |
| `gagal` | Aturan gagal tambahan. |
| `tumbang`, `ditangkap` | Yang terjadi kalau pemain tumbang atau ditangkap. |
| `hasil` | Hadiah dan perubahan setelah misi selesai. |
| `sesudah` | Orang yang masih ada setelahnya, dan sapaannya. Di sini pilihan pemain terasa. |
| `obrolan` | Semua percakapan. |

### Tempat

Pakai nama yang sudah ada, atau titik sendiri: `{ x: 114, z: 30 }`.

Nama yang sudah ada: `alun-alun-selatan`, `alun-alun-utara`, `plaza`, `pos-polisi`, `bundaran`, `jalan-munif`, `jalan-semeru-utara`, `jalan-kebun-timur`, `jalan-panderman`, `gang-melati`, `gang-kenanga`, `gang-mawar`, `barang-nemu` (depan gerbang Cak Karat).

Lebih baik pakai nama. Kalau petanya nanti membesar, cukup angka di `TEMPAT` yang digeser dan semua misi ikut.

Mencari titik sendiri: jalan ke tempatnya di game, buka Console di browser, lalu ketik `[__g.hero.x, __g.hero.z]`. Tambahkan `a` kalau arah hadapnya penting: `0` ke selatan, `1.57` ke timur, `3.14` ke utara, `-1.57` ke barat.

### Orang

```ts
'bu-sri': { nama: 'Bu Sri', di: 'jalan-munif', berani: .3, rupa: { seed: 211, female: true, age: .6, head: 'hijab', outfit: 'gamis' } },
```

- `seed` angka bebas. Angka yang sama selalu menghasilkan orang yang sama.
- `rupa` lain yang sering dipakai: `female`, `age` (0 muda, 1 tua), `head` (`short`, `side`, `long`, `bun`, `hijab`, `peci`, `cap`, `beanie`), `outfit` (`tee`, `polo`, `shirt`, `batik`, `jacket`, `vest`, `gamis`), `sarong`, `moustache`, `glasses`, `build` (0.85 kurus, 1.25 gemuk).
- `berani` 0 langsung menyerah, 1 hampir tidak pernah.
- Orangnya selalu dewasa. Untuk anak kecil tulis `kid: true` di `rupa`. Anak kecil boleh diajak bicara, tapi tidak bisa dipakai di `hadapi`, `ikuti`, dan `lindungi`.

### Kendaraan

```ts
kendaraan: { 'motor-sri': { nama: 'motor Bu Sri', jenis: 'motor', di: { x: 36, z: 43 } } },
```

Boleh ditambah `model` (misalnya `'gt'` atau `'tawon'`, daftarnya di `src/kendaraan`), `warna` (`'#c96a26'`), dan `curian: true`. Yang `curian` itu punya orang: menyalakannya dihitung mencuri, dan cuma yang begini yang mau dibeli Cak Karat.

`jenis` cuma `'motor'` atau `'mobil'`.

## Semua langkah

Setiap langkah punya `id`, `jenis`, dan `tujuan`. `tujuan` adalah kalimat pendek di layar, usahakan di bawah 58 huruf.

| `jenis` | Pemain harus | Isinya |
|---|---|---|
| `pergi` | Datang ke satu tempat | `ke`. Boleh: `jarak` (meter), `naik` (harus naik kendaraan apa) |
| `naik` | Naik kendaraan | `apa` |
| `antar` | Membawa kendaraan ke satu tempat, lalu turun | `apa`, `ke`. Boleh: `jarak` |
| `ambil` | Mengambil barang | `barang`, `di` |
| `jual` | Menjual kendaraan ke Cak Karat di Barang Nemu | `apa` |
| `serahkan` | Memberikan barang ke orang | `barang`, `ke` (orangnya). Boleh: `di`, `obrolan`, `cabang` |
| `ikuti` | Membuntuti tanpa ketahuan | `siapa`, `lewat` (daftar tempat). Boleh: `dekat` (8 meter, lebih dekat dia curiga), `jauh` (40 meter, lebih jauh dia hilang) |
| `lolos` | Lepas dari kejaran | Boleh: `mulai` (1 sampai 4, kejaran dimulai sekarang) |
| `hadapi` | Menggertak atau berkelahi | `siapa`, `cara` (`'gertak'` atau `'lawan'`). Boleh: `di`, `cabang` dengan `takut` dan `tumbang` |
| `bicara` | Mengobrol | `obrolan`. Boleh: `dengan`, `di`, `cabang` |
| `beli` | Membeli sesuatu | `barang`, `harga`, `di` |
| `tunggu` | Menunggu | `detik`, atau `sampai` (jam). Boleh: `di` |
| `lindungi` | Menjaga orang | `siapa`, dan `ke` (jalan bareng) atau `detik` (jaga di tempat). Boleh: `pengganggu` (0 sampai 3, biasanya 2), `di` |
| `pilih` | Memilih satu dari dua | `opsi`, tepat dua. Tiap opsi: `teks`, `lanjut`. Boleh: `di` |

Catatan kecil:

- `naik`, `apa`: nama kendaraan misi, atau `'motor'`, `'mobil'`, `'kendaraan'` untuk yang mana saja. Kalau kendaraan misinya hilang, yang sejenis juga boleh.
- `hadapi` dengan `'gertak'`: kalau orangnya sampai tumbang, misinya gagal. Dengan `'lawan'`, dia melawan balik, dan takut atau tumbang sama-sama beres. Dia datang memang mau ribut, jadi digertak butuh dua kali lebih lama daripada di langkah `'gertak'`.
- Orang yang sudah pindah tempat (diantar, dibuntuti): isi `di` di semua langkah sesudahnya. Tanpa itu, waktu misi diulang atau dimuat dia berdiri lagi di tempat awalnya.
- `bicara` tanpa `dengan`: telepon atau gumaman sendiri. Pemain tetap bisa jalan atau naik motor. Untuk telepon, pakai nama `Telepon` di obrolannya. Kalau yang menelepon Cak Karat, tulis `Cak Karat`.
- `jual`: tempatnya selalu Barang Nemu. Jual belinya sungguhan, jadi uang dari Cak Karat di luar upah misi. `apa` diisi `'motor'`, `'mobil'`, `'kendaraan'`, atau kendaraan misi yang `curian: true`.
- `beli` waktu uangnya kurang: yang ada diambil, sisanya dicatat sebagai utang di `dunia` dengan nama `utang-<id misi>`. Jadi pemain tidak pernah macet karena bokek.
- `tunggu` dengan `sampai`: pemain boleh menunggu sungguhan, atau tekan tombol supaya jamnya maju.
- `pilih` dengan `di` di dua opsinya: pemain memilih dengan cara pergi ke sana. Tanpa `di`: memilih dengan tombol 1 atau 2.

### Yang boleh ditambahkan ke semua langkah

| Tulis | Artinya |
|---|---|
| `lanjut: 'id-langkah'` | Pindah ke langkah itu. Tanpa ini, lanjut ke langkah di bawahnya. `'selesai'` menamatkan misi, `'batal'` membatalkan tanpa hukuman. |
| `titik: 'Dari warung Bu Sri'` | Titik ulang. Kalau gagal, pemain mulai lagi dari sini. Kalimatnya muncul sebagai "Ulang dari warung Bu Sri?" |
| `waktu: 240, habis: 'Nasinya keburu dingin.'` | Batas waktu dalam detik, dan alasan gagalnya. |
| `sambil: 'nama-bagian'` | Obrolan yang jalan sambil pemain terus bergerak. Tidak boleh berisi jawaban. |
| `hasil: { ... }` | Hasil begitu langkah ini beres. |
| `bubar: ['cak-jalu']` | Orang-orang ini lari begitu langkahnya beres, dan tidak balik sampai misinya selesai. |
| `kalau: { ... }` | Langkah ini dilewati kalau syaratnya tidak terpenuhi. Tidak berlaku untuk langkah pertama. |

## Syarat

Dipakai di `kapan`, di `kalau`, dan di `sesudah`. Semua yang ditulis harus terpenuhi.

| Tulis | Artinya |
|---|---|
| `jam: [18, 2]` | Dari jam 6 sore sampai jam 2 pagi |
| `hari: [5, 6]` | Sabtu dan Minggu. `0` itu Senin |
| `sesudah: ['kunci-pos']` | Misi itu sudah beres |
| `belum: ['kunci-pos']` | Misi itu belum beres |
| `uang: 50000` | Uangnya minimal segini |
| `panas: 1` | Tingkat dicari paling tinggi segini. `0` tenang, `4` paling dicari |
| `dunia: { 'pos-buka': true }` | Perubahan dari misi lain. Kalau belum pernah diisi, nilainya `false` |
| `pandangan: { warga: 2 }` | Kepercayaan minimal segini, dari -10 sampai 10 |

## Hasil

| Tulis | Artinya |
|---|---|
| `uang: 20000` | Upah, dibayar saat misi selesai |
| `uang: -5000` | Biaya, diambil saat itu juga. Kembali kalau misinya dibatalkan |
| `makan: 'nasi jagung'` | Dimakan di tempat. Efeknya sama dengan makanan di warung |
| `nyawa: 20` | Nyawa bertambah, dari 100 |
| `barang: 'kunci'`, `hilang: 'kunci'` | Barang misi masuk atau keluar dari tas |
| `dunia: { 'pos-buka': true }` | Kota mengingat ini. Bisa jadi syarat misi lain |
| `pandangan: { warga: 1, 'pak-rt': -1 }` | Orang makin percaya atau mulai jaga jarak |
| `pesan: 'Kenyang.'` | Satu kalimat pendek di layar |

`dunia`, `pandangan`, dan upah baru berlaku kalau misinya sampai selesai. Gagal di tengah tidak meninggalkan apa-apa.

## Menulis obrolan

Obrolan adalah teks biasa.

```
# catatan, tidak dibaca game
== nama-bagian
[kamera dekat]
Bu Sri (capek): Kalimat yang diucapkan.
Kamu: Jawaban pemain.
? Pilihan pertama -> bagian-lain
? Pilihan kedua => hasil
```

| Tulis | Artinya |
|---|---|
| `== nama` | Awal satu bagian. Nama ini yang ditulis di `obrolan` atau `sambil` |
| `Nama: kalimat` | Yang bicara. Namanya harus sama dengan `nama` di `orang`. `Kamu` untuk pemain |
| `Nama (suasana): kalimat` | Suasananya tampil kecil di samping nama |
| `? teks -> bagian` | Jawaban yang lanjut ke bagian lain |
| `? teks => hasil` | Jawaban yang menutup obrolan dengan satu hasil |
| `-> bagian` | Lanjut ke bagian lain tanpa bertanya |
| `=> hasil` | Tutup obrolan dengan satu hasil |
| `[kamera dua]` | Untuk kalimat berikutnya. `dua` dari samping, `dekat` ke yang bicara, `jauh` dari jauh, `tetap` kamera tidak pindah |

**Hasil** dihubungkan ke langkah lewat `cabang`. Kalau obrolannya bisa berakhir dengan `=> mau` dan `=> nanti`, langkahnya menulis `cabang: { mau: 'cari', nanti: 'batal' }`.

Kamera tidak wajib ditulis. Kalau ada tembok yang menghalangi, game mencari sudut lain sendiri.

Supaya enak dibaca: satu kalimat paling panjang sekitar 100 huruf, dan paling banyak empat jawaban. Pemain boleh melewati obrolan, jadi hal penting tulis juga di `tujuan`.

### Obrolan di berkas terpisah

Kalau yang memperbaiki kalimat tidak mau menyentuh berkas `.ts`, buat berkas teks dengan nama yang sama di folder yang sama. Contoh: `kunci-pos.txt` di samping `kunci-pos.ts`. Isinya persis seperti di atas, mulai dari `== minta`. Selama berkas itu ada, `obrolan` di dalam `.ts` tidak dipakai.

## Gagal dan mengulang

Kalau gagal, muncul alasan singkat dan dua pilihan: ulangi dari `titik` terakhir, atau nanti saja. Mengulang tidak memuat ulang game. Uang yang sudah keluar sejak titik itu dikembalikan.

Tanpa ditulis apa-apa, tumbang dan ditangkap berarti gagal. Alasannya bisa diganti, atau ceritanya dibelokkan:

```ts
tumbang: { teks: 'Kamu tumbang. Bungkusannya diamankan warga.' },
ditangkap: { lanjut: 'keluar-pos' },   // tidak gagal, tapi lanjut ke langkah ini
```

Aturan gagal tambahan:

```ts
gagal: [
  { kalau: 'panas', dari: 3, teks: 'Terlalu ramai. Semua orang lihat.' },
  { kalau: 'tumbang', siapa: 'mas-dul', teks: 'Mas Dul keburu tumbang.' },
  { kalau: 'jauh', dari: 'gang-kenanga', meter: 120, teks: 'Kamu pergi terlalu jauh.' },
],
```

Yang tidak perlu dipikirkan: tumbang, ditangkap, menyimpan di tengah misi, atau pergi jauh. Setiap langkah bisa dimulai lagi dari mana saja, dan game yang mengurusnya.

## Kalau misinya tidak muncul

Buka Console di browser. Kalau ada yang salah, alasannya tertulis di sana, misalnya:

```
Misi "kunci-pos" belum bisa dipakai:
- langkah "cari": orang "mas-dull" tidak ada
- langkah "cari": hasil "kopi" dari obrolan belum ada di "cabang"
- langkah "nunggu" tidak punya jalan ke "selesai"
```

Kalau tidak ada pesan apa-apa, biasanya syarat di `kapan` belum terpenuhi. Untuk mencoba, kosongkan dulu: `kapan: {}`.

## Sebelum bilang selesai

- Mainkan setiap cabang sampai tamat.
- Sengaja gagal sekali di setiap `titik`, lalu ulangi.
- Datangi lagi orangnya setelah selesai. Sapaannya cocok dengan pilihan tadi?
- Baca obrolannya keras-keras. Kalau tidak enak diucapkan, ganti.
