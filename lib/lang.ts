import "server-only";
import { cookies, headers } from "next/headers";
import { dicts, type Lang } from "./i18n";

export async function getLang(): Promise<Lang> {
  const c = (await cookies()).get("lang")?.value;
  if (c === "uz" || c === "en") return c;
  const al = ((await headers()).get("accept-language") || "").toLowerCase();
  if (/\b(en)\b/.test(al.split(",")[0] || "")) return "en";
  return "uz";
}

export async function getDict() {
  const lang = await getLang();
  return { lang, t: dicts[lang] };
}
