import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const COOKIE = "admin_session";

function secret() {
  return (process.env.SESSION_SECRET || "") + "|" + (process.env.ADMIN_PASSWORD || "admin");
}

export function sessionToken() {
  return createHmac("sha256", secret()).update("admin-v1").digest("hex");
}

export function checkPassword(pw: string) {
  const expected = Buffer.from(process.env.ADMIN_PASSWORD || "admin");
  const given = Buffer.from(pw || "");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export async function isAdmin() {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return false;
  const a = Buffer.from(c);
  const b = Buffer.from(sessionToken());
  return a.length === b.length && timingSafeEqual(a, b);
}
