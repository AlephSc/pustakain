# Flowchart Sistem Usulan & Pseudocode — Pustakain

## 1. Flowmap Sistem Usulan (Sesuai Gambar Kerja Hal. 3 SPK P4)

```mermaid
flowchart TD
    Start((Start)) --> Login[Login]
    Login --> C{Login}
    C -->|Admin| LA[Login sebagai admin]
    C -->|Siswa| LS[Login sebagai siswa]

    LA --> IA[Input Username & Password]
    IA --> VL1{Validasi Login}
    VL1 -->|False| IA
    VL1 -->|True| DA[Dashboard admin]
    DA --> PM1[Pilih menu]
    PM1 --> KDB{Kelola data buku}
    KDB -->|True| KDB2[Kelola data buku] --> CRUD1[Melakukan CRUD data buku]
    KDB -->|False| TR{Transaksi}
    TR -->|True| TR2[Transaksi] --> CRUD2[Melakukan CRUD transaksi]
    TR -->|False| KA{Kelola Anggota}
    KA -->|True| KA2[Kelola anggota] --> CRUD3[Melakukan CRUD kelola anggota]
    KA -->|False| DA

    LS --> ANG{Anggota}
    ANG -->|False| DA2[Daftar anggota] --> IS[Input Username & Password]
    ANG -->|True| IS
    IS --> VL2{Validasi Login}
    VL2 -->|False| IS
    VL2 -->|True| DS[Dashboard siswa]
    DS --> PM2[Pilih menu]
    PM2 --> PB{Peminjaman buku}
    PB -->|True| PB2[Peminjaman buku] --> CR1[Melakukan peminjaman buku]
    PB -->|False| KB{Pengembalian buku}
    KB -->|True| KB2[Pengembalian buku] --> CR2[Melakukan pengembalian buku]
    KB -->|False| DS

    CRUD1 --> End((End))
    CRUD2 --> End
    CRUD3 --> End
    CR1 --> End
    CR2 --> End
```

---

## 2. Pseudocode Fungsi Inti Program

### A. Daftar Anggota & Login (`daftarAnggota` dan `signIn`)

```text
FUNGSI daftarAnggota(nis, nama, kelas, username, password):
    VALIDASI nis (3..15 alfanumerik), nama, kelas, username, password (>= 6 karakter)
    passwordHash <- hashScrypt(password)
    MULAI TRANSAKSI DB:
        INSERT INTO users (username.lower(), passwordHash, role='siswa', aktif=TRUE) RETURNING userId
        INSERT INTO anggota (nis, nama, kelas, user_id=userId, aktif=TRUE) RETURNING anggotaId
        INSERT INTO log_aktivitas (userId, "Daftar anggota baru ...")
    COMMIT TRANSAKSI
    token <- buatTokenHMAC(userId, 'siswa', exp = now + 12 jam)
    SET Cookie HttpOnly pustakain_session = token
    KEMBALIKAN { token, user }

FUNGSI signIn(username, password, expectedRole):
    user <- SELECT users LEFT JOIN anggota WHERE lower(username) = lower(input)
    JIKA user tidak ada ATAU user.aktif == FALSE ATAU NOT verifyScrypt(password, user.password):
        TOLAK 401 INVALID_CREDENTIALS
    JIKA expectedRole ada DAN user.role != expectedRole:
        TOLAK 401 INVALID_CREDENTIALS
    JIKA user.role == 'siswa' DAN user.anggota_aktif == FALSE:
        TOLAK 403 NONAKTIF
    KEMBALIKAN { token: buatTokenHMAC(user), user }
```

### B. Peminjaman Buku Atomik (`pinjamBuku`)

```text
FUNGSI pinjamBuku(actor, buku_id, anggota_id?, tanggal_pinjam?, tanggal_target?, catatan?):
    PASTIKAN actor.role IN ('admin', 'siswa')
    JIKA actor.role == 'siswa':
        PASTIKAN actor.anggotaId tidak null
        JIKA anggota_id diisi DAN anggota_id != actor.anggotaId: TOLAK 403 FORBIDDEN
        targetAnggotaId <- actor.anggotaId
    LAINNYA:
        PASTIKAN anggota_id diisi
        targetAnggotaId <- anggota_id

    MULAI TRANSAKSI DB:
        anggota <- SELECT id, nis, aktif FROM anggota WHERE id = targetAnggotaId FOR UPDATE
        JIKA anggota tidak ada: TOLAK 404
        JIKA anggota.aktif == FALSE: TOLAK 409 ANGGOTA_NONAKTIF

        buku <- SELECT id, kode_buku, stok, tersedia, aktif FROM buku WHERE id = buku_id FOR UPDATE
        JIKA buku tidak ada: TOLAK 404
        JIKA buku.aktif == FALSE: TOLAK 409 BUKU_NONAKTIF
        JIKA buku.tersedia <= 0: TOLAK 409 STOK_HABIS

        UPDATE buku SET tersedia = tersedia - 1 WHERE id = buku.id
        kode <- generateKode("TRX-YYYYMMDD-XXXX")
        INSERT INTO transaksi (kode, anggota.id, buku.id, tanggal_pinjam, tanggal_target, status='dipinjam', actor.id, catatan)
        INSERT INTO log_aktivitas (actor.id, "Pinjam buku ...")
    COMMIT TRANSAKSI
    KEMBALIKAN transaksiBaru
```

### C. Pengembalian Buku Atomik (`kembalikanBuku`)

```text
FUNGSI kembalikanBuku(actor, transaksiId, tanggal_kembali?, catatan?):
    PASTIKAN actor.role IN ('admin', 'siswa')
    MULAI TRANSAKSI DB:
        trx <- SELECT * FROM transaksi WHERE id = transaksiId FOR UPDATE
        JIKA trx tidak ada: TOLAK 404
        JIKA actor.role == 'siswa' DAN trx.anggota_id != actor.anggotaId: TOLAK 403 FORBIDDEN
        JIKA trx.status != 'dipinjam': TOLAK 409 SUDAH_DIKEMBALIKAN

        buku <- SELECT id, kode_buku, stok, tersedia FROM buku WHERE id = trx.buku_id FOR UPDATE
        nextTersedia <- MIN(buku.stok, buku.tersedia + 1)
        UPDATE buku SET tersedia = nextTersedia WHERE id = buku.id
        UPDATE transaksi SET status = 'dikembalikan', tanggal_kembali = COALESCE(input, today), catatan = ... WHERE id = trx.id
        INSERT INTO log_aktivitas (actor.id, "Kembalikan buku ...")
    COMMIT TRANSAKSI
    KEMBALIKAN transaksiTerbaru
```

### D. CRUD Buku & Anggota (Admin Saja) & Pencarian Kondisi Tertentu

```text
FUNGSI updateBuku(actor, id, input):
    PASTIKAN actor.role == 'admin' (selain admin -> 403 FORBIDDEN)
    MULAI TRANSAKSI DB:
        prev <- SELECT * FROM buku WHERE id = id FOR UPDATE
        dipinjam <- COUNT transaksi WHERE buku_id = id AND status = 'dipinjam'
        JIKA nextStok < dipinjam: TOLAK 409 STOK_KURANG
        nextTersedia <- nextStok - dipinjam
        UPDATE buku SET ..., stok = nextStok, tersedia = nextTersedia WHERE id = id
    COMMIT TRANSAKSI

FUNGSI cariKondisiTertentu(actor, { tipe, q, status, dari, sampai, page, limit }):
    JIKA tipe == 'anggota':
        JIKA actor.role != 'admin': TOLAK 403 FORBIDDEN
        CARI anggota berdasarkan nis/nama/kelas + filter aktif/nonaktif dengan LIMIT/OFFSET
    JIKA tipe == 'transaksi':
        JIKA actor.role == 'siswa': PAKSA filter anggota_id = actor.anggotaId
        CARI transaksi berdasarkan kode/judul/nama/nis + status + rentang tanggal dengan LIMIT/OFFSET
    LAINNYA ('buku'):
        JIKA actor.role == 'siswa': PAKSA b.aktif = TRUE
        CARI buku berdasarkan judul/kode/penulis/penerbit + kondisi (tersedia/habis/aktif/nonaktif) dengan LIMIT/OFFSET
```
