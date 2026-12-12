"use client";
import { useState } from "react";
import AppBar from "@/lib/AppBar";
import type { Dict, Lang } from "@/lib/i18n";

export default function Login({ eventName, next, lang, t }: { eventName: string; next: string; lang: Lang; t: Dict }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (res.ok) window.location.href = next;
    else { setErr(t.wrongPassword); setBusy(false); }
  }

  return (
    <>
      <AppBar title={eventName} sub={t.admin} lang={lang} />
      <main className="container" style={{ maxWidth: 420, paddingTop: 48 }}>
        <form className="card" onSubmit={submit}>
          <h1 style={{ fontSize: 24 }}>{t.adminSignIn}</h1>
          <p className="muted" style={{ marginTop: 0 }}>{t.adminSignInText}</p>
          <div className={`field ${err ? "error" : ""}`}>
            <input id="pw" type="password" placeholder=" " value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" />
            <label htmlFor="pw">{t.password}</label>
            {err && <div className="help">{err}</div>}
          </div>
          <div className="actions" style={{ justifyContent: "flex-end" }}>
            <button className="btn btn-primary" disabled={busy || !pw}>{busy ? <span className="spinner" /> : null}{t.signIn}</button>
          </div>
        </form>
      </main>
    </>
  );
}
