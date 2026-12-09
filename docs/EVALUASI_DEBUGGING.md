# Evaluasi & Catatan Debugging — Pustakain (UKK RPL P4)

## 1. Bug & Masalah yang Ditemukan dan Diperbaiki

| # | Lokasi / Kasus | Penyebab | Perbaikan | Status |
|---|---|---|---|---|
| 1 | `lib/server/db/index.ts` + berkas uji | Modul `db` dimuat dua kali (spesifier berbeda antara kode aplikasi dan berkas uji), sehingga `setDatabaseForTests()` tidak berlaku dan pengujian menulis ke database PGlite disk lokal di `.data/pglite` | Status koneksi dipindahkan ke `globalThis` sehingga seluruh instance modul memakai satu sumber kebenaran; pengujian kini memakai database in-memory yang benar-benar terisolasi | Selesai |
| 2 | `lib/server/errors.ts` + berkas uji | Modul `errors` juga bisa dimuat dua kali, sehingga `error instanceof AppError` bernilai `false` dan validasi status HTTP pada berkas uji selalu gagal | Kelas `AppError` disimpan sebagai instans tunggal di `globalThis` sehingga identitas kelas konsisten | Selesai |
| 3 | `lib/server/errors.ts` | Pelanggaran `ON DELETE RESTRICT` dilaporkan PostgreSQL dengan SQLSTATE `23001`, sedangkan pemetaan hanya menangani `23503`, sehingga hapus data terpakai berakhir sebagai error `500` | `23001` dipetakan bersama `23503` menjadi `409 MASIH_DIPAKAI` | Selesai |
| 4 | `lib/server/services/anggota.ts` | Field `aktif` pada ubah anggota ikut mengubah status akun (`users.aktif`), sehingga anggota nonaktif mendapat `401 INVALID_CREDENTIALS` (disangka kata sandi salah) | `aktif` diperlakukan sebagai **status keanggotaan** (`anggota.aktif`); akun dibiarkan aktif sehingga penolakan login menjadi `403 NONAKTIF` dengan pesan yang jelas | Selesai |
| 5 | `lib/server/auth.ts` (registrasi anggota) | Pembuatan anggota baru menuliskan status akun yang sama dengan status keanggotaan, membuat jalur penolakan login tidak konsisten | Akun dibuat aktif; status keanggotaan disimpan pada `anggota.aktif` | Selesai |
| 7 | `lib/server/db/index.ts` | Folder `.data/` belum ada saat aplikasi dijalankan pada salinan fresh sehingga PGlite gagal dengan `ENOENT: mkdir .data/pglite` (login 500) | Folder tujuan PGlite dibuat rekursif sebelum PGlite diinisialisasi | Selesai |
| 6 | `docs/` | Dokumen wajib UKK belum lengkap (`MODUL.md`, `MANUAL.md`, `EVALUASI_DEBUGGING.md`) | Ketiga dokumen dibuat dan `README.md` diperbarui | Selesai |
| 8 | Deploy domain kustom `pustaka.leptopia.web.id` | Domain ditambahkan ke project Vercel sebelum CNAME Cloudflare siap, sehingga verifikasi kepemilikan zona lulus (`verified: true`) tetapi penerbitan sertifikat TLS tidak diulang otomatis → HTTPS gagal handshake dan browser menandai "Not secure" | Domain dilepas dan dipasang ulang pada project Vercel (`DELETE` → `POST /v9/projects/:id/domains`), Vercel langsung menerbitkan sertifikat Let's Encrypt; `http://` kini dialihkan **308** ke `https://` |

## 2. Bukti Pengujian Otomatis & Kualitas Kode

Seluruh pemeriksaan dijalankan dengan `npm run check` (self-check database + 6 suite uji + `tsc --noEmit`) terhadap database PGlite in-memory yang terisolasi:

- **`npm run db:self-check` — 13/13 pemeriksaan LULUS:**
  - Idempotensi `db/schema.sql` + `db/seed.sql` (dijalankan dua kali tanpa duplikasi baris)
  - Keberadaan tabel utama (`users`, `anggota`, `buku`, `transaksi`, `log_aktivitas`)
  - Konsistensi jumlah data seed (buku, anggota, transaksi, log)
  - Verifikasi hash scrypt 88 karakter untuk akun contoh
  - Constraint `UNIQUE` (username, NIS, kode buku, kode transaksi)
  - Constraint `CHECK` (`tersedia <= stok`, nilai tidak negatif)
  - Constraint `ON DELETE RESTRICT` menolak hapus data yang masih dipakai transaksi
  - Ketersediaan indeks `idx_trx_status`, `idx_trx_pinjam`, `idx_trx_buku`, `idx_trx_anggota`, `idx_buku_judul`
- **6 Suite Uji Layanan (`npm run test`) — 41/41 pemeriksaan LULUS:**
  - `tests/auth-daftar.test.mjs` — 7/7 PASS (login admin & siswa, hash scrypt, penolakan kata sandi salah, penolakan lintas peran, pendaftaran anggota + login otomatis, penolakan NIS duplikat `409`)
  - `tests/rbac.test.mjs` — 15/15 PASS (siswa ditolak CRUD buku/anggota/transaksi, akses log, pengembalian transaksi milik siswa lain, isolasi data siswa, akses penuh admin)
  - `tests/buku-anggota.test.mjs` — 7/7 PASS (CRUD buku, invariant `tersedia <= stok`, `409 STOK_KURANG`, hapus buku terpakai `409 MASIH_DIPAKAI`, CRUD anggota, anggota nonaktif `403 NONAKTIF`, hapus anggota terpakai `409 MASIH_DIPAKAI`)
  - `tests/transaksi-concurrency.test.mjs` — 6/6 PASS (pengembalian ganda ditolak, stok berkurang/bertambah, buku habis `409 STOK_HABIS`, peminjaman paralel pada stok 1 hanya meloloskan 1 peminjam, ubah/hapus transaksi oleh admin)
  - `tests/pencarian.test.mjs` — 4/4 PASS (pencarian kondisi tertentu, buku tersedia dengan kata kunci, cari anggota, isolasi transaksi siswa)
  - `tests/log-aktivitas.test.mjs` — 2/2 PASS (mutasi katalog tercatat di log, angka agregasi statistik akurat)
- **Static check:** `tsc --noEmit` 0 error dan `eslint .` 0 error / 0 warning.
- **Build produksi:** `npm run build` (Next.js 16, Turbopack) berhasil; rute `/`, `/login`, `/daftar`, `/siswa/*`, `/admin/*` dan seluruh endpoint API terbentuk tanpa error.

## 3. Catatan Meja Bantu (Troubleshooting)

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Username atau kata sandi salah` | Kredensial salah | Periksa kapitalisasi username dan kata sandi |
| `403 NONAKTIF` | Status keanggotaan dinonaktifkan admin | Admin mengaktifkan kembali anggota pada `/admin/anggota` |
| `409 STOK_HABIS` | Buku tidak tersedia | Kembalikan buku yang sedang dipinjam atau pilih buku lain |
| `409 MASIH_DIPAKAI` | Data masih dipakai transaksi | Kembalikan atau hapus transaksi lebih dahulu |
| Data uji lama masih muncul | PGlite lokal di `.data/pglite` belum dihapus | Hapus `.data/pglite` lalu jalankan ulang aplikasi |

## 4. Rencana Pengembangan Berikutnya

1. Unggah sampul buku ke object storage dengan validasi MIME dan batas ukuran, lalu tampilkan di katalog.
2. Ekspor rekap peminjaman bulanan ke format CSV/PDF untuk laporan kepala perpustakaan.
3. Notifikasi pengingat jatuh tempo peminjaman dan pencatatan denda keterlambatan.
4. Pencatatan riwayat audit per perubahan data anggota beserta nama petugas yang melakukan perubahan.
