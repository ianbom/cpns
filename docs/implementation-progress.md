# Progres implementasi

| Bagian | Keadaan |
| --- | --- |
| Fondasi dan dashboard | Layout responsif, tema, pencarian global, grafik kuota, statistik, dan ringkasan cakupan tersedia. [Fondasi](../app/layout.tsx), [dashboard](../app/page.tsx) |
| Formasi | Pencarian dan filter URL, daftar, tabel, detail, pengelompokan, serta ekspor tersedia. [Explorer](../components/explorer/explorer.tsx), [detail](../app/formasi/[id]/page.tsx) |
| Direktori dan jadwal | Instansi, pendidikan, lokasi penempatan, serta jadwal memiliki rute sendiri. [Instansi](../app/instansi/page.tsx), [pendidikan](../app/pendidikan/page.tsx), [lokasi](../app/lokasi/page.tsx), [jadwal](../app/jadwal/page.tsx) |
| Ruang kerja | Profil, formasi tersimpan, dan perbandingan memakai penyimpanan browser. [Profil](../app/profil/page.tsx), [tersimpan](../app/tersimpan/page.tsx), [perbandingan](../app/bandingkan/page.tsx) |
| Bukti dan kualitas | Penampil PDF, rujukan halaman, cakupan, status verifikasi, dan rekonsiliasi tersedia pada antarmuka. [Dokumen](../app/dokumen/page.tsx), [kualitas data](../app/kualitas-data/page.tsx) |
| Data dan uji integrasi | Pembaruan 17 Desember 2026 memuat 28.683 ID formasi SSCASN dari 23 instansi dan 142.954 kuota. Kemenpora tercantum dalam surat BKN, tanpa rincian terkonfirmasi. [Pipeline](../scripts/extraction/pipeline.py) · [Laporan kualitas](./data-quality-report.md) |

Verifikasi snapshot mencakup checksum sumber dan salinan viewer, sinkronisasi berulang, validasi skema dan relasi, serta kecocokan KPI. Uji browser mencakup pencarian berbasis URL, filter seluler, ekspor, dokumen sumber, dan privasi profil.

Indeks profil terbagi dalam respons maksimal 2.500 baris per halaman. Pencocokan, bookmark, catatan dan perbandingan tetap di browser. Filter dokumen BPK dan BPKP membuka arsip penempatan. Statistik nasional hanya memakai ID unik dari gelombang CPNS nasional SSCASN.

Validasi data, lint, pemeriksaan tipe, build produksi, 13 tes Vitest, 6 tes Python dan 10 tes Playwright lulus. Satu tolok ukur opsional Vitest dilewati. Pemeriksaan API per instansi mencocokkan seluruh 28.683 baris.

Verifikasi 17 Desember mencakup 24 PDF, 1.741 halaman, checksum salinan viewer dan kecocokan setiap ID serta kuota dengan salinan SSCASN. Selanjutnya, periksa setiap klarifikasi BKN terkait selisih 11.098 kuota, status Kemenpora, dan rincian pendidikan 263 formasi guru. Pertahankan penanda ketidakpastian sampai tersedia bukti resmi.

Kondisi persyaratan yang belum stabil untuk dinormalisasi tetap disimpan bersama kutipan sumber. Revisi yang mengganti sebagian alokasi masih memerlukan adapter dan pemeriksaan cakupan. Tesseract tersedia sebagai jalur ekstraksi opsional. Dataset saat ini memakai text layer dan transkripsi visual terverifikasi untuk dua area.

## Menjalankan pemeriksaan

```bash
npm run data:sync
npm run typecheck
npm run lint
npm test
npm run build
npm exec playwright install chromium
npm run test:e2e
```

Playwright menjalankan Next.js pada port `3105`. Untuk menjalankan server itu secara manual, gunakan `npx next dev --port 3105`. [Konfigurasi Playwright](../playwright.config.ts).
