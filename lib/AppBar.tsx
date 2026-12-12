import Link from "next/link";
import { IconEvent } from "./icons";
import LangSwitch from "./LangSwitch";
import type { Lang } from "./i18n";

export default function AppBar({ title, sub, href = "/", lang, children }: { title: string; sub?: string; href?: string; lang: Lang; children?: React.ReactNode }) {
  return (
    <header className="appbar">
      <Link href={href} className="logo" aria-label="Home"><IconEvent size={20} /></Link>
      <div className="title"><b>{title}</b>{sub ? <> · {sub}</> : null}</div>
      <div className="spacer" />
      {children}
      <LangSwitch lang={lang} />
    </header>
  );
}
