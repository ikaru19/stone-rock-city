# Todo Claude untuk CunRaMor, sampai siap dipakai bikin cerita

Perintah user (24 Des 2026): kerjakan sendiri berurutan. Fokus performa dan mekanik. QA berperan sebagai pemain sungguhan. Kalau mekanik sudah enak, besarkan peta jadi satu kota. Kalau kredit habis, tunggu lalu lanjut. Kabari user kalau sudah benar-benar siap diisi cerita.

## MULAI DI SINI: Senin 28 Des 2026 sesudah 16.00 (jatah terisi lagi)
User 25 Des 14.27: "suruh percepat join, check sama drive matiin dulu, checknya minggu depan aja, yang penting sekarang gabungin aja semua". SUDAH: semua hasil tim digabung dan terpasang di game utama 25 Des sekitar 15.40 (commit 7e1700f): perbaikan peta, RS Nuwun Sewu dan Polsek Bumi Adem, 17 orang baru, jalan ramai, kendaraan baru. Yang dites cuma: game kebuka (9,7 detik, 60 fps, tanpa error) dan dilihat sebentar di alun-alun dan di utara. Mingguan 54 persen jam 14.37, jadi berhenti sampai Senin. Semua workflow dihentikan, jangan dilanjutkan; yang tersisa daftar ini.

**Batas jatah minggu ini jadi 60 persen, jangan lebih (user, 25 Des sekitar 15.55).** Urutan dari user: tombol sentuh di HP dulu sampai bisa dites di HP beneran, sisanya nyusul.
- [x] Tombol sentuh (`src/game/sentuh.ts`), 25 Des 16.25: kebaca otomatis, `?sentuh` buat maksa di laptop. Dites di layar 844 x 390 dengan sentuhan buatan: analog, kamera, lompat, pukul, naik mobil, gas sambil belok, rem, turun, jeda. BELUM dites di HP beneran (kelancaran, memori iPhone, posisi jempol): tunggu kata user. Dari HP di wifi yang sama: `npx vite build --outDir dist && npx vite preview --outDir dist --port 5198 --host`.
- [ ] **Tempat wisata dan landmark harus ada orangnya (user, 25 Des sekitar 15.10: "kenapa landmark orangnya sepi kan tempat wisata beberapa harusnya ada orang dong").** Dikerjakan sesudah Warung Sidak dan deploy.
  - Kenapa sepi: tidak ada bagian kode yang menaruh orang DI DALAM petak landmark. Warga (`src/traffic.ts`) lahir di jalan dekat pemain, yang duduk (`src/region/rest.ts`) cuma dapat tempat di jalan dan rumah, pembeli (`src/region/pembeli.ts`) cuma di deretan lapak dan pasar.
  - Rame, wisata: Jagad Antri, Jurang Mak Tratap, Pasar Malam Ora Prei, Kampung Anggrek Manja, Kampung Ulek, Taman Gigit, Taman Kala Wingi, Taman Nyicil Permai, Sumber Jeding, Grojogan Kembar Siji, Puri Prasasti Anyar, Watu Lungguh, Gumuk Endhog, Ladang Lanjaran, Gang Warna Temu Mas, Oleh-Oleh Sak Kampung, Hotel Kastil Basah, Vihara Stupa Emas (pengunjung sopan).
  - Rame secukupnya: Mal Lumayan, Stadion Embun, Lapangan Wetan, Terminal Wetan, Halte Nangka, Pasar Sayur Lawas, Pasar Wetan, semua warung dan RM, pom. Sekolah dan balai desa: cuma jam kerja.
  - Tetap tenang: makam, masjid, gereja, vihara, rumah sakit, puskesmas. Beberapa orang sopan saja.
  - Isinya masuk akal: antre loket, foto-foto, duduk, jajan, tukang parkir, satpam. Ikut jam buka dan hujan, malam sepi. Sudah ada orangnya sebelum pemain sampai. Pakai orang dari jatah `people` yang ada supaya tidak berat.
  - Selesai kalau: datang ke tiap tempat wisata jam 10 dan jam 15 langsung terlihat minimal 8 orang, jam 23 hampir kosong, dan fps tidak turun di bawah 50.
- [x] Warung Sidak, 25 Des 15.50: Bu Ipa, pembeli, pintu tutup 17.00 (`src/game/warung-sidak.ts`, `src/region/sidak-denah.ts`). User: "warung sudah oke gitu aja sementara", jadi tesnya dihentikan di tengah. Sisa: ada pembeli yang kadang nyangkut di pojokan luar waktu datang atau pulang; pemeriksaan kedua belum pernah jalan.
- [x] Parkir di jalan yang punya pembatas tengah (Jalan Sultan) sekarang di tepi yang benar: `tengah` di `src/region/streets.ts`, dipakai `src/region/parkplan.ts`.
- [ ] Tombol HP cuma muncul kalau kepakai (25 Des 16.45, sesudah user menunjukkan game kota 3D lain yang versi HP-nya jelek: layarnya penuh 13 tombol): Ambil dan Pakai kalau ada yang bisa diambil atau dipakai, Tangkis dan Senjata kalau lagi berantem atau pegang senjata. Gambar kecil, bukan tulisan. Tengah layar selalu kosong. Dikerjakan sesudah versi ringan HP jadi, di `src/game/sentuh.ts`.
- [ ] Layar HP dipaksa rebah waktu HP berdiri: belum selesai, disimpan di cabang `kerja/layar-hp` (user 25 Des: "biarin hp"). Yang belum: tes sesudah ukuran CSS ditukar.
- [ ] Deploy: `.vercelignore` dan `vercel.json` mengatur isinya. Selalu dari salinan bersih (`git archive`), jangan `vercel build` di folder proyek. Alamat id di file peta masih memuat sebagian nama jalan asli (tidak tampil di layar).

**Permintaan user 25 Des sekitar 14.40 (dengan gambar daftar Peta Wisata), DIKERJAKAN PALING DULU hari Senin:** "ini harusnya yang penting penting aja, kaya dimana perbaikan motor atau mobil ... terus dimana misi misinya ... mini gapapa ... kisah kisah kocak anter paket tarung sama preman bubarin acara sabung ayam gitu gitu dulu aja"
- [x] Daftar di peta dan tanda di peta bulat tinggal misi, rumah sakit, polisi, dan Barang Nemu (`src/game/minimap.ts`, `src/game/menu.ts`). Klenteng, bank, masjid, plaza, tugu, dan alun-alun keluar dari daftar.
- [ ] Bengkel motor dan bengkel mobil (`docs/BENGKEL.md`), begitu jadi langsung masuk daftar di peta lewat `mini.more`: satu tanda motor, satu tanda mobil, yang dekat saja di peta bulat.
- [ ] Tiga misi mini kocak, masing-masing pendek (cara menulis: `docs/menulis-misi.md`), titiknya muncul di bawah "Misi": 1. antar paket (isi paketnya yang bikin kacau), 2. tarung sama preman, 3. bubarin sabung ayam (ayamnya tidak boleh disakiti pemain, yang lucu orang-orangnya yang kabur). Menggantikan dua contoh `contoh-antar-titipan.ts` dan `contoh-tagih-utang.ts`. Ini izin user untuk misi mini saja, cerita besar (nomor 4) tetap menunggu.

Cek yang ditunda, urut dari yang paling penting:
- [ ] Peta: tes nyetir buta ketiga (penguji baru, seed baru, bukan 1307, 4211, 90211, 5150227; target 80 persen). Terakhir 13 dari 24 sebelum perbaikan.
- [ ] Lalu lintas gabungan (`src/traffic.ts`, fungsi `tend` dan `suits` disatukan tangan dari dua tim): mobil berdiri lama di ujung jalur (dulu 86 sampai 100 detik), truk dan bis cuma di jalan besar, angkot tetap di trayek, MBG hilang waktu dikejar polisi, ongkos per gambar (dulu tambah 2,4 sampai 3,2 ms di Jalan Raya Barat).
- [ ] Parkir gabungan (`src/region/parkplan.ts`, sekarang ikut `src/kendaraan/campur.ts`): jenis dan lukisan yang dilihat dari jauh harus sama dengan yang dari dekat, ukuran jip dan SUV muat di tempatnya.
- [ ] Orang muncul atau hilang di depan mata, terutama pembeli di warung.
- [ ] RS dan polsek terdekat: pingsan, ditangkap warga, ditangkap lewat kejaran sungguhan; simpanan lama masih kebuka. Letak asli polsek: user belum bilang tahu atau tidak.
- [ ] Kendaraan: setel angka di `src/kendaraan/angka.ts` (yang mirip cuma beda 1 sampai 4 km/jam, jip belum paling kuat nanjak), tabel hasil nyetir, suara didengar.
- [ ] Orang: 42 jenis lama tidak berubah, tentara dan tukang sate di tempatnya, siapa naik apa (`src/game/kemudi.ts` dipakai, daftar naik dan sopir di `src/kendaraan` tidak dipakai lagi).
- [ ] Pesan dari `tepi.mjs`: 25 bedengan sayur melayang lebih dari 0,45 m; dua petak lewat batas.
- [ ] Mekanik lama (polisi, misi, simpan, pukulan, petasan) diputar ulang di peta baru.
Sesudah itu: bengkel, kerja sampingan, serangan dari motor, buang `?peta=templat`, lalu nomor 3 (suara AI), lalu kabari user dan berhenti.

## SEKARANG, urutan baru dari user 24 Des 2026 siang: PETA BESAR NOMOR SATU
**Batas kerja (user 24 Des 20.27): "oke sampe 3 dulu. prio utama nomor 1. nanti kabari kalo udah".** Kerjakan 1, 2, 3 berurutan lalu KABARI USER dan berhenti. Nomor 4 (dua misi contoh tamat, paket siap cerita) menunggu kata user.
1. Peta baru sampai lolos uji nyetir (ARAH BARU di bawah). Tidak ada tim lain yang jalan selama ini kecuali patokan. Kabari user dua kali: waktu gambar peta padat jadi (kabar saja, sudah disetujui), dan waktu peta terpasang.
2. Mekanik dan warga: motor, tabrakan, lompat, orang gaya cast, petugas kerja, polisi + misi + simpan di peta besar, kelancaran.
   - [ ] Bengkel (user 24 Des 23.15): dua layanan saja, benerin dan ngecat, dan bengkel motor serta bengkel mobil dipisah. Rancangan: docs/BENGKEL.md.
3. Suara AI warga yang natural.
Estimasi yang sudah dibilang ke user: gambar peta malam 24 Des, peta terpasang 25 Des malam sampai 26 Des, nomor 1 dan 2 sekitar 29 sampai 30 Des. Kalau meleset, bilang lebih awal. Pemakaian 24 Des 20.27: mingguan 2%, sekitar 4 sampai 5% per jam.

Pemakaian: user sedang cuti dan bilang boleh dihabiskan, yang penting hasilnya oke. Kalau batas 5 jam habis, tunggu lalu lanjutkan. **Kalau batas MINGGUAN habis atau hampir habis, kabari user** (juga lewat notifikasi). User punya jatah reset 1 kali dan dia sendiri yang memakainya, jangan pernah aku yang memicu.
**BATAS JATAH (user, 25 Des 2026 sekitar 00.55, khusus proyek ini dan HANYA minggu ini, sampai isi ulang Senin 28 Des 16.00; menggantikan aturan 95 persen):** "minggu ini harusnya 55% terus stop karena senin masih dipake". Angka terakhir: 14 persen jam 00.33, 17 persen jam 00.54, 17 persen jam 01.00, 20 persen jam 01.33, 23 persen jam 02.33, 26 persen jam 03.15, 26 persen jam 03.33, 29 persen jam 04.33, 31 persen jam 05.33, 33 persen jam 06.33, 34 persen jam 06.51, 35 persen jam 07.33, 37 persen jam 08.33, 38 persen jam 09.33, 41 persen jam 10.26, 42 persen jam 10.33, 45 persen jam 11.33, 48 persen jam 12.14, 49 persen jam 12.33, 50 persen jam 12.44, 51 persen jam 13.07, 52 persen jam 13.33 (lima workflow jalan bareng, sekitar 4 persen per jam) (nyatanya sekitar 3 persen per jam waktu empat sampai enam workflow jalan). Kalau jatah MINGGUAN (get_usage, "Weekly · all models") sudah 55 persen: jangan mulai apa pun yang baru, jeda workflow yang jalan (TaskStop, bisa dilanjutkan dengan resumeFromRunId), commit semua hasil ke cabangnya, tulis di sini sampai mana dan cara melanjutkannya, lalu KABARI user. Cek di setiap giliran, juga sebelum memulai workflow. Mendekati 50 persen jangan mulai workflow besar. Isi ulang Senin 28 Des 16.00.

Terakhir dicek 24 Des 12.15: mingguan 86 persen, terisi lagi 28 Des 16.00. Cek ulang tiap giliran lanjutan (get_usage). Di atas 95 persen kirim notifikasi, karena begitu habis aku tidak bisa menjawab. Setelah user reset dan bilang lanjut: lanjutkan tiap run dengan resumeFromRunId (wf_c75e8a04-bc0 peta dulu, lalu wf_dc8b0c2b-120 dan wf_fa34264e-ae0).
User bilang jelajah bebasnya kurang memuaskan karena kotanya kecil.
- [ ] A. DIHENTIKAN 24 Des 20.04, diganti ARAH BARU di bawah, JANGAN dilanjutkan. Dulu jalan sejak 24 Des 11.50, run wf_c75e8a04-bc0 (task waqlji6yn). Fondasi: cunramor-peta-fondasi.js. Tanah, sungai, semua jalan, muat per kotak, alat kavling, alat rumah. Begitu bisa dinaiki keliling, langsung masuk index.html dan kabari user.
- [ ] B. Isi kawasan satu per satu, tiap kawasan langsung bisa dimainkan. Wajib ATURAN-RUMAH.md dan ATURAN-BENDA.md.
  - [x] Bukit apel di selatan kota jadi kampung di lereng, kebun apel besar pindah ke utara (user 24 Des: aneh ada kebun di tengah kota). TERPASANG 24 Des 19.06 sesudah user komplain petanya ngaco: sisi selatan WR Supratman jadi toko dan rumah, rumah digambar di peta bulat dan peta besar, nama kampungnya benar. SISA untuk tim gang (FORMAT.md 19.06): jalur rumput di belakang toko, tepi barat bukit, bahu Jalan Kebun Apel. Catatannya di FORMAT.md bagian bawah. Kalau tim fondasi tidak sempat membacanya, masukkan ke tahap B paling awal.
  - [x] SEMUA nama disamarkan, juga jalan besar (user 24 Des: "samarkan aja semua"). Daftar: scripts/peta/asli/samaran.json. Aturan di PETA-PADAT.md bagian Nama, pemeriksa scripts/peta/asli/cek_nama.py: 0 nama asli. Jalankan lagi sebelum peta baru dipasang.
  - [ ] **Bukit karangan di selatan alun-alun harus hilang di peta baru (user 24 Des 20.25).** Aturannya di PETA-PADAT.md. Ukur sendiri sebelum bilang beres: scratchpad/sudiro/bukit.mjs, tanah di z 300 sampai 400 tidak boleh lebih dari 20 m.
  - [x] Templat jalan asli yang bisa dinaiki, 20.45: http://localhost:5199/?peta=templat. Menunggu rasa dari user (jarak kepanjangan? kelok? tanjakan?). Jawabannya langsung masuk ke PETA-PADAT.md untuk tim peta. Hapus templat ini setelah peta baru terpasang.
  - [x] Riset tempat khas tiga kecamatan selesai 20.40 dan dicek 21.00 (204 tempat, nama disamarkan). Tim pembuat bentuknya sedang jalan di run wf_cf4f01ee-3bb. Tangkapan foto jalan yang ikut tersimpan sudah dihapus. Tim gambar peta padat (run wf_93753b3d-957) masih mengerjakan peta.json di scratchpad/padat/kerja.
  - [x] Gambar peta padat jadi 21.32, dicek dan dikirim ke user 22.45 (730 jalan, 169 km). Tanah dan jalan baru selesai 22.16 di salinan (scratchpad/padat/salin), belum terpasang.
  - [x] 141 bentuk tempat khas dan 29 jenis pinggir jalan jadi, diuji, dan diperbaiki. Run wf_cf4f01ee-3bb SELESAI 23.31. Dicek sendiri 23.33: tebing, gapura akar, air terjun, dan bukit sekarang bagus; tsc bersih; nama 0/0.
  - [x] Ruang pamer landmark untuk user, 24 Des: http://localhost:5199/landmark.html (src/region/pamer.ts, petunjuk tempat asli di docs/peta-besar/patokan/pamer.json, bukan bagian game). Kalau user bilang ada yang tidak mirip, langsung masuk daftar perbaikan.
  - [x] Landmark sisa (run wf_cc5772ce-a1f) SELESAI 25 Des 03.00: semua landmark punya bentuk sendiri, balai desa dan pom juga tidak lagi satu bentuk. Dicek di landmark.html. Pesan untuk tim peta ada di akhir PETA-PADAT.md.
  - [x] Bug jatuh dari motor di tangga atau teras (berdiri di dalam lantai): SELESAI 25 Des 06.40, ikut commit pukulan. Dites di 6 lantai tinggi.
  - [ ] SEBELUM PETA DIPASANG, cek sendiri: mulut Jalan Lewat Sini Saja dan simpang empat Hadap Kanan ada di peta.json dan jalan.json (terlewat waktu pembanding ke-2; rincian di akhir PETA-PADAT.md), tanah z 300 sampai 400 paling tinggi 20 m, cek_nama 0/0.
  - [ ] User sekitar 23.00: "mirip aja kek batu intinya". Kalau ragu ikut yang asli. Diponegoro dibuka miring satu arah keluar, Supratman satu arah ke barat (nomor 8 dan 9 di akhir PETA-PADAT.md). Cek sendiri sebelum peta dipasang.
  - [ ] User sekitar 23.40: landmark WARUNG SIDIK, detail seperti sekarang, letak harus pas. Bentuk jadi (src/region/patokan-batu-warung.ts, nama kita Warung Sidak), titik ada di peta.json proyek: `agus-salim-ngisor` meter 99 sisi timur (326.9, 785.5). BELUM ada di salinan tim peta: nomor 10 di PETA-PADAT.md. Cek sendiri sebelum peta dipasang. Nanti di bagian 2: makan di situ menambah stamina.
- [x] DEPTH OF FIELD (user, 25 Des sekitar 00.05: "tambahin depth of field biar dramatis"), terpasang 00.18. src/engine/lens.ts (efek, setengah ukuran), src/game/focus.ts (kapan dan seberapa kuat), src/engine/picture.ts. Kuat waktu ngobrol, bidik, rebut mobil, tumbang; tipis waktu jalan dan nyetir. Pengaturan > Blur kamera: Mati, Halus, Dramatis. Bawaan HALUS (user, 25 Des: "default nya halus aja lebih bagus"). Mati di gambar rendah, kamera admin, dan foto tes (eyeAt). Beban sekitar 1,6 ms per gambar pada 2268x1275. 
  - [x] Pemeriksaan blur kamera (run wf_c7eeb531-2b1) SELESAI, 13 perbaikan terpasang 25 Des sekitar 01.00, commit 6d9ec63.
- [x] SILAU MATAHARI (user, 25 Des sekitar 00.20), terpasang 00.28. src/engine/glare.ts, dipakai langkah terakhir picture.ts. Mengukur seberapa banyak matahari kelihatan dari gambar itu sendiri (ketutup pohon, awan, atap = hilang). Tidak ada waktu malam dan hujan. Pengaturan > Silau matahari. Mati di kamera admin dan foto tes (eyeAt).
- [x] GIT (user, 25 Des sekitar 00.50): repo https://github.com/ikaru19/stone-rock-city, akun ikaru19, alamat `git@personal-github:ikaru19/stone-rock-city.git` (sudah jadi `origin`). Tiap workflow selesai = satu commit. Workflow baru kerja di worktree: `sh scripts/kerja.sh mulai <nama>`; hasil dari salinan lama dibawa dengan `sh scripts/kerja.sh dari-salinan <nama> <dasar> <hasil>`, lalu commit di cabangnya dan `git merge` ke main. BELUM DIKIRIM ke GitHub: repo-nya ternyata PUBLIK, tunggu jawaban user mau publik atau private. SUDAH DIKIRIM 25 Des pagi: user bilang "public aja gapapa sementara", jadi repo publik itu keputusan user. Kirim `git push` ke `main` tiap kali satu workflow terpasang. Jangan pernah commit foto orang lain, kunci, atau data pribadi.
- [x] MEMUKUL, PETASAN, KENDARAAN DINAS (user, 25 Des 00.27): SELESAI, terpasang 25 Des 06.45 (merge 6f2b209). Run wf_51365170-764. Dites sendiri: pintu copot 3 pukulan pipa, 14 motor roboh berurutan, petasan meleset tingkat 0, petasan kena orang bikin orang lari dan tingkat 1. Sisa: suaranya belum didengar telinga orang; ambulans parkir hidung ke dalam; petugas cuma berdiri kalau mobil terus dipukul; di peta baru tempat parkirnya dari kunci parkirDinas.
- [ ] REAKSI KE PISTOL, PENADAH, DETAIL KECIL, KERJA SAMPINGAN (user, 25 Des sekitar 00.45). Rancangan dan urutan: docs/mekanik-detail.md. Reaksi pistol: SELESAI, terpasang dan dites di game utama 25 Des 01.00 (commit 075371f). Sisa kecil: pengendara motor yang berhenti di depan pemain masih cuek kalau pistol cuma dipegang. Penadah: run wf_19bb1d78-8b0 (task wm1p27bxw), cunramor-penadah, di scratchpad/penadah/kerja (dasar: penadah/dasar). Detail kecil, kerja sampingan, dan menyerang dari atas motor: mulai sesudah pukulan dan mobil dinas selesai. PENADAH: SELESAI, terpasang 25 Des 06.50 (merge 34ad62f, run wf_19bb1d78-8b0, catatan docs/penadah.md). Dites sendiri: curi, ditaksir, tawar, dibayar, didorong masuk; pintu yang copot dipukul disebut dan memotong harga; ambulans dan mobil Reksa ditolak. DETAIL KECIL: JALAN sejak 25 Des 07.00, run wf_c6ed5f5f-f63 (task wftkbkqfa), cunramor-detail. Hasil akhirnya di worktree ../rock-stone-city-kerja/detail (cabang kerja/detail, belum di-commit oleh tim), pembuatnya di detail-orang dan detail-benda, alat uji scratchpad/detail/alat. Sesudah selesai: cek, commit, merge ke main, lalu `sh scripts/kerja.sh hapus` untuk ketiganya. Berikutnya: kerja sampingan dan menyerang dari motor (bagian 4).
  - [x] DETAIL KECIL: TERPASANG 25 Des 12.50 (commit 6142462), digabung dengan peta baru, dites di peta baru: juru parkir, kucing, hujan, ongkos 0,32 ms. Penjelasan dan cara tes: `docs/detail-kecil.md`. Sisa: ongkos waktu juru parkir aktif belum diukur ulang (dulu 0,36 sampai 0,50 ms), mobil masih geser 0,7 m kalau sopirnya ditarik tanpa pistol (1 dari 2), sandal belum pernah kejadian di pencurian sungguhan waktu dites, uang di tanah tidak ikut tersimpan, suara belum didengar orang. Untuk tim ramai: `Mover.self`, `lend`, dan `letGo` di `traffic.ts` harus tetap ada waktu menggabung.
- [ ] PETA BARU SUDAH TERPASANG di game utama sejak 25 Des 10.16 (dipasang tim peta, masuk git lewat commit e496e18 tanpa gua sadari; user sempat gua kasih tahu "belum", dikoreksi jam 12.10). Dicek sendiri 12.05: jalan, 60 gambar per detik, tidak ada galat, sepuluh jalan difoto, semua mekanik masih ada. BELUM: daftar cek sendiri di bawah, jalan masih kosong sampai `ramai` digabung (gabungan ramai tidak bisa disalin langsung: `ends.ts` lama, 12 berkas harus digabung tiga arah), hapus templat, commit khusus peta.
  - [ ] UJI JALAN 2 BELUM LULUS (12.24): 13 dari 24 dikenali (54 persen, target 80). Laporan `docs/peta-besar/kenal/uji-2.md`. Angka 23 dari 24 yang sempat gua sampaikan ke user itu tebakan pembuatnya sendiri. Workflow peta padat `wf_93753b3d-957` SELESAI. Perbaikannya: workflow `wf_d81bf177-882` (skrip `cunramor-peta-benah-2-wf_d81bf177-882.js`), salinan `peta-data` (data dan pembuat peta) dan `peta-kode` (src saja), catatan `scratchpad/peta2/SERAH-data.md` dan `SERAH-kode.md`, lalu uji jalan 3 (`uji-3.md`). Urutan pasang: perbaikan ini, lalu `bumiaji` (RS dan polsek; keduanya mengubah `public/peta`, jadi gabung sumbernya lalu bangun ulang), lalu ramai, detail, orang, kendaraan.
  - [ ] RS DAN POLSEK BUMIAJI (user 25 Des 12.20: "harusnya ada 1 rs punten ... polsek harusnya ada 1 lagi di bumiaji. jadi kalo ketangkep ato mati dia spawn di rs atau kantor polisi terdekat"). Workflow `wf_013e5639-703` (skrip `cunramor-rs-polsek-wf_013e5639-703.js`), salinan kerja `bumiaji`, catatan `scratchpad/bumiaji/SERAH.md`. Isi: RS Nuwun Sewu, Polsek Bumi Adem, bangun di RS atau polisi TERDEKAT (juga kalau kasusnya berat), ambulans dan mobil Reksa di halaman semua RS dan polsek. Sebelumnya: 2 rumah sakit, 2 puskesmas, 3 polisi.
- [ ] KENDARAAN (user 25 Des 09.39): model mobil dan motor seperti yang benar-benar lewat di Batu, dan berat, kuat, kencang beda-beda. Rancangan: `docs/KENDARAAN.md`. Workflow `wf_7026c859-de2` (skrip `cunramor-kendaraan-wf_7026c859-de2.js`), jalan sejak pagi 25 Des. Salinan kerja: `mobil-pribadi`, `mobil-niaga`, `motor-baru`, gabungannya `kendaraan`; dasar untuk menggabung: `scratchpad/kendaraan/dasar`. Sesudah selesai: lihat sendiri di `kendaraan.html`, cek urutan kencang dan tabrakan berat lawan ringan, gabung ke main SESUDAH ramai dan detail, hapus empat salinan. Vesmet (Tawon Metik) ditambah user jam 10.00, sesudah workflow mulai: PASTIKAN ada di hasil akhir, kalau tidak, bikin sendiri.
- [ ] ORANG BARU (user 25 Des 10.20): 17 tokoh tambahan. Rancangan: `docs/ORANG.md`. Workflow `wf_36744f8f-985` (skrip `cunramor-orang-wf_36744f8f-985.js`). Salinan kerja: `orang-warga`, `orang-gaya`, `orang-seragam`, gabungannya `orang`, dasarnya commit ff3f2b6; alat uji `scratchpad/orang/alat` (`HAL=cast.html` untuk halaman warga). Sesudah selesai: lihat 17 orang tanpa nama di `cast.html`, cek 42 tokoh lama tidak berubah, gabung ke main, hapus empat salinan.
- [ ] JALAN KOSONG (user, 25 Des sekitar 00.36: "masih terasa kosong, terutama di jalan jalan bawah jarang pedestrian dan mobil spawn"). Tambalan pertama terpasang 00.42: src/game/settings.ts, src/traffic.ts, src/region/streets.ts. Ukuran sebelum dan sesudah, sebab, dan target: docs/rasa-ramai.md. Perbaikan penuh jalan: run wf_a52ee9ed-b73 (task wn0hrsemw), cunramor-ramai, di salinan scratchpad/ramai/ (hasil: ramai/gabung, dasar: ramai/dasar). Kalau selesai: baca ramai/gabung/SERAH.md, ukur sendiri (ramai/alat/ukur.sh dan luar.mjs), gabung tiga arah ke proyek tanpa vite.config.js, lalu kasih tahu user.
  - [x] Layar berkedip ke tempat naik motor waktu jatuh (ditemukan uji peta padat): terpasang 25 Des, loncat kamera 64 m jadi 0,1 m.
  - [ ] **ARAH BARU, NOMOR SATU (user 24 Des 20.00 dan 20.05): peta karangan dibuang. Jalan asli Batu dipadatkan seperti di GTA, tiga kecamatan, patokan banyak.** Acuan: docs/peta-besar/PETA-PADAT.md. Run wf_8714f796-c4d, wf_c75e8a04-bc0, dan wf_49d317bb-ee7 dihentikan 20.04, JANGAN dilanjutkan. Dua workflow baru sejak 20.12: cunramor-peta-padat (run wf_93753b3d-957, task w5vsv3u92) dan cunramor-patokan (run wf_cf4f01ee-3bb, task wi6rvolgc). Begitu docs/peta-besar/peta-padat.png jadi: periksa sendiri, lalu kirim ke user sebagai kabar, TIDAK menunggu jawabannya (24 Des 20.30: "udah oke, gak mirip 100% gapapa, yang penting rasa").
  - [ ] **PALING PENTING (user 24 Des 19.07 dan 19.20): orang Batu tidak mengenali jalan mana.** Catatan dan ukurannya di docs/peta-besar/KENAL-JALAN.md. SUDAH 19.35: toko menjual sesuai pemiliknya, 1.006 papan kosong jadi nol, papan nama jalan sama dengan peta, jalan karangan "Raya Semeru" di sudut Bromo jadi Gang Kelud. SEDANG JALAN sejak 19.38: workflow cunramor-kenal-jalan, run wf_49d317bb-ee7, task w8dwam60p (riset, garis jalan, patokan, uji tebak lokasi dua kali). SESUDAH tim gang selesai: pasang garis jalan baru dari docs/peta-besar/kenal/garis-jalan.md, hitung ulang kavling, lalu jalan sendiri dari oleh-oleh sampai jalan bunga.
  - [ ] Ujung barat Jalan Mantol: longsor, polisi menutup jalan, selalu macet (ide user 24 Des). Rinciannya aturan terakhir di rencana.json.
  - [x] Sudiro di samping Masjid Agung jadi gang kecil (user 24 Des). Sudah di index.html, bagian utara di peta besar menunggu tim tanah.
  - [ ] Ujung peta lain, rinciannya di aturan terakhir rencana.json: utara mobil nabrak UFO (ide user, mistis dan aneh, tidak pernah dijelaskan), timur truk galon melintang, tenggara macet satu arah ke dalam kota.
  - [x] 24 Des 13.45: peta 10 x 10 km tersambung ke index.html. `tanah.mjs` dijalankan ulang 14.04 dengan Brantas dan tiga gang baru. Belum: rumah di luar kota lama (tim kavling), uji jelajah penuh.
  - [x] Area dev dihapus dari game utama. Belum: isi bekas lahannya (x 198..330, z 4..96) dengan kampung atau kebun.
  - [x] Lompat, panjat, dan lewati pagar pendek sudah di index.html. Pengujinya dihentikan 24 Des 15.55 karena laptop user berat (run wf_fa34264e-ae0, bisa dilanjutkan). Sisa temuannya: titik buntu setengah meter di (-5.5, 212), cek benda setinggi 1,83 m di (-7.2, 0.1), dan pengejar di kampung barat belum selesai diuji.
  - [x] Rumah luar kota sudah ada di index.html (dicek 24 Des 15.53: Gang Kancil, Jalan Winih, Jalan Pasar Wetan).
  - [x] Tabrakan: perbaikan penguji sudah di index.html, termasuk kendaraan yang saling nyangkut sekarang bisa lepas. Pengujinya dihentikan 24 Des 15.54 karena laptop user berat (run wf_dc8b0c2b-120, bisa dilanjutkan). Sisa: ulangi tabrakan beruntun di Gajah Mada dan cek bangkai yang tertinggal (sekali terlihat macet di -131,-43), satu motor terjebak di (-60,-202), Gang Kancil sempit di sekitar (-165,-199), macet 97 detik di Jalan WR Supratman belum dicari sebabnya.
  - [ ] PERINTAH USER 24 Des 16.05. SUDAH terpasang 16.25: naik turun jalan ikut Batu asli (ELEVASI.md), Bromo nanjak ke Semeru, Brantas tanpa pohon, selatan dataran rendah + siluet kota besar, semua gang ada di peta bulat, peta besar, dan papan nama (gang.json, 16.30). BELUM: pola dan nama gang disamakan dengan riset (docs/peta-besar/GANG-BATU.md), itu tugas tim kavling
  - [ ] DIHENTIKAN 24 Des 20.04, diganti ARAH BARU di atas, JANGAN dilanjutkan. Dulu jalan sejak 24 Des 17.05: run wf_8714f796-c4d (task wcwmn63v8), cunramor-gang-asli.js: gang disusun ulang ikut pola Batu asli (sasaran di GANG-BATU.md), 2 pemeriksa, perbaikan, cek akhir. Tim kavling lama sudah selesai 16.07 tanpa mengerjakan ini. Kalau batas mingguan habis: lanjutkan dengan resumeFromRunId
  - [x] TEMBAKAN (user, 24 Des 16.20), terpasang 16.27: src/game/gunfire.ts. Sopir kena = mobil oleng, klakson panjang, penumpang kabur. Pengendara motor kena = jatuh. Yang lain ngebut, yang kejebak dekat penembak lari keluar mobil. Orang duduk (tikar, bangku, meja warung) lari, penjual jongkok. Anak kecil tidak pernah kena. Belum dites: mobil polisi (awaknya turun)
  - [ ] ATURAN BEBAN: laptop user ikut dipakai main. Paling banyak dua browser uji sekaligus, tutup browser setelah tes, jangan tinggalkan tab game terbuka di panel aplikasi.
  - [x] Alat admin untuk user ada di `src/game/admin.ts`. Jangan disebut di daftar tombol, petunjuk, atau README.
  - [x] Kampung di tengah putaran penuh gang seperti peta dari user, tiga gang keluar ke Bromo. Sudah di index.html.
  - [x] Putaran satu arah seperti aslinya tapi pendek: Gajah Mada, Brantas, Bromo, Semeru (user 24 Des). Sudah di index.html. Di peta besar Brantas jadi jalan utama ke utara, menunggu tim tanah menghitung ulang.
  - [x] Klenteng dikecilkan, perempatan Bank Arga (BCA) dibuat tinggi dan jalannya menurun (user 24 Des). Sudah di index.html. Pastikan tim tanah ikut ketinggian barunya sebelum peta besar disambung.
- [ ] C. Empat tim yang sudah jalan (motor, tabrakan, karakter, lompat) diselesaikan sambil itu.
- Ukuran selesai (user, 24 Des siang): setara game kriminal kota awal 2000-an. Cukup lengkap, enak, tanpa bug parah. Untuk steenberg-qa-loop.js pakai rounds: 2, dan lewati temuan kecil.
- [ ] D. Sesudah peta enak dijelajahi: sisa steenberg-qa-loop.js (polisi, misi, warga mikir sendiri, petugas kerja, putaran main).
- [ ] E. Suara AI yang natural untuk ucapan warga (docs/arah-game.md).
- [ ] F. Kabari user: SIAP BIKIN CERITA. Syaratnya cuma ini:
  - Peta 10 x 10 km bisa dijelajahi tanpa lubang, semua kawasan ada isinya
  - Curi motor dan mobil, berantem, dikejar warga dan polisi, ditangkap, bangun di klinik, belanja, simpan game: semuanya jalan tanpa bug parah
  - Dua misi contoh tamat, dan cara menulis misi baru sudah dicoba di peta besar
  - 60 fps di tempat ramai pada laptop user waktu tim lain tidak jalan

## 1. Tunggu enam tim
Catatan 24 Des 04.57: arena, senjata, fisika, inti, 40 karakter, dan performa terpotong batas pemakaian jam 03.36, lalu dilanjutkan dari titik terakhir. Perbaikan yang sempat disimpan sebelum terpotong belum ada yang memeriksa.

- [x] Kota (wf_608d9a45-ce2). Dicek sendiri 24 Des: tampilan lolos, performa belum. Sisanya di docs/qa.md.
- [x] Arena mekanik (wf_c3990a4d-5fc). Dicoba sendiri 24 Des di arena.html: curi motor dengan QTE, dikejar dan ditangkap warga, rebut mobil keluarga dari sopirnya. Sambungan di docs/sambungan/arena.md.
- [x] Enam karakter contoh (wf_701fc3ca-9f8). Dicek sendiri 24 Des, lolos.
- [x] Senjata (wf_f138e7d3-c6b). Dicoba sendiri 24 Des di fight.html: tiga lawan satu, tongkat, dan pistol jalan. Sambungan di docs/sambungan/senjata.md.
- [x] Fisika (wf_781a759e-dd1). Dicoba sendiri 24 Des di physics.html: domino motor, tabrak depan, jatuh dari motor, lompat. Fisika sendiri dipakai terus, tidak ganti Rapier. Sambungan di docs/sambungan/fisika.md.
- [x] Inti: nyawa, HUD, ganti senjata, polisi, menu, simpan, misi (cunramor-core). Dicoba sendiri 24 Des di core.html: judul, jeda, peta, polisi, dan ditangkap jalan. Sambungan di docs/sambungan/inti.md. Naskah yang menyambungkan otomatis ada di docs/sambungan/inti-naskah/, dan salinan hasilnya sudah pernah dimainkan.
- [x] Daftar sambungan tiap tim ada di docs/sambungan/

## 2. Mekanik dan performa sampai enak
- [ ] DIHENTIKAN 24 Des 15.54 (laptop berat), bisa dilanjutkan. Dulu jalan sejak 24 Des 10.45, run wf_dc8b0c2b-120 (task wp179y5yt), cunramor-tabrakan-orang.js: rasa naik motor dan nabrak tembok (docs/rasa-motor.md), tabrakan berbobot (docs/rasa-tabrakan.md), dan semua orang bergaya cast. Permintaan langsung user, didahulukan.
  - Bersamaan: run wf_fa34264e-ae0 (task whx4fnh5g), cunramor-lompat.js: pagar pendek dilompati, tembok sedang dipanjat (docs/rasa-lompat.md). Ikut menunggu berkas yang sama.
  - [x] Izin tulis docs/sambungan/GABUNG-1-SELESAI.md sudah ada sejak 11.15.
  - [x] Versi pertama karakter, motor, tabrakan, dan lompat sudah di index.html sejak 11.22, dicoba sesi utama 11.25. Catatan sisanya ada di docs/rasa-*.md. Timnya masih merapikan.
  - Begitu tabrakan dan orang selesai dan sudah aku coba: lanjutkan steenberg-qa-loop.js dengan resumeFromRunId wf_95bb376b-494 dan args {reports: "docs/sambungan/", skip: ["make:people, first half", "make:people, second half", "join:fighting and physics", "join:people in the approved look"]}.
- [ ] DIHENTIKAN SEMENTARA, langkah 1 dari 6 selesai jam 11.10 (docs/sambungan/gabung-1.md): steenberg-qa-loop.js, run wf_95bb376b-494. Dilanjutkan setelah empat tim di atas selesai, dengan cara yang tertulis di atas.
- [x] Perbanyak karakter: jadi 42 tipe, masing-masing 12 versi, plus usulan tampang pemain. Dicek sendiri 24 Des di cast.html. Sambungan di docs/sambungan/karakter.md.
- [ ] Membuat keramaian makan sekitar 1 detik sekali jalan: kerjakan di balik layar loading
- [x] Nama SIPUT dan KURA KILAT: belum ketemu perusahaan sejenis di pencarian web dan toko aplikasi. Daftar merek resmi belum dicek, lakukan sebelum rilis publik.
- [ ] Petugas yang benar-benar bekerja: medis dan ambulans, PNS, satpol PP, hansip, damkar (docs/arah-game.md, "Kerjaan petugas")
- [ ] Ganti semua orang di kota ke gaya cast.html. Sudah disetujui user (24 Des 2026). Versi acuannya di docs/acuan/karakter-disukai-user. Kalau hasil polesan tim karakter bergeser jauh dari acuan, pakai acuan.
- [ ] Tiga pemain: anak lokal naik motor, orang baru tanpa petunjuk, tukang rusuh
- [ ] Lolos kalau dua putaran berturut-turut tidak ada masalah serius, angka performa tercapai, dan ketiga pemain mau lanjut main tanpa disuruh
- [ ] Kalau lima putaran belum lolos: baca catatan pemain, ubah pendekatan, jalankan lagi. Jangan turunkan standar.
- [ ] Aku main sendiri di browser sebelum menyatakan lolos

- [x] Performa kota, cunramor-speed, selesai 24 Des 09.46. Gambar terberat 1,29 juta segitiga dan 436 perintah gambar, dari 4,25 juta dan 1.884. Dicek sendiri di 3 tempat. Target 1,3 juta segitiga dan 450 perintah gambar per frame, dari sekitar 4 juta dan 1.000 sampai 1.360.
- [ ] Urutan sambung menurut penguji fisika: motor dan mobil, suara, berantem dan polisi dan warga, arena, halaman inti, baru kota utama
- [x] docs/sambungan/BOLEH-TULIS.md sudah ditulis 24 Des 09.50. Sebelum berkas itu ada, tim sambung hanya bekerja di salinannya sendiri. Tanpa berkas itu mereka menunggu terus.

## 3. Cari jiwa kotanya
- [x] steenberg-landmarks.js, hasil di docs/peta-besar/: ojek, pedagang pasar, anak muda, warga tua, dan bentuk tanahnya
- [ ] Bandingkan dengan ingatan user. Ingatan user selalu menang.

## 4. Peta besar, 10 x 10 km
- [ ] WAJIB untuk semua tim peta: docs/peta-besar/ATURAN-BENDA.md. Tiap benda punya tinggi, dan yang kelihatan bisa dilewati harus bisa dilewati (permintaan user 24 Des 2026). Semua cek otomatis di sana lolos per kawasan.
- [ ] WAJIB untuk semua tim peta: docs/peta-besar/ATURAN-RUMAH.md. Tiap rumah dipikirkan seolah kita pemiliknya (keputusan user 24 Des 2026). Cek skrip gagal nol, plus 10 rumah acak per kawasan dijalani sehari.
- [ ] Muat per potongan di sekitar pemain. Performa tahap 2 tidak boleh turun.
- [ ] Urutan: jalan, gang, kavling, rumah. Tidak ada yang ditabur. Minimal satu motor bisa sampai depan rumah.
- [ ] Padat di kota, luas di gunung, tidak ada tanah kosong tanpa fungsi
- [ ] Bangun per kawasan. Tiap kawasan bisa dimainkan sebelum lanjut ke berikutnya.
- [ ] Kantor pemerintah kota dan pos damkar masuk peta
- [ ] Rumah pinggiran yang lama diganti di tahap ini
- [ ] Pemain yang sama keliling lagi: tersesat, bosan, atau ada yang tidak masuk akal?

## 5. Siap cerita
- [ ] Paket dasar di docs/arah-game.md lengkap, tidak ada fitur setengah jadi
- [ ] Dua misi contoh tamat dari awal sampai akhir, dan panduan menulis misi sudah dicoba
- [ ] README, judul, dan menu memakai nama CunRaMor. Cek nama itu belum dipakai game lain sebelum rilis publik.
- [ ] Mekanik, peta, dan performa lolos bareng, bukan sendiri-sendiri
- [x] Hapus area dev (24 Des, diminta user)
- [ ] Kabari user: siap bikin cerita. Sertakan apa yang masih lemah, apa adanya.

## Menunggu user, tidak menghalangi tahap lain
- 11 pertanyaan ingatan kota di docs/peta-besar/BACA.md. Dijawab sebelum tahap 4 lebih baik, tapi bangun tanah dan jalan bisa mulai tanpa itu.
- Tampang tokoh utama: usulan pertama ada di cast.html, tombol Pemain
- Setuju atau tidak bahan tembok baru dipasang ke seluruh kota
- Simpan versi ke git lokal

## Aturan kerja
- Laporan agent adalah klaim. Cek sendiri sebelum mencentang.
- Kalau kena batas kredit: jangan mulai dari nol. Lanjutkan workflow yang sama dengan resumeFromRunId.
- Jangan mengabari user untuk kemajuan kecil. Kabari kalau butuh keputusan yang benar-benar menghalangi, atau kalau sudah siap.
- [ ] Kecil: toko CUCI MOTOR KINCLONG yang lama (world.ts, baris Munif sampai Supratman) masih memajang baju. Beri isi cuci motor: selang, ember, motor basah.
