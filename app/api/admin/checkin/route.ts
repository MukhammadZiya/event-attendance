import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { checkIn, undoCheckIn } from "@/lib/store";
import { QR_PREFIX } from "@/lib/config";

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { programId, code, id } = await req.json().catch(() => ({}));
  let pid = String(id ?? "");
  if (!pid && typeof code === "string") {
    const c = code.trim();
    if (c.startsWith(QR_PREFIX)) pid = c.slice(QR_PREFIX.length);
    else {
      const m = c.match(/ticket\/([0-9a-f-]{36})/i);
      if (m) pid = m[1];
    }
  }
  if (!pid) return NextResponse.json({ status: "invalid" });
  const result = await checkIn(String(programId ?? ""), pid);
  return NextResponse.json(result);
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { programId, id } = await req.json().catch(() => ({}));
  await undoCheckIn(String(programId ?? ""), String(id ?? ""));
  return NextResponse.json({ ok: true });
}
