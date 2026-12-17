# Arsitektur CPNS Formasi Explorer

Aplikasi Next.js App Router menampilkan arsip pengadaan dari PDF lokal di `Formasi/`. Halaman ringkasan, direktori, detail dan kualitas data membaca snapshot yang sama. Rute aplikasi dan navigasi tampil dalam bahasa Indonesia, dengan tema terang dan gelap. [Layout aplikasi](../app/layout.tsx), [ringkasan](../app/page.tsx).

## Dari PDF ke tampilan

1. Pipeline Python menginventarisasi dokumen, menyimpan hasil ekstraksi berdasarkan checksum, dan menyiapkan data terstruktur beserta laporan. Adaptor per keluarga dokumen menangani perbedaan struktur tabel. [Pipeline](../scripts/extraction/pipeline.py), [adaptor](../scripts/extraction/adapters.py).
2. Sinkronisasi memvalidasi data sebelum mengaktifkan snapshot. `data/generated/manifest.json` menunjuk folder `snapshots/<snapshot>/` yang dibaca aplikasi. Publikasi manifest atomik memungkinkan satu permintaan memakai satu snapshot utuh. [Publikasi snapshot](../scripts/extraction/pipeline.py), [pembaca snapshot](../lib/data/server.ts).
3. Skema Zod memeriksa data saat pembaca Node.js memuat snapshot. Referensi sumber menyimpan ID dokumen, halaman, bagian dan teks asli jika tersedia. Detail formasi dan halaman kualitas data menghubungkan hasil ekstraksi ke bukti. [Skema](../lib/data/schema.ts), [detail formasi](../app/formasi/[id]/page.tsx), [kualitas data](../app/kualitas-data/page.tsx).
4. Detail dokumen membuka penampil PDF dengan parameter `page`. Grafik dashboard, navigasi, tabel interaktif, dan ruang kerja berjalan di komponen klien. [Penampil dokumen](../app/dokumen/[id]/page.tsx), [grafik](../components/dashboard/charts.tsx), [navigasi](../components/layout/app-shell.tsx).

## Indeks nasional

Sinkronisasi membaca salinan lokal SSCASN sekali ambil. Tidak ada pengambilan terjadwal. Indeks utama `national.json.gz` berisi satu baris per ID SSCASN. Arsip `search-index.json` dan `vacancies.json` menyimpan rincian PDF untuk penelusuran terpisah, termasuk penempatan BPK dan BPKP. Keduanya tidak dijumlahkan. Referensi web memakai URL, ID baris dan halaman kosong. ID lama dipakai kembali pada pasangan unik yang cocok menurut instansi, jabatan, unit, kategori dan kuota.

Rute `/api/formasi?all=1` mengalirkan indeks nasional. Parameter `format=gzip` mengirim salinan terkompresi untuk pemrosesan lokal. Parameter tambahan `archive=1` memilih arsip PDF. Konsumen `/api/profil` mengikuti tautan `next` sampai bernilai null, mengacu pada snapshot yang sama. Parameter pribadi tetap di browser.

## Pencarian dan data pribadi

Rute `/formasi` merender hasil awal di server. Pembaruan pencarian publik memakai `/api/formasi`, dengan mesin pencarian yang disimpan per snapshot. Worker browser memuat indeks publik saat filter profil, daftar tersimpan, atau ekspor membutuhkannya. [Rute formasi](../app/formasi/page.tsx), [API](../app/api/formasi/route.ts), [cache server](../lib/search/server.ts), [worker](../lib/search/worker.ts).

Browser menyimpan profil, catatan, prioritas, dan daftar banding dalam `localStorage`. Opsi filter publik tersimpan di URL. Filter lokal dikirim dari antarmuka ke worker browser. [Penyimpanan lokal](../lib/local/store.ts), [aliran filter](../components/explorer/explorer.tsx), [aturan pencarian](./search-and-filter.md).

Siapkan snapshot sebelum menjalankan aplikasi atau build. Setelah sinkronisasi data yang akan masuk ke deploy, bangun ulang aplikasi agar halaman yang diprarender memakai snapshot terbaru. Konfigurasi Next menyertakan data hasil ekstraksi saat penelusuran dependensi build. [Skrip npm](../package.json), [konfigurasi Next](../next.config.ts).
