# Pipeline ekstraksi

`npm run data:sync` memindai PDF rekursif, menghitung SHA-256, menyiapkan raw cache, menjalankan adapter, menormalisasi, memvalidasi, merekonsiliasi, lalu mengaktifkan snapshot serta salinan PDF untuk viewer.

## Tiga lapisan

1. **Raw.** Cache per SHA-256 menyimpan teks asli dan teks hasil pemulihan, kata, span berkoordinat, tabel serta kotak sel, garis tabel, outline, hyperlink, heading, catatan kaki, gambar, dan transkripsi visual. Posisi menggunakan satuan PDF dan halaman satu-based. Lampiran Kemenhut memakai kompresi gzip untuk JSON raw. PDF sumber mempertahankan aset visual yang tidak ditranskripsi.
2. **Normalisasi.** Adapter memakai geometri dan pengujian berdasarkan dokumen. Nilai asli disimpan terpisah dari slug, jenjang, kuota, tanggal, serta cakupan. Kualifikasi alternatif dikelompokkan. Subtotal dan total tetap memiliki ID serta referensi.
3. **Aplikasi.** Indeks pencarian, statistik, laporan, dan dataset relasional dibangun untuk snapshot yang sama. API mencuplik proyeksi listing. Detail membuka entitas serta seluruh kutipan terkait.

## CPNS nasional 2026

Adapter membaca salinan publik terkompresi dari `data/sources/sscasn-2026.json.gz` secara lokal. Pemeriksaan mencakup checksum, gelombang seleksi, keunikan ID, nilai kuota dan jumlah per instansi. Dokumen tambahan pada `data/mappings/nasional.json` menyediakan teks per halaman, jadwal dan bukti pendukung. Tabel pada dokumen ini tidak ikut dijumlahkan. Laporan rekonsiliasi PDF mengukur cakupan ekstraksi PDF secara terpisah dari [cakupan nasional](data-quality-report.md).

## Eksekusi

- `npm run data:extract` memperbarui cache tanpa publikasi.
- `npm run data:normalize`, `data:index`, dan `data:stats` membangun ulang snapshot lengkap dari cache valid agar indeks dan statistik selalu konsisten.
- `npm run data:validate` memeriksa snapshot aktif. Zod memvalidasi bentuk. Validator memeriksa ID, relasi, siklus hierarki, referensi halaman, cakupan, dan kuota. JSON Schema diturunkan dari Zod.
- Tesseract `ind+eng` dipakai pada teks kosong atau rusak yang terdeteksi. Transkripsi visual yang dipetakan berfungsi untuk bagian scan ber-font campuran, kop surat, atau bagian yang sudah memiliki text layer keliru.

## Publikasi

Lock direktori memastikan satu penulis. Pipeline menyiapkan snapshot pada volume yang sama, memvalidasinya, menyalin PDF checksum yang diperlukan, lalu mengganti manifest aktif secara atomik. Server selalu membaca satu versi. File JSON di root `data/generated/` serta laporan di `data/reports/` merupakan salinan untuk inspeksi. Snapshot lama tetap ada dan dapat disimpan sebagai arsip. Jika ekstraksi gagal, `data/reports/last-failed-extraction.json` mencatat berkas dan pesan galat.

Waktu ekstraksi mengikuti pembuatan raw cache. Dua sinkronisasi atas sumber, konfigurasi, dan cache yang sama memberikan snapshot yang sama. Ekstraksi baru dapat menghasilkan metadata waktu berbeda.
