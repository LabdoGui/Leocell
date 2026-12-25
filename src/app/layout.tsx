import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { site } from "@/lib/site";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url ?? "http://localhost:3000"),
  title: "LeoCell Telecom",
  description: "Smartphones, acessórios, planos de celular e avaliação de usados, na loja física e pela internet.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { title: "LeoCell" },
  openGraph: { type: "website", siteName: "LeoCell Telecom", locale: "pt_BR" },
  robots: { index: site.open, follow: site.open },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#000000" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={outfit.variable}>
      <body>{children}</body>
    </html>
  );
}
