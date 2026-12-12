import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { checkIn, undoCheckIn } from "@/lib/store";
import { QR_PREFIX } from "@/lib/config";

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { code, id } = await req.json().catch(() => ({}));
  let pid = String(id ?? "");
  if (!pid && typeof code === "string") {
    const c = code.trim();
    if (c.startsWith(QR_PREFIX)) pid = c.slice(QR_PREFIX.length);
    else {
      // Also accept a ticket URL (…/ticket/<id>)
      const m = c.match(/ticket\/([0-9a-f-]{36})/i);
      if (m) pid = m[1];
    }
  }
  if (!pid) return NextResponse.json({ status: "invalid" });
  const result = await checkIn(pid);
  if (result.status === "not_found") return NextResponse.json({ status: "not_found" });
  return NextResponse.json(result);
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await req.json().catch(() => ({ id: "" }));
  await undoCheckIn(String(id));
  return NextResponse.json({ ok: true });
}
