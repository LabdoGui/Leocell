import type { Metadata } from "next";
import { Catalog } from "@/shop/Catalog";

export const metadata: Metadata = {
  title: "Catálogo | LeoCell Telecom",
  description: "iPhone, Samsung, Motorola, Xiaomi e acessórios. Filtre por marca, preço e armazenamento, compare e simule as parcelas.",
};

export default function Page() {
  return <Catalog />;
}
