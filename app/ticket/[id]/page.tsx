import { notFound } from "next/navigation";
import QRCode from "qrcode";
import AppBar from "@/lib/AppBar";
import { EVENT_NAME, QR_PREFIX } from "@/lib/config";
import { getCheckIn, getParticipant } from "@/lib/store";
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
  const checkin = await getCheckIn(id);

  const payload = QR_PREFIX + p.id;
  const svg = await QRCode.toString(payload, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#202124", light: "#ffffff" } });
  const png = await QRCode.toDataURL(payload, { errorCorrectionLevel: "M", margin: 2, width: 720, color: { dark: "#202124", light: "#ffffff" } });

  const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <>
      <AppBar title={EVENT_NAME} sub="Your pass" />
      <main className="container">
        {sp.new && (
          <div className="banner info no-print"><IconCheckCircle size={20} /><div>Registration complete! Save this page or download your QR code.</div></div>
        )}
        {sp.updated && (
          <div className="banner info no-print"><IconCheckCircle size={20} /><div>You were already registered. Your details were updated and your QR code stays the same.</div></div>
        )}
        <div className="card ticket">
          <div className="muted small" style={{ textTransform: "uppercase", letterSpacing: 1 }}>{EVENT_NAME} · Entry pass</div>
          <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="name">{p.fullName}</p>
          <div style={{ marginTop: 8 }}>
            {checkin ? (
              <span className="chip green"><IconCheckCircle size={16} /> Checked in</span>
            ) : p.attending ? (
              <span className="chip blue">Attending</span>
            ) : (
              <span className="chip grey">Not attending</span>
            )}
          </div>
          <div className="meta">
            <div><span>Birth date</span>{fmtDate(p.birthDate)}</div>
            <div><span>Phone</span>{p.phone}</div>
          </div>
          <p className="muted small" style={{ marginTop: 16 }}>Show this QR code at the entrance. Ticket ID: {p.id.slice(0, 8).toUpperCase()}</p>
          <TicketActions png={png} name={p.fullName} id={p.id} />
        </div>
      </main>
    </>
  );
}
