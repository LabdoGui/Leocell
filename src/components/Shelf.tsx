"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { WhatsAppButton } from "./WhatsAppButton";

const pieces = ["Verde", "Grafite", "Branco"];

export function Shelf() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".piece img", {
          yPercent: 26,
          rotation: (i) => (i - 1) * 7,
          opacity: 0,
          duration: 1.2,
          ease: "expo.out",
          stagger: 0.12,
          scrollTrigger: { trigger: ".shelf-row", start: "top 78%" },
        });
        gsap.from(".board", { scaleX: 0, duration: 1.3, ease: "expo.out", scrollTrigger: { trigger: ".board", start: "top 95%" } });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="vitrine" className="shelf" data-tone="ink" data-bar="#6fb12a">
      <div className="shelf-head">
        <h2 className="title">
          <span>Vitrine</span> <span>em montagem.</span>
        </h2>
        <p>Os aparelhos desta prateleira são ilustrativos. Modelos, preços e estoque de verdade aparecem aqui quando a loja cadastrar os produtos.</p>
      </div>
      <ul className="shelf-row">
        {pieces.map((p, i) => (
          <li key={p} className="piece">
            <img src={`/stills/vitrine-${i}.webp`} width={760} height={1000} alt={`Aparelho ilustrativo na cor ${p.toLowerCase()}`} loading="lazy" />
            <div className="board" aria-hidden />
            <h3>{p}</h3>
            <dl>
              <div>
                <dt>Modelo</dt>
                <dd>a cadastrar</dd>
              </div>
              <div>
                <dt>Preço</dt>
                <dd>a cadastrar</dd>
              </div>
              <div>
                <dt>Estoque</dt>
                <dd>a cadastrar</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      <WhatsAppButton message="Olá, LeoCell! Quais aparelhos vocês têm hoje?">Perguntar o que tem hoje</WhatsAppButton>
    </section>
  );
}
