import { notFound } from "next/navigation";
import AppBar from "@/lib/AppBar";
import { EVENT_NAME } from "@/lib/config";
import { getDict } from "@/lib/lang";
import { getProgram } from "@/lib/store";
import RegisterForm from "../../RegisterForm";

export const dynamic = "force-dynamic";

export default async function ProgramRegister({ params }: { params: Promise<{ pid: string }> }) {
  const { pid } = await params;
  const [{ lang, t }, program] = await Promise.all([getDict(), getProgram(pid)]);
  if (!program) notFound();
  return (
    <>
      <AppBar title={EVENT_NAME} sub={t.registration} lang={lang} href={`/p/${pid}`} />
      <main className="container">
        <RegisterForm
          program={{ id: program.id, name: program.name, date: program.date, description: program.description, open: program.open }}
          t={t}
        />
        <p className="footer">{t.footer}</p>
      </main>
    </>
  );
}
