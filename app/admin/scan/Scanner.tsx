"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type QrScannerType from "qr-scanner";
import { IconBack, IconCheckCircle, IconError, IconFlash, IconWarn } from "@/lib/icons";

type Result =
  | { status: "checked_in" | "already"; participant: { fullName: string; phone: string; birthDate: string; attending: boolean }; checkedInAt: string }
  | { status: "not_found" | "invalid" | "error"; message?: string };

const fmt = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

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

export default function Scanner() {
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
      const res = await fetch("/api/admin/checkin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: data }) });
      if (res.status === 401) { window.location.reload(); return; }
      r = await res.json();
    } catch {
      r = { status: "error", message: "Network error — check the connection and scan again." };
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
        <Link href="/admin" className="icon-btn" aria-label="Back"><IconBack /></Link>
        <div className="t">Scan entry pass</div>
        {count > 0 && <span className="chip green" style={{ marginRight: 4 }}>+{count}</span>}
        {hasFlash && (
          <button className="icon-btn" aria-label="Flashlight" onClick={() => scannerRef.current?.toggleFlash()}><IconFlash /></button>
        )}
      </div>
      <div className="scanner-view">
        <video ref={videoRef} playsInline muted />
        {camState === "on" && !result && (
          <>
            <div className="scanner-frame">{!processing && <div className="laser" />}</div>
            <div className="scanner-hint">
              {processing ? <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}><span className="spinner" /> Checking…</span> : "Point the camera at the participant's QR code"}
            </div>
          </>
        )}
        {camState === "starting" && <div className="scanner-msg"><div><span className="spinner" style={{ display: "inline-block" }} /><p>Starting camera…</p></div></div>}
        {camState === "denied" && (
          <div className="scanner-msg"><div>
            <p style={{ fontSize: 18 }}>Camera access is blocked</p>
            <p style={{ opacity: .8 }}>Allow camera access for this site in your browser settings, then reload the page.</p>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
          </div></div>
        )}
        {camState === "nocam" && <div className="scanner-msg"><p>No camera found on this device.</p></div>}
      </div>

      {result && (
        <div className="sheet" role="dialog">
          <div className="handle" />
          {result.status === "checked_in" || result.status === "already" ? (
            <>
              <div className={`status ${result.status === "checked_in" ? "ok" : "warn"}`}>
                <div className="ic">{result.status === "checked_in" ? <IconCheckCircle size={30} /> : <IconWarn size={28} />}</div>
                <div>
                  <div className="h">{result.status === "checked_in" ? "Checked in" : "Already checked in"}</div>
                  <div className="muted">{result.status === "checked_in" ? `Arrived at ${fmt(result.checkedInAt)}` : `First scanned at ${fmt(result.checkedInAt)}`}</div>
                </div>
              </div>
              <div className="kv">
                <span>Name</span><b style={{ fontSize: 17 }}>{result.participant.fullName}</b>
                <span>Birth date</span><span>{result.participant.birthDate}</span>
                <span>Phone</span><span>{result.participant.phone}</span>
                <span>RSVP</span><span>{result.participant.attending ? "Yes, coming" : "Said No (registered as not coming)"}</span>
              </div>
            </>
          ) : (
            <div className="status bad" style={{ marginBottom: 24 }}>
              <div className="ic"><IconError size={30} /></div>
              <div>
                <div className="h">{result.status === "error" ? "Could not check in" : "Invalid QR code"}</div>
                <div className="muted">{result.status === "error" ? result.message : "This code is not a registered pass for this event."}</div>
              </div>
            </div>
          )}
          <button className="btn btn-primary btn-lg btn-block" onClick={next} autoFocus>Scan next</button>
        </div>
      )}
    </div>
  );
}
