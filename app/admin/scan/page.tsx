import { isAdmin } from "@/lib/auth";
import { EVENT_NAME } from "@/lib/config";
import { getDict } from "@/lib/lang";
import Login from "../Login";
import Scanner from "./Scanner";

export const dynamic = "force-dynamic";

export default async function ScanPage() {
  const { lang, t } = await getDict();
  if (!(await isAdmin())) return <Login eventName={EVENT_NAME} next="/admin/scan" lang={lang} t={t} />;
  return <Scanner lang={lang} t={t} />;
}
