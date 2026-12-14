import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { AppFrame } from "@/components/AppFrame";
import { readViewer } from "@/lib/viewer";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Depo Stok Takip", template: "%s · Depo Stok Takip" },
  description: "Depo ürünleri, stok giriş çıkışları ve kritik stok takibi.",
  applicationName: "Depo Stok Takip",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#143027",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await readViewer(await headers());
  return (
    <html lang="tr">
      <body>
        <AppFrame viewerLabel={viewer.label} stage={viewer.stage}>
          {children}
        </AppFrame>
      </body>
    </html>
  );
}
