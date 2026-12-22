"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { Logo, Mascot } from "@/brand/Logo";
import { site } from "@/lib/site";
import { useExperience } from "./Experience";
import { WhatsAppButton } from "./WhatsAppButton";

export function Closing() {
  const root = useRef<HTMLElement>(null);
  const { quality, setQuality, replayIntro } = useExperience();
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".closing-mascot svg", { xPercent: -130, skewX: -12, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: root.current, start: "top 55%" } });
      });
    },
    { scope: root },
  );

  const info: [string, string | null][] = [
    ["Endereço", site.address],
    ["Horário", site.hours],
    ["WhatsApp", site.whatsapp],
    ["Instagram", site.instagram],
  ];

  return (
    <footer ref={root} id="loja" className="closing" data-tone="paper" data-bar="#000">
      <div className="closing-top">
        <div className="closing-mascot">
          <Mascot />
        </div>
        <div className="closing-copy">
          <h2 className="title">
            <span>Passe na loja</span> <span>ou chame agora.</span>
          </h2>
          <dl>
            {info.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd data-empty={!v}>{v ?? "a confirmar"}</dd>
              </div>
            ))}
          </dl>
          <WhatsAppButton message="Olá, LeoCell! Vim pelo site." className="btn-green">
            Chamar no WhatsApp
          </WhatsAppButton>
        </div>
      </div>
      <Logo className="closing-logo" />
      <div className="closing-foot">
        <button type="button" onClick={replayIntro}>
          Rever a abertura
        </button>
        <button type="button" onClick={() => setQuality(quality === "lite" ? "full" : "lite", true)}>
          {quality === "lite" ? "Usar a versão 3D" : "Usar a versão leve"}
        </button>
        <p>{site.name}</p>
      </div>
    </footer>
  );
}
