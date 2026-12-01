# Laporan kualitas data

Pembaruan 1 Desember 2026 mencakup 17 PDF dan 952 halaman. Validasi memeriksa relasi sumber dan rekonsiliasi kuota. Status pemeriksaan teks untuk halaman hasil OCR dapat berbeda dari status kuota yang diverifikasi melalui tabel atau transkripsi visual.

| Instansi | Kuota tertulis | Leaf terverifikasi | Selisih |
|---|---:|---:|---:|
| BPK | 952 | 952 | 0 |
| BPKP | 2.007 | 2.007 | 0 |
| BSSN | 200 | 200 | 0 |
| Kejaksaan | 1.660 | 1.660 | 0 |
| KemenHAM | 1.000 | 1.000 | 0 |
| Kemenkop | 986 | 986 | 0 |
| Kemenkum | 1.297 | 1.297 | 0 |
| Mahkamah Agung | 4.430 | 4.430 | 0 |
| Kemenhut | 70.000 | 70.000 | 0 |
| Kementan | 2.364 | 2.364 | 0 |
| Kemlu | 285 | 285 | 0 |
| Kemenkes | 12.612 | 0 | 12.612 |
| **Jumlah dataset utama** | **97.793** | **85.181** | **12.612** |

BPK juga cocok pada ringkasan regional Jawa 555, Sumatera 73, Kalimantan 47, dan Sulawesi/Maluku/Papua/Bali/Nusa Tenggara 277. Kemenkop cocok setelah pemetaan nama «Penerjemah Bahasa Inggris Ahli Pertama» di ringkasan ke judul «Penerjemah Ahli Pertama» di lampiran, serta penyesuaian tiga label pelaksana yang dipisah dari nama di tabel ringkasan. [Rekonsiliasi kuota](../data/reports/quota-reconciliation.json)

## Temuan sumber

- Kemenhut memiliki 3.281 baris sumber. Sebanyak 31 baris berkuota nol. Sel pendidikan gabung diterapkan pada baris yang merujuk sel yang sama, dengan bukti halaman di JSON. [Portal Kemenhut](https://casn.kehutanan.go.id/pengumuman.html?id=7646a6d6-d057-4609-8fd0-f7a4ac1fb988)
- Kementan memiliki 1.013 baris CPNS dari 43 halaman portal. ID sumber, halaman, kuota, pilihan pendidikan, penempatan, dan estimasi gaji disimpan pada snapshot web. Lokasi administratif terpisah kosong dalam sumber web ini. Tanggal terbit portal 29 November, sedangkan PDF bertanggal 28 November. [Tabel resmi](https://casn.pertanian.go.id/2026/formasi) · [JSON sumber](../data/sources/kementan-2026.json)
- Kemlu memiliki 22 kelompok pada tabel pindaian halaman 2–7. Transkripsi kuota cocok dengan total. Jika daftar unit berbagi kuota, penempatan akhir ditentukan panitia. [Portal Kemlu](https://e-casn.kemlu.go.id/pengumuman/detail/343243399) · [Transkripsi](../data/sources/kemlu-2026.json)
- Kemenkes menampilkan PDF pengumuman dan dua lampiran persyaratan. Rincian kuota per penempatan dirujuk ke SSCASN. Akses otomatis ke layanan publik rincian SSCASN mendapat HTTP 403. [Pengumuman Kemenkes](https://casn.kemkes.go.id/Pengumuman.rpd)
- Pengumuman web resmi Kemenag (5.840) dan Polri (750) tersedia di direktori instansi sebagai ringkasan di luar agregat dataset utama. Pengelompokan jabatan dan lokasi memerlukan tabel resmi per alokasi. [JSON pengumuman web](../data/sources/web-announcements-2026.json)

- BPKP cocok pada 21 kelompok jabatan. Lampiran II memerinci 1.966 kebutuhan umum dan 41 kebutuhan penyandang disabilitas. Lampiran III untuk template tetap absen.
- BSSN mencantumkan lima alternatif lokasi dengan kuota bersama. Penyaringan lokasi mengacu pada cakupan yang terbukti.
- MA menyebut Lampiran I daftar satuan kerja. Alokasi berkode cocok dengan total 4.430 dan detail kota tetap belum tersedia.
- Penghasilan BPK merujuk SSCASN. KemenHAM memberikan rentang per jabatan dan ketentuan CPNS 80% pada lampiran. Nominal instansi lain tetap kosong bila sumber tidak menyebutkannya.
- Teks dan tabel mentah mempertahankan syarat kompleks. Sebagian klausa, terutama kondisi persyaratan dan ketentuan fisik Kejaksaan, perlu dibaca dengan konteks asli. Hasil pencarian dan profil merupakan alat bantu peninjauan.

[Temuan JSON](../data/reports/unresolved-issues.json) · [Cakupan halaman](../data/reports/page-coverage.json) · [Ringkasan validasi](../data/reports/validation-report.json)
