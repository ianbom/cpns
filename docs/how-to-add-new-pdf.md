# Menambah PDF

1. Tambahkan PDF ke `Formasi/` atau subfoldernya. Simpan berkas lama jika diperlukan untuk riwayat dokumen.
2. Jalankan `npm run data:sync`. PDF berstruktur baru tetap diinventarisasi dan masuk laporan pemeriksaan. Buka raw JSON sesuai checksum dan lihat PDF di halaman yang sama.
3. Isi profil ber-checksum di `data/mappings/documents.json`. Catat nomor pengumuman, tanggal, halaman total tertulis, kategori, jadwal, dan sumber yang relevan. Pakai `adapter` untuk dokumen yang lulus uji dengan layout yang sudah didukung. Untuk layout baru, tambah cabang parser berbasis grid atau tabel di `scripts/extraction/adapters.py` beserta pemetaan halaman di `scripts/extraction/pdf.py`.
4. Jika dokumen secara eksplisit mengganti seluruh versi sebelumnya, isi `supersedes` dengan kunci profil pendahulu. Pipeline memerlukan instansi sama, urutan tanggal yang valid, dan kecocokan kuota pengganti. Untuk perubahan parsial, dokumentasikan cakupan penggantian dan uji rekonsiliasi sebelum menambahkan dukungan adapter. Nomor serupa tanpa hubungan eksplisit masuk pemeriksaan.
5. Tambah fixture untuk header, baris lintas halaman, sel gabung, lokasi bersama, atau perubahan sumber yang ditemukan. Jalankan `npm run data:sync` dan `npm run data:validate`. Bandingkan grand total dan subtotal yang tersedia, buka contoh hasil di viewer, lalu buat build baru.

Perbarui transkripsi di mapping dengan nomor halaman, kotak koordinat dan teks hasil baca visual. Biarkan data yang absen di laporan. Informasi dari luar PDF lokal perlu menjadi dokumen sumber terpisah.
