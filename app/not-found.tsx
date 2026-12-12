import Link from "next/link";
import AppBar from "@/lib/AppBar";
import { EVENT_NAME } from "@/lib/config";

export default function NotFound() {
  return (
    <>
      <AppBar title={EVENT_NAME} />
      <main className="container">
        <div className="card" style={{ textAlign: "center" }}>
          <h1>Not found</h1>
          <p className="muted">This page or ticket doesn&apos;t exist.</p>
          <Link className="btn btn-primary" href="/">Go to registration</Link>
        </div>
      </main>
    </>
  );
}
