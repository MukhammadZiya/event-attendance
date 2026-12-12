"use client";
import { useState } from "react";
import type { Dict } from "@/lib/i18n";

export type ProgramInput = { name: string; date: string; description: string };

export default function ProgramDialog({
  t, title, initial, submitLabel, onSubmit, onClose,
}: {
  t: Dict; title: string; initial?: ProgramInput; submitLabel: string;
  onSubmit: (v: ProgramInput) => Promise<void>; onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) { setErr(t.errProgramName); return; }
    setBusy(true);
    try { await onSubmit({ name: name.trim(), date, description: description.trim() }); }
    catch { setErr(t.errGeneric); setBusy(false); }
  }

  return (
    <div className="dialog-backdrop" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <form className="dialog" onSubmit={submit}>
        <h2>{title}</h2>
        <div className={`field ${err ? "error" : ""}`}>
          <input id="pname" placeholder=" " value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
          <label htmlFor="pname">{t.programName} <span className="required">*</span></label>
          {err && <div className="help">{err}</div>}
        </div>
        <div className="field">
          <input id="pdate" type="date" placeholder=" " value={date} onChange={(e) => setDate(e.target.value)} />
          <label htmlFor="pdate">{t.programDate}</label>
        </div>
        <div className="field">
          <textarea id="pdesc" placeholder=" " value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
          <label htmlFor="pdesc">{t.programDesc}</label>
        </div>
        <div className="actions" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-text" onClick={onClose} disabled={busy}>{t.cancel}</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? <span className="spinner" /> : null}{submitLabel}</button>
        </div>
      </form>
    </div>
  );
}
