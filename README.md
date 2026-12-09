# Pustakain — Aplikasi Perpustakaan Sekolah Digital

Aplikasi web **Perpustakaan Sekolah Digital (Peminjaman & Pengembalian Buku)** untuk memenuhi **UKK SMK RPL 2025/2026 — Paket 4 (SPK P4-25/26, KM25.4.1.1)**. Siswa/i dapat mendaftar sebagai anggota, login, meminjam dan mengembalikan buku, serta mencari buku atau riwayat transaksi untuk kondisi tertentu; Admin dapat mengelola katalog buku, anggota perpustakaan, transaksi peminjaman/pengembalian, dan pencarian lintas entitas.

Aplikasi dirancang **satu codebase** agar berjalan **100% offline di `http://localhost:3000`** saat ujian praktik UKK (seluruh aset UI/ikon lokal tanpa CDN atau API eksternal, mendukung PostgreSQL lokal maupun fallback `@electric-sql/pglite`), sekaligus siap di-deploy ke **Vercel + Neon PostgreSQL** dengan auto-sinkron dari GitHub tanpa mengubah satu baris kode pun.

## Stack Teknologi

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Ikon & Aset UI:** `lucide-react` lokal + system font stack (nol dependensi internet/CDN saat runtime)
- **Database:** PostgreSQL (`pg`) melalui `db/schema.sql` & `db/seed.sql`, dengan fallback lokal `@electric-sql/pglite` (`.data/pglite`) bila `DATABASE_URL` belum diisi
- **Keamanan & Validasi:** Zod, cookie sesi `HttpOnly` bertanda tangan HMAC-SHA256, hash kata sandi `scrypt`, pemeriksaan CSRF `Origin`, serta header CSP & `X-Frame-Options: DENY`

## Struktur Rute (Padanan Flowmap SPK P4)

| Rute | Peran | Padanan Node Flowmap |
|---|---|---|
| `/login` | Publik | Login (Admin / Siswa) & Validasi Login |
| `/daftar` | Publik | Daftar Anggota (bagi siswa yang belum menjadi anggota) |
| `/` | Semua | Redirect sesuai peran ke Pemilihan Menu |
| `/siswa` | Siswa | Dashboard Siswa — Pemilihan Menu |
| `/siswa/peminjaman` | Siswa | Peminjaman Buku → Melakukan Peminjaman Buku |
| `/siswa/pengembalian` | Siswa | Pengembalian Buku → Melakukan Pengembalian Buku |
| `/siswa/cari` | Siswa | Pencarian Kondisi Tertentu (buku & transaksi pribadi) |
| `/admin` | Admin | Dashboard Admin — Pemilihan Menu |
| `/admin/buku` | Admin | Kelola Data Buku → CRUD Data Buku |
| `/admin/transaksi` | Admin | Transaksi → CRUD Transaksi |
| `/admin/anggota` | Admin | Kelola Anggota → CRUD Kelola Anggota |
| `/admin/cari` | Admin | Pencarian Kondisi Tertentu (buku, anggota, transaksi) |

## Menjalankan Aplikasi

### Mode Lokal 100% Offline (Ujian UKK)

```bash
npm install
cp .env.example .env      # isi DATABASE_URL lokal (opsional jika memakai PGlite) dan AUTH_SECRET
psql "$DATABASE_URL" -f db/schema.sql -f db/seed.sql   # jika memakai server PostgreSQL lokal
npm run dev               # buka http://localhost:3000
```

> Jika `DATABASE_URL` dikosongkan pada mode pengembangan lokal, aplikasi otomatis memakai database tertanam `@electric-sql/pglite` di `.data/pglite` dan memuat skema serta data contoh secara otomatis dari `db/schema.sql` dan `db/seed.sql`.

### Mode Produksi & Vercel + Neon

Atur environment variable di Vercel tanpa mengubah kode:
- `DATABASE_URL`: connection string Neon PostgreSQL (`-pooler`) yang sudah diisi dengan `db/schema.sql` dan `db/seed.sql`
- `AUTH_SECRET`: rahasia acak minimal 32 karakter (`openssl rand -base64 48`)

Setiap push ke branch `main` pada GitHub akan memicu build & deploy otomatis di Vercel.

## Perintah Penting

```bash
npm run db:self-check     # 12 pemeriksaan skema, seed idempoten, hash, FK, constraint
npm run test              # 6 suite pengujian otomatis (daftar, RBAC, CRUD, konkurensi, cari, log)
npm run check             # db:self-check + test + tsc --noEmit
npm run lint              # ESLint
npm run build             # build produksi Next.js
npm run start             # jalankan server produksi lokal
```

## Akun Contoh (`db/seed.sql` — Data Contoh)

> Hanya untuk uji coba lokal; kotak bantuan demo otomatis disembunyikan pada build produksi kecuali `PUSTAKAIN_SHOW_DEMO=1`.

- **Admin:** username `admin`, kata sandi `Admin#2026`
- **Siswa contoh:** `siswa1` (NIS `1001`), `siswa2` (NIS `1002`), `siswa3` (NIS `1003`), kata sandi `Siswa#2026`

## Dokumentasi Lengkap

- [PRD, Matriks Fitur & Asumsi](docs/PRD.md)
- [ERD & Skema Database](docs/ERD.md)
- [Flowchart & Pseudocode](docs/FLOWCHART_PSEUDOCODE.md)
- [Dokumentasi Modul Program](docs/MODUL.md)
- [Manual Instalasi & Penggunaan](docs/MANUAL.md)
- [Evaluasi, Debugging & Bukti Pengujian](docs/EVALUASI_DEBUGGING.md)

## Produksi (Vercel + Neon, auto-sync dari GitHub)

| Paket | URL produksi | Cadangan | Project Vercel | Database |
|---|---|---|---|---|
| pustakain | https://pustaka.leptopia.web.id | https://pustakain.vercel.app | `pustakain` | Neon PostgreSQL (database `pustakain`) |

- Repo: https://github.com/AlephSc/pustakain dengan project Vercel terhubung lewat Git integration, sehingga **setiap push ke `main` otomatis build & deploy**.
- Environment variable produksi: `DATABASE_URL` (Neon) dan `AUTH_SECRET` (minimal 32 karakter).
- DNS: CNAME `pustaka` → `cname.vercel-dns.com` pada zona Cloudflare `leptopia.web.id`.
