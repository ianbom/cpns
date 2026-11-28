# Analisis PDF sumber

Delapan pengumuman pengadaan 2026 dan dua lampiran BPKP. Seluruhnya memiliki teks yang dapat dibaca setidaknya di sebagian halaman. Kejaksaan hlm. 23 memakai scan dengan OCR bawaan yang keliru. Kop surat Kemenkop hlm. 1 memuat kontak di gambar. Transkripsi visual dibatasi checksum dan koordinat. Gambar, QR, stempel, dan tanda tangan tetap dapat dibuka pada halaman PDF sumber.

| File | Nomor | Tanggal | Halaman | Struktur dan relasi |
|---|---|---|---:|---|
| BPK.pdf | 01/B/S.Peng/SETJEN/KPG.02.01/11/2026 | 27 Nov 2026 | 38 | A–G hlm. 1–9, Lampiran 1 regional hlm. 10–12, Lampiran 2 matriks unit hlm. 13–31, Lampiran 3 deskripsi/kriteria/penghasilan hlm. 32–36, Lampiran 4 matriks dokumen hlm. 37–38. |
| BPKP.pdf | KP.00.01/PENG-2/SU/02/2026 | 27 Nov 2026 | 6 | A–D. Persyaratan hlm. 1–2, pendaftaran hlm. 2–3, bobot dan jadwal hlm. 4–5, kontrak/kontak hlm. 6. Lampiran III dirujuk dan masih absen. |
| BPKP-1.pdf | KP.00.01/PENG-2/SU/02/2026 | 27 Nov 2026 | 6 | Lampiran I. Sepuluh nomor jabatan memuat 21 kelompok pendidikan, subtotal, uraian jabatan, dan rentang penghasilan. Nomor digabung vertikal. Beberapa baris kualifikasi muncul di halaman berikutnya. |
| BPKP-2.pdf | KP.00.01/PENG-2/SU/02/2026 | 27 Nov 2026 | 35 | Lampiran II. 554 baris penempatan pada 52 unit, dengan header berulang dan total 2.007 di hlm. 35. Penulisan lengkap «Pendidikan dan Pelatihan» dipasangkan dengan «Diklat» pada dua kelompok Lampiran I. |
| BSSN.pdf | PENG.102/BSSN/SU/KP.02.01/11/2026 | 26 Nov 2026 | 14 | I–IX hlm. 1–12. Lampiran I hlm. 13 memuat dua kategori kuota dan satu kelompok penempatan bersama. Lampiran II hlm. 14 memuat jadwal. |
| Kejaksaan.pdf | PENG-1/C/Cp.2/11/2026 | 27 Nov 2026 | 23 | I matriks hlm. 1–3, II deskripsi hlm. 3–5, III wilayah hlm. 5, IV–V persyaratan hlm. 6–10, VI dokumen hlm. 11–14, VII–VIII tes dan nilai hlm. 14–20, IX jadwal hlm. 20–21, X catatan hlm. 21–23. |
| KEMENHAM.pdf | SEK-1143.KP.02.01 TAHUN 2026 | 27 Nov 2026 | 16 | I–X hlm. 1–11, daftar unit dan wilayah hlm. 1–2, Lampiran I matriks hlm. 12–15, Lampiran II deskripsi/penghasilan hlm. 16. |
| KEMENKOP.pdf | 12 /Pum/SM.KOP/2026 | 26 Nov 2026 | 55 | Ringkasan per jabatan hlm. 2–3, ketentuan/dokumen/jadwal hlm. 3–8, Lampiran I matriks unit hlm. 9–53, Lampiran II template hlm. 54–55. |
| KEMENKUM.pdf | SEK.2-KP.02.01-326 | 27 Nov 2026 | 17 | Unit dan aturan hlm. 1–11, tabel jadwal hlm. 8–9, lampiran alokasi hlm. 12–17. |
| MA.pdf | 34/SEK/PENG.KP1.1.2/XI/2026 | 27 Nov 2026 | 17 | Tabel kode hlm. 2–4, ketentuan hlm. 4–14, jadwal hlm. 14–15, kontak/ketentuan hlm. 15–17. Lampiran I satuan kerja dirujuk pada hlm. 1 tetapi absen. |

## Hal yang memengaruhi parsing

- BPK memakai kode huruf untuk regional, baris unit sebagai subtotal, dan jenis kebutuhan di subbaris. Kolom pendidikan matriks merupakan grup. Pada Lampiran 3, jabatan yang terbelah dilanjutkan ke halaman berikutnya. Lampiran 4 memakai tanda centang per kategori.
- BSSN mencantumkan catatan kurikulum sebagai bagian kualifikasi yang terpisah dari matriks kuota. Baris kuota bukan jumlah per kota.
- Kemenkop tidak mengulang header di sebagian halaman dan mencetak sisa potongan sel di atas baris pertama. Gunakan batas garis tabel dan kolom, baru wariskan jabatan. KemenHAM, Kemenkum dan MA juga memotong daftar prodi pada pergantian halaman.
- Kejaksaan memulai ulang nomor pada bagian tenaga kesehatan. Cakupan persyaratan mencakup jenis kebutuhan, jabatan, dan kombinasi keduanya. Kolom usia, IPK, fisik dan bentuk pengujian memiliki struktur tersendiri.
- KemenHAM dan Kemenkum menyebut unit pusat dan wilayah tanpa selalu membagi kuota per wilayah. MA menyajikan total yang cocok pada tingkat kode meski rincian penempatan absen.
- Sepuluh checksum berbeda. Kedua lampiran BPKP memakai nomor dan tanggal pengumuman induk. Nomor BPKP memuat `/02/2026` dan tanggal tercetak 27 November 2026.
- Kuota BPK, Kemenkop, dan kategori yang punya ringkasan diperiksa terhadap rincian. Bukti rekonsiliasi lengkap tercatat pada [laporan JSON](../data/reports/quota-reconciliation.json).
