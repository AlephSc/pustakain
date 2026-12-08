-- P4 Pustakain — data contoh (DEMO, bukan ketentuan baku soal)
-- Idempoten: aman dijalankan berulang; tidak menggandakan baris.
-- Kata sandi tersimpan sebagai hash scrypt 88 karakter, bukan plaintext.

-- 1 Admin contoh: username admin / Admin#2026
insert into users (username, password, role, aktif)
values ('admin', 'scrypt$fb2f7ffc84c44e40$2caf505029f93aeb1280ce6f57ca567f37c1c4d75777fe7202cf61b3b59b7174', 'admin', true)
on conflict (username) do nothing;

-- 3 Akun siswa contoh: siswa1, siswa2, siswa3 / Siswa#2026
insert into users (username, password, role, aktif)
values
  ('siswa1', 'scrypt$cb75abe82b86f75b$50f72932770029eed6f3ce50985d3ec7ab140a156e7437971fe8efdfe0e494ce', 'siswa', true),
  ('siswa2', 'scrypt$c7e7827e9bcbd623$a104a5c8608a5b7c6d1574acbc2c967fc2d4546b66535eff22f2a60f2c4e5143', 'siswa', true),
  ('siswa3', 'scrypt$186ee361593cdace$0a06dd81a0975df30a3d447652ea35cd2889020e6efc8ccae5a805d876407e03', 'siswa', true)
on conflict (username) do nothing;

-- 3 Anggota terhubung ke akun siswa
insert into anggota (nis, nama, kelas, user_id, aktif)
select '1001', 'Alya Putri', 'XII RPL 1', u.id, true
from users u where u.username = 'siswa1'
on conflict (nis) do nothing;

insert into anggota (nis, nama, kelas, user_id, aktif)
select '1002', 'Bagas Pratama', 'XII RPL 2', u.id, true
from users u where u.username = 'siswa2'
on conflict (nis) do nothing;

insert into anggota (nis, nama, kelas, user_id, aktif)
select '1003', 'Citra Lestari', 'XII TKJ 1', u.id, true
from users u where u.username = 'siswa3'
on conflict (nis) do nothing;

-- 8 Buku contoh (termasuk 1 buku stok habis tersedia = 0 untuk uji pencarian kondisi tertentu)
-- Nilai tersedia disesuaikan konsisten: tersedia = stok - jumlah transaksi 'dipinjam'.
insert into buku (kode_buku, judul, penulis, penerbit, tahun, stok, tersedia, aktif)
values
  ('BK-001', 'Laskar Pelangi', 'Andrea Hirata', 'Bentang Pustaka', 2005, 5, 4, true),
  ('BK-002', 'Pemrograman Web Modern', 'Budi Raharjo', 'Informatika', 2023, 4, 3, true),
  ('BK-003', 'Basis Data PostgreSQL', 'Adi Nugroho', 'Andi Publisher', 2022, 3, 3, true),
  ('BK-004', 'Algoritma & Struktur Data', 'Rinaldi Munir', 'Informatika', 2021, 6, 6, true),
  ('BK-005', 'Negeri 5 Menara', 'Ahmad Fuadi', 'Gramedia Pustaka', 2009, 4, 4, true),
  ('BK-006', 'Jaringan Komputer Dasar', 'Onno W. Purbo', 'Elex Media', 2020, 3, 3, true),
  ('BK-007', 'Matematika Diskrit', 'Rinaldi Munir', 'Informatika', 2019, 2, 2, true),
  ('BK-008', 'Fisika Terapan SMK', 'Suharno', 'Erlangga', 2022, 0, 0, true)
on conflict (kode_buku) do nothing;

-- 3 Transaksi contoh (2 dipinjam sesuai pengurangan tersedia pada BK-001 & BK-002 + 1 dikembalikan pada BK-003)
insert into transaksi (kode_transaksi, anggota_id, buku_id, tanggal_pinjam, tanggal_target, tanggal_kembali, status, dibuat_oleh, catatan)
select 'TRX-2026-001', a.id, b.id, current_date - 2, current_date + 5, null, 'dipinjam', u.id, 'Untuk tugas literasi sekolah'
from anggota a, buku b, users u
where a.nis = '1001' and b.kode_buku = 'BK-001' and u.username = 'siswa1'
on conflict (kode_transaksi) do nothing;

insert into transaksi (kode_transaksi, anggota_id, buku_id, tanggal_pinjam, tanggal_target, tanggal_kembali, status, dibuat_oleh, catatan)
select 'TRX-2026-002', a.id, b.id, current_date - 1, current_date + 6, null, 'dipinjam', u.id, 'Referensi proyek UKK'
from anggota a, buku b, users u
where a.nis = '1002' and b.kode_buku = 'BK-002' and u.username = 'siswa2'
on conflict (kode_transaksi) do nothing;

insert into transaksi (kode_transaksi, anggota_id, buku_id, tanggal_pinjam, tanggal_target, tanggal_kembali, status, dibuat_oleh, catatan)
select 'TRX-2026-003', a.id, b.id, current_date - 10, current_date - 3, current_date - 4, 'dikembalikan', u.id, 'Dikembalikan dalam kondisi baik'
from anggota a, buku b, users u
where a.nis = '1001' and b.kode_buku = 'BK-003' and u.username = 'admin'
on conflict (kode_transaksi) do nothing;

-- Log aktivitas awal (idempoten)
insert into log_aktivitas (user_id, aktivitas)
select u.id, 'Inisialisasi katalog 8 buku contoh perpustakaan'
from users u
where u.username = 'admin'
  and not exists (
    select 1 from log_aktivitas l where l.aktivitas = 'Inisialisasi katalog 8 buku contoh perpustakaan'
  );

insert into log_aktivitas (user_id, aktivitas)
select u.id, 'Pinjam buku BK-001 (TRX-2026-001)'
from users u
where u.username = 'siswa1'
  and not exists (
    select 1 from log_aktivitas l where l.aktivitas = 'Pinjam buku BK-001 (TRX-2026-001)'
  );
