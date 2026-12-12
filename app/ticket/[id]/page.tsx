import { notFound } from "next/navigation";
import QRCode from "qrcode";
import AppBar from "@/lib/AppBar";
import { EVENT_NAME, QR_PREFIX } from "@/lib/config";
import { getCheckIn, getParticipant, getProgram } from "@/lib/store";
import { getDict } from "@/lib/lang";
import { fmtDate, locale } from "@/lib/i18n";
import { IconCheckCircle } from "@/lib/icons";
import TicketActions from "./TicketActions";

export const dynamic = "force-dynamic";

export default async function TicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string; updated?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const p = await getParticipant(id);
  if (!p) notFound();
  const [checkin, { lang, t }, program] = await Promise.all([getCheckIn(p), getDict(), getProgram(p.programId)]);

  const payload = QR_PREFIX + p.id;
  const svg = await QRCode.toString(payload, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#202124", light: "#ffffff" } });
  const png = await QRCode.toDataURL(payload, { errorCorrectionLevel: "M", margin: 2, width: 720, color: { dark: "#202124", light: "#ffffff" } });


  return (
    <>
      <AppBar title={EVENT_NAME} sub={t.yourPass} lang={lang} />
      <main className="container">
        {sp.new && (
          <div className="banner info no-print"><IconCheckCircle size={20} /><div>{t.regComplete}</div></div>
        )}
        {sp.updated && (
          <div className="banner info no-print"><IconCheckCircle size={20} /><div>{t.regUpdated}</div></div>
        )}
        <div className="card ticket">
          <div className="muted small" style={{ textTransform: "uppercase", letterSpacing: 1 }}>{t.entryPass}</div>
          {program && <div className="program-title">{program.name}{program.date ? ` · ${fmtDate(program.date)}` : ""}</div>}
          <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="name">{p.fullName}</p>
          <div style={{ marginTop: 8 }}>
            {checkin ? (
              <span className="chip green"><IconCheckCircle size={16} /> {t.checkedIn} · {new Date(checkin.checkedInAt).toLocaleTimeString(locale(lang), { hour: "2-digit", minute: "2-digit", timeZone: process.env.EVENT_TZ || "Asia/Tashkent" })}</span>
            ) : p.attending ? (
              <span className="chip blue">{t.attending}</span>
            ) : (
              <span className="chip grey">{t.notAttending}</span>
            )}
          </div>
          <div className="meta" style={{ gridTemplateColumns: "1fr" }}>
            <div><span>{t.phone}</span>{p.phone}</div>
          </div>
          <p className="muted small" style={{ marginTop: 16 }}>{t.showAtEntrance} {p.id.slice(0, 8).toUpperCase()}</p>
          <TicketActions png={png} name={p.fullName} id={p.id} programId={p.programId} t={t} />
        </div>
      </main>
    </>
  );
}
