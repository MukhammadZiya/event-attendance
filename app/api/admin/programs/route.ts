import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { createProgram, listPrograms } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ programs: await listPrograms() });
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const name = String(b.name ?? "").trim();
  if (name.length < 2 || name.length > 120) return NextResponse.json({ error: "name" }, { status: 422 });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date ?? "")) ? String(b.date) : "";
  const description = String(b.description ?? "").slice(0, 500);
  return NextResponse.json({ program: await createProgram({ name, date, description }) });
}
