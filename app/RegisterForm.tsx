"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IconQr } from "@/lib/icons";

type Errors = Partial<Record<"fullName" | "birthDate" | "phone" | "attending" | "form", string>>;

export default function RegisterForm({ eventName }: { eventName: string }) {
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
    if (fullName.trim().length < 3) errs.fullName = "Please enter your full name.";
    if (!birthDate) errs.birthDate = "Please enter your birth date.";
    if (phone.replace(/\D/g, "").length < 7) errs.phone = "Please enter a valid phone number.";
    if (attending === null) errs.attending = "Please choose Yes or No.";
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
        setErrors(data.errors || { form: data.error || "Something went wrong. Please try again." });
        setBusy(false);
        return;
      }
      localStorage.setItem("ticket", JSON.stringify({ id: data.id, name: fullName.trim() }));
      router.push(`/ticket/${data.id}${data.existing ? "?updated=1" : "?new=1"}`);
    } catch {
      setErrors({ form: "Network error. Please check your connection and try again." });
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
            You already registered as <b>{savedTicket.name}</b>.{" "}
            <Link href={`/ticket/${savedTicket.id}`}><b>Open your QR code</b></Link>
          </div>
        </div>
      )}

      <div className="card accent">
        <h1>{eventName}</h1>
        <div className="muted">
          Please fill in your details to register. After submitting you will receive a personal QR code. Show it at the entrance.
        </div>
        <hr className="divider" />
        <div className="small"><span className="required">*</span> <span className="muted">Indicates required question</span></div>
      </div>

      <div className="card">
        {errors.form && <div className="banner error">{errors.form}</div>}

        <div className={`field ${errors.fullName ? "error" : ""}`} style={{ marginTop: 8 }}>
          <input id="fullName" placeholder=" " autoComplete="name" value={fullName}
            onChange={(e) => setFullName(e.target.value)} maxLength={100} />
          <label htmlFor="fullName">Full name <span className="required">*</span></label>
          <div className="help">{errors.fullName || "First and last name, as on your ID"}</div>
        </div>

        <div className={`field ${errors.birthDate ? "error" : ""}`}>
          <input id="birthDate" type="date" placeholder=" " autoComplete="bday" value={birthDate}
            max={new Date().toISOString().slice(0, 10)} min="1900-01-01"
            onChange={(e) => setBirthDate(e.target.value)} />
          <label htmlFor="birthDate">Birth date <span className="required">*</span></label>
          {errors.birthDate && <div className="help">{errors.birthDate}</div>}
        </div>

        <div className={`field ${errors.phone ? "error" : ""}`}>
          <input id="phone" type="tel" inputMode="tel" placeholder=" " autoComplete="tel" value={phone}
            onChange={(e) => setPhone(e.target.value)} maxLength={20} />
          <label htmlFor="phone">Phone number <span className="required">*</span></label>
          <div className="help">{errors.phone || "Include your country code, e.g. +998 90 123 45 67"}</div>
        </div>

        <div className={`question ${errors.attending ? "error" : ""}`}>
          <div className="q">Are you coming to the event? <span className="required">*</span></div>
          <div className="radio-row" role="radiogroup">
            {[{ v: true, l: "Yes" }, { v: false, l: "No" }].map((o) => (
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
          {busy ? "Submitting…" : "Submit & get QR code"}
        </button>
        <button type="button" className="btn btn-text" onClick={clear} disabled={busy}>Clear form</button>
      </div>
    </form>
  );
}
