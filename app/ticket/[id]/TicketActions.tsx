"use client";
import { useEffect } from "react";
import Link from "next/link";
import { IconDownload, IconShare } from "@/lib/icons";

export default function TicketActions({ png, name, id }: { png: string; name: string; id: string }) {
  useEffect(() => {
    try { localStorage.setItem("ticket", JSON.stringify({ id, name })); } catch {}
  }, [id, name]);

  async function share() {
    const url = window.location.origin + "/ticket/" + id;
    if (navigator.share) {
      try { await navigator.share({ title: "My event pass", url }); } catch {}
    } else {
      await navigator.clipboard.writeText(url);
      alert("Link copied");
    }
  }

  return (
    <div className="no-print" style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}>
      <a className="btn btn-primary" href={png} download={`QR-${name.replace(/[^\p{L}\p{N}]+/gu, "_")}.png`}>
        <IconDownload size={18} /> Download QR
      </a>
      <button className="btn btn-outline" onClick={share}><IconShare size={18} /> Share link</button>
      <Link className="btn btn-text" href="/">Back to form</Link>
    </div>
  );
}
