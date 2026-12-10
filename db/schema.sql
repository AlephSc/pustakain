-- P4 Pustakain — skema PostgreSQL (dirancang dari flowmap + tabel fitur SPK P4)
-- Idempoten: aman dijalankan berulang dengan psql -f db/schema.sql.
-- Waktu memakai timestamptz agar zona waktu Asia/Jakarta akurat, dan date untuk tanggal transaksi.

create table if not exists users (
  id            serial primary key,
  username      varchar(50) not null unique,
  password      varchar(100) not null,           -- hash scrypt 88 karakter, bukan plaintext
  role          text not null default 'siswa'
                check (role in ('admin', 'siswa')),
  aktif         boolean not null default true,
  session_version integer not null default 0,    -- dinaikkan untuk mencabut sesi
  created_at    timestamptz not null default now()
);
-- Migrasi idempoten untuk database lama yang belum punya kolom versi sesi.
alter table users add column if not exists session_version integer not null default 0;

create table if not exists anggota (
  id            serial primary key,
  nis           varchar(15) not null unique,     -- nomor induk siswa unik
  nama          varchar(50) not null,
  kelas         varchar(20),
  user_id       integer unique references users(id) on delete set null,
  aktif         boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists buku (
  id            serial primary key,
  kode_buku     varchar(20) not null unique,
  judul         varchar(100) not null,
  penulis       varchar(50),
  penerbit      varchar(50),
  tahun         integer check (tahun is null or (tahun >= 1900 and tahun <= 2100)),
  stok          integer not null default 0 check (stok >= 0),
  tersedia      integer not null default 0 check (tersedia >= 0),
  aktif         boolean not null default true,
  created_at    timestamptz not null default now(),
  constraint buku_tersedia_lewat_stok check (tersedia <= stok)
);

create table if not exists transaksi (
  id              serial primary key,
  kode_transaksi  varchar(20) not null unique,
  anggota_id      integer not null references anggota(id) on delete restrict,
  buku_id         integer not null references buku(id) on delete restrict,
  tanggal_pinjam  date not null,
  tanggal_target  date,
  tanggal_kembali date,
  status          text not null default 'dipinjam'
                  check (status in ('dipinjam', 'dikembalikan')),
  dibuat_oleh     integer references users(id) on delete set null,
  catatan         text,
  created_at      timestamptz not null default now()
);

create table if not exists log_aktivitas (
  id            serial primary key,
  user_id       integer references users(id) on delete set null,
  aktivitas     varchar(100) not null,
  waktu         timestamptz not null default now()
);

-- Index pencarian, filter status/tanggal, dan relasi transaksi.
create index if not exists idx_trx_status   on transaksi(status);
create index if not exists idx_trx_pinjam   on transaksi(tanggal_pinjam desc);
create index if not exists idx_trx_buku     on transaksi(buku_id);
create index if not exists idx_trx_anggota  on transaksi(anggota_id);
create index if not exists idx_buku_judul   on buku(judul);
