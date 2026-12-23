import type { Metadata } from "next";
import { Appraise } from "@/shop/Appraise";

export const metadata: Metadata = {
  title: "Avaliar meu usado | LeoCell Telecom",
  description: "Conte o modelo e o estado do seu celular e peça a avaliação pelo WhatsApp da LeoCell.",
};

export default function Page() {
  return <Appraise />;
}
