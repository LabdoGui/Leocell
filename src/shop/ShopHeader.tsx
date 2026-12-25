import { Logo } from "@/brand/Logo";
import { WhatsAppButton } from "@/components/WhatsAppButton";

export function ShopHeader({ page }: { page: "catalogo" | "planos" | "avaliar" | "gerenciar" }) {
  return (
    <header className="shop-header">
      <a href="/" aria-label="LeoCell Telecom, início" className="header-logo">
        <Logo />
      </a>
      <nav aria-label="Principal">
        <a href="/catalogo" aria-current={page === "catalogo" ? "page" : undefined}>
          Catálogo
        </a>
        <a href="/planos" aria-current={page === "planos" ? "page" : undefined}>
          Planos
        </a>
        <a href="/avaliar" aria-current={page === "avaliar" ? "page" : undefined}>
          Avaliar<span className="wide-only"> usado</span>
        </a>
      </nav>
      <WhatsAppButton message="Olá, LeoCell! Vim pelo site." className="btn-quiet">
        WhatsApp
      </WhatsAppButton>
    </header>
  );
}
