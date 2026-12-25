# Kendaraan: bentuk, berat, kuat, kencang

**Kata user, 25 Des 2026 jam 09.39** (diringkas, daftar aslinya dari dia): model mobil dan motor dibenerin supaya seperti yang benar-benar lewat di Batu, dan "ada sistem mobilnya berat sama kuat, dan kencangnya harus beda beda ya!"

**Aturan bentuk.** Orang Batu harus langsung bilang "oh, itu mobil anu" dari siluetnya: panjang moncong, tegak atau rebahnya kaca, garis jendela, letak roda, bentuk lampu. **Tapi tanpa lambang, tanpa tulisan merek, tanpa nama asli.** Nama di game selalu nama kita. Nama asli di tabel ini cuma untuk pembuatnya, tidak pernah muncul di layar atau di kode yang dibaca pemain. Foto cuma untuk dilihat, tidak disimpan dan tidak dijiplak.

## Mobil
| kunci | nama di game | siluet acuan | catatan |
|---|---|---|---|
| `juragan` | Juragan | Mitsubishi L300 pikap | hidung rata, sopir duduk di atas roda depan, bak lebar. **Paling banyak di jalan Batu.** Muatan: sayur, apel, kaleng susu, kosong |
| `kopdes` | Mobil Kopdes | model Juragan yang LAMA (`pickup` sekarang), jangan dibuang | **putih saja**, tulisan KOPDES di pintu, cuma untuk koperasi desa |
| `mpv` | Arisan | Isuzu Panther lawas (kotak, 1990-an) | kaca samping besar, ban serep di belakang |
| `gt` | Arisan GT | Toyota Calya | kecil tapi tujuh kursi, moncong pendek |
| `reborn` | Arisan Reborn | Toyota Kijang Innova Reborn | panjang, garis jendela naik ke belakang. Dipakai juga oleh Mobil Reksa dan mobil dinas |
| `hatch` | Kutilang | Honda Brio | pendek, pantat tegak, kaca belakang besar |
| `sedan` | Pejabat | tetap yang sekarang | user: "sedannya oke" |
| `suv` | Arogan | Toyota Fortuner VNT | tinggi, lebar, spatbor besar. Sopirnya suka mepet |
| `jip` | Wedhus | Suzuki Jimny JA11 | kotak, jarak roda pendek, ban serep di pintu belakang, paling jago nanjak dan tanah. Acuan dari proyek user: `scratchpad/kendaraan/acuan/jimny_sj410.png` dan `jimny_side.txt` |
| `angkot` | Angkot | Suzuki Carry angkot Batu | **biru saja**, pintu samping terbuka, bangku berhadapan, kode trayek kita sendiri |
| `karib` | Karib | Suzuki Carry pribadi | bentuk yang sama dengan angkot, untuk warga: kaca samping, warna-warni, pintu geser tertutup |
| `truk` | Truk Kuning | truk bak kayu, kepala kuning standar Indonesia | bak kayu atau besi, terpal, lukisan dan tulisan lucu buatan kita di bak belakang. Lewat di jalan besar |
| `bis` | Bis Pariwisata | bis kecil tiga perempat | tulisan PARIWISATA besar di kaca depan dan samping, gorden, nama rombongan lucu. Banyak di akhir pekan dan dekat tempat wisata |
| `mbg` | Mobil MBG | mobil bak kecil dengan kotak makanan | tulisan MBG, kepanjangan versi kita sendiri, tanpa lambang resmi. Jalan pagi ke sekolah, tidak pernah ada anak di dekat yang kasar |

## Motor
Capung 110 dan Belalang 125 **dibiarkan**.
| kunci | nama di game | siluet acuan | catatan |
|---|---|---|---|
| `mia` | Mia 160 | Honda Vario atau Beat | matic, dek rata, **paling banyak di jalan** |
| `tawon` | Tawon Klasik | Vespa klasik tahun 70 sampai 80-an | bodi besi, setang dengan lampu bulat, ban serep |
| `tawon-lawas` | Tawon Lawas | Vespa tahun 50 sampai 60-an | lebih bulat, jok dua terpisah, lampu kecil, asap tipis |
| `tawon-metik` | Tawon Metik | Vespa matic (Sprint, Primavera, LX) | **tambahan user 25 Des 10.00 ("vesmet?"), wajib ada.** Bodi besi membulat dan mengilap, dek rata, buntut gendut, lampu depan bulat atau kotak, velg palang, warna pastel dan warna mencolok. Sering parkir berderet di depan kafe, dinaiki anak muda yang rapi. Suara matic halus. Berat, mantap, tidak secepat Mia, harganya paling tinggi di antara yang matic di tempat Cak Karat. Dikerjakan tim motor tepat sesudah `mia`. Kalau dasar belum punya kunci ini, tim motor menambahkannya sendiri di semua tempat yang disebut SERAH.md |
| `jangkrik` | Jangkrik | motor cross | tinggi, ban tahu, spatbor tinggi, jago tanah dan tanjakan, berisik |
| `siluman` | Siluman 250 | motor sport berfairing | paling kencang, badan merunduk, susah pelan |
| `menang` | Menang 100 | Honda Win 100 | motor laki kecil, tangki kotak, jok panjang, kuat nanjak, bau pak lurah |

## Berat, kuat, kencang
Tiap kendaraan punya angka sendiri di satu tabel (`src/kendaraan/angka.ts`): kecepatan puncak, tarikan, tenaga, berat (kg), **kuat** (berapa banyak benturan yang ditahan sebelum penyok, lampu mati, berasap), cengkeraman, radius belok, dan **nanjak** (seberapa turun di jalan curam dan di tanah). Bedanya harus terasa di tangan, bukan cuma di angka:
- Truk dan bis: lambat, susah berhenti, menang kalau tabrakan. Kutilang dan Arisan GT: lincah, ringan, cepat ringsek. Arogan: berat dan kencang, rem panjang. Arisan (lawas): pelan, tapi hampir tidak bisa rusak. Wedhus: pelan di jalan rata, juara di tanjakan. Angkot: seperti kotak beroda.
- Siluman paling kencang, Jangkrik paling jago tanah, Tawon Lawas paling pelan, Menang kecil tapi tidak kenal menyerah di tanjakan. Mia gampang dan cepat dari berhenti.
- Muatan bak menambah berat dan memperlambat. Benturan antar kendaraan memakai berat masing-masing.
- Urutan kencang mobil: Arogan, Pejabat, Reborn, Kutilang, GT, Arisan, Juragan, Kopdes, Karib, Wedhus, MBG, Angkot, Bis, Truk. Motor: Siluman, Mia, Belalang, Jangkrik, Tawon Metik, Capung, Menang, Tawon, Tawon Lawas.

## Yang harus ikut
Pintu, kaca, spion, lampu yang bisa rusak (`smash.ts`, `cabin.ts`); isi kabin dan posisi duduk; pose pengendara tiap motor; suara mesin beda (matic, dua tak, bebek, sport, diesel); harga dan kalimat Cak Karat (`penadah.ts`); mobil Reksa dan dinas; tempat parkir dan lalu lintas dengan campuran yang masuk akal untuk Batu; simpanan lama tetap bisa dimuat. Truk dan bis tidak masuk gang.

**Halaman lihat-lihat:** `kendaraan.html`, seperti `landmark.html`: satu per satu, bisa diputar, siang dan malam, dengan nama dan angkanya, supaya user bisa menilai.
