"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppBar from "@/lib/AppBar";
import { IconCheck, IconDelete, IconDownload, IconLogout, IconRefresh, IconScan, IconSearch, IconUndo } from "@/lib/icons";

export type Row = {
  id: string; fullName: string; birthDate: string; phone: string;
  attending: boolean; registeredAt: string; checkedInAt: string | null;
};

const COLORS = ["#1a73e8", "#d93025", "#188038", "#e37400", "#9334e6", "#007b83", "#c5221f", "#1967d2", "#b06000", "#3c4043"];
const colorFor = (s: string) => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const fmtTime = (iso: string) => new Date(iso).toLocaleString(undefined, { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });

type Tab = "all" | "in" | "waiting" | "no";

export default function Dashboard({ eventName }: { eventName: string }) {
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
    } catch { setError("Could not load the list. Check your connection."); }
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
    if (!confirm(`Check in ${r.fullName} manually?`)) return;
    await fetch("/api/admin/checkin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) });
    load();
  }
  async function undo(r: Row) {
    if (!confirm(`Undo check-in for ${r.fullName}?`)) return;
    await fetch("/api/admin/checkin", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) });
    load();
  }
  async function remove(r: Row) {
    if (!confirm(`Delete ${r.fullName}'s registration? This cannot be undone.`)) return;
    await fetch("/api/admin/participants", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) });
    load();
  }
  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  function exportCsv() {
    const head = ["Full name", "Birth date", "Phone", "Coming", "Registered at", "Checked in", "Check-in time"];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = (rows || []).map((r) => [
      r.fullName, r.birthDate, r.phone, r.attending ? "Yes" : "No",
      new Date(r.registeredAt).toLocaleString(), r.checkedInAt ? "Yes" : "No",
      r.checkedInAt ? new Date(r.checkedInAt).toLocaleString() : "",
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
      <AppBar title={eventName} sub="Attendance" href="/admin">
        <button className="icon-btn" title="Refresh" onClick={load} aria-label="Refresh">
          {loading ? <span className="spinner dark" /> : <IconRefresh />}
        </button>
        <button className="icon-btn" title="Export CSV" onClick={exportCsv} aria-label="Export CSV"><IconDownload /></button>
        <button className="icon-btn" title="Sign out" onClick={logout} aria-label="Sign out"><IconLogout /></button>
      </AppBar>

      <main className="container wide" style={{ paddingBottom: 100 }}>
        {error && <div className="banner error">{error}</div>}

        <div className="stats">
          <div className="stat"><div className="label">Registered</div><div className="value">{stats.total}</div></div>
          <div className="stat"><div className="label">Coming (Yes)</div><div className="value">{stats.coming}</div><div className="small muted">{stats.notComing} said No</div></div>
          <div className="stat">
            <div className="label">Checked in</div>
            <div className="value" style={{ color: "var(--green)" }}>{stats.inn}</div>
            <div className="bar"><i style={{ width: `${pct(stats.inn, stats.coming || stats.total)}%` }} /></div>
          </div>
          <div className="stat"><div className="label">Not arrived yet</div><div className="value">{stats.waiting}</div></div>
        </div>

        <div className="toolbar">
          <div className="search">
            <IconSearch size={20} />
            <input placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        <div className="list">
          <div className="tabs" style={{ padding: "0 8px" }}>
            {([["all", `All (${stats.total})`], ["in", `Checked in (${stats.inn})`], ["waiting", `Not arrived (${stats.waiting})`], ["no", "Said No"]] as [Tab, string][]).map(([k, l]) => (
              <button key={k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          {rows === null ? (
            <div className="empty"><span className="spinner dark" style={{ display: "inline-block" }} /></div>
          ) : filtered.length === 0 ? (
            <div className="empty">{rows.length === 0 ? "No registrations yet. Share the registration link with participants." : "Nobody here."}</div>
          ) : (
            filtered.map((r) => (
              <div className="row" key={r.id}>
                <div className="avatar" style={{ background: colorFor(r.fullName) }}>{initials(r.fullName)}</div>
                <div className="info">
                  <div className="n">{r.fullName}</div>
                  <div className="s">{r.phone} · born {r.birthDate}</div>
                  <div style={{ marginTop: 6 }}>
                    {r.checkedInAt ? (
                      <span className="chip green" title="Check-in time"><IconCheck size={16} /> Arrived {fmtTime(r.checkedInAt)}</span>
                    ) : r.attending ? (
                      <span className="chip blue">Coming · not arrived</span>
                    ) : (
                      <span className="chip grey">Said No</span>
                    )}
                  </div>
                </div>
                <div className="right">
                  {r.checkedInAt ? (
                    <button className="icon-btn" title="Undo check-in" onClick={() => undo(r)}><IconUndo size={20} /></button>
                  ) : (
                    <button className="icon-btn" title="Check in manually" onClick={() => manualCheckIn(r)}><IconCheck size={20} /></button>
                  )}
                  <button className="icon-btn" title="Delete" onClick={() => remove(r)}><IconDelete size={20} /></button>
                </div>
              </div>
            ))
          )}
        </div>
        <p className="footer">Registration link for participants: <Link href="/">{origin}/</Link></p>
      </main>

      <Link href="/admin/scan" className="fab"><IconScan /> Scan QR</Link>
    </>
  );
}
