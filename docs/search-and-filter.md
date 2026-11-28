# Pencarian dan filter

## Kata kunci

Pencarian memeriksa jabatan, pendidikan, instansi, lokasi, kode formasi, bidang, jenis kebutuhan, dan cuplikan ketentuan. Setiap kata perlu cocok dengan teks atau hasil pencocokan Fuse.js. Kecocokan pada jabatan, prodi, dan instansi didahulukan. Tanda kutip mengharuskan frasa muncul persis. [Mesin pencarian](../lib/search/engine.ts)

| Contoh | Arti |
| --- | --- |
| `"Ahli Pertama"` | Mencari frasa sebagai satu istilah |
| `instansi:BPK kuota:>=2` | Membatasi instansi dan kuota minimum |
| `jenjang:S1 prodi:"Ilmu Hukum"` | Mencocokkan jenjang dan program pada kualifikasi yang sama |
| `provinsi:"Jawa Barat"` | Membatasi provinsi, termasuk provinsi alternatif yang terindeks |

Kualifikasi bidang memakai nilai yang tercantum dalam indeks, dengan pencocokan tanpa membedakan kapitalisasi. Awalan yang tersedia meliputi `instansi`, `jabatan`, `jenis`, `bidang`, `lokasi`, `provinsi`, `wilayah`, `kota`, `jenjang`, `prodi`, `kebutuhan`, `status`, serta `kuota` dengan operator `=`, `>`, `>=`, `<`, dan `<=`. [Pengurai kueri](../lib/search/engine.ts).

## Filter dan tautan

- Beberapa nilai inklusi pada satu filter berarti salah satu nilai boleh cocok. Filter berbeda harus sama-sama terpenuhi. Nilai eksklusi mengeluarkan formasi yang cocok dengan salah satu nilai yang dikecualikan.
- Parameter filter dapat diulang. Misalnya, `/formasi?category=Umum&province=Jawa+Barat&province=Jawa+Tengah`. Awalan `omit_` menandai eksklusi. Pemilihan inklusi atau eksklusi di UI memindahkan nilai dari kelompok lawannya.
- Batas kuota, batas penghasilan, IPK, usia, tahun, persyaratan, serta rentang tenggat memakai kolom terindeks. Filter rentang penghasilan memeriksa irisan dengan rentang yang tercantum. Filter IPK dan usia mengecualikan formasi tanpa batas yang relevan. Filter tanggal memakai `YYYY-MM-DD`.
- Hitungan opsi mengikuti kueri dan filter lain. Penelusuran awal memakai relevansi. Nilai kosong tampil terakhir. Tahan Shift saat memilih header tabel untuk menambah kolom pengurutan. Grup dapat dibentuk menurut instansi, jabatan, provinsi, jenjang, atau kebutuhan. Ukuran halaman tersedia 10, 25, 50, dan 100.
- Opsi gabungan program studi dapat meminta semua pilihan. Opsi terkait menampilkan kualifikasi yang perlu diverifikasi. Filter status pendaftaran membedakan tanggal mendatang, sedang berlangsung, segera tutup, selesai, dan belum diketahui. Ambang segera tutup memakai tiga hari kalender inklusif.

[Sintaks URL](../lib/search/state.ts), [penerapan filter](../lib/search/engine.ts), [kontrol filter](../components/explorer/explorer.tsx).

## Ruang kerja dan ekspor

Kotak pencarian menyediakan saran, riwayat, dan pencarian tersimpan. Tautan hasil dapat dibagikan untuk mengulang pencarian publik. Profil dan markah digunakan di browser. Ekspor CSV, XLSX, atau JSON mencakup hasil filter, formasi terpilih, atau seluruh indeks sesuai pilihan pengguna. [Kotak pencarian](../components/explorer/search-box.tsx), [filter lokal](../lib/search/worker.ts), [ekspor](../lib/search/export.ts).
