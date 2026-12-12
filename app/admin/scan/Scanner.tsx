"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type QrScannerType from "qr-scanner";
import LangSwitch from "@/lib/LangSwitch";
import { fmt as tf, locale, type Dict, type Lang } from "@/lib/i18n";
import { IconBack, IconCheckCircle, IconError, IconFlash, IconWarn } from "@/lib/icons";

type Result =
  | { status: "checked_in" | "already"; participant: { fullName: string; phone: string; attending: boolean }; checkedInAt: string }
  | { status: "wrong_program"; participant: { fullName: string }; programName: string }
  | { status: "not_found" | "invalid" | "error"; message?: string };

const fmt = (iso: string, lang: Lang) => new Date(iso).toLocaleTimeString(locale(lang), { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function beep(ok: boolean) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    o.start(); o.stop(ctx.currentTime + (ok ? 0.15 : 0.4));
  } catch {}
  try { navigator.vibrate?.(ok ? 80 : [60, 60, 60]); } catch {}
}

export default function Scanner({ programId, programName, lang, t }: { programId: string; programName: string; lang: Lang; t: Dict }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScannerType | null>(null);
  const busyRef = useRef(false);
  const [camState, setCamState] = useState<"starting" | "on" | "denied" | "nocam">("starting");
  const [result, setResult] = useState<Result | null>(null);
  const [processing, setProcessing] = useState(false);
  const [hasFlash, setHasFlash] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const QrScanner = (await import("qr-scanner")).default;
      if (cancelled || !videoRef.current) return;
      if (!(await QrScanner.hasCamera())) { setCamState("nocam"); return; }
      const s = new QrScanner(videoRef.current, (r) => onScan(r.data), {
        preferredCamera: "environment",
        maxScansPerSecond: 8,
        highlightScanRegion: false,
        returnDetailedScanResult: true,
      });
      scannerRef.current = s;
      try {
        await s.start();
        if (cancelled) { s.destroy(); return; }
        setCamState("on");
        setHasFlash(await s.hasFlash());
      } catch {
        setCamState("denied");
      }
    })();
    return () => { cancelled = true; scannerRef.current?.destroy(); scannerRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onScan(data: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    scannerRef.current?.pause();
    setProcessing(true);
    let r: Result;
    try {
      const res = await fetch("/api/admin/checkin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ programId, code: data }) });
      if (res.status === 401) { window.location.reload(); return; }
      r = await res.json();
    } catch {
      r = { status: "error", message: t.scanNetworkErr };
    }
    setProcessing(false);
    setResult(r);
    beep(r.status === "checked_in");
    if (r.status === "checked_in") setCount((c) => c + 1);
  }

  async function next() {
    setResult(null);
    busyRef.current = false;
    try { await scannerRef.current?.start(); } catch {}
  }

  return (
    <div className="scanner-page">
      <div className="scanner-top">
        <Link href={`/admin/p/${programId}`} className="icon-btn" aria-label="Back"><IconBack /></Link>
        <div className="t" style={{ minWidth: 0 }}><div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{programName}</div><div style={{ fontSize: 13, opacity: .75 }}>{t.scanTitle}</div></div>
        {count > 0 && <span className="chip green" style={{ marginRight: 4 }}>+{count}</span>}
        {hasFlash && (
          <button className="icon-btn" aria-label="Flashlight" onClick={() => scannerRef.current?.toggleFlash()}><IconFlash /></button>
        )}
        <LangSwitch lang={lang} />
      </div>
      <div className="scanner-view">
        <video ref={videoRef} playsInline muted />
        {camState === "on" && !result && (
          <>
            <div className="scanner-frame">{!processing && <div className="laser" />}</div>
            <div className="scanner-hint">
              {processing ? <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}><span className="spinner" /> {t.checking}</span> : t.pointCamera}
            </div>
          </>
        )}
        {camState === "starting" && <div className="scanner-msg"><div><span className="spinner" style={{ display: "inline-block" }} /><p>{t.startingCamera}</p></div></div>}
        {camState === "denied" && (
          <div className="scanner-msg"><div>
            <p style={{ fontSize: 18 }}>{t.cameraBlocked}</p>
            <p style={{ opacity: .8 }}>{t.cameraBlockedText}</p>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>{t.reload}</button>
          </div></div>
        )}
        {camState === "nocam" && <div className="scanner-msg"><p>{t.noCamera}</p></div>}
      </div>

      {result && (
        <div className="sheet" role="dialog">
          <div className="handle" />
          {result.status === "checked_in" || result.status === "already" ? (
            <>
              <div className={`status ${result.status === "checked_in" ? "ok" : "warn"}`}>
                <div className="ic">{result.status === "checked_in" ? <IconCheckCircle size={30} /> : <IconWarn size={28} />}</div>
                <div>
                  <div className="h">{result.status === "checked_in" ? t.checkedIn : t.alreadyCheckedIn}</div>
                  <div className="muted">{tf(result.status === "checked_in" ? t.arrivedAt : t.firstScannedAt, { t: fmt(result.checkedInAt, lang) })}</div>
                </div>
              </div>
              <div className="kv">
                <span>{t.name}</span><b style={{ fontSize: 17 }}>{result.participant.fullName}</b>
                <span>{t.phone}</span><span>{result.participant.phone}</span>
                <span>{t.rsvp}</span><span>{result.participant.attending ? t.rsvpYes : t.rsvpNo}</span>
              </div>
            </>
          ) : result.status === "wrong_program" ? (
            <div className="status bad" style={{ marginBottom: 24 }}>
              <div className="ic"><IconError size={30} /></div>
              <div>
                <div className="h">{t.wrongProgram}</div>
                <div style={{ fontWeight: 500, margin: "2px 0" }}>{result.participant.fullName}</div>
                <div className="muted">{tf(t.wrongProgramText, { name: result.programName })}</div>
              </div>
            </div>
          ) : (
            <div className="status bad" style={{ marginBottom: 24 }}>
              <div className="ic"><IconError size={30} /></div>
              <div>
                <div className="h">{result.status === "error" ? t.couldNotCheckIn : t.invalidQr}</div>
                <div className="muted">{result.status === "error" ? result.message : t.invalidQrText}</div>
              </div>
            </div>
          )}
          <button className="btn btn-primary btn-lg btn-block" onClick={next} autoFocus>{t.scanNext}</button>
        </div>
      )}
    </div>
  );
}
