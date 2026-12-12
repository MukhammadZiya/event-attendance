import { isAdmin } from "@/lib/auth";
import { EVENT_NAME } from "@/lib/config";
import Login from "./Login";
import Dashboard from "./Dashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdmin())) return <Login eventName={EVENT_NAME} next="/admin" />;
  return <Dashboard eventName={EVENT_NAME} />;
}
