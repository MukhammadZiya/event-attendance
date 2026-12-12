import { NextResponse } from "next/server";
import { registerParticipant } from "@/lib/store";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const fullName = String(body.fullName ?? "").trim();
  const birthDate = String(body.birthDate ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const attending = body.attending;

  const errors: Record<string, string> = {};
  if (fullName.length < 3 || fullName.length > 100) errors.fullName = "Please enter your full name.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || isNaN(Date.parse(birthDate)) || new Date(birthDate) > new Date())
    errors.birthDate = "Please enter a valid birth date.";
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 7 || digits.length > 15) errors.phone = "Please enter a valid phone number.";
  if (attending !== true && attending !== false) errors.attending = "Please choose Yes or No.";
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });

  const result = await registerParticipant({ fullName, birthDate, phone, attending: attending as boolean });
  if (!result.ok) return NextResponse.json({ errors: { phone: result.error } }, { status: 409 });
  return NextResponse.json({ id: result.participant.id, existing: result.existing });
}
