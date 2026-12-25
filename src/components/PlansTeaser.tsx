"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { money } from "@/lib/catalog";
import { plans, total } from "@/lib/plans";
import { Sim } from "@/shop/Sim";

export function PlansTeaser() {
  const root = useRef<HTMLElement>(null);
  const sizes = plans.map((p) => total(p, true));
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        // os chips saem de um maço só e se abrem em leque
        gsap.from(".fan .sim", {
          xPercent: (i) => (1.5 - i) * 62,
          rotation: (i) => (1.5 - i) * 9,
          opacity: 0,
          duration: 1.2,
          ease: "expo.out",
          stagger: 0.06,
          scrollTrigger: { trigger: ".fan", start: "top 80%" },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="planos" className="teaser" data-bar="#0e100f">
      <div className="teaser-copy">
        <h2 className="title">
          <span>Fale</span> <span>à vontade.</span>
        </h2>
        <p>
          Planos com ligações e WhatsApp ilimitados. Trazendo o seu número, de {Math.min(...sizes)} a {Math.max(...sizes)} GB, a partir de{" "}
          {money(Math.min(...plans.map((p) => p.price)))}.
        </p>
        <a href="/planos" className="btn btn-green">
          Ver os planos
        </a>
      </div>
      <div className="fan" aria-hidden>
        {plans.map((p) => (
          <span key={p.id}>
            <Sim gb={total(p, true)} tier={p.tier} />
          </span>
        ))}
      </div>
    </section>
  );
}
