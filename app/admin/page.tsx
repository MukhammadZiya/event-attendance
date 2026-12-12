import { isAdmin } from "@/lib/auth";
import { EVENT_NAME } from "@/lib/config";
import { getDict } from "@/lib/lang";
import Login from "./Login";
import Dashboard from "./Dashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { lang, t } = await getDict();
  if (!(await isAdmin())) return <Login eventName={EVENT_NAME} next="/admin" lang={lang} t={t} />;
  return <Dashboard eventName={EVENT_NAME} lang={lang} t={t} />;
}
