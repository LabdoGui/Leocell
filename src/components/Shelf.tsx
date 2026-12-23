"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { brands, money, slugify } from "@/lib/catalog";
import { useCatalog } from "@/lib/store";
import { Device, drawn } from "@/shop/Device";

/** um aparelho apresenta cada marca */
const faces = ["iphone-18-pro-max", "galaxy-s26-plus", "motorola-razr-70", "redmi-note-15"];

export function Shelf() {
  const root = useRef<HTMLElement>(null);
  const { status, demo, phones } = useCatalog();
  const live = status === "live";
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".piece .device", {
          yPercent: 30,
          rotation: (i) => (i - 1.5) * 6,
          opacity: 0,
          duration: 1.2,
          ease: "expo.out",
          stagger: 0.1,
          scrollTrigger: { trigger: ".shelf-row", start: "top 78%" },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="vitrine" className="shelf" data-tone="ink" data-bar="#6fb12a">
      <div className="shelf-head">
        <h2 className="title">
          <span>Da vitrine</span> <span>para a mão.</span>
        </h2>
        <p>Escolha a marca, filtre por preço e armazenamento, coloque lado a lado e simule as parcelas.</p>
      </div>
      <ul className="shelf-row">
        {brands.map((b, i) => {
          const mine = phones.filter((p) => p.brand === b);
          const p = mine.find((p) => p.slug === faces[i]) ?? mine[0];
          if (!p) return null;
          return (
            <li key={b} className="piece">
              <a href={`/catalogo#${slugify(b)}`}>
                <Device {...drawn(p)} />
                <span className="board" aria-hidden />
                <b>{b}</b>
                <span>
                  {live
                    ? `${mine.length} ${mine.length === 1 ? "modelo" : "modelos"}${mine.some((p) => p.used) ? " novos e seminovos" : ""}, a partir de ${money(Math.min(...mine.flatMap((p) => p.variants.map((v) => v.price))))}`
                    : "Ver modelos e preços"}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      <div className="shelf-do">
        <a href="/catalogo" className="btn">
          Abrir o catálogo
        </a>
        <a href="/catalogo#acessorios" className="btn btn-quiet">
          Ver acessórios
        </a>
        {live && demo && <p>Preços de referência e estoque de demonstração.</p>}
      </div>
    </section>
  );
}
