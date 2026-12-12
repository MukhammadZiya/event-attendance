"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppBar from "@/lib/AppBar";
import { fmt, locale, type Dict, type Lang } from "@/lib/i18n";
import { IconCheck, IconDelete, IconDownload, IconLogout, IconRefresh, IconScan, IconSearch, IconUndo } from "@/lib/icons";

export type Row = {
  id: string; fullName: string; birthDate: string; phone: string;
  attending: boolean; registeredAt: string; checkedInAt: string | null;
};

const COLORS = ["#1a73e8", "#d93025", "#188038", "#e37400", "#9334e6", "#007b83", "#c5221f", "#1967d2", "#b06000", "#3c4043"];
const colorFor = (s: string) => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const fmtTime = (iso: string, lang: Lang) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  if (lang === "uz") return `${p(d.getDate())}.${p(d.getMonth() + 1)}, ${p(d.getHours())}:${p(d.getMinutes())}`;
  return d.toLocaleString(locale(lang), { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
};

const csvTime = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

type Tab = "all" | "in" | "waiting" | "no";

export default function Dashboard({ eventName, lang, t }: { eventName: string; lang: Lang; t: Dict }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [loading, setLoading] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/participants", { cache: "no-store" });
      if (res.status === 401) { window.location.reload(); return; }
      const data = await res.json();
      setRows(data.participants); setError("");
    } catch { setError(t.loadError); }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const stats = useMemo(() => {
    const r = rows || [];
    const coming = r.filter((x) => x.attending).length;
    const inn = r.filter((x) => x.checkedInAt).length;
    return { total: r.length, coming, notComing: r.length - coming, inn, waiting: r.filter((x) => x.attending && !x.checkedInAt).length };
  }, [rows]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    let r = rows || [];
    if (tab === "in") r = r.filter((x) => x.checkedInAt).sort((a, b) => b.checkedInAt!.localeCompare(a.checkedInAt!));
    if (tab === "waiting") r = r.filter((x) => x.attending && !x.checkedInAt);
    if (tab === "no") r = r.filter((x) => !x.attending && !x.checkedInAt);
    if (s) r = r.filter((x) => x.fullName.toLowerCase().includes(s) || x.phone.replace(/\D/g, "").includes(s.replace(/\D/g, "") || "~"));
    return r;
  }, [rows, q, tab]);

  async function manualCheckIn(r: Row) {
    if (!confirm(fmt(t.confirmCheckIn, { name: r.fullName }))) return;
    await fetch("/api/admin/checkin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) });
    load();
  }
  async function undo(r: Row) {
    if (!confirm(fmt(t.confirmUndo, { name: r.fullName }))) return;
    await fetch("/api/admin/checkin", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) });
    load();
  }
  async function remove(r: Row) {
    if (!confirm(fmt(t.confirmDelete, { name: r.fullName }))) return;
    await fetch("/api/admin/participants", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) });
    load();
  }
  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  function exportCsv() {
    const head = t.csvHead.split(",");
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = (rows || []).map((r) => [
      r.fullName, r.birthDate, r.phone, r.attending ? t.yes : t.no,
      csvTime(r.registeredAt), r.checkedInAt ? t.yes : t.no,
      r.checkedInAt ? csvTime(r.checkedInAt) : "",
    ].map((v) => esc(String(v))).join(","));
    const blob = new Blob(["﻿" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `attendance-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

  return (
    <>
      <AppBar title={eventName} sub={t.attendance} href="/admin" lang={lang}>
        <button className="icon-btn" title={t.refresh} onClick={load} aria-label={t.refresh}>
          {loading ? <span className="spinner dark" /> : <IconRefresh />}
        </button>
        <button className="icon-btn" title={t.exportCsv} onClick={exportCsv} aria-label={t.exportCsv}><IconDownload /></button>
        <button className="icon-btn" title={t.signOut} onClick={logout} aria-label={t.signOut}><IconLogout /></button>
      </AppBar>

      <main className="container wide" style={{ paddingBottom: 100 }}>
        {error && <div className="banner error">{error}</div>}

        <div className="stats">
          <div className="stat"><div className="label">{t.statRegistered}</div><div className="value">{stats.total}</div></div>
          <div className="stat"><div className="label">{t.statComing}</div><div className="value">{stats.coming}</div><div className="small muted">{fmt(t.saidNoCount, { n: stats.notComing })}</div></div>
          <div className="stat">
            <div className="label">{t.statCheckedIn}</div>
            <div className="value" style={{ color: "var(--green)" }}>{stats.inn}</div>
            <div className="bar"><i style={{ width: `${pct(stats.inn, stats.coming || stats.total)}%` }} /></div>
          </div>
          <div className="stat"><div className="label">{t.statWaiting}</div><div className="value">{stats.waiting}</div></div>
        </div>

        <div className="toolbar">
          <div className="search">
            <IconSearch size={20} />
            <input placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        <div className="list">
          <div className="tabs" style={{ padding: "0 8px" }}>
            {([["all", `${t.tabAll} (${stats.total})`], ["in", `${t.tabIn} (${stats.inn})`], ["waiting", `${t.tabWaiting} (${stats.waiting})`], ["no", t.tabNo]] as [Tab, string][]).map(([k, l]) => (
              <button key={k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          {rows === null ? (
            <div className="empty"><span className="spinner dark" style={{ display: "inline-block" }} /></div>
          ) : filtered.length === 0 ? (
            <div className="empty">{rows.length === 0 ? t.emptyNone : t.emptyFilter}</div>
          ) : (
            filtered.map((r) => (
              <div className="row" key={r.id}>
                <div className="avatar" style={{ background: colorFor(r.fullName) }}>{initials(r.fullName)}</div>
                <div className="info">
                  <div className="n">{r.fullName}</div>
                  <div className="s">{r.phone} · {t.born} {r.birthDate.split("-").reverse().join(".")}</div>
                  <div style={{ marginTop: 6 }}>
                    {r.checkedInAt ? (
                      <span className="chip green" title="Check-in time"><IconCheck size={16} /> {t.arrived} {fmtTime(r.checkedInAt, lang)}</span>
                    ) : r.attending ? (
                      <span className="chip blue">{t.comingNotArrived}</span>
                    ) : (
                      <span className="chip grey">{t.saidNo}</span>
                    )}
                  </div>
                </div>
                <div className="right">
                  {r.checkedInAt ? (
                    <button className="icon-btn" title={t.undoCheckIn} onClick={() => undo(r)}><IconUndo size={20} /></button>
                  ) : (
                    <button className="icon-btn" title={t.checkInManually} onClick={() => manualCheckIn(r)}><IconCheck size={20} /></button>
                  )}
                  <button className="icon-btn" title={t.delete} onClick={() => remove(r)}><IconDelete size={20} /></button>
                </div>
              </div>
            ))
          )}
        </div>
        <p className="footer">{t.regLink} <Link href="/">{origin}/</Link></p>
      </main>

      <Link href="/admin/scan" className="fab"><IconScan /> {t.scanQr}</Link>
    </>
  );
}
