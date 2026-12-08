# Dokumentasi Modul Program — Pustakain

Dokumen ini merinci setiap modul aplikasi **Perpustakaan Sekolah Digital (Pustakain)** beserta **Input**, **Proses**, **Output**, serta daftar **fungsi dan method** yang dipakai, mengikuti langkah kerja UKK RPL P4 (KM25.4.1.1).

---

## Ringkasan Arsitektur Modul

| Kelompok | Lokasi | Tanggung Jawab |
|---|---|---|
| Autentikasi & Pendaftaran | `lib/server/auth.ts`, `app/api/auth/*`, `app/login/*`, `app/daftar/*` | Login admin/siswa, pendaftaran anggota, hash scrypt, cookie HMAC HttpOnly, penjagaan rute |
| Manajemen Buku | `lib/server/services/buku.ts`, `app/api/buku/*` | CRUD katalog buku, konsistensi `tersedia <= stok`, penolakan hapus buku yang dipinjam |
| Manajemen Anggota | `lib/server/services/anggota.ts`, `app/api/anggota/*` | CRUD anggota perpustakaan, status keanggotaan, penolakan hapus anggota yang bertransaksi |
| Transaksi Peminjaman & Pengembalian | `lib/server/services/transaksi.ts`, `app/api/transaksi/*` | Peminjaman, pengembalian, ubah/hapus transaksi, penguncian baris, statistik |
| Pencarian Kondisi Tertentu | `lib/server/services/cari.ts`, `app/api/cari/route.ts` | Pencarian buku/anggota/transaksi dengan paginasi dan pembatasan peran |
| Log Aktivitas | `lib/server/services/log.ts`, `app/api/log/route.ts` | Rekam jejak mutasi data untuk audit admin |
| Infrastruktur Server | `lib/server/db/*`, `errors.ts`, `http.ts`, `request.ts`, `validate.ts`, `security-headers.ts` | Adapter PostgreSQL/PGlite, transaksi, pemetaan error Postgres, CSRF Origin, validator Zod, header keamanan |
| Format & Antarmuka | `lib/format.ts`, `lib/params.ts`, `app/components/*` | Tanggal Asia/Jakarta, angka, tabel, form, modal konfirmasi, paginasi |

---

## 1. Modul Autentikasi, Sesi & Pendaftaran (`auth`)

- **Berkas:** `lib/server/auth.ts`, `app/api/auth/{login,logout,me,daftar}/route.ts`, `app/login/{page.tsx,LoginForm.tsx}`, `app/daftar/{page.tsx,DaftarForm.tsx}`
- **Input:**
  - Login admin: `username`, `password`.
  - Login siswa: `username`, `password`.
  - Pendaftaran anggota: `nis` (3–15 karakter angka/huruf), `nama` (2–50), `kelas` (1–20), `username` (3–50), `password` (6–200).
  - Permintaan terproteksi: header `Cookie` (`pustakain_session`).
- **Proses:**
  1. Validasi bentuk input dengan Zod (`parseInput`) sebelum menyentuh database.
  2. Pencarian akun pada tabel `users` dan verifikasi kata sandi `scrypt` memakai `timingSafeEqual`.
  3. Penolakan akun dengan status keanggotaan nonaktif memakai kode `403 NONAKTIF` (bukan 401) agar pesan kesalahan yang jelas bagi pengguna.
  4. Pembuatan token sesi bertanda tangan HMAC-SHA256 berumur 12 jam, disimpan pada cookie `HttpOnly; SameSite=Lax; Secure` di produksi.
  5. Pendaftaran anggota membuat baris `users` dan `anggota` dalam satu transaksi, lalu langsungtoken sesi sehingga siswa langsung masuk.
- **Output:** `SignInResult` (`token`, `user`), cookie sesi, atau `AppError` dengan kode `401 INVALID_CREDENTIALS`, `403 NONAKTIF`, `409 DUPLIKAT`.
- **Daftar Fungsi:** `hashPassword`, `verifyPassword`, `issueSessionToken`, `readSessionToken`, `sessionUserForToken`, `getSessionUser`, `getSessionUserFromRequest`, `requireRole`, `assertActorRole`, `signIn`, `daftarAnggota`, `sessionCookie`, `clearSessionCookie`, `dashboardFor`.

---

## 2. Modul Manajemen Buku (`buku`)

- **Berkas:** `lib/server/services/buku.ts`, `app/api/buku/{route.ts,[id]/route.ts}`, `app/(workspace)/admin/buku/page.tsx`, `app/components/BukuManager.tsx`
- **Input:** `kode_buku` (maks 20), `judul` (maks 100), `penulis`, `penerbit`, `tahun`, `stok` (>= 0), `aktif`, serta parameter `q`, `status`, `page`, `limit` untuk daftar.
- **Proses:**
  1. `listBuku` menyusun kondisi `WHERE` berparameter, menghitung total, lalu menerapkan `LIMIT/OFFSET`.
  2. `createBuku`/`updateBuku` menjaga invariant `tersedia <= stok` (ditolak `409 STOK_KURANG`) dan konsistensi `stok >= tersedia`.
  3. `deleteBuku` menolak buku yang masih dipinjam dengan `409 MASIH_DIPAKAI`.
  4. Penurunan `stok` di bawah jumlah buku yang sedang dipinjam ditolak.
- **Output:** `BukuRow`, daftar terpaginasi, atau `AppError` `409 DUPLIKAT` / `409 MASIH_DIPAKAI` / `400 VALIDASI`.
- **Daftar Fungsi:** `listBuku`, `getBuku`, `createBuku`, `updateBuku`, `deleteBuku`.

---

## 3. Modul Manajemen Anggota (`anggota`)

- **Berkas:** `lib/server/services/anggota.ts`, `app/api/anggota/{route.ts,[id]/route.ts}`, `app/(workspace)/admin/anggota/page.tsx`, `app/components/AnggotaManager.tsx`
- **Input:** `nis`, `nama`, `kelas`, `username`, `password`, `aktif`, serta filter `q` (NIS/nama/kelas), `status` (`aktif`/`nonaktif`), `page`, `limit`.
- **Proses:**
  1. `createAnggota` membuat akun `users` dan baris `anggota` dalam satu transaksi.
  2. `updateAnggota` memakai `SELECT ... FOR UPDATE` sehingga perubahan tidak berlomba; kolom `aktif` adalah **status keanggotaan** (`anggota.aktif`), bukan status akun, sehingga penolakan login konsisten `403 NONAKTIF`.
  3. `deleteAnggota` menolak anggota yang memiliki transaksi (`409 MASIH_DIPAKAI`).
  4. `listAnggota` hanya boleh diakses admin dan mengembalikan jumlah pinjaman aktif per anggota.
- **Output:** `AnggotaRow` (dengan `pinjaman_aktif`), daftar terpaginasi, atau `AppError`.
- **Daftar Fungsi:** `listAnggota`, `getAnggota`, `createAnggota`, `updateAnggota`, `deleteAnggota`.

---

## 4. Modul Transaksi Peminjaman & Pengembalian (`transaksi`)

- **Berkas:** `lib/server/services/transaksi.ts`, `app/api/transaksi/{route.ts,[id]/route.ts,[id]/kembali/route.ts}`, `app/(workspace)/{siswa/peminjaman,siswa/pengembalian,admin/transaksi}/page.tsx`, `app/components/{PeminjamanForm,PengembalianManager,TransaksiAdminManager}.tsx`
- **Input:** `id_buku`, `id_anggota`, `tanggal_pinjam`, `tanggal_target`, `catatan`, `status` (`dipinjam`/`dikembalikan`).
- **Proses:**
  1. `pinjamBuku` mengunci baris buku (`FOR UPDATE`), memastikan `tersedia > 0`, lalu mengurangi `tersedia` dan membuat transaksi dalam satu transaksi DB (anti race condition).
  2. `kembalikanBuku` mengunci baris transaksi, menolak pengembalian ganda (`409 SUDAH_DIKEMBALIKAN`), dan mengembalikan `tersedia` buku.
  3. `updateTransaksi`/`deleteTransaksi` oleh admin mengembalikan stok buku bila transaksi dihapus saat masih dipinjam.
  4. `getStatistikAdmin` dan `getStatistikSiswa` menghitung agregat dengan satu kueri SQL.
- **Output:** `TransaksiRow`, daftar terpaginasi, statistik, atau `AppError` `409 STOK_HABIS` / `409 SUDAH_DIKEMBALIKAN` / `403 FORBIDDEN`.
- **Daftar Fungsi:** `listTransaksi`, `getTransaksi`, `pinjamBuku`, `kembalikanBuku`, `updateTransaksi`, `deleteTransaksi`, `getStatistikAdmin`, `getStatistikSiswa`.

---

## 5. Modul Pencarian Kondisi Tertentu (`cari`) & Log Aktivitas (`log`)

- **Berkas:** `lib/server/services/cari.ts`, `app/api/cari/route.ts`, `app/(workspace)/{siswa,admin}/cari/page.tsx`, `app/components/PencarianPanel.tsx`, `lib/server/services/log.ts`, `app/api/log/route.ts`
- **Input (cari):** `jenis` (`buku`/`anggota`/`transaksi`), `q`, `status`, `page`, `limit`.
- **Proses (cari):** penyusunan kueri berparameter per jenis; untuk siswa hasil transaksi dibatasi ke miliknya sendiri, sedangkan daftar anggota hanya untuk admin; seluruh hasil dipaginasi.
- **Proses (log):** setiap mutasi katalog/anggota/transaksi menulis baris `log_aktivitas`; endpoint log hanya dapat dibaca admin.
- **Output:** hasil pencarian terpaginasi atau `LogRow`.
- **Daftar Fungsi:** `cariKondisiTertentu`, `listLog`.

---

## 6. Modul Infrastruktur Server, Database, HTTP & Format

- **Berkas:** `lib/server/db/{index.ts,pg.ts,pglite.ts,types.ts}`, `lib/server/{errors.ts,http.ts,request.ts,validate.ts,security-headers.ts}`, `lib/{format.ts,params.ts}`
- **Input:** SQL berparameter, objek `Request`, error PostgreSQL, nilai tanggal/angka.
- **Proses:** adapter `pg` (PostgreSQL/Neon) atau `PGlite` (lokal/uji), pembungkus handler API (`route`), validasi `Origin`/`Sec-Fetch-Site`, validasi tanggal kalender nyata, pemetaan error Postgres (`23505` duplikat, `23503`/`23001` masih dipakai, `23514`/`23502` data tidak valid), dan penyisipan header keamanan (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS di produksi).
- **Output:** `DbQueryResult<T>`, respons JSON seragam, dan string terformat `id-ID`.
- **Daftar Fungsi:** `query`, `withTransaction`, `setDatabaseForTests`, `AppError`, `mapDbError`, `route`, `jsonError`, `assertSameOrigin`, `readJson`, `parseId`, `pageParams`, `parseInput`, `dateString`, `securityHeaders`, `formatDateTime`, `formatDate`, `formatDateShort`, `todayJakarta`, `addDaysJakarta`, `formatNumber`, `isoDateOnly`, `firstParam`, `pageNumber`.

---

## 7. Modul Komponen Antarmuka (`app/components`)

Seluruh komponen adalah lapisan tampilan di sisi klien; sumber kebenaran tetap API server. Data awal dikirim Server Component sebagai prop, aksi memakai `fetch` + `router.refresh()`.

| Komponen | Input | Proses | Output |
|---|---|---|---|
| `AppShell`, `SidebarNav`, `RoleGuard`, `LogoutButton`, `PageHeader`, `SummaryCards` | `children`, sesi, menu per peran, judul, kartu ringkasan | Kerangka dua kolom, penanda menu aktif via `usePathname()`, tautan hanya untuk peran sah, tombol keluar 44 px | Halaman responsif, navigasi per peran, kartu ringkasan |
| `PeminjamanForm` | daftar buku tersedia | Validasi klien, POST `/api/transaksi`, status `busy` | Pesan hasil dan daftar buku terupdate |
| `PengembalianManager` | transaksi siswa yang dipinjam | POST `/api/transaksi/[id]/kembali`, konfirmasi pengembalian | Status transaksi terbaru |
| `BukuManager`, `AnggotaManager`, `TransaksiAdminManager` | `endpoint`, `items`, `columns`, `fields` | Modal tambah/ubah, validasi `maxLength`/`required`, POST/PATCH/DELETE, `alertdialog` untuk hapus | Tabel data terbaru dan pesan aksi |
| `PencarianPanel` | jenis pencarian, kata kunci | Form GET ke `/api/cari`, paginasi mempertahankan filter | Hasil pencarian terpaginasi |
| `DataTable`, `ModalKonfirmasiHapus`, `Pagination`, `EmptyState`, `Alert`, `Badges`, `PilihanMenuCard` | data, status, pesan | Tabel dapat digulir, modal dengan tombol Escape, tautan halaman, notifikasi aksesibel | Tabel, modal, tautan, notifikasi |

---

## Ringkasan Alur Data

```mermaid
flowchart LR
  A[Server Component] -->|props awal| B[Komponen klien]
  B -->|fetch + Origin| C[API Route]
  C -->|validasi Zod + otorisasi peran| D[Service]
  D -->|SQL berparameter + transaksi| E[(PostgreSQL / PGlite)]
  E --> D --> C -->|JSON| B
  B -->|router.refresh| A
```
