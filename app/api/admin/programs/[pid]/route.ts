import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { deleteProgram, updateProgram } from "@/lib/store";

export async function PATCH(req: Request, { params }: { params: Promise<{ pid: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pid } = await params;
  const b = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if (typeof b.name === "string") {
    const name = b.name.trim();
    if (name.length < 2 || name.length > 120) return NextResponse.json({ error: "name" }, { status: 422 });
    patch.name = name;
  }
  if (typeof b.date === "string") patch.date = /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : "";
  if (typeof b.description === "string") patch.description = b.description.slice(0, 500);
  if (typeof b.open === "boolean") patch.open = b.open;
  const program = await updateProgram(pid, patch);
  if (!program) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ program });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ pid: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pid } = await params;
  await deleteProgram(pid);
  return NextResponse.json({ ok: true });
}
