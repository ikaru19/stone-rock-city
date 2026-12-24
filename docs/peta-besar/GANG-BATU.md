# Gang asli di Batu, diukur dari data peta (24 Des 2026)

Perintah user: "suruh riset batu terus baru nentuin gang". Sumber: `data/raw/osm.json` (OpenStreetMap), kotak 2,15 x 2,06 km di sekitar alun-alun asli: 1.232 potongan jalan kecil, 6.419 bangunan. Yang ditiru **polanya**, bukan gambarnya. Nama tetap karangan kita.

| Ukuran | Kisaran biasa (seperempat sampai tiga perempat) | Tengah | Paling jauh yang wajar (90%) |
|---|---|---|---|
| Jarak dua mulut gang di sisi jalan besar yang sama | 38 sampai 91 m | 58 m | 143 m |
| Panjang gang dari simpang ke simpang | 22 sampai 76 m | 45 m | 117 m |
| Panjang gang buntu | 28 sampai 67 m | 45 m | 103 m |
| Sudut keluar dari jalan besar | 83 sampai 96 derajat | 91 | 109 |
| Panjang dibanding garis lurusnya | 1,0 | 1,0 | 1,2 |

- **Kerapatan:** 15,5 km jalan kecil per km2, 186 simpang per km2.
- **Simpang:** 92 persen simpang tiga (753), cuma 8 persen simpang empat (67). Gang di dua sisi jalan jarang pas berhadapan.
- **Buntu:** 22 persen potongan berakhir buntu (271 dari 1.232). Yang lain tembus.
- **Bentuk:** hampir lurus, belok di simpang. Bukan meliuk-liuk, dan bukan kisi-kisi rapi.
- **Nama:** gang ikut nama jalan induknya dengan nomor ("Gang I, II, III", "Gang VII"), sedikit yang punya nama sendiri (nama tokoh atau tempat). Jadi: gang dari Jalan Kenikir bernama "Gang Kenikir I", "Gang Kenikir II", dan seterusnya, urut dari alun-alun.
- **Jalan yang banyak mulutnya:** Diponegoro 24 mulut di 799 m, WR Supratman 10 di 529 m, Bromo 7 di 313 m, Semeru 9 di 282 m, Sudiro 8 di 372 m, Sultan Agung 16 di 974 m tapi 14 di satu sisi. Sisi yang ada tembok kantor, sekolah, atau lereng hampir tidak punya gang.
- **Lereng:** jalan kecil di lereng umumnya mengikuti garis tinggi, dan disambung gang pendek yang naik.

## Yang harus dipakai `gang.mjs`
1. Ukur gang kita dengan cara yang sama (jarak mulut, panjang, buntu, simpang tiga/empat, sudut) per kawasan, tulis tabelnya di sini di sebelah angka asli.
2. Kampung di sekitar kota (Bantaran, Balai Kota, Jejer, Pasar Wetan, Kedelai): angka di atas. Desa di luar: jarak mulut boleh 1,5 kali lebih jauh, sesuai kepadatannya.
3. Skala: jarak antar tempat di peta kita lebih pendek, tapi ukuran gang dan rumah **tidak** dikecilkan. Jadi pakai angka meter ini apa adanya.
4. Ganti nama gang ke pola di atas. Nama yang disebut user (Gang Kancil, Undakan Satus, Gang Welut, Gang Mawar, Gang Sudiro) tetap.
5. HUD: peta bulat, peta besar, dan papan nama membaca data yang sama. Uji: 200 titik acak di gang, nama di papan harus sama dengan nama gang terdekat, dan gangnya harus tergambar di peta bulat.

## Hasil ukur kita, terbitan 16.12 (sebelum disusun ulang)

Alatnya `python3 scripts/peta/ukur_gang.py [nama kawasan ...] [--dir folder]`, sekitar 7 detik. Batu asli dan peta kita diukur dengan cara yang sama persis. `kisi` = 1 berarti kotak-kotak seperti kertas berpetak. `km/km2` dan `simpang/km2` dihitung per kotak 100 m yang ada gangnya, jadi angkanya beda sedikit dari tabel di atas.

```
10 25 50 75 90 persen
                     jarak mulut (m)          antar simpang (m)           gang buntu (m)                sudut            buntu% tiga% kelok kisi km/km2 simpang/km2  km
BATU ASLI         17   34   50   77  139    13   26   45   72  117    17   28   45   67  102    77   84   91   96  105      25    91  1.19  0.7   17.1      185    68.6
SEMUA KITA        24   29   37   65   86    12   23   33   49   71    14   22   34   49   62    69   85   90   94  106       1    99  1.05 0.69   21.2      458   200.1
Alas             173  173  175  202  202    44   55  193  244  359    17   17   55   57   57    67   89   90   96   99      36   100  1.42 0.64    7.8       40     2.3
Alun-Alun         26   29   35   59   80    11   18   28   44   62    17   26   38   53   66    74   85   90   96  107       8    99  1.01 0.78   27.4      632    24.7
Balai Kota        25   29   34   59   86    10   21   31   45   67    26   38   40   41   43    76   85   90   95  110       2    99   1.0 0.71   25.8      635    26.4
Bantaran          23   25   32   56   77    11   21   34   46   65    25   31   42   74   75    74   86   90   94  114       8   100  1.01 0.72   15.9      332     7.0
Dusun Puhan       25   39   72   76  124    26   34   43   76   89    38   38   38   38   38    51   86   90   93   98       3    97  1.36 0.89   10.8      206     1.7
Gerbang Ngisor    24   26   31   49   68    18   25   31   51   60    17   17   31   31   31    79   87   90   94  102       1    99   1.0 0.78   19.8      440    18.2
Jejer             25   30   34   59   82    13   24   33   44   63    16   34   40   43   61    67   85   90   93   99       7    99  1.01  0.7   20.6      417    14.7
Jembar Kidul      25   29   46   74   87    28   34   41   64   91    30   33   39   42   43    73   83   90   93   96      13    99  1.28 0.72   13.6      241     5.6
Kedelai           23   30   33   52   78    17   28   34   53   66    23   32   33   67   67    76   87   90   94   98       1    99  1.01 0.72   21.0      377    24.1
Kenikir           26   35   58   80  107    23   35   43   71   94    38   40   45   48   65    62   86   90   92  116       6    99   1.3 0.77   15.5      280    17.5
Nduwur            28   41   56   72  112    23   35   45   69   99    29   29   29   29   29    67   80   90   94  113       2    99  1.44 0.49   13.8      267     6.8
Pasar Wetan       22   26   31   45   64    11   19   28   43   59    20   28   61   73   76    63   83   90   96  105       6    99   1.0 0.64   26.8      678    25.5
Pucuk Adem        26   28   38   61   84    28   32   42   56   76     0    0    0    0    0    61   84   90   97  125       0    96  1.21 0.49   12.7      259     3.7
Sawah Jembar      50   66   74  109  259    30   37   49   78  116    30   30   30   30   30    41   85   89   92  105       4    96  1.42 0.72   10.9      138     3.7
Sledren           26   32   48   81  113    29   35   41   72  101     0    0    0    0    0    83   87   90   94  116       0   100  1.37 0.66   15.7      277     5.5
Sukoresik         25   59   72  101  158    15   36   54   93  137     0    0    0    0    0    80   84   90   93  118       0   100  1.46 0.52   12.9      183     3.8
Sumuk              9   23   29   37   50    28   30   40   49   76     0    0    0    0    0    40   72   87   90   95       0   100  1.42 0.25   22.6      520     1.1
Wetan Kali        32   42   65   84  229    12   38   43   75  116    10   37   39   42   42    52   87   90   95  119       4    98  1.45 0.78   11.9      197     7.8
```

**Yang paling meleset:** simpang 2,5 kali terlalu banyak (458 lawan 185 per km2), hampir tidak ada gang buntu (1 lawan 25 persen), jarak mulut dan panjang potongan terlalu pendek dan terlalu seragam (separuh jarak mulut kita 29 sampai 65 m, aslinya 34 sampai 77), dan gang di kota terlalu lurus (kelok 1,0 lawan 1,19).

**Sasaran untuk kawasan kota** (Bantaran, Balai Kota, Alun-Alun, Jejer, Pasar Wetan, Kedelai, Gerbang Ngisor): tengah jarak mulut 44 sampai 58 m, tengah antar simpang 38 sampai 52 m, buntu 18 sampai 28 persen, simpang tiga 85 sampai 96 persen, simpang per km2 160 sampai 260, kelok 90 persen 1,08 sampai 1,3. Kerapatan rumah tidak boleh turun lebih dari 8 persen: blok jadi lebih dalam dan rumah di dalamnya dicapai lewat gang buntu.
