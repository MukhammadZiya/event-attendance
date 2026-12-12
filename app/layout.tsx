import type { Metadata, Viewport } from "next";
import { Roboto } from "next/font/google";
import { EVENT_NAME } from "@/lib/config";
import { getLang } from "@/lib/lang";
import "./globals.css";

const roboto = Roboto({ subsets: ["latin", "cyrillic"], weight: ["400", "500", "700"], variable: "--font-roboto" });

export const metadata: Metadata = {
  title: EVENT_NAME,
  description: `Register for ${EVENT_NAME} and get your QR entry pass.`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={await getLang()} className={roboto.variable}>
      <body>{children}</body>
    </html>
  );
}
