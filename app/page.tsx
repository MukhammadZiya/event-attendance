import AppBar from "@/lib/AppBar";
import { EVENT_NAME } from "@/lib/config";
import { getDict } from "@/lib/lang";
import RegisterForm from "./RegisterForm";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { lang, t } = await getDict();
  return (
    <>
      <AppBar title={EVENT_NAME} sub={t.registration} lang={lang} />
      <main className="container">
        <RegisterForm eventName={EVENT_NAME} t={t} />
        <p className="footer">{t.footer}</p>
      </main>
    </>
  );
}
