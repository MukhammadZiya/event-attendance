import { NextResponse } from "next/server";
import { registerParticipant } from "@/lib/store";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ errors: { form: "generic" } }, { status: 400 });
  }
  const programId = String(body.programId ?? "");
  const fullName = String(body.fullName ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const attending = body.attending;

  const errors: Record<string, string> = {};
  if (fullName.length < 3 || fullName.length > 100) errors.fullName = "fullName";
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 7 || digits.length > 15) errors.phone = "phone";
  if (attending !== true && attending !== false) errors.attending = "attending";
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });

  const result = await registerParticipant(programId, { fullName, phone, attending: attending as boolean });
  if (!result.ok) {
    if (result.error === "phoneTaken") return NextResponse.json({ errors: { phone: "phoneTaken" } }, { status: 409 });
    return NextResponse.json({ errors: { form: "closed" } }, { status: 409 });
  }
  return NextResponse.json({ id: result.participant.id, existing: result.existing });
}
