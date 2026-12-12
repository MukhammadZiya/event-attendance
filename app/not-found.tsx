import Link from "next/link";
import AppBar from "@/lib/AppBar";
import { EVENT_NAME } from "@/lib/config";
import { getDict } from "@/lib/lang";

export default async function NotFound() {
  const { lang, t } = await getDict();
  return (
    <>
      <AppBar title={EVENT_NAME} lang={lang} />
      <main className="container">
        <div className="card" style={{ textAlign: "center" }}>
          <h1>{t.notFound}</h1>
          <p className="muted">{t.notFoundText}</p>
          <Link className="btn btn-primary" href="/">{t.goToRegistration}</Link>
        </div>
      </main>
    </>
  );
}
