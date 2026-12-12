import Link from "next/link";
import { redirect } from "next/navigation";
import AppBar from "@/lib/AppBar";
import { EVENT_NAME } from "@/lib/config";
import { getDict } from "@/lib/lang";
import { listOpenPrograms } from "@/lib/store";
import { fmtDate } from "@/lib/i18n";
import { IconEvent } from "@/lib/icons";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [{ lang, t }, programs] = await Promise.all([getDict(), listOpenPrograms()]);
  if (programs.length === 1) redirect(`/p/${programs[0].id}`);
  return (
    <>
      <AppBar title={EVENT_NAME} sub={t.registration} lang={lang} />
      <main className="container">
        <div className="card accent">
          <h1>{EVENT_NAME}</h1>
          <div className="muted">{programs.length ? t.choosePrograms : t.noOpenPrograms}</div>
        </div>
        {programs.map((p) => (
          <Link key={p.id} href={`/p/${p.id}`} className="card program-card">
            <div className="avatar" style={{ background: "var(--blue)" }}><IconEvent size={20} /></div>
            <div className="info">
              <div className="n">{p.name}</div>
              {(p.date || p.description) && (
                <div className="s">{[p.date && fmtDate(p.date), p.description].filter(Boolean).join(" · ")}</div>
              )}
            </div>
            <span className="btn btn-outline">{t.register}</span>
          </Link>
        ))}
      </main>
    </>
  );
}
