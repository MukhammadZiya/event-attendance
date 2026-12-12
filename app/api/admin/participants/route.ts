import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { deleteParticipant, listParticipants } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ participants: await listParticipants() });
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await req.json().catch(() => ({ id: "" }));
  await deleteParticipant(String(id));
  return NextResponse.json({ ok: true });
}
