# Laporan kualitas data

Sepuluh PDF dan 227 halaman tercatat. Ekstraksi lokal memproses seluruh berkas. Validasi ekstraksi memeriksa bukti bentuk, relasi, cakupan, dan alokasi. Status halaman menandai hasil pemeriksaan ekstraksi, sedangkan status dokumen juga mempertimbangkan lampiran yang absen serta masalah sumber.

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
| **Jumlah** | **12.532** | **12.532** | **0** |

BPK juga cocok pada ringkasan regional Jawa 555, Sumatera 73, Kalimantan 47, dan Sulawesi/Maluku/Papua/Bali/Nusa Tenggara 277. Kemenkop cocok setelah pemetaan nama «Penerjemah Bahasa Inggris Ahli Pertama» di ringkasan ke judul «Penerjemah Ahli Pertama» di lampiran, serta penyesuaian tiga label pelaksana yang dipisah dari nama di tabel ringkasan. [Rekonsiliasi kuota](../data/reports/quota-reconciliation.json)

## Temuan sumber

- BPKP cocok pada 21 kelompok jabatan. Lampiran II memerinci 1.966 kebutuhan umum dan 41 kebutuhan penyandang disabilitas. Lampiran III untuk template tetap absen.
- BSSN mencantumkan lima alternatif lokasi dengan kuota bersama. Penyaringan lokasi mengacu pada cakupan yang terbukti.
- MA menyebut Lampiran I daftar satuan kerja. Alokasi berkode cocok dengan total 4.430 dan detail kota tetap belum tersedia.
- Penghasilan BPK merujuk SSCASN. KemenHAM memberikan rentang per jabatan dan ketentuan CPNS 80% pada lampiran. Nominal instansi lain tetap kosong bila sumber tidak menyebutkannya.
- Teks dan tabel mentah mempertahankan syarat kompleks. Sebagian klausa, terutama kondisi persyaratan dan ketentuan fisik Kejaksaan, perlu dibaca dengan konteks asli. Hasil pencarian dan profil merupakan alat bantu peninjauan.

[Temuan JSON](../data/reports/unresolved-issues.json) · [Cakupan halaman](../data/reports/page-coverage.json) · [Ringkasan validasi](../data/reports/validation-report.json)
