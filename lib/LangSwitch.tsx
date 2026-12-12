"use client";
import { useRouter } from "next/navigation";
import type { Lang } from "./i18n";

export default function LangSwitch({ lang }: { lang: Lang }) {
  const router = useRouter();
  function set(l: Lang) {
    document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }
  return (
    <div className="lang-switch" role="group" aria-label="Language">
      {(["uz", "en"] as Lang[]).map((l) => (
        <button key={l} className={l === lang ? "active" : ""} onClick={() => set(l)} aria-pressed={l === lang}>
          {l === "uz" ? "UZ" : "EN"}
        </button>
      ))}
    </div>
  );
}
