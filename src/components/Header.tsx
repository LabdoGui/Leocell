"use client";
import { useEffect, useState } from "react";
import { Logo } from "@/brand/Logo";
import { useExperience } from "./Experience";
import { WhatsAppButton } from "./WhatsAppButton";

export function Header() {
  const { stageTone } = useExperience();
  const [{ tone, bar }, setTone] = useState<{ tone: string; bar?: string }>({ tone: "stage" });

  // a cor do cabeçalho segue a seção que passa por baixo dele
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          const { tone, bar } = (e.target as HTMLElement).dataset;
          if (e.isIntersecting) setTone({ tone: tone!, bar });
        }),
      { rootMargin: "-36px 0px -96% 0px" },
    );
    document.querySelectorAll("[data-tone]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <header className="header" data-on={tone === "stage" ? stageTone : tone} style={{ backgroundColor: bar ?? "transparent" }}>
      <a href="#inicio" aria-label="LeoCell Telecom, início" className="header-logo">
        <Logo />
      </a>
      <nav aria-label="Principal">
        <a href="#teclado">Serviços</a>
        <a href="#por-dentro">Por dentro</a>
        <a href="#estudio">Estúdio</a>
        <a href="/catalogo" className="keep">
          Catálogo
        </a>
        <a href="#loja">Loja</a>
      </nav>
      <WhatsAppButton message="Olá, LeoCell! Vim pelo site." className="btn-quiet">
        WhatsApp
      </WhatsAppButton>
    </header>
  );
}
