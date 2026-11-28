# Kamus data

| Field | Makna |
|---|---|
| id | ID stabil yang diturunkan dari identitas sumber atau kunci entitas. |
| document_id, agency_id, position_id, placement_id | Relasi dokumen, instansi, jabatan, dan unit atau cakupan penempatan. |
| active, supersedes, duplicate_of, revision_date | Status penghitungan dan relasi versi pengumuman. |
| appendix_of | ID pengumuman induk. Leaf tetap di bawah pengumuman induk dan merujuk halaman PDF lampiran. |
| file_name, relative_path, pdf_url | Nama asli, jalur sumber, dan salinan viewer berdasarkan checksum. |
| announcement_date, recruitment_year, extracted_at | Tanggal tercetak, tahun pengadaan, dan waktu pembuatan raw cache. |
| official_quota, extracted_quota, difference | Total tertulis, jumlah leaf terverifikasi, dan selisih. |
| quota, quota_raw | Kuota terurai dan tanda atau angka dalam tabel. |
| allocation_role, allocation_group_id, parent_id | Granularitas alokasi, identitas grup kuota, dan hubungan hierarki. |
| need_type.raw, need_type.normalized | Nama kategori sumber dan kunci kategori pencarian. |
| education_group_id, qualification_ids, shared_quota | Grup pilihan pendidikan yang berbagi kuota. |
| education.level, program, raw, match, condition | Jenjang dan prodi hasil normalisasi, frasa asli, jenis bukti kecocokan, dan kondisi. |
| placement_scope, alternative_locations, alternative_provinces | Tingkat kepastian penempatan serta opsi tanpa pembagian kuota. |
| requirement_ids, required_document_ids | Ketentuan serta dokumen yang terhubung ke alokasi. Periksa kondisi pada teks sumber. |
| source_references, bbox | Bukti halaman dan koordinat area jika dapat ditentukan. |
| raw_text, structured | Teks asli serta subset fakta yang dapat diurai seperti ambang batas, bobot, ikatan, atau sanksi. |
| min, max, currency, period, url | Rentang penghasilan, satuan, dan URL sumber. |
| stage_key, start_date, end_date, timezone, tentative | Tahapan dan tanggal ISO, zona waktu sumber, serta status bahwa jadwal dapat berubah. |
| verification_status | `verified` untuk pemeriksaan yang lulus, `needs_review` untuk keraguan, `unresolved` untuk detail yang belum terpecahkan. |
| field_status | Penjelasan `not_available`, `not_applicable`, `unverified`, atau `unextractable` per field yang belum berisi nilai. |

Dokumen, daftar unit, rincian jabatan, aturan, dan statistik memakai rujukan halaman yang sama. Teks yang tidak dapat dikelompokkan ke skema inti tetap berada di data mentah dan PDF. [Skema data](data-schema.md)
