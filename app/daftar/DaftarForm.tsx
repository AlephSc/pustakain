"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, BookMarked, Eye, EyeOff, LoaderCircle, UserPlus } from "lucide-react";

export default function DaftarForm() {
  const router = useRouter();
  const [nis, setNis] = useState("");
  const [nama, setNama] = useState("");
  const [kelas, setKelas] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/daftar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: window.location.origin,
        },
        body: JSON.stringify({ nis, nama, kelas, username, password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message || "Pendaftaran anggota gagal.");
      }
      router.replace("/siswa");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Pendaftaran gagal.");
      setBusy(false);
    }
  }

  return (
    <div className="login-card">
      <div className="login-brand mobile-brand">
        <span className="brand-mark" aria-hidden="true">
          <BookMarked size={22} />
        </span>
        <span>
          <strong>Pustakain</strong>
          <span>Pendaftaran Anggota Siswa</span>
        </span>
      </div>

      <h2>Daftar anggota baru</h2>
      <p className="login-sub">
        Lengkapi identitas siswa dan akun masuk. Setelah mendaftar, Anda otomatis masuk ke dashboard siswa.
      </p>

      {error ? (
        <p className="notice error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}

      <form className="login-form" onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="nis">NIS</label>
            <input
              id="nis"
              name="nis"
              className="input"
              type="text"
              placeholder="contoh: 1004"
              value={nis}
              onChange={(event) => setNis(event.target.value)}
              maxLength={15}
              required
              autoFocus
            />
          </div>
          <div className="field">
            <label htmlFor="kelas">Kelas</label>
            <input
              id="kelas"
              name="kelas"
              className="input"
              type="text"
              placeholder="contoh: XII RPL 1"
              value={kelas}
              onChange={(event) => setKelas(event.target.value)}
              maxLength={20}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="nama">Nama lengkap</label>
          <input
            id="nama"
            name="nama"
            className="input"
            type="text"
            placeholder="Nama lengkap siswa"
            value={nama}
            onChange={(event) => setNama(event.target.value)}
            maxLength={50}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="username">Username masuk</label>
          <input
            id="username"
            name="username"
            className="input"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="minimal 3 karakter, huruf/angka/titik"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            maxLength={50}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="password">Kata sandi</label>
          <div className="password-wrap">
            <input
              id="password"
              name="password"
              className="input"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Minimal 6 karakter"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              maxLength={200}
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShow((value) => !value)}
              aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={show}
            >
              {show ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <button
          className="btn btn-primary"
          type="submit"
          disabled={busy || !nis || !nama || !kelas || !username || !password}
        >
          {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
          {busy ? "Mendaftarkan akun…" : "Daftar & Masuk ke Dashboard"}
        </button>
      </form>

      <p className="auth-switch">
        Sudah terdaftar sebagai anggota?{" "}
        <Link href="/login" className="link-action">
          Kembali ke halaman masuk
        </Link>
      </p>
    </div>
  );
}
