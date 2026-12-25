# Versi HP: lanjut Senin 28 Des 2026 sesudah 16.00 (user 25 Des: "drop aja mobilenya buat sekarang")

iPhone 16 Pro milik user (memori 8 GB): halaman mati berulang ("A problem repeatedly occurred"), juga sesudah versi ringan pertama.

## Yang sudah pasti
- Ukuran dari Chrome MENIPU. Pakai mesin Safari: `swiftc -O scripts/uji-safari/uji.swift -o /tmp/uji && /tmp/uji '<alamat>' 48 foto.jpg` (jendela 844 x 390 yang mengaku iPhone, mencatat langkah loading, galat, memori halaman dan memori gambar). Dengan `__XPC_JSC_forceRAMSize=8589934592` di depannya angkanya jadi lebih kecil, jadi tampaknya setelan itu kepakai; belum dipastikan sama dengan HP 8 GB.
- Versi yang online 25 Des 16.45 di mesin Safari: puncak 3116 MB, di Chrome cuma 587 sampai 663 MB.
- Tanpa langkah "Keliling kota sebentar" (`TOUR` di main.ts, di cabang ini dilewati kalau `HEMAT`): puncak 3011 MB biasa, 2460 MB dengan setelan 8 GB. Memorinya MASIH NAIK sesudah siap (1265 lalu 1949 MB dalam 16 detik).
- Lonjakan terbesar: "Memanggil warga" sampai "Menjahit baju warga" (sekitar 700 MB), lalu pengiriman bentuk dan gambar ke kartu grafis waktu gambar pertama.

## Dugaan, belum dicek
- Kiriman besar ke kartu grafis menumpuk di memori halaman Safari: cicil per frame.
- Baju warga dilukis di kanvas 2D: di Safari kanvas mahal. Lukis lebih sedikit, lebih kecil.
- Sampah JavaScript dibersihkan lebih jarang daripada di Chrome.

## Rencana
1. Loading cara GTA: kota low poly dulu, detail menyusul dari yang terdekat. Jarak pandang TIDAK dipotong, tidak ada kabut (lihat keputusan user 25 Des).
2. Kotak hitam: simpan langkah loading terakhir di localStorage; kalau halaman mati, waktu dibuka lagi tampilkan langkahnya dan mulai lebih ringan.
3. Tombol HP cuma muncul kalau kepakai, gambar bukan tulisan. HP berdiri: cabang `kerja/layar-hp`.
4. Baru sesudah puncaknya di mesin Safari jauh turun: buka halaman HP lagi (hapus penjaga di `index.html`).
