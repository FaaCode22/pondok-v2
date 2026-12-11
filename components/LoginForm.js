"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";

function Ikon({ nama }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (nama === "user") return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>;
  if (nama === "lock") return <svg {...common}><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3" /></svg>;
  if (nama === "eye") return <svg {...common}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>;
  if (nama === "eye-off") return <svg {...common}><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a15 15 0 0 1-3.1 4.1M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3.1-.5" /></svg>;
  if (nama === "left") return <svg {...common}><path d="m12 19-7-7 7-7M5 12h14" /></svg>;
  return <svg {...common}><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function PanahKirim({ valid, onNext }) {
  const { pending } = useFormStatus();
  return <span className={`lg-aksi${valid ? " buka" : ""}`}><button className="lg-bulat" type={onNext ? "button" : "submit"} aria-label={onNext ? "Lanjutkan" : "Masuk"} disabled={pending} onClick={onNext}>{pending ? <span className="lg-spinner" /> : <Ikon nama="arrow" />}</button></span>;
}

export default function LoginForm({ action, error }) {
  const router = useRouter();
  const [hasil, formAction] = useFormState(action, null);
  const [langkah, setLangkah] = useState("username");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [lihat, setLihat] = useState(false);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    if (langkah === "password") {
      const timer = window.setTimeout(() => passwordRef.current?.focus(), 350);
      return () => window.clearTimeout(timer);
    }
    usernameRef.current?.focus();
  }, [langkah]);

  useEffect(() => {
    if (!hasil?.redirectTo) return;
    router.replace(hasil.redirectTo);
  }, [hasil?.redirectTo, router]);

  function lanjut(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (username.trim()) setLangkah("password");
    }
  }

  function gantiUsername() {
    setPassword("");
    setLihat(false);
    setLangkah("username");
  }

  const pesanError = hasil?.error === "nonaktif"
    ? "Akun ini dinonaktifkan. Hubungi petugas keamanan."
    : hasil?.error === "salah"
      ? "Username atau password salah."
      : error;

  return <>
    <section className="lg-form-area">
    <form action={formAction} className="lg-form">
      <div className="lg-judul" key={langkah}>
        <h1>{langkah === "username" ? "Selamat datang" : "Password Anda"}</h1>
        <p>{langkah === "username" ? "Masuk ke Sistem Pondok Mabar" : `Untuk akun ${username}`}</p>
        {pesanError && <div className="lg-error" role="alert">{pesanError}</div>}
      </div>
      <div className="lg-isian" hidden={langkah !== "username"}>
        <div className="lg-kaca"><span className="lg-ikon"><Ikon nama="user" /></span><input ref={usernameRef} type="text" name="username" aria-label="Username" autoComplete="username" placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} onKeyDown={lanjut} required={langkah === "username"} /><PanahKirim valid={Boolean(username.trim())} onNext={() => { if (username.trim()) setLangkah("password"); }} /></div>
      </div>
      <div className="lg-isian" hidden={langkah !== "password"}>
        <div className="lg-kaca"><span className="lg-ikon">{password ? <button type="button" className="lg-ikon-tombol" aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"} onClick={() => setLihat(!lihat)}><Ikon nama={lihat ? "eye-off" : "eye"} /></button> : <Ikon nama="lock" />}</span><input ref={passwordRef} type={lihat ? "text" : "password"} name="password" aria-label="Password" autoComplete="current-password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required={langkah === "password"} /><PanahKirim valid={Boolean(password)} /></div>
        <button type="button" className="lg-ganti" onClick={gantiUsername}><Ikon nama="left" />Ganti username</button>
      </div>
    </form>
    </section>
  </>;
}
