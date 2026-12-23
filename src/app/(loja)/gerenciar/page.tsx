import type { Metadata } from "next";
import { Manage } from "@/shop/Manage";

export const metadata: Metadata = { title: "Área da loja | LeoCell Telecom", robots: { index: false, follow: false } };

export default function Page() {
  return <Manage />;
}
