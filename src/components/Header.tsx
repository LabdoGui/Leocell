"use client";
import { useEffect, useState } from "react";
import { Logo } from "@/brand/Logo";
import { WhatsAppButton } from "./WhatsAppButton";

export function Header() {
  const [bar, setBar] = useState("");

  // o fundo do cabeçalho segue a seção que passa por baixo dele; sobre o palco 3D, é transparente
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setBar((e.target as HTMLElement).dataset.bar!)), { rootMargin: "-36px 0px -96% 0px" });
    document.querySelectorAll("[data-bar]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <header className="header" style={{ backgroundColor: bar || "transparent" }}>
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
        <a href="/planos" className="keep">
          Planos
        </a>
        <a href="#loja">Loja</a>
      </nav>
      <WhatsAppButton message="Olá, LeoCell! Vim pelo site." className="btn-quiet">
        WhatsApp
      </WhatsAppButton>
    </header>
  );
}
