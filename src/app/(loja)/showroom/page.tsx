import type { Metadata } from "next";
import { Showroom } from "@/showroom/Showroom";
import "./showroom.css";

export const metadata: Metadata = {
  title: "Showroom | LeoCell Telecom",
  description: "Apresentação para a TV e o tablet da loja.",
  manifest: "/showroom.webmanifest",
  appleWebApp: { title: "Showroom", capable: true, statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Showroom />;
}
