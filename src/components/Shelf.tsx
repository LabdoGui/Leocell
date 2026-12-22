"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { finishes, models } from "@/lib/models";
import { showModel } from "./Studio";
import { WhatsAppButton } from "./WhatsAppButton";

/** cada formato na cor em que o estúdio o apresenta */
const sides = ["verso", "frente", "frente"];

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
        {models.map((m, i) => (
          <li key={m.slug} className="piece">
            <img src={`/stills/estudio-${m.slug}-${m.finish}-${sides[i]}.webp`} width={760} height={1000} alt={`Aparelho ilustrativo ${m.name.toLowerCase()} na cor ${finishes[m.finish].name.toLowerCase()}`} loading="lazy" />
            <div className="board" aria-hidden />
            <div className="piece-head">
              <h3>{m.name}</h3>
              <button type="button" onClick={() => showModel(i)}>
                Ver no estúdio
              </button>
            </div>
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
