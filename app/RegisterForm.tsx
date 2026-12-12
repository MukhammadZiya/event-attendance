"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IconQr } from "@/lib/icons";
import { fmt, type Dict } from "@/lib/i18n";

type Errors = Partial<Record<"fullName" | "birthDate" | "phone" | "attending" | "form", string>>;

export default function RegisterForm({ eventName, t }: { eventName: string; t: Dict }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [attending, setAttending] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [savedTicket, setSavedTicket] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    try {
      const t = JSON.parse(localStorage.getItem("ticket") || "null");
      if (t?.id) setSavedTicket(t);
    } catch {}
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Errors = {};
    if (fullName.trim().length < 3) errs.fullName = t.errFullName;
    if (!birthDate) errs.birthDate = t.errBirthDate;
    if (phone.replace(/\D/g, "").length < 7) errs.phone = t.errPhone;
    if (attending === null) errs.attending = t.errAttending;
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, birthDate, phone, attending }),
      });
      const data = await res.json();
      if (!res.ok) {
        const codes: Record<string, string> = data.errors || { form: "generic" };
        const map: Record<string, string> = { fullName: t.errFullName, birthDate: t.errBirthDate, phone: t.errPhone, attending: t.errAttending, phoneTaken: t.errPhoneTaken, generic: t.errGeneric };
        setErrors(Object.fromEntries(Object.entries(codes).map(([k, v]) => [k, map[v] || t.errGeneric])));
        setBusy(false);
        return;
      }
      localStorage.setItem("ticket", JSON.stringify({ id: data.id, name: fullName.trim() }));
      router.push(`/ticket/${data.id}${data.existing ? "?updated=1" : "?new=1"}`);
    } catch {
      setErrors({ form: t.errNetwork });
      setBusy(false);
    }
  }

  function clear() {
    setFullName(""); setBirthDate(""); setPhone(""); setAttending(null); setErrors({});
  }

  return (
    <form onSubmit={submit} noValidate>
      {savedTicket && (
        <div className="banner info">
          <IconQr size={20} />
          <div style={{ flex: 1 }}>
            {fmt(t.alreadyRegistered, { name: savedTicket.name })}{" "}
            <Link href={`/ticket/${savedTicket.id}`}><b>{t.openQr}</b></Link>
          </div>
        </div>
      )}

      <div className="card accent">
        <h1>{eventName}</h1>
        <div className="muted">
          {t.intro}
        </div>
        <hr className="divider" />
        <div className="small"><span className="required">*</span> <span className="muted">{t.requiredNote}</span></div>
      </div>

      <div className="card">
        {errors.form && <div className="banner error">{errors.form}</div>}

        <div className={`field ${errors.fullName ? "error" : ""}`} style={{ marginTop: 8 }}>
          <input id="fullName" placeholder=" " autoComplete="name" value={fullName}
            onChange={(e) => setFullName(e.target.value)} maxLength={100} />
          <label htmlFor="fullName">{t.fullName} <span className="required">*</span></label>
          <div className="help">{errors.fullName || t.fullNameHelp}</div>
        </div>

        <div className={`field ${errors.birthDate ? "error" : ""}`}>
          <input id="birthDate" type="date" placeholder=" " autoComplete="bday" value={birthDate}
            max={new Date().toISOString().slice(0, 10)} min="1900-01-01"
            onChange={(e) => setBirthDate(e.target.value)} />
          <label htmlFor="birthDate">{t.birthDate} <span className="required">*</span></label>
          {errors.birthDate && <div className="help">{errors.birthDate}</div>}
        </div>

        <div className={`field ${errors.phone ? "error" : ""}`}>
          <input id="phone" type="tel" inputMode="tel" placeholder=" " autoComplete="tel" value={phone}
            onChange={(e) => setPhone(e.target.value)} maxLength={20} />
          <label htmlFor="phone">{t.phone} <span className="required">*</span></label>
          <div className="help">{errors.phone || t.phoneHelp}</div>
        </div>

        <div className={`question ${errors.attending ? "error" : ""}`}>
          <div className="q">{t.coming} <span className="required">*</span></div>
          <div className="radio-row" role="radiogroup">
            {[{ v: true, l: t.yes }, { v: false, l: t.no }].map((o) => (
              <label key={o.l} className={`radio ${attending === o.v ? "checked" : ""}`}>
                <input type="radio" name="attending" checked={attending === o.v} onChange={() => setAttending(o.v)} />
                <span className="dot" />
                {o.l}
              </label>
            ))}
          </div>
          {errors.attending && <div className="help">{errors.attending}</div>}
        </div>
      </div>

      <div className="actions">
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? <span className="spinner" /> : null}
          {busy ? t.submitting : t.submit}
        </button>
        <button type="button" className="btn btn-text" onClick={clear} disabled={busy}>{t.clear}</button>
      </div>
    </form>
  );
}
