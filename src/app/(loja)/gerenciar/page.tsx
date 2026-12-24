import type { Metadata } from "next";
import { Panel } from "@/shop/admin/Panel";
import "./estoque.css";

export const metadata: Metadata = {
  title: "Área da loja | LeoCell Telecom",
  robots: { index: false, follow: false },
  // atalho próprio na tela do celular: abre direto no painel
  manifest: "/painel.webmanifest",
  appleWebApp: { title: "LeoCell Loja" },
};

export default function Page() {
  return <Panel />;
}
