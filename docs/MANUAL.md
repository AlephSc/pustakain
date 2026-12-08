# Manual Penggunaan & Instalasi — Pustakain

Panduan menjalankan Pustakain (Perpustakaan Sekolah Digital) di lingkungan lokal maupun produksi (Vercel + Neon), serta panduan singkat Admin dan Siswa sesuai langkah kerja UKK RPL P4 (KM25.4.1.1).

---

## 1. Instalasi Lingkungan Lokal

### Prasyarat
- Node.js **20.9+** (disarankan Node 22/24 LTS) dan npm **10+**
- PostgreSQL **14+**, atau kosongkan `DATABASE_URL` untuk memakai PGlite tertanam

### Langkah Menjalankan (PostgreSQL Lokal)

```bash
cd pustakain
npm install
cp .env.example .env
# Edit .env: isi DATABASE_URL dan AUTH_SECRET (minimal 32 karakter acak)

# Terapkan skema + data contoh
createdb pustakain
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed.sql

# Verifikasi otomatis sebelum dijalankan
npm run check
npm run dev
```

Buka `http://localhost:3000`.

### Menjalankan Tanpa Server PostgreSQL (PGlite Lokal)
Kosongkan `DATABASE_URL` di `.env`. Saat aplikasi pertama kali diakses, skema `db/schema.sql` dan `db/seed.sql` dimuat ke folder `.data/pglite` secara otomatis. Mode ini sesuai untuk ujian praktik karena seluruh aplikasi tetap berjalan di `localhost` tanpa internet.

### Perintah Penting

```bash
npm run db:self-check   # 13 pemeriksaan skema, seed idempoten, hash, FK, constraint
npm run test            # 6 suite pengujian otomatis (41 pemeriksaan)
npm run check           # db:self-check + test + tsc --noEmit
npm run lint            # ESLint
npm run build           # build produksi Next.js
npm run start           # jalankan server produksi lokal
```

---

## 2. Menjalankan di Produksi (Vercel + Neon)

1. Siapkan database Neon PostgreSQL, lalu jalankan `db/schema.sql` dan `db/seed.sql` satu kali (atau kosongkan `PUSTAKAIN_AUTO_SCHEMA` bila skema sudah ada).
2. Isi Environment Variable di Vercel:
   - `DATABASE_URL`: string koneksi Neon (`sslmode=require`).
   - `AUTH_SECRET`: hasil `openssl rand -base64 48` (wajib minimal 32 karakter).
3. Setiap push ke branch `main` pada GitHub memicu build & deploy otomatis di Vercel (Git integration).
4. Arahkan subdomain (mis. `pustaka.leptopia.web.id`) ke CNAME `cname.vercel-dns.com` pada zona Cloudflare.

---

## 3. Akun Demo (`db/seed.sql` — Data Contoh)

> Akun berikut hanyalah **data contoh** untuk pengujian awal. Segera ubah atau nonaktifkan sebelum dipakai secara publik.

| Peran | Username | Kata Sandi | NIS | Keterangan |
|---|---|---|---|---|
| **Admin** | `admin` | `Admin#2026` | — | Pengelola katalog, anggota, transaksi, dan log |
| **Siswa 1** | `siswa1` | `Siswa#2026` | `1001` | Alya Putri (XII RPL 1) |
| **Siswa 2** | `siswa2` | `Siswa#2026` | `1002` | Bagas Pratama (XII RPL 2) |
| **Siswa 3** | `siswa3` | `Siswa#2026` | `1003` | Citra Lestari (XII TKJ 1) |

Siswa yang belum memiliki akun dapat mendaftar sendiri melalui halaman `/daftar`.

---

## 4. Panduan Pengguna

### Untuk Siswa
1. **Daftar anggota** (hanya bila belum menjadi anggota): buka `/daftar`, isi NIS, nama, kelas, username, dan kata sandi, lalu klik **Daftar**. Aplikasi langsung masuk ke akun yang baru dibuat.
2. **Login**: buka `/login`, masukkan username dan kata sandi, lalu klik **Masuk**.
3. **Pemilihan menu** (`/siswa`): pilih kartu **Peminjaman Buku**, **Pengembalian Buku**, atau **Pencarian**.
4. **Peminjaman buku** (`/siswa/peminjaman`): pilih buku yang tersedia, tentukan tanggal kembali, lalu klik **Pinjam**. Stok buku otomatis berkurang.
5. **Pengembalian buku** (`/siswa/pengembalian`): pilih transaksi yang sedang dipinjam, konfirmasi, lalu klik **Kembalikan**. Stok buku otomatis bertambah.
6. **Pencarian** (`/siswa/cari`): cari buku, anggota, atau transaksi sendiri dengan kata kunci dan paginasi.
7. **Keluar**: klik tombol keluar pada sidebar untuk menghapus cookie sesi.

### Untuk Admin
1. **Login** (`/login`) memakai username `admin`.
2. **Dashboard** (`/admin`): ringkasan jumlah buku, anggota, transaksi dipinjam, dan buku habis stok.
3. **Kelola data buku** (`/admin/buku`): tambah, ubah, hapus buku. Validator menolak stok di bawah jumlah yang sedang dipinjam dan hapus buku yang masih dipinjam.
4. **Transaksi** (`/admin/transaksi`): pantau semua transaksi, ubah status, atau hapus transaksi (stok buku dikembalikan otomatis bila transaksi berstatus dipinjam dihapus).
5. **Kelola anggota** (`/admin/anggota`): tambah anggota, ubah data, ubah status keanggotaan (nonaktif akan membuat login ditolak `403`), dan hapus anggota yang tidak memiliki transaksi.
6. **Pencarian** (`/admin/cari`): cari buku, anggota, atau transaksi lintas data dengan paginasi.
7. **Log aktivitas** (terkunci admin): riwayat perubahan data untuk keperluan audit.

---

## 5. Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Username atau kata sandi salah` | Username/kata sandi salah atau akun dinonaktifkan | Periksa kapitalisasi; akun dinonaktifkan akan ditolak `403 NONAKTIF` dengan pesan berbeda |
| `Database gagal terhubung` | `DATABASE_URL` salah atau database belum ada | Jalankan `npm run db:self-check`; pastikan database sudah ada dan `db/schema.sql` sudah diterapkan |
| `AUTH_SECRET belum dikonfigurasi di server` | Environment variable produksi belum diisi | Isi `AUTH_SECRET` minimal 32 karakter di Vercel/`.env` |
| Halaman admin menampilkan 403 | Akses dengan akun siswa | Login memakai akun admin |
| Peminjaman ditolak `409 STOK_HABIS` | Buku tidak tersedia | Pilih buku lain atau kembalikan buku yang sedang dipinjam |
| Data lama masih muncul setelah seeding ulang | Database lokal PGlite di `.data/pglite` | Hapus folder `.data/pglite`, lalu jalankan ulang aplikasi |

---

## 6. Struktur Dokumen

| Berkas | Isi |
|---|---|
| `docs/PRD.md` | Ringkasan soal, peran pengguna, batasan, asumsi |
| `docs/ERD.md` | Diagram relasi tabel dan kamus data |
| `docs/MODUL.md` | Rincian modul: input, proses, output, daftar fungsi |
| `docs/MANUAL.md` | Dokumen ini |
| `docs/EVALUASI_DEBUGGING.md` | Daftar bug yang ditemukan, bukti pengujian, rencana lanjutan |
| `docs/FLOWCHART_PSEUDOCODE.md` | Flowchart sistem dan pseudokode alur utama |
