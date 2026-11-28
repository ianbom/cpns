# Pencocokan pendidikan

Indeks menyimpan setiap opsi kualifikasi sebagai pasangan jenjang dan program. Entri menyertakan teks sumber, kunci kualifikasi, tipe kecocokan `exact` atau `explicit`, serta syarat tambahan bila tersedia. Satu formasi dapat memuat beberapa opsi pendidikan pada alokasi yang sama. [Skema kualifikasi](../lib/data/schema.ts).

## Direktori dan penelusuran

Direktori `/pendidikan` memakai kualifikasi dari indeks formasi. Pada penelusuran, inklusi jenjang, program, dan tipe kecocokan harus terpenuhi pada entri kualifikasi yang sama. Kueri `jenjang:S1 prodi:"Ilmu Hukum"` memerlukan entri S1 Ilmu Hukum. Contoh formasi yang memuat S1 Akuntansi dan D3 Ilmu Hukum tidak memenuhi kueri itu. Aturan yang sama berlaku saat menghitung opsi pendidikan yang tersedia untuk kombinasi filter. [Direktori](../app/pendidikan/page.tsx), [aturan kecocokan](../lib/search/engine.ts), [uji regresi](../tests/unit/search.test.ts).

Pencarian kata kunci memakai teks program yang tercantum, termasuk teks mentah bila tersedia. Gunakan filter atau kualifikasi bidang untuk memeriksa pasangan jenjang dan program secara pasti. Bukti dan syarat tambahan tetap dapat dilihat di detail formasi. [Mesin pencarian](../lib/search/engine.ts), [detail formasi](../app/formasi/[id]/page.tsx).

## Profil pelamar

Jenjang dan prodi dipilih terpisah di profil. Kunci lama tetap dapat dibaca. Halaman profil menampilkan alasan kecocokan, usia, IPK, instansi, lokasi, jenis kebutuhan, dan penghasilan. Syarat yang belum bisa diperiksa tetap tampil bersama konteksnya. Filter profil di penelusuran mengutamakan hasil dengan bukti yang tersedia. [Rekomendasi profil](../components/support/profile.tsx), [filter profil](../lib/search/worker.ts).

Mode terkait bersifat opsional. Kelompok prodi komputasi yang dipetakan dan pasangan jenjang S1/D4 tampil dengan label «Perlu verifikasi». Mode ini menyediakan petunjuk penelusuran. Penerimaan eksplisit membutuhkan ketentuan di dokumen, seperti aturan Kurikulum Merdeka pada lampiran BSSN. [Aturan terkait](../lib/data/education.ts)

Hasil adalah rujukan awal untuk membaca pengumuman. Syarat program studi, penyetaraan yang tertulis, dokumen pendukung, dan ketentuan khusus mengikuti PDF resmi serta revisinya. [Dokumen sumber](../app/dokumen/[id]/page.tsx).
