"use client";
import { useEffect } from "react";
import Link from "next/link";
import { IconDownload, IconShare } from "@/lib/icons";
import type { Dict } from "@/lib/i18n";

export default function TicketActions({ png, name, id, programId, t }: { png: string; name: string; id: string; programId: string; t: Dict }) {
  useEffect(() => {
    try { localStorage.setItem(`ticket:${programId}`, JSON.stringify({ id, name })); } catch {}
  }, [id, name, programId]);

  async function share() {
    const url = window.location.origin + "/ticket/" + id;
    if (navigator.share) {
      try { await navigator.share({ title: name, url }); } catch {}
    } else {
      await navigator.clipboard.writeText(url);
      alert(t.linkCopied);
    }
  }

  return (
    <div className="no-print" style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}>
      <a className="btn btn-primary" href={png} download={`QR-${name.replace(/[^\p{L}\p{N}]+/gu, "_")}.png`}>
        <IconDownload size={18} /> {t.downloadQr}
      </a>
      <button className="btn btn-outline" onClick={share}><IconShare size={18} /> {t.shareLink}</button>
      <Link className="btn btn-text" href={`/p/${programId}`}>{t.backToForm}</Link>
    </div>
  );
}
