class AppErrorImpl extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * Kelas error disimpan di globalThis supaya identitas kelasnya tunggal.
 * Modul ini bisa dimuat dua kali (spesifier berbeda, mis. "./errors" dari
 * kode aplikasi dan "../lib/server/errors.ts" dari berkas test) sehingga
 * `error instanceof AppError` bisa bernilai false dan pemetaan kode status
 * di lapisan API gagal.
 */
const globalScope = globalThis as unknown as { __ukkRplAppError?: typeof AppErrorImpl };
export const AppError: typeof AppErrorImpl = globalScope.__ukkRplAppError ??= AppErrorImpl;
export type AppError = AppErrorImpl;

export function isPgError(error: unknown): error is { code: string; constraint?: string; detail?: string } {
  return !!error && typeof error === "object" && "code" in error && typeof (error as { code?: unknown }).code === "string";
}

/** Terjemahkan pelanggaran constraint PostgreSQL menjadi pesan Indonesia. */
export function mapDbError(error: unknown): AppError | null {
  if (!isPgError(error)) return null;
  if (error.code === "23505") {
    // Pesan generik agar tidak membocorkan username/NIS mana yang sudah ada.
    if (error.constraint?.includes("username")) return new AppError(409, "DUPLIKAT", "Data pendaftaran tidak dapat diproses.");
    if (error.constraint?.includes("nis")) return new AppError(409, "DUPLIKAT", "Data pendaftaran tidak dapat diproses.");
    if (error.constraint?.includes("kode_buku")) return new AppError(409, "DUPLIKAT", "Kode buku sudah digunakan.");
    if (error.constraint?.includes("kode_transaksi")) return new AppError(409, "DUPLIKAT", "Kode transaksi sudah digunakan.");
    if (error.constraint?.includes("user_id")) return new AppError(409, "DUPLIKAT", "Akun pengguna sudah terhubung ke anggota lain.");
    return new AppError(409, "DUPLIKAT", "Data yang sama sudah ada.");
  }
  // 23503 = foreign key violation, 23001 = restrict violation (ON DELETE RESTRICT).
  if (error.code === "23503" || error.code === "23001") {
    return new AppError(409, "MASIH_DIPAKAI", "Data ini masih dipakai transaksi lain sehingga tidak dapat dihapus.");
  }
  if (error.code === "23514" || error.code === "23502") {
    return new AppError(400, "DATA_TIDAK_VALID", "Data tidak memenuhi aturan database. Periksa kembali isian Anda.");
  }
  return null;
}
