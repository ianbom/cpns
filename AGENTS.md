# CPNS Formasi Explorer

- Gunakan Bahasa Indonesia untuk antarmuka dan dokumentasi proyek.
- Pertahankan PDF sumber di `Formasi/`. Dataset hasil ekstraksi mengikuti checksum sumber dan salinan viewer.
- Perbaiki data melalui adapter atau mapping dengan rujukan halaman. Jalankan `npm run data:sync` setelah perubahan dan periksa laporan rekonsiliasi.
- Agregasi hanya memakai leaf terverifikasi dari dokumen aktif. Pertahankan total tertulis, selisih, nilai asli, dan ketidakpastian.
- Profil, bookmark, preferensi, catatan, dan pencarian pribadi tetap di browser.
- Jalankan validasi data, lint, typecheck, Vitest, Playwright, dan build sesuai perubahan. Catat temuan serta langkah berikut di [progres implementasi](docs/implementation-progress.md).

<!-- CODEGRAPH_START -->
## CodeGraph

Jika direktori `.codegraph/` sudah ada di root, gunakan `codegraph_explore` atau `codegraph explore` sebelum pencarian kode berbasis teks. Pengindeksan merupakan keputusan pengguna.
<!-- CODEGRAPH_END -->
