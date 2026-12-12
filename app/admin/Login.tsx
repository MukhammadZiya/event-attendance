"use client";
import { useState } from "react";
import AppBar from "@/lib/AppBar";

export default function Login({ eventName, next }: { eventName: string; next: string }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (res.ok) window.location.href = next;
    else { setErr("Wrong password. Try again."); setBusy(false); }
  }

  return (
    <>
      <AppBar title={eventName} sub="Admin" />
      <main className="container" style={{ maxWidth: 420, paddingTop: 48 }}>
        <form className="card" onSubmit={submit}>
          <h1 style={{ fontSize: 24 }}>Admin sign in</h1>
          <p className="muted" style={{ marginTop: 0 }}>Enter the admin password to manage attendance and scan QR codes.</p>
          <div className={`field ${err ? "error" : ""}`}>
            <input id="pw" type="password" placeholder=" " value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" />
            <label htmlFor="pw">Password</label>
            {err && <div className="help">{err}</div>}
          </div>
          <div className="actions" style={{ justifyContent: "flex-end" }}>
            <button className="btn btn-primary" disabled={busy || !pw}>{busy ? <span className="spinner" /> : null}Sign in</button>
          </div>
        </form>
      </main>
    </>
  );
}
