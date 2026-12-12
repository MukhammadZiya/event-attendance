import { isAdmin } from "@/lib/auth";
import { EVENT_NAME } from "@/lib/config";
import Login from "../Login";
import Scanner from "./Scanner";

export const dynamic = "force-dynamic";

export default async function ScanPage() {
  if (!(await isAdmin())) return <Login eventName={EVENT_NAME} next="/admin/scan" />;
  return <Scanner />;
}
