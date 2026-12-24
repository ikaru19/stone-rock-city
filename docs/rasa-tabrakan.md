# Rasa tabrakan

**Kata user, 24 Des 2026, setelah main di index.html:** tabrakannya kaku, tidak seluwes game acuannya. Mobil NPC yang ditabrak seperti tidak kenapa-kenapa, dan itu aneh.

**Penyebab yang sudah dicek di kode:** mobil lalu lintas masuk ke Rides sebagai `others`, dan `touch(..., null)` memperlakukannya seperti tembok. Mereka tidak punya berat, tidak bergeser, tidak berputar. crash.ts, physics.ts, ragdoll.ts, dan props.ts belum dipakai main.ts sama sekali.

## Rasa yang dicari
Mobil itu kotak berat di atas per yang empuk. Tenaganya berpindah, bukan hilang. Pemain harus ketawa waktu nabrak, bukan berhenti mendadak.

- **Yang ditabrak ikut pergi.** Dia terdorong, melintir, bannya selip ke samping, badannya oleng, lalu berhenti pelan.
- **Yang menabrak tetap punya tenaga.** Jarang berhenti total. Serempetan bikin meluncur di sepanjang badan mobil atau tembok.
- **Kena pojok berarti muter.** Makin jauh dari tengah, makin melintir.
- **Berat terasa beda.** Motor lawan mobil: motornya jatuh dan orangnya terlempar, mobilnya cuma goyang. Pikap lawan mobil kecil: mobil kecilnya mental.
- **Kelihatan dan kedengaran.** Penyok di sisi yang kena, lampu pecah, serpihan, asap kalau parah, dan bunyi yang sesuai kerasnya.
- **Orangnya bereaksi.** Sopir kaget, klakson, lalu berhenti dan turun marah, atau kabur kalau takut. Yang di belakangnya ikut berhenti. Warga nengok.

## Angka patokan (usulan Claude, sesuaikan dengan rasa waktu dimainkan)
| Kejadian | Yang harus terjadi |
|---|---|
| Tabrak belakang mobil diam seberat sama, 50 km/jam | Yang ditabrak pergi dengan 45 sampai 60 persen kecepatan dan bergeser 6 sampai 12 m. Pemain sisa 30 sampai 50 persen |
| Kena pojok belakang dari samping, 40 km/jam | Yang ditabrak berputar 60 sampai 150 derajat |
| Senggol 10 km/jam | Terdorong sedikit dan goyang. Tidak penyok |
| Serempet tembok sudut kecil, 50 km/jam | Kecepatan hilang paling banyak 25 persen, tetap jalan terus |
| Adu depan, masing-masing 40 km/jam | Dua-duanya mental dan melintir, tidak saling nempel |
| Mobil parkir | Sama seperti mobil diam. Rem tangan bikin lebih berat, tapi tetap bergeser |
| Motor menabrak mobil, 40 km/jam | Pengendara terlempar, motor jatuh dan terseret, mobil goyang |

## Yang langsung ditolak
- Mobil NPC tetap di jalurnya seperti di rel, atau balik ke jalur dengan melompat
- Saling nempel, bergetar, masuk ke badan mobil lain, atau terbang tanpa sebab
- Berhenti total padahal cuma menyerempet
- Mobil yang rusak hilang di depan mata

## Setelah tabrakan
Mobil yang masih bisa jalan menunggu 2 sampai 6 detik, lalu menyetir balik ke jalur dengan wajar. Yang rusak parah tetap di tempat dengan lampu berkedip dan lalu lintas memutarinya. Dia baru dibersihkan kalau pemain jauh dan tidak melihat.

Anak-anak tetap tidak pernah bisa tertabrak, termasuk oleh mobil yang terpental.

## Dicoba sesi utama di index.html, 24 Des 11.25 (versi pertama)
Sudah benar: mobil NPC yang ditabrak dari belakang naik dari 16 jadi 35 km/jam dan bergeser 8,5 m, sopirnya bicara, dan motor parkir mental.
- [ ] Setelah tabrak belakang, dua mobil jalan dengan kecepatan sama (35/34, 30/32, 16/15 km/jam) sampai berhenti, seperti lengket. Yang ditabrak harus lepas lebih cepat daripada yang menabrak.
- [ ] Badan mobil cuma oleng 2 derajat. Kurang terasa. Cek juga apakah penyoknya terlihat dari kamera pemain.
- [ ] Menyenggol motor parkir dengan mobil sendiri langsung bikin warga teriak maling dan mengejar tingkat 2. Menabrak bukan mencuri. Reaksinya harusnya marah atau minta ganti.
