# Entity Relationship Diagram (ERD) & Skema Database — Pustakain

> **Catatan Penting Sumber (`[Tambahan]`):** Naskah soal SPK P4-25/26 **tidak menyertakan diagram database / ERD** (hanya menyertakan Flowmap Sistem Usulan pada Gambar Kerja hal. 3). Oleh karena itu, struktur 5 tabel di bawah ini merupakan **skema rancangan** agar seluruh proses flowmap, CRUD buku, CRUD anggota, CRUD transaksi, pencarian kondisi tertentu, serta pencatatan aktivitas berjalan konsisten.

---

## 1. Diagram Relasi Entitas (ERD)

```mermaid
erDiagram
    users ||--o| anggota : "opsional 1:1 (user_id)"
    users ||--o{ transaksi : "dibuat_oleh"
    users ||--o{ log_aktivitas : "user_id"
    anggota ||--o{ transaksi : "anggota_id"
    buku ||--o{ transaksi : "buku_id"

    users {
        serial id PK
        varchar(50) username UK
        varchar(100) password
        text role "admin | siswa"
        boolean aktif
        timestamptz created_at
    }

    anggota {
        serial id PK
        varchar(15) nis UK
        varchar(50) nama
        varchar(20) kelas
        integer user_id FK "nullable unique -> users.id"
        boolean aktif
        timestamptz created_at
    }

    buku {
        serial id PK
        varchar(20) kode_buku UK
        varchar(100) judul
        varchar(50) penulis
        varchar(50) penerbit
        integer tahun
        integer stok
        integer tersedia
        boolean aktif
        timestamptz created_at
    }

    transaksi {
        serial id PK
        varchar(20) kode_transaksi UK
        integer anggota_id FK "-> anggota.id (RESTRICT)"
        integer buku_id FK "-> buku.id (RESTRICT)"
        date tanggal_pinjam
        date tanggal_target
        date tanggal_kembali
        text status "dipinjam | dikembalikan"
        integer dibuat_oleh FK "-> users.id (SET NULL)"
        text catatan
        timestamptz created_at
    }

    log_aktivitas {
        serial id PK
        integer user_id FK "-> users.id (SET NULL)"
        varchar(100) aktivitas
        timestamptz waktu
    }
```

---

## 2. Kamus Data & Constraint SQL (`db/schema.sql`)

| Tabel | Kolom Kunci & Aturan Integritas | Keterangan |
|---|---|---|
| `users` | `id` PK, `username` UNIQUE, `role CHECK ('admin','siswa')`, `password` (`scrypt$salt$digest`, 88 karakter) | Menyimpan kredensial login admin dan siswa. |
| `anggota` | `id` PK, `nis` UNIQUE, `user_id` UNIQUE FK → `users(id) ON DELETE SET NULL` | Profil anggota perpustakaan siswa. |
| `buku` | `id` PK, `kode_buku` UNIQUE, `stok >= 0`, `tersedia >= 0`, `CHECK (tersedia <= stok)`, `tahun BETWEEN 1900 AND 2100` | Katalog buku berikut jumlah total stok dan jumlah eksemplar tersedia. |
| `transaksi` | `id` PK, `kode_transaksi` UNIQUE, `anggota_id` FK `ON DELETE RESTRICT`, `buku_id` FK `ON DELETE RESTRICT`, `status CHECK ('dipinjam','dikembalikan')` | Catatan peminjaman dan pengembalian buku. Anggota/buku yang masih memiliki riwayat transaksi dicegah dari penghapusan paksa. |
| `log_aktivitas` | `id` PK, `user_id` FK `ON DELETE SET NULL`, `aktivitas varchar(100)`, `waktu timestamptz` | Jejak aktivitas pendaftaran, buku, anggota, peminjaman, dan pengembalian. |

### Indeks Pencarian & Performa

- `idx_trx_status` pada `transaksi(status)` — mempercepat filter `dipinjam` / `dikembalikan`.
- `idx_trx_pinjam` pada `transaksi(tanggal_pinjam desc)` — mempercepat pengurutan transaksi terbaru dan filter rentang tanggal.
- `idx_trx_buku` pada `transaksi(buku_id)` — mempercepat agregasi pinjaman aktif per buku.
- `idx_trx_anggota` pada `transaksi(anggota_id)` — mempercepat filter riwayat transaksi milik siswa.
- `idx_buku_judul` pada `buku(judul)` — mempercepat pengurutan & pencarian judul buku.

---

## 3. Data Contoh Awal (`db/seed.sql` — `[Data Contoh]`)

Skrip `db/seed.sql` bersifat idempoten (`ON CONFLICT DO NOTHING` / `WHERE NOT EXISTS`) dan mengisi:
- `1` akun `admin` (`admin` / `Admin#2026`),
- `3` akun `siswa` + data `anggota` (`1001` Alya Putri, `1002` Bagas Pratama, `1003` Citra Lestari),
- `8` judul `buku` (`BK-001` s.d. `BK-008`, termasuk `BK-008` dengan `stok = 0, tersedia = 0`),
- `3` baris `transaksi` contoh (`2` status `dipinjam` pada `BK-001` dan `BK-002`, `1` status `dikembalikan` pada `BK-003`), sehingga nilai `tersedia` konsisten dengan jumlah pinjaman aktif.
