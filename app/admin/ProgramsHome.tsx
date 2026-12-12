"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppBar from "@/lib/AppBar";
import { fmt, fmtDate, type Dict, type Lang } from "@/lib/i18n";
import { IconEvent, IconLogout, IconRefresh } from "@/lib/icons";
import ProgramDialog from "./ProgramDialog";

type P = { id: string; name: string; date: string; description: string; open: boolean; registered: number; checkedIn: number };

export default function ProgramsHome({ eventName, lang, t }: { eventName: string; lang: Lang; t: Dict }) {
  const router = useRouter();
  const [programs, setPrograms] = useState<P[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/programs", { cache: "no-store" });
      if (res.status === 401) { window.location.reload(); return; }
      setPrograms((await res.json()).programs); setError("");
    } catch { setError(t.loadError); }
    setLoading(false);
  }, [t.loadError]);

  useEffect(() => { load(); }, [load]);

  async function create(v: { name: string; date: string; description: string }) {
    const res = await fetch("/api/admin/programs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
    if (!res.ok) throw new Error();
    const { program } = await res.json();
    router.push(`/admin/p/${program.id}`);
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  return (
    <>
      <AppBar title={eventName} sub={t.programs} href="/admin" lang={lang}>
        <button className="icon-btn" title={t.refresh} aria-label={t.refresh} onClick={load}>{loading ? <span className="spinner dark" /> : <IconRefresh />}</button>
        <button className="icon-btn" title={t.signOut} aria-label={t.signOut} onClick={logout}><IconLogout /></button>
      </AppBar>
      <main className="container" style={{ paddingBottom: 100 }}>
        {error && <div className="banner error">{error}</div>}
        {programs === null ? (
          <div className="empty"><span className="spinner dark" style={{ display: "inline-block" }} /></div>
        ) : programs.length === 0 ? (
          <div className="card empty">{t.noPrograms}</div>
        ) : (
          programs.map((p) => (
            <Link key={p.id} href={`/admin/p/${p.id}`} className="card program-card">
              <div className="avatar" style={{ background: p.open ? "var(--blue)" : "#9aa0a6" }}><IconEvent size={20} /></div>
              <div className="info">
                <div className="n">{p.name}</div>
                {p.date && <div className="s">{fmtDate(p.date)}</div>}
                <div className="chips">
                  <span className="chip grey">{fmt(t.registeredN, { n: p.registered })}</span>
                  <span className="chip green">{fmt(t.arrivedN, { n: p.checkedIn })}</span>
                  <span className={`chip ${p.open ? "blue" : "red"}`}>{p.open ? t.open : t.closed}</span>
                </div>
              </div>
            </Link>
          ))
        )}
      </main>
      <button className="fab" onClick={() => setCreating(true)}>
        <span style={{ fontSize: 24, lineHeight: 1, fontWeight: 400 }}>+</span> {t.newProgram}
      </button>
      {creating && <ProgramDialog t={t} title={t.newProgram} submitLabel={t.create} onSubmit={create} onClose={() => setCreating(false)} />}
    </>
  );
}
