# Skema data

`lib/data/schema.ts` mendefinisikan Zod serta tipe TypeScript. `data/schemas/` berisi JSON Schema hasil generator. Parser menjaga catatan dan field tambahan dengan extensible objects. Semua referensi memakai ID stabil.

| Dataset | Isi dan relasi |
|---|---|
| documents | Pengumuman, checksum, halaman, status, dan relasi revisi. `agency_id` mengarah ke agencies, kecuali surat nasional yang memakai `issuer` untuk penerbit BKN. |
| agencies | Nama resmi, singkatan, jenis, kontak, dan total yang dinyatakan pada dokumen aktif. |
| positions | Jabatan asli dan normalisasi, jenjang, deskripsi, kriteria, serta sumber. |
| education-qualifications | Pilihan jenjang dan prodi, syarat penerimaan, dan penulisan asli. |
| education-groups | Referensi `qualification_ids` untuk pilihan pendidikan yang berbagi alokasi. |
| placements | Unit, struktur organisasi, regional, provinsi, alternatif, dan cakupan detail. |
| vacancies | Hierarki alokasi. `parent_id` merujuk alokasi induk. Leaf menghubungkan jabatan, penempatan, grup pendidikan, persyaratan, dokumen, kompensasi, dan jadwal. |
| requirements dan required-documents | Ketentuan dan dokumen beserta teks asli, cakupan teridentifikasi, format serta batas berkas bila tercantum. |
| selection-stages, selection-rules, schedules | Tahapan, aturan penilaian, dan tanggal dengan sumber. |
| compensations | Penghasilan nominal dalam rupiah, tautan, catatan, dan jabatan terkait. |
| additional-information | Klausul lain beserta sumber, ketentuan, dan fakta yang berhasil diurai. |
| search-index | Arsip formasi hasil ekstraksi PDF dan tabel pendamping. |
| national.json.gz | Indeks mandiri untuk pencarian utama. `sscasn_id` dan `recruitment_id` mengidentifikasi sumber. ID lokal dipertahankan bila cocok. |
| statistics, manifest | Agregat SSCASN, kuota tertulis BKN, tanggal pengambilan dan penunjuk snapshot aktif. |

Satu dokumen dapat memiliki beberapa alokasi untuk satu jabatan. Alokasi per kategori mereferensikan grup pendidikan yang sama saat sumber memberikan pilihan. Rekap nasional hanya menjumlahkan alokasi unik terverifikasi pada snapshot SSCASN aktif. Rekonsiliasi PDF tetap terpisah.

`source_references` menyimpan nama dokumen, halaman PDF satu-based, bagian, tabel atau kutipan, dan kotak koordinat bila tersedia. Gunakan ID dokumen dan `page_number` untuk membuka viewer. Pada sumber web SSCASN, `page_number` bernilai null, `section` memuat ID sumber dan `url` mengarah ke portal resmi. Kuota `0` tetap angka. Nilai `null` maupun cakupan yang tidak tersedia dijelaskan oleh `field_status` dan laporan kualitas. [Kamus data](data-dictionary.md)
