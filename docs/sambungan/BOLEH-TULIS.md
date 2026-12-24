# Boleh menulis ke proyek

Ditulis 24 Des 2026 sekitar 09.50 oleh sesi utama. Tim performa selesai dan perbaikannya sudah masuk ke src jam 09.20: src/main.ts, src/trees.ts, src/engine/cells.ts, src/engine/fleet.ts, src/engine/shadows.ts. Isinya sama persis dengan speed/fix/src, tsc bersih, dan tidak ada proses lain yang masih mengubah src.

Yang perlu dijaga waktu menyambung:
- Motor dan mobil parkir digambar lewat `fleet` (src/engine/fleet.ts), jangan satu per satu.
- Sudut paling berat hampir tidak punya sisa: area uji waktu hujan 1,29 dari 1,3 juta segitiga dan 436 dari 450 perintah gambar.
- Efek gambar memakai `Picture` dari src/engine/picture.ts.
- Mobil pertama kali dinaiki berhenti sekitar 0,2 detik, terutama karena suara baru dinyalakan saat itu (audio.ts). Nyalakan suara lebih awal, misalnya waktu tombol mulai ditekan.
