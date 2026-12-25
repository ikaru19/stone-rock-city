# Orang baru: 17 tokoh tambahan

**Permintaan user, 25 Des 2026 jam 10.20:** "tambah model orang juga", dengan daftar di bawah ini. Gaya tubuh, wajah, dan kain harus sama dengan 40 tokoh di `cast.html` yang sudah dia setujui.

## Aturan
- **Siluet dulu.** Dari 25 meter, tanpa nama, orang harus langsung tahu ini siapa. Kalau cuma beda warna baju, gagal.
- **Tiap tokoh punya 12 versi** (`VARIANTS`) yang benar-benar beda: badan, wajah, rambut, umur, warna. Bukan satu orang kembar.
- **Hormat.** Yang dijadikan bahan bercanda itu kebiasaan dan keadaan, bukan suku, agama, atau pekerjaan orang. Cak sate Madura itu jago dan bangga dengan satenya: tidak ada lelucon soal senjata, besi tua, atau logat yang dibuat-buat. Pastur dan biksu tidak pernah jadi lelucon: mereka ramah, tenang, kalimatnya hangat.
- **Tanpa lambang asli:** tidak ada lambang negara, kesatuan, klub bola, partai, merek baju, atau nama orang. Loreng, kaus bola, rompi, dan logo semuanya gambar kita sendiri.
- Semua orang dewasa. Anak punk dan anak motor umurnya 19 tahun ke atas.
- Kunci baru ditaruh **paling akhir** di `ALL` (`src/cast/kinds.ts`, sesudah `SELF`), karena urutan menentukan rupa tokoh lama. Tokoh lama tidak boleh berubah sedikit pun.
- Yang umum sering lewat, yang khas jarang tapi di tempat yang pas. Jangan sampai satu jalan isinya pawai kostum.

## Tim warga (`src/cast/warga-baru.ts`)
| kunci | siapa | rupa | di mana dan kelakuannya |
|---|---|---|---|
| `sate` | Cak Sate Madura | kaus garis merah putih, baju luar hitam longgar terbuka, celana hitam longgar, peci atau ikat kepala, kumis (tidak semua) | berdiri di belakang gerobak sate, **mengipas betulan**, asap naik, bara menyala malam hari. Sore sampai malam. Bisa dibeli satenya (menambah stamina lewat toko yang ada) |
| `paklek` | Warga lokal, bapak-bapak yang **tidak gendut** | badan kering atau sedang, kaus partai kosong atau kemeja kotak lengan digulung, celana kain, sandal jepit, kadang topi atau jaket tipis karena dingin | **paling umum** di kampung, warung kopi, pinggir jalan, naik motor. Yang gendut (`bapak`) jadi lebih jarang |
| `bulik` | Ibu-ibu **tidak berkerudung** | rambut sebahu, dikuncir, dicepol, atau keriting pendek; daster batik, blus dan celana, atau kaus dan rok; dompet panjang | umum: belanja, nyapu, ngobrol di depan rumah, dibonceng |
| `bola` | Warga pakai baju bola | kaus bola klub karangan kita, nama punggung lucu, celana pendek atau training, sandal | umum sore dan malam: lapangan, warung, naik motor. Laki dan perempuan, muda dan tua |
| `okb` | OKB, orang kaya baru | semuanya baru dan semuanya mengilap: kemeja motif ramai merek karangan, kacamata besar, kalung dan jam emas, tas kecil, sepatu masih ada labelnya | hotel, tempat wisata, turun dari Arogan atau Pejabat, foto-foto, bicara keras soal harga |
| `kopdes` | Pegawai Kopdes | kaus kerah putih dengan garis merah, tulisan KOPDES, kartu nama, pulpen di telinga, celana kain | balai desa dan toko koperasi, naik Mobil Kopdes, angkat karung beras |

## Tim gaya (`src/cast/gaya.ts`)
| kunci | siapa | rupa | di mana dan kelakuannya |
|---|---|---|---|
| `gym` | Gym rat | dada dan lengan besar, kaki lebih kecil, kaus kutang longgar, celana pendek, botol kocok, handuk di leher | jalan dengan lengan tidak bisa rapat, berkaca di jendela mobil. Kuat kalau berkelahi, napasnya pendek |
| `skena` | Bocah skena (dewasa muda) | kaus kebesaran, celana lebar, topi rajut atau topi ember, kacamata tipis, tas kain, kamera kecil di leher; perempuan dan laki | depan kafe, duduk lesehan, memotret kucing dan tembok, naik Tawon Metik |
| `punk` | Anak punk | rambut mohawk atau dicat, rompi penuh tambalan dan peniti, celana ketat robek, sepatu bot, ukulele | perempatan, emperan, tidur siang di taman. Kelihatan galak, ternyata sopan |
| `offroad` | Offroader | topi rimba, rompi banyak saku atau kemeja lapangan, celana gunung penuh lumpur, sepatu bot, sarung tangan, tali derek di bahu | tepi hutan, jalan tanah, bengkel, warung di atas. Naik Wedhus, bajunya berlumpur |
| `anakmotor` | Anak motor | jaket klub karangan kita, celana jin, sepatu, helm dijinjing atau di siku, sarung tangan; perempuan juga ada | malam: berkumpul di deretan motor, duduk di atas jok, memanaskan mesin; naik Siluman, Mia, Jangkrik |

## Tim seragam (`src/cast/seragam.ts`)
| kunci | siapa | rupa | di mana dan kelakuannya |
|---|---|---|---|
| `pastur` | Pastur | kemeja hitam berkerah putih kecil, celana hitam, kadang jaket; atau jubah putih di dekat gereja | dekat gereja, menyapa warga, naik motor biasa. Tua dan muda |
| `biksu` | Biksu | jubah cokelat atau jingga, satu bahu terbuka, kepala dicukur, tas kain, sandal | dekat vihara, jalan pagi beriringan dua atau tiga orang, tenang; orang menunduk memberi salam |
| `pnshijau` | PNS baju hijau | seragam hijau lapangan, kartu nama, peci atau topi, sepatu hitam; laki, perempuan, dengan dan tanpa kerudung | kantor desa, kantor pemerintah, warung waktu jam kerja, naik Kunker atau motor |
| `tentara` | Tentara | loreng **pola kita sendiri**, tanpa tanda kesatuan, baret atau topi, sepatu bot, badan tegap, langkah tegas | pos, warung, naik truk hijau, bantu warga dorong mobil. Tidak pernah mulai ribut; kalau dipukul, lawan yang paling berat di jalan. Tidak membawa senjata |
| `dokter` | Dokter | jas putih, stetoskop, kemeja rapi, kartu nama; laki dan perempuan, dengan dan tanpa kerudung | rumah sakit dan klinik, warung kopi seberangnya, selalu ditelepon. Kalau pemain pingsan, dia yang menunggu |
| `mbg` | Pegawai MBG | celemek, penutup rambut, masker di dagu, sarung tangan, sepatu bot karet, tulisan MBG versi kita | pagi: dapur, menurunkan kotak makanan dari Mobil MBG, sesudah itu duduk kecapekan. Adegan sekolah selalu tenang, tidak pernah ada kekerasan |

## Yang harus ikut
Wajah dan rambut dari alat yang ada (`mix.ts`, `manes.ts`), gaya jalan sendiri (`air.ts`, `style`), barang bawaan (`gear`), jam keluar, tempat, keberanian, kalimat kalau disenggol, dipukul, ditodong, ditolong; siapa naik dan menyetir apa (`casting.ts`: `RIDERS`, `WHEEL`, `DUTY`), kunci kendaraan baru dibaca kalau sudah ada (`docs/KENDARAAN.md`); versi jauh; halaman `cast.html` menampilkan semuanya. Memori baju tetap di bawah batas `wardrobe.ts`, dan waktu gambar tidak naik lebih dari 0,3 ms dengan jumlah orang yang sama.
