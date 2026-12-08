export type Role = "admin" | "siswa";
export type StatusTransaksi = "dipinjam" | "dikembalikan";

export type SessionUser = {
  id: number;
  username: string;
  nama: string;
  role: Role;
  anggotaId: number | null;
  nis: string | null;
  kelas: string | null;
  anggotaAktif: boolean | null;
};

export type BukuRow = {
  id: number;
  kode_buku: string;
  judul: string;
  penulis: string | null;
  penerbit: string | null;
  tahun: number | null;
  stok: number;
  tersedia: number;
  aktif: boolean;
  dipinjam_aktif: number;
  created_at: string;
};

export type AnggotaRow = {
  id: number;
  nis: string;
  nama: string;
  kelas: string | null;
  user_id: number | null;
  username: string | null;
  aktif: boolean;
  pinjaman_aktif: number;
  total_transaksi: number;
  created_at: string;
};

export type TransaksiRow = {
  id: number;
  kode_transaksi: string;
  anggota_id: number;
  nis: string;
  nama_anggota: string;
  kelas: string | null;
  buku_id: number;
  kode_buku: string;
  judul_buku: string;
  penulis_buku: string | null;
  tanggal_pinjam: string;
  tanggal_target: string | null;
  tanggal_kembali: string | null;
  status: StatusTransaksi;
  dibuat_oleh: number | null;
  catatan: string | null;
  created_at: string;
};

export type LogAktivitasRow = {
  id: number;
  user_id: number | null;
  username: string | null;
  role: Role | null;
  aktivitas: string;
  waktu: string;
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type AdminStatistik = {
  totalJudulBuku: number;
  totalStokBuku: number;
  totalTersediaBuku: number;
  bukuHabis: number;
  totalAnggotaAktif: number;
  pinjamanAktif: number;
  sudahDikembalikan: number;
  totalTransaksi: number;
};

export type SiswaStatistik = {
  pinjamanAktif: number;
  sudahDikembalikan: number;
  totalTransaksi: number;
  bukuTersedia: number;
};
