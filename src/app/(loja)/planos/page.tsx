import type { Metadata } from "next";
import { Plans } from "@/shop/Plans";

export const metadata: Metadata = {
  title: "Planos de celular | LeoCell Telecom",
  description: "Planos de celular da LeoCell com ligações e WhatsApp ilimitados. Traga seu número e ganhe 5 GB a mais.",
};

export default function Page() {
  return <Plans />;
}
