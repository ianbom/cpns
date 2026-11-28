# CPNS Formasi Explorer

Cari, saring, bandingkan, dan simpan formasi CPNS dari delapan PDF dalam `Formasi/`. Setiap alokasi dapat ditelusuri ke halaman sumber. Aplikasi memakai Next.js App Router, JSON lokal, dan penyimpanan browser untuk preferensi pribadi.

## Menjalankan aplikasi

Prasyarat Node.js 24 LTS, npm, dan Python 3.11 untuk memperbarui dataset. Snapshot awal sudah tersedia.

```sh
npm ci
npm run dev
```

Buka http://localhost:3000. Gunakan `npm run build` lalu `npm start` untuk runtime produksi. Deployment Node.js atau Vercel perlu menyertakan `data/generated/manifest.json`, snapshot aktif di `data/generated/snapshots/`, dan `public/documents/`. Jalankan sinkronisasi sebelum build jika sumber berubah.

## Memperbarui dataset

```sh
python -m venv .venv
```

Aktifkan virtual environment dengan `.venv\Scripts\Activate.ps1` pada PowerShell atau `source .venv/bin/activate` pada Bash.

```sh
python -m pip install -r requirements.txt
npm run data:sync
```

Tesseract dengan bahasa `ind+eng` dipakai jika diperlukan untuk OCR. Simpan dokumen baru dalam `Formasi/`. Lihat [penambahan PDF](docs/how-to-add-new-pdf.md) untuk menghubungkan adapter serta menguji hasilnya.

## Pemeriksaan

```sh
npm run data:validate
npm run lint
npm run typecheck
npm run test
python -m unittest discover -s tests -p 'test_*.py'
npx playwright install chromium
npm run test:e2e
npm run build
```

## Sumber dan batas data

Sepuluh PDF memuat delapan pengumuman dan dua lampiran BPKP. Dataset pencarian merekonsiliasi 12.532 kebutuhan pada 1.176 alokasi. Lampiran III BPKP dan Lampiran I satuan kerja Mahkamah Agung masih absen dari berkas lokal. [Laporan kualitas data](docs/data-quality-report.md)

CPNS Formasi Explorer adalah alat bantu independen. Pendaftaran resmi dan keputusan administrasi mengikuti SSCASN dan pengumuman instansi. Kecocokan profil membantu membaca persyaratan dan tidak menjamin kelayakan atau kelulusan. [SSCASN](https://sscasn.bkn.go.id/)

## Dokumentasi

- [Analisis PDF](docs/pdf-analysis.md) · [Pipeline](docs/extraction-pipeline.md)
- [Arsitektur](docs/architecture.md) · [Skema](docs/data-schema.md) · [Kamus data](docs/data-dictionary.md)
- [Pencarian dan filter](docs/search-and-filter.md) · [Kecocokan pendidikan](docs/education-matching.md)
- [Progres implementasi](docs/implementation-progress.md)
