import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { deleteParticipant, listParticipants } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const pid = new URL(req.url).searchParams.get("program") || "";
  return NextResponse.json({ participants: await listParticipants(pid) });
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { programId, id } = await req.json().catch(() => ({}));
  await deleteParticipant(String(programId ?? ""), String(id ?? ""));
  return NextResponse.json({ ok: true });
}
