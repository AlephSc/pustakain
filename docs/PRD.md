# Product Requirements Document (PRD) — Pustakain

Dokumen ini merinci kebutuhan **Pustakain**, aplikasi **Perpustakaan Sekolah Digital berbasis web** untuk uji kompetensi **UKK SMK RPL 2025/2026 — Paket 4 (SPK P4-25/26, Kode KM25.4.1.1)**.

Label sumber informasi:
- **`[PDF]`** — fakta langsung dari naskah soal SPK P4-25/26.
- **`[Asumsi]`** — rincian operasional yang tidak ditetapkan soal; diputuskan secara eksplisit agar sistem konsisten.
- **`[Tambahan]`** — rancangan teknis arsitektur (skema database, API, keamanan) untuk memenuhi flowmap dan tabel fitur.
- **`[Data Contoh]`** — angka serta isi data seed (`db/seed.sql`) yang hanya dipakai sebagai contoh uji.

---

## 1. Tujuan & Batasan Soal `[PDF]`

1. Membuat **aplikasi Perpustakaan Sekolah Digital berbasis web** untuk memudahkan siswa dan admin perpustakaan dalam **peminjaman dan pendataan buku**.
2. Aplikasi dijalankan **tanpa internet menggunakan `localhost`** pada saat uji praktik, serta tetap kompatibel dengan deployment standar Next.js + PostgreSQL (Vercel + Neon) via satu codebase yang sama `[Tambahan]`.
3. Wajib mengikuti **Flowmap Sistem Usulan** pada Gambar Kerja halaman 3 SPK P4-25/26.
4. Menyediakan basis data `.sql`, dokumentasi (ERD, deskripsi program, fungsi/prosedur, debugging, evaluasi singkat), serta manual singkat penggunaan.

---

## 2. Hasil yang Diharapkan & Matriks Fitur `[PDF]`

### Hasil yang Diharapkan (Persis Soal)

| Admin | User (Siswa) |
|---|---|
| Dapat Melakukan Login | Dapat Melakukan Login |
| Melakukan Pemilihan Menu | Melakukan Peminjaman Buku |
| Melakukan CRUD | Melakukan Pengembalian Buku |

### Tabel Fitur & Hak Akses (Persis Soal)

| Fitur | User (Siswa) | Admin | Implementasi di Pustakain |
|---|:---:|:---:|---|
| Daftar | V | V | Halaman `/daftar` + `POST /api/auth/daftar` (daftar anggota siswa otomatis login) & `/admin/anggota` (admin mendaftarkan anggota) |
| Login | V | V | Halaman `/login` + `POST /api/auth/login` (pemilihan mode peran Admin / Siswa + validasi kredensial) |
| Pemilihan Menu | V | V | `/admin` (Kelola Data Buku, Transaksi, Kelola Anggota, Pencarian) & `/siswa` (Peminjaman Buku, Pengembalian Buku, Pencarian) |
| Melakukan CRUD Transaksi | V | V | Admin: `/admin/transaksi` (Create/Read/Update/Delete); Siswa: `/siswa/peminjaman` & `/siswa/pengembalian` (buat pinjaman & proses pengembalian miliknya) |
| Melakukan CRUD Data Buku | X | V | `/admin/buku` + `/api/buku` (diblokir `403` di server untuk role `siswa`) |
| Melakukan CRUD Kelola Anggota | X | V | `/admin/anggota` + `/api/anggota` (diblokir `403` di server untuk role `siswa`) |
| Pencarian untuk Kondisi Tertentu | V | V | `/siswa/cari`, `/admin/cari`, serta `GET /api/cari` dengan filter kata kunci, kondisi ketersediaan, status transaksi, dan rentang tanggal |

---

## 3. Peran Pengguna & User Stories

| Peran | Kebutuhan Utama |
|---|---|
| **Admin** | Login ke dashboard admin, memilih menu (Kelola Data Buku, Transaksi, Kelola Anggota, Pencarian), menambah/mengubah/menghapus buku, mengelola anggota perpustakaan beserta akun loginnya, memantau/mengubah/menghapus transaksi, serta melakukan pencarian kondisi tertentu. |
| **Siswa (User)** | Mendaftar sebagai anggota jika belum terdaftar (`/daftar`), login ke dashboard siswa, memilih menu Peminjaman atau Pengembalian buku, meminjam buku yang stoknya tersedia, mengembalikan buku yang sedang dipinjam, serta mencari buku atau riwayat transaksi pribadinya. |

### Kriteria Terima (Acceptance Criteria)

1. Setiap node pada flowmap Gambar Kerja memiliki padanan rute/halaman nyata (100% flowmap compliance).
2. Siswa yang belum terdaftar diarahkan ke `/daftar`, setelah mendaftar langsung memiliki akun + data anggota aktif dan otomatis masuk ke `/siswa`.
3. Validasi login gagal mengembalikan pesan error pada form `/login` (bukan halaman error mentah).
4. Peminjaman mengurangi `buku.tersedia` sebanyak 1 secara atomik (`FOR UPDATE`), dan menolak dengan `409 STOK_HABIS` jika `tersedia = 0`.
5. Pengembalian mengubah status transaksi menjadi `dikembalikan`, mengisi `tanggal_kembali`, dan menambah `buku.tersedia` sebanyak 1; pengembalian ganda pada transaksi yang sama ditolak `409 SUDAH_DIKEMBALIKAN`.
6. Invarian basis data `0 <= tersedia <= stok` selalu dijaga pada transaksi maupun saat admin mengubah stok buku.
7. Permintaan `POST/PATCH/DELETE /api/buku` dan `/api/anggota` oleh peran `siswa` ditolak server dengan status HTTP `403 Forbidden`.
8. Aplikasi berjalan penuh offline di `http://localhost:3000` tanpa request ke CDN atau layanan internet eksternal.

---

## 4. Keputusan Asumsi & Sumber Data `[Asumsi]` / `[Tambahan]` / `[Data Contoh]`

| Topik | Status | Keputusan Kerja di Pustakain |
|---|---|---|
| Skema tabel DB | `[Tambahan]` | SPK P4 hanya menyediakan flowmap (tanpa gambar ERD). Lima tabel (`users`, `anggota`, `buku`, `transaksi`, `log_aktivitas`) dirancang agar seluruh node flowmap dan tabel fitur terpenuhi. |
| Identitas anggota & buku | `[Asumsi]` | Anggota memakai `nis` (unik), `nama`, dan `kelas`; Buku memakai `kode_buku` (unik, huruf kapital), `judul`, `penulis`, `penerbit`, `tahun`, `stok`, dan `tersedia`. |
| Jatuh tempo pinjaman | `[Asumsi]` | Soal tidak mengatur denda/jatuh tempo wajib; kolom `tanggal_target` disediakan sebagai target opsional (bawaan +7 hari sejak `tanggal_pinjam`) tanpa mekanisme denda otomatis. |
| Pencarian kondisi tertentu | `[Asumsi]` | Meliputi pencarian buku (judul/kode/penulis dengan kondisi `semua`, `tersedia`, `habis`, `aktif`, `nonaktif`), anggota (`nis`/`nama`/`kelas` dengan status `aktif`/`nonaktif` khusus admin), dan transaksi (`kode`/`judul`/`siswa` dengan status `dipinjam`/`dikembalikan` serta rentang tanggal). |
| Keamanan & hash | `[Tambahan]` | Kata sandi di-hash dengan `scrypt` (88 karakter), sesi memakai cookie `HttpOnly` bertanda tangan HMAC-SHA256, dan mutasi API dilindungi pemeriksaan `Origin`. |
| Seed awal (`db/seed.sql`) | `[Data Contoh]` | Berisi 1 admin (`admin`), 3 siswa anggota (`siswa1`–`siswa3`), 8 buku (`BK-001`–`BK-008`, termasuk `BK-008` stok 0 untuk uji kondisi habis), serta 3 transaksi awal. Seluruh angka/nama merupakan data contoh, bukan ketentuan soal. |
