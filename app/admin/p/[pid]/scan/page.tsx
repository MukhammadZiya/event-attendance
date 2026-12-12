import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { EVENT_NAME } from "@/lib/config";
import { getDict } from "@/lib/lang";
import { getProgram } from "@/lib/store";
import Login from "../../../Login";
import Scanner from "../../../scan/Scanner";

export const dynamic = "force-dynamic";

export default async function ScanPage({ params }: { params: Promise<{ pid: string }> }) {
  const { pid } = await params;
  const { lang, t } = await getDict();
  if (!(await isAdmin())) return <Login eventName={EVENT_NAME} next={`/admin/p/${pid}/scan`} lang={lang} t={t} />;
  const program = await getProgram(pid);
  if (!program) notFound();
  return <Scanner programId={program.id} programName={program.name} lang={lang} t={t} />;
}
