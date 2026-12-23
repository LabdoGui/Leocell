import type { Metadata } from "next";
import { Logo, LogoDefs } from "@/brand/Logo";

export const metadata: Metadata = { title: "Página não encontrada | LeoCell Telecom" };

export default function NotFound() {
  return (
    <>
      <LogoDefs />
      <main className="lost">
        <a href="/" aria-label="LeoCell Telecom, início" className="header-logo">
          <Logo />
        </a>
        <div>
          <h1 className="title">
            <span>Número</span> <span>errado.</span>
          </h1>
          <p>Esta página não existe ou mudou de endereço.</p>
          <p className="lost-do">
            <a href="/catalogo" className="btn btn-green">
              Ver o catálogo
            </a>
            <a href="/">Página inicial</a>
          </p>
        </div>
      </main>
    </>
  );
}
