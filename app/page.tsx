import AppBar from "@/lib/AppBar";
import { EVENT_NAME } from "@/lib/config";
import RegisterForm from "./RegisterForm";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <>
      <AppBar title={EVENT_NAME} sub="Registration" />
      <main className="container">
        <RegisterForm eventName={EVENT_NAME} />
        <p className="footer">Your QR code is your entry pass. Keep it on your phone.</p>
      </main>
    </>
  );
}
