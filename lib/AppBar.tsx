import Link from "next/link";
import { IconEvent } from "./icons";

export default function AppBar({ title, sub, href = "/", children }: { title: string; sub?: string; href?: string; children?: React.ReactNode }) {
  return (
    <header className="appbar">
      <Link href={href} className="logo" aria-label="Home"><IconEvent size={20} /></Link>
      <div className="title"><b>{title}</b>{sub ? <> · {sub}</> : null}</div>
      <div className="spacer" />
      {children}
    </header>
  );
}
